import { h, clamp, pickFiles, compact } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs, DIRS, kindOf, name as baseName, parent, ext } from '../../vfs.js';
import { appData } from '../../store.js';
import { launch } from '../../core.js';
import { ehDoAparelho } from '../../aparelho.js';
import { closeMenu } from '../../system.js';
import { estilo, bigBtn, menuEm, notify, imprimir } from './kit.js';
import { group, select, ico, dataURL, btnSalvar, entregar, pedirNome } from '../escritorio/comum.js';
import { aviso, encher, estiloComum, estreita, popover, segmentos, teclas, topoDetalhes } from './kanban.js';

const FERR = {
  selecao: ['Selecionar', 'S', '<path d="M3.5 6.5v-3h3M13.5 3.5h3v3M16.5 13.5v3h-3M6.5 16.5h-3v-3" /><path d="M9 3.5h2M9 16.5h2M3.5 9v2M16.5 9v2"/>'],
  pincel: ['Pincel', 'B', '<path d="M16.8 3.2c-3.4 1.2-6.6 4-8.6 7.2l1.8 1.8c3.2-2 6-5.2 7.2-8.6z"/><path d="M7.6 11.4c-2.2 0-3 1.6-3 3 0 1-.6 1.7-1.6 2 2.6 1 6.6.4 6.6-3z"/>'],
  lapis: ['Lápis', 'L', '<path d="M4 16l.9-3.7L13.7 3.5l2.8 2.8-8.8 8.8z"/><path d="m11.9 5.3 2.8 2.8"/>'], marcador: ['Marca-texto', 'M', '<path d="M6.5 12.5 13 4.5l3.5 3-7 7.5H6.5z"/><path d="M6.5 12.5 4.5 15h5M3.5 17.5h13" />'],
  spray: ['Spray', 'Y', '<rect x="6" y="8" width="6.5" height="9.5" rx="1.6"/><path d="M7.5 8V5.8h3.5V8M9.2 5.8V4"/><path d="M13.8 3.8h.1M16 2.6h.1M16 5h.1M18 3.8h.1" stroke-width="2"/>'], borracha: ['Borracha', 'E', '<path d="M8.2 16.5 3.8 12a1.4 1.4 0 0 1 0-2l6.2-6.2a1.4 1.4 0 0 1 2 0l4.4 4.4a1.4 1.4 0 0 1 0 2l-6.2 6.3z"/><path d="m7 7 6.2 6.2M8 16.5h9"/>'],
  balde: ['Balde de tinta', 'G', '<path d="m4 9.8 5.8-5.8 6 6-5 5a1.4 1.4 0 0 1-2 0L4 10.4z"/><path d="M4.2 10h11.4M7.8 2.5l3.4 3.4"/><path d="M17 12.5s1.3 1.7 1.3 2.6a1.3 1.3 0 0 1-2.6 0c0-.9 1.3-2.6 1.3-2.6z" fill="currentColor"/>'],
  gota: ['Conta-gotas', 'I', '<path d="m11 6 3 3-7 7-3.4.4L4 13z"/><path d="m10 5 1.4-1.4a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L15 10z" />'], texto: ['Texto', 'T', '<path d="M4 5.5V3.8h12v1.7M10 3.8v12.4M7.6 16.2h4.8"/>'],
  linha: ['Linha', 'N', '<path d="M4 16 16 4"/>'], seta: ['Seta', 'A', '<path d="M4 16 15.5 4.5M8.5 4.2h7.3v7.3"/>'], retangulo: ['Retângulo', 'R', '<rect x="3.5" y="5" width="13" height="10" rx="1"/>'], elipse: ['Elipse', 'O', '<ellipse cx="10" cy="10" rx="7" ry="5.5"/>'], triangulo: ['Triângulo', 'P', '<path d="M10 4 17 16H3z"/>'], estrela: ['Estrela', 'U', '<path d="m10 3 2.1 4.6 5 .6-3.7 3.4 1 4.9L10 14l-4.4 2.5 1-4.9L2.9 8.2l5-.6z"/>'],
};
const GRUPOS = [['selecao'], ['pincel', 'lapis', 'marcador', 'spray', 'borracha'], ['balde', 'gota', 'texto'], ['linha', 'seta', 'retangulo', 'elipse', 'triangulo', 'estrela']], FORMAS = GRUPOS[3], RISCOS = GRUPOS[1];
const CORES = ['#000000', '#48484a', '#8e8e93', '#d1d1d6', '#ffffff', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00a878', '#30b0c7', '#007aff', '#0a3d91', '#5856d6', '#af52de', '#ff2d55', '#f4b6a6', '#c68642', '#8d5524', '#5c3317'];
const TAMANHOS = { '1600x1000': 'Tela (1600 × 1000)', '1920x1080': 'Full HD (1920 × 1080)', '1080x1080': 'Quadrado (1080 × 1080)', '1080x1500': 'Retrato (1080 × 1500)', '1240x1754': 'Folha A4 (1240 × 1754)' }, LETRAS = { sistema: ['Sistema', '-apple-system, Helvetica, Arial, sans-serif'], georgia: ['Georgia', 'Georgia, serif'], mao: ['Manuscrita', "'Bradley Hand', 'Segoe Print', 'Noteworthy', cursive"], mono: ['Máquina', "Menlo, Consolas, monospace"] };
const PADRAO = { ferr: 'pincel', cor: '#000000', fundo: 'contorno', opac: 100, tol: 32, letra: 'sistema', corpo: 48, tam: { pincel: 12, lapis: 4, marcador: 34, spray: 60, borracha: 44, linha: 6, seta: 6, retangulo: 6, elipse: 6, triangulo: 6, estrela: 6 }, usadas: [] };
const LER = { willReadFrequently: true }, tela = (w, a, de) => { const c = h('canvas', { width: w, height: a }); if (de) c.getContext('2d').drawImage(de, 0, 0); return c; };
const limpo = (r, W, H) => { const x = clamp(Math.floor(r.x), 0, W), y = clamp(Math.floor(r.y), 0, H); return { x, y, w: clamp(Math.ceil(r.x + r.w), 0, W) - x, h: clamp(Math.ceil(r.y + r.h), 0, H) - y }; };

/** Contorno ou preenchimento de uma forma que ocupa a caixa (x, y, w, a); w e a podem ser negativos (linha e seta guardam a direção). */
function pintarForma(g, t, { x, y, w, a }, { cor, esp, fundo }) {
  g.save(); g.strokeStyle = g.fillStyle = cor; g.lineWidth = esp; g.lineCap = g.lineJoin = 'round';
  const p = new Path2D(), X = Math.min(x, x + w), Y = Math.min(y, y + a), W = Math.abs(w), A = Math.abs(a);
  if (t === 'linha' || t === 'seta') {
    const ang = Math.atan2(a, w), comp = Math.hypot(w, a), k = Math.min(comp * .6, 10 + esp * 2.6), fx = x + w, fy = y + a, r = t === 'seta' ? k * .7 : 0;
    g.beginPath(); g.moveTo(x, y); g.lineTo(fx - Math.cos(ang) * r, fy - Math.sin(ang) * r); g.stroke();
    if (t === 'seta') { g.beginPath(); g.moveTo(fx, fy); for (const d of [.46, -.46]) g.lineTo(fx - Math.cos(ang + d) * k, fy - Math.sin(ang + d) * k); g.closePath(); g.lineWidth = Math.max(1, esp * .4); g.fill(); g.stroke(); }
    g.restore(); return;
  }
  if (t === 'retangulo') p.rect(X, Y, W, A); else if (t === 'elipse') p.ellipse(X + W / 2, Y + A / 2, W / 2, A / 2, 0, 0, Math.PI * 2);
  else { const pts = t === 'triangulo' ? [[.5, 0], [1, 1], [0, 1]] : Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? .21 : .5, q = (i * Math.PI) / 5 - Math.PI / 2; return [.5 + Math.cos(q) * r * 1.05, .525 + Math.sin(q) * r * 1.05]; }); pts.forEach(([u, v], i) => p[i ? 'lineTo' : 'moveTo'](X + u * W, Y + v * A)); p.closePath(); }
  if (fundo !== 'contorno') { if (fundo === 'claro') g.globalAlpha *= .25; g.fill(p); if (fundo === 'claro') g.globalAlpha *= 4; }
  if (fundo !== 'cheio') g.stroke(p);
  g.restore();
}
/** Balde: pinta a área da cor clicada e entra por baixo da borda suavizada dos traços, sem deixar halo. */
function encherArea(img, x, y, rgb, tol) {
  const { width: W, height: H, data: d } = img, i0 = (y * W + x) * 4, alvo = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]], feito = new Uint8Array(W * H), t = tol * 2.55, pilha = [x, y], caixa = [x, y, x, y];
  const igual = (k) => { const i = k * 4; return !feito[k] && (alvo[3] < 8 ? d[i + 3] <= t : Math.abs(d[i + 3] - alvo[3]) <= t && Math.abs(d[i] - alvo[0]) <= t && Math.abs(d[i + 1] - alvo[1]) <= t && Math.abs(d[i + 2] - alvo[2]) <= t); };
  while (pilha.length) {
    const py = pilha.pop(); let px = pilha.pop(), k = py * W + px;
    if (!igual(k)) continue;
    while (px > 0 && igual(k - 1)) { px--; k--; }
    const ini = px; let cima = false, baixo = false;
    for (; px < W && igual(k); px++, k++) {
      feito[k] = 1;
      if (py > 0) { const l = igual(k - W); if (l && !cima) pilha.push(px, py - 1); cima = l; }
      if (py < H - 1) { const l = igual(k + W); if (l && !baixo) pilha.push(px, py + 1); baixo = l; }
    }
    caixa[0] = Math.min(caixa[0], ini); caixa[2] = Math.max(caixa[2], px - 1); caixa[1] = Math.min(caixa[1], py); caixa[3] = Math.max(caixa[3], py);
  }
  const r = limpo({ x: caixa[0] - 2, y: caixa[1] - 2, w: caixa[2] - caixa[0] + 5, h: caixa[3] - caixa[1] + 5 }, W, H);
  for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) {
    const k = j * W + i, q = k * 4, a = d[q + 3] / 255;
    if (feito[k] === 1) { if (alvo[3] < 8) { for (let c = 0; c < 3; c++) d[q + c] = d[q + c] * a + rgb[c] * (1 - a); } else for (let c = 0; c < 3; c++) d[q + c] = rgb[c]; d[q + 3] = 255; } else if (a < 1 && alvo[3] < 8 && ((i && feito[k - 1]) || (i < W - 1 && feito[k + 1]) || (j && feito[k - W]) || (j < H - 1 && feito[k + W]) || (i > 1 && feito[k - 2]) || (i < W - 2 && feito[k + 2]) || (j > 1 && feito[k - 2 * W]) || (j < H - 2 && feito[k + 2 * W]))) { for (let c = 0; c < 3; c++) d[q + c] = d[q + c] * a + rgb[c] * (1 - a); d[q + 3] = 255; }
  }
  return r;
}

async function abrirPaint({ path } = {}, app) {
  const O = { ...structuredClone(PADRAO), ...appData.get('paint', {}) }; O.tam = { ...PADRAO.tam, ...O.tam };
  const guardar = () => appData.set('paint', O);
  let [W, H] = compact() ? [1080, 1500] : [1600, 1000], papel = '#ffffff', arquivo = null, sujo = false, flut = null, acao = null, campo = null, caneta = false, espaco = false, feitos = [], desfeitos = [], peso = 0, reduzida = false;
  const v = { x: 0, y: 0, z: 1 }, toques = new Map();
  const root = h('div.pm-app.pm-paint'), toolbar = h('div.of-toolbar');
  const win = wm.open({
    app, title: 'Desenho', width: 1180, height: 760, tall: true, toolbar, content: root, noScroll: true, minWidth: 420, minHeight: 360,
    documento: { nome: () => nomeDesenho(), alterado: () => sujo, salvar: () => salvar() },
  });
  estiloComum(root); estilo('paint', ESTILO);
  const ctx = { win, root, salvar: (c) => salvar(c) };
  let principal = tela(W, H), previa = tela(W, H), g = principal.getContext('2d', LER), p = previa.getContext('2d'), copia = null;
  const folha = h('div.pnt-folha', principal, previa), alcas = h('div.pnt-alcas', { hidden: true }, ...['nw', 'ne', 'sw', 'se'].map((k) => h('i', { 'data-k': k }))), cursor = h('div.pnt-cursor', { hidden: true }), zoomN = h('button', { title: 'Tamanho real', onclick: () => zoom(1) });
  const palco = h('div.pnt-palco', folha, alcas, cursor, h('div.pnt-zoom', h('button', { title: 'Diminuir', onclick: () => zoom(v.z / 1.25) }, '−'), zoomN, h('button', { title: 'Aumentar', onclick: () => zoom(v.z * 1.25) }, '+'), h('button', { title: 'Ajustar à janela', onclick: () => caber(), html: ico('<path d="M4 7.5V4h3.5M12.5 4H16v3.5M16 12.5V16h-3.5M7.5 16H4v-3.5"/>') }))), barraF = h('nav.pnt-ferr'), inspetor = h('aside.of-inspector');
  root.append(h('div.pm-main', barraF, palco, inspetor)); root.classList.toggle('ins-on', !estreita(ctx));
  const titulo = () => win.setTitle(`${arquivo ? baseName(arquivo).replace(/\.[^.]+$/, '') : 'Desenho'}${sujo ? ' — Editado' : ''}`), mudou = () => { if (!sujo) { sujo = true; titulo(); } };

  // ---------------------------------------------------------------- tela
  // Largura e altura sem a animação da janela, que encolhe a medida enquanto ela abre.
  const area = () => { const r = palco.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: palco.clientWidth, height: palco.clientHeight }; }, noPapel = (e) => { const r = area(); return { x: (e.clientX - r.left - v.x) / v.z, y: (e.clientY - r.top - v.y) / v.z }; };
  function ver(n = {}) {
    Object.assign(v, n);
    Object.assign(folha.style, { transform: `translate(${v.x}px, ${v.y}px)`, width: `${W * v.z}px`, height: `${H * v.z}px`, imageRendering: v.z > 3 ? 'pixelated' : '' });
    zoomN.textContent = `${Math.round(v.z * 100)}%`; lugarAlcas(); campo?.lugar();
  }
  function zoom(z, cx, cy) { const r = area(), px = cx == null ? r.width / 2 : cx - r.left, py = cy == null ? r.height / 2 : cy - r.top, n = clamp(z, .08, 12), k = n / v.z; ver({ z: n, x: px - (px - v.x) * k, y: py - (py - v.y) * k }); }
  function caber() { const r = area(), m = estreita(ctx) ? 12 : 34, z = Math.min((r.width - 2 * m) / W, (r.height - 2 * m) / H, 1); if (r.width) ver({ z, x: (r.width - W * z) / 2, y: (r.height - H * z) / 2 }); }
  function pintarPapel() { folha.classList.toggle('vazado', !papel); folha.style.backgroundColor = papel || ''; }

  // ---------------------------------------------------------------- desfazer: guarda só o pedaço que mudou
  function registrar(op) { feitos.push(op); peso += op.peso; desfeitos = []; while (peso > 220e6 && feitos.length > 1) peso -= feitos.shift().peso; mudou(); botoes(); }
  const comecar = () => { copia = tela(W, H, principal); };
  function terminar(r0) {
    const r = limpo(r0, W, H), c = copia; copia = null;
    if (r.w < 1 || r.h < 1) return;
    const antes = c.getContext('2d').getImageData(r.x, r.y, r.w, r.h), depois = g.getImageData(r.x, r.y, r.w, r.h);
    registrar({ peso: r.w * r.h * 8, volta: () => g.putImageData(antes, r.x, r.y), vai: () => g.putImageData(depois, r.x, r.y) });
  }
  function trocarTela(c, fundo = papel) { principal.replaceWith(c); principal = c; g = c.getContext('2d', LER); W = c.width; H = c.height; const q = tela(W, H); previa.replaceWith(q); previa = q; p = q.getContext('2d'); papel = fundo; pintarPapel(); caber(); renderInspetor(); }
  /** Operação na folha inteira (tamanho, girar, abrir imagem). */
  function inteira(c, fundo = papel) { const a = [principal, papel], b = [c, fundo]; trocarTela(...b); registrar({ peso: (a[0].width * a[0].height + c.width * c.height) * 4, volta: () => trocarTela(...a), vai: () => trocarTela(...b) }); }
  function desfazer() { if (campo) return campo.fim(false); if (flut) return soltarFlut(false); const o = feitos.pop(); if (!o) return undefined; o.volta(); peso -= o.peso; desfeitos.push(o); mudou(); return botoes(); }
  function refazer() { const o = desfeitos.pop(); if (!o) return; o.vai(); peso += o.peso; feitos.push(o); mudou(); botoes(); }
  const botoes = () => { bDes.disabled = !feitos.length && !flut; bRef.disabled = !desfeitos.length; };

  // ---------------------------------------------------------------- peça solta: forma recém-desenhada, imagem colada ou seleção; dá para mover e redimensionar antes de fixar
  function porFlut(f) { flut = f; pintarFlut(); lugarAlcas(); botoes(); }
  function pintarFlut() { p.clearRect(0, 0, W, H); if (!flut) return; p.save(); p.globalAlpha = flut.alfa ?? 1; flut.pinta(p, flut); p.restore(); }
  function lugarAlcas() { alcas.hidden = !flut; if (!flut) return; const x = Math.min(flut.x, flut.x + flut.w), y = Math.min(flut.y, flut.y + flut.a); Object.assign(alcas.style, { left: `${x * v.z + v.x}px`, top: `${y * v.z + v.y}px`, width: `${Math.abs(flut.w) * v.z}px`, height: `${Math.abs(flut.a) * v.z}px` }); }
  function soltarFlut(fixa = true) {
    const f = flut; if (!f) return; flut = null; lugarAlcas(); p.clearRect(0, 0, W, H);
    if (fixa && !(f.parado?.(f))) { if (!copia) comecar(); g.save(); g.globalAlpha = f.alfa ?? 1; f.pinta(g, f); g.restore(); const m = (f.margem || 0) + 3, r = { x: Math.min(f.x, f.x + f.w) - m, y: Math.min(f.y, f.y + f.a) - m, w: Math.abs(f.w) + 2 * m, h: Math.abs(f.a) + 2 * m }; if (f.de) { const x = Math.min(r.x, f.de.x), y = Math.min(r.y, f.de.y); r.w = Math.max(r.x + r.w, f.de.x + f.de.w) - x; r.h = Math.max(r.y + r.h, f.de.y + f.de.h) - y; r.x = x; r.y = y; } terminar(r); } else { if (f.de && copia) { g.clearRect(0, 0, W, H); g.drawImage(copia, 0, 0); } copia = null; }
    botoes();
  }
  function recortar(q) { // levanta os pixels da seleção
    const r = limpo(q, W, H); if (r.w < 3 || r.h < 3) return;
    comecar(); const c = h('canvas', { width: r.w, height: r.h }); c.getContext('2d').drawImage(principal, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h); g.clearRect(r.x, r.y, r.w, r.h);
    porFlut({ x: r.x, y: r.y, w: r.w, a: r.h, de: r, img: c, pinta: (k, f) => k.drawImage(c, f.x, f.y, f.w, f.a), parado: (f) => f.x === r.x && f.y === r.y && f.w === r.w && f.a === r.h });
  }
  function porImagem(img, aviso1) {
    soltarFlut(); const k = Math.min(1, (W * .9) / img.width, (H * .9) / img.height), w = Math.round(img.width * k), a = Math.round(img.height * k), c = h('canvas', { width: img.width, height: img.height }); c.getContext('2d').drawImage(img, 0, 0);
    porFlut({ x: Math.round((W - w) / 2), y: Math.round((H - a) / 2), w, a, img: c, pinta: (q, f) => q.drawImage(c, f.x, f.y, f.w, f.a) }); if (aviso1) aviso(root, 'Arraste ou redimensione a imagem e clique fora para fixar');
  }
  const bitmap = async (blob) => { const i = new Image(); i.src = await dataURL(blob); await i.decode(); return i; };

  // ---------------------------------------------------------------- traços
  const cor = () => O.cor, rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), usar = (c) => { O.cor = c; if (!CORES.includes(c)) O.usadas = [c, ...O.usadas.filter((x) => x !== c)].slice(0, 10); guardar(); renderInspetor(); renderFerr(); };
  function riscar(e) {
    const f = O.ferr, base = O.tam[f], apaga = f === 'borracha', k = apaga ? g : p, lim = [Infinity, Infinity, -Infinity, -Infinity]; let ant = null, meio = null, larg = null, timer = 0, pos = null;
    comecar(); k.save(); k.lineCap = k.lineJoin = 'round'; k.strokeStyle = k.fillStyle = apaga ? '#000' : cor(); if (apaga) k.globalCompositeOperation = 'destination-out';
    previa.style.opacity = f === 'marcador' ? O.opac / 220 : O.opac / 100; previa.style.mixBlendMode = f === 'marcador' ? 'multiply' : '';
    const marca = (x, y, r) => { lim[0] = Math.min(lim[0], x - r); lim[1] = Math.min(lim[1], y - r); lim[2] = Math.max(lim[2], x + r); lim[3] = Math.max(lim[3], y + r); };
    const largura = (q, ev) => { const pr = ev.pointerType === 'pen' && ev.pressure > 0 ? .25 + ev.pressure * 1.5 : 1; if (f !== 'pincel') return base * (ev.pointerType === 'pen' && f === 'lapis' ? .5 + ev.pressure : 1); const vel = ant && ev.pointerType !== 'pen' ? clamp(1.25 - Math.hypot(q.x - ant.x, q.y - ant.y) * v.z / 70, .5, 1.15) : 1, n = base * pr * vel; return larg == null ? n * (ev.pointerType === 'pen' ? 1 : .8) : larg + (n - larg) * .3; };
    const jato = () => { const r = base / 2; for (let i = 0; i < 16 + base * .6; i++) { const a = Math.random() * 6.283, d = Math.random() ** .62 * r, s = .9 + Math.random() * Math.max(1.2, base / 34); k.globalAlpha = .35 + Math.random() * .5; k.beginPath(); k.arc(pos.x + Math.cos(a) * d, pos.y + Math.sin(a) * d, s, 0, 7); k.fill(); } marca(pos.x, pos.y, r + 4); };
    const ponto = (ev) => {
      const q = noPapel(ev);
      if (f === 'spray') { pos = q; jato(); return; }
      const n = largura(q, ev); marca(q.x, q.y, Math.max(n, larg || 0) + 2);
      if (!ant) { k.beginPath(); k.arc(q.x, q.y, n / 2, 0, 7); k.fill(); meio = q; } else { const m = { x: (ant.x + q.x) / 2, y: (ant.y + q.y) / 2 }; k.lineWidth = n; k.beginPath(); k.moveTo(meio.x, meio.y); k.quadraticCurveTo(ant.x, ant.y, m.x, m.y); k.stroke(); meio = m; }
      larg = n; ant = q;
    };
    ponto(e); if (f === 'spray') timer = setInterval(jato, 34);
    return {
      mover(ev) { const l = ev.getCoalescedEvents?.() || []; for (const x of l.length ? l : [ev]) ponto(x); },
      fim(ok) {
        clearInterval(timer); if (ok && ant && meio && f !== 'spray') { k.lineWidth = larg; k.beginPath(); k.moveTo(meio.x, meio.y); k.lineTo(ant.x, ant.y); k.stroke(); } k.restore();
        if (!ok) { if (apaga) { g.clearRect(0, 0, W, H); g.drawImage(copia, 0, 0); } copia = null; } else { if (!apaga) { g.save(); g.globalAlpha = f === 'marcador' ? O.opac / 220 : O.opac / 100; if (f === 'marcador') g.globalCompositeOperation = 'multiply'; g.drawImage(previa, 0, 0); g.restore(); } terminar({ x: lim[0], y: lim[1], w: lim[2] - lim[0], h: lim[3] - lim[1] }); }
        p.clearRect(0, 0, W, H); previa.style.opacity = previa.style.mixBlendMode = '';
      },
    };
  }
  function formar(e) {
    const a = noPapel(e), t = O.ferr, sel = t === 'selecao', esp = O.tam[t] || 0, est = { cor: cor(), esp, fundo: O.fundo }; let q = null;
    const mover = (ev) => {
      const b = noPapel(ev); let w = b.x - a.x, al = b.y - a.y;
      if ((t === 'linha' || t === 'seta')) { const ang = Math.atan2(al, w), passo = Math.PI / 4, n = Math.round(ang / passo) * passo; if (ev.shiftKey || Math.abs(ang - n) < .045) { const c = Math.hypot(w, al); w = Math.cos(n) * c; al = Math.sin(n) * c; } } else if (ev.shiftKey) { const m = Math.max(Math.abs(w), Math.abs(al)); w = Math.sign(w || 1) * m; al = Math.sign(al || 1) * m; }
      q = { x: a.x, y: a.y, w, a: al }; p.clearRect(0, 0, W, H);
      if (sel) { alcas.hidden = false; alcas.classList.add('tracejada'); flut = null; const f = flut; flut = q; lugarAlcas(); flut = f; } else { p.save(); p.globalAlpha = O.opac / 100; pintarForma(p, t, q, est); p.restore(); }
    };
    return { mover, fim(ok) {
      alcas.hidden = true; alcas.classList.remove('tracejada'); p.clearRect(0, 0, W, H);
      if (!ok || !q || Math.hypot(q.w, q.a) < 4) return;
      if (sel) { recortar({ x: Math.min(q.x, q.x + q.w), y: Math.min(q.y, q.y + q.a), w: Math.abs(q.w), h: Math.abs(q.a) }); return; }
      porFlut({ ...q, alfa: O.opac / 100, forma: t, est, margem: esp * 2 + 14, pinta: (k, f) => pintarForma(k, t, f, f.est) });
    } };
  }
  function puxarFlut(e, k) {
    const o = { x: flut.x, y: flut.y, w: flut.w, a: flut.a }, i = noPapel(e), livre = !flut.img, X = Math.min(o.x, o.x + o.w), Y = Math.min(o.y, o.y + o.a), Wd = Math.abs(o.w), Al = Math.abs(o.a);
    return { mover(ev) {
      const b = noPapel(ev), dx = b.x - i.x, dy = b.y - i.y;
      if (!k) Object.assign(flut, { x: o.x + (flut.img ? Math.round(dx) : dx), y: o.y + (flut.img ? Math.round(dy) : dy) }); else {
        let x1 = X, y1 = Y, x2 = X + Wd, y2 = Y + Al; if (k.includes('w')) x1 = Math.min(x1 + dx, x2 - 4); else x2 = Math.max(x2 + dx, x1 + 4); if (k.includes('n')) y1 = Math.min(y1 + dy, y2 - 4); else y2 = Math.max(y2 + dy, y1 + 4);
        if (livre === ev.shiftKey && Wd && Al) { const s = Math.max((x2 - x1) / Wd, (y2 - y1) / Al); if (k.includes('w')) x1 = x2 - Wd * s; else x2 = x1 + Wd * s; if (k.includes('n')) y1 = y2 - Al * s; else y2 = y1 + Al * s; }
        Object.assign(flut, { x: o.w < 0 ? x2 : x1, w: o.w < 0 ? x1 - x2 : x2 - x1, y: o.a < 0 ? y2 : y1, a: o.a < 0 ? y1 - y2 : y2 - y1 });
      }
      pintarFlut(); lugarAlcas();
    }, fim() { botoes(); } };
  }
  function escrever(e) {
    const q = noPapel(e), t = h('textarea.pnt-texto', { rows: 1, 'aria-label': 'Texto', spellcheck: true }), fonte = () => `600 ${O.corpo}px ${LETRAS[O.letra][1]}`;
    let feito = false;
    const lugar = () => { Object.assign(t.style, { left: `${q.x * v.z + v.x}px`, top: `${q.y * v.z + v.y}px`, font: `600 ${O.corpo * v.z}px/1.2 ${LETRAS[O.letra][1]}`, color: O.cor, width: '0', height: '0' }); t.style.width = `${Math.max(40, t.scrollWidth + O.corpo * v.z * .4)}px`; t.style.height = `${t.scrollHeight}px`; };
    const fim = (ok) => {
      if (feito) return; feito = true; campo = null; t.remove(); const l = t.value.replace(/\s+$/, '').split('\n'); if (!ok || !t.value.trim()) return;
      comecar(); g.save(); g.font = fonte(); g.fillStyle = cor(); g.globalAlpha = O.opac / 100; g.textBaseline = 'top'; l.forEach((x, i) => g.fillText(x, q.x, q.y + O.corpo * (.12 + i * 1.2))); const w = Math.max(...l.map((x) => g.measureText(x).width)); g.restore(); terminar({ x: q.x - 12, y: q.y - 12, w: w + 24 + O.corpo * .3, h: O.corpo * 1.2 * l.length + 24 });
    };
    q.y -= O.corpo * .6; t.addEventListener('input', lugar); t.addEventListener('keydown', (k) => { k.stopPropagation(); if (k.key === 'Escape') fim(false); else if (k.key === 'Enter' && (k.metaKey || k.ctrlKey)) fim(true); }); t.addEventListener('pointerdown', (k) => k.stopPropagation());
    palco.append(t); campo = { fim, lugar }; lugar(); setTimeout(() => t.focus({ preventScroll: true }));
  }
  function corEm(q) { const x = Math.floor(q.x), y = Math.floor(q.y); if (x < 0 || y < 0 || x >= W || y >= H) return null; const [r, b, c, a] = g.getImageData(x, y, 1, 1).data, f = rgb(papel || '#ffffff'); return `#${[r, b, c].map((n, i) => Math.round(n * (a / 255) + f[i] * (1 - a / 255)).toString(16).padStart(2, '0')).join('')}`; }
  const moverTela = (e) => { const x = v.x - e.clientX, y = v.y - e.clientY; palco.classList.add('pegando'); return { mover: (k) => ver({ x: x + k.clientX, y: y + k.clientY }), fim: () => palco.classList.remove('pegando') }; };
  function pinca() {
    const m = () => { const [a, b] = [...toques.values()]; return { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, t: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1 }; }; let ant = m(); const t0 = performance.now(), ini = ant; let andou = false;
    return { pinca: true, mover() { if (toques.size < 2) return; const n = m(); if (Math.hypot(n.x - ini.x, n.y - ini.y) > 8 || Math.abs(n.t - ini.t) > 10) andou = true; ver({ x: v.x + n.x - ant.x, y: v.y + n.y - ant.y }); zoom(v.z * (n.t / ant.t), n.x, n.y); ant = n; }, fim() { if (!andou && performance.now() - t0 < 280) desfazer(); } }; // toque rápido com dois dedos desfaz
  }

  palco.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.pnt-zoom, .pnt-texto') || e.button === 2) return;
    if (e.pointerType === 'touch') { toques.set(e.pointerId, e); if (toques.size === 2) { if (acao && !acao.pinca) acao.fim(false); acao = pinca(); return; } if (toques.size > 2) return; }
    if (acao) return;
    e.preventDefault();
    if (e.pointerType === 'pen') caneta = true;
    if (campo) { campo.fim(true); if (O.ferr === 'texto') return; }
    const k = e.target.closest('.pnt-alcas i')?.dataset.k, t = O.ferr, q = noPapel(e);
    if (e.button === 1 || espaco || (caneta && e.pointerType === 'touch')) acao = moverTela(e);
    else if (flut && (k || e.target.closest('.pnt-alcas'))) acao = puxarFlut(e, k);
    else {
      const tinha = !!flut; if (tinha) soltarFlut();
      if (t === 'gota') { const c = corEm(q); if (c) usar(c); return; }
      if (t === 'balde') { const x = Math.floor(q.x), y = Math.floor(q.y); if (x < 0 || y < 0 || x >= W || y >= H) return; comecar(); const img = g.getImageData(0, 0, W, H), r = encherArea(img, x, y, rgb(cor()), O.tol); g.putImageData(img, 0, 0, r.x, r.y, r.w, r.h); terminar(r); return; }
      if (t === 'texto') { escrever(e); return; }
      acao = RISCOS.includes(t) ? (tinha && e.target.closest('.pnt-folha') === null ? null : riscar(e)) : formar(e);
      if (!acao) return;
    }
    acao.id = e.pointerId; try { palco.setPointerCapture(e.pointerId); } catch { /* ponteiro do controle remoto não tem captura */ }
  });
  const andar = (e) => { if (toques.has(e.pointerId)) toques.set(e.pointerId, e); if (acao && (acao.pinca || acao.id === e.pointerId)) acao.mover(e); if (e.pointerType !== 'touch') mostrarCursor(e); }, largar = (ok) => (e) => { const era = toques.delete(e.pointerId); if (!acao || (acao.pinca ? !era || toques.size > 1 : acao.id !== e.pointerId)) return; const a = acao; acao = null; a.fim(ok); }, sobe = largar(true), some = largar(false);
  function mostrarCursor(e) { const r = area(), d = (O.tam[O.ferr] || 0) * v.z, on = RISCOS.includes(O.ferr) && !espaco && !flut && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom && e.target.closest?.('.pnt-palco') === palco && !e.target.closest('.pnt-zoom'); cursor.hidden = !on; palco.classList.toggle('sem-cursor', on && d > 7); if (on) Object.assign(cursor.style, { width: `${d}px`, height: `${d}px`, transform: `translate(${e.clientX - r.left - d / 2}px, ${e.clientY - r.top - d / 2}px)` }); }
  addEventListener('pointermove', andar); addEventListener('pointerup', sobe); addEventListener('pointercancel', some);
  palco.addEventListener('pointerleave', () => { cursor.hidden = true; });
  palco.addEventListener('wheel', (e) => { e.preventDefault(); if (e.ctrlKey || e.metaKey) zoom(v.z * Math.exp(-clamp(e.deltaY, -60, 60) * .01), e.clientX, e.clientY); else { const so = e.shiftKey && !e.deltaX; ver({ x: v.x - (so ? e.deltaY : e.deltaX), y: v.y - (so ? 0 : e.deltaY) }); } }, { passive: false });
  palco.addEventListener('contextmenu', (e) => e.preventDefault());
  palco.addEventListener('dragover', (e) => e.preventDefault()); palco.addEventListener('drop', async (e) => { e.preventDefault(); const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/')); if (f) porImagem(await bitmap(f), true); });

  // ---------------------------------------------------------------- arquivo
  const composta = (fundo = papel) => { const c = tela(W, H), k = c.getContext('2d'); if (fundo) { k.fillStyle = fundo; k.fillRect(0, 0, W, H); } k.drawImage(principal, 0, 0); return c; }, blobDe = (tipo = 'image/png', fundo) => { if (campo) campo.fim(true); soltarFlut(); return new Promise((ok) => composta(fundo).toBlob(ok, tipo, .92)); };
  const nomeDesenho = () => win.title.replace(/ — Editado$/, '').replace(/\.[a-z]{3,4}$/i, '');
  async function salvar(como = false) {
    let p = arquivo;
    if (!p || como || reduzida || ext(p) !== 'png') {
      p = await pedirNome(arquivo ? nomeDesenho() : `Desenho ${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}`, 'png', { pasta: DIRS.images, atual: reduzida ? null : arquivo, win });
      if (!p) return false;
    }
    try { await vfs.writeFile(p, await blobDe(), 'image/png'); } catch (e) { notify('Paint', `Não foi possível salvar: ${e.message}`, app.id); return false; }
    arquivo = p; sujo = reduzida = false; win.data.path = p; titulo(); aviso(root, 'Desenho salvo', ...(ehDoAparelho(p) ? [] : ['Mostrar', () => launch('arquivos', { path: parent(p), selecionar: p })]));
    return true;
  }
  /** Abre uma imagem como desenho. O que é transparente continua transparente, e a imagem reduzida não é gravada por cima da original. */
  async function carregar(blob, caminho) {
    const i = await bitmap(blob), w = i.naturalWidth || 1024, a = i.naturalHeight || 1024, k = Math.min(1, 4096 / Math.max(w, a)), c = tela(Math.max(1, Math.round(w * k)), Math.max(1, Math.round(a * k))), x = c.getContext('2d', LER);
    x.drawImage(i, 0, 0, c.width, c.height);
    const d = x.getImageData(0, 0, c.width, c.height).data; let n = 3; while (n < d.length && d[n] === 255) n += 4;
    trocarTela(c, n < d.length ? '' : '#ffffff'); feitos = []; desfeitos = []; peso = 0; arquivo = caminho; win.data.path = caminho; sujo = false; reduzida = k < 1; titulo(); botoes();
    if (reduzida) aviso(root, 'Imagem reduzida para 4096 pixels. Ao salvar, escolha um nome para a cópia.');
  }
  async function abrirImagem(b) {
    const l = (await vfs.all()).filter((n) => n.type === 'file' && n.blob && kindOf(n) === 'image' && !n.path.startsWith(DIRS.trash)).sort((a, c) => c.mtime - a.mtime).slice(0, 24), urls = l.map((n) => URL.createObjectURL(n.blob)), escolher = (n) => { closeMenu(); if (!feitos.length && !sujo) carregar(n.blob, n.path); else launch(app.id, { path: n.path }); };
    popover(b, h('div.pnt-abrir', l.length ? h('div', ...l.map((n, i) => h('button', { title: baseName(n.path), onclick: () => escolher(n) }, h('img', { src: urls[i], alt: '' }), h('small', baseName(n.path))))) : h('p.of-muted', 'Nenhuma imagem no Cais ainda.'), h('button.btn', { onclick: async () => { closeMenu(); const [f] = await pickFiles({ multiple: false, accept: 'image/*' }); if (f) porImagem(await bitmap(f), true); } }, 'Do aparelho…')), () => urls.forEach(URL.revokeObjectURL));
  }
  /** Painel Abrir do Cais (js/aparelho.js), o mesmo do kit; numa versão sem ele, mostra as imagens guardadas. */
  const abrirOutro = () => import('../../aparelho.js').then((m) => m.painelAbrir(app.id, ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg']), () => abrirImagem(bAbrir));
  const copiar = async () => { const f = flut?.img; try { const b = await new Promise((ok) => (f || composta()).toBlob(ok, 'image/png')); await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); aviso(root, f ? 'Seleção copiada' : 'Desenho copiado'); } catch { notify('Paint', 'O navegador não deixou copiar a imagem.', app.id); } };
  const colar = (e) => { if (wm.focused !== win || e.target.closest?.('input, textarea')) return; const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); bitmap(f).then((i) => porImagem(i, true)); } };
  addEventListener('paste', colar);
  const limpar = () => { soltarFlut(false); comecar(); g.clearRect(0, 0, W, H); terminar({ x: 0, y: 0, w: W, h: H }); aviso(root, 'Desenho apagado', 'Desfazer', desfazer); };
  const tudo = () => { soltarFlut(); O.ferr = 'selecao'; renderFerr(); recortar({ x: 0, y: 0, w: W, h: H }); };
  const mudarTamanho = (w, a) => { soltarFlut(); const c = tela(clamp(Math.round(w) || W, 16, 4096), clamp(Math.round(a) || H, 16, 4096)); c.getContext('2d', LER).drawImage(principal, Math.round((c.width - W) / 2), Math.round((c.height - H) / 2)); inteira(c); };
  const girar = (f) => { soltarFlut(); const dir = f === 'dir', c = dir ? tela(H, W) : tela(W, H), k = c.getContext('2d', LER); if (dir) { k.translate(H, 0); k.rotate(Math.PI / 2); } else if (f === 'h') { k.translate(W, 0); k.scale(-1, 1); } else { k.translate(0, H); k.scale(1, -1); } k.drawImage(principal, 0, 0); inteira(c); };

  // ---------------------------------------------------------------- painéis
  function ferramenta(t) { if (campo) campo.fim(true); if (flut) soltarFlut(); O.ferr = t; guardar(); cursor.hidden = true; palco.dataset.f = t; renderFerr(); renderInspetor(); }
  function renderFerr() {
    encher(barraF, h('button.pnt-cor', { title: 'Cor e traço', 'aria-label': 'Cor e traço', style: { '--c': O.cor }, onclick: (e) => popover(e.currentTarget, h('div.pnt-pop', ...ajustes())) }), ...GRUPOS.map((gr) => h('div', ...gr.map((t) => h(`button${O.ferr === t ? '.on' : ''}`, { title: `${FERR[t][0]} (${FERR[t][1]})`, 'aria-label': FERR[t][0], 'aria-pressed': String(O.ferr === t), html: ico(FERR[t][2]), onclick: () => ferramenta(t) })))));
  }
  const faixa = (rot, val, min, max, un, fn) => h('label.pnt-faixa', h('span', rot), h('input', { type: 'range', min, max, value: val, oninput: (e) => { fn(+e.target.value); e.target.nextSibling.textContent = `${e.target.value}${un}`; guardar(); atualizarFlut(); campo?.lugar(); } }), h('b', `${val}${un}`));
  /** Forma ainda solta acompanha cor, espessura e preenchimento. */
  function atualizarFlut() { if (!flut?.forma) return; flut.est = { cor: O.cor, esp: O.tam[flut.forma], fundo: O.fundo }; flut.alfa = O.opac / 100; flut.margem = flut.est.esp * 2 + 14; pintarFlut(); }
  function ajustes() {
    const t = O.ferr, bola = (c) => h(`button${c === O.cor ? '.on' : ''}`, { style: { '--c': c }, 'aria-label': `Cor ${c}`, onclick: (e) => { usar(c); atualizarFlut(); campo?.lugar(); e.target.closest('.pnt-pop')?.replaceChildren(...ajustes()); } });
    return [
      group('Cor', h('div.pjx-cores.pnt-cores', ...CORES.map(bola)), O.usadas.length ? h('div.pjx-cores.pnt-cores', ...O.usadas.map(bola)) : null, h('label.pnt-outra', h('input.of-color', { type: 'color', value: O.cor, onchange: (e) => { usar(e.target.value); atualizarFlut(); }, oninput: (e) => { O.cor = e.target.value; barraF.firstChild.style.setProperty('--c', O.cor); atualizarFlut(); } }), 'Outra cor')),
      O.tam[t] ? group(t === 'borracha' ? 'Borracha' : RISCOS.includes(t) ? FERR[t][0] : 'Traço', faixa('Tamanho', O.tam[t], 1, RISCOS.includes(t) ? 160 : 60, '', (n) => { O.tam[t] = n; }), t === 'borracha' ? null : faixa('Opacidade', O.opac, 5, 100, '%', (n) => { O.opac = n; })) : null,
      FORMAS.includes(t) && !['linha', 'seta'].includes(t) ? group('Preenchimento', segmentos([['contorno', 'Contorno'], ['claro', 'Suave'], ['cheio', 'Cheio']], O.fundo, (x) => { O.fundo = x; guardar(); atualizarFlut(); renderInspetor(); document.querySelector('.pnt-pop')?.replaceChildren(...ajustes()); })) : null,
      t === 'texto' ? group('Texto', select(Object.entries(LETRAS).map(([k, [n]]) => [k, n]), O.letra, (x) => { O.letra = x; guardar(); campo?.lugar(); }), faixa('Tamanho', O.corpo, 12, 240, '', (n) => { O.corpo = n; }), faixa('Opacidade', O.opac, 5, 100, '%', (n) => { O.opac = n; })) : null,
      t === 'balde' ? group('Balde', faixa('Tolerância', O.tol, 0, 90, '%', (n) => { O.tol = n; })) : null,
    ].filter(Boolean);
  }
  function renderInspetor() {
    const y = inspetor.scrollTop, k = `${W}x${H}`, lado = (val, fn) => h('input.pm-field', { type: 'number', min: 16, max: 4096, value: val, onchange: (e) => fn(+e.target.value) });
    encher(inspetor, topoDetalhes(FERR[O.ferr][0], () => detalhes(false)), ...ajustes(), group('Folha', select([...Object.entries(TAMANHOS), ...(TAMANHOS[k] ? [] : [[k, `${W} × ${H}`]])], k, (x) => mudarTamanho(...x.split('x').map(Number))), h('div.pnt-lados', lado(W, (n) => mudarTamanho(n, H)), '×', lado(H, (n) => mudarTamanho(W, n))), segmentos([['#ffffff', 'Branca'], ['#1c1c1e', 'Escura'], ['', 'Transparente']], papel, (x) => { papel = x; pintarPapel(); mudou(); renderInspetor(); })), h('p.of-muted', matchMedia('(hover: hover)').matches ? 'Shift mantém a proporção. ⌘ com a rolagem dá zoom e a barra de espaço move a folha.' : 'Dois dedos movem e dão zoom; um toque rápido com dois dedos desfaz. Com a caneta, o dedo só move a folha.'));
    inspetor.scrollTop = y;
  }
  const btnDet = bigBtn('format', 'Detalhes', () => detalhes()); btnDet.classList.toggle('on', !estreita(ctx));
  function detalhes(on = !root.classList.contains('ins-on')) { root.classList.toggle('ins-on', on); btnDet.classList.toggle('on', on); }
  const bDes = bigBtn('undo', 'Desfazer', desfazer), bRef = bigBtn('redo', 'Refazer', refazer), bAbrir = bigBtn('image', 'Imagem', () => abrirImagem(bAbrir));
  const exportar = () => [{ label: 'PNG', action: async () => entregar(await blobDe(), `${nomeDesenho()}.png`) }, { label: 'PNG sem fundo', action: async () => entregar(await blobDe('image/png', ''), `${nomeDesenho()}.png`) }, { label: 'JPEG', action: async () => entregar(await blobDe('image/jpeg', papel || '#ffffff'), `${nomeDesenho()}.jpg`) }, { sep: true }, { label: 'Copiar imagem', action: copiar }, { label: 'Imprimir ou PDF…', action: impresso }];
  const impresso = async () => { const u = await dataURL(await blobDe('image/png', papel || '#ffffff')); imprimir(`<style>@page{size:A4 ${W > H ? 'landscape' : 'portrait'};margin:1cm}body{margin:0;display:grid;place-items:center}img{max-width:100%;max-height:${W > H ? '18.8cm' : '27.4cm'}}</style><img src="${u}">`, 'Desenho'); };
  toolbar.append(bDes, bRef, h('span.of-tsep'), bAbrir, btnDet, h('span.of-tsep'), btnSalvar(() => salvar()), bigBtn('share', 'Exportar', (e) => menuEm(e.currentTarget, exportar())));
  win.data.menus = () => ({
    Arquivo: [{ label: 'Novo', shortcut: '⌥N', action: () => launch(app.id) }, { label: 'Abrir…', shortcut: '⌥O', action: abrirOutro }, { label: 'Pôr imagem no desenho…', action: async () => { const [f] = await pickFiles({ multiple: false, accept: 'image/*' }); if (f) porImagem(await bitmap(f), true); } }, { sep: true }, { label: 'Salvar', shortcut: '⌥S', action: () => salvar() }, { label: 'Salvar como…', shortcut: '⇧⌥S', action: () => salvar(true) }, { label: 'Exportar', submenu: exportar() }, { sep: true }, { label: 'Imprimir…', shortcut: '⌥P', action: impresso }, { sep: true }, { label: 'Fechar Janela', shortcut: '⌥W', action: () => wm.close(win) }],
    Editar: [{ label: 'Desfazer', shortcut: '⌥Z', disabled: !feitos.length && !flut, action: desfazer }, { label: 'Refazer', shortcut: '⇧⌥Z', disabled: !desfeitos.length, action: refazer }, { sep: true }, { label: 'Copiar', shortcut: '⌘C', action: copiar }, { label: 'Colar imagem', shortcut: '⌘V', action: async () => { try { for (const i of await navigator.clipboard.read()) { const t = i.types.find((x) => x.startsWith('image/')); if (t) return porImagem(await bitmap(await i.getType(t)), true); } aviso(root, 'Não há imagem copiada'); } catch { aviso(root, 'Use ⌘V para colar'); } return null; } }, { label: 'Selecionar Tudo', shortcut: '⌘A', action: tudo }, { sep: true }, { label: 'Limpar desenho', action: limpar }],
    Imagem: [{ label: 'Girar para a direita', action: () => girar('dir') }, { label: 'Espelhar na horizontal', action: () => girar('h') }, { label: 'Espelhar na vertical', action: () => girar('v') }, { sep: true }, { label: 'Tamanho da folha', submenu: Object.entries(TAMANHOS).map(([k, label]) => ({ label, checked: k === `${W}x${H}`, action: () => mudarTamanho(...k.split('x').map(Number)) })) }],
    Ferramentas: GRUPOS.flatMap((gr, i) => [i ? { sep: true } : null, ...gr.map((t) => ({ label: FERR[t][0], shortcut: FERR[t][1], checked: O.ferr === t, action: () => ferramenta(t) }))]).filter(Boolean),
  });
  teclas(ctx, { desfazer, refazer }, (e, digitando) => {
    const ja = !e.shiftKey && (e.metaKey || e.ctrlKey || e.altKey) && { KeyP: impresso, KeyO: abrirOutro }[e.code]; if (ja) { e.preventDefault(); ja(); return; }
    if (digitando) return;
    const mod = e.metaKey || e.ctrlKey, hit = (f) => { e.preventDefault(); f(); };
    if (mod && e.code === 'KeyC') return hit(copiar); if (mod && e.code === 'KeyA') return hit(tudo); if (mod && e.key === '0') return hit(caber); if (mod && (e.key === '+' || e.key === '=')) return hit(() => zoom(v.z * 1.25)); if (mod && e.key === '-') return hit(() => zoom(v.z / 1.25));
    if (mod || e.altKey) return undefined;
    if (e.key === ' ') return hit(() => { espaco = true; palco.classList.add('mao'); });
    if (e.key === 'Escape' && flut) return hit(() => soltarFlut(false)); if (e.key === 'Enter' && flut) return hit(() => soltarFlut()); if ((e.key === 'Backspace' || e.key === 'Delete') && flut) return hit(() => { const d = flut.de; if (d) { flut = null; lugarAlcas(); p.clearRect(0, 0, W, H); terminar(d); botoes(); } else soltarFlut(false); });
    if (flut && /^Arrow/.test(e.key)) return hit(() => { const n = e.shiftKey ? 10 : 1; flut.x += { ArrowLeft: -n, ArrowRight: n }[e.key] || 0; flut.y += { ArrowUp: -n, ArrowDown: n }[e.key] || 0; pintarFlut(); lugarAlcas(); });
    if ((e.key === '[' || e.key === ']') && O.tam[O.ferr]) return hit(() => { O.tam[O.ferr] = clamp(Math.round(O.tam[O.ferr] * (e.key === ']' ? 1.2 : 1 / 1.2) + (e.key === ']' ? 1 : -1)), 1, 160); guardar(); renderInspetor(); });
    const t = Object.keys(FERR).find((k) => FERR[k][1] === e.key.toUpperCase()); return t ? hit(() => ferramenta(t)) : undefined;
  });
  root.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey || e.altKey) && e.code === 'KeyS') { e.preventDefault(); salvar(e.shiftKey); } });
  const soltaEspaco = (e) => { if (e.key === ' ') { espaco = false; palco.classList.remove('mao'); } }; addEventListener('keyup', soltaEspaco);
  let larg = 0; const ro = new ResizeObserver(() => { const r = area(), n = `${Math.round(r.width)}x${Math.round(r.height)}`; if (n !== larg) { larg = n; caber(); } }); ro.observe(palco);
  const sair = wm.on('close', (w) => { if (w !== win) return; sair(); ro.disconnect(); removeEventListener('pointermove', andar); removeEventListener('pointerup', sobe); removeEventListener('pointercancel', some); removeEventListener('paste', colar); removeEventListener('keyup', soltaEspaco); });
  palco.dataset.f = O.ferr; pintarPapel(); renderFerr(); renderInspetor(); botoes(); titulo();
  if (path) { const n = await vfs.get(path); if (n?.blob) try { await carregar(n.blob, path); } catch { notify('Paint', `Não foi possível abrir ${baseName(path)}.`, app.id); } }
  return win;
}
export default { id: 'paint', nome: 'Paint', launch: abrirPaint };

const ESTILO = `
.pm-paint .of-inspector { width: 250px; } .pnt-ferr { width: 92px; flex: none; overflow-y: auto; scrollbar-width: none; padding: 10px 8px; border-right: 1px solid var(--separator); background: var(--sidebar-bg); display: flex; flex-direction: column; align-items: center; gap: 4px; } .pnt-ferr::-webkit-scrollbar { display: none; } .pnt-ferr > div { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; padding: 7px 0 4px; border-top: 1px solid var(--separator); width: 100%; } .pnt-ferr > div button { height: 34px; border: 0; border-radius: 8px; background: none; color: var(--text); display: grid; place-items: center; padding: 0; } .pnt-ferr > div button:hover { background: var(--hover); } .pnt-ferr > div .on { background: var(--accent) !important; color: #fff; } .pnt-ferr svg { width: 20px; height: 20px; }
.pnt-cor { width: 36px; height: 36px; border-radius: 50%; border: 0; background: var(--c); box-shadow: inset 0 0 0 1px rgba(127, 127, 127, .45), 0 0 0 3px var(--win-bg), 0 0 0 4px var(--separator); margin: 4px 0 8px; flex: none; }
.pnt-palco { flex: 1; min-width: 0; position: relative; overflow: hidden; background: #d9d9de; touch-action: none; cursor: crosshair; } #os[data-theme="dark"] .pnt-palco { background: #2a2a2d; } .pnt-palco.sem-cursor { cursor: none; } .pnt-palco.mao, .pnt-palco.mao * { cursor: grab !important; } .pnt-palco.pegando, .pnt-palco.pegando * { cursor: grabbing !important; } .pnt-palco[data-f="texto"] { cursor: text; }
.pnt-folha { position: absolute; left: 0; top: 0; transform-origin: 0 0; box-shadow: 0 1px 4px rgba(0, 0, 0, .25), 0 10px 34px rgba(0, 0, 0, .12); } .pnt-folha canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; } .pnt-folha.vazado { background: repeating-conic-gradient(#e2e2e6 0 25%, #fff 0 50%) 0 0 / 20px 20px; }
.pnt-alcas { position: absolute; box-shadow: 0 0 0 1.5px var(--accent); cursor: move; } .pnt-alcas i { position: absolute; width: 12px; height: 12px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 1.8px var(--accent), 0 1px 4px rgba(0, 0, 0, .3); } .pnt-alcas i::after { content: ""; position: absolute; inset: -10px; } .pnt-alcas [data-k^="n"] { top: -6px; } .pnt-alcas [data-k^="s"] { bottom: -6px; } .pnt-alcas [data-k$="w"] { left: -6px; } .pnt-alcas [data-k$="e"] { right: -6px; } .pnt-alcas [data-k="nw"], .pnt-alcas [data-k="se"] { cursor: nwse-resize; } .pnt-alcas [data-k="ne"], .pnt-alcas [data-k="sw"] { cursor: nesw-resize; } .pnt-alcas.tracejada { box-shadow: none; outline: 1.5px dashed var(--accent); background: rgba(var(--accent-rgb), .08); pointer-events: none; } .pnt-alcas.tracejada i { display: none; }
.pnt-cursor { position: absolute; left: 0; top: 0; border-radius: 50%; pointer-events: none; box-shadow: 0 0 0 1px rgba(0, 0, 0, .65), inset 0 0 0 1px rgba(255, 255, 255, .8); } .pnt-texto { position: absolute; border: 0; outline: 1.5px dashed var(--accent); outline-offset: 4px; background: none; resize: none; overflow: hidden; padding: 0; white-space: pre; caret-color: var(--accent); }
.pnt-zoom { position: absolute; right: 12px; bottom: 12px; display: flex; border-radius: 9px; overflow: hidden; background: var(--material-strong); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--material-border), 0 2px 10px rgba(0, 0, 0, .12); cursor: default; } .pnt-zoom button { border: 0; background: none; color: var(--text); height: 28px; min-width: 30px; padding: 0 7px; font-size: 12px; font-variant-numeric: tabular-nums; display: grid; place-items: center; } .pnt-zoom button:hover { background: var(--hover); } .pnt-zoom button:nth-child(2) { min-width: 48px; } .pnt-zoom svg { width: 16px; height: 16px; }
.pnt-cores { display: grid !important; grid-template-columns: repeat(10, 1fr); gap: 5px !important; max-width: none !important; } .pnt-cores button { width: auto !important; aspect-ratio: 1; height: auto !important; } .pnt-outra { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-2); } .pnt-faixa { display: grid; grid-template-columns: 64px 1fr 36px; gap: 8px; align-items: center; font-size: 12px; } .pnt-faixa input { min-width: 0; } .pnt-faixa b { text-align: right; font-weight: 500; font-variant-numeric: tabular-nums; } .pnt-lados { display: grid; grid-template-columns: 1fr auto 1fr; gap: 6px; align-items: center; color: var(--text-2); } .pnt-pop { width: 248px; } .pnt-pop .of-group:first-child { padding-top: 0; } .pnt-pop .pnt-cores button { min-height: 18px; } .pm-paint .of-big:disabled { opacity: .35; } .pm-paint .pjx-aviso { bottom: 54px; }
.pnt-abrir { width: 330px; max-width: 88vw; display: flex; flex-direction: column; gap: 10px; } .pnt-abrir > div { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; max-height: 300px; overflow-y: auto; } .pnt-abrir div button { border: 0; background: none; padding: 3px; border-radius: 8px; color: var(--text); min-width: 0; } .pnt-abrir div button:hover { background: var(--hover); } .pnt-abrir img { width: 100%; aspect-ratio: 1; object-fit: cover; border-radius: 6px; display: block; background: #fff; } .pnt-abrir small { display: block; font-size: 10px; color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 3px; } .pnt-abrir .btn { align-self: flex-start; } .pnt-abrir p { margin: 0; }
@container pjx (max-width: 760px) { .pm-paint .pm-main { flex-direction: column-reverse; } .pnt-ferr { width: auto; flex-direction: row; overflow: auto hidden; border-right: 0; border-top: 1px solid var(--separator); padding: 6px 10px; } .pnt-ferr > div { display: flex; width: auto; border-top: 0; border-left: 1px solid var(--separator); padding: 0 0 0 6px; margin-left: 4px; } .pnt-ferr > div button { width: 40px; height: 40px; } .pnt-ferr svg { width: 23px; height: 23px; } .pnt-cor { margin: 4px 8px 4px 4px; width: 32px; height: 32px; } }
`;
