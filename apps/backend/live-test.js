import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import pkg from "wavefile";
import fs from "fs";

dotenv.config();
const { WaveFile } = pkg;
const ai = new GoogleGenAI({
  apiKey: process.env.GOOGLE_API_KEY,
});

async function main() {
  const audioChunks = [];
  const session = await ai.live.connect({
    model: "gemini-3.1-flash-live-preview",
    config: {
      responseModalities: ["AUDIO"],
      outputAudioTranscription: {},
      
    },

    callbacks: {
      onopen: () => {
        console.log("Gemini Live session connected!");
      },
      onclose: (e) => {
        console.log(
          "Gemini disconnected. Reason:",
          e?.reason,
          "Code:",
          e?.code,
        );
      },
      onmessage: (message) => {
        const text = message.serverContent?.outputTranscription?.text;
        if (text) process.stdout.write(text);

       const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;


        if (audioData) {
          audioChunks.push(Buffer.from(audioData, "base64"));
        }
      },
      onerror: (e) => {
        console.error("Gemini error:", e?.message);
      },
    },
  });

  session.sendClientContent({
    turns: [
      {
        role: "user",
        parts: [{ text: "sing a song" }],
      },
    ],
    turnComplete: true,
  });

   await new Promise((resolve) => setTimeout(resolve, 5000));

    const pcm = Buffer.concat(audioChunks);
  const samples = new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
  
    const wav = new WaveFile();
    wav.fromScratch(1, 24000, "16", samples);

    fs.writeFileSync("output.wav", wav.toBuffer());
console.log(`\nSaved output.wav (${audioChunks.length} chunks)`);


  console.log("\nClosing connection...");
  session.close();
}

main().catch((error) => {
  console.error("Execution Error:", error);
});
