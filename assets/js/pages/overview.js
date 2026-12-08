// Overview: the landing page of the public copy (goal, result, final harness, what was learned).
// Numbers come from data/overview.json, written by site/build_resume.py (summary values only).
import { D, h, esc, int, usd, load } from "../lib.js";
import { finalFlow } from "./flow.js";

const pct = (x, d = 1) => (x == null ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x * 100).toFixed(d)}%`);
const auc = (x) => (x == null ? "–" : x.toFixed(2));
const VERDICT = { works: "Works", no: "No gain", lesson: "Lesson", market: "Benchmark" };

// Brier skill score per row with its 95% interval. rows: [{label, bss, lo, hi, auc, n}]
function skillChart(rows, { labelW = 170 } = {}) {
  const W = 560, L = labelW, R = 64, rowH = 32, H = rows.length * rowH + 30;
  const vals = rows.flatMap((r) => [r.bss, r.lo, r.hi, 0]).filter((v) => v != null);
  const lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi - lo) * 0.06 || 0.05;
  const X = (v) => L + ((v - (lo - pad)) / (hi - lo + 2 * pad)) * (W - L - R);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">`;
  s += `<line x1="${X(0)}" x2="${X(0)}" y1="2" y2="${H - 22}" stroke="var(--line-2)"/>`;
  s += `<text x="${X(0)}" y="${H - 6}" text-anchor="middle" class="lbl">0 = baseline</text>`;
  rows.forEach((r, i) => {
    const y = 8 + i * rowH + rowH / 2, c = r.bss > 0 ? "var(--beat)" : "var(--miss)";
    const tip = `<b>${esc(r.label)}</b><br>Brier skill <span class=m>${pct(r.bss)}</span>${r.lo != null ? `<br>95% interval <span class=m>${pct(r.lo)} to ${pct(r.hi)}</span>` : ""}<br>AUC <span class=m>${auc(r.auc)}</span> · ${int(r.n)} reports`;
    s += `<text x="${L - 10}" y="${y + 4}" text-anchor="end" fill="var(--ink-2)" style="font-size:12px">${esc(r.label)}</text>`;
    if (r.lo != null) s += `<line x1="${X(r.lo)}" x2="${X(r.hi)}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="2.5" opacity=".5"/>`;
    s += `<circle cx="${X(r.bss)}" cy="${y}" r="6" fill="${c}" data-tip="${esc(tip)}"/>`;
    s += `<text class="val" x="${W - R + 10}" y="${y + 4}">${pct(r.bss)}</text>`;
  });
  return s + "</svg>";
}

export async function overview(page) {
  const O = await load("overview.json"), P = D.project, t = O.text, c = O.counts, hd = O.headline;
  const finalRun = D.runs.find((r) => r.id === "claude-haiku-5-5/S1_20261203-163535_n1694");
  const nRuns = (P.runs || []).length;
  const tools = finalRun?.tools || ["get_consensus", "get_beat_history", "search_filings"];
  const toolLabel = { get_consensus: "Analyst consensus", get_beat_history: "Beat history", search_filings: "SEC filings search" };
  const market = O.findings.find((f) => f.verdict === "market");

  page.classList.add("ov");
  page.append(h(`<div>
    <div class="ov-eyebrow">Research project · LLM agents · forecasting</div>
    <h1 class="ov-title">${esc(t.title)}</h1>
    <p class="ov-lede">${esc(t.intro)}</p>
    <div class="ov-facts">
      <div><b>${int(c.companies)}</b><span>US companies</span></div>
      <div><b>${int(c.events)}</b><span>earnings reports, ${c.first.slice(0, 4)}–${c.last.slice(0, 4)}</span></div>
      <div><b>${int(c.filings)}</b><span>SEC filings indexed</span></div>
      <div><b>${nRuns}</b><span>experiment runs</span></div>
      <div><b>${usd(c.total_cost)}</b><span>total model cost</span></div>
    </div>
  </div>`));

  page.append(h(`<section class="ov-sec"><h2>Goal</h2>
    <div class="ov-cards c3">
      <div class="card pad"><div class="ov-k">Question</div><p>${esc(P.question)}</p></div>
      <div class="card pad"><div class="ov-k">Method</div><p>${esc(P.method)}</p></div>
      <div class="card pad"><div class="ov-k">Rule</div><p>${esc(P.rule)}</p></div>
    </div></section>`));

  page.append(h(`<section class="ov-sec"><h2>Result</h2>
    <div class="ov-cards c3">
      <div class="card pad ov-tile"><div class="ov-big">${pct(hd.agent.bss)} <small>vs ${pct(hd.stat.bss)}</small></div>
        <div class="ov-tk">The agent adds signal to a statistical model</div>
        <div class="sub">Brier skill score on ${int(hd.agent.n)} reports, agent + stat model vs the stat model alone.</div></div>
      <div class="card pad ov-tile"><div class="ov-big">${auc(hd.agent.auc)} <small>vs ${auc(hd.agent_no_filings.auc)}</small></div>
        <div class="ov-tk">SEC filings improve ranking</div>
        <div class="sub">AUC with filings search vs history only.</div></div>
      <div class="card pad ov-tile"><div class="ov-big">${auc(hd.market_price.auc)} <small>vs ${auc(hd.market_agent.auc)}</small></div>
        <div class="ov-tk">Prediction markets are still better</div>
        <div class="sub">AUC of the Polymarket price vs the agent given that price, ${int(hd.market_price.n)} reports after the model's training cutoff.</div></div>
    </div>
    <div class="ov-cards c2" style="margin-top:12px">
      <div class="card pad"><div class="card-head"><h3>Main table</h3><span class="sub">Brier skill score, 95% intervals</span></div>
        ${skillChart([{ ...hd.agent, label: "Agent + stat model" }, { ...hd.agent_no_filings, label: "No filings + stat" }, { ...hd.stat, label: "Stat model alone" }])}</div>
      <div class="card pad"><div class="card-head"><h3>Reports with a Polymarket market</h3><span class="sub">${int(market?.rows[0]?.n)} reports</span></div>
        ${market ? skillChart(market.rows.filter((r) => !r.label.startsWith("+ ")), { labelW: 150 }) : ""}</div>
    </div></section>`));

  const spec = [
    ["Model", `${finalRun?.model_label || "Claude Haiku 5.5"}, medium effort`],
    ["Tools", tools.map((x) => toolLabel[x] || x).join(" · ")],
    ["Loop", `up to ${P.harness_versions.find((v) => v.status === "current")?.agent?.max_model_calls || 6} model calls, then a probability and a rationale`],
    ["Blend", "agent forecast + stat model (beat rates, analyst revisions), refit each quarter on earlier reports only"],
    ["Cost", `${usd(finalRun?.cost_usd)} for all ${int(finalRun?.n)} reports`],
  ];
  page.append(h(`<section class="ov-sec"><h2>Final harness</h2>
    <div class="card pad" id="flow"></div>
    <div class="card" style="margin-top:12px"><table class="t kvt"><tbody>${spec.map(([k, v]) => `<tr><td>${k}</td><td class="wrap">${esc(v)}</td></tr>`).join("")}</tbody></table></div>
    </section>`));

  page.querySelector("#flow").append(finalFlow({ model: finalRun?.model_label || "Claude Haiku 5.5", filings: c.filings }));

  page.append(h(`<section class="ov-sec"><h2>What we learned</h2>
    <div class="ov-list">${O.findings.map((f) => `<div class="ov-item">
      <span class="ov-verdict ${f.verdict}">${VERDICT[f.verdict] || esc(f.verdict)}</span>
      <div><div class="ov-it">${esc(f.title)}</div><div class="sub">${esc(f.body)}</div></div>
      <div class="ov-nums">${f.rows.slice(0, 4).map((r) => `<span>${esc(r.label)} <b class="${r.bss > 0 ? "good" : "bad"}">${pct(r.bss)}</b></span>`).join("")}</div>
    </div>`).join("")}</div></section>`));

  page.append(h(`<section class="ov-sec"><h2>Integrity</h2>
    <div class="ov-cards c2">
      <div class="card pad"><div class="ov-k">No lookahead</div><p>${esc(t.integrity.rule)}</p></div>
      <div class="card pad"><div class="ov-k">Memorization test</div><p>${esc(t.integrity.memorization)}</p>
        <div class="ov-nums" style="margin-top:10px">${O.memorization.rows.slice(0, 2).map((r) => `<span>${esc(r.label)} <b class="good">${pct(r.bss)}</b></span>`).join("")}</div></div>
    </div></section>`));

  page.append(h(`<section class="ov-sec"><h2>Explore</h2>
    <div class="ov-cards c4">
      <a class="card pad ov-link" href="#/runs"><b>Runs</b><span class="sub">every experiment, sandbox by sandbox</span></a>
      <a class="card pad ov-link" href="#/harness"><b>Harness</b><span class="sub">agent loop, tools and prompt by version</span></a>
      <a class="card pad ov-link" href="#/rag/sec"><b>Retrieval</b><span class="sub">SEC filings search and its evaluation</span></a>
      <a class="card pad ov-link" href="#/memorization"><b>Memorization</b><span class="sub">what each model remembers</span></a>
    </div></section>`));
}
