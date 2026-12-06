// =====================================================================
//  LAB 02 — The bacterial growth curve (E. coli K-12, OD600)
//  Model (educational simulation):
//   • Specific growth rate μ(T) from the cardinal temperature model with
//     inflection (CTMI; Rosso et al. 1993) — Tmin 4, Topt 40, Tmax 47 °C.
//   • Lag + exponential + stationary phases from the Baranyi-type
//     primary model (λ = h0/μ, logistic approach to carrying capacity K).
//   • Death phase: after a stationary period viable counts decline by
//     first-order kinetics; OD600 (turbidity) barely changes because dead
//     cells still scatter light — a key teaching point.
//   • Spectrophotometer: blank subtraction, linear range ≈ A 0.1–1.0;
//     above 1.0 readings are compressed (under-estimate).
// =====================================================================

const MEDIA = {
  LB:   { name: 'LB broth (rich)', K: 3.4, muOpt: 2.05, h0: 3.0, blankA: 0.05 },
  LB4:  { name: 'LB diluted ¼ (low nutrient)', K: 0.95, muOpt: 1.85, h0: 3.0, blankA: 0.015 },
  M9:   { name: 'M9 minimal + 0.4% glucose', K: 1.7, muOpt: 0.78, h0: 2.2, blankA: 0.005 },
};
const TMIN = 4, TOPT = 40, TMAX = 47;
const CFU_PER_OD = 8e8; // approx. E. coli cells/mL per OD600 unit (instrument dependent)

export function ctmi(T) {
  if (T <= TMIN || T >= TMAX) return 0;
  const num = (T - TMAX) * (T - TMIN) ** 2;
  const den = (TOPT - TMIN) * ((TOPT - TMIN) * (T - TOPT) - (TOPT - TMAX) * (TOPT + TMIN - 2 * T));
  return Math.max(0, num / den);
}
export function params(c) {
  const m = MEDIA[c.medium];
  let mu = m.muOpt * ctmi(c.temp), K = m.K;
  if (!c.shaking) { mu *= 0.72; K *= 0.42; }
  const lag = mu > 0 ? m.h0 / mu : Infinity;
  const od0 = c.od0 ?? 0.03;
  // time to reach 95 % of K (logistic after lag)
  const t95 = mu > 0 ? lag + Math.log((K / od0 - 1) / (1 / 0.95 - 1)) / mu : Infinity;
  const stat = c.medium === 'M9' ? 20 : 18;         // stationary duration before death (h)
  const tDeath = t95 + stat;
  const kd = 0.09 * (ctmi(c.temp) + 0.2);            // first-order death constant (h⁻¹)
  return { mu, K, lag, od0, t95, tDeath, kd, g: mu > 0 ? (Math.log(2) / mu) * 60 : Infinity };
}
export function trueOD(t, c) {
  const p = params(c);
  if (!isFinite(p.lag)) return p.od0;
  // Baranyi adjustment function A(t)
  const mu = p.mu, h0 = MEDIA[c.medium].h0;
  const A = t + Math.log(Math.exp(-mu * t) + Math.exp(-h0) - Math.exp(-mu * t - h0)) / mu;
  const y0 = Math.log(p.od0), ymax = Math.log(p.K);
  let y = y0 + mu * A - Math.log(1 + (Math.exp(mu * A) - 1) / Math.exp(ymax - y0));
  let od = Math.exp(y);
  if (t > p.tDeath) od *= Math.exp(-0.006 * (t - p.tDeath)); // slow lysis
  return od;
}
export function viable(t, c) {
  const p = params(c);
  const od = trueOD(Math.min(t, p.tDeath), c);
  let cfu = od * CFU_PER_OD;
  if (t > p.tDeath) cfu *= Math.exp(-p.kd * (t - p.tDeath));
  return cfu;
}
const condLabel = (c) => `${c.medium === 'LB' ? 'LB' : c.medium === 'LB4' ? '¼ LB' : 'M9-glucose'}, ${c.temp} °C, ${c.shaking ? 'shaking' : 'static'}`;

export default {
  get bench3d() { return bench3d; },
  intro: {
    objective: 'Follow the growth of an Escherichia coli batch culture by optical density at 600 nm, construct a growth curve, identify its phases and calculate the specific growth rate and generation time under different conditions.',
    objectives: [
      'Operate a spectrophotometer correctly: choose the wavelength, blank with sterile medium, and keep readings within the linear range.',
      'Collect a time course of OD600 measurements from a batch culture.',
      'Plot growth on linear and logarithmic axes and identify lag, exponential, stationary and death phases.',
      'Calculate the specific growth rate (μ) and generation (doubling) time (g) from exponential-phase data.',
      'Explain why OD600 measures biomass (turbidity) and not viability, and use viable counts to reveal the death phase.',
      'Compare growth kinetics at different temperatures, nutrient levels and aeration.',
    ],
    background: `
      <p>In a <b>batch culture</b> bacteria grow in a closed vessel with a finite supply of nutrients. Plotting the logarithm of cell number
      against time gives the characteristic <b>growth curve</b>:</p>
      <ol><li><b>Lag phase</b> — cells adjust to the new medium (synthesising enzymes, ribosomes); little or no increase in number.</li>
      <li><b>Exponential (log) phase</b> — cells divide by binary fission at a constant rate; ln(N) rises linearly with time.</li>
      <li><b>Stationary phase</b> — nutrient exhaustion, waste accumulation and oxygen limitation stop net growth.</li>
      <li><b>Death (decline) phase</b> — viable cells decrease, typically exponentially.</li></ol>
      <p>During exponential growth <span class="vl-code">N = N₀·e<sup>μt</sup></span>, so the specific growth rate is
      <span class="vl-code">μ = (ln N₂ − ln N₁)/(t₂ − t₁)</span> and the generation time is <span class="vl-code">g = ln 2 / μ</span>.
      Because turbidity is proportional to biomass over a limited range, <b>OD600</b> can stand in for N — but only when the
      instrument is blanked with sterile medium and readings stay within its <b>linear range</b> (about 0.1–1.0 absorbance units on most
      instruments; dilute denser samples). 600 nm is used because it is scattered by cells but only weakly absorbed by the medium and by cellular pigments.</p>
      <p>Temperature affects growth rate through enzyme kinetics: rate rises toward an optimum and then falls steeply near the maximum.
      This lab uses the cardinal-temperature model of Rosso et al. (1993) to simulate that dependence for <i>E. coli</i>.</p>`,
    concepts: [
      ['Optical density (OD600)', 'Apparent absorbance caused mainly by light scattering by cells; proportional to biomass only within the linear range.'],
      ['Blank', 'A cuvette of sterile medium used to set the instrument to zero so that only the cells contribute to the reading.'],
      ['Specific growth rate μ', 'The slope of ln(biomass) versus time during exponential growth (units h⁻¹).'],
      ['Generation time g', 'Time for the population to double: g = ln 2 / μ.'],
      ['Viable count', 'Colony-forming units per mL determined by serial dilution and plating; counts only living, culturable cells.'],
    ],
    equipment: ['Shaking incubator', 'Conical flask with medium', 'Overnight E. coli K-12 culture', 'Spectrophotometer', 'Plastic cuvettes (1 cm)', 'Micropipettes', 'Sterile medium for blank/dilution', 'Nutrient agar plates (viable counts)'],
    safety: ['E. coli K-12 is BSL-1; work aseptically and disinfect spills.', 'Wipe cuvette optical faces with lint-free tissue; hold cuvettes by the frosted sides.', 'Close the sample chamber lid before reading.'],
    simNote: 'OD600 values and viable counts are generated by a published-form growth model with instrument noise. They illustrate typical E. coli K-12 behaviour but are not measurements of a real culture.',
  },
  references: [
    { cite: 'Monod J (1949). The growth of bacterial cultures. Annual Review of Microbiology 3: 371–394.', url: 'https://doi.org/10.1146/annurev.mi.03.100149.002103' },
    { cite: 'Zwietering MH, Jongenburger I, Rombouts FM, van ’t Riet K (1990). Modeling of the bacterial growth curve. Applied and Environmental Microbiology 56(6): 1875–1881.', url: 'https://doi.org/10.1128/aem.56.6.1875-1881.1990' },
    { cite: 'Rosso L, Lobry JR, Flandrois JP (1993). An unexpected correlation between cardinal temperatures of microbial growth highlighted by a new model. Journal of Theoretical Biology 162: 447–463.', url: 'https://doi.org/10.1006/jtbi.1993.1099' },
    { cite: 'Finkel SE (2006). Long-term survival during stationary phase: evolution and the GASP phenotype. Nature Reviews Microbiology 4: 113–120.', url: 'https://doi.org/10.1038/nrmicro1340' },
    { cite: 'Parker N, Schneegurt M, et al. (2016). Microbiology. OpenStax — Ch. 9.1 How Microbes Grow.', url: 'https://openstax.org/details/books/microbiology' },
  ],

  initialState() {
    return {
      seed: Math.floor(Math.random() * 1e9), cond: { medium: 'LB', temp: 37, shaking: true }, setup: false,
      nm: null, blanked: false, inoc: null, t: 0, runs: [], run: 0,
      sample: null, dil: 1, cuvetteIn: false, lcd: null, viable: [], phases: null, g: null, logScale: true,
    };
  },

  steps: [
    { id: 'setup', title: 'Set up the culture conditions', action: 'setup',
      text: 'Choose the medium, temperature and aeration for your first culture. A standard reference curve uses <b>LB at 37 °C with shaking</b>.',
      hint: 'Any temperature between 20 and 45 °C produces measurable growth in a lab session.',
      validate: (p) => (p.temp < 15 || p.temp > 46) ? `At ${p.temp} °C <i>E. coli</i> grows extremely slowly or not at all — you would see no curve in a class period. Choose 20–45 °C.` : null,
      success: (s) => `Flask of ${MEDIA[s.cond.medium].name} pre-warmed to ${s.cond.temp} °C (${s.cond.shaking ? '200 rpm' : 'static'}).` },
    { id: 'nm', title: 'Set the wavelength', action: 'wavelength',
      text: 'Set the spectrophotometer to the wavelength used for measuring bacterial culture density.',
      validate: (p) => p.nm === 600 ? null : p.nm === 260 ? '260 nm is the absorbance maximum of nucleic acids, not a turbidity wavelength. Rich media also absorb strongly in the UV.' : p.nm === 280 ? '280 nm measures protein (aromatic amino acids), not cell density.' : '420 nm is strongly absorbed by yellow media components and pigments. Turbidity is measured at 600 nm.',
      why: 'At 600 nm cells scatter light, while the medium and cell pigments absorb little — so the signal mainly reflects biomass.',
      success: 'λ = 600 nm.' },
    { id: 'blank', title: 'Blank the instrument', action: 'blank',
      text: 'Fill a cuvette with the appropriate blank and set the instrument to zero absorbance.',
      validate: (p) => p.with === 'medium' ? null : 'Blank with <b>sterile medium of the same type</b>, not water — otherwise the medium’s own absorbance is added to every reading.',
      success: 'Zeroed against sterile medium (A600 = 0.000).' },
    { id: 'inoc', title: 'Inoculate the flask', action: 'inoculate',
      text: 'Inoculate 50 mL of pre-warmed medium with overnight culture to give a <b>1:100 dilution</b> (starting OD600 ≈ 0.03).',
      hint: '1:100 of 50 mL is 0.5 mL.',
      validate: (p) => p.vol === 0.5 ? null : p.vol < 0.5 ? 'That gives a starting OD below the instrument’s reliable detection limit; early readings would be noise.' : 'Too much inoculum (1:10): the culture starts dense, the exponential phase becomes very short and carry-over of spent medium affects the lag.',
      success: 'Flask inoculated (1:100). Start the clock: t = 0 h.' },
    { id: 't0', title: 'Measure the t = 0 sample', action: 'read',
      text: 'Withdraw 1 mL aseptically, transfer it to a cuvette, insert it and read A600 <b>immediately</b> at t = 0.',
      hint: 'Use the sampling buttons 1 → 4 in order in the spectrophotometer panel.',
      validate: (p) => p.t === 0 ? null : 'The first reading must be taken at t = 0 h, straight after inoculation.',
      success: 'Baseline recorded.' },
    { id: 'curve', title: 'Collect the growth curve', action: 'read',
      text: 'Advance the incubator and take readings until you have <b>≥ 12 time points spanning at least 24 h</b>, with <b>≥ 4 points in exponential phase</b>. Keep every reading within the linear range (dilute when A600 > 1.0).',
      hint: 'Sample every 0.5–1 h during the first 6–8 h, then less often. The quick “Sample & read” button repeats the sampling routine.',
      validate: (p, s) => {
        const R = s.runs[s.run].readings.filter((r) => !r.flag);
        const pr = params(s.runs[s.run].cond);
        const exp = R.filter((r) => r.t > pr.lag + 0.2 && r.od < 0.5 * pr.K).length;
        const span = R.length ? Math.max(...R.map((r) => r.t)) : 0;
        const ok = R.length >= 12 && span >= 24 && exp >= 4;
        return ok ? null : { wait: `Valid points: ${R.length}/12 · time span ${span} h / 24 h · exponential-phase points ${exp}/4`, title: 'Reading recorded' };
      },
      success: 'Complete growth curve collected.' },
    { id: 'viable', title: 'Measure viable counts', action: 'viable',
      text: 'OD cannot tell living from dead cells. Perform <b>serial-dilution plate counts at ≥ 3 time points</b>, including at least one at <b>≥ 40 h</b>.',
      hint: 'Advance the incubator past 40 h and use “Viable count (plate)”. Choose a dilution that gives 25–300 colonies.',
      validate: (p, s) => {
        const v = s.viable.filter((x) => x.run === s.run && x.count >= 25 && x.count <= 300);
        const late = v.some((x) => x.t >= 40);
        return v.length >= 3 && late ? null : { wait: `Countable plates (25–300 colonies): ${v.length}/3 · late time point ≥ 40 h: ${late ? 'yes' : 'no'}` };
      },
      success: 'Viable counts collected — compare them with OD600.' },
    { id: 'phases', title: 'Identify the growth phases', action: 'phases',
      text: 'Using the graph (log scale helps), enter the time at which the <b>lag phase ends</b>, the time <b>stationary phase begins</b> and the time the <b>death phase begins</b> (from viable counts).',
      validate: (p, s) => {
        const pr = params(s.runs[s.run].cond);
        const errs = [];
        if (!(p.lag >= pr.lag - 1.2 && p.lag <= pr.lag + 1.5)) errs.push('end of lag: look for where ln(OD) first begins to rise steadily');
        if (!(p.stat >= pr.t95 - 3 && p.stat <= pr.t95 + 3.5)) errs.push('start of stationary: where OD stops increasing');
        if (!(p.death >= pr.tDeath - 8 && p.death <= pr.tDeath + 10)) errs.push('start of death: where viable counts begin to fall even though OD is ~constant');
        return errs.length ? 'Check: ' + errs.join('; ') + '.' : null;
      },
      success: 'Phases correctly identified.' },
    { id: 'rate', title: 'Calculate the generation time', action: 'rate',
      text: 'Choose two time points within exponential phase. Calculate <b>μ = (ln OD₂ − ln OD₁)/(t₂ − t₁)</b> and <b>g = ln 2/μ</b>. Enter g in minutes.',
      hint: 'Use the ln(OD) column in the data table. Pick points at least 1 h apart, both after lag and well below the plateau.',
      validate: (p, s) => {
        const pr = params(s.runs[s.run].cond);
        return Math.abs(p.g - pr.g) / pr.g <= 0.2 ? null : `Your value (${p.g} min) is not consistent with the slope of the exponential phase. Make sure both points are in the straight part of the ln(OD) plot and that you used natural logarithms and hours → minutes.`;
      },
      success: (s) => `Correct — g ≈ ${params(s.runs[s.run].cond).g.toFixed(0)} min (model value), μ ≈ ${params(s.runs[s.run].cond).mu.toFixed(2)} h⁻¹.` },
    { id: 'compare', title: 'Compare a second growth condition', action: 'compare',
      text: 'Start a <b>new culture under a different condition</b> (temperature, medium or aeration) and collect ≥ 10 valid points over ≥ 20 h. The automated sampler may be used for this comparison run.',
      validate: (p, s) => {
        const r = s.runs[s.run];
        const n = r.readings.filter((x) => !x.flag).length, span = r.readings.length ? Math.max(...r.readings.map((x) => x.t)) : 0;
        return s.run > 0 && n >= 10 && span >= 20 ? null : { wait: `Comparison run: ${n}/10 valid points · span ${span}/20 h` };
      },
      success: 'Second condition recorded. Both curves are overlaid in the results.' },
  ],

  mount(ctx, ws) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const R = ctx.rng(S.seed);
    const run = () => S.runs[S.run];

    /* ---------- controls ---------- */
    const medSel = h('select', { class: 'vl-select' }, Object.entries(MEDIA).map(([k, m]) => h('option', { value: k }, m.name)));
    const tempIn = h('input', { type: 'range', min: 4, max: 47, step: 1, value: S.cond.temp });
    const tempOut = h('output', null, S.cond.temp + ' °C');
    tempIn.addEventListener('input', () => { tempOut.textContent = tempIn.value + ' °C'; });
    const shakeSel = h('div', { class: 'vl-seg' }, h('button', { class: 'on', type: 'button' }, 'Shaking 200 rpm'), h('button', { type: 'button' }, 'Static'));
    let shaking = true;
    [...shakeSel.children].forEach((b, i) => b.addEventListener('click', () => { shaking = i === 0; [...shakeSel.children].forEach((x, j) => x.classList.toggle('on', j === i)); }));
    const setupBtn = h('button', { class: 'vl-btn primary', onclick: () => {
      const cond = { medium: medSel.value, temp: +tempIn.value, shaking };
      if (S.setup && !ctx.protocolDone && ctx.step?.id !== 'compare') return ctx.feedback('info', 'Your culture is already running. Finish this run first.');
      if (ctx.step?.id === 'compare' || ctx.protocolDone) {
        const prev = run();
        if (prev && prev.cond.medium === cond.medium && prev.cond.temp === cond.temp && prev.cond.shaking === cond.shaking) return ctx.feedback('warn', 'Choose a condition that differs from the previous run so the comparison is meaningful.');
        if (cond.temp < 15 || cond.temp > 46) return ctx.feedback('err', 'No measurable growth expected at this temperature within the session.');
        S.runs.push({ cond, readings: [], inoculated: true }); S.run = S.runs.length - 1; S.cond = cond; S.t = 0; S.lcd = null;
        ctx.record('New comparison culture', { condition: condLabel(cond) });
        ctx.save(); refresh(); return;
      }
      if (ctx.act('setup', cond)) { S.cond = cond; S.setup = true; ctx.save(); refresh(); }
    } }, 'Prepare flask');

    const nmSel = h('div', { class: 'vl-seg' }, [260, 280, 420, 600].map((nm) => h('button', { type: 'button', onclick: () => { if (ctx.act('wavelength', { nm })) { S.nm = nm; ctx.save(); refresh(); } } }, nm + ' nm')));
    const blankRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => doBlank('water') }, 'Blank: distilled water'),
      h('button', { class: 'vl-btn sm', onclick: () => doBlank('medium') }, 'Blank: sterile medium'));
    function doBlank(w) { if (!S.nm) return ctx.feedback('warn', 'Set the wavelength first.'); if (ctx.act('blank', { with: w })) { S.blanked = true; S.lcd = '0.000'; ctx.save(); refresh(); } }
    const inocRow = h('div', { class: 'vl-row' }, [0.05, 0.5, 5].map((v) => h('button', { class: 'vl-btn sm', onclick: () => {
      if (!S.blanked) return ctx.feedback('warn', 'Prepare and blank the spectrophotometer before inoculating — the t = 0 reading must be taken immediately.');
      if (ctx.act('inoculate', { vol: v })) { S.inoc = v; S.runs = [{ cond: { ...S.cond, od0: 0.03 }, readings: [], inoculated: true }]; S.run = 0; S.t = 0; ctx.save(); refresh(); }
    } }, `${v} mL`)));

    // incubator clock
    const clock = h('div', { class: 'vl-lcd' });
    const adv = h('div', { class: 'vl-row' }, [0.5, 1, 2, 4, 8].map((dt) => h('button', { class: 'vl-btn sm', onclick: () => advance(dt) }, `+${dt} h`)));
    function advance(dt) {
      if (!run()) return ctx.feedback('warn', 'Inoculate the flask first.');
      if (!run().readings.some((r) => r.t === 0)) return ctx.feedback('warn', 'Take the t = 0 reading before incubating — otherwise you lose the baseline.', 'Out of order');
      S.t = Math.min(60, +(S.t + dt).toFixed(1)); S.sample = null; S.cuvetteIn = false; S.lcd = null; ctx.save(); refresh();
    }

    // sampling sequence
    const dilSel = h('select', { class: 'vl-select', onchange: (e) => { S.dil = +e.target.value; ctx.save(); } }, [1, 2, 5, 10, 20].map((d) => h('option', { value: d, selected: S.dil === d || null }, d === 1 ? 'undiluted' : `1:${d} in sterile medium`)));
    const sBtns = {
      withdraw: h('button', { class: 'vl-btn sm', onclick: () => { if (!run()) return ctx.feedback('warn', 'No culture yet.'); S.sample = { t: S.t }; S.cuvetteIn = false; ctx.save(); refresh(); } }, '1 · Withdraw 1 mL'),
      cuvette: h('button', { class: 'vl-btn sm', onclick: () => { if (!S.sample) return ctx.feedback('warn', 'Withdraw a sample first.'); S.cuvetteIn = true; S.sample.dil = S.dil; ctx.save(); refresh(); } }, '2–3 · Dilute, fill & insert cuvette'),
      read: h('button', { class: 'vl-btn sm primary', onclick: () => doRead() }, '4 · Read A600'),
      quick: h('button', { class: 'vl-btn sm', onclick: () => { if (!run()?.readings.length) return ctx.feedback('warn', 'Do the first reading step by step.'); S.sample = { t: S.t, dil: S.dil }; S.cuvetteIn = true; doRead(); } }, '⚡ Sample & read'),
    };
    function doRead() {
      if (!S.blanked || S.nm !== 600) return ctx.feedback('warn', 'Set 600 nm and blank the instrument first.');
      if (!run()) return ctx.feedback('warn', 'Inoculate the flask first.');
      if (!S.cuvetteIn || !S.sample) return ctx.feedback('warn', 'Insert a cuvette containing your sample first.');
      const c = run().cond;
      const od = trueOD(S.t, c);
      const x = od / S.sample.dil;
      let A = x > 1 ? 1 + 0.32 * (x - 1) : x;                         // detector non-linearity
      A = Math.max(0, A * (1 + R.normal(0, 0.015)) + R.normal(0, 0.003));
      const flag = A > 1.0;
      const odCalc = A * S.sample.dil;
      const reading = { t: S.t, A: +A.toFixed(3), dil: S.sample.dil, od: +odCalc.toFixed(3), flag };
      const before = run().readings;
      const rs = before.filter((r) => r.t !== S.t);
      rs.push(reading); rs.sort((a, b) => a.t - b.t); run().readings = rs;
      if (!ctx.act('read', { t: S.t })) { run().readings = before; return; }
      S.lcd = A.toFixed(3); S.sample = null; S.cuvetteIn = false;
      ctx.record(`OD600 t=${S.t} h`, { A600: reading.A, dilution: '1:' + reading.dil, OD: reading.od, range: flag ? 'ABOVE linear range' : 'ok' });
      if (flag) ctx.mistake('linear-' + S.run, `A reading of A600 = ${A.toFixed(2)} is <b>above the linear range</b>; the true density is under-estimated. Re-read the same time point using a dilution (e.g. 1:10).`);
      else if (!run().readings.some((r) => r.flag)) ctx.clearMistake('linear-' + S.run);
      if (S.run > 0) ctx.act('compare');
      ctx.save(); refresh();
    }
    const autoBtn = h('button', { class: 'vl-btn sm', onclick: () => {
      if (S.run === 0) return ctx.feedback('warn', 'The automated sampler is only for comparison runs — collect your first curve by hand.');
      for (let t = 0; t <= 24; t += 1) {
        const c = run().cond, od = trueOD(t, c);
        const dil = od > 0.9 ? (od > 4.5 ? 20 : 10) : 1;
        const A = Math.max(0, (od / dil) * (1 + R.normal(0, 0.015)) + R.normal(0, 0.003));
        const rs = run().readings.filter((r) => r.t !== t); rs.push({ t, A: +A.toFixed(3), dil, od: +(A * dil).toFixed(3), flag: false, auto: true }); rs.sort((a, b) => a.t - b.t); run().readings = rs;
      }
      S.t = Math.max(S.t, 24);
      ctx.record('Automated sampler 0–24 h', { condition: condLabel(run().cond) });
      ctx.act('compare'); ctx.save(); refresh();
    } }, '🤖 Automated sampler 0–24 h (comparison only)');

    // viable count
    const vDil = h('select', { class: 'vl-select' }, [4, 5, 6, 7, 8].map((e) => h('option', { value: e, selected: e === 6 || null }, `plate 100 µL of 10⁻${e}`)));
    const vBtn = h('button', { class: 'vl-btn sm', onclick: () => {
      if (!run()) return ctx.feedback('warn', 'No culture yet.');
      const e = +vDil.value;
      const cfu = viable(S.t, run().cond);
      const lam = cfu * 0.1 * Math.pow(10, -e);
      const count = R.poisson(Math.min(lam, 5000));
      const est = count * 10 * Math.pow(10, e);
      const entry = { run: S.run, t: S.t, dilExp: e, count, cfu: est };
      S.viable.push(entry);
      const ok = count >= 25 && count <= 300;
      ctx.record(`Viable count t=${S.t} h`, { dilution: `10^-${e}`, colonies: count > 1000 ? 'TNTC' : count, CFU_per_mL: ok ? est.toExponential(2) : 'not countable' });
      ctx.feedback(ok ? 'info' : 'warn', ok ? `${count} colonies on the 10⁻${e} plate → ${est.toExponential(2)} CFU/mL.` : count > 300 ? `${count > 1000 ? 'Too numerous to count (TNTC)' : count + ' colonies (too many)'} — plate a higher dilution.` : `${count} colonies — too few for a reliable count; plate a lower dilution.`, 'Plate count after incubation');
      ctx.act('viable');
      ctx.save(); refresh();
    } }, '🧫 Viable count (plate)');

    // analysis inputs
    const lagIn = h('input', { class: 'vl-input mono', type: 'number', step: '0.5', placeholder: 'h' });
    const statIn = h('input', { class: 'vl-input mono', type: 'number', step: '0.5', placeholder: 'h' });
    const deathIn = h('input', { class: 'vl-input mono', type: 'number', step: '1', placeholder: 'h' });
    const gIn = h('input', { class: 'vl-input mono', type: 'number', step: '1', placeholder: 'min' });
    const phaseBtn = h('button', { class: 'vl-btn sm', onclick: () => {
      const p = { lag: +lagIn.value, stat: +statIn.value, death: +deathIn.value };
      if (![lagIn, statIn, deathIn].every((i) => i.value !== '')) return ctx.feedback('warn', 'Enter all three times.');
      if (ctx.act('phases', p)) { S.phases = p; ctx.save(); }
    } }, 'Check phases');
    const gBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (gIn.value === '') return; if (ctx.act('rate', { g: +gIn.value })) { S.g = +gIn.value; ctx.save(); } } }, 'Check g');

    /* ---------- illustration ---------- */
    const scene = h('div', { html: sceneSVG() });
    const chartEl = h('div');
    const vChartEl = h('div');
    const tableEl = h('div', { class: 'vl-table-wrap', style: { maxHeight: '260px', overflow: 'auto' } });
    const scaleSeg = h('div', { class: 'vl-seg' }, h('button', { type: 'button' }, 'Linear'), h('button', { type: 'button' }, 'Log scale'));
    [...scaleSeg.children].forEach((b, i) => b.addEventListener('click', () => { S.logScale = i === 1; ctx.save(); refresh(); }));
    const status = h('div', { class: 'vl-small vl-muted' });

    ws.append(h('div', { class: 'vl-ws-toolbar' }, h('b', { class: 'vl-small' }, 'Growth-kinetics bench'), h('span', { class: 'grow' }), status),
      h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
        h('div', { class: 'vl-col' }, scene,
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, h('span', null, 'Growth curve (live)'), scaleSeg), chartEl),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Viable count (CFU/mL, log scale)'), vChartEl),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Data table'), tableEl)),
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Culture flask & incubator'),
            h('div', { class: 'vl-ctrl' }, h('label', null, 'Medium'), h('span'), medSel),
            h('div', { class: 'vl-ctrl' }, h('label', null, 'Temperature'), tempOut, tempIn),
            h('div', { class: 'vl-ctrl' }, h('label', null, 'Aeration'), h('span'), shakeSel),
            setupBtn, h('div', { class: 'vl-sep' }),
            h('div', { class: 'vl-small', style: { fontWeight: 700, marginBottom: '.3rem' } }, 'Inoculum from overnight culture into 50 mL'), inocRow,
            h('div', { class: 'vl-sep' }), clock, h('div', { style: { marginTop: '.45rem' } }, adv)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Spectrophotometer'),
            h('div', { class: 'vl-lcd', id: 'spec' }), h('div', { style: { margin: '.5rem 0' } }, nmSel), blankRow,
            h('div', { class: 'vl-sep' }),
            h('div', { class: 'vl-ctrl' }, h('label', null, 'Sample dilution'), h('span'), dilSel),
            h('div', { class: 'vl-row' }, sBtns.withdraw, sBtns.cuvette, sBtns.read), h('div', { class: 'vl-row', style: { marginTop: '.4rem' } }, sBtns.quick, autoBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Viable count'), h('div', { class: 'vl-row' }, h('div', { style: { flex: 1 } }, vDil), vBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Analysis'),
            h('div', { class: 'vl-kv', style: { gridTemplateColumns: '1fr 110px', alignItems: 'center', gap: '.35rem .6rem' } },
              h('dt', null, 'Lag phase ends at (h)'), h('dd', null, lagIn),
              h('dt', null, 'Stationary begins at (h)'), h('dd', null, statIn),
              h('dt', null, 'Death phase begins at (h)'), h('dd', null, deathIn)),
            h('div', { style: { marginTop: '.4rem' } }, phaseBtn), h('div', { class: 'vl-sep' }),
            h('div', { class: 'vl-formula' }, 'μ = (ln OD₂ − ln OD₁) / (t₂ − t₁)   ·   g = ln 2 / μ'),
            h('div', { class: 'vl-row' }, h('div', { style: { width: '120px' } }, gIn), gBtn))))));

    const chart = charts.lineChart(chartEl, { series: [], x: { label: 'Time (h)', short: 't', min: 0 }, y: { label: 'OD600', short: 'OD' }, height: 280 });
    const vchart = charts.lineChart(vChartEl, { series: [], x: { label: 'Time (h)', short: 't', min: 0 }, y: { label: 'CFU/mL', log: true, short: 'CFU' }, height: 220 });

    function refresh() {
      medSel.value = S.cond.medium;
      [...nmSel.children].forEach((b) => b.classList.toggle('on', b.textContent === S.nm + ' nm'));
      ws.querySelector('#spec').textContent = `λ ${S.nm ?? '---'} nm   A ${S.lcd ?? (S.blanked ? '0.000' : '-.---')}`;
      clock.textContent = `t = ${S.t.toFixed(1)} h   ${run() ? condLabel(run().cond) : 'no culture'}`;
      status.textContent = run() ? `Run ${S.run + 1}: ${condLabel(run().cond)}` : 'Set up the culture';
      [...scaleSeg.children].forEach((b, i) => b.classList.toggle('on', (i === 1) === S.logScale));
      const colors = ['#E28C99', '#6366f1', '#10b981', '#f59e0b', '#06b6d4'];
      const series = [];
      S.runs.forEach((r, i) => {
        const ok = r.readings.filter((x) => !x.flag);
        series.push({ name: `Run ${i + 1}: ${condLabel(r.cond)}`, points: ok.map((x) => [x.t, x.od]), color: colors[i % colors.length] });
        const bad = r.readings.filter((x) => x.flag);
        if (bad.length) series.push({ name: 'above linear range', points: bad.map((x) => [x.t, x.od]), color: '#ef4444', line: false, hollow: true, legend: i === 0 });
      });
      chart.update({ series, y: { label: S.logScale ? 'OD600 (log scale)' : 'OD600', log: S.logScale, floor: 0.005, short: 'OD' } });
      const vs = S.runs.map((r, i) => ({ name: `Run ${i + 1}`, color: colors[i % colors.length], points: S.viable.filter((v) => v.run === i && v.count >= 25 && v.count <= 300).map((v) => [v.t, v.cfu]) })).filter((s) => s.points.length);
      vchart.update({ series: vs.length ? vs : [{ points: [], name: '' }] });
      const rr = run()?.readings || [];
      tableEl.innerHTML = '';
      tableEl.append(h('table', { class: 'vl-table' },
        h('thead', null, h('tr', null, ['t (h)', 'A600', 'dilution', 'OD600', 'ln OD'].map((t) => h('th', { class: 'num' }, t)))),
        h('tbody', null, rr.length ? rr.map((r) => h('tr', { style: r.flag ? { color: '#ef4444' } : null },
          h('td', { class: 'num' }, r.t), h('td', { class: 'num' }, r.A.toFixed(3) + (r.flag ? ' ⚠' : '')), h('td', { class: 'num' }, r.dil === 1 ? '—' : '1:' + r.dil),
          h('td', { class: 'num' }, r.od.toFixed(3)), h('td', { class: 'num' }, r.od > 0 ? Math.log(r.od).toFixed(3) : '—')))
          : h('tr', null, h('td', { colspan: 5, class: 'vl-muted' }, 'No readings yet')))));
      scene.innerHTML = sceneSVG(run() ? trueOD(S.t, run().cond) : 0, S.cuvetteIn, S.cond.shaking);
    }
    refresh();
    return { update: refresh };
  },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const colors = ['#E28C99', '#6366f1', '#10b981', '#f59e0b', '#06b6d4'];
    const main = S.runs[0];
    const pr = params(main.cond);
    const lin = h('div'), log = h('div'), via = h('div');
    el.append(
      h('div', { class: 'two' },
        h('div', { class: 'vl-card' }, ctx.h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Growth curves — ln scale (OD600)'), log),
        h('div', { class: 'vl-card' }, ctx.h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Linear scale'), lin)),
      h('div', { class: 'vl-card' }, ctx.h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'OD600 vs viable count — run 1'), via,
        h('p', { class: 'vl-small vl-muted' }, 'OD600 (turbidity) stays almost constant in late stationary/death phase while viable counts fall: dead and non-culturable cells still scatter light.')));
    const bands = [
      { x0: 0, x1: pr.lag, label: 'lag', color: '#94a3b8', opacity: 0.12 },
      { x0: pr.lag, x1: pr.t95 - 1.5, label: 'exponential', color: '#10b981', opacity: 0.1 },
      { x0: pr.t95 - 1.5, x1: pr.tDeath, label: 'stationary', color: '#6366f1', opacity: 0.08 },
      { x0: pr.tDeath, x1: 60, label: 'death', color: '#ef4444', opacity: 0.08 },
    ];
    const ser = S.runs.map((r, i) => ({ name: `Run ${i + 1}: ${condLabel(r.cond)}`, color: colors[i], points: r.readings.filter((x) => !x.flag).map((x) => [x.t, x.od]) }));
    charts.lineChart(log, { series: ser, bands, x: { label: 'Time (h)', short: 't', min: 0 }, y: { label: 'OD600 (log scale)', log: true, floor: 0.005, short: 'OD' }, height: 300 });
    charts.lineChart(lin, { series: ser, x: { label: 'Time (h)', short: 't', min: 0 }, y: { label: 'OD600', short: 'OD' }, height: 300 });
    const v1 = S.viable.filter((v) => v.run === 0 && v.count >= 25 && v.count <= 300).map((v) => [v.t, v.cfu]);
    charts.lineChart(via, { series: [
      { name: 'Viable count (CFU/mL)', color: '#10b981', points: v1 },
      { name: 'OD600 × 8×10⁸ (biomass estimate)', color: '#E28C99', dashed: true, points: main.readings.filter((x) => !x.flag).map((x) => [x.t, x.od * CFU_PER_OD]) }],
      bands, x: { label: 'Time (h)', short: 't', min: 0 }, y: { label: 'cells or CFU per mL (log)', log: true, short: 'n' }, height: 300 });

    const rows = S.runs.map((r, i) => {
      const p = params(r.cond);
      const ok = r.readings.filter((x) => !x.flag);
      const exp = ok.filter((x) => x.t > p.lag + 0.2 && x.od < 0.5 * p.K && x.od > 0.02);
      const fit = charts.linreg(exp.map((x) => [x.t, Math.log(x.od)]));
      const mu = exp.length >= 2 ? fit.b : NaN;
      return { i, cond: r.cond, n: ok.length, mu, g: (Math.log(2) / mu) * 60, max: ok.length ? Math.max(...ok.map((x) => x.od)) : NaN, r2: fit.r2, p };
    });
    el.append(h('div', { class: 'vl-card' }, ctx.h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Kinetic parameters from your data'),
      h('div', { class: 'vl-table-wrap', style: { marginTop: '.6rem' } }, h('table', { class: 'vl-table' },
        h('thead', null, h('tr', null, ['Run', 'Condition', 'Valid points', 'μ (h⁻¹, regression on exp. phase)', 'g (min)', 'R²', 'Max OD600'].map((t, k) => h('th', { class: k > 1 ? 'num' : '' }, t)))),
        h('tbody', null, rows.map((r) => h('tr', null, h('td', null, r.i + 1), h('td', null, condLabel(r.cond)), h('td', { class: 'num' }, r.n),
          h('td', { class: 'num' }, isFinite(r.mu) ? r.mu.toFixed(2) : '—'), h('td', { class: 'num' }, isFinite(r.g) ? r.g.toFixed(0) : '—'),
          h('td', { class: 'num' }, isFinite(r.r2) ? r.r2.toFixed(3) : '—'), h('td', { class: 'num' }, isFinite(r.max) ? r.max.toFixed(2) : '—')))))),
      h('div', { class: 'vl-prose vl-small', style: { marginTop: '.7rem' }, html: interpret(rows) })));
    return {
      csv: () => ({ filename: 'lab02-growth-curve.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 02 (E. coli K-12 growth model)'],
        ['run', 'condition', 'time_h', 'A600_reading', 'dilution_factor', 'OD600', 'ln_OD600', 'above_linear_range'],
        ...S.runs.flatMap((r, i) => r.readings.map((x) => [i + 1, condLabel(r.cond), x.t, x.A, x.dil, x.od, x.od > 0 ? Math.log(x.od).toFixed(4) : '', x.flag ? 'yes' : 'no'])),
        [],
        ['run', 'time_h', 'plated_dilution', 'colonies', 'CFU_per_mL'],
        ...S.viable.map((v) => [v.run + 1, v.t, `1e-${v.dilExp}`, v.count, v.count >= 25 && v.count <= 300 ? v.cfu.toExponential(3) : 'not countable']),
      ] }),
    };
  },

  troubleshoot: [
    { id: 'plateau', title: 'A plateau that is too low',
      scenario: 'Group B used the same strain and medium as everyone else, but their curve flattens at OD600 ≈ 1.2 while other groups reach ≈ 3. Their table shows undiluted readings at every time point.',
      render: (el, ctx) => { const c = { medium: 'LB', temp: 37, shaking: true }; const pts = []; const pts2 = []; for (let t = 0; t <= 14; t += 1) { const od = trueOD(t, c); pts.push([t, od]); pts2.push([t, od > 1 ? 1 + 0.32 * (od - 1) : od]); } ctx.charts.lineChart(el, { series: [{ name: 'Expected', points: pts, color: '#94a3b8', dashed: true }, { name: 'Group B', points: pts2, color: '#ef4444' }], x: { label: 'Time (h)' }, y: { label: 'OD600' }, height: 200 }); },
      options: ['The culture ran out of glucose early', 'Readings above ≈1.0 were outside the linear range and should have been diluted', 'The incubator was too hot', 'They blanked with medium'],
      answer: 1, explain: 'At high cell density light is scattered more than once and the detector response saturates, so absorbance under-reports density.',
      fix: 'Dilute dense samples (e.g. 1:10 in sterile medium) so A600 stays below ≈1.0, then multiply by the dilution factor.' },
    { id: 'offset', title: 'Every reading is too high by the same amount',
      scenario: 'The t = 0 reading is 0.08 (expected ≈ 0.03) and every subsequent value is ≈ 0.05 higher than the class average, even in lag phase.',
      options: ['The spectrophotometer was blanked with water instead of sterile LB', 'The culture was contaminated', 'The cuvette was inserted the wrong way', 'The wavelength was 600 nm'],
      answer: 0, explain: 'LB absorbs slightly at 600 nm; blanking with water leaves the medium’s absorbance in every reading — a constant positive offset.',
      fix: 'Blank with a cuvette of the same sterile medium used for the culture.' },
    { id: 'od-death', title: '“We never saw a death phase”',
      scenario: 'A group followed OD600 for 48 h and concluded the culture never entered a death phase, because OD stayed constant.',
      options: ['They should have measured at 260 nm', 'OD600 measures turbidity from living and dead cells alike; viable counts are needed to detect death', 'Death phase does not exist in E. coli', 'They forgot to shake the flask'],
      answer: 1, explain: 'Dead cells still scatter light, so turbidity hides the fall in viability. Plate counts (CFU/mL) reveal the decline.',
      fix: 'Combine OD600 with serial-dilution plate counts at late time points.' },
  ],

  challenge: {
    title: 'Identify an unknown growth pattern',
    intro: 'A culture was grown under one of four conditions. Analyse its OD600 curve (simulated data), estimate the generation time and identify the condition.',
    mount(el, ctx) {
      const { h, charts } = ctx;
      const OPTS = [
        { medium: 'LB', temp: 37, shaking: true }, { medium: 'LB', temp: 25, shaking: true },
        { medium: 'M9', temp: 37, shaking: true }, { medium: 'LB', temp: 37, shaking: false },
      ];
      let cur;
      const chartEl = h('div'), fb = h('div');
      const opts = h('div', { class: 'vl-row' });
      const newOne = () => {
        const r = ctx.rng(Math.floor(Math.random() * 1e9));
        cur = Math.floor(r() * OPTS.length);
        const c = OPTS[cur];
        const pts = [];
        for (let t = 0; t <= 24; t += 1) { const od = trueOD(t, c); pts.push([t, +(od * (1 + r.normal(0, 0.02))).toFixed(3)]); }
        charts.lineChart(chartEl, { series: [{ name: 'Unknown culture', points: pts, color: '#f59e0b' }], x: { label: 'Time (h)', short: 't' }, y: { label: 'OD600 (log scale)', log: true, floor: 0.01, short: 'OD' }, height: 240 });
        fb.innerHTML = '';
        opts.innerHTML = '';
        OPTS.forEach((o, i) => opts.append(h('button', { class: 'vl-btn sm', onclick: () => {
          ctx.attempt();
          const p = params(OPTS[cur]);
          fb.innerHTML = '';
          fb.append(h('div', { class: `vl-fb ${i === cur ? 'ok' : 'err'}`, html: i === cur
            ? `<b>Correct!</b> ${condLabel(o)}: μ ≈ ${p.mu.toFixed(2)} h⁻¹ (g ≈ ${p.g.toFixed(0)} min), max OD ≈ ${p.K.toFixed(1)}.`
            : 'Not this one. Compare the exponential slope (generation time) <i>and</i> the final OD: temperature mainly changes the rate, nutrients and aeration change the yield.' }));
          if (i === cur) ctx.solved();
        } }, condLabel(o))));
      };
      el.append(chartEl, h('div', { class: 'vl-small', style: { margin: '.4rem 0' } }, 'Which condition produced this curve?'), opts, fb, h('div', { style: { marginTop: '.5rem' } }, h('button', { class: 'vl-btn sm ghost', onclick: newOne }, '↻ New unknown')));
      newOne();
    },
  },

  quiz: [
    { type: 'mcq', q: 'Why must the spectrophotometer be blanked with <b>sterile medium</b> rather than water?',
      options: ['Water damages plastic cuvettes', 'So that the medium’s own absorbance is subtracted and only the cells contribute to the reading', 'Medium makes cells more turbid', 'Blanking is only needed for UV wavelengths'],
      answer: 1, explain: 'The blank sets the instrument zero; any absorbance of the medium is then excluded from sample readings.' },
    { type: 'calc', q: 'In exponential phase OD600 rises from 0.10 at t = 2.0 h to 0.80 at t = 3.5 h. What is the generation time?',
      options: ['15 min', '30 min', '45 min', '90 min'],
      answer: 1, explain: 'μ = ln(0.80/0.10)/1.5 h = 2.079/1.5 = 1.386 h⁻¹; g = ln 2/μ = 0.5 h = 30 min. (Three doublings in 1.5 h.)' },
    { type: 'data', q: 'On a plot of ln(OD600) against time, the exponential phase appears as…',
      options: ['a horizontal line', 'a straight line with positive slope equal to μ', 'an S-shaped curve', 'a line with negative slope'],
      answer: 1, explain: 'ln N = ln N₀ + μt, so exponential growth is linear on a logarithmic axis with slope μ.' },
    { type: 'interpret', q: 'Between 30 and 48 h, OD600 stays at 3.1 while viable counts fall from 2×10⁹ to 3×10⁸ CFU/mL. The best interpretation is…',
      options: ['The measurements contradict each other, so one is wrong', 'The culture is in death phase; dead cells still contribute to turbidity', 'The culture is still growing exponentially', 'The plates were contaminated'],
      answer: 1, explain: 'Turbidity reflects total biomass (live + dead); only viable counts reveal the decline in living cells.' },
    { type: 'mcq', q: 'Lowering the incubation temperature from 37 °C to 25 °C would mainly…',
      options: ['increase the final OD dramatically', 'decrease the specific growth rate and lengthen the lag phase', 'abolish the stationary phase', 'have no effect because LB is rich'],
      answer: 1, explain: 'Enzyme-catalysed processes slow down below the optimum, so μ decreases and adaptation (lag) takes longer.' },
    { type: 'troubleshoot', q: 'A reading of A600 = 1.65 is obtained for an undiluted sample. What should you do?',
      options: ['Record it as OD 1.65', 'Dilute the sample (e.g. 1:10 in sterile medium), re-read, and multiply by 10', 'Re-blank with water', 'Switch to 260 nm'],
      answer: 1, explain: 'Above ≈1.0 the absorbance–density relationship is no longer linear; diluting brings the reading back into the reliable range.' },
    { type: 'data', q: 'Culture A (LB) plateaus at OD 3.4; culture B (¼-strength LB) plateaus at OD 0.95 with almost the same exponential slope. What does this show?',
      options: ['Nutrient concentration sets the yield (carrying capacity) more than the growth rate', 'Culture B was contaminated', 'Culture B grew faster', 'Temperature differed'],
      answer: 0, explain: 'Diluted medium supports fewer cells (lower yield) but the cells can still grow at a similar rate until nutrients run out (Monod: μ saturates at modest substrate levels).' },
    { type: 'mcq', q: 'Why is a shaking incubator normally used for <i>E. coli</i> growth curves?',
      options: ['To keep cells from dividing', 'To aerate the culture so oxygen does not limit growth', 'To heat the medium', 'To lyse dead cells'],
      answer: 1, explain: 'E. coli grows fastest aerobically; shaking increases oxygen transfer into the liquid. Static cultures become oxygen-limited at lower density.' },
  ],
};

function interpret(rows) {
  const r0 = rows[0];
  let s = `<p>Run 1 (${condLabel(r0.cond)}): regression on your exponential-phase points gives μ ≈ <b>${isFinite(r0.mu) ? r0.mu.toFixed(2) : '—'} h⁻¹</b>, i.e. a generation time of ≈ <b>${isFinite(r0.g) ? r0.g.toFixed(0) : '—'} min</b>${isFinite(r0.r2) ? ` (R² = ${r0.r2.toFixed(3)})` : ''}. The model’s underlying value is ${r0.p.g.toFixed(0)} min.</p>`;
  if (rows.length > 1) {
    const r1 = rows[1];
    const faster = r1.g < r0.g;
    s += `<p>Run 2 (${condLabel(r1.cond)}) grew <b>${faster ? 'faster' : 'more slowly'}</b> (g ≈ ${isFinite(r1.g) ? r1.g.toFixed(0) : '—'} min) and reached a maximum OD of ${isFinite(r1.max) ? r1.max.toFixed(2) : '—'} compared with ${isFinite(r0.max) ? r0.max.toFixed(2) : '—'}. `;
    if (r1.cond.temp !== r0.cond.temp) s += 'Temperature mainly changes the <b>rate</b> (enzyme kinetics), and also the lag. ';
    if (r1.cond.medium !== r0.cond.medium) s += 'Medium composition changes both <b>rate</b> (biosynthetic burden in minimal medium) and <b>yield</b> (amount of limiting nutrient). ';
    if (r1.cond.shaking !== r0.cond.shaking) s += 'Without shaking, oxygen transfer limits growth, lowering both rate and final density. ';
    s += '</p>';
  }
  return s;
}

function sceneSVG(od = 0, cuvette = false, shaking = true) {
  const turb = Math.min(0.85, od / 3.5);
  const broth = `rgba(214,196,140,${0.25 + turb})`;
  return `<svg class="vl-scene" viewBox="0 0 640 210" role="img" aria-label="Shaking incubator with culture flask and spectrophotometer">
  <rect x="10" y="20" width="290" height="180" rx="12" fill="#3b4048" stroke="#5b616b"/>
  <rect x="24" y="34" width="262" height="140" rx="8" fill="#20252b"/>
  <text x="155" y="194" text-anchor="middle" fill="#cbd5e1" font-size="11" font-weight="700">SHAKING INCUBATOR ${shaking ? '· 200 rpm' : '· static'}</text>
  <rect x="40" y="156" width="230" height="10" rx="3" fill="#6b7280">${shaking ? '<animateTransform attributeName="transform" type="translate" values="0 0;6 0;0 0;-6 0;0 0" dur="0.6s" repeatCount="indefinite"/>' : ''}</rect>
  <g>${shaking ? '<animateTransform attributeName="transform" type="translate" values="0 0;6 0;0 0;-6 0;0 0" dur="0.6s" repeatCount="indefinite"/>' : ''}
    <path d="M140 60 h30 v30 l40 60 a8 8 0 0 1 -7 12 h-96 a8 8 0 0 1 -7 -12 l40 -60z" fill="rgba(200,225,240,.18)" stroke="#a9c3d6" stroke-width="2"/>
    <path d="M112 126 h86 l14 20 a8 8 0 0 1 -7 12 h-100 a8 8 0 0 1 -7 -12z" fill="${broth}"/>
    <rect x="136" y="50" width="38" height="12" rx="3" fill="#e5e7eb"/>
  </g>
  <rect x="340" y="62" width="290" height="132" rx="14" fill="#d9dde2" stroke="#9aa3ad"/>
  <rect x="356" y="80" width="140" height="44" rx="6" fill="#0d1a12" stroke="#1f3a2a"/>
  <text x="426" y="108" text-anchor="middle" fill="#7CFFB2" font-family="monospace" font-size="16">${od ? 'OD600' : 'READY'}</text>
  <rect x="520" y="74" width="90" height="56" rx="8" fill="#b8bec6" stroke="#8a929c"/>
  <text x="565" y="146" text-anchor="middle" fill="#374151" font-size="10" font-weight="700">sample chamber</text>
  ${cuvette ? `<rect x="556" y="58" width="18" height="40" rx="2" fill="${broth}" stroke="#64748b"/>` : ''}
  <circle cx="370" cy="160" r="9" fill="#6366f1"/><circle cx="400" cy="160" r="9" fill="#9aa3ad"/><circle cx="430" cy="160" r="9" fill="#9aa3ad"/>
  <text x="485" y="182" text-anchor="middle" fill="#374151" font-size="11" font-weight="800">SPECTROPHOTOMETER</text>
</svg>`;
}

// =====================================================================
//  3D bench (BioLab-style) — drives the same validated controls as the
//  instrument panel. Flask turbidity follows the growth model (trueOD).
// =====================================================================
export const bench3d = {
  views: {
    bench: { label: 'Bench', pos: [0, 0.52, 0.86], target: [0.02, 0.08, -0.1] },
    shaker: { label: 'Shaker', pos: [-0.3, 0.5, 0.45], target: [-0.3, 0.12, -0.12] },
    spectro: { label: 'Spectrophotometer', pos: [0.28, 0.36, 0.38], target: [0.26, 0.06, -0.08] },
  },
  shelf: [['LB broth', '#1a7f37'], ['M9 salts', '#0969da'], ['Glucose 20%', '#9a6700'], ['Glycerol', '#57606a'], ['Ethanol 70%', '#cf222e']],
  targets: { setup: 'shaker', nm: 'spectro', blank: 'blankcuv', inoc: 'starter', t0: 'flask', curve: 'flask', viable: 'plates', phases: null, rate: null, compare: 'shaker' },
  async build(B, ctx) {
    const M = await import('../models3d.js');
    const S = () => ctx.state;
    const P = B.panel;
    const sel = () => P.querySelectorAll('select');
    const run = () => S().runs?.[S().run];
    // shaking incubator + flask
    const sh = M.shakerIncubator();
    B.add('shaker', sh, { x: -0.3, z: -0.14, label: 'Shaking incubator — tap to set the culture conditions / advance time', tap: (pt, scr) => shakerMenu(scr) });
    const fl = M.erlenmeyer({ label: 'E. coli K-12', liquid: 0xf3e7b8, level: 0.35 });
    B.add('flask', fl, { parent: sh.userData.anchors[1], label: 'Culture flask — tap to take a sample', tap: (pt, scr) => B.menu('Culture flask', [
      { label: '1 · Withdraw 1 mL aseptically', fn: () => B.press('1 · Withdraw') },
      { label: '⚡ Sample & read (after the first reading)', fn: () => B.press('Sample & read') },
      { label: '⏱ Incubate (advance time)…', fn: () => timeMenu(scr) }], scr) });
    function shakerMenu(scr) {
      const cond = { medium: sel()[0]?.value, temp: +(P.querySelector('input[type=range]')?.value || 37) };
      const shakingOn = [...P.querySelectorAll('button')].find((b) => b.textContent === 'Shaking 200 rpm')?.classList.contains('on');
      const meds = [...(sel()[0]?.options || [])];
      const items = [];
      if (!S().setup || ctx.step?.id === 'compare' || ctx.protocolDone) {
        items.push({ label: `Medium: <b>${meds.find((o) => o.value === cond.medium)?.text}</b> — change`, keep: true, fn: () => { const i = (meds.findIndex((o) => o.value === cond.medium) + 1) % meds.length; B.setField(sel()[0], meds[i].value); shakerMenu(scr); } });
        items.push({ label: `Temperature: <b>${cond.temp} °C</b> (−1)`, keep: true, fn: () => { B.setField(P.querySelector('input[type=range]'), cond.temp - 1); shakerMenu(scr); } });
        items.push({ label: `Temperature: <b>${cond.temp} °C</b> (+1)`, keep: true, fn: () => { B.setField(P.querySelector('input[type=range]'), cond.temp + 1); shakerMenu(scr); } });
        items.push({ label: `Aeration: <b>${shakingOn ? 'shaking 200 rpm' : 'static'}</b> — toggle`, keep: true, fn: () => { B.press(shakingOn ? 'Static' : 'Shaking 200 rpm'); shakerMenu(scr); } });
        items.push({ label: '▶ Prepare flask with these conditions', fn: () => B.press('Prepare flask') });
      }
      if (run()) items.push({ label: '⏱ Incubate (advance time)…', fn: () => timeMenu(scr) });
      B.menu('Shaking incubator', items, scr);
    }
    function timeMenu(scr) { B.menu(`Incubate · now t = ${S().t} h`, [0.5, 1, 2, 4, 8].map((d) => ({ label: `+${d} h`, keep: true, fn: () => B.press(`+${d} h`) })), scr); }
    // starter culture & inoculation
    const st = M.testTube({ liquid: 0xe8d9a8, level: 0.6 });
    st.add(M.mesh(new M.THREE_.CylinderGeometry(0.0095, 0.0095, 0.014, 18), M.std(0x1a7f37), 0, 0.158, 0));
    B.add('starter', st, { x: -0.05, z: 0.12, label: 'Overnight starter culture — tap to inoculate the flask', tap: (pt, scr) => B.menu('Inoculate the flask with…', [0.05, 0.5, 5].map((v) => ({ label: `${v} mL of overnight culture`, fn: () => B.press(`${v} mL`) })), scr),
      drop: () => false });
    // spectrophotometer + cuvettes
    const sp = M.spectrophotometer('SPECTRO 600');
    B.add('spectro', sp, { x: 0.27, z: -0.14, label: 'Spectrophotometer — tap for wavelength / blank / read', tap: (pt, scr) => B.menu('Spectrophotometer', [
      ...[260, 280, 420, 600].map((nm) => ({ label: `λ = ${nm} nm${S().nm === nm ? ' ✓' : ''}`, fn: () => B.press(`${nm} nm`) })),
      { label: 'Blank with distilled water', fn: () => B.press('Blank: distilled water') },
      { label: 'Blank with sterile medium', fn: () => B.press('Blank: sterile medium') },
      { label: '4 · Read A600', fn: () => B.press('4 · Read A600') }], scr),
      drop: (from, scr) => {
        if (from === 'blankcuv') { B.menu('Blank cuvette contains…', [{ label: 'Sterile medium (same as the culture)', fn: () => B.press('Blank: sterile medium') }, { label: 'Distilled water', fn: () => B.press('Blank: distilled water') }], scr); return false; }
        if (from === 'cuv') { if (B.press('2–3 · Dilute')) setTimeout(() => B.press('4 · Read A600'), 250); return false; }
        return false;
      }, accept: (f) => f === 'blankcuv' || f === 'cuv' });
    const blank = M.cuvette({ liquid: 0xf6efcf, level: 0.75 });
    B.add('blankcuv', blank, { x: 0.12, z: 0.06, label: 'Blank cuvette — drag into the spectrophotometer', drag: true, liftY: 0.13 });
    const cuv = M.cuvette({ liquid: 0xf3e7b8, level: 0.75 });
    B.add('cuv', cuv, { x: 0.17, z: 0.08, label: 'Sample cuvette — tap to set dilution, drag into the spectrophotometer to read', drag: true, liftY: 0.13,
      tap: (pt, scr) => B.menu('Sample dilution (in sterile medium)', [...sel()[1].options].map((o) => ({ label: o.text + (+o.value === S().dil ? ' ✓' : ''), fn: () => B.setField(sel()[1], o.value) })), scr) });
    // dilution plates for viable counts
    const plates = M.plateStack(5);
    B.add('plates', plates, { x: 0.5, z: 0.12, label: 'Agar plates — tap to plate a dilution for a viable count', tap: (pt, scr) => B.menu('Spread 100 µL of…', [...sel()[2].options].map((o) => ({ label: o.text.replace('plate 100 µL of ', ''), fn: () => { B.setField(sel()[2], o.value); B.press('Viable count'); } })), scr) });
    const rack = M.tray(0.16, 0.06); B.add('tubes', rack, { x: 0.02, z: -0.2, hit: false });
    for (let i = 0; i < 5; i++) { const t = M.testTube({ liquid: 0xf6efcf, level: 0.5, h: 0.1 }); t.position.set(-0.064 + i * 0.032, 0.004, 0); rack.add(t); }
    B.add('timer', M.timerClock(), { x: -0.05, z: 0.3, label: 'Culture clock', hit: false });
    let phase = 0;
    B.onFrame((dt) => {
      const r = run(); const c = r?.cond;
      const shaking = c ? c.shaking : true;
      if (r && shaking) { phase += dt * 20; sh.userData.platform.position.x = Math.sin(phase) * 0.006; sh.userData.platform.position.z = Math.cos(phase) * 0.006; }
    });
    B.ready = true; B.refresh();
  },
  update(B, S, ctx) {
    if (!B.ready) return;
    const r = S.runs?.[S.run];
    const fl = B.get('flask');
    fl.visible = !!S.setup;
    fl.userData.setTurbidity(r ? trueOD(S.t, r.cond) : 0);
    const c = r?.cond || S.cond;
    B.get('shaker').userData.display.update([`${(c?.temp ?? 37).toFixed(1)} °C  ${c?.shaking === false ? 'static' : '200 rpm'}`]);
    B.get('timer').userData.display.update(`t ${String(S.t).padStart(4, ' ')} h`);
    B.get('spectro').userData.display.update([`λ ${S.nm || '---'} nm`, `A  ${S.lcd ?? (S.blanked ? '0.000' : '--.---')}`]);
    const cuv = B.get('cuv'); cuv.visible = true;
    cuv.userData.setLevel(S.sample ? 0.75 : 0.0, r ? 0xf3e7b8 : 0xf6efcf);
    B.tag('cuv', S.sample ? `sample t=${S.sample.t} h · ${S.dil === 1 ? 'undiluted' : '1:' + S.dil}` : '', { cls: 'ok' });
    B.tag('flask', r ? `t = ${S.t} h` : '');
  },
};
