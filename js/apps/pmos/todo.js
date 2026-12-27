import { h, onContext } from '../../util.js';
import { showMenu, closeMenu } from '../../system.js';
import { estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { group, select, escHTML, ico } from '../escritorio/comum.js';
import {
  IC, aoColarLinhas, areaAuto, arrastavel, aviso, baixarCSV, biblioteca, botaoData, busca, dataOk, diasAte, encher, estiloComum, estreita, focarTexto, historico, ib, interpretar, isoLocal,
  listaMarcavel, marca, meioDia, menuEditar, nomeDoc, paleta, plural, popover, rotuloData, salvarSozinho, segmentos, semAcento, somaDias, teclas, textoEditavel, tomPrazo, topoDetalhes, transicao,
} from './kanban.js';

// Símbolo da lista no Cais ↔ emoji que o PMOS mostra.
const SIMBOLOS = {
  '📋': '<path d="M8 6h8M8 10h8M8 14h8"/><path d="M4.5 6h.01M4.5 10h.01M4.5 14h.01" stroke-width="2.4"/>', '💼': '<rect x="3.5" y="6.5" width="13" height="9.5" rx="2"/><path d="M7.5 6.5V5a1.2 1.2 0 0 1 1.2-1.2h2.6A1.2 1.2 0 0 1 12.5 5v1.5M3.5 10.5h13"/>',
  '🏠': '<path d="m3.5 9.5 6.5-5.5 6.5 5.5M5.5 8.5v7.5h9V8.5"/>', '📚': '<path d="M10 5.5C8 4 5.5 3.9 3.5 4.5v10.5c2-.6 4.5-.5 6.5 1 2-1.5 4.5-1.6 6.5-1V4.5c-2-.6-4.5-.5-6.5 1zM10 5.5V16"/>',
  '🏃': '<path d="M3 10.5h3.2l1.8-5 3.2 9 2-4H17"/>', '💰': '<circle cx="10" cy="10" r="6.8"/><path d="M12.3 7.6c-.5-.8-1.3-1.1-2.3-1.1-1.3 0-2.2.6-2.2 1.7 0 2.4 4.6 1.2 4.6 3.6 0 1.1-1 1.8-2.4 1.8-1.1 0-2-.4-2.5-1.3M10 5.2v1.3M10 13.6v1.3"/>',
  '📌': '<path d="M7 3.5h6M8 3.5v4.8L5.5 11v1.2h9V11L12 8.3V3.5M10 12.2V17"/>', '🛒': '<path d="M3 4.5h2l1.8 8h7.7l1.5-5.8H5.7"/><circle cx="8" cy="15.5" r="1"/><circle cx="13.5" cy="15.5" r="1"/>',
  '✈': '<path d="m3 10.5 14-6-5 12-2.5-4.5z"/><path d="M9.5 12 17 4.5"/>', '🎁': '<rect x="4" y="8.5" width="12" height="8" rx="1.2"/><path d="M3.5 6h13v2.5h-13zM10 6v10.5M10 6C8 6 6.5 5 7 3.7 7.6 2.5 9.7 3.5 10 6c.3-2.5 2.4-3.5 3-2.3C13.5 5 12 6 10 6z"/>',
  '⭐': '<path d="m10 3.5 2 4.2 4.6.5-3.4 3.1 1 4.5L10 13.5l-4.2 2.3 1-4.5-3.4-3.1L8 7.7z"/>', '👥': '<circle cx="7.5" cy="7.5" r="2.6"/><path d="M2.8 15.5c.4-2.6 2.2-3.9 4.7-3.9s4.3 1.3 4.7 3.9M12.8 5.2a2.5 2.5 0 0 1 0 4.7M14.2 11.9c1.7.4 2.7 1.6 3 3.6"/>',
  '🔧': '<path d="M12.5 3.8a4 4 0 0 0-4.7 5.3L3.5 13.4l3 3 4.3-4.3a4 4 0 0 0 5.3-4.7L13.8 9.7l-2.5-.9-.9-2.5z"/>', '🌱': '<path d="M10 16.5V9.5M10 11C10 7.5 7.5 5.5 4 5.5 4 9 6.5 11 10 11zM10 9.5c0-3 2-4.8 5.5-5 0 3.3-2 5-5.5 5z"/>',
  '💊': '<rect x="2.8" y="7" width="14.4" height="6" rx="3" transform="rotate(-40 10 10)"/><path d="m7.8 8.2 4 4.3"/>', '☕': '<path d="M4.5 7.5h9.5v4.5a4 4 0 0 1-4 4H8.5a4 4 0 0 1-4-4zM14 8.5h1a2 2 0 0 1 0 4h-1M7.5 3v2M11 3v2"/>',
};
const simbolo = (c) => SIMBOLOS[String(c?.icon || '').replace(/\ufe0f/g, '')] || SIMBOLOS['📋'];
const CATEGORIAS = [
  ['trabalho', 'Trabalho', '💼', '#3498db'], ['pessoal', 'Pessoal', '🏠', '#2ecc71'], ['estudos', 'Estudos', '📚', '#9b59b6'], ['saude', 'Saúde', '🏃', '#e74c3c'],
  ['financas', 'Finanças', '💰', '#f39c12'], ['outro', 'Outro', '📌', '#95a5a6']
];
const PRIO = { baixa: ['Baixa', '', '#8e8e93'], media: ['Média', '', ''], alta: ['Alta', '!', '#ff9500'], urgente: ['Urgente', '!!', '#ff3b30'] };
const UNIDADES = { dia: ['dia', 'dias'], semana: ['semana', 'semanas'], mes: ['mês', 'meses'], ano: ['ano', 'anos'] };
const REPETIR = [
  ['', 'Nunca'], ['1 dia', 'Todos os dias'], ['1 util', 'Dias úteis'], ['1 semana', 'Toda semana'], ['2 semana', 'A cada 2 semanas'], ['1 mes', 'Todo mês'], ['3 mes', 'A cada 3 meses'],
  ['1 ano', 'Todo ano']
];
/** Repetição é um texto "quantidade unidade" ("2 semana"); o rótulo também vai nas notas, que é o que o PMOS guarda. */
const rotuloRep = (r) => { const [n, u] = r.split(' '); return REPETIR.find(([v]) => v === r)?.[1] || `A cada ${n} ${UNIDADES[u]?.[n === '1' ? 0 : 1] || u}`; };
const lerRep = (s) => {
  const m = /^a cada (\d{1,3}) (dia|semana|mes|ano)/.exec(semAcento(s).replace('meses', 'mes'));
  return REPETIR.find(([v, l]) => v && semAcento(l) === semAcento(s).trim())?.[0] || (m ? `${+m[1]} ${m[2]}` : '');
};
function seguinte(iso, r) {
  const hoje = hojeISO(), [q, u] = r.split(' '), n = Math.max(1, +q || 1), base = meioDia(iso || hoje), dia = base.getDate();
  for (let k = 1; ; k++) {
    const d = new Date(base);
    if (u === 'util') { for (let f = 0; f < k;) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) f++; } }
    else if (u === 'mes' || u === 'ano') {
      d.setDate(1);
      d.setMonth(d.getMonth() + k * n * (u === 'ano' ? 12 : 1));
      d.setDate(Math.min(dia, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    }
    else d.setDate(d.getDate() + k * n * (u === 'semana' ? 7 : 1));
    if (isoLocal(d) >= hoje || k > 4000) return isoLocal(d);
  }
}
/** "Regar as plantas toda segunda": tira a repetição do fim da frase. */
function comRepeticao(frase) {
  const t = frase.trim().normalize('NFC'), m = /\s(?:(todo dia|todos os dias|diariamente)|(dias uteis|todo dia util)|(toda semana|semanalmente)|(todo mes|mensalmente)|(todo ano|anualmente)|tod[ao]s?(?: as| os)? (domingo|segunda|terca|quarta|quinta|sexta|sabado)s?(?:-feiras?)?|(a cada \d{1,3} (?:dias?|semanas?|mes(?:es)?|anos?)))$/.exec(semAcento(t));
  if (!m) return { frase: t, repete: '' };
  const resto = t.slice(0, m.index);
  return { frase: m[6] ? `${resto} ${m[6]}` : resto, repete: m[1] ? '1 dia' : m[2] ? '1 util' : m[3] || m[6] ? '1 semana' : m[4] ? '1 mes' : m[5] ? '1 ano' : lerRep(m[7]) };
}
const bloco = (c) => [
  c?.repete && `Repete: ${rotuloRep(c.repete)}`, c?.sub?.length && `Subtarefas:\n${c.sub.map((s) => `- [${s.feito ? 'x' : ' '}] ${s.texto}`).join('\n')}`
].filter(Boolean).join('\n');
/** Separa das notas o bloco que o Cais escreve no fim delas (repetição e subtarefas). */
function separar(notas) {
  const l = String(notas || '').split('\n'), sub = [];
  let i = l.length, repete = '';
  while (i && /^- \[[ x]\] /i.test(l[i - 1])) { i--; sub.unshift({ texto: l[i].slice(6), feito: /x/i.test(l[i][3]) }); }
  if (sub.length && l[i - 1] !== 'Subtarefas:') return { notas: String(notas || ''), sub: [], repete };
  if (sub.length) i--;
  const m = i && /^Repete: (.+)$/.exec(l[i - 1]);
  if (m && lerRep(m[1])) { repete = lerRep(m[1]); i--; }
  return { notas: (sub.length || repete ? l.slice(0, i) : l).join('\n').trim(), sub, repete };
}
const tarefa = (text = '', x = {}) => ({ id: novoId('todo'), text, priority: 'media', dueDate: null, category: null, notes: null, completed: false, createdAt: new Date().toISOString(), ...x });
/** Cria a próxima ocorrência de uma tarefa que repete; a concluída guarda de quem nasceu a seguinte. */
function gerar(t) {
  const { repete, sub } = t.cais, n = tarefa(t.text, { priority: t.priority, category: t.category, notes: t.notes, dueDate: seguinte(t.dueDate, repete) });
  n.cais = { repete, ...(sub ? { sub: sub.map((s) => ({ ...s, feito: false })) } : {}) };
  t.cais = { ...t.cais, repete: undefined, gerou: n.id, repetia: repete };
  return n;
}
const atrasada = (t) => tomPrazo(t.dueDate, t.completed) === 'atrasado';

const def = {
  id: 'todo', nome: 'To-Do Avançado', ext: 'todo', nomeDoc: 'Nova Lista', largura: 980, altura: 690,
  vazio: () => ({ appDataType: 'advanced-todo', version: 1, categories: CATEGORIAS.map(([id, name, icon, color]) => ({ id, name, icon, color })), tasks: [] }),
  ler(texto) {
    const raw = JSON.parse(texto), p = Array.isArray(raw) ? { tasks: raw } : raw;
    if (!p || typeof p !== 'object') throw new Error('não é uma lista do To-Do');
    const base = def.vazio(), vistos = new Set(), iso = (v) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : '');
    const categories = (Array.isArray(p.categories) && p.categories.length ? p.categories : base.categories).map((c, i) => ({
      ...c, id: String(c?.id || `categoria_${i + 1}`).trim().toLowerCase().replace(/\s+/g, '-'), name: String(c?.name || c?.label || 'Lista').trim().slice(0, 60),
      icon: String(c?.icon || '📌'), color: /^#([0-9a-f]{3}){1,2}$/i.test(c?.color) ? c.color : '#95a5a6'
    })).filter((c) => !vistos.has(c.id) && vistos.add(c.id));
    const tasks = (Array.isArray(p.tasks) ? p.tasks : []).filter((t) => t && typeof t === 'object' && String(t.text ?? t.title ?? t.name ?? '').trim()).map(({ completedAt, title, name, ...t }) => {
      const s = separar(t.notes), cais = { ...t.cais, ...(s.sub.length ? { sub: s.sub } : {}), ...(s.repete ? { repete: s.repete } : {}) }, fim = iso(completedAt);
      return {
        ...t, id: String(t.id ?? novoId('todo')), text: String(t.text ?? title ?? name).trim(), priority: PRIO[t.priority] ? t.priority : 'media', dueDate: dataOk(t.dueDate) || null,
        category: t.category ? String(t.category) : null, notes: s.notas || null, completed: !!t.completed, createdAt: iso(t.createdAt) || new Date().toISOString(),
        ...(fim ? { completedAt: fim } : {}), cais: Object.keys(cais).length ? cais : undefined
      };
    });
    // Tarefa que repete e foi concluída no PMOS: a próxima nasce aqui.
    for (const t of tasks.filter((x) => x.completed && x.cais?.repete)) tasks.push(gerar(t));
    return { ...base, ...(Array.isArray(raw) ? {} : raw), categories, tasks };
  },
  gravar: (e) => ({ ...e, tasks: e.tasks.filter((t) => t.text.trim()).map(({ cais, ...t }) => {
    const sub = cais?.sub?.filter((s) => s.texto.trim()), c = Object.fromEntries(Object.entries({ ...cais, sub: sub?.length ? sub : undefined }).filter(([, v]) => v)), b = bloco(c);
    return { ...t, text: t.text.trim(), notes: [t.notes?.trim(), b].filter(Boolean).join('\n\n') || null, ...(Object.keys(c).length ? { cais: c } : {}) };
  }) }),

  montar(ctx) {
    estiloComum(ctx.root); estilo('todo', ESTILO); salvarSozinho(ctx, 'todo');
    let sel = null, visao = null, texto = '', comFeitas = false, painelParado = false;
    const saindo = new Map(), dobradas = new Set();
    const lado = h('nav.pm-side.tdo-lado'), fichas = h('div.tdo-fichas'), corpo = h('div.pm-content.flat.tdo-corpo'), inspetor = h('aside.of-inspector');
    ctx.root.append(fichas, h('div.pm-main', lado, corpo, inspetor));
    const hist = historico(ctx, () => deslizar(render));
    const ts = () => ctx.estado.tasks, cats = () => ctx.estado.categories, cat = (id) => cats().find((c) => c.id === id), achar = (id) => ts().find((t) => t.id === id);
    const VISOES = {
      hoje: ['Hoje', '#007aff', (t) => !t.completed && !!t.dueDate && diasAte(t.dueDate) <= 0],
      proximas: ['Próximas', '#ff3b30', (t) => !t.completed && !!t.dueDate && diasAte(t.dueDate) > 0], todas: ['Todas', '#5b5b60', (t) => !t.completed],
      feitas: ['Concluídas', '#34c759', (t) => t.completed]
    };
    const doCat = (id) => (t) => (id ? t.category === id : !cat(t.category)), info = () => VISOES[visao] || (visao === 'l:' ? ['Sem lista', '#8e8e93', doCat('')] : [cat(visao.slice(2)).name, cat(visao.slice(2)).color, doCat(visao.slice(2))]);
    const mudar = (chave) => { hist.registrar(chave); render(); }, deslizar = (fn) => transicao(corpo, '.tdo-item', fn);
    const textoDe = (id) => corpo.querySelector(`.tdo-item[data-id="${CSS.escape(id)}"] .tdo-txt`);

    // ---------------------------------------------------------------- ações
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDetalhes.classList.toggle('on', on); renderInspetor(); }
    function selecionar(id) { if (sel === id) return; sel = id; corpo.querySelectorAll('.tdo-item').forEach((e) => e.classList.toggle('sel', e.dataset.id === id)); renderInspetor(); }
    const ir = (v) => { visao = v; sel = null; saindo.forEach(clearTimeout); saindo.clear(); texto = campoBusca.value = ''; render(); corpo.scrollTop = 0; };
    function concluir(t) {
      if (t.completed) {
        // Reabrir a que repetia desfaz a próxima, a não ser que ela também já tenha sido concluída.
        const n = t.cais?.gerou && achar(t.cais.gerou);
        if (t.cais?.gerou && !n?.completed) { t.cais = { ...t.cais, repete: n?.cais?.repete || t.cais.repetia, gerou: undefined, repetia: undefined }; ctx.estado.tasks = ts().filter((x) => x !== n); }
        t.completed = false; delete t.completedAt;
      } else {
        t.completed = true; t.completedAt = new Date().toISOString();
        if (t.cais?.repete) { const n = gerar(t); ts().splice(ts().indexOf(t) + 1, 0, n); }
      }
      hist.registrar(); clearTimeout(saindo.get(t.id));
      // Fica um instante riscada antes de sair, para dar tempo de desmarcar.
      if (visao !== 'feitas' && t.completed) saindo.set(
        t.id, setTimeout(() => { saindo.delete(t.id); if (!corpo.contains(document.activeElement) || !document.activeElement.isContentEditable) deslizar(render); else renderLado(); }, 1300)
      );
      else saindo.delete(t.id);
      const el = corpo.querySelector(`.tdo-item[data-id="${CSS.escape(t.id)}"]`); if (el) el.replaceWith(linha(t)); renderLado(); renderInspetor();
      if (t.cais?.gerou) aviso(ctx.root, `Próxima: ${rotuloData(achar(t.cais.gerou).dueDate, true).toLowerCase()}`);
    }
    function apagar(id, quieto) {
      const t = achar(id), ids = [...corpo.querySelectorAll('.tdo-item')].map((e) => e.dataset.id), viz = ids[ids.indexOf(id) - 1];
      ctx.estado.tasks = ts().filter((x) => x.id !== id); sel = null; deslizar(() => mudar());
      if (quieto) focarTexto(viz && textoDe(viz)); else { if (estreita(ctx)) detalhes(false); aviso(ctx.root, `“${t.text || 'Tarefa'}” apagada`, 'Desfazer', hist.desfazer); }
    }
    const herdar = (g = {}) => ({
      ...(visao === 'hoje' ? { dueDate: hojeISO() } : {}), ...(visao.startsWith('l:') ? { category: visao.slice(2) || null } : {}),
      ...(g.tipo === 'lista' ? { category: g.k || null } : g.tipo === 'dia' ? { dueDate: g.k } : {})
    });
    /** Lê repetição, data, prioridade e lista (#nome) no fim da frase. Etiqueta que não é lista volta para o texto. */
    function ler(frase, extra) {
      const r = { texto: frase, repete: '', data: '', prioridade: '', etiquetas: [] }, listaDe = (e) => cats().find((c) => semAcento(c.name) === semAcento(e));
      for (let volta = 0; volta < 2; volta++) { // duas voltas: "toda segunda !alta" e "!alta toda segunda"
        const c = r.repete ? { frase: r.texto, repete: r.repete } : comRepeticao(r.texto), i = interpretar(c.frase, '#!');
        Object.assign(r, { texto: i.texto, repete: c.repete, data: r.data || i.data, prioridade: r.prioridade || i.prioridade, etiquetas: [...i.etiquetas, ...r.etiquetas] });
      }
      const text = [r.texto, ...r.etiquetas.filter((e) => !listaDe(e)).map((e) => `#${e.replace(/ /g, '_')}`)].join(' ').trim();
      return text && { text, repete: r.repete, data: r.data || (r.repete && !extra?.dueDate ? hojeISO() : ''), lista: r.etiquetas.map(listaDe).find(Boolean), prioridade: r.prioridade };
    }
    function criar(frase, extra = {}) {
      const r = ler(frase, extra); if (!r) return null;
      const t = tarefa(
        r.text,
        {
          ...extra, ...(r.data ? { dueDate: r.data } : {}), ...(r.prioridade ? { priority: r.prioridade } : {}), ...(r.lista ? { category: r.lista.id } : {}),
          ...(r.repete ? { cais: { repete: r.repete } } : {})
        }
      );
      ts().push(t); return t;
    }
    /** Cria uma ou mais tarefas; se a data levou alguma para outra visão, diz para onde foi. */
    function adicionar(frases, extra) {
      const novas = frases.map((f) => criar(f, extra)).filter(Boolean), fora = () => novas.find((t) => !textoDe(t.id));
      deslizar(() => mudar());
      if (fora()?.dueDate) aviso(ctx.root, `“${fora().text}” ficou para ${rotuloData(fora().dueDate, true).toLowerCase()}`, 'Ver', () => ir(diasAte(fora().dueDate) > 0 ? 'proximas' : 'hoje'));
    }
    function depoisDe(id) {
      if (texto) return document.activeElement.blur(); // no resultado da busca, Enter só termina a edição
      const t = achar(id), n = tarefa('', { category: t.category, dueDate: ['hoje', 'proximas'].includes(visao) ? (atrasada(t) ? hojeISO() : t.dueDate) : null });
      ts().splice(ts().indexOf(t) + 1, 0, n);
      sel = n.id;
      mudar();
      focarTexto(textoDe(n.id));
    }
    function menuTarefa(id, x, y) {
      const t = achar(id); selecionar(id);
      const el = corpo.querySelector(`.tdo-item[data-id="${CSS.escape(id)}"]`), viz = (n) => { const v = n < 0 ? el?.previousElementSibling : el?.nextElementSibling; return v?.matches('.tdo-item') ? achar(v.dataset.id) : null; };
      const passo = (n) => { const v = viz(n); ts().splice(ts().indexOf(t), 1); ts().splice(ts().indexOf(v) + (n > 0 ? 1 : 0), 0, t); deslizar(() => mudar()); };
      showMenu([
        { label: t.completed ? 'Reabrir' : 'Concluir', action: () => concluir(t) }, { label: 'Detalhes', action: () => detalhes(true) }, {
          label: 'Nova subtarefa',
          action: () => {
            t.cais = { ...t.cais, sub: [...(t.cais?.sub || []), { texto: '', feito: false }] };
            dobradas.delete(id);
            render();
            focarTexto([...corpo.querySelectorAll(`.tdo-item[data-id="${CSS.escape(id)}"] .tdo-sub .pjx-txt`)].pop());
          }
        }, { sep: true },
        {
          label: 'Data',
          submenu: [
            ['Hoje', 0], ['Amanhã', 1], ['Em uma semana', 7], ['Sem data', null]
          ].map(([label, n]) => ({ label, action: () => { t.dueDate = n == null ? null : somaDias(hojeISO(), n); deslizar(() => mudar()); } }))
        },
        { label: 'Prioridade', submenu: Object.entries(PRIO).reverse().map(([k, [label]]) => ({ label, checked: t.priority === k, action: () => { t.priority = k; mudar(); } })) },
        {
          label: 'Mover para a lista',
          submenu: [
            ...cats().map((c) => ({ label: c.name, checked: t.category === c.id, action: () => { t.category = c.id; deslizar(() => mudar()); } })),
            { label: 'Sem lista', checked: !cat(t.category), action: () => { t.category = null; deslizar(() => mudar()); } }
          ]
        },
        { sep: true }, { label: 'Mover para cima', disabled: !viz(-1), action: () => passo(-1) }, { label: 'Mover para baixo', disabled: !viz(1), action: () => passo(1) },
        { sep: true }, { label: 'Apagar', action: () => apagar(id) },
      ], x, y);
    }
    function novaLista() {
      const c = { id: novoId('lista'), name: 'Nova Lista', icon: '📋', color: ['#007aff', '#ff9500', '#34c759', '#af52de', '#ff2d55', '#30b0c7'][cats().length % 6] };
      cats().push(c);
      hist.registrar();
      ir(`l:${c.id}`);
      editarLista(c);
    }
    const ancoraLista = (c) => [...lado.querySelectorAll('[data-l]'), ...fichas.querySelectorAll('[data-l]')].find((e) => e.dataset.l === `l:${c.id}` && e.offsetParent) || corpo;
    function editarLista(c) {
      const nome = h('input.pm-field', { value: c.name, 'aria-label': 'Nome da lista' }), icones = h('div.tdo-icones'), cores = h('div');
      const pintar = () => {
        icones.replaceChildren(...Object.entries(SIMBOLOS).map(([e, s]) => h(`button${s === simbolo(c) ? '.on' : ''}`, { style: { '--c': c.color }, 'aria-label': `Símbolo ${e}`, html: ico(s), onclick: () => { c.icon = e; mudar(); pintar(); } })));
        cores.replaceChildren(paleta(c.color, (v) => { c.color = v; mudar(); pintar(); }, false));
      };
      nome.addEventListener('input', () => { c.name = nome.value.slice(0, 60) || 'Lista'; mudar(`lista:${c.id}`); });
      nome.addEventListener('keydown', (e) => { if (e.key === 'Enter') closeMenu(); });
      pintar(); popover(ancoraLista(c), h('div.tdo-editar', nome, cores, icones)); nome.focus(); nome.select();
    }
    function menuLista(c, x, y) {
      const i = cats().indexOf(c), mover = (n) => { cats().splice(i, 1); cats().splice(i + n, 0, c); mudar(); };
      showMenu([{ label: 'Nome, cor e símbolo…', action: () => editarLista(c) }, { label: 'Mover para cima', disabled: !i, action: () => mover(-1) }, {
        label: 'Mover para baixo', disabled: i === cats().length - 1, action: () => mover(1)
      }, { sep: true },
        {
          label: 'Apagar lista', disabled: cats().length < 2,
          action: () => {
            const n = ts().filter((t) => t.category === c.id).length;
            ctx.estado.categories = cats().filter((x2) => x2 !== c);
            ts().forEach((t) => { if (t.category === c.id) t.category = null; });
            if (visao === `l:${c.id}`) visao = 'todas';
            mudar();
            aviso(ctx.root, `Lista “${c.name}” apagada${n ? `; ${plural(n, 'tarefa ficou', 'tarefas ficaram')} sem lista` : ''}`, 'Desfazer', hist.desfazer);
          }
        }], x, y);
    }

    // ---------------------------------------------------------------- desenho
    const selo = (c, s) => h('span.tdo-ic', { style: { '--c': c }, html: ico(s) });
    const campoTexto = (t) => textoEditavel(t.text, {
      ph: 'Nova tarefa', classe: '.tdo-txt', aoFocar: () => selecionar(t.id), aoEnter: (c) => (t.text.trim() ? depoisDe(t.id) : c.blur()), aoVazio: () => t.cais?.sub?.length || t.notes || apagar(t.id, true),
      aoMudar(v) { t.text = v; hist.registrar(`texto:${t.id}`); const ti = sel === t.id && inspetor.querySelector('.pjx-titulo'); if (ti) ti.value = v; },
      aoSair(antes) {
        if (t.text.trim() || !achar(t.id)) return;
        if (antes.trim() && (t.cais?.sub?.length || t.notes)) t.text = antes; else { ctx.estado.tasks = ts().filter((x) => x !== t); if (sel === t.id) sel = null; }
        mudar(`texto:${t.id}`);
      },
      aoColar(ls) {
        const i = ts().indexOf(t), novas = ls.slice(t.text.trim() ? 0 : 1).map((x) => tarefa(x, { category: t.category, dueDate: t.dueDate }));
        if (!t.text.trim()) t.text = ls[0];
        ts().splice(i + 1, 0, ...novas);
        mudar();
        focarTexto(textoDe((novas.pop() || t).id));
      },
      vizinho(n) { const c = [...corpo.querySelectorAll('.tdo-txt, .tdo-nova input')]; return c[c.indexOf(textoDe(t.id)) + n]; },
    });
    function linha(t) {
      const c = cat(t.category), cor = c?.color || '#8e8e93', sub = t.cais?.sub || [], ok = sub.filter((s) => s.feito).length, [, marcaP, corP] = PRIO[t.priority], fora = !visao.startsWith('l:') && visao !== 'todas';
      const meta = [
        t.dueDate ? h(`span.${tomPrazo(t.dueDate, t.completed) || 'normal'}`, { title: dataBR(t.dueDate) }, rotuloData(t.dueDate, true)) : null,
        t.cais?.repete ? h('span.tdo-rep', { html: ico(IC.repete) }, rotuloRep(t.cais.repete).toLowerCase()) : null, sub.length ? h('span', `${ok} de ${sub.length}`) : null,
        fora && c ? h('span.tdo-cat', h('i.pm-dot', { style: { '--c': cor } }), c.name) : null, t.priority === 'baixa' ? h('span', 'Prioridade baixa') : null
      ].filter(Boolean);
      const gravaSub = (k) => { t.cais = { ...t.cais, sub }; hist.registrar(k && `sub:${t.id}`); };
      const redesenhar = (foco) => { const n = linha(t); el.replaceWith(n); if (foco != null) focarTexto(n.querySelectorAll('.tdo-sub .pjx-txt')[foco]); renderInspetor(); };
      const el = h(`div.tdo-item${sel === t.id ? '.sel' : ''}${t.completed ? '.feita' : ''}`, { 'data-id': t.id },
        h('div.tdo-linha', h('span.tdo-alca', { 'data-alca': '', title: 'Arrastar', html: ico(IC.alca) }), marca(t.completed, () => concluir(t), cor),
          h(
            'div.tdo-meio', h('div.tdo-topo', marcaP ? h('b.tdo-p', { style: { color: corP }, title: `Prioridade ${PRIO[t.priority][0].toLowerCase()}` }, marcaP) : null, campoTexto(t)),
            t.notes ? h('div.tdo-nota', t.notes) : null, meta.length ? h('div.tdo-meta', ...meta) : null
          ),
          sub.length ? ib(
            dobradas.has(t.id) ? 'dir' : 'baixo', 'Mostrar ou ocultar subtarefas', () => { dobradas.has(t.id) ? dobradas.delete(t.id) : dobradas.add(t.id); redesenhar(); }
          ) : null,
          ib('<circle cx="10" cy="10" r="6.8"/><path d="M10 9.2v4M10 6.8v.1"/>', 'Detalhes', () => { selecionar(t.id); detalhes(true); }, '.pjx-some.tdo-i')),
        sub.length && !dobradas.has(t.id) ? h('div.tdo-subs', ...sub.map((s, i) => h(`div.tdo-sub${s.feito ? '.feita' : ''}`, marca(
          s.feito, () => { s.feito = !s.feito; gravaSub(); redesenhar(); }, cor
        ), textoEditavel(s.texto, {
          ph: 'Nova subtarefa', aoFocar: () => selecionar(t.id), aoMudar(v) { s.texto = v; gravaSub(true); }, aoEnter() {
            if (!s.texto.trim()) return;
            sub.splice(i + 1, 0, { texto: '', feito: false });
            gravaSub();
            redesenhar(i + 1);
          }, aoVazio() { sub.splice(i, 1); gravaSub(); redesenhar(i ? i - 1 : null); },
          aoSair() { if (!s.texto.trim() && sub.includes(s)) { sub.splice(sub.indexOf(s), 1); gravaSub(); redesenhar(); } },
        })))) : null);
      return el;
    }
    function nova(g) {
      const dica = h('div.tdo-dica'), i = h('input', { placeholder: 'Nova tarefa', 'aria-label': 'Nova tarefa', 'data-g': g?.k ?? '' }), onde = herdar(g);
      const refocar = () => corpo.querySelector(`.tdo-nova input[data-g="${CSS.escape(g?.k ?? '')}"]`)?.focus();
      i.addEventListener(
        'input',
        () => {
          const r = i.value.trim() && ler(i.value, onde);
          dica.replaceChildren(...(r ? [r.data && rotuloData(r.data, true), r.repete && rotuloRep(r.repete), r.prioridade && `Prioridade ${r.prioridade}`, r.lista?.name] : []).filter(Boolean).map((x) => h('span.pm-chip', x)));
        }
      );
      i.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && i.value.trim()) { e.preventDefault(); adicionar([i.value], onde); refocar(); } else if (e.key === 'Escape') { i.value = ''; i.blur(); }
        else if (e.key === 'ArrowUp') { const c = [...corpo.querySelectorAll('.tdo-txt, .tdo-nova input')], p = c[c.indexOf(i) - 1]; if (p) { e.preventDefault(); focarTexto(p); } }
      });
      i.addEventListener('blur', () => setTimeout(() => { if (i.isConnected && document.activeElement !== i && i.value.trim()) adicionar([i.value], onde); }, 160));
      aoColarLinhas(i, (l) => { adicionar(l, onde); refocar(); });
      return h('label.tdo-nova', { 'data-fim': '' }, h('span.pjx-marca'), i, dica);
    }
    function grupos() {
      const q = semAcento(texto.trim());
      if (q) return [{ ts: ts().filter((t) => semAcento(`${t.text} ${t.notes || ''} ${cat(t.category)?.name || ''} ${(t.cais?.sub || []).map((s) => s.texto).join(' ')}`).includes(q)).sort((a, b) => a.completed - b.completed) }];
      const vis = ts().filter((t) => info()[2](t) || saindo.has(t.id) && (VISOES[visao] ? info()[2]({ ...t, completed: false }) : info()[2](t))), dia = meioDia(hojeISO());
      const por = (f, rotulo, extra = () => ({})) => [...Map.groupBy ? Map.groupBy(vis, f) : vis.reduce((m, t) => m.set(f(t), [...(m.get(f(t)) || []), t]), new Map())].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, l]) => ({ k, l: rotulo(k), ts: l, ...extra(k) }));
      if (visao === 'hoje') {
        const at = vis.filter(atrasada);
        return [...(at.length ? [
          { k: 'atras', l: 'Atrasadas', ts: at.sort((a, b) => a.dueDate.localeCompare(b.dueDate)) }, { k: hojeISO(), l: 'Hoje', tipo: 'dia', ts: vis.filter((t) => !atrasada(t)), nova: true }
        ] : [{ k: hojeISO(), tipo: 'dia', ts: vis, nova: true }])];
      }
      if (visao === 'proximas') return por(
        (t) => (diasAte(t.dueDate) <= 7 ? t.dueDate : `${t.dueDate.slice(0, 7)}-99`),
        (k) => (k.endsWith('99') ? meioDia(`${k.slice(0, 7)}-01`).toLocaleDateString(
          'pt-BR', { month: 'long', ...(k.slice(0, 4) === hojeISO().slice(0, 4) ? {} : { year: 'numeric' }) }
        ) : diasAte(k) === 1 ? 'Amanhã' : meioDia(k).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' })),
        (k) => (k.endsWith('99') ? {} : { tipo: 'dia', nova: true })
      );
      if (visao === 'todas') return [
        ...cats().map((c) => ({ k: c.id, l: c.name, c: c.color, tipo: 'lista', nova: true, ts: vis.filter(doCat(c.id)) })),
        { k: '', l: 'Sem lista', tipo: 'lista', nova: true, ts: vis.filter(doCat('')) }
      ].filter((g) => g.ts.length);
      if (visao === 'feitas') return por(
        (t) => { const n = t.completedAt ? Math.round((dia - meioDia(isoLocal(new Date(t.completedAt)))) / 864e5) : 999; return n <= 0 ? 0 : n === 1 ? 1 : n <= 7 ? 2 : n <= 30 ? 3 : 4; },
        (k) => ['Hoje', 'Ontem', 'Últimos 7 dias', 'Últimos 30 dias', 'Antes'][k]
      );
      const feitas = vis.filter((t) => t.completed && !saindo.has(t.id));
      return [
        { k: visao.slice(2), tipo: 'lista', nova: true, ts: vis.filter((t) => !t.completed || saindo.has(t.id)) },
        ...(comFeitas && feitas.length ? [{ k: 'f', l: 'Concluídas', ts: feitas }] : [])
      ];
    }
    function renderLado() {
      const n = (f) => ts().filter((t) => t.text.trim() && f(t)).length, aberta = (f) => (t) => !t.completed && f(t), sem = n(aberta(doCat('')));
      const cal = `<rect x="3.5" y="4.5" width="13" height="12" rx="2.2"/><path d="M3.5 8h13"/><text x="10" y="14.6" text-anchor="middle" font-size="6.5" font-weight="700" fill="currentColor" stroke="none" font-family="-apple-system,Helvetica">${new Date().getDate()}</text>`;
      const ics = { hoje: cal, proximas: IC.calendario, todas: '<path d="M3.5 11.5h3.6l1 2h3.8l1-2h3.6M3.5 11.5 5.5 5h9l2 6.5V15a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1z"/>', feitas: IC.certo };
      encher(lado, h(
        'div.tdo-blocos',
        ...Object.entries(VISOES).map(([k, [l, c, f]]) => h(
          `button.tdo-bloco${visao === k ? '.on' : ''}`, { style: { '--c': c }, 'aria-current': visao === k ? 'page' : null, onclick: () => ir(k) }, selo(c, ics[k]), h('b', String(n(f))),
          h('span', l)
        ))
      ),
        h('div.pm-side-head', 'Minhas Listas'), ...cats().map((c) => {
          const it = h(
            `div.pm-side-item.tdo-li${visao === `l:${c.id}` ? '.sel' : ''}`, { role: 'button', 'data-l': `l:${c.id}`, onclick: () => ir(`l:${c.id}`) }, selo(c.color, simbolo(c)),
            h('span.tdo-corta', c.name), h('span.pm-count', String(n(aberta(doCat(c.id))) || '')),
            ib('mais', 'Opções da lista', (e) => { const r = e.currentTarget.getBoundingClientRect(); menuLista(c, r.left, r.bottom + 2); }, '.pjx-some')
          );
          it.addEventListener('contextmenu', (e) => { e.preventDefault(); menuLista(c, e.clientX, e.clientY); }); return it;
        }), sem || visao === 'l:' ? h(
          `div.pm-side-item.tdo-li${visao === 'l:' ? '.sel' : ''}`, { role: 'button', onclick: () => ir('l:') }, selo('#8e8e93', SIMBOLOS['📋']), h('span.tdo-corta', 'Sem lista'),
          h('span.pm-count', String(sem || ''))
        ) : null, h('button.pm-add', { onclick: novaLista }, '+ Adicionar Lista'));
      fichas.replaceChildren(
        ...[
          ...Object.entries(VISOES).map(([k, [l, , f]]) => [k, l, n(f)]), ...cats().map((c) => [`l:${c.id}`, c.name, n(aberta(doCat(c.id)))]), ...(sem ? [['l:', 'Sem lista', sem]] : [])
        ].map(([k, l, q]) => {
          const f = h(`button.pjx-ficha${visao === k ? '.on' : ''}`, { 'data-l': k, onclick: () => ir(k) }, l, h('b', String(q || ''))), c = k.startsWith('l:') && cat(k.slice(2));
          if (c) onContext(f, (e) => menuLista(c, e.clientX, e.clientY));
          return f;
        }),
        h('button.pjx-ficha', { onclick: novaLista }, '+ Lista')
      );
      fichas.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    }
    function render() {
      if (hist.novo()) { sel = null; texto = campoBusca.value = ''; saindo.clear(); dobradas.clear(); visao = null; if (!ts().length && !estreita(ctx)) setTimeout(foco, 60); }
      if (visao?.startsWith('l:') && visao !== 'l:' && !cat(visao.slice(2))) visao = 'todas';
      visao ??= ts().some(VISOES.hoje[2]) || !ts().length ? 'hoje' : 'todas';
      const y = corpo.scrollTop, gs = grupos(), [nome, cor] = info(), total = gs.reduce(
        (a, g) => a + g.ts.filter((t) => visao === 'feitas' || !t.completed).length, 0
      ), feitas = visao.startsWith('l:') ? ts().filter((t) => t.completed && info()[2](t)).length : 0, limpar = () => {
        const f = ts().filter((t) => t.completed && (visao === 'feitas' || info()[2](t)));
        ctx.estado.tasks = ts().filter((t) => !f.includes(t));
        deslizar(() => mudar());
        aviso(ctx.root, plural(f.length, 'tarefa concluída apagada', 'tarefas concluídas apagadas'), 'Desfazer', hist.desfazer);
      };
      corpo.replaceChildren(...[h('header.tdo-cab', { style: { '--c': texto ? 'var(--text)' : cor } }, h('h1', texto ? `Busca: “${texto}”` : nome), h('b', String(total))),
        !texto && (feitas || (visao === 'feitas' && total)) ? h(
          'div.tdo-feitas', visao === 'feitas' ? `${plural(total, 'concluída', 'concluídas')} · ` : `${plural(feitas, 'concluída', 'concluídas')} · `,
          visao === 'feitas' ? null : h('button', { onclick: () => { comFeitas = !comFeitas; deslizar(render); } }, comFeitas ? 'Ocultar' : 'Mostrar'), visao === 'feitas' ? null : ' · ',
          h('button', { onclick: limpar }, 'Limpar')
        ) : null,
        ...gs.map((g) => h(
          'section.tdo-grupo', g.l ? h('h2', { style: { '--c': g.k === 'atras' ? '#ff3b30' : g.c || 'var(--text)' } }, g.l) : null,
          h('div.tdo-lista', { 'data-tipo': g.tipo || '', 'data-k': g.k ?? '' }, ...g.ts.map(linha), g.nova && !texto ? nova(g) : null)
        )),
        total ? null : h(
          'div.pm-empty.tdo-vazio', { html: ico(texto ? '<circle cx="8.5" cy="8.5" r="5"/><path d="m12.5 12.5 4 4"/>' : IC.certo) },
          h(
            'b',
            texto ? 'Nada encontrado' : {
              hoje: ts().length ? 'Tudo em dia' : 'Sua lista começa aqui', proximas: 'Nada agendado', todas: 'Nenhuma tarefa aberta', feitas: 'Nenhuma tarefa concluída'
            }[visao] || 'Lista vazia'
          ),
          h(
            'span',
            texto ? 'Tente outra palavra.' : {
              hoje: ts().length ? 'Nenhuma tarefa para hoje.' : 'Escreva algo como “Pagar a luz dia 10/12 !alta” ou “Regar as plantas toda segunda”.',
              proximas: 'Tarefas com data futura aparecem aqui, dia a dia.', feitas: 'O que você concluir fica guardado aqui.'
            }[visao] || 'Escreva a primeira tarefa.'
          ),
          !texto && visao === 'todas' ? h('button.btn', { onclick: () => ir('hoje') }, 'Ir para Hoje') : null
        ),
      ].filter(Boolean));
      corpo.scrollTop = y; renderLado(); renderInspetor();
    }
    function resumo() {
      const dias = Array.from(
        { length: 7 }, (_, i) => somaDias(hojeISO(), i - 6)
      ), feitas = dias.map((d) => ts().filter((t) => t.completedAt && isoLocal(new Date(t.completedAt)) === d).length), max = Math.max(1, ...feitas), ab = ts().filter((t) => !t.completed);
      return [topoDetalhes('Resumo', () => detalhes(false)), group(
        'Concluídas nos últimos 7 dias',
        h(
          'div.tdo-graf',
          ...dias.map((d, i) => h(
            `div${i === 6 ? '.hoje' : ''}`, { title: `${dataBR(d)}: ${feitas[i]}` }, h('small', feitas[i] ? String(feitas[i]) : ''),
            h('i', { style: { height: `${(feitas[i] / max) * 64 + 3}px` } }), h('span', meioDia(d).toLocaleDateString('pt-BR', { weekday: 'narrow' }))
          ))
        )
      ),
        group(
          'Abertas',
          ...[
            ['Atrasadas', ab.filter(atrasada).length, '#ff3b30'], ['Para hoje', ab.filter((t) => t.dueDate === hojeISO()).length, '#007aff'],
            ['Com data futura', ab.filter(VISOES.proximas[2]).length, '#ff9500'], ['Sem data', ab.filter((t) => !t.dueDate).length, '#8e8e93']
          ].map(([l, n, c]) => h('div.tdo-res', h('i.pm-dot', { style: { '--c': c } }), l, h('b', String(n))))
        )];
    }
    function ficha(t) {
      const sub = t.cais?.sub || [], rep = t.cais?.repete || '', trocar = (k) => {
        painelParado = true;
        hist.registrar(k);
        const el = corpo.querySelector(`.tdo-item[data-id="${CSS.escape(t.id)}"]`);
        if (el) el.replaceWith(linha(t));
        painelParado = false;
      };
      return [topoDetalhes('Tarefa', () => detalhes(false)), areaAuto(
        t.text, (v) => { t.text = v; trocar(`texto:${t.id}`); }, { ph: 'Tarefa', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }
      ),
        group('Notas', areaAuto(t.notes || '', (v) => { t.notes = v || null; trocar(`notas:${t.id}`); }, { ph: 'Adicionar notas' })),
        group('Data', botaoData(t.dueDate || '', (v) => { t.dueDate = v || null; deslizar(() => mudar()); }, { ph: 'Sem data', feito: t.completed })),
        group(
          'Repetir',
          select(
            REPETIR.some(([v]) => v === rep) ? REPETIR : [...REPETIR, [rep, rotuloRep(rep)]], rep,
            (v) => { t.cais = { ...t.cais, repete: v || undefined }; if (v && !t.dueDate) t.dueDate = hojeISO(); deslizar(() => mudar()); }
          )
        ),
        group('Prioridade', segmentos(Object.entries(PRIO).map(([k, [l]]) => [k, l]), t.priority, (v) => { t.priority = v; mudar(); })),
        group('Lista', select([['', 'Sem lista'], ...cats().map((c) => [c.id, c.name])], cat(t.category) ? t.category : '', (v) => { t.category = v || null; deslizar(() => mudar()); })),
        group('Subtarefas', listaMarcavel(sub, (k) => { t.cais = { ...t.cais, sub }; trocar(k && `sub:${t.id}`); }, 'Nova subtarefa')),
        h(
          'div.tdo-fim',
          h('small', `Criada em ${new Date(t.createdAt).toLocaleDateString('pt-BR')}${t.completedAt ? `, concluída em ${new Date(t.completedAt).toLocaleDateString('pt-BR')}` : ''}`),
          h('button.btn.pjx-perigo', { onclick: () => apagar(t.id) }, 'Apagar tarefa')
        )];
    }
    function renderInspetor() {
      if (painelParado || !ctx.root.classList.contains('ins-on')) return;
      const t = sel && achar(sel), y = inspetor.dataset.de === (t ? sel : '') ? inspetor.scrollTop : 0;
      inspetor.replaceChildren(...(t ? ficha(t) : resumo())); inspetor.dataset.de = t ? sel : ''; inspetor.scrollTop = y;
    }

    // ---------------------------------------------------------------- mouse, toque e teclado
    corpo.addEventListener('click', (e) => {
      const i = e.target.closest('.tdo-item');
      if (i) return selecionar(i.dataset.id);
      if (!e.target.closest('button, input, label, header, h2') && !texto) { if (sel) selecionar(null); else corpo.querySelector('.tdo-nova input')?.focus(); }
    });
    corpo.addEventListener('contextmenu', (e) => { const i = e.target.closest('.tdo-item'); if (i) { e.preventDefault(); menuTarefa(i.dataset.id, e.clientX, e.clientY); } });
    arrastavel(corpo, { item: '.tdo-item', lista: '.tdo-lista', soAlca: true, empilhadas: true, reto: true, classe: 'pm-todo', aoSegurar: (el, x, y) => menuTarefa(el.dataset.id, x, y),
      aoSoltar({ el, lista: l, antes }) {
        const t = achar(el.dataset.id), ult = [...l.querySelectorAll(':scope > .tdo-item')].filter((x) => x !== el).pop(); ts().splice(ts().indexOf(t), 1);
        const p = antes ? ts().findIndex((x) => x.id === antes.dataset.id) : ult ? ts().findIndex((x) => x.id === ult.dataset.id) + 1 : -1; ts().splice(p < 0 ? ts().length : p, 0, t);
        if (l.dataset.tipo === 'lista') t.category = l.dataset.k || null; else if (l.dataset.tipo === 'dia') t.dueDate = l.dataset.k;
        mudar();
      } });
    const foco = () => { if (visao === 'feitas' || texto) ir('hoje'); if (!corpo.querySelector('.tdo-nova')) ir('hoje'); corpo.querySelector('.tdo-nova input')?.focus(); };
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      const v = { 1: 'hoje', 2: 'proximas', 3: 'todas', 4: 'feitas' }[e.key];
      if (v) ir(v); else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); foco(); } else if (e.key === '/') { e.preventDefault(); campoBusca.focus(); }
      else if (sel && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); apagar(sel); } else if (sel && e.key === ' ' && !e.target.closest('button')) {
        e.preventDefault();
        concluir(achar(sel));
      } else if (sel && e.key === 'Enter' && !e.target.closest('button')) {
        e.preventDefault();
        focarTexto(textoDe(sel));
      }
      else if (/^Arrow(Up|Down)$/.test(e.key)) {
        const ids = [...corpo.querySelectorAll('.tdo-item')].map((x) => x.dataset.id), n = ids[sel ? ids.indexOf(sel) + (e.key === 'ArrowUp' ? -1 : 1) : 0];
        if (n) { e.preventDefault(); selecionar(n); corpo.querySelector('.tdo-item.sel')?.scrollIntoView({ block: 'nearest' }); }
      }
    });
    const campoBusca = busca('Buscar', (v) => { texto = v; render(); }), btnDetalhes = bigBtn('format', 'Detalhes', () => detalhes());
    return {
      render, barra: [campoBusca, bigBtn('plus', 'Tarefa', foco), btnDetalhes],
      menus: () => ({
        Editar: menuEditar(hist),
        Tarefa: [
          { label: 'Nova tarefa', shortcut: 'N', action: foco }, { label: 'Nova lista', action: novaLista }, { sep: true },
          { label: 'Concluir ou reabrir', shortcut: 'Espaço', action: () => sel && concluir(achar(sel)) }, { label: 'Apagar', shortcut: '⌫', action: () => sel && apagar(sel) },
          { sep: true }, ...Object.entries(VISOES).map(([k, [label]], i) => ({ label, shortcut: String(i + 1), action: () => ir(k) })), { sep: true },
          { label: 'Mostrar/ocultar Detalhes', action: () => detalhes() }
        ]
      }),
      exportar: [{
        label: 'Lista em CSV (planilha)',
        action: () => baixarCSV(
          [
            ['Tarefa', 'Lista', 'Data', 'Repete', 'Prioridade', 'Situação', 'Notas', 'Subtarefas'],
            ...ts().map((t) => [
              t.text, cat(t.category)?.name || '', dataBR(t.dueDate), t.cais?.repete ? rotuloRep(t.cais.repete) : '', PRIO[t.priority][0],
              t.completed ? 'Concluída' : atrasada(t) ? 'Atrasada' : 'Aberta', t.notes || '', (t.cais?.sub || []).map((s) => `${s.feito ? '[x]' : '[ ]'} ${s.texto}`).join('\n')
            ])
          ],
          nomeDoc(ctx)
        )
      }],
      imprimir: () => `<style>@page{size:A4;margin:1.6cm}body{font:10.5pt -apple-system,Helvetica,Arial;color:#1d1d1f;margin:0}h1{font-size:20pt;margin:0}.s{color:#6e6e73;margin:2px 0 12px}h2{font-size:12.5pt;margin:16px 0 4px;color:var(--c)}.t{padding:5px 0;border-bottom:1px solid #e5e5ea;break-inside:avoid;display:flex;gap:8px}.t small{color:#6e6e73;display:block}.a{color:#d70015}.u{margin:2px 0 0 4px;color:#48484a;font-size:9.5pt}</style><h1>${escHTML(nomeDoc(ctx))}</h1><div class="s">${new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })} · ${plural(ts().filter((t) => !t.completed).length, 'tarefa aberta', 'tarefas abertas')}</div>${[...cats(), { id: '', name: 'Sem lista', color: '#6e6e73' }].map((c) => { const l = ts().filter((t) => !t.completed && doCat(c.id)(t)); return l.length ? `<h2 style="--c:${c.color}">${escHTML(c.name)}</h2>${l.map((t) => `<div class="t"><span>☐</span><div>${PRIO[t.priority][1] ? `<b class="a">${PRIO[t.priority][1]}</b> ` : ''}${escHTML(t.text)}${[t.dueDate && `<span class="${atrasada(t) ? 'a' : ''}">${dataBR(t.dueDate)}</span>`, t.cais?.repete && rotuloRep(t.cais.repete).toLowerCase(), t.notes && escHTML(t.notes)].filter(Boolean).length ? `<small>${[t.dueDate && `<span class="${atrasada(t) ? 'a' : ''}">${dataBR(t.dueDate)}</span>`, t.cais?.repete && rotuloRep(t.cais.repete).toLowerCase(), t.notes && escHTML(t.notes)].filter(Boolean).join(' · ')}</small>` : ''}${(t.cais?.sub || []).map((s) => `<div class="u">${s.feito ? '☑' : '☐'} ${escHTML(s.texto)}</div>`).join('')}</div></div>`).join('')}` : ''; }).join('')}`,
    };
  },
};
export default { ...def, launch: biblioteca(def, 'Minhas Tarefas') };

const ESTILO = `
.tdo-lado { width: 236px; padding: 12px 10px; } .tdo-blocos { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 6px; }
.tdo-bloco { border: 0; border-radius: 11px; background: var(--pm-card); color: var(--text); display: grid; grid-template-columns: 1fr auto; gap: 5px 0; padding: 9px 10px 8px; text-align: left; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .05); } .tdo-bloco b { font-size: 20px; line-height: 26px; font-variant-numeric: tabular-nums; } .tdo-bloco > span:last-child { grid-column: 1 / -1; font-size: 12.5px; font-weight: 600; color: var(--text-2); }
.tdo-bloco.on { background: var(--c); color: #fff; } .tdo-bloco.on > span:last-child { color: #fff; } .tdo-bloco.on .tdo-ic { background: #fff; color: var(--c); }
.tdo-ic { width: 26px; height: 26px; border-radius: 50%; background: var(--c); color: #fff; display: grid; place-items: center; flex: none; } .tdo-ic svg { width: 16px !important; height: 16px !important; color: inherit !important; }
.tdo-li { padding: 4px 4px 4px 8px; } .tdo-li .tdo-ic { width: 22px; height: 22px; } .tdo-li .tdo-ic svg { width: 14px !important; height: 14px !important; } .tdo-li { position: relative; padding-right: 10px; } .tdo-li .pm-ib { width: 22px; height: 20px; } .tdo-li .pm-ib svg { color: var(--text-2); } @media (pointer: fine) { .tdo-li .pm-ib { position: absolute; right: 5px; top: 5px; } .tdo-li:hover:has(.pm-ib) .pm-count, .tdo-li.rhover:has(.pm-ib) .pm-count { opacity: 0; } } .tdo-corta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tdo-fichas { display: none; gap: 6px; padding: 7px 10px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--separator); flex: none; } .tdo-fichas::-webkit-scrollbar { display: none; }
.tdo-corpo { padding: 16px 26px 60px; position: relative; } .tdo-cab { display: flex; justify-content: space-between; align-items: baseline; color: var(--c); } #os[data-theme="dark"] .tdo-cab { color: color-mix(in srgb, var(--c) 82%, #fff); } .tdo-cab h1 { margin: 0; font-size: 30px; letter-spacing: -.02em; } .tdo-cab b { font-size: 28px; font-weight: 400; font-variant-numeric: tabular-nums; }
.tdo-feitas { color: var(--text-2); padding: 4px 0 6px; border-bottom: 1px solid var(--separator); } .tdo-feitas button { border: 0; background: none; color: var(--accent); padding: 0; } .tdo-grupo { margin-top: 6px; } .tdo-grupo h2 { font-size: 15px; margin: 14px 0 2px; color: var(--c); } .tdo-grupo h2::first-letter { text-transform: uppercase; }
.tdo-lista { position: relative; } .tdo-item { border-bottom: 1px solid var(--separator); background: var(--win-bg); } .tdo-item.sel { background: rgba(var(--accent-rgb), .09); border-radius: 8px; border-color: transparent; } .tdo-linha { display: flex; align-items: flex-start; gap: 9px; padding: 8px 6px 8px 0; } .tdo-linha > .pjx-marca { margin-top: 1px; } .tdo-linha .pm-ib { height: 20px; }
.tdo-alca { width: 12px; height: 20px; margin: 0 -7px 0 0; color: var(--text-3); opacity: 0; flex: none; display: grid; place-items: center; } .tdo-alca svg { width: 14px; height: 14px; } .tdo-linha:hover .tdo-alca, .tdo-linha.rhover .tdo-alca { opacity: 1; } @media (pointer: coarse) { .tdo-alca { opacity: .7; width: 18px; margin-right: -4px; } .pm-todo .tdo-nova { padding-left: 23px; } }
.tdo-meio { flex: 1; min-width: 0; } .tdo-topo { display: flex; gap: 5px; } .tdo-txt { flex: 1; min-width: 0; } .tdo-p { line-height: 20px; font-weight: 800; } .tdo-nota { font-size: 12px; color: var(--text-2); white-space: pre-line; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.tdo-meta { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 12px; color: var(--text-2); margin-top: 1px; } .tdo-meta span { display: inline-flex; align-items: center; gap: 4px; } .tdo-meta svg { width: 12px; height: 12px; } .tdo-meta .atrasado { color: #ff3b30; font-weight: 600; } .tdo-meta .hoje { color: color-mix(in srgb, #007aff 85%, var(--pjx-tinta)); } .tdo-cat .pm-dot { width: 7px; height: 7px; }
.tdo-item.feita .tdo-txt, .tdo-sub.feita .pjx-txt { color: var(--text-2); text-decoration: line-through; text-decoration-color: var(--text-3); } .tdo-subs { padding: 0 6px 6px 33px; } .tdo-sub { display: flex; align-items: flex-start; gap: 8px; padding: 3px 0; font-size: 12.5px; } .tdo-sub .pjx-marca { width: 15px; height: 15px; margin-top: 2px; } .tdo-sub .pjx-txt { flex: 1; min-width: 0; }
.tdo-nova { display: flex; align-items: center; gap: 9px; padding: 9px 6px 9px 14px; } .tdo-nova .pjx-marca { opacity: .6; box-shadow: none; border: 1.5px dashed var(--text-3); } .tdo-nova input { flex: 1; min-width: 0; border: 0; outline: none; background: none; font: 13px/20px var(--font); color: var(--text); padding: 0; } .tdo-dica { display: flex; gap: 5px; } .tdo-dica .pm-chip { height: 20px; }
.tdo-vazio { padding: 60px 20px; pointer-events: none; } .tdo-vazio .btn { pointer-events: auto; margin-top: 6px; } .tdo-res { display: flex; align-items: center; gap: 8px; font-size: 12.5px; } .tdo-res b { margin-left: auto; } .tdo-fim { padding-top: 12px; display: grid; gap: 8px; color: var(--text-2); } .tdo-fim .btn { height: 26px; }
.tdo-graf { display: flex; gap: 8px; align-items: flex-end; height: 104px; } .tdo-graf div { flex: 1; display: grid; justify-items: center; gap: 4px; font-size: 11px; color: var(--text-2); text-transform: uppercase; } .tdo-graf i { width: 100%; max-width: 20px; border-radius: 5px; background: rgba(var(--accent-rgb), .35); } .tdo-graf .hoje i { background: var(--accent); } .tdo-graf .hoje span { color: var(--accent); font-weight: 700; } .tdo-graf small { font-size: 10.5px; }
.tdo-editar { width: 216px; display: grid; gap: 10px; } .tdo-editar .pjx-cores { max-width: none; } .tdo-icones { display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; } .tdo-icones button { aspect-ratio: 1; border: 0; border-radius: 50%; background: var(--field-bg); color: var(--text); padding: 0; display: grid; place-items: center; } .tdo-icones svg { width: 15px; height: 15px; } .tdo-icones .on { background: var(--c); color: #fff; }
.pm-todo .pjx-seg button { padding: 0 2px; font-size: 11.5px; }
@container pjx (max-width: 760px) { .tdo-lado { display: none; } .tdo-fichas { display: flex; } .tdo-corpo { padding: 12px 14px 60px; } .tdo-dica { max-width: 40%; overflow: hidden; } .tdo-i { opacity: .6; } }
`;
