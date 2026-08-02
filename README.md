# 🎙️ AI Guru

An **AI mentor you talk to** — not type at. It teaches developers step by step, from beginner to advanced, holds a real-time voice conversation like a call, and **draws flow diagrams on a whiteboard while it explains**, the way a good teacher fills a board. It can also **search the web** for accurate facts and be **interrupted mid-sentence**.

## Why

Most beginners already have AI tools — they just don't know how to *use* them (prompting, agents, where AI fits in a workflow). Docs and chatbots don't close that gap. An AI that **sits beside you — listens, guides, corrects, draws, and teaches when it matters** — does.

## Features

- 🎙️ **Real-time voice** — talk to the mentor, it talks back (Gemini Live, native audio)
- ✏️ **Live whiteboard** — it draws flow diagrams as it explains, synced to its voice
- 🔎 **Web search** — pulls accurate facts from docs / GitHub / Stack Overflow (Tavily)
- ⏸️ **Interruptible** — cut it off mid-sentence and it pivots (barge-in)
- 💬 **Persistent chat + board** — reopen a lesson and your history is there
- 🔐 **Auth** — email/password + Google OAuth

## Tech stack

| Layer | Tech |
|-------|------|
| Voice AI | Google **Gemini Live API** (native audio) via `@google/genai` + **Web Audio API** |
| Whiteboard | **Excalidraw** + **dagre** (graph auto-layout) |
| Text agent | **LangGraph** + **LangChain** |
| Web search | **Tavily API** (server-side) |
| Frontend | **React 19** + **Vite** + **TypeScript** + **Tailwind** + **Redux Toolkit** |
| Backend | **Node** + **Express** + **MongoDB** (Mongoose) + **JWT** |
| Monorepo | **Turborepo** + **pnpm** |

## How the real-time voice works

```
mic → Web Audio capture → 48kHz float → 16kHz 16-bit PCM → base64
    → Gemini Live (WebSocket) → understands the audio DIRECTLY (no speech-to-text)
    → streams back 24kHz audio + a live transcript
    → browser plays audio gaplessly + shows transcript
```

The guru **chains tools** in one turn: `web_search` (browser → backend → Tavily → facts) → `draw_on_whiteboard` (a rendering engine: measure text → dagre layout → Excalidraw) → then speaks the answer.

**Key idea:** the AI never outputs pixel coordinates. It describes *structure* (nodes + edges); the [whiteboard engine](apps/web/src/whiteboard/engine.ts) decides *where* — measuring text, laying out with dagre, and placing diagrams in empty canvas. *Intelligence vs. rendering.*

## Project structure

```
apps/
  web/       React + Vite frontend (voice guru, whiteboard, chat)
  backend/   Express API + MongoDB + LangGraph agent + /search
  docs/      (unused turborepo starter)
packages/    shared config / components
```

## Getting started

### Prerequisites
- Node 18+, pnpm
- MongoDB (local or [Atlas](https://www.mongodb.com/atlas))
- A **Google Gemini** API key and a **Tavily** API key

### 1. Install
```sh
pnpm install
```

### 2. Configure env
Copy the examples and fill in your keys:
```sh
cp apps/backend/.env.example apps/backend/.env
cp apps/web/.env.example apps/web/.env
```

### 3. Run (3 processes)
```sh
# Terminal 1 — Express API (:3000)
cd apps/backend && pnpm start

# Terminal 2 — LangGraph text agent (:2024)
cd apps/backend && npx @langchain/langgraph-cli dev

# Terminal 3 — frontend (:5173)
cd apps/web && pnpm dev
```

Open http://localhost:5173, create a lesson, and click **Start call**. 🎧 *Use headphones* — otherwise the mic hears the guru and interruption won't work.

## The tools (agentic)

Both tools follow the same 4 beats — **declare → call → handle → respond**:

- **`draw_on_whiteboard`** — the AI sends `{ nodes, edges }`; the engine renders a laid-out flowchart on Excalidraw.
- **`web_search`** — the AI sends `{ query }`; the browser calls the backend `/search`, which queries Tavily and returns `{ answer, sources }`.

## Notes & limitations

- ⚠️ The in-browser voice guru uses a Gemini key that ships in the frontend bundle — fine for local/demo, **not** for a public production site. Move the Live session to a server relay before launching.
- The **voice guru** is the primary experience; the LangGraph text agent is a secondary text-chat brain.

---

Built as a learning project — real-time voice AI, agentic tool-calling, and live diagram rendering from scratch.
