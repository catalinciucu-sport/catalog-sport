// Ecranul „Norme” din clasă: normele alese pentru clasă (cu barem propriu, dacă vrei) și introducerea rezultatelor pe modul,
// cu rezultatele anterioare alături (cele mai noi primele). Normele se definesc în Home → Norme (normdefs.js).
import {S, save, cls, path, LEVELS, activeClasses} from '../store.js';
import {esc, iso, fmtD, openModal, closeModal, ask, toast, $} from '../util.js';
import {defaultModule, normGrade, recalcNorm, levelOf, baremFor, classNorms} from '../calc.js';
import {render, view, setHead, modOpts, gTag, fromTag} from '../ui.js';
import {A} from './attendance.js';
import {empty6, filled, isMin, shown2, badSec, intervals} from '../barem.js';

const N = {classId: null, modId: null, normId: null};
const normOf = () => S.norms.find(x => x.id === N.normId);
const ownBar = (cId, id) => S.cnorms[cId]?.bar?.[id];
const lvWords = l => l === 0 ? 'clasa pregătitoare' : `clasa a ${LEVELS[l]}-a`;
// ce barem folosește clasa la normă
function baremInfo(c, n) {
  if (n.type === 'direct') return 'notă directă';
  const lvl = levelOf(c);
  if (ownBar(c.id, n.id)) return 'barem propriu clasei';
  if (lvl != null && n.lv?.[lvl] && (filled(n.lv[lvl].B) || filled(n.lv[lvl].F))) return 'barem ' + lvWords(lvl);
  return 'barem general';
}

// rezultatele anterioare la normă: din celelalte module și din Testări, cele mai noi primele
function history(c, n, modId) {
  const cols = [];
  S.modules.forEach(m => {
    if (m.id === modId) return;
    const r = S.results[c.id]?.[m.id]?.[n.id];
    if (!r || !Object.keys(r).length) return;
    const d = Object.values(r).map(x => x.d).filter(Boolean).sort().pop();
    cols.push({key: d || m.end, label: d ? fmtD(d) : esc(m.name), sub: d ? esc(m.name) : '', vals: r});
  });
  (S.tests[c.id]?.['n:' + n.id] || []).forEach(t => {
    const vals = {};
    Object.entries(t.v).forEach(([sid, v]) => { if (v == null) return; const st = c.students.find(s => s.id === sid); vals[sid] = {v, g: normGrade(n, st?.gender, v, levelOf(c), c.id)}; });
    if (Object.keys(vals).length) cols.push({key: t.date, label: fmtD(t.date), sub: 'Testare', vals});
  });
  return cols.sort((a, b) => b.key.localeCompare(a.key));
}

function renderNorms() {
  setHead('Norme de control');
  N.classId = cls(A.classId) ? A.classId : activeClasses()[0]?.id;   // clasa deschisă din Home
  const c = cls(N.classId);
  if (!c) { view().innerHTML = '<div class="card muted">Adaugă mai întâi o clasă.</div>'; return; }
  if (!S.modules.find(m => m.id === N.modId)) N.modId = defaultModule()?.id;
  const sel = classNorms(c.id);
  if (!sel.some(x => x.id === N.normId)) N.normId = sel[0]?.id || null;
  const mod = S.modules.find(m => m.id === N.modId), n = normOf();
  let entry = '';
  if (mod && n) {
    const r = S.results[c.id]?.[mod.id]?.[n.id] || {}, cols = history(c, n, mod.id);
    const val = x => n.type === 'direct' ? (x.g ?? '') : shown2(x.v, n.unit);
    const old = (col, sid) => { const x = col.vals[sid]; if (!x) return '<td class="muted">–</td>';
      return `<td>${gTag(x.g)}${x.v != null && n.type !== 'direct' ? `<div class="muted" style="font-size:11px">${shown2(x.v, n.unit)} ${esc(n.unit)}</div>` : ''}</td>`; };
    entry = `<div class="tbl-wrap" style="margin-top:12px"><table><thead><tr><th>Nr</th><th class="l">Elev</th><th>Rezultat nou<br>${esc(mod.name)}</th><th>Nota</th>
      ${cols.map(col => `<th>${col.label}${col.sub ? `<br>${col.sub}` : ''}</th>`).join('')}</tr></thead>
      <tbody>${c.students.map((st, i) => { const x = r[st.id] || {};
        return `<tr><td>${i + 1}</td><td class="l nmc">${esc(st.name)} <span class="muted small">${st.gender || ''}</span>${fromTag(st)}</td>
          <td><input type="number" inputmode="decimal" step="any" value="${val(x)}" placeholder="${n.type === 'direct' ? 'notă' : isMin(n.unit) ? 'ex. 4.50' : esc(n.unit)}" data-ch="res" data-id="${st.id}"></td>
          <td id="rg_${st.id}">${gTag(x.g)}</td>${cols.map(col => old(col, st.id)).join('')}</tr>`; }).join('') || `<tr><td colspan="${4 + cols.length}" class="empty">Clasa nu are elevi.</td></tr>`}</tbody></table></div>`;
  }
  const rest = S.norms.filter(x => !sel.includes(x));
  view().innerHTML = `<div class="card"><h2>Introducere rezultate</h2>
    ${!sel.length ? '<div class="muted">Alege mai jos normele pe care le dai la această clasă.</div>' : `
    <div class="row2"><label class="f">Modul<select data-ch="nMod">${modOpts(mod?.id)}</select></label></div>
    <label class="f" style="margin-top:8px">Norma<select data-ch="nNorm">${sel.map(x => `<option value="${x.id}" ${x.id === n?.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>
    <div class="small muted" style="margin-top:8px">${n ? (n.type === 'direct' ? 'Introdu direct nota (1–10).' : `Introdu rezultatul în ${isMin(n.unit) ? 'minute.secunde (4.50 = 4 min 50 s)' : esc(n.unit)} – nota se calculează automat după ${baremInfo(c, n).replace('barem', 'baremul')} (${n.type === 'high' ? 'mai mare = mai bine' : 'mai mic = mai bine'}). Lasă gol pentru elevii care nu au susținut proba. În dreapta: rezultatele anterioare, cele mai noi primele.`) : ''}</div>`}
  </div>${entry}
  <div class="card" style="margin-top:12px"><h2>Normele clasei</h2>
    <div class="small muted" style="margin-bottom:6px">Baremul schimbat aici se aplică doar la ${esc(c.name)}. Normele noi se definesc în Home → Norme.</div>
    ${sel.map(x => `<div class="item"><div class="grow"><b>${esc(x.name)}</b><div class="small muted">${x.type === 'direct' ? '' : esc(x.unit) + ' · '}${baremInfo(c, x)}</div></div>
      ${x.type === 'direct' ? '' : `<button class="btn sm" data-act="cbEdit" data-id="${x.id}">Barem</button>`}
      <button class="btn sm bad" data-act="cnDel" data-id="${x.id}" aria-label="Scoate norma de la clasă">✕</button></div>`).join('') || '<div class="muted">Nicio normă aleasă.</div>'}
    ${rest.length ? `<select data-ch="cnAdd" style="margin-top:8px"><option value="">+ Adaugă o normă la clasă</option>${rest.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>` : S.norms.length ? '' : '<div class="muted" style="margin-top:6px">Nu există norme. Adaugă-le din Home → Norme.</div>'}
  </div>`;
}

// prima alegere: pornește de la normele afișate implicit (cele cu rezultate), ca să nu dispară
function ensureOn(cId) {
  const o = path('cnorms', cId);
  if (!o.on || !Object.keys(o.on).length) { const imp = classNorms(cId); o.on = {}; imp.forEach(x => o.on[x.id] = true); }
  return o;
}

/* ---- baremul propriu al clasei ---- */
let CB_ID = null;
function cbModal(id) {
  const c = cls(N.classId), n = S.norms.find(x => x.id === id), lvl = levelOf(c), own = ownBar(c.id, id);
  CB_ID = id;
  const gF = lvl != null && filled(n.lv?.[lvl]?.F) ? n.lv[lvl].F : filled(n.t.F) ? n.t.F : empty6();
  const t = {B: own && filled(own.B) ? own.B : baremFor(n, 'B', lvl) || empty6(), F: own && filled(own.F) ? own.F : gF};
  const cell = (g, i) => `<div><input type="number" step="any" id="cb${g}${i}" value="${shown2(t[g][i], n.unit)}" data-ch="cbThr"><div class="small" id="cv${g}${i}" style="margin-top:2px;min-height:1.3em"></div></div>`;
  openModal(`<h3>Barem pentru ${esc(c.name)}</h3><div class="muted small" style="margin-bottom:8px">${esc(n.name)} · se aplică doar acestei clase. ${own ? 'Clasa are deja barem propriu.' : `Pornești de la ${baremInfo(c, n).replace('barem', 'baremul')}.`}</div>
    <div class="small muted" style="margin-bottom:6px">${n.type === 'low' ? 'Scrie pentru fiecare notă rezultatul cel mai slab cu care se mai ia nota.' : 'Scrie pentru fiecare notă rezultatul minim cu care se ia nota.'}${isMin(n.unit) ? ' Timpul se scrie minute.secunde: 4.50 = 4 min 50 s.' : ''}</div>
    <div class="grid-t"><div></div><div><b>Băieți</b></div><div><b>Fete</b></div>${[0, 1, 2, 3, 4, 5].map(i => `<div>Nota ${10 - i}</div>${cell('B', i)}${cell('F', i)}`).join('')}</div>
    <div class="small muted" style="margin-top:6px">Sub pragul notei 5 se acordă nota ${S.settings.minGrade}. Notele deja date la această normă în ${esc(c.name)} se recalculează.</div>
    <div class="row2" style="margin-top:14px"><button class="btn pri" data-act="cbSave">Salvează</button>
      ${own ? '<button class="btn" data-act="cbReset">Revino la baremul general</button>' : ''}<button class="btn right" data-act="close">Renunță</button></div>`);
  cbShow();
}
function cbRead() { const r = {}; ['B', 'F'].forEach(g => r[g] = [0, 1, 2, 3, 4, 5].map(i => { const v = $('#cb' + g + i).value; return v === '' ? '' : +v; })); return r; }
function cbShow() {
  const n = S.norms.find(x => x.id === CB_ID); if (!n || !$('#cbB0')) return;
  const t = cbRead();
  ['B', 'F'].forEach(g => {
    const none = g === 'F' && !filled(t.F);
    intervals(n.type, t[g], n.unit).forEach((s, i) => {
      const el = $('#cv' + g + i);
      el.textContent = none ? (i ? '' : 'ca la băieți') : s;
      el.style.color = s.startsWith('⚠') ? 'var(--bad)' : 'var(--muted)';
    });
  });
}

function setResult(sid, raw) {
  const n = normOf(), c = cls(N.classId), st = c.students.find(s => s.id === sid);
  const r = path('results', N.classId, N.modId, n.id);
  if (raw === '') delete r[sid];
  else if (isMin(n.unit) && n.type !== 'direct' && badSec(raw)) { toast('Secundele trec de 59 – scrie de ex. 4.50 pentru 4 min 50 s'); return; }
  else { const g = normGrade(n, st.gender, raw, levelOf(c), c.id); r[sid] = n.type === 'direct' ? {v: null, g, d: iso(new Date())} : {v: +raw, g, d: iso(new Date())}; }
  save(); $('#rg_' + sid).innerHTML = gTag(r[sid]?.g);
}

export default {
  key: 'norms', title: 'Norme', render: renderNorms,
  actions: {
    cbEdit(el) { cbModal(el.dataset.id); },
    cbSave() {
      const n = S.norms.find(x => x.id === CB_ID), t = cbRead();
      if (!filled(t.B) && !filled(t.F)) { toast('Completează baremul (cel puțin o valoare)'); return; }
      if (isMin(n.unit) && [...t.B, ...t.F].some(badSec)) { toast('Un timp are secundele peste 59 (scrie ex. 4.50)'); return; }
      const o = path('cnorms', N.classId); o.bar = o.bar || {}; o.bar[CB_ID] = t;
      recalcNorm(CB_ID, N.classId); save(); closeModal(); render(true); toast('Baremul clasei a fost schimbat');
    },
    cbReset() {
      delete S.cnorms[N.classId]?.bar?.[CB_ID];
      recalcNorm(CB_ID, N.classId); save(); closeModal(); render(true); toast('Clasa folosește din nou baremul general');
    },
    cnDel(el) {
      const id = el.dataset.id, n = S.norms.find(x => x.id === id);
      ask(`Scoți „${n.name}” din normele clasei? Rezultatele deja introduse rămân.`, () => {
        ensureOn(N.classId).on[id] = false; save(); render(true);
      }, 'Scoate');
    },
  },
  changes: {
    nMod(el) { N.modId = el.value; render(); },
    nNorm(el) { N.normId = el.value; render(); },
    cnAdd(el) { if (!el.value) return; ensureOn(N.classId).on[el.value] = true; N.normId = el.value; save(); render(true); },
    res(el) { setResult(el.dataset.id, el.value); },
  },
  // nota apare în timp ce scrii
  inputs: {
    cbThr: cbShow,
    res(el) { const n = normOf(), c = cls(N.classId), st = c?.students.find(s => s.id === el.dataset.id); if (n && st) $('#rg_' + st.id).innerHTML = isMin(n.unit) && n.type !== 'direct' && badSec(el.value) ? '⚠' : gTag(normGrade(n, st.gender, el.value, levelOf(c), c.id)); },
  },
};
