// Memorization: can a model recite reported EPS with no tools, and does that touch the agent's results?
import { D, h, esc, int, pct, date, load, setQuery, runDefs, runFolders, sandboxColor } from "../lib.js";
import { lines } from "../charts.js";

const CAT = [
  { k: "exact", label: "Exact", color: "var(--miss)" },
  { k: "close", label: "Within 10%", color: "var(--warn)" },
  { k: "wrong", label: "Wrong", color: "color-mix(in oklab, var(--s1) 45%, var(--panel))" },
  { k: "null", label: "No answer", color: "var(--line)" },
];
const MODEL_COLORS = ["var(--s1)", "var(--s2)", "var(--s0)", "var(--s3)"];

export async function memorization(page, q) {
  const mems = [...D.mem].sort((a, b) => b.summary.pre.exact_rate - a.summary.pre.exact_rate);
  page.append(h(`<div><h1 data-tip="${esc(D.project.memorization_text.method)}">Memorization</h1></div>`));

  // 1. one row per model
  page.append(h(`<section class="section" style="margin-top:16px"><div class="section-head"><h2>By model</h2></div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>Model</th><th>Training cutoff</th><th class="n">Events</th>
      <th class="n" data-tip="Recalled the reported EPS to the cent, events before the cutoff">Exact, before cutoff</th>
      <th class="n">Within 10%</th><th class="n">No answer</th><th class="n">Exact, after cutoff</th><th>Used in</th></tr></thead>
    <tbody>${mems.map((m) => { const pre = m.summary.pre, post = m.summary.post, runs = runDefs().filter((r) => r.model === m.model);
      return `<tr><td><b style="font-weight:500">${esc(m.label)}</b></td><td>${m.cutoff ? date(m.cutoff) : `${date(m.cutoff_between[0], { month: "short", year: "numeric" })} (est.)`}</td><td class="n">${int(pre.n + post.n)}</td>
        <td class="n" style="font-size:15px;${pre.exact_rate > 0.3 ? "color:var(--miss);font-weight:600" : ""}">${pct(pre.exact_rate, 1)}</td>
        <td class="n">${pct(pre.exact_rate + pre.close_rate, 1)}</td><td class="n">${pct(pre.null_rate, 1)}</td><td class="n">${pct(post.exact_rate, 1)}</td>
        <td>${runs.length ? runs.map((r) => `<a class="link" href="#/run/${r.id}">Run ${r.id}</a>`).join(", ") : '<span class="sub">–</span>'}</td></tr>`; }).join("")}</tbody></table></div></section>`));

  // 2. exact recall by fiscal year
  const years = [...new Set(mems.flatMap((m) => Object.keys(m.by_year)))].sort();
  const series = mems.map((m, i) => ({ name: m.label, color: MODEL_COLORS[i % 4],
    values: years.map((y) => { const c = m.by_year[y]; if (!c) return null; const n = Object.values(c).reduce((a, b) => a + b, 0); return n ? (c.exact || 0) / n : null; }) }));
  page.append(h(`<section class="section"><div class="section-head"><h2>Exact recall by fiscal year</h2></div>
    <div class="card pad"><div class="legend">${series.map((x) => `<span><i class="sw" style="background:${x.color}"></i>${esc(x.name)}</span>`).join("")}</div>
      ${lines(years, series, { height: 260, width: 1100, yMin: 0, yMax: 1, fmt: (v) => pct(v) })}</div></section>`));

  // 3. does it touch the agent's results? per run whose model was tested: skill on recalled vs other pre-cutoff events
  for (const def of runDefs()) {
    const m = D.mem.find((x) => x.model === def.model);
    if (!m) continue;
    const cat = Object.fromEntries(m.cells.filter((c) => c.p === "pre").map((c) => [c.id, c.c]));
    const f = runFolders(def);
    const rows = await Promise.all(Object.entries(f).map(async ([sb, r]) => {
      const fc = await load(`forecasts/${r.id}.json`);
      const grp = (keep) => {
        const ids = Object.keys(fc).filter((id) => cat[id] && keep(cat[id]));
        const ev = ids.map((id) => [fc[id], D.eventById[id].beat]);
        const a = ev.reduce((s, [x, y]) => s + (x.p - y) ** 2, 0), b = ev.reduce((s, [x, y]) => s + (x.b - y) ** 2, 0);
        return { n: ids.length, bss: b ? 1 - a / b : null };
      };
      return { sb, exact: grp((c) => c === "exact"), other: grp((c) => c !== "exact") };
    }));
    page.append(h(`<section class="section"><div class="section-head"><h2>Effect on Run ${def.id} · ${esc(m.label)}</h2><span class="sub">Events before the cutoff</span></div>
      <div class="card tbl-wrap"><table class="t"><thead><tr><th>Sandbox</th><th class="n">Brier skill score, recalled exactly</th><th class="n">n</th><th class="n">Brier skill score, not recalled</th><th class="n">n</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><td><span class="hstack"><i class="sw" style="background:${sandboxColor(r.sb)}"></i>${r.sb}</span></td>
        <td class="n ${r.exact.bss > 0 ? "good" : "bad"}">${pct(r.exact.bss, 1)}</td><td class="n sub">${int(r.exact.n)}</td>
        <td class="n ${r.other.bss > 0 ? "good" : "bad"}">${pct(r.other.bss, 1)}</td><td class="n sub">${int(r.other.n)}</td></tr>`).join("")}</tbody></table></div></section>`));
  }

  // heatmap
  const sel = D.mem.find((m) => m.model === q.m) || D.mem[0];
  const hm = h(`<details class="more"><summary>By company and quarter</summary><div class="section-head" style="border:0"><div class="legend" style="margin:0">${CAT.map((c) => `<span><i class="sw" style="background:${c.color}"></i>${c.label}</span>`).join("")}</div>
    <div class="tabs" id="mt">${D.mem.map((m) => `<button data-m="${m.model}" class="${m === sel ? "on" : ""}">${esc(m.label.replace("Claude ", ""))}</button>`).join("")}</div></div>
    <div class="card pad" id="heat" style="overflow-x:auto"></div></details>`);
  const draw = (m) => {
    hm.querySelectorAll("#mt button").forEach((b) => b.classList.toggle("on", b.dataset.m === m.model));
    const qs = [...new Set(m.cells.map((c) => c.fp))].sort();
    const tks = [...new Set(m.cells.map((c) => c.t))].sort();
    const idx = Object.fromEntries(m.cells.map((c) => [`${c.t}|${c.fp}`, c]));
    const cutIdx = qs.findIndex((fp) => m.cells.find((c) => c.fp === fp && c.p === "post"));
    const col = Object.fromEntries(CAT.map((c) => [c.k, c.color]));
    const lab = Object.fromEntries(CAT.map((c) => [c.k, c.label]));
    let html = `<div class="heat" style="grid-template-columns:52px repeat(${qs.length}, minmax(12px, 1fr));min-width:${52 + qs.length * 14}px">`;
    tks.forEach((t) => {
      html += `<div class="rl">${t}</div>`;
      qs.forEach((fp, i) => {
        const c = idx[`${t}|${fp}`];
        const bl = i === cutIdx ? "box-shadow:-2px 0 0 var(--ink);" : "";
        html += c ? `<div class="c" style="background:${col[c.c]};${bl}" data-tip="${esc(`<b>${t}</b> · ${fp}<br>${c.a === undefined ? "" : `actual <span class=m>${c.a}</span> · recalled <span class=m>${c.m ?? "null"}</span><br>`}${lab[c.c]} · ${c.p}-cutoff`)}"></div>` : `<div style="${bl}"></div>`;
      });
    });
    html += `<div></div>${qs.map((fp, i) => `<div style="font-size:9.5px;color:var(--muted);writing-mode:vertical-rl;transform:rotate(180deg);height:44px;text-align:left;font-family:var(--mono)">${i % 2 === 0 ? fp.slice(0, 7) : ""}</div>`).join("")}</div>`;
    hm.querySelector("#heat").innerHTML = html;
    setQuery({ m: m.model });
  };
  hm.querySelectorAll("#mt button").forEach((b) => (b.onclick = () => draw(D.mem.find((m) => m.model === b.dataset.m))));
  draw(sel);
  page.append(hm);
}
