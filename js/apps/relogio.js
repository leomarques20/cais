// Relógio: relógio mundial (as mesmas cidades do widget), alarmes, cronômetro com voltas e vários timers. Tudo toca com o Cais aberto.
import { h, clamp, uid, onContext } from '../util.js';
import { wm } from '../wm.js';
import { store, appData } from '../store.js';
import { apps, launch as abrirApp, register, sys } from '../core.js';
import { appIcon, glyph, registerIcon, tile } from '../icons.js';
import { CIDADES, horaEm, relogio, textoFuso } from '../widgets.js';
import { chave } from '../quicklook.js';

const p2 = (n) => String(n).padStart(2, '0'), DIAS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], NOMES = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.'];
const relogioTexto = (ms, cima = true) => { const s = cima ? Math.ceil(ms / 1000) : Math.floor(ms / 1000), hh = Math.floor(s / 3600); return hh ? `${hh}:${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}` : `${p2(Math.floor(s / 60))}:${p2(s % 60)}`; };
const cronoTexto = (ms) => { const c = Math.floor(ms / 10), hh = Math.floor(c / 360000); return `${hh ? `${hh}:` : ''}${p2(Math.floor(c / 6000) % 60)}:${p2(Math.floor(c / 100) % 60)},${p2(c % 100)}`; };
const porExtenso = (s) => [[Math.floor(s / 3600), 'h'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 's']].filter(([n]) => n).map(([n, u]) => `${n} ${u}`).join(' ') || '0 s';
const hm = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const SINO = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3a1.4 1.4 0 0 1 1.4 1.5A6 6 0 0 1 18 10.4c0 4.2 1.8 5.1 1.8 6.1 0 .5-.4.8-1 .8H5.2c-.6 0-1-.3-1-.8 0-1 1.8-1.9 1.8-6.1a6 6 0 0 1 4.6-5.9A1.4 1.4 0 0 1 12 3zM9.6 18.6h4.8a2.4 2.4 0 0 1-4.8 0z"/></svg>';

const PADRAO = { aba: 'mundial', alarmes: [], timers: [], recentes: [{ total: 300, rotulo: '' }, { total: 900, rotulo: '' }, { total: 1800, rotulo: '' }], cron: { ini: 0, acum: 0, voltas: [] }, somTimer: 'radar', aviso: false, visto: 0 };
const E = { ...PADRAO, ...appData.get('relogio', {}) };
const ouvintes = new Set();
// Ajustes › Widgets grava a cidade pela posição: se faltarem cidades antes dela, tira os buracos da lista.
store.on('change:relogioCidades', (l) => { const cheia = l.filter(Boolean); if (cheia.length !== l.length) store.set('relogioCidades', cheia); });
const guardar = (avisar = true) => { appData.set('relogio', E); if (avisar) ouvintes.forEach((f) => f()); };
addEventListener('storage', (e) => { if (e.key === 'cais.app.relogio') { Object.assign(E, appData.get('relogio', {})); ouvintes.forEach((f) => f()); } }); // outra aba do Cais mudou algo

// ================================================================= sons (Web Audio, notas próprias): [começo, frequência, duração]
const SONS = {
  radar: ['Radar', 2, 'triangle', [[0, 880, 0.12], [0.15, 988, 0.12], [0.3, 1175, 0.2], [0.8, 880, 0.12], [0.95, 988, 0.12], [1.1, 1175, 0.2]]],
  sinos: ['Sinos', 3.4, 'sine', [[0, 659, 1.8], [0, 1318, 0.9], [0.6, 523, 1.8], [0.6, 1046, 0.9], [1.2, 587, 1.8], [1.2, 1174, 0.9], [1.8, 392, 2.2], [1.8, 784, 1.1]]],
  marimba: ['Marimba', 2.4, 'sine', [[0, 523, 0.3], [0.2, 659, 0.3], [0.4, 784, 0.3], [0.6, 1046, 0.45], [1, 784, 0.3], [1.2, 1046, 0.3], [1.4, 1318, 0.6]]],
  digital: ['Digital', 1.3, 'square', [[0, 1960, 0.07], [0.13, 1960, 0.07], [0.26, 1960, 0.07], [0.39, 1960, 0.07]]],
  manha: ['Manhã', 5, 'sine', [[0, 392, 2], [0.8, 494, 2], [1.6, 587, 2.2], [2.6, 784, 2.4], [3.2, 988, 1.6]]],
  harpa: ['Harpa', 3, 'triangle', [[0, 440, 0.9], [0.12, 554, 0.9], [0.24, 659, 0.9], [0.36, 880, 1.1], [0.48, 1109, 1.1], [0.6, 1318, 1.5]]],
};
let audio = null;
const contexto = () => { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume().catch(() => {}); return audio; };
// O navegador só libera som depois de um toque na página: o primeiro toque já deixa tudo pronto para um alarme futuro.
addEventListener('pointerdown', () => { if (E.alarmes.some((a) => a.on) || E.timers.length) try { contexto(); } catch { /* sem áudio neste navegador */ } }, true);
/** Toca uma vez e devolve uma função que cala. */
function nota(id) {
  const [, , tipo, notas] = SONS[id] || SONS.radar, vol = store.get('_mudo') ? 0 : store.get('_volume') ?? 1;
  try {
    const c = contexto(), geral = c.createGain(), t0 = c.currentTime + 0.03;
    geral.gain.value = vol * (tipo === 'square' ? 0.12 : 0.42); geral.connect(c.destination);
    for (const [t, f, d] of notas) { const o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0 + t); g.gain.exponentialRampToValueAtTime(1, t0 + t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + d); o.connect(g).connect(geral); o.start(t0 + t); o.stop(t0 + t + d + 0.05); }
    return () => geral.disconnect();
  } catch { return () => {}; }
}

// ================================================================= toque: cartão no canto com Adiar e Parar
const tocando = new Map();
function tocar({ id, titulo, texto, som, adiar, parar, repetir }) {
  if (tocando.has(id)) return;
  let cala = nota(som);
  const ciclo = setInterval(() => { cala = nota(som); navigator.vibrate?.([350, 160, 350]); }, (SONS[som] || SONS.radar)[1] * 1000), limite = setTimeout(() => { fim(); sys.notify(titulo, `${texto} · tocou por 5 minutos`, 'relogio'); parar?.(); }, 3e5);
  const fim = () => { clearInterval(ciclo); clearTimeout(limite); cala(); tocando.delete(id); sino?.close?.(); el.classList.add('out'); setTimeout(() => el.remove(), 260); };
  const bt = (t, fn, cls = '') => h(`button${cls}`, { onclick: (e) => { e.stopPropagation(); fim(); fn?.(); } }, t);
  const el = h('div.rl-toque', { role: 'alertdialog', 'aria-label': titulo }, h('div.rl-tic', { html: appIcon('relogio') }), h('div.rl-ttx', h('b', titulo), h('span', texto)), h('div.rl-tbt', adiar ? bt('Adiar', adiar) : repetir ? bt('Repetir', repetir) : null, bt('Parar', parar, '.forte')));
  let caixa = document.querySelector('.rl-toques'), sino = null;
  if (!caixa) { caixa = h('div.rl-toques'); document.getElementById('os').append(caixa); }
  caixa.prepend(el);
  tocando.set(id, () => { fim(); parar?.(); });
  if (document.hidden && E.aviso && window.Notification?.permission === 'granted') {
    const op = { body: texto, tag: id, icon: 'icons/icon-192.png', requireInteraction: true };
    try { sino = new Notification(titulo, op); sino.onclick = () => { focus(); sino.close(); }; } catch { navigator.serviceWorker?.ready.then((r) => r.showNotification(titulo, op)).catch(() => {}); }
  }
}
/** Próxima vez que um alarme toca depois de `desde`. */
function proximo(a, desde = Date.now()) {
  if (a.ate > desde) return a.ate;
  const [hh, mm] = a.hora.split(':').map(Number);
  for (let i = 0; i < 8; i++) { const d = new Date(desde); d.setDate(d.getDate() + i); d.setHours(hh, mm, 0, 0); if (+d > desde && (!a.dias.length || a.dias.includes(d.getDay()))) return +d; }
  return Infinity;
}
function bater() {
  if (!sys.notify) return; // painel do celular: aqui não há Cais para tocar
  const agora = Date.now(), de = Math.min(E.visto || agora, agora);
  let mudou = false;
  for (const a of E.alarmes.filter((x) => x.on)) {
    const t = proximo(a, de);
    if (t > agora) continue;
    mudou = true;
    const nome = a.rotulo || 'Alarme', soneca = a.ate === t;
    a.ate = 0;
    if (!a.dias.length) a.on = false;
    if (agora - t > 9e5) sys.notify('Alarme perdido', `${nome}, ${hm(t)}. O Cais estava fechado ou em repouso.`, 'relogio');
    else tocar({ id: `a${a.id}`, titulo: nome, texto: `${hm(t)}${soneca ? ' · adiado' : ''}`, som: a.som, adiar: a.adiar ? () => { a.ate = Date.now() + 54e4; a.on = true; guardar(); sys.notify(nome, `Toca de novo às ${hm(a.ate)}.`, 'relogio'); } : null });
  }
  for (const t of E.timers.filter((x) => x.fim && x.fim <= agora)) {
    mudou = true; E.timers = E.timers.filter((x) => x !== t);
    if (agora - t.fim > 9e5) sys.notify('Timer concluído', `${t.rotulo || porExtenso(t.total)}, às ${hm(t.fim)}.`, 'relogio');
    else tocar({ id: `t${t.id}`, titulo: t.rotulo || 'Timer', texto: `${porExtenso(t.total)} · concluído`, som: t.som, repetir: () => iniciarTimer(t.total, t.rotulo, t.som) });
  }
  const antes = E.visto;
  E.visto = agora;
  const andando = E.timers.filter((x) => x.fim).sort((a, b) => a.fim - b.fim)[0];
  if (andando || bater.dock) { bater.dock = !!andando; sys.dockProgresso?.('relogio', andando ? clamp(1 - (andando.fim - agora) / (andando.total * 1000), 0, 1) : null); }
  if (mudou) guardar(); else if ((E.alarmes.length || E.timers.length) && Math.floor(agora / 6e4) !== Math.floor(antes / 6e4)) guardar(false);
}
setInterval(bater, 1000);
function iniciarTimer(total, rotulo = '', som = E.somTimer) {
  if (!(total > 0)) return;
  E.timers.push({ id: uid(), total, rotulo, som, fim: Date.now() + total * 1000, resta: 0 });
  E.recentes = [{ total, rotulo }, ...E.recentes.filter((r) => r.total !== total || r.rotulo !== rotulo)].slice(0, 6);
  E.somTimer = som;
  guardar();
}

// ================================================================= mapa do mundo (pontos de terra a cada 2,5°, desenho próprio)
const MAPA = '.05B____-.0iB_v__8.07D.0cD__8.06B_4.08fAPA__8.05CP___8AAAf_4PjxwP_4AAfgAGf_____4A_____48H-AAA_8_________Af____weHwPgDzz_________A_____AEDgAAPv_________-Afj__8BwAgAAPh________7gAMA__-B-AAACBn_______wG.04f__7_AAAFEf_______AE.04P__7_gAAPP________w.05H___8gAAA_________8.05D___-4AAB_________w.05D__D8AAAB-_Hn_____g.05D__jwAAAPheDj____8I.05D___.04PAr_z____YI.05B___.04PAB_z____oY.06__-.04H8AP_____Jw.06f_8.04P_AP_____.08P_8.04f________g.07D4E.04f___3____.08F4.05___3-f__-g.084GAAAB_____D__8.098ggAAB___7-B8f.0aPgQAAB____4B4fgg.08D4AAAB____gAwHgg.09Y.04___-AAwHgw.09I_AAAf___wAgEAw.09F_wAAf___gAIEAQ.09B_4AAMH__gAAKG.0aB_8AAAD__AAAEO.0aD_8AAAD_-AAACOi.09D__wAAD_8AAADOh4.08D__8AAB_8AAABAA8.08D__8AAB_8.048Ae.08B__8AAB_8.06B.08B__4AAB_8Q.04Do.09__4AAB_4w.04Hs.09f_wAAB_ww.04f8.09P_wAAB_xgAAAB_-.09P_wAAA_xgAAAH__.09P-.04_w.04H__g.08P-.04fg.04D__g.08P8.04f.05D__g.08f4.04e.05Dw_.09fg.0cfAE.07fg.0cGAG.07e.0fC.078.0dCAY.078.0fw.074.0n4.0nY.14';
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
let terra = null;
const pontos = () => { terra ||= [...MAPA.replace(/\.(\w\w)/g, (_, n) => 'A'.repeat(parseInt(n, 36)))].flatMap((c, i) => { const v = LETRAS.indexOf(c); return [0, 1, 2, 3, 4, 5].filter((b) => v & (32 >> b)).map((b) => { const k = i * 6 + b; return [k % 144, Math.floor(k / 144)]; }); }); return terra; };
const ONDE = Object.fromEntries('Belo Horizonte:-20,-44;São Paulo:-24,-47;Rio de Janeiro:-23,-43;Brasília:-16,-48;Salvador:-13,-38;Fortaleza:-4,-38;Recife:-8,-35;Belém:-1,-48;Manaus:-3,-60;Cuiabá:-16,-56;Campo Grande:-20,-55;Porto Velho:-9,-64;Rio Branco:-10,-68;Fernando de Noronha:-4,-32;Buenos Aires:-35,-58;Montevidéu:-35,-56;Assunção:-25,-58;Santiago:-33,-71;Lima:-12,-77;Bogotá:5,-74;Caracas:10,-67;La Paz:-16,-68;Quito:0,-78;Cidade do México:19,-99;Havana:23,-82;Nova York:41,-74;Miami:26,-80;Washington:39,-77;Chicago:42,-88;Denver:40,-105;Los Angeles:34,-118;São Francisco:38,-122;Honolulu:21,-158;Toronto:44,-79;Vancouver:49,-123;Lisboa:39,-9;Açores:38,-26;Madri:40,-4;Paris:49,2;Londres:51,0;Dublin:53,-6;Amsterdã:52,5;Bruxelas:51,4;Berlim:52,13;Zurique:47,9;Viena:48,16;Roma:42,12;Atenas:38,24;Praga:50,14;Varsóvia:52,21;Budapeste:47,19;Estocolmo:59,18;Oslo:60,11;Copenhague:56,13;Helsinque:60,25;Reykjavik:64,-22;Kiev:50,31;Moscou:56,38;Istambul:41,29;Jerusalém:32,35;Cairo:30,31;Dubai:25,55;Riad:25,47;Doha:25,51;Teerã:36,51;Nova Délhi:29,77;Bangcoc:14,100;Singapura:1,104;Jacarta:-6,107;Hong Kong:22,114;Pequim:40,116;Taipé:25,122;Seul:38,127;Tóquio:36,140;Manila:15,121;Perth:-32,116;Sydney:-34,151;Auckland:-37,175;Luanda:-9,13;Maputo:-26,33;Praia:15,-24;Lagos:6,3;Nairóbi:-1,37;Joanesburgo:-26,28;Casablanca:34,-8'.split(';').map((s) => { const [n, c] = s.split(':'); return [n, c.split(',').map(Number)]; }));
/** Altura do sol (seno) num ponto: positivo é dia. */
function sol(t = new Date()) {
  const ano = (t - new Date(t.getUTCFullYear(), 0, 0)) / 864e5, r = Math.PI / 180, dec = -23.44 * Math.cos((2 * Math.PI * (ano + 10)) / 365.25) * r, lon = (12 - t.getUTCHours() - t.getUTCMinutes() / 60) * 15;
  return (la, lo) => Math.sin(la * r) * Math.sin(dec) + Math.cos(la * r) * Math.cos(dec) * Math.cos((lo - lon) * r);
}
function mapa(cidades) {
  const c = h('canvas'), el = h('div.rl-mapa', c);
  const desenhar = () => {
    const w = el.clientWidth, a = el.clientHeight, r = Math.min(2, devicePixelRatio || 1), x = c.getContext('2d');
    if (!w || !a) return;
    const k = Math.min(w / 144, a / 55), ox = (w - 144 * k) / 2, oy = (a - 55 * k) / 2, s = sol(), cor = getComputedStyle(el).color, p = (la, lo) => [ox + ((lo + 180) / 2.5) * k, oy + ((81 - la) / 2.5) * k];
    c.width = w * r; c.height = a * r; x.setTransform(r, 0, 0, r, 0, 0);
    // Sombra da noite: desenhada pequena (um ponto a cada 2,5°) e ampliada, o que já deixa a passagem do dia para a noite suave.
    const cols = Math.ceil(w / k) + 2, lins = Math.ceil(a / k) + 2, n = h('canvas', { width: cols, height: lins }), nx = n.getContext('2d'), d = nx.createImageData(cols, lins);
    for (let j = 0; j < lins; j++) for (let i = 0; i < cols; i++) { const luz = clamp(s(clamp(81 - (j - 0.5 - oy / k) * 2.5, -90, 90), -180 + (i - 0.5 - ox / k) * 2.5) * 4 + 0.6, 0, 1); d.data.set([10, 16, 42, (1 - luz) * 105], (j * cols + i) * 4); }
    nx.putImageData(d, 0, 0);
    x.fillStyle = cor; x.globalAlpha = 0.62;
    for (const [i, j] of pontos()) { x.beginPath(); x.arc(ox + (i + 0.5) * k, oy + (j + 0.5) * k, k * 0.37, 0, 7); x.fill(); }
    x.globalAlpha = 1; x.imageSmoothingQuality = 'high'; x.drawImage(n, -k, -k, cols * k, lins * k);
    el.querySelectorAll('.rl-pino').forEach((e) => e.remove());
    const postos = [];
    for (const [nome, tz] of cidades()) {
      if (!ONDE[nome]) continue;
      const [px, py] = p(...ONDE[nome]), t = horaEm(tz), curto = w < 480, larg = curto ? 46 : 130, dir = px > w - larg, e = h(`div.rl-pino${dir ? '.esq' : ''}${curto ? '.curto' : ''}`, { style: { left: `${px}px`, top: `${py}px` } }, h('i'), h('span', h('b', nome), ` ${p2(t.h)}:${p2(t.m)}`));
      // Etiquetas próximas se afastam na vertical para não ficarem uma sobre a outra.
      let dy = 0;
      for (const n of [0, -19, 19, -38, 38, -57]) if (!postos.some((q) => Math.abs(q.x - px) < larg && Math.abs(q.y - py - n) < 18)) { dy = n; break; }
      postos.push({ x: px, y: py + dy });
      e.style.setProperty('--dy', `${dy}px`);
      el.append(e);
    }
  };
  const o = new ResizeObserver(desenhar);
  o.observe(el);
  return { el, desenhar, parar: () => o.disconnect() };
}

// ================================================================= janela
function launch({ aba } = {}) {
  let atual = aba || E.aba, vivo = null, raf = 0;
  const ABAS = [['mundial', 'Relógio Mundial'], ['alarmes', 'Alarmes'], ['cronometro', 'Cronômetro'], ['timers', 'Timers']];
  const seg = h('div.segmented', ABAS.map(([id, nome]) => h('button', { 'data-a': id, onclick: () => ir(id) }, h('span', nome)))), mais = h('button.tb-btn', { html: glyph('plus'), title: 'Adicionar', 'aria-label': 'Adicionar', onclick: () => (atual === 'mundial' ? escolherCidade() : editarAlarme()) });
  const corpo = h('div.rl'), win = wm.open({ app: APP, title: 'Relógio', width: 860, height: 620, tall: true, toolbar: h('div.rl-barra', h('i'), seg, h('i', mais)), content: corpo, noScroll: true, minWidth: 320, minHeight: 360 });
  win.titleEl.remove();
  const ir = (id) => { atual = id; E.aba = id; guardar(false); render(); };
  const cidades = () => (store.get('relogioCidades') || []).filter(Boolean), porCidades = (l) => store.set('relogioCidades', l);
  const folha = (titulo, ...k) => { const f = h('div.rl-folha', h('div.rl-fx', h('h3', titulo), ...k)); f.addEventListener('pointerdown', (e) => { if (e.target === f) f.remove(); }); corpo.append(f); return f; };

  // ---------------------------------------------------------------- relógio mundial
  const escolherCidade = () => {
    const campo = h('input.field', { type: 'search', placeholder: 'Buscar cidade ou país', spellcheck: false }), lista = h('div.rl-lista'), f = folha('Escolha uma cidade', campo, lista, h('div.rl-fpe', h('button.btn', { onclick: () => f.remove() }, 'Cancelar')));
    const por = () => {
      const q = chave(campo.value).trim(), ja = cidades().map(([n]) => n), l = CIDADES.filter(([n, , o = '']) => !ja.includes(n) && (!q || chave(`${n} ${o}`).split(/\s+/).some((w) => w.startsWith(q)) || chave(n).includes(q))).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR'));
      lista.replaceChildren(...(l.length ? l.map(([n, tz]) => { const t = horaEm(tz), b = h('button', h('b', n), h('span', textoFuso(t)[1]), h('em', `${p2(t.h)}:${p2(t.m)}`)); b.onclick = () => { porCidades([...cidades(), [n, tz]]); f.remove(); }; return b; }) : [h('p', 'Nenhuma cidade encontrada')]));
    };
    campo.addEventListener('input', por);
    campo.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') lista.querySelector('button')?.click(); if (e.key === 'Escape') f.remove(); });
    por(); campo.focus();
  };
  const ponteiros = (d, t) => { const por = (c, g) => d.querySelector(c)?.setAttribute('transform', `rotate(${g} 50 50)`); por('.d-hora', (t.h % 12) * 30 + t.m / 2); por('.d-min', t.m * 6 + t.s / 10); por('.d-seg', t.s * 6); d.classList.toggle('noite', t.h < 6 || t.h >= 18); };
  const abaMundial = () => {
    const m = mapa(cidades), cartao = ([nome, tz], i) => {
      const dial = relogio(tz), hora = h('strong'), sub = h('span'), el = h('div.rl-cid', { 'data-i': i }, h('div.rl-dial', dial), h('div', h('b', nome), sub, hora), h('button.rl-x', { html: glyph('close'), 'aria-label': `Remover ${nome}`, onclick: () => porCidades(cidades().filter((_, k) => k !== i)) }));
      el._bater = () => { const t = horaEm(tz), [d, dif] = textoFuso(t); ponteiros(dial, t); hora.textContent = `${p2(t.h)}:${p2(t.m)}`; sub.textContent = `${d}, ${dif}`; };
      const mover = (d) => { const l = [...cidades()], [x] = l.splice(i, 1); l.splice(d, 0, x); porCidades(l); };
      onContext(el, (e) => sys.showMenu([{ label: 'Mover para o Início', disabled: !i, action: () => mover(0) }, { label: 'Mover para a Esquerda', disabled: !i, action: () => mover(i - 1) }, { label: 'Mover para a Direita', disabled: i >= cidades().length - 1, action: () => mover(i + 1) }, { sep: true }, { label: 'Remover', action: () => porCidades(cidades().filter((_, k) => k !== i)) }], e.clientX, e.clientY));
      el.addEventListener('pointerdown', (e) => {
        if (e.button > 0 || e.pointerType === 'touch' || e.target.closest('button')) return;
        const sx = e.clientX, sy = e.clientY;
        let alvo = null, moveu = false;
        wm.track(e, (ev) => { if (!moveu && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return; moveu = true; el.classList.add('indo'); el.style.transform = `translate(${ev.clientX - sx}px, ${ev.clientY - sy}px)`; alvo?.classList.remove('alvo'); alvo = document.elementsFromPoint(ev.clientX, ev.clientY).map((x) => x.closest('.rl-cid')).find((x) => x && x !== el) || null; alvo?.classList.add('alvo'); }, (ev) => { el.classList.remove('indo'); el.style.transform = ''; alvo?.classList.remove('alvo'); if (alvo && ev.type === 'pointerup') mover(+alvo.dataset.i); });
      });
      return el;
    };
    const grade = h('div.rl-cids', cidades().map(cartao), h('button.rl-mais', { html: glyph('plus'), onclick: escolherCidade }, h('span', 'Adicionar Cidade'))), nota2 = h('p.rl-nota', 'As quatro primeiras cidades aparecem no widget Relógio.');
    corpo.replaceChildren(h('div.rl-mundo', m.el, h('div.rl-rolar', grade, nota2)));
    let min = -1;
    const bate = () => { grade.querySelectorAll('.rl-cid').forEach((x) => x._bater()); const n = new Date().getMinutes(); if (n !== min) { min = n; m.desenhar(); } };
    bate();
    const t = setInterval(bate, 1000);
    return () => { clearInterval(t); m.parar(); };
  };

  // ---------------------------------------------------------------- alarmes
  const seletorSom = (valor, fn) => { const s = h('select.field', Object.entries(SONS).map(([id, [nome]]) => h('option', { value: id, selected: id === valor }, nome))); let cala = null; s.addEventListener('change', () => { cala?.(); cala = nota(s.value); fn(s.value); }); return s; };
  const textoDias = (d) => (!d.length ? '' : d.length === 7 ? 'Todos os dias' : d.length === 5 && !d.includes(0) && !d.includes(6) ? 'Dias úteis' : d.length === 2 && d.includes(0) && d.includes(6) ? 'Fins de semana' : d.map((x) => NOMES[x]).join(' '));
  const editarAlarme = (a = null) => {
    const d = new Date(Date.now() + 6e4), x = a ? { ...a, dias: [...a.dias] } : { id: uid(), hora: `${p2(d.getHours())}:${p2(d.getMinutes())}`, dias: [], rotulo: '', som: 'radar', adiar: true, on: true };
    const hora = h('input.field.rl-hora', { type: 'time', value: x.hora, 'aria-label': 'Hora' }), rot = h('input.field', { value: x.rotulo, placeholder: 'Alarme', spellcheck: false }), soneca = h(`button.switch${x.adiar ? '.on' : ''}`, { 'aria-label': 'Adiar' }), aviso = h(`button.switch${E.aviso ? '.on' : ''}`, { 'aria-label': 'Avisar fora do Cais' });
    soneca.onclick = () => { x.adiar = !x.adiar; soneca.classList.toggle('on', x.adiar); };
    aviso.onclick = async () => { const on = !E.aviso && !!window.Notification && (Notification.permission === 'granted' || await Notification.requestPermission() === 'granted'); if (!E.aviso && !on) sys.notify('Relógio', 'O navegador não liberou os avisos do sistema para o Cais.', 'relogio'); E.aviso = on; guardar(false); aviso.classList.toggle('on', on); };
    const dias = h('div.rl-dias', DIAS.map((t, i) => { const b = h(`button${x.dias.includes(i) ? '.on' : ''}`, { 'aria-label': NOMES[i] }, t); b.onclick = () => { x.dias = x.dias.includes(i) ? x.dias.filter((y) => y !== i) : [...x.dias, i].sort(); b.classList.toggle('on', x.dias.includes(i)); }; return b; }));
    const linha = (t, c) => h('label.rl-linha', h('span', t), c), salvar = () => { if (!hora.value) return hora.focus(); Object.assign(x, { hora: hora.value, rotulo: rot.value.trim(), on: true, ate: 0 }); E.alarmes = [...E.alarmes.filter((y) => y.id !== x.id), x].sort((p, q) => p.hora.localeCompare(q.hora)); try { contexto(); } catch { /* sem áudio */ } guardar(); return f.remove(); };
    const f = folha(a ? 'Editar Alarme' : 'Novo Alarme', h('div.rl-hcx', hora), linha('Repetir', dias), linha('Nome', rot), linha('Som', seletorSom(x.som, (v) => { x.som = v; })), linha('Adiar (9 minutos)', soneca), window.Notification ? linha('Avisar mesmo com outra aba na frente', aviso) : null,
      h('div.rl-fpe', a ? h('button.btn.rl-apagar', { onclick: () => { E.alarmes = E.alarmes.filter((y) => y.id !== x.id); guardar(); f.remove(); } }, 'Apagar') : null, h('i'), h('button.btn', { onclick: () => f.remove() }, 'Cancelar'), h('button.btn.primary', { onclick: salvar }, 'Salvar')));
    f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') salvar(); if (e.key === 'Escape') { e.stopPropagation(); f.remove(); } });
    hora.focus();
  };
  const abaAlarmes = () => {
    const prox = E.alarmes.filter((a) => a.on).map((a) => ({ a, t: proximo(a) })).sort((p, q) => p.t - q.t)[0], topo = h('p.rl-prox');
    const falta = () => { if (!prox) { topo.textContent = ''; return; } const m = Math.max(1, Math.round((prox.t - Date.now()) / 6e4)), d = Math.round((new Date(prox.t).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 864e5); topo.textContent = `Próximo: ${d ? (d === 1 ? 'amanhã' : new Date(prox.t).toLocaleDateString('pt-BR', { weekday: 'long' })) : 'hoje'} às ${hm(prox.t)}, em ${m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`}`; };
    const cartao = (a) => { const sw = h(`button.switch${a.on ? '.on' : ''}`, { 'aria-label': a.on ? 'Desligar' : 'Ligar' }), el = h(`div.rl-al${a.on ? '' : '.off'}`, { role: 'button' }, h('div', h('strong', a.hora), sw), h('span', [a.rotulo || 'Alarme', textoDias(a.dias), a.ate > Date.now() ? `adiado até ${hm(a.ate)}` : ''].filter(Boolean).join(', '))); sw.onclick = (e) => { e.stopPropagation(); a.on = !a.on; a.ate = 0; if (a.on) try { contexto(); } catch { /* sem áudio */ } guardar(); }; el.addEventListener('click', () => editarAlarme(a)); onContext(el, (e) => sys.showMenu([{ label: 'Editar…', action: () => editarAlarme(a) }, { label: 'Apagar Alarme', action: () => { E.alarmes = E.alarmes.filter((y) => y !== a); guardar(); } }], e.clientX, e.clientY)); return el; };
    corpo.replaceChildren(E.alarmes.length ? h('div.rl-rolar.cheio', topo, h('div.rl-als', E.alarmes.map(cartao)), h('p.rl-nota', 'Os alarmes tocam enquanto o Cais estiver aberto neste aparelho.')) : h('div.empty-state', { html: SINO }, h('b', 'Nenhum alarme'), h('span', 'Os alarmes tocam enquanto o Cais estiver aberto neste aparelho.'), h('button.btn.primary', { onclick: () => editarAlarme(), style: { marginTop: '8px' } }, 'Novo Alarme')));
    falta();
    const t = setInterval(falta, 10000);
    return () => clearInterval(t);
  };

  // ---------------------------------------------------------------- cronômetro
  const passou = () => E.cron.acum + (E.cron.ini ? Date.now() - E.cron.ini : 0), soma = () => E.cron.voltas.reduce((a, b) => a + b, 0);
  const acaoCron = { iniciar: () => { if (E.cron.ini) { E.cron.acum = passou(); E.cron.ini = 0; } else E.cron.ini = Date.now(); guardar(); }, volta: () => { if (E.cron.ini) E.cron.voltas.push(passou() - soma()); else E.cron = { ini: 0, acum: 0, voltas: [] }; guardar(); } };
  const abaCron = () => {
    const c = E.cron, tempo = h('div.rl-crono'), agora = h('td'), tot = h('td'), melhor = Math.min(...c.voltas), pior = Math.max(...c.voltas);
    const tabela = h('table.rl-voltas', h('tr', h('th', 'Volta'), h('th', 'Tempo'), h('th', 'Total')), passou() ? h('tr', h('td', c.voltas.length + 1), agora, tot) : null, [...c.voltas].map((v, i) => ({ v, i, t: c.voltas.slice(0, i + 1).reduce((a, b) => a + b, 0) })).reverse().map(({ v, i, t }) => h(`tr${c.voltas.length > 1 ? (v === melhor ? '.melhor' : v === pior ? '.pior' : '') : ''}`, h('td', i + 1), h('td', cronoTexto(v)), h('td', cronoTexto(t)))));
    corpo.replaceChildren(h('div.rl-cr', tempo, h('div.rl-botoes', h('button.rl-bola', { disabled: !passou(), onclick: acaoCron.volta }, c.ini ? 'Volta' : 'Zerar'), h(`button.rl-bola${c.ini ? '.para' : '.vai'}`, { onclick: acaoCron.iniciar }, c.ini ? 'Parar' : 'Iniciar')), h('div.rl-rolar', tabela)));
    const pintar = () => { const t = passou(); tempo.textContent = cronoTexto(t); agora.textContent = cronoTexto(t - soma()); tot.textContent = cronoTexto(t); if (E.cron.ini) raf = requestAnimationFrame(pintar); };
    pintar();
    return () => cancelAnimationFrame(raf);
  };

  // ---------------------------------------------------------------- timers
  const novo = { h: 0, m: 5, s: 0, rotulo: '' };
  const abaTimers = () => {
    const campo = (k, nome, max) => { const i = h('input', { type: 'text', inputMode: 'numeric', maxLength: 2, value: p2(novo[k]), 'aria-label': nome }); i.addEventListener('focus', () => i.select()); i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, ''); novo[k] = clamp(+i.value || 0, 0, max); if (i.value.length === 2) (i.closest('label').nextElementSibling?.nextElementSibling || i.closest('label').nextElementSibling)?.querySelector?.('input')?.focus(); }); i.addEventListener('blur', () => { i.value = p2(novo[k]); }); i.addEventListener('wheel', (e) => { e.preventDefault(); novo[k] = (novo[k] + (e.deltaY > 0 ? -1 : 1) + max + 1) % (max + 1); i.value = p2(novo[k]); }, { passive: false }); return h('label', i, h('small', nome)); };
    const comecar = () => { document.activeElement?.blur?.(); iniciarTimer(novo.h * 3600 + novo.m * 60 + novo.s, rot.value.trim(), som.value); }, rot = h('input.field', { placeholder: 'Nome (opcional)', value: novo.rotulo, spellcheck: false }), som = seletorSom(E.somTimer, (v) => { E.somTimer = v; guardar(false); });
    rot.addEventListener('input', () => { novo.rotulo = rot.value; });
    const form = h('div.rl-novo', h('div.rl-hms', campo('h', 'h', 23), h('b', ':'), campo('m', 'min', 59), h('b', ':'), campo('s', 's', 59)), h('div.rl-extra', rot, som, h('button.btn.primary', { onclick: comecar }, 'Iniciar')));
    form.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') comecar(); });
    const atalhos = h('div.rl-chips', [1, 3, 5, 10, 15, 30, 45, 60].map((m) => h('button', { onclick: () => iniciarTimer(m * 60) }, m === 60 ? '1 h' : `${m} min`)));
    const cartao = (t) => {
      const C = 2 * Math.PI * 46, el = h(`div.rl-tm${t.fim ? '' : '.pausa'}`, { html: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" class="f"/><circle cx="50" cy="50" r="46" class="v" stroke-dasharray="${C}" transform="rotate(-90 50 50)"/></svg>` }), texto = h('strong'), fim = h('small', { html: t.fim ? SINO : '' }, t.fim ? hm(t.fim) : 'Pausado');
      el.append(h('div.rl-tmx', h('span', t.rotulo || porExtenso(t.total)), texto, fim), h('div.rl-tmb', h('button', { html: glyph('close'), 'aria-label': 'Cancelar timer', onclick: () => { E.timers = E.timers.filter((x) => x !== t); guardar(); } }), h('button.laranja', { html: glyph(t.fim ? 'pause' : 'play'), 'aria-label': t.fim ? 'Pausar' : 'Continuar', onclick: () => { if (t.fim) { t.resta = Math.max(0, t.fim - Date.now()); t.fim = 0; } else t.fim = Date.now() + t.resta; guardar(); } })));
      el._bater = () => { const r = t.fim ? Math.max(0, t.fim - Date.now()) : t.resta; texto.textContent = relogioTexto(r); el.querySelector('.v').style.strokeDashoffset = C * (1 - r / (t.total * 1000)); };
      el._bater();
      return el;
    };
    const tms = h('div.rl-tms', E.timers.map(cartao));
    corpo.replaceChildren(h('div.rl-rolar.cheio', E.timers.length ? tms : null, form, atalhos, E.recentes.length ? [h('h4', 'Recentes'), h('div.rl-rec', E.recentes.map((r) => h('div', h('div', h('b', relogioTexto(r.total * 1000)), h('span', r.rotulo || porExtenso(r.total))), h('button', { html: glyph('play'), 'aria-label': 'Iniciar', onclick: () => iniciarTimer(r.total, r.rotulo) }))))] : null,
      apps.has('timer') ? h('p.rl-nota', 'Para blocos de foco com pausas (Pomodoro), use o app ', h('a', { role: 'button', onclick: () => abrirApp('timer') }, 'Timer'), '.') : null));
    const t = setInterval(() => tms.querySelectorAll('.rl-tm').forEach((x) => x._bater()), 200);
    return () => clearInterval(t);
  };

  const render = () => {
    if (!win.el.isConnected) return;
    const aberta = corpo.querySelector('.rl-folha'), topo = corpo.querySelector('.rl-rolar')?.scrollTop || 0;
    vivo?.();
    seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.a === atual));
    mais.style.visibility = atual === 'mundial' || atual === 'alarmes' ? '' : 'hidden';
    vivo = { mundial: abaMundial, alarmes: abaAlarmes, cronometro: abaCron, timers: abaTimers }[atual]();
    if (aberta && render.aba === atual) corpo.append(aberta);
    if (render.aba === atual && corpo.querySelector('.rl-rolar')) corpo.querySelector('.rl-rolar').scrollTop = topo;
    render.aba = atual;
  };
  ouvintes.add(render);
  const off = store.on('change', (k) => { if (k === 'relogioCidades' && atual === 'mundial') render(); });
  win.opts.onClose = () => { ouvintes.delete(render); off(); vivo?.(); };
  win.opts.onResize = () => corpo.parentElement && corpo.classList.toggle('estreita', win.w < 560);
  Object.assign(win.data, { ir, estado: () => ({ ...E, aba: atual }), tecla: (e) => { if (atual !== 'cronometro' || e.metaKey || e.ctrlKey || e.altKey) return false; if (e.key === ' ') acaoCron.iniciar(); else if (/^[lL]$/.test(e.key) && E.cron.ini) acaoCron.volta(); else if (/^[rR]$/.test(e.key) && !E.cron.ini) acaoCron.volta(); else return false; return true; },
    menus: () => ({ Arquivo: [{ label: 'Novo Alarme…', action: () => { ir('alarmes'); editarAlarme(); } }, { label: 'Adicionar Cidade…', action: () => { ir('mundial'); escolherCidade(); } }, { sep: true }, { label: 'Fechar Janela', shortcut: '⌥W', action: () => wm.close(win) }], Visualizar: [...ABAS.map(([id, l]) => ({ label: l, checked: atual === id, action: () => ir(id) })), { sep: true }, { label: win.state === 'fullscreen' ? 'Sair da Tela Cheia' : 'Entrar em Tela Cheia', shortcut: '⌃⌥F', action: () => wm.toggleFullscreen(win) }] }) });
  win.opts.onResize();
  render();
  return win;
}
addEventListener('keydown', (e) => { const w = wm.focused; if (w?.app !== APP || e.target.closest?.('input, textarea, select, button, [contenteditable]') || document.querySelector('.menu, .dg-fundo, .spotlight, .launchpad, .ql, .rl-folha')) return; if (w.data.tecla(e)) { e.preventDefault(); e.stopPropagation(); } });

registerIcon('relogio', () => { const d = new Date(), g = (a, r, w, cor) => `<path d="M50 50L${(50 + r * Math.sin(a)).toFixed(1)} ${(50 - r * Math.cos(a)).toFixed(1)}" stroke="${cor}" stroke-width="${w}" stroke-linecap="round"/>`; return tile('#3d4663', '#161a2b', `<circle cx="50" cy="50" r="33" fill="#f7f8fc"/>${Array.from({ length: 12 }, (_, i) => `<path d="M50 21v${i % 3 ? 3.5 : 7}" stroke="#5b6380" stroke-width="${i % 3 ? 1.8 : 3}" stroke-linecap="round" transform="rotate(${i * 30} 50 50)"/>`).join('')}${g(((d.getHours() % 12) + d.getMinutes() / 60) * (Math.PI / 6), 16, 4.6, '#1d2236')}${g(d.getMinutes() * (Math.PI / 30), 24, 3.4, '#1d2236')}<circle cx="50" cy="50" r="3.4" fill="#2dd4bf"/>`); });
const APP = { id: 'relogio', name: 'Relógio', single: true, launch, onReopen: (w, a) => a.aba && w.data.ir(a.aba), menus: (win) => win?.data.menus?.() || {} };
register(APP);
