// Interface do sistema: barra de menus, Dock, Mesa, Launchpad, Busca, Mission Control, alternador, Central de Controle,
// cantos ativos e proteção de tela. Avisos e Central de Notificações ficam em notificacoes.js; widgets, em widgets.js.
import { h, $, $$, onDoubleTap, onContext, isTouch, clamp, compact, fmtBytes, fmtDate, pickFiles } from './util.js';
import { wm } from './wm.js';
import { store, appData } from './store.js';
import { vfs, DIRS, kindOf, displayName, name as baseName, parent, join, ext } from './vfs.js';
import { apps, sys, register, launch, quit, openPath, openUrl, searchUrl } from './core.js';
import { appIcon, fileIcon, glyph, LOGO } from './icons.js';
import { WALLPAPERS } from './wallpapers.js';
import { ICONE as AIRPLAY } from './airplay.js';
import { notify, foco, focoAtivo, textoFoco, opcoesFoco, alternarCentral, fecharCentral, centralAberta } from './notificacoes.js';
import { CIDADES, appClima, bateria, textoBateria, climaAtual, editarWidgets, eventos, horaEm, iniciarWidgetsMesa, lembretes, relogio, textoFuso } from './widgets.js';

export { notify };

const os = () => document.getElementById('os');
const overlays = () => document.getElementById('overlays');
const altDown = (e) => e?.altKey || os().classList.contains('alt-down');
/** Texto sem acentos e em minúsculas, para comparar buscas. */
const chave = (s) => String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const ultimo = (l) => l[l.length - 1]; // o método “at” falta no navegador de algumas TVs
let openMenu = null;

const traco = (d, w = 1.7) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ALTO = '<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor"/>';
const IC = {
  wifi: traco('<path d="M3 9.6a12.9 12.9 0 0 1 18 0M6.2 13a8.4 8.4 0 0 1 11.6 0" stroke-width="2.3"/><path d="M12 19.2l-2.9-3a4.1 4.1 0 0 1 5.8 0z" fill="currentColor" stroke-width="1"/>'),
  semWifi: traco('<g opacity=".35"><path d="M3 9.6a12.9 12.9 0 0 1 18 0M6.2 13a8.4 8.4 0 0 1 11.6 0" stroke-width="2.3"/><path d="M12 19.2l-2.9-3a4.1 4.1 0 0 1 5.8 0z" fill="currentColor" stroke-width="1"/></g><path d="M4.5 4l15 16" stroke-width="2"/>'),
  som: traco(`${ALTO}<path d="M15 9.2a4 4 0 0 1 0 5.6M17.6 6.8a7.4 7.4 0 0 1 0 10.4"/>`),
  somBaixo: traco(`${ALTO}<path d="M15 9.2a4 4 0 0 1 0 5.6"/>`),
  mudo: traco(`${ALTO}<path d="M15.5 9.8l4.6 4.6M20.1 9.8l-4.6 4.6"/>`),
  texto: '<svg viewBox="0 0 24 24" fill="currentColor"><text x="1.5" y="18" font-family="-apple-system,Helvetica,Arial" font-weight="600" font-size="11.5">A</text><text x="9.6" y="18" font-family="-apple-system,Helvetica,Arial" font-weight="600" font-size="18">A</text></svg>',
  noite: traco('<path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4"/><path d="M15.6 13.6A4.3 4.3 0 1 1 10.4 8.4a3.6 3.6 0 0 0 5.2 5.2z" fill="currentColor" stroke-width="1"/>'),
  lua: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 14.6A8.4 8.4 0 0 1 9.4 4a8.4 8.4 0 1 0 10.6 10.6z"/></svg>',
  escuro: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8.2"/><path d="M12 3.8a8.2 8.2 0 0 1 0 16.4z" fill="currentColor"/></svg>',
  parar: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="8.2" y="8.2" width="7.6" height="7.6" rx="1.6" fill="currentColor"/></svg>',
  airplay: AIRPLAY,
};
function iconeBateria(b = bateria()) {
  const n = b ? b.level : 1, cor = b?.charging ? '#34c759' : n <= 0.2 ? '#ff3b30' : 'currentColor';
  return `<svg class="mb-bat" viewBox="0 0 27 13"><rect x=".6" y=".9" width="22.4" height="11.2" rx="3.4" fill="none" stroke="currentColor" stroke-opacity=".45" stroke-width="1.1"/><path d="M24.6 4.6v3.8c.9-.3 1.5-1 1.5-1.9s-.6-1.6-1.5-1.9z" fill="currentColor" fill-opacity=".5"/><rect x="2.2" y="2.5" width="${Math.max(1.5, 19.2 * n).toFixed(1)}" height="8" rx="2" fill="${cor}"/>${b?.charging ? '<path d="M12.9.6 8.6 7h3l-.8 5.4 4.4-6.6h-3z" fill="currentColor" stroke="var(--mb-corte, #fff)" stroke-width=".9"/>' : ''}</svg>`;
}

// ================================================================= menus
const subs = [];               // submenus abertos, um por nível: { el, linha }
let tSub = 0, fechado = {};    // último menu fechado por um clique fora dele (o clique no próprio ícone do Dock não reabre a pilha)
function fecharSubs(nivel = 0) { while (subs.length > nivel) { const s = subs.pop(); s.el.remove(); s.linha.classList.remove('hl'); } }
function montarMenu(itens, raiz, nivel) {
  for (const it of itens) {
    if (!it) continue;
    if (it.sep) { if (raiz.lastChild && !raiz.lastChild.classList.contains('menu-sep')) raiz.append(h('div.menu-sep')); continue; }
    if (it.header) { raiz.append(h('div.menu-header', it.header)); continue; }
    const row = h(`div.menu-item${it.disabled ? '.disabled' : ''}`, { role: 'menuitem' },
      it.checked ? h('span.check', '✓') : null, it.icon ? h('span.mi-ic', { html: it.icon }) : null, h('span', it.label),
      it.shortcut ? h('span.shortcut', it.shortcut) : null, it.submenu ? h('span.sub-arrow', '›') : null);
    if (it.submenu && !it.disabled) {
      const abrir = () => {
        if (subs[nivel]?.linha === row) return;
        fecharSubs(nivel);
        const el = h('div.menu.sub', { role: 'menu' }), r = row.getBoundingClientRect();
        montarMenu(typeof it.submenu === 'function' ? it.submenu() : it.submenu, el, nivel + 1);
        overlays().append(el);
        const s = el.getBoundingClientRect();
        el.style.left = `${clamp(r.right + s.width > innerWidth - 4 ? r.left - s.width + 4 : r.right - 4, 4, Math.max(4, innerWidth - s.width - 4))}px`;
        el.style.top = `${clamp(r.top - 5, 4, Math.max(4, innerHeight - s.height - 4))}px`;
        el.addEventListener('pointerenter', () => clearTimeout(tSub));
        row.classList.add('hl');
        subs.push({ el, linha: row });
      };
      row.addEventListener('pointerenter', () => { clearTimeout(tSub); tSub = setTimeout(abrir, 70); });
      row.addEventListener('click', (e) => { e.stopPropagation(); clearTimeout(tSub); abrir(); });
      row._abrir = abrir;
    } else {
      // O submenu vizinho espera um instante: dá para ir até ele na diagonal.
      row.addEventListener('pointerenter', () => { clearTimeout(tSub); if (subs.length > nivel) tSub = setTimeout(() => fecharSubs(nivel), 240); });
      if (!it.disabled) row.addEventListener('click', (e) => { e.stopPropagation(); closeMenu(); setTimeout(() => it.action?.(), 0); });
    }
    raiz.append(row);
  }
  if (raiz.lastChild?.classList.contains('menu-sep')) raiz.lastChild.remove();
}
export function showMenu(items, x, y, { owner, align = 'left', minWidth } = {}) {
  closeMenu();
  const menu = h('div.menu', { role: 'menu' });
  if (minWidth) menu.style.minWidth = `${minWidth}px`;
  montarMenu(items, menu, 0);
  overlays().append(menu);
  const r = menu.getBoundingClientRect();
  const left = clamp(align === 'right' ? x - r.width : x, 4, Math.max(4, innerWidth - r.width - 4));
  const top = y + r.height > innerHeight - 4 ? Math.max(4, y - r.height) : y;
  Object.assign(menu.style, { left: `${left}px`, top: `${top}px` });
  openMenu = { menu, owner };
  owner?.classList.add('open');
  return menu;
}
/** Mostra um painel (Central de Controle, pilha do Dock…) que fecha como um menu: clique fora ou Esc. */
function abrirPainel(menu, owner) { closeMenu(); overlays().append(menu); openMenu = { menu, owner, painel: true }; owner?.classList.add('open'); }
export function closeMenu() {
  if (!openMenu) return;
  clearTimeout(tSub);
  fecharSubs();
  openMenu.menu.remove(); openMenu.owner?.classList.remove('open');
  const { painel } = openMenu;
  openMenu = null;
  if (painel) sys.renderMenubar?.();
}
const acabouDeFechar = (owner) => fechado.owner === owner && performance.now() - fechado.t < 350;
addEventListener('pointerdown', (e) => {
  if (openMenu && !e.target.closest('.menu, .dk-leque, .mb-item.open')) { fechado = { owner: openMenu.owner, t: performance.now() }; closeMenu(); }
}, true);
function teclaMenu(k) {
  const nivel = subs.length, raiz = nivel ? subs[nivel - 1].el : openMenu.menu;
  const linhas = $$('.menu-item:not(.disabled)', raiz).filter((x) => x.parentElement === raiz), atual = linhas.findIndex((x) => x.classList.contains('hl'));
  const ir = (i) => { linhas.forEach((x) => x.classList.remove('hl')); linhas[(i + linhas.length) % linhas.length]?.classList.add('hl'); };
  const titulo = openMenu.owner?.parentElement?.id === 'menubar' ? openMenu.owner : null;
  const vizinho = (d) => { const t = $$('#menubar > button.mb-item').filter((x) => x.offsetParent); t[(t.indexOf(titulo) + d + t.length) % t.length]?._abrir?.(); };
  if (k === 'ArrowDown') ir(atual + 1);
  else if (k === 'ArrowUp') ir(atual < 0 ? -1 : atual - 1);
  else if (k === 'ArrowRight') { if (linhas[atual]?._abrir) { linhas[atual]._abrir(); ultimo(subs)?.el.querySelector('.menu-item:not(.disabled)')?.classList.add('hl'); } else if (titulo) vizinho(1); }
  else if (k === 'ArrowLeft') { if (nivel) { const { linha } = ultimo(subs); fecharSubs(nivel - 1); linha.classList.add('hl'); } else if (titulo) vizinho(-1); }
  else if (k === 'Enter' || k === ' ') linhas[atual]?.click();
  else if (k.length === 1) { const i = linhas.findIndex((x) => chave(x.textContent.replace('✓', '')).startsWith(chave(k))); if (i >= 0) ir(i); } else return false;
  return true;
}

// ================================================================= diálogo no estilo do macOS
/** Pergunta e devolve o `valor` do botão (null ao cancelar). Com `campo`, o botão padrão devolve o texto digitado. */
export function dialogo({ titulo, texto, icone, campo, botoes = [{ label: 'OK', valor: true, padrao: true }] }) {
  return new Promise((ok) => {
    closeMenu();
    const antes = document.activeElement;
    const senha = campo?.tipo === 'password', entrada = campo ? h('input.field.dg-campo', { type: campo.tipo || 'text', value: campo.valor || '', placeholder: campo.dica || '', spellcheck: false, autocomplete: 'off' }) : null;
    const fim = (b) => {
      if (entrada && b?.padrao && !entrada.value.trim()) return entrada.focus();
      removeEventListener('keydown', tecla, true);
      fundo.classList.add('out');
      setTimeout(() => fundo.remove(), 150);
      antes?.focus?.({ preventScroll: true });
      return ok(b ? (entrada && b.padrao ? (senha ? entrada.value : entrada.value.trim()) : b.valor) : null);
    };
    const tecla = (e) => {
      if (e.key !== 'Enter' && e.key !== 'Escape') { if (!fundo.contains(e.target)) e.stopPropagation(); return; }
      e.preventDefault(); e.stopPropagation();
      fim(e.key === 'Enter' ? botoes.find((b) => b.padrao) : null);
    };
    const bs = botoes.map((b) => { const x = h(`button.dg-btn${b.padrao ? '.padrao' : ''}${b.perigo ? '.perigo' : ''}`, b.label); x.onclick = () => fim(b.valor === null ? null : b); return x; });
    const fundo = h('div.dg-fundo', h('div.dg', { role: 'alertdialog', 'aria-label': titulo }, h('div.dg-ic', { html: icone || '<img src="icons/icon.svg" alt="">' }), h('b', titulo), texto ? h('p', texto) : null, entrada, h(`div.dg-botoes${botoes.length === 2 ? '.dois' : ''}`, bs)));
    fundo.addEventListener('pointerdown', (e) => { if (e.target === fundo) { const d = fundo.firstChild; d.classList.remove('treme'); void d.offsetWidth; d.classList.add('treme'); } });
    overlays().append(fundo);
    addEventListener('keydown', tecla, true);
    if (entrada) { entrada.focus(); const p = entrada.value.lastIndexOf('.'); entrada.setSelectionRange(0, p > 0 ? p : entrada.value.length); } else if (!isTouch) document.activeElement?.blur?.();
  });
}
const CANCELAR = { label: 'Cancelar', valor: null };
export const perguntar = (titulo, texto, label, icone, extra = {}) => dialogo({ titulo, texto, icone, botoes: [CANCELAR, { label, valor: true, padrao: true, ...extra }] });

// ================================================================= barra de menus
const organizar = (win) => {
  const n = wm.tileable(win?.space).length;
  return [
    { label: 'Lado a Lado', disabled: n < 2, action: () => wm.arrange(2, win) },
    { label: 'Uma Sobre a Outra', disabled: n < 2, action: () => wm.arrange('2h', win) },
    { label: 'Esquerda e Quartos', disabled: n < 3, action: () => wm.arrange(3, win) },
    { label: 'Quartos', disabled: n < 4, action: () => wm.arrange(4, win) },
  ];
};
function stdMenus(app, win) {
  const name = app?.name || 'Arquivos';
  const custom = win && win.app !== app ? {} : app?.menus?.(win) || {};
  const fixa = !win || win.opts.resizable === false;
  const aberto = app && wm.windowsOf(app.id).length;
  const winMenu = [
    { label: 'Minimizar', shortcut: '⌥M', disabled: !win || win.opts.minimizable === false, action: () => wm.minimize(win) },
    { label: 'Zoom', disabled: fixa, action: () => wm.zoom(win) },
    { label: 'Preencher', shortcut: '⌃⌥↩', disabled: fixa, action: () => wm.tile(win, 'fill') },
    { label: 'Centralizar', shortcut: '⌃⌥C', disabled: !win, action: () => wm.tile(win, 'center') },
    { sep: true },
    { label: 'Mover e Redimensionar', disabled: fixa, submenu: [
      { header: 'Metades' },
      { label: 'Esquerda', shortcut: '⌃⌥←', action: () => wm.tile(win, 'left') },
      { label: 'Direita', shortcut: '⌃⌥→', action: () => wm.tile(win, 'right') },
      { label: 'Superior', shortcut: '⌃⌥↑', action: () => wm.tile(win, 'top') },
      { label: 'Inferior', shortcut: '⌃⌥↓', action: () => wm.tile(win, 'bottom') },
      { sep: true }, { header: 'Quartos' },
      { label: 'Superior Esquerdo', shortcut: '⌃⌥U', action: () => wm.tile(win, 'tl') },
      { label: 'Superior Direito', shortcut: '⌃⌥I', action: () => wm.tile(win, 'tr') },
      { label: 'Inferior Esquerdo', shortcut: '⌃⌥J', action: () => wm.tile(win, 'bl') },
      { label: 'Inferior Direito', shortcut: '⌃⌥K', action: () => wm.tile(win, 'br') },
      { sep: true }, { header: 'Organizar' }, ...organizar(win),
      { sep: true },
      { label: 'Voltar ao Tamanho Anterior', shortcut: '⌃⌥R', disabled: !win?.tiled && win?.state !== 'zoomed', action: () => wm.untile(win) },
    ] },
    { label: win?.state === 'fullscreen' ? 'Sair da Tela Cheia' : 'Entrar em Tela Cheia', shortcut: '⌃⌥F', disabled: fixa, action: () => wm.toggleFullscreen(win) },
    { label: 'Mover para', disabled: !win, submenu: [
      ...wm.spaces.map((_, i) => ({ label: `Mesa ${i + 1}`, checked: win?.space === i, action: () => wm.moveToSpace(win, i) })),
      { sep: true }, { label: 'Nova Mesa', action: () => wm.moveToSpace(win, wm.spaces.length) },
    ] },
    { sep: true },
    { label: 'Trazer Tudo para a Frente', disabled: !aberto, action: () => wm.windowsOf(app?.id).forEach((w) => wm.restore(w)) },
    { sep: true },
    ...[...wm.windows.values()].filter((w) => w.app === app).map((w) => ({ label: w.title || app.name, checked: w === wm.focused, action: () => wm.restore(w) })),
  ];
  return [
    [name, [
      { label: `Sobre o ${name}`, action: () => launch('sobre', { app }) },
      { sep: true },
      { label: 'Ajustes…', shortcut: '⌥,', action: () => launch('ajustes') },
      { sep: true },
      { label: `Ocultar ${name}`, shortcut: '⌥H', disabled: !win, action: () => wm.hideApp(app.id) },
      { label: 'Ocultar Outros', disabled: !win, action: () => [...new Set([...wm.windows.values()].map((w) => w.app.id))].filter((id) => id !== app.id).forEach((id) => wm.hideApp(id)) },
      { label: 'Mostrar Tudo', disabled: ![...wm.windows.values()].some((w) => w.hidden), action: () => [...wm.windows.values()].filter((w) => w.hidden).forEach((w) => wm.showApp(w.app.id)) },
      { sep: true },
      { label: `Encerrar ${name}`, shortcut: '⌥Q', disabled: !aberto, action: () => quit(app.id) },
    ]],
    ['Arquivo', (!win && sys.mesa?.menuArquivo()) || custom.Arquivo || [
      { label: 'Nova Janela', shortcut: '⌥N', disabled: !app || app.single, action: () => app && app.launch({}) },
      { sep: true },
      { label: 'Fechar Janela', shortcut: '⌥W', disabled: !win, action: () => wm.close(win) },
    ]],
    ['Editar', custom.Editar || [
      { label: 'Desfazer', shortcut: '⌘Z', action: () => document.execCommand('undo') },
      { label: 'Refazer', shortcut: '⇧⌘Z', action: () => document.execCommand('redo') },
      { sep: true },
      { label: 'Recortar', shortcut: '⌘X', action: () => document.execCommand('cut') },
      { label: 'Copiar', shortcut: '⌘C', action: () => document.execCommand('copy') },
      { label: 'Colar', shortcut: '⌘V', action: () => navigator.clipboard?.readText().then((t) => document.execCommand('insertText', false, t)).catch(() => notify('Colar', 'Use ⌘V ou o menu do sistema.')) },
      { label: 'Selecionar Tudo', shortcut: '⌘A', action: () => (win ? document.execCommand('selectAll') : sys.mesa?.selecionarTudo()) },
    ]],
    ...Object.entries(custom).filter(([k]) => !['Arquivo', 'Editar', 'Visualizar', 'Janela', 'Ajuda'].includes(k)),
    ['Visualizar', (!win && sys.mesa?.menuVisualizar()) || custom.Visualizar || [
      { label: win?.state === 'fullscreen' ? 'Sair da Tela Cheia' : 'Entrar em Tela Cheia', shortcut: '⌃⌥F', disabled: fixa, action: () => wm.toggleFullscreen(win) },
      { label: 'Mostrar Todas as Janelas', shortcut: '⌃↑', action: () => missionControl() },
    ]],
    ['Janela', winMenu],
    ['Ajuda', custom.Ajuda || [{ label: 'Ajuda do Cais', action: () => launch('ajuda') }, { label: 'Atalhos de Teclado', action: () => launch('ajustes', { page: 'atalhos' }) }]],
  ];
}

async function reiniciar() {
  const n = wm.windows.size;
  if (!n || await perguntar('Reiniciar o Cais agora?', `${n === 1 ? 'A janela aberta será fechada' : `As ${n} janelas abertas serão fechadas`}. Salve o que estiver editando.`, 'Reiniciar')) { wm.saindo = true; location.reload(); }
}
function systemMenu() {
  return [
    { label: 'Sobre Este Cais', action: () => launch('sobre') },
    { sep: true },
    { label: 'Ajustes do Sistema…', action: () => launch('ajustes') },
    { label: 'Monitor de Atividade', action: () => launch('monitor') },
    { sep: true },
    { label: 'Itens Recentes', submenu: recentItems },
    { sep: true },
    { label: 'Forçar Encerrar…', shortcut: '⌥⌘esc', action: () => launch('forcar') },
    { sep: true },
    { label: 'Tela Cheia do Navegador', disabled: !document.fullscreenEnabled, action: toggleBrowserFullscreen },
    sys.backToPanel ? { label: 'Voltar ao Painel do Celular', action: sys.backToPanel } : null,
    { sep: true },
    { label: 'Proteção de Tela', action: () => protecaoDeTela() },
    { label: 'Reiniciar o Cais…', action: reiniciar },
    { sep: true },
    { label: 'Bloquear Tela', shortcut: '⌃⌥Q', action: lockScreen },
  ];
}

// Itens recentes: apps abertos por último e arquivos modificados por último.
const recents = [];
let docsRecentes = [];
export function addRecent(label, action) { recents.unshift({ label, action }); recents.splice(8); }
const appsRecentes = () => (appData.get('appsRecentes', []) || []).filter((id) => apps.has(id));
function recentItems() {
  const ids = appsRecentes().slice(0, 8);
  return [
    ids.length ? { header: 'Aplicativos' } : null, ...ids.map((id) => ({ label: apps.get(id).name, icon: appIcon(apps.get(id).icon || id), action: () => sys.activate(id) })),
    docsRecentes.length || recents.length ? { sep: true } : null, docsRecentes.length ? { header: 'Documentos' } : null,
    ...docsRecentes.map((n) => ({ label: baseName(n.path), icon: fileIcon(comMini(n), kindOf(n)), action: () => openPath(n.path) })), ...recents,
    ids.length || docsRecentes.length || recents.length ? null : { label: 'Nenhum item', disabled: true },
  ];
}
function acompanharRecentes() {
  wm.on('open', (w) => { if (!w.app.semDock && w.app.launchpad !== false) appData.set('appsRecentes', [w.app.id, ...appsRecentes().filter((x) => x !== w.app.id)].slice(0, 12)); });
  let t = 0;
  const ler = () => vfs.all().then((l) => { docsRecentes = l.filter((n) => n.type === 'file' && !n.path.startsWith(DIRS.trash)).sort((a, b) => b.mtime - a.mtime).slice(0, 8); }).catch(() => {});
  vfs.on('change', () => { clearTimeout(t); t = setTimeout(ler, 400); });
  ler();
}

export function toggleBrowserFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => notify('Tela cheia', 'Este navegador não permite tela cheia aqui.'));
}

function buildMenubar() {
  const mb = document.getElementById('menubar');
  const item = (html, label, fn, cls = '') => { const b = h(`button.mb-item${cls}`, { html, title: label, 'aria-label': label }); b.addEventListener('click', () => fn(b)); return b; };
  const render = () => {
    const win = wm.focused;
    const app = win && !win.app.semDock ? win.app : apps.get('arquivos'); // Sobre, Informações etc. são do sistema: a barra continua a do Arquivos
    mb.replaceChildren();
    const titulo = (b, itens) => {
      b._abrir = () => toggleMenuFrom(b, itens());
      b.addEventListener('pointerdown', (e) => { if (e.button > 0) return; e.stopPropagation(); b._abrir(); soltarNoItem(); });
      b.addEventListener('pointerenter', () => { if (openMenu && openMenu.owner !== b && openMenu.owner?.parentElement === mb) b._abrir(); });
      mb.append(b);
    };
    titulo(h('button.mb-item.logo', { html: LOGO, 'aria-label': 'Menu do Cais' }), systemMenu);
    // Os itens são montados ao abrir o menu: refletem a seleção e as janelas daquele momento.
    stdMenus(app, win).forEach(([title], i) => titulo(h(`button.mb-item${i === 0 ? '.app-name' : '.menu-title'}`, title), () => stdMenus(app, win)[i]?.[1] || []));
    const st = sys.remoteState?.() || {}, b = bateria(), on = navigator.onLine, right = h('div.mb-right');
    if (st.recording) right.append(item(IC.parar, 'Parar a gravação da tela', () => sys.screenRecord(), '.mb-grava'));
    if (st.sharing) right.append(item(glyph('screen'), 'Transmitindo esta tela', () => launch('compartilhar'), '.mb-transmite'));
    if (focoAtivo()) right.append(item(IC.lua, `Não Perturbe: ${textoFoco()}`, (x) => menuSob(x, [{ header: `Não Perturbe · ${textoFoco()}` }, { label: 'Desativar', action: () => foco(false) }, { sep: true }, { label: 'Ajustes de Foco…', action: () => launch('ajustes', { page: 'notificacoes' }) }])));
    const fone = item(glyph('phone'), st.paired ? 'Controle conectado' : 'Controle pelo celular', () => launch('compartilhar'));
    if (st.paired) fone.style.color = '#34c759';
    right.append(fone);
    if (store.get('mbSom')) right.append(item(iconeSom(), 'Som', (x) => controlCenter(x, 'som')));
    if (b && store.get('mbBateria')) right.append(item(`<span>${Math.round(b.level * 100)}%</span>${iconeBateria(b)}`, textoBateria(b), (x) => menuSob(x, [{ header: `Bateria · ${Math.round(b.level * 100)}%` }, { label: textoBateria(b), disabled: true }, { sep: true }, { label: 'Monitor de Atividade…', action: () => launch('monitor', { page: 'energia' }) }]), '.mb-battery'));
    if (store.get('mbWifi') || !on) right.append(item(on ? IC.wifi : IC.semWifi, on ? 'Conectado à internet' : 'Sem internet', (x) => menuSob(x, menuRede()), '.mb-rede'));
    if (store.get('mbBusca')) right.append(item(glyph('search'), 'Busca', () => spotlight()));
    const cc = h('button.mb-item', { html: glyph('control'), 'aria-label': 'Central de Controle' });
    cc.addEventListener('pointerdown', (e) => { e.stopPropagation(); controlCenter(cc); });
    const clock = h(`div.mb-item.mb-clock${centralAberta() ? '.open' : ''}`, { role: 'button', title: 'Central de Notificações' });
    clock.addEventListener('click', alternarCentral);
    onContext(clock, () => menuSob(clock, [{ label: 'Ajustes do Relógio…', action: () => launch('ajustes', { page: 'menubar' }) }, { label: 'Abrir Calendário', action: () => launch('calendario') }]));
    right.append(cc, clock);
    mb.append(h('div.mb-spacer'), right);
    tick(clock);
  };
  const tick = (el) => {
    const d = new Date(), largo = innerWidth >= 700;
    const t = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', ...(store.get('mbSegundos') && largo ? { second: '2-digit' } : {}) });
    const p = !largo ? [] : [store.get('mbDia') ? d.toLocaleDateString('pt-BR', { weekday: 'short' }) : '', store.get('mbData') ? d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) : ''].filter(Boolean);
    const txt = `${p.join(' ')}${p.length ? '  ' : ''}${t}`;
    if (el.textContent !== txt) el.textContent = txt;
  };
  let eraFoco = focoAtivo();
  setInterval(() => { const c = $('.mb-clock'); if (c) tick(c); if (focoAtivo() !== eraFoco) { eraFoco = !eraFoco; if (!openMenu) render(); } agendaNoite(); }, 1000);
  wm.on('focus', render);
  wm.on('change', () => { if (!openMenu) render(); });
  store.on('change', (k) => { if (/^mb[A-Z]|^_(dnd|volume|mudo)/.test(k)) sys.renderMenubar(); });
  for (const ev of ['online', 'offline']) addEventListener(ev, () => { render(); if (ev === 'offline') notify('Sem internet', 'Os apps do Cais e os seus arquivos continuam funcionando.', 'cais'); });
  sys.renderMenubar = () => { if (!openMenu?.owner?.closest('#menubar')) render(); }; // com um menu da barra aberto, espera ele fechar
  render();
  // Barra de menus aparece ao encostar no topo em tela cheia
  addEventListener('pointermove', (e) => {
    if (!os().classList.contains('fullscreen-mode')) return;
    mb.classList.toggle('peek', e.clientY < 6 || (mb.classList.contains('peek') && e.clientY < 30));
  });
}
function toggleMenuFrom(btn, items) {
  if (openMenu?.owner === btn) return closeMenu();
  const r = btn.getBoundingClientRect();
  return showMenu(items, r.left, r.bottom + 1, { owner: btn });
}
/** Apertar no título, arrastar até o item e soltar também escolhe (como no macOS). */
function soltarNoItem() {
  const t0 = performance.now();
  addEventListener('pointerup', (e) => {
    const alvo = document.elementFromPoint(e.clientX, e.clientY), it = alvo?.closest('.menu-item');
    if (it) it.click();
    else if (performance.now() - t0 > 400 && !alvo?.closest('.mb-item, .menu')) closeMenu();
  }, { once: true, capture: true });
}
function menuSob(btn, itens) {
  if (openMenu?.owner === btn) return closeMenu();
  const r = btn.getBoundingClientRect();
  return showMenu(itens, r.right, r.bottom + 1, { owner: btn, align: 'right' });
}
function menuRede() {
  const c = navigator.connection || {}, st = sys.remoteState?.() || {};
  return [
    { header: navigator.onLine ? 'Internet conectada' : 'Sem internet' },
    c.downlink && navigator.onLine ? { label: `Velocidade estimada: ${String(c.downlink).replace('.', ',')} Mbps`, disabled: true } : null,
    { label: `Servidor do Cais: ${st.code ? 'conectado' : st.server === 'outra-aba' ? 'em uso em outra aba' : 'desconectado'}`, disabled: true },
    { sep: true },
    { label: 'Controle pelo Celular…', action: () => launch('compartilhar') },
    { label: 'Monitor de Atividade…', action: () => launch('monitor') },
  ];
}

// ================================================================= Central de Controle
const volume = () => store.get('_volume') ?? 1;
const iconeSom = () => (store.get('_mudo') || !volume() ? IC.mudo : volume() < 0.5 ? IC.somBaixo : IC.som);
/** O volume vale para os vídeos e áudios tocados no Cais (o volume do aparelho, só o próprio aparelho muda). */
function aplicarVolume(m) {
  if (m?._volCais) return; // já tocou: respeita o volume escolhido no próprio player
  for (const x of m ? [m] : $$('video, audio')) {
    x._volCais = true;
    if (x.volume !== volume()) x.volume = volume();
    if (store.get('_mudo') && !x.muted) x.muted = x._mudoCais = true;
    else if (!store.get('_mudo') && x._mudoCais) x.muted = x._mudoCais = false;
  }
}

function controlCenter(anchor, inicio = 'inicio') {
  if (openMenu?.owner === anchor) return closeMenu();
  fecharCentral();
  const painel = h('div.menu.cc');
  const bolha = (icone, label, sub, on, fn, seta) => {
    const t = h(`div.cc-toggle${on ? '.on' : ''}`, { role: 'button' }, h('div.cc-dot', { html: icone }), h('div.cc-txt', label, sub ? h('small', sub) : null), seta ? h('span.cc-seta', '›') : null);
    t.addEventListener('click', (e) => (seta && !e.target.closest('.cc-dot') ? seta() : fn()));
    return t;
  };
  const quadro = (icone, label, on, fn, seta) => {
    const t = h(`div.cc-tile.cc-quadro${on ? '.on' : ''}`, { role: 'button', title: label }, h('div.cc-dot', { html: icone }), h('span', label));
    t.addEventListener('click', fn);
    if (seta) onContext(t, seta);
    return t;
  };
  const faixa = (icone, valor, min, fn, aoSoltar) => {
    const r = h('input.mac-range', { type: 'range', min, max: 100, value: Math.round(valor) });
    r.addEventListener('input', () => fn(+r.value));
    if (aoSoltar) r.addEventListener('change', aoSoltar);
    return h('div.cc-faixa', r, h('span', { html: icone }));
  };
  const bloco = (titulo, conteudo, seta) => { const t = h('div.cc-tile.wide', h('div.cc-titulo', titulo, seta ? h('span.cc-seta', '›') : null), conteudo); if (seta) t.firstChild.addEventListener('click', seta); return t; };
  const voltar = (titulo) => { const v = h('div.cc-voltar', { role: 'button' }, h('span', '‹'), titulo); v.addEventListener('click', () => ir('inicio')); return v; };
  const marca = (label, on, fn) => { const r = h(`div.cc-linha${on ? '.on' : ''}`, { role: 'button' }, label, on ? h('i', '✓') : null); r.addEventListener('click', () => { fn(); redesenhar(); }); return r; };
  const sair = (fn) => () => { closeMenu(); fn(); };
  let tela = inicio;
  const redesenhar = () => ir(tela);
  const escuro = () => os().dataset.theme === 'dark';
  const brilho = () => faixa(glyph('sun'), (store.get('_brightness') || 1) * 100, 30, (v) => { store.s._brightness = v / 100; aplicarTela(); clearTimeout(brilho.t); brilho.t = setTimeout(() => { store.s._brightness = null; store.set('_brightness', v / 100); }, 250); });
  const som = () => faixa(iconeSom(), store.get('_mudo') ? 0 : volume() * 100, 0, (v) => { store.set('_mudo', false); store.set('_volume', v / 100); });
  const ir = (t) => {
    tela = t;
    const st = sys.remoteState?.() || {};
    painel.classList.toggle('cc-detalhe', t !== 'inicio');
    if (t === 'foco') return painel.replaceChildren(voltar('Foco'), h('div.cc-tile.wide', bolha(IC.lua, 'Não Perturbe', textoFoco(), focoAtivo(), () => { foco(!focoAtivo()); redesenhar(); }),
      ...opcoesFoco().map((o) => marca(o.label, focoAtivo() && Math.abs((store.get('_dndAte') || 0) - o.ate) < 6e4, o.action))), h('p.cc-nota', 'Os avisos não aparecem na tela, mas ficam guardados na Central de Notificações.'));
    if (t === 'tela') return painel.replaceChildren(voltar('Tela'), bloco('Brilho', brilho()),
      h('div.cc-tile.wide', bolha(IC.escuro, 'Modo Escuro', escuro() ? 'Ativado' : 'Desativado', escuro(), () => { store.set('appearance', escuro() ? 'claro' : 'escuro'); redesenhar(); }), bolha(IC.noite, 'Night Shift', store.get('nightShift') ? 'Ativado' : 'Desativado', store.get('nightShift'), () => { store.set('nightShift', !store.get('nightShift')); redesenhar(); })),
      bloco('Intensidade do Night Shift', faixa(IC.noite, store.get('nightShiftForca'), 5, (v) => { store.set('nightShiftForca', v); if (!store.get('nightShift')) store.set('nightShift', true); }, () => redesenhar())),
      marca('Ajustes de Tela…', false, sair(() => launch('ajustes', { page: 'tela' }))));
    if (t === 'texto') return painel.replaceChildren(voltar('Tamanho do Texto'), h('div.cc-tile.wide', ...[[85, 'Menor'], [100, 'Padrão'], [115, 'Maior'], [130, 'Grande'], [150, 'Muito grande']].map(([v, l]) => marca(l, store.get('textoTam') === v, () => store.set('textoTam', v)))), h('p.cc-nota', 'Vale para Notas, Lembretes, Calendário, Editor de Texto, Ajuda e Ajustes.'));
    if (t === 'som') return painel.replaceChildren(voltar('Som'), bloco('Volume', som()), h('div.cc-tile.wide', marca('Sem som', !!store.get('_mudo'), () => store.set('_mudo', !store.get('_mudo')))), h('p.cc-nota', 'Vale para os vídeos e áudios tocados no Cais. O volume do aparelho fica no próprio aparelho.'));
    const toca = $$('video, audio').find((m) => !m.paused && !m.muted && m.duration > 1 && !m.classList.contains('cam-video')) || ir.midia;
    ir.midia = toca?.isConnected ? toca : null;
    return painel.replaceChildren(...[
      h('div.cc-tile.cc-alto',
        bolha(navigator.onLine ? IC.wifi : IC.semWifi, 'Internet', navigator.onLine ? 'Conectada' : 'Sem conexão', navigator.onLine, sair(() => launch('monitor'))),
        bolha(glyph('phone'), 'Controle', st.paired ? 'Celular conectado' : st.code ? st.code.replace(/(\d{4})(\d{4})/, '$1 $2') : 'Desligado', st.paired, sair(() => launch('compartilhar'))),
        bolha(IC.airplay, 'AirPlay', 'Apple TV', false, sair(() => launch('ajuda', { page: 'airplay' })))),
      h('div.cc-tile', bolha(IC.lua, 'Foco', focoAtivo() ? textoFoco() : 'Não Perturbe', focoAtivo(), () => { foco(!focoAtivo()); redesenhar(); }, () => ir('foco'))),
      h('div.cc-par', quadro(glyph('expand'), 'Tela Cheia', !!document.fullscreenElement, () => { toggleBrowserFullscreen(); setTimeout(redesenhar, 350); }), quadro(st.recording ? IC.parar : glyph('record'), st.recording ? 'Parar Gravação' : 'Gravar Tela', st.recording, sair(() => sys.screenRecord?.()))),
      bloco('Tela', brilho(), () => ir('tela')),
      bloco('Som', som(), () => ir('som')),
      ir.midia ? h('div.cc-tile.wide.cc-midia', h('div.cc-mic', { html: appIcon(ir.midia.tagName === 'AUDIO' ? 'gravador' : 'video') }), h('div.cc-txt', [...wm.windows.values()].find((w) => w.el.contains(ir.midia))?.title || 'Reproduzindo', h('small', ir.midia.paused ? 'Em pausa' : 'Reproduzindo')), (() => { const b = h('button.cc-play', { html: glyph(ir.midia.paused ? 'play' : 'pause'), 'aria-label': 'Reproduzir ou pausar' }); b.onclick = () => { const m = ir.midia; m.paused ? m.play() : m.pause(); setTimeout(redesenhar, 60); }; return b; })()) : null,
      h('div.cc-quatro.wide', quadro(IC.escuro, 'Modo Escuro', escuro(), () => { store.set('appearance', escuro() ? 'claro' : 'escuro'); redesenhar(); }), quadro(IC.noite, 'Night Shift', store.get('nightShift'), () => { store.set('nightShift', !store.get('nightShift')); redesenhar(); }, () => ir('tela')), quadro(IC.texto, 'Texto', store.get('textoTam') !== 100, () => ir('texto')), quadro(glyph('lock'), 'Bloquear', false, sair(lockScreen))),
    ].filter(Boolean));
  };
  ir(inicio);
  abrirPainel(painel, anchor);
  const r = anchor.getBoundingClientRect();
  painel.style.left = `${clamp(r.right - 320, 4, Math.max(4, innerWidth - 324))}px`;
  painel.style.top = `${r.bottom + 5}px`;
  return painel;
}

// ================================================================= brilho, Night Shift e tamanho do texto
function aplicarTela() {
  let fx = $('#tela-fx');
  if (!fx) { fx = h('div#tela-fx', h('i'), h('b')); os().append(fx); }
  const [quente, sombra] = fx.children, b = store.get('_brightness') || 1;
  const n = store.get('nightShift') ? store.get('nightShiftForca') / 100 : 0;
  quente.style.background = `rgb(255, ${Math.round(238 - n * 62)}, ${Math.round(214 - n * 122)})`;
  quente.hidden = !n;
  sombra.hidden = b >= 1;
  sombra.style.opacity = 1 - b;
  os().style.setProperty('--texto', store.get('textoTam') / 100);
  os().classList.toggle('texto-ajustado', store.get('textoTam') !== 100);
}
/** Liga e desliga o Night Shift na hora marcada (Ajustes › Tela). Só age quando o período começa ou termina. */
function agendaNoite() {
  const modo = store.get('nightShiftAgenda');
  if (modo === 'nada') { agendaNoite.era = null; return; }
  const sol = climaAtual()?.dias?.[0], [de, ate] = modo === 'sol' ? [sol?.poe || '18:15', sol?.nasce || '06:00'] : [store.get('nightShiftDe'), store.get('nightShiftAte')];
  const d = new Date(), agora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const dentro = de <= ate ? agora >= de && agora < ate : agora >= de || agora < ate;
  if (dentro !== agendaNoite.era) { agendaNoite.era = dentro; store.set('nightShift', dentro); }
}

// ================================================================= miniaturas de imagens e de janelas
const urls = new Map();
/** Dá ao arquivo de imagem a miniatura que o fileIcon usa. O mesmo endereço é reaproveitado enquanto o arquivo não muda. */
function comMini(n) {
  if (!n.blob || n.size > 15e6 || kindOf(n) !== 'image') return n;
  const c = urls.get(n.path);
  if (c?.m !== n.mtime) { if (c) URL.revokeObjectURL(c.url); urls.set(n.path, { m: n.mtime, url: URL.createObjectURL(n.blob) }); }
  n._thumb = urls.get(n.path).url;
  return n;
}
/** Cópia reduzida de uma janela, para o lugar dela no Dock enquanto está minimizada. Janela em pé (iPhone) fica da altura dos ícones, cujo desenho ocupa 86% do espaço. */
function miniatura(win) {
  const { el } = win, caixa = h('div.dk-mini', { style: { '--lado': Math.max(el.offsetWidth, el.offsetHeight / 0.86) } });
  const selo = h('span.dk-mapp', { html: appIcon(win.app.icon || win.app.id) });
  if (el.getElementsByTagName('*').length > 4500) { caixa.classList.add('so-icone'); caixa.append(selo); return caixa; }
  const c = el.cloneNode(true);
  const pares = (s, fn) => { const a = el.querySelectorAll(s); c.querySelectorAll(s).forEach((x, i) => { try { fn(a[i], x); } catch { /* sem cópia deste item */ } }); };
  pares('canvas', (a, b) => b.getContext('2d').drawImage(a, 0, 0));
  pares('input, textarea, select', (a, b) => { if (a.type !== 'file' && a.type !== 'password') b.value = a.value; });
  c.querySelectorAll('iframe, video, audio, object, embed').forEach((x) => x.replaceWith(h('div', { style: { position: 'absolute', inset: '0', background: x.tagName === 'VIDEO' ? '#000' : 'rgba(127,127,127,.25)' } })));
  // Os desenhos usam ids (degradês): os da cópia ganham nome próprio, porque os da janela somem junto com ela.
  const ids = new Set([...c.querySelectorAll('[id]')].map((x) => { const v = x.id; x.id = `mini-${v}`; return v; }));
  if (ids.size) c.querySelectorAll('svg *').forEach((x) => { for (const a of x.attributes) if (a.value.includes('url(#')) a.value = a.value.replace(/url\(#([^)]+)\)/g, (m, i) => (ids.has(i) ? `url(#mini-${i})` : m)); });
  c.className = 'window dk-clone';
  c.style.cssText = `width:${el.offsetWidth}px;height:${el.offsetHeight}px`;
  c.inert = true;
  caixa.append(c, selo);
  return caixa;
}

/** Abre uma pasta: usa a janela de Arquivos que já mostra essa pasta, ou abre outra. */
const abrirPasta = (p) => { const w = wm.windowsOf('arquivos').find((x) => x.title === displayName(p)); return w ? wm.restore(w) : launch('arquivos', { path: p }); };

// ================================================================= Dock
const PASTA_ATALHO = { [DIRS.downloads]: 'M50 46v20M41 58l9 9 9-9', [DIRS.docs]: 'M40 50h20M40 58h20M40 66h12', [DIRS.images]: 'M36 68l10-11 7 7 4-4 8 8M59 51h.1', [DIRS.desktop]: 'M37 49h26v15H37zM46 70h8' };
const iconePasta = (p) => appIcon('folder').replace('</svg>', `${PASTA_ATALHO[p] ? `<path d="${PASTA_ATALHO[p]}" fill="none" stroke="#3d8fd9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>` : ''}</svg>`);
const ORDENS = [['nome', 'Nome'], ['data', 'Data de Modificação'], ['tipo', 'Tipo'], ['tamanho', 'Tamanho']];
const porNome = (a, b) => baseName(a.path).localeCompare(baseName(b.path), 'pt-BR', { numeric: true });
const ordenar = (l, por) => [...l].sort({ data: (a, b) => b.mtime - a.mtime, tamanho: (a, b) => (b.size || 0) - (a.size || 0) || porNome(a, b), tipo: (a, b) => ext(a.path).localeCompare(ext(b.path)) || porNome(a, b) }[por] || ((a, b) => (a.type === b.type ? porNome(a, b) : a.type === 'dir' ? -1 : 1)));

function buildDock() {
  const dock = document.getElementById('dock');
  const sizes = { base: 48, max: 76 };
  const nos = new Map(), minis = new Map(), extras = new Map(), artes = new Map();   // chave → elemento; janela → miniatura; app → { progresso, selo }; pasta → desenho da pilha
  let cheia = false, tip = null, arrastando = false, soltouEm = 0, primeira = true;
  const lado = () => store.get('dockPosition');
  const showTip = (item, label) => {
    tip?.remove(); tip = null;
    if (isTouch || arrastando || !label || openMenu?.owner === item) return;
    tip = h('div.dock-tip', label);
    overlays().append(tip);
    const r = item.querySelector('.dock-icon').getBoundingClientRect(), t = tip.getBoundingClientRect();
    const pos = lado();
    // A dica fica acima do maior tamanho que o ícone alcança, para não tampar o ícone ampliado.
    const extra = store.get('dockMagnify') && !isTouch ? Math.max(0, sizes.max - sizes.base) : 0;
    if (pos === 'bottom') Object.assign(tip.style, { left: `${clamp(r.left + r.width / 2 - t.width / 2, 4, innerWidth - t.width - 4)}px`, top: `${r.bottom - sizes.base - extra - t.height - 10}px` });
    else if (pos === 'left') Object.assign(tip.style, { left: `${r.left + sizes.base + extra + 10}px`, top: `${r.top + r.height / 2 - t.height / 2}px` });
    else Object.assign(tip.style, { left: `${r.right - sizes.base - extra - t.width - 10}px`, top: `${r.top + r.height / 2 - t.height / 2}px` });
  };
  const hideTip = () => { tip?.remove(); tip = null; };

  /** Elemento de um item do Dock. d: { rotulo, arte (html ou elemento), versao, roda, grupo ('app' | 'pasta'), fixo, clique, menu }. */
  const no = (chaveNo, d) => {
    let it = nos.get(chaveNo);
    if (!it) {
      it = h('div.dock-item', { 'data-id': chaveNo, role: 'button' }, h('div.dock-icon', h('div.dock-arte')), h('div.dot'));
      it.addEventListener('click', (e) => { hideTip(); if (performance.now() - soltouEm < 90) return; if (chaveNo !== 'launchpad') closeLaunchpad(); it._d.clique(it, e); });
      it.addEventListener('pointerenter', () => showTip(it, it._d.rotulo));
      it.addEventListener('pointerleave', hideTip);
      it.addEventListener('pointerdown', (e) => pegar(e, it));
      onContext(it, () => { hideTip(); if (!arrastando && it._d.menu) menuDock(it, it._d.menu()); });
      nos.set(chaveNo, it);
      it._novo = !primeira;
      if (!primeira && !chaveNo.startsWith('min-')) it.classList.add('entra');
    }
    it._d = d;
    it.classList.toggle('running', !!d.roda);
    it.setAttribute('aria-label', d.rotulo);
    if (it._v !== d.versao) { it._v = d.versao; const arte = it.querySelector('.dock-arte'); arte.replaceChildren(); if (typeof d.arte === 'string') arte.innerHTML = d.arte; else arte.append(d.arte); pintarExtras(it); }
    return it;
  };
  const divisor = (id) => {
    let s = nos.get(id);
    if (!s) { s = h('div.dock-sep', { 'data-id': id }); s.addEventListener('pointerdown', redimensionar); onContext(s, () => menuDock(s, menuDivisor())); nos.set(id, s); }
    return s;
  };

  const render = () => {
    if (arrastando) return;
    const pos = lado(), fixos = store.get('dockApps').filter((id) => apps.has(id));
    const abertos = [...new Set([...wm.windows.values()].map((w) => w.app))].filter((a) => !a.semDock).map((a) => a.id);
    const guardadas = store.get('dockMinNoIcone') ? [] : [...wm.windows.values()].filter((w) => w.state === 'minimized');
    // Tela estreita (celular em pé): só o que cabe com ícones de 34 px; o resto fica no Launchpad.
    const room = (pos === 'bottom' ? innerWidth : innerHeight - 40) - 24;
    const pastas = room > 520 ? store.get('dockPastas') : [];
    const fits = Math.floor(room / 38) - 1 - guardadas.length - pastas.length;
    let recentes = abertos.filter((id) => !fixos.includes(id)), ids = fixos;
    if (store.get('dockRecentes') && room > 900) recentes = [...recentes, ...appsRecentes().filter((id) => !fixos.includes(id) && !recentes.includes(id) && apps.get(id).launchpad !== false).slice(0, Math.max(0, 3 - recentes.length))];
    if (ids.length + recentes.length > fits) {
      const keep = new Set(['launchpad', 'busca', ...abertos, ...fixos].filter((id, i, a) => apps.has(id) && a.indexOf(id) === i).slice(0, Math.max(3, fits)));
      ids = ids.filter((id) => keep.has(id)); recentes = recentes.filter((id) => keep.has(id));
    }
    dock.className = `${pos}${store.get('dockAutohide') ? ' autohide' : ''}${dock.classList.contains('reveal') ? ' reveal' : ''}`;
    const app = (id) => {
      const a = apps.get(id), fixo = fixos.includes(id);
      return no(id, { id, rotulo: a.name, arte: appIcon(a.icon || id), versao: `${a.icon || id}${id === 'calendario' ? new Date().getDate() : ''}`, roda: abertos.includes(id), grupo: 'app', fixo, clique: () => activate(id), menu: () => menuApp(a, fixo) });
    };
    const ordem = [
      ...ids.map(app), ...(recentes.length ? [divisor('sep-recentes'), ...recentes.map(app)] : []), divisor('sep-fim'),
      ...pastas.map((c) => no(`pilha:${c.path}`, { id: c.path, rotulo: displayName(c.path), arte: artes.get(c.path)?.html || iconePasta(c.path), versao: artes.get(c.path)?.versao || 'pasta', grupo: 'pasta', fixo: true, clique: (it) => abrirPilha(it, c), menu: () => menuPilha(c) })),
      ...guardadas.map((w) => no(`min-${w.id}`, { rotulo: w.title || w.app.name, arte: minis.get(w.id) || appIcon(w.app.icon || w.app.id), versao: w.id, clique: (_, e) => wm.restore(w, { slow: e.shiftKey }), menu: () => [{ label: 'Abrir', action: () => wm.restore(w) }, { sep: true }, { label: 'Fechar', action: () => wm.close(w) }] })),
      no('lixeira', { rotulo: 'Lixeira', arte: appIcon('lixeira', cheia), versao: cheia, clique: () => abrirPasta(DIRS.trash), menu: () => [{ label: 'Abrir', action: () => abrirPasta(DIRS.trash) }, { sep: true }, { label: 'Esvaziar Lixeira…', disabled: !cheia, action: emptyTrash }] }),
    ];
    for (const [k, el] of nos) {
      if (ordem.includes(el)) continue;
      nos.delete(k);
      if (el._d && !k.startsWith('pilha:')) fecharVaga(trocarPorVaga(el)); else el.remove();
    }
    let ref = dock.firstChild;
    for (const el of ordem) {
      while (ref?.classList.contains('dk-vaga')) ref = ref.nextSibling;
      if (ref === el) ref = ref.nextSibling; else dock.insertBefore(el, ref);
    }
    for (const id of minis.keys()) if (!wm.windows.has(id)) minis.delete(id);
    applySizes();
    primeira = false;
  };

  const activate = (id) => {
    const app = apps.get(id);
    if (app.action) return app.action();
    const ws = wm.windowsOf(id);
    if (!ws.length) return launch(id);
    if (ws.some((w) => w.hidden)) wm.showApp(id);
    if (wm.desktopShown) wm.showDesktop(false);
    const here = wm.stack().filter((w) => w.app.id === id);
    if (wm.focused?.app.id === id && here.length) return undefined; // já é o app da frente
    if (here.length) return wm.focus(here[0]);
    const guardada = ws.find((w) => w.space === wm.current && w.state === 'minimized');
    return guardada ? wm.restore(guardada) : wm.restore(ws[0]);
  };
  sys.activate = activate;

  // ---------------------------------------------------------------- menus do Dock
  const menuDock = (el, itens) => {
    const r = (el.querySelector?.('.dock-arte') || el).getBoundingClientRect(), pos = lado();
    showMenu(itens, 0, 0, { owner: el });
    const m = openMenu.menu, s = m.getBoundingClientRect();
    m.style.left = `${clamp(pos === 'bottom' ? r.left + r.width / 2 - s.width / 2 : pos === 'left' ? r.right + 10 : r.left - s.width - 10, 4, Math.max(4, innerWidth - s.width - 4))}px`;
    m.style.top = `${clamp(pos === 'bottom' ? r.top - s.height - 10 : r.top + r.height / 2 - s.height / 2, 4, Math.max(4, innerHeight - s.height - 4))}px`;
  };
  const menuApp = (app, fixo) => {
    const ws = wm.windowsOf(app.id);
    return [
      ...ws.map((w) => ({ label: w.title || app.name, checked: w === wm.focused, action: () => wm.restore(w) })),
      ws.length ? { sep: true } : null,
      ...(app.dockMenu?.() || []),
      app.dockMenu ? { sep: true } : null,
      { label: 'Opções', submenu: [
        { label: 'Manter no Dock', checked: fixo, action: () => { const list = store.get('dockApps').filter((x) => x !== app.id); store.set('dockApps', fixo ? list : [...list, app.id]); } },
        ...wm.spaces.length > 1 && ws.length ? [{ sep: true }, ...wm.spaces.map((_, i) => ({ label: `Mover para a Mesa ${i + 1}`, action: () => ws.forEach((w) => wm.moveToSpace(w, i, false)) }))] : [],
      ] },
      { sep: true },
      ws.length ? { label: 'Mostrar Todas as Janelas', action: () => missionControl({ app: app.id }) } : null,
      ws.length ? (ws.every((w) => w.hidden) ? { label: 'Mostrar', action: () => activate(app.id) } : { label: 'Ocultar', action: () => wm.hideApp(app.id) }) : null,
      ws.length ? { label: 'Encerrar', action: () => quit(app.id) } : { label: 'Abrir', action: () => activate(app.id) },
    ];
  };
  const menuDivisor = () => [
    { label: store.get('dockAutohide') ? 'Desativar Ocultar' : 'Ativar Ocultar', action: () => store.set('dockAutohide', !store.get('dockAutohide')) },
    { label: store.get('dockMagnify') ? 'Desativar Ampliação' : 'Ativar Ampliação', action: () => store.set('dockMagnify', !store.get('dockMagnify')) },
    { label: 'Posição na Tela', submenu: [['left', 'Esquerda'], ['bottom', 'Embaixo'], ['right', 'Direita']].map(([v, label]) => ({ label, checked: lado() === v, action: () => store.set('dockPosition', v) })) },
    { label: 'Minimizar Usando', submenu: [['genio', 'Efeito Gênio'], ['escala', 'Efeito Escala']].map(([v, label]) => ({ label, checked: store.get('dockMinEfeito') === v, action: () => store.set('dockMinEfeito', v) })) },
    { sep: true }, { label: 'Ajustes do Dock…', action: () => launch('ajustes', { page: 'dock' }) },
  ];

  // ---------------------------------------------------------------- pastas como pilhas
  const mudarPasta = (c, novo) => store.set('dockPastas', store.get('dockPastas').map((x) => (x.path === c.path ? { ...x, ...novo } : x)));
  const menuPilha = (c) => [
    { header: 'Ordenar por' }, ...ORDENS.map(([v, label]) => ({ label, checked: c.ordem === v, action: () => mudarPasta(c, { ordem: v }) })), { sep: true },
    { header: 'Exibir como' }, ...[['pasta', 'Pasta'], ['pilha', 'Pilha']].map(([v, label]) => ({ label, checked: c.icone === v, action: () => mudarPasta(c, { icone: v }) })), { sep: true },
    { header: 'Ver conteúdo como' }, ...[['leque', 'Leque'], ['grade', 'Grade'], ['lista', 'Lista'], ['auto', 'Automático']].map(([v, label]) => ({ label, checked: c.ver === v, action: () => mudarPasta(c, { ver: v }) })), { sep: true },
    { label: 'Opções', submenu: [{ label: 'Remover do Dock', action: () => store.set('dockPastas', store.get('dockPastas').filter((x) => x.path !== c.path)) }] },
    { label: `Abrir “${displayName(c.path)}”`, action: () => abrirPasta(c.path) },
  ];
  const lerPastas = () => Promise.all(store.get('dockPastas').map(async (c) => {
    const itens = ordenar(await vfs.list(c.path), c.ordem);
    const topo = itens.slice(0, 3);
    const pilha = c.icone === 'pilha' && topo.length;
    artes.set(c.path, { versao: pilha ? topo.map((n) => n.path + n.mtime).join('|') : 'pasta', html: pilha ? `<div class="dk-pilha">${topo.reverse().map((n) => `<span>${fileIcon(comMini(n), kindOf(n))}</span>`).join('')}</div>` : iconePasta(c.path) });
  })).then(render).catch(() => {});
  const abrirItem = (n) => { closeMenu(); n.type === 'dir' ? abrirPasta(n.path) : openPath(n.path); };
  async function abrirPilha(it, c) {
    if (acabouDeFechar(it)) return;
    const tudo = await vfs.all(), filhos = (dir) => ordenar(tudo.filter((n) => parent(n.path) === dir && n.path !== '/'), c.ordem);
    const itens = filhos(c.path), pos = lado();
    const r = it.querySelector('.dock-arte').getBoundingClientRect(), cabem = Math.min(10, Math.floor((r.top - 84) / 60));
    const ver = c.ver === 'auto' ? (itens.length <= Math.min(8, cabem) ? 'leque' : 'grade') : c.ver;
    const abrirTudo = { label: 'Abrir em Arquivos', action: () => abrirPasta(c.path) };
    if (ver === 'lista') {
      const linha = (n, nivel) => ({ label: baseName(n.path), icon: fileIcon(comMini(n), kindOf(n)), ...(n.type === 'dir' && nivel < 3 ? { submenu: () => [...filhos(n.path).slice(0, 25).map((x) => linha(x, nivel + 1)), { sep: true }, { label: 'Abrir em Arquivos', action: () => abrirPasta(n.path) }] } : { action: () => abrirItem(n) }) });
      return menuDock(it, [...(itens.length ? itens.slice(0, 25).map((n) => linha(n, 0)) : [{ label: 'Pasta vazia', disabled: true }]), { sep: true }, abrirTudo]);
    }
    if (ver === 'leque' && pos === 'bottom') {
      const camada = h('div.dk-leque'), cx = r.left + r.width / 2, n = Math.min(itens.length, cabem);
      const linha = (i, icone, nome, fn, cls = '') => {
        const y = r.top - 14 - (i + 1) * 60, x = cx + (i + 1) ** 2 * 1.05;
        const el = h(`div.lq-item${cls}`, { role: 'button', style: { top: `${y}px`, right: `${innerWidth - x - 26}px`, '--dx': `${cx - x}px`, '--dy': `${r.top - y}px`, '--g': `${((i + 1) * 1.15).toFixed(1)}deg`, animationDelay: `${i * 14}ms` } }, h('span', nome), h('div', { html: icone }));
        el.addEventListener('click', fn);
        camada.append(el);
      };
      itens.slice(0, n).forEach((x, i) => linha(i, fileIcon(comMini(x), kindOf(x)), baseName(x.path), () => abrirItem(x)));
      linha(n, '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="20" fill="rgba(60,60,67,.72)" stroke="rgba(255,255,255,.5)"/><path d="M18 30l12-12M20.5 18H30v9.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>', itens.length > n ? `Mais ${itens.length - n} em Arquivos` : itens.length ? 'Abrir em Arquivos' : 'Pasta vazia: abrir em Arquivos', () => { closeMenu(); abrirTudo.action(); }, '.lq-abrir');
      return abrirPainel(camada, it);
    }
    const painel = h('div.menu.dk-grade');
    const mostrar = (dir) => {
      const l = filhos(dir), cols = clamp(Math.ceil(Math.sqrt(l.length * 1.6)), 3, compact() ? 3 : 6);
      painel.replaceChildren(
        h('div.dg-topo', dir === c.path ? null : h('button.tb-btn', { html: glyph('back'), title: 'Voltar', onclick: () => mostrar(parent(dir)) }), h('b', displayName(dir)), h('button.tb-btn', { html: glyph('share'), title: 'Abrir em Arquivos', onclick: () => { closeMenu(); abrirPasta(dir); } })),
        h('div.dg-itens', { style: { gridTemplateColumns: `repeat(${cols}, 92px)` } }, l.length ? l.map((n) => { const x = h('div.dg-item', { role: 'button' }, h('div', { html: fileIcon(comMini(n), kindOf(n)) }), h('span', baseName(n.path))); x.addEventListener('click', () => (n.type === 'dir' ? mostrar(n.path) : abrirItem(n))); return x; }) : h('p', 'Pasta vazia')));
      const s = painel.getBoundingClientRect(), x = clamp(pos === 'bottom' ? r.left + r.width / 2 - s.width / 2 : pos === 'left' ? r.right + 14 : r.left - s.width - 14, 6, Math.max(6, innerWidth - s.width - 6));
      Object.assign(painel.style, { left: `${x}px`, top: `${Math.max(30, pos === 'bottom' ? r.top - s.height - 16 : clamp(r.top + r.height / 2 - s.height / 2, 30, innerHeight - s.height - 10))}px` });
      painel.style.setProperty('--seta', `${r.left + r.width / 2 - x}px`);
      painel.classList.toggle('com-seta', pos === 'bottom');
    };
    abrirPainel(painel, it);
    return mostrar(c.path);
  }

  // ---------------------------------------------------------------- arrastar: mudar a ordem, fixar e remover
  const trocarPorVaga = (el) => { const v = h('div.dk-vaga', { style: { width: `${el.offsetWidth}px`, height: `${el.offsetHeight}px` } }); el.replaceWith(v); return v; };
  const fecharVaga = (v) => { const eixo = lado() === 'bottom' ? 'width' : 'height'; void v.offsetWidth; v.style[eixo] = '0px'; setTimeout(() => v.remove(), 200); };
  function pegar(e, it) {
    const { grupo } = it._d;
    if (e.button > 0 || !grupo) return;
    const sx = e.clientX, sy = e.clientY, t0 = performance.now(), toque = e.pointerType === 'touch', deitado = lado() === 'bottom';
    let f = null, vaga = null, idx = -2, fora = false, desistiu = false;
    const vizinhos = () => [...dock.children].filter((x) => x !== it && x._d?.grupo === grupo && x._d.fixo);
    const abrirVaga = (i, jaAberta) => {
      if (i === idx) return;
      idx = i;
      if (vaga) fecharVaga(vaga);
      vaga = null;
      if (i < 0) return;
      const l = vizinhos(), tam = sizes.base + 4;
      vaga = h('div.dk-vaga', { style: deitado ? { width: jaAberta ? `${tam}px` : '0px', height: '1px' } : { height: jaAberta ? `${tam}px` : '0px', width: '1px' } });
      if (l[i]) l[i].before(vaga); else if (l.length) ultimo(l).after(vaga); else nos.get('sep-fim')[grupo === 'app' ? 'before' : 'after'](vaga);
      if (!jaAberta) { void vaga.offsetWidth; vaga.style[deitado ? 'width' : 'height'] = `${tam}px`; }
    };
    wm.track(e, (ev) => {
      if (desistiu) return;
      const dist = Math.hypot(ev.clientX - sx, ev.clientY - sy);
      if (!f) {
        if (dist < (toque ? 10 : 6)) return;
        // No toque, é preciso segurar um instante: assim um deslize sem querer não muda o Dock.
        if (toque && performance.now() - t0 < 160) { desistiu = true; return; }
        arrastando = true; hideTip(); closeMenu();
        applySizes();
        f = h('div.dk-fantasma', { style: { width: `${sizes.base * 1.12}px`, height: `${sizes.base * 1.12}px` } }, it.querySelector('.dock-arte').cloneNode(true), h('span', 'Remover'));
        overlays().append(f);
        if (it._d.fixo) abrirVaga([...dock.children].filter((x) => x._d?.grupo === grupo && x._d.fixo).indexOf(it), true);
        it.classList.add('saindo');
      }
      Object.assign(f.style, { left: `${ev.clientX}px`, top: `${ev.clientY}px` });
      const r = dock.getBoundingClientRect(), longe = deitado ? r.top - ev.clientY : lado() === 'left' ? ev.clientX - r.right : r.left - ev.clientX;
      fora = longe > 64;
      f.classList.toggle('fora', fora && it._d.fixo);
      const l = vizinhos(), p = deitado ? ev.clientX : ev.clientY;
      const i = l.filter((x) => { const q = x.getBoundingClientRect(); return (deitado ? q.left + q.width / 2 : q.top + q.height / 2) < p; }).length;
      const fim = l.length ? ultimo(l).getBoundingClientRect() : r;
      const naArea = it._d.fixo || p < (deitado ? fim.right : fim.bottom) + sizes.base * 0.6;
      abrirVaga(fora || !naArea ? -1 : i);
    }, (ev) => {
      if (!f) return;
      soltouEm = performance.now();
      arrastando = false;
      const { id, fixo } = it._d, lista = store.get(grupo === 'app' ? 'dockApps' : 'dockPastas'), eu = (x) => (grupo === 'app' ? x : x.path) === id;
      const antes = vizinhos()[idx]?._d.id, vale = ev.type !== 'pointercancel';
      vaga?.remove(); f.remove();
      it.classList.remove('saindo');
      if (vale && fora && fixo) {
        if (!it._d.roda) { fumaca(ev.clientX, ev.clientY); it.remove(); nos.delete(it.dataset.id); }
        store.set(grupo === 'app' ? 'dockApps' : 'dockPastas', lista.filter((x) => !eu(x)));
      } else if (vale && idx >= 0) {
        const resto = lista.filter((x) => !eu(x)), item = lista.find(eu) || id, i = antes ? resto.findIndex((x) => (grupo === 'app' ? x : x.path) === antes) : resto.length;
        store.set(grupo === 'app' ? 'dockApps' : 'dockPastas', [...resto.slice(0, i), item, ...resto.slice(i)]);
      }
      render();
    });
  }
  function redimensionar(e) {
    if (e.button > 0) return;
    const ini = store.get('dockSize'), pos = lado(), sx = e.clientX, sy = e.clientY;
    let v = ini;
    document.body.classList.add('mudando-dock');
    wm.track(e, (ev) => { v = Math.round(clamp(ini + (pos === 'bottom' ? sy - ev.clientY : pos === 'left' ? ev.clientX - sx : sx - ev.clientX), 32, 72)); store.s.dockSize = v; applySizes(); },
      () => { document.body.classList.remove('mudando-dock'); store.s.dockSize = ini; store.set('dockSize', v); });
  }

  // ---------------------------------------------------------------- ampliação ao passar o mouse
  const applySizes = (mx = null, my = null) => {
    const pos = lado();
    const icons = $$('.dock-icon', dock);
    // O Dock encolhe para caber na tela (como no macOS).
    const room = (pos === 'bottom' ? innerWidth : innerHeight - 40) - 24 - $$('.dock-sep', dock).length * 11;
    const n = Math.max(1, icons.length), cabe = (sobra) => Math.max(22, Math.min(store.get('dockSize'), Math.floor((room - sobra) / n - 4 - 8 / n)));
    let base = cabe(0), max = Math.max(base, store.get('dockMagnifySize'));
    // Dock cheio: guarda espaço para a ampliação (uns 2,8 ícones), senão as pontas sairiam da tela.
    if (store.get('dockMagnify') && !isTouch && n * (base + 4) + 8 + 2.8 * (max - base) > room) { max = Math.min(max, base * 1.9); base = cabe(2.8 * (max - base)); }
    sizes.base = base; sizes.max = max;
    for (const ic of icons) {
      let s = base;
      if (mx != null && store.get('dockMagnify') && !isTouch && !arrastando) {
        const r = ic.getBoundingClientRect();
        const c = pos === 'bottom' ? r.left + r.width / 2 : r.top + r.height / 2;
        const d = Math.abs((pos === 'bottom' ? mx : my) - c);
        const range = base * 2.6;
        if (d < range) s = base + (max - base) * Math.cos((d / range) * Math.PI / 2) ** 1.4;
      }
      // Só o espaço ao longo do Dock cresce; a espessura da régua fica sempre no tamanho base.
      const px = `${Math.round(s)}px`;
      if (pos === 'bottom') { ic.style.width = px; ic.style.height = `${base}px`; } else { ic.style.height = px; ic.style.width = `${base}px`; }
      const art = ic.firstElementChild;
      if (art) { art.style.width = art.style.height = px; art.style.setProperty('--px', Math.round(s)); }
    }
  };
  let raf = 0;
  dock.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => applySizes(e.clientX, e.clientY));
  });
  dock.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); applySizes(); hideTip(); });

  // Ocultar automaticamente
  addEventListener('pointermove', (e) => {
    const auto = store.get('dockAutohide') || os().classList.contains('fullscreen-mode');
    if (!auto) return dock.classList.remove('reveal');
    const pos = lado();
    const near = pos === 'bottom' ? e.clientY > innerHeight - 6 : pos === 'left' ? e.clientX < 6 : e.clientX > innerWidth - 6;
    const r = dock.getBoundingClientRect();
    const inside = e.clientX >= r.left - 10 && e.clientX <= r.right + 10 && e.clientY >= r.top - 10 && e.clientY <= r.bottom + 10;
    if (near) dock.classList.add('reveal'); else if (!inside && !arrastando && !(openMenu?.owner && dock.contains(openMenu.owner))) dock.classList.remove('reveal');
  });

  // ---------------------------------------------------------------- arquivos soltos no Dock (da Mesa ou do app Arquivos)
  /** Solta arquivos sobre um item: Lixeira, pasta ou app. Devolve false quando o item não recebe arquivos. */
  sys.soltarNoDock = async (el, caminhos) => {
    const it = el?.closest?.('.dock-item'), d = it?._d;
    if (!d) return false;
    if (it.dataset.id === 'lixeira') for (const p of caminhos) await vfs.trash(p);
    else if (d.grupo === 'pasta') await moverPara(d.id, caminhos);
    else if (d.grupo === 'app') {
      for (const path of caminhos.slice(0, 5)) { const n = await vfs.get(path); if (n.type === 'dir' ? d.id === 'arquivos' : appsPara(n).includes(d.id)) launch(d.id, { path }); }
    } else return false;
    return true;
  };
  dock.addEventListener('dragover', (e) => { if (e.target.closest?.('.dock-item') && e.dataTransfer.types.includes('text/x-cais-path')) { e.preventDefault(); e.stopPropagation(); } });
  dock.addEventListener('drop', (e) => { const p = e.dataTransfer.getData('text/x-cais-path'); if (p) { e.preventDefault(); e.stopPropagation(); sys.soltarNoDock(e.target, [p]); } });

  // ---------------------------------------------------------------- progresso e selo no ícone de um app
  const pintarExtras = (it) => {
    const x = extras.get(it.dataset.id) || {}, arte = it.querySelector('.dock-arte');
    arte.querySelectorAll('.dk-prog, .dk-selo').forEach((y) => y.remove());
    if (x.progresso != null) arte.append(h('div.dk-prog', h('i', { style: { width: `${clamp(x.progresso, 0, 1) * 100}%` } })));
    if (x.selo) arte.append(h('div.dk-selo', x.selo));
  };
  const extra = (id, novo) => { extras.set(id, { ...extras.get(id), ...novo }); const it = nos.get(id); if (it) pintarExtras(it); };
  sys.dockProgresso = (id, valor) => extra(id, { progresso: valor });   // 0 a 1; null tira a barra
  sys.dockSelo = (id, texto) => extra(id, { selo: texto });             // texto curto; vazio tira o selo

  let rzT = 0;
  addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { render(); wm.windows.forEach((w) => wm.fitIntoArea(w)); }, 150); });
  wm.dockTarget = (win) => {
    const el = nos.get(`min-${win.id}`) || nos.get(win.app.id) || dock, alvo = el.querySelector('.dock-icon') || el;
    dock.classList.add('no-anim');
    const r = alvo.getBoundingClientRect();
    dock.classList.remove('no-anim');
    if (el._novo && el.dataset.id.startsWith('min-')) { // lugar recém-criado: abre espaço enquanto a janela desce
      el._novo = false;
      alvo.animate([{ [lado() === 'bottom' ? 'width' : 'height']: '0px' }, {}], { duration: 260, easing: 'ease-out' });
      alvo.firstChild.animate([{ opacity: 0 }, { opacity: 0, offset: 0.85 }, { opacity: 1 }], { duration: 520 });
    }
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: Math.min(r.width, r.height) * 0.86 };
  };
  sys.bounce = (id) => {
    const el = nos.get(id);
    if (!el || store.get('_noBounce')) return;
    el.classList.remove('bounce'); void el.offsetWidth; el.classList.add('bounce');
    setTimeout(() => el.classList.remove('bounce'), 1400);
  };
  wm.on('minimize', (w) => { if (!store.get('dockMinNoIcone')) minis.set(w.id, miniatura(w)); });
  wm.on('change', render);
  const verLixo = () => vfs.list(DIRS.trash).then((t) => { if (cheia !== t.length > 0) { cheia = t.length > 0; render(); } });
  vfs.on('change', (d) => { if (d === DIRS.trash) verLixo(); if (store.get('dockPastas').some((c) => c.path === d)) lerPastas(); });
  store.on('change', (k) => { if (!k.startsWith('dock')) return; if (k === 'dockPastas') lerPastas(); render(); wm.windows.forEach((w) => wm.fitIntoArea(w)); });
  render(); verLixo(); lerPastas();
}
/** Nuvenzinha de quando um ícone sai do Dock. */
function fumaca(x, y) {
  const f = h('div.dk-fumaca', { style: { left: `${x}px`, top: `${y}px` } }, ...Array.from({ length: 9 }, (_, i) => h('i', { style: { '--a': `${i * 40 + 12}deg`, '--d': `${14 + (i % 3) * 8}px`, '--t': `${20 + (i % 4) * 7}px` } })));
  overlays().append(f);
  setTimeout(() => f.remove(), 520);
}

async function emptyTrash() {
  const n = (await vfs.list(DIRS.trash)).length;
  if (!n) return;
  if (!await perguntar('Apagar para sempre os itens da Lixeira?', `${n === 1 ? 'Um item será apagado' : `${n} itens serão apagados`}. Não dá para desfazer.`, 'Esvaziar Lixeira', appIcon('lixeira', true), { perigo: true })) return;
  await vfs.emptyTrash();
  notify('Lixeira', 'A Lixeira foi esvaziada.', 'arquivos');
}
sys.emptyTrash = emptyTrash;

// ================================================================= Mesa: ícones, pilhas, seleção e arquivos
const ESCRITORIO = { Documentos: ['cdoc', 'docx', 'doc', 'odt', 'rtf', 'txt', 'md'], Planilhas: ['cplan', 'xlsx', 'xls', 'ods', 'csv', 'tsv'], Apresentações: ['capr', 'pptx', 'ppt', 'odp', 'key'] };
const donoDe = (n) => [...apps.values()].find((a) => a.exts?.includes(ext(n.path)));
function tipoDe(n) {
  if (n.type === 'dir') return 'Pasta';
  const esc = Object.entries(ESCRITORIO).find(([, l]) => l.includes(ext(n.path)));
  return { image: 'Imagens', pdf: 'PDFs', video: 'Filmes', audio: 'Áudios' }[kindOf(n)] || esc?.[0] || (donoDe(n) ? 'Projetos' : kindOf(n) === 'text' ? 'Documentos' : 'Outros');
}
const SINGULAR = { Imagens: 'Imagem', PDFs: 'Documento', Filmes: 'Filme', Áudios: 'Áudio', Documentos: 'Documento', Planilhas: 'Planilha', Apresentações: 'Apresentação', Projetos: 'Documento', Outros: 'Arquivo' };
const nomeTipo = (n) => { const d = n.type !== 'dir' && donoDe(n); return d ? `Documento do ${d.name}` : `${SINGULAR[tipoDe(n)] || tipoDe(n)}${n.type === 'dir' || !ext(n.path) ? '' : ` ${ext(n.path).toUpperCase()}`}`; };
const periodoDe = (t) => { const d = Math.floor((new Date().setHours(24, 0, 0, 0) - t) / 864e5); return d < 1 ? 'Hoje' : d < 2 ? 'Ontem' : d < 8 ? 'Últimos 7 dias' : d < 31 ? 'Últimos 30 dias' : 'Anteriores'; };
/** Apps que abrem um arquivo; o primeiro é o padrão. */
function appsPara(n) {
  const k = kindOf(n), t = tipoDe(n), e = ext(n.path);
  const ids = [donoDe(n)?.id, t === 'Documentos' && ['cdoc', 'docx'].includes(e) && 'documentos', t === 'Planilhas' && 'planilhas', t === 'Apresentações' && ['capr', 'pptx'].includes(e) && 'apresentacoes', k === 'image' && 'visualizador', k === 'image' && 'fotos', k === 'pdf' && 'pdf', ['video', 'audio'].includes(k) && 'video', k === 'text' && 'editor', e === 'txt' && 'documentos'];
  return [...new Set(ids)].filter((id) => id && apps.has(id));
}
/** Move itens para uma pasta, com nome livre quando já existe outro igual. Devolve os caminhos novos. */
async function moverPara(dir, caminhos) {
  const novos = [];
  for (const p of caminhos) {
    if (parent(p) === dir || dir === p || dir.startsWith(`${p}/`)) continue;
    try { novos.push(await vfs.move(p, await vfs.uniqueName(dir, baseName(p)))); } catch (e) { notify('Arquivos', e.message, 'arquivos'); }
  }
  return novos;
}
async function duplicar(p) {
  const n = await vfs.get(p), nome = baseName(p), i = n.type === 'file' ? nome.lastIndexOf('.') : -1;
  const novo = await vfs.uniqueName(parent(p), i > 0 ? `${nome.slice(0, i)} cópia${nome.slice(i)}` : `${nome} cópia`);
  if (n.type === 'file') return vfs.writeFile(novo, n.blob, n.mime);
  for (const x of (await vfs.all()).filter((y) => y.path === p || y.path.startsWith(`${p}/`)).sort((a, b) => a.path.length - b.path.length)) await vfs.put({ ...x, path: novo + x.path.slice(p.length) });
  vfs.emit('change', parent(p));
  return novo;
}
const espiar = (caminhos, i = 0) => import('./quicklook.js').then((m) => m.quickLook(caminhos, i)).catch(() => {});
export async function renamePrompt(path) {
  const old = baseName(path);
  const nn = await dialogo({ titulo: 'Renomear', texto: `Novo nome para “${old}”:`, icone: appIcon('arquivos'), campo: { valor: old }, botoes: [CANCELAR, { label: 'Renomear', valor: true, padrao: true }] });
  if (nn && nn !== old) await renomearPara(path, nn);
}
async function renomearPara(path, nome) {
  if (nome.includes('/')) return notify('Renomear', 'O nome não pode ter barra (/).', 'arquivos');
  try { return await vfs.move(path, join(parent(path), nome)); } catch (e) { return notify('Renomear', e.message, 'arquivos'); }
}

function buildDesktop() {
  const box = document.getElementById('desktop-icons'), papel = document.getElementById('wallpaper'), o = os();
  let itens = [], sel = new Set(), abertas = new Set(), celulas = [], editando = null, pos = appData.get('mesaPos', {}) || {};
  const salvarPos = () => appData.set('mesaPos', pos);
  const naMesa = (p) => parent(p) === DIRS.desktop;
  const icone = (p) => $$('.desk-icon', box).find((x) => x.dataset.path === p);
  const nosSel = () => itens.filter((n) => sel.has(n.path));
  const pintarSel = () => $$('.desk-icon', box).forEach((x) => x.classList.toggle('sel', sel.has(x.dataset.path)));
  const selecionar = (caminhos) => { sel = new Set(caminhos); pintarSel(); };

  // ---------------------------------------------------------------- grade: coluna 0 é a da direita
  const medidas = () => {
    const a = wm.area(), t = store.get('mesaIcone'), f = store.get('mesaTexto'), e = [4, 14, 30][store.get('mesaEspaco')] ?? 14;
    const w = Math.max(88, t + 36) + e, hh = Math.round(t + f * 2.7 + 14 + (store.get('mesaInfo') ? f + 3 : 0) + e * 0.5);
    return { w, hh, dir: a.x + a.w - 8, topo: a.y + 10, cols: Math.max(1, Math.floor((a.w - 10) / w)), lins: Math.max(1, Math.floor((a.h - 14) / hh)) };
  };
  const celulaEm = (x, y, m) => ({ c: clamp(Math.floor((m.dir - x) / m.w), 0, m.cols - 1), l: clamp(Math.floor((y - m.topo) / m.hh), 0, m.lins - 1) });
  const livrePerto = (alvo, usadas, m) => {
    let melhor = alvo, d = Infinity;
    for (let c = 0; c < m.cols; c++) for (let l = 0; l < m.lins; l++) { const dist = Math.hypot(c - alvo.c, l - alvo.l); if (dist < d && !usadas.has(`${c},${l}`)) { melhor = { c, l }; d = dist; } }
    return melhor;
  };
  /** Monta a lista do que aparece (arquivos e pilhas) e a célula de cada um. */
  const distribuir = () => {
    const m = medidas(), usadas = new Set(), ordem = store.get('mesaOrdem');
    let lista;
    if (store.get('mesaPilhas')) {
      const por = store.get('mesaGrupo') === 'data' ? (n) => periodoDe(n.mtime) : (n) => (n.type === 'dir' ? '' : tipoDe(n)), grupos = new Map();
      for (const n of ordenar(itens, 'data')) { const g = por(n); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push(n); }
      const nomes = [...grupos.keys()].filter(Boolean);
      if (store.get('mesaGrupo') !== 'data') nomes.sort((a, b) => a.localeCompare(b, 'pt-BR'));
      lista = nomes.flatMap((g) => { const l = grupos.get(g); return l.length < 2 ? l : [{ pilha: g, itens: l }, ...(abertas.has(g) ? l : [])]; }).concat(ordenar(grupos.get('') || [], 'nome'));
    } else lista = ordem === 'nada' ? itens : ordenar(itens, ordem);
    const livre = () => { for (let c = 0; ; c++) for (let l = 0; l < m.lins; l++) if (!usadas.has(`${c},${l}`)) return { c, l }; };
    const por = (n, cel) => { usadas.add(`${cel.c},${cel.l}`); return { n, ...cel }; };
    if (store.get('mesaPilhas') || ordem !== 'nada') celulas = lista.map((n) => por(n, livre()));
    else {
      const com = lista.filter((n) => { const p = pos[n.path]; return p && p.c < m.cols && p.l < m.lins; }), sem = lista.filter((n) => !com.includes(n));
      celulas = com.map((n) => por(n, usadas.has(`${pos[n.path].c},${pos[n.path].l}`) ? livrePerto(pos[n.path], usadas, m) : pos[n.path]));
      celulas.push(...sem.map((n) => por(n, livre())));
      // Quem ainda não tinha lugar ganha um fixo: um arquivo novo não empurra os outros.
      const novas = sem.filter((n) => !pos[n.path]);
      if (novas.length) { for (const x of celulas) if (novas.includes(x.n)) pos[x.n.path] = { c: x.c, l: x.l }; for (const p of Object.keys(pos)) if (!itens.some((n) => n.path === p)) delete pos[p]; salvarPos(); }
    }
    return m;
  };
  const render = async () => {
    if (editando) return; // redesenha quando o nome for confirmado
    box.hidden = !store.get('showDesktopIcons');
    itens = await vfs.list(DIRS.desktop);
    if (editando) return;
    sel = new Set([...sel].filter((p) => itens.some((n) => n.path === p)));
    const m = distribuir(), antes = new Map($$('.desk-icon', box).map((x) => [x._chave, x]));
    box.style.setProperty('--di', `${store.get('mesaIcone')}px`);
    box.style.setProperty('--dt', `${store.get('mesaTexto')}px`);
    const els = celulas.map(({ n, c, l }) => {
      const k = n.pilha ? `*${n.pilha}` : n.path, versao = `${n.mtime}${store.get('mesaPrevia')}${store.get('mesaInfo')}`, velho = antes.get(k);
      // O mesmo arquivo continua com o mesmo elemento: a miniatura não pisca.
      const el = !n.pilha && n.type === 'file' && velho?._versao === versao ? velho : n.pilha ? elPilha(n) : elArquivo(n);
      Object.assign(el, { _chave: k, _versao: versao, _lugar: `left:${m.dir - (c + 1) * m.w}px;top:${m.topo + l * m.hh}px;width:${m.w}px` });
      el.style.cssText = velho?.style.cssText || el._lugar;
      return el;
    });
    box.replaceChildren(...els);
    void box.offsetWidth;
    els.forEach((el) => { el.style.cssText = el._lugar; });
    pintarSel();
  };
  const infoDe = (n) => { if (!store.get('mesaInfo')) return null; const i = h('div.di-info', n.type === 'dir' ? '' : fmtBytes(n.size)); if (n.type === 'dir') vfs.list(n.path).then((l) => { i.textContent = `${l.length} ${l.length === 1 ? 'item' : 'itens'}`; }); return i; };
  const imagem = (n) => fileIcon(store.get('mesaPrevia') ? comMini(n) : { ...n, _thumb: null }, kindOf(n));
  const elArquivo = (n) => {
    const el = h('div.desk-icon', { 'data-path': n.path }, h('div.di-img', { html: imagem(n) }), h('div.di-name', h('span', baseName(n.path))), infoDe(n));
    if (n.type === 'dir') el.dataset.dir = '1';
    el.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.di-edit')) return;
      e.stopPropagation();
      wm.blurAll();
      const junta = e.shiftKey || e.metaKey || e.ctrlKey, tinha = sel.has(n.path);
      if (junta && e.button === 0) { tinha ? sel.delete(n.path) : sel.add(n.path); pintarSel(); } else if (!tinha) selecionar([n.path]);
      if (e.button === 0) arrastar(e, n, () => { if (!junta && tinha) selecionar([n.path]); });
    });
    onDoubleTap(el, () => { if (!editando) openPath(n.path); });
    onContext(el, (e) => { if (!sel.has(n.path)) selecionar([n.path]); showMenu(menuItem(), e.clientX, e.clientY); });
    return el;
  };
  const elPilha = (g) => {
    const on = abertas.has(g.pilha);
    const el = h(`div.desk-icon.ms-pilha${on ? '.aberta' : ''}`, { role: 'button', 'aria-expanded': String(on) }, h('div.di-img', on ? h('i', { html: glyph('forward') }) : g.itens.slice(0, 3).reverse().map((n) => h('span', { html: imagem(n) }))), h('div.di-name', h('span', g.pilha)), store.get('mesaInfo') ? h('div.di-info', `${g.itens.length} itens`) : null);
    el.addEventListener('pointerdown', (e) => e.stopPropagation());
    el.addEventListener('click', () => { on ? abertas.delete(g.pilha) : abertas.add(g.pilha); render(); });
    onContext(el, (e) => showMenu([{ label: on ? 'Fechar Pilha' : 'Abrir Pilha', action: () => el.click() }, { sep: true }, { label: `Nova Pasta com os ${g.itens.length} Itens`, action: () => novaPasta(g.itens.map((n) => n.path), g.pilha) }, { label: `Mover ${g.itens.length} Itens para a Lixeira`, action: () => lixo(g.itens.map((n) => n.path)) }], e.clientX, e.clientY));
    return el;
  };

  // ---------------------------------------------------------------- arrastar ícones e laço de seleção
  const arrastar = (e, n, clique) => {
    const sx = e.clientX, sy = e.clientY;
    let f = null, alvo = null;
    wm.track(e, (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!f) {
        if (Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 10 : 5)) return;
        const els = $$('.desk-icon.sel', box);
        f = h('div.ms-fantasma', ...els.map((x) => { const c = x.cloneNode(true); c.style.cssText = x.style.cssText; return c; }), els.length > 1 ? h('b', { style: { left: `${sx + 10}px`, top: `${sy + 10}px` } }, els.length) : null);
        o.append(f);
        els.forEach((x) => x.classList.add('indo'));
      }
      f.style.transform = `translate(${dx}px, ${dy}px)`;
      alvo?.classList.remove('alvo');
      const sob = document.elementFromPoint(ev.clientX, ev.clientY);
      alvo = sob?.closest('.desk-icon[data-dir], .dock-item, .window');
      if (alvo?.dataset.path && sel.has(alvo.dataset.path)) alvo = null;
      if (alvo && !alvo.classList.contains('window')) alvo.classList.add('alvo');
    }, async (ev) => {
      if (!f) return clique();
      const caminhos = [...sel], m = medidas();
      f.remove(); alvo?.classList.remove('alvo');
      $$('.desk-icon.indo', box).forEach((x) => x.classList.remove('indo'));
      if (ev.type === 'pointercancel') return undefined;
      if (alvo?.dataset.dir) return moverPara(alvo.dataset.path, caminhos);
      if (alvo?.classList.contains('dock-item')) return sys.soltarNoDock(alvo, caminhos);
      if (alvo) return soltarNaJanela(document.elementFromPoint(ev.clientX, ev.clientY), caminhos, ev);
      if (store.get('mesaPilhas')) return undefined;
      // Solto na Mesa: vai para a célula livre mais próxima. Se a Mesa estava em ordem automática, ela passa a ser livre.
      for (const x of celulas) pos[x.n.path] = { c: x.c, l: x.l };
      const usadas = new Set(celulas.filter((x) => !sel.has(x.n.path)).map((x) => `${x.c},${x.l}`));
      for (const x of celulas.filter((y) => sel.has(y.n.path))) {
        const cel = livrePerto(celulaEm(m.dir - (x.c + 0.5) * m.w + ev.clientX - sx, m.topo + (x.l + 0.5) * m.hh + ev.clientY - sy, m), usadas, m);
        pos[x.n.path] = cel; usadas.add(`${cel.c},${cel.l}`);
      }
      salvarPos();
      store.set('mesaOrdem', 'nada');
      return render();
    });
  };
  /** Entrega arquivos a uma janela como se viessem de um arrastar comum (o app Arquivos e os outros já sabem receber). */
  const soltarNaJanela = async (el, caminhos, { clientX, clientY }) => {
    for (const p of caminhos) {
      const n = await vfs.get(p), dt = new DataTransfer();
      dt.setData('text/x-cais-path', p);
      if (n?.blob) dt.items.add(new File([n.blob], baseName(p), { type: n.mime }));
      el.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX, clientY }));
    }
  };
  papel.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const base = e.shiftKey || e.metaKey ? new Set(sel) : new Set(), sx = e.clientX, sy = e.clientY;
    selecionar(base);
    let laco = null;
    wm.track(e, (ev) => {
      if (!laco) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return; laco = h('div.ms-laco'); papel.after(laco); }
      const x = Math.min(sx, ev.clientX), y = Math.min(sy, ev.clientY), w = Math.abs(ev.clientX - sx), hh = Math.abs(ev.clientY - sy);
      Object.assign(laco.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${hh}px` });
      sel = new Set(base);
      $$('.desk-icon[data-path]', box).forEach((el) => { const r = el.querySelector('.di-img').getBoundingClientRect(); if (r.left < x + w && r.right > x && r.top < y + hh && r.bottom + 14 > y) sel.add(el.dataset.path); });
      pintarSel();
    }, () => {
      if (laco) laco.remove();
      else if (wm.desktopShown && !o.classList.contains('editando-widgets')) wm.showDesktop(false);
      else if (store.get('mesaClique') && e.pointerType !== 'touch') wm.showDesktop(true);
    });
  });

  // ---------------------------------------------------------------- ações e menus
  const lixo = async (caminhos) => { for (const p of caminhos) await vfs.trash(p); };
  const novaPasta = async (dentro = [], nome = 'pasta sem título') => {
    const p = await vfs.mkdir(await vfs.uniqueName(DIRS.desktop, nome));
    if (dentro.length) await moverPara(p, dentro);
    await render();
    selecionar([p]);
    renomear(p);
  };
  const importar = async () => { const fs = await pickFiles(); if (fs.length) await importarComBarra(fs); };
  const renomear = (p) => {
    const el = icone(p);
    if (!el || editando) return;
    const nome = baseName(p), campo = h('textarea.di-edit', { rows: 1, spellcheck: false, 'aria-label': 'Novo nome' });
    const medir = () => { campo.style.height = '0'; campo.style.height = `${campo.scrollHeight}px`; };
    const fim = async (salvar) => {
      if (editando !== p) return;
      const novo = campo.value.replace(/\n/g, ' ').trim();
      editando = null;
      el.querySelector('.di-name').replaceChildren(h('span', nome));
      let destino = p;
      if (salvar && novo && novo !== nome) {
        const dest = join(DIRS.desktop, novo);
        if (pos[p] && !novo.includes('/') && !await vfs.exists(dest)) pos[dest] = pos[p]; // continua no mesmo lugar da Mesa
        destino = await renomearPara(p, novo) || p;
        salvarPos();
      }
      await render();
      selecionar([destino]);
    };
    editando = p;
    campo.value = nome;
    el.querySelector('.di-name').replaceChildren(campo);
    campo.addEventListener('input', medir);
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fim(e.key === 'Enter'); } });
    campo.addEventListener('blur', () => fim(true));
    medir();
    campo.focus();
    const i = itens.find((n) => n.path === p)?.type === 'file' ? nome.lastIndexOf('.') : -1;
    campo.setSelectionRange(0, i > 0 ? i : nome.length);
  };
  const menuItem = () => {
    const l = nosSel(), n = l[0], varios = l.length > 1, so = !varios && n, nome = so ? `“${baseName(n.path)}”` : `${l.length} Itens`;
    if (!n) return [];
    const com = so && n.type === 'file' ? appsPara(n) : [];
    return [
      { label: 'Abrir', action: () => l.forEach((x) => openPath(x.path)) },
      com.length ? { label: 'Abrir com', submenu: com.map((id, i) => ({ label: `${apps.get(id).name}${i ? '' : ' (padrão)'}`, icon: appIcon(apps.get(id).icon || id), action: () => launch(id, { path: n.path }) })) } : null,
      { sep: true },
      { label: varios ? `Mover ${nome} para a Lixeira` : 'Mover para a Lixeira', shortcut: '⌥⌫', action: () => lixo(l.map((x) => x.path)) },
      { sep: true },
      { label: 'Obter Informações', shortcut: '⌥I', action: () => l.slice(0, 6).forEach((x) => launch('info', { path: x.path })) },
      so ? { label: 'Renomear', shortcut: '↩', action: () => renomear(n.path) } : null,
      { label: 'Duplicar', shortcut: '⌥D', action: async () => { for (const x of l) await duplicar(x.path); } },
      { label: `Visualizar ${nome}`, shortcut: 'espaço', action: () => espiar(l.map((x) => x.path)) },
      varios ? { label: `Nova Pasta com a Seleção (${nome})`, action: () => novaPasta(l.map((x) => x.path), 'Nova Pasta com Itens') } : null,
      { sep: true },
      l.some((x) => x.blob) ? { label: so ? 'Salvar uma Cópia…' : 'Salvar Cópias…', action: () => sys.salvarVarios(l, { win: null }) } : null,
      so && n.blob && navigator.canShare?.({ files: [new File([n.blob], baseName(n.path), { type: n.mime })] }) ? { label: 'Compartilhar…', action: () => navigator.share({ files: [new File([n.blob], baseName(n.path), { type: n.mime })] }).catch(() => {}) } : null,
    ];
  };
  const limpar = (por) => {
    const m = medidas(), lista = por ? ordenar(itens, por) : [...celulas].sort((a, b) => a.c - b.c || a.l - b.l).map((x) => x.n);
    pos = Object.fromEntries(lista.filter((n) => n.path).map((n, i) => [n.path, { c: Math.floor(i / m.lins), l: i % m.lins }]));
    salvarPos(); store.set('mesaOrdem', 'nada'); render();
  };
  const menuOrdem = () => (store.get('mesaPilhas')
    ? [{ label: 'Agrupar Pilhas por', submenu: [['tipo', 'Tipo'], ['data', 'Data de Modificação']].map(([v, label]) => ({ label, checked: store.get('mesaGrupo') === v, action: () => store.set('mesaGrupo', v) })) }]
    : [{ label: 'Ordenar por', submenu: [{ label: 'Nenhum', checked: store.get('mesaOrdem') === 'nada', action: () => store.set('mesaOrdem', 'nada') }, { sep: true }, ...ORDENS.map(([v, label]) => ({ label, checked: store.get('mesaOrdem') === v, action: () => store.set('mesaOrdem', v) }))] },
      { label: 'Limpar', disabled: store.get('mesaOrdem') !== 'nada', action: () => limpar() },
      { label: 'Limpar por', submenu: ORDENS.map(([v, label]) => ({ label, action: () => limpar(v) })) }]);
  const menuVisualizar = () => [{ label: 'Usar Pilhas', checked: store.get('mesaPilhas'), action: () => store.set('mesaPilhas', !store.get('mesaPilhas')) }, ...menuOrdem(), { label: 'Mostrar Opções de Visualização', action: () => launch('opcoes-mesa') }, { sep: true }, { label: 'Mostrar Ícones na Mesa', checked: store.get('showDesktopIcons'), action: () => store.set('showDesktopIcons', !store.get('showDesktopIcons')) }, { label: 'Editar Widgets…', action: () => editarWidgets() }, { sep: true }, { label: 'Mostrar Todas as Janelas', shortcut: '⌃↑', action: () => missionControl() }];
  onContext(papel, (e) => showMenu([
    { label: 'Nova Pasta', action: () => novaPasta() },
    { label: 'Importar Arquivos…', action: importar },
    { sep: true },
    { label: 'Obter Informações', action: () => launch('info', { path: DIRS.desktop }) },
    { label: 'Alterar Papel de Parede…', action: () => launch('ajustes', { page: 'papel' }) },
    { label: 'Editar Widgets…', action: () => editarWidgets() },
    { sep: true },
    ...menuVisualizar().filter((i) => !['Editar Widgets…', 'Mostrar Todas as Janelas'].includes(i.label)),
  ], e.clientX, e.clientY));

  /** Teclas quando nenhuma janela está ativa, como no Finder. Devolve true se usou a tecla. */
  const tecla = (e) => {
    const k = e.key, atalho = e.metaKey || e.altKey, um = sel.size === 1 ? [...sel][0] : null, todos = $$('.desk-icon[data-path]', box).map((x) => x.dataset.path);
    if (box.hidden || editando) return false;
    if (atalho && !e.ctrlKey) {
      const faz = { KeyA: () => selecionar(todos), KeyI: () => ([...sel].slice(0, 6).forEach((p) => launch('info', { path: p })), sel.size || launch('info', { path: DIRS.desktop })), KeyD: () => nosSel().forEach((n) => duplicar(n.path)), KeyO: () => sel.forEach((p) => openPath(p)), ArrowDown: () => sel.forEach((p) => openPath(p)), Backspace: () => lixo([...sel]), Delete: () => lixo([...sel]) }[e.code || k];
      if (!faz) return false;
      faz();
      return true;
    }
    if (e.ctrlKey) return false;
    if (k === 'Enter' && um) renomear(um);
    else if (k === ' ' && sel.size) espiar([...sel]);
    else if (k === 'Escape' && sel.size) selecionar([]);
    else if (/^Arrow/.test(k) && todos.length) {
      const r = (p) => { const q = icone(p).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + q.height / 2 }; };
      const de = sel.size ? r(ultimo([...sel])) : null, [dx, dy] = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
      const alvo = !de ? todos[0] : todos.map((p) => { const q = r(p), ao = (q.x - de.x) * dx + (q.y - de.y) * dy, la = Math.abs((q.x - de.x) * dy) + Math.abs((q.y - de.y) * dx); return { p, ao, custo: ao + la * 2.5 }; }).filter((x) => x.ao > 4).sort((a, b) => a.custo - b.custo)[0]?.p;
      if (alvo) selecionar(e.shiftKey ? [...sel, alvo] : [alvo]);
    } else if (k.length === 1 && k !== ' ' && todos.length) {
      tecla.txt = performance.now() - (tecla.t || 0) < 800 ? tecla.txt + chave(k) : chave(k); tecla.t = performance.now();
      const p = todos.find((x) => chave(baseName(x)).startsWith(tecla.txt));
      if (p) selecionar([p]);
    } else return false;
    return true;
  };
  sys.mesa = { tecla, menuVisualizar, render, selecionarTudo: () => selecionar(itens.map((n) => n.path)), menuArquivo: () => [
    { label: 'Nova Janela de Arquivos', shortcut: '⌥N', action: () => launch('arquivos') },
    { label: 'Nova Pasta', action: () => novaPasta() },
    { label: 'Importar Arquivos…', action: importar },
    sel.size ? { sep: true } : null, ...(sel.size ? menuItem() : []),
  ] };

  vfs.on('change', (d) => { if (d === DIRS.desktop) render(); });
  store.on('change', (k) => { if (k === 'showDesktopIcons' || /^mesa(Pilhas|Grupo|Ordem|Icone|Espaco|Texto|Info|Previa)$/.test(k) || /^dock(Position|Autohide|Size)$/.test(k)) render(); });
  let t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(render, 220); });
  render();

  // ---------------------------------------------------------------- arquivos que chegam: do computador ou do app Arquivos
  const importarComBarra = async (arquivos, x, y) => {
    const novos = [];
    for (const f of arquivos) { sys.dockProgresso('arquivos', novos.length / arquivos.length); novos.push(...await vfs.importFiles(DIRS.desktop, [f])); }
    sys.dockProgresso('arquivos', null);
    if (x != null) porEm(novos, x, y);
    notify('Arquivos importados', `${novos.length} ${novos.length === 1 ? 'item foi copiado' : 'itens foram copiados'} para a Mesa.`, 'arquivos');
  };
  const porEm = (caminhos, x, y) => {
    const m = medidas(), usadas = new Set(celulas.filter((c) => !caminhos.includes(c.n.path)).map((c) => `${c.c},${c.l}`));
    for (const p of caminhos) { pos[p] = livrePerto(celulaEm(x, y, m), usadas, m); usadas.add(`${pos[p].c},${pos[p].l}`); }
    salvarPos(); render();
  };
  const vazio = (e) => !e.target.closest?.('.window, .menu, #dock, #menubar');
  o.addEventListener('dragover', (e) => {
    const t2 = e.dataTransfer?.types || [];
    if (t2.includes('text/x-cais-path') ? vazio(e) : t2.includes('Files')) { e.preventDefault(); o.classList.add('drop-target'); } else o.classList.remove('drop-target');
  });
  o.addEventListener('dragleave', (e) => { if (e.target === o || !o.contains(e.relatedTarget)) o.classList.remove('drop-target'); });
  o.addEventListener('drop', async (e) => {
    o.classList.remove('drop-target');
    const interno = e.dataTransfer?.getData('text/x-cais-path');
    if (interno) {
      if (!vazio(e)) return;
      e.preventDefault();
      const pasta = e.target.closest?.('.desk-icon[data-dir]')?.dataset.path;
      if (pasta) await moverPara(pasta, [interno]); else if (!naMesa(interno)) porEm(await moverPara(DIRS.desktop, [interno]), e.clientX, e.clientY);
      return;
    }
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    await importarComBarra([...e.dataTransfer.files], vazio(e) ? e.clientX : null, e.clientY);
  });
}

// ================================================================= papel de parede e aparência
function applyAppearance() {
  const o = os();
  const pref = store.get('appearance');
  const dark = pref === 'escuro' || (pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  o.dataset.theme = dark ? 'dark' : 'light';
  const acc = store.get('accent');
  o.style.setProperty('--accent', acc);
  const n = parseInt(acc.slice(1), 16);
  o.style.setProperty('--accent-rgb', `${n >> 16}, ${(n >> 8) & 255}, ${n & 255}`);
  const wp = store.get('wallpaper');
  const bg = wp === 'custom' && store.get('wallpaperCustom') ? `url(${store.get('wallpaperCustom')})` : (WALLPAPERS.find((w) => w.id === wp) || WALLPAPERS[0])[dark ? 'dark' : 'light'];
  document.getElementById('wallpaper').style.backgroundImage = bg;
  o.classList.toggle('no-blur', store.get('reduceTransparency'));
  o.classList.toggle('mb-transparente', store.get('menubarTransparente') && !store.get('reduceTransparency'));
  document.querySelector('meta[name=theme-color]').content = dark ? '#1c1c1e' : '#f2f2f7';
  aplicarTela();
  coresDoPapel().then((cores) => {
    if (store.get('menubarTransparente')) o.classList.toggle('mb-clara', luz(cores[0]) < 0.58);
    // Se o iPhone deixar uma faixa fora da página no rodapé, ela sai na cor da base do papel de parede, não preta.
    document.documentElement.style.setProperty('--fundo', cores.at(-1));
    document.documentElement.style.setProperty('--papel-topo', cores[0]);
    document.documentElement.classList.toggle('papel-claro', luz(cores[0]) > 0.6);
  }).catch(() => {});
}
export const wallpaperCss = () => document.getElementById('wallpaper').style.backgroundImage;
const luz = (c) => { const n = parseInt(c.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
/** Cores do papel de parede, do topo para a base (#rrggbb). Nos desenhos do Cais vêm do próprio desenho; numa foto, da imagem. */
async function coresDoPapel() {
  const css = wallpaperCss();
  if (store.get('wallpaper') !== 'custom' || !store.get('wallpaperCustom')) {
    const cores = [...decodeURIComponent(css.replace(/%(?![0-9a-f]{2})/gi, '%25')).matchAll(/stop-color="(#[0-9a-f]{6})"|rgb\((\d+), (\d+), (\d+)\)/gi)].map((m) => m[1] || `#${[m[2], m[3], m[4]].map((x) => (+x).toString(16).padStart(2, '0')).join('')}`);
    return cores.length > 1 ? cores : ['#0b1030', '#2a1450'];
  }
  try {
    const img = new Image(); img.src = store.get('wallpaperCustom'); await img.decode();
    const c = h('canvas', { width: 1, height: 8 }), g = c.getContext('2d');
    g.drawImage(img, 0, 0, 1, 8);
    const d = g.getImageData(0, 0, 1, 8).data;
    return Array.from({ length: 8 }, (_, i) => `#${[0, 1, 2].map((k) => d[i * 4 + k].toString(16).padStart(2, '0')).join('')}`);
  } catch { return ['#0b1030', '#2a1450']; }
}

// ================================================================= Launchpad
export function launchpad() {
  if ($('.launchpad')) return closeLaunchpad();
  closeMenu(); fecharCentral();
  os().classList.add('launchpad-open');
  const search = h('input.lp-search', { placeholder: 'Buscar', type: 'search', autocomplete: 'off' });
  const grid = h('div.lp-grid');
  const fill = (q = '') => {
    q = chave(q);
    const mine = [...apps.values()].filter((a) => a.launchpad !== false && (!q || chave(a.name).includes(q)));
    const cell = (iconHtml, label, fn, menu) => {
      const c = h('div.lp-app', h('div.lp-icon', { html: iconHtml }), h('span', label));
      c.addEventListener('click', (e) => { e.stopPropagation(); closeLaunchpad(); fn(); });
      if (menu) onContext(c, (e) => showMenu(menu, e.clientX, e.clientY));
      return c;
    };
    const doApp = (a) => {
      const fixo = store.get('dockApps').includes(a.id);
      return cell(appIcon(a.icon || a.id), a.name, () => launch(a.id), [{ label: 'Abrir', action: () => { closeLaunchpad(); launch(a.id); } }, { label: fixo ? 'Remover do Dock' : 'Manter no Dock', action: () => { store.set('dockApps', fixo ? store.get('dockApps').filter((x) => x !== a.id) : [...store.get('dockApps'), a.id]); fill(search.value); } }]);
    };
    // Sem busca, apps com "pasta" ficam agrupados numa pasta do Launchpad (como no macOS).
    const soltos = q ? mine : mine.filter((a) => !a.pasta);
    const pastas = q ? [] : [...new Set(mine.filter((a) => a.pasta).map((a) => a.pasta))];
    const pastaCell = (nome) => {
      const dentro = mine.filter((a) => a.pasta === nome);
      const ic = h('div.lp-icon.lp-folder-icon', ...dentro.slice(0, 9).map((a) => h('span', { html: appIcon(a.icon || a.id) })));
      const c = h('div.lp-app', ic, h('span', nome));
      c.addEventListener('click', (e) => { e.stopPropagation(); abrirGrupo(nome, dentro); });
      return c;
    };
    const abrirGrupo = (nome, dentro) => {
      lp.querySelector('.lp-folder')?.remove();
      const fechar = () => { painel.classList.add('out'); lp.classList.remove('pasta-aberta'); setTimeout(() => painel.remove(), 180); };
      const painel = h('div.lp-folder', h('div.lp-folder-box',
        h('div.lp-folder-title', nome),
        h('div.lp-folder-grid', ...dentro.map(doApp))));
      painel.addEventListener('click', (e) => { if (e.target === painel) { e.stopPropagation(); fechar(); } });
      lp.classList.add('pasta-aberta');
      lp.append(painel);
    };
    grid.replaceChildren(...[
      mine.length ? h('div.lp-section', 'Apps do Cais') : null,
      ...soltos.map(doApp),
      ...pastas.map(pastaCell),
    ].filter(Boolean));
  };
  search.addEventListener('input', () => fill(search.value));
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') grid.querySelector('.lp-app')?.click(); });
  const lp = h('div.launchpad', search, grid);
  lp.addEventListener('click', (e) => { if (e.target === lp || e.target === grid) closeLaunchpad(); });
  overlays().append(lp);
  fill();
  if (!isTouch) setTimeout(() => search.focus(), 50);
}
function closeLaunchpad() {
  const lp = $('.launchpad');
  if (!lp) return;
  lp.classList.add('out');
  os().classList.remove('launchpad-open');
  setTimeout(() => lp.remove(), 200);
}

// ================================================================= Busca (Spotlight)
// Unidades: [grupo, valor na unidade base, símbolo, outros nomes]
const UNIDADES = [
  ['massa', 1, 'kg', 'quilo quilos quilograma quilogramas kilo kilos'], ['massa', 0.45359237, 'lb', 'lbs libra libras'], ['massa', 0.001, 'g', 'grama gramas'], ['massa', 0.028349523, 'oz', 'onca oncas'], ['massa', 1e-6, 'mg', 'miligrama miligramas'], ['massa', 1e-9, 'mcg', 'micrograma microgramas'], ['massa', 1000, 't', 'tonelada toneladas'], ['massa', 15, '@', 'arroba arrobas'],
  ['comprimento', 1, 'm', 'metro metros'], ['comprimento', 1000, 'km', 'quilometro quilometros'], ['comprimento', 1609.344, 'mi', 'milha milhas'], ['comprimento', 0.3048, 'pés', 'pe ft feet'], ['comprimento', 0.01, 'cm', 'centimetro centimetros'], ['comprimento', 0.0254, 'pol', 'polegada polegadas in inch "'], ['comprimento', 0.001, 'mm', 'milimetro milimetros'], ['comprimento', 0.9144, 'jardas', 'jarda yd'], ['comprimento', 1852, 'milhas náuticas', 'mn,milha nautica,milhas nauticas'],
  ['volume', 1, 'L', 'litro litros'], ['volume', 0.001, 'ml', 'mililitro mililitros'], ['volume', 3.785411784, 'gal', 'galao galoes'], ['volume', 1000, 'm³', 'm3,metro cubico,metros cubicos'], ['volume', 0.24, 'xícaras', 'xicara'], ['volume', 0.015, 'colheres de sopa', 'colher de sopa,colheres de sopa'], ['volume', 0.0295735, 'fl oz', 'onca fluida,oncas fluidas'],
  ['área', 1, 'm²', 'm2,metro quadrado,metros quadrados'], ['área', 1e4, 'ha', 'hectare hectares'], ['área', 1e6, 'km²', 'km2,quilometro quadrado,quilometros quadrados'], ['área', 4046.8564, 'acres', 'acre'], ['área', 0.09290304, 'pés²', 'ft2,pes2,pe quadrado,pes quadrados'], ['área', 48400, 'alqueires mineiros', 'alqueire,alqueires,alqueire mineiro'],
  ['velocidade', 1, 'km/h', 'kmh'], ['velocidade', 1.609344, 'mph', 'mi/h'], ['velocidade', 3.6, 'm/s', 'ms'], ['velocidade', 1.852, 'nós', 'no nos'],
  ['tempo', 1, 'min', 'minuto minutos'], ['tempo', 60, 'h', 'hora horas'], ['tempo', 1 / 60, 's', 'segundo segundos seg'], ['tempo', 1440, 'dias', 'dia d'], ['tempo', 10080, 'semanas', 'semana'], ['tempo', 525960, 'anos', 'ano'],
  ['dados', 1, 'MB', 'megabyte megabytes'], ['dados', 1000, 'GB', 'gigabyte gigabytes'], ['dados', 0.001, 'KB', 'kilobyte kilobytes'], ['dados', 1e6, 'TB', 'terabyte terabytes'], ['dados', 1e-6, 'bytes', 'byte b'],
  ['energia', 1, 'kcal', 'caloria calorias quilocaloria'], ['energia', 0.2390057, 'kJ', 'quilojoule quilojoules'], ['energia', 860.4207, 'kWh', 'quilowatt-hora,quilowatt hora'],
  ['pressão', 1, 'bar', ''], ['pressão', 0.06894757, 'psi', ''], ['pressão', 1.01325, 'atm', 'atmosfera atmosferas'], ['pressão', 0.001333224, 'mmHg', 'mm hg,milimetros de mercurio'],
  ['temperatura', 'c', '°C', 'c celsius graus grau'], ['temperatura', 'f', '°F', 'f fahrenheit'], ['temperatura', 'k', 'K', 'kelvin'],
].map(([g, v, s, nomes]) => ({ g, v, s, nomes: [chave(s), ...nomes.split(nomes.includes(',') ? ',' : ' ')].filter(Boolean) }));
const unidade = (t) => { const k = chave(t).replace(/\.$/, ''); return UNIDADES.find((u) => u.nomes.includes(k)); };
const numero = (t) => { const s = t.replace(/\s/g, ''); return Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s); };
const mostrar = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: Math.abs(n) >= 100 ? 2 : Math.abs(n) >= 1 ? 4 : 8 });
function converter(n, de, para) {
  if (de.g !== 'temperatura') return (n * de.v) / para.v;
  const c = de.v === 'c' ? n : de.v === 'f' ? (n - 32) / 1.8 : n - 273.15;
  return para.v === 'c' ? c : para.v === 'f' ? c * 1.8 + 32 : c + 273.15;
}
/** “10 kg em lb”, “5 mi para km”, “30 °C” → { de, linhas: [[valor, unidade]] } */
function conversao(q) {
  const m = /^(-?[\d.,]+)\s*([^\d\s].*?)(?:\s+(?:em|para|pra|to|in)\s+(.+))?$/i.exec(q);
  if (!m) return null;
  const n = numero(m[1]), de = unidade(m[2]), para = m[3] && unidade(m[3]);
  if (!Number.isFinite(n) || !de || (m[3] && para?.g !== de.g)) return null;
  const alvos = [para, ...UNIDADES.filter((u) => u.g === de.g)].filter((u, i, a) => u && u !== de && a.indexOf(u) === i).slice(0, 7);
  return { texto: `${mostrar(n)} ${de.s}`, linhas: alvos.map((u) => [converter(n, de, u), u.s]).filter(([v], i) => !i || !v || (Math.abs(v) < 1e7 && Math.abs(v) > 1e-4)).map(([v, u]) => [mostrar(v), u]) };
}
/** Conta digitada na Busca: 12,5*4 · (3+4)^2 · 15% de 200 · 200+10% · raiz(2) · pi */
function calcular(q) {
  let e = chave(q);
  if (/^\d{4}-\d\d-\d\d$/.test(e)) return null; // é uma data
  e = e.replace(/(^|[^\d.])([1-9]\d{0,2}(?:\.\d{3})+)(?![\d.])/g, (m, a, n) => a + n.replace(/\./g, '')).replace(/,/g, '.')
    .replace(/(\d+(?:\.\d+)?)\s*%\s*de\s*/g, '($1/100)*').replace(/^(.+?)([+-])\s*(\d+(?:\.\d+)?)\s*%$/, '($1)*(1$2$3/100)').replace(/(\d+(?:\.\d+)?)\s*%(?!\s*[\d(])/g, '($1/100)');
  if (!/\d|pi/.test(e) || !/[-+*/x×÷^%]|raiz|pi/.test(e)) return null;
  e = e.replace(/raiz\s*\(/g, '√(').replace(/\bpi\b/g, 'π').replace(/[x×]/g, '*').replace(/÷/g, '/').replace(/\^/g, '**');
  if (!/^[\d\s.+\-*/%()√π]+$/.test(e)) return null;
  try { const v = Function(`"use strict";return (${e.replace(/√/g, 'Math.sqrt').replace(/π/g, 'Math.PI')})`)(); return Number.isFinite(v) ? +v.toFixed(10) : null; } catch { return null; }
}
export function notaRapida(texto = '') {
  const w = launch('notas'), botao = w?.el?.querySelector('[title="Nova nota"]'), campo = w?.el?.querySelector('textarea');
  botao?.click();
  if (texto && campo) { campo.value = texto; campo.dispatchEvent(new Event('input', { bubbles: true })); }
  setTimeout(() => campo?.focus(), 60);
  return w;
}
const copiar = (t) => { navigator.clipboard?.writeText(t).then(() => notify('Copiado', t, 'calculadora')).catch(() => {}); };
/** Ações rápidas da Busca: [nome, outras palavras, ícone, ação]. */
const acoesRapidas = () => [
  ['Novo Documento', 'texto word pagina criar', appIcon('documentos'), () => launch('documentos')], ['Nova Planilha', 'excel tabela criar', appIcon('planilhas'), () => launch('planilhas')], ['Nova Apresentação', 'slides powerpoint criar', appIcon('apresentacoes'), () => launch('apresentacoes')],
  ['Nova Nota', 'nota rapida anotar criar', appIcon('notas'), () => notaRapida()], ['Novo Arquivo de Texto', 'txt editor criar', appIcon('editor'), () => launch('editor')],
  ...[...apps.values()].filter((a) => a.exts?.length && !['documentos', 'planilhas', 'apresentacoes'].includes(a.id)).map((a) => [`Novo documento do ${a.name}`, `nova criar ${a.pasta || ''}`, appIcon(a.icon || a.id), () => launch(a.id)]),
  ['Modo Escuro', 'alternar claro tema aparencia', appIcon('ajustes'), () => store.set('appearance', os().dataset.theme === 'dark' ? 'claro' : 'escuro')], ['Não Perturbe', 'foco silenciar notificacoes', appIcon('ajustes'), () => foco(!focoAtivo())], ['Night Shift', 'tela quente amarela noite luz', appIcon('ajustes'), () => store.set('nightShift', !store.get('nightShift'))],
  ['Gravar a Tela', 'gravacao video parar', appIcon('gravador'), () => sys.screenRecord?.()], ['Tela Cheia', 'navegador expandir', appIcon('ajustes'), toggleBrowserFullscreen], ['Bloquear Tela', 'sair trancar', appIcon('ajustes'), lockScreen], ['Proteção de Tela', 'descanso iniciar', appIcon('ajustes'), () => protecaoDeTela()],
  ['Central de Notificações', 'avisos widgets', appIcon('ajustes'), () => alternarCentral()], ['Editar Widgets', 'relogio clima calendario mesa', appIcon('ajustes'), () => editarWidgets()], ['Mostrar a Mesa', 'esconder janelas desktop', appIcon('arquivos'), () => wm.showDesktop()], ['Mission Control', 'todas as janelas mesas', appIcon('ajustes'), () => missionControl()],
  ['Organizar Janelas Lado a Lado', 'dividir metade tela', appIcon('ajustes'), () => wm.arrange(2)], ['Organizar Janelas em Quartos', 'dividir quatro tela', appIcon('ajustes'), () => wm.arrange(4)], ['Esvaziar Lixeira', 'apagar', appIcon('lixeira', true), emptyTrash], ['Forçar Encerrar', 'fechar travado app', appIcon('monitor'), () => launch('forcar')], ['Reiniciar o Cais', 'recarregar', appIcon('ajustes'), reiniciar],
];
/** 3 = começa igual, 2 = uma palavra começa igual, 1 = contém, 0 = não serve. */
const pontos = (texto, q) => { const t = chave(texto); return t.startsWith(q) ? 3 : t.split(/[\s\-_.]+/).some((p) => p.startsWith(q)) ? 2 : t.includes(q) ? 1 : 0; };

export function spotlight() {
  if ($('.spotlight')) return closeSpotlight();
  closeMenu(); fecharCentral();
  const input = h('input', { placeholder: 'Busca no Cais', autocomplete: 'off', spellcheck: false, enterkeyhint: 'go', 'aria-label': 'Busca no Cais' });
  const results = h('div.sp-results'), previa = h('div.bs-previa');
  const box = h('div.spotlight', h('div.sp-bar', h('span', { html: glyph('search') }), input), h('div.bs-corpo', results, previa));
  const arquivos = vfs.all().then((l) => l.filter((n) => n.path !== '/' && !n.path.startsWith(DIRS.trash) && n.path.split('/').length > 2).sort((a, b) => b.mtime - a.mtime)).catch(() => []);
  let rows = [], hl = 0, vez = 0;

  // ---- painel de prévia
  const grande = (icone, titulo, sub, ...mais) => [h('div.bs-ic', { html: icone }), h('b', titulo), sub ? h('small', sub) : null, ...mais];
  const fatos = (l) => h('dl', ...l.filter((x) => x[1]).flatMap(([a, b]) => [h('dt', a), h('dd', b)]));
  const previaArquivo = async (n) => {
    const k = kindOf(n), f = fatos([['Tipo', nomeTipo(n)], ['Tamanho', n.type === 'dir' ? `${(await vfs.list(n.path)).length} itens` : fmtBytes(n.size)], ['Modificado', fmtDate(n.mtime)], ['Onde', displayName(parent(n.path))]]);
    if (k === 'image') return [h('img.bs-img', { src: comMini(n)._thumb || '', alt: '' }), h('b', baseName(n.path)), f];
    if (k === 'text') return [h('pre', (await n.blob.slice(0, 1600).text())), h('b', baseName(n.path)), f];
    return grande(fileIcon(n, k), baseName(n.path), null, f);
  };
  const doArquivo = (n) => ({ icon: fileIcon(comMini(n), kindOf(n)), label: baseName(n.path), sub: displayName(parent(n.path)), go: () => openPath(n.path), mostrar: () => abrirPasta(parent(n.path)), previa: () => previaArquivo(n) });
  const doApp = (a) => ({ icon: appIcon(a.icon || a.id), label: a.name, sub: 'Aplicativo', go: () => (sys.activate || launch)(a.id), previa: () => grande(appIcon(a.icon || a.id), a.name, 'Aplicativo do Cais', fatos([['Pasta', a.pasta], ['Abre', a.exts?.map((e) => `.${e}`).join(', ')], ['Janelas abertas', wm.windowsOf(a.id).length || '']])) });

  const montar = async (q) => {
    const k = chave(q), grupos = [], add = (nome, l) => { if (l.length) grupos.push([nome, l]); };
    const lista = await arquivos;
    if (!k) { add('Arquivos recentes', lista.filter((n) => n.type === 'file').slice(0, 6).map(doArquivo)); return grupos; }
    const melhores = (l, nome, max) => l.map((x) => [pontos(nome(x), k), x]).filter((x) => x[0]).sort((a, b) => b[0] - a[0]).slice(0, max).map((x) => x[1]);
    // Contas, conversões e hora no mundo
    const v = calcular(q), cv = v == null && conversao(q);
    if (v != null) add('Calculadora', [{ icon: appIcon('calculadora'), label: `= ${mostrar(v)}`, sub: 'Copiar', go: () => copiar(mostrar(v).replace(/\./g, '')), previa: () => [h('small', q), h('div.bs-valor', mostrar(v)), h('small', 'Enter copia o resultado')] }]);
    if (cv) add('Conversão', [{ icon: appIcon('calculadora'), label: `${cv.texto} = ${cv.linhas[0].join(' ')}`, sub: 'Copiar', go: () => copiar(cv.linhas[0].join(' ')), previa: () => [h('small', cv.texto), h('div.bs-valor', cv.linhas[0][0], h('em', ` ${cv.linhas[0][1]}`)), fatos(cv.linhas.slice(1).map(([a, b]) => [b, a]))] }]);
    const fuso = /^(?:que )?horas?(?: sao| e)?(?: agora)? (?:em|no|na|nos|nas|de|do|da) (.+?)\??$/.exec(k)?.[1] || /^(.{3,}) horas?$/.exec(k)?.[1];
    if (fuso) {
      add('Hora mundial', CIDADES.filter(([nome, , outros]) => pontos(nome, fuso) > 1 || (outros && pontos(outros, fuso) > 1)).slice(0, 3).map(([nome, tz]) => {
        const p = horaEm(tz), t = `${String(p.h).padStart(2, '0')}:${String(p.m).padStart(2, '0')}`;
        return { icon: appIcon(apps.has('relogio') ? 'relogio' : 'timer'), label: `${t} em ${nome}`, sub: textoFuso(p).join(', '), go: () => copiar(`${t} em ${nome}`), previa: () => [h('div.bs-relogio', relogio(tz)), h('b', nome), h('div.bs-valor', t), h('small', `${textoFuso(p).join(', ')} · ${new Date().toLocaleDateString('pt-BR', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' })}`)] };
      }));
    }
    const meus = melhores([...apps.values()].filter((a) => a.launchpad !== false || a.action), (a) => a.name, 6), topo = meus[0] && pontos(meus[0].name, k) === 3 ? meus.shift() : null;
    if (topo) grupos.unshift(['Melhor resultado', [doApp(topo)]]);
    // Ações: “nova planilha”, “lembrar de comprar pão”, “nota ideia para…”
    const frase = /^(?:lembrar(?: de)?|lembrete:?|novo lembrete:?)\s+(.{2,})$/i.exec(q), nota = /^(?:nota:?|anotar:?|nova nota:?)\s+(.{2,})$/i.exec(q), palavras = k.split(/\s+/);
    if (frase) add('Ações', [{ icon: appIcon('lembretes'), label: `Novo lembrete: ${frase[1]}`, sub: 'Lembretes', go: () => { lembretes.adicionar(frase[1]); notify('Lembrete criado', frase[1], 'lembretes'); } }]);
    if (nota) add('Ações', [{ icon: appIcon('notas'), label: `Nova nota: ${nota[1]}`, sub: 'Notas', go: () => notaRapida(nota[1]) }]);
    if (k.length > 2) add('Ações', acoesRapidas().filter(([nome, outras]) => palavras.every((p) => pontos(`${nome} ${outras}`, p) > 1)).map((x) => [pontos(x[0], k), x]).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, [nome, , icone, fn]]) => ({ icon: icone, label: nome, sub: 'Ação', go: fn, previa: () => grande(icone, nome, 'Ação rápida do Cais') })));
    add('Aplicativos', meus.map(doApp));
    add('Ajustes do Sistema', (sys.ajustesIndice?.() || []).map((s) => [Math.max(pontos(s.nome, k), palavras.every((p) => pontos(`${s.nome} ${s.palavras}`, p) > 1) ? 2 : 0), s]).filter((x) => x[0] > (k.length < 3 ? 2 : 1)).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([, s]) => ({ icon: s.icone, label: s.nome, sub: 'Ajustes', go: () => launch('ajustes', { page: s.id }), previa: () => grande(s.icone, s.nome, 'Ajustes do Sistema', h('small', s.resumo)) })));
    add('Arquivos', melhores(lista, (n) => baseName(n.path), 7).map(doArquivo));
    if (k.length > 1) {
      add('Notas', (appData.get('notas', []) || []).filter((n) => chave(n.text).includes(k)).slice(0, 3).map((n) => { const t = n.text.split('\n')[0] || 'Nota'; return { icon: appIcon('notas'), label: t, sub: 'Nota', go: () => { const w = launch('notas'); [...(w?.el.querySelectorAll('.nt-item') || [])].find((x) => x.textContent.startsWith(t.slice(0, 60)))?.click(); }, previa: () => [h('pre', n.text.slice(0, 1600)), fatos([['Modificada', fmtDate(n.t)]])] }; }));
      add('Lembretes', lembretes.lista().filter((x) => !x.done && chave(x.text).includes(k)).slice(0, 3).map((x) => ({ icon: appIcon('lembretes'), label: x.text, sub: 'Lembrete', go: () => launch('lembretes') })));
      add('Eventos', eventos(365).filter((x) => chave(x.texto).includes(k)).slice(0, 3).map((x) => ({ icon: appIcon('calendario'), label: x.texto, sub: x.data.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }), go: () => launch('calendario') })));
    }
    // Apps da web (que abrem fora do Cais) não aparecem mais na Busca.
    const isUrl = /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(q) && !/^[\d.,]+$/.test(q);
    add('Web', [{ icon: appIcon('navegador'), label: isUrl ? `Abrir ${q}` : `Buscar “${q}” na web`, sub: 'Navegador', go: () => openUrl(isUrl ? (q.startsWith('http') ? q : `https://${q}`) : searchUrl(q)) }]);
    return grupos;
  };
  const render = async () => {
    const eu = ++vez, q = input.value.trim(), grupos = await montar(q);
    if (eu !== vez) return;
    rows = [];
    results.replaceChildren(...grupos.flatMap(([nome, l], i) => [i && grupos[i - 1][0] === nome ? null : h('div.sp-group', nome), ...l.map((r) => {
      r.el = h('div.sp-row', { role: 'option' }, h('div.sp-ic', { html: r.icon }), h('span.bs-nome', r.label), r.sub ? h('span.sp-sub', r.sub) : null);
      r.el.addEventListener('click', () => { closeSpotlight(); r.go(); });
      r.el.addEventListener('pointermove', () => { if (rows[hl] !== r) { hl = rows.indexOf(r); paint(); } });
      rows.push(r);
      return r.el;
    })]).filter(Boolean));
    hl = 0; paint();
  };
  const paint = async () => {
    rows.forEach((r, i) => r.el.classList.toggle('hl', i === hl));
    const r = rows[hl];
    box.classList.toggle('com-previa', !!r);
    if (!r || compact()) return;
    const conteudo = await (r.previa ? r.previa() : grande(r.icon, r.label, r.sub));
    if (rows[hl] === r) previa.replaceChildren(...conteudo.filter(Boolean));
  };
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => {
    const mover = (d) => { hl = clamp(hl + d, 0, rows.length - 1); paint(); rows[hl]?.el.scrollIntoView({ block: 'nearest' }); e.preventDefault(); };
    if (e.key === 'ArrowDown') mover(1);
    else if (e.key === 'ArrowUp') mover(-1);
    else if (e.key === 'Enter') { const r = rows[hl]; if (r) { closeSpotlight(); e.metaKey || e.altKey ? (r.mostrar || r.go)() : r.go(); } } else if (e.key === 'Escape') { e.stopPropagation(); if (input.value) { input.value = ''; render(); } else closeSpotlight(); }
  });
  overlays().append(box);
  render();
  setTimeout(() => input.focus(), 30);
  setTimeout(() => addEventListener('pointerdown', outside, true), 0);
}
const outside = (e) => { if (!e.target.closest('.spotlight')) closeSpotlight(); };
function closeSpotlight() { $('.spotlight')?.remove(); removeEventListener('pointerdown', outside, true); }

// ================================================================= Mission Control
let mission = null;
export function missionControl({ app = null } = {}) {
  if (mission) return exitMission();
  closeMenu(); closeSpotlight(); closeLaunchpad(); fecharCentral();
  wm.showDesktop(false);
  const o = os();
  o.classList.add('mission');
  const layer = h('div.mc-layer');
  const bar = h('div.mc-bar');
  const wins = [...wm.windows.values()].filter((w) => w.space === wm.current && wm.isVisible(w) && (!app || w.app.id === app));
  // Barra de Mesas
  const renderBar = () => {
    bar.replaceChildren(...wm.spaces.map((_, i) => {
      const th = h('div.mc-thumb', { style: { backgroundImage: wallpaperCss() } });
      for (const w of wm.windows.values()) {
        if (w.space !== i || !wm.isVisible(w)) continue;
        th.append(h('i', { style: { left: `${(w.x / innerWidth) * 100}%`, top: `${(w.y / innerHeight) * 100}%`, width: `${(w.w / innerWidth) * 100}%`, height: `${(w.h / innerHeight) * 100}%` } }));
      }
      const del = h('button.mc-del', '×');
      del.addEventListener('click', (e) => { e.stopPropagation(); wm.removeSpace(i); renderBar(); });
      const sp = h(`div.mc-space${i === wm.current ? '.current' : ''}`, { 'data-space': i }, wm.spaces.length > 1 ? del : null, th, `Mesa ${i + 1}`);
      sp.addEventListener('click', () => { wm.switchSpace(i); exitMission(); });
      return sp;
    }), (() => { const b = h('button.mc-add', '+'); b.title = 'Nova Mesa'; b.addEventListener('click', () => { wm.addSpace(); renderBar(); }); return b; })());
  };
  renderBar();
  layer.append(bar);
  // Grade de janelas
  const top = 140, pad = 40, W = innerWidth - pad * 2, H = innerHeight - top - 40;
  const n = wins.length;
  const cols = Math.max(1, Math.min(n, Math.ceil(Math.sqrt(n * (W / H) / 1.3)))), rowsN = Math.ceil(n / cols) || 1;
  const cw = W / cols, ch = H / rowsN;
  wins.forEach((w, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const s = Math.min((cw - 30) / w.w, (ch - 44) / w.h, 1);
    const cx = pad + c * cw + cw / 2, cy = top + r * ch + ch / 2;
    w.el.style.transition = 'transform .4s cubic-bezier(.2,.8,.2,1)';
    w.el.style.transformOrigin = '0 0';
    w.el.style.transform = `translate(${cx - (w.w * s) / 2 - w.x}px, ${cy - (w.h * s) / 2 - w.y}px) scale(${s})`;
    w._mc = { s, cx, cy };
    layer.append(h('div.mc-nome', { style: { left: `${cx}px`, top: `${cy + (w.h * s) / 2 + 8}px`, maxWidth: `${cw - 30}px` } }, h('span', { html: appIcon(w.app.icon || w.app.id) }), w.title || w.app.name));
  });
  const pick = (e) => {
    const el = e.target.closest('.window');
    if (e.target.closest('.mc-bar')) return;
    e.stopPropagation(); e.preventDefault();
    const win = el && [...wm.windows.values()].find((w) => w.el === el);
    if (!win) { exitMission(); return; }
    // Arrastar a janela para uma Mesa
    const sx = e.clientX, sy = e.clientY;
    let moved = false;
    const base = win.el.style.transform;
    const mv = (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (Math.hypot(dx, dy) > 6) moved = true;
      if (moved) { win.el.style.transition = 'none'; win.el.style.transform = `translate(${dx}px, ${dy}px) ${base}`; }
    };
    const up = (ev) => {
      removeEventListener('pointermove', mv, true); removeEventListener('pointerup', up, true);
      if (!moved) { exitMission(); wm.focus(win); return; }
      const target = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x.closest?.('.mc-space'))?.closest('.mc-space');
      if (target) { wm.moveToSpace(win, +target.dataset.space, false); win.el.style.transform = ''; renderBar(); win.el.style.display = 'none'; setTimeout(() => (win.el.style.display = ''), 450); }
      else { win.el.style.transition = 'transform .3s'; win.el.style.transform = base; }
    };
    addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true);
  };
  layer.addEventListener('pointerdown', (e) => { if (!e.target.closest('.mc-bar')) exitMission(); });
  wm.spaces[wm.current].addEventListener('pointerdown', pick, true);
  overlays().append(layer);
  // A camada fica atrás das janelas para receber cliques no vazio; as janelas ficam acima.
  layer.style.zIndex = 5;
  document.getElementById('spaces').style.zIndex = 6;
  bar.style.zIndex = 7; overlays().append(bar);
  mission = { layer, bar, wins, pick };
}
export function exitMission() {
  if (!mission) return;
  const { layer, bar, wins, pick } = mission;
  mission = null;
  wm.spaces.forEach((s) => s.removeEventListener('pointerdown', pick, true));
  for (const w of wins) { w.el.style.transform = ''; setTimeout(() => { if (!mission) { w.el.style.transition = ''; w.el.style.transformOrigin = ''; } }, 420); }
  os().classList.remove('mission');
  layer.remove(); bar.remove();
  document.getElementById('spaces').style.zIndex = '';
}

// ================================================================= alternador de apps (⌥Tab)
let switcher = null;
function appSwitch(dir) {
  const order = [...wm.windows.values()].filter((w) => !w.app.semDock).sort((a, b) => (+b.el.style.zIndex || 0) - (+a.el.style.zIndex || 0)).map((w) => w.app.id);
  const list = [...new Set(order)];
  if (!list.length) return;
  if (!switcher) {
    const el = h('div.switcher');
    list.forEach((id, i) => {
      const it = h('div.sw-item', { 'data-id': id }, h('div.sw-ic', { html: appIcon(apps.get(id).icon || id) }), h('span', apps.get(id).name));
      it.addEventListener('click', () => { if (switcher) { switcher.i = i; endSwitch(); } });
      el.append(it);
    });
    overlays().append(el);
    switcher = { el, list, i: list.length > 1 ? 1 : 0 };
  } else switcher.i = (switcher.i + dir + switcher.list.length) % switcher.list.length;
  $$('.sw-item', switcher.el).forEach((x, i) => x.classList.toggle('hl', i === switcher.i));
}
function endSwitch() {
  if (!switcher) return;
  const id = switcher.list[switcher.i];
  switcher.el.remove(); switcher = null;
  sys.activate?.(id);
  const ws = wm.windowsOf(id);
  if (ws.length && !ws.some((w) => w === wm.focused)) wm.restore(ws.sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0]);
}

// ================================================================= tela bloqueada
export function lockScreen() {
  closeMenu(); fecharCentral();
  if ($('.lockscreen')) return;
  const t = h('div.ls-time'), d = h('div.ls-date');
  const tick = () => { const n = new Date(); t.textContent = n.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }); d.textContent = n.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }); };
  tick();
  const iv = setInterval(tick, 1000);
  const ls = h('div.lockscreen', { style: { backgroundImage: wallpaperCss() } }, d, t,
    h('div.ls-user', h('div.ls-avatar', (store.get('userName') || 'V')[0].toUpperCase()), store.get('userName'), h('div.ls-hint', 'Toque ou pressione uma tecla para entrar')));
  const unlock = () => { clearInterval(iv); ls.remove(); removeEventListener('keydown', unlock, true); };
  ls.addEventListener('click', unlock);
  setTimeout(() => addEventListener('keydown', unlock, true), 300);
  overlays().append(ls);
}

// ================================================================= proteção de tela
const escurecer = (c, k) => `#${[16, 8, 0].map((s) => Math.round(((parseInt(c.slice(1), 16) >> s) & 255) * k).toString(16).padStart(2, '0')).join('')}`;
export const PROTECOES = {
  /** Ondas com as cores do papel de parede, em movimento lento. */
  ondas: async (el) => {
    const c = h('canvas'), g = c.getContext('2d'), cores = await coresDoPapel(), dez = cores.length >= 10;
    const ceu = dez ? cores.slice(0, 2) : [cores[0], cores[Math.floor(cores.length / 2)]], brilho = dez ? cores[2] : cores[0], camadas = dez ? [cores.slice(4, 6), cores.slice(6, 8), cores.slice(8, 10)] : [0.82, 0.62, 0.42].map((k) => [escurecer(ultimo(cores), k), escurecer(ultimo(cores), k * 0.75)]);
    el.append(c);
    let vivo = true;
    const desenhar = (ms) => {
      if (!vivo) return;
      requestAnimationFrame(desenhar);
      const escala = Math.min(1, 1280 / innerWidth), W = Math.round(innerWidth * escala), H = Math.round(innerHeight * escala), t = ms / 1000;
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      let f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, ceu[0]); f.addColorStop(1, ceu[1]); g.fillStyle = f; g.fillRect(0, 0, W, H);
      const bx = W * (0.5 + 0.3 * Math.sin(t / 23)), by = H * (0.22 + 0.08 * Math.cos(t / 17));
      f = g.createRadialGradient(bx, by, 0, bx, by, W * 0.45); f.addColorStop(0, `${brilho}cc`); f.addColorStop(1, `${brilho}00`); g.fillStyle = f; g.fillRect(0, 0, W, H);
      camadas.forEach(([a, b], i) => {
        const y0 = H * (0.56 + i * 0.13), amp = H * (0.075 - i * 0.012), v = t * (0.14 + i * 0.07);
        g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W + 16; x += 16) { const u = x / W; g.lineTo(x, y0 + Math.sin(u * 5.6 + v + i * 1.7) * amp + Math.sin(u * 13 - v * 1.3 + i) * amp * 0.28 + Math.sin(t / 7 + i) * H * 0.012); }
        g.lineTo(W, H); g.closePath();
        f = g.createLinearGradient(0, y0 - amp, W, H); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fill();
      });
    };
    requestAnimationFrame(desenhar);
    return () => { vivo = false; };
  },
  /** Relógio grande que muda de lugar devagar (não marca a tela da TV). */
  relogio: (el) => {
    const hora = h('b'), data = h('span'), seg = h('i'), caixa = h('div.pt-relogio', h('div.pt-anel', { html: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" class="a"/><circle cx="50" cy="50" r="48" class="b" pathLength="60" transform="rotate(-90 50 50)"/></svg>' }, hora, seg, data));
    el.append(caixa);
    const bater = () => {
      const d = new Date(), s = d.getSeconds(), min = d.getMinutes();
      hora.textContent = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      data.textContent = d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
      caixa.querySelector('.b').style.strokeDasharray = `${s} 60`;
      caixa.style.transform = `translate(${Math.sin(min * 1.9) * 13}vw, ${Math.cos(min * 2.7) * 7}vh)`;
    };
    bater();
    const iv = setInterval(bater, 1000);
    return () => clearInterval(iv);
  },
  /** Fotos da pasta Imagens, com aproximação lenta. */
  fotos: async (el) => {
    const fotos = (await vfs.all()).filter((n) => n.path.startsWith(`${DIRS.images}/`) && kindOf(n) === 'image' && n.blob).sort(() => Math.random() - 0.5);
    if (!fotos.length) { const parar = await PROTECOES.ondas(el); el.append(h('div.pt-aviso', 'Coloque fotos na pasta Imagens para vê-las aqui')); return parar; }
    const hora = h('div.pt-hora');
    el.append(hora);
    let i = 0;
    const trocar = () => {
      const url = URL.createObjectURL(fotos[i++ % fotos.length].blob), im = h('img', { src: url, alt: '', style: { '--x': `${(Math.random() * 4 - 2).toFixed(1)}%`, '--y': `${(Math.random() * 4 - 2).toFixed(1)}%` } });
      im.onload = () => { const velhas = $$('img', el); el.prepend(im); hora.before(im); setTimeout(() => velhas.forEach((v) => { URL.revokeObjectURL(v.src); v.remove(); }), 1800); };
      im.onerror = () => URL.revokeObjectURL(url);
      hora.textContent = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    };
    trocar();
    const iv = setInterval(trocar, 8000);
    return () => { clearInterval(iv); $$('img', el).forEach((v) => URL.revokeObjectURL(v.src)); };
  },
};
let protegendo = null, ultimoUso = Date.now();
export async function protecaoDeTela(estilo = store.get('protecaoEstilo')) {
  if (protegendo) return;
  closeMenu(); closeSpotlight(); fecharCentral();
  const el = h(`div.protecao.pt-${estilo}`), eu = { el };
  protegendo = eu;
  overlays().append(el);
  const inicio = performance.now(); let px = null;
  const sair = (e) => {
    if (e.type === 'pointermove') { px ??= { x: e.clientX, y: e.clientY }; if (Math.hypot(e.clientX - px.x, e.clientY - px.y) < 8 || performance.now() - inicio < 700) return; }
    e.preventDefault(); e.stopPropagation();
    for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) removeEventListener(ev, sair, true);
    protegendo = null; ultimoUso = Date.now();
    eu.parar?.();
    el.classList.add('out');
    setTimeout(() => el.remove(), 400);
    if (store.get('protecaoBloqueia')) lockScreen();
  };
  setTimeout(() => { for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(ev, sair, { capture: true, passive: false }); }, 250);
  eu.parar = await (PROTECOES[estilo] || PROTECOES.ondas)(el);
  if (protegendo !== eu) eu.parar?.();
}
/** Conta o tempo parado. Não entra com vídeo ou áudio tocando, apresentação, gravação, transmissão ou um site em uso. */
function vigiarParado() {
  for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) addEventListener(ev, () => { ultimoUso = Date.now(); }, { capture: true, passive: true });
  setInterval(() => {
    const min = store.get('protecaoMin'), st = sys.remoteState?.() || {};
    const ocupado = document.hidden || st.sharing || st.recording || $('.ap-show') || document.activeElement?.tagName === 'IFRAME' || $$('video, audio').some((m) => !m.paused && !m.ended);
    if (ocupado) ultimoUso = Math.max(ultimoUso, Date.now() - 1000);
    else if (min && !protegendo && Date.now() - ultimoUso > min * 60000) protecaoDeTela();
  }, 5000);
}

// ================================================================= cantos ativos
export const ACOES_CANTO = { nada: ['Nada', () => {}], mission: ['Mission Control', () => missionControl()], mesa: ['Mesa', () => wm.showDesktop()], launchpad: ['Launchpad', () => launchpad()], notificacoes: ['Central de Notificações', () => alternarCentral()], bloquear: ['Bloquear Tela', () => lockScreen()], protecao: ['Proteção de Tela', () => protecaoDeTela()], nota: ['Nota Rápida', () => notaRapida()] };
function cantosAtivos() {
  let armado = true;
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const { clientX: x, clientY: y } = e, W = innerWidth, H = innerHeight;
    const esq = x <= 1, dir = x >= W - 2, topo = y <= 1, base = y >= H - 2;
    if (!(esq || dir) || !(topo || base)) { if (Math.min(x, W - x) > 40 || Math.min(y, H - y) > 40) armado = true; return; }
    if (!armado || e.buttons || protegendo || $('.lockscreen, .dg-fundo') || (store.get('cantosAlt') && !altDown(e))) return;
    armado = false;
    ACOES_CANTO[store.get(`hotCorner${topo ? 'T' : 'B'}${esq ? 'L' : 'R'}`)]?.[1]();
  });
}

// ================================================================= atalhos de teclado
/** Há algo por cima da Mesa que usa o teclado (Busca, Launchpad, Visualização Rápida…)? */
const porCima = () => [...overlays().children].some((x) => !x.matches('.notifs, .pair-hint, .r-cursor, .dock-tip, .nc, .wg-galeria, .dk-fumaca')) || !!$('[class^="ql"], [class*=" ql"], [class*="quick"]');
function keyboard() {
  const o = os();
  addEventListener('keydown', (e) => {
    if (e.key === 'Alt') o.classList.add('alt-down');
    if ($('.dg-fundo')) return; // o diálogo aberto cuida das teclas
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    const alt = e.altKey, ctrl = e.ctrlKey, meta = e.metaKey, shift = e.shiftKey;
    const w = wm.focused;
    const code = e.code;
    const hit = (fn) => { e.preventDefault(); e.stopPropagation(); fn(); };
    const digitando = e.target.closest?.('input, textarea, select, [contenteditable], .xterm');
    if (openMenu && !openMenu.painel && !ctrl && !meta && !digitando && k !== 'Escape' && k !== 'Alt' && teclaMenu(k)) { e.preventDefault(); e.stopPropagation(); return; }
    if (alt && (meta || ctrl) && k === 'Escape') return hit(() => launch('forcar'));
    // Busca
    if ((alt || ctrl) && code === 'Space' && !meta) return hit(spotlight);
    // Mesas e Mission Control
    if (ctrl && !alt && k === 'ArrowUp' && !meta) return hit(() => missionControl());
    if (ctrl && !alt && k === 'ArrowDown' && !meta && w) return hit(() => missionControl({ app: w.app.id }));
    if (ctrl && !alt && k === 'ArrowLeft' && !meta && !shift) return hit(() => wm.switchSpace(wm.current - 1));
    if (ctrl && !alt && k === 'ArrowRight' && !meta && !shift) return hit(() => wm.switchSpace(wm.current + 1));
    if (ctrl && !alt && !meta && /^Digit[1-9]$/.test(code)) { const i = +code.slice(5) - 1; return hit(() => (shift && w ? wm.moveToSpace(w, i) : wm.switchSpace(i))); }
    if (code === 'F3') return hit(() => missionControl());
    if (code === 'F4') return hit(launchpad);
    if (ctrl && alt) {
      const geral = { KeyQ: lockScreen, KeyN: alternarCentral, KeyD: () => wm.showDesktop() }[code];
      if (geral) return hit(geral);
    }
    // Organizar janelas (⌃⌘ ou ⌃⌥ + setas e letras)
    if (ctrl && (meta || alt) && w) {
      const m = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'top', ArrowDown: 'bottom', Enter: 'fill', KeyC: 'center', KeyU: 'tl', KeyI: 'tr', KeyJ: 'bl', KeyK: 'br' }[code] || { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'top', ArrowDown: 'bottom', Enter: 'fill', c: 'center' }[k];
      if (m) return hit(() => wm.tile(w, m));
      if (code === 'KeyR') return hit(() => (w.tiled || w.state === 'zoomed') && wm.untile(w));
      if (code === 'KeyF' || k === 'f') return hit(() => wm.toggleFullscreen(w));
    }
    // Alternar apps e janelas
    if (alt && code === 'Tab') return hit(() => appSwitch(shift ? -1 : 1));
    if (ctrl && code === 'Tab') return hit(() => wm.cycleWindows(shift ? -1 : 1));
    if ((alt || meta) && code === 'Backquote') return hit(() => wm.cycleWindows(1));
    // Janela atual (⌥ funciona em todo navegador; ⌘ quando o navegador deixa)
    if ((alt || meta) && !ctrl && !shift) {
      if (code === 'KeyW' && w) return hit(() => wm.close(w));
      if (code === 'KeyM' && w) return hit(() => { if (w.opts.minimizable !== false) wm.minimize(w); });
      if (code === 'KeyH' && w) return hit(() => wm.hideApp(w.app.id));
      if (code === 'KeyQ' && w) return hit(() => quit(w.app.id));
      if (code === 'KeyN') return hit(() => { const a = w?.app || apps.get('arquivos'); a.single ? launch(a.id) : a.launch({}); });
      if (code === 'Comma') return hit(() => launch('ajustes'));
    }
    if (k === 'Escape') {
      if (openMenu) return hit(closeMenu);
      if ($('.spotlight')) return e.target.closest?.('.spotlight') ? undefined : hit(closeSpotlight);
      if ($('.launchpad')) return hit(closeLaunchpad);
      if (mission) return hit(exitMission);
      if (centralAberta()) return hit(fecharCentral);
      if (wm.desktopShown) return hit(() => wm.showDesktop(false));
      if (w?.state === 'fullscreen' && !digitando) return hit(() => wm.toggleFullscreen(w));
    }
    if (!w && !digitando && !porCima() && sys.mesa?.tecla(e)) { e.preventDefault(); e.stopPropagation(); }
    return undefined;
  }, true);
  addEventListener('keyup', (e) => { if (e.key === 'Alt') { o.classList.remove('alt-down'); endSwitch(); } });
  addEventListener('blur', () => { o.classList.remove('alt-down'); endSwitch(); });
  // Segurar ⌘ por 3 s mostra os atalhos (como no XeOS)
  let held = 0;
  addEventListener('keydown', (e) => { if ((e.key === 'Meta') && !held) held = setTimeout(() => launch('ajustes', { page: 'atalhos' }), 3000); });
  addEventListener('keyup', (e) => { if (e.key === 'Meta') { clearTimeout(held); held = 0; } });
}

// ================================================================= janelas do sistema: Sobre, Forçar Encerrar, Informações, Opções da Mesa
const VERSAO = '1.2';
/** Versão publicada: vem do nome do cache do service worker (cais-v1.1.0); sem ele, a deste arquivo. */
export const versaoDoCais = async () => { try { return ultimo((await caches.keys()).filter((k) => k.startsWith('cais-v')).sort())?.slice(6) || VERSAO; } catch { return VERSAO; } };
/** Dados do aparelho, do navegador e do armazenamento, para Sobre Este Cais e Ajustes › Sobre. */
export async function sobreEsteCais() {
  const ua = navigator.userAgent, u = await vfs.usage(), v = (re) => re.exec(ua)?.[1]?.split('.')[0] || '';
  const toque = navigator.maxTouchPoints > 1;
  const aparelho = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Mac/.test(ua) && toque) ? 'iPad' : /SmartTV|Tizen|Web0S|CrKey|AppleTV/i.test(ua) ? 'TV' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Computador Windows' : /CrOS/.test(ua) ? 'Chromebook' : 'Computador';
  const navegador = /Edg\//.test(ua) ? `Edge ${v(/Edg\/([\d.]+)/)}` : /OPR\//.test(ua) ? `Opera ${v(/OPR\/([\d.]+)/)}` : /Firefox|FxiOS/.test(ua) ? `Firefox ${v(/(?:Firefox|FxiOS)\/([\d.]+)/)}` : /CriOS|Chrome/.test(ua) ? `Chrome ${v(/(?:CriOS|Chrome)\/([\d.]+)/)}` : /Safari/.test(ua) ? `Safari ${/Version\/([\d.]+)/.exec(ua)?.[1] || ''}` : 'Navegador';
  return {
    aparelho, navegador, versao: await versaoDoCais(), tela: `${screen.width} × ${screen.height}${devicePixelRatio > 1 ? ' Retina' : ''}`,
    memoria: navigator.deviceMemory ? `${navigator.deviceMemory} GB ou mais` : 'Não informada', nucleos: navigator.hardwareConcurrency || '',
    armazenamento: u.quota ? `${fmtBytes(u.total || u.used)} de ${fmtBytes(u.quota)}` : fmtBytes(u.used), usado: u.used, itens: u.count, total: u.total || u.used, cota: u.quota,
    instalado: matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone ? 'Sim, como app' : 'Não, aberto no navegador',
  };
}
function janelasDoSistema() {
  const sobreApp = apps.get('sobre');
  register({ ...sobreApp, id: 'sobre', name: 'Sobre Este Cais', launchpad: false, semDock: true, single: false, launch(args = {}) {
    if (args.app && sobreApp) { // “Sobre o Notas”: a janela simples dos apps, uma por vez
      wm.windowsOf('sobre').filter((w) => !w.data.cais).forEach((w) => wm.close(w));
      return sobreApp.launch.call({ ...this, name: '\u00a0' }, args);
    }
    const ja = wm.windowsOf('sobre').find((w) => w.data.cais);
    if (ja) { wm.focus(ja); return ja; }
    const dados = h('dl.sb-dados');
    const win = wm.open({ app: this, title: '\u00a0', width: 286, height: 440, resizable: false, minimizable: false, transparentTitle: true, data: { cais: true }, noScroll: true,
      content: h('div.sb', h('div.sb-comp', h('div.sb-tela', { style: { backgroundImage: wallpaperCss() } }, h('i'), h('u')), h('div.sb-pe'), h('div.sb-base')), h('h1', 'Cais'), h('p', 'Desktop no navegador'), dados, h('button.btn', { onclick: () => { wm.close(win); launch('ajustes', { page: 'sobre' }); } }, 'Mais Informações…'), h('small', 'Desenhos e código próprios do Cais.')) });
    sobreEsteCais().then((s) => dados.replaceChildren(...[['Aparelho', s.aparelho], ['Navegador', s.navegador], ['Tela', s.tela], ['Memória', s.memoria], ['Armazenamento', s.armazenamento], ['Versão', s.versao]].flatMap(([a, b]) => [h('dt', a), h('dd', b)])));
    return win;
  } });

  register({ id: 'forcar', name: 'Forçar Encerrar Aplicativos', icon: 'monitor', launchpad: false, semDock: true, single: true, launch() {
    const frente = wm.focused?.app.id;
    let sel = frente || 'arquivos';
    const lista = h('div.fe-lista', { role: 'listbox' }), botao = h('button.btn.primary', 'Forçar Encerrar');
    const win = wm.open({ app: this, title: 'Forçar Encerrar Aplicativos', width: 360, height: 400, resizable: false, minimizable: false, noScroll: true,
      content: h('div.fe', h('p', 'Se um aplicativo parar de responder, selecione o nome dele e clique em Forçar Encerrar.'), lista, h('div.fe-pe', h('small', 'Você pode abrir esta janela com ⌥⌘Esc. No Mac, use ⌃⌥Esc.'), botao)) });
    const render = () => {
      const ids = [...new Set([...wm.stack().map((w) => w.app), ...[...wm.windows.values()].map((w) => w.app), apps.get('arquivos')])].filter((a) => a && !a.semDock).map((a) => a.id);
      if (!ids.includes(sel)) [sel] = ids;
      lista.replaceChildren(...ids.map((id) => { const it = h(`div.fe-app${id === sel ? '.sel' : ''}`, { role: 'option' }, h('span', { html: appIcon(apps.get(id).icon || id) }), apps.get(id).name); it.addEventListener('click', () => { sel = id; render(); }); return it; }));
      botao.textContent = sel === 'arquivos' ? 'Reiniciar' : 'Forçar Encerrar';
    };
    botao.onclick = async () => {
      const id = sel, a = apps.get(id);
      if (!await perguntar(id === 'arquivos' ? 'Reiniciar o Arquivos?' : `Forçar “${a.name}” a encerrar?`, 'As alterações não salvas serão perdidas.', botao.textContent, appIcon(a.icon || id))) return;
      wm.windowsOf(id).forEach((w) => wm.close(w, { force: true }));
      if (id === 'arquivos') sys.mesa?.render();
    };
    lista.tabIndex = 0;
    lista.addEventListener('keydown', (e) => { const l = [...lista.children], i = l.findIndex((x) => x.classList.contains('sel')) + { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (l[i]) { l[i].click(); e.preventDefault(); } else if (e.key === 'Enter') botao.click(); });
    const parar = wm.on('change', render);
    win.opts.onClose = () => parar();
    render();
    setTimeout(() => lista.focus({ preventScroll: true }), 60);
    return win;
  } });

  register({ id: 'info', name: 'Informações', icon: 'arquivos', launchpad: false, semDock: true, launch({ path }) {
    const corpo = h('div.in'), nome = path === DIRS.desktop ? 'Mesa' : displayName(path);
    const win = wm.open({ app: this, title: `Informações de ${nome}`, width: 270, height: 430, minWidth: 250, minimizable: false, content: corpo });
    const parte = (titulo, ...k) => h('details', { open: true }, h('summary', titulo), ...k);
    vfs.get(path).then(async (n) => {
      if (!n) return wm.close(win);
      const dentro = n.type === 'dir' ? (await vfs.all()).filter((x) => x.path.startsWith(`${path === '/' ? '' : path}/`)) : [], tam = n.type === 'dir' ? dentro.reduce((a, x) => a + (x.size || 0), 0) : n.size;
      const campo = h('input.field', { value: baseName(path), spellcheck: false, disabled: path === '/' || Object.values(DIRS).includes(path) });
      campo.addEventListener('change', async () => { const novo = await renomearPara(path, campo.value.trim() || baseName(path)); if (novo) { wm.close(win); launch('info', { path: novo }); } else campo.value = baseName(path); });
      const k = kindOf(n), com = n.type === 'file' ? appsPara(n) : [];
      const previa = k === 'image' ? h('img', { src: comMini(n)._thumb || '', alt: '' }) : k === 'text' ? h('pre', await n.blob.slice(0, 700).text()) : h('div.in-ic', { html: n.type === 'dir' ? iconePasta(path) : fileIcon(n, k) });
      return corpo.replaceChildren(
        h('div.in-topo', h('span', { html: n.type === 'dir' ? iconePasta(path) : fileIcon(comMini(n), k) }), h('div', h('b', nome), h('small', `Modificado: ${fmtDate(n.mtime)}`)), h('b', fmtBytes(tam))),
        parte('Geral', h('dl', ...[['Tipo', nomeTipo(n)], ['Tamanho', `${fmtBytes(tam)}${tam >= 1000 ? ` (${tam.toLocaleString('pt-BR')} bytes)` : ''}`], n.type === 'dir' ? ['Itens', String(dentro.length)] : null, ['Onde', `Cais${parent(path) === '/' ? '' : parent(path).replace(/\//g, ' ▸ ')}`], ['Modificado', new Date(n.mtime).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })]].filter(Boolean).flatMap(([a, b]) => [h('dt', a), h('dd', b)]))),
        parte('Nome e extensão', campo),
        com.length ? parte('Abrir com', h('div.in-com', ...com.map((id) => { const b = h('button.btn', h('span', { html: appIcon(apps.get(id).icon || id) }), apps.get(id).name); b.onclick = () => launch(id, { path }); return b; }))) : '',
        parte('Pré-visualização', previa));
    });
    return win;
  } });

  register({ id: 'opcoes-mesa', name: 'Opções de Visualização', icon: 'arquivos', launchpad: false, semDock: true, single: true, launch() {
    const corpo = h('div.om');
    const win = wm.open({ app: this, title: 'Mesa', width: 264, height: 372, resizable: false, minimizable: false, content: corpo, noScroll: true });
    const sel = (k, ops) => { const s = h('select.field', ...ops.map(([v, l]) => h('option', { value: v, selected: String(store.get(k)) === String(v) }, l))); s.onchange = () => store.set(k, typeof store.get(k) === 'number' ? +s.value : s.value); return s; };
    const marcar = (k, l) => { const c = h('input', { type: 'checkbox', checked: !!store.get(k) }); c.onchange = () => store.set(k, c.checked); return h('label.om-marca', c, l); };
    const faixa = (k, min, max, passo, nome) => { const v = h('span', `${store.get(k)}${k === 'mesaIcone' ? ` × ${store.get(k)}` : ''}`), r = h('input', { type: 'range', min, max, step: passo, value: store.get(k) }); r.oninput = () => { store.set(k, +r.value); v.textContent = `${r.value}${k === 'mesaIcone' ? ` × ${r.value}` : ''}`; }; return h('div.om-faixa', h('div', nome, v), r); };
    const render = () => corpo.replaceChildren(marcar('mesaPilhas', 'Usar Pilhas'), store.get('mesaPilhas') ? h('label', 'Agrupar por:', sel('mesaGrupo', [['tipo', 'Tipo'], ['data', 'Data de Modificação']])) : h('label', 'Ordenar por:', sel('mesaOrdem', [['nada', 'Nenhum'], ...ORDENS])), h('hr'), faixa('mesaIcone', 40, 128, 4, 'Tamanho do ícone: '), h('label', 'Espaço da grade:', sel('mesaEspaco', [[0, 'Menor'], [1, 'Médio'], [2, 'Maior']])), h('label', 'Tamanho do texto:', sel('mesaTexto', [10, 11, 12, 13, 14, 16].map((x) => [x, x]))), h('hr'), marcar('mesaInfo', 'Mostrar informações do item'), marcar('mesaPrevia', 'Mostrar prévia no ícone'), marcar('mesaClique', 'Clicar no papel de parede mostra a Mesa'), h('hr'), h('button.btn', { onclick: () => { for (const [k, v] of Object.entries({ mesaIcone: 64, mesaEspaco: 1, mesaTexto: 12, mesaInfo: false, mesaPrevia: true })) store.set(k, v); render(); } }, 'Usar Padrão'));
    const parar = store.on('change:mesaPilhas', render);
    win.opts.onClose = () => parar();
    render();
    return win;
  } });
}

/** Menu do botão verde: mover, redimensionar e organizar janelas. */
function popoverVerde(win, btn) {
  if (mission || (!btn.matches(':hover, .rhover, :active') && !isTouch) || win.state === 'fullscreen' || win.opts.resizable === false) return;
  const r = btn.getBoundingClientRect(), n = wm.tileable(win.space).length;
  const bt = (titulo, areas, fn, off) => {
    const b = h('button.zp-btn', { title: titulo, 'aria-label': titulo, disabled: !!off }, h('span', ...areas.map(([x, y, w, hh, forte]) => h(`i${forte === 0 ? '.fraco' : ''}`, { style: { left: `${x}%`, top: `${y}%`, width: `${w}%`, height: `${hh}%` } }))));
    b.addEventListener('click', () => { closeMenu(); fn(); });
    return b;
  };
  const ir = (onde) => () => wm.tile(win, onde);
  const menu = h('div.menu.zoom-pop',
    h('div.zp-title', 'Mover e Redimensionar'),
    h('div.zp-row', bt('Metade esquerda', [[0, 0, 48, 100]], ir('left')), bt('Metade direita', [[52, 0, 48, 100]], ir('right')), bt('Metade superior', [[0, 0, 100, 46]], ir('top')), bt('Metade inferior', [[0, 54, 100, 46]], ir('bottom'))),
    h('div.zp-row', bt('Quarto superior esquerdo', [[0, 0, 48, 46]], ir('tl')), bt('Quarto superior direito', [[52, 0, 48, 46]], ir('tr')), bt('Quarto inferior esquerdo', [[0, 54, 48, 46]], ir('bl')), bt('Quarto inferior direito', [[52, 54, 48, 46]], ir('br'))),
    h('div.zp-title', 'Preencher e Organizar'),
    h('div.zp-row', bt('Preencher', [[0, 0, 100, 100]], ir('fill')), bt('Duas janelas lado a lado', [[0, 0, 48, 100], [52, 0, 48, 100, 0]], () => wm.arrange(2, win), n < 2), bt('Três janelas: metade e dois quartos', [[0, 0, 48, 100], [52, 0, 48, 46, 0], [52, 54, 48, 46, 0]], () => wm.arrange(3, win), n < 3), bt('Quatro janelas em quartos', [[0, 0, 48, 46], [52, 0, 48, 46, 0], [0, 54, 48, 46, 0], [52, 54, 48, 46, 0]], () => wm.arrange(4, win), n < 4)),
    h('div.menu-sep'));
  montarMenu([{ label: 'Tela Cheia', action: () => wm.toggleFullscreen(win) }, { label: 'Centralizar', action: ir('center') }, { label: 'Voltar ao Tamanho Anterior', disabled: !win.tiled && win.state !== 'zoomed', action: () => wm.untile(win) }], menu, 0);
  abrirPainel(menu, null);
  Object.assign(menu.style, { left: `${clamp(r.left - 10, 4, Math.max(4, innerWidth - 244))}px`, top: `${r.bottom + 6}px` });
}

// ================================================================= início
export function initSystem() {
  Object.assign(sys, { notify, showMenu, closeMenu, launchpad, spotlight, missionControl, lockScreen, renamePrompt, addRecent, dialogo, perguntar, notaRapida, protecaoDeTela, wallpaperCss });
  register(appClima);
  janelasDoSistema();
  applyAppearance();
  store.on('change', (k) => {
    if (['appearance', 'accent', 'wallpaper', 'wallpaperCustom', 'reduceTransparency', 'menubarTransparente'].includes(k)) applyAppearance();
    else if (['_brightness', 'nightShift', 'nightShiftForca', 'textoTam'].includes(k)) aplicarTela();
    else if (k === '_volume' || k === '_mudo') aplicarVolume();
  });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyAppearance);
  document.addEventListener('play', (e) => aplicarVolume(e.target), true);
  acompanharRecentes();
  buildMenubar();
  buildDock();
  buildDesktop();
  iniciarWidgetsMesa();
  keyboard();
  cantosAtivos();
  vigiarParado();
  // O cursor comandado pelo celular não mexe nos controles deslizantes do navegador: o Cais faz isso por ele.
  addEventListener('pointerdown', (e) => {
    const r = e.target;
    if (e.isTrusted || !r.matches?.('input[type=range]')) return;
    const por = (ev) => { const b = r.getBoundingClientRect(), min = +(r.min || 0), max = +(r.max || 100); r.value = min + clamp((ev.clientX - b.left - 8) / (b.width - 16), 0, 1) * (max - min); r.dispatchEvent(new Event('input', { bubbles: true })); };
    por(e);
    wm.track(e, por, () => r.dispatchEvent(new Event('change', { bubbles: true })));
  }, true);
  wm.on('titlemenu', (win, e) => showMenu([
    { label: 'Minimizar', disabled: win.opts.minimizable === false, action: () => wm.minimize(win) },
    { label: 'Zoom', disabled: win.opts.resizable === false, action: () => wm.zoom(win) },
    { label: win.state === 'fullscreen' ? 'Sair da Tela Cheia' : 'Entrar em Tela Cheia', disabled: win.opts.resizable === false, action: () => wm.toggleFullscreen(win) },
    { sep: true },
    { label: 'Metade Esquerda', disabled: win.opts.resizable === false, action: () => wm.tile(win, 'left') },
    { label: 'Metade Direita', disabled: win.opts.resizable === false, action: () => wm.tile(win, 'right') },
    { label: 'Organizar', submenu: organizar(win) },
    { sep: true },
    { label: 'Fechar', action: () => wm.close(win) },
  ], e.clientX, e.clientY));
  wm.on('zoompop', popoverVerde);
}
