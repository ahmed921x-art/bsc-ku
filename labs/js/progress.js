// =====================================================================
//  Virtual Biology Labs — progress store
//
//  Two localStorage keys:
//   • bscku_vlabs_v1        compact summary per lab (status, scores,
//                           completion). This key is registered in the
//                           site's account.js SECTIONS, so it syncs to
//                           the visitor's own Firestore document
//                           (students/{uid}) through the existing
//                           anonymous account — no new auth system.
//   • bscku_vlabs_work_v1   full working state (workspace state, notebook,
//                           measurement log, quiz answers). Kept on this
//                           device only to avoid a cloud write on every
//                           bench action. Exportable as a JSON lab report.
// =====================================================================

const SUM_KEY = 'bscku_vlabs_v1';
const WORK_KEY = 'bscku_vlabs_work_v1';

const parse = (s, d) => { try { const v = JSON.parse(s); return v ?? d; } catch { return d; } };

export function loadSummary() { return parse(localStorage.getItem(SUM_KEY), {}) || {}; }
export function saveSummary(sum) { try { localStorage.setItem(SUM_KEY, JSON.stringify(sum)); } catch (e) { console.warn('vlabs: summary not saved', e); } }
export function loadWorkAll() { return parse(localStorage.getItem(WORK_KEY), {}) || {}; }
export function saveWorkAll(w) {
  try { localStorage.setItem(WORK_KEY, JSON.stringify(w)); }
  catch (e) { console.warn('vlabs: working state not saved (storage full?)', e); }
}

export function getLabSummary(id) {
  const s = loadSummary();
  return s.labs?.[id] || null;
}
export function updateLabSummary(id, patch) {
  const s = loadSummary();
  s.labs = s.labs || {};
  s.labs[id] = { ...(s.labs[id] || {}), ...patch, updatedAt: Date.now() };
  saveSummary(s);
  return s.labs[id];
}
export function getWork(id) { return loadWorkAll()[id] || null; }
export function setWork(id, work) {
  const all = loadWorkAll();
  if (work == null) delete all[id]; else all[id] = work;
  saveWorkAll(all);
}

export function getStudentName() { return loadSummary().student || ''; }
export function setStudentName(name) { const s = loadSummary(); s.student = String(name || '').slice(0, 80); saveSummary(s); }

/** Achievements derived from the summary (never stored separately). */
export function achievements(LABS, DISCIPLINES) {
  const labs = loadSummary().labs || {};
  const done = (id) => labs[id]?.status === 'completed';
  const nDone = LABS.filter((l) => done(l.id)).length;
  const list = [
    { id: 'first', icon: '🧪', name: 'First experiment', desc: 'Complete any laboratory', on: nDone >= 1 },
    { id: 'three', icon: '🔬', name: 'Bench regular', desc: 'Complete 3 laboratories', on: nDone >= 3 },
    { id: 'flawless', icon: '🎯', name: 'Clean technique', desc: 'Finish a protocol with no errors or hints', on: LABS.some((l) => done(l.id) && !labs[l.id].errors && !labs[l.id].hints) },
    { id: 'perfect', icon: '💯', name: 'Perfect assessment', desc: 'Score 100% on a lab assessment', on: LABS.some((l) => (labs[l.id]?.bestScore || 0) >= 100) },
  ];
  for (const d of Object.values(DISCIPLINES)) {
    const ls = LABS.filter((l) => l.discipline === d.key);
    list.push({ id: 'disc-' + d.key, icon: d.icon, name: `${d.name} complete`, desc: `All ${ls.length} ${d.name.toLowerCase()} labs`, on: ls.every((l) => done(l.id)) });
  }
  list.push({ id: 'all', icon: '🏅', name: 'Virtual Labs graduate', desc: 'Complete all 10 laboratories', on: nDone === LABS.length });
  return list;
}

export function downloadText(filename, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime + ';charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function toCSV(rows) {
  const esc = (v) => {
    if (v == null) return '';
    const t = String(v);
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
}
