// Apps pequenos do Cais.
import { painelSalvar, painelAbrir, salvarArquivo, salvarCaptura } from '../aparelho.js';
import { h, uid, fmtDate, fmtBytes, onDoubleTap, pickFiles, download } from '../util.js';
import { botaoAirPlay, PASSOS as AIRPLAY_PASSOS } from '../airplay.js';
import { wm } from '../wm.js';
import { store, appData } from '../store.js';
import { vfs, DIRS, kindOf, name as baseName, parent } from '../vfs.js';
import { register, launch as launchApp, sys, openPath } from '../core.js';
import { appIcon, glyph, LOGO } from '../icons.js';
import { btnSalvar, ico } from './escritorio/comum.js';

const focusedIs = (win) => wm.focused === win;

// ================================================================= Launchpad e Busca (atalhos do Dock)
register({ id: 'launchpad', name: 'Launchpad', action: () => sys.launchpad(), launchpad: false });
register({ id: 'busca', name: 'Busca Inteligente', action: () => sys.spotlight(), launchpad: false });

// ================================================================= Notas
register({ id: 'notas', name: 'Notas', single: true, launch() {
  let notes = appData.get('notas', [{ id: uid(), text: 'Bem-vindo às Notas\nAs notas ficam salvas neste aparelho.', t: Date.now() }]);
  let cur = notes[0]?.id;
  const list = h('div.nt-list');
  const ta = h('textarea.nt-text', { spellcheck: true, placeholder: 'Escreva aqui…' });
  const search = h('input.field', { placeholder: 'Buscar', type: 'search', style: { width: '160px' } });
  const add = h('button.tb-btn', { html: glyph('pencil'), title: 'Nova nota' });
  const del = h('button.tb-btn', { html: glyph('trash'), title: 'Apagar nota' });
  const arq = h('button.tb-btn', { html: ico('<path d="M4 4h9.5L16 6.5V16H4z"/><path d="M7 4v4h5.5V4M7 16v-4.5h6V16"/>'), title: 'Salvar nota em arquivo' });
  const win = wm.open({ app: this, title: 'Notas', width: 760, height: 480, tall: true, toolbar: h('div', { style: { display: 'flex', gap: '4px', marginLeft: 'auto', alignItems: 'center' } }, arq, del, add, search),
    content: h('div.nt', h('div.sidebar.nt-side', list), h('div.nt-main', h('div.nt-date'), ta)), noScroll: true });
  const save = () => appData.set('notas', notes);
  const title = (n) => (n.text.split('\n')[0] || 'Nova nota').slice(0, 60);
  const render = () => {
    const q = search.value.toLowerCase();
    notes.sort((a, b) => b.t - a.t);
    list.replaceChildren(...notes.filter((n) => !q || n.text.toLowerCase().includes(q)).map((n) => {
      const it = h(`div.nt-item${n.id === cur ? '.sel' : ''}`, h('b', title(n)), h('span', `${new Date(n.t).toLocaleDateString('pt-BR')}  ${n.text.split('\n').slice(1).join(' ').slice(0, 50)}`));
      it.onclick = () => { cur = n.id; render(); };
      return it;
    }));
    const n = notes.find((x) => x.id === cur);
    ta.disabled = !n; ta.value = n?.text || '';
    win.el.querySelector('.nt-date').textContent = n ? fmtDate(n.t) : '';
  };
  ta.oninput = () => { const n = notes.find((x) => x.id === cur); if (!n) return; n.text = ta.value; n.t = Date.now(); save(); const it = list.querySelector('.sel'); if (it) it.firstChild.textContent = title(n); };
  add.onclick = () => { const n = { id: uid(), text: '', t: Date.now() }; notes.unshift(n); cur = n.id; save(); render(); ta.focus(); };
  del.onclick = () => { if (!cur) return; notes = notes.filter((n) => n.id !== cur); cur = notes[0]?.id; save(); render(); };
  // As notas se guardam sozinhas; aqui a nota aberta vira um arquivo de texto, pela mesma janela de salvar dos outros apps.
  const emArquivo = () => { const n = notes.find((x) => x.id === cur); if (n) salvarArquivo(new Blob([n.text], { type: 'text/plain' }), `${title(n).replace(/[/\\:]/g, '-')}.txt`, { modo: 'copia', win }); };
  arq.onclick = emArquivo; win.data.arquivo = emArquivo;
  ta.addEventListener('keydown', (e) => { if ((e.metaKey || e.altKey || e.ctrlKey) && e.code === 'KeyS') { e.preventDefault(); emArquivo(); } });
  win.data.nova = add.onclick; win.data.apagar = del.onclick;
  search.oninput = render;
  render();
  return win;
}, menus: (win) => ({ Arquivo: [
  { label: 'Nova Nota', shortcut: '⌥N', disabled: !win, action: () => win.data.nova() },
  { label: 'Salvar Nota em Arquivo…', shortcut: '⌥S', disabled: !win, action: () => win.data.arquivo() },
  { label: 'Apagar Nota', disabled: !win, action: () => win.data.apagar() },
  { sep: true },
  { label: 'Fechar Janela', shortcut: '⌥W', disabled: !win, action: () => wm.close(win) },
] }) });

// ================================================================= Calendário
register({ id: 'calendario', name: 'Calendário', single: true, launch() {
  let ref = new Date(); ref.setDate(1);
  const events = appData.get('eventos', {});
  const head = h('div.cal-head');
  const grid = h('div.cal-grid');
  const prev = h('button.tb-btn', { html: glyph('back') }), next = h('button.tb-btn', { html: glyph('forward') }), today = h('button.btn', 'Hoje');
  const win = wm.open({ app: this, title: 'Calendário', width: 780, height: 560, tall: true, toolbar: h('div', { style: { display: 'flex', gap: '6px', alignItems: 'center', marginLeft: 'auto' } }, prev, today, next), content: h('div.cal', head, grid), noScroll: true });
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; // data local (toISOString virava o dia depois das 21h)
  const render = () => {
    head.replaceChildren(h('b', ref.toLocaleDateString('pt-BR', { month: 'long' })), ` ${ref.getFullYear()}`);
    const start = new Date(ref); start.setDate(1 - ref.getDay());
    const days = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map((d) => h('div.cal-wd', d));
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const isToday = d.toDateString() === new Date().toDateString();
      const ev = events[key(d)] || [];
      const c = h(`div.cal-cell${d.getMonth() !== ref.getMonth() ? '.out' : ''}`, h(`span.cal-n${isToday ? '.today' : ''}`, d.getDate()), ...ev.map((e, j) => {
        const x = h('div.cal-ev', e);
        x.onclick = async (evt) => { evt.stopPropagation(); if (await sys.perguntar(`Apagar “${e}”?`, '', 'Apagar', appIcon('calendario'), { perigo: true })) { ev.splice(j, 1); events[key(d)] = ev; appData.set('eventos', events); render(); } };
        return x;
      }));
      onDoubleTap(c, async () => { const t = await sys.dialogo({ titulo: 'Novo Evento', texto: d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }), icone: appIcon('calendario'), campo: { dica: 'Nome do evento' }, botoes: [{ label: 'Cancelar', valor: null }, { label: 'Adicionar', valor: true, padrao: true }] }); if (t) { (events[key(d)] ||= []).push(t); appData.set('eventos', events); render(); } });
      cells.push(c);
    }
    grid.replaceChildren(...days, ...cells);
  };
  prev.onclick = () => { ref.setMonth(ref.getMonth() - 1); render(); };
  next.onclick = () => { ref.setMonth(ref.getMonth() + 1); render(); };
  today.onclick = () => { ref = new Date(); ref.setDate(1); render(); };
  render();
  return win;
} });

// ================================================================= Lembretes
register({ id: 'lembretes', name: 'Lembretes', single: true, launch() {
  let items = appData.get('lembretes', []);
  const list = h('div.rm-list');
  const input = h('input.rm-new', { placeholder: 'Novo lembrete' });
  const win = wm.open({ app: this, title: 'Lembretes', width: 420, height: 460, content: h('div.rm', h('h2', 'Lembretes'), list, input) });
  const save = () => appData.set('lembretes', items);
  const render = () => list.replaceChildren(...items.map((it) => {
    const box = h(`button.rm-check${it.done ? '.on' : ''}`);
    box.onclick = () => { it.done = !it.done; save(); render(); };
    const txt = h('span', it.text);
    const x = h('button.rm-del', { html: glyph('close') });
    x.onclick = () => { items = items.filter((i) => i !== it); save(); render(); };
    return h(`div.rm-item${it.done ? '.done' : ''}`, box, txt, x);
  }));
  input.onkeydown = (e) => { if (e.key === 'Enter' && input.value.trim()) { items.push({ text: input.value.trim(), done: false }); input.value = ''; save(); render(); } };
  render();
  return win;
} });

// ================================================================= Editor de texto
register({ id: 'editor', name: 'Editor de Texto', launch({ path } = {}) {
  let file = path, dirty = false;
  const ta = h('textarea.ed-text', { spellcheck: false, placeholder: '' });
  const win = wm.open({ app: this, title: path ? baseName(path) : 'Sem título', width: 680, height: 480, tall: true, toolbar: h('div.of-toolbar.curta', btnSalvar(() => save())), content: ta, noScroll: true,
    documento: { nome: () => (file ? baseName(file) : 'Sem título'), alterado: () => dirty, salvar: () => save() } });
  const setTitle = () => win.setTitle(`${file ? baseName(file) : 'Sem título'}${dirty ? ' — Editado' : ''}`);
  if (path) vfs.readText(path).then((t) => { ta.value = t; });
  ta.oninput = () => { if (!dirty) { dirty = true; setTitle(); } };
  const save = async (as = false) => {
    let p = file;
    if (!p || as) {
      p = await painelSalvar({ nome: file ? baseName(file) : 'Sem título.txt', formatos: [['txt', 'Texto']], livre: true, atual: file, win });
      if (!p) return;
    }
    try { await vfs.writeFile(p, ta.value, 'text/plain'); } catch (e) { sys.notify('Editor de Texto', `Não foi possível salvar: ${e.message}`, 'editor'); return; }
    file = p; dirty = false; setTitle();
  };
  win.data.save = save;
  ta.addEventListener('keydown', (e) => { if ((e.metaKey || e.altKey || e.ctrlKey) && e.code === 'KeyS') { e.preventDefault(); save(e.shiftKey); } });
  setTimeout(() => ta.focus(), 50);
  return win;
}, menus: (win) => ({ Arquivo: [
  { label: 'Novo', shortcut: '⌥N', action: () => launchApp('editor') },
  { label: 'Abrir…', shortcut: '⌥O', action: () => painelAbrir('editor', ['txt', 'md', 'csv', 'json', 'log', 'js', 'css', 'html', 'xml', 'yml', 'py', 'sql']) },
  { sep: true },
  { label: 'Salvar', shortcut: '⌥S', disabled: !win, action: () => win.data.save() },
  { label: 'Salvar como…', shortcut: '⇧⌥S', disabled: !win, action: () => win.data.save(true) },
  { sep: true },
  { label: 'Fechar Janela', shortcut: '⌥W', disabled: !win, action: () => wm.close(win) },
] }) });

// ================================================================= Visualizador de imagens
register({ id: 'visualizador', name: 'Visualizador', launch({ path } = {}) {
  let list = [], i = 0, fit = true;
  const img = h('img.pv-img', { draggable: false });
  const empty = h('div.empty-state', { html: glyph('image') }, h('b', 'Nenhuma imagem aberta'), h('button.btn.primary', { onclick: async () => { const f = await pickFiles({ accept: 'image/*' }); if (f.length) { const ps = await vfs.importFiles(DIRS.images, f); load(ps[0]); } } }, 'Importar imagem'));
  const prev = h('button.tb-btn', { html: glyph('back') }), next = h('button.tb-btn', { html: glyph('forward') }), fitB = h('button.tb-btn', { html: glyph('expand'), title: 'Ajustar / tamanho real' });
  const win = wm.open({ app: this, title: 'Visualizador', width: 760, height: 540, tall: true, toolbar: h('div', { style: { display: 'flex', marginLeft: 'auto', gap: '4px' } }, prev, next, fitB), content: h('div.pv', img, empty) });
  const load = async (p) => {
    const dir = parent(p);
    list = (await vfs.list(dir)).filter((n) => kindOf(n) === 'image').map((n) => n.path);
    i = Math.max(0, list.indexOf(p));
    show();
  };
  const show = async () => {
    const n = list[i] && await vfs.get(list[i]);
    empty.hidden = !!n; img.hidden = !n;
    if (!n) return;
    if (img.src) URL.revokeObjectURL(img.src);
    img.src = URL.createObjectURL(n.blob);
    win.setTitle(`${baseName(n.path)}  —  ${i + 1} de ${list.length}`);
  };
  prev.onclick = () => { if (list.length) { i = (i - 1 + list.length) % list.length; show(); } };
  next.onclick = () => { if (list.length) { i = (i + 1) % list.length; show(); } };
  fitB.onclick = () => { fit = !fit; img.classList.toggle('real', !fit); };
  win.el.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') prev.click(); if (e.key === 'ArrowRight') next.click(); });
  if (path) load(path); else show();
  return win;
} });

// ================================================================= Visualizador de PDF
register({ id: 'pdf', name: 'Visualizador de PDF', launch({ path } = {}) {
  const box = h('div.pdf');
  const openOut = h('button.btn', 'Abrir fora');
  const win = wm.open({ app: this, title: path ? baseName(path) : 'Visualizador de PDF', width: 760, height: 620, tall: !!path, toolbar: path ? h('div', { style: { marginLeft: 'auto' } }, openOut) : null, content: box, noScroll: true });
  if (!path) {
    box.append(h('div.empty-state', { html: glyph('doc') }, h('b', 'Nenhum PDF aberto'), h('button.btn.primary', { onclick: async () => { const f = await pickFiles({ accept: 'application/pdf' }); if (f.length) { const [p] = await vfs.importFiles(DIRS.docs, f); wm.close(win); launchApp('pdf', { path: p }); } } }, 'Importar PDF')));
    return win;
  }
  vfs.get(path).then((n) => {
    const url = URL.createObjectURL(n.blob);
    box.append(h('iframe.pdf-frame', { src: url }));
    openOut.onclick = () => window.open(url, '_blank');
  });
  return win;
} });

// ================================================================= Reprodutor de vídeo e áudio
register({ id: 'video', name: 'Reprodutor de Vídeo', launch({ path } = {}) {
  const stage = h('div.vp');
  const win = wm.open({ app: this, title: path ? baseName(path) : 'Reprodutor de Vídeo', width: 800, height: 500, content: stage, noScroll: true });
  const play = async (p) => {
    const n = await vfs.get(p);
    const audio = kindOf(n) === 'audio';
    const m = h(audio ? 'audio' : 'video', { src: URL.createObjectURL(n.blob), controls: true, autoplay: true, playsinline: true });
    const air = botaoAirPlay(m, { classe: 'vp-airplay' });
    stage.replaceChildren(audio ? h('div.vp-audio', h('div', { html: appIcon('gravador'), style: { width: '120px' } }), h('b', baseName(p)), m, air) : h('div.vp-wrap', m, air));
    win.setTitle(baseName(p));
  };
  if (path) play(path);
  else {
    Promise.all([vfs.list(DIRS.videos), vfs.list(DIRS.audio), vfs.list(DIRS.downloads)]).then((ls) => {
      const media = ls.flat().filter((n) => ['video', 'audio'].includes(kindOf(n)));
      stage.replaceChildren(h('div.vp-list',
        h('div.vp-list-head', h('b', 'Vídeos e áudios'), h('button.btn', { onclick: async () => { const f = await pickFiles({ accept: 'video/*,audio/*' }); if (f.length) { const ps = await vfs.importFiles(DIRS.videos, f); play(ps[0]); } } }, 'Importar…')),
        media.length ? media.map((n) => { const r = h('div.vp-item', h('span', { html: glyph(kindOf(n) === 'audio' ? 'mic' : 'film') }), baseName(n.path), h('small', fmtBytes(n.size))); r.onclick = () => play(n.path); return r; })
          : h('p', { style: { color: 'var(--text-2)', padding: '0 4px' } }, 'Nenhum vídeo ainda. Importe do seu aparelho.')));
    });
  }
  return win;
} });

// ================================================================= Gravador
register({ id: 'gravador', name: 'Gravador', single: true, launch() {
  let rec = null, chunks = [], t0 = 0, timer = 0;
  const btn = h('button.gr-btn', { 'aria-label': 'Gravar' });
  const time = h('div.gr-time', '00:00');
  const list = h('div.gr-list');
  const win = wm.open({ app: this, title: 'Gravador', width: 420, height: 480, content: h('div.gr', h('div.gr-top', time, btn), list) });
  const renderList = async () => {
    const items = (await vfs.list(DIRS.audio)).filter((n) => n.type === 'file').reverse();
    list.replaceChildren(...items.map((n) => {
      const a = h('audio', { src: URL.createObjectURL(n.blob), controls: true, preload: 'none' });
      return h('div.gr-item', h('b', baseName(n.path)), h('small', fmtDate(n.mtime)), a);
    }));
  };
  btn.onclick = async () => {
    if (rec) { rec.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((t) => MediaRecorder.isTypeSupported?.(t)) || '';
      rec = new MediaRecorder(stream, type ? { mimeType: type } : {});
      chunks = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        clearInterval(timer); btn.classList.remove('on');
        const blob = new Blob(chunks, { type: rec.mimeType });
        const extn = rec.mimeType.includes('mp4') ? 'm4a' : 'weba';
        rec = null;
        const d = new Date();
        await salvarCaptura(blob, `Gravação ${d.toLocaleDateString('pt-BR').replace(/\//g, '-')} ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }).replace(':', 'h')}.${extn}`, DIRS.audio, win);
        renderList();
      };
      rec.start(); t0 = Date.now(); btn.classList.add('on');
      timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); time.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }, 250);
    } catch (e) { sys.notify('Gravador', 'Sem acesso ao microfone. Autorize o microfone para este site.', 'gravador'); }
  };
  win.opts.onClose = () => { if (rec) rec.stop(); };
  renderList();
  return win;
} });

// ================================================================= Calculadora
register({ id: 'calculadora', name: 'Calculadora', single: true, launch() {
  let cur = '0', acc = null, op = null, fresh = true;
  const disp = h('div.calc-disp', '0');
  const keys = [['AC', 'fn'], ['±', 'fn'], ['%', 'fn'], ['÷', 'op'], ['7'], ['8'], ['9'], ['×', 'op'], ['4'], ['5'], ['6'], ['−', 'op'], ['1'], ['2'], ['3'], ['+', 'op'], ['0', 'zero'], [','], ['=', 'op']];
  const pad = h('div.calc-pad', ...keys.map(([k, cls]) => { const b = h(`button.calc-k${cls ? `.${cls}` : ''}`, k); b.onclick = () => press(k); return b; }));
  const win = wm.open({ app: this, title: '', width: 232, height: 324, resizable: false, transparentTitle: true, content: h('div.calc', disp, pad), noScroll: true });
  win.el.classList.add('calc-win');
  const fmt = (s) => { const [i, d] = s.split('.'); const n = Number(i).toLocaleString('pt-BR'); return d !== undefined ? `${n},${d}` : n; };
  const show = () => { disp.textContent = cur.length > 12 ? Number(cur).toExponential(5).replace('.', ',') : fmt(cur); disp.style.fontSize = cur.length > 8 ? '32px' : '46px'; };
  const calc = (a, b, o) => ({ '+': a + b, '−': a - b, '×': a * b, '÷': b === 0 ? NaN : a / b })[o];
  const press = (k) => {
    if (/^\d$/.test(k)) { cur = fresh || cur === '0' ? k : cur + k; fresh = false; }
    else if (k === ',') { if (fresh) { cur = '0.'; fresh = false; } else if (!cur.includes('.')) cur += '.'; }
    else if (k === 'AC') { cur = '0'; acc = null; op = null; fresh = true; }
    else if (k === '±') cur = String(-Number(cur));
    else if (k === '%') cur = String(Number(cur) / 100);
    else if (k === '=') { if (op != null) { cur = String(+calc(acc, Number(cur), op).toPrecision(12)); acc = null; op = null; fresh = true; } }
    else { if (op != null && !fresh) cur = String(+calc(acc, Number(cur), op).toPrecision(12)); acc = Number(cur); op = k; fresh = true; }
    if (cur === 'NaN') cur = 'Erro';
    pad.querySelectorAll('.op').forEach((b) => b.classList.toggle('on', b.textContent === op && fresh));
    show();
  };
  const onKey = (e) => {
    if (!focusedIs(win)) return;
    const m = { '/': '÷', '*': '×', '-': '−', '+': '+', Enter: '=', '=': '=', Escape: 'AC', Backspace: 'AC', ',': ',', '.': ',', '%': '%' }[e.key] || (/^\d$/.test(e.key) ? e.key : null);
    if (m) { e.preventDefault(); press(m); }
  };
  addEventListener('keydown', onKey);
  win.opts.onClose = () => removeEventListener('keydown', onKey);
  return win;
} });

// ================================================================= Câmera
register({ id: 'camera', name: 'Câmera', single: true, launch() {
  let stream = null, facing = 'user';
  const video = h('video.cam-video', { autoplay: true, playsinline: true, muted: true });
  const shot = h('button.cam-shot', { 'aria-label': 'Tirar foto' });
  const flip = h('button.tb-btn', { html: glyph('reload'), title: 'Trocar câmera' });
  const win = wm.open({ app: this, title: 'Câmera', width: 720, height: 520, tall: true, toolbar: h('div', { style: { marginLeft: 'auto' } }, flip), content: h('div.cam', video, shot), noScroll: true,
    onClose: () => stream?.getTracks().forEach((t) => t.stop()) });
  const start = async () => {
    stream?.getTracks().forEach((t) => t.stop());
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing }, audio: false }); video.srcObject = stream; }
    catch { win.body.firstChild.replaceChildren(h('div.empty-state', { html: glyph('screen') }, h('b', 'Sem acesso à câmera'), 'Autorize a câmera para este site nos ajustes do navegador.')); }
  };
  shot.onclick = async () => {
    const c = h('canvas', { width: video.videoWidth, height: video.videoHeight });
    c.getContext('2d').drawImage(video, 0, 0);
    const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
    win.el.animate([{ filter: 'brightness(3)' }, { filter: 'none' }], 300);
    video.pause(); // a foto fica parada na tela enquanto a pessoa dá o nome
    await salvarCaptura(blob, `Foto ${new Date().toLocaleString('pt-BR').replace(/[/:]/g, '-').replace(',', '')}.jpg`, DIRS.images, win);
    video.play().catch(() => {});
  };
  flip.onclick = () => { facing = facing === 'user' ? 'environment' : 'user'; start(); };
  start();
  return win;
} });

// ================================================================= Sobre
register({ id: 'sobre', name: 'Sobre o Cais', launchpad: false, single: true, launch({ app } = {}) {
  const box = h('div.about', h('div.about-ic', { html: app ? appIcon(app.icon || app.id) : `<img src="icons/icon.svg" alt="">` }), h('h1', app ? app.name : 'Cais'), h('p', 'Versão 1.0'));
  const facts = h('div.about-facts');
  box.append(facts);
  const win = wm.open({ app: this, title: '', width: 300, height: 340, resizable: false, transparentTitle: true, content: box });
  vfs.usage().then((u) => {
    const ua = navigator.userAgent;
    const dev = /iPhone/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(ua) ? 'Android' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Computador';
    facts.replaceChildren(
      h('div', h('span', 'Aparelho'), h('b', dev)),
      h('div', h('span', 'Tela'), h('b', `${screen.width} × ${screen.height}`)),
      h('div', h('span', 'Arquivos'), h('b', `${u.count} (${fmtBytes(u.used)})`)),
      u.quota ? h('div', h('span', 'Espaço livre'), h('b', fmtBytes(u.quota - (u.total || 0)))) : null,
      h('div', h('span', 'Instalado'), h('b', matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone ? 'Sim, como app' : 'Não (no navegador)')),
    );
  });
  return win;
} });

// ================================================================= Ajuda
const HELP = {
  inicio: ['Bem-vindo ao Cais', `
<p>O Cais é um desktop no navegador, com janelas, Dock, Mesas e apps. Ele funciona de dois jeitos:</p>
<ul><li><b>No próprio aparelho</b>: abra o Cais e toque em <i>Entrar no Cais</i>. No iPhone, gire para a horizontal e, se quiser, espelhe na TV pelo AirPlay.</li>
<li><b>Em outra tela, com o celular de controle</b>: abra o Cais no navegador da TV, monitor ou computador. No celular, abra o Cais, toque em <i>Controlar outra tela</i> e digite o código que a tela mostra. O celular vira trackpad e teclado.</li></ul>
<p>Para instalar no iPhone: no Safari, toque em Compartilhar › <i>Adicionar à Tela de Início</i>.</p>`],
  atalhos: ['Atalhos de teclado', `
<p>O navegador e o iPhone guardam alguns atalhos com ⌘ para si. Por isso o Cais usa ⌥ (Option/Alt) e ⌃ (Control).</p>
<table class="kbd">
<tr><td>⌥ Espaço ou ⌃ Espaço</td><td>Busca Inteligente</td></tr>
<tr><td>⌃ ↑ ou F3</td><td>Mission Control (todas as janelas e Mesas)</td></tr>
<tr><td>F4</td><td>Launchpad</td></tr>
<tr><td>⌃ ← / ⌃ →</td><td>Mesa anterior / seguinte</td></tr>
<tr><td>⌃ 1–9 · ⌃⇧ 1–9</td><td>Ir para a Mesa · mover a janela</td></tr>
<tr><td>⌥ Tab</td><td>Alternar entre apps</td></tr>
<tr><td>⌃ Tab</td><td>Próxima janela</td></tr>
<tr><td>⌥ S · ⇧⌥ S · ⌥ O</td><td>Salvar · salvar como · abrir arquivo</td></tr>
<tr><td>⌥ W · ⌥ M · ⌥ Q · ⌥ N</td><td>Fechar janela · minimizar · encerrar app · nova janela</td></tr>
<tr><td>⌃⌥ ← → ↑ ↓</td><td>Janela na metade esquerda, direita, superior, inferior</td></tr>
<tr><td>⌃⌥ ↩ · ⌃⌥ C</td><td>Preencher a tela · centralizar</td></tr>
<tr><td>⌃⌥ F</td><td>Tela cheia</td></tr>
<tr><td>⌃⌥ Q</td><td>Bloquear tela</td></tr>
<tr><td>esc</td><td>Fechar menus e sair da tela cheia</td></tr>
<tr><td>⌥ (segurado) no botão verde</td><td>Zoom em vez de tela cheia</td></tr>
</table>`],
  salvar: ['Salvar e abrir arquivos', `
<p>Todos os apps salvam do mesmo jeito. Toque em <b>Salvar</b> na barra da janela (ou ⌥S) e escolha na janela que aparece:</p>
<ul><li><b>Salvar como</b>: o nome do arquivo.</li>
<li><b>Onde</b>: uma pasta do Cais ou do seu aparelho. No Chrome e no Edge do computador, o sistema mostra as pastas. No iPhone, toque em <i>Salvar em Arquivos</i>.</li>
<li><b>Formato</b>: aparece quando o app grava em mais de um, como Word, Excel e PowerPoint.</li></ul>
<p>Depois da primeira vez, Salvar grava no mesmo arquivo. Para outro nome ou lugar, use Arquivo › <i>Salvar como…</i> (⇧⌥S). <b>Exportar</b> usa a mesma janela e não muda o arquivo em que você está.</p>
<p>Notas, Lembretes e Calendário se guardam sozinhos. To-Do Avançado e Hábitos também gravam sozinhos a cada mudança.</p>`],
  controle: ['Controle pelo celular', `
<p>No celular, o Cais vira trackpad e teclado:</p>
<ul><li><b>Um dedo</b> move o cursor. <b>Toque</b> clica. <b>Dois toques e arrastar</b> arrasta.</li>
<li><b>Dois dedos</b> rolam. <b>Toque com dois dedos</b> é o clique direito.</li>
<li>A barra de <b>Ações Rápidas</b> tem visão geral, voltar, avançar, teclado e Mesas.</li>
<li>Teclado Bluetooth ligado no celular também funciona. Mouse Bluetooth no iPhone precisa do AssistiveTouch (Ajustes › Acessibilidade › Toque).</li></ul>`],
  airplay: ['Ver na Apple TV (AirPlay)', AIRPLAY_PASSOS],
  limites: ['O que um app da web não faz', `
<ul><li>Muitos sites (Gmail, Netflix, WhatsApp e outros) não deixam ser abertos dentro de outra página. Esses abrem numa aba nova.</li>
<li>O iPhone não abre uma segunda tela para páginas da web, e uma página não liga o Espelhamento de Tela sozinha: no AirPlay, a TV mostra o mesmo que o iPhone. Para a TV mostrar outra coisa, use o controle de outra tela.</li>
<li>Gravar e compartilhar a tela dependem do navegador: funcionam no Chrome, Edge, Firefox e Safari do computador, não no iPhone.</li>
<li>O Terminal SSH só alcança servidores públicos na internet, porque a conexão sai do servidor do Cais.</li></ul>`],
};
register({ id: 'ajuda', name: 'Ajuda', single: true, launch({ page = 'inicio' } = {}) {
  const side = h('div.sidebar.hp-side');
  const main = h('div.hp-main');
  const win = wm.open({ app: this, title: 'Ajuda', width: 720, height: 500, content: h('div.hp', side, main), noScroll: true });
  const show = (p) => {
    side.replaceChildren(...Object.entries(HELP).map(([k, [t]]) => { const it = h(`div.side-item${k === p ? '.sel' : ''}`, t); it.onclick = () => show(k); return it; }));
    main.innerHTML = `<h1>${HELP[p][0]}</h1>${HELP[p][1]}`;
  };
  win.data.show = show;
  show(page);
  return win;
}, onReopen: (w, a) => a.page && w.data.show(a.page) });

export { focusedIs, LOGO, openPath, download };
