// Assistir (e controlar) outro Cais que está transmitindo a tela.
import { h } from './util.js';
import { Relay, ICE } from './net.js';

/** Cria a área de vídeo conectada ao Cais do código dado. Devolve { el, close }. */
export function createViewer(code, { onStatus = () => {} } = {}) {
  const video = h('video.vw-video', { autoplay: true, playsinline: true, muted: true });
  const msg = h('div.vw-msg', 'Conectando…');
  const el = h('div.vw', video, msg);
  let pc = null, controlling = true;
  const relay = new Relay(() => ({ role: 'viewer', code, name: 'Navegador' }));
  const status = (t) => { msg.textContent = t; msg.hidden = !t; onStatus(t); };
  relay.on('welcome', () => { status('Pedindo a imagem…'); relay.send({ t: 'want-stream' }); });
  relay.on('error', (m) => status(m.reason === 'no-room' ? 'Nenhum Cais com esse código. Confira os 8 dígitos.' : 'Não foi possível conectar.'));
  relay.on('no-stream', () => status('Esse Cais ainda não está transmitindo. Lá, abra Compartilhamento › Transmitir esta tela.'));
  relay.on('stream-ended', () => { status('A transmissão terminou.'); pc?.close(); pc = null; });
  relay.on('state', (m) => { if (m.sharing && !pc) relay.send({ t: 'want-stream' }); });
  relay.on('display-gone', () => status('O outro Cais saiu. Esperando ele voltar…'));
  relay.on('display-back', () => relay.send({ t: 'want-stream' }));
  relay.on('signal', async (m) => {
    const d = m.data;
    if (d.sdp?.type === 'offer') {
      pc?.close();
      pc = new RTCPeerConnection(ICE);
      pc.ontrack = (e) => { video.srcObject = e.streams[0]; status(''); video.muted = false; video.play().catch(() => { video.muted = true; video.play(); }); };
      pc.onicecandidate = (e) => e.candidate && relay.send({ t: 'signal', data: { candidate: e.candidate } });
      pc.onconnectionstatechange = () => { if (pc?.connectionState === 'failed') status('A conexão de vídeo falhou (rede bloqueada).'); };
      await pc.setRemoteDescription(d.sdp);
      await pc.setLocalDescription(await pc.createAnswer());
      relay.send({ t: 'signal', data: { sdp: pc.localDescription } });
    } else if (d.candidate && pc) await pc.addIceCandidate(d.candidate).catch(() => {});
  });

  // Controle: o ponteiro sobre a imagem vira o ponteiro do outro Cais.
  const frac = (e) => {
    const r = video.getBoundingClientRect();
    const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
    const k = Math.min(r.width / vw, r.height / vh), w = vw * k, hh = vh * k;
    const x = (e.clientX - r.left - (r.width - w) / 2) / w, y = (e.clientY - r.top - (r.height - hh) / 2) / hh;
    return { x, y, inside: x >= 0 && x <= 1 && y >= 0 && y <= 1 };
  };
  video.addEventListener('pointermove', (e) => { if (!controlling) return; const p = frac(e); if (p.inside) relay.send({ t: 'abs', x: p.x, y: p.y }); });
  video.addEventListener('pointerdown', (e) => { if (!controlling) return; e.preventDefault(); video.focus?.(); const p = frac(e); if (!p.inside) return; relay.send({ t: 'abs', x: p.x, y: p.y }); relay.send({ t: 'down', b: e.button === 2 ? 2 : 0 }); });
  video.addEventListener('pointerup', (e) => { if (!controlling) return; relay.send({ t: 'up', b: e.button === 2 ? 2 : 0 }); });
  video.addEventListener('contextmenu', (e) => e.preventDefault());
  video.addEventListener('wheel', (e) => { if (!controlling) return; e.preventDefault(); relay.send({ t: 'scroll', dx: -e.deltaX / 2.2, dy: -e.deltaY / 2.2 }); }, { passive: false });
  video.tabIndex = 0;
  video.addEventListener('keydown', (e) => {
    if (!controlling) return;
    e.preventDefault(); e.stopPropagation();
    const mods = (e.shiftKey ? 1 : 0) | (e.ctrlKey ? 2 : 0) | (e.altKey ? 4 : 0) | (e.metaKey ? 8 : 0);
    if (e.key.length === 1 && !(mods & 14)) relay.send({ t: 'text', text: e.key });
    else relay.send({ t: 'key', key: e.key, code: e.code, mods });
  });
  return { el, close: () => { pc?.close(); relay.close(); }, setControl: (v) => (controlling = v) };
}
