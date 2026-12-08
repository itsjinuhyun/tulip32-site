// Backlog: ideas, fixes, open questions and mentor feedback (content.yaml: backlog), grouped by status.
import { D, h, esc, date } from "../lib.js";

const ORDER = [["doing", "Doing"], ["open", "Open"], ["done", "Done"], ["dropped", "Dropped"]];

export function backlog(page) {
  const items = D.project.backlog || [];
  page.append(h(`<h1>Backlog</h1>`));
  const rows = ORDER.map(([st, label]) => {
    const xs = items.filter((x) => x.status === st);
    if (!xs.length) return "";
    return `<tr class="grp-row"><td colspan="5">${label} <span class="sub" style="font-weight:400">${xs.length}</span></td></tr>`
      + xs.map((x) => `<tr${st === "dropped" ? ' style="color:var(--muted)"' : ""}><td class="wrap" style="padding-left:22px">${esc(x.title)}${x.result ? `<div class="sub">${esc(x.result)}</div>` : ""}</td>
        <td><span class="chip">${esc(x.kind)}</span></td><td class="sub">${esc(x.from || "")}</td><td class="sub">${x.added ? date(x.added, { month: "short", day: "numeric" }) : ""}</td>
        <td>${x.run ? `<a class="link" href="#/run/${x.run}">Run ${x.run}</a>` : ""}</td></tr>`).join("");
  }).join("");
  page.append(h(`<div class="card tbl-wrap section" style="margin-top:16px"><table class="t"><thead><tr><th>Item</th><th>Kind</th><th>From</th><th>Added</th><th>Run</th></tr></thead><tbody>${rows}</tbody></table></div>`));
}
