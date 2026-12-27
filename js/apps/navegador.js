// Navegador do Cais: abas, endereço, favoritos e página inicial.
// Limite da web: muitos sites recusam abrir dentro de outra página (proteção deles); para esses há "Abrir em nova aba".
import { h, uid } from '../util.js';
import { wm } from '../wm.js';
import { store, appData } from '../store.js';
import { register, searchUrl, webApps, webIcon, openWebApp, sys } from '../core.js';
import { appIcon, glyph } from '../icons.js';

const START = 'cais:inicio';
const FAVS_DEFAULT = [
  { name: 'Google', url: 'https://www.google.com/webhp?igu=1' }, { name: 'Wikipédia', url: 'https://pt.m.wikipedia.org' },
  { name: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html?bbox=-44.1%2C-20.05%2C-43.85%2C-19.8' },
  { name: 'Excalidraw', url: 'https://excalidraw.com' }, { name: 'Photopea', url: 'https://www.photopea.com' },
];
const favs = () => appData.get('favoritos', FAVS_DEFAULT);

function normalize(input) {
  const q = input.trim();
  if (!q) return START;
  if (q.startsWith('cais:')) return q;
  if (/^https?:\/\//i.test(q)) return q;
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/\S*)?$/i.test(q) || /^localhost(:\d+)?/.test(q)) return `https://${q}`;
  return searchUrl(q);
}
const prettyUrl = (u) => (u === START ? '' : u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''));
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };

function launch({ url, title } = {}) {
  const tabs = [];
  let active = null, zoom = 1;
  const back = h('button.tb-btn', { html: glyph('back'), title: 'Voltar' });
  const fwd = h('button.tb-btn', { html: glyph('forward'), title: 'Avançar' });
  const reload = h('button.tb-btn', { html: glyph('reload'), title: 'Recarregar' });
  const addr = h('input.field.nv-addr', { placeholder: 'Buscar ou digitar endereço', spellcheck: false, autocapitalize: 'off', autocomplete: 'off' });
  const star = h('button.tb-btn', { html: glyph('star'), title: 'Adicionar aos favoritos' });
  const newTab = h('button.tb-btn', { html: glyph('plus'), title: 'Nova aba' });
  const more = h('button.tb-btn', { title: 'Mais', html: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5.5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="18.5" r="1.6"/></svg>' });
  const toolbar = h('div.nv-toolbar', back, fwd, reload, addr, star, newTab, more);
  const tabBar = h('div.nv-tabs');
  const favBar = h('div.nv-favs');
  const notice = h('div.nv-notice', { hidden: true });
  const stage = h('div.nv-stage');
  const content = h('div.nv', tabBar, favBar, notice, stage);
  const win = wm.open({ app: APP, title: title || 'Nova aba', width: 1040, height: 660, tall: true, toolbar, content, noScroll: true, minWidth: 380 });
  win.titleEl.remove();

  const renderFavs = () => favBar.replaceChildren(...favs().map((f) => {
    const b = h('button.nv-fav', h('span.nv-fav-ic', hostOf(f.url)[0]?.toUpperCase() || '•'), f.name);
    b.onclick = () => nav(f.url);
    return b;
  }));

  const makeTab = (u) => {
    const t = { id: uid(), url: START, title: 'Nova aba', stack: [], i: -1, frame: null, page: null };
    t.tabEl = h('div.nv-tab', h('span.nv-tab-title', 'Nova aba'), h('button.nv-tab-x', { html: glyph('close') }));
    t.tabEl.addEventListener('click', (e) => { if (e.target.closest('.nv-tab-x')) closeTab(t); else select(t); });
    tabs.push(t); tabBar.append(t.tabEl);
    select(t);
    nav(u || store.get('homepage') || START);
    return t;
  };
  const closeTab = (t) => {
    const i = tabs.indexOf(t);
    tabs.splice(i, 1); t.tabEl.remove(); t.frame?.remove(); t.page?.remove();
    if (!tabs.length) return wm.close(win);
    if (active === t) select(tabs[Math.max(0, i - 1)]);
    paintTabs();
  };
  const select = (t) => {
    active = t;
    for (const x of tabs) { x.tabEl.classList.toggle('on', x === t); if (x.frame) x.frame.hidden = x !== t; if (x.page) x.page.hidden = x !== t; }
    addr.value = prettyUrl(t.url);
    win.setTitle(t.title);
    paintTabs();
    updateButtons();
  };
  const paintTabs = () => { tabBar.hidden = tabs.length < 2; };
  const updateButtons = () => {
    back.disabled = !active || active.i <= 0;
    fwd.disabled = !active || active.i >= active.stack.length - 1;
    const isFav = favs().some((f) => f.url === active?.url);
    star.classList.toggle('on', isFav);
  };

  const show = (t, u) => {
    t.url = u;
    t.frame?.remove(); t.page?.remove(); t.frame = t.page = null;
    notice.hidden = true;
    if (u === START) {
      t.page = startPage();
      t.title = 'Página inicial';
      stage.append(t.page);
    } else {
      t.frame = h('iframe.nv-frame', { src: u, allow: 'fullscreen; autoplay; clipboard-write; camera; microphone; geolocation; picture-in-picture', referrerpolicy: 'strict-origin-when-cross-origin', allowfullscreen: true });
      applyZoom(t.frame);
      stage.append(t.frame);
      t.title = webApps().find((w) => u.startsWith(w.url))?.name || hostOf(u);
      const known = webApps().find((w) => hostOf(w.url) === hostOf(u));
      const blocked = known && !known.embed;
      notice.replaceChildren(
        h('span', blocked ? `${known.name} não deixa abrir dentro de outra página.` : 'Se a página ficar em branco, o site não deixa abrir dentro de outra página.'),
        h('button.btn', { onclick: () => window.open(u, '_blank', 'noopener') }, 'Abrir em nova aba'),
        h('button.nv-notice-x', { html: glyph('close'), onclick: () => (notice.hidden = true) }));
      notice.hidden = /google\.com\/(webhp|search)/.test(u) || (known?.embed ?? false);
    }
    t.tabEl.querySelector('.nv-tab-title').textContent = t.title;
    if (t === active) { addr.value = prettyUrl(u); win.setTitle(t.title); }
    for (const x of tabs) { if (x.frame) x.frame.hidden = x !== active; if (x.page) x.page.hidden = x !== active; }
    updateButtons();
  };
  const nav = (input) => {
    const u = normalize(input);
    const t = active;
    t.stack = t.stack.slice(0, t.i + 1); t.stack.push(u); t.i = t.stack.length - 1;
    show(t, u);
  };
  const applyZoom = (f) => { if (!f) return; f.style.width = `${100 / zoom}%`; f.style.height = `${100 / zoom}%`; f.style.transform = zoom === 1 ? '' : `scale(${zoom})`; };

  const startPage = () => {
    const q = h('input.nv-start-q', { placeholder: 'Pesquisar ou digitar endereço', spellcheck: false });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') nav(q.value); });
    const tiles = webApps().filter((w) => w.embed); // só sites que abrem dentro do Cais
    return h('div.nv-start',
      h('div.nv-logo', 'Cais'), q,
      h('div.nv-tiles', ...tiles.map((w) => {
        const b = h(`button.nv-tile${w.embed ? '' : '.ext'}`, h('div.nv-tile-ic', { html: webIcon(w) }), h('span', w.name));
        b.onclick = () => (w.embed ? nav(w.url) : openWebApp(w));
        return b;
      })),
      );
  };

  addr.addEventListener('keydown', (e) => { if (e.key === 'Enter') { nav(addr.value); addr.blur(); } });
  addr.addEventListener('focus', () => setTimeout(() => addr.select(), 0));
  back.onclick = () => { if (active.i > 0) show(active, active.stack[--active.i]); };
  fwd.onclick = () => { if (active.i < active.stack.length - 1) show(active, active.stack[++active.i]); };
  reload.onclick = () => show(active, active.url);
  newTab.onclick = () => makeTab();
  star.onclick = () => {
    if (active.url === START) return;
    const list = favs();
    const i = list.findIndex((f) => f.url === active.url);
    if (i >= 0) list.splice(i, 1); else list.push({ name: active.title, url: active.url });
    appData.set('favoritos', list); renderFavs(); updateButtons();
  };
  more.onclick = () => {
    const r = more.getBoundingClientRect();
    sys.showMenu([
      { label: `Zoom: ${Math.round(zoom * 100)}%`, disabled: true },
      { label: 'Aumentar', shortcut: '⌘+', action: () => { zoom = Math.min(2, zoom + 0.1); tabs.forEach((t) => applyZoom(t.frame)); } },
      { label: 'Diminuir', shortcut: '⌘−', action: () => { zoom = Math.max(0.5, zoom - 0.1); tabs.forEach((t) => applyZoom(t.frame)); } },
      { label: 'Tamanho real', action: () => { zoom = 1; tabs.forEach((t) => applyZoom(t.frame)); } },
      { sep: true },
      { label: 'Recarregar', action: () => reload.click() },
      { label: 'Abrir em nova aba (fora do Cais)', disabled: active.url === START, action: () => window.open(active.url, '_blank', 'noopener') },
      { label: 'Copiar endereço', disabled: active.url === START, action: () => navigator.clipboard?.writeText(active.url) },
      { sep: true },
      { label: 'Instalar site como app', disabled: active.url === START, action: () => installSite(active) },
      { label: favBar.hidden ? 'Mostrar barra de favoritos' : 'Ocultar barra de favoritos', action: () => { favBar.hidden = !favBar.hidden; } },
    ], r.right, r.bottom + 4, { align: 'right' });
  };
  const installSite = (t) => {
    const list = store.get('customWebApps') || [];
    if (list.some((w) => w.url === t.url)) return sys.notify('Já instalado', `${t.title} já está no Launchpad.`, 'navegador');
    store.set('customWebApps', [...list, { name: t.title, url: t.url, embed: true }]);
    sys.notify('Site instalado', `${t.title} agora aparece no Launchpad, em “Seus sites”.`, 'navegador');
  };

  renderFavs();
  makeTab(url);
  win.data.open = (u) => makeTab(u);
  return win;
}

const APP = { id: 'navegador', name: 'Navegador', launch, onReopen: (w, a) => a.url && w.data.open(a.url),
  menus: (win) => ({
    Arquivo: [
      { label: 'Nova Janela', shortcut: '⌥N', action: () => launch({}) },
      { label: 'Nova Aba', shortcut: '⌥T', disabled: !win, action: () => win.data.open() },
      { sep: true },
      { label: 'Fechar Janela', shortcut: '⌥W', disabled: !win, action: () => wm.close(win) },
    ],
  }) };
register(APP);
