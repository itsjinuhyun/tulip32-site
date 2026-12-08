// Animated box-and-arrow diagrams (harness, sandbox, RAG pipeline).
import { esc } from "./lib.js";

// nodes: [{id, x, y, w, h, t, s, c, kind, off, tip}]
// edges: [{d (path) | from/to + fromSide/toSide, label, lx, ly, pulse, off, green}]
// groups: [{x, y, w, h, label}]
export function diagram({ w, h, nodes, edges, groups = [] }) {
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const port = (n, side) => ({
    l: [n.x, n.y + n.h / 2], r: [n.x + n.w, n.y + n.h / 2],
    t: [n.x + n.w / 2, n.y], b: [n.x + n.w / 2, n.y + n.h],
  }[side]);
  const pathFor = (e) => {
    if (e.d) return e.d;
    const a = port(byId[e.from], e.fs || "r"), b = port(byId[e.to], e.ts || "l");
    const horiz = (e.fs || "r") === "r" || (e.fs || "r") === "l";
    if (horiz) {
      const mx = (a[0] + b[0]) / 2;
      return `M${a[0]},${a[1]} C${mx},${a[1]} ${mx},${b[1]} ${b[0]},${b[1]}`;
    }
    const my = (a[1] + b[1]) / 2;
    return `M${a[0]},${a[1]} C${a[0]},${my} ${b[0]},${my} ${b[0]},${b[1]}`;
  };
  let s = `<svg class="chart" viewBox="0 0 ${w} ${h}" role="img"><defs>
    <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9" fill="none" stroke="var(--muted)" stroke-width="1.4"/></marker></defs>`;
  groups.forEach((g) => (s += `<g class="group"><rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="12"/><text x="${g.x + 12}" y="${g.y + 18}">${esc(g.label)}</text></g>`));
  edges.forEach((e, i) => {
    const d = pathFor(e);
    s += `<path class="edge ${e.off ? "off" : ""}" d="${d}" marker-end="url(#arr)" id="e${i}"/>`;
    if (e.label) s += `<text class="elbl" x="${e.lx}" y="${e.ly}" text-anchor="${e.anchor || "middle"}">${esc(e.label)}</text>`;
  });
  nodes.forEach((n) => {
    const lines = [n.t, n.s, n.c].filter(Boolean).length;
    const top = n.y + n.h / 2 - (lines - 1) * 8 + 4;
    s += `<g class="node ${n.kind || ""} ${n.off ? "off" : ""}"${n.tip ? ` data-tip="${esc(n.tip)}"` : ""}>
      <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="9"/>
      <text class="t" x="${n.x + n.w / 2}" y="${top}" text-anchor="middle">${esc(n.t)}</text>
      ${n.s ? `<text class="s" x="${n.x + n.w / 2}" y="${top + 16}" text-anchor="middle">${esc(n.s)}</text>` : ""}
      ${n.c ? `<text class="c" x="${n.x + n.w / 2}" y="${top + (n.s ? 31 : 16)}" text-anchor="middle">${esc(n.c)}</text>` : ""}
    </g>`;
  });
  edges.forEach((e, i) => {
    if (!e.pulse || e.off) return;
    const d = pathFor(e);
    const [dur, begin] = e.pulse;
    s += `<circle r="3.6" class="pulse ${e.green ? "g" : ""}" opacity="0"><animateMotion dur="${dur}s" begin="${begin}s" repeatCount="indefinite" path="${d}" keyPoints="0;1" keyTimes="0;1" calcMode="linear"/><animate attributeName="opacity" values="0;1;1;0" keyTimes="0;.1;.85;1" dur="${dur}s" begin="${begin}s" repeatCount="indefinite"/></circle>`;
  });
  return s + "</svg>";
}

// The forecasting harness. tools: list of enabled tool names (null = show all as available).
export function harness(tools, { model = "Model", cutoff = "", compact = false, nEvents = null, table = "chunks_v1", search = "hybrid top-100 + recency" } = {}) {
  const on = (t) => !tools || tools.includes(t);
  const hasSearch = on("search_filings");
  const nodes = [
    { id: "ev", x: 16, y: 40, w: 170, h: 62, t: "Events table", s: "1 frozen I/B/E/S event", kind: "data", tip: "events.parquet: ticker, fiscal period, consensus, actual, announcement date and cutoff. The agent only ever sees the event_id, ticker and fiscal period." },
    { id: "sb", x: 16, y: 150, w: 170, h: 62, t: "Sandbox", s: "which tools are allowed", kind: "data", tip: "configs/sandboxes.yaml maps a sandbox name to its list of tools." },
    { id: "mc", x: 16, y: 260, w: 170, h: 62, t: "Model config", s: cutoff ? `cutoff ${cutoff}` : "model, params, cutoff", kind: "data", tip: "configs/model*.yaml: model id, request params and the training cutoff used to tag events pre/post." },
    { id: "m", x: 290, y: 40, w: 200, h: 70, t: model, s: "decides the next step", c: "≤ 6 calls", kind: "model", tip: "One model call per step (model.py, via the NYU Portkey gateway). It either requests tools or submits the forecast." },
    { id: "g", x: 290, y: 176, w: 200, h: 62, t: "Leak guard", s: "tool in sandbox · event_id matches", kind: "guard", tip: "agent.py rejects any tool outside the sandbox or any call for a different event_id." },
    { id: "f", x: 290, y: 300, w: 200, h: 58, t: "submit_forecast", s: "p_beat ∈ [0,1] + rationale", kind: "model", tip: "Ends the loop. Invalid values are sent back as an error." },
    { id: "t1", x: 566, y: 20, w: 186, h: 50, t: "get_consensus", s: "consensus EPS", kind: on("get_consensus") ? "" : "", off: !on("get_consensus"), tip: "Consensus EPS (median of the latest I/B/E/S snapshot before the announcement)." },
    { id: "t2", x: 566, y: 80, w: 186, h: 50, t: "get_beat_history", s: "past beats, ≤ cutoff", off: !on("get_beat_history"), tip: "This company's earlier quarters announced on or before the cutoff, beat 1/0." },
    { id: "tb", x: 566, y: 140, w: 186, h: 50, t: "get_base_rate", s: "share that beat, ≤ cutoff", off: !on("get_base_rate"), tip: "Share of earlier reports that beat: all companies, this sector, this company; only reports announced on or before the cutoff." },
    { id: "t3", x: 566, y: 200, w: 186, h: 50, t: "search_filings", s: `${search}, < cutoff`, off: !hasSearch, tip: `Top-k passages from this company's SEC filings accepted before the end of the cutoff day${search.includes("recency") ? "; 180-day recency weighting" : ""}.` },
    { id: "d1", x: 820, y: 60, w: 164, h: 58, t: "events.parquet", s: nEvents ? `${nEvents.toLocaleString("en-US")} events` : "events", kind: "data", off: !on("get_consensus") && !on("get_beat_history") && !on("get_base_rate") },
    { id: "d2", x: 820, y: 194, w: 164, h: 62, t: `LanceDB ${table}`, s: "SEC passages + BM25", c: "gemini-embedding-001", kind: "data", off: !hasSearch },
    { id: "sc", x: 566, y: 300, w: 186, h: 58, t: "Scoring", s: "Brier vs base & ticker rate", kind: "out", tip: "scoring.py: Brier score per event against two no-model baselines, split pre/post the model's training cutoff." },
    { id: "out", x: 820, y: 300, w: 164, h: 58, t: "Run folder", s: "config · trace · scores", kind: "out", tip: "runs/<model>/<sandbox>_<time>_n<N>/: config.json (with git hash), trace.jsonl (every message), scores.csv, summary.csv." },
  ];
  const edges = [
    { from: "ev", to: "m", pulse: [3.2, 0] },
    { from: "sb", to: "m", pulse: [3.2, 0.2] },
    { from: "mc", to: "m", pulse: [3.2, 0.4] },
    { from: "m", to: "g", fs: "b", ts: "t", label: "tool_use", lx: 432, ly: 148, anchor: "start", pulse: [2.4, 0.6] },
    { from: "g", to: "t1", off: !on("get_consensus"), pulse: [2.4, 1.2], green: true },
    { from: "g", to: "t2", off: !on("get_beat_history"), pulse: [2.4, 1.3], green: true },
    { from: "g", to: "tb", off: !on("get_base_rate"), pulse: [2.4, 1.35], green: true },
    { from: "g", to: "t3", off: !hasSearch, pulse: [2.4, 1.4], green: true },
    { from: "t1", to: "d1", off: !on("get_consensus") },
    { from: "t2", to: "d1", off: !on("get_beat_history") },
    { from: "tb", to: "d1", off: !on("get_base_rate") },
    { from: "t3", to: "d2", off: !hasSearch },
    { d: "M566,40 C520,40 520,62 490,62", label: "tool_result", lx: 528, ly: 22, pulse: [2.4, 2.0] },
    { d: "M290,90 C250,90 250,329 290,329", label: "submit", lx: 236, ly: 214, anchor: "end", pulse: [3.2, 2.6] },
    { from: "f", to: "sc", pulse: [3.2, 3.0] },
    { from: "sc", to: "out", pulse: [3.2, 3.3] },
  ];
  const groups = [{ x: 268, y: 8, w: 500, h: 362, label: "agent loop · one event" }];
  return diagram({ w: 1000, h: compact ? 380 : 380, nodes, edges, groups });
}

// RAG pipeline: offline index build (top) and query time (bottom).
export function ragDiagram(stats) {
  const n = (x) => (x == null ? "–" : x.toLocaleString("en-US"));
  const nodes = [
    { id: "edgar", x: 16, y: 40, w: 150, h: 58, t: "SEC EDGAR", s: "10-K · 10-Q · 8-K 2.02", kind: "data", tip: "collect_sec_filings.py downloads filings from 2019 on. filed_at = SEC acceptance time (ET)." },
    { id: "txt", x: 200, y: 40, w: 160, h: 58, t: "Clean text", s: `${n(stats.filings)} filings`, tip: "Tables become one line per row; earnings 8-Ks keep the EX-99.1 press release. Filer quirks fixed in overrides.yaml." },
    { id: "chunk", x: 394, y: 40, w: 170, h: 58, t: "Chunk", s: "≤ 500 tokens · 50 overlap", c: "header: ticker | form | period | filed | section", tip: "Section titles start new chunks; each chunk gets a header used for both search and display." },
    { id: "emb", x: 598, y: 40, w: 170, h: 58, t: "Embed", s: "gemini-embedding-001", c: "3,072 dims · cached", kind: "model", tip: "Embedded via the NYU Portkey gateway; cached per accession in data/index/emb_cache_v1/." },
    { id: "db", x: 802, y: 40, w: 180, h: 58, t: "LanceDB chunks_v1", s: `${n(stats.chunks)} chunks`, c: "vectors · BM25 · filter idx", kind: "data", tip: "Add-only table. Bitmap index on ticker, btree on filed_us for fast prefiltering." },
    { id: "q", x: 16, y: 210, w: 150, h: 58, t: "Agent query", s: "e.g. 'gross margin outlook'", kind: "model" },
    { id: "f", x: 200, y: 210, w: 160, h: 58, t: "Cutoff filter", s: "ticker = T · filed < cutoff", kind: "guard", tip: "Ticker and cutoff come from the event, never from the model. Applied as a prefilter and checked again on the results." },
    { id: "hy", x: 394, y: 210, w: 170, h: 58, t: "Hybrid top-100", s: "dense + BM25 → RRF", tip: "Dense and keyword search each return 100; reciprocal rank fusion merges them." },
    { id: "rec", x: 598, y: 210, w: 170, h: 58, t: "Recency", s: "× 0.5^(age / 180 days)", tip: "Older filings are down-weighted so the latest quarter's guidance is not crowded out. This doubled Recall@6." },
    { id: "k", x: 802, y: 210, w: 180, h: 58, t: "Top k passages", s: "default 6, max 10", kind: "out" },
  ];
  const edges = [
    { from: "edgar", to: "txt", pulse: [2.6, 0] }, { from: "txt", to: "chunk", pulse: [2.6, 0.3] },
    { from: "chunk", to: "emb", pulse: [2.6, 0.6] }, { from: "emb", to: "db", pulse: [2.6, 0.9] },
    { from: "q", to: "f", pulse: [2.6, 1.4], green: true }, { from: "f", to: "hy", pulse: [2.6, 1.7], green: true },
    { from: "hy", to: "rec", pulse: [2.6, 2.0] }, { from: "rec", to: "k", pulse: [2.6, 2.3] },
    { d: "M892,98 C892,150 479,150 479,210", label: "search", lx: 690, ly: 140 },
  ];
  const groups = [
    { x: 4, y: 8, w: 990, h: 106, label: "offline · built once, add-only" },
    { x: 4, y: 178, w: 990, h: 106, label: "query time · ~0.5 s" },
  ];
  return diagram({ w: 1000, h: 292, nodes, edges, groups });
}
