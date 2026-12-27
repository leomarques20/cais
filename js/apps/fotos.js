// Fotos: as imagens e os vídeos de /Imagens por mês e por dia, com favoritos, álbuns, visualizador e editor (que salva uma cópia).
import { h, clamp, compact, isTouch, uid, onContext, onDoubleTap, fmtBytes, pickFiles } from '../util.js';
import { wm } from '../wm.js';
import { appData, store } from '../store.js';
import { vfs, DIRS, kindOf, displayName, name as baseName, parent } from '../vfs.js';
import { register, launch as abrirApp, sys } from '../core.js';
import { appIcon, glyph, registerIcon, tile } from '../icons.js';
import { painelSalvar, ehDoAparelho, salvarVarios } from '../aparelho.js';
import { abrirImagem, aoVer, compartilhar, duracao, miniatura, plural, podeCompartilhar, zoomavel } from '../quicklook.js';

const traco = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const CORACAO = 'M12 19.6C5.6 15.2 3.6 12.2 3.6 9.2A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 8.4 2c0 3-2 6-8.4 10.4z';
const IC = {
  fav: traco(`<path d="${CORACAO}"/>`), favOn: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="${CORACAO}"/></svg>`,
  album: traco('<rect x="3.5" y="7.5" width="17" height="12" rx="2"/><path d="M5.5 5h13M7.5 2.7h9"/>'), fotos: traco('<rect x="3.5" y="5" width="17" height="14" rx="2.4"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-5 4 4 3-2.5 4 3.5"/>'),
  girar: traco('<path d="M5 12.5A7 7 0 1 0 7.6 7"/><path d="M8.4 3.2 7.4 7.3l4.1.9"/>'), espelho: traco('<path d="M12 4v16" stroke-dasharray="2 2.6"/><path d="M9 7.5v9H3.8zM15 7.5v9h5.2z"/>'),
  marcar: traco('<circle cx="12" cy="12" r="8.4"/><path d="m8.3 12.3 2.6 2.6 4.8-5.4"/>'), hora: traco('<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4V12l3 2"/>'),
};
const E = { albuns: [], lado: 150, vista: 'dias', ...appData.get('fotos', {}) };
const guardar = () => appData.set('fotos', E);
const maiuscula = (s) => s[0].toUpperCase() + s.slice(1);
const ehMidia = (n) => n.type === 'file' && ['image', 'video'].includes(kindOf(n)) && !baseName(n.path).startsWith('.');
const dataDe = (n) => (n.foto?.v === n.size && n.foto.data) || n.criado || n.mtime;
const dia = (t) => { const d = new Date(t), hoje = new Date().setHours(0, 0, 0, 0); return t >= hoje ? 'Hoje' : t >= hoje - 864e5 ? 'Ontem' : maiuscula(d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })); };
const mes = (t) => maiuscula(new Date(t).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }));

/** Data e câmera gravadas no JPEG (EXIF): { data, camera }. */
async function exif(blob) {
  const out = { data: 0, camera: '' };
  if (!/jpe?g/.test(blob.type)) return out;
  try {
    const v = new DataView(await blob.slice(0, 131072).arrayBuffer());
    for (let p = 2; v.getUint16(0) === 0xffd8 && p + 12 < v.byteLength;) {
      const m = v.getUint16(p);
      if (m === 0xffda || m < 0xff00) break;
      if (m !== 0xffe1 || v.getUint32(p + 4) !== 0x45786966) { p += 2 + v.getUint16(p + 2); continue; }
      const b = p + 10, le = v.getUint16(b) === 0x4949, u16 = (o) => v.getUint16(b + o, le), u32 = (o) => v.getUint32(b + o, le);
      const campo = (ifd, tag) => { for (let i = 0, n = u16(ifd); i < n; i++) if (u16(ifd + 2 + i * 12) === tag) return { n: u32(ifd + 6 + i * 12), o: ifd + 10 + i * 12 }; return null; };
      const texto = (c) => (c ? String.fromCharCode(...new Uint8Array(v.buffer, b + (c.n > 4 ? u32(c.o) : c.o), Math.min(c.n, 60))).replace(/\0.*$/s, '').trim() : '');
      const i0 = u32(4), sub = campo(i0, 0x8769), d = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec((sub && texto(campo(u32(sub.o), 0x9003))) || texto(campo(i0, 0x0132)));
      return { data: d ? +new Date(+d[1], d[2] - 1, +d[3], +d[4], +d[5], +d[6]) : 0, camera: texto(campo(i0, 0x0110)) };
    }
  } catch { /* sem EXIF legível */ }
  return out;
}
/** Importa para /Imagens guardando a data da foto (do EXIF ou do arquivo). */
async function importar(arquivos, album) {
  const novos = [];
  for (const f of arquivos.filter((x) => /^(image|video)\//.test(x.type) || /\.(heic|jpe?g|png|gif|webp|mov|mp4|m4v)$/i.test(x.name))) {
    const p = await vfs.writeFile(await vfs.uniqueName(DIRS.images, f.name), f, f.type), n = await vfs.get(p), x = await exif(f);
    await vfs.put({ ...n, foto: { v: n.size, data: x.data || f.lastModified || n.mtime, camera: x.camera }, ...(album ? { albuns: [album] } : {}) });
    novos.push(p);
  }
  if (novos.length) { vfs.emit('change', DIRS.images); sys.notify('Fotos', `${plural(novos.length, 'item importado', 'itens importados')}.`, 'fotos'); }
  return novos;
}
async function comoPapel(n) {
  const i = await abrirImagem(n.blob), k = Math.min(1, 2200 / Math.max(i.naturalWidth, i.naturalHeight)), c = h('canvas', { width: i.naturalWidth * k, height: i.naturalHeight * k });
  c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
  store.set('wallpaperCustom', c.toDataURL('image/jpeg', 0.82)); store.set('wallpaper', 'custom');
}

// ================================================================= editor
const AJUSTES = [['exposicao', 'Exposição'], ['brilho', 'Brilho'], ['contraste', 'Contraste'], ['realces', 'Realces'], ['sombras', 'Sombras'], ['saturacao', 'Saturação'], ['calor', 'Calor']];
const FILTROS = [['', 'Original', {}], ['vivido', 'Vívido', { saturacao: 38, contraste: 14 }], ['quente', 'Vívido Quente', { saturacao: 30, contraste: 12, calor: 34 }], ['frio', 'Vívido Frio', { saturacao: 26, contraste: 12, calor: -34 }], ['drama', 'Dramático', { contraste: 42, saturacao: -34, sombras: -24, realces: -12 }], ['mono', 'Mono', { saturacao: -100 }], ['prata', 'Prata', { saturacao: -100, brilho: 16, contraste: -14, sombras: 18 }], ['noir', 'Noir', { saturacao: -100, contraste: 62, sombras: -30 }]];
/** Aplica luz (por uma tabela de 256 níveis) e cor aos pixels. Valores de -100 a 100. */
function colorir(d, a) {
  const v = (k) => (a[k] || 0) / 100, ex = 2 ** (v('exposicao') * 1.3), g = 2 ** -v('brilho'), c = 1 + v('contraste') * (v('contraste') > 0 ? 0.85 : 0.6), lut = new Float32Array(256);
  for (let i = 0; i < 256; i++) { let x = clamp((i / 255) * ex, 0, 1) ** g; x += v('sombras') * 1.5 * x * (1 - x) ** 3 + v('realces') * 1.5 * x ** 3 * (1 - x); lut[i] = clamp(0.5 + (x - 0.5) * c, 0, 1) * 255; }
  const s = 1 + v('saturacao'), q = 1 + v('calor') * 0.16, f = 1 - v('calor') * 0.2, p = d.data;
  for (let i = 0; i < p.length; i += 4) { const r = lut[p[i]], gg = lut[p[i + 1]], b = lut[p[i + 2]], l = 0.2126 * r + 0.7152 * gg + 0.0722 * b; p[i] = (l + (r - l) * s) * q; p[i + 1] = l + (gg - l) * s; p[i + 2] = (l + (b - l) * s) * f; }
  return d;
}
/** Imagem girada (de 90 em 90), espelhada e nivelada, com no máximo `max` px de lado. Ao nivelar, aproxima o bastante para não sobrar canto. */
function enquadrar(img, g, max) {
  const w0 = img.naturalWidth, h0 = img.naturalHeight, [W, H] = g.giro % 2 ? [h0, w0] : [w0, h0], k = Math.min(1, max / Math.max(W, H), Math.sqrt(1.6e7 / (W * H)));
  const c = h('canvas', { width: Math.max(1, Math.round(W * k)), height: Math.max(1, Math.round(H * k)) }), x = c.getContext('2d', { willReadFrequently: true }), t = (g.angulo * Math.PI) / 180, cobre = Math.cos(Math.abs(t)) + Math.sin(Math.abs(t)) * Math.max(W / H, H / W);
  x.imageSmoothingQuality = 'high';
  x.translate(c.width / 2, c.height / 2); x.rotate(t); x.scale(cobre, cobre); if (g.espelho) x.scale(-1, 1); x.rotate((g.giro * Math.PI) / 2); x.scale(k, k);
  x.drawImage(img, -w0 / 2, -h0 / 2);
  return c;
}
async function editar(win, n, pronto) {
  const img = await abrirImagem(n.blob).catch(() => null);
  if (!img?.naturalWidth) return sys.notify('Fotos', 'Este navegador não consegue editar este formato.', 'fotos');
  const novo = () => ({ giro: 0, espelho: false, angulo: 0, corte: { x: 0, y: 0, w: 1, h: 1 }, prop: 0, filtro: '', aj: Object.fromEntries(AJUSTES.map(([k]) => [k, 0])) });
  let S = novo(), modo = 'ajustar', base = null, raf = 0;
  const tela = h('canvas.ft-tela'), moldura = h('div.ft-corte', { hidden: true }, h('i'), h('i'), h('i'), h('i'), ...['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map((d) => h(`b.${d}`, { 'data-d': d }))), palco = h('div.ft-epalco', tela, moldura), painel = h('div.ft-epainel');
  const total = () => { const f = FILTROS.find(([id]) => id === S.filtro)[2]; return Object.fromEntries(AJUSTES.map(([k]) => [k, clamp((f[k] || 0) + S.aj[k], -100, 100)])); };
  const area = (c) => { const { x, y, w, h: a } = S.corte; return [Math.round(x * c.width), Math.round(y * c.height), Math.max(1, Math.round(w * c.width)), Math.max(1, Math.round(a * c.height))]; };
  const pintar = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
    base ||= enquadrar(img, S, 1500);
    const r = modo === 'cortar' ? [0, 0, base.width, base.height] : area(base);
    tela.width = r[2]; tela.height = r[3];
    tela.getContext('2d').putImageData(colorir(base.getContext('2d').getImageData(...r), total()), 0, 0);
    moldura.hidden = modo !== 'cortar';
    if (modo === 'cortar') { const { x, y, w, h: a } = S.corte; Object.assign(moldura.style, { left: `${tela.offsetLeft + x * tela.offsetWidth}px`, top: `${tela.offsetTop + y * tela.offsetHeight}px`, width: `${w * tela.offsetWidth}px`, height: `${a * tela.offsetHeight}px` }); }
  }); };
  const geometria = (m) => { Object.assign(S, m); base = null; pintar(); };
  /** Maior retângulo com a proporção pedida, no centro do corte atual. */
  const proporcao = (p) => {
    S.prop = p;
    const [W, H] = S.giro % 2 ? [img.naturalHeight, img.naturalWidth] : [img.naturalWidth, img.naturalHeight], alvo = p === 'original' ? W / H : p;
    if (alvo) { const w = Math.min(1, (alvo * H) / W), a = (w * W) / H / alvo, c = S.corte; S.corte = { w, h: a, x: clamp(c.x + c.w / 2 - w / 2, 0, 1 - w), y: clamp(c.y + c.h / 2 - a / 2, 0, 1 - a) }; }
    controles(); pintar();
  };
  moldura.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    const d = e.target.dataset.d || 'mover', c = { ...S.corte }, sx = e.clientX, sy = e.clientY, L = tela.offsetWidth, A = tela.offsetHeight, razao = S.prop ? (S.prop === 'original' ? L / A : S.prop) * (A / L) : 0, min = 0.06;
    moldura.classList.add('mexendo');
    wm.track(e, (ev) => {
      const dx = (ev.clientX - sx) / L, dy = (ev.clientY - sy) / A;
      if (d === 'mover') { S.corte = { ...c, x: clamp(c.x + dx, 0, 1 - c.w), y: clamp(c.y + dy, 0, 1 - c.h) }; return pintar(); }
      let x1 = c.x, y1 = c.y, x2 = c.x + c.w, y2 = c.y + c.h;
      if (d.includes('w')) x1 = clamp(x1 + dx, 0, x2 - min); if (d.includes('e')) x2 = clamp(x2 + dx, x1 + min, 1);
      if (d.includes('n')) y1 = clamp(y1 + dy, 0, y2 - min); if (d.includes('s')) y2 = clamp(y2 + dy, y1 + min, 1);
      if (razao) {
        let w = d === 'n' || d === 's' ? (y2 - y1) * razao : x2 - x1;
        w = Math.min(w, d.includes('w') ? x2 : 1 - x1, (d.includes('n') ? y2 : 1 - y1) * razao);
        if (d.includes('w')) x1 = x2 - w; else x2 = x1 + w;
        if (d.includes('n')) y1 = y2 - w / razao; else y2 = y1 + w / razao;
      }
      S.corte = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
      return pintar();
    }, () => moldura.classList.remove('mexendo'));
  });
  const faixa = (nome, valor, min, max, fn, sufixo = '') => {
    const v = h('span', `${valor > 0 ? '+' : ''}${valor}${sufixo}`), r = h('input', { type: 'range', min, max, step: 1, value: valor, 'aria-label': nome });
    const por = () => { v.textContent = `${r.value > 0 ? '+' : ''}${r.value}${sufixo}`; fn(+r.value); };
    r.addEventListener('input', por);
    const t = h('div.ft-faixa', h('label', nome, v), r);
    t.firstChild.addEventListener('dblclick', () => { r.value = 0; por(); });
    return t;
  };
  const controles = () => {
    if (modo === 'ajustar') painel.replaceChildren(...AJUSTES.map(([k, nome]) => faixa(nome, S.aj[k], -100, 100, (x) => { S.aj[k] = x; pintar(); })));
    else if (modo === 'filtros') {
      const mini = enquadrar(img, S, 150);
      painel.replaceChildren(h('div.ft-filtros', FILTROS.map(([id, nome, f]) => { const c = h('canvas', { width: mini.width, height: mini.height }), b = h(`button${S.filtro === id ? '.on' : ''}`, c, h('span', nome)); c.getContext('2d').putImageData(colorir(mini.getContext('2d').getImageData(0, 0, mini.width, mini.height), f), 0, 0); b.onclick = () => { S.filtro = id; controles(); pintar(); }; return b; })));
    } else {
      const bt = (ic, nome, fn) => h('button.ft-eb', { onclick: fn, html: ic }, h('span', nome));
      painel.replaceChildren(h('div.ft-par', bt(IC.girar, 'Girar', () => { const c = S.corte; S.corte = { x: c.y, y: 1 - c.x - c.w, w: c.h, h: c.w }; geometria({ giro: (S.giro + (S.espelho ? 1 : 3)) % 4, prop: S.prop === 'original' ? S.prop : S.prop && 1 / S.prop }); controles(); }), bt(IC.espelho, 'Espelhar', () => { S.corte.x = 1 - S.corte.x - S.corte.w; geometria({ espelho: !S.espelho, angulo: -S.angulo }); controles(); })),
        faixa('Nivelar', S.angulo, -45, 45, (x) => geometria({ angulo: x }), '°'), h('h5', 'Proporção'),
        h('div.ft-props', [[0, 'Livre'], ['original', 'Original'], [1, 'Quadrado'], [16 / 9, '16:9'], [4 / 3, '4:3'], [3 / 2, '3:2'], [9 / 16, '9:16'], [3 / 4, '3:4'], [2 / 3, '2:3']].map(([p, t]) => h(`button${S.prop === p ? '.on' : ''}`, { onclick: () => proporcao(p) }, t))));
    }
  };
  const seg = h('div.segmented', [['ajustar', 'Ajustar'], ['filtros', 'Filtros'], ['cortar', 'Cortar']].map(([m, t]) => { const b = h(`button${m === modo ? '.on' : ''}`, t); b.onclick = () => { modo = m; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); controles(); pintar(); }; return b; }));
  const rotSalvar = compact() ? 'Salvar' : 'Salvar Cópia', salvar = h('button.btn.primary', { title: 'Salvar uma cópia' }, rotSalvar);
  const sair = () => { el.remove(); cancelAnimationFrame(raf); win.titlebar.classList.remove('ft-editando'); removeEventListener('resize', pintar); obs.disconnect(); win.data.editor = null; };
  salvar.onclick = async () => {
    const alfa = /png|webp|svg|gif/.test(n.mime), p = await painelSalvar({ nome: `${baseName(n.path).replace(/\.[^.]+$/, '')} (editada)`, formatos: [['jpg', 'JPEG (.jpg)'], ['png', 'PNG (.png)']], formato: alfa ? 'png' : 'jpg', pasta: ehDoAparelho(n.path) ? DIRS.images : parent(n.path), lembrar: false, win });
    if (!p) return undefined;
    salvar.disabled = true; salvar.textContent = 'Salvando…';
    await new Promise((ok) => setTimeout(ok, 30));
    const c = enquadrar(img, S, 1e5), r = area(c), f = h('canvas', { width: r[2], height: r[3] }), png = /\.png$/i.test(p), g = f.getContext('2d');
    g.putImageData(colorir(c.getContext('2d').getImageData(...r), total()), 0, 0);
    if (!png) { g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#fff'; g.fillRect(0, 0, r[2], r[3]); } // o JPEG não tem transparência
    const blob = await new Promise((ok) => f.toBlob(ok, png ? 'image/png' : 'image/jpeg', 0.93));
    if (!blob) { salvar.disabled = false; salvar.textContent = rotSalvar; return sys.notify('Fotos', 'Não foi possível salvar: a imagem é grande demais para este navegador.', 'fotos'); }
    try { await vfs.writeFile(p, blob); } catch (e) { salvar.disabled = false; salvar.textContent = rotSalvar; return sys.notify('Fotos', `Não foi possível salvar: ${e.message}`, 'fotos'); }
    const m = ehDoAparelho(p) ? null : await vfs.get(p);
    if (m) await vfs.put({ ...m, foto: { v: m.size, data: dataDe(n) + 1, camera: n.foto?.camera || '' }, ...(n.albuns ? { albuns: n.albuns } : {}) });
    sair();
    return pronto(p);
  };
  const el = h('div.ft-editor', h('div.ft-etopo', h('button.btn', { onclick: sair }, 'Cancelar'), seg, h('button.btn', { onclick: () => { S = novo(); base = null; controles(); pintar(); } }, 'Reverter'), salvar), h('div.ft-ecorpo', palco, painel));
  win.titlebar.classList.add('ft-editando');
  win.body.append(el);
  const obs = new ResizeObserver(pintar);
  obs.observe(palco); addEventListener('resize', pintar);
  win.data.editor = { sair, estado: () => S };
  controles(); pintar();
  return undefined;
}

// ================================================================= apresentação de slides
async function apresentar(lista, i = 0) {
  if (!lista.length) return;
  let t = 0, vivo = true;
  const el = h('div.ft-slides', { tabindex: -1 });
  const fim = () => { vivo = false; clearTimeout(t); removeEventListener('keydown', tecla, true); el.classList.add('out'); setTimeout(() => el.remove(), 400); if (document.fullscreenElement === el) document.exitFullscreen?.().catch(() => {}); };
  const passo = async (d = 1) => {
    clearTimeout(t);
    const n = await vfs.get(lista[i].path);
    if (!vivo) return;
    if (n?.blob && kindOf(n) === 'image') { const img = await abrirImagem(n.blob).catch(() => null); if (img && vivo) { img.className = `z${i % 3}`; img.alt = ''; el.append(img); requestAnimationFrame(() => requestAnimationFrame(() => img.classList.add('on'))); setTimeout(() => { while (el.children.length > 1) el.firstChild.remove(); }, 1300); } }
    i = (i + d + lista.length) % lista.length;
    t = setTimeout(passo, 4500);
  };
  const tecla = (e) => { e.preventDefault(); e.stopImmediatePropagation(); if (e.key === 'ArrowRight') passo(1); else if (e.key === 'ArrowLeft') { i = (i - 2 + lista.length * 2) % lista.length; passo(1); } else if (e.key !== 'Alt') fim(); };
  addEventListener('keydown', tecla, true);
  el.addEventListener('click', fim);
  document.getElementById('overlays').append(el);
  el.requestFullscreen?.().catch(() => {});
  passo();
}

// ================================================================= janela
function launch({ path } = {}) {
  let vista = E.vista, local = 'biblioteca', tudo = [], lista = [], sel = new Set(), ancora = null, visor = null, info = false, marcar = false, t = 0;
  const tb = (html, titulo, fn, cls = '') => { const b = h(`button.tb-btn${cls}`, { html, title: titulo, 'aria-label': titulo }); b.addEventListener('click', () => fn(b)); return b; };
  const ladoB = tb(glyph('sidebar'), 'Barra Lateral', () => raiz.classList.toggle('lado-on'), '.ft-ladob'), voltarB = tb(`${glyph('back')}`, 'Voltar', () => fecharVisor(), '.ft-v');
  const zoom = h('input.fx-tam', { type: 'range', min: 70, max: 320, value: E.lado, 'aria-label': 'Tamanho das miniaturas' }), titulo = h('span.title.ft-titulo');
  const fazSeg = (cls, todas) => h(`div.segmented${cls}`, [['meses', 'Meses'], ['dias', 'Dias'], ['todas', todas]].map(([v, nome]) => h('button', { 'data-v': v, onclick: () => mudarVista(v) }, nome)));
  const seg = fazSeg('.ft-g', 'Todas as Fotos'), segBaixo = fazSeg('.ft-segb', 'Todas');
  const marcarB = tb(IC.marcar, 'Selecionar', () => { marcar = !marcar; if (!marcar) sel.clear(); raiz.classList.toggle('marcando', marcar); pintar(); }, '.ft-g.ft-toque'), infoB = tb(glyph('info'), 'Informações', () => { info = !info; pintar(); }), envB = tb(glyph('share'), 'Compartilhar', () => enviar()), favB = tb(IC.fav, 'Favorito', () => favoritar()), maisB = tb(glyph('plus'), 'Importar', () => escolherArquivos(), '.ft-g'), editB = h('button.btn.ft-v', { onclick: () => editarAtual() }, 'Editar');
  const barra = h('div.ft-barra', ladoB, voltarB, h('div.ft-g.ft-zoom', zoom), titulo, h('div.fx-folga'), seg, h('div.fx-folga'), marcarB, infoB, envB, favB, maisB, editB);
  const lado = h('div.sidebar.fx-lado.ft-lado'), main = h('div.ft-main'), palco = h('div.ft-palco', { hidden: true }), ficha = h('div.ft-info', { hidden: true });
  const raiz = h('div.ft', lado, h('div.ft-centro', main, palco, segBaixo), ficha);
  const win = wm.open({ app: APP, title: 'Fotos', width: 1020, height: 660, tall: true, toolbar: barra, content: raiz, noScroll: true, minWidth: 320, minHeight: 300 });
  win.titleEl.remove();

  // ---------------------------------------------------------------- dados
  const LOCAIS = [['biblioteca', 'Biblioteca', IC.fotos], ['favoritos', 'Favoritos', IC.fav], ['recentes', 'Importações Recentes', IC.hora], ['videos', 'Vídeos', glyph('film')]];
  const nomeLocal = () => LOCAIS.find(([k]) => k === local)?.[1] || E.albuns.find((a) => a.id === local)?.nome || (local.startsWith('/') ? displayName(local) : 'Biblioteca');
  const filtrar = () => { lista = tudo.filter({ biblioteca: () => true, favoritos: (n) => n.fav, recentes: (n) => Date.now() - (n.criado || n.mtime) < 30 * 864e5, videos: (n) => kindOf(n) === 'video' }[local] || ((n) => (local.startsWith('/') ? parent(n.path) === local : n.albuns?.includes(local)))); };
  const ler = async () => {
    const todos = (await vfs.all()).filter(ehMidia);
    tudo = todos.filter((n) => n.path.startsWith(`${local.startsWith('/') ? local : DIRS.images}/`)).sort((a, b) => dataDe(b) - dataDe(a) || a.path.localeCompare(b.path));
    filtrar();
    const novas = tudo.filter((n) => n.foto?.v !== n.size);
    if (novas.length) { // lê a data das fotos que chegaram por outro caminho (Câmera, Arquivos…) e reordena se mudar algo
      let mudou = false;
      for (const n of novas) { const x = await exif(n.blob), atual = await vfs.get(n.path); n.foto = { v: n.size, data: x.data || n.criado || n.mtime, camera: x.camera }; mudou ||= !!x.data; if (atual?.size === n.size) await vfs.put({ ...atual, foto: n.foto }); }
      if (mudou) { tudo.sort((a, b) => dataDe(b) - dataDe(a) || a.path.localeCompare(b.path)); filtrar(); }
    }
  };
  const atualizar = async () => { await ler(); if (!win.el.isConnected) return; sel = new Set([...sel].filter((p) => lista.some((n) => n.path === p))); if (visor) { const i = lista.findIndex((n) => n.path === visor.path); if (i < 0) lista.length ? mostrar(clamp(visor.i, 0, lista.length - 1)) : fecharVisor(); else if (lista[i].mtime !== visor.mtime) mostrar(i); else visor.i = i; } desenhar(); };
  const alvo = () => (visor ? lista.filter((n) => n.path === visor.path) : lista.filter((n) => sel.has(n.path)));
  const mudar = async (nos, m) => { for (const n of nos) { const a = await vfs.get(n.path); if (a) await vfs.put({ ...a, ...m(a) }); } await atualizar(); };

  // ---------------------------------------------------------------- grade
  const peca = (n, lado2 = 384) => {
    const cx = h('div.ft-foto', { 'data-p': n.path, role: 'img', 'aria-label': baseName(n.path) }, n.fav ? h('i.ft-cor', { html: IC.favOn }) : null);
    const por = (m) => { if (m) { cx.prepend(h('img', { src: m.url, alt: '', draggable: false })); if (m.dur) cx.append(h('span.ft-dur', duracao(m.dur))); } else cx.prepend(h('div.ft-sem', { html: appIcon('visualizador') }, h('span', baseName(n.path)))); };
    const ver = () => { const p = miniatura(n, lado2); if (p.pronto) por(p.pronto); else p.then(por); };
    aoVer(cx, ver);
    return cx;
  };
  const porGrupo = (f) => { const g = new Map(); for (const n of lista) { const k = f(dataDe(n)); if (!g.has(k)) g.set(k, []); g.get(k).push(n); } return [...g]; };
  const desenhar = () => {
    const topo = main.scrollTop, chaveTela = `${local}|${vista}`, assinatura = `${chaveTela}|${lista.map((n) => `${n.path}${n.mtime}${n.fav ? 1 : 0}`).join()}`;
    lateral();
    if (main._a !== assinatura) {
      main._a = assinatura;
      main.className = `ft-main v-${vista}`;
      if (!lista.length) main.replaceChildren(h('div.empty-state', { html: local === 'favoritos' ? IC.fav : IC.fotos }, h('b', local === 'biblioteca' ? 'Nenhuma foto ainda' : 'Nada por aqui'), h('span', local === 'favoritos' ? 'Toque no coração de uma foto para vê-la aqui.' : E.albuns.some((a) => a.id === local) ? 'Use “Adicionar ao Álbum” no menu de uma foto, ou importe direto para cá.' : 'Importe fotos do seu aparelho ou arraste-as para cá.'), local === 'favoritos' ? null : h('button.btn.primary', { onclick: () => escolherArquivos(), style: { marginTop: '8px' } }, 'Importar…')));
      else if (vista === 'meses') main.replaceChildren(...porGrupo(mes).map(([nome, l]) => { const c = h('section.ft-mes', h('div.ft-mosaico', { 'data-n': Math.min(5, l.length) }, l.slice(0, 5).map((n) => peca(n, 640))), h('div.ft-mesn', h('b', nome), h('span', plural(l.length, 'item', 'itens')))); c.addEventListener('click', () => { mudarVista('dias'); const p = [...main.querySelectorAll('.ft-foto')].find((x) => x.dataset.p === l[0].path); p?.closest('section').scrollIntoView({ block: 'start' }); }); return c; }));
      else if (vista === 'dias') main.replaceChildren(...porGrupo(dia).map(([nome, l]) => h('section', h('h3', nome, h('small', plural(l.length, 'item', 'itens'))), h('div.ft-grade', l.map((n) => peca(n))))));
      else main.replaceChildren(h('div.ft-grade', lista.map((n) => peca(n))), h('p.ft-total', `${plural(lista.filter((n) => kindOf(n) === 'image').length, 'Foto', 'Fotos')}${lista.some((n) => kindOf(n) === 'video') ? `, ${plural(lista.filter((n) => kindOf(n) === 'video').length, 'Vídeo', 'Vídeos')}` : ''}`));
      main.scrollTop = main._c === chaveTela ? topo : 0; main._c = chaveTela;
    }
    pintar();
  };
  const lateral = () => {
    const item = ([k, nome, ic], conta) => { const el = h(`div.side-item${local === k ? '.sel' : ''}`, { html: ic }, h('span', nome), conta ? h('small', conta) : null); el.addEventListener('click', () => irPara(k)); return el; };
    lado.replaceChildren(h('div.side-group', 'Fotos'), ...LOCAIS.map((l) => item(l, { biblioteca: local.startsWith('/') ? 0 : tudo.length, favoritos: tudo.filter((n) => n.fav).length }[l[0]])), h('div.side-group.ft-sg', 'Álbuns', h('button', { title: 'Novo Álbum', 'aria-label': 'Novo Álbum', html: glyph('plus'), onclick: () => novoAlbum() })),
      ...E.albuns.map((a) => { const el = item([a.id, a.nome, IC.album], tudo.filter((n) => n.albuns?.includes(a.id)).length); onContext(el, (e) => sys.showMenu([{ label: 'Renomear Álbum…', action: () => novoAlbum([], a) }, { label: 'Apagar Álbum', action: () => apagarAlbum(a) }], e.clientX, e.clientY)); return el; }), E.albuns.length ? '' : h('p.ft-dica', 'Crie um álbum para reunir fotos.'));
  };
  const pintar = () => {
    raiz.classList.toggle('no-visor', !!visor); barra.classList.toggle('no-visor', !!visor); main.hidden = !!visor; palco.hidden = !visor;
    main.querySelectorAll('.ft-foto').forEach((x) => x.classList.toggle('sel', sel.has(x.dataset.p)));
    for (const b of [...seg.children, ...segBaixo.children]) b.classList.toggle('on', b.dataset.v === vista);
    main.style.setProperty('--ft', `${E.lado}px`);
    const l = alvo(), [n] = l, f = l.length && l.every((x) => x.fav);
    titulo.textContent = visor && n ? new Date(dataDe(n)).toLocaleString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : sel.size ? plural(sel.size, 'selecionada', 'selecionadas') : nomeLocal();
    if (win.title !== nomeLocal()) win.setTitle('Fotos');
    for (const b of [envB, favB]) b.disabled = !l.length;
    favB.innerHTML = f ? IC.favOn : IC.fav; favB.classList.toggle('ft-fav', !!f); infoB.classList.toggle('on', info); editB.hidden = !visor || !n || kindOf(n) !== 'image'; marcarB.classList.toggle('on', marcar);
    ficha.hidden = !info;
    if (info) fichar(l);
  };
  const fichar = async (l) => {
    const [n] = l;
    if (l.length !== 1) return ficha.replaceChildren(h('b', l.length ? plural(l.length, 'item', 'itens') : 'Nenhuma foto selecionada'), l.length ? h('p', fmtBytes(l.reduce((a, x) => a + x.size, 0))) : '');
    const m = await miniatura(n, 384), d = new Date(dataDe(n));
    if (alvo()[0]?.path !== n.path) return undefined;
    const pontos = m && !m.dur ? (m.w * m.h) / 1e6 : 0;
    return ficha.replaceChildren(h('b', baseName(n.path)), h('p', d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })), h('p', d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })), h('div.ft-cart', h('strong', n.foto?.camera || (m?.dur ? 'Vídeo' : 'Imagem')), h('span', [m ? `${m.w.toLocaleString('pt-BR')} × ${m.h.toLocaleString('pt-BR')}` : '', pontos >= 0.1 ? `${pontos.toFixed(1).replace('.', ',')} MP` : '', m?.dur ? duracao(m.dur) : '', fmtBytes(n.size)].filter(Boolean).join(' · '))),
      n.albuns?.length ? h('p', `Álbuns: ${E.albuns.filter((a) => n.albuns.includes(a.id)).map((a) => a.nome).join(', ')}`) : '', h('button.btn', { onclick: () => abrirApp('arquivos', { path: parent(n.path), selecionar: n.path }) }, 'Mostrar em Arquivos'));
  };
  const mudarVista = (v) => { vista = v; E.vista = v; guardar(); desenhar(); };
  const irPara = async (k) => { const deFora = local.startsWith('/'); local = k; sel.clear(); raiz.classList.remove('lado-on'); if (visor) fecharVisor(true); if (deFora) await ler(); else filtrar(); desenhar(); };

  // ---------------------------------------------------------------- visualizador
  /** Mostra lista[i] na janela; `de` é a miniatura de onde a foto cresce. */
  const mostrar = async (i, { sentido = 0, de } = {}) => {
    const n = lista[i];
    if (!n) return;
    visor?.limpar?.();
    const url = URL.createObjectURL(n.blob), video = kindOf(n) === 'video', m = video ? h('video', { src: url, controls: true, playsInline: true, autoplay: true, 'data-fixo': '' }) : h('img', { src: url, alt: baseName(n.path), draggable: false }), cena = h('div.ft-cena', m);
    visor = { i, path: n.path, mtime: n.mtime, limpar: () => { if (video) m.pause(); setTimeout(() => URL.revokeObjectURL(url), 1500); } };
    if (!video) { const mini = miniatura(n, 384).pronto; if (mini) m.style.background = `center / contain no-repeat url(${mini.url})`; visor.zoom = zoomavel(cena, m, { deslizar: (d) => andar(d) }); m.onerror = () => cena.replaceChildren(h('div.ft-sem', { html: appIcon('visualizador') }, h('span', `${baseName(n.path)} — este navegador não mostra este formato`))); }
    const nav = (d, ic, nome) => h(`button.ft-nav.${d < 0 ? 'ant' : 'prox'}`, { html: glyph(ic), 'aria-label': nome, hidden: !lista[i + d], onclick: () => andar(d) });
    const fita = palco.querySelector('.ft-fita') || h('div.ft-fita');
    palco.replaceChildren(cena, nav(-1, 'back', 'Foto anterior'), nav(1, 'forward', 'Próxima foto'), fita);
    const ini = Math.max(0, i - 40), l = lista.slice(ini, i + 41), marca = l.map((x) => x.path + x.mtime).join();
    if (fita._m !== marca) { fita._m = marca; fita.replaceChildren(...l.map((x) => { const b = peca(x, 384); b.addEventListener('click', () => mostrar(lista.findIndex((y) => y.path === x.path))); return b; })); }
    sel = new Set([n.path]); ancora = n.path;
    pintar();
    fita.querySelectorAll('.ft-foto').forEach((x) => x.classList.toggle('on', x.dataset.p === n.path));
    const on = fita.querySelector('.on');
    if (on) fita.scrollTo({ left: on.offsetLeft - fita.clientWidth / 2 + on.offsetWidth / 2, behavior: sentido ? 'smooth' : 'auto' });
    if (sentido) m.animate([{ transform: `translateX(${sentido * 60}px)`, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 190, easing: 'ease-out' });
    else if (de?.width) { const r = cena.getBoundingClientRect(); cena.animate([{ transform: `translate(${de.left + de.width / 2 - r.left - r.width / 2}px, ${de.top + de.height / 2 - r.top - r.height / 2}px) scale(${Math.max(0.05, de.width / r.width)})`, opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  };
  const andar = (d) => { if (!lista[visor.i + d]) return false; mostrar(visor.i + d, { sentido: d }); return true; };
  const fecharVisor = (calado) => { visor?.limpar?.(); visor = null; palco.replaceChildren(); if (calado) return; desenhar(); const p = [...main.querySelectorAll('.ft-foto')].find((x) => x.dataset.p === ancora); p?.scrollIntoView({ block: 'nearest' }); };
  const abrir = (p, de) => { const i = lista.findIndex((n) => n.path === p); if (i >= 0) mostrar(i, { de }); };
  const editarAtual = () => { const n = lista[visor?.i]; if (n && kindOf(n) === 'image') editar(win, n, async (p) => { await ler(); const i = lista.findIndex((x) => x.path === p); if (i >= 0) mostrar(i); desenhar(); sys.notify('Fotos', `Cópia salva: ${baseName(p)}`, 'fotos'); }); };

  // ---------------------------------------------------------------- ações
  const enviar = async () => { const l = alvo(); if (podeCompartilhar(l)) return compartilhar(l); return salvarVarios(l, { win }); };
  const favoritar = () => { const l = alvo(), on = !l.every((n) => n.fav); return mudar(l, () => ({ fav: on })); };
  const apagar = async () => {
    const l = alvo(), caminhos = l.map((n) => n.path);
    if (!l.length) return;
    for (const p of caminhos) await vfs.trash(p);
    sys.notify('Fotos', `${plural(l.length, 'item foi', 'itens foram')} para a Lixeira.`, 'fotos', { acao: () => abrirApp('arquivos', { path: DIRS.trash }) });
  };
  const novoAlbum = async (nos = [], a = null) => {
    const nome = await sys.dialogo({ titulo: a ? 'Renomear Álbum' : 'Novo Álbum', texto: a ? '' : nos.length ? `${plural(nos.length, 'foto entra', 'fotos entram')} no álbum.` : 'Dê um nome ao álbum.', icone: appIcon('fotos'), campo: { valor: a?.nome || 'Álbum sem título' }, botoes: [{ label: 'Cancelar', valor: null }, { label: a ? 'Renomear' : 'Criar', valor: true, padrao: true }] });
    if (!nome) return;
    if (a) a.nome = nome; else { a = { id: uid(), nome }; E.albuns.push(a); }
    guardar();
    if (nos.length) await mudar(nos, (n) => ({ albuns: [...new Set([...(n.albuns || []), a.id])] }));
    lateral(); pintar();
  };
  const apagarAlbum = async (a) => {
    if (!await sys.dialogo({ titulo: `Apagar o álbum “${a.nome}”?`, texto: 'As fotos continuam na biblioteca.', icone: appIcon('fotos'), botoes: [{ label: 'Cancelar', valor: null }, { label: 'Apagar Álbum', valor: true, padrao: true, perigo: true }] })) return;
    E.albuns = E.albuns.filter((x) => x.id !== a.id); guardar();
    await mudar(tudo.filter((n) => n.albuns?.includes(a.id)), (n) => ({ albuns: n.albuns.filter((x) => x !== a.id) }));
    if (local === a.id) irPara('biblioteca');
  };
  const albumAtual = () => (E.albuns.some((a) => a.id === local) ? local : null);
  const escolherArquivos = async () => { const f = await pickFiles({ accept: 'image/*,video/*' }); if (f.length) await importar(f, albumAtual()); };
  const menuFoto = () => {
    const l = alvo(), [n] = l, um = l.length === 1, nome = um ? 'Foto' : `${l.length} Itens`, imagem = um && kindOf(n) === 'image';
    if (!n) return [{ label: 'Importar…', action: escolherArquivos }, { label: 'Novo Álbum…', action: () => novoAlbum() }, { label: 'Selecionar Tudo', shortcut: '⌥A', action: () => { sel = new Set(lista.map((x) => x.path)); pintar(); } }, { label: 'Apresentação de Slides', disabled: !lista.length, action: () => apresentar(lista) }];
    return [
      visor ? null : { label: 'Abrir', shortcut: 'espaço', action: () => abrir(n.path) }, imagem ? { label: 'Editar…', action: () => { if (!visor) abrir(n.path); editarAtual(); } } : null, { sep: true },
      { label: l.every((x) => x.fav) ? 'Remover dos Favoritos' : 'Favorito', shortcut: '.', action: favoritar },
      { label: 'Adicionar ao Álbum', submenu: [{ label: 'Novo Álbum…', action: () => novoAlbum(l) }, E.albuns.length ? { sep: true } : null, ...E.albuns.map((a) => ({ label: a.nome, checked: l.every((x) => x.albuns?.includes(a.id)), action: () => mudar(l, (x) => ({ albuns: [...new Set([...(x.albuns || []), a.id])] })) }))] },
      albumAtual() ? { label: 'Remover deste Álbum', action: () => mudar(l, (x) => ({ albuns: x.albuns.filter((y) => y !== local) })) } : null, { sep: true },
      podeCompartilhar(l) ? { label: 'Compartilhar…', action: enviar } : null, { label: um ? 'Salvar uma Cópia…' : 'Salvar Cópias…', action: () => salvarVarios(l, { win }) },
      imagem ? { label: 'Usar como Papel de Parede', action: () => comoPapel(n) } : null, um ? { label: 'Mostrar em Arquivos', action: () => abrirApp('arquivos', { path: parent(n.path), selecionar: n.path }) } : null, { label: 'Apresentação de Slides', action: () => (um ? apresentar(lista, lista.indexOf(n)) : apresentar(l)) }, { sep: true },
      { label: um ? `Apagar ${nome}` : `Apagar ${nome}`, shortcut: '⌫', action: apagar },
    ];
  };
  const clicar = (p, e = {}) => {
    const i = lista.findIndex((n) => n.path === p), a = lista.findIndex((n) => n.path === ancora);
    if (e.shiftKey && a >= 0) sel = new Set(lista.slice(Math.min(a, i), Math.max(a, i) + 1).map((n) => n.path));
    else if (e.metaKey || e.ctrlKey || marcar) { sel.has(p) ? sel.delete(p) : sel.add(p); ancora = p; } else { sel = new Set([p]); ancora = p; }
    pintar();
  };
  let segurou = false;
  main.addEventListener('pointerdown', () => { segurou = false; });
  main.addEventListener('click', (e) => { const f = e.target.closest('.ft-foto'); if (vista === 'meses' || segurou) return; if (!f) { if (!marcar) { sel.clear(); pintar(); } return; } if (isTouch && !marcar) { abrir(f.dataset.p, f.getBoundingClientRect()); return; } clicar(f.dataset.p, e); });
  onDoubleTap(main, (e) => { const f = e.target.closest?.('.ft-foto'); if (f && vista !== 'meses' && !marcar && !isTouch) abrir(f.dataset.p, f.getBoundingClientRect()); });
  onContext(raiz, (e) => { if (e.target.closest?.('.fx-lado, .ft-info, .ft-editor, .ft-fita')) return; segurou = !e.isTrusted; const f = e.target.closest?.('.ft-foto'); if (f && !visor && vista !== 'meses' && !sel.has(f.dataset.p)) clicar(f.dataset.p); else if (!f && !visor) { sel.clear(); pintar(); } sys.showMenu(menuFoto(), e.clientX, e.clientY); });
  const tecla = (e) => {
    const k = e.key, l = [...main.querySelectorAll('.ft-foto')], i = lista.findIndex((n) => n.path === ancora);
    if (win.data.editor) { if (k === 'Escape') { win.data.editor.sair(); return true; } return false; }
    if ((e.altKey || e.metaKey) && e.code === 'KeyA' && !visor) { sel = new Set(lista.map((n) => n.path)); pintar(); return true; }
    if (e.altKey || e.metaKey || e.ctrlKey) return false;
    if (k === '.') favoritar(); else if (k === 'Backspace' || k === 'Delete') apagar(); else if (k === 'i') infoB.click();
    else if (visor) { if (k === 'ArrowRight' || k === 'ArrowDown') andar(1); else if (k === 'ArrowLeft' || k === 'ArrowUp') andar(-1); else if (k === 'Escape' || k === ' ') fecharVisor(); else if (k === 'Enter') editarAtual(); else return false; } else if (k === ' ' || k === 'Enter') { if (ancora && sel.has(ancora)) abrir(ancora, l.find((x) => x.dataset.p === ancora)?.getBoundingClientRect()); } else if (k === 'Escape') { sel.clear(); pintar(); } else if (/^Arrow/.test(k) && vista !== 'meses' && lista.length) {
      const atual = l[i]?.getBoundingClientRect(), porLinha = atual ? l.filter((x) => Math.abs(x.getBoundingClientRect().top - atual.top) < 4).length : 1, d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: porLinha, ArrowUp: -porLinha }[k], j = i < 0 ? 0 : clamp(i + d, 0, lista.length - 1);
      clicar(lista[j].path, { shiftKey: e.shiftKey }); ancora = e.shiftKey ? ancora : lista[j].path; l[j]?.scrollIntoView({ block: 'nearest' });
    } else return false;
    return true;
  };
  raiz.addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].some((x) => x === 'Files' || x === 'text/x-cais-path')) { e.preventDefault(); e.stopPropagation(); document.getElementById('os').classList.remove('drop-target'); raiz.classList.add('alvo'); } });
  raiz.addEventListener('dragleave', (e) => { if (!raiz.contains(e.relatedTarget)) raiz.classList.remove('alvo'); });
  raiz.addEventListener('drop', async (e) => {
    e.preventDefault(); e.stopPropagation(); raiz.classList.remove('alvo');
    const p = e.dataTransfer.getData('text/x-cais-path'), fs = [...e.dataTransfer.files];
    if (!p) { await importar(fs, albumAtual()); return; }
    const n = await vfs.get(p);
    if (n && ehMidia(n) && !p.startsWith(`${DIRS.images}/`)) await importar([new File([n.blob], baseName(p), { type: n.mime, lastModified: dataDe(n) })], albumAtual());
  });
  raiz.addEventListener('pointerdown', (e) => { if (raiz.classList.contains('lado-on') && !e.target.closest('.fx-lado')) { raiz.classList.remove('lado-on'); e.stopPropagation(); } }, true);
  zoom.addEventListener('input', () => { E.lado = +zoom.value; main.style.setProperty('--ft', `${E.lado}px`); });
  zoom.addEventListener('change', guardar);
  const ajustar = () => { for (const x of [raiz, barra]) x.classList.toggle('estreita', win.w < 700); };
  win.opts.onResize = ajustar;
  const off = vfs.on('change', (d) => { if (d.startsWith(local.startsWith('/') ? local : DIRS.images)) { clearTimeout(t); t = setTimeout(atualizar, 80); } });
  win.opts.onClose = () => { off(); clearTimeout(t); visor?.limpar?.(); win.data.editor?.sair(); };
  const abrirArquivo = async (p) => { if (!p.startsWith(`${DIRS.images}/`)) local = parent(p); else if (local !== 'biblioteca') local = 'biblioteca'; await ler(); desenhar(); abrir(p); };
  Object.assign(win.data, { tecla, abrirArquivo, estado: () => ({ vista, local, n: lista.length, sel: [...sel], visor: visor?.path || null }), editar: editarAtual, menus: () => ({
    Arquivo: [{ label: 'Importar…', action: escolherArquivos }, { label: 'Novo Álbum…', action: () => novoAlbum() }, { label: 'Novo Álbum com a Seleção…', disabled: !alvo().length, action: () => novoAlbum(alvo()) }, { sep: true }, { label: 'Fechar Janela', shortcut: '⌥W', action: () => wm.close(win) }],
    Imagem: menuFoto(),
    Visualizar: [...[['meses', 'Meses'], ['dias', 'Dias'], ['todas', 'Todas as Fotos']].map(([v, l]) => ({ label: l, checked: vista === v, action: () => { if (visor) fecharVisor(true); mudarVista(v); } })), { sep: true }, { label: info ? 'Ocultar Informações' : 'Mostrar Informações', shortcut: 'I', action: () => infoB.click() }, { label: 'Apresentação de Slides', disabled: !lista.length, action: () => apresentar(lista, visor?.i || 0) }, { label: win.state === 'fullscreen' ? 'Sair da Tela Cheia' : 'Entrar em Tela Cheia', shortcut: '⌃⌥F', action: () => wm.toggleFullscreen(win) }],
  }) });
  ajustar();
  if (compact()) E.lado = Math.min(E.lado, 120);
  if (path) abrirArquivo(path); else atualizar();
  return win;
}
addEventListener('keydown', (e) => {
  const w = wm.focused;
  if (w?.app !== APP || !w.data.tecla || e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('.menu, .dg-fundo, .spotlight, .launchpad, .ql, .ft-slides')) return;
  if (w.data.tecla(e)) { e.preventDefault(); e.stopPropagation(); }
});

registerIcon('fotos', () => tile('#ffc46b', '#f0476c', '<g transform="rotate(-11 50 50)"><rect x="22" y="25" width="50" height="50" rx="6" fill="#fff" fill-opacity=".62"/></g><g transform="rotate(6 52 52)"><rect x="27" y="25" width="50" height="52" rx="6" fill="#fff"/><rect x="32" y="30" width="40" height="34" rx="3" fill="#8fd3ff"/><circle cx="61" cy="39" r="4.6" fill="#ffd23f"/><path d="M32 61l12-14 8 9 6-5 14 13H35a3 3 0 0 1-3-3z" fill="#2f9e6e"/></g>'));
const APP = { id: 'fotos', name: 'Fotos', single: true, launch, onReopen: (w, a) => a.path && w.data.abrirArquivo(a.path), menus: (win) => win?.data.menus?.() || {} };
register(APP);
