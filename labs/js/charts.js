// =====================================================================
//  Virtual Biology Labs — tiny SVG chart library (no dependencies)
//  lineChart: multi-series line/scatter, linear or log10 axes, shaded
//  bands, reference lines, hover tooltips. barChart: grouped bars.
//  Charts are responsive (viewBox) and use the site's CSS variables.
// =====================================================================

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
};

export const PALETTE = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#a855f7', '#84cc16', '#ec4899'];

function niceStep(range, target = 6) {
  const raw = range / target;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / mag;
  return (n < 1.5 ? 1 : n < 3 ? 2 : n < 7 ? 5 : 10) * mag;
}
function linTicks(min, max, target) {
  const st = niceStep(max - min || 1, target);
  const out = [];
  for (let v = Math.ceil(min / st) * st; v <= max + st * 1e-6; v += st) out.push(+v.toFixed(10));
  return out;
}
function logTicks(min, max) {
  const out = [];
  for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++) {
    const v = Math.pow(10, e);
    if (v >= min * 0.999 && v <= max * 1.001) out.push(v);
  }
  return out;
}
export function fmt(v, digits = 3) {
  if (v == null || !isFinite(v)) return '—';
  const a = Math.abs(v);
  if (a !== 0 && (a >= 1e5 || a < 1e-3)) {
    const e = Math.floor(Math.log10(a));
    const m = v / Math.pow(10, e);
    return `${m.toFixed(digits > 2 ? 2 : 1)}×10${sup(e)}`;
  }
  if (Number.isInteger(v)) return String(v);
  if (a >= 100) return v.toFixed(0);
  if (a >= 10) return v.toFixed(1);
  return (+v.toPrecision(digits)).toString();
}
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sup = (n) => String(n).split('').map((c) => SUP[c] || c).join('');

/** Least-squares line y = a + b x ; returns {a, b, r2} */
export function linreg(points) {
  const n = points.length;
  if (n < 2) return { a: 0, b: 0, r2: 0 };
  let sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0;
  for (const [x, y] of points) { sx += x; sy += y; sxx += x * x; sxy += x * y; syy += y * y; }
  const b = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  const a = (sy - b * sx) / n;
  const ssTot = syy - (sy * sy) / n;
  let ssRes = 0;
  for (const [x, y] of points) ssRes += (y - (a + b * x)) ** 2;
  return { a, b, r2: ssTot ? 1 - ssRes / ssTot : 1 };
}

/**
 * lineChart(el, opts)
 *  opts.series: [{ name, points:[[x,y],…], color, dashed, markers(bool), line(bool), width }]
 *  opts.x / opts.y: { label, min, max, log(bool), ticks(n) }
 *  opts.bands: [{ x0, x1, label, color }]   opts.hlines/vlines: [{ v, label, color }]
 *  opts.height (viewBox units, default 320)
 */
export function lineChart(el, opts) {
  el.classList.add('vl-chart');
  const api = { update(o) { Object.assign(opts, o); draw(); }, el };
  let tip = null;
  function draw() {
    el.innerHTML = '';
    const W = opts.width || 640, H = opts.height || 320;
    const m = { l: 62, r: 16, t: 14, b: 46, ...(opts.margin || {}) };
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': opts.title || 'chart' }, el);
    const all = opts.series.flatMap((se) => se.points || []);
    const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]).filter((v) => isFinite(v));
    const xo = opts.x || {}, yo = opts.y || {};
    let xmin = xo.min ?? (xs.length ? Math.min(...xs) : 0), xmax = xo.max ?? (xs.length ? Math.max(...xs) : 1);
    let ymin = yo.min ?? (ys.length ? Math.min(...ys) : 0), ymax = yo.max ?? (ys.length ? Math.max(...ys) : 1);
    if (yo.log) { ymin = Math.max(ymin, yo.floor || 1e-9); if (ymax <= ymin) ymax = ymin * 10; }
    if (xmax === xmin) xmax = xmin + 1;
    if (ymax === ymin) ymax = ymin + (yo.log ? ymin * 9 : 1);
    if (!yo.log && yo.min == null && ymin > 0 && ymin < ymax * 0.35) ymin = 0;
    if (!yo.log && yo.max == null) ymax = ymax + (ymax - ymin) * 0.06;
    const px = (x) => m.l + ((x - xmin) / (xmax - xmin)) * (W - m.l - m.r);
    const py = yo.log
      ? (y) => H - m.b - ((Math.log10(Math.max(y, ymin)) - Math.log10(ymin)) / (Math.log10(ymax) - Math.log10(ymin))) * (H - m.t - m.b)
      : (y) => H - m.b - ((y - ymin) / (ymax - ymin)) * (H - m.t - m.b);
    api.px = px; api.py = py; api.dims = { W, H, m, xmin, xmax, ymin, ymax };

    for (const b of opts.bands || []) {
      const x0 = px(Math.max(b.x0, xmin)), x1 = px(Math.min(b.x1, xmax));
      if (x1 <= x0) continue;
      s('rect', { x: x0, y: m.t, width: x1 - x0, height: H - m.t - m.b, fill: b.color || '#6366f1', opacity: b.opacity ?? 0.1 }, svg);
      if (b.label) { const t = s('text', { x: (x0 + x1) / 2, y: m.t + 13, 'text-anchor': 'middle', class: 'tick', style: 'font-weight:800' }, svg); t.textContent = b.label; }
    }
    const yt = yo.log ? logTicks(ymin, ymax) : linTicks(ymin, ymax, yo.ticks || 6);
    for (const v of yt) {
      const y = py(v);
      s('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, class: 'grid' }, svg);
      const t = s('text', { x: m.l - 8, y: y + 4, 'text-anchor': 'end', class: 'tick' }, svg);
      t.textContent = yo.fmt ? yo.fmt(v) : fmt(v);
    }
    const xt = linTicks(xmin, xmax, xo.ticks || 8);
    for (const v of xt) {
      const x = px(v);
      s('line', { x1: x, x2: x, y1: H - m.b, y2: H - m.b + 5, class: 'ax' }, svg);
      const t = s('text', { x, y: H - m.b + 18, 'text-anchor': 'middle', class: 'tick' }, svg);
      t.textContent = xo.fmt ? xo.fmt(v) : fmt(v);
    }
    s('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'ax' }, svg);
    s('line', { x1: m.l, x2: m.l, y1: m.t, y2: H - m.b, class: 'ax' }, svg);
    if (xo.label) { const t = s('text', { x: (m.l + W - m.r) / 2, y: H - 8, 'text-anchor': 'middle', class: 'axlbl' }, svg); t.textContent = xo.label; }
    if (yo.label) { const t = s('text', { x: 14, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', class: 'axlbl', transform: `rotate(-90 14 ${(m.t + H - m.b) / 2})` }, svg); t.textContent = yo.label; }
    for (const h of opts.hlines || []) {
      if (h.v < ymin || h.v > ymax) continue;
      s('line', { x1: m.l, x2: W - m.r, y1: py(h.v), y2: py(h.v), stroke: h.color || '#f59e0b', 'stroke-dasharray': '5 4', 'stroke-width': 1.4 }, svg);
      if (h.label) { const t = s('text', { x: W - m.r - 4, y: py(h.v) - 5, 'text-anchor': 'end', class: 'tick', fill: h.color || '#f59e0b' }, svg); t.textContent = h.label; }
    }
    for (const v of opts.vlines || []) {
      if (v.v < xmin || v.v > xmax) continue;
      s('line', { x1: px(v.v), x2: px(v.v), y1: m.t, y2: H - m.b, stroke: v.color || '#f59e0b', 'stroke-dasharray': '5 4', 'stroke-width': 1.4 }, svg);
      if (v.label) { const t = s('text', { x: px(v.v) + 4, y: m.t + 12, class: 'tick', fill: v.color || '#f59e0b' }, svg); t.textContent = v.label; }
    }
    const hits = [];
    opts.series.forEach((se, i) => {
      const col = se.color || PALETTE[i % PALETTE.length];
      const pts = (se.points || []).filter((p) => isFinite(p[1]) && (!yo.log || p[1] > 0)).slice().sort((a, b) => a[0] - b[0]);
      if (se.line !== false && pts.length > 1) {
        const d = pts.map((p, k) => `${k ? 'L' : 'M'}${px(p[0]).toFixed(1)},${py(p[1]).toFixed(1)}`).join('');
        s('path', { d, fill: 'none', stroke: col, 'stroke-width': se.width || 2.2, 'stroke-dasharray': se.dashed ? '6 5' : null, 'stroke-linejoin': 'round', opacity: se.opacity ?? 1 }, svg);
      }
      if (se.markers !== false) {
        for (const p of pts) {
          s('circle', { cx: px(p[0]), cy: py(p[1]), r: se.r || 3.6, fill: se.hollow ? 'var(--card-bg)' : col, stroke: col, 'stroke-width': 1.6 }, svg);
          hits.push({ x: px(p[0]), y: py(p[1]), p, se, col });
        }
      }
    });
    if (opts.legend !== false && opts.series.length > 1) {
      const lg = document.createElement('div');
      lg.className = 'vl-legend';
      lg.style.marginTop = '.3rem';
      opts.series.forEach((se, i) => {
        if (se.legend === false) return;
        const sp = document.createElement('span');
        sp.innerHTML = `<i style="background:${se.color || PALETTE[i % PALETTE.length]}"></i>`;
        sp.append(se.name || `Series ${i + 1}`);
        lg.appendChild(sp);
      });
      el.appendChild(lg);
    }
    // Hover tooltip (nearest marker)
    tip = document.createElement('div');
    tip.className = 'tip'; tip.hidden = true; el.appendChild(tip);
    const ov = s('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }, svg);
    const move = (ev) => {
      if (!hits.length) return;
      const r = svg.getBoundingClientRect();
      const sx = ((ev.clientX - r.left) / r.width) * W, sy = ((ev.clientY - r.top) / r.height) * H;
      let best = null, bd = 1e9;
      for (const h of hits) { const d = (h.x - sx) ** 2 + (h.y - sy) ** 2; if (d < bd) { bd = d; best = h; } }
      if (!best || bd > 1600) { tip.hidden = true; return; }
      tip.hidden = false;
      tip.style.left = `${(best.x / W) * 100}%`; tip.style.top = `${(best.y / H) * 100}%`;
      const xl = xo.short || 'x', yl = yo.short || 'y';
      tip.textContent = `${best.se.name ? best.se.name + ' · ' : ''}${xl} ${fmt(best.p[0])} · ${yl} ${fmt(best.p[1])}`;
    };
    ov.addEventListener('pointermove', move);
    ov.addEventListener('pointerleave', () => { tip.hidden = true; });
    if (opts.onClick) ov.addEventListener('click', (ev) => {
      const r = svg.getBoundingClientRect();
      const sx = ((ev.clientX - r.left) / r.width) * W;
      const x = xmin + ((sx - m.l) / (W - m.l - m.r)) * (xmax - xmin);
      opts.onClick(x, ev);
    });
  }
  draw();
  return api;
}

/** barChart(el, { categories:[…], series:[{name, values:[…], color, err:[…]}], y:{label,min,max}, height }) */
export function barChart(el, opts) {
  el.classList.add('vl-chart');
  const api = { update(o) { Object.assign(opts, o); draw(); } };
  function draw() {
    el.innerHTML = '';
    const W = opts.width || 640, H = opts.height || 300, m = { l: 62, r: 14, t: 14, b: 58 };
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': opts.title || 'bar chart' }, el);
    const vals = opts.series.flatMap((se) => se.values.map((v, i) => v + ((se.err && se.err[i]) || 0)));
    const ymax = opts.y?.max ?? Math.max(1e-9, ...vals) * 1.12, ymin = opts.y?.min ?? 0;
    const py = (y) => H - m.b - ((y - ymin) / (ymax - ymin)) * (H - m.t - m.b);
    for (const v of linTicks(ymin, ymax, 5)) {
      s('line', { x1: m.l, x2: W - m.r, y1: py(v), y2: py(v), class: 'grid' }, svg);
      const t = s('text', { x: m.l - 8, y: py(v) + 4, 'text-anchor': 'end', class: 'tick' }, svg); t.textContent = fmt(v);
    }
    const nC = opts.categories.length, nS = opts.series.length, gw = (W - m.l - m.r) / nC, bw = Math.min(46, (gw * 0.72) / nS);
    opts.categories.forEach((c, ci) => {
      const gx = m.l + gw * ci + gw / 2;
      opts.series.forEach((se, si) => {
        const v = se.values[ci]; if (v == null) return;
        const x = gx - (bw * nS) / 2 + bw * si, col = se.color || PALETTE[si % PALETTE.length];
        s('rect', { x: x + 2, y: py(Math.max(v, ymin)), width: bw - 4, height: Math.max(0, py(ymin) - py(Math.max(v, ymin))), rx: 3, fill: col }, svg);
        const e = se.err && se.err[ci];
        if (e) {
          const cx = x + bw / 2;
          s('line', { x1: cx, x2: cx, y1: py(v - e), y2: py(v + e), stroke: 'var(--text)', 'stroke-width': 1.3 }, svg);
          s('line', { x1: cx - 5, x2: cx + 5, y1: py(v + e), y2: py(v + e), stroke: 'var(--text)', 'stroke-width': 1.3 }, svg);
          s('line', { x1: cx - 5, x2: cx + 5, y1: py(v - e), y2: py(v - e), stroke: 'var(--text)', 'stroke-width': 1.3 }, svg);
        }
        const tv = s('text', { x: x + bw / 2, y: py(v + (e || 0)) - 5, 'text-anchor': 'middle', class: 'tick' }, svg); tv.textContent = fmt(v);
      });
      const t = s('text', { x: gx, y: H - m.b + 18, 'text-anchor': 'middle', class: 'tick' }, svg); t.textContent = c;
    });
    s('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, class: 'ax' }, svg);
    s('line', { x1: m.l, x2: m.l, y1: m.t, y2: H - m.b, class: 'ax' }, svg);
    if (opts.y?.label) { const t = s('text', { x: 14, y: (m.t + H - m.b) / 2, 'text-anchor': 'middle', class: 'axlbl', transform: `rotate(-90 14 ${(m.t + H - m.b) / 2})` }, svg); t.textContent = opts.y.label; }
    if (opts.xLabel) { const t = s('text', { x: (m.l + W - m.r) / 2, y: H - 10, 'text-anchor': 'middle', class: 'axlbl' }, svg); t.textContent = opts.xLabel; }
    if (nS > 1) {
      const lg = document.createElement('div'); lg.className = 'vl-legend';
      opts.series.forEach((se, i) => { const sp = document.createElement('span'); sp.innerHTML = `<i style="background:${se.color || PALETTE[i % PALETTE.length]}"></i>`; sp.append(se.name); lg.appendChild(sp); });
      el.appendChild(lg);
    }
  }
  draw();
  return api;
}
