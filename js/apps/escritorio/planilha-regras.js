// Formatação que não está na célula: regras condicionais e estilos de tabela do Excel.
import { tom, mistura, partesData } from './planilha-formato.js';
import { evaluate, dependencias, Err } from './formulas.js';
import { dentro, usado } from './planilha-modelo.js';

// ------------------------------------------------------------------ formatação condicional
const PERIODOS = {
  today: (d, h) => d === h, yesterday: (d, h) => d === h - 1, tomorrow: (d, h) => d === h + 1, last7Days: (d, h) => d <= h && d > h - 7,
  thisWeek: (d, h) => semana(d) === semana(h), lastWeek: (d, h) => semana(d) === semana(h) - 1, nextWeek: (d, h) => semana(d) === semana(h) + 1,
  thisMonth: (d, h) => mes(d) === mes(h), lastMonth: (d, h) => mes(d) === mes(h) - 1, nextMonth: (d, h) => mes(d) === mes(h) + 1,
};
const semana = (d) => Math.floor((d - 1) / 7), mes = (d) => { const p = partesData(d); return p.a * 12 + p.m; };

/** Avaliador das regras da aba: de(r, c) → null ou { s: estilo, barra, icone, sem: esconder o valor }. ctx é o das fórmulas. */
export function criarRegras({ aba, valor, ctx }) {
  let memo = new Map(), numeradas = null;
  const lembra = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
  const origem = (R) => lembra(`o${R.n}`, () => [Math.min(...R.refs.map((a) => a[0])), Math.min(...R.refs.map((a) => a[1]))]);
  function formula(R, i, r, c) {
    const f = R.f[i]; if (f == null) return undefined;
    const d = dependencias(f), [r0, c0] = origem(R);
    return lembra(`${R.n}:${i}:${d.temLin || d.outras ? r : ''}:${d.temCol || d.outras ? c : ''}`, () => evaluate(f, { ...ctx(), r, c, dr: r - r0, dc: c - c0 }));
  }
  /** Números e contagens da faixa inteira da regra (para escalas, barras, ícones, 10 primeiros, média e repetidos). */
  const estat = (R) => lembra(`e${R.n}`, () => {
    const u = usado(aba()), ns = [], cont = new Map();
    for (const a of R.refs) for (let r = a[0]; r <= Math.min(a[2], u.r); r++) for (let c = a[1]; c <= Math.min(a[3], u.c); c++) { const v = valor(r, c); if (typeof v === 'number') ns.push(v); if (v !== '' && !(v instanceof Err)) { const k = String(v).toLowerCase(); cont.set(k, (cont.get(k) || 0) + 1); } }
    ns.sort((a, b) => a - b);
    const media = ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0;
    return { ns, cont, media, dp: ns.length > 1 ? Math.sqrt(ns.reduce((s, x) => s + (x - media) ** 2, 0) / ns.length) : 0 };
  });
  function limite(R, L, r, c) {
    const { ns } = estat(R), mn = ns[0] ?? 0, mx = ns[ns.length - 1] ?? 0, n = Number(L.v);
    if (L.t === 'min' || L.t === 'autoMin') return L.t === 'autoMin' ? Math.min(0, mn) : mn;
    if (L.t === 'max' || L.t === 'autoMax') return L.t === 'autoMax' ? Math.max(0, mx) : mx;
    if (L.t === 'percent') return mn + (mx - mn) * n / 100;
    if (L.t === 'percentile') { const p = (ns.length - 1) * n / 100, i = Math.floor(p); return ns[i] + (p - i) * ((ns[i + 1] ?? ns[i]) - ns[i]); }
    if (!isNaN(n)) return n;
    const v = lembra(`l${R.n}:${L.v}`, () => evaluate(`=${L.v}`, { ...ctx(), r, c }));
    return typeof v === 'number' ? v : 0;
  }
  function vale(R, r, c, v) {
    const txt = () => String(v instanceof Err ? '' : v).toLowerCase(), T = (R.txt || '').toLowerCase();
    switch (R.t) {
      case 'expression': { const x = formula(R, 0, r, c); return !(x instanceof Err) && (typeof x === 'string' ? false : !!x); }
      case 'cellIs': {
        if (v instanceof Err) return false;
        const a = formula(R, 0, r, c), b = formula(R, 1, r, c), cmp = (o, y) => evaluate(`=A1${o}B1`, { sheet: 0, get: (s, i, j) => (j ? y : v) }) === true;
        if (a instanceof Err) return false;
        switch (R.op) {
          case 'equal': return cmp('=', a); case 'notEqual': return cmp('<>', a); case 'greaterThan': return v !== '' && cmp('>', a); case 'lessThan': return v !== '' && cmp('<', a);
          case 'greaterThanOrEqual': return v !== '' && cmp('>=', a); case 'lessThanOrEqual': return v !== '' && cmp('<=', a);
          case 'between': return v !== '' && cmp('>=', a) && cmp('<=', b); case 'notBetween': return v !== '' && (cmp('<', a) || cmp('>', b));
          case 'containsText': return txt().includes(String(a).toLowerCase()); default: return false;
        }
      }
      case 'containsText': return T ? txt().includes(T) : !!formula(R, 0, r, c) && !(formula(R, 0, r, c) instanceof Err);
      case 'notContainsText': return !txt().includes(T);
      case 'beginsWith': return txt().startsWith(T);
      case 'endsWith': return txt().endsWith(T);
      case 'containsBlanks': return v === '' || (typeof v === 'string' && !v.trim());
      case 'notContainsBlanks': return !(v === '' || (typeof v === 'string' && !v.trim()));
      case 'containsErrors': return v instanceof Err;
      case 'notContainsErrors': return !(v instanceof Err);
      case 'duplicateValues': return v !== '' && estat(R).cont.get(txt()) > 1;
      case 'uniqueValues': return v !== '' && estat(R).cont.get(txt()) === 1;
      case 'top10': { const { ns } = estat(R), k = Math.max(1, R.pct ? Math.floor(ns.length * R.n10 / 100) : R.n10); return typeof v === 'number' && (R.inf ? v <= ns[Math.min(k, ns.length) - 1] : v >= ns[Math.max(0, ns.length - k)]); }
      case 'aboveAverage': { const { media, dp } = estat(R), m = media + (R.acima ? 1 : -1) * R.dp * dp; return typeof v === 'number' && ((R.acima ? v > m : v < m) || (R.igual && v === m)); }
      case 'timePeriod': return typeof v === 'number' && !!PERIODOS[R.per]?.(Math.floor(v), Math.floor(evaluate('=HOJE()', { sheet: 0 })));
      default: return false;
    }
  }
  function calcula(r, c, regras) {
    let out = null;
    const v = valor(r, c);
    for (const R of regras) {
      if (!R.refs.some((a) => dentro(a, r, c))) continue;
      out ||= { s: {} };
      if (R.cs) {
        if (typeof v !== 'number' || out.s.bg) continue;
        const L = R.cs.v.map((x) => limite(R, x, r, c)); let i = 0;
        while (i < L.length - 2 && v > L[i + 1]) i++;
        out.s.bg = mistura(R.cs.c[i], R.cs.c[i + 1], Math.max(0, Math.min(1, L[i + 1] === L[i] ? 1 : (v - L[i]) / (L[i + 1] - L[i]))));
      } else if (R.db) {
        if (typeof v !== 'number' || out.barra) continue;
        const a = limite(R, R.db.v[0], r, c), b = limite(R, R.db.v[1], r, c);
        const mn = (R.db.mn ?? 10) / 100, mx = (R.db.mx ?? 90) / 100; // sem outra indicação, o Excel vai de 10% a 90% da célula
        out.barra = { p: mn + (mx - mn) * (b === a ? 1 : Math.max(0, Math.min(1, (v - a) / (b - a)))), c: R.db.c, chapado: R.db.chapado };
        if (R.db.sem) out.sem = true;
      } else if (R.ic) {
        if (typeof v !== 'number' || out.icone) continue;
        let i = 0; R.ic.v.forEach((x, k) => { const l = limite(R, x, r, c); if (k && (x.gt ? v > l : v >= l)) i = k; });
        out.icone = [R.ic.n, R.ic.inv ? R.ic.v.length - 1 - i : i, R.ic.v.length];
        if (R.ic.sem) out.sem = true;
      } else if (vale(R, r, c, v)) {
        for (const [k, x] of Object.entries(R.s || {})) { if (k === 'br') out.s.br = { ...x, ...out.s.br }; else if (!(k in out.s)) out.s[k] = x; }
        if (R.stop) break;
      }
    }
    return out && (Object.keys(out.s).length || out.barra || out.icone) ? out : null;
  }
  return {
    limpar() { memo = new Map(); },
    de(r, c) {
      const regras = aba().cf; if (!regras) return null;
      if (regras !== numeradas) { numeradas = regras; memo = new Map(); regras.forEach((R, i) => { R.n = i; }); }
      return lembra(`c${r}:${c}`, () => calcula(r, c, regras));
    },
  };
}

// ícones das regras (desenho próprio): setas, semáforos, sinais, barras…
const VAG = ['#e0433a', '#f0a30a', '#3f9c46'];
export function iconeSVG([nome, i, n]) {
  const cor = nome.includes('Gray') ? '#7f7f7f' : VAG[n === 3 ? i : n === 2 ? i * 2 : Math.round((i / (n - 1)) * 2)], d = (x) => `<svg viewBox="0 0 16 16">${x}</svg>`;
  if (/Arrows|Triangles/.test(nome)) { if (/Triangles/.test(nome)) return d(i === 1 ? `<path d="M2 6.5h12v3H2z" fill="${cor}"/>` : `<path d="${i ? 'M8 3l6 10H2z' : 'M8 13L2 3h12z'}" fill="${cor}"/>`); const ang = 180 - (i / (n - 1)) * 180; return d(`<path d="M8 1.5l6 6.2h-3.6v6.8H5.6V7.7H2z" fill="${cor}" transform="rotate(${ang} 8 8)"/>`); }
  if (/Symbols|Signs/.test(nome)) return d(`<circle cx="8" cy="8" r="7" fill="${cor}"/><path d="${['M5.2 5.2l5.6 5.6M10.8 5.2l-5.6 5.6', 'M8 3.8v5M8 11v1.2', 'M4.6 8.4l2.4 2.4 4.4-5'][Math.min(2, i)]}" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>`);
  if (/Flags/.test(nome)) return d(`<path d="M4 2v12" stroke="#777" stroke-width="1.4"/><path d="M4.6 2.4l8.4 3-8.4 3.4z" fill="${cor}"/>`);
  if (/Rating|Boxes/.test(nome)) return d([0, 1, 2, 3].map((k) => `<rect x="${1 + k * 3.7}" y="${11 - k * 3}" width="2.9" height="${4 + k * 3}" fill="${k < i + (n === 5 ? 0 : 1) ? '#3a73b8' : '#c9c9c9'}"/>`).join(''));
  if (/Quarters/.test(nome)) return d(`<circle cx="8" cy="8" r="6.3" fill="#fff" stroke="#555"/>${i === 4 ? '<circle cx="8" cy="8" r="6.3" fill="#555"/>' : i ? `<path d="M8 8V1.7A6.3 6.3 0 ${i > 2 ? 1 : 0} 1 ${['', '14.3 8', '8 14.3', '1.7 8'][i]}z" fill="#555"/>` : ''}`);
  if (/Stars/.test(nome)) return d(`<path d="M8 1.6l2 4.3 4.7.6-3.5 3.2.9 4.7L8 12.1l-4.1 2.3.9-4.7L1.3 6.5 6 5.9z" fill="${i ? '#f0b429' : '#fff'}" stroke="#c98a00" stroke-width=".8" ${i === 1 ? 'fill-opacity=".5"' : ''}/>`);
  return d(`<circle cx="8" cy="8" r="6.3" fill="${cor}"/>`);
}

// ------------------------------------------------------------------ estilos de tabela prontos do Excel
function pronto(nome, cores) {
  const m = /^TableStyle(Light|Medium|Dark)(\d+)$/.exec(nome || ''); if (!m) return [];
  const [lt, dk] = cores, n = Number(m[2]) - 1, grupo = Math.floor(n / 7), k = n % 7, a = k ? cores[3 + k] : dk;
  const c80 = k ? tom(a, 0.8) : tom(lt, -0.15), c60 = k ? tom(a, 0.6) : tom(lt, -0.35), c40 = k ? tom(a, 0.4) : dk, f = (c, e = 'thin') => [e, c];
  const caixa = (c) => ({ l: f(c), r: f(c), t: f(c), b: f(c) }), grade = (c) => ({ ...caixa(c), h: f(c), v: f(c) });
  const E = (t, s) => ({ t, s, n: 1 }), listra = (s) => [E('firstRowStripe', s), E('firstColumnStripe', s)], pontas = (s) => [E('firstColumn', s), E('lastColumn', s)], N = { b: true }, cab = { b: true, c: lt, bg: a };
  if (m[1] === 'Light') {
    if (grupo === 0) return [E('wholeTable', { c: k ? tom(a, -0.25) : dk, br: { t: f(a), b: f(a) } }), ...listra({ bg: c80 }), ...pontas(N), E('headerRow', { b: true, br: { b: f(a) } }), E('totalRow', { b: true, br: { t: f(a) } })];
    if (grupo === 1) return [E('wholeTable', { br: caixa(a) }), E('firstColumnStripe', { br: { l: f(a), r: f(a) } }), E('firstRowStripe', { br: { t: f(a), b: f(a) } }), ...pontas(N), E('headerRow', cab), E('totalRow', { b: true, br: { t: f(a, 'double') } })];
    return [E('wholeTable', { br: grade(a) }), ...listra({ bg: c80 }), ...pontas(N), E('headerRow', { b: true, br: { b: f(a, 'medium') } }), E('totalRow', { b: true, br: { t: f(a, 'double') } })];
  }
  if (m[1] === 'Medium') {
    if (grupo === 0) return [E('wholeTable', { br: { ...caixa(c40), h: f(c40) } }), ...listra({ bg: c80 }), ...pontas(N), E('headerRow', cab), E('totalRow', { b: true, br: { t: f(c40, 'double') } })];
    if (grupo === 1) return [E('wholeTable', { c: dk, bg: c80, br: grade(lt) }), ...listra({ bg: c60 }), ...pontas(cab), E('headerRow', { ...cab, br: { b: f(lt, 'thick') } }), E('totalRow', { ...cab, br: { t: f(lt, 'thick') } })];
    if (grupo === 2) return [E('wholeTable', { br: { ...(k ? {} : grade(dk)), t: f(dk, 'medium'), b: f(dk, 'medium') } }), ...listra({ bg: tom(lt, -0.15) }), ...pontas(cab), E('headerRow', { ...cab, br: { b: f(dk, 'medium') } }), E('totalRow', { b: true, br: { t: f(dk, 'double') } })];
    return [E('wholeTable', { c: dk, bg: c80, br: grade(c40) }), ...listra({ bg: c60 }), ...pontas(N), E('headerRow', N), E('totalRow', { b: true, br: { t: f(a, 'medium') } })];
  }
  if (grupo === 0) { const x = k ? a : tom(dk, 0.45), y = k ? tom(a, -0.25) : tom(dk, 0.25); return [E('wholeTable', { c: lt, bg: x }), ...listra({ bg: y }), ...pontas({ b: true, bg: y }), E('headerRow', { b: true, c: lt, bg: dk, br: { b: f(lt, 'medium') } }), E('totalRow', { b: true, bg: k ? tom(a, -0.5) : tom(dk, 0.15), br: { t: f(lt, 'medium') } })]; }
  const p = k ? cores[2 + k * 2] : dk, q = k ? cores[3 + k * 2] : dk;
  return [E('wholeTable', { c: dk, bg: k ? tom(p, 0.8) : tom(lt, -0.15) }), ...listra({ bg: k ? tom(p, 0.6) : tom(lt, -0.35) }), ...pontas(N), E('headerRow', { c: lt, bg: q }), E('totalRow', { b: true, br: { t: f(dk, 'double') } })];
}
const ORDEM = ['wholeTable', 'firstColumnStripe', 'secondColumnStripe', 'firstRowStripe', 'secondRowStripe', 'lastColumn', 'firstColumn', 'headerRow', 'totalRow'];
/** Estilo que a tabela dá à célula (só o que a célula não define por conta própria aparece), ou null fora de tabelas. */
export function estiloTabela(b, s, r, c, memo) {
  const t = s.tabs?.find((x) => x.est && dentro(x.a, r, c)); if (!t) return null;
  const [R0, C0, R1, C1] = t.a, cab = t.cab && r === R0, tot = t.tot && r === R1, d0 = R0 + (t.cab ? 1 : 0), d1 = R1 - (t.tot ? 1 : 0);
  const chave = `${t.est}|${cab ? 'c' : tot ? 't' : (r - d0) % 24}|${(c - C0) % 24}|${r === R0}${r === R1}${r === d0}${r === d1}${c === C0}${c === C1}|${t.lin}${t.col}${t.pc}${t.uc}`;
  if (memo.has(chave)) return memo.get(chave);
  const L = new Map((b.estTab?.[t.est] || pronto(t.est, b.cores)).map((e) => [e.t, e])), out = { br: {} };
  const faixa = (nome1, nome2, i) => { const a = L.get(nome1)?.n || 1, z = L.get(nome2)?.n || 1, k = i % (a + z); return k < a ? [nome1, i - k, i - k + a - 1] : [nome2, i - k + a, i - k + a + z - 1]; };
  const areas = { wholeTable: t.a };
  if (!cab && !tot) {
    if (t.lin) { const [n, x, y] = faixa('firstRowStripe', 'secondRowStripe', r - d0); areas[n] = [d0 + x, C0, Math.min(d1, d0 + y), C1]; }
    if (t.col) { const [n, x, y] = faixa('firstColumnStripe', 'secondColumnStripe', c - C0); areas[n] = [d0, C0 + x, d1, C0 + y]; }
  }
  if (t.pc && c === C0) areas.firstColumn = [R0, C0, R1, C0];
  if (t.uc && c === C1) areas.lastColumn = [R0, C1, R1, C1];
  if (cab) areas.headerRow = [R0, C0, R0, C1];
  if (tot) areas.totalRow = [R1, C0, R1, C1];
  for (const n of ORDEM) {
    const a = areas[n], e = a && L.get(n)?.s; if (!e) continue;
    const { br, ...x } = e; Object.assign(out, x);
    const lado = (k, fora, dentro2) => { const y = fora ? br[k] : br[dentro2]; if (y) out.br[k] = y; };
    if (br) { lado('t', r === a[0], 'h'); lado('b', r === a[2], 'h'); lado('l', c === a[1], 'v'); lado('r', c === a[3], 'v'); }
  }
  memo.set(chave, out);
  return out;
}
