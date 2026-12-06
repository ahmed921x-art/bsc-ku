// =====================================================================
//  LAB 05 — Agarose gel electrophoresis and fragment sizing
//  Model (educational simulation):
//   • Relative mobility of linear dsDNA falls sigmoidally with log10(size);
//     the near-linear central region spans the published effective
//     separation range of each agarose concentration (Green & Sambrook):
//       0.5 % 1–30 kb · 0.7 % 0.8–12 kb · 1.0 % 0.5–10 kb · 1.2 % 0.4–7 kb
//       1.5 % 0.2–3 kb · 2.0 % 0.05–2 kb
//   • Distance = front velocity × field strength × time × relative mobility
//     (front ≈ 0.0143 cm per V·cm⁻¹·min).
//   • Tracking dyes co-migrate approximately with fragments of
//     0.6 × lower-range (bromophenol blue) and 0.4 × upper-range size
//     (xylene cyanol) — e.g. ≈ 300 bp and ≈ 4 kb in 1 % agarose.
//   • Band width grows with diffusion (time) and Joule heating (field
//     strength > ~ 10 V/cm).
// =====================================================================

export const RANGE = { 0.5: [1000, 30000], 0.7: [800, 12000], 1: [500, 10000], 1.2: [400, 7000], 1.5: [200, 3000], 2: [50, 2000] };
export const LADDER = [10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500, 1000, 500];
const GEL_CM = 8;           // well-to-end length of the gel
const ELECTRODE_CM = 10;    // distance between electrodes
export function mob(L, A) {
  const [a, b] = RANGE[A];
  const xc = (Math.log10(a) + Math.log10(b)) / 2, w = (Math.log10(b) - Math.log10(a)) / 5;
  return 1 / (1 + Math.exp((Math.log10(L) - xc) / w));
}
export const front = (V, t) => 0.0143 * (V / ELECTRODE_CM) * t;
export const dist = (L, A, V, t) => front(V, t) * mob(L, A);
export const dyes = (A, V, t) => ({ bpb: dist(RANGE[A][0] * 0.6, A, V, t), xc: dist(RANGE[A][1] * 0.4, A, V, t) });
export function bandWidth(V, t) { const E = V / ELECTRODE_CM; return 0.08 + 0.006 * Math.sqrt(t) + Math.max(0, E - 10) * 0.025; } // cm

function linfit(pts) {
  const n = pts.length; if (n < 2) return null;
  const sx = pts.reduce((a, p) => a + p[0], 0), sy = pts.reduce((a, p) => a + p[1], 0);
  const sxx = pts.reduce((a, p) => a + p[0] * p[0], 0), sxy = pts.reduce((a, p) => a + p[0] * p[1], 0);
  const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
  const my = sy / n, ssT = pts.reduce((s, p) => s + (p[1] - my) ** 2, 0), ssR = pts.reduce((s, p) => s + (p[1] - a - b * p[0]) ** 2, 0);
  return { a, b, r2: 1 - ssR / ssT };
}

export default {
  get bench3d() { return bench3d; },
  intro: {
    objective: 'Cast an agarose gel of a suitable concentration, separate DNA fragments by electrophoresis, and determine the sizes of unknown fragments from a DNA ladder standard curve.',
    objectives: [
      'Choose an agarose concentration appropriate for the expected fragment sizes and calculate how much agarose to weigh.',
      'Assemble the electrophoresis unit with the correct polarity and running buffer.',
      'Use loading dye and a DNA ladder correctly, and choose voltage and run time from the tracking-dye positions.',
      'Construct a semi-log standard curve (log₁₀ size vs. migration distance) and use it to size unknown fragments.',
      'Recognise and explain common gel artefacts.',
    ],
    background: `
      <p>DNA carries one negative charge per phosphate, so in an electric field it migrates towards the <b>positive electrode (anode, red)</b>.
      Because the charge-to-mass ratio is nearly constant, separation depends on the <b>sieving</b> action of the agarose matrix: smaller molecules
      move through the pores faster than larger ones.</p>
      <p>Over a useful range, migration distance is approximately <b>linear in log₁₀(size)</b>. Lower agarose concentrations (larger pores) resolve large
      fragments; higher concentrations resolve small fragments. Commonly quoted effective ranges are 0.7 % for ≈ 0.8–12 kb, 1 % for ≈ 0.5–10 kb and 2 % for ≈ 0.05–2 kb.
      Outside its range a gel compresses fragments together.</p>
      <p>Samples are mixed with <b>loading dye</b>, which contains glycerol (so the sample sinks into the well) and tracking dyes such as bromophenol blue
      and xylene cyanol, whose positions show how far the run has progressed. DNA is visualised with an intercalating or binding dye (e.g. SYBR Safe or ethidium bromide)
      under blue light or UV. The sizes of unknown fragments are found from a <b>ladder</b> (molecular weight marker) run in the same gel.</p>`,
    concepts: [
      ['Electrophoretic mobility', 'Velocity per unit field strength; for DNA in agarose it decreases with fragment length.'],
      ['Field strength', 'Voltage divided by electrode distance (V/cm). 5–10 V/cm is typical; higher values heat the gel.'],
      ['Standard curve', 'Plot of log₁₀(bp) against migration distance for ladder bands; unknown sizes are read from it.'],
      ['Resolution range', 'The size range a given agarose percentage separates usefully.'],
      ['Tracking dye', 'Coloured, negatively charged dye that runs ahead of / with DNA to monitor the run (it does not stain DNA).'],
    ],
    equipment: ['Agarose', '1× TAE running buffer', 'Microwave, flask, gel tray, comb', 'DNA stain (SYBR Safe)', 'Electrophoresis tank and power supply', '6× loading dye', '1 kb DNA ladder', 'Blue-light / UV transilluminator', 'Unknown DNA samples A–C'],
    safety: ['Molten agarose superheats — swirl carefully and use heat-resistant gloves.', 'Switch off the power supply before opening the tank lid; never touch the buffer while the current is on.', 'UV light damages eyes and skin: use a face shield, or a blue-light transilluminator with SYBR Safe.'],
    simNote: 'Band positions come from a mobility model calibrated to the published separation ranges of agarose gels. They behave like a real gel but are simulated; sizes of unknowns are randomised for each student.',
  },
  references: [
    { cite: 'Lee PY, Costumbrado J, Hsu CY, Kim YH (2012). Agarose gel electrophoresis for the separation of DNA fragments. Journal of Visualized Experiments 62: e3923.', url: 'https://doi.org/10.3791/3923' },
    { cite: 'Aaij C, Borst P (1972). The gel electrophoresis of DNA. Biochimica et Biophysica Acta 269: 192–200.', url: 'https://doi.org/10.1016/0005-2787(72)90426-1' },
    { cite: 'Green MR, Sambrook J (2012). Molecular Cloning: A Laboratory Manual, 4th ed. Cold Spring Harbor Laboratory Press — Ch. 2, agarose gel electrophoresis (separation ranges).' },
    { cite: 'Clark MA, Douglas M, Choi J (2018). Biology 2e. OpenStax — Ch. 17.1 Biotechnology (gel electrophoresis).', url: 'https://openstax.org/details/books/biology-2e' },
  ],

  initialState() {
    const r = Math.random;
    return {
      unknowns: { A: [1465], B: [Math.round(700 + r() * 500), Math.round(2600 + r() * 1200)], C: [Math.round(1700 + r() * 900)] },
      pct: 1, grams: null, cast: null, orient: null, buffer: null, dye: null, lanes: [null, null, null, null], V: 100, t: 40, ran: null,
      imaged: false, picks: [], sizes: {},
    };
  },

  steps: [
    { id: 'percent', title: 'Choose the gel concentration', action: 'percent',
      text: 'The unknown fragments are expected to be between <b>≈ 0.5 and 4 kb</b>. Choose an agarose concentration and calculate the mass needed for <b>50 mL</b> of gel.',
      hint: '% (w/v) = grams per 100 mL. A 1 % gel resolves ≈ 0.5–10 kb.',
      validate: (p) => {
        if (p.pct <= 0.7) return `A ${p.pct} % gel separates ≈ ${RANGE[p.pct][0] / 1000}–${RANGE[p.pct][1] / 1000} kb — fragments under 1 kb would run as fuzzy, poorly resolved bands near the front.`;
        if (p.pct >= 2) return 'A 2 % gel resolves ≈ 0.05–2 kb; fragments of several kb would be compressed together near the wells.';
        const g = p.pct * 50 / 100;
        if (Math.abs(p.grams - g) > 0.005) return `Check the mass: ${p.pct} % (w/v) means ${p.pct} g per 100 mL — how much for 50 mL?`;
        return p.pct === 1.5 ? { warn: '1.5 % resolves up to ≈ 3 kb, so the largest unknown will be near the top of its range. 1–1.2 % would cover 0.5–4 kb more evenly.' } : null;
      },
      onDone: (p, s) => { s.pct = p.pct; s.grams = p.grams; },
      success: (s) => `${s.grams.toFixed(2)} g agarose in 50 mL 1× TAE → ${s.pct} % gel.` },
    { id: 'cast', title: 'Melt, stain and cast the gel', action: 'cast',
      text: 'Microwave until completely clear, cool, add SYBR Safe (1:10,000), pour into the taped tray and insert the comb.',
      validate: (p) => {
        if (!p.comb) return 'Insert the comb before the agarose sets — otherwise there are no wells to load.';
        if (p.temp >= 85) return 'Pouring at ≈ 90 °C can warp the tray and evaporates water (changing the %); cool to ≈ 55–60 °C first.';
        if (p.temp <= 40) return 'At ≈ 40 °C agarose is already gelling — the gel will be lumpy with uneven wells.';
        return p.stain ? null : { warn: 'Without stain in the gel you must post-stain after the run (extra 20–30 min).' };
      },
      onDone: (p, s) => { s.cast = p; }, success: 'Gel poured, solidified for 20 min; comb removed carefully.' },
    { id: 'orient', title: 'Place the gel in the tank', action: 'orient',
      text: 'Place the gel in the electrophoresis tank. Which end should the wells be at?',
      hint: 'Remember: “run to red”. DNA is negatively charged.',
      validate: (p) => p.wells === 'neg' ? null : 'With the wells at the positive (red) electrode, negatively charged DNA would run backwards out of the wells into the buffer and be lost.',
      onDone: (p, s) => { s.orient = p.wells; }, success: 'Wells at the black (−) cathode; DNA will migrate towards the red (+) anode.' },
    { id: 'buffer', title: 'Add running buffer', action: 'buffer',
      text: 'Fill the tank until the gel is covered by 3–5 mm of buffer.',
      validate: (p) => p.buffer === 'tae1' ? null : p.buffer === 'water' ? 'Water has almost no ions: current will barely flow, the gel will not run properly and can overheat locally. Use the same buffer the gel was made in.' : '10× TAE is far too conductive: high current, strong heating and smeared bands. Use 1× TAE.',
      onDone: (p, s) => { s.buffer = p.buffer; }, success: 'Gel submerged in 1× TAE.' },
    { id: 'dye', title: 'Add loading dye to the samples', action: 'dye',
      text: 'Each sample is <b>10 µL</b>. How much <b>6× loading dye</b> do you add so it ends at 1×?',
      hint: 'C₁V₁ = C₂V₂ with the final volume = 10 µL + x.',
      validate: (p) => Math.abs(p.ul - 2) < 0.05 ? null : `With ${p.ul} µL the dye is not at 1×: 6 × x = 1 × (10 + x) → x = 2 µL.`,
      onDone: (p, s) => { s.dye = p.ul; }, success: '2 µL 6× dye + 10 µL sample → 12 µL at 1× dye. The glycerol makes the sample dense enough to sink into the well.' },
    { id: 'load', title: 'Load the ladder and samples', action: 'load',
      text: 'Drag the <b>DNA ladder</b> and samples <b>A, B and C</b> into the wells (one per well). Keep the tip just inside the well without piercing the bottom.',
      validate: (p, s) => {
        if (s.lanes.filter(Boolean).length < 4) return { wait: `Loaded ${s.lanes.filter(Boolean).length}/4 wells.` };
        if (!s.lanes.includes('L')) return 'Every gel needs a ladder lane — otherwise sizes cannot be determined.';
        return null;
      },
      success: 'All wells loaded. Never move the tank now — the samples could float out.' },
    { id: 'run', title: 'Choose voltage and run time', action: 'run',
      text: `Electrode distance is <b>${ELECTRODE_CM} cm</b>; the gel is <b>${GEL_CM} cm</b> long. Choose a voltage (5–10 V/cm is typical) and run until the <b>bromophenol blue</b> front is about <b>⅔–¾ down the gel</b>.`,
      hint: 'Watch the predicted dye positions. Stop before the dark-blue front runs off the end.',
      validate: (p, s) => {
        const E = p.V / ELECTRODE_CM;
        if (E > 15) return `${E} V/cm overheats the gel: bands smear, “smile” and the gel can melt. Use ≈ 5–10 V/cm.`;
        const d = dyes(s.pct, p.V, p.t);
        if (d.bpb > GEL_CM * 0.95) return `The bromophenol blue front (≈ ${(d.bpb * 10).toFixed(0)} mm) would run off the ${GEL_CM * 10} mm gel — small fragments would be lost. Shorten the run.`;
        if (d.bpb < GEL_CM * 0.45) return `The dye front has only moved ${(d.bpb * 10).toFixed(0)} mm — fragments would not yet be separated. Run longer.`;
        return E < 4 ? { warn: 'Very low field strengths work but take a long time and bands broaden by diffusion.' } : null;
      },
      onDone: (p, s) => { s.ran = { V: p.V, t: p.t }; },
      success: (s) => `Ran at ${s.ran.V} V (${(s.ran.V / ELECTRODE_CM).toFixed(0)} V/cm) for ${s.ran.t} min.` },
    { id: 'image', title: 'Image the gel', action: 'image',
      text: 'Switch off the power supply, remove the gel and image it.',
      validate: (p) => p.how === 'blue' ? null : p.how === 'uv-noshield' ? 'Never look at a UV transilluminator without a UV face shield — it burns cornea and skin within seconds.' : { warn: 'UV with a face shield works, but SYBR Safe is optimally excited by blue light and UV nicks DNA you may want to recover.' },
      onDone: (p, s) => { s.imaged = true; }, success: 'Gel image captured.' },
    { id: 'curve', title: 'Build the standard curve', action: 'pick',
      text: 'Click <b>at least 6 ladder bands</b> on the gel image to measure their migration distance. The software plots log₁₀(bp) against distance.',
      hint: 'Pick bands spread over the whole ladder; the curve is most reliable in its straight central part.',
      validate: (p, s) => {
        const n = new Set(s.picks.filter((x) => x.lane === 'L').map((x) => x.bp)).size;
        return n >= 6 ? null : { wait: `Ladder bands measured: ${n}/6` };
      },
      success: 'Standard curve fitted.' },
    { id: 'size', title: 'Size the unknown fragments', action: 'size',
      text: 'Click the bands of samples A, B and C to measure them, read their sizes from the standard curve, and enter your estimates (bp).',
      hint: 'size = 10^(intercept + slope × distance). Sample B has two bands — enter the larger one in B1.',
      validate: (p, s, ctx) => {
        const fit = currentFit(s);
        const keys = ['A', 'B1', 'B2', 'C'];
        const truth = { A: s.unknowns.A[0], B1: Math.max(...s.unknowns.B), B2: Math.min(...s.unknowns.B), C: s.unknowns.C[0] };
        const bad = keys.filter((k) => {
          const v = +p[k];
          if (!v) return true;
          const ok1 = Math.abs(v - truth[k]) / truth[k] <= 0.15;
          const d = dist(truth[k], s.pct, s.ran.V, s.ran.t);
          const own = fit ? 10 ** (fit.a + fit.b * d * 10) : NaN;
          const ok2 = isFinite(own) && Math.abs(v - own) / own <= 0.06;
          return !(ok1 || ok2);
        });
        return bad.length ? `Re-check ${bad.join(', ')}: measure the band distance, then apply your curve's equation.` : null;
      },
      onDone: (p, s) => { s.sizes = { ...p }; }, success: 'All unknowns sized.' },
  ],

  mount(ctx, ws) {
    const { h, charts } = ctx;
    const S = ctx.state;

    /* ---------- gel preparation ---------- */
    const pctSeg = h('div', { class: 'vl-seg' }, Object.keys(RANGE).map((k) => h('button', { type: 'button', onclick: () => { S.pct = +k; ctx.save(); refresh(); } }, k + ' %')));
    const gIn = h('input', { class: 'vl-input mono', type: 'number', step: '0.05', placeholder: 'g', style: { width: '90px' } });
    const pctBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (gIn.value === '') return ctx.feedback('warn', 'Enter the mass of agarose.'); if (ctx.act('percent', { pct: S.pct, grams: +gIn.value })) { ctx.save(); refresh(); } } }, 'Weigh agarose');
    const tempIn = h('input', { type: 'range', min: 35, max: 95, step: 5, value: 60 });
    const tempOut = h('output', null, '60 °C');
    tempIn.addEventListener('input', () => { tempOut.textContent = tempIn.value + ' °C'; });
    const stainChk = h('input', { type: 'checkbox', checked: true });
    const combChk = h('input', { type: 'checkbox', checked: true });
    const castBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('cast', { temp: +tempIn.value, stain: stainChk.checked, comb: combChk.checked })) { ctx.save(); refresh(); } } }, 'Pour gel');

    /* ---------- tank ---------- */
    const tankEl = h('div');
    const orientRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => doOrient('neg') }, 'Wells at black (−) end'),
      h('button', { class: 'vl-btn sm', onclick: () => doOrient('pos') }, 'Wells at red (+) end'));
    function doOrient(w) { if (!S.cast) return ctx.feedback('warn', 'Cast the gel first.'); if (ctx.act('orient', { wells: w })) { S.orient = S.orient || w; ctx.save(); refresh(); } }
    const bufRow = h('div', { class: 'vl-row' }, [['water', 'Distilled water'], ['tae1', '1× TAE'], ['tae10', '10× TAE']].map(([k, l]) =>
      h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('buffer', { buffer: k })) { ctx.save(); refresh(); } } }, l)));
    const dyeIn = h('input', { class: 'vl-input mono', type: 'number', step: '0.5', placeholder: 'µL', style: { width: '80px' } });
    const dyeBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (dyeIn.value === '') return; if (ctx.act('dye', { ul: +dyeIn.value })) { ctx.save(); refresh(); } } }, 'Add dye');

    // sample rack (draggable)
    const SAMPLES = [['L', '1 kb ladder'], ['A', 'Sample A'], ['B', 'Sample B'], ['C', 'Sample C']];
    const rack = h('div', { class: 'vl-reagents' }, SAMPLES.map(([k, l]) => {
      const el = h('div', { class: 'vl-item' }, h('span', { class: 'sw', style: { background: k === 'L' ? '#93c5fd' : '#c4b5fd' } }), h('span', null, l));
      el.dataset.k = k;
      ctx.makeDraggable(el, () => {
        if (!ctx.isDone('dye')) { ctx.feedback('warn', 'Add loading dye to the samples first — without glycerol they would float out of the wells.'); return null; }
        return { sample: k };
      }, l);
      return el;
    }));
    const wellsRow = h('div', { class: 'vl-row', style: { justifyContent: 'center', gap: '.4rem' } });
    const wellEls = [0, 1, 2, 3].map((i) => {
      const w = h('div', { class: 'vl-item', style: { minWidth: '64px' }, 'aria-label': `Well ${i + 1}` });
      ctx.makeDropTarget(w, (d) => { if (d.sample) loadWell(i, d.sample); });
      wellsRow.append(w);
      return w;
    });
    function loadWell(i, k) {
        const d = { sample: k };
        if (!ctx.isDone('dye')) return ctx.feedback('warn', 'Add loading dye to the samples first — without glycerol they would float out of the wells.');
        if (!ctx.isDone('buffer')) return ctx.feedback('warn', 'Place the gel in the tank and cover it with buffer before loading.');
        if (S.lanes[i]) return ctx.feedback('info', 'This well is already loaded — use an empty well.');
        if (S.lanes.includes(d.sample)) return ctx.feedback('info', 'That sample is already loaded.');
        S.lanes[i] = d.sample;
        if (!ctx.act('load', {})) S.lanes[i] = null; else ctx.record(`Loaded ${d.sample === 'L' ? 'ladder' : 'sample ' + d.sample} in well ${i + 1}`, {});
        ctx.save(); refresh();
    }

    /* ---------- power supply ---------- */
    const vIn = h('input', { type: 'range', min: 20, max: 200, step: 10, value: S.V });
    const vOut = h('output', null, S.V + ' V');
    const tIn = h('input', { type: 'range', min: 10, max: 120, step: 5, value: S.t });
    const tOut = h('output', null, S.t + ' min');
    [vIn, tIn].forEach((i) => i.addEventListener('input', () => { S.V = +vIn.value; S.t = +tIn.value; vOut.textContent = S.V + ' V'; tOut.textContent = S.t + ' min'; ctx.save(); preview(); }));
    const psuLcd = h('div', { class: 'vl-lcd amber', style: { whiteSpace: 'pre', textAlign: 'start' } });
    const runBtn = h('button', { class: 'vl-btn primary sm', onclick: () => {
      if (!ctx.isDone('load')) return ctx.feedback('warn', 'Load the wells first.');
      if (ctx.act('run', { V: S.V, t: S.t })) { const changed = !S.ran || S.ran.V !== S.V || S.ran.t !== S.t; S.ran = { V: S.V, t: S.t }; if (changed) S.picks = []; ctx.record('Electrophoresis', { voltage: S.V, minutes: S.t, 'V/cm': S.V / ELECTRODE_CM }); ctx.save(); refresh(); }
    } }, '⚡ Run');
    const imgRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => doImage('blue') }, '🔵 Blue-light transilluminator'),
      h('button', { class: 'vl-btn sm', onclick: () => doImage('uv') }, 'UV + face shield'),
      h('button', { class: 'vl-btn sm', onclick: () => doImage('uv-noshield') }, 'UV, no shield'));
    function doImage(how) { if (!S.ran) return ctx.feedback('warn', 'Run the gel first.'); if (ctx.act('image', { how })) { S.imaged = true; ctx.save(); refresh(); } }

    /* ---------- gel image + analysis ---------- */
    const gelBox = h('div');
    const curveEl = h('div');
    const fitEl = h('div', { class: 'vl-formula' });
    const pickTbl = h('div', { class: 'vl-table-wrap', style: { maxHeight: '200px', overflow: 'auto' } });
    const sizeIns = {};
    const sizeRow = h('div', { class: 'vl-row' }, ['A', 'B1', 'B2', 'C'].map((k) => { sizeIns[k] = h('input', { class: 'vl-input mono', type: 'number', placeholder: k, style: { width: '84px' } }); return sizeIns[k]; }),
      h('button', { class: 'vl-btn sm', onclick: () => { const p = {}; Object.entries(sizeIns).forEach(([k, i]) => { p[k] = i.value; }); if (!S.imaged) return ctx.feedback('warn', 'Image the gel first.'); ctx.act('size', p); ctx.save(); } }, 'Check sizes'));

    gelBox.addEventListener('click', (e) => {
      const b = e.target.closest('[data-bp]');
      if (!b || !S.imaged) return;
      const pick = { lane: b.dataset.lane, bp: +b.dataset.bp, d: +b.dataset.d };
      if (!S.picks.some((x) => x.lane === pick.lane && x.bp === pick.bp)) S.picks.push(pick);
      ctx.record(`Measured band (lane ${pick.lane})`, { distance_mm: (pick.d * 10).toFixed(1), ...(pick.lane === 'L' ? { ladder_bp: pick.bp } : {}) });
      if (pick.lane === 'L') ctx.act('pick', {});
      ctx.save(); refresh();
    });

    const status = h('div', { class: 'vl-small vl-muted' });
    ws.append(h('div', { class: 'vl-ws-toolbar' }, h('b', { class: 'vl-small' }, 'Electrophoresis bench'), h('span', { class: 'grow' }), status),
      h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Electrophoresis tank (top view)'), tankEl, h('div', { class: 'vl-small vl-muted', style: { margin: '.3rem 0' } }, 'Drag samples onto the wells (or tap a sample, then a well).'), wellsRow, h('div', { class: 'vl-sep' }), rack),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Gel image — click bands to measure'), gelBox),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Standard curve'), curveEl, fitEl, pickTbl,
            h('div', { class: 'vl-small', style: { fontWeight: 700, margin: '.4rem 0 .2rem' } }, 'Estimated sizes (bp)'), sizeRow)),
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, '1 · Gel concentration'), pctSeg, h('div', { class: 'vl-small vl-muted', style: { margin: '.35rem 0' }, id: 'rng' }),
            h('div', { class: 'vl-row' }, h('span', { class: 'vl-small' }, 'Agarose for 50 mL:'), gIn, pctBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, '2 · Cast'),
            h('div', { class: 'vl-ctrl' }, h('label', null, 'Pouring temperature'), tempOut, tempIn),
            h('label', { class: 'vl-small', style: { display: 'flex', gap: '.4rem', alignItems: 'center' } }, stainChk, 'Add SYBR Safe to the agarose'),
            h('label', { class: 'vl-small', style: { display: 'flex', gap: '.4rem', alignItems: 'center', margin: '.2rem 0 .4rem' } }, combChk, 'Insert comb'), castBtn),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, '3 · Tank & buffer'), orientRow, h('div', { style: { marginTop: '.4rem' } }, bufRow)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, '4 · Loading dye (6×)'), h('div', { class: 'vl-row' }, h('span', { class: 'vl-small' }, '10 µL sample +'), dyeIn, h('span', { class: 'vl-small' }, 'µL dye'), dyeBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, '5 · Power supply'), psuLcd,
            h('div', { class: 'vl-ctrl' }, h('label', null, 'Voltage'), vOut, vIn), h('div', { class: 'vl-ctrl' }, h('label', null, 'Run time'), tOut, tIn), runBtn),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, '6 · Imaging'), imgRow)))));

    const curve = charts.lineChart(curveEl, { series: [], x: { label: 'Migration distance (mm)', min: 0, short: 'd' }, y: { label: 'log₁₀(bp)', short: 'log bp' }, height: 220 });

    function preview() {
      const d = dyes(S.pct, S.V, S.t);
      const E = S.V / ELECTRODE_CM;
      psuLcd.textContent = `${S.V} V  ${E.toFixed(1)} V/cm  ${S.t} min\nBPB front ≈ ${(d.bpb * 10).toFixed(0)} mm   XC ≈ ${(d.xc * 10).toFixed(0)} mm   (gel ${GEL_CM * 10} mm)${E > 12 ? '\n⚠ HIGH FIELD — heating' : ''}`;
      tankEl.innerHTML = tankSVG(S, d);
    }
    function refresh() {
      [...pctSeg.children].forEach((b) => b.classList.toggle('on', b.textContent === S.pct + ' %'));
      ws.querySelector('#rng').textContent = `Effective separation ≈ ${RANGE[S.pct][0] >= 1000 ? RANGE[S.pct][0] / 1000 + ' kb' : RANGE[S.pct][0] + ' bp'} – ${RANGE[S.pct][1] / 1000} kb`;
      wellEls.forEach((w, i) => { w.innerHTML = ''; w.append(h('b', null, `Well ${i + 1}`), h('small', null, S.lanes[i] ? (S.lanes[i] === 'L' ? 'ladder' : 'sample ' + S.lanes[i]) : 'empty')); w.classList.toggle('used', !!S.lanes[i]); });
      [...rack.children].forEach((el) => el.classList.toggle('used', S.lanes.includes(el.dataset.k)));
      preview();
      gelBox.innerHTML = S.imaged && S.ran ? gelSVG(S, S.ran, true) : `<div class="vl-empty vl-small">${S.ran ? 'Image the gel to see the bands.' : 'No gel image yet.'}</div>`;
      const lp = S.picks.filter((x) => x.lane === 'L').map((x) => [x.d * 10, Math.log10(x.bp)]);
      const up = S.picks.filter((x) => x.lane !== 'L');
      const fit = currentFit(S);
      const ser = [{ name: 'Ladder bands', points: lp.sort((a, b) => a[0] - b[0]), color: '#93c5fd', line: false }];
      if (fit && lp.length >= 2) { const xs = lp.map((p) => p[0]); const x0 = Math.min(...xs), x1 = Math.max(...xs); ser.push({ name: `Fit: log bp = ${fit.a.toFixed(3)} ${fit.b < 0 ? '−' : '+'} ${Math.abs(fit.b).toFixed(4)}·d`, points: [[x0, fit.a + fit.b * x0], [x1, fit.a + fit.b * x1]], color: '#FBE39B', markers: false }); }
      if (fit && up.length) ser.push({ name: 'Unknown bands (from fit)', points: up.map((x) => [x.d * 10, fit.a + fit.b * x.d * 10]), color: '#c4b5fd', line: false, hollow: true });
      curve.update({ series: ser });
      fitEl.textContent = fit ? `log₁₀(bp) = ${fit.a.toFixed(3)} ${fit.b < 0 ? '−' : '+'} ${Math.abs(fit.b).toFixed(4)} × d(mm)    R² = ${fit.r2.toFixed(3)}` : 'Measure at least 2 ladder bands to fit a line.';
      pickTbl.innerHTML = '';
      pickTbl.append(h('table', { class: 'vl-table' }, h('thead', null, h('tr', null, ['Lane', 'Distance (mm)', 'Ladder size (bp)', 'From curve (bp)'].map((t) => h('th', null, t)))),
        h('tbody', null, S.picks.length ? S.picks.map((x) => h('tr', null, h('td', null, x.lane === 'L' ? 'Ladder' : x.lane), h('td', { class: 'num' }, (x.d * 10).toFixed(1)),
          h('td', { class: 'num' }, x.lane === 'L' ? x.bp : '?'), h('td', { class: 'num' }, fit ? Math.round(10 ** (fit.a + fit.b * x.d * 10)) : '—'))) : h('tr', null, h('td', { colspan: 4, class: 'vl-muted' }, 'Click bands on the gel image.')))));
      status.textContent = `${S.pct} % agarose · ${S.lanes.filter(Boolean).length}/4 loaded${S.ran ? ` · ran ${S.ran.V} V, ${S.ran.t} min` : ''}`;
    }
    refresh();
    return { update: refresh, api: { loadWell, gelBox, focus: (el) => { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); }, gIn, dyeIn, sizeIns, tempIn, stainChk, combChk, vIn, tIn } };
  },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const fit = currentFit(S);
    const cEl = h('div');
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Your gel'), h('div', { html: gelSVG(S, S.ran, false) })),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Standard curve and unknowns'), cEl)));
    const lp = S.picks.filter((x) => x.lane === 'L').map((x) => [x.d * 10, Math.log10(x.bp)]).sort((a, b) => a[0] - b[0]);
    const all = LADDER.map((bp) => [dist(bp, S.pct, S.ran.V, S.ran.t) * 10, Math.log10(bp)]);
    const ser = [{ name: 'All ladder bands (model)', points: all, color: '#64748b', dashed: true }, { name: 'Your measured ladder bands', points: lp, color: '#93c5fd', line: false }];
    if (fit) ser.push({ name: 'Linear fit', points: lp.length ? [[lp[0][0], fit.a + fit.b * lp[0][0]], [lp[lp.length - 1][0], fit.a + fit.b * lp[lp.length - 1][0]]] : [], color: '#FBE39B', markers: false });
    charts.lineChart(cEl, { series: ser, x: { label: 'Migration distance (mm)', min: 0, short: 'd' }, y: { label: 'log₁₀(bp)', short: 'log bp' }, height: 280 });
    const truth = { A: S.unknowns.A[0], B1: Math.max(...S.unknowns.B), B2: Math.min(...S.unknowns.B), C: S.unknowns.C[0] };
    const rows = Object.entries(truth).map(([k, bp]) => {
      const d = dist(bp, S.pct, S.ran.V, S.ran.t) * 10;
      const est = fit ? 10 ** (fit.a + fit.b * d) : NaN;
      return { k, d, est, you: +S.sizes[k] || NaN, bp };
    });
    el.append(h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Sizing table'),
      h('div', { class: 'vl-table-wrap', style: { marginTop: '.5rem' } }, h('table', { class: 'vl-table' },
        h('thead', null, h('tr', null, ['Band', 'Distance (mm)', 'Curve estimate (bp)', 'Your answer (bp)', 'Model true size (bp)', 'Error of curve'].map((t) => h('th', null, t)))),
        h('tbody', null, rows.map((r) => h('tr', null, h('td', null, r.k), h('td', { class: 'num' }, r.d.toFixed(1)), h('td', { class: 'num' }, isFinite(r.est) ? Math.round(r.est) : '—'),
          h('td', { class: 'num' }, isFinite(r.you) ? r.you : '—'), h('td', { class: 'num' }, r.bp), h('td', { class: 'num' }, isFinite(r.est) ? ((r.est / r.bp - 1) * 100).toFixed(1) + ' %' : '—')))))),
      h('div', { class: 'vl-prose vl-small', style: { marginTop: '.6rem' }, html: `<p>The relationship between log₁₀(size) and distance is linear only in the central part of the gel’s range; very large fragments are compressed near the wells and very small ones near the front, so the fit (R² = ${fit ? fit.r2.toFixed(3) : '—'}) is most accurate for bands <b>bracketed by ladder bands</b>. Sample A (≈ 1.46 kb) is the 16S rRNA PCR product from Lab 04.</p>` })));
    return {
      csv: () => ({ filename: 'lab05-gel-sizing.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 05 (agarose mobility model)'],
        ['agarose_percent', S.pct], ['voltage_V', S.ran.V], ['time_min', S.ran.t],
        [], ['lane', 'distance_mm', 'ladder_bp', 'log10_bp'],
        ...S.picks.map((x) => [x.lane, (x.d * 10).toFixed(2), x.lane === 'L' ? x.bp : '', x.lane === 'L' ? Math.log10(x.bp).toFixed(4) : '']),
        [], ['band', 'distance_mm', 'curve_estimate_bp', 'student_answer_bp'],
        ...rows.map((r) => [r.k, r.d.toFixed(2), isFinite(r.est) ? Math.round(r.est) : '', isFinite(r.you) ? r.you : '']),
      ] }),
    };
  },

  troubleshoot: [
    { id: 'smile', title: 'Curved (“smiling”), fuzzy bands',
      scenario: 'A student ran a 1 % mini-gel (10 cm electrode distance) at 200 V for 20 min to save time. Bands curve upward at the edges and look fuzzy.',
      render: (el) => { el.innerHTML = gelSVG({ pct: 1, lanes: ['L', 'A', 'B', 'C'], unknowns: { A: [1465], B: [900, 3000], C: [2000] } }, { V: 200, t: 20 }, false, true); },
      options: ['Too little DNA', 'Excessive voltage → Joule heating, the centre of the gel runs faster than the edges', 'Wrong agarose %', 'Wells at the wrong end'],
      answer: 1, explain: '20 V/cm generates heat; warmer regions have lower viscosity and faster migration, producing curved and diffuse bands.',
      fix: 'Run at 5–10 V/cm (50–100 V for a 10 cm tank).' },
    { id: 'empty', title: 'Ladder visible, sample lanes empty',
      scenario: 'Students loaded samples without loading dye. The ladder (premixed with dye) is visible, the sample lanes are blank.',
      options: ['DNA ran off the gel', 'Without glycerol the samples were not denser than buffer and floated out of the wells', 'Stain was missing', 'Voltage was too low'],
      answer: 1, explain: 'Loading dye contains glycerol or Ficoll so that the sample sinks into the well.',
      fix: 'Mix each sample with 6× loading dye (2 µL per 10 µL) before loading.' },
    { id: 'plasmid', title: 'Uncut plasmid shows three bands',
      scenario: 'An undigested 3 kb plasmid gives bands that run at ≈ 2 kb, ≈ 3 kb and ≈ 6 kb relative to a linear ladder.',
      options: ['The plasmid is contaminated with three other plasmids', 'Supercoiled, linear and nicked (open-circular) forms migrate differently from linear DNA of the same length', 'The ladder is wrong', 'The gel % is wrong'],
      answer: 1, explain: 'Compact supercoiled DNA runs faster than linear DNA of the same size; nicked open circles run slowest. Ladders size only linear fragments accurately.',
      fix: 'Linearise the plasmid with a single-cutting restriction enzyme before sizing.' },
  ],

  challenge: {
    title: 'Size a fragment on a different gel',
    intro: 'A new gel (random % and run conditions) shows the 1 kb ladder and one unknown band. Read the distances, build your own semi-log fit, and estimate the unknown (simulated data). Within ±12 % counts as correct.',
    mount(el, ctx) {
      const { h, charts } = ctx;
      const box = h('div'), fb = h('div');
      const make = () => {
        const R = ctx.rng(Math.floor(Math.random() * 1e9));
        const pct = R.pick([0.7, 1, 1.2]);
        const V = R.pick([80, 100, 120]), t = R.pick([35, 45, 55]);
        const [lo, hi] = RANGE[pct];
        const unk = Math.round(Math.max(600, lo * 1.4) + R() * (Math.min(6000, hi / 2) - Math.max(600, lo * 1.4)));
        const lad = LADDER.map((bp) => ({ bp, d: +(dist(bp, pct, V, t) * 10 * (1 + R.normal(0, 0.008))).toFixed(1) })).filter((x) => x.d < GEL_CM * 10);
        const du = +(dist(unk, pct, V, t) * 10).toFixed(1);
        box.innerHTML = ''; fb.innerHTML = '';
        const chartEl = h('div');
        const inp = h('input', { class: 'vl-input mono', type: 'number', placeholder: 'bp', style: { width: '110px' } });
        box.append(h('div', { class: 'vl-small', style: { marginBottom: '.4rem' } }, `${pct} % agarose · ${V} V · ${t} min · unknown band at `, h('b', null, du + ' mm')),
          h('div', { class: 'vl-table-wrap' }, h('table', { class: 'vl-table' }, h('thead', null, h('tr', null, h('th', null, 'Ladder (bp)'), ...lad.map((x) => h('th', { class: 'num' }, x.bp)))),
            h('tbody', null, h('tr', null, h('td', null, 'Distance (mm)'), ...lad.map((x) => h('td', { class: 'num' }, x.d)))))),
          chartEl,
          h('div', { class: 'vl-row' }, h('span', { class: 'vl-small' }, 'Unknown size'), inp, h('button', { class: 'vl-btn sm primary', onclick: () => {
            ctx.attempt();
            const ok = Math.abs(+inp.value - unk) / unk <= 0.12;
            fb.innerHTML = '';
            fb.append(h('div', { class: `vl-fb ${ok ? 'ok' : 'err'}`, html: ok ? `<b>Correct.</b> True size ${unk} bp.` : 'Not within 12 %. Use the two ladder bands that bracket the unknown and interpolate on a log scale.' }));
            if (ok) ctx.solved();
          } }, 'Check')));
        charts.lineChart(chartEl, { series: [{ name: 'Ladder', points: lad.map((x) => [x.d, Math.log10(x.bp)]), color: '#93c5fd' }], vlines: [{ v: du, label: 'unknown' }], x: { label: 'Distance (mm)', min: 0, short: 'd' }, y: { label: 'log₁₀(bp)', short: 'log bp' }, height: 200 });
      };
      el.append(box, fb, h('div', { style: { marginTop: '.5rem' } }, h('button', { class: 'vl-btn sm ghost', onclick: make }, '↻ New gel')));
      make();
    },
  },

  quiz: [
    { type: 'mcq', q: 'Towards which electrode does DNA migrate, and why?',
      options: ['The negative electrode, because DNA is positively charged', 'The positive electrode (anode), because the phosphate backbone is negatively charged', 'Either, depending on size', 'Neither; it moves by diffusion'],
      answer: 1, explain: 'Each phosphate carries a negative charge, so DNA moves toward the anode (“run to red”).' },
    { type: 'mcq', q: 'Why do fragments of different length separate even though their charge-to-mass ratio is nearly the same?',
      options: ['Longer DNA carries more charge per base', 'The agarose matrix acts as a sieve, retarding larger molecules more', 'Smaller fragments are heavier', 'The buffer binds large fragments'],
      answer: 1, explain: 'Separation results from sieving through the gel pores, not from differences in charge density.' },
    { type: 'calc', q: 'How many grams of agarose are needed for 150 mL of a 1.2 % (w/v) gel?',
      options: ['0.18 g', '1.2 g', '1.8 g', '12 g'],
      answer: 2, explain: '1.2 g per 100 mL → 1.2 × 1.5 = 1.8 g.' },
    { type: 'data', q: 'On your standard curve, log₁₀(bp) = 4.20 − 0.0250 × d (mm). An unknown band is at 32 mm. What is its size?',
      options: ['≈ 250 bp', '≈ 2,500 bp', '≈ 3,400 bp', '≈ 15,800 bp'],
      answer: 1, explain: 'log bp = 4.20 − 0.80 = 3.40 → 10³·⁴ ≈ 2,512 bp.' },
    { type: 'mcq', q: 'To separate fragments of 100 and 150 bp, you should use…',
      options: ['0.5 % agarose', '0.8 % agarose', '2 % agarose (or a polyacrylamide gel)', 'Any concentration — size does not matter'],
      answer: 2, explain: 'Higher agarose percentages (smaller pores) resolve small fragments; very small differences may need polyacrylamide.' },
    { type: 'troubleshoot', q: 'After a run, no bands at all are visible — not even the ladder — but the dye fronts moved normally. Most likely cause?',
      options: ['The wells were at the wrong end', 'The gel was not stained (no DNA stain in gel or post-stain)', 'The voltage was too low', 'Too much DNA'],
      answer: 1, explain: 'Tracking dyes are coloured and visible without stain, but DNA is invisible until stained with SYBR Safe, ethidium bromide, etc.' },
    { type: 'interpret', q: 'Bromophenol blue has run 60 mm on an 80 mm 1 % gel. Approximately which DNA size co-migrates with it?',
      options: ['≈ 50 bp', '≈ 300 bp', '≈ 4 kb', '≈ 20 kb'],
      answer: 1, explain: 'In 1 % agarose bromophenol blue runs with fragments of roughly 300 bp; xylene cyanol with ≈ 4 kb (values depend on gel % and buffer).' },
    { type: 'mcq', q: 'Why must the ladder be run in the same gel as the unknowns?',
      options: ['It stains the unknowns', 'Mobility depends on gel %, buffer, voltage and time, so only a ladder run under identical conditions gives a valid standard curve', 'It prevents smiling', 'It is required for the current to flow'],
      answer: 1, explain: 'A standard curve is valid only for the conditions under which it was produced.' },
  ],
};

export function currentFit(S) {
  const lp = S.picks.filter((x) => x.lane === 'L').map((x) => [x.d * 10, Math.log10(x.bp)]);
  return lp.length >= 2 ? linfit(lp) : null;
}

function tankSVG(S, d) {
  const placed = !!S.orient, rev = S.orient === 'pos';
  const buf = S.buffer ? (S.buffer === 'water' ? 'rgba(186,230,253,.15)' : 'rgba(125,211,252,.28)') : 'none';
  const gx = 90, gw = 260, gy = 30, gh = 110;
  const wellX = rev ? gx + gw - 18 : gx + 10;
  const dir = rev ? -1 : 1;
  const sc = gw / (GEL_CM + 0.6);
  const ran = !!S.ran;
  const dd = ran ? dyes(S.pct, S.ran.V, S.ran.t) : d;
  const show = ran || S.lanes.some(Boolean);
  return `<svg class="vl-scene" viewBox="0 0 440 170" role="img" aria-label="Electrophoresis tank seen from above">
  <rect x="8" y="10" width="424" height="150" rx="12" fill="#1f2937" stroke="#4b5563"/>
  <rect x="20" y="20" width="400" height="130" rx="8" fill="${buf}"/>
  <rect x="24" y="22" width="10" height="126" rx="3" fill="#111"/><text x="44" y="88" fill="#e5e7eb" font-size="18" font-weight="800">−</text>
  <rect x="406" y="22" width="10" height="126" rx="3" fill="#dc2626"/><text x="388" y="88" fill="#fca5a5" font-size="18" font-weight="800">+</text>
  ${placed || S.cast ? `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" rx="4" fill="rgba(240,240,220,.25)" stroke="#cbd5e1"/>` : '<text x="220" y="90" text-anchor="middle" fill="#9ca3af" font-size="12">no gel</text>'}
  ${placed || S.cast ? [0, 1, 2, 3].map((i) => `<rect x="${wellX}" y="${gy + 14 + i * 24}" width="7" height="16" fill="${S.lanes[i] ? '#6d28d9' : '#0f172a'}" opacity=".85"/>`).join('') : ''}
  ${show && placed ? [0, 1, 2, 3].filter((i) => S.lanes[i]).map((i) => {
    const y = gy + 14 + i * 24;
    const xb = wellX + 3 + dir * dd.bpb * sc, xx = wellX + 3 + dir * dd.xc * sc;
    return ran ? `<rect x="${xb - 2}" y="${y + 2}" width="5" height="12" fill="#1e40af"/><rect x="${xx - 2}" y="${y + 2}" width="5" height="12" fill="#0e7490" opacity=".9"/>` : '';
  }).join('') : ''}
  ${!ran && placed && S.lanes.some(Boolean) ? `<text x="220" y="158" text-anchor="middle" fill="#9ca3af" font-size="10">Predicted after run: BPB ${(d.bpb * 10).toFixed(0)} mm · XC ${(d.xc * 10).toFixed(0)} mm (of ${GEL_CM * 10} mm)</text>` : ''}
  ${ran ? `<text x="220" y="158" text-anchor="middle" fill="#9ca3af" font-size="10">dark blue = bromophenol blue · teal = xylene cyanol</text>` : ''}
</svg>`;
}

export function gelSVG(S, run, clickable, smile = false) {
  const H = 330, top = 30, pxcm = (H - top - 14) / GEL_CM;
  const lanes = S.lanes;
  const lw = 46, gap = 18, x0 = 58;
  const W = x0 + lanes.length * (lw + gap) + 10;
  const bw = bandWidth(run.V, run.t) * pxcm;
  const heat = Math.max(0, run.V / ELECTRODE_CM - 10);
  const stained = S.cast ? S.cast.stain !== false || S.imaged : true;
  let out = '';
  lanes.forEach((ln, i) => {
    if (!ln) return;
    const x = x0 + i * (lw + gap);
    out += `<rect x="${x}" y="${top - 10}" width="${lw}" height="8" fill="#1f2937"/>`;
    const sizes = ln === 'L' ? LADDER : (S.unknowns[ln] || []);
    sizes.forEach((bp) => {
      const d = dist(bp, S.pct, run.V, run.t);
      if (d > GEL_CM) return;
      const y = top + d * pxcm;
      const bright = ln === 'L' ? (bp === 3000 ? 1 : 0.7) : 0.9;
      const curve = smile || heat > 0 ? Math.min(14, (heat + (smile ? 10 : 0)) * 0.9) : 0;
      out += `<path ${clickable ? `data-lane="${ln}" data-bp="${bp}" data-d="${d.toFixed(4)}" class="hot" style="cursor:crosshair"` : ''} d="M${x} ${y - curve * 0.6} Q${x + lw / 2} ${y + curve * 0.4} ${x + lw} ${y - curve * 0.6} L${x + lw} ${y - curve * 0.6 + bw} Q${x + lw / 2} ${y + curve * 0.4 + bw} ${x} ${y - curve * 0.6 + bw} Z" fill="#fdba74" opacity="${stained ? bright : 0}" ${heat > 2 || smile ? 'filter="url(#blur)"' : ''}/>`;
      if (clickable) out += `<rect data-lane="${ln}" data-bp="${bp}" data-d="${d.toFixed(4)}" x="${x}" y="${y - 5}" width="${lw}" height="${bw + 10}" fill="transparent" class="hot" style="cursor:crosshair"><title>Click to measure</title></rect>`;
      const pk = clickable && S.picks?.some((p) => p.lane === ln && p.bp === bp);
      if (pk) out += `<circle cx="${x + lw + 6}" cy="${y + bw / 2}" r="3" fill="#22c55e"/>`;
    });
    out += `<text x="${x + lw / 2}" y="${H - 2}" text-anchor="middle" fill="#cbd5e1" font-size="11">${ln === 'L' ? 'Ladder' : ln}</text>`;
  });
  // mm ruler
  let ruler = '';
  for (let mm = 0; mm <= GEL_CM * 10; mm += 10) ruler += `<line x1="40" x2="48" y1="${top + mm / 10 * pxcm}" y2="${top + mm / 10 * pxcm}" stroke="#64748b"/><text x="36" y="${top + mm / 10 * pxcm + 3}" text-anchor="end" fill="#64748b" font-size="9">${mm}</text>`;
  return `<svg class="vl-scene" viewBox="0 0 ${W} ${H + 8}" style="max-width:${W * 1.35}px;margin:0 auto" role="img" aria-label="Stained agarose gel image; ladder in lane ${lanes.indexOf('L') + 1}">
  <defs><filter id="blur"><feGaussianBlur stdDeviation="1.6"/></filter></defs>
  <rect x="0" y="0" width="${W}" height="${H + 8}" rx="10" fill="#0b0f19"/>
  <text x="8" y="14" fill="#64748b" font-size="9">mm</text>${ruler}${out}
</svg>`;
}

/* =====================================================================
   3D bench — balance, molten agarose, casting tray, tank, power supply,
   blue-light imager. Bands on the 3D gel image can be clicked to measure.
   ===================================================================== */
const WELL_X = [-0.0117, -0.0039, 0.0039, 0.0117];
export const bench3d = {
  views: {
    bench: { label: 'Bench', pos: [0.15, 0.62, 0.95], target: [0.15, 0.05, -0.06] },
    cast: { label: 'Casting', pos: [-0.38, 0.4, 0.42], target: [-0.38, 0.04, -0.04] },
    tank: { label: 'Tank', pos: [0.2, 0.36, 0.2], target: [0.2, 0.03, -0.1] },
    imager: { label: 'Gel image', pos: [0.72, 0.36, 0.14], target: [0.72, 0.04, -0.08] },
  },
  shelf: [['Agarose LE', '#9a6700'], ['TAE 50×', '#0969da'], ['SYBR Safe', '#1a7f37'], ['6× loading dye', '#8250df'], ['1 kb ladder', '#cf222e']],
  targets: { percent: 'balance', cast: 'molten', orient: 'tray', buffer: 'buf_tae1', dye: 'dye', load: (s) => s.lanes.includes('L') ? ('s_' + (['A', 'B', 'C'].find((k) => !s.lanes.includes(k)) || 'A')) : 's_L',
    run: 'psu', image: 'imager', curve: 'gelimg', size: 'gelimg' },
  async build(B, ctx, api) {
    const M = await import('../models3d.js');
    const { THREE, MD } = await import('../bench3d.js');
    const S = () => ctx.state;
    // balance + agarose
    const bal = MD.balance(); bal.userData.shield = null;
    B.add('balance', bal, { x: -0.6, z: -0.1, label: 'Analytical balance — choose the gel % and weigh the agarose', tap: (pt, scr) => balMenu(scr) });
    const aga = MD.bottle({ label: 'Agarose', sub: 'molecular biology grade', color: '#9a6700', capColor: 0xb7791f, scale: 0.55 });
    aga.userData.liquid.set(0); B.add('agarose', aga, { x: -0.6, z: 0.15, label: 'Agarose powder', tap: (pt, scr) => balMenu(scr) });
    function balMenu(scr) {
      B.menu('Agarose gel — 50 mL in 1× TAE', [
        ...Object.keys(RANGE).map((k) => ({ label: `${k} % (w/v)${+k === S().pct ? ' ✓' : ''}`, keep: true, fn: () => { B.press(new RegExp(`^${k.replace('.', '\\.')} %$`)); balMenu(scr); } })),
        { label: '⌨ Enter the mass to weigh (g)…', fn: () => api.focus(api.gIn) },
        { label: `⚖ Weigh ${api.gIn.value || '?'} g`, fn: () => B.press('Weigh agarose') }], scr);
    }
    // molten agarose flask
    const fl = M.erlenmeyer({ label: 'Agarose 50 mL', liquid: 0xf4f1e4, level: 0.4, foam: false });
    B.add('molten', fl, { x: -0.36, z: -0.18, label: 'Molten agarose — tap to cool, add stain and pour', tap: (pt, scr) => castMenu(scr) });
    function castMenu(scr) {
      const t = +api.tempIn.value;
      B.menu(`Molten agarose · ${t} °C`, [
        { label: '❄ Let cool 5 °C', keep: true, fn: () => { B.setField(api.tempIn, Math.max(35, t - 5)); castMenu(scr); } },
        { label: '🔥 Reheat 5 °C', keep: true, fn: () => { B.setField(api.tempIn, Math.min(95, t + 5)); castMenu(scr); } },
        { label: `SYBR Safe (1:10,000): <b>${api.stainChk.checked ? 'added' : 'not added'}</b> — toggle`, keep: true, fn: () => { api.stainChk.click(); castMenu(scr); } },
        { label: `Comb: <b>${api.combChk.checked ? 'in the tray' : 'not inserted'}</b> — toggle`, keep: true, fn: () => { api.combChk.click(); castMenu(scr); } },
        { label: '⤵ Pour into the casting tray', fn: pour }], scr);
    }
    async function pour() {
      const f = B.get('molten');
      await B.place('molten', { x: -0.33, y: 0.06, z: 0.06, dur: 400, setHome: false });
      await B.animate(500, (k) => { f.rotation.z = k * 1.3; });
      B.press('Pour gel');
      await B.animate(300, (k) => { f.rotation.z = 1.3 * (1 - k); });
      await B.goHome('molten');
    }
    // casting tray + comb
    const tray = MD.castingTray();
    const cmb = MD.comb(); tray.userData.anchors[0].add(cmb); tray.userData.comb = cmb;
    B.add('tray', tray, { x: -0.36, z: 0.14, label: 'Casting tray — drag into the tank (or tap) to place the gel', drag: true, liftY: 0.08,
      tap: (pt, scr) => orientMenu(scr) });
    function orientMenu(scr) {
      B.menu('Place the gel in the tank', [
        { label: 'Wells at the black (−) end', fn: () => orient('neg') },
        { label: 'Wells at the red (+) end', fn: () => orient('pos') }], scr);
    }
    async function orient(w) {
      if (!S().cast) { B.press('Wells at black'); return; }
      B.press(w === 'neg' ? 'Wells at black' : 'Wells at red');
    }
    // tank + buffers
    const tank = MD.gelChamber();
    B.add('tank', tank, { x: 0.2, z: -0.1, label: 'Electrophoresis tank (black − at the back, red + at the front)', tap: (pt, scr) => tankMenu(scr),
      drop: (f, scr) => { if (f === 'tray') orientMenu(scr); else if (f.startsWith('buf_')) B.press(BUF[f.slice(4)]); else if (f.startsWith('s_')) wellMenu(f.slice(2), scr); return false; },
      accept: (f) => f === 'tray' || f.startsWith('buf_') || f.startsWith('s_') });
    function tankMenu(scr) {
      if (!ctx.isDone('orient')) return orientMenu(scr);
      if (!ctx.isDone('buffer')) return B.menu('Fill the tank with…', Object.entries(BUF).map(([k, l]) => ({ label: l, fn: () => B.press(l) })), scr);
      B.menu('Load a well', ['L', 'A', 'B', 'C'].filter((k) => !S().lanes.includes(k)).map((k) => ({ label: k === 'L' ? '1 kb ladder' : 'Sample ' + k, fn: () => wellMenu(k, scr) })), scr);
    }
    function wellMenu(k, scr) { B.menu(`Load ${k === 'L' ? 'ladder' : 'sample ' + k} into…`, [0, 1, 2, 3].map((i) => ({ label: `Well ${i + 1}${S().lanes[i] ? ' (loaded)' : ''}`, disabled: !!S().lanes[i], fn: () => load(i, k) })), scr); }
    async function load(i, k) {
      const tb = B.get('s_' + k);
      const n0 = S().lanes.filter(Boolean).length;
      api.loadWell(i, k);
      if (S().lanes.filter(Boolean).length > n0 && tb) { tb.visible = true; B.pulse('tank'); }
    }
    const BUF = { water: 'Distilled water', tae1: '1× TAE', tae10: '10× TAE' };
    Object.entries(BUF).forEach(([k, l], i) => {
      const b = MD.bottle({ label: l, sub: k === 'water' ? 'Type II' : 'running buffer', color: k === 'tae10' ? '#9a3412' : k === 'tae1' ? '#0969da' : '#57606a', capColor: 0x334155, scale: 0.55 });
      b.userData.liquid.set(400000, '#eef5fb');
      B.add('buf_' + k, b, { x: -0.06 + i * 0.07, z: -0.27, label: `${l} — drag into the tank (or tap) to fill it`, drag: true, liftY: 0.12, tap: () => B.press(l) });
    });
    // loading dye + samples
    const rk = MD.tubeRack(5, 1); B.add('srack', rk, { x: 0.02, z: 0.16, hit: false });
    const dye = MD.microTube({ capColor: 0x3b5bdb, capLabel: '6×' }); dye.userData.liquid.set(400, '#3b5bdb');
    B.add('dye', dye, { parent: rk.userData.anchors[0], label: '6× loading dye (glycerol, bromophenol blue, xylene cyanol) — tap to add to the 10 µL samples', minSize: 0.022,
      tap: (pt, scr) => B.menu('Add 6× dye to each 10 µL sample', [
        { label: '⌨ Enter the volume (µL)…', fn: () => api.focus(api.dyeIn) },
        { label: `▶ Add ${api.dyeIn.value || '?'} µL`, fn: () => B.press('Add dye') }], scr) });
    ['L', 'A', 'B', 'C'].forEach((k, i) => {
      const t = MD.microTube({ capColor: k === 'L' ? 0x93c5fd : 0xc4b5fd, capLabel: k });
      t.userData.liquid.set(10, '#e7ecf3');
      B.add('s_' + k, t, { parent: rk.userData.anchors[i + 1], label: `${k === 'L' ? '1 kb DNA ladder' : 'Sample ' + k} — drag into the tank to load a well`, drag: true, liftY: 0.08, minSize: 0.022,
        tap: (pt, scr) => wellMenu(k, scr) });
    });
    // wells as their own targets on the tray
    WELL_X.forEach((x, i) => {
      const w = new THREE.Group(); w.position.set(x, 0.007, -0.04);
      w.add(M.mesh(new THREE.BoxGeometry(0.006, 0.004, 0.003), new THREE.MeshBasicMaterial({ color: 0x0b1220, transparent: true, opacity: 0.25 })));
      tray.add(w);
      B.add('well' + i, w, { keep: true, label: `Well ${i + 1}`, pad: 0.004, minSize: 0.008, accept: (f) => f.startsWith('s_'), drop: (f) => { load(i, f.slice(2)); return false; },
        tap: (pt, scr) => B.menu(`Well ${i + 1}`, ['L', 'A', 'B', 'C'].filter((k) => !S().lanes.includes(k)).map((k) => ({ label: k === 'L' ? '1 kb ladder' : 'Sample ' + k, fn: () => load(i, k) })), scr) });
    });
    // power supply
    const ps = MD.powerSupply();
    B.add('psu', ps, { x: 0.43, z: 0.12, label: 'Power supply — set voltage and time, then run', tap: (pt, scr) => psMenu(scr) });
    function psMenu(scr) {
      const s = S(); const d = dyes(s.pct, s.V, s.t);
      B.menu(`Power supply · ${s.V} V (${(s.V / ELECTRODE_CM).toFixed(0)} V/cm) · ${s.t} min — BPB front ≈ ${(d.bpb * 10).toFixed(0)}/${GEL_CM * 10} mm`, [
        { label: 'Voltage −10 V', keep: true, fn: () => { B.setField(api.vIn, s.V - 10); psMenu(scr); } },
        { label: 'Voltage +10 V', keep: true, fn: () => { B.setField(api.vIn, s.V + 10); psMenu(scr); } },
        { label: 'Time −5 min', keep: true, fn: () => { B.setField(api.tIn, s.t - 5); psMenu(scr); } },
        { label: 'Time +5 min', keep: true, fn: () => { B.setField(api.tIn, s.t + 5); psMenu(scr); } },
        { label: '⚡ Connect leads & run', fn: runGel }], scr);
    }
    async function runGel() {
      const ok0 = !!S().ran; const key0 = JSON.stringify(S().ran);
      B.press('⚡ Run');
      if (JSON.stringify(S().ran) === key0 && ok0 === !!S().ran) return;
      const bub = tank.userData.bubbles; bub.visible = true;
      ps.userData.display.update({ v: S().V, ma: Math.round(S().V * 0.6), time: `${S().t}:00`, on: true });
      await B.animate(1800, (k) => { bub.children.forEach((b) => { const u = b.userData; const ph = (k * 6 + u.s) % 1; b.position.set(u.x, 0.006 + ph * 0.03, u.z); b.scale.setScalar(u.z > 0 ? 0.6 : 1); }); });
      bub.visible = false; B.refresh();
    }
    // imager + clickable gel image + laptop
    const tr = MD.transilluminator();
    B.add('imager', tr, { x: 0.72, z: -0.08, label: 'Gel documentation — choose the light source to image the gel', tap: (pt, scr) => B.menu('Image the gel with…', [
      { label: '🔵 Blue-light transilluminator (470 nm)', fn: () => image('Blue-light') },
      { label: 'UV transilluminator + face shield', fn: () => image('UV + face shield') },
      { label: 'UV transilluminator, no shield', fn: () => image('UV, no shield') }], scr) });
    async function image(b) {
      B.press(b);
    }
    const cv = document.createElement('canvas'); cv.width = 400; cv.height = 400;
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const img = M.mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), -0.045, 0.0535, 0.0);
    img.rotation.x = -Math.PI / 2;
    const gimg = new THREE.Group(); gimg.add(img); tr.add(gimg); gimg.visible = false;
    B._gimg = { cv, tex, img, key: '', box: null };
    B.add('gelimg', gimg, { keep: true, label: 'Gel image — click a band to measure its migration distance', pad: 0.002, tap: (pt) => {
      const g = B._gimg; if (!g.box) return;
      const lp = g.img.worldToLocal(pt.clone()); // plane local: x∈[-.05,.05], y∈[-.05,.05]
      const u = lp.x / 0.1 + 0.5, v = 0.5 - lp.y / 0.1;
      const [ox, oy, sw, sh, vw, vh] = g.box; const X = (u * 400 - ox) / sw * vw, Y = (v * 400 - oy) / sh * vh;
      const hits = [...api.gelBox.querySelectorAll('rect[data-bp]')].filter((r) => { const x = +r.getAttribute('x'), y = +r.getAttribute('y'); return X >= x - 3 && X <= x + +r.getAttribute('width') + 3 && Y >= y && Y <= y + +r.getAttribute('height'); });
      if (!hits.length) return B.toast('info', 'No band here', 'Click directly on a band.');
      hits.sort((a, b) => Math.abs(+a.getAttribute('y') + +a.getAttribute('height') / 2 - Y) - Math.abs(+b.getAttribute('y') + +b.getAttribute('height') / 2 - Y));
      hits[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    } });
    const lap = M.laptop();
    B.add('laptop', lap, { x: 1.0, z: 0.05, rotY: -0.7, label: 'Analysis laptop — standard curve and fragment sizes', tap: () => api.focus(api.sizeIns.A) });
    B.ready = true; B.refresh();
  },
  update(B, S, ctx, api) {
    if (!B.ready) return;
    const o = B.objects.tray, want = S.imaged ? B.get('imager').userData.anchors[0] : S.orient ? B.get('tank').userData.anchors[0] : null;
    if (want && o.home.parent !== want && !B._placing) { B._placing = true; B.place('tray', { parent: want, x: S.imaged ? 0.06 : 0, y: 0, z: 0, rotY: 0, dur: B._settled ? 550 : 0 }).then(() => { B._placing = false; }); }
    B._settled = true;
    const bal = B.get('balance');
    bal.userData.display.update(`${(+api.gIn.value || 0).toFixed(4)} g`);
    const fl = B.get('molten'); fl.visible = ctx.isDone('percent') && !S.cast;
    fl.userData.setLevel?.(0.4);
    const tray = B.get('tray');
    const gel = tray.userData.gel;
    gel.visible = !!S.cast; gel.scale.y = 0.006; gel.position.y = 0.006; tray.userData.gelMat.opacity = 0.7;
    const viewing = !!S.imaged;
    tray.userData.gelMat.color.set(viewing ? 0x1a1208 : 0xffffff);
    tray.userData.comb.visible = !S.cast;
    const tank = B.get('tank'), buf = tank.userData.buffer;
    buf.visible = !!S.buffer && !S.imaged; buf.scale.y = 0.034; buf.position.y = 0.002 + 0.017;
    buf.material.color.set(S.buffer === 'tae10' ? 0x9fb7cf : 0x6fa7d6);
    ['L', 'A', 'B', 'C'].forEach((k) => { const t = B.get('s_' + k); if (t) t.userData.liquid.set(S.dye ? 12 : 10, S.dye ? '#5b6ee8' : '#e7ecf3'); });
    WELL_X.forEach((x, i) => { const w = B.get('well' + i); w.visible = !!S.cast && !S.imaged; w.children[0].material.color.set(S.lanes[i] ? 0x3b5bdb : 0x0b1220); w.children[0].material.opacity = S.lanes[i] ? 0.9 : 0.25; });
    B.get('psu').userData.display.update({ v: S.V, ma: 0, time: `${S.t}:00`, on: false });
    const tr = B.get('imager');
    tr.userData.glassMat.emissiveIntensity = S.imaged ? 0.8 : 0; tr.userData.light.intensity = S.imaged ? 0.25 : 0; tr.userData.shield.rotation.x = -1.25;
    const g = B._gimg; B.get('gelimg').visible = !!(S.imaged && S.ran);
    if (S.imaged && S.ran) {
      const key = JSON.stringify([S.lanes, S.ran, S.pct, S.picks.length, S.cast?.stain]);
      if (key !== g.key) {
        g.key = key;
        let svg = gelSVG(S, S.ran, true); if (!svg.includes('xmlns=')) svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
        const vb = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); const vw = +vb[1], vh = +vb[2];
        const im = new Image();
        im.onload = () => { const c = g.cv.getContext('2d'); c.fillStyle = '#0b0f19'; c.fillRect(0, 0, 400, 400); const k = Math.min(400 / vw, 400 / vh); const sw = vw * k, sh = vh * k, ox = (400 - sw) / 2, oy = (400 - sh) / 2; c.drawImage(im, ox, oy, sw, sh); g.box = [ox, oy, sw, sh, vw, vh]; g.tex.needsUpdate = true; };
        im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      }
    }
    B.tag('psu', S.ran ? `ran ${S.ran.V} V · ${S.ran.t} min` : '', { dy: 0.03 });
  },
};
