// Terminal SSH: conecta a servidores SSH pelo servidor do Cais (o navegador não abre SSH sozinho).
import { h, uid } from '../util.js';
import { wm } from '../wm.js';
import { store, appData } from '../store.js';
import { register, sys, launch } from '../core.js';
import { appIcon, glyph } from '../icons.js';
import { serverAvailable, semServidor, SEM_SERVIDOR_TEXTO } from '../net.js';

let xtermReady = null;
function loadXterm() {
  if (xtermReady) return xtermReady;
  xtermReady = new Promise((ok, fail) => {
    document.head.append(h('link', { rel: 'stylesheet', href: 'vendor/xterm.css' }));
    const s1 = h('script', { src: 'vendor/xterm.js' });
    s1.onload = () => { const s2 = h('script', { src: 'vendor/addon-fit.js' }); s2.onload = ok; s2.onerror = fail; document.head.append(s2); };
    s1.onerror = fail;
    document.head.append(s1);
  });
  return xtermReady;
}

const servers = () => appData.get('ssh-servidores', []);
const keys = () => appData.get('ssh-chaves', []);

const SEQ = { Enter: '\r', Backspace: '\x7f', Tab: '\t', Escape: '\x1b', ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D', Home: '\x1b[H', End: '\x1b[F', Delete: '\x1b[3~', PageUp: '\x1b[5~', PageDown: '\x1b[6~' };

register({ id: 'terminal', name: 'Terminal SSH', launch() {
  const back = h('button.tb-btn', { html: glyph('back'), title: 'Servidores', hidden: true });
  const keysB = h('button.tb-btn', { html: glyph('key') }, 'Chaves');
  const addB = h('button.btn.primary', { style: { marginLeft: '6px' } }, '+ Novo Servidor');
  const body = h('div.tm');
  const win = wm.open({ app: this, title: 'Terminal SSH', width: 760, height: 480, tall: true, toolbar: h('div', { style: { display: 'flex', alignItems: 'center', gap: '4px', flex: 1 } }, back, h('div', { style: { flex: 1 } }), keysB, addB), content: body, noScroll: true,
    onClose: () => session?.close() });
  win.titleEl.style.marginLeft = '0';
  let session = null;

  const list = () => {
    back.hidden = true; addB.hidden = false; keysB.hidden = false;
    win.setTitle('Terminal SSH');
    const ss = servers();
    if (!serverAvailable()) { body.replaceChildren(h('div.empty-state', { html: glyph('key') }, h('b', 'Precisa do servidor do Cais'), semServidor ? SEM_SERVIDOR_TEXTO : 'Abra o Cais pelo endereço publicado (https://…).')); return; }
    if (!ss.length) { body.replaceChildren(h('div.empty-state', { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M7 10l3 2.5L7 15M12 15h5"/></svg>' }, h('b', 'Nenhum Servidor'), h('button.btn.primary', { onclick: () => form(), style: { marginTop: '8px' } }, '+ Novo Servidor'))); return; }
    body.replaceChildren(h('div.tm-list', ...ss.map((s) => {
      const card = h('div.tm-card', h('div.tm-card-ic', { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 10l3 2.5L7 15M12 15h5"/></svg>' }),
        h('div', h('b', s.name || s.host), h('small', `${s.user}@${s.host}:${s.port}`)));
      card.onclick = () => connect(s);
      card.oncontextmenu = (e) => { e.preventDefault(); sys.showMenu([{ label: 'Conectar', action: () => connect(s) }, { label: 'Editar…', action: () => form(s) }, { sep: true }, { label: 'Apagar', action: () => { appData.set('ssh-servidores', servers().filter((x) => x.id !== s.id)); list(); } }], e.clientX, e.clientY); };
      return card;
    })), h('p.st-note', { style: { padding: '0 18px' } }, 'Clique direito (ou toque longo) para editar. A conexão sai do servidor do Cais, então só alcança servidores públicos.'));
  };

  const form = (s = {}) => {
    const f = { name: h('input.field', { placeholder: 'Nome', value: s.name || '' }), host: h('input.field', { placeholder: 'Servidor (ex.: exemplo.com)', value: s.host || '' }), port: h('input.field', { value: s.port || 22, inputmode: 'numeric', style: { width: '70px' } }),
      user: h('input.field', { placeholder: 'Nome de usuário', value: s.user || '' }), pass: h('input.field', { type: 'password', placeholder: 'Senha', value: s.pass || '' }) };
    let auth = s.auth || 'senha';
    const keySel = h('select.field', h('option', { value: '' }, 'Escolha uma chave…'), ...keys().map((k) => h('option', { value: k.id, selected: s.keyId === k.id }, k.name)));
    const savePass = h(`button.switch${s.pass ? '.on' : ''}`);
    savePass.onclick = () => savePass.classList.toggle('on');
    const authSeg = h('div.segmented', ...[['senha', 'Senha'], ['chave', 'Chave']].map(([v, l]) => { const b = h(`button${auth === v ? '.on' : ''}`, l); b.onclick = () => { auth = v; authSeg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); f.pass.hidden = v !== 'senha'; keySel.hidden = v !== 'chave'; passRow.hidden = v !== 'senha'; }; return b; }));
    const passRow = h('label.tm-row', 'Salvar senha neste aparelho', savePass);
    f.pass.hidden = auth !== 'senha'; keySel.hidden = auth !== 'chave'; passRow.hidden = auth !== 'senha';
    const build = () => ({ id: s.id || uid(), name: f.name.value.trim(), host: f.host.value.trim(), port: Number(f.port.value) || 22, user: f.user.value.trim(), auth, keyId: keySel.value, pass: savePass.classList.contains('on') ? f.pass.value : '' });
    const save = () => { const v = build(); if (!v.host || !v.user) return null; const l = servers().filter((x) => x.id !== v.id); l.push(v); appData.set('ssh-servidores', l); return v; };
    const dlg = h('div.tm-form', h('h3', s.id ? 'Editar Servidor' : 'Novo Servidor'), f.name, h('div.tm-two', f.host, f.port), f.user, authSeg, f.pass, keySel, passRow,
      h('p.st-note', 'Senhas e chaves ficam só neste aparelho, dentro do navegador. Sem “Salvar senha”, o Cais pede a senha a cada conexão.'),
      h('div.tm-actions', h('button.btn', { onclick: list }, 'Cancelar'), h('button.btn', { onclick: () => { if (save()) list(); } }, 'Salvar'), h('button.btn.primary', { onclick: () => { const v = save(); if (v) connect(v, f.pass.value); } }, 'Conectar')));
    body.replaceChildren(dlg);
    back.hidden = false; back.onclick = list; addB.hidden = true; keysB.hidden = true;
  };

  const keyManager = () => {
    const name = h('input.field', { placeholder: 'Nome da chave' });
    const pem = h('textarea.field.tm-pem', { placeholder: '-----BEGIN OPENSSH PRIVATE KEY-----\n…', spellcheck: false });
    const draw = () => body.replaceChildren(h('div.tm-form', h('h3', 'Chaves SSH'),
      ...keys().map((k) => h('div.tm-row', h('span', { html: glyph('key'), style: { width: '16px' } }), k.name, h('button.btn', { onclick: () => { appData.set('ssh-chaves', keys().filter((x) => x.id !== k.id)); draw(); } }, 'Apagar'))),
      h('p.st-note', 'Cole uma chave privada (OpenSSH ou PEM). Ela fica só neste aparelho e é enviada ao servidor do Cais apenas na hora de conectar.'),
      name, pem, h('div.tm-actions', h('button.btn', { onclick: list }, 'Voltar'), h('button.btn.primary', { onclick: () => { if (!pem.value.trim()) return; appData.set('ssh-chaves', [...keys(), { id: uid(), name: name.value.trim() || 'Chave', pem: pem.value.trim() }]); name.value = pem.value = ''; draw(); } }, 'Adicionar chave'))));
    back.hidden = false; back.onclick = list; addB.hidden = true; keysB.hidden = true;
    draw();
  };

  const connect = async (s, typedPass) => {
    let pass = typedPass || s.pass;
    if (s.auth === 'senha' && !pass) { pass = await sys.dialogo({ titulo: 'Senha do servidor', texto: `${s.user}@${s.host}`, icone: appIcon('terminal'), campo: { tipo: 'password', dica: 'Senha' }, botoes: [{ label: 'Cancelar', valor: null }, { label: 'Conectar', valor: true, padrao: true }] }); if (pass == null) return; }
    const key = s.auth === 'chave' ? keys().find((k) => k.id === s.keyId)?.pem : undefined;
    if (s.auth === 'chave' && !key) return sys.notify('Terminal SSH', 'Escolha uma chave nos dados do servidor.', 'terminal');
    back.hidden = false; addB.hidden = true; keysB.hidden = true;
    back.onclick = () => { session?.close(); session = null; list(); };
    win.setTitle(`${s.user}@${s.host}`);
    const host = h('div.tm-term', { 'data-remote-input': '' });
    body.replaceChildren(host);
    try { await loadXterm(); } catch { body.replaceChildren(h('div.empty-state', h('b', 'Não foi possível carregar o terminal.'))); return; }
    const term = new window.Terminal({ cursorBlink: true, fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace', fontSize: 13, theme: { background: '#1e1e1e', foreground: '#e5e5e5', cursor: '#e5e5e5', selectionBackground: '#3a5a8a' }, allowProposedApi: true });
    const fit = new window.FitAddon.FitAddon();
    term.loadAddon(fit);
    term.open(host);
    setTimeout(() => fit.fit(), 30);
    term.writeln(`\x1b[90mConectando a ${s.user}@${s.host}:${s.port}…\x1b[0m`);
    const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ssh`);
    session = { close: () => { try { ws.close(); } catch {} term.dispose(); } };
    ws.onopen = () => ws.send(JSON.stringify({ t: 'connect', key: store.get('sshKey'), host: s.host, port: s.port, username: s.user, password: s.auth === 'senha' ? pass : undefined, privateKey: key, cols: term.cols, rows: term.rows }));
    ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.t === 'data') term.write(m.d);
      else if (m.t === 'ready') term.focus();
      else if (m.t === 'error') term.writeln(`\r\n\x1b[31m${m.message}\x1b[0m${/chave de acesso/i.test(m.message) ? '\r\n\x1b[90mDefina a chave em Ajustes › Terminal SSH.\x1b[0m' : ''}`);
      else if (m.t === 'closed') term.writeln('\r\n\x1b[90m[Conexão encerrada]\x1b[0m');
    };
    ws.onclose = () => term.writeln('\r\n\x1b[90m[Desconectado]\x1b[0m');
    term.onData((d) => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'data', d })));
    term.onResize(({ cols, rows }) => ws.readyState === 1 && ws.send(JSON.stringify({ t: 'resize', cols, rows })));
    win.opts.onResize = () => setTimeout(() => { try { fit.fit(); } catch {} }, 20);
    // Entrada vinda do controle pelo celular
    host.__caisFocus = () => term.focus();
    host.__caisInput = (ev) => {
      if (ws.readyState !== 1) return;
      if (ev.type === 'text') return ws.send(JSON.stringify({ t: 'data', d: ev.text }));
      const ctrl = ev.mods & 2;
      let d = SEQ[ev.key];
      if (!d && ctrl && ev.key.length === 1) d = String.fromCharCode(ev.key.toUpperCase().charCodeAt(0) & 31);
      if (d) ws.send(JSON.stringify({ t: 'data', d }));
    };
  };

  addB.onclick = () => form();
  keysB.onclick = keyManager;
  list();
  return win;
} });
