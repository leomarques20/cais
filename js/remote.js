// Lado da tela: recebe o controle do celular (ou de outro navegador) e o transforma em ponteiro e teclas no Cais.
import { h, clamp } from './util.js';
import { wm } from './wm.js';
import { store } from './store.js';
import { DIRS } from './vfs.js';
import { sys, launch } from './core.js';
import { Relay, ICE, serverAvailable } from './net.js';

const CURSOR = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M5.5 3.2v16.6l4.3-4.2 2.8 6.3 2.9-1.3-2.8-6.2h6z" fill="#000" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';

const state = { code: null, paired: false, peers: new Map(), server: null, sharing: null, recording: null };
let relay = null, cursor = null, pos = { x: innerWidth / 2, y: innerHeight / 2 }, buttons = 0, hoverChain = [], lastClick = { t: 0, x: 0, y: 0 }, downTarget = null, hideT = 0;

export function remoteState() { return { code: state.code, paired: state.paired, server: state.server, sharing: !!state.sharing, viewers: [...state.peers.values()].filter((p) => p.role === 'viewer').length, recording: !!state.recording }; }

export function startDisplay() {
  if (!serverAvailable() || relay) return;
  const saved = JSON.parse(sessionStorage.getItem('cais.room') || localStorage.getItem('cais.room') || 'null');
  relay = new Relay(() => ({ role: 'display', code: state.code || saved?.code, secret: saved?.secret, name: deviceName() }));
  relay.on('welcome', (m) => {
    state.server = true; state.code = m.code;
    localStorage.setItem('cais.room', JSON.stringify({ code: m.code, secret: m.secret }));
    changed();
  });
  relay.on('close', () => { state.paired = false; changed(); });
  relay.on('error', (m) => {
    if (m.reason === 'code-taken') { localStorage.removeItem('cais.room'); state.code = null; relay.ws?.close(); }
    // Outra aba ou janela do Cais assumiu o controle desta tela: esta para de disputar.
    if (m.reason === 'replaced') { relay.close(); relay = null; state.code = null; state.paired = false; state.server = 'outra-aba'; changed(); }
  });
  relay.on('peer-join', (m) => {
    state.peers.set(m.id, { role: m.role, name: m.name });
    if (m.role === 'controller') { state.paired = true; sys.notify('Controle conectado', `${m.name || 'Um celular'} está controlando este Cais.`, 'compartilhar'); hintClose(); }
    sendState(m.id);
    changed();
  });
  relay.on('peer-leave', (m) => {
    const p = state.peers.get(m.id);
    state.peers.delete(m.id);
    state.sharing?.pcs.get(m.id)?.close(); state.sharing?.pcs.delete(m.id);
    state.paired = [...state.peers.values()].some((x) => x.role === 'controller');
    if (p?.role === 'controller' && !state.paired) sys.notify('Controle desconectado', 'O celular saiu do controle.', 'compartilhar');
    changed();
  });
  relay.on('msg', (m) => { if (m.from) handle(m); });
  relay.ws && relay.on('open', () => { state.server = true; changed(); });
  setTimeout(() => { if (!relay?.open) { state.server = false; changed(); } }, 6000);
  wm.on('focus', () => sendState('*'));
}
export function stopDisplay() { relay?.close(); relay = null; state.code = null; state.paired = false; changed(); }
export function newCode() { localStorage.removeItem('cais.room'); stopDisplay(); state.code = null; setTimeout(startDisplay, 100); }

function changed() { sys.renderMenubar?.(); sys.remoteChanged?.(remoteState()); }
function deviceName() {
  const ua = navigator.userAgent;
  return /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Computador Windows' : /CrOS|Linux/.test(ua) ? 'Computador' : 'Navegador';
}
function sendState(to) {
  if (!relay) return;
  const a = document.activeElement;
  relay.send({ to, t: 'state', name: deviceName(), app: wm.focused?.app.name || 'Arquivos', typing: !!(a && (a.matches?.('input, textarea, [contenteditable]') || a.closest?.('[data-remote-input]'))), sharing: !!state.sharing });
}
addEventListener('focusin', () => sendState('*'));

// ================================================================= ponteiro virtual
function ensureCursor() {
  if (cursor) return cursor;
  cursor = h('div.r-cursor', { html: CURSOR });
  document.getElementById('overlays').append(cursor);
  return cursor;
}
function placeCursor() {
  ensureCursor();
  cursor.style.transform = `translate(${pos.x - 5}px, ${pos.y - 3}px)`;
  cursor.hidden = false;
  clearTimeout(hideT);
  hideT = setTimeout(() => (cursor.hidden = true), 8000);
}
const targetAt = () => {
  if (cursor) cursor.style.display = 'none';
  const el = document.elementFromPoint(pos.x, pos.y) || document.body;
  if (cursor) cursor.style.display = '';
  return el;
};
function fire(el, type, extra = {}) {
  const init = { bubbles: true, cancelable: true, composed: true, clientX: pos.x, clientY: pos.y, screenX: pos.x, screenY: pos.y, view: window, buttons, ...extra };
  let ev;
  if (type.startsWith('pointer')) ev = new PointerEvent(type, { pointerId: 77, pointerType: 'mouse', isPrimary: true, width: 1, height: 1, pressure: buttons ? 0.5 : 0, ...init });
  else if (type === 'wheel') ev = new WheelEvent(type, init);
  else ev = new MouseEvent(type, init);
  el.dispatchEvent(ev);
  return ev;
}
function updateHover() {
  const el = targetAt();
  const chain = [];
  for (let n = el; n && n !== document.documentElement; n = n.parentElement) chain.push(n);
  const old = hoverChain;
  for (const n of old) if (!chain.includes(n)) { n.classList.remove('rhover'); n.dispatchEvent(new PointerEvent('pointerleave', { bubbles: false, clientX: pos.x, clientY: pos.y, pointerId: 77, pointerType: 'mouse' })); }
  for (const n of chain) if (!old.includes(n)) { n.classList.add('rhover'); n.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false, clientX: pos.x, clientY: pos.y, pointerId: 77, pointerType: 'mouse' })); }
  if (old[0] !== chain[0]) { fire(el, 'pointerover'); fire(el, 'mouseover'); }
  hoverChain = chain;
  return el;
}
const editable = (el) => el && (el.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=button]), textarea, select') || el.isContentEditable);

function pointerDown(b = 0) {
  const el = updateHover();
  buttons |= b === 2 ? 2 : 1;
  downTarget = el;
  fire(el, 'pointerdown', { button: b });
  fire(el, 'mousedown', { button: b });
  const focusable = el.closest?.('input, textarea, select, button, [tabindex], [contenteditable], a[href]');
  if (focusable && editable(focusable)) focusable.focus({ preventScroll: true });
  else if (document.activeElement && editable(document.activeElement) && !el.closest('.menu')) document.activeElement.blur();
  el.closest?.('[data-remote-input]')?.__caisFocus?.();
}
function pointerUp(b = 0) {
  const el = updateHover();
  buttons &= b === 2 ? ~2 : ~1;
  fire(el, 'pointerup', { button: b });
  fire(el, 'mouseup', { button: b });
  if (b === 2) { fire(el, 'contextmenu', { button: 2 }); return; }
  if (downTarget && (downTarget === el || downTarget.contains(el) || el.contains(downTarget))) {
    const now = performance.now();
    const dbl = now - lastClick.t < 450 && Math.hypot(pos.x - lastClick.x, pos.y - lastClick.y) < 10;
    if (el.tagName === 'SELECT') openSelect(el);
    fire(el, 'click', { button: 0, detail: dbl ? 2 : 1 });
    if (dbl) fire(el, 'dblclick', { button: 0, detail: 2 });
    lastClick = dbl ? { t: 0, x: 0, y: 0 } : { t: now, x: pos.x, y: pos.y };
  }
  downTarget = null;
}
function openSelect(sel) {
  const opts = [...sel.options];
  const r = sel.getBoundingClientRect();
  sys.showMenu(opts.map((o) => ({ label: o.text, checked: o.selected, action: () => { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); } })), r.left, r.bottom + 2);
}
function scroll(dx, dy) {
  const el = targetAt();
  fire(el, 'wheel', { deltaX: -dx, deltaY: -dy, deltaMode: 0 });
  for (let n = el; n; n = n.parentElement) {
    const cs = getComputedStyle(n);
    const canY = /(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight;
    const canX = /(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth;
    if (canY || canX) { n.scrollBy({ left: -dx, top: -dy }); return; }
  }
}

// ================================================================= teclado
function typeText(text) {
  const a = document.activeElement;
  const hook = a?.closest?.('[data-remote-input]') || document.querySelector('.window.active [data-remote-input]');
  if (hook?.__caisInput) return hook.__caisInput({ type: 'text', text });
  if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA')) {
    const s = a.selectionStart ?? a.value.length, e = a.selectionEnd ?? s;
    a.setRangeText(text, s, e, 'end');
    a.dispatchEvent(new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }));
    return;
  }
  if (a?.isContentEditable) { document.execCommand('insertText', false, text); return; }
  // Sem campo: vira tecla (atalhos dos apps, como a Calculadora)
  for (const ch of text) keyEvent({ key: ch, code: '', mods: 0 }, true);
}
function keyEvent(m, synthOnly = false) {
  const mods = m.mods || 0;
  const init = { key: m.key, code: m.code || '', bubbles: true, cancelable: true, composed: true,
    shiftKey: !!(mods & 1), ctrlKey: !!(mods & 2), altKey: !!(mods & 4), metaKey: !!(mods & 8) };
  const a = document.activeElement && document.activeElement !== document.body ? document.activeElement : (document.querySelector('.window.active') || document.body);
  const hook = a.closest?.('[data-remote-input]') || document.querySelector('.window.active [data-remote-input]');
  if (m.key === 'Alt') { document.getElementById('os').classList.add('alt-down'); }
  const down = a.dispatchEvent(new KeyboardEvent('keydown', init));
  if (hook?.__caisInput && down && !synthOnly) { hook.__caisInput({ type: 'key', ...m }); a.dispatchEvent(new KeyboardEvent('keyup', init)); return; }
  if (down && !synthOnly && !(mods & (2 | 4 | 8))) defaultKey(a, m.key, !!(mods & 1));
  a.dispatchEvent(new KeyboardEvent('keyup', init));
  if (m.key === 'Alt' || m.release) { document.getElementById('os').classList.remove('alt-down'); dispatchEvent(new KeyboardEvent('keyup', { key: 'Alt', code: 'AltLeft' })); }
}
function defaultKey(a, key, shift) {
  const field = a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
  if (a?.isContentEditable) {
    if (key === 'Backspace') document.execCommand('delete');
    else if (key === 'Delete') document.execCommand('forwardDelete');
    else if (key === 'Enter') document.execCommand('insertParagraph');
    return;
  }
  if (!field) {
    if (key === 'Tab') moveFocus(shift ? -1 : 1);
    if (key === 'Enter' || key === ' ') a?.click?.();
    return;
  }
  let s = a.selectionStart ?? 0, e = a.selectionEnd ?? s;
  const v = a.value;
  const set = (val, caret) => { a.value = val; a.setSelectionRange(caret, caret); a.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' })); };
  if (key === 'Backspace') { if (s !== e) set(v.slice(0, s) + v.slice(e), s); else if (s > 0) set(v.slice(0, s - 1) + v.slice(e), s - 1); }
  else if (key === 'Delete') { if (s !== e) set(v.slice(0, s) + v.slice(e), s); else set(v.slice(0, s) + v.slice(s + 1), s); }
  else if (key === 'Enter' && a.tagName === 'TEXTAREA') set(v.slice(0, s) + '\n' + v.slice(e), s + 1);
  else if (key === 'Enter') a.form?.requestSubmit?.();
  else if (key === 'ArrowLeft') { const c = Math.max(0, (s === e ? s - 1 : s)); shift ? a.setSelectionRange(Math.min(c, e), e, 'backward') : a.setSelectionRange(c, c); }
  else if (key === 'ArrowRight') { const c = Math.min(v.length, s === e ? e + 1 : e); shift ? a.setSelectionRange(s, c) : a.setSelectionRange(c, c); }
  else if (key === 'Home' || key === 'ArrowUp' && a.tagName === 'INPUT') a.setSelectionRange(0, 0);
  else if (key === 'End' || key === 'ArrowDown' && a.tagName === 'INPUT') a.setSelectionRange(v.length, v.length);
  else if (key === 'Tab') moveFocus(shift ? -1 : 1);
  else if (key === 'Escape') a.blur();
}
function moveFocus(dir) {
  const scope = document.querySelector('.window.active') || document.body;
  const list = [...scope.querySelectorAll('input, textarea, select, button, [tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent);
  const i = list.indexOf(document.activeElement);
  list[(i + dir + list.length) % list.length]?.focus();
}

// ================================================================= mensagens do controle
function handle(m) {
  const speed = store.get('mouseSpeed') || 1.6;
  switch (m.t) {
    case 'move': {
      // Aceleração: movimentos rápidos andam mais
      const v = Math.hypot(m.dx, m.dy);
      const k = speed * (1 + Math.min(2.5, v / 18));
      pos.x = clamp(pos.x + m.dx * k, 0, innerWidth - 1); pos.y = clamp(pos.y + m.dy * k, 0, innerHeight - 1);
      placeCursor();
      const el = updateHover();
      fire(el, 'pointermove'); fire(el, 'mousemove');
      break;
    }
    case 'abs': pos.x = clamp(m.x * innerWidth, 0, innerWidth - 1); pos.y = clamp(m.y * innerHeight, 0, innerHeight - 1); placeCursor(); { const el = updateHover(); fire(el, 'pointermove'); fire(el, 'mousemove'); } break;
    case 'down': placeCursor(); pointerDown(m.b || 0); break;
    case 'up': placeCursor(); pointerUp(m.b || 0); break;
    case 'click': placeCursor(); pointerDown(m.b || 0); pointerUp(m.b || 0); break;
    case 'scroll': { const s = (store.get('scrollSpeed') || 1) * (store.get('invertScroll') ? -1 : 1); scroll(m.dx * s * 2.2, m.dy * s * 2.2); break; }
    case 'text': typeText(m.text); break;
    case 'key': keyEvent(m); break;
    case 'action': action(m.name); break;
    case 'want-stream': offerStream(m.from); break;
    case 'signal': onSignal(m.from, m.data); break;
  }
}
function action(name) {
  const w = wm.focused;
  switch (name) {
    case 'overview': sys.missionControl(); break;
    case 'launchpad': sys.launchpad(); break;
    case 'spotlight': sys.spotlight(); break;
    case 'space-left': wm.switchSpace(wm.current - 1); break;
    case 'space-right': wm.switchSpace(wm.current + 1); break;
    case 'desktop': wm.showDesktop(); break;
    case 'close': if (w) wm.close(w); break;
    case 'back': w?.el.querySelector('[title="Voltar"]')?.click(); break;
    case 'forward': w?.el.querySelector('[title="Avançar"]')?.click(); break;
    case 'switch': keyEvent({ key: 'Tab', code: 'Tab', mods: 4 }); setTimeout(() => keyEvent({ key: 'Alt', code: 'AltLeft', mods: 0, release: true }), 700); break;
    case 'escape': keyEvent({ key: 'Escape', code: 'Escape', mods: 0 }); break;
  }
}

// ================================================================= transmitir a tela (WebRTC) e gravar
export async function startSharing() {
  if (!navigator.mediaDevices?.getDisplayMedia) { sys.notify('Compartilhar tela', 'Este navegador não permite transmitir a tela (o Safari do iPhone não permite). Use um computador.', 'compartilhar'); return false; }
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30, displaySurface: 'browser' }, audio: true, preferCurrentTab: true, selfBrowserSurface: 'include' });
    state.sharing = { stream, pcs: new Map() };
    stream.getVideoTracks()[0].addEventListener('ended', stopSharing);
    for (const [id, p] of state.peers) if (p.role === 'viewer') offerStream(id);
    changed(); sendState('*');
    return true;
  } catch { return false; }
}
export function stopSharing() {
  if (!state.sharing) return;
  state.sharing.stream.getTracks().forEach((t) => t.stop());
  state.sharing.pcs.forEach((pc) => pc.close());
  state.sharing = null;
  relay?.send({ to: '*', t: 'stream-ended' });
  changed(); sendState('*');
}
async function offerStream(peer) {
  if (!state.sharing) { relay?.send({ to: peer, t: 'no-stream' }); return; }
  const pc = new RTCPeerConnection(ICE);
  state.sharing.pcs.get(peer)?.close();
  state.sharing.pcs.set(peer, pc);
  state.sharing.stream.getTracks().forEach((t) => pc.addTrack(t, state.sharing.stream));
  pc.onicecandidate = (e) => e.candidate && relay.send({ to: peer, t: 'signal', data: { candidate: e.candidate } });
  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);
  relay.send({ to: peer, t: 'signal', data: { sdp: pc.localDescription } });
}
async function onSignal(peer, data) {
  const pc = state.sharing?.pcs.get(peer);
  if (!pc) return;
  if (data.sdp) await pc.setRemoteDescription(data.sdp);
  if (data.candidate) await pc.addIceCandidate(data.candidate).catch(() => {});
}

export async function screenRecord() {
  if (state.recording) { state.recording.rec.stop(); return; }
  if (!navigator.mediaDevices?.getDisplayMedia) { sys.notify('Gravação', 'Este navegador não permite gravar a tela (o Safari do iPhone não permite). Use um computador.', 'gravador'); return; }
  try {
    const want = store.get('recAudio') || 'sistema';
    const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: want === 'sistema' || want === 'ambos', preferCurrentTab: true, selfBrowserSurface: 'include' });
    if (want === 'mic' || want === 'ambos') { try { (await navigator.mediaDevices.getUserMedia({ audio: true })).getAudioTracks().forEach((t) => stream.addTrack(t)); } catch {} }
    const type = ['video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const rec = new MediaRecorder(stream, type ? { mimeType: type } : {});
    const chunks = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      state.recording = null; changed();
      const blob = new Blob(chunks, { type: rec.mimeType });
      await sys.salvarCaptura(blob, `Gravação da tela ${new Date().toLocaleString('pt-BR').replace(/[/:]/g, '-').replace(',', '')}.${rec.mimeType.includes('mp4') ? 'mp4' : 'webm'}`, DIRS.videos);
    };
    stream.getVideoTracks()[0].addEventListener('ended', () => rec.state !== 'inactive' && rec.stop());
    rec.start(1000);
    state.recording = { rec };
    changed();
    sys.notify('Gravando a tela', 'Use a Central de Controle ou Ajustes › Gravação para parar.', 'gravador');
  } catch {}
}

// ================================================================= dica de pareamento em telas grandes
let hint = null;
export function showPairHint() {
  if (hint || state.paired || innerWidth < 900 || sessionStorage.getItem('cais.hint') === 'no' || !serverAvailable()) return;
  const code = h('b.ph-code', '········');
  hint = h('div.pair-hint',
    h('div.ph-ic', { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>' }),
    h('div', h('div.ph-title', 'Use o celular como trackpad e teclado'),
      h('div.ph-text', 'No celular, abra ', h('b', location.host), ', toque em ', h('i', 'Controlar outra tela'), ' e digite:'), code),
    h('button.btn', { onclick: () => { sessionStorage.setItem('cais.hint', 'no'); hintClose(); } }, 'Usar só aqui'));
  document.getElementById('overlays').append(hint);
  const upd = (st) => { if (hint) code.textContent = st.code ? st.code.replace(/(\d{4})(\d{4})/, '$1 $2') : st.server === false ? 'sem servidor' : st.server === 'outra-aba' ? 'em uso em outra aba' : '········'; };
  sys.remoteChanged = ((prev) => (st) => { prev?.(st); upd(st); })(sys.remoteChanged);
  upd(remoteState());
}
function hintClose() { hint?.remove(); hint = null; }

Object.assign(sys, { remoteState, screenRecord, startSharing, stopSharing, newCode, stopDisplay, startDisplay });
