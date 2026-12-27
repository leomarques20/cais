// Painel do celular e controle de outra tela (trackpad, teclado, Ações Rápidas).
import { h, isIOS, isStandalone } from './util.js';
import { ICONE as AIRPLAY_ICONE, PASSOS as AIRPLAY_PASSOS } from './airplay.js';
import { store } from './store.js';
import { Relay, serverAvailable, semServidor, SEM_SERVIDOR_TEXTO } from './net.js';
import { glyph } from './icons.js';

const root = () => document.getElementById('app-root');
let relay = null, screenName = '', wakeLock = null;
const fmt = (c) => (c ? c.replace(/(\d{4})(\d{4})/, '$1 $2') : '');
const last = () => JSON.parse(localStorage.getItem('cais.ultimaTela') || 'null');

// ================================================================= painel (tela inicial do celular)
export function showPanel() {
  disconnect();
  document.body.className = 'mode-panel';
  const lt = last();
  const mouseMode = store.get('ctlMouse') || 'trackpad';
  const card = (cls, ...kids) => h(`div.pn-card${cls}`, ...kids);
  const tab = (id) => h(`button.pn-tab${id === 'inicio' ? '.on' : ''}`, { 'data-tab': id });
  const page = h('div.pn-page');
  const home = () => [
    card('.pn-hero',
      h('div.pn-hero-head', h('span.pn-ic', { html: glyph('screen') }), h('div', h('b', 'Tela externa'), h('small', { class: 'pn-status' }, '● Não conectado')), h('button.pn-help', { onclick: () => helpSheet() }, '?')),
      h('div.pn-radar', h('div.pn-radar-c', { html: glyph('screen') })),
      h('b.pn-wait', 'Escolha onde usar o Cais'),
      h('div.pn-actions',
        h('button.pn-btn.primary', { onclick: () => { location.href = '?modo=desktop'; } }, h('span', { html: glyph('desktop') }), 'Entrar no Cais neste aparelho'),
        semServidor ? null : h('button.pn-btn', { onclick: () => codeSheet() }, h('span', { html: glyph('phone') }), 'Controlar outra tela'),
        h('button.pn-btn', { onclick: () => airplaySheet() }, h('span', { html: AIRPLAY_ICONE }), 'Apple TV (AirPlay)'),
        lt && !semServidor ? h('button.pn-btn.ghost', { onclick: () => connect(lt.code) }, `Reconectar a ${lt.name || 'última tela'} (${fmt(lt.code)})`) : null)),
    h('div.pn-grid',
      card('', h('div.pn-card-top', h('span.pn-ic.sm', { html: glyph('keyboard') })), h('b', 'Teclado'), h('small.ok', '● Na tela ou Bluetooth')),
      card('', h('div.pn-card-top', h('span.pn-ic.sm', { html: glyph('mouse') })), h('b', 'Mouse'), h('small.ok', mouseMode === 'fisico' ? '● Mouse físico' : '● Trackpad na tela'))),
    !isStandalone && isIOS ? card('.pn-install', h('b', 'Instale o Cais no iPhone'), h('small', 'No Safari, toque em Compartilhar › Adicionar à Tela de Início. Assim ele abre em tela cheia, como um app.')) : null,
    h('p.pn-foot', semServidor ? 'Para ver na TV pelo AirPlay: entre no Cais e espelhe a tela do iPhone pela Central de Controle.' : 'Para ver na TV pelo AirPlay: entre no Cais e espelhe a tela do iPhone pela Central de Controle. Para usar o celular como trackpad, abra o Cais no navegador da TV ou do computador e toque em “Controlar outra tela”.'),
  ];
  const settings = () => {
    const sw = (key) => { const b = h(`button.switch${store.get(key) ? '.on' : ''}`); b.onclick = () => { store.set(key, !store.get(key)); b.classList.toggle('on'); }; return b; };
    const rng = (key, min, max, step) => { const r = h('input.st-range', { type: 'range', min, max, step, value: store.get(key) }); r.oninput = () => store.set(key, Number(r.value)); return r; };
    const seg = h('div.segmented', ...[['trackpad', 'Trackpad na tela'], ['fisico', 'Mouse físico']].map(([v, l]) => { const b = h(`button${(store.get('ctlMouse') || 'trackpad') === v ? '.on' : ''}`, l); b.onclick = () => { store.set('ctlMouse', v); seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }; return b; }));
    return [h('h2.pn-h', 'Ajustes do controle'),
      card('.pn-list', h('div.pn-row', 'Mouse', seg), h('div.pn-row', 'Velocidade do cursor', rng('mouseSpeed', 0.6, 3.5, 0.1)), h('div.pn-row', 'Velocidade da rolagem', rng('scrollSpeed', 0.3, 3, 0.1)),
        h('div.pn-row', 'Inverter rolagem', sw('invertScroll')), h('div.pn-row', 'Tocar para clicar', sw('tapToClick')), h('div.pn-row', 'Mostrar o que você digita', sw('showTypedText'))),
      h('p.pn-foot', 'Mouse físico no iPhone: ligue o mouse Bluetooth e ative Ajustes › Acessibilidade › Toque › AssistiveTouch › Dispositivos. No modo “Mouse físico”, mover o ponteiro pela tela move o cursor da outra tela.')];
  };
  const help = () => [h('h2.pn-h', 'Suporte'), card('.pn-list',
    h('div.pn-help-item', h('b', 'Trackpad'), h('small', 'Um dedo move o cursor, um toque clica, dois toques e arrastar arrasta. Dois dedos rolam; toque com dois dedos é clique direito. Três dedos para cima mostram todas as janelas; para os lados trocam de Mesa.')),
    h('div.pn-help-item', h('b', 'Teclado'), h('small', 'Toque no teclado da barra para digitar. Teclado Bluetooth também funciona.')),
    h('div.pn-help-item', h('b', 'Não conecta?'), h('small', 'Confira se a outra tela está com o Cais aberto no mesmo endereço e se o código tem 8 dígitos. O celular e a tela não precisam estar na mesma rede.')))];
  const tabs = h('nav.pn-tabs', ...[['inicio', 'Início', 'home'], ['ajustes', 'Ajustes', 'control'], ['suporte', 'Suporte', 'info']].map(([id, l, ic]) => {
    const b = tab(id); b.innerHTML = glyph(ic); b.append(h('span', l));
    b.onclick = () => { tabs.querySelectorAll('.pn-tab').forEach((x) => x.classList.toggle('on', x === b)); page.replaceChildren(...(id === 'inicio' ? home() : id === 'ajustes' ? settings() : help()).filter(Boolean)); };
    return b;
  }));
  page.replaceChildren(...home().filter(Boolean));
  root().replaceChildren(h('div.pn', h('header.pn-top', h('img', { src: 'icons/icon.svg', alt: '' }), h('b', 'Cais')), page, tabs));
}

function sheet(...kids) {
  const bg = h('div.pn-sheet-bg');
  const s = h('div.pn-sheet', h('div.pn-grab'), ...kids);
  bg.append(s);
  bg.addEventListener('click', (e) => { if (e.target === bg) bg.remove(); });
  document.body.append(bg);
  return { el: s, close: () => bg.remove() };
}
function airplaySheet() {
  const s = sheet(h('div.pn-sheet-head', h('b', 'Ver na Apple TV'), h('button.btn', { onclick: () => s.close() }, 'Fechar')),
    h('div.pn-airplay', { html: AIRPLAY_PASSOS }),
    h('button.pn-btn.primary', { onclick: () => { location.href = '?modo=desktop'; } }, h('span', { html: glyph('desktop') }), 'Já espelhei: entrar no Cais'));
}
function helpSheet() {
  const s = sheet(h('div.pn-sheet-head', h('b', 'Como conectar'), h('button.btn', { onclick: () => s.close() }, 'Concluído')),
    h('div.pn-way.green', h('b', 'Neste aparelho'), h('small', 'Entre no Cais. Para a TV, espelhe o iPhone pelo AirPlay ou use um cabo HDMI.')),
    h('div.pn-way', h('b', 'Apple TV (AirPlay)'), h('small', 'Central de Controle do iPhone › Espelhamento de Tela › Apple TV. Depois, entre no Cais e gire o iPhone de lado.')),
    h('div.pn-way.purple', h('b', 'Qualquer navegador'), h('small', `Abra ${location.host} no navegador da TV, monitor ou computador. Ele mostra um código; aqui, toque em “Controlar outra tela”.`)));
}
function codeSheet(err = '') {
  if (!serverAvailable()) { sheet(h('b', 'Sem servidor'), h('p', semServidor ? SEM_SERVIDOR_TEXTO : 'Abra o Cais pelo endereço publicado (https://…).')); return; }
  const input = h('input.pn-code', { inputmode: 'numeric', autocomplete: 'one-time-code', placeholder: '0000 0000', maxlength: 9 });
  const msg = h('div.pn-msg', err);
  const s = sheet(h('div.pn-sheet-head', h('b', 'Controlar outra tela'), h('button.btn', { onclick: () => s.close() }, 'Cancelar')),
    h('p', 'Na TV, monitor ou computador, abra ', h('b', location.host), ' e digite o código que aparece lá:'), input, msg);
  input.oninput = () => {
    const d = input.value.replace(/\D/g, '').slice(0, 8);
    input.value = d.length > 4 ? `${d.slice(0, 4)} ${d.slice(4)}` : d;
    if (d.length === 8) { s.close(); connect(d); }
  };
  setTimeout(() => input.focus(), 50);
}

// ================================================================= conexão
function connect(code) {
  disconnect();
  relay = new Relay(() => ({ role: 'controller', code, name: /iPhone/.test(navigator.userAgent) ? 'iPhone' : /Android/.test(navigator.userAgent) ? 'Android' : 'Celular' }));
  let ok = false;
  relay.on('welcome', (m) => { ok = true; screenName = m.displayName || 'Tela'; localStorage.setItem('cais.ultimaTela', JSON.stringify({ code, name: screenName })); trackpad(); });
  relay.on('error', (m) => { relay.close(); relay = null; showPanel(); codeSheet(m.reason === 'no-room' ? 'Nenhuma tela com esse código. Confira o código na outra tela.' : m.reason === 'rate' ? 'Muitas tentativas. Espere um minuto.' : 'Não foi possível conectar.'); });
  relay.on('state', (m) => { screenName = m.name || screenName; document.querySelector('.tp-title')?.replaceChildren(h('b', screenName), h('small', m.app || '')); document.querySelector('.tp-kbd-btn')?.classList.toggle('want', !!m.typing); });
  relay.on('display-gone', () => document.querySelector('.tp-lost')?.removeAttribute('hidden'));
  relay.on('display-back', () => document.querySelector('.tp-lost')?.setAttribute('hidden', ''));
  setTimeout(() => { if (!ok && relay && !relay.open) { disconnect(); showPanel(); codeSheet('O servidor não respondeu. Tente de novo.'); } }, 9000);
}
function disconnect() { relay?.close(); relay = null; wakeLock?.release?.().catch(() => {}); wakeLock = null; }
const send = (m) => relay?.send(m);

// ================================================================= trackpad
function trackpad() {
  document.body.className = 'mode-trackpad';
  navigator.wakeLock?.request('screen').then((l) => (wakeLock = l)).catch(() => {});
  const area = h('div.tp-area', h('div.tp-hint', store.get('ctlMouse') === 'fisico' ? 'Mova o mouse: o cursor anda na outra tela' : 'Um dedo move · toque clica · dois dedos rolam'));
  const typed = h('div.tp-typed', { hidden: !store.get('showTypedText') });
  const kbd = h('input.tp-input', { autocapitalize: 'off', autocorrect: 'off', autocomplete: 'off', spellcheck: false, enterkeyhint: 'send', 'aria-label': 'Digitar' });
  const mods = { 2: false, 4: false, 8: false, 1: false };
  const modBar = h('div.tp-mods', { hidden: true }, ...[['⌃', 2], ['⌥', 4], ['⌘', 8], ['⇧', 1]].map(([l, bit]) => { const b = h('button.tp-mod', l); b.onclick = () => { mods[bit] = !mods[bit]; b.classList.toggle('on', mods[bit]); }; return b; }),
    ...[['esc', 'Escape'], ['tab', 'Tab'], ['←', 'ArrowLeft'], ['↑', 'ArrowUp'], ['↓', 'ArrowDown'], ['→', 'ArrowRight']].map(([l, key]) => { const b = h('button.tp-mod', l); b.onclick = () => sendKey(key, key); return b; }));
  const modMask = () => Object.entries(mods).reduce((a, [bit, on]) => a | (on ? +bit : 0), 0);
  const clearMods = () => { Object.keys(mods).forEach((k) => (mods[k] = false)); modBar.querySelectorAll('.tp-mod.on').forEach((b) => b.classList.remove('on')); };
  const sendKey = (key, code, extra = 0) => { send({ t: 'key', key, code, mods: modMask() | extra }); clearMods(); };

  const actions = {
    overview: ['overview', 'Janelas', () => send({ t: 'action', name: 'overview' })],
    back: ['back', 'Voltar', () => send({ t: 'action', name: 'back' })],
    forward: ['forward', 'Avançar', () => send({ t: 'action', name: 'forward' })],
    flex: null,
    pointer: ['pointer', 'Clique', () => send({ t: 'click', b: 0 })],
    keyboard: ['keyboard', 'Teclado', null],
    spaces: ['flex', 'Mesas', () => send({ t: 'action', name: 'space-right' })],
    desktop: ['desktop', 'Mesa', () => send({ t: 'action', name: 'desktop' })],
    close: ['close', 'Fechar', () => send({ t: 'action', name: 'close' })],
    launchpad: ['grid', 'Apps', () => send({ t: 'action', name: 'launchpad' })],
  };
  const bar = h('div.tp-bar', ...store.get('quickActions').map((id) => {
    if (id === 'flex' || !actions[id]) return h('div.tp-flex');
    const [ic, label, fn] = actions[id];
    const b = h(`button.tp-qa${id === 'keyboard' ? '.tp-kbd-btn' : ''}`, { html: glyph(ic), 'aria-label': label });
    if (id === 'keyboard') b.onclick = () => { if (document.activeElement === kbd) { kbd.blur(); modBar.hidden = true; } else { kbd.focus(); modBar.hidden = false; } };
    else b.onclick = fn;
    return b;
  }));
  const top = h('div.tp-top', h('button.tp-back', { onclick: () => { disconnect(); showPanel(); } }, '‹ Painel'), h('div.tp-title', h('b', screenName)), h('button.tp-qa', { html: glyph('search'), 'aria-label': 'Busca', onclick: () => send({ t: 'action', name: 'spotlight' }) }));
  const lost = h('div.tp-lost', { hidden: true }, 'A outra tela desconectou. Esperando ela voltar…');
  root().replaceChildren(h('div.tp', top, area, lost, typed, modBar, bar, kbd));

  // ---- texto pelo teclado da tela
  kbd.addEventListener('beforeinput', (e) => {
    if (e.inputType === 'deleteContentBackward') { e.preventDefault(); sendKey('Backspace', 'Backspace'); typed.textContent = typed.textContent.slice(0, -1); }
    else if (e.inputType === 'insertLineBreak' || e.inputType === 'insertParagraph') { e.preventDefault(); sendKey('Enter', 'Enter'); typed.textContent = ''; }
  });
  kbd.addEventListener('input', () => {
    const t = kbd.value; kbd.value = '';
    if (!t) return;
    const m = modMask();
    if (m & 14) { for (const ch of t) sendKey(ch, `Key${ch.toUpperCase()}`); }
    else { send({ t: 'text', text: t }); clearMods(); }
    typed.textContent = (typed.textContent + t).slice(-60);
  });
  // ---- teclado físico (Bluetooth)
  const onKey = (e) => {
    if (!document.body.classList.contains('mode-trackpad')) return;
    const m = (e.shiftKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.altKey ? 4 : 0) | (e.metaKey ? 8 : 0);
    const printable = e.key.length === 1 && !(m & 14);
    if (e.target === kbd && printable) return; // o evento input cuida
    if (e.target === kbd && e.key === 'Backspace') return;
    if (['Shift', 'Control', 'Meta', 'CapsLock'].includes(e.key)) return;
    e.preventDefault();
    if (printable) send({ t: 'text', text: e.key });
    else send({ t: 'key', key: e.key, code: e.code, mods: m });
  };
  document.addEventListener('keydown', onKey, true);
  document.addEventListener('keyup', (e) => { if (e.key === 'Alt') send({ t: 'key', key: 'Alt', code: 'AltLeft', mods: 0, release: true }); }, true);

  // ---- gestos
  const touches = new Map();
  let mode = null, start = null, lastTap = 0, acc = { dx: 0, dy: 0, sx: 0, sy: 0 }, raf = 0, holdT = 0, moved = 0, maxTouches = 0;
  const flush = () => {
    raf = 0;
    if (acc.dx || acc.dy) { send({ t: 'move', dx: +acc.dx.toFixed(2), dy: +acc.dy.toFixed(2) }); acc.dx = acc.dy = 0; }
    if (acc.sx || acc.sy) { send({ t: 'scroll', dx: +acc.sx.toFixed(1), dy: +acc.sy.toFixed(1) }); acc.sx = acc.sy = 0; }
  };
  const queue = () => { if (!raf) raf = requestAnimationFrame(flush); };
  const centroid = () => { const p = [...touches.values()]; return { x: p.reduce((a, q) => a + q.x, 0) / p.length, y: p.reduce((a, q) => a + q.y, 0) / p.length }; };
  let mouseLast = null;

  area.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { area.setPointerCapture(e.pointerId); } catch {}
    if (e.pointerType === 'mouse' || (store.get('ctlMouse') === 'fisico' && e.pointerType !== 'touch')) {
      mouseLast = { x: e.clientX, y: e.clientY };
      send({ t: 'down', b: e.button === 2 ? 2 : 0 });
      return;
    }
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    maxTouches = Math.max(maxTouches, touches.size);
    if (touches.size === 1) {
      start = { t: performance.now(), x: e.clientX, y: e.clientY };
      moved = 0;
      mode = performance.now() - lastTap < 280 ? 'tapdrag' : 'move';
      if (mode === 'tapdrag') send({ t: 'down', b: 0 });
      clearTimeout(holdT);
      holdT = setTimeout(() => { if (mode === 'move' && moved < 6) { mode = 'drag'; send({ t: 'down', b: 0 }); navigator.vibrate?.(8); } }, 480);
    } else if (touches.size === 2) {
      clearTimeout(holdT);
      if (mode === 'drag' || mode === 'tapdrag') send({ t: 'up', b: 0 });
      mode = 'scroll'; start = { ...start, c: centroid(), t2: performance.now() };
    } else if (touches.size === 3) { mode = 'three'; start = { ...start, c: centroid() }; }
  });
  area.addEventListener('pointermove', (e) => {
    if (mouseLast && (e.pointerType === 'mouse' || store.get('ctlMouse') === 'fisico') && !touches.has(e.pointerId)) {
      const dx = e.movementX || e.clientX - mouseLast.x, dy = e.movementY || e.clientY - mouseLast.y;
      mouseLast = { x: e.clientX, y: e.clientY };
      acc.dx += dx * 1.2; acc.dy += dy * 1.2; queue();
      return;
    }
    if (e.pointerType === 'mouse' && !touches.size) { if (mouseLast === null) mouseLast = { x: e.clientX, y: e.clientY }; const dx = e.clientX - mouseLast.x, dy = e.clientY - mouseLast.y; mouseLast = { x: e.clientX, y: e.clientY }; acc.dx += dx; acc.dy += dy; queue(); return; }
    const p = touches.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    moved += Math.hypot(dx, dy);
    if (mode === 'move' || mode === 'drag' || mode === 'tapdrag') { acc.dx += dx; acc.dy += dy; queue(); }
    else if (mode === 'scroll') { acc.sx += dx / touches.size; acc.sy += dy / touches.size; queue(); }
    else if (mode === 'three') {
      const c = centroid();
      const tx = c.x - start.c.x, ty = c.y - start.c.y;
      if (Math.abs(ty) > 60 && ty < 0) { send({ t: 'action', name: 'overview' }); mode = 'done'; }
      else if (Math.abs(tx) > 70) { send({ t: 'action', name: tx < 0 ? 'space-right' : 'space-left' }); mode = 'done'; }
    }
  });
  const end = (e) => {
    if (mouseLast && !touches.has(e.pointerId)) { send({ t: 'up', b: e.button === 2 ? 2 : 0 }); if (e.pointerType !== 'mouse') mouseLast = null; return; }
    if (!touches.has(e.pointerId)) return;
    touches.delete(e.pointerId);
    clearTimeout(holdT);
    const dt = performance.now() - (start?.t || 0);
    if (touches.size === 0) {
      if (mode === 'drag' || mode === 'tapdrag') send({ t: 'up', b: 0 });
      else if (mode === 'move' && moved < 10 && dt < 250 && maxTouches === 1) { if (store.get('tapToClick')) { send({ t: 'click', b: 0 }); lastTap = performance.now(); } }
      else if (mode === 'scroll' && moved < 18 && dt < 300 && maxTouches === 2) send({ t: 'click', b: 2 });
      if (mode === 'tapdrag') lastTap = 0;
      mode = null; maxTouches = 0;
    }
  };
  area.addEventListener('pointerup', end);
  area.addEventListener('pointercancel', end);
  area.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') mouseLast = null; });
  area.addEventListener('contextmenu', (e) => e.preventDefault());
  area.addEventListener('wheel', (e) => { e.preventDefault(); acc.sx -= e.deltaX / 2; acc.sy -= e.deltaY / 2; queue(); }, { passive: false });
  // Volta o wake lock quando o app volta para a frente
  document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.classList.contains('mode-trackpad')) navigator.wakeLock?.request('screen').then((l) => (wakeLock = l)).catch(() => {}); });
}
