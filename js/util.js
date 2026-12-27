// Utilitários do Cais: criação de elementos, eventos, gestos de toque e formatos.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

/** h('div.classe#id', {atributos, onclick}, ...filhos) */
export function h(tag, attrs = {}, ...kids) {
  const m = /^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i.exec(tag) || [];
  const el = document.createElement(m[1] || 'div');
  (m[2] || '').replace(/([.#])([\w-]+)/g, (_, t, v) => (t === '.' ? el.classList.add(v) : (el.id = v)));
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { kids.unshift(attrs); attrs = {}; }
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v)) p.startsWith('--') ? el.style.setProperty(p, x) : (el.style[p] = x);
    else if (k === 'html') el.innerHTML = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  return el;
}

/** Converte uma string SVG em elemento. */
export function svgEl(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}

export class Emitter {
  constructor() { this.l = {}; }
  on(e, f) { (this.l[e] ||= new Set()).add(f); return () => this.l[e].delete(f); }
  emit(e, ...a) { this.l[e]?.forEach((f) => { try { f(...a); } catch (err) { console.error(err); } }); }
}

export const isTouch = matchMedia('(pointer: coarse)').matches;
export const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const isStandalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
export const compact = () => innerWidth < 700;

/** Toque duplo que funciona também no iOS (onde dblclick não é confiável). */
export function onDoubleTap(el, fn, { delay = 320 } = {}) {
  let last = 0, lx = 0, ly = 0;
  el.addEventListener('pointerup', (e) => {
    if (e.button > 0) return;
    const now = performance.now();
    if (now - last < delay && Math.hypot(e.clientX - lx, e.clientY - ly) < 18) { last = 0; fn(e); }
    else { last = now; lx = e.clientX; ly = e.clientY; }
  });
}

/** Toque longo (500 ms) vira menu de contexto no toque; com mouse, o botão direito. */
export function onContext(el, fn) {
  el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); fn(e); });
  let timer = 0, sx = 0, sy = 0;
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    sx = e.clientX; sy = e.clientY;
    clearTimeout(timer);
    timer = setTimeout(() => { timer = 0; navigator.vibrate?.(10); fn({ clientX: sx, clientY: sy, target: e.target, preventDefault() {}, stopPropagation() {} }); }, 520);
  });
  const cancel = (e) => { if (timer && (e.type !== 'pointermove' || Math.hypot(e.clientX - sx, e.clientY - sy) > 10)) { clearTimeout(timer); timer = 0; } };
  el.addEventListener('pointermove', cancel);
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointercancel', cancel);
}

export function fmtBytes(n) {
  if (n == null) return '—';
  if (n < 1000) return `${n} bytes`;
  const u = ['KB', 'MB', 'GB'];
  let i = -1;
  do { n /= 1000; i++; } while (n >= 1000 && i < u.length - 1);
  return `${n.toFixed(n < 10 ? 1 : 0).replace('.', ',')} ${u[i]}`;
}

export function fmtDate(t) {
  const d = new Date(t), now = new Date();
  const same = d.toDateString() === now.toDateString();
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return same ? `Hoje, ${time}` : `${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })}, ${time}`;
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const uid = () => Math.random().toString(36).slice(2, 10);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function download(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export function pickFiles({ multiple = true, accept = '' } = {}) {
  return new Promise((ok) => {
    const i = h('input', { type: 'file', multiple, accept, style: { display: 'none' } });
    i.onchange = () => { ok([...i.files]); i.remove(); };
    document.body.append(i); i.click();
  });
}
