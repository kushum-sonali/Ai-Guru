import { convertToExcalidrawElements } from "@excalidraw/excalidraw";
import dagre from "@dagrejs/dagre";

// ─────────────────────────────────────────────────────────────────────────
// The CONTRACT: what the AI emits (pure semantics — no pixels, no layout).
// ─────────────────────────────────────────────────────────────────────────
export type DiagramNode = {
  id: string;
  label: string;
  shape?: "rectangle" | "diamond" | "ellipse";
  color?: string;
};
export type DiagramEdge = { from: string; to: string; label?: string };
export type DiagramSpec = {
  type?: "flowchart" | "tree" | "list";
  nodes?: DiagramNode[];
  edges?: DiagramEdge[];
};

export type LaidOutDiagram = {
  nodes: { id: string; label: string; elements: any[] }[];
  edges: { from: string; to: string; elements: any[] }[];
};

// ── styling constants ──
const COLORS = ["#1971c2", "#e8590c", "#2f9e44", "#9c36b5", "#c2255c", "#0c8599"];
const ARROW_COLOR = "#e8590c";
const FONT_SIZE = 16;
const PAD_X = 22;
const PAD_Y = 16;
const MIN_W = 120;
const MAX_W = 300;
const LINE_H = FONT_SIZE * 1.35;
const GAP = 140; // empty gap between diagrams

export const clean = (s: unknown) =>
  String(s ?? "").replace(/\\n/g, " ").replace(/\s+/g, " ").trim();

// ── 1. MEASURE TEXT ──────────────────────────────────────────────────────
let _ctx: CanvasRenderingContext2D | null = null;
function measureText(text: string, fontSize = FONT_SIZE): number {
  if (!_ctx) _ctx = document.createElement("canvas").getContext("2d");
  if (!_ctx) return text.length * fontSize * 0.6;
  _ctx.font = `${fontSize}px Excalifont, Virgil, "Comic Sans MS", sans-serif`;
  return _ctx.measureText(text).width;
}

// ── 2. SIZE NODES (auto-fit box to its label) ────────────────────────────
type Size = { w: number; h: number; label: string };
function sizeNodes(nodes: DiagramNode[]): Record<string, Size> {
  const sizes: Record<string, Size> = {};
  for (const n of nodes) {
    const label = clean(n.label);
    const textW = measureText(label);
    const w = Math.min(MAX_W, Math.max(MIN_W, Math.ceil(textW) + PAD_X * 2));
    const contentW = w - PAD_X * 2;
    const lines = Math.max(1, Math.ceil(textW / contentW));
    const h = Math.max(56, Math.ceil(lines * LINE_H) + PAD_Y * 2);
    sizes[n.id] = { w, h, label };
  }
  return sizes;
}

// ── 3. LAYOUT (dagre with real sizes → non-overlapping centers) ──────────
type Pos = Record<string, { x: number; y: number }>;
function layout(nodes: DiagramNode[], edges: DiagramEdge[], sizes: Record<string, Size>): Pos {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "TB", nodesep: 70, ranksep: 110, marginx: 30, marginy: 30 });
  g.setDefaultEdgeLabel(() => ({}));
  nodes.forEach((n) => g.setNode(n.id, { width: sizes[n.id].w, height: sizes[n.id].h }));
  edges.forEach((e) => g.setEdge(e.from, e.to, { width: 80, height: 20 }));
  dagre.layout(g);
  const pos: Pos = {};
  nodes.forEach((n) => {
    const gn = g.node(n.id);
    pos[n.id] = { x: gn.x, y: gn.y };
  });
  return pos;
}

// ── 4. FIND FREE CANVAS: place the diagram where NOTHING exists ───────────
// Guaranteed-empty spot = to the RIGHT of every existing element. Then the
// caller scrolls the viewport there so the user sees it.
function placeInEmptySpace(
  nodes: DiagramNode[],
  pos: Pos,
  sizes: Record<string, Size>,
  existing: any[],
): { offsetX: number; offsetY: number } {
  // top-left of the laid-out diagram (in dagre coords)
  let minL = Infinity, minT = Infinity;
  for (const n of nodes) {
    minL = Math.min(minL, pos[n.id].x - sizes[n.id].w / 2);
    minT = Math.min(minT, pos[n.id].y - sizes[n.id].h / 2);
  }

  // where should the diagram's top-left land in the scene?
  let targetX = 60;
  let targetY = 60;
  if (existing.length) {
    targetX = Math.max(...existing.map((el) => (el.x ?? 0) + (el.width || 0))) + GAP;
    targetY = Math.min(...existing.map((el) => el.y ?? 0));
  }

  // offset so (minL, minT) maps to (targetX, targetY)
  return { offsetX: targetX - minL, offsetY: targetY - minT };
}

// ── 5. BUILD: run the whole pipeline → grouped Excalidraw elements ───────
function build(spec: DiagramSpec, existing: any[]) {
  const nodes = spec.nodes ?? [];
  const edges = (spec.edges ?? []).filter(
    (e) => nodes.some((n) => n.id === e.from) && nodes.some((n) => n.id === e.to),
  );

  const sizes = sizeNodes(nodes);
  const pos = layout(nodes, edges, sizes);
  const offset = placeInEmptySpace(nodes, pos, sizes, existing);

  const prefix = `d${Date.now()}-`;
  const nid = (raw: string) => `${prefix}${raw}`;
  const eid = (i: number) => `${prefix}edge-${i}`;

  const nodeSkeletons = nodes.map((n, i) => {
    const s = sizes[n.id];
    const p = pos[n.id];
    const color = n.color || COLORS[i % COLORS.length];
    const shape =
      n.shape === "diamond" ? "diamond" : n.shape === "ellipse" ? "ellipse" : "rectangle";
    return {
      type: shape,
      id: nid(n.id),
      x: offset.offsetX + p.x - s.w / 2,
      y: offset.offsetY + p.y - s.h / 2,
      width: s.w,
      height: s.h,
      strokeColor: color,
      backgroundColor: "transparent",
      strokeWidth: 2,
      ...(shape === "rectangle" ? { roundness: { type: 3 } } : {}),
      label: { text: s.label, fontSize: FONT_SIZE, strokeColor: color },
    };
  });

  // count edges per node-pair so parallel ones can be spread apart
  const pairTotal: Record<string, number> = {};
  edges.forEach((e) => {
    const k = [e.from, e.to].sort().join("|");
    pairTotal[k] = (pairTotal[k] || 0) + 1;
  });
  const pairSeen: Record<string, number> = {};

  const edgeSkeletons = edges.map((e, i) => {
    const pf = pos[e.from];
    const pt = pos[e.to];
    const sf = sizes[e.from];
    const st = sizes[e.to];
    // if multiple edges share this pair, shift each sideways so they don't overlap
    const k = [e.from, e.to].sort().join("|");
    const idx = (pairSeen[k] = (pairSeen[k] ?? -1) + 1);
    const spread = pairTotal[k] > 1 ? (idx - (pairTotal[k] - 1) / 2) * 46 : 0;
    const startX = pf.x + spread;
    const startY = pf.y + sf.h / 2; // bottom-center of the "from" box
    const endX = pt.x + spread;
    const endY = pt.y - st.h / 2; // top-center of the "to" box
    return {
      type: "arrow",
      id: eid(i),
      x: offset.offsetX + startX,
      y: offset.offsetY + startY,
      // explicit geometry so the arrow actually spans box → box
      points: [
        [0, 0],
        [endX - startX, endY - startY],
      ],
      strokeColor: ARROW_COLOR,
      strokeWidth: 2,
      // bind only single edges; parallel edges stay unbound so the sideways
      // spread isn't snapped back to the box center by Excalidraw's binding
      ...(spread === 0
        ? { start: { id: nid(e.from) }, end: { id: nid(e.to) } }
        : {}),
      ...(e.label ? { label: { text: clean(e.label), fontSize: 13 } } : {}),
    };
  });

  const all = convertToExcalidrawElements([...nodeSkeletons, ...edgeSkeletons] as any);

  const nodeGroups = nodes.map((n) => {
    const boxId = nid(n.id);
    return {
      id: n.id,
      label: sizes[n.id].label,
      elements: all.filter((el: any) => el.id === boxId || el.containerId === boxId),
    };
  });
  const edgeGroups = edges.map((e, i) => {
    const arrowId = eid(i);
    return {
      from: e.from,
      to: e.to,
      elements: all.filter((el: any) => el.id === arrowId || el.containerId === arrowId),
    };
  });

  return { all, nodeGroups, edgeGroups };
}

// ── PUBLIC — draw in empty space, scroll the view there, reveal ──────────
export async function renderDiagram(
  api: any,
  spec: DiagramSpec,
  opts: { revealMs?: number } = {},
): Promise<void> {
  if (!api || !spec?.nodes?.length) return;
  const revealMs = opts.revealMs ?? 250;
  const existing: any[] = api.getSceneElements?.() ?? [];
  const { all } = build(spec, existing);
  if (!all.length) return;

  // move the viewport to the (empty) area where the new diagram will draw
  api.scrollToContent?.(all, { fitToContent: true, animate: true });

  // reveal one element at a time, ON TOP of the existing board (never wipe)
  const shown: any[] = [...existing];
  for (const el of all) {
    shown.push(el);
    api.updateScene({ elements: [...shown] });
    await new Promise((r) => setTimeout(r, revealMs));
  }
}

// ── PUBLIC B — lay out but DON'T draw (kept for the synced-reveal path) ──
export function layoutDiagram(spec: DiagramSpec, existing: any[]): LaidOutDiagram {
  if (!spec?.nodes?.length) return { nodes: [], edges: [] };
  const { nodeGroups, edgeGroups } = build(spec, existing);
  return { nodes: nodeGroups, edges: edgeGroups };
}
