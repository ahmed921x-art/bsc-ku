// =====================================================================
//  LAB 06 — Rate of photosynthesis and limiting factors (Elodea / Egeria)
//  Model (educational simulation):
//   • Light at the plant: I = 1200·(10/d)² µmol photons m⁻² s⁻¹ (inverse-
//     square law for an approximately point source; 1200 at 10 cm).
//   • Gross photosynthesis (Jassby & Platt 1976):  Pg = Pmax · tanh(α·I/Pmax)
//     with Pmax = 50 · f(T) · C/(C + 0.10)  [bubble-equivalents min⁻¹],
//     C = NaHCO₃ % (w/v) + 0.01 background, α = 0.2 (temperature-
//     independent photochemistry — the Blackman light-limited region).
//   • f(T): cardinal-temperature function, Tmin 0, Topt 30, Tmax 45 °C.
//   • Dark respiration R = 4·2^((T−25)/10)  (Q10 = 2).
//   • Net O₂ release (bubbles) = Pg − R, counted as a Poisson variable.
//   • Without a heat shield the lamp warms the water: ΔT = min(8, 3·(10/d)²) °C.
// =====================================================================

export const I_AT = (d) => 1200 * (10 / d) ** 2;
const TMIN = 0, TOPT = 30, TMAX = 45;
export function fT(T) {
  if (T <= TMIN || T >= TMAX) return 0;
  const num = (T - TMAX) * (T - TMIN) ** 2;
  const den = (TOPT - TMIN) * ((TOPT - TMIN) * (T - TOPT) - (TOPT - TMAX) * (TOPT + TMIN - 2 * T));
  return Math.max(0, num / den);
}
export function rates({ d, c, T, shield = true, dark = false }) {
  const Tw = T + (shield ? 0 : Math.min(8, 3 * (10 / d) ** 2));
  const I = dark ? 0 : I_AT(d);
  const C = c + 0.01;
  const Pmax = 50 * fT(Tw) * C / (C + 0.1);
  const Pg = Pmax > 0 ? Pmax * Math.tanh(0.2 * I / Pmax) : 0;
  const R = 4 * 2 ** ((Tw - 25) / 10) * (Tw >= 45 ? 0.3 : 1);
  return { I, Tw, Pmax, Pg, R, net: Pg - R };
}
const DIST = [5, 10, 15, 20, 25, 30, 40, 50, 60];
const CO2 = [0, 0.05, 0.1, 0.2, 0.5, 1.0];
const TEMPS = [10, 15, 20, 25, 30, 35, 40, 45];

export default {
  get bench3d() { return bench3d; },
  intro: {
    objective: 'Measure how light intensity, carbon dioxide supply and temperature affect the rate of photosynthesis of an aquatic plant, and use the results to explain the principle of limiting factors.',
    objectives: [
      'Set up an aquatic-plant photosynthesis experiment and control variables (heat shield, acclimation, replicates).',
      'Apply the inverse-square law to relate lamp distance to light intensity.',
      'Measure the rate of oxygen release under different light, CO₂ (hydrogencarbonate) and temperature conditions.',
      'Plot rate–response curves and identify the limiting factor in each region of the curve.',
      'Explain why gross photosynthesis, net oxygen release and respiration differ.',
    ],
    background: `
      <p>In the light-dependent reactions, water is split and <b>O₂</b> is released; in the Calvin cycle, CO₂ is fixed by Rubisco. For a submerged plant
      such as <i>Elodea</i> (or <i>Egeria</i>), the O₂ released forms bubbles at a cut stem, so the <b>bubble rate</b> is a simple index of the <b>net</b> rate of photosynthesis
      (gross photosynthesis minus respiration).</p>
      <p>Blackman (1905) proposed that when a process depends on several factors, its rate is limited by the factor in shortest supply — the <b>limiting factor</b>.
      At low light the rate rises in proportion to light intensity and is almost unaffected by temperature (photochemistry is temperature-insensitive); at high light the
      curve levels off because CO₂ supply or the temperature-dependent enzyme reactions become limiting.</p>
      <p>Light from a small lamp spreads out, so intensity falls with the <b>square of distance</b>: I ∝ 1/d². Sodium hydrogencarbonate (NaHCO₃) supplies dissolved
      inorganic carbon. Temperature increases enzyme activity up to an optimum, beyond which enzymes (including Rubisco activase) are inactivated.
      A lamp close to the tube also <b>heats the water</b>, so a heat shield (water-filled beaker) or a cool LED is used to keep temperature constant.</p>`,
    concepts: [
      ['Limiting factor', 'The factor whose increase raises the rate of a process when other factors are adequate.'],
      ['Inverse-square law', 'For a point source, intensity at distance d is proportional to 1/d².'],
      ['Net vs gross photosynthesis', 'Measured O₂ release is gross photosynthesis minus O₂ consumed in respiration.'],
      ['Light saturation', 'Light intensity above which the rate no longer increases because another factor limits.'],
      ['Acclimation', 'Time allowed after changing a condition so that the rate reaches a new steady state.'],
    ],
    equipment: ['Elodea / Egeria shoot (≈ 8 cm)', 'Boiling tube with NaHCO₃ solution', 'Bench lamp (LED) on a metre rule', 'Heat shield (water-filled beaker)', 'Thermostatic water bath', 'Stopwatch'],
    safety: ['Keep water away from the lamp’s mains connections.', 'Handle the scalpel carefully when trimming the stem.'],
    simNote: 'Bubble counts are generated from a published-form photosynthesis–irradiance model combined with temperature and CO₂ responses and counting noise. They reproduce typical trends but are simulated, not measured.',
  },
  references: [
    { cite: 'Blackman FF (1905). Optima and limiting factors. Annals of Botany 19: 281–296.', url: 'https://doi.org/10.1093/oxfordjournals.aob.a089000' },
    { cite: 'Jassby AD, Platt T (1976). Mathematical formulation of the relationship between photosynthesis and light for phytoplankton. Limnology and Oceanography 21(4): 540–547.', url: 'https://doi.org/10.4319/lo.1976.21.4.0540' },
    { cite: 'Farquhar GD, von Caemmerer S, Berry JA (1980). A biochemical model of photosynthetic CO₂ assimilation in leaves of C3 species. Planta 149: 78–90.', url: 'https://doi.org/10.1007/BF00386231' },
    { cite: 'Taiz L, Zeiger E, Møller IM, Murphy A (2015). Plant Physiology and Development, 6th ed. Sinauer — Ch. 9, Photosynthesis: physiological and ecological considerations.' },
    { cite: 'Clark MA, Douglas M, Choi J (2018). Biology 2e. OpenStax — Ch. 8, Photosynthesis.', url: 'https://openstax.org/details/books/biology-2e' },
  ],

  initialState() {
    return { seed: Math.floor(Math.random() * 1e9), sol: null, shield: false, d: 20, c: 0.2, T: 25, accl: false, readings: [], counting: false, inv: null, limit: null };
  },

  steps: [
    { id: 'setup', title: 'Set up the plant', action: 'setup',
      text: 'Cut the <b>stem end obliquely under water</b>, place the shoot cut-end-up in a boiling tube and fill it with the bathing solution.',
      validate: (p) => p.sol === 'water' ? 'In distilled water there is almost no dissolved CO₂/HCO₃⁻ — photosynthesis is CO₂-limited and you would see very few bubbles. Use 0.2 % NaHCO₃.' : p.cut === 'air' ? 'Cutting the stem in air lets an air bubble block the cut end; gas then escapes irregularly. Re-cut under water.' : null,
      onDone: (p, s) => { s.sol = 'nahco3'; s.c = 0.2; }, success: 'Shoot in 0.2 % NaHCO₃ at 25 °C; cut end trimmed under water.' },
    { id: 'shield', title: 'Control temperature', action: 'shield',
      text: 'The lamp will be moved close to the tube. How will you stop it changing the water temperature?',
      validate: (p) => p.shield ? null : 'Without a heat shield the lamp heats the water at short distances — temperature would change together with light (a confounding variable).',
      onDone: (p, s) => { s.shield = true; }, success: 'Heat shield (water-filled beaker) placed between lamp and tube; thermometer in the tube.' },
    { id: 'acclimate', title: 'Acclimate the plant', action: 'acclimate',
      text: 'Set the lamp to 10 cm and let the plant <b>acclimate for 5 minutes</b> before counting.',
      why: 'After any change, the rate needs several minutes to reach a steady state (stomata are absent, but enzyme activation and gas pathways adjust).',
      validate: () => null, success: 'Steady bubbling established.' },
    { id: 'light', title: 'Vary light intensity', action: 'count',
      text: 'Measure the bubble rate at <b>≥ 5 lamp distances</b> (acclimate 5 min after each move), with <b>2 counts per distance</b>. Keep NaHCO₃ at 0.2 % and temperature at 25 °C.',
      hint: 'Use distances from 10 to 50 cm. Each count lasts 1 minute.',
      validate: (p, s) => {
        if (s.c !== 0.2 || s.T !== 25) return 'Keep CO₂ (0.2 % NaHCO₃) and temperature (25 °C) constant while varying light — otherwise you cannot attribute changes to light.';
        const ds = {}; s.readings.filter((r) => r.step === 'light' && r.ok).forEach((r) => { ds[r.d] = (ds[r.d] || 0) + 1; });
        const done = Object.values(ds).filter((n) => n >= 2).length;
        return done >= 5 ? null : { wait: `Distances with 2 valid counts: ${done}/5` };
      },
      success: 'Light-response data complete.' },
    { id: 'invsq', title: 'Convert distance to light intensity', action: 'invsq',
      text: 'The light meter reads <b>1,200 µmol m⁻² s⁻¹ at 10 cm</b>. Use the inverse-square law to calculate the intensity at <b>25 cm</b>.',
      hint: 'I₂ = I₁ × (d₁/d₂)².',
      validate: (p) => Math.abs(p.I - 192) <= 3 ? null : 'Square the distance ratio: (10/25)² = 0.16.',
      success: 'I(25 cm) = 1200 × (10/25)² = 192 µmol m⁻² s⁻¹. Your graph’s x-axis is now converted to intensity.' },
    { id: 'co2', title: 'Vary CO₂ supply', action: 'count',
      text: 'At a <b>lamp distance of 10 cm</b> and 25 °C, measure the rate at <b>≥ 3 NaHCO₃ concentrations</b> (acclimate after each change).',
      validate: (p, s) => {
        if (s.d !== 10 || s.T !== 25) return 'Keep the lamp at 10 cm and temperature at 25 °C while varying CO₂.';
        const cs = new Set(s.readings.filter((r) => r.step === 'co2' && r.ok).map((r) => r.c));
        return cs.size >= 3 ? null : { wait: `NaHCO₃ concentrations measured: ${cs.size}/3` };
      },
      success: 'CO₂-response data complete.' },
    { id: 'temp', title: 'Vary temperature', action: 'count',
      text: 'At 10 cm and 0.2 % NaHCO₃, measure the rate at <b>≥ 4 temperatures</b> between 10 and 45 °C.',
      validate: (p, s) => {
        if (s.d !== 10 || s.c !== 0.2) return 'Keep light (10 cm) and NaHCO₃ (0.2 %) constant while varying temperature.';
        const ts = new Set(s.readings.filter((r) => r.step === 'temp' && r.ok).map((r) => r.T));
        return ts.size >= 4 ? null : { wait: `Temperatures measured: ${ts.size}/4` };
      },
      success: 'Temperature-response data complete.' },
    { id: 'limit', title: 'Identify the limiting factors', action: 'limit',
      text: 'Use your data. (a) Between 40 and 50 cm, what limits the rate? (b) At 10 cm in 0.2 % NaHCO₃ at 25 °C the light curve has levelled off — which change would raise the rate most?',
      validate: (p) => {
        if (p.a !== 'light') return '(a) At large distances the rate changes steeply with lamp distance, so <b>light</b> is limiting there.';
        if (p.b === 'light') return '(b) The curve is already flat near 10 cm: more light has little effect. Compare your CO₂ and temperature results at 10 cm.';
        if (p.b === 'temp') return '(b) Look at your temperature data: between 25 and 30 °C the rate hardly changes (25 °C is close to the optimum), whereas raising NaHCO₃ above 0.2 % increased it clearly.';
        return null;
      },
      onDone: (p, s) => { s.limit = p; },
      success: 'Correct. At low light, light limits the rate; in strong light at 25 °C, CO₂ supply limits it — extra NaHCO₃ raised the plateau (Blackman’s limiting factors).' },
  ],

  mount(ctx, ws) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const R = ctx.rng(S.seed);

    const solSel = h('select', { class: 'vl-select' }, h('option', { value: 'nahco3' }, '0.2 % NaHCO₃ solution'), h('option', { value: 'water' }, 'Distilled water'));
    const cutSel = h('select', { class: 'vl-select' }, h('option', { value: 'water' }, 'Cut stem under water'), h('option', { value: 'air' }, 'Cut stem in air'));
    const setupBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('setup', { sol: solSel.value, cut: cutSel.value })) { ctx.save(); refresh(); } } }, 'Set up tube');
    const shieldRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('shield', { shield: true })) { S.shield = true; ctx.save(); refresh(); } } }, '🛡 Add heat shield'),
      h('button', { class: 'vl-btn sm', onclick: () => { ctx.act('shield', { shield: false }); } }, 'No shield — it’s an LED'));

    const dSel = h('div', { class: 'vl-seg', style: { flexWrap: 'wrap' } }, DIST.map((d) => h('button', { type: 'button', onclick: () => change('d', d) }, d + ' cm')));
    const cSel = h('div', { class: 'vl-seg', style: { flexWrap: 'wrap' } }, CO2.map((c) => h('button', { type: 'button', onclick: () => change('c', c) }, c + ' %')));
    const tSel = h('div', { class: 'vl-seg', style: { flexWrap: 'wrap' } }, TEMPS.map((t) => h('button', { type: 'button', onclick: () => change('T', t) }, t + ' °C')));
    function change(k, v) {
      if (!ctx.isDone('setup')) return ctx.feedback('warn', 'Set up the plant first.');
      if (S[k] === v) return;
      S[k] = v; S.accl = false; ctx.save(); refresh();
    }
    const acclBtn = h('button', { class: 'vl-btn sm', onclick: () => {
      if (!ctx.isDone('setup')) return ctx.feedback('warn', 'Set up the plant first.');
      if (ctx.step?.id === 'acclimate' && S.d !== 10) return ctx.feedback('warn', 'Move the lamp to 10 cm first, then acclimate.');
      S.accl = true; ctx.act('acclimate', {}); ctx.record('Acclimated 5 min', { distance_cm: S.d, NaHCO3: S.c, T: S.T }); ctx.save(); refresh();
    } }, '⏱ Acclimate 5 min');
    const lcd = h('div', { class: 'vl-lcd', style: { whiteSpace: 'pre', textAlign: 'start' } });
    const countBtn = h('button', { class: 'vl-btn primary sm', onclick: () => doCount() }, '▶ Count bubbles for 1 min');
    let anim = null;
    function doCount() {
      if (!ctx.isDone('acclimate')) return ctx.feedback('warn', 'Complete the set-up steps first.');
      if (anim) { clearInterval(anim); anim = null; S.counting = false; }
      const r = rates({ d: S.d, c: S.c, T: S.T, shield: S.shield });
      const lam = Math.max(0, r.net);
      const n = R.poisson(lam);
      const ok = S.accl;
      const step = ctx.step?.id || 'free';
      const reading = { d: S.d, I: Math.round(r.I), c: S.c, T: S.T, Tw: +r.Tw.toFixed(1), n, ok, step, rep: S.readings.filter((x) => x.d === S.d && x.c === S.c && x.T === S.T && x.step === step).length + 1 };
      finish();
      // visual only: bubbles rising for ~1.5 s
      let k = 0; S.counting = true;
      anim = setInterval(() => { k++; scene.innerHTML = sceneSVG(S, Math.min(n, Math.round(n * k / 15)), true); if (k >= 15) { clearInterval(anim); anim = null; S.counting = false; scene.innerHTML = sceneSVG(S, 0, false); } }, 100);
      function finish() {
        S.readings.push(reading);
        if (!ok) ctx.mistake('accl', 'You counted without acclimating after changing conditions — that count mixes the old and new rates. It is recorded but excluded from analysis; acclimate and repeat.');
        ctx.record(`Count: ${n} bubbles/min`, { distance_cm: S.d, 'I (µmol m⁻² s⁻¹)': reading.I, NaHCO3_pct: S.c, T_C: S.T, acclimated: ok ? 'yes' : 'NO' });
        if (ok) ctx.act('count', reading); else ctx.feedback('warn', 'Count excluded (not acclimated).');
        ctx.save(); refresh();
      }
    }
    const invIn = h('input', { class: 'vl-input mono', type: 'number', placeholder: 'µmol m⁻² s⁻¹', style: { width: '150px' } });
    const invBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (invIn.value === '') return; ctx.act('invsq', { I: +invIn.value }); ctx.save(); } }, 'Check');
    const aSel = h('select', { class: 'vl-select' }, h('option', { value: '' }, '(a) 40–50 cm: limiting factor…'), h('option', { value: 'light' }, 'Light intensity'), h('option', { value: 'co2' }, 'CO₂ supply'), h('option', { value: 'temp' }, 'Temperature'));
    const bSel = h('select', { class: 'vl-select' }, h('option', { value: '' }, '(b) Best way to raise the plateau…'), h('option', { value: 'light' }, 'Move the lamp closer'), h('option', { value: 'co2' }, 'Increase NaHCO₃'), h('option', { value: 'temp' }, 'Raise temperature toward ≈ 30 °C'));
    const limBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!aSel.value || !bSel.value) return ctx.feedback('warn', 'Answer both parts.'); ctx.act('limit', { a: aSel.value, b: bSel.value }); ctx.save(); } }, 'Check');

    const scene = h('div');
    const chartL = h('div'), chartC = h('div'), chartT = h('div');
    const tableEl = h('div', { class: 'vl-table-wrap', style: { maxHeight: '220px', overflow: 'auto' } });
    const status = h('div', { class: 'vl-small vl-muted' });
    ws.append(h('div', { class: 'vl-ws-toolbar' }, h('b', { class: 'vl-small' }, 'Photosynthesis bench'), h('span', { class: 'grow' }), status),
      h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
        h('div', { class: 'vl-col' }, scene,
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Rate vs light'), chartL),
          h('div', { class: 'two', style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '.6rem' } },
            h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Rate vs NaHCO₃ (10 cm)'), chartC),
            h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Rate vs temperature (10 cm)'), chartT)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Results table'), tableEl)),
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Set-up'), h('div', { class: 'vl-col', style: { gap: '.35rem' } }, solSel, cutSel, setupBtn), h('div', { class: 'vl-sep' }), shieldRow),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Lamp distance'), dSel),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'NaHCO₃ (% w/v)'), cSel),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Water-bath temperature'), tSel),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Measure'), lcd, h('div', { class: 'vl-row', style: { marginTop: '.4rem' } }, acclBtn, countBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Analysis'),
            h('div', { class: 'vl-formula' }, 'I₂ = I₁ × (d₁ / d₂)²'), h('div', { class: 'vl-row' }, h('span', { class: 'vl-small' }, 'I at 25 cm ='), invIn, invBtn),
            h('div', { class: 'vl-sep' }), h('div', { class: 'vl-col', style: { gap: '.35rem' } }, aSel, bSel, limBtn))))));

    const cL = charts.lineChart(chartL, { series: [], x: { label: 'Light intensity (µmol m⁻² s⁻¹)', min: 0, short: 'I' }, y: { label: 'Bubbles per min', min: 0, short: 'rate' }, height: 230 });
    const cC = charts.lineChart(chartC, { series: [], x: { label: 'NaHCO₃ (%)', min: 0, short: 'C' }, y: { label: 'Bubbles/min', min: 0, short: 'rate' }, height: 190 });
    const cT = charts.lineChart(chartT, { series: [], x: { label: 'Temperature (°C)', min: 5, max: 47, short: 'T' }, y: { label: 'Bubbles/min', min: 0, short: 'rate' }, height: 190 });

    function means(filter, key) {
      const g = {};
      S.readings.filter((r) => r.ok && filter(r)).forEach((r) => { (g[r[key]] ||= []).push(r.n); });
      return Object.entries(g).map(([k, v]) => [+k, v.reduce((a, b) => a + b, 0) / v.length]).sort((a, b) => a[0] - b[0]);
    }
    function refresh() {
      [...dSel.children].forEach((b) => b.classList.toggle('on', b.textContent === S.d + ' cm'));
      [...cSel.children].forEach((b) => b.classList.toggle('on', b.textContent === S.c + ' %'));
      [...tSel.children].forEach((b) => b.classList.toggle('on', b.textContent === S.T + ' °C'));
      const r = rates({ d: S.d, c: S.c, T: S.T, shield: S.shield });
      lcd.textContent = `LAMP ${S.d} cm → ${Math.round(r.I)} µmol m⁻² s⁻¹\nNaHCO₃ ${S.c} %   BATH ${S.T} °C   TUBE ${r.Tw.toFixed(1)} °C\n${S.accl ? 'ACCLIMATED ✓' : 'NOT ACCLIMATED — wait 5 min'}`;
      if (!S.counting) scene.innerHTML = sceneSVG(S, 0, false);
      cL.update({ series: [
        { name: '0.2 % NaHCO₃, 25 °C', points: means((x) => x.c === 0.2 && x.T === 25, 'I'), color: '#CEF516' },
        { name: 'other conditions', points: S.readings.filter((x) => x.ok && !(x.c === 0.2 && x.T === 25)).map((x) => [x.I, x.n]), color: '#94a3b8', line: false, hollow: true }] });
      cC.update({ series: [{ name: 'mean rate', points: means((x) => x.d === 10 && x.T === 25, 'c'), color: '#9FE0F2' }] });
      cT.update({ series: [{ name: 'mean rate', points: means((x) => x.d === 10 && x.c === 0.2, 'T'), color: '#E28C99' }] });
      tableEl.innerHTML = '';
      tableEl.append(h('table', { class: 'vl-table' }, h('thead', null, h('tr', null, ['#', 'd (cm)', 'I', 'NaHCO₃ %', 'T (°C)', 'Bubbles/min', 'Valid'].map((t) => h('th', null, t)))),
        h('tbody', null, S.readings.length ? S.readings.map((x, i) => h('tr', { style: x.ok ? null : { opacity: 0.5 } }, h('td', null, i + 1), h('td', { class: 'num' }, x.d), h('td', { class: 'num' }, x.I), h('td', { class: 'num' }, x.c), h('td', { class: 'num' }, x.T), h('td', { class: 'num' }, x.n), h('td', null, x.ok ? '✓' : '✗ not acclimated')))
          : h('tr', null, h('td', { colspan: 7, class: 'vl-muted' }, 'No counts yet')))));
      status.textContent = `${S.readings.filter((x) => x.ok).length} valid counts`;
    }
    refresh();
    return { update: refresh, destroy: () => anim && clearInterval(anim) };
  },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const ok = S.readings.filter((r) => r.ok);
    const grp = (f, key) => { const g = {}; ok.filter(f).forEach((r) => { (g[r[key]] ||= []).push(r.n); }); return Object.entries(g).map(([k, v]) => { const m = v.reduce((a, b) => a + b, 0) / v.length; const sd = v.length > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / (v.length - 1)) : 0; return { x: +k, m, sd, n: v.length }; }).sort((a, b) => a.x - b.x); };
    const L = grp((x) => x.c === 0.2 && x.T === 25, 'I');
    const C = grp((x) => x.d === 10 && x.T === 25, 'c');
    const T = grp((x) => x.d === 10 && x.c === 0.2, 'T');
    const lEl = h('div'), cEl = h('div'), tEl = h('div'), dEl = h('div');
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Light-response curve'), lEl,
        h('p', { class: 'vl-small vl-muted' }, 'Points: your means (±SD). Dashed lines: model curves at the same CO₂ and temperature, and with CO₂ or temperature increased — the light-limited slope is shared, the plateau is not.')),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Rate vs lamp distance and 1/d²'), dEl)));
    const curve = (c, Tt) => { const p = []; for (let I = 0; I <= 1300; I += 25) { const d = I > 0 ? 10 * Math.sqrt(1200 / I) : 999; p.push([I, Math.max(0, rates({ d, c, T: Tt }).net)]); } return p; };
    charts.lineChart(lEl, { series: [
      { name: 'Your data (0.2 % NaHCO₃, 25 °C)', points: L.map((r) => [r.x, r.m]), color: '#CEF516' },
      { name: 'Model 0.2 %, 25 °C', points: curve(0.2, 25), color: '#CEF516', dashed: true, markers: false },
      { name: 'Model 1.0 %, 25 °C', points: curve(1.0, 25), color: '#9FE0F2', dashed: true, markers: false },
      { name: 'Model 0.2 %, 15 °C', points: curve(0.2, 15), color: '#E28C99', dashed: true, markers: false }],
      x: { label: 'Light intensity (µmol m⁻² s⁻¹)', min: 0, short: 'I' }, y: { label: 'Net O₂ release (bubbles/min)', min: 0, short: 'rate' }, height: 300 });
    const byD = grp((x) => x.c === 0.2 && x.T === 25, 'd');
    charts.lineChart(dEl, { series: [{ name: 'Rate vs distance', points: byD.map((r) => [r.x, r.m]), color: '#CEF516' }, { name: 'Rate vs 1/d² × 1000', points: byD.map((r) => [1000 / r.x ** 2, r.m]), color: '#94a3b8' }], x: { label: 'd (cm)  ·  1000/d² (cm⁻²)', min: 0, short: 'x' }, y: { label: 'Bubbles/min', min: 0, short: 'rate' }, height: 300 });
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'CO₂ (NaHCO₃) response at 10 cm'), cEl),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Temperature response at 10 cm'), tEl)));
    charts.barChart(cEl, { categories: C.map((r) => r.x + ' %'), series: [{ name: 'Mean bubbles/min', values: C.map((r) => r.m), err: C.map((r) => r.sd), color: '#9FE0F2' }], y: { label: 'Bubbles/min', min: 0 }, height: 240 });
    charts.lineChart(tEl, { series: [{ name: 'Your data', points: T.map((r) => [r.x, r.m]), color: '#E28C99' }, { name: 'Model', points: Array.from({ length: 39 }, (_, i) => [8 + i, Math.max(0, rates({ d: 10, c: 0.2, T: 8 + i }).net)]), color: '#94a3b8', dashed: true, markers: false }], x: { label: 'Temperature (°C)', min: 5, max: 47, short: 'T' }, y: { label: 'Bubbles/min', min: 0, short: 'rate' }, height: 240 });
    const maxL = L.length ? Math.max(...L.map((r) => r.m)) : 0;
    el.append(h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Interpretation'),
      h('div', { class: 'vl-prose vl-small', html: `<ul>
        <li><b>Light:</b> at low intensity the rate rose almost linearly with intensity — light was limiting. It levelled off near ≈ ${Math.round(maxL)} bubbles/min at the highest intensities, where another factor became limiting.</li>
        <li><b>CO₂:</b> at 10 cm, increasing NaHCO₃ raised the rate until it, too, saturated — so in strong light CO₂ supply limited the rate.</li>
        <li><b>Temperature:</b> the rate rose to an optimum near 30 °C and fell sharply above ≈ 40 °C as enzymes were inactivated, while respiration kept increasing.</li>
        <li>Measured bubbles represent <b>net</b> photosynthesis: at very low light all O₂ produced is used in respiration and no bubbles appear (light compensation point).</li></ul>` })));
    return {
      csv: () => ({ filename: 'lab06-photosynthesis.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 06 (P–I / limiting-factor model)'],
        ['reading', 'lamp_distance_cm', 'light_umol_m2_s', 'NaHCO3_percent', 'bath_T_C', 'tube_T_C', 'bubbles_per_min', 'acclimated', 'protocol_step'],
        ...S.readings.map((r, i) => [i + 1, r.d, r.I, r.c, r.T, r.Tw, r.n, r.ok ? 'yes' : 'no', r.step]),
      ] }),
    };
  },

  troubleshoot: [
    { id: 'heat', title: 'Rate rises even beyond “saturation”',
      scenario: 'Without a heat shield, a group found the rate kept rising sharply as the lamp moved from 10 to 5 cm, and the tube felt warm.',
      render: (el, ctx) => ctx.charts.lineChart(el, { series: [
        { name: 'With shield', points: [5, 10, 15, 20, 30, 40].map((d) => [I_AT(d), Math.max(0, rates({ d, c: 0.2, T: 20 }).net)]), color: '#CEF516' },
        { name: 'No shield', points: [5, 10, 15, 20, 30, 40].map((d) => [I_AT(d), Math.max(0, rates({ d, c: 0.2, T: 20, shield: false }).net)]), color: '#ef4444' }], x: { label: 'I (µmol m⁻² s⁻¹)' }, y: { label: 'bubbles/min', min: 0 }, height: 190 }),
      options: ['Elodea never light-saturates', 'The lamp heated the water: temperature increased with light, confounding the result', 'CO₂ ran out', 'Bubbles were counted twice'],
      answer: 1, explain: 'Close to the lamp the water warmed by several °C, increasing enzyme rates. Light and temperature changed together.',
      fix: 'Use a heat shield or LED and monitor the tube temperature; keep it constant.' },
    { id: 'nobubbles', title: 'Very few bubbles in bright light',
      scenario: 'A shoot in distilled water at 10 cm produced only 2–3 bubbles per minute; the class average was > 30.',
      options: ['Light too strong', 'Almost no dissolved CO₂/HCO₃⁻ in distilled water — carbon supply limits photosynthesis', 'Temperature too low', 'Wrong lamp colour'],
      answer: 1, explain: 'Distilled water contains very little dissolved inorganic carbon. NaHCO₃ supplies HCO₃⁻/CO₂ for Rubisco.',
      fix: 'Use 0.1–0.5 % NaHCO₃ and allow the shoot to acclimate.' },
    { id: 'bubblesize', title: 'Bubble counts disagree between groups',
      scenario: 'Two groups under identical conditions recorded 18 and 35 bubbles/min. One group’s bubbles were visibly much smaller.',
      options: ['One plant was dead', 'Bubble size varies with the cut; counting bubbles is an imprecise measure of O₂ volume', 'The lamps differed', 'Temperature varied'],
      answer: 1, explain: 'Bubble size depends on how the stem was cut, so counts are only comparable within one shoot. Collecting gas in a capillary (photosynthometer) or using an O₂ sensor measures volume.',
      fix: 'Compare rates within one shoot, or measure gas volume / dissolved O₂ instead of counting bubbles.' },
  ],

  challenge: {
    title: 'Which factor is limiting?',
    intro: 'Each case gives a lamp distance, NaHCO₃ concentration and temperature. Predict which single change would increase the rate the most (simulated with the lab model).',
    mount(el, ctx) {
      const { h } = ctx;
      const box = h('div'), fb = h('div');
      const make = () => {
        const R = ctx.rng(Math.floor(Math.random() * 1e9));
        const cfg = { d: R.pick([10, 15, 40, 50]), c: R.pick([0.02, 0.05, 0.5]), T: R.pick([12, 20, 25]) };
        const base = rates(cfg).net;
        const opts = [
          ['light', 'Halve the lamp distance', rates({ ...cfg, d: cfg.d / 2 }).net - base],
          ['co2', 'Increase NaHCO₃ to 1 %', rates({ ...cfg, c: 1.0 }).net - base],
          ['temp', 'Raise temperature by 10 °C', rates({ ...cfg, T: cfg.T + 10 }).net - base]];
        const best = opts.reduce((a, b) => (b[2] > a[2] ? b : a));
        box.innerHTML = ''; fb.innerHTML = '';
        box.append(h('div', { class: 'vl-lcd', style: { textAlign: 'start' } }, `Lamp ${cfg.d} cm (${Math.round(I_AT(cfg.d))} µmol m⁻² s⁻¹) · NaHCO₃ ${cfg.c} % · ${cfg.T} °C → ${Math.max(0, base).toFixed(1)} bubbles/min`),
          h('div', { class: 'vl-row', style: { marginTop: '.5rem' } }, opts.map((o) => h('button', { class: 'vl-btn sm', onclick: () => {
            ctx.attempt();
            const ok = o[0] === best[0];
            fb.innerHTML = '';
            fb.append(h('div', { class: `vl-fb ${ok ? 'ok' : 'err'}`, html: `${ok ? '<b>Correct.</b>' : '<b>Not the largest effect.</b>'} Model changes: ${opts.map((x) => `${x[1]}: ${x[2] >= 0 ? '+' : ''}${x[2].toFixed(1)}`).join(' · ')} bubbles/min.` }));
            if (ok) ctx.solved();
          } }, o[1]))));
      };
      el.append(box, fb, h('div', { style: { marginTop: '.5rem' } }, h('button', { class: 'vl-btn sm ghost', onclick: make }, '↻ New conditions')));
      make();
    },
  },

  quiz: [
    { type: 'calc', q: 'A lamp gives 800 µmol m⁻² s⁻¹ at 10 cm. What is the intensity at 20 cm?',
      options: ['400', '200', '100', '80'],
      answer: 1, explain: 'I ∝ 1/d²: doubling the distance gives (1/2)² = 1/4 → 200 µmol m⁻² s⁻¹.' },
    { type: 'mcq', q: 'In the light-limited part of a photosynthesis–light curve, raising the temperature by 10 °C…',
      options: ['roughly doubles the rate', 'has little effect, because the light-dependent photochemistry is limiting', 'stops photosynthesis', 'increases CO₂ uptake proportionally'],
      answer: 1, explain: 'At low light the rate is set by photon capture, which is largely temperature-independent.' },
    { type: 'data', q: 'The rate rises from 5 to 20 bubbles/min as the lamp moves from 50 to 20 cm, then stays at ≈ 30 from 15 to 10 cm. What limits the rate at 10 cm?',
      options: ['Light', 'A factor other than light, e.g. CO₂ or temperature', 'Water', 'Nothing — the plant is dead'],
      answer: 1, explain: 'When extra light no longer increases the rate, a different factor is limiting.' },
    { type: 'mcq', q: 'Why is a heat shield placed between the lamp and the plant?',
      options: ['To filter out green light', 'So that temperature does not change along with light intensity', 'To increase the light intensity', 'To supply CO₂'],
      answer: 1, explain: 'Otherwise temperature becomes a confounding variable.' },
    { type: 'interpret', q: 'At 45 °C the bubble rate dropped to almost zero even at 10 cm. Why?',
      options: ['Light was limiting', 'Enzymes of photosynthesis (and the photosynthetic apparatus) were heat-inactivated while respiration remained high', 'CO₂ became too concentrated', 'Bubbles dissolve faster at 45 °C, nothing else changed'],
      answer: 1, explain: 'Above the optimum, enzyme inactivation reduces gross photosynthesis while respiration keeps rising, so net O₂ release collapses.' },
    { type: 'mcq', q: 'What does the bubble rate actually measure?',
      options: ['Gross photosynthesis', 'Net photosynthesis (O₂ produced minus O₂ used in respiration)', 'Respiration only', 'Transpiration'],
      answer: 1, explain: 'Bubbles release only the O₂ surplus not consumed by mitochondria.' },
    { type: 'troubleshoot', q: 'A student counted immediately after moving the lamp, without waiting. What is the problem?',
      options: ['None', 'The rate had not reached a new steady state, so the count reflects both conditions', 'The plant will die', 'Counting must always be done in the dark'],
      answer: 1, explain: 'An acclimation period (e.g. 5 min) is needed after each change.' },
    { type: 'mcq', q: 'Which statement best describes Blackman’s principle of limiting factors?',
      options: ['All factors limit the rate equally', 'The rate is limited by the factor nearest its minimum; increasing that factor raises the rate until another becomes limiting', 'Temperature is always limiting', 'Light is never limiting'],
      answer: 1, explain: 'Blackman (1905): the rate is controlled by the factor in shortest supply.' },
  ],
};

function sceneSVG(S, bubbles, active) {
  const d = S.d;
  const lampX = 40 + Math.min(d, 60) * 5.2;
  const r = rates({ d: S.d, c: S.c, T: S.T, shield: S.shield });
  const glow = Math.min(1, r.I / 1200);
  const bub = [];
  for (let i = 0; i < Math.min(bubbles, 40); i++) bub.push(`<circle cx="${20 + ((i * 7) % 9) - 4}" cy="${118 - ((i * 37) % 90)}" r="${1.8 + (i % 3) * 0.6}" fill="none" stroke="#e0f2fe" stroke-width="1"/>`);
  return `<svg class="vl-scene" viewBox="0 0 420 190" role="img" aria-label="Lamp at ${d} cm from a tube containing an aquatic plant">
  <defs><radialGradient id="lg" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fffbe6" stop-opacity="${0.35 + glow * 0.6}"/><stop offset="1" stop-color="#fffbe6" stop-opacity="0"/></radialGradient></defs>
  <rect x="10" y="168" width="400" height="6" rx="2" fill="#a3a3a3"/>
  ${[0, 10, 20, 30, 40, 50, 60].map((cm) => `<line x1="${40 + cm * 5.2}" x2="${40 + cm * 5.2}" y1="166" y2="176" stroke="#525252"/><text x="${40 + cm * 5.2}" y="186" text-anchor="middle" fill="#a3a3a3" font-size="9">${cm}</text>`).join('')}
  <g transform="translate(14 20)">
    <rect x="0" y="0" width="26" height="140" rx="12" fill="rgba(186,230,253,.18)" stroke="#bae6fd"/>
    <rect x="2" y="16" width="22" height="122" rx="10" fill="rgba(125,211,252,${0.2 + S.c * 0.25})"/>
    <path d="M13 130 C10 100 16 80 13 40" stroke="#4d7c0f" stroke-width="3" fill="none"/>
    ${[50, 66, 82, 98, 114].map((y, i) => `<path d="M13 ${y} q${i % 2 ? 9 : -9} -4 ${i % 2 ? 10 : -10} -10" stroke="#65a30d" stroke-width="3" fill="none"/>`).join('')}
    ${active ? bub.join('') : ''}
  </g>
  ${S.shield ? '<rect x="52" y="60" width="24" height="96" rx="6" fill="rgba(147,197,253,.25)" stroke="#93c5fd"/><text x="64" y="54" text-anchor="middle" fill="#93c5fd" font-size="9">shield</text>' : ''}
  <circle cx="${lampX}" cy="90" r="${40 + glow * 30}" fill="url(#lg)"/>
  <g transform="translate(${lampX} 90)"><rect x="-6" y="-12" width="26" height="24" rx="5" fill="#f5f5f4" stroke="#a8a29e"/><rect x="20" y="-4" width="20" height="8" fill="#78716c"/><rect x="38" y="-4" width="6" height="80" fill="#78716c"/></g>
  <text x="${lampX}" y="40" text-anchor="middle" fill="#fde68a" font-size="10" font-weight="700">${d} cm · ${Math.round(r.I)} µmol</text>
  <text x="300" y="20" fill="#e5e7eb" font-size="11">Tube ${r.Tw.toFixed(1)} °C ${active ? '· counting…' : ''}</text>
</svg>`;
}

/* =====================================================================
   3D bench — Elodea in a boiling tube inside a water bath, a lamp that
   slides along a metre rule (distance = real model distance), heat
   shield, NaHCO₃ stock and a timer. Bubbles rise at the counted rate.
   ===================================================================== */
const TUBE_X = 0.42;
export const bench3d = {
  views: {
    bench: { label: 'Bench', pos: [0.1, 0.55, 0.95], target: [0.1, 0.08, -0.05] },
    plant: { label: 'Plant', pos: [0.5, 0.26, 0.3], target: [0.42, 0.11, -0.02] },
    side: { label: 'Lamp & ruler', pos: [0.2, 0.36, 0.72], target: [0.2, 0.08, -0.02] },
  },
  shelf: [['NaHCO₃ 1%', '#0969da'], ['NaHCO₃ 0.2%', '#1a7f37'], ['Distilled water', '#57606a'], ['Elodea stock', '#2da44e'], ['Ice', '#57606a']],
  targets: { setup: 'tube', shield: 'shield', acclimate: (s) => s.d !== 10 ? 'lamp' : 'timer', light: 'lamp', invsq: 'laptop', co2: 'nahco3', temp: 'bath', limit: 'laptop' },
  async build(B, ctx) {
    const M = await import('../models3d.js');
    const { THREE } = await import('../bench3d.js');
    const S = () => ctx.state;
    const P = B.panel;
    const selByOpt = (t) => [...P.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.text.includes(t)));
    const focusEl = (el) => { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); };
    // metre rule along the light path
    const rule = M.ruler(0.62); rule.position.set(TUBE_X - 0.31, 0.001, 0.07); B.scene.add(rule);
    // water bath (large beaker) + boiling tube with Elodea + thermometer
    const bath = M.beakerG({ r: 0.05, h: 0.13, liquid: 0xbfe0f5, level: 0.8 });
    B.add('bath', bath, { x: TUBE_X, z: 0, label: 'Water bath — tap to set the temperature', tap: (pt, scr) => B.menu('Water-bath temperature', TEMPS.map((t) => ({ label: `${t} °C${S().T === t ? ' ✓' : ''}`, fn: () => B.press(new RegExp(`^${t} °C$`)) })), scr) });
    bath.children.forEach((c) => { if (c.isMesh) c.userData.seeThrough = true; }); // glass & water: let taps reach the tube inside
    const tube = M.testTube({ liquid: 0xe9f5ea, level: 0, r: 0.014, h: 0.17 });
    const plant = new THREE.Group();
    const stemMat = M.std(0x3f8f3a, { roughness: 0.6 }), leafMat = new THREE.MeshStandardMaterial({ color: 0x2f9e44, roughness: 0.55, side: THREE.DoubleSide });
    plant.add(M.mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.13, 8), stemMat, 0, 0.075, 0));
    for (let j = 0; j < 16; j++) for (let k = 0; k < 3; k++) {
      const lf = M.mesh(new THREE.PlaneGeometry(0.0035, 0.009), leafMat, 0, 0, 0);
      const a = k * 2.1 + j * 0.7; lf.position.set(Math.cos(a) * 0.004, 0.02 + j * 0.007, Math.sin(a) * 0.004); lf.rotation.set(0.6, -a, 0.5); plant.add(lf);
    }
    plant.visible = false; tube.add(plant);
    const bubbles = new THREE.Group(); tube.add(bubbles);
    const bubGeo = new THREE.SphereGeometry(0.0013, 8, 6), bubMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, roughness: 0.05, clearcoat: 1 });
    B.add('tube', tube, { parent: bath, x: 0, y: 0.004, z: 0, label: 'Boiling tube with Elodea — tap to set up the shoot', minSize: 0.03, tap: (pt, scr) => setupMenu(scr) });
    function setupMenu(scr) {
      const sol = selByOpt('NaHCO₃ solution'), cut = selByOpt('Cut stem');
      B.menu('Set up the shoot', [
        ...[...sol.options].map((o) => ({ label: `Fill with: ${o.text}${sol.value === o.value ? ' ✓' : ''}`, keep: true, fn: () => { B.setField(sol, o.value); setupMenu(scr); } })),
        ...[...cut.options].map((o) => ({ label: `${o.text}${cut.value === o.value ? ' ✓' : ''}`, keep: true, fn: () => { B.setField(cut, o.value); setupMenu(scr); } })),
        { label: '▶ Set up tube', fn: () => B.press('Set up tube') }], scr);
    }
    const th = M.thermometer(); th.rotation.z = 0.12;
    B.add('therm', th, { parent: bath, x: 0.03, y: 0.002, z: 0.012, label: 'Thermometer (tube temperature)', tap: (pt, scr) => B.objects.bath.tap(pt, scr) });
    // heat shield
    const sh = M.beakerG({ r: 0.035, h: 0.11, liquid: 0xd7ecfa, level: 0.85, label: 'Heat shield' });
    B.add('shield', sh, { x: TUBE_X - 0.085, z: 0, label: 'Water-filled beaker (heat shield) — tap to decide on temperature control', tap: (pt, scr) => B.menu('Temperature control', [
      { label: '🛡 Place the heat shield between lamp and tube', fn: () => B.press('Add heat shield') },
      { label: 'No shield — it’s an LED', fn: () => B.press('No shield') }], scr) });
    // lamp on the rule
    const lamp = M.lamp(); lamp.userData.light.intensity = 0;
    B.add('lamp', lamp, { x: TUBE_X - 0.2, z: 0.0, label: 'Lamp — tap to choose the distance (read from the metre rule)', tap: (pt, scr) => B.menu('Lamp distance from the plant', DIST.map((d) => ({ label: `${d} cm${S().d === d ? ' ✓' : ''}`, fn: () => B.press(new RegExp(`^${d} cm$`)) })), scr) });
    // NaHCO3 stock, timer, laptop
    const nb = M.beakerG({ r: 0.03, h: 0.08, liquid: 0xe7f0fb, level: 0.7, label: 'NaHCO₃' });
    B.add('nahco3', nb, { x: TUBE_X + 0.12, z: -0.14, label: 'Sodium hydrogencarbonate stock — tap to change the CO₂ supply', tap: (pt, scr) => B.menu('NaHCO₃ concentration in the tube', CO2.map((c) => ({ label: `${c} %${S().c === c ? ' ✓' : ''}`, fn: () => B.press(new RegExp(`^${c.toString().replace('.', '\\.')} %$`)) })), scr) });
    const tm = M.timerClock();
    B.add('timer', tm, { x: TUBE_X + 0.13, z: 0.12, rotY: -0.4, label: 'Timer — acclimate 5 min or count bubbles for 1 min', tap: (pt, scr) => B.menu('Timer', [
      { label: '⏱ Acclimate 5 min', fn: () => B.press('Acclimate 5 min') },
      { label: '▶ Count bubbles for 1 min', fn: count }], scr) });
    async function count() {
      const n0 = S().readings.length;
      B.press('Count bubbles');
      if (S().readings.length === n0) return;
      const n = S().readings.at(-1).n;
      const disp = tm.userData.display;
      const list = [];
      await B.animate(2200, (k) => {
        disp.update(`00:${String(Math.round(k * 60)).padStart(2, '0')}`);
        while (list.length < Math.round(n * k)) { const b = M.mesh(bubGeo, bubMat, (Math.random() - 0.5) * 0.002, 0.145, 0); b.userData.t0 = k; bubbles.add(b); list.push(b); }
        list.forEach((b) => { b.position.y = 0.145 + Math.min(0.012, (k - b.userData.t0) * 0.06); b.visible = b.position.y < 0.156; });
      });
      list.forEach((b) => bubbles.remove(b)); disp.update('01:00');
      B.toast('ok', `${n} bubbles in 1 min`, `Lamp ${S().d} cm · NaHCO₃ ${S().c} % · ${S().T} °C`);
    }
    const lap = M.laptop();
    B.add('laptop', lap, { x: TUBE_X + 0.32, z: -0.02, rotY: -0.8, label: 'Analysis laptop — inverse-square law and limiting factors', tap: (pt, scr) => B.menu('Analysis', [
      { label: 'Light intensity from distance (I₂ = I₁(d₁/d₂)²)', fn: () => focusEl(P.querySelector('input[type=number]')) },
      { label: 'Limiting factors', fn: () => focusEl(selByOpt('limiting factor')) }], scr) });
    B.ready = true; B.refresh();
  },
  update(B, S, ctx) {
    if (!B.ready) return;
    const set = ctx.isDone('setup');
    const tube = B.get('tube'); tube.children.find((c) => c.isGroup && c.children.length > 20).visible = set;
    tube.userData.setLevel(set ? 0.92 : 0, S.sol === 'water' ? 0xeef4f8 : 0xe9f5ea);
    const lamp = B.get('lamp');
    lamp.position.x = TUBE_X - S.d / 100 - 0.03;
    const r = rates({ d: S.d, c: S.c, T: S.T, shield: S.shield });
    lamp.userData.bulb.emissiveIntensity = set ? 1.6 : 0.2; lamp.userData.light.intensity = set ? 1.2 : 0;
    const sh = B.get('shield');
    sh.position.x = S.shield ? Math.max(lamp.position.x + 0.06, TUBE_X - 0.085) : TUBE_X - 0.05; sh.position.z = S.shield ? 0 : -0.16;
    if (S.shield && lamp.position.x + 0.06 > TUBE_X - 0.06) sh.position.z = -0.16; // 5 cm: no room between lamp and tube
    B.get('therm').userData.set(r.Tw);
    B.get('bath').userData.setLevel(0.8, S.T >= 35 ? 0xd6e8f2 : S.T <= 15 ? 0xcfe8ff : 0xbfe0f5);
    B.get('nahco3').userData.setLevel(0.3 + S.c * 0.5);
    B.tag('lamp', `${S.d} cm · ${Math.round(r.I)} µmol m⁻² s⁻¹`, { dy: 0.03 });
    B.tag('tube', set ? `${r.Tw.toFixed(1)} °C · ${S.accl ? 'acclimated ✓' : 'not acclimated'}` : '', { dy: 0.04, cls: S.accl ? 'ok' : 'warn' });
  },
};
