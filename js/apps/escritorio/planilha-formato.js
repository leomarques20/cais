// Formatos das Planilhas: códigos de número do Excel mostrados em português, cores, fontes e estilos de célula.

// ------------------------------------------------------------------ códigos de número
/** Formatos internos do Excel (numFmtId) como aparecem no Excel em português. */
export const INTERNOS = {
  0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00',
  5: '"R$"\\ #,##0;\\-"R$"\\ #,##0', 6: '"R$"\\ #,##0;[Red]\\-"R$"\\ #,##0', 7: '"R$"\\ #,##0.00;\\-"R$"\\ #,##0.00', 8: '"R$"\\ #,##0.00;[Red]\\-"R$"\\ #,##0.00',
  9: '0%', 10: '0.00%', 11: '0.00E+00', 12: '# ?/?', 13: '# ??/??', 14: 'dd/mm/yyyy', 15: 'dd/mmm/yy', 16: 'dd/mmm', 17: 'mmm/yy', 18: 'h:mm AM/PM', 19: 'h:mm:ss AM/PM',
  20: 'hh:mm', 21: 'hh:mm:ss', 22: 'dd/mm/yyyy hh:mm', 37: '#,##0;\\-#,##0', 38: '#,##0;[Red]\\-#,##0', 39: '#,##0.00;\\-#,##0.00', 40: '#,##0.00;[Red]\\-#,##0.00',
  41: '_-* #,##0_-;\\-* #,##0_-;_-* "-"_-;_-@_-', 42: '_-"R$"\\ * #,##0_-;\\-"R$"\\ * #,##0_-;_-"R$"\\ * "-"_-;_-@_-',
  43: '_-* #,##0.00_-;\\-* #,##0.00_-;_-* "-"??_-;_-@_-', 44: '_-"R$"\\ * #,##0.00_-;\\-"R$"\\ * #,##0.00_-;_-"R$"\\ * "-"??_-;_-@_-',
  45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss.0', 48: '##0.0E+0', 49: '@',
};
for (const i of [27, 28, 29, 30, 31, 34, 35, 36, 50, 51, 52, 53, 54, 55, 56, 57, 58]) INTERNOS[i] = 'dd/mm/yyyy';
INTERNOS[32] = INTERNOS[33] = 'hh:mm';
/** Código de um formato guardado no estilo: número = formato interno do Excel, texto = código próprio do arquivo. */
export const codigoDe = (nf) => (typeof nf === 'number' ? INTERNOS[nf] || 'General' : nf);

const PT = { m: 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro'.split(' '), d: 'domingo segunda-feira terça-feira quarta-feira quinta-feira sexta-feira sábado'.split(' ') };
const EN = { m: 'January February March April May June July August September October November December'.split(' '), d: 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ') };
const NOMES_COR = { black: '#000000', red: '#ff0000', blue: '#0000ff', green: '#00a000', white: '#ffffff', cyan: '#00b7c3', magenta: '#ff00ff', yellow: '#e0b000' };
const CHEIO = '\u0001'; // marca do "*x" (preencher): o que vem antes encosta à esquerda e o que vem depois, à direita

function dividir(cod) {
  const out = ['']; let i = 0;
  const pega = (n) => { out[out.length - 1] += cod.slice(i, i + n); i += n; };
  while (i < cod.length) {
    const ch = cod[i];
    if (ch === '"' || ch === '[') { const f = cod.indexOf(ch === '"' ? '"' : ']', i + 1); pega((f < 0 ? cod.length : f + 1) - i); } else if (ch === '\\' || ch === '_' || ch === '*') pega(2);
    else if (ch === ';') { out.push(''); i++; } else pega(1);
  }
  return out;
}

function secao(src) {
  const s = { toks: [], cond: null, cor: null, nomes: PT, data: false, geral: false, arroba: false, pct: 0 };
  const lit = (v) => { const u = s.toks[s.toks.length - 1]; if (u?.t === 'lit') u.v += v; else s.toks.push({ t: 'lit', v }); };
  let i = 0;
  while (i < src.length) {
    const ch = src[i], resto = src.slice(i);
    let m;
    if (ch === '"') { const f = src.indexOf('"', i + 1), fim = f < 0 ? src.length : f; lit(src.slice(i + 1, fim)); i = fim + 1; continue; }
    if (ch === '\\') { lit(src[i + 1] ?? ''); i += 2; continue; }
    if (ch === '_') { lit(' '); i += 2; continue; }
    if (ch === '*') { s.toks.push({ t: 'lit', v: CHEIO + (src[i + 1] ?? ' ') }); i += 2; continue; }
    if (ch === '[') {
      const f = src.indexOf(']', i), dentro = src.slice(i + 1, f < 0 ? src.length : f);
      i = f < 0 ? src.length : f + 1;
      if ((m = /^(<=|>=|<>|=|<|>)\s*(-?[\d.]+)$/.exec(dentro))) s.cond = [m[1], Number(m[2])];
      else if (/^(h+|m+|s+)$/i.test(dentro)) { s.data = true; s.toks.push({ t: 'tot', v: dentro.toLowerCase() }); } else if (dentro[0] === '$') {
        const [simb, loc = ''] = dentro.slice(1).split('-');
        if (simb) lit(simb);
        if (/F800$/i.test(loc)) return Object.assign(secao('dddd, d" de "mmmm" de "yyyy'), { cond: s.cond, cor: s.cor });
        if (/F400$/i.test(loc)) return Object.assign(secao('hh:mm:ss'), { cond: s.cond, cor: s.cor });
        if (/0?[48]09$/.test(loc)) s.nomes = EN;
      } else if (NOMES_COR[dentro.toLowerCase()]) s.cor = NOMES_COR[dentro.toLowerCase()];
      else if ((m = /^colou?r\s*(\d+)$/i.exec(dentro))) s.cor = INDEXADAS[Number(m[1]) + 7] || null;
      continue;
    }
    if ((m = /^(general|geral)/i.exec(resto))) { s.geral = true; s.toks.push({ t: 'geral' }); i += m[0].length; continue; }
    if ((m = /^(am\/pm|a\/p)/i.exec(resto))) { s.data = true; s.toks.push({ t: 'ampm', v: m[0] }); i += m[0].length; continue; }
    if ((m = /^E[+-]/i.exec(resto)) && s.toks.some((t) => t.t === 'd')) { s.toks.push({ t: 'exp', v: m[0][1] }); i += 2; continue; }
    if ((m = /^(y+|a{2,4}|m+|d+|h+|s+)/i.exec(resto))) { s.data = true; s.toks.push({ t: 'dt', v: m[0].toLowerCase().replace(/a/g, 'y') }); i += m[0].length; continue; }
    if ('0#?'.includes(ch)) s.toks.push({ t: 'd', v: ch });
    else if (ch === '.') s.toks.push({ t: 'pt' });
    else if (ch === ',') s.toks.push({ t: 'vg' });
    else if (ch === '/') s.toks.push({ t: 'barra' });
    else if (ch === '%') { s.pct++; s.toks.push({ t: 'lit', v: '%' }); } else if (ch === '@') { s.arroba = true; s.toks.push({ t: 'arroba' }); } else lit(ch);
    i++;
  }
  if (s.data) prepararData(s); else prepararNumero(s);
  return s;
}

function prepararData(s) {
  const dts = s.toks.filter((t) => t.t === 'dt' || t.t === 'tot');
  dts.forEach((t, k) => { if (/^mm?$/.test(t.v) && t.t === 'dt' && (dts[k - 1]?.v[0] === 'h' || dts[k + 1]?.v[0] === 's')) t.min = true; });
  s.h12 = s.toks.some((t) => t.t === 'ampm');
  s.frac = 0;
  s.toks.forEach((t, k) => { // ss.000: casas dos segundos
    if (t.t !== 'pt') return;
    let n = 0; while (s.toks[k + 1 + n]?.t === 'd') n++;
    if (n && s.toks[k - 1]?.v?.[0] === 's') { t.t = 'fr'; t.n = n; s.frac = n; for (let j = 1; j <= n; j++) s.toks[k + j] = { t: 'lit', v: '' }; } else { t.t = 'lit'; t.v = '.'; }
  });
  s.toks.forEach((t) => { if (t.t === 'vg') { t.t = 'lit'; t.v = ','; } else if (t.t === 'barra') { t.t = 'lit'; t.v = '/'; } else if (t.t === 'd') { t.t = 'lit'; } });
}

function prepararNumero(s) {
  const T = s.toks, ehD = (t) => t?.t === 'd';
  const iBarra = T.findIndex((t, k) => t.t === 'barra' && T.slice(0, k).some(ehD) && (ehD(T[k + 1]) || /^\d/.test(T[k + 1]?.v || '')));
  if (iBarra > 0) { // fração: "# ?/?" ou "# ?/8"
    let a = iBarra; while (ehD(T[a - 1])) a--;
    let b = iBarra + 1; while (ehD(T[b]) || /^\d+$/.test(T[b]?.v || '')) b++;
    const den = T.slice(iBarra + 1, b).map((t) => t.v).join('');
    s.fracao = { ini: a, fim: b, inteira: T.slice(0, a).some(ehD), nn: iBarra - a, nd: den.length, fixo: /^\d*[1-9]\d*$/.test(den) ? Number(den) : 0 };
    s.int = T.slice(0, a); s.dec = null; s.escala = 0; s.prim = s.int.findIndex(ehD);
    return;
  }
  T.forEach((t) => { if (t.t === 'barra') { t.t = 'lit'; t.v = '/'; } });
  const iExp = T.findIndex((t) => t.t === 'exp');
  const iPt = T.findIndex((t) => t.t === 'pt');
  const fimNum = iExp >= 0 ? iExp : T.length;
  s.int = T.slice(0, iPt >= 0 ? iPt : fimNum);
  s.dec = iPt >= 0 ? T.slice(iPt + 1, fimNum) : null;
  s.exp = iExp >= 0 ? { sinal: T[iExp].v, toks: T.slice(iExp + 1) } : null;
  s.casas = s.dec ? s.dec.filter(ehD).length : 0;
  s.prim = s.int.findIndex(ehD);
  const parte = s.casas ? T.slice(0, fimNum) : s.int;
  let ult = parte.length - 1; while (ult >= 0 && !ehD(parte[ult])) ult--;
  s.escala = 0; // vírgulas logo depois do último dígito dividem por mil
  const conta = (lista, de) => { for (let k = de; lista[k]?.t === 'vg'; k++) s.escala++; };
  if (ult >= 0) conta(parte, ult + 1);
  let ui = s.int.length - 1; while (ui >= 0 && !ehD(s.int[ui])) ui--;
  if (s.casas && ui >= 0) conta(s.int, ui + 1);
  s.grupo = s.int.some((t, k) => t.t === 'vg' && k < ui && s.prim >= 0 && k > s.prim);
}

const compilados = new Map();
export function compilar(cod) {
  let c = compilados.get(cod);
  if (!c) { c = dividir(cod || 'General').slice(0, 4).map(secao); compilados.set(cod, c); }
  return c;
}

/** Inteiro de x × 10^casas, arredondado como o Excel (meio para cima, sobre 15 dígitos significativos). */
function escalar(x, casas) {
  if (!x) return 0;
  const [m, e = '0'] = String(Number(x.toPrecision(15))).split('e');
  return Math.round(Number(`${m}e${Number(e) + casas}`));
}
const digitos = (x, casas) => { const t = escalar(x, casas).toLocaleString('en-US', { useGrouping: false }).padStart(casas + 1, '0'); return casas ? [t.slice(0, -casas), t.slice(-casas)] : [t, '']; };

function inteiros(s, dig) {
  let txt = '', cont = 0;
  if (dig === '0') dig = '';
  const poe = (ch) => { if (s.grupo && cont && cont % 3 === 0) txt = `.${txt}`; txt = ch + txt; cont++; };
  for (let k = s.int.length - 1; k >= 0; k--) {
    const t = s.int[k];
    if (t.t === 'd') {
      if (dig) { poe(dig.slice(-1)); dig = dig.slice(0, -1); } else if (t.v === '0') poe('0'); else if (t.v === '?') txt = ` ${txt}`;
      if (k === s.prim) while (dig) { poe(dig.slice(-1)); dig = dig.slice(0, -1); }
    } else if (t.t === 'lit') txt = t.v + txt;
  }
  return s.prim < 0 ? txt + dig : txt;
}

function numero(s, v) {
  let x = v * 100 ** s.pct / 1000 ** s.escala;
  if (s.fracao) {
    const F = s.fracao, i = F.inteira ? Math.floor(x) : 0, f = x - i;
    let n = 0, d = F.fixo || 1;
    if (F.fixo) n = Math.round(f * d); else { let erro = Infinity; const max = 10 ** F.nd - 1; for (let q = 1; q <= max && erro > 1e-9; q++) { const p = Math.round(f * q), e = Math.abs(f - p / q); if (e < erro - 1e-12) { erro = e; n = p; d = q; } } }
    const soma = F.inteira && n === d ? 1 : 0;
    if (soma) n = 0;
    const vazia = F.inteira && !n;
    const fr = vazia ? ' '.repeat(F.nn + 1 + F.nd) : `${String(n).padStart(F.nn, ' ')}/${String(d).padEnd(F.nd, ' ')}`;
    const inteira = F.inteira ? inteiros(s, String(i + soma)) : '';
    return (F.inteira && i + soma === 0 && vazia ? `0${inteira}` : inteira) + fr + s.toks.slice(F.fim).map((t) => t.v || '').join('');
  }
  let exp = 0;
  if (s.exp && x) {
    const ni = Math.max(1, s.int.filter((t) => t.t === 'd').length);
    exp = Number(x.toExponential(14).split('e')[1]);
    exp = ni > 1 ? Math.floor(exp / ni) * ni : exp;
    if (escalar(x / 10 ** exp, s.casas) >= 10 ** (ni + s.casas)) exp += ni;
    x /= 10 ** exp;
  }
  const [di, dd] = digitos(x, s.casas);
  let txt = inteiros(s, di);
  if (s.dec) {
    txt += ',';
    let ult = dd.length - 1; while (ult >= 0 && dd[ult] === '0') ult--;
    let j = 0;
    for (const t of s.dec) {
      if (t.t === 'd') { txt += j <= ult || t.v === '0' ? dd[j] : t.v === '?' ? ' ' : ''; j++; } else if (t.t === 'lit') txt += t.v;
    }
  }
  if (s.exp) {
    const nd = s.exp.toks.filter((t) => t.t === 'd').length;
    txt += `E${exp < 0 ? '-' : s.exp.sinal === '+' ? '+' : ''}${String(Math.abs(exp)).padStart(nd, '0')}${s.exp.toks.filter((t) => t.t === 'lit').map((t) => t.v).join('')}`;
  }
  return txt;
}

/** Número de série → partes da data (com o dia 29/02/1900 que só existe no Excel). */
export function partesData(dia) {
  if (dia === 60) return { a: 1900, m: 2, d: 29, sem: 3 };
  if (dia === 0) return { a: 1900, m: 1, d: 0, sem: 6 };
  const t = new Date(Date.UTC(1899, 11, 30) + (dia < 60 ? dia + 1 : dia) * 86400000);
  return { a: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate(), sem: (dia + 6) % 7 };
}
function data(s, v) {
  if (v < 0 || v >= 2958466) return null;
  const f = 10 ** s.frac, tot = Math.round(v * 86400 * f) / f, dia = Math.floor(tot / 86400), seg = tot - dia * 86400;
  const D = partesData(dia), H = Math.floor(seg / 3600), M = Math.floor(seg / 60) % 60, S = Math.floor(seg % 60 + 1e-7);
  const dois = (n) => String(n).padStart(2, '0');
  return s.toks.map((t) => {
    if (t.t === 'lit') return t.v;
    if (t.t === 'tot') { const n = Math.floor(tot / { h: 3600, m: 60, s: 1 }[t.v[0]] + 1e-7); return String(n).padStart(t.v.length, '0'); }
    if (t.t === 'ampm') return t.v.length > 3 ? (H < 12 ? 'AM' : 'PM') : (H < 12 ? 'A' : 'P');
    if (t.t === 'fr') return `,${String(Math.round((seg % 1) * f) % f).padStart(t.n, '0')}`;
    if (t.t !== 'dt') return '';
    const n = t.v.length;
    switch (t.v[0]) {
      case 'y': return n > 2 ? String(D.a).padStart(4, '0') : dois(D.a % 100);
      case 'm': if (t.min) return n > 1 ? dois(M) : String(M); return n === 1 ? String(D.m) : n === 2 ? dois(D.m) : n === 3 ? s.nomes.m[D.m - 1].slice(0, 3) : n === 4 ? s.nomes.m[D.m - 1] : s.nomes.m[D.m - 1][0];
      case 'd': return n === 1 ? String(D.d) : n === 2 ? dois(D.d) : n === 3 ? s.nomes.d[D.sem].slice(0, 3) : s.nomes.d[D.sem];
      case 'h': { const hh = s.h12 ? H % 12 || 12 : H; return n > 1 ? dois(hh) : String(hh); }
      default: return n > 1 ? dois(S) : String(S);
    }
  }).join('');
}

const semZeros = (o) => (o.includes('.') && !/e/i.test(o) ? o.replace(/\.?0+$/, '') : o.replace(/\.?0+(?=e)/i, ''));
/** Formato Geral do Excel: até 11 caracteres (menos, se a coluna for estreita). Devolve null quando não cabe. */
export function geral(v, max = 11) {
  if (!isFinite(v)) return '#NÚM!';
  const a = Math.abs(v), sinal = v < 0 ? '-' : '', cabe = max - sinal.length, pt = (o) => sinal + semZeros(o).replace('.', ',').replace(/e([+-])(\d)$/i, 'E$10$2').replace('e', 'E');
  if (a === 0) return '0';
  const e = Number(a.toExponential(9).split('e')[1]);
  if (Number.isInteger(a) && e < 11 && String(a).length <= cabe) return sinal + a;
  if (e >= -9 && e < Math.min(11, cabe)) {
    const casas = Math.min(e < 0 ? 9 - e - 1 : 9 - e, Math.max(0, cabe - Math.max(1, e + 1) - 1));
    const n = escalar(a, casas), o = semZeros((n / 10 ** casas).toFixed(casas));
    if (e >= -4 || max < 11 || o.length <= 11 && Math.abs(Number(o) - a) < a * 1e-9) if (Number(o) || max < 11) return pt(o);
  }
  for (let d = 5; d >= 0; d--) { const o = pt(a.toExponential(d)); if (o.length - sinal.length <= cabe) return o; }
  return null;
}

const COND = { '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b, '=': (a, b) => a === b, '<>': (a, b) => a !== b };
/**
 * Mostra um valor com um código do Excel. Devolve { t: texto, c: cor da seção, p: [esquerda, enchimento, direita] }
 * ("p" só nos formatos contábeis, com "*"). t = null quando o Excel mostraria ####.
 */
export function formatar(cod, v, max) {
  const S = compilar(cod);
  if (typeof v === 'string') {
    const s = S.length === 4 ? S[3] : S.find((x) => x.arroba);
    return s ? monta(s, s.toks.map((t) => (t.t === 'arroba' ? v : t.t === 'geral' ? v : t.v || '')).join('')) : { t: v };
  }
  let s = S[0], sinal = v < 0;
  if (S.some((x) => x.cond)) {
    s = S.slice(0, 3).find((x, i) => (x.cond ? COND[x.cond[0]](v, x.cond[1]) : i > 0 || !S[1]?.cond)) || S[S.length - 1];
    if (s.cond && /[<]/.test(s.cond[0]) && s !== S[0]) sinal = false;
  } else if (S.length > 1 && !(S.length === 2 && S[1].arroba)) {
    if (v < 0) { s = S[1].toks.length || S.length > 2 ? S[1] : S[0]; sinal = false; } else if (v === 0 && S.length > 2) s = S[2];
  }
  if (s.geral) { const g = geral(sinal ? v : Math.abs(v), max); return g == null ? { t: null } : monta(s, s.toks.map((t) => (t.t === 'geral' ? g : t.v || '')).join('')); }
  if (s.data) return monta(s, data(s, v));
  if (!s.toks.some((t) => t.t === 'd')) return monta(s, (s.toks.length && sinal && S.length < 2 ? '-' : '') + s.toks.map((t) => (t.t === 'arroba' ? geral(v) : t.v || '')).join(''));
  const t = numero(s, Math.abs(v));
  return monta(s, sinal ? `-${t}` : t);
}
function monta(s, t) {
  if (t == null) return { t: null };
  const r = { t, c: s.cor };
  const k = t.indexOf(CHEIO);
  if (k >= 0) { r.p = [t.slice(0, k), t[k + 1], t.slice(k + 2).replace(/\u0001./g, '')]; r.t = `${r.p[0]}${/\s$/.test(r.p[0]) || !r.p[0] ? '' : ' '}${r.p[2]}`; }
  return r;
}

/** Família do formato, para o menu e para editar a célula: auto, num, int, moeda, pct, data, datahora, hora, texto ou outro. */
export function tipoDe(nf) {
  if (nf == null || nf === 0) return 'auto';
  const s = compilar(codigoDe(nf))[0];
  if (s.data) { const d = s.toks.some((t) => t.t === 'dt' && !t.min && 'ymd'.includes(t.v[0])), hm = s.toks.some((t) => t.t === 'tot' || (t.t === 'dt' && (t.min || 'hs'.includes(t.v[0])))); return d && hm ? 'datahora' : d ? 'data' : 'hora'; }
  if (s.arroba && s.toks.length === 1) return 'texto';
  if (s.geral) return s.toks.length === 1 ? 'auto' : 'outro';
  if (s.pct) return 'pct';
  if (s.fracao || s.exp || !s.toks.some((t) => t.t === 'd')) return 'outro';
  if (s.toks.some((t) => t.t === 'lit' && /R\$|[$€£¥]/.test(t.v))) return 'moeda';
  if (s.toks.some((t) => t.t === 'lit' && /\S/.test(t.v.replace(/\u0001.|[-()]/g, '')))) return 'outro';
  return s.casas ? 'num' : 'int';
}

/** Acrescenta (+1) ou tira (-1) uma casa decimal de um código do Excel. */
export function mudarCasas(cod, d) {
  if (/general/i.test(cod)) return d > 0 ? '0.0' : '0';
  return dividir(cod).map((s) => {
    const m = /^((?:"[^"]*"|\[[^\]]*\]|\\.|_.|\*.|[^0#?])*)([0#?,]*[0#?])(\.([0#?]*))?/.exec(s);
    if (!m || secao(s).data) return s;
    const casas = (m[4] || '') + (d > 0 ? '0' : ''), dec = d > 0 ? casas : casas.slice(0, -1);
    return m[1] + m[2] + (dec ? `.${dec}` : '') + s.slice(m[0].length);
  }).join(';');
}

/** Formato próprio do Cais (fmt/dec) → código do Excel, para exportar. */
export function codigoCais(fmt, dec, v) {
  const z = (n) => (n ? `.${'0'.repeat(n)}` : '');
  switch (fmt) {
    case 'num': return `#,##0${z(dec ?? 2)}`;
    case 'int': return '#,##0';
    case 'moeda': return `"R$"\\ #,##0${z(dec ?? 2)}`;
    case 'pct': { let n = dec; if (n == null) { const t = typeof v === 'number' ? digitos(Math.abs(v * 100), 2)[1] : '00'; n = t === '00' ? 0 : t[1] === '0' ? 1 : 2; } return `0${z(n)}%`; }
    case 'data': return 14;
    case 'datahora': return 22;
    case 'hora': return 20;
    case 'texto': return 49;
    default: return dec == null ? 0 : `0${z(dec)}`;
  }
}

// ------------------------------------------------------------------ cores
const CORES56 = ('000000 ffffff ff0000 00ff00 0000ff ffff00 ff00ff 00ffff 800000 008000 000080 808000 800080 008080 c0c0c0 808080 9999ff 993366 ffffcc ccffff 660066 ff8080 0066cc ccccff 000080 ff00ff ffff00 00ffff '
  + '800080 800000 008080 0000ff 00ccff ccffff ccffcc ffff99 99ccff ff99cc cc99ff ffcc99 3366ff 33cccc 99cc00 ffcc00 ff9900 ff6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333').split(' ').map((c) => `#${c}`);
/** Cores indexadas do Excel: 0–7 repetem 8–15; 64 e 65 são "automática" (texto e fundo). */
export const INDEXADAS = [...CORES56.slice(0, 8), ...CORES56];
export const TEMA_PADRAO = ['#ffffff', '#000000', '#e7e6e6', '#44546a', '#4472c4', '#ed7d31', '#a5a5a5', '#ffc000', '#5b9bd5', '#70ad47', '#0563c1', '#954f72'];

const rgb = (h) => { const n = parseInt(h.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hex = (r, g, b) => `#${[r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('')}`;
// Matiz, luz e saturação em inteiros de 0 a 240, com as mesmas contas do Windows: assim o "tint" dá exatamente as cores do Excel.
const M = 240, I = Math.trunc;
function paraHls([r, g, b]) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, L = I(((mx + mn) * M + 255) / 510);
  if (!d) return [160, L, 0];
  const soma = L <= M / 2 ? mx + mn : 510 - mx - mn, k = (x) => I(((mx - x) * 40 + I(d / 2)) / d);
  const H = r === mx ? k(b) - k(g) : g === mx ? 80 + k(r) - k(b) : 160 + k(g) - k(r);
  return [H < 0 ? H + M : H, L, I((d * M + I(soma / 2)) / soma)];
}
function deHls(H, L, S) {
  if (!S) { const v = L * 255 / M; return hex(v, v, v); }
  const b = L <= M / 2 ? I((L * (M + S) + 120) / M) : L + S - I((L * S + 120) / M), a = 2 * L - b;
  const f = (h) => { h = (h + M) % M; return I(((h < 40 ? a + I(((b - a) * h + 20) / 40) : h < 120 ? b : h < 160 ? a + I(((b - a) * (160 - h) + 20) / 40) : a) * 255 + 120) / M); };
  return hex(f(H + 80), f(H), f(H - 80));
}
/** Clareia (t > 0) ou escurece (t < 0) como o "tint" do Excel. */
export function tom(cor, t) {
  t = Math.round(t * 1000) / 1000;
  if (!t) return cor;
  const [H, L, S] = paraHls(rgb(cor));
  return deHls(H, Math.floor((t < 0 ? L * (1 + t) : L * (1 - t) + M * t) + 1e-6), S);
}
export const mistura = (a, b, k) => { const A = rgb(a), B = rgb(b); return hex(...A.map((x, i) => x + (B[i] - x) * k)); };
/** Cor de fundo clara? (para escolher texto escuro ou claro sobre ela) */
export const claro = (c) => { const m = /^#?([0-9a-f]{6})/i.exec(c || ''); if (!m) return true; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) > 150; };
/** Cor de texto ou borda do arquivo num fundo escuro: mantém o matiz e sobe a luz, para continuar legível. */
export function noEscuro(c) {
  const [H, L, S] = paraHls(rgb(c));
  return L >= 150 ? c : deHls(H, Math.max(L, Math.round(216 - 0.42 * L)), Math.round(S * 0.9));
}

// ------------------------------------------------------------------ fontes
// Aspas simples nos nomes: as pilhas vão dentro de atributos style.
const PILHAS = {
  calibri: 'Calibri, Carlito', carlito: 'Carlito, Calibri', cambria: 'Cambria, Caladea, serif', caladea: 'Caladea, Cambria, serif', 'aptos narrow': "'Aptos Narrow', Calibri", aptos: 'Aptos, Calibri', 'aptos display': "'Aptos Display', Aptos, Calibri",
  'times new roman': "'Times New Roman', Times, serif", georgia: 'Georgia, serif', garamond: "Garamond, 'EB Garamond', 'Times New Roman', serif", 'book antiqua': "'Book Antiqua', Palatino, serif", palatino: "Palatino, 'Palatino Linotype', serif", 'palatino linotype': "'Palatino Linotype', Palatino, serif",
  consolas: 'Consolas, Menlo, monospace', menlo: 'Menlo, Consolas, monospace', 'courier new': "'Courier New', Courier, monospace", 'segoe ui': "'Segoe UI', -apple-system, system-ui", tahoma: 'Tahoma, Verdana, Geneva', 'century gothic': "'Century Gothic', 'Avenir Next', Futura",
  'arial narrow': "'Arial Narrow', 'Helvetica Neue Condensed', Arial", 'helvetica neue': "'Helvetica Neue', Helvetica, Arial", inter: 'Inter, -apple-system, system-ui', 'calibri light': "'Calibri Light', Calibri, Carlito",
};
export const FONTES = ['Calibri', 'Cambria', 'Arial', 'Aptos Narrow', 'Courier New', 'Garamond', 'Georgia', 'Helvetica Neue', 'Menlo', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana'];
export const TAMANHOS = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72];
export const SISTEMA = "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
/** Pilha de fontes CSS para o nome gravado no arquivo. Sem nome, a fonte do sistema. */
export const fonteCSS = (nome) => {
  if (!nome) return SISTEMA;
  const limpo = nome.replace(/["'\\;{}<>&]/g, '');
  const p = PILHAS[limpo.toLowerCase()] || `'${limpo}'`;
  return /serif$|monospace$|system-ui$/.test(p) ? p : `${p}, Arial, sans-serif`;
};
// Altura de uma linha de texto no Excel (px a 100%): é o que define onde as linhas quebradas caem e a altura automática.
const PASSO_CALIBRI = { 6: 11, 7: 12, 8: 15, 9: 16, 10: 17, 11: 20, 12: 21, 13: 23, 14: 25, 15: 26, 16: 28, 18: 31, 20: 35, 22: 38, 24: 42, 26: 45, 28: 48, 36: 62, 48: 82, 72: 123 };
const ALTURA_FONTE = { arial: 1.149, 'times new roman': 1.149, cambria: 1.172, verdana: 1.215, tahoma: 1.207, 'segoe ui': 1.33, 'courier new': 1.133, georgia: 1.136, consolas: 1.171, 'helvetica neue': 1.15 };
export function passo(nome, pt) {
  const n = (nome || '').toLowerCase();
  if (/^(calibri|carlito|aptos|inter)/.test(n)) return PASSO_CALIBRI[pt] || Math.round(1.6276 * pt + 1.4 + pt * 0.05);
  return pt === 10 && n === 'arial' ? 17 : Math.round((ALTURA_FONTE[n] || 1.16) * pt * 4 / 3 + 1.6 + 0.08 * pt);
}

// ------------------------------------------------------------------ estilos
/*
 * Estilo de célula (tudo opcional): b negrito, i itálico, u sublinhado (1 ou 2), tc tachado, ff fonte, fs tamanho (pt), c cor, bg fundo, pad padrão [tipo, cor do fundo],
 * grad degradê {a: ângulo, p: [[posição, cor]]}, al horizontal, va vertical, q quebra de texto, rec recuo, rot rotação, enc encolher, vs sobrescrito/subscrito,
 * br bordas {l, r, t, b, d, e: [estilo, cor]}, nf formato do Excel (código ou número interno), fmt/dec formato do Cais, ul célula desbloqueada.
 * Os objetos são compartilhados e nunca mudam: para alterar, cria-se outro com interna().
 */
const POOL = new Map();
export function interna(st) {
  const k = JSON.stringify(Object.keys(st).sort().map((p) => [p, st[p]]));
  let o = POOL.get(k);
  if (!o) { o = Object.freeze({ ...st }); POOL.set(k, o); }
  return o;
}
export const VAZIO = interna({});
const vazias = new Map();
/** Célula sem valor, só com estilo (uma só por estilo, para economizar memória). */
export const soEstilo = (s) => { let c = vazias.get(s); if (!c) { c = Object.freeze({ s }); vazias.set(s, c); } return c; };

// Peso das bordas: quando duas células vizinhas pedem bordas diferentes na mesma aresta, a mais forte aparece.
export const PESO = { hair: 1, dotted: 2, dashDotDot: 3, dashDot: 4, dashed: 5, thin: 6, mediumDashDotDot: 7, slantDashDot: 8, mediumDashDot: 9, mediumDashed: 10, medium: 11, thick: 12, double: 13 };
export const BORDAS = [['thin', 'Fina'], ['medium', 'Média'], ['thick', 'Grossa'], ['double', 'Dupla'], ['dotted', 'Pontilhada'], ['dashed', 'Tracejada'], ['hair', 'Finíssima']];
