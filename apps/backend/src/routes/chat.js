import express from "express"
import { createAgent, tool } from "langchain"
import * as z from "zod"
import dotenv from "dotenv"
dotenv.config()

const router = express.Router();

const getWeather = tool(
  (input) => `It's always sunny in ${input.city}!`,   // ① add `input` param
  {
    name: "get_weather",
    description: "Get the weather for a given city",
    schema: z.object({ city: z.string() }),
  }
);

const agent = createAgent({
  model: "google-genai:gemini-3.1-flash-lite",
  tools: [getWeather],                     
});


const sessions= new Map();

router.post("/", async (req, res) => {
  try {
    const { message, lessonId } = req.body; 
    if (!message || !lessonId) {
      return res.status(400).json({ error: "Missing message or lessonId" });  
    }   
    console.log("req.body",message,lessonId)
   sessions.set(lessonId,message)
   res.status(200).json({ message: "Message stored successfully" , lessonId });                        
  } catch (error) {
    console.log("error", error);
    res.status(500).json({ error: error.message });   
  }
});

router.get("/:lessonId", async (req, res) => {
  const { lessonId } = req.params;
  const message = sessions.get(lessonId);
  if (!message) return res.status(404).json({ error: "No message found" });

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  sessions.delete(lessonId); // a reconnect now hits the 404 above instead of re-running

  try {
    const stream = await agent.stream(
      { messages: [{ role: "human", content: message }] },
      { streamMode: "messages" }
    );

    for await (const [chunk] of stream) {       // chunk is [message, metadata]
      const text = chunk?.content;
      if (typeof text === "string" && text.length > 0) {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }
    res.write(`event: done\ndata: {}\n\n`);      // tell the client to stop
    res.end();
  } catch (error) {
    res.write(`event: error\ndata: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});
export default router;