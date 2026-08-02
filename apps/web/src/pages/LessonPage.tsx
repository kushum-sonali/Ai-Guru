import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Excalidraw } from "@excalidraw/excalidraw";
import "@excalidraw/excalidraw/index.css";
import ReactMarkdown from "react-markdown";
import api from "../api/axios";
import { Button, Menu, MenuItem, Select } from "@mui/material";
import { useSelector } from "react-redux";
import { useRef } from "react";
import type { RootState } from "../store/store";
function LessonPage() {
  const { id } = useParams();
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);
  const topics = useSelector((s: RootState) => s.user.topics);
  const navigate = useNavigate();
  const [lesson, setLesson] = useState(null);
  const [whiteboardData, setWhiteboardData] = useState(null);
  const [inputText, setInputText] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([]);
  const user = useSelector((s: RootState) => s.user);
  const eventSourceRef = useRef<EventSource | null>(null);
  const [streaming, setStreaming] = useState("");
  useEffect(() => {
    const fetchLesson = async () => {
      try {
        const res = await api.get(`/lessons/${id}`);
        
        
        setLesson(res.data.lesson);
      } catch (err) {
  console.log(err.status);   // 400, 401, 500 etc
  console.log(err.message);  
  if(err.status === 401) {
    navigate("/login");
  }
}
    };
    fetchLesson();
  }, [id]);


  useEffect(() => {
    if (lesson) {
      setTitle(lesson.title || "");
    }
  }, [lesson]);




  const titleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleTitleChange = (e) => {
    const newTitle = e.target.value;
    setTitle(newTitle); // update UI immediately

    if (titleTimer.current) clearTimeout(titleTimer.current);
    titleTimer.current = setTimeout(() => {
      api
        .patch(`/lessons/${id}`, { title: newTitle })
        .catch((err) => console.log("title save failed", err));
    }, 800);
  };

  const boardTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleBoardChange = (elements) => {
    return;
    if (boardTimer.current) clearTimeout(boardTimer.current);
    boardTimer.current = setTimeout(() => {
      api
        .patch(`/lessons/${id}`, { whiteboardData: { elements } })
        .catch((e) => console.log("board save failed", e));
    }, 1000);
  };

  const handleChat = async () => {
    console.log("cliked");
    if (!inputText.trim()) return;
    const text = inputText;
    setInputText("");
    setMessages((prev) => [...prev, { text, sender: "user" }]);
    setSending(true);
    try {
      const res = await fetch("http://localhost:3000/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message: text, lessonId: lesson?._id }),
      });
      const { lessonId } = await res.json();
      console.log("response", res);

      const eventSource = new EventSource(
       `http://localhost:3000/api/chat/${encodeURIComponent(lessonId)}`
      );

      eventSourceRef.current = eventSource;
      setMessages((prev) => [...prev, { text: "", sender: "ai" }]); 

eventSource.onmessage = (e) => {
  const { text } = JSON.parse(e.data);
  setMessages((prev) => {
    const copy = [...prev];
    const last = copy[copy.length - 1];
    copy[copy.length - 1] = { ...last, text: last.text + text };
    return copy;
  });
};
eventSource.addEventListener("done", () => eventSource.close());
eventSource.onerror = () => eventSource.close();

    } catch (error) {
     
      console.error("chat error:", error);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => () => eventSourceRef.current?.close(), []);

  if (!lesson) return <p>Loading…</p>;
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
      <div className="flex flex-1">
        <div className="flex-1">
          <Excalidraw
            theme="light"
            initialData={{ elements: lesson.whiteboardData?.elements || [] }}
            onChange={handleBoardChange}
          />
        </div>
        <div className="w-80 border-l flex flex-col">
          {/* messages */}
<div className="flex-1 overflow-y-auto p-4 space-y-3">
  {streaming && (
    <>
    {streaming}
    </>
  )}
</div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m, i) => (
              <div
                key={i}
                className={`p-2 rounded-lg text-sm ${
                  m.role === "user" ? "bg-blue-100 ml-6" : "bg-gray-100 mr-6"
                }`}
              >
                <ReactMarkdown>{m.text}</ReactMarkdown>
              </div>
            ))}
            {sending && (
              <div className="text-xs text-gray-400">guru is thinking…</div>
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
              disabled={sending}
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

export default LessonPage;
