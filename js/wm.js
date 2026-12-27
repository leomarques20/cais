// Gerenciador de janelas do Cais.
import { h, svgEl, Emitter, onDoubleTap, onContext, clamp, compact, uid } from './util.js';
import { TL } from './icons.js';
import { store } from './store.js';

const os = () => document.getElementById('os');
// Partes da barra de título que recebem o clique em vez de arrastar a janela.
const FIXO = 'button, input, select, textarea, a, label, [contenteditable], [role], [tabindex], .segmented, [data-nodrag]';
const ehFixo = (win, alvo) => { const x = alvo.closest?.(FIXO); return !!x && win.titlebar.contains(x); };

// ================================================================= animação de minimizar (Gênio e Escala)
const entre = (a, b, t) => a + (b - a) * t;
const trecho = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const suave = (t) => t * t * (3 - 2 * t);

/** Matriz que leva o retângulo w × hh ao quadrilátero [sup. esq., sup. dir., inf. dir., inf. esq.]. */
function homografia(w, hh, [a, b, c, d]) {
  const x1 = b.x - c.x, x2 = d.x - c.x, x3 = a.x - b.x + c.x - d.x, y1 = b.y - c.y, y2 = d.y - c.y, y3 = a.y - b.y + c.y - d.y;
  const det = x1 * y2 - x2 * y1 || 1e-6, g = (x3 * y2 - x2 * y3) / det, k = (x1 * y3 - x3 * y1) / det;
  return [(b.x - a.x + g * b.x) / w, (d.x - a.x + k * d.x) / hh, a.x, (b.y - a.y + g * b.y) / w, (d.y - a.y + k * d.y) / hh, a.y, g / w, k / hh, 1];
}
/** Desfaz a homografia: ponto da tela → ponto dentro da janela. */
function volta([a, b, c, d, e, f, g, k, i], x, y) {
  const A = e * i - f * k, B = c * k - b * i, C = b * f - c * e, D = f * g - d * i, E = a * i - c * g, F = c * d - a * f, G = d * k - e * g, H = b * g - a * k, I = a * e - b * d;
  const z = G * x + H * y + I || 1e-9;
  return `${((A * x + B * y + C) / z).toFixed(1)}px ${((D * x + E * y + F) / z).toFixed(1)}px`;
}
/**
 * Quadros do efeito Gênio. A janela escorre por um funil em S até o Dock: a forma vem do recorte (clip-path) e o conteúdo
 * acompanha com uma matriz de perspectiva. Assim funciona com qualquer janela (sites, vídeos, telas de desenho).
 */
function quadrosGenio(r, alvo, lado) {
  const v = lado === 'bottom';
  const ini = v ? r.y : lado === 'left' ? r.x + r.w : r.x, fim = v ? alvo.y : alvo.x, dir = lado === 'left' ? -1 : 1;
  const tam = v ? r.h : r.w, L = Math.max((fim - ini) * dir, 60), e = tam / L;
  const c = v ? [r.x, r.x + r.w] : [r.y, r.y + r.h], centro = v ? alvo.x : alvo.y, a = [centro - alvo.w / 2, centro + alvo.w / 2];
  const ponto = (s, x) => (v ? { x: x - r.x, y: s * L } : { x: ini + dir * s * L - r.x, y: x - r.y });
  const N = 12, QUADROS = 30, out = [];
  for (let q = 0; q <= QUADROS; q++) {
    const t = q / QUADROS;
    const forca = suave(trecho(t, 0, 0.45)), perto = entre(e, 1, suave(trecho(t, 0, 0.5))), longe = 0.992 * trecho(t, 0.24, 1) ** 1.7;
    const borda = (s, i) => entre(c[i], a[i], (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, s)))) * forca);
    const L0 = ponto(longe, borda(longe, 0)), L1 = ponto(longe, borda(longe, 1));
    // O conteúdo precisa cobrir o funil: do lado que fecha, acompanha pela metade; do lado que abre (Dock fora da direção da janela), passa um pouco.
    const ate = (i) => { const x = borda(longe, i), y = borda(perto, i); return entre(x, y, (i ? y > x : y < x) ? 1.14 : 0.55); };
    const P0 = ponto(perto, ate(0)), P1 = ponto(perto, ate(1));
    const m = homografia(r.w, r.h, v ? [L0, L1, P1, P0] : lado === 'left' ? [P0, L0, L1, P1] : [L0, P0, P1, L1]);
    const folga = 90 * (1 - trecho(t, 0, 0.16)); // a sombra some aos poucos, não de uma vez
    const contorno = [];
    for (const i of [0, 1]) for (let j = 0; j <= N; j++) {
      const f = i ? 1 - j / N : j / N, s = entre(longe, perto, f) + (f === 0 ? -folga / L : f === 1 ? folga / L : 0);
      const p = ponto(s, borda(entre(longe, perto, f), i) + (i ? folga : -folga));
      contorno.push(volta(m, p.x, p.y));
    }
    const n = (x) => x.toFixed(7);
    out.push({ transformOrigin: '0 0', transform: `matrix3d(${n(m[0])},${n(m[3])},0,${n(m[6])},${n(m[1])},${n(m[4])},0,${n(m[7])},0,0,1,0,${n(m[2])},${n(m[5])},0,1)`, clipPath: `polygon(${contorno.join(',')})`, opacity: t > 0.92 ? 1 - trecho(t, 0.92, 1) * 0.9 : 1 });
  }
  return out;
}

class WM extends Emitter {
  constructor() {
    super();
    this.windows = new Map();   // id -> win
    this.z = 10;
    this.focused = null;
    this.current = 0;           // mesa atual
    this.spaces = [];
  }

  init() {
    this.spacesEl = document.getElementById('spaces');
    this.snapEl = document.getElementById('snap-preview');
    const n = Math.max(1, store.get('desktops') || 1);
    for (let i = 0; i < n; i++) this.addSpace(false);
    this.layoutSpaces();
    addEventListener('resize', () => { this.layoutSpaces(); this.windows.forEach((w) => this.fitIntoArea(w)); });
    // Clique fora de janelas tira o foco (a barra de menus volta para o Arquivos/Cais).
    document.getElementById('wallpaper').addEventListener('pointerdown', () => this.blurAll());
  }

  // ------------------------------------------------------------ mesas
  addSpace(save = true) {
    const el = h('div.space');
    this.spacesEl.append(el);
    this.spaces.push(el);
    if (save) { store.set('desktops', this.spaces.length); this.layoutSpaces(); this.emit('spaces'); }
    return this.spaces.length - 1;
  }
  removeSpace(i) {
    if (this.spaces.length <= 1) return;
    const target = i > 0 ? i - 1 : 1;
    [...this.windows.values()].filter((w) => w.space === i).forEach((w) => this.moveToSpace(w, target, false));
    this.spaces[i].remove();
    this.spaces.splice(i, 1);
    this.windows.forEach((w) => { if (w.space > i) w.space--; });
    if (this.current >= this.spaces.length) this.current = this.spaces.length - 1;
    else if (this.current > i) this.current--;
    store.set('desktops', this.spaces.length);
    this.layoutSpaces(); this.emit('spaces');
  }
  switchSpace(i, { animate = true } = {}) {
    i = clamp(i, 0, this.spaces.length - 1);
    if (i === this.current) return;
    this.showDesktop(false);
    this.current = i;
    this.layoutSpaces(animate);
    const top = this.topWindow(i);
    top ? this.focus(top) : this.blurAll();
    this.emit('spaces');
  }
  layoutSpaces(animate = false) {
    this.spaces.forEach((el, i) => {
      el.style.transition = animate ? '' : 'none';
      el.style.transform = `translateX(${(i - this.current) * 100}%)`;
      el.classList.toggle('hidden-space', i !== this.current && !animate);
      if (animate) setTimeout(() => el.classList.toggle('hidden-space', i !== this.current), 460);
    });
    this.updateFullscreenMode();
  }
  moveToSpace(win, i, follow = true) {
    if (i >= this.spaces.length) i = this.addSpace();
    win.space = i;
    this.spaces[i].append(win.el);
    if (follow) this.switchSpace(i);
    else if (this.focused === win && i !== this.current) { this.focused = null; win.el.classList.remove('active'); const next = this.topWindow(); next ? this.focus(next) : this.emit('focus', null); }
    this.emit('change');
  }

  // ------------------------------------------------------------ área útil
  area() {
    const W = innerWidth, H = innerHeight;
    const top = (os().classList.contains('fullscreen-mode') ? 0 : document.getElementById('menubar').offsetHeight);
    const dock = document.getElementById('dock');
    const pos = store.get('dockPosition'), hide = store.get('dockAutohide');
    // iPhone deitado: as janelas não ficam embaixo da Dynamic Island.
    const raiz = getComputedStyle(document.documentElement), borda = (v) => parseFloat(raiz.getPropertyValue(v)) || 0;
    let left = borda('--esq'), right = W - borda('--dir'), bottom = H;
    // offset* ignora a animação de esconder o Dock: a conta vale também ao sair da tela cheia.
    if (!hide && dock?.offsetHeight) {
      if (pos === 'bottom') bottom = dock.offsetTop - 2;
      if (pos === 'left') left = dock.offsetLeft + dock.offsetWidth + 2;
      if (pos === 'right') right = dock.offsetLeft - 2;
    }
    return { x: left, y: top, w: right - left, h: Math.max(200, bottom - top) };
  }

  // ------------------------------------------------------------ criar janelas
  /**
   * opts: { app, title, width, height, x, y, minWidth, minHeight, tall (barra alta com ferramentas),
   *         transparentTitle, resizable, content (Node), toolbar (Node), onClose, onFocus, onResize, menus, data,
   *         documento: { nome(), alterado(), salvar() } (para perguntar ao fechar) }
   */
  open(opts) {
    const app = opts.app;
    const id = uid();
    const a = this.area();
    const small = compact();
    let w = Math.min(opts.width || 720, a.w - (small ? 0 : 40));
    let hh = Math.min(opts.height || 480, a.h - (small ? 0 : 30));
    // Cascata: cada nova janela desce 22 px.
    const count = [...this.windows.values()].filter((x) => x.space === this.current).length;
    let x = opts.x ?? clamp(Math.round(a.x + (a.w - w) / 2 + (count % 6) * 22 - 40), a.x, Math.max(a.x, a.x + a.w - w));
    let y = opts.y ?? Math.round(a.y + Math.max(8, (a.h - hh) / 2.6) + (count % 6) * 22);

    const titleEl = h('span.title', opts.title || app.name);
    const btn = (k, label) => {
      const b = h(`button.tl.${k}`, { 'aria-label': label, tabindex: -1 });
      b.append(svgEl(TL[k]));
      return b;
    };
    const closeB = btn('close', 'Fechar'), minB = btn('min', 'Minimizar'), zoomB = btn('zoom', 'Tela cheia');
    const traffic = h('div.traffic', closeB, minB, zoomB);
    const titlebar = h(`div.titlebar${opts.tall ? '.tall' : ''}${opts.transparentTitle ? '.transparent' : ''}`, traffic, titleEl, opts.toolbar ? h('div.win-toolbar', opts.toolbar) : null);
    const body = h(`div.win-body${opts.noScroll ? '.no-scroll' : ''}`, opts.content || null);
    const el = h('div.window.opening', { 'data-app': app.id }, titlebar, body,
      ...['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((d) => h(`div.rz.${d}`, { 'data-dir': d })));
    if (opts.resizable === false) { el.classList.add('noresize'); zoomB.classList.add('disabled'); }
    if (opts.minimizable === false) minB.classList.add('disabled');
    setTimeout(() => el.classList.remove('opening'), 260);

    const win = {
      id, app, el, titlebar, body, titleEl, space: this.current, state: 'normal', prev: null,
      minWidth: opts.minWidth || 260, minHeight: opts.minHeight || 160, opts, data: opts.data || {},
      setTitle: (t) => { titleEl.textContent = t; win.title = t; this.emit('change'); },
      title: opts.title || app.name,
      close: () => this.close(win),
    };
    this.windows.set(id, win);
    this.spaces[this.current].append(el);
    this.setRect(win, { x, y, w, h: hh });
    if (small || opts.maximized) this.zoom(win, { force: true, animate: false });

    // Botões
    // ⌥ nos botões vale para todas as janelas do app; ⇧ no amarelo minimiza em câmera lenta (como no macOS).
    const todas = (e) => (e.altKey || os().classList.contains('alt-down') ? this.windowsOf(app.id) : [win]);
    closeB.addEventListener('click', (e) => { e.stopPropagation(); todas(e).forEach((w) => this.close(w)); });
    minB.addEventListener('click', (e) => { e.stopPropagation(); if (opts.minimizable !== false) todas(e).forEach((w) => this.minimize(w, { slow: e.shiftKey })); });
    zoomB.addEventListener('click', (e) => {
      e.stopPropagation();
      if (opts.resizable === false) return;
      if (e.altKey || os().classList.contains('alt-down')) this.zoom(win); else this.toggleFullscreen(win);
    });
    for (const b of [closeB, minB, zoomB]) b.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.zoomPopover(win, zoomB);

    // Foco
    el.addEventListener('pointerdown', () => this.focus(win), true);
    // Arrastar pela barra de título
    titlebar.addEventListener('pointerdown', (e) => this.startDrag(win, e));
    onDoubleTap(titlebar, (e) => {
      if (ehFixo(win, e.target)) return;
      const acao = store.get('tituloDuplo');
      if (acao === 'minimizar') { if (opts.minimizable !== false) this.minimize(win); } else if (acao !== 'nada') this.zoom(win);
    });
    onContext(titlebar, (e) => this.emit('titlemenu', win, e));
    // Redimensionar
    el.querySelectorAll('.rz').forEach((r) => r.addEventListener('pointerdown', (e) => this.startResize(win, e, r.dataset.dir)));

    this.focus(win);
    this.emit('open', win);
    this.emit('change');
    return win;
  }

  setRect(win, r) {
    win.x = Math.round(r.x); win.y = Math.round(r.y); win.w = Math.round(r.w); win.h = Math.round(r.h);
    Object.assign(win.el.style, { left: `${win.x}px`, top: `${win.y}px`, width: `${win.w}px`, height: `${win.h}px` });
    win.opts.onResize?.(win);
  }
  rect(win) { return { x: win.x, y: win.y, w: win.w, h: win.h }; }
  animateTo(win, r, done) {
    win.el.classList.add('anim');
    this.setRect(win, r);
    clearTimeout(win._animT);
    win._animT = setTimeout(() => { win.el.classList.remove('anim'); done?.(); win.opts.onResize?.(win); }, 340);
  }
  fitIntoArea(win) {
    if (win.state === 'fullscreen') return this.setRect(win, { x: 0, y: 0, w: innerWidth, h: innerHeight });
    if (win.tiled) return this.setRect(win, this.tileRect(win.tiled, win));
    if (win.state === 'zoomed') return this.setRect(win, this.area());
    const a = this.area();
    const w = Math.min(win.w, a.w), hh = Math.min(win.h, a.h);
    this.setRect(win, { x: clamp(win.x, a.x - w + 80, a.x + a.w - 80), y: clamp(win.y, a.y, a.y + a.h - 40), w, h: hh });
  }

  // ------------------------------------------------------------ foco
  isVisible(w) { return w.state !== 'minimized' && !w.hidden; }
  focus(win) {
    if (!win || win.state === 'minimized') return;
    this.showDesktop(false);
    if (win.hidden) this.showApp(win.app.id);
    if (win.space !== this.current) { this.current = win.space; this.layoutSpaces(true); this.emit('spaces'); }
    if (this.focused !== win) {
      this.focused?.el.classList.remove('active');
      this.focused = win;
      win.el.style.zIndex = ++this.z;
      win.el.classList.add('active');
      win.opts.onFocus?.(win);
      this.emit('focus', win);
    }
    this.updateFullscreenMode();
  }
  blurAll() {
    if (!this.focused) return;
    this.focused.el.classList.remove('active');
    this.focused = null;
    this.emit('focus', null);
    this.updateFullscreenMode();
  }
  topWindow(space = this.current, except) {
    return this.stack(space).find((w) => w !== except);
  }
  /** Janelas visíveis de uma Mesa, da frente para trás. */
  stack(space = this.current) {
    return [...this.windows.values()].filter((w) => w.space === space && this.isVisible(w)).sort((a, b) => (+b.el.style.zIndex || 0) - (+a.el.style.zIndex || 0));
  }
  /** Janelas que entram nos encaixes e organizações (as do sistema, como Informações, ficam de fora). */
  tileable(space = this.current) { return this.stack(space).filter((w) => w.opts.resizable !== false && !w.app.semDock); }
  focusNext(win) { const next = this.topWindow(win.space, win); this.focused = null; win.el.classList.remove('active'); next ? this.focus(next) : this.emit('focus', null); }
  /** Ocultar app (⌥H): as janelas somem sem ir para o Dock e voltam quando o app é ativado. */
  hideApp(id) {
    this.windowsOf(id).forEach((w) => { w.hidden = true; w.el.classList.add('app-hidden'); });
    if (this.focused?.app.id === id) this.focusNext(this.focused);
    this.emit('change');
  }
  showApp(id) {
    this.windowsOf(id).forEach((w) => { w.hidden = false; w.el.classList.remove('app-hidden'); });
    this.emit('change');
  }
  /** Mostrar a Mesa: as janelas saem pelas bordas e voltam quando uma delas (ou um app) é ativada. */
  showDesktop(on = !this.desktopShown) {
    if (!!this.desktopShown === on) return;
    if (!on) {
      for (const w of this.desktopShown) { w.el.style.transform = ''; setTimeout(() => { if (!this.desktopShown) w.el.style.transition = ''; }, 420); }
      this.desktopShown = null;
      os().classList.remove('desktop-shown');
      return;
    }
    const list = this.stack();
    if (!list.length) return;
    const a = this.area();
    for (const w of list) {
      const dx = w.x + w.w / 2 - innerWidth / 2, dy = w.y + w.h / 2 - (a.y + a.h / 2), lado = Math.abs(dx) / innerWidth >= Math.abs(dy) / innerHeight - 0.05;
      const x = lado ? (dx < 0 ? 9 - (w.x + w.w) : innerWidth - 9 - w.x) : 0, y = lado ? 0 : dy < 0 ? a.y + 9 - (w.y + w.h) : innerHeight - 9 - w.y;
      w.el.style.transition = 'transform .4s cubic-bezier(.2,.8,.2,1)';
      w.el.style.transform = `translate(${x}px, ${y}px)`;
    }
    this.blurAll();
    this.desktopShown = list;
    os().classList.add('desktop-shown');
  }
  windowsOf(appId) { return [...this.windows.values()].filter((w) => w.app.id === appId); }

  // ------------------------------------------------------------ fechar, minimizar, zoom, tela cheia
  close(win, { force = false } = {}) {
    if (!this.windows.has(win.id)) return;
    // Documento com alterações: a pergunta é a mesma em todos os apps (js/aparelho.js).
    if (!force && this.aoFecharAlterado && win.opts.documento?.alterado()) { this.aoFecharAlterado(win); return; }
    if (force) {
      // Forçar Encerrar: o app faz a limpeza dele, mas não pergunta nada.
      const perguntar = window.confirm;
      window.confirm = () => true;
      try { win.opts.onClose?.(win); } catch (e) { console.warn(e); } finally { window.confirm = perguntar; }
    } else if (win.opts.onClose?.(win) === false) return;
    this.windows.delete(win.id);
    win.el.classList.add('closing');
    setTimeout(() => win.el.remove(), 170);
    if (this.focused === win) this.focusNext(win);
    this.updateFullscreenMode();
    this.emit('close', win);
    this.emit('change');
  }
  minimize(win, { slow = false } = {}) {
    if (win.state === 'minimized') return;
    this.showDesktop(false);
    if (win.state === 'fullscreen') this.toggleFullscreen(win, { animate: false });
    this.emit('minimize', win); // o Dock guarda a miniatura antes de a janela sumir
    win.restoreState = win.state;
    win.state = 'minimized';
    const z = win.el.style.zIndex;
    if (this.focused === win) this.focusNext(win);
    this.emit('change');
    win.el.style.zIndex = this.z + 1; // desce na frente das outras janelas; a ordem de antes volta no fim
    this.flyToDock(win, { slow }).onfinish = () => { win.el.classList.remove('flying'); if (win.state === 'minimized') { win.el.style.zIndex = z; win.el.classList.add('minimized'); } };
  }
  restore(win, { slow = false } = {}) {
    if (win.state !== 'minimized') return this.focus(win);
    this.showDesktop(false);
    win.el.classList.remove('minimized');
    win.state = win.restoreState || 'normal';
    this.fitIntoArea(win);
    this.flyToDock(win, { back: true, slow }).onfinish = () => win.el.classList.remove('flying');
    this.focus(win);
    this.emit('change');
  }
  /** Anima a janela até o lugar dela no Dock (ou de volta), com o efeito escolhido em Ajustes › Mesa e Dock. */
  flyToDock(win, { back = false, slow = false } = {}) {
    win.flight?.cancel();
    win.el.classList.add('flying');
    const lado = store.get('dockPosition');
    const alvo = this.dockTarget?.(win) || { x: innerWidth / 2, y: innerHeight, w: 40 };
    const r = this.rect(win), k = alvo.w / Math.max(r.w, r.h);
    let quadros, tempo = 520;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { quadros = [{ opacity: 1 }, { opacity: 0 }]; tempo = 160; }
    else if (store.get('dockMinEfeito') === 'escala') {
      quadros = [{ transform: 'none', opacity: 1, easing: 'cubic-bezier(.45,0,.6,1)' }, { opacity: 1, offset: 0.8 }, { transform: `translate(${alvo.x - r.x - r.w / 2}px, ${alvo.y - r.y - r.h / 2}px) scale(${k})`, opacity: 0.2 }];
      tempo = 340;
    } else quadros = quadrosGenio(r, alvo, lado);
    win.flight = win.el.animate(quadros, { duration: tempo * (slow ? 7 : 1), direction: back ? 'reverse' : 'normal' });
    return win.flight;
  }
  /** Zoom (⌥ + verde, ou dois cliques no título): ocupa a área útil, ou volta ao tamanho anterior. */
  zoom(win, { force = false, animate = true } = {}) {
    if (win.opts.resizable === false) return;
    if (win.state === 'fullscreen') this.toggleFullscreen(win);
    if (win.state === 'zoomed' && !force) return this.untile(win, { animate });
    if (win.state !== 'zoomed' && !win.tiled) win.prev = this.rect(win);
    win.state = 'zoomed'; win.tiled = null;
    animate ? this.animateTo(win, this.area()) : this.setRect(win, this.area());
    this.emit('change');
  }
  /** Botão verde: tela cheia (esconde barra de menus e Dock). */
  toggleFullscreen(win, { animate = true } = {}) {
    if (win.opts.resizable === false) return;
    if (win.state === 'fullscreen') {
      win.state = win.fsPrevState || 'normal';
      win.el.classList.remove('fullscreen');
      this.updateFullscreenMode(win);
      const r = win.tiled ? this.tileRect(win.tiled, win) : win.state === 'zoomed' ? this.area() : (win.fsPrev || win.prev || this.area());
      animate ? this.animateTo(win, r) : this.setRect(win, r);
    } else {
      win.fsPrev = this.rect(win);
      win.fsPrevState = win.state;
      win.state = 'fullscreen';
      win.el.classList.add('fullscreen');
      this.focus(win);
      this.updateFullscreenMode();
      this.animateTo(win, { x: 0, y: 0, w: innerWidth, h: innerHeight });
    }
    this.emit('change');
  }
  updateFullscreenMode() {
    const f = this.focused;
    os().classList.toggle('fullscreen-mode', !!(f && f.state === 'fullscreen' && f.space === this.current));
  }
  /** Retângulo de um encaixe: metades (left, right, top, bottom), quartos (tl, tr, bl, br), fill e center. */
  tileRect(where, win) {
    const a = this.area();
    if (where === 'center') { const w = Math.min(win.w, a.w * .8), hh = Math.min(win.h, a.h * .8); return { x: a.x + (a.w - w) / 2, y: a.y + (a.h - hh) / 2, w, h: hh }; }
    const m = store.get('encaixeMargens') && !compact() ? 8 : 0;
    const W = (a.w - m * 3) / 2, H = (a.h - m * 3) / 2, x0 = a.x + m, y0 = a.y + m, x1 = x0 + W + m, y1 = y0 + H + m, WW = a.w - m * 2, HH = a.h - m * 2;
    return { left: [x0, y0, W, HH], right: [x1, y0, W, HH], top: [x0, y0, WW, H], bottom: [x0, y1, WW, H], tl: [x0, y0, W, H], tr: [x1, y0, W, H], bl: [x0, y1, W, H], br: [x1, y1, W, H], fill: [x0, y0, WW, HH] }[where]
      .reduce((r, v, i) => ({ ...r, ['xywh'[i]]: v }), {});
  }
  tile(win, where) {
    if (win.opts.resizable === false && where !== 'center') return;
    if (win.state === 'minimized') return;
    if (win.state === 'fullscreen') this.toggleFullscreen(win, { animate: false });
    if (win.state === 'normal' && !win.tiled) win.prev = this.rect(win);
    if (where === 'center' && win.tiled && win.prev) Object.assign(win, { w: win.prev.w, h: win.prev.h });
    const r = this.tileRect(where, win);
    win.state = where === 'fill' ? 'zoomed' : 'normal';
    win.tiled = where === 'center' ? null : where;
    this.animateTo(win, r);
    this.emit('change');
  }
  /** Volta ao tamanho de antes do zoom ou do encaixe. */
  untile(win, { animate = true } = {}) {
    const p = win.prev || { x: win.x + 40, y: win.y + 40, w: win.w * .7, h: win.h * .7 };
    win.state = 'normal'; win.tiled = null;
    animate ? this.animateTo(win, p) : this.setRect(win, p);
    this.emit('change');
  }
  /** Organiza a janela e as que estão logo atrás: 2 (lado a lado), '2h' (uma sobre a outra), 3 (metade e dois quartos) ou 4 (quartos). */
  arrange(modo, win = this.focused || this.topWindow()) {
    if (!win) return;
    const lista = [win, ...this.tileable(win.space).filter((w) => w !== win)];
    ({ 2: ['left', 'right'], '2h': ['top', 'bottom'], 3: ['left', 'tr', 'br'], 4: ['tl', 'tr', 'bl', 'br'] })[modo].forEach((onde, i) => { if (lista[i]) this.tile(lista[i], onde); });
    this.focus(win);
  }

  // Popover do botão verde (passar o mouse por um instante), como no macOS recente.
  zoomPopover(win, zoomB) {
    let t = 0, aberto = false;
    const armar = (ms) => { clearTimeout(t); t = setTimeout(() => { aberto = true; this.emit('zoompop', win, zoomB); }, ms); };
    zoomB.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') armar(650); });
    zoomB.addEventListener('pointerleave', () => clearTimeout(t));
    zoomB.addEventListener('pointerdown', () => { aberto = false; armar(480); });
    zoomB.addEventListener('pointerup', () => clearTimeout(t));
    // O toque longo abriu o menu: o clique que vem em seguida não troca para tela cheia.
    zoomB.addEventListener('click', (e) => { clearTimeout(t); if (aberto) { aberto = false; e.stopImmediatePropagation(); } }, true);
  }

  // ------------------------------------------------------------ arrastar e redimensionar
  track(e, move, up) {
    const pid = e.pointerId;
    try { e.target.setPointerCapture?.(pid); } catch {}
    const mv = (ev) => { if (ev.pointerId === pid) move(ev); };
    const end = (ev) => {
      if (ev.pointerId !== pid) return;
      removeEventListener('pointermove', mv, true);
      for (const t of ['pointerup', 'pointercancel', 'pointerdown']) removeEventListener(t, end, true);
      // Novo toque do mesmo ponteiro sem ter soltado (o celular caiu no meio do arraste): desfaz como cancelado.
      up(ev.type === 'pointerdown' ? { type: 'pointercancel', pointerId: pid, clientX: ev.clientX, clientY: ev.clientY } : ev);
    };
    addEventListener('pointermove', mv, true);
    for (const t of ['pointerup', 'pointercancel', 'pointerdown']) addEventListener(t, end, true);
  }
  startDrag(win, e) {
    if (e.button > 0 || ehFixo(win, e.target)) return;
    // No toque, uma barra de ferramentas que rola de lado rola; não arrasta a janela.
    const barra = e.target.closest('.win-toolbar');
    if (barra && e.pointerType === 'touch' && barra.scrollWidth > barra.clientWidth + 1) return;
    if (win.state === 'fullscreen') return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY;
    let ox = win.x, oy = win.y, moved = false, snap = null;
    const a = this.area();
    const edge = e.pointerType === 'touch' ? 14 : 3;
    this.track(e, (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.hypot(dx, dy) < 4) return;
      if (!moved) {
        moved = true;
        win.el.classList.add('dragging');
        // Saindo do zoom/lado: volta ao tamanho anterior, mantendo o ponteiro na mesma proporção da barra.
        if (win.state === 'zoomed' || win.tiled) {
          const p = win.prev || { w: win.w * .7, h: win.h * .7 };
          const fx = (sx - win.x) / win.w;
          win.state = 'normal'; win.tiled = null;
          this.setRect(win, { x: sx - p.w * fx, y: win.y, w: p.w, h: p.h });
          ox = win.x; oy = win.y;
        }
      }
      const ny = Math.max(a.y, oy + dy);
      this.setRect(win, { x: ox + dx, y: ny, w: win.w, h: win.h });
      snap = win.opts.resizable === false ? null : this.snapAt(ev, a, edge);
      this.showSnap(snap, win);
    }, (ev) => {
      win.el.classList.remove('dragging');
      this.showSnap(null);
      if (snap && ev.type !== 'pointercancel') { win.prev = { x: ox, y: oy, w: win.w, h: win.h }; win.tiled = 'solta'; this.tile(win, snap); }
      if (moved) this.emit('change');
    });
  }
  /** Encaixe sob o ponteiro: lados = metades, cantos = quartos, topo = preencher. Com ⌥, vale em qualquer ponto da tela. */
  snapAt(ev, a, edge) {
    const { clientX: x, clientY: y } = ev;
    const fx = x / innerWidth, fy = (y - a.y) / a.h;
    if (ev.altKey || os().classList.contains('alt-down')) {
      const col = fx < .33 ? 'l' : fx > .67 ? 'r' : '', lin = fy < .28 ? 't' : fy > .72 ? 'b' : '';
      return { l: 'left', r: 'right', t: 'top', b: 'bottom', '': 'fill' }[lin + col] || lin + col;
    }
    if (!store.get('encaixeArrastar')) return null;
    const esq = x <= edge, dir = x >= innerWidth - 1 - edge, topo = y <= a.y + edge, base = y >= innerHeight - 1 - edge;
    if (esq || dir) return fy < .2 ? (esq ? 'tl' : 'tr') : fy > .8 ? (esq ? 'bl' : 'br') : esq ? 'left' : 'right';
    if (topo) return fx < .06 ? 'tl' : fx > .94 ? 'tr' : 'fill';
    if (base && (fx < .06 || fx > .94)) return fx < .5 ? 'bl' : 'br';
    return null;
  }
  showSnap(where, win) {
    const el = this.snapEl;
    if (!where) { el.hidden = true; this.snapWhere = null; return; }
    if (where === this.snapWhere) return;
    const por = (r) => Object.assign(el.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    if (el.hidden) {
      // A prévia nasce do tamanho da janela e fica logo atrás dela.
      win.el.before(el);
      Object.assign(el.style, { zIndex: win.el.style.zIndex, transition: 'none' });
      por(win); el.hidden = false; void el.offsetWidth; el.style.transition = '';
    }
    this.snapWhere = where;
    por(this.tileRect(where, win));
  }
  startResize(win, e, dir) {
    if (e.button > 0) return;
    e.preventDefault(); e.stopPropagation();
    const sx = e.clientX, sy = e.clientY, s = this.rect(win);
    const a = this.area();
    win.el.classList.add('resizing', 'dragging');
    this.track(e, (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      let { x, y, w, h: hh } = s;
      if (dir.includes('e')) w = Math.max(win.minWidth, s.w + dx);
      if (dir.includes('s')) hh = Math.max(win.minHeight, s.h + dy);
      if (dir.includes('w')) { w = Math.max(win.minWidth, s.w - dx); x = s.x + s.w - w; }
      if (dir.includes('n')) { hh = Math.max(win.minHeight, s.h - dy); y = Math.max(a.y, s.y + s.h - hh); hh = s.y + s.h - y; }
      win.state = 'normal'; win.tiled = null;
      this.setRect(win, { x, y, w, h: hh });
    }, () => { win.el.classList.remove('resizing', 'dragging'); win.opts.onResize?.(win); this.emit('change'); });
  }

  // ------------------------------------------------------------ atalhos
  cycleWindows(dir = 1) {
    const list = this.stack().reverse();
    if (list.length < 2) return;
    const i = list.indexOf(this.focused);
    this.focus(list[(i + (dir > 0 ? list.length - 1 : 1) + list.length) % list.length]);
  }
}

export const wm = new WM();
