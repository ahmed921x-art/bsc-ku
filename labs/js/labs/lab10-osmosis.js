// =====================================================================
//  LAB 10 — Osmosis & diffusion across membranes
//  Models (educational simulation, parameters from the literature):
//   A. Potato tissue in sucrose — water-potential model.
//      Ψ_ext = −CRT (van 't Hoff, sucrose i = 1, ideal).
//      Tissue: Ψ = Ψs + Ψp; Ψs(v) = Ψs0·(1−b)/(v−b) (Boyle–van 't Hoff, b = osmotically
//      inactive fraction), Ψp(v) = max(0, Ψp0 + ε(v−1)) (linear wall elasticity).
//      Equilibrium volume v solves Ψ(v) = Ψ_ext; approach is first-order
//      (Kedem–Katchalsky volume flux Jv = Lp·A·ΔΨ linearised) with τ ≈ 60–80 min for
//      8 mm × 30 mm cores. Δm/m0 = (v−1)/ρ, ρ ≈ 1.08 g cm⁻³.
//      Defaults give an isotonic point ≈ 0.25–0.32 M sucrose (Ψ ≈ −0.6 to −0.8 MPa),
//      typical of published potato data.
//   B. Red blood cells in NaCl — Boyle–van 't Hoff: V/V0 = b + (1−b)·π0/π, b ≈ 0.4,
//      π0 = 286 mOsm (0.9 % NaCl, osmotic coefficient 0.93). A cell lyses when V/V0
//      exceeds its critical haemolytic volume (normal distribution, mean ≈ 1.65, SD 0.12)
//      → 50 % haemolysis ≈ 0.43 % NaCl, onset ≈ 0.50 %, complete ≈ 0.30 %
//      (classic osmotic-fragility curve, Parpart et al. 1947).
//   C. Agar cubes in NaOH with phenolphthalein — 1-D diffusion into a semi-infinite
//      medium: C/C0 = erfc(x / 2√(Dt)); D(NaOH, 2 % agar) ≈ 1.9×10⁻⁹ m² s⁻¹; the pink
//      front lies where NaOH exceeds the agar's buffering (≈ 2 % of C0).
// =====================================================================

const R_GAS = 8.314e-3; // kJ mol⁻¹ K⁻¹ → MPa L mol⁻¹ when multiplied by K: 0.008314 × 298 = 2.478 MPa per M
const T_K = 298.15;
const CONCS = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
const STOCK = 1.0, VTOT = 20;
const TIMES = { 20: '20 min', 60: '60 min', 120: '2 h', 1440: '24 h' };
const NACL = [0, 0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.90, 3.0];
const PI0 = 286, B_RBC = 0.4, SD_RBC = 0.12, A100 = 0.95;
const D_NAOH = 1.9e-9, ERFCINV_TH = 1.645; // erfcinv(0.02)
const CUBES = [10, 20, 30]; // mm

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (R) => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const erf = (x) => { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; };
const Phi = (z) => 0.5 * (1 + erf(z / Math.SQRT2));
export const psiSolution = (C) => -C * R_GAS * T_K; // MPa (ideal)

/** Equilibrium relative volume of tissue in a solution of water potential psiExt. */
export function tissueEq(t, psiExt) {
  const psiS0 = t.psiF - t.psiP0;
  const f = (v) => psiS0 * (1 - t.b) / (v - t.b) + Math.max(0, t.psiP0 + t.eps * (v - 1)) - psiExt;
  let lo = t.b + 0.005, hi = 2;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
export const rbcVrel = (c) => (c <= 0 ? Infinity : B_RBC + (1 - B_RBC) * PI0 / ((c / 0.9) * PI0));
export const hemolysis = (c, vc) => (c <= 0 ? 1 : Phi((rbcVrel(c) - vc) / SD_RBC));
export const frag50 = (vc) => 0.9 * (1 - B_RBC) / (vc - B_RBC);
export const front = (tSec) => 2 * Math.sqrt(D_NAOH * tSec) * ERFCINV_TH * 1000; // mm
export const colouredPct = (L, x) => 100 * (1 - Math.max(0, (L - 2 * x) / L) ** 3);

function zeroCross(rows) {
  for (let i = 0; i < rows.length - 1; i++) { const [c1, y1] = rows[i], [c2, y2] = rows[i + 1]; if (y1 === 0) return c1; if ((y1 > 0) !== (y2 > 0)) return c1 + (y1 * (c2 - c1)) / (y1 - y2); }
  return null;
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / (a.length - 1)); };

export default {
  intro: {
    objective: 'Measure the water potential of potato tissue from mass changes in a sucrose series, determine the osmotic fragility of red blood cells, and show how surface-area-to-volume ratio limits diffusion.',
    objectives: [
      'Explain osmosis as net water movement down a water-potential gradient through a partially permeable membrane.',
      'Prepare a dilution series accurately with C1V1 = C2V2.',
      'Use percentage mass change to find the isotonic point and calculate tissue water potential with Ψ = −iCRT.',
      'Relate red-cell swelling, haemolysis and crenation to tonicity, and determine the 50 % haemolysis point.',
      'Measure diffusion depth in agar cubes and relate it to surface-area-to-volume ratio and cell size.',
    ],
    background: `
      <p><b>Diffusion</b> is the net movement of particles from higher to lower concentration due to random thermal motion; the distance covered grows only with the square root of time
      (x ∝ √(Dt)). <b>Osmosis</b> is the net movement of water across a partially permeable membrane from a region of higher <b>water potential</b> (Ψ, less negative) to lower water potential.
      For a solution, the solute potential is given by the van 't Hoff relation Ψs = −iCRT; at 25 °C, 1 M sucrose has Ψs ≈ −2.48 MPa.</p>
      <p>In plant cells the wall resists expansion, generating a <b>pressure potential</b> (turgor, Ψp), so Ψcell = Ψs + Ψp. Tissue placed in a solution of higher Ψ gains water and mass;
      in lower Ψ it loses water and eventually plasmolyses. Where mass does not change, the solution is <b>isotonic</b> with the tissue and Ψtissue = Ψsolution.</p>
      <p>Animal cells have no wall. Red blood cells behave as osmometers: in hypotonic saline they swell into spheres and burst (<b>haemolysis</b>), releasing haemoglobin;
      in hypertonic saline they shrink and become <b>crenated</b>. The NaCl concentration causing 50 % haemolysis (normally ≈ 0.40–0.45 %) is used clinically as the <b>osmotic fragility</b> test.</p>`,
    concepts: [
      ['Water potential (Ψ)', 'Potential energy of water per unit volume relative to pure water (Ψ = 0); solutes and tension make it negative. Units: MPa.'],
      ['Isotonic point', 'Solution concentration giving zero net mass change — its Ψ equals the tissue Ψ.'],
      ['Plasmolysis', 'Protoplast shrinks away from the cell wall when Ψp falls to zero in a hypertonic solution.'],
      ['Haemolysis / crenation', 'Rupture of red cells in hypotonic solution / shrinking with spiky outline in hypertonic solution.'],
      ['Osmotic fragility', 'NaCl concentration at which 50 % of red cells lyse; increased in hereditary spherocytosis.'],
      ['SA:V ratio', 'Surface area divided by volume; falls as 6/L for a cube of side L, so large cells cannot rely on diffusion alone.'],
    ],
    equipment: ['Potato, cork borer (8 mm), scalpel, tile, ruler', '1.0 M sucrose stock, distilled water, 10 mL and 25 mL measuring cylinders, 6 beakers', 'Balance (±0.01 g), paper towels, timer, cling film',
      'Heparinised sheep blood (or synthetic substitute), NaCl series 0–3 %, test tubes, centrifuge, spectrophotometer (540 nm), microscope with camera',
      'Agar cubes (1, 2, 3 cm) containing phenolphthalein, 0.1 M NaOH, scalpel, ruler'],
    safety: ['Scalpels and cork borers are sharp: cut away from your hand on a tile.', 'Treat blood as potentially infectious: gloves, no mouth pipetting, disinfect spills, dispose as clinical waste.', '0.1 M NaOH is an irritant — wear eye protection and gloves.'],
    simNote: 'Data are generated from physical models (water-potential equilibrium with first-order kinetics, Boyle–van \'t Hoff red-cell volume with a normal distribution of critical haemolytic volumes, and erfc diffusion) with biological variation and measurement noise. Every run is different.',
  },
  references: [
    { cite: 'Nobel PS (2009). Physicochemical and Environmental Plant Physiology, 4th ed. Academic Press — Ch. 2 (water potential, van \'t Hoff relation, Boyle–van \'t Hoff relation).' },
    { cite: 'Taiz L, Zeiger E, Møller IM, Murphy A (2015). Plant Physiology and Development, 6th ed. Sinauer — Ch. 3 Water and plant cells.' },
    { cite: 'Kedem O, Katchalsky A (1958). Thermodynamic analysis of the permeability of biological membranes to non-electrolytes. Biochim Biophys Acta 27:229–246.', url: 'https://doi.org/10.1016/0006-3002(58)90330-5' },
    { cite: 'Parpart AK, Lorenz PB, Parpart ER, Gregg JR, Chase AM (1947). The osmotic resistance (fragility) of human red cells. J Clin Invest 26:636–640.', url: 'https://doi.org/10.1172/JCI101847' },
    { cite: 'Bain BJ, Bates I, Laffan MA (2017). Dacie and Lewis Practical Haematology, 12th ed. Elsevier — Osmotic fragility test.' },
    { cite: 'Crank J (1975). The Mathematics of Diffusion, 2nd ed. Oxford University Press — Ch. 2 (diffusion into a semi-infinite medium, erfc solution).' },
    { cite: 'Urry LA, et al. (2021). Campbell Biology, 12th ed. Pearson — Ch. 7 Membrane structure and function; Ch. 36 Water potential.' },
  ],

  initialState() {
    const seed = Math.floor(Math.random() * 1e9); const R = rng(seed);
    return { seed,
      tissue: { psiF: -(0.62 + R() * 0.16), psiP0: 0.25, eps: 4, b: 0.4, tau: 60 + R() * 20 },
      vc: 1.65 + (R() - 0.5) * 0.06,
      predict: null, dil: {}, cores: null, inc: null, rows: null, iso: null, psi: null,
      rbc: null, A: null, lambda: null, view: {}, frag: null, cubes: null, rbcTube: 8 };
  },

  steps: [
    { id: 'predict', title: 'Predict the direction of water movement', action: 'predict',
      text: 'Before the experiment: predict what happens to a potato core in <b>distilled water</b> and in <b>1.0 M sucrose</b>.',
      validate: (p) => p.water !== 'gain' ? 'Pure water has Ψ = 0, higher than the cell sap (negative Ψ), so water enters the tissue and its mass increases.' : p.sucrose !== 'lose' ? '1.0 M sucrose has Ψ ≈ −2.5 MPa, lower than the tissue, so water leaves and mass decreases.' : null,
      onDone: (p, s) => { s.predict = p; }, success: 'Water moves from higher (less negative) to lower (more negative) water potential.' },
    { id: 'dilute', target3d: 'stock', title: 'Prepare the sucrose dilution series', action: 'dilute',
      text: `Make <b>${VTOT} mL</b> of each concentration (0, 0.2, 0.4, 0.6, 0.8, 1.0 M) from the <b>1.0 M stock</b> and distilled water. Enter the volumes and prepare.`,
      hint: 'C1V1 = C2V2: stock volume = C2 × 20 mL / 1.0 M; water = 20 mL − stock volume.',
      validate: (p) => {
        for (const c of CONCS) { const d = p.dil[c] || {}; const sv = +d.s, wv = +d.w; if (!Number.isFinite(sv) || !Number.isFinite(wv) || d.s === '' || d.w === '') return `Enter both volumes for ${c} M.`; if (Math.abs(sv - (c * VTOT) / STOCK) > 0.05) return `${c} M: stock volume should be ${(c * VTOT / STOCK).toFixed(1)} mL (C1V1 = C2V2).`; if (Math.abs(sv + wv - VTOT) > 0.05) return `${c} M: the two volumes must add up to ${VTOT} mL.`; }
        return null;
      }, onDone: (p, s) => { s.prepared = true; }, success: 'Dilution series ready: 0, 0.2, 0.4, 0.6, 0.8 and 1.0 M sucrose, 20 mL each.' },
    { id: 'cores', target3d: 'potato', title: 'Cut, trim, blot and weigh the potato cores', action: 'cores',
      text: 'Cut cores with the <b>8 mm cork borer</b>, trim them to the <b>same length</b> and remove the skin, prepare <b>3 replicates</b> per concentration, blot and weigh each core.',
      hint: 'Equal size gives equal surface area; replicates let you calculate a mean and standard deviation.',
      validate: (p) => p.trim !== 'equal' ? 'Trim all cores to the same length (30 mm) and remove the skin — different sizes have different surface area and initial mass.' : p.reps < 3 ? 'Use at least 3 replicates per concentration so you can judge variability (mean ± SD).' : !p.blot ? 'Blot the cores before the initial weighing — surface water adds mass that will later disappear.' : null,
      onDone: (p, s) => { const R = rng(s.seed + 11); s.cores = { reps: p.reps, m0: CONCS.map(() => Array.from({ length: p.reps }, () => +(1.63 + gauss(R) * 0.05).toFixed(2))) }; },
      success: (s) => `${s.cores.reps * 6} cores (8 mm × 30 mm) weighed: mean initial mass ${mean(s.cores.m0.flat()).toFixed(2)} g.` },
    { id: 'immerse', target3d: 'beakers', title: 'Immerse the cores and incubate', action: 'immerse',
      text: 'Place each set of cores in its beaker, <b>cover</b> the beakers and choose the incubation time.',
      validate: (p) => !p.cover && p.t >= 120 ? 'Cover the beakers — over long incubations evaporation concentrates the solutions and changes their water potential.' : p.t < 60 ? { warn: '20 min is far from equilibrium: mass changes will be small and differences hard to detect. The isotonic point can still be estimated, but use ≥ 60 min if you can.' } : null,
      onDone: (p, s) => { s.inc = { t: p.t, cover: p.cover }; }, success: (s) => `Cores incubated for ${TIMES[s.inc.t]}${s.inc.cover ? ', beakers covered' : ''}.` },
    { id: 'weigh', target3d: 'balance', title: 'Blot and re-weigh the cores', action: 'weigh',
      text: 'Remove the cores, <b>blot them in the same way</b> as before and weigh each one. The table fills with your data.',
      validate: (p) => !p.blot ? 'Blot the cores the same way as at the start: the solution clinging to the surface would add mass and hide water loss.' : null,
      onDone: (p, s) => {
        const R = rng(s.seed + 23); const t = s.tissue; const fr = 1 - Math.exp(-s.inc.t / t.tau);
        s.rows = CONCS.map((c, i) => s.cores.m0[i].map((m0) => {
          const tis = { ...t, psiF: t.psiF + gauss(R) * 0.025 };
          const v = tissueEq(tis, psiSolution(c * (!s.inc.cover && s.inc.t >= 120 ? 1.08 : 1)));
          const rel = ((v - 1) / 1.08) * fr; const m1 = m0 * (1 + rel) + gauss(R) * 0.006;
          return { m0, m1: +m1.toFixed(2) };
        }));
        s.rows.forEach((reps, i) => reps.forEach((r, k) => { r.pct = +(((r.m1 - r.m0) / r.m0) * 100).toFixed(1); }));
      },
      success: 'Final masses recorded — percentage changes are in the table.' },
    { id: 'iso', target3d: 'laptop', title: 'Find the isotonic sucrose concentration', action: 'iso',
      text: 'Plot mean % mass change against sucrose concentration and read where the line crosses <b>0 %</b>. Enter the isotonic concentration.',
      hint: 'Find the two concentrations between which the mean changes sign and interpolate linearly.',
      validate: (p, s) => { const z = zeroCross(CONCS.map((c, i) => [c, mean(s.rows[i].map((r) => r.pct))])); if (z == null) return 'Your data never cross 0 % — check the table.'; return Math.abs(p.c - z) > 0.04 ? `Read the crossing point again: between the two concentrations where the mean changes sign (your data cross at about ${z.toFixed(2)} M is expected if you interpolate).` : null; },
      onDone: (p, s) => { s.iso = p.c; }, success: (s) => `Isotonic point ≈ ${s.iso.toFixed(2)} M sucrose.` },
    { id: 'psi', target3d: 'laptop', title: 'Calculate the water potential of the tissue', action: 'psi',
      text: 'At the isotonic point Ψtissue = Ψsolution = −iCRT. Calculate Ψ in <b>MPa</b> (i = 1, R = 0.008314 L MPa mol⁻¹ K⁻¹, T = 298 K).',
      hint: 'Ψ = −1 × C × 0.008314 × 298 ≈ −2.48 × C MPa. It must be negative.',
      validate: (p, s) => { const want = psiSolution(s.iso); return p.psi > 0 ? 'Water potential of a solution is negative (pure water = 0).' : Math.abs(p.psi - want) > 0.06 ? `Recalculate: −1 × ${s.iso.toFixed(2)} mol L⁻¹ × 0.008314 × 298 K.` : null; },
      onDone: (p, s) => { s.psi = p.psi; }, success: (s) => `Ψ(potato) ≈ ${s.psi.toFixed(2)} MPa — published values for potato tuber are about −0.6 to −0.9 MPa.` },
    { id: 'rbc', target3d: 'rack', title: 'Red blood cells in a saline series', action: 'rbc',
      text: `Add <b>50 µL</b> of blood to each of the ten tubes (NaCl ${NACL.join(', ')} %), mix, stand <b>30 min</b> at room temperature, then centrifuge.`,
      validate: (p) => p.mix === 'vortex' ? 'Do not vortex: shear forces lyse fragile red cells mechanically and give false haemolysis. Mix by gentle inversion.' : !p.wait ? 'Let the tubes stand for 30 min so that the cells reach osmotic equilibrium before centrifuging.' : !p.spin ? 'Centrifuge so that intact cells and ghosts form a pellet — only released haemoglobin stays in the supernatant.' : null,
      onDone: (p, s) => { s.rbc = { done: true }; }, success: 'Tubes centrifuged: red supernatant in the low-salt tubes, clear supernatant with a red pellet in the others.' },
    { id: 'read', target3d: 'spectro', title: 'Measure released haemoglobin', action: 'read',
      text: 'Choose the wavelength, blank the spectrophotometer, then read the <b>supernatant absorbance</b> of every tube. The 0 % tube (distilled water) is 100 % haemolysis.',
      validate: (p) => ![415, 540, 576].includes(p.lambda) ? `At ${p.lambda} nm oxyhaemoglobin absorbs very little. Use one of its absorption peaks (415 nm Soret band, or 540/576 nm).` : !p.blank ? 'Blank the instrument with 0.9 % NaCl (no blood) first.' : null,
      onDone: (p, s) => { const R = rng(s.seed + 47); s.lambda = p.lambda; const top = p.lambda === 415 ? 1.6 : p.lambda === 576 ? 1.0 : A100; s.A = NACL.map((c) => +Math.max(0, hemolysis(c, s.vc) * top + 0.012 + gauss(R) * 0.01).toFixed(3)); },
      success: 'Absorbances recorded — % haemolysis = A(tube) / A(0 % tube) × 100.' },
    { id: 'view', target3d: 'scope', title: 'Look at the cells', action: 'view',
      text: 'Examine a drop from the <b>0.30 %</b>, <b>0.90 %</b> and <b>3.0 %</b> tubes under the microscope and describe each.',
      validate: (p) => p.v030 !== 'ghost' ? '0.30 % NaCl is strongly hypotonic: nearly all cells have swollen and burst, leaving faint empty membranes (ghosts).' : p.v090 !== 'normal' ? '0.90 % NaCl is isotonic: cells keep their biconcave disc shape with a pale centre.' : p.v300 !== 'crenated' ? '3.0 % NaCl is hypertonic: water leaves, cells shrink and develop spiky projections (crenation).' : null,
      onDone: (p, s) => { s.view = p; }, success: 'Hypotonic → swelling and lysis; isotonic → biconcave discs; hypertonic → crenation.' },
    { id: 'frag', target3d: 'laptop', title: 'Determine the osmotic fragility', action: 'frag',
      text: 'Plot % haemolysis against NaCl % and read the concentration giving <b>50 % haemolysis</b>.',
      hint: 'Interpolate between the two tubes either side of 50 %.',
      validate: (p, s) => { const H = s.A.map((a) => (a / s.A[0]) * 100); let z = null; for (let i = 0; i < NACL.length - 1; i++) if (H[i] >= 50 && H[i + 1] < 50) z = NACL[i] + ((H[i] - 50) * (NACL[i + 1] - NACL[i])) / (H[i] - H[i + 1]); return z == null ? 'Check the table — find where haemolysis falls below 50 %.' : Math.abs(p.c - z) > 0.03 ? `Read the 50 % point again: interpolate between the two tubes that bracket 50 % (≈ ${z.toFixed(2)} % from your data).` : null; },
      onDone: (p, s) => { s.frag = p.c; }, success: (s) => `50 % haemolysis at ≈ ${s.frag.toFixed(2)} % NaCl — normal range ≈ 0.40–0.45 %.` },
    { id: 'cubes', target3d: 'cubes', title: 'Diffusion into agar cubes', action: 'cubes',
      text: 'Immerse the 1, 2 and 3 cm agar cubes (with phenolphthalein) in 0.1 M NaOH, wait, cut them in half and <b>measure the pink rim</b>. Then calculate the % of each cube’s volume that turned pink.',
      hint: 'Unpigmented core side = L − 2x. % coloured = 100 × [1 − ((L − 2x)/L)³].',
      validate: (p, s) => { if (!p.t) return 'Choose an immersion time and start the timer.'; const x = front(p.t * 60); if (Math.abs(p.x - x) > 0.6) return `Measure again on the cut face: the pink rim is ${x < p.x ? 'narrower' : 'wider'} than ${p.x} mm.`; for (let i = 0; i < 3; i++) { const want = colouredPct(CUBES[i], p.x); if (Math.abs(p.pct[i] - want) > 3) return `${CUBES[i] / 10} cm cube: with x = ${p.x} mm, % coloured = 100 × [1 − ((${CUBES[i]} − ${(2 * p.x).toFixed(1)})/${CUBES[i]})³] ≈ ${want.toFixed(0)} %.`; } return p.concl !== 'sav' ? 'Look at your numbers: the smallest cube (highest SA:V) was almost completely penetrated in the same time.' : null; },
      onDone: (p, s) => { s.cubes = { ...p, xTrue: front(p.t * 60) }; }, success: (s) => `Pink rim ≈ ${s.cubes.x} mm in ${s.cubes.t} min. % coloured: ${s.cubes.pct.map((v) => v.toFixed(0)).join(' / ')} % for 1 / 2 / 3 cm — diffusion is efficient only over short distances (high SA:V).` },
  ],

  mount(ctx, ws) {
    const { h } = ctx;
    const S = ctx.state;
    const act = (a, p) => { ctx.act(a, p); ctx.save(); refresh(); };
    const sel = (opts, ph) => h('select', { class: 'vl-select' }, h('option', { value: '' }, ph), ...opts.map(([v, t]) => h('option', { value: v }, t)));
    const num = (ph, w = '6rem', step = 'any') => h('input', { class: 'vl-input', type: 'number', step, placeholder: ph, style: { width: w } });
    const card = (title, ...kids) => h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, title), ...kids);

    // A. predict
    const pW = sel([['gain', 'gains mass (water enters)'], ['lose', 'loses mass (water leaves)'], ['same', 'no change']], 'In distilled water the core…');
    const pS = sel([['gain', 'gains mass (water enters)'], ['lose', 'loses mass (water leaves)'], ['same', 'no change']], 'In 1.0 M sucrose the core…');
    const pBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!pW.value || !pS.value) return ctx.feedback('warn', 'Answer both.'); act('predict', { water: pW.value, sucrose: pS.value }); } }, 'Submit prediction');
    // dilution table
    const dilIns = {};
    const dilTable = h('table', { class: 'vl-table' }, h('thead', null, h('tr', null, ['Sucrose (M)', 'Stock 1.0 M (mL)', 'Water (mL)'].map((t) => h('th', null, t)))),
      h('tbody', null, CONCS.map((c) => { const s = num('mL', '5.5rem'), w = num('mL', '5.5rem'); dilIns[c] = { s, w }; return h('tr', null, h('td', { class: 'num' }, c.toFixed(1)), h('td', null, s), h('td', null, w)); })));
    const dilBtn = h('button', { class: 'vl-btn sm primary', onclick: () => api.prepare() }, 'Prepare solutions');
    // cores
    const trimSel = sel([['equal', 'Trim all cores to 30 mm and remove skin'], ['asis', 'Use the cores as cut']], 'Core size…');
    const repSel = sel([['1', '1 core per concentration'], ['3', '3 cores per concentration']], 'Replicates…');
    const blot1 = h('input', { type: 'checkbox' });
    const coreBtn = h('button', { class: 'vl-btn sm primary', onclick: () => api.cutCores() }, 'Cut & weigh cores');
    // immerse
    const tSel = sel(Object.entries(TIMES), 'Incubation time…');
    const cover = h('input', { type: 'checkbox' });
    const immBtn = h('button', { class: 'vl-btn sm primary', onclick: () => api.immerse() }, 'Immerse & start timer');
    const blot2 = h('input', { type: 'checkbox' });
    const wBtn = h('button', { class: 'vl-btn sm primary', onclick: () => api.weigh() }, 'Remove & weigh');
    const dataBox = h('div', { class: 'vl-table-wrap' });
    const isoIn = num('M'); const isoBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (isoIn.value === '') return; act('iso', { c: +isoIn.value }); } }, 'Submit');
    const psiIn = num('MPa'); const psiBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (psiIn.value === '') return; act('psi', { psi: +psiIn.value }); } }, 'Submit');
    // RBC
    const mixSel = sel([['invert', 'Invert gently 5 times'], ['vortex', 'Vortex 10 s']], 'Mixing…');
    const waitChk = h('input', { type: 'checkbox' }); const spinChk = h('input', { type: 'checkbox' });
    const rbcBtn = h('button', { class: 'vl-btn sm primary', onclick: () => api.runRBC() }, 'Add blood & process');
    const lamSel = sel([['415', '415 nm'], ['540', '540 nm'], ['600', '600 nm'], ['700', '700 nm']], 'Wavelength…');
    const blankChk = h('input', { type: 'checkbox' });
    const readBtn = h('button', { class: 'vl-btn sm primary', onclick: () => api.read() }, 'Read all tubes');
    const rbcBox = h('div', { class: 'vl-table-wrap' });
    // microscope
    const VIEW = 300;
    const cv = h('canvas', { width: VIEW, height: VIEW, class: 'vl-canvas', style: { width: '100%', maxWidth: VIEW + 'px', aspectRatio: '1', borderRadius: '50%', display: 'block', margin: '0 auto', background: '#111' }, 'aria-label': 'Red blood cells under the microscope' });
    const tubeSel = h('select', { class: 'vl-select', onchange: (e) => api.viewTube(+e.target.value) }, NACL.map((c, i) => h('option', { value: i }, `Tube ${i + 1}: ${c.toFixed(2)} % NaCl`)));
    const morph = [['ghost', 'Ghosts — swollen, burst, empty membranes'], ['sphere', 'Swollen spheres, most intact'], ['normal', 'Biconcave discs, pale centre'], ['crenated', 'Shrunken, spiky (crenated)']];
    const v1 = sel(morph, '0.30 % NaCl…'), v2 = sel(morph, '0.90 % NaCl…'), v3 = sel(morph, '3.0 % NaCl…');
    const viewBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (!v1.value || !v2.value || !v3.value) return ctx.feedback('warn', 'Describe all three.'); act('view', { v030: v1.value, v090: v2.value, v300: v3.value }); } }, 'Submit descriptions');
    const fragIn = num('% NaCl'); const fragBtn = h('button', { class: 'vl-btn sm', onclick: () => { if (fragIn.value === '') return; act('frag', { c: +fragIn.value }); } }, 'Submit');
    // cubes
    const cubeT = sel([['5', '5 min'], ['10', '10 min'], ['15', '15 min']], 'Immersion time…');
    const cubeBtn = h('button', { class: 'vl-btn sm', onclick: () => api.cubesStart() }, 'Immerse & cut');
    const ccv = h('canvas', { width: 420, height: 170, class: 'vl-canvas', style: { width: '100%', maxWidth: '420px', display: 'block', background: '#f8fafc', borderRadius: '8px' }, 'aria-label': 'Cut faces of the agar cubes with a millimetre ruler' });
    const xIn = num('mm'); const pctIns = CUBES.map((L) => num(`${L / 10} cm %`, '5.5rem'));
    const conclSel = sel([['sav', 'Smaller cubes (higher SA:V) are penetrated more completely in the same time'], ['big', 'Larger cubes absorb faster because they have more surface'], ['same', 'All cubes are penetrated to the same %']], 'Conclusion…');
    const cubeSub = h('button', { class: 'vl-btn sm primary', onclick: () => { if (!S.cubeT) return ctx.feedback('warn', 'Immerse the cubes first.'); if (xIn.value === '' || pctIns.some((i) => i.value === '') || !conclSel.value) return ctx.feedback('warn', 'Enter the rim width, the three percentages and a conclusion.'); act('cubes', { t: S.cubeT, x: +xIn.value, pct: pctIns.map((i) => +i.value), concl: conclSel.value }); } }, 'Submit');

    const row = (...k) => h('div', { class: 'vl-row', style: { flexWrap: 'wrap', gap: '.35rem', alignItems: 'center' } }, ...k);
    const chk = (el, t) => h('label', { class: 'vl-small', style: { display: 'inline-flex', gap: '.3rem', alignItems: 'center' } }, el, t);
    const status = h('div', { class: 'vl-small vl-muted' });
    ws.append(h('div', { class: 'vl-ws-toolbar' }, h('b', { class: 'vl-small' }, 'Osmosis & diffusion bench'), h('span', { class: 'grow' }), status),
      h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
        h('div', { class: 'vl-col' },
          card('A · Prediction', h('div', { class: 'vl-col', style: { gap: '.35rem' } }, pW, pS, pBtn)),
          card('A · Sucrose series (20 mL each, from 1.0 M stock)', h('div', { class: 'vl-table-wrap' }, dilTable), dilBtn),
          card('A · Potato cores', h('div', { class: 'vl-col', style: { gap: '.35rem' } }, trimSel, repSel, chk(blot1, 'Blot each core on paper towel before weighing'), coreBtn)),
          card('A · Incubation', row(tSel, chk(cover, 'Cover beakers with cling film'), immBtn), h('div', { class: 'vl-sep' }), row(chk(blot2, 'Blot each core the same way'), wBtn)),
          card('A · Results', dataBox, row(h('span', { class: 'vl-small' }, 'Isotonic concentration'), isoIn, isoBtn), row(h('span', { class: 'vl-small' }, 'Ψ(potato)'), psiIn, psiBtn))),
        h('div', { class: 'vl-col' },
          card('B · Red blood cells', row(mixSel, chk(waitChk, 'Stand 30 min'), chk(spinChk, 'Centrifuge 1000 g, 5 min')), rbcBtn, h('div', { class: 'vl-sep' }), row(lamSel, chk(blankChk, 'Blank with 0.9 % NaCl (no blood)'), readBtn), rbcBox, row(h('span', { class: 'vl-small' }, '50 % haemolysis at'), fragIn, fragBtn)),
          card('B · Microscope (400×, camera crop 120 µm)', cv, tubeSel, h('div', { class: 'vl-col', style: { gap: '.35rem', marginTop: '.4rem' } }, v1, v2, v3, viewBtn)),
          card('C · Agar cubes in 0.1 M NaOH', row(cubeT, cubeBtn), ccv, row(h('span', { class: 'vl-small' }, 'Pink rim x'), xIn), row(...pctIns), conclSel, cubeSub)))));

    /* ---------- drawing ---------- */
    const g = cv.getContext('2d');
    function drawCells() {
      const i = S.rbcTube; const c = NACL[i]; g.clearRect(0, 0, VIEW, VIEW);
      g.save(); g.beginPath(); g.arc(VIEW / 2, VIEW / 2, VIEW / 2 - 1, 0, 6.2832); g.clip();
      const lysed = hemolysis(c, S.vc); const vr = Math.min(rbcVrel(c), 1.9);
      g.fillStyle = lysed > 0.5 ? `rgba(240,${200 - lysed * 40},${200 - lysed * 40},1)` : '#f6efe6'; g.fillRect(0, 0, VIEW, VIEW);
      if (!S.rbc) { g.fillStyle = '#888'; g.font = '600 13px system-ui'; g.textAlign = 'center'; g.fillText('Process the blood tubes first', VIEW / 2, VIEW / 2); g.restore(); return; }
      const R = rng(S.seed + i * 101); const pxum = VIEW / 120;
      for (let k = 0; k < 70; k++) {
        const x = R() * VIEW, y = R() * VIEW; const isLysed = R() < lysed; const crenate = vr < 0.85;
        const dia = 7.8 * pxum * (vr > 1 ? Math.min(1, 0.72 + 0.28 / vr) * Math.cbrt(vr) * 0.95 : Math.cbrt(vr) * 1.02);
        g.save(); g.translate(x, y);
        if (isLysed) { g.strokeStyle = 'rgba(190,120,120,.35)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, dia / 2 * 1.05, 0, 6.2832); g.stroke(); }
        else if (crenate) {
          const n = 12 + Math.floor(R() * 6); g.beginPath();
          for (let a = 0; a <= n * 2; a++) { const ang = (a / (n * 2)) * 6.2832; const rr = (dia / 2) * (a % 2 ? 0.82 : 1.06); a ? g.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr) : g.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
          g.closePath(); g.fillStyle = '#b8323a'; g.fill();
        } else {
          const grd = g.createRadialGradient(0, 0, 0, 0, 0, dia / 2);
          const pale = vr > 1.25 ? 0 : 0.55 * (1.25 - vr) / 0.25; // swollen cells lose the pale centre
          grd.addColorStop(0, `rgba(205,70,75,${1 - Math.min(0.55, pale)})`); grd.addColorStop(0.45, `rgba(200,60,65,${1 - Math.min(0.5, pale * 0.9)})`); grd.addColorStop(0.8, '#b52f37'); grd.addColorStop(1, '#a3262e');
          g.fillStyle = grd; g.beginPath(); g.arc(0, 0, dia / 2, 0, 6.2832); g.fill();
        }
        g.restore();
      }
      g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(VIEW / 2 - 30, VIEW - 40, 60, 22); g.fillStyle = '#fff'; g.fillRect(VIEW / 2 - 10 * pxum / 2, VIEW - 26, 10 * pxum, 3); g.font = '700 10px system-ui'; g.textAlign = 'center'; g.fillText('10 µm', VIEW / 2, VIEW - 29);
      g.restore();
    }
    const cg = ccv.getContext('2d');
    function drawCubes() {
      cg.clearRect(0, 0, 420, 170); const px = 3.6; // px per mm
      if (!S.cubeT) { cg.fillStyle = '#64748b'; cg.font = '600 13px system-ui'; cg.textAlign = 'center'; cg.fillText('Immerse the cubes, then cut them in half to see the cut faces', 210, 85); return; }
      const x = front(S.cubeT * 60); let ox = 14;
      CUBES.forEach((L) => {
        const s = L * px, y0 = 120 - s;
        cg.fillStyle = '#fbe7f0'; cg.fillRect(ox, y0, s, s);
        const inner = Math.max(0, L - 2 * x) * px;
        cg.fillStyle = '#e0368f'; cg.fillRect(ox, y0, s, s);
        // soft front
        const fade = 0.5 * px;
        if (inner > 0) { cg.fillStyle = 'rgba(246,239,226,.6)'; cg.fillRect(ox + (s - inner) / 2 - fade, y0 + (s - inner) / 2 - fade, inner + 2 * fade, inner + 2 * fade); cg.fillStyle = '#f6efe2'; cg.fillRect(ox + (s - inner) / 2, y0 + (s - inner) / 2, inner, inner); }
        cg.strokeStyle = '#94a3b8'; cg.strokeRect(ox, y0, s, s);
        cg.fillStyle = '#334155'; cg.font = '700 11px system-ui'; cg.textAlign = 'center'; cg.fillText(`${L / 10} cm`, ox + s / 2, y0 - 5);
        // ruler under cube
        cg.strokeStyle = '#475569'; cg.lineWidth = 1; cg.beginPath(); cg.moveTo(ox, 126); cg.lineTo(ox + s, 126); cg.stroke();
        for (let m = 0; m <= L; m++) { const tx = ox + m * px; cg.beginPath(); cg.moveTo(tx, 126); cg.lineTo(tx, 126 + (m % 10 === 0 ? 10 : m % 5 === 0 ? 7 : 4)); cg.stroke(); if (m % 5 === 0) { cg.font = '9px system-ui'; cg.fillText(String(m), tx, 148); } }
        ox += s + 26;
      });
      cg.fillStyle = '#64748b'; cg.font = '10px system-ui'; cg.textAlign = 'left'; cg.fillText(`Cut faces after ${S.cubeT} min · ruler in mm`, 14, 165);
    }
    function refresh() {
      dataBox.innerHTML = '';
      if (S.cores) {
        const reps = S.cores.reps;
        dataBox.append(h('table', { class: 'vl-table' }, h('thead', null, h('tr', null, ['Sucrose (M)', 'Ψ solution (MPa)', ...Array.from({ length: reps }, (_, k) => `Core ${k + 1} m0→m1 (g)`), 'Mean % change', 'SD'].map((t) => h('th', null, t)))),
          h('tbody', null, CONCS.map((c, i) => {
            const rs = S.rows?.[i]; const pcts = rs ? rs.map((r) => r.pct) : null;
            return h('tr', null, h('td', { class: 'num' }, c.toFixed(1)), h('td', { class: 'num' }, psiSolution(c).toFixed(2)),
              ...S.cores.m0[i].map((m0, k) => h('td', { class: 'num' }, rs ? `${m0.toFixed(2)} → ${rs[k].m1.toFixed(2)}` : m0.toFixed(2))),
              h('td', { class: 'num' }, pcts ? (mean(pcts) > 0 ? '+' : '') + mean(pcts).toFixed(1) : '—'), h('td', { class: 'num' }, pcts ? sd(pcts).toFixed(1) : '—'));
          }))));
      } else dataBox.append(h('p', { class: 'vl-small vl-muted' }, 'No cores weighed yet.'));
      rbcBox.innerHTML = '';
      rbcBox.append(h('table', { class: 'vl-table' }, h('thead', null, h('tr', null, ['Tube', 'NaCl (%)', 'Tonicity', S.lambda ? `A${S.lambda}` : 'A', '% haemolysis'].map((t) => h('th', null, t)))),
        h('tbody', null, NACL.map((c, i) => h('tr', null, h('td', { class: 'num' }, i + 1), h('td', { class: 'num' }, c.toFixed(2)), h('td', { class: 'vl-small' }, c < 0.85 ? 'hypotonic' : c <= 0.95 ? 'isotonic' : 'hypertonic'),
          h('td', { class: 'num' }, S.A ? S.A[i].toFixed(3) : '—'), h('td', { class: 'num' }, S.A ? ((S.A[i] / S.A[0]) * 100).toFixed(0) : '—'))))));
      tubeSel.value = String(S.rbcTube);
      status.textContent = `${S.rows ? 'Potato data ✓ · ' : ''}${S.A ? 'Haemolysis data ✓ · ' : ''}${S.cubes ? 'Cubes ✓' : ''}`;
      drawCells(); drawCubes();
    }

    const api = {
      prepare() { const dil = {}; CONCS.forEach((c) => { dil[c] = { s: dilIns[c].s.value, w: dilIns[c].w.value }; }); S.dil = dil; if (ctx.act('dilute', { dil })) ctx.record('Sucrose series prepared', Object.fromEntries(CONCS.map((c) => [c + ' M', `${dil[c].s} + ${dil[c].w} mL`]))); ctx.save(); refresh(); },
      fillDilution() { CONCS.forEach((c) => { const s = (c * VTOT) / STOCK; dilIns[c].s.value = s.toFixed(1); dilIns[c].w.value = (VTOT - s).toFixed(1); }); },
      cutCores() { if (!trimSel.value || !repSel.value) return ctx.feedback('warn', 'Choose the core size and number of replicates.'); act('cores', { trim: trimSel.value, reps: +repSel.value, blot: blot1.checked }); if (S.cores) ctx.record('Cores weighed', { n: S.cores.reps * 6 }); },
      immerse() { if (!tSel.value) return ctx.feedback('warn', 'Choose the incubation time.'); act('immerse', { t: +tSel.value, cover: cover.checked }); },
      weigh() { act('weigh', { blot: blot2.checked }); if (S.rows) ctx.record('Final masses', Object.fromEntries(CONCS.map((c, i) => [c + ' M', mean(S.rows[i].map((r) => r.pct)).toFixed(1) + ' %']))); },
      runRBC() { if (!mixSel.value) return ctx.feedback('warn', 'Choose how to mix.'); act('rbc', { mix: mixSel.value, wait: waitChk.checked, spin: spinChk.checked }); },
      read() { if (!lamSel.value) return ctx.feedback('warn', 'Choose a wavelength.'); act('read', { lambda: +lamSel.value, blank: blankChk.checked }); if (S.A) ctx.record(`A${S.lambda} read`, Object.fromEntries(NACL.map((c, i) => [c + ' %', S.A[i]]))); },
      viewTube(i) { S.rbcTube = i; ctx.save(); drawCells(); },
      cubesStart() { if (!cubeT.value) return ctx.feedback('warn', 'Choose the immersion time.'); S.cubeT = +cubeT.value; ctx.feedback('info', `Cubes immersed for ${S.cubeT} min, removed, blotted and cut in half. Measure the pink rim on the cut faces.`, 'Cut faces ready'); ctx.record('Agar cubes immersed', { minutes: S.cubeT }); ctx.save(); refresh(); },
      els: { pW, pS, pBtn, trimSel, repSel, blot1, tSel, cover, blot2, mixSel, waitChk, spinChk, lamSel, blankChk, isoIn, psiIn, fragIn, v1, v2, v3, cubeT, xIn, pctIns, conclSel, cubeSub, viewBtn, isoBtn, psiBtn, fragBtn, dilBtn },
      cv, ccv,
      focus(el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.focus({ preventScroll: true }); },
    };
    refresh();
    return { update: refresh, api };
  },

  get bench3d() { return bench3d; },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const a = h('div'), b = h('div'), c = h('div');
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Potato: % mass change vs sucrose'), a,
        h('p', { class: 'vl-small' }, S.iso != null ? `Isotonic ≈ ${S.iso.toFixed(2)} M → Ψ ≈ ${psiSolution(S.iso).toFixed(2)} MPa.` : 'Complete Part A to see the analysis.')),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Red cells: osmotic fragility curve'), b,
        h('p', { class: 'vl-small' }, S.frag != null ? `50 % haemolysis at ≈ ${S.frag.toFixed(2)} % NaCl (normal ≈ 0.40–0.45 %).` : 'Complete Part B to see the curve.'))));
    if (S.rows) {
      const pts = CONCS.map((cc, i) => [cc, mean(S.rows[i].map((r) => r.pct))]);
      const sdPts = CONCS.flatMap((cc, i) => { const m = mean(S.rows[i].map((r) => r.pct)), e = sd(S.rows[i].map((r) => r.pct)); return [[cc, m - e], [cc, m + e]]; });
      charts.lineChart(a, { series: [{ name: 'Mean % change', points: pts, color: '#22d3ee', markers: true }, { name: '± SD range', points: sdPts, color: '#94a3b8', line: false, markers: true, r: 2 }], x: { label: 'Sucrose (mol L⁻¹)', min: 0, max: 1 }, y: { label: 'Mass change (%)' }, height: 280, hlines: [{ v: 0, label: '0 %' }] });
    }
    if (S.A) charts.lineChart(b, { series: [{ name: '% haemolysis', points: NACL.filter((x) => x <= 1).map((x, i) => [x, (S.A[i] / S.A[0]) * 100]), color: '#f87171', markers: true }], x: { label: 'NaCl (% w/v)', min: 0, max: 1 }, y: { label: 'Haemolysis (%)', min: 0, max: 110 }, height: 280 });
    el.append(h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Agar cubes: surface area, volume and diffusion'), c));
    const xx = S.cubes?.x ?? front(600);
    c.append(h('div', { class: 'vl-table-wrap' }, h('table', { class: 'vl-table' }, h('thead', null, h('tr', null, ['Cube side (cm)', 'Surface area (cm²)', 'Volume (cm³)', 'SA:V (cm⁻¹)', `% coloured (x = ${xx.toFixed(1)} mm)`].map((t) => h('th', null, t)))),
      h('tbody', null, CUBES.map((L) => { const l = L / 10; return h('tr', null, h('td', { class: 'num' }, l), h('td', { class: 'num' }, 6 * l * l), h('td', { class: 'num' }, l ** 3), h('td', { class: 'num' }, (6 / l).toFixed(1)), h('td', { class: 'num' }, colouredPct(L, xx).toFixed(0))); })))));
    return {
      csv: () => ({ filename: 'lab10-osmosis.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 10 (water-potential, Boyle–van \'t Hoff and diffusion models)'],
        ['part', 'condition', 'replicate', 'initial_g', 'final_g', 'pct_change'],
        ...(S.rows ? CONCS.flatMap((cc, i) => S.rows[i].map((r, k) => ['potato', `${cc} M sucrose`, k + 1, r.m0, r.m1, r.pct])) : []),
        [], ['part', 'NaCl_pct', `A${S.lambda || ''}`, 'pct_haemolysis'], ...(S.A ? NACL.map((x, i) => ['rbc', x, S.A[i], ((S.A[i] / S.A[0]) * 100).toFixed(1)]) : []),
        [], ['part', 'cube_cm', 'rim_mm', 'pct_coloured_entered'], ...(S.cubes ? CUBES.map((L, i) => ['agar', L / 10, S.cubes.x, S.cubes.pct[i]]) : []),
        [], ['isotonic_M', S.iso ?? ''], ['psi_MPa', S.psi ?? ''], ['fragility_50pct_NaCl', S.frag ?? ''],
      ] }),
    };
  },

  troubleshoot: [
    { id: 'allgain', title: 'Every core gained mass',
      scenario: 'All potato cores, even those in 1.0 M sucrose, show a small mass increase after incubation.',
      options: ['Potato has a very negative water potential', 'The cores were not blotted before the final weighing, so surface solution added mass', 'Sucrose entered the cells', 'The balance was not tared'],
      answer: 1, explain: 'A film of solution on a wet core weighs several tens of milligrams — enough to mask water loss.', fix: 'Blot every core the same way before both weighings.' },
    { id: 'rbcall', title: 'Haemolysis in every tube',
      scenario: 'The supernatant is red even in the 0.9 % and 3 % NaCl tubes.',
      options: ['The blood was hypertonic', 'Mechanical lysis from vortexing or forcing blood through a fine needle/tip, or old blood', 'The wavelength was wrong', 'Too little blood was used'],
      answer: 1, explain: 'Shear or ageing damages membranes independently of tonicity, producing haemoglobin release in isotonic tubes.', fix: 'Mix by gentle inversion, use fresh blood and wide-bore tips.' },
    { id: 'cubeuneven', title: 'Uneven pink rim',
      scenario: 'The pink rim is much wider on one face of the cube than on the others.',
      options: ['NaOH diffuses faster upwards', 'That face rested on the bottom of the beaker or touched another cube, so it was exposed differently', 'Phenolphthalein was unevenly mixed', 'The cube was too small'],
      answer: 1, explain: 'Diffusion depends on contact with the solution on every face; a face in contact with glass receives little NaOH.', fix: 'Use a mesh support or turn the cubes, and keep them apart.' },
  ],

  challenge: {
    title: 'Predict the water flux',
    intro: 'A cell and a solution are given. Decide whether water enters, leaves or shows no net movement.',
    mount(el, ctx) {
      const { h } = ctx;
      const box = h('div', { class: 'vl-small' }), fb = h('div'); let ans = null;
      const make = () => {
        const psiCell = -(0.3 + Math.random() * 1.2), cSol = Math.round(Math.random() * 10) / 10, psiP = Math.random() < 0.5 ? 0 : +(0.1 + Math.random() * 0.4).toFixed(2);
        const psiS = +(psiCell - psiP).toFixed(2); const psiSol = psiSolution(cSol); const d = psiSol - psiCell;
        ans = Math.abs(d) < 0.05 ? 'none' : d > 0 ? 'in' : 'out';
        box.innerHTML = `Plant cell: Ψs = <b>${psiS} MPa</b>, Ψp = <b>${psiP} MPa</b>. Solution: <b>${cSol.toFixed(1)} M sucrose</b> at 25 °C (Ψ = −iCRT).`; fb.innerHTML = '';
      };
      const btn = (k, t) => h('button', { class: 'vl-btn sm', onclick: () => { ctx.attempt(); const ok = k === ans; fb.innerHTML = ''; fb.append(h('div', { class: `vl-fb ${ok ? 'ok' : 'err'}`, html: ok ? '<b>Correct.</b>' : `Not quite — the answer was <b>${ans === 'in' ? 'water enters' : ans === 'out' ? 'water leaves' : 'no net movement'}</b>. Compare Ψcell = Ψs + Ψp with Ψsolution.` })); if (ok) ctx.solved(); } }, t);
      el.append(box, h('div', { class: 'vl-row', style: { marginTop: '.5rem' } }, btn('in', 'Water enters'), btn('out', 'Water leaves'), btn('none', 'No net movement'), h('button', { class: 'vl-btn sm ghost', onclick: make }, '↻ New')), fb);
      make();
    },
  },

  quiz: [
    { type: 'calc', q: 'What is the water potential of 0.3 M sucrose at 25 °C (ideal solution)?', options: ['−0.074 MPa', '−0.74 MPa', '+0.74 MPa', '−7.4 MPa'], answer: 1, explain: 'Ψs = −iCRT = −1 × 0.3 × 0.008314 × 298 ≈ −0.74 MPa.' },
    { type: 'mcq', q: 'Why are results expressed as percentage mass change rather than absolute change?', options: ['It is more accurate', 'Cores differ in initial mass, so % change allows fair comparison', 'The balance reads in %', 'Mass is not conserved'], answer: 1, explain: 'Normalising to initial mass removes the effect of differences in core size.' },
    { type: 'mcq', q: 'A red cell placed in 0.3 % NaCl…', options: ['crenates', 'stays the same', 'swells and lyses', 'plasmolyses'], answer: 2, explain: '0.3 % is strongly hypotonic; red cells have no wall and burst (haemolysis).' },
    { type: 'mcq', q: 'Why does a plant cell in distilled water not burst like a red blood cell?', options: ['Its membrane is impermeable to water', 'The cell wall resists expansion, building up pressure potential until Ψcell = 0', 'It actively pumps water out', 'Its vacuole stores the water'], answer: 1, explain: 'Turgor pressure (Ψp) rises until it balances Ψs; the wall prevents rupture.' },
    { type: 'data', q: 'In 10 min NaOH penetrates 3.5 mm into agar. What % of a 2 cm cube is coloured?', options: ['≈ 35 %', '≈ 50 %', '≈ 73 %', '≈ 97 %'], answer: 2, explain: '1 − ((20 − 7)/20)³ = 1 − 0.65³ ≈ 0.73.' },
    { type: 'mcq', q: 'Doubling the diffusion distance increases the time needed (for the same concentration at the front) by about…', options: ['2×', '4×', '8×', '√2×'], answer: 1, explain: 'x ∝ √(Dt), so t ∝ x²: doubling x needs four times as long.' },
  ],
};

/* =====================================================================
   3D bench
   ===================================================================== */
export const bench3d = {
  views: {
    bench: { label: 'Bench', pos: [0, 0.78, 1.18], target: [0, 0.06, -0.06] },
    potato: { label: 'Potato', pos: [-0.36, 0.42, 0.5], target: [-0.36, 0.06, -0.02] },
    blood: { label: 'Blood', pos: [0.36, 0.42, 0.5], target: [0.36, 0.08, -0.08] },
    cubes: { label: 'Agar cubes', pos: [0.02, 0.32, 0.42], target: [0.02, 0.03, 0.1] },
  },
  shelf: [['Sucrose 1.0 M', '#0969da'], ['NaCl 0.9 %', '#1a7f37'], ['NaOH 0.1 M', '#cf222e'], ['Phenolphthalein', '#8250df'], ['Heparin blood', '#a40e26']],
  targets: { predict: 'laptop', dilute: 'stock', cores: 'potato', immerse: 'beaker_0', weigh: 'balance', iso: 'laptop', psi: 'laptop', rbc: 'blood', read: 'spectro', view: 'scope', frag: 'laptop', cubes: 'naoh' },
  async build(B, ctx, api) {
    const M = await import('../models3d.js');
    const { THREE, MD } = await import('../bench3d.js');
    const S = () => ctx.state; const E = api.els; THREE_Color = THREE.Color;
    const std = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
    // --- Part A: potato station
    const board = M.rbox(0.2, 0.012, 0.14, 0.004, std(0xd9b77e)); board.position.y = 0.006;
    const potGroup = new THREE.Group(); potGroup.add(board);
    const pot = M.mesh(new THREE.SphereGeometry(0.04, 28, 18), std(0xb98a4e, { roughness: 0.9 }), -0.04, 0.04, 0); pot.scale.set(1.4, 0.85, 1); potGroup.add(pot);
    const borer = M.mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.11, 18, 1, true), std(0xc9ccd1, { metalness: 0.8, roughness: 0.3, side: THREE.DoubleSide }), 0.05, 0.013, 0.03); borer.rotation.z = Math.PI / 2; potGroup.add(borer);
    const handle = M.mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.03, 12), std(0xc9ccd1, { metalness: 0.8, roughness: 0.3 }), 0.11, 0.013, 0.03); handle.rotation.x = Math.PI / 2; potGroup.add(handle);
    const coresG = new THREE.Group(); potGroup.add(coresG);
    for (let i = 0; i < 6; i++) { const c = M.mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 14), std(0xf3e6b8, { roughness: 0.8 }), 0.02 + (i % 3) * 0.014, 0.016, -0.04 + Math.floor(i / 3) * 0.012); c.rotation.z = Math.PI / 2; coresG.add(c); }
    coresG.visible = false;
    B.add('potato', potGroup, { x: -0.5, z: 0.08, label: 'Potato, cork borer and tile — cut and weigh the cores', tap: (pt, scr) => B.menu('Potato cores', [
      { label: `Core size: ${E.trimSel.value === 'equal' ? '30 mm, skin removed ✓' : 'choose…'}`, keep: true, fn: () => { E.trimSel.value = 'equal'; } },
      { label: '3 replicates per concentration', fn: () => { E.repSel.value = '3'; } }, { label: '1 core per concentration', fn: () => { E.repSel.value = '1'; } },
      { label: `${E.blot1.checked ? '☑' : '☐'} Blot before weighing`, fn: () => { E.blot1.checked = !E.blot1.checked; } },
      { label: '⚖ Cut & weigh the cores', fn: () => api.cutCores() }], scr) });
    const bal = MD.balance(); bal.userData.shield = null;
    B.add('balance', bal, { x: -0.5, z: -0.16, label: 'Balance (±0.01 g) — re-weigh the cores', tap: (pt, scr) => B.menu('Re-weigh', [
      { label: `${E.blot2.checked ? '☑' : '☐'} Blot each core the same way`, fn: () => { E.blot2.checked = !E.blot2.checked; } },
      { label: '⚖ Remove cores and weigh', fn: () => api.weigh() }], scr) });
    // stock + water bottles
    const stock = MD.bottle({ label: 'Sucrose', sub: '1.0 M stock', color: '#0969da', capColor: 0x0969da, scale: 0.6 }); stock.userData.liquid.set(250, 0xeef6ff);
    B.add('stock', stock, { x: -0.3, z: -0.2, label: 'Sucrose 1.0 M stock — make the dilution series', tap: (pt, scr) => B.menu('Dilution series (20 mL each)', [
      { label: '⌨ Enter the volumes in the table…', fn: () => api.focus(api.els.dilBtn.parentElement.querySelector('input')) },
      { label: '🧪 Prepare the solutions', fn: () => api.prepare() }], scr) });
    const water = MD.bottle({ label: 'dH₂O', sub: 'distilled water', color: '#57606a', capColor: 0x8c959f, scale: 0.6 }); water.userData.liquid.set(250, 0xf3f8fb);
    B.add('water', water, { x: -0.22, z: -0.22, label: 'Distilled water', tap: () => api.focus(api.els.dilBtn.parentElement.querySelector('input')) });
    // six beakers
    const coreInB = [];
    CONCS.forEach((c, i) => {
      const bk = M.beakerG({ r: 0.022, h: 0.06, liquid: 0xe9f3fb, level: 0, label: `${c.toFixed(1)} M` });
      const cs = new THREE.Group(); for (let k = 0; k < 3; k++) { const m = M.mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.03, 12), std(0xf3e6b8, { roughness: 0.8 }), -0.008 + k * 0.008, 0.006, (k % 2) * 0.006 - 0.003); m.rotation.z = Math.PI / 2; m.rotation.y = k; cs.add(m); } cs.visible = false; bk.add(cs); coreInB.push(cs);
      const film = M.mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.0006, 24), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, roughness: 0.1 }), 0, 0.064, 0); film.visible = false; bk.add(film); bk.userData.film = film;
      B.add('beaker_' + i, bk, { x: -0.3 + i * 0.058, z: 0.04, label: `${c.toFixed(1)} M sucrose — immerse cores and incubate`, tap: (pt, scr) => immMenu(scr) });
    });
    function immMenu(scr) {
      B.menu('Incubation', [
        ...Object.entries(TIMES).map(([k, t]) => ({ label: `⏱ ${t}${E.tSel.value === k ? ' ✓' : ''}`, keep: true, fn: () => { E.tSel.value = k; immMenu(scr); } })),
        { label: `${E.cover.checked ? '☑' : '☐'} Cover with cling film`, keep: true, fn: () => { E.cover.checked = !E.cover.checked; immMenu(scr); } },
        { label: '▶ Immerse cores & start', fn: () => api.immerse() }], scr);
    }
    const timer = M.timerClock(); B.add('timer', timer, { x: -0.13, z: 0.17, label: 'Timer', tap: (pt, scr) => immMenu(scr) });
    // --- Part B: blood
    const rack = M.rbox(0.2, 0.022, 0.04, 0.004, std(0x2f6fbf)); rack.position.y = 0.011;
    const rackG = new THREE.Group(); rackG.add(rack);
    const tubes = NACL.map((c, i) => { const t = M.testTube({ liquid: 0xf3f8fb, level: 0.5, r: 0.0065, h: 0.1 }); t.position.set(-0.088 + i * 0.0196, 0.004, 0); rackG.add(t);
      const pel = M.mesh(new THREE.SphereGeometry(0.0045, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x8d1b24), 0, 0.006, 0); pel.rotation.x = Math.PI; pel.position.y = 0.0075; pel.visible = false; t.add(pel); t.userData.pellet = pel; return t; });
    B.add('rack', rackG, { x: 0.3, z: -0.06, label: 'Saline series 0–3 % NaCl (10 tubes) — add blood, mix, stand, centrifuge', tap: (pt, scr) => rbcMenu(scr) });
    tubes.forEach((t, i) => B.add('tube' + i, t, { keep: true, label: `Tube ${i + 1}: ${NACL[i].toFixed(2)} % NaCl`, tap: (pt, scr) => { api.viewTube(i); if (S().rbc) B.toast(`Tube ${i + 1} (${NACL[i]} %): ${hemolysis(NACL[i], S().vc) > 0.5 ? 'red supernatant — cells lysed' : 'clear supernatant, red pellet'}`); else rbcMenu(scr); } }));
    function rbcMenu(scr) {
      B.menu('Blood in saline', [
        { label: `Mix: invert gently${E.mixSel.value === 'invert' ? ' ✓' : ''}`, keep: true, fn: () => { E.mixSel.value = 'invert'; rbcMenu(scr); } },
        { label: `Mix: vortex${E.mixSel.value === 'vortex' ? ' ✓' : ''}`, keep: true, fn: () => { E.mixSel.value = 'vortex'; rbcMenu(scr); } },
        { label: `${E.waitChk.checked ? '☑' : '☐'} Stand 30 min`, keep: true, fn: () => { E.waitChk.checked = !E.waitChk.checked; rbcMenu(scr); } },
        { label: `${E.spinChk.checked ? '☑' : '☐'} Centrifuge 1000 g, 5 min`, keep: true, fn: () => { E.spinChk.checked = !E.spinChk.checked; rbcMenu(scr); } },
        { label: '🩸 Add 50 µL blood to each & process', fn: () => api.runRBC() }], scr);
    }
    const blood = MD.microTube({ capColor: 0xa40e26, label: 'BLOOD', capLabel: 'B' }); blood.userData.liquid?.set?.(1200, 0x8d1b24);
    B.add('blood', blood, { x: 0.24, z: 0.1, label: 'Heparinised blood', tap: (pt, scr) => rbcMenu(scr) });
    const spec = M.spectrophotometer('SPECTRO 540');
    B.add('spectro', spec, { x: 0.58, z: -0.2, rotY: -0.3, label: 'Spectrophotometer — read the supernatants', tap: (pt, scr) => specMenu(scr) });
    function specMenu(scr) {
      B.menu('Spectrophotometer', [
        ...[415, 540, 600, 700].map((l) => ({ label: `λ ${l} nm${E.lamSel.value === String(l) ? ' ✓' : ''}`, keep: true, fn: () => { E.lamSel.value = String(l); specMenu(scr); } })),
        { label: `${E.blankChk.checked ? '☑' : '☐'} Blank with 0.9 % NaCl`, keep: true, fn: () => { E.blankChk.checked = !E.blankChk.checked; specMenu(scr); } },
        { label: '📈 Read all ten supernatants', fn: () => api.read() }], scr);
    }
    const scope = M.microscope(); scope.scale.setScalar(0.85);
    B.add('scope', scope, { x: 0.46, z: 0.22, rotY: -0.4, label: 'Microscope with camera — look at the red cells', tap: (pt, scr) => B.menu('View a tube', NACL.map((c, i) => ({ label: `Tube ${i + 1}: ${c.toFixed(2)} % NaCl${S().rbcTube === i ? ' ✓' : ''}`, fn: () => { api.viewTube(i); B.refresh(); } })).concat([{ label: '✎ Describe 0.30 / 0.90 / 3.0 %…', fn: () => api.focus(E.v1) }]), scr) });
    const camTex = new THREE.CanvasTexture(api.cv); camTex.colorSpace = THREE.SRGBColorSpace;
    const camScr = M.mesh(new THREE.CircleGeometry(0.045, 40), new THREE.MeshBasicMaterial({ map: camTex, toneMapped: false }), 0, 0.3, 0); scope.add(camScr); camScr.position.set(0, 0.42, 0.02);
    const camBack = M.mesh(new THREE.CircleGeometry(0.049, 40), M.MAT.black, 0, 0.42, 0.019); scope.add(camBack);
    B.onFrame(() => { camTex.needsUpdate = true; });
    // --- Part C: agar cubes
    const naoh = M.beakerG({ r: 0.05, h: 0.07, liquid: 0xf7f9fb, level: 0.6, label: 'NaOH 0.1 M' });
    B.add('naoh', naoh, { x: 0.06, z: -0.14, label: '0.1 M NaOH — immerse the agar cubes', tap: (pt, scr) => cubeMenu(scr) });
    const tile = M.rbox(0.16, 0.006, 0.08, 0.002, std(0xffffff)); tile.position.y = 0.003;
    const cubeG = new THREE.Group(); cubeG.add(tile);
    const cubes = CUBES.map((L, i) => { const s = L / 1000; const m = M.mesh(new THREE.BoxGeometry(s, s, s), std(0xf6efe2, { roughness: 0.4, transparent: true, opacity: 0.92 }), -0.05 + [0, 0.03, 0.075][i], 0.006 + s / 2, 0); cubeG.add(m); return m; });
    B.add('cubes', cubeG, { x: 0.07, z: 0.08, label: 'Agar cubes 1, 2, 3 cm (with phenolphthalein)', tap: (pt, scr) => cubeMenu(scr) });
    const rule = M.ruler(0.15); B.add('ruler', rule, { x: 0.07, z: 0.17, label: 'Ruler — measure the pink rim on the cut faces', tap: () => api.focus(E.xIn) });
    function cubeMenu(scr) {
      B.menu('Agar cubes in NaOH', [
        ...['5', '10', '15'].map((t) => ({ label: `⏱ ${t} min${E.cubeT.value === t ? ' ✓' : ''}`, keep: true, fn: () => { E.cubeT.value = t; cubeMenu(scr); } })),
        { label: '▶ Immerse, remove and cut in half', fn: () => api.cubesStart() },
        { label: '📏 Measure the rim and calculate…', fn: () => api.focus(E.xIn) }], scr);
    }
    const lap = M.laptop();
    B.add('laptop', lap, { x: 0.28, z: -0.3, label: 'Laptop — predictions, graphs and calculations', tap: (pt, scr) => B.menu('Analysis', [
      { label: 'Predictions…', fn: () => api.focus(E.pW) }, { label: 'Isotonic point…', fn: () => api.focus(E.isoIn) }, { label: 'Water potential…', fn: () => api.focus(E.psiIn) }, { label: '50 % haemolysis…', fn: () => api.focus(E.fragIn) }], scr) });
    B.state3 = { cubes, tubes, coreInB, coresG };
    B.ready = true; B.refresh();
  },
  update(B, S) {
    if (!B.ready) return;
    const { cubes, tubes, coreInB, coresG } = B.state3;
    const prepared = !!S.prepared;
    CONCS.forEach((c, i) => {
      const bk = B.get('beaker_' + i);
      bk.userData.setLevel(prepared ? 0.55 : 0, 0xe9f3fb);
      coreInB[i].visible = !!S.inc && !S.rows;
      bk.userData.film.visible = !!S.inc?.cover && !S.rows;
    });
    coresG.visible = !!S.cores && !S.inc;
    tubes.forEach((t, i) => {
      const H = S.rbc ? hemolysis(NACL[i], S.vc) : 0;
      const col = S.rbc ? new THREE_Color(0xf6eeee).lerp(new THREE_Color(0xb3121e), H) : new THREE_Color(0xf3f8fb);
      t.userData.setLevel(0.5, col.getHex()); t.userData.pellet.visible = !!S.rbc && H < 0.97;
      t.userData.pellet.scale.setScalar(Math.max(0.25, 1 - H));
    });
    const x = S.cubeT ? front(S.cubeT * 60) : 0;
    cubes.forEach((m, i) => { const L = CUBES[i]; const f = S.cubeT ? colouredPct(L, x) / 100 : 0; m.material.color.setHex(0xf6efe2).lerp(new THREE_Color(0xe0368f), Math.min(1, f * 1.05)); });
    const sp = B.get('spectro'); sp.userData.display.update(S.A ? [`λ ${S.lambda} nm`, `A  ${S.A[S.rbcTube].toFixed(3)}`] : ['λ --- nm', 'A  --.---']);
    const tm = B.get('timer'); tm.userData.display.update(S.inc ? (S.inc.t >= 60 ? `${String(Math.floor(S.inc.t / 60)).padStart(2, '0')}:${String(S.inc.t % 60).padStart(2, '0')}:00` : `${S.inc.t}:00`) : S.cubeT ? `${S.cubeT}:00` : '00:00');
    const bal = B.get('balance'); const m = S.rows ? mean(S.rows.flat().map((r) => r.m1)) : S.cores ? mean(S.cores.m0.flat()) : 0; bal.userData.display.update(`${m.toFixed(2)} g`);
    B.tag('rack', S.rbc ? 'centrifuged' : 'no blood yet', { dy: 0.09 });
    // laptop: live graph of whatever data exist
    const key = JSON.stringify([S.rows && S.rows.map((r) => r.map((x) => x.pct)), S.A, S.iso, S.frag]);
    if (key !== B._lapKey) {
      B._lapKey = key;
      B.get('laptop').userData.display.update((g, w, h) => {
        g.fillStyle = '#e5e7eb'; g.font = `700 ${h * 0.06}px system-ui`; g.fillText('Osmosis & diffusion — live data', w * 0.04, h * 0.09);
        const plot = (x0, title, pts, xmax, ymin, ymax, col, xl) => {
          const W2 = w * 0.42, H2 = h * 0.62, y0 = h * 0.86;
          g.strokeStyle = '#64748b'; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, y0 - H2); g.lineTo(x0, y0); g.lineTo(x0 + W2, y0); g.stroke();
          g.fillStyle = '#cbd5e1'; g.font = `600 ${h * 0.045}px system-ui`; g.fillText(title, x0, y0 - H2 - h * 0.03); g.fillText(xl, x0 + W2 * 0.45, y0 + h * 0.08);
          if (ymin < 0 && ymax > 0) { const yz = y0 - ((0 - ymin) / (ymax - ymin)) * H2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(x0, yz); g.lineTo(x0 + W2, yz); g.stroke(); g.setLineDash([]); }
          if (!pts) { g.fillStyle = '#64748b'; g.fillText('no data yet', x0 + W2 * 0.3, y0 - H2 / 2); return; }
          g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 3; g.beginPath();
          pts.forEach(([x, y], i) => { const X = x0 + (x / xmax) * W2, Y = y0 - ((y - ymin) / (ymax - ymin)) * H2; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke();
          pts.forEach(([x, y]) => { const X = x0 + (x / xmax) * W2, Y = y0 - ((y - ymin) / (ymax - ymin)) * H2; g.beginPath(); g.arc(X, Y, 5, 0, 6.2832); g.fill(); });
        };
        plot(w * 0.06, '% mass change (potato)', S.rows && CONCS.map((c, i) => [c, mean(S.rows[i].map((r) => r.pct))]), 1, -40, 20, '#22d3ee', 'sucrose (M)');
        plot(w * 0.54, '% haemolysis (red cells)', S.A && NACL.slice(0, 9).map((c, i) => [c, (S.A[i] / S.A[0]) * 100]), 1, 0, 110, '#f87171', 'NaCl (%)');
      });
    }
  },
};
let THREE_Color = null;
