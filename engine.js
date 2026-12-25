/* A small Excel formula engine. Sheets are arrays of rows; the first row is the heading (row 1). */
const XL = (() => {
  class Bad extends Error {}                       // the formula is not written correctly
  const err = x => { throw { x }; };               // an Excel error value such as #N/A
  const RE = /\s*(?:("(?:[^"]|"")*")|(\d+(?:\.\d+)?%?)(?![A-Za-z])|((?:'[^']+'|[A-Za-z_]\w*)!)?(\$?[A-Z]{1,2}\$?\d+(?::\$?[A-Z]{1,2}\$?\d+)?|\$?[A-Z]{1,2}:\$?[A-Z]{1,2})(?![\w(])|([A-Za-z][\w.]*)|(<=|>=|<>|[-+*\/^&=<>(),]))/iy;
  const clean = s => s.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/\u00a0/g, ' ').trim();
  function parse(src) {
    src = clean(src);
    if (!src.startsWith('=')) throw new Bad('Start with the = sign.');
    if ((src.match(/"/g) || []).length % 2) throw new Bad('One " mark is missing. Text needs a " on both sides.');
    const t = []; RE.lastIndex = 1;
    while (RE.lastIndex < src.length) {
      const at = RE.lastIndex, m = RE.exec(src);
      if (!m) throw new Bad(`Look at this part: ${src.slice(at, at + 12)}`);
      if (m[1]) t.push({ k: 'v', v: m[1].slice(1, -1).replace(/""/g, '"') });
      else if (m[2]) t.push({ k: 'v', v: m[2].endsWith('%') ? parseFloat(m[2]) / 100 : +m[2] });
      else if (m[4]) t.push({ k: 'r', s: m[3]?.slice(0, -1).replace(/'/g, ''), a: m[4].toUpperCase() });
      else if (m[5]) t.push({ k: 'n', v: m[5].toUpperCase() });
      else t.push({ k: m[6] });
    }
    let i = 0; const is = (...k) => i < t.length && k.includes(t[i].k);
    const bin = (next, ...ops) => () => { let l = next(); while (is(...ops)) { const o = t[i++].k; l = { k: 'b', o, l, r: next() }; } return l; };
    const atom = () => {
      const x = t[i++];
      if (!x) throw new Bad('The formula is not finished yet.');
      if (x.k === '-' || x.k === '+') return { k: 'b', o: x.k, l: { k: 'v', v: 0 }, r: atom() };
      if (x.k === 'v' || x.k === 'r') return x;
      if (x.k === '(') { const e = expr(); if (!is(')')) throw new Bad('A closing bracket ) is missing.'); i++; return e; }
      if (x.k === 'n') {
        if (x.v === 'TRUE' || x.v === 'FALSE') return { k: 'v', v: x.v === 'TRUE' };
        if (!is('(')) return FN[x.v] ? (() => { throw new Bad(`Put a bracket ( after ${x.v}.`); })() : { k: 'name', v: x.v };
        i++; const a = [];
        if (is(')')) i++; else for (;;) {
          a.push(is(',', ')') ? { k: 'v', v: null } : expr());
          if (is(',')) { i++; continue; }
          if (is(')')) { i++; break; }
          throw new Bad(i < t.length ? 'A comma is missing between two parts.' : 'A closing bracket ) is missing.');
        }
        return { k: 'f', n: x.v, a };
      }
      throw new Bad(`The sign ${x.k} is not in the right place.`);
    };
    const pow = bin(atom, '^'), mul = bin(pow, '*', '/'), add = bin(mul, '+', '-'), cat = bin(add, '&'), expr = bin(cat, '=', '<>', '<', '>', '<=', '>=');
    const e = expr();
    if (i < t.length) throw new Bad(t[i].k === ')' ? 'There is one closing bracket ) too many.' : 'A comma or a sign is missing between two parts.');
    return e;
  }
  const mat = v => v && v.m ? v.m : [[v]], flat = v => mat(v).flat(), one = v => v && v.m ? v.m[0][0] : v;
  const num = v => { v = one(v); if (v == null) return 0; if (typeof v === 'string') { if (v.trim() === '' || isNaN(v)) err('#VALUE!'); return +v; } return +v; };
  const str = v => { v = one(v); return v == null ? '' : v === true ? 'TRUE' : v === false ? 'FALSE' : String(v); };
  const yes = v => { v = one(v); if (typeof v === 'string') { if (/^(true|false)$/i.test(v)) return /^true$/i.test(v); err('#VALUE!'); } return !!v; };
  const rank = v => typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2;
  function cmp(a, b) {
    a = one(a); b = one(b);
    if (a == null) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0;
    if (b == null) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    if (typeof a === 'string') { a = a.toLowerCase(); b = b.toLowerCase(); }
    return a < b ? -1 : a > b ? 1 : 0;
  }
  function crit(c) {
    c = one(c); let op = '=', v = c;
    if (typeof c === 'string') { const m = /^(<=|>=|<>|=|<|>)(.*)$/s.exec(c); if (m) { op = m[1]; v = m[2]; } }
    const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && !isNaN(v) ? +v : null;
    const re = typeof v === 'string' && n === null ? new RegExp('^' + v.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'is') : null;
    const eq = x => n !== null ? x !== null && x !== '' && typeof x !== 'boolean' && +x === n : v === '' || v == null ? x == null || x === '' : typeof x === 'string' && re.test(x);
    return x => op === '=' ? eq(x) : op === '<>' ? !eq(x) : n !== null && typeof x === 'number' && (op === '<' ? x < n : op === '>' ? x > n : op === '<=' ? x <= n : x >= n);
  }
  const need = (a, lo, hi, n) => { if (a.length < lo) throw new Bad(`${n} needs at least ${lo} part${lo > 1 ? 's' : ''}, with a comma between them.`); if (a.length > hi) throw new Bad(`${n} has too many parts.`); };
  const nums = a => a.flatMap(v => v && v.m ? flat(v).filter(x => typeof x === 'number') : [num(v)]);
  const ifs = (pairs) => { const len = flat(pairs[0]).length, ok = Array(len).fill(true); for (let i = 0; i < pairs.length; i += 2) { const r = flat(pairs[i]), c = crit(pairs[i + 1]); if (r.length !== len) err('#VALUE!'); r.forEach((x, k) => { ok[k] &&= c(x); }); } return ok; };
  const sumIf = (r, ok) => flat(r).reduce((s, x, k) => s + (ok[k] && typeof x === 'number' ? x : 0), 0);
  const avg = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : err('#DIV/0!');
  const FN = {
    SUM: [1, 99, a => nums(a).reduce((x, y) => x + y, 0)], AVERAGE: [1, 99, a => avg(nums(a))], MAX: [1, 99, a => Math.max(0, ...(nums(a).length ? [Math.max(...nums(a))] : []))], MIN: [1, 99, a => nums(a).length ? Math.min(...nums(a)) : 0],
    COUNT: [1, 99, a => a.flatMap(flat).filter(x => typeof x === 'number').length], COUNTA: [1, 99, a => a.flatMap(flat).filter(x => x != null).length], COUNTBLANK: [1, 1, a => flat(a[0]).filter(x => x == null || x === '').length],
    AND: [1, 99, a => a.every(yes)], OR: [1, 99, a => a.some(yes)], NOT: [1, 1, a => !yes(a[0])],
    COUNTIF: [2, 2, a => ifs(a).filter(Boolean).length], COUNTIFS: [2, 20, a => { if (a.length % 2) throw new Bad('COUNTIFS needs pairs: a column, then its condition.'); return ifs(a).filter(Boolean).length; }],
    SUMIF: [2, 3, a => sumIf(a[2] ?? a[0], ifs(a.slice(0, 2)))], SUMIFS: [3, 21, a => { if (a.length % 2 === 0) throw new Bad('SUMIFS: first the numbers to add, then pairs of column and condition.'); return sumIf(a[0], ifs(a.slice(1))); }],
    AVERAGEIFS: [3, 21, a => { const ok = ifs(a.slice(1)); return avg(flat(a[0]).filter((x, k) => ok[k] && typeof x === 'number')); }], AVERAGEIF: [2, 3, a => { const ok = ifs(a.slice(0, 2)); return avg(flat(a[2] ?? a[0]).filter((x, k) => ok[k] && typeof x === 'number')); }],
    TRIM: [1, 1, a => str(a[0]).trim().replace(/ +/g, ' ')], PROPER: [1, 1, a => str(a[0]).toLowerCase().replace(/(^|[^a-z])([a-z])/g, (_, p, c) => p + c.toUpperCase())], UPPER: [1, 1, a => str(a[0]).toUpperCase()], LOWER: [1, 1, a => str(a[0]).toLowerCase()], LEN: [1, 1, a => str(a[0]).length],
    LEFT: [1, 2, a => str(a[0]).slice(0, a.length > 1 ? num(a[1]) : 1)], RIGHT: [1, 2, a => { const n = a.length > 1 ? num(a[1]) : 1; return n ? str(a[0]).slice(-n) : ''; }], MID: [3, 3, a => str(a[0]).substr(num(a[1]) - 1, num(a[2]))],
    ROUND: [2, 2, a => { const p = 10 ** num(a[1]); return Math.round(num(a[0]) * p) / p; }], VALUE: [1, 1, a => num(a[0])], CONCAT: [1, 99, a => a.flatMap(flat).map(str).join('')], ISBLANK: [1, 1, a => one(a[0]) == null], ISNUMBER: [1, 1, a => typeof one(a[0]) === 'number'],
    MATCH: [2, 3, a => { if (a.length < 3 || num(a[2]) !== 0) throw new Bad('End MATCH with ,0) to get an exact match.'); const i = flat(a[1]).findIndex(x => x != null && cmp(x, a[0]) === 0); return i < 0 ? err('#N/A') : i + 1; }],
    INDEX: [2, 3, a => { const m = mat(a[0]), r = num(a[1]), c = a.length > 2 ? num(a[2]) : 1, v = m.length === 1 && a.length < 3 ? m[0][r - 1] : m[r - 1]?.[c - 1]; return v === undefined ? err('#REF!') : v; }],
    VLOOKUP: [3, 4, a => { if (a.length < 4 || yes(a[3])) throw new Bad('End VLOOKUP with ,FALSE) or it can bring a wrong row.'); const m = mat(a[1]), c = num(a[2]); if (c < 1) err('#VALUE!'); if (c > m[0].length) err('#REF!'); const r = m.find(r => r[0] != null && cmp(r[0], a[0]) === 0); return r ? r[c - 1] : err('#N/A'); }],
  };
  const LAZY = { IF: [2, 3], IFERROR: [2, 2], XLOOKUP: [3, 6] };
  const col = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
  function run(e, x) {
    const go = n => run(n, x);
    if (e.k === 'v') return e.v;
    if (e.k === 'name') err('#NAME?');
    if (e.k === 'r') {
      const key = e.s && Object.keys(x.sheets).find(k => k.toLowerCase() === e.s.toLowerCase());
      if (e.s && !key) err('#REF!');
      const sh = key ? x.sheets[key] : x.sheet;
      const p = e.a.split(':').map(q => { const m = /(\$?)([A-Z]+)(\$?)(\d*)/.exec(q); return { c: col(m[2]), r: m[4] === '' ? null : +m[4] - 1 + (m[3] ? 0 : x.dr) }; });
      if (p.length === 1) return sh[p[0].r]?.[p[0].c] ?? null;
      const [a, b] = p, r0 = a.r ?? 0, r1 = b.r ?? sh.length - 1, m = [];
      for (let r = Math.min(r0, r1); r <= Math.max(r0, r1); r++) { const w = []; for (let c = Math.min(a.c, b.c); c <= Math.max(a.c, b.c); c++) w.push(sh[r]?.[c] ?? null); m.push(w); }
      return { m };
    }
    if (e.k === 'b') {
      const l = go(e.l), r = go(e.r);
      switch (e.o) {
        case '+': return num(l) + num(r); case '-': return num(l) - num(r); case '*': return num(l) * num(r); case '^': return num(l) ** num(r);
        case '/': return num(r) === 0 ? err('#DIV/0!') : num(l) / num(r); case '&': return str(l) + str(r);
        case '=': return cmp(l, r) === 0; case '<>': return cmp(l, r) !== 0; case '<': return cmp(l, r) < 0; case '>': return cmp(l, r) > 0; case '<=': return cmp(l, r) <= 0; default: return cmp(l, r) >= 0;
      }
    }
    const lz = LAZY[e.n];
    if (lz) {
      need(e.a, ...lz, e.n);
      if (e.n === 'IF') return yes(go(e.a[0])) ? go(e.a[1]) : e.a[2] ? go(e.a[2]) : false;
      if (e.n === 'IFERROR') { try { return go(e.a[0]); } catch (q) { if (q.x) return go(e.a[1]); throw q; } }
      const w = go(e.a[0]), a = flat(go(e.a[1])), b = flat(go(e.a[2])); if (a.length !== b.length) err('#VALUE!');
      const i = a.findIndex(v => v != null && cmp(v, w) === 0); return i >= 0 ? b[i] : e.a[3] && e.a[3].v !== null ? go(e.a[3]) : err('#N/A');
    }
    const f = FN[e.n]; if (!f) err('#NAME?');
    need(e.a, f[0], f[1], e.n); return f[2](e.a.map(go));
  }
  /* value of a formula; an Excel error comes back as { x: '#N/A' } */
  const calc = (src, sheet, sheets = {}, dr = 0) => { const e = parse(src); try { const v = one(run(e, { sheet, sheets, dr })); return v ?? 0; } catch (q) { if (q.x) return q; throw q; } };
  const same = (a, b) => a?.x || b?.x ? a?.x === b?.x : typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-9 : a === b;
  const turn = (s, k) => s.map((r, i) => i ? r.map((_, c) => { const n = s.length - 1; return s[(i - 1 + (c + 1) * k) % n + 1][c]; }) : r);
  /* is this answer as good as the model answer, also when the data changes? */
  function check(src, ex) {
    const rows = ex.fill ? ex.sheet.length - 1 : 1, sheets = ex.sheets || {};
    let got; try { got = calc(src, ex.sheet, sheets); } catch (e) { if (e instanceof Bad) return { ok: false, msg: e.message }; throw e; }
    for (let k = 0; k < 3; k++) {
      const s = k ? turn(ex.sheet, k) : ex.sheet, o = Object.fromEntries(Object.entries(sheets).map(([n, v]) => [n, k ? turn(v, k) : v]));
      for (let r = 0; r < rows; r++) { let u; try { u = calc(src, s, o, r); } catch { u = { x: '?' }; } if (!same(u, calc(ex.ans, s, o, r))) {
        if (k === 0 && r === 0) return { ok: false, got, msg: got?.x ? ERR[got.x] : null };
        if (k === 0) return { ok: false, got, msg: `The first row is right, but row ${r + 2} is wrong after filling down. ${/[A-Z]\d+:\$?[A-Z]\$?\d+/i.test(clean(src).replace(/[A-Z]\$\d+/gi, '')) ? 'Lock the range with $ signs.' : 'Check the condition again.'}` };
        return { ok: false, got, msg: 'Right today, but it will be wrong when the data changes. Point to the cells and columns, do not type the answer.' };
      } }
    }
    const miss = (ex.must || []).find(f => !f.split('|').some(n => new RegExp(`\\b${n}\\s*\\(`, 'i').test(src)));
    if (miss) return { ok: false, got, msg: `The answer is right. Now get it with ${miss.split('|')[0]}, today's formula.` };
    return { ok: true, got };
  }
  const ERR = { '#N/A': '#N/A means the value was not found. Check what you are looking for and where.', '#NAME?': '#NAME? means Excel does not know a word. Check the spelling, and put text inside " ".', '#VALUE!': '#VALUE! means a wrong kind of value, or two ranges of different size.', '#REF!': '#REF! means that sheet or column does not exist. Check the name or the column number.', '#DIV/0!': '#DIV/0! means dividing by zero or by an empty cell.' };
  return { calc, check, clean, show: v => v?.x ?? (v === true ? 'TRUE' : v === false ? 'FALSE' : typeof v === 'number' ? String(Math.round(v * 100) / 100) : v == null ? '' : String(v)) };
})();
