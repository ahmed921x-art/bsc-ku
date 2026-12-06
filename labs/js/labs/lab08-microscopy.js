// =====================================================================
//  LAB 08 — Animal cell microscopy (buccal epithelium + blood smears)
//  Optics model (educational simulation):
//   • Field of view diameter = field number / objective magnification
//     (FN 18 mm; eyepiece 10×) → 4.5 mm, 1.8 mm, 450 µm, 180 µm.
//   • Depth of field shrinks with magnification (≈ 50, 8, 1, 0.5 µm);
//     defocus blur = |Δz| / DOF.
//   • Lateral resolution d = 0.61 λ / NA (Rayleigh); NA 0.10, 0.25, 0.65,
//     1.25 (oil). The 100× objective without oil behaves as NA ≈ 0.9 with
//     extra glare and dimming.
//   • Iris diaphragm: opening increases brightness but lowers contrast.
//   • Specimen sizes: buccal squamous cells ≈ 50–70 µm with ≈ 8 µm nuclei;
//     human erythrocytes ≈ 7.5 µm, anucleate; frog erythrocytes ≈ 22 × 15 µm,
//     oval and nucleated.
// =====================================================================

const FN = 18000; // µm
const OBJ = { 4: { NA: 0.10, dof: 50 }, 10: { NA: 0.25, dof: 8 }, 40: { NA: 0.65, dof: 1.2 }, 100: { NA: 1.25, dof: 0.6 } };
const Z0 = 1500;
const VIEW = 360;
const fov = (m) => FN / m;
export const resolution = (NA, lambda = 550) => (0.61 * lambda) / NA;

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

function makeCheek(seed) {
  const r = rng(seed); const cells = [];
  for (let i = 0; i < 90; i++) {
    const cx = 1250 + gauss(r) * 380, cy = 1250 + gauss(r) * 300;
    const rad = 25 + r() * 10, n = 7 + Math.floor(r() * 3), rot = r() * 6.28;
    const pts = Array.from({ length: n }, (_, k) => { const a = rot + (k / n) * 6.283; const rr = rad * (0.82 + r() * 0.3); return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; });
    cells.push({ cx, cy, rad, pts, nx: cx + (r() - 0.5) * rad * 0.5, ny: cy + (r() - 0.5) * rad * 0.5, nr: 3.6 + r() * 1.2, fold: r() < 0.4 ? [r() * 6.28, rad * 0.7] : null,
      bact: Array.from({ length: Math.floor(r() * 8) }, () => [cx + (r() - 0.5) * rad * 1.4, cy + (r() - 0.5) * rad * 1.4]) });
  }
  return cells;
}
function makeBlood(seed, frog) {
  const r = rng(seed); const cells = [];
  const n = frog ? 700 : 4000, span = frog ? 900 : 700;
  for (let i = 0; i < n; i++) cells.push({ x: 1250 + (r() - 0.5) * span * 2, y: 1250 + (r() - 0.5) * span * 2, a: r() * 3.14, wbc: r() < (frog ? 0.01 : 0.0025), s: 0.9 + r() * 0.2 });
  return cells;
}

export default {
  intro: {
    objective: 'Prepare a stained wet mount of human cheek (buccal) cells and examine it with a compound light microscope from low power to oil immersion, estimate cell size from the field of view, and compare nucleated and anucleate red blood cells.',
    objectives: [
      'Prepare a wet mount correctly: sampling, staining with methylene blue and lowering the coverslip without bubbles.',
      'Use the microscope safely: start at 4×, coarse focus only at low power, fine focus at high power, oil only with the 100× objective.',
      'Adjust the iris diaphragm to balance brightness and contrast.',
      'Calculate field of view and estimate cell size; calculate total magnification and resolution limit.',
      'Identify nucleus, cytoplasm and plasma membrane, and distinguish mammalian from amphibian erythrocytes.',
    ],
    background: `
      <p>The lining of the mouth is a <b>non-keratinised stratified squamous epithelium</b>. Its surface cells are flat, polygonal and about 50–70 µm across,
      each with a single small central <b>nucleus</b>. They are shed constantly, so a gentle scrape provides intact animal cells without harming the donor.</p>
      <p>Unstained cells are almost transparent. <b>Methylene blue</b> is a basic (cationic) dye that binds to negatively charged nucleic acids, so nuclei stain dark blue
      and the cytoplasm pale blue.</p>
      <p>In a compound microscope total magnification = objective × eyepiece. The <b>field of view</b> shrinks as magnification increases
      (FOV ≈ field number ÷ objective magnification), and so does the <b>depth of field</b>. The finest detail that can be resolved is
      <span class="vl-code">d = 0.61 λ / NA</span> (Rayleigh criterion): a high numerical aperture (NA) — achieved at 100× by filling the gap between lens and coverslip
      with <b>immersion oil</b> of the same refractive index as glass — gives the best resolution (≈ 0.2–0.3 µm).</p>
      <p>Mature <b>mammalian erythrocytes</b> lose their nucleus and are small biconcave discs (≈ 7.5 µm); <b>amphibian erythrocytes</b> are larger, oval and nucleated.</p>`,
    concepts: [
      ['Total magnification', 'Objective magnification × eyepiece magnification (e.g. 40 × 10 = 400×).'],
      ['Field of view (FOV)', 'Diameter of the visible circle; FOV = field number / objective magnification.'],
      ['Resolution', 'Smallest distance at which two points are seen as separate; d = 0.61 λ / NA.'],
      ['Parfocal objectives', 'Remain nearly in focus when switching objectives, so only fine focus is needed at higher power.'],
      ['Iris diaphragm', 'Controls the cone of light: closing it raises contrast and depth of field but lowers brightness and resolution.'],
    ],
    equipment: ['Compound light microscope (eyepiece 10×, FN 18; objectives 4×/0.10, 10×/0.25, 40×/0.65, 100×/1.25 oil)', 'Glass slides and coverslips', 'Sterile cotton swabs', 'Methylene blue (0.5 %)', 'Immersion oil and lens tissue', 'Prepared blood smears (human and frog)'],
    safety: ['Use your own cheek cells only and a fresh sterile swab; discard swabs and slides into disinfectant.', 'Methylene blue stains skin and clothing — wear gloves.', 'Never use coarse focus with the 40× or 100× objective: the lens can crash into the slide.'],
    simNote: 'The microscope image is rendered from a geometric model of the specimen with simulated optics (field of view, defocus blur, diaphragm contrast, oil immersion). It is a realistic simulation, not a photograph.',
  },
  references: [
    { cite: 'Murphy DB, Davidson MW (2012). Fundamentals of Light Microscopy and Electronic Imaging, 2nd ed. Wiley-Blackwell — Ch. 4–6 (objectives, NA, resolution, immersion).' },
    { cite: 'Cooper GM (2000). The Cell: A Molecular Approach, 2nd ed. Sinauer — “Tools of cell biology: light microscopy”. NCBI Bookshelf.', url: 'https://www.ncbi.nlm.nih.gov/books/NBK9839/' },
    { cite: 'Clark MA, Douglas M, Choi J (2018). Biology 2e. OpenStax — Ch. 4.1 Studying cells (microscopy).', url: 'https://openstax.org/details/books/biology-2e' },
    { cite: 'Betts JG, et al. (2022). Anatomy and Physiology 2e. OpenStax — Ch. 4.2 Epithelial tissue; Ch. 18.3 Erythrocytes.', url: 'https://openstax.org/details/books/anatomy-and-physiology-2e' },
  ],

  initialState() {
    return { seed: Math.floor(Math.random() * 1e9), sample: null, smeared: false, stain: null, bubbles: false, placed: false, slide: 'cheek', mag: 4, z: 900, x: 1250, y: 1250,
      light: 0.7, iris: 0.8, oil: false, coarseHigh: false, frogSlide: Math.random() < 0.5 ? 'A' : 'B', measures: null, res: null, blood: null };
  },

  steps: [
    { id: 'sample', target3d: 'swab', title: 'Collect cheek cells', action: 'sample',
      text: 'Collect squamous epithelial cells from the inside of your cheek.',
      validate: (p) => p.how === 'cheek' ? null : 'Swabbing teeth or gums collects mainly bacterial plaque and debris, not intact epithelial cells.',
      success: 'Inside of cheek gently scraped with a sterile swab.' },
    { id: 'smear', target3d: 'slide', title: 'Make a smear', action: 'smear',
      text: 'Roll the swab over the centre of a clean slide to leave a thin film.', validate: () => null, success: 'Thin smear in the centre of the slide.' },
    { id: 'stain', target3d: 'mb', title: 'Stain the cells', action: 'stain',
      text: 'Add one drop of the most appropriate stain for seeing animal-cell nuclei.',
      validate: (p) => p.stain === 'mb' ? null : p.stain === 'water' ? 'Without stain, cheek cells are almost transparent and nuclei are hard to see. Use a stain.' : { warn: 'Iodine stains starch (absent from animal cells) and gives only weak yellow-brown colour here. Methylene blue binds nucleic acids and shows nuclei clearly.' },
      onDone: (p, s) => { s.stain = p.stain; }, success: (s) => s.stain === 'mb' ? 'Methylene blue added (1 min).' : 'Iodine added.' },
    { id: 'cover', target3d: 'coverslips', title: 'Add the coverslip', action: 'cover',
      text: 'Place the coverslip over the drop.',
      validate: (p) => p.how === 'angle' ? null : { warn: 'Dropping the coverslip flat traps air bubbles. They appear as thick-edged black circles in the field.' },
      onDone: (p, s) => { s.bubbles = p.how !== 'angle'; }, success: (s) => s.bubbles ? 'Coverslip on — with some air bubbles.' : 'Coverslip lowered at 45° with a needle: no bubbles. Excess stain blotted.' },
    { id: 'place', target3d: 'slide', title: 'Place the slide on the stage', action: 'place',
      text: 'Secure the slide with the stage clips. Which objective should be in position?',
      validate: (p) => p.mag === 4 ? null : 'Always start with the <b>lowest-power (4×) objective</b>: it has the widest field (easiest to find the specimen) and the largest working distance (no risk of hitting the slide).',
      onDone: (p, s) => { s.placed = true; }, success: 'Slide clipped, 4× objective in place.' },
    { id: 'focus4', target3d: 'coarse', title: 'Focus at low power', action: 'focus',
      text: 'Use the <b>coarse focus</b> knob to bring the cells into focus at 4×, then confirm.',
      validate: (p) => p.mag !== 4 ? 'Focus at 4× first.' : Math.abs(p.dz) > OBJ[4].dof * 0.6 ? 'The image is still blurred — keep adjusting the coarse focus.' : null,
      success: 'Sharp at 40× total magnification — cells appear as tiny blue specks.' },
    { id: 'focus10', target3d: 'turret', title: 'Centre a cell and focus at 10×', action: 'focus',
      text: 'Move the slide so a group of cells is <b>in the centre</b>, switch to 10× and sharpen the image with the <b>fine focus</b>.',
      hint: 'The image is inverted: moving the slide left moves the image right.',
      validate: (p) => {
        if (p.mag !== 10) return 'Switch to the 10× objective for this step.';
        if (!p.centred) return 'No cell is near the centre of the field — when you switch to higher power you would lose it. Centre a cell first.';
        return Math.abs(p.dz) > OBJ[10].dof * 0.6 ? 'Not quite sharp — use the fine focus.' : null;
      },
      success: '100× total magnification: individual cells and nuclei visible.' },
    { id: 'focus40', target3d: 'fine', title: 'Focus at high power (fine focus only)', action: 'focus',
      text: 'Switch to 40× and bring the image into sharp focus <b>using only the fine focus</b>.',
      validate: (p, s) => {
        if (p.mag !== 40) return 'Switch to the 40× objective.';
        if (s.coarseHigh) return { warn: 'You used the coarse focus at high power. With a working distance of ≈ 0.6 mm, the objective can crash into the coverslip. Use fine focus only above 10×.' };
        return Math.abs(p.dz) > OBJ[40].dof * 0.6 ? 'Still blurred: the depth of field at 40× is ≈ 1 µm — make small fine-focus adjustments.' : null;
      },
      success: '400× — plasma membrane, cytoplasm and nucleus clearly visible.' },
    { id: 'iris', target3d: 'iris', title: 'Optimise contrast', action: 'iris',
      text: 'Adjust the iris diaphragm (and lamp) so the cells are clearly visible against the background — not washed out, not too dark.',
      validate: (p) => p.iris > 0.7 ? 'The diaphragm is wide open: the image is bright but low in contrast — the pale cytoplasm is washed out. Close it partly.' : p.iris < 0.2 ? 'The diaphragm is almost closed: the image is dark and diffraction lowers resolution. Open it a little.' : null,
      success: 'Good contrast — edges and nuclei crisp.' },
    { id: 'measure', title: 'Estimate the cell size', action: 'measure',
      text: 'The eyepiece field number is <b>18 mm</b>. (a) Calculate the field-of-view diameter at 40× in µm. (b) Count how many cells would fit across the field and estimate the diameter of one cell.',
      hint: 'FOV = 18 mm ÷ 40. Cell size ≈ FOV ÷ number of cells across.',
      validate: (p) => Math.abs(p.fov - 450) > 5 ? '(a) FOV = 18,000 µm / 40.' : (p.cell < 35 || p.cell > 85) ? '(b) Compare one cell with the field diameter again (a cheek cell spans several tens of µm).' : null,
      onDone: (p, s) => { s.measures = p; }, success: (s) => `FOV 450 µm; estimated cell diameter ≈ ${s.measures.cell} µm (typical buccal cells: 50–70 µm). The nucleus is ≈ 8 µm.` },
    { id: 'oil', target3d: 'oilbottle', title: 'Oil immersion (100×)', action: 'obj100',
      text: 'Swing the 40× objective aside, place a drop of <b>immersion oil</b> on the coverslip, and rotate the 100× oil objective into the oil. Fine-focus.',
      validate: (p) => p.oil ? null : 'Without oil the 100× objective cannot collect high-angle light (light refracts away at the glass–air interface): the image is dim and blurred. Add immersion oil.',
      success: '1000× with oil: the NA rises to 1.25.' },
    { id: 'resolve', title: 'Calculate the resolution limit', action: 'resolve',
      text: 'Using λ = 550 nm (green light) and NA = 1.25, calculate the theoretical resolution limit (nm).',
      validate: (p) => Math.abs(p.d - resolution(1.25)) / resolution(1.25) <= 0.03 ? null : 'd = 0.61 × 550 / 1.25.',
      onDone: (p, s) => { s.res = p.d; }, success: `d ≈ ${resolution(1.25).toFixed(0)} nm — about 0.27 µm. The 40×/0.65 objective resolves only ≈ ${resolution(0.65).toFixed(0)} nm.` },
    { id: 'blood', target3d: 'bloodA', title: 'Compare blood smears', action: 'blood',
      text: 'Clean the oil from the lens. Examine prepared smears <b>A</b> and <b>B</b> (one human, one frog). Which smear is from the frog?',
      hint: 'Look for nuclei in the red blood cells and compare cell size and shape.',
      validate: (p, s) => p.pick === s.frogSlide ? null : 'Look again: amphibian red cells are larger, oval and contain a nucleus; mammalian red cells are small anucleate discs with a pale centre.',
      onDone: (p, s) => { s.blood = p.pick; }, success: 'Correct — the frog erythrocytes are nucleated ovals (~22 × 15 µm); human erythrocytes are anucleate biconcave discs (~7.5 µm).' },
  ],

  mount(ctx, ws) {
    const { h } = ctx;
    const S = ctx.state;
    const cheek = makeCheek(S.seed);
    const blood = { A: makeBlood(S.seed + 1, S.frogSlide === 'A'), B: makeBlood(S.seed + 2, S.frogSlide === 'B') };

    const api = {
      sample: (how) => { if (ctx.act('sample', { how })) { S.sample = how; ctx.save(); return true; } },
      smear: () => { if (!S.sample) return ctx.feedback('warn', 'Collect cells with the swab first.'); if (ctx.act('smear', {})) { S.smeared = true; ctx.save(); draw(); return true; } },
      stain: (k) => { if (!S.smeared) return ctx.feedback('warn', 'Make the smear before adding stain.'); if (ctx.act('stain', { stain: k })) { S.stain = S.stain || k; ctx.save(); draw(); return true; } },
      cover: (how) => { if (!S.stain) return ctx.feedback('warn', 'Add a drop of stain first.'); if (ctx.act('cover', { how })) { ctx.save(); draw(); return true; } },
      place: () => { if (!ctx.isDone('cover')) return ctx.feedback('warn', 'Finish preparing the slide first.'); if (ctx.act('place', { mag: S.mag })) { S.placed = true; S.z = 900; ctx.save(); draw(); return true; } },
    };
    const prepBox = h('div', { class: 'vl-col', style: { gap: '.35rem' } },
      h('div', { class: 'vl-row' }, h('button', { class: 'vl-btn sm', onclick: () => api.sample('cheek') }, '🧪 Swab inside of cheek'), h('button', { class: 'vl-btn sm', onclick: () => api.sample('teeth') }, 'Swab teeth & gums')),
      h('button', { class: 'vl-btn sm', onclick: () => api.smear() }, 'Smear onto slide'),
      h('div', { class: 'vl-row' }, [['mb', 'Methylene blue'], ['iodine', 'Iodine'], ['water', 'Water only']].map(([k, l]) => h('button', { class: 'vl-btn sm', onclick: () => api.stain(k) }, l))),
      h('div', { class: 'vl-row' }, h('button', { class: 'vl-btn sm', onclick: () => api.cover('angle') }, 'Lower coverslip at 45°'), h('button', { class: 'vl-btn sm', onclick: () => api.cover('flat') }, 'Drop coverslip flat')),
      h('button', { class: 'vl-btn sm', onclick: () => api.place() }, '🔬 Place slide on stage'));

    const objSeg = h('div', { class: 'vl-seg' }, [4, 10, 40, 100].map((m) => h('button', { type: 'button', onclick: () => setObj(m) }, `${m}×`)));
    function setObj(m) {
      if (m === S.mag) return;
      if (m === 100) {
        if (!S.placed) return;
        const ok = ctx.act('obj100', { oil: S.oil });
        if (!ok) return;
        if (!S.oil && ctx.step?.id !== 'oil') ctx.feedback('warn', 'No immersion oil — the 100× image will be dim and blurred.');
      } else if (S.mag === 100 && S.oil && m === 40) {
        ctx.feedback('warn', 'Careful: rotating the 40× (dry) objective through the oil contaminates it. Clean the 40× lens with lens tissue.', 'Oil on a dry lens');
      }
      S.mag = m; if (m >= 40) S.coarseHigh = false;
      ctx.save(); draw(); syncUI();
    }
    api.oil = () => { if (!S.placed) return ctx.feedback('warn', 'Place the slide on the stage first.'); if (S.oil) return; S.oil = true; ctx.record('Immersion oil applied', {}); ctx.feedback('info', 'A drop of immersion oil placed on the coverslip.'); ctx.save(); draw(); };
    api.clean = () => { if (!S.oil) return; S.oil = false; ctx.feedback('info', 'Oil wiped from lens and slide with lens tissue.'); ctx.save(); draw(); };
    const oilBtn = h('button', { class: 'vl-btn sm', onclick: () => api.oil() }, '💧 Add immersion oil');
    const cleanBtn = h('button', { class: 'vl-btn sm ghost', onclick: () => api.clean() }, 'Clean oil');
    const knob = (lbl, dz, coarse) => h('button', { class: 'vl-btn sm', onclick: () => focus(dz, coarse) }, lbl);
    function focus(dz, coarse) {
      if (!S.placed) return ctx.feedback('warn', 'Place the slide on the stage first.');
      if (coarse && S.mag >= 40) {
        S.coarseHigh = true;
        if (S.z + dz > Z0 + 40) { ctx.mistake('crash', 'The objective touched the coverslip! Coarse focus at high power can crack the slide and scratch the lens. Use only the fine focus with 40× and 100×.'); S.z = Z0 + 40; ctx.save(); draw(); return; }
        ctx.feedback('warn', 'Coarse focus at high power is risky — use the fine focus.');
      }
      S.z = Math.max(0, Math.min(3000, S.z + dz)); ctx.save(); draw();
    }
    const focusRow = h('div', { class: 'vl-row' }, knob('Coarse ▲', 60, true), knob('Coarse ▼', -60, true), knob('Fine ▲', 0.6, false), knob('Fine ▼', -0.6, false), knob('Fine ▲▲', 3, false), knob('Fine ▼▼', -3, false));
    const move = (dx, dy) => { if (!S.placed) return; const st = fov(S.mag) * 0.12; S.x += dx * st; S.y += dy * st; ctx.save(); draw(); };
    const stageRow = h('div', { class: 'vl-row' }, h('span', { class: 'vl-small' }, 'Move slide:'),
      h('button', { class: 'vl-btn sm', onclick: () => move(-1, 0), 'aria-label': 'Move slide left' }, '←'), h('button', { class: 'vl-btn sm', onclick: () => move(1, 0), 'aria-label': 'Move slide right' }, '→'),
      h('button', { class: 'vl-btn sm', onclick: () => move(0, -1), 'aria-label': 'Move slide away' }, '↑'), h('button', { class: 'vl-btn sm', onclick: () => move(0, 1), 'aria-label': 'Move slide toward you' }, '↓'));
    const lightIn = h('input', { type: 'range', min: 0.1, max: 1, step: 0.05, value: S.light });
    const irisIn = h('input', { type: 'range', min: 0.05, max: 1, step: 0.05, value: S.iris });
    lightIn.addEventListener('input', () => { S.light = +lightIn.value; ctx.save(); draw(); });
    irisIn.addEventListener('input', () => { S.iris = +irisIn.value; ctx.save(); draw(); });
    api.setLight = (v) => { S.light = Math.max(0.1, Math.min(1, v)); lightIn.value = S.light; ctx.save(); draw(); };
    api.setIris = (v) => { S.iris = Math.max(0.05, Math.min(1, v)); irisIn.value = S.iris; ctx.save(); draw(); };
    api.confirm = () => {
      if (!S.placed) return ctx.feedback('warn', 'Place the slide first.');
      const dz = S.z - Z0;
      const step = ctx.step?.id;
      if (step === 'iris') { ctx.act('iris', { iris: S.iris }); ctx.save(); return; }
      ctx.act('focus', { mag: S.mag, dz, centred: centred() }); ctx.save();
    };
    const confirmBtn = h('button', { class: 'vl-btn primary sm', onclick: () => api.confirm() }, '✓ Image is sharp / looks right');
    function centred() {
      if (S.slide !== 'cheek') return true;
      const lim = fov(10) * 0.18;
      return cheek.some((c) => Math.hypot(c.cx - S.x, c.cy - S.y) < lim);
    }
    api.slide = (k) => {
      if (k === S.slide) return true;
      if (k !== 'cheek' && !ctx.isDone('resolve')) { ctx.feedback('info', 'The blood smears are used in the last step.'); return false; }
      if (S.oil) { ctx.feedback('warn', 'Clean the oil off before changing slides.'); return false; }
      S.slide = k; S.x = 1250; S.y = 1250; ctx.save(); draw(); syncUI(); return true;
    };
    api.pickBlood = (k) => { ctx.act('blood', { pick: k }); ctx.save(); };
    api.setObj = (m) => setObj(m); api.focus = (dz, coarse) => focus(dz, coarse); api.move = (dx, dy) => move(dx, dy);
    const slideSeg = h('div', { class: 'vl-seg' }, [['cheek', 'Your cheek cells'], ['A', 'Blood smear A'], ['B', 'Blood smear B']].map(([k, l]) => h('button', { type: 'button', onclick: () => api.slide(k) }, l)));
    const fovIn = h('input', { class: 'vl-input mono', type: 'number', placeholder: 'FOV µm', style: { width: '100px' } });
    const cellIn = h('input', { class: 'vl-input mono', type: 'number', placeholder: 'cell µm', style: { width: '100px' } });
    const measBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (fovIn.value === '' || cellIn.value === '') return; ctx.act('measure', { fov: +fovIn.value, cell: +cellIn.value }); ctx.save(); } }, 'Check');
    const resIn = h('input', { class: 'vl-input mono', type: 'number', placeholder: 'nm', style: { width: '100px' } });
    const resBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (resIn.value === '') return; ctx.act('resolve', { d: +resIn.value }); ctx.save(); } }, 'Check');
    const bloodRow = h('div', { class: 'vl-row' }, h('span', { class: 'vl-small' }, 'The frog smear is:'), ['A', 'B'].map((k) => h('button', { class: 'vl-btn sm', onclick: () => { ctx.act('blood', { pick: k }); ctx.save(); } }, 'Smear ' + k)));
    const scaleChk = h('input', { type: 'checkbox' });
    scaleChk.addEventListener('change', draw);

    const canvas = h('canvas', { width: VIEW * 2, height: VIEW * 2, style: { width: '100%', maxWidth: VIEW + 'px', aspectRatio: '1', borderRadius: '50%', background: '#000', display: 'block', margin: '0 auto', boxShadow: '0 0 0 10px #111, 0 0 0 12px #333' }, role: 'img', 'aria-label': 'View through the microscope eyepiece' });
    const lcd = h('div', { class: 'vl-lcd', style: { whiteSpace: 'pre', textAlign: 'start' } });
    const status = h('div', { class: 'vl-small vl-muted' });
    ws.append(h('div', { class: 'vl-ws-toolbar' }, h('b', { class: 'vl-small' }, 'Compound microscope'), h('span', { class: 'grow' }), status),
      h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, h('span', null, 'Eyepiece view (10×)'), h('label', { class: 'vl-small', style: { display: 'flex', gap: '.3rem', alignItems: 'center' } }, scaleChk, 'scale bar')), canvas, h('div', { style: { marginTop: '.5rem' } }, lcd)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Slide'), slideSeg)),
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Wet-mount preparation'), prepBox),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Objective (revolving nosepiece)'), objSeg, h('div', { class: 'vl-row', style: { marginTop: '.35rem' } }, oilBtn, cleanBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Focus & stage'), focusRow, h('div', { style: { marginTop: '.35rem' } }, stageRow)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Illumination'), h('div', { class: 'vl-ctrl' }, h('label', null, 'Lamp'), h('span'), lightIn), h('div', { class: 'vl-ctrl' }, h('label', null, 'Iris diaphragm'), h('span'), irisIn), confirmBtn),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Measurements'), h('div', { class: 'vl-formula' }, 'FOV = FN / objective mag · d = 0.61 λ / NA'),
            h('div', { class: 'vl-row' }, fovIn, cellIn, measBtn), h('div', { class: 'vl-row', style: { marginTop: '.35rem' } }, h('span', { class: 'vl-small' }, 'Resolution (100×/1.25)'), resIn, resBtn),
            h('div', { class: 'vl-sep' }), bloodRow)))));

    function syncUI() {
      [...objSeg.children].forEach((b) => b.classList.toggle('on', b.textContent === S.mag + '×'));
      [...slideSeg.children].forEach((b, i) => b.classList.toggle('on', ['cheek', 'A', 'B'][i] === S.slide));
    }
    function draw() {
      syncUI();
      const g = canvas.getContext('2d');
      const W = canvas.width, R0 = W / 2;
      const F = fov(S.mag);
      const sc = W / F;                     // px per µm
      const noOil = S.mag === 100 && !S.oil;
      const dz = S.z - Z0;
      let blur = Math.min(14, (Math.abs(dz) / OBJ[S.mag].dof) * 1.6) + (noOil ? 5 : 0);
      const bright = Math.min(1.2, S.light * (0.25 + 0.95 * S.iris) * (noOil ? 0.45 : 1) * (S.mag === 100 ? 0.85 : 1));
      const contrast = Math.max(0.15, 1.25 - S.iris * 0.95);
      const bgv = Math.round(Math.min(255, 255 * bright));
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, W);
      g.beginPath(); g.arc(R0, R0, R0, 0, 6.283); g.clip();
      g.fillStyle = `rgb(${bgv},${bgv},${Math.round(bgv * 0.97)})`; g.fillRect(0, 0, W, W);
      if (S.placed) {
        g.filter = blur > 0.3 ? `blur(${blur.toFixed(1)}px)` : 'none';
        // image is inverted relative to the slide
        const tx = (wx) => R0 - (wx - S.x) * sc, ty = (wy) => R0 - (wy - S.y) * sc;
        if (S.slide === 'cheek') drawCheek(g, cheek, tx, ty, sc, contrast, bright);
        else drawBlood(g, blood[S.slide], S.slide === S.frogSlide, tx, ty, sc, contrast, bright, F);
        if (S.bubbles && S.slide === 'cheek') { g.lineWidth = Math.max(2, 3 * sc); g.strokeStyle = 'rgba(20,20,20,.85)'; [[1180, 1300, 140], [1420, 1150, 90], [1000, 1100, 60]].forEach(([x, y, r]) => { g.beginPath(); g.arc(tx(x), ty(y), r * sc, 0, 6.283); g.stroke(); }); }
        g.filter = 'none';
        if (noOil) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, 0, W, W); }
      } else { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, W, W); }
      if (scaleChk.checked) {
        const len = [500, 200, 50, 20][[4, 10, 40, 100].indexOf(S.mag)];
        g.fillStyle = '#111'; g.fillRect(R0 - len * sc / 2, W - 70, len * sc, 8); g.font = 'bold 22px sans-serif'; g.textAlign = 'center'; g.fillText(`${len} µm`, R0, W - 80);
      }
      g.restore();
      lcd.textContent = `${S.mag}× objective · ${S.mag * 10}× total · NA ${noOil ? '≈0.9 (no oil!)' : OBJ[S.mag].NA}\nFOV ${F >= 1000 ? (F / 1000).toFixed(2) + ' mm' : F + ' µm'} · focus ${dz >= 0 ? '+' : ''}${dz.toFixed(1)} µm ${Math.abs(dz) <= OBJ[S.mag].dof * 0.6 ? '✓' : ''}`;
      status.textContent = S.placed ? `${S.slide === 'cheek' ? 'Cheek cells' : 'Blood smear ' + S.slide} · ${S.mag * 10}×` : 'No slide on the stage';
    }
    draw();
    return { update: () => draw(), api };
  },

  bench3d: {
    views: {
      bench: { label: 'Bench', pos: [0, 0.46, 0.78], target: [0, 0.1, -0.1] },
      prep: { label: 'Slide prep', pos: [-0.28, 0.34, 0.42], target: [-0.28, 0.0, -0.04] },
      scope: { label: 'Microscope', pos: [0.2, 0.36, 0.38], target: [0.08, 0.17, -0.1] },
    },
    shelf: [['Methylene blue', '#1f3fbf'], ['Lugol iodine', '#9a6700'], ['Immersion oil', '#57606a'], ['Ethanol 70%', '#cf222e'], ['Lens cleaner', '#0969da']],
    build(B, ctx, api) { build08(B, ctx, api); },
    update(B, S, ctx) { update08(B, S, ctx); },
  },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const bEl = h('div');
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Optical parameters'),
        h('div', { class: 'vl-table-wrap', style: { marginTop: '.5rem' } }, h('table', { class: 'vl-table' },
          h('thead', null, h('tr', null, ['Objective', 'Total mag.', 'NA', 'FOV', 'Depth of field', 'Resolution (550 nm)'].map((t) => h('th', null, t)))),
          h('tbody', null, Object.entries(OBJ).map(([m, o]) => h('tr', null, h('td', null, m + '×' + (m === '100' ? ' oil' : '')), h('td', { class: 'num' }, m * 10 + '×'), h('td', { class: 'num' }, o.NA),
            h('td', { class: 'num' }, fov(+m) >= 1000 ? (fov(+m) / 1000).toFixed(2) + ' mm' : fov(+m) + ' µm'), h('td', { class: 'num' }, '≈ ' + o.dof + ' µm'), h('td', { class: 'num' }, resolution(o.NA).toFixed(0) + ' nm'))))))),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Cell sizes compared'), bEl)));
    charts.barChart(bEl, { categories: ['Your cheek-cell estimate', 'Cheek cell (typical)', 'Cheek-cell nucleus', 'Frog RBC (length)', 'Human RBC'], series: [{ name: 'Diameter (µm)', values: [S.measures?.cell || 0, 60, 8, 22, 7.5], color: '#9FE0F2' }], y: { label: 'µm', min: 0 }, height: 260 });
    el.append(h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Observations'),
      h('div', { class: 'vl-prose vl-small', html: `<ul>
        <li>Buccal cells are flat, irregular polygons with one central nucleus; methylene blue stains the nucleus (DNA) dark blue and the cytoplasm pale blue. Small dark dots on the cells are oral bacteria.</li>
        <li>No cell wall or chloroplasts — the outline is the plasma membrane. Folds appear where the thin cells crease.</li>
        <li>Field of view at 40× = 18 mm / 40 = 450 µm; your estimated cell diameter was ${S.measures?.cell ?? '—'} µm.</li>
        <li>Resolution improved from ${resolution(0.65).toFixed(0)} nm (40×/0.65) to ${resolution(1.25).toFixed(0)} nm (100×/1.25 oil). Magnification without extra resolution is “empty magnification”.</li>
        <li>Smear ${S.frogSlide} (frog) shows nucleated oval erythrocytes; human erythrocytes lack nuclei — they are ejected during maturation, leaving more space for haemoglobin.</li>
        ${S.bubbles ? '<li>Air bubbles were present because the coverslip was dropped flat.</li>' : ''}</ul>` })));
    return {
      csv: () => ({ filename: 'lab08-microscopy.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 08 (microscope optics model)'],
        ['objective', 'total_magnification', 'NA', 'FOV_um', 'resolution_nm_550'],
        ...Object.entries(OBJ).map(([m, o]) => [m + 'x', m * 10, o.NA, fov(+m), resolution(o.NA).toFixed(1)]),
        [], ['measurement', 'value'], ['FOV_40x_um_student', S.measures?.fov ?? ''], ['cheek_cell_diameter_um_student', S.measures?.cell ?? ''], ['resolution_nm_student', S.res ?? ''], ['frog_smear_identified', S.blood ?? ''],
      ] }),
    };
  },

  troubleshoot: [
    { id: 'lost', title: '“I can’t find anything at 40×”',
      scenario: 'A student placed the slide, switched directly to 40× and turned the coarse focus up and down. They see only a bright empty field, and there is a crack in the coverslip.',
      options: ['The cells are too small to see', 'Starting at high power: tiny field, very shallow depth of field and short working distance — the specimen was not centred and coarse focus crashed the lens', 'The stain washed out', 'The lamp was too bright'],
      answer: 1, explain: 'At 40× the field is only 450 µm across and the depth of field ≈ 1 µm, so finding and focusing a specimen is hard; coarse focus at high power can crash into the slide.',
      fix: 'Always start at 4×, centre and focus, then go up step by step using fine focus.' },
    { id: 'dim100', title: 'Blurry, dim image at 100×',
      scenario: 'At 1000× the cells look hazy and darker than at 400×, although the image was sharp at 40×.',
      options: ['100× objectives are always blurry', 'No immersion oil: without oil the objective cannot collect the high-angle light it was designed for', 'The diaphragm was closed fully', 'The specimen moved'],
      answer: 1, explain: 'An oil-immersion objective needs oil (n ≈ 1.515) between lens and coverslip; otherwise refraction at the glass–air boundary lowers NA and causes glare.',
      fix: 'Add a drop of immersion oil and refocus with the fine focus.' },
    { id: 'circles', title: 'Black rings in the field',
      scenario: 'Perfectly round black-edged circles with bright centres appear in the field and do not change shape when focused.',
      render: (el) => { el.innerHTML = '<svg viewBox="0 0 200 120" class="vl-scene" style="max-width:300px"><rect width="200" height="120" rx="10" fill="#f1f5f9"/><circle cx="70" cy="60" r="34" fill="none" stroke="#111" stroke-width="6"/><circle cx="148" cy="44" r="18" fill="none" stroke="#111" stroke-width="5"/></svg>'; },
      options: ['Very large cells', 'Air bubbles trapped under the coverslip', 'Nuclei', 'Oil droplets inside cells'],
      answer: 1, explain: 'Air bubbles have thick dark edges because of total internal reflection at the air–water boundary.',
      fix: 'Lower the coverslip at 45° from one edge with a needle so air is pushed out.' },
  ],

  challenge: {
    title: 'Microscope calculations',
    intro: 'Random microscope set-ups — calculate the requested quantity.',
    mount(el, ctx) {
      const { h } = ctx;
      const box = h('div'), fb = h('div');
      const make = () => {
        const R = ctx.rng(Math.floor(Math.random() * 1e9));
        const kind = R.pick(['fov', 'size', 'res']);
        let q, ans, unit;
        if (kind === 'fov') { const fn = R.pick([18, 20, 22]); const m = R.pick([4, 10, 40]); q = `An eyepiece has field number ${fn} mm. What is the field-of-view diameter (µm) with the ${m}× objective?`; ans = fn * 1000 / m; unit = 'µm'; }
        else if (kind === 'size') { const m = R.pick([10, 40]); const n = R.pick([4, 5, 6, 8]); const fv = 18000 / m; q = `At ${m}× (FN 18 mm), ${n} cells fit across the field of view. Estimate the diameter of one cell (µm).`; ans = fv / n; unit = 'µm'; }
        else { const NA = R.pick([0.25, 0.65, 0.95, 1.4]); const lam = R.pick([450, 550, 650]); q = `Calculate the resolution limit (nm) for NA ${NA} and λ = ${lam} nm.`; ans = 0.61 * lam / NA; unit = 'nm'; }
        box.innerHTML = ''; fb.innerHTML = '';
        const inp = h('input', { class: 'vl-input mono', type: 'number', placeholder: unit, style: { width: '120px' } });
        box.append(h('p', { class: 'vl-small' }, q), h('div', { class: 'vl-row' }, inp, h('button', { class: 'vl-btn sm primary', onclick: () => {
          ctx.attempt();
          const ok = Math.abs(+inp.value - ans) / ans <= 0.03;
          fb.innerHTML = '';
          fb.append(h('div', { class: `vl-fb ${ok ? 'ok' : 'err'}`, html: ok ? `<b>Correct</b> — ${ans.toFixed(ans < 100 ? 1 : 0)} ${unit}.` : 'Not quite — check the formula and the units.' }));
          if (ok) ctx.solved();
        } }, 'Check')));
      };
      el.append(box, fb, h('div', { style: { marginTop: '.5rem' } }, h('button', { class: 'vl-btn sm ghost', onclick: make }, '↻ New problem')));
      make();
    },
  },

  quiz: [
    { type: 'calc', q: 'What is the total magnification with a 10× eyepiece and a 40× objective?',
      options: ['50×', '400×', '4,000×', '40×'], answer: 1, explain: 'Total magnification = 10 × 40 = 400×.' },
    { type: 'calc', q: 'The field of view is 1.8 mm with the 10× objective. What is it with the 40× objective?',
      options: ['7.2 mm', '0.45 mm', '0.18 mm', '1.8 mm'], answer: 1, explain: 'FOV is inversely proportional to magnification: 1.8 × 10/40 = 0.45 mm.' },
    { type: 'mcq', q: 'Why is methylene blue used for cheek cells?',
      options: ['It stains starch', 'It is a basic dye that binds negatively charged nucleic acids, staining the nucleus', 'It kills bacteria', 'It makes cells swell'], answer: 1, explain: 'Cationic dyes bind acidic (negatively charged) cell components such as DNA and RNA.' },
    { type: 'mcq', q: 'Which feature shows that cheek cells are animal cells?',
      options: ['A large central vacuole', 'No cell wall or chloroplasts — the boundary is the plasma membrane', 'Chloroplasts', 'A regular rectangular shape'], answer: 1, explain: 'Animal cells lack cell walls, chloroplasts and a large central vacuole.' },
    { type: 'troubleshoot', q: 'At 1000× the image is dim and hazy, but was sharp at 400×. What is the most likely cause?',
      options: ['The specimen dried out', 'No immersion oil was added', 'The coarse focus is broken', 'The eyepiece is dirty'], answer: 1, explain: 'Oil-immersion objectives need oil to reach their designed NA.' },
    { type: 'data', q: 'Using λ = 500 nm, which objective resolves two points 0.3 µm apart?',
      options: ['40×, NA 0.65 (d ≈ 469 nm)', '100× oil, NA 1.25 (d ≈ 244 nm)', 'Both', 'Neither'], answer: 1, explain: 'Only d < 300 nm resolves them: 0.61 × 500 / 1.25 ≈ 244 nm.' },
    { type: 'interpret', q: 'Blood smear X shows oval cells ≈ 20 µm long, each with a central nucleus. Smear Y shows round cells ≈ 7 µm with pale centres and no nuclei. Which is mammalian?',
      options: ['X', 'Y', 'Both', 'Neither'], answer: 1, explain: 'Mammalian erythrocytes are small anucleate biconcave discs.' },
    { type: 'mcq', q: 'Closing the iris diaphragm mainly…',
      options: ['increases magnification', 'increases contrast and depth of field but reduces brightness and resolution', 'focuses the image', 'changes the objective'], answer: 1, explain: 'A narrower cone of light increases contrast at the cost of brightness and NA (resolution).' },
  ],
};

function drawCheek(g, cells, tx, ty, sc, contrast, bright) {
  const S0 = cells;
  const stain = ctxStain();
  function ctxStain() { return window.__vlab?.work?.state?.stain || 'mb'; }
  const col = stain === 'mb' ? { cyt: [70, 110, 210], nuc: [30, 45, 150], edge: [60, 90, 190] } : stain === 'iodine' ? { cyt: [200, 170, 90], nuc: [150, 110, 40], edge: [170, 140, 70] } : { cyt: [150, 150, 150], nuc: [120, 120, 120], edge: [110, 110, 110] };
  const a0 = stain === 'water' ? 0.08 : stain === 'iodine' ? 0.18 : 0.26;
  for (const c of S0) {
    const x = tx(c.cx), y = ty(c.cy);
    if (x < -c.rad * sc * 2 || x > 2000 || y < -c.rad * sc * 2 || y > 2000) continue;
    g.beginPath(); c.pts.forEach(([px, py], i) => (i ? g.lineTo(tx(px), ty(py)) : g.moveTo(tx(px), ty(py)))); g.closePath();
    g.fillStyle = `rgba(${col.cyt},${Math.min(0.9, a0 * contrast)})`; g.fill();
    g.lineWidth = Math.max(1, 0.6 * sc); g.strokeStyle = `rgba(${col.edge},${Math.min(1, (a0 + 0.25) * contrast)})`; g.stroke();
    if (c.fold) { g.beginPath(); const [a, l] = c.fold; g.moveTo(tx(c.cx - Math.cos(a) * l), ty(c.cy - Math.sin(a) * l)); g.quadraticCurveTo(tx(c.cx), ty(c.cy + 5), tx(c.cx + Math.cos(a) * l), ty(c.cy + Math.sin(a) * l)); g.stroke(); }
    if (sc > 0.15) { g.beginPath(); g.ellipse(tx(c.nx), ty(c.ny), c.nr * sc, c.nr * 0.85 * sc, 0, 0, 6.283); g.fillStyle = `rgba(${col.nuc},${Math.min(1, (stain === 'water' ? 0.15 : 0.75) * contrast)})`; g.fill(); }
    if (sc > 0.6) { g.fillStyle = `rgba(${col.nuc},${Math.min(1, 0.7 * contrast)})`; c.bact.forEach(([bx, by]) => { g.beginPath(); g.ellipse(tx(bx), ty(by), 0.6 * sc, 0.45 * sc, 0, 0, 6.283); g.fill(); }); }
  }
}
function drawBlood(g, cells, frog, tx, ty, sc, contrast) {
  for (const c of cells) {
    const x = tx(c.x), y = ty(c.y);
    if (x < -60 || x > 780 || y < -60 || y > 780) continue;
    if (c.wbc) {
      g.beginPath(); g.arc(x, y, (frog ? 7 : 6) * sc, 0, 6.283); g.fillStyle = `rgba(210,180,220,${0.6 * contrast})`; g.fill();
      g.fillStyle = `rgba(90,40,130,${0.9 * contrast})`; [[-2, -1], [1.5, 1], [0, 2.5]].forEach(([dx, dy]) => { g.beginPath(); g.arc(x + dx * sc, y + dy * sc, 2.1 * sc, 0, 6.283); g.fill(); });
      continue;
    }
    if (frog) {
      g.beginPath(); g.ellipse(x, y, 11 * sc * c.s, 7.5 * sc * c.s, c.a, 0, 6.283); g.fillStyle = `rgba(225,120,130,${0.55 * contrast})`; g.fill();
      g.lineWidth = Math.max(1, 0.4 * sc); g.strokeStyle = `rgba(190,80,100,${0.7 * contrast})`; g.stroke();
      if (sc > 0.15) { g.beginPath(); g.ellipse(x, y, 3.2 * sc, 2.1 * sc, c.a, 0, 6.283); g.fillStyle = `rgba(80,40,120,${0.9 * contrast})`; g.fill(); }
    } else {
      const r = 3.75 * sc * c.s;
      g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fillStyle = `rgba(225,120,130,${0.6 * contrast})`; g.fill();
      if (sc > 0.5) { g.beginPath(); g.arc(x, y, r * 0.42, 0, 6.283); g.fillStyle = `rgba(245,200,205,${0.7 * contrast})`; g.fill(); }
    }
  }
}

// ------------------------------------------------------------------ 3D bench
let M3 = null;
async function loadM3() { if (!M3) M3 = await import('../models3d.js'); return M3; }
function build08(B, ctx, api) {
  loadM3().then((M) => {
    const { THREE } = window.__vl3 || {};
    const S = () => ctx.state;
    const menuAt = (title, items) => (pt, scr) => B.menu(title, items(), scr);
    // --- prep area
    B.add('swab', M.swabJar(), { x: -0.46, z: -0.16, label: 'Sterile swabs', tap: menuAt('Collect cells with a swab', () => [
      { label: '🧪 Gently scrape the <b>inside of the cheek</b>', fn: () => api.sample('cheek') },
      { label: 'Swab the teeth & gums', fn: () => api.sample('teeth') }]) });
    B.add('slide', M.glassSlide({ label: 'CHEEK' }), { x: -0.27, z: 0.1, label: 'Clean glass slide', drag: true, liftY: 0.08,
      canDrag: () => !S().placed,
      tap: () => { if (!S().smeared) api.smear(); else if (!S().placed) B.ctx.feedback('info', 'Drag the slide onto the microscope stage when it is ready.'); },
      drop: (from, scr) => {
        if (['mb', 'iodine', 'water'].includes(from)) { api.stain(from); return false; }
        if (from === 'coverslips') { B.menu('Add the coverslip', [{ label: 'Lower it at <b>45°</b> with a needle', fn: () => api.cover('angle') }, { label: 'Drop it flat', fn: () => api.cover('flat') }], scr); return false; }
        if (from === 'oilbottle') { api.oil(); return false; }
        return false;
      }, accept: (from) => ['mb', 'iodine', 'water', 'coverslips', 'oilbottle'].includes(from) });
    [['mb', 'Methylene blue', '#1f3fbf', 0x1f3fbf, -0.37], ['iodine', 'Iodine (Lugol)', '#9a6700', 0x8a4a00, -0.31], ['water', 'Distilled water', '#57606a', 0xdcebf7, -0.25]].forEach(([id, l, c, liq, x]) =>
      B.add(id, M.dropperBottle({ label: l, color: c, liquid: liq, amber: id === 'iodine' }), { x, z: -0.22, label: `${l} — drag onto the slide`, drag: true, liftY: 0.09 }));
    B.add('coverslips', M.coverslipBox(), { x: -0.14, z: 0.06, label: 'Coverslips — drag onto the slide', drag: true, liftY: 0.06 });
    // --- microscope
    const scope = M.microscope(); const U = scope.userData;
    B.add('scope', scope, { x: 0.08, z: -0.12, label: 'Compound microscope', hit: false });
    B.add('head', scope.children.find((c) => c.position.y > 0.29 && c.position.y < 0.31) || scope, { keep: true, label: 'Eyepieces — look and judge the image', tap: (pt, scr) => B.menu('Eyepiece', [
      { label: '✓ The image is sharp / looks right', fn: () => api.confirm() },
      { label: '👁 Show the eyepiece view', fn: () => document.querySelector('#vlLab canvas[aria-label^="View through"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }], scr) });
    const focusItems = (coarse) => () => coarse
      ? [{ label: 'Raise stage ▲ (coarse)', keep: true, fn: () => api.focus(60, true) }, { label: 'Lower stage ▼ (coarse)', keep: true, fn: () => api.focus(-60, true) }]
      : [{ label: 'Fine ▲ (+0.6 µm)', keep: true, fn: () => api.focus(0.6) }, { label: 'Fine ▼ (−0.6 µm)', keep: true, fn: () => api.focus(-0.6) }, { label: 'Fine ▲▲ (+3 µm)', keep: true, fn: () => api.focus(3) }, { label: 'Fine ▼▼ (−3 µm)', keep: true, fn: () => api.focus(-3) }, { label: '✓ Image is sharp', fn: () => api.confirm() }];
    B.add('coarse', U.coarse, { keep: true, label: 'Coarse focus knob', tap: menuAt('Coarse focus', focusItems(true)) });
    B.add('fine', U.fine, { keep: true, label: 'Fine focus knob', tap: menuAt('Fine focus', focusItems(false)) });
    B.add('turret', U.turretPivot, { keep: true, label: 'Revolving nosepiece — choose objective', tap: menuAt('Rotate the nosepiece', () => [4, 10, 40, 100].map((m) => ({ label: `${m}× objective${m === 100 ? ' (oil)' : ''}${S().mag === m ? ' ✓' : ''}`, fn: () => api.setObj(m) }))) });
    B.add('iris', U.iris, { keep: true, label: 'Iris diaphragm lever', minSize: 0.02, tap: menuAt('Iris diaphragm', () => [
      { label: 'Open more (brighter, less contrast)', keep: true, fn: () => api.setIris(S().iris + 0.1) }, { label: 'Close more (darker, more contrast)', keep: true, fn: () => api.setIris(S().iris - 0.1) }, { label: '✓ Contrast looks right', fn: () => api.confirm() }]) });
    B.add('stage', U.stage, { keep: true, label: 'Mechanical stage', pad: 0.004,
      tap: menuAt('Move the slide (stage controls)', () => [['← Left', -1, 0], ['→ Right', 1, 0], ['↑ Away', 0, -1], ['↓ Toward you', 0, 1]].map(([l, dx, dy]) => ({ label: l, keep: true, fn: () => api.move(dx, dy) }))),
      drop: (from) => {
        if (from === 'slide') return !!api.place();
        if (from === 'oilbottle') { api.oil(); return false; }
        if (from === 'bloodA' || from === 'bloodB') return !!api.slide(from.slice(-1));
        return false;
      }, accept: (from) => ['slide', 'oilbottle', 'bloodA', 'bloodB'].includes(from) });
    B.add('dial', U.dial, { keep: true, label: 'Lamp brightness', minSize: 0.025, tap: menuAt('Lamp brightness', () => [
      { label: 'Brighter', keep: true, fn: () => api.setLight(S().light + 0.1) }, { label: 'Dimmer', keep: true, fn: () => api.setLight(S().light - 0.1) }]) });
    B.add('oilbottle', M.dropperBottle({ label: 'Immersion oil n=1.515', color: '#57606a', liquid: 0xfff3c0 }), { x: 0.27, z: 0.1, label: 'Immersion oil — drag onto the slide on the stage', drag: true, liftY: 0.17 });
    B.add('tissue', M.tray(0.07, 0.06, 0xffffff), { x: 0.35, z: 0.2, label: 'Lens tissue — tap to clean oil', tap: () => api.clean() });
    B.add('slidebox', M.slideBox(4, 'BLOOD SMEARS'), { x: 0.4, z: -0.18, label: 'Prepared blood smears', tap: (pt, scr) => B.menu('Prepared blood smears', [
      { label: 'Smear <b>A</b> is the frog', fn: () => api.pickBlood('A') }, { label: 'Smear <b>B</b> is the frog', fn: () => api.pickBlood('B') }, { label: 'Return to your cheek slide', fn: () => api.slide('cheek') }], scr) });
    ['A', 'B'].forEach((k, i) => B.add('blood' + k, M.glassSlide({ smear: 0xd77a86, label: 'SMEAR ' + k }), { x: 0.36 + i * 0.09, z: -0.04, rotY: 0.2, label: `Blood smear ${k} — drag onto the stage`, drag: true, liftY: 0.17 }));
    B.add('bin', M.sharpsBin(), { x: -0.62, z: -0.2, label: 'Biohazard waste', hit: false });
    B.ready = true; B.refresh();
  });
}
function update08(B, S) {
  if (!B.ready) return;
  const g = (id) => B.get(id);
  const scope = g('scope'), U = scope.userData;
  const dz = S.z - Z0;
  U.stage.position.y = 0.13 + Math.max(-0.02, Math.min(0.012, dz / 1500 * 0.02));
  U.coarse.rotation.x = S.z / 150; U.fine.rotation.x = S.z / 4;
  U.setObjective([4, 10, 40, 100].indexOf(S.mag));
  U.lamp.emissiveIntensity = S.placed ? 0.4 + S.light * 2.2 : 0.15;
  U.iris.rotation.y = (S.iris - 0.5) * 1.4;
  // cheek slide appearance
  const sl = g('slide').userData;
  sl.smear.material.opacity = S.smeared ? (S.stain === 'mb' ? 0.6 : S.stain === 'iodine' ? 0.45 : 0.18) : 0;
  sl.smear.material.color.set(S.stain === 'mb' ? 0x3456c8 : S.stain === 'iodine' ? 0xc08a2a : 0xd8d8d8);
  sl.cover.visible = B.ctx.isDone('cover'); sl.bubbles.visible = !!S.bubbles;
  const onStage = (id) => B.objects[id].home.parent === U.slideAnchor;
  const want = S.placed ? (S.slide === 'cheek' ? 'slide' : 'blood' + S.slide) : null;
  for (const id of ['slide', 'bloodA', 'bloodB']) {
    const o = B.objects[id];
    if (id === want && !onStage(id)) B.place(id, { parent: U.slideAnchor, dur: 350 });
    else if (id !== want && onStage(id)) { const homes = { slide: [-0.27, 0.1, 0], bloodA: [0.36, -0.04, 0.2], bloodB: [0.45, -0.04, 0.2] }[id]; B.place(id, { parent: B.scene, x: homes[0], y: 0, z: homes[1], rotY: homes[2], dur: 350 }); }
    const sel = id === want ? B.get(id).userData : null;
    B.get(id).userData.oil.visible = !!(sel && S.oil);
  }
  B.objects.slide.canDrag = () => !S.placed;
  B.tag('scope', S.placed ? `${S.mag * 10}× · focus ${dz >= 0 ? '+' : ''}${dz.toFixed(1)} µm${Math.abs(dz) <= OBJ[S.mag].dof * 0.6 ? ' ✓' : ''}${S.mag === 100 && !S.oil ? ' · NO OIL' : ''}` : 'no slide', { cls: S.mag === 100 && !S.oil ? 'warn' : '' });
}
