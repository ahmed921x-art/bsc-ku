// =====================================================================
//  Virtual Biology Labs — registry
//  One entry per laboratory. The hub (labs.html) and the lab shell
//  (lab.html?id=…) both read this list; adding a lab = adding an entry
//  here plus a module in labs/js/labs/. See labs/README.md.
// =====================================================================

export const DISCIPLINES = {
  micro:  { key: 'micro',  name: 'Microbiology',      nameAr: 'الأحياء الدقيقة',     color: '#E28C99', ink: '#b4475a', icon: '🦠' },
  mol:    { key: 'mol',    name: 'Molecular Biology', nameAr: 'البيولوجيا الجزيئية', color: '#FBE39B', ink: '#a27b06', icon: '🧬' },
  plant:  { key: 'plant',  name: 'Plant Biology',     nameAr: 'بيولوجيا النبات',     color: '#CEF516', ink: '#5d7a00', icon: '🌱' },
  animal: { key: 'animal', name: 'Animal Biology',    nameAr: 'بيولوجيا الحيوان',    color: '#9FE0F2', ink: '#19809c', icon: '🐢' },
};

export const DIFFICULTY = {
  intro: { key: 'intro', name: 'Introductory', nameAr: 'تمهيدي' },
  inter: { key: 'inter', name: 'Intermediate', nameAr: 'متوسط' },
  adv:   { key: 'adv',   name: 'Advanced',     nameAr: 'متقدم' },
};

const I = (p) => `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;

export const LABS = [
  {
    id: 'streak-plate', num: '01', discipline: 'micro', difficulty: 'intro', minutes: 30,
    title: 'Bacterial Isolation & the Streak Plate Technique',
    titleAr: 'عزل البكتيريا وتقنية التخطيط على الأطباق',
    summary: 'Flame a loop, streak a mixed culture across four quadrants, incubate, and pick a truly isolated colony.',
    keywords: 'aseptic technique loop agar petri colony morphology isolation quadrant',
    module: './labs/lab01-streak.js',
    icon: I('<ellipse cx="24" cy="26" rx="19" ry="15"/><path d="M10 22c6-4 10 4 15 0s9-4 13 0"/><circle cx="17" cy="31" r="1.6"/><circle cx="27" cy="33" r="1.6"/><circle cx="33" cy="29" r="1.2"/>'),
  },
  {
    id: 'growth-curve', num: '02', discipline: 'micro', difficulty: 'inter', minutes: 40,
    title: 'The Bacterial Growth Curve',
    titleAr: 'منحنى النمو البكتيري',
    summary: 'Blank a spectrophotometer, sample a shaking culture at OD600, and resolve lag, exponential, stationary and death phases.',
    keywords: 'od600 spectrophotometer cuvette doubling time generation time growth rate phases viable count',
    module: './labs/lab02-growth.js',
    icon: I('<path d="M6 40h36M6 40V8"/><path d="M8 37c6 0 8-1 11-8s5-17 11-18 10 1 12 2"/>'),
  },
  {
    id: 'dna-extraction', num: '03', discipline: 'mol', difficulty: 'inter', minutes: 35,
    title: 'Genomic DNA Extraction',
    titleAr: 'استخلاص الحمض النووي الجيني',
    summary: 'Lyse cells, digest proteins, salt out contaminants, precipitate and wash DNA, then check purity by A260/A280.',
    keywords: 'lysis sds proteinase k salting out isopropanol ethanol centrifuge a260 a280 purity nanodrop',
    module: './labs/lab03-dna.js',
    icon: I('<path d="M18 6h12M20 6v8l-6 22a5 5 0 0 0 5 6h10a5 5 0 0 0 5-6l-6-22V6"/><path d="M17 30c4-3 10 3 14 0"/>'),
  },
  {
    id: 'pcr', num: '04', discipline: 'mol', difficulty: 'inter', minutes: 40,
    title: 'Polymerase Chain Reaction (PCR)',
    titleAr: 'تفاعل البوليميراز المتسلسل',
    summary: 'Assemble a 50 µL reaction, program the thermal cycler, and watch denaturation, annealing and extension amplify a target.',
    keywords: 'thermal cycler primers taq polymerase dntp annealing denaturation extension amplification cycles master mix',
    module: './labs/lab04-pcr.js',
    icon: I('<rect x="8" y="14" width="32" height="24" rx="3"/><path d="M14 14v-4h20v4M14 24h8M14 30h12"/><circle cx="33" cy="27" r="3"/>'),
  },
  {
    id: 'gel-electrophoresis', num: '05', discipline: 'mol', difficulty: 'intro', minutes: 35,
    title: 'Agarose Gel Electrophoresis',
    titleAr: 'الفصل الكهربائي على هلام الأغاروز',
    summary: 'Cast a gel, load a ladder and samples, choose voltage and time, then build a standard curve to size unknown fragments.',
    keywords: 'agarose gel ladder loading dye tae voltage migration bands fragment size standard curve',
    module: './labs/lab05-gel.js',
    icon: I('<rect x="8" y="8" width="32" height="32" rx="3"/><path d="M14 13h4M22 13h4M30 13h4M14 19h4M22 24h4M30 21h4M14 26h4M22 31h4M14 33h4"/>'),
  },
  {
    id: 'photosynthesis', num: '06', discipline: 'plant', difficulty: 'intro', minutes: 30,
    title: 'Rate of Photosynthesis & Limiting Factors',
    titleAr: 'معدل البناء الضوئي والعوامل المحددة',
    summary: 'Vary light distance, CO₂ supply and temperature for an aquatic plant and measure O₂ evolution to find the limiting factor.',
    keywords: 'elodea light intensity inverse square carbon dioxide bicarbonate temperature oxygen bubbles limiting factor',
    module: './labs/lab06-photosynthesis.js',
    icon: I('<path d="M24 42V20"/><path d="M24 28c-8 0-12-5-12-12 8 0 12 5 12 12zM24 22c6 0 10-4 10-10-6 0-10 4-10 10z"/><circle cx="36" cy="30" r="2"/><circle cx="38" cy="22" r="1.4"/>'),
  },
  {
    id: 'transpiration', num: '07', discipline: 'plant', difficulty: 'intro', minutes: 30,
    title: 'Transpiration & the Potometer',
    titleAr: 'النتح وجهاز البوتوميتر',
    summary: 'Assemble a bubble potometer under water and measure how light, wind, humidity and temperature drive water loss.',
    keywords: 'potometer xylem stomata humidity wind temperature light water uptake capillary bubble vapour pressure deficit',
    module: './labs/lab07-transpiration.js',
    icon: I('<path d="M6 34h30a4 4 0 0 0 4-4V16"/><path d="M40 16c-4 0-6-4-6-8 4 0 6 3 6 8z"/><circle cx="20" cy="34" r="2.5"/>'),
  },
  {
    id: 'cell-microscopy', num: '08', discipline: 'animal', difficulty: 'intro', minutes: 25,
    title: 'Animal Cell Microscopy',
    titleAr: 'فحص الخلية الحيوانية بالمجهر',
    summary: 'Prepare a stained cheek-cell wet mount, then focus a compound microscope from 4× to 100× oil immersion.',
    keywords: 'microscope buccal cheek cells methylene blue nucleus cytoplasm membrane magnification resolution oil immersion blood smear',
    module: './labs/lab08-microscopy.js',
    icon: I('<path d="M20 6l6 3-8 16-6-3z"/><path d="M14 30h20M24 30a10 10 0 0 0 10-10M10 42h28M18 42v-6h12v6"/>'),
  },
  {
    id: 'histology', num: '09', discipline: 'animal', difficulty: 'inter', minutes: 35,
    title: 'Histology: Identifying Animal Tissues',
    titleAr: 'علم الأنسجة: التعرف على الأنسجة الحيوانية',
    summary: 'Scan H&E slides of epithelial, connective, muscle and nervous tissue, label key structures, and solve unknowns.',
    keywords: 'histology h&e epithelium connective tissue cartilage bone muscle skeletal cardiac smooth neuron slide',
    module: './labs/lab09-histology.js',
    icon: I('<circle cx="24" cy="24" r="17"/><circle cx="17" cy="20" r="3"/><circle cx="29" cy="17" r="2.5"/><circle cx="28" cy="30" r="3"/><circle cx="18" cy="31" r="2"/>'),
  },
  {
    id: 'osmosis', num: '10', discipline: 'animal', difficulty: 'intro', minutes: 25,
    title: 'Osmosis & Diffusion Across Membranes',
    titleAr: 'الخاصية الأسموزية والانتشار عبر الأغشية',
    summary: 'Set solute gradients and membrane permeability, watch water and solute flux, and test red blood cells in different tonicities.',
    keywords: 'osmosis diffusion membrane permeability tonicity hypotonic hypertonic isotonic red blood cell hemolysis crenation concentration gradient',
    module: './labs/lab10-osmosis.js',
    icon: I('<rect x="6" y="10" width="36" height="28" rx="3"/><path d="M24 10v28" stroke-dasharray="3 3"/><circle cx="13" cy="18" r="2"/><circle cx="15" cy="29" r="2"/><circle cx="33" cy="22" r="2"/><circle cx="30" cy="31" r="2"/><circle cx="36" cy="30" r="2"/>'),
  },
];

export const getLab = (id) => LABS.find((l) => l.id === id) || null;
export const labsByDiscipline = (d) => LABS.filter((l) => l.discipline === d);
