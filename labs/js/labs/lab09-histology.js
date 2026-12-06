// =====================================================================
//  LAB 09 — Histology: identifying animal tissues in H&E sections
//  Specimen model (educational simulation):
//   • Each slide is painted procedurally at true scale (µm) from published
//     dimensions: stratified squamous epithelium of oesophagus (≈ 300 µm thick,
//     basal cells ≈ 8 µm), intestinal villi (≈ 0.5–1 mm tall, columnar cells
//     ≈ 25–30 µm), hyaline cartilage (lacunae 15–25 µm), compact bone
//     (osteons 150–300 µm across, canals 20–50 µm), skeletal muscle fibres
//     (50–80 µm wide, sarcomere ≈ 2.5 µm), cardiomyocytes (≈ 15–20 µm wide),
//     smooth-muscle cells (≈ 5–8 µm wide) and spinal motor neurons
//     (soma 50–70 µm, nucleolus ≈ 3–5 µm).
//   • H&E colours: haematoxylin (basic, with mordant) → nuclei, rough ER,
//     cartilage matrix blue-purple; eosin (acidic) → cytoplasm, collagen pink.
//   • Every painted structure is also stored geometrically, so a click can be
//     checked against what is really under the pointer.
//   • Microscope: FN 18 mm → FOV = 18000/objective µm; parfocal objectives;
//     depth of field 4× ≈ 50 µm, 10× ≈ 8 µm, 40× ≈ 1.2 µm.
// =====================================================================

const W = 2400, H = 1650, K = 1; // specimen size (µm) and base raster scale (px/µm; 40× needs ≈ 1)
const AF = (W * H) / (1600 * 1100); // density factor for painters
const FN = 18000;
const DOF = { 4: 50, 10: 8, 40: 1.2 };
const VIEW = 440;

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const inEll = (x, y, e, tol = 0) => { const c = Math.cos(-e.rot || 0), s = Math.sin(-e.rot || 0); const dx = x - e.x, dy = y - e.y; const u = dx * c - dy * s, v = dx * s + dy * c; return (u * u) / ((e.rx + tol) ** 2) + (v * v) / ((e.ry + tol) ** 2) <= 1; };
const ell = (g, e, fill, stroke, lw) => { g.beginPath(); g.ellipse(e.x, e.y, e.rx, e.ry, e.rot || 0, 0, 6.2832); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw || 1; g.stroke(); } };
function stipple(g, R, n, x0, y0, w, h, col, rmax = 1.2, test) { g.fillStyle = col; for (let i = 0; i < n; i++) { const x = x0 + R() * w, y = y0 + R() * h; if (test && !test(x, y)) continue; const r = 0.3 + R() * rmax; if (rmax <= 1) { g.fillRect(x - r, y - r, r * 2, r * 2); continue; } g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); } }

export const TISSUES = {
  strat_sq_nk: 'Stratified squamous epithelium (non-keratinised)',
  strat_sq_k: 'Stratified squamous epithelium (keratinised)',
  simple_col: 'Simple columnar epithelium with goblet cells',
  pseudo: 'Pseudostratified ciliated columnar epithelium',
  hyaline: 'Hyaline cartilage',
  elastic: 'Elastic cartilage',
  compact_bone: 'Compact bone',
  dense_reg: 'Dense regular connective tissue',
  skel: 'Skeletal muscle',
  card: 'Cardiac muscle',
  smooth: 'Smooth muscle',
  nervous: 'Nervous tissue (neurons and glia)',
};
export const LABELS = {
  lumen: 'Lumen', basal: 'Basal layer (stratum basale)', spinous: 'Intermediate (spinous) layer', squamous: 'Flattened surface cells', lamina: 'Lamina propria (connective tissue)',
  goblet: 'Goblet cell', brush: 'Brush border (microvilli)', colnuc: 'Columnar-cell nucleus',
  chondrocyte: 'Chondrocyte', lacuna: 'Lacuna', matrix: 'Cartilage matrix', perichondrium: 'Perichondrium',
  canal: 'Central (Haversian) canal', olacuna: 'Osteocyte lacuna', lamellae: 'Concentric lamellae', interstitial: 'Interstitial lamellae', cement: 'Cement line',
  pnucleus: 'Peripheral nucleus', striations: 'Cross-striated fibre (sarcomeres)', endomysium: 'Endomysium',
  disc: 'Intercalated disc', cnucleus: 'Central nucleus', cfiber: 'Branching cardiomyocyte', ctissue: 'Interstitial connective tissue',
  snucleus: 'Central spindle-shaped nucleus', scyto: 'Smooth-muscle cytoplasm',
  nucleolus: 'Nucleolus', nucleus: 'Neuron nucleus', nissl: 'Nissl substance (rough ER)', glia: 'Glial-cell nucleus', neuropil: 'Neuropil', dendrite: 'Dendrite', glass: 'Empty glass (no tissue)',
};

/** Ragged outline of a cut section, inset from the specimen rectangle; returns polygon + point test. */
function sectionEdge(R) {
  const pts = [], inset = 14, amp = 9;
  const ph = [R() * 6, R() * 6, R() * 6];
  const n = (t) => amp * (0.55 * Math.sin(t / 37 + ph[0]) + 0.3 * Math.sin(t / 13 + ph[1]) + 0.15 * Math.sin(t / 5 + ph[2]));
  for (let x = inset; x <= W - inset; x += 6) pts.push([x, inset + n(x)]);
  for (let y = inset; y <= H - inset; y += 6) pts.push([W - inset + n(y + 900), y]);
  for (let x = W - inset; x >= inset; x -= 6) pts.push([x, H - inset + n(x + 1800)]);
  for (let y = H - inset; y >= inset; y -= 6) pts.push([inset + n(y + 2700), y]);
  const inside = (x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (((yi > y) !== (yj > y)) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  return { pts, inside };
}

/* ---------------- tissue painters (draw in µm; return a classifier) ---------------- */
const P = {};
P.esoph = (g, R) => {
  const ys = (x) => 170 + 8 * Math.sin(x / 90);
  const yb = (x) => 470 + 35 * Math.sin(x / 140) + 15 * Math.sin(x / 47 + 1);
  g.fillStyle = '#f0b9c7'; g.fillRect(0, 0, W, H);
  // lamina propria: wavy collagen, fibroblasts, capillaries
  g.strokeStyle = 'rgba(214,120,150,.55)'; g.lineWidth = 1.4;
  for (let i = 0; i < 260 * AF; i++) { const x = R() * W, y = 470 + R() * (H - 460); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 20, y - 10 + R() * 20, x + 40, y + R() * 20 - 10, x + 60, y + R() * 16 - 8); g.stroke(); }
  for (let i = 0; i < 260 * AF; i++) { const x = R() * W, y = 480 + R() * (H - 480); if (y < yb(x) + 6) continue; ell(g, { x, y, rx: 5 + R() * 3, ry: 1.6, rot: R() * 3.14 }, '#4d2a6e'); }
  for (let i = 0; i < 14 * AF; i++) { const x = R() * W, y = 560 + R() * (H - 600); ell(g, { x, y, rx: 9, ry: 7 }, '#fbe8ee', '#c46b88', 1.2); for (let k = 0; k < 3; k++) ell(g, { x: x - 3 + R() * 6, y: y - 2 + R() * 4, rx: 2.8, ry: 2.4 }, '#d23b5c'); }
  // epithelium
  g.beginPath(); g.moveTo(0, ys(0)); for (let x = 0; x <= W; x += 8) g.lineTo(x, ys(x)); for (let x = W; x >= 0; x -= 8) g.lineTo(x, yb(x)); g.closePath(); g.fillStyle = '#f5cdd8'; g.fill();
  g.fillStyle = '#fbfafc'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); for (let x = W; x >= 0; x -= 8) g.lineTo(x, ys(x)); g.closePath(); g.fill();
  const rows = 22;
  for (let j = 0; j < rows; j++) {
    const f = j / (rows - 1);
    const sp = j === 0 ? 7.5 : j < 3 ? 10 : f < 0.75 ? 13 + f * 4 : 16;
    for (let x = R() * sp; x < W; x += sp * (0.85 + R() * 0.3)) {
      const y = yb(x) - (yb(x) - ys(x)) * (j === 0 ? 0.015 : f * 0.97) + (R() - 0.5) * 3;
      if (j === 0) ell(g, { x, y: y - 3, rx: 3.2, ry: 4, rot: 0 }, '#3e1f60');
      else if (f < 0.75) { ell(g, { x, y, rx: sp * 0.48, ry: sp * 0.42 }, null, 'rgba(190,110,140,.45)', 0.8); ell(g, { x, y, rx: 3.8 + f, ry: 3.4 + f * 0.5 }, f < 0.2 ? '#4a2870' : '#6a4791'); }
      else { ell(g, { x, y, rx: 8, ry: 2.2, rot: (R() - 0.5) * 0.15 }, null, 'rgba(190,110,140,.5)', 0.8); ell(g, { x, y, rx: 4.6, ry: 1.3 }, '#5a3b80'); }
    }
  }
  stipple(g, R, 4000 * W / 1600, 0, 160, W, 360, 'rgba(170,80,120,.18)', 0.8, (x, y) => y > ys(x) && y < yb(x));
  return (x, y) => y < ys(x) ? 'lumen' : y > yb(x) ? 'lamina' : y > yb(x) - 16 ? 'basal' : y < ys(x) + 55 ? 'squamous' : 'spinous';
};

P.intest = (g, R) => {
  g.fillStyle = '#fbfafc'; g.fillRect(0, 0, W, H);
  const vil = Array.from({ length: Math.floor((W - 80) / 375) }, (_, i) => 230 + i * 375).map((cx) => ({ cx: cx + (R() - 0.5) * 40, tip: 180 + R() * 120, hw: 105 + R() * 20 }));
  const sd = (v, x, y) => { const cy = v.tip + v.hw; return y >= cy ? v.hw - Math.abs(x - v.cx) : v.hw - Math.hypot(x - v.cx, y - cy); };
  const goblets = [];
  vil.forEach((v) => {
    const cy = v.tip + v.hw;
    const path = () => { g.beginPath(); g.moveTo(v.cx - v.hw, H + 10); g.lineTo(v.cx - v.hw, cy); g.arc(v.cx, cy, v.hw, Math.PI, 0); g.lineTo(v.cx + v.hw, H + 10); g.closePath(); };
    path(); g.fillStyle = '#f2c4d1'; g.fill();
    // lamina propria core
    g.save(); path(); g.clip();
    g.fillStyle = '#e6a4b9'; g.beginPath(); g.moveTo(v.cx - v.hw + 30, H + 10); g.lineTo(v.cx - v.hw + 30, cy); g.arc(v.cx, cy, v.hw - 30, Math.PI, 0); g.lineTo(v.cx + v.hw - 30, H + 10); g.closePath(); g.fill();
    stipple(g, R, 900, v.cx - v.hw, v.tip, v.hw * 2, H - v.tip, '#4f2c72', 2.2, (x, y) => sd(v, x, y) > 34);
    g.strokeStyle = '#d23b5c'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(v.cx - 8, H); g.lineTo(v.cx - 8, cy + 10); g.stroke();
    g.restore();
    // epithelial cells along the perimeter
    const per = [];
    for (let y = H; y > cy; y -= 6.2) { per.push([v.cx - v.hw, y, -1, 0]); }
    for (let a = Math.PI; a <= 2 * Math.PI + 1e-6; a += 6.2 / v.hw) per.push([v.cx + Math.cos(a) * v.hw, cy + Math.sin(a) * v.hw, Math.cos(a), Math.sin(a)]);
    for (let y = cy; y < H; y += 6.2) per.push([v.cx + v.hw, y, 1, 0]);
    per.forEach(([px, py, nx, ny], i) => {
      const gob = R() < 0.16 && i % 2 === 0;
      if (gob) { const e = { x: px - nx * 9, y: py - ny * 9, rx: 7.5, ry: 4.6, rot: Math.atan2(ny, nx) }; goblets.push(e); ell(g, e, '#f6f1f7', 'rgba(150,120,180,.55)', 0.8); stipple(g, R, 10, e.x - 6, e.y - 6, 12, 12, 'rgba(140,130,190,.35)', 0.8); ell(g, { x: px - nx * 24, y: py - ny * 24, rx: 3.2, ry: 1.6, rot: Math.atan2(ny, nx) }, '#3d1f5c'); }
      else ell(g, { x: px - nx * 20, y: py - ny * 20, rx: 6, ry: 1.9, rot: Math.atan2(ny, nx) }, '#4a2870');
    });
    // brush border
    g.strokeStyle = '#c9638a'; g.lineWidth = 2.2; path(); g.stroke();
  });
  // mucosa base: lamina propria with intestinal crypts (crypts of Lieberkühn) between the villus roots
  const BASE = H - 330;
  g.fillStyle = '#e8aabd'; g.fillRect(0, BASE, W, H - BASE);
  stipple(g, R, 2600 * W / 1600, 0, BASE, W, H - BASE, '#4f2c72', 2.0);
  for (let x = 40 + R() * 30; x < W - 30; x += 70 + R() * 25) {
    const cy = BASE + 60 + R() * (H - BASE - 140), c = { x, y: cy, rx: 26, ry: 30 + R() * 10 };
    ell(g, c, '#f2c4d1'); ell(g, { ...c, rx: 6, ry: c.ry - 18 }, '#fbfafc');
    for (let a = 0; a < 6.28; a += 0.42) ell(g, { x: x + Math.cos(a) * 17, y: cy + Math.sin(a) * (c.ry - 9), rx: 4.5, ry: 1.8, rot: a }, '#4a2870');
  }
  return (x, y) => {
    if (y > BASE) return 'lamina';
    for (const e of goblets) if (inEll(x, y, e, 1.5)) return 'goblet';
    for (const v of vil) { const d = sd(v, x, y); if (d >= -2) { if (d < 3) return 'brush'; if (d < 30) return d > 13 && d < 27 ? 'colnuc' : 'colnuc'; return 'lamina'; } }
    return 'lumen';
  };
};

P.cart = (g, R) => {
  g.fillStyle = '#cdb6dc'; g.fillRect(0, 0, W, H);
  stipple(g, R, 9000 * AF, 0, 0, W, H, 'rgba(120,80,160,.10)', 1.6);
  // perichondrium
  g.fillStyle = '#eeb0c3'; g.fillRect(0, 0, W, 150);
  g.fillStyle = 'rgba(230,160,190,.6)'; g.fillRect(0, 150, W, 40);
  for (let i = 0; i < 420 * W / 1600; i++) ell(g, { x: R() * W, y: 10 + R() * 170, rx: 7 + R() * 3, ry: 1.5, rot: (R() - 0.5) * 0.15 }, '#4a2870');
  g.strokeStyle = 'rgba(200,110,150,.6)'; g.lineWidth = 1; for (let i = 0; i < 120; i++) { const y = R() * 150; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + (R() - 0.5) * 8); g.stroke(); }
  const cells = [];
  for (let k = 0; k < 320 * AF; k++) {
    const gx = 30 + R() * (W - 60), gy = 230 + R() * (H - 260);
    if (cells.some((c) => Math.hypot(c.x - gx, c.y - gy) < 46)) continue;
    const n = 1 + Math.floor(R() * 4), a0 = R() * 3.14;
    ell(g, { x: gx, y: gy, rx: 26 + n * 4, ry: 22 + n * 3, rot: a0 }, 'rgba(110,70,160,.22)');
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * 6.28, d = n > 1 ? 11 : 0;
      const lac = { x: gx + Math.cos(a) * d, y: gy + Math.sin(a) * d, rx: 9 + R() * 3, ry: 7 + R() * 2, rot: a };
      const cell = { x: lac.x, y: lac.y, rx: lac.rx * 0.62, ry: lac.ry * 0.62, rot: a };
      ell(g, lac, '#f7f0f8'); ell(g, cell, '#c98bb2'); ell(g, { x: cell.x, y: cell.y, rx: 2.8, ry: 2.6 }, '#3e1f60');
      cells.push({ x: gx, y: gy, lac, cell });
    }
  }
  return (x, y) => {
    for (const c of cells) { if (inEll(x, y, c.cell, 0.8)) return 'chondrocyte'; if (inEll(x, y, c.lac, 0.8)) return 'lacuna'; }
    return y < 175 ? 'perichondrium' : 'matrix';
  };
};

P.bone = (g, R, info) => {
  g.fillStyle = '#e8b3c2'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(190,110,140,.45)'; g.lineWidth = 1;
  for (let i = 0; i < 160; i++) { const y = R() * H; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 40) g.lineTo(x, y + Math.sin(x / 120 + i) * 10); g.stroke(); }
  const ost = [];
  for (let k = 0; k < 400 * AF && ost.length < 16 * AF; k++) {
    const r = 85 + R() * 60, x = r + R() * (W - 2 * r), y = r + R() * (H - 2 * r);
    if (ost.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + r + 8)) continue;
    ost.push({ x, y, r, rc: 18 + R() * 10, lac: [] });
  }
  ost.forEach((o) => {
    g.beginPath(); g.arc(o.x, o.y, o.r, 0, 6.2832); g.fillStyle = '#eebccb'; g.fill();
    for (let rr = o.rc + 5; rr < o.r - 2; rr += 6.5) { g.beginPath(); g.arc(o.x, o.y, rr, 0, 6.2832); g.strokeStyle = ((rr / 6.5) | 0) % 2 ? 'rgba(200,120,150,.65)' : 'rgba(240,200,215,.8)'; g.lineWidth = 2.2; g.stroke(); }
    g.beginPath(); g.arc(o.x, o.y, o.r, 0, 6.2832); g.strokeStyle = '#9b4a74'; g.lineWidth = 2; g.stroke();
    for (let rr = o.rc + 14; rr < o.r - 6; rr += 13) {
      const n = Math.floor((6.28 * rr) / 26);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.28 + R() * 0.3, e = { x: o.x + Math.cos(a) * rr, y: o.y + Math.sin(a) * rr, rx: 5, ry: 2, rot: a + Math.PI / 2 };
        g.strokeStyle = 'rgba(80,40,90,.45)'; g.lineWidth = 0.5; for (let c = 0; c < 4; c++) { const b = a + (R() - 0.5) * 0.6; g.beginPath(); g.moveTo(e.x, e.y); g.lineTo(e.x + Math.cos(b) * 9 * (R() < 0.5 ? 1 : -1), e.y + Math.sin(b) * 9 * (R() < 0.5 ? 1 : -1)); g.stroke(); }
        ell(g, e, '#4b2a5f'); o.lac.push(e);
      }
    }
    g.beginPath(); g.arc(o.x, o.y, o.rc, 0, 6.2832); g.fillStyle = '#fbf7f9'; g.fill(); g.strokeStyle = '#b06a8c'; g.lineWidth = 1.5; g.stroke();
    ell(g, { x: o.x + 3, y: o.y - 2, rx: 4, ry: 3 }, '#d23b5c');
  });
  info.osteons = ost.map((o) => ({ x: o.x, y: o.y, r: o.r }));
  return (x, y) => {
    for (const o of ost) {
      const d = Math.hypot(x - o.x, y - o.y);
      if (d <= o.r + 3) { if (d < o.rc + 1) return 'canal'; for (const e of o.lac) if (inEll(x, y, e, 2)) return 'olacuna'; if (Math.abs(d - o.r) < 3) return 'cement'; return 'lamellae'; }
    }
    return 'interstitial';
  };
};

P.skel = (g, R) => {
  g.fillStyle = '#fbf3f6'; g.fillRect(0, 0, W, H);
  const fib = []; let y = -10;
  while (y < H + 20) { const w = 52 + R() * 26; fib.push({ y0: y, y1: y + w, ph: R() * 6 }); y += w + 3 + R() * 3; }
  const nuc = [];
  fib.forEach((f) => {
    const wav = (x) => Math.sin(x / 260 + f.ph) * 4;
    g.save(); g.beginPath(); g.moveTo(0, f.y0 + wav(0)); for (let x = 0; x <= W; x += 20) g.lineTo(x, f.y0 + wav(x)); for (let x = W; x >= 0; x -= 20) g.lineTo(x, f.y1 + wav(x)); g.closePath();
    g.fillStyle = '#e597ad'; g.fill(); g.clip();
    g.fillStyle = 'rgba(150,50,95,.42)'; for (let x = R() * 2.5; x < W; x += 2.5) g.fillRect(x, f.y0 - 10, 1.25, f.y1 - f.y0 + 20);
    g.restore();
    for (let x = R() * 40; x < W; x += 28 + R() * 40) { const top = R() < 0.5; const e = { x, y: (top ? f.y0 + 2.4 : f.y1 - 2.4) + wav(x), rx: 7 + R() * 2, ry: 1.9, rot: 0.02 }; ell(g, e, '#3e1f60'); nuc.push(e); }
    f.wav = wav;
  });
  return (x, yy) => {
    for (const e of nuc) if (inEll(x, yy, e, 1.6)) return 'pnucleus';
    for (const f of fib) if (yy >= f.y0 + f.wav(x) && yy <= f.y1 + f.wav(x)) return 'striations';
    return 'endomysium';
  };
};

P.card = (g, R) => {
  g.fillStyle = '#f7e9ef'; g.fillRect(0, 0, W, H);
  stipple(g, R, 900, 0, 0, W, H, '#5a3480', 1.4);
  const fib = []; let y = 0;
  while (y < H) { const w = 16 + R() * 6; fib.push({ y0: y, y1: y + w }); y += w + 6 + R() * 6; }
  const nuc = [], discs = [], br = [];
  const bandPath = (f) => { g.beginPath(); g.rect(-5, f.y0, W + 10, f.y1 - f.y0); };
  fib.forEach((f, i) => { bandPath(f); g.fillStyle = '#e29aaf'; g.fill(); if (i < fib.length - 1) for (let x = 60 + R() * 200; x < W; x += 180 + R() * 260) { const nb = fib[i + 1]; const q = [[x, f.y1 - 2], [x + 18, f.y1 - 2], [x + 46, nb.y0 + 2], [x + 28, nb.y0 + 2]]; br.push(q); g.beginPath(); q.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.fill(); } });
  fib.forEach((f) => {
    g.save(); bandPath(f); g.clip(); g.fillStyle = 'rgba(160,60,100,.22)'; for (let x = 0; x < W; x += 2.5) g.fillRect(x, f.y0, 1.1, f.y1 - f.y0); g.restore();
    for (let x = 30 + R() * 60; x < W; x += 80 + R() * 70) { const e = { x, y: (f.y0 + f.y1) / 2, rx: 6.5, ry: 3.2 }; ell(g, { ...e, rx: 10, ry: 4.2 }, 'rgba(250,230,238,.9)'); ell(g, e, '#4a2870'); nuc.push(e); }
    for (let x = 70 + R() * 80; x < W; x += 85 + R() * 60) { if (nuc.some((n) => Math.abs(n.x - x) < 16 && Math.abs(n.y - (f.y0 + f.y1) / 2) < 6)) continue; const mid = (f.y0 + f.y1) / 2, st = (R() - 0.5) * 6; const d = [[x, f.y0], [x, mid], [x + st, mid], [x + st, f.y1]]; discs.push(d); g.strokeStyle = '#6a2a55'; g.lineWidth = 1.7; g.beginPath(); d.forEach(([a, b], k) => (k ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke(); }
  });
  const inPoly = (x, yy, q) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const [xi, yi] = q[i], [xj, yj] = q[j]; if (((yi > yy) !== (yj > yy)) && x < ((xj - xi) * (yy - yi)) / (yj - yi) + xi) c = !c; } return c; };
  return (x, yy) => {
    for (const e of nuc) if (inEll(x, yy, e, 1.5)) return 'cnucleus';
    for (const d of discs) { const xs = Math.min(d[0][0], d[3][0]) - 3, xe = Math.max(d[0][0], d[3][0]) + 3; if (x >= xs && x <= xe && yy >= d[0][1] - 1 && yy <= d[3][1] + 1) return 'disc'; }
    for (const f of fib) if (yy >= f.y0 && yy <= f.y1) return 'cfiber';
    for (const q of br) if (inPoly(x, yy, q)) return 'cfiber';
    return 'ctissue';
  };
};

P.smooth = (g, R) => {
  g.fillStyle = '#f5dde6'; g.fillRect(0, 0, W, H);
  const nuc = [];
  for (let i = 0; i < 2600 * AF; i++) {
    const x = R() * W, y = R() * H, L = 70 + R() * 60, w = 4 + R() * 3.5, a = (R() - 0.5) * 0.12;
    g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-L / 2, 0); g.quadraticCurveTo(0, -w, L / 2, 0); g.quadraticCurveTo(0, w, -L / 2, 0); g.fillStyle = R() < 0.5 ? '#e7a2b6' : '#eaaabd'; g.fill(); g.strokeStyle = 'rgba(200,120,150,.3)'; g.lineWidth = 0.5; g.stroke(); g.restore();
  }
  for (let i = 0; i < 520 * AF; i++) { const e = { x: R() * W, y: R() * H, rx: 8 + R() * 3, ry: 1.5, rot: (R() - 0.5) * 0.12 }; ell(g, e, '#4a2870'); nuc.push(e); }
  return (x, y) => { for (const e of nuc) if (inEll(x, y, e, 1.6)) return 'snucleus'; return 'scyto'; };
};

P.neuron = (g, R) => {
  g.fillStyle = '#e9c3d1'; g.fillRect(0, 0, W, H);
  stipple(g, R, 26000 * AF, 0, 0, W, H, 'rgba(120,70,140,.38)', 0.9);
  g.strokeStyle = 'rgba(190,120,160,.5)'; g.lineWidth = 0.6; for (let i = 0; i < 900 * AF; i++) { const x = R() * W, y = R() * H, a = R() * 6.28; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30); g.stroke(); }
  const glia = [];
  for (let i = 0; i < 900 * AF; i++) { const c = { x: R() * W, y: R() * H, r: 2.6 + R() * 1.2 }; glia.push(c); g.beginPath(); g.arc(c.x, c.y, c.r, 0, 6.2832); g.fillStyle = R() < 0.3 ? '#2f1747' : '#4a2870'; g.fill(); }
  const neu = [];
  for (let k = 0; k < 60 * AF && neu.length < 9 * AF; k++) {
    const x = 100 + R() * (W - 200), y = 100 + R() * (H - 200);
    if (neu.some((n) => Math.hypot(n.x - x, n.y - y) < 260)) continue;
    const r = 26 + R() * 10, nd = 3 + Math.floor(R() * 3), a0 = R() * 6.28;
    const dend = []; for (let i = 0; i < nd; i++) { const a = a0 + (i / nd) * 6.28 + (R() - 0.5) * 0.6; dend.push({ a, L: 90 + R() * 90 }); }
    const n = { x, y, r, dend, nx: x + (R() - 0.5) * 6, ny: y + (R() - 0.5) * 6, nr: 9 + R() * 2 };
    n.nl = { x: n.nx + (R() - 0.5) * 4, y: n.ny + (R() - 0.5) * 4, r: 2.3 + R() * 0.8 };
    neu.push(n);
    dend.forEach((d) => { g.beginPath(); g.moveTo(x + Math.cos(d.a + 0.25) * r * 0.8, y + Math.sin(d.a + 0.25) * r * 0.8); g.quadraticCurveTo(x + Math.cos(d.a) * (r + d.L * 0.5), y + Math.sin(d.a) * (r + d.L * 0.5), x + Math.cos(d.a) * (r + d.L), y + Math.sin(d.a) * (r + d.L)); g.quadraticCurveTo(x + Math.cos(d.a) * (r + d.L * 0.5) + 3, y + Math.sin(d.a) * (r + d.L * 0.5) + 3, x + Math.cos(d.a - 0.25) * r * 0.8, y + Math.sin(d.a - 0.25) * r * 0.8); g.closePath(); g.fillStyle = '#c98aaa'; g.fill(); });
    g.beginPath(); for (let i = 0; i <= 14; i++) { const a = (i / 14) * 6.28; const rr = r * (0.88 + 0.12 * Math.sin(a * 3 + a0)); i ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fillStyle = '#c487a8'; g.fill();
    for (let i = 0; i < 70; i++) { const a = R() * 6.28, d = n.nr + 2 + R() * (r - n.nr - 4); const bx = x + Math.cos(a) * d, by = y + Math.sin(a) * d; ell(g, { x: bx, y: by, rx: 1.6 + R() * 1.6, ry: 1 + R() * 1.2, rot: R() * 3 }, 'rgba(90,45,130,.85)'); }
    g.beginPath(); g.arc(n.nx, n.ny, n.nr, 0, 6.2832); g.fillStyle = '#efe2ef'; g.fill(); g.strokeStyle = '#6b4a8c'; g.lineWidth = 0.9; g.stroke();
    stipple(g, R, 25, n.nx - n.nr, n.ny - n.nr, n.nr * 2, n.nr * 2, 'rgba(120,90,160,.5)', 0.5, (px, py) => Math.hypot(px - n.nx, py - n.ny) < n.nr - 1);
    g.beginPath(); g.arc(n.nl.x, n.nl.y, n.nl.r, 0, 6.2832); g.fillStyle = '#2d1450'; g.fill();
  }
  return (x, y) => {
    for (const n of neu) {
      if (Math.hypot(x - n.nl.x, y - n.nl.y) <= n.nl.r + 1.5) return 'nucleolus';
      if (Math.hypot(x - n.nx, y - n.ny) <= n.nr) return 'nucleus';
      if (Math.hypot(x - n.x, y - n.y) <= n.r) return 'nissl';
      for (const d of n.dend) { const dx = x - n.x, dy = y - n.y, t = dx * Math.cos(d.a) + dy * Math.sin(d.a), q = Math.abs(-dx * Math.sin(d.a) + dy * Math.cos(d.a)); if (t > n.r * 0.8 && t < n.r + d.L * 0.8 && q < Math.max(2.5, n.r * 0.35 * (1 - (t - n.r) / d.L))) return 'dendrite'; }
    }
    for (const c of glia) if (Math.hypot(x - c.x, y - c.y) <= c.r + 1.2) return 'glia';
    return 'neuropil';
  };
};

const KINDS = {
  esoph: { tissue: 'strat_sq_nk', organ: 'Oesophagus', painter: 'esoph', labels: ['lumen', 'squamous', 'spinous', 'basal', 'lamina'] },
  intest: { tissue: 'simple_col', organ: 'Small intestine (jejunum)', painter: 'intest', labels: ['lumen', 'brush', 'colnuc', 'goblet', 'lamina'] },
  cart: { tissue: 'hyaline', organ: 'Trachea (cartilage ring)', painter: 'cart', labels: ['perichondrium', 'matrix', 'lacuna', 'chondrocyte'] },
  bone: { tissue: 'compact_bone', organ: 'Femur shaft (decalcified)', painter: 'bone', labels: ['canal', 'lamellae', 'olacuna', 'cement', 'interstitial'] },
  skel: { tissue: 'skel', organ: 'Tongue / limb muscle (longitudinal)', painter: 'skel', labels: ['striations', 'pnucleus', 'endomysium'] },
  card: { tissue: 'card', organ: 'Heart ventricle', painter: 'card', labels: ['cfiber', 'cnucleus', 'disc', 'ctissue'] },
  smooth: { tissue: 'smooth', organ: 'Intestinal wall (muscularis)', painter: 'smooth', labels: ['scyto', 'snucleus'] },
  neuron: { tissue: 'nervous', organ: 'Spinal cord (ventral horn)', painter: 'neuron', labels: ['neuropil', 'glia', 'nissl', 'nucleus', 'nucleolus', 'dendrite'] },
};
const SLIDE_ORDER = ['esoph', 'intest', 'cart', 'bone', 'skel', 'card', 'smooth', 'neuron', 'U1', 'U2', 'U3'];
const slideKind = (S, id) => (id[0] === 'U' ? S.unknowns[id] : id);
const slideName = (S, id) => (id[0] === 'U' ? `Unknown ${id[1]}` : KINDS[id].organ);
const NEED = { epi: ['esoph', ['basal', 'squamous', 'lamina']], intest: ['intest', ['goblet', 'brush', 'colnuc']], cart: ['cart', ['chondrocyte', 'lacuna', 'perichondrium']],
  bone: ['bone', ['canal', 'olacuna', 'lamellae']], muscle: [['skel', 'card', 'smooth'], { skel: ['pnucleus'], card: ['disc', 'cnucleus'], smooth: ['snucleus'] }], neuron: ['neuron', ['nucleolus', 'nissl', 'glia']] };

function labelStep(id, title, text, hint, why, success) {
  return { id, title, text, hint, why, action: ['label', 'classify'], target3d: 'monitor',
    validate: (p, s) => {
      if (p.kind === 'label' && !p.ok) return p.msg;
      if (p.kind === 'classify' && !p.ok) return p.msg;
      const [sl, need] = NEED[id];
      const slides = [].concat(sl);
      const missing = [];
      slides.forEach((x) => { const req = Array.isArray(need) ? need : need[x]; req.forEach((k) => { if (!s.labels.some((l) => l.slide === x && l.key === k)) missing.push(`${LABELS[k]} (${KINDS[x].organ})`); }); });
      const unclass = slides.filter((x) => s.classified[x] !== KINDS[x].tissue);
      if (missing.length || unclass.length) return { wait: `${missing.length ? 'Still to label: ' + missing.join(', ') + '. ' : ''}${unclass.length ? 'Still to classify: ' + unclass.map((x) => KINDS[x].organ).join(', ') + '.' : ''}` };
      return null;
    }, success };
}

export default {
  intro: {
    objective: 'Examine haematoxylin-and-eosin (H&E) stained sections of the four basic animal tissues, label their diagnostic structures at the correct magnification, measure an osteon, and identify unknown tissues from their features.',
    objectives: [
      'Explain what haematoxylin and eosin stain and why (basophilia vs acidophilia).',
      'Scan systematically from low to high power and keep the specimen in focus.',
      'Recognise and label diagnostic features of epithelia, cartilage, bone, the three muscle types and nervous tissue.',
      'Measure a structure using the calibrated image and relate it to published sizes.',
      'Identify unknown sections using a feature-based key rather than colour alone.',
    ],
    background: `
      <p>Animal bodies are built from four basic tissues: <b>epithelium</b>, <b>connective tissue</b> (including cartilage and bone), <b>muscle</b> and <b>nervous tissue</b>.
      Thin sections (≈ 5 µm) are usually stained with <b>haematoxylin and eosin (H&E)</b>. Haematoxylin, used with an aluminium mordant, behaves as a basic (cationic) dye and binds
      negatively charged structures — DNA in nuclei, RNA in rough ER (Nissl substance) and the sulphated proteoglycans of cartilage matrix — colouring them blue-purple
      (<b>basophilic</b>). Eosin is an acidic (anionic) dye that binds positively charged proteins in cytoplasm and collagen, colouring them pink (<b>acidophilic / eosinophilic</b>).</p>
      <p>Identification relies on <b>architecture</b>: how many cell layers sit on the basement membrane and the shape of the surface cells; whether cells sit in lacunae inside a matrix;
      whether muscle fibres are striated, where their nuclei lie and whether intercalated discs are present; and whether large cell bodies with Nissl substance and a prominent
      nucleolus lie in a neuropil full of glial nuclei.</p>`,
    concepts: [
      ['Basophilic', 'Stains with basic dyes (haematoxylin): nuclei, ribosome-rich cytoplasm, cartilage matrix.'],
      ['Acidophilic (eosinophilic)', 'Stains with acidic dyes (eosin): most cytoplasmic proteins, collagen, muscle.'],
      ['Stratified squamous', 'Many layers; only the basal layer touches the basement membrane; surface cells are flat.'],
      ['Osteon (Haversian system)', 'Concentric lamellae around a central canal containing vessels; osteocytes sit in lacunae between lamellae.'],
      ['Intercalated disc', 'Step-like junction (desmosomes, gap junctions) between cardiomyocytes — diagnostic of cardiac muscle.'],
      ['Nissl substance', 'Clumps of rough ER in neuron cell bodies; strongly basophilic.'],
    ],
    equipment: ['Compound microscope with camera and monitor (eyepiece FN 18; 4×, 10×, 40× objectives)', 'Box of prepared H&E slides (8 known tissues, 3 unknowns)', 'Calibrated image software (scale bar, measuring tool)'],
    safety: ['Prepared slides are glass: handle by the edges, report breakage, dispose of broken glass in the sharps bin.', 'Clean oil from objectives only with lens tissue (no oil is needed in this lab).'],
    simNote: 'The sections are painted by a procedural model built from published tissue dimensions and real H&E colour logic — realistic, but not photographs. Every structure has an exact geometric outline, so your labels are checked objectively.',
  },
  references: [
    { cite: 'Ross MH, Pawlina W (2020). Histology: A Text and Atlas, 8th ed. Wolters Kluwer — Ch. 5 Epithelial tissue; Ch. 7 Cartilage; Ch. 8 Bone; Ch. 11 Muscle; Ch. 12 Nerve tissue.' },
    { cite: 'Mescher AL (2021). Junqueira’s Basic Histology: Text and Atlas, 16th ed. McGraw Hill — Ch. 1 (H&E staining), Ch. 4–10.' },
    { cite: 'Betts JG, et al. (2022). Anatomy and Physiology 2e. OpenStax — Ch. 4 The Tissue Level of Organization; Ch. 6.3 Bone structure; Ch. 10 Muscle tissue.', url: 'https://openstax.org/details/books/anatomy-and-physiology-2e' },
    { cite: 'Titford M (2009). Progress in the development of microscopical techniques for diagnostic pathology. J Histotechnol 32:9–19 (history and chemistry of H&E).' },
    { cite: 'University of Michigan Virtual Slide Box (histology slide collection).', url: 'https://histology.medicine.umich.edu/' },
  ],

  initialState() {
    const r = Math.random;
    const pool = Object.keys(KINDS).sort(() => r() - 0.5);
    return { seed: Math.floor(r() * 1e9), he: null, slide: null, onStage: null, mag: 4, z: 0, x: W / 2, y: H / 2, mode: 'pan', label: '', labels: [], tries: [], classified: {},
      unknowns: { U1: pool[0], U2: pool[1], U3: pool[2] }, uAns: {}, measure: null, mpts: [], focusOff: {} };
  },

  steps: [
    { id: 'he', title: 'How does H&E colour a section?', action: 'he',
      text: 'Before looking: decide which structures <b>haematoxylin</b> stains and which <b>eosin</b> stains.',
      validate: (p) => p.hem !== 'nuclei' ? 'Haematoxylin (with its aluminium mordant) acts as a basic dye: it binds negatively charged nucleic acids, so nuclei stain blue-purple.' : p.eos !== 'cyto' ? 'Eosin is an acidic dye that binds positively charged proteins: cytoplasm and collagen stain pink.' : null,
      onDone: (p, s) => { s.he = p; }, success: 'Haematoxylin → nuclei, RNA-rich cytoplasm and cartilage matrix (basophilic); eosin → cytoplasm and collagen (acidophilic).' },
    { id: 'load', target3d: 'slide_esoph', title: 'Place the oesophagus slide and focus at 4×', action: 'focus',
      text: 'Put the <b>oesophagus</b> slide on the stage, start with the <b>4×</b> objective and bring the section into focus, then confirm.',
      validate: (p) => p.slide !== 'esoph' ? 'Load the oesophagus slide for this step.' : p.mag !== 4 ? 'Start scanning at 4× — the widest field and largest working distance.' : Math.abs(p.dz) > DOF[4] * 0.5 ? 'The section is still blurred — use the coarse focus.' : null,
      success: '40× total: the lumen, the thick purple epithelium and the pink connective tissue below are visible.' },
    labelStep('epi', 'Label and classify the oesophageal epithelium',
      'Switch to <b>10×</b> or <b>40×</b>. Label the <b>basal layer</b>, the <b>flattened surface cells</b> and the <b>lamina propria</b>, then classify the epithelium.',
      'Choose “Label”, pick the structure name, then click it on the image. Many layers + flat surface cells with nuclei = stratified squamous non-keratinised.',
      'Only the basal cells divide and touch the basement membrane; daughter cells flatten as they move up. Keratinised epithelium (skin) would have a pink anucleate keratin layer on top.',
      'Stratified squamous non-keratinised epithelium: protective, wet surface.'),
    labelStep('intest', 'Simple columnar epithelium of the villi',
      'Load the <b>small intestine</b> slide. Label a <b>goblet cell</b>, the <b>brush border</b> and a <b>columnar-cell nucleus</b>, then classify the epithelium.',
      'Goblet cells are pale, cup-shaped mucus-filled cells between the tall columnar enterocytes.',
      'A single layer of tall cells, all touching the basement membrane, with basal oval nuclei in one row = simple columnar. The brush border (microvilli) increases absorptive area.',
      'Simple columnar epithelium with goblet cells and a brush border.'),
    labelStep('cart', 'Hyaline cartilage',
      'Load the <b>trachea</b> slide. Label a <b>chondrocyte</b>, a <b>lacuna</b> and the <b>perichondrium</b>, then classify.',
      'Chondrocytes often sit in small groups (isogenous groups) — the cells of one group came from one parent cell.',
      'The matrix is basophilic because of sulphated glycosaminoglycans (chondroitin sulphate). The clear space around shrunken chondrocytes is the lacuna.',
      'Hyaline cartilage: chondrocytes in lacunae within a glassy basophilic matrix, covered by perichondrium.'),
    labelStep('bone', 'Compact bone and osteons',
      'Load the <b>femur</b> slide. Label a <b>central (Haversian) canal</b>, an <b>osteocyte lacuna</b> and the <b>concentric lamellae</b>, then classify.',
      'Use 10× to see whole osteons; 40× to pick out the tiny lacunae between lamellae.',
      'Osteocytes communicate through canaliculi radiating from their lacunae towards the central canal, which carries blood vessels.',
      'Compact bone: osteons of concentric lamellae around central canals, with interstitial lamellae between them.'),
    { id: 'measure', target3d: 'monitor', title: 'Measure an osteon', action: 'measure',
      text: 'Using the <b>Measure</b> tool, click on opposite edges (cement line) of one complete osteon to measure its diameter.',
      hint: 'Use 10× so the whole osteon fits in the field. Click exactly on the dark cement line on both sides through the canal.',
      validate: (p) => !p.ost ? 'Measure across one osteon — both clicks should be on its outer (cement) line.' : Math.abs(p.d - p.ost.r * 2) / (p.ost.r * 2) > 0.15 ? `Your two points are not on opposite edges of the same osteon (you measured ${p.d.toFixed(0)} µm). Click on the cement line on both sides, through the canal.` : null,
      onDone: (p, s) => { s.measure = { d: +p.d.toFixed(0), true: +(p.ost.r * 2).toFixed(0) }; },
      success: (s) => `Osteon diameter ≈ ${s.measure.d} µm (true outline ${s.measure.true} µm). Published values: ≈ 150–300 µm.` },
    labelStep('muscle', 'Compare the three muscle types',
      'Load the <b>skeletal</b>, <b>cardiac</b> and <b>smooth</b> muscle slides in turn. Label the <b>peripheral nucleus</b> (skeletal), an <b>intercalated disc</b> and a <b>central nucleus</b> (cardiac), and a <b>central spindle-shaped nucleus</b> (smooth). Classify each.',
      'Look for striations first (skeletal, cardiac), then nucleus position, then intercalated discs and branching.',
      'Skeletal fibres are multinucleate syncytia with nuclei pushed to the periphery; cardiomyocytes are branched cells with 1–2 central nuclei joined by intercalated discs; smooth muscle cells are unstriated spindles.',
      'All three muscle types identified from striations, nucleus position and cell junctions.'),
    labelStep('neuron', 'Nervous tissue: spinal cord grey matter',
      'Load the <b>spinal cord</b> slide. Label a <b>nucleolus</b>, the <b>Nissl substance</b> and a <b>glial-cell nucleus</b>, then classify.',
      'Motor neurons are the largest cells in the field; use 40× to see their nucleolus.',
      'The large pale (euchromatic) nucleus with a prominent nucleolus reflects intense protein synthesis, also shown by abundant Nissl substance (rough ER).',
      'Nervous tissue: multipolar neurons with Nissl substance and a large nucleolus, surrounded by glial nuclei in the neuropil.'),
    { id: 'unknown', target3d: 'slide_U1', title: 'Identify three unknown sections', action: 'unknown',
      text: 'Load <b>Unknown 1, 2 and 3</b>. Use the features you have learnt to identify each tissue, then submit.',
      validate: (p, s) => {
        const miss = ['U1', 'U2', 'U3'].filter((u) => !p.ans[u]);
        if (miss.length) return `Choose an identification for ${miss.map((u) => 'Unknown ' + u[1]).join(', ')}.`;
        const wrong = ['U1', 'U2', 'U3'].filter((u) => p.ans[u] !== KINDS[s.unknowns[u]].tissue);
        return wrong.length ? `${wrong.map((u) => 'Unknown ' + u[1]).join(' and ')} ${wrong.length > 1 ? 'are' : 'is'} not correct. Re-examine at 10× and 40×: count cell layers, look for striations, lacunae, osteons or neurons.` : null;
      },
      onDone: (p, s) => { s.uAns = p.ans; }, success: (s) => `All three unknowns identified: ${['U1', 'U2', 'U3'].map((u) => TISSUES[KINDS[s.unknowns[u]].tissue]).join('; ')}.` },
  ],

  mount(ctx, ws) {
    const { h } = ctx;
    const S = ctx.state;
    const cache = {};
    const info = {};
    let base = null, classify = null, cur = null;
    function prepare(id) {
      if (!id) { base = null; classify = null; cur = null; return; }
      if (cur === id) return;
      const kind = slideKind(S, id);
      const cv = document.createElement('canvas'); cv.width = W * K; cv.height = H * K;
      const g = cv.getContext('2d'); g.scale(K, K);
      const R = rng(S.seed + SLIDE_ORDER.indexOf(id) * 7919);
      info[id] = {};
      const inner = P[KINDS[kind].painter](g, R, info[id]);
      // the section has a natural, slightly ragged cut edge and lies on clear glass
      const edge = sectionEdge(R);
      g.globalCompositeOperation = 'destination-in'; g.beginPath(); edge.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over';
      classify = (x, y) => (edge.inside(x, y) ? inner(x, y) : 'glass');
      base = cv; cur = id;
      if (S.focusOff[id] == null) { S.focusOff[id] = Math.round((rng(S.seed + id.length * 31 + SLIDE_ORDER.indexOf(id))() - 0.5) * 120); }
    }
    const canvas = h('canvas', { width: VIEW, height: VIEW, class: 'vl-canvas', style: { width: '100%', maxWidth: VIEW + 'px', aspectRatio: '1', borderRadius: '50%', background: '#111', touchAction: 'none', cursor: 'grab', display: 'block', margin: '0 auto' }, 'aria-label': 'Microscope camera image' });
    const g = canvas.getContext('2d');
    const fov = () => FN / S.mag;
    const dz = () => S.z - (S.focusOff[S.onStage] ?? 0);
    const toUm = (px, py) => { const s = VIEW / fov(); return [S.x + (px - VIEW / 2) / s, S.y + (py - VIEW / 2) / s]; };
    function draw() {
      g.clearRect(0, 0, VIEW, VIEW);
      g.save(); g.beginPath(); g.arc(VIEW / 2, VIEW / 2, VIEW / 2 - 1, 0, 6.2832); g.clip();
      if (!S.onStage) { g.fillStyle = '#fdf8e9'; g.fillRect(0, 0, VIEW, VIEW); g.fillStyle = '#887'; g.font = '600 15px system-ui'; g.textAlign = 'center'; g.fillText('No slide on the stage', VIEW / 2, VIEW / 2); g.restore(); return; }
      prepare(S.onStage);
      const f = fov(), s = VIEW / f;
      g.fillStyle = '#fbf8f0'; g.fillRect(0, 0, VIEW, VIEW);
      const blur = Math.min(10, (Math.abs(dz()) / DOF[S.mag]) * 1.6);
      g.filter = blur > 0.25 ? `blur(${blur.toFixed(2)}px)` : 'none';
      g.drawImage(base, (S.x - f / 2) * K, (S.y - f / 2) * K, f * K, f * K, 0, 0, VIEW, VIEW);
      g.filter = 'none';
      // vignette
      const vg = g.createRadialGradient(VIEW / 2, VIEW / 2, VIEW * 0.3, VIEW / 2, VIEW / 2, VIEW / 2); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); g.fillStyle = vg; g.fillRect(0, 0, VIEW, VIEW);
      // label pins
      S.labels.filter((l) => l.slide === S.onStage).forEach((l) => {
        const px = VIEW / 2 + (l.x - S.x) * s, py = VIEW / 2 + (l.y - S.y) * s;
        if (px < -20 || py < -20 || px > VIEW + 20 || py > VIEW + 20) return;
        g.fillStyle = '#16a34a'; g.beginPath(); g.arc(px, py, 4, 0, 6.2832); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
        if (S.mag < 10) return; // names would overlap at low power
        g.font = '700 11px system-ui'; const t = LABELS[l.key]; const tw = g.measureText(t).width;
        g.fillStyle = 'rgba(10,15,25,.78)'; g.fillRect(px + 7, py - 9, tw + 8, 17); g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(t, px + 11, py + 4);
      });
      // measuring line
      if (S.mpts.length) {
        const pts = S.mpts.map(([ux, uy]) => [VIEW / 2 + (ux - S.x) * s, VIEW / 2 + (uy - S.y) * s]);
        g.strokeStyle = '#facc15'; g.lineWidth = 2; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.stroke();
        pts.forEach(([a, b]) => { g.fillStyle = '#facc15'; g.beginPath(); g.arc(a, b, 4, 0, 6.2832); g.fill(); });
        if (S.mpts.length === 2) { const d = Math.hypot(S.mpts[1][0] - S.mpts[0][0], S.mpts[1][1] - S.mpts[0][1]); g.font = '700 13px system-ui'; g.fillStyle = '#facc15'; g.fillText(`${d.toFixed(0)} µm`, (pts[0][0] + pts[1][0]) / 2 + 8, (pts[0][1] + pts[1][1]) / 2 - 8); }
      }
      // scale bar
      const bar = f > 2000 ? 500 : f > 800 ? 200 : 50;
      const bx = VIEW / 2 - (bar * s) / 2;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(bx - 8, VIEW - 52, bar * s + 16, 24); g.fillStyle = '#fff'; g.fillRect(bx, VIEW - 36, bar * s, 4);
      g.font = '700 11px system-ui'; g.textAlign = 'center'; g.fillText(`${bar} µm`, VIEW / 2, VIEW - 40);
      const title = `${S.mag * 10}× · ${slideName(S, S.onStage)}`; g.font = '700 12px system-ui'; const tw = g.measureText(title).width;
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(VIEW / 2 - tw / 2 - 8, 22, tw + 16, 20); g.fillStyle = '#e5e7eb'; g.fillText(title, VIEW / 2, 36);
      g.restore();
    }

    /* ---------- interactions ---------- */
    let drag = null;
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * VIEW, py = ((e.clientY - r.top) / r.height) * VIEW;
      if (!S.onStage) return ctx.feedback('info', 'Place a slide on the stage first.');
      if (S.mode === 'pan') { drag = { px, py, x: S.x, y: S.y }; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ } return; }
      const [ux, uy] = toUm(px, py);
      if (S.mode === 'label') return placeLabel(ux, uy);
      if (S.mode === 'measure') return measurePt(ux, uy);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag) return; const r = canvas.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * VIEW, py = ((e.clientY - r.top) / r.height) * VIEW;
      const s = VIEW / fov(); S.x = Math.max(0, Math.min(W, drag.x - (px - drag.px) / s)); S.y = Math.max(0, Math.min(H, drag.y - (py - drag.py) / s)); draw();
    });
    const endDrag = () => { if (drag) { drag = null; ctx.save(); } };
    canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', endDrag);

    function stepSlides() { const st = ctx.step?.id; const n = NEED[st]; return n ? [].concat(n[0]) : []; }
    function placeLabel(ux, uy) {
      if (!S.label) return ctx.feedback('warn', 'Choose the structure name first, then click it on the image.');
      if (S.mag < 10) return ctx.feedback('warn', 'At 4× structures are too small to identify reliably — switch to 10× or 40× before labelling.');
      if (Math.abs(dz()) > DOF[S.mag]) return ctx.feedback('warn', 'The image is out of focus — focus before labelling.');
      const hit = classify(ux, uy);
      const ok = hit === S.label;
      const kind = slideKind(S, S.onStage);
      S.tries.push({ slide: S.onStage, want: S.label, got: hit, ok });
      if (S.onStage[0] === 'U') { ctx.feedback(ok ? 'ok' : 'info', ok ? `That is the ${LABELS[hit].toLowerCase()} — a useful clue.` : `That point is ${LABELS[hit] ? 'the ' + LABELS[hit].toLowerCase() : 'not that structure'}.`, ok ? 'Feature found' : 'Not that structure'); ctx.save(); draw(); return; }
      if (ok) { S.labels = S.labels.filter((l) => !(l.slide === S.onStage && l.key === hit)); S.labels.push({ slide: S.onStage, key: hit, x: ux, y: uy }); ctx.record(`Labelled ${LABELS[hit]}`, { slide: KINDS[kind].organ, x_um: ux.toFixed(0), y_um: uy.toFixed(0) }); }
      if (stepSlides().includes(S.onStage)) ctx.act('label', { kind: 'label', ok, msg: `You clicked the <b>${(LABELS[hit] || hit).toLowerCase()}</b>, not the ${LABELS[S.label].toLowerCase()}. ${HINTS[S.label] || ''}` });
      else ctx.feedback(ok ? 'ok' : 'warn', ok ? `${LABELS[hit]} labelled.` : `That is the ${(LABELS[hit] || hit).toLowerCase()}, not the ${LABELS[S.label].toLowerCase()}.`, ok ? 'Label placed' : 'Not quite');
      ctx.save(); refresh();
    }
    function measurePt(ux, uy) {
      S.mpts = S.mpts.length >= 2 ? [[ux, uy]] : [...S.mpts, [ux, uy]];
      if (S.mpts.length === 2) {
        const [[x1, y1], [x2, y2]] = S.mpts; const d = Math.hypot(x2 - x1, y2 - y1);
        let ost = null;
        if (slideKind(S, S.onStage) === 'bone') {
          const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
          const near = (info[S.onStage]?.osteons || []).map((o) => ({ o, dm: Math.hypot(o.x - mx, o.y - my) })).sort((a, b) => a.dm - b.dm)[0];
          if (near && near.dm < near.o.r * 0.35 && Math.abs(Math.hypot(x1 - near.o.x, y1 - near.o.y) - near.o.r) < near.o.r * 0.2 && Math.abs(Math.hypot(x2 - near.o.x, y2 - near.o.y) - near.o.r) < near.o.r * 0.2) ost = near.o;
        }
        ctx.record(`Measured ${d.toFixed(0)} µm`, { slide: slideName(S, S.onStage), magnification: S.mag * 10 + '×' });
        if (ctx.step?.id === 'measure' && S.onStage === 'bone') ctx.act('measure', { d, ost });
        else ctx.feedback('info', `Distance: ${d.toFixed(0)} µm.`, 'Measured');
      }
      ctx.save(); draw();
    }

    /* ---------- controls (also driven by the 3D bench) ---------- */
    const api = {
      loadSlide(id) {
        if (S.onStage === id) return;
        S.onStage = id; S.slide = id; S.mpts = []; S.x = W / 2; S.y = H / 2;
        if (S.mag !== 4) { S.mag = 4; ctx.feedback('info', 'Objective returned to 4× while changing slides.'); }
        prepare(id); S.z = 0; ctx.record(`Slide on stage: ${slideName(S, id)}`, {}); ctx.save(); refresh();
      },
      setMag(m) { if (!S.onStage) return ctx.feedback('warn', 'Place a slide first.'); S.mag = m; ctx.save(); refresh(); },
      focus(d) { if (!S.onStage) return; if (Math.abs(d) >= 5 && S.mag === 40) ctx.feedback('warn', 'Coarse focus at 40× risks crashing the objective into the slide — use the fine focus.', 'Careful'); S.z = Math.max(-300, Math.min(300, S.z + d)); ctx.save(); refreshLite(); },
      confirm() { if (!S.onStage) return ctx.feedback('warn', 'Place a slide first.'); ctx.act('focus', { slide: S.onStage, mag: S.mag, dz: dz() }); ctx.save(); },
      setMode(m) { S.mode = m; if (m !== 'measure') S.mpts = []; ctx.save(); refresh(); },
      setLabel(k) { S.label = k; S.mode = 'label'; ctx.save(); refresh(); },
      classifyAs(t) {
        if (!S.onStage) return;
        const k = slideKind(S, S.onStage);
        if (S.onStage[0] === 'U') { S.uAns[S.onStage] = t; ctx.record(`Unknown ${S.onStage[1]} identified as`, { answer: TISSUES[t] }); ctx.feedback('info', `Unknown ${S.onStage[1]}: ${TISSUES[t]} — recorded. Submit all three when ready.`, 'Recorded'); ctx.save(); refresh(); return; }
        const ok = t === KINDS[k].tissue;
        if (ok) S.classified[S.onStage] = t;
        if (stepSlides().includes(S.onStage)) ctx.act('classify', { kind: 'classify', ok, msg: `Not ${TISSUES[t].toLowerCase()}. ${CLASS_HINT[k]}` });
        else ctx.feedback(ok ? 'ok' : 'warn', ok ? `Correct: ${TISSUES[t]}.` : `Not ${TISSUES[t].toLowerCase()}.`);
        ctx.save(); refresh();
      },
      submitUnknowns() { ctx.act('unknown', { ans: { ...S.uAns } }); ctx.save(); },
      move(dx, dy) { const f = fov(); S.x = Math.max(0, Math.min(W, S.x + dx * f * 0.25)); S.y = Math.max(0, Math.min(H, S.y + dy * f * 0.25)); ctx.save(); draw(); },
      canvas,
      // scripted access (keyboard users / automated tests): act at a specimen point in µm
      whatIs: (ux, uy) => { if (!S.onStage) return null; prepare(S.onStage); return classify(ux, uy); },
      labelAt: (ux, uy) => placeLabel(ux, uy), measureAt: (ux, uy) => measurePt(ux, uy), osteons: () => info[S.onStage]?.osteons || [],
    };

    const heHem = h('select', { class: 'vl-select' }, h('option', { value: '' }, 'Haematoxylin stains…'), h('option', { value: 'nuclei' }, 'nuclei, RNA-rich cytoplasm, cartilage matrix (blue-purple)'), h('option', { value: 'cyto' }, 'cytoplasm and collagen (pink)'), h('option', { value: 'lipid' }, 'lipids (orange)'));
    const heEos = h('select', { class: 'vl-select' }, h('option', { value: '' }, 'Eosin stains…'), h('option', { value: 'nuclei' }, 'nuclei (blue)'), h('option', { value: 'cyto' }, 'cytoplasm, muscle and collagen (pink)'), h('option', { value: 'glycogen' }, 'glycogen (magenta)'));
    const heBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!heHem.value || !heEos.value) return ctx.feedback('warn', 'Answer both.'); ctx.act('he', { hem: heHem.value, eos: heEos.value }); ctx.save(); } }, 'Check');
    const slideRow = h('div', { class: 'vl-row', style: { flexWrap: 'wrap', gap: '.3rem' } });
    const objSeg = h('div', { class: 'vl-seg' }, [4, 10, 40].map((m) => h('button', { type: 'button', onclick: () => api.setMag(m) }, `${m}×`)));
    const focusRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => api.focus(-25) }, '⏬ Coarse −'), h('button', { class: 'vl-btn sm', onclick: () => api.focus(25) }, '⏫ Coarse +'),
      h('button', { class: 'vl-btn sm', onclick: () => api.focus(-0.5) }, '− Fine'), h('button', { class: 'vl-btn sm', onclick: () => api.focus(0.5) }, '+ Fine'),
      h('button', { class: 'vl-btn sm primary', onclick: () => api.confirm() }, '✓ In focus'));
    const modeSeg = h('div', { class: 'vl-seg' }, [['pan', '✋ Pan'], ['label', '🏷 Label'], ['measure', '📏 Measure']].map(([k, l]) => h('button', { type: 'button', onclick: () => api.setMode(k) }, l)));
    const labelSel = h('select', { class: 'vl-select', onchange: (e) => api.setLabel(e.target.value) });
    const classSel = h('select', { class: 'vl-select' });
    const classBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!classSel.value) return ctx.feedback('warn', 'Choose a tissue type.'); api.classifyAs(classSel.value); } }, 'Classify this section');
    const uBox = h('div', { class: 'vl-small' });
    const uBtn = h('button', { class: 'vl-btn sm primary', onclick: () => api.submitUnknowns() }, 'Submit unknowns');
    const lcd = h('div', { class: 'vl-lcd', style: { whiteSpace: 'pre-wrap', textAlign: 'start' } });
    const status = h('div', { class: 'vl-small vl-muted' });
    ws.append(h('div', { class: 'vl-ws-toolbar' }, h('b', { class: 'vl-small' }, 'Histology bench — microscope camera'), h('span', { class: 'grow' }), status),
      h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
        h('div', { class: 'vl-col' }, canvas, lcd,
          h('div', { class: 'vl-row', style: { justifyContent: 'center' } }, ...[['◀', -1, 0], ['▲', 0, -1], ['▼', 0, 1], ['▶', 1, 0]].map(([t, dx, dy]) => h('button', { class: 'vl-btn sm ghost', 'aria-label': 'Move stage', onclick: () => api.move(dx, dy) }, t)))),
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'H&E principle'), h('div', { class: 'vl-col', style: { gap: '.35rem' } }, heHem, heEos, heBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Slide box — place a slide on the stage'), slideRow),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Objective & focus'), objSeg, h('div', { style: { marginTop: '.4rem' } }, focusRow)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Image tools'), modeSeg, h('div', { style: { marginTop: '.4rem' } }, labelSel)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Classification'), h('div', { class: 'vl-col', style: { gap: '.35rem' } }, classSel, classBtn), h('div', { class: 'vl-sep' }), uBox, uBtn)))));

    function refreshLite() { draw(); lcd.textContent = lcdText(); }
    const lcdText = () => S.onStage ? `${slideName(S, S.onStage)}   ${S.mag}× objective → ${S.mag * 10}× total\nFOV ${fov() >= 1000 ? (fov() / 1000).toFixed(2) + ' mm' : fov().toFixed(0) + ' µm'}   depth of field ≈ ${DOF[S.mag]} µm   focus ${Math.abs(dz()) <= DOF[S.mag] * 0.5 ? 'SHARP' : Math.abs(dz()) <= DOF[S.mag] * 3 ? 'slightly soft' : 'blurred'}` : 'No slide on the stage';
    function refresh() {
      slideRow.innerHTML = '';
      SLIDE_ORDER.forEach((id) => slideRow.append(h('button', { class: 'vl-btn sm' + (S.onStage === id ? ' primary' : ''), onclick: () => api.loadSlide(id) }, id[0] === 'U' ? `❓ Unknown ${id[1]}` : KINDS[id].organ.split(' (')[0])));
      [...objSeg.children].forEach((b) => b.classList.toggle('on', b.textContent === S.mag + '×'));
      [...modeSeg.children].forEach((b, i) => b.classList.toggle('on', ['pan', 'label', 'measure'][i] === S.mode));
      const kind = S.onStage ? slideKind(S, S.onStage) : null;
      labelSel.innerHTML = '';
      labelSel.append(h('option', { value: '' }, kind ? 'Structure to label…' : '— load a slide —'));
      if (kind) KINDS[kind].labels.forEach((k) => labelSel.append(h('option', { value: k, selected: S.label === k || null }, LABELS[k])));
      if (kind && !KINDS[kind].labels.includes(S.label)) S.label = '';
      classSel.innerHTML = ''; classSel.append(h('option', { value: '' }, 'This section is…'));
      Object.entries(TISSUES).forEach(([k, v]) => classSel.append(h('option', { value: k, selected: (S.onStage && (S.classified[S.onStage] === k || S.uAns[S.onStage] === k)) || null }, v)));
      uBox.innerHTML = ['U1', 'U2', 'U3'].map((u) => `Unknown ${u[1]}: <b>${S.uAns[u] ? TISSUES[S.uAns[u]] : '—'}</b>`).join('<br>');
      canvas.style.cursor = S.mode === 'pan' ? 'grab' : 'crosshair';
      status.textContent = `${S.labels.length} labels · ${Object.keys(S.classified).length} sections classified`;
      refreshLite();
    }
    refresh();
    return { update: refresh, api };
  },

  get bench3d() { return bench3d; },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const bySlide = Object.keys(KINDS).map((k) => { const t = S.tries.filter((x) => x.slide === k); return [k, t.filter((x) => x.ok).length, t.filter((x) => !x.ok).length]; });
    const chartEl = h('div');
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Labelling accuracy per slide'), chartEl),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Diagnostic features (your sections)'),
        h('div', { class: 'vl-table-wrap', style: { marginTop: '.5rem' } }, h('table', { class: 'vl-table' },
          h('thead', null, h('tr', null, ['Section', 'Tissue', 'Labels placed', 'Key features'].map((t) => h('th', null, t)))),
          h('tbody', null, Object.entries(KINDS).map(([k, v]) => h('tr', null, h('td', null, v.organ), h('td', null, TISSUES[v.tissue]),
            h('td', { class: 'num' }, S.labels.filter((l) => l.slide === k).length), h('td', { class: 'vl-small' }, FEATURES[k])))))))));
    charts.barChart(chartEl, { categories: bySlide.map(([k]) => KINDS[k].organ.split(' (')[0]), series: [{ name: 'Correct clicks', values: bySlide.map((b) => b[1]), color: '#4ade80' }, { name: 'Wrong clicks', values: bySlide.map((b) => b[2]), color: '#f87171' }], y: { label: 'Clicks', min: 0 }, height: 280 });
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Measurement'),
        h('p', { class: 'vl-small' }, S.measure ? `Your osteon: ${S.measure.d} µm (outline in the model: ${S.measure.true} µm). Published osteon diameters: ≈ 150–300 µm; central canals ≈ 20–50 µm.` : 'No osteon measured yet.')),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Unknowns'),
        h('ul', { class: 'vl-small' }, ['U1', 'U2', 'U3'].map((u) => h('li', null, `Unknown ${u[1]}: your answer — ${S.uAns[u] ? TISSUES[S.uAns[u]] : '—'}${ctx.isDone('unknown') ? ` · correct: ${TISSUES[KINDS[S.unknowns[u]].tissue]}` : ''}`))))));
    return {
      csv: () => ({ filename: 'lab09-histology.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 09 (procedural H&E sections)'],
        ['slide', 'structure_wanted', 'structure_clicked', 'correct'], ...S.tries.map((t) => [slideName(S, t.slide), LABELS[t.want] || t.want, LABELS[t.got] || t.got, t.ok ? 1 : 0]),
        [], ['osteon_measured_um', S.measure?.d ?? ''], ['osteon_true_um', S.measure?.true ?? ''],
        ...['U1', 'U2', 'U3'].map((u) => [`unknown_${u[1]}_answer`, S.uAns[u] ? TISSUES[S.uAns[u]] : '']),
      ] }),
    };
  },

  troubleshoot: [
    { id: 'allblue', title: 'Everything is blue-purple',
      scenario: 'A student’s section shows dark purple nuclei, but the cytoplasm and collagen are almost colourless instead of pink.',
      options: ['The section is too thick', 'The eosin step was omitted or washed out (e.g. left too long in water/alcohol)', 'The haematoxylin was too old', 'The tissue was not fixed'],
      answer: 1, explain: 'Eosin provides the pink counterstain of cytoplasm and collagen. Without it only haematoxylin-stained (basophilic) structures appear.',
      fix: 'Counterstain with eosin and dehydrate quickly through the alcohols so the eosin is not extracted.' },
    { id: 'emptylac', title: 'Lacunae look empty',
      scenario: 'In cartilage and bone, many lacunae appear as empty white spaces with no cell inside.',
      options: ['These are air bubbles', 'Shrinkage during fixation/processing pulls cells away from the matrix; in bone, osteocytes may also be lost', 'The cells were never there', 'It shows the tissue is elastic cartilage'],
      answer: 1, explain: 'Processing artefacts shrink cells, leaving a clear rim (or an empty lacuna) — the lacuna itself is the space in the matrix that the cell occupies.',
      fix: 'Interpret lacunae as cell spaces; look for nuclei in neighbouring lacunae to confirm.' },
    { id: 'striation', title: 'Muscle with no visible striations',
      scenario: 'At 40× a student cannot decide if a pink fibrous tissue is skeletal or smooth muscle: no striations are visible and the image looks soft.',
      options: ['It must be smooth muscle', 'Check focus and the condenser: striations (≈ 2.5 µm period) are only visible when the image is sharply focused at high power — also check nucleus position', 'It must be dense connective tissue', 'Striations are only seen with special stains'],
      answer: 1, explain: 'Sarcomere banding is near the resolving limit of a 40× objective and disappears when slightly out of focus. Nucleus position (peripheral vs central) is a robust second criterion.',
      fix: 'Refocus with the fine knob at 40× and compare nucleus position.' },
  ],

  challenge: {
    title: 'Rapid tissue identification',
    intro: 'A random field of view from one of the eight tissues is shown at 400×. Identify it.',
    mount(el, ctx) {
      const { h } = ctx;
      const cv = h('canvas', { width: 260, height: 260, style: { borderRadius: '50%', display: 'block', margin: '0 auto .5rem', background: '#111' } });
      const g = cv.getContext('2d'); const sel = h('select', { class: 'vl-select' }); const fb = h('div');
      let ans = null;
      const make = () => {
        const kinds = Object.keys(KINDS); const k = kinds[Math.floor(Math.random() * kinds.length)]; ans = KINDS[k].tissue;
        const big = document.createElement('canvas'); big.width = W * K; big.height = H * K; const bg = big.getContext('2d'); bg.scale(K, K);
        P[KINDS[k].painter](bg, rng(Math.floor(Math.random() * 1e9)), {});
        const f = 450, x = f / 2 + Math.random() * (W - f), y = (k === 'esoph' ? 330 : f / 2 + Math.random() * (H - f));
        g.save(); g.beginPath(); g.arc(130, 130, 129, 0, 6.2832); g.clip(); g.drawImage(big, (x - f / 2) * K, (y - f / 2) * K, f * K, f * K, 0, 0, 260, 260); g.restore();
        sel.innerHTML = ''; sel.append(h('option', { value: '' }, 'This tissue is…')); Object.entries(TISSUES).forEach(([key, v]) => sel.append(h('option', { value: key }, v))); fb.innerHTML = '';
      };
      el.append(cv, h('div', { class: 'vl-row', style: { justifyContent: 'center' } }, sel, h('button', { class: 'vl-btn sm primary', onclick: () => {
        if (!sel.value) return; ctx.attempt(); const ok = sel.value === ans; fb.innerHTML = '';
        fb.append(h('div', { class: `vl-fb ${ok ? 'ok' : 'err'}`, html: ok ? `<b>Correct</b> — ${TISSUES[ans]}.` : `Not quite — it was <b>${TISSUES[ans]}</b>.` })); if (ok) ctx.solved();
      } }, 'Check'), h('button', { class: 'vl-btn sm ghost', onclick: make }, '↻ New field')), fb);
      make();
    },
  },

  quiz: [
    { type: 'mcq', q: 'Why do nuclei stain blue-purple with haematoxylin?', options: ['Haematoxylin binds lipids', 'The mordanted dye behaves as a basic dye and binds negatively charged phosphate groups of DNA', 'Nuclei contain eosinophilic proteins', 'Nuclei absorb blue light naturally'], answer: 1, explain: 'Basophilic structures (DNA, RNA, sulphated GAGs) bind the cationic haematoxylin–aluminium complex.' },
    { type: 'mcq', q: 'Which feature identifies an epithelium as stratified rather than simple?', options: ['Cells are tall', 'More than one layer of cells, with only the basal layer on the basement membrane', 'Presence of goblet cells', 'Presence of cilia'], answer: 1, explain: 'In stratified epithelia only the deepest layer contacts the basement membrane.' },
    { type: 'mcq', q: 'A striated muscle with branched cells, 1–2 central nuclei and dark transverse lines between cells is…', options: ['Skeletal muscle', 'Cardiac muscle', 'Smooth muscle', 'Dense regular connective tissue'], answer: 1, explain: 'Intercalated discs, branching and central nuclei are diagnostic of cardiac muscle.' },
    { type: 'mcq', q: 'Why is hyaline cartilage matrix basophilic?', options: ['High collagen I content', 'Sulphated glycosaminoglycans (chondroitin sulphate) carry many negative charges', 'It contains calcium phosphate', 'It contains many nuclei'], answer: 1, explain: 'The negatively charged proteoglycans bind haematoxylin.' },
    { type: 'calc', q: 'An osteon spans 41 % of a 450 µm field of view (40× objective, FN 18). What is its diameter?', options: ['≈ 18 µm', '≈ 185 µm', '≈ 410 µm', '≈ 1.1 mm'], answer: 1, explain: '0.41 × 450 µm ≈ 185 µm — within the typical 150–300 µm range.' },
    { type: 'data', q: 'A large cell with abundant purple granular cytoplasm, a pale nucleus and a dark nucleolus is surrounded by many small dark round nuclei. What are the small nuclei?', options: ['Red blood cells', 'Glial cells', 'Lymphocytes in a lymph node', 'Chondrocytes'], answer: 1, explain: 'In grey matter the neurons (with Nissl substance) are surrounded by numerous glial nuclei in the neuropil.' },
  ],
};

const HINTS = {
  basal: 'The basal layer is the single row of small, crowded, dark nuclei right on the wavy boundary with the connective tissue.',
  squamous: 'Flattened cells with thin elongated nuclei line the lumen surface.',
  lamina: 'The lamina propria is the pink connective tissue beneath the epithelium.',
  goblet: 'Look for pale, cup-shaped cells between the dark-nucleated columnar cells.',
  brush: 'The brush border is the thin, dense pink line on the free (luminal) surface of the cells.',
  colnuc: 'The elongated oval nuclei sit in one row near the base of the columnar cells.',
  chondrocyte: 'Click the stained cell itself (with its dark nucleus) inside the clear space.',
  lacuna: 'Click the clear rim between the shrunken cell and the purple matrix.',
  perichondrium: 'The perichondrium is the pink fibrous layer with flat nuclei at the edge of the cartilage.',
  canal: 'The central canal is the white opening in the middle of each ring system.',
  olacuna: 'Osteocyte lacunae are the tiny dark almond-shaped spaces between lamellae (use 40×).',
  lamellae: 'Click within the concentric rings of an osteon (not the canal).',
  pnucleus: 'Skeletal-muscle nuclei are flattened against the edge of each fibre.',
  disc: 'Intercalated discs are dark, step-like transverse lines crossing the cardiac fibres.',
  cnucleus: 'Cardiac nuclei are oval, in the middle of the fibre, with a pale zone around them.',
  snucleus: 'Smooth-muscle nuclei are long, thin and central in each spindle cell.',
  nucleolus: 'The nucleolus is the very dark dot inside the large pale neuron nucleus (40×).',
  nissl: 'Nissl substance is the purple granular material in the neuron cell body around the nucleus.',
  glia: 'Glial nuclei are the small dark round nuclei scattered in the neuropil.',
};
const CLASS_HINT = {
  esoph: 'Count the layers: many layers of cells, flattened surface cells that still have nuclei, no pink keratin layer.',
  intest: 'One layer of tall cells with basal nuclei, goblet cells and a brush border.',
  cart: 'Cells sit in lacunae inside a smooth, purple-blue matrix with no visible fibres.',
  bone: 'Concentric ring systems (osteons) around central canals with tiny lacunae.',
  skel: 'Long, unbranched striated fibres with flattened peripheral nuclei.',
  card: 'Striated, branched fibres with central nuclei and intercalated discs.',
  smooth: 'Unstriated spindle-shaped cells with a single central cigar-shaped nucleus.',
  neuron: 'Large cell bodies with Nissl substance and a nucleolus among many small glial nuclei.',
};
const FEATURES = {
  esoph: 'Many layers; basal cuboidal cells; flat nucleated surface cells; no keratin.',
  intest: 'Single layer of tall cells; goblet cells; brush border; villi.',
  cart: 'Chondrocytes in lacunae; isogenous groups; basophilic matrix; perichondrium.',
  bone: 'Osteons; central canals; concentric lamellae; osteocyte lacunae; cement lines.',
  skel: 'Striations; long unbranched fibres; many peripheral nuclei.',
  card: 'Striations; branching; central nuclei; intercalated discs.',
  smooth: 'No striations; spindle cells; one central nucleus.',
  neuron: 'Large neurons; Nissl substance; prominent nucleolus; glial nuclei; neuropil.',
};

/* =====================================================================
   3D bench — microscope with a camera feeding a monitor. The monitor
   shows the live camera canvas and forwards clicks to it, so panning,
   labelling and measuring can all be done on the 3D screen.
   ===================================================================== */
export const bench3d = {
  views: {
    bench: { label: 'Bench', pos: [0.05, 0.5, 0.82], target: [0.05, 0.14, -0.1] },
    scope: { label: 'Microscope', pos: [-0.1, 0.38, 0.38], target: [-0.12, 0.17, -0.1] },
    monitor: { label: 'Monitor', pos: [0.22, 0.3, 0.32], target: [0.22, 0.2, -0.12] },
  },
  shelf: [['Haematoxylin (Mayer)', '#4b2a6b'], ['Eosin Y 1%', '#cf222e'], ['Xylene', '#57606a'], ['Mounting medium', '#9a6700'], ['Slide archive', '#0969da']],
  targets: { he: 'monitor', load: 'slide_esoph', epi: 'monitor', intest: 'slide_intest', cart: 'slide_cart', bone: 'slide_bone', measure: 'monitor', muscle: (s) => ['skel', 'card', 'smooth'].map((k) => 'slide_' + k).find((id) => !s.classified[id.slice(6)]) || 'monitor', neuron: 'slide_neuron', unknown: (s) => ['U1', 'U2', 'U3'].map((u) => 'slide_' + u).find((id) => !s.uAns[id.slice(6)]) || 'monitor' },
  async build(B, ctx, api) {
    const M = await import('../models3d.js');
    const { THREE } = await import('../bench3d.js');
    const S = () => ctx.state;
    // microscope
    const sc = M.microscope();
    sc.userData.lamp.emissiveIntensity = 1.2;
    B.add('scope', sc, { x: -0.12, z: -0.1, label: 'Microscope with camera — drag a slide onto the stage', drop: (f) => { if (f.startsWith('slide_')) api.loadSlide(f.slice(6)); return false; }, accept: (f) => f.startsWith('slide_') });
    const cam = M.mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.05, 20), M.MAT.dark, 0, 0.36, -0.01); sc.add(cam);
    B.add('turret', sc.userData.turret, { keep: true, label: 'Nosepiece — choose the objective', tap: (pt, scr) => B.menu('Objective', [4, 10, 40].map((m) => ({ label: `${m}× (${m * 10}× total)${S().mag === m ? ' ✓' : ''}`, fn: () => api.setMag(m) })), scr) });
    const focusMenu = (scr) => B.menu('Focus', [
      { label: '⏫ Coarse +25 µm', keep: true, fn: () => api.focus(25) }, { label: '⏬ Coarse −25 µm', keep: true, fn: () => api.focus(-25) },
      { label: '+ Fine 0.5 µm', keep: true, fn: () => api.focus(0.5) }, { label: '− Fine 0.5 µm', keep: true, fn: () => api.focus(-0.5) },
      { label: '✓ The image is in focus', fn: () => api.confirm() }], scr);
    B.add('coarse', sc.userData.coarse, { keep: true, label: 'Coarse focus knob', tap: (pt, scr) => focusMenu(scr) });
    B.add('fine', sc.userData.fine, { keep: true, label: 'Fine focus knob', tap: (pt, scr) => focusMenu(scr) });
    // slide box + slides
    const box = M.slideBox(6, 'H&E SLIDES'); B.add('slidebox', box, { x: -0.42, z: 0.0, hit: false });
    SLIDE_ORDER.forEach((id, i) => {
      const unk = id[0] === 'U';
      const sl = M.glassSlide({ label: unk ? `UNKNOWN ${id[1]}` : KINDS[id].organ.split(' (')[0].toUpperCase().slice(0, 14), smear: unk ? 0xc98aaa : 0xd88aa6 });
      if (sl.userData.cover) sl.userData.cover.visible = true;
      B.add('slide_' + id, sl, { x: -0.5 + (i % 4) * 0.06, y: 0, z: 0.12 + Math.floor(i / 4) * 0.075 - 0.02, rotY: Math.PI / 2, label: `${slideName(S(), id)} slide — drag onto the stage (or tap)`, drag: true, liftY: 0.08,
        tap: () => api.loadSlide(id) });
    });
    // monitor with live camera image
    const mon = new THREE.Group();
    mon.add(M.mesh(new THREE.BoxGeometry(0.1, 0.008, 0.07), M.MAT.dark, 0, 0.004, 0));
    mon.add(M.mesh(new THREE.BoxGeometry(0.02, 0.12, 0.012), M.MAT.dark, 0, 0.065, -0.01));
    const frame = M.rbox(0.3, 0.2, 0.014, 0.006, M.MAT.black); frame.position.set(0, 0.2, 0); mon.add(frame);
    const tex = new THREE.CanvasTexture(api.canvas); tex.colorSpace = THREE.SRGBColorSpace;
    const scr = M.mesh(new THREE.PlaneGeometry(0.18, 0.18), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), 0, 0.2, 0.0075); mon.add(scr);
    const side = M.plate('HISTO-CAM', 0.06, 0.012, { bg: '#111', fg: '#9ca3af', size: 0.5 }); side.position.set(0.11, 0.115, 0.0075); mon.add(side);
    B.add('monitor', mon, { x: 0.22, z: -0.14, label: 'Camera monitor — drag to pan, click to label or measure (tools below the image)',
      surface: { mesh: scr, canvas: api.canvas, active: () => !!S().onStage, hover: false },
      tap: (pt, scr2) => toolMenu(scr2) });
    function toolMenu(at) {
      const kind = S().onStage ? slideKind(S(), S().onStage) : null;
      B.menu('Image tools', [
        { label: `✋ Pan${S().mode === 'pan' ? ' ✓' : ''}`, fn: () => api.setMode('pan') },
        { label: `📏 Measure${S().mode === 'measure' ? ' ✓' : ''}`, fn: () => api.setMode('measure') },
        ...(kind ? KINDS[kind].labels.map((k) => ({ label: `🏷 Label: ${LABELS[k]}${S().mode === 'label' && S().label === k ? ' ✓' : ''}`, fn: () => api.setLabel(k) })) : []),
        ...(kind ? [{ label: 'Classify this section…', fn: () => B.menu('This section is…', Object.entries(TISSUES).map(([k, v]) => ({ label: v, fn: () => api.classifyAs(k) })), at) }] : []),
        ...(S().onStage?.[0] === 'U' || ctx.step?.id === 'unknown' ? [{ label: '📨 Submit the three unknowns', fn: () => api.submitUnknowns() }] : [])], at);
    }
    // the bezel (frame) opens the tools menu; the screen itself is the live image
    frame.userData.objId = 'monitorFrame';
    B.add('monitorFrame', frame, { keep: true, label: 'Monitor bezel — image tools (pan / label / measure / classify)', tap: (pt, at) => toolMenu(at) });
    B.onFrame(() => { tex.needsUpdate = true; });
    const lap = M.laptop();
    B.add('laptop', lap, { x: 0.5, z: 0.02, rotY: -0.7, label: 'Notes laptop — H&E questions and unknown identifications', tap: () => { const el = B.panel.querySelector('select'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); } });
    B.ready = true; B.refresh();
  },
  update(B, S) {
    if (!B.ready) return;
    const sc = B.get('scope');
    sc.userData.setObjective([4, 10, 40].indexOf(S.mag));
    sc.userData.stage.position.y = 0.13 + Math.max(-0.006, Math.min(0.006, S.z / 50000));
    SLIDE_ORDER.forEach((id) => {
      const o = B.objects['slide_' + id]; if (!o) return;
      const want = S.onStage === id ? sc.userData.slideAnchor : null;
      if (want && o.home.parent !== want) B.place('slide_' + id, { parent: want, x: 0, y: 0, z: 0, rotY: 0, dur: B._settled ? 450 : 0 });
      else if (!want && o.home.parent === sc.userData.slideAnchor) { const i = SLIDE_ORDER.indexOf(id); B.place('slide_' + id, { parent: B.scene, x: -0.5 + (i % 4) * 0.06, y: 0, z: 0.1 + Math.floor(i / 4) * 0.075, rotY: Math.PI / 2, dur: B._settled ? 450 : 0 }); }
    });
    B._settled = true;
    B.tag('monitor', S.onStage ? `${S.mag * 10}× · ${S.mode === 'label' && S.label ? 'label: ' + LABELS[S.label] : S.mode}` : 'no slide', { dy: 0.03 });
  },
};
