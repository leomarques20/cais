// Conexão com o servidor do Cais (pareamento, controle e sinalização), com reconexão automática.
import { Emitter } from './util.js';

/**
 * Versão sem servidor (a do GitHub Pages): pareamento, controle pelo celular e Terminal SSH ficam desligados,
 * e a IA vai direto à Z.AI com a chave guardada neste aparelho. Para testar em casa: ?semservidor no endereço.
 */
if (new URLSearchParams(location.search).has('semservidor')) sessionStorage.setItem('cais.semServidor', '1');
export const semServidor = /\.github\.io$/i.test(location.hostname) || sessionStorage.getItem('cais.semServidor') === '1';
export const serverAvailable = () => !semServidor && (location.protocol === 'https:' || location.protocol === 'http:');
/** Explicação curta para as funções que precisam do servidor. */
export const SEM_SERVIDOR_TEXTO = 'Esta versão do Cais funciona sem servidor. O controle pelo celular, a transmissão de tela e o Terminal SSH precisam de um servidor e não estão disponíveis aqui.';
const wsUrl = (path) => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${path}`;

export class Relay extends Emitter {
  constructor(hello) {
    super();
    this.hello = hello;
    this.open = false;
    this.closed = false;
    this.retry = 0;
    this.connect();
  }
  connect() {
    if (this.closed) return;
    let ws;
    try { ws = new WebSocket(wsUrl('/relay')); } catch { return this.later(); }
    this.ws = ws;
    ws.onopen = () => { this.open = true; this.retry = 0; this.sendRaw({ t: 'hello', ...this.hello() }); this.emit('open'); this.ping = setInterval(() => this.sendRaw({ t: 'ping' }), 20000); };
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'pong') return; this.emit('msg', m); this.emit(m.t, m); };
    ws.onclose = () => { clearInterval(this.ping); const was = this.open; this.open = false; if (was) this.emit('close'); this.later(); };
    ws.onerror = () => {};
  }
  later() { if (this.closed) return; clearTimeout(this.t); this.t = setTimeout(() => this.connect(), Math.min(8000, 500 * 2 ** this.retry++)); }
  sendRaw(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  send(m) { this.sendRaw(m); }
  close() { this.closed = true; clearTimeout(this.t); clearInterval(this.ping); try { this.ws?.close(); } catch {} }
}

export const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
