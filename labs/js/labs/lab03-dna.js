// =====================================================================
//  LAB 03 — Genomic DNA extraction by salting-out (whole blood)
//  Protocol basis: Miller, Dykes & Polesky (1988) salting-out method,
//  scaled to a 300 µL micro-prep (RBC lysis → nuclear lysis with SDS +
//  proteinase K → protein precipitation with saturated NaCl → isopropanol
//  precipitation → 70 % ethanol wash → rehydration in TE).
//  Model (educational simulation):
//   • Yield = WBC count × 0.3 mL × 6.6 pg DNA per diploid cell × recovery.
//   • Microvolume spectrophotometry: absorbance at 230/260/280 nm is the
//     sum of DNA (A260 1.0 = 50 ng/µL; 260/280 ≈ 1.88; 260/230 ≈ 2.25),
//     residual protein (A280 ≈ 1.0 per mg/mL; 260/280 ≈ 0.57) and salt /
//     organic carry-over (absorbs mainly at 230 nm).
// =====================================================================

const PIPS = { P20: [2, 20], P200: [20, 200], P1000: [100, 1000] };
const REAG = {
  rbc:   { name: 'RBC lysis solution', short: 'RBC lysis', color: '#fca5a5' },
  lysis: { name: 'Cell (nuclei) lysis solution — Tris, EDTA, SDS', short: 'Lysis + SDS', color: '#bfdbfe' },
  protk: { name: 'Proteinase K (20 mg/mL)', short: 'Proteinase K', color: '#fde68a' },
  rnase: { name: 'RNase A (4 mg/mL)', short: 'RNase A', color: '#ddd6fe' },
  nacl:  { name: 'Protein precipitation solution (saturated NaCl, ≈ 6 M)', short: '6 M NaCl', color: '#e5e7eb' },
  eth70: { name: 'Ethanol 70 % (v/v)', short: '70 % EtOH', color: '#d1fae5' },
  eth100:{ name: 'Ethanol 100 %', short: '100 % EtOH', color: '#a7f3d0' },
  te:    { name: 'TE buffer pH 8.0 (10 mM Tris, 1 mM EDTA)', short: 'TE pH 8', color: '#cffafe' },
  water: { name: 'Nuclease-free water', short: 'Water', color: '#e0f2fe' },
};
const WRONG = {
  rbc: 'RBC lysis solution is only used at the very start, to remove erythrocytes.',
  lysis: 'Cell lysis solution (SDS) belongs to the nuclear-lysis step, after the white-cell pellet is collected.',
  protk: 'Proteinase K is added to the SDS lysate to digest proteins.',
  rnase: 'RNase A is added after protein digestion, before the salting-out step.',
  nacl: 'Saturated NaCl precipitates proteins — it is used only after digestion and RNase treatment.',
  eth70: '70 % ethanol is the wash for the DNA pellet near the end of the protocol.',
  eth100: '100 % ethanol is not part of this step.',
  te: 'TE buffer is used to dissolve the final, dried DNA pellet.',
  water: 'Water is not used in this step.',
};

function pipErr(p) {
  const [a, b] = PIPS[p.pip] || [0, 0];
  if (p.vol < a || p.vol > b) return `The ${p.pip} is accurate only from ${a} to ${b} µL — ${p.vol} µL is outside its range. Choose the smallest pipette whose range covers the volume.`;
  return null;
}
const needAdd = (reagent, vol) => (p) => {
  if (p.reagent !== reagent) return `${REAG[p.reagent]?.name || 'That'} is not used here. ${WRONG[p.reagent] || ''} This step needs <b>${REAG[reagent].name}</b>.`;
  return pipErr(p) || (Math.abs(p.vol - vol) / vol > 0.1 ? `${p.vol} µL is not the protocol volume — this step needs <b>${vol} µL</b>.` : null);
};
const spinCheck = (minG, maxG, why) => (p) => {
  if (!p.balanced) return 'The rotor is <b>unbalanced</b> — the centrifuge vibrated and stopped. Place a balance tube of equal volume <b>directly opposite</b> your sample.';
  if (p.g < minG) return `${p.g.toLocaleString()} × g is too low: ${why}`;
  if (maxG && p.g > maxG) return { warn: `${p.g.toLocaleString()} × g packs the pellet very tightly; ${maxG.toLocaleString()} × g or less is enough here and makes resuspension easier.` };
  return null;
};

/* ---------- measurement model ---------- */
export function nanodrop(S) {
  const R = mulberry(S.seed + 17);
  const q = S.q;
  const massUg = S.wbc * 0.3 * 6.6 * q.recovery * (0.92 + 0.16 * R()); // µg (WBC ×10⁶/mL × mL × pg/cell)
  const c = (massUg * 1000) / 50;                                      // ng/µL in 50 µL TE
  const P = 0.012 + q.protein;                                          // mg/mL protein
  const Sx = 0.03 + q.salt;                                             // A230 from salt / organics
  const rna = q.rna;                                                    // ng/µL RNA remaining
  const a260 = c / 50 + rna / 40 + 0.57 * P;
  const a280 = c / 50 / 1.88 + rna / 40 / 2.05 + P;
  const a230 = c / 50 / 2.25 + rna / 40 / 2.2 + 2.5 * P + Sx;
  const n = () => 1 + (R() - 0.5) * 0.01;
  const A = { a230: a230 * n(), a260: a260 * n(), a280: a280 * n() };
  return { ...A, conc: A.a260 * 50, r280: A.a260 / A.a280, r230: A.a260 / A.a230, trueDNA: c, massUg };
}
export function classify(r) {
  const out = [];
  if (r.r280 < 1.75) out.push('protein');
  if (r.r280 > 2.05) out.push('rna');
  if (r.r230 < 1.8) out.push('salt');
  return out.length ? out : ['pure'];
}
function mulberry(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// relative spectral shapes (220–320 nm)
const WL = [220, 225, 230, 235, 240, 245, 250, 255, 260, 265, 270, 275, 280, 285, 290, 300, 310, 320];
const DNA_S = [0.68, 0.52, 0.44, 0.45, 0.55, 0.7, 0.85, 0.96, 1, 0.97, 0.86, 0.7, 0.53, 0.36, 0.22, 0.06, 0.015, 0];
const PROT_S = [5.5, 3.6, 2.5, 1.2, 0.6, 0.48, 0.45, 0.5, 0.57, 0.68, 0.84, 0.96, 1, 0.86, 0.55, 0.1, 0.02, 0];
const SALT_S = [2.4, 1.6, 1, 0.55, 0.3, 0.18, 0.1, 0.06, 0.04, 0.03, 0.02, 0.015, 0.01, 0.008, 0.006, 0.003, 0.001, 0];
export function spectrum(c, P, Sx) { return WL.map((w, i) => [w, (c / 50) * DNA_S[i] + P * PROT_S[i] + Sx * SALT_S[i]]); }

const VERDICT = { pure: 'Pure DNA — no significant contamination', protein: 'Protein (or phenol) contamination', salt: 'Salt / chaotrope / ethanol carry-over (230 nm absorbers)', rna: 'RNA contamination' };

export default {
  get bench3d() { return bench3d; },
  intro: {
    objective: 'Isolate high-molecular-weight genomic DNA from whole blood with a non-toxic salting-out method, and assess its quantity and purity by UV spectrophotometry and agarose gel.',
    objectives: [
      'Explain the purpose of each reagent: RBC lysis, SDS, EDTA, proteinase K, RNase A, concentrated salt, isopropanol and 70 % ethanol.',
      'Use micropipettes within their volume ranges and balance a microcentrifuge correctly.',
      'Decide which fraction (pellet or supernatant) to keep after each centrifugation.',
      'Precipitate, wash and rehydrate DNA without shearing or losing it.',
      'Calculate DNA concentration and yield from A260 and judge purity from A260/A280 and A260/A230.',
    ],
    background: `
      <p>Genomic DNA is packaged in the nuclei of nucleated cells. In blood these are the <b>white blood cells</b>: mammalian
      erythrocytes have no nucleus, and their haemoglobin (haem) inhibits downstream enzymes such as Taq polymerase, so red cells are lysed first and discarded.</p>
      <p>The white cells are then lysed with an anionic detergent (<b>SDS</b>), which dissolves membranes and denatures proteins.
      <b>EDTA</b> chelates Mg²⁺, a cofactor that DNases need. <b>Proteinase K</b> — active in SDS and optimally at 50–56 °C — digests histones and
      nucleases, and <b>RNase A</b> removes RNA that would otherwise co-purify and inflate A260.</p>
      <p>In the <b>salting-out</b> step (Miller et al., 1988) concentrated NaCl dehydrates and precipitates the denatured proteins, which are pelleted by centrifugation,
      while DNA stays in the supernatant. Adding <b>isopropanol</b> (≈1 volume) or ethanol (2–2.5 volumes) lowers the dielectric constant so that Na⁺ can neutralise the phosphate backbone and DNA comes out of solution as white threads. A <b>70 % ethanol</b> wash removes salt (DNA is insoluble in 70 % ethanol), and the pellet is dissolved in TE buffer.</p>
      <p>DNA absorbs maximally at <b>260 nm</b>; an A260 of 1.0 (1 cm path) corresponds to ≈ <b>50 µg/mL double-stranded DNA</b>. Proteins absorb at 280 nm (aromatic residues)
      and salts, EDTA, carbohydrates, phenol and guanidine absorb near 230 nm, so <b>A260/A280 ≈ 1.8</b> and <b>A260/A230 ≈ 2.0–2.2</b> indicate clean DNA.</p>`,
    concepts: [
      ['Salting-out', 'Precipitation of proteins by high salt concentration, which competes for water of hydration.'],
      ['Alcohol precipitation', 'DNA with monovalent cations becomes insoluble when the dielectric constant of the solution is lowered by isopropanol or ethanol.'],
      ['A260/A280', '≈ 1.8 for pure DNA; lower values suggest protein or phenol, higher values (≈ 2.0) suggest RNA.'],
      ['A260/A230', '≈ 2.0–2.2 for pure DNA; lower values indicate salt, EDTA, carbohydrate, guanidine or phenol carry-over.'],
      ['Shearing', 'Mechanical breakage of long DNA by vortexing or forceful pipetting once it is released from nuclei.'],
    ],
    equipment: ['EDTA-anticoagulated whole blood (300 µL)', 'Micropipettes P20, P200, P1000 and tips', '1.5 mL microcentrifuge tubes', 'Microcentrifuge', 'Heat block', 'Vortex mixer', 'Reagents: RBC lysis, cell lysis (SDS), proteinase K, RNase A, saturated NaCl, isopropanol, 70 % ethanol, TE', 'Microvolume UV spectrophotometer'],
    safety: ['Treat all human blood as potentially infectious (BSL-2 practice): gloves, lab coat, eye protection; dispose of tips into disinfectant.', 'Isopropanol and ethanol are flammable — no open flames.', 'Always balance the centrifuge and wait for the rotor to stop before opening the lid.'],
    simNote: 'Yields, absorbance readings and gel images are generated by a model that combines the expected DNA content of white blood cells with the spectral contributions of DNA, protein and salt. They are realistic but simulated, not measured.',
  },
  references: [
    { cite: 'Miller SA, Dykes DD, Polesky HF (1988). A simple salting out procedure for extracting DNA from human nucleated cells. Nucleic Acids Research 16(3): 1215.', url: 'https://doi.org/10.1093/nar/16.3.1215' },
    { cite: 'Wilfinger WW, Mackey K, Chomczynski P (1997). Effect of pH and ionic strength on the spectrophotometric assessment of nucleic acid purity. BioTechniques 22(3): 474–481.', url: 'https://doi.org/10.2144/97223st01' },
    { cite: 'Desjardins P, Conklin D (2010). NanoDrop microvolume quantitation of nucleic acids. Journal of Visualized Experiments 45: e2565.', url: 'https://doi.org/10.3791/2565' },
    { cite: 'Green MR, Sambrook J (2012). Molecular Cloning: A Laboratory Manual, 4th ed. Cold Spring Harbor Laboratory Press. (Ch. 1–2: isolation and quantification of DNA.)' },
    { cite: '(2006) Purification of nucleic acids by extraction with phenol:chloroform. Cold Spring Harbor Protocols — for comparison with the salting-out approach.', url: 'https://doi.org/10.1101/pdb.prot4455' },
  ],

  initialState() {
    return {
      seed: Math.floor(Math.random() * 1e9), wbc: +(5 + Math.random() * 4).toFixed(1),
      view: 'blood', vol: 300, pip: 'P1000', pipVol: 900,
      rotor: [], heat: { temp: 55, time: 60 }, g: 2000, spinMin: 2,
      newTube: 'iso', blank: null, reading: null, verdict: null, yieldIn: null,
      q: { protein: 0, salt: 0, rna: 4, recovery: 0.72, shear: false, overdry: false },
    };
  },

  steps: [
    { id: 'rbc', title: 'Lyse the red blood cells', action: 'add',
      text: 'The tube holds <b>300 µL EDTA blood</b>. Add <b>3 volumes (900 µL) of RBC lysis solution</b>, invert and stand for 5 min at room temperature.',
      hint: 'Select the P1000, set 900 µL, then drag “RBC lysis” onto the sample tube (or tap it, then tap the tube).',
      why: 'Erythrocytes contain no nucleus (no genomic DNA) but a great deal of haemoglobin, which inhibits PCR. Lysing them first leaves intact white cells to collect.',
      validate: needAdd('rbc', 900), onDone: (p, s) => { s.view = 'rbcmix'; s.vol = 1200; },
      success: 'Red cells lysed — the tube turns clear, dark red.' },
    { id: 'spin1', title: 'Pellet the white blood cells', action: 'spin',
      text: 'Centrifuge at about <b>2,000 × g for 2 min</b> to collect the white cells. Balance the rotor first.',
      hint: 'Tap one rotor slot for your sample and the slot directly opposite for a balance tube.',
      validate: spinCheck(1000, 6000, 'intact white cells will not pellet completely and you will lose DNA.'),
      onDone: (p, s) => { s.view = 'wbcpellet'; }, success: 'A small white pellet (leukocytes) is visible under red supernatant.' },
    { id: 'discard1', title: 'Discard the supernatant', action: 'discard',
      text: 'Which fraction contains the genomic DNA now? Remove the other one, leaving ~20 µL to resuspend the pellet by vortexing briefly.',
      validate: (p) => p.keep === 'pellet' ? null : 'The DNA is inside the nuclei of the <b>white cells in the pellet</b>. The red supernatant holds lysed erythrocyte contents and haemoglobin.',
      onDone: (p, s) => { s.view = 'pellet'; s.vol = 20; }, success: 'Haemoglobin-rich supernatant discarded; white-cell pellet kept.' },
    { id: 'lyse', title: 'Lyse the nuclei', action: 'add',
      text: 'Add <b>300 µL cell lysis solution</b> (Tris, EDTA, SDS) and pipette up and down gently until no clumps remain.',
      why: 'SDS dissolves the plasma and nuclear membranes and denatures proteins; EDTA chelates Mg²⁺ so DNases cannot act.',
      validate: needAdd('lysis', 300), onDone: (p, s) => { s.view = 'lysate'; s.vol = 320; },
      success: 'The lysate becomes viscous — long genomic DNA is released.' },
    { id: 'protk', title: 'Add proteinase K', action: 'add',
      text: 'Add <b>5 µL proteinase K (20 mg/mL)</b> to the lysate.',
      validate: needAdd('protk', 5), success: 'Proteinase K added.' },
    { id: 'digest', title: 'Digest proteins', action: 'heat',
      text: 'Incubate on the heat block at the optimum temperature for proteinase K for <b>≥ 30 min</b>.',
      hint: 'Proteinase K is most active around 50–56 °C and stays active in SDS.',
      validate: (p) => {
        if (p.temp >= 90) return 'At 95 °C proteinase K is rapidly inactivated, so proteins are not digested (and DNA begins to denature).';
        if (p.temp <= 4) return 'At 4 °C enzyme activity is negligible — proteins would not be digested.';
        if (p.time < 30) return '10 min is too short to digest the lysate completely — use at least 30 min.';
        if (p.temp === 37) return { warn: 'Proteinase K works at 37 °C but much more slowly (classically overnight). Some protein will remain in this short digestion.' };
        if (p.temp === 65) return { warn: '65 °C is above the optimum; the enzyme loses activity during the incubation, so digestion is less complete.' };
        return null;
      },
      onDone: (p, s) => { if (p.temp === 37) s.q.protein += 0.12; if (p.temp === 65) s.q.protein += 0.08; },
      success: (s) => `Digested at ${s.heat.temp} °C for ${s.heat.time} min.` },
    { id: 'rnase', title: 'Add RNase A', action: 'add',
      text: 'Cool to room temperature and add <b>3 µL RNase A</b>.',
      why: 'RNA co-purifies with DNA in this method and absorbs at 260 nm, inflating the apparent DNA concentration.',
      validate: needAdd('rnase', 3), success: 'RNase A added.' },
    { id: 'rnaseInc', title: 'Incubate with RNase', action: 'heat',
      text: 'Incubate <b>15–30 min at 37 °C</b>.',
      validate: (p) => {
        if (p.temp <= 4) return 'RNase A is far too slow at 4 °C; RNA would remain.';
        if (p.temp !== 37) return { warn: 'RNase A is unusually heat-stable, so it still works — but 37 °C is the standard incubation, and high temperatures needlessly expose DNA to heat.' };
        return null;
      },
      onDone: (p, s) => { s.q.rna = p.temp <= 4 ? 40 : 2; }, success: 'RNA digested.' },
    { id: 'salt', title: 'Salt out the proteins', action: 'add',
      text: 'Add <b>100 µL protein precipitation solution</b> (saturated NaCl, ≈ 6 M) to the cooled lysate.',
      validate: needAdd('nacl', 100), onDone: (p, s) => { s.view = 'salt'; s.vol = 420; }, success: 'Concentrated salt added.' },
    { id: 'mixSalt', title: 'Mix the salt into the lysate', action: 'mix',
      text: 'Mix the salt uniformly with the viscous lysate so that the proteins precipitate.',
      hint: 'At this stage proteins must be precipitated completely; a vigorous 20 s vortex is standard practice in salting-out kits.',
      validate: (p) => p.how === 'vortex' ? null : { warn: 'Gentle inversion does not disperse the salt through the viscous lysate — protein precipitation will be incomplete.' },
      onDone: (p, s) => { s.view = 'cloudy'; if (p.how !== 'vortex') s.q.protein += 0.28; },
      success: 'Fine white–brown protein precipitate forms.' },
    { id: 'spin2', title: 'Pellet the precipitated protein', action: 'spin',
      text: 'Centrifuge at <b>13,000–16,000 × g for 3 min</b>.',
      validate: spinCheck(10000, 0, 'the protein precipitate does not form a tight pellet and will contaminate the supernatant.'),
      onDone: (p, s) => { s.view = 'protpellet'; }, success: 'A tight dark-brown protein pellet forms; the DNA is in the clear supernatant.' },
    { id: 'transfer', title: 'Transfer the DNA to precipitant', action: ['transfer', 'discard'],
      text: 'Prepare a <b>new tube containing the correct alcohol</b>, then pour the supernatant into it, leaving the protein pellet behind.',
      hint: 'Isopropanol is used at ≈ 1 volume; ethanol needs 2–2.5 volumes.',
      validate: (p) => {
        if (p.keep === 'pellet') return 'The <b>DNA is in the supernatant</b> now — the pellet is precipitated protein. Never discard the supernatant at this step!';
        if (p.into === 'eth70') return '70 % ethanol contains too much water to precipitate DNA efficiently — it is only used to wash an existing pellet.';
        if (p.into === 'empty') return 'An empty tube will not precipitate anything: the new tube needs ≈ 1 volume of isopropanol (or 2 volumes of 100 % ethanol).';
        if (p.withPellet) return { warn: 'You carried the protein pellet over with the supernatant. The proteins will co-precipitate with the DNA.' };
        return null;
      },
      onDone: (p, s) => { if (p.withPellet) s.q.protein += 0.55; s.view = 'alcohol'; s.vol = p.into === 'iso' ? 700 : 1000; },
      success: (s) => `Supernatant transferred onto ${s.newTube === 'iso' ? '300 µL isopropanol' : '800 µL 100 % ethanol'}.` },
    { id: 'precip', title: 'Precipitate the DNA', action: 'mix',
      text: 'Mix until white thread-like strands of DNA appear.',
      validate: (p) => p.how === 'invert' ? null : { warn: 'Vortexing now <b>shears</b> the long genomic DNA into short fragments. It still precipitates but will run as a smear on a gel.' },
      onDone: (p, s) => { s.view = 'threads'; if (p.how !== 'invert') { s.q.shear = true; s.q.recovery *= 0.9; } },
      success: 'White DNA threads clump together in the alcohol — this is your genomic DNA.' },
    { id: 'spin3', title: 'Pellet the DNA', action: 'spin',
      text: 'Centrifuge at <b>13,000–16,000 × g for 1–2 min</b>.',
      validate: spinCheck(10000, 0, 'the DNA will not pellet reliably at low speed.'),
      onDone: (p, s) => { s.view = 'dnapellet'; }, success: 'A small white DNA pellet is visible.' },
    { id: 'discard2', title: 'Remove the alcohol', action: 'discard',
      text: 'Discard the correct fraction and drain the tube on clean absorbent paper.',
      validate: (p) => p.keep === 'pellet' ? null : 'Careful — the DNA is now the <b>pellet</b>; the alcohol supernatant contains salt and soluble contaminants.',
      onDone: (p, s) => { s.view = 'drained'; s.vol = 0; }, success: 'Alcohol poured off; pellet retained.' },
    { id: 'wash', title: 'Wash the pellet', action: 'add',
      text: 'Add <b>300 µL of the wash solution</b>, invert several times, centrifuge 1 min and pour it off.',
      validate: (p) => {
        if (p.reagent === 'water' || p.reagent === 'te') return 'Water or TE would <b>dissolve the DNA</b>, which you would then pour away with the wash.';
        if (p.reagent === 'eth100') return pipErr(p) || { warn: 'Absolute ethanol removes much less salt than 70 % ethanol (salt is poorly soluble in it). Expect a low A260/A230.' };
        if (p.reagent !== 'eth70') return `${REAG[p.reagent].name} is not a wash solution.`;
        return pipErr(p) || (Math.abs(p.vol - 300) > 30 ? 'Use 300 µL of 70 % ethanol.' : null);
      },
      onDone: (p, s) => { if (p.reagent === 'eth100') s.q.salt += 0.85; s.view = 'drained'; },
      success: 'Pellet washed with 70 % ethanol (salt removed, DNA stays insoluble), spun and drained.' },
    { id: 'dry', title: 'Air-dry the pellet', action: 'dry',
      text: 'Let the residual ethanol evaporate — but do not over-dry.',
      validate: (p) => {
        if (p.min === 0) return { warn: 'Residual ethanol carries over into the DNA solution: it inhibits enzymes and raises A230.' };
        if (p.min >= 60) return { warn: 'An over-dried pellet becomes glassy and very hard to redissolve; part of the DNA will stay undissolved.' };
        return null;
      },
      onDone: (p, s) => { if (p.min === 0) s.q.salt += 0.45; if (p.min >= 60) { s.q.overdry = true; s.q.recovery *= 0.6; } s.view = 'dry'; },
      success: 'Pellet air-dried for about 10 minutes.' },
    { id: 'rehydrate', title: 'Rehydrate the DNA', action: 'add',
      text: 'Dissolve the DNA in <b>50 µL TE buffer (pH 8.0)</b> — 1 h at 65 °C or overnight at room temperature.',
      validate: (p) => {
        if (p.reagent === 'water') return pipErr(p) || (Math.abs(p.vol - 50) > 5 ? 'Use 50 µL.' : { warn: 'Water dissolves DNA, but it is often slightly acidic and contains no EDTA, so DNA is less protected during storage. TE pH 8 is preferred.' });
        return needAdd('te', 50)(p);
      },
      onDone: (p, s) => { s.view = 'dissolved'; s.vol = 50; s.solvent = p.reagent; }, success: 'DNA rehydrated.' },
    { id: 'measure', title: 'Quantify by UV spectrophotometry', action: 'measure',
      text: 'Blank the microvolume spectrophotometer with the <b>same buffer the DNA is dissolved in</b>, then load 1.5 µL of DNA and measure.',
      validate: (p, s) => !p.blank ? 'Blank the instrument before measuring.' : p.blank !== (s.solvent || 'te') ? `Your DNA is dissolved in ${s.solvent === 'water' ? 'water' : 'TE'}, so blank with ${s.solvent === 'water' ? 'water' : 'TE'} — otherwise the buffer’s own absorbance (EDTA absorbs near 230 nm) is not subtracted.` : null,
      success: 'Spectrum recorded at 230, 260 and 280 nm.' },
    { id: 'interpret', title: 'Calculate yield and judge purity', action: 'interpret',
      text: 'From your reading, calculate the <b>total DNA yield (µg) in 50 µL</b> and decide what the A260/A280 and A260/A230 ratios say about purity.',
      hint: 'Yield (µg) = concentration (ng/µL) × volume (µL) ÷ 1000. Pure DNA: A260/A280 ≈ 1.8, A260/A230 ≈ 2.0–2.2.',
      validate: (p, s) => {
        const r = nanodrop(s);
        const y = (r.conc * 50) / 1000;
        const cl = classify(r);
        if (!(Math.abs(p.yield - y) / y <= 0.08)) return `Check the yield: concentration ${r.conc.toFixed(1)} ng/µL × 50 µL = ? ng, then convert to µg.`;
        if (!cl.includes(p.verdict)) return `Look again at the ratios: A260/A280 = ${r.r280.toFixed(2)}, A260/A230 = ${r.r230.toFixed(2)}.`;
        return null;
      },
      onDone: (p, s) => { s.verdict = p.verdict; s.yieldIn = p.yield; },
      success: (s) => `Correct — ${VERDICT[s.verdict]}.` },
  ],

  mount(ctx, ws) {
    const { h } = ctx;
    const S = ctx.state;

    /* ---------- pipette & reagent rack ---------- */
    const pipSeg = h('div', { class: 'vl-seg' }, Object.keys(PIPS).map((k) => h('button', { type: 'button', onclick: () => { S.pip = k; ctx.save(); refresh(); } }, k)));
    const volIn = h('input', { class: 'vl-input mono', type: 'number', min: 1, max: 1000, step: 1, value: S.pipVol, style: { width: '96px' } });
    volIn.addEventListener('input', () => { S.pipVol = +volIn.value; ctx.save(); refresh(); });
    const pipLbl = h('div', { class: 'vl-lcd sm' });
    const rack = h('div', { class: 'vl-reagents' }, Object.entries(REAG).map(([k, r]) => {
      const el = h('div', { class: 'vl-item', title: r.name }, h('span', { class: 'sw', style: { background: r.color } }), h('span', null, r.short));
      ctx.makeDraggable(el, () => ({ reagent: k }), () => `${S.pipVol} µL ${r.short} (${S.pip})`);
      return el;
    }));

    /* ---------- sample tube ---------- */
    const tube = h('div', { class: 'vl-tubebox', style: { textAlign: 'center', cursor: 'pointer' }, 'aria-label': 'Sample tube — drop reagents here' });
    function addReagent(k) {
      const p = { reagent: k, vol: S.pipVol, pip: S.pip };
      const ok = ctx.act('add', p);
      if (ok) { ctx.record(`Added ${p.vol} µL ${REAG[p.reagent].name}`, { pipette: p.pip }); ctx.save(); }
      refresh(); return ok;
    }
    ctx.makeDropTarget(tube, (d) => { if (d.reagent) addReagent(d.reagent); });

    /* ---------- instruments ---------- */
    const mixRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => doMix('vortex') }, '🌀 Vortex 20 s'),
      h('button', { class: 'vl-btn sm', onclick: () => doMix('invert') }, '🔄 Invert gently ×50'));
    function doMix(how) { if (ctx.act('mix', { how })) { ctx.record(how === 'vortex' ? 'Vortexed 20 s' : 'Inverted gently 50×', {}); ctx.save(); } refresh(); }

    const tempSel = h('select', { class: 'vl-select' }, [4, 37, 55, 65, 95].map((t) => h('option', { value: t, selected: t === S.heat.temp || null }, `${t} °C`)));
    const timeSel = h('select', { class: 'vl-select' }, [10, 30, 60].map((t) => h('option', { value: t, selected: t === S.heat.time || null }, `${t} min`)));
    const heatBtn = h('button', { class: 'vl-btn sm', onclick: () => {
      S.heat = { temp: +tempSel.value, time: +timeSel.value };
      if (ctx.act('heat', S.heat)) { ctx.record(`Heat block ${S.heat.temp} °C, ${S.heat.time} min`, {}); ctx.save(); }
      refresh();
    } }, '🔥 Incubate');

    const rotor = h('div', { class: 'vl-rotor' });
    const gSel = h('select', { class: 'vl-select' }, [500, 2000, 6000, 13000, 16000].map((g) => h('option', { value: g, selected: g === S.g || null }, `${g.toLocaleString()} × g`)));
    const tSel = h('select', { class: 'vl-select' }, [1, 2, 3, 5].map((t) => h('option', { value: t, selected: t === S.spinMin || null }, `${t} min`)));
    const runBtn = h('button', { class: 'vl-btn sm primary', onclick: () => {
      const r = S.rotor;
      if (!r.length) return ctx.feedback('warn', 'Load your sample tube into the rotor first (tap a slot).');
      const sample = r.find((x) => x.k === 'S'), bal = r.find((x) => x.k === 'B');
      const balanced = !!(sample && bal && Math.abs(sample.i - bal.i) === 6);
      S.g = +gSel.value; S.spinMin = +tSel.value;
      if (ctx.act('spin', { g: S.g, min: S.spinMin, balanced })) { ctx.record(`Centrifuged ${S.g} × g, ${S.spinMin} min`, { balanced }); S.rotor = []; ctx.save(); }
      else if (!balanced) { /* keep tubes so the student can fix positions */ }
      refresh();
    } }, '▶ Run centrifuge');
    function drawRotor() {
      rotor.innerHTML = '';
      const size = 168, cx = size / 2, R0 = 62;
      const svg = h('div', { style: { position: 'relative', width: size + 'px', height: size + 'px', margin: '0 auto' } });
      svg.append(h('div', { style: { position: 'absolute', inset: '6px', borderRadius: '50%', background: 'radial-gradient(circle,#4b5563,#1f2937)', border: '2px solid #6b7280' } }));
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const occ = S.rotor.find((x) => x.i === i);
        const b = h('button', { type: 'button', class: 'vl-slot' + (occ ? ' occ ' + occ.k : ''), title: `Slot ${i + 1}`, 'aria-label': `Rotor slot ${i + 1}${occ ? (occ.k === 'S' ? ' — sample' : ' — balance') : ''}`,
          style: { position: 'absolute', left: cx + R0 * Math.cos(a) - 13 + 'px', top: cx + R0 * Math.sin(a) - 13 + 'px', width: '26px', height: '26px', borderRadius: '50%', border: '2px solid #9ca3af',
            background: occ ? (occ.k === 'S' ? 'var(--accent)' : '#94a3b8') : '#111827', color: '#111', fontWeight: 800, fontSize: '11px', cursor: 'pointer', padding: 0 },
          onclick: () => {
            if (occ) { S.rotor = S.rotor.filter((x) => x.i !== i); }
            else if (!S.rotor.some((x) => x.k === 'S')) S.rotor.push({ i, k: 'S' });
            else if (!S.rotor.some((x) => x.k === 'B')) S.rotor.push({ i, k: 'B' });
            else return ctx.feedback('info', 'Two tubes are already loaded. Tap a tube to remove it.');
            ctx.save(); drawRotor();
          } }, occ ? occ.k : '');
        svg.append(b);
      }
      rotor.append(svg, h('div', { class: 'vl-small vl-muted', style: { textAlign: 'center', marginTop: '.3rem' } }, 'Tap a slot: 1st = sample (S), 2nd = balance tube (B). Tap again to remove.'));
    }

    const discardRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => doDiscard('pellet') }, '⬇ Pour off supernatant (keep pellet)'),
      h('button', { class: 'vl-btn sm', onclick: () => doDiscard('supernatant') }, '🗑 Discard pellet (keep supernatant)'));
    function doDiscard(keep) { if (ctx.act('discard', { keep })) { ctx.record(keep === 'pellet' ? 'Supernatant discarded' : 'Pellet discarded', {}); ctx.save(); } refresh(); }

    const newSel = h('select', { class: 'vl-select' },
      h('option', { value: 'iso' }, 'New tube: 300 µL isopropanol (100 %)'), h('option', { value: 'eth100' }, 'New tube: 800 µL ethanol (100 %)'),
      h('option', { value: 'eth70' }, 'New tube: 300 µL ethanol (70 %)'), h('option', { value: 'empty' }, 'New tube: empty'));
    newSel.value = S.newTube;
    newSel.addEventListener('change', () => { S.newTube = newSel.value; ctx.save(); });
    const transRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => doTransfer(false) }, '↪ Pour supernatant into new tube'),
      h('button', { class: 'vl-btn sm', onclick: () => doTransfer(true) }, '↪ Transfer everything (incl. pellet)'));
    function doTransfer(withPellet) { const p = { into: S.newTube, withPellet }; if (ctx.act('transfer', p)) { ctx.record('Supernatant transferred', { newTube: S.newTube, includedPellet: withPellet }); ctx.save(); } refresh(); }

    const dryRow = h('div', { class: 'vl-row' }, [[0, 'Use immediately'], [10, 'Air-dry 10 min'], [60, 'Air-dry 60 min']].map(([m, l]) =>
      h('button', { class: 'vl-btn sm', onclick: () => { if (ctx.act('dry', { min: m })) { ctx.record(`Pellet dried ${m} min`, {}); ctx.save(); } refresh(); } }, l)));

    const ndLcd = h('div', { class: 'vl-lcd' });
    const ndRow = h('div', { class: 'vl-row' },
      h('button', { class: 'vl-btn sm', onclick: () => { S.blank = 'te'; ctx.save(); ctx.feedback('info', 'Blanked with 1.5 µL TE buffer.'); refresh(); } }, 'Blank: TE'),
      h('button', { class: 'vl-btn sm', onclick: () => { S.blank = 'water'; ctx.save(); ctx.feedback('info', 'Blanked with 1.5 µL water.'); refresh(); } }, 'Blank: water'),
      h('button', { class: 'vl-btn sm primary', onclick: () => {
        if (!ctx.isDone('rehydrate')) return ctx.feedback('warn', 'There is no dissolved DNA to measure yet.');
        if (ctx.act('measure', { blank: S.blank })) { S.reading = nanodrop(S); const r = S.reading; ctx.record('UV spectrophotometry', { A230: r.a230.toFixed(3), A260: r.a260.toFixed(3), A280: r.a280.toFixed(3), 'ng/µL': r.conc.toFixed(1), '260/280': r.r280.toFixed(2), '260/230': r.r230.toFixed(2) }); ctx.save(); }
        refresh();
      } }, '▶ Measure 1.5 µL'));

    const yIn = h('input', { class: 'vl-input mono', type: 'number', step: '0.1', placeholder: 'µg', style: { width: '110px' } });
    const vSel = h('select', { class: 'vl-select' }, h('option', { value: '' }, 'Purity verdict…'), Object.entries(VERDICT).map(([k, v]) => h('option', { value: k }, v)));
    const intBtn = h('button', { class: 'vl-btn sm', onclick: () => {
      if (!S.reading) return ctx.feedback('warn', 'Measure the DNA first.');
      if (yIn.value === '' || !vSel.value) return ctx.feedback('warn', 'Enter the yield and choose a verdict.');
      ctx.act('interpret', { yield: +yIn.value, verdict: vSel.value }); ctx.save();
    } }, 'Check');

    const status = h('div', { class: 'vl-small vl-muted' });
    ws.append(h('div', { class: 'vl-ws-toolbar' }, h('b', { class: 'vl-small' }, 'Nucleic-acid bench'), h('span', { class: 'grow' }), status),
      h('div', { class: 'vl-ws-inner' }, h('div', { class: 'vl-split' },
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Sample tube (drop target)'), tube),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Micropipette'),
            h('div', { class: 'vl-row' }, pipSeg, volIn, h('span', { class: 'vl-small' }, 'µL')), pipLbl),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Reagent rack — drag (or tap) onto the tube'), rack),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Mixing'), mixRow)),
        h('div', { class: 'vl-col' },
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Microcentrifuge'), rotor, h('div', { class: 'vl-row', style: { marginTop: '.4rem' } }, gSel, tSel, runBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Heat block'), h('div', { class: 'vl-row' }, tempSel, timeSel, heatBtn)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Separate fractions'), discardRow, h('div', { class: 'vl-sep' }), newSel, h('div', { style: { marginTop: '.35rem' } }, transRow), h('div', { class: 'vl-sep' }), dryRow),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Microvolume UV spectrophotometer'), ndLcd, h('div', { style: { marginTop: '.4rem' } }, ndRow)),
          h('div', { class: 'vl-instr' }, h('div', { class: 'lbl' }, 'Analysis'),
            h('div', { class: 'vl-formula' }, 'ng/µL = A260 × 50 · yield (µg) = ng/µL × µL ÷ 1000'),
            h('div', { class: 'vl-row' }, yIn, vSel, intBtn))))));

    function refresh() {
      [...pipSeg.children].forEach((b) => b.classList.toggle('on', b.textContent === S.pip));
      const [a, b] = PIPS[S.pip];
      const ok = S.pipVol >= a && S.pipVol <= b;
      pipLbl.textContent = `${S.pip}  ${String(S.pipVol).padStart(4, ' ')} µL   range ${a}–${b} µL ${ok ? '' : '⚠ OUT OF RANGE'}`;
      pipLbl.style.color = ok ? '' : '#fca5a5';
      tube.innerHTML = tubeSVG(S.view, S);
      drawRotor();
      const r = S.reading;
      ndLcd.textContent = r
        ? `A230 ${r.a230.toFixed(3)}  A260 ${r.a260.toFixed(3)}  A280 ${r.a280.toFixed(3)}\n${r.conc.toFixed(1)} ng/µL   260/280 ${r.r280.toFixed(2)}   260/230 ${r.r230.toFixed(2)}`
        : `dsDNA mode   blank: ${S.blank ? S.blank.toUpperCase() : '— not set —'}`;
      ndLcd.style.whiteSpace = 'pre';
      status.textContent = `Tube volume ≈ ${S.vol} µL`;
    }
    refresh();
    return { update: refresh, api: { addReagent, slot: (i) => rotor.querySelectorAll('.vl-slot')[i]?.click(), focusAnalysis: () => { yIn.scrollIntoView({ block: 'center', behavior: 'smooth' }); yIn.focus({ preventScroll: true }); } } };
  },

  results(el, ctx) {
    const { h, charts } = ctx;
    const S = ctx.state;
    const r = S.reading || nanodrop(S);
    const P = 0.012 + S.q.protein, Sx = 0.03 + S.q.salt;
    const specEl = h('div'), barEl = h('div');
    const ideal = spectrum(r.trueDNA, 0, 0);
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'UV absorbance spectrum'), specEl,
        h('p', { class: 'vl-small vl-muted' }, 'Dashed: spectrum of the same amount of pure DNA. Extra absorbance at 230 nm indicates salt/organics; at 280 nm, protein.')),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Purity ratios vs. accepted values'), barEl)));
    charts.lineChart(specEl, { series: [
      { name: 'Your sample', points: spectrum(r.trueDNA, P, Sx), color: '#FBE39B' },
      { name: 'Pure DNA (same amount)', points: ideal, color: '#94a3b8', dashed: true }],
      x: { label: 'Wavelength (nm)', short: 'λ', min: 220, max: 320 }, y: { label: 'Absorbance (10 mm equivalent)', short: 'A', min: 0 },
      vlines: [{ v: 230, label: '230' }, { v: 260, label: '260' }, { v: 280, label: '280' }], height: 280 });
    charts.barChart(barEl, { categories: ['A260/A280', 'A260/A230'], series: [
      { name: 'Your DNA', values: [r.r280, r.r230], color: '#FBE39B' }, { name: 'Pure DNA (typical)', values: [1.85, 2.1], color: '#94a3b8' }],
      y: { label: 'Ratio', min: 0 }, height: 280 });

    const gel = h('div', { html: gelSVG(S.q.shear, S.q.rna > 10, r.massUg) });
    const cl = classify(r);
    el.append(h('div', { class: 'two' },
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Integrity check — 0.8 % agarose gel'), gel,
        h('p', { class: 'vl-small vl-muted' }, S.q.shear ? 'Sheared DNA runs as a smear from high to low size: the vortexing after release broke the long molecules.' : 'Intact genomic DNA runs as a single tight high-molecular-weight band above the largest ladder fragment, with no smear.')),
      h('div', { class: 'vl-card' }, h('div', { class: 'vl-h md', role: 'heading', 'aria-level': 3 }, 'Summary'),
        h('div', { class: 'vl-table-wrap', style: { marginTop: '.5rem' } }, h('table', { class: 'vl-table' }, h('tbody', null,
          [['A230', r.a230.toFixed(3)], ['A260', r.a260.toFixed(3)], ['A280', r.a280.toFixed(3)], ['Concentration (A260 × 50)', r.conc.toFixed(1) + ' ng/µL'],
            ['Total yield in 50 µL', ((r.conc * 50) / 1000).toFixed(2) + ' µg'], ['Theoretical DNA in 300 µL blood', (S.wbc * 0.3 * 6.6).toFixed(1) + ' µg (WBC ' + S.wbc + ' × 10⁶/mL)'],
            ['Recovery', (((r.conc * 50) / 1000 / (S.wbc * 0.3 * 6.6)) * 100).toFixed(0) + ' %'], ['A260/A280', r.r280.toFixed(2)], ['A260/A230', r.r230.toFixed(2)],
            ['Integrity', S.q.shear ? 'sheared (smear)' : 'high molecular weight'], ['Verdict', cl.map((c) => VERDICT[c]).join('; ')]].map(([k, v]) => h('tr', null, h('td', null, k), h('td', { class: 'num' }, v)))))),
        h('div', { class: 'vl-prose vl-small', style: { marginTop: '.6rem' }, html: explainQuality(S, r) }))));
    return {
      csv: () => ({ filename: 'lab03-dna-extraction.csv', rows: [
        ['# Simulated educational data — BSC Virtual Biology Labs, Lab 03 (salting-out DNA extraction model)'],
        ['quantity', 'value'],
        ['A230', r.a230.toFixed(4)], ['A260', r.a260.toFixed(4)], ['A280', r.a280.toFixed(4)], ['conc_ng_per_uL', r.conc.toFixed(2)],
        ['yield_ug_in_50uL', ((r.conc * 50) / 1000).toFixed(3)], ['A260_A280', r.r280.toFixed(3)], ['A260_A230', r.r230.toFixed(3)], ['sheared', S.q.shear ? 'yes' : 'no'],
        [], ['wavelength_nm', 'absorbance_sample', 'absorbance_pure_DNA'],
        ...spectrum(r.trueDNA, P, Sx).map(([w, a], i) => [w, a.toFixed(4), ideal[i][1].toFixed(4)]),
      ] }),
    };
  },

  troubleshoot: [
    { id: 'lowratio', title: 'A260/A280 = 1.52',
      scenario: 'A student obtains 180 ng/µL with A260/A280 = 1.52 and A260/A230 = 1.9. In the transfer step their notebook says “pipetted all liquid into isopropanol”.',
      render: (el, ctx) => ctx.charts.lineChart(el, { series: [{ name: 'Sample', points: spectrum(150, 0.6, 0.05), color: '#ef4444' }, { name: 'Pure DNA', points: spectrum(150, 0, 0), color: '#94a3b8', dashed: true }], x: { label: 'nm', min: 220, max: 320 }, y: { label: 'A', min: 0 }, height: 190 }),
      options: ['RNA contamination', 'Protein carried over with the supernatant (the protein pellet was disturbed)', 'Too much salt', 'Over-dried pellet'],
      answer: 1, explain: 'Protein absorbs at 280 nm, lowering A260/A280. Taking the pellet with the supernatant transfers precipitated protein into the DNA.',
      fix: 'Pour or pipette the supernatant off carefully, leaving the brown protein pellet; re-spin if the pellet is loose.' },
    { id: 'low230', title: 'Great A260/A280 but A260/A230 = 1.1',
      scenario: 'The DNA reads 1.86 for 260/280 but only 1.1 for 260/230, and PCR from it works poorly.',
      render: (el, ctx) => ctx.charts.lineChart(el, { series: [{ name: 'Sample', points: spectrum(150, 0.01, 1.6), color: '#ef4444' }, { name: 'Pure DNA', points: spectrum(150, 0, 0), color: '#94a3b8', dashed: true }], x: { label: 'nm', min: 220, max: 320 }, y: { label: 'A', min: 0 }, height: 190 }),
      options: ['Protein contamination', 'Salt / ethanol carry-over — the pellet was not washed with 70 % ethanol or not dried', 'RNA contamination', 'The DNA is sheared'],
      answer: 1, explain: 'Salts, EDTA and residual alcohol absorb strongly near 230 nm but hardly at 280 nm. They also inhibit polymerases.',
      fix: 'Wash the pellet with 70 % ethanol, drain it well and air-dry 5–15 min; or re-precipitate the DNA.' },
    { id: 'rna', title: 'A260/A280 = 2.08 and a haze at the bottom of the gel',
      scenario: 'Concentration seems very high (≈ 400 ng/µL), A260/A280 = 2.08, and on the gel a bright diffuse band runs ahead of the smallest ladder fragment.',
      render: (el) => { el.innerHTML = gelSVG(false, true, 14); },
      options: ['Protein contamination', 'RNA was not removed — RNase step skipped or inactive', 'Sheared DNA', 'Salt contamination'],
      answer: 1, explain: 'RNA absorbs at 260 nm (ratio ≈ 2.0–2.1) and inflates the apparent DNA concentration; small RNAs run as a diffuse low band.',
      fix: 'Treat with RNase A (37 °C, 15–30 min) before the salting-out step.' },
  ],

  challenge: {
    title: 'Diagnose the spectrophotometer readings',
    intro: 'A classmate diluted their DNA 1:10 in TE and measured it in a 1 cm cuvette. Calculate the concentration of the undiluted stock and diagnose its purity (simulated data).',
    mount(el, ctx) {
      const { h } = ctx;
      const box = h('div'), fb = h('div');
      let cur;
      const make = () => {
        const R = ctx.rng(Math.floor(Math.random() * 1e9));
        const kind = R.pick(['pure', 'protein', 'salt', 'rna']);
        const c = 60 + R() * 300;
        const P = kind === 'protein' ? 0.6 + R() * 0.6 : 0.01;
        const Sx = kind === 'salt' ? 1.2 + R() * 1.5 : 0.03;
        const rna = kind === 'rna' ? 120 + R() * 140 : 2;
        const cs = c / 10, Ps = P / 10, Ss = Sx / 10, rs = rna / 10;
        const a260 = cs / 50 + rs / 40 + 0.57 * Ps, a280 = cs / 50 / 1.88 + rs / 40 / 2.05 + Ps, a230 = cs / 50 / 2.25 + rs / 40 / 2.2 + 2.5 * Ps + Ss;
        cur = { kind, a260, a280, a230, stock: a260 * 50 * 10 };
        box.innerHTML = '';
        fb.innerHTML = '';
        const cIn = h('input', { class: 'vl-input mono', type: 'number', placeholder: 'ng/µL', style: { width: '120px' } });
        const sel = h('select', { class: 'vl-select' }, h('option', { value: '' }, 'Diagnosis…'), Object.entries(VERDICT).map(([k, v]) => h('option', { value: k }, v)));
        box.append(h('div', { class: 'vl-lcd' }, `Dilution 1:10 · path 1 cm\nA230 ${a230.toFixed(3)}   A260 ${a260.toFixed(3)}   A280 ${a280.toFixed(3)}`),
          h('div', { class: 'vl-row', style: { marginTop: '.5rem' } }, h('span', { class: 'vl-small' }, 'Stock concentration'), cIn, sel,
            h('button', { class: 'vl-btn sm primary', onclick: () => {
              ctx.attempt();
              const cOk = Math.abs(+cIn.value - cur.stock) / cur.stock <= 0.05;
              const r = { r280: a260 / a280, r230: a260 / a230 };
              const okK = classify(r).includes(sel.value);
              fb.innerHTML = '';
              fb.append(h('div', { class: `vl-fb ${cOk && okK ? 'ok' : 'err'}`, html: cOk && okK
                ? `<b>Correct.</b> ${a260.toFixed(3)} × 50 × 10 = ${cur.stock.toFixed(0)} ng/µL; 260/280 = ${r.r280.toFixed(2)}, 260/230 = ${r.r230.toFixed(2)}.`
                : `${cOk ? '✓ concentration' : '✗ concentration — remember A260 × 50 µg/mL × dilution factor (µg/mL = ng/µL)'} · ${okK ? '✓ diagnosis' : '✗ diagnosis — compute both ratios'}` }));
              if (cOk && okK) ctx.solved();
            } }, 'Check')));
        box.querySelector('.vl-lcd').style.whiteSpace = 'pre';
      };
      el.append(box, fb, h('div', { style: { marginTop: '.5rem' } }, h('button', { class: 'vl-btn sm ghost', onclick: make }, '↻ New sample')));
      make();
    },
  },

  quiz: [
    { type: 'mcq', q: 'Why are red blood cells lysed and discarded at the start of a blood DNA extraction?',
      options: ['They contain most of the genomic DNA', 'Mammalian erythrocytes have no nucleus, and their haemoglobin inhibits enzymes such as Taq polymerase', 'They make the DNA pellet too large', 'RBC lysis solution activates proteinase K'],
      answer: 1, explain: 'Genomic DNA comes from the nucleated white cells. Haem is a potent PCR inhibitor, so the erythrocyte contents are removed.' },
    { type: 'mcq', q: 'What is the role of EDTA in the lysis and TE buffers?',
      options: ['It precipitates proteins', 'It chelates Mg²⁺, which DNases require', 'It dissolves membranes', 'It raises the pH to 12'],
      answer: 1, explain: 'Without free Mg²⁺ most nucleases cannot cut DNA, so EDTA protects the DNA during extraction and storage.' },
    { type: 'mcq', q: 'In the salting-out step, the DNA is found in…',
      options: ['the protein pellet', 'the supernatant after centrifugation', 'both fractions equally', 'neither; it is destroyed by salt'],
      answer: 1, explain: 'High salt precipitates denatured proteins, which pellet; DNA remains soluble in the supernatant and is then precipitated with alcohol.' },
    { type: 'calc', q: 'A DNA sample diluted 1:20 gives A260 = 0.25 (1 cm). What is the concentration of the stock and the total yield in 50 µL?',
      options: ['12.5 ng/µL; 0.63 µg', '250 ng/µL; 12.5 µg', '250 ng/µL; 1.25 µg', '0.25 µg/µL; 50 µg'],
      answer: 1, explain: '0.25 × 50 µg/mL × 20 = 250 µg/mL = 250 ng/µL; × 50 µL = 12,500 ng = 12.5 µg.' },
    { type: 'data', q: 'A sample reads A260/A280 = 1.55 and A260/A230 = 2.05. The most likely contaminant is…',
      options: ['RNA', 'Protein (or phenol)', 'Guanidine / salt', 'None — the DNA is pure'],
      answer: 1, explain: 'A low 260/280 with a normal 260/230 points to a 280 nm absorber — protein (phenol also absorbs at ~270–275 nm).' },
    { type: 'troubleshoot', q: 'The DNA ran as a long smear from the well to ~500 bp. Which step most likely caused this?',
      options: ['Using isopropanol instead of ethanol', 'Vortexing after the DNA had been released and precipitated', 'Blanking with TE', 'Incubating proteinase K at 55 °C'],
      answer: 1, explain: 'Long genomic DNA is fragile; vigorous vortexing or forceful pipetting once it is released shears it into random fragments.' },
    { type: 'mcq', q: 'Why is the pellet washed with 70 % rather than 100 % ethanol?',
      options: ['70 % ethanol dissolves DNA', 'The water in 70 % ethanol dissolves residual salt while DNA stays insoluble', '100 % ethanol denatures DNA', '70 % ethanol is cheaper'],
      answer: 1, explain: 'Salt is poorly soluble in absolute ethanol. 70 % ethanol removes it without redissolving the DNA.' },
    { type: 'interpret', q: 'Sample X reads 520 ng/µL, A260/A280 = 2.09, and the gel shows a diffuse band below 100 bp. Is the DNA concentration reliable?',
      options: ['Yes — it is the A260 value', 'No — RNA contributes to A260, so the DNA concentration is over-estimated', 'No — protein lowers A260', 'Yes — RNA does not absorb UV'],
      answer: 1, explain: 'A260 measures all nucleic acids. RNA (ratio ≈ 2.0–2.1, diffuse low band) inflates the apparent DNA concentration; treat with RNase or use a dsDNA-specific dye assay.' },
  ],
};

function explainQuality(S, r) {
  const lines = [];
  if (S.q.protein > 0.2) lines.push('Protein carry-over (incomplete digestion, gentle mixing of the salt, or a disturbed protein pellet) lowered A260/A280.');
  if (S.q.salt > 0.3) lines.push('Salt or ethanol carry-over (inadequate 70 % ethanol wash or insufficient drying) lowered A260/A230.');
  if (S.q.overdry) lines.push('The over-dried pellet did not fully redissolve, reducing the measured yield.');
  if (S.q.shear) lines.push('Vortexing after DNA release sheared the genomic DNA.');
  if (!lines.length) lines.push('Every critical step was performed correctly: the DNA is clean, intact and in good yield.');
  return `<p>${lines.join(' ')}</p><p>Typical salting-out yields from 300 µL of blood are about 5–15 µg, depending mainly on the white-cell count.</p>`;
}

function gelSVG(shear, rna, ug) {
  const lad = [23130, 9416, 6557, 4361, 2322, 2027, 564];
  const y = (bp) => 40 + 170 * (1 - (Math.log10(bp) - Math.log10(400)) / (Math.log10(40000) - Math.log10(400)));
  const bright = Math.min(1, 0.4 + (ug || 8) / 20);
  return `<svg class="vl-scene" viewBox="0 0 320 230" style="max-width:340px;margin:0 auto" role="img" aria-label="Agarose gel image">
  <rect x="0" y="0" width="320" height="230" rx="10" fill="#0b0f19"/>
  <rect x="40" y="22" width="40" height="8" fill="#1f2937"/><rect x="140" y="22" width="40" height="8" fill="#1f2937"/>
  ${lad.map((b) => `<rect x="42" y="${y(b)}" width="36" height="3" fill="#fb923c" opacity="${b === 23130 ? 0.9 : 0.7}"/><text x="34" y="${y(b) + 3}" text-anchor="end" fill="#9ca3af" font-size="8">${b >= 1000 ? (b / 1000).toFixed(1) + ' kb' : b + ' bp'}</text>`).join('')}
  ${shear ? `<defs><linearGradient id="sm" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fb923c" stop-opacity="${0.9 * bright}"/><stop offset="1" stop-color="#fb923c" stop-opacity="0.05"/></linearGradient></defs><rect x="142" y="${y(30000)}" width="36" height="${y(400) - y(30000)}" fill="url(#sm)"/>`
    : `<rect x="142" y="${y(30000)}" width="36" height="5" rx="1" fill="#fdba74" opacity="${bright}"/>`}
  ${rna ? `<rect x="142" y="${y(450)}" width="36" height="16" rx="6" fill="#fb923c" opacity=".55" filter="blur(1px)"/>` : ''}
  <text x="60" y="222" text-anchor="middle" fill="#cbd5e1" font-size="10">λ HindIII</text><text x="160" y="222" text-anchor="middle" fill="#cbd5e1" font-size="10">gDNA</text>
  <text x="300" y="30" text-anchor="end" fill="#ef4444" font-size="9">− wells</text><text x="300" y="215" text-anchor="end" fill="#ef4444" font-size="9">+</text>
</svg>`;
}

function tubeSVG(view, S) {
  const V = {
    blood: { liq: '#7f1d1d', lvl: 0.25 }, rbcmix: { liq: '#991b1b', lvl: 0.95, op: 0.75 },
    wbcpellet: { liq: '#b91c1c', lvl: 0.95, op: 0.6, pel: '#f8fafc' }, pellet: { liq: '#fecaca', lvl: 0.05, pel: '#f8fafc' },
    lysate: { liq: '#e0f2fe', lvl: 0.27, op: 0.7 }, salt: { liq: '#e5e7eb', lvl: 0.35 }, cloudy: { liq: '#d6d3d1', lvl: 0.35, cloud: true },
    protpellet: { liq: '#f1f5f9', lvl: 0.35, op: 0.6, pel: '#78350f' }, alcohol: { liq: '#ecfeff', lvl: 0.6, op: 0.45 },
    threads: { liq: '#ecfeff', lvl: 0.6, op: 0.45, threads: true }, dnapellet: { liq: '#ecfeff', lvl: 0.6, op: 0.35, pel: '#ffffff' },
    drained: { liq: null, pel: '#ffffff' }, dry: { liq: null, pel: '#f1f5f9' }, dissolved: { liq: '#cffafe', lvl: 0.06, op: 0.8 },
  }[view] || { liq: null };
  const top = 30, bot = 182, H = bot - top;
  const ly = V.liq ? bot - H * V.lvl : bot;
  return `<svg viewBox="0 0 140 200" width="150" height="210" role="img" aria-label="1.5 mL microcentrifuge tube, current contents: ${view}">
  <defs><clipPath id="tclip"><path d="M40 ${top} h60 v100 l-22 52 h-16 l-22 -52 z"/></clipPath></defs>
  <rect x="34" y="14" width="72" height="16" rx="4" fill="#e2e8f0" stroke="#94a3b8"/>
  <g clip-path="url(#tclip)">
    ${V.liq ? `<rect x="30" y="${ly}" width="80" height="${bot - ly + 4}" fill="${V.liq}" opacity="${V.op ?? 1}"/>` : ''}
    ${V.cloud ? [...Array(26)].map((_, i) => `<circle cx="${48 + ((i * 37) % 44)}" cy="${ly + 8 + ((i * 53) % Math.max(10, bot - ly - 10))}" r="1.8" fill="#a8a29e"/>`).join('') : ''}
    ${V.threads ? `<path d="M58 ${ly + 18} q10 12 2 24 q-8 12 6 20 M74 ${ly + 14} q-8 16 4 28 q8 10 -2 22" stroke="#fff" stroke-width="2.6" fill="none" opacity=".95"/>` : ''}
    ${V.pel ? `<ellipse cx="70" cy="${bot - 6}" rx="9" ry="5" fill="${V.pel}"/>` : ''}
  </g>
  <path d="M40 ${top} h60 v100 l-22 52 h-16 l-22 -52 z" fill="rgba(226,232,240,.12)" stroke="#cbd5e1" stroke-width="2"/>
  <text x="70" y="198" text-anchor="middle" fill="currentColor" font-size="9" opacity=".7">${S.vol ? '≈ ' + S.vol + ' µL' : 'pellet only'}</text>
</svg>`;
}

/* =====================================================================
   3D bench — every control of the panel is reachable from real equipment.
   The panel stays the single source of truth; the bench drives it.
   ===================================================================== */
const LIQ = {
  blood: ['#6b0710', 0.95], rbcmix: ['#9b1520', 0.7], wbcpellet: ['#9b1520', 0.7], pellet: ['#d9b7b0', 0.8], lysate: ['#eef2f6', 0.75],
  salt: ['#eef2f6', 0.75], cloudy: ['#d8ccb6', 0.92], protpellet: ['#f2f4f6', 0.55], alcohol: ['#f4f7fa', 0.5], threads: ['#f4f7fa', 0.5],
  dnapellet: ['#f4f7fa', 0.5], drained: ['#f4f7fa', 0.5], dry: ['#f4f7fa', 0.5], dissolved: ['#f1f6fa', 0.6],
};
const PELLET = { wbcpellet: '#f3efe6', pellet: '#f0e6dc', protpellet: '#6b4a2b', dnapellet: '#ffffff', drained: '#ffffff', dry: '#f5f5ef', threads: null };

export const bench3d = {
  views: {
    bench: { label: 'Bench', pos: [0.08, 0.62, 0.98], target: [0.08, 0.05, -0.08] },
    prep: { label: 'Reagents', pos: [-0.36, 0.34, 0.46], target: [-0.32, 0.05, -0.08] },
    spin: { label: 'Centrifuge', pos: [0.42, 0.46, 0.3], target: [0.42, 0.09, -0.12] },
    spectro: { label: 'Spectrophotometer', pos: [0.74, 0.32, 0.36], target: [0.72, 0.06, -0.04] },
  },
  shelf: [['Tris-HCl 1 M', '#0969da'], ['EDTA 0.5 M', '#1a7f37'], ['SDS 10%', '#9a6700'], ['Isopropanol', '#8250df'], ['Ethanol 100%', '#cf222e']],
  targets: { rbc: 'reag_rbc', spin1: 'centrifuge', discard1: 'tube', lyse: 'reag_lysis', protk: 'reag_protk', digest: 'heat', rnase: 'reag_rnase', rnaseInc: 'heat',
    salt: 'reag_nacl', mixSalt: 'tube', spin2: 'centrifuge', transfer: 'newtube', precip: 'tube', spin3: 'centrifuge', discard2: 'tube', wash: 'tube', dry: 'tube',
    rehydrate: 'reag_te', measure: 'nanodrop', interpret: 'laptop' },
  async build(B, ctx, api) {
    const M = await import('../models3d.js');
    const { THREE, MD } = await import('../bench3d.js');
    const S = () => ctx.state;
    const P = B.panel;
    const sels = () => P.querySelectorAll('select');
    const selByOpt = (txt) => [...sels()].find((s) => [...s.options].some((o) => o.text.includes(txt)));
    const cycle = (sel, dir = 1) => { const o = [...sel.options]; const i = o.findIndex((x) => x.value === sel.value); B.setField(sel, o[(i + dir + o.length) % o.length].value); };

    // --- reagent bottles -------------------------------------------------
    const keys = Object.keys(REAG);
    keys.forEach((k, i) => {
      const r = REAG[k];
      const b = MD.bottle({ label: r.short, color: '#33415c', capColor: new THREE.Color(r.color).getHex(), sub: k === 'protk' || k === 'rnase' ? 'enzyme · keep cold' : 'molecular grade', scale: 0.4 });
      b.userData.liquid.set(250000, r.color);
      B.add('reag_' + k, b, { x: -0.64 + i * 0.056, z: -0.25 + (i % 2) * 0.05, label: `${r.name} — drag onto the sample tube, or tap to pipette`, drag: true, liftY: 0.12,
        tap: (pt, scr) => reagMenu(k, scr) });
    });
    function reagMenu(k, scr) {
      const s = S();
      B.menu(REAG[k].name, [
        { label: `Pipette <b>${s.pipVol} µL</b> with the <b>${s.pip}</b> into the sample tube`, fn: () => dispense(k) },
        { label: 'Change pipette / volume…', fn: () => pipMenu(s.pip, scr, () => reagMenu(k, scr)) }], scr);
    }
    function dispense(k) {
      const ok = api.addReagent(k);
      const pip = B.get('pip_' + S().pip);
      if (pip) B.animate(500, (t) => { pip.userData.plunger.position.y = pip.userData.plungerRest - Math.sin(t * Math.PI) * 0.008; });
      if (ok) B.pulse('tube');
    }

    // --- pipettes on a stand --------------------------------------------
    const stand = MD.pipetteStand(3);
    B.add('stand', stand, { x: -0.1, z: -0.22, hit: false });
    ['P20', 'P200', 'P1000'].forEach((k, i) => {
      const p = MD.pipette(k);
      B.add('pip_' + k, p, { parent: stand.userData.anchors[i], label: `${k} micropipette (${PIPS[k][0]}–${PIPS[k][1]} µL) — tap to select and set the volume`, tap: (pt, scr) => pipMenu(k, scr) });
    });
    function pipMenu(k, scr, back) {
      if (S().pip !== k) B.press(new RegExp(`^${k}$`));
      const [a, b] = PIPS[k];
      const presets = { P20: [2, 3, 5, 10, 20], P200: [20, 50, 100, 150, 200], P1000: [100, 300, 500, 800, 900, 1000] }[k];
      const volIn = P.querySelector('input[type=number]');
      B.menu(`${k} · set volume (range ${a}–${b} µL)`, [
        ...presets.map((v) => ({ label: `${v} µL${S().pipVol === v ? ' ✓' : ''}`, fn: () => { B.setField(volIn, v); back?.(); } })),
        { label: 'Other pipettes…', fn: () => B.menu('Choose a pipette', ['P20', 'P200', 'P1000'].map((x) => ({ label: x + (S().pip === x ? ' ✓' : ''), fn: () => pipMenu(x, scr, back) })), scr) }], scr);
    }

    // --- sample tube & new tube in a rack --------------------------------
    const rack = MD.tubeRack(4, 2);
    B.add('rack', rack, { x: -0.2, z: 0.12, hit: false });
    const tube = MD.microTube({ label: 'S', capLabel: 'S' });
    tube.userData.cap.rotation.x = -1.9;
    const pel = M.mesh(new THREE.SphereGeometry(0.0021, 14, 10), M.std(0xffffff), 0, 0.0035, -0.001); pel.scale.y = 0.6; tube.add(pel); tube.userData.pellet = pel;
    const threads = new THREE.Group();
    for (let i = 0; i < 9; i++) { const c = M.mesh(new THREE.TorusGeometry(0.0016 + Math.random() * 0.0015, 0.00035, 6, 14), M.std(0xffffff, { roughness: 0.9 }), (Math.random() - 0.5) * 0.004, 0.012 + i * 0.0014, (Math.random() - 0.5) * 0.004); c.rotation.set(Math.random() * 3, Math.random() * 3, 0); threads.add(c); }
    tube.add(threads); tube.userData.threads = threads;
    B.add('tube', tube, { parent: rack.userData.anchors[1], label: 'Sample tube — tap to mix or separate fractions; drag to the vortex, heat block or centrifuge', drag: true, liftY: 0.1, minSize: 0.024,
      tap: (pt, scr) => tubeMenu(scr),
      drop: (from) => { if (from.startsWith('reag_')) { dispense(from.slice(5)); } return false; }, accept: (f) => f.startsWith('reag_') });
    function tubeMenu(scr) {
      const items = [
        { label: '🌀 Vortex 20 s', fn: () => mix('vortex') },
        { label: '🔄 Invert gently ×50', fn: () => mix('invert') },
        { label: '⬇ Pour off supernatant (keep pellet)', fn: () => B.press('Pour off supernatant') },
        { label: '🗑 Discard pellet (keep supernatant)', fn: () => B.press('Discard pellet') },
        { label: '↪ Pour supernatant into the new tube…', fn: () => newTubeMenu(scr) },
        { label: '💨 Air-dry the pellet…', fn: () => B.menu('Drying', [['Use immediately', 'Use immediately'], ['Air-dry 10 min', 'Air-dry 10 min'], ['Air-dry 60 min', 'Air-dry 60 min']].map(([l, t]) => ({ label: l, fn: () => B.press(t) })), scr) },
      ];
      B.menu(`Sample tube · ≈ ${S().vol} µL`, items, scr);
    }
    async function mix(how) {
      const g = B.get('tube');
      if (how === 'vortex') { await B.place('tube', { parent: vtx.userData.head, y: 0.004, dur: 380, setHome: false }); await B.animate(900, (k) => { g.position.x = Math.sin(k * 90) * 0.0015; g.position.z = Math.cos(k * 90) * 0.0015; }); }
      else { await B.animate(900, (k) => { g.rotation.z = Math.sin(k * Math.PI * 6) * Math.PI * 0.95; }); g.rotation.z = 0; }
      B.press(how === 'vortex' ? 'Vortex 20 s' : 'Invert gently');
      if (how === 'vortex') B.goHome('tube');
    }
    const nt = MD.microTube({ label: 'N', capLabel: 'N' }); nt.userData.cap.rotation.x = -1.9;
    B.add('newtube', nt, { parent: rack.userData.anchors[2], label: 'Fresh 1.5 mL tube — tap to fill it with precipitant and pour the supernatant in', minSize: 0.024,
      tap: (pt, scr) => newTubeMenu(scr), drop: (from, scr) => { if (from === 'tube') newTubeMenu(scr); return false; }, accept: (f) => f === 'tube' });
    function newTubeMenu(scr) {
      const sel = selByOpt('New tube:');
      B.menu('New tube', [
        ...[...sel.options].map((o) => ({ label: o.text.replace('New tube: ', 'Contains: ') + (sel.value === o.value ? ' ✓' : ''), keep: true, fn: () => { B.setField(sel, o.value); newTubeMenu(scr); } })),
        { label: '↪ Pour supernatant into it (leave the pellet)', fn: () => B.press('Pour supernatant into new tube') },
        { label: '↪ Transfer everything (incl. pellet)', fn: () => B.press('Transfer everything') }], scr);
    }

    // --- vortex -----------------------------------------------------------
    const vtx = MD.vortex();
    B.add('vortex', vtx, { x: 0.0, z: 0.13, label: 'Vortex mixer — drag the tube here (or tap) to vortex 20 s', tap: () => mix('vortex'),
      drop: (from) => { if (from === 'tube') mix('vortex'); return false; }, accept: (f) => f === 'tube' });

    // --- heat block ------------------------------------------------------
    const hb = M.heatBlock(6);
    B.add('heat', hb, { x: 0.17, z: -0.17, label: 'Dry heat block — tap to set temperature/time and incubate', tap: (pt, scr) => heatMenu(scr),
      drop: (from, scr) => { if (from === 'tube') heatMenu(scr); return false; }, accept: (f) => f === 'tube' });
    function heatMenu(scr) {
      const tS = selByOpt('°C'), mS = [...sels()].find((s) => s !== tS && [...s.options].some((o) => o.value === '10'));
      B.menu('Heat block', [
        { label: `Temperature: <b>${tS.value} °C</b> ▲`, keep: true, fn: () => { cycle(tS, 1); heatMenu(scr); } },
        { label: `Temperature: <b>${tS.value} °C</b> ▼`, keep: true, fn: () => { cycle(tS, -1); heatMenu(scr); } },
        { label: `Time: <b>${mS.value} min</b> — change`, keep: true, fn: () => { cycle(mS, 1); heatMenu(scr); } },
        { label: '🔥 Place tube & incubate', fn: incubate }], scr);
    }
    async function incubate() {
      await B.place('tube', { parent: hb.userData.anchors[2], dur: 420, setHome: false });
      await B.animate(900, () => {});
      B.press('Incubate'); B.goHome('tube');
    }

    // --- microcentrifuge -------------------------------------------------
    const cf = MD.microcentrifuge();
    cf.userData.lid.rotation.x = -1.75;
    B.add('centrifuge', cf, { x: 0.42, z: -0.12, label: 'Microcentrifuge — tap a rotor slot to load; tap the body to set speed/time and run', tap: (pt, scr) => cfMenu(scr),
      drop: (from, scr) => { if (from === 'tube') cfMenu(scr); return false; }, accept: (f) => f === 'tube' });
    const slotTubes = [];
    cf.userData.anchors.forEach((a, i) => {
      const s = new THREE.Group();
      const disc = M.mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.002, 16), new THREE.MeshBasicMaterial({ color: 0x0b1220, transparent: true, opacity: 0.35 }), 0, 0.0245, 0);
      s.add(disc);
      const t = MD.microTube({ capLabel: '' }); t.visible = false; s.add(t);
      a.add(s); slotTubes.push(t);
      B.add('slot' + i, s, { keep: true, label: `Rotor position ${i + 1} — tap to load/unload a tube (1st = sample, 2nd = balance)`, pad: 0.004, minSize: 0.016, tap: () => api.slot(i) });
    });
    function cfMenu(scr) {
      const gS = selByOpt('× g'), tS = [...sels()].find((s) => [...s.options].some((o) => o.text === '1 min'));
      B.menu('Microcentrifuge', [
        { label: `Speed: <b>${(+gS.value).toLocaleString()} × g</b> ▲`, keep: true, fn: () => { cycle(gS, 1); cfMenu(scr); } },
        { label: `Speed: <b>${(+gS.value).toLocaleString()} × g</b> ▼`, keep: true, fn: () => { cycle(gS, -1); cfMenu(scr); } },
        { label: `Time: <b>${tS.value} min</b> — change`, keep: true, fn: () => { cycle(tS, 1); cfMenu(scr); } },
        { label: '▶ Close lid & run', fn: spin }], scr);
    }
    async function spin() {
      if (!S().rotor.length) { B.press('Run centrifuge'); return; }
      const lid = cf.userData.lid, rot = cf.userData.rotor;
      await B.tween(lid, { rotation: { x: 0 } }, 350);
      const r0 = rot.rotation.y;
      const tmin = [...sels()].find((s) => [...s.options].some((o) => o.text === '1 min')).value;
      B._spinning = true;
      cf.userData.display.update({ speed: (+selByOpt('× g').value).toLocaleString(), time: `${String(tmin).padStart(2, '0')}:00`, running: true, status: 'RUN', statusColor: '#5ef0ff' });
      await B.animate(1600, (k) => { rot.rotation.y = r0 + k * k * 60; });
      B._spinning = false;
      B.press('Run centrifuge');
      await B.tween(lid, { rotation: { x: -1.75 } }, 350);
    }

    // --- NanoDrop + laptop ----------------------------------------------
    const nd = M.nanodrop();
    B.add('nanodrop', nd, { x: 0.68, z: -0.1, label: 'Microvolume UV spectrophotometer — tap to blank or measure', tap: (pt, scr) => B.menu('Microvolume spectrophotometer', [
      { label: 'Blank with 1.5 µL TE buffer', fn: () => ndRun('Blank: TE') },
      { label: 'Blank with 1.5 µL water', fn: () => ndRun('Blank: water') },
      { label: '▶ Load 1.5 µL DNA & measure', fn: () => ndRun('Measure 1.5') }], scr) });
    async function ndRun(btn) {
      const arm = nd.userData.arm; nd.userData.drop.visible = true;
      await B.tween(arm, { rotation: { x: 0 } }, 250); await B.animate(500, () => {});
      B.press(btn);
      await B.tween(arm, { rotation: { x: -1.1 } }, 300); nd.userData.drop.visible = false;
    }
    nd.userData.arm.rotation.x = -1.1;
    const lap = M.laptop();
    B.add('laptop', lap, { x: 0.86, z: 0.06, rotY: -0.5, label: 'Analysis laptop — tap to enter yield and purity verdict', tap: () => api.focusAnalysis() });

    B.ready = true; B.refresh();
  },
  update(B, S, ctx) {
    if (!B.ready) return;
    const t = B.get('tube');
    const [col, op] = LIQ[S.view] || LIQ.blood;
    t.userData.liquid.set(Math.max(0, S.vol), col); t.userData.liquid.mat.opacity = op;
    const pc = PELLET[S.view];
    t.userData.pellet.visible = !!pc; if (pc) t.userData.pellet.material.color.set(pc);
    t.userData.pellet.scale.setScalar(S.view === 'protpellet' ? 1.25 : S.view === 'wbcpellet' || S.view === 'pellet' ? 0.9 : 0.7); t.userData.pellet.scale.y *= 0.6;
    t.userData.threads.visible = S.view === 'threads';
    // new tube content
    const nt = B.get('newtube');
    const used = ['alcohol', 'threads', 'dnapellet', 'drained', 'dry', 'dissolved'].includes(S.view);
    nt.visible = !used;
    nt.userData.liquid.set(used ? 0 : S.newTube === 'empty' ? 0 : S.newTube === 'eth100' ? 800 : 300, '#f6f9fc');
    // rotor occupancy
    const cf = B.get('centrifuge');
    cf.userData.anchors.forEach((a, i) => {
      const occ = S.rotor.find((x) => x.i === i);
      const tb = a.children[0].children[1]; tb.visible = !!occ;
      if (occ) tb.userData.liquid.set(occ.k === 'S' ? Math.max(40, S.vol) : Math.max(40, S.vol), occ.k === 'S' ? (LIQ[S.view] || LIQ.blood)[0] : '#e6eef6');
    });
    if (!B._spinning) cf.userData.display.update({ speed: S.g.toLocaleString(), time: `${String(S.spinMin).padStart(2, '0')}:00`, running: false, status: S.rotor.length === 2 ? (Math.abs(S.rotor[0].i - S.rotor[1].i) === 6 ? 'BAL OK' : 'IMBAL') : S.rotor.length ? 'LOAD 2' : '', statusColor: S.rotor.length === 2 && Math.abs(S.rotor[0].i - S.rotor[1].i) === 6 ? '#7dff8a' : '#ffcf5a' });
    B.get('heat').userData.display.update(`${S.heat.temp} °C`);
    // pipettes: selected one shows its volume and is raised slightly
    ['P20', 'P200', 'P1000'].forEach((k) => {
      const p = B.get('pip_' + k); const on = S.pip === k;
      p.position.y = on ? 0.015 : 0;
      if (on) p.userData.display.update(String(S.pipVol));
    });
    B.tag('tube', `≈ ${S.vol} µL`, { dy: 0.03 });
    const r = S.reading;
    B.tag('nanodrop', r ? `${r.conc.toFixed(1)} ng/µL · 260/280 ${r.r280.toFixed(2)} · 260/230 ${r.r230.toFixed(2)}` : `blank: ${S.blank ? S.blank.toUpperCase() : '—'}`, { dy: 0.04, cls: r ? 'ok' : '' });
  },
};
