// Servidor do Cais: entrega o app (arquivos estáticos), faz o pareamento tela ↔ celular (relay) e a ponte SSH.
// Não guarda nada: as salas existem só enquanto a tela está conectada (mais 2 minutos para reconectar).
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomInt, randomBytes, timingSafeEqual } from 'node:crypto';
import { StringDecoder } from 'node:string_decoder';
import { gzipSync } from 'node:zlib';
import { WebSocketServer } from 'ws';
import { Client as SSHClient } from 'ssh2';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), process.env.CAIS_PUBLIC || '..'));
const PORT = Number(process.env.PORT || 8080);
const SSH_KEY = process.env.CAIS_SSH_KEY || '';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const PRIVATE = /^(server|tools|node_modules)\/|^(Dockerfile|fly\.toml|package(-lock)?\.json|\.dockerignore)$/;

// ------------------------------------------------------------------ arquivos estáticos
const gzCache = new Map();
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname === '/api/ia') return ia(req, res);
    if (url.pathname === '/saude') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify({ ok: true, salas: rooms.size })); }
    let path = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    if (path.includes('..') || PRIVATE.test(path) || path.startsWith('.')) { res.writeHead(404); return res.end(); }
    let file = join(ROOT, path);
    let st = await stat(file).catch(() => null);
    if (st?.isDirectory()) { file = join(file, 'index.html'); st = await stat(file).catch(() => null); }
    if (!st) { file = join(ROOT, 'index.html'); st = await stat(file); }
    if (req.headers['if-modified-since'] && new Date(req.headers['if-modified-since']) >= new Date(st.mtime.toUTCString())) { res.writeHead(304); return res.end(); }
    let body = await readFile(file);
    const ext = extname(file);
    // Texto vai comprimido (as bibliotecas de escritório passam de 1 MB); guarda a versão comprimida por data.
    const extra = {};
    if (/gzip/.test(req.headers['accept-encoding'] || '') && ['.js', '.css', '.html', '.json', '.svg', '.webmanifest'].includes(ext) && body.length > 1024) {
      const key = `${file}|${st.mtimeMs}`;
      let gz = gzCache.get(key);
      if (!gz) { gz = gzipSync(body, { level: 9 }); gzCache.set(key, gz); }
      body = gz; extra['content-encoding'] = 'gzip'; extra.vary = 'accept-encoding';
    }
    res.writeHead(200, {
      ...extra,
      'content-type': TYPES[ext] || 'application/octet-stream',
      'cache-control': 'no-cache',
      'last-modified': st ? st.mtime.toUTCString() : new Date().toUTCString(),
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=(self), microphone=(self), geolocation=(self), display-capture=(self), fullscreen=(self)',
    });
    res.end(body);
  } catch (e) {
    res.writeHead(500); res.end('erro');
  }
});

// ------------------------------------------------------------------ IA (GLM, da Z.AI — modelos gratuitos)
// A chave fica só aqui (segredo ZAI_API_KEY no Fly). Texto vai ao GLM-4.7-Flash; foto (OCR) ou pedido gráfico (visual: true,
// como o BPMN) vai ao GLM-4.6V-Flash. O endereço do Cais é aberto, então há limite por pessoa e por dia.
const IA_URL = process.env.ZAI_URL || 'https://api.z.ai/api/paas/v4/chat/completions';
const IA_TEXTO = process.env.ZAI_MODELO_TEXTO || 'glm-4.7-flash', IA_VISAO = process.env.ZAI_MODELO_VISAO || 'glm-4.6v-flash';
const IA_POR_HORA = Number(process.env.IA_POR_HORA || 40), IA_POR_DIA = Number(process.env.IA_POR_DIA || 600);
const iaUso = new Map(); let iaDia = { d: '', n: 0 };
const corpo = (req, max) => new Promise((ok, erro) => { const p = []; let n = 0; req.on('data', (c) => { n += c.length; if (n > max) { erro(new Error('grande')); req.destroy(); } else p.push(c); }); req.on('end', () => ok(Buffer.concat(p))); req.on('error', erro); });
const responder = (res, cod, obj) => { res.writeHead(cod, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }); res.end(JSON.stringify(obj)); };
const chaveIA = () => (process.env.ZAI_API_KEY || process.env.caisapi || process.env.CAISAPI || '').trim();
async function ia(req, res) {
  if (req.method === 'GET') return responder(res, 200, { ligada: !!chaveIA() || !!process.env.IA_TESTE });
  if (req.method !== 'POST') return responder(res, 405, { erro: 'use POST' });
  const chave = chaveIA();
  if (!chave && !process.env.IA_TESTE) return responder(res, 503, { erro: 'A IA ainda não foi ligada neste servidor.' });
  const ip = String(req.headers['fly-client-ip'] || req.socket.remoteAddress), agora = Date.now(), hoje = new Date().toISOString().slice(0, 10);
  const u = (iaUso.get(ip) || []).filter((t) => agora - t < 3600e3);
  if (iaDia.d !== hoje) iaDia = { d: hoje, n: 0 };
  if (u.length >= IA_POR_HORA || iaDia.n >= IA_POR_DIA) return responder(res, 429, { erro: 'Muitos pedidos à IA agora. Tente de novo mais tarde.' });
  let p;
  try { p = JSON.parse((await corpo(req, 9e6)).toString('utf8')); } catch { return responder(res, 413, { erro: 'Pedido grande demais ou inválido (imagem até uns 5 MB).' }); }
  if (typeof p.texto !== 'string' || !p.texto.trim() || p.texto.length > 200000) return responder(res, 400, { erro: 'Pedido vazio ou longo demais.' });
  u.push(agora); iaUso.set(ip, u); iaDia.n++;
  const foto = p.imagem?.dados && /^image\/(png|jpe?g|webp)$/.test(p.imagem.tipo || '') ? p.imagem : null;
  const modelo = foto || p.visual ? IA_VISAO : IA_TEXTO;
  if (process.env.IA_TESTE) return responder(res, 200, { texto: process.env.IA_TESTE === 'eco' ? p.exemplo || '{}' : process.env.IA_TESTE, modelo }); // só em teste local
  const json = p.json !== false;
  const sistema = [p.sistema ? String(p.sistema).slice(0, 100000) : '', json ? 'Responda só com um objeto JSON válido, sem texto antes ou depois e sem cercas de código.' : ''].filter(Boolean).join('\n\n');
  const conteudo = foto ? [{ type: 'image_url', image_url: { url: `data:${foto.tipo};base64,${foto.dados}` } }, { type: 'text', text: p.texto }] : p.texto;
  const corpoPedido = (extra = '') => JSON.stringify({
    model: modelo,
    messages: [...(sistema ? [{ role: 'system', content: sistema + extra }] : []), { role: 'user', content: conteudo }],
    temperature: extra ? 0.2 : 0.4,
    thinking: { type: 'disabled' },
    ...(json && modelo === IA_TEXTO ? { response_format: { type: 'json_object' } } : {}),
  });
  // O modelo de imagem não tem modo JSON e às vezes erra uma vírgula: confere aqui e pede de novo, em vez de mandar JSON quebrado ao app.
  const jsonValido = (t) => {
    const s = String(t).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
    for (const c of [s, s.slice(s.search(/[[{]/), Math.max(s.lastIndexOf('}'), s.lastIndexOf(']')) + 1)]) { try { JSON.parse(c); return c; } catch { /* tenta o próximo */ } }
    return null;
  };
  let ultimo = '', extra = '';
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    try {
      const r = await fetch(IA_URL, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${chave}`, 'accept-language': 'pt-BR,pt' }, body: corpoPedido(extra), signal: AbortSignal.timeout(150000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { ultimo = j.error?.message || `erro ${r.status}`; if (r.status !== 429 && r.status < 500) break; await new Promise((ok) => setTimeout(ok, 2500)); continue; }
      const c = j.choices?.[0];
      const texto = typeof c?.message?.content === 'string' ? c.message.content : (c?.message?.content || []).map((x) => x.text || '').join('');
      if (!texto?.trim()) { ultimo = c?.finish_reason === 'sensitive' ? 'A IA recusou o pedido.' : 'A IA não respondeu.'; continue; }
      if (!json) return responder(res, 200, { texto, modelo });
      const limpo = jsonValido(texto);
      if (limpo) return responder(res, 200, { texto: limpo, modelo });
      ultimo = 'a IA devolveu dados num formato inválido';
      extra = '\n\nATENÇÃO: a resposta anterior veio com JSON inválido. Confira vírgulas, aspas e chaves antes de responder.';
    } catch (e) { ultimo = e.name === 'TimeoutError' ? 'A IA demorou demais.' : e.message; }
  }
  console.warn('IA falhou:', modelo, ultimo);
  return responder(res, 502, { erro: `A IA não conseguiu responder: ${ultimo}` });
}

// ------------------------------------------------------------------ relay (pareamento por código)
// Sala: { code, secret, display: ws|null, peers: Map(id -> {ws, role, name}), goneAt }
const rooms = new Map();
const attempts = new Map(); // ip -> { n, t }
const newCode = () => { let c; do c = String(randomInt(0, 1e8)).padStart(8, '0'); while (rooms.has(c)); return c; };
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const ipOf = (req) => (req.headers['fly-client-ip'] || req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').toString().split(',')[0].trim();
const sameSecret = (a, b) => { try { return a && b && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b)); } catch { return false; } };

function tooMany(ip) {
  const now = Date.now();
  const a = attempts.get(ip) || { n: 0, t: now };
  if (now - a.t > 60_000) { a.n = 0; a.t = now; }
  a.n++;
  attempts.set(ip, a);
  return a.n > 12;
}

const relayWss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
relayWss.on('connection', (ws, req) => {
  const ip = ipOf(req);
  let me = null; // { room, role, id }
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'ping') return send(ws, { t: 'pong' });
    if (!me) {
      if (m.t !== 'hello') return;
      if (m.role === 'display') {
        let room = m.code && rooms.get(m.code);
        if (room && !sameSecret(room.secret, m.secret)) { room = null; if (rooms.has(m.code)) send(ws, { t: 'error', reason: 'code-taken' }); }
        if (!room) {
          const code = m.code && !rooms.has(m.code) && /^\d{8}$/.test(m.code) && m.secret ? m.code : newCode();
          room = { code, secret: code === m.code ? m.secret : randomBytes(16).toString('hex'), display: null, peers: new Map(), name: '' };
          rooms.set(code, room);
        }
        if (room.display && room.display !== ws) { send(room.display, { t: 'error', reason: 'replaced' }); try { room.display.close(); } catch {} }
        room.display = ws; room.goneAt = 0; room.name = String(m.name || 'Tela').slice(0, 40);
        me = { room, role: 'display' };
        send(ws, { t: 'welcome', code: room.code, secret: room.secret });
        for (const [id, p] of room.peers) { send(ws, { t: 'peer-join', id, role: p.role, name: p.name }); send(p.ws, { t: 'display-back' }); }
        return;
      }
      if (m.role === 'controller' || m.role === 'viewer') {
        if (tooMany(ip)) return send(ws, { t: 'error', reason: 'rate' });
        const room = rooms.get(String(m.code || ''));
        if (!room) return send(ws, { t: 'error', reason: 'no-room' });
        attempts.delete(ip);
        const id = randomBytes(6).toString('hex');
        room.peers.set(id, { ws, role: m.role, name: String(m.name || '').slice(0, 40) });
        me = { room, role: m.role, id };
        send(ws, { t: 'welcome', id, displayName: room.name });
        send(room.display, { t: 'peer-join', id, role: m.role, name: m.name });
        if (!room.display) send(ws, { t: 'display-gone' });
        return;
      }
      return;
    }
    // Encaminhamento
    const { room } = me;
    if (me.role === 'display') {
      const msg = { ...m }; const to = msg.to; delete msg.to;
      if (to === '*') for (const p of room.peers.values()) send(p.ws, msg);
      else if (to) send(room.peers.get(to)?.ws, msg);
    } else {
      send(room.display, { ...m, from: me.id });
    }
  });
  ws.on('close', () => {
    if (!me) return;
    const { room } = me;
    if (me.role === 'display') {
      if (room.display !== ws) return;
      room.display = null; room.goneAt = Date.now();
      for (const p of room.peers.values()) send(p.ws, { t: 'display-gone' });
    } else {
      room.peers.delete(me.id);
      send(room.display, { t: 'peer-leave', id: me.id });
    }
  });
});
// Salas sem tela por mais de 2 minutos somem.
setInterval(() => {
  const now = Date.now();
  for (const [code, r] of rooms) if (!r.display && r.goneAt && now - r.goneAt > 120_000) { for (const p of r.peers.values()) try { p.ws.close(); } catch {} rooms.delete(code); }
  for (const [ip, a] of attempts) if (now - a.t > 120_000) attempts.delete(ip);
}, 30_000);

// ------------------------------------------------------------------ ponte SSH
const sshWss = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 });
sshWss.on('connection', (ws) => {
  let conn = null, stream = null;
  const out = (m) => send(ws, m);
  ws.on('message', (raw) => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m.t === 'connect' && !conn) {
      if (!SSH_KEY) return out({ t: 'error', message: 'O Terminal SSH está desligado neste servidor (falta definir CAIS_SSH_KEY).' });
      if (!sameSecret(String(m.key || ''), SSH_KEY)) return out({ t: 'error', message: 'Chave de acesso do servidor errada.' });
      const host = String(m.host || '').trim();
      if (!host) return out({ t: 'error', message: 'Informe o servidor.' });
      conn = new SSHClient();
      const dec = new StringDecoder('utf8');
      conn.on('ready', () => {
        conn.shell({ term: 'xterm-256color', cols: m.cols || 80, rows: m.rows || 24 }, (err, s) => {
          if (err) return out({ t: 'error', message: err.message });
          stream = s;
          out({ t: 'ready' });
          s.on('data', (d) => out({ t: 'data', d: dec.write(d) }));
          s.stderr?.on('data', (d) => out({ t: 'data', d: d.toString('utf8') }));
          s.on('close', () => { out({ t: 'closed' }); conn.end(); });
        });
      });
      conn.on('error', (e) => out({ t: 'error', message: traduz(e) }));
      conn.on('close', () => { try { ws.close(); } catch {} });
      try {
        conn.connect({ host, port: Number(m.port) || 22, username: String(m.username || ''), password: m.password, privateKey: m.privateKey, passphrase: m.passphrase, readyTimeout: 15000, keepaliveInterval: 20000, tryKeyboard: true });
        conn.on('keyboard-interactive', (_n, _i, _l, prompts, finish) => finish(prompts.map(() => m.password || '')));
      } catch (e) { out({ t: 'error', message: traduz(e) }); }
    } else if (m.t === 'data') stream?.write(m.d);
    else if (m.t === 'resize') stream?.setWindow(m.rows, m.cols, 0, 0);
  });
  ws.on('close', () => { try { conn?.end(); } catch {} });
});
function traduz(e) {
  const s = String(e?.message || e);
  if (/authentication/i.test(s)) return 'Usuário, senha ou chave não aceitos pelo servidor.';
  if (/ENOTFOUND|getaddrinfo/i.test(s)) return 'Servidor não encontrado. Confira o endereço.';
  if (/ECONNREFUSED/i.test(s)) return 'O servidor recusou a conexão (porta fechada?).';
  if (/Timed out|ETIMEDOUT/i.test(s)) return 'O servidor não respondeu a tempo.';
  if (/privateKey|parse/i.test(s)) return 'Não foi possível ler a chave privada.';
  return s;
}

server.on('upgrade', (req, sock, head) => {
  const p = new URL(req.url, 'http://x').pathname;
  if (p === '/relay') relayWss.handleUpgrade(req, sock, head, (ws) => relayWss.emit('connection', ws, req));
  else if (p === '/ssh') sshWss.handleUpgrade(req, sock, head, (ws) => sshWss.emit('connection', ws, req));
  else sock.destroy();
});

server.listen(PORT, '0.0.0.0', () => console.log(`Cais no ar na porta ${PORT} (arquivos de ${ROOT})${SSH_KEY ? ', SSH ligado' : ', SSH desligado'}`));
