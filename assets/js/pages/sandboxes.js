import { PUB } from "../lib.js";
import { runDef, runFolders } from "../lib.js";
import { D, h, esc, int, pct, usd, f2, f3, f4, date, dur, compact, stat, mainRuns, runById, runLabel, sandboxColor,
  memFor, sectorName, table, barCell, setQuery } from "../lib.js";
import { groupedBars, reliability, histogram, hBars, vBars } from "../charts.js";
import { harness } from "../diagram.js";

const runsFor = (sb) => D.runs.filter((r) => r.sandbox === sb)
  .sort((a, b) => (a.kind === "main" ? -1 : 1) - (b.kind === "main" ? -1 : 1) || b.n_scored - a.n_scored);

export function sandboxes(page) {
  const p = D.project;
  page.append(h(`<div>
    <div class="eyebrow">Experiments</div>
    <h1>Sandboxes</h1>
    <p class="lede">A sandbox is the agent plus a fixed set of tools. Everything else stays the same, so a difference in score is the effect of the tools. The baseline needs no model and sets the bar.</p>
  </div>`));
  const grid = h(`<div class="grid g3 section" style="margin-top:24px"></div>`);
  const anyMain = mainRuns()[0];
  p.sandboxes.forEach((s) => {
    const rs = s.kind === "baseline" ? [] : runsFor(s.id);
    const best = rs.filter((r) => r.kind === "main")[0] || rs[0];
    const brier = s.kind === "baseline" ? anyMain?.metrics.overall.base_rate.brier : best?.metrics.overall.agent.brier;
    const auc = s.kind === "baseline" ? anyMain?.metrics.overall.base_rate.auc : best?.metrics.overall.agent.auc;
    const card = h(`<div class="card sbx">
      <div class="bar" style="background:${sandboxColor(s.id)}"></div>
      <div class="hstack"><span class="mono sub">${s.id}</span><span class="spacer"></span><span class="chip">${s.kind === "baseline" ? "no model" : `${rs.length} run${rs.length === 1 ? "" : "s"}`}</span></div>
      <div><h2>${esc(s.name)}</h2><p class="sub" style="margin-top:4px;color:var(--ink-2)">${esc(s.summary)}</p></div>
      <div class="tools">${s.tools.length ? s.tools.map((t) => `<span class="chip tool">${t}</span>`).join("") : `<span class="chip">base rate of earlier events</span>`}</div>
      <div class="score">
        <div>Brier<b>${f3(brier)}</b></div><div>AUC<b>${f3(auc)}</b></div>
        <div>${s.kind === "baseline" ? "Forecast" : "Mean forecast"}<b>${pct(s.kind === "baseline" ? anyMain?.metrics.overall.base_rate.mean_p : best?.metrics.overall.agent.mean_p)}</b></div>
      </div>
      <div class="sub">${best ? `Best full run: ${esc(best.model_label)}, n=${int(best.n_scored)}` : s.kind === "baseline" ? `Computed on the same events as each run` : "No runs yet"}</div>
    </div>`);
    card.onclick = () => (location.hash = `#/sandbox/${s.id}`);
    grid.append(card);
  });
  grid.append(h(`<div class="card sbx add"><div><h3>Next sandbox</h3><p class="sub" style="margin-top:6px">Add it to <span class="mono">configs/sandboxes.yaml</span> and <span class="mono">site/content.yaml</span>, run it, then rebuild.</p></div></div>`));
  page.append(grid);

  // tool matrix
  const tools = Object.keys(p.tools);
  const agents = p.sandboxes.filter((s) => s.kind === "agent");
  page.append(h(`<div class="section">
    <div class="section-head"><div><h2>Tools by sandbox</h2><p>Every tool takes only the event_id and enforces that event's cutoff inside the tool. The model never passes a date.</p></div></div>
    <div class="card"><table class="t">
      <thead><tr><th>Tool</th><th>Returns</th><th>Cutoff rule</th>${agents.map((s) => `<th class="n">${s.id}</th>`).join("")}</tr></thead>
      <tbody>${tools.map((t) => `<tr><td><span class="chip tool">${t}</span></td><td style="white-space:normal;color:var(--ink-2)">${esc(p.tools[t].returns)}</td><td style="white-space:normal;color:var(--muted);font-size:12px">${esc(p.tools[t].cutoff)}</td>
        ${agents.map((s) => `<td class="n">${t === "submit_forecast" || s.tools.includes(t) ? `<span style="color:${sandboxColor(s.id)};font-weight:700">●</span>` : `<span class="sub">–</span>`}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>
  </div>`));
}

export async function sandboxDetail(page, id, q) {
  const s = D.project.sandboxes.find((x) => x.id === id);
  if (!s) { page.append(h(`<div class="empty">Unknown sandbox ${esc(id)}</div>`)); return; }
  if (s.kind === "baseline") return baselineDetail(page, s, q);
  const rs = runsFor(id);
  const def = runDef(q.rid);
  const run = runById(q.run) || (def && runFolders(def)[id]) || rs[0];
  page.append(h(`<div>${crumb(q, s.id)}
    <h1>${esc(s.id)}</h1>
  </div>`));
  if (!run) { page.append(h(`<div class="empty section">No runs for this sandbox yet.</div>`)); return; }

  // run picker
  const pick = h(`<div class="hstack" style="margin-top:22px">
    <span class="sub mono" style="font-size:12.5px">run</span>
    <select id="runsel" style="min-width:340px">${rs.map((r) => `<option value="${r.id}" ${r.id === run.id ? "selected" : ""}>${esc(runLabel(r))}${r.kind === "main" ? "" : " (" + r.kind + ")"}</option>`).join("")}</select>
    <span class="chip ${run.kind === "main" ? "status-current" : ""}">${run.kind === "main" ? "full run" : run.kind === "check" ? "check run" : "test run"}</span>
  </div>`);
  pick.querySelector("#runsel").onchange = (e) => (location.hash = `#/run/${q.rid || 1}/${id}?run=${encodeURIComponent(e.target.value)}`);

  const m = run.metrics.overall, a = m.agent, b = m.base_rate;
  // model card + diagram
  const params = run.params || {};
  const think = params.thinking ? (params.thinking.type === "enabled" ? `thinking, ${int(params.thinking.budget_tokens)} token budget` : `thinking ${params.thinking.type}`) : "no thinking";
  const effort = params.output_config?.effort ? ` · effort ${params.output_config.effort}` : "";
  const top = h(`<div class="grid g3 section" style="margin-top:14px">
    <div class="card pad">
      <div class="eyebrow">Model</div>
      <h2>${esc(run.model_label)}</h2>
      <p class="sub mono" style="margin:4px 0 12px;word-break:break-all">${esc(run.model_full)}</p>
      <dl class="kv">
        <dt>Training cutoff</dt><dd>${date(run.model_cutoff)}</dd>
        <dt>Reasoning</dt><dd>${esc(think + effort)}</dd>
        <dt>Max tokens</dt><dd class="num">${int(params.max_tokens)}</dd>
        <dt>Provider</dt><dd>${esc(D.project.models[run.model]?.provider || "–")}</dd>
        <dt>Events</dt><dd>${int(run.n_scored)} scored${run.failed.length ? `, <span class="bad">${run.failed.length} failed</span>` : ""}</dd>
        <dt>Pre / post</dt><dd class="num">${int(run.metrics.pre.agent.n)} / ${int(run.metrics.post.agent.n)}</dd>
      </dl>
    </div>
    <div class="card pad span2 diagram"><div class="card-head"><h3>This sandbox</h3><span class="sub">hover a box</span></div>${harness(run.tools, { model: run.model_label, cutoff: run.model_cutoff, nEvents: D.events.length })}</div>
  </div>`);


  // KPIs
  const better = (x, y) => (x != null && y != null ? (x < y ? "good" : "bad") : "");
  page.append(h(`<div class="grid g4 section" style="margin-top:40px">
    ${stat("Brier score", `<span class="${better(a.brier, b.brier)}">${f3(a.brier)}</span>`, `baseline ${f3(b.brier)}`, "Mean squared error of the probability. Lower is better. 0.25 = always saying 50%.")}
    ${stat("Brier skill score", `<span class="${a.bss > 0 ? "good" : "bad"}">${pct(a.bss, 1)}</span>`, "", "1 − Brier / baseline Brier. Above 0 = better than the baseline.")}
    ${stat("AUC", f3(a.auc), `baseline ${f3(b.auc)}`, "Ranking skill: chance a random beat got a higher forecast than a random miss. 0.5 = no skill.")}
    ${stat("Mean forecast", pct(a.mean_p, 0), `actual beat rate ${pct(a.beat_rate, 0)}`, "Average p_beat versus how often companies actually beat. A gap means systematic over- or underconfidence.")}
  </div>`));

  // pre/post + reliability
  const groups = ["overall", "pre", "post"].map((g) => ({
    label: g === "overall" ? "All" : g === "pre" ? "Before cutoff" : "After cutoff", sub: `n = ${int(run.metrics[g].agent.n)}`,
    bars: [
      { v: run.metrics[g].base_rate.brier, color: sandboxColor("BASE"), tip: `Baseline (base rate) <span class=m>${f3(run.metrics[g].base_rate.brier)}</span>` },
      { v: run.metrics[g].ticker_rate.brier, color: "color-mix(in oklab, var(--base) 55%, var(--panel))", tip: `Ticker rate <span class=m>${f3(run.metrics[g].ticker_rate.brier)}</span>` },
      { v: run.metrics[g].agent.brier, color: sandboxColor(id), tip: `${id} agent <span class=m>${f3(run.metrics[g].agent.brier)}</span><br>AUC <span class=m>${f3(run.metrics[g].agent.auc)}</span>` },
    ],
  }));
  const mid = h(`<div class="grid section">
    <div class="card pad" style="max-width:640px">
      <div class="card-head"><h3>Before vs after the training cutoff</h3><span class="sub">Brier, lower is better</span></div>
      <div class="legend"><span><i class="sw" style="background:var(--base)"></i>Base rate</span><span><i class="sw" style="background:color-mix(in oklab, var(--base) 55%, var(--panel))"></i>Ticker rate</span><span><i class="sw" style="background:${sandboxColor(id)}"></i>${id} agent</span></div>
      ${groupedBars(groups, { height: 240 })}
    </div>
  </div>`);
  page.append(mid);
  const more = h(`<details class="more"><summary>More detail: model, forecast spread, recalibration, by sector and company, cost</summary></details>`);
  more.append(top);


  more.append(h(`<div class="grid g2 section" style="margin-top:14px">
    <div class="card pad"><div class="card-head"><h3>Forecast distribution</h3><span class="sub">${int(run.n_scored)} events</span></div>
      ${histogram(run.forecast_hist, { color: sandboxColor(id), marks: [{ v: a.mean_p, label: `mean forecast ${pct(a.mean_p)}`, color: "var(--ink-2)", dash: "4 3", left: true }, { v: a.beat_rate, label: `beat rate ${pct(a.beat_rate)}`, color: "var(--beat)" }] })}</div>
    <div class="card pad">${run.recal ? recalBlock(run) : `<h3>Recalibration</h3><div class="empty">Needs 100 earlier events with 10+ misses.</div>`}</div>
  </div>`));

  // by sector / company / year
  const byS = [...run.by.sector].sort((x, y) => x.brier - y.brier);
  const sec = h(`<div class="section">
    <div class="section-head"><div><h2>Where it does well and badly</h2></div>
      <div class="tabs" id="bytab"><button data-k="sector" class="on">Sector</button><button data-k="ticker">Company</button><button data-k="year">Year</button></div></div>
    <div class="card" id="bybox"></div></div>`);
  const box = sec.querySelector("#bybox");
  const maxB = Math.max(...run.by.ticker.map((r) => r.brier), ...run.by.ticker.map((r) => r.brier_base || 0));
  const draw = (k) => {
    [...sec.querySelectorAll("#bytab button")].forEach((x) => x.classList.toggle("on", x.dataset.k === k));
    const rows = run.by[k].map((r) => ({ ...r, gap: r.brier_base != null ? r.brier - r.brier_base : null }));
    box.replaceChildren(table(rows, [
      { k: "key", label: k === "ticker" ? "Company" : k === "sector" ? "Sector" : "Year", fmt: (r) => k === "ticker" ? `<a class="link mono" href="#/events?t=${r.key}">${r.key}</a> <span class="sub">${esc(D.companies.find((c) => c.t === r.key)?.name || "")}</span>` : k === "sector" ? sectorName(r.key) : r.key },
      { k: "n", label: "n", num: true, fmt: (r) => int(r.n) },
      { k: "beat_rate", label: "Beat rate", num: true, fmt: (r) => pct(r.beat_rate) },
      { k: "mean_p", label: "Mean forecast", num: true, fmt: (r) => pct(r.mean_p) },
      { k: "brier", label: "Brier", num: true, fmt: (r) => barCell(r.brier, maxB, sandboxColor(id)) },
      ...(k !== "year" ? [{ k: "brier_base", label: "Baseline", num: true, fmt: (r) => barCell(r.brier_base, maxB, "var(--base)") },
        { k: "gap", label: "vs baseline", num: true, fmt: (r) => `<span class="num ${r.gap < 0 ? "good" : "bad"}">${r.gap == null ? "–" : (r.gap > 0 ? "+" : "") + r.gap.toFixed(3)}</span>` }] : []),
      { k: "auc", label: "AUC", num: true, fmt: (r) => `<span class="num">${f3(r.auc)}</span>` },
    ], { sortKey: k === "year" ? "key" : "brier", desc: k === "year" ? false : false, maxHeight: 460 }));
  };
  sec.querySelectorAll("#bytab button").forEach((x) => (x.onclick = () => draw(x.dataset.k)));
  draw("sector");
  more.append(sec);

  // ops
  const u = run.usage;
  const toolItems = Object.entries(run.tool_calls).map(([k, v]) => ({ label: k, v: v / run.n_traced, color: sandboxColor(id), tip: `<b>${k}</b><br><span class=m>${int(v)}</span> calls in total` }));
  const ops = h(`<div class="section">
    <div class="section-head"><div><h2>Cost and run time</h2></div></div>
    <div class="grid g6">
      ${stat("Cost", usd(run.cost_usd), `${usd(run.cost_usd / run.n_scored)} per event`, D.project.models[run.model]?.price_note || "List price × logged tokens.")}
      ${stat("Wall clock", dur(run.wall_s), `${run.workers || 1} workers`)}
      ${stat("Input tokens", compact(u.input), `${compact(u.input / run.n_traced)} per event`)}
      ${stat("Output tokens", compact(u.output), `${compact(u.thinking)} thinking`)}
      ${stat("Model calls", f2(run.model_calls.mean), `per event · max ${run.model_calls.max}`)}
      ${stat("Searches", f2(run.searches_per_event), "per event")}
    </div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card pad"><div class="card-head"><h3>Tool calls per event</h3></div>${hBars(toolItems, { fmt: (v) => v.toFixed(2), labelW: 140 })}</div>
      <div class="card pad"><div class="card-head"><h3>Model calls per event</h3><span class="sub">limit 6</span></div>${vBars(Object.entries(run.model_calls.hist).map(([k, v]) => ({ label: `${k}`, v, color: sandboxColor(id), tip: `${k} model calls: <span class=m>${v}</span> events` })), { height: 150 })}</div>
    </div>
    ${run.failed.length ? `<p class="note">Failed (no forecast after ${6} calls or a gateway error): ${run.failed.map((e) => `<span class="mono">${e}</span>`).join(", ")}</p>` : ""}
  </div>`);
  more.append(ops);

  // queries + memorization
  const mem = memFor(run.model);
  const last = h(`<div class="grid g2 section">
    <div class="card pad"><div class="card-head"><h3>What the agent searched for</h3><span class="sub">sample of ${Math.min(24, run.query_samples.length)}</span></div>
      ${run.query_samples.length ? `<div style="display:flex;flex-wrap:wrap;gap:6px">${run.query_samples.slice(0, 24).map((x) => `<span class="chip" style="white-space:normal">${esc(x)}</span>`).join("")}</div>` : `<div class="empty">This sandbox has no search tool.</div>`}</div>
    <div class="card pad"><div class="card-head"><h3>Memorization · ${esc(run.model_label)}</h3><a class="link sub" href="#/memorization?m=${run.model}">Details </a></div>
      ${mem ? memSummary(mem) : `<div class="empty">Not measured yet for this model. Run <span class="mono">leakage/recall_eps.py</span>.</div>`}</div>
  </div>`);
  more.append(last);
  page.append(more);
  page.append(h(`<div style="margin-top:28px"><a class="btn" href="#/run/${q.rid || 1}/events">Browse every forecast${PUB() ? "" : " and trace"}</a></div>`));
}

function recalBlock(run) {
  const r = run.recal;
  return `<div class="card-head"><h3>Recalibration check</h3><span class="sub">refit each quarter on earlier events · ${int(r.n)} events from ${r.from}</span></div>
    <table class="t"><thead><tr><th></th><th class="n">Brier</th><th class="n">AUC</th><th class="n">mean</th></tr></thead><tbody>
      <tr><td>Baseline</td><td class="n num">${f4(r.base.brier)}</td><td class="n num">${f3(r.base.auc)}</td><td class="n num">${pct(r.base.mean_p)}</td></tr>
      <tr><td>Raw forecast</td><td class="n num">${f4(r.raw.brier)}</td><td class="n num">${f3(r.raw.auc)}</td><td class="n num">${pct(r.raw.mean_p)}</td></tr>
      <tr><td><b>Recalibrated</b></td><td class="n num"><b class="${r.recal.brier < r.base.brier ? "good" : "bad"}">${f4(r.recal.brier)}</b></td><td class="n num">${f3(r.recal.auc)}</td><td class="n num">${pct(r.recal.mean_p)}</td></tr>
      <tr><td>Stat model</td><td class="n num">${f4(r.stat.brier)}</td><td class="n num">${f3(r.stat.auc)}</td><td class="n num">${pct(r.stat.mean_p)}</td></tr>
      <tr><td><b>Agent + stat model</b></td><td class="n num"><b class="${r.blend.brier < r.stat.brier ? "good" : "bad"}">${f4(r.blend.brier)}</b></td><td class="n num">${f3(r.blend.auc)}</td><td class="n num">${pct(r.blend.mean_p)}</td></tr>
    </tbody></table>`;
}

function crumb(q, label) {
  const d = runDef(q.rid);
  return `<div class="crumb"><a href="${PUB() ? "#/runs" : "#/"}">Runs</a><span>/</span>${d ? `<a href="#/run/${d.id}">Run ${d.id}</a><span>/</span>` : ""}<span>${label === "BASE" ? "Baseline" : label}</span></div>`;
}

export function memSummary(mem) {
  const pre = mem.summary.pre, post = mem.summary.post;
  return `<div class="grid g3" style="gap:10px">
      <div><div class="sub">Exact recall, pre</div><div style="font-size:22px;font-weight:620" class="${pre.exact_rate > 0.2 ? "bad" : ""}">${pct(pre.exact_rate, 1)}</div></div>
      <div><div class="sub">No answer, pre</div><div style="font-size:22px;font-weight:620">${pct(pre.null_rate, 1)}</div></div>
      <div><div class="sub">Exact recall, post</div><div style="font-size:22px;font-weight:620">${pct(post.exact_rate, 1)}</div></div>
    </div>`;
}

function baselineDetail(page, s, q) {
  const run = Object.values(runFolders(runDef(q.rid) || {}))[0] || mainRuns()[0];
  page.append(h(`<div>${crumb(q, "BASE")}
    <h1>${esc(s.name)}</h1>
    <p class="lede">${esc(s.summary)}</p>
    <div class="callout" style="margin-top:16px;max-width:820px">${esc(s.detail)}</div>
  </div>`));
  if (!run) return;
  const m = run.metrics.overall;
  page.append(h(`<div class="grid g4 section">
    ${stat("Base rate · Brier", f3(m.base_rate.brier), `n = ${int(m.base_rate.n)}`)}
    ${stat("Ticker rate · Brier", f3(m.ticker_rate.brier), "same, per company")}
    ${stat("Base rate · AUC", f3(m.base_rate.auc), "almost no ranking")}
    ${stat("Ticker rate · AUC", f3(m.ticker_rate.auc), "some ranking from history")}
  </div>`));
  page.append(h(`<div class="grid g2 section">
    <div class="card pad"><h3>Why it is hard to beat</h3>
      <ul class="clean" style="margin-top:8px">
        <li>Companies beat consensus ${pct(D.project.counts.beat_rate)} of the time in this universe. Firms manage analysts toward targets they can beat, so this is a property of the market, not of the sample.</li>
        <li>The base rate is calibrated by construction: its calibration error is ${f4(m.base_rate.reliability)}.</li>
        <li>A forecaster earns its keep by spotting the ${pct(1 - D.project.counts.beat_rate)} that miss (resolution), without giving up calibration.</li>
      </ul></div>
  </div>`));
}
