import { createAgent, tool } from "langchain";
import { MemorySaver } from "@langchain/langgraph";
import * as z from "zod";

// Draw a flow diagram on the whiteboard.
// NOTE: the server can't touch the browser canvas — it just echoes the
// diagram back. The FRONTEND watches the stream for this tool call and
// actually draws it on Excalidraw.
const drawOnWhiteboard = tool(
  async ({ nodes, edges }) => {
    return JSON.stringify({ nodes, edges });
  },
  {
    name: "draw_on_whiteboard",
    description:
      "Draw a flow diagram on the whiteboard to explain a concept. " +
      "Use nodes for steps/components and edges for how they connect.",
    schema: z.object({
      nodes: z.array(z.object({ id: z.string(), label: z.string() })),
      edges: z.array(
        z.object({
          from: z.string(),
          to: z.string(),
          label: z.string().optional(),
        }),
      ),
    }),
  },
);

export const agent = createAgent({
  // NOTE: a non-"thinking" model — thinking models (gemini-flash-latest / 2.5)
  // require a thought_signature for multi-turn tool calls that the older
  // @langchain/google-genai SDK doesn't send, which 400s. 2.0-flash avoids it.
  model: "google-genai:gemini-2.0-flash",
  // No tools here: the old @langchain/google-genai SDK can't coerce the
  // tool-result message and crashes the text stream. Diagrams are handled by
  // the VOICE guru (Gemini Live), which draws reliably. Text guru = Q&A only.
  tools: [],
  // Be honest: this text guru CANNOT draw — only the voice call can.
  prompt:
    "You are a coding mentor that answers in text only. You CANNOT draw on the " +
    "whiteboard — only the live voice call can do that. If the user asks for a " +
    "diagram or to show something 'on the whiteboard', do NOT pretend you drew " +
    "it. Instead say: 'Click Start call and I'll draw it for you live.' Never " +
    "claim you showed anything on the whiteboard.",
  checkpointer: new MemorySaver(),
});
