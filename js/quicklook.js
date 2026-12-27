// Visualização Rápida (barra de espaço) e as peças de prévia que o Arquivos e o Fotos também usam.
// Só o painel usa classes "ql…": o sistema entende que, com elas na tela, o teclado é da Visualização Rápida.
import { salvarVarios } from './aparelho.js';
import { h, clamp, compact, esc, fmtBytes, onDoubleTap } from './util.js';
import { wm } from './wm.js';
import { vfs, DIRS, kindOf, displayName, ext, parent, name as baseName } from './vfs.js';
import { apps, sys, launch, openPath } from './core.js';
import { appIcon, fileIcon, glyph } from './icons.js';

/**
 * Prévias por extensão, para ligar de fora (Office, apps do PMOS…):
 *   previas.docx = async (no, { mini }) => Element   ou   { el, w, h, limpar }
 * `no` é o item do VFS (no.blob é o arquivo). w × h é o tamanho natural em px (sem eles, 800 × 1000). `mini` é true quando a
 * prévia vai para a coluna do Arquivos ou para Informações. `limpar()` roda quando a prévia sai da tela. Erro → ficha comum.
 */
export const previas = {};

// ================================================================= tipos, apps e datas
const pt = (n) => n.toLocaleString('pt-BR');
export const plural = (n, um, varios) => `${pt(n)} ${n === 1 ? um : varios}`;
export const chave = (s) => String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();
export const quando = (t) => {
  const d = new Date(t), hoje = new Date().setHours(0, 0, 0, 0), hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return t >= hoje && t < hoje + 864e5 ? `Hoje, ${hm}` : t >= hoje - 864e5 && t < hoje ? `Ontem, ${hm}` : `${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}, ${hm}`;
};
export const duracao = (s) => { const t = Math.max(0, Math.round(s || 0)), p = (n) => String(n).padStart(2, '0'); return t >= 3600 ? `${Math.floor(t / 3600)}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}` : `${Math.floor(t / 60)}:${p(t % 60)}`; };
const NOMES = { txt: 'Documento de texto', md: 'Documento Markdown', json: 'Documento JSON', html: 'Documento HTML', csv: 'Planilha CSV', tsv: 'Planilha TSV', js: 'Código JavaScript', css: 'Folha de estilo CSS', log: 'Registro de texto', pdf: 'Documento PDF', zip: 'Arquivo ZIP',
  cdoc: 'Documento do Cais', docx: 'Documento do Word', doc: 'Documento do Word', odt: 'Documento OpenDocument', rtf: 'Documento RTF', cplan: 'Planilha do Cais', xlsx: 'Planilha do Excel', xls: 'Planilha do Excel', ods: 'Planilha OpenDocument',
  capr: 'Apresentação do Cais', pptx: 'Apresentação do PowerPoint', ppt: 'Apresentação do PowerPoint', odp: 'Apresentação OpenDocument', jpg: 'Imagem JPEG', jpeg: 'Imagem JPEG' };
export const donoDe = (n) => (n.type === 'dir' ? null : [...apps.values()].find((a) => a.exts?.includes(ext(n.path))));
export function tipoDe(n) {
  if (n.type === 'dir') return 'Pasta';
  const e = ext(n.path), E = e.toUpperCase(), dono = donoDe(n);
  return NOMES[e] || (dono ? `Documento do ${dono.name}` : { image: `Imagem ${E}`, video: `Filme ${E}`, audio: `Áudio ${E}`, text: 'Documento de texto', pdf: 'Documento PDF' }[kindOf(n)] || (e ? `Arquivo ${E}` : 'Documento'));
}
/** Famílias de arquivos: agrupar por tipo e filtro da busca. */
export const GRUPOS = ['Pastas', 'Imagens', 'Documentos', 'PDFs', 'Planilhas', 'Apresentações', 'Projetos', 'Filmes', 'Áudios', 'Comprimidos', 'Outros'];
export function grupoDe(n) {
  if (n.type === 'dir') return 'Pastas';
  const e = ext(n.path);
  if (/^(zip|rar|7z|gz|tar)$/.test(e)) return 'Comprimidos';
  if (/^(cplan|xlsx|xls|ods|csv|tsv)$/.test(e)) return 'Planilhas';
  if (/^(capr|pptx|ppt|odp|key)$/.test(e)) return 'Apresentações';
  if (/^(cdoc|docx|doc|odt|rtf)$/.test(e)) return 'Documentos';
  return donoDe(n) ? 'Projetos' : { image: 'Imagens', pdf: 'PDFs', video: 'Filmes', audio: 'Áudios', text: 'Documentos' }[kindOf(n)] || 'Outros';
}
/** Apps que abrem um item; o primeiro é o padrão (a mesma regra do openPath). */
export function appsPara(n) {
  if (n.type === 'dir') return ['arquivos'];
  const k = kindOf(n), e = ext(n.path);
  const ids = [donoDe(n)?.id, /^(cdoc|docx)$/.test(e) && 'documentos', /^(cplan|xlsx|xls|ods|csv|tsv)$/.test(e) && 'planilhas', /^(capr|pptx)$/.test(e) && 'apresentacoes',
    k === 'image' && 'visualizador', k === 'image' && 'fotos', k === 'pdf' && 'pdf', (k === 'video' || k === 'audio') && 'video', k === 'text' && 'editor', e === 'txt' && 'documentos'];
  return [...new Set(ids)].filter((id) => id && apps.has(id));
}

// ================================================================= compartilhar
const arquivoDe = (n) => new File([n.blob], baseName(n.path), { type: n.mime });
export const podeCompartilhar = (nos) => { const l = nos.filter((n) => n.blob); try { return !!l.length && !!navigator.canShare?.({ files: l.map(arquivoDe) }); } catch { return false; } };
export const compartilhar = (nos) => navigator.share({ files: nos.filter((n) => n.blob).map(arquivoDe) }).catch(() => {});

// ================================================================= miniaturas
let livres = 3;
const espera = [], minis = new Map();
const vez = async (fn) => { while (livres < 1) await new Promise((ok) => espera.push(ok)); livres--; try { return await fn(); } finally { livres++; espera.shift()?.(); } };
export const abrirImagem = (blob) => new Promise((ok, falha) => {
  const i = new Image(), url = URL.createObjectURL(blob);
  i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(url), 3e4); };
  i.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem não suportada')); };
  i.src = url;
});
const emBlob = (c, tipo, q) => new Promise((ok) => c.toBlob(ok, tipo, q));
const reduzir = async (fonte, w, hh, lado, alfa) => {
  const k = Math.min(1, lado / Math.max(w, hh)), c = h('canvas', { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(hh * k)) }), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(fonte, 0, 0, c.width, c.height);
  return { url: URL.createObjectURL(await emBlob(c, alfa ? 'image/png' : 'image/jpeg', 0.86)), w, h: hh };
};
async function quadroDoVideo(n, lado) {
  const url = URL.createObjectURL(n.blob), v = h('video', { muted: true, playsInline: true, preload: 'auto', src: url });
  const ate = (ev) => new Promise((ok, falha) => { v.addEventListener(ev, ok, { once: true }); v.addEventListener('error', falha, { once: true }); setTimeout(falha, 6000); });
  try {
    await ate('loadeddata');
    if (v.duration > 1) { v.currentTime = Math.min(1, v.duration / 3); await ate('seeked'); }
    return { ...await reduzir(v, v.videoWidth, v.videoHeight, lado), dur: v.duration };
  } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); }
}
/** Página em miniatura com o começo do texto, como o Finder faz com documentos. */
async function paginaDoTexto(n) {
  const linhas = (await n.blob.slice(0, 3000).text()).replace(/\r/g, '').split('\n').slice(0, 40), c = h('canvas', { width: 250, height: 320 }), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.strokeStyle = '#c9c9ce'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(7, 3); x.lineTo(187, 3); x.lineTo(247, 63); x.lineTo(247, 317); x.lineTo(3, 317); x.lineTo(3, 3); x.closePath(); x.fill(); x.stroke();
  x.save(); x.beginPath(); x.rect(22, 22, 206, 276); x.clip();
  x.fillStyle = '#55555b';
  let y = 34;
  for (const l of linhas) {
    const t = /^(#{1,3})\s+(.*)/.exec(l);
    x.font = t ? `700 ${19 - t[1].length * 2}px Helvetica, Arial` : '12px Helvetica, Arial';
    for (const parte of ((t ? t[2] : l) || ' ').match(new RegExp(`.{1,${t ? 24 : 36}}`, 'g')).slice(0, 6)) { x.fillText(parte, 22, y); y += t ? 19 : 14.5; }
    if (y > 310) break;
  }
  x.restore();
  x.fillStyle = '#ececf0'; x.beginPath(); x.moveTo(187, 3); x.lineTo(187, 63); x.lineTo(247, 63); x.closePath(); x.fill(); x.stroke();
  return { url: URL.createObjectURL(await emBlob(c, 'image/png')), w: 250, h: 320, pagina: true };
}
const TEXTO_MINI = /^(txt|md|log|json|csv|tsv|js|css|html)$/;
const temMini = (n) => { const k = kindOf(n); return !!n.blob && n.size > 0 && (k === 'image' ? n.size < 8e7 : k === 'video' ? n.size < 8e8 : k === 'text' && n.size < 3e6 && TEXTO_MINI.test(ext(n.path))); };
/** Miniatura de imagem, vídeo ou texto: Promise de { url, w, h, dur?, pagina? } ou null. Depois de pronta, fica em `.pronto`. */
export function miniatura(n, lado = 320) {
  const k = `${n.path}|${n.mtime}|${n.size}|${lado}`;
  if (minis.has(k)) return minis.get(k);
  if (minis.size > 2500) for (const [c, v] of [...minis].slice(0, 500)) { if (v.pronto) URL.revokeObjectURL(v.pronto.url); minis.delete(c); }
  const p = !temMini(n) ? Promise.resolve(null) : vez(async () => {
    const tipo = kindOf(n);
    if (tipo === 'video') return quadroDoVideo(n, lado);
    if (tipo === 'text') return paginaDoTexto(n);
    const i = await abrirImagem(n.blob), w = i.naturalWidth || 300, hh = i.naturalHeight || 300;
    return n.size < 4e4 || /svg|gif/.test(n.mime) ? { url: URL.createObjectURL(n.blob), w, h: hh } : reduzir(i, w, hh, lado, /png|webp/.test(n.mime));
  }).catch(() => null);
  minis.set(k, p);
  p.then((m) => { p.pronto = m; });
  return p;
}

const PASTA = { [DIRS.downloads]: 'M50 44v21M41 57l9 9 9-9', [DIRS.docs]: 'M39 49h22M39 57.5h22M39 66h13', [DIRS.images]: 'M35 69l11-12 7 7 4-4 9 9M59 50h.1', [DIRS.desktop]: 'M36 47h28v17H36zM46 70h8', [DIRS.videos]: 'M36 48h20v20H36zM56 55l9-5v16l-9-5', [DIRS.audio]: 'M42 54v9M50 47v23M58 52v13' };
export function icone(n) {
  if (n.type !== 'dir') return fileIcon({ ...n, _thumb: null }, kindOf(n));
  if (n.path === DIRS.trash) return appIcon('lixeira', true);
  if (n.path === '/') return '<img src="icons/icon.svg" alt="">';
  return appIcon('folder').replace('</svg>', `${PASTA[n.path] ? `<path d="${PASTA[n.path]}" fill="none" stroke="#3d8fd9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}</svg>`);
}
const vigia = 'IntersectionObserver' in window ? new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { vigia.unobserve(e.target); e.target._ver?.(); } }, { rootMargin: '300px' }) : null;
/** Chama fn quando o elemento chega perto da parte visível. */
export function aoVer(el, fn) { if (!vigia) return fn(); el._ver = fn; return vigia.observe(el); }
/** Ícone do item, trocado pela miniatura quando ela fica pronta (só gera a que está à vista). */
export function arte(n, lado = 320) {
  const el = h('span.pr-arte', { html: icone(n) });
  if (n.type === 'dir' || !temMini(n)) return el;
  const por = (m) => { if (!m) return; el.classList.add(m.pagina ? 'pagina' : m.dur ? 'filme' : 'foto'); el.replaceChildren(h('img', { src: m.url, alt: '', draggable: false })); };
  const ver = () => { const p = miniatura(n, lado); if (p.pronto) por(p.pronto); else p.then(por); };
  if (minis.get(`${n.path}|${n.mtime}|${n.size}|${lado}`)?.pronto) ver(); else aoVer(el, ver);
  return el;
}

// ================================================================= conteúdo das prévias
const linha = (s) => esc(s)
  .replace(/`([^`]+)`/g, (_, c) => `<code>${c.replace(/[*_~[\]]/g, (x) => `&#${x.charCodeAt(0)};`)}</code>`)
  .replace(/!\[([^\]]*)\]\([^)]*\)/g, '<i>$1</i>').replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, '<u title="$2">$1</u>').replace(/\[\[(?:[^\]|]+\|)?([^\]]+)\]\]/g, '<u>$1</u>')
  .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (_, a, b) => `<b>${a || b}</b>`).replace(/(^|[^\w*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/(^|\W)_([^_\s][^_]*)_(?=\W|$)/g, '$1<i>$2</i>').replace(/~~([^~]+)~~/g, '<s>$1</s>');
/** Markdown simples em HTML (o texto é todo escapado antes). */
export function markdown(texto) {
  const l = texto.replace(/\r/g, '').replace(/^---\n[\s\S]*?\n---\n/, '').split('\n'), out = [], listas = [];
  const fechar = (nivel = 0) => { while (listas.length > nivel) out.push(`</${listas.pop()}>`); };
  const celulas = (s) => s.trim().replace(/^\||\|$/g, '').split('|').map((c) => linha(c.trim()));
  for (let i = 0; i < l.length; i++) {
    const s = l[i], item = /^(\s*)([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?(.*)/.exec(s);
    if (/^\s*```/.test(s)) { fechar(); const c = []; while (++i < l.length && !/^\s*```/.test(l[i])) c.push(l[i]); out.push(`<pre>${esc(c.join('\n'))}</pre>`); continue; }
    if (item) {
      const nivel = Math.min(Math.floor(item[1].replace(/\t/g, '  ').length / 2), listas.length) + 1, tag = /\d/.test(item[2]) ? 'ol' : 'ul';
      fechar(nivel);
      if (listas.length < nivel) { listas.push(tag); out.push(`<${tag}>`); }
      out.push(item[3] ? `<li class="tarefa${/x/i.test(item[3]) ? ' feita' : ''}">${linha(item[4])}</li>` : `<li>${linha(item[4])}</li>`);
      continue;
    }
    if (listas.length && /^\s+\S/.test(s)) { out.push(`<div>${linha(s.trim())}</div>`); continue; }
    fechar();
    const t = /^(#{1,6})\s+(.*)/.exec(s);
    if (t) out.push(`<h${t[1].length}>${linha(t[2])}</h${t[1].length}>`);
    else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(s)) out.push('<hr>');
    else if (/^\s*>/.test(s)) { const c = [s]; while (/^\s*>/.test(l[i + 1] || '')) c.push(l[++i]); out.push(`<blockquote>${c.map((x) => linha(x.replace(/^\s*>\s?/, ''))).join('<br>')}</blockquote>`); }
    else if (s.includes('|') && /^\s*\|?[\s:|-]+-[\s:|-]*$/.test(l[i + 1] || '')) {
      out.push(`<table><tr>${celulas(s).map((c) => `<th>${c}</th>`).join('')}</tr>`); i++;
      while ((l[i + 1] || '').includes('|')) out.push(`<tr>${celulas(l[++i]).map((c) => `<td>${c}</td>`).join('')}</tr>`);
      out.push('</table>');
    } else if (s.trim()) { const c = [s]; while (l[i + 1]?.trim() && !/^\s*([#>|]|```|[-*+]\s|\d+[.)]\s)/.test(l[i + 1])) c.push(l[++i]); out.push(`<p>${c.map(linha).join('<br>')}</p>`); }
  }
  fechar();
  return out.join('');
}
function tabelaCSV(texto, tsv) {
  const primeira = texto.split('\n', 1)[0], d = tsv ? '\t' : [';', ',', '\t'].sort((a, b) => primeira.split(b).length - primeira.split(a).length)[0];
  const linhas = [[]];
  let campo = '', aspas = false;
  for (let i = 0; i < texto.length && linhas.length <= 300; i++) {
    const c = texto[i];
    if (aspas) { if (c !== '"') campo += c; else if (texto[i + 1] === '"') { campo += c; i++; } else aspas = false; } else if (c === '"') aspas = true;
    else if (c === d || c === '\n') { linhas[linhas.length - 1].push(campo.replace(/\r$/, '')); campo = ''; if (c === '\n') linhas.push([]); } else campo += c;
  }
  if (campo) linhas[linhas.length - 1].push(campo);
  return h('table.pr-tabela', linhas.filter((l) => l.length).slice(0, 300).map((l, i) => h('tr', l.slice(0, 40).map((c) => h(i ? 'td' : 'th', c)))));
}
/** Tocador com a onda do áudio; clicar ou arrastar na onda muda o ponto. */
function onda(n, url, mini) {
  const a = h('audio', { src: url, preload: 'metadata' }), c = h('canvas.pr-onda'), play = h('button.pr-play', { html: glyph('play'), 'aria-label': 'Reproduzir ou pausar' }), agora = h('span', '0:00'), fim = h('span', '–:––');
  const el = h(`div.pr-audio${mini ? '.mini' : ''}`, { 'data-fixo': '' }, mini ? null : h('div.pr-disco', { html: appIcon('gravador') }), c, h('div.pr-ctl', agora, play, fim), a);
  let picos = null, dur = 0, raf = 0;
  const N = mini ? 48 : 110, total = () => (Number.isFinite(a.duration) && a.duration ? a.duration : dur);
  const pintar = () => {
    const w = c.clientWidth, hh = c.clientHeight, r = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d'), est = getComputedStyle(c);
    if (!w) return;
    if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(hh * r); }
    x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, hh);
    const passo = w / N, f = total() ? a.currentTime / total() : 0;
    for (let i = 0; i < N; i++) {
      const p = picos ? picos[i] : 0.08, alt = Math.max(2, p * hh * 0.94);
      x.fillStyle = (i + 0.5) / N <= f ? est.getPropertyValue('--accent') || '#007aff' : est.color;
      x.globalAlpha = (i + 0.5) / N <= f ? 1 : 0.32;
      x.beginPath(); (x.roundRect || x.rect).call(x, i * passo + passo * 0.2, (hh - alt) / 2, passo * 0.6, alt, passo * 0.3); x.fill();
    }
    agora.textContent = duracao(a.currentTime); if (total()) fim.textContent = duracao(total());
  };
  const andar = () => { cancelAnimationFrame(raf); pintar(); if (!a.paused && el.isConnected) raf = requestAnimationFrame(andar); };
  for (const ev of ['play', 'pause', 'ended', 'seeked', 'loadedmetadata']) a.addEventListener(ev, () => { play.innerHTML = glyph(a.paused ? 'play' : 'pause'); andar(); });
  play.onclick = () => (a.paused ? a.play().catch(() => {}) : a.pause());
  c.addEventListener('pointerdown', (e) => { const ir = (ev) => { const r = c.getBoundingClientRect(); if (total()) { a.currentTime = clamp((ev.clientX - r.left) / r.width, 0, 0.999) * total(); pintar(); } }; e.stopPropagation(); ir(e); wm.track(e, ir, () => {}); });
  if (n.size < 4e7) {
    n.blob.arrayBuffer().then((b) => new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, 1, 44100).decodeAudioData(b)).then((b) => {
      const d = b.getChannelData(0), bloco = Math.max(1, Math.floor(d.length / N)), salto = Math.max(1, Math.floor(bloco / 400));
      const l = Array.from({ length: N }, (_, i) => { let s = 0, q = 0; for (let j = i * bloco; j < (i + 1) * bloco; j += salto) { s += d[j] * d[j]; q++; } return Math.sqrt(s / Math.max(1, q)); });
      const max = Math.max(...l, 0.001);
      picos = l.map((v) => Math.max(0.05, (v / max) ** 0.8)); dur = b.duration;
      pintar();
    }).catch(() => {});
  }
  requestAnimationFrame(pintar);
  return { el, w: 560, h: 300, tocar: () => a.play().catch(() => {}), limpar: () => { cancelAnimationFrame(raf); a.pause(); } };
}

/** Itens e tamanho de uma pasta: { itens (diretos), total (todos), tamanho }. */
export async function pesoDa(p) {
  const pre = p === '/' ? '/' : `${p}/`, l = (await vfs.all()).filter((x) => x.path !== p && x.path.startsWith(pre) && (p !== '/' || !x.path.startsWith(DIRS.trash)));
  return { itens: l.filter((x) => !x.path.slice(pre.length).includes('/')).length, total: l.length, tamanho: l.reduce((a, x) => a + (x.size || 0), 0) };
}
async function ficha(n, mini) {
  const info = h('div', h('b', displayName(n.path)), h('p', tipoDe(n)));
  if (n.type === 'dir') { const p = await pesoDa(n.path); info.append(h('p', plural(p.itens, 'item', 'itens')), h('p', fmtBytes(p.tamanho))); } else info.append(h('p', fmtBytes(n.size)));
  info.append(h('p', `Modificado: ${quando(n.mtime)}`));
  return { el: h(`div.pr-ficha${mini ? '.mini' : ''}`, arte(n, 640), mini ? null : info), w: 540, h: 290 };
}
const ehMarkdown = (n) => /^(md|markdown)$/.test(ext(n.path));
async function doTexto(n) {
  const t = await n.blob.slice(0, 3e5).text(), e = ext(n.path), corta = n.size > 3e5 ? h('p.pr-corte', 'A prévia mostra só o começo do arquivo.') : null;
  if (ehMarkdown(n)) return { el: h('div.pr-texto.pr-md', { html: markdown(t) }, corta), w: 720, h: 820 };
  if (e === 'csv' || e === 'tsv') return { el: h('div.pr-texto.pr-csv', tabelaCSV(t, e === 'tsv'), corta), w: 820, h: 560 };
  const linhas = t.split('\n').length;
  return { el: h(`div.pr-texto${/^(json|js|css|html|log)$/.test(e) ? '.codigo' : ''}`, h('pre', t), corta), w: 700, h: clamp(linhas * 20 + 70, 220, 820) };
}
/**
 * Conteúdo da prévia de um item: { el, w, h, tocar?, limpar? }. Nunca falha: sem prévia própria, devolve a ficha com o ícone.
 * `mini` é a versão parada, para a coluna do Arquivos e o painel Informações.
 */
export async function previa(n, { mini = false } = {}) {
  const k = kindOf(n), propria = n.type !== 'dir' && previas[ext(n.path)];
  let url = null;
  const limpar = () => { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); };
  try {
    if (propria) { const r = await propria(n, { mini }); if (r) return r instanceof Node ? { el: r, w: 800, h: 1000 } : { w: 800, h: 1000, ...r }; }
    if (n.type === 'dir' || !n.blob || !n.size) return await ficha(n, mini);
    if (['image', 'pdf', 'video', 'audio'].includes(k)) url = URL.createObjectURL(n.blob);
    if (k === 'image') {
      const i = h('img.pr-img', { alt: baseName(n.path), draggable: false });
      await new Promise((ok, falha) => { i.onload = ok; i.onerror = falha; i.src = url; });
      const vetor = /svg/.test(n.mime) ? Math.max(1, 480 / Math.max(i.naturalWidth || 1, i.naturalHeight || 1)) : 1;
      return { el: h('div.pr-foto', i), img: i, w: (i.naturalWidth || 480) * vetor, h: (i.naturalHeight || 360) * vetor, nat: [i.naturalWidth, i.naturalHeight], limpar };
    }
    if (k === 'pdf') return { el: h(`div.pr-pdf${mini ? '.mini' : ''}`, h('iframe', { src: `${url}#toolbar=0&navpanes=0&view=FitH`, title: baseName(n.path), tabindex: -1 })), w: 820, h: 1060, limpar };
    if (k === 'video') {
      const v = h('video.pr-video', { src: url, controls: true, playsInline: true, preload: 'metadata', 'data-fixo': '' });
      await new Promise((ok, falha) => { v.onloadedmetadata = ok; v.onerror = falha; setTimeout(ok, 4000); });
      return { el: h('div.pr-filme', v), w: v.videoWidth || 720, h: v.videoHeight || 405, nat: v.videoWidth ? [v.videoWidth, v.videoHeight] : null, dur: v.duration, tocar: () => v.play().catch(() => {}), limpar: () => { v.pause(); limpar(); } };
    }
    if (k === 'audio') { const o = onda(n, url, mini); return { ...o, limpar: () => { o.limpar(); limpar(); } }; }
    if (k === 'text') return await doTexto(n);
  } catch { limpar(); }
  return ficha(n, mini);
}
/** Dados que dependem do conteúdo, para Informações: dimensões e duração. */
export async function medidas(n) {
  const k = kindOf(n);
  try {
    if (k === 'image') { const i = await abrirImagem(n.blob); return i.naturalWidth ? [['Dimensões', `${pt(i.naturalWidth)} × ${pt(i.naturalHeight)}`]] : []; }
    if (k !== 'video' && k !== 'audio') return [];
    const url = URL.createObjectURL(n.blob), m = h(k, { preload: 'metadata', src: url });
    await new Promise((ok, falha) => { m.onloadedmetadata = ok; m.onerror = falha; setTimeout(falha, 4000); }).finally(() => URL.revokeObjectURL(url));
    return [m.videoWidth ? ['Dimensões', `${pt(m.videoWidth)} × ${pt(m.videoHeight)}`] : null, Number.isFinite(m.duration) ? ['Duração', duracao(m.duration)] : null].filter(Boolean);
  } catch { return []; }
}

/**
 * Zoom e movimento de uma imagem centralizada em `caixa`: pinça com os dedos ou no trackpad (⌃ + roda), toque duplo e arrastar.
 * Sem zoom, deslizar de lado chama deslizar(1 ou -1).
 */
export function zoomavel(caixa, alvo, { deslizar, aoMudar } = {}) {
  let z = 1, x = 0, y = 0, gesto = null, vale = false;
  const dedos = new Map();
  const por = (anim) => { alvo.style.transition = anim ? 'transform .26s cubic-bezier(.2,.8,.2,1)' : 'none'; alvo.style.transform = z === 1 && !x && !y ? '' : `translate(${x}px, ${y}px) scale(${z})`; caixa.classList.toggle('com-zoom', z > 1); aoMudar?.(z); };
  const limitar = () => { const mx = Math.max(0, (alvo.offsetWidth * z - caixa.clientWidth) / 2), my = Math.max(0, (alvo.offsetHeight * z - caixa.clientHeight) / 2); x = clamp(x, -mx, mx); y = clamp(y, -my, my); };
  /** Muda o zoom mantendo parado o ponto da tela (cx, cy). */
  const ir = (novo, cx, cy, anim) => {
    const r = caixa.getBoundingClientRect(), px = (cx ?? r.left + r.width / 2) - r.left - r.width / 2, py = (cy ?? r.top + r.height / 2) - r.top - r.height / 2, n = clamp(novo, 1, 10);
    x = px - ((px - x) / z) * n; y = py - ((py - y) / z) * n; z = n;
    if (z < 1.02) { z = 1; x = y = 0; } else limitar();
    por(anim);
  };
  caixa.addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); ir(z * Math.exp(-clamp(e.deltaY, -60, 60) / 90), e.clientX, e.clientY); } else if (z > 1) { e.preventDefault(); x -= e.deltaX; y -= e.deltaY; limitar(); por(); }
  }, { passive: false });
  onDoubleTap(caixa, (e) => { if (!e.target.closest('button, [data-fixo]')) ir(z > 1 ? 1 : 2.5, e.clientX, e.clientY, true); });
  caixa.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || e.target.closest('button, [data-fixo]')) return;
    e.preventDefault();
    dedos.set(e.pointerId, e); vale = false;
    const meio = () => { const l = [...dedos.values()]; return { cx: l.reduce((a, d) => a + d.clientX, 0) / l.length, cy: l.reduce((a, d) => a + d.clientY, 0) / l.length, dist: l[1] ? Math.hypot(l[0].clientX - l[1].clientX, l[0].clientY - l[1].clientY) : 0 }; };
    const marcar = () => { gesto = { ...meio(), z, x, y, t: performance.now() }; };
    marcar();
    wm.track(e, (ev) => {
      dedos.set(ev.pointerId, ev);
      const m = meio();
      if (dedos.size > 1) return ir(gesto.z * (m.dist / (gesto.dist || 1)), m.cx, m.cy);
      const dx = m.cx - gesto.cx, dy = m.cy - gesto.cy;
      if (z > 1) { x = gesto.x + dx; y = gesto.y + dy; limitar(); return por(); }
      if (!deslizar || (!vale && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)))) return undefined;
      vale = true; x = dx; return por();
    }, (ev) => {
      dedos.delete(ev.pointerId);
      if (dedos.size) return marcar();
      if (!vale || z > 1) return undefined;
      const d = x, rapido = Math.abs(d) > 24 && performance.now() - gesto.t < 260;
      x = 0;
      if (ev.type !== 'pointercancel' && (rapido || Math.abs(d) > Math.min(140, caixa.clientWidth / 4)) && deslizar(d < 0 ? 1 : -1, d) !== false) return undefined;
      return por(true);
    });
  });
  return { ir: (n) => ir(n, null, null, true), zerar: () => { z = 1; x = y = 0; por(); }, get zoom() { return z; } };
}

// ================================================================= painel
let aberto = null;
export const quickLookAberto = () => !!aberto;
export const fecharQuickLook = () => aberto?.fechar();
/** Troca o que o painel mostra quando a seleção muda; não faz nada com ele fechado. */
export function atualizarQuickLook(caminhos, opcoes) { if (aberto && caminhos.length && !caminhos.includes(aberto.atual())) aberto.trocar(caminhos, 0, opcoes); }

const naMesa = (p) => [...document.querySelectorAll('.desk-icon[data-path]')].find((x) => x.dataset.path === p);
/** Na Mesa, as setas mudam o ícone selecionado e o painel acompanha, como no macOS. */
const seguirMesa = (e) => { sys.mesa?.tecla({ key: e.key, code: e.key }); return [...document.querySelectorAll('.desk-icon.sel[data-path]')].pop()?.dataset.path; };
const X = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="m6.4 6.4 7.2 7.2M13.6 6.4l-7.2 7.2"/></svg>';
const CHEIA = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M11.4 5H15v3.6M15 5l-4 4M8.6 15H5v-3.6M5 15l4-4"/></svg>';

/**
 * Abre a Visualização Rápida. `origem(caminho)` devolve o elemento de onde o painel nasce; `seguir(evento)` devolve o próximo
 * caminho quando só há um item e a pessoa usa as setas. Na Mesa, os dois já vêm prontos.
 */
export function quickLook(caminhos, indice = 0, { origem, seguir } = {}) {
  const pedidos = [caminhos].flat().filter(Boolean);
  if (!pedidos.length) return;
  if (aberto) { if (aberto.lista().join('\n') === pedidos.join('\n')) aberto.fechar(); else aberto.trocar(pedidos, indice, { origem, seguir }); return; }

  let lista = pedidos, i = clamp(indice, 0, pedidos.length - 1), no = null, atual = null, pedido = 0, pronto = false, grade = false, cheia = false, centro = null, medida = null;
  const antes = document.activeElement;
  const bt = (cls, html, label, fn) => { const b = h(`button.ql-b${cls}`, { html, title: label, 'aria-label': label }); b.onclick = fn; return b; };
  const titulo = h('b'), conta = h('small'), palco = h('div.ql-palco'), ant = bt('', glyph('back'), 'Anterior', () => andar(-1)), prox = bt('', glyph('forward'), 'Próximo', () => andar(1));
  const indiceB = bt('', glyph('grid'), 'Folha de Índice', () => verGrade(!grade)), env = bt('', glyph('share'), 'Compartilhar', () => menuEnviar()), abrirB = h('button.ql-abrir', { onclick: () => abrir() });
  const cheiaB = bt('.ql-redondo', CHEIA, 'Tela Cheia', () => porCheia(!cheia));
  const topo = h('header.ql-topo', bt('.ql-redondo', X, 'Fechar', () => fechar()), cheiaB, h('div.ql-titulo', titulo, conta), ant, prox, indiceB, env, abrirB);
  const canto = h('div.ql-canto'), el = h('div.ql', { role: 'dialog', tabindex: -1, 'aria-label': 'Visualização Rápida' }, topo, palco, canto);
  const ladoDe = (p) => origem?.(p) || naMesa(p)?.querySelector('.di-img') || null;

  const area = () => { const a = wm.area(); return compact() ? { x: 8, y: a.y + 6, w: innerWidth - 16, h: a.h - 12 } : { x: 24, y: a.y + 16, w: innerWidth - 48, h: innerHeight - a.y - 32 }; };
  /** Ajusta o painel ao conteúdo, mantendo o centro. */
  const encaixar = (r = atual) => {
    if (cheia) return;
    const a = area(), T = topo.offsetHeight || 44, max = { w: a.w * (compact() ? 1 : 0.86), h: a.h * 0.94 - T };
    let w = medida?.w || r.w, hh = medida?.h || r.h;
    if (r.img || r.nat) { const k = Math.min(1, max.w / w, max.h / hh); w *= k; hh *= k; }
    w = clamp(w, Math.min(a.w, 400), max.w); hh = clamp(hh, Math.min(220, max.h), max.h);
    centro ||= { x: a.x + a.w / 2, y: a.y + a.h / 2 - (compact() ? 0 : 10) };
    Object.assign(el.style, { width: `${w}px`, height: `${hh + T}px`, left: `${clamp(centro.x - w / 2, a.x, Math.max(a.x, a.x + a.w - w))}px`, top: `${clamp(centro.y - (hh + T) / 2, a.y, Math.max(a.y, a.y + a.h - hh - T))}px` });
  };
  const daOrigem = (p) => {
    const o = ladoDe(p)?.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (!o?.width || o.bottom < 0 || o.top > innerHeight) return { transform: 'scale(.86)', opacity: 0 };
    return { transform: `translate(${o.left + o.width / 2 - r.left - r.width / 2}px, ${o.top + o.height / 2 - r.top - r.height / 2}px) scale(${o.width / r.width}, ${o.height / r.height})`, opacity: 0.2 };
  };
  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mostrar = async (sentido = 0) => {
    const meu = ++pedido, n = await vfs.get(lista[i]);
    if (!n) { lista = lista.filter((_, k) => k !== i); i = Math.max(0, i - 1); if (lista.length) return mostrar(); return fechar(); }
    const r = await previa(n);
    if (meu !== pedido || (pronto && !aberto)) return r.limpar?.();
    atual?.limpar?.();
    no = n; atual = r; grade = false; medida = null;
    titulo.textContent = displayName(n.path);
    const varios = lista.length > 1, anda = varios || !!seguir || (parent(n.path) === DIRS.desktop && !wm.focused);
    conta.textContent = varios ? `${i + 1} de ${lista.length}` : '';
    ant.hidden = prox.hidden = !anda; indiceB.hidden = !varios; env.hidden = !n.blob; indiceB.classList.remove('on');
    const [id] = appsPara(n);
    abrirB.textContent = n.type === 'dir' || (compact() && id) ? 'Abrir' : id ? `Abrir com ${apps.get(id).name}` : 'Baixar';
    el.dataset.tipo = r.img ? 'imagem' : kindOf(n);
    palco.replaceChildren(r.el);
    if (r.img) zoomavel(r.el, r.img, { deslizar: anda ? (d) => andar(d) : null });
    if (!pronto) {
      document.getElementById('overlays').append(el);
      encaixar(); pronto = true;
      el.animate([daOrigem(n.path), { transform: 'none', opacity: 1 }], { duration: calmo ? 1 : 270, easing: 'cubic-bezier(.2,.8,.2,1)' });
      requestAnimationFrame(() => el.classList.add('anima'));
    } else { encaixar(); if (sentido && !calmo) r.el.animate([{ opacity: 0, transform: `translateX(${sentido * 40}px)` }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
    el.focus({ preventScroll: true });
    r.tocar?.();
    return undefined;
  };
  const andar = (d, e) => {
    if (lista.length > 1) { i = (i + d + lista.length) % lista.length; mostrar(d); return true; }
    const f = seguir || (parent(lista[0]) === DIRS.desktop && !wm.focused ? seguirMesa : null), p = f?.(e || { key: d > 0 ? 'ArrowDown' : 'ArrowUp' });
    if (!p || p === lista[0]) return false;
    lista = [p]; i = 0; mostrar(d);
    return true;
  };
  const verGrade = async (on) => {
    if (!on) return mostrar();
    grade = true; indiceB.classList.add('on'); atual?.limpar?.();
    const nos = (await Promise.all(lista.map((p) => vfs.get(p)))).filter(Boolean);
    palco.replaceChildren(h('div.ql-grade', nos.map((n) => { const b = h('button', arte(n), h('span', baseName(n.path))); b.onclick = () => { i = lista.indexOf(n.path); mostrar(); }; return b; })));
    return undefined;
  };
  const porCheia = (on) => { cheia = on; el.classList.toggle('cheia', on); cheiaB.title = on ? 'Sair da Tela Cheia' : 'Tela Cheia'; if (!on) encaixar(); };
  const abrir = () => { const n = no; fechar(true); if (n.type === 'dir') launch('arquivos', { path: n.path }); else openPath(n.path); };
  const menuEnviar = () => {
    const r = env.getBoundingClientRect(), n = no;
    sys.showMenu([
      podeCompartilhar([n]) ? { label: 'Compartilhar…', action: () => compartilhar([n]) } : null,
      { label: 'Salvar uma Cópia…', action: () => salvarVarios([n], { win: null }) },
      { sep: true },
      { label: 'Mostrar em Arquivos', action: () => { fechar(); launch('arquivos', { path: parent(n.path), selecionar: n.path }); } },
      appsPara(n).length > 1 ? { label: 'Abrir com', submenu: appsPara(n).map((id) => ({ label: apps.get(id).name, icon: appIcon(apps.get(id).icon || id), action: () => { fechar(true); launch(id, { path: n.path }); } })) } : null,
    ], r.right, r.bottom + 4, { align: 'right' });
  };
  const fechar = (direto) => {
    if (!aberto) return;
    aberto = null; pedido++;
    atual?.limpar?.(); solta(); removeEventListener('blur', foraDoQuadro); removeEventListener('resize', aoMedir);
    if (el.isConnected) {
      el.classList.remove('anima', 'cheia'); el.classList.add('saindo'); el.style.pointerEvents = 'none';
      el.animate([{ transform: 'none', opacity: 1 }, direto ? { transform: 'scale(1.04)', opacity: 0 } : daOrigem(lista[i])], { duration: calmo ? 1 : 210, easing: 'cubic-bezier(.4,0,.7,.4)', fill: 'forwards' }).onfinish = () => el.remove();
    }
    if (antes?.isConnected) antes.focus?.({ preventScroll: true });
  };
  topo.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || cheia || e.target.closest('button')) return;
    const sx = e.clientX - el.offsetLeft, sy = e.clientY - el.offsetTop, y0 = wm.area().y;
    el.classList.remove('anima');
    wm.track(e, (ev) => { const l = ev.clientX - sx, t = Math.max(y0, ev.clientY - sy); Object.assign(el.style, { left: `${l}px`, top: `${t}px` }); centro = { x: l + el.offsetWidth / 2, y: t + el.offsetHeight / 2 }; }, () => el.classList.add('anima'));
  });
  onDoubleTap(topo, (e) => { if (!e.target.closest('button')) porCheia(!cheia); });
  canto.addEventListener('pointerdown', (e) => {
    const sx = e.clientX, sy = e.clientY, w = el.offsetWidth, hh = el.offsetHeight;
    el.classList.remove('anima');
    wm.track(e, (ev) => { const lw = Math.max(320, w + ev.clientX - sx), lh = Math.max(240, hh + ev.clientY - sy); Object.assign(el.style, { width: `${lw}px`, height: `${lh}px` }); centro = { x: el.offsetLeft + lw / 2, y: el.offsetTop + lh / 2 }; medida = { w: lw, h: lh - topo.offsetHeight }; }, () => el.classList.add('anima'));
  });
  // Um clique dentro de um PDF leva o teclado para o quadro: o painel o pega de volta, para espaço e setas continuarem valendo.
  const foraDoQuadro = () => setTimeout(() => { if (aberto && palco.contains(document.activeElement) && document.activeElement.tagName === 'IFRAME') el.focus({ preventScroll: true }); }, 0);
  const aoMedir = () => { if (atual) { centro = null; encaixar(); } };
  addEventListener('blur', foraDoQuadro);
  addEventListener('resize', aoMedir);
  const solta = vfs.on('change', async () => { if (no && aberto && !await vfs.get(no.path) && aberto) mostrar(); });
  aberto = { fechar, andar, abrir, lista: () => lista, atual: () => lista[i], cheia: () => cheia, porCheia, trocar: (l, k = 0, op = {}) => { lista = l; i = clamp(k, 0, l.length - 1); origem = op.origem || origem; seguir = op.seguir || seguir; mostrar(); } };
  mostrar();
}

// Registrado ao carregar, antes do teclado do sistema: com o painel aberto, espaço, Esc e setas são dele.
addEventListener('keydown', (e) => {
  if (!aberto || document.querySelector('.dg-fundo, .menu, .spotlight') || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
  const k = e.key, so = !e.metaKey && !e.ctrlKey && !e.altKey;
  let usou = true;
  if (so && k === 'Escape') aberto.cheia() ? aberto.porCheia(false) : aberto.fechar();
  else if (so && k === ' ') aberto.fechar();
  else if (so && /^Arrow/.test(k)) aberto.andar(k === 'ArrowRight' || k === 'ArrowDown' ? 1 : -1, e);
  else if ((e.altKey || e.metaKey) && !e.ctrlKey && (k === 'ArrowDown' || e.code === 'KeyO')) aberto.abrir();
  else usou = false;
  if (usou) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
