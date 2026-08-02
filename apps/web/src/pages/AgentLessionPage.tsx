import { useEffect, useState, useRef, use } from "react";
import { useNavigate, useParams } from "react-router";
import { Excalidraw } from "@excalidraw/excalidraw";
import { layoutDiagram, renderDiagram } from "../whiteboard/engine";
import type { LaidOutDiagram } from "../whiteboard/engine";
import "@excalidraw/excalidraw/index.css";
import ReactMarkdown from "react-markdown";
import { useSelector } from "react-redux";
import { useStream } from "@langchain/react";
import api from "../api/axios";
import { GoogleGenAI, Modality,Type } from "@google/genai";
import type { RootState } from "../store/store";
// Adjust this relative path to wherever your exported agent lives.
// From apps/web/src/pages -> apps/backend/src/agent
import type { agent } from "../../../backend/src/agent";

const ai = new GoogleGenAI({ apiKey: import.meta.env.VITE_GOOGLE_API_KEY });

function AgentLessonPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const [lesson, setLesson] = useState<any>(null);
  const [inputText, setInputText] = useState("");
  const[chatWidth, setChatWidth] = useState(320);

  const topics = useSelector((s: RootState) => s.user.topics);
  const isDrag= useRef(false);

  const excalidrawRef= useRef<any>(null)
  
  const stream = useStream<typeof agent>({
    apiUrl: import.meta.env.VITE_LANGGRAPH_URL || "http://localhost:2024",
    assistantId: "agent",
    threadId: lesson?.threadId ?? null,
    onThreadId: (tid) => {
  
      api
        .patch(`/lessons/${id}`, { threadId: tid })
        .catch((e) => console.log("threadId save failed", e));
    },
  });

  // ── Text guru → draw on whiteboard when it calls draw_on_whiteboard ──
  const processedToolCallsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const m of stream.messages as any[]) {
      const toolCalls = m?.tool_calls;
      if (!Array.isArray(toolCalls)) continue;
      for (const tc of toolCalls) {
        if (tc?.name !== "draw_on_whiteboard") continue;
        const key = tc.id || JSON.stringify(tc.args);
        if (processedToolCallsRef.current.has(key)) continue;
        processedToolCallsRef.current.add(key);
        const args = typeof tc.args === "string" ? JSON.parse(tc.args) : tc.args;
        renderDiagram(excalidrawRef.current, args);
      }
    }
  }, [stream.messages]);

  // ── Voice call (Gemini Live) ────────────────────────────────────────
  const [isCalling, setIsCalling] = useState(false);
  const sessionRef = useRef<any>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const playCtxRef = useRef<AudioContext | null>(null);
  const nextStartRef = useRef(0);
  const sourcesRef = useRef<AudioBufferSourceNode[]>([]); // queued guru audio (for interruption)
  const [voiceMessages, setVoiceMessages] = useState<{ role: string; text: string }[]>([]);

  // ── voice-synced whiteboard reveal ──
  const laidRef = useRef<LaidOutDiagram | null>(null); // current laid-out (hidden) diagram
  const shownRef = useRef<any[]>([]);                  // elements currently on the board
  const revealPtrRef = useRef(0);                      // next node (in order) to reveal
  const revealedIdsRef = useRef<Set<string>>(new Set());
  const addedEdgesRef = useRef<Set<number>>(new Set());
  const drawTranscriptRef = useRef("");                // narration since the diagram was drawn

  // does the transcript so far mention this node's label? (loose match)
  const mentioned = (label: string, transcript: string) => {
    const words = label.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2);
    if (!words.length) return true;
    const t = transcript.toLowerCase();
    const hits = words.filter((w) => t.includes(w)).length;
    return hits / words.length >= 0.5;
  };

  // reveal nodes (in order) that the guru has now mentioned, + ready edges
  const revealMentioned = () => {
    const laid = laidRef.current;
    if (!laid) return;
    let changed = false;
    while (revealPtrRef.current < laid.nodes.length) {
      const node = laid.nodes[revealPtrRef.current];
      if (!mentioned(node.label, drawTranscriptRef.current)) break; // in-order
      revealedIdsRef.current.add(node.id);
      shownRef.current.push(...node.elements);
      revealPtrRef.current++;
      changed = true;
    }
    if (changed) {
      laid.edges.forEach((e, i) => {
        if (addedEdgesRef.current.has(i)) return;
        if (revealedIdsRef.current.has(e.from) && revealedIdsRef.current.has(e.to)) {
          shownRef.current.push(...e.elements);
          addedEdgesRef.current.add(i);
        }
      });
      excalidrawRef.current?.updateScene({ elements: [...shownRef.current] });
    }
  };

  // when the turn ends, reveal anything not matched so nothing stays hidden
  const revealAll = () => {
    const laid = laidRef.current;
    if (!laid) return;
    while (revealPtrRef.current < laid.nodes.length) {
      const node = laid.nodes[revealPtrRef.current];
      revealedIdsRef.current.add(node.id);
      shownRef.current.push(...node.elements);
      revealPtrRef.current++;
    }
    laid.edges.forEach((e, i) => {
      if (!addedEdgesRef.current.has(i)) {
        shownRef.current.push(...e.elements);
        addedEdgesRef.current.add(i);
      }
    });
    excalidrawRef.current?.updateScene({ elements: [...shownRef.current] });
    laidRef.current = null;
  };

  // play one chunk of the guru's voice (24000 Hz), queued back-to-back
  const playChunk = (base64: string) => {
    const ctx = playCtxRef.current!;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const i16 = new Int16Array(bytes.buffer);
    const f32 = Float32Array.from(i16, (v) => v / 32768);
    const buf = ctx.createBuffer(1, f32.length, 24000);
    buf.copyToChannel(f32, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    const t = Math.max(nextStartRef.current, ctx.currentTime);
    src.start(t);
    nextStartRef.current = t + buf.duration;
    // track it so we can cut it off if the user interrupts
    sourcesRef.current.push(src);
    src.onended = () => {
      sourcesRef.current = sourcesRef.current.filter((s) => s !== src);
    };
  };

  // stop and clear all queued guru audio (called on interruption)
  const stopPlayback = () => {
    sourcesRef.current.forEach((s) => {
      try {
        s.stop();
      } catch {
        /* already stopped */
      }
    });
    sourcesRef.current = [];
    nextStartRef.current = 0;
  };

  const startCall = async () => {
    playCtxRef.current = new AudioContext({ sampleRate: 24000 });
    nextStartRef.current = 0;

    // 1. connect to Gemini Live with the teaching persona
    sessionRef.current = await ai.live.connect({
      model: "gemini-3.1-flash-live-preview",
   config: {
  responseModalities: [Modality.AUDIO],
  systemInstruction:
    "You are a patient coding mentor. Teach the developer step by step, from " +
    "beginner to advanced with proper explanations on whiteboard like a real teacher who teach student on board. " +
    (topics.length ? `, focusing on: ${topics.join(", ")}. ` : ". ") +
    "Keep spoken answers short and conversational, and check understanding " +
    "before moving on.\n\n" +
    "SEARCH: If the user asks about a specific API, exact syntax, versions, or " +
    "current best practices — or anything you are not fully sure about — call the " +
    "web_search tool FIRST to get accurate facts before answering. Do not guess.\n\n" +
    "WHITEBOARD: Whenever a concept has steps, components, or a flow, call the " +
    "draw_on_whiteboard tool to visualize it while you explain. Give it nodes " +
    "(boxes) and edges (arrows). Rules:\n" +
    "- Node labels must be SHORT (2-4 words). Never put full code lines in a label.\n" +
    "- Connect nodes in sequence with edges; add a short edge label only when it " +
    "clarifies the flow.\n" +
    "- Use 3-6 nodes per diagram.\n" +
    "- IMPORTANT: call draw_on_whiteboard FIRST with the whole diagram, THEN " +
    "explain the nodes one by one, saying each node's exact label out loud in " +
    "order. The whiteboard reveals each box the moment you name it.\n\n" +
    "EXAMPLE — explaining how an async request works:\n" +
    "nodes: [\n" +
    "  { id: '1', label: 'Send request' },\n" +
    "  { id: '2', label: 'Wait (non-blocking)' },\n" +
    "  { id: '3', label: 'Response arrives' },\n" +
    "  { id: '4', label: 'Run callback' }\n" +
    "]\n" +
    "edges: [\n" +
    "  { from: '1', to: '2' },\n" +
    "  { from: '2', to: '3', label: 'later' },\n" +
    "  { from: '3', to: '4' }\n" +
    "]",
  tools: [
    {
      functionDeclarations: [
        {
          name: "draw_on_whiteboard",
          description:
            "Draw a flow diagram to explain a concept visually. " +
            "Use nodes for steps/components and edges for how they connected.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              nodes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                  },
                  required: ["id", "label"],
                },
              },
              edges: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    from: { type: Type.STRING },
                    to: { type: Type.STRING },
                    label: { type: Type.STRING },
                  },
                  required: ["from", "to"],
                },
              },
            },
            required: ["nodes", "edges"],
          },
        },
        {
          name: "web_search",
          description:
            "Search the web for accurate, up-to-date technical facts from official " +
            "docs, GitHub, and Stack Overflow. Use before explaining unfamiliar APIs, " +
            "exact syntax, versions, or current best practices — don't guess.",
          parameters: {
            type: Type.OBJECT,
            properties: {
              query: { type: Type.STRING, description: "What to search for" },
            },
            required: ["query"],
          },
        },
      ],
    },
  ],
  outputAudioTranscription: {},
  inputAudioTranscription: {},
},

      callbacks: {
        onopen: () => { console.log("call connected"); setIsCalling(true); },
      onmessage: async (msg: any) => {
  // user interrupted (barge-in) → cut off the guru's queued audio immediately
  if (msg.serverContent?.interrupted) stopPlayback();

  const audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
  if (audio) playChunk(audio);

  // YOUR spoken words → append to the current user bubble
  const userText = msg.serverContent?.inputTranscription?.text;
  if (userText) {
    setVoiceMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last?.role === "user") {
        return [...prev.slice(0, -1), { ...last, text: last.text + userText }];
      }
      return [...prev, { role: "user", text: userText }];
    });
  }

  // guru's spoken words → chat bubble + drive the synced whiteboard reveal
  const guruText = msg.serverContent?.outputTranscription?.text;
  if (guruText) {
    drawTranscriptRef.current += guruText;
    revealMentioned(); // reveal boxes as the guru says their labels
    setVoiceMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last?.role === "guru") {
        return [...prev.slice(0, -1), { ...last, text: last.text + guruText }];
      }
      return [...prev, { role: "guru", text: guruText }];
    });
  }

  // guru wants to draw → render the WHOLE diagram now, in the current view
  if (msg.toolCall) {
    for (const fc of msg.toolCall.functionCalls) {
      if (fc.name === "draw_on_whiteboard") {
        console.log(" DRAW toolCall args:", JSON.stringify(fc.args));
        setVoiceMessages((prev) => [...prev, { role: "tool", text: "Drawing on the whiteboard…" }]);
        renderDiagram(excalidrawRef.current, fc.args);
        sessionRef.current?.sendToolResponse({
          functionResponses: [
            { id: fc.id, name: fc.name, response: { result: "done" } },
          ],
        });
      }

      if (fc.name === "web_search") {
        console.log("SEARCH:", fc.args?.query);
        setVoiceMessages((prev) => [
          ...prev,
          { role: "tool", text: `Searching the web: ${fc.args?.query ?? ""}` },
        ]);
        let result: any = { error: "search failed" };
        try {
          const res = await api.get(`/search?q=${encodeURIComponent(fc.args.query)}`);
          result = res.data; // { answer, sources }
        } catch (e) {
          console.log("search call failed", e);
        }
        sessionRef.current?.sendToolResponse({
          functionResponses: [{ id: fc.id, name: fc.name, response: { result } }],
        });
      }
    }
  }
},

        onerror: (e: any) => console.log("call error:", e?.message),
        onclose: (e: any) => { console.log("call closed:", e?.reason); setIsCalling(false); },
      },
    });

    // 2. open mic at 16000 Hz and stream it up
    const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const micCtx = new AudioContext({ sampleRate: 16000 });
    micCtxRef.current = micCtx;
    const source = micCtx.createMediaStreamSource(micStream);
    const processor = micCtx.createScriptProcessor(4096, 1, 1);
    processor.onaudioprocess = (e) => {
      const f32 = e.inputBuffer.getChannelData(0);
      const i16 = new Int16Array(f32.length);
      for (let i = 0; i < f32.length; i++) i16[i] = f32[i] * 32767;
      const base64 = btoa(String.fromCharCode(...new Uint8Array(i16.buffer)));
      sessionRef.current?.sendRealtimeInput({
        audio: { data: base64, mimeType: "audio/pcm;rate=16000" },
      });
    };
    source.connect(processor);
    processor.connect(micCtx.destination);
  };

  const endCall = () => {
    sessionRef.current?.close();
    micCtxRef.current?.close();
    playCtxRef.current?.close();
    setIsCalling(false);
  };

  // ── Load lesson ─────────────────────────────────────────────────────
  useEffect(() => {
    const fetchLesson = async () => {
      try {
        const res = await api.get(`/lessons/${id}`);
        setLesson(res.data.lesson);
        // restore previous chat for this lesson (like reopening a WhatsApp thread)
        if (Array.isArray(res.data.lesson?.messages)) {
          setVoiceMessages(res.data.lesson.messages);
        }
      } catch (err: any) {
        console.log(err.status, err.message);
        if (err.status === 401) navigate("/login");
      }
    };
    fetchLesson();
  }, [id]);

  useEffect(() => {
    if (lesson) setTitle(lesson.title || "");
  }, [lesson]);

  // ── auto-save the chat to the lesson (debounced) so it persists ──
  const chatSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!lesson || voiceMessages.length === 0) return;
    if (chatSaveTimer.current) clearTimeout(chatSaveTimer.current);
    chatSaveTimer.current = setTimeout(() => {
      api
        .patch(`/lessons/${id}`, { messages: voiceMessages })
        .catch((e) => console.log("chat save failed", e));
    }, 1000);
  }, [voiceMessages]);

  useEffect(()=>{
  const onMouseMove = (e: MouseEvent) => {
    console.log("event mouse",e)
    if(!isDrag.current) return;
    const newWidth = window.innerWidth - e.clientX;
    if(newWidth < 200 || newWidth > 600) return; // optional limits
    setChatWidth(newWidth);
  }

  const onMouseUp = () => {
    isDrag.current = false;
  }
  
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
  },[])

  // ── Debounced title save ────────────────────────────────────────────
  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTitle = e.target.value;
    setTitle(newTitle);
    if (titleTimer.current) clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => {
      api
        .patch(`/lessons/${id}`, { title: newTitle })
        .catch((err) => console.log("title save failed", err));
    }, 800);
  };

  // ── Debounced whiteboard save ───────────────────────────────────────
  const boardTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleBoardChange = (elements: readonly unknown[]) => {
    // save 1s after the last change (whether the user OR the guru drew it)
    if (boardTimer.current) clearTimeout(boardTimer.current);
    boardTimer.current = setTimeout(() => {
      api
        .patch(`/lessons/${id}`, { whiteboardData: { elements } })
        .catch((e) => console.log("board save failed", e));
    }, 1000);
  };

  // ── Send a chat message ─────────────────────────────────────────────
  const handleChat = () => {
    if (!inputText.trim()) return;
    const text = inputText;
    setInputText("");

    if (isCalling && sessionRef.current) {
      // in a call → send text to the VOICE guru (it speaks + streams transcript)
      setVoiceMessages((prev) => [...prev, { role: "user", text }]);
      sessionRef.current.sendClientContent({
        turns: [{ role: "user", parts: [{ text }] }],
        turnComplete: true,
      });
    } else {
      // no call → fall back to the text guru (LangGraph)
      stream.submit({ messages: [{ type: "human", content: text }] });
    }
  };

  if (!lesson) return <p>Loading…</p>;
  // console.log("messages", stream.messages);


  function getText(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((p: any) => (typeof p === "string" ? p : p?.text ?? "")).join("");
  }
  return "";
}



  return (
    <div className="h-screen flex flex-col">
      <header className="flex items-center gap-3 px-4 py-3 border-b bg-white">
        {/* back button */}
        <button
          onClick={() => navigate("/dashboard")}
          className="w-9 h-9 flex items-center justify-center rounded-lg border border-gray-200 hover:bg-gray-100 transition"
          aria-label="Back"
        >
          ←
        </button>

        {/* editable title */}
        <input
          value={title}
          onChange={handleTitleChange}
          className="flex-1 px-3 py-2 text-lg font-medium rounded-lg border border-gray-200 outline-none hover:border-gray-300 focus:border-blue-500 transition"
          placeholder="Untitled"
        />

        {/* topic dropdown */}
        <select
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="w-40 h-11 px-3 rounded-lg border border-gray-200 hover:border-gray-300 outline-none transition cursor-pointer"
        >
          <option value="">Select topic</option>
          {topics.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        {/* voice call */}
        <button
          onClick={isCalling ? endCall : startCall}
          className={`px-4 py-2 rounded-lg text-white transition ${
            isCalling ? "bg-red-500 hover:bg-red-600" : "bg-green-500 hover:bg-green-600"
          }`}
        >
          {isCalling ? "End call" : "🎙️ Start call"}
        </button>

        {/* file upload */}
        <label className="flex items-center gap-1 px-4 py-2 rounded-lg border border-gray-200 hover:bg-gray-100 transition cursor-pointer">
          <span>↑</span> File
          <input
            type="file"
            multiple
            hidden
            onChange={(e) => setFiles(e.target.files)}
          />
        </label>
      </header>

     <div className="flex flex-1 min-h-0">
  <div className="flex-1">
    <Excalidraw
      excalidrawAPI={(api)=> (excalidrawRef.current= api)}
      theme="light"
      initialData={{ elements: lesson.whiteboardData?.elements || [] }}
      onChange={handleBoardChange}
    />
  </div>
  <div
    onMouseDown={() => { isDrag.current = true; }}
    className="w-1 cursor-col-resize bg-gray-200 hover:bg-blue-400 transition"
  />

          <div style={{ width: chatWidth }} className="border-l flex flex-col">
          {/* messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
         {stream.messages.map((m) => (
  <div
    key={m.id}
    className={`p-2 rounded-lg text-sm ${
      m.type === "human" ? "bg-blue-100 ml-6" : "bg-gray-100 mr-6"
    }`}
  >
    <ReactMarkdown>{getText(m.content)}</ReactMarkdown>
  </div>
))}

{voiceMessages.map((m, i) =>
  m.role === "tool" ? (
    <div key={`v-${i}`} className="text-xs text-gray-400 italic text-center py-1">
      {m.text}
    </div>
  ) : (
    <div
      key={`v-${i}`}
      className={`p-2 rounded-lg text-sm ${
        m.role === "user" ? "bg-blue-100 ml-6" : "bg-gray-100 mr-6"
      }`}
    >
      <ReactMarkdown>{m.text}</ReactMarkdown>
    </div>
  ),
)}

            {stream.isLoading && (
              <div className="text-xs text-gray-400">guru is thinking…</div>
            )}

            {stream.error && (
              <div className="text-xs text-red-500">
                {stream.error.message}
              </div>
            )}
          </div>

          {/* input */}
          <div className="p-3 border-t flex gap-2">
            <input
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleChat()}
              placeholder="Ask your guru…"
              className="flex-1 px-3 py-2 border rounded-lg outline-none focus:border-blue-500"
            />
            <button
              onClick={handleChat}
              disabled={stream.isLoading}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg disabled:opacity-50"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AgentLessonPage;