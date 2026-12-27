// Motor de fórmulas das Planilhas: aceita nomes em português (SOMA, MÉDIA, PROCV…) e em inglês (SUM, AVERAGE,
// VLOOKUP…), separador ";" (com vírgula decimal) ou "," (com ponto decimal), referências A1, $A$1, A1:B9, A:C, 2:5,
// 'Aba'!A1, nomes definidos e colunas de tabela (Tabela[Coluna], Tabela[@Coluna]).
import { formatar, partesData } from './planilha-formato.js';

/** Erro de célula. "sup" marca o que o Cais não sabe calcular (aí vale o resultado que veio no arquivo). */
export class Err { constructor(code, sup = false) { this.code = code; this.sup = sup; } toString() { return this.code; } }
const E = { div: new Err('#DIV/0!'), val: new Err('#VALOR!'), ref: new Err('#REF!'), name: new Err('#NOME?', true), na: new Err('#N/D'), circ: new Err('#CIRC!'), num: new Err('#NÚM!'), nulo: new Err('#NULO!'), sint: new Err('#VALOR!', true) };
export const ERR = E;
const isErr = (v) => v instanceof Err;
const ERROS = { '#DIV/0!': E.div, '#VALOR!': E.val, '#VALUE!': E.val, '#REF!': E.ref, '#NOME?': new Err('#NOME?'), '#NAME?': new Err('#NOME?'), '#N/D': E.na, '#N/A': E.na, '#NÚM!': E.num, '#NUM!': E.num, '#NULO!': E.nulo, '#NULL!': E.nulo };
const ERRO_EN = { '#VALOR!': '#VALUE!', '#NOME?': '#NAME?', '#N/D': '#N/A', '#NÚM!': '#NUM!', '#NULO!': '#NULL!', '#CIRC!': '#REF!' };
/** Texto de erro do Excel (em português ou inglês) → Err, ou undefined. */
export const erroDe = (t) => ERROS[t];
export const erroEmIngles = (e) => ERRO_EN[e.code] || (ERROS[e.code] ? e.code : '#VALUE!');

// ------------------------------------------------------------------ endereços
export const colName = (c) => { let s = ''; c++; while (c > 0) { const m = (c - 1) % 26; s = String.fromCharCode(65 + m) + s; c = Math.floor((c - 1) / 26); } return s; };
export const colIndex = (s) => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; };
export const addr = (r, c) => `${colName(c)}${r + 1}`;
export const parseAddr = (a) => { const m = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(a); return m ? { r: Number(m[2]) - 1, c: colIndex(m[1]) } : null; };

// ------------------------------------------------------------------ datas (número de série como no Excel)
const EPOCH = Date.UTC(1899, 11, 30);
export const toSerial = (d) => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 86400000 + (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
export const fromSerial = (n) => { const ms = EPOCH + Math.round(n * 86400000); const d = new Date(ms); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()); };
const serial = (a, m, d) => Math.round((Date.UTC(a < 1900 ? a + 1900 : a, m - 1, d) - EPOCH) / 86400000);

// ------------------------------------------------------------------ entrada digitada → valor
const HORA = /^(\d{1,3}):([0-5]\d)(?::([0-5]\d))?$/;
/** Converte o que a pessoa digitou: número (1.234,56 / 1234.5), %, R$, data dd/mm/aaaa (com ou sem hora), hora, VERDADEIRO/FALSO, texto. */
export function parseInput(s) {
  if (typeof s !== 'string') return { v: s };
  const t = s.trim();
  if (t === '') return { v: '' };
  if (t.startsWith('=')) return { f: t };
  if (t.startsWith("'")) return { v: t.slice(1) };
  if (!/^[\dvftr.,+\-$]/i.test(t)) return { v: s };
  if (/^(verdadeiro|true)$/i.test(t)) return { v: true };
  if (/^(falso|false)$/i.test(t)) return { v: false };
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:,?\s+(\d{1,2}:\d{2}(?::\d{2})?))?$/.exec(t);
  if (m) {
    let y = Number(m[3]); if (y < 100) y += 2000;
    const d = new Date(y, Number(m[2]) - 1, Number(m[1])), hm = m[4] && HORA.exec(m[4]);
    if (d.getMonth() === Number(m[2]) - 1 && (!m[4] || (hm && Number(hm[1]) < 24))) return hm ? { v: toSerial(d) + (hm[1] * 3600 + hm[2] * 60 + Number(hm[3] || 0)) / 86400, fmt: 'datahora' } : { v: toSerial(d), fmt: 'data' };
  }
  if ((m = HORA.exec(t))) return { v: (m[1] * 3600 + m[2] * 60 + Number(m[3] || 0)) / 86400, fmt: 'hora' };
  let fmt = null, x = t;
  if (/^-?R\$\s?/i.test(x) || /^R\$\s?-/.test(x)) { fmt = 'moeda'; x = x.replace(/R\$\s?/i, ''); }
  let pct = false;
  if (x.endsWith('%')) { pct = true; fmt = 'pct'; x = x.slice(0, -1).trim(); }
  const n = parseNumber(x);
  if (n == null) return { v: s };
  return { v: pct ? n / 100 : n, fmt };
}
export function parseNumber(x) {
  x = x.replace(/\s/g, '');
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(x)) return Number(x.replace(/\./g, '').replace(',', '.'));
  if (/^-?\d+(,\d+)?$/.test(x)) return Number(x.replace(',', '.'));
  if (/^-?\d*\.\d+$/.test(x) || /^-?\d+\.?$/.test(x)) return Number(x);
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(x)) return Number(x.replace(/,/g, ''));
  if (/^-?\d+([.,]\d+)?e[+-]?\d+$/i.test(x)) return Number(x.replace(',', '.'));
  return null;
}

// ------------------------------------------------------------------ análise léxica
const ABA = String.raw`(?:'(?:[^']|'')+'|[A-Za-zÀ-ú_][\wÀ-ú.]*)!`;
const CEL = String.raw`\$?[A-Za-z]{1,3}\$?\d+`;
const RE_REF = new RegExp(String.raw`^(?:${ABA})?(?:${CEL}(?::${CEL})?|\$?[A-Za-z]{1,3}:\$?[A-Za-z]{1,3}|\$?\d+:\$?\d+)(?![\wÀ-ú(\[!])`);
const RE = {
  ws: /^\s+/, str: /^"((?:[^"]|"")*)"/, fn: /^([A-Za-zÀ-ú_][\wÀ-ú.]*)\s*\(/, name: /^[A-Za-zÀ-ú_\\][\wÀ-ú.\\]*/, op: /^(<=|>=|<>|[-+*/^&=<>%(),;:@])/,
  tab: /^(?:[A-Za-zÀ-ú_][\wÀ-ú.]*)?(?=\[)/, arr: /^\{[^}]*\}/, err: /^#(?:DIV\/0!|VALOR!|VALUE!|REF!|NOME\?|NAME\?|N\/D|N\/A|NÚM!|NUM!|NULO!|NULL!)/i,
  pt: /^\d+(?:,\d+)?(?:[eE][+-]?\d+)?|^,\d+/, en: /^\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|^\.\d+/,
};
/** Separador ";" fora de textos, nomes de aba, constantes de matriz e colunas de tabela? Então a vírgula é decimal (forma brasileira). */
const temPontoVirgula = (src) => src.replace(/"(?:[^"]|"")*"|'(?:[^']|'')*'|\{[^}]*\}|\[[^\]]*\]/g, '').includes(';');
// Funções de um argumento só: dentro delas, "1,5" só pode ser decimal.
const UNARIAS = new Set('INT ABS RAIZ SQRT EXP LN LOG10 SEN SIN COS TAN ASEN ASIN ACOS ATAN GRAUS DEGREES RADIANOS RADIANS SINAL SIGN NAO NOT PAR EVEN IMPAR ODD FATORIAL FACT HORA HOUR MINUTO MINUTE SEGUNDO SECOND ANO YEAR MES MONTH DIA DAY'.split(' '));
/** Fim de um trecho entre colchetes aninhados ("'" protege o caractere seguinte nos nomes de coluna). */
function fechaColchete(s, i) {
  for (let p = 0; i < s.length; i++) { if (s[i] === "'") i++; else if (s[i] === '[') p++; else if (s[i] === ']' && --p === 0) return i + 1; }
  throw E.sint;
}
/** mode: 'auto' (decide pelo ";"), 'pt' (";" separa, vírgula decimal) ou 'en' ("," separa, ponto decimal). */
function tokenize(src, mode = 'auto') {
  const semi = mode === 'pt' || (mode === 'auto' && temPontoVirgula(src));
  const out = [], stack = [], num = semi ? RE.pt : RE.en;
  let i = 0;
  while (i < src.length) {
    const s = src.slice(i), at = i;
    let m;
    const push = (t) => { t.i0 = at; t.i1 = i; out.push(t); };
    if ((m = RE.ws.exec(s))) { i += m[0].length; continue; }
    if ((m = RE.str.exec(s))) { i += m[0].length; push({ t: 'str', v: m[1].replace(/""/g, '"') }); continue; }
    if ((m = RE.fn.exec(s))) { i += m[0].length; stack.push(m[1]); push({ t: 'fn', v: m[1] }); continue; }
    if ((m = RE_REF.exec(s))) { i += m[0].length; push({ t: 'ref', v: m[0] }); continue; }
    if ((m = num.exec(s))) { i += m[0].length; push({ t: 'num', v: Number(m[0].replace(',', '.')), raw: m[0] }); continue; }
    if ((m = RE.tab.exec(s))) { i += fechaColchete(s, m[0].length); push({ t: 'tab', v: src.slice(at, i) }); continue; }
    if ((m = RE.name.exec(s))) { i += m[0].length; push({ t: 'name', v: m[0] }); continue; }
    if ((m = RE.arr.exec(s))) { i += m[0].length; push({ t: 'arr', v: m[0] }); continue; }
    if ((m = RE.err.exec(s))) { i += m[0].length; push({ t: 'err', v: m[0] }); continue; }
    if ((m = RE.op.exec(s))) {
      let v = m[1];
      // "=A1*1,5" sem ";": vírgula entre dígitos de um número escrito é decimal (como no Excel em português).
      const prev = out[out.length - 1];
      if (v === ',' && !semi && mode === 'auto' && stack.every((x) => x === '(' || UNARIAS.has(norm(x))) && prev?.t === 'num' && /^\d+$/.test(prev.raw) && /^,\d/.test(s)) {
        const d = /^,(\d+)/.exec(s)[1];
        prev.raw += `,${d}`; prev.v = Number(prev.raw.replace(',', '.')); i += 1 + d.length; prev.i1 = i; continue;
      }
      if (v === '(') stack.push('('); else if (v === ')') stack.pop();
      if (v === ';' || (v === ',' && !semi)) v = 'sep';
      i += m[0].length; push({ t: 'op', v }); continue;
    }
    throw E.name;
  }
  return out;
}

// ------------------------------------------------------------------ análise sintática → árvore
const semPrefixo = (n) => n.replace(/^(_xlfn\.|_xlws\.|_xludf\.|_xll\.)+/i, '');
function parse(tokens) {
  let p = 0;
  const peek = () => tokens[p], next = () => tokens[p++];
  const isOp = (v) => peek()?.t === 'op' && peek().v === v;
  const bin = (sub, ops) => () => { let l = sub(); while (peek()?.t === 'op' && ops.includes(peek().v)) { const o = next().v; l = { k: 'bin', o, l, r: sub() }; } return l; };
  const primary = () => {
    const t = next();
    if (!t) throw E.sint;
    if (t.t === 'num') return { k: 'v', v: t.v };
    if (t.t === 'str') return { k: 'v', v: t.v };
    if (t.t === 'ref') return { k: 'ref', v: t.v };
    if (t.t === 'tab') return { k: 'tab', v: t.v };
    if (t.t === 'arr') return { k: 'v', v: matriz(t.v) };
    if (t.t === 'err') return { k: 'err', e: ERROS[t.v.toUpperCase()] };
    if (t.t === 'name') {
      const u = norm(t.v);
      if (u === 'VERDADEIRO' || u === 'TRUE') return { k: 'v', v: true };
      if (u === 'FALSO' || u === 'FALSE') return { k: 'v', v: false };
      return { k: 'nome', v: t.v };
    }
    if (t.t === 'fn') {
      const args = [];
      if (!isOp(')')) { for (;;) { if (isOp('sep') || isOp(')')) args.push({ k: 'v', v: null }); else args.push(cmp()); if (isOp('sep')) { next(); continue; } break; } }
      if (!isOp(')')) throw E.sint; next();
      return { k: 'fn', n: norm(semPrefixo(t.v)), args };
    }
    if (t.t === 'op' && t.v === '(') { const e = cmp(); if (!isOp(')')) throw E.sint; next(); return e; }
    if (t.t === 'op' && t.v === '@') return { k: 'um', e: postfix() };
    if (t.t === 'op' && (t.v === '-' || t.v === '+')) return { k: 'neg', s: t.v === '-', e: postfix() };
    throw E.sint;
  };
  const postfix = () => { let e = primary(); while (isOp('%')) { next(); e = { k: 'pct', e }; } return e; };
  const power = bin(postfix, ['^']);
  const mul = bin(power, ['*', '/']);
  const add = bin(mul, ['+', '-']);
  const cat = bin(add, ['&']);
  const cmp = bin(cat, ['=', '<>', '<', '>', '<=', '>=']);
  const tree = cmp();
  if (p < tokens.length) throw E.sint;
  return tree;
}
export const norm = (s) => s.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Constante de matriz, sempre na forma do arquivo: "," entre colunas, ";" entre linhas, ponto decimal. */
function matriz(txt) {
  const item = (x) => { x = x.trim(); if (x[0] === '"') return x.slice(1, -1).replace(/""/g, '"'); if (/^(true|verdadeiro)$/i.test(x)) return true; if (/^(false|falso)$/i.test(x)) return false; return ERROS[x.toUpperCase()] || Number(x); };
  const linhas = [['']]; let q = false;
  for (const ch of txt.slice(1, -1)) { const l = linhas[linhas.length - 1]; if (ch === '"') q = !q; if (!q && (ch === ',' || ch === '\\')) l.push(''); else if (!q && ch === ';') linhas.push(['']); else l[l.length - 1] += ch; }
  return { range: true, vals: linhas.map((l) => l.map(item)) };
}

const cache = new Map();
function compile(f) {
  let c = cache.get(f);
  if (!c) { try { c = parse(tokenize(f.replace(/^=/, ''))); } catch (e) { c = { k: 'err', e: isErr(e) ? e : E.sint }; } if (cache.size > 20000) cache.clear(); cache.set(f, c); }
  return c;
}
const VOLATEIS = new Set('HOJE TODAY AGORA NOW ALEATORIO RAND ALEATORIOENTRE RANDBETWEEN INDIRETO INDIRECT DESLOC OFFSET SUBTOTAL'.split(' '));
/** O que a fórmula usa: { volatil, refs: [texto das referências], temCol, temLin (tem referência relativa de coluna/linha) }. */
export function dependencias(f) {
  const a = compile(f);
  if (a.dep) return a.dep;
  const d = { volatil: false, refs: [], temCol: false, temLin: false, outras: false };
  const anda = (n) => {
    if (n.k === 'ref') { d.refs.push(n.v); for (const p of n.v.slice(n.v.lastIndexOf('!') + 1).split(':')) { if (/^[A-Za-z]/.test(p)) d.temCol = true; if (/(^|[A-Za-z])\d+$/.test(p)) d.temLin = true; } } else if (n.k === 'fn') { if (VOLATEIS.has(n.n)) d.volatil = true; if (/^(LIN|ROW|COL|COLUMN)$/.test(n.n)) d.temCol = d.temLin = true; n.args.forEach(anda); } else if (n.k === 'bin') { anda(n.l); anda(n.r); } else if (n.e && n.k !== 'err') anda(n.e); else if (n.k === 'tab' || n.k === 'nome') d.outras = true;
  };
  anda(a);
  a.dep = d;
  return d;
}

// ------------------------------------------------------------------ avaliação
/**
 * ctx: { sheet (índice), get(sheetIdx, r, c) → valor calculado (null ou '' na célula vazia), sheetIndex(nome) → índice | -1 } e, se houver: r e c (célula da fórmula),
 * faixa(aba, r0, c0, r1, c1), limites(aba) → última linha/coluna usada, tabela(nome), nome(n) → fórmula do nome definido, oculta(aba, r, manual),
 * bruto(aba, r, c), arr (avaliar como matriz), dr/dc (deslocar referências relativas, na formatação condicional).
 */
export function evaluate(formula, ctx) {
  try {
    const v = um(ev(compile(formula), ctx), ctx);
    return v === null ? 0 : v ?? ''; // célula vazia (null) vale 0, como no Excel
  } catch (e) { if (estouro(e)) throw e; return isErr(e) ? e : E.val; }
}
/** Todos os valores de uma fórmula que devolve uma faixa (lista de validação, gráficos), linha a linha. */
export function avaliarFaixa(formula, ctx) {
  try { const v = ev(compile(formula), { ...ctx, arr: true }); return v?.range ? v.vals.map((l) => l.map((x) => x ?? '')) : [[v ?? '']]; } catch (e) { if (estouro(e)) throw e; return [[isErr(e) ? e : E.val]]; }
}
/** Fórmulas encadeadas demais para a pilha do navegador (quem chama calcula por partes e tenta de novo). */
export const estouro = (e) => /call stack|recursion/i.test(e?.message);
/** Um valor só, de uma faixa: o da mesma linha (ou coluna) da fórmula, como a interseção implícita do Excel; senão, o primeiro. */
function um(v, ctx) {
  if (!v?.range) return v;
  const { vals, r0, c0 } = v;
  if (ctx?.r != null && r0 != null) {
    if (vals.length > 1 && vals[0].length === 1 && vals[ctx.r - r0]) return vals[ctx.r - r0][0];
    if (vals.length === 1 && vals[0].length > 1 && vals[0][ctx.c - c0] !== undefined) return vals[0][ctx.c - c0];
  }
  return vals[0]?.[0];
}
function partesRef(txt) {
  const bang = txt.lastIndexOf('!');
  const aba = bang > 0 ? txt.slice(0, bang).replace(/^'|'$/g, '').replace(/''/g, "'") : null;
  const [p1, p2] = txt.slice(bang + 1).split(':');
  const ponta = (p) => { const m = /^(\$?)([A-Za-z]*)(\$?)(\d*)$/.exec(p); return m && { c: m[2] ? colIndex(m[2]) : null, r: m[4] ? Number(m[4]) - 1 : null, fc: !!m[1], fr: !!(m[3] || (!m[2] && m[1])) }; };
  return { aba, A: ponta(p1), B: p2 ? ponta(p2) : null };
}
function refInfo(n, ctx) {
  const P = n.p ||= partesRef(n.v);
  if (!P.A) throw E.ref;
  let sheet = ctx.sheet;
  if (P.aba != null) { sheet = ctx.sheetIndex(P.aba); if (sheet < 0) throw P.aba.includes('[') ? E.name : E.ref; }
  const dr = ctx.dr || 0, dc = ctx.dc || 0, B = P.B || P.A;
  const pos = (p) => ({ r: p.r == null ? null : p.r + (p.fr ? 0 : dr), c: p.c == null ? null : p.c + (p.fc ? 0 : dc) });
  const a = pos(P.A), b = pos(B);
  if (a.r < 0 || a.c < 0 || b.r < 0 || b.c < 0) throw E.ref;
  let L = null;
  if (a.r == null || a.c == null) { L = ctx.limites?.(sheet) || { r: 999, c: 99 }; }
  return { sheet, r0: a.r == null ? 0 : Math.min(a.r, b.r), c0: a.c == null ? 0 : Math.min(a.c, b.c), r1: a.r == null ? L.r : Math.max(a.r, b.r), c1: a.c == null ? L.c : Math.max(a.c, b.c), single: !P.B };
}
/** Área { sheet, r0, c0, r1, c1 } de uma referência escrita, ou null. */
export const areaDe = (txt, ctx) => { try { return refInfo({ v: txt }, ctx); } catch { return null; } };
function faixa(ctx, R) {
  if (ctx.faixa) return ctx.faixa(R.sheet, R.r0, R.c0, R.r1, R.c1);
  const vals = [];
  for (let r = R.r0; r <= R.r1; r++) { const row = []; for (let c = R.c0; c <= R.c1; c++) row.push(ctx.get(R.sheet, r, c)); vals.push(row); }
  return { range: true, vals, r0: R.r0, c0: R.c0 };
}
/** Tabela[Coluna], Tabela[@Coluna], Tabela[[#This Row],[A]:[B]], Tabela[#All]… → faixa. */
function refTabela(txt, ctx) {
  const k = txt.indexOf('['), t = ctx.tabela?.(k < 0 ? txt : txt.slice(0, k), ctx.sheet, ctx.r, ctx.c);
  if (!t) throw E.name;
  const itens = [], cols = [];
  if (k >= 0) {
    let dentro = txt.slice(k + 1, -1).trim();
    if (dentro[0] === '@') { itens.push('#THIS ROW'); dentro = dentro.slice(1); }
    const partes = dentro[0] === '[' ? dentro.match(/\[(?:'.|[^\]'])*\]/g).map((x) => x.slice(1, -1)) : dentro ? [dentro] : [];
    for (const x of partes) { const limpo = x.replace(/'(.)/g, '$1').trim(); if (x[0] === '#') itens.push(norm(limpo)); else cols.push(t.cols.findIndex((n) => n.toLowerCase() === limpo.toLowerCase().replace(/^@/, ''))); }
    if (cols.includes(-1)) throw E.ref;
  }
  const tem = (...n) => itens.some((x) => n.includes(x));
  const d0 = t.r0 + (t.cab ? 1 : 0), d1 = t.r1 - (t.tot ? 1 : 0);
  let r0 = d0, r1 = d1;
  if (tem('#ALL', '#TUDO')) { r0 = t.r0; r1 = t.r1; } else if (tem('#THIS ROW', '#ESTA LINHA')) { if (ctx.r == null || ctx.r < d0 || ctx.r > d1) throw E.val; r0 = r1 = ctx.r; } else {
    const cab = tem('#HEADERS', '#CABECALHOS'), tot = tem('#TOTALS', '#TOTAIS'), dados = tem('#DATA', '#DADOS');
    if (cab) { r0 = t.r0; r1 = dados ? d1 : t.r0; } else if (tot) { r0 = dados ? d0 : t.r1; r1 = t.r1; }
  }
  const R = { sheet: t.sheet, r0, r1, c0: t.c0 + (cols.length ? Math.min(...cols) : 0), c1: cols.length ? t.c0 + Math.max(...cols) : t.c1 };
  return R.r0 === R.r1 && R.c0 === R.c1 ? ctx.get(R.sheet, R.r0, R.c0) : faixa(ctx, R);
}
/** Aplica fn célula a célula, repetindo linhas e colunas únicas, como nas fórmulas de matriz. */
function espalhar(args, fn) {
  const R = Math.max(...args.map((a) => (a?.range ? a.vals.length : 1))), C = Math.max(...args.map((a) => (a?.range ? a.vals[0].length : 1)));
  const pega = (a, i, j) => { if (!a?.range) return a; const x = a.vals[a.vals.length === 1 ? 0 : i], y = x?.[x.length === 1 ? 0 : j]; return y === undefined ? E.na : y; };
  return { range: true, vals: Array.from({ length: R }, (_, i) => Array.from({ length: C }, (__, j) => { try { const x = args.map((a) => pega(a, i, j)); return fn(...x); } catch (e) { if (isErr(e)) return e; throw e; } })) };
}
const opera = (o, l, r) => {
  if (isErr(l)) throw l; if (isErr(r)) throw r;
  switch (o) {
    case '+': return num(l) + num(r);
    case '-': return num(l) - num(r);
    case '*': return num(l) * num(r);
    case '/': { const d = num(r); if (d === 0) throw E.div; return num(l) / d; }
    case '^': return num(l) ** num(r);
    case '&': return str(l) + str(r);
    default: return compare(l, r, o);
  }
};
function ev(n, ctx) {
  switch (n.k) {
    case 'err': throw n.e;
    case 'v': return n.v;
    case 'ref': { const R = refInfo(n, ctx); return R.single ? ctx.get(R.sheet, R.r0, R.c0) : faixa(ctx, R); }
    case 'tab': return refTabela(n.v, ctx);
    case 'nome': { const f = ctx.nome?.(n.v); if (f != null) return ev(compile(f), { ...ctx, dr: 0, dc: 0 }); return refTabela(n.v, ctx); }
    case 'um': return um(ev(n.e, ctx), ctx);
    case 'neg': { let v = ev(n.e, ctx); if (!n.s) return v; if (v?.range) { if (ctx.arr) return espalhar([v], (x) => -num(x)); v = um(v, ctx); } return -num(v); }
    case 'pct': { const v = ev(n.e, ctx); return v?.range && ctx.arr ? espalhar([v], (x) => num(x) / 100) : num(um(v, ctx)) / 100; }
    case 'bin': {
      const l = ev(n.l, ctx), r = ev(n.r, ctx);
      if (ctx.arr && (l?.range || r?.range)) return espalhar([l, r], (a, b) => opera(n.o, a, b));
      return opera(n.o, um(l, ctx), um(r, ctx));
    }
    case 'fn': {
      const f = FN[n.n];
      if (!f) throw E.name;
      if (f.lazy) return f(n.args, ctx);
      if (f.pega) { const a = n.args.map((x) => { try { return um(ev(x, ctx), ctx); } catch (e) { if (isErr(e)) return e; throw e; } }); return f(...a); }
      if (f.agr) return f(...n.args.map((a) => { const v = ev(a, ctx); return (a.k === 'ref' || a.k === 'tab') && !v?.range ? { range: true, vals: [[v]] } : v; }));
      const a = n.args.map((x) => ev(x, ctx));
      if (f.fx) return f(...a);
      if (ctx.arr && a.some((x) => x?.range)) return espalhar(a, f);
      return f(...a.map((x) => um(x, ctx)));
    }
  }
  throw E.val;
}
const ORDEM = new Intl.Collator('pt-BR'), TIPO = { number: 0, string: 1, boolean: 2 };
function compare(l, r, o) {
  if (isErr(l)) throw l; if (isErr(r)) throw r;
  const vz = (a, b) => (a === '' || a == null ? (typeof b === 'number' ? 0 : typeof b === 'boolean' ? false : '') : typeof a === 'string' ? a.toLowerCase() : a);
  const a = vz(l, r), b = vz(r, l), ta = typeof a, tb = typeof b;
  const c = a === b ? 0 : ta === tb ? (ta === 'string' ? ORDEM.compare(a, b) || (a < b ? -1 : 1) : a < b ? -1 : 1) : TIPO[ta] - TIPO[tb];
  return { '=': c === 0, '<>': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[o];
}
const num = (v) => {
  if (isErr(v)) throw v;
  if (v?.range) v = v.vals[0][0];
  if (typeof v === 'number') return v;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v == null || v === '') return 0;
  const p = parseInput(String(v));
  if (typeof p.v === 'number') return p.v;
  throw E.val;
};
const str = (v) => { if (isErr(v)) throw v; if (v?.range) v = v.vals[0][0]; if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO'; if (typeof v === 'number') return fmtGeneral(v); return v == null ? '' : String(v); };
const bool = (v) => { if (isErr(v)) throw v; if (typeof v === 'string') { if (/^(verdadeiro|true)$/i.test(v)) return true; if (/^(falso|false)$/i.test(v)) return false; throw E.val; } return !!num(v); };
const flat = (args) => args.flatMap((a) => (a?.range ? a.vals.flat() : [a]));
const nums = (args) => args.flatMap((a) => (a?.range ? a.vals.flat().filter((x) => { if (isErr(x)) throw x; return typeof x === 'number'; }) : [num(a)]));
export const fmtGeneral = (n) => { if (!isFinite(n)) return '#NÚM!'; const r = Math.round(n * 1e10) / 1e10; return Math.abs(r) >= 1e15 || (Math.abs(r) < 1e-9 && r !== 0) ? r.toExponential(4).replace('.', ',') : String(r).replace('.', ','); };

const curinga = (t) => new RegExp(`^${t.replace(/~([*?~])|([*?])|[.+^${}()|[\]\\]/g, (m, esc, cur) => (esc ? `\\${esc}` : cur === '*' ? '.*' : cur === '?' ? '.' : `\\${m}`))}$`, 'is');
function matcher(crit) {
  if (crit?.range) crit = crit.vals[0][0];
  if (typeof crit === 'number' || typeof crit === 'boolean') return (v) => v === crit || (typeof v === 'string' && v !== '' && parseInput(v).v === crit);
  const s = str(crit);
  const m = /^(<=|>=|<>|=|<|>)?(.*)$/s.exec(s);
  const op = m[1] || '=', rest = m[2];
  const rn = parseInput(rest).v;
  if (typeof rn === 'number' && rest !== '') {
    if (op === '=') return (v) => v === rn || (typeof v === 'string' && v !== '' && parseInput(v).v === rn);
    if (op === '<>') return (v) => v !== rn && !(typeof v === 'string' && v !== '' && parseInput(v).v === rn);
    return (v) => typeof v === 'number' && compare(v, rn, op);
  }
  if (op === '=' || op === '<>') {
    const re = curinga(rest), txt = (v) => (isErr(v) ? v.code : str(v ?? ''));
    return op === '=' ? (v) => re.test(txt(v)) : (v) => !re.test(txt(v));
  }
  return (v) => typeof v === 'string' && v !== '' && compare(v, rest, op);
}
const grid = (a) => (a?.range ? a.vals : [[a]]);
const media = (v) => { if (!v.length) throw E.div; return v.reduce((s, x) => s + x, 0) / v.length; };
const varia = (v, n) => { if (n < 1) throw E.div; const m = media(v); return v.reduce((s, x) => s + (x - m) ** 2, 0) / n; };

const round = (x, d, mode) => { const f = 10 ** d; const y = x * f; return (mode === 'up' ? Math.sign(y) * Math.ceil(Math.abs(y) - 1e-9) : mode === 'down' ? Math.trunc(y + Math.sign(y) * 1e-9) : Math.round(Math.abs(y) + 1e-9) * Math.sign(y)) / f; };
const lookupKey = (v) => { if (isErr(v)) throw v; if (v?.range) v = v.vals[0][0]; return typeof v === 'string' ? v.toLowerCase() : v ?? 0; };
const chave = (x) => (typeof x === 'string' ? x.toLowerCase() : x);
/** Posição exata (aceita * e ? em texto) numa lista, ou -1. */
const acha = (lista, k) => { const key = lookupKey(k); if (typeof key === 'string' && /[*?~]/.test(key)) { const re = curinga(key); return lista.findIndex((x) => typeof x === 'string' && re.test(x)); } return lista.findIndex((x) => chave(x) === key); };
/** Última posição com valor ≤ k numa lista em ordem crescente, ou -1. */
const ateK = (lista, k) => { let b = -1; for (let i = 0; i < lista.length; i++) { const x = lista[i]; if (x === '' || x == null || isErr(x) || typeof x !== typeof k) continue; if (compare(x, k, '<=')) b = i; else break; } return b; };

const FN = {}, PT_EN = {}, EN_PT = {};
const def = (names, f, marca) => { const l = names.split(' '); if (marca) f[marca] = true; l.forEach((n) => { FN[norm(n)] = f; }); if (l.length === 2) { PT_EN[norm(l[0])] ??= l[1]; EN_PT[l[1]] ??= l[0]; } };
const agr = (n, f) => def(n, f, 'agr'), fx = (n, f) => def(n, f, 'fx'), lazy = (n, f) => def(n, f, 'lazy'), pega = (n, f) => def(n, f, 'pega');
agr('SOMA SUM', (...a) => nums(a).reduce((s, x) => s + x, 0));
agr('MÉDIA AVERAGE', (...a) => media(nums(a)));
agr('MÍNIMO MIN MÍN', (...a) => nums(a).reduce((m, x) => (m == null || x < m ? x : m), null) ?? 0);
agr('MÁXIMO MAX MÁX', (...a) => nums(a).reduce((m, x) => (m == null || x > m ? x : m), null) ?? 0);
agr('MED MEDIAN MEDIANA', (...a) => { const v = nums(a).sort((x, y) => x - y); if (!v.length) throw E.num; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; });
agr('CONT.NÚM COUNT', (...a) => flat(a).filter((x) => typeof x === 'number').length);
agr('CONT.VALORES COUNTA', (...a) => flat(a).filter((x) => x !== '' && x != null).length);
agr('CONTAR.VAZIO COUNTBLANK', (...a) => flat(a).filter((x) => x === '' || x == null).length);
agr('PRODUTO PRODUCT', (...a) => nums(a).reduce((s, x) => s * x, 1));
agr('DESVPAD STDEV DESVPAD.A STDEV.S', (...a) => { const v = nums(a); return Math.sqrt(varia(v, v.length - 1)); });
agr('DESVPADP STDEVP DESVPAD.P STDEV.P', (...a) => { const v = nums(a); return Math.sqrt(varia(v, v.length)); });
agr('VAR VAR.A VAR.S', (...a) => { const v = nums(a); return varia(v, v.length - 1); });
agr('VARP VAR.P', (...a) => { const v = nums(a); return varia(v, v.length); });
agr('SOMAQUAD SUMSQ', (...a) => nums(a).reduce((s, x) => s + x * x, 0));
agr('MODO MODE MODO.ÚNICO MODE.SNGL', (...a) => { const m = new Map(); let b = null; for (const x of nums(a)) { const n = (m.get(x) || 0) + 1; m.set(x, n); if (n > 1 && (!b || n > b[1])) b = [x, n]; } if (!b) throw E.na; return b[0]; });
fx('MAIOR LARGE', (r, k) => { const v = nums([r]).sort((x, y) => y - x); const i = num(k) - 1; if (i < 0 || i >= v.length) throw E.num; return v[i]; });
fx('MENOR SMALL', (r, k) => { const v = nums([r]).sort((x, y) => x - y); const i = num(k) - 1; if (i < 0 || i >= v.length) throw E.num; return v[i]; });
fx('PERCENTIL PERCENTILE PERCENTIL.INC PERCENTILE.INC', (r, k) => { const v = nums([r]).sort((x, y) => x - y); if (!v.length) throw E.num; const p = num(k) * (v.length - 1), i = Math.floor(p); return v[i] + (p - i) * ((v[i + 1] ?? v[i]) - v[i]); });
fx('QUARTIL QUARTILE QUARTIL.INC QUARTILE.INC', (r, k) => FN.PERCENTIL(r, num(k) / 4));
fx('ORDEM RANK ORDEM.EQ RANK.EQ', (x, r, o = 0) => { const n = num(x), v = nums([r]); if (!v.includes(n)) throw E.na; return v.filter((y) => (num(o) ? y < n : y > n)).length + 1; });
fx('CORREL', (a, b) => { const x = nums([a]), y = nums([b]), mx = media(x), my = media(y); let s = 0, p = 0, q = 0; x.forEach((v, i) => { s += (v - mx) * (y[i] - my); p += (v - mx) ** 2; q += (y[i] - my) ** 2; }); if (!p || !q) throw E.div; return s / Math.sqrt(p * q); });
lazy('SE IF', (args, ctx) => {
  const c = ev(args[0], ctx);
  if (ctx.arr && c?.range) return espalhar([c, args[1] ? ev(args[1], ctx) : true, args[2] ? ev(args[2], ctx) : false], (x, a, b) => (bool(x) ? a : b));
  return bool(um(c, ctx)) ? (args[1] ? ev(args[1], ctx) ?? 0 : true) : (args[2] ? ev(args[2], ctx) ?? 0 : false);
});
const seErro = (pegaErro) => (args, ctx) => {
  const outro = () => (args[1] ? ev(args[1], ctx) ?? 0 : '');
  try { const v = ev(args[0], ctx); if (ctx.arr && v?.range) return espalhar([v, outro()], (x, y) => (isErr(x) && pegaErro(x) ? y : x)); if (isErr(v)) throw v; return v; } catch (e) { if (!isErr(e) || !pegaErro(e)) throw e; return outro(); }
};
lazy('SEERRO IFERROR SE.ERRO', seErro(() => true));
lazy('SENÃODISP IFNA', seErro((e) => e.code === '#N/D'));
lazy('SES IFS', (args, ctx) => { for (let i = 0; i + 1 < args.length; i += 2) if (bool(um(ev(args[i], ctx), ctx))) return ev(args[i + 1], ctx); throw E.na; });
lazy('PARÂMETRO SWITCH', (args, ctx) => { const x = um(ev(args[0], ctx), ctx); let i = 1; for (; i + 1 < args.length; i += 2) if (compare(x, um(ev(args[i], ctx), ctx), '=')) return ev(args[i + 1], ctx); if (args[i]) return ev(args[i], ctx); throw E.na; });
lazy('ESCOLHER CHOOSE', (args, ctx) => { const i = Math.trunc(num(um(ev(args[0], ctx), ctx))); if (i < 1 || i >= args.length) throw E.val; return ev(args[i], ctx); });
const logicos = (a) => { const l = a.flatMap((x) => (x?.range ? x.vals.flat().filter((y) => { if (isErr(y)) throw y; return typeof y === 'boolean' || typeof y === 'number'; }) : [x])).map(bool); if (!l.length) throw E.val; return l; };
agr('E AND', (...a) => logicos(a).every(Boolean));
agr('OU OR', (...a) => logicos(a).some(Boolean));
agr('XOR', (...a) => logicos(a).filter(Boolean).length % 2 === 1);
def('NÃO NOT', (a) => !bool(a));
def('VERDADEIRO TRUE', () => true); def('FALSO FALSE', () => false);
def('ARRED ROUND', (x, d = 0) => round(num(x), num(d)));
def('ARREDONDAR.PARA.CIMA ROUNDUP', (x, d = 0) => round(num(x), num(d), 'up'));
def('ARREDONDAR.PARA.BAIXO ROUNDDOWN TRUNCAR TRUNC', (x, d = 0) => round(num(x), num(d ?? 0), 'down'));
def('INT', (x) => Math.floor(num(x)));
def('ABS', (x) => Math.abs(num(x)));
def('RAIZ SQRT', (x) => { const v = num(x); if (v < 0) throw E.num; return Math.sqrt(v); });
def('POTÊNCIA POWER', (x, y) => num(x) ** num(y));
def('MOD', (x, y) => { const d = num(y); if (!d) throw E.div; const v = num(x); return v - d * Math.floor(v / d); });
def('QUOCIENTE QUOTIENT', (x, y) => { const d = num(y); if (!d) throw E.div; return Math.trunc(num(x) / d); });
def('PI', () => Math.PI);
def('SINAL SIGN', (x) => Math.sign(num(x))); def('EXP', (x) => Math.exp(num(x)));
def('LN', (x) => { const v = num(x); if (v <= 0) throw E.num; return Math.log(v); });
def('LOG', (x, b = 10) => { const v = num(x); if (v <= 0) throw E.num; return Math.round(Math.log(v) / Math.log(num(b)) * 1e14) / 1e14; });
def('LOG10', (x) => { const v = num(x); if (v <= 0) throw E.num; return Math.log10(v); });
def('SEN SIN', (x) => Math.sin(num(x))); def('COS', (x) => Math.cos(num(x))); def('TAN', (x) => Math.tan(num(x))); def('ASEN ASIN', (x) => Math.asin(num(x))); def('ACOS', (x) => Math.acos(num(x))); def('ATAN', (x) => Math.atan(num(x))); def('ATAN2', (x, y) => Math.atan2(num(y), num(x)));
def('GRAUS DEGREES', (x) => num(x) * 180 / Math.PI); def('RADIANOS RADIANS', (x) => num(x) * Math.PI / 180);
const multiplo = (x, m, f) => { const v = num(x), k = num(m); return k ? Math.round(f(v / k + (f === Math.ceil ? -1e-12 : 1e-12)) * k * 1e12) / 1e12 : 0; };
def('TETO CEILING TETO.MAT CEILING.MATH', (x, m = 1) => multiplo(x, m, Math.ceil)); def('ARREDMULTB FLOOR ARREDMULTB.MAT FLOOR.MATH', (x, m = 1) => multiplo(x, m, Math.floor)); def('MARRED MROUND', (x, m) => multiplo(x, m, Math.round));
def('PAR EVEN', (x) => { const v = num(x); return Math.sign(v) * Math.ceil(Math.abs(v) / 2) * 2; }); def('ÍMPAR ODD', (x) => { const v = num(x); return (v < 0 ? -1 : 1) * (Math.ceil((Math.abs(v) + 1) / 2) * 2 - 1); });
def('FATORIAL FACT', (x) => { let r = 1; for (let i = 2; i <= num(x); i++) r *= i; return r; });
const mdc = (a, b) => (b ? mdc(b, a % b) : a);
agr('MDC GCD', (...a) => nums(a).reduce(mdc, 0)); agr('MMC LCM', (...a) => nums(a).reduce((x, y) => x * y / mdc(x, y), 1));
def('ALEATÓRIO RAND', () => Math.random());
def('ALEATÓRIOENTRE RANDBETWEEN', (a, b) => Math.floor(num(a) + Math.random() * (num(b) - num(a) + 1)));

const dia = (v) => { const n = Math.floor(num(v)); if (n < 0) throw E.num; return partesData(n); }, segundos = (v) => Math.round((num(v) % 1) * 86400) % 86400;
def('HOJE TODAY', () => Math.floor(toSerial(new Date())));
def('AGORA NOW', () => toSerial(new Date()));
def('DATA DATE', (y, m, d) => serial(...[y, m, d].map((x) => Math.trunc(num(x)))));
def('ANO YEAR', (s) => dia(s).a); def('MÊS MONTH', (s) => dia(s).m); def('DIA DAY', (s) => dia(s).d);
def('DIA.DA.SEMANA WEEKDAY', (s, t = 1) => { const d = dia(s).sem, k = num(t ?? 1); return k === 2 ? (d + 6) % 7 + 1 : k === 3 ? (d + 6) % 7 : k >= 11 ? (d - (k - 10) % 7 + 7) % 7 + 1 : d + 1; });
def('DIAS DAYS', (a, b) => Math.floor(num(a)) - Math.floor(num(b)));
def('HORA HOUR', (s) => Math.floor(segundos(s) / 3600)); def('MINUTO MINUTE', (s) => Math.floor(segundos(s) / 60) % 60); def('SEGUNDO SECOND', (s) => segundos(s) % 60);
def('TEMPO TIME', (a, b, c) => ((num(a) * 3600 + num(b) * 60 + num(c)) / 86400) % 1);
def('DATA.VALOR DATEVALUE', (s) => { const p = parseInput(str(s)); if (!/^data/.test(p.fmt)) throw E.val; return Math.floor(p.v); }); def('VALOR.TEMPO TIMEVALUE', (s) => { const p = parseInput(str(s)); if (!/hora/.test(p.fmt)) throw E.val; return p.v % 1; });
const somaMes = (s, n) => { const d = dia(s), m = d.m - 1 + Math.trunc(num(n)), a = d.a + Math.floor(m / 12), k = ((m % 12) + 12) % 12; return { a, m: k + 1, d: d.d, ult: new Date(Date.UTC(a, k + 1, 0)).getUTCDate() }; };
def('FIMMÊS EOMONTH', (s, n) => { const x = somaMes(s, n); return serial(x.a, x.m, x.ult); }); def('DATAM EDATE', (s, n) => { const x = somaMes(s, n); return serial(x.a, x.m, Math.min(x.d, x.ult)); });
const util = (d, fer) => { const w = (d + 6) % 7; return w !== 0 && w !== 6 && !fer.has(d); };
fx('DIATRABALHOTOTAL NETWORKDAYS', (a, b, f) => { let x = Math.floor(num(a)), y = Math.floor(num(b)), n = 0; const s = x > y ? -1 : 1, fer = new Set(f ? nums([f]) : []); if (s < 0) [x, y] = [y, x]; for (; x <= y; x++) if (util(x, fer)) n++; return n * s; });
fx('DIATRABALHO WORKDAY', (a, n, f) => { let x = Math.floor(num(a)), k = Math.trunc(num(n)); const s = Math.sign(k), fer = new Set(f ? nums([f]) : []); while (k) { x += s; if (util(x, fer)) k -= s; } return x; });
def('NÚMSEMANA WEEKNUM', (s, t = 1) => { const n = Math.floor(num(s)), j = serial(dia(n).a, 1, 1), ini = num(t) === 2 ? 1 : 0, w = (j + 6 - ini) % 7; return Math.floor((n - j + w) / 7) + 1; });
def('NÚMSEMANAISO ISOWEEKNUM', (s) => { const n = Math.floor(num(s)), q = n - ((n + 5) % 7) + 3; return Math.floor((q - serial(partesData(q).a, 1, 1)) / 7) + 1; });
def('DATADIF DATEDIF', (a, b, u) => { const x = dia(a), y = dia(b), t = str(u).toUpperCase(), tot = Math.floor(num(b)) - Math.floor(num(a)); if (tot < 0) throw E.num; const m = (y.a - x.a) * 12 + y.m - x.m - (y.d < x.d ? 1 : 0); return { D: tot, M: m, Y: Math.floor(m / 12), A: Math.floor(m / 12), YM: m % 12, MD: y.d >= x.d ? y.d - x.d : y.d + new Date(Date.UTC(y.a, y.m - 1, 0)).getUTCDate() - x.d, YD: tot % 365 }[t] ?? (() => { throw E.num; })(); });
def('DIAS360 DAYS360', (a, b) => { const x = dia(a), y = dia(b), d1 = Math.min(x.d, 30), d2 = y.d === 31 && d1 < 30 ? 31 : Math.min(y.d, 30); return (y.a - x.a) * 360 + (y.m - x.m) * 30 + d2 - d1; });
def('FRAÇÃOANO YEARFRAC', (a, b, k = 0) => { const t = num(k), d = Math.abs(Math.floor(num(b)) - Math.floor(num(a))); return t === 0 || t === 4 ? Math.abs(FN.DIAS360(a, b)) / 360 : d / (t === 2 ? 360 : t === 3 ? 365 : 365.25); });

agr('CONCATENAR CONCATENATE CONCAT', (...a) => flat(a).map(str).join(''));
fx('UNIRTEXTO TEXTJOIN', (d, ign, ...a) => flat(a).filter((x) => !bool(ign ?? true) || (x !== '' && x != null)).map(str).join(str(d)));
def('MAIÚSCULA UPPER', (s) => str(s).toUpperCase());
def('MINÚSCULA LOWER', (s) => str(s).toLowerCase());
def('PRI.MAIÚSCULA PROPER', (s) => str(s).toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()));
def('NÚM.CARACT LEN', (s) => str(s).length);
def('ESQUERDA LEFT', (s, n = 1) => str(s).slice(0, num(n)));
def('DIREITA RIGHT', (s, n = 1) => { const t = str(s); const k = num(n); return k ? t.slice(-k) : ''; });
def('EXT.TEXTO MID', (s, i, n) => { const k = num(i) - 1; return str(s).slice(k, k + num(n)); });
def('ARRUMAR TRIM', (s) => str(s).trim().replace(/ +/g, ' '));
def('SUBSTITUIR SUBSTITUTE', (s, a, b, n) => { const t = str(s), x = str(a), y = str(b); if (!x) return t; if (n == null) return t.split(x).join(y); let k = -1; for (let i = num(n); i > 0; i--) { k = t.indexOf(x, k + 1); if (k < 0) return t; } return t.slice(0, k) + y + t.slice(k + x.length); });
def('MUDAR REPLACE', (s, i, n, t) => { const x = str(s), k = num(i) - 1; return x.slice(0, k) + str(t) + x.slice(k + num(n)); });
def('LOCALIZAR SEARCH', (a, s, i = 1) => { const k = str(s).toLowerCase().indexOf(str(a).toLowerCase(), num(i) - 1); if (k < 0) throw E.val; return k + 1; });
def('PROCURAR FIND', (a, s, i = 1) => { const k = str(s).indexOf(str(a), num(i) - 1); if (k < 0) throw E.val; return k + 1; });
def('REPT', (s, n) => str(s).repeat(Math.max(0, Math.trunc(num(n))))); def('EXATO EXACT', (a, b) => str(a) === str(b)); def('CARACT CHAR', (n) => String.fromCharCode(num(n))); def('CÓDIGO CODE', (s) => str(s).charCodeAt(0)); def('TIRAR CLEAN', (s) => str(s).replace(/[\x00-\x1f]/g, '')); // eslint-disable-line no-control-regex
def('TEXTOANTES TEXTBEFORE', (s, d) => { const t = str(s), k = t.indexOf(str(d)); if (k < 0) throw E.na; return t.slice(0, k); }); def('TEXTODEPOIS TEXTAFTER', (s, d) => { const t = str(s), k = t.indexOf(str(d)); if (k < 0) throw E.na; return t.slice(k + str(d).length); });
def('VALOR VALUE', (s) => num(s)); def('VALORNUMÉRICO NUMBERVALUE', (s) => num(s)); def('T', (v) => (typeof v === 'string' ? v : '')); def('N', (v) => (typeof v === 'number' ? v : v === true ? 1 : 0));
def('TEXTO TEXT', (v, f) => (typeof v === 'string' && typeof parseInput(v).v !== 'number' ? v : formatar(codigoTexto(str(f)), num(v)).t ?? '########'));
def('DEF.NÚM.DEC FIXED', (v, d = 2, sem = false) => formatar(`${bool(sem) ? '0' : '#,##0'}${num(d) > 0 ? `.${'0'.repeat(num(d))}` : ''}`, round(num(v), num(d))).t); def('MOEDA DOLLAR', (v, d = 2) => formatar(`"R$" #,##0${num(d) > 0 ? `.${'0'.repeat(num(d))}` : ''}`, num(v)).t);

fx('SOMASE SUMIF', (r, c, s) => { const g = grid(r), sg = s ? grid(s) : g, m = matcher(c); let t = 0; g.forEach((row, i) => row.forEach((x, j) => { if (m(x)) { const y = sg[i]?.[j]; if (typeof y === 'number') t += y; } })); return t; });
fx('CONT.SE COUNTIF', (r, c) => { const v = grid(r).flat(), conta = (k) => { const m = matcher(k); return v.filter((x) => m(x)).length; }; return c?.range && c.vals.flat().length > 1 ? espalhar([c], conta) : conta(c); });
fx('MÉDIASE AVERAGEIF', (r, c, s) => { const g = grid(r), sg = s ? grid(s) : g, m = matcher(c); const v = []; g.forEach((row, i) => row.forEach((x, j) => { if (m(x)) { const y = sg[i]?.[j]; if (typeof y === 'number') v.push(y); } })); return media(v); });
/** Células de uma faixa em que todos os pares (faixa; critério) batem. */
const filtrar = (pares, usa) => { const t = []; for (let k = 0; k < pares.length; k += 2) t.push([grid(pares[k]), matcher(pares[k + 1])]); t[0][0].forEach((row, i) => row.forEach((_, j) => { if (t.every(([g, m]) => m(g[i]?.[j] ?? ''))) usa(i, j); })); };
const colhe = (s, pares) => { const g = grid(s), v = []; filtrar(pares, (i, j) => { const y = g[i]?.[j]; if (typeof y === 'number') v.push(y); }); return v; };
fx('SOMASES SUMIFS', (s, ...p) => colhe(s, p).reduce((a, b) => a + b, 0));
fx('CONT.SES COUNTIFS', (...p) => { let t = 0; filtrar(p, () => { t++; }); return t; });
fx('MÉDIASES AVERAGEIFS', (s, ...p) => media(colhe(s, p))); fx('MÁXIMOSES MAXIFS', (s, ...p) => FN.MAXIMO({ range: true, vals: [colhe(s, p)] })); fx('MÍNIMOSES MINIFS', (s, ...p) => FN.MINIMO({ range: true, vals: [colhe(s, p)] }));
lazy('SOMARPRODUTO SUMPRODUCT', (args, ctx) => { const gs = args.map((a) => grid(ev(a, { ...ctx, arr: true }))); let t = 0; gs[0].forEach((row, i) => row.forEach((_, j) => { t += gs.reduce((p, g) => { const x = g[i]?.[j]; if (isErr(x)) throw x; return p * (typeof x === 'number' ? x : 0); }, 1); })); return t; });
// SUBTOTAL ignora as linhas escondidas pelo filtro (e, de 101 a 111, também as ocultas à mão) e outros SUBTOTAL da faixa.
lazy('SUBTOTAL', (args, ctx) => {
  const k = num(um(ev(args[0], ctx), ctx)), f = FN[norm(['MÉDIA', 'CONT.NÚM', 'CONT.VALORES', 'MÁXIMO', 'MÍNIMO', 'PRODUTO', 'DESVPAD', 'DESVPADP', 'SOMA', 'VAR', 'VARP'][(k % 100) - 1] || '')];
  if (!f) throw E.val;
  return f(...args.slice(1).map((a) => { const R = a.k === 'ref' && refInfo(a, ctx), v = ev(a, ctx); if (!R) return v; const g = grid(v); return { range: true, vals: g.map((l, i) => l.map((x, j) => (ctx.oculta?.(R.sheet, R.r0 + i, k > 100) || /SUBTOTAL\(/i.test(ctx.bruto?.(R.sheet, R.r0 + i, R.c0 + j)) ? '' : x))) }; }));
});
fx('PROCV VLOOKUP', (k, r, col, exato = true) => {
  const g = grid(r), c = num(col) - 1;
  if (c < 0 || c >= (g[0]?.length || 0)) throw E.ref;
  const aprox = exato != null && exato !== '' && exato !== 'FALSO' && bool(exato), l = g.map((x) => x[0]);
  const i = aprox ? ateK(l, k?.range ? k.vals[0][0] : k) : acha(l, k);
  if (i < 0) throw E.na; return g[i][c];
});
fx('PROCH HLOOKUP', (k, r, lin, exato = true) => {
  const g = grid(r), l = num(lin) - 1;
  if (l < 0 || l >= g.length) throw E.ref;
  const e = acha(g[0], k), aprox = exato != null && exato !== '' && exato !== 'FALSO' && bool(exato);
  const j = e < 0 && aprox ? ateK(g[0], k) : e;
  if (j < 0) throw E.na; return g[l][j];
});
fx('PROC LOOKUP', (k, v, r) => { const g = grid(v), col = g.length >= g[0].length, l = col ? g.map((x) => x[0]) : g[0], i = ateK(l, k); if (i < 0) throw E.na; if (r) return grid(r).flat()[i]; return col ? g[i][g[0].length - 1] : g[g.length - 1][i]; });
fx('PROCX XLOOKUP', (k, v, r, nao, modo = 0) => { const l = grid(v).flat(), g = grid(r), m = num(modo); let i = acha(l, k); if (i < 0 && m) { const x = l.map((y, j) => [y, j]).filter(([y]) => typeof y === typeof k && compare(y, k, m < 0 ? '<' : '>')).sort((a, b) => (compare(a[0], b[0], '<') ? -1 : 1) * -m); i = x.length ? x[0][1] : -1; } if (i < 0) { if (nao != null) return nao; throw E.na; } if (grid(v).length > 1 || g.length === l.length) return g[i].length > 1 ? { range: true, vals: [g[i]] } : g[i][0]; return g.length > 1 ? { range: true, vals: g.map((x) => [x[i]]) } : g[0][i]; });
fx('ÍNDICE INDEX', (r, i, j) => { const g = grid(r); let l = num(i), c = num(j ?? (g.length === 1 && g[0].length > 1 ? 0 : 1)); if (j == null && g.length === 1 && g[0].length > 1) { c = l; l = 1; } if (l === 0) return { range: true, vals: g.map((x) => (c ? [x[c - 1]] : x)) }; if (c === 0) { if (!g[l - 1]) throw E.ref; return { range: true, vals: [g[l - 1]] }; } const v = g[l - 1]?.[c - 1]; if (v === undefined) throw E.ref; return v; });
fx('CORRESP MATCH', (k, r, t = 1) => { const v = grid(r).flat(), m = num(t); let i = -1; if (m === 0) i = acha(v, k); else if (m > 0) i = ateK(v, k?.range ? k.vals[0][0] : k); else while (i + 1 < v.length && compare(v[i + 1], k, '>=')) i++; if (i < 0) throw E.na; return i + 1; });
fx('CORRESPX XMATCH', (k, r) => { const i = acha(grid(r).flat(), k); if (i < 0) throw E.na; return i + 1; });
const deRef = (a, ctx) => (a?.k === 'ref' ? refInfo(a, ctx) : null);
lazy('LIN ROW', (a, ctx) => { const R = deRef(a[0], ctx); if (R && ctx.arr && R.r1 > R.r0) return { range: true, vals: Array.from({ length: R.r1 - R.r0 + 1 }, (_, i) => [R.r0 + i + 1]) }; return (R ? R.r0 : ctx.r ?? 0) + 1; });
lazy('COL COLUMN', (a, ctx) => (deRef(a[0], ctx)?.c0 ?? ctx.c ?? 0) + 1);
fx('LINS ROWS', (r) => grid(r).length); fx('COLS COLUMNS', (r) => grid(r)[0].length); fx('TRANSPOR TRANSPOSE', (r) => { const g = grid(r); return { range: true, vals: g[0].map((_, j) => g.map((l) => l[j])) }; });
def('ENDEREÇO ADDRESS', (l, c, t = 1) => { const k = num(t ?? 1); return `${k === 1 || k === 3 ? '$' : ''}${colName(num(c) - 1)}${k < 3 ? '$' : ''}${num(l)}`; });
lazy('INDIRETO INDIRECT', (a, ctx) => { const t = str(um(ev(a[0], ctx), ctx)), n = compile(t); if (n.k === 'err') throw E.ref; return ev(n, ctx); });
lazy('DESLOC OFFSET', (a, ctx) => { const R = deRef(a[0], ctx); if (!R) throw E.val; const [dl, dc, h, w] = [1, 2, 3, 4].map((i) => (a[i] ? ev(a[i], ctx) : null)); const r0 = R.r0 + num(dl), c0 = R.c0 + num(dc), q = { sheet: R.sheet, r0, c0, r1: r0 + (h == null ? R.r1 - R.r0 : num(h) - 1), c1: c0 + (w == null ? R.c1 - R.c0 : num(w) - 1) }; if (r0 < 0 || c0 < 0) throw E.ref; return q.r0 === q.r1 && q.c0 === q.c1 ? ctx.get(q.sheet, r0, c0) : faixa(ctx, q); });
def('HIPERLINK HYPERLINK', (u, t) => t ?? u);
fx('ÚNICO UNIQUE', (r) => { const visto = new Set(); return { range: true, vals: grid(r).filter((l) => { const k = JSON.stringify(l.map(chave)); return !visto.has(k) && visto.add(k); }) }; });
fx('CLASSIFICAR SORT', (r, i = 1, o = 1) => ({ range: true, vals: grid(r).slice().sort((a, b) => (compare(a[num(i) - 1], b[num(i) - 1], '<') ? -1 : 1) * num(o)) }));
lazy('FILTRO FILTER', (a, ctx) => { const c = { ...ctx, arr: true }, g = grid(ev(a[0], c)), f = grid(ev(a[1], c)), v = f.length === 1 && g.length > 1 ? g.map((l) => l.filter((_, j) => bool(f[0][j]))) : g.filter((_, i) => bool(f[i]?.[0] ?? false)); if (!v.length || !v[0].length) { if (a[2]) return ev(a[2], ctx); throw E.val; } return { range: true, vals: v }; });

pega('ÉCÉL.VAZIA ISBLANK', (v) => v === '' || v == null);
pega('ÉNÚM ISNUMBER', (v) => typeof v === 'number');
pega('ÉTEXTO ISTEXT', (v) => typeof v === 'string' && v !== '');
pega('ÉERROS ISERROR', (v) => isErr(v)); pega('ÉERRO ISERR', (v) => isErr(v) && v.code !== '#N/D'); pega('É.NÃO.DISP ISNA', (v) => isErr(v) && v.code === '#N/D');
pega('ÉLÓGICO ISLOGICAL', (v) => typeof v === 'boolean'); pega('É.NÃO.TEXTO ISNONTEXT', (v) => typeof v !== 'string' || v === ''); def('ÉPAR ISEVEN', (v) => Math.trunc(num(v)) % 2 === 0); def('ÉIMPAR ISODD', (v) => Math.abs(Math.trunc(num(v)) % 2) === 1);
def('NÃO.DISP NA', () => { throw E.na; });

// Financeiras: t = taxa, n = períodos, p = parcela, v = valor presente, f = valor futuro, k = 1 quando a parcela é no início.
const fator = (t, n, k) => (t ? (1 + t * k) * ((1 + t) ** n - 1) / t : n);
def('PGTO PMT', (t, n, v, f = 0, k = 0) => { const [T, N, V, F, K] = [t, n, v, f, k].map(num); return -(V * (1 + T) ** N + F) / fator(T, N, K); });
def('VF FV', (t, n, p, v = 0, k = 0) => { const [T, N, P, V, K] = [t, n, p, v, k].map(num); return -(V * (1 + T) ** N + P * fator(T, N, K)); });
def('VP PV', (t, n, p, f = 0, k = 0) => { const [T, N, P, F, K] = [t, n, p, f, k].map(num); return -(F + P * fator(T, N, K)) / (1 + T) ** N; });
def('NPER', (t, p, v, f = 0, k = 0) => { const [T, P, V, F, K] = [t, p, v, f, k].map(num), q = P * (1 + T * K); return T ? Math.log((q - F * T) / (q + V * T)) / Math.log(1 + T) : -(V + F) / P; });
const raizDe = (g, x = 0.1) => { for (let i = 0; i < 100; i++) { const y = g(x), d = (g(x + 1e-6) - y) / 1e-6; if (!d || !isFinite(d)) break; const z = x - y / d; if (Math.abs(z - x) < 1e-10) return z; x = z <= -1 ? (x - 1) / 2 : z; } throw E.num; };
def('TAXA RATE', (n, p, v, f = 0, k = 0) => { const [N, P, V, F, K] = [n, p, v, f, k].map(num); return raizDe((t) => V * (1 + t) ** N + P * fator(t, N, K) + F); });
fx('VPL NPV', (t, ...a) => nums(a).reduce((s, x, i) => s + x / (1 + num(t)) ** (i + 1), 0)); fx('TIR IRR', (r) => { const v = nums([r]); return raizDe((t) => v.reduce((s, x, i) => s + x / (1 + t) ** i, 0)); });

// Nomes para exportar (Excel e LibreOffice gravam em inglês) e para mostrar em português o que vem do Excel.
for (const par of ('SOMA/SUM MÉDIA/AVERAGE MÍNIMO/MIN MÁXIMO/MAX MÍN/MIN MÁX/MAX MED/MEDIAN CONT.NÚM/COUNT DESVPAD/STDEV DESVPAD.A/STDEV.S DESVPADP/STDEVP DESVPAD.P/STDEV.P VAR/VAR VAR.A/VAR.S VARP/VARP MODO/MODE MODO.ÚNICO/MODE.SNGL PERCENTIL/PERCENTILE PERCENTIL.INC/PERCENTILE.INC QUARTIL/QUARTILE QUARTIL.INC/QUARTILE.INC '
  + 'ORDEM/RANK ORDEM.EQ/RANK.EQ SEERRO/IFERROR SE.ERRO/IFERROR ARREDONDAR.PARA.BAIXO/ROUNDDOWN TRUNCAR/TRUNC TETO/CEILING TETO.MAT/CEILING.MATH ARREDMULTB/FLOOR ARREDMULTB.MAT/FLOOR.MATH CONCATENAR/CONCATENATE CONCAT/CONCAT MEDIANA/MEDIAN').split(' ')) { const [a, b] = par.split('/'); PT_EN[norm(a)] = b; EN_PT[b] ??= a; }
// Funções mais novas do que o Excel 2007: no arquivo, o nome leva o prefixo _xlfn.
const NOVAS = new Set('IFS SWITCH IFNA XOR CONCAT TEXTJOIN MAXIFS MINIFS XLOOKUP XMATCH UNIQUE SORT FILTER STDEV.S STDEV.P VAR.S VAR.P MODE.SNGL PERCENTILE.INC QUARTILE.INC RANK.EQ CEILING.MATH FLOOR.MATH DAYS ISOWEEKNUM NUMBERVALUE TEXTBEFORE TEXTAFTER'.split(' '));

/** A fórmula está bem escrita? (as outras não podem ir para um .xlsx: o Excel acusaria arquivo danificado) */
export const bemEscrita = (f) => { const c = compile(f); return c.k !== 'err' || !c.e.sup; };
const ITENS_EN = { '#ESTA LINHA': '#This Row', '#TUDO': '#All', '#DADOS': '#Data', '#CABECALHOS': '#Headers', '#TOTAIS': '#Totals' };
/** Coluna de tabela como o arquivo guarda: [@Valor] → Tabela[[#This Row],[Valor]]. */
function tabelaNoArquivo(t, nome) {
  const k = t.indexOf('['), n = t.slice(0, k) || nome || '', d = t.slice(k + 1, -1).trim();
  const x = d[0] === '@' ? (d.length === 1 ? '[#This Row]' : `[[#This Row],${d[1] === '[' ? d.slice(1) : `[${d.slice(1).trim()}]`}]`) : `[${d}]`;
  return n + x.replace(/\[#[^\]]+\]/g, (m) => `[${ITENS_EN[norm(m.slice(1, -1))] || m.slice(1, -1)}]`).replace(/\];\s*\[/g, '],[');
}
/** Fórmula → forma do Excel (nomes em inglês, separador vírgula, ponto decimal), sem o "=". Com arquivo: true, como fica dentro do .xlsx ("tabela" é a que contém a célula). */
export function toExcel(f, { arquivo = false, tabela = '' } = {}) {
  let toks; try { toks = tokenize(f.replace(/^=/, '')); } catch { return f.replace(/^=/, ''); }
  return toks.map((t) => {
    if (t.t === 'fn') { const n = semPrefixo(t.v), en = PT_EN[norm(n)] || n.toUpperCase(); return `${!arquivo ? '' : NOVAS.has(en) ? (/^(SORT|FILTER)$/.test(en) ? '_xlfn._xlws.' : '_xlfn.') : t.v.slice(0, -n.length)}${en}(`; }
    if (t.t === 'str') return `"${t.v.replace(/"/g, '""')}"`;
    if (t.t === 'num') return String(t.v);
    if (t.t === 'name') { const u = norm(t.v); return u === 'VERDADEIRO' ? 'TRUE' : u === 'FALSO' ? 'FALSE' : t.v; }
    if (t.t === 'err') return erroEmIngles(ERROS[t.v.toUpperCase()]);
    if (t.t === 'op') return t.v === 'sep' ? ',' : t.v === '@' && arquivo ? '' : t.v;
    if (t.t === 'tab' && arquivo) return tabelaNoArquivo(t.v, tabela);
    if (t.t === 'ref' && arquivo) { const k = t.v.lastIndexOf('!') + 1; return t.v.slice(0, k) + t.v.slice(k).toUpperCase(); }
    return t.v;
  }).join('');
}

/** Troca cada referência da fórmula pelo que fn(prefixo da aba, [pontas], texto) devolver. */
function trocarRefs(f, mode, fn) {
  const body = f.replace(/^=/, '');
  let toks; try { toks = tokenize(body, mode); } catch { return f; }
  let out = '', last = 0;
  for (const t of toks) {
    if (t.t !== 'ref') continue;
    const k = t.v.lastIndexOf('!') + 1;
    out += body.slice(last, t.i0) + fn(t.v.slice(0, k), t.v.slice(k).split(':').map((p) => { const m = /^(\$?)([A-Za-z]*)(\$?)(\d*)$/.exec(p); return m[2] ? { fc: m[1], c: colIndex(m[2]), fr: m[3], r: m[4] ? Number(m[4]) - 1 : null } : { fc: '', c: null, fr: m[1] || m[3], r: Number(m[4]) - 1 }; }));
    last = t.i1;
  }
  return (f.startsWith('=') || mode === 'auto' ? '=' : '') + out + body.slice(last);
}
const escreve = (prefixo, pontas) => (pontas.some((p) => p.c < 0 || p.r < 0 || p.morto) ? '#REF!' : prefixo + pontas.map((p) => `${p.c == null ? '' : p.fc + colName(p.c)}${p.r == null ? '' : p.fr + (p.r + 1)}`).join(':'));

/** Ajusta as referências relativas de uma fórmula copiada dr linhas e dc colunas adiante. */
export function shiftFormula(f, dr, dc, mode = 'auto') {
  return trocarRefs(f, mode, (pre, pontas) => escreve(pre, pontas.map((p) => ({ ...p, c: p.c == null || p.fc ? p.c : p.c + dc, r: p.r == null || p.fr ? p.r : p.r + dr }))));
}
/** Linhas ou colunas inseridas (qtd > 0) ou apagadas (qtd < 0) a partir de "de": posições novas de um trecho [a, b], ou null se sumiu. */
export function moverTrecho(a, b, de, qtd) {
  if (qtd > 0) return [a >= de ? a + qtd : a, b >= de ? b + qtd : b];
  const fim = de - qtd, x = a < de ? a : a < fim ? de : a + qtd, y = b < de ? b : b < fim ? de - 1 : b + qtd;
  return x > y ? null : [x, y];
}
const limpaAba = (pre) => pre.slice(0, -1).replace(/^'|'$/g, '').replace(/''/g, "'").toLowerCase();
/** Atualiza a fórmula quando linhas (eixo 'r') ou colunas ('c') são inseridas ou apagadas na aba "aba". naAba: nome da aba onde a fórmula está. */
export function ajustarRefs(f, eixo, de, qtd, aba, naAba) {
  return trocarRefs(f, 'auto', (pre, pontas) => {
    if ((pre ? limpaAba(pre) : naAba.toLowerCase()) !== aba.toLowerCase() || pontas[0][eixo] == null) return escreve(pre, pontas);
    const i = pontas[1] && pontas[1][eixo] < pontas[0][eixo] ? [1, 0] : [0, pontas[1] ? 1 : 0];
    const t = moverTrecho(pontas[i[0]][eixo], pontas[i[1]][eixo], de, qtd);
    return escreve(pre, pontas.map((p, k) => ({ ...p, morto: !t, [eixo]: t ? t[k === i[0] ? 0 : 1] : 0 })));
  });
}
export const citaAba = (n) => (/^[A-Za-zÀ-ú_][\wÀ-ú]*$/.test(n) && !/^([A-Za-z]{1,3}\d+|r|c|rc)$/i.test(n) ? n : `'${n.replace(/'/g, "''")}'`);
/** Troca o nome de uma aba dentro da fórmula. */
export const renomearAba = (f, de, para) => trocarRefs(f, 'auto', (pre, pontas) => escreve(pre && limpaAba(pre) === de.toLowerCase() ? `${citaAba(para)}!` : pre, pontas));

/** Fórmula vinda do Excel/LibreOffice (inglês, vírgula separa) → forma do Cais (";" separa, vírgula decimal). Com pt: true, nomes em português. */
export function fromExcel(f, { pt = false } = {}) {
  const body = f.replace(/^=/, '');
  let toks; try { toks = tokenize(body, 'en'); } catch { return `=${body}`; }
  const monta = (decimal) => {
    let out = '', last = 0;
    for (const t of toks) {
      let rep = null;
      if (t.t === 'op' && t.v === 'sep') rep = ';';
      else if (t.t === 'num' && t.raw.includes('.')) rep = t.raw.replace('.', decimal);
      else if (pt && t.t === 'fn') { const p = EN_PT[semPrefixo(t.v).toUpperCase()]; if (p) rep = `${p}(`; else if (FN[norm(semPrefixo(t.v))]) rep = `${semPrefixo(t.v)}(`; } else if (pt && t.t === 'name' && /^(true|false)$/i.test(t.v)) rep = /^t/i.test(t.v) ? 'VERDADEIRO' : 'FALSO';
      if (rep == null) continue;
      out += body.slice(last, t.i0) + rep; last = t.i1;
    }
    return `=${out}${body.slice(last)}`;
  };
  const r = monta(',');
  // Sem nenhum ";", uma vírgula decimal dentro de função seria lida como separador: aí o ponto fica.
  if (pt && !toks.some((t) => t.v === 'sep') && toks.some((t) => t.t === 'num' && t.raw.includes('.'))) { let n = -1; try { n = tokenize(r.slice(1)).length; } catch { /* fica com o ponto */ } if (n !== toks.length) return monta('.'); }
  return r;
}

// ------------------------------------------------------------------ formatos de número
export const FORMATOS = [['auto', 'Automático'], ['num', 'Número (1.234,56)'], ['int', 'Inteiro (1.235)'], ['moeda', 'Moeda (R$)'], ['pct', 'Porcentagem'], ['data', 'Data'], ['datahora', 'Data e hora'], ['hora', 'Hora'], ['texto', 'Texto']];
const nfs = new Map();
const nf = (min, max) => { const k = min * 100 + max; if (!nfs.has(k)) nfs.set(k, new Intl.NumberFormat('pt-BR', { minimumFractionDigits: min, maximumFractionDigits: max })); return nfs.get(k); };
const NF = { num: nf(2, 2), int: nf(0, 0), pct: nf(0, 2), moeda: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }) };
export function formatValue(v, fmt = 'auto', dec = null) {
  if (isErr(v)) return v.code;
  if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO';
  if (typeof v !== 'number') return v == null ? '' : String(v);
  if (!isFinite(v)) return '#NÚM!';
  const d = () => (dec == null ? null : nf(dec, dec));
  switch (fmt) {
    case 'num': return (d() || NF.num).format(v);
    case 'int': return NF.int.format(v);
    case 'moeda': return dec == null ? NF.moeda.format(v) : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: dec, maximumFractionDigits: dec }).format(v);
    case 'pct': return `${(d() || NF.pct).format(v * 100)}%`;
    case 'data': return fromSerial(v).toLocaleDateString('pt-BR');
    case 'datahora': return fromSerial(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    case 'hora': return formatar('hh:mm', v).t ?? '########';
    default: return dec == null ? fmtGeneral(v) : nf(dec, dec).format(v);
  }
}
/** Código escrito na função TEXTO, em português ("0,00", "#.##0,00", "dd/mm/aaaa") ou em inglês → código do Excel. */
function codigoTexto(p) {
  if (/[dmyahs]/i.test(p.replace(/"[^"]*"|\[[^\]]*\]/g, '')) || /#,##0|\.0+(?![\d#]*,)/.test(p) && !/#\.##0/.test(p) && !/,\d/.test(p)) return p;
  return p.replace(/"[^"]*"|\\.|[.,]/g, (m) => (m === '.' ? ',' : m === ',' ? '.' : m));
}

export const FUNCOES = [
  ['SOMA', 'Soma valores', 'SOMA(A1:A10)'], ['MÉDIA', 'Média aritmética', 'MÉDIA(A1:A10)'], ['MÍNIMO', 'Menor valor', 'MÍNIMO(A1:A10)'], ['MÁXIMO', 'Maior valor', 'MÁXIMO(A1:A10)'],
  ['CONT.NÚM', 'Conta números', 'CONT.NÚM(A1:A10)'], ['CONT.VALORES', 'Conta células preenchidas', 'CONT.VALORES(A1:A10)'], ['SE', 'Escolhe por uma condição', 'SE(A1>10;"alto";"baixo")'],
  ['SOMASE', 'Soma o que atende a um critério', 'SOMASE(A1:A10;">5")'], ['SOMASES', 'Soma com vários critérios', 'SOMASES(C1:C9;A1:A9;"x";B1:B9;">5")'], ['CONT.SE', 'Conta o que atende a um critério', 'CONT.SE(B1:B10;"Pago")'],
  ['PROCV', 'Busca numa tabela', 'PROCV(E1;A1:C20;3;FALSO)'], ['PROCX', 'Busca em qualquer coluna', 'PROCX(E1;A1:A20;C1:C20;"")'], ['ARRED', 'Arredonda', 'ARRED(A1;2)'], ['HOJE', 'Data de hoje', 'HOJE()'],
  ['DIATRABALHOTOTAL', 'Dias úteis entre datas', 'DIATRABALHOTOTAL(A1;B1)'], ['DATAM', 'Soma meses a uma data', 'DATAM(A1;3)'], ['TEXTO', 'Número ou data como texto', 'TEXTO(A1;"dd/mm/aaaa")'],
  ['CONCATENAR', 'Junta textos', 'CONCATENAR(A1;" ";B1)'], ['SEERRO', 'Valor se der erro', 'SEERRO(A1/B1;0)'],
  ['MAIÚSCULA', 'Texto em maiúsculas', 'MAIÚSCULA(A1)'], ['ÍNDICE', 'Valor numa posição', 'ÍNDICE(A1:C9;2;3)'], ['CORRESP', 'Posição de um valor', 'CORRESP("x";A1:A9;0)'],
];
