import { useRef } from "react";
import { GoogleGenAI, Modality } from "@google/genai";


const ai = new GoogleGenAI({
  apiKey: import.meta.env.VITE_GOOGLE_API_KEY,
});

function Voice() {
  const nextStart = useRef(0);
  const playCtx = useRef<AudioContext | null>(null);

  const start = async () => {
    playCtx.current = new AudioContext({ sampleRate: 24000 }); // guru's voice is 24000 Hz

    // 1. connect to Gemini
    const session = await ai.live.connect({
      model: "gemini-3.1-flash-live-preview",
      config: { responseModalities: [Modality.AUDIO] },
      callbacks: {
        onopen: () => console.log("connected"),
        onmessage: (msg: any) => {
          const audio = msg.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
          if (audio) play(audio);
        },
         onerror: (e: any) => console.log("error:", e?.message),      // ← was missing
         onclose: (e: any) => console.log("closed:", e?.reason, e?.code),

      },
    });

    // 2. open mic at 16000 Hz
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const micCtx = new AudioContext({ sampleRate: 16000 });
    const source = micCtx.createMediaStreamSource(stream);
    const processor = micCtx.createScriptProcessor(4096, 1, 1);

    // 3. send each batch of mic audio up
    processor.onaudioprocess = (e) => {
      const f32 = e.inputBuffer.getChannelData(0);
      const i16 = new Int16Array(f32.length);
      for (let i = 0; i < f32.length; i++) i16[i] = f32[i] * 32767; // Float32 -> Int16
      const base64 = btoa(String.fromCharCode(...new Uint8Array(i16.buffer)));
      session.sendRealtimeInput({ audio: { data: base64, mimeType: "audio/pcm;rate=16000" } });
    };

    source.connect(processor);
    processor.connect(micCtx.destination);
  };

  // play one chunk of the guru's voice
  const play = (base64: string) => {
    const ctx = playCtx.current!;
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const i16 = new Int16Array(bytes.buffer);
    const f32 = Float32Array.from(i16, (v) => v / 32768); // Int16 -> Float32

    const buf = ctx.createBuffer(1, f32.length, 24000);
    buf.copyToChannel(f32, 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    const t = Math.max(nextStart.current, ctx.currentTime);
    src.start(t);
    nextStart.current = t + buf.duration; // queue next chunk right after this one
  };

  return <button onClick={start}>Start call</button>;
}

export default Voice;
