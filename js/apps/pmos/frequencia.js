import { h, clamp, onContext, pickFiles } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs, DIRS } from '../../vfs.js';
import { appData } from '../../store.js';
import { launch } from '../../core.js';
import { showMenu, closeMenu } from '../../system.js';
import { abrirDocumento, estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { group, escHTML, ico, lib, entregar, semExt, imprimir } from '../escritorio/comum.js';
import {
  IC, aoColarLinhas, areaAuto, avatar, aviso, baixarCSV, busca, dataOk, encher, escolherData, estiloComum, estreita, historico, ib, isoLocal, meioDia, menuEditar, nomeDoc, plural, popover,
  salvarSozinho, segmentos, semAcento, somaDias, teclas, topoDetalhes,
} from './kanban.js';

// ================================================================= peças usadas também pelo Diário de Classe e pela Base Curricular
export const num = (v, casas = 1) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: casas });
export const diaSemana = (iso, f = 'long') => meioDia(iso).toLocaleDateString('pt-BR', { weekday: f }).replace('.', '');
export const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const dataLonga = (iso, semana = true) => maiuscula(meioDia(iso).toLocaleDateString('pt-BR', { ...(semana ? { weekday: 'long' } : {}), day: 'numeric', month: 'long', ...(iso.slice(0, 4) === hojeISO().slice(0, 4) ? {} : { year: 'numeric' }) }));
export const lista = (v) => (Array.isArray(v) ? v : []);
export const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

export const arquivosDe = async (ext) => (await vfs.all()).filter((n) => n.type === 'file' && n.path.toLowerCase().endsWith(`.${ext}`) && !n.path.startsWith(`${DIRS.trash}/`));
/** Abre o último arquivo do app. Sem nenhum (ou com uma janela já aberta, como em Arquivo › Novo), começa um documento, com os modelos. */
export function abrirUltimo(def) {
  let abrindo = null; // dois cliques seguidos no Dock abrem uma janela só
  async function abrir(args, app) {
    let { path } = args;
    if (!path && !args.modelo && !args.novo && !wm.windowsOf(app.id).length) {
      path = appData.get(`${def.id}.arquivo`);
      if (!path || !(await vfs.exists(path))) path = (await arquivosDe(def.ext)).sort((a, b) => b.mtime - a.mtime)[0]?.path;
    }
    if (path) appData.set(`${def.id}.arquivo`, path);
    const win = await abrirDocumento(def, { ...args, path }, app);
    win?.data.aberto?.();
    if (args.dia) win?.data.irPara?.(args.dia);
    return win;
  }
  return (args, app) => (args.path || args.novo ? abrir(args, app) : abrindo ||= abrir(args, app).finally(() => { abrindo = null; }));
}

/** Barra lateral (fichas na tela estreita) com as visões do documento e os outros arquivos do mesmo app. */
export function navegar(ctx, def, { visoes, ir, rotulo, novo, extra }) {
  const lado = h('nav.pm-side.edu-lado'), fichas = h('div.edu-fichas'), outros = h('div');
  let arquivos = [];
  async function trocar(path) {
    const velha = ctx.win, ja = wm.windowsOf(ctx.app.id).find((w) => w.data.path === path);
    if (ja) return wm.restore(ja);
    const r = wm.rect(velha), { state, tiled } = velha, nova = await launch(ctx.app.id, { path });
    if (!nova) return null;
    if (state === 'normal') { wm.setRect(nova, r); nova.tiled = tiled; nova.prev = velha.prev; } else if (nova.state !== 'zoomed') wm.zoom(nova, { force: true, animate: false });
    if (velha.data.path) wm.close(velha); // documento sem arquivo continua aberto
    return nova;
  }
  const criar = () => launch(ctx.app.id, { novo: true });
  function pintarArquivos() {
    encher(outros, h('div.pm-side-head', rotulo), arquivos.map((n) => h(`div.pm-side-item.edu-arq${n.path === ctx.arquivo ? '.atual' : ''}`, { role: 'button', title: n.path, onclick: () => trocar(n.path) }, h('i.pm-dot'), h('span', semExt(n.path)))),
      ctx.arquivo ? null : h('div.pm-side-item.edu-arq.atual', h('i.pm-dot'), h('span', 'Sem salvar')), h('button.pm-add', { onclick: criar }, `+ ${novo}`));
  }
  const ler = async () => { arquivos = (await arquivosDe(def.ext)).sort((a, b) => semExt(a.path).localeCompare(semExt(b.path), 'pt-BR', { numeric: true })); if (ctx.root.isConnected) pintarArquivos(); };
  ctx.win.el.addEventListener('scroll', () => ctx.win.el.scrollTo(0, 0)); // focar um campo perto da borda rolava a moldura da janela
  const parar = vfs.on('change', ler), sair = wm.on('close', (w) => { if (w === ctx.win) { parar(); sair(); } });
  ctx.win.data.aberto = pintarArquivos; // só depois de abrir se sabe qual é o arquivo
  ler();
  return {
    lado, fichas,
    pintar(atual, contas = {}) {
      encher(lado, Object.entries(visoes).map(([k, [nome, icone]]) => h(`div.pm-side-item${atual === k ? '.sel' : ''}`, { role: 'button', 'aria-current': atual === k ? 'page' : null, onclick: () => ir(k) }, h('span.edu-ic', { html: ico(icone) }), h('span', nome), contas[k] ? h('span.pm-count', String(contas[k])) : null)), extra?.(), outros);
      const turmas = h('button.pjx-ficha', { onclick: () => { const r = turmas.getBoundingClientRect(); showMenu([...arquivos.map((n) => ({ label: semExt(n.path), checked: n.path === ctx.arquivo, action: () => trocar(n.path) })), { sep: true }, { label: novo, action: criar }], r.left, r.bottom + 4, { owner: turmas }); } }, rotulo, h('span', { html: ico(IC.baixo) }));
      encher(fichas, Object.entries(visoes).map(([k, [nome]]) => h(`button.pjx-ficha${atual === k ? '.on' : ''}`, { onclick: () => ir(k) }, nome, contas[k] ? h('b', String(contas[k])) : null)), turmas);
      const on = fichas.querySelector('.on'); if (on) fichas.scrollLeft = on.offsetLeft - 40;
      pintarArquivos();
    },
  };
}

/** Folha que desce da barra de título. botoes: [{ label, padrao, acao }]; acao que devolve false mantém a folha aberta. */
export function folha(ctx, { titulo, texto, corpo, botoes, larga }) {
  const antes = document.activeElement;
  const fechar = () => { fundo.classList.add('sai'); setTimeout(() => fundo.remove(), 170); if (antes?.isConnected) antes.focus?.({ preventScroll: true }); };
  const usar = async (b) => { if ((await b.acao?.()) !== false) fechar(); };
  const bs = botoes.map((b) => h(`button.btn${b.padrao ? '.primary' : ''}`, { onclick: () => usar(b) }, b.label));
  const fundo = h('div.edu-fundo', h(`div.edu-folha${larga ? '.larga' : ''}`, { role: 'dialog', 'aria-label': titulo }, h('h2', titulo), texto ? h('p', texto) : null, corpo, h('div.edu-pe', ...bs)));
  fundo.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fechar(); }
    else if (e.key === 'Enter' && !e.target.matches('textarea, button')) { e.preventDefault(); bs[botoes.findIndex((b) => b.padrao)]?.click(); }
  });
  ctx.root.append(fundo);
  return { fechar, botoes: bs, el: fundo };
}
/** Rola só a caixa até mostrar el (scrollIntoView mexeria também na janela). folga: o que fica coberto em cima, à direita, embaixo e à esquerda. */
export function mostrarEm(caixa, el, [c, d, b, e] = [8, 8, 8, 8]) {
  if (!caixa || !el) return;
  const q = caixa.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.top < q.top + c) caixa.scrollTop -= q.top + c - r.top; else if (r.bottom > q.bottom - b) caixa.scrollTop += r.bottom - q.bottom + b;
  if (r.left < q.left + e) caixa.scrollLeft -= q.left + e - r.left; else if (r.right > q.right - d) caixa.scrollLeft += r.right - q.right + d;
}
/** Textos que crescem sozinhos (areaAuto) se ajustam quando a largura da caixa muda. */
export function remedir(caixa) {
  let w = 0;
  new ResizeObserver(() => { if (caixa.clientWidth === w || !caixa.clientWidth) return; w = caixa.clientWidth; caixa.querySelectorAll('.pjx-auto').forEach((t) => { t.style.height = '0'; t.style.height = `${t.scrollHeight}px`; }); }).observe(caixa);
  return caixa;
}
export const folhaAberta = (ctx) => !!ctx.root.querySelector('.edu-fundo');
export const ligar = (rotulo, on, fn, dica) => h('label.edu-liga', h('span', rotulo, dica ? h('small', dica) : null), h(`button.switch${on ? '.on' : ''}`, { role: 'switch', 'aria-checked': String(!!on), 'aria-label': rotulo, onclick: () => fn(!on) }));
export const linhaCampo = (rotulo, campo) => h('label.edu-campo', h('span', rotulo), campo);
export function campo(valor, aoMudar, { ph = '', tipo = 'text', ...x } = {}) {
  const i = h('input.pm-field', { value: valor ?? '', placeholder: ph, type: tipo, ...x });
  i.addEventListener('input', () => aoMudar(i.value, i));
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') i.blur(); });
  return i;
}
export const vazio = (icone, titulo, texto, ...acoes) => h('div.pm-empty.edu-vazio', h('span', { html: ico(icone) }), h('b', titulo), texto ? h('span.edu-vtxt', texto) : null, acoes.length ? h('div.edu-acoes', ...acoes) : null);
export const numero = (rotulo, valor, pe) => h('div.pm-stat', h('small', rotulo), h('b', valor), pe ? h('span.edu-sub', pe) : null);

/** Etiqueta que aparece ao passar o mouse (ou focar) em quem tem data-dica="valor|detalhe". */
function comDica(caixa) {
  let t = null;
  const tirar = () => { t?.remove(); t = null; };
  const por = (ev) => {
    const m = ev.target.closest?.('[data-dica]');
    if (!m) return tirar();
    if (!t) caixa.append(t = h('div.edu-dica'));
    const [forte, resto] = m.dataset.dica.split('|');
    encher(t, h('b', forte), resto ? h('span', resto) : null);
    const a = caixa.getBoundingClientRect(), b = m.getBoundingClientRect(), topo = (m.querySelector('i') || m).getBoundingClientRect().top;
    t.style.left = `${clamp(b.left - a.left + b.width / 2 - t.offsetWidth / 2, 0, Math.max(0, a.width - t.offsetWidth))}px`;
    t.style.top = `${topo - a.top - t.offsetHeight - 6}px`;
    return null;
  };
  for (const [ev, fn] of [['pointerover', por], ['focusin', por], ['pointerleave', tirar], ['focusout', tirar]]) caixa.addEventListener(ev, fn);
  return caixa;
}
/** Topo do eixo em número redondo, com metade também inteira. */
const topoEixo = (n) => { if (n <= 1) return 1; const p = 10 ** Math.floor(Math.log10(n)); return n <= 10 ? Math.ceil(n / 2) * 2 : [1, 2, 3, 4, 5, 6, 8, 10].map((x) => x * p).find((x) => x >= n); };
/** Colunas de uma série. itens: [{ v, r (rótulo do eixo), d ('valor|detalhe'), fraca, topo (número em cima) }] */
export function colunas(itens, { max = topoEixo(Math.max(1, ...itens.map((i) => i.v || 0))), meta, altura = 150, fmt = (v) => num(v, 0) } = {}) {
  const marcas = max === 1 ? [0, 1] : [0, .5, 1];
  return comDica(h('div.edu-graf', { style: { '--h': `${altura}px` } },
    h('div.edu-grade', marcas.map((m) => h('span', { style: { bottom: `${m * 100}%` } }, h('small', fmt(m * max)))), meta == null ? null : h('span.meta', { style: { bottom: `${(meta / max) * 100}%` } })),
    h('div.edu-cols', itens.map((i) => h(`div.edu-col${i.fraca ? '.fraca' : ''}`, { tabindex: 0, role: 'img', 'data-dica': i.d, 'aria-label': i.d.replace('|', ', ') },
      i.topo ? h('b', { style: { bottom: `${((i.v || 0) / max) * 100}%` } }, i.topo) : null, h('i', { style: { height: `${i.v ? Math.max(1.5, (i.v / max) * 100) : 0}%` } }), i.r ? h('small', i.r) : null)))));
}
/** Barras deitadas: [{ r, v, t (texto do valor), feito (parte cheia) }] */
export function barras(itens, max = Math.max(1, ...itens.map((i) => i.v))) {
  return h('div.edu-barras', itens.map((i) => h('div', h('span', { title: i.r }, i.r), h('div.edu-trilho', h(`i${i.feito == null ? '' : '.claro'}`, { style: { width: `${(i.v / max) * 100}%` } }), i.feito ? h('i', { style: { width: `${(i.feito / max) * 100}%` } }) : null), h('b', i.t ?? num(i.v)))));
}
export const IMPRESSO = 'body{font:10pt -apple-system,Helvetica,Arial;color:#1d1d1f;margin:0}h1{font-size:18pt;margin:0}h2{font-size:12.5pt;margin:16px 0 6px}.s{color:#6e6e73;margin:2px 0 12px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #d1d1d6;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f2f2f7;font-size:8.5pt}tr{break-inside:avoid}thead{display:table-header-group}.c{text-align:center}.n{text-align:right;white-space:nowrap}';

// ================================================================= Frequência e Notas
const MARCA = { P: ['Presente', '#34c759'], F: ['Falta', '#ff3b30'], J: ['Falta justificada', '#ff9500'] };
const COR = { bom: '#34c759', aviso: '#ff9500', ruim: '#ff3b30', '': '#8e8e93' };
const ICV = {
  chamada: '<rect x="4" y="3.5" width="12" height="13.5" rx="2.2"/><path d="m6.8 8 1.2 1.2L10 7M6.8 13l1.2 1.2L10 12M12.2 8.4h1.6M12.2 13.4h1.6"/>', grade: '<rect x="3" y="4" width="14" height="12.5" rx="2"/><path d="M3 8h14M7.7 4v12.5M12.3 8v8.5M3 12.2h14"/>',
  notas: '<path d="m10 3.4 2 4.2 4.6.6-3.4 3.1.9 4.6L10 13.6l-4.1 2.3.9-4.6L3.4 8.2 8 7.6z"/>', gente: '<circle cx="7.5" cy="7.2" r="2.7"/><path d="M2.6 16c.4-2.8 2.3-4.2 4.9-4.2s4.5 1.4 4.9 4.2M12.9 4.9a2.6 2.6 0 0 1 0 4.8M14.4 12c1.7.5 2.7 1.8 3 4"/>',
  resumo: '<path d="M4 16V10M8.2 16V5M12.4 16v-4.5M16.6 16V7.5"/>', lista: '<path d="M7 5.5h10M7 10h10M7 14.5h10M3.2 5.5h.1M3.2 10h.1M3.2 14.5h.1"/>',
};
const VISOES = { chamada: ['Chamada', ICV.chamada], frequencia: ['Frequência', ICV.grade], notas: ['Notas', ICV.notas], alunos: ['Alunos', ICV.gente], resumo: ['Resumo', ICV.resumo] };
const pct = (v) => (v == null ? '–' : `${num(v)}%`);
/** "7,5" → 7.5; vazio → null; texto que não é número → undefined. */
const lerNum = (s) => { const t = String(s).trim().replace(/\s/g, ''); if (!t) return null; const n = Number(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); return Number.isFinite(n) && n >= 0 ? n : undefined; };
/** O PMOS grava P, F e, em arquivos antigos, J ou outras formas escritas à mão. */
function lerMarca(v) {
  const s = semAcento(v).trim();
  if (/^[pfj]/.test(s)) return s[0].toUpperCase();
  if (/^(0|a|n|na|nao|aus.*|abon.*|atest.*|licen.*|[✗✘❌🔴])$/u.test(s)) return 'F';
  return /^(1|s|sim|ok|v|x|c|comp.*|[✓✔☑✅🟢])$/u.test(s) ? 'P' : '';
}

// ---------------------------------------------------------------- contas (valem também para o Diário de Classe)
const regras = (e) => e.settings.cais || {};
const datas = (e) => [...new Set(e.settings.attendanceDates)].sort();
const presenca = (e, id, d) => e.attendance[id]?.[d] || '';
const marcadas = (e, d) => { const r = { P: 0, F: 0, J: 0, total: 0 }; for (const s of e.students) { const v = presenca(e, s.id, d); if (v) { r[v]++; r.total++; } } return r; };
function frequencia(e, id, ds = datas(e)) {
  const hoje = hojeISO(), r = { P: 0, F: 0, J: 0 };
  for (const d of ds) if (d <= hoje && presenca(e, id, d)) r[presenca(e, id, d)]++;
  const total = r.P + r.F + r.J, faltas = r.F + (regras(e).abonar ? 0 : r.J);
  return { ...r, total, faltas, pct: total ? ((total - faltas) / total) * 100 : null, resta: Math.floor((ds.length * (100 - e.settings.attendanceTarget)) / 100 + 1e-9) - faltas };
}
const porMedia = (e) => (regras(e).calculo || (e.settings.activities.some((a) => a.weight !== 1) ? 'media' : 'soma')) === 'media';
/** Enquanto a turma está aberta, só contam as avaliações já lançadas para o aluno; encerrada, a que falta vale zero. */
function nota(e, id) {
  const media = porMedia(e);
  let soma = 0, base = 0, lancadas = 0;
  for (const a of e.settings.activities) {
    const v = e.grades[id]?.[a.id], tem = Number.isFinite(v);
    if (tem) lancadas++; else if (!regras(e).encerrada) continue;
    soma += media ? ((tem ? v : 0) / a.maxScore) * a.weight : tem ? v : 0;
    base += media ? a.weight : a.maxScore;
  }
  const p = base && lancadas ? (soma / base) * 100 : null;
  return { pct: p, lancadas, valor: p == null ? null : media ? p / 10 : Math.round(soma * 100) / 100 };
}
const tom = (v, alvo) => (v == null ? '' : v >= alvo - 1e-9 ? 'bom' : v >= alvo * .65 ? 'aviso' : 'ruim');
function situacao(e, id, ds) {
  const f = frequencia(e, id, ds), n = nota(e, id), tf = tom(f.pct, e.settings.attendanceTarget), tn = tom(n.pct, e.settings.gradeTarget), fim = regras(e).encerrada;
  const t = [tf, tn].includes('ruim') ? 'ruim' : [tf, tn].includes('aviso') ? 'aviso' : tf || tn, baixaF = tf && tf !== 'bom', baixaN = tn && tn !== 'bom';
  return {
    f, n, tf, tn, t: fim && t && t !== 'bom' ? 'ruim' : t, motivo: [baixaF && 'frequência', baixaN && 'nota'].filter(Boolean).join(' e '),
    nome: !t ? 'Sem lançamentos' : fim ? (t === 'bom' ? 'Aprovado' : baixaF ? 'Reprovado por falta' : 'Reprovado por nota') : { bom: 'Na meta', aviso: 'Atenção', ruim: 'Em risco' }[t],
  };
}
const media = (v) => { const l = v.filter((x) => x != null); return l.length ? l.reduce((a, b) => a + b, 0) / l.length : null; };
/** Aulas e chamadas de uma turma, para o Diário de Classe. null quando o arquivo não existe mais. */
export async function lerTurma(path) {
  const n = path && await vfs.get(path); if (!n?.blob) return null;
  try { const e = def.ler(await n.blob.text()); return { path, nome: e.settings.courseName || semExt(path), alunos: e.students.length, datas: datas(e), dia: (d) => marcadas(e, d) }; } catch { return null; }
}

// ---------------------------------------------------------------- lista de alunos colada ou de arquivo
function lerCSV(texto) {
  const linhas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim()), com = (s) => linhas.filter((l) => l.includes(s)).length;
  const sep = com('\t') ? '\t' : com(';') > linhas.length / 2 ? ';' : com(',') > linhas.length / 2 ? ',' : null;
  if (!sep) return linhas.map((l) => [l.replace(/^"|"$/g, '')]);
  return linhas.map((l) => {
    const out = ['']; let aspas = false;
    for (let i = 0; i < l.length; i++) {
      if (l[i] === '"') { if (aspas && l[i + 1] === '"') { out[out.length - 1] += '"'; i++; } else aspas = !aspas; } else if (l[i] === sep && !aspas) out.push(''); else out[out.length - 1] += l[i];
    }
    return out.map((c) => c.trim());
  });
}
const limparNome = (s) => String(s ?? '').replace(/^\s*(?:[-*•–]|\d{1,3}\s*[.)ºª-])\s*|^\s*\d{1,3}\s+(?=\p{L})/u, '').replace(/\s+/g, ' ').trim();
const capitalizar = (s) => s.toLocaleLowerCase('pt-BR').replace(/(^|[\s'-])(\p{L}+)/gu, (_, a, p) => (a === ' ' && /^(de|da|do|das|dos|e)$/.test(p) ? a + p : a + maiuscula(p)));
/** Linhas → [{ name, enrollment, campos: { rótulo: valor } }]. Reconhece cabeçalho, número de ordem, matrícula, e-mail e telefone. */
export function lerAlunos(linhas) {
  if (!linhas.length) return [];
  const cab = linhas[0].map((c) => semAcento(c).trim()), eNome = (c) => /^(nome|alun[oa]|estudante|participante|name|student)/.test(c), temCab = cab.some(eNome);
  const corpo = temCab ? linhas.slice(1) : linhas, n = Math.max(...linhas.map((l) => l.length));
  const tipos = Array.from({ length: n }, (_, j) => {
    const vs = corpo.map((l) => String(l[j] ?? '').trim()).filter(Boolean), maioria = (r) => vs.length && vs.filter((v) => r.test(v)).length > vs.length / 2;
    if (temCab) {
      if (j === cab.findIndex(eNome)) return 'nome';
      if (/^(n|no|nº|n\.º|num|numero|#|ordem|chamada)$/.test(cab[j] || '')) return '';
      return /matric|^ra$|^rm$|registro/.test(cab[j] || '') ? 'matricula' : cab[j] ? `campo:${linhas[0][j].trim()}` : '';
    }
    if (maioria(/@/)) return 'campo:E-mail';
    if (maioria(/^\(?\d{2}\)?\s?9?\d{4}-?\d{4}$/)) return 'campo:Telefone';
    if (maioria(/^[\d.\-/]+$/)) return vs.every((v, i) => +v === i + 1) ? '' : 'matricula';
    return maioria(/\p{L}{2}/u) ? 'nome' : '';
  });
  const iNome = tipos.indexOf('nome');
  if (iNome < 0) return [];
  const gritando = corpo.filter((l) => { const s = String(l[iNome] ?? ''); return s && s === s.toLocaleUpperCase('pt-BR') && /\p{L}/u.test(s); }).length > corpo.length * .6, vistos = new Set();
  return corpo.map((l) => {
    const name = limparNome(l[iNome]), r = { name: gritando ? capitalizar(name) : name, enrollment: '', campos: {} };
    tipos.forEach((t, j) => { const v = String(l[j] ?? '').trim(); if (!v) return; if (t === 'matricula') r.enrollment ||= v; else if (t.startsWith('campo:')) r.campos[t.slice(6)] = v; });
    return r;
  }).filter((r) => /\p{L}/u.test(r.name) && !vistos.has(semAcento(r.name)) && vistos.add(semAcento(r.name)));
}
async function linhasDoArquivo(f) {
  if (/\.(xlsx?|ods)$/i.test(f.name)) { const X = await lib('xlsx'), b = X.read(await f.arrayBuffer()); return X.utils.sheet_to_json(b.Sheets[b.SheetNames[0]], { header: 1, raw: false, defval: '' }).filter((l) => l.some((c) => String(c).trim())); }
  const bytes = await f.arrayBuffer(), t = new TextDecoder('utf-8').decode(bytes);
  return lerCSV(t.includes('�') ? new TextDecoder('windows-1252').decode(bytes) : t); // planilha antiga do Windows
}

// ---------------------------------------------------------------- modelos
const atividade = (name, maxScore, weight = 1) => ({ id: novoId('act'), name, maxScore, weight });
const NOMES = ['Alice Moreira Prado', 'Bento Figueira Lopes', 'Caio Andrade Pires', 'Dora Vilela Campos', 'Enzo Tavares Brito', 'Flora Nogueira Reis', 'Gael Siqueira Mota', 'Helena Duarte Paiva', 'Iara Monteiro Luz', 'Joel Batista Serra', 'Lia Queiroz Amaral', 'Miguel Assis Rocha'];
function exemplo() {
  const e = def.vazio(), hoje = hojeISO();
  let x = 7; const sorte = () => { x = (x * 16807) % 2147483647; return x / 2147483647; };
  e.settings.courseName = '8º ano B, Ciências';
  e.settings.activities = [atividade('Prova 1', 30), atividade('Trabalho', 20), atividade('Prova 2', 50)];
  for (let d = somaDias(hoje, -56); d <= somaDias(hoje, 21); d = somaDias(d, 1)) if ([2, 4].includes(meioDia(d).getDay())) e.settings.attendanceDates.push(d);
  NOMES.forEach((name, i) => {
    const id = novoId('stu'), dom = [.97, .9, .62, .94, .99, .88, .52, .95, .9, .74, .98, .86][i], g = e.grades[id] = {}, a = e.attendance[id] = {};
    e.students.push({ id, name, customFields: {} });
    for (const d of e.settings.attendanceDates) if (d < hoje) a[d] = sorte() < .55 + dom * .45 ? 'P' : sorte() < .25 ? 'J' : 'F';
    e.settings.activities.slice(0, 2).forEach((t) => { g[t.id] = Math.round(Math.min(1, dom * (.82 + sorte() * .24)) * t.maxScore * 2) / 2; });
  });
  return e;
}
const mini = (linhas) => `<div class="frq-mini">${linhas.map((l) => `<div><b class="l">${l[0]}</b>${l[1].split('').map((c) => `<i class="${c}"></i>`).join('')}<em>${l[2]}</em></div>`).join('')}</div>`;

const def = {
  id: 'frequencia', nome: 'Frequência e Notas', ext: 'stracker', nomeDoc: 'Nova Turma', largura: 1120, altura: 730,
  vazio: () => ({ students: [], attendance: {}, grades: {}, settings: { attendanceDates: [], customFields: [], activities: [], courseName: '', attendanceTarget: 75, gradeTarget: 60 } }),
  ler(texto) {
    const r = JSON.parse(texto), base = def.vazio();
    if (!r || typeof r !== 'object' || Array.isArray(r) || !['students', 'attendance', 'grades', 'settings'].some((k) => k in r)) throw new Error('não é um arquivo do Frequência e Notas');
    const s = objeto(r.settings), mapa = (o, f) => Object.fromEntries(Object.entries(objeto(o)).map(([id, m]) => [id, Object.fromEntries(Object.entries(objeto(m)).map(([k, v]) => [k, f(v)]))]));
    return {
      ...r, students: lista(r.students).filter((a) => a && typeof a === 'object').map((a) => ({ ...a, id: String(a.id ?? novoId('stu')), name: String(a.name ?? '') })),
      attendance: mapa(r.attendance, (v) => (['P', 'F', 'J', ''].includes(v) ? v : lerMarca(v))), grades: mapa(r.grades, (v) => (v == null || v === '' || Number.isNaN(parseFloat(v)) ? null : parseFloat(v))),
      settings: {
        ...base.settings, ...s, attendanceDates: lista(s.attendanceDates).map(dataOk).filter(Boolean), customFields: lista(s.customFields).filter((f) => f?.id), courseName: String(s.courseName ?? ''),
        activities: lista(s.activities).filter(Boolean).map((a) => ({ ...a, id: String(a.id ?? novoId('act')), name: String(a.name ?? 'Avaliação'), maxScore: +a.maxScore > 0 ? +a.maxScore : 10, weight: +a.weight > 0 ? +a.weight : 1 })),
        attendanceTarget: +s.attendanceTarget || 75, gradeTarget: +s.gradeTarget || 60,
      },
    };
  },
  gravar: (e) => ({ ...e, students: e.students.filter((s) => s.name.trim()).map((s) => ({ ...s, name: s.name.trim() })) }),
  modelos: [
    { nome: 'Em branco', desc: 'Só a sua turma', preview: mini([]), estado: () => def.vazio() },
    { nome: 'Escola', desc: 'Quatro avaliações, 100 pontos', preview: mini([['Prova 1', 'nnnn', '30'], ['Trabalho', 'nnn', '20'], ['Prova 2', 'nnnnn', '40'], ['Participação', 'nn', '10']]), estado: () => { const e = def.vazio(); e.settings.activities = [atividade('Prova 1', 30), atividade('Trabalho', 20), atividade('Prova 2', 40), atividade('Participação', 10)]; return e; } },
    { nome: 'Exemplo preenchido', desc: 'Turma fictícia para explorar', preview: mini([['Alice M.', 'ppppp', '96%'], ['Bento F.', 'ppfpp', '80%'], ['Caio A.', 'pfpfj', '62%'], ['Dora V.', 'ppppp', '94%'], ['Enzo T.', 'ppppp', '99%']]), estado: exemplo },
  ],

  montar(ctx) {
    estiloComum(ctx.root); estiloEdu(ctx.root); estilo('frequencia', ESTILO); salvarSozinho(ctx, 'frequencia');
    let visao = VISOES[appData.get('frequencia.visao')] ? appData.get('frequencia.visao') : 'chamada', dia = '', sel = null, texto = '', cel = null, pintando = null, tinta = '', parado = false;
    const corpo = h('div.pm-content.frq-corpo'), inspetor = h('aside.of-inspector');
    const hist = historico(ctx, () => render()), e = () => ctx.estado, als = () => e().students, acts = () => e().settings.activities, campos = () => e().settings.customFields;
    const aluno = (id) => als().find((s) => s.id === id), visiveis = () => { const q = semAcento(texto.trim()); return q ? als().filter((s) => semAcento(`${s.name} ${s.enrollment || ''} ${Object.values(s.customFields || {}).join(' ')}`).includes(q)) : als(); };
    const mudar = (k) => { hist.registrar(k); render(); }, cais = (x) => { e().settings.cais = { ...regras(e()), ...x }; mudar(); };
    const ir = (v) => { visao = v; cel = null; appData.set('frequencia.visao', v); render(); corpo.scrollTop = 0; };
    const nav = navegar(ctx, def, { visoes: VISOES, ir, rotulo: 'Turmas', novo: 'Nova turma' });
    ctx.root.append(nav.fichas, h('div.pm-main', nav.lado, corpo, inspetor));
    ctx.win.data.irPara = (d) => { if (!dataOk(d)) return; if (!datas(e()).includes(d)) { e().settings.attendanceDates.push(d); hist.registrar(); } dia = d; ir('chamada'); };

    // ---------------------------------------------------------------- ações
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDetalhes.classList.toggle('on', on); renderInspetor(); }
    function selecionar(id, abrir) { sel = id; corpo.querySelectorAll('[data-id]').forEach((x) => x.classList.toggle('sel', x.dataset.id === id)); if (abrir && !ctx.root.classList.contains('ins-on')) detalhes(true); else renderInspetor(); }
    const por = (id, d, v) => { (e().attendance[id] ||= {})[d] = v; };
    function novaData(d) {
      if (!d) return;
      if (!datas(e()).includes(d)) { e().settings.attendanceDates.push(d); hist.registrar(); }
      dia = d; render();
    }
    function apagarData(d) {
      const n = marcadas(e(), d).total;
      e().settings.attendanceDates = e().settings.attendanceDates.filter((x) => x !== d); als().forEach((s) => { if (e().attendance[s.id]) delete e().attendance[s.id][d]; });
      mudar(); aviso(ctx.root, `Aula de ${dataBR(d)} apagada${n ? `, com ${plural(n, 'marcação', 'marcações')}` : ''}`, 'Desfazer', hist.desfazer);
    }
    function mudarData(d, ancora) {
      escolherData(ancora, d, (n) => {
        if (!n || n === d) return;
        if (datas(e()).includes(n)) return aviso(ctx.root, `Já existe aula em ${dataBR(n)}`);
        e().settings.attendanceDates = e().settings.attendanceDates.map((x) => (x === d ? n : x));
        als().forEach((s) => { const a = e().attendance[s.id]; if (a && d in a) { a[n] = a[d]; delete a[d]; } });
        if (dia === d) dia = n; mudar();
      });
    }
    /** Vai para a chamada; cria a aula de hoje quando é dia de aula (ou quando ainda não há nenhuma). */
    function chamadaDeHoje() {
      const ds = datas(e()), hoje = hojeISO(), diaDeAula = !ds.length || ds.some((d) => meioDia(d).getDay() === meioDia(hoje).getDay());
      if (als().length && !ds.includes(hoje) && diaDeAula) { e().settings.attendanceDates.push(hoje); hist.registrar(); }
      dia = ''; ir('chamada');
    }
    const todosPresentes = (d) => { als().forEach((s) => { if (!presenca(e(), s.id, d)) por(s.id, d, 'P'); }); mudar(); };
    const menuData = (d, ancora) => [
      { header: dataLonga(d) }, ...(visao === 'chamada' ? [] : [{ label: 'Fazer chamada', action: () => { dia = d; ir('chamada'); } }]), { label: 'Marcar quem falta como presente', action: () => todosPresentes(d) },
      { label: 'Limpar marcações', disabled: !marcadas(e(), d).total, action: () => { als().forEach((s) => { if (presenca(e(), s.id, d)) por(s.id, d, ''); }); mudar(); } },
      { sep: true }, { label: 'Mudar a data…', action: () => mudarData(d, ancora) }, { label: 'Apagar aula', action: () => apagarData(d) },
    ];
    function novoAluno(name = '', depois = null) {
      const s = { id: novoId('stu'), name, customFields: {} }; als().splice(depois ? als().indexOf(depois) + 1 : als().length, 0, s); return s;
    }
    function apagarAluno(s) {
      e().students = als().filter((x) => x !== s); delete e().attendance[s.id]; delete e().grades[s.id]; if (sel === s.id) sel = null;
      mudar(); if (s.name.trim()) aviso(ctx.root, `${s.name} saiu da turma, com frequência e notas`, 'Desfazer', hist.desfazer);
    }
    const ordenar = () => { als().sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')); mudar(); };
    function menuAluno(id, x, y) {
      const s = aluno(id), i = als().indexOf(s), mover = (n) => { als().splice(i, 1); als().splice(i + n, 0, s); mudar(); };
      selecionar(id);
      showMenu([{ label: 'Detalhes', action: () => selecionar(id, true) }, { label: 'Imprimir boletim…', action: () => imprimir(boletim(s), `Boletim de ${s.name}`) }, { sep: true }, { label: 'Mover para cima', disabled: !i, action: () => mover(-1) },
        { label: 'Mover para baixo', disabled: i === als().length - 1, action: () => mover(1) }, { label: 'Ordenar a turma por nome', action: ordenar }, { sep: true }, { label: 'Remover da turma', action: () => apagarAluno(s) }], x, y);
    }
    function novaAvaliacao() {
      const a = atividade(`Avaliação ${acts().length + 1}`, 10); acts().push(a); hist.registrar(); ir('notas');
      const b = corpo.querySelector(`th[data-a="${CSS.escape(a.id)}"] button`); mostrarEm(corpo.querySelector('.frq-rolo'), b, folga()); editarAvaliacao(a, b, true);
    }
    function editarAvaliacao(a, ancora, nova) {
      if (!ancora) return;
      const i = acts().indexOf(a), salvar = (k) => { hist.registrar(`av:${a.id}:${k}`); pintarNotas(); };
      const nome = campo(a.name, (v) => { a.name = v || 'Avaliação'; salvar('n'); }), vale = campo(num(a.maxScore, 2), (v, c) => { const n = lerNum(v); c.classList.toggle('erro', !(n > 0)); if (n > 0) { a.maxScore = n; salvar('m'); } }, { inputmode: 'decimal' });
      const peso = campo(num(a.weight, 2), (v, c) => { const n = lerNum(v); c.classList.toggle('erro', !(n > 0)); if (n > 0) { a.weight = n; salvar('p'); } }, { inputmode: 'decimal' });
      for (const c of [nome, vale, peso]) c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') closeMenu(); });
      const mover = (n) => { closeMenu(); acts().splice(i, 1); acts().splice(i + n, 0, a); mudar(); };
      popover(ancora, h('div.frq-aval', nome, h('div', linhaCampo('Vale', vale), linhaCampo('Peso', peso)), h('div.frq-aval-pe', h('button.btn', { disabled: !i, onclick: () => mover(-1), title: 'Mover para a esquerda', html: ico(IC.esq) }), h('button.btn', { disabled: i === acts().length - 1, onclick: () => mover(1), title: 'Mover para a direita', html: ico(IC.dir) }),
        h('button.btn.pjx-perigo', { onclick: () => { closeMenu(); acts().splice(i, 1); als().forEach((s) => { if (e().grades[s.id]) delete e().grades[s.id][a.id]; }); mudar(); aviso(ctx.root, `“${a.name}” apagada, com as notas`, 'Desfazer', hist.desfazer); } }, 'Apagar'))), () => { if (visao === 'notas') render(); });
      nome.focus(); if (nova) nome.select();
    }

    // ---------------------------------------------------------------- folhas: importar alunos e datas das aulas
    function importar(inicial = '') {
      const area = h('textarea.pm-field.frq-colar', { placeholder: 'Cole aqui a lista, um aluno por linha.\nTambém serve uma planilha copiada, com matrícula, e-mail e telefone.', spellcheck: 'false' }), previa = h('div.frq-previa');
      let achados = [], doArquivo = null;
      const ja = (r) => als().find((s) => semAcento(s.name).trim() === semAcento(r.name));
      const ver = () => {
        achados = lerAlunos(doArquivo || lerCSV(area.value));
        const novos = achados.filter((r) => !ja(r)).length, cols = [...new Set(achados.flatMap((r) => Object.keys(r.campos)))], mat = achados.some((r) => r.enrollment);
        encher(previa, achados.length ? [h('div.frq-conta', h('b', plural(novos, 'aluno novo', 'alunos novos')), achados.length > novos ? ` e ${plural(achados.length - novos, 'que já está na turma', 'que já estão na turma')}` : '', mat || cols.length ? `. Dados: ${[mat && 'Matrícula', ...cols].filter(Boolean).join(', ')}` : ''),
          h('div.frq-nomes', achados.map((r) => h(`span${ja(r) ? '.ja' : ''}`, r.name)))] : h('div.frq-conta', area.value.trim() || doArquivo ? 'Nenhum nome reconhecido nesse conteúdo.' : 'Os nomes reconhecidos aparecem aqui.'));
        f.botoes[2].disabled = !achados.length; f.botoes[2].textContent = novos ? `Adicionar ${novos}` : 'Atualizar dados';
      };
      const aplicar = () => {
        const id = {};
        for (const rot of new Set(achados.flatMap((r) => Object.keys(r.campos)))) { let c = campos().find((x) => semAcento(x.label) === semAcento(rot)); if (!c) campos().push(c = { id: novoId('cf'), label: rot, type: 'text' }); id[rot] = c.id; }
        for (const r of achados) {
          const s = ja(r) || novoAluno(r.name); if (r.enrollment && !s.enrollment) s.enrollment = r.enrollment;
          for (const [rot, v] of Object.entries(r.campos)) if (!s.customFields?.[id[rot]]) s.customFields = { ...s.customFields, [id[rot]]: v };
        }
        hist.registrar(); if (visao !== 'chamada') visao = 'alunos'; render();
      };
      area.addEventListener('input', () => { doArquivo = null; ver(); });
      const f = folha(ctx, { titulo: 'Importar lista de alunos', larga: true, corpo: h('div.frq-importar', area, previa), botoes: [
        { label: 'Escolher arquivo…', acao: async () => { const [x] = await pickFiles({ multiple: false, accept: '.csv,.txt,.tsv,.xlsx,.xls,.ods' }); if (x) { try { doArquivo = await linhasDoArquivo(x); area.value = doArquivo.map((l) => l.join('\t')).join('\n'); ver(); } catch { ctx.notificar(`Não foi possível ler ${x.name}.`); } } return false; } },
        { label: 'Cancelar' }, { label: 'Adicionar', padrao: true, acao: aplicar }] });
      f.botoes[0].classList.add('esq'); area.value = inicial; ver(); area.focus();
    }
    function folhaDatas() {
      const mes = meioDia(dia || hojeISO()), cal = h('div.pjx-cal.frq-cal'), hoje = hojeISO(), dias = new Set(), de = campo(hoje, () => conta(), { tipo: 'date' }), ate = campo(somaDias(hoje, 90), () => conta(), { tipo: 'date' }), semana = h('div.frq-semana'), quantas = h('button.btn');
      mes.setDate(1);
      for (const [i, n] of datas(e()).slice(-12).reduce((m, d) => m.set(meioDia(d).getDay(), (m.get(meioDia(d).getDay()) || 0) + 1), new Map())) if (n > 1 || datas(e()).length < 4) dias.add(i);
      const novas = () => { const out = [], tem = new Set(datas(e())); if (!dataOk(de.value) || !dataOk(ate.value)) return out; for (let d = de.value, i = 0; d <= ate.value && i < 800; d = somaDias(d, 1), i++) if (dias.has(meioDia(d).getDay()) && !tem.has(d)) out.push(d); return out; };
      const conta = () => { const n = novas().length; quantas.textContent = n ? `Criar ${plural(n, 'aula', 'aulas')}` : 'Criar aulas'; quantas.disabled = !n; };
      const desenhar = () => {
        const ini = somaDias(isoLocal(mes), -mes.getDay()), tem = new Set(datas(e())), andar = (n) => () => { mes.setMonth(mes.getMonth() + n); desenhar(); };
        encher(cal, h('div.pjx-mes', h('b', mes.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(' de ', ' ')), ib('esq', 'Mês anterior', andar(-1)), ib('dir', 'Próximo mês', andar(1))),
          h('div.pjx-dias', ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x) => h('i', x)), Array.from({ length: 42 }, (_, i) => {
            const d = somaDias(ini, i), n = tem.has(d) ? marcadas(e(), d).total : 0;
            return h(`button${meioDia(d).getMonth() !== mes.getMonth() ? '.fora' : ''}${d === hoje ? '.hoje' : ''}${tem.has(d) ? '.on' : ''}`, { 'aria-label': `${dataBR(d)}${tem.has(d) ? ', com aula' : ''}`, title: n ? 'Aula com chamada feita' : null, onclick: () => {
              if (tem.has(d)) apagarData(d); else { e().settings.attendanceDates.push(d); mudar(); }
              desenhar(); conta();
            } }, String(meioDia(d).getDate()));
          })), h('p.of-muted', 'Clique nos dias em que há aula.'));
        encher(semana, ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map((x, i) => h(`button.pjx-ficha${dias.has(i) ? '.on' : ''}`, { onclick: () => { if (dias.has(i)) dias.delete(i); else dias.add(i); desenhar(); conta(); } }, x)));
      };
      quantas.onclick = () => { const n = novas(); e().settings.attendanceDates.push(...n); mudar(); desenhar(); conta(); aviso(ctx.root, `${plural(n.length, 'aula criada', 'aulas criadas')}`, 'Desfazer', () => { hist.desfazer(); desenhar(); conta(); }); };
      folha(ctx, { titulo: 'Datas das aulas', larga: true, corpo: h('div.frq-datas', cal, h('div', h('b', 'Repetir toda semana'), semana, h('div.frq-ate', linhaCampo('De', de), linhaCampo('Até', ate)), quantas)), botoes: [{ label: 'Concluir', padrao: true }] });
      desenhar(); conta();
    }

    // ---------------------------------------------------------------- peças
    const chip = (st) => h('span.pm-chip.frq-chip', { style: { '--c': COR[st.t] }, title: st.motivo ? `Abaixo da meta: ${st.motivo}` : null }, st.nome);
    const semAlunos = () => vazio(ICV.gente, 'Comece pela lista de alunos', 'Cole os nomes de uma planilha ou de um documento, ou digite um a um.', h('button.btn.primary', { onclick: () => importar() }, 'Colar ou importar lista…'), h('button.btn', { onclick: () => { ir('alunos'); corpo.querySelector('.frq-novo input')?.focus(); } }, 'Digitar nomes'));
    const cabeca = (titulo, sub, ...acoes) => h('div.pm-head.edu-cab', h('div', h('h1', titulo), sub ? h('div.pm-sub', sub) : null), acoes.length ? h('div.pm-actions', ...acoes) : null);
    const turma = () => e().settings.courseName.trim();

    function faixaDias(ds) {
      const hoje = hojeISO(), i = Math.max(0, ds.indexOf(dia)), vista = ds.slice(Math.max(0, i - 40), i + 41), semHoje = !ds.includes(hoje);
      const bola = (d) => {
        const m = marcadas(e(), d), cheia = als().length ? m.total / als().length : 0;
        const b = h(`button.frq-dia${d === dia ? '.on' : ''}${d === hoje ? '.hoje' : ''}`, { 'data-d': d, 'aria-label': `${dataBR(d)}, ${m.total} de ${als().length} marcados`, 'aria-current': d === dia ? 'date' : null, onclick: () => { dia = d; render(); } }, h('small', diaSemana(d, 'short')), h('b', { style: { '--p': `${cheia * 100}%` } }, h('span', String(meioDia(d).getDate()))), h('small', meioDia(d).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')));
        onContext(b, (ev) => showMenu(menuData(d, b), ev.clientX, ev.clientY)); return b;
      };
      const criar = h('button.frq-dia.novo', { title: 'Criar a aula de hoje', onclick: () => novaData(hoje) }, h('small', diaSemana(hoje, 'short')), h('b', h('span', '+')), h('small', 'hoje')), itens = vista.map(bola);
      if (semHoje) itens.splice(vista.filter((d) => d < hoje).length, 0, criar);
      return h('div.frq-faixa', itens);
    }
    function verChamada() {
      const ds = datas(e()), hoje = hojeISO();
      if (!als().length) return [semAlunos()];
      if (!ds.length) return [vazio(ICV.chamada, 'Pronto para a primeira chamada', `${plural(als().length, 'aluno na turma', 'alunos na turma')}. Crie a aula de hoje ou marque todas as datas do período.`, h('button.btn.primary', { onclick: () => novaData(hoje) }, 'Fazer a chamada de hoje'), h('button.btn', { onclick: folhaDatas }, 'Datas das aulas…'))];
      if (!ds.includes(dia)) dia = ds.includes(hoje) ? hoje : ds.filter((d) => d < hoje).pop() || ds[0];
      const m = marcadas(e(), dia), faltam = als().length - m.total, ult = ds.filter((d) => d < dia).slice(-6);
      const mais = ib('mais', 'Opções da aula', () => { const r = mais.getBoundingClientRect(); showMenu(menuData(dia, mais), r.left, r.bottom + 4, { owner: mais }); });
      return [cabeca(dataLonga(dia), h('span.frq-placar', m.total ? ['P', 'F', 'J'].filter((k) => m[k]).map((k) => h('span', h('i.pm-dot', { style: { '--c': MARCA[k][1] } }), plural(m[k], ...{ P: ['presente', 'presentes'], F: ['falta', 'faltas'], J: ['justificada', 'justificadas'] }[k]))) : null, faltam ? h('span', h('i.pm-dot.oco'), `${faltam} sem marcar`) : null),
        faltam ? h(`button.btn${m.total ? '' : '.primary'}`, { onclick: () => todosPresentes(dia) }, m.total ? 'Demais presentes' : 'Todos presentes') : h('span.frq-ok', h('span', { html: ico(IC.certo) }), 'Chamada completa'), mais), faixaDias(ds),
      h('div.pm-card.frq-chamada', visiveis().map((s) => linhaChamada(s, ult)), visiveis().length ? null : h('div.edu-nada', 'Nenhum aluno com esse nome.')), estreita(ctx) ? null : h('p.frq-ajuda', 'No teclado: setas escolhem o aluno; P, F e J marcam e passam para o próximo.')];
    }
    function linhaChamada(s, ult) {
      const v = presenca(e(), s.id, dia), f = frequencia(e(), s.id);
      return h(`div.frq-linha${sel === s.id ? '.sel' : ''}`, { 'data-id': s.id }, h('span.frq-n', String(als().indexOf(s) + 1)), avatar(s.name), h('div.frq-quem', h('b', s.name || 'Sem nome'), h('small', f.total ? `${pct(f.pct)} de presença${f.faltas ? `, ${plural(f.faltas, 'falta', 'faltas')}` : ''}` : 'Sem chamadas ainda')),
        h('span.frq-ult', { title: 'Aulas anteriores' }, ult.map((d) => { const x = presenca(e(), s.id, d); return h(`i${x ? `.${x}` : ''}`, { title: `${dataBR(d)}: ${MARCA[x]?.[0] || 'sem marcação'}` }); })),
        h('div.frq-pfj', { role: 'group', 'aria-label': `Presença de ${s.name}` }, Object.entries(MARCA).map(([k, [nome, c]]) => h(`button${v === k ? '.on' : ''}`, { 'data-v': k, title: nome, 'aria-label': nome, 'aria-pressed': String(v === k), style: { '--c': c } }, k))));
    }

    // ---------------------------------------------------------------- grade de frequência
    const celula = (id, d, hoje) => { const v = presenca(e(), id, d); return `<td data-d="${d}" class="${v}${d > hoje ? ' fut' : ''}${cel?.id === id && cel.k === d ? ' foco' : ''}">${v === 'P' || !v ? '<i></i>' : `<b>${v}</b>`}</td>`; };
    const fimFreq = (id, ds) => { const f = frequencia(e(), id, ds); return `<td class="fim n">${f.faltas || (f.total ? 0 : '–')}</td><td class="fim p"><span class="frq-val ${tom(f.pct, e().settings.attendanceTarget)}">${pct(f.pct)}</span></td>`; };
    const peFreq = (ds, hoje) => `<tr><th class="nome">Presença na aula</th>${ds.map((d) => { const m = marcadas(e(), d); return `<td>${m.total && d <= hoje ? `${Math.round(((m.P + (regras(e()).abonar ? m.J : 0)) / m.total) * 100)}` : ''}</td>`; }).join('')}<td class="folga"></td><td class="fim n"></td><td class="fim p">${pct(media(als().map((s) => frequencia(e(), s.id, ds).pct)))}</td></tr>`;
    function verFrequencia() {
      const ds = datas(e()), hoje = hojeISO();
      if (!als().length) return [semAlunos()];
      if (!ds.length) return [vazio(ICV.grade, 'Nenhuma aula marcada', 'Crie as datas do período de uma vez, escolhendo os dias da semana.', h('button.btn.primary', { onclick: folhaDatas }, 'Datas das aulas…'))];
      const meses = [...new Set(ds.map((d) => d.slice(0, 7)))], rolo = h('div.frq-rolo', { tabindex: 0, html: `<table class="frq-grade freq"><thead><tr><th class="nome" rowspan="2">Aluno</th>${meses.map((m) => `<th colspan="${ds.filter((d) => d.startsWith(m)).length}" class="mes"><span>${meioDia(`${m}-01`).toLocaleDateString('pt-BR', { month: ds.filter((d) => d.startsWith(m)).length > 2 ? 'long' : 'short' }).replace('.', '')}</span></th>`).join('')}<th class="folga" rowspan="2"></th><th class="fim n" rowspan="2">Faltas</th><th class="fim p" rowspan="2">Presença</th></tr><tr>${ds.map((d) => `<th class="dia${d === hoje ? ' hoje' : ''}" data-dia="${d}" title="${dataLonga(d)}">${+d.slice(8)}<small>${diaSemana(d, 'short')}</small></th>`).join('')}</tr></thead><tbody>${visiveis().map((s) => `<tr data-id="${escHTML(s.id)}" class="${sel === s.id ? 'sel' : ''}"><th class="nome"><span>${als().indexOf(s) + 1}</span>${escHTML(s.name)}</th>${ds.map((d) => celula(s.id, d, hoje)).join('')}<td class="folga"></td>${fimFreq(s.id, ds)}</tr>`).join('')}</tbody><tfoot>${peFreq(ds, hoje)}</tfoot></table>` });
      requestAnimationFrame(() => { if (rolo.dataset.y) return; const alvo = rolo.querySelector(`[data-dia="${ds.filter((d) => d <= hoje).pop() || ds[0]}"]`); if (alvo) rolo.scrollLeft = alvo.offsetLeft - rolo.clientWidth + (estreita(ctx) ? 160 : 260); });
      const legenda = h('span.frq-placar', Object.values(MARCA).map(([n, c]) => h('span', h('i.pm-dot', { style: { '--c': c } }), n)));
      return [cabeca('Frequência', legenda, h('button.btn', { onclick: folhaDatas }, 'Datas das aulas…')), rolo];
    }
    function marcarCelula(td, v) {
      const id = td.parentElement.dataset.id, { d } = td.dataset, tr = td.parentElement, ds = datas(e()), hoje = hojeISO();
      if (presenca(e(), id, d) === v) return;
      por(id, d, v);
      const t = document.createElement('tbody'); t.innerHTML = `<tr>${celula(id, d, hoje)}${fimFreq(id, ds)}</tr>`; const novos = [...t.firstChild.children];
      td.className = novos[0].className; td.innerHTML = novos[0].innerHTML; tr.querySelectorAll('.fim').forEach((x, i) => { x.innerHTML = novos[i + 1].innerHTML; });
      tr.closest('table').tFoot.innerHTML = peFreq(ds, hoje);
    }
    const folga = () => (estreita(ctx) ? [64, 74, 36, 132] : [64, 150, 36, 210]); // cabeçalho, totais, rodapé e nomes ficam presos por cima da grade
    const proxima = (v) => ({ '': 'P', P: 'F', F: 'J', J: '' })[v];

    // ---------------------------------------------------------------- grade de notas
    const totalPontos = () => acts().reduce((a, x) => a + x.maxScore, 0);
    const fimNota = (id) => { const n = nota(e(), id); return `<span class="frq-val ${tom(n.pct, e().settings.gradeTarget)}">${n.valor == null ? '–' : num(n.valor, 2)}</span><small>${n.valor == null ? '' : porMedia(e()) ? pct(n.pct) : `de ${num(acts().filter((a) => regras(e()).encerrada || Number.isFinite(e().grades[id]?.[a.id])).reduce((s, a) => s + a.maxScore, 0), 2)}`}</small>`; };
    const peNota = (a) => { const v = als().map((s) => e().grades[s.id]?.[a.id]).filter(Number.isFinite), m = media(v); return m == null ? '' : `${num(m)}<small>${Math.round((m / a.maxScore) * 100)}%</small>`; };
    const peFinal = () => { const l = als().map((s) => nota(e(), s.id).pct), m = media(l); return m == null ? '' : porMedia(e()) ? num(m / 10) : pct(m); };
    function verNotas() {
      if (!als().length) return [semAlunos()];
      if (!acts().length) return [vazio(ICV.notas, 'Nenhuma avaliação', 'Crie provas, trabalhos e atividades. Cada uma tem o valor máximo e, se quiser, um peso.', h('button.btn.primary', { onclick: novaAvaliacao }, 'Nova avaliação'))];
      const modo = segmentos([['soma', 'Soma dos pontos'], ['media', 'Média ponderada']], porMedia(e()) ? 'media' : 'soma', (v) => cais({ calculo: v }));
      const rolo = h('div.frq-rolo', { html: `<table class="frq-grade notas"><thead><tr><th class="nome">Aluno</th>${acts().map((a) => `<th data-a="${escHTML(a.id)}"><button title="Editar avaliação"><b>${escHTML(a.name)}</b><small>vale ${num(a.maxScore, 2)}${porMedia(e()) ? `, peso ${num(a.weight, 2)}` : ''}</small></button></th>`).join('')}<th class="mais"><button data-nova title="Nova avaliação" aria-label="Nova avaliação">${ico(IC.soma)}</button></th><th class="fim">${porMedia(e()) ? 'Média' : 'Total'}<small>${porMedia(e()) ? 'de 0 a 10' : `vale ${num(totalPontos(), 2)}`}</small></th></tr></thead><tbody>${visiveis().map((s) => `<tr data-id="${escHTML(s.id)}" class="${sel === s.id ? 'sel' : ''}"><th class="nome"><span>${als().indexOf(s) + 1}</span>${escHTML(s.name)}</th>${acts().map((a) => { const v = e().grades[s.id]?.[a.id]; return `<td class="${v > a.maxScore ? 'alta' : ''}"><input inputmode="decimal" autocomplete="off" aria-label="${escHTML(`${a.name}, ${s.name}`)}" data-a="${escHTML(a.id)}" value="${Number.isFinite(v) ? num(v, 2) : ''}" placeholder="–"></td>`; }).join('')}<td class="mais"></td><td class="fim">${fimNota(s.id)}</td></tr>`).join('')}</tbody><tfoot><tr><th class="nome">Média da turma</th>${acts().map((a) => `<td>${peNota(a)}</td>`).join('')}<td class="mais"></td><td class="fim">${peFinal()}</td></tr></tfoot></table>` });
      return [cabeca('Notas', regras(e()).encerrada ? 'Turma encerrada: nota em branco vale zero.' : 'O total considera só o que já foi lançado para cada aluno.', modo), rolo];
    }
    /** Atualiza cabeçalho, totais e médias sem tirar o foco de quem está digitando. */
    function pintarNotas(id) {
      const t = corpo.querySelector('.frq-grade.notas'); if (!t) return;
      acts().forEach((a, i) => { const b = t.tHead.rows[0].cells[i + 1]?.querySelector('button'); if (b && !id) { b.firstChild.textContent = a.name; b.lastChild.textContent = `vale ${num(a.maxScore, 2)}${porMedia(e()) ? `, peso ${num(a.weight, 2)}` : ''}`; } const c = t.tFoot.rows[0].cells[i + 1]; if (c) c.innerHTML = peNota(a); });
      t.tFoot.rows[0].lastChild.innerHTML = peFinal();
      for (const tr of t.tBodies[0].rows) if (!id || tr.dataset.id === id) { tr.lastChild.innerHTML = fimNota(tr.dataset.id); tr.querySelectorAll('input').forEach((c) => { const a = acts().find((x) => x.id === c.dataset.a); c.parentElement.className = a && e().grades[tr.dataset.id]?.[a.id] > a.maxScore ? 'alta' : ''; }); }
    }
    const porNota = (id, a, v) => { (e().grades[id] ||= {})[a] = v; };
    corpo.addEventListener('input', (ev) => {
      const c = ev.target.closest('.notas input'); if (!c) return;
      const v = lerNum(c.value), { id } = c.closest('tr').dataset; c.classList.toggle('erro', v === undefined); if (v === undefined) return;
      porNota(id, c.dataset.a, v); hist.registrar(`nota:${id}:${c.dataset.a}`); pintarNotas(id); if (sel === id) renderInspetor();
    });
    corpo.addEventListener('paste', (ev) => {
      const c = ev.target.closest('.notas input'), bruto = ev.clipboardData?.getData('text/plain') || ''; if (!c || !/[\t\n]/.test(bruto.trim())) return;
      ev.preventDefault(); // bloco copiado de uma planilha preenche para baixo e para a direita
      const trs = [...c.closest('tbody').rows], l0 = trs.indexOf(c.closest('tr')), c0 = acts().findIndex((a) => a.id === c.dataset.a);
      let n = 0;
      bruto.replace(/\r?\n$/, '').split(/\r?\n/).forEach((l, i) => l.split('\t').forEach((t, j) => { const tr = trs[l0 + i], a = acts()[c0 + j], v = lerNum(t); if (tr && a && v !== undefined) { porNota(tr.dataset.id, a.id, v); n++; } }));
      mudar(); aviso(ctx.root, `${plural(n, 'nota colada', 'notas coladas')}`, 'Desfazer', hist.desfazer);
    });

    // ---------------------------------------------------------------- alunos
    function verAlunos() {
      const ds = datas(e()), mat = als().some((s) => s.enrollment), cf = campos(), l = visiveis();
      const texto1 = (s, valor, fn, ph, cls = '') => { const i = h(`input.pm-inline${cls}`, { value: valor || '', placeholder: cls ? ph : '', 'aria-label': `${ph} de ${s.name || 'aluno'}` }); i.addEventListener('input', () => { fn(i.value); hist.registrar(`aluno:${s.id}:${ph}`); if (sel === s.id) { parado = true; renderInspetor(); parado = false; } }); i.addEventListener('focus', () => selecionar(s.id)); return i; };
      const larg = (v) => ({ style: { width: `${clamp(Math.max(0, ...als().map((s) => String(v(s) || '').length)) * 7.4 + 14, 84, 230)}px` } });
      const linhas = l.map((s) => {
        const st = situacao(e(), s.id, ds), nome = texto1(s, s.name, (v) => { s.name = v; }, 'Nome do aluno', '.frq-nome');
        nome.addEventListener('keydown', (ev) => {
          const todos = [...corpo.querySelectorAll('.frq-nome, .frq-novo input')], i = todos.indexOf(nome);
          if (ev.key === 'Enter') { ev.preventDefault(); if (!s.name.trim()) return; const n = novoAluno('', s); hist.registrar(); render(); corpo.querySelector(`tr[data-id="${CSS.escape(n.id)}"] .frq-nome`)?.focus(); }
          else if (ev.key === 'Backspace' && !nome.value && !st.f.total && !st.n.lancadas) { ev.preventDefault(); apagarAluno(s); corpo.querySelectorAll('.frq-nome')[Math.max(0, i - 1)]?.focus(); } else if (ev.key === 'ArrowUp') todos[i - 1]?.focus(); else if (ev.key === 'ArrowDown') todos[i + 1]?.focus();
        });
        nome.addEventListener('blur', () => setTimeout(() => { if (!s.name.trim() && als().includes(s) && document.activeElement !== nome) { if (st.f.total || st.n.lancadas) s.name = 'Sem nome'; else e().students = als().filter((x) => x !== s); mudar(); } }, 160));
        aoColarLinhas(nome, (ls) => importar(ls.join('\n')));
        return h(`tr${sel === s.id ? '.sel' : ''}`, { 'data-id': s.id }, h('td.frq-n', String(als().indexOf(s) + 1)), h('td', h('div.frq-celnome', avatar(s.name), nome)), mat ? h('td.larga', larg((x) => x.enrollment), texto1(s, s.enrollment, (v) => { s.enrollment = v; }, 'Matrícula')) : null,
          cf.map((f) => h('td.larga', larg((x) => x.customFields?.[f.id]), texto1(s, s.customFields?.[f.id], (v) => { s.customFields = { ...s.customFields, [f.id]: v }; }, f.label))), h('td.n.larga', pct(st.f.pct)), h('td.n.larga', st.n.valor == null ? '–' : num(st.n.valor, 2)), h('td', chip(st)), h('td', ib('mais', 'Opções do aluno', (ev) => { const r = ev.currentTarget.getBoundingClientRect(); menuAluno(s.id, r.left, r.bottom + 2); }, '.pjx-some')));
      });
      const novo = h('input.pm-inline', { placeholder: 'Novo aluno', 'aria-label': 'Novo aluno' }), entrar = () => { if (!novo.value.trim()) return false; novoAluno(limparNome(novo.value)); mudar(); return true; };
      novo.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && entrar()) { ev.preventDefault(); corpo.querySelector('.frq-novo input')?.focus(); } else if (ev.key === 'ArrowUp') [...corpo.querySelectorAll('.frq-nome')].pop()?.focus(); });
      novo.addEventListener('blur', () => setTimeout(() => { if (novo.isConnected && document.activeElement !== novo) entrar(); }, 160));
      aoColarLinhas(novo, (ls) => importar(ls.join('\n')));
      return [cabeca('Alunos', als().length ? `${plural(als().length, 'aluno', 'alunos')}${turma() ? ` em ${turma()}` : ''}` : 'Digite o primeiro nome, ou cole uma lista inteira no campo.', h('button.btn', { onclick: () => importar() }, 'Importar lista…'), als().length > 1 ? h('button.btn', { onclick: ordenar }, 'Ordenar por nome') : null),
        h('div.frq-tabela', h('table.pm-table', h('thead', h('tr', h('th.frq-n', 'Nº'), h('th', 'Nome'), mat ? h('th.larga', 'Matrícula') : null, cf.map((f) => h('th.larga', f.label)), h('th.n.larga', 'Presença'), h('th.n.larga', porMedia(e()) ? 'Média' : 'Pontos'), h('th', 'Situação'), h('th'))), h('tbody', linhas, texto ? null : h('tr.frq-novo', h('td.frq-n', String(als().length + 1)), h('td', { colSpan: 20 }, novo)))))];
    }

    // ---------------------------------------------------------------- resumo
    function verResumo() {
      const ds = datas(e()), hoje = hojeISO(), sts = als().map((s) => [s, situacao(e(), s.id, ds)]), dadas = ds.filter((d) => d <= hoje && marcadas(e(), d).total);
      if (!als().length) return [semAlunos()];
      const mF = media(sts.map(([, x]) => x.f.pct)), mN = media(sts.map(([, x]) => x.n.pct)), abaixo = sts.filter(([, x]) => x.t === 'ruim' || x.t === 'aviso').sort((a, b) => (a[1].t === b[1].t ? Math.min(a[1].f.pct ?? 100, a[1].n.pct ?? 100) - Math.min(b[1].f.pct ?? 100, b[1].n.pct ?? 100) : a[1].t === 'ruim' ? -1 : 1));
      const pontos = dadas.map((d, i) => { const m = marcadas(e(), d), v = ((m.P + (regras(e()).abonar ? m.J : 0)) / m.total) * 100; return { v, r: !i || d.slice(0, 7) !== dadas[i - 1].slice(0, 7) ? meioDia(d).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') : '', d: `${pct(Math.round(v))}|${dataLonga(d)}` }; });
      const notas = sts.map(([, x]) => x.n.pct).filter((v) => v != null), faixas = Array.from({ length: 10 }, (_, i) => { const n = notas.filter((v) => Math.min(9, Math.floor(v / 10)) === i).length; return { v: n, topo: n ? String(n) : '', r: `${i * 10}`, fraca: (i + 1) * 10 <= e().settings.gradeTarget, d: `${plural(n, 'aluno', 'alunos')}|de ${i * 10} a ${i * 10 + 10}%` }; });
      return [cabeca(turma() || 'Resumo', `${plural(als().length, 'aluno', 'alunos')}, ${dadas.length} de ${plural(ds.length, 'aula dada', 'aulas dadas')}`),
        h('div.pm-grid.c4.frq-numeros', numero('Presença média', pct(mF), `meta ${num(e().settings.attendanceTarget)}%`), numero(porMedia(e()) ? 'Média da turma' : 'Aproveitamento', mN == null ? '–' : porMedia(e()) ? num(mN / 10) : pct(mN), `meta ${num(porMedia(e()) ? e().settings.gradeTarget / 10 : e().settings.gradeTarget)}${porMedia(e()) ? '' : '%'}`), numero(regras(e()).encerrada ? 'Aprovados' : 'Na meta', String(sts.filter(([, x]) => x.t === 'bom').length), `de ${als().length}`), numero(regras(e()).encerrada ? 'Reprovados' : 'Abaixo da meta', String(abaixo.length), abaixo.length ? `${num((abaixo.length / als().length) * 100, 0)}% da turma` : 'ninguém')),
        h('div.pm-grid.c2', h('section.pm-card', h('h3', 'Presença por aula'), h('small.edu-legenda', `Parte da turma presente; a linha marca a meta de ${num(e().settings.attendanceTarget)}%`), pontos.length ? colunas(pontos, { max: 100, meta: e().settings.attendanceTarget, fmt: (v) => `${num(v, 0)}%` }) : h('div.edu-nada', 'As chamadas feitas aparecem aqui.')),
          h('section.pm-card', h('h3', 'Distribuição das notas'), h('small.edu-legenda', 'Alunos por faixa de aproveitamento; em tom claro, abaixo da meta'), notas.length ? colunas(faixas) : h('div.edu-nada', 'As notas lançadas aparecem aqui.'))),
        h('section.pm-card.frq-atencao', h('h3', regras(e()).encerrada ? 'Abaixo da meta' : 'Precisam de atenção', h('span.pm-count', String(abaixo.length || ''))), abaixo.length ? h('div.pm-list', abaixo.map(([s, x]) => h(`div.pm-row${sel === s.id ? '.sel' : ''}`, { 'data-id': s.id, role: 'button', tabindex: 0, onclick: () => selecionar(s.id, true) }, avatar(s.name), h('span.pm-grow', s.name), h('small', [x.tf && x.tf !== 'bom' && `presença ${pct(x.f.pct)}`, x.tn && x.tn !== 'bom' && `nota ${porMedia(e()) ? num(x.n.valor) : pct(x.n.pct)}`].filter(Boolean).join(', ')), chip(x)))) : h('div.edu-nada', sts.some(([, x]) => x.t) ? 'Todos os alunos estão na meta.' : 'Ainda não há chamadas nem notas.'))];
    }

    // ---------------------------------------------------------------- painel Detalhes
    function fichaAluno(s) {
      const st = situacao(e(), s.id), { f } = st, faltas = datas(e()).filter((d) => ['F', 'J'].includes(presenca(e(), s.id, d))).reverse(), limite = e().settings.attendanceTarget;
      const gravar = (k) => { hist.registrar(`aluno:${s.id}:${k}`); parado = true; render(); parado = false; };
      return [topoDetalhes('Aluno', () => detalhes(false)), areaAuto(s.name, (v) => { s.name = v.replace(/\n/g, ' '); gravar('nome'); }, { ph: 'Nome', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }), h('div', chip(st)),
        group('Frequência', h('div.frq-pct', h('b', pct(f.pct)), h('span', f.total ? `${plural(f.P, 'presença', 'presenças')} em ${plural(f.total, 'aula', 'aulas')}` : 'Nenhuma chamada')), h('div.pm-progress', h('i', { style: { width: `${f.pct || 0}%`, '--c': COR[st.tf] } })),
          f.total && !regras(e()).encerrada ? h('div.of-muted', f.resta >= 0 ? (f.resta ? `Pode faltar mais ${plural(f.resta, 'aula', 'aulas')} e ficar com ${num(limite)}%.` : `No limite: outra falta deixa abaixo de ${num(limite)}%.`) : `Passou ${plural(-f.resta, 'falta', 'faltas')} do limite para ${num(limite)}%.`) : null,
          faltas.length ? h('div.frq-faltas', faltas.map((d) => { const v = presenca(e(), s.id, d), b = h('button.pjx-ficha', { title: MARCA[v][0], onclick: () => { const r = b.getBoundingClientRect(); showMenu([{ header: `${dataLonga(d)}` }, ...Object.entries(MARCA).map(([k, [label]]) => ({ label, checked: v === k, action: () => { por(s.id, d, k); mudar(); } }))], r.left, r.bottom + 4, { owner: b }); } }, h('i.pm-dot', { style: { '--c': MARCA[v][1] } }), dataBR(d).slice(0, 5)); return b; })) : null),
        acts().length ? group('Notas', ...acts().map((a) => { const v = e().grades[s.id]?.[a.id]; return linhaCampo(a.name, h('span.frq-de', campo(Number.isFinite(v) ? num(v, 2) : '', (t, c) => { const n = lerNum(t); c.classList.toggle('erro', n === undefined); if (n === undefined) return; porNota(s.id, a.id, n); gravar(`n${a.id}`); }, { ph: '–', inputmode: 'decimal' }), `de ${num(a.maxScore, 2)}`)); }), h('div.frq-total', h('span', porMedia(e()) ? 'Média ponderada' : 'Total'), h('b', st.n.valor == null ? '–' : num(st.n.valor, 2)))) : null,
        group('Dados', linhaCampo('Matrícula', campo(s.enrollment, (v) => { s.enrollment = v; gravar('mat'); })), ...campos().map((c) => linhaCampo(c.label, campo(s.customFields?.[c.id], (v) => { s.customFields = { ...s.customFields, [c.id]: v }; gravar(c.id); })))),
        group('Observações', areaAuto(s.cais?.obs || '', (v) => { s.cais = { ...s.cais, obs: v || undefined }; hist.registrar(`aluno:${s.id}:obs`); }, { ph: 'Adicionar observações' })),
        h('div.frq-fim', h('button.btn', { onclick: () => imprimir(boletim(s), `Boletim de ${s.name}`) }, 'Boletim…'), h('button.btn.pjx-perigo', { onclick: () => apagarAluno(s) }, 'Remover'))];
    }
    function fichaTurma() {
      const st = e().settings, meta = (k, rotulo) => linhaCampo(rotulo, h('span.frq-de', campo(num(st[k]), (v, c) => { const n = lerNum(v), ok = n > 0 && n <= 100; c.classList.toggle('erro', !ok); if (!ok) return; st[k] = n; parado = true; mudar(`meta:${k}`); parado = false; }, { inputmode: 'decimal' }), '%'));
      return [topoDetalhes('Turma', () => detalhes(false)), areaAuto(st.courseName, (v) => { st.courseName = v.replace(/\n/g, ' '); if (!ctx.arquivo) ctx.titulo(st.courseName.trim() || def.nomeDoc); hist.registrar('turma'); parado = true; render(); parado = false; }, { ph: 'Nome da turma', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }),
        group('Metas', meta('attendanceTarget', 'Frequência mínima'), meta('gradeTarget', 'Nota mínima')), group('Nota final', segmentos([['soma', 'Soma'], ['media', 'Média ponderada']], porMedia(e()) ? 'media' : 'soma', (v) => cais({ calculo: v })), h('div.of-muted', porMedia(e()) ? 'Cada avaliação entra pelo peso; o resultado vai de 0 a 10.' : 'Soma os pontos de cada avaliação; os pesos não entram.')),
        group('Regras', ligar('Abonar faltas justificadas', regras(e()).abonar, (v) => cais({ abonar: v || undefined }), 'A falta com J conta como presença.'), ligar('Turma encerrada', regras(e()).encerrada, (v) => cais({ encerrada: v || undefined }), 'Mostra aprovados e reprovados; nota em branco vale zero.')),
        group('Campos dos alunos', ...campos().map((c) => h('div.frq-campo', campo(c.label, (v) => { c.label = v || 'Campo'; hist.registrar(`campo:${c.id}`); }), ib('x', 'Apagar campo', () => { st.customFields = campos().filter((x) => x !== c); mudar(); aviso(ctx.root, `Campo “${c.label}” apagado`, 'Desfazer', hist.desfazer); }))),
          h('button.pm-add', { onclick: () => { campos().push({ id: novoId('cf'), label: '', type: 'text' }); mudar(); [...inspetor.querySelectorAll('.frq-campo input')].pop()?.focus(); } }, '+ Novo campo')), h('p.of-muted.frq-dica', 'Selecione um aluno para ver faltas, notas e dados.')];
    }
    function renderInspetor() {
      if (parado || !ctx.root.classList.contains('ins-on')) return;
      const s = sel && aluno(sel), y = inspetor.dataset.de === (s ? sel : '') ? inspetor.scrollTop : 0;
      encher(inspetor, s ? fichaAluno(s) : fichaTurma()); inspetor.dataset.de = s ? sel : ''; inspetor.scrollTop = y;
    }

    function render() {
      if (hist.novo()) { sel = null; texto = campoBusca.value = ''; dia = ''; cel = null; if (!als().length && visao !== 'chamada') visao = 'chamada'; if (!ctx.arquivo && turma()) ctx.titulo(turma()); }
      if (sel && !aluno(sel)) sel = null;
      const velho = corpo.querySelector('.frq-rolo'), [x, y] = velho && corpo.dataset.v === visao ? [velho.scrollLeft, velho.scrollTop] : [null, null], topo = corpo.scrollTop, faixa = corpo.querySelector('.frq-faixa')?.scrollLeft;
      encher(corpo, { chamada: verChamada, frequencia: verFrequencia, notas: verNotas, alunos: verAlunos, resumo: verResumo }[visao]());
      corpo.classList.toggle('cheio', !!corpo.querySelector('.frq-rolo'));
      const rolo = corpo.querySelector('.frq-rolo'); if (rolo && x != null) { rolo.dataset.y = '1'; rolo.scrollLeft = x; rolo.scrollTop = y; }
      const on = corpo.querySelector('.frq-dia.on'); if (on) { const p = on.parentElement; if (faixa != null && corpo.dataset.v === visao) p.scrollLeft = faixa; const a = on.offsetLeft - p.scrollLeft; if (faixa == null || a < 0 || a > p.clientWidth - 60) p.scrollLeft = on.offsetLeft - p.clientWidth / 2 + 24; }
      if (corpo.dataset.v === visao) corpo.scrollTop = topo;
      corpo.dataset.v = visao;
      nav.pintar(visao, { alunos: als().length });
      renderInspetor();
    }

    // ---------------------------------------------------------------- mouse, toque e teclado
    corpo.addEventListener('click', (ev) => {
      const b = ev.target.closest('.frq-pfj button');
      if (b) { const { id } = b.closest('[data-id]').dataset, v = b.dataset.v; por(id, dia, presenca(e(), id, dia) === v ? '' : v); sel = id; return mudar(); }
      if (ev.target.closest('[data-nova]')) return novaAvaliacao();
      const av = ev.target.closest('th[data-a] button'); if (av) return editarAvaliacao(acts().find((a) => a.id === av.parentElement.dataset.a), av);
      const d = ev.target.closest('th[data-dia]'); if (d) { const r = d.getBoundingClientRect(); return showMenu(menuData(d.dataset.dia, d), r.left, r.bottom + 2, { owner: d }); }
      const td = ev.target.closest('.freq td[data-d]');
      if (td) { if (pintando === 'feito') { pintando = null; return null; } marcarCelula(td, proxima(presenca(e(), td.parentElement.dataset.id, td.dataset.d))); hist.registrar(); return renderInspetor(); }
      const l = ev.target.closest('.frq-linha, .frq-grade tbody th'); if (l) selecionar(l.closest('[data-id]').dataset.id);
      return null;
    });
    // Com o mouse, arrastar repete a mesma marca nas células por onde passa.
    corpo.addEventListener('pointerdown', (ev) => {
      const td = ev.target.closest('.freq td[data-d]'); if (!td || ev.pointerType === 'touch' || ev.button > 0) return;
      tinta = proxima(presenca(e(), td.parentElement.dataset.id, td.dataset.d)); pintando = td; cel = { id: td.parentElement.dataset.id, k: td.dataset.d }; corpo.querySelector('td.foco')?.classList.remove('foco'); marcarCelula(td, tinta); td.classList.add('foco');
      const soltar = () => { removeEventListener('pointerup', soltar, true); removeEventListener('pointercancel', soltar, true); pintando = 'feito'; setTimeout(() => { if (pintando === 'feito') pintando = null; }, 60); hist.registrar(); renderInspetor(); };
      addEventListener('pointerup', soltar, true); addEventListener('pointercancel', soltar, true);
    });
    corpo.addEventListener('pointerover', (ev) => { if (!pintando?.isConnected) return; const td = ev.target.closest('.freq td[data-d]'); if (td && td !== pintando) marcarCelula(td, tinta); });
    onContext(corpo, (ev) => {
      const alvo = ev.target.closest?.('th[data-dia]'); if (alvo) return showMenu(menuData(alvo.dataset.dia, alvo), ev.clientX, ev.clientY);
      const l = ev.target.closest?.('[data-id]'); if (l && !ev.target.closest('input, .frq-pfj')) menuAluno(l.dataset.id, ev.clientX, ev.clientY); return null;
    });
    corpo.addEventListener('focusin', (ev) => { const c = ev.target.closest('.notas input'); if (c) { c.select(); selecionar(c.closest('tr').dataset.id); } });
    corpo.addEventListener('keydown', (ev) => {
      const c = ev.target.closest('.notas input'); if (!c) return;
      const td = c.parentElement, tr = td.parentElement, ponta = (fim) => c.selectionStart === c.selectionEnd ? c.selectionStart === (fim ? c.value.length : 0) : true;
      const ir2 = (linha, col) => { const alvo = linha?.cells[col]?.querySelector('input'); if (alvo) { ev.preventDefault(); alvo.focus({ preventScroll: true }); mostrarEm(corpo.querySelector('.frq-rolo'), alvo.parentElement, folga()); } };
      if (ev.key === 'Enter' || ev.key === 'ArrowDown') ir2(tr.nextElementSibling, td.cellIndex); else if (ev.key === 'ArrowUp') ir2(tr.previousElementSibling, td.cellIndex);
      else if (ev.key === 'ArrowRight' && ponta(true)) ir2(tr, td.cellIndex + 1); else if (ev.key === 'ArrowLeft' && ponta(false)) ir2(tr, td.cellIndex - 1);
    });
    function andar(n) { const ids = visiveis().map((s) => s.id), i = sel ? clamp(ids.indexOf(sel) + n, 0, ids.length - 1) : 0; if (ids[i]) { selecionar(ids[i]); mostrarEm(corpo.querySelector('.frq-rolo') || corpo, corpo.querySelector(`[data-id="${CSS.escape(ids[i])}"]`), corpo.querySelector('.frq-rolo') ? [64, -999, 36, -999] : [8, -999, 8, -999]); } }
    function moverCelula(dl, dc) {
      const ids = visiveis().map((s) => s.id), ds = datas(e()), hoje = hojeISO(); if (!ids.length || !ds.length) return;
      cel = cel ? { id: ids[clamp(ids.indexOf(cel.id) + dl, 0, ids.length - 1)], k: ds[clamp(ds.indexOf(cel.k) + dc, 0, ds.length - 1)] } : { id: sel || ids[0], k: ds.filter((d) => d <= hoje).pop() || ds[0] };
      corpo.querySelector('td.foco')?.classList.remove('foco'); const td = celulaAtual(); td?.classList.add('foco'); mostrarEm(corpo.querySelector('.frq-rolo'), td, folga());
    }
    const celulaAtual = () => cel && corpo.querySelector(`tr[data-id="${CSS.escape(cel.id)}"] td[data-d="${cel.k}"]`);
    teclas(ctx, hist, (ev, digitando) => {
      if (digitando || ev.metaKey || ev.ctrlKey || ev.altKey || folhaAberta(ctx)) return;
      const k = ev.key.length === 1 ? ev.key.toUpperCase() : ev.key, v = Object.keys(VISOES)[+k - 1], marca = MARCA[k] ? k : k === 'Backspace' || k === 'Delete' ? '' : null;
      if (v) return void ir(v);
      if (k === '/') { ev.preventDefault(); campoBusca.focus(); } else if (visao === 'frequencia' && corpo.querySelector('.freq')) {
        const passo = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Enter: [1, 0] }[k];
        if (passo && !ev.target.closest?.('button')) { ev.preventDefault(); moverCelula(...passo); } else if (cel && (marca != null || k === ' ')) { ev.preventDefault(); const td = celulaAtual(); if (td) { marcarCelula(td, k === ' ' ? proxima(presenca(e(), cel.id, cel.k)) : marca); td.classList.add('foco'); hist.registrar(); if (k !== ' ') moverCelula(1, 0); } }
      } else if (k === 'ArrowUp' || k === 'ArrowDown') { ev.preventDefault(); andar(k === 'ArrowUp' ? -1 : 1); } else if (visao === 'chamada' && marca != null && dia && als().length) {
        ev.preventDefault(); if (!sel) return void andar(0); por(sel, dia, marca); hist.registrar(); if (marca) { const ids = visiveis().map((s) => s.id); sel = ids[Math.min(ids.indexOf(sel) + 1, ids.length - 1)] || sel; } render(); mostrarEm(corpo, corpo.querySelector('.frq-linha.sel'));
      } else if (visao === 'chamada' && (k === 'ArrowLeft' || k === 'ArrowRight')) { const ds = datas(e()), n = ds[ds.indexOf(dia) + (k === 'ArrowLeft' ? -1 : 1)]; if (n) { ev.preventDefault(); dia = n; render(); } }
    });

    // ---------------------------------------------------------------- impressão e exportação
    const topoImp = (titulo) => `<h1>${escHTML(titulo)}</h1><div class="s">${escHTML([turma() || nomeDoc(ctx), new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })].join(' · '))}</div>`;
    const blocos = (ds, n) => Array.from({ length: Math.ceil(ds.length / n) }, (_, i) => ds.slice(i * n, i * n + n));
    function impFrequencia(branco) {
      const ds = datas(e()), partes = branco ? [Array.from({ length: 20 }, () => '')] : blocos(ds, 24);
      return `<style>@page{size:A4 landscape;margin:1.1cm}${IMPRESSO}td,th{padding:3px 4px}.q{break-after:page}.q:last-child{break-after:auto}.F{color:#d70015;font-weight:700}.J{color:#c93400;font-weight:700}.v td{height:20px}</style>${(partes.length ? partes : [[]]).map((p, i) => `<div class="q">${topoImp(branco ? 'Lista de chamada' : 'Frequência')}<table class="${branco ? 'v' : ''}"><thead><tr><th style="width:22px">Nº</th><th style="width:210px">Aluno</th>${p.map((d) => `<th class="c">${d ? `${d.slice(8)}/${d.slice(5, 7)}` : '&nbsp;'}</th>`).join('')}${!branco && i === partes.length - 1 ? '<th class="n">Faltas</th><th class="n">Presença</th>' : ''}</tr></thead><tbody>${als().map((s, k) => { const f = frequencia(e(), s.id, ds); return `<tr><td class="c">${k + 1}</td><td>${escHTML(s.name)}</td>${p.map((d) => { const v = d && presenca(e(), s.id, d); return `<td class="c ${v}">${v || ''}</td>`; }).join('')}${!branco && i === partes.length - 1 ? `<td class="n">${f.total ? f.faltas : ''}</td><td class="n">${pct(f.pct)}</td>` : ''}</tr>`; }).join('')}</tbody></table>${branco ? '' : '<p class="s">P: presente. F: falta. J: falta justificada.</p>'}</div>`).join('')}`;
    }
    const impNotas = () => `<style>@page{size:A4 ${acts().length > 6 ? 'landscape' : 'portrait'};margin:1.4cm}${IMPRESSO}</style>${topoImp('Notas')}<table><thead><tr><th>Nº</th><th>Aluno</th>${acts().map((a) => `<th class="n">${escHTML(a.name)}<br>vale ${num(a.maxScore, 2)}${porMedia(e()) ? `, peso ${num(a.weight, 2)}` : ''}</th>`).join('')}<th class="n">${porMedia(e()) ? 'Média' : `Total de ${num(totalPontos(), 2)}`}</th><th>Situação</th></tr></thead><tbody>${als().map((s, i) => { const st = situacao(e(), s.id); return `<tr><td class="c">${i + 1}</td><td>${escHTML(s.name)}</td>${acts().map((a) => { const v = e().grades[s.id]?.[a.id]; return `<td class="n">${Number.isFinite(v) ? num(v, 2) : '–'}</td>`; }).join('')}<td class="n"><b>${st.n.valor == null ? '–' : num(st.n.valor, 2)}</b></td><td>${st.nome}</td></tr>`; }).join('')}</tbody></table>`;
    const impAlunos = (titulo = 'Alunos') => { const mat = als().some((s) => s.enrollment); return `<style>@page{size:A4 ${campos().length > 2 ? 'landscape' : 'portrait'};margin:1.4cm}${IMPRESSO}</style>${topoImp(titulo)}<table><thead><tr><th>Nº</th><th>Nome</th>${mat ? '<th>Matrícula</th>' : ''}${campos().map((c) => `<th>${escHTML(c.label)}</th>`).join('')}<th class="n">Faltas</th><th class="n">Presença</th><th class="n">${porMedia(e()) ? 'Média' : 'Pontos'}</th><th>Situação</th></tr></thead><tbody>${als().map((s, i) => { const st = situacao(e(), s.id); return `<tr><td class="c">${i + 1}</td><td>${escHTML(s.name)}</td>${mat ? `<td>${escHTML(s.enrollment)}</td>` : ''}${campos().map((c) => `<td>${escHTML(s.customFields?.[c.id])}</td>`).join('')}<td class="n">${st.f.total ? st.f.faltas : '–'}</td><td class="n">${pct(st.f.pct)}</td><td class="n">${st.n.valor == null ? '–' : num(st.n.valor, 2)}</td><td>${st.nome}</td></tr>`; }).join('')}</tbody></table>`; };
    function boletim(s) {
      const st = situacao(e(), s.id), faltas = datas(e()).filter((d) => ['F', 'J'].includes(presenca(e(), s.id, d)));
      return `<style>@page{size:A4;margin:1.8cm}${IMPRESSO}.r{display:flex;gap:26px;margin:10px 0 4px}.r b{display:block;font-size:17pt}.r span{color:#6e6e73}</style><h1>${escHTML(s.name)}</h1><div class="s">${escHTML([turma() || nomeDoc(ctx), s.enrollment && `Matrícula ${s.enrollment}`, new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })].filter(Boolean).join(' · '))}</div><div class="r"><div><b>${st.nome}</b><span>Situação</span></div><div><b>${pct(st.f.pct)}</b><span>Presença</span></div><div><b>${st.f.total ? st.f.faltas : '–'}</b><span>Faltas</span></div><div><b>${st.n.valor == null ? '–' : num(st.n.valor, 2)}</b><span>${porMedia(e()) ? 'Média' : 'Pontos'}</span></div></div><h2>Notas</h2><table><thead><tr><th>Avaliação</th><th class="n">Vale</th>${porMedia(e()) ? '<th class="n">Peso</th>' : ''}<th class="n">Nota</th></tr></thead><tbody>${acts().map((a) => { const v = e().grades[s.id]?.[a.id]; return `<tr><td>${escHTML(a.name)}</td><td class="n">${num(a.maxScore, 2)}</td>${porMedia(e()) ? `<td class="n">${num(a.weight, 2)}</td>` : ''}<td class="n">${Number.isFinite(v) ? num(v, 2) : '–'}</td></tr>`; }).join('') || '<tr><td colspan="4">Nenhuma avaliação.</td></tr>'}</tbody></table><h2>Faltas</h2><p>${faltas.length ? faltas.map((d) => `${dataBR(d)}${presenca(e(), s.id, d) === 'J' ? ' (justificada)' : ''}`).join(', ') : 'Nenhuma falta registrada.'}</p>${s.cais?.obs ? `<h2>Observações</h2><p>${escHTML(s.cais.obs).replace(/\n/g, '<br>')}</p>` : ''}`;
    }
    const tabFrequencia = () => { const ds = datas(e()); return [['Aluno', ...ds.map(dataBR), 'Presenças', 'Faltas', 'Justificadas', 'Presença (%)'], ...als().map((s) => { const f = frequencia(e(), s.id, ds); return [s.name, ...ds.map((d) => presenca(e(), s.id, d)), f.P, f.F, f.J, f.pct == null ? '' : Math.round(f.pct * 10) / 10]; })]; };
    const tabNotas = () => [['Aluno', ...acts().map((a) => `${a.name} (vale ${num(a.maxScore, 2)})`), porMedia(e()) ? 'Média ponderada' : 'Total', 'Aproveitamento (%)', 'Situação'], ...als().map((s) => { const st = situacao(e(), s.id); return [s.name, ...acts().map((a) => e().grades[s.id]?.[a.id] ?? ''), st.n.valor == null ? '' : Math.round(st.n.valor * 100) / 100, st.n.pct == null ? '' : Math.round(st.n.pct * 10) / 10, st.nome]; })];
    const tabAlunos = () => [['Nome', 'Matrícula', ...campos().map((c) => c.label), 'Observações'], ...als().map((s) => [s.name, s.enrollment || '', ...campos().map((c) => s.customFields?.[c.id] || ''), s.cais?.obs || ''])];
    const csv = (t) => t.map((l) => l.map((v) => (typeof v === 'number' ? String(v).replace('.', ',') : v)));
    async function excel() {
      const X = await lib('xlsx'), wb = X.utils.book_new();
      for (const [nome, t] of [['Frequência', tabFrequencia()], ['Notas', tabNotas()], ['Alunos', tabAlunos()]]) { const ws = X.utils.aoa_to_sheet(t); ws['!cols'] = t[0].map((c, i) => ({ wch: i ? Math.max(9, Math.min(24, String(c).length + 1)) : 30 })); X.utils.book_append_sheet(wb, ws, nome); }
      entregar(new Blob([X.write(wb, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${nomeDoc(ctx)}.xlsx`);
    }

    const campoBusca = busca('Buscar aluno', (v) => { texto = v; render(); }), btnDetalhes = bigBtn('format', 'Detalhes', () => detalhes());
    const acrescentar = [{ label: 'Aluno', action: () => { ir('alunos'); corpo.querySelector('.frq-novo input')?.focus(); } }, { label: 'Lista de alunos…', action: () => importar() }, { label: 'Datas das aulas…', action: folhaDatas }, { label: 'Avaliação', action: novaAvaliacao }];
    const btnMais = bigBtn('plus', 'Adicionar', () => { const r = btnMais.getBoundingClientRect(); showMenu(acrescentar, r.left, r.bottom + 4, { owner: btnMais }); });
    return {
      render, barra: [campoBusca, bigBtn(ICV.chamada, 'Chamada', chamadaDeHoje), btnMais, btnDetalhes],
      menus: () => ({
        Editar: menuEditar(hist),
        Turma: [{ label: 'Chamada de hoje', action: chamadaDeHoje }, { sep: true }, ...acrescentar.map((a) => ({ ...a, label: `Adicionar: ${a.label.charAt(0).toLowerCase()}${a.label.slice(1)}` })), { label: 'Ordenar alunos por nome', disabled: als().length < 2, action: ordenar }, { sep: true }, ...Object.entries(VISOES).map(([k, [label]], i) => ({ label, shortcut: String(i + 1), checked: visao === k, action: () => ir(k) })), { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => detalhes() }],
      }),
      exportar: [{ label: 'Planilha do Excel (.xlsx)', action: excel }, { label: 'Frequência em CSV', action: () => baixarCSV(csv(tabFrequencia()), `${nomeDoc(ctx)} - frequência`) }, { label: 'Notas em CSV', action: () => baixarCSV(csv(tabNotas()), `${nomeDoc(ctx)} - notas`) }, { label: 'Lista de chamada em branco…', action: () => imprimir(impFrequencia(true), 'Lista de chamada') }],
      imprimir: () => ({ chamada: () => impFrequencia(), frequencia: () => impFrequencia(), notas: impNotas, alunos: () => impAlunos(), resumo: () => impAlunos('Resumo da turma') })[visao](),
    };
  },
};
export default { ...def, launch: abrirUltimo(def) };

export const estiloEdu = (root) => { estilo('edu', EDU); root.classList.add('edu-app'); };
const EDU = `
.edu-lado { width: 206px; } .edu-ic { display: grid; } .edu-arq .pm-dot { width: 7px; height: 7px; margin: 0 4px 0 5px; background: none; box-shadow: inset 0 0 0 1.5px var(--text-3); } .edu-arq span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .edu-arq.atual { font-weight: 600; } .edu-arq.atual .pm-dot { background: var(--accent); box-shadow: none; }
.edu-fichas { display: none; gap: 6px; padding: 7px 10px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--separator); flex: none; position: relative; } .edu-fichas::-webkit-scrollbar { display: none; } .edu-fichas svg { width: 12px; height: 12px; display: block; opacity: .6; margin-right: -3px; }
.edu-cab { align-items: center; margin-bottom: 14px; } .edu-cab h1 { font-size: 22px; } .edu-cab .pm-actions { flex-wrap: wrap; } .edu-cab .btn { height: 26px; } .edu-cab .pjx-seg button { white-space: nowrap; padding: 0 12px; }
.edu-vazio { min-height: 70%; gap: 6px; } .edu-vazio > span:first-child { display: grid; } .edu-vazio svg { width: 46px; height: 46px; } .edu-vtxt { max-width: 400px; line-height: 1.45; } .edu-acoes { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; justify-content: center; } .edu-acoes .btn { height: 26px; }
.edu-nada { color: var(--text-2); padding: 16px 8px; text-align: center; } .edu-sub { font-size: 11.5px; color: var(--text-2); }
.edu-fundo { position: absolute; inset: 0; z-index: 44; background: rgba(0, 0, 0, .16); display: flex; justify-content: center; align-items: flex-start; animation: menu-in .16s; } .edu-fundo.sai { opacity: 0; transition: opacity .16s; pointer-events: none; }
.edu-folha { width: min(420px, calc(100% - 24px)); max-height: calc(100% - 20px); overflow: auto; background: var(--win-bg); border-radius: 0 0 12px 12px; padding: 18px 20px 16px; box-shadow: 0 0 0 .5px var(--material-border), 0 18px 50px rgba(0, 0, 0, .3); animation: eduDesce .24s cubic-bezier(.2, .8, .2, 1); } .edu-folha.larga { width: min(640px, calc(100% - 24px)); } @keyframes eduDesce { from { transform: translateY(-40px); opacity: 0; } }
#os[data-theme="dark"] .edu-folha { background: #2a2a2d; } .edu-folha h2 { margin: 0 0 4px; font-size: 15px; } .edu-folha > p { margin: 0 0 10px; color: var(--text-2); line-height: 1.4; } .edu-pe { display: flex; justify-content: flex-end; gap: 8px; margin-top: 16px; } .edu-pe .btn { height: 26px; min-width: 74px; } .edu-pe .esq { margin-right: auto; } .edu-app .btn[disabled], .frq-aval .btn[disabled] { opacity: .45; }
.edu-liga { display: flex; align-items: center; gap: 10px; font-size: 12.5px; } .edu-liga span { flex: 1; } .edu-liga small { display: block; color: var(--text-2); font-size: 11.5px; margin-top: 1px; } .edu-liga .switch { zoom: .84; }
.edu-campo { display: flex; align-items: center; gap: 8px; font-size: 12.5px; } .edu-campo > span:first-child { flex: 0 1 112px; min-width: 60px; color: var(--text-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .edu-campo > :last-child { flex: 1; min-width: 0; } .pm-field.erro, .notas input.erro { box-shadow: 0 0 0 2px rgba(255, 59, 48, .6) !important; }
.edu-graf { position: relative; height: calc(var(--h) + 24px); margin: 24px 0 0; } .edu-grade { position: absolute; left: 0; right: 0; top: 0; height: var(--h); } .edu-grade span { position: absolute; left: 36px; right: 0; height: 1px; background: var(--pm-line); } .edu-grade small { position: absolute; right: 100%; top: -8px; margin-right: 7px; font-size: 10.5px; color: var(--text-2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.edu-grade .meta { background: var(--text-2); z-index: 1; } .edu-legenda { display: block; color: var(--text-2); font-size: 11.5px; margin-top: -5px; }
.edu-cols { position: absolute; left: 38px; right: 0; top: 0; height: var(--h); display: flex; gap: 2px; } .edu-col { flex: 1; min-width: 3px; position: relative; outline: none; } .edu-col i { position: absolute; left: 50%; bottom: 0; transform: translateX(-50%); width: 100%; max-width: 22px; border-radius: 4px 4px 0 0; background: var(--accent); } .edu-col.fraca i { background: color-mix(in srgb, var(--accent) 38%, var(--pm-card)); }
.edu-col:hover i, .edu-col:focus-visible i { filter: brightness(1.12) saturate(1.1); } .edu-col b { position: absolute; left: 0; right: 0; text-align: center; font-size: 11px; font-weight: 600; margin-bottom: 3px; } .edu-col small { position: absolute; top: 100%; left: 50%; transform: translateX(-50%); margin-top: 6px; font-size: 10.5px; color: var(--text-2); white-space: nowrap; }
.edu-dica { position: absolute; z-index: 5; pointer-events: none; display: flex; gap: 6px; padding: 4px 9px; border-radius: 7px; font-size: 12px; white-space: nowrap; background: var(--material-strong); -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px); box-shadow: 0 0 0 .5px var(--material-border), 0 4px 14px rgba(0, 0, 0, .2); } .edu-dica span { color: var(--text-2); }
.edu-barras { display: grid; gap: 9px; } .edu-barras > div { display: grid; grid-template-columns: minmax(70px, 34%) 1fr auto; align-items: center; gap: 10px; font-size: 12.5px; } .edu-barras span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .edu-barras b { font-weight: 600; font-variant-numeric: tabular-nums; min-width: 26px; text-align: right; } .edu-trilho { height: 10px; position: relative; } .edu-trilho i { position: absolute; left: 0; top: 0; bottom: 0; min-width: 2px; border-radius: 0 4px 4px 0; background: var(--accent); } .edu-trilho .claro { background: color-mix(in srgb, var(--accent) 30%, var(--pm-card)); }
@container pjx (max-width: 760px) { .edu-lado { display: none; } .edu-fichas { display: flex; } .edu-cab h1 { font-size: 20px; } .edu-cab .pm-actions { margin-left: 0; } .edu-fundo { align-items: stretch; } .edu-folha, .edu-folha.larga { width: 100%; max-height: 100%; border-radius: 0; } .edu-app .pm-content { padding: 14px 12px 40px; } .edu-app .pm-grid.c4 { grid-template-columns: 1fr 1fr; gap: 10px; } .edu-app .pm-grid.c2 { grid-template-columns: 1fr; } }
`;
const ESTILO = `
.frq-corpo { position: relative; } .frq-corpo.cheio { display: flex; flex-direction: column; overflow: hidden; padding: 18px 0 0; } .frq-corpo.cheio > .edu-cab { padding: 0 22px; flex: none; } .pm-frequencia .of-inspector { width: 276px; }
.frq-placar { display: flex; flex-wrap: wrap; gap: 3px 14px; } .frq-placar span { display: inline-flex; align-items: center; gap: 6px; } .frq-placar .oco { background: none; box-shadow: inset 0 0 0 1.5px var(--text-3); } .frq-ok { display: inline-flex; align-items: center; gap: 5px; font-weight: 600; color: color-mix(in srgb, #34c759 70%, var(--pjx-tinta)); } .frq-ok svg { width: 17px; height: 17px; stroke-width: 2.4; display: block; }
.frq-faixa { display: flex; gap: 4px; overflow-x: auto; margin: 0 -6px 14px; padding: 2px 6px 6px; scrollbar-width: none; position: relative; } .frq-faixa::-webkit-scrollbar { display: none; } .frq-dia { border: 0; background: none; border-radius: 11px; width: 50px; flex: none; padding: 6px 0 5px; display: grid; justify-items: center; gap: 3px; color: var(--text); } .frq-dia small { font-size: 10.5px; color: var(--text-2); } .frq-dia:hover { background: var(--pm-line); } .frq-dia.on { background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 4px rgba(0, 0, 0, .12); }
.frq-dia b { width: 34px; height: 34px; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(var(--accent) var(--p, 0%), var(--pm-line) 0); } .frq-dia b span { width: 28px; height: 28px; border-radius: 50%; display: grid; place-items: center; background: var(--pm-card-2); font-size: 13px; font-weight: 600; } .frq-dia.on b span { background: var(--pm-card); } .frq-dia.hoje b span { color: #ff3b30; } .frq-dia.novo b { background: none; border: 1.5px dashed var(--text-3); } .frq-dia.novo b span { background: none; color: var(--accent); font-size: 17px; font-weight: 400; }
.frq-chamada { padding: 4px; } .frq-linha { display: flex; align-items: center; gap: 10px; padding: 7px 10px; border-radius: 9px; position: relative; } .frq-linha + .frq-linha::before { content: ""; position: absolute; left: 40px; right: 10px; top: 0; height: 1px; background: var(--pm-line); } .frq-linha.sel { background: rgba(var(--accent-rgb), .1); } .frq-n { width: 20px; text-align: right; color: var(--text-2); font-size: 12px; font-variant-numeric: tabular-nums; flex: none; } .frq-linha .pjx-av { width: 28px; height: 28px; font-size: 10.5px; }
.frq-quem { flex: 1; min-width: 0; } .frq-quem b { display: block; font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .frq-quem small { color: var(--text-2); font-size: 11.5px; } .frq-ult { display: flex; gap: 4px; margin-right: 8px; } .frq-ult i { width: 7px; height: 7px; border-radius: 50%; box-shadow: inset 0 0 0 1px var(--text-3); } .frq-ult .P { background: rgba(52, 199, 89, .55); box-shadow: none; } .frq-ult .F { background: #ff3b30; box-shadow: none; } .frq-ult .J { background: #ff9500; box-shadow: none; }
.frq-pfj { display: flex; gap: 4px; flex: none; } .frq-pfj button { width: 36px; height: 28px; border: 0; border-radius: 8px; background: var(--field-bg); color: var(--text-2); font-size: 13px; font-weight: 650; transition: background .12s; } .frq-pfj button:hover { background: var(--selected); } .frq-pfj .on { background: var(--c) !important; color: #fff; } .frq-ajuda { text-align: center; color: var(--text-2); font-size: 11.5px; margin: 12px 0 0; } @media (pointer: coarse) { .frq-ajuda { display: none; } }
.frq-rolo { flex: 1; min-height: 0; overflow: auto; border-top: 1px solid var(--separator); background: var(--win-bg); outline: none; overscroll-behavior: contain; } .frq-grade { border-collapse: separate; border-spacing: 0; font-size: 13px; min-width: 100%; --ln: var(--separator); } .frq-grade th, .frq-grade td { border-bottom: 1px solid var(--ln); background: var(--win-bg); padding: 0; height: 32px; font-weight: 400; } .frq-grade thead th { position: sticky; top: 0; z-index: 2; background: var(--pm-card-2); color: var(--text-2); font-size: 11.5px; font-weight: 600; } .frq-grade thead tr + tr th { top: 24px; } .frq-grade thead .mes { height: 24px; text-align: left; border-bottom: 0; border-left: 1px solid var(--ln); } .frq-grade .mes span { position: sticky; left: 214px; padding: 0 6px; }
.frq-grade .nome { position: sticky; left: 0; z-index: 1; width: 206px; min-width: 206px; max-width: 206px; text-align: left; padding: 0 8px 0 14px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; border-right: 1px solid var(--ln); } .frq-grade thead .nome { z-index: 4; } .frq-grade .nome span { display: inline-block; width: 22px; color: var(--text-2); font-size: 12px; font-variant-numeric: tabular-nums; } .frq-grade tbody tr:hover > * { background: color-mix(in srgb, var(--text) 3%, var(--win-bg)); } .frq-grade tr.sel > * { background: color-mix(in srgb, var(--accent) 10%, var(--win-bg)) !important; }
.frq-grade .dia { width: 34px; min-width: 34px; height: 36px; text-align: center; color: var(--text); font-variant-numeric: tabular-nums; } .frq-grade .dia small, .frq-grade thead small, .frq-grade tfoot small { display: block; font-size: 10px; font-weight: 400; color: var(--text-2); } .frq-grade .dia:hover { background: var(--selected); } .frq-grade .dia.hoje { color: #ff3b30; } .freq td[data-d] { text-align: center; } .freq td[data-d] i { display: inline-block; width: 7px; height: 7px; border-radius: 50%; vertical-align: middle; background: var(--text-3); opacity: .45; zoom: .6; } .freq td.P i { background: #34c759; opacity: 1; zoom: 1; } .freq td b { display: inline-grid; place-items: center; width: 21px; height: 21px; border-radius: 6px; font-size: 11.5px; font-weight: 700; color: #fff; background: #ff3b30; vertical-align: middle; } .freq .J b { background: #ff9500; } .freq td.fut i { opacity: .2; } .frq-grade .folga { width: 100%; } .freq td.foco { box-shadow: inset 0 0 0 2px var(--accent); border-radius: 5px; }
.frq-grade .fim { position: sticky; right: 0; z-index: 1; text-align: right; padding: 0 14px 0 8px; font-variant-numeric: tabular-nums; border-left: 1px solid var(--ln); white-space: nowrap; min-width: 84px; } .frq-grade thead .fim { z-index: 3; } .freq .fim.n { right: 84px; min-width: 58px; width: 58px; padding: 0 10px 0 6px; } .freq .fim.p { border-left: 0; width: 84px; } .frq-grade tfoot th, .frq-grade tfoot td { position: sticky; bottom: 0; z-index: 2; background: var(--pm-card-2); color: var(--text-2); font-size: 11.5px; text-align: center; border-top: 1px solid var(--ln); border-bottom: 0; font-variant-numeric: tabular-nums; } .frq-grade tfoot .nome { z-index: 3; text-align: left; } .frq-grade tfoot .fim { z-index: 3; text-align: right; font-weight: 650; color: var(--text); }
.frq-val { font-weight: 600; } .frq-val.aviso, .frq-val.ruim { padding: 2px 7px; border-radius: 8px; margin-right: -7px; color: color-mix(in srgb, var(--k) 62%, var(--pjx-tinta)); background: color-mix(in srgb, var(--k) 15%, transparent); } .frq-val.aviso { --k: #ff9500; } .frq-val.ruim { --k: #ff3b30; }
.notas th[data-a] { min-width: 104px; } .notas thead th { height: 44px; } .notas thead button { width: 100%; height: 100%; border: 0; background: none; color: var(--text); padding: 0 8px; } .notas thead button:hover { background: var(--selected); } .notas thead button b { display: block; font-weight: 600; font-size: 12px; max-width: 150px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .notas td { text-align: center; border-right: 1px solid var(--ln); } .notas td input { width: 100%; height: 32px; border: 0; outline: none; background: none; color: var(--text); font: inherit; text-align: center; font-variant-numeric: tabular-nums; } .notas td input::placeholder { color: var(--text-3); } .notas td input:focus { box-shadow: inset 0 0 0 2px var(--accent); border-radius: 4px; background: var(--win-bg); } .notas td.alta { box-shadow: inset 0 -2px 0 #ff9500; } .notas .mais { min-width: 44px; width: 100%; border-right: 0; } .notas thead .mais button { color: var(--accent); width: 44px; display: block; } .notas .mais svg { width: 16px; height: 16px; display: block; margin: auto; } .notas .fim small { color: var(--text-2); font-size: 11px; margin-left: 9px; } .notas thead .fim small { margin: 0; } .notas .fim { min-width: 116px; border-right: 0; }
.frq-tabela { overflow-x: auto; margin: 0 -2px; padding: 0 2px 2px; } .frq-tabela .pm-table { min-width: 100%; } .frq-tabela th { position: static; white-space: nowrap; } .frq-tabela td { padding: 4px 8px; height: 36px; } .frq-tabela .n { text-align: right; font-variant-numeric: tabular-nums; } .frq-celnome { display: flex; align-items: center; gap: 8px; min-width: 190px; } .frq-nome { font-weight: 550; } .frq-tabela td.frq-n { width: 30px; } .frq-novo input { color: var(--text); margin-left: 32px; width: calc(100% - 32px); } .frq-novo input::placeholder { color: var(--accent); } .frq-chip { height: 20px; color: color-mix(in srgb, var(--c) 62%, var(--pjx-tinta)); }
.frq-numeros { margin-bottom: 14px; } .frq-atencao { margin-top: 14px; } .frq-atencao small { color: var(--text-2); font-size: 12px; } .frq-atencao h3 .pm-count { color: var(--text-2); font-weight: 500; }
.frq-pct { display: flex; align-items: baseline; gap: 8px; color: var(--text-2); font-size: 12px; } .frq-pct b { font-size: 24px; color: var(--text); letter-spacing: -.02em; } .frq-faltas { display: flex; flex-wrap: wrap; gap: 5px; } .frq-faltas .pjx-ficha { height: 22px; padding: 0 8px; font-size: 11.5px; font-variant-numeric: tabular-nums; } .frq-de { display: flex; align-items: center; gap: 6px; color: var(--text-2); white-space: nowrap; } .frq-de .pm-field { width: 58px; text-align: right; } .frq-total { display: flex; justify-content: space-between; padding-top: 4px; } .frq-total b { font-size: 15px; } .frq-fim { display: flex; gap: 8px; padding-top: 12px; } .frq-fim .btn { flex: 1; height: 26px; } .frq-campo { display: flex; gap: 4px; align-items: center; } .frq-dica { margin: 12px 0 0; }
.frq-aval { width: 220px; display: grid; gap: 9px; } .frq-aval > div { display: flex; gap: 10px; } .frq-aval .edu-campo > span:first-child { flex: none; min-width: 0; } .frq-aval-pe .btn { height: 24px; } .frq-aval-pe .btn svg { width: 14px; height: 14px; display: block; } .frq-aval-pe .btn:last-child { margin-left: auto; }
.frq-importar { display: grid; gap: 10px; margin-top: 10px; } .frq-colar { height: 170px !important; white-space: pre; overflow: auto; } .frq-conta { color: var(--text-2); } .frq-conta b { color: var(--text); } .frq-nomes { display: flex; flex-wrap: wrap; gap: 5px; max-height: 112px; overflow: auto; margin-top: 7px; } .frq-nomes span { background: var(--field-bg); border-radius: 10px; padding: 2px 9px; font-size: 12px; } .frq-nomes .ja { color: var(--text-2); text-decoration: line-through; }
.frq-datas { display: flex; gap: 26px; margin-top: 10px; } .frq-datas > div:last-child { flex: 1; display: grid; gap: 12px; align-content: start; } .frq-cal .of-muted { margin: 8px 0 0; text-align: center; } .frq-semana { display: flex; flex-wrap: wrap; gap: 5px; } .frq-ate { display: grid; gap: 7px; } .frq-ate .edu-campo > span:first-child { flex: 0 0 34px; min-width: 0; } .frq-datas .btn { height: 26px; justify-self: start; }
.frq-mini { position: absolute; inset: 0; padding: 12px 12px 0; background: #fff; font: 7px/1 -apple-system, Helvetica; color: #333; text-align: left; } .frq-mini div { display: flex; align-items: center; gap: 4px; height: 19px; border-bottom: .5px solid #e5e5ea; } .frq-mini b.l { width: 48px; font-size: 7.5px; font-weight: 500; } .frq-mini i { width: 7px; height: 7px; border-radius: 50%; background: #34c759; } .frq-mini .f { background: #ff3b30; border-radius: 2px; } .frq-mini .j { background: #ff9500; border-radius: 2px; } .frq-mini .n { background: #007aff; border-radius: 0; height: 5px; margin-right: -4px; width: 9px; } .frq-mini em { margin-left: auto; font-style: normal; font-weight: 600; } .frq-mini:empty::after { content: ""; position: absolute; left: 12px; right: 12px; top: 12px; bottom: 12px; background: repeating-linear-gradient(transparent 0 18px, #e5e5ea 18px 19px); }
@container pjx (max-width: 760px) { .frq-ult, .frq-tabela .larga, .frq-n { display: none; } .frq-linha { padding: 8px 6px; } .frq-linha + .frq-linha::before { left: 44px; } .frq-pfj button { width: 40px; height: 36px; font-size: 14px; } .edu-app .frq-corpo.cheio { padding: 12px 0 0; } .frq-corpo.cheio > .edu-cab { padding: 0 12px; } .frq-grade .nome { width: 128px; min-width: 128px; max-width: 128px; padding-left: 10px; } .frq-grade .nome span { display: none; } .frq-grade .mes span { left: 134px; } .freq .fim.n { display: none; } .notas th[data-a] { min-width: 80px; } .notas thead button b { max-width: 84px; } .notas .fim { min-width: 66px; padding-right: 12px; } .notas tbody .fim small { display: none; } .freq .fim.p { width: 70px; min-width: 70px; padding-right: 12px; } .frq-celnome { min-width: 0; } .frq-novo input { margin-left: 0; width: 100%; } .frq-datas { flex-direction: column; gap: 18px; } .frq-cal { margin: 0 auto; width: 270px; } .frq-atencao small { display: none; } }
`;
