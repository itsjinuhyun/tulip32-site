// Final harness, step by step: an interactive diagram for the Overview page.
// Play walks one earnings report through the system; click any box for what it does.
import { h, esc, int } from "../lib.js";

const N = {
  ev: { x: 16, y: 150, w: 150, h: 64, t: "Earnings report", s: "company · quarter · cutoff", k: "in",
    d: "One company-quarter. The agent sees only the ticker, the fiscal quarter and the cutoff: 23:59 ET on the day before the announcement. It never sees the date of the report or the answer." },
  m: { x: 230, y: 40, w: 190, h: 64, t: "LLM", s: "reads, decides next step", k: "model",
    d: "Claude Haiku 5.5 at medium effort. Each turn it either calls a tool or submits a forecast, up to 6 model calls per report." },
  g: { x: 230, y: 168, w: 190, h: 56, t: "Leak guard", s: "sandbox + cutoff check", k: "guard",
    d: "Every tool call is checked: the tool must be in this sandbox and the call must be for this report. Each tool also filters its own data to before the cutoff, so nothing from the future can reach the model." },
  t1: { x: 480, y: 40, w: 172, h: 48, t: "Analyst consensus", s: "estimate before cutoff", k: "tool",
    d: "The analysts' median EPS estimate from the last snapshot before the announcement, plus how it moved in recent months." },
  t2: { x: 480, y: 104, w: 172, h: 48, t: "Beat history", s: "past quarters ≤ cutoff", k: "tool",
    d: "Whether the company beat in each earlier quarter, using only reports announced on or before the cutoff." },
  t3: { x: 480, y: 168, w: 172, h: 48, t: "SEC filings search", s: "hybrid + recency", k: "tool",
    d: "The agent writes its own queries. Dense and keyword search over the company's 10-K, 10-Q and 8-K filings, fused and weighted toward recent filings; only filings accepted before the cutoff." },
  db: { x: 480, y: 238, w: 172, h: 44, t: "Filings index", s: "", k: "data",
    d: "SEC filings split into passages (tables kept as rows, section titles in each header), embedded and indexed for keyword search. Tested on a 40-query graded set: recall doubled once recency weighting was added." },
  f: { x: 230, y: 304, w: 190, h: 58, t: "Forecast", s: "P(beat) + rationale", k: "model",
    d: "The agent's probability that reported EPS beats the consensus, with a short written rationale." },
  st: { x: 712, y: 168, w: 140, h: 56, t: "Stat model", s: "beat rates + revisions", k: "data",
    d: "A logistic regression on the same point-in-time data: beat rates (company, sector, all) and analyst revisions. On its own it beats the baseline by about 5%." },
  b: { x: 712, y: 304, w: 140, h: 58, t: "Blend", s: "refit each quarter", k: "out",
    d: "Agent forecast and stat model combined by a logistic fit on earlier quarters only, then applied to the next quarter. This is the final probability." },
  sc: { x: 878, y: 304, w: 108, h: 58, t: "Score", s: "Brier skill", k: "out",
    d: "Brier score against what happened, compared with a baseline that forecasts the share of past reports that beat. Reported with 95% bootstrap intervals." },
};
const P = (id, side) => { const n = N[id]; return { l: [n.x, n.y + n.h / 2], r: [n.x + n.w, n.y + n.h / 2], t: [n.x + n.w / 2, n.y], b: [n.x + n.w / 2, n.y + n.h] }[side]; };
const curve = (a, b) => { const mx = (a[0] + b[0]) / 2; return `M${a[0]},${a[1]} C${mx},${a[1]} ${mx},${b[1]} ${b[0]},${b[1]}`; };
const E = {
  in: curve(P("ev", "r"), P("m", "l")),
  call: `M${P("m", "b")[0]},${P("m", "b")[1]} L${P("g", "t")[0]},${P("g", "t")[1]}`,
  g1: curve(P("g", "r"), P("t1", "l")), g2: curve(P("g", "r"), P("t2", "l")), g3: curve(P("g", "r"), P("t3", "l")),
  r1: "M480,58 C452,58 448,62 420,62", r2: "M480,122 C446,122 446,80 420,80", r3: "M480,186 C440,186 450,94 420,94",
  db: `M566,216 L566,238`,
  sub: "M230,86 C186,86 186,333 230,333",
  fb: curve(P("f", "r"), P("b", "l")),
  sb: `M782,224 L782,304`,
  bs: curve(P("b", "r"), P("sc", "l")),
};
const LABELS = { call: ["tool call", 332, 142], sub: ["submit", 184, 268], sb: ["stat forecast", 790, 268] };
const STEPS = [
  { n: ["ev", "m"], e: ["in"], x: "A report comes in. The agent gets only the company, the quarter and the cutoff, the day before the announcement." },
  { n: ["m", "g", "t1"], e: ["call", "g1", "r1"], x: "It asks for the analyst consensus. The leak guard checks the tool is allowed and the data predates the cutoff." },
  { n: ["m", "g", "t2"], e: ["call", "g2", "r2"], x: "It pulls the company's beat history: only quarters announced on or before the cutoff." },
  { n: ["m", "g", "t3", "db"], e: ["call", "g3", "db", "r3"], x: "It writes its own queries and searches the company's SEC filings, weighted toward the most recent ones." },
  { n: ["m", "f"], e: ["sub"], x: "Within 6 model calls it submits a probability that the company beats, with a written rationale." },
  { n: ["f", "st", "b"], e: ["fb", "sb"], x: "The forecast is blended with a statistical model, refit each quarter on earlier reports only." },
  { n: ["b", "sc"], e: ["bs"], x: "The final probability is scored against what happened: Brier skill vs the baseline." },
];

export function finalFlow({ model = "Claude Haiku 5.5", filings = null } = {}) {
  N.m.t = model;
  if (filings) N.db.s = `${int(filings)} SEC filings`;
  let svg = `<svg class="hx-svg" viewBox="0 0 1000 384" role="img" aria-label="Final harness: data flow for one earnings report">
    <defs><marker id="hx-a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9" fill="none" stroke="context-stroke" stroke-width="1.6"/></marker></defs>
    <rect class="hx-group" x="200" y="14" width="474" height="364" rx="14"/><text class="hx-glbl" x="216" y="32">agent loop · up to 6 calls</text>`;
  for (const [id, d] of Object.entries(E)) svg += `<path class="hx-e ${id.startsWith("r") ? "ret" : ""}" data-e="${id}" d="${d}" marker-end="url(#hx-a)"/>`;
  for (const [id, [t, x, y]] of Object.entries(LABELS)) svg += `<text class="hx-elbl" data-l="${id}" x="${x}" y="${y}" ${id === "sub" ? 'text-anchor="end"' : ""}>${t}</text>`;
  for (const [id, n] of Object.entries(N)) {
    const top = n.y + n.h / 2 + (n.s ? -3 : 5);
    svg += `<g class="hx-n ${n.k}" data-n="${id}" tabindex="0" role="button" aria-label="${esc(n.t)}">
      <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="10"/>
      <text class="t" x="${n.x + n.w / 2}" y="${top}" text-anchor="middle">${esc(n.t)}</text>
      ${n.s ? `<text class="s" x="${n.x + n.w / 2}" y="${top + 17}" text-anchor="middle">${esc(n.s)}</text>` : ""}
    </g>`;
  }
  svg += "</svg>";

  const el = h(`<div class="hx">
    <div class="hx-bar">
      <button class="btn hx-play" aria-label="Play">▶ Play</button>
      <div class="hx-dots">${STEPS.map((_, i) => `<button data-i="${i}" aria-label="Step ${i + 1}">${i + 1}</button>`).join("")}</div>
      <span class="sub hx-hint">click any box for detail</span>
    </div>
    <div class="hx-wrap">${svg}</div>
    <div class="hx-cap"><div class="hx-k"></div><div class="hx-x"></div></div>
  </div>`);
  const cap = el.querySelector(".hx-cap"), play = el.querySelector(".hx-play");
  let step = -1, timer = null;

  function show({ nodes = [], edges = [], k = "", x = "" }) {
    el.querySelectorAll(".hx-n").forEach((g) => g.classList.toggle("on", nodes.includes(g.dataset.n)));
    el.querySelectorAll(".hx-e").forEach((p) => p.classList.toggle("on", edges.includes(p.dataset.e)));
    el.querySelectorAll(".hx-elbl").forEach((t) => t.classList.toggle("on", edges.includes(t.dataset.l)));
    el.classList.toggle("focus", nodes.length > 0);
    cap.querySelector(".hx-k").textContent = k;
    cap.querySelector(".hx-x").textContent = x;
  }
  function go(i) {
    step = (i + STEPS.length) % STEPS.length;
    const s = STEPS[step];
    show({ nodes: s.n, edges: s.e, k: `Step ${step + 1} of ${STEPS.length}`, x: s.x });
    el.querySelectorAll(".hx-dots button").forEach((b, j) => b.classList.toggle("on", j === step));
  }
  function stop() { clearInterval(timer); timer = null; play.textContent = "▶ Play"; }
  function start() { stop(); go(step + 1); timer = setInterval(() => go(step + 1), 3200); play.textContent = "❚❚ Pause"; }
  play.onclick = () => (timer ? stop() : start());
  el.querySelectorAll(".hx-dots button").forEach((b) => (b.onclick = () => { stop(); go(+b.dataset.i); }));
  el.querySelectorAll(".hx-n").forEach((g) => {
    const pick = () => {
      stop();
      const id = g.dataset.n, n = N[id];
      const edges = Object.keys(E).filter((e) => STEPS.some((s) => s.n.includes(id) && s.e.includes(e)));
      show({ nodes: [id], edges, k: n.t, x: n.d });
      el.querySelectorAll(".hx-dots button").forEach((b) => b.classList.remove("on"));
    };
    g.onclick = pick;
    g.onkeydown = (ev) => (ev.key === "Enter" || ev.key === " ") && (ev.preventDefault(), pick());
  });
  // autoplay once visible, unless the reader prefers less motion
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { if (step < 0 && !timer) start(); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(el);
  }
  go(0);
  step = -1; // the first Play (or autoplay) starts at step 1
  return el;
}
