// RAG: an overview of all sources, and one page per source with the same six sections.
// Rule: one source = one LanceDB table + one search tool + one golden set + one results file (content.yaml: rag_sources).
import { D, h, esc, int, pct, f2, date } from "../lib.js";

const latest = (src) => src.results[src.results.length - 1] || {};

export function rag(page, id) {
  const src = D.rag.sources.find((x) => x.id === id);
  return src ? sourcePage(page, src) : overview(page);
}

function overview(page) {
  page.append(h(`<h1>Retrieval</h1>`));
  page.append(h(`<div class="card tbl-wrap section" style="margin-top:16px"><table class="t"><thead><tr>
    <th>Source</th><th>Status</th><th>Table</th><th>Tool</th><th class="n">Documents</th><th class="n">Chunks</th><th>Covers</th><th class="n">Recall@6</th><th>Added in</th></tr></thead>
    <tbody>${D.rag.sources.map((s) => `<tr class="click" data-h="#/rag/${s.id}"><td><b style="font-weight:500">${esc(s.name)}</b></td>
      <td><span class="chip status-${s.status === "frozen" ? "done" : "open"}">${esc(s.status)}</span></td>
      <td class="mono">${esc(s.table)}</td><td class="mono">${esc(s.tool)}</td><td class="n">${int(s.stats.docs)}</td><td class="n">${int(s.stats.chunks)}</td>
      <td>${s.stats.date_min ? `${s.stats.date_min.slice(0, 7)} – ${s.stats.date_max.slice(0, 7)}` : "–"}</td><td class="n">${f2(latest(s)["recall@6"])}</td><td class="mono">${esc(s.added_in)}</td></tr>`).join("")}</tbody></table></div>`));
  page.querySelectorAll("tr[data-h]").forEach((tr) => (tr.onclick = () => (location.hash = tr.dataset.h)));
  page.append(h(`<section class="section"><div class="section-head"><h2>Rule for adding a source</h2></div>
    <table class="t kvt"><tbody>
      <tr><td>Storage</td><td>One LanceDB table per source, named &lt;source&gt;_v&lt;n&gt; (e.g. news_v1; SEC keeps chunks_v1). More of the same data is appended to the existing table.</td></tr>
      <tr><td>Tool</td><td>One search tool per source; ticker and cutoff come from the event, never the model.</td></tr>
      <tr><td>Evaluation</td><td>Its own golden set and results file; the same metrics (Recall@6, nDCG@6, median age, leaks, latency).</td></tr>
      <tr><td>Registry</td><td>An entry in <span class="mono">rag_sources</span> in site/content.yaml.</td></tr>
      <tr><td>Harness</td><td>New source = minor bump (v2.0 → v2.1). Rebuilding an existing table = major bump.</td></tr>
    </tbody></table></section>`));
}

function sourcePage(page, R) {
  const s = R.stats, cur = latest(R);
  const seen = new Map();
  R.results.forEach((r) => seen.set(r.version, r));
  const vers = [...seen.values()];
  const label = R.doc_label[0].toUpperCase() + R.doc_label.slice(1);
  const g = R.golden;

  page.append(h(`<div><div class="crumb"><a href="#/rag">Retrieval</a><span>/</span><span>${esc(R.name)}</span></div>
    <h1>${esc(R.name)}</h1></div>`));

  page.append(h(`<div class="stats" style="margin-top:16px">
    <div><div class="k">${label}</div><div class="v">${int(s.docs)}</div></div>
    <div><div class="k">Chunks</div><div class="v">${int(s.chunks)}</div></div>
    <div><div class="k">Companies</div><div class="v">${int(s.entities)}</div></div>
    <div><div class="k">Recall@6</div><div class="v">${f2(cur["recall@6"])}</div></div>
    <div><div class="k">nDCG@6</div><div class="v">${f2(cur["ndcg@6_g2"])}</div></div>
    <div><div class="k">Median age</div><div class="v">${cur.median_age_months ?? "–"}<small>mo</small></div></div>
    <div><div class="k">Leaks</div><div class="v">${cur.leaked ?? "–"}</div></div>
  </div>`));

  const groups = Object.entries(s.by_group || {});
  page.append(h(`<section class="section"><div class="grid g2">
    <div><div class="section-head"><h2>Setup</h2></div>
      <table class="t kvt"><tbody>
        <tr><td>Table</td><td class="mono">${esc(R.table)}</td></tr>
        <tr><td>Tool</td><td class="mono">${esc(R.tool)}</td></tr>
        <tr><td>Embedding</td><td class="mono">${esc(R.embedding_model)}</td></tr>
        <tr><td>Chunks</td><td class="wrap">≤ 500 tokens, tables kept as rows</td></tr>
        <tr><td>Search</td><td class="wrap">${esc(R.search_summary || "")}</td></tr>
        <tr><td>Covers</td><td>${s.date_min || "–"} to ${s.date_max || "–"}</td></tr>
      </tbody></table></div>
    <div><div class="section-head"><h2>Contents</h2></div>
      <table class="t"><thead><tr><th>${esc(R.group_col[0].toUpperCase() + R.group_col.slice(1))}</th><th class="n">${label}</th><th class="n">Chunks</th></tr></thead>
        <tbody>${groups.map(([k, v]) => `<tr><td class="mono">${esc(k)}</td><td class="n">${int(v.docs)}</td><td class="n">${int(v.chunks)}</td></tr>`).join("")}</tbody></table></div>
  </div></section>`));

  // optimization story: one row per decision (content.yaml history); full variant list collapsed below
  const rowAt = (v, at) => R.results.find((r) => r.version === v && (!at || r.date === at));
  const hist = (R.history || []).filter((x) => rowAt(x.version, x.at));
  const sec = h(`<section class="section"><div class="section-head"><h2>How it improved</h2>${g ? `<span class="sub">Golden set: ${g.queries} queries</span>` : ""}</div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>Step</th><th class="n">Recall@6</th><th class="n">Median age</th><th class="n">Latency</th><th>Answer key</th><th>Kept</th></tr></thead>
      <tbody>${hist.map((x) => { const v = rowAt(x.version, x.at), b = x.before && rowAt(x.before.version, x.before.at); return `<tr${x.kept ? "" : ' style="color:var(--muted)"'}><td>${esc(x.step)}</td><td class="n">${b ? `<span class="sub">${f2(b["recall@6"])} →</span> ` : ""}${f2(v["recall@6"])}</td><td class="n">${v.median_age_months} mo</td><td class="n">${v.latency_s == null ? "–" : v.latency_s.toFixed(1) + " s"}</td><td class="sub">${esc(x.key || "")}</td>
        <td>${x.kept ? '<span class="good">yes</span>' : `no${x.why ? ` <span class="sub">· ${esc(x.why)}</span>` : ""}`}</td></tr>`; }).join("")}</tbody></table></div>
    <details class="more" style="margin-top:14px"><summary>All ${vers.length} tested variants</summary>
      <div class="card tbl-wrap"><table class="t"><thead><tr><th>Version</th><th>Change</th><th class="n">Recall@6</th><th class="n">nDCG@6</th><th class="n">Median age</th><th class="n">Latency</th></tr></thead>
      <tbody>${vers.map((v) => `<tr><td class="mono">${esc(v.version)}</td><td class="wrap sub">${esc(R.versions?.[v.version] || "")}</td><td class="n">${f2(v["recall@6"])}</td><td class="n">${f2(v["ndcg@6_g2"])}</td><td class="n">${v.median_age_months} mo</td><td class="n">${v.latency_s == null ? "–" : v.latency_s.toFixed(1) + " s"}</td></tr>`).join("")}</tbody></table></div>
    </details></section>`);
  page.append(sec);

}
