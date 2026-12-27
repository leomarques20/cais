// Peças comuns de Documentos, Planilhas e Apresentações.
import { h } from '../../util.js';
import { painelSalvar, painelSubstituir, salvarArquivo } from '../../aparelho.js';
import { vfs, DIRS, name as baseName, ext as extOf } from '../../vfs.js';
import { showMenu, notify } from '../../system.js';

// ------------------------------------------------------------------ bibliotecas sob demanda
const LIBS = {
  xlsx: ['vendor/office/xlsx.full.min.js'],
  zip: ['vendor/office/jszip.min.js'],
};
const loaded = new Map();
function script(src) {
  if (!loaded.has(src)) {
    loaded.set(src, new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = () => { loaded.delete(src); fail(new Error(`não carregou ${src}`)); };
      document.head.append(s);
    }));
  }
  return loaded.get(src);
}
/** Carrega uma biblioteca de formatos (só na primeira vez que alguém importa ou exporta). */
export async function lib(nome) {
  for (const src of LIBS[nome]) await script(src);
  return { xlsx: () => window.XLSX, mammoth: () => window.mammoth, pptx: () => window.PptxGenJS, docx: () => ({ ...window.docx, html: window.docxHtml }), zip: () => window.JSZip, exceljs: () => window.ExcelJS }[nome]();
}

// ------------------------------------------------------------------ botões e controles
export const ico = (path, vb = '0 0 20 20') => `<svg viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
export const I = {
  bold: '<text x="5" y="15" font-size="14" font-weight="800" fill="currentColor" stroke="none" font-family="-apple-system,Helvetica">B</text>',
  italic: '<text x="7" y="15" font-size="14" font-style="italic" font-weight="600" fill="currentColor" stroke="none" font-family="Georgia,serif">I</text>',
  underline: '<text x="5.5" y="13" font-size="13" font-weight="600" fill="currentColor" stroke="none" font-family="-apple-system,Helvetica">U</text><path d="M5 17h10"/>',
  strike: '<text x="5.5" y="15" font-size="13" font-weight="600" fill="currentColor" stroke="none" font-family="-apple-system,Helvetica">S</text><path d="M3.5 10.5h13"/>',
  left: '<path d="M3 5h14M3 9h9M3 13h14M3 17h9"/>', center: '<path d="M3 5h14M5.5 9h9M3 13h14M5.5 17h9"/>',
  right: '<path d="M3 5h14M8 9h9M3 13h14M8 17h9"/>', justify: '<path d="M3 5h14M3 9h14M3 13h14M3 17h14"/>',
  bullets: '<circle cx="4" cy="6" r="1.2" fill="currentColor"/><circle cx="4" cy="14" r="1.2" fill="currentColor"/><path d="M8 6h9M8 14h9"/>',
  numbers: '<text x="1.5" y="8.5" font-size="6.5" fill="currentColor" stroke="none" font-family="-apple-system">1</text><text x="1.5" y="16.5" font-size="6.5" fill="currentColor" stroke="none" font-family="-apple-system">2</text><path d="M8 6h9M8 14h9"/>',
  outdent: '<path d="M9 5h8M9 10h8M9 15h8M6 7.5 3 10l3 2.5"/>', indent: '<path d="M9 5h8M9 10h8M9 15h8M3 7.5 6 10l-3 2.5"/>',
  table: '<rect x="3" y="4" width="14" height="12" rx="1.5"/><path d="M3 8h14M3 12h14M8 4v12M12.5 4v12"/>',
  image: '<rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="7.5" cy="8" r="1.4"/><path d="m3.5 14 4-4 3 3 2-2 4 3.5"/>',
  shape: '<rect x="2.5" y="7" width="8" height="8" rx="1.2"/><circle cx="13" cy="7.5" r="4.5"/>',
  text: '<path d="M4 5V3.5h12V5M10 3.5v13M7.5 16.5h5"/>', link: '<path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-1 1M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1-1"/>',
  format: '<path d="M11.5 3.5 16.5 8.5 9 16H4v-5z"/><path d="m9.5 5.5 5 5"/>', share: '<path d="M10 2.5v10M6.5 6 10 2.5 13.5 6M5 9H4v8.5h12V9h-1"/>',
  play: '<path d="M6 3.8v12.4L16 10z" fill="currentColor"/>', plus: '<path d="M10 4v12M4 10h12"/>',
  chart: '<path d="M4 16V9M8.5 16V4.5M13 16v-5M17 16H3"/>', comment: '<path d="M4 4h12v9H9l-4 3v-3H4z"/>',
  search: '<circle cx="8.5" cy="8.5" r="5"/><path d="m12.5 12.5 4 4"/>', color: '<path d="M10 3 4.5 12a5.5 5.5 0 1 0 11 0z"/>',
  highlight: '<path d="m6 13 7-7 2 2-7 7H6z"/><path d="M3 17.5h14" stroke-width="2.4" stroke="#ffd60a"/>', fill: '<path d="M4 9.5 9.5 4l6 6-5.5 5.5z"/><path d="M16.5 13s1.5 1.8 1.5 2.8a1.5 1.5 0 0 1-3 0c0-1 1.5-2.8 1.5-2.8z" fill="currentColor"/>',
  sortAsc: '<path d="M6 4v12M3 13l3 3 3-3"/><text x="11" y="9" font-size="7" fill="currentColor" stroke="none" font-family="-apple-system" font-weight="700">A</text><text x="11" y="17" font-size="7" fill="currentColor" stroke="none" font-family="-apple-system" font-weight="700">Z</text>',
  fx: '<text x="2.5" y="14.5" font-size="12" font-style="italic" fill="currentColor" stroke="none" font-family="Georgia,serif">fx</text>',
  undo: '<path d="M7 5 3.5 8.5 7 12"/><path d="M4 8.5h8a4.5 4.5 0 0 1 0 9H9"/>', redo: '<path d="M13 5l3.5 3.5L13 12"/><path d="M16 8.5H8a4.5 4.5 0 0 0 0 9h3"/>',
  slide: '<rect x="2.5" y="4" width="15" height="10" rx="1.5"/><path d="M10 14v3M7 17h6"/>', theme: '<circle cx="10" cy="10" r="7"/><path d="M10 3a7 7 0 0 0 0 14z" fill="currentColor"/>',
  notes: '<path d="M5 3.5h10v13H5z"/><path d="M7.5 7h5M7.5 10h5M7.5 13h3"/>', pagebreak: '<path d="M4 3v5h12V3M4 17v-5h12v5"/><path d="M2 10h2M7 10h2M11 10h2M16 10h2"/>',
};
export function tbtn(icon, title, onClick, extra = {}) {
  const b = h('button.of-btn', { title, 'aria-label': title, html: ico(I[icon] || icon), ...extra });
  b.addEventListener('pointerdown', (e) => e.preventDefault()); // não tira a seleção do texto
  if (onClick) b.addEventListener('click', onClick);
  return b;
}
/** Botão com rótulo embaixo, como na barra do Pages/Keynote. */
export function bigBtn(icon, label, onClick) {
  const b = h('button.of-big', { title: label }, h('span', { html: ico(I[icon] || icon) }), h('small', label));
  b.addEventListener('pointerdown', (e) => e.preventDefault());
  if (onClick) b.addEventListener('click', onClick);
  return b;
}
/** O botão Salvar, igual em todos os apps de documento. */
export function btnSalvar(onClick) {
  const b = bigBtn('<path d="M4 4h9.5L16 6.5V16H4z"/><path d="M7 4v4h5.5V4M7 16v-4.5h6V16"/>', 'Salvar', () => onClick());
  b.classList.add('of-salvar');
  return b;
}
export function select(options, value, onChange, cls = '') {
  const s = h(`select.of-select${cls}`);
  for (const o of options) {
    const [v, label] = Array.isArray(o) ? o : [o, o];
    s.append(h('option', { value: v }, label));
  }
  s.value = value;
  s.addEventListener('change', () => onChange(s.value));
  return s;
}
export function colorInput(value, onChange, title = 'Cor') {
  const c = h('input.of-color', { type: 'color', value, title });
  c.addEventListener('input', () => onChange(c.value));
  return c;
}
export const sep = () => h('span.of-sep');
export const group = (label, ...kids) => h('div.of-group', label ? h('div.of-glabel', label) : null, ...kids);
export const row = (...kids) => h('div.of-row', ...kids);

export const FONTS = ['-apple-system, Helvetica Neue, Arial, sans-serif|Sistema', 'Helvetica Neue, Helvetica, Arial, sans-serif|Helvetica', 'Georgia, serif|Georgia',
  'Times New Roman, Times, serif|Times', 'Palatino, Palatino Linotype, serif|Palatino', 'Avenir Next, Avenir, sans-serif|Avenir', 'Futura, Trebuchet MS, sans-serif|Futura',
  'Gill Sans, Gill Sans MT, sans-serif|Gill Sans', 'Menlo, Consolas, monospace|Menlo', 'Courier New, Courier, monospace|Courier', 'Verdana, sans-serif|Verdana'].map((f) => f.split('|'));
export const fontLabel = (css) => (FONTS.find(([v]) => v === css) || FONTS.find(([v]) => css && v.split(',')[0].trim() === css.split(',')[0].replace(/["']/g, '').trim()) || [css, (css || '').split(',')[0].replace(/["']/g, '')])[1];

// ------------------------------------------------------------------ galeria de modelos
/** Mostra a galeria de modelos dentro da janela e devolve o escolhido (ou null). */
export function galeria(win, { titulo, modelos, abrir }) {
  return new Promise((ok) => {
    const close = (v) => { box.remove(); ok(v); };
    const cards = modelos.map((m) => {
      const c = h('button.of-tpl', h('div.of-tpl-prev', { html: m.preview }), h('b', m.nome), m.desc ? h('small', m.desc) : null);
      c.onclick = () => close(m);
      c.ondblclick = () => close(m);
      return c;
    });
    const box = h('div.of-gallery',
      h('div.of-gal-head', h('h2', titulo), h('div', { style: { display: 'flex', gap: '8px' } },
        abrir ? h('button.btn', { onclick: () => { close(null); abrir(); } }, 'Abrir arquivo…') : null)),
      h('div.of-gal-grid', cards));
    win.body.append(box);
  });
}

// ------------------------------------------------------------------ arquivos
/** Painel Salvar como. formatos: [[ext, rótulo]], o primeiro é o do Cais. Devolve o caminho onde gravar, ou null. */
export function pedirNome(sugestao, extNativa, { formatos = [[extNativa, '']], formato = extNativa, ...op } = {}) {
  return painelSalvar({ nome: sugestao, formatos, formato, ...op });
}
/**
 * Onde gravar um documento do escritório. file: arquivo atual; origem: arquivo do Office de onde ele veio.
 * Ao salvar por cima de um arquivo do Office pela primeira vez, pergunta se substitui ou faz uma cópia.
 */
export async function destinoSalvar({ como, file, origem, nome, formatos, programa, perdas, win }) {
  if (file && !como) return file;
  const office = formatos[1][0];
  if (origem && !como && extOf(origem).toLowerCase() === office) {
    const r = await painelSubstituir(origem, programa, perdas, win);
    if (r !== 'copia') return r && origem;
  }
  return pedirNome(nome, formatos[0][0], { formatos, formato: origem || extOf(file || '').toLowerCase() === office ? office : formatos[0][0], atual: file, win });
}
export function semExt(p) { return (p ? baseName(p) : 'Sem título').replace(/\.[a-z0-9]+$/i, ''); }
export { extOf, baseName };

/** Exporta pela mesma janela de salvar: nome e lugar (pastas do aparelho ou do Cais). */
export const entregar = (blob, nome) => salvarArquivo(blob, nome);

/** Imprime (ou salva em PDF pelo diálogo do sistema) um HTML pronto, num quadro escondido. */
export function imprimir(html, titulo = 'Documento') {
  const f = h('iframe', { style: { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' } });
  document.body.append(f);
  const d = f.contentDocument;
  d.open(); d.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${titulo.replace(/</g, '')}</title></head><body>${html}</body></html>`); d.close();
  const go = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(() => f.remove(), 60_000); } };
  const imgs = [...d.images].filter((i) => !i.complete);
  if (!imgs.length) setTimeout(go, 150); else Promise.all(imgs.map((i) => new Promise((r) => { i.onload = i.onerror = r; }))).then(() => setTimeout(go, 100));
}

export function menuEm(btn, items) {
  const r = btn.getBoundingClientRect();
  showMenu(items, r.left, r.bottom + 4, { owner: btn });
}

export const lerArquivo = (blob) => blob.arrayBuffer();
export const dataURL = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
export { notify };

/** Limpa HTML que vem de fora (arquivos importados): tira scripts, quadros, formulários e eventos. */
export function limparHTML(html) {
  const d = new DOMParser().parseFromString(html, 'text/html');
  d.querySelectorAll('script, style, iframe, frame, object, embed, link, meta, base, form, input, button, select, textarea, video, audio, svg foreignObject').forEach((e) => e.remove());
  d.body.querySelectorAll('*').forEach((el) => {
    for (const a of [...el.attributes]) {
      const n = a.name.toLowerCase();
      if (n.startsWith('on') || n === 'contenteditable' || n === 'srcdoc') el.removeAttribute(a.name);
      else if (['href', 'src', 'xlink:href', 'action', 'formaction'].includes(n) && /^\s*(javascript|vbscript|data:text\/html)/i.test(a.value)) el.removeAttribute(a.name);
    }
  });
  return d.body.innerHTML;
}
export const escHTML = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
