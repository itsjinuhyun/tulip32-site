import { runFolders, runDef, PUB } from "../lib.js";
import { D, h, esc, int, pct, f2, f3, date, load, mainRuns, runById, sandboxColor, sectorName, pCell, setQuery, openDrawer, memFor, runLabel } from "../lib.js";

const ROW_H = 32;

// ctx: { harness } shows a harness version's events table; { run } shows one run's events with its forecasts
export async function events(page, q, ctx = {}) {
  const def = ctx.run ? runDef(ctx.run) : null;
  const hv = ctx.harness || def?.harness;
  const cols = def ? Object.values(runFolders(def)) : [];
  const fc = {};
  await Promise.all(cols.map(async (r) => (fc[r.id] = await load(`forecasts/${r.id}.json`))));
  const EV = await load(`harness/${hv}/events.json`), COS = await load(`harness/${hv}/companies.json`);
  page.__cos = COS;

  const sectors = [...new Set(EV.map((e) => e.s))].sort();
  const years = [...new Set(EV.map((e) => e.ann.slice(0, 4)))].sort();
  const st = { t: q.t || "", s: q.s || "", y: q.y || "", o: q.o || "", sort: q.sort || "ann", desc: q.desc !== "0" };

  const bar = h(`<div class="section" style="margin-top:10px">
    <div class="controls">
      <input class="search" id="ft" placeholder="ticker or company" value="${esc(st.t)}">
      <select id="fs"><option value="">All sectors</option>${sectors.map((s) => `<option value="${s}" ${st.s === s ? "selected" : ""}>${sectorName(s)}</option>`).join("")}</select>
      <select id="fy"><option value="">All years</option>${years.map((y) => `<option ${st.y === y ? "selected" : ""}>${y}</option>`).join("")}</select>
      <div class="tabs" id="fo"><button data-o="">All</button><button data-o="1">Beats</button><button data-o="0">Misses</button></div>
      <span class="spacer"></span>
      <span class="sub" id="cnt"></span>
    </div>
  </div>`);
  page.append(bar);

  const heads = [
    { k: "id", label: "Event", w: 150 }, { k: "s", label: "Sector", w: 120 }, { k: "ann", label: "Announced", w: 104 },
    ...(PUB() ? [] : [{ k: "cons", label: "Consensus", w: 86, n: 1 }, { k: "act", label: "Actual", w: 76, n: 1 },
      { k: "sur", label: "Surprise", w: 84, n: 1 }, { k: "na", label: "Analysts", w: 70, n: 1 }]), { k: "beat", label: "Outcome", w: 78 },
    ...cols.map((r) => ({ k: `p:${r.id}`, label: `${r.sandbox}${cols.filter((c) => c.sandbox === r.sandbox).length > 1 ? " · " + r.model_label.replace("Claude ", "") : ""}`, w: 110, run: r })),
  ];
  const grid = heads.map((x) => `${x.w}px`).join(" ");
  const wrap = h(`<div class="card" style="margin-top:10px;overflow:hidden">
    <div style="overflow-x:auto"><div style="min-width:${heads.reduce((a, x) => a + x.w, 0) + 24}px">
      <div class="ev-head" style="display:grid;grid-template-columns:${grid};padding:0 12px;border-bottom:1px solid var(--line);font-size:11.5px;color:var(--muted)">
        ${heads.map((x) => `<div data-k="${x.k}" style="padding:9px 6px;cursor:pointer;${x.n ? "text-align:right" : ""}" ${x.run ? `data-tip="${esc(runLabel(x.run))}<br>model cutoff ${x.run.model_cutoff}"` : ""}>${x.run ? `<i class="sw" style="background:${sandboxColor(x.run.sandbox)};margin-right:5px"></i>` : ""}${esc(x.label)}<span class="arrow"></span></div>`).join("")}
      </div>
      <div class="ev-body" style="height:min(70vh, 760px);overflow-y:auto;position:relative"><div class="ev-spacer" style="position:relative"></div></div>
    </div></div>
  </div>`);
  page.append(wrap);
  const body = wrap.querySelector(".ev-body"), spacer = wrap.querySelector(".ev-spacer");

  let rows = [];
  const val = (e, k) => (k.startsWith("p:") ? fc[k.slice(2)]?.[e.id]?.p : k === "id" ? e.t + e.fp : e[k]);
  function filter() {
    const t = st.t.trim().toLowerCase();
    rows = EV.filter((e) => (!cols.length || cols.some((r) => fc[r.id]?.[e.id])) && (!t || e.t.toLowerCase().startsWith(t) || (COS.find((c) => c.t === e.t)?.name || "").toLowerCase().includes(t))
      && (!st.s || e.s === st.s) && (!st.y || e.ann.startsWith(st.y)) && (st.o === "" || String(e.beat) === st.o));
    rows.sort((a, b) => {
      const x = val(a, st.sort), y = val(b, st.sort);
      if (x == null) return 1; if (y == null) return -1;
      return (x > y ? 1 : x < y ? -1 : 0) * (st.desc ? -1 : 1);
    });
    const misses = rows.filter((e) => !e.beat).length;
    bar.querySelector("#cnt").innerHTML = `${int(rows.length)} events · ${pct(rows.length ? 1 - misses / rows.length : null, 1)} beat`;
    spacer.style.height = `${rows.length * ROW_H}px`;
    [...wrap.querySelectorAll(".ev-head [data-k]")].forEach((el) => (el.querySelector(".arrow").textContent = el.dataset.k === st.sort ? (st.desc ? " ↓" : " ↑") : ""));
    [...bar.querySelectorAll("#fo button")].forEach((b) => b.classList.toggle("on", b.dataset.o === st.o));
    setQuery({ t: st.t, s: st.s, y: st.y, o: st.o, sort: st.sort === "ann" ? "" : st.sort, desc: st.desc ? "" : "0" });
    body.scrollTop = 0;
    paint();
  }
  function rowHtml(e, i) {
    const co = COS.find((c) => c.t === e.t);
    return `<div class="ev-row" data-i="${i}" style="position:absolute;left:0;right:0;top:${i * ROW_H}px;height:${ROW_H}px;display:grid;grid-template-columns:${grid};padding:0 12px;align-items:center;border-bottom:1px solid var(--line);cursor:pointer;font-size:13px">
      <div style="padding:0 6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis"><b class="mono">${e.t}</b> <span class="sub mono">${e.fp}</span></div>
      <div style="padding:0 6px;color:var(--ink-2);overflow:hidden;white-space:nowrap;text-overflow:ellipsis" title="${esc(co?.name)}">${sectorName(e.s)}</div>
      <div style="padding:0 6px" class="sub">${date(e.ann)}</div>
      ${PUB() ? "" : `<div style="padding:0 6px;text-align:right" class="num">${e.cons == null ? "–" : e.cons.toFixed(2)}</div>
      <div style="padding:0 6px;text-align:right" class="num">${e.act == null ? "–" : e.act.toFixed(2)}</div>
      <div style="padding:0 6px;text-align:right" class="num ${e.sur > 0 ? "good" : e.sur < 0 ? "bad" : ""}">${e.sur == null || !isFinite(e.sur) ? "–" : (e.sur > 0 ? "+" : "") + (e.sur * 100).toFixed(1) + "%"}</div>
      <div style="padding:0 6px;text-align:right" class="num sub">${e.na ?? "–"}</div>`}
      <div style="padding:0 6px"><span class="chip ${e.beat ? "beat" : "miss"}">${e.beat ? "beat" : "miss"}</span></div>
      ${cols.map((r) => `<div style="padding:0 6px">${pCell(fc[r.id]?.[e.id]?.p)}</div>`).join("")}
    </div>`;
  }
  function paint() {
    const top = body.scrollTop, hgt = body.clientHeight;
    const a = Math.max(0, Math.floor(top / ROW_H) - 10), b = Math.min(rows.length, Math.ceil((top + hgt) / ROW_H) + 10);
    spacer.innerHTML = rows.slice(a, b).map((e, j) => rowHtml(e, a + j)).join("");
  }
  body.addEventListener("scroll", () => requestAnimationFrame(paint));
  spacer.addEventListener("click", (ev) => {
    const el = ev.target.closest(".ev-row");
    if (el) eventDrawer(rows[+el.dataset.i], cols, fc);
  });
  spacer.addEventListener("mouseover", (ev) => { const el = ev.target.closest(".ev-row"); if (el) el.style.background = "var(--hover)"; });
  spacer.addEventListener("mouseout", (ev) => { const el = ev.target.closest(".ev-row"); if (el) el.style.background = ""; });
  wrap.querySelectorAll(".ev-head [data-k]").forEach((el) => (el.onclick = () => {
    const k = el.dataset.k;
    st.desc = st.sort === k ? !st.desc : true;
    st.sort = k;
    filter();
  }));
  let timer;
  bar.querySelector("#ft").oninput = (e) => { clearTimeout(timer); timer = setTimeout(() => { st.t = e.target.value; filter(); }, 120); };
  bar.querySelector("#fs").onchange = (e) => { st.s = e.target.value; filter(); };
  bar.querySelector("#fy").onchange = (e) => { st.y = e.target.value; filter(); };
  bar.querySelectorAll("#fo button").forEach((b) => (b.onclick = () => { st.o = b.dataset.o; filter(); }));
  filter();
  if (q.e && D.eventById[q.e]) eventDrawer(D.eventById[q.e], cols, fc);
}

export async function eventDrawer(e, cols, fc) {
  const co = D.companies.find((c) => c.t === e.t);
  const head = h(`<div>
    <div class="eyebrow">${sectorName(e.s)} · ${esc(co?.name || e.t)}</div>
    <h2 style="font-size:20px"><span class="mono">${e.t}</span> · fiscal quarter ending ${date(e.fp)}</h2>
  </div>`);
  const body = h(`<div style="display:flex;flex-direction:column;gap:14px"></div>`);
  if (PUB()) body.append(h(`<div class="card pad"><div class="grid g4" style="gap:10px">
      <div><div class="sub">Outcome</div><div style="margin-top:6px"><span class="chip ${e.beat ? "beat" : "miss"}" style="font-size:13px">${e.beat ? "beat" : "miss"}</span></div></div>
      <div><div class="sub">Announced</div><div style="font-size:12.5px;line-height:1.5;margin-top:6px">${date(e.ann)}</div></div>
      <div><div class="sub">Tool cutoff</div><div style="font-size:12.5px;line-height:1.5;margin-top:6px">${date(e.co)} 23:59 ET</div></div>
    </div></div>`));
  else {
  const span = Math.max(Math.abs(e.act - e.cons), Math.abs(e.cons) * 0.04, 0.02) * 2.2;
  const lo = Math.min(e.cons, e.act) - span / 4, hi = lo + span + Math.abs(e.act - e.cons);
  const X = (v) => 20 + ((v - lo) / (hi - lo)) * 520;
  body.append(h(`<div class="card pad">
    <div class="grid g4" style="gap:10px">
      <div><div class="sub">Consensus</div><div class="num" style="font-size:20px">${e.cons == null ? "–" : e.cons.toFixed(2)}</div><div class="sub">${e.na ?? "–"} analysts · sd ${e.sd ?? "–"}</div></div>
      <div><div class="sub">Actual</div><div class="num" style="font-size:20px">${e.act == null ? "–" : e.act.toFixed(2)}</div><div class="sub">${e.sur == null ? "" : (e.sur > 0 ? "+" : "") + (e.sur * 100).toFixed(1) + "% surprise"}</div></div>
      <div><div class="sub">Outcome</div><div style="margin-top:6px"><span class="chip ${e.beat ? "beat" : "miss"}" style="font-size:13px">${e.beat ? "beat" : "miss"}</span></div></div>
      <div><div class="sub">Dates</div><div style="font-size:12.5px;line-height:1.5">announced ${date(e.ann)}${e.tm ? " " + e.tm.slice(0, 5) : ""}<br>consensus as of ${date(e.sp)}<br>tool cutoff ${date(e.co)} 23:59 ET</div></div>
    </div>
    <svg class="chart" viewBox="0 0 560 46" style="margin-top:12px">
      <line x1="20" x2="540" y1="22" y2="22" stroke="var(--line-2)"/>
      <line x1="${X(e.cons)}" x2="${X(e.act)}" y1="22" y2="22" stroke="${e.beat ? "var(--beat)" : "var(--miss)"}" stroke-width="4"/>
      <circle cx="${X(e.cons)}" cy="22" r="6" fill="var(--panel)" stroke="var(--ink-2)" stroke-width="2"/><text x="${X(e.cons)}" y="44" text-anchor="middle">consensus</text>
      <circle cx="${X(e.act)}" cy="22" r="6" fill="${e.beat ? "var(--beat)" : "var(--miss)"}"/><text x="${X(e.act)}" y="10" text-anchor="middle" class="lbl">actual</text>
    </svg>
  </div>`));
  }

  // memorization of this event
  const mems = D.mem.map((m) => ({ m, c: m.cells.find((x) => x.id === e.id) })).filter((x) => x.c);
  if (mems.length) {
    const lab = { exact: "recalled exactly", close: "within 10%", wrong: "wrong (>10%)", null: "no answer" };
    body.append(h(`<div class="card pad"><div class="card-head"><h3>Can models recall this EPS without tools?</h3><a class="link sub" href="#/memorization">Memorization</a></div>
      <table class="t"><tbody>${mems.map(({ m, c }) => `<tr><td>${esc(m.label)}</td><td><span class="chip ${c.p}">${c.p}-cutoff</span></td>${PUB() ? "" : `<td class="n num">${c.m ?? "null"}</td>`}<td><span class="mem-${c.c}">${lab[c.c]}</span></td></tr>`).join("")}</tbody></table></div>`));
  }

  // forecasts, each with a trace
  const fl = h(`<div style="display:flex;flex-direction:column;gap:12px"></div>`);
  for (const r of cols) {
    const f = fc[r.id]?.[e.id];
    const period = e.ann <= r.model_cutoff ? "pre" : "post";
    const card = h(`<div class="card pad">
      <div class="card-head"><div class="hstack"><i class="sw" style="background:${sandboxColor(r.sandbox)}"></i><h3>${r.sandbox} · ${esc(r.model_label)}</h3><span class="chip ${period}">${period}-cutoff</span></div>
        <div class="hstack">${f ? `<span class="sub">p_beat</span> <b class="num" style="font-size:18px">${f.p.toFixed(2)}</b>` : `<span class="sub">not in this run</span>`}</div></div>
      ${f ? `${PUB() ? "" : `<p style="color:var(--ink-2);margin:0">${esc(f.why)}</p>`}
        <div class="hstack" style="margin-top:10px"><span class="sub">Brier ${((f.p - e.beat) ** 2).toFixed(3)}</span>${f.pq != null ? `<span class="sub">· recalibrated p ${f.pq.toFixed(2)}</span>` : ""}<span class="spacer"></span>${PUB() ? "" : `<button class="btn tr">Show trace</button>`}</div>
        <div class="trace" style="margin-top:10px;display:none"></div>` : ""}
    </div>`);
    const btn = card.querySelector(".tr");
    if (btn) btn.onclick = async () => {
      const box = card.querySelector(".trace");
      if (box.style.display === "none") {
        box.style.display = "flex";
        btn.textContent = "Hide trace";
        if (!box.childElementCount) {
          box.innerHTML = `<div class="sub">Loading…</div>`;
          const tr = await load(`traces/${r.id}/${e.t}.json`).catch(() => ({}));
          box.replaceChildren(...renderTrace(tr[e.id] || []));
        }
      } else { box.style.display = "none"; btn.textContent = "Show trace"; }
    };
    fl.append(card);
  }
  body.append(fl);
  openDrawer(head, body);
}

function renderTrace(steps) {
  if (!steps.length) return [h(`<div class="empty">No trace recorded.</div>`)];
  return steps.map((s, i) => {
    if (s.k === "think") return h(`<details class="step think"><summary><span class="k">think</span><span class="h">${esc(s.x.slice(0, 140))}</span></summary><div class="body">${esc(s.x)}</div></details>`);
    if (s.k === "text") return h(`<details class="step"><summary><span class="k">text</span><span class="h">${esc(s.x.slice(0, 140))}</span></summary><div class="body">${esc(s.x)}</div></details>`);
    const args = Object.entries(s.a || {}).map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(", ");
    if (s.n === "submit_forecast") return h(`<div class="step final"><div style="padding:9px 12px;font-size:12.5px"><span class="mono sub">submit</span> <b class="num">p_beat = ${s.a.p_beat}</b></div></div>`);
    let res = "";
    if (Array.isArray(s.r) && typeof s.r[0] === "string") res = s.r.map((p) => { const [hd, ...rest] = p.split("\n"); return `<div class="passage"><div class="ph">${esc(hd)}</div>${esc(rest.join("\n"))}</div>`; }).join("");
    else if (Array.isArray(s.r)) res = `<div class="mono">${s.r.map((x) => esc(JSON.stringify(x))).join("\n")}</div>`;
    else res = `<div class="mono">${esc(typeof s.r === "string" ? s.r : JSON.stringify(s.r))}</div>`;
    const n = Array.isArray(s.r) ? `${s.r.length} result${s.r.length === 1 ? "" : "s"}` : "";
    return h(`<details class="step call"><summary><span class="k">${s.err ? '<span class="bad">error</span>' : "tool"}</span><span class="h">${esc(s.n)}(${esc(args)})</span><span class="sub">${n}</span></summary><div class="body">${res}</div></details>`);
  });
}
