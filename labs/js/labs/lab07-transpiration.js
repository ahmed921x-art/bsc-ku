// =====================================================================
//  LAB 07 — Transpiration and the bubble potometer
//  Model (educational simulation):
//   • Transpiration E = g·VPD/P  (mol m⁻² s⁻¹), P = 101.3 kPa.
//   • g = 1/(1/gs + 1/gb): stomatal conductance in series with the leaf
//     boundary layer.  gs = 0.02 + 0.30·I/(I+150) (stomata close in darkness
//     and partially at very low humidity); gb = 0.147·√(u/d), leaf width
//     d = 0.05 m (Campbell & Norman 1998).
//   • VPD = es(T)·(1 − RH), es from the Tetens equation (as in FAO-56).
//   • Stomata of this dicot shoot are ≈ 85 % on the lower (abaxial) leaf
//     surface; petroleum jelly blocks the stomata of the coated surface;
//     cuticular conductance ≈ 0.008 mol m⁻² s⁻¹ remains.
//   • Water uptake ≈ transpiration at steady state; the bubble moves
//     L = V/(πr²) along a capillary of radius 0.5 mm.
// =====================================================================

const R_MM = 0.5;                         // capillary radius (mm)
const CAP_MM = 150;                       // usable capillary length
const AREA_CM2 = 145;                     // total leaf area of the shoot
export const es = (T) => 0.6108 * Math.exp((17.27 * T) / (T + 237.3)); // kPa
export function transp({ light = true, wind = 0.1, rh = 0.5, T = 25, coat = 'none' }) {
  const I = light ? 400 : 0;
  let gs = 0.02 + 0.30 * I / (I + 150);
  if (rh < 0.35) gs *= 0.85;                                  // partial closure in very dry air
  const frac = { none: 1, upper: 0.85, lower: 0.15, both: 0 }[coat];
  gs = gs * frac + 0.008;                                     // + cuticular
  const gb = 0.147 * Math.sqrt(Math.max(0.05, wind) / 0.05);
  const g = 1 / (1 / gs + 1 / gb);
  const vpd = es(T) * (1 - rh);
  const E = g * vpd / 101.3;                                  // mol m⁻² s⁻¹
  const ulMin = E * (AREA_CM2 / 1e4) * 18.015 * 1000 * 60;    // µL min⁻¹ (1 g = 1000 µL)
  return { gs, gb, g, vpd, E, ulMin, mmMin: ulMin / (Math.PI * R_MM ** 2) };
}
const WIND = { 0.1: 'still air', 1: 'fan — low (1 m/s)', 3: 'fan — high (3 m/s)' };
const RH = { 0.3: '30 %', 0.5: '50 %', 0.8: '80 %', 0.95: '95 % (plastic bag)' };
const STD = { light: true, wind: 0.1, rh: 0.5, T: 25, coat: 'none' };
const condKey = (c) => `${c.light ? 'light' : 'dark'}|${c.wind}|${c.rh}|${c.T}|${c.coat}`;
const condLabel = (c) => {
  const p = [];
  if (!c.light) p.push('dark'); if (c.wind !== 0.1) p.push(WIND[c.wind]); if (c.rh !== 0.5) p.push('RH ' + RH[c.rh]); if (c.T !== 25) p.push(c.T + ' °C');
  if (c.coat !== 'none') p.push('Vaseline: ' + c.coat + (c.coat === 'both' ? ' surfaces' : ' surface'));
  return p.length ? p.join(', ') : 'standard (light, still air, RH 50 %, 25 °C)';
};

export default {
  get bench3d() { return bench3d; },
  intro: {
    objective: 'Assemble a bubble potometer, measure the rate of water uptake by a leafy shoot, and investigate how light, air movement, humidity, temperature and the distribution of stomata affect transpiration.',
    objectives: [
      'Assemble a potometer under water so that the water column is continuous and airtight.',
      'Calculate the volume of water taken up from bubble movement using V = πr²L.',
      'Measure the effect of environmental factors on transpiration, with replicates and controls.',
      'Use petroleum jelly to compare transpiration through the upper and lower leaf surfaces.',
      'Explain the results using vapour-pressure deficit, stomatal and boundary-layer conductance.',
    ],
    background: `
      <p><b>Transpiration</b> is the evaporation of water from leaves, mostly through <b>stomata</b>. Evaporation lowers the water potential in the leaf,
      pulling water up the xylem as a cohesive column (cohesion–tension theory). A <b>potometer</b> measures the rate of <b>water uptake</b> by a cut shoot;
      at steady state this is approximately equal to the rate of transpiration (a small amount is used in growth and photosynthesis).</p>
      <p>The driving force is the <b>vapour-pressure deficit (VPD)</b> between the saturated air inside the leaf and the surrounding air:
      VPD = e<sub>s</sub>(T)·(1 − RH). Warm, dry air has a large VPD. Water vapour must diffuse through the stomatal pores and then through the still
      <b>boundary layer</b> of air next to the leaf; wind thins the boundary layer. Light opens stomata; darkness closes them.</p>
      <p>In most dicotyledons the majority of stomata are on the <b>lower (abaxial) surface</b>. Coating one surface with petroleum jelly blocks its stomata,
      revealing how much each surface contributes.</p>`,
    concepts: [
      ['Potometer', 'Apparatus measuring the water uptake of a cut shoot by the movement of an air bubble or meniscus in a capillary.'],
      ['Vapour-pressure deficit', 'Difference between saturation and actual vapour pressure of air; the “drying power” of the air.'],
      ['Stomatal conductance (gs)', 'Ease with which water vapour diffuses through stomata; rises as stomata open.'],
      ['Boundary layer', 'Layer of still air at the leaf surface; thinner in wind, so conductance increases.'],
      ['Cohesion–tension', 'Water is pulled up the xylem by evaporation from leaves, held together by hydrogen bonding.'],
    ],
    equipment: ['Leafy shoot (dicot)', 'Bubble potometer with capillary (r = 0.5 mm), reservoir and tap', 'Large sink/bowl of water for assembly', 'Petroleum jelly (Vaseline)', 'Lamp, electric fan, transparent plastic bag', 'Thermometer and hygrometer', 'Stopwatch, ruler'],
    safety: ['Keep electrical equipment (fan, lamp) away from water.', 'Cut away from the body when trimming stems.', 'Glass capillaries are fragile — insert them into tubing gently with lubrication.'],
    simNote: 'Bubble distances are calculated from a physical model of leaf transpiration (VPD, stomatal and boundary-layer conductance) with measurement noise. They follow real trends but are simulated, not measured.',
  },
  references: [
    { cite: 'Hetherington AM, Woodward FI (2003). The role of stomata in sensing and driving environmental change. Nature 424: 901–908.', url: 'https://doi.org/10.1038/nature01843' },
    { cite: 'Campbell GS, Norman JM (1998). An Introduction to Environmental Biophysics, 2nd ed. Springer — Ch. 7 (boundary-layer conductance) and Ch. 12 (transpiration).', url: 'https://doi.org/10.1007/978-1-4612-1626-1' },
    { cite: 'Allen RG, Pereira LS, Raes D, Smith M (1998). Crop evapotranspiration — FAO Irrigation and Drainage Paper 56. FAO, Rome (saturation vapour pressure, Eq. 11).', url: 'https://www.fao.org/4/x0490e/x0490e00.htm' },
    { cite: 'Taiz L, Zeiger E, Møller IM, Murphy A (2015). Plant Physiology and Development, 6th ed. Sinauer — Ch. 4, Water balance of plants.' },
    { cite: 'Clark MA, Douglas M, Choi J (2018). Biology 2e. OpenStax — Ch. 30.5 Transport of water and solutes in plants.', url: 'https://openstax.org/details/books/biology-2e' },
  ],

  initialState() {
    return { seed: Math.floor(Math.random() * 1e9), assembled: false, dry: false, bubble: false, accl: false, cond: { ...STD }, time: 2, readings: [], lastPos: 0, vol: null, interp: null };
  },

  steps: [
    { id: 'assemble', title: 'Assemble the potometer under water', action: 'assemble',
      text: 'Cut the shoot and fit it into the potometer so that the water column from capillary to leaves is <b>continuous</b>.',
      validate: (p) => p.how === 'water' ? null : 'Cutting or assembling in air lets air enter the xylem vessels (an embolism) and the joints. Water uptake would be blocked or the readings would include leaks.',
      success: 'Shoot cut obliquely under water and pushed into the rubber tubing under water; joints sealed with petroleum jelly.' },
    { id: 'dry', title: 'Prepare the leaves', action: 'dry',
      text: 'The potometer has just been lifted out of the sink. What must you do before measuring?',
      validate: (p) => p.do === 'blot' ? null : 'Water on the leaf surfaces would evaporate first, so early readings would not reflect transpiration through stomata.',
      success: 'Leaves gently blotted dry; apparatus clamped upright.' },
    { id: 'bubble', title: 'Introduce and zero the air bubble', action: 'bubble',
      text: 'Introduce a single air bubble into the capillary, then use the reservoir tap to push it back to the zero mark.',
      validate: () => null, success: 'Bubble at 0 mm.' },
    { id: 'accl', title: 'Allow the shoot to equilibrate', action: 'accl',
      text: 'Leave the shoot for <b>5–10 min</b> under standard conditions before taking readings.',
      validate: () => null, success: 'Steady state reached.' },
    { id: 'baseline', title: 'Measure the standard rate', action: 'measure',
      text: 'Under standard conditions (light, still air, RH 50 %, 25 °C) record the distance the bubble moves in a fixed time. Take <b>3 replicates</b>, resetting the bubble between them.',
      hint: 'If the bubble reaches the end of the capillary, reset it and use a shorter time.',
      validate: (p, s) => {
        if (condKey(s.cond) !== condKey(STD)) return 'Set standard conditions for the baseline (light on, fan off, RH 50 %, 25 °C, no Vaseline).';
        const n = s.readings.filter((r) => r.ok && r.key === condKey(STD)).length;
        return n >= 3 ? null : { wait: `Standard replicates: ${n}/3` };
      },
      success: 'Baseline replicates recorded.' },
    { id: 'calc', title: 'Convert distance to volume', action: 'calc',
      text: `The capillary radius is <b>${R_MM} mm</b>. Using your first baseline reading, calculate the <b>volume of water taken up per minute</b> (µL min⁻¹; 1 mm³ = 1 µL).`,
      hint: 'V = π r² L; then divide by the time in minutes.',
      validate: (p, s) => {
        const r = s.readings.find((x) => x.ok && x.key === condKey(STD));
        const v = Math.PI * R_MM ** 2 * r.mm / r.min;
        return Math.abs(p.v - v) / v <= 0.05 ? null : `Use your first baseline reading: L = ${r.mm.toFixed(1)} mm over ${r.min} min, r = ${R_MM} mm.`;
      },
      onDone: (p, s) => { s.vol = p.v; }, success: (s) => `Correct — ≈ ${s.vol} µL min⁻¹ for this shoot (${AREA_CM2} cm² of leaf).` },
    { id: 'factors', title: 'Investigate environmental factors', action: 'measure',
      text: 'Change <b>one factor at a time</b> (light, wind, humidity or temperature) and measure <b>≥ 3 different conditions</b> with <b>2 replicates</b> each. Re-equilibrate after each change.',
      validate: (p, s) => {
        const g = {};
        s.readings.filter((r) => r.ok && r.step === 'factors' && r.key !== condKey(STD) && r.cond.coat === 'none').forEach((r) => { g[r.key] = (g[r.key] || 0) + 1; });
        const single = Object.keys(g).filter((k) => g[k] >= 2 && changedCount(k) === 1).length;
        const multi = Object.keys(g).some((k) => changedCount(k) > 1);
        if (multi && !single) return { wait: 'Remember to change only one factor at a time relative to the standard conditions.' };
        return single >= 3 ? null : { wait: `Single-factor conditions with 2 replicates: ${single}/3` };
      },
      success: 'Environmental-factor data complete.' },
    { id: 'vaseline', title: 'Which surface loses more water?', action: 'measure',
      text: 'Return to standard conditions. Coat the <b>upper</b> surfaces of all leaves with petroleum jelly and measure; then use a fresh, comparable shoot with the <b>lower</b> surfaces coated. One reading of each.',
      validate: (p, s) => {
        const up = s.readings.some((r) => r.ok && r.cond.coat === 'upper' && changedCount(r.key) === 1);
        const lo = s.readings.some((r) => r.ok && r.cond.coat === 'lower' && changedCount(r.key) === 1);
        return up && lo ? null : { wait: `Upper surface coated: ${up ? '✓' : '—'} · lower surface coated: ${lo ? '✓' : '—'} (other conditions standard)` };
      },
      success: 'Leaf-surface comparison complete.' },
    { id: 'interpret', title: 'Interpret your results', action: 'interpret',
      text: 'Answer from your data: (a) which surface has more stomata, and (b) why does a fan increase the rate?',
      validate: (p) => {
        if (p.a !== 'lower') return '(a) Compare the two Vaseline treatments: coating which surface reduced the rate most?';
        if (p.b !== 'boundary') return '(b) Wind does not open stomata or raise VPD directly here — think about the layer of still, humid air at the leaf surface.';
        return null;
      },
      onDone: (p, s) => { s.interp = p; }, success: 'Correct: most stomata are on the lower surface, and wind thins the boundary layer, increasing the total conductance to water vapour.' },
  ],

  mount(ctx, ws) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const R = ctx.rng(S.seed);

    const asmRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('assemble', { how: 'water' })) { S.assembled = true; ctx.save(); refresh(); } } }, '💧 Cut & assemble under water'),
      h('button', { class: 'vl-btn sm', onclick: () => ctx.act('assemble', { how: 'air' }) }, '✂ Cut in air, assemble on bench'));
    const dryRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('dry', { do: 'blot' })) { S.dry = true; ctx.save(); refresh(); } } }, 'Blot leaves dry'),
      h('button', { class: 'vl-btn sm', onclick: () => ctx.act('dry', { do: 'none' }) }, 'Start measuring straight away'));
    const bubbleBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!S.assembled) return ctx.feedback('warn', 'Assemble the potometer first.'); if (ctx.act('bubble', {})) { S.bubble = true; S.lastPos = 0; ctx.save(); refresh(); } } }, '🫧 Introduce bubble & zero');
    const resetBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!S.bubble) return; S.lastPos = 0; ctx.feedback('info', 'Reservoir tap opened — bubble returned to 0 mm.'); ctx.save(); refresh(); } }, '↺ Reset bubble (reservoir)');
    const acclBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!S.bubble) return ctx.feedback('warn', 'Introduce the bubble first.'); S.accl = true; ctx.act('accl', {}); ctx.record('Equilibrated 5 min', { conditions: condLabel(S.cond) }); ctx.save(); refresh(); } }, '⏱ Equilibrate 5 min');

    const seg = (opts, key, fmt) => {
      const el = h('div', { class: 'vl-seg', style: { flexWrap: 'wrap' } }, opts.map(([v, l]) => h('button', { type: 'button', onclick: () => setC(key, v) }, l)));
      el._sync = () => [...el.children].forEach((b, i) => b.classList.toggle('on', opts[i][0] === S.cond[key]));
      return el;
    };
    const lightSeg = seg([[true, '💡 Light'], [false, '🌑 Dark']], 'light');
    const windSeg = seg(Object.entries(WIND).map(([k, v]) => [+k, v]), 'wind');
    const rhSeg = seg(Object.entries(RH).map(([k, v]) => [+k, v]), 'rh');
    const tSeg = seg([15, 20, 25, 30, 35].map((t) => [t, t + ' °C']), 'T');
    const coatSeg = seg([['none', 'None'], ['upper', 'Upper surface'], ['lower', 'Lower surface'], ['both', 'Both']], 'coat');
    const segs = [lightSeg, windSeg, rhSeg, tSeg, coatSeg];
    function setC(k, v) {
      if (!S.assembled) return ctx.feedback('warn', 'Assemble the potometer first.');
      if (S.cond[k] === v) return;
      if (k === 'coat' && S.cond.coat !== 'none' && v !== 'none') ctx.feedback('info', 'A fresh, comparable shoot was set up for the new treatment (petroleum jelly cannot be removed cleanly).');
      S.cond = { ...S.cond, [k]: v }; S.accl = false; ctx.save(); refresh();
    }
    const timeSel = h('select', { class: 'vl-select', onchange: (e) => { S.time = +e.target.value; ctx.save(); } }, [1, 2, 3, 5].map((m) => h('option', { value: m, selected: m === S.time || null }, `${m} min`)));
    const lcd = h('div', { class: 'vl-lcd', style: { whiteSpace: 'pre', textAlign: 'start' } });
    const measBtn = h('button', { class: 'vl-btn primary sm', onclick: () => {
      if (!ctx.isDone('accl')) return ctx.feedback('warn', 'Complete the set-up and equilibration first.');
      const m = transp(S.cond);
      const mm = Math.max(0, m.mmMin * S.time * (1 + R.normal(0, 0.05)));
      const end = S.lastPos + mm;
      if (end > CAP_MM) {
        ctx.feedback('warn', `The bubble reached the end of the capillary (${CAP_MM} mm) before time was up — reading lost. Reset the bubble and use a shorter time.`, 'Reading lost');
        S.lastPos = CAP_MM; ctx.save(); refresh(); return;
      }
      const ok = S.accl;
      const step = ctx.step?.id || 'free';
      const rd = { cond: { ...S.cond }, key: condKey(S.cond), label: condLabel(S.cond), min: S.time, mm: +mm.toFixed(1), start: +S.lastPos.toFixed(1), ok, step, ulMin: +(Math.PI * R_MM ** 2 * mm / S.time).toFixed(2) };
      S.readings.push(rd); S.lastPos = end;
      ctx.record(`Bubble moved ${rd.mm} mm in ${rd.min} min`, { conditions: rd.label, 'µL/min': rd.ulMin, equilibrated: ok ? 'yes' : 'NO' });
      if (!ok) { ctx.mistake('equil', 'Reading taken without re-equilibrating after a change — it is recorded but excluded. Equilibrate 5 min, then repeat.'); }
      else ctx.act('measure', rd);
      ctx.save(); refresh();
    } }, '▶ Measure');
    const volIn = h('input', { class: 'vl-input mono', type: 'number', step: '0.01', placeholder: 'µL/min', style: { width: '110px' } });
    const volBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (volIn.value === '') return; ctx.act('calc', { v: +volIn.value }); ctx.save(); } }, 'Check');
    const aSel = h('select', { class: 'vl-select' }, h('option', { value: '' }, '(a) More stomata on…'), h('option', { value: 'upper' }, 'the upper (adaxial) surface'), h('option', { value: 'lower' }, 'the lower (abaxial) surface'), h('option', { value: 'equal' }, 'both equally'));
    const bSel = h('select', { class: 'vl-select' }, h('option', { value: '' }, '(b) A fan increases the rate because…'), h('option', { value: 'open' }, 'it opens the stomata'), h('option', { value: 'boundary' }, 'it removes humid air from the leaf surface (thins the boundary layer)'), h('option', { value: 'temp' }, 'it warms the leaf'));
    const intBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!aSel.value || !bSel.value) return ctx.feedback('warn', 'Answer both parts.'); ctx.act('interpret', { a: aSel.value, b: bSel.value }); ctx.save(); } }, 'Check');

    const scene = h('div');
    const barEl = h('div');
    const tbl = h('div', { class: 'vl-table-wrap', style: { maxHeight: '230px', overflow: 'auto' } });
    const status = h('div', { class: 'vl-small vl-muted' });
    ws.append(h('div', { class: 'vl-ws-toolbar' }, h('b', { class: 'vl-small' }, 'Potometer bench'), h('span', { class: 'grow' }), status),
      h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
        h('div', { class: 'vl-col' }, scene,
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Mean water uptake by condition'), barEl),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Readings'), tbl)),
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Set-up'), asmRow, h('div', { style: { marginTop: '.35rem' } }, dryRow), h('div', { class: 'vl-row', style: { marginTop: '.35rem' } }, bubbleBtn, resetBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Environment'),
            h('div', { class: 'vl-small', style: { fontWeight: 700 } }, 'Light'), lightSeg, h('div', { class: 'vl-small', style: { fontWeight: 700, marginTop: '.3rem' } }, 'Air movement'), windSeg,
            h('div', { class: 'vl-small', style: { fontWeight: 700, marginTop: '.3rem' } }, 'Relative humidity'), rhSeg, h('div', { class: 'vl-small', style: { fontWeight: 700, marginTop: '.3rem' } }, 'Air temperature'), tSeg,
            h('div', { class: 'vl-small', style: { fontWeight: 700, marginTop: '.3rem' } }, 'Petroleum jelly on leaves'), coatSeg),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Measure'), lcd, h('div', { class: 'vl-row', style: { marginTop: '.4rem' } }, acclBtn, timeSel, measBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Analysis'), h('div', { class: 'vl-formula' }, 'V = π r² L   (r = 0.5 mm; 1 mm³ = 1 µL)'),
            h('div', { class: 'vl-row' }, h('span', { class: 'vl-small' }, 'Baseline uptake'), volIn, volBtn), h('div', { class: 'vl-sep' }),
            h('div', { class: 'vl-col', style: { gap: '.35rem' } }, aSel, bSel, intBtn))))));

    function refresh() {
      segs.forEach((s) => s._sync());
      const m = transp(S.cond);
      lcd.textContent = `BUBBLE ${S.lastPos.toFixed(1)} mm / ${CAP_MM} mm\nT ${S.cond.T} °C  RH ${Math.round(S.cond.rh * 100)} %  VPD ${m.vpd.toFixed(2)} kPa\n${S.accl ? 'EQUILIBRATED ✓' : 'NOT EQUILIBRATED'}`;
      scene.innerHTML = sceneSVG(S);
      const g = {};
      S.readings.filter((r) => r.ok).forEach((r) => { (g[r.label] ||= []).push(r.ulMin); });
      const cats = Object.keys(g);
      charts.barChart(barEl, { categories: cats.map((c) => c.replace('standard (light, still air, RH 50 %, 25 °C)', 'standard')), series: [{ name: 'µL/min', values: cats.map((c) => g[c].reduce((a, b) => a + b, 0) / g[c].length), color: '#CEF516' }], y: { label: 'Water uptake (µL min⁻¹)', min: 0 }, height: 230 });
      tbl.innerHTML = '';
      tbl.append(h('table', { class: 'vl-table' }, h('thead', null, h('tr', null, ['#', 'Conditions', 'Time', 'Distance (mm)', 'µL/min', 'Valid'].map((t) => h('th', null, t)))),
        h('tbody', null, S.readings.length ? S.readings.map((r, i) => h('tr', { style: r.ok ? null : { opacity: 0.5 } }, h('td', null, i + 1), h('td', { class: 'vl-small' }, r.label), h('td', { class: 'num' }, r.min + ' min'), h('td', { class: 'num' }, r.mm), h('td', { class: 'num' }, r.ulMin), h('td', null, r.ok ? '✓' : '✗')))
          : h('tr', null, h('td', { colspan: 6, class: 'vl-muted' }, 'No readings yet')))));
      status.textContent = condLabel(S.cond);
    }
    refresh();
    return { update: refresh };
  },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const ok = S.readings.filter((r) => r.ok);
    const g = {};
    ok.forEach((r) => { (g[r.key] ||= { label: r.label, cond: r.cond, v: [] }).v.push(r.ulMin); });
    const rows = Object.values(g).map((x) => { const m = x.v.reduce((a, b) => a + b, 0) / x.v.length; const sd = x.v.length > 1 ? Math.sqrt(x.v.reduce((a, b) => a + (b - m) ** 2, 0) / (x.v.length - 1)) : 0; const mod = transp(x.cond); return { ...x, m, sd, n: x.v.length, vpd: mod.vpd, gs: mod.gs, gb: mod.gb }; });
    const base = rows.find((r) => condKey(r.cond) === condKey(STD));
    const bEl = h('div'), vEl = h('div');
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Water uptake by condition (mean ± SD)'), bEl),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Rate vs vapour-pressure deficit (model)'), vEl,
        h('p', { class: 'vl-small vl-muted' }, 'Lines: modelled uptake as VPD changes (via humidity at 25 °C) in still air and in wind. Points: your measured means for conditions in light without Vaseline.'))));
    charts.barChart(bEl, { categories: rows.map((r) => r.label.replace('standard (light, still air, RH 50 %, 25 °C)', 'standard')), series: [{ name: 'Mean µL/min', values: rows.map((r) => r.m), err: rows.map((r) => r.sd), color: '#CEF516' }], y: { label: 'µL min⁻¹', min: 0 }, height: 300 });
    const line = (wind) => [0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3, 0.2].map((rh) => { const m = transp({ ...STD, rh, wind }); return [m.vpd, m.ulMin]; });
    charts.lineChart(vEl, { series: [
      { name: 'Model, still air', points: line(0.1), color: '#94a3b8', dashed: true, markers: false },
      { name: 'Model, wind 3 m/s', points: line(3), color: '#9FE0F2', dashed: true, markers: false },
      { name: 'Your data', points: rows.filter((r) => r.cond.light && r.cond.coat === 'none').map((r) => [r.vpd, r.m]), color: '#CEF516', line: false }],
      x: { label: 'VPD (kPa)', min: 0, short: 'VPD' }, y: { label: 'µL min⁻¹', min: 0, short: 'uptake' }, height: 300 });
    el.append(h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Summary table'),
      h('div', { class: 'vl-table-wrap', style: { marginTop: '.5rem' } }, h('table', { class: 'vl-table' },
        h('thead', null, h('tr', null, ['Condition', 'n', 'Mean µL/min', 'SD', '% of standard', 'µL min⁻¹ per 100 cm² leaf', 'VPD (kPa)'].map((t) => h('th', null, t)))),
        h('tbody', null, rows.map((r) => h('tr', null, h('td', null, r.label), h('td', { class: 'num' }, r.n), h('td', { class: 'num' }, r.m.toFixed(2)), h('td', { class: 'num' }, r.sd.toFixed(2)),
          h('td', { class: 'num' }, base ? Math.round(r.m / base.m * 100) + ' %' : '—'), h('td', { class: 'num' }, (r.m / AREA_CM2 * 100).toFixed(2)), h('td', { class: 'num' }, r.vpd.toFixed(2))))))),
      h('div', { class: 'vl-prose vl-small', style: { marginTop: '.6rem' }, html: `<ul>
        <li><b>Darkness</b> closes stomata — uptake falls to a small cuticular rate.</li>
        <li><b>Wind</b> thins the boundary layer, raising total conductance; the effect is largest when stomata are wide open.</li>
        <li><b>High humidity</b> (plastic bag) lowers the VPD and so the driving force; <b>warmer air</b> raises saturation vapour pressure and VPD.</li>
        <li><b>Petroleum jelly</b> on the lower surface cut uptake far more than on the upper surface — most stomata are abaxial.</li>
        <li>A potometer measures <b>uptake</b>, not transpiration directly; a little water is retained for growth and photosynthesis.</li></ul>` })));
    return {
      csv: () => ({ filename: 'lab07-transpiration.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 07 (potometer / transpiration model)'],
        ['reading', 'conditions', 'light', 'wind_m_s', 'RH', 'T_C', 'vaseline', 'time_min', 'distance_mm', 'uptake_uL_per_min', 'equilibrated'],
        ...S.readings.map((r, i) => [i + 1, r.label, r.cond.light ? 'on' : 'off', r.cond.wind, r.cond.rh, r.cond.T, r.cond.coat, r.min, r.mm, r.ulMin, r.ok ? 'yes' : 'no']),
      ] }),
    };
  },

  troubleshoot: [
    { id: 'none', title: 'The bubble does not move at all',
      scenario: 'A group cut their shoot on the bench, carried it to the sink and fitted it into the potometer. After 10 min in bright light the bubble has not moved.',
      options: ['The leaves were too dry', 'Air entered the xylem when the stem was cut in air (embolism), breaking the water column', 'The light was too bright', 'The capillary was too narrow'],
      answer: 1, explain: 'Cutting in air allows air to be drawn into the xylem vessels, which then cannot conduct water.',
      fix: 'Re-cut the stem under water (a few cm above the old cut) and assemble everything under water.' },
    { id: 'leak', title: 'The bubble moves even with the leaves removed',
      scenario: 'As a control a student removed all leaves; the bubble still moved 20 mm in 5 min.',
      options: ['Stems transpire as much as leaves', 'There is a leak at a joint, so water is drawn in or escapes independently of the shoot', 'Evaporation from the capillary', 'The bubble is too large'],
      answer: 1, explain: 'Without leaves almost no water is lost; bubble movement indicates the apparatus is not airtight.',
      fix: 'Re-seal joints with petroleum jelly and check that the tap is closed during measurements.' },
    { id: 'bag', title: 'A plastic bag almost stops uptake',
      scenario: 'Enclosing the shoot in a clear plastic bag reduced the rate to ≈ 15 % of the standard within 20 min, although light and temperature were unchanged.',
      render: (el, ctx) => ctx.charts.barChart(el, { categories: ['RH 50 %', 'RH 95 % (bag)'], series: [{ name: 'µL/min (model)', values: [transp(STD).ulMin, transp({ ...STD, rh: 0.95 }).ulMin], color: '#CEF516' }], y: { min: 0 }, height: 170 }),
      options: ['Stomata closed in the dark', 'Humidity inside the bag rose, so the vapour-pressure deficit — the driving force — fell', 'The bag blocked CO₂', 'The bag raised the temperature, closing stomata'],
      answer: 1, explain: 'Transpired water accumulates in the bag; as RH approaches 100 % the VPD approaches zero.',
      fix: 'This is the expected effect of humidity — use it as one of your treatments.' },
  ],

  challenge: {
    title: 'Predict the ranking',
    intro: 'Three potometers are run under the conditions shown. Rank them from fastest to slowest water uptake (simulated with the lab model).',
    mount(el, ctx) {
      const { h } = ctx;
      const box = h('div'), fb = h('div');
      const POOL = [
        { light: false }, { wind: 3 }, { rh: 0.95 }, { rh: 0.3 }, { T: 35 }, { T: 15 }, { coat: 'lower' }, { coat: 'upper' }, { wind: 1, rh: 0.8 }, { coat: 'both' },
      ];
      const make = () => {
        const R = ctx.rng(Math.floor(Math.random() * 1e9));
        const picks = []; while (picks.length < 3) { const p = R.pick(POOL); if (!picks.includes(p)) picks.push(p); }
        const items = picks.map((p) => { const c = { ...STD, ...p }; return { c, label: condLabel(c), v: transp(c).ulMin }; });
        const order = [...items].sort((a, b) => b.v - a.v);
        box.innerHTML = ''; fb.innerHTML = '';
        const sels = items.map(() => h('select', { class: 'vl-select' }, h('option', { value: '' }, 'rank…'), [1, 2, 3].map((k) => h('option', { value: k }, k))));
        box.append(h('div', { class: 'vl-col', style: { gap: '.35rem' } }, items.map((it, i) => h('div', { class: 'vl-row' }, h('span', { style: { width: '2.4rem' } }, sels[i]), h('span', { class: 'vl-small' }, `Potometer ${'XYZ'[i]}: ${it.label}`)))),
          h('button', { class: 'vl-btn sm primary', style: { marginTop: '.5rem' }, onclick: () => {
            ctx.attempt();
            const ok = items.every((it, i) => +sels[i].value === order.indexOf(it) + 1);
            fb.innerHTML = '';
            fb.append(h('div', { class: `vl-fb ${ok ? 'ok' : 'err'}`, html: `${ok ? '<b>Correct.</b>' : '<b>Not quite.</b>'} Model rates: ${items.map((it, i) => `${'XYZ'[i]} ${it.v.toFixed(1)} µL/min`).join(' · ')}.` }));
            if (ok) ctx.solved();
          } }, 'Check ranking'));
      };
      el.append(box, fb, h('div', { style: { marginTop: '.5rem' } }, h('button', { class: 'vl-btn sm ghost', onclick: make }, '↻ New set')));
      make();
    },
  },

  quiz: [
    { type: 'calc', q: 'The bubble in a capillary of radius 0.5 mm moves 40 mm in 4 min. What is the rate of water uptake?',
      options: ['≈ 2.5 µL/min', '≈ 7.9 µL/min', '≈ 10 µL/min', '≈ 31 µL/min'],
      answer: 1, explain: 'V = π × 0.5² × 40 = 31.4 mm³ = 31.4 µL; ÷ 4 min ≈ 7.9 µL/min.' },
    { type: 'mcq', q: 'Why must the shoot be cut and the potometer assembled under water?',
      options: ['To keep the leaves cool', 'To prevent air entering the xylem and breaking the continuous water column', 'To dissolve the petroleum jelly', 'To stop photosynthesis'],
      answer: 1, explain: 'Air in the xylem (embolism) blocks water transport.' },
    { type: 'mcq', q: 'A potometer actually measures…',
      options: ['transpiration exactly', 'water uptake by the shoot, which approximates transpiration', 'photosynthesis', 'the rate of stomatal opening'],
      answer: 1, explain: 'A small fraction of absorbed water is used in growth and photosynthesis or stored.' },
    { type: 'data', q: 'Coating the upper surface reduced uptake by 10 %; coating the lower surface reduced it by 80 %. What does this show?',
      options: ['The upper surface has a thicker cuticle only', 'Most stomata are on the lower surface', 'Petroleum jelly is toxic', 'Stomata are evenly distributed'],
      answer: 1, explain: 'In most dicot leaves the lower (abaxial) epidermis carries most stomata.' },
    { type: 'interpret', q: 'At 25 °C, raising relative humidity from 50 % to 95 % lowers the VPD from ≈ 1.6 to ≈ 0.16 kPa. Uptake should therefore…',
      options: ['rise sharply', 'fall to a small fraction of its previous value', 'stay the same, because stomata are open', 'double'],
      answer: 1, explain: 'Transpiration ≈ conductance × VPD; a 10-fold drop in VPD gives a large drop in rate.' },
    { type: 'mcq', q: 'Why does wind increase transpiration?',
      options: ['It opens stomata', 'It removes the humid boundary layer at the leaf surface, steepening the water-vapour gradient', 'It increases light intensity', 'It cools the leaf so more water evaporates'],
      answer: 1, explain: 'Wind thins the boundary layer and increases its conductance.' },
    { type: 'troubleshoot', q: 'The bubble moves steadily even after all leaves are removed. What should you conclude?',
      options: ['Stems transpire strongly', 'The apparatus leaks — readings are unreliable until it is resealed', 'This is normal', 'The temperature is too high'],
      answer: 1, explain: 'A leafless control should show (almost) no movement; movement indicates a leak.' },
    { type: 'mcq', q: 'Which change would decrease the rate of transpiration?',
      options: ['Moving the plant into a breeze', 'Raising air temperature at constant humidity', 'Placing the plant in darkness', 'Lowering relative humidity'],
      answer: 2, explain: 'Darkness closes stomata; all other options increase the driving force or conductance.' },
  ],
};

function changedCount(key) {
  const [l, w, rh, T, coat] = key.split('|');
  return (l !== 'light') + (+w !== 0.1) + (+rh !== 0.5) + (+T !== 25) + (coat !== 'none');
}

function sceneSVG(S) {
  const pos = Math.min(CAP_MM, S.lastPos);
  const bx = 70 + pos * (300 / CAP_MM);
  const leafCol = S.cond.light ? '#65a30d' : '#3f6212';
  const coat = S.cond.coat;
  return `<svg class="vl-scene" viewBox="0 0 420 220" role="img" aria-label="Bubble potometer with leafy shoot; bubble at ${pos.toFixed(0)} mm">
  ${S.cond.light ? '<circle cx="390" cy="26" r="14" fill="#fde68a"/><g stroke="#fde68a" stroke-width="2">' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<line x1="${390 + 18 * Math.cos(a * Math.PI / 180)}" y1="${26 + 18 * Math.sin(a * Math.PI / 180)}" x2="${390 + 24 * Math.cos(a * Math.PI / 180)}" y2="${26 + 24 * Math.sin(a * Math.PI / 180)}"/>`).join('') + '</g>' : '<text x="390" y="32" text-anchor="middle" font-size="20">🌑</text>'}
  ${S.cond.wind > 0.5 ? `<g stroke="#9FE0F2" stroke-width="2" fill="none" opacity=".8">${[0, 1, 2].map((i) => `<path d="M260 ${60 + i * 18} q14 -6 28 0 t28 0"/>`).join('')}</g><text x="300" y="120" fill="#9FE0F2" font-size="10" text-anchor="middle">fan ${S.cond.wind} m/s</text>` : ''}
  ${S.cond.rh >= 0.95 ? '<path d="M110 8 q60 -8 120 0 l14 120 h-148 z" fill="rgba(226,232,240,.08)" stroke="#cbd5e1" stroke-dasharray="4 3"/>' : ''}
  <line x1="170" y1="135" x2="170" y2="40" stroke="#4d7c0f" stroke-width="4"/>
  ${[[150, 60, -1], [192, 70, 1], [148, 92, -1], [194, 100, 1], [160, 44, -1]].map(([x, y, s]) => `<ellipse cx="${x}" cy="${y}" rx="22" ry="9" transform="rotate(${s * -20} ${x} ${y})" fill="${leafCol}" stroke="${coat === 'upper' || coat === 'both' ? '#f8fafc' : 'none'}" stroke-width="2"/>${coat === 'lower' || coat === 'both' ? `<ellipse cx="${x}" cy="${y + 4}" rx="20" ry="4" transform="rotate(${s * -20} ${x} ${y})" fill="rgba(248,250,252,.55)"/>` : ''}`).join('')}
  <rect x="160" y="134" width="20" height="22" rx="4" fill="#1f2937"/>
  <path d="M170 156 v14 h-100 v-14" stroke="#bae6fd" stroke-width="6" fill="none"/>
  <rect x="40" y="120" width="26" height="40" rx="4" fill="rgba(125,211,252,.25)" stroke="#bae6fd"/><text x="53" y="114" text-anchor="middle" fill="#bae6fd" font-size="9">reservoir</text>
  <rect x="66" y="186" width="310" height="8" rx="4" fill="rgba(125,211,252,.35)" stroke="#bae6fd"/>
  <path d="M70 170 v20" stroke="#bae6fd" stroke-width="6"/>
  ${S.bubble ? `<rect x="${bx - 5}" y="187" width="10" height="6" rx="3" fill="#f8fafc"/>` : ''}
  ${[0, 25, 50, 75, 100, 125, 150].map((mm) => `<line x1="${70 + mm * 2}" x2="${70 + mm * 2}" y1="196" y2="202" stroke="#94a3b8"/><text x="${70 + mm * 2}" y="214" text-anchor="middle" fill="#94a3b8" font-size="9">${mm}</text>`).join('')}
  <text x="380" y="214" fill="#94a3b8" font-size="9">mm</text>
</svg>`;
}

/* =====================================================================
   3D bench — a bubble potometer at true scale: the capillary scale is
   150 mm long and the bubble sits exactly at the recorded position.
   ===================================================================== */
const CAP_X0 = 0.02; // x of the 0 mm mark; the shoot is at +x, so the bubble moves towards +x
const SHOOT_X = 0.19;
export const bench3d = {
  views: {
    bench: { label: 'Bench', pos: [0.0, 0.58, 0.9], target: [0.0, 0.1, -0.05] },
    potometer: { label: 'Potometer', pos: [0.05, 0.32, 0.4], target: [0.04, 0.15, -0.02] },
    scale: { label: 'Capillary scale', pos: [0.04, 0.2, 0.2], target: [0.04, 0.12, 0.0] },
  },
  shelf: [['Petroleum jelly', '#9a6700'], ['Distilled water', '#57606a'], ['Silica gel', '#0969da'], ['Paper towels', '#57606a'], ['Plastic bags', '#1a7f37']],
  targets: { assemble: 'sink', dry: 'towel', bubble: 'tap', accl: 'timer', baseline: 'timer', calc: 'laptop', factors: 'timer', vaseline: 'vaseline', interpret: 'laptop' },
  async build(B, ctx) {
    const M = await import('../models3d.js');
    const { THREE } = await import('../bench3d.js');
    const S = () => ctx.state;
    const P = B.panel;
    const focusEl = (el) => { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); };
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.35, roughness: 0.05, clearcoat: 1, depthWrite: false });
    const water = new THREE.MeshPhysicalMaterial({ color: 0x9fd3f2, transparent: true, opacity: 0.55, roughness: 0.05 });
    // sink with water
    const sink = M.tray(0.28, 0.2, 0x9aa4ad);
    sink.add(M.mesh(new THREE.BoxGeometry(0.265, 0.012, 0.185), water, 0, 0.009, 0));
    B.add('sink', sink, { x: -0.42, z: 0.05, label: 'Sink of water — cut the shoot and assemble the potometer', tap: (pt, scr) => B.menu('Assemble the potometer', [
      { label: '💧 Cut the shoot & assemble under water', fn: () => B.press('Cut & assemble under water') },
      { label: '✂ Cut in air, assemble on the bench', fn: () => B.press('Cut in air') }], scr) });
    // potometer on a stand
    const pot = new THREE.Group();
    pot.add(M.mesh(new THREE.BoxGeometry(0.12, 0.01, 0.1), M.std(0x2a2e33), 0.12, 0.005, -0.05));
    pot.add(M.mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.3, 10), M.MAT.steel, 0.12, 0.155, -0.08));
    pot.add(M.mesh(new THREE.BoxGeometry(0.006, 0.006, 0.085), M.MAT.dark, 0.12, 0.12, -0.04)); pot.add(M.mesh(new THREE.BoxGeometry(0.014, 0.012, 0.008), M.MAT.dark, 0.12, 0.12, 0.0)); // clamp holding the capillary
    // vertical tube to the shoot, capillary along x, scale
    pot.add(M.mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 14), glass, SHOOT_X, 0.15, 0));
    pot.add(M.mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.06, 14), water, SHOOT_X, 0.15, 0));
    const cap = M.mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.19, 10).rotateZ(Math.PI / 2), glass, 0.095, 0.12, 0); pot.add(cap);
    const capW = M.mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.19, 8).rotateZ(Math.PI / 2), water, 0.095, 0.12, 0); pot.add(capW);
    pot.add(M.mesh(new THREE.SphereGeometry(0.006, 12, 8), glass, SHOOT_X, 0.12, 0));
    const sc = M.ruler(0.16); sc.position.set(CAP_X0 + 0.08, 0.113, 0.006); pot.add(sc); // 0 at CAP_X0, 150 mm towards the shoot
    const zero = M.mesh(new THREE.BoxGeometry(0.0008, 0.012, 0.0008), M.std(0xd0302a), CAP_X0, 0.12, 0.004); pot.add(zero);
    const bub = M.mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.004, 10).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0.3, roughness: 0.05, clearcoat: 1 }), CAP_X0, 0.12, 0);
    bub.visible = false; pot.add(bub); pot.userData.bub = bub;
    // shoot with leaves
    const shoot = new THREE.Group(); shoot.position.set(SHOOT_X, 0.18, 0);
    shoot.add(M.mesh(new THREE.CylinderGeometry(0.0022, 0.0028, 0.12, 8), M.std(0x5a7d2a), 0, 0.06, 0));
    const leafGeo = new THREE.SphereGeometry(0.018, 12, 8); leafGeo.scale(1, 0.12, 0.55);
    const leafMat = M.std(0x3f8f3a, { roughness: 0.55 });
    const coatMat = new THREE.MeshPhysicalMaterial({ color: 0xf5e7b0, transparent: true, opacity: 0.45, roughness: 0.1, clearcoat: 1 });
    const leaves = [];
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, y = 0.035 + i * 0.01;
      const lf = M.mesh(leafGeo, leafMat, Math.cos(a) * 0.017, y, Math.sin(a) * 0.017); lf.rotation.y = -a; lf.rotation.z = 0.35;
      const up = M.mesh(leafGeo, coatMat, 0, 0.0012, 0); up.scale.set(1.02, 0.5, 1.02); up.visible = false; lf.add(up);
      const lo = M.mesh(leafGeo, coatMat, 0, -0.0012, 0); lo.scale.set(1.02, 0.5, 1.02); lo.visible = false; lf.add(lo);
      shoot.add(lf); leaves.push({ lf, up, lo });
    }
    const drops = new THREE.Group(); leaves.forEach(({ lf }) => { const d = M.mesh(new THREE.SphereGeometry(0.0016, 8, 6), water, 0.006, 0.002, 0); lf.add(d); drops.add(d.clone()); }); // marker only
    pot.add(shoot); pot.userData.shoot = shoot; pot.userData.leaves = leaves;
    const bag = M.mesh(new THREE.SphereGeometry(0.05, 20, 14), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0.2, depthWrite: false }), 0, 0.26, 0);
    bag.position.x = SHOOT_X; bag.scale.set(1, 1.3, 1); bag.visible = false; pot.add(bag); pot.userData.bag = bag;
    pot.add(M.mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.014, 14), M.std(0x3b2b20), SHOOT_X, 0.182, 0)); // rubber tubing / bung
    B.add('potometer', M.shadows(pot), { x: -0.06, z: 0.0, label: 'Bubble potometer — the bubble moves towards the shoot as water is taken up', tap: (pt, scr) => tapMenu(scr) });
    // reservoir with tap (registered separately)
    const res = new THREE.Group();
    res.add(M.mesh(new THREE.CylinderGeometry(0.009, 0.004, 0.05, 16), glass, 0, 0.03, 0));
    res.add(M.mesh(new THREE.CylinderGeometry(0.0085, 0.0035, 0.04, 16), water, 0, 0.027, 0));
    const knob = M.mesh(new THREE.BoxGeometry(0.014, 0.004, 0.004), M.std(0xd0302a), 0, 0.0, 0.008); res.add(knob);
    res.position.set(SHOOT_X - 0.03, 0.125, 0); pot.add(res);
    B.add('tap', res, { keep: true, label: 'Reservoir and tap — introduce the bubble and push it back to zero', tap: (pt, scr) => tapMenu(scr) });
    function tapMenu(scr) {
      B.menu('Reservoir tap', [
        { label: '🫧 Introduce a bubble & zero it', fn: () => B.press('Introduce bubble') },
        { label: '↺ Open the tap: return the bubble to 0 mm', fn: () => B.press('Reset bubble') }], scr);
    }
    // paper towel
    const towel = M.mesh(new THREE.BoxGeometry(0.1, 0.006, 0.08), M.std(0xf4f4f0, { roughness: 0.95 }), 0, 0.003, 0);
    B.add('towel', towel, { x: -0.38, z: -0.2, label: 'Paper towel — blot the leaves before measuring?', tap: (pt, scr) => B.menu('Before measuring', [
      { label: 'Blot the leaves dry', fn: () => B.press('Blot leaves dry') },
      { label: 'Start measuring straight away', fn: () => B.press('Start measuring straight away') }], scr) });
    // environment: lamp, fan, bag box, heater/thermometer, vaseline
    const lamp = M.lamp(); lamp.rotation.y = Math.PI;
    B.add('lamp', lamp, { x: 0.18, z: -0.12, rotY: Math.PI * 0.8, label: 'Lamp — light / dark', tap: () => B.press(S().cond.light ? 'Dark' : 'Light') });
    const fan = M.fan();
    B.add('fan', fan, { x: -0.22, z: -0.1, rotY: -0.5, label: 'Fan — air movement', tap: (pt, scr) => B.menu('Air movement', Object.entries(WIND).map(([k, v]) => ({ label: v + (S().cond.wind === +k ? ' ✓' : ''), fn: () => B.press(v) })), scr) });
    const bagBox = M.rbox(0.07, 0.03, 0.05, 0.004, M.std(0x7aa9d6));
    B.add('bags', M.shadows(bagBox), { x: -0.22, y: 0.015, z: 0.17, label: 'Humidity: plastic bag / room air', tap: (pt, scr) => B.menu('Relative humidity around the shoot', Object.entries(RH).map(([k, v]) => ({ label: v + (S().cond.rh === +k ? ' ✓' : ''), fn: () => B.press(v) })), scr) });
    const th = M.thermometer();
    B.add('therm', th, { x: 0.22, z: 0.08, label: 'Room / heater temperature', tap: (pt, scr) => B.menu('Air temperature', [15, 20, 25, 30, 35].map((t) => ({ label: `${t} °C${S().cond.T === t ? ' ✓' : ''}`, fn: () => B.press(new RegExp(`^${t} °C$`)) })), scr) });
    const vas = M.beakerG({ r: 0.022, h: 0.04, liquid: 0xf5e7b0, level: 0.8, label: 'Vaseline' });
    B.add('vaseline', vas, { x: -0.32, z: 0.2, label: 'Petroleum jelly — coat leaf surfaces', tap: (pt, scr) => B.menu('Coat which leaf surface?', [['none', 'None'], ['upper', 'Upper surface'], ['lower', 'Lower surface'], ['both', 'Both']].map(([k, l]) => ({ label: l + (S().cond.coat === k ? ' ✓' : ''), fn: () => B.press(new RegExp(`^${l}$`)) })), scr) });
    // timer + laptop
    const tm = M.timerClock();
    B.add('timer', tm, { x: 0.3, z: 0.18, rotY: -0.4, label: 'Timer — equilibrate, choose the reading time and measure', tap: (pt, scr) => timerMenu(scr) });
    function timerMenu(scr) {
      const sel = P.querySelector('select');
      B.menu(`Timer · reading time ${S().time} min`, [
        { label: '⏱ Equilibrate 5 min', fn: () => B.press('Equilibrate 5 min') },
        ...[...sel.options].map((o) => ({ label: `Reading time ${o.text}${+o.value === S().time ? ' ✓' : ''}`, keep: true, fn: () => { B.setField(sel, o.value); timerMenu(scr); } })),
        { label: '▶ Measure', fn: measure }], scr);
    }
    async function measure() {
      const p0 = S().lastPos, n0 = S().readings.length;
      B.press('▶ Measure');
      const p1 = S().lastPos;
      if (p1 === p0) return;
      const b = pot.userData.bub;
      await B.animate(1500, (k) => { b.position.x = CAP_X0 + (p0 + (p1 - p0) * k) / 1000; tm.userData.display.update(`${String(Math.floor(k * S().time)).padStart(2, '0')}:${String(Math.round((k * S().time * 60) % 60)).padStart(2, '0')}`); });
      const r = S().readings.length > n0 ? S().readings.at(-1) : null;
      if (r) B.toast(r.ok ? 'ok' : 'warn', `Bubble moved ${r.mm} mm in ${r.min} min`, `${r.ulMin} µL/min · ${r.label}`);
    }
    const lap = M.laptop();
    B.add('laptop', lap, { x: 0.46, z: -0.05, rotY: -0.7, label: 'Analysis laptop — volume calculation and interpretation', tap: (pt, scr) => B.menu('Analysis', [
      { label: 'Distance → volume (V = πr²L)', fn: () => focusEl(P.querySelector('input[type=number]')) },
      { label: 'Interpretation questions', fn: () => focusEl([...P.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.text.includes('stomata')))) }], scr) });
    B.ready = true; B.refresh();
  },
  update(B, S, ctx) {
    if (!B.ready) return;
    const pot = B.get('potometer');
    pot.userData.shoot.visible = !!S.assembled;
    pot.userData.bub.visible = !!S.bubble;
    pot.userData.bub.position.x = CAP_X0 + Math.min(CAP_MM, S.lastPos) / 1000;
    pot.userData.leaves.forEach(({ lf, up, lo }) => { up.visible = S.cond.coat === 'upper' || S.cond.coat === 'both'; lo.visible = S.cond.coat === 'lower' || S.cond.coat === 'both'; lf.children.forEach((c) => { if (c.geometry?.type === 'SphereGeometry' && c.geometry.parameters.radius < 0.002) c.visible = !!S.assembled && !S.dry; }); });
    pot.userData.bag.visible = S.cond.rh >= 0.95;
    const lamp = B.get('lamp'); lamp.userData.bulb.emissiveIntensity = S.cond.light ? 1.6 : 0; lamp.userData.light.intensity = S.cond.light ? 1 : 0;
    const fan = B.get('fan');
    if (!B._fanHook) { B._fanHook = true; B.onFrame((dt) => { fan.userData.rotor.rotation.x += dt * (ctx.state.cond.wind >= 3 ? 40 : ctx.state.cond.wind >= 1 ? 15 : 0); }); }
    B.get('therm').userData.set(S.cond.T);
    B.tag('potometer', S.bubble ? `bubble at ${S.lastPos.toFixed(1)} mm${S.accl ? ' · equilibrated ✓' : ''}` : S.assembled ? 'no bubble yet' : '', { dy: 0.05, cls: S.accl ? 'ok' : '' });
  },
};
