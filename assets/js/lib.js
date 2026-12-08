// Shared helpers: data loading, formatting, DOM, tooltip, drawer.

const cache = {};
export async function load(name) {
  if (!cache[name]) cache[name] = fetch(`data/${name}`).then((r) => {
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    return r.json();
  });
  return cache[name];
}

export const D = {}; // filled by main.js: project, runs, events, companies, rag, mem
export const PUB = () => !!D.project?.public; // public copy (site/build_public.py): no licensed values, no backlog, no run dates

// ---------- formatting ----------
export const f2 = (x) => (x == null ? "–" : x.toFixed(2));
export const f3 = (x) => (x == null ? "–" : x.toFixed(3));
export const f4 = (x) => (x == null ? "–" : x.toFixed(4));
export const pct = (x, d = 0) => (x == null ? "–" : `${(x * 100).toFixed(d)}%`);
export const int = (x) => (x == null ? "–" : Math.round(x).toLocaleString("en-US"));
export const usd = (x) => (x == null ? "–" : x < 1 ? `$${x.toFixed(2)}` : `$${x.toLocaleString("en-US", { maximumFractionDigits: x < 100 ? 2 : 0, minimumFractionDigits: x < 100 ? 2 : 0 })}`);
export const signed = (x, d = 4) => (x == null ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(d)}`);
export const compact = (x) => (x == null ? "–" : x >= 1e6 ? `${(x / 1e6).toFixed(1)}M` : x >= 1e3 ? `${(x / 1e3).toFixed(x >= 1e4 ? 0 : 1)}k` : `${x}`);
export function dur(s) {
  if (s == null) return "–";
  if (s < 90) return `${s} s`;
  if (s < 5400) return `${Math.round(s / 60)} min`;
  return `${(s / 3600).toFixed(1)} h`;
}
export function date(iso, opts = { month: "short", day: "numeric", year: "numeric" }) {
  if (!iso) return "–";
  const d = new Date(iso.length === 10 ? iso + "T12:00:00" : iso);
  return d.toLocaleDateString("en-US", opts);
}
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- DOM ----------
export function h(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------- colors ----------
export const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
export function sandboxColor(id) {
  // one color per sandbox: S<n> uses --s<n> (palette in app.css; wraps after S6)
  if (id === "BASE") return "var(--base)";
  const n = Number(String(id).replace(/^S/, ""));
  return Number.isInteger(n) ? `var(--s${n % 7})` : "var(--base)";
}
// probability -> color from miss (0) to beat (1), via neutral at 0.5
export function pColor(p) {
  if (p == null) return "var(--line)";
  return p >= 0.5 ? `color-mix(in oklab, var(--beat) ${Math.round((p - 0.5) * 200)}%, var(--line-2))`
    : `color-mix(in oklab, var(--miss) ${Math.round((0.5 - p) * 200)}%, var(--line-2))`;
}

// ---------- tooltip ----------
const tip = () => document.getElementById("tip");
export function showTip(e, html) {
  const t = tip();
  t.innerHTML = html;
  t.style.opacity = 1;
  const w = t.offsetWidth, hgt = t.offsetHeight;
  let x = e.clientX + 14, y = e.clientY + 14;
  if (x + w > innerWidth - 8) x = e.clientX - w - 14;
  if (y + hgt > innerHeight - 8) y = e.clientY - hgt - 14;
  t.style.left = `${x}px`;
  t.style.top = `${y}px`;
}
export const hideTip = () => (tip().style.opacity = 0);
// any element with data-tip gets a tooltip
document.addEventListener("mousemove", (e) => {
  const el = e.target.closest?.("[data-tip]");
  if (el) showTip(e, el.dataset.tip);
  else hideTip();
});

// ---------- drawer ----------
export function openDrawer(head, body) {
  const d = document.getElementById("drawer");
  d.innerHTML = "";
  const hd = h(`<div class="dh"><div class="hd"></div><button class="x-btn" aria-label="Close">×</button></div>`);
  hd.querySelector(".hd").append(head);
  hd.querySelector("button").onclick = closeDrawer;
  const bd = h(`<div class="db"></div>`);
  bd.append(body);
  d.append(hd, bd);
  d.scrollTop = 0;
  d.classList.add("on");
  document.getElementById("drawer-bg").classList.add("on");
}
export function closeDrawer() {
  document.getElementById("drawer").classList.remove("on");
  document.getElementById("drawer-bg").classList.remove("on");
}
document.addEventListener("keydown", (e) => e.key === "Escape" && closeDrawer());

// ---------- routing ----------
export function parseHash() {
  const [path, q] = location.hash.replace(/^#/, "").split("?");
  const parts = (path || "/").split("/").filter(Boolean);
  return { parts, q: Object.fromEntries(new URLSearchParams(q || "")) };
}
export function setQuery(patch) {
  const { parts, q } = parseHash();
  const next = { ...q, ...patch };
  Object.keys(next).forEach((k) => (next[k] == null || next[k] === "") && delete next[k]);
  const qs = new URLSearchParams(next).toString();
  history.replaceState(null, "", `#/${parts.join("/")}${qs ? "?" + qs : ""}`);
}

// ---------- domain helpers ----------
export const mainRuns = () => D.runs.filter((r) => r.kind === "main");
export const runById = (id) => D.runs.find((r) => r.id === id);
export function runLabel(r) {
  return `${r.model_label} · ${r.sandbox} · n=${int(r.n_scored)}${r.kind !== "main" ? ` · ${r.name.split("_").slice(3).join(" ") || r.kind}` : ""}`;
}
export const memFor = (model) => D.mem.find((m) => m.model === model);
export const company = (t) => D.companies.find((c) => c.t === t);
export const sectorName = (s) => s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

// sortable table: cols = [{k, label, num, fmt(row), sort(row)}]
export function table(rows, cols, { onRow, sortKey, desc = true, rowClass, maxHeight } = {}) {
  const wrap = h(`<div class="tbl-wrap"${maxHeight ? ` style="max-height:${maxHeight}px"` : ""}><table class="t"><thead><tr></tr></thead><tbody></tbody></table></div>`);
  const tr = wrap.querySelector("thead tr"), tb = wrap.querySelector("tbody");
  let key = sortKey, d = desc;
  cols.forEach((c) => {
    const th = h(`<th class="${c.num ? "n" : ""} ${c.nosort ? "" : "sortable"}"${c.tip ? ` data-tip="${esc(c.tip)}"` : ""}>${c.label}</th>`);
    if (!c.nosort) th.onclick = () => { d = key === c.k ? !d : !!c.num; key = c.k; draw(); };
    tr.append(th);
  });
  function draw() {
    const col = cols.find((c) => c.k === key);
    const val = col ? col.sort || ((r) => r[col.k]) : null;
    const sorted = col ? [...rows].sort((a, b) => {
      const x = val(a), y = val(b);
      if (x == null) return 1; if (y == null) return -1;
      return (x > y ? 1 : x < y ? -1 : 0) * (d ? -1 : 1);
    }) : rows;
    [...tr.children].forEach((th, i) => {
      th.classList.toggle("sorted", cols[i].k === key);
      th.classList.toggle("asc", cols[i].k === key && !d);
    });
    tb.innerHTML = sorted.map((r) => `<tr class="${onRow ? "click" : ""} ${rowClass ? rowClass(r) : ""}">${cols.map((c) => `<td class="${c.num ? "n" : ""}">${c.fmt ? c.fmt(r) : esc(r[c.k])}</td>`).join("")}</tr>`).join("");
    if (onRow) [...tb.children].forEach((row, i) => (row.onclick = () => onRow(sorted[i], row)));
  }
  draw();
  wrap.redraw = (newRows) => { rows = newRows; draw(); };
  return wrap;
}

export function barCell(v, max, color = "var(--accent)", fmt = f3) {
  const w = v == null ? 0 : Math.max(0, Math.min(1, v / max)) * 100;
  return `<span class="bar-cell"><span class="num">${fmt(v)}</span><span class="track"><span class="fill" style="width:${w}%;background:${color}"></span></span></span>`;
}
export function pCell(p) {
  if (p == null) return `<span class="sub">–</span>`;
  return `<span class="pcell"><span class="pbar"><i style="width:${p * 100}%;background:${pColor(p)}"></i></span>${p.toFixed(2)}</span>`;
}
export function stat(k, v, d = "", tipText = "") {
  return `<div class="card stat"${tipText ? ` data-tip="${esc(tipText)}"` : ""}><div class="k">${k}</div><div class="v">${v}</div>${d ? `<div class="d">${d}</div>` : ""}</div>`;
}

// ---------- runs (a run = one model, all sandboxes, one harness version; defined in content.yaml) ----------
export const runDefs = () => D.project.runs || [];
export const runDef = (id) => runDefs().find((r) => r.id === +id);
// the run folders of a run, keyed by sandbox: {S0: run, S1: run}
export function runFolders(def) {
  return Object.fromEntries(Object.entries(def?.sandboxes || {}).map(([sb, id]) => [sb, runById(id)]).filter(([, r]) => r));
}
export function currentRun() {
  const q = parseHash().q;
  return runDef(q.run) || runDef(localStorage.getItem("run")) || runDefs()[0];
}
export function setCurrentRun(id) {
  localStorage.setItem("run", id);
  setQuery({ run: id });
}

// filter row: pick which run (and its model) a data page shows
export function runFilter(path) {
  const cur = currentRun();
  const el = h(`<div class="filters"><label for="runf">run</label>
    <select id="runf">${runDefs().map((r) => `<option value="${r.id}" ${r.id === cur.id ? "selected" : ""}>Run ${r.id} · ${esc(D.project.models[r.model]?.label || r.model)} · ${Object.keys(r.sandboxes).join(", ")}</option>`).join("")}</select></div>`);
  el.querySelector("select").onchange = (e) => { localStorage.setItem("run", e.target.value); location.hash = `#/${path}?run=${e.target.value}`; };
  return el;
}
