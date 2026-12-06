// =====================================================================
//  LAB 04 — Polymerase chain reaction: amplifying the bacterial 16S rRNA gene
//  Target: E. coli 16S rDNA with universal primers 27F / 1492R
//  (Weisburg et al. 1991) → ≈ 1,465 bp product.
//  Model (educational simulation):
//   • Copies: N(n+1) = N(n)·(1 + E·(1 − N/Nmax)) — exponential amplification
//     that plateaus as primers/dNTPs/enzyme become limiting.
//   • Per-cycle efficiency E depends on annealing temperature relative to the
//     primer Tm, extension time vs product length (Taq ≈ 1 kb/min), Mg²⁺,
//     denaturation temperature and the presence of every component.
//   • Non-specific products / primer-dimers appear when annealing is too
//     permissive (low Ta, excess Mg²⁺) or when no template is present.
//   • Tm by the Wallace rule, Tm = 2(A+T) + 4(G+C) — a classroom
//     approximation; real primer design uses nearest-neighbour models.
// =====================================================================

const PRIMERS = {
  F: { name: '27F', seq: 'AGAGTTTGATCCTGGCTCAG' },
  R: { name: '1492R', seq: 'GGTTACCTTGTTACGACTT' },
};
const PRODUCT = 1465;
export const wallace = (s) => 2 * [...s].filter((c) => c === 'A' || c === 'T').length + 4 * [...s].filter((c) => c === 'G' || c === 'C').length;
const TM = { F: wallace(PRIMERS.F.seq), R: wallace(PRIMERS.R.seq) }; // 60, 54
const TMLOW = Math.min(TM.F, TM.R);
const GENOME_BP = 4.64e6, RRN = 7;

// Components for a 50 µL reaction: stock → final
export const COMP = [
  { id: 'water', name: 'Nuclease-free water', stock: '—', final: 'to 50 µL', vol: 37.75, color: '#e0f2fe' },
  { id: 'buffer', name: '10× PCR buffer (Mg-free)', stock: '10×', final: '1×', vol: 5, color: '#fde68a' },
  { id: 'mg', name: 'MgCl₂', stock: '25 mM', final: '1.5 mM', vol: 3, color: '#fecaca' },
  { id: 'dntp', name: 'dNTP mix (each)', stock: '10 mM', final: '200 µM', vol: 1, color: '#bbf7d0' },
  { id: 'fwd', name: 'Forward primer 27F', stock: '10 µM', final: '0.2 µM', vol: 1, color: '#bfdbfe' },
  { id: 'rev', name: 'Reverse primer 1492R', stock: '10 µM', final: '0.2 µM', vol: 1, color: '#c7d2fe' },
  { id: 'tmpl', name: 'Template: E. coli genomic DNA', stock: '20 ng/µL', final: '20 ng', vol: 1, color: '#fbcfe8' },
  { id: 'taq', name: 'Taq DNA polymerase', stock: '5 U/µL', final: '1.25 U', vol: 0.25, color: '#ddd6fe' },
];
const ORDER = ['water', 'buffer', 'mg', 'dntp', 'fwd', 'rev', 'tmpl', 'taq'];

export function templateCopies(ng) { return (ng * 1e-9 / (GENOME_BP * 650)) * 6.022e23; }

/** Simulate a reaction. p: { ta, ext, extT, den, initDen, cycles, mg, template(ng), comps:Set, lid, final } */
export function simulate(p) {
  const why = [];
  let E = 0.95;
  const d = p.ta - TMLOW;
  if (d > 2) { E *= Math.max(0, 1 - (d - 2) / 5); why.push('annealing temperature above the primer Tm — primers bind poorly'); }
  const need = PRODUCT / 1000 * 60; // s at ~1 kb/min
  const extF = Math.min(1, p.ext / need);
  if (extF < 1) { E *= Math.pow(extF, 1.6); why.push(`extension ${p.ext} s is shorter than needed for ${PRODUCT} bp (≈ ${Math.round(need)} s)`); }
  if (p.extT < 65 || p.extT > 75) { E *= 0.4; why.push('extension temperature far from the Taq optimum (68–72 °C)'); }
  if (p.den < 90) { E *= 0.25; why.push('denaturation below 90 °C does not fully separate genomic DNA strands'); }
  const mg = p.mg;
  if (mg < 1.5) { const f = Math.max(0, (mg - 0.5) / 1.0); E *= f; if (f < 1) why.push('too little Mg²⁺ — Taq needs free Mg²⁺ as a cofactor'); }
  const missing = ORDER.filter((c) => c !== 'water' && c !== 'tmpl' && !p.comps.includes(c));
  if (missing.length) { E = 0; why.push('missing component(s): ' + missing.join(', ')); }
  const N0 = p.template > 0 ? templateCopies(p.template) * RRN : 0;
  const Nmax = 9e11;
  const curve = [[0, Math.max(N0, 1)]];
  let N = N0;
  for (let c = 1; c <= p.cycles; c++) {
    const e = c === 1 && (p.initDen < 92 || p.initDenTime < 30) ? E * 0.6 : E;
    N = N * (1 + e * (1 - N / Nmax));
    curve.push([c, Math.max(N, 1)]);
  }
  if (p.lid === false) { N *= 0.55; why.push('heated lid off — evaporation and condensation changed the reaction'); }
  // non-specific products
  let nonspec = 0;
  if (E > 0 && p.ta < TMLOW - 9) nonspec += Math.min(1, (TMLOW - 9 - p.ta) / 8);
  if (E > 0 && mg > 3) nonspec += Math.min(1, (mg - 3) / 3);
  nonspec = Math.min(1, nonspec);
  if (nonspec > 0.05) why.push(p.ta < TMLOW - 9 && mg > 3 ? 'low annealing temperature and excess Mg²⁺ allow mis-priming (extra bands, smear)' : p.ta < TMLOW - 9 ? 'low annealing temperature allows mis-priming (extra bands)' : 'excess Mg²⁺ stabilises mismatched primers (extra bands)');
  if (nonspec > 0.05) N *= 1 - 0.4 * nonspec; // competing products consume primers and dNTPs
  let dimer = 0;
  if (!missing.length && p.cycles >= 28) dimer = (N0 === 0 ? 0.6 : 0.12) + (p.ta < TMLOW - 9 ? 0.3 : 0) + (p.taqFirst ? 0.2 : 0);
  const ng = (N * PRODUCT * 650 / 6.022e23) * 1e9;
  return { E, N0, N, ng, curve, nonspec, dimer: Math.min(1, dimer), why };
}

const DEF_PROG = { initDen: 95, initDenTime: 120, den: 95, denTime: 30, ta: 60, annTime: 30, extT: 72, ext: 30, cycles: 30, finalExt: 300, hold: 4 };

export default {
  get bench3d() { return bench3d; },
  intro: {
    objective: 'Amplify the 16S rRNA gene of Escherichia coli by PCR: calculate primer Tm and annealing temperature, assemble a 50 µL reaction from stock solutions, program a thermal cycler, and analyse the product with controls.',
    objectives: [
      'Explain the role of each PCR component: template, primers, dNTPs, Mg²⁺, buffer and thermostable polymerase.',
      'Calculate primer melting temperatures (Wallace rule) and choose an annealing temperature.',
      'Use C₁V₁ = C₂V₂ to calculate the volume of each stock for a 50 µL reaction.',
      'Program the three-step cycle (denaturation, annealing, extension) with an extension time suited to the product length.',
      'Include and interpret a no-template control (NTC).',
      'Relate cycle number to exponential amplification and the plateau phase.',
    ],
    background: `
      <p>The <b>polymerase chain reaction</b> (Mullis & Faloona 1987; Saiki et al. 1988) copies a defined DNA region between two
      oligonucleotide <b>primers</b>. Each cycle has three temperature steps:</p>
      <ol><li><b>Denaturation</b> (94–98 °C) — the double helix separates into single strands.</li>
      <li><b>Annealing</b> (typically 3–5 °C below the primers’ Tm) — primers hydrogen-bond to their complementary sites on opposite strands.</li>
      <li><b>Extension</b> (68–72 °C) — the thermostable <i>Taq</i> polymerase adds dNTPs to the 3′ end of each primer, at roughly 1 kb per minute.</li></ol>
      <p>Because every new strand can serve as a template, the number of target copies ideally doubles each cycle (N = N₀·2ⁿ). In practice efficiency
      is below 100 % and the reaction reaches a <b>plateau</b> as primers, dNTPs and enzyme activity become limiting.</p>
      <p>Taq polymerase requires <b>Mg²⁺</b> as a cofactor (usually 1.5–2.5 mM); too little gives no product, too much stabilises mismatched primers and lowers specificity.
      Annealing that is too cool allows primers to bind imperfectly matched sites (extra bands); too hot and they do not bind at all.
      A <b>no-template control</b> must stay blank: a band there means contamination.</p>
      <p>Here you amplify the bacterial <b>16S rRNA gene</b> with the “universal” primers 27F and 1492R — the basis of bacterial identification by sequencing (Weisburg et al. 1991).</p>`,
    concepts: [
      ['Primer Tm', 'Temperature at which half of the primer–template duplexes are dissociated. Wallace rule (short oligos): Tm ≈ 2(A+T) + 4(G+C) °C.'],
      ['Annealing temperature (Ta)', 'Usually ≈ 3–5 °C below the lower primer Tm; optimised empirically, e.g. by gradient PCR.'],
      ['C₁V₁ = C₂V₂', 'Volume of stock needed: V₁ = C₂·V₂ / C₁.'],
      ['Exponential phase / plateau', 'Copies grow ≈ (1+E)ⁿ until reagents become limiting.'],
      ['NTC', 'No-template control — all reagents with water in place of DNA; detects contamination and primer-dimers.'],
    ],
    equipment: ['Thermal cycler with heated lid', 'PCR tubes (0.2 mL)', 'Micropipettes P2/P20/P200 and filter tips', 'Ice bucket', 'Reagents listed in the reaction table', 'Agarose gel equipment for analysis'],
    safety: ['Keep reagents and enzyme on ice; add polymerase last.', 'Use filter tips and separate pre-/post-PCR areas to avoid contamination with amplified DNA.', 'Never open tubes of PCR product in the reaction-setup area.'],
    simNote: 'Copy numbers, yields and gel images are produced by a kinetic model of PCR efficiency (temperature, time, Mg²⁺ and reagent effects). They reproduce typical behaviour but are simulated, not measured.',
  },
  references: [
    { cite: 'Mullis KB, Faloona FA (1987). Specific synthesis of DNA in vitro via a polymerase-catalyzed chain reaction. Methods in Enzymology 155: 335–350.', url: 'https://doi.org/10.1016/0076-6879(87)55023-6' },
    { cite: 'Saiki RK, Gelfand DH, Stoffel S, et al. (1988). Primer-directed enzymatic amplification of DNA with a thermostable DNA polymerase. Science 239: 487–491.', url: 'https://doi.org/10.1126/science.2448875' },
    { cite: 'Weisburg WG, Barns SM, Pelletier DA, Lane DJ (1991). 16S ribosomal DNA amplification for phylogenetic study. Journal of Bacteriology 173(2): 697–703.', url: 'https://doi.org/10.1128/jb.173.2.697-703.1991' },
    { cite: 'Rychlik W, Spencer WJ, Rhoads RE (1990). Optimization of the annealing temperature for DNA amplification in vitro. Nucleic Acids Research 18(21): 6409–6412.', url: 'https://doi.org/10.1093/nar/18.21.6409' },
    { cite: 'Lorenz TC (2012). Polymerase chain reaction: basic protocol plus troubleshooting and optimization strategies. Journal of Visualized Experiments 63: e3998.', url: 'https://doi.org/10.3791/3998' },
  ],

  initialState() {
    return { vols: {}, onIce: false, added: [], ntc: null, mixed: false, prog: { ...DEF_PROG }, lid: true, runs: [], gel: false, size: null, copies: null, tmF: '', tmR: '', ta: null, anim: null };
  },

  steps: [
    { id: 'tm', title: 'Calculate the primer Tm values', action: 'tm',
      text: `Use the Wallace rule <span class="vl-code">Tm = 2(A+T) + 4(G+C)</span> to calculate the melting temperature of each primer.<br>
        <span class="vl-code">27F&nbsp;&nbsp; 5′-${PRIMERS.F.seq}-3′</span><br><span class="vl-code">1492R 5′-${PRIMERS.R.seq}-3′</span>`,
      hint: 'Count the A and T bases (×2) and the G and C bases (×4) in each sequence.',
      validate: (p) => {
        const e = [];
        if (+p.F !== TM.F) e.push(`27F: count again (${PRIMERS.F.seq.length} nt)`);
        if (+p.R !== TM.R) e.push(`1492R: count again (${PRIMERS.R.seq.length} nt)`);
        return e.length ? e.join('; ') + '.' : null;
      },
      success: `27F Tm = ${TM.F} °C, 1492R Tm = ${TM.R} °C. The lower value limits the annealing temperature.` },
    { id: 'ta', title: 'Choose the annealing temperature', action: 'ta',
      text: 'Choose an annealing temperature (Ta) for this primer pair.',
      hint: 'A common starting point is 3–5 °C below the lower of the two Tm values.',
      validate: (p) => {
        if (p.ta > TMLOW + 1) return `At ${p.ta} °C the 1492R primer (Tm ${TM.R} °C) will hardly anneal — little or no product. Base Ta on the <b>lower</b> Tm.`;
        if (p.ta < TMLOW - 9) return `${p.ta} °C is so permissive that primers will also bind partially matched sites — expect extra bands and primer-dimers.`;
        if (p.ta < TMLOW - 6 || p.ta > TMLOW - 2) return { warn: `${p.ta} °C will work, but ≈ ${TMLOW - 5}–${TMLOW - 3} °C (3–5 °C below the lower Tm) is the usual starting point.` };
        return null;
      },
      onDone: (p, s) => { s.ta = p.ta; s.prog.ta = p.ta; },
      success: (s) => `Ta = ${s.ta} °C entered into the program.` },
    { id: 'vols', title: 'Calculate the reaction volumes', action: 'vols',
      text: 'Complete the reaction table for one <b>50 µL</b> reaction using V₁ = C₂·V₂ / C₁. Water makes up the remaining volume.',
      hint: 'Example: 25 mM MgCl₂ to 1.5 mM in 50 µL → 1.5 × 50 / 25 = 3 µL.',
      validate: (p) => {
        const wrong = COMP.filter((c) => !(Math.abs((+p[c.id] || 0) - c.vol) <= Math.max(0.02, c.vol * 0.02)));
        return wrong.length ? `Check: ${wrong.map((c) => c.name).join(', ')}.` : null;
      },
      onDone: (p, s) => { s.vols = { ...p }; }, success: 'Volumes correct — total 50.00 µL.' },
    { id: 'ice', title: 'Work on ice', action: 'ice',
      text: 'Place a labelled 0.2 mL PCR tube in the ice bucket before adding reagents.',
      why: 'Taq has some activity at room temperature; keeping everything cold minimises mis-primed extension and primer-dimers before cycling starts.',
      validate: () => null, onDone: (p, s) => { s.onIce = true; }, success: 'Tube on ice.' },
    { id: 'assemble', title: 'Assemble the reaction', action: 'add',
      text: 'Drag each component into the tube. Add <b>water first</b> and the <b>polymerase last</b>.',
      hint: 'Large volume first (water), then buffer, MgCl₂, dNTPs, primers, template — enzyme last.',
      validate: (p, s) => {
        if (s.added.length === 1 && p.id !== 'water') return { wait: `${COMP.find((c) => c.id === p.id).name} added. (Conventionally water goes in first so small volumes are dispensed into liquid.)` };
        if (p.id === 'taq' && s.added.length < ORDER.length) return { wait: 'Polymerase added before all other components — it should go in last, just before mixing. Add the remaining components.' };
        return s.added.length >= ORDER.length ? null : { wait: `Added ${s.added.length}/${ORDER.length} components.` };
      },
      success: 'All eight components added (50 µL).' },
    { id: 'ntc', title: 'Prepare the no-template control', action: 'ntc',
      text: 'Set up a second tube identical to the first <b>except for the template</b>. What do you add instead of DNA?',
      validate: (p) => p.with === 'water' ? null : p.with === 'none' ? 'Leaving the template out without replacing it makes the NTC 49 µL — all other concentrations change. Replace the 1 µL template with 1 µL water.' : 'Adding template to the control defeats its purpose: the NTC must contain <b>no DNA</b> so that any band reveals contamination.',
      onDone: (p, s) => { s.ntc = p.with; }, success: 'NTC prepared with nuclease-free water in place of template.' },
    { id: 'mix', title: 'Mix and spin down', action: 'mix',
      text: 'Mix the tubes and collect the liquid at the bottom before cycling.',
      validate: (p) => p.how === 'flick' ? null : { warn: 'Vortexing enzyme mixes can denature the polymerase and create bubbles; gentle flicking or pipetting is preferred.' },
      success: 'Mixed gently and pulse-centrifuged — no droplets on the walls.' },
    { id: 'program', title: 'Program the thermal cycler', action: 'program',
      text: `Enter the cycling program. Your product is <b>≈ ${PRODUCT.toLocaleString()} bp</b>.`,
      hint: `Taq extends at ≈ 1 kb/min, so ${PRODUCT} bp needs at least ≈ ${Math.round(PRODUCT / 1000 * 60)} s. 25–35 cycles is typical.`,
      validate: (p, s) => {
        const e = [];
        if (p.initDen < 94 || p.initDenTime < 30) e.push('initial denaturation should be 94–98 °C for 30 s–3 min to fully separate genomic DNA');
        if (p.den < 94 || p.den > 98) e.push('cycle denaturation 94–98 °C');
        if (p.ta !== s.ta) e.push(`annealing temperature should be the ${s.ta} °C you chose`);
        if (p.extT < 68 || p.extT > 72) e.push('extension at 68–72 °C (Taq optimum)');
        if (p.ext < Math.round(PRODUCT / 1000 * 60)) e.push(`extension time too short for ${PRODUCT} bp`);
        if (p.cycles < 25 || p.cycles > 35) e.push('25–35 cycles (more adds non-specific products, fewer may give too little)');
        if (p.finalExt < 300) e.push('a 5 min final extension completes partial products');
        return e.length ? 'Check: ' + e.join('; ') + '.' : null;
      },
      success: 'Program saved.' },
    { id: 'run', title: 'Run the PCR', action: 'run',
      text: 'Load both tubes, <b>close the heated lid</b> and start the run.',
      validate: (p) => p.lid ? null : { warn: 'Without the heated lid (≈ 105 °C) water evaporates and condenses on the cap, concentrating the reaction and reducing yield.' },
      success: 'Run complete — tubes held at 4 °C.' },
    { id: 'gel', title: 'Analyse the products on a gel', action: 'gel',
      text: 'Load 5 µL of each product beside a 1 kb DNA ladder on a 1 % agarose gel, run and image it.',
      validate: () => null, onDone: (p, s) => { s.gel = true; }, success: 'Gel imaged.' },
    { id: 'size', title: 'Estimate the product size', action: 'size',
      text: 'Compare the sample band with the ladder and estimate its size (bp). Does the NTC lane confirm the reaction was clean?',
      validate: (p) => Math.abs(p.bp - PRODUCT) / PRODUCT <= 0.12 ? null : 'Compare the band position again with the ladder fragments just above and below it.',
      onDone: (p, s) => { s.size = p.bp; }, success: `Consistent with the expected ${PRODUCT} bp 27F–1492R amplicon; the NTC is blank.` },
    { id: 'copies', title: 'How many targets did you start with?', action: 'copies',
      text: `Calculate the number of <b>E. coli genome copies</b> in 20 ng of template. Genome size = ${GENOME_BP.toExponential(2).replace('e+', ' × 10^')} bp; average mass of 1 bp = 650 g/mol; N<sub>A</sub> = 6.022 × 10²³.`,
      hint: 'copies = mass (g) ÷ (genome bp × 650 g/mol) × 6.022×10²³. 20 ng = 20 × 10⁻⁹ g.',
      validate: (p) => { const c = templateCopies(20); return Math.abs(p.n - c) / c <= 0.1 ? null : 'Check the units: 20 ng = 2 × 10⁻⁸ g; molar mass of the genome = 4.64 × 10⁶ × 650 g/mol.'; },
      onDone: (p, s) => { s.copies = p.n; },
      success: () => `≈ ${(templateCopies(20) / 1e6).toFixed(1)} × 10⁶ genomes. Each carries 7 rRNA operons, so ≈ ${(templateCopies(20) * RRN / 1e7).toFixed(1)} × 10⁷ target sites.` },
  ],

  mount(ctx, ws) {
    const { h, charts } = ctx;
    const S = ctx.state;

    /* ---------- primer panel ---------- */
    const tmF = h('input', { class: 'vl-input mono', type: 'number', placeholder: '°C', value: S.tmF, style: { width: '90px' } });
    const tmR = h('input', { class: 'vl-input mono', type: 'number', placeholder: '°C', value: S.tmR, style: { width: '90px' } });
    const tmBtn = h('button', { class: 'vl-btn sm', onclick: () => { S.tmF = tmF.value; S.tmR = tmR.value; if (tmF.value === '' || tmR.value === '') return ctx.feedback('warn', 'Enter both Tm values.'); ctx.act('tm', { F: tmF.value, R: tmR.value }); ctx.save(); } }, 'Check Tm');
    const taIn = h('input', { type: 'range', min: 40, max: 66, step: 1, value: S.ta ?? 55 });
    const taOut = h('output', null, (S.ta ?? 55) + ' °C');
    taIn.addEventListener('input', () => { taOut.textContent = taIn.value + ' °C'; });
    const taBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('ta', { ta: +taIn.value })) { if (ctx.protocolDone) { S.prog.ta = +taIn.value; } ctx.save(); refresh(); } } }, 'Set Ta');

    /* ---------- volume table ---------- */
    const volInputs = {};
    const volTable = h('table', { class: 'vl-table' },
      h('thead', null, h('tr', null, ['Component', 'Stock', 'Final', 'Volume (µL)'].map((t, i) => h('th', { class: i === 3 ? 'num' : '' }, t)))),
      h('tbody', null, COMP.map((c) => {
        volInputs[c.id] = h('input', { class: 'vl-input mono', type: 'number', step: '0.05', style: { width: '84px', padding: '.25rem .4rem' }, value: S.vols[c.id] ?? '' });
        return h('tr', null, h('td', null, c.name), h('td', null, c.stock), h('td', null, c.final), h('td', { class: 'num' }, volInputs[c.id]));
      })),
      h('tfoot', null, h('tr', null, h('td', { colspan: 3 }, h('b', null, 'Total')), h('td', { class: 'num', id: 'voltotal' }, '—'))));
    Object.values(volInputs).forEach((i) => i.addEventListener('input', () => { const t = COMP.reduce((a, c) => a + (+volInputs[c.id].value || 0), 0); volTable.querySelector('#voltotal').textContent = t.toFixed(2) + ' µL'; }));
    const volBtn = h('button', { class: 'vl-btn sm', onclick: () => { const p = {}; COMP.forEach((c) => { p[c.id] = volInputs[c.id].value; }); if (ctx.act('vols', p)) { ctx.save(); refresh(); } } }, 'Check volumes');

    /* ---------- bench: ice bucket, tube, reagent rack ---------- */
    const iceBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('ice', {})) { S.onIce = true; ctx.save(); refresh(); } } }, '🧊 Place tube on ice');
    const tube = h('div', { class: 'vl-tubebox', style: { cursor: 'pointer' }, 'aria-label': 'PCR tube — drop reagents here' });
    ctx.makeDropTarget(tube, (d) => { if (d.comp) addComp(d.comp); });
    function addComp(comp) {
      const d = { comp };
      if (!ctx.isDone('vols')) return ctx.feedback('warn', 'Calculate the volumes first — you need to know how much of each to add.');
      if (!S.onIce) return ctx.feedback('warn', 'Put the tube on ice before adding reagents.');
      if (S.added.includes(d.comp)) return ctx.feedback('info', 'Already added — adding it twice would double its concentration.');
      S.added.push(d.comp);
      if (d.comp === 'taq' && S.added.length < ORDER.length) S.taqFirst = true;
      if (!ctx.act('add', { id: d.comp })) S.added.pop();
      else ctx.record(`Added ${S.vols[d.comp] ?? COMP.find((c) => c.id === d.comp).vol} µL ${COMP.find((c) => c.id === d.comp).name}`, {});
      ctx.save(); refresh();
    }
    const rack = h('div', { class: 'vl-reagents' }, COMP.map((c) => {
      const el = h('div', { class: 'vl-item', title: c.name }, h('span', { class: 'sw', style: { background: c.color } }), h('span', null, c.name.replace(' (Mg-free)', '').replace('Template: ', '')));
      el.dataset.comp = c.id;
      ctx.makeDraggable(el, () => ({ comp: c.id }), c.name);
      return el;
    }));
    const ntcRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => doNtc('water') }, 'NTC: 1 µL water instead of DNA'),
      h('button', { class: 'vl-btn sm', onclick: () => doNtc('none') }, 'NTC: omit template'),
      h('button', { class: 'vl-btn sm', onclick: () => doNtc('dna') }, 'NTC: same as sample'));
    function doNtc(w) { if (S.added.length < ORDER.length && !ctx.protocolDone) return ctx.feedback('warn', 'Finish assembling the sample tube first.'); if (ctx.act('ntc', { with: w })) { ctx.save(); refresh(); } }
    const mixRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('mix', { how: 'flick' })) { S.mixed = true; ctx.save(); } } }, '👆 Flick + pulse spin'),
      h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('mix', { how: 'vortex' })) { S.mixed = true; ctx.save(); } } }, '🌀 Vortex hard'));

    /* ---------- thermal cycler ---------- */
    const P = S.prog;
    const progInputs = {};
    const field = (key, label, unit, min, max, step = 1) => {
      const i = progInputs[key] = h('input', { class: 'vl-input mono', type: 'number', min, max, step, value: P[key], style: { width: '78px', padding: '.25rem .4rem' } });
      i.addEventListener('input', () => { P[key] = +i.value; ctx.save(); drawProfile(); });
      return h('div', { class: 'vl-ctrl', style: { gridTemplateColumns: '1fr auto' } }, h('label', null, `${label} (${unit})`), i);
    };
    const progBox = h('div', { class: 'vl-col', style: { gap: '.25rem' } },
      h('div', { class: 'vl-small', style: { fontWeight: 800 } }, 'Initial denaturation'), field('initDen', 'Temperature', '°C', 80, 99), field('initDenTime', 'Time', 's', 0, 600, 10),
      h('div', { class: 'vl-small', style: { fontWeight: 800, marginTop: '.3rem' } }, 'Cycle'), field('den', 'Denature', '°C', 80, 99), field('ta', 'Anneal', '°C', 40, 72), field('extT', 'Extend', '°C', 50, 80), field('ext', 'Extension time', 's', 5, 300, 5), field('cycles', 'Number of cycles', '×', 1, 45),
      h('div', { class: 'vl-small', style: { fontWeight: 800, marginTop: '.3rem' } }, 'Final'), field('finalExt', 'Final extension (72 °C)', 's', 0, 900, 30));
    const profileEl = h('div');
    function drawProfile() {
      const pts = [[0, 25], [0.3, P.initDen], [1.3, P.initDen]];
      let t = 1.3;
      for (let k = 0; k < 3; k++) { pts.push([t + 0.2, P.den], [t + 0.7, P.den], [t + 0.9, P.ta], [t + 1.4, P.ta], [t + 1.6, P.extT], [t + 2.4, P.extT]); t += 2.4; }
      pts.push([t + 0.3, 72], [t + 1.3, 72], [t + 1.6, 4], [t + 2.4, 4]);
      charts.lineChart(profileEl, { series: [{ name: 'Block temperature (first 3 cycles shown)', points: pts, color: '#FBE39B', markers: false }], x: { label: 'Program (schematic)', min: 0, short: 't', fmt: () => '' }, y: { label: '°C', min: 0, max: 100, short: 'T' }, height: 170 });
    }
    const progBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('program', { ...P })) { ctx.record('Thermal program', { ...P }); ctx.save(); } } }, 'Save program');
    const lidSeg = h('div', { class: 'vl-seg' }, h('button', { type: 'button' }, 'Heated lid ON (105 °C)'), h('button', { type: 'button' }, 'Lid heater OFF'));
    [...lidSeg.children].forEach((b, i) => b.addEventListener('click', () => { S.lid = i === 0; ctx.save(); refresh(); }));
    const cyclerLcd = h('div', { class: 'vl-lcd amber', style: { textAlign: 'start', whiteSpace: 'pre' } });
    const stageEl = h('div');
    const ampEl = h('div');
    const runBtn = h('button', { class: 'vl-btn primary', onclick: () => doRun() }, '▶ Start run');
    const skipBtn = h('button', { class: 'vl-btn sm ghost', onclick: () => { if (anim) anim.skip = true; } }, 'Skip animation ⏭');
    let anim = null;
    function doRun() {
      if (!ctx.isDone('program')) return ctx.feedback('warn', 'Save a valid program first.');
      if (anim) return;
      if (!ctx.act('run', { lid: S.lid })) return;
      const comps = S.added.length ? S.added : ORDER;
      const base = { ...P, mg: ctx.protocolDone && S.mgFree != null ? S.mgFree : 1.5, comps, lid: S.lid, taqFirst: !!S.taqFirst };
      const sample = simulate({ ...base, template: 20 });
      const ntc = simulate({ ...base, template: S.ntc === 'dna' ? 20 : 0 });
      const run = { prog: { ...P }, lid: S.lid, mg: base.mg, sample: pick(sample), ntc: pick(ntc), label: `Ta ${P.ta} °C · ext ${P.ext} s · ${P.cycles} cyc${base.mg !== 1.5 ? ` · Mg ${base.mg} mM` : ''}` };
      S.runs.push(run); if (S.runs.length > 6) S.runs.shift();
      ctx.record(`PCR run ${S.runs.length}`, { program: run.label, product_ng: sample.ng.toFixed(0), efficiency: sample.E.toFixed(2) });
      ctx.save();
      animate(sample);
    }
    const pick = (r) => ({ E: r.E, N0: r.N0, N: r.N, ng: r.ng, curve: r.curve, nonspec: r.nonspec, dimer: r.dimer, why: r.why });
    function animate(sim) {
      const stages = ['Denaturation', 'Annealing', 'Extension'];
      let c = 0, k = 0;
      anim = { skip: false };
      const tick = () => {
        if (!anim) return;
        if (anim.skip || c >= P.cycles) { anim = null; finishRun(sim); return; }
        const temps = [P.den, P.ta, P.extT];
        cyclerLcd.textContent = `CYCLE ${String(c + 1).padStart(2, '0')}/${P.cycles}   ${stages[k].toUpperCase()}\nBLOCK ${temps[k]} °C   LID ${S.lid ? '105' : '--'} °C`;
        stageEl.innerHTML = strandSVG(k);
        ampChart.update({ series: [{ name: 'Target copies (sample)', points: sim.curve.slice(0, c + 1), color: '#FBE39B' }] });
        k++; if (k === 3) { k = 0; c++; }
        setTimeout(tick, 70);
      };
      tick();
    }
    function finishRun(sim) {
      cyclerLcd.textContent = `RUN COMPLETE  HOLD 4 °C\nEfficiency ≈ ${(sim.E * 100).toFixed(0)} %/cycle`;
      stageEl.innerHTML = strandSVG(3);
      ampChart.update({ series: [{ name: 'Target copies (sample)', points: sim.curve, color: '#FBE39B' }] });
      if (sim.why.length) ctx.feedback('warn', 'Model notes for this run: ' + sim.why.join('; ') + '.', 'Run diagnostics');
      refresh();
    }
    const gelBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!S.runs.length) return ctx.feedback('warn', 'Run the PCR first.'); if (ctx.act('gel', {})) { S.gel = true; ctx.save(); refresh(); } } }, '🔬 Run gel & image');
    const gelEl = h('div');
    const sizeIn = h('input', { class: 'vl-input mono', type: 'number', placeholder: 'bp', style: { width: '100px' } });
    const sizeBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!S.gel) return ctx.feedback('warn', 'Image the gel first.'); if (sizeIn.value === '') return; ctx.act('size', { bp: +sizeIn.value }); ctx.save(); } }, 'Check size');
    const copIn = h('input', { class: 'vl-input mono', type: 'text', placeholder: 'e.g. 4.0e6', style: { width: '120px' } });
    const copBtn = h('button', { class: 'vl-btn sm', onclick: () => { const n = parseSci(copIn.value); if (!isFinite(n)) return ctx.feedback('warn', 'Enter a number such as 4.0e6 or 4000000.'); ctx.act('copies', { n }); ctx.save(); } }, 'Check');
    const mgIn = h('input', { class: 'vl-input mono', type: 'number', step: '0.25', min: 0, max: 8, value: S.mgFree ?? 1.5, style: { width: '84px' } });
    mgIn.addEventListener('input', () => { S.mgFree = +mgIn.value; ctx.save(); });
    const explore = h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Optimisation (unlocked after the protocol)'),
      h('p', { class: 'vl-small vl-muted', style: { margin: '0 0 .4rem' } }, 'Change the annealing temperature, extension time, cycles or Mg²⁺ and run again — each run is added to the gel (up to 6).'),
      h('div', { class: 'vl-ctrl', style: { gridTemplateColumns: '1fr auto' } }, h('label', null, 'Final MgCl₂ (mM)'), mgIn));

    const status = h('div', { class: 'vl-small vl-muted' });
    ws.append(h('div', { class: 'vl-ws-toolbar' }, h('b', { class: 'vl-small' }, 'PCR set-up & thermal cycler'), h('span', { class: 'grow' }), status),
      h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Primers (5′→3′) — Wallace rule Tm = 2(A+T) + 4(G+C)'),
            h('div', { class: 'vl-mono vl-small', style: { lineHeight: 1.9, overflowX: 'auto' }, html: `27F&nbsp;&nbsp;&nbsp;${colorSeq(PRIMERS.F.seq)}<br>1492R&nbsp;${colorSeq(PRIMERS.R.seq)}` }),
            h('div', { class: 'vl-row', style: { marginTop: '.4rem' } }, h('span', { class: 'vl-small' }, 'Tm 27F'), tmF, h('span', { class: 'vl-small' }, 'Tm 1492R'), tmR, tmBtn),
            h('div', { class: 'vl-ctrl', style: { marginTop: '.5rem' } }, h('label', null, 'Annealing temp.'), taOut, taIn), taBtn),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Reaction set-up — 50 µL'), h('div', { class: 'vl-table-wrap' }, volTable), h('div', { style: { marginTop: '.4rem' } }, volBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Bench — drag (or tap) components into the tube'),
            h('div', { class: 'vl-row', style: { alignItems: 'center' } }, tube, h('div', { class: 'vl-col', style: { flex: 1 } }, iceBtn, mixRow)), rack,
            h('div', { class: 'vl-sep' }), ntcRow)),
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Thermal cycler — program'), progBox, profileEl, progBtn),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Run'), lidSeg, h('div', { style: { margin: '.5rem 0' } }, cyclerLcd), stageEl,
            h('div', { class: 'vl-row' }, runBtn, skipBtn), ampEl),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Gel analysis'), gelBtn, gelEl,
            h('div', { class: 'vl-row', style: { marginTop: '.4rem' } }, h('span', { class: 'vl-small' }, 'Product size'), sizeIn, sizeBtn),
            h('div', { class: 'vl-sep' }),
            h('div', { class: 'vl-formula' }, 'copies = mass(g) × 6.022×10²³ / (bp × 650 g/mol)'),
            h('div', { class: 'vl-row' }, h('span', { class: 'vl-small' }, 'Genome copies in 20 ng'), copIn, copBtn)),
          explore))));
    const ampChart = charts.lineChart(ampEl, { series: [{ name: 'Target copies (sample)', points: [], color: '#FBE39B' }], x: { label: 'Cycle', min: 0, max: 40, short: 'cycle' }, y: { label: 'Copies (log)', log: true, min: 1e6, max: 1e13, short: 'N' }, height: 190 });

    function refresh() {
      tube.innerHTML = pcrTubeSVG(S.added.length, S.onIce);
      [...rack.children].forEach((el) => el.classList.toggle('used', S.added.includes(el.dataset.comp)));
      [...lidSeg.children].forEach((b, i) => b.classList.toggle('on', (i === 0) === S.lid));
      if (!anim) cyclerLcd.textContent = S.runs.length ? `HOLD 4 °C   ${S.runs.length} run(s) done` : 'READY   lid ' + (S.lid ? 'ON' : 'OFF');
      if (!anim && !stageEl.innerHTML) stageEl.innerHTML = strandSVG(-1);
      explore.style.display = ctx.protocolDone ? '' : 'none';
      gelEl.innerHTML = S.gel ? gelSVG(S.runs) : '';
      status.textContent = `${S.added.length}/8 components · ${S.runs.length} run(s)`;
      Object.entries(progInputs).forEach(([k, i]) => { if (document.activeElement !== i) i.value = P[k]; });
      drawProfile();
    }
    refresh();
    return { update: refresh, api: { addComp, running: () => !!anim, skip: () => { if (anim) anim.skip = true; } } };
  },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const last = S.runs[S.runs.length - 1];
    const cEl = h('div'), gEl = h('div', { html: gelSVG(S.runs) });
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Amplification curves'), cEl,
        h('p', { class: 'vl-small vl-muted' }, 'Dashed: ideal doubling (100 % efficiency) from the same starting copy number. Real reactions fall below it and plateau.')),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, '1 % agarose gel — all runs'), gEl)));
    const colors = ['#FBE39B', '#6366f1', '#10b981', '#E28C99', '#06b6d4', '#f59e0b'];
    const series = S.runs.map((r, i) => ({ name: `Run ${i + 1}: ${r.label}`, points: r.sample.curve, color: colors[i % 6] }));
    if (last) series.push({ name: 'Ideal 2ⁿ', dashed: true, color: '#94a3b8', points: last.sample.curve.map(([c]) => [c, last.sample.N0 * 2 ** c]).filter(([, n]) => n < 1e14) });
    charts.lineChart(cEl, { series, x: { label: 'Cycle', min: 0, short: 'cycle' }, y: { label: 'Target copies (log)', log: true, min: 1e6, max: 1e14, short: 'N' }, height: 300 });
    el.append(h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Run summary'),
      h('div', { class: 'vl-table-wrap', style: { marginTop: '.5rem' } }, h('table', { class: 'vl-table' },
        h('thead', null, h('tr', null, ['Run', 'Program', 'Lid', 'Efficiency/cycle', 'Final copies', 'Product (ng in 50 µL)', 'NTC', 'Notes'].map((t) => h('th', null, t)))),
        h('tbody', null, S.runs.map((r, i) => h('tr', null, h('td', null, i + 1), h('td', null, r.label), h('td', null, r.lid ? 'on' : 'off'),
          h('td', { class: 'num' }, (r.sample.E * 100).toFixed(0) + ' %'), h('td', { class: 'num' }, r.sample.N.toExponential(2)), h('td', { class: 'num' }, r.sample.ng.toFixed(0)),
          h('td', null, r.ntc.N > 1e9 ? '⚠ band' : r.ntc.dimer > 0.3 ? 'primer-dimer only' : 'clean'), h('td', { class: 'vl-small' }, r.sample.why.join('; ') || '—')))))),
      h('div', { class: 'vl-prose vl-small', style: { marginTop: '.6rem' }, html: last ? `<p>In your last run ${last.sample.N0.toExponential(1)} starting targets became ≈ ${last.sample.N.toExponential(1)} copies after ${last.prog.cycles} cycles — a ${(last.sample.N / last.sample.N0).toExponential(1)}-fold amplification, compared with 2<sup>${last.prog.cycles}</sup> = ${(2 ** last.prog.cycles).toExponential(1)} for perfect doubling. The curve flattens in late cycles as primers and dNTPs are consumed and the enzyme loses activity (plateau).</p>` : '' })));
    return {
      csv: () => ({ filename: 'lab04-pcr.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 04 (PCR kinetic model)'],
        ['run', 'program', 'cycle', 'copies_sample', 'copies_NTC'],
        ...S.runs.flatMap((r, i) => r.sample.curve.map(([c, n], k) => [i + 1, r.label, c, n.toExponential(4), (r.ntc.curve[k]?.[1] ?? 0).toExponential(4)])),
      ] }),
    };
  },

  troubleshoot: [
    { id: 'noband', title: 'No product, ladder fine, NTC blank',
      scenario: 'Program: 95 °C 30 s / 62 °C 30 s / 72 °C 30 s × 30 cycles for the 1.46 kb 16S product. The gel shows only the ladder.',
      render: (el) => { el.innerHTML = gelSVG([{ label: 'failed', sample: { ng: 2, nonspec: 0, dimer: 0.15 }, ntc: { N: 0, ng: 0, dimer: 0.3, nonspec: 0 } }]); },
      options: ['Template contaminated', 'Ta above the 1492R Tm (54 °C) and extension too short for 1.46 kb', 'Too many cycles', 'Mg²⁺ too high'],
      answer: 1, explain: 'At 62 °C the 1492R primer barely anneals, and 30 s allows Taq to copy only ≈ 0.5 kb — both drastically reduce efficiency.',
      fix: 'Anneal at ≈ 50 °C and extend for ≥ 90 s.' },
    { id: 'ntcband', title: 'A band of the expected size in the NTC',
      scenario: 'Sample and NTC both show a strong ≈ 1.5 kb band. The student used the same pipette and normal (non-filter) tips for template and water, at the bench where last week’s PCR products were analysed.',
      options: ['Primer-dimers', 'Contamination with template or previously amplified DNA', 'Non-specific priming', 'Nothing — NTCs always show a faint band'],
      answer: 1, explain: 'A specific band in the no-template control means target DNA got into a reagent or tube. Amplicons from earlier runs are a very common source.',
      fix: 'Discard working stocks, use filter tips, physically separate pre- and post-PCR areas, and repeat.' },
    { id: 'smear', title: 'Many bands and a smear',
      scenario: 'Annealing at 40 °C with 4 mM MgCl₂ produced the right band plus several extra bands and a smear.',
      render: (el) => { el.innerHTML = gelSVG([{ label: 'low Ta', sample: { ng: 600, nonspec: 1, dimer: 0.5 }, ntc: { N: 0, ng: 0, dimer: 0.6, nonspec: 0 } }]); },
      options: ['Annealing too stringent', 'Conditions too permissive — low Ta and high Mg²⁺ stabilise mismatched primer binding', 'Too little template', 'Extension too long'],
      answer: 1, explain: 'Low Ta and excess Mg²⁺ both allow primers to anneal to partially matching sequences, generating non-specific products.',
      fix: 'Raise Ta towards Tm − 3 °C (or run a gradient) and reduce MgCl₂ to 1.5–2 mM.' },
  ],

  challenge: {
    title: 'Rescue the failed PCR',
    intro: 'Each case shows a program and the resulting gel (simulated). Choose the single change most likely to fix it.',
    mount(el, ctx) {
      const { h } = ctx;
      const CASES = [
        { prog: { ...DEF_PROG, ta: 50, ext: 20 }, mg: 1.5, opts: ['Increase Ta to 58 °C', 'Increase extension time to 90 s', 'Add more template', 'Reduce cycles to 20'], ans: 1, why: '20 s extension copies only ≈ 330 bp per cycle; the 1,465 bp product needs ≈ 90 s.' },
        { prog: { ...DEF_PROG, ta: 60, ext: 90 }, mg: 1.5, opts: ['Lower Ta to ≈ 50 °C', 'Increase Mg²⁺ to 5 mM', 'Increase extension to 3 min', 'Add DMSO'], ans: 0, why: 'Ta 60 °C is above the 1492R Tm (54 °C), so that primer barely anneals.' },
        { prog: { ...DEF_PROG, ta: 40, ext: 90 }, mg: 4, opts: ['Lower Ta further', 'Raise Ta to ≈ 50 °C and reduce Mg²⁺ to 1.5 mM', 'Use more primer', 'Add more cycles'], ans: 1, why: 'Low Ta plus excess Mg²⁺ → mis-priming (extra bands and smear).' },
        { prog: { ...DEF_PROG, ta: 50, ext: 90 }, mg: 0.5, opts: ['Increase MgCl₂ to 1.5–2 mM', 'Lower Ta', 'Shorten the extension', 'Use fewer cycles'], ans: 0, why: 'Taq requires free Mg²⁺; at 0.5 mM (partly chelated by dNTPs/EDTA) it is almost inactive.' },
      ];
      const box = h('div'), fb = h('div');
      let cur;
      const show = () => {
        let i; do { i = Math.floor(Math.random() * CASES.length); } while (CASES.length > 1 && i === cur);
        cur = i;
        const c = CASES[i];
        const sim = simulate({ ...c.prog, mg: c.mg, comps: ORDER, template: 20, lid: true });
        box.innerHTML = ''; fb.innerHTML = '';
        box.append(h('div', { class: 'vl-lcd amber', style: { textAlign: 'start' } }, `95 °C ${c.prog.initDenTime}s | [95 °C ${c.prog.denTime}s · ${c.prog.ta} °C 30s · 72 °C ${c.prog.ext}s] ×${c.prog.cycles} | MgCl₂ ${c.mg} mM`),
          h('div', { html: gelSVG([{ label: 'case', sample: sim, ntc: { N: 0, ng: 0, dimer: 0.3, nonspec: 0 } }]), style: { maxWidth: '360px' } }),
          h('div', { class: 'vl-row' }, c.opts.map((o, k) => h('button', { class: 'vl-btn sm', onclick: () => {
            ctx.attempt();
            fb.innerHTML = '';
            fb.append(h('div', { class: `vl-fb ${k === c.ans ? 'ok' : 'err'}`, html: k === c.ans ? `<b>Correct.</b> ${c.why}` : 'Not the best fix — look at the program values relative to the primer Tm (54/60 °C) and product size (1,465 bp).' }));
            if (k === c.ans) ctx.solved();
          } }, o))));
      };
      el.append(box, fb, h('div', { style: { marginTop: '.5rem' } }, h('button', { class: 'vl-btn sm ghost', onclick: show }, '↻ Another case')));
      show();
    },
  },

  quiz: [
    { type: 'calc', q: 'Using the Wallace rule, what is the Tm of the primer 5′-GCATTGACGTAGCTA-3′ (15 nt)?',
      options: ['42 °C', '44 °C', '46 °C', '50 °C'],
      answer: 1, explain: 'G+C = 7 (G×4, C×3) → 4 × 7 = 28; A+T = 8 → 2 × 8 = 16; Tm = 44 °C.' },
    { type: 'calc', q: 'How much 25 mM MgCl₂ is needed for 2.0 mM final in a 50 µL reaction?',
      options: ['2 µL', '4 µL', '8 µL', '12.5 µL'],
      answer: 1, explain: 'V₁ = C₂V₂/C₁ = 2.0 × 50 / 25 = 4 µL.' },
    { type: 'mcq', q: 'What happens during the annealing step?',
      options: ['DNA strands separate', 'Primers bind to complementary sequences on the single-stranded template', 'Taq adds nucleotides at 72 °C', 'Products are stored'],
      answer: 1, explain: 'Annealing is the cooler step at which primers hydrogen-bond to their target sites.' },
    { type: 'data', q: 'Starting from 1,000 target copies with 100 % efficiency, how many copies are there after 20 cycles?',
      options: ['≈ 2 × 10⁴', '≈ 1 × 10⁶', '≈ 1 × 10⁹', '≈ 1 × 10¹²'],
      answer: 2, explain: 'N = N₀·2ⁿ = 1,000 × 2²⁰ ≈ 1,000 × 1.05 × 10⁶ ≈ 1 × 10⁹.' },
    { type: 'troubleshoot', q: 'Your no-template control shows a strong band of the expected size. What is the correct conclusion?',
      options: ['The PCR worked perfectly', 'A reagent or the set-up is contaminated with target DNA; the results are not reliable', 'Primer-dimers formed', 'The ladder was loaded in the wrong lane'],
      answer: 1, explain: 'The NTC contains no template, so any specific product indicates contamination.' },
    { type: 'interpret', q: 'Run A (Ta 50 °C) gives a single 1.5 kb band; run B (Ta 42 °C) gives the 1.5 kb band plus bands at 0.6 and 2.3 kb. Why?',
      options: ['B had more template', 'At lower Ta primers tolerate mismatches and amplify additional sites', 'Taq makes longer products at low temperature', 'B was contaminated'],
      answer: 1, explain: 'Lowering Ta reduces stringency, so primers also bind partially complementary sequences.' },
    { type: 'mcq', q: 'Why is a thermostable polymerase essential for PCR?',
      options: ['It works faster at room temperature', 'It survives the repeated ≈ 95 °C denaturation steps, so enzyme does not need to be added each cycle', 'It does not need primers', 'It removes introns'],
      answer: 1, explain: 'Taq (from Thermus aquaticus) retains activity after many cycles at 94–98 °C (Saiki et al. 1988).' },
    { type: 'mcq', q: 'Why is a 5–10 min final extension often added after the last cycle?',
      options: ['To denature the products', 'To complete partially extended products (and add 3′-A overhangs for TA cloning)', 'To inactivate the primers', 'To increase the Tm'],
      answer: 1, explain: 'The final extension lets the polymerase finish all incomplete strands; Taq also adds a non-templated 3′ A.' },
  ],
};

function parseSci(s) {
  if (typeof s !== 'string') return NaN;
  const t = s.replace(/\s/g, '').replace('×10^', 'e').replace('x10^', 'e').replace('*10^', 'e').replace(/,/g, '');
  return Number(t);
}
function colorSeq(seq) {
  return [...seq].map((c) => `<span style="color:${c === 'G' || c === 'C' ? '#FBE39B' : '#9FE0F2'}">${c}</span>`).join('');
}
export function gelSVG(runs) {
  const lad = [10000, 8000, 6000, 5000, 4000, 3000, 2000, 1500, 1000, 500];
  const y = (bp) => 34 + 180 * (1 - (Math.log10(bp) - Math.log10(40)) / (Math.log10(12000) - Math.log10(40)));
  const lanes = [];
  runs.slice(-3).forEach((r, i) => { lanes.push({ name: `S${i + 1}`, d: r.sample }); lanes.push({ name: `N${i + 1}`, d: r.ntc }); });
  const W = 70 + 46 * (lanes.length + 1);
  const band = (x, bp, op, hgt = 4) => `<rect x="${x}" y="${y(bp) - hgt / 2}" width="34" height="${hgt}" rx="1" fill="#fdba74" opacity="${Math.max(0, Math.min(1, op)).toFixed(2)}"/>`;
  const laneSVG = lanes.map((l, i) => {
    const x = 70 + 46 * (i + 1);
    const d = l.d;
    let s = `<rect x="${x}" y="20" width="34" height="7" fill="#1f2937"/>`;
    const op = d.ng > 5 ? 0.25 + Math.min(0.75, Math.log10(d.ng) / 3.3) : 0;
    if (op) s += band(x, PRODUCT, op, 5);
    if (d.N > 1e9 && !d.ng) s += band(x, PRODUCT, 0.8, 5);
    if (d.nonspec > 0.05) { [620, 2300, 3400, 900].forEach((bp, k) => { s += band(x, bp, d.nonspec * (0.6 - k * 0.1), 3); }); s += `<rect x="${x}" y="${y(5000)}" width="34" height="${y(300) - y(5000)}" fill="#fb923c" opacity="${(d.nonspec * 0.18).toFixed(2)}"/>`; }
    if (d.dimer > 0.05) s += `<rect x="${x}" y="${y(55) - 4}" width="34" height="9" rx="3" fill="#fb923c" opacity="${(d.dimer * 0.6).toFixed(2)}"/>`;
    return s + `<text x="${x + 17}" y="226" text-anchor="middle" fill="#cbd5e1" font-size="10">${l.name}</text>`;
  }).join('');
  return `<svg class="vl-scene" viewBox="0 0 ${W} 236" style="max-width:${Math.max(240, W * 1.25)}px" role="img" aria-label="Agarose gel: 1 kb ladder, PCR samples (S) and no-template controls (N)">
  <rect x="0" y="0" width="${W}" height="236" rx="10" fill="#0b0f19"/>
  <rect x="70" y="20" width="34" height="7" fill="#1f2937"/>
  ${lad.map((b) => `<rect x="72" y="${y(b) - 1.5}" width="30" height="3" fill="#fb923c" opacity="${b === 3000 || b === 1000 ? 0.95 : 0.65}"/><text x="64" y="${y(b) + 3}" text-anchor="end" fill="#9ca3af" font-size="8.5">${b >= 1000 ? b / 1000 + ' kb' : b + ' bp'}</text>`).join('')}
  ${laneSVG}
  <text x="87" y="226" text-anchor="middle" fill="#cbd5e1" font-size="10">L</text>
</svg>`;
}
function pcrTubeSVG(n, ice) {
  const lvl = Math.min(1, n / 8);
  return `<svg viewBox="0 0 120 150" width="120" height="150" role="img" aria-label="PCR tube with ${n} of 8 components${ice ? ', on ice' : ''}">
  ${ice ? '<rect x="4" y="88" width="112" height="56" rx="10" fill="#bae6fd" opacity=".55"/><circle cx="20" cy="100" r="6" fill="#e0f2fe"/><circle cx="96" cy="104" r="7" fill="#e0f2fe"/><circle cx="34" cy="128" r="6" fill="#e0f2fe"/>' : ''}
  <rect x="38" y="10" width="44" height="12" rx="4" fill="#e2e8f0" stroke="#94a3b8"/>
  <path d="M42 22 h36 v54 l-12 44 h-12 l-12 -44 z" fill="rgba(226,232,240,.12)" stroke="#cbd5e1" stroke-width="2"/>
  ${n ? `<path d="M${54 - 10 * lvl} ${120 - 44 * lvl} h${24 * lvl} l${2 - 8 * lvl} ${44 * lvl} h-8 z" fill="#fde68a" opacity=".75"/>` : ''}
  <text x="60" y="146" text-anchor="middle" fill="currentColor" font-size="9" opacity=".75">${n}/8 added</text>
</svg>`;
}
function strandSVG(stage) {
  const title = ['1 · Denaturation (strands separate)', '2 · Annealing (primers bind)', '3 · Extension (Taq copies template)', 'Products: two double-stranded copies per template', 'Idle — start the run to watch a cycle'][stage < 0 ? 4 : stage];
  const top = stage === 0 || stage === 1 || stage === 2 ? 34 : 44;
  const bot = stage === 0 || stage === 1 || stage === 2 ? 86 : 58;
  const ext = stage === 2 ? 150 : stage === 3 ? 230 : 0;
  return `<svg class="vl-scene" viewBox="0 0 320 120" role="img" aria-label="${title}">
  <text x="160" y="16" text-anchor="middle" fill="currentColor" font-size="11" font-weight="700">${title}</text>
  <line x1="40" y1="${top}" x2="280" y2="${top}" stroke="#60a5fa" stroke-width="5" stroke-linecap="round"/>
  <line x1="40" y1="${bot}" x2="280" y2="${bot}" stroke="#f472b6" stroke-width="5" stroke-linecap="round"/>
  ${stage >= 1 ? `<line x1="${250}" y1="${top + 9}" x2="${280}" y2="${top + 9}" stroke="#FBE39B" stroke-width="5" stroke-linecap="round"/><line x1="40" y1="${bot - 9}" x2="70" y2="${bot - 9}" stroke="#a3e635" stroke-width="5" stroke-linecap="round"/>` : ''}
  ${ext ? `<line x1="${250 - Math.min(ext, 210)}" y1="${top + 9}" x2="250" y2="${top + 9}" stroke="#FBE39B" stroke-width="5" stroke-dasharray="${stage === 2 ? '4 3' : '0'}"/><line x1="70" y1="${bot - 9}" x2="${70 + Math.min(ext, 210)}" y2="${bot - 9}" stroke="#a3e635" stroke-width="5" stroke-dasharray="${stage === 2 ? '4 3' : '0'}"/>` : ''}
  ${stage === 2 ? `<circle cx="${250 - 150}" cy="${top + 9}" r="8" fill="#c084fc"/><circle cx="${70 + 150}" cy="${bot - 9}" r="8" fill="#c084fc"/>` : ''}
  <text x="20" y="${top + 4}" fill="#94a3b8" font-size="9">5′</text><text x="288" y="${top + 4}" fill="#94a3b8" font-size="9">3′</text>
  <text x="20" y="${bot + 4}" fill="#94a3b8" font-size="9">3′</text><text x="288" y="${bot + 4}" fill="#94a3b8" font-size="9">5′</text>
  <text x="160" y="112" text-anchor="middle" fill="#94a3b8" font-size="9">■ primer 1492R (yellow)  ■ primer 27F (green)  ● Taq polymerase</text>
</svg>`;
}

/* =====================================================================
   3D bench — ice bucket, cold block, thermal cycler, gel imager.
   ===================================================================== */
const PROG_FIELDS = [
  ['initDen', 'Initial denaturation', '°C', 'Temperature (°C)', 1], ['initDenTime', 'Initial denaturation time', 's', 'Time (s)', 10],
  ['den', 'Denature', '°C', 'Denature (°C)', 1], ['ta', 'Anneal', '°C', 'Anneal (°C)', 1], ['extT', 'Extend', '°C', 'Extend (°C)', 1],
  ['ext', 'Extension time', 's', 'Extension time (s)', 5], ['cycles', 'Cycles', '×', 'Number of cycles (×)', 1], ['finalExt', 'Final extension', 's', 'Final extension (72 °C) (s)', 30],
];
export const bench3d = {
  views: {
    bench: { label: 'Bench', pos: [0.1, 0.66, 1.0], target: [0.1, 0.05, -0.05] },
    prep: { label: 'Ice & reagents', pos: [-0.4, 0.42, 0.46], target: [-0.4, 0.04, -0.06] },
    cycler: { label: 'Thermal cycler', pos: [0.12, 0.5, 0.42], target: [0.1, 0.1, -0.08] },
    gel: { label: 'Gel imager', pos: [0.72, 0.4, 0.24], target: [0.72, 0.04, -0.08] },
  },
  shelf: [['Agarose', '#9a6700'], ['TAE 50×', '#0969da'], ['dNTP set', '#1a7f37'], ['Taq kit', '#8250df'], ['Nuclease-free H₂O', '#57606a']],
  targets: { tm: 'laptop', ta: 'laptop', vols: 'laptop', ice: 'ice', assemble: (s) => 'c_' + (ORDER.find((k) => !s.added.includes(k)) || 'taq'), ntc: 'strip', mix: 'strip', program: 'cycler', run: 'cycler', gel: 'imager', size: 'laptop', copies: 'laptop' },
  async build(B, ctx, api) {
    const M = await import('../models3d.js');
    const { THREE, MD } = await import('../bench3d.js');
    const S = () => ctx.state;
    const P = B.panel;
    const focusEl = (el) => { if (!el) return; el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); };
    const fieldFor = (lab) => [...P.querySelectorAll('.vl-ctrl label')].find((l) => l.textContent === lab)?.parentElement.querySelector('input');

    // ice bucket + strip
    const ice = MD.iceBucket();
    B.add('ice', ice, { x: -0.45, z: 0.08, label: 'Ice bucket — drag the PCR tubes here (or tap) to keep the reaction cold', tap: () => toIce(),
      drop: (f) => { if (f === 'strip') toIce(); return false; }, accept: (f) => f === 'strip' });
    const rackB = MD.coldBlock(2); B.add('stripRack', rackB, { x: -0.17, z: 0.2, hit: false });
    const strip = MD.pcrStrip({ n: 2, labels: ['S', 'N'] });
    strip.userData.caps.forEach((c) => { c.rotation.x = -1.9; });
    B.add('strip', strip, { x: -0.17, y: 0.024, z: 0.2, label: 'PCR tubes: S = sample, N = no-template control — tap to mix, prepare the NTC or load the cycler', drag: true, liftY: 0.1, minSize: 0.026,
      tap: (pt, scr) => stripMenu(scr),
      drop: (f) => { if (f.startsWith('c_')) addC(f.slice(2)); return false; }, accept: (f) => f.startsWith('c_') });
    async function toIce() {
      if (B.press('Place tube on ice') && S().onIce) await B.place('strip', { parent: ice, x: 0, y: 0.062, z: 0, dur: 450 });
    }
    function stripMenu(scr) {
      B.menu('PCR tubes (S + N)', [
        { label: 'NTC: 1 µL water instead of DNA', fn: () => B.press('NTC: 1 µL water') },
        { label: 'NTC: omit template', fn: () => B.press('NTC: omit template') },
        { label: 'NTC: same as sample', fn: () => B.press('NTC: same as sample') },
        { label: '👆 Flick + pulse spin', fn: () => mix('flick') },
        { label: '🌀 Vortex hard', fn: () => mix('vortex') },
        { label: '▶ Load into the thermal cycler…', fn: () => cyclerMenu(scr) }], scr);
    }
    async function mix(how) {
      const g = B.get('strip');
      if (how === 'flick') {
        await B.animate(500, (k) => { g.rotation.z = Math.sin(k * Math.PI * 4) * 0.35; }); g.rotation.z = 0;
        await B.place('strip', { parent: spinner.userData.anchors[0], y: 0.002, dur: 380, setHome: false });
        await B.tween(spinner.userData.lid, { rotation: { x: 0 } }, 200);
        const r = spinner.userData.rotor; await B.animate(700, (k) => { r.rotation.y = k * 40; });
        await B.tween(spinner.userData.lid, { rotation: { x: -1.6 } }, 200);
        B.press('Flick + pulse spin');
      } else {
        await B.place('strip', { parent: vtx.userData.head, y: 0.006, dur: 380, setHome: false });
        await B.animate(800, (k) => { g.position.x = Math.sin(k * 90) * 0.0015; });
        B.press('Vortex hard');
      }
      await B.goHome('strip');
    }

    // reagents in a cold block
    const cb = MD.coldBlock(8);
    B.add('cold', cb, { x: -0.45, z: -0.19, hit: false });
    COMP.forEach((c, i) => {
      const t = MD.microTube({ capColor: new THREE.Color(c.color).getHex(), capLabel: String(i + 1) });
      t.userData.liquid.set(c.id === 'water' ? 1200 : c.id === 'taq' ? 60 : 300, c.color);
      B.add('c_' + c.id, t, { parent: cb.userData.anchors[i], label: `${c.name} (${c.stock}) — drag onto the PCR tube or tap to pipette the calculated volume`, drag: true, liftY: 0.08, minSize: 0.02,
        tap: (pt, scr) => B.menu(c.name, [{ label: `Pipette <b>${S().vols[c.id] ?? '?'} µL</b> into tube S`, fn: () => addC(c.id) }], scr) });
    });
    function addC(id) {
      const n0 = S().added.length;
      api.addComp(id);
      if (S().added.length > n0) B.pulse('strip');
    }

    // mini spinner, vortex
    const spinner = MD.miniSpinner(); spinner.userData.lid.rotation.x = -1.6;
    B.add('spinner', spinner, { x: -0.17, z: -0.02, label: 'Mini centrifuge — pulse spin', tap: () => mix('flick'), drop: (f) => { if (f === 'strip') mix('flick'); return false; }, accept: (f) => f === 'strip' });
    const vtx = MD.vortex();
    B.add('vortex', vtx, { x: -0.18, z: -0.24, label: 'Vortex mixer', tap: () => mix('vortex'), drop: (f) => { if (f === 'strip') mix('vortex'); return false; }, accept: (f) => f === 'strip' });

    // thermal cycler
    const cy = MD.thermocycler();
    cy.userData.lid.rotation.x = -1.2;
    B.add('cycler', cy, { x: 0.12, z: -0.1, label: 'Thermal cycler — tap to program, set the heated lid and run', tap: (pt, scr) => cyclerMenu(scr),
      drop: (f, scr) => { if (f === 'strip') cyclerMenu(scr); return false; }, accept: (f) => f === 'strip' });
    function cyclerMenu(scr) {
      const p = S().prog;
      B.menu('Thermal cycler', [
        { label: `Program: ${p.initDen}°/${p.initDenTime}s · [${p.den}° · ${p.ta}° · ${p.extT}°/${p.ext}s] ×${p.cycles} · ${p.finalExt}s — edit…`, fn: () => progMenu(scr) },
        { label: '💾 Save program', fn: () => B.press('Save program') },
        { label: `Heated lid: <b>${S().lid ? 'ON (105 °C)' : 'OFF'}</b> — toggle`, keep: true, fn: () => { B.press(S().lid ? 'Lid heater OFF' : 'Heated lid ON'); cyclerMenu(scr); } },
        { label: '▶ Load tubes, close lid & start run', fn: run }], scr);
    }
    function progMenu(scr) {
      const p = S().prog;
      B.menu('Edit program', PROG_FIELDS.map(([k, name, u]) => ({ label: `${name}: <b>${p[k]} ${u}</b>`, fn: () => fieldMenu(k, scr) })).concat([{ label: '← Back', fn: () => cyclerMenu(scr) }]), scr);
    }
    function fieldMenu(k, scr) {
      const [, name, u, lab, step] = PROG_FIELDS.find((f) => f[0] === k);
      const el = fieldFor(lab); const v = () => S().prog[k];
      const set = (d) => { B.setField(el, Math.max(+el.min, Math.min(+el.max, v() + d))); fieldMenu(k, scr); };
      B.menu(`${name}: ${v()} ${u}`, [
        { label: `− ${step * 10}`, keep: true, fn: () => set(-step * 10) }, { label: `− ${step}`, keep: true, fn: () => set(-step) },
        { label: `+ ${step}`, keep: true, fn: () => set(step) }, { label: `+ ${step * 10}`, keep: true, fn: () => set(step * 10) },
        { label: '✓ Done', fn: () => progMenu(scr) }], scr);
    }
    async function run() {
      if (!ctx.isDone('program')) { B.press('Start run'); return; }
      await B.place('strip', { parent: cy.userData.anchors[0], x: 0, y: 0.004, z: 0, rotY: 0, dur: 450 });
      await B.tween(cy.userData.lid, { rotation: { x: 0 } }, 400);
      B.press('Start run');
      if (!api.running()) await B.tween(cy.userData.lid, { rotation: { x: -1.2 } }, 400);
    }
    const lcd = P.querySelector('.vl-lcd.amber');
    let lastTxt = '', wasRunning = false;
    B.onFrame(() => {
      const t = lcd?.textContent || '';
      const running = api.running();
      if (wasRunning && !running) B.tween(cy.userData.lid, { rotation: { x: -1.2 } }, 400);
      wasRunning = running;
      if (t === lastTxt) return; lastTxt = t;
      const m = t.match(/CYCLE (\d+)\/(\d+)\s+(\w+)\s+BLOCK (\d+)/);
      const p = S().prog;
      if (m) cy.userData.display.update({ temp: +m[4], stage: m[3][0] + m[3].slice(1).toLowerCase(), cycle: +m[1], cycles: +m[2], progress: +m[1] / +m[2], lid: S().lid ? 105 : 25, color: +m[4] > 90 ? '#ff8f6a' : +m[4] < 65 ? '#8fd7ff' : '#ffe08a' });
      else if (/COMPLETE|HOLD/.test(t)) cy.userData.display.update({ temp: 4, stage: 'Hold · run complete', progress: 1, lid: 25, color: '#8fd7ff' });
      else cy.userData.display.update({ temp: 25, stage: `Ready · ${p.cycles} cycles · Ta ${p.ta} °C`, progress: 0, lid: S().lid ? 105 : null });
    });

    // gel: chamber + power supply + blue-light imager with the real gel image
    const gch = MD.gelChamber(); B.add('gelbox', gch, { x: 0.42, z: -0.14, label: 'Electrophoresis tank (1 % agarose, TAE)', tap: () => B.press('Run gel & image') });
    const ps = MD.powerSupply(); ps.userData.display.update({ v: 0, ma: 0, time: '00:00', on: false });
    B.add('psu', ps, { x: 0.42, z: 0.14, label: 'Power supply', tap: () => B.press('Run gel & image') });
    const tr = MD.transilluminator();
    B.add('imager', tr, { x: 0.72, z: -0.06, label: 'Blue-light transilluminator — tap to run the gel and image it', tap: () => B.press('Run gel & image') });
    const gelCv = document.createElement('canvas'); gelCv.width = 512; gelCv.height = 330;
    const gelTex = new THREE.CanvasTexture(gelCv); gelTex.colorSpace = THREE.SRGBColorSpace;
    const gelMesh = M.mesh(new THREE.PlaneGeometry(0.17, 0.11), new THREE.MeshBasicMaterial({ map: gelTex, toneMapped: false }), 0, 0.0535, 0.005);
    gelMesh.rotation.x = -Math.PI / 2; gelMesh.visible = false; tr.add(gelMesh);
    B._gel = { mesh: gelMesh, cv: gelCv, tex: gelTex, key: '' };

    const lap = M.laptop();
    B.add('laptop', lap, { x: 1.0, z: 0.05, rotY: -0.7, label: 'Calculations laptop — Tm, Ta, volumes, product size, copy number', tap: (pt, scr) => B.menu('Calculations', [
      { label: 'Primer Tm (Wallace rule)', fn: () => focusEl(P.querySelector('input[placeholder="°C"]')) },
      { label: 'Annealing temperature (Ta)', fn: () => focusEl(P.querySelector('input[type=range]')) },
      { label: 'Reaction volume table (50 µL)', fn: () => focusEl(P.querySelector('.vl-table input')) },
      { label: 'Product size from the gel', fn: () => focusEl(P.querySelector('input[placeholder=bp]')) },
      { label: 'Template copy number', fn: () => focusEl(P.querySelector('input[placeholder^="e.g."]')) }], scr) });

    B.ready = true; B.refresh();
  },
  update(B, S, ctx, api) {
    if (!B.ready) return;
    const st = B.get('strip');
    const n = S.added.length;
    const vol = n ? COMP.filter((c) => S.added.includes(c.id)).reduce((a, c) => a + (S.vols[c.id] != null ? +S.vols[c.id] : c.vol), 0) : 0;
    st.userData.liquids[0].set(vol, n === 8 ? '#f7e7a6' : '#eaf0f6');
    st.userData.liquids[1].set(S.ntc ? 50 : 0, '#f1f3f6');
    st.userData.caps.forEach((c) => { c.rotation.x = S.mixed ? 0 : -1.9; });
    COMP.forEach((c) => { const t = B.get('c_' + c.id); if (t) t.userData.cap.rotation.x = S.added.includes(c.id) ? 0 : -1.9; });
    B.tag('strip', n < 8 ? `${n}/8 components` : S.ntc ? 'S + NTC ready' : '8/8 · NTC?', { dy: 0.025, cls: n === 8 ? 'ok' : '' });
    const tr = B.get('imager'), g = B._gel;
    g.mesh.visible = !!S.gel;
    tr.userData.glassMat.emissiveIntensity = S.gel ? 0.8 : 0; tr.userData.light.intensity = S.gel ? 0.25 : 0;
    tr.userData.shield.rotation.x = -1.25;
    const key = S.gel ? JSON.stringify(S.runs.map((r) => [r.sample.ng, r.ntc.ng, r.sample.nonspec, r.sample.dimer])) : '';
    if (key && key !== g.key) {
      g.key = key;
      let svg = gelSVG(S.runs); if (!svg.includes('xmlns=')) svg = svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
      const img = new Image();
      img.onload = () => { const c = g.cv.getContext('2d'); c.fillStyle = '#0b0f19'; c.fillRect(0, 0, g.cv.width, g.cv.height); const k = Math.min(g.cv.width / img.width, g.cv.height / img.height); c.drawImage(img, (g.cv.width - img.width * k) / 2, (g.cv.height - img.height * k) / 2, img.width * k, img.height * k); g.tex.needsUpdate = true; };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    const ps = B.get('psu'); ps.userData.display.update({ v: S.gel ? 100 : 0, ma: S.gel ? 62 : 0, time: S.gel ? '40:00' : '00:00', on: false });
  },
};
