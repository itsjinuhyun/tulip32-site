// Small SVG chart functions. Each returns an SVG string; tooltips use data-tip.
import { esc } from "./lib.js";

const tipAttr = (t) => (t ? ` data-tip="${esc(t)}"` : "");
const nice = (max) => {
  const p = 10 ** Math.floor(Math.log10(max || 1));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((v) => v >= max) || max;
};
const ticks = (max, n = 4) => Array.from({ length: n + 1 }, (_, i) => (max * i) / n);

// Vertical grouped bars. groups: [{label, bars: [{v, color, tip, name}]}]
export function groupedBars(groups, { height = 220, yMax, fmt = (v) => v.toFixed(3), ref, refLabel, yLabel } = {}) {
  const W = 560, H = height, L = 44, R = 10, T = 14, B = 34;
  const max = yMax || nice(Math.max(...groups.flatMap((g) => g.bars.map((b) => b.v || 0))) * 1.08);
  const gw = (W - L - R) / groups.length, nb = Math.max(...groups.map((g) => g.bars.length));
  const bw = Math.min(30, (gw * 0.72) / nb), y = (v) => T + (H - T - B) * (1 - v / max);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  ticks(max).forEach((t) => (s += `<g class="grid"><line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}"/></g><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${fmt(t)}</text>`));
  if (yLabel) s += `<text x="${L - 36}" y="${T - 2}" >${esc(yLabel)}</text>`;
  groups.forEach((g, gi) => {
    const x0 = L + gi * gw + (gw - bw * g.bars.length) / 2;
    g.bars.forEach((b, bi) => {
      if (b.v == null) return;
      const x = x0 + bi * bw, yy = y(b.v);
      s += `<rect x="${x + 1}" y="${yy}" width="${bw - 2}" height="${H - B - yy}" rx="2.5" fill="${b.color}"${tipAttr(b.tip)}/>`;
      if (b.label !== false) s += `<text class="val" x="${x + bw / 2}" y="${yy - 4}" text-anchor="middle" style="font-size:10px">${fmt(b.v)}</text>`;
    });
    s += `<text class="lbl" x="${L + gi * gw + gw / 2}" y="${H - B + 16}" text-anchor="middle">${esc(g.label)}</text>`;
    if (g.sub) s += `<text x="${L + gi * gw + gw / 2}" y="${H - B + 29}" text-anchor="middle" style="font-size:10px">${esc(g.sub)}</text>`;
  });
  if (ref != null) s += `<line x1="${L}" x2="${W - R}" y1="${y(ref)}" y2="${y(ref)}" stroke="var(--ink-2)" stroke-dasharray="4 3"/><text x="${W - R}" y="${y(ref) - 5}" text-anchor="end" class="lbl">${esc(refLabel || "")}</text>`;
  return s + "</svg>";
}

// Horizontal bars. items: [{label, v, color, tip, sub}]
export function hBars(items, { max, fmt = (v) => v.toFixed(3), rowH = 24, labelW = 120, ref, refLabel } = {}) {
  const W = 560, L = labelW, R = 56, H = items.length * rowH + 8;
  const m = max || nice(Math.max(...items.map((i) => i.v || 0)));
  const x = (v) => L + (W - L - R) * (v / m);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H + (ref != null ? 14 : 0)}">`;
  items.forEach((it, i) => {
    const yy = 4 + i * rowH;
    s += `<text class="lbl" x="${L - 8}" y="${yy + rowH / 2 + 4}" text-anchor="end">${esc(it.label)}</text>`;
    s += `<rect x="${L}" y="${yy + 5}" width="${W - L - R}" height="${rowH - 10}" rx="3" fill="var(--hover)"/>`;
    if (it.v != null) s += `<rect x="${L}" y="${yy + 5}" width="${Math.max(1, x(it.v) - L)}" height="${rowH - 10}" rx="3" fill="${it.color || "var(--accent)"}"${tipAttr(it.tip)}/>`;
    s += `<text class="val" x="${W - R + 6}" y="${yy + rowH / 2 + 4}">${it.v == null ? "–" : fmt(it.v)}</text>`;
  });
  if (ref != null) s += `<line x1="${x(ref)}" x2="${x(ref)}" y1="2" y2="${H}" stroke="var(--ink-2)" stroke-dasharray="3 3"/><text x="${x(ref)}" y="${H + 11}" text-anchor="middle" class="lbl" style="font-size:10px">${esc(refLabel || "")}</text>`;
  return s + "</svg>";
}

// Reliability diagram. series: [{name, color, bins: [{mean_p, obs, n}]}]
export function reliability(series, { size = 300, base, minN = 15 } = {}) {
  const W = size + 50, H = size + 40, L = 40, T = 10, S = size;
  const X = (v) => L + v * S, Y = (v) => T + (1 - v) * S;
  let s = `<svg class="chart sq" viewBox="0 0 ${W} ${H}">`;
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => {
    s += `<g class="grid"><line x1="${X(t)}" x2="${X(t)}" y1="${T}" y2="${T + S}"/><line x1="${L}" x2="${L + S}" y1="${Y(t)}" y2="${Y(t)}"/></g>`;
    s += `<text x="${X(t)}" y="${T + S + 14}" text-anchor="middle">${t}</text><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end">${t}</text>`;
  });
  s += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}" stroke="var(--line-2)" stroke-dasharray="4 3"/>`;
  s += `<text x="${X(0.42)}" y="${Y(0.3)}" text-anchor="start" style="font-size:10px" transform="rotate(-45 ${X(0.42)} ${Y(0.3)})">perfect calibration</text>`;
  if (base != null) s += `<line x1="${L}" x2="${L + S}" y1="${Y(base)}" y2="${Y(base)}" stroke="var(--beat)" stroke-dasharray="2 3" opacity=".7"/><text x="${L + 4}" y="${Y(base) - 4}" style="font-size:10px;fill:var(--beat)">actual beat rate ${(base * 100).toFixed(0)}%</text>`;
  s += `<text x="${L + S / 2}" y="${H - 2}" text-anchor="middle" class="lbl">forecast probability (bins under ${minN} events hidden)</text>`;
  s += `<text x="10" y="${T + S / 2}" text-anchor="middle" class="lbl" transform="rotate(-90 10 ${T + S / 2})">share that beat</text>`;
  const maxN = Math.max(...series.flatMap((x) => x.bins.map((b) => b.n)));
  series.forEach((ser) => {
    const pts = ser.bins.filter((b) => b.n >= minN);
    s += `<polyline fill="none" stroke="${ser.color}" stroke-width="1.6" points="${pts.map((b) => `${X(b.mean_p)},${Y(b.obs)}`).join(" ")}"/>`;
    pts.forEach((b) => {
      const rr = 2.5 + 7 * Math.sqrt(b.n / maxN);
      s += `<circle cx="${X(b.mean_p)}" cy="${Y(b.obs)}" r="${rr}" fill="${ser.color}" fill-opacity=".85" stroke="var(--panel)"${tipAttr(`<b>${esc(ser.name)}</b><br>forecast ${b.lo.toFixed(1)}–${b.hi.toFixed(1)} (mean ${b.mean_p.toFixed(2)})<br>actually beat <span class=m>${(b.obs * 100).toFixed(0)}%</span> of <span class=m>${b.n}</span> events`)}/>`;
    });
  });
  return s + "</svg>";
}

// Histogram of forecasts (20 bins over 0..1); marks: [{v, label, color}]
export function histogram(counts, { color = "var(--accent)", height = 150, marks = [] } = {}) {
  const W = 560, H = height, L = 30, R = 10, T = 18, B = 22;
  const max = Math.max(...counts, 1), bw = (W - L - R) / counts.length;
  const X = (v) => L + v * (W - L - R);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  counts.forEach((c, i) => {
    const hh = (H - T - B) * (c / max);
    s += `<rect x="${L + i * bw + 1}" y="${H - B - hh}" width="${bw - 2}" height="${hh}" rx="2" fill="${color}"${tipAttr(`forecast ${(i / 20).toFixed(2)}–${((i + 1) / 20).toFixed(2)}: <span class=m>${c}</span> events`)}/>`;
  });
  [0, 0.25, 0.5, 0.75, 1].forEach((t) => (s += `<text x="${X(t)}" y="${H - 6}" text-anchor="middle">${t}</text>`));
  marks.forEach((m, i) => {
    s += `<line x1="${X(m.v)}" x2="${X(m.v)}" y1="${T - 4}" y2="${H - B}" stroke="${m.color}" stroke-width="1.5" stroke-dasharray="${m.dash || ""}"/>`;
    s += `<text x="${X(m.v) + (m.left ? -4 : 4)}" y="${T + 4 + i * 12}" text-anchor="${m.left ? "end" : "start"}" style="fill:${m.color};font-size:10.5px">${esc(m.label)}</text>`;
  });
  return s + "</svg>";
}

// 100% stacked horizontal bars. rows: [{label, parts: [{v, color, name}]}]
export function stacked(rows, { rowH = 28, labelW = 120 } = {}) {
  const W = 560, L = labelW, R = 8, H = rows.length * rowH + 4;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  rows.forEach((row, i) => {
    const total = row.parts.reduce((a, p) => a + p.v, 0) || 1;
    let x = L;
    const yy = 2 + i * rowH;
    s += `<text class="lbl" x="${L - 8}" y="${yy + rowH / 2 + 4}" text-anchor="end">${esc(row.label)}</text>`;
    row.parts.forEach((p) => {
      const w = ((W - L - R) * p.v) / total;
      if (w <= 0) return;
      s += `<rect x="${x}" y="${yy + 4}" width="${w}" height="${rowH - 8}" fill="${p.color}"${tipAttr(`<b>${esc(row.label)}</b> · ${esc(p.name)}<br><span class=m>${p.v}</span> (${((100 * p.v) / total).toFixed(1)}%)`)}/>`;
      if (w > 34) s += `<text x="${x + w / 2}" y="${yy + rowH / 2 + 4}" text-anchor="middle" style="fill:#fff;font-size:10.5px;font-family:var(--mono)">${((100 * p.v) / total).toFixed(0)}%</text>`;
      x += w;
    });
  });
  return s + "</svg>";
}

// Difference with 95% interval. items: [{label, diff, se, note}]
export function forest(items, { labelW = 170, fmt = (v) => v.toFixed(4) } = {}) {
  const W = 560, L = labelW, R = 70, rowH = 30, H = items.length * rowH + 26;
  const ext = Math.max(...items.map((i) => Math.abs(i.diff) + 2 * i.se)) * 1.15;
  const X = (v) => L + ((v + ext) / (2 * ext)) * (W - L - R);
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  s += `<line x1="${X(0)}" x2="${X(0)}" y1="4" y2="${H - 20}" stroke="var(--ink-2)"/>`;
  s += `<text x="${X(-ext / 2)}" y="${H - 4}" text-anchor="middle" style="font-size:10.5px">← first is better</text><text x="${X(ext / 2)}" y="${H - 4}" text-anchor="middle" style="font-size:10.5px">second is better →</text>`;
  items.forEach((it, i) => {
    const yy = 8 + i * rowH + rowH / 2, lo = it.diff - 1.96 * it.se, hi = it.diff + 1.96 * it.se;
    const sig = lo > 0 || hi < 0;
    const c = it.diff < 0 ? "var(--beat)" : "var(--miss)";
    s += `<text class="lbl" x="${L - 8}" y="${yy + 4}" text-anchor="end">${esc(it.label)}</text>`;
    s += `<line x1="${X(lo)}" x2="${X(hi)}" y1="${yy}" y2="${yy}" stroke="${c}" stroke-width="2"/>`;
    s += `<circle cx="${X(it.diff)}" cy="${yy}" r="5" fill="${sig ? c : "var(--panel)"}" stroke="${c}" stroke-width="2"${tipAttr(`<b>${esc(it.label)}</b><br>Brier difference <span class=m>${fmt(it.diff)}</span><br>95% interval <span class=m>${fmt(lo)} to ${fmt(hi)}</span><br>${sig ? "interval excludes 0" : "interval includes 0"}${it.note ? "<br>" + esc(it.note) : ""}`)}/>`;
    s += `<text class="val" x="${W - R + 8}" y="${yy + 4}">${it.diff > 0 ? "+" : ""}${fmt(it.diff)}</text>`;
  });
  return s + "</svg>";
}

// Line chart over categorical x. series: [{name, color, values: [v|null]}], xs: labels
export function lines(xs, series, { height = 220, yMin = 0, yMax = 1, fmt = (v) => v.toFixed(2), xTips = [], width = 560 } = {}) {
  const W = width, H = height, L = 36, R = 12, T = 12, B = 64;
  const X = (i) => L + (i + 0.5) * ((W - L - R) / xs.length), Y = (v) => T + (H - T - B) * (1 - (v - yMin) / (yMax - yMin));
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  ticks(yMax - yMin).forEach((t) => {
    const v = yMin + t;
    s += `<g class="grid"><line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/></g><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${fmt(v)}</text>`;
  });
  xs.forEach((x, i) => (s += `<text x="${X(i)}" y="${H - B + 12}" text-anchor="end" transform="rotate(-38 ${X(i)} ${H - B + 12})" class="lbl" style="font-size:10px"${tipAttr(xTips[i])}>${esc(x)}</text>`));
  series.forEach((ser) => {
    const pts = ser.values.map((v, i) => (v == null ? null : [X(i), Y(v)]));
    s += `<polyline fill="none" stroke="${ser.color}" stroke-width="1.8" points="${pts.filter(Boolean).map((p) => p.join(",")).join(" ")}"/>`;
    pts.forEach((p, i) => p && (s += `<circle cx="${p[0]}" cy="${p[1]}" r="3.5" fill="${ser.color}" stroke="var(--panel)"${tipAttr(`<b>${esc(xs[i])}</b><br>${esc(ser.name)}: <span class=m>${fmt(ser.values[i])}</span>${xTips[i] ? "<br>" + esc(xTips[i]) : ""}`)}/>`));
  });
  return s + "</svg>";
}

// Simple vertical bars with labels (counts). items: [{label, v, color, tip}]
export function vBars(items, { height = 160, fmt = (v) => v, color = "var(--accent)" } = {}) {
  const W = 560, H = height, L = 8, R = 8, T = 16, B = 20;
  const max = Math.max(...items.map((i) => i.v), 1), bw = (W - L - R) / items.length;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}">`;
  items.forEach((it, i) => {
    const hh = (H - T - B) * (it.v / max), x = L + i * bw;
    s += `<rect x="${x + bw * 0.15}" y="${H - B - hh}" width="${bw * 0.7}" height="${hh}" rx="2.5" fill="${it.color || color}"${tipAttr(it.tip)}/>`;
    s += `<text class="val" x="${x + bw / 2}" y="${H - B - hh - 4}" text-anchor="middle" style="font-size:10px">${fmt(it.v)}</text>`;
    s += `<text x="${x + bw / 2}" y="${H - 5}" text-anchor="middle">${esc(it.label)}</text>`;
  });
  return s + "</svg>";
}
