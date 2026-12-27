// Grade das Planilhas: desenha só o trecho visível, com larguras e alturas próprias, mesclagens, bordas, texto que invade as
// vizinhas vazias, painéis congelados (com position: sticky, sem tremer ao rolar) e zoom.
import { h, clamp } from '../../util.js';
import { codigoDe, formatar, geral, fonteCSS, passo, claro, noEscuro, mistura, PESO } from './planilha-formato.js';
import { colName, addr, formatValue, fmtGeneral, Err } from './formulas.js';
import { HW, HH, RH, cel, estiloDe, usado, larguraDe, alturaDe, cruza, mesclaEm, envolver } from './planilha-modelo.js';
import { estiloTabela, iconeSVG } from './planilha-regras.js';

const CH = (r, c) => r * 16384 + c;
const ENT = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (t) => (/[&<>"]/.test(t) ? t.replace(/[&<>"]/g, (c) => ENT[c]) : t);

// ------------------------------------------------------------------ texto
const tela = document.createElement('canvas').getContext('2d');
let medidas = new Map(), ultima = '';
/** Largura de um texto de uma linha (px). */
export function medir(t, fonte) {
  const k = `${fonte}|${t}`;
  let w = medidas.get(k);
  if (w === undefined) { if (medidas.size > 30000) medidas = new Map(); if (ultima !== fonte) { ultima = tela.font = fonte; tela.fontKerning = fonte.includes('-apple-system, B') ? 'auto' : 'none'; } w = tela.measureText(t).width; medidas.set(k, w); }
  return w;
}
export const esquecerMedidas = () => { medidas = new Map(); };
/** Texto que a célula mostra: { t, c: cor do formato, p: partes do formato contábil }. "max" limita os algarismos do formato Geral. */
export function exibir(v, st, nativo, max) {
  if (v instanceof Err) return { t: v.code };
  if (typeof v === 'boolean') return { t: v ? 'VERDADEIRO' : 'FALSO' };
  if (v == null || v === '') return { t: '' };
  if (st.nf != null) return formatar(codigoDe(st.nf), v, max);
  if (typeof v !== 'number') return { t: String(v) };
  if ((st.fmt && st.fmt !== 'auto') || st.dec != null) return { t: formatValue(v, st.fmt, st.dec ?? null) };
  if (!max || (nativo && Number.isInteger(v) && String(Math.abs(v)).length <= Math.min(15, max))) return { t: fmtGeneral(v) };
  return { t: geral(v, Math.min(11, max)) };
}
const sublinhado = (st) => (st.u || st.tc ? `;text-decoration:${st.u ? 'underline' : ''}${st.tc ? ' line-through' : ''}${st.u === 2 ? ' double' : ''}` : '');

/** Fundo CSS de uma célula: cor, degradê ou hachura. */
export function cssFundo(st) {
  if (st.grad) { const p = st.grad.p.map(([k, c]) => `${c} ${Math.round(k * 100)}%`).join(','); return st.grad.c ? `radial-gradient(circle at ${st.grad.c[0] * 100}% ${st.grad.c[2] * 100}%,${p})` : `linear-gradient(${90 + st.grad.a}deg,${p})`; }
  if (!st.pad || /gray|Gray/.test(st.pad[0])) return st.bg;
  const [tipo, a, b] = st.pad, e = /^light/.test(tipo) ? 1 : 2, r = (g) => `repeating-linear-gradient(${g}deg,${a} 0 ${e}px,transparent ${e}px 4px)`;
  return `${/Grid/.test(tipo) ? `${r(0)},${r(90)}` : /Trellis/.test(tipo) ? `${r(45)},${r(-45)}` : r(/Horizontal/.test(tipo) ? 0 : /Vertical/.test(tipo) ? 90 : /Down/.test(tipo) ? 45 : -45)} ${b}`;
}

/** Posição de v numa lista de somas acumuladas: o maior i com lista[i] <= v. */
function busca(lista, v) { let a = 0, b = lista.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (lista[m] <= v) a = m; else b = m - 1; } return a; }
const TRACO = { hair: [1, '1 1'], dotted: [1, '2 2'], dashed: [1, '4 2'], dashDot: [1, '8 3 3 3'], dashDotDot: [1, '8 3 3 3 3 3'], thin: [1], medium: [2], mediumDashed: [2, '9 3'], mediumDashDot: [2, '9 3 3 3'], mediumDashDotDot: [2, '9 3 3 3 3 3'], slantDashDot: [2, '10 2 4 2'], thick: [3], double: [1] };
const FLEX = { left: 'flex-start', center: 'center', right: 'flex-end', top: 'flex-start', bottom: 'flex-end' };

/**
 * scroller: elemento que rola; aba(), livro(): planilha atual; valor(r, c): valor calculado; regras: formatação condicional;
 * escuro(): tema escuro ligado.
 */
export function criarGrade({ scroller, aba, livro, valor, regras, escuro }) {
  // Células e cabeçalhos são <td> e <th> dentro de um <tr> solto: assim o navegador aceita montá-los de uma vez, por texto.
  const P0 = (n) => h(`div.pl-painel.${n}`, h('tr'), h('div')), mm = P0('mm'), tm = P0('tm'), ml = P0('ml'), tt = P0('tt');
  const monta = (el, x) => { el.firstChild.innerHTML = x ? x[0] : ''; el.lastChild.innerHTML = x ? x[1] : ''; };
  const camada = h('div.sp-layer'), sobre = { mm: camada, tm: h('div.pl-sobre'), ml: h('div.pl-sobre'), tt: h('div.pl-sobre') };
  const colunas = h('tr.pl-cab'), colunasFixas = h('tr.pl-cab'), linhasCab = h('tr.pl-cab'), linhasFixas = h('tr.pl-cab');
  const canto = h('div.pl-canto', tt, sobre.tt, linhasFixas, colunasFixas), topo = h('div.pl-topo', tm, sobre.tm, colunas, canto), lado = h('div.pl-lado', ml, sobre.ml, linhasCab);
  const medidor = h('div.pl-medidor'), folha = h('div.sp-grid.pl-folha', mm, camada, topo, lado);
  scroller.append(folha, medidor);

  const G = { xs: [HW, HW], ys: [HH, HH], z: 1, hw: HW, hh: HH, nl: 1, nc: 1, fl: 0, fc: 0 };
  let atual = null, fontes = new Map(), memoTab = new Map(), chaveFontes = '';
  const nativo = () => !livro().font;

  /** Refaz as somas de larguras e alturas (depois de mudar tamanhos, linhas, zoom ou a janela). */
  function medirFolha() {
    const s = aba(), u = usado(s), z = (s.zoom || 100) / 100;
    s.nrows = Math.max(s.nrows, 100, u.r + 30); s.ncols = Math.max(s.ncols, 26, u.c + 3);
    const nl = s.fimLin ? Math.max(s.fimLin, u.r + 1) : s.nrows, nc = s.resto?.o ? Math.max(s.resto.de, u.c + 1) : s.ncols;
    const hw = s.semCab ? 0 : Math.max(HW, String(nl).length * 7 + 12), hh = s.semCab ? 0 : HH, xs = new Array(nc + 1), ys = new Array(nl + 1);
    xs[0] = hw; for (let c = 0; c < nc; c++) { const w = larguraDe(s, c); xs[c + 1] = xs[c] + (w && Math.max(1, Math.round(w * z))); }
    ys[0] = hh; for (let r = 0; r < nl; r++) { const w = alturaDe(s, r); ys[r + 1] = ys[r] + (w && Math.max(1, Math.round(w * z))); }
    // painéis congelados que tomariam quase toda a janela (celular) ficam soltos
    const vw = scroller.clientWidth || 600, vh = scroller.clientHeight || 400, fl = Math.min(s.fz?.[0] || 0, nl - 1), fc = Math.min(s.fz?.[1] || 0, nc - 1);
    Object.assign(G, { xs, ys, z, hw, hh, nl, nc, fl: ys[fl] - hh > vh * 0.62 ? 0 : fl, fc: xs[fc] - hw > vw * 0.62 ? 0 : fc });
    const obj = [...s.charts, ...s.imgs], px = (v, o, n) => (v - o) * z + n;
    const W = Math.max(xs[nc] + 60, ...obj.map((o) => px(o.x + o.w, HW, hw) + 40)), H = Math.max(ys[nl] + 40, ...obj.map((o) => px(o.y + o.h, HH, hh) + 40));
    const x0 = xs[G.fc], y0 = ys[G.fl];
    Object.assign(folha.style, { width: `${W}px`, height: `${H}px` });
    topo.style.height = `${y0}px`; canto.style.width = `${x0}px`;
    Object.assign(lado.style, { width: `${x0}px`, height: `${H - y0}px` });
    folha.classList.toggle('fixa-l', G.fl > 0); folha.classList.toggle('fixa-c', G.fc > 0); folha.classList.toggle('xl', !nativo()); medidor.classList.toggle('xl', !nativo());
    const k = `${z}|${livro().font?.n}|${livro().font?.sz}|${escuro()}`;
    if (k !== chaveFontes) { chaveFontes = k; fontes = new Map(); }
    memoTab = new Map();
    atual = null;
  }

  function fonteDe(st) {
    const ch = `${st.ff}|${st.fs}|${st.b}|${st.i}|${st.u}|${st.tc}|${st.vs}`; let f = fontes.get(ch); if (f) return f;
    const base = livro().font, nome = st.ff || base?.n, pt = st.fs || base?.sz || 10, px = Math.round(pt * 4 / 3 * G.z * (st.vs ? 0.7 : 1) * 100) / 100;
    f = { px, lh: passo(nome, pt) * G.z, fam: fonteCSS(nome), peso: `${st.i ? 'italic ' : ''}${st.b ? '700 ' : ''}` };
    f.css = `${f.peso}${px}px ${f.fam}`; f.dig = medir('0', f.css); f.deco = sublinhado(st);
    fontes.set(ch, f);
    return f;
  }
  /** Estilo final da célula: o dela, por cima do da tabela e por baixo das regras condicionais. */
  function final(P, r, c) {
    const k = CH(r, c); let f = P.est.get(k); if (f) return f;
    const s = P.s, st = estiloDe(s, r, c), tab = s.tabs ? estiloTabela(livro(), s, r, c, memoTab) : null, cf = s.cf ? regras.de(r, c) : null;
    if (!tab && !cf) f = { st };
    else {
      const n = { ...tab, ...st, ...cf?.s };
      if (cf?.s.bg) { delete n.pad; delete n.grad; }
      if (tab?.br || cf?.s.br) n.br = { ...tab?.br, ...st.br, ...cf?.s.br };
      f = { st: n, cf };
    }
    P.est.set(k, f);
    return f;
  }
  function corDe(st, secao) {
    const c = secao || st.c;
    if (c) return !st.bg && escuro() ? noEscuro(c) : c;
    return st.bg ? (nativo() && !claro(st.bg) ? '#fff' : nativo() ? '#1d1d1f' : '#000') : '';
  }

  // ---------------------------------------------------------------- células
  const vazia = (P, r, c) => { const x = P.s.lin[r]?.[c]; return (!x || !('v' in x) || x.v === '') && !P.cob.has(CH(r, c)); };
  function texto(P, r, c, W, H, x, st, mescla, icone) {
    const v = valor(r, c); if (v === '' || v == null || (v === 0 && P.s.semZeros)) return '';
    const z = G.z, F = fonteDe(st), ehNum = typeof v === 'number', ehTxt = typeof v === 'string', nat = nativo();
    const pe = (nat ? 5 : 2) * z, pd = (nat ? 5 : 3) * z;
    let { t, c: secao, p } = exibir(v, st, nat, ehNum ? Math.max(1, Math.floor((W - pe - pd + 2) / F.dig)) : 0);
    let al = st.al || (ehTxt ? 'left' : ehNum ? 'right' : 'center');
    const rot = st.rot || 0, quebra = !rot && !ehNum && (st.q || al === 'justify' || al === 'distributed'), va = st.va || (nat ? 'center' : 'bottom');
    let L = 0, R = W, html = null, css = '';
    if (t && !quebra && t.includes('\n')) t = t.replace(/\n/g, '');
    const recuo = (st.rec || 0) * 9 * z, util = W - pe - pd - recuo, rico = x.rt && v === x.v;
    const larg = () => { if (!rico) return medir(t, F.css); let i = 0, w = 0; for (const [n, q] of x.rt) w += medir(v.slice(i, i += n), q ? fonteDe(q).css : F.css); return w; };
    if (ehNum && !rot) {
      if (t == null || (!st.enc && medir(p ? p[0] + p[2] : t, F.css) > W - 2 * z)) { t = '#'.repeat(Math.max(1, Math.floor((W - 2) / medir('#', F.css)))); p = null; secao = null; al = 'left'; }
      else if (p) html = `<span>${esc(p[0])}</span><span style="flex:1;overflow:hidden">${p[1] === ' ' ? '' : esc(p[1].repeat(200))}</span><span>${esc(p[2])}</span>`;
    }
    if (st.enc && !quebra && !p) { const w = medir(t, F.css); if (w > util) css = `;font-size:${Math.max(4, F.px * util / w).toFixed(2)}px`; }
    if (al === 'fill') { const w = medir(t, F.css); if (w && w < util) t = t.repeat(Math.max(1, Math.floor(util / w))); al = 'left'; }
    if (al === 'centerContinuous') { // centraliza na seleção: junta as vizinhas vazias com o mesmo alinhamento
      for (let k = c + 1; k < G.nc && vazia(P, r, k) && estiloDe(P.s, r, k).al === 'centerContinuous'; k++) { R += G.xs[k + 1] - G.xs[k]; P.semLinha.add(CH(r, k - 1)); }
      al = 'center';
    } else if (ehTxt && !quebra && !rot && !mescla && !st.enc && (rico || t.length * F.px > util)) { // texto comprido invade as vizinhas vazias
      const falta = larg() + 1 - util;
      const anda = (d, quer) => { let soma = 0; for (let k = c + d; quer > soma && k >= 0 && k < G.nc && vazia(P, r, k); k += d) { soma += G.xs[k + 1] - G.xs[k]; P.semLinha.add(CH(r, d > 0 ? k - 1 : k)); } return soma; };
      if (falta > 0) { if (al === 'left') R += anda(1, falta); else if (al === 'right') L -= anda(-1, falta); else if (al === 'center') { R += anda(1, falta / 2); L -= anda(-1, falta / 2); } }
    }
    if (html == null) html = rico ? trechos(x.rt, v, quebra) : esc(t);
    const cor = corDe(st, secao);
    css = `left:${L}px;width:${R - L}px;font:${F.peso}${F.px}px/${F.lh}px ${F.fam}${css}${cor ? `;color:${cor}` : ''}${F.deco}`;
    if (rot) return girado(html, t, rot, st, al, va, css, F, W, H);
    // centralizado que invade as vizinhas continua centrado na própria célula
    if (al === 'center' && (L || R !== W)) return `<div class="t${va === 'center' ? ' vc' : va === 'top' ? ' vt' : ''}" style="${css}"><span style="position:relative;left:${W / 2 - L}px;transform:translateX(-50%)">${html}</span></div>`;
    css += `;padding:0 ${pd + (al === 'right' || al === 'distributed' ? recuo : 0)}px 0 ${pe + (al === 'left' || al === 'distributed' ? recuo : 0) + (icone ? F.lh : 0)}px`;
    const cls = `t${quebra ? ' q' : ''}${al === 'center' ? ' ac' : al === 'right' ? ' ar' : al === 'justify' ? ' aj' : al === 'distributed' ? ' ad' : ''}${va === 'center' || va === 'distributed' ? ' vc' : va === 'top' || va === 'justify' ? ' vt' : ''}`;
    return `<div class="${cls}" style="${css}">${x.rt && !p ? `<span>${html}</span>` : html}</div>`;
  }
  /** Trechos com formatação própria dentro do texto da célula. */
  function trechos(rt, v, quebra) {
    let i = 0, out = '';
    for (const [n, st] of rt) {
      let t = v.slice(i, i + n); i += n;
      if (!quebra) t = t.replace(/\n/g, '');
      if (!st) { out += esc(t); continue; }
      const F = fonteDe(st), c = st.c ? (escuro() ? noEscuro(st.c) : st.c) : '';
      out += `<span style="font-family:${esc(F.fam)};font-size:${F.px}px;font-weight:${st.b ? 700 : 400};font-style:${st.i ? 'italic' : 'normal'}${c ? `;color:${c}` : ''}${F.deco}${st.vs ? `;line-height:0;vertical-align:${st.vs === 'subscript' ? 'sub' : 'super'}` : ''}">${esc(t)}</span>`;
    }
    return out + esc(v.slice(i));
  }
  function girado(html, t, rot, st, al, va, css, F, W, H) {
    const h0 = st.al ? FLEX[al] || 'center' : 'center', v0 = FLEX[va] || 'center';
    if (rot === 255) return `<div class="t ac" style="${css};align-items:${v0};justify-content:${h0}"><span>${[...t].map(esc).join('<br>')}</span></div>`;
    const g = rot > 90 ? 90 - rot : rot, inv = { 'flex-start': 'flex-end', 'flex-end': 'flex-start', center: 'center' };
    if (Math.abs(g) === 90) return `<div class="t${st.q ? ' q' : ''}" style="${css};writing-mode:vertical-rl;${g > 0 ? `transform:rotate(180deg);justify-content:${inv[v0]};align-items:${h0}` : `justify-content:${v0};align-items:${inv[h0]}`};padding:3px 0"><span>${html}</span></div>`;
// outros ângulos: gira em torno do centro da caixa que o texto ocupa, encostada onde o alinhamento manda
    const a = Math.abs(g) * Math.PI / 180, w = medir(t, F.css), lw = w * Math.cos(a) + F.lh * Math.sin(a), lh = w * Math.sin(a) + F.lh * Math.cos(a), em = (modo, tam, total) => (modo === 'center' ? total / 2 : modo === 'flex-end' ? total - tam / 2 - 1 : tam / 2 + 1);
    return `<div class="t" style="${css};overflow:visible"><span style="position:absolute;left:${em(st.al ? h0 : 'flex-start', lw, W)}px;top:${em(v0, lh, H)}px;transform:translate(-50%,-50%) rotate(${-g}deg)">${html}</span></div>`;
  }
  function celula(P, r, c, W, H, mescla) {
    const s = P.s, x = cel(s, r, c), { st, cf } = final(P, r, c), nota = s.notas?.[addr(r, c)], filtro = P.filtros && temFiltro(s, r, c);
    let out = `<td data-r="${r}" data-c="${c}"${nota ? ` class="n" title="${esc(nota)}"` : ''} style="left:${G.xs[c]}px;top:${G.ys[r] - P.dy}px;width:${W}px;height:${H}px${st.bg ? `;background:${cssFundo(st)}` : ''}">`;
    if (cf?.barra) { const b = cf.barra; out += `<i class="pl-barra" style="width:${(b.p * 100).toFixed(1)}%;background:${b.chapado ? b.c : `linear-gradient(90deg,${b.c},${b.c}22);box-shadow:inset 0 0 0 1px ${b.c}`}"></i>`; }
    if (cf?.icone) out += `<i class="pl-icone" style="width:${14 * G.z}px;height:${14 * G.z}px">${iconeSVG(cf.icone)}</i>`;
    if (x && 'v' in x && !cf?.sem) out += texto(P, r, c, W, H, x, st, mescla, cf?.icone);
    if (filtro) out += `<b class="pl-filtro${filtro === 2 ? ' on' : ''}" data-filtro="1"></b>`;
    return `${out}</td>`;
  }
  /** Texto de uma célula fora da janela (à esquerda ou à direita) que aparece dentro dela. */
  function deFora(P, r) {
    const l = P.s.lin[r]; if (!l) return '';
    let out = '';
    const tenta = (k, serve) => { const x = l[k], v = x && 'v' in x ? valor(r, k) : ''; if (typeof v !== 'string' || !v || (P.s.merges.length && mesclaEm(P.s, r, k))) return; const { st } = final(P, r, k), W = G.xs[k + 1] - G.xs[k]; if (!W || !serve(st.al || 'left')) return; out += `<td class="fora" style="left:${G.xs[k]}px;top:${G.ys[r] - P.dy}px;width:${W}px;height:${G.ys[r + 1] - G.ys[r]}px">${texto(P, r, k, W, G.ys[r + 1] - G.ys[r], x, st, null)}</td>`; };
    let a = P.c0 - 1; while (a >= 0 && !(l[a] && 'v' in l[a])) a--;
    if (a >= 0) tenta(a, (al) => al === 'left' || al === 'center' || al === 'centerContinuous');
    let b = P.c1 + 1; while (b < l.length && !(l[b] && 'v' in l[b])) b++;
    if (b < l.length && b < G.nc) tenta(b, (al) => al === 'right' || al === 'center');
    return out;
  }
  const temFiltro = (s, r, c) => {
    const f = s.filtro; if (f && r === f.a[0] && c >= f.a[1] && c <= f.a[3]) { const x = f.cols[c - f.a[1]]; return x?.semBotao ? 0 : x?.v || x?.x ? 2 : 1; }
    const t = s.tabs?.find((y) => y.cab && y.filtro && r === y.a[0] && c >= y.a[1] && c <= y.a[3]); if (!t) return 0;
    const x = t.filtro[c - t.a[1]]; return x?.semBotao ? 0 : x?.v || x?.x ? 2 : 1;
  };

  // ---------------------------------------------------------------- linhas de grade e bordas (um SVG por painel)
  function linhas(P) {
    const { xs, ys, nl, nc } = G, s = P.s, mapa = new Map(), cv = [], rv = [], dark = escuro();
    for (let c = P.c0; c <= P.c1; c++) if (xs[c + 1] > xs[c]) cv.push(c);
    for (let r = P.r0; r <= P.r1; r++) if (ys[r + 1] > ys[r]) rv.push(r);
    if (!cv.length || !rv.length) return '';
    const prox = (l, i, n) => { i++; while (i < n && l[i + 1] === l[i]) i++; return i < n ? i : -1; };
    const borda = (f, k) => { const b = f?.st.br?.[k]; return b && [b[0], b[1] ? (dark && !f.st.bg ? mistura(noEscuro(b[1]), '#1e1e1e', 0.35) : b[1]) : 'var(--pl-borda)']; };
    const fundo = (r, c, f) => { const m = P.cob.get(CH(r, c)); return (m ? final(P, m[0], m[1]) : f).st.bg; };
    const forte = (a, b) => (!a ? b : !b ? a : PESO[b[0]] > PESO[a[0]] ? b : a);
    const risca = (k, vert, pos, de, ate) => {
      const [tipo, cor] = k === 'g' ? ['thin', 'var(--sp-line)'] : k.split('|'), e = TRACO[tipo] || TRACO.thin, at = tipo === 'double' ? [-1.5, 0.5] : [e[0] === 2 ? -1 : -0.5];
      const ini = k === 'g' ? de : de - 1; // as bordas se encontram nos cantos; a grade não entra na célula vizinha, que pode ter fundo
      const d = at.map((o) => (vert ? `M${pos + o} ${ini}V${ate}` : `M${ini} ${pos + o}H${ate}`)).join('');
      const ch = k === 'g' ? 'g' : `${tipo}|${cor}`, m = mapa.get(ch) || { e, cor, d: '', g: k === 'g' }; m.d += d; mapa.set(ch, m);
    };
    /** Percorre as arestas de uma direção juntando trechos iguais. */
    const varre = (fixos, moveis, vert) => {
      const F = vert ? xs : ys, M = vert ? ys : xs, n = vert ? nc : nl;
      const testa = (i, j, k) => { // aresta depois de i (ou antes dele, se j < 0)
        const [r, c] = vert ? [k, i] : [i, k], a = final(P, r, c);
        const mA = P.cob.get(CH(r, c));
        if (j === null) { const b0 = borda(a, vert ? 'l' : 't'); return b0 && `${b0[0]}|${b0[1]}`; }
        const [r2, c2] = vert ? [k, j] : [j, k], b = j < 0 ? null : final(P, r2, c2);
        if (mA && j >= 0 && r2 <= mA[2] && c2 <= mA[3]) return null;
        const x = forte(borda(a, vert ? 'r' : 'b'), b && borda(b, vert ? 'l' : 't'));
        if (x) return `${x[0]}|${x[1]}`;
        if (s.semGrade || fundo(r, c, a) || (b && fundo(r2, c2, b)) || (vert && P.semLinha.has(CH(r, c)))) return null;
        return 'g';
      };
      const passa = (i, j, pos) => { let ini = 0, atualK = null; for (const k of moveis) { const t = testa(i, j, k); if (t !== atualK) { if (atualK) risca(atualK, vert, pos, ini, M[k]); atualK = t; ini = M[k]; } } if (atualK) { const u = moveis[moveis.length - 1]; risca(atualK, vert, pos, ini, M[u + 1]); } };
      if (fixos[0] === 0) passa(0, null, F[0] + 1);
      for (const i of fixos) passa(i, prox(F, i, n), F[i + 1]);
    };
    varre(cv, rv, true); varre(rv, cv, false);
    let diag = '';
    for (const [k, f] of P.est) { const d = f.st.br?.d; if (!d) continue; const r = Math.floor(k / 16384), c = k % 16384, m = P.cob.get(k) || [r, c, r, c]; if (r !== m[0] || c !== m[1]) continue; const X0 = xs[c], Y0 = ys[r], X1 = xs[m[3] + 1], Y1 = ys[m[2] + 1], q = borda(f, 'd'); diag += `<path d="${f.st.br.dd.includes('d') ? `M${X0} ${Y0}L${X1} ${Y1}` : ''}${f.st.br.dd.includes('u') ? `M${X0} ${Y1}L${X1} ${Y0}` : ''}" style="stroke:${q[1]}" stroke-width="${TRACO[d[0]]?.[0] || 1}"/>`; }
    const x0 = xs[cv[0]] - 2, y0 = ys[rv[0]] - 2, w = xs[cv[cv.length - 1] + 1] - x0 + 2, hh = ys[rv[rv.length - 1] + 1] - y0 + 2;
    const ordem = [...mapa.values()].sort((a, b) => (b.g ? 1 : 0) - (a.g ? 1 : 0) || a.e[0] - b.e[0]);
    return `<svg class="pl-linhas" width="${w}" height="${hh}" style="left:${x0}px;top:${y0 - P.dy}px"><g transform="translate(${-x0} ${-y0})">${ordem.map((m) => `<path d="${m.d}" style="stroke:${m.cor}" stroke-width="${m.e[0]}"${m.e[1] ? ` stroke-dasharray="${m.e[1]}"` : ''}/>`).join('')}<g shape-rendering="auto">${diag}</g></g></svg>`;
  }

  function painel(r0, c0, r1, c1, dy) {
    const s = aba(), { xs, ys } = G, ms = s.merges.filter((m) => cruza(m, [r0, c0, r1, c1])), cob = new Map();
    for (const m of ms) for (let r = Math.max(m[0], r0); r <= Math.min(m[2], r1); r++) for (let c = Math.max(m[1], c0); c <= Math.min(m[3], c1); c++) cob.set(CH(r, c), m);
    const P = { s, r0, c0, r1, c1, dy, cob, est: new Map(), semLinha: new Set(), filtros: !!(s.filtro || s.tabs) }, out = [];
    for (let r = r0; r <= r1; r++) {
      const H = ys[r + 1] - ys[r]; if (!H) continue;
      for (let c = c0; c <= c1; c++) { const W = xs[c + 1] - xs[c]; if (W && !cob.has(CH(r, c))) out.push(celula(P, r, c, W, H, null)); }
      out.push(deFora(P, r));
    }
    for (const m of ms) { const W = xs[Math.min(G.nc, m[3] + 1)] - xs[m[1]], H = ys[Math.min(G.nl, m[2] + 1)] - ys[m[0]]; if (W && H) out.push(celula(P, m[0], m[1], W, H, m)); }
    return [out.join(''), linhas(P)];
  }
  const salto = (l, i) => (i > 0 && l[i] === l[i - 1] ? ' salto' : '');
  const cabCols = (a, b) => { let o = ''; for (let c = a; c <= b; c++) { const w = G.xs[c + 1] - G.xs[c]; if (w) o += `<th data-c="${c}" class="${salto(G.xs, c)}" style="left:${G.xs[c]}px;width:${w}px;height:${G.hh}px">${w > 9 ? colName(c) : ''}<span class="sp-rz" data-c="${c}"></span></th>`; } return o; };
  const cabLins = (a, b, dy) => { let o = ''; for (let r = a; r <= b; r++) { const w = G.ys[r + 1] - G.ys[r]; if (w) o += `<th class="sp-rh${salto(G.ys, r)}" data-r="${r}" style="top:${G.ys[r] - dy}px;height:${w}px;width:${G.hw}px">${w > 7 ? r + 1 : ''}<span class="pl-ra" data-r="${r}"></span></th>`; } return o; };

  function janela(folga, lados = folga) {
    const { xs, ys, fl, fc, nl, nc } = G, vw = scroller.clientWidth || 600, vh = scroller.clientHeight || 400, x = scroller.scrollLeft, y = scroller.scrollTop;
    return [Math.max(fl, busca(ys, y + ys[fl] - folga)), Math.max(fc, busca(xs, x + xs[fc] - lados)), Math.min(nl - 1, busca(ys, y + vh + folga)), Math.min(nc - 1, busca(xs, x + vw + lados))];
  }
  /** Desenha o trecho visível. Sem "forca", só se a rolagem passou do que já está desenhado. Devolve true se desenhou. */
  function desenhar(forca = false) {
    if (!forca && atual) { const p = janela(60, 20); if (p[0] >= atual[0] && p[1] >= atual[1] && p[2] <= atual[2] && p[3] <= atual[3]) return false; }
    const { fl, fc, ys, hw, hh } = G, [r0, c0, r1, c1] = atual = janela(Math.max(240, (scroller.clientHeight || 400) * 0.5), 160), dy = ys[fl];
    monta(mm, painel(r0, c0, r1, c1, 0));
    monta(tm, fl && painel(0, c0, fl - 1, c1, 0));
    monta(ml, fc && painel(r0, 0, r1, fc - 1, dy));
    monta(tt, fl && fc && painel(0, 0, fl - 1, fc - 1, 0));
    colunas.innerHTML = hh ? cabCols(c0, c1) : '';
    linhasCab.innerHTML = hw ? cabLins(r0, r1, dy) : '';
    colunasFixas.innerHTML = (hh && hw ? `<th class="sp-corner" style="width:${hw}px;height:${hh}px"></th>` : '') + (fc && hh ? cabCols(0, fc - 1) : '');
    linhasFixas.innerHTML = fl && hw ? cabLins(0, fl - 1, 0) : '';
    return true;
  }

  // ---------------------------------------------------------------- posições
  const painelDe = (r, c) => `${r < G.fl ? 't' : 'm'}${c < G.fc ? (r < G.fl ? 't' : 'l') : 'm'}`;
  /** Linha e coluna sob um ponto da tela, com a zona (cel, col, lin, canto). */
  function em(cx, cy) {
    const b = scroller.getBoundingClientRect(), x = cx - b.left - scroller.clientLeft, y = cy - b.top - scroller.clientTop, { xs, ys, hw, hh, fl, fc, nl, nc } = G;
    return { zona: y < hh ? (x < hw ? 'canto' : 'col') : x < hw ? 'lin' : 'cel', c: clamp(busca(xs, x < xs[fc] ? Math.max(hw, x) : x + scroller.scrollLeft), 0, nc - 1), r: clamp(busca(ys, y < ys[fl] ? Math.max(hh, y) : y + scroller.scrollTop), 0, nl - 1) };
  }
  /** Retângulo de uma área [r0, c0, r1, c1] na folha (px, com zoom e cabeçalhos). */
  function caixa([r0, c0, r1, c1]) { const { xs, ys, nl, nc } = G, x = xs[Math.min(c0, nc)], y = ys[Math.min(r0, nl)]; return { x, y, w: xs[Math.min(c1, nc - 1) + 1] - x, h: ys[Math.min(r1, nl - 1) + 1] - y }; }
  function rolarAte(r, c) {
    const s = aba(), m = mesclaEm(s, r, c), { x, y, w, h: alt } = caixa(m || [r, c, r, c]), fx = G.xs[G.fc], fy = G.ys[G.fl], vw = scroller.clientWidth, vh = scroller.clientHeight;
    if (r >= G.fl) { if (y < scroller.scrollTop + fy || alt > vh - fy) scroller.scrollTop = y - fy; else if (y + alt > scroller.scrollTop + vh) scroller.scrollTop = y + alt - vh; }
    if (c >= G.fc) { if (x < scroller.scrollLeft + fx || w > vw - fx) scroller.scrollLeft = x - fx; else if (x + w > scroller.scrollLeft + vw) scroller.scrollLeft = x + w - vw; }
  }

  // ---------------------------------------------------------------- tamanhos automáticos
  const fonte100 = (st) => { const b = livro().font, n = st.ff || b?.n, pt = st.fs || b?.sz || 10; return { css: `${st.i ? 'italic ' : ''}${st.b ? '700 ' : ''}${pt * 4 / 3}px ${fonteCSS(n)}`, lh: passo(n, pt), n, pt }; };
  /** Altura automática das linhas pedidas (ou de todas as que não trazem altura): maior fonte e texto quebrado. Devolve true se algo mudou. */
  function ajustarAlturas(quais = null) {
    const s = aba(), nat = nativo(), base = s.dh ?? RH, folga = nat ? 6 : 0, pad = nat ? 10 : 5, alt = new Map(), mede = [], cache = new Map();
    const F = (st) => { let f = cache.get(st); if (!f) { f = fonte100(st); cache.set(st, f); } return f; };
    const umaLinha = (r) => {
      let a = base;
      s.lin[r]?.forEach((y, c) => {
        if (!y || !('v' in y) || y.v === '' || s.colA[c]?.o) return;
        const st = y.s || estiloDe(s, r, c), f = F(st), rtMax = y.rt ? Math.max(...y.rt.map((t) => (t[1] ? F(t[1]).lh : 0))) : 0, um = Math.max(f.lh, rtMax);
        const quebra = st.q || st.al === 'justify' || st.al === 'distributed';
        if (um + folga <= a && !quebra && !st.rot) return;
        const m = s.merges.length && mesclaEm(s, r, c); if (m && m[0] !== m[2]) return;
        if (um + folga > a) a = um + folga;
        if (m) return; // mesclada na horizontal conta pela fonte, mas não pelo texto quebrado (como no Excel)
        const v = quebra || st.rot ? valor(r, c) : '';
        if (typeof v !== 'string' || !v) return;
        if (st.rot && st.rot !== 255) { const g = Math.abs(st.rot > 90 ? 90 - st.rot : st.rot) * Math.PI / 180, w = medir(v.replace(/\n/g, ' '), f.css); a = Math.max(a, Math.round(w * Math.sin(g) + um * Math.cos(g)) + 8); return; }
        const w = larguraDe(s, c) - pad - (st.rec || 0) * 9;
        if (v.includes('\n') || (v.length * f.pt > w && medir(v, f.css) + 2 > w)) mede.push([r, `<div class="t q" style="width:${Math.max(8, w)}px;font:${f.css.replace(/px /, `px/${f.lh}px `)}">${y.rt ? `<span>${trechos100(y.rt, v)}</span>` : esc(v)}</div>`]);
      });
      alt.set(r, a);
    };
    const trechos100 = (rt, v) => { let i = 0; return rt.map(([n, st]) => { const t = esc(v.slice(i, i += n)); if (!st) return t; const f = fonte100(st); return `<span style="font:${f.css.replace(/px /, `px/${f.lh}px `)}">${t}</span>`; }).join(''); };
    if (quais) quais.forEach(umaLinha); else s.lin.forEach((l, r) => { if (l && s.rows[r]?.h == null) umaLinha(r); });
    for (let i = 0; i < mede.length; i += 2000) {
      const lote = mede.slice(i, i + 2000);
      medidor.innerHTML = lote.map((x) => x[1]).join('');
      lote.forEach(([r], k) => { const a = medidor.children[k].offsetHeight + folga; if (a > alt.get(r)) alt.set(r, a); });
    }
    medidor.replaceChildren();
    let mudou = false;
    for (const [r, a0] of alt) {
      const a = Math.min(546, Math.round(a0)), x = s.rows[r], antes = x?.h ?? base;
      if (a === antes && (x?.h == null || x.a)) continue;
      const { h: _h, a: _a, ...resto } = x || {};
      if (a === base) { if (Object.keys(resto).length) s.rows[r] = resto; else delete s.rows[r]; } else s.rows[r] = { ...resto, h: a, a: 1 };
      if (a !== antes) mudou = true;
    }
    return mudou;
  }
  /** Largura (px a 100%) que mostra inteiro o texto da coluna. */
  function larguraIdeal(c) {
    const s = aba(), nat = nativo(); let w = 0, n = 0;
    for (let r = 0; r < s.lin.length && n < 20000; r++) {
      const x = s.lin[r]?.[c]; if (!x || !('v' in x) || (s.merges.length && mesclaEm(s, r, c))) continue;
      n++;
      const st = x.s || estiloDe(s, r, c), f = fonte100(st), t = exibir(valor(r, c), st, nat, 11).t || '';
      for (const l of t.split('\n')) w = Math.max(w, medir(l, f.css) + (st.rec || 0) * 9);
    }
    return w ? Math.min(800, Math.ceil(w + (nat ? 14 : 7))) : s.dw ?? 100;
  }

  return { G, folha, camada, sobre, medirFolha, desenhar, em, caixa, rolarAte, painelDe, ajustarAlturas, larguraIdeal, fonteDe, corDe, estiloFinal: (r, c) => final({ s: aba(), est: new Map() }, r, c).st, envolver: (a) => envolver(aba(), a) };
}
