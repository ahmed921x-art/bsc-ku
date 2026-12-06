// =====================================================================
//  LAB 01 — Bacterial isolation and the streak plate technique
//  Model: the plate is a 100×100 grid (≈0.9 mm per cell). The loop
//  carries a load of viable cells (CFU) and deposits a fixed fraction
//  of it per mm travelled (Gaussian brush ≈ loop width). When a sterile
//  loop is dragged back through the previous quadrant's inoculum it
//  picks up cells in proportion to the contact length (≤20 % of that
//  quadrant's total), giving ≈10-fold dilution per quadrant when done
//  correctly. Flaming sets the load to zero. After
//  incubation every deposited CFU becomes a colony (Poisson placement);
//  where density is high colonies merge into confluent growth.
//  Organisms: E. coli K-12 and Micrococcus luteus (BSL-1 teaching strains).
// =====================================================================

const N = 100, R = 49;                // grid size, plate radius in cells
const MM = 90 / (2 * R);              // mm per cell (90 mm petri dish)
const DEP = 0.01, XFER = 0.003, CONF = 2.5;   // calibrated: Q1→Q4 ≈ 10⁴ → 10³ → 10² → 10¹ CFU
const KERNEL = []; for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) KERNEL.push([ox, oy, Math.exp(-(ox * ox + oy * oy) / 1.6)]);
{ const t = KERNEL.reduce((a, k) => a + k[2], 0); KERNEL.forEach((k) => { k[2] /= t; }); }
const SPECIES = {
  eco: { name: 'E. coli K-12', fill: '#efe7d2', edge: '#cbbd98', frac: 0.6 },
  mlu: { name: 'Micrococcus luteus', fill: '#f4d23c', edge: '#c9a412', frac: 0.4 },
};
const MEDIA = {
  NA: { name: 'Nutrient agar plate', note: 'General-purpose, non-selective solid medium' },
  MAC: { name: 'MacConkey agar plate', note: 'Selective (bile salts, crystal violet) & differential (lactose)' },
  NB: { name: 'Nutrient broth tube', note: 'Liquid medium' },
};
const GROWTH = { // relative colony growth by temperature (simulation parameters)
  eco: { 25: 0.55, 30: 0.8, 37: 1 }, mlu: { 25: 0.75, 30: 1, 37: 0.8 },
};
// quadrant geometry: Q1 top, Q2 right, Q3 bottom, Q4 left (classic clockwise pattern)
function quadrantOf(x, y) {
  const dx = x - 50, dy = y - 50;
  if (dx * dx + dy * dy > R * R) return 0;
  if (dy < -14 && Math.abs(dx) < 46) return 1;
  if (dx > 14) return 2;
  if (dy > 14) return 3;
  if (dx < -14) return 4;
  return 0; // centre — avoid
}

export default {
  get bench3d() { return bench3d; },
  intro: {
    objective: 'Isolate individual bacterial colonies from a mixed culture using the quadrant (four-way) streak plate method and aseptic technique.',
    objectives: [
      'Apply aseptic technique: disinfect the bench, flame and cool an inoculating loop, label plates correctly.',
      'Perform a four-quadrant streak so that cells are progressively diluted across the agar surface.',
      'Explain why flaming the loop between quadrants is essential for dilution.',
      'Differentiate confluent growth from well-isolated colonies.',
      'Describe colony morphology (form, elevation, margin, colour) and relate it to the organisms present.',
    ],
    background: `
      <p>A <b>colony</b> is a visible mass of cells that, under ideal streaking, arises from a single cell or a small cluster of cells
      (a <b>colony-forming unit, CFU</b>). Because a well-isolated colony descends from one CFU, it is the starting point for obtaining a
      <b>pure culture</b> — a prerequisite for identification, antibiotic susceptibility testing and almost every downstream experiment.</p>
      <p>In the <b>streak plate method</b> a loop carrying a dense inoculum is drawn across the first quadrant. The loop is then
      <b>flamed to sterility</b> and dragged from the end of the previous streak into the next quadrant. Each pass picks up only
      a small fraction of the cells deposited before, so the number of cells deposited per unit area falls dramatically from
      quadrant 1 to quadrant 4. After incubation, quadrant 1 typically shows <b>confluent growth</b> while the final quadrant contains
      <b>isolated colonies</b>.</p>
      <p>The sample in this lab is a mixture of <i>Escherichia coli</i> K-12 (Gram-negative rod; cream colonies) and
      <i>Micrococcus luteus</i> (Gram-positive coccus; yellow, non-diffusible pigment; slower growing). Seeing two distinct colony
      types makes it easy to judge whether isolation succeeded.</p>`,
    concepts: [
      ['Aseptic technique', 'Practices that prevent contamination of the culture, the medium and the worker: disinfected surfaces, flamed tools, minimal lid opening.'],
      ['Colony-forming unit (CFU)', 'A viable cell or cluster of cells that gives rise to one colony; colonies are counted as CFU, not as cells.'],
      ['Confluent growth', 'Colonies so densely packed that they merge into a continuous film; individual colonies cannot be picked.'],
      ['Selective vs differential media', 'Selective media suppress some organisms (e.g. MacConkey inhibits most Gram-positives); differential media reveal metabolic differences.'],
      ['Colony morphology', 'Form (circular, irregular…), elevation (flat, raised, convex), margin (entire, undulate…), surface and pigmentation.'],
    ],
    equipment: ['Bench disinfectant (70% ethanol)', 'Bunsen burner', 'Nichrome inoculating loop', 'Mixed culture (E. coli + M. luteus)', 'Nutrient agar plate', 'MacConkey agar plate', 'Nutrient broth', 'Marker', 'Incubator'],
    safety: [
      'E. coli K-12 and M. luteus are Biosafety Level 1 organisms; still treat every culture as a potential pathogen.',
      'Never leave a lit Bunsen burner unattended; tie back long hair.',
      'Heat the loop from the base of the wire to the tip until red-hot to avoid spattering live culture.',
      'Discard plates in biohazard waste for autoclaving.',
    ],
    simNote: 'Colony positions and counts are generated by a stochastic deposition model driven by your own streaking movements. Colony sizes and colours are representative, not measured.',
  },
  references: [
    { cite: 'Sanders ER (2012). Aseptic laboratory techniques: plating methods. Journal of Visualized Experiments (63): e3064.', url: 'https://doi.org/10.3791/3064' },
    { cite: 'Parker N, Schneegurt M, et al. (2016). Microbiology. OpenStax — Ch. 9 Microbial Growth (9.1 How Microbes Grow).', url: 'https://openstax.org/details/books/microbiology' },
    { cite: 'Clark MA, Douglas M, Choi J (2018). Biology 2e. OpenStax — Ch. 22 Prokaryotes: Bacteria and Archaea.', url: 'https://openstax.org/details/books/biology-2e' },
  ],

  initialState() {
    return {
      seed: Math.floor(Math.random() * 1e9), disinfected: false, burner: false, medium: null, label: null,
      loop: { load: 0, hot: false, hotAt: 0, flamedCount: 0 }, inoc: null, strokes: [], quadLen: [0, 0, 0, 0, 0], qtot: [0, 0, 0, 0, 0],
      inverted: true, temp: 37, hours: 24, incubated: false, colonies: null, confluent: null, picked: null, guides: true,
    };
  },

  steps: [
    { id: 'disinfect', title: 'Disinfect the bench', action: 'disinfect',
      text: 'Wipe the work surface with <b>70% ethanol</b> before opening any culture.',
      hint: 'Click the spray bottle of 70% ethanol in the equipment panel.',
      why: 'Removes contaminating microbes from the work area and protects you and your culture.',
      success: 'Bench disinfected. Allow the ethanol to evaporate.' },
    { id: 'burner', title: 'Light the Bunsen burner', action: 'burner',
      text: 'Light the burner and adjust it to a <b>blue cone flame</b>. Work within the updraft zone near the flame.',
      hint: 'Click the Bunsen burner.', why: 'The flame sterilises the loop, and its convection current reduces airborne contamination of open plates.',
      success: 'Blue flame established. The hottest region is just above the inner blue cone.' },
    { id: 'medium', title: 'Choose the plate', action: 'select-plate',
      text: 'Select the medium suitable for <b>isolating colonies of both organisms</b> in the mixed culture.',
      hint: 'You need a solid medium that does not suppress either organism.',
      why: 'Colonies only form on a solid surface. A selective medium would silently remove part of the mixture.',
      validate: (p) => p.medium === 'NA' ? null : p.medium === 'NB'
        ? 'A liquid broth cannot produce separate colonies — cells disperse throughout the medium. Isolation needs a <b>solid</b> agar surface.'
        : 'MacConkey agar is <b>selective</b>: bile salts and crystal violet inhibit most Gram-positive bacteria, so <i>M. luteus</i> would not grow and you would “isolate” only part of the mixture.',
      success: 'Nutrient agar: solid and non-selective — both organisms can grow.' },
    { id: 'label', title: 'Label the plate', action: 'label',
      text: 'Write your initials, date, organism and medium on the plate. Choose where to write.',
      hint: 'Lids are easily swapped between plates — label the part that holds the agar.',
      validate: (p) => p.side === 'base' ? null : 'Labels belong on the <b>base</b> (the agar-containing half), written small around the edge. Lids are easily swapped, and writing in the middle of the base blocks your view of colonies.',
      success: 'Base labelled around the edge.' },
    { id: 'flame1', title: 'Sterilise the inoculating loop', action: 'flame',
      text: 'Hold the loop in the flame until the <b>entire wire glows red</b> (press and hold “Flame loop”).',
      hint: 'Press and keep holding the “Flame loop” button until the bar is full.',
      validate: (p) => p.full ? null : 'The wire must be heated until it glows red along its whole length — a partly heated loop may still carry viable cells.',
      success: 'Loop red-hot and sterile. It must now cool before touching the culture.' },
    { id: 'load', title: 'Cool the loop and take the inoculum', action: 'load',
      text: 'Let the loop cool (or touch it to a sterile edge of the agar), then dip it into the <b>mixed culture</b>.',
      hint: 'Wait for the loop temperature indicator to show “cool”, or use “Cool on agar edge”, then click the culture tube.',
      validate: (p, s) => s.loop.hot ? 'The loop is still hot. A hot loop kills the cells it touches and can make the culture spatter (aerosol). Let it cool first.' : null,
      success: 'Loop loaded with a film of mixed culture (≈10⁴–10⁵ CFU).' },
    { id: 'q1', title: 'Streak quadrant 1', action: 'streak',
      text: 'Draw a tight zig-zag across <b>quadrant 1</b> (the top region of the plate). Use light pressure — the loop glides over the agar surface.',
      hint: 'Drag the pointer back and forth across the top quadrant marked “1”.',
      validate: (p, s) => {
        if (p.q !== 1) return `You streaked in quadrant ${p.q || 'the centre'}. Quadrant 1 is the top section.`;
        if (s.quadLen[1] < 140) return { wait: `Keep streaking quadrant 1 (${Math.round(Math.min(100, s.quadLen[1] / 1.4))}% covered).` };
        return null;
      },
      success: 'Quadrant 1 streaked — this area will hold the heaviest growth.' },
    { id: 'flame2', title: 'Flame the loop', action: 'flame',
      text: 'Flame the loop again until red-hot, then let it cool.',
      why: 'Killing the cells left on the loop means the next quadrant only receives cells dragged out of quadrant 1 — this is what dilutes the inoculum.',
      validate: (p) => p.full ? null : 'Heat until the whole wire glows red.',
      success: 'Loop sterilised. Let it cool before streaking.' },
    { id: 'q2', title: 'Streak quadrant 2', action: 'streak',
      text: 'Start by passing the cooled loop <b>2–3 times through the end of quadrant 1</b>, then continue the zig-zag into <b>quadrant 2</b> (right).',
      hint: 'Begin your stroke inside the top quadrant, then sweep into the right quadrant.',
      validate: (p, s) => {
        if (s.loop.hot) return 'The loop is still hot — streaking now would kill the cells it picks up.';
        if (p.q !== 2) return `This stroke ended in ${p.q ? 'quadrant ' + p.q : 'the centre'}. Quadrant 2 is on the right.`;
        if (!p.crossedPrev && s.quadLen[2] < 1) return 'Your stroke did not pass through quadrant 1, so the loop carried no cells into quadrant 2. Start the stroke inside the previous streak.';
        if (s.quadLen[2] < 110) return { wait: `Keep streaking quadrant 2 (${Math.round(Math.min(100, s.quadLen[2] / 1.1))}%).` };
        return null;
      },
      success: 'Quadrant 2 streaked from quadrant 1.' },
    { id: 'flame3', title: 'Flame the loop', action: 'flame', text: 'Flame the loop to red heat and allow it to cool.',
      validate: (p) => p.full ? null : 'Heat until the whole wire glows red.', success: 'Loop sterilised.' },
    { id: 'q3', title: 'Streak quadrant 3', action: 'streak',
      text: 'Pass through the end of <b>quadrant 2</b> a few times, then zig-zag into <b>quadrant 3</b> (bottom).',
      validate: (p, s) => {
        if (s.loop.hot) return 'The loop is still hot.';
        if (p.q !== 3) return `This stroke ended in ${p.q ? 'quadrant ' + p.q : 'the centre'}. Quadrant 3 is at the bottom.`;
        if (!p.crossedPrev && s.quadLen[3] < 1) return 'Start the stroke inside quadrant 2 so the loop carries cells forward.';
        if (s.quadLen[3] < 110) return { wait: `Keep streaking quadrant 3 (${Math.round(Math.min(100, s.quadLen[3] / 1.1))}%).` };
        return null;
      },
      success: 'Quadrant 3 streaked.' },
    { id: 'flame4', title: 'Flame the loop', action: 'flame', text: 'Flame and cool the loop once more.',
      validate: (p) => p.full ? null : 'Heat until the whole wire glows red.', success: 'Loop sterilised.' },
    { id: 'q4', title: 'Streak quadrant 4', action: 'streak',
      text: 'Pass once or twice through <b>quadrant 3</b>, then streak <b>quadrant 4</b> (left) toward the centre — <b>without touching quadrant 1</b>.',
      validate: (p, s) => {
        if (s.loop.hot) return 'The loop is still hot.';
        if (p.q !== 4) return `This stroke ended in ${p.q ? 'quadrant ' + p.q : 'the centre'}. Quadrant 4 is on the left.`;
        if (!p.crossedPrev && s.quadLen[4] < 1) return 'Start the stroke inside quadrant 3 so the loop carries cells forward.';
        if (s.quadLen[4] < 100) return { wait: `Keep streaking quadrant 4 (${Math.round(Math.min(100, s.quadLen[4]))}%).` };
        return null;
      },
      success: 'All four quadrants streaked.' },
    { id: 'flame5', title: 'Sterilise the loop before setting it down', action: 'flame',
      text: 'Flame the loop to kill remaining cells before returning it to the rack. Turn off the burner afterwards.',
      validate: (p) => p.full ? null : 'Heat until the whole wire glows red.', success: 'Loop sterilised and returned to the rack.' },
    { id: 'incubate', title: 'Invert and incubate', action: 'incubate',
      text: 'Choose plate orientation, temperature and time, then start the incubator.',
      hint: 'Mesophiles grow best at 30–37 °C. Plates go in agar-side up.',
      why: 'Inverting the plate stops condensation from dripping onto the agar and smearing colonies together.',
      validate: (p) => (p.temp < 20 || p.temp > 45) ? `At ${p.temp} °C these mesophilic bacteria will not grow usefully. Choose 25–37 °C.` : null,
      success: (s) => `Incubated ${s.inverted ? 'inverted' : 'lid-up'} at ${s.temp} °C for ${s.hours} h.` },
    { id: 'pick', title: 'Identify an isolated colony', action: 'pick-colony',
      text: 'Examine the plate and <b>click one well-isolated colony</b> — one that does not touch any other growth.',
      hint: 'Look in quadrants 3 and 4. A good isolate has clear agar all around it.',
      validate: (p) => p.isolated ? null : p.confluent ? 'That is confluent growth — a merged film of many colonies. It cannot give a pure culture.' : p.gap <= 0.05 ? 'That colony <b>touches or overlaps</b> a neighbouring colony, so it may contain cells of both organisms. Choose one with clear agar all around it.' : `That colony is only ${p.gap.toFixed(1)} mm from its nearest neighbour — too close to pick cleanly. Choose a colony with clear space around it.`,
      success: 'Good choice — this colony is well isolated and can be subcultured to obtain a pure culture.' },
    { id: 'morph', title: 'Describe the colony', action: 'morphology',
      text: 'Using the magnified view, choose the description that matches the colony you picked.',
      validate: (p, s) => p.species === s.picked?.sp ? null : 'Look again at the pigment, size and elevation in the magnified view.',
      success: (s) => `Correct — this colony is consistent with <i>${SPECIES[s.picked.sp].name}</i>. Confirm identity with a Gram stain before further work.` },
  ],

  mount(ctx, ws) {
    const { h } = ctx;
    const S = ctx.state;
    if (!S.inoc) S.inoc = new Array(N * N).fill(0);

    /* ---------- layout ---------- */
    const toolbar = h('div', { class: 'vl-ws-toolbar' },
      h('b', { class: 'vl-small' }, 'Aseptic bench'), h('span', { class: 'grow' }),
      h('label', { class: 'vl-small vl-row', style: { gap: '.3rem' } }, h('input', { type: 'checkbox', checked: S.guides || null, onchange: (e) => { S.guides = e.target.checked; ctx.save(); draw(); } }), 'Quadrant guides'));
    const canvas = h('canvas', { class: 'vl-canvas', width: 640, height: 640, 'aria-label': 'Petri dish — drag to streak' });
    const zoom = h('canvas', { width: 220, height: 220, style: { width: '100%', maxWidth: '220px', borderRadius: '50%', border: '1px solid var(--border)', background: '#000' } });
    const loopInfo = h('div', { class: 'vl-lcd amber', style: { textAlign: 'start', fontSize: '.8rem' } });
    const side = h('div', { class: 'vl-col' });
    ws.append(toolbar, h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
      h('div', { class: 'vl-col vl-sticky' }, h('div', { style: { position: 'relative', maxWidth: '640px', margin: '0 auto', width: '100%' } }, canvas),
        h('div', { class: 'vl-small vl-muted', style: { textAlign: 'center' } }, 'Top view of the plate. Drag with the loaded loop to streak.')),
      side)));

    /* ---------- equipment panel ---------- */
    const item = (svg, label, small, on) => { const b = h('button', { class: 'vl-item', type: 'button', onclick: on }, h('span', { html: svg }), label, small ? h('small', null, small) : null); return b; };
    const ICON = {
      spray: '<svg viewBox="0 0 54 54"><rect x="18" y="20" width="18" height="28" rx="4" fill="#cfe8ff" stroke="#6b8db5"/><rect x="21" y="12" width="12" height="9" fill="#e5e7eb" stroke="#6b7280"/><path d="M33 14h8v4h-8" fill="#9ca3af"/><text x="27" y="38" font-size="6" text-anchor="middle" fill="#1e3a5f">70%</text></svg>',
      burner: '<svg viewBox="0 0 54 54"><rect x="20" y="26" width="14" height="18" fill="#9aa3ad"/><rect x="14" y="44" width="26" height="5" rx="2" fill="#6b7280"/><path d="M27 6c5 8 5 14 0 20-5-6-5-12 0-20z" fill="#60a5fa" opacity=".85"/><path d="M27 13c2.5 4 2.5 7 0 11-2.5-4-2.5-7 0-11z" fill="#1d4ed8"/></svg>',
      burnerOff: '<svg viewBox="0 0 54 54"><rect x="20" y="26" width="14" height="18" fill="#9aa3ad"/><rect x="14" y="44" width="26" height="5" rx="2" fill="#6b7280"/></svg>',
      tube: '<svg viewBox="0 0 54 54"><rect x="21" y="6" width="12" height="6" rx="1" fill="#f59e0b"/><path d="M22 12h10v32a5 5 0 0 1-10 0z" fill="#f8fafc" stroke="#94a3b8"/><path d="M22 28h10v16a5 5 0 0 1-10 0z" fill="#d6c79a"/></svg>',
      plate: (c) => `<svg viewBox="0 0 54 54"><ellipse cx="27" cy="30" rx="22" ry="14" fill="${c}" stroke="#94a3b8"/><ellipse cx="27" cy="27" rx="22" ry="14" fill="none" stroke="#cbd5e1"/></svg>`,
      broth: '<svg viewBox="0 0 54 54"><rect x="21" y="6" width="12" height="6" rx="1" fill="#e5e7eb"/><path d="M22 12h10v32a5 5 0 0 1-10 0z" fill="#fef3c7" stroke="#94a3b8"/></svg>',
      marker: '<svg viewBox="0 0 54 54"><rect x="12" y="23" width="30" height="8" rx="2" fill="#111827" transform="rotate(-30 27 27)"/><path d="M40 13l5-3-1 6z" fill="#111827"/></svg>',
    };
    const prepRow = h('div', { class: 'vl-reagents' });
    const sprayBtn = item(ICON.spray, '70% ethanol', 'disinfect bench', () => {
      if (S.disinfected) return ctx.feedback('info', 'Bench already disinfected.');
      if (ctx.act('disinfect')) { S.disinfected = true; ctx.save(); refresh(); }
    });
    const burnerBtn = item(S.burner ? ICON.burner : ICON.burnerOff, 'Bunsen burner', S.burner ? 'blue flame' : 'off', () => {
      if (!S.burner) { if (!S.disinfected) { ctx.feedback('warn', 'Disinfect the bench before lighting the burner — ethanol vapour is flammable, so let it evaporate first.', 'Safety'); return; } if (ctx.act('burner')) { S.burner = true; ctx.save(); refresh(); } }
      else ctx.feedback('info', 'The burner stays on while you work with the loop.');
    });
    const cultureBtn = item(ICON.tube, 'Mixed culture', 'E. coli + M. luteus', () => loadLoop());
    prepRow.append(sprayBtn, burnerBtn, cultureBtn);

    const mediaRow = h('div', { class: 'vl-reagents' });
    const mediaBtns = {};
    for (const [k, m] of Object.entries(MEDIA)) {
      const b = item(k === 'NB' ? ICON.broth : ICON.plate(k === 'MAC' ? '#e8a3b8' : '#f1e3b5'), m.name.replace(' plate', '').replace(' tube', ''), m.note, () => {
        if (S.medium === 'NA') return ctx.feedback('info', 'You already have a nutrient agar plate on the bench.');
        if (ctx.act('select-plate', { medium: k })) { S.medium = k; ctx.save(); refresh(); draw(); }
      });
      mediaBtns[k] = b; mediaRow.append(b);
    }
    const labelRow = h('div', { class: 'vl-row' },
      h('span', { html: ICON.marker, style: { width: '34px', display: 'inline-block' } }),
      h('button', { class: 'vl-btn sm', onclick: () => doLabel('lid') }, 'Write on lid'),
      h('button', { class: 'vl-btn sm', onclick: () => doLabel('base') }, 'Write on base edge'));
    function doLabel(side) { if (!S.medium) return ctx.feedback('warn', 'Select a plate first.'); if (ctx.act('label', { side })) { S.label = side; ctx.save(); draw(); } }

    // Loop & flame
    const flameBar = h('i', { style: { width: '0%', background: '#f97316' } });
    const flameBtn = h('button', { class: 'vl-btn', style: { touchAction: 'none' } }, '🔥 Flame loop (hold)');
    const coolBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!S.loop.hot) return; if (!S.medium) return ctx.feedback('warn', 'No agar plate yet.'); S.loop.hot = false; ctx.save(); refresh(); ctx.feedback('info', 'Loop cooled on a sterile edge of the agar (away from the inoculum).'); } }, 'Cool on agar edge');
    let flameT = null, flameStart = 0;
    const flameDown = (e) => {
      e.preventDefault();
      if (!S.burner) { ctx.feedback('warn', 'Light the Bunsen burner first.'); return; }
      flameStart = performance.now();
      flameT = setInterval(() => { const f = Math.min(1, (performance.now() - flameStart) / 1600); flameBar.style.width = f * 100 + '%'; if (f >= 1) flameUp(); }, 40);
    };
    const flameUp = () => {
      if (!flameT) return;
      clearInterval(flameT); flameT = null;
      const full = performance.now() - flameStart >= 1590;
      flameBar.style.width = '0%';
      if (full) { S.loop.load = 0; S.loop.hot = true; S.loop.hotAt = Date.now(); S.loop.flamedCount++; }
      if (ctx.act('flame', { full }) && full) { /* ok */ }
      ctx.save(); refresh();
    };
    flameBtn.addEventListener('pointerdown', flameDown);
    flameBtn.addEventListener('pointerup', flameUp);
    flameBtn.addEventListener('pointerleave', flameUp);
    flameBtn.addEventListener('keydown', (e) => { if ((e.key === ' ' || e.key === 'Enter') && !flameT) flameDown(e); });
    flameBtn.addEventListener('keyup', flameUp);

    function loadLoop() {
      if (!S.burner) return ctx.feedback('warn', 'Light the burner and sterilise the loop first.');
      if (S.loop.flamedCount === 0) return ctx.feedback('err', 'The loop has not been sterilised yet — flame it first so you do not introduce contaminants.', 'Aseptic technique');
      if (ctx.act('load')) {
        if (S.loop.hot) { ctx.mistake('hot-loop', 'You dipped a <b>hot loop</b> into the culture: cells on the loop were killed and the culture may have spattered.'); S.loop.load = 0; ctx.save(); refresh(); return; }
        const late = ctx.stepIndex > 6;
        S.loop.load = 3.0e4;
        if (late) ctx.mistake('redip', 'You <b>re-dipped the loop into the original culture</b> after quadrant 1. Each quadrant should be streaked only from the previous one, otherwise the inoculum is never diluted.');
        ctx.save(); refresh();
      }
    }

    // Incubator
    const tempSel = h('select', { class: 'vl-select', onchange: (e) => { S.temp = +e.target.value; ctx.save(); } },
      [4, 25, 30, 37, 55].map((t) => h('option', { value: t, selected: S.temp === t || null }, `${t} °C`)));
    const timeSel = h('select', { class: 'vl-select', onchange: (e) => { S.hours = +e.target.value; ctx.save(); } },
      [18, 24, 48].map((t) => h('option', { value: t, selected: S.hours === t || null }, `${t} h`)));
    const orient = h('div', { class: 'vl-seg' },
      h('button', { class: S.inverted ? 'on' : '', onclick: (e) => setOrient(true, e) }, 'Agar up (inverted)'),
      h('button', { class: S.inverted ? '' : 'on', onclick: (e) => setOrient(false, e) }, 'Lid up'));
    function setOrient(v) { S.inverted = v; [...orient.children].forEach((b, i) => b.classList.toggle('on', (i === 0) === v)); ctx.save(); }
    const incLcd = h('div', { class: 'vl-lcd' }, '-- h  -- °C');
    const incBtn = h('button', { class: 'vl-btn primary', onclick: () => incubate() }, 'Start incubation');
    function incubate() {
      if (S.incubated) return ctx.feedback('info', 'Already incubated — examine the plate.');
      if (!ctx.isDone('flame5')) { ctx.act('incubate', { temp: S.temp }); return; }
      if (!ctx.act('incubate', { temp: S.temp })) return;
      if (!S.inverted) ctx.mistake('lid-up', 'The plate was incubated <b>lid-up</b>: condensation dripped onto the agar and smeared some colonies together.');
      let hr = 0;
      const tick = setInterval(() => { hr = Math.min(S.hours, hr + S.hours / 30); incLcd.textContent = `${hr.toFixed(0).padStart(2, '0')} h  ${S.temp.toFixed(1)} °C`; if (hr >= S.hours) { clearInterval(tick); grow(); } }, 50);
    }

    const zoomBox = h('div', { class: 'vl-col', style: { alignItems: 'center' } }, zoom, h('div', { class: 'vl-small vl-muted', id: 'zoomTxt' }, 'Magnified view (hover a colony)'));
    const morphBox = h('div', { class: 'vl-col' });
    side.append(
      h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Preparation & culture'), prepRow),
      h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Media'), mediaRow, h('div', { style: { marginTop: '.5rem' } }, labelRow)),
      h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Inoculating loop'), loopInfo,
        h('div', { class: 'vl-progressbar', style: { margin: '.5rem 0' } }, flameBar), h('div', { class: 'vl-row' }, flameBtn, coolBtn)),
      h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Incubator'), incLcd,
        h('div', { class: 'vl-ctrl' }, h('label', null, 'Orientation'), h('span'), orient),
        h('div', { class: 'vl-row', style: { marginTop: '.4rem' } }, h('div', { style: { flex: 1 } }, tempSel), h('div', { style: { flex: 1 } }, timeSel)),
        h('div', { style: { marginTop: '.5rem' } }, incBtn)),
      h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Colony observation (stereo view)'), zoomBox, morphBox));

    /* ---------- refresh status ---------- */
    function refresh() {
      sprayBtn.classList.toggle('used', S.disinfected);
      burnerBtn.querySelector('span').innerHTML = S.burner ? ICON.burner : ICON.burnerOff;
      burnerBtn.querySelector('small').textContent = S.burner ? 'blue flame' : 'off';
      for (const k in mediaBtns) mediaBtns[k].classList.toggle('sel', S.medium === k);
      const coolLeft = S.loop.hot ? Math.max(0, 7 - (Date.now() - S.loop.hotAt) / 1000) : 0;
      if (S.loop.hot && coolLeft <= 0) { S.loop.hot = false; ctx.save(); }
      loopInfo.textContent = `WIRE: ${S.loop.hot ? `HOT (${coolLeft.toFixed(0)} s to cool)` : 'cool'}\nLOAD: ${S.loop.load > 1 ? '≈' + fmtN(S.loop.load) + ' CFU' : 'sterile / empty'}`;
      loopInfo.style.whiteSpace = 'pre';
      renderMorph();
    }
    const coolTimer = setInterval(() => { if (S.loop.hot) refresh(); }, 500);

    /* ---------- streaking ---------- */
    let drawing = null;
    const toGrid = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * N, ((e.clientY - r.top) / r.height) * N]; };
    canvas.addEventListener('pointerdown', (e) => {
      if (S.incubated) { pickAt(e); return; }
      if (S.medium !== 'NA') { ctx.feedback('warn', 'Choose the correct plate first.'); return; }
      const st = ctx.step;
      if (!st || st.action !== 'streak') {
        if (ctx.stepIndex < 6) ctx.feedback('warn', 'Not yet — sterilise and load the loop before streaking.', 'Out of order');
        else if (st) ctx.feedback('warn', `Current step: <b>${st.title}</b>. Flame the loop between quadrants.`, 'Out of order');
        return;
      }
      if (S.loop.hot) { ctx.feedback('err', 'The loop is still hot — it would kill cells and melt a groove in the agar. Wait or cool it on the agar edge.'); return; }
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer from the 3D bench */ }
      const [x, y] = toGrid(e);
      drawing = { pts: [[x, y]], crossed: false, picked: 0, prevQ: { q2: 1, q3: 2, q4: 3 }[st.id] };
    });
    canvas.addEventListener('pointermove', (e) => {
      if (S.incubated) { hover(e); return; }
      if (!drawing) return;
      const [x, y] = toGrid(e);
      const [px, py] = drawing.pts[drawing.pts.length - 1];
      const d = Math.hypot(x - px, y - py);
      if (d < 0.7) return;
      const n = Math.ceil(d / 0.7);
      for (let i = 1; i <= n; i++) {
        const xx = px + ((x - px) * i) / n, yy = py + ((y - py) * i) / n;
        if ((xx - 50) ** 2 + (yy - 50) ** 2 > (R - 1) ** 2) continue;
        stepLoop(xx, yy, d / n);
        drawing.pts.push([xx, yy]);
      }
      draw();
    });
    const end = () => {
      if (!drawing) return;
      const pts = drawing.pts; const tally = [0, 0, 0, 0, 0];
      for (const [x, y] of pts) tally[quadrantOf(x, y)]++;
      const q = quadrantOf(...pts[pts.length - 1]);
      S.strokes.push({ pts: pts.filter((_, i) => i % 2 === 0).map(([x, y]) => [+x.toFixed(1), +y.toFixed(1)]), q });
      const crossedPrev = drawing.crossed;
      drawing = null;
      if (pts.length < 4) { draw(); return; }
      if (tally[1] > 2 && ctx.step?.id === 'q4') ctx.mistake('q4-q1', 'Your quadrant 4 streak touched <b>quadrant 1</b>, picking up heavy inoculum again and reducing isolation.');
      ctx.act('streak', { q, crossedPrev });
      ctx.save(); refresh(); draw();
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);

    function stepLoop(x, y, dist) {
      const gx = Math.floor(x), gy = Math.floor(y);
      const q = quadrantOf(x, y);
      if (q) S.quadLen[q] += dist;
      const prev = drawing.prevQ;
      if (prev && q === prev && S.inoc[gy * N + gx] > 0.02) {
        drawing.crossed = true;
        const cap = 0.2 * S.qtot[prev];
        if (drawing.picked < cap) { const p = Math.min(S.qtot[prev] * XFER * dist, cap - drawing.picked); drawing.picked += p; S.loop.load += p; }
      }
      const dep = S.loop.load * DEP * dist;
      S.loop.load -= dep;
      S.qtot[q] += dep;
      for (const [ox, oy, w] of KERNEL) {
        const ix = gx + ox, iy = gy + oy;
        if (ix < 0 || iy < 0 || ix >= N || iy >= N) continue;
        S.inoc[iy * N + ix] += dep * w;
      }
    }

    /* ---------- incubation → colonies ---------- */
    function grow() {
      const r = ctx.rng(S.seed);
      const cols = [];
      const conf = new Array(N * N).fill(0);
      const tf = S.temp;
      const tKey = tf <= 25 ? 25 : tf <= 30 ? 30 : 37;
      const timeF = S.hours === 18 ? 0.75 : S.hours === 24 ? 1 : 1.45;
      for (let k = 0; k < N * N; k++) {
        const n = S.inoc[k];
        if (n < 0.003) continue;
        if (n > CONF) { conf[k] = Math.min(1, n / (CONF * 6)); continue; }
        const c = r.poisson(n);
        for (let j = 0; j < c; j++) {
          const sp = r() < SPECIES.eco.frac ? 'eco' : 'mlu';
          const base = sp === 'eco' ? 1.1 : 0.5; // radius in mm at 24 h, optimum temperature
          const rad = Math.max(0.15, base * GROWTH[sp][tKey] * timeF * (0.8 + r() * 0.4));
          cols.push({ x: (k % N) + r(), y: Math.floor(k / N) + r(), sp, r: rad, q: quadrantOf((k % N) + 0.5, Math.floor(k / N) + 0.5) });
        }
      }
      if (!S.inverted) { // condensation: smear some colonies
        for (const c of cols) if (r() < 0.25) { c.smear = true; c.r *= 1.6; }
      }
      // isolation: gap to nearest neighbour edge (mm)
      for (const c of cols) {
        let best = 1e9;
        for (const o of cols) { if (o === c) continue; const d = Math.hypot(o.x - c.x, o.y - c.y) * MM - c.r - o.r; if (d < best) best = d; }
        const gx = Math.floor(c.x), gy = Math.floor(c.y);
        let nearConf = false;
        for (let oy = -3; oy <= 3; oy++) for (let ox = -3; ox <= 3; ox++) { const ix = gx + ox, iy = gy + oy; if (ix >= 0 && iy >= 0 && ix < N && iy < N && conf[iy * N + ix] > 0) nearConf = true; }
        c.gap = nearConf ? 0 : best;
        c.iso = !nearConf && best > 1.0 && !c.smear;
      }
      S.colonies = cols.slice(0, 3000).map((c) => ({ ...c, x: +c.x.toFixed(2), y: +c.y.toFixed(2), r: +c.r.toFixed(2), gap: +Math.min(99, c.gap).toFixed(2) }));
      S.confluent = conf.map((v) => +v.toFixed(2));
      S.incubated = true;
      const nIso = S.colonies.filter((c) => c.iso).length;
      ctx.record('Incubation complete', { temp: S.temp + ' °C', hours: S.hours, colonies: S.colonies.length, isolated: nIso });
      ctx.save(); draw(); refresh();
      if (S.temp < 20 || S.colonies.length === 0) ctx.observe('No visible growth.');
      else ctx.observe(`Growth visible: ${S.colonies.length} discrete colonies counted (${nIso} well isolated) plus confluent growth in ${conf.filter((v) => v > 0).length ? 'the heavily inoculated area' : 'no area'}.`);
    }

    function colonyAt(e) {
      const [x, y] = toGrid(e);
      let hit = null, bd = 1e9;
      for (const c of S.colonies || []) { const d = Math.hypot(c.x - x, c.y - y) * MM; if (d < Math.max(c.r + 0.6, 1.1) && d < bd) { bd = d; hit = c; } }
      return { hit, x, y };
    }
    function hover(e) {
      const { hit, x, y } = colonyAt(e);
      drawZoom(x, y, hit);
    }
    function pickAt(e) {
      const { hit, x, y } = colonyAt(e);
      const k = Math.floor(y) * N + Math.floor(x);
      if (!hit) {
        if (S.confluent && S.confluent[k] > 0) ctx.act('pick-colony', { isolated: false, confluent: true });
        return;
      }
      if (ctx.step?.id !== 'pick' && ctx.step?.id !== 'morph') { drawZoom(x, y, hit); return; }
      if (ctx.step?.id === 'pick') {
        if (ctx.act('pick-colony', { isolated: hit.iso, gap: hit.gap, confluent: false })) { S.picked = { ...hit }; ctx.record('Colony picked', { quadrant: hit.q, diameter_mm: (hit.r * 2).toFixed(1), isolated: hit.iso }); ctx.save(); draw(); renderMorph(); }
      }
      drawZoom(x, y, hit);
    }
    const MORPH = [
      { sp: 'mlu', t: 'Circular, entire margin, convex, smooth; bright yellow non-diffusible pigment; small (≈1–2 mm)' },
      { sp: 'eco', t: 'Circular, entire margin, low convex, smooth and moist; off-white / cream; ≈2–3 mm' },
      { sp: 'x1', t: 'Irregular, spreading, flat with a filamentous margin; dry and wrinkled' },
      { sp: 'x2', t: 'Punctiform, raised; red colonies with a surrounding pink precipitate' },
    ];
    function renderMorph() {
      morphBox.innerHTML = '';
      if (!S.picked) return;
      morphBox.append(h('div', { class: 'vl-small' }, h('b', null, `Picked colony — quadrant ${S.picked.q}, ${(S.picked.r * 2).toFixed(1)} mm`)));
      for (const m of MORPH) morphBox.append(h('button', { class: 'vl-btn sm', style: { whiteSpace: 'normal', textAlign: 'start', justifyContent: 'flex-start' }, onclick: () => { ctx.act('morphology', { species: m.sp }); } }, m.t));
    }

    /* ---------- drawing ---------- */
    const cx = canvas.getContext('2d');
    function draw() {
      const W = canvas.width, sc = W / N;
      cx.clearRect(0, 0, W, W);
      // plate rim & agar
      cx.save();
      cx.beginPath(); cx.arc(W / 2, W / 2, (R + 0.8) * sc, 0, Math.PI * 2); cx.fillStyle = 'rgba(210,225,235,.35)'; cx.fill();
      cx.lineWidth = 3; cx.strokeStyle = 'rgba(160,180,195,.9)'; cx.stroke();
      cx.beginPath(); cx.arc(W / 2, W / 2, R * sc, 0, Math.PI * 2);
      const agar = S.medium === 'MAC' ? '#e7a6b6' : S.medium === 'NA' ? '#efe0b0' : '#d9dde2';
      const g = cx.createRadialGradient(W / 2 - 60, W / 2 - 80, 20, W / 2, W / 2, R * sc);
      g.addColorStop(0, shade(agar, 12)); g.addColorStop(1, shade(agar, -8));
      cx.fillStyle = g; cx.fill();
      cx.clip();
      if (S.guides && !S.incubated) {
        cx.strokeStyle = 'rgba(60,60,60,.25)'; cx.setLineDash([6, 6]); cx.lineWidth = 1.5;
        cx.beginPath(); cx.moveTo(4 * sc, 36 * sc); cx.lineTo(96 * sc, 36 * sc); cx.moveTo(64 * sc, 36 * sc); cx.lineTo(64 * sc, 96 * sc);
        cx.moveTo(36 * sc, 36 * sc); cx.lineTo(36 * sc, 96 * sc); cx.moveTo(36 * sc, 64 * sc); cx.lineTo(64 * sc, 64 * sc); cx.stroke(); cx.setLineDash([]);
        cx.fillStyle = 'rgba(40,40,40,.45)'; cx.font = `700 ${4 * sc}px Plus Jakarta Sans, sans-serif`; cx.textAlign = 'center';
        cx.fillText('1', 50 * sc, 22 * sc); cx.fillText('2', 82 * sc, 66 * sc); cx.fillText('3', 50 * sc, 86 * sc); cx.fillText('4', 18 * sc, 66 * sc);
      }
      if (!S.incubated) {
        // streak tracks (faint groove) + wet inoculum sheen
        cx.strokeStyle = 'rgba(120,100,60,.35)'; cx.lineWidth = 2; cx.lineCap = 'round'; cx.lineJoin = 'round';
        for (const st of S.strokes) { cx.beginPath(); st.pts.forEach(([x, y], i) => i ? cx.lineTo(x * sc, y * sc) : cx.moveTo(x * sc, y * sc)); cx.stroke(); }
        if (drawing) { cx.strokeStyle = 'rgba(90,70,40,.6)'; cx.beginPath(); drawing.pts.forEach(([x, y], i) => i ? cx.lineTo(x * sc, y * sc) : cx.moveTo(x * sc, y * sc)); cx.stroke(); }
      } else {
        // confluent growth
        for (let k = 0; k < N * N; k++) {
          const v = S.confluent[k]; if (!v) continue;
          const x = k % N, y = Math.floor(k / N);
          cx.fillStyle = `rgba(226,204,150,${0.7 + v * 0.3})`;
          cx.beginPath(); cx.arc((x + 0.5) * sc, (y + 0.5) * sc, sc * 1.15, 0, Math.PI * 2); cx.fill();
        }
        for (const c of S.colonies) {
          const sp = SPECIES[c.sp], rr = (c.r / MM) * sc;
          cx.beginPath();
          if (c.smear) cx.ellipse(c.x * sc, c.y * sc, rr * 1.4, rr * 0.8, 0.6, 0, Math.PI * 2); else cx.arc(c.x * sc, c.y * sc, rr, 0, Math.PI * 2);
          cx.fillStyle = sp.fill; cx.fill(); cx.lineWidth = 1; cx.strokeStyle = sp.edge; cx.stroke();
          if (rr > 3) { cx.beginPath(); cx.arc(c.x * sc - rr * 0.3, c.y * sc - rr * 0.3, rr * 0.3, 0, Math.PI * 2); cx.fillStyle = 'rgba(255,255,255,.5)'; cx.fill(); }
        }
        if (S.picked) { cx.strokeStyle = '#6366f1'; cx.lineWidth = 3; cx.beginPath(); cx.arc(S.picked.x * sc, S.picked.y * sc, (S.picked.r / MM) * sc + 7, 0, Math.PI * 2); cx.stroke(); }
      }
      cx.restore();
      if (S.label === 'base') { cx.fillStyle = '#1f2937'; cx.font = `700 ${2.6 * sc}px Plus Jakarta Sans`; cx.textAlign = 'center'; cx.save(); cx.translate(W / 2, W / 2); cx.rotate(-0.5); cx.fillText('BSC · NA · mixed · ' + new Date().toLocaleDateString('en-GB'), 0, -R * sc + 3.5 * sc); cx.restore(); }
    }
    function drawZoom(x, y, hit) {
      const z = zoom.getContext('2d'), W = zoom.width, sc = W / 10; // 10 cells (~9 mm) field
      z.fillStyle = '#efe0b0'; z.fillRect(0, 0, W, W);
      for (let k = 0; k < N * N && S.confluent; k++) {
        const v = S.confluent[k]; if (!v) continue;
        const gx = k % N, gy = Math.floor(k / N); if (Math.abs(gx - x) > 7 || Math.abs(gy - y) > 7) continue;
        z.fillStyle = `rgba(236,214,150,${0.6 + v * 0.4})`; z.beginPath(); z.arc((gx + 0.5 - x + 5) * sc, (gy + 0.5 - y + 5) * sc, sc * 1.1, 0, Math.PI * 2); z.fill();
      }
      for (const c of S.colonies || []) {
        if (Math.abs(c.x - x) > 7 || Math.abs(c.y - y) > 7) continue;
        const px = (c.x - x + 5) * sc, py = (c.y - y + 5) * sc, rr = (c.r / MM) * sc;
        const gr = z.createRadialGradient(px - rr * 0.35, py - rr * 0.35, rr * 0.1, px, py, rr);
        const sp = SPECIES[c.sp];
        gr.addColorStop(0, '#fff'); gr.addColorStop(0.35, sp.fill); gr.addColorStop(1, sp.edge);
        z.fillStyle = gr; z.beginPath(); z.arc(px, py, rr, 0, Math.PI * 2); z.fill();
      }
      z.strokeStyle = 'rgba(0,0,0,.4)'; z.beginPath(); z.moveTo(10, W - 14); z.lineTo(10 + sc / MM * 2, W - 14); z.lineWidth = 3; z.stroke();
      z.fillStyle = '#111'; z.font = '700 11px Plus Jakarta Sans'; z.fillText('2 mm', 10, W - 20);
      const t = zoomBox.querySelector('#zoomTxt');
      if (t) t.textContent = hit ? `Colony Ø ${(hit.r * 2).toFixed(1)} mm · quadrant ${hit.q || '—'} · ${hit.iso ? 'isolated' : 'touching neighbours'}` : 'Magnified view (hover a colony)';
    }

    refresh(); draw();
    return { destroy() { clearInterval(coolTimer); }, update() { refresh(); draw(); } };
  },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const cols = S.colonies || [];
    const perQ = [1, 2, 3, 4].map((q) => cols.filter((c) => c.q === q));
    const confQ = [1, 2, 3, 4].map((q) => (S.confluent || []).filter((v, k) => v > 0 && quadrantOf((k % N) + 0.5, Math.floor(k / N) + 0.5) === q).length);
    const isoQ = perQ.map((a) => a.filter((c) => c.iso).length);
    const snap = h('canvas', { width: 420, height: 420, class: 'vl-canvas', style: { maxWidth: '420px', margin: '0 auto' } });
    renderPlate(snap, S);
    const table = h('table', { class: 'vl-table' },
      h('thead', null, h('tr', null, ['Quadrant', 'Discrete colonies', 'Isolated colonies', 'Confluent area (mm²)', 'Assessment'].map((t, i) => h('th', { class: i ? 'num' : '' }, t)))),
      h('tbody', null, [0, 1, 2, 3].map((i) => h('tr', null,
        h('td', null, `Q${i + 1}`), h('td', { class: 'num' }, perQ[i].length), h('td', { class: 'num' }, isoQ[i]),
        h('td', { class: 'num' }, Math.round(confQ[i] * MM * MM)),
        h('td', { class: 'num' }, confQ[i] > 20 ? 'confluent' : isoQ[i] >= 3 ? 'isolated colonies ✓' : perQ[i].length ? 'crowded' : 'no growth')))));
    const chartEl = h('div');
    const ecoN = cols.filter((c) => c.sp === 'eco').length, mluN = cols.length - ecoN;
    const iso = cols.filter((c) => c.iso).length;
    const verdict = iso >= 3 && isoQ[2] + isoQ[3] >= 2
      ? `<b>Isolation achieved.</b> ${iso} well-isolated colonies were obtained, mostly in quadrants 3–4, while quadrant 1 shows ${confQ[0] > 20 ? 'confluent growth' : 'dense growth'} — the expected dilution gradient.`
      : `<b>Isolation was limited.</b> Only ${iso} isolated colonies formed. Check whether the loop was flamed between quadrants and whether each streak started in the previous quadrant.`;
    el.append(
      h('div', { class: 'two' },
        h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Your plate after incubation'), h('div', { style: { margin: '.7rem 0' } }, snap),
          h('div', { class: 'vl-legend', style: { justifyContent: 'center' } }, h('span', null, h('i', { style: { background: SPECIES.eco.fill, border: '1px solid #aaa' } }), 'cream colonies (E. coli-like)'), h('span', null, h('i', { style: { background: SPECIES.mlu.fill } }), 'yellow colonies (M. luteus-like)'))),
        h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Colonies per quadrant'), chartEl,
          h('p', { class: 'vl-small vl-muted' }, 'Discrete colonies only — confluent areas cannot be counted. The fall in density from Q1 to Q4 reflects serial dilution by the loop.'))),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Colony counts'), h('div', { class: 'vl-table-wrap', style: { marginTop: '.6rem' } }, table),
        h('p', { class: 'vl-small', style: { marginTop: '.7rem' } }, `Incubation: ${S.inverted ? 'inverted' : 'lid-up'}, ${S.temp} °C, ${S.hours} h · cream : yellow colonies = ${ecoN} : ${mluN}`)),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Interpretation'),
        h('div', { class: 'vl-prose', style: { marginTop: '.5rem' }, html: `<p>${verdict}</p>
          <p>Two colony types are present: larger cream, moist colonies typical of <i>E. coli</i>, and smaller, slower-growing bright-yellow colonies typical of <i>M. luteus</i>
          (pigment is carotenoid and stays in the colony). Colony morphology is <b>presumptive</b>: confirm with a Gram stain (Gram-negative rods vs Gram-positive cocci in tetrads) before subculturing.</p>
          <p>${S.picked ? `You picked a colony in quadrant ${S.picked.q} (Ø ${(S.picked.r * 2).toFixed(1)} mm). To obtain a pure culture, restreak it on a fresh plate and confirm that only one colony type grows.` : ''}</p>` })),
    );
    charts.barChart(chartEl, { categories: ['Q1', 'Q2', 'Q3', 'Q4'], series: [
      { name: 'All discrete colonies', values: perQ.map((a) => a.length), color: '#E28C99' },
      { name: 'Isolated colonies', values: isoQ, color: '#10b981' }], y: { label: 'Colonies' }, height: 260 });
    return {
      csv: () => ({ filename: 'lab01-streak-plate-colonies.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 01'],
        ['colony_id', 'x_mm', 'y_mm', 'quadrant', 'diameter_mm', 'morphotype', 'isolated', 'gap_to_neighbour_mm'],
        ...cols.map((c, i) => [i + 1, (c.x * MM).toFixed(1), (c.y * MM).toFixed(1), c.q, (c.r * 2).toFixed(2), c.sp === 'eco' ? 'cream (E. coli-like)' : 'yellow (M. luteus-like)', c.iso ? 'yes' : 'no', c.gap]),
      ] }),
    };
  },

  troubleshoot: [
    { id: 'conf', title: 'Confluent growth in all four quadrants',
      scenario: 'A classmate’s plate shows confluent growth in every quadrant, with no isolated colonies anywhere.',
      render: (el, ctx) => { const c = ctx.h('canvas', { width: 260, height: 260, class: 'vl-canvas', style: { maxWidth: '220px' } }); el.append(c); fakePlate(c, [1, 1, 1, 1]); },
      options: ['The incubation temperature was too low', 'The loop was not flamed between quadrants (or was re-dipped in the culture)', 'The plate was labelled on the lid', 'Too little inoculum was taken'],
      answer: 1, explain: 'Without sterilising the loop between quadrants, each quadrant receives the full remaining load instead of a small fraction picked up from the previous streak, so there is no dilution.',
      fix: 'Flame the loop to red heat and cool it before every new quadrant, and drag only from the end of the previous quadrant.' },
    { id: 'q1only', title: 'Growth only in quadrant 1',
      scenario: 'Quadrant 1 has heavy growth but quadrants 2–4 are completely empty.',
      render: (el, ctx) => { const c = ctx.h('canvas', { width: 260, height: 260, class: 'vl-canvas', style: { maxWidth: '220px' } }); el.append(c); fakePlate(c, [1, 0, 0, 0]); },
      options: ['The streaks for quadrants 2–4 never passed through the previous quadrant, or the loop was still hot', 'The medium was selective', 'The plate was incubated too long', 'The organisms were mislabelled'],
      answer: 0, explain: 'A sterile loop only carries cells forward if it is dragged through the previous streak; a hot loop kills the cells it touches.',
      fix: 'Let the loop cool, then start each new quadrant with 2–3 passes through the end of the previous one.' },
    { id: 'lid', title: 'Smeared, watery colonies',
      scenario: 'Colonies in several quadrants have run together in streaks that follow droplet trails.',
      options: ['The plate was incubated lid-up, so condensation dripped onto the agar', 'The loop was flamed too long', 'The agar was too dry', 'The bench was disinfected with ethanol'],
      answer: 0, explain: 'Warm agar releases water vapour that condenses on the cooler lid; with the lid up, droplets fall onto the surface and spread cells.',
      fix: 'Always incubate plates inverted (agar side up).' },
  ],

  quiz: [
    { type: 'mcq', q: 'Why is the inoculating loop flamed <b>between</b> quadrants?',
      options: ['To keep the agar warm', 'To kill the cells remaining on the loop so that each quadrant receives only cells dragged from the previous one', 'To sterilise the agar surface', 'To help the bacteria attach to the agar'],
      answer: 1, explain: 'Flaming resets the loop load to zero; the next quadrant receives only the few cells picked up from the end of the previous streak, producing serial dilution.' },
    { type: 'mcq', q: 'An isolated colony is valuable mainly because it…',
      options: ['grows faster than confluent growth', 'is most likely derived from a single colony-forming unit and therefore represents a pure culture', 'contains more pigment', 'is always Gram-positive'],
      answer: 1, explain: 'A well-separated colony most likely arose from one CFU, so subculturing it yields a pure culture.' },
    { type: 'mcq', q: 'Why would MacConkey agar be a poor choice for isolating both organisms in an <i>E. coli</i> + <i>M. luteus</i> mixture?',
      options: ['It does not solidify', 'Its bile salts and crystal violet inhibit most Gram-positive bacteria, so <i>M. luteus</i> would not grow', 'It only supports fungi', 'It turns all colonies yellow'],
      answer: 1, explain: 'MacConkey is selective for Gram-negative enteric bacteria; Gram-positive <i>M. luteus</i> is suppressed.' },
    { type: 'data', q: 'Counts after incubation: Q1 confluent, Q2 ≈ 180 colonies, Q3 ≈ 25, Q4 = 6 well-separated colonies. What do these data show?',
      options: ['The loop was never flamed', 'A successful dilution gradient, with isolated colonies in Q4', 'Contamination of the medium', 'The incubation temperature was too high'],
      answer: 1, explain: 'A steep decrease in density from Q1 to Q4 with isolated colonies at the end is the intended outcome.' },
    { type: 'troubleshoot', q: 'A plate has colonies scattered randomly <b>away from all streak lines</b>, including a fuzzy fungal colony. The most likely cause is…',
      options: ['Airborne contamination (lid left open, non-aseptic handling or unsterile plate)', 'Too much inoculum in Q1', 'Incubating inverted', 'Flaming the loop too briefly between Q3 and Q4'],
      answer: 0, explain: 'Growth outside the streak pattern did not come from the loop; it indicates environmental contamination.' },
    { type: 'interpret', q: 'After 24 h at 37 °C the yellow colonies are much smaller than the cream colonies. The best explanation is…',
      options: ['The yellow organism is dead', '<i>M. luteus</i> grows more slowly than <i>E. coli</i>, so its colonies are smaller at the same time point', 'Yellow pigment shrinks colonies', 'The yellow colonies are contaminants'],
      answer: 1, explain: 'Colony size depends on growth rate; <i>M. luteus</i> typically needs 48 h to produce colonies comparable in size.' },
    { type: 'mcq', q: 'Where should a Petri plate be labelled?',
      options: ['Across the centre of the lid', 'Around the edge of the base (agar-containing half)', 'On the agar surface', 'It does not matter'],
      answer: 1, explain: 'Lids can be swapped; small writing around the edge of the base keeps the view of colonies clear.' },
    { type: 'troubleshoot', q: 'Immediately after flaming, a student pushes the loop into the culture and hears a sizzle. What is the consequence?',
      options: ['No consequence', 'The cells on the loop are killed and culture may spatter as an aerosol', 'The culture becomes more concentrated', 'The loop is now coated with agar'],
      answer: 1, explain: 'A hot loop kills the bacteria and can create infectious aerosols; always allow it to cool.' },
  ],
};

/* -------- helpers -------- */
function fmtN(n) { if (n >= 1e4) return (n / 1e4).toFixed(1) + '×10⁴'; if (n >= 1e3) return (n / 1e3).toFixed(1) + '×10³'; return Math.round(n).toString(); }
function shade(hex, p) { const n = parseInt(hex.slice(1), 16); const f = (c) => Math.max(0, Math.min(255, c + p)); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; }
function renderPlate(cv, S) {
  const c = cv.getContext('2d'), W = cv.width, sc = W / N;
  c.clearRect(0, 0, W, W);
  c.beginPath(); c.arc(W / 2, W / 2, R * sc, 0, Math.PI * 2); c.fillStyle = '#efe0b0'; c.fill(); c.strokeStyle = '#a3b4c2'; c.lineWidth = 3; c.stroke();
  c.save(); c.clip();
  (S.confluent || []).forEach((v, k) => { if (!v) return; c.fillStyle = `rgba(226,204,150,${0.7 + v * 0.3})`; c.beginPath(); c.arc(((k % N) + 0.5) * sc, (Math.floor(k / N) + 0.5) * sc, sc * 1.05, 0, Math.PI * 2); c.fill(); });
  for (const col of S.colonies || []) { const sp = SPECIES[col.sp]; c.beginPath(); c.arc(col.x * sc, col.y * sc, Math.max(1, (col.r / MM) * sc), 0, Math.PI * 2); c.fillStyle = sp.fill; c.fill(); c.strokeStyle = sp.edge; c.lineWidth = 0.8; c.stroke(); }
  c.restore();
}
function fakePlate(cv, pattern) {
  const c = cv.getContext('2d'), W = cv.width, r = W / 2 - 6;
  c.beginPath(); c.arc(W / 2, W / 2, r, 0, Math.PI * 2); c.fillStyle = '#efe0b0'; c.fill(); c.strokeStyle = '#a3b4c2'; c.lineWidth = 3; c.stroke();
  c.save(); c.clip();
  const boxes = [[W * 0.1, W * 0.05, W * 0.8, W * 0.3], [W * 0.65, W * 0.38, W * 0.3, W * 0.55], [W * 0.3, W * 0.68, W * 0.4, W * 0.3], [W * 0.05, W * 0.38, W * 0.3, W * 0.55]];
  pattern.forEach((p, i) => { if (!p) return; const [x, y, w, hh] = boxes[i]; c.fillStyle = 'rgba(236,214,150,.95)'; for (let k = 0; k < 9; k++) { c.beginPath(); c.ellipse(x + w / 2 + Math.sin(k) * w * 0.3, y + (hh * k) / 9 + 8, w * 0.42, 9, 0, 0, Math.PI * 2); c.fill(); } });
  c.restore();
}

// =====================================================================
//  3D bench (BioLab-style). Every 3D action drives the same validated
//  controls as the instrument panel; the agar surface shows — and is
//  streaked through — the plate simulation canvas itself.
// =====================================================================
export const bench3d = {
  views: {
    bench: { label: 'Bench', pos: [0, 0.5, 0.82], target: [0.02, 0.05, -0.08] },
    plate: { label: 'Plate', pos: [0.1, 0.2, 0.2], target: [0.1, 0.0, 0.075] },
    incubator: { label: 'Incubator', pos: [0.55, 0.42, 0.55], target: [0.6, 0.12, -0.15] },
  },
  shelf: [['Nutrient agar', '#9a6700'], ['MacConkey agar', '#bf3989'], ['Ethanol 70%', '#cf222e'], ['Peptone', '#57606a'], ['Yeast extract', '#9a6700']],
  targets: { disinfect: 'spray', burner: 'burner', medium: 'plateNA', label: 'marker', flame1: 'loop', load: 'culture', q1: 'plate', flame2: 'loop', q2: 'plate', flame3: 'loop', q3: 'plate', flame4: 'loop', q4: 'plate', flame5: 'loop', incubate: 'incubator', pick: 'plate' },
  async build(B, ctx) {
    const M = await import('../models3d.js');
    const { THREE } = await import('../bench3d.js');
    const S = () => ctx.state;
    const plateCanvas = B.panel.querySelector('canvas.vl-canvas');
    const at = (scr) => scr;
    // spray bottle
    const spray = new THREE.Group();
    spray.add(M.at(M.lathe([[0.001, 0], [0.03, 0], [0.03, 0.14], [0.012, 0.16], [0.012, 0.17]], 28, new THREE.MeshPhysicalMaterial({ color: 0xdff0ff, transparent: true, opacity: 0.6, roughness: 0.1 })), 0, 0, 0));
    spray.add(M.at(M.rbox(0.03, 0.035, 0.05, 0.006, M.std(0xffffff)), 0, 0.19, 0.008));
    const sl = M.mesh(new THREE.PlaneGeometry(0.04, 0.05), new THREE.MeshStandardMaterial({ map: M.labelTexture({ title: '70% Ethanol', sub: 'Surface disinfectant', color: '#cf222e', w: 300, h: 380 }) }), 0, 0.07, 0.0305); spray.add(sl);
    B.add('spray', M.shadows(spray), { x: -0.5, z: -0.14, label: '70% ethanol spray — tap to disinfect the bench', tap: () => B.press('70% ethanol') });
    // burner
    const burner = M.bunsen();
    B.add('burner', burner, { x: -0.2, z: -0.16, label: 'Bunsen burner — tap to light', tap: () => B.press('Bunsen burner'),
      drop: (from) => { if (from === 'loop') { flameLoop(); } return false; }, accept: (f) => f === 'loop' });
    // culture tube in a rack
    const rack = M.tray(0.1, 0.05, 0xdfe3e5); B.add('rack', rack, { x: 0.02, z: -0.2, hit: false });
    const tube = M.testTube({ liquid: 0xe8d9a8, level: 0.45 });
    const cap = M.mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.014, 18), M.std(0xf59e0b), 0, 0.158, 0); tube.add(cap);
    B.add('culture', tube, { x: 0.0, z: -0.2, label: 'Mixed broth culture (E. coli + M. luteus) — drag the loop here to load', tap: () => B.press('Mixed culture'),
      drop: (from) => { if (from === 'loop') B.press('Mixed culture'); return false; }, accept: (f) => f === 'loop' });
    // plates (choices)
    const mk = (agar) => M.petriDish({ agar });
    const plates = { NA: mk(0xefe0b0), MAC: mk(0xe7a6b6) };
    B.add('plateNA', plates.NA, { x: 0.3, z: 0.16, label: 'Nutrient agar plate', tap: () => B.press('Nutrient agar') });
    B.add('plateMAC', plates.MAC, { x: 0.42, z: 0.2, label: 'MacConkey agar plate', tap: () => B.press('MacConkey agar') });
    const broth = M.testTube({ liquid: 0xfef3c7, level: 0.55 }); broth.rotation.z = 0;
    B.add('broth', broth, { x: 0.5, z: 0.08, label: 'Nutrient broth tube', tap: () => B.press('Nutrient broth') });
    // the working plate (agar surface = live simulation canvas)
    const work = M.petriDish({ agar: 0xefe0b0, lid: false });
    const tex = new THREE.CanvasTexture(plateCanvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const k = (2 * (R + 0.8)) / N; tex.repeat.set(k, k); tex.offset.set((1 - k) / 2, (1 - k) / 2);
    const face = M.mesh(new THREE.CircleGeometry(0.0432, 64), new THREE.MeshBasicMaterial({ map: tex, color: 0xf2f2f2 }), 0, 0.0074, 0); face.rotation.x = -Math.PI / 2; work.add(face);
    work.userData.agar.visible = false;
    const lidWork = M.petriDish({ agar: 0xffffff }).userData.lid; // a loose lid placed beside the plate
    lidWork.visible = true;
    B.add('plate', work, { x: 0.1, z: 0.08, label: 'Your plate — drag across the agar with the loop to streak', minSize: 0.09,
      surface: { mesh: face, canvas: plateCanvas, hover: true, map: (uv) => [(1 - k) / 2 + uv.x * k, 1 - ((1 - k) / 2 + uv.y * k)],
        active: () => !!S().medium,
        onPoint: (p, type) => { if (S().incubated) return; const L = B.get('loop'); if (type === 'pointerdown') { B.scene.attach(L); } if (type !== 'pointerup') { L.position.set(p.x - 0.062 * Math.cos(L.rotation.y), p.y + 0.004, p.z + 0.062 * Math.sin(L.rotation.y)); } } },
      drop: (from, scr) => {
        if (from === 'loop') { if (S().loop.hot) B.press('Cool on agar edge'); else B.ctx.feedback('info', 'To streak, drag across the agar surface of the plate.'); return false; }
        if (from === 'marker') { markerMenu(scr); return false; }
        return false;
      }, accept: (f) => f === 'loop' || f === 'marker' });
    const lidG = new THREE.Group(); lidG.add(lidWork); lidWork.position.set(0, -0.0125, 0); lidWork.rotation.x = Math.PI; lidWork.position.y = 0.0135;
    B.add('lid', lidG, { x: 0.22, z: 0.0, label: 'Plate lid', hit: false });
    // loop on a holder
    const loop = M.inoculatingLoop();
    B.add('loop', loop, { x: -0.06, y: 0.006, z: 0.18, rotY: 0.5, label: 'Inoculating loop — drag into the flame, the culture or the plate edge', drag: true, liftY: 0.12, minSize: 0.04,
      tap: (pt, scr) => B.menu('Inoculating loop', [
        { label: '🔥 Flame to red heat', fn: flameLoop },
        { label: 'Cool on a sterile agar edge', fn: () => B.press('Cool on agar edge') },
        { label: 'Load from the mixed culture', fn: () => B.press('Mixed culture') }], scr) });
    // marker
    const marker = new THREE.Group(); const mb = M.mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.13, 14), M.std(0x111827), 0, 0, 0); mb.rotation.z = Math.PI / 2; marker.add(mb);
    B.add('marker', marker, { x: -0.02, y: 0.006, z: 0.3, rotY: -0.3, label: 'Marker pen — tap or drag onto the plate to label it', drag: true, liftY: 0.08, tap: (pt, scr) => markerMenu(scr) });
    function markerMenu(scr) { B.menu('Label the plate', [{ label: 'Write on the <b>base</b> edge', fn: () => B.press('Write on base edge') }, { label: 'Write on the lid', fn: () => B.press('Write on lid') }], scr); }
    // incubator
    const inc = M.incubator('INCUBATOR');
    B.add('incubator', inc, { x: 0.68, z: -0.2, rotY: -0.35, label: 'Incubator — tap to set conditions and incubate', tap: (pt, scr) => incMenu(scr),
      drop: () => false });
    function incMenu(scr) {
      const sel = B.panel.querySelectorAll('select');
      B.menu('Incubator', [
        { label: `Orientation: ${S().inverted ? '<b>agar up (inverted)</b>' : '<b>lid up</b>'} — toggle`, keep: true, fn: () => { B.press(S().inverted ? 'Lid up' : 'Agar up'); incMenu(scr); } },
        { label: `Temperature: <b>${S().temp} °C</b> — change`, keep: true, fn: () => { const o = [4, 25, 30, 37, 55]; const i = (o.indexOf(S().temp) + 1) % o.length; B.setField(sel[0], o[i]); incMenu(scr); } },
        { label: `Time: <b>${S().hours} h</b> — change`, keep: true, fn: () => { const o = [18, 24, 48]; const i = (o.indexOf(S().hours) + 1) % o.length; B.setField(sel[1], o[i]); incMenu(scr); } },
        { label: '▶ Start incubation', fn: () => B.press('Start incubation') }], scr);
    }
    function flameLoop() {
      if (!S().burner) return B.ctx.feedback('warn', 'Light the Bunsen burner first.');
      const L = B.get('loop'), bp = B.get('burner').getWorldPosition(new THREE.Vector3());
      B.scene.attach(L);
      B.tween(L.position, { x: bp.x - 0.06, y: 0.135, z: bp.z }, 300);
      B.holdPress('Flame loop', 1700);
      L.userData.heat.emissiveIntensity = 0;
      B.animate(1650, (kk) => { L.userData.heat.emissiveIntensity = kk * 2.2; }).then(() => B.goHome('loop'));
    }
    let tick = 0;
    B.onFrame((dt, t) => {
      const st = S();
      tick += dt; if (tick > 0.12) { tick = 0; tex.needsUpdate = true; }
      const fl = B.get('burner').userData.flame; fl.visible = !!st.burner; B.get('burner').userData.light.intensity = st.burner ? 0.6 : 0;
      if (st.burner) fl.scale.set(1 + Math.sin(t * 31) * 0.05, 1 + Math.sin(t * 23) * 0.08, 1);
      const heat = B.get('loop').userData.heat;
      if (st.loop?.hot && heat.emissiveIntensity < 0.05) heat.emissiveIntensity = 0.9;
      if (!st.loop?.hot && !B.tweens.size) heat.emissiveIntensity = Math.max(0, heat.emissiveIntensity - dt * 0.8);
    });
    B.ready = true; B.refresh();
  },
  update(B, S, ctx) {
    if (!B.ready) return;
    const sel = S.medium;
    B.get('plate').visible = !!sel && sel !== 'NB';
    B.get('lid').visible = !!sel && sel !== 'NB' && !S.incubated;
    B.get('plateNA').visible = sel !== 'NA';
    B.get('plateMAC').visible = sel !== 'MAC';
    const sp = B.get('spray'); sp.rotation.z = S.disinfected ? 0.0 : 0;
    B.tag('loop', S.loop?.hot ? 'HOT' : S.loop?.load > 1 ? 'loaded' : '', { cls: S.loop?.hot ? 'warn' : 'ok' });
    B.tag('plate', S.label ? `labelled (${S.label})` : '', { cls: S.label === 'base' ? 'ok' : 'warn' });
    const inc = B.get('incubator').userData;
    inc.display.update(S.incubated ? `${S.hours} h DONE` : `${S.temp.toFixed(1)} °C`);
    // plate goes into the incubator while incubating, then comes back for inspection
    const phase = S.incubated ? 'out' : ctx.isDone('incubate') ? 'in' : 'bench';
    if (phase !== B._incPhase) {
      const prev = B._incPhase; B._incPhase = phase;
      if (phase === 'in') {
        B.tween(inc.door.rotation, { y: -1.6 }, 350).then(() => B.place('plate', { parent: inc.shelf, x: 0, y: 0, z: 0, rotY: 0, dur: 650 })).then(() => B.tween(inc.door.rotation, { y: 0 }, 350));
      } else if (phase === 'out' && prev) {
        B.tween(inc.door.rotation, { y: -1.6 }, 300).then(() => B.place('plate', { parent: B.scene, x: 0.1, y: 0, z: 0.08, rotY: 0, dur: 650 })).then(() => B.tween(inc.door.rotation, { y: 0 }, 300));
      } else if (phase === 'in' || (phase === 'out' && !prev)) { /* restored session: leave the plate on the bench */ }
    }
  },
};
