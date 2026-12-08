// Runs list (home) and one run's page.
import { load } from "../lib.js";
import { PUB } from "../lib.js";
import { D, h, esc, int, pct, usd, f2, f3, f4, date, dur, compact, sandboxColor, runDefs, runDef, runFolders, memFor, sectorName } from "../lib.js";
import { reliability, groupedBars } from "../charts.js";
import { events } from "./events.js";
import { universe } from "./universe.js";

const sbName = (id) => D.project.sandboxes.find((s) => s.id === id)?.name || id;

export function runsList(page) {
  page.append(h(`<h1>Runs</h1>`));
  // grouped by harness version: runs are comparable only within one version
  const runRow = (def) => {
    const f = runFolders(def), ids = Object.keys(f), any = f[ids[0]];
    if (!any) return "";
    const cost = ids.reduce((a, s) => a + (f[s].cost_usd || 0), 0);
    const skill = ids.map((s) => { const v = f[s].metrics.overall.agent.bss;
      return `<span class="bss"><i class="sw" style="background:${sandboxColor(s)}"></i>${s} <b class="${v > 0 ? "good" : "bad"}">${v > 0 ? "+" : ""}${pct(v, 1)}</b></span>`; }).join("");
    return `<tr class="click" data-h="#/run/${def.id}"><td class="mono" style="padding-left:24px">Run ${def.id}</td>${PUB() ? "" : `<td>${date(def.date)}</td>`}
      <td><b style="font-weight:500">${esc(D.project.models[def.model]?.label || def.model)}</b></td>
      <td class="n">${int(any.n_scored)}</td><td>${skill}</td><td class="n">${usd(cost)}</td></tr>`;
  };
  const rows = D.project.harness_versions.map((v) => {
    const rs = runDefs().filter((r) => r.harness === v.id).sort((a, b) => b.id - a.id);
    if (!rs.length) return "";
    return `<tr class="grp-row click" data-h="#/harness/${v.id}"><td colspan="${PUB() ? 5 : 6}">Harness ${esc(v.id)}${v.status === "current" ? ' <span class="chip status-current" style="margin-left:6px">current</span>' : ""}</td></tr>`
      + rs.map(runRow).join("");
  }).join("");
  const box = h(`<div class="card tbl-wrap section" style="margin-top:16px"><table class="t runs-t"><thead><tr><th>Run</th>${PUB() ? "" : "<th>Date</th>"}<th>Model</th><th class="n">Events</th>
    <th data-tip="1 − Brier / baseline Brier, all events. Above 0 = better than the baseline.">Brier skill score</th><th class="n">Cost</th></tr></thead><tbody>${rows}</tbody></table></div>`);
  box.querySelectorAll("tr[data-h]").forEach((tr) => (tr.onclick = () => (location.hash = tr.dataset.h)));
  page.append(box);
  page.append(sandboxTable());
}

// every (run, folder) pair that used this sandbox, newest run first
const sandboxRuns = (sid) => runDefs().filter((d) => d.sandboxes?.[sid]).sort((a, b) => b.id - a.id)
  .map((def) => ({ def, f: runFolders(def)[sid] })).filter((x) => x.f);

const statusChip = (st) => st ? `<span class="chip${st === "active" ? " status-current" : ""}">${esc(st)}</span>` : "";

const SOURCES = [["get_consensus", "Consensus"], ["get_beat_history", "Beat history"], ["get_earnings_detail", "Earnings detail"], ["get_base_rate", "Base rate"], ["search_filings", "SEC filings"], ["get_prediction_market", "Polymarket"], ["get_kalshi_markets", "Kalshi"], ["get_news", "News"]];

function sandboxTable() {
  const cards = D.project.sandboxes.filter((s) => s.kind !== "baseline").map((s) => {
    const rs = sandboxRuns(s.id), c = sandboxColor(s.id);
    const best = rs.length ? Math.max(...rs.map((x) => x.f.metrics.overall.agent.bss)) : null;
    const blends = rs.map((x) => x.f.recal?.blend?.bss).filter((v) => v != null);
    const bestBlend = blends.length ? Math.max(...blends) : null;
    const sk = (v) => v == null ? "–" : `${v > 0 ? "+" : ""}${pct(v, 1)}`;
    return `<a class="sbx2" style="--c:${c}" href="#/sandbox/${s.id}">
      <div class="hstack"><span class="nm">${esc(s.id)}</span><span class="spacer"></span>${statusChip(s.status)}</div>
      <div class="flow">${flow(SOURCES.filter(([t]) => s.tools.includes(t)).map(([t, l]) => [t, l, true]), "Agent", c)}</div>
      <div class="score"><div>Best alone<b class="${best > 0 ? "good" : "bad"}">${sk(best)}</b></div>
        <div>Best + stat<b class="${bestBlend > 0 ? "good" : bestBlend < 0 ? "bad" : ""}">${sk(bestBlend)}</b></div>
        <div>Runs<b>${rs.length}</b></div><div>Added<b>${esc(s.added || "–")}</b></div></div></a>`;
  }).join("");
  return h(`<section class="section"><div class="section-head"><h2>Sandboxes</h2></div><div class="grid g3">${cards}</div></section>`);
}

// one sandbox: why it exists, what it found, and every run that used it
export function sandboxPage(page, sid) {
  const s = D.project.sandboxes.find((x) => x.id === sid);
  if (!s) { page.append(h(`<h1>${esc(sid)}</h1><p>Unknown sandbox.</p>`)); return; }
  const rs = sandboxRuns(sid);
  page.append(h(`<div><div class="crumb"><a href="${PUB() ? "#/runs" : "#/"}">Runs</a><span>/</span><span>${esc(s.id)}</span></div>
    <h1>${esc(s.name)}</h1>
    <div class="hstack" style="gap:8px;margin-top:6px">${statusChip(s.status)}${s.added ? `<span class="chip">added in ${esc(s.added)}</span>` : ""}
      ${s.tools.map((t) => `<span class="chip tool">${t}</span>`).join("")}</div></div>`));
  page.append(h(`<section class="section"><div class="notes">
    <div class="ng"><div class="nk">Why</div><ul class="clean"><li>${esc(s.why || s.summary)}</li></ul></div>
    ${s.result ? `<div class="ng"><div class="nk">Result</div><ul class="clean"><li>${esc(s.result)}</li></ul></div>` : ""}
    ${s.notes?.length ? `<div class="ng"><div class="nk">Notes</div><ul class="clean">${s.notes.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}
  </div></section>`));
  const body = rs.map(({ def, f }) => { const m = f.metrics.overall.agent;
    return `<tr class="click" data-h="#/run/${def.id}/${sid}"><td class="mono">Run ${def.id}</td><td class="mono">${esc(def.harness)}</td>${PUB() ? "" : `<td>${date(def.date)}</td>`}
      <td class="n">${int(f.n_scored)}</td><td class="n"><b class="${m.bss > 0 ? "good" : "bad"}">${m.bss > 0 ? "+" : ""}${pct(m.bss, 1)}</b></td>
      <td class="n">${pct(m.mean_p)}</td><td class="n">${f3(m.auc)}</td>
      <td class="n">${f.derived_from ? "from earlier run" : usd(f.cost_usd)}</td></tr>`; }).join("");
  const sec = h(`<section class="section"><div class="section-head"><h2>Runs</h2></div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>Run</th><th>Harness</th>${PUB() ? "" : "<th>Date</th>"}<th class="n">Events</th>
    <th class="n">Brier skill score</th><th class="n">Mean forecast</th><th class="n">AUC</th><th class="n">Cost</th></tr></thead>
    <tbody>${body || `<tr><td colspan="8">No runs yet.</td></tr>`}</tbody></table></div></section>`);
  sec.querySelectorAll("tr[data-h]").forEach((tr) => (tr.onclick = () => (location.hash = tr.dataset.h)));
  page.append(sec);
}

// small sandbox diagram: agent on the left, all tools on the right, used ones drawn solid
export function miniDiagram(sb) {
  if (sb.kind === "baseline") {
    return `<svg viewBox="0 0 300 96"><rect x="14" y="30" width="110" height="34" rx="5" fill="none" stroke="var(--line-2)" stroke-dasharray="3 3"/>
      <text x="69" y="51" text-anchor="middle" font-size="10.5" fill="var(--ink-2)">earlier events</text>
      <path d="M124,47 L172,47" stroke="var(--line-2)" fill="none"/><rect x="172" y="30" width="114" height="34" rx="5" fill="none" stroke="var(--base)"/>
      <text x="229" y="51" text-anchor="middle" font-size="10.5" fill="var(--ink)">share that beat</text></svg>`;
  }
  const all = Object.keys(D.project.tools).filter((t) => t !== "submit_forecast");
  const y0 = 48 - ((all.length - 1) * 28) / 2;
  return `<svg viewBox="0 0 300 96">
    <rect x="14" y="31" width="84" height="34" rx="5" fill="none" stroke="${sandboxColor(sb.id)}"/>
    <text x="56" y="52" text-anchor="middle" font-size="11" fill="var(--ink)">agent</text>
    ${all.map((t, i) => {
      const on = sb.tools.includes(t), y = y0 + i * 28;
      return `<path d="M98,48 C130,48 130,${y} 160,${y}" fill="none" stroke="${on ? "var(--ink-2)" : "var(--line-2)"}" ${on ? "" : 'stroke-dasharray="2 3"'}/>
        <rect x="160" y="${y - 10}" width="128" height="20" rx="4" fill="none" stroke="${on ? "var(--line-2)" : "var(--line)"}" ${on ? "" : 'stroke-dasharray="2 3"'}/>
        <text x="224" y="${y + 3.5}" text-anchor="middle" font-size="10" fill="${on ? "var(--ink)" : "var(--muted)"}">${t}</text>`;
    }).join("")}
  </svg>`;
}

const ci = (p) => `${p.diff > 0 ? "+" : ""}${p.diff.toFixed(4)}`;
const ciRange = (p) => `${(p.diff - 1.96 * p.se).toFixed(4)} to ${(p.diff + 1.96 * p.se).toFixed(4)}`;

export function runPage(page, id) {
  const def = runDef(id);
  if (!def) { page.append(h(`<div class="empty">No run ${esc(id)}.</div>`)); return; }
  const f = runFolders(def), ids = Object.keys(f), any = f[ids[0]];
  const P = D.project, model = P.models[def.model] || {};
  const params = any.params || {};
  const think = params.thinking ? (params.thinking.type === "enabled" ? `extended thinking, ${int(params.thinking.budget_tokens)} token budget` : `thinking ${params.thinking.type}`) : "none";
  const harness = P.harness_versions.find((v) => v.id === def.harness);

  const best = ids.reduce((a, s) => (!a || f[s].metrics.overall.agent.brier < f[a].metrics.overall.agent.brier ? s : a), null);
  const totalCost = ids.reduce((a, s) => a + (f[s].cost_usd || 0), 0);
  const failed = ids.filter((s) => f[s].failed.length).map((s) => `${f[s].failed.length} ${s}`).join(", ");
  const effort = params.output_config?.effort ? `, effort ${params.output_config.effort}` : "";

  runHeader(page, def, "");
  page.append(h(`<div>
  </div>`));

  // overview: the events of this run over time, split at the model's training cutoff, then the few numbers that matter
  page.append(h(`<div class="card section run-ov" style="margin-top:18px">
    <div class="ov-chart">${eventsTimeline(any)}</div>
    <div class="ov-nums">
      <div><span class="k">Events</span><span class="v">${int(any.n_scored)}</span></div>
      <div><span class="k">Companies</span><span class="v">${P.counts.companies}</span></div>
      <div><span class="k">Beat rate</span><span class="v">${pct(any.metrics.overall.agent.beat_rate, 1)}</span></div>
      <div><span class="k">Baseline Brier</span><span class="v">${f3(any.metrics.overall.base_rate.brier)}</span></div>
      <div><span class="k">Total cost</span><span class="v">${usd(totalCost)}</span></div>
    </div>
  </div>`));

  // sandboxes: one tinted box each; the pills show which information the agent gets
  const sbs = h(`<section class="section"><div class="section-head"><h2>Sandboxes</h2></div><div class="grid g3"></div></section>`);
  ["BASE", ...ids].forEach((sid) => {
    const sb = P.sandboxes.find((s) => s.id === sid) || { id: sid, tools: [], kind: "agent" };
    const m = sid === "BASE" ? any.metrics.overall.base_rate : f[sid].metrics.overall.agent;
    const c = sandboxColor(sid);
    const pills = flow(sid === "BASE" ? [["", "Earlier events", true]] : SOURCES.filter(([t]) => sb.tools.includes(t)).map(([t, l]) => [t, l, true]), sid === "BASE" ? "Base rate" : "Agent", c);
    const card = h(`<a class="sbx2" style="--c:${c}" href="#/run/${def.id}/${sid}">
      <div class="nm">${sid === "BASE" ? "Baseline" : sid}</div>
      <div class="flow">${pills}</div>
      <div class="score"><div>Brier<b>${f3(m.brier)}</b></div><div>AUC<b>${f3(m.auc)}</b></div><div>Mean forecast<b>${pct(m.mean_p)}</b></div></div>
    </a>`);
    sbs.querySelector(".grid").append(card);
  });
  page.append(sbs);

  // results: all events, then before / after the model's training cutoff
  const ciTxt = (ci) => (ci ? `${pct(ci[0], 0)} to ${pct(ci[1], 0)}` : "–");
  const GROUPS = [["overall", "All events"], ["pre", `Before cutoff (${date(any.model_cutoff)})`], ["post", "After cutoff"]];
  const row = (id, name, m, cost) => `<tr><td style="padding-left:22px"><span class="hstack"><i class="sw" style="background:${sandboxColor(id)}"></i>${name}</span></td>
      <td class="n ${id === "BASE" ? "" : m.bss > 0 ? "good" : "bad"}">${id === "BASE" ? "0%" : pct(m.bss, 1)}</td>
      <td class="n sub">${id === "BASE" ? "" : ciTxt(m.bss_ci)}</td>
      <td class="n">${f3(m.auc)}</td><td class="n">${pct(m.mean_p)}</td><td class="n">${pct(m.beat_rate)}</td>
      <td class="n">${cost == null ? "–" : "$" + cost.toFixed(3)}</td></tr>`;
  const body = GROUPS.map(([g, label]) => `<tr class="grp-row"><td colspan="7">${label} <span class="sub">n = ${int(any.metrics[g].agent.n)}</span></td></tr>`
    + row("BASE", "Baseline", any.metrics[g].base_rate, null)
    + ids.map((s) => row(s, s, f[s].metrics[g].agent, f[s].cost_usd == null ? null : f[s].cost_usd / f[s].n_scored)).join("")).join("")
    + (ids.some((s) => f[s].recal) ? `<tr class="grp-row"><td colspan="7">Recalibrated <span class="sub">refit each quarter on earlier events</span></td></tr>`
      + ids.filter((s) => f[s].recal).map((s) => row(s, `${s} <span class="sub">n = ${int(f[s].recal.n)}</span>`, { ...f[s].recal.recal, beat_rate: f[s].recal.base.beat_rate }, null)).join("")
      + `<tr class="grp-row"><td colspan="7">Blended with the stat model <span class="sub">refit each quarter on earlier events</span></td></tr>`
      + ids.filter((s) => f[s].recal).map((s) => row(s, `Stat model <span class="sub">${s} events, n = ${int(f[s].recal.n)}</span>`, { ...f[s].recal.stat, beat_rate: f[s].recal.base.beat_rate }, null)
        + row(s, `${s} + stat model`, { ...f[s].recal.blend, beat_rate: f[s].recal.base.beat_rate }, null)).join("")
      + (ids.some((s) => f[s].recal.by_recall) ? `<tr class="grp-row"><td colspan="7">By memorization <span class="sub">events whose EPS the model recalls with no tools (exact or within 5%) vs the rest</span></td></tr>`
        + ids.filter((s) => f[s].recal.by_recall).map((s) => ["recalled", "not_recalled"].map((g) => {
          const b = f[s].recal.by_recall[g], lab = g === "recalled" ? "recalled" : "not recalled";
          return row(s, `Stat model <span class="sub">${s} events, ${lab}, n = ${int(b.n)}</span>`, b.stat, null)
            + row(s, `${s} + stat model <span class="sub">${lab}</span>`, b.blend, null);
        }).join("")).join("") : "") : "");
  page.append(h(`<section class="section"><div class="section-head"><h2>Results</h2></div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>Sandbox</th>
      <th class="n" data-tip="Share by which Brier improves on the baseline. Above 0 = better than the baseline.">Brier skill score</th><th class="n">95% interval</th>
      <th class="n" data-tip="How well forecasts rank beats above misses. 0.5 = coin flip.">AUC</th>
      <th class="n" data-tip="Average forecast vs the share that actually beat.">Mean forecast</th><th class="n">Beat rate</th>
      <th class="n">Cost / event</th></tr></thead>
    <tbody>${body}</tbody></table></div>
  </section>`));


  // universe
  const secs = [...P.sectors].sort((a, b) => b.n - a.n);
  page.append(h(`<section class="section"><div class="section-head"><h2>By sector</h2></div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>Sector</th><th class="n">Companies</th><th class="n">Events</th><th class="n">Beat rate</th>${ids.map((s) => `<th class="n">${s} Brier</th>`).join("")}<th class="n">Base Brier</th></tr></thead>
    <tbody>${secs.map((sc) => { const rb = f[ids[0]].by.sector.find((x) => x.key === sc.sector) || {}; return `<tr><td>${sectorName(sc.sector)}</td><td class="n">${sc.companies}</td><td class="n">${rb.n ?? 0}</td><td class="n">${pct(rb.beat_rate)}</td>${ids.map((s) => { const b = f[s].by.sector.find((x) => x.key === sc.sector); return `<td class="n">${f3(b?.brier)}</td>`; }).join("")}<td class="n">${f3(rb.brier_base)}</td></tr>`; }).join("")}</tbody></table></div></section>`));

  if (def.notes) page.append(h(`<section class="section"><div class="section-head"><h2>Notes</h2></div>
    <div class="notes">${Object.entries(def.notes).map(([k, items]) => `<div class="ng"><div class="nk">${esc(k)}</div><ul class="clean">${items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}</div></section>`));
}

// events per quarter, split at the model's training cutoff
function eventsTimeline(run) {
  const cutoff = run.model_cutoff;
  const q = {};
  D.events.forEach((e) => {
    const d = new Date(e.ann + "T12:00:00"), k = `${d.getFullYear()}-Q${Math.floor(d.getMonth() / 3) + 1}`;
    (q[k] ||= { k, y: d.getFullYear(), qn: Math.floor(d.getMonth() / 3), pre: 0, post: 0 })[e.ann <= cutoff ? "pre" : "post"]++;
  });
  const qs = Object.values(q).sort((a, b) => a.y - b.y || a.qn - b.qn);
  const W = 1000, H = 104, L = 4, R = 4, T = 26, B = 20, n = qs.length, bw = (W - L - R) / n;
  const max = Math.max(...qs.map((x) => x.pre + x.post));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const cd = new Date(cutoff + "T12:00:00"), first = qs[0];
  const cx = L + ((cd.getFullYear() - first.y) * 4 + Math.floor(cd.getMonth() / 3) - first.qn + (cd.getMonth() % 3 + cd.getDate() / 31) / 3) * bw;
  const pre = run.metrics.pre.agent.n, post = run.metrics.post.agent.n;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Events per quarter">`;
  qs.forEach((x, i) => {
    const xx = L + i * bw + bw * 0.22, w = bw * 0.56;
    if (x.pre) s += `<rect x="${xx}" y="${y(x.pre)}" width="${w}" height="${H - B - y(x.pre)}" fill="var(--ink-2)" opacity=".32" data-tip="${x.k}: ${x.pre} events before cutoff"/>`;
    if (x.post) s += `<rect x="${xx}" y="${y(x.pre + x.post)}" width="${w}" height="${y(x.pre) - y(x.pre + x.post)}" fill="var(--link)" opacity=".8" data-tip="${x.k}: ${x.post} events after cutoff"/>`;
    if (x.qn === 0 && Math.abs(xx - cx) > 115) s += `<text x="${xx}" y="${H - 5}">${x.y}</text>`;
  });
  s += `<line x1="${cx}" x2="${cx}" y1="8" y2="${H - B}" stroke="var(--ink)" stroke-dasharray="3 3"/>
    <text x="${cx - 8}" y="16" text-anchor="end" class="lbl">${int(pre)} events before</text>
    <text x="${cx + 8}" y="16" style="fill:var(--link)">${int(post)} after</text>
    <text x="${cx}" y="${H - 5}" text-anchor="middle" class="lbl">model cutoff ${date(cutoff)}</text>`;
  return s + "</svg>";
}

// small flow: inputs on the left converge into one box, then an arrow to p; unused inputs are faded
function flow(inputs, box, c) {
  const W = 300, rowH = 26, H = Math.max(inputs.length * rowH, 52) + 8, mid = H / 2;
  const y0 = mid - ((inputs.length - 1) * rowH) / 2, bx = 150, bw = 76, ex = 268;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img">`;
  inputs.forEach(([, label, on], i) => {
    const y = y0 + i * rowH;
    s += `<text x="0" y="${y + 4}" font-size="12" fill="${on ? "var(--ink)" : "var(--muted)"}" ${on ? "" : 'text-decoration="line-through"'}>${label}</text>`;
    s += `<path d="M98,${y} C124,${y} 124,${mid} ${bx},${mid}" fill="none" stroke="${on ? c : "var(--line-2)"}" stroke-width="1.4" ${on ? "" : 'stroke-dasharray="2 3"'}/>`;
  });
  s += `<rect x="${bx}" y="${mid - 14}" width="${bw}" height="28" rx="6" fill="none" stroke="${c}" stroke-width="1.4"/>
    <text x="${bx + bw / 2}" y="${mid + 4}" text-anchor="middle" font-size="12" fill="var(--ink)">${box}</text>
    <path d="M${bx + bw},${mid} L${ex},${mid}" stroke="${c}" stroke-width="1.4"/><path d="M${ex - 5},${mid - 4} L${ex},${mid} L${ex - 5},${mid + 4}" fill="none" stroke="${c}" stroke-width="1.4"/>
    <text x="${ex + 6}" y="${mid + 4}" font-size="12" fill="var(--ink)">p</text>`;
  return s + "</svg>";
}

// header + tabs shared by a run's pages
function runHeader(page, def, sub) {
  const any = Object.values(runFolders(def))[0], model = D.project.models[def.model] || {};
  const tabs = [["", "Overview"], ["universe", "Universe"], ["events", "Events"]];
  page.append(h(`<div><div class="crumb"><a href="${PUB() ? "#/runs" : "#/"}">Runs</a><span>/</span><span>Run ${def.id}</span></div>
    <h1>Run ${def.id} · <span data-tip="${esc(any?.model_full || "")}">${esc(model.label || def.model)}</span></h1>
    <div class="meta"><a class="link" href="#/harness/${esc(def.harness)}">Harness ${esc(def.harness)}</a></div>
    <div class="subnav">${tabs.map(([k, l]) => `<a href="#/run/${def.id}${k ? "/" + k : ""}" class="${k === sub ? "on" : ""}">${l}</a>`).join("")}</div></div>`));
}

// a run's tab: its universe or its events (with forecasts), from the events it actually forecast
export async function runTab(page, id, sub, q) {
  const def = runDef(id);
  if (!def) { page.append(h(`<div class="empty">No run ${esc(id)}.</div>`)); return; }
  runHeader(page, def, sub);
  if (sub === "events") return events(page, q, { run: def.id });
  const f = runFolders(def);
  const fcs = await Promise.all(Object.values(f).map((r) => load(`forecasts/${r.id}.json`)));
  const ids = new Set(fcs.flatMap((x) => Object.keys(x)));
  return universe(page, def.harness, ids, `#/run/${def.id}/events`);
}
