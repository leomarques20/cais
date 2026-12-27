import { h, clamp } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs, DIRS, ext } from '../../vfs.js';
import { appData } from '../../store.js';
import { showMenu, closeMenu } from '../../system.js';
import { abrirDocumento, estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { group, select, escHTML, ico, entregar, semExt } from '../escritorio/comum.js';

// ================================================================= peças usadas também por Tarefas, To-Do, Checklist e Hábitos
export const IC = {
  etiqueta: '<path d="M3.5 4.5v5.2l7.3 7.3 5.7-5.7L9.2 4z"/><circle cx="6.9" cy="7.4" r="1"/>',
  coluna: '<rect x="3" y="3.5" width="6.5" height="13" rx="1.6"/><path d="M15 7v6M12 10h6"/>',
  calendario: '<rect x="3.5" y="4.5" width="13" height="12" rx="2.2"/><path d="M3.5 8.5h13M7 2.8v3M13 2.8v3"/>',
  lista: '<path d="M8 5h9M8 10h9M8 15h9"/><path d="m2.5 5 1.2 1.2L6 3.8M2.5 10l1.2 1.2L6 8.8M2.5 15l1.2 1.2L6 13.8"/>',
  texto: '<path d="M4 5.5h12M4 10h12M4 14.5h7"/>',
  mais: '<circle cx="5" cy="10" r="1.1" fill="currentColor"/><circle cx="10" cy="10" r="1.1" fill="currentColor"/><circle cx="15" cy="10" r="1.1" fill="currentColor"/>',
  x: '<path d="m6 6 8 8M14 6l-8 8"/>', soma: '<path d="M10 4.5v11M4.5 10h11"/>', certo: '<path d="m4.8 10.6 3.4 3.4 7-8"/>',
  esq: '<path d="M12 5 7 10l5 5"/>', dir: '<path d="m8 5 5 5-5 5"/>', baixo: '<path d="m5 8 5 5 5-5"/>',
  alca: '<g fill="currentColor" stroke="none"><circle cx="7.5" cy="5" r="1.2"/><circle cx="12.5" cy="5" r="1.2"/><circle cx="7.5" cy="10" r="1.2"/><circle cx="12.5" cy="10" r="1.2"/><circle cx="7.5" cy="15" r="1.2"/><circle cx="12.5" cy="15" r="1.2"/></g>',
  repete: '<path d="M4 9a5 5 0 0 1 5-4.5h5M12 2l2.5 2.5L12 7M16 11a5 5 0 0 1-5 4.5H6M8 18l-2.5-2.5L8 13"/>',
  quadro: '<rect x="3" y="4" width="3.8" height="12" rx="1.2"/><rect x="8.1" y="4" width="3.8" height="8" rx="1.2"/><rect x="13.2" y="4" width="3.8" height="10" rx="1.2"/>',
  alerta: '<path d="M10 3.2 17.5 16h-15z"/><path d="M10 8.2v3.6M10 13.8v.1"/>', pessoa: '<circle cx="10" cy="7" r="3.2"/><path d="M3.8 16.5c.6-3.4 3-5 6.2-5s5.6 1.6 6.2 5"/>',
};
export const CORES = ['#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#30b0c7', '#007aff', '#5856d6', '#af52de', '#ff2d55', '#a2845e', '#8e8e93'];
const CURVA = 'cubic-bezier(.2,.8,.2,1)';

/** Troca o conteúdo de el, ignorando filhos nulos (replaceChildren escreveria "null" na tela). */
export const encher = (el, ...filhos) => el.replaceChildren(...filhos.flat(Infinity).filter((f) => f != null && f !== false));
export const isoLocal = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const meioDia = (iso) => new Date(`${iso}T12:00:00`);
export const somaDias = (iso, n) => { const d = meioDia(iso); d.setDate(d.getDate() + n); return isoLocal(d); };
export const diasAte = (iso) => Math.round((meioDia(iso) - meioDia(hojeISO())) / 864e5);
/** Aceita AAAA-MM-DD (com ou sem hora) e DD/MM/AAAA; devolve '' quando não é uma data. */
export function dataOk(v) {
  const s = String(v ?? '').trim(), br = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  const iso = br ? `${br[3]}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}` : s.slice(0, 10);
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? meioDia(iso) : null;
  return d && !Number.isNaN(d.getTime()) && isoLocal(d) === iso ? iso : ''; // recusa 31/02
}
export function rotuloData(iso, semana = false) {
  const n = diasAte(iso), d = meioDia(iso);
  if (n >= -1 && n <= 1) return ['Ontem', 'Hoje', 'Amanhã'][n + 1];
  if (semana && n > 1 && n < 7) { const s = d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', ''); return s[0].toUpperCase() + s.slice(1); }
  return d.toLocaleDateString(
    'pt-BR', { day: 'numeric', month: 'short', ...(d.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) }
  ).replace(/ de /g, ' ').replace('.', '');
}
export const tomPrazo = (iso, feito) => { if (!iso || feito) return ''; const n = diasAte(iso); return n < 0 ? 'atrasado' : n === 0 ? 'hoje' : n <= 2 ? 'breve' : ''; };
export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
export const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const TONS = ['#007aff', '#d9730d', '#248a3d', '#af52de', '#e0245e', '#0e8aa0', '#5856d6', '#8a6d46', '#b8860b', '#5f6f85'], corDe = new Map();
/** Cor estável por nome, sem repetir enquanto houver tom livre. */
function corPessoa(n) {
  const k = semAcento(n);
  if (!corDe.has(k)) {
    let i = [...k].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % TONS.length;
    const usados = new Set(corDe.values());
    for (let t = 0; t < TONS.length && usados.has(TONS[i]); t++) i = (i + 1) % TONS.length;
    corDe.set(k, TONS[i]);
  }
  return corDe.get(k);
}
export function avatar(nome, vazio = 'Sem responsável') {
  const n = String(nome || '').trim(), p = n.split(/\s+/);
  if (!n) return h('span.pjx-av.vazio', { title: vazio, html: ico(IC.pessoa) });
  return h('span.pjx-av', { title: n, style: { '--c': corPessoa(n) } }, (p[0][0] + (p.length > 1 ? p[p.length - 1][0] : p[0][1] || '')).toUpperCase());
}
/** Prioridade em barrinhas (1 a 3); 4 = urgente. */
export const barras = (n, cor, titulo) => h('span.pjx-prio', { title: titulo, style: { '--c': cor }, html: n > 3
  ? '<svg viewBox="0 0 14 14"><rect width="14" height="14" rx="4" fill="var(--c)"/><path d="M7 3.4v4.2M7 10.2v.2" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/></svg>'
  : `<svg viewBox="0 0 14 14" fill="var(--c)">${[0, 1, 2].map((i) => `<rect x="${1 + i * 4.4}" y="${8 - i * 3}" width="3" height="${5 + i * 3}" rx="1" opacity="${i < n ? 1 : .25}"/>`).join('')}</svg>` });
export const marca = (on, fn, cor) => h(
  `button.pjx-marca${on ? '.on' : ''}`,
  {
    role: 'checkbox', 'aria-checked': String(!!on), 'aria-label': on ? 'Desmarcar' : 'Concluir', style: cor ? { '--c': cor } : null, onclick: (e) => { e.stopPropagation(); fn(e); },
    html: ico(IC.certo)
  }
);
export const ib = (icone, titulo, fn, extra = '') => h(
  `button.pm-ib${extra}`, { title: titulo, 'aria-label': titulo, onclick: (e) => { e.stopPropagation(); fn(e); }, html: ico(IC[icone] || icone) }
);

/** Desfazer e refazer por fotos do estado. Chame registrar() depois de cada alteração. */
export function historico(ctx, aoVoltar) {
  let antes = [], depois = [], base = '', ref = null, chave = null, hora = 0;
  const trocar = (de, para) => {
    if (!de.length) return;
    para.push(base); base = de.pop(); chave = null;
    ref = ctx.estado = JSON.parse(base); ctx.mudou(); aoVoltar();
  };
  return {
    /** true quando a janela recebeu outro documento (abrir arquivo ou escolher modelo). */
    novo() { if (ctx.estado === ref) return false; ref = ctx.estado; antes = []; depois = []; base = JSON.stringify(ref); chave = null; return true; },
    /** Alterações seguidas com a mesma chave (digitação) viram um passo só. */
    registrar(k = null) {
      const agora = JSON.stringify(ctx.estado);
      if (agora === base) return;
      if (!k || k !== chave || Date.now() - hora > 5000) { antes.push(base); if (antes.length > 100) antes.shift(); }
      base = agora; chave = k; hora = Date.now(); depois = []; ctx.mudou();
    },
    desfazer: () => trocar(antes, depois), refazer: () => trocar(depois, antes),
  };
}
export const menuEditar = (hist) => [
  { label: 'Desfazer', shortcut: '⌥Z', action: hist.desfazer }, { label: 'Refazer', shortcut: '⇧⌥Z', action: hist.refazer }, { sep: true },
  ...[
    ['Recortar', '⌘X', 'cut'], ['Copiar', '⌘C', 'copy'], ['Selecionar Tudo', '⌘A', 'selectAll']
  ].map(([label, shortcut, c]) => ({ label, shortcut, action: () => document.execCommand(c) })),
];
/** Teclado da janela: vale mesmo com o foco fora de um campo. fn(evento, digitando). */
export function teclas(ctx, hist, fn) {
  const ouvir = (e) => {
    if (wm.focused !== ctx.win || document.querySelector('.menu, .spotlight, .launchpad, .lockscreen') || ctx.win.el.querySelector('.of-gallery')) return;
    const digitando = !!e.target.closest?.('input, textarea, select, [contenteditable]'), mod = e.metaKey || e.ctrlKey || e.altKey;
    if (hist && mod && e.code === 'KeyZ' && (e.altKey || !digitando)) { e.preventDefault(); return e.shiftKey ? hist.refazer() : hist.desfazer(); }
    if (mod && e.code === 'KeyS' && !ctx.root.contains(e.target)) { e.preventDefault(); return ctx.salvar(e.shiftKey); }
    if (digitando && e.key === 'Escape') e.target.blur?.();
    fn?.(e, digitando);
  };
  addEventListener('keydown', ouvir);
  const sair = wm.on('close', (w) => { if (w === ctx.win) { removeEventListener('keydown', ouvir); sair(); } });
}
/** Aviso curto no pé da janela, com um botão (Desfazer). */
export function aviso(root, texto, rotulo, acao) {
  root.querySelector('.pjx-aviso')?.remove();
  const a = h('div.pjx-aviso', h('span', texto), rotulo ? h('button', { onclick: () => { a.remove(); acao(); } }, rotulo) : null);
  root.append(a);
  setTimeout(() => a.remove(), 6000);
}
/** Caixa flutuante presa a um botão; fecha ao clicar fora ou com Esc, como um menu. */
export function popover(ancora, conteudo, aoFechar) {
  const r = ancora.getBoundingClientRect(), m = showMenu([], r.left, r.bottom + 6, { owner: ancora });
  m.classList.add('pjx-pop');
  m.append(conteudo);
  const b = m.getBoundingClientRect();
  m.style.left = `${clamp(r.left, 8, Math.max(8, innerWidth - b.width - 8))}px`;
  m.style.top = `${r.bottom + 6 + b.height > innerHeight - 8 ? Math.max(8, r.top - b.height - 6) : r.bottom + 6}px`;
  if (aoFechar) new MutationObserver((_, o) => { if (!m.isConnected) { o.disconnect(); aoFechar(); } }).observe(m.parentElement, { childList: true });
  return m;
}
export function escolherData(ancora, valor, aoEscolher) {
  const hoje = hojeISO(), mes = meioDia(dataOk(valor) || hoje), caixa = h('div.pjx-cal');
  mes.setDate(1);
  const fim = (v) => { closeMenu(); aoEscolher(v); };
  const segunda = somaDias(hoje, ((8 - meioDia(hoje).getDay()) % 7) || 7);
  const desenhar = () => {
    const ini = somaDias(isoLocal(mes), -mes.getDay());
    const andar = (n) => () => { mes.setMonth(mes.getMonth() + n); desenhar(); };
    caixa.replaceChildren(
      h(
        'div.pjx-atalhos',
        ...[
          ['Hoje', hoje], ['Amanhã', somaDias(hoje, 1)], ['Segunda', segunda], ['Sem data', '']
        ].map(([l, v]) => h(`button.pjx-ficha${v === (valor || '') ? '.on' : ''}`, { onclick: () => fim(v) }, l))
      ),
      h(
        'div.pjx-mes', h('b', mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(' de ', ' ')), ib('esq', 'Mês anterior', andar(-1)),
        ib('dir', 'Próximo mês', andar(1))
      ),
      h('div.pjx-dias', ...['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x) => h('i', x)), ...Array.from({ length: 42 }, (_, i) => {
        const v = somaDias(ini, i), d = meioDia(v);
        return h(
          `button${d.getMonth() !== mes.getMonth() ? '.fora' : ''}${v === hoje ? '.hoje' : ''}${v === valor ? '.on' : ''}`,
          { onclick: () => fim(v), 'aria-label': d.toLocaleDateString('pt-BR') }, String(d.getDate())
        );
      })));
  };
  desenhar();
  return popover(ancora, caixa);
}
/** Botão de prazo: mostra a data e abre o calendário. */
export function botaoData(valor, aoMudar, { ph = 'Sem prazo', feito = false } = {}) {
  const b = h(`button.pjx-data${valor ? '' : '.vazio'}.${tomPrazo(valor, feito) || 'normal'}`, { onclick: () => escolherData(b, valor, aoMudar) },
    h('span', { html: ico(IC.calendario) }), h('b', valor ? rotuloData(valor, true) : ph), valor ? h('small', dataBR(valor)) : null);
  return b;
}
const DIAS = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
/** Número que parece data mas é numeração: "Etapa 10/12", "Ofício 12/11". */
const NUMERACAO = /(^|\s)(parte|etapa|fase|aula|lote|item|pagina|pag|folha|fl|versao|capitulo|cap|numero|n[o.º°]?|processo|oficio|memorando|memo|portaria|lei|decreto|resolucao|deliberacao|edital|pregao|contrato|nota|sei)$/;
/** "Enviar relatório sexta @Ana !alta #compras": lê prazo, pessoa, prioridade e etiquetas, só no fim da frase. marcas = sinais que o app usa; os outros ficam no texto. */
export function interpretar(frase, marcas = '@#!') {
  const r = { texto: frase.trim().normalize('NFC'), data: '', pessoa: '', prioridade: '', etiquetas: [] }, hoje = hojeISO();
  for (;;) {
    const plano = semAcento(r.texto);
    let m = /(?:^|\s)([@#!])([^\s@#!]+)$/.exec(plano);
    if (m) {
      if (!marcas.includes(m[1]) || !/^[a-z]/.test(m[2])) break; // "#123" é número, não etiqueta
      const bruto = r.texto.slice(r.texto.length - m[2].length);
      if (m[1] === '@') r.pessoa ||= bruto.replace(/_/g, ' ');
      else if (m[1] === '#') r.etiquetas.unshift(bruto.replace(/_/g, ' '));
      else { const p = ['baixa', 'media', 'alta', 'urgente'].find((x) => x === m[2]); if (!p) break; r.prioridade ||= p; }
      r.texto = r.texto.slice(0, m.index).trim(); continue;
    }
    m = !r.data && /(?:^|\s)(?:(depois de amanha)|(hoje)|(amanha)|(domingo|segunda|terca|quarta|quinta|sexta|sabado)(?:-feira)?|em (\d{1,3}) dias?|(?:dia )?(\d{1,2})\/(\d{2})(?:\/(\d{4}|\d{2}))?)$/.exec(plano);
    if (!m) break;
    const antes = plano.slice(0, m.index).trim();
    if (!antes || (m[4] && /(^|\s)(de|da|do|toda|todo|cada|a)$/.test(antes)) || (m[6] && NUMERACAO.test(antes))) break;
    if (m[1]) r.data = somaDias(hoje, 2); else if (m[2]) r.data = hoje; else if (m[3]) r.data = somaDias(hoje, 1);
    else if (m[4]) r.data = somaDias(hoje, ((DIAS.indexOf(m[4]) - meioDia(hoje).getDay() + 7) % 7) || 7);
    else if (m[5]) r.data = somaDias(hoje, +m[5]);
    else {
      const ano = m[8] ? +m[8].padStart(4, '20') : +hoje.slice(0, 4);
      r.data = dataOk(`${m[6]}/${m[7]}/${ano}`);
      if (!r.data) break;
      if (!m[8] && diasAte(r.data) < -60) r.data = dataOk(`${m[6]}/${m[7]}/${ano + 1}`);
    }
    r.texto = r.texto.slice(0, m.index).trim().replace(/\s+(para|até|ate|em|na|no|dia)$/i, '');
  }
  return r;
}
export function areaAuto(valor, aoMudar, { ph = '', classe = '.pm-field', aoEnter } = {}) {
  const t = h(`textarea.pjx-auto${classe}`, { placeholder: ph, rows: 1 });
  t.value = valor ?? '';
  const medir = () => { t.style.height = '0'; t.style.height = `${t.scrollHeight}px`; };
  t.addEventListener('input', () => { medir(); aoMudar?.(t.value); });
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter' && aoEnter && !e.shiftKey && !e.isComposing) { e.preventDefault(); aoEnter(t); } });
  requestAnimationFrame(medir);
  return t;
}
/** Texto colado com várias linhas vira vários itens (tira marcadores e numeração). */
export const linhasDe = (texto) => String(texto || '').split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•–☐☑]|\[[ x]?\]|\d{1,3}[.)])\s+/i, '').replace(/^\[[ x]?\]\s*/i, '').trim()).filter(Boolean);
export const aoColarLinhas = (campo, fn) => campo.addEventListener(
  'paste', (e) => { const l = linhasDe(e.clipboardData?.getData('text/plain')); if (l.length > 1) { e.preventDefault(); fn(l); } }
);
/** Texto editável no lugar, que quebra linha sozinho. o: { ph, classe, aoMudar, aoFocar, aoSair(textoAnterior), aoEnter, aoVazio, aoColar(linhas), vizinho(-1|1), tecla(e) → true se já tratou } */
export function textoEditavel(valor, o) {
  const c = h(`span.pjx-txt${o.classe || ''}`, { contenteditable: 'plaintext-only', role: 'textbox', 'aria-label': o.ph, 'data-ph': o.ph, spellcheck: 'true' }, valor);
  if (c.contentEditable !== 'plaintext-only') c.contentEditable = 'true';
  c.addEventListener('input', () => { if (!c.textContent) c.replaceChildren(); o.aoMudar(c.textContent.replace(/\n/g, ' ')); });
  let antes = valor;
  c.addEventListener('focus', () => { antes = c.textContent || antes; o.aoFocar?.(); });
  // Dá um tempo para o clique que tirou o foco; quem esvaziou sem querer pode ter o texto de volta.
  if (o.aoSair) c.addEventListener('blur', () => setTimeout(() => { if (c.isConnected && document.activeElement !== c) o.aoSair(antes); }, 160));
  if (o.aoColar) aoColarLinhas(c, o.aoColar);
  c.addEventListener('keydown', (e) => {
    const n = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0, onde = getSelection().focusOffset;
    if (e.isComposing || o.tecla?.(e)) return;
    if (e.key === 'Enter') { e.preventDefault(); o.aoEnter?.(c); } else if (e.key === 'Escape') c.blur();
    else if (e.key === 'Backspace' && !c.textContent) { e.preventDefault(); o.aoVazio?.(); }
    else if (n && !e.altKey && (n < 0 ? onde === 0 : onde >= c.textContent.length)) { const v = o.vizinho?.(n); if (v) { e.preventDefault(); focarTexto(v); } }
  });
  return c;
}
export function focarTexto(c, fim = true) {
  if (!c) return;
  c.focus(); if (!c.isContentEditable) return;
  const r = document.createRange(), s = getSelection(); r.selectNodeContents(c); r.collapse(!fim); s.removeAllRanges(); s.addRange(r);
}
/** Apps do dia a dia (To-Do, Hábitos): ao abrir, voltam ao último arquivo. Com ele já aberto, "Novo" cria outro. */
export function biblioteca(def, nome) {
  let abrindo = null; // dois cliques seguidos no Dock abrem uma janela só
  // O primeiro arquivo nasce sozinho, para nada se perder. Ele é um rascunho até a pessoa tocar em Salvar e escolher nome e lugar.
  const chave = `${def.id}.rascunho`;
  def.rascunho = (p) => p === appData.get(chave, `${DIRS.docs}/${nome}.${def.ext}`);
  def.nomeou = () => appData.set(chave, '');
  def.gravou = (p) => { if (appData.get(`${def.id}.arquivo`) !== p) appData.set(`${def.id}.arquivo`, p); };
  async function abrir(args, app) {
    let { path } = args;
    if (!path && !args.modelo) {
      path = appData.get(`${def.id}.arquivo`);
      if (!path || !(await vfs.exists(path).catch(() => false))) path = (await vfs.list(DIRS.docs)).filter((n) => ext(n.path) === def.ext).sort((a, b) => b.mtime - a.mtime)[0]?.path;
      if (!path) {
        path = await vfs.uniqueName(DIRS.docs, `${nome}.${def.ext}`);
        await vfs.writeFile(path, new Blob([JSON.stringify(def.gravar(def.vazio()), null, 2)], { type: 'application/json' }));
        appData.set(chave, path);
      }
      if (wm.windowsOf(app.id).some((w) => w.data.path === path)) path = null;
    }
    if (path) appData.set(`${def.id}.arquivo`, path);
    return abrirDocumento(def, { ...args, path }, app);
  }
  return (args, app) => (args.path ? abrir(args, app) : abrindo ||= abrir(args, app).finally(() => { abrindo = null; }));
}
/** Grava sozinho depois de cada alteração (documento novo segue pedindo nome ao salvar). */
export function salvarSozinho(ctx, id) {
  const marcar = ctx.mudou;
  let t = 0;
  const gravar = () => { if (!t) return; clearTimeout(t); t = 0; ctx.gravar(); };
  ctx.mudou = () => { if (!ctx.arquivo) return marcar(); clearTimeout(t); t = setTimeout(gravar, 400); };
  addEventListener('pagehide', gravar);
  const sair = wm.on('close', (w) => { if (w !== ctx.win) return; sair(); removeEventListener('pagehide', gravar); gravar(); if (ctx.arquivo) appData.set(`${id}.arquivo`, ctx.arquivo); });
}
/** Campo de responsável com os nomes já usados no arquivo. aoMudar(nome, motivo): 'digitou', 'saiu' ou 'escolheu' (Enter ou um nome da lista). */
export function campoPessoa(valor, nomes, aoMudar) {
  const i = h('input.pm-field', { value: valor || '', placeholder: 'Ninguém', 'aria-label': 'Responsável' }), av = h('span'), fila = h('div.pjx-pessoas');
  const pintar = () => {
    av.replaceChildren(avatar(i.value));
    fila.replaceChildren(...nomes.filter((p) => p !== i.value.trim()).slice(0, 7).map((p) => h('button', { 'aria-label': p, onclick: () => { i.value = p; pintar(); aoMudar(p, 'escolheu'); } }, avatar(p))));
  };
  i.addEventListener('input', () => { av.replaceChildren(avatar(i.value)); aoMudar(i.value, 'digitou'); });
  i.addEventListener('change', () => aoMudar(i.value, 'saiu'));
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { i.blur(); aoMudar(i.value, 'escolheu'); } });
  pintar();
  return h('div', h('div.pjx-campo', av, i), fila);
}
/** Lista de itens com marcação: Enter cria, Backspace vazio apaga, setas navegam. o: nomes dos campos e criador do item. */
export function listaMarcavel(itens, aoMudar, ph = 'Novo item', { texto = 'texto', feito = 'feito', novo = () => ({ texto: '', feito: false }), marcar } = {}) {
  const caixa = h('div.pjx-lista');
  const desenhar = (foco = -1) => {
    caixa.replaceChildren(...itens.map((it, i) => {
      const tirar = () => { itens.splice(i, 1); aoMudar(); desenhar(Math.max(0, i - 1)); };
      const campo = h('input.pm-inline', { value: it[texto], placeholder: ph });
      campo.addEventListener('input', () => { it[texto] = campo.value; aoMudar('texto'); });
      campo.addEventListener('keydown', (e) => {
        const campos = caixa.querySelectorAll('input');
        if (e.key === 'Enter') { e.preventDefault(); itens.splice(i + 1, 0, novo()); desenhar(i + 1); }
        else if (e.key === 'Backspace' && !campo.value) { e.preventDefault(); tirar(); }
        else if (e.key === 'ArrowUp') campos[i - 1]?.focus(); else if (e.key === 'ArrowDown') campos[i + 1]?.focus();
      });
      return h(
        `div.pjx-item${it[feito] ? '.feito' : ''}`, marca(it[feito], () => { if (marcar) marcar(it); else it[feito] = !it[feito]; aoMudar(); desenhar(); }), campo,
        ib('x', 'Apagar item', tirar, '.pjx-some')
      );
    }), h('button.pm-add', { onclick: () => { itens.push(novo()); desenhar(itens.length - 1); } }, `+ ${ph}`));
    if (foco >= 0) caixa.querySelectorAll('input')[foco]?.focus();
  };
  desenhar();
  return caixa;
}
export const paleta = (atual, aoMudar, semCor = true) => h('div.pjx-cores', semCor ? h(`button.sem${atual ? '' : '.on'}`, { 'aria-label': 'Sem cor', onclick: () => aoMudar('') }) : null,
  ...CORES.map((c) => h(`button${c === atual ? '.on' : ''}`, { style: { '--c': c }, 'aria-label': `Cor ${c}`, onclick: () => aoMudar(c) })));
export const segmentos = (opcoes, valor, aoMudar) => h('div.segmented.pjx-seg', ...opcoes.map(([v, l]) => h(`button${v === valor ? '.on' : ''}`, { onclick: () => aoMudar(v) }, l)));
export const topoDetalhes = (titulo, fechar) => h('div.pjx-topo', h('span', titulo), ib('x', 'Fechar Detalhes', fechar));
export function busca(ph, aoMudar) {
  const i = h('input.field.pjx-busca', { type: 'search', placeholder: ph, 'aria-label': ph });
  i.addEventListener('input', () => aoMudar(i.value));
  i.addEventListener('keydown', (e) => { if (e.key === 'Escape') { i.value = ''; aoMudar(''); i.blur(); } });
  return i;
}
export const baixarCSV = (linhas, nome) => entregar(
  new Blob([`\ufeff${linhas.map((l) => l.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n')}`], { type: 'text/csv' }), `${nome}.csv`
);
export const nomeDoc = (ctx) => (ctx.arquivo ? semExt(ctx.arquivo) : ctx.win.title.replace(/ — Editado$/, ''));
/** Roda fn (que redesenha) e desliza os itens da posição antiga para a nova. */
export function transicao(raiz, seletor, fn) {
  const antes = new Map([...raiz.querySelectorAll(seletor)].map((e) => [e.dataset.id, e.getBoundingClientRect()]));
  fn();
  for (const e of raiz.querySelectorAll(seletor)) {
    const a = antes.get(e.dataset.id), b = e.getBoundingClientRect();
    if (!a) e.animate([{ opacity: 0, transform: 'scale(.97)' }, {}], { duration: 180, easing: CURVA });
    else if (Math.abs(a.left - b.left) + Math.abs(a.top - b.top) > 1) e.animate(
      [{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 240, easing: CURVA }
    );
  }
}
/**
 * Arrastar e soltar por pointer events: mouse, toque (segurar um instante) e controle remoto.
 * o: { item, lista (seletores; itens são filhos diretos da lista), area? (só começa dentro dela), soAlca?, eixo: 'y'|'x', zona? (ancestral da lista que
 *      conta como alvo), empilhadas? (listas uma embaixo da outra), rolarX?() , classe (raiz do CSS do app), reto?, aoSoltar({ el, lista, antes }), aoSegurar?(el, x, y) }
 * Um elemento com data-alca começa na hora também no toque (o valor, se houver, é o seletor do item a que a alça pertence). "antes" é o item que fica depois do solto (null = fim).
 */
export function arrastavel(raiz, o) {
  const vertical = o.eixo !== 'x';
  let d = null;
  const itens = (l) => [...l.children].filter((c) => c !== d.el && c.matches(o.item) && c.offsetParent);
  const proximo = (el) => { let n = el.nextElementSibling; while (n && !(n.matches(o.item) && n.offsetParent)) n = n.nextElementSibling; return n; };

  raiz.addEventListener('touchmove', (e) => { if (d?.ativo) e.preventDefault(); }, { passive: false });
  raiz.addEventListener('contextmenu', (e) => { if (d) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  raiz.addEventListener('pointerdown', (e) => {
    const el = !d && e.button <= 0 && !e.ctrlKey && e.target.closest(o.item);
    if (!el || !raiz.contains(el)) return;
    const alca = e.target.closest('[data-alca]');
    if (alca?.dataset.alca && !el.matches(alca.dataset.alca)) return;
    if (!alca && (o.soAlca || (o.area && !e.target.closest(o.area)) || e.target.closest('button, input, textarea, select, a, [contenteditable]'))) return;
    d = { el, pid: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, px: e.clientX, giro: 0, segurar: e.pointerType === 'touch' && !alca };
    if (d.segurar) d.t = setTimeout(iniciar, 230);
    addEventListener('pointermove', mover, true); addEventListener('pointerup', soltar, true); addEventListener('pointercancel', cancelar, true);
    addEventListener('keydown', tecla, true); addEventListener('blur', cancelar);
  });
  function fim() {
    clearTimeout(d.t); cancelAnimationFrame(d.raf);
    removeEventListener('pointermove', mover, true); removeEventListener('pointerup', soltar, true); removeEventListener('pointercancel', cancelar, true);
    removeEventListener('keydown', tecla, true); removeEventListener('blur', cancelar);
    document.getElementById('os').classList.remove('pjx-arrastando');
    d = null;
  }
  function mover(e) {
    if (e.pointerId !== d.pid || d.solto) return;
    d.x = e.clientX; d.y = e.clientY;
    const longe = Math.hypot(d.x - d.x0, d.y - d.y0);
    if (d.ativo) { if (longe > 7) d.mexeu = true; return; }
    if (d.segurar) { if (longe > 9) fim(); return; } // andou antes de segurar: é rolagem
    if (longe > 4) { d.mexeu = true; iniciar(); }
  }
  function iniciar() {
    // Um campo que perdeu o foco pode ter redesenhado a lista: procura o item de novo.
    if (!d.el.isConnected) d.el = raiz.querySelector(`${o.item}[data-id="${CSS.escape(d.el.dataset.id || '')}"]`);
    if (!d.el) return fim();
    const { el } = d, r = el.getBoundingClientRect(), f = el.cloneNode(true), vals = el.querySelectorAll('input, textarea');
    f.querySelectorAll('input, textarea').forEach((c, i) => { c.value = vals[i].value; });
    Object.assign(d, { ativo: true, r, f, lista0: el.parentElement, prox0: el.nextElementSibling, ini: performance.now() });
    f.classList.add('pjx-fantasma'); f.style.width = `${r.width}px`; f.style.height = `${r.height}px`;
    d.camada = h(`div.pm-app.pjx-camada.${o.classe}`, f);
    document.getElementById('overlays').append(d.camada);
    document.getElementById('os').classList.add('pjx-arrastando');
    el.classList.add('pjx-vaga');
    try { raiz.setPointerCapture(d.pid); } catch { /* ponteiro do controle remoto não tem captura */ }
    if (d.segurar) navigator.vibrate?.(8);
    quadro();
  }
  function quadro() {
    const { r, f } = d, x = r.left + d.x - d.x0, y = r.top + d.y - d.y0, k = Math.min(1, (performance.now() - d.ini) / 130);
    d.giro += (clamp((d.x - d.px) * .7, -6, 6) - d.giro) * .15; d.px = d.x;
    d.pos = [x, y];
    f.style.transform = `translate(${x}px, ${y}px) rotate(${(o.reto ? 0 : d.giro + k * 1.2).toFixed(2)}deg) scale(${1 + (o.reto ? .01 : .035) * k})`;
    if (d.mexeu) { rolar(); posicionar(x + r.width / 2, y + r.height / 2); }
    d.raf = requestAnimationFrame(quadro);
  }
  function rolar() {
    const passo = (p, a, b, m) => (p < a + m ? -(((a + m - Math.max(p, a)) / m) ** 2) : p > b - m ? ((Math.min(p, b) - b + m) / m) ** 2 : 0) * 18;
    const rx = o.rolarX?.();
    if (rx) { const q = rx.getBoundingClientRect(), v = passo(d.x, q.left, q.right, Math.min(80, q.width / 5)); if (v) rx.scrollLeft += v < 0 ? Math.floor(v) : Math.ceil(v); }
    let n = d.el.parentElement;
    while (n && n !== raiz.parentElement && !(n.scrollHeight > n.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(n).overflowY))) n = n.parentElement;
    if (n && n !== raiz.parentElement) {
      const q = n.getBoundingClientRect(), v = passo(d.y, q.top, q.bottom, Math.min(56, q.height / 4));
      if (v) n.scrollTop += v < 0 ? Math.floor(v) : Math.ceil(v);
    }
  }
  function posicionar(cx, cy) {
    let lista = null, menor = Infinity;
    for (const l of raiz.querySelectorAll(o.lista)) {
      const q = (o.zona ? l.closest(o.zona) : l).getBoundingClientRect();
      if (!q.width) continue;
      const dx = Math.max(q.left - d.x, 0, d.x - q.right), dy = Math.max(q.top - d.y, 0, d.y - q.bottom), v = o.empilhadas ? dy * 1000 + dx : dx * 1000 + dy;
      if (v < menor) { menor = v; lista = l; }
    }
    if (!lista) return;
    const q = lista.getBoundingClientRect(), p = vertical ? cy - q.top + lista.scrollTop : cx - q.left + lista.scrollLeft;
    const antes = itens(lista).find((c) => p < (vertical ? c.offsetTop + c.offsetHeight / 2 : c.offsetLeft + c.offsetWidth / 2)) || null;
    if (d.el.parentElement !== lista || proximo(d.el) !== antes) levar(lista, antes);
  }
  function levar(lista, antes) {
    const els = [...new Set([...itens(d.el.parentElement), ...itens(lista)])], de = els.map((c) => c.getBoundingClientRect());
    els.forEach((c) => c._pjx?.cancel());
    d.el.parentElement.closest(o.zona || o.lista)?.classList.remove('pjx-alvo');
    lista.insertBefore(d.el, antes || lista.querySelector(':scope > [data-fim]'));
    lista.closest(o.zona || o.lista)?.classList.add('pjx-alvo');
    els.forEach((c, i) => {
      const q = c.getBoundingClientRect(), dx = de[i].left - q.left, dy = de[i].top - q.top;
      if (dx || dy) c._pjx = c.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 190, easing: CURVA });
    });
  }
  function pousar(depois) {
    d.solto = true; cancelAnimationFrame(d.raf);
    const { el, f, camada } = d, q = el.getBoundingClientRect(), [x, y] = d.pos;
    const visivel = q.width > 0;
    let pousou = false;
    const fimAnim = () => { if (pousou) return; pousou = true; camada.remove(); el.classList.remove('pjx-vaga'); raiz.querySelectorAll('.pjx-alvo').forEach((a) => a.classList.remove('pjx-alvo')); fim(); depois?.(); };
    const a = f.animate(
      [
        { transform: f.style.transform },
        visivel ? {
          transform: `translate(${q.left}px, ${q.top}px) rotate(0deg) scale(1)`, boxShadow: '0 1px 2px rgba(0,0,0,.08)'
        } : { transform: `translate(${x}px, ${y}px) scale(.6)`, opacity: 0 }
      ],
      { duration: 190, easing: CURVA, fill: 'forwards' }
    );
    a.onfinish = fimAnim; a.oncancel = fimAnim;
  }
  function engolirClique() {
    const parar = (e) => { e.stopPropagation(); e.preventDefault(); };
    addEventListener('click', parar, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', parar, true), 60);
  }
  const voltar = () => { if (d.el.parentElement !== d.lista0 || d.el.nextElementSibling !== d.prox0) d.lista0.insertBefore(d.el, d.prox0); };
  function soltar(e) {
    if (e.pointerId !== d.pid || d.solto) return;
    if (!d.ativo) return fim(); // foi só um clique
    engolirClique();
    const { el, mexeu, lista0, prox0, x, y } = d, q = raiz.getBoundingClientRect();
    if (!mexeu) return pousar(() => o.aoSegurar?.(el, x, y));
    if (x < q.left - 80 || x > q.right + 80 || y < q.top - 120 || y > q.bottom + 80) { voltar(); return pousar(); }
    const lista = el.parentElement, antes = proximo(el), mudou = lista !== lista0 || el.nextElementSibling !== prox0;
    pousar(() => { if (mudou) o.aoSoltar({ el, lista, antes }); });
  }
  function cancelar(e) {
    if (!d || d.solto || (e?.pointerId != null && e.pointerId !== d.pid)) return;
    if (!d.ativo) return fim();
    voltar(); pousar();
  }
  function tecla(e) { if (e.key === 'Escape' && d.ativo) { e.preventDefault(); e.stopPropagation(); cancelar(); } }
}
/** Onde inserir em arr (já sem o item) o que foi solto entre os itens visíveis: antes do seguinte ou logo depois do último, mesmo com outros ocultos por filtro. */
export function posicaoSolta(arr, { el, lista, antes }, seletor) {
  const ult = [...lista.querySelectorAll(`:scope > ${seletor}`)].filter((x) => x !== el).pop(), i = (x) => arr.findIndex((t) => t.id === x.dataset.id);
  const p = antes ? i(antes) : ult ? i(ult) + 1 : arr.length;
  return p < 0 ? arr.length : p;
}
export const estiloComum = (root) => { estilo('pjx', ESTILO_COMUM); root.classList.add('pjx-app'); };
export const estreita = (ctx) => ctx.root.clientWidth < 760;

// ================================================================= Kanban
const PRIO = { high: ['Alta', '#ff3b30', 3], medium: ['Média', '#ff9500', 2], low: ['Baixa', '#8e8e93', 1] };
const PRIO_PT = { urgente: 'high', alta: 'high', media: 'medium', baixa: 'low' };
const MODOS = [['atrasados', 'Atrasados'], ['semana', 'Próximos 7 dias'], ['alta', 'Prioridade alta'], ['livres', 'Sem responsável']];
const hex = (c) => { const s = String(c || '').trim(); return /^#[0-9a-f]{6}$/i.test(s) ? s : /^#[0-9a-f]{3}$/i.test(s) ? `#${[...s.slice(1)].map((x) => x + x).join('')}` : '#cccccc'; };
const cartao = (title = '', x = {}) => ({ id: novoId('card'), title, description: '', priority: 'medium', dueDate: '', assignee: '', tags: [], ...x });
const coluna = (title, color, cards = [], cais) => ({ id: novoId('col'), title, ...(color ? { color } : {}), cards, ...(cais ? { cais } : {}) });
const concluida = (c) => c.cais?.feito ?? /^(conclu|feit|pront[oa]|entreg|finaliz|encerr|done)/.test(semAcento(c.title).trim());
/** Cor de exibição para colunas sem cor própria (arquivos do PMOS): pelo sentido do nome. */
const corCol = (c) => c.color || (concluida(c) ? '#34c759' : [
  [/fazer|pend|ideia|backlog|entrada|recebid/, '#8e8e93'], [/andament|fazendo|curso|execu|analis/, '#007aff'], [/revis|valid|homolog|teste|aprova/, '#af52de'],
  [/aguard|esper|bloque|paus/, '#ff9500']
].find(([r]) => r.test(semAcento(c.title)))?.[1] || '#5856d6');
const TAGS = () => [{ id: 'tag-1', text: 'Urgente', color: '#ff3b30' }, { id: 'tag-2', text: 'Melhoria', color: '#34c759' }, { id: 'tag-3', text: 'Aguardando', color: '#ff9500' }];
const daqui = (n) => somaDias(hojeISO(), n);
const lista = (...t) => ({ checklist: t.map((x) => ({ texto: x.replace(/^\*/, ''), feito: x[0] === '*' })) });

const MODELOS = {
  vazio: () => ({ tags: TAGS(), columns: [coluna('A Fazer', '#8e8e93'), coluna('Em Andamento', '#007aff'), coluna('Concluído', '#34c759')] }),
  projeto: () => ({
    tags: [
      { id: 'tag-1', text: 'Documento', color: '#007aff' }, { id: 'tag-2', text: 'Reunião', color: '#af52de' }, { id: 'tag-3', text: 'Bloqueio', color: '#ff3b30' },
      { id: 'tag-4', text: 'Entrega', color: '#34c759' }
    ],
    columns: [
      coluna('Ideias', '#8e8e93', [cartao('Pesquisa de satisfação ao fim do projeto', { priority: 'low' }), cartao('Painel com os indicadores da entrega', { tags: ['tag-4'] })]),
      coluna(
        'A Fazer', '#ff9500',
        [
          cartao('Revisar riscos do cronograma', { priority: 'high', dueDate: daqui(2), tags: ['tag-1'], description: 'Atualizar a matriz e propor respostas para os três maiores riscos.' }),
          cartao('Marcar reunião de acompanhamento', { dueDate: daqui(4), tags: ['tag-2'] })
        ]
      ),
      coluna(
        'Em Andamento', '#007aff',
        [
          cartao(
            'Escrever o termo de abertura',
            { priority: 'high', assignee: 'Ana Souza', dueDate: daqui(1), tags: ['tag-1', 'tag-4'], cais: lista('*Objetivo e escopo', '*Partes interessadas', 'Orçamento', 'Assinaturas') }
          ),
          cartao('Levantar requisitos com as áreas', { assignee: 'Bruno Lima', tags: ['tag-2'], cais: lista('*Roteiro da entrevista', 'Consolidar respostas') })
        ],
        { limite: 3 }
      ),
      coluna('Em Revisão', '#af52de', [cartao('Plano de comunicação', { assignee: 'Carla Dias', dueDate: daqui(0), priority: 'medium', tags: ['tag-1'] })]),
      coluna('Concluído', '#34c759', [cartao('Definir a equipe do projeto', { assignee: 'Ana Souza', tags: ['tag-4'] })]),
    ],
  }),
  demandas: () => ({
    tags: [{ id: 'tag-1', text: 'Interno', color: '#5856d6' }, { id: 'tag-2', text: 'Externo', color: '#30b0c7' }, { id: 'tag-3', text: 'Prazo legal', color: '#ff3b30' }],
    columns: [
      coluna('Recebidas', '#8e8e93', [cartao('Pedido de informação', { tags: ['tag-2', 'tag-3'], priority: 'high', dueDate: daqui(5) })]),
      coluna('Em Análise', '#007aff', [cartao('Solicitação de acesso ao sistema', { tags: ['tag-1'], assignee: 'Bruno Lima' })], { limite: 5 }),
      coluna('Aguardando Resposta', '#ff9500', [cartao('Parecer da área técnica', { tags: ['tag-1'], dueDate: daqui(3) })]),
      coluna('Concluídas', '#34c759'),
    ],
  }),
  semana: () => ({
    tags: TAGS(),
    columns: [...['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'].map((d, i) => coluna(d, ['#007aff', '#5856d6', '#af52de', '#ff2d55', '#ff9500'][i])), coluna('Feito', '#34c759')]
  }),
};
const mini = (q) => `<div class="kbn-mini">${q.columns.slice(0, 6).map((c) => `<div><b style="--c:${c.color || '#8e8e93'}">${escHTML(c.title)}</b>${c.cards.slice(0, 3).map((k) => `<i>${escHTML(k.title)}</i>`).join('')}</div>`).join('')}</div>`;

export default {
  id: 'kanban', nome: 'Kanban', ext: 'kanban', nomeDoc: 'Quadro Kanban', largura: 1210, altura: 740,
  vazio: MODELOS.vazio,
  ler(texto) {
    const raw = JSON.parse(texto);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('não é um quadro Kanban');
    const tags = Array.isArray(raw.tags) ? raw.tags.filter((t) => t && typeof t === 'object').map((t) => ({ ...t, id: String(t.id || novoId('tag')), text: String(t.text ?? ''), color: hex(t.color) })) : [];
    // Arquivos antigos traziam a etiqueta inteira em cada cartão; cartões criados pela IA do PMOS traziam só o nome dela.
    const achar = (v) => {
      const obj = v && typeof v === 'object', nome = String(obj ? v.text ?? '' : v).trim();
      if (!nome) return null;
      let t = !obj && tags.find((x) => x.id === nome);
      t ||= tags.find((x) => x.text.toLowerCase() === nome.toLowerCase() && (!obj || x.color === hex(v.color)));
      if (!t && !obj && /^tag[-_]/.test(nome)) return null;
      if (!t) { t = { id: `tag-${tags.length + 1}`, text: nome, color: hex(obj ? v.color : '#8e8e93') }; while (tags.some((x) => x.id === t.id)) t.id = novoId('tag'); tags.push(t); }
      return t.id;
    };
    const columns = (Array.isArray(raw.columns) ? raw.columns : []).filter(Boolean).map((c) => ({
      ...c, id: String(c.id || novoId('col')), title: String(c.title ?? 'Sem nome'),
      cards: (Array.isArray(c.cards) ? c.cards : []).filter(Boolean).map((k) => ({
        ...k, id: String(k.id || novoId('card')), title: String(k.title ?? ''), description: String(k.description ?? ''), priority: PRIO[k.priority] ? k.priority : 'medium',
        dueDate: dataOk(k.dueDate), assignee: String(k.assignee ?? ''), tags: [...new Set((Array.isArray(k.tags) ? k.tags : []).map(achar).filter(Boolean))],
      })),
    }));
    return { ...raw, tags, columns };
  },
  gravar(e) {
    const limpar = (x) => {
      const { cais, ...resto } = x, util = Object.entries(cais || {}).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length));
      return util.length ? { ...resto, cais: Object.fromEntries(util) } : resto;
    };
    return {
      ...e,
      columns: e.columns.map((c) => limpar({
        ...c, cards: c.cards.map((k) => limpar({ ...k, title: k.title.trim() || 'Nova Tarefa', cais: k.cais && { ...k.cais, checklist: k.cais.checklist?.filter((i) => i.texto.trim()) } }))
      }))
    };
  },
  modelos: [['Em branco', 'vazio'], ['Projeto', 'projeto', 'Da ideia à entrega'], ['Demandas', 'demandas', 'Entrada, análise e resposta'], ['Semana', 'semana', 'Um dia por coluna']]
    .map(([nome, m, desc]) => ({ nome, desc, preview: mini(MODELOS[m]()), estado: MODELOS[m] })),

  montar(ctx) {
    estiloComum(ctx.root); estilo('kanban', ESTILO);
    let sel = null, compondo = null;
    const filtro = { texto: '', modo: '', pessoa: '', etiqueta: '' };
    const filtros = h('div.kbn-filtros'), quadro = h('div.kbn-quadro'), inspetor = h('aside.of-inspector');
    ctx.root.append(filtros, h('div.pm-main', quadro, inspetor));
    ctx.root.classList.toggle('ins-on', !estreita(ctx));
    const hist = historico(ctx, () => transicao(quadro, '.kbn-cartao', render));

    const cols = () => ctx.estado.columns, todos = () => cols().flatMap((c) => c.cards.map((k) => ({ k, c })));
    const onde = (id) => { for (const c of cols()) { const i = c.cards.findIndex((k) => k.id === id); if (i >= 0) return { c, i, k: c.cards[i] }; } return null; };
    const tag = (id) => ctx.estado.tags.find((t) => t.id === id);
    const nomes = () => [...new Set(todos().map(({ k }) => k.assignee.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const noModo = ({ k, c }, m) => ({
      atrasados: () => tomPrazo(k.dueDate, concluida(c)) === 'atrasado', semana: () => !!k.dueDate && !concluida(c) && diasAte(k.dueDate) >= 0 && diasAte(k.dueDate) <= 7,
      alta: () => k.priority === 'high' && !concluida(c), livres: () => !k.assignee.trim() && !concluida(c)
    }[m]());
    const filtrando = () => !!(filtro.texto.trim() || filtro.modo || filtro.pessoa || filtro.etiqueta);
    const casa = (k, c) => {
      if (filtro.modo && !noModo({ k, c }, filtro.modo)) return false;
      if (filtro.pessoa && k.assignee.trim() !== filtro.pessoa) return false;
      if (filtro.etiqueta && !k.tags.includes(filtro.etiqueta)) return false;
      const q = semAcento(filtro.texto.trim());
      return !q || semAcento([k.title, k.description, k.assignee, ...k.tags.map((t) => tag(t)?.text), ...(k.cais?.checklist || []).map((i) => i.texto)].join(' ')).includes(q);
    };
    const mudar = (chave) => { hist.registrar(chave); render(); };
    const deslizar = (fn) => transicao(quadro, '.kbn-cartao', fn);

    // ---------------------------------------------------------------- ações
    function selecionar(id, abrir = false) {
      sel = id;
      quadro.querySelectorAll('.kbn-cartao').forEach((c) => c.classList.toggle('sel', c.dataset.id === id));
      if (abrir) detalhes(true);
      renderInspetor();
    }
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDetalhes.classList.toggle('on', on); }
    const editarTitulo = () => { detalhes(true); renderInspetor(); const t = inspetor.querySelector('.pjx-titulo'); t?.focus(); t?.select(); };
    function mover(id, colId, pos) {
      const o = onde(id), alvo = cols().find((c) => c.id === colId);
      if (!o || !alvo) return;
      o.c.cards.splice(o.i, 1); alvo.cards.splice(pos ?? alvo.cards.length, 0, o.k);
      sel = id; deslizar(() => mudar());
      quadro.querySelector('.kbn-cartao.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    }
    function apagar(id) {
      const o = onde(id); if (!o) return;
      o.c.cards.splice(o.i, 1);
      const viz = o.c.cards[o.i] || o.c.cards[o.i - 1];
      sel = estreita(ctx) ? null : viz?.id || null;
      deslizar(() => mudar());
      if (estreita(ctx)) detalhes(false);
      aviso(ctx.root, `“${o.k.title || 'Cartão'}” apagado`, 'Desfazer', hist.desfazer);
    }
    function duplicar(id) {
      const o = onde(id); if (!o) return;
      const novo = { ...JSON.parse(JSON.stringify(o.k)), id: novoId('card') };
      o.c.cards.splice(o.i + 1, 0, novo); sel = novo.id; deslizar(() => mudar());
    }
    function criar(colId, frase) {
      const c = cols().find((x) => x.id === colId), r = interpretar(frase);
      if (!c || !r.texto) return;
      const tags = r.etiquetas.map((n) => ctx.estado.tags.find((t) => semAcento(t.text) === semAcento(n))?.id || novaTag(n).id);
      const pessoa = r.pessoa && (nomes().find((n) => semAcento(n).split(' ')[0] === semAcento(r.pessoa) || semAcento(n) === semAcento(r.pessoa)) || r.pessoa);
      const k = cartao(r.texto, { dueDate: r.data, assignee: pessoa || '', tags, ...(r.prioridade ? { priority: PRIO_PT[r.prioridade] } : {}) });
      c.cards.push(k); sel = k.id; mudar();
    }
    const novaTag = (text) => { const t = { id: novoId('tag'), text, color: CORES[(ctx.estado.tags.length * 4 + 5) % 10] }; ctx.estado.tags.push(t); return t; };
    function compor(colId) {
      compondo = colId ?? (sel && onde(sel)?.c.id) ?? cols()[0]?.id;
      if (!compondo) return novaColuna();
      const c = cols().find((x) => x.id === compondo);
      if (c?.cais?.recolhida) { c.cais.recolhida = undefined; hist.registrar(); }
      render();
      const n = quadro.querySelector('.kbn-novo'), l = n?.parentElement;
      n?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); n?.querySelector('textarea').focus({ preventScroll: true });
      if (l) l.scrollTop = l.scrollHeight;
    }
    function novaColuna() {
      const c = coluna('Nova coluna', CORES[(cols().length * 3 + 5) % 10]);
      cols().push(c); mudar(); quadro.scrollLeft = quadro.scrollWidth; renomear(c.id);
    }
    function renomear(colId) {
      const c = cols().find((x) => x.id === colId), t = quadro.querySelector(`.kbn-col[data-id="${CSS.escape(colId)}"] .kbn-nome`);
      if (!c || !t) return;
      const i = h('input.kbn-nome-ed', { value: c.title, 'aria-label': 'Nome da coluna' });
      let pronto = false;
      const ok = (salvar) => { if (pronto) return; pronto = true; if (salvar && i.value.trim()) c.title = i.value.trim(); mudar(); };
      i.addEventListener('blur', () => ok(true));
      i.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ok(e.key === 'Enter'); } });
      t.replaceWith(i); i.focus(); i.select();
    }
    function menuColuna(c, x, y, ancora) {
      const extra = (v) => { c.cais = { ...c.cais, ...v }; mudar(); }, i = cols().indexOf(c);
      const ir = (n) => { cols().splice(i, 1); cols().splice(i + n, 0, c); mudar(); };
      const botao = () => quadro.querySelector(`.kbn-col[data-id="${CSS.escape(c.id)}"] .kbn-menu`) || ancora;
      const ordenar = (f) => { c.cards.sort(f); deslizar(() => mudar()); };
      showMenu([
        { label: 'Novo cartão', action: () => compor(c.id) }, { label: 'Renomear', action: () => renomear(c.id) },
        { label: 'Cor…', action: () => popover(botao(), paleta(c.color, (v) => { closeMenu(); if (v) c.color = v; else delete c.color; mudar(); })) },
        { label: c.cais?.limite ? `Limite de cartões (${c.cais.limite})…` : 'Limite de cartões…', action: () => limite(c, botao()) },
        { sep: true },
        { label: 'Ordenar', submenu: [
          { label: 'Por prazo', action: () => ordenar((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9')) },
          { label: 'Por prioridade', action: () => ordenar((a, b) => PRIO[b.priority][2] - PRIO[a.priority][2]) },
          { label: 'Por título', action: () => ordenar((a, b) => a.title.localeCompare(b.title, 'pt-BR', { numeric: true })) },
        ] },
        { label: 'Cartões daqui estão concluídos', checked: concluida(c), action: () => extra({ feito: !concluida(c) }) },
        { label: 'Recolher coluna', action: () => extra({ recolhida: true }) },
        { sep: true },
        { label: 'Mover para a esquerda', disabled: i === 0, action: () => ir(-1) }, { label: 'Mover para a direita', disabled: i === cols().length - 1, action: () => ir(1) },
        { sep: true },
        {
          label: 'Apagar coluna',
          action: () => {
            cols().splice(i, 1);
            sel = null;
            mudar();
            aviso(ctx.root, `Coluna “${c.title}” apagada${c.cards.length ? ` com ${plural(c.cards.length, 'cartão', 'cartões')}` : ''}`, 'Desfazer', hist.desfazer);
          }
        },
      ], x, y, { owner: ancora });
    }
    function limite(c, ancora) {
      const n = h('b'), por = (v) => { c.cais = { ...c.cais, limite: Math.max(0, v) || undefined }; hist.registrar(`lim:${c.id}`); render(); pintar(); };
      const pintar = () => { n.textContent = c.cais?.limite || 'Sem limite'; };
      pintar();
      popover(
        ancora,
        h(
          'div.kbn-limite', h('p', 'Quantos cartões cabem nesta coluna ao mesmo tempo. Ela fica vermelha quando passa.'),
          h('div', h('button.btn', { onclick: () => por((c.cais?.limite || 0) - 1) }, '−'), n, h('button.btn', { onclick: () => por((c.cais?.limite || 0) + 1) }, '+'))
        )
      );
    }
    function menuCartao(id, x, y) {
      const o = onde(id); if (!o) return;
      selecionar(id);
      showMenu([
        { label: 'Abrir detalhes', action: () => (estreita(ctx) ? selecionar(id, true) : editarTitulo()) },
        { label: 'Mover para', submenu: cols().map((c) => ({ label: c.title, checked: c === o.c, action: () => c !== o.c && mover(id, c.id) })) },
        { label: 'Prioridade', submenu: Object.entries(PRIO).map(([v, [l]]) => ({ label: l, checked: o.k.priority === v, action: () => { o.k.priority = v; mudar(); } })) },
        {
          label: 'Etiquetas',
          submenu: ctx.estado.tags.length ? ctx.estado.tags.map((t) => ({ label: t.text, checked: o.k.tags.includes(t.id), action: () => alternarTag(o.k, t.id) })) : [{ label: 'Nenhuma etiqueta', disabled: true }]
        },
        {
          label: 'Prazo',
          submenu: [
            ['Hoje', 0], ['Amanhã', 1], ['Em uma semana', 7], ['Sem prazo', null]
          ].map(([label, n]) => ({ label, action: () => { o.k.dueDate = n == null ? '' : daqui(n); mudar(); } }))
        },
        { sep: true }, { label: 'Duplicar', action: () => duplicar(id) }, { label: 'Apagar cartão', action: () => apagar(id) },
      ], x, y);
    }
    const alternarTag = (k, id) => { k.tags = k.tags.includes(id) ? k.tags.filter((t) => t !== id) : [...k.tags, id]; mudar(); };
    function etiquetas(ancora) {
      const caixa = h('div.kbn-etq');
      const usos = (id) => todos().filter(({ k }) => k.tags.includes(id)).length;
      const desenhar = (foco) => {
        caixa.replaceChildren(h('div.pjx-topo', h('span', 'Etiquetas do quadro')), ...ctx.estado.tags.flatMap((t) => {
          const nome = h('input.pm-inline', { value: t.text, placeholder: 'Nome', 'data-id': t.id });
          nome.addEventListener('input', () => { t.text = nome.value; mudar(`etq:${t.id}`); });
          nome.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const n = novaTag(''); desenhar(n.id); } });
          const cores = paleta(t.color, (c) => { t.color = c; mudar(); desenhar(); }, false);
          cores.hidden = true;
          return [h('div.kbn-etq-linha', h(
            'button.kbn-bola', { style: { '--c': t.color }, 'aria-label': 'Trocar cor', onclick: () => { cores.hidden = !cores.hidden; } }
          ), nome, h('small', String(usos(t.id))), ib('x', 'Apagar etiqueta', () => {
            ctx.estado.tags = ctx.estado.tags.filter((x) => x !== t); todos().forEach(({ k }) => { k.tags = k.tags.filter((x) => x !== t.id); });
            if (filtro.etiqueta === t.id) filtro.etiqueta = '';
            mudar(); desenhar();
          })), cores];
        }), h('button.pm-add', { onclick: () => desenhar(novaTag('').id) }, '+ Nova etiqueta'));
        if (foco) caixa.querySelector(`input[data-id="${CSS.escape(foco)}"]`)?.focus();
      };
      desenhar();
      popover(ancora, caixa, () => { // criada e deixada sem nome some
        const sem = ctx.estado.tags.filter((t) => !t.text.trim()).map((t) => t.id);
        if (!sem.length) return;
        ctx.estado.tags = ctx.estado.tags.filter((t) => !sem.includes(t.id)); todos().forEach(({ k }) => { k.tags = k.tags.filter((t) => !sem.includes(t)); });
        mudar();
      });
    }

    // ---------------------------------------------------------------- desenho
    const pilula = (t, extra = '') => h(`span.pjx-pil${extra}`, { style: { '--c': t.color } }, t.text || 'Sem nome');
    function cartaoEl(k, c) {
      const fim = concluida(c), tom = tomPrazo(k.dueDate, fim), li = k.cais?.checklist || [], ok = li.filter((i) => i.feito).length, [rotulo, cor, n] = PRIO[k.priority];
      const pe = [
        barras(n, n === 2 ? 'var(--text-2)' : cor, `Prioridade ${rotulo.toLowerCase()}`),
        k.dueDate ? h(
          `span.kbn-dado.${tom || (fim ? 'feito' : 'normal')}`, { title: `Prazo: ${dataBR(k.dueDate)}`, html: ico(fim ? IC.certo : tom === 'atrasado' ? IC.alerta : IC.calendario) },
          rotuloData(k.dueDate)
        ) : null,
        li.length ? h(`span.kbn-dado${ok === li.length ? '.feito' : ''}`, { title: `${ok} de ${li.length} itens do checklist`, html: ico(IC.lista) }, `${ok}/${li.length}`) : null,
      ];
      return h(`article.kbn-cartao${sel === k.id ? '.sel' : ''}${fim ? '.fim' : ''}`, { 'data-id': k.id, style: k.cais?.cor ? { '--cor': k.cais.cor } : null },
        k.cais?.cor ? h('i.kbn-faixa') : null,
        k.tags.length ? h('div.kbn-tags', ...k.tags.map(tag).filter(Boolean).map((t) => pilula(t))) : null,
        h('div.kbn-titulo', k.title || 'Sem título'), k.description ? h('p.kbn-desc', k.description) : null,
        li.length ? h('div.pm-progress.kbn-prog', h('i', { style: { width: `${(ok / li.length) * 100}%`, '--c': ok === li.length ? '#34c759' : 'var(--accent)' } })) : null,
        h('footer.kbn-pe', ...pe, k.assignee.trim() ? h('span.kbn-quem', avatar(k.assignee)) : null));
    }
    const pintarCartao = (id) => {
      const o = onde(id), el = quadro.querySelector(`.kbn-cartao[data-id="${CSS.escape(id)}"]`);
      if (o && el) el.replaceWith(cartaoEl(o.k, o.c));
      renderFiltros();
    };
    function compositor(c) {
      const dica = h('div.kbn-dica');
      const pintar = (v = '') => {
        const r = interpretar(v), achados = [
          r.data && rotuloData(r.data, true), r.pessoa && `@${r.pessoa}`, r.prioridade && `Prioridade ${r.prioridade}`, ...r.etiquetas.map((e) => `#${e}`)
        ].filter(Boolean);
        dica.replaceChildren(...(achados.length ? achados.map((x) => h('span', x)) : v.trim() ? [] : [h('small', 'Ex.: Enviar ata sexta @Ana !alta #Reunião')]));
        const l = t?.closest('.kbn-lista'); if (l) l.scrollTop = l.scrollHeight;
      };
      let t = null;
      const ok = () => { const v = t.value; t.value = ''; if (v.trim()) { criar(c.id, v); compor(c.id); } };
      const sair = () => { if (compondo === c.id) { compondo = null; render(); } };
      t = areaAuto('', pintar, { ph: 'Título do cartão', classe: '.kbn-campo', aoEnter: ok });
      t.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); t.value = ''; sair(); } });
      t.addEventListener(
        'blur',
        () => setTimeout(
          () => { if (!t.isConnected || document.activeElement === t) return; const v = t.value; t.value = ''; compondo = null; if (v.trim()) criar(c.id, v); else render(); }, 120
        )
      );
      pintar();
      return h('div.kbn-novo', { 'data-fim': '' }, t, dica, h('div.kbn-acoes', h('button.btn.primary', { onclick: ok }, 'Adicionar'), h('button.btn', { onclick: sair }, 'Fechar')));
    }
    function colunaEl(c) {
      const vis = filtrando() ? c.cards.filter((k) => casa(k, c)) : c.cards, lim = c.cais?.limite, cheia = lim && c.cards.length > lim;
      const total = lim ? `${c.cards.length}/${lim}` : filtrando() ? `${vis.length} de ${c.cards.length}` : String(c.cards.length);
      const cab = h('header.kbn-cab', { title: c.cais?.recolhida ? 'Abrir coluna' : null }, h('i.pm-dot', { style: { '--c': corCol(c) } }), h('span.kbn-nome', c.title), h(
        `span.kbn-total${cheia ? '.cheia' : ''}`, { title: cheia ? 'Passou do limite da coluna' : null }, total
      ),
        ib('soma', `Novo cartão em ${c.title}`, () => compor(c.id), '.kbn-mais'), ib(
          'mais', 'Opções da coluna', (e) => { const r = e.currentTarget.getBoundingClientRect(); menuColuna(c, r.left, r.bottom + 4, e.currentTarget); }, '.kbn-menu'
        ));
      return h(`section.kbn-col${c.cais?.recolhida ? '.recolhida' : ''}${cheia ? '.cheia' : ''}`, { 'data-id': c.id, 'aria-label': c.title }, cab,
        h(
          'div.kbn-lista', { 'data-id': c.id }, ...vis.map((k) => cartaoEl(k, c)),
          compondo === c.id ? compositor(c) : h(
            'div.kbn-vazia', { 'data-fim': '', hidden: !!vis.length }, filtrando() && c.cards.length ? 'Nenhum cartão com este filtro' : 'Solte um cartão aqui'
          )
        ),
        compondo === c.id ? null : h('button.pm-add.kbn-add', { onclick: () => compor(c.id) }, '+ Adicionar cartão'));
    }
    function renderFiltros() {
      const t = todos(), f = (on, acao, ...kids) => h(
        `button.pjx-ficha${on ? '.on' : ''}`, { 'aria-pressed': String(!!on), onclick: () => { acao(); deslizar(render); } }, ...kids
      ), rx = filtros.scrollLeft;
      filtros.replaceChildren(...[
        ...MODOS.map(([m, l]) => [m, l, t.filter((x) => noModo(x, m)).length]).filter(([m, , n]) => n || filtro.modo === m).map(([m, l, n]) => f(
          filtro.modo === m, () => { filtro.modo = filtro.modo === m ? '' : m; }, m === 'atrasados' ? h('i.pm-dot', { style: { '--c': '#ff3b30' } }) : null, l, h('b', String(n))
        )),
        nomes().length ? h('span.of-sep') : null,
        ...nomes().map((n) => h(
          `button.kbn-pessoa${filtro.pessoa === n ? '.on' : ''}`,
          {
            title: `Só os cartões de ${n}`, 'aria-label': `Filtrar por ${n}`, 'aria-pressed': String(filtro.pessoa === n),
            onclick: () => { filtro.pessoa = filtro.pessoa === n ? '' : n; deslizar(render); }
          },
          avatar(n)
        )),
        ctx.estado.tags.length ? h('span.of-sep') : null,
        ...ctx.estado.tags.filter((x) => t.some(({ k }) => k.tags.includes(x.id)) || filtro.etiqueta === x.id).map((x) => h(
          'button.kbn-ftag', { 'aria-pressed': String(filtro.etiqueta === x.id), onclick: () => { filtro.etiqueta = filtro.etiqueta === x.id ? '' : x.id; deslizar(render); } },
          pilula(x, filtro.etiqueta === x.id ? '.cheia' : '')
        )),
        filtrando() ? h('button.kbn-limpar', { onclick: limparFiltros }, 'Limpar') : null,
        h('span.kbn-conta', plural(t.length, 'cartão', 'cartões')),
      ].filter(Boolean));
      filtros.scrollLeft = rx;
    }
    function limparFiltros() { Object.assign(filtro, { texto: '', modo: '', pessoa: '', etiqueta: '' }); campoBusca.value = ''; deslizar(render); }

    function resumo() {
      const t = todos(), fim = t.filter(({ c }) => concluida(c)).length, pct = t.length ? Math.round((fim / t.length) * 100) : 0, max = Math.max(1, ...cols().map((c) => c.cards.length));
      const abertos = t.filter(({ c }) => !concluida(c)), prox = abertos.filter(({ k }) => k.dueDate).sort((a, b) => a.k.dueDate.localeCompare(b.k.dueDate)).slice(0, 4);
      const carga = Object.entries(abertos.reduce((a, { k }) => { const n = k.assignee.trim(); a[n] = (a[n] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 7);
      return [
        topoDetalhes('Resumo do quadro', () => detalhes(false)),
        group(
          'Andamento', h('div.kbn-pct', h('b', `${pct}%`), h('span', `${fim} de ${plural(t.length, 'cartão concluído', 'cartões concluídos')}`)),
          h('div.pm-progress', h('i', { style: { width: `${pct}%`, '--c': '#34c759' } }))
        ),
        group(
          'Por coluna',
          ...cols().map((c) => h(
            'div.kbn-carga', h('span', c.title), h('div.pm-progress', h('i', { style: { width: `${(c.cards.length / max) * 100}%`, '--c': corCol(c) } })), h('b', String(c.cards.length))
          ))
        ),
        prox.length ? group(
          'Próximos prazos',
          ...prox.map(({ k }) => h(
            'button.kbn-prox', { onclick: () => { selecionar(k.id); quadro.querySelector('.kbn-cartao.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); } },
            h('span', k.title || 'Sem título'), h(`small.${tomPrazo(k.dueDate) || 'normal'}`, rotuloData(k.dueDate, true))
          ))
        ) : null,
        carga.length ? group('Cartões abertos por pessoa', ...carga.map(([n, q]) => h('div.kbn-gente', avatar(n), h('span', n || 'Sem responsável'), h('b', String(q))))) : null,
        h('p.of-muted.kbn-ajuda', 'Arraste os cartões entre as colunas ou use ⌥ com as setas. N cria um cartão, Enter abre, Delete apaga.'),
      ].filter(Boolean);
    }
    function ficha({ k, c, i }) {
      const grava = (campo) => (v) => { k[campo] = v; hist.registrar(`${campo}:${k.id}`); pintarCartao(k.id); };
      const cais = (v) => { k.cais = { ...k.cais, ...v }; }, li = [...(k.cais?.checklist || [])], prog = h('i');
      const progresso = () => {
        const n = li.filter((x) => x.feito).length;
        prog.style.width = `${li.length ? (n / li.length) * 100 : 0}%`;
        conta.textContent = li.length ? `${n} de ${li.length}` : '';
      }, conta = h('small');
      progresso();
      return [
        topoDetalhes('Cartão', () => { detalhes(false); }),
        areaAuto(k.title, grava('title'), { ph: 'Título', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }),
        group('Coluna', select(cols().map((x) => [x.id, x.title]), c.id, (v) => mover(k.id, v)),
          h(
            'div.kbn-ordem', h('span', `Posição ${i + 1} de ${c.cards.length}`),
            h('button.btn.small', { disabled: i === 0, 'aria-label': 'Subir', onclick: () => mover(k.id, c.id, i - 1) }, '↑'),
            h('button.btn.small', { disabled: i === c.cards.length - 1, 'aria-label': 'Descer', onclick: () => mover(k.id, c.id, i + 1) }, '↓')
          )),
        group('Prioridade', segmentos([['low', 'Baixa'], ['medium', 'Média'], ['high', 'Alta']], k.priority, (v) => { k.priority = v; mudar(); })),
        group('Prazo', botaoData(k.dueDate, (v) => { k.dueDate = v; mudar(); }, { feito: concluida(c) })),
        group('Responsável', campoPessoa(k.assignee, nomes(), grava('assignee'))),
        group(
          'Etiquetas',
          h(
            'div.kbn-escolha',
            ...ctx.estado.tags.map((t) => h('button', { 'aria-pressed': String(k.tags.includes(t.id)), onclick: () => alternarTag(k, t.id) }, pilula(t, k.tags.includes(t.id) ? '.cheia' : ''))),
            h('button.pjx-ficha', { onclick: (e) => etiquetas(e.currentTarget) }, 'Editar…')
          )
        ),
        group('Descrição', areaAuto(k.description, grava('description'), { ph: 'Detalhes, links, combinados…' })),
        group(
          null, h('div.of-glabel.kbn-check', 'Checklist', conta), li.length ? h('div.pm-progress', prog) : null,
          listaMarcavel(li, (t) => { cais({ checklist: li.map((x) => ({ ...x })) }); hist.registrar(t && `check:${k.id}`); progresso(); pintarCartao(k.id); })
        ),
        group('Cor do cartão', paleta(k.cais?.cor, (v) => { cais({ cor: v || undefined }); mudar(); })),
        h('div.kbn-fim', h('button.btn', { onclick: () => duplicar(k.id) }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: () => apagar(k.id) }, 'Apagar')),
      ];
    }
    function renderInspetor() {
      const o = sel && onde(sel), y = inspetor.dataset.de === (o ? sel : '') ? inspetor.scrollTop : 0;
      inspetor.replaceChildren(...(o ? ficha(o) : resumo()));
      inspetor.dataset.de = o ? sel : ''; inspetor.scrollTop = y;
    }
    function render() {
      if (hist.novo()) { sel = null; compondo = null; Object.assign(filtro, { texto: '', modo: '', pessoa: '', etiqueta: '' }); campoBusca.value = ''; }
      const pos = new Map([...quadro.querySelectorAll('.kbn-lista')].map((l) => [l.dataset.id, l.scrollTop])), x = quadro.scrollLeft;
      quadro.replaceChildren(
        ...cols().map(colunaEl), h('button.kbn-nova', { onclick: novaColuna }, h('span', { html: ico(IC.soma) }), cols().length ? 'Nova coluna' : 'Crie a primeira coluna')
      );
      quadro.scrollLeft = x;
      quadro.querySelectorAll('.kbn-lista').forEach((l) => { l.scrollTop = pos.get(l.dataset.id) || 0; });
      renderFiltros(); renderInspetor();
    }

    // ---------------------------------------------------------------- mouse, toque e teclado
    quadro.addEventListener('click', (e) => {
      const k = e.target.closest('.kbn-cartao'), rec = e.target.closest('.kbn-col.recolhida');
      if (rec) { const c = cols().find((x) => x.id === rec.dataset.id); c.cais = { ...c.cais, recolhida: undefined }; return mudar(); }
      if (k) return selecionar(k.dataset.id, estreita(ctx));
      if (!e.target.closest('button, input, textarea') && sel) selecionar(null);
    });
    quadro.addEventListener('dblclick', (e) => {
      const k = e.target.closest('.kbn-cartao'), cab = e.target.closest('.kbn-col:not(.recolhida) .kbn-cab');
      if (k) { sel = k.dataset.id; editarTitulo(); } else if (cab && !e.target.closest('button')) renomear(cab.parentElement.dataset.id);
    });
    quadro.addEventListener('contextmenu', (e) => {
      const k = e.target.closest('.kbn-cartao'), c = e.target.closest('.kbn-col');
      if ((!k && !c) || e.target.closest('input, textarea')) return;
      e.preventDefault();
      if (k) menuCartao(k.dataset.id, e.clientX, e.clientY); else menuColuna(cols().find((x) => x.id === c.dataset.id), e.clientX, e.clientY, null);
    });
    arrastavel(ctx.root, {
      item: '.kbn-cartao', lista: '.kbn-lista', zona: '.kbn-col', classe: 'pm-kanban', rolarX: () => quadro, aoSegurar: (el, x, y) => menuCartao(el.dataset.id, x, y),
      aoSoltar(s) {
        const o = onde(s.el.dataset.id), alvo = cols().find((c) => c.id === s.lista.dataset.id);
        if (!o || !alvo) return render();
        o.c.cards.splice(o.i, 1);
        alvo.cards.splice(posicaoSolta(alvo.cards, s, '.kbn-cartao'), 0, o.k);
        sel = o.k.id; mudar();
      },
    });
    arrastavel(ctx.root, {
      item: '.kbn-col', lista: '.kbn-quadro', area: '.kbn-cab', eixo: 'x', reto: true, classe: 'pm-kanban', rolarX: () => quadro,
      aoSegurar: (el, x, y) => menuColuna(cols().find((c) => c.id === el.dataset.id), x, y, null),
      aoSoltar() { const ordem = [...quadro.querySelectorAll('.kbn-col')].map((c) => c.dataset.id); cols().sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id)); mudar(); },
    });
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey) return;
      const o = sel && onde(sel), v = cols().filter((c) => !c.cais?.recolhida).map((c) => ({ c, ks: c.cards.filter((k) => casa(k, c)) }));
      if (/^Arrow/.test(e.key)) {
        e.preventDefault();
        const passo = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -1, ArrowDown: 1 }[e.key], lado = /Left|Right/.test(e.key);
        if (!o) { const p = v.find((x) => x.ks.length)?.ks[0]; return p && selecionar(p.id); }
        if (e.altKey && lado) { const c = cols()[cols().indexOf(o.c) + passo]; return c && mover(sel, c.id, Math.min(o.i, c.cards.length)); }
        if (e.altKey) return o.i + passo >= 0 && o.i + passo < o.c.cards.length && mover(sel, o.c.id, o.i + passo);
        const ci = v.findIndex((x) => x.c === o.c), ki = v[ci]?.ks.indexOf(o.k) ?? 0;
        let alvo = lado ? null : v[ci]?.ks[ki + passo];
        for (let j = ci + passo; lado && !alvo && v[j]; j += passo) alvo = v[j].ks[Math.min(ki, v[j].ks.length - 1)];
        if (alvo) { selecionar(alvo.id); quadro.querySelector('.kbn-cartao.sel')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
      } else if (e.altKey) return;
      else if (e.key === 'Enter' && o && !e.target.closest('button')) { e.preventDefault(); editarTitulo(); }
      else if ((e.key === 'Backspace' || e.key === 'Delete') && o) { e.preventDefault(); apagar(sel); }
      else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); compor(); }
      else if (e.key === '/') { e.preventDefault(); campoBusca.focus(); }
      else if (e.key === 'Escape') selecionar(null);
    });

    const campoBusca = busca('Buscar', (v) => { filtro.texto = v; render(); });
    const btnDetalhes = bigBtn('format', 'Detalhes', () => detalhes()); btnDetalhes.classList.toggle('on', !estreita(ctx));
    const btnColuna = bigBtn(IC.coluna, 'Coluna', novaColuna), btnTags = bigBtn(IC.etiqueta, 'Etiquetas', (e) => etiquetas(e.currentTarget));
    return {
      render,
      barra: [campoBusca, bigBtn('plus', 'Cartão', () => compor()), btnColuna, btnTags, btnDetalhes],
      menus: () => ({
        Editar: menuEditar(hist),
        Quadro: [{
          label: 'Novo cartão', shortcut: 'N', action: () => compor()
        }, { label: 'Nova coluna', action: novaColuna }, { label: 'Etiquetas…', action: () => etiquetas(btnTags) }, { sep: true },
          {
            label: 'Filtrar',
            submenu: [...MODOS.map(([m, label]) => ({ label, action: () => { filtro.modo = m; deslizar(render); } })), { sep: true }, { label: 'Limpar filtros', action: limparFiltros }]
          },
          {
            label: 'Abrir todas as colunas', action: () => { cols().forEach((c) => { if (c.cais?.recolhida) c.cais = { ...c.cais, recolhida: undefined }; }); mudar(); }
          }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => detalhes() }],
        Cartão: [{ label: 'Abrir', shortcut: '↩', action: () => sel && editarTitulo() }, { label: 'Duplicar', action: () => sel && duplicar(sel) }, { sep: true },
          ...[
            ['Mover para a próxima coluna', '⌥→', 1], ['Mover para a coluna anterior', '⌥←', -1]
          ].map(([label, shortcut, n]) => ({ label, shortcut, action: () => { const o = sel && onde(sel), c = o && cols()[cols().indexOf(o.c) + n]; if (c) mover(sel, c.id); } })),
          { sep: true }, { label: 'Apagar cartão', shortcut: '⌫', action: () => sel && apagar(sel) }],
      }),
      exportar: [{
        label: 'Lista em CSV (planilha)',
        action: () => baixarCSV(
          [
            ['Coluna', 'Cartão', 'Descrição', 'Prioridade', 'Prazo', 'Responsável', 'Etiquetas', 'Checklist'],
            ...todos().map(({ k, c }) => [
              c.title, k.title, k.description, PRIO[k.priority][0], dataBR(k.dueDate), k.assignee, k.tags.map((t) => tag(t)?.text).filter(Boolean).join(', '),
              (k.cais?.checklist || []).map((i) => `${i.feito ? '[x]' : '[ ]'} ${i.texto}`).join('\n')
            ])
          ],
          nomeDoc(ctx)
        )
      }],
      imprimir: () => `<style>@page{size:A4 landscape;margin:1.2cm}*{box-sizing:border-box}body{font:9.5pt -apple-system,Helvetica,Arial;color:#1d1d1f;margin:0}h1{font-size:18pt;margin:0}.s{color:#6e6e73;margin:2px 0 12px}.g{display:grid;grid-template-columns:repeat(${clamp(cols().length, 3, 5)},1fr);gap:10px;align-items:start}.c{border-top:4px solid var(--c);padding-top:6px}.c h2{font-size:11pt;margin:0 0 6px;display:flex;justify-content:space-between}.c h2 span{color:#6e6e73;font-weight:400}.k{border:1px solid #d1d1d6;border-radius:6px;padding:6px 8px;margin:0 0 6px;break-inside:avoid}.k b{display:block}.k p{margin:3px 0;color:#48484a;white-space:pre-wrap}.k small{color:#6e6e73}.k ul{list-style:none;margin:4px 0;padding:0}.a{color:#d70015;font-weight:600}.t{border:1px solid var(--c);border-radius:8px;padding:0 5px;font-size:7.5pt;margin-right:3px}</style>
<h1>${escHTML(nomeDoc(ctx))}</h1><div class="s">${new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })} · ${plural(todos().length, 'cartão', 'cartões')}</div><div class="g">${cols().map((c) => `<div class="c" style="--c:${escHTML(corCol(c))}"><h2>${escHTML(c.title)} <span>${c.cards.length}</span></h2>${c.cards.map((k) => `<div class="k"><b>${escHTML(k.title)}</b>${k.description ? `<p>${escHTML(k.description)}</p>` : ''}${k.cais?.checklist?.length ? `<ul>${k.cais.checklist.map((x) => `<li>${x.feito ? '☑' : '☐'} ${escHTML(x.texto)}</li>`).join('')}</ul>` : ''}<small>${[`Prioridade ${PRIO[k.priority][0].toLowerCase()}`, k.dueDate && `<span class="${tomPrazo(k.dueDate, concluida(c)) === 'atrasado' ? 'a' : ''}">${dataBR(k.dueDate)}</span>`, escHTML(k.assignee)].filter(Boolean).join(' · ')}</small>${k.tags.length ? `<div>${k.tags.map(tag).filter(Boolean).map((t) => `<span class="t" style="--c:${t.color}">${escHTML(t.text)}</span>`).join('')}</div>` : ''}</div>`).join('')}</div>`).join('')}</div>`,
    };
  },
};

const ESTILO_COMUM = `
#os { --pjx-tinta: #000; } #os[data-theme="dark"] { --pjx-tinta: #fff; }
.pjx-av { width: 24px; height: 24px; border-radius: 50%; display: inline-grid; place-items: center; flex: none; font-size: 9.5px; font-weight: 700; letter-spacing: .02em; color: #fff; background: linear-gradient(rgba(255, 255, 255, .22), rgba(255, 255, 255, 0)), var(--c); }
.pjx-av.vazio { background: none; color: var(--text-2); box-shadow: inset 0 0 0 1.2px var(--text-3); } .pjx-av svg { width: 14px; height: 14px; }
.pjx-prio { display: inline-grid; flex: none; } .pjx-prio svg { width: 13px; height: 13px; }
.pjx-marca { width: 18px; height: 18px; border-radius: 50%; border: 0; padding: 0; background: none; box-shadow: inset 0 0 0 1.5px var(--text-3); color: #fff; display: grid; place-items: center; flex: none; position: relative; transition: background .15s, box-shadow .15s; }
.pjx-marca::after { content: ""; position: absolute; inset: -7px; }
.pjx-marca svg { width: 13px; height: 13px; stroke-width: 2.4; opacity: 0; transform: scale(.4); transition: .18s cubic-bezier(.3, 1.6, .5, 1); }
.pjx-marca:hover, .pjx-marca.rhover { box-shadow: inset 0 0 0 1.5px var(--c, var(--accent)); }
.pjx-marca.on { background: var(--c, var(--accent)); box-shadow: none; } .pjx-marca.on svg { opacity: 1; transform: none; }
.pjx-ficha { height: 24px; padding: 0 10px; border: 0; border-radius: 12px; background: var(--field-bg); color: var(--text); font-size: 12px; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; flex: none; }
.pjx-ficha b { font-weight: 600; color: var(--text-2); font-variant-numeric: tabular-nums; } .pjx-ficha:hover { background: var(--selected); }
.pjx-ficha.on { background: var(--accent); color: #fff; } .pjx-ficha.on b { color: rgba(255, 255, 255, .85); } .pjx-ficha.on .pm-dot { background: #fff; }
.pjx-pil { display: inline-block; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; height: 18px; line-height: 18px; padding: 0 7px; border-radius: 9px; font-size: 10.5px; font-weight: 650; color: color-mix(in srgb, var(--c) 56%, var(--pjx-tinta)); background: color-mix(in srgb, var(--c) 17%, transparent); }
.pjx-pil.cheia { background: var(--c); color: #fff; text-shadow: 0 0 2px rgba(0, 0, 0, .35); }
.pjx-busca { width: 170px; height: 28px; border-radius: 8px; margin-right: 6px; -webkit-appearance: none; appearance: none; }
.pjx-seg { display: flex; } .pjx-seg button { flex: 1; height: 22px; padding: 0 6px; }
.pjx-topo { display: flex; align-items: center; justify-content: space-between; font-size: 12px; font-weight: 650; color: var(--text-2); min-height: 24px; }
.pjx-auto { resize: none !important; overflow: hidden; min-height: 0 !important; display: block; }
.pjx-titulo { width: 100%; border: 0; outline: none; border-radius: 7px; background: none; color: var(--text); font: 650 16px/1.3 var(--font); padding: 5px 7px; margin: 4px 0 2px -7px; width: calc(100% + 14px); }
.pjx-titulo:hover { background: var(--hover); } .pjx-titulo:focus { background: var(--win-bg); box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .4); }
.pjx-campo { display: flex; align-items: center; gap: 7px; } .pjx-campo > span { display: grid; }
.pjx-pessoas { display: flex; gap: 5px; flex-wrap: wrap; padding: 7px 0 0 31px; } .pjx-pessoas:empty { display: none; }
.pjx-pessoas button { border: 0; background: none; padding: 0; border-radius: 50%; opacity: .75; } .pjx-pessoas button:hover { opacity: 1; box-shadow: 0 0 0 2px rgba(var(--accent-rgb), .5); }
.pjx-data { width: 100%; min-height: 28px; border: 0; border-radius: 7px; background: var(--field-bg); color: var(--text); padding: 3px 9px; display: flex; align-items: center; gap: 7px; font-size: 13px; text-align: left; }
.pjx-data:hover, .pjx-data.open { box-shadow: 0 0 0 2px rgba(var(--accent-rgb), .4); } .pjx-data b { font-weight: 500; } .pjx-data small { margin-left: auto; color: var(--text-2); font-variant-numeric: tabular-nums; }
.pjx-data span { display: grid; color: var(--text-2); } .pjx-data svg { width: 16px; height: 16px; } .pjx-data.vazio b { color: var(--text-2); }
.pjx-data.atrasado b, .pjx-data.atrasado span { color: #ff3b30; } .pjx-data.hoje b, .pjx-data.hoje span { color: color-mix(in srgb, #ff9500 80%, var(--pjx-tinta)); }
.pjx-txt { outline: none; line-height: 20px; overflow-wrap: anywhere; cursor: text; -webkit-user-select: text; user-select: text; } .pjx-txt:empty::before { content: attr(data-ph); color: var(--text-3); }
.pjx-lista { display: flex; flex-direction: column; margin: 0 -4px; } .pjx-item { display: flex; align-items: center; gap: 6px; padding: 2px 4px; border-radius: 6px; }
.pjx-item .pjx-marca { width: 16px; height: 16px; } .pjx-item.feito .pm-inline { color: var(--text-2); text-decoration: line-through; }
.pjx-some { opacity: 0; } :hover > .pjx-some, .rhover > .pjx-some, :focus-within > .pjx-some, .sel > .pjx-some { opacity: 1; } @media (pointer: coarse) { .pjx-some { opacity: .6; } }
.pjx-cores { display: flex; flex-wrap: wrap; gap: 7px; } .pjx-cores[hidden] { display: none; }
.pjx-cores button { width: 18px; height: 18px; border-radius: 50%; border: 0; padding: 0; background: var(--c); box-shadow: inset 0 0 0 .5px rgba(0, 0, 0, .2); }
.pjx-cores .sem { background: linear-gradient(135deg, transparent 46%, #ff3b30 46% 54%, transparent 54%), var(--win-bg); box-shadow: inset 0 0 0 1px var(--text-3); } .pjx-cores .on { outline: 2px solid var(--accent); outline-offset: 2px; }
.pjx-perigo { color: #ff3b30; }
.pjx-pop { padding: 10px; border-radius: 12px; min-width: 0; max-width: calc(100vw - 16px); } .pjx-pop .pjx-cores { padding: 2px; max-width: 160px; }
.pjx-cal { width: 244px; } .pjx-atalhos { display: flex; gap: 4px; margin-bottom: 8px; } .pjx-atalhos .pjx-ficha { flex: 1; justify-content: center; padding: 0 4px; font-size: 11.5px; }
.pjx-mes { display: flex; align-items: center; } .pjx-mes b { flex: 1; padding-left: 6px; font-weight: 650; } .pjx-mes b::first-letter { text-transform: uppercase; }
.pjx-dias { display: grid; grid-template-columns: repeat(7, 1fr); gap: 1px; } .pjx-dias i { font: 600 10px var(--font); color: var(--text-2); text-align: center; padding: 5px 0 3px; }
.pjx-dias button { aspect-ratio: 1; border: 0; border-radius: 50%; background: none; color: var(--text); font-size: 12.5px; padding: 0; font-variant-numeric: tabular-nums; }
.pjx-dias button:hover { background: var(--hover); } .pjx-dias .fora { color: var(--text-3); } .pjx-dias .hoje { color: #ff3b30; font-weight: 700; } .pjx-dias .on { background: var(--accent) !important; color: #fff; font-weight: 650; }
.pjx-aviso { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 45; max-width: calc(100% - 24px); display: flex; align-items: center; gap: 14px; padding: 9px 16px; border-radius: 12px; background: var(--material-strong); color: var(--text); -webkit-backdrop-filter: blur(40px); backdrop-filter: blur(40px); box-shadow: 0 0 0 .5px var(--material-border), 0 10px 30px rgba(0, 0, 0, .25); animation: pjxSobe .25s cubic-bezier(.2, .8, .2, 1); }
.pjx-aviso span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pjx-aviso button { border: 0; background: none; color: var(--accent); font-weight: 600; padding: 0; } @keyframes pjxSobe { from { opacity: 0; transform: translate(-50%, 14px); } }
.pm-app.pjx-camada { background: none; pointer-events: none; z-index: 8700; display: block; overflow: hidden; }
.pjx-fantasma { position: absolute !important; left: 0; top: 0; margin: 0 !important; z-index: 2; will-change: transform; animation: pjxErgue .16s ease-out forwards; } @keyframes pjxErgue { to { box-shadow: 0 0 0 .5px rgba(0, 0, 0, .1), 0 16px 34px rgba(0, 0, 0, .26), 0 4px 10px rgba(0, 0, 0, .14); } }
.pjx-vaga { background: rgba(var(--accent-rgb), .1) !important; box-shadow: inset 0 0 0 1.5px rgba(var(--accent-rgb), .4) !important; } .pjx-vaga > * { visibility: hidden !important; }
#os.pjx-arrastando, #os.pjx-arrastando * { cursor: grabbing !important; }
.pm-app [data-alca] { touch-action: none; cursor: grab; }
#os[data-theme="dark"] .pjx-seg button.on { background: #636366; }
.pjx-app { container: pjx / inline-size; }
@container pjx (max-width: 760px) { .pjx-app.ins-on .of-inspector { position: absolute; z-index: 30; left: 0; right: 0; top: auto; bottom: 0; width: auto; height: min(82%, 600px); background: var(--win-bg); border: 0; border-radius: 16px 16px 0 0; padding: 12px 18px 28px; box-shadow: 0 -10px 40px rgba(0, 0, 0, .3); animation: pjxFolha .28s cubic-bezier(.2, .8, .2, 1); } }
@keyframes pjxFolha { from { transform: translateY(60%); opacity: .4; } }
@media (max-width: 760px) { .pjx-busca { margin-right: 2px; } }
`;

const ESTILO = `
.pm-kanban .of-inspector { width: 288px; }
.pm-kanban .pm-main { background: var(--pm-card-2); }
.kbn-filtros { display: flex; align-items: center; gap: 6px; padding: 7px 14px; border-bottom: 1px solid var(--separator); overflow-x: auto; scrollbar-width: none; flex: none; background: var(--win-bg); min-height: 39px; } .kbn-filtros::-webkit-scrollbar { display: none; }
.kbn-pessoa, .kbn-ftag { border: 0; background: none; padding: 0; flex: none; border-radius: 12px; display: grid; } .kbn-pessoa { margin-right: -2px; opacity: .85; } .kbn-pessoa:hover { opacity: 1; } .kbn-pessoa.on { opacity: 1; box-shadow: 0 0 0 2px var(--win-bg), 0 0 0 4px var(--accent); margin: 0 4px 0 2px; }
.kbn-limpar { border: 0; background: none; color: var(--accent); font-size: 12px; flex: none; } .kbn-conta { margin-left: auto; padding-left: 10px; font-size: 12px; color: var(--text-2); white-space: nowrap; }
.kbn-quadro { flex: 1; min-width: 0; display: flex; align-items: flex-start; gap: 12px; padding: 14px; overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain; position: relative; }
.kbn-col { width: 282px; max-height: 100%; flex: none; display: flex; flex-direction: column; border-radius: 13px; background: #ebebef; transition: background .15s; } #os[data-theme="dark"] .kbn-col { background: #1b1b1d; box-shadow: inset 0 0 0 .5px rgba(255, 255, 255, .07); }
.kbn-col.pjx-alvo { background: color-mix(in srgb, var(--accent) 9%, #ebebef); } #os[data-theme="dark"] .kbn-col.pjx-alvo { background: color-mix(in srgb, var(--accent) 16%, #1b1b1d); }
.kbn-cab { display: flex; align-items: center; gap: 8px; padding: 9px 6px 7px 13px; cursor: grab; } .kbn-cab .pm-dot { width: 9px; height: 9px; }
.kbn-nome { font-weight: 650; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .kbn-nome-ed { flex: 1; min-width: 0; border: 0; border-radius: 5px; outline: none; background: var(--win-bg); color: var(--text); font: 650 13px var(--font); padding: 2px 5px; margin: -2px 0 -2px -5px; box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .45); }
.kbn-total { font-size: 12px; color: var(--text-2); font-variant-numeric: tabular-nums; margin-right: auto; white-space: nowrap; } .kbn-total.cheia { color: #fff; background: #ff3b30; border-radius: 9px; padding: 1px 7px; font-weight: 650; }
.kbn-lista { display: flex; flex-direction: column; gap: 8px; padding: 2px 8px 8px; overflow-y: auto; overscroll-behavior-y: contain; position: relative; min-height: 8px; scrollbar-width: thin; }
.kbn-vazia { border-radius: 10px; border: 1.5px dashed var(--pm-line); color: var(--text-2); font-size: 12px; text-align: center; padding: 16px 8px; } .kbn-vazia[hidden], .pjx-vaga ~ .kbn-vazia { display: none; }
.kbn-add { margin: -2px 8px 8px; width: auto; color: var(--text-2); } .kbn-add:hover { color: var(--accent); }
.kbn-cartao { position: relative; flex: none; background: var(--pm-card); border-radius: 10px; padding: 10px 11px 9px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .07); display: flex; flex-direction: column; gap: 6px; -webkit-touch-callout: none; transition: box-shadow .15s; }
.kbn-cartao:hover, .kbn-cartao.rhover { box-shadow: 0 0 0 .5px var(--pm-line), 0 3px 10px rgba(0, 0, 0, .12); } .kbn-cartao.sel { box-shadow: 0 0 0 2px var(--accent), 0 3px 10px rgba(0, 0, 0, .1); }
.kbn-faixa { position: absolute; left: 0; top: 10px; bottom: 10px; width: 3.5px; border-radius: 0 3px 3px 0; background: var(--cor); }
.kbn-tags { display: flex; flex-wrap: wrap; gap: 4px; } .kbn-titulo { font-weight: 550; line-height: 1.35; overflow-wrap: anywhere; } .kbn-cartao.fim .kbn-titulo { color: var(--text-2); }
.kbn-desc { margin: 0; font-size: 12px; line-height: 1.4; color: var(--text-2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; } .kbn-prog { height: 4px; }
.kbn-pe { display: flex; align-items: center; gap: 9px; min-height: 18px; font-size: 11.5px; color: var(--text-2); } .kbn-quem { margin: -2px 0 -2px auto; display: grid; }
.kbn-dado { display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; font-variant-numeric: tabular-nums; } .kbn-dado svg { width: 13px; height: 13px; } .kbn-dado.feito { color: color-mix(in srgb, #34c759 70%, var(--pjx-tinta)); }
.kbn-dado.atrasado, .kbn-dado.hoje { height: 18px; padding: 0 7px 0 5px; border-radius: 9px; font-weight: 650; } .kbn-dado.atrasado { color: #fff; background: #ff3b30; } .kbn-dado.hoje { color: color-mix(in srgb, #ff9500 56%, var(--pjx-tinta)); background: rgba(255, 149, 0, .2); } .kbn-dado.breve { color: color-mix(in srgb, #ff9500 72%, var(--pjx-tinta)); font-weight: 600; }
.kbn-novo { flex: none; background: var(--pm-card); border-radius: 10px; padding: 9px 10px; box-shadow: 0 0 0 2px var(--accent); } .kbn-campo { width: 100%; border: 0; outline: none; background: none; color: var(--text); font: 550 13px/1.35 var(--font); padding: 0; }
.kbn-dica { display: flex; flex-wrap: wrap; gap: 4px; } .kbn-dica small { color: var(--text-2); font-size: 11px; margin-top: 4px; } .kbn-dica span { font-size: 11px; font-weight: 600; color: var(--accent); background: rgba(var(--accent-rgb), .12); border-radius: 8px; padding: 1px 7px; margin-top: 5px; }
.kbn-acoes { display: flex; gap: 6px; align-items: center; margin-top: 9px; }
.kbn-nova { flex: none; width: 190px; height: 40px; border-radius: 13px; border: 1.5px dashed var(--pm-line); background: none; color: var(--text-2); display: flex; align-items: center; justify-content: center; gap: 6px; } .kbn-nova:hover { color: var(--accent); border-color: var(--accent); } .kbn-nova svg { width: 15px; height: 15px; display: block; }
.kbn-col.recolhida { width: 42px; min-height: 180px; } .kbn-col.recolhida .kbn-cab { flex-direction: column; padding: 13px 0; flex: 1; justify-content: flex-start; } .kbn-col.recolhida .kbn-nome { writing-mode: vertical-rl; max-height: 260px; } .kbn-col.recolhida :is(.kbn-mais, .kbn-menu, .kbn-add, .kbn-lista > *) { display: none; } .kbn-col.recolhida .kbn-total { margin: 0; }
.kbn-ordem { display: flex; align-items: center; gap: 5px; font-size: 12px; color: var(--text-2); } .kbn-ordem span { flex: 1; } .kbn-ordem .btn[disabled] { opacity: .4; }
.kbn-escolha { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; } .kbn-escolha button:not(.pjx-ficha) { border: 0; background: none; padding: 0; max-width: 100%; display: grid; } .kbn-escolha .pjx-pil { height: 22px; line-height: 22px; border-radius: 11px; padding: 0 10px; font-size: 11.5px; } .kbn-escolha .pjx-ficha { height: 22px; font-size: 11.5px; }
.kbn-check { display: flex; } .kbn-check small { margin-left: auto; font-weight: 500; } .kbn-fim { display: flex; gap: 8px; padding-top: 12px; } .kbn-fim .btn { flex: 1; height: 26px; }
.kbn-pct { display: flex; align-items: baseline; gap: 8px; color: var(--text-2); font-size: 12px; } .kbn-pct b { font-size: 26px; color: var(--text); letter-spacing: -.02em; }
.kbn-carga { display: grid; grid-template-columns: 92px 1fr 22px; align-items: center; gap: 8px; font-size: 12px; } .kbn-carga span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .kbn-carga b { text-align: right; font-weight: 600; }
.kbn-prox { display: flex; gap: 8px; border: 0; background: none; padding: 3px 6px; margin: 0 -6px; border-radius: 6px; font-size: 12.5px; text-align: left; color: var(--text); } .kbn-prox:hover { background: var(--hover); } .kbn-prox span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .kbn-prox small { color: var(--text-2); } .kbn-prox small.atrasado { color: #ff3b30; font-weight: 650; } .kbn-prox small.hoje { color: color-mix(in srgb, #ff9500 75%, var(--pjx-tinta)); font-weight: 650; }
.kbn-gente { display: flex; align-items: center; gap: 8px; font-size: 12.5px; } .kbn-gente b { margin-left: auto; font-weight: 600; } .kbn-ajuda { margin: 12px 0 0; font-size: 11.5px; } @media (pointer: coarse) { .kbn-ajuda { display: none; } }
.kbn-limite { width: 210px; } .kbn-limite p { margin: 0 0 10px; font-size: 12px; color: var(--text-2); } .kbn-limite div { display: flex; align-items: center; justify-content: space-between; } .kbn-limite .btn { width: 34px; height: 26px; font-size: 15px; padding: 0; }
.kbn-etq { width: 236px; max-height: 60vh; overflow-y: auto; } .kbn-etq-linha { display: flex; align-items: center; gap: 6px; padding: 2px 0; } .kbn-etq-linha small { color: var(--text-2); } .kbn-bola { width: 16px; height: 16px; border-radius: 50%; border: 0; background: var(--c); flex: none; padding: 0; box-shadow: inset 0 0 0 .5px rgba(0, 0, 0, .2); } .kbn-etq .pjx-cores { padding: 4px 0 8px 22px; }
.kbn-mini { position: absolute; inset: 0; display: flex; gap: 4px; padding: 7px; background: #f5f5f7; font: 5.5px/1.3 -apple-system, Helvetica; color: #333; text-align: left; } .kbn-mini > div { flex: 1; min-width: 0; background: #e8e8ed; border-radius: 4px; padding: 3px; overflow: hidden; }
.kbn-mini b { display: block; font-size: 5.5px; white-space: nowrap; overflow: hidden; border-top: 2px solid var(--c); padding-top: 2px; } .kbn-mini i { display: block; font-style: normal; background: #fff; border-radius: 2px; padding: 2px 3px; margin-top: 3px; box-shadow: 0 .5px 1px rgba(0, 0, 0, .15); max-height: 18px; overflow: hidden; }
@media (max-width: 760px) {
  .kbn-quadro { padding: 10px; gap: 10px; scroll-snap-type: x proximity; scroll-padding: 10px; } #os.pjx-arrastando .kbn-quadro { scroll-snap-type: none; }
  .kbn-col { width: min(300px, 82vw); scroll-snap-align: start; } .kbn-filtros { padding: 7px 10px; }
}
`;
