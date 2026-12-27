// Ícones do Cais: desenhos próprios em SVG (nenhum arquivo da Apple).
let gid = 0;
const tile = (bg1, bg2, inner, { stroke = 'rgba(0,0,0,.12)' } = {}) => {
  const id = `g${++gid}`;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs><rect x="6" y="6" width="88" height="88" rx="20.5" fill="url(#${id})"/><rect x="6.4" y="6.4" width="87.2" height="87.2" rx="20.2" fill="none" stroke="${stroke}" stroke-width=".8"/>${inner}</svg>`;
};

const APP = {
  launchpad: () => tile('#3a3a3c', '#1c1c1e', [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => {
    const cols = ['#ff6b6b', '#ffd166', '#06d6a0', '#4cc9f0', '#a78bfa', '#f472b6', '#fb923c', '#34d399', '#60a5fa'];
    return `<rect x="${23 + c * 19}" y="${23 + r * 19}" width="14" height="14" rx="4" fill="${cols[r * 3 + c]}"/>`;
  })).join('')),
  busca: () => tile('#6b7280', '#374151', '<circle cx="45" cy="45" r="17" fill="none" stroke="#fff" stroke-width="7"/><path d="M58 58l14 14" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M38 38a10 10 0 0 1 10-4" stroke="#fff" stroke-opacity=".5" stroke-width="3" fill="none" stroke-linecap="round"/>'),
  navegador: () => tile('#5ac8fa', '#1e6bff', '<circle cx="50" cy="50" r="27" fill="none" stroke="#fff" stroke-width="4"/><ellipse cx="50" cy="50" rx="12" ry="27" fill="none" stroke="#fff" stroke-width="3.5"/><path d="M23 50h54M27 37h46M27 63h46" stroke="#fff" stroke-width="3.5"/>'),
  arquivos: () => tile('#7dd3fc', '#2563eb', '<path d="M22 34a6 6 0 0 1 6-6h15l6 6h23a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill="#e0f2fe"/><path d="M22 42h56v26a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill="#fff"/><rect x="34" y="52" width="32" height="4" rx="2" fill="#93c5fd"/>'),
  notas: () => tile('#fffdf5', '#f2efe4', '<path d="M6 26.5A20.5 20.5 0 0 1 26.5 6h47A20.5 20.5 0 0 1 94 26.5V31H6z" fill="#ffd60a"/><path d="M6 31h88" stroke="#e0b800" stroke-width="1"/><path d="M26 46h48M26 58h48M26 70h34" stroke="#c9c3b3" stroke-width="2.5" stroke-linecap="round"/>'),
  calendario: () => {
    const d = new Date();
    const wd = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '').toUpperCase();
    return tile('#ffffff', '#f2f2f2', `<text x="50" y="33" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-weight="600" font-size="13" fill="#ff3b30">${wd}</text><text x="50" y="76" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-weight="300" font-size="44" fill="#1c1c1e">${d.getDate()}</text>`);
  },
  lembretes: () => tile('#ffffff', '#f2f2f2', ['#007aff', '#ff3b30', '#ff9500'].map((c, i) => `<circle cx="30" cy="${32 + i * 18}" r="5.5" fill="none" stroke="${c}" stroke-width="3"/><path d="M42 ${32 + i * 18}h32" stroke="#c7c7cc" stroke-width="3" stroke-linecap="round"/>`).join('')),
  editor: () => tile('#f8fafc', '#e2e8f0', '<rect x="28" y="20" width="44" height="58" rx="4" fill="#fff" stroke="#cbd5e1" stroke-width="2"/><path d="M35 34h30M35 43h30M35 52h22" stroke="#94a3b8" stroke-width="3" stroke-linecap="round"/><path d="M58 74l18-18 6 6-18 18h-6z" fill="#f59e0b"/><path d="M76 56l3-3 6 6-3 3z" fill="#ef4444"/>'),
  documentos: () => tile('#5ab0ff', '#1d6fe0', '<path d="M30 18h28l14 14v48a4 4 0 0 1-4 4H30a4 4 0 0 1-4-4V22a4 4 0 0 1 4-4z" fill="#fff"/><path d="M58 18v14h14" fill="#cfe3ff"/><path d="M34 44h30M34 52h30M34 60h30M34 68h20" stroke="#5a9cf0" stroke-width="3.2" stroke-linecap="round"/><path d="M34 36h14" stroke="#1d6fe0" stroke-width="4" stroke-linecap="round"/>'),
  planilhas: () => tile('#4ade80', '#15803d', '<rect x="22" y="22" width="56" height="56" rx="7" fill="#fff"/><path d="M22 38h56M22 52h56M22 65h56M40 22v56M59 22v56" stroke="#86efac" stroke-width="2.2"/><rect x="22" y="22" width="56" height="16" rx="7" fill="#bbf7d0"/><path d="M45 72V60M53 72V55M61 72V64" stroke="#16a34a" stroke-width="5" stroke-linecap="round"/>'),
  apresentacoes: () => tile('#fdba74', '#ea580c', '<rect x="18" y="24" width="64" height="42" rx="5" fill="#fff"/><path d="M50 66v12M40 80h20" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/><path d="M30 56l12-12 9 8 13-15" stroke="#f97316" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="37" r="3.5" fill="#f97316"/>'),
  visualizador: () => tile('#c4b5fd', '#7c3aed', '<rect x="22" y="26" width="56" height="44" rx="6" fill="#fff"/><circle cx="38" cy="40" r="6" fill="#fbbf24"/><path d="M26 66l16-16 10 10 8-6 14 12z" fill="#8b5cf6"/>'),
  pdf: () => tile('#fca5a5', '#dc2626', '<path d="M30 20h28l14 14v44a4 4 0 0 1-4 4H30a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4z" fill="#fff"/><path d="M58 20v14h14" fill="#fecaca"/><text x="49" y="68" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-weight="800" font-size="15" fill="#dc2626">PDF</text>'),
  video: () => tile('#fda4af', '#e11d48', '<rect x="22" y="30" width="56" height="40" rx="9" fill="#fff"/><path d="M45 41v18l15-9z" fill="#e11d48"/>'),
  gravador: () => tile('#3a3a3c', '#111', [8, 16, 26, 36, 22, 30, 14, 24, 10].map((hgt, i) => `<rect x="${24 + i * 6}" y="${50 - hgt / 2}" width="3.5" height="${hgt}" rx="1.75" fill="${i === 4 ? '#ff453a' : '#ff6961'}"/>`).join('')),
  calculadora: () => tile('#4b4b4d', '#2c2c2e', [0, 1, 2, 3].flatMap((r) => [0, 1, 2].map((c) => `<circle cx="${30 + c * 20}" cy="${28 + r * 15}" r="6" fill="${c === 2 ? '#ff9f0a' : r === 0 ? '#a5a5a5' : '#7a7a7c'}"/>`)).join('')),
  camera: () => tile('#9ca3af', '#4b5563', '<rect x="20" y="34" width="60" height="40" rx="8" fill="#e5e7eb"/><path d="M38 34l5-8h14l5 8z" fill="#e5e7eb"/><circle cx="50" cy="54" r="13" fill="#1f2937"/><circle cx="50" cy="54" r="8" fill="#374151"/><circle cx="46" cy="50" r="2.5" fill="#9ca3af"/>'),
  compartilhar: () => tile('#8b7cff', '#4338ca', '<rect x="36" y="24" width="40" height="28" rx="4" fill="#fff" fill-opacity=".55"/><rect x="24" y="38" width="42" height="30" rx="4" fill="#fff"/><rect x="30" y="44" width="16" height="12" rx="2" fill="#6366f1"/>'),
  terminal: () => tile('#3f3f46', '#18181b', '<path d="M28 38l12 10-12 10" stroke="#4ade80" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M46 62h22" stroke="#e4e4e7" stroke-width="5" stroke-linecap="round"/>'),
  ajustes: () => tile('#d1d5db', '#6b7280', `<g transform="translate(50 50)">${Array.from({ length: 12 }, (_, i) => `<rect x="-4" y="-31" width="8" height="12" rx="2" fill="#4b5563" transform="rotate(${i * 30})"/>`).join('')}<circle r="22" fill="#4b5563"/><circle r="15" fill="#d1d5db"/><circle r="7" fill="#6b7280"/></g>`),
  monitor: () => tile('#5eead4', '#0f766e', '<rect x="20" y="26" width="60" height="40" rx="5" fill="#fff"/><path d="M26 54l10-10 8 6 10-14 8 8 10-6" stroke="#0d9488" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><rect x="42" y="68" width="16" height="6" rx="2" fill="#fff"/>'),
  ajuda: () => tile('#86efac', '#16a34a', '<path d="M24 30a8 8 0 0 1 8-8h36a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H46l-12 10v-10h-2a8 8 0 0 1-8-8z" fill="#fff"/><text x="50" y="53" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-weight="800" font-size="28" fill="#16a34a">?</text>'),
  lixeira: (full) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="tr${++gid}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d4d4d8"/><stop offset=".5" stop-color="#f4f4f5"/><stop offset="1" stop-color="#a1a1aa"/></linearGradient></defs><path d="M24 26h52l-5 62a5 5 0 0 1-5 4H34a5 5 0 0 1-5-4z" fill="url(#tr${gid})" stroke="#a1a1aa" stroke-width="1"/>${full ? '<path d="M28 26c4-10 14-12 22-8 8-6 18-2 22 8z" fill="#f8fafc" stroke="#cbd5e1"/>' : ''}<ellipse cx="50" cy="26" rx="27" ry="5" fill="#e4e4e7" stroke="#a1a1aa"/>${[36, 44, 50, 56, 64].map((x) => `<path d="M${x} 34l${(x - 50) * .12} 50" stroke="#a1a1aa" stroke-width="1.5"/>`).join('')}</svg>`,
  web: (letter, c1, c2) => tile(c1, c2, `<text x="50" y="63" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-weight="700" font-size="${letter.length > 1 ? 28 : 40}" fill="#fff">${letter}</text>`),
  folder: () => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M8 26a7 7 0 0 1 7-7h22l8 8h40a7 7 0 0 1 7 7v4H8z" fill="#5ba7f0"/><path d="M8 34h84v44a7 7 0 0 1-7 7H15a7 7 0 0 1-7-7z" fill="#7cc0fb"/><path d="M8 36h84" stroke="#a5d4ff" stroke-width="2"/></svg>`,
  doc: (label = '', color = '#64748b') => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg"><path d="M22 6h40l18 18v66a4 4 0 0 1-4 4H22a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4z" fill="#fff" stroke="#d4d4d8" stroke-width="1.5"/><path d="M62 6v18h18" fill="#f4f4f5" stroke="#d4d4d8" stroke-width="1.5"/>${label ? `<text x="49" y="74" text-anchor="middle" font-family="-apple-system,Helvetica,Arial" font-weight="700" font-size="14" fill="${color}">${label}</text>` : '<path d="M30 40h40M30 50h40M30 60h28" stroke="#cbd5e1" stroke-width="3" stroke-linecap="round"/>'}</svg>`,
};

export function appIcon(id, ...args) { return (APP[id] || APP.doc)(...args); }
/** Registra o ícone de um app que não está neste arquivo (ex.: apps do PMOS). fn() devolve o SVG. */
export function registerIcon(id, fn) { APP[id] = fn; }
export { tile };
/** Tipos de arquivo de outros apps: extensão → { rotulo, cor } (aparece no ícone do arquivo). */
const FILE_TYPES = {};
export function registerFileType(ext, rotulo, cor) { FILE_TYPES[ext.replace(/^\./, '').toLowerCase()] = { rotulo, cor }; }

/** Ícone pequeno de um arquivo, pelo tipo. */
export function fileIcon(node, kind) {
  if (node.type === 'dir') return APP.folder();
  if (kind === 'image' && node._thumb) return `<img src="${node._thumb}" style="width:100%;height:100%;object-fit:contain;border-radius:4px">`;
  const e = (node.path.split('.').pop() || '').toUpperCase().slice(0, 4);
  const ex = e.toLowerCase();
  const ft = FILE_TYPES[(node.path.split('.').pop() || '').toLowerCase()];
  if (ft) return APP.doc(ft.rotulo, ft.cor);
  if (['cdoc', 'docx', 'doc', 'odt', 'rtf'].includes(ex)) return APP.doc(ex === 'cdoc' ? 'DOC' : e, '#1d6fe0');
  if (['cplan', 'xlsx', 'xls', 'ods', 'csv'].includes(ex)) return APP.doc(ex === 'cplan' ? 'PLAN' : e, '#16a34a');
  if (['capr', 'pptx', 'ppt', 'odp', 'key'].includes(ex)) return APP.doc(ex === 'capr' ? 'APR' : e, '#ea580c');
  const color = { pdf: '#dc2626', video: '#e11d48', audio: '#f97316', image: '#7c3aed', text: '#64748b' }[kind] || '#64748b';
  return APP.doc(kind === 'text' && e === 'TXT' ? '' : e, color);
}

// Glifos pequenos de linha (barra lateral, barra de ferramentas, barra de menus).
const G = {
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  desktop: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>',
  doc: '<path d="M7 3.5h7l4 4v13H7z"/><path d="M14 3.5v4h4"/>',
  download: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v8M8.5 12.5 12 16l3.5-3.5"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-5 4 4 3-2.5 4 3.5"/>',
  film: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M7 5v14M17 5v14M3.5 9.5H7M3.5 14.5H7M17 9.5h3.5M17 14.5h3.5"/>',
  mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  trash: '<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l1 13h9l1-13"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .5-8 5.5 5.5 0 0 0-10.6-1.2A4.5 4.5 0 0 0 7 18.5z"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  forward: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  up: '<path d="M5.5 14.5 12 8l6.5 6.5"/>',
  reload: '<path d="M18.5 12a6.5 6.5 0 1 1-2-4.7"/><path d="M17.5 3.5v4.5H13"/>',
  home: '<path d="M4.5 11 12 4.5l7.5 6.5M6.5 9.5v10h11v-10"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  list: '<path d="M8.5 6.5h11M8.5 12h11M8.5 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  folderPlus: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M12 10.5v6M9 13.5h6"/>',
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M7.5 10.5h-2v10h13v-10h-2"/>',
  upload: '<path d="M12 15.5v-11M8 8.5l4-4 4 4"/><path d="M4.5 14.5v5h15v-5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  star: '<path d="m12 4 2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z"/>',
  close: '<path d="M7 7l10 10M17 7 7 17"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.8v.2"/>',
  wifi: '<path d="M3.5 9.5a12 12 0 0 1 17 0M6.5 12.8a7.5 7.5 0 0 1 11 0M9.5 16a3.2 3.2 0 0 1 5 0"/><circle cx="12" cy="19" r=".8" fill="currentColor"/>',
  control: '<rect x="3.5" y="5" width="17" height="5.5" rx="2.75"/><circle cx="8" cy="7.75" r="1.6" fill="currentColor"/><rect x="3.5" y="13.5" width="17" height="5.5" rx="2.75"/><circle cx="16" cy="16.25" r="1.6" fill="currentColor"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  expand: '<path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  screen: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h1M9.5 10h1M13 10h1M16.5 10h1M7 14h10"/>',
  mouse: '<rect x="6.5" y="3.5" width="11" height="17" rx="5.5"/><path d="M12 7v3"/>',
  record: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4" fill="currentColor"/>',
  bookmark: '<path d="M7 3.5h10v17l-5-4-5 4z"/>',
  key: '<circle cx="8" cy="14" r="4"/><path d="m11 11 8.5-8.5M16 6l2.5 2.5M14 8l2 2"/>',
  pencil: '<path d="M4.5 19.5 5.5 15 16 4.5l3.5 3.5L9 18.5z"/>',
  play: '<path d="M8 5.5v13l10-6.5z" fill="currentColor"/>',
  pause: '<rect x="7" y="5.5" width="3.5" height="13" rx="1" fill="currentColor"/><rect x="13.5" y="5.5" width="3.5" height="13" rx="1" fill="currentColor"/>',
  battery: '<rect x="2.5" y="7.5" width="17" height="9" rx="2.5"/><path d="M21 10.5v3"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  sidebar: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M9.5 5v14"/>',
  overview: '<rect x="3.5" y="5.5" width="7.5" height="5.5" rx="1"/><rect x="13" y="5.5" width="7.5" height="5.5" rx="1"/><rect x="3.5" y="13" width="7.5" height="5.5" rx="1"/><rect x="13" y="13" width="7.5" height="5.5" rx="1"/>',
  flex: '<path d="M4 12h16M7 9l-3 3 3 3M17 9l3 3-3 3"/>',
  pointer: '<path d="M6 3.5v15l4-4 3 6.5 2.5-1.2-3-6.3H18z"/>',
};
export function glyph(name, extra = '') {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" ${extra}>${G[name] || ''}</svg>`;
}

/** Glifos dos três botões da janela, como no macOS. */
export const TL = {
  close: '<svg viewBox="0 0 12 12"><path d="M3.6 3.6l4.8 4.8M8.4 3.6 3.6 8.4" stroke="#4d0000" stroke-width="1.15" stroke-linecap="round"/></svg>',
  min: '<svg viewBox="0 0 12 12"><path d="M2.9 6h6.2" stroke="#995700" stroke-width="1.3" stroke-linecap="round"/></svg>',
  zoom: '<svg viewBox="0 0 12 12"><g class="g-full" fill="#0b5e0b"><path d="M3.55 3.55h3.4l-3.4 3.4z"/><path d="M8.45 8.45h-3.4l3.4-3.4z"/></g><g class="g-plus"><path d="M6 3.1v5.8M3.1 6h5.8" stroke="#006500" stroke-width="1.3" stroke-linecap="round"/></g></svg>',
};

/** Marca do Cais na barra de menus (não é o logo da Apple). */
export const LOGO = '<svg viewBox="0 0 16 16" fill="currentColor"><rect x="1.5" y="2" width="13" height="9" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="3" y="12.5" width="10" height="2" rx="1"/></svg>';
