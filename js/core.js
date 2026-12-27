// Registro de apps e serviços comuns do Cais.
import { wm } from './wm.js';
import { vfs, kindOf, guessMime } from './vfs.js';
import { store } from './store.js';
import { appIcon } from './icons.js';

export const apps = new Map();
export const sys = {};   // preenchido por system.js: notify, menu, launchpad, spotlight, mission, bounce…

export function register(app) { apps.set(app.id, app); }

/** Abre um app. Apps de instância única só ganham foco quando já estão abertos. */
export function launch(id, args = {}) {
  const app = apps.get(id);
  if (!app) return null;
  if (app.action) return app.action(args);
  const open = wm.windowsOf(id);
  if (open.length && (app.single || args.reuse)) {
    const w = open.find((x) => x.space === wm.current) || open[0];
    wm.restore(w);
    app.onReopen?.(w, args);
    return w;
  }
  sys.bounce?.(id);
  try { return app.launch(args); } catch (e) { console.error(e); sys.notify?.(app.name, `Não foi possível abrir: ${e.message}`); }
}

export function quit(id) { wm.windowsOf(id).forEach((w) => wm.close(w)); }

/** Abre um arquivo do Cais no app certo. */
export async function openPath(path) {
  const node = await vfs.get(path);
  if (!node) return;
  const k = kindOf(node);
  const e = path.split('.').pop().toLowerCase();
  // Apps que declaram as extensões que abrem (ex.: apps do PMOS: .kanban, .gantt…)
  const dono = k !== 'dir' && [...apps.values()].find((a) => a.exts?.includes(e));
  if (dono) return launch(dono.id, { path });
  if (k !== 'dir' && ['cdoc', 'docx'].includes(e)) return launch('documentos', { path });
  if (k !== 'dir' && ['cplan', 'xlsx', 'xls', 'ods', 'csv', 'tsv'].includes(e)) return launch('planilhas', { path });
  if (k !== 'dir' && ['capr', 'pptx'].includes(e)) return launch('apresentacoes', { path });
  if (k === 'dir') return launch('arquivos', { path });
  if (k === 'image') return launch('visualizador', { path });
  if (k === 'pdf') return launch('pdf', { path });
  if (k === 'video' || k === 'audio') return launch('video', { path });
  if (k === 'text') return launch('editor', { path });
  return sys.salvarArquivo(node.blob, path.split('/').pop(), { modo: 'copia', titulo: 'O Cais não abre este tipo de arquivo. Salvar uma cópia?', win: null });
}

export function openUrl(url) { return launch('navegador', { url, reuse: true }); }

export function searchUrl(q) {
  const e = store.get('searchEngine');
  const base = { google: 'https://www.google.com/search?igu=1&q=', bing: 'https://www.bing.com/search?q=', duck: 'https://duckduckgo.com/?q=' }[e] || 'https://www.google.com/search?igu=1&q=';
  return base + encodeURIComponent(q);
}

/**
 * Catálogo de apps web, organizado como no XeOS. `embed: true` = o site aceita abrir dentro de uma janela do
 * Cais; os demais recusam (proteção do próprio site) e abrem numa aba nova do navegador.
 */
export const WEB_CATALOG = [
  { cat: 'Escritório e criação', items: [
    ['Google Docs', 'https://docs.google.com', 'Do', '#4285f4', '#1a56c4'], ['Google Sheets', 'https://sheets.google.com', 'Sh', '#34a853', '#1e7e34'],
    ['Google Slides', 'https://slides.google.com', 'Sl', '#fbbc04', '#e09600'], ['Word', 'https://www.office.com/launch/word', 'W', '#2b7cd3', '#185abd'],
    ['Excel', 'https://www.office.com/launch/excel', 'X', '#21a366', '#107c41'], ['PowerPoint', 'https://www.office.com/launch/powerpoint', 'P', '#ed6c47', '#c43e1c'],
    ['Photopea', 'https://www.photopea.com', 'Pp', '#18a497', '#0e6b62', true], ['Excalidraw', 'https://excalidraw.com', 'Ex', '#6965db', '#4b47b8', true],
    ['Canva', 'https://www.canva.com', 'C', '#00c4cc', '#7d2ae8'], ['Figma', 'https://www.figma.com', 'F', '#a259ff', '#1abcfe'],
  ] },
  { cat: 'Streaming', items: [
    ['YouTube', 'https://www.youtube.com', '▶', '#ff3b30', '#c00'], ['Netflix', 'https://www.netflix.com', 'N', '#e50914', '#8c0a0f'],
    ['Prime Video', 'https://www.primevideo.com', 'pv', '#1a98ff', '#0b5dad'], ['Disney+', 'https://www.disneyplus.com', 'D+', '#113ccf', '#0a1f73'],
    ['Max', 'https://www.max.com', 'M', '#002be7', '#001894'], ['Globoplay', 'https://globoplay.globo.com', 'G', '#fb0234', '#a3001f'],
    ['Twitch', 'https://www.twitch.tv', 'Tw', '#9146ff', '#5c16c5'],
  ] },
  { cat: 'Google', items: [
    ['Gmail', 'https://mail.google.com', 'M', '#ea4335', '#b3261e'], ['Drive', 'https://drive.google.com', 'Dr', '#1fa463', '#0f6b3f'],
    ['Agenda', 'https://calendar.google.com', '31', '#4285f4', '#1a56c4'], ['Meet', 'https://meet.google.com', 'Me', '#00ac47', '#00832d'],
    ['Maps', 'https://www.google.com/maps', 'Ma', '#34a853', '#1a73e8'], ['Fotos', 'https://photos.google.com', 'Fo', '#fbbc04', '#ea4335'],
  ] },
  { cat: 'Microsoft 365', items: [
    ['Outlook', 'https://outlook.live.com', 'O', '#0f6cbd', '#0a4a85'], ['Teams', 'https://teams.microsoft.com', 'T', '#6264a7', '#444791'],
    ['OneDrive', 'https://onedrive.live.com', 'Od', '#0f78d4', '#0a5299'], ['OneNote', 'https://www.onenote.com', 'N', '#7719aa', '#4f0f72'],
  ] },
  { cat: 'iCloud', items: [
    ['iCloud Mail', 'https://www.icloud.com/mail', '✉', '#3b9dff', '#1769e0'], ['iCloud Drive', 'https://www.icloud.com/iclouddrive', 'iD', '#3b9dff', '#1769e0'],
    ['Pages', 'https://www.icloud.com/pages', 'Pg', '#ff9f0a', '#e07800'], ['Numbers', 'https://www.icloud.com/numbers', 'Nu', '#34c759', '#248a3d'],
    ['Keynote', 'https://www.icloud.com/keynote', 'K', '#0a84ff', '#0060df'],
  ] },
  { cat: 'Jogos na nuvem', items: [
    ['Xbox Cloud', 'https://www.xbox.com/play', 'X', '#107c10', '#0b5a0b'], ['GeForce NOW', 'https://play.geforcenow.com', 'Gf', '#76b900', '#4e7a00'],
    ['Boosteroid', 'https://cloud.boosteroid.com', 'B', '#6d3cff', '#4317c9'],
  ] },
  { cat: 'Área de trabalho remota', items: [
    ['Chrome Remote Desktop', 'https://remotedesktop.google.com/access', 'RD', '#4285f4', '#1a56c4'], ['Windows App', 'https://windows.cloud.microsoft', '⊞', '#0078d4', '#004e8c'],
  ] },
  { cat: 'Comunicação', items: [
    ['WhatsApp', 'https://web.whatsapp.com', 'W', '#25d366', '#128c7e'], ['Telegram', 'https://web.telegram.org', 'Tg', '#2aabee', '#1985c5'],
    ['Slack', 'https://app.slack.com', 'S', '#4a154b', '#2c0c2d'], ['Discord', 'https://discord.com/app', 'Dc', '#5865f2', '#3c45c4'], ['Zoom', 'https://app.zoom.us', 'Z', '#2d8cff', '#0b5cff'],
  ] },
  { cat: 'IA', items: [
    ['Claude', 'https://claude.ai', '✳', '#d97757', '#b35a3a'], ['ChatGPT', 'https://chatgpt.com', 'G', '#10a37f', '#0b7a5f'],
    ['Gemini', 'https://gemini.google.com', '✦', '#4f8cff', '#8b5cf6'], ['Copilot', 'https://copilot.microsoft.com', 'Co', '#2f7cf6', '#a855f7'], ['Perplexity', 'https://www.perplexity.ai', 'Px', '#20808d', '#13525a'],
  ] },
  { cat: 'Música', items: [
    ['Spotify', 'https://open.spotify.com', 'S', '#1ed760', '#14833b'], ['Apple Music', 'https://music.apple.com', '♪', '#fa2d48', '#c11d33'],
    ['YouTube Music', 'https://music.youtube.com', '♫', '#ff0000', '#a00'], ['Deezer', 'https://www.deezer.com', 'Dz', '#a238ff', '#6a1fb3'],
  ] },
  { cat: 'Redes sociais', items: [
    ['Instagram', 'https://www.instagram.com', 'Ig', '#f58529', '#dd2a7b'], ['X', 'https://x.com', '𝕏', '#222', '#000'], ['Facebook', 'https://www.facebook.com', 'f', '#1877f2', '#0d5cc7'],
    ['LinkedIn', 'https://www.linkedin.com', 'in', '#0a66c2', '#074a8c'], ['Reddit', 'https://www.reddit.com', 'R', '#ff4500', '#c23500'], ['TikTok', 'https://www.tiktok.com', '♪', '#25f4ee', '#fe2c55'],
  ] },
  { cat: 'Produtividade', items: [
    ['Notion', 'https://www.notion.so', 'N', '#3a3a3a', '#111'], ['Trello', 'https://trello.com', 'T', '#0079bf', '#005a8f'],
    ['GitHub', 'https://github.com', 'Gh', '#333', '#111'], ['VS Code', 'https://vscode.dev', '<>', '#23a9f2', '#0065a9'],
    ['Wikipédia', 'https://pt.m.wikipedia.org', 'W', '#888', '#444', true], ['OpenStreetMap', 'https://www.openstreetmap.org/export/embed.html?bbox=-44.1%2C-20.05%2C-43.85%2C-19.8', 'OSM', '#7ebc6f', '#4b8a3c', true],
    ['Desmos', 'https://www.desmos.com/calculator', 'Dm', '#2f72dc', '#1b4f9e', true],
  ] },
];

export const webApps = () => [
  ...(store.get('customWebApps') || []).map((w) => ({ ...w, letter: (w.name || '?')[0].toUpperCase(), c1: '#64748b', c2: '#334155', cat: 'Seus sites' })),
  ...WEB_CATALOG.flatMap((g) => g.items.map(([name, url, letter, c1, c2, embed]) => ({ name, url, letter, c1, c2, embed: !!embed, cat: g.cat }))),
];
export const webIcon = (w) => appIcon('web', w.letter, w.c1, w.c2);

/** Abre um app web: dentro de uma janela quando o site aceita, numa aba nova quando não. */
export function openWebApp(w) {
  if (w.embed) return launch('navegador', { url: w.url, title: w.name });
  const tab = window.open(w.url, '_blank', 'noopener');
  if (!tab) sys.notify?.(w.name, 'O navegador bloqueou a aba nova. Libere pop-ups para o Cais.');
}

export { guessMime };
