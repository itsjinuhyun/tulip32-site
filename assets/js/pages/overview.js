// Overview: the landing page of the public copy (goal, result, final harness, what was learned).
// Numbers come from data/overview.json, written by site/build_resume.py (summary values only).
import { D, h, esc, int, usd, load } from "../lib.js";
import { finalFlow } from "./flow.js";

const pct = (x, d = 1) => (x == null ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x * 100).toFixed(d)}%`);
const auc = (x) => (x == null ? "–" : x.toFixed(2));
const VERDICT = { works: "Works", no: "No gain", lesson: "Lesson", market: "Benchmark" };

// Brier skill score per row with its 95% interval. rows: [{label, bss, lo, hi, auc, n}]
function skillChart(rows, { labelW = 150 } = {}) {
  const W = 520, L = labelW, R = 68, rowH = 34, H = rows.length * rowH + 28;
  const vals = rows.flatMap((r) => [r.bss, r.lo, r.hi, 0]).filter((v) => v != null);
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.06 || 0.05;
  const X = (v) => L + ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (W - L - R);
  let s = `<svg class="ov-chart" viewBox="0 0 ${W} ${H}" role="img">`;
  s += `<line x1="${X(0)}" x2="${X(0)}" y1="4" y2="${H - 20}" class="zero"/>`;
  s += `<text x="${X(0)}" y="${H - 4}" text-anchor="middle" class="axis">baseline</text>`;
  rows.forEach((r, i) => {
    const y = 6 + i * rowH + rowH / 2, c = r.bss > 0 ? "var(--beat)" : "var(--miss)";
    const tip = `<b>${esc(r.label)}</b><br>Brier skill <span class=m>${pct(r.bss)}</span>${r.lo != null ? `<br>95% interval <span class=m>${pct(r.lo)} to ${pct(r.hi)}</span>` : ""}<br>AUC <span class=m>${auc(r.auc)}</span> · ${int(r.n)} reports`;
    s += `<text x="${L - 12}" y="${y + 4}" text-anchor="end" class="lab">${esc(r.label)}</text>`;
    if (r.lo != null) s += `<line x1="${X(r.lo)}" x2="${X(r.hi)}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="2" stroke-linecap="round" opacity=".45"/>`;
    s += `<circle cx="${X(r.bss)}" cy="${y}" r="5" fill="${c}" data-tip="${esc(tip)}"/>`;
    s += `<text x="${W - R + 12}" y="${y + 4}" class="val">${pct(r.bss)}</text>`;
  });
  return s + "</svg>";
}

const section = (title, body) => `<section class="ov-sec"><h2>${title}</h2>${body}</section>`;
const rows = (items) => `<dl class="ov-dl">${items.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`;

export async function overview(page) {
  const O = await load("overview.json"), P = D.project, t = O.text, o = t.overview || {}, c = O.counts, hd = O.headline;
  const finalRun = D.runs.find((r) => r.id === "claude-haiku-5-5/S1_20261203-163535_n1694");
  const market = O.findings.find((f) => f.verdict === "market");
  const [notRec, notRecStat] = O.memorization.rows;
  page.classList.add("ov");

  page.append(h(`<header class="ov-hero">
    <h1>${esc(o.title || t.title)}</h1>
    <p class="ov-sub">${esc(o.subtitle || t.intro)}</p>
    <div class="ov-facts">
      <span><b>${int(c.companies)}</b> companies</span>
      <span><b>${int(c.events)}</b> earnings reports, ${c.first.slice(0, 4)}–${c.last.slice(0, 4)}</span>
      <span><b>${int(c.filings)}</b> SEC filings</span>
      <span><b>${(P.runs || []).length}</b> experiments</span>
      <span><b>${usd(c.total_cost)}</b> total model cost</span>
    </div>
  </header>`));

  page.append(h(`<section class="ov-head">
    <div class="ov-main">
      <div class="ov-big">${pct(hd.agent.bss)}</div>
      <p>Brier skill score of the final system, agent + statistical model, on ${int(hd.agent.n)} reports.
        The statistical model alone scores ${pct(hd.stat.bss)}.</p>
    </div>
    <div class="ov-side">
      <div><div class="ov-mid">${auc(hd.agent.auc)} <span>vs ${auc(hd.agent_no_filings.auc)}</span></div><p>AUC with SEC filings search vs history only</p></div>
      <div><div class="ov-mid">${auc(hd.market_price.auc)} <span>vs ${auc(hd.market_agent.auc)}</span></div><p>AUC of the Polymarket price vs the agent, after the model's training cutoff</p></div>
    </div>
  </section>`));

  page.append(h(section("The problem", rows([
    ["Question", esc(o.question || P.question)],
    ["Approach", esc(o.approach || P.method)],
    ["Constraint", esc(o.constraint || P.rule)],
  ]))));

  page.append(h(section("Results", `<div class="ov-two">
    <figure><figcaption>All reports <span>Brier skill score, 95% intervals</span></figcaption>
      ${skillChart([{ ...hd.agent, label: "Agent + stat model" }, { ...hd.agent_no_filings, label: "No filings + stat" }, { ...hd.stat, label: "Stat model alone" }])}</figure>
    <figure><figcaption>Reports with a prediction market <span>${int(market?.rows[0]?.n)} reports</span></figcaption>
      ${market ? skillChart(market.rows.filter((r) => !r.label.startsWith("+ "))) : ""}</figure>
  </div>`)));

  page.append(h(section("How it works", `<div class="ov-flow" id="flow"></div>
    ${rows([
      ["Model", `${esc(finalRun?.model_label || "Claude Haiku 5.5")}, medium effort, up to 6 calls per report`],
      ["Tools", "Analyst consensus · Beat history · SEC filings search"],
      ["Blend", "Agent forecast + statistical model (beat rates, analyst revisions), refit each quarter on earlier reports"],
      ["Cost", `${usd(finalRun?.cost_usd)} for ${int(finalRun?.n)} reports`],
    ])}`)));
  page.querySelector("#flow").append(finalFlow({ model: finalRun?.model_label || "Claude Haiku 5.5", filings: c.filings }));

  page.append(h(section("Findings", `<ul class="ov-find">${O.findings.map((f) => `<li>
      <span class="ov-tag ${f.verdict}">${VERDICT[f.verdict] || esc(f.verdict)}</span>
      <span class="ov-ft">${esc(f.title)}</span>
      <span class="ov-fn">${f.rows.slice(0, 2).map((r) => `<span>${esc(r.label)} <b>${pct(r.bss)}</b></span>`).join("")}</span>
    </li>`).join("")}</ul>`)));

  page.append(h(section("Integrity", rows([
    ["No lookahead", "Each tool cuts its data at 23:59 ET on the day before the announcement; every call is checked against the report and the allowed tools."],
    ["Memorization", `Each model was asked to recite the actual EPS with no tools. On reports it cannot recall, the final system still scores ${pct(notRec?.bss)} vs ${pct(notRecStat?.bss)} for the stat model.`],
  ]))));

  page.append(h(section("Explore", `<nav class="ov-links">
    <a href="#/runs">Runs <span>every experiment</span></a>
    <a href="#/harness">Harness <span>loop, tools, prompt</span></a>
    <a href="#/rag/sec">Retrieval <span>filings search</span></a>
    <a href="#/memorization">Memorization <span>recall tests</span></a>
  </nav>`)));
}
