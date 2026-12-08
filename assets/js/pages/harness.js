// Harness reference: one tab per version; each shows that version's diagram, tools, prompt and configs (from its git commit).
import { D, h, esc, date, sandboxColor, runDefs } from "../lib.js";
import { harness } from "../diagram.js";

export async function harnessPage(page, id, sub = "", q = {}) {
  const P = D.project, versions = P.harness_versions;
  const v = versions.find((x) => x.id === id) || versions.find((x) => x.status === "current") || versions[0];
  const snap = P.harness_snapshots?.[v.id] || {};
  const sbs = Object.entries(snap.sandboxes || {});
  const tools = [...new Set(sbs.flatMap(([, t]) => t))];
  const runs = runDefs().filter((r) => r.harness === v.id);

  page.append(h(`<div>
    <h1>Harness ${esc(v.id)}</h1>
    <div class="tabs" style="margin-top:12px">${versions.map((x) => `<button data-id="${x.id}" class="${x.id === v.id ? "on" : ""}">${x.id}${x.status === "current" ? " · current" : ""}</button>`).join("")}</div>
  </div>`));
  page.querySelectorAll(".tabs button").forEach((b) => (b.onclick = () => (location.hash = `#/harness/${b.dataset.id}`)));

  page.append(h(`<div class="stats section" style="margin-top:18px">
    <div><div class="k">Date</div><div class="v" style="font-size:15px">${date(v.date)}</div></div>
    <div><div class="k">Bump</div><div class="v" style="font-size:15px">${esc(v.bump || "–")}</div></div>
    <div><div class="k">Git</div><div class="v" style="font-size:15px">${esc(v.git)}</div></div>
    <div><div class="k">Max model calls</div><div class="v" style="font-size:15px">${snap.max_steps ?? "–"}</div></div>
    <div><div class="k">Runs</div><div class="v" style="font-size:15px">${runs.length ? runs.map((r) => `<a class="link" href="#/run/${r.id}">Run ${r.id}</a>`).join(", ") : "none"}</div></div>
  </div>`));

  page.append(h(`<section class="section"><div class="section-head"><h2>Changes</h2></div>
    <div style="font-weight:500;margin-bottom:4px">${esc(v.title)}</div><ul class="clean">${v.changes.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></section>`));

  page.append(h(`<section class="section"><div class="section-head"><h2>Diagram</h2></div>
    <div class="card pad diagram">${harness(tools, { model: "Model", nEvents: snap.events, table: snap.table || "chunks_v1", search: snap.search })}</div></section>`));

  page.append(h(`<section class="section"><div class="section-head"><h2>Tools</h2></div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>Tool</th><th>Returns</th><th>Cutoff</th>${sbs.map(([s]) => `<th class="n">${s}</th>`).join("")}</tr></thead>
    <tbody>${[...tools, "submit_forecast"].map((t) => `<tr><td><span class="chip tool">${t}</span></td><td class="wrap">${esc(P.tools[t]?.returns || "")}</td><td class="wrap sub">${esc(P.tools[t]?.cutoff || "")}</td>${sbs.map(([s, ts]) => `<td class="n">${t === "submit_forecast" || ts.includes(t) ? `<span style="color:${sandboxColor(s)}">●</span>` : `<span class="sub">·</span>`}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`));

  page.append(h(`<section class="section"><div class="section-head"><h2>Agent prompt</h2><span class="sub">src/tulip32/agent.py at ${esc(v.git)}</span></div>
    <pre class="code">${esc(snap.prompt || "")}</pre></section>`));

  page.append(h(`<section class="section"><div class="section-head"><h2>Configs</h2><span class="sub">at ${esc(v.git)}</span></div>
    <div class="grid g2">${Object.entries(snap.files || {}).map(([k, x]) => `<div><div class="sub mono" style="margin-bottom:4px">${esc(k)}</div><pre class="code">${esc(x.trim())}</pre></div>`).join("")}</div></section>`));

  if (P.harness_rule?.length) page.append(h(`<section class="section"><div class="section-head"><h2>Versioning rule</h2></div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>Change</th><th>Bump</th><th>Why</th></tr></thead>
    <tbody>${P.harness_rule.map((r) => `<tr><td class="wrap">${esc(r.change)}</td><td class="mono">${esc(r.bump)}</td><td class="wrap sub">${esc(r.why)}</td></tr>`).join("")}</tbody></table></div></section>`));
}
