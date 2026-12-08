// Universe of a run: the companies and sectors of the events it forecast.
import { h, esc, int, pct, date, load, sectorName, table } from "../lib.js";

export async function universe(page, hv, ids = null, eventsHref = "") {
  const [all, cosAll] = await Promise.all([load(`harness/${hv}/events.json`), load(`harness/${hv}/companies.json`)]);
  const ev = ids ? all.filter((e) => ids.has(e.id)) : all;
  const byT = {}, byS = {};
  ev.forEach((e) => {
    (byT[e.t] ||= { n: 0, b: 0 }); byT[e.t].n++; byT[e.t].b += e.beat;
    (byS[e.s] ||= { n: 0, b: 0, t: new Set() }); byS[e.s].n++; byS[e.s].b += e.beat; byS[e.s].t.add(e.t);
  });
  const cos = cosAll.filter((c) => byT[c.t]).map((c) => ({ ...c, n: byT[c.t].n, beat_rate: byT[c.t].b / byT[c.t].n }));
  const anns = ev.map((e) => e.ann).sort();
  page.append(h(`<div class="stats" style="margin-top:16px">
    <div><div class="k">Companies</div><div class="v">${cos.length}</div></div>
    <div><div class="k">Sectors</div><div class="v">${Object.keys(byS).length}</div></div>
    <div><div class="k">Events</div><div class="v">${int(ev.length)}</div></div>
    <div><div class="k">Beat rate</div><div class="v">${pct(ev.reduce((a, e) => a + e.beat, 0) / ev.length, 1)}</div></div>
    <div><div class="k">Span</div><div class="v" style="font-size:15px">${date(anns[0], { month: "short", year: "numeric" })} – ${date(anns[anns.length - 1], { month: "short", year: "numeric" })}</div></div>
  </div>`));
  const secs = Object.entries(byS).sort((a, b) => b[1].n - a[1].n);
  page.append(h(`<section class="section"><div class="section-head"><h2>Sectors</h2></div>
    <div class="card tbl-wrap"><table class="t"><thead><tr><th>Sector</th><th class="n">Companies</th><th class="n">Events</th><th class="n">Beat rate</th></tr></thead>
    <tbody>${secs.map(([k, v]) => `<tr><td>${sectorName(k)}</td><td class="n">${v.t.size}</td><td class="n">${v.n}</td><td class="n">${pct(v.b / v.n)}</td></tr>`).join("")}</tbody></table></div></section>`));
  const sec = h(`<section class="section"><div class="section-head"><h2>Companies</h2></div><div class="card"></div></section>`);
  sec.querySelector(".card").append(table(cos, [
    { k: "t", label: "Ticker", fmt: (r) => `<span class="mono">${r.t}</span>` },
    { k: "name", label: "Company", fmt: (r) => esc(r.name) },
    { k: "sector", label: "Sector", fmt: (r) => sectorName(r.sector) },
    { k: "n", label: "Events", num: true },
    { k: "beat_rate", label: "Beat rate", num: true, fmt: (r) => pct(r.beat_rate) },
    { k: "filings", label: "Filings", num: true },
    { k: "chunks", label: "Chunks", num: true, fmt: (r) => int(r.chunks) },
  ], { sortKey: "t", desc: false, onRow: eventsHref ? (r) => (location.hash = `${eventsHref}?t=${r.t}`) : null }));
  page.append(sec);
}
