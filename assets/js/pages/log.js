// Log: findings, every run folder (including tests), and the timeline from git.
import { D, h, esc, int, pct, usd, f3, date, dur, table, barCell, sandboxColor } from "../lib.js";

export function log(page) {
  const p = D.project;
  page.append(h(`<div><h1>Log</h1>
    <div class="meta"><span><b>commits</b>${p.git_log.length}</span><span><b>branch</b>${esc(p.branch)}</span><span><b>run folders</b>${D.runs.length}</span></div></div>`));

  page.append(h(`<section class="section"><div class="section-head"><h2>Findings</h2></div>
    <div class="card tbl-wrap"><table class="t"><tbody>${p.findings.map((f) => `<tr><td class="mono sub" style="width:100px;vertical-align:top">${esc(f.date)}</td><td class="wrap"><b style="font-weight:500">${esc(f.title)}</b><div class="sub" style="color:var(--ink-2);margin-top:2px">${esc(f.body)}</div></td></tr>`).join("")}</tbody></table></div></section>`));

  const maxB = Math.max(...D.runs.map((r) => r.metrics.overall.agent.brier));
  const sec = h(`<section class="section"><div class="section-head"><h2>All run folders</h2><span class="sub">runs/ · includes smoke, pilot and concurrency tests</span></div><div class="card"></div></section>`);
  sec.querySelector(".card").append(table(D.runs, [
    { k: "name", label: "Folder", fmt: (r) => `<span class="mono">${esc(r.id)}</span>` },
    { k: "kind", label: "Kind", fmt: (r) => `<span class="chip ${r.kind === "main" ? "status-current" : ""}">${r.kind}</span>` },
    { k: "n_scored", label: "n", num: true, fmt: (r) => int(r.n_scored) },
    { k: "brier", label: "Brier", num: true, sort: (r) => r.metrics.overall.agent.brier, fmt: (r) => barCell(r.metrics.overall.agent.brier, maxB, sandboxColor(r.sandbox)) },
    { k: "base", label: "Base", num: true, sort: (r) => r.metrics.overall.base_rate.brier, fmt: (r) => `<span class="num">${f3(r.metrics.overall.base_rate.brier)}</span>` },
    { k: "auc", label: "AUC", num: true, sort: (r) => r.metrics.overall.agent.auc, fmt: (r) => `<span class="num">${f3(r.metrics.overall.agent.auc)}</span>` },
    { k: "mp", label: "Mean p", num: true, sort: (r) => r.metrics.overall.agent.mean_p, fmt: (r) => `<span class="num">${pct(r.metrics.overall.agent.mean_p)}</span>` },
    { k: "cost", label: "Cost", num: true, sort: (r) => r.cost_usd, fmt: (r) => `<span class="num">${usd(r.cost_usd)}</span>` },
    { k: "wall_s", label: "Time", num: true, fmt: (r) => `<span class="num">${dur(r.wall_s)}</span>` },
    { k: "git", label: "Git", fmt: (r) => `<span class="mono sub">${esc(r.git)}</span>` },
  ], { sortKey: "started", desc: true }));
  page.append(sec);

  const days = {};
  p.milestones.forEach((m) => (days[m.date] ||= { m: [], c: [] }).m.push(m));
  p.git_log.forEach((c) => (days[c.date] ||= { m: [], c: [] }).c.push(c));
  const tags = {};
  p.tags.forEach((t) => (tags[t.hash] = [...(tags[t.hash] || []), t.name]));
  const tl = h(`<section class="section"><div class="section-head"><h2>Timeline</h2><span class="sub">milestones from content.yaml, commits from git</span></div><div class="tl"></div></section>`);
  Object.keys(days).sort().reverse().forEach((d) => {
    const x = days[d];
    tl.querySelector(".tl").append(h(`<div class="tl-item"><div class="d">${date(d)}</div>${x.m.map((m) => `<div class="x">${esc(m.title)}</div>`).join("")}</div>`));
    x.c.forEach((c) => tl.querySelector(".tl").append(h(`<div class="tl-item minor"><div class="x"><span class="mono sub">${c.hash}</span> ${esc(c.msg)}${(tags[c.hash] || []).map((t) => ` <span class="chip">${esc(t)}</span>`).join("")}</div></div>`)));
  });
  page.append(tl);
}
