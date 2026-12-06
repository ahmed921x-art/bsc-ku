// =====================================================================
//  Virtual Biology Labs — hub (labs.html)
//  Lists the laboratories from the registry with live progress read from
//  progress.js, plus search/filters, achievements, the student's name for
//  certificates, an instructor review panel for exported JSON reports,
//  progress backup/restore and an honest statement of limitations.
// =====================================================================
import { LABS, DISCIPLINES, DIFFICULTY } from './registry.js';
import * as P from './progress.js';
import { h, toast } from './engine.js';

const STATUS = { none: 'Not started', started: 'In progress', protocol: 'Protocol done', completed: 'Completed' };

function labState(id) {
  const s = P.getLabSummary(id);
  if (!s) return { key: 'none', pct: 0, s: null };
  if (s.status === 'completed') return { key: 'completed', pct: 100, s };
  const pct = s.steps ? Math.round((Math.min(s.step || 0, s.steps) / s.steps) * 100) : 0;
  return { key: s.status === 'protocol' || pct >= 100 ? 'protocol' : 'started', pct, s };
}

export function bootHub() {
  const root = document.getElementById('vlHub');
  const ui = { q: '', disc: 'all', diff: 'all', status: 'all' };

  /* ---------- hero ---------- */
  const lastId = Object.entries(P.loadSummary().labs || {}).filter(([, v]) => v.status !== 'completed').sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0))[0]?.[0];
  const last = LABS.find((l) => l.id === lastId);
  root.append(h('section', { class: 'vl-hero' },
    h('div', { class: 'vl-logo-chip lg' }, h('img', { src: 'logo-light.png', alt: 'Biological Sciences Club — official logo' })),
    h('div', null,
      h('div', { class: 'vl-chip sim', style: { marginBottom: '.5rem' } }, '3D interactive benches · simulated data'),
      h('h1', { class: 'vl-h xl' }, 'Virtual Biology Labs'),
      h('div', { class: 'vl-brand-ar', lang: 'ar', dir: 'rtl' }, 'نادي العلوم البيولوجية – المختبرات الافتراضية'),
      h('p', { class: 'lead' }, 'Ten complete laboratories from the Biological Sciences Club, Kuwait University. Each one has a 3D bench where you handle the real equipment, a validated step-by-step protocol, data generated from published scientific models, analysis with graphs and CSV export, an assessment and a completion certificate.'),
      h('div', { class: 'vl-row', style: { flexWrap: 'wrap' } },
        last ? h('a', { class: 'vl-btn primary', href: `lab.html?id=${last.id}` }, `▶ Continue Lab ${last.num}`) : h('a', { class: 'vl-btn primary', href: `lab.html?id=${LABS[0].id}` }, '▶ Start with Lab 01'),
        h('a', { class: 'vl-btn', href: '#labs' }, 'Browse all laboratories'),
        h('a', { class: 'vl-btn ghost', href: 'virtual-lab/index.html' }, '🧫 BioLab free bench')))));

  /* ---------- stats ---------- */
  const stats = h('div', { class: 'vl-stats' });
  root.append(stats);
  function renderStats() {
    const st = LABS.map((l) => labState(l.id));
    const done = st.filter((x) => x.key === 'completed').length;
    const begun = st.filter((x) => x.key !== 'none').length;
    const scores = st.map((x) => x.s?.bestScore).filter((v) => v != null);
    const ach = P.achievements(LABS, DISCIPLINES);
    stats.innerHTML = '';
    [[`${done}/${LABS.length}`, 'Laboratories completed'], [begun, 'Laboratories started'], [scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) + '%' : '—', 'Average best score'], [`${ach.filter((a) => a.on).length}/${ach.length}`, 'Achievements']]
      .forEach(([b, s]) => stats.append(h('div', { class: 'vl-card vl-stat' }, h('b', null, String(b)), h('span', null, s))));
  }

  /* ---------- how it works ---------- */
  root.append(h('div', { class: 'vl-how' }, [['01', 'Introduction', 'Objectives, background, safety and equipment.'], ['02', 'Experiment', 'Work the 3D bench; every action is checked against the protocol.'], ['03', 'Results', 'Graphs and tables from your own run; download CSV.'], ['04', 'Assessment', 'Questions on concepts, calculations and data.'], ['05', 'Certificate', 'Pass to unlock a completion certificate.']]
    .map(([n, t, d]) => h('div', { class: 'vl-card' }, h('div', { class: 'n' }, n), h('b', { style: { display: 'block', margin: '.3rem 0 .2rem' } }, t), h('span', { class: 'vl-small vl-muted' }, d)))));

  /* ---------- toolbar ---------- */
  const search = h('input', { type: 'search', placeholder: 'Search labs, techniques, keywords… (e.g. PCR, osmosis, microscope)', 'aria-label': 'Search laboratories', oninput: (e) => { ui.q = e.target.value.trim().toLowerCase(); renderLabs(); } });
  const seg = (key, opts) => h('div', { class: 'vl-filter', role: 'group' }, opts.map(([v, t]) => h('button', { type: 'button', class: 'vl-btn sm' + (ui[key] === v ? ' is-active' : ''), 'aria-pressed': ui[key] === v ? 'true' : 'false', 'data-k': key, 'data-v': v,
    onclick: (e) => { ui[key] = v; e.currentTarget.parentElement.querySelectorAll('button').forEach((b) => { const on = b.dataset.v === v; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); renderLabs(); } }, t)));
  root.append(h('div', { class: 'vl-toolbar', id: 'labs' },
    h('label', { class: 'vl-search' }, h('span', { 'aria-hidden': 'true' }, '🔎'), search),
    seg('disc', [['all', 'All'], ...Object.values(DISCIPLINES).map((d) => [d.key, `${d.icon} ${d.name}`])]),
    seg('diff', [['all', 'Any level'], ...Object.values(DIFFICULTY).map((d) => [d.key, d.name])]),
    seg('status', [['all', 'Any status'], ['none', 'Not started'], ['started', 'In progress'], ['completed', 'Completed']])));

  const list = h('div');
  root.append(list);
  function card(l) {
    const d = DISCIPLINES[l.discipline]; const st = labState(l.id);
    return h('a', { class: 'vl-labcard', href: `lab.html?id=${l.id}`, style: { '--accent': d.color }, 'aria-label': `Lab ${l.num}: ${l.title} — ${STATUS[st.key]}` },
      h('span', { class: 'icon', style: { color: d.color }, html: l.icon }),
      h('div', { class: 'num' }, `LAB ${l.num}`),
      h('div', { class: 'ttl', style: { paddingInlineEnd: '52px' } }, l.title),
      h('div', { class: 'ttl-ar', lang: 'ar' }, l.titleAr),
      h('div', { class: 'sum' }, l.summary),
      h('div', { class: 'meta' }, h('span', { class: `vl-chip d-${d.key}` }, h('span', { class: 'dot' }), d.name), h('span', { class: 'vl-chip' }, DIFFICULTY[l.difficulty].name), h('span', { class: 'vl-chip' }, `≈ ${l.minutes} min`), h('span', { class: 'vl-chip' }, '3D')),
      h('div', { class: 'vl-progressbar', role: 'progressbar', 'aria-valuenow': st.pct, 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { width: st.pct + '%' } })),
      h('div', { class: 'vl-row', style: { justifyContent: 'space-between' } },
        h('span', { class: 'vl-status' + (st.key === 'completed' ? ' done' : '') }, `${st.key === 'completed' ? '✓ ' : ''}${STATUS[st.key]}${st.s?.bestScore != null ? ` · best ${st.s.bestScore}%` : ''}`),
        h('span', { class: 'vl-small', style: { fontWeight: 800, color: 'var(--text)' } }, st.key === 'none' ? 'Start →' : st.key === 'completed' ? 'Review →' : 'Continue →')));
  }
  function renderLabs() {
    list.innerHTML = '';
    const match = (l) => {
      const st = labState(l.id).key;
      if (ui.disc !== 'all' && l.discipline !== ui.disc) return false;
      if (ui.diff !== 'all' && l.difficulty !== ui.diff) return false;
      if (ui.status !== 'all' && (ui.status === 'started' ? !(st === 'started' || st === 'protocol') : st !== ui.status)) return false;
      if (ui.q) { const hay = `${l.num} ${l.title} ${l.titleAr} ${l.summary} ${l.keywords} ${DISCIPLINES[l.discipline].name}`.toLowerCase(); if (!ui.q.split(/\s+/).every((w) => hay.includes(w))) return false; }
      return true;
    };
    let n = 0;
    for (const d of Object.values(DISCIPLINES)) {
      const ls = LABS.filter((l) => l.discipline === d.key && match(l)); if (!ls.length) continue; n += ls.length;
      list.append(h('section', { class: 'vl-discipline' },
        h('div', { class: 'vl-discipline-head' }, h('span', { class: 'sw', style: { background: d.color } }, d.icon), h('div', null, h('h2', { class: 'vl-h md', style: { margin: 0 } }, d.name), h('div', { class: 'vl-small vl-muted', lang: 'ar' }, d.nameAr))),
        h('div', { class: 'vl-cards' }, ls.map(card))));
    }
    if (!n) list.append(h('div', { class: 'vl-card vl-empty' }, 'No laboratory matches these filters. ', h('button', { class: 'vl-btn sm', onclick: () => { ui.q = ''; search.value = ''; ui.disc = ui.diff = ui.status = 'all'; root.querySelectorAll('.vl-filter button').forEach((b) => { const on = b.dataset.v === 'all'; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); renderLabs(); } }, 'Clear filters')));
  }

  /* ---------- achievements + student ---------- */
  const achEl = h('div', { class: 'vl-achievements' });
  const nameIn = h('input', { class: 'vl-input', value: P.getStudentName(), placeholder: 'Your name as it should appear on certificates', maxlength: 80, style: { flex: '1 1 220px' }, 'aria-label': 'Student name' });
  root.append(h('section', { class: 'vl-two-col', style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: '1rem', margin: '1rem 0 2rem' } },
    h('div', { class: 'vl-card' }, h('h2', { class: 'vl-h md' }, 'Achievements'), achEl),
    h('div', { class: 'vl-card' }, h('h2', { class: 'vl-h md' }, 'Your record'),
      h('p', { class: 'vl-small vl-muted' }, 'Progress is saved in this browser and, through the site’s anonymous account, backed up to your own private record. Full bench states stay on this device.'),
      h('div', { class: 'vl-row', style: { flexWrap: 'wrap' } }, nameIn, h('button', { class: 'vl-btn sm', onclick: () => { P.setStudentName(nameIn.value.trim()); toast('Name saved for certificates'); } }, 'Save name')),
      h('div', { class: 'vl-sep' }),
      h('div', { class: 'vl-row', style: { flexWrap: 'wrap' } },
        h('button', { class: 'vl-btn sm', onclick: backup }, '⬇ Back up progress (.json)'),
        h('label', { class: 'vl-btn sm', style: { cursor: 'pointer' } }, '⬆ Restore backup', h('input', { type: 'file', accept: 'application/json,.json', hidden: true, onchange: restore })),
        h('button', { class: 'vl-btn sm danger', onclick: resetAll }, 'Reset all labs')))));
  function renderAch() { achEl.innerHTML = ''; P.achievements(LABS, DISCIPLINES).forEach((a) => achEl.append(h('div', { class: 'vl-ach' + (a.on ? ' on' : ''), title: a.desc }, h('span', { class: 'medal', 'aria-hidden': 'true' }, a.icon), h('div', null, h('b', null, a.name), h('span', null, `${a.on ? '✓ ' : ''}${a.desc}`))))); }
  function backup() { P.downloadText(`BSC-VirtualLabs-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ type: 'bscku-vlabs-backup', version: 1, summary: P.loadSummary(), work: P.loadWorkAll() }, null, 2), 'application/json'); }
  function restore(e) {
    const f = e.target.files[0]; if (!f) return;
    f.text().then((t) => { const o = JSON.parse(t); if (o.type !== 'bscku-vlabs-backup') throw new Error('not a Virtual Labs backup'); if (!confirm('Replace the progress in this browser with this backup?')) return; P.saveSummary(o.summary || {}); P.saveWorkAll(o.work || {}); toast('Backup restored'); rerender(); })
      .catch((err) => toast('Could not restore: ' + err.message)).finally(() => { e.target.value = ''; });
  }
  function resetAll() { if (!confirm('Delete all Virtual Labs progress, notebooks and scores in this browser? This cannot be undone.')) return; const name = P.getStudentName(); P.saveWorkAll({}); P.saveSummary({ student: name }); toast('All laboratories reset'); rerender(); }

  /* ---------- instructor review ---------- */
  const revBody = h('div');
  const reports = [];
  root.append(h('section', { class: 'vl-card', style: { marginBottom: '2rem' }, id: 'instructor' },
    h('h2', { class: 'vl-h md' }, 'Instructor review'),
    h('p', { class: 'vl-small vl-muted' }, 'Students download a lab report (.json) from the Completion stage. Load one or many reports here to review them — files are read locally in your browser and are not uploaded anywhere.'),
    h('div', { class: 'vl-row', style: { flexWrap: 'wrap' } },
      h('label', { class: 'vl-btn sm primary', style: { cursor: 'pointer' } }, '📂 Load report files', h('input', { type: 'file', accept: 'application/json,.json', multiple: true, hidden: true, onchange: loadReports })),
      h('button', { class: 'vl-btn sm', onclick: () => { if (!reports.length) return toast('Load reports first'); P.downloadText('BSC-VirtualLabs-class-summary.csv', P.toCSV([['student', 'lab', 'title', 'status', 'best_score', 'attempts', 'steps_done', 'steps', 'errors', 'hints', 'completed_at', 'mistakes'], ...reports.map((r) => [r.student || '', r.lab?.num, r.lab?.title, r.status || '', r.bestScore ?? '', r.attempts ?? '', r.protocol?.completedSteps ?? '', r.protocol?.steps ?? '', r.protocol?.errors ?? '', r.protocol?.hints ?? '', r.completedAt || '', (r.mistakes || []).join(' | ')])]), 'text/csv'); } }, '⬇ Class summary (.csv)'),
      h('button', { class: 'vl-btn sm ghost', onclick: () => { reports.length = 0; renderReports(); } }, 'Clear')),
    revBody));
  function loadReports(e) {
    const files = [...e.target.files];
    Promise.all(files.map((f) => f.text().then((t) => { const o = JSON.parse(t); if (o.type !== 'bscku-vlab-report') throw new Error(`${f.name}: not a Virtual Labs report`); return o; }).catch((err) => { toast(err.message || `${f.name}: unreadable`); return null; })))
      .then((rs) => { rs.filter(Boolean).forEach((r) => reports.push(r)); renderReports(); e.target.value = ''; });
  }
  function renderReports() {
    revBody.innerHTML = '';
    if (!reports.length) { revBody.append(h('div', { class: 'vl-empty vl-small' }, 'No reports loaded.')); return; }
    revBody.append(h('div', { class: 'vl-table-wrap', style: { marginTop: '.8rem' } }, h('table', { class: 'vl-table' },
      h('thead', null, h('tr', null, ['Student', 'Lab', 'Status', 'Best score', 'Protocol', 'Errors / hints', 'Notebook', ''].map((t) => h('th', null, t)))),
      h('tbody', null, reports.map((r, i) => h('tr', null,
        h('td', null, r.student || h('span', { class: 'vl-muted' }, '(no name)')), h('td', null, `${r.lab?.num || ''} · ${r.lab?.title || ''}`),
        h('td', null, r.status || '—'), h('td', { class: 'num' }, r.bestScore != null ? r.bestScore + '%' : '—'),
        h('td', { class: 'num' }, `${r.protocol?.completedSteps ?? 0}/${r.protocol?.steps ?? '?'}`), h('td', { class: 'num' }, `${r.protocol?.errors ?? 0} / ${r.protocol?.hints ?? 0}`),
        h('td', { class: 'vl-small' }, (r.notebook && (r.notebook.text || r.notebook.notes || (typeof r.notebook === 'string' ? r.notebook : ''))) ? '✓' : '—'),
        h('td', null, h('button', { class: 'vl-btn sm ghost', onclick: () => showReport(r) }, 'Details'))))))));
  }
  function showReport(r) {
    const dlg = h('dialog', { class: 'vl-card', style: { maxWidth: '760px', width: '92vw', color: 'var(--text)' } },
      h('div', { class: 'vl-row', style: { justifyContent: 'space-between' } }, h('b', null, `${r.student || 'Student'} — Lab ${r.lab?.num}`), h('button', { class: 'vl-btn sm', onclick: () => dlg.close() }, 'Close')),
      h('p', { class: 'vl-small vl-muted' }, `Generated ${r.generatedAt || ''} · ${r.note || ''}`),
      h('h3', { class: 'vl-h sm' }, 'Mistakes flagged by the bench'), h('ul', { class: 'vl-small' }, (r.mistakes?.length ? r.mistakes : ['None']).map((m) => h('li', null, m))),
      h('h3', { class: 'vl-h sm' }, 'Notebook'), h('pre', { class: 'vl-small', style: { whiteSpace: 'pre-wrap', maxHeight: '200px', overflow: 'auto' } }, typeof r.notebook === 'string' ? r.notebook : JSON.stringify(r.notebook || {}, null, 2)),
      h('h3', { class: 'vl-h sm' }, `Measurement log (${r.measurements?.length || 0})`),
      h('div', { class: 'vl-table-wrap', style: { maxHeight: '240px', overflow: 'auto' } }, h('table', { class: 'vl-table' }, h('tbody', null, (r.measurements || []).slice(-80).map((m) => h('tr', null, h('td', { class: 'vl-small' }, m.t ? new Date(m.t).toLocaleTimeString() : ''), h('td', null, m.label), h('td', { class: 'vl-small' }, Object.entries(m.data || {}).map(([k, v]) => `${k}: ${v}`).join(' · '))))))));
    document.body.append(dlg); dlg.addEventListener('close', () => dlg.remove()); dlg.showModal();
  }

  /* ---------- limitations ---------- */
  root.append(h('section', { class: 'vl-card', style: { marginBottom: '2rem' } },
    h('h2', { class: 'vl-h md' }, 'About these simulations — and their limits'),
    h('ul', { class: 'vl-small', style: { lineHeight: 1.7 } },
      h('li', null, 'All results are ', h('b', null, 'simulated educational data'), ' produced by models built from published equations and parameters (each lab lists its model and references). They behave like real experiments, including biological variation and the effect of your mistakes, but they are not measurements.'),
      h('li', null, 'Virtual work trains reasoning, protocol order and data analysis. It does not replace hands-on skills such as pipetting precision, aseptic technique with real organisms or microscope handling.'),
      h('li', null, 'Safety notes describe real laboratory practice; follow your instructor and institutional rules in the real lab.'),
      h('li', null, 'Certificates are educational completion records issued by the Biological Sciences Club, not official Kuwait University credit.'),
      h('li', null, 'The 3D benches need WebGL. If your device cannot show them, every lab still works with the 2D controls under the bench.'))));

  function rerender() { renderStats(); renderLabs(); renderAch(); nameIn.value = P.getStudentName(); }
  rerender(); renderReports();
  window.addEventListener('storage', (e) => { if (e.key && e.key.startsWith('bscku_vlabs')) rerender(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) rerender(); });
  const ld = document.getElementById('vlLoading'); if (ld) { ld.classList.add('hide'); setTimeout(() => ld.remove(), 500); }
}
