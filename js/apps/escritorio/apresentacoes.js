// Apresentações: slides com temas, textos, formas, imagens, tabelas e gráficos, animações e transições, modo de
// apresentação; abre e exporta PowerPoint (.pptx, em pptx-ler.js) e exporta PDF.
import { painelAbrir } from '../../aparelho.js';
import { h, pickFiles, compact, clamp, uid, onContext } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs } from '../../vfs.js';
import { register, launch } from '../../core.js';
import { bigBtn, btnSalvar, tbtn, select, colorInput, sep, group, row, FONTS, galeria, destinoSalvar, semExt, extOf, entregar, menuEm, dataURL, notify, escHTML, limparHTML } from './comum.js';
import { showMenu, perguntar } from '../../system.js';
import { appIcon } from '../../icons.js';
import { corDe, geometria, areaTexto, graficoSVG, textStyle, textoHTML, numerar, lerPptx, escreverPptx, MIDIA, midiaDe, urlDe, novaMidia, prepararImagem, tratarMidia, dataURLparaBlob, carregarFontes, fontesCSS } from './pptx-ler.js';

const W = 1280, H = 720; // tamanho dos decks novos, em px lógicos; os abertos de um arquivo têm deck.w e deck.h próprios
const TEMAS = {
  claro: { nome: 'Claro', bg: '#ffffff', text: '#1d1d1f', title: '#1d1d1f', accent: '#0a84ff', font: FONTS[0][0], tfont: FONTS[0][0] },
  escuro: { nome: 'Escuro', bg: '#1c1c1e', text: '#e5e5ea', title: '#ffffff', accent: '#ff9f0a', font: FONTS[0][0], tfont: FONTS[0][0] },
  gradiente: { nome: 'Violeta', bg: 'linear-gradient(135deg,#4338ca,#a21caf)', text: '#f5f3ff', title: '#ffffff', accent: '#fde047', font: FONTS[5][0], tfont: FONTS[5][0] },
  oceano: { nome: 'Oceano', bg: 'linear-gradient(160deg,#0f766e,#1e3a8a)', text: '#e0f2fe', title: '#ffffff', accent: '#5eead4', font: FONTS[1][0], tfont: FONTS[1][0] },
  papel: { nome: 'Papel', bg: '#f6f1e7', text: '#3a2f25', title: '#2b2118', accent: '#b45309', font: FONTS[2][0], tfont: FONTS[4][0] },
  institucional: { nome: 'Institucional', bg: '#ffffff', text: '#2c3e50', title: '#0b3d91', accent: '#0b3d91', font: FONTS[1][0], tfont: FONTS[1][0], bar: true },
  aurora: { nome: 'Aurora', bg: 'linear-gradient(120deg,#0f172a 0%,#1e293b 55%,#134e4a 100%)', text: '#cbd5e1', title: '#f8fafc', accent: '#34d399', font: FONTS[5][0], tfont: FONTS[5][0] },
};
const LAYOUTS = [['titulo', 'Título'], ['titulo-texto', 'Título e texto'], ['secao', 'Seção'], ['duas', 'Duas colunas'], ['imagem', 'Imagem e legenda'], ['citacao', 'Citação'], ['branco', 'Em branco']];
const SHAPES = [['rect', 'Retângulo'], ['round', 'Retângulo arredondado'], ['ellipse', 'Círculo'], ['triangle', 'Triângulo'], ['arrow', 'Seta'], ['star', 'Estrela'], ['line', 'Linha']];
const MAIS_FORMAS = [['diamond', 'Losango'], ['hexagon', 'Hexágono'], ['chevron', 'Divisa'], ['homePlate', 'Pentágono'], ['leftRightArrow', 'Seta dupla'], ['downArrow', 'Seta para baixo'], ['wedgeRoundRectCallout', 'Balão'], ['cloud', 'Nuvem'], ['heart', 'Coração'], ['donut', 'Rosca'], ['plus', 'Cruz']];
const ANIMS = [['none', 'Nenhuma'], ['fade', 'Aparecer'], ['rise', 'Subir'], ['zoom', 'Ampliar'], ['left', 'Entrar pela esquerda']];
const TRANS = [['fade', 'Dissolver'], ['push', 'Empurrar'], ['zoom', 'Ampliar'], ['none', 'Nenhuma']];
const PONTOS = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 44, 48, 54, 60, 66, 72, 80, 88, 96, 115, 138];

// nomes dos modelos padrão do Office, que ficam em inglês em muitos arquivos
const NOMES = { 'Title Slide': 'Slide de título', 'Title and Content': 'Título e conteúdo', 'Section Header': 'Cabeçalho da seção', 'Two Content': 'Duas partes de conteúdo', Comparison: 'Comparação', 'Title Only': 'Somente título', Blank: 'Em branco', 'Content with Caption': 'Conteúdo com legenda', 'Picture with Caption': 'Imagem com legenda', 'Title and Vertical Text': 'Título e texto vertical', 'Vertical Title and Text': 'Título vertical e texto' };
const alturaDe = (d) => d.h || H;
const temaDe = (d) => (d.theme === 'arquivo' && d.temaArq) || TEMAS[d.theme] || TEMAS.claro;
const mestreDe = (s, d) => (d.theme === 'arquivo' && d.mestres?.[s.mestre]) || null;
/** Pontos por px: num deck de 13,33 pol. (1280 px), 1 px vale 0,75 pt. */
const ptDe = (d) => ((d.inW || 40 / 3) * 72) / W;

const txt = (role, x, y, w, hh, html, st = {}) => ({ id: uid(), type: 'text', role, x, y, w, h: hh, html, st: { size: 28, align: 'left', valign: 'top', ...st }, anim: 'none' });
function slideDe(layout, deck = {}) {
  const s = { id: uid(), layout, bg: null, transition: 'fade', notes: '', els: [] }, doArquivo = deck.layouts?.find((l) => l[0] === layout);
  if (doArquivo) return Object.assign(s, { mestre: layout, transition: 'none', els: JSON.parse(JSON.stringify(doArquivo[2])).map((e) => ({ ...e, id: uid() })) });
  const T = (html, st) => txt('title', 90, 70, W - 180, 110, html, { size: 54, bold: true, ...st });
  if (layout === 'titulo') s.els = [txt('title', 120, 230, W - 240, 150, 'Título da apresentação', { size: 76, bold: true, align: 'center', valign: 'bottom' }), txt('sub', 120, 400, W - 240, 80, 'Subtítulo · nome · data', { size: 30, align: 'center', role: 'sub', opacity: 0.75 })];
  else if (layout === 'titulo-texto') s.els = [T('Título do slide'), txt('body', 90, 210, W - 180, 420, '<ul><li>Primeiro ponto</li><li>Segundo ponto</li><li>Terceiro ponto</li></ul>', { size: 32 })];
  else if (layout === 'secao') s.els = [txt('title', 120, 270, W - 240, 140, 'Seção', { size: 84, bold: true, align: 'left', valign: 'middle' }), { id: uid(), type: 'shape', shape: 'rect', x: 120, y: 420, w: 140, h: 10, fill: 'accent', stroke: null, sw: 0, anim: 'none' }];
  else if (layout === 'duas') s.els = [T('Comparação'), txt('body', 90, 210, 520, 420, '<p><b>Antes</b></p><ul><li>Ponto um</li><li>Ponto dois</li></ul>', { size: 28 }), txt('body', 670, 210, 520, 420, '<p><b>Depois</b></p><ul><li>Ponto um</li><li>Ponto dois</li></ul>', { size: 28 })];
  else if (layout === 'imagem') s.els = [T('Imagem'), { id: uid(), type: 'shape', shape: 'round', x: 90, y: 200, w: 700, h: 430, fill: '#8e8e9333', stroke: null, sw: 0, html: '<p style="text-align:center">Toque duas vezes para<br>trocar por uma imagem</p>', st: { size: 22, align: 'center', valign: 'middle', color: '#8e8e93' }, anim: 'none', placeholder: 'image' }, txt('body', 830, 220, 360, 400, 'Legenda da imagem: explique em uma ou duas frases o que ela mostra.', { size: 24 })];
  else if (layout === 'citacao') s.els = [txt('title', 150, 180, W - 300, 260, '“Uma frase marcante, dita por alguém importante para o tema.”', { size: 52, align: 'center', valign: 'middle', italic: true }), txt('sub', 150, 470, W - 300, 60, '— Nome da pessoa', { size: 26, align: 'center', opacity: 0.7 })];
  const k = alturaDe(deck) / H; if (k !== 1) for (const e of s.els) { e.y = Math.round(e.y * k); e.h = Math.round(e.h * k); }
  return s;
}
const novoDeck = (tema = 'claro') => ({ v: 2, theme: tema, w: W, h: H, inW: 13.3333, slides: [slideDe('titulo'), slideDe('titulo-texto')] });
const novaTabela = (l, c) => ({ id: uid(), type: 'table', x: 240, y: 230, w: 800, h: l * 52, cols: Array(c).fill(800 / c), anim: 'none', rows: Array.from({ length: l }, (_, r) => ({ h: 52, c: Array.from({ length: c }, (__, i) => ({ html: `<p>${r ? '<br>' : `Coluna ${i + 1}`}</p>`, f: r ? (r % 2 ? 'accent1f' : null) : 'accent', b: { b: [1, 'accent66', 'solid'] }, st: { ox: 1, size: 24, align: 'left', valign: 'middle', lh: 1.2, ins: [12, 6, 12, 6], ...(r ? {} : { bold: true, color: 'sobre' }) } })) })) });

// ------------------------------------------------------------------ desenho de um slide (editor, miniatura, PDF e apresentação)
const RAD = Math.PI / 180, f2 = (v) => Math.round(v * 100) / 100;
const hex6 = (f, t, pad = '#000000') => { const c = corDe(f?.s ? f.s[0][1] : f?.pat ? f.a : f, t); return /^#[0-9a-f]{6}/i.test(c || '') ? c.slice(0, 7) : pad; };
let seq = 0;
const paradas = (f, t) => f.s.map(([p, c]) => `<stop offset="${p}" stop-color="${corDe(c, t)}"/>`).join('');
/** Preenchimento para SVG: [valor do atributo, definições]. `cx` é a caixa pintada. */
function tinta(f, [x0, y0, x1, y1], t, rot = 0) {
  if (!f || f.img) return ['none', ''];
  if (typeof f === 'string') return [corDe(f, t), ''];
  const id = `ap${++seq}`, w = x1 - x0, hh = y1 - y0, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, u = 'gradientUnits="userSpaceOnUse"';
  if (f.g === 'lin') {
    const a = (f.ang - (f.fixo ? rot : 0)) * RAD; let dx = Math.cos(a), dy = Math.sin(a);
    if (f.sc) { dx *= w; dy *= hh; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m; }
    const l = (Math.abs(w * dx) + Math.abs(hh * dy)) / 2;
    return [`url(#${id})`, `<linearGradient id="${id}" ${u} x1="${f2(mx - dx * l)}" y1="${f2(my - dy * l)}" x2="${f2(mx + dx * l)}" y2="${f2(my + dy * l)}">${paradas(f, t)}</linearGradient>`];
  }
  if (f.g === 'rad') {
    const cx = x0 + w * ((f.to[0] + 1 - f.to[2]) / 2), cy = y0 + hh * ((f.to[1] + 1 - f.to[3]) / 2), r = Math.hypot(Math.max(cx - x0, x1 - cx), Math.max(cy - y0, y1 - cy));
    return [`url(#${id})`, `<radialGradient id="${id}" ${u} cx="${f2(cx)}" cy="${f2(cy)}" r="${f2(r)}">${paradas(f, t)}</radialGradient>`];
  }
  const { pat, a, b } = f, pc = /^pct(\d+)/.exec(pat)?.[1];
  if (pc) return [`color-mix(in srgb, ${a} ${pc}%, ${b})`, ''];
  const g = /^(dk|wd)/.test(pat) ? 3 : 1.2, n = /^(wd|lg)/.test(pat) ? 12 : /^(nar|sm|lt)/.test(pat) ? 5 : 8, d = [/UpDiag|diagCross|weave|trellis/i.test(pat) && `M-1 ${n + 1}L${n + 1} -1M-1 1L1 -1M${n - 1} ${n + 1}L${n + 1} ${n - 1}`, /DnDiag|diagCross|trellis/i.test(pat) && `M-1 -1L${n + 1} ${n + 1}M${n - 1} -1L${n + 1} 1M-1 ${n - 1}L1 ${n + 1}`, /horz|grid|cross$|brick|plaid/i.test(pat) && `M0 ${n / 2}H${n}`, /vert|grid|cross$|brick|plaid/i.test(pat) && `M${n / 2} 0V${n}`].filter(Boolean).join('');
  return [`url(#${id})`, `<pattern id="${id}" width="${n}" height="${n}" patternUnits="userSpaceOnUse"><rect width="${n}" height="${n}" fill="${b}"/>${d ? `<path d="${d}" stroke="${a}" stroke-width="${g}" fill="none"/>` : `<circle cx="${n / 2}" cy="${n / 2}" r="${n / 5}" fill="${a}"/>`}</pattern>`];
}
const TRACOS = { dot: [1, 3], sysDot: [1, 1], dash: [4, 3], sysDash: [3, 1], lgDash: [8, 3], dashDot: [4, 3, 1, 3], sysDashDot: [3, 1, 1, 1], lgDashDot: [8, 3, 1, 3], sysDashDotDot: [3, 1, 1, 1, 1, 1], lgDashDotDot: [8, 3, 1, 3, 1, 3] };
/** Ponta de linha (seta, losango, círculo) em um extremo do caminho. Devolve o desenho e quanto a linha recua. */
function ponta([tipo, lar, com, min = 2.67], [x, y], [px, py], cor, sw) {
  const b = Math.max(sw, min), k = { sm: 2, med: 3, lg: 5 }, e = tipo === 'arrow' ? 0.5 : 0, w = b * ((k[lar] || 3) + e), l = b * ((k[com] || 3) + e), a = Math.atan2(y - py, x - px) / RAD;
  const d = { triangle: `M0 0L${-l} ${-w / 2}L${-l} ${w / 2}Z`, stealth: `M0 0L${-l} ${-w / 2}L${-l * 0.65} 0L${-l} ${w / 2}Z`, diamond: `M${l / 2} 0L0 ${-w / 2}L${-l / 2} 0L0 ${w / 2}Z`, oval: `M${-l / 2} 0A${l / 2} ${w / 2} 0 1 1 ${l / 2} 0A${l / 2} ${w / 2} 0 1 1 ${-l / 2} 0Z`, arrow: `M${-l} ${-w / 2}L0 0L${-l} ${w / 2}` }[tipo];
  return d ? [`<path d="${d}" transform="translate(${f2(x)} ${f2(y)}) rotate(${f2(a)})" ${tipo === 'arrow' ? `fill="none" stroke="${cor}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="miter"` : `fill="${cor}" stroke="none"`}/>`, { triangle: l * 0.8, stealth: l * 0.6 }[tipo] || 0] : ['', 0];
}
function comPontas(d, el, cor) {
  if ((!el.ini && !el.fim) || /Z/.test(d)) return [d, ''];
  const n = d.match(/-?[\d.]+/g).map(Number), p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]);
  const perto = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01, recua = (i, q, r) => { const m = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]) || 1, k = Math.min(r / m, 0.9); p[i] = [p[i][0] + (q[0] - p[i][0]) * k, p[i][1] + (q[1] - p[i][1]) * k]; };
  let s = ''; const a = p.find((q) => !perto(q, p[0])) || p[0], z = p.length - 1, b = [...p].reverse().find((q) => !perto(q, p[z])) || p[z];
  for (const [t, i, q] of [[el.ini, 0, a], [el.fim, z, b]]) if (t) { const [g, r] = ponta(t, p[i], q, cor, el.sw || 1); s += g; if (r) recua(i, q, r); }
  let i = 0; return [d.replace(/(-?[\d.]+) (-?[\d.]+)/g, () => p[i++].map(f2).join(' ')), s];
}
const sombraCSS = (s, rot = 0) => { if (!s) return ''; const a = s.f ? -rot * RAD : 0, x = s.x * Math.cos(a) - s.y * Math.sin(a), y = s.x * Math.sin(a) + s.y * Math.cos(a); return `filter:drop-shadow(${f2(x)}px ${f2(y)}px ${f2(s.b / 2)}px ${s.c});`; };
const VEU = { darken: ['#000', 0.4], darkenLess: ['#000', 0.2], lighten: ['#fff', 0.4], lightenLess: ['#fff', 0.2] };
function formaPronta(el, t, { edit, mini } = {}) { // formas do PowerPoint (contorno no meio da borda)
  const { w, h: hh } = el, sw = el.sw || 0, g = geometria(el), [fa, fd] = tinta(el.fill, [0, 0, w, hh], t, el.rot), [sa, sd] = tinta(sw ? el.stroke : null, [0, 0, w, hh], t, el.rot), im = el.fill?.img, oco = !el.fill && !el.html; let defs = fd + sd, s = '';
  const tr = TRACOS[el.dash], cap = { rnd: 'round', sq: 'square' }[el.cap] || 'butt', atr = sa === 'none' ? '' : ` stroke="${sa}" stroke-width="${sw}" stroke-linejoin="${el.join || 'round'}" stroke-linecap="${cap}"${tr ? ` stroke-dasharray="${tr.map((v, i) => f2(Math.max(0.01, v + (cap === 'butt' ? 0 : i % 2 ? 1 : -1)) * sw)).join(' ')}"` : ''}`;
  for (const p of g.p) {
    const aberto = p.f === 'none', cor = typeof el.stroke === 'string' ? corDe(el.stroke, t) : hex6(el.stroke, t), [d, pts] = atr ? comPontas(p.d, el, cor) : [p.d, ''], linha = p.s === 0 ? '' : atr;
    if (im && !aberto) {
      const id = `ap${++seq}`, c = el.fill.c || { x: 0, y: 0, w: 1, h: 1 }, m = midiaDe(im), q = el.fill.tile, u = urlDe(im, mini);
      if (q) { const pw = (m?.w || 100) * q.k * q.sx, ph = (m?.h || 100) * q.k * q.sy; defs += `<pattern id="${id}" x="${q.x}" y="${q.y}" width="${f2(pw)}" height="${f2(ph)}" patternUnits="userSpaceOnUse"><image data-m="${im.slice(2)}" href="${u}" width="${f2(pw)}" height="${f2(ph)}" preserveAspectRatio="none"/></pattern>`; s += `<path d="${d}" fill="url(#${id})" fill-opacity="${el.fill.op ?? 1}" fill-rule="evenodd"/>`; } else { defs += `<clipPath id="${id}"><path d="${d}" clip-rule="evenodd"/></clipPath>`; s += `<g clip-path="url(#${id})"><image data-m="${im.slice(2)}" href="${u}" x="${f2(c.x * w)}" y="${f2(c.y * hh)}" width="${f2(c.w * w)}" height="${f2(c.h * hh)}" preserveAspectRatio="none" opacity="${el.fill.op ?? 1}"/></g>`; }
    }
    if (edit && oco && linha) s += `<path d="${d}" fill="none" stroke="transparent" stroke-width="${Math.max(18, sw)}" pointer-events="stroke"/>`;
    s += `<path d="${d}" fill="${aberto ? 'none' : fa}"${p.nz ? '' : ' fill-rule="evenodd"'}${linha}/>${VEU[p.f] && el.fill ? `<path d="${d}" fill="${VEU[p.f][0]}" fill-opacity="${VEU[p.f][1]}"/>` : ''}${pts}`;
  }
  const vira = el.fh || el.fv ? ` transform="translate(${el.fh ? w : 0} ${el.fv ? hh : 0}) scale(${el.fh ? -1 : 1} ${el.fv ? -1 : 1})"` : '';
  return `<svg class="ap-svg" width="${Math.max(1, w)}" height="${Math.max(1, hh)}" style="${sombraCSS(el.sombra, el.rot)}">${defs ? `<defs>${defs}</defs>` : ''}${vira ? `<g${vira}>${s}</g>` : s}</svg>`;
}
const NATIVAS = /^(rect|round|ellipse|triangle|arrow|star|line)$/;
function shapeSVG(el, t, o) {
  if (el.ox || !NATIVAS.test(el.shape)) return formaPronta(el, t, o);
  const { w, h: hh } = el, sw = el.sw || 0, i = sw / 2, [fill, d1] = tinta(el.fill, [0, 0, w, hh], t), [stroke, d2] = tinta(el.stroke, [0, 0, w, hh], t);
  const p = {
    rect: `<rect x="${i}" y="${i}" width="${w - sw}" height="${hh - sw}"/>`,
    round: `<rect x="${i}" y="${i}" width="${w - sw}" height="${hh - sw}" rx="${Math.min(w, hh) * 0.12}"/>`,
    ellipse: `<ellipse cx="${w / 2}" cy="${hh / 2}" rx="${w / 2 - i}" ry="${hh / 2 - i}"/>`,
    triangle: `<path d="M${w / 2} ${i}L${w - i} ${hh - i}H${i}Z"/>`,
    arrow: `<path d="M${i} ${hh * 0.3}H${w * 0.62}V${i}L${w - i} ${hh / 2}L${w * 0.62} ${hh - i}V${hh * 0.7}H${i}Z"/>`,
    star: (() => { const pts = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 0.4 : 1; pts.push(`${w / 2 + (w / 2 - i) * r * Math.cos(a)},${hh / 2 + (hh / 2 - i) * r * Math.sin(a)}`); } return `<polygon points="${pts.join(' ')}"/>`; })(),
    line: `<line x1="0" y1="${hh / 2}" x2="${w}" y2="${hh / 2}" stroke-width="${Math.max(2, sw || 4)}" stroke="${stroke !== 'none' ? stroke : fill}"/>`,
  }[el.shape];
  return `<svg class="ap-svg" width="${w}" height="${hh}" viewBox="0 0 ${w} ${hh}" preserveAspectRatio="none" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"><defs>${d1}${d2}</defs>${p}</svg>`;
}
function imagemHTML(el, t, mini) {
  const c = el.crop, recorta = el.shape && el.shape !== 'rect', caixa = `${el.radius ? `border-radius:${el.radius}px;` : ''}${recorta ? `clip-path:path(evenodd,'${geometria(el).p.filter((p) => p.f !== 'none').map((p) => p.d).join('')}');` : ''}${el.fill ? `background:${corDe(el.fill, t)};` : ''}${el.fh || el.fv ? `transform:scale(${el.fh ? -1 : 1},${el.fv ? -1 : 1});` : ''}`;
  const img = `opacity:${el.opacity ?? 1};${el.filtro ? `filter:${el.filtro};` : ''}${c ? `position:absolute;left:${f2(c.x * 100)}%;top:${f2(c.y * 100)}%;width:${f2(c.w * 100)}%;height:${f2(c.h * 100)}%;object-fit:fill` : `object-fit:${el.fit || 'cover'}`}`;
  const borda = el.stroke && el.sw ? formaPronta({ ...el, ox: 1, shape: recorta ? el.shape : el.radius ? 'roundRect' : 'rect', adj: recorta ? el.adj : { adj: (el.radius / Math.min(el.w, el.h)) * 1e5 }, fill: null, sombra: null }, t) : '';
  return `<div class="ap-rec" style="${caixa}"><img src="${urlDe(el.src, mini)}"${midiaDe(el.src) ? ` data-m="${el.src.slice(2)}"` : ''} style="${img}" draggable="false" alt="${escHTML(el.alt || '')}"></div>${borda}`;
}
const celulaCSS = (c, t) => `${c.f ? `background:${typeof c.f === 'string' ? corDe(c.f, t) : gradCSS(c.f, 2, 1)};` : ''}${['l:left', 'r:right', 't:top', 'b:bottom'].map((q) => { const [k, n] = q.split(':'), b = c.b?.[k]; return b ? `border-${n}:${b[0]}px ${b[2] || 'solid'} ${corDe(b[1], t)};` : ''; }).join('')}`;
function tabelaHTML(el, t) {
  const cel = (c, r, i) => { const s = c.st || {}, v = s.vert ? `writing-mode:vertical-rl;${s.vert === '270' ? 'transform:rotate(180deg);' : ''}margin:auto;` : ''; return `<td${c.cs ? ` colspan="${c.cs}"` : ''}${c.rs ? ` rowspan="${c.rs}"` : ''} style="${celulaCSS(c, t)}vertical-align:${s.valign || 'top'}"><div class="ap-cel ox" data-cel="${r},${i}" style="${textStyle(c, t).replace(/"/g, "'")};padding:${(s.ins ? [s.ins[1], s.ins[2], s.ins[3], s.ins[0]] : [4, 8, 4, 8]).join('px ')}px;${v}">${c.html || '<p><br></p>'}</div></td>`; };
  return `<table class="ap-tab" style="width:${el.w}px"><colgroup>${el.cols.map((c) => `<col style="width:${c}px">`).join('')}</colgroup>${el.rows.map((l, r) => `<tr style="height:${l.h}px">${l.c.map((c, i) => (c.m ? '' : cel(c, r, i))).join('')}</tr>`).join('')}</table>`;
}
function gradCSS(f, w, hh) {
  const s = f.s.map(([p, c]) => `${c} ${f2(p * 100)}%`).join(',');
  if (f.g === 'rad') return `radial-gradient(circle farthest-corner at ${f2(((f.to[0] + 1 - f.to[2]) / 2) * 100)}% ${f2(((f.to[1] + 1 - f.to[3]) / 2) * 100)}%,${s})`;
  const a = f.ang * RAD, ang = f.sc ? Math.atan2(hh * Math.sin(a), w * Math.cos(a)) / RAD : f.ang;
  return `linear-gradient(${f2(ang + 90)}deg,${s})`;
}
/** Fundo do slide em CSS. Aceita texto CSS (decks do app) ou o preenchimento vindo de um arquivo. */
function fundoCSS(f, d, mini) {
  if (!f) return '#ffffff';
  if (typeof f === 'string') return f.replace(/url\((m:[\w-]+)\)/g, (_, m) => `url('${urlDe(m, mini)}')`);
  if (f.s) return gradCSS(f, W, alturaDe(d));
  if (f.pat) return f.b;
  const c = f.c || { x: 0, y: 0, w: 1, h: 1 }, hh = alturaDe(d), m = midiaDe(f.img), q = f.tile;
  return q ? `url('${urlDe(f.img, mini)}') ${q.x}px ${q.y}px/${f2((m?.w || 100) * q.k * q.sx)}px auto repeat` : `url('${urlDe(f.img, mini)}') ${f2(c.x * W)}px ${f2(c.y * hh)}px/${f2(c.w * W)}px ${f2(c.h * hh)}px no-repeat`;
}
const conteudo = (el, t, o = {}) => (el.type === 'image' ? imagemHTML(el, t, o.mini)
  : el.type === 'shape' ? shapeSVG(el, t, o) + (el.html ? textoHTML(el, t, areaTexto(el)) : '')
    : el.type === 'table' ? tabelaHTML(el, t) : el.type === 'chart' ? graficoSVG(el, (c, cx) => tinta(c, cx, t)) : textoHTML(el, t));
const CLASSE = { image: 'ap-img', shape: 'ap-shape', table: 'ap-table', chart: 'ap-chart' };
function elHTML(el, t, o) {
  const box = `left:${el.x}px;top:${el.y}px;width:${el.w}px;height:${el.h}px;${el.rot ? `transform:rotate(${el.rot}deg);` : ''}${el.type === 'image' && el.sombra ? sombraCSS(el.sombra, el.rot) : ''}`;
  const data = o.edit ? ` data-id="${el.id}"` : o.fixo ? '' : ` data-anim="${el.anim || 'none'}"${el.ord != null ? ` data-ord="${el.ord}"` : ''}${el.sai != null ? ` data-sai="${el.sai}"` : ''}${el.link ? ` data-link="${escHTML(el.link)}"` : ''}`;
  return `<div class="ap-el ${CLASSE[el.type] || 'ap-tx'}${el.type === 'shape' && !el.fill && !el.html ? ' oco' : ''}"${data} style="${box}">${conteudo(el, t, o)}</div>`;
}
function slideHTML(slide, deck, { forEdit = false, mini = false } = {}) {
  const t = temaDe(deck), m = mestreDe(slide, deck), bg = slide.bg ?? m?.bg ?? t.bg, o = { edit: forEdit, mini }, n = (deck.slides?.indexOf(slide) ?? 0) + (deck.n1 ?? 1), img = bg?.img;
  const inner = `${img ? `<div class="ap-fundo" style="background:${fundoCSS(bg, deck, mini)};opacity:${bg.op ?? 1}" data-m="${img.slice(2)}"></div>` : ''}${t.bar ? `<div class="ap-bar" style="background:${t.accent}"></div>` : ''}${m && !slide.semMestre && m.els.length ? `<div class="ap-mestre">${m.els.map((e) => elHTML(e, t, { mini, fixo: 1 })).join('')}</div>` : ''}${slide.els.map((e) => elHTML(e, t, o)).join('')}`;
  return `<div class="ap-slide" style="background:${img ? '#ffffff' : fundoCSS(bg, deck, mini)};width:${W}px;height:${alturaDe(deck)}px">${inner.replace(/(<span data-fld="slidenum"[^>]*>)[^<]*/g, `$1${n}`)}</div>`;
}

// ------------------------------------------------------------------ arquivos do app (.capr): JSON com as mídias no fim
/** O .capr pode vir de fora: limpa o HTML e tira dos demais campos o que poderia escapar para a página. */
function sanear(v, k) {
  if (typeof v === 'string') return k === 'html' ? limparHTML(v) : /^(xml|notes|alt|link|nome|t|n|cats|fmt|sep)$/.test(k) ? v : v.replace(/[<>"`]/g, '');
  if (Array.isArray(v)) return v.map((x) => sanear(x, k));
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([q, x]) => [q, sanear(x, q)])) : v;
}
async function lerCapr(texto) {
  const { media, ...cru0 } = JSON.parse(texto), d = sanear(cru0), novas = [];
  for (const [id, v] of Object.entries(media || {})) if (/^\w+$/.test(id) && !MIDIA.has(id)) { const [u, cru] = [v].flat(); novaMidia(await dataURLparaBlob(u), cru ? { cru: await dataURLparaBlob(cru) } : {}, id); novas.push(id); }
  const guarda = async (u) => { const m = novaMidia(await dataURLparaBlob(u)); novas.push(m.slice(2)); return m; }; // decks antigos: imagem dentro do elemento
  for (const s of d.slides) {
    for (const e of s.els) if (/^data:image/.test(e.src || '')) e.src = await guarda(e.src);
    const u = typeof s.bg === 'string' && /url\((data:[^)]+)\)/.exec(s.bg)?.[1]; if (u) s.bg = s.bg.replace(u, await guarda(u));
  }
  d.w = W; d.h ||= H; await carregarFontes(d.fontes);
  const preparar = async () => { for (const id of novas) if (/^image/.test(MIDIA.get(id)?.blob?.type)) await tratarMidia(id, 2400); };
  return { deck: d, preparar };
}
const idsMidia = (json) => new Set([...json.matchAll(/m:([a-z0-9]+)|"m":"([a-z0-9]+)"/g)].map((m) => m[1] || m[2]).filter((id) => MIDIA.has(id)));
async function gravarCapr(deck) {
  const json = JSON.stringify(deck), ids = idsMidia(json);
  const partes = [json.slice(0, -1), ',"media":{']; let n = 0;
  for (const id of ids) { const m = MIDIA.get(id); if (m?.blob) partes.push(`${n++ ? ',' : ''}"${id}":${JSON.stringify(m.cru && m.cru !== m.blob ? [await dataURL(m.blob), await dataURL(m.cru)] : await dataURL(m.blob))}`); }
  return new Blob([...partes, '}}'], { type: 'application/x-cais-apresentacao' });
}

const JANELAS = new Set(); // o que cada janela aberta usa, para soltar as imagens quando a última fechar
const MODELOS = Object.entries(TEMAS).map(([k, t]) => ({ nome: t.nome, tema: k }));

/** Extensões que o painel Abrir mostra. */
const ABRE = ['capr', 'pptx', 'pptm', 'ppsx', 'ppsm', 'potx'];

register({ id: 'apresentacoes', name: 'Apresentações', exts: ['pptm', 'ppsx', 'ppsm', 'potx'], launch({ path } = {}) {
  const app = this;
  let file = path || null, origem = null, dirty = false, deck = novoDeck(), cur = 0, selId = null, editingId = null, editCel = null, celSel = null, sugestao = null, preparando = null;
  let undo = [], redo = [];
  const slide = () => deck.slides[cur];
  const selEl = () => slide()?.els.find((e) => e.id === selId);
  const tema = () => temaDe(deck);

  // ---------------------------------------------------------------- estrutura
  const nav = h('div.ap-nav');
  const stageInner = h('div.ap-stage-inner');
  const stage = h('div.ap-stage', stageInner);
  const notes = h('textarea.ap-notes', { placeholder: 'Notas do apresentador (só você vê)' });
  const inspector = h('aside.of-inspector');
  const formatBar = h('div.of-formatbar.ap-fbar');
  const root = h('div.of-app.ap', h('div.of-main', nav, h('div.of-center', formatBar, stage, notes), inspector));
  const modelos = () => (deck.theme === 'arquivo' && deck.layouts?.length ? deck.layouts.map((l) => [l[0], NOMES[l[1]] || l[1]]) : LAYOUTS);
  const menuSlide = () => modelos().map(([k, l]) => ({ label: l, action: () => addSlide(k) }));
  const itemForma = ([k, l]) => ({ label: l, action: () => addEl({ id: uid(), type: 'shape', shape: k, x: 490, y: 260, w: 300, h: k === 'line' ? 20 : 200, fill: k === 'line' ? null : 'accent', stroke: k === 'line' ? 'accent' : null, sw: k === 'line' ? 5 : 0, anim: 'none', ...(NATIVAS.test(k) ? {} : { ox: 1 }) }) });
  const bFormatar = bigBtn('format', 'Formatar', () => toggleInspector()), bExportar = bigBtn('share', 'Exportar', (e) => menuExportar(e.currentTarget));
  const toolbar = h('div.of-toolbar',
    bigBtn('play', 'Apresentar', () => apresentar(cur)),
    bigBtn('slide', 'Slide', (e) => menuEm(e.currentTarget, menuSlide())),
    h('span.of-tsep'),
    bigBtn('text', 'Texto', () => addEl(txt('body', 340, 300, 600, 90, 'Texto', { size: 36, align: 'center', valign: 'middle' }))),
    bigBtn('shape', 'Forma', (e) => menuEm(e.currentTarget, [...SHAPES.map(itemForma), { sep: true }, { label: 'Mais formas', submenu: MAIS_FORMAS.map(itemForma) }])),
    bigBtn('image', 'Imagem', () => addImagem()),
    bigBtn('table', 'Tabela', (e) => menuEm(e.currentTarget, [[2, 2], [3, 3], [4, 3], [4, 4], [6, 4], [6, 5]].map(([l, c]) => ({ label: `${l} linhas × ${c} colunas`, action: () => addEl(novaTabela(l, c)) })))),
    h('span.of-tsep'),
    bigBtn('theme', 'Tema', (e) => menuEm(e.currentTarget, [...(deck.temaArq ? [['arquivo', deck.temaArq], null] : []), ...Object.entries(TEMAS)].map((x) => (x ? { label: x[0] === 'arquivo' ? `Do arquivo (${x[1].nome})` : x[1].nome, checked: deck.theme === x[0], action: () => { const a = snap(); deck.theme = x[0]; deck.slides.forEach((s) => { s.bg = null; }); mudou(a); } } : { sep: true })))),
    bFormatar, h('span.of-tsep'), btnSalvar(() => salvar()), bExportar);

  const win = wm.open({ app, title: 'Sem título', width: 1120, height: 720, tall: true, toolbar, content: root, noScroll: true, minWidth: 460, minHeight: 320,
    documento: { nome: () => (file ? semExt(file) : sugestao || 'Sem título'), alterado: () => dirty, salvar: () => salvar() }, onClose: () => { fechar(); } });
  const uso = () => [JSON.stringify(deck), ...new Set([...undo, ...redo].flatMap((f) => [f.meta, ...f.s]))].join();
  JANELAS.add(uso);
  function fechar() {
    document.removeEventListener('selectionchange', aoSelecionar); olho.disconnect(); JANELAS.delete(uso);
    const meus = idsMidia(uso()), outras = idsMidia([...JANELAS].map((f) => f()).join());
    for (const id of meus) if (!outras.has(id)) { const m = MIDIA.get(id); for (const u of [m.url, m.mini, m.fonte]) if (/^blob:/.test(u || '')) URL.revokeObjectURL(u); MIDIA.delete(id); }
  }
  const setTitle = () => win.setTitle(`${file ? semExt(file) : sugestao || 'Sem título'}${dirty ? ' — Editado' : ''}`);
  // cada foto do desfazer guarda um texto por slide; os slides que não mudaram reaproveitam o mesmo texto
  const textos = new Map(); let metaTxt = '';
  const snap = () => { const m = JSON.stringify({ ...deck, slides: 0 }); if (m !== metaTxt) metaTxt = m; return { cur, meta: metaTxt, s: deck.slides.map((s) => { const j = JSON.stringify(s), a = textos.get(s.id); if (a === j) return a; textos.set(s.id, j); return j; }) }; };
  const voltar = (f) => { deck = { ...JSON.parse(f.meta), slides: f.s.map((j) => JSON.parse(j)) }; cur = f.cur; selId = null; celSel = null; tamanho(); render(); };
  const mudou = (antes, { semRender = false } = {}) => { if (antes) { undo.push(antes); if (undo.length > 60) undo.shift(); redo = []; } if (!dirty) { dirty = true; setTitle(); } if (!semRender) render(); else renderNav(); };
  const desfazer = () => { commitText(); if (!undo.length) return; redo.push(snap()); voltar(undo.pop()); };
  const refazer = () => { if (!redo.length) return; undo.push(snap()); voltar(redo.pop()); };
  const tamanho = () => { root.style.setProperty('--ap-ar', `${W}/${alturaDe(deck)}`); };

  // ---------------------------------------------------------------- navegador de slides (só desenha as miniaturas visíveis e as que mudaram)
  const minis = new Map();
  const olho = new IntersectionObserver((l) => l.forEach((e) => { const m = minis.get(e.target.dataset.s); if (m) { m.visivel = e.isIntersecting; if (m.visivel) pintaMini(m); } }), { root: nav, rootMargin: '400px 0px' });
  function pintaMini(m) { if (m.pintada === m.chave) return; m.pintada = m.chave; m.el.lastElementChild.innerHTML = slideHTML(m.slide, deck, { mini: true }); }
  const acharSlide = (id) => deck.slides.findIndex((s) => s.id === id);
  const moverSlide = (de, para) => { if (de < 0 || para < 0 || para >= deck.slides.length || de === para) return; commitText(); const a = snap(), [m] = deck.slides.splice(de, 1); deck.slides.splice(para, 0, m); cur = para; mudou(a); };
  function novaMini(id) {
    const th = h('div.ap-thumb', { draggable: true, 'data-s': id }, h('span.ap-nnum'), h('div.ap-mini'));
    const i = () => acharSlide(id);
    th.onclick = () => { if (i() === cur && !editingId && !selId) return; commitText(); cur = i(); selId = null; celSel = null; render(); };
    onContext(th, (e) => showMenu([
      { label: 'Novo slide depois', action: () => { cur = i(); addSlide(deck.theme === 'arquivo' && deck.layouts?.length ? slide().layout : 'titulo-texto'); } },
      { label: 'Duplicar', action: () => { commitText(); const a = snap(), k = i(), c = JSON.parse(JSON.stringify(deck.slides[k])); c.id = uid(); c.els.forEach((x) => { x.id = uid(); }); deck.slides.splice(k + 1, 0, c); cur = k + 1; mudou(a); } },
      { label: 'Mover para cima', disabled: !i(), action: () => moverSlide(i(), i() - 1) }, { label: 'Mover para baixo', disabled: i() === deck.slides.length - 1, action: () => moverSlide(i(), i() + 1) },
      { label: 'Ocultar na apresentação', checked: !!deck.slides[i()].oculto, action: () => { const a = snap(), s = deck.slides[i()]; s.oculto = s.oculto ? undefined : 1; mudou(a); } },
      { label: 'Apagar', disabled: deck.slides.length < 2, action: () => apagarSlide(i()) },
      { sep: true }, { label: 'Apresentar daqui', action: () => apresentar(i()) },
    ], e.clientX, e.clientY));
    th.ondragstart = (e) => { e.dataTransfer.setData('text/x-slide', String(i())); };
    th.ondragover = (e) => e.preventDefault();
    th.ondrop = (e) => { e.preventDefault(); const de = e.dataTransfer.getData('text/x-slide'); if (de !== '') moverSlide(Number(de), i()); };
    olho.observe(th);
    return { el: th, visivel: false };
  }
  const bMais = h('button.ap-add', { title: 'Novo slide', onclick: (e) => menuEm(e.currentTarget, menuSlide()) }, '+');
  function renderNav() {
    const geral = `${deck.theme}|${alturaDe(deck)}`, ordem = deck.slides.map((s, i) => {
      if (!minis.has(s.id)) minis.set(s.id, novaMini(s.id));
      const m = minis.get(s.id); m.slide = s; m.chave = `${geral}|${/data-fld/.test(JSON.stringify(s.els)) || mestreDe(s, deck)?.els.length ? i : ''}|${JSON.stringify({ ...s, notes: 0 })}`;
      m.el.classList.toggle('on', i === cur); m.el.classList.toggle('oculto', !!s.oculto); m.el.firstElementChild.textContent = String(i + 1);
      if (m.visivel || i === cur) pintaMini(m);
      return m.el;
    });
    ordem.push(bMais);
    if (ordem.length !== nav.children.length || ordem.some((x, i) => nav.children[i] !== x)) { const y = nav.scrollTop; nav.replaceChildren(...ordem); nav.scrollTop = y; }
    for (const [id, m] of minis) if (!m.el.isConnected) { olho.unobserve(m.el); minis.delete(id); }
    nav.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
  }
  function addSlide(layout) { commitText(); const a = snap(), s = slideDe(layout, deck); if (!s.mestre && slide()?.mestre) s.mestre = slide().mestre; deck.slides.splice(cur + 1, 0, s); cur++; selId = null; mudou(a); }
  function apagarSlide(i) { commitText(); const a = snap(); deck.slides.splice(i, 1); cur = clamp(cur >= i ? cur - 1 : cur, 0, deck.slides.length - 1); selId = null; mudou(a); }

  // ---------------------------------------------------------------- palco
  let scale = 1;
  function fit() {
    const r = stage.getBoundingClientRect(), hh = alturaDe(deck);
    scale = Math.max(0.1, Math.min((r.width - 40) / W, (r.height - 40) / hh));
    Object.assign(stageInner.style, { width: `${W}px`, height: `${hh}px`, transform: `translate(-50%,-50%) scale(${scale})` });
  }
  new ResizeObserver(fit).observe(stage);
  const caixaCSS = (e) => ({ left: `${e.x}px`, top: `${e.y}px`, width: `${e.w}px`, height: `${e.h}px`, transform: e.rot ? `rotate(${e.rot}deg)` : '' });
  const noPalco = (id) => stageInner.querySelector(`.ap-el[data-id="${id}"]`);
  function renderStage() {
    if (!slide()) return;
    stageInner.innerHTML = slideHTML(slide(), deck, { forEdit: true });
    const animados = slide().els.filter((x) => x.anim && x.anim !== 'none').sort((a, b) => (a.ord ?? 99) - (b.ord ?? 99));
    stageInner.querySelectorAll('.ap-el[data-id]').forEach((d) => {
      const el = slide().els.find((x) => x.id === d.dataset.id);
      if (el?.id === selId) d.classList.add('sel');
      if (animados.includes(el)) d.append(h('span.ap-animtag', String(animados.indexOf(el) + 1)));
      if (el?.type === 'table') { const real = d.firstElementChild.offsetHeight; if (real > el.h + 1) { el.h = real; d.style.height = `${real}px`; } } // o texto pode pedir linhas mais altas
    });
    const s = selEl();
    if (s?.type === 'table' && celSel) noPalco(s.id).querySelector(`[data-cel="${celSel}"]`)?.parentElement.classList.add('on');
    if (s) {
      const box = h('div.ap-handles', { style: caixaCSS(s) }, ...['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((d) => h(`span.ap-h.${d}`, { 'data-dir': d })));
      box.style.setProperty('--hs', `${10 / scale}px`);
      stageInner.firstElementChild.append(box);
    }
  }
  function render() { renderNav(); renderStage(); notes.value = slide()?.notes || ''; renderInspector(); syncFormatBar(); fit(); }
  notes.addEventListener('input', () => { slide().notes = notes.value; if (!dirty) { dirty = true; setTitle(); } });
  stage.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); }); // links só abrem na apresentação

  // seleção, mover, redimensionar, com guias de alinhamento
  let lastTap = { id: null, t: 0 };
  const guides = [];
  const showGuides = (xs, ys) => {
    guides.forEach((g) => g.remove()); guides.length = 0;
    const host = stageInner.firstElementChild;
    xs.forEach((x) => { const g = h('div.ap-guide.v', { style: { left: `${x}px` } }); host.append(g); guides.push(g); });
    ys.forEach((y) => { const g = h('div.ap-guide.h', { style: { top: `${y}px` } }); host.append(g); guides.push(g); });
  };
  /** Muda o tamanho de um elemento; tabelas levam colunas e linhas junto. */
  function dimensionar(el, a, w, hh) {
    if (el.type === 'table') { el.cols = a.cols.map((c) => f2((c * w) / a.w)); el.rows.forEach((l, i) => { l.h = f2((a.rows[i].h * hh) / a.h); }); }
    el.w = w; el.h = hh;
  }
  stage.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const handle = e.target.closest('.ap-h');
    const elDiv = e.target.closest('.ap-el[data-id]');
    if (editingId && elDiv?.dataset.id === editingId && (!editCel || e.target.closest('[data-cel]')?.dataset.cel === editCel)) { // clicando dentro do texto em edição
      if (!e.target.closest('[contenteditable=true]')) { e.preventDefault(); campo()?.focus(); }
      return;
    }
    const eraTabela = editCel && elDiv?.dataset.id === editingId;
    commitText();
    if (!handle && !elDiv) { selId = null; celSel = null; renderStage(); renderInspector(); syncFormatBar(); return; }
    e.preventDefault();
    stage.focus({ preventScroll: true });
    if (elDiv) {
      const id = elDiv.dataset.id, agora = Date.now(), cel = e.target.closest('[data-cel]')?.dataset.cel || null;
      // duplo clique / duplo toque: editar o texto (ou trocar a imagem)
      if (eraTabela || (lastTap.id === id + cel && agora - lastTap.t < 420)) {
        lastTap = { id: null, t: 0 };
        const alvo = slide().els.find((x) => x.id === id);
        if (alvo) { if (alvo.placeholder === 'image' || alvo.type === 'image') trocarImagem(alvo); else { selId = id; editarTexto(alvo, cel); } }
        return;
      }
      lastTap = { id: id + cel, t: agora };
      const outra = selId !== id || celSel !== cel; celSel = cel;
      if (outra) { selId = id; renderStage(); renderInspector(); syncFormatBar(); }
    }
    const el = selEl(); if (!el) return;
    const x0 = e.clientX, y0 = e.clientY, a = JSON.parse(JSON.stringify(el)), hh0 = alturaDe(deck); let antes = null;
    const dir = handle?.dataset.dir, ang = (el.rot || 0) * RAD, cos = Math.cos(ang), sen = Math.sin(ang);
    let moved = false;
    const others = slide().els.filter((x) => x !== el);
    const mv = (ev) => {
      const dx = (ev.clientX - x0) / scale, dy = (ev.clientY - y0) / scale;
      if (!moved && Math.hypot(dx, dy) < 2) return;
      if (!moved) { antes = snap(); moved = true; }
      if (!dir) {
        let nx = a.x + dx, ny = a.y + dy;
        const gx = [], gy = [];
        const candX = [0, W / 2, W, ...others.flatMap((o) => [o.x, o.x + o.w / 2, o.x + o.w])], candY = [0, hh0 / 2, hh0, ...others.flatMap((o) => [o.y, o.y + o.h / 2, o.y + o.h])];
        const snapTo = (v, size, cands, out) => { for (const off of [0, size / 2, size]) for (const c of cands) if (Math.abs(v + off - c) < 6 / scale) { out.push(c); return c - off; } return v; };
        if (!ev.altKey) { nx = snapTo(nx, a.w, candX, gx); ny = snapTo(ny, a.h, candY, gy); }
        el.x = f2(nx); el.y = f2(ny);
        showGuides(gx, gy);
      } else { // as alças seguem o giro do objeto; o lado oposto fica parado
        const lx = dx * cos + dy * sen, ly = dy * cos - dx * sen, min = el.ox ? 0 : 10; let w = a.w, hh = a.h;
        if (dir.includes('e')) w = a.w + lx; if (dir.includes('w')) w = a.w - lx;
        if (dir.includes('s')) hh = a.h + ly; if (dir.includes('n')) hh = a.h - ly;
        w = Math.max(dir.includes('e') || dir.includes('w') ? 20 : min, w); hh = Math.max(min, hh);
        if (ev.shiftKey && el.type !== 'text' && dir.length === 2) hh = w / (a.w / a.h);
        const ox = ((dir.includes('e') ? 1 : dir.includes('w') ? -1 : 0) * (w - a.w)) / 2, oy = ((dir.includes('s') ? 1 : dir.includes('n') ? -1 : 0) * (hh - a.h)) / 2;
        dimensionar(el, a, f2(w), f2(hh));
        el.x = f2(a.x + a.w / 2 + ox * cos - oy * sen - w / 2); el.y = f2(a.y + a.h / 2 + ox * sen + oy * cos - hh / 2);
      }
      const div = noPalco(el.id), hb = stageInner.querySelector('.ap-handles');
      for (const d of [div, hb]) if (d) Object.assign(d.style, caixaCSS(el));
      if (dir && el.type !== 'text') div.innerHTML = conteudo(el, tema(), { edit: true }); else if (dir && el.st?.ox) div.firstElementChild.outerHTML = textoHTML(el, tema());
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); showGuides([], []); if (moved) mudou(antes); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });

  // ---------------------------------------------------------------- edição de texto
  const campo = () => { const d = editingId && noPalco(editingId); return d ? d.querySelector(editCel ? `[data-cel="${editCel}"]` : '.ap-tc') : null; };
  const celula = (el, c) => { const [r, i] = c.split(',').map(Number); return el.rows[r]?.c[i]; };
  let editAntes = null, faixa = null;
  const aoSelecionar = () => { const s = getSelection(), c = campo(); if (c && s.rangeCount && c.contains(s.anchorNode)) faixa = s.getRangeAt(0).cloneRange(); };
  document.addEventListener('selectionchange', aoSelecionar);
  function editarTexto(el, cel = null) {
    if (el.type === 'image' || el.type === 'chart' || (el.type === 'table' && !(cel ||= celSel || '0,0'))) return;
    editAntes = snap();
    if (el.type === 'shape' && !el.html) { el.html = '<p><br></p>'; el.st = { size: 28, align: 'center', valign: 'middle', ...(el.ox ? { ox: 1, lh: 1.2, color: '#ffffff' } : {}), ...el.st }; }
    editCel = el.type === 'table' ? cel : null; celSel = editCel;
    renderStage();
    editingId = el.id;
    const tx = campo(); if (!tx) { editingId = null; return; }
    tx.contentEditable = 'true';
    noPalco(el.id).classList.add('editing');
    tx.addEventListener('input', () => numerar(tx));
    tx.focus();
    const r = document.createRange(); r.selectNodeContents(tx); const s = getSelection(); s.removeAllRanges(); s.addRange(r); faixa = r.cloneRange();
    syncFormatBar();
  }
  function commitText() {
    if (!editingId) return;
    const d = campo(), el = slide()?.els.find((x) => x.id === editingId), alvo = el && (editCel ? celula(el, editCel) : el);
    editingId = null; editCel = null; faixa = null;
    if (d && alvo) {
      const html = limparHTML(d.innerHTML), tc = d.offsetHeight, cx = d.parentElement.clientHeight, sobra = d.offsetWidth - d.parentElement.clientWidth;
      if (html !== alvo.html) {
        alvo.html = html; if (el.placeholder && el.type === 'shape') delete el.placeholder;
        if (el.st?.fit === 's' && !el.st.vert && tc > cx + 1) { const k = { middle: 0.5, bottom: 1 }[el.st.valign] || 0; el.y = f2(el.y - (tc - cx) * k); el.h = f2(el.h + tc - cx); } // a caixa cresce com o texto, como no PowerPoint
        if (el.st?.fit === 's' && el.st.wrap === false && sobra > 1) { el.x = f2(el.x - sobra * ({ center: 0.5, right: 1 }[el.st.align] || 0)); el.w = f2(el.w + sobra); }
        mudou(editAntes); return;
      }
    }
    renderStage();
  }
  stage.addEventListener('paste', (e) => { if (!editingId) return; const t = e.clipboardData.getData('text/plain'); e.preventDefault(); document.execCommand('insertText', false, t); });

  function addEl(el) { commitText(); const a = snap(); slide().els.push(el); selId = el.id; mudou(a); if (el.type === 'text') setTimeout(() => editarTexto(selEl()), 30); }
  async function lerImagem() { const [f] = await pickFiles({ multiple: false, accept: 'image/*' }); if (!f) return null; const src = novaMidia(f), m = midiaDe(src); try { await prepararImagem(m, 2000); } catch { notify('Apresentações', 'Não foi possível ler essa imagem.', 'apresentacoes'); return null; } return { src, w: m.w, h: m.h }; }
  async function addImagem() {
    const im = await lerImagem(); if (!im) return;
    const k = Math.min(1, 800 / im.w, 500 / im.h);
    addEl({ id: uid(), type: 'image', src: im.src, x: Math.round((W - im.w * k) / 2), y: Math.round((alturaDe(deck) - im.h * k) / 2), w: Math.round(im.w * k), h: Math.round(im.h * k), radius: 0, anim: 'none' });
  }
  async function trocarImagem(el) {
    const im = await lerImagem(); if (!im) return;
    const a = snap();
    const k = Math.min(el.w / im.w, el.h / im.h);
    Object.assign(el, { type: 'image', src: im.src, fit: 'cover', radius: el.shape === 'round' ? 16 : el.radius || 0 }); delete el.crop; delete el.filtro;
    if (el.placeholder) { delete el.placeholder; delete el.html; delete el.shape; delete el.fill; el.w = Math.round(im.w * k); el.h = Math.round(im.h * k); }
    mudou(a);
  }
  const duplicar = (el) => { const a = snap(), c = { ...JSON.parse(JSON.stringify(el)), id: uid() }; c.x += 20; c.y += 20; slide().els.push(c); selId = c.id; mudou(a); };
  const apagarEl = (el) => { const a = snap(); slide().els = slide().els.filter((x) => x !== el); selId = null; mudou(a); };

  // teclado no palco
  root.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey || e.altKey;
    if (mod && e.code === 'KeyS') { e.preventDefault(); salvar(e.shiftKey); return; }
    if (mod && e.code === 'KeyO') { e.preventDefault(); painelAbrir('apresentacoes', ABRE); return; }
    if (editingId) {
      if (e.key === 'Escape') { e.preventDefault(); commitText(); }
      if (e.key === 'Tab' && editCel) { e.preventDefault(); const el = selEl(), l = el.rows.flatMap((r, i) => r.c.map((c, j) => (c.m ? null : `${i},${j}`))).filter(Boolean), k = l.indexOf(editCel) + (e.shiftKey ? -1 : 1); commitText(); if (l[k]) editarTexto(selEl(), l[k]); }
      return;
    }
    if (e.target.closest('input, textarea, select')) return;
    if (mod && e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? refazer() : desfazer(); return; }
    if (mod && e.code === 'KeyD' && selEl()) { e.preventDefault(); duplicar(selEl()); return; }
    if (e.key === 'Enter' && e.altKey) { e.preventDefault(); apresentar(cur); return; }
    const el = selEl();
    if (el && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); apagarEl(el); return; }
    if (el && e.key === 'Enter') { e.preventDefault(); editarTexto(el); return; }
    const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (el && mv) { e.preventDefault(); const a = snap(); const k = e.shiftKey ? 10 : 1; el.x += mv[0] * k; el.y += mv[1] * k; mudou(a); return; }
    if (!el && (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown')) { e.preventDefault(); if (cur < deck.slides.length - 1) { cur++; render(); } return; }
    if (!el && (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp')) { e.preventDefault(); if (cur > 0) { cur--; render(); } return; }
    if (e.key === 'Escape') { selId = null; celSel = null; renderStage(); renderInspector(); }
  });
  stage.tabIndex = 0;

  // ---------------------------------------------------------------- barra de formatação: no texto em edição vale para o trecho; fora dele, para o objeto todo
  const CSS_DE = { size: ['font-size', '--bs'], color: ['color', '--bc', '-webkit-text-fill-color', 'background-image'], font: ['font-family', '--bf'], bold: ['font-weight'], italic: ['font-style'], underline: ['text-decoration', 'text-decoration-line'], align: ['text-align'] };
  const TAG_DE = { bold: 'b,strong', italic: 'i,em', underline: 'u' };
  const semEstilo = (html, k) => { if (!CSS_DE[k] || !html) return html; const d = h('div', { html }); d.querySelectorAll('[style]').forEach((x) => { CSS_DE[k].forEach((p) => x.style.removeProperty(p)); if (!x.getAttribute('style')) x.removeAttribute('style'); }); if (TAG_DE[k]) d.querySelectorAll(TAG_DE[k]).forEach((x) => x.replaceWith(...x.childNodes)); return d.innerHTML; };
  const alvosTexto = (el) => (el.type === 'table' ? (celSel ? [celula(el, celSel)] : el.rows.flatMap((r) => r.c)).filter((c) => c && !c.m) : [el]);
  const setSt = (k, v) => { if (editingId) commitText(); const el = selEl(); if (!el) return; const a = snap(); for (const x of alvosTexto(el)) { x.st = { ...(x.st || {}), [k]: v }; if (v === undefined) delete x.st[k]; x.html = semEstilo(x.html, k); } mudou(a); };
  const trechoSel = () => { const c = campo(), r = c && faixa; return r && !r.collapsed && c.contains(r.commonAncestorContainer) ? r : null; };
  /** Aplica uma propriedade CSS só nas letras selecionadas. */
  function noTrecho(prop, val) {
    const r = trechoSel(), c = campo(); if (!r || (r.toString() === c.textContent && prop !== 'text-align')) return false;
    if (prop === 'text-align') { [...c.children].filter((p) => r.intersectsNode(p)).forEach((p) => { p.style.textAlign = val; }); return true; }
    const nos = [], w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (w.currentNode.data && r.intersectsNode(w.currentNode)) nos.push(w.currentNode);
    const { startContainer: si, startOffset: so, endContainer: ei, endOffset: eo } = r, feitos = [];
    for (let n of nos) {
      if (n === ei && eo < n.length) n.splitText(eo); if (n === si && so) n = n.splitText(so); if (!n.data) continue;
      const p = n.parentElement, s = p !== c && p.tagName === 'SPAN' && p.childNodes.length === 1 && !p.dataset.fld ? p : h('span'); if (s !== p) { n.replaceWith(s); s.append(n); }
      s.style.setProperty(prop, val); feitos.push(n);
    }
    if (feitos.length) { const q = document.createRange(); q.setStart(feitos[0], 0); q.setEnd(feitos.at(-1), feitos.at(-1).length); const s = getSelection(); s.removeAllRanges(); s.addRange(q); faixa = q.cloneRange(); }
    return true;
  }
  const exec = (c, v = null) => { if (!editingId) return false; if (document.activeElement !== campo()) campo().focus(); document.execCommand('styleWithCSS', false, true); document.execCommand(c, false, v); return true; };
  const fFont = select([['', 'Fonte do tema'], ...FONTS], '', (v) => { if (!v || !noTrecho('font-family', v)) setSt('font', v || undefined); }, '.wide');
  const fSize = select(PONTOS.map((s) => [String(s), `${s}`]), '20', (v) => { const px = f2(Number(v) / ptDe(deck)); if (!noTrecho('font-size', `${px}px`)) setSt('size', px); });
  fSize.title = 'Tamanho da letra, em pontos';
  const liga = (k) => setSt(k, !alvosTexto(selEl())[0]?.st?.[k] || undefined);
  const fB = tbtn('bold', 'Negrito', () => { if (!exec('bold')) liga('bold'); });
  const fI = tbtn('italic', 'Itálico', () => { if (!exec('italic')) liga('italic'); });
  const fU = tbtn('underline', 'Sublinhado', () => { if (!exec('underline')) liga('underline'); });
  const fAl = [['left', 'Alinhar à esquerda'], ['center', 'Centralizar'], ['right', 'Alinhar à direita']].map(([al, l]) => tbtn(al, l, () => { if (!noTrecho('text-align', al)) setSt('align', al); }));
  const fCol = colorInput('#1d1d1f', (v) => { if (!noTrecho('color', v)) setSt('color', v); }, 'Cor do texto');
  /** Marcadores e numeração nos textos vindos do PowerPoint (parágrafos com class="b"). */
  function lista(raiz, ps, num, tam) {
    const tipo = num ? 'arabicPeriod' : undefined, tira = ps.every((p) => p.classList.contains('b') && !!p.dataset.n === num);
    for (const p of ps) {
      if (p.tagName !== 'P') continue;
      p.classList.toggle('b', !tira); if (!p.className) p.removeAttribute('class'); ['--b', '--bf', '--bc', '--bs', '--rec', 'text-indent', 'padding-left'].forEach((k) => p.style.removeProperty(k)); delete p.dataset.n;
      if (!tira) { const r = f2((Number(p.dataset.l || 0) + 1) * tam * 1.1); p.style.paddingLeft = `${r}px`; p.style.textIndent = `${-f2(tam * 1.1)}px`; p.style.setProperty('--rec', `${f2(tam * 1.1)}px`); if (tipo) p.dataset.n = tipo; else p.style.setProperty('--b', "'•'"); }
    }
    numerar(raiz);
  }
  const marcar = (num) => {
    const el = selEl(); if (!el || el.html == null) return;
    if (el.st?.ox) { const c = campo(); if (c) { const r = faixa; lista(c, [...c.children].filter((p) => !r || r.intersectsNode(p)), num, el.st.size); return; } const a = snap(), d = h('div', { html: el.html }); lista(d, [...d.children], num, el.st.size); el.html = d.innerHTML; mudou(a); return; }
    if (exec(num ? 'insertOrderedList' : 'insertUnorderedList')) return;
    const a = snap(), tag = num ? 'ol' : 'ul'; el.html = new RegExp(`<${tag}`).test(el.html) ? el.html.replace(/<\/?(ul|ol)>/g, '').replace(/<li>/g, '<p>').replace(/<\/li>/g, '</p>') : `<${tag}>${(el.html.match(/<(p|li)\b[^>]*>.*?<\/\1>/g) || [el.html]).map((p) => `<li>${p.replace(/<\/?(p|li)\b[^>]*>/g, '')}</li>`).join('')}</${tag}>`; mudou(a);
  };
  const fList = tbtn('bullets', 'Marcadores', () => marcar(false)), fNum = tbtn('numbers', 'Numeração', () => marcar(true));
  formatBar.append(tbtn('undo', 'Desfazer', desfazer), tbtn('redo', 'Refazer', refazer), sep(), fFont, fSize, sep(), fB, fI, fU, h('label.of-colorlab', { title: 'Cor do texto' }, h('span', 'A'), fCol), sep(), ...fAl, fList, fNum);
  const comOpcao = (s, v, rotulo) => { s.querySelector('[data-x]')?.remove(); if (![...s.options].some((o) => o.value === v)) s.append(h('option', { value: v, 'data-x': '1' }, rotulo)); s.value = v; };
  function syncFormatBar() {
    const el = selEl();
    formatBar.classList.toggle('dim', !el || /^(image|chart)$/.test(el.type) || (el.type === 'shape' && !el.html));
    if (!el) return;
    const x = alvosTexto(el)[0] || el, st = x.st || {}, pt = Math.round((st.size || 28) * ptDe(deck) * 10) / 10;
    comOpcao(fFont, st.font || '', (st.font || '').split(',')[0].replace(/["']/g, '')); comOpcao(fSize, String(pt), String(pt).replace('.', ','));
    fB.classList.toggle('on', !!st.bold); fI.classList.toggle('on', !!st.italic); fU.classList.toggle('on', !!st.underline);
    fAl.forEach((b, i) => b.classList.toggle('on', (st.align || 'left') === ['left', 'center', 'right'][i]));
    fCol.value = hex6(st.color || (el.role === 'title' ? tema().title : tema().text), tema());
  }

  // ---------------------------------------------------------------- inspetor
  let insTab = 'slide';
  function toggleInspector(force) {
    const on = force ?? !root.classList.contains('ins-on');
    root.classList.toggle('ins-on', on);
    bFormatar.classList.toggle('on', on);
    renderInspector(); setTimeout(fit, 10);
  }
  /** Acrescenta ou tira linhas e colunas junto da célula escolhida, sem quebrar células mescladas. */
  function mexerTabela(el, oque) {
    const a = snap(), [r, c] = (celSel || `${el.rows.length - 1},${el.cols.length - 1}`).split(',').map(Number), vazia = (m) => ({ ...JSON.parse(JSON.stringify(m.m ? { b: {}, st: el.rows[0].c.find((x) => !x.m)?.st } : m)), cs: undefined, rs: undefined, html: '<p><br></p>' });
    const dono = (i, j, k) => { for (let d = 1; d <= (k === 'cs' ? j : i); d++) { const q = k === 'cs' ? el.rows[i].c[j - d] : el.rows[i - d].c[j]; if (q && !q.m) return (q[k] || 1) > d ? q : null; } return null; };
    if (oque === '+l') el.rows.splice(r + 1, 0, { h: el.rows[r].h, c: el.rows[r].c.map((x, j) => { const q = x.m ? dono(r, j, 'rs') : x, atravessa = r + 1 < el.rows.length && el.rows[r + 1].c[j].m && q && (q.rs || 1) > 1; if (atravessa) { q.rs++; return { m: 1 }; } return vazia(x); }) });
    if (oque === '+c') { el.rows.forEach((l, i) => { const x = l.c[c], q = x.m ? dono(i, c, 'cs') : x; if (l.c[c + 1]?.m && q && (q.cs || 1) > 1) { q.cs++; l.c.splice(c + 1, 0, { m: 1 }); } else l.c.splice(c + 1, 0, vazia(x)); }); el.cols.splice(c + 1, 0, el.cols[c]); }
    if (oque === '-l' && el.rows.length > 1) { el.rows[r].c.forEach((x, j) => { const q = x.m && dono(r, j, 'rs'); if (q) q.rs--; else if (x.rs > 1) { el.rows[r + 1].c[j] = { ...x, rs: x.rs - 1 }; } }); el.rows.splice(r, 1); }
    if (oque === '-c' && el.cols.length > 1) { el.rows.forEach((l, i) => { const x = l.c[c], q = x.m && dono(i, c, 'cs'); if (q) q.cs--; else if (x.cs > 1) l.c[c + 1] = { ...x, cs: x.cs - 1 }; l.c.splice(c, 1); }); el.cols.splice(c, 1); }
    const soma = el.cols.reduce((s, x) => s + x, 0), k = oque === '+c' && el.x + soma > W ? el.w / soma : 1; // coluna nova não passa da borda do slide
    el.cols = el.cols.map((x) => f2(x * k)); el.w = f2(soma * k); el.h = f2(el.rows.reduce((s, x) => s + x.h, 0)); celSel = null; mudou(a);
  }
  function renderInspector() {
    if (!root.classList.contains('ins-on')) return;
    const el = selEl();
    if (el && insTab === 'slide') insTab = 'objeto';
    if (!el && insTab === 'objeto') insTab = 'slide';
    const tabsEl = h('div.segmented.of-tabs', ...[['slide', 'Slide'], ['objeto', 'Objeto'], ['animar', 'Animar']].map(([k, l]) => h(`button${insTab === k ? '.on' : ''}`, { disabled: k === 'objeto' && !el, onclick: () => { insTab = k; renderInspector(); } }, l)));
    const s = slide(), t = tema(), hh = alturaDe(deck), bt = (l, f) => h('button.btn.small', { onclick: f }, l);
    const set = (obj, k, v, rr = true) => { const a = snap(); obj[k] = v; mudou(a, { semRender: !rr }); if (!rr) renderStage(); };
    let body = [];
    if (insTab === 'slide') {
      const fundos = [[null, 'Do tema'], ...Object.values(TEMAS).map((x) => [x.bg, x.nome])], lista0 = modelos();
      body = [
        group('Fundo', h('div.ap-swatches', ...fundos.map(([bg, nome]) => h(`button.ap-sw${(s.bg || null) === bg ? '.on' : ''}`, { title: nome, style: { background: fundoCSS(bg || mestreDe(s, deck)?.bg || t.bg, deck, true) }, onclick: () => set(s, 'bg', bg) }))),
          row(h('span', 'Cor'), colorInput(hex6(s.bg, t, '#ffffff'), (v) => set(s, 'bg', v))),
          row(bt('Imagem de fundo…', async () => { const im = await lerImagem(); if (im) set(s, 'bg', `center/cover no-repeat url(${im.src})`); }))),
        group('Transição ao entrar', select(TRANS, s.transition || 'fade', (v) => set(s, 'transition', v))),
        group('Modelo', select(lista0.some((m) => m[0] === s.layout) ? lista0 : [[s.layout, 'Atual'], ...lista0], s.layout, async (v) => { if (!(await perguntar('Trocar o modelo deste slide?', 'O conteúdo do slide é apagado.', 'Trocar', appIcon('apresentacoes')))) return renderInspector(); const a = snap(); deck.slides[cur] = slideDe(v, deck); mudou(a); })),
        group('Apresentação', h('div.of-muted', `${deck.slides.length} ${deck.slides.length === 1 ? 'slide' : 'slides'} · tema ${t.nome}`), row(bt('Apresentar do início', () => apresentar(0)))),
      ];
    } else if (insTab === 'objeto' && el) {
      const pos = (k, label) => h('label.ap-num', label, h('input.field', { type: 'number', value: Math.round(el[k]), onchange: (e) => { const a = snap(), v = Number(e.target.value), b = JSON.parse(JSON.stringify(el)); if (k === 'w' || k === 'h') dimensionar(el, b, k === 'w' ? Math.max(1, v) : el.w, k === 'h' ? Math.max(0, v) : el.h); else el[k] = v; mudou(a); } }));
      body.push(group('Posição e tamanho', h('div.ap-grid4', pos('x', 'X'), pos('y', 'Y'), pos('w', 'Largura'), pos('h', 'Altura')),
        row(bt('Centralizar ↔', () => set(el, 'x', Math.round((W - el.w) / 2))), bt('Centralizar ↕', () => set(el, 'y', Math.round((hh - el.h) / 2)))),
        row(h('span', 'Girar'), h('input', { type: 'range', min: -180, max: 180, value: el.rot || 0, onchange: (e) => set(el, 'rot', Number(e.target.value)) }))));
      const contorno = () => row(h('span', 'Contorno'), colorInput(hex6(el.stroke, t), (v) => { const a = snap(); el.stroke = v; el.sw = el.sw || 3; mudou(a); }), (() => { const q = select([0, 1, 2, 3, 5, 8].map((n) => [String(n), `${n} px`]), '0', (v) => { const a = snap(); el.sw = Number(v); if (el.sw && !el.stroke) el.stroke = t.accent; mudou(a); }); comOpcao(q, String(el.sw || 0), `${String(el.sw || 0).replace('.', ',')} px`); return q; })());
      if (el.type === 'shape') {
        const formas = [...SHAPES, ...MAIS_FORMAS];
        body.push(group('Forma', select(formas.some((f) => f[0] === el.shape) ? formas : [[el.shape, el.path ? 'Forma livre' : /Connector/.test(el.shape) ? 'Conector' : 'Forma do PowerPoint'], ...formas], el.shape, (v) => { const a = snap(); Object.assign(el, { shape: v, ox: NATIVAS.test(v) && !el.ox ? undefined : 1 }); if (v === 'round' || v === 'arrow' || v === 'star' || v === 'line') delete el.ox; delete el.path; delete el.adj; mudou(a); }),
          row(h('span', 'Preenchimento'), colorInput(hex6(el.fill, t), (v) => set(el, 'fill', v)), bt('Nenhum', () => set(el, 'fill', null))),
          contorno(), /Connector|^line$/.test(el.shape) ? null : row(bt(el.html ? 'Editar texto' : 'Adicionar texto', () => editarTexto(el)))));
      }
      if (el.type === 'image') body.push(group('Imagem',
        row(h('span', 'Cantos'), h('input', { type: 'range', min: 0, max: 120, value: el.radius || 0, onchange: (e) => { const a = snap(); el.radius = Number(e.target.value); delete el.shape; delete el.path; delete el.adj; mudou(a); } })),
        row(h('span', 'Opacidade'), h('input', { type: 'range', min: 10, max: 100, value: Math.round((el.opacity ?? 1) * 100), onchange: (e) => set(el, 'opacity', Number(e.target.value) / 100) })),
        contorno(),
        row(bt('Trocar imagem…', () => trocarImagem(el)), select([...(el.crop ? [['recorte', 'Recorte']] : []), ['cover', 'Preencher'], ['contain', 'Caber'], ['fill', 'Esticar']], el.crop ? 'recorte' : el.fit || 'cover', (v) => { const a = snap(); el.fit = v; delete el.crop; mudou(a); }))));
      if (el.type === 'table') {
        const c = celSel && celula(el, celSel), alvos = () => (c ? [c] : el.rows.flatMap((r) => r.c)).filter((x) => !x.m);
        body.push(group('Tabela', h('div.of-muted', c ? 'Vale para a célula escolhida. Toque duas vezes para escrever.' : `${el.rows.length} linhas × ${el.cols.length} colunas. Toque numa célula para escolher.`),
          row(bt('+ Linha', () => mexerTabela(el, '+l')), bt('− Linha', () => mexerTabela(el, '-l')), bt('+ Coluna', () => mexerTabela(el, '+c')), bt('− Coluna', () => mexerTabela(el, '-c'))),
          row(h('span', c ? 'Cor da célula' : 'Cor das células'), colorInput(hex6(c?.f, t, '#ffffff'), (v) => { const a = snap(); alvos().forEach((x) => { x.f = v; }); mudou(a); }), bt('Nenhuma', () => { const a = snap(); alvos().forEach((x) => { x.f = null; }); mudou(a); }))));
      }
      if (el.type === 'chart') body.push(group('Gráfico', h('div.of-muted', `${el.ch.plots.flatMap((p) => p.ser).length} série(s) de dados. Ao exportar para PowerPoint, o gráfico continua editável lá.`)));
      if (el.type === 'text' || el.type === 'table' || el.html) { const x = alvosTexto(el)[0] || el; body.push(group('Texto',
        row(h('span', 'Vertical'), h('div.segmented', ...[['top', 'Topo'], ['middle', 'Meio'], ['bottom', 'Base']].map(([v, l]) => h(`button${(x.st?.valign || 'top') === v ? '.on' : ''}`, { onclick: () => setSt('valign', v) }, l)))),
        row(h('span', 'Cor'), colorInput(hex6(x.st?.color || (el.role === 'title' ? t.title : t.text), t), (v) => setSt('color', v)), bt('Do tema', () => setSt('color', undefined))))); }
      body.push(group('Organizar', row(
        bt('Para a frente', () => { const a = snap(); slide().els = [...slide().els.filter((x) => x !== el), el]; mudou(a); }),
        bt('Para trás', () => { const a = snap(); slide().els = [el, ...slide().els.filter((x) => x !== el)]; mudou(a); })),
      row(bt('Duplicar', () => duplicar(el)), bt('Apagar', () => apagarEl(el)))));
    } else if (insTab === 'animar') {
      body = el ? [group('Entrada deste objeto', select(ANIMS, el.anim || 'none', (v) => { const a = snap(); el.anim = v; if (v === 'none') { delete el.ord; delete el.sai; } mudou(a); }), h('div.of-muted', 'Na apresentação, objetos animados aparecem um por clique, na ordem dos números.'))]
        : [h('div.of-muted', { style: { padding: '6px 2px' } }, 'Selecione um objeto no slide para escolher como ele entra.')];
      const anim = s.els.filter((x) => x.anim && x.anim !== 'none').sort((a, b) => (a.ord ?? 99) - (b.ord ?? 99));
      if (anim.length) body.push(group('Ordem neste slide', ...anim.map((x, i) => h('div.of-line', `${i + 1}. ${(x.html || { image: 'Imagem', table: 'Tabela', chart: 'Gráfico' }[x.type] || 'Forma').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').trim().slice(0, 30) || 'Objeto'} — ${ANIMS.find(([k]) => k === x.anim)[1]}`))));
    }
    inspector.replaceChildren(tabsEl, ...body);
  }

  // ---------------------------------------------------------------- apresentar
  function apresentar(inicio = 0) {
    commitText();
    const hh = alturaDe(deck), host = h('div.ap-show');
    const frame = h('div.ap-show-frame', { style: { width: `${W}px`, height: `${hh}px` } });
    const counter = h('div.ap-show-count');
    const notasBox = h('div.ap-show-notes');
    host.append(frame, counter, notasBox);
    document.body.append(host);
    let i = inicio, step = 0, steps = [];
    const visivel = (k, d) => { while (deck.slides[k]?.oculto) k += d; return deck.slides[k] ? k : -1; }; // pula os slides ocultos
    const fitShow = () => { const k = Math.min(innerWidth / W, innerHeight / hh); frame.style.transform = `translate(-50%,-50%) scale(${k})`; };
    const aplica = (g, ida, toca) => g.forEach(([x, sai]) => { const some = ida ? sai : !sai; x.classList.toggle('hidden', some); x.classList.toggle('play', !some && toca && !sai); });
    const show = (dir = 1, animar = true) => {
      const s = deck.slides[i];
      const old = frame.lastElementChild;
      const wrap = h('div.ap-show-slide', { html: slideHTML(s, deck) });
      const tr = animar ? s.transition || 'fade' : 'none';
      wrap.classList.add(`in-${tr}`); wrap.style.setProperty('--dir', dir);
      frame.append(wrap);
      if (old) { old.classList.add(`out-${tr}`); old.style.setProperty('--dir', dir); setTimeout(() => old.remove(), tr === 'none' ? 0 : 520); }
      // um passo por clique; efeitos com a mesma ordem entram (ou saem) juntos
      const grupos = new Map(); let solto = 1000;
      wrap.querySelectorAll('[data-anim]:not([data-anim="none"]), [data-sai]').forEach((x) => { const poe = (o, sai) => { const k = o ?? ++solto; grupos.set(k, [...(grupos.get(k) || []), [x, sai]]); }; if (x.dataset.anim !== 'none') poe(x.dataset.ord != null ? Number(x.dataset.ord) : null, false); if (x.dataset.sai != null) poe(Number(x.dataset.sai), true); });
      const sozinho = grupos.get(0); grupos.delete(0);
      steps = [...grupos].sort((a, b) => a[0] - b[0]).map((g) => g[1]);
      [...steps].reverse().forEach((g) => aplica(g, false, false)); if (sozinho) aplica(sozinho, true, dir > 0);
      step = 0; if (dir < 0) while (step < steps.length) aplica(steps[step++], true, false);
      counter.textContent = `${i + 1} / ${deck.slides.length}`;
      notasBox.textContent = s.notes || 'Sem notas neste slide.';
    };
    const ir = (k, d) => { const v = visivel(k, d); if (v < 0) return false; i = v; show(d); return true; };
    const next = () => { if (step < steps.length) { aplica(steps[step++], true, true); return; } if (!ir(i + 1, 1)) sair(); };
    const prev = () => { if (step > 0) { aplica(steps[--step], false, false); return; } ir(i - 1, -1); };
    const abrirLink = (l) => { if (!l.startsWith('#')) { if (/^(https?|mailto|tel):/i.test(l)) open(l, '_blank', 'noopener'); return; } const a = { nextslide: i + 1, previousslide: i - 1, firstslide: 0, lastslide: deck.slides.length - 1 }[l.slice(1)] ?? acharSlide(l.slice(1)); if (a >= 0 && deck.slides[a]) { const d = a < i ? -1 : 1; i = a; show(d); } };
    const key = (e) => {
      if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(e.key)) { e.preventDefault(); next(); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === 'Escape') { e.preventDefault(); sair(); }
      else if (e.key === 'n' || e.key === 'N') host.classList.toggle('notas');
      else if (e.key === 'Home') { i = 0; show(-1, false); } else if (e.key === 'End') { i = deck.slides.length - 1; show(1, false); }
      e.stopPropagation();
    };
    let tx = 0;
    host.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); });
    host.addEventListener('pointerdown', (e) => { tx = e.clientX; });
    host.addEventListener('pointerup', (e) => { if (e.button > 0) return; const dx = e.clientX - tx, l = e.target.closest('a[href], [data-link]'); if (Math.abs(dx) > 50) (dx < 0 ? next : prev)(); else if (l) abrirLink(l.dataset.link || l.href); else if (e.clientX < innerWidth * 0.25) prev(); else next(); });
    host.addEventListener('contextmenu', (e) => { e.preventDefault(); showMenu([{ label: 'Próximo', action: next }, { label: 'Anterior', action: prev }, { label: 'Mostrar notas (N)', action: () => host.classList.toggle('notas') }, { sep: true }, { label: 'Encerrar (Esc)', action: sair }], e.clientX, e.clientY); });
    addEventListener('keydown', key, true);
    addEventListener('resize', fitShow);
    function sair() { removeEventListener('keydown', key, true); removeEventListener('resize', fitShow); if (document.fullscreenElement === host) document.exitFullscreen().catch(() => {}); host.remove(); cur = i; selId = null; render(); }
    host.requestFullscreen?.().catch(() => {});
    fitShow(); show(1, false);
  }

  // ---------------------------------------------------------------- arquivos
  async function abrir(p) {
    const node = await vfs.get(p); if (!node) return;
    const e = extOf(p).toLowerCase(), caminho = p, aviso = h('div.ap-abrindo', 'Abrindo…'); stage.append(aviso); root.classList.add('abrindo');
    try {
      let r;
      if (e === 'capr') r = await lerCapr(await node.blob.text());
      else if (/^(pp[ts][xm]|potx)$/.test(e)) { r = await lerPptx(node.blob, (k) => { aviso.textContent = `Abrindo… ${Math.round(k * 100)}%`; }); sugestao = semExt(p); p = null; }
      else throw new Error('formato não suportado');
      deck = r.deck; preparando = r.preparar().then(() => { renderNav(); if (!editingId) renderStage(); });
    } catch (err) { notify('Apresentações', `Não foi possível abrir: ${err.message}`, 'apresentacoes'); return; } finally { aviso.remove(); root.classList.remove('abrindo'); }
    file = p; origem = p ? null : caminho; dirty = false; cur = 0; selId = null; undo = []; redo = []; setTitle(); tamanho(); render();
  }
  async function salvar(como = false) {
    commitText();
    const p = await destinoSalvar({ como, file, origem, nome: file ? semExt(file) : sugestao || 'Sem título', programa: 'PowerPoint', win, formatos: [['capr', 'Apresentação do Cais (.capr)'], ['pptx', 'PowerPoint (.pptx)']] });
    if (!p) return;
    try { await preparando; await vfs.writeFile(p, extOf(p).toLowerCase() === 'pptx' ? await pptx(semExt(p)) : await gravarCapr(deck)); } catch (err) { notify('Apresentações', `Não foi possível salvar: ${err.message}`, 'apresentacoes'); return; }
    file = p; dirty = false; setTitle();
  }
  const pptx = (titulo) => escreverPptx(deck, { titulo, tema: tema(), comMestre: deck.theme === 'arquivo' });
  /** Imprime (ou salva em PDF) um slide por página, esperando as fontes e as imagens. */
  async function imprimirSlides() {
    commitText(); await preparando;
    const hh = alturaDe(deck), f = h('iframe', { style: { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' } }); document.body.append(f);
    const d = f.contentDocument; d.open();
    d.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escHTML(file ? semExt(file) : sugestao || 'Apresentação')}</title><base href="${document.baseURI}"><link rel="stylesheet" href="css/fontes.css"><link rel="stylesheet" href="css/apresentacoes.css"><style>${fontesCSS(deck.fontes)}@page{size:${W}px ${hh}px;margin:0}body{margin:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ap-slide{break-after:page}</style></head><body>${deck.slides.filter((s) => !s.oculto).map((s) => slideHTML(s, deck)).join('')}</body></html>`); d.close();
    const pronto = (x, ok) => new Promise((r) => { if (ok) r(); else { x.onload = x.onerror = r; setTimeout(r, 8000); } });
    await Promise.all([...[...d.querySelectorAll('link')].map((l) => pronto(l, l.sheet)), ...[...d.images].map((i) => pronto(i, i.complete))]); await d.fonts.ready;
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(() => f.remove(), 60_000); } }, 200);
  }
  async function exportarPptx() {
    commitText(); notify('Apresentações', 'Gerando o arquivo do PowerPoint…', 'apresentacoes');
    await preparando;
    const nome = file ? semExt(file) : sugestao || 'Apresentação';
    await entregar(await pptx(nome), `${nome}.pptx`);
  }
  const falhou = (e) => { console.error(e); notify('Apresentações', `Falhou: ${e.message}`, 'apresentacoes'); };
  function menuExportar(btn) {
    menuEm(btn, [
      { label: 'PowerPoint (.pptx)', action: () => exportarPptx().catch(falhou) },
      { label: 'PDF…', action: () => imprimirSlides().catch(falhou) },
      { sep: true }, { label: 'Imprimir…', action: () => imprimirSlides().catch(falhou) },
    ]);
  }
  win.data = { save: salvar, exportar: () => menuExportar(bExportar), play: () => apresentar(0), playHere: () => apresentar(cur), inspector: () => toggleInspector(), undo: desfazer, redo: refazer, addSlide: () => addSlide(deck.theme === 'arquivo' && deck.layouts?.length ? slide().layout : 'titulo-texto') };

  // ---------------------------------------------------------------- começo
  if (!compact()) toggleInspector(true);
  tamanho(); render();
  if (path) abrir(path);
  else galeria(win, { titulo: 'Escolha um tema', modelos: MODELOS.map((m) => ({ ...m, preview: `<div class="ap-mini">${slideHTML(slideDe('titulo'), { theme: m.tema })}</div>` })), abrir: () => painelAbrir('apresentacoes', ABRE, win) })
    .then((m) => { if (m) { deck = novoDeck(m.tema); render(); } });
  return win;
}, menus: (win) => ({
  Arquivo: [
    { label: 'Nova', shortcut: '⌥N', action: () => launch('apresentacoes') },
    { label: 'Abrir…', shortcut: '⌥O', action: () => painelAbrir('apresentacoes', ABRE) },
    { sep: true },
    { label: 'Salvar', shortcut: '⌥S', disabled: !win, action: () => win.data.save() },
    { label: 'Salvar como…', shortcut: '⇧⌥S', disabled: !win, action: () => win.data.save(true) },
    { label: 'Exportar para', disabled: !win, action: () => win.data.exportar() },
    { sep: true },
    { label: 'Fechar Janela', shortcut: '⌥W', disabled: !win, action: () => wm.close(win) },
  ],
  Editar: [
    { label: 'Desfazer', shortcut: '⌥Z', disabled: !win, action: () => win.data.undo() },
    { label: 'Refazer', shortcut: '⇧⌥Z', disabled: !win, action: () => win.data.redo() },
  ],
  Slide: [
    { label: 'Novo slide', disabled: !win, action: () => win.data.addSlide() },
    { sep: true },
    { label: 'Apresentar do início', disabled: !win, action: () => win.data.play() },
    { label: 'Apresentar deste slide', shortcut: '⌥↩', disabled: !win, action: () => win.data.playHere() },
  ],
  Formatar: [{ label: 'Mostrar/ocultar Formatar', disabled: !win, action: () => win.data.inspector() }],
}) });
