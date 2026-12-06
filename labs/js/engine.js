// =====================================================================
//  Virtual Biology Labs — laboratory engine
//
//  Every lab module (labs/js/labs/labNN-*.js) exports a plain object:
//    intro, references, initialState(), steps[], mount(ctx),
//    results(el, ctx), quiz[], troubleshoot[], challenge?
//  The engine owns everything shared: stage navigation, the interactive
//  protocol (validation, hints, feedback, progress), persistence and
//  resume, the notebook, results/CSV export, assessment, completion
//  screen and certificate. See labs/README.md for the full contract.
// =====================================================================

import { LABS, DISCIPLINES, DIFFICULTY, getLab } from './registry.js';
import * as charts from './charts.js';
import * as P from './progress.js';

/* ------------------------------------------------------------------ */
/*  DOM helper                                                          */
/* ------------------------------------------------------------------ */
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  for (const c of kids.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
const heading = (txt, cls = 'md', level = 2) => h('div', { class: `vl-h ${cls}`, role: 'heading', 'aria-level': level }, txt);

/** Deterministic PRNG (mulberry32) so simulations are reproducible per seed. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const r = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.normal = (mu = 0, sd = 1) => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return mu + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.poisson = (lam) => { if (lam > 50) return Math.max(0, Math.round(r.normal(lam, Math.sqrt(lam)))); const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= r(); } while (p > L); return k - 1; };
  return r;
}

export function toast(msg, ms = 2600) {
  const t = h('div', { class: 'vl-toast', role: 'status' }, msg);
  document.body.appendChild(t);
  setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 350); }, ms);
}

const STAGES = [
  { key: 'intro', label: 'Introduction' },
  { key: 'experiment', label: 'Experiment' },
  { key: 'results', label: 'Results & Analysis' },
  { key: 'assessment', label: 'Assessment' },
  { key: 'complete', label: 'Completion' },
];
const PASS = 60;
const LOGO = 'logo-light.png'; // official club logo (dark lettering) — shown on a white chip

/* ------------------------------------------------------------------ */
/*  Boot                                                                */
/* ------------------------------------------------------------------ */
export async function boot() {
  const root = document.getElementById('vlLab');
  const id = new URLSearchParams(location.search).get('id');
  const meta = getLab(id);
  if (!meta) {
    root.innerHTML = '';
    root.append(h('div', { class: 'vl-card vl-empty', style: { margin: '3rem 0' } },
      heading('Laboratory not found', 'lg'),
      h('p', { class: 'vl-muted' }, 'This laboratory link is not valid. Choose a lab from the Virtual Biology Labs hub.'),
      h('a', { class: 'vl-btn primary', href: 'labs.html' }, '← Back to all labs')));
    hideLoading();
    return;
  }
  document.title = `Lab ${meta.num} · ${meta.title} | BSC KU Virtual Labs`;
  let mod;
  try {
    mod = (await import(meta.module)).default;
  } catch (e) {
    console.error(e);
    root.innerHTML = '';
    root.append(h('div', { class: 'vl-card vl-empty', style: { margin: '3rem 0' } },
      heading('This laboratory could not be loaded', 'lg'),
      h('p', { class: 'vl-muted' }, 'Check your connection and reload the page. If the problem continues, please let the club know.'),
      h('button', { class: 'vl-btn primary', onclick: () => location.reload() }, 'Reload')));
    hideLoading();
    return;
  }
  const rt = new LabRuntime(meta, mod, root);
  rt.start();
  window.__vlab = rt; // handy for QA from the console
  hideLoading();
}
function hideLoading() {
  const l = document.getElementById('vlLoading');
  if (l) { l.classList.add('hide'); setTimeout(() => l.remove(), 500); }
}

/* ------------------------------------------------------------------ */
/*  Runtime                                                             */
/* ------------------------------------------------------------------ */
class LabRuntime {
  constructor(meta, mod, root) {
    this.meta = meta; this.mod = mod; this.root = root;
    this.disc = DISCIPLINES[meta.discipline];
    this.steps = mod.steps || [];
    this.work = P.getWork(meta.id) || this.freshWork();
    if (!this.work.state) this.work.state = mod.initialState ? mod.initialState() : {};
    this.feedbackItems = [];
    this.mounted = null;
    this._saveT = null;
  }
  freshWork() {
    return {
      stage: 'intro', stepIdx: 0, done: [], state: this.mod.initialState ? this.mod.initialState() : {},
      errors: 0, hints: 0, hintSteps: [], mistakes: [], log: [],
      notebook: { hypothesis: '', observations: '', results: '', conclusions: '' },
      quiz: null, resultsSeen: false, startedAt: Date.now(), troubleshoot: {}, challenge: null,
    };
  }
  get protocolDone() { return this.work.stepIdx >= this.steps.length; }
  save(now) {
    clearTimeout(this._saveT);
    this.refresh3d();
    const run = () => {
      P.setWork(this.meta.id, this.work);
      const sum = P.getLabSummary(this.meta.id) || {};
      const status = sum.status === 'completed' ? 'completed' : (this.protocolDone ? 'protocol' : 'started');
      P.updateLabSummary(this.meta.id, {
        status, step: Math.min(this.work.stepIdx, this.steps.length), steps: this.steps.length,
        errors: this.work.errors, hints: this.work.hints,
      });
    };
    if (now) run(); else this._saveT = setTimeout(run, 350);
  }

  /* ---------------- context passed to lab modules ---------------- */
  makeCtx() {
    const rt = this;
    const ctx = {
      h, rng, charts, toast, lab: rt.meta, discipline: rt.disc,
      get state() { return rt.work.state; },
      get step() { return rt.steps[rt.work.stepIdx] || null; },
      get stepIndex() { return rt.work.stepIdx; },
      get stepCount() { return rt.steps.length; },
      get protocolDone() { return rt.protocolDone; },
      get mistakes() { return rt.work.mistakes; },
      get log() { return rt.work.log; },
      isDone: (id) => rt.work.done.includes(id),
      save: () => rt.save(),
      /** Report a bench action. Returns true when the action is allowed. */
      act: (action, payload = {}) => rt.act(action, payload),
      feedback: (type, html, title) => rt.pushFeedback(type, html, title),
      observe: (html) => rt.pushFeedback('info', html, 'Observation'),
      mistake: (code, text) => {
        if (!rt.work.mistakes.find((m) => m.code === code)) rt.work.mistakes.push({ code, text, at: Date.now() });
        rt.pushFeedback('warn', text, 'This will affect your results');
        rt.save();
      },
      clearMistake: (code) => { rt.work.mistakes = rt.work.mistakes.filter((m) => m.code !== code); rt.save(); },
      record: (label, data) => {
        rt.work.log.push({ t: Date.now(), label, data });
        if (rt.work.log.length > 400) rt.work.log.shift();
        rt.save(); rt.renderNotebookLog?.();
      },
      refreshProtocol: () => rt.renderProtocol(),
      goResults: () => rt.go('results'),
      makeDraggable: (el, getData, label) => rt.makeDraggable(el, getData, label),
      makeDropTarget: (el, onDrop, accept) => rt.makeDropTarget(el, onDrop, accept),
      get carrying() { return rt.carry ? rt.carry.data : null; },
      drop: () => rt.clearCarry(),
    };
    return ctx;
  }

  act(action, payload) {
    const step = this.steps[this.work.stepIdx];
    if (!step) return true; // protocol finished — free exploration
    const acts = [].concat(step.action || []);
    if (acts.includes(action)) {
      let res = null;
      try { res = step.validate ? step.validate(payload, this.work.state, this.ctx) : null; }
      catch (e) { console.error(e); res = 'Something went wrong checking this action — please try again.'; }
      if (typeof res === 'string') {
        this.work.errors++;
        this.pushFeedback('err', res, 'Not quite');
        this.save();
        this.renderCounters();
        return false;
      }
      if (res && res.wait) { this.pushFeedback('info', res.wait, res.title || 'Recorded'); this.save(); return true; }
      if (res && res.warn) { this.pushFeedback('warn', res.warn, 'Accepted — note'); }
      this.completeStep(step, payload);
      return true;
    }
    const later = this.steps.findIndex((s, i) => i > this.work.stepIdx && [].concat(s.action || []).includes(action));
    if (later >= 0) {
      this.work.errors++;
      this.pushFeedback('warn', `That belongs to a later step. Current step: <b>${step.title}</b>.${step.orderWhy ? ' ' + step.orderWhy : ''}`, 'Out of order');
      this.save(); this.renderCounters();
      return false;
    }
    return true;
  }
  completeStep(step, payload) {
    if (!this.work.done.includes(step.id)) this.work.done.push(step.id);
    try { step.onDone && step.onDone(payload, this.work.state, this.ctx); } catch (e) { console.error(e); }
    const msg = typeof step.success === 'function' ? step.success(this.work.state, payload) : step.success;
    this.pushFeedback('ok', msg || 'Step completed correctly.', `Step ${this.work.stepIdx + 1} complete`);
    this.work.stepIdx++;
    this.save();
    this.renderProtocol();
    this.mounted?.update?.();
    if (this.protocolDone) this.onProtocolDone();
  }
  onProtocolDone() {
    this.save(true);
    this.renderStagebar();
    this.renderProtocol();
    toast('Protocol complete — results are ready.');
  }
  pushFeedback(type, html, title) {
    this.feedbackItems.unshift({ type, html, title, t: Date.now() });
    try { this.bench?.toast(type, title, html); } catch (e) { /* 3D view optional */ }
    this.feedbackItems = this.feedbackItems.slice(0, 3);
    this.renderFeedback();
  }

  /* ---------------- drag & drop / tap-to-carry ---------------- */
  makeDraggable(el, getData, label) {
    el.dataset.drag = '1';
    el.setAttribute('role', el.getAttribute('role') || 'button');
    if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
    let start = null, ghost = null, dragging = false;
    const pick = () => {
      // Holding something else and this element is also a destination → drop onto it.
      if (this.carry && this.carry.el !== el && el._vlDrop) { el._vlDrop(); return; }
      const data = getData();
      if (data == null) return;
      if (this.carry && this.carry.el === el) { this.clearCarry(); return; }
      this.clearCarry();
      this.carry = { data, el, label: typeof label === 'function' ? label() : label };
      el.classList.add('sel');
      this.pushFeedback('info', `Holding <b>${this.carry.label || 'item'}</b> — tap or drag it onto a destination.`, 'Selected');
    };
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      start = { x: e.clientX, y: e.clientY, id: e.pointerId };
      dragging = false;
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });
    const onMove = (e) => {
      if (!start || e.pointerId !== start.id) return;
      if (!dragging && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) {
        dragging = true;
        const data = getData();
        if (data == null) { start = null; return; }
        this.clearCarry();
        this.carry = { data, el, label: typeof label === 'function' ? label() : label };
        el.classList.add('sel');
        ghost = h('div', { class: 'vl-dragghost' }, this.carry.label || 'item');
        document.body.appendChild(ghost);
      }
      if (dragging && ghost) {
        ghost.style.left = e.clientX + 'px'; ghost.style.top = e.clientY + 'px';
        document.querySelectorAll('.drop-ok').forEach((n) => n.classList.remove('drop-ok'));
        const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
        if (t) t.classList.add('drop-ok');
      }
    };
    const onUp = (e) => {
      if (!start || e.pointerId !== start.id) return;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      if (e.type === 'pointercancel') { start = null; dragging = false; if (ghost) { ghost.remove(); ghost = null; } return; }
      const wasDragging = dragging;
      start = null; dragging = false;
      if (ghost) { ghost.remove(); ghost = null; }
      document.querySelectorAll('.drop-ok').forEach((n) => n.classList.remove('drop-ok'));
      if (!wasDragging) { pick(); return; }
      const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
      if (t && t._vlDrop) t._vlDrop(); else this.clearCarry();
    };
  }
  makeDropTarget(el, onDrop, accept) {
    el.dataset.drop = '1';
    if (!el.hasAttribute('tabindex')) el.tabIndex = 0;
    const fire = () => {
      if (!this.carry) return false;
      const data = this.carry.data;
      if (accept && !accept(data)) { this.pushFeedback('warn', 'That cannot go there.', 'Not a valid destination'); return true; }
      const keep = onDrop(data);
      if (!keep) this.clearCarry();
      return true;
    };
    el._vlDrop = fire;
    el.addEventListener('click', (e) => { if (this.carry && this.carry.el !== el && fire()) e.stopPropagation(); }, true);
    el.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && this.carry) { e.preventDefault(); fire(); } });
  }
  clearCarry() {
    if (this.carry?.el) this.carry.el.classList.remove('sel');
    this.carry = null;
  }

  /* ---------------- shell rendering ---------------- */
  start() {
    this.ctx = this.makeCtx();
    const sum = P.getLabSummary(this.meta.id);
    if (!sum) P.updateLabSummary(this.meta.id, { status: 'started', step: 0, steps: this.steps.length, attempts: 0, startedAt: Date.now() });
    this.root.innerHTML = '';
    this.root.style.setProperty('--accent', this.disc.color);
    this.root.append(this.renderHeader());
    this.stagebar = h('nav', { class: 'vl-stagebar', 'aria-label': 'Laboratory stages' });
    this.root.append(this.stagebar);
    this.stageEls = {};
    for (const s of STAGES) {
      const el = h('section', { class: 'vl-stage', id: 'stage-' + s.key, hidden: true, 'aria-label': s.label });
      this.stageEls[s.key] = el;
      this.root.append(el);
    }
    this.buildNotebook();
    let stage = this.work.stage || 'intro';
    if (!this.canGo(stage)) stage = 'intro';
    this.go(stage, true);
    if (this.work.stepIdx > 0 && !this.protocolDone && stage === 'experiment') toast(`Resumed at step ${this.work.stepIdx + 1} of ${this.steps.length}`);
  }
  renderHeader() {
    const m = this.meta, d = this.disc;
    this.progressBar = h('i', { style: { width: '0%' } });
    return h('header', { class: 'vl-labhead' },
      h('a', { class: 'vl-logo-chip md', href: 'labs.html', title: 'Biological Sciences Club — Virtual Biology Labs' }, h('img', { src: LOGO, alt: 'Biological Sciences Club, Kuwait University — official logo' })),
      h('div', { class: 'titles' },
        h('div', { class: 'crumbs' },
          h('a', { href: 'index.html' }, 'Biological Sciences Club'), '›',
          h('a', { href: 'labs.html' }, 'Virtual Biology Labs'), '›',
          h('span', { class: `vl-chip d-${m.discipline}` }, h('span', { class: 'dot' }), `${d.name} · ${d.nameAr}`)),
        h('div', { class: 't-en' }, `Lab ${m.num} — ${m.title}`),
        h('div', { class: 't-ar' }, m.titleAr)),
      h('div', { class: 'side' },
        h('div', { class: 'vl-row' },
          h('span', { class: 'vl-chip' }, DIFFICULTY[m.difficulty].name),
          h('span', { class: 'vl-chip' }, `≈ ${m.minutes} min`),
          h('button', { class: 'vl-btn sm', onclick: () => this.openNotebook(), title: 'Laboratory notebook' }, '📓 Notebook'),
          h('button', { class: 'vl-btn sm ghost', onclick: () => this.restart(), title: 'Restart this laboratory' }, '↺ Restart')),
        h('div', { style: { width: '220px', maxWidth: '100%' } }, h('div', { class: 'vl-progressbar' }, this.progressBar))));
  }
  canGo(stage) {
    if (stage === 'intro' || stage === 'experiment') return true;
    if (stage === 'results') return this.protocolDone;
    if (stage === 'assessment') return this.protocolDone;
    if (stage === 'complete') return !!this.work.quiz?.submitted;
    return false;
  }
  stageDone(key) {
    if (key === 'intro') return this.work.stage !== 'intro' || this.work.stepIdx > 0;
    if (key === 'experiment') return this.protocolDone;
    if (key === 'results') return this.work.resultsSeen;
    if (key === 'assessment') return !!this.work.quiz?.submitted;
    if (key === 'complete') return (P.getLabSummary(this.meta.id)?.status === 'completed');
    return false;
  }
  renderStagebar() {
    this.stagebar.innerHTML = '';
    STAGES.forEach((s, i) => {
      const on = this.work.stage === s.key;
      const b = h('button', {
        class: `vl-stagebtn ${on ? 'on' : ''} ${this.stageDone(s.key) && !on ? 'done' : ''}`, disabled: !this.canGo(s.key),
        'aria-current': on ? 'step' : null, onclick: () => this.go(s.key),
        title: this.canGo(s.key) ? s.label : 'Complete the previous stage first',
      }, h('span', { class: 'n' }, this.stageDone(s.key) && !on ? '✓' : i + 1), h('span', { class: 'lbl' }, s.label));
      this.stagebar.append(b);
    });
    const pct = Math.round(((this.work.stepIdx / Math.max(1, this.steps.length)) * 70) + (this.work.resultsSeen ? 10 : 0) + (this.work.quiz?.submitted ? 20 : 0));
    this.progressBar.style.width = Math.min(100, pct) + '%';
  }
  go(stage, initial) {
    if (!this.canGo(stage)) return;
    this.work.stage = stage;
    if (stage === 'results') this.work.resultsSeen = true;
    for (const k in this.stageEls) this.stageEls[k].hidden = k !== stage;
    const el = this.stageEls[stage];
    if (stage === 'intro') this.renderIntro(el);
    if (stage === 'experiment') this.renderExperiment(el);
    if (stage === 'results') this.renderResults(el);
    if (stage === 'assessment') this.renderAssessment(el);
    if (stage === 'complete') this.renderComplete(el);
    this.renderStagebar();
    this.save();
    if (!initial) window.scrollTo({ top: Math.max(0, this.stagebar.offsetTop - 80), behavior: 'smooth' });
  }

  /* ---------------- Stage 1: Introduction ---------------- */
  renderIntro(el) {
    if (el.dataset.ready) return;
    el.dataset.ready = '1';
    const m = this.meta, I = this.mod.intro || {};
    const main = h('div', { class: 'vl-col' },
      h('div', { class: 'vl-card' },
        h('div', { class: 'vl-eyebrow' }, 'Scientific objective'),
        h('p', { class: 'vl-prose', style: { margin: '.3rem 0 .8rem', fontSize: '1.02rem' } }, I.objective || m.summary),
        h('div', { class: 'vl-eyebrow' }, 'Learning objectives'),
        h('ol', { class: 'vl-prose vl-objectives', style: { marginTop: '.35rem' } }, (I.objectives || []).map((o) => h('li', null, o)))),
      h('div', { class: 'vl-card' }, heading('Scientific background', 'md'), h('div', { class: 'vl-prose', style: { marginTop: '.6rem' }, html: I.background || '' })),
      I.concepts?.length ? h('div', { class: 'vl-card' }, heading('Key biological concepts', 'md'),
        h('dl', { class: 'vl-concepts' }, I.concepts.flatMap(([t, d]) => [h('dt', null, t), h('dd', null, d)]))) : null,
      h('div', { class: 'vl-card', id: 'references' }, heading('References', 'md'),
        h('p', { class: 'vl-small vl-muted', style: { margin: '.4rem 0' } }, 'Sources used for the scientific explanations, protocol and model parameters in this laboratory.'),
        h('ol', { class: 'vl-refs' }, (this.mod.references || []).map((r) => h('li', null, r.cite, r.url ? [' ', h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.url.replace(/^https?:\/\//, ''))] : null)))),
    );
    const side = h('div', { class: 'vl-col' },
      h('div', { class: 'vl-card' },
        h('div', { class: 'vl-facts' },
          fact('Discipline', this.disc.name), fact('Difficulty', DIFFICULTY[m.difficulty].name),
          fact('Estimated time', `${m.minutes} minutes`), fact('Protocol', `${this.steps.length} steps`)),
        h('div', { style: { marginTop: '.8rem' } }, h('span', { class: 'vl-sim-label' }, '⚠ Simulated educational data')),
        h('p', { class: 'vl-small vl-muted', style: { margin: '.5rem 0 0' } }, I.simNote || 'Results in this laboratory are generated by a scientific model for teaching purposes. They are not real experimental measurements.')),
      I.equipment?.length ? h('div', { class: 'vl-card' }, heading('Virtual equipment & materials', 'sm'),
        h('div', { class: 'vl-equip', style: { marginTop: '.6rem' } }, I.equipment.map((e) => h('span', { class: 'vl-chip' }, e)))) : null,
      I.safety?.length ? h('div', { class: 'vl-card vl-safety' }, heading('Biosafety & good practice', 'sm'),
        h('ul', { class: 'vl-prose vl-small', style: { marginTop: '.5rem' } }, I.safety.map((s) => h('li', null, s)))) : null,
      h('button', { class: 'vl-btn primary', style: { padding: '.8rem 1rem' }, onclick: () => this.go('experiment') },
        this.work.stepIdx > 0 && !this.protocolDone ? `Resume experiment at step ${this.work.stepIdx + 1} →` : 'Enter the laboratory →'),
    );
    el.append(h('div', { class: 'vl-intro' }, main, side));
    function fact(k, v) { return h('div', { class: 'vl-fact' }, h('span', null, k), h('b', null, v)); }
  }

  /* ---------------- Stage 2: Experiment ---------------- */
  renderExperiment(el) {
    if (!el.dataset.ready) {
      el.dataset.ready = '1';
      this.wsEl = h('div', { class: 'vl-workspace' });
      this.protoEl = h('aside', { class: 'vl-protocol vl-panel', 'aria-label': 'Laboratory protocol' });
      el.append(h('div', { class: 'vl-exp' }, this.wsEl, this.protoEl));
      this.buildProtocol();
      try {
        this.mounted = this.mod.mount(this.ctx, this.wsEl) || {};
        this.mount3d();
      } catch (e) {
        console.error(e);
        this.wsEl.append(h('div', { class: 'vl-empty' }, 'The virtual bench failed to start. Please reload the page.'));
      }
    }
    this.renderProtocol();
    this.mounted?.onShow?.();
  }
  /** Optional 3D bench (shared with BioLab); falls back to the 2D instruments if WebGL is unavailable. */
  async mount3d() {
    if (!this.mod.bench3d || this.bench) return;
    try {
      const m = await import('./bench3d.js');
      if (!m.webglAvailable()) return;
      this.bench = m.createBench(this.wsEl.parentElement, this.mod, this.ctx, this.mounted?.api || {});
      window.__vlab.bench = this.bench;
    } catch (e) { console.error('3D bench unavailable', e); }
  }
  refresh3d() {
    if (!this.bench || this._r3) return;
    this._r3 = requestAnimationFrame(() => { this._r3 = 0; this.bench?.refresh(); });
  }
  buildProtocol() {
    const p = this.protoEl;
    this.curEl = h('div');
    this.fbEl = h('div', { class: 'vl-feedback', 'aria-live': 'polite' });
    this.stepsEl = h('ol', { class: 'vl-steps' });
    this.countEl = h('div', { class: 'vl-counters' });
    const toggle = h('button', { class: 'vl-btn sm ghost', onclick: () => p.classList.toggle('show-steps') }, 'All steps');
    p.append(
      h('div', { class: 'head' }, h('div', { class: 'vl-row', style: { justifyContent: 'space-between' } },
        heading('Protocol', 'sm'), h('div', { class: 'vl-row' }, h('span', { class: 'vl-sim-label' }, 'Simulation'), toggle)), this.countEl),
      h('div', { class: 'body' }, this.curEl, this.fbEl, this.stepsEl));
  }
  renderCounters() {
    if (!this.countEl) return;
    this.countEl.innerHTML = '';
    this.countEl.append(
      h('span', { class: 'vl-chip' }, `Step ${Math.min(this.work.stepIdx + 1, this.steps.length)} / ${this.steps.length}`),
      h('span', { class: 'vl-chip', title: 'Rejected actions' }, `⚠ ${this.work.errors} error${this.work.errors === 1 ? '' : 's'}`),
      h('span', { class: 'vl-chip', title: 'Hints used' }, `💡 ${this.work.hints} hint${this.work.hints === 1 ? '' : 's'}`));
  }
  renderProtocol() {
    if (!this.protoEl) return;
    this.renderCounters();
    const step = this.steps[this.work.stepIdx];
    this.curEl.innerHTML = '';
    if (!step) {
      this.curEl.append(h('div', { class: 'vl-done-banner' },
        heading('✓ Protocol complete', 'sm'),
        h('p', { class: 'vl-small', style: { margin: '.35rem 0 .6rem' } }, this.mod.doneText || 'You completed every step. You may keep exploring the bench, or continue to the results and analysis.'),
        h('button', { class: 'vl-btn ok', onclick: () => this.go('results') }, 'View results & analysis →')));
    } else {
      const hintBox = h('div');
      const showHint = () => {
        hintBox.innerHTML = '';
        hintBox.append(h('div', { class: 'vl-hint', html: '💡 ' + (step.hint || 'Re-read the instruction carefully — every word matters.') }));
        if (!this.work.hintSteps.includes(step.id)) { this.work.hintSteps.push(step.id); this.work.hints++; this.renderCounters(); this.save(); }
      };
      const text = typeof step.text === 'function' ? step.text(this.work.state) : step.text;
      this.curEl.append(h('div', { class: 'vl-current vl-ltr' },
        h('div', { class: 'k' }, `Step ${this.work.stepIdx + 1} of ${this.steps.length}`),
        h('div', { class: 't' }, step.title),
        h('div', { class: 'x', html: text }),
        step.why ? h('details', null, h('summary', null, 'Why this step?'), h('div', { style: { marginTop: '.3rem' }, html: step.why })) : null,
        h('div', { class: 'vl-row', style: { marginTop: '.6rem' } }, h('button', { class: 'vl-btn sm', onclick: showHint }, '💡 Hint')),
        hintBox));
      if (this.work.hintSteps.includes(step.id)) showHint();
    }
    this.stepsEl.innerHTML = '';
    this.steps.forEach((s, i) => {
      const st = i < this.work.stepIdx ? 'done' : i === this.work.stepIdx ? 'cur' : '';
      this.stepsEl.append(h('li', { class: st }, h('span', { class: 'ic' }, st === 'done' ? '✓' : i + 1), h('span', null, s.title)));
    });
    this.renderStagebar();
  }
  renderFeedback() {
    if (!this.fbEl) return;
    this.fbEl.innerHTML = '';
    for (const f of this.feedbackItems) this.fbEl.append(h('div', { class: `vl-fb ${f.type}` }, f.title ? h('b', null, f.title) : null, h('span', { html: f.html })));
  }

  /* ---------------- Stage 3: Results & analysis ---------------- */
  renderResults(el) {
    el.innerHTML = '';
    const head = h('div', { class: 'vl-row', style: { justifyContent: 'space-between', marginBottom: '.8rem' } },
      h('div', null, heading('Results & data analysis', 'lg'), h('div', { style: { marginTop: '.35rem' } }, h('span', { class: 'vl-sim-label' }, '⚠ Simulated educational data — generated by the lab model, not real measurements'))));
    const actions = h('div', { class: 'vl-row' });
    head.append(actions);
    const body = h('div', { class: 'vl-results vl-ltr' });
    el.append(head, body);
    let out = {};
    try { out = this.mod.results(body, this.ctx) || {}; }
    catch (e) { console.error(e); body.append(h('div', { class: 'vl-card' }, 'Results could not be displayed.')); }
    if (out.csv) actions.append(h('button', { class: 'vl-btn', onclick: () => { const c = out.csv(); P.downloadText(c.filename, P.toCSV(c.rows), 'text/csv'); } }, '⬇ Download CSV'));
    actions.append(h('button', { class: 'vl-btn ghost', onclick: () => this.go('experiment') }, '← Back to bench'));

    if (this.work.mistakes.length) {
      body.append(h('div', { class: 'vl-card vl-trouble' }, heading('Decisions that affected your results', 'md'),
        h('p', { class: 'vl-small vl-muted', style: { margin: '.35rem 0 .5rem' } }, 'The simulation let these choices through, as a real bench would. Compare their consequences with the expected outcome, then use “Restart” to repeat the experiment correctly.'),
        h('ul', { class: 'vl-prose vl-small' }, this.work.mistakes.map((m) => h('li', { html: m.text })))));
    }
    const ts = this.mod.troubleshoot || [];
    if (ts.length) {
      const box = h('div', { class: 'vl-card' }, heading('Experimental error simulation — troubleshoot these cases', 'md'),
        h('p', { class: 'vl-small vl-muted', style: { margin: '.35rem 0 .6rem' } }, 'Each case shows a faulty result from a simulated classmate. Identify the error and how to correct it.'));
      ts.forEach((c, i) => box.append(this.troubleCase(c, i)));
      body.append(box);
    }
    if (this.mod.challenge) {
      const ch = this.mod.challenge;
      const cbox = h('div', { class: 'vl-card', style: { borderColor: 'var(--accent)' } },
        h('div', { class: 'vl-row', style: { justifyContent: 'space-between' } }, heading('🧩 Challenge mode — ' + ch.title, 'md'),
          this.work.challenge?.solved ? h('span', { class: 'vl-chip ok' }, `✓ Solved ${this.work.challenge.solved}×`) : h('span', { class: 'vl-chip' }, 'Optional')),
        h('p', { class: 'vl-small vl-muted', style: { margin: '.35rem 0 .7rem' }, html: ch.intro }));
      const area = h('div');
      cbox.append(area);
      body.append(cbox);
      try {
        ch.mount(area, {
          ...this.ctx,
          solved: () => { this.work.challenge = { solved: (this.work.challenge?.solved || 0) + 1, at: Date.now() }; this.save(); toast('Challenge solved!'); },
          attempt: () => { this.work.challenge = { ...(this.work.challenge || {}), attempts: (this.work.challenge?.attempts || 0) + 1 }; this.save(); },
        });
      } catch (e) { console.error(e); }
    }
    body.append(h('div', { class: 'vl-row', style: { justifyContent: 'flex-end' } }, h('button', { class: 'vl-btn primary', onclick: () => this.go('assessment') }, 'Continue to assessment →')));
  }
  troubleCase(c, i) {
    const key = c.id || 'tc' + i;
    const saved = this.work.troubleshoot[key];
    const wrap = h('div', { class: 'vl-q vl-panel', style: { marginTop: '.6rem' } });
    wrap.append(h('div', { class: 'qt' }, h('span', { class: 'vl-chip' }, `Case ${i + 1}`), h('b', null, c.title)));
    wrap.append(h('div', { class: 'vl-prose vl-small', html: c.scenario }));
    if (c.render) { const fig = h('div', { style: { margin: '.4rem 0 .6rem' } }); wrap.append(fig); try { c.render(fig, this.ctx); } catch (e) { console.error(e); } }
    const opts = h('div');
    const res = h('div');
    c.options.forEach((o, k) => {
      const lab = h('label', { class: 'vl-opt' }, h('input', { type: 'radio', name: 'ts-' + key, value: k }), h('span', null, o));
      lab.querySelector('input').addEventListener('change', () => {
        this.work.troubleshoot[key] = k; this.save(); show(k);
      });
      opts.append(lab);
    });
    const show = (k) => {
      [...opts.children].forEach((lab, j) => { lab.classList.toggle('right', j === c.answer); lab.classList.toggle('wrong', j === k && k !== c.answer); lab.querySelector('input').checked = j === k; });
      res.innerHTML = '';
      res.append(h('div', { class: 'vl-explain', html: `<b>${k === c.answer ? '✓ Correct diagnosis.' : '✗ Not the cause.'}</b> ${c.explain}${c.fix ? `<br><b>How to correct it:</b> ${c.fix}` : ''}` }));
    };
    wrap.append(opts, res);
    if (saved != null) show(saved);
    return wrap;
  }

  /* ---------------- Stage 4: Assessment ---------------- */
  renderAssessment(el) {
    el.innerHTML = '';
    const quiz = this.mod.quiz || [];
    const q = this.work.quiz || { answers: {}, submitted: false };
    this.work.quiz = q;
    const typeName = { mcq: 'Concept', data: 'Data interpretation', troubleshoot: 'Troubleshooting', interpret: 'Results interpretation', calc: 'Calculation' };
    const wrap = h('div', { class: 'vl-quiz vl-ltr' });
    wrap.append(h('div', null, heading('Laboratory assessment', 'lg'),
      h('p', { class: 'vl-muted vl-small', style: { margin: '.35rem 0 0' } }, `${quiz.length} questions · pass mark ${PASS}% · explanations appear after you submit. You may retake the assessment; your best score is kept.`)));
    const cards = quiz.map((item, i) => {
      const card = h('div', { class: 'vl-q vl-card' },
        h('div', { class: 'qt' }, h('span', { class: 'vl-chip' }, `Q${i + 1}`), h('span', { class: 'vl-chip' }, typeName[item.type] || 'Concept')),
        h('p', { class: 'qtext', html: item.q }));
      if (item.figure) { const f = h('div', { style: { marginBottom: '.5rem' } }); card.append(f); try { item.figure(f, this.ctx); } catch (e) { console.error(e); } }
      item.options.forEach((o, k) => {
        const inp = h('input', { type: 'radio', name: 'q' + i, value: k, disabled: q.submitted || null });
        if (q.answers[i] === k) inp.checked = true;
        inp.addEventListener('change', () => { q.answers[i] = k; this.save(); });
        const lab = h('label', { class: 'vl-opt' }, inp, h('span', { html: o }));
        if (q.submitted) {
          if (k === item.answer) lab.classList.add('right');
          else if (q.answers[i] === k) lab.classList.add('wrong');
        }
        card.append(lab);
      });
      if (q.submitted) card.append(h('div', { class: 'vl-explain', html: `<b>${q.answers[i] === item.answer ? '✓ Correct.' : '✗ Incorrect.'}</b> ${item.explain}` }));
      return card;
    });
    wrap.append(...cards);
    const bar = h('div', { class: 'vl-row', style: { justifyContent: 'space-between' } });
    if (!q.submitted) {
      bar.append(h('span', { class: 'vl-small vl-muted' }, 'Answer every question, then submit.'),
        h('button', { class: 'vl-btn primary', onclick: () => {
          const missing = quiz.findIndex((_, i) => q.answers[i] == null);
          if (missing >= 0) { toast(`Question ${missing + 1} is unanswered.`); cards[missing].scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
          this.submitQuiz();
        } }, 'Submit assessment'));
    } else {
      const pct = q.score;
      bar.append(h('div', { class: 'vl-score' },
        h('div', { class: 'vl-ring', style: { '--p': pct } }, h('div', null, `${pct}%`)),
        h('div', null, heading(pct >= PASS ? 'Passed' : 'Not yet passed', 'md'),
          h('div', { class: 'vl-small vl-muted' }, `${q.correct} of ${quiz.length} correct · best score ${P.getLabSummary(this.meta.id)?.bestScore ?? pct}%`))),
        h('div', { class: 'vl-row' },
          h('button', { class: 'vl-btn', onclick: () => { this.work.quiz = { answers: {}, submitted: false }; this.save(); this.renderAssessment(el); } }, '↺ Retake'),
          h('button', { class: 'vl-btn primary', onclick: () => this.go('complete') }, 'Completion →')));
    }
    wrap.append(bar);
    el.append(wrap);
  }
  submitQuiz() {
    const quiz = this.mod.quiz || [];
    const q = this.work.quiz;
    q.correct = quiz.filter((it, i) => q.answers[i] === it.answer).length;
    q.score = Math.round((q.correct / quiz.length) * 100);
    q.submitted = true; q.at = Date.now();
    const sum = P.getLabSummary(this.meta.id) || {};
    const best = Math.max(sum.bestScore || 0, q.score);
    const passed = best >= PASS && this.protocolDone;
    P.updateLabSummary(this.meta.id, {
      lastScore: q.score, bestScore: best, attempts: (sum.attempts || 0) + 1,
      status: passed ? 'completed' : (sum.status === 'completed' ? 'completed' : 'protocol'),
      completedAt: passed ? (sum.completedAt || Date.now()) : sum.completedAt || null,
      errors: this.work.errors, hints: this.work.hints,
    });
    this.save(true);
    this.renderAssessment(this.stageEls.assessment);
    this.renderStagebar();
    window.scrollTo({ top: this.stagebar.offsetTop - 80, behavior: 'smooth' });
  }

  /* ---------------- Stage 5: Completion ---------------- */
  renderComplete(el) {
    el.innerHTML = '';
    const sum = P.getLabSummary(this.meta.id) || {};
    const passed = sum.status === 'completed';
    const mins = Math.max(1, Math.round((Date.now() - (this.work.startedAt || Date.now())) / 60000));
    const idx = LABS.findIndex((l) => l.id === this.meta.id);
    const next = LABS[(idx + 1) % LABS.length];
    const ach = P.achievements(LABS, DISCIPLINES).filter((a) => a.on);
    const left = h('div', { class: 'vl-col' },
      h('div', { class: 'vl-card', style: { textAlign: 'center' } },
        h('div', { class: 'vl-logo-chip lg', style: { margin: '0 auto .8rem' } }, h('img', { src: LOGO, alt: 'Biological Sciences Club — official logo' })),
        h('div', { class: 'vl-eyebrow' }, 'Biological Sciences Club · Virtual Biology Labs'),
        h('div', { class: 'vl-ar vl-muted', style: { fontWeight: 700, margin: '.2rem 0 .6rem' } }, 'نادي العلوم البيولوجية – المختبرات الافتراضية'),
        heading(passed ? '🎉 Laboratory completed' : 'Almost there', 'lg'),
        h('p', { class: 'vl-muted', style: { margin: '.4rem 0 1rem' } }, passed
          ? `You completed Lab ${this.meta.num} — ${this.meta.title}.`
          : `Your best assessment score is ${sum.bestScore ?? 0}%. Reach ${PASS}% to complete this laboratory and unlock the certificate.`),
        h('div', { class: 'vl-facts', style: { textAlign: 'start' } },
          h('div', { class: 'vl-fact' }, h('span', null, 'Best score'), h('b', null, `${sum.bestScore ?? 0}%`)),
          h('div', { class: 'vl-fact' }, h('span', null, 'Protocol errors'), h('b', null, String(this.work.errors))),
          h('div', { class: 'vl-fact' }, h('span', null, 'Hints used'), h('b', null, String(this.work.hints))),
          h('div', { class: 'vl-fact' }, h('span', null, 'Time on lab'), h('b', null, `${mins} min`))),
        h('div', { class: 'vl-row', style: { justifyContent: 'center', marginTop: '1rem' } },
          passed ? null : h('button', { class: 'vl-btn primary', onclick: () => this.go('assessment') }, 'Retake assessment'),
          h('a', { class: 'vl-btn', href: `lab.html?id=${next.id}` }, `Next: Lab ${next.num} →`),
          h('a', { class: 'vl-btn ghost', href: 'labs.html' }, 'All labs'))),
      h('div', { class: 'vl-card' }, heading('Achievements', 'sm'),
        ach.length ? h('div', { class: 'vl-achievements', style: { marginTop: '.6rem' } }, ach.map((a) => h('div', { class: 'vl-ach on' }, h('span', { class: 'medal' }, a.icon), h('div', null, h('b', null, a.name), h('span', null, a.desc)))))
          : h('p', { class: 'vl-small vl-muted' }, 'Complete laboratories to earn achievements.')),
      h('div', { class: 'vl-card' }, heading('Export your work', 'sm'),
        h('p', { class: 'vl-small vl-muted', style: { margin: '.35rem 0 .6rem' } }, 'The lab report (JSON) can be submitted to an instructor, who can load it in the Instructor review panel on the Virtual Labs hub.'),
        h('div', { class: 'vl-row' },
          h('button', { class: 'vl-btn', onclick: () => this.exportReport() }, '⬇ Lab report (.json)'),
          h('button', { class: 'vl-btn', onclick: () => this.exportNotebook() }, '⬇ Notebook (.txt)'))));
    const right = h('div', { class: 'vl-col' });
    if (passed) right.append(this.certificatePanel(sum));
    else right.append(h('div', { class: 'vl-card vl-empty' }, '🔒 The completion certificate unlocks when the protocol is complete and the assessment is passed.'));
    el.append(h('div', { class: 'vl-complete vl-ltr' }, left, right));
  }
  certificatePanel(sum) {
    const canvas = h('canvas', { class: 'vl-cert-preview', width: 1600, height: 1131, 'aria-label': 'Certificate preview' });
    const name = h('input', { class: 'vl-input', placeholder: 'Your full name (as it should appear)', value: P.getStudentName(), maxlength: 80 });
    const draw = () => drawCertificate(canvas, { name: name.value.trim() || 'Student name', lab: this.meta, disc: this.disc, score: sum.bestScore, date: sum.completedAt || Date.now() });
    name.addEventListener('input', () => { P.setStudentName(name.value); draw(); });
    draw();
    return h('div', { class: 'vl-card' }, heading('Completion certificate', 'sm'),
      h('div', { style: { margin: '.6rem 0' } }, name), canvas,
      h('div', { class: 'vl-row', style: { marginTop: '.7rem' } },
        h('button', { class: 'vl-btn primary', onclick: () => { draw(); canvas.toBlob((b) => { const a = h('a', { href: URL.createObjectURL(b), download: `BSC-VirtualLab-${this.meta.num}-certificate.png` }); document.body.append(a); a.click(); a.remove(); }); } }, '⬇ Download certificate (PNG)')),
      h('p', { class: 'vl-small vl-muted', style: { margin: '.5rem 0 0' } }, 'An educational completion record issued by the Biological Sciences Club. It is not an official Kuwait University academic credit.'));
  }
  reportObject() {
    const sum = P.getLabSummary(this.meta.id) || {};
    return {
      type: 'bscku-vlab-report', version: 1, generatedAt: new Date().toISOString(),
      student: P.getStudentName() || null,
      lab: { id: this.meta.id, num: this.meta.num, title: this.meta.title, discipline: this.disc.name },
      status: sum.status, bestScore: sum.bestScore ?? null, lastScore: sum.lastScore ?? null, attempts: sum.attempts || 0,
      completedAt: sum.completedAt ? new Date(sum.completedAt).toISOString() : null,
      protocol: { steps: this.steps.length, completedSteps: Math.min(this.work.stepIdx, this.steps.length), errors: this.work.errors, hints: this.work.hints },
      mistakes: this.work.mistakes.map((m) => m.text.replace(/<[^>]+>/g, '')),
      notebook: this.work.notebook, measurements: this.work.log.slice(-200),
      note: 'Simulated educational data generated by the BSC Virtual Biology Labs model.',
    };
  }
  exportReport() { P.downloadText(`BSC-VirtualLab-${this.meta.num}-report.json`, JSON.stringify(this.reportObject(), null, 2), 'application/json'); }
  exportNotebook() {
    const nb = this.work.notebook, L = [];
    L.push(`Biological Sciences Club — Virtual Biology Labs`, `Lab ${this.meta.num}: ${this.meta.title}`, `Student: ${P.getStudentName() || '—'}`, `Exported: ${new Date().toLocaleString()}`, '');
    for (const [k, t] of [['hypothesis', 'Hypothesis'], ['observations', 'Observations'], ['results', 'Results'], ['conclusions', 'Conclusions']]) L.push(`== ${t} ==`, nb[k] || '(empty)', '');
    L.push('== Measurement log (simulated educational data) ==');
    for (const e of this.work.log) L.push(`${new Date(e.t).toLocaleTimeString()}  ${e.label}  ${typeof e.data === 'object' ? JSON.stringify(e.data) : e.data ?? ''}`);
    P.downloadText(`BSC-VirtualLab-${this.meta.num}-notebook.txt`, L.join('\n'));
  }

  /* ---------------- Notebook drawer ---------------- */
  buildNotebook() {
    const nb = this.work.notebook;
    const field = (k, label, ph) => {
      const ta = h('textarea', { class: 'vl-input', placeholder: ph, id: 'nb-' + k }, nb[k] || '');
      ta.addEventListener('input', () => { this.work.notebook[k] = ta.value; this.save(); });
      return h('div', null, h('label', { for: 'nb-' + k }, label), ta);
    };
    this.logEl = h('div', { class: 'vl-log' });
    this.renderNotebookLog = () => {
      this.logEl.textContent = this.work.log.length
        ? this.work.log.slice(-60).map((e) => `${new Date(e.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}  ${e.label}${e.data != null ? '  ' + (typeof e.data === 'object' ? Object.entries(e.data).map(([a, b]) => `${a}=${b}`).join(', ') : e.data) : ''}`).join('\n')
        : 'Measurements you take on the bench are logged here automatically.';
      this.logEl.scrollTop = 1e6;
    };
    this.renderNotebookLog();
    this.drawer = h('aside', { class: 'vl-drawer vl-ltr', 'aria-label': 'Laboratory notebook', 'aria-hidden': 'true' },
      h('div', { class: 'head' }, heading('📓 Laboratory notebook', 'sm'), h('button', { class: 'vl-btn sm', onclick: () => this.closeNotebook(), 'aria-label': 'Close notebook' }, '✕')),
      h('div', { class: 'body' },
        h('p', { class: 'vl-small vl-muted', style: { margin: 0 } }, `Lab ${this.meta.num} · saved automatically on this device.`),
        field('hypothesis', 'Hypothesis', 'What do you predict will happen, and why?'),
        field('observations', 'Observations', 'What did you see on the bench?'),
        h('div', null, h('label', null, 'Measurements (auto-logged)'), this.logEl),
        field('results', 'Results', 'Summarise the key numbers and patterns.'),
        field('conclusions', 'Conclusions', 'Do the results support your hypothesis? Sources of error?'),
        h('button', { class: 'vl-btn', onclick: () => this.exportNotebook() }, '⬇ Export notebook')));
    document.body.append(this.drawer);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') this.closeNotebook(); });
  }
  openNotebook() { this.renderNotebookLog(); this.drawer.classList.add('open'); this.drawer.setAttribute('aria-hidden', 'false'); this.drawer.querySelector('textarea')?.focus(); }
  closeNotebook() { this.drawer?.classList.remove('open'); this.drawer?.setAttribute('aria-hidden', 'true'); }

  restart() {
    const modal = h('div', { class: 'vl-modal', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'vl-card vl-ltr' }, heading('Restart this laboratory?', 'md'),
        h('p', { class: 'vl-muted vl-small' }, 'Your bench, protocol progress, measurements and current assessment answers will be cleared. Your best score and completion record are kept. Your notebook text is kept.'),
        h('div', { class: 'vl-row', style: { justifyContent: 'flex-end' } },
          h('button', { class: 'vl-btn', onclick: () => modal.remove() }, 'Cancel'),
          h('button', { class: 'vl-btn danger', onclick: () => {
            const nb = this.work.notebook;
            this.work = this.freshWork(); this.work.notebook = nb; this.work.stage = 'experiment';
            P.setWork(this.meta.id, this.work);
            const s = P.getLabSummary(this.meta.id);
            if (s && s.status !== 'completed') P.updateLabSummary(this.meta.id, { status: 'started', step: 0 });
            location.reload();
          } }, 'Restart'))));
    document.body.append(modal);
  }
}

/* ------------------------------------------------------------------ */
/*  Certificate drawing (canvas, A4 landscape ratio)                    */
/* ------------------------------------------------------------------ */
let logoImg = null;
function drawCertificate(cv, { name, lab, disc, score, date }) {
  const c = cv.getContext('2d'), W = cv.width, H = cv.height;
  const paint = () => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    c.strokeStyle = disc.color; c.lineWidth = 18; c.strokeRect(34, 34, W - 68, H - 68);
    c.strokeStyle = '#1f2937'; c.lineWidth = 2; c.strokeRect(62, 62, W - 124, H - 124);
    if (logoImg && logoImg.complete && logoImg.naturalWidth) {
      const lh = 210, lw = lh * (logoImg.naturalWidth / logoImg.naturalHeight);
      c.drawImage(logoImg, (W - lw) / 2, 92, lw, lh);
    }
    c.textAlign = 'center'; c.fillStyle = '#111827';
    c.font = '800 30px "Plus Jakarta Sans", Arial, sans-serif';
    c.fillText('Biological Sciences Club · Kuwait University', W / 2, 352);
    c.font = '700 26px "Tajawal", Arial, sans-serif'; c.fillStyle = '#4b5563';
    c.direction = 'rtl'; c.fillText('نادي العلوم البيولوجية – المختبرات الافتراضية', W / 2, 394); c.direction = 'ltr';
    c.font = '900 64px "Plus Jakarta Sans", Georgia, serif'; c.fillStyle = '#111827';
    c.fillText('Certificate of Completion', W / 2, 492);
    c.font = '500 26px "Plus Jakarta Sans", Arial, sans-serif'; c.fillStyle = '#4b5563';
    c.fillText('This certifies that', W / 2, 552);
    c.font = '800 58px "Plus Jakarta Sans", Georgia, serif'; c.fillStyle = '#111827';
    c.fillText(name, W / 2, 630);
    c.strokeStyle = '#d1d5db'; c.lineWidth = 2; c.beginPath(); c.moveTo(W / 2 - 380, 652); c.lineTo(W / 2 + 380, 652); c.stroke();
    c.font = '500 26px "Plus Jakarta Sans", Arial, sans-serif'; c.fillStyle = '#4b5563';
    c.fillText('has completed the virtual laboratory', W / 2, 708);
    c.font = '800 36px "Plus Jakarta Sans", Arial, sans-serif'; c.fillStyle = '#111827';
    wrapText(c, `Lab ${lab.num} — ${lab.title}`, W / 2, 760, W - 360, 44);
    c.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif'; c.fillStyle = '#374151';
    c.fillText(`${disc.name} · Virtual Biology Labs · Assessment score ${score ?? 0}%`, W / 2, 864);
    const d = new Date(date);
    const certId = `BSC-VL-${lab.num}-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${hash(name + lab.id + date).slice(0, 6).toUpperCase()}`;
    c.textAlign = 'left'; c.font = '600 20px "Plus Jakarta Sans", Arial, sans-serif'; c.fillStyle = '#6b7280';
    c.fillText(`Date: ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`, 110, H - 130);
    c.fillText(`Certificate ID: ${certId}`, 110, H - 98);
    c.textAlign = 'right';
    c.fillText('Educational record — simulated laboratory', W - 110, H - 130);
    c.fillText('Not an official academic credit', W - 110, H - 98);
    c.fillStyle = disc.color; c.fillRect(W / 2 - 60, H - 150, 120, 6);
  };
  if (!logoImg) { logoImg = new Image(); logoImg.onload = paint; logoImg.src = LOGO; }
  paint();
  if (document.fonts?.ready) document.fonts.ready.then(paint);
}
function wrapText(c, text, x, y, maxW, lh) {
  const words = text.split(' '); let line = '', yy = y;
  for (const w of words) { const t = line ? line + ' ' + w : w; if (c.measureText(t).width > maxW && line) { c.fillText(line, x, yy); line = w; yy += lh; } else line = t; }
  c.fillText(line, x, yy);
}
function hash(str) { let h1 = 2166136261; for (let i = 0; i < str.length; i++) { h1 ^= str.charCodeAt(i); h1 = Math.imul(h1, 16777619); } return (h1 >>> 0).toString(36); }
