// Mapa Mental — tema central com ramos coloridos, editado direto no desenho.
// Arquivo .wosmm ou .mindmap do PMOS (jsMind "node_tree"): { meta, format, data: { id, topic, expanded, direction, children } }.
// A cor escolhida vai em "background-color"/"foreground-color" e a imagem dentro do topic, como o PMOS grava.
// Só do Cais, na chave "cais": nota, tarefa e cor automática do ramo; no arquivo, a disposição e o estilo das linhas.
import { h, svgEl, clamp, pickFiles } from '../../util.js';
import { wm } from '../../wm.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, novoId } from './kit.js';
import { group, escHTML, ico, entregar, dataURL, notify } from '../escritorio/comum.js';
import { IC, areaAuto, aviso, busca, encher, estiloComum, estreita, historico, ib, marca, menuEditar, nomeDoc, paleta, plural, segmentos, semAcento, teclas, topoDetalhes } from './kanban.js';
import { areaViva, estiloLista, folha, hojeExtenso, painel } from './5w2h.js';

// ================================================================= peças de desenho usadas também por Ishikawa, SIPOC e Pareto
export const FONTE = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', 'Segoe UI', Arial, sans-serif";
export const TEMA = {
  claro: { escuro: false, fundo: '#ffffff', tinta: '#1d1d1f', tinta2: '#6e6e73', linha: '#d1d1d6', forte: '#1d1d1f', sobreForte: '#ffffff' },
  escuro: { escuro: true, fundo: '#1e1e1e', tinta: '#f2f2f7', tinta2: '#a1a1a6', linha: '#48484a', forte: '#f2f2f7', sobreForte: '#1d1d1f' },
};
export const RAMOS = ['#007aff', '#ff9500', '#34c759', '#af52de', '#ff2d55', '#30b0c7', '#5856d6', '#a2845e', '#ff3b30', '#ffcc00'];
const CURVA = (t) => 1 - (1 - t) ** 3, N = (v) => +v.toFixed(1);
const rgb = (c) => { const s = /^#[0-9a-f]{3}$/i.test(c) ? `#${[...c.slice(1)].map((x) => x + x).join('')}` : c; return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)); };
/** Mistura a cor a com b (k de 0 a 1 = quanto de b). */
export const mistura = (a, b, k) => { const x = rgb(a), y = rgb(b); return `#${x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
export const contraste = (fundo) => { const [r, g, b] = rgb(fundo); return r * .299 + g * .587 + b * .114 > 172 ? '#1d1d1f' : '#ffffff'; };
/** Cor aceita em atributos SVG e em <input type=color>; o resto vira null. */
export const corOk = (c) => (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(String(c || '').trim()) ? String(c).trim() : null);

const lona = document.createElement('canvas').getContext('2d');
export function largura(texto, px, peso = 400) { lona.font = `${peso} ${px}px ${FONTE}`; return lona.measureText(texto).width; }
/** Quebra o texto em linhas que cabem em max; palavra maior que a caixa é partida. */
export function quebrar(texto, max, px, peso) {
  const linhas = [], cabe = (s) => largura(s.trimEnd(), px, peso) <= max;
  for (const par of String(texto ?? '').split('\n')) {
    let l = '';
    for (const p of par.match(/\S+\s*/g) || ['']) {
      if (l && !cabe(l + p)) { linhas.push(l.trimEnd()); l = p; } else l += p;
      while (l.trimEnd().length > 1 && !cabe(l)) { let n = l.length - 1; while (n > 1 && !cabe(l.slice(0, n))) n--; linhas.push(l.slice(0, n)); l = l.slice(n); }
    }
    linhas.push(l.trimEnd());
  }
  return { linhas, w: Math.max(0, ...linhas.map((l) => largura(l, px, peso))) };
}
/** Texto em várias linhas; y é o topo do bloco e lh a altura de cada linha. */
export const textoSVG = (linhas, x, y, { px, peso = 400, lh = px * 1.35, cor, ancora = 'start', extra = '' }) => `<text font-size="${px}" font-weight="${peso}" fill="${cor}" text-anchor="${ancora}" ${extra}>${linhas.map((l, i) => `<tspan x="${N(x)}" y="${N(y + lh * (i + .5) + px * .355)}">${escHTML(l)}</tspan>`).join('')}</text>`;

/** Traçado dos fios. c: curva lateral; r: sai do centro; u: curva que vira sublinhado; v: curva para baixo; e/f: cotovelo lateral/para baixo; l: linha quebrada. */
export function caminho(t, p) {
  const [x1, y1, x2, y2, x3] = p, dx = x2 - x1, dy = y2 - y1;
  if (t === 'l') return p.reduce((s, v, i) => s + (i % 2 ? ` ${N(v)}` : `${i ? 'L' : 'M'}${N(v)}`), '');
  if (t === 'r') return `M${N(x1)} ${N(y1)}C${N(x1 + dx * .42)} ${N(y1)} ${N(x1 + dx * .36)} ${N(y2)} ${N(x2)} ${N(y2)}`;
  if (t === 'v') return `M${N(x1)} ${N(y1)}C${N(x1)} ${N(y1 + dy * .5)} ${N(x2)} ${N(y1 + dy * .5)} ${N(x2)} ${N(y2)}`;
  if (t === 'e' || t === 'f') {
    const deitado = t === 'e', q = Math.min(9, Math.abs(dx) / 2, Math.abs(dy) / 2), sx = Math.sign(dx) * q, sy = Math.sign(dy) * q, m = deitado ? x2 - Math.sign(dx) * Math.min(20, Math.abs(dx) / 2) : y2 - Math.sign(dy) * Math.min(18, Math.abs(dy) / 2);
    return deitado ? `M${N(x1)} ${N(y1)}H${N(m - sx)}Q${N(m)} ${N(y1)} ${N(m)} ${N(y1 + sy)}V${N(y2 - sy)}Q${N(m)} ${N(y2)} ${N(m + sx)} ${N(y2)}H${N(x3 ?? x2)}` : `M${N(x1)} ${N(y1)}V${N(m - sy)}Q${N(x1)} ${N(m)} ${N(x1 + sx)} ${N(m)}H${N(x2 - sx)}Q${N(x2)} ${N(m)} ${N(x2)} ${N(m + sy)}V${N(y2)}`;
  }
  return `M${N(x1)} ${N(y1)}C${N(x1 + dx * .55)} ${N(y1)} ${N(x1 + dx * .45)} ${N(y2)} ${N(x2)} ${N(y2)}${t === 'u' ? `H${N(x3)}` : ''}`;
}
const fioSVG = (f, d = '') => `<path d="${d}" fill="none" stroke="${f.cor}" stroke-width="${f.l}" stroke-linecap="round" stroke-linejoin="round"${f.extra || ''}/>`;

/** Desenho pronto para arquivo ou impressão. m: { itens, fios, caixa, fundo? }. */
export function svgDe(m, { margem = 32, fundo = '#ffffff' } = {}) {
  const b = m.caixa, x = Math.floor(b.x - margem), y = Math.floor(b.y - margem), w = Math.ceil(b.w + 2 * margem), a = Math.ceil(b.h + 2 * margem);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${a}" viewBox="${x} ${y} ${w} ${a}" font-family="${FONTE}">${fundo ? `<rect x="${x}" y="${y}" width="${w}" height="${a}" fill="${fundo}"/>` : ''}${m.fundo || ''}${m.fios.map((f) => fioSVG(f, caminho(f.t, f.p))).join('')}${m.itens.map((i) => `<g transform="translate(${N(i.x)} ${N(i.y)})">${i.svg}</g>`).join('')}</svg>`;
}
export async function pngDe(svg) {
  const [, w, a] = /width="(\d+)" height="(\d+)"/.exec(svg).map(Number), k = Math.min(2, 8000 / Math.max(w, a), Math.sqrt(16e6 / (w * a))), img = new Image(), c = h('canvas', { width: Math.round(w * k), height: Math.round(a * k) });
  img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  await img.decode();
  if (svg.includes('<image')) await new Promise((r) => setTimeout(r, 150)); // o Safari só desenha as imagens de dentro do SVG um instante depois
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  URL.revokeObjectURL(img.src);
  return new Promise((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error('imagem grande demais'))), 'image/png'));
}
/** Itens "Imagem PNG", "Imagem SVG" e "Copiar imagem" do menu Exportar. */
export const exportarDesenho = (svg, nome) => [
  { label: 'Imagem PNG', action: async () => entregar(await pngDe(svg()), `${nome()}.png`) },
  { label: 'Imagem SVG', action: () => entregar(new Blob([svg()], { type: 'image/svg+xml' }), `${nome()}.svg`) },
  { label: 'Copiar imagem', action: () => navigator.clipboard.write([new ClipboardItem({ 'image/png': pngDe(svg()) })]).then(() => notify('Imagem copiada', 'Cole em um documento, e-mail ou conversa.', 'visualizador'), () => notify('Copiar imagem', 'Este navegador não deixou copiar. Use Exportar › Imagem PNG.', 'visualizador')) },
];

/**
 * Tela de desenho com movimento e zoom: arrastar o fundo, roda ou dois dedos no trackpad; pinça no toque; ⌘/Ctrl com a roda.
 * o: { limites() → caixa, centro?() → ponto mostrado primeiro em tela pequena, aoMover?(), pegar?(e) → { direto, segurar, iniciar, mover(e), soltar(e, mexeu), cancelar } | null, clique?(e), menu?(e) }
 */
export function tela(o) {
  estilo('dsn', ESTILO_DESENHO);
  const MIN = .12, MAX = 3, v = { x: 0, y: 0, k: 1 }, dedos = new Map();
  const svg = svgEl('<svg class="dsn-svg" xmlns="http://www.w3.org/2000/svg"><g></g></svg>'), mundo = svg.firstElementChild, camada = h('div.dsn-camada');
  svg.setAttribute('font-family', FONTE);
  const bt = (d, titulo, fn, classe = '') => h(`button${classe}`, { title: titulo, 'aria-label': titulo, onclick: fn, html: ico(d) }), pct = h('button.dsn-pct', { title: 'Ver em 100%', onclick: () => zoom(1 / v.k, null, null, true) });
  const el = h('div.dsn-tela', svg, camada, h('div.dsn-ctl', bt('<path d="M5 10h10"/>', 'Diminuir (⌥−)', () => zoom(.8, null, null, true), '.dsn-z'), pct, bt(IC.soma, 'Aumentar (⌥+)', () => zoom(1.25, null, null, true), '.dsn-z'), bt('<path d="M3.5 7.5v-4h4M12.5 3.5h4v4M16.5 12.5v4h-4M7.5 16.5h-4v-4"/>', 'Ajustar à janela (⌥0)', () => ajustar())));
  let quadro = 0, mexeu = false, engolir = false, g = null, W = 0, A = 0;

  const aplicar = () => { mundo.setAttribute('transform', `translate(${N(v.x)} ${N(v.y)}) scale(${v.k.toFixed(4)})`); pct.textContent = `${Math.round(v.k * 100)}%`; o.aoMover?.(); };
  function ir(a, suave = true) {
    cancelAnimationFrame(quadro);
    if (!suave) { Object.assign(v, a); return aplicar(); }
    const de = { ...v }, t0 = performance.now();
    const passo = () => { const t = Math.min(1, (performance.now() - t0) / 260), e = CURVA(t); for (const c of ['x', 'y', 'k']) v[c] = de[c] + (a[c] - de[c]) * e; aplicar(); if (t < 1) quadro = requestAnimationFrame(passo); };
    passo();
  }
  function zoom(f, cx, cy, suave = false) {
    const x = cx ?? el.clientWidth / 2, y = cy ?? el.clientHeight / 2, k = clamp(v.k * f, MIN, MAX), r = k / v.k;
    mexeu = true; ir({ k, x: x - (x - v.x) * r, y: y - (y - v.y) * r }, suave);
  }
  /** Desenho inteiro na tela. Com legivel (ao abrir), tela pequena não encolhe além da leitura: começa pelo centro do desenho. */
  function ajustar(suave = true, legivel = false) {
    const b = o.limites(), w = el.clientWidth, a = el.clientHeight - (el.clientWidth < 600 ? 50 : 0), m = w < 600 ? 18 : 44;
    if (!w || a < 1 || !b) return;
    const cabe = clamp(Math.min((w - 2 * m) / b.w, (a - 2 * m) / b.h), MIN, 1.1), k = legivel && w < 600 ? Math.max(cabe, .64) : cabe, c = (k > cabe && o.centro?.()) || { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    const eixo = (t, ini, tam, alvo) => (tam * k <= t - 2 * m ? t / 2 - (ini + tam / 2) * k : clamp(t / 2 - alvo * k, t - m - (ini + tam) * k, m - ini * k));
    mexeu = k > cabe; ir({ k, x: eixo(w, b.x, b.w, c.x), y: eixo(a, b.y, b.h, c.y) }, suave);
  }
  /** Rola só o necessário para o retângulo (em coordenadas do desenho) ficar visível, contando o teclado do celular. */
  function mostrar(b, suave = true, folga = 28) {
    const r = el.getBoundingClientRect(), vv = window.visualViewport, baixo = Math.min(r.height, vv ? vv.offsetTop + vv.height - r.top : r.height);
    const x1 = v.x + b.x * v.k, y1 = v.y + b.y * v.k, x2 = x1 + b.w * v.k, y2 = y1 + b.h * v.k;
    const dx = x1 < folga || x2 - x1 > r.width - 2 * folga ? folga - x1 : x2 > r.width - folga ? r.width - folga - x2 : 0, dy = y1 < folga ? folga - y1 : y2 > baixo - folga ? Math.max(folga - y1, baixo - folga - y2) : 0;
    if (dx || dy) ir({ k: v.k, x: v.x + dx, y: v.y + dy }, suave);
  }
  const ponto = (e) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const meio = () => { const [a, b] = [...dedos.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)) }; };
  const ouvir = (liga) => { for (const [t, f] of [['pointermove', mover], ['pointerup', soltar], ['pointercancel', soltar]]) (liga ? addEventListener : removeEventListener)(t, f, true); };
  function pegou(segurou) {
    g.tipo = 'item'; engolir = true; clearTimeout(g.t);
    try { el.setPointerCapture(g.pid); } catch { /* ponteiro do controle remoto não tem captura */ }
    if (segurou) navigator.vibrate?.(8);
    g.item.iniciar(g.e);
  }
  el.addEventListener('pointerdown', (e) => {
    if (e.button === 2 || (e.button === 0 && e.ctrlKey) || e.target.closest('.dsn-ctl, .dsn-ed, .dsn-barra')) return;
    cancelAnimationFrame(quadro);
    if (e.isPrimary && dedos.size) { dedos.clear(); clearTimeout(g?.t); if (g?.tipo === 'item') g.item.cancelar(); g = null; } // um toque anterior que não avisou que terminou
    dedos.set(e.pointerId, ponto(e));
    if (dedos.size === 1) ouvir(true);
    if (dedos.size === 2) { clearTimeout(g?.t); if (g?.tipo === 'item') g.item.cancelar(); g = { tipo: 'pinca', m: meio(), v: { ...v } }; engolir = true; }
    if (dedos.size > 1) return;
    engolir = false;
    g = { tipo: 'espera', pid: e.pointerId, p: ponto(e), e, item: e.button ? null : o.pegar?.(e), vel: [0, 0], h: performance.now() };
    if (g.item?.segurar) g.t = setTimeout(() => g?.tipo === 'espera' && pegou(true), 300);
  });
  function mover(e) {
    const ant = dedos.get(e.pointerId);
    if (!ant || !g) return;
    const p = ponto(e);
    dedos.set(e.pointerId, p);
    if (g.tipo === 'pinca') {
      const m = meio(), k = clamp((g.v.k * m.d) / g.m.d, MIN, MAX), r = k / g.v.k;
      mexeu = true; Object.assign(v, { k, x: m.x - (g.m.x - g.v.x) * r, y: m.y - (g.m.y - g.v.y) * r });
      return aplicar();
    }
    const longe = Math.hypot(p.x - g.p.x, p.y - g.p.y);
    if (longe > 6) g.mexeu = true;
    if (g.tipo === 'espera' && longe > (e.pointerType === 'touch' ? 8 : 4)) { clearTimeout(g.t); engolir = true; if (g.item?.direto) pegou(); else { g.tipo = 'mover'; el.classList.add('movendo'); } }
    if (g.tipo === 'mover') {
      const t = performance.now(), dt = Math.max(1, t - g.h);
      g.vel = [p.x - ant.x, p.y - ant.y].map((d, i) => g.vel[i] * .6 + (d / dt) * .4); g.h = t;
      mexeu = true; v.x += p.x - ant.x; v.y += p.y - ant.y; aplicar();
    } else if (g.tipo === 'item') g.item.mover(e);
  }
  function soltar(e) {
    if (!dedos.delete(e.pointerId)) return;
    if (dedos.size) { if (g?.tipo === 'pinca') g = { tipo: 'mover', p: [...dedos.values()][0], vel: [0, 0], h: performance.now() }; return; }
    ouvir(false); clearTimeout(g?.t); el.classList.remove('movendo');
    const f = g; g = null;
    if (f?.tipo === 'item') { if (e.type === 'pointerup') f.item.soltar(e, !!f.mexeu); else f.item.cancelar(); }
    else if (f?.tipo === 'mover' && e.pointerType === 'touch' && performance.now() - f.h < 60 && Math.hypot(...f.vel) > .25) {
      let [vx, vy] = f.vel, t = performance.now(); // embalo, como na rolagem do iPhone
      const passo = () => { const n = performance.now(), dt = Math.min(40, n - t); t = n; v.x += vx * dt; v.y += vy * dt; const q = .996 ** dt; vx *= q; vy *= q; aplicar(); if (Math.hypot(vx, vy) > .02) quadro = requestAnimationFrame(passo); };
      quadro = requestAnimationFrame(passo);
    }
  }
  // Pelo caminho do evento: o botão da barra pode já ter sido refeito quando o clique chega aqui.
  el.addEventListener('click', (e) => { if (!engolir && !e.composedPath().some((n) => n.matches?.('.dsn-ctl, .dsn-ed, .dsn-barra'))) o.clique?.(e); });
  el.addEventListener('contextmenu', (e) => { if (e.target.closest('.dsn-ed')) return; e.preventDefault(); if (!dedos.size) o.menu?.(e); });
  el.addEventListener('wheel', (e) => {
    e.preventDefault();
    const u = e.deltaMode ? 24 : 1, p = ponto(e);
    if (e.ctrlKey || e.metaKey) return zoom(Math.exp(-clamp(e.deltaY * u, -26, 26) * .012), p.x, p.y);
    cancelAnimationFrame(quadro); mexeu = true;
    const deitar = e.shiftKey && !e.deltaX; v.x -= (deitar ? e.deltaY : e.deltaX) * u; v.y -= deitar ? 0 : e.deltaY * u; aplicar();
  }, { passive: false });
  let k0 = 1; // pinça do trackpad no Safari do Mac
  el.addEventListener('gesturestart', (e) => { e.preventDefault(); k0 = v.k; });
  el.addEventListener('gesturechange', (e) => { e.preventDefault(); if (!dedos.size) { const p = ponto(e); zoom((k0 * e.scale) / v.k, p.x, p.y); } });
  new ResizeObserver(() => {
    const w = el.clientWidth, a = el.clientHeight;
    if (!w || !a || (w === W && a === A)) return;
    if (!W) ajustar(false, true); else if (!mexeu) ajustar(false); else { v.x += (w - W) / 2; v.y += (a - A) / 2; aplicar(); }
    W = w; A = a;
  }).observe(el);
  return { el, mundo, camada, v, zoom, ajustar, mostrar, ir, aplicar, get mexeu() { return mexeu; }, noMundo: (e) => { const p = ponto(e); return { x: (p.x - v.x) / v.k, y: (p.y - v.y) / v.k }; }, ponto };
}

/**
 * Editor de desenho em árvore: seleção, texto editado no próprio desenho, teclado, arrastar e animação entre um desenho e outro.
 * o: { montar(tema) → { itens: [{ id, x, y, w, h, r, svg, ed, porta? }], fios: [{ k, t, p, cor, l }], caixa, fundo? }, texto(id), escrever(id, v), fimTexto(id, v, { original, novo }) → false se o item sumiu,
 *      acao(nome, id), botao?(nome, id, e), vizinho(id, dir), alcas(id) → [{ acao, x, y, titulo }], menu(id, x, y), familia(id), podeArrastar(id), alvo(id, x, y) → { guia, … } | null, soltar(id, alvo), aoSelecionar(), encaixar?, barra(id) → [[icone, rotulo, acao]], primeiro() }
 */
export function diagrama(ctx, hist, o) {
  let sel = null, ed = null, des = { itens: [], fios: [], caixa: null }, pos = { itens: new Map(), fios: new Map() }, quadro = 0, ultimo = { id: null, t: 0 };
  const tema = () => TEMA[document.getElementById('os').dataset.theme === 'dark' ? 'escuro' : 'claro'];
  const item = (id) => des.itens.find((i) => i.id === id), gDe = (id) => gItens.querySelector(`[data-id="${CSS.escape(id)}"]`);
  const t = tela({ limites: () => des.caixa, centro: () => o.centro?.(), aoMover() { mundo.querySelectorAll('.dsn-esc').forEach((e) => e.setAttribute('transform', `scale(${(1 / t.v.k).toFixed(3)})`)); posicionar(); }, pegar, clique, menu: (e) => { const id = e.target.closest('[data-id]')?.dataset.id || null; terminar(); if (id) selecionar(id); o.menu(id, e.clientX, e.clientY); } });
  const { mundo } = t, barra = h('div.dsn-barra', { hidden: true });
  mundo.innerHTML = '<g></g><g></g><g></g><g class="dsn-frente"></g>';
  const [gFundo, gFios, gItens, gFrente] = mundo.children;
  t.el.append(barra);

  // ---------------------------------------------------------------- desenho
  function pintar(animar = true) {
    const de = pos, m = des = o.montar(tema());
    cancelAnimationFrame(quadro);
    gFundo.innerHTML = m.fundo || '';
    gFios.innerHTML = m.fios.map((f) => fioSVG(f)).join('');
    gItens.innerHTML = m.itens.map((i) => `<g class="dsn-item${i.classe || ''}" data-id="${escHTML(i.id)}">${i.svg}</g>`).join('');
    const gs = [...gItens.children], fs = [...gFios.children], suave = animar && de.itens.size && m.itens.length < 500 && !matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
    if (suave) { gs.forEach((g, n) => de.itens.has(m.itens[n].id) || g.classList.add('dsn-nasce')); fs.forEach((g, n) => de.fios.has(m.fios[n].k) || g.classList.add('dsn-nasce')); }
    const quadroEm = (e) => {
      const p = { itens: new Map(), fios: new Map() };
      m.itens.forEach((i, n) => { const a = e < 1 && de.itens.get(i.id), x = a ? a[0] + (i.x - a[0]) * e : i.x, y = a ? a[1] + (i.y - a[1]) * e : i.y; p.itens.set(i.id, [x, y]); gs[n].setAttribute('transform', `translate(${N(x)} ${N(y)})`); });
      m.fios.forEach((f, n) => { const a = e < 1 && de.fios.get(f.k), q = a && a.length === f.p.length ? f.p.map((z, j) => a[j] + (z - a[j]) * e) : f.p; p.fios.set(f.k, q); fs[n].setAttribute('d', caminho(f.t, q)); });
      pos = p;
    };
    const passo = () => { const q = suave ? Math.min(1, (performance.now() - t0) / 250) : 1; quadroEm(CURVA(q)); if (q < 1) quadro = requestAnimationFrame(passo); };
    passo();
    if (sel && !item(sel)) sel = null;
    if (ed) gDe(ed.id)?.classList.add('editando');
    destacar(); posicionar();
    if (o.encaixar && animar && !ed && !t.mexeu) t.ajustar(); // o desenho inteiro continua na tela enquanto a pessoa não mexer no zoom
  }
  function destacar() {
    gItens.querySelectorAll('.dsn-sel').forEach((x) => x.remove());
    gItens.querySelector('.sel')?.classList.remove('sel');
    const i = sel && item(sel), g = i && gDe(sel);
    if (g) {
      g.classList.add('sel'); gItens.append(g); // por cima dos vizinhos, para as alças não ficarem cobertas
      const k = (1 / t.v.k).toFixed(3), al = ed ? [] : o.alcas(sel);
      g.insertAdjacentHTML('beforeend', `<g class="dsn-sel"><rect x="-4" y="-4" width="${N(i.w + 8)}" height="${N(i.h + 8)}" rx="${(i.r ?? 8) + 4}" class="dsn-anel"/>${al.map((a) => `<g class="dsn-alca" data-acao="${a.acao}" transform="translate(${N(a.x)} ${N(a.y)})"><g class="dsn-esc" transform="scale(${k})"><title>${a.titulo}</title><circle class="alvo" r="20"/><circle r="9.5" fill="var(--accent)"/><path d="M0-4.3V4.3M-4.3 0H4.3" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/></g></g>`).join('')}</g>`);
    }
    barra.hidden = !i || !!ed;
    if (i && !ed) encher(barra, o.barra(sel).map(([ic, rotulo, acao]) => h('button', { 'aria-label': rotulo, onclick: () => acao() }, h('span', { html: ico(ic) }), h('small', rotulo))));
  }
  function selecionar(id, mostrar = false) {
    if (sel !== id) { if (ed && ed.id !== id) terminar(); sel = id; destacar(); o.aoSelecionar(); }
    const i = id && item(id); if (i && mostrar) t.mostrar(i);
  }

  // ---------------------------------------------------------------- texto no próprio desenho
  function posicionar() {
    const i = ed && item(ed.id); if (!i?.ed) return;
    const e = i.ed, { k, x, y } = t.v;
    Object.assign(ed.t.style, { left: `${x + (i.x + e.x) * k}px`, top: `${y + (i.y + e.y) * k}px`, width: `${e.w}px`, height: `${e.h}px`, font: `${e.peso} ${e.px}px ${FONTE}`, lineHeight: `${e.lh}px`, color: e.cor, textAlign: e.alinhar || 'left', transform: `scale(${k})` });
    ed.t.style.setProperty('--ph', mistura(contraste(e.fundoReal || tema().fundo), e.fundoReal || tema().fundo, .55));
  }
  /** Com texto (ou '' para receber a tecla que abriu a edição), substitui o conteúdo; sem texto, edita o que existe. */
  function editar(id, { texto, novo = false } = {}) {
    terminar();
    if (!item(id)?.ed) return;
    selecionar(id);
    const original = o.texto(id), c = h('textarea.dsn-ed', { rows: 1, spellcheck: 'true', 'aria-label': 'Texto', placeholder: item(id).ed.ph || '' });
    ed = { id, t: c, original, novo };
    c.value = texto ?? original;
    if (texto != null) o.escrever(id, texto);
    t.camada.append(c); pintar(false);
    c.focus({ preventScroll: true });
    if (texto == null) c.select(); else c.setSelectionRange(c.value.length, c.value.length);
    t.mostrar(item(id));
    if (matchMedia('(pointer: coarse)').matches) setTimeout(() => ed?.id === id && t.mostrar(item(id)), 420); // depois que o teclado do celular sobe
    c.addEventListener('input', () => { o.escrever(id, c.value); pintar(false); t.mostrar(item(id), false); });
    c.addEventListener('blur', () => terminar());
    c.addEventListener('keydown', (e) => {
      if (e.isComposing) return;
      if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
        e.preventDefault(); e.stopPropagation();
        const cheio = !!c.value.trim();
        // Item recém-criado: Enter já abre o próximo, para escrever uma lista sem parar.
        if (terminar() && cheio) { if (e.key === 'Tab') o.acao(e.shiftKey ? 'irmao' : 'filho', id); else if (novo) o.acao('irmao', id); }
      } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); terminar(true); } else if (e.key === 'Backspace' && !c.value && novo) { e.preventDefault(); terminar(true); }
    });
  }
  function terminar(cancelar = false) {
    const e = ed; if (!e) return true;
    ed = null;
    const v = cancelar ? e.original : e.t.value.replace(/\s+$/, '').trim(), ficou = o.fimTexto(e.id, v, e) !== false;
    e.t.remove(); pintar();
    if (ficou && sel === e.id) o.aoSelecionar();
    return ficou;
  }
  /** Fecha o campo sem gravar (desfazer, abrir outro arquivo). */
  function descartar() { const e = ed; ed = null; e?.t.remove(); }

  // ---------------------------------------------------------------- mouse e toque
  function clique(e) {
    const al = e.target.closest('[data-acao]'), bt = e.target.closest('[data-bt]'), id = e.target.closest('[data-id]')?.dataset.id || null, agora = performance.now();
    if (al) return o.acao(al.dataset.acao, sel);
    if (bt) { selecionar(id); return o.botao(bt.dataset.bt, id, e); }
    const duplo = id && ultimo.id === id && agora - ultimo.t < 380, toque = e.pointerType === 'touch' || (!e.pointerType && matchMedia('(pointer: coarse)').matches);
    ultimo = { id, t: duplo ? 0 : agora };
    if (duplo || (toque && id && id === sel)) editar(id); else selecionar(id);
  }
  function pegar(e) {
    const id = e.target.closest('[data-id]')?.dataset.id;
    if (ed && ed.id !== id) terminar();
    if (!id || e.target.closest('[data-acao], [data-bt]')) return null;
    const toque = e.pointerType === 'touch', solto = o.podeArrastar(id);
    let f = null, alvo = null, u = null, roda = 0, off = null;
    const limpar = () => { cancelAnimationFrame(roda); gFrente.innerHTML = ''; gItens.querySelectorAll('.dsn-leva').forEach((x) => x.classList.remove('dsn-leva')); gFios.querySelectorAll('.dsn-leva').forEach((x) => x.classList.remove('dsn-leva')); t.el.classList.remove('arrastando'); f = null; };
    const desenhar = () => {
      const p = t.noMundo(u); alvo = o.alvo(id, p.x, p.y);
      gFrente.firstElementChild.innerHTML = alvo?.guia || '';
      f.setAttribute('transform', `translate(${N(p.x - off.x)} ${N(p.y - off.y)})`);
    };
    const rolar = () => { // perto da borda, a tela anda junto
      const p = t.ponto(u), q = (a, b) => (a < 44 ? (44 - a) / 5 : a > b - 44 ? (b - 44 - a) / 5 : 0), dx = q(p.x, t.el.clientWidth), dy = q(p.y, t.el.clientHeight);
      if (dx || dy) { t.v.x += clamp(dx, -14, 14); t.v.y += clamp(dy, -14, 14); t.aplicar(); desenhar(); }
      roda = requestAnimationFrame(rolar);
    };
    return {
      direto: solto && (!toque || id === sel), segurar: toque,
      iniciar(ev) {
        u = ev;
        if (id !== sel) selecionar(id);
        if (!solto) return;
        const i = item(id), p = t.noMundo(ev); off = { x: p.x - i.x, y: p.y - i.y };
        gFrente.innerHTML = `<g></g><g class="dsn-fantasma">${i.svg}</g>`; f = gFrente.lastElementChild;
        const fam = new Set(o.familia(id));
        gItens.querySelectorAll('[data-id]').forEach((x) => x.classList.toggle('dsn-leva', fam.has(x.dataset.id)));
        des.fios.forEach((x, n) => gFios.children[n].classList.toggle('dsn-leva', fam.has(x.dono ?? x.k)));
        t.el.classList.add('arrastando'); desenhar(); rolar();
      },
      mover(ev) { u = ev; if (f) desenhar(); },
      soltar(ev, mexeu) { const a = alvo, ia = !!f; limpar(); if (!mexeu && toque) return o.menu(id, ev.clientX, ev.clientY); if (ia && a) o.soltar(id, a); },
      cancelar: limpar,
    };
  }

  // ---------------------------------------------------------------- teclado
  const SETAS = { ArrowLeft: 'esq', ArrowRight: 'dir', ArrowUp: 'cima', ArrowDown: 'baixo' };
  teclas(ctx, hist, (e, digitando) => {
    if (digitando || !t.el.offsetParent || e.target.closest?.('.of-inspector button, .menu')) return;
    const dir = SETAS[e.key], mod = e.metaKey || e.ctrlKey, fazer = (f) => { e.preventDefault(); f(); };
    if ((mod || e.altKey) && !dir) {
      if (e.code === 'Equal' || e.code === 'NumpadAdd') fazer(() => t.zoom(1.25, null, null, true)); else if (e.code === 'Minus' || e.code === 'NumpadSubtract') fazer(() => t.zoom(.8, null, null, true)); else if (e.code === 'Digit0') fazer(() => t.ajustar());
      else if (e.code === 'KeyD' && sel) fazer(() => o.acao('duplicar', sel));
      return;
    }
    if (dir) {
      if (mod) return;
      return fazer(() => { if (!sel) return selecionar(o.primeiro(), true); if (e.altKey) return o.acao(`mover-${dir}`, sel); const n = o.vizinho(sel, dir); if (n) selecionar(n, true); });
    }
    if (e.key === 'Home') return fazer(() => selecionar(o.primeiro(), true));
    if (e.key === 'Escape' && sel) return fazer(() => selecionar(null));
    if (!sel) { if (e.key === 'Tab' || e.key === 'Enter') fazer(() => selecionar(o.primeiro(), true)); return; }
    if (e.key === 'Tab') fazer(() => o.acao(e.shiftKey ? 'irmao' : 'filho', sel));
    else if (e.key === 'Enter') fazer(() => o.acao(e.shiftKey ? 'antes' : 'irmao', sel));
    else if (e.key === 'F2') fazer(() => editar(sel));
    else if (e.key === ' ') fazer(() => o.acao('recolher', sel));
    else if (e.key === 'Delete' || e.key === 'Backspace') fazer(() => o.acao('apagar', sel));
    else if (e.key.length === 1 || e.key === 'Dead') editar(sel, { texto: e.isTrusted || e.key === 'Dead' ? '' : e.key }); // a própria tecla entra no campo que acabou de abrir
  });
  // Copiar, recortar e colar ramos inteiros.
  const area = (e) => {
    if (wm.focused !== ctx.win || !sel || ed || !t.el.offsetParent || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (o[e.type] && o[e.type](sel, e.clipboardData) !== false) e.preventDefault();
  };
  for (const ev of ['copy', 'cut', 'paste']) document.addEventListener(ev, area);
  const obs = new MutationObserver(() => { if (ctx.root.isConnected) pintar(false); }); obs.observe(document.getElementById('os'), { attributes: true, attributeFilter: ['data-theme'] });
  const sair = wm.on('close', (w) => { if (w !== ctx.win) return; sair(); obs.disconnect(); for (const ev of ['copy', 'cut', 'paste']) document.removeEventListener(ev, area); });
  return { el: t.el, tela: t, pintar, selecionar, editar, terminar, descartar, item, get sel() { return sel; }, get editando() { return ed?.id || null; } };
}
/** Item mais próximo na direção pedida. caixas: [{ id, x, y, w, h }]. */
export function maisPerto(caixas, id, dir) {
  const a = caixas.find((c) => c.id === id), deitado = dir === 'esq' || dir === 'dir', s = dir === 'esq' || dir === 'cima' ? -1 : 1;
  if (!a) return null;
  const vao = (i1, t1, i2, t2) => Math.max(0, i2 - i1 - t1, i1 - i2 - t2); // distância entre dois intervalos
  let melhor = null, menor = Infinity;
  for (const b of caixas) {
    const av = ((deitado ? b.x + b.w / 2 - a.x - a.w / 2 : b.y + b.h / 2 - a.y - a.h / 2)) * s;
    if (b === a || av < 6) continue;
    const lado = deitado ? vao(a.y, a.h, b.y, b.h) : vao(a.x, a.w, b.x, b.w), frente = deitado ? vao(a.x, a.w, b.x, b.w) : vao(a.y, a.h, b.y, b.h), d = frente + av * .25 + lado * (deitado ? 4 : 2.2);
    if (d < menor) { menor = d; melhor = b.id; }
  }
  return melhor;
}
/** Guia de soltura: caixinha tracejada ligada ao futuro pai. */
export const guiaSolta = (t, p, x, y, w = 56, a = 22) => `${fioSVG({ cor: 'var(--accent)', l: 2.4, extra: ' stroke-dasharray="1 6"' }, caminho(t, p))}<rect x="${N(x)}" y="${N(y)}" width="${w}" height="${a}" rx="${Math.min(8, a / 2)}" fill="rgba(var(--accent-rgb), .22)" stroke="var(--accent)" stroke-width="1.6"/>`;

// ================================================================= Mapa Mental: dados
const NIVEL = [
  { px: 19, peso: 700, max: 290, ph: 24, pv: 15, r: 20, lh: 25 }, { px: 14.5, peso: 600, max: 220, ph: 14, pv: 8, r: 12, lh: 19 },
  { px: 13, peso: 500, max: 230, ph: 11, pv: 6, r: 9, lh: 17.5 }, { px: 12.5, peso: 400, max: 250, ph: 4, pv: 3, r: 6, lh: 17 },
];
const DISP = { dois: 'Dois lados', direita: 'À direita', baixo: 'Para baixo' };
const no = (texto = '', x = {}) => ({ id: novoId('mm'), texto, filhos: [], ...x });
const TAG = /<\/?[a-z][^>]*>/i, IMG_OK = /^data:image\/(png|jpe?g|gif|webp|svg\+xml|bmp|avif)[;,][^"'<>\\]*$/i; // sem aspas nem sinais: vai direto para dentro do SVG
/** topic do PMOS (pode ter HTML, com imagem dentro) → texto e imagem. */
function lerTopico(t) {
  const s = String(t ?? ''), tag = TAG.test(s);
  if (!tag && !/&[a-z#0-9]+;/i.test(s)) return { texto: s.trim(), img: '' };
  const d = new DOMParser().parseFromString(tag ? s.replace(/<br\s*\/?>/gi, '\n') : s.replace(/</g, '&lt;'), 'text/html'), src = d.querySelector('img')?.getAttribute('src') || '';
  return { texto: d.body.textContent.replace(/[ \t]+\n/g, '\n').trim(), img: IMG_OK.test(src) ? src : '' };
}
const topicoDe = (n) => {
  if (n.topico != null) { const o = lerTopico(n.topico); if (o.texto === n.texto && o.img === (n.img || '')) return n.topico; }
  const texto = n.texto.replace(/&(?=[a-z#0-9]+;)/gi, '&amp;').replace(/<(?=[a-z/!])/gi, '&lt;');
  return n.img ? `${texto}${texto ? '<br>' : ''}<img src="${n.img}" class="mm-inline-img" data-mm-img="true" style="max-width:150px; max-height:150px; display:block; margin-top:5px; border-radius:4px; pointer-events: auto;">` : texto;
};
function lerNo(r, nivel, usados) {
  const { id, topic, title, label, text, children, expanded, direction, cais, 'background-color': fundo, 'foreground-color': tinta, parentid, isroot, ...extra } = r && typeof r === 'object' ? r : {};
  let chave = String(id ?? '').trim() || novoId('mm');
  if (!nivel) chave = 'root'; else while (usados.has(chave)) chave = novoId('mm');
  usados.add(chave);
  const bruto = topic ?? title ?? label ?? text ?? '', n = { id: chave, ...lerTopico(bruto), topico: String(bruto), filhos: [] };
  if (!n.texto && !n.img) n.texto = 'Tópico';
  if (expanded === false && nivel) n.fechado = true;
  if (nivel === 1) n.lado = /left|^-1$/.test(String(direction ?? '')) ? 'left' : /right|^1$/.test(String(direction ?? '')) ? 'right' : undefined;
  if (corOk(fundo)) { n.cor = corOk(fundo); n.fixa = true; if (tinta) n.tinta = tinta; } else { if (fundo) extra['background-color'] = fundo; if (tinta) extra['foreground-color'] = tinta; if (corOk(cais?.cor)) n.cor = cais.cor; }
  if (cais?.nota) n.nota = String(cais.nota);
  if (typeof cais?.feito === 'boolean') n.feito = cais.feito;
  if (Object.keys(extra).length) n.extra = extra;
  n.filhos = (Array.isArray(children) ? children : []).map((c) => lerNo(c, nivel + 1, usados));
  return n;
}
/** Lista plana ({ id, parentid | parentId | parent, topic }) → árvore. */
function montarLista(l) {
  const m = new Map(l.filter(Boolean).map((x, i) => [String(x.id ?? x.nodeId ?? x.key ?? i), { ...x, children: [] }]));
  let raiz = null; const soltos = [];
  for (const x of m.values()) { const p = m.get(String(x.parentid ?? x.parentId ?? x.parent ?? '')); if (p && p !== x) p.children.push(x); else if (!raiz || x.isroot) { if (raiz) soltos.push(raiz); raiz = x; } else soltos.push(x); }
  raiz?.children.push(...soltos);
  return raiz;
}
/** Ramos sem lado ou sem cor (arquivos do PMOS) recebem os dois: metade à direita, metade à esquerda. */
const completar = (raiz) => {
  const f = raiz.filhos, nenhum = f.every((n) => !n.lado), q = (s) => f.filter((n) => n.lado === s).length;
  f.forEach((n, i) => { n.lado ||= nenhum ? (i < Math.ceil(f.length / 2) ? 'right' : 'left') : q('right') <= q('left') ? 'right' : 'left'; n.cor ||= corLivre(raiz); });
  return raiz;
};
const corLivre = (raiz) => { const u = raiz.filhos.map((n) => n.cor); return RAMOS.find((c) => !u.includes(c)) || RAMOS[raiz.filhos.length % RAMOS.length]; };
const andar = (n, fn, pai = null, nivel = 0) => { fn(n, pai, nivel); n.filhos.forEach((f) => andar(f, fn, n, nivel + 1)); };
const contar = (n) => n.filhos.reduce((s, f) => s + 1 + contar(f), 0);

/** Texto em tópicos (Markdown, recuo com espaços ou tabulação, numeração) → lista de ramos. */
export function lerTopicos(texto) {
  const raiz = { filhos: [] }, pilha = [{ n: raiz, rec: -1 }];
  for (const l of String(texto).split(/\r?\n/)) {
    if (!l.trim()) continue;
    const t = /^(#{1,6})\s+/.exec(l), rec = t ? t[1].length - 100 : l.match(/^\s*/)[0].replace(/\t/g, '    ').length, limpo = l.trim().replace(/^(?:#{1,6}|[-*•+–]|\d{1,3}[.)])\s+/, ''), m = /^\[([ xX])\]\s+/.exec(limpo);
    while (pilha.length > 1 && pilha[pilha.length - 1].rec >= rec) pilha.pop();
    const n = no(limpo.replace(/^\[[ xX]\]\s+/, '').replace(/(\*\*|__)(.+?)\1/g, '$2'), m ? { feito: m[1] !== ' ' } : {});
    pilha[pilha.length - 1].n.filhos.push(n); pilha.push({ n, rec });
  }
  return raiz.filhos;
}
const emTopicos = (n, nivel = 0) => `${'  '.repeat(nivel)}- ${n.feito == null ? '' : n.feito ? '[x] ' : '[ ] '}${(n.texto || 'Imagem').replace(/\n/g, ' ')}\n${n.filhos.map((f) => emTopicos(f, nivel + 1)).join('')}`;
const emMarkdown = (r) => `# ${r.texto.replace(/\n/g, ' ')}\n\n${r.filhos.map((f) => emTopicos(f)).join('')}`;
const emOPML = (r) => { const f = (n) => `<outline text="${escHTML(n.texto || 'Imagem')}"${n.nota ? ` _note="${escHTML(n.nota)}"` : ''}${n.filhos.length ? `>${n.filhos.map(f).join('')}</outline>` : '/>'}`; return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0"><head><title>${escHTML(r.texto)}</title></head><body>${f(r)}</body></opml>`; };
function lerOPML(texto) {
  const d = new DOMParser().parseFromString(texto, 'text/xml'), f = (e) => { const n = no(e.getAttribute('text') || e.getAttribute('title') || 'Tópico', e.getAttribute('_note') ? { nota: e.getAttribute('_note') } : {}); n.filhos = [...e.children].filter((x) => x.localName === 'outline').map(f); return n; };
  return [...(d.querySelector('body')?.children || [])].filter((x) => x.localName === 'outline').map(f);
}

// ================================================================= Mapa Mental: desenho
const tamanhos = new Map();
/** Tamanho da imagem na tela; enquanto não carrega, usa um valor provisório e avisa quando souber. */
function tamanhoImg(src, aoCarregar) {
  if (!tamanhos.has(src)) {
    tamanhos.set(src, { w: 130, h: 90 });
    const i = new Image();
    i.onload = () => { const k = Math.min(1, 170 / (i.naturalWidth || 170), 130 / (i.naturalHeight || 130)); tamanhos.set(src, { w: Math.round((i.naturalWidth || 170) * k), h: Math.round((i.naturalHeight || 130) * k) }); aoCarregar?.(); };
    i.src = src;
  }
  return tamanhos.get(src);
}
/** Calcula o lugar de cada tópico visível. Devolve o desenho e o mapa id → caixa. */
export function desenharMapa(est, T, { casa, aoCarregar, arquivo } = {}) {
  const L = new Map(), disp = est.cais?.disposicao || 'dois', baixo = disp === 'baixo', reto = est.cais?.linhas === 'retas';
  const GX = [64, 40, 30, 26], GY = [20, 9, 5, 4];
  (function medir(n, pai, nivel, cor, lado) {
    const E = NIVEL[Math.min(nivel, 3)], tem = !!n.texto || !n.img, q = quebrar(n.texto, E.max, E.px, E.peso), img = n.img ? tamanhoImg(n.img, aoCarregar) : null;
    const mk = n.feito == null ? 0 : 21, nt = n.nota ? 18 : 0, tw = tem ? (n.texto ? Math.ceil(q.w) + 1 : 58) : 0, th = tem ? q.linhas.length * E.lh : 0, gi = img ? img.h + (tem ? 6 : 0) : 0;
    const l = { n, pai, nivel, E, q, img, gi, mk, tw, th, nt, cor: n.cor || cor || RAMOS[0], lado, w: Math.max(img?.w || 0, mk + tw + nt) + 2 * E.ph, h: gi + th + 2 * E.pv, filhos: [] };
    L.set(n.id, l);
    if (!n.fechado) l.filhos = n.filhos.map((f) => medir(f, l, nivel + 1, l.cor, nivel ? lado : disp === 'dois' ? f.lado || 'right' : disp === 'baixo' ? 'baixo' : 'right'));
    return l;
  }(est.raiz, null, 0, null, null));
  const raiz = L.get(est.raiz.id), soma = (fs, g) => fs.reduce((s, f) => s + f.sub, 0) + g * Math.max(0, fs.length - 1);
  (function altura(l) { l.filhos.forEach(altura); const g = baixo ? [26, 18, 14, 12][Math.min(l.nivel, 3)] : GY[Math.min(l.nivel, 3)]; l.sub = Math.max(baixo ? l.w : l.h, l.nivel || disp !== 'dois' ? soma(l.filhos, g) : 0); }(raiz));
  function por(l, fs) {
    const g = baixo ? [26, 18, 14, 12][Math.min(l.nivel, 3)] : GY[Math.min(l.nivel, 3)], gx = GX[Math.min(l.nivel, 3)];
    let c = (baixo ? l.x + l.w / 2 : l.y + l.h / 2) - soma(fs, g) / 2;
    for (const f of fs) {
      if (baixo) { f.x = c + (f.sub - f.w) / 2; f.y = l.y + l.h + (l.nivel ? 30 : 46); } else { f.y = c + (f.sub - f.h) / 2; f.x = f.lado === 'left' ? l.x - gx - f.w : l.x + l.w + gx; }
      c += f.sub + g; por(f, f.filhos);
    }
  }
  raiz.x = -raiz.w / 2; raiz.y = -raiz.h / 2;
  if (disp === 'dois') for (const s of ['right', 'left']) por(raiz, raiz.filhos.filter((f) => f.lado === s)); else por(raiz, raiz.filhos);
  const sublinha = (l) => !baixo && l.nivel > 2, fora = (l) => (baixo ? [l.x + l.w / 2, l.y + l.h] : [l.lado === 'left' ? l.x : l.x + l.w, sublinha(l) ? l.y + l.h : l.y + l.h / 2]), dentro = (l) => (baixo ? [l.x + l.w / 2, l.y] : [l.lado === 'left' ? l.x + l.w : l.x, sublinha(l) ? l.y + l.h : l.y + l.h / 2]);
  const itens = [], fios = [], c = { x1: 1e9, y1: 1e9, x2: -1e9, y2: -1e9 };
  for (const l of L.values()) {
    const { n, nivel, E, q, img, cor } = l, solido = nivel ? mistura(cor, '#000000', T.escuro ? .12 : .1) : T.forte, caixa = nivel < 2 ? solido : nivel === 2 || baixo ? mistura(cor, T.fundo, T.escuro ? .74 : .86) : null, tinta = nivel === 1 ? contraste(solido) : nivel ? T.tinta : T.sobreForte;
    const x0 = E.ph + (l.w - 2 * E.ph - l.mk - l.tw - l.nt) / 2 * (nivel && !img ? 0 : 1), yt = E.pv + l.gi, s = l.lado === 'left' ? -1 : 1, ocultos = n.fechado ? contar(n) : 0;
    const marcaSVG = l.mk ? `<g data-bt="feito" transform="translate(${N(x0 + 7.5)} ${N(yt + E.lh / 2)})"><circle r="13" fill="transparent"/><circle r="7" fill="${n.feito ? '#34c759' : 'none'}" stroke="${n.feito ? '#34c759' : nivel < 2 ? tinta : T.tinta2}" stroke-width="1.5"/>${n.feito ? '<path d="M-3.2.3-.8 2.7 3.4-2.4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>' : ''}</g>` : '';
    const notaSVG = l.nt ? `<g data-bt="nota" transform="translate(${N(x0 + l.mk + l.tw + 6)} ${N(yt + E.lh / 2 - 5)})"><title>${escHTML(n.nota)}</title><rect x="-4" y="-5" width="20" height="20" fill="transparent"/><path d="M0 1h11M0 5h11M0 9h6.5" stroke="${nivel < 2 ? tinta : T.tinta2}" stroke-width="1.5" stroke-linecap="round" opacity=".75"/></g>` : '';
    const [px, py] = fora(l), dobra = nivel && n.filhos.length && (n.fechado || !arquivo) ? `<g class="mm-dobra${n.fechado ? ' fechada' : ''}" data-bt="dobra" transform="translate(${N(px - l.x + (baixo ? 0 : s * 12))} ${N(py - l.y + (baixo ? 12 : 0))})"><circle r="16" fill="transparent"/><circle r="8.5" fill="${n.fechado ? cor : T.fundo}" stroke="${cor}" stroke-width="1.5"/>${n.fechado ? `<text y="3.4" font-size="9.5" font-weight="700" text-anchor="middle" fill="${contraste(cor)}">${ocultos > 99 ? '99+' : ocultos}</text>` : `<path d="M-3.4 0H3.4" stroke="${cor}" stroke-width="1.7" stroke-linecap="round"/>`}</g>` : '';
    itens.push({
      id: n.id, x: l.x, y: l.y, w: l.w, h: l.h, r: E.r, porta: [px - l.x, py - l.y], classe: `${casa && !casa(n) ? ' fraco' : ''}${n.feito ? ' feito' : ''}`,
      svg: `<rect width="${N(l.w)}" height="${N(l.h)}" rx="${E.r}" fill="${caixa || 'transparent'}"/>${img ? `<image href="${n.img}" x="${N((l.w - img.w) / 2)}" y="${E.pv}" width="${img.w}" height="${img.h}"/>` : ''}${marcaSVG}<g class="dsn-txt">${textoSVG(q.linhas, nivel ? x0 + l.mk : l.w / 2 + (l.mk - l.nt) / 2, yt, { px: E.px, peso: E.peso, lh: E.lh, cor: n.feito && nivel > 1 ? T.tinta2 : tinta, ancora: nivel ? 'start' : 'middle' })}</g>${notaSVG}${dobra}`,
      ed: { x: x0 + l.mk - (nivel ? 0 : 3), y: yt, w: l.tw + (nivel ? 4 : 6), h: l.th || E.lh, px: E.px, peso: E.peso, lh: E.lh, cor: tinta, alinhar: nivel ? 'left' : 'center', fundoReal: caixa || T.fundo, ph: nivel ? 'Tópico' : 'Tema' },
    });
    if (l.pai) {
      const [x1, y1] = l.pai.nivel || baixo ? fora(l.pai) : [l.pai.x + l.pai.w / 2, l.pai.y + l.pai.h / 2], [x2, y2] = dentro(l), [xf] = fora(l), u = sublinha(l);
      fios.push({ k: n.id, cor: reto && nivel === 1 ? T.tinta2 : l.cor, l: [0, 3.6, 2.4, 1.7][Math.min(nivel, 3)], t: baixo ? (reto ? 'f' : 'v') : reto ? 'e' : nivel === 1 ? 'r' : u ? 'u' : 'c', p: u ? [x1, y1, x2, y2, xf] : reto && !baixo ? [x1, y1, x2, y2, x2] : [x1, y1, x2, y2] });
    }
    c.x1 = Math.min(c.x1, l.x - (n.fechado && s < 0 ? 24 : 0)); c.y1 = Math.min(c.y1, l.y); c.x2 = Math.max(c.x2, l.x + l.w + (n.fechado && s > 0 ? 24 : 0)); c.y2 = Math.max(c.y2, l.y + l.h + (n.fechado && baixo ? 24 : 0));
  }
  return { itens, fios, L, baixo, reto, fora, dentro, caixa: { x: c.x1, y: c.y1, w: c.x2 - c.x1, h: c.y2 - c.y1 } };
}

const novoMapa = (raiz, cais = {}) => ({ meta: { name: raiz.texto, author: 'User', version: '1.0' }, cais, raiz: completar(raiz) });
const deLista = (texto, ramos, cais) => () => novoMapa({ ...no(texto), id: 'root', filhos: lerTopicos(ramos) }, cais);
const M = {
  vazio: deLista('Tema central', ''),
  projeto: deLista('Projeto', 'Objetivo\n  Problema a resolver\n  Resultado esperado\nEscopo\n  Dentro\n  Fora\nEquipe\n  Patrocinador\n  Coordenação\n  Áreas envolvidas\nPrazos\n  Início\n  Marcos\n  Entrega\nRiscos\n  Dependências\n  Plano de resposta\nComunicação\n  Reunião semanal\n  Relatório mensal'),
  reuniao: deLista('Reunião', 'Pauta\n  Andamento\n  Pendências\n  Decisões\nParticipantes\nEncaminhamentos\n  [ ] Enviar a ata\n  [ ] Marcar a próxima\nDúvidas', { disposicao: 'direita' }),
  estrutura: deLista('Coordenação', 'Planejamento\n  Metas\n  Orçamento\nOperação\n  Atendimento\n  Logística\nInformação\n  Dados\n  Sistemas', { disposicao: 'baixo', linhas: 'retas' }),
};
const mini = (m) => `<div class="mm-mini">${svgDe(desenharMapa(m(), TEMA.claro, { arquivo: true }), { margem: m().raiz.filhos.length ? 14 : 70 }).replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"')}</div>`;
let copiado = null; // último ramo copiado, com cores, notas e imagens

export default {
  id: 'mapa-mental', nome: 'Mapa Mental', ext: 'wosmm', nomeDoc: 'Mapa mental', largura: 1180, altura: 740,
  vazio: M.vazio,
  ler(texto) {
    const r = JSON.parse(texto), lista = Array.isArray(r) ? r : Array.isArray(r?.data) ? r.data : r?.nodes;
    const fonte = Array.isArray(lista) ? montarLista(lista) : [r?.data, r?.root, r?.mindmap, r].find((x) => x && typeof x === 'object' && (x.topic != null || Array.isArray(x.children)));
    if (!fonte) throw new Error('não é um mapa mental');
    const { data, format, meta, cais, root, mindmap, nodes, topic, children, id, expanded, ...resto } = Array.isArray(r) ? {} : r;
    return { ...(fonte === r ? {} : { resto }), meta: { name: 'Mapa mental', author: 'User', version: '1.0', ...meta }, cais: cais && fonte !== r ? { ...cais } : {}, raiz: completar(lerNo(fonte, 0, new Set())) };
  },
  gravar(e) {
    const f = (n, nivel) => {
      const cais = { ...(n.nota ? { nota: n.nota } : {}), ...(n.feito != null ? { feito: n.feito } : {}), ...(n.cor && !n.fixa ? { cor: n.cor } : {}) };
      return {
        id: n.id, topic: topicoDe(n), expanded: !n.fechado, ...(nivel === 1 ? { direction: n.lado || 'right' } : {}), ...(n.fixa ? { 'background-color': n.cor, 'foreground-color': n.tinta || contraste(n.cor) } : {}), ...n.extra,
        ...(Object.keys(cais).length ? { cais } : {}), ...(n.filhos.length ? { children: n.filhos.map((x) => f(x, nivel + 1)) } : {}),
      };
    };
    return { meta: e.meta, format: 'node_tree', data: f(e.raiz, 0), ...e.resto, ...(Object.keys(e.cais || {}).length ? { cais: e.cais } : {}) };
  },
  modelos: [['Em branco', 'vazio'], ['Projeto', 'projeto', 'Objetivo, escopo, prazos e riscos'], ['Reunião', 'reuniao', 'Pauta e encaminhamentos'], ['Estrutura', 'estrutura', 'Organograma simples']].map(([nome, m, desc]) => ({ nome, desc, preview: mini(M[m]), estado: M[m] })),

  montar(ctx) {
    estiloLista(ctx.root); estiloComum(ctx.root); estilo('mapa-mental', ESTILO);
    let mapa = null, texto = '', modo = 'mapa', achados = [], vez = -1;
    const est = () => ctx.estado, raiz = () => ctx.estado.raiz;
    const achar = (id) => { let r = null; andar(raiz(), (n, pai, nivel) => { if (n.id === id) r = { n, pai, nivel, i: pai ? pai.filhos.indexOf(n) : 0 }; }); return r; };
    const dois = () => (est().cais.disposicao || 'dois') === 'dois', casa = () => (texto.trim() ? (n) => semAcento(`${n.texto} ${n.nota || ''}`).includes(semAcento(texto.trim())) : null);
    const hist = historico(ctx, () => { d.descartar(); atualizar(); });
    const det = painel(ctx, () => { const r = d.sel && achar(d.sel); return r ? [d.sel, ...ficha(r)] : ['', ...resumo()]; });
    const d = diagrama(ctx, hist, {
      montar: (T) => (mapa = desenharMapa(est(), T, { casa: casa(), aoCarregar: () => ctx.root.isConnected && d.pintar() })),
      texto: (id) => achar(id).n.texto, escrever(id, v) { achar(id).n.texto = v; },
      fimTexto(id, v, { original, novo }) {
        const r = achar(id); if (!r) return false;
        if (!v && novo && !r.n.filhos.length) { r.pai.filhos.splice(r.i, 1); d.selecionar((r.pai.filhos[r.i - 1] || r.pai).id); return false; }
        r.n.texto = v || (r.n.img ? '' : original || 'Tópico');
        if (!r.pai) batizar();
        hist.registrar(); lista();
      },
      primeiro: () => raiz().id, centro: () => ({ x: 0, y: 0 }), familia: (id) => { const f = []; andar(achar(id).n, (n) => f.push(n.id)); return f; }, podeArrastar: (id) => id !== raiz().id,
      acao, botao, vizinho, alvo, soltar, menu, aoSelecionar: () => { det.render(); },
      alcas(id) {
        const l = mapa.L.get(id), i = d.item(id), [px, py] = i.porta, tem = l.n.filhos.length > 0, s = l.lado === 'left' ? -1 : 1;
        if (!l.pai) return dois() ? [{ acao: 'filho-right', x: i.w + 18, y: i.h / 2, titulo: 'Novo ramo à direita (Tab)' }, { acao: 'filho-left', x: -18, y: i.h / 2, titulo: 'Novo ramo à esquerda' }] : [{ acao: 'filho', x: mapa.baixo ? i.w / 2 : i.w + 18, y: mapa.baixo ? i.h + 18 : i.h / 2, titulo: 'Novo ramo (Tab)' }];
        return [{ acao: 'filho', x: mapa.baixo ? (tem ? i.w - 10 : px) : tem ? px - s * 4 : px + s * 17, y: mapa.baixo ? i.h + 16 : tem ? i.h + 13 : py, titulo: 'Novo filho (Tab)' }, { acao: 'irmao', x: mapa.baixo ? i.w + 17 : s < 0 ? i.w - 10 : 10, y: mapa.baixo ? i.h / 2 : i.h + 13, titulo: 'Novo irmão (Enter)' }];
      },
      barra: (id) => [[G.filho, 'Filho', () => acao('filho', id)], id === raiz().id ? null : [G.irmao, 'Irmão', () => acao('irmao', id)], [G.lapis, 'Editar', () => d.editar(id)], achar(id).n.filhos.length && id !== raiz().id ? [G.dobra, achar(id).n.fechado ? 'Abrir' : 'Recolher', () => acao('recolher', id)] : null, id === raiz().id ? null : [G.lixo, 'Apagar', () => acao('apagar', id)]].filter(Boolean),
      copy: (id, area) => { copiado = { texto: emTopicos(achar(id).n), n: JSON.stringify(achar(id).n) }; area.setData('text/plain', copiado.texto); },
      cut(id, area) { if (id === raiz().id) return false; this.copy(id, area); remover(id, true); },
      paste(id, area) {
        const img = [...area.files].find((f) => f.type.startsWith('image/')), t = area.getData('text/plain');
        if (img) porImagem(id, img); else if (t.trim()) colar(id, t); else return false;
      },
    });
    const topicos = h('div.mm-lista', { hidden: true });
    ctx.root.append(h('div.pm-main', h('div.mm-palco', d.el, topicos), det.el));

    const atualizar = (animar) => { d.pintar(animar); lista(); det.render(); }, mudar = (k) => { hist.registrar(k); atualizar(); };
    const sugerir = () => { if (!ctx.arquivo) ctx.titulo(raiz().texto.split('\n')[0].slice(0, 60)); }, batizar = () => { est().meta = { ...est().meta, name: raiz().texto }; sugerir(); };

    // ---------------------------------------------------------------- ações
    const ladoLeve = () => { const peso = (s) => raiz().filhos.filter((f) => f.lado === s).reduce((t, f) => t + (mapa.L.get(f.id)?.sub || 30), 0); return peso('right') <= peso('left') ? 'right' : 'left'; };
    function inserir(pai, i, x = {}) {
      const n = no('', x);
      if (pai === raiz()) { n.lado ||= ladoLeve(); n.cor ||= corLivre(raiz()); }
      delete pai.fechado; pai.filhos.splice(i, 0, n);
      return n;
    }
    const nascer = (n) => { d.pintar(); d.editar(n.id, { novo: true }); };
    function acao(nome, id) {
      const r = achar(id); if (!r) return;
      const { n, pai, i } = r;
      if (nome.startsWith('filho')) return nascer(inserir(n, n.filhos.length, n === raiz() && nome !== 'filho' ? { lado: nome.slice(6) } : {}));
      if (nome === 'irmao' || nome === 'antes') return nascer(pai ? inserir(pai, i + (nome === 'irmao' ? 1 : 0), pai === raiz() ? { lado: n.lado } : {}) : inserir(n, n.filhos.length));
      if (nome === 'recolher') { if (!pai || !n.filhos.length) return; if (n.fechado) delete n.fechado; else n.fechado = true; return mudar(); }
      if (nome === 'apagar') return remover(id);
      if (nome === 'duplicar' && pai) { const c = clonar(n); pai.filhos.splice(i + 1, 0, c); mudar(); return d.selecionar(c.id, true); }
      if (nome.startsWith('mover-')) mover(r, nome.slice(6));
    }
    const clonar = (n) => { const c = JSON.parse(JSON.stringify(n)); andar(c, (x) => { x.id = novoId('mm'); }); return c; };
    function remover(id, quieto) {
      const r = achar(id); if (!r?.pai) return;
      const mesmos = r.pai === raiz() ? r.pai.filhos.filter((f) => f.lado === r.n.lado) : r.pai.filhos, p = mesmos.indexOf(r.n), viz = mesmos[p + 1] || mesmos[p - 1] || r.pai, q = contar(r.n);
      r.pai.filhos.splice(r.i, 1); d.selecionar(null); mudar(); d.selecionar(viz.id);
      if (!quieto && q) aviso(ctx.root, `“${r.n.texto || 'Tópico'}” apagado com ${plural(q, 'tópico', 'tópicos')}`, 'Desfazer', hist.desfazer);
    }
    /** ⌥ com as setas: troca de lugar entre os irmãos; para fora entra no irmão de cima; para dentro sai do pai (ou troca de lado). */
    function mover({ n, pai, i }, dir) {
      if (!pai) return;
      const l = mapa.L.get(n.id), foraDir = mapa.baixo ? 'baixo' : l.lado === 'left' ? 'esq' : 'dir', [menos, mais] = mapa.baixo ? ['esq', 'dir'] : ['cima', 'baixo'], mesmos = pai === raiz() && dois() ? pai.filhos.filter((f) => f.lado === n.lado) : pai.filhos, p = mesmos.indexOf(n);
      if (dir === menos || dir === mais) { const o = mesmos[p + (dir === mais ? 1 : -1)]; if (!o) return; const j = pai.filhos.indexOf(o); pai.filhos[i] = o; pai.filhos[j] = n; }
      else if (dir === foraDir) { const o = mesmos[p - 1]; if (!o) return; pai.filhos.splice(i, 1); tirarRamo(n, pai); delete o.fechado; o.filhos.push(n); }
      else if (pai === raiz()) { if (!dois()) return; n.lado = n.lado === 'left' ? 'right' : 'left'; }
      else { const a = achar(pai.id); pai.filhos.splice(i, 1); if (a.pai === raiz()) { n.lado = pai.lado; n.cor ||= corLivre(raiz()); } a.pai.filhos.splice(a.i + 1, 0, n); }
      mudar(); d.selecionar(n.id, true);
    }
    /** Ramo principal que vira tópico comum perde o lado e a cor automática (herda a do novo pai). */
    const tirarRamo = (n, pai) => { if (pai !== raiz()) return; delete n.lado; if (!n.fixa) delete n.cor; };
    function vizinho(id, dir) {
      const l = mapa.L.get(id), cx = (a) => a.x + a.w / 2, cy = (a) => a.y + a.h / 2, perto = (c, v) => c.sort((a, b) => Math.abs(v(a) - v(l)) - Math.abs(v(b) - v(l)))[0]?.n.id, lateral = mapa.baixo ? cx : cy;
      if (!l) return null;
      const foraDir = mapa.baixo ? ['baixo'] : !l.pai && dois() ? ['esq', 'dir'] : [l.lado === 'left' ? 'esq' : 'dir'];
      if (foraDir.includes(dir)) return perto(l.filhos.filter((f) => l.pai || !dois() || f.lado === (dir === 'esq' ? 'left' : 'right')), lateral);
      if (mapa.baixo ? dir === 'cima' : dir === 'esq' || dir === 'dir') return l.pai?.n.id;
      const s = dir === 'cima' || dir === 'esq' ? -1 : 1, dif = (a) => (lateral(a) - lateral(l)) * s, todos = [...mapa.L.values()].filter((a) => a !== l && dif(a) > 1 && (a.lado === l.lado || !l.pai));
      return (todos.filter((a) => a.nivel === (l.nivel || 1)).sort((a, b) => dif(a) - dif(b))[0] || todos.sort((a, b) => dif(a) - dif(b))[0])?.n.id;
    }
    // Onde o tópico cairia: dentro da caixa de outro vira filho dele; entre dois irmãos, entra no meio.
    function alvo(id, x, y) {
      const levando = new Set(), { L, baixo } = mapa; let melhor = null, menor = 150;
      andar(achar(id).n, (n) => levando.add(n.id));
      const t = baixo ? (mapa.reto ? 'f' : 'v') : mapa.reto ? 'e' : 'c';
      for (const p of L.values()) {
        if (levando.has(p.n.id)) continue;
        if (x > p.x - 4 && x < p.x + p.w + 4 && y > p.y - 3 && y < p.y + p.h + 3) return { pai: p.n.id, antes: null, lado: !p.pai && dois() ? (x < 0 ? 'left' : 'right') : null, guia: `<rect x="${N(p.x - 4)}" y="${N(p.y - 4)}" width="${N(p.w + 8)}" height="${N(p.h + 8)}" rx="${p.E.r + 4}" fill="rgba(var(--accent-rgb), .16)" stroke="var(--accent)" stroke-width="2.5"/>` };
        if (p.n.fechado) continue;
        for (const lado of !p.pai && dois() ? ['right', 'left'] : [p.lado || (baixo ? 'baixo' : 'right')]) {
          const fs = p.filhos.filter((f) => !levando.has(f.n.id) && (p.pai || !dois() || f.lado === lado)), s = lado === 'left' ? -1 : 1;
          const [ox, oy] = p.pai || baixo ? mapa.fora(p) : [s < 0 ? p.x : p.x + p.w, p.y + p.h / 2];
          for (let j = 0; j <= fs.length; j++) {
            const a = fs[j - 1], b = fs[j], gx = [64, 40, 30, 26][Math.min(p.nivel, 3)];
            const pt = baixo ? [a && b ? (a.x + a.w + b.x) / 2 : a ? a.x + a.w + 36 : b ? b.x - 36 : ox, (a || b)?.y + 11 || p.y + p.h + 40] : [(a || b) ? (s < 0 ? (a || b).x + (a || b).w : (a || b).x) : ox + s * gx, a && b ? (a.y + a.h + b.y) / 2 : a ? a.y + a.h + 14 : b ? b.y - 14 : oy];
            const dist = Math.hypot((x - pt[0] - (baixo ? 0 : s * 20)) * .8, y - pt[1]);
            if (dist < menor) { menor = dist; melhor = { pai: p.n.id, antes: b?.n.id || null, depois: a?.n.id || null, lado: !p.pai && dois() ? lado : null, guia: guiaSolta(t, baixo ? [ox, oy, pt[0], pt[1] - 11] : [ox, oy, pt[0], pt[1]], baixo ? pt[0] - 28 : s < 0 ? pt[0] - 56 : pt[0], pt[1] - 11) }; }
          }
        }
      }
      return melhor;
    }
    function soltar(id, a) {
      const { n, pai, i } = achar(id), novo = achar(a.pai).n;
      pai.filhos.splice(i, 1);
      if (pai !== novo) tirarRamo(n, pai);
      if (novo === raiz()) { n.lado = a.lado || n.lado || 'right'; n.cor ||= corLivre(raiz()); }
      delete novo.fechado;
      const p = a.antes ? novo.filhos.findIndex((f) => f.id === a.antes) : a.depois ? novo.filhos.findIndex((f) => f.id === a.depois) + 1 : novo.filhos.length;
      novo.filhos.splice(p, 0, n); mudar(); d.selecionar(id);
    }
    function colar(id, t) {
      const { n } = achar(id), novos = copiado && copiado.texto.trim() === t.trim() ? [clonar(JSON.parse(copiado.n))] : lerTopicos(t);
      if (novos.length) receber(n, novos);
    }
    function receber(n, novos) {
      novos.forEach((x) => { delete x.lado; if (!x.fixa) delete x.cor; if (n === raiz()) { x.lado = ladoLeve(); x.cor ||= corLivre(raiz()); } n.filhos.push(x); if (n === raiz()) mapa = desenharMapa(est(), TEMA.claro); });
      delete n.fechado; mudar(); d.selecionar(novos[novos.length - 1].id, true);
    }
    async function porImagem(id, arq) {
      const f = arq || (await pickFiles({ multiple: false, accept: 'image/*' }))[0]; if (!f) return;
      const i = new Image(); i.src = await dataURL(f);
      try { await i.decode(); } catch { return ctx.notificar('Este arquivo de imagem não pôde ser lido.'); }
      const k = Math.min(1, 640 / Math.max(i.naturalWidth, i.naturalHeight)), c = h('canvas', { width: Math.max(1, Math.round(i.naturalWidth * k)), height: Math.max(1, Math.round(i.naturalHeight * k)) });
      c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
      achar(id).n.img = k === 1 && f.size < 150e3 ? i.src : c.toDataURL(/png|gif|webp|svg/.test(f.type) ? 'image/png' : 'image/jpeg', .86); mudar();
    }
    async function importar() {
      const [f] = await pickFiles({ multiple: false, accept: '.md,.txt,.opml,.markdown' }); if (!f) return;
      const t = await f.text(), novos = /<opml/i.test(t) ? lerOPML(t) : lerTopicos(t);
      if (!novos.length) return ctx.notificar('Nenhum tópico encontrado no arquivo.');
      const alvoN = (d.sel && achar(d.sel)?.n) || raiz(), so = novos.length === 1 && alvoN === raiz() && !raiz().filhos.length;
      if (so) { raiz().texto = novos[0].texto; batizar(); }
      receber(alvoN, so ? novos[0].filhos : novos); d.tela.ajustar();
    }
    const dobrar = (fechar) => { andar(raiz(), (n, p) => { if (!p) return; if (fechar && n.filhos.length) n.fechado = true; else delete n.fechado; }); mudar(); d.tela.ajustar(); };
    function pintarCor(n, c) { if (c) { n.cor = c; n.fixa = true; delete n.tinta; } else { delete n.cor; delete n.fixa; delete n.tinta; if (raiz().filhos.includes(n)) n.cor = corLivre(raiz()); } mudar(); }
    function botao(b, id) {
      const { n } = achar(id);
      if (b === 'dobra') return acao('recolher', id);
      if (b === 'feito') { n.feito = !n.feito; return mudar(); }
      det.abrir(true); det.el.querySelector('.mm-nota textarea')?.focus();
    }
    function menu(id, x, y) {
      const r = id && achar(id);
      if (!r) return showMenu([{ label: 'Novo ramo', action: () => acao('filho', raiz().id) }, { sep: true }, { label: 'Recolher tudo', action: () => dobrar(true) }, { label: 'Abrir tudo', action: () => dobrar(false) }, { sep: true }, { label: 'Ajustar à janela', shortcut: '⌥0', action: () => d.tela.ajustar() }], x, y);
      const { n, pai } = r;
      showMenu([
        { label: 'Editar texto', shortcut: 'F2', action: () => d.editar(id) }, { label: 'Novo filho', shortcut: '⇥', action: () => acao('filho', id) }, pai ? { label: 'Novo irmão', shortcut: '↩', action: () => acao('irmao', id) } : null, { sep: true },
        { label: 'Cor', submenu: [...RAMOS.map((c, i) => ({ label: ['Azul', 'Laranja', 'Verde', 'Roxo', 'Rosa', 'Turquesa', 'Índigo', 'Marrom', 'Vermelho', 'Amarelo'][i], icon: `<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="${c}"/></svg>`, checked: n.cor === c, action: () => pintarCor(n, c) })), { sep: true }, { label: 'Automática', action: () => pintarCor(n, null) }] },
        { label: n.feito == null ? 'Transformar em tarefa' : 'Deixar de ser tarefa', action: () => { if (n.feito == null) n.feito = false; else delete n.feito; mudar(); } }, { label: n.img ? 'Trocar imagem…' : 'Adicionar imagem…', action: () => porImagem(id) }, n.img ? { label: 'Remover imagem', action: () => { delete n.img; n.texto ||= 'Tópico'; mudar(); } } : null,
        { label: n.nota ? 'Ver nota' : 'Adicionar nota', action: () => botao('nota', id) }, { sep: true },
        pai && n.filhos.length ? { label: n.fechado ? 'Abrir ramo' : 'Recolher ramo', shortcut: '␣', action: () => acao('recolher', id) } : null, pai ? { label: 'Duplicar', shortcut: '⌥D', action: () => acao('duplicar', id) } : null, pai ? { label: 'Apagar', shortcut: '⌫', action: () => remover(id) } : null,
      ].filter(Boolean), x, y);
    }

    // ---------------------------------------------------------------- painel Detalhes
    function ficha({ n, pai }) {
      const grava = (k) => (v) => { n[k] = v; if (k === 'nota' && !v) delete n.nota; if (k === 'texto' && !pai) batizar(); hist.registrar(`${k}:${n.id}`); det.quieto(() => { d.pintar(false); lista(); }); }, tarefas = [];
      andar(n, (x) => { if (x !== n && x.feito != null) tarefas.push(x.feito); });
      return [topoDetalhes(pai ? 'Tópico' : 'Tema central', () => det.abrir(false)), areaAuto(n.texto, grava('texto'), { ph: 'Texto', classe: '.pjx-titulo' }),
        pai ? group('Cor do ramo', paleta(n.fixa ? n.cor : '', (c) => pintarCor(n, c))) : null,
        group('Nota', areaViva(n.nota || '', grava('nota'), { ph: 'Detalhes, links, referências…', classe: '.caixa.mm-nota' })),
        group('Imagem', n.img ? h('img.mm-foto', { src: n.img, alt: '' }) : null, h('div.of-row', h('button.btn', { onclick: () => porImagem(n.id) }, n.img ? 'Trocar…' : 'Escolher…'), n.img ? h('button.btn', { onclick: () => { delete n.img; n.texto ||= 'Tópico'; mudar(); } }, 'Remover') : null)),
        pai ? group('Tarefa', h('label.mm-tarefa', marca(n.feito === true, () => { n.feito = n.feito == null ? false : !n.feito; mudar(); }, '#34c759'), h('span', n.feito == null ? 'Não é tarefa' : n.feito ? 'Concluída' : 'Por fazer'), n.feito == null ? null : h('button.btn.small', { onclick: () => { delete n.feito; mudar(); } }, 'Tirar')), tarefas.length ? h('div.of-muted', `${tarefas.filter(Boolean).length} de ${plural(tarefas.length, 'tarefa concluída', 'tarefas concluídas')} neste ramo`) : null) : null,
        pai === raiz() && dois() ? group('Lado', segmentos([['left', 'Esquerda'], ['right', 'Direita']], n.lado, (v) => { n.lado = v; mudar(); })) : null,
        pai ? h('div.qld-fim', h('button.btn', { onclick: () => acao('duplicar', n.id) }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: () => remover(n.id) }, 'Apagar')) : null].filter(Boolean);
    }
    function resumo() {
      let n = 0, fundo = 0; const tarefas = []; andar(raiz(), (x, p, k) => { n++; fundo = Math.max(fundo, k); if (x.feito != null) tarefas.push(x.feito); });
      const linha = (r, v) => h('div.mm-res', h('span', r), h('b', v)), ajuste = (k) => (v) => { est().cais = { ...est().cais, [k]: v }; mudar(); d.tela.ajustar(); };
      return [topoDetalhes('Mapa', () => det.abrir(false)), group('Disposição', segmentos(Object.entries(DISP), est().cais.disposicao || 'dois', ajuste('disposicao'))), group('Linhas', segmentos([['curvas', 'Curvas'], ['retas', 'Retas']], est().cais.linhas || 'curvas', ajuste('linhas'))),
        group('Resumo', linha('Tópicos', String(n)), linha('Níveis', String(fundo)), tarefas.length ? linha('Tarefas concluídas', `${tarefas.filter(Boolean).length} de ${tarefas.length}`) : null),
        group('Atalhos', ...[['⇥', 'Novo filho'], ['↩', 'Novo irmão'], ['← ↑ ↓ →', 'Andar pelo mapa'], ['⌥ e setas', 'Mover o tópico'], ['Espaço', 'Recolher ou abrir'], ['⌫', 'Apagar'], ['F2', 'Editar o texto']].map(([k, t]) => h('div.mm-tecla', h('kbd', k), h('span', t))))];
    }

    // ---------------------------------------------------------------- visão em tópicos
    function lista(foco, fim = true) {
      topicos.hidden = modo !== 'lista'; d.el.hidden = modo === 'lista';
      if (modo !== 'lista' || (foco === undefined && topicos.contains(document.activeElement))) return;
      const L = []; (function f(n, nivel, cor) { L.push([n, nivel, n.cor || cor]); if (!n.fechado || !nivel) n.filhos.forEach((x) => f(x, nivel + 1, n.cor || cor)); }(raiz(), 0, null));
      const y = topicos.scrollTop, ir = (id, f = true) => { const c = topicos.querySelector(`[data-id="${CSS.escape(id)}"] textarea`); if (!c) return; c.focus(); const p = f ? c.value.length : 0; c.setSelectionRange(p, p); };
      const refazer = (id) => { hist.registrar(); lista(id); };
      encher(topicos, h('div.mm-folha', L.map(([n, nivel, cor], pos) => {
        const c = areaViva(n.texto, (v) => { n.texto = v; hist.registrar(`texto:${n.id}`); if (!nivel) batizar(); }, { ph: nivel ? 'Tópico' : 'Tema central' });
        c.campo.addEventListener('focus', () => d.selecionar(n.id));
        c.campo.addEventListener('keydown', (e) => {
          const { pai, i } = achar(n.id), t = c.campo, ini = !t.selectionStart && !t.selectionEnd;
          if (e.isComposing) return;
          const sobe = (p) => { e.preventDefault(); if (L[pos + p]) ir(L[pos + p][0].id); };
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            const [p, j] = !pai || (n.filhos.length && !n.fechado) ? [n, 0] : [pai, i + 1]; refazer(inserir(p, j, p === raiz() && pai ? { lado: n.lado } : {}).id);
          } else if (e.key === 'Tab' && pai) {
            e.preventDefault();
            if (!e.shiftKey && i) { pai.filhos.splice(i, 1); tirarRamo(n, pai); const o = pai.filhos[i - 1]; delete o.fechado; o.filhos.push(n); refazer(n.id); }
            else if (e.shiftKey && pai !== raiz()) { const a = achar(pai.id); pai.filhos.splice(i, 1); if (a.pai === raiz()) { n.lado = pai.lado; n.cor ||= corLivre(raiz()); } a.pai.filhos.splice(a.i + 1, 0, n); refazer(n.id); }
          } else if (e.key === 'Backspace' && !t.value && pai && !n.filhos.length) { e.preventDefault(); pai.filhos.splice(i, 1); refazer(L[pos - 1][0].id); }
          else if (e.altKey && /^Arrow(Up|Down)$/.test(e.key) && pai) { e.preventDefault(); const j = i + (e.key === 'ArrowUp' ? -1 : 1); if (pai.filhos[j]) { pai.filhos.splice(i, 1); pai.filhos.splice(j, 0, n); refazer(n.id); } }
          else if (e.key === 'ArrowUp' && ini) sobe(-1); else if (e.key === 'ArrowDown' && t.selectionStart === t.value.length) sobe(1);
        });
        return h(`div.mm-top.n${Math.min(nivel, 3)}${n.feito ? '.feito' : ''}`, { 'data-id': n.id, style: { '--c': cor || 'var(--text)', paddingLeft: `${Math.max(0, nivel - 1) * 22}px` } },
          nivel ? (n.filhos.length ? ib(n.fechado ? 'dir' : 'baixo', n.fechado ? 'Abrir' : 'Recolher', () => { if (n.fechado) delete n.fechado; else n.fechado = true; hist.registrar(); lista(null); }, '.mm-seta') : h('i.mm-seta')) : null, nivel ? (n.feito == null ? h('i.mm-bola') : marca(n.feito, () => { n.feito = !n.feito; hist.registrar(); lista(null); }, '#34c759')) : null, c);
      })));
      topicos.scrollTop = y; if (foco) ir(foco, fim);
    }
    const ver = (m) => { if (modo === m) return; d.terminar(); modo = m; btnModo.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === m)); lista(null); if (m === 'mapa') { d.pintar(false); d.tela.ajustar(false, true); } else if (estreita(ctx)) det.abrir(false); };
    const btnModo = h('div.segmented.mm-modo', ...[['mapa', 'Mapa'], ['lista', 'Tópicos']].map(([m, r]) => h(`button${m === 'mapa' ? '.on' : ''}`, { 'data-m': m, onclick: () => ver(m) }, r)));

    function render() {
      if (hist.novo()) { d.descartar(); d.selecionar(null); texto = campoBusca.value = ''; if (raiz().texto !== 'Tema central') sugerir(); d.pintar(false); d.tela.ajustar(false, true); lista(null); det.render(); } else atualizar();
    }
    const procurar = (v) => { texto = v; achados = []; vez = -1; const c = casa(); if (c) andar(raiz(), (n) => { if (c(n) && mapa.L.has(n.id)) achados.push(n.id); }); d.pintar(false); if (achados.length) proximo(); };
    const proximo = () => { if (!achados.length) return; vez = (vez + 1) % achados.length; d.selecionar(achados[vez], true); };
    const campoBusca = busca('Buscar', procurar); campoBusca.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); proximo(); } });
    const desenhoClaro = () => svgDe(desenharMapa(est(), TEMA.claro, { arquivo: true }));
    return {
      render, foco: () => { if (!est().raiz.filhos.length && !estreita(ctx)) d.editar(raiz().id); else d.selecionar(raiz().id); },
      barra: [btnModo, campoBusca, bigBtn(G.filho, 'Filho', () => { if (modo === 'lista') ver('mapa'); acao('filho', d.sel || raiz().id); }), bigBtn(G.irmao, 'Irmão', () => { if (modo === 'lista') ver('mapa'); acao('irmao', d.sel || raiz().id); }), det.btn],
      menus: () => {
        const s = d.sel, f = (nome) => () => acao(nome, s), sem = !s || s === raiz().id;
        return {
          Editar: menuEditar(hist),
          Tópico: [{ label: 'Novo filho', shortcut: '⇥', action: () => acao('filho', s || raiz().id) }, { label: 'Novo irmão', shortcut: '↩', disabled: sem, action: f('irmao') }, { label: 'Novo irmão acima', shortcut: '⇧↩', disabled: sem, action: f('antes') }, { sep: true },
            { label: 'Editar texto', shortcut: 'F2', disabled: !s, action: () => d.editar(s) }, { label: 'Recolher ou abrir', shortcut: '␣', disabled: sem, action: f('recolher') }, { label: 'Duplicar', shortcut: '⌥D', disabled: sem, action: f('duplicar') }, { label: 'Adicionar imagem…', disabled: !s, action: () => porImagem(s) }, { sep: true }, { label: 'Apagar', shortcut: '⌫', disabled: sem, action: f('apagar') }],
          Mapa: [{ label: 'Disposição', submenu: Object.entries(DISP).map(([k, label]) => ({ label, checked: (est().cais.disposicao || 'dois') === k, action: () => { est().cais = { ...est().cais, disposicao: k }; mudar(); d.tela.ajustar(); } })) }, { label: modo === 'mapa' ? 'Ver como tópicos' : 'Ver como mapa', action: () => ver(modo === 'mapa' ? 'lista' : 'mapa') }, { sep: true }, { label: 'Recolher tudo', action: () => dobrar(true) }, { label: 'Abrir tudo', action: () => dobrar(false) }, { label: 'Ajustar à janela', shortcut: '⌥0', action: () => d.tela.ajustar() }, { sep: true }, { label: 'Importar tópicos (.md, .txt, .opml)…', action: importar }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => det.abrir() }],
        };
      },
      exportar: [...exportarDesenho(desenhoClaro, () => nomeDoc(ctx)), { sep: true }, { label: 'Tópicos em Markdown', action: () => entregar(new Blob([emMarkdown(raiz())], { type: 'text/markdown' }), `${nomeDoc(ctx)}.md`) }, { label: 'Tópicos em OPML', action: () => entregar(new Blob([emOPML(raiz())], { type: 'text/xml' }), `${nomeDoc(ctx)}.opml`) }],
      imprimir: () => {
        const f = (n) => `<li>${n.feito == null ? '' : n.feito ? '☑ ' : '☐ '}${escHTML(n.texto || 'Imagem')}${n.nota ? `<small>${escHTML(n.nota)}</small>` : ''}${n.filhos.length ? `<ul>${n.filhos.map(f).join('')}</ul>` : ''}</li>`;
        return folha(nomeDoc(ctx), hojeExtenso(), '.m{height:16.2cm;display:flex;align-items:center;justify-content:center}.m svg{max-width:100%;max-height:100%;width:auto;height:auto}.t{break-before:page;columns:2;column-gap:1cm}.t>ul{margin:0}ul{padding-left:16px;margin:2px 0}li{margin:3px 0;break-inside:avoid-column}small{display:block;color:#6e6e73;white-space:pre-wrap}', `<div class="m">${desenhoClaro()}</div><div class="t"><ul>${raiz().filhos.map(f).join('')}</ul></div>`, true);
      },
    };
  },
};
const G = {
  filho: '<rect x="2.5" y="4" width="7" height="5" rx="1.6"/><path d="M6 9v3.5a2 2 0 0 0 2 2h2"/><path d="M14.5 11.5v6M11.5 14.5h6"/>', irmao: '<rect x="3" y="3.5" width="14" height="5" rx="1.6"/><path d="M10 11.5v6M7 14.5h6"/>',
  lapis: '<path d="M13 3.8 16.2 7 7.5 15.7l-4 .8.8-4z"/>', dobra: '<circle cx="10" cy="10" r="6.5"/><path d="M7 10h6"/>', lixo: '<path d="M4.5 6h11M8 6V4.2h4V6M6 6l.7 10.2h6.6L14 6"/>',
};

const ESTILO_DESENHO = `
.dsn-tela { position: absolute; inset: 0; overflow: hidden; background: var(--win-bg); touch-action: none; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; cursor: grab; } .dsn-tela[hidden] { display: none; } .dsn-tela.movendo, .dsn-tela.arrastando, .dsn-tela.arrastando * { cursor: grabbing !important; }
.dsn-svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; } .dsn-item { cursor: default; } .dsn-item.editando .dsn-txt { visibility: hidden; } .dsn-item.fraco { opacity: .22; }
.dsn-anel { fill: none; stroke: var(--accent); stroke-width: 2.5px; vector-effect: non-scaling-stroke; pointer-events: none; } .dsn-item.editando .dsn-anel { stroke-opacity: .55; stroke-width: 4px; } .dsn-alca { cursor: pointer; } .dsn-alca .alvo { fill: transparent; } @media (pointer: fine) { .dsn-alca .alvo { r: 13px; } } .dsn-alca:hover circle:not(.alvo) { filter: brightness(1.12); } [data-bt] { cursor: pointer; }
.dsn-leva { opacity: .28; } .arrastando .dsn-sel { display: none; } .dsn-fantasma { opacity: .88; filter: drop-shadow(0 6px 12px rgba(0, 0, 0, .28)); pointer-events: none; } .dsn-frente { pointer-events: none; } .dsn-nasce { animation: dsnNasce .25s ease-out; } @keyframes dsnNasce { from { opacity: 0; } }
.dsn-camada { position: absolute; inset: 0; overflow: hidden; pointer-events: none; } .dsn-ed { position: absolute; transform-origin: 0 0; margin: 0; padding: 0; border: 0; outline: none; resize: none; overflow: hidden; background: none; pointer-events: auto; overflow-wrap: anywhere; white-space: pre-wrap; border-radius: 3px; caret-color: currentColor; } .dsn-ed::placeholder { color: var(--ph); } .dsn-ed::selection { background: rgba(120, 170, 255, .55); }
.dsn-ctl { position: absolute; right: 14px; bottom: 14px; display: flex; align-items: center; height: 30px; border-radius: 9px; background: var(--material-strong); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--material-border), 0 3px 12px rgba(0, 0, 0, .12); cursor: default; } .dsn-ctl button { border: 0; background: none; height: 30px; width: 32px; display: grid; place-items: center; padding: 0; color: var(--text); border-radius: 9px; } .dsn-ctl button:hover { background: var(--hover); } .dsn-ctl svg { width: 16px; height: 16px; } .dsn-ctl .dsn-pct { width: 46px; font-size: 11.5px; font-variant-numeric: tabular-nums; color: var(--text-2); }
.dsn-barra { display: none; } @media (pointer: coarse) { .dsn-barra:not([hidden]) { display: flex; } .dsn-alca { display: none; } } .dsn-barra { position: absolute; left: 12px; bottom: 12px; border-radius: 14px; background: var(--material-strong); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--material-border), 0 6px 20px rgba(0, 0, 0, .18); padding: 3px; } .dsn-barra button { border: 0; background: none; color: var(--text); min-width: 52px; height: 44px; border-radius: 11px; display: grid; justify-items: center; align-content: center; gap: 2px; padding: 0 4px; } .dsn-barra button:active { background: var(--selected); } .dsn-barra svg { width: 19px; height: 19px; display: block; } .dsn-barra small { font-size: 10px; color: var(--text-2); }
@container pjx (max-width: 760px) { .dsn-ctl { right: 12px; bottom: 20px; } .dsn-z, .dsn-ctl .dsn-pct { display: none !important; } }
`;
const ESTILO = `
.pm-mapa-mental .of-inspector { width: 276px; } .mm-palco { flex: 1; min-width: 0; position: relative; }
.mm-dobra:not(.fechada) { opacity: 0; transition: opacity .12s; } .dsn-item:hover .mm-dobra, .dsn-item.sel .mm-dobra, .dsn-item.rhover .mm-dobra { opacity: 1; } .dsn-item.editando .mm-dobra:not(.fechada) { opacity: 0; } .dsn-item.feito .dsn-txt text { text-decoration: line-through; }
.mm-modo { margin-right: 10px; flex: none; } .mm-modo button { height: 24px; } #os[data-theme="dark"] .mm-modo button.on { background: #636366; } .mm-nota { font-size: 12.5px; } .mm-nota > textarea { min-height: 58px; } .mm-foto { max-width: 100%; max-height: 140px; border-radius: 8px; align-self: flex-start; } .mm-tarefa { display: flex; align-items: center; gap: 8px; } .mm-tarefa .btn { margin-left: auto; }
.mm-res { display: flex; justify-content: space-between; font-size: 12.5px; } .mm-tecla { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-2); } .mm-tecla kbd { font: 600 11px var(--font); color: var(--text); background: var(--field-bg); border-radius: 5px; padding: 2px 6px; min-width: 66px; text-align: center; } @media (pointer: coarse) { .of-group:has(.mm-tecla) { display: none; } }
.mm-lista { position: absolute; inset: 0; overflow: auto; background: var(--win-bg); } .mm-lista[hidden] { display: none; } .mm-folha { max-width: 760px; margin: 0 auto; padding: 26px 28px 80px; } .mm-top { display: flex; align-items: flex-start; gap: 4px; line-height: 20px; font-size: 13.5px; } .mm-top .qld-viva { flex: 1; } .mm-top.n0 { font-size: 24px; line-height: 30px; font-weight: 700; letter-spacing: -.01em; margin-bottom: 8px; } .mm-top.n1 { font-weight: 650; font-size: 15px; margin-top: 6px; } .mm-top.feito textarea { color: var(--text-2); text-decoration: line-through; }
.mm-seta { width: 20px; height: 28px; } .mm-seta svg { width: 13px; height: 13px; } .mm-bola { width: 7px; height: 7px; border-radius: 50%; background: var(--c); margin: 11px 4px 0; flex: none; } .mm-top.n1 .mm-bola { width: 9px; height: 9px; margin: 10px 3px 0; } .mm-top .pjx-marca { width: 16px; height: 16px; margin: 6px 2px 0 0; }
.mm-mini { position: absolute; inset: 0; background: #fff; }
@container pjx (max-width: 760px) { .mm-folha { padding: 16px 12px 80px; } } @media (max-width: 760px) { .mm-modo button { padding: 0 8px; } .mm-modo { margin-right: 4px; } .titlebar:has(.mm-modo) .pjx-busca { display: none; } }
`;
