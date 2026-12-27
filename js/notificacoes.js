// Notificações do Cais: avisos no canto da tela, histórico, Foco (Não Perturbe) e a Central de Notificações.
import { h, $, uid, onContext } from './util.js';
import { wm } from './wm.js';
import { store, appData } from './store.js';
import { apps, launch, sys } from './core.js';
import { appIcon, glyph } from './icons.js';
import { TIPOS, criarWidget, menuWidget, botaoRemover, editarWidgets, fecharGaleria } from './widgets.js';

const overlays = () => document.getElementById('overlays');
const editando = () => document.getElementById('os').classList.contains('editando-widgets');
const MAXIMO = 80;
const acoes = new Map();                 // id do aviso → o que fazer ao clicar (só nesta sessão)
const expandidos = new Set();            // grupos abertos na Central
let hist = appData.get('notificacoes', []) || [];
let central = null;

const nomeApp = (id) => apps.get(id)?.name || 'Cais';
const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const ha = (t) => {
  const min = Math.floor((Date.now() - t) / 60000), hoje = new Date().setHours(0, 0, 0, 0);
  return min < 1 ? 'agora' : min < 60 ? `há ${min} min` : t >= hoje ? hora(t) : t >= hoje - 864e5 ? `Ontem, ${hora(t)}` : new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' });
};
function remover(filtro) { hist = hist.filter((n) => !filtro(n)); appData.set('notificacoes', hist); desenharHistorico(); }
function abrir(n) {
  remover((x) => x.id === n.id);
  fecharCentral();
  if (acoes.has(n.id)) return acoes.get(n.id)();
  const app = apps.get(n.app);
  if (!app || app.action || n.app === 'ajuda') return undefined;
  return wm.windowsOf(n.app).length ? sys.activate?.(n.app) : launch(n.app);
}

/** Cartão de aviso: clique abre, × ou deslizar para a direita dispensa (dedo, mouse ou dois dedos no trackpad). */
function cartao(n, { aoAbrir, aoDispensar }) {
  const x = h('button.nc-x', { html: glyph('close'), 'aria-label': 'Dispensar' }), quando = h('small', ha(n.t));
  quando._t = n.t;
  const el = h('div.nc-card', { role: 'button' }, h('div.nc-ic', { html: n.app === 'cais' ? '<img src="icons/icon.svg" alt="">' : appIcon(apps.get(n.app)?.icon || n.app) }), h('div.nc-txt', h('div', h('b', n.titulo), quando), n.texto ? h('p', n.texto) : null), x);
  let arrastou = 0, roda = 0;
  const sair = () => { el.classList.add('out'); setTimeout(aoDispensar, 220); };
  x.addEventListener('pointerdown', (e) => e.stopPropagation());
  x.addEventListener('click', (e) => { e.stopPropagation(); sair(); });
  el.addEventListener('click', () => { if (performance.now() - arrastou > 120) aoAbrir(); });
  el.addEventListener('wheel', (e) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; roda -= e.deltaX; if (roda > 90) { roda = -1e9; sair(); } }, { passive: true });
  el.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return;
    const sx = e.clientX, sy = e.clientY;
    let dx = 0, vale = false;
    wm.track(e, (ev) => {
      dx = ev.clientX - sx;
      if (!vale && (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(ev.clientY - sy))) return;
      vale = true;
      el.style.transition = 'none';
      el.style.transform = `translateX(${dx > 0 ? dx : dx / 6}px)`;
    }, (ev) => {
      if (!vale) return;
      arrastou = performance.now();
      el.style.transition = '';
      if (dx > 90 && ev.type !== 'pointercancel') { el.style.setProperty('--dx', `${dx}px`); sair(); } else el.style.transform = '';
    });
  });
  return el;
}

/** Mostra um aviso e guarda no histórico. `icon` é o id do app; `acao` roda ao clicar (sem ela, o clique abre o app). */
export function notify(title, text, icon = 'ajuda', { acao } = {}) {
  const n = { id: uid(), t: Date.now(), titulo: String(title), texto: text ? String(text) : '', app: icon };
  if (acao) acoes.set(n.id, acao);
  hist = [n, ...hist].slice(0, MAXIMO);
  appData.set('notificacoes', hist);
  desenharHistorico();
  if (focoAtivo() || central) return;
  let box = $('.notifs');
  if (!box) { box = h('div.notifs'); overlays().append(box); }
  let t = 0;
  const some = () => { clearTimeout(t); el.remove(); };
  const contar = () => { t = setTimeout(() => { el.classList.add('out'); setTimeout(some, 260); }, 5000); };
  const el = cartao(n, { aoAbrir: () => { some(); abrir(n); }, aoDispensar: () => { some(); remover((x) => x.id === n.id); } });
  el.classList.add('notif');
  el.addEventListener('pointerenter', () => clearTimeout(t));
  el.addEventListener('pointerleave', contar);
  box.prepend(el);
  while (box.children.length > 4) box.lastChild.remove();
  contar();
}

// ================================================================= Foco (Não Perturbe)
export function foco(ligar, ate = 0) { store.set('_dndAte', ligar ? ate : 0); store.set('_dnd', !!ligar); sys.renderMenubar?.(); }
/** true enquanto o Não Perturbe vale; desliga sozinho quando o prazo acaba. Os avisos vão direto para a Central. */
export function focoAtivo() {
  const ate = store.get('_dndAte');
  if (store.get('_dnd') && ate && Date.now() >= ate) foco(false);
  return !!store.get('_dnd');
}
export const textoFoco = () => { const ate = store.get('_dndAte'); return !focoAtivo() ? 'Desativado' : !ate ? 'Ativado' : `Até ${new Date(ate).toDateString() === new Date().toDateString() ? '' : 'amanhã, '}${hora(ate)}`; };
export function opcoesFoco() {
  const noite = new Date().setHours(19, 0, 0, 0), amanha = new Date(); amanha.setDate(amanha.getDate() + 1); amanha.setHours(7, 0, 0, 0);
  return [['Por 1 hora', Date.now() + 36e5], ...(Date.now() < noite - 18e5 ? [['Até hoje à noite', noite]] : []), ['Até amanhã de manhã', amanha.getTime()], ['Até eu desativar', 0]].map(([label, ate]) => ({ label, ate, action: () => foco(true, ate) }));
}

// ================================================================= Central de Notificações
function desenharHistorico() {
  if (!central) return;
  const grupos = [...new Set(hist.map((n) => n.app))].map((app) => ({ app, itens: hist.filter((n) => n.app === app) }));
  central.hist.replaceChildren(
    h('div.nc-topo', h('b', 'Central de Notificações'), hist.length ? h('button.nc-pilula', { onclick: () => remover(() => true) }, 'Limpar Tudo') : null),
    ...(grupos.length ? grupos.map(({ app, itens }) => {
      const aberto = itens.length === 1 || expandidos.has(app);
      const cards = (aberto ? itens : itens.slice(0, 1)).map((n) => cartao(n, {
        aoAbrir: () => { if (aberto) abrir(n); else { expandidos.add(app); desenharHistorico(); } },
        aoDispensar: () => remover(aberto ? (x) => x.id === n.id : (x) => x.app === app),
      }));
      if (aberto && itens.length > 1) cards.unshift(h('div.nc-gtopo', h('b', nomeApp(app)), h('button.nc-pilula', { onclick: () => { expandidos.delete(app); desenharHistorico(); } }, 'Mostrar Menos'), h('button.nc-pilula.x', { html: glyph('close'), title: 'Limpar este grupo', onclick: () => { expandidos.delete(app); remover((x) => x.app === app); } })));
      return h(`div.nc-grupo${aberto ? '' : `.pilha${itens.length > 2 ? '.tres' : ''}`}`, ...cards, aberto ? null : h('span.nc-mais', `+${itens.length - 1}`));
    }) : [h('p.nc-vazio', 'Nenhuma notificação')]));
}
function desenharWidgets() {
  if (!central) return;
  const lista = store.get('ncWidgets').filter((w) => TIPOS[w.tipo]);
  central.grade.replaceChildren(...lista.map((w) => {
    const el = criarWidget(w);
    el.append(botaoRemover(w, 'ncWidgets'));
    onContext(el, (e) => menuWidget(w, 'ncWidgets', e));
    el.addEventListener('pointerdown', (e) => { if (editando() && e.button === 0) reordenar(e, el, w); });
    return el;
  }));
}
function reordenar(e, el, w) {
  const sx = e.clientX, sy = e.clientY;
  let mexeu = false, ox = 0, oy = 0;
  wm.track(e, (ev) => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!mexeu && Math.hypot(dx, dy) < 6) return;
    mexeu = true;
    el.classList.add('arrastando');
    el.style.transform = '';
    const alvo = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => x._w && x !== el && x.parentElement === central?.grade);
    if (alvo) { const r = alvo.getBoundingClientRect(), antes = ev.clientY < r.top + r.height / 2 && (ev.clientX < r.left + r.width / 2 || alvo._w.tam === 'm'); const a = el.getBoundingClientRect(); antes ? alvo.before(el) : alvo.after(el); const b = el.getBoundingClientRect(); ox += a.left - b.left; oy += a.top - b.top; }
    el.style.transform = `translate(${dx + ox}px, ${dy + oy}px)`;
  }, () => {
    if (!mexeu) return;
    el.classList.remove('arrastando');
    store.set('ncWidgets', [...central.grade.children].map((x) => store.get('ncWidgets').find((y) => y.id === x._w.id)).filter(Boolean));
  });
}
const fora = (e) => { if (!editando() && !e.target.closest?.('.nc, .menu, .mb-clock, .dg-fundo, .r-cursor')) fecharCentral(); };
export const centralAberta = () => !!central;
export function abrirCentral() {
  if (central) return;
  sys.closeMenu?.();
  $('.notifs')?.replaceChildren();
  const lista = h('div.nc-hist'), grade = h('div.nc-widgets');
  central = { el: h('div.nc', h('div.nc-rolagem', lista, grade, h('button.nc-editar', { onclick: () => editarWidgets() }, 'Editar Widgets'))), hist: lista, grade };
  overlays().append(central.el);
  desenharHistorico(); desenharWidgets();
  $('.mb-clock')?.classList.add('open');
  addEventListener('pointerdown', fora, true);
}
export function fecharCentral() {
  if (!central) return;
  const { el } = central;
  central = null;
  fecharGaleria();
  el.classList.add('out');
  setTimeout(() => el.remove(), 260);
  $('.mb-clock')?.classList.remove('open');
  removeEventListener('pointerdown', fora, true);
}
export const alternarCentral = () => (central ? fecharCentral() : abrirCentral());
export const limparNotificacoes = () => remover(() => true);
store.on('change:ncWidgets', desenharWidgets);
setInterval(() => { if (central && !document.hidden) central.hist.querySelectorAll('.nc-txt small').forEach((s) => { if (s._t) s.textContent = ha(s._t); }); }, 30000);

Object.assign(sys, { abrirCentral, fecharCentral, alternarCentral });
