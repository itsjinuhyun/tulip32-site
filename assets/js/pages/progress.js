// Progress: one row per step, oldest first (content.yaml: progress).
import { D, h, esc, date } from "../lib.js";

const links = (x) => [x.harness ? `<a class="link" href="#/harness/${x.harness}">${esc(x.harness)}</a>` : "",
  x.run ? `<a class="link" href="#/run/${x.run}">Run ${x.run}</a>` : ""].filter(Boolean).join(" · ");

export function progress(page) {
  const steps = D.project.progress || [];
  page.append(h(`<h1>Progress</h1>`));
  const rows = steps.map((x, i) => `<tr><td class="mono">${i + 1}</td><td class="sub">${date(x.date, { month: "short", day: "numeric" })}</td>
    <td class="wrap">${esc(x.did)}<div class="sub">${links(x)}</div></td><td class="wrap">${esc(x.result)}</td><td class="wrap">${esc(x.next)}</td></tr>`).join("");
  page.append(h(`<div class="card tbl-wrap section" style="margin-top:16px"><table class="t"><thead><tr><th>#</th><th>Date</th><th>What we did</th><th>Result</th><th>Next</th></tr></thead><tbody>${rows}</tbody></table></div>`));
}
