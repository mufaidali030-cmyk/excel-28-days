/* Screens, progress and saving. Progress: S = { epoch, done:{day:date}, ex:{'3-0':1}, real:{day:+-time} } */
{
const $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const code = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>'), L = i => String.fromCharCode(65 + i), KEY = 'excel28';
const day = (n = 0) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const blank = (epoch = 0) => ({ epoch, done: {}, ex: {}, real: {} });
let S = blank(), D = {}, saved = 'Saved on this device';          // D: drafts of the open answers
try { S = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* no storage */ }

/* ---- saving ---- */
const merge = (a, b) => {
  if ((a.epoch || 0) !== (b.epoch || 0)) return structuredClone((a.epoch || 0) > (b.epoch || 0) ? a : b);
  const m = { epoch: a.epoch || 0, done: { ...a.done }, ex: { ...a.ex, ...b.ex }, real: { ...a.real } };
  for (const [k, v] of Object.entries(b.done || {})) if (!m.done[k] || v < m.done[k]) m.done[k] = v;
  for (const [k, v] of Object.entries(b.real || {})) if (Math.abs(v) > Math.abs(m.real[k] || 0)) m.real[k] = v;
  return m;
};
const flat = s => JSON.stringify([s.epoch || 0, ...['done', 'ex', 'real'].map(k => Object.entries(s[k] || {}).sort())]);
let ref = null, seen = null, busy = false;
const note = t => { saved = t; const n = $('saved'); if (n) n.textContent = t; };
async function push() {
  if (!ref || seen === null || busy) return;
  busy = true;
  try { while (flat(S) !== seen) { const s = structuredClone(S); await ref.set(s); seen = flat(s); } note('Saved in your account, on all your devices'); }
  catch { note('Saved on this device. The account copy will be tried again.'); setTimeout(push, 15000); }
  busy = false;
}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* no storage */ } push(); };
(async () => {
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = user && await user.id(); if (!db || !id) return;
    ref = db.doc(`data/users/${id}/progress`);
    ref.onSnapshot(s => {
      if (s.exists) { const was = flat(S), m = merge(S, s.data()); if (flat(m) !== was) { S = m; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* no storage */ } if (!document.activeElement?.matches('input,select,textarea')) draw(false); } }
      if (!s.metadata?.fromCache) { if (!busy) seen = s.exists ? flat(s.data()) : ''; push(); }
    }, () => note('Saved on this device'));
  } catch { /* stays on this device */ }
})();

/* ---- small parts ---- */
const mix = (n, seed) => { const a = [...Array(n).keys()]; let x = seed * 7919 + 13; for (let i = n - 1; i > 0; i--) { x = (x * 1103515245 + 12345) % 2147483648; const j = Math.floor(x / 2147483648 * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } if (n > 1 && a.every((v, i) => v === i)) a.push(a.shift()); return a; };
function grid(sheet, { cell, val, fills, tap, hits = [], rows, bare } = {}) {
  const w = sheet[0].length, idx = rows || sheet.map((_, i) => i).slice(1), out = [0, ...idx].map(i => [i, sheet[i]]);
  if (cell && +cell.slice(1) > sheet.length) out.push([sheet.length, Array(w).fill(null)]);
  const td = (v, r, c) => {
    const a = L(c) + (r + 1), here = cell === a, down = fills && cell && a[0] === cell[0] && r > 0 && r < sheet.length;
    const x = here && val !== undefined ? val : down && fills[r - 1] !== undefined ? fills[r - 1] : XL.show(v);
    const cls = [r && typeof v === 'number' ? 'n' : '', here ? 'goal' : down ? 'fill' : '', hits.includes(a) ? 'hit' : ''].filter(Boolean).join(' ');
    return `<td class="${cls}">${tap ? `<button type="button" data-cell="${a}" aria-label="${a} ${esc(x)}">${esc(x)}</button>` : esc(x)}</td>`;
  };
  return `<div class="sheet-box"><table class="grid${tap ? ' tap' : ''}${w > 4 ? ' five' : ''}">${bare ? '' : `<thead><tr><th></th>${sheet[0].map((_, c) => `<th>${L(c)}</th>`).join('')}</tr></thead>`}<tbody>${out.map(([r, row]) => `<tr${r ? '' : ' class="hd"'}>${bare ? '' : `<th>${r + 1}</th>`}${row.map((v, c) => td(v, r, c)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
const next = () => { for (let i = 1; i <= 28; i++) if (!S.done[i]) return i; return 0; };
const streak = () => { const s = new Set(Object.values(S.done)); let n = 0, k = s.has(day()) ? 0 : -1; while (s.has(day(k))) { n++; k--; } return n; };
const nEx = d => DAYS[d - 1].ex.filter((_, i) => S.ex[`${d}-${i}`]).length;
const good = (t, w) => `<div class="good" role="status">${t}${w ? `<small>${code(w)}</small>` : ''}</div>`;

/* ---- practice ---- */
function pivot(sh, p) {
  const h = sh[0], ri = h.indexOf(p.r), ci = p.c ? h.indexOf(p.c) : -1, vi = h.indexOf(p.v); if (ri < 0 || vi < 0) return null;
  const cs = ci < 0 ? [null] : [...new Set(sh.slice(1).map(r => r[ci]))].sort(), rs = [...new Set(sh.slice(1).map(r => r[ri]))].sort((a, b) => a < b ? -1 : 1);
  const f = l => { const n = l.filter(x => typeof x === 'number'), s = n.reduce((a, b) => a + b, 0); return !l.length ? '' : p.f === 'Count' ? l.length : p.f === 'Sum' ? s : n.length ? Math.round(s / n.length * 100) / 100 : '#DIV/0!'; };
  const pick = (r, c) => sh.slice(1).filter(x => (r === null || x[ri] === r) && (c === null || x[ci] === c)).map(x => x[vi]);
  return [[p.r, ...cs.map(c => c ?? `${p.f} of ${p.v}`)], ...rs.map(r => [r, ...cs.map(c => f(pick(r, c)))]), ['Grand Total', ...cs.map(c => f(pick(null, c)))]];
}
const sel = (name, label, opts, v) => `<label>${label}<select data-f="${name}">${opts.map(([a, b]) => `<option value="${esc(a)}"${a === (v || '') ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select></label>`;
function exBody(d, i) {
  const e = DAYS[d - 1].ex[i], id = `${d}-${i}`, ok = S.ex[id], x = D[id] ??= {};
  let h = '';
  if (e.k === 'F') {
    const src = ok ? x.src || e.ans : x.src || '', extra = Object.entries(e.sheets || {}).map(([n, s]) => `<p class="sheet-name">Sheet: ${n}</p>${grid(s)}`).join('');
    const val = ok ? XL.show(XL.calc(src, e.sheet, e.sheets)) : x.val ?? '', fills = ok && e.fill ? e.sheet.slice(1).map((_, r) => XL.show(XL.calc(src, e.sheet, e.sheets, r))) : null;
    h = `${extra ? '<p class="sheet-name">Your sheet</p>' : ''}<div data-grid>${grid(e.sheet, { cell: e.cell, val, fills })}</div>${extra}`;
    if (ok) h += `<p><code>${esc(XL.clean(src))}</code></p>${good('Correct', e.fill ? 'The formula is filled down, and every row is right.' : '')}`;
    else h += `<div class="field"><label for="f${id}">Formula in ${e.cell}</label><textarea class="fx" id="f${id}" data-fx rows="2" placeholder="=" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done">${esc(src)}</textarea></div>
      <div class="chips">${['=', ...(e.chips || []), ',', ')'].map(c => `<button type="button" class="crystal light small" data-ins="${esc(c)}">${esc(c)}</button>`).join('')}</div>
      ${x.msg ? `<p class="err" role="alert">${esc(x.msg)}</p>` : ''}${x.hint ? `<p class="note">${esc(e.hint)}${x.hint > 1 ? `<br><code>${esc(e.ans)}</code>` : ''}</p>` : ''}
      <button type="button" class="crystal" data-do="check">Check</button><button type="button" class="crystal light small" data-do="hint" style="justify-self:center">${!x.hint ? 'Show a hint' : 'Show the answer'}</button>`;
    if (!ok && x.hint > 1) h = h.replace(/<button type="button" class="crystal light small" data-do="hint".*?<\/button>/s, '');
  }
  if (e.k === 'Q') h = `<div class="opts">${mix(e.a.length, d * 5 + i).map(j => `<button type="button" class="opt ${ok && !j ? 'yes' : x['n' + j] ? 'no' : ''}" data-opt="${j}"${ok ? ' disabled' : ''}>${esc(e.a[j])}</button>`).join('')}</div>${ok ? good('Correct', e.why) : Object.keys(x).length ? '<p class="err" role="alert">Not this one. Try again.</p>' : ''}`;
  if (e.k === 'S') { const n = ok ? e.a.length : x.at || 0; h = `${n ? `<ol class="path">${e.a.slice(0, n).map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : ''}${ok ? good('Correct order', e.why) : `<p class="hint">Tap step ${n + 1}</p><div class="opts">${mix(e.a.length, d * 3 + i).filter(j => j >= n).map(j => `<button type="button" class="opt ${x.no === j ? 'no' : ''}" data-step="${j}">${esc(e.a[j])}</button>`).join('')}</div>${x.no != null ? '<p class="err" role="alert">Something else comes before this.</p>' : ''}`}`; }
  if (e.k === 'T') { const all = Object.keys(e.bad), hits = ok ? all : x.hits || []; h = `${grid(e.sheet, { tap: !ok, hits })}${hits.length ? `<ul class="parts">${hits.map(k => `<li><code>${k}</code><span>${esc(e.bad[k])}</span></li>`).join('')}</ul>` : ''}${ok ? good('All found', e.why) : x.miss ? `<p class="err" role="alert">${x.miss} is fine. Look again.</p>` : `<p class="hint">Found ${hits.length} of ${all.length}</p>`}`; }
  if (e.k === 'G') {
    const hd = e.sheet[0], si = hd.indexOf('School'), g = e.goal, p = ok ? { school: g.f?.[1], by: g.s?.[0], dir: g.s?.[1] } : x;
    let rows = e.sheet.map((_, r) => r).slice(1).filter(r => !p.school || e.sheet[r][si] === p.school);
    if (p.by) { const c = hd.indexOf(p.by), z = p.dir === 'down' ? -1 : 1; rows.sort((a, b) => (e.sheet[a][c] < e.sheet[b][c] ? -1 : e.sheet[a][c] > e.sheet[b][c] ? 1 : 0) * z); }
    h = `${ok ? '' : `<div class="controls">${sel('school', 'Filter: School', [['', 'All'], ...[...new Set(e.sheet.slice(1).map(r => r[si]))].sort().map(s => [s, s])], p.school)}${sel('by', 'Sort by', [['', 'No sorting'], ...hd.map(s => [s, s])], p.by)}${sel('dir', 'Order', [['', 'Smallest or A first'], ['down', 'Largest or Z first']], p.dir)}</div>`}${grid(e.sheet, { rows, bare: 1 })}${ok ? good('Correct', e.why) : `${x.msg ? `<p class="err" role="alert">${esc(x.msg)}</p>` : ''}<button type="button" class="crystal" data-do="check">Check</button>`}`;
  }
  if (e.k === 'P') {
    const hd = e.sheet[0], p = ok ? e.goal : x, f = [['', 'Choose'], ...hd.map(s => [s, s])], out = pivot(e.sheet, { ...p, f: p.f || 'Count' });
    h = `<p class="sheet-name">Data</p>${grid(e.sheet, { bare: 1 })}${ok ? '' : `<div class="controls">${sel('r', 'Rows', f, p.r)}${sel('c', 'Columns', [['', 'Empty'], ...hd.map(s => [s, s])], p.c)}${sel('v', 'Values', f, p.v)}${sel('f', 'Show values as', [['', 'Count'], ['Sum', 'Sum'], ['Average', 'Average']], p.f)}</div>`}
      ${out ? `<p class="sheet-name">PivotTable</p>${grid(out, { bare: 1 })}` : '<p class="hint">Choose Rows and Values to see the report.</p>'}${ok ? good('Correct', e.why) : `${x.msg ? `<p class="err" role="alert">${esc(x.msg)}</p>` : ''}<button type="button" class="crystal" data-do="check">Check</button>`}`;
  }
  return `<p class="q">${esc(e.q)}${['Asha', 'ASHA', 'SUNITA'].some(n => JSON.stringify(e.sheet || '').includes(n)) && !i ? '<small>Sample names, only for practice</small>' : ''}</p>${h}`;
}
function solve(d, i) {
  const e = DAYS[d - 1].ex[i], id = `${d}-${i}`, x = D[id]; delete x.msg;
  if (e.k === 'F') { if (!x.src?.trim()) { x.msg = 'Write the formula first.'; return; } const r = XL.check(x.src, e); x.val = r.got === undefined ? '' : XL.show(r.got); if (!r.ok) { x.msg = r.msg || `Your formula gives ${x.val === '' ? 'an empty cell' : x.val}. That is not the answer yet.`; return; } }
  if (e.k === 'G') { const g = e.goal; if ((x.school || '') !== (g.f?.[1] || '')) { x.msg = g.f ? 'Check the filter.' : 'Show all schools for this one.'; return; } if (g.s && x.by !== g.s[0]) { x.msg = 'Sort by another column.'; return; } if (g.s && (x.dir || 'up') !== g.s[1]) { x.msg = 'The column is right. Change the order.'; return; } }
  if (e.k === 'P') { const g = e.goal; if (!x.r || !x.v) { x.msg = 'Choose Rows and Values first.'; return; } if (x.r !== g.r) { x.msg = 'Look at Rows: which groups do you need?'; return; } if ((x.c || '') !== (g.c || '')) { x.msg = g.c ? `Put ${g.c} in Columns.` : 'Keep Columns empty for this report.'; return; } if ((x.f || 'Count') !== g.f) { x.msg = `Show the values as ${g.f}.`; return; } if (g.f !== 'Count' && x.v !== g.v) { x.msg = 'Look at Values: which number do you need?'; return; } }
  S.ex[id] = 1; save();
}

/* ---- screens ---- */
const real = d => (S.real[d] || 0) > 0;
function home() {
  const n = next(), c = Object.keys(S.done).length, t = n && DAYS[n - 1], today = Object.values(S.done).includes(day());
  return `${n ? `<section class="card"><div><h2>Day ${n}: ${esc(t.t)}</h2><p class="hint">${today ? 'Today’s task is done. You can go on or come back tomorrow.' : `About 15 minutes. ${nEx(n) ? `${nEx(n)} of 3 practice questions done.` : '1 lesson and 3 practice questions.'}`}</p></div><button type="button" class="crystal" data-go="day-${n}">${nEx(n) ? 'Continue' : 'Start'} day ${n}</button></section>` : `<section class="card"><span class="tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span><h2 style="text-align:center">All 28 days are done</h2><p style="text-align:center">Open any day below to practise again.</p></section>`}
  <section class="card"><div class="figs"><div><b>${c}</b><span>of 28 days</span></div><div><b>${streak()}</b><span>days in a row</span></div><div><b>${DAYS.filter((_, i) => real(i + 1)).length}</b><span>real tasks</span></div></div>
  ${WEEKS.map((w, k) => `<div class="week"><h3>Week ${k + 1}: ${w}<span>${[...Array(7).keys()].filter(j => S.done[k * 7 + j + 1]).length} of 7</span></h3><div class="tiles">${[...Array(7).keys()].map(j => { const d = k * 7 + j + 1; return `<button type="button" class="tile ${S.done[d] ? 'done' : nEx(d) ? 'part' : ''} ${d === n ? 'now' : ''}" data-go="day-${d}" aria-label="Day ${d}, ${esc(DAYS[d - 1].t)}${S.done[d] ? ', done' : ''}">${d}</button>`; }).join('')}</div></div>`).join('')}</section>
  <button type="button" class="crystal light" data-go="formulas">Formula book: Excel aur Google Sheets</button>
  <p class="saved" id="saved">${saved}</p>${c || Object.keys(S.ex).length ? '<button type="button" class="crystal light small" data-do="reset" style="justify-self:center">Start again</button>' : ''}`;
}
function lesson(d) {
  const t = DAYS[d - 1], all = nEx(d) === 3, fin = S.done[d];
  return `<div class="bar"><button type="button" class="crystal light small" data-go="home">All days</button><span class="hint">Day ${d} of 28</span></div>
  <section class="card"><h2>${esc(t.t)}</h2>
    <div class="step"><h3><i aria-hidden="true">1</i>Learn</h3><div class="learn"><p>${code(t.learn[0])}</p>${t.parts ? `<ul class="parts">${t.parts.map(p => `<li><code>${esc(p[0])}</code><span>${esc(p[1])}</span></li>`).join('')}</ul>` : ''}${t.path ? `<ol class="path">${t.path.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}${t.sheet ? `<p class="sheet-name">${esc(t.cap)}</p>${grid(t.sheet)}` : ''}${t.learn.slice(1).map(p => `<p>${code(p)}</p>`).join('')}</div></div></section>
  <section class="card"><div class="step"><h3><i aria-hidden="true">2</i>Practise</h3>${t.ex.map((_, i) => `<div class="ex" data-ex="${i}">${exBody(d, i)}</div>`).join('')}</div></section>
  <section class="card"><div class="step"><h3><i aria-hidden="true">3</i>Use it in your work</h3><label class="pick"><input type="checkbox" id="real" ${real(d) ? 'checked' : ''}><span><b>${esc(t.real)}</b><small>${t.pc ? 'Needs a computer. ' : ''}You can tick this later.</small></span></label></div>
  <div id="end">${end(d)}</div></section>`;
}
const end = d => S.done[d] ? `<div style="display:grid;gap:14px"><span class="tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg></span><h2 style="text-align:center">Day ${d} is done</h2>${d < 28 ? `<button type="button" class="crystal light" data-go="day-${d + 1}">Go to day ${d + 1}</button>` : ''}<button type="button" class="crystal light" data-go="home">See my progress</button></div>` : nEx(d) === 3 ? `<button type="button" class="crystal" data-do="finish" style="width:100%">Finish day ${d}</button>` : `<div class="sum"><span>To finish day ${d}</span><b>${3 - nEx(d)} more practice question${nEx(d) === 2 ? '' : 's'}</b></div>`;
let cat = '', tab = 'excel'; try { tab = localStorage.getItem('excel28-tab') === 'sheets' ? 'sheets' : 'excel'; } catch { /* no storage */ }
const src = () => tab === 'excel' ? XBOOK : BOOK;
const tabs = () => [['excel', 'Excel 2007'], ['sheets', 'Google Sheets']].map(([k, n]) => `<button type="button" role="tab" class="crystal${tab === k ? '' : ' light'}" aria-selected="${tab === k}" data-tab="${k}">${n}</button>`).join('');
const cats = () => `<option value="">Sabhi formulas</option>${src().map((g, i) => `<option value="${i}"${cat === String(i) ? ' selected' : ''}>${esc(g[0])}</option>`).join('')}`;
const intro = () => `${src().reduce((n, g) => n + g[1].filter(b => b[1]).length, 0)} formulas, aasaan Hindi mein. Copy dabaiye aur apni ${tab === 'excel' ? 'Excel file' : 'Google Sheet'} mein paste kijiye.`;
const last = () => tab === 'excel' ? '100 ki jagah apni last row ka number likhiye. ' : '';
const book = () => `<div class="bar"><button type="button" class="crystal light small" data-go="home">All days</button></div><section class="card"><h2>Formula book</h2><div class="two" role="tablist" aria-label="Formula book">${tabs()}</div><p class="hint" id="intro">${intro()}</p>
  <div class="field"><label for="find">Formula dhoondhiye</label><input id="find" type="search" autocomplete="off" placeholder="total, duplicate, date, naam"></div>
  <div class="field"><label for="cat">Kis kaam ke liye</label><select id="cat">${cats()}</select></div>
  <div class="step"><p class="sheet-name">In sab formulas mein columns aise hain</p>${grid([['A', 'B', 'C', 'D', 'E', 'F'], ['ID', 'Name', 'School', 'Leave', 'Date', 'Status']], { bare: 1 })}<p class="hint">Apni sheet ke hisaab se column ka letter badal lijiye. <span id="last">${last()}</span>Staff aur Sent doosri sheets ke naam hain.</p></div></section><div id="list">${list('')}</div>`;
const list = q => {
  const w = q.trim().toLowerCase().split(/\s+/).filter(Boolean), tag = b => tab === 'excel' ? b[5] ? 'Ctrl + Shift + Enter' : '' : ONLY.test(b[1]) ? 'Sirf Google Sheets' : '';
  const out = src().map((g, i) => [g[0], cat === '' || cat === String(i) ? g[1].map((b, k) => [b, `${i}-${k}`]).filter(([b]) => { const t = [g[0], ...b].join(' ').toLowerCase(); return w.every(x => t.includes(x)); }) : []]).filter(g => g[1].length);
  return out.map(([name, rows]) => `<section class="card book"><h2>${esc(name)}</h2>${rows.map(([b, id]) => `<article><h3>${esc(b[0])}${tag(b) ? `<span>${tag(b)}</span>` : ''}</h3><p>${esc(b[2])}</p>${b[1] ? `<div class="copy"><code>${esc(b[1])}</code><button type="button" class="crystal light small" data-copy="${id}" aria-label="Copy ${esc(b[0])}">Copy</button></div>` : ''}${b[3] ? `<p class="tip">Dhyan rakhiye: ${esc(b[3])}</p>` : ''}${b[4] ? `<button type="button" class="crystal light small" data-go="day-${b[4]}">Day ${b[4]} par practice</button>` : ''}</article>`).join('')}</section>`).join('') || '<section class="card"><p>Kuch nahi mila. Doosra word likh kar dekhiye, jaise total ya date.</p></section>';
};
function turn(k) {
  tab = k; cat = ''; try { localStorage.setItem('excel28-tab', k); } catch { /* no storage */ }
  document.querySelectorAll('[data-tab]').forEach(b => { const on = b.dataset.tab === k; b.classList.toggle('light', !on); b.setAttribute('aria-selected', on); });
  $('intro').textContent = intro(); $('last').textContent = last(); $('cat').innerHTML = cats(); $('list').innerHTML = list($('find').value);
}
async function copy(b) {
  const [i, k] = b.dataset.copy.split('-'), t = src()[i][1][k][1]; let ok = true;
  try { await navigator.clipboard.writeText(t); } catch { const c = b.parentElement.querySelector('code'), r = document.createRange(), s = getSelection(); r.selectNodeContents(c); s.removeAllRanges(); s.addRange(r); try { ok = document.execCommand('copy'); } catch { ok = false; } }
  b.textContent = ok ? 'Copied' : 'Select ho gaya'; setTimeout(() => { b.textContent = 'Copy'; }, 1800);
}
const at = () => { const h = location.hash.slice(1), m = /^day-(\d+)$/.exec(h); return m && +m[1] >= 1 && +m[1] <= 28 ? +m[1] : h === 'formulas' ? h : 'home'; };
function draw(top = true) { const a = at(); $('view').innerHTML = a === 'home' ? home() : a === 'formulas' ? book() : lesson(a); if (top) scrollTo(0, 0); }
const redo = (d, i) => { document.querySelector(`[data-ex="${i}"]`).innerHTML = exBody(d, i); if (!S.done[d]) $('end').innerHTML = end(d); };
const go = h => { if (location.hash.slice(1) === h) draw(); else location.hash = h; };

addEventListener('hashchange', () => draw());
$('view').addEventListener('mousedown', ev => { if (ev.target.closest('[data-ins]')) ev.preventDefault(); });   // keeps the phone keyboard open
$('view').addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return; const q = b.dataset, d = at();
  if (q.go) return go(q.go);
  if (q.copy) return copy(b);
  if (q.tab) return turn(q.tab);
  if (q.do === 'reset') return $('ask').showModal();
  if (q.do === 'finish') { S.done[d] = day(); save(); $('end').innerHTML = end(d); $('end').scrollIntoView({ block: 'nearest' }); return; }
  const box = b.closest('[data-ex]'); if (!box) return; const i = +box.dataset.ex, id = `${d}-${i}`, e = DAYS[d - 1].ex[i], x = D[id];
  if (q.ins !== undefined) { const f = box.querySelector('[data-fx]'), on = document.activeElement === f, p = on ? f.selectionStart : f.value.length, z = on ? f.selectionEnd : p; f.setRangeText(q.ins, p, z, 'end'); x.src = f.value; return; }
  if (!b.classList.contains('crystal')) CrystalKeys.tap();
  if (q.do === 'hint') x.hint = (x.hint || 0) + 1;
  if (q.do === 'check') solve(d, i);
  if (q.opt !== undefined) { if (q.opt === '0') { S.ex[id] = 1; save(); } else x['n' + q.opt] = 1; }
  if (q.step !== undefined) { if (+q.step === (x.at || 0)) { x.at = (x.at || 0) + 1; delete x.no; if (x.at === e.a.length) { S.ex[id] = 1; save(); } } else x.no = +q.step; }
  if (q.cell) { delete x.miss; const h = x.hits ??= []; if (e.bad[q.cell]) { if (!h.includes(q.cell)) h.push(q.cell); if (h.length === Object.keys(e.bad).length) { S.ex[id] = 1; save(); } } else x.miss = q.cell; }
  redo(d, i);
});
$('view').addEventListener('input', ev => { const t = ev.target; if (t.id === 'find') { $('list').innerHTML = list(t.value); return; } if (t.dataset.fx !== undefined) D[`${at()}-${t.closest('[data-ex]').dataset.ex}`].src = t.value; });
$('view').addEventListener('change', ev => { const t = ev.target, d = at(); if (t.id === 'cat') { cat = t.value; $('list').innerHTML = list($('find').value); return; } if (t.id === 'real') { S.real[d] = t.checked ? Date.now() : -Date.now(); save(); } if (t.dataset.f) { const i = +t.closest('[data-ex]').dataset.ex, x = D[`${d}-${i}`]; x[t.dataset.f] = t.value; delete x.msg; redo(d, i); document.querySelector(`[data-ex="${i}"] [data-f="${t.dataset.f}"]`)?.focus({ preventScroll: true }); } });
$('view').addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset.fx !== undefined) { ev.preventDefault(); const i = +ev.target.closest('[data-ex]').dataset.ex; solve(at(), i); redo(at(), i); } });
$('ask').addEventListener('click', ev => { const a = ev.target.closest('button')?.dataset.a; if (a === 'wipe') { S = blank(Date.now()); D = {}; save(); draw(); } if (a) $('ask').close(); });
const hot = window.claude?.hot; hot?.snapshot?.(() => D);
if (hot?.ready) hot.ready(d => { if (d && typeof d === 'object') D = { ...d }; draw(false); }); else draw(false);
}
