import { h } from '../../util.js';
import { vfs } from '../../vfs.js';
import { appData } from '../../store.js';
import { launch } from '../../core.js';
import { showMenu, closeMenu } from '../../system.js';
import { estilo, bigBtn, menuEm, novoId, hojeISO, dataBR } from './kit.js';
import { group, escHTML, ico, pedirNome } from '../escritorio/comum.js';
import {
  IC, aoColarLinhas, areaAuto, arrastavel, avatar, aviso, baixarCSV, barras, botaoData, busca, campoPessoa, dataOk, diasAte, escolherData, estiloComum, estreita, focarTexto, historico, ib, interpretar,
  listaMarcavel, marca, menuEditar, nomeDoc, plural, popover, posicaoSolta, rotuloData, segmentos, semAcento, somaDias, teclas, textoEditavel, tomPrazo, topoDetalhes, transicao,
} from './kanban.js';

const SIT = { fazer: ['A fazer', '#8e8e93'], andamento: ['Em andamento', '#007aff'], bloqueada: ['Bloqueada', '#ff9500'], feita: ['Concluída', '#34c759'] };
const PRIO = { alta: ['Alta', '#ff3b30', 3], media: ['Média', 'var(--text-2)', 2], baixa: ['Baixa', '#8e8e93', 1] };
const AGRUPAR = { situacao: 'Situação', responsavel: 'Responsável', prioridade: 'Prioridade', prazo: 'Prazo', nada: 'Sem grupos' };
const ORDENAR = { manual: 'Manual', prazo: 'Prazo', prioridade: 'Prioridade', responsavel: 'Responsável', situacao: 'Situação', nome: 'Nome' };
const sit = (t) => (t.completed ? 'feita' : ['andamento', 'bloqueada'].includes(t.cais?.situacao) ? t.cais.situacao : 'fazer');
const tarefa = (text = '', x = {}) => ({ id: novoId('task'), text, responsible: '', dueDate: null, priority: 'media', completed: false, subtasks: [], ...x });
const planas = (l) => l.flatMap((t) => [t, ...planas(t.subtasks)]);
const daqui = (n) => somaDias(hojeISO(), n);
/** Muda a situação; concluir também conclui as subtarefas. */
function situar(t, s) {
  t.completed = s === 'feita';
  t.cais = { ...t.cais, situacao: s === 'andamento' || s === 'bloqueada' ? s : undefined, concluidaEm: t.completed ? hojeISO() : undefined };
  if (t.completed) t.subtasks.forEach((x) => x.completed || situar(x, s));
}
const MODELOS = {
  projeto: () => [
    tarefa(
      'Escrever o termo de abertura',
      {
        responsible: 'Ana Souza', dueDate: daqui(1), priority: 'alta', cais: { situacao: 'andamento' },
        subtasks: [tarefa('Objetivo e escopo', { completed: true }), tarefa('Orçamento'), tarefa('Assinaturas')]
      }
    ),
    tarefa(
      'Levantar requisitos com as áreas', { responsible: 'Bruno Lima', dueDate: daqui(4), cais: { situacao: 'andamento' } }
    ), tarefa('Revisar riscos do cronograma', { priority: 'alta', dueDate: daqui(2) }),
    tarefa(
      'Aprovar o plano de comunicação', { responsible: 'Carla Dias', cais: { situacao: 'bloqueada' } }
    ), tarefa('Definir a equipe do projeto', { responsible: 'Ana Souza', completed: true }),
  ],
  evento: () => [
    tarefa(
      'Reservar o auditório', { priority: 'alta', dueDate: daqui(3), subtasks: [tarefa('Som e projetor'), tarefa('Acessibilidade')] }
    ), tarefa('Enviar os convites', { dueDate: daqui(7) }),
    tarefa(
      'Fechar a programação', { dueDate: daqui(10), subtasks: [tarefa('Confirmar palestrantes'), tarefa('Tempo de cada fala')] }
    ), tarefa('Preparar a lista de presença', { priority: 'baixa', dueDate: daqui(14) }), tarefa('Publicar as fotos e o resumo', { priority: 'baixa', dueDate: daqui(22) }),
  ],
};
const mini = (l) => `<div class="tar-mini">${l.slice(0, 5).map((t) => `<div><i style="--c:${SIT[sit(t)][1]}"${t.completed ? ' class="f"' : ''}></i><span>${escHTML(t.text)}</span></div>${t.subtasks.slice(0, 2).map((s) => `<div class="s"><i style="--c:${SIT[sit(s)][1]}"${s.completed ? ' class="f"' : ''}></i><span>${escHTML(s.text)}</span></div>`).join('')}`).join('') || '<div><i style="--c:#8e8e93"></i><span class="v"></span></div>'.repeat(5)}</div>`;

export default {
  id: 'tarefas', nome: 'Tarefas', ext: 'tasks', nomeDoc: 'Lista de Tarefas', largura: 1120, altura: 720,
  vazio: () => [],
  ler(texto) {
    const raw = JSON.parse(texto), lista = Array.isArray(raw) ? raw : raw?.tasks;
    if (!Array.isArray(lista)) throw new Error('não é uma lista de tarefas');
    const ler = ({ aiPredictedPriority, ...t }) => ({
      ...t, id: String(t.id || novoId('task')), text: String(t.text ?? t.title ?? ''), responsible: String(t.responsible ?? ''), dueDate: dataOk(t.dueDate) || null,
      priority: PRIO[t.priority] ? t.priority : 'media', completed: !!t.completed, subtasks: (Array.isArray(t.subtasks) ? t.subtasks : []).filter((s) => s && typeof s === 'object').map(ler),
    });
    return lista.filter((t) => t && typeof t === 'object').map(ler);
  },
  gravar(e) {
    const gravar = ({ cais, ...t }) => {
      const util = Object.entries(cais || {}).filter(([, v]) => v != null && v !== '');
      return { ...t, text: t.text.trim(), subtasks: t.subtasks.filter(tem).map(gravar), ...(util.length ? { cais: Object.fromEntries(util) } : {}) };
    };
    const tem = (t) => t.text.trim() || t.subtasks.some(tem);
    return e.filter(tem).map(gravar);
  },
  modelos: [
    { nome: 'Em branco', preview: mini([]), estado: () => [] }, { nome: 'Projeto', desc: 'Da abertura à entrega', preview: mini(MODELOS.projeto()), estado: MODELOS.projeto },
    { nome: 'Evento', desc: 'Antes, durante e depois', preview: mini(MODELOS.evento()), estado: MODELOS.evento }
  ],

  montar(ctx) {
    estiloComum(ctx.root); estilo('tarefas', ESTILO);
    const pref = { modo: 'lista', agrupar: 'situacao', ordenar: 'manual', ...appData.get('tarefas', {}) };
    const guardarPref = (p) => { Object.assign(pref, p); appData.set('tarefas', pref); deslizar(render); };
    let sel = null, visao = 'todas', texto = '', painelParado = false;
    const fechados = new Set(), dobradas = new Set();
    const lado = h('nav.pm-side.tar-lado'), fichas = h('div.tar-fichas'), topo = h('div'), lista = h('div.tar-corpo'), inspetor = h('aside.of-inspector');
    const conteudo = h('div.pm-content.flat.tar-conteudo', topo, lista);
    ctx.root.append(fichas, h('div.pm-main', lado, conteudo, inspetor));
    ctx.root.classList.toggle('ins-on', ctx.root.clientWidth > 1000);
    const hist = historico(ctx, () => deslizar(render));

    const todas = () => planas(ctx.estado);
    const local = (id, l = ctx.estado, pai = null) => {
      for (let i = 0; i < l.length; i++) { if (l[i].id === id) return { t: l[i], l, i, pai }; const r = local(id, l[i].subtasks, l[i]); if (r) return r; } return null;
    };
    const nomes = () => [...new Set(todas().map((t) => t.responsible.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const VISOES = [
      [
        'Situação',
        [
          ['todas', 'Todas', 'var(--accent)', () => true],
          ...Object.entries(SIT).map(([k, [l, c]]) => [k, { fazer: 'A fazer', andamento: 'Em andamento', bloqueada: 'Bloqueadas', feita: 'Concluídas' }[k] || l, c, (t) => sit(t) === k])
        ]
      ],
      ['Atenção', [[
        'atrasadas', 'Atrasadas', '#ff3b30', (t) => tomPrazo(t.dueDate, t.completed) === 'atrasado'
      ], ['hoje', 'Para hoje', '#ff9500', (t) => !t.completed && t.dueDate === hojeISO()],
        [
          'semana', 'Próximos 7 dias', '#5856d6', (t) => !t.completed && t.dueDate && diasAte(t.dueDate) >= 0 && diasAte(t.dueDate) <= 7
        ], ['alta', 'Prioridade alta', '#ff2d55', (t) => !t.completed && t.priority === 'alta'], ['livres', 'Sem responsável', '#8e8e93', (t) => !t.completed && !t.responsible.trim()]]],
    ];
    const visaoDe = (k) => (k.startsWith('p:') ? [k, k.slice(2), '', (t) => t.responsible.trim() === k.slice(2)] : VISOES.flatMap(([, l]) => l).find((v) => v[0] === k));
    const casa = (t) => {
      const q = semAcento(texto.trim());
      return (visaoDe(visao)[3](t) || t.id === sel) && (!q || semAcento(`${t.text} ${t.responsible} ${t.cais?.notas || ''}`).includes(q));
    };
    const visivel = (t) => casa(t) || t.subtasks.some(visivel);
    const mudar = (chave) => { hist.registrar(chave); render(); };
    const deslizar = (fn) => transicao(lista, '.tar-item', fn);

    // ---------------------------------------------------------------- ações
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDetalhes.classList.toggle('on', on); renderInspetor(); }
    function selecionar(id) { if (sel === id) return; sel = id; lista.querySelectorAll('.tar-item').forEach((e) => e.classList.toggle('sel', e.dataset.id === id)); renderInspetor(); }
    /** Campos que uma tarefa nova herda do grupo ou da visão em que foi criada. */
    const doGrupo = (chave, valor) => ({
      situacao: valor === 'andamento' || valor === 'bloqueada' ? { cais: { situacao: valor } } : {}, responsavel: { responsible: valor || '' }, prioridade: { priority: valor }
    }[chave] || {});
    const daVisao = () => (visao.startsWith('p:') ? { responsible: visao.slice(2) } : {
      hoje: { dueDate: hojeISO() }, semana: { dueDate: daqui(7) }, alta: { priority: 'alta' }, andamento: { cais: { situacao: 'andamento' } }, bloqueada: { cais: { situacao: 'bloqueada' } }
    }[visao] || {});
    function criar(frase, extra = {}) {
      const r = interpretar(frase, '@!'); if (!r.texto) return null;
      const pessoa = r.pessoa && (nomes().find((n) => semAcento(n) === semAcento(r.pessoa) || semAcento(n).split(' ')[0] === semAcento(r.pessoa)) || r.pessoa);
      const t = tarefa(
        r.texto,
        {
          ...daVisao(), ...extra, ...(r.data ? { dueDate: r.data } : {}), ...(pessoa ? { responsible: pessoa } : {}),
          ...(r.prioridade ? { priority: r.prioridade === 'urgente' ? 'alta' : r.prioridade } : {})
        }
      );
      texto = campoBusca.value = ''; ctx.estado.push(t); deslizar(() => mudar()); return t;
    }
    function depoisDe(id) {
      const o = local(id), { responsible, priority, dueDate } = o.t, novo = tarefa(
        '', o.pai ? { responsible, priority, dueDate } : { ...daVisao(), ...doGrupo(pref.agrupar, { situacao: sit(o.t), responsavel: responsible, prioridade: priority }[pref.agrupar]) }
      );
      texto = campoBusca.value = ''; o.l.splice(o.i + 1, 0, novo); sel = novo.id; mudar(); focarTexto(textoDe(novo.id));
    }
    function subtarefa(id) {
      const { t } = local(id), { responsible, priority, dueDate } = t, novo = tarefa('', { responsible, priority, dueDate });
      t.subtasks.push(novo); dobradas.delete(id); sel = novo.id; mudar(); focarTexto(textoDe(novo.id));
    }
    function apagar(id, quieto) {
      const o = local(id); if (!o) return;
      const ids = [...lista.querySelectorAll('.tar-item')].map((e) => e.dataset.id), viz = ids[ids.indexOf(id) - 1];
      o.l.splice(o.i, 1); sel = viz || null; deslizar(() => mudar());
      if (quieto) { if (viz) focarTexto(textoDe(viz)); } else { if (estreita(ctx)) detalhes(false); aviso(ctx.root, `“${o.t.text || 'Tarefa'}” apagada`, 'Desfazer', hist.desfazer); }
    }
    /** Tarefa vizinha na tela, no mesmo nível: com grupos ou filtro, pode não ser a vizinha do arquivo. */
    const vizinha = (id, n) => { const e = lista.querySelector(`.tar-item[data-id="${CSS.escape(id)}"]`), v = n < 0 ? e?.previousElementSibling : e?.nextElementSibling; return v ? local(v.dataset.id) : null; };
    function passo(id, n) {
      const o = local(id), v = vizinha(id, n); if (!v) return;
      o.l.splice(o.i, 1); v.l.splice(v.l.indexOf(v.t) + (n > 0 ? 1 : 0), 0, o.t); deslizar(() => mudar());
    }
    function recuar(id, dentro) {
      const o = local(id); if (!o) return;
      if (dentro) { const ant = vizinha(id, -1)?.t; if (!ant) return; o.l.splice(o.i, 1); ant.subtasks.push(o.t); dobradas.delete(ant.id); }
      else { if (!o.pai) return; const p = local(o.pai.id); o.l.splice(o.i, 1); p.l.splice(p.i + 1, 0, o.t); }
      mudar(); focarTexto(textoDe(id));
    }
    const marcarFeita = (t) => { situar(t, t.completed ? 'fazer' : 'feita'); if (sel !== t.id) sel = null; deslizar(() => mudar()); };
    const menuSit = (t) => Object.entries(SIT).map(([k, [label]]) => ({ label, checked: sit(t) === k, action: () => { situar(t, k); deslizar(() => mudar()); } }));
    const menuPrio = (t) => Object.entries(PRIO).map(([k, [label]]) => ({ label, checked: t.priority === k, action: () => { t.priority = k; deslizar(() => mudar()); } }));
    function abrirPessoa(t, ancora) {
      let nome = t.responsible;
      const campo = campoPessoa(nome, nomes(), (v, motivo) => { nome = v; if (motivo === 'escolheu') closeMenu(); });
      popover(ancora, h('div.tar-pessoa', campo), () => { t.responsible = nome.trim(); deslizar(() => mudar()); });
      campo.querySelector('input').focus();
    }
    const abrirData = (t, ancora) => escolherData(ancora, t.dueDate, (v) => { t.dueDate = v || null; deslizar(() => mudar()); });
    function menuTarefa(id, x, y) {
      const { t, pai } = local(id), manual = pref.ordenar === 'manual'; selecionar(id);
      showMenu([
        { label: 'Abrir detalhes', action: () => detalhes(true) }, { label: 'Nova subtarefa', action: () => subtarefa(id) }, { sep: true },
        { label: 'Situação', submenu: menuSit(t) }, { label: 'Prioridade', submenu: menuPrio(t) },
        {
          label: 'Prazo',
          submenu: [
            ['Hoje', 0], ['Amanhã', 1], ['Em uma semana', 7], ['Sem prazo', null]
          ].map(([label, n]) => ({ label, action: () => { t.dueDate = n == null ? null : daqui(n); deslizar(() => mudar()); } }))
        },
        { sep: true },
        { label: 'Mover para cima', shortcut: '⌥↑', disabled: !manual || !vizinha(id, -1), action: () => passo(id, -1) },
        { label: 'Mover para baixo', shortcut: '⌥↓', disabled: !manual || !vizinha(id, 1), action: () => passo(id, 1) },
        { label: 'Tornar subtarefa da anterior', shortcut: '⇥', disabled: !vizinha(id, -1), action: () => recuar(id, true) },
        { label: 'Tirar de dentro da tarefa', shortcut: '⇧⇥', disabled: !pai, action: () => recuar(id, false) },
        { sep: true }, { label: 'Apagar', action: () => apagar(id) },
      ], x, y);
    }
    async function virarKanban() {
      const pr = { alta: 'high', media: 'medium', baixa: 'low' }, cor = { fazer: '#8e8e93', andamento: '#007aff', bloqueada: '#ff9500', feita: '#34c759' };
      const nomeCol = { fazer: 'A Fazer', andamento: 'Em Andamento', bloqueada: 'Bloqueado', feita: 'Concluído' };
      const cards = (k) => ctx.estado.filter((t) => t.text.trim() && sit(t) === k).map((t) => ({
        id: novoId('card'), title: t.text, description: t.cais?.notas || '', priority: pr[t.priority], dueDate: t.dueDate || '', assignee: t.responsible, tags: [],
        ...(t.subtasks.length ? { cais: { checklist: planas(t.subtasks).map((s) => ({ texto: s.text, feito: s.completed })) } } : {})
      }));
      const p = await pedirNome(nomeDoc(ctx), 'kanban', { win: ctx.win });
      if (!p) return;
      await vfs.writeFile(
        p,
        new Blob(
          [JSON.stringify({ tags: [], columns: Object.keys(SIT).map((k) => ({ id: novoId('col'), title: nomeCol[k], color: cor[k], cards: cards(k) })) }, null, 2)],
          { type: 'application/json' }
        )
      );
      launch('kanban', { path: p });
    }

    // ---------------------------------------------------------------- desenho
    const textoDe = (id) => lista.querySelector(`.tar-item[data-id="${CSS.escape(id)}"] > .tar-linha .tar-txt`);
    const campoTexto = (t) => textoEditavel(t.text, {
      ph: 'Descreva a tarefa', classe: '.tar-txt', aoFocar: () => selecionar(t.id), aoEnter: (c) => (t.text.trim() ? depoisDe(t.id) : c.blur()), aoVazio: () => t.subtasks.length || t.cais?.notas || apagar(t.id, true),
      aoMudar(v) { t.text = v; hist.registrar(`texto:${t.id}`); const ti = sel === t.id && inspetor.querySelector('.pjx-titulo'); if (ti) ti.value = v; renderLado(); },
      // Criada e deixada em branco some; se tinha conteúdo, o texto volta.
      aoSair(antes) {
        const o = !t.text.trim() && local(t.id); if (!o) return;
        if (antes.trim() && (t.subtasks.length || t.cais?.notas)) t.text = antes; else { o.l.splice(o.i, 1); if (sel === t.id) sel = null; }
        mudar(`texto:${t.id}`);
      },
      aoColar(ls) {
        const o = local(t.id), novas = ls.slice(t.text.trim() ? 0 : 1).map((x) => tarefa(x, { responsible: t.responsible, priority: t.priority }));
        if (!t.text.trim()) t.text = ls[0];
        o.l.splice(o.i + 1, 0, ...novas);
        mudar();
        focarTexto(textoDe((novas.pop() || t).id));
      },
      vizinho(n) { const ids = [...lista.querySelectorAll('.tar-item')].map((x) => x.dataset.id); return textoDe(ids[ids.indexOf(t.id) + n] || ''); },
      tecla(e) {
        if (e.key === 'Tab') { e.preventDefault(); recuar(t.id, !e.shiftKey); return true; }
        if (!e.altKey || !/^Arrow(Up|Down)$/.test(e.key) || pref.ordenar !== 'manual') return false;
        e.preventDefault(); passo(t.id, e.key === 'ArrowUp' ? -1 : 1); focarTexto(textoDe(t.id));
        return true;
      },
    });
    function linha(t, nivel, pai) {
      const s = sit(t), [rotulo, cor, n] = PRIO[t.priority], tom = tomPrazo(t.dueDate, t.completed), subs = planas(t.subtasks), ok = subs.filter((x) => x.completed).length, tabela = pref.modo === 'tabela';
      const igual = (campo) => !tabela && pai && (pai[campo] || '') === (t[campo] || ''); // na lista, a subtarefa só mostra o que difere da tarefa
      const b = (cls, titulo, fn, ...kids) => h(`button.tar-cel.${cls}`, { title: titulo, 'aria-label': titulo, onclick: (e) => { selecionar(t.id); fn(e.currentTarget); } }, ...kids);
      const vis = t.subtasks.filter(visivel), dobrada = dobradas.has(t.id);
      const cel = {
        situacao: tabela || (/andamento|bloqueada/.test(s) && (pref.agrupar !== 'situacao' || pai)) ? b(
          'sit', 'Situação', (a) => menuEm(a, menuSit(t)), h('span.pm-chip', { style: { '--c': SIT[s][1] } }, SIT[s][0])
        ) : null,
        prioridade: tabela || (t.priority !== 'media' && !igual('priority')) ? b(
          'prio', `Prioridade ${rotulo.toLowerCase()}`, (a) => menuEm(a, menuPrio(t)), barras(n, cor), tabela ? h('span', rotulo) : null
        ) : null,
        responsavel: b(
          `resp${t.responsible.trim() && !igual('responsible') ? '' : '.vazio'}`, t.responsible || 'Escolher responsável', (a) => abrirPessoa(t, a), avatar(t.responsible),
          tabela ? h('span', t.responsible || '—') : null
        ),
        prazo: b(
          `prazo.${tom || 'normal'}${t.dueDate && !igual('dueDate') ? '' : '.vazio'}`, t.dueDate ? `Prazo: ${dataBR(t.dueDate)}` : 'Escolher prazo', (a) => abrirData(t, a),
          h('i', { html: ico(tom === 'atrasado' ? IC.alerta : IC.calendario) }), t.dueDate ? h('span', rotuloData(t.dueDate, !tabela)) : tabela ? h('span', '—') : null
        ),
        subs: subs.length ? h(
          'span.tar-cel.nsub', { title: `${ok} de ${plural(subs.length, 'subtarefa', 'subtarefas')}` },
          tabela ? h('span.pm-progress', h('i', { style: { width: `${(ok / subs.length) * 100}%`, '--c': ok === subs.length ? '#34c759' : 'var(--accent)' } })) : null, `${ok}/${subs.length}`
        ) : tabela ? h('span.tar-cel.nsub') : null,
      };
      const ordem = tabela ? ['situacao', 'prioridade', 'responsavel', 'prazo', 'subs'] : ['subs', 'situacao', 'prioridade', 'prazo', 'responsavel'];
      return h(`div.tar-item${nivel ? '.sub' : '.raiz'}${sel === t.id ? '.sel' : ''}${t.completed ? '.feita' : ''}${casa(t) ? '' : '.contexto'}`, { 'data-id': t.id },
        h('div.tar-linha', { style: { '--n': nivel } },
          pref.ordenar === 'manual' ? h('span.tar-alca', { 'data-alca': nivel ? '.sub' : '.raiz', title: 'Arrastar', html: ico(IC.alca) }) : h('span.tar-alca.fixa'),
          t.subtasks.length ? ib(
            dobrada ? 'dir' : 'baixo', dobrada ? 'Mostrar subtarefas' : 'Ocultar subtarefas', () => { dobrada ? dobradas.delete(t.id) : dobradas.add(t.id); render(); }, '.tar-dobra'
          ) : h('span.tar-dobra'),
          marca(t.completed, () => marcarFeita(t), s === 'fazer' ? null : SIT[s][1]), campoTexto(t), h('span.tar-meta', ...ordem.map((k) => cel[k])), ib(
            'mais', 'Opções', (e) => { const r = e.currentTarget.getBoundingClientRect(); menuTarefa(t.id, r.left, r.bottom + 4); }, '.pjx-some.tar-mais'
          )),
        vis.length && !dobrada ? h('div.tar-subs', { 'data-pai': t.id }, ...vis.map((x) => linha(x, nivel + 1, t))) : null);
    }
    function grupos() {
      const raiz = ctx.estado.filter(visivel), por = pref.agrupar, val = {
        prazo: (t) => t.dueDate || '9', prioridade: (t) => -PRIO[t.priority][2], responsavel: (t) => semAcento(t.responsible) || '~', situacao: (t) => Object.keys(SIT).indexOf(sit(t)),
        nome: (t) => semAcento(t.text)
      }[pref.ordenar];
      if (val) raiz.sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0));
      const dia = (t) => {
        if (t.completed) return 'feita';
        if (!t.dueDate) return 'sem';
        const n = diasAte(t.dueDate);
        return n < 0 ? 'atras' : n === 0 ? 'hoje' : n <= 7 ? 'semana' : 'depois';
      };
      const def = {
        situacao: [Object.entries(SIT).map(([k, [l, c]]) => [k, l, c]), sit], prioridade: [
          Object.entries(PRIO).map(([k, [l, c]]) => [k, `Prioridade ${l.toLowerCase()}`, c]), (t) => t.priority
        ],
        responsavel: [[...nomes().map((n) => [n, n, null]), ['', 'Sem responsável', null]], (t) => t.responsible.trim()],
        prazo: [
          [
            ['atras', 'Atrasadas', '#ff3b30'], ['hoje', 'Hoje', '#ff9500'], ['semana', 'Próximos 7 dias', '#5856d6'], ['depois', 'Mais adiante', '#007aff'], ['sem', 'Sem prazo', '#8e8e93'],
            ['feita', 'Concluídas', '#34c759']
          ],
          dia
        ],
      }[por];
      return def ? def[0].map(([k, l, c]) => ({ k, l, c, ts: raiz.filter((t) => def[1](t) === k) })).filter((g) => g.ts.length) : [{ k: '*', l: '', ts: raiz }];
    }
    function renderLado() {
      const t = todas().filter((x) => x.text.trim()), conta = (f) => t.filter(f).length, ir = (k) => () => { visao = k; sel = null; deslizar(render); };
      const item = (k, l, n, ic) => h(`div.pm-side-item${visao === k ? '.sel' : ''}`, { role: 'button', onclick: ir(k) }, ic, h('span.tar-corta', l), h('span.pm-count', String(n || '')));
      lado.replaceChildren(...VISOES.flatMap(([tit, l]) => [h('div.pm-side-head', tit), ...l.map(([k, n, c, f]) => item(k, n, conta(f), h('i.pm-dot', { style: { '--c': c } })))]),
        ...(nomes().length ? [
          h('div.pm-side-head', 'Responsáveis'), ...nomes().map((n) => item(`p:${n}`, n, t.filter((x) => x.responsible.trim() === n && !x.completed).length, avatar(n)))
        ] : []));
      fichas.replaceChildren(...[
        ...VISOES.flatMap(([, l]) => l).map(([k, n, , f]) => [k, n, conta(f)]), ...nomes().map((n) => [`p:${n}`, n, t.filter((x) => x.responsible.trim() === n && !x.completed).length])
      ].filter(([k, , n]) => n || k === visao || k === 'todas').map(([k, l, n]) => h(`button.pjx-ficha${visao === k ? '.on' : ''}`, { onclick: ir(k) }, l, h('b', String(n)))));
      const vis = t.filter(visaoDe(visao)[3]), ok = vis.filter((x) => x.completed).length, pct = vis.length ? Math.round((ok / vis.length) * 100) : 0;
      topo.replaceChildren(h(
        'div.pm-head.tar-head',
        h(
          'div', h('h1', visaoDe(visao)[1]),
          h('div.pm-sub', vis.length ? `${plural(vis.length, 'tarefa', 'tarefas')}${ok && visao !== 'feita' ? `, ${plural(ok, 'concluída', 'concluídas')}` : ''}` : 'Nenhuma tarefa')
        ),
        visao === 'todas' && vis.length ? h('div.tar-pct', h('div.pm-progress', h('i', { style: { width: `${pct}%`, '--c': '#34c759' } })), h('b', `${pct}%`)) : null
      ));
    }
    function nova() {
      const dica = h('div.tar-dica'), i = h('input.tar-nova', { placeholder: 'Nova tarefa. Ex.: Enviar relatório sexta @Ana !alta', 'aria-label': 'Nova tarefa' });
      i.addEventListener(
        'input',
        () => {
          const r = interpretar(i.value, '@!');
          dica.replaceChildren(...[r.data && rotuloData(r.data, true), r.pessoa && `@${r.pessoa}`, r.prioridade && `Prioridade ${r.prioridade}`].filter(Boolean).map((x) => h('span.pm-chip', x)));
        }
      );
      i.addEventListener(
        'keydown',
        (e) => {
          const primeira = lista.querySelector('.tar-item');
          if (e.key === 'Enter' && i.value.trim()) { e.preventDefault(); criar(i.value); lista.querySelector('.tar-nova').focus(); }
          else if (e.key === 'ArrowDown' && primeira) { e.preventDefault(); focarTexto(textoDe(primeira.dataset.id)); }
          else if (e.key === 'Escape') { i.value = ''; i.blur(); }
        }
      );
      aoColarLinhas(i, (ls) => { ls.forEach((x) => criar(x)); lista.querySelector('.tar-nova').focus(); });
      return h('label.tar-entrada', h('span', { html: ico(IC.soma) }), i, dica);
    }
    function render() {
      if (hist.novo()) { sel = null; visao = 'todas'; texto = ''; campoBusca.value = ''; fechados.clear(); dobradas.clear(); }
      if (visao.startsWith('p:') && !nomes().includes(visao.slice(2))) visao = 'todas';
      const y = conteudo.scrollTop, gs = grupos(), tabela = pref.modo === 'tabela';
      ctx.root.classList.toggle('tar-tabela', tabela);
      const cab = (k, l) => h(
        `button${pref.ordenar === k ? '.on' : ''}`, { title: `Ordenar por ${l.toLowerCase()}`, onclick: () => guardarPref({ ordenar: pref.ordenar === k ? 'manual' : k }) }, l
      );
      lista.replaceChildren(...[visao === 'feita' || visao === 'atrasadas' ? null : nova(),
        tabela && gs.length ? h(
          'div.tar-cab', h('span'), h('span'), h('span'), cab('nome', 'Tarefa'), cab('situacao', 'Situação'), cab('prioridade', 'Prioridade'), cab('responsavel', 'Responsável'),
          cab('prazo', 'Prazo'), h('span', 'Subtarefas'), h('span')
        ) : null,
        ...gs.map((g) => {
          const id = `${pref.agrupar}:${g.k}`, fechado = fechados.has(id);
          return h('section.tar-grupo', g.l ? h(
            'button.tar-gcab', { onclick: () => { fechado ? fechados.delete(id) : fechados.add(id); render(); } }, h(`span.tar-seta${fechado ? '.f' : ''}`, { html: ico(IC.baixo) }),
            pref.agrupar === 'responsavel' ? avatar(g.k) : h('i.pm-dot', { style: { '--c': g.c } }), g.l, h('b', String(g.ts.length))
          ) : null,
            fechado ? null : h('div.tar-lista', { 'data-k': g.k }, ...g.ts.map((t) => linha(t, 0))));
        }),
        gs.some((g) => g.ts.length) ? null : h(
          'div.pm-empty', { html: ico(IC.lista) }, h('b', texto ? 'Nada encontrado' : visao === 'todas' ? 'Comece pela primeira tarefa' : 'Nenhuma tarefa aqui'),
          h(
            'span',
            texto ? 'Tente outra palavra.' : visao === 'todas' ? 'Escreva acima e aperte Enter. A próxima já fica pronta para digitar.' : visao === 'atrasadas' ? 'Tudo dentro do prazo.' : 'Escolha outra visão na barra lateral.'
          )
        ),
      ].filter(Boolean));
      conteudo.scrollTop = y;
      renderLado(); renderInspetor();
    }
    function resumo() {
      const t = todas().filter((x) => x.text.trim()), ab = t.filter((x) => !x.completed), max = Math.max(1, ...Object.keys(SIT).map((k) => t.filter((x) => sit(x) === k).length));
      const prox = ab.filter((x) => x.dueDate).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);
      const carga = Object.entries(ab.reduce((a, x) => { const n = x.responsible.trim(); a[n] = (a[n] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 7);
      return [topoDetalhes('Resumo', () => detalhes(false)),
        group(
          'Por situação',
          ...Object.entries(SIT).map(([k, [l, c]]) => {
            const n = t.filter((x) => sit(x) === k).length;
            return h('div.tar-barra', h('span', l), h('div.pm-progress', h('i', { style: { width: `${(n / max) * 100}%`, '--c': c } })), h('b', String(n)));
          })
        ),
        prox.length ? group(
          'Próximas entregas',
          ...prox.map((x) => h(
            'button.tar-prox', { onclick: () => { visao = 'todas'; sel = x.id; render(); lista.querySelector('.tar-item.sel')?.scrollIntoView({ block: 'center' }); } }, h('span', x.text),
            h(`small.${tomPrazo(x.dueDate) || 'normal'}`, rotuloData(x.dueDate, true))
          ))
        ) : null,
        carga.length ? group('Abertas por pessoa', ...carga.map(([n, q]) => h('div.tar-gente', avatar(n), h('span', n || 'Sem responsável'), h('b', String(q))))) : null].filter(Boolean);
    }
    function ficha({ t, pai }) {
      return [topoDetalhes(pai ? `Subtarefa de “${pai.text}”` : 'Tarefa', () => detalhes(false)),
        areaAuto(
          t.text, (v) => { t.text = v; hist.registrar(`texto:${t.id}`); const c = textoDe(t.id); if (c) c.textContent = v; },
          { ph: 'Descreva a tarefa', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }
        ),
        group(
          'Situação',
          h(
            'div.tar-sits',
            ...Object.entries(SIT).map(([k, [l, c]]) => h(
              `button${sit(t) === k ? '.on' : ''}`, { style: { '--c': c }, onclick: () => { situar(t, k); deslizar(() => mudar()); } }, h('i.pm-dot', { style: { '--c': c } }), l
            ))
          )
        ),
        group('Prioridade', segmentos([['baixa', 'Baixa'], ['media', 'Média'], ['alta', 'Alta']], t.priority, (v) => { t.priority = v; deslizar(() => mudar()); })),
        group('Prazo', botaoData(t.dueDate || '', (v) => { t.dueDate = v || null; deslizar(() => mudar()); }, { feito: t.completed })),
        group('Responsável', campoPessoa(t.responsible, nomes(), (v, motivo) => { t.responsible = v; hist.registrar(`resp:${t.id}`); if (motivo !== 'digitou') renderLista(); })),
        group('Observações', areaAuto(t.cais?.notas || '', (v) => { t.cais = { ...t.cais, notas: v }; hist.registrar(`notas:${t.id}`); }, { ph: 'Contexto, links, decisões…' })),
        group(
          'Subtarefas',
          listaMarcavel(
            t.subtasks, (k) => { hist.registrar(k && `sub:${t.id}`); renderLista(); }, 'Nova subtarefa',
            {
              texto: 'text', feito: 'completed', novo: () => tarefa('', { responsible: t.responsible, priority: t.priority, dueDate: t.dueDate }),
              marcar: (x) => situar(x, x.completed ? 'fazer' : 'feita')
            }
          )
        ),
        h(
          'div.tar-fim', t.cais?.concluidaEm ? h('small', `Concluída em ${dataBR(t.cais.concluidaEm)}`) : null, h('button.btn.pjx-perigo', { onclick: () => apagar(t.id) }, 'Apagar tarefa')
        )];
    }
    /** Redesenha a lista sem mexer no painel (que está com o foco). */
    function renderLista() { painelParado = true; deslizar(render); painelParado = false; }
    function renderInspetor() {
      if (painelParado || !ctx.root.classList.contains('ins-on')) return;
      const o = sel && local(sel), y = inspetor.dataset.de === (o ? sel : '') ? inspetor.scrollTop : 0;
      inspetor.replaceChildren(...(o ? ficha(o) : resumo())); inspetor.dataset.de = o ? sel : ''; inspetor.scrollTop = y;
    }

    // ---------------------------------------------------------------- mouse, toque e teclado
    lista.addEventListener(
      'click', (e) => { const i = e.target.closest('.tar-item'); if (i) { selecionar(i.dataset.id); if (estreita(ctx) && !e.target.closest('.tar-txt, button')) detalhes(true); } }
    );
    conteudo.addEventListener('click', (e) => { if (!e.target.closest('.tar-item, button, input, label') && sel) { sel = null; render(); } });
    lista.addEventListener('contextmenu', (e) => { const i = e.target.closest('.tar-item'); if (!i) return; e.preventDefault(); menuTarefa(i.dataset.id, e.clientX, e.clientY); });
    arrastavel(conteudo, {
      item: '.tar-item.raiz', lista: '.tar-lista', soAlca: true, empilhadas: true, reto: true, classe: 'pm-tarefas',
      aoSoltar(d) {
        const l = ctx.estado, [t] = l.splice(l.findIndex((x) => x.id === d.el.dataset.id), 1), { k } = d.lista.dataset;
        l.splice(posicaoSolta(l, d, '.tar-item'), 0, t);
        if (pref.agrupar === 'situacao' && sit(t) !== k) situar(t, k); else if (pref.agrupar === 'responsavel') t.responsible = k; else if (pref.agrupar === 'prioridade') t.priority = k;
        sel = t.id; mudar();
      },
    });
    arrastavel(conteudo, {
      item: '.tar-item.sub', lista: '.tar-subs', soAlca: true, empilhadas: true, reto: true, classe: 'pm-tarefas',
      aoSoltar(d) {
        const o = local(d.el.dataset.id), { pai } = d.lista.dataset, s = local(pai)?.t.subtasks;
        if (!o || !s || pai === o.t.id || local(pai, o.t.subtasks)) return render(); // não entra dentro dela mesma
        o.l.splice(o.i, 1); s.splice(posicaoSolta(s, d, '.tar-item'), 0, o.t); mudar();
      },
    });
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); foco(); }
      else if (e.key === '/') { e.preventDefault(); campoBusca.focus(); }
      else if ((e.key === 'Backspace' || e.key === 'Delete') && sel) { e.preventDefault(); apagar(sel); }
      else if (e.key === 'Enter' && sel && !e.target.closest('button')) { e.preventDefault(); focarTexto(textoDe(sel)); }
      else if (e.key === ' ' && sel && !e.target.closest('button')) { e.preventDefault(); marcarFeita(local(sel).t); }
      else if (/^Arrow(Up|Down)$/.test(e.key)) {
        const ids = [...lista.querySelectorAll('.tar-item')].map((x) => x.dataset.id), n = ids[sel ? ids.indexOf(sel) + (e.key === 'ArrowUp' ? -1 : 1) : 0];
        if (n) { e.preventDefault(); selecionar(n); lista.querySelector('.tar-item.sel > .tar-linha')?.scrollIntoView({ block: 'nearest' }); }
      }
    });

    const foco = () => { if (visao === 'feita' || visao === 'atrasadas') { visao = 'todas'; render(); } lista.querySelector('.tar-nova')?.focus(); };
    const campoBusca = busca('Buscar', (v) => { texto = v; render(); });
    const btnDetalhes = bigBtn('format', 'Detalhes', () => detalhes()); btnDetalhes.classList.toggle('on', ctx.root.classList.contains('ins-on'));
    const organizar = () => [
      { header: 'Agrupar por' }, ...Object.entries(AGRUPAR).map(([k, label]) => ({ label, checked: pref.agrupar === k, action: () => guardarPref({ agrupar: k }) })), { sep: true },
      { header: 'Ordenar por' }, ...Object.entries(ORDENAR).map(([k, label]) => ({ label, checked: pref.ordenar === k, action: () => guardarPref({ ordenar: k }) }))
    ];
    const btnModo = bigBtn(
      'table', 'Tabela',
      () => {
        if (pref.modo === 'lista' && ctx.root.clientWidth < 1380) detalhes(false);
        guardarPref({ modo: pref.modo === 'tabela' ? 'lista' : 'tabela' });
        btnModo.classList.toggle('on', pref.modo === 'tabela');
      }
    );
    btnModo.classList.toggle('on', pref.modo === 'tabela');
    const linhasCSV = (l, nivel = 0) => l.flatMap((t) => [[`${'  '.repeat(nivel)}${t.text}`, SIT[sit(t)][0], PRIO[t.priority][0], t.responsible, dataBR(t.dueDate), t.cais?.notas || ''], ...linhasCSV(t.subtasks, nivel + 1)]);
    return {
      render, foco,
      barra: [campoBusca, bigBtn('plus', 'Tarefa', foco), bigBtn('sortAsc', 'Organizar', (e) => menuEm(e.currentTarget, organizar())), btnModo, btnDetalhes],
      menus: () => ({
        Editar: menuEditar(hist),
        Tarefa: [{ label: 'Nova tarefa', shortcut: 'N', action: foco }, { label: 'Nova subtarefa', action: () => sel && subtarefa(sel) }, { sep: true }, {
          label: 'Concluir ou reabrir', shortcut: 'Espaço', action: () => sel && marcarFeita(local(sel).t)
        },
          ...Object.entries(SIT).map(([k, [l]]) => ({ label: `Marcar como ${l.toLowerCase()}`, action: () => { if (sel) { situar(local(sel).t, k); deslizar(() => mudar()); } } })), { sep: true }, {
            label: 'Apagar', shortcut: '⌫', action: () => sel && apagar(sel)
          }],
        Organizar: [
          ...Object.entries(AGRUPAR).map(([k, l]) => ({ label: k === 'nada' ? l : `Agrupar por ${l.toLowerCase()}`, action: () => guardarPref({ agrupar: k }) })), { sep: true },
          ...Object.entries(ORDENAR).map(([k, l]) => ({ label: k === 'manual' ? 'Ordem manual' : `Ordenar por ${l.toLowerCase()}`, action: () => guardarPref({ ordenar: k }) })),
          { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => detalhes() }
        ],
      }),
      exportar: [
        { label: 'Lista em CSV (planilha)', action: () => baixarCSV([['Tarefa', 'Situação', 'Prioridade', 'Responsável', 'Prazo', 'Observações'], ...linhasCSV(ctx.estado)], nomeDoc(ctx)) },
        { label: 'Abrir como quadro Kanban', action: virarKanban }
      ],
      imprimir() {
        const tr = (t, n) => `<tr class="${t.completed ? 'f' : ''}"><td style="padding-left:${8 + n * 16}px">${t.completed ? '☑' : '☐'} ${escHTML(t.text)}${t.cais?.notas ? `<p>${escHTML(t.cais.notas)}</p>` : ''}</td><td>${escHTML(t.responsible)}</td><td class="${tomPrazo(t.dueDate, t.completed) === 'atrasado' ? 'a' : ''}">${dataBR(t.dueDate)}</td><td>${PRIO[t.priority][0]}</td></tr>${t.subtasks.map((s) => tr(s, n + 1)).join('')}`;
        const t = todas(), ok = t.filter((x) => x.completed).length;
        return `<style>@page{size:A4;margin:1.5cm}body{font:10pt -apple-system,Helvetica,Arial;color:#1d1d1f;margin:0}h1{font-size:19pt;margin:0}.s{color:#6e6e73;margin:2px 0 14px}h2{font-size:12pt;margin:16px 0 4px;border-bottom:2px solid var(--c);padding-bottom:3px}table{width:100%;border-collapse:collapse}th{text-align:left;font-size:8.5pt;color:#6e6e73;font-weight:600}td,th{padding:5px 8px;border-bottom:1px solid #e5e5ea;vertical-align:top}td:nth-child(2){width:24%}td:nth-child(3){width:15%}td:nth-child(4){width:11%}tr{break-inside:avoid}.f td:first-child{color:#8e8e93}.a{color:#d70015;font-weight:600}p{margin:2px 0 0 16px;color:#6e6e73;font-size:9pt;white-space:pre-wrap}</style><h1>${escHTML(nomeDoc(ctx))}</h1><div class="s">${new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })} · ${plural(t.length, 'tarefa', 'tarefas')}, ${plural(ok, 'concluída', 'concluídas')}</div>${Object.entries(SIT).map(([k, [l, c]]) => { const g = ctx.estado.filter((x) => sit(x) === k); return g.length ? `<h2 style="--c:${c}">${l} (${g.length})</h2><table><tr><th>Tarefa</th><th>Responsável</th><th>Prazo</th><th>Prioridade</th></tr>${g.map((x) => tr(x, 0)).join('')}</table>` : ''; }).join('')}`;
      },
    };
  },
};

const ESTILO = `
.tar-lado .pm-dot { width: 9px; height: 9px; margin: 0 3px; } .tar-lado .pjx-av { width: 18px; height: 18px; font-size: 7.5px; margin-left: -1px; } .tar-corta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tar-fichas { display: none; gap: 6px; padding: 7px 10px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--separator); flex: none; } .tar-fichas::-webkit-scrollbar { display: none; }
.tar-conteudo { padding: 16px 22px 40px; position: relative; } .tar-head { margin: 0 0 12px; } .tar-pct { margin-left: auto; width: 190px; display: flex; align-items: center; gap: 10px; padding-bottom: 4px; } .tar-pct .pm-progress { flex: 1; } .tar-pct b { font-variant-numeric: tabular-nums; }
.tar-entrada { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 12px; border-radius: 10px; background: var(--field-bg); margin-bottom: 14px; } .tar-entrada:focus-within { box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .4); background: var(--win-bg); }
.tar-entrada > span { color: var(--accent); display: grid; } .tar-entrada svg { width: 17px; height: 17px; } .tar-nova { flex: 1; min-width: 0; border: 0; outline: none; background: none; font: 14px var(--font); color: var(--text); text-overflow: ellipsis; } .tar-dica { display: flex; gap: 5px; flex: none; }
.tar-grupo { margin-bottom: 14px; } .tar-gcab { display: flex; align-items: center; gap: 8px; border: 0; background: none; padding: 4px 6px; margin-left: -6px; border-radius: 6px; font-weight: 650; color: var(--text); } .tar-gcab:hover { background: var(--hover); } .tar-gcab b { color: var(--text-2); font-weight: 500; } .tar-gcab .pjx-av { width: 20px; height: 20px; font-size: 8px; }
.tar-seta { width: 14px; height: 14px; color: var(--text-2); transition: transform .15s; } .tar-seta svg { width: 14px; height: 14px; display: block; } .tar-seta.f { transform: rotate(-90deg); }
.tar-lista { position: relative; min-height: 6px; } .tar-subs { position: relative; } .tar-item { position: relative; border-radius: 8px; background: var(--win-bg); }
.tar-linha { display: flex; align-items: flex-start; gap: 7px; padding: 8px 6px 8px calc(var(--n) * 26px); border-bottom: 1px solid var(--separator); min-height: 37px; border-radius: 0; }
.tar-linha:hover { background: var(--pm-soft); } .tar-item.sel > .tar-linha { background: rgba(var(--accent-rgb), .11); border-radius: 8px; border-color: transparent; } .tar-item.contexto > .tar-linha > :not(.tar-alca):not(.tar-dobra) { opacity: .45; }
.tar-alca { width: 14px; height: 20px; display: grid; place-items: center; color: var(--text-3); opacity: 0; flex: none; margin-right: -5px; } .tar-alca svg { width: 14px; height: 14px; } .tar-linha:hover .tar-alca, .tar-linha.rhover .tar-alca { opacity: 1; } .tar-alca.fixa { visibility: hidden; } @media (pointer: coarse) { .tar-alca { opacity: .8; width: 22px; } }
.tar-dobra { width: 18px !important; height: 20px !important; flex: none; } .tar-linha .pjx-marca { margin-top: 1px; }
.tar-txt { flex: 1; min-width: 0; } .tar-item.feita > .tar-linha .tar-txt { color: var(--text-2); text-decoration: line-through; text-decoration-color: var(--text-3); }
.tar-meta { display: contents; } .tar-cel { border: 0; background: none; color: var(--text-2); padding: 0 5px; height: 20px; border-radius: 6px; display: inline-flex; align-items: center; gap: 5px; font-size: 12px; white-space: nowrap; flex: none; font-variant-numeric: tabular-nums; } button.tar-cel:hover, .tar-cel.open { background: var(--selected); } .tar-cel svg { width: 14px; height: 14px; display: block; } .tar-cel .pm-chip { height: 19px; font-size: 11px; padding: 0 8px; color: color-mix(in srgb, var(--c) 62%, var(--pjx-tinta)); } .tar-cel .pjx-av { width: 20px; height: 20px; font-size: 8px; }
.tar-cel.atrasado { color: #ff3b30; font-weight: 650; } .tar-cel.hoje { color: color-mix(in srgb, #ff9500 72%, var(--pjx-tinta)); font-weight: 650; } .tar-cel.vazio { opacity: 0; } .tar-linha:hover .tar-cel.vazio, .tar-linha.rhover .tar-cel.vazio, .sel > .tar-linha .tar-cel.vazio { opacity: .65; } .tar-mais { height: 20px; }
.tar-tabela .tar-corpo { min-width: 812px; } .tar-tabela .tar-linha, .tar-cab { display: grid; grid-template-columns: 9px 18px 18px minmax(190px, 1fr) 114px 80px 132px 86px 78px 24px; gap: 0 8px; align-items: center; } .tar-tabela .tar-linha { padding: 6px 4px; } .tar-tabela .tar-item.sub > .tar-linha .tar-txt { padding-left: calc(var(--n) * 18px); } .tar-tabela .tar-cel { justify-content: flex-start; margin-left: -5px; overflow: hidden; } .tar-tabela .tar-cel > span { overflow: hidden; text-overflow: ellipsis; } .tar-tabela .tar-cel.vazio { opacity: .5; } .tar-tabela .tar-alca { margin: 0 0 0 -4px; } .tar-tabela .nsub .pm-progress { width: 38px; }
.tar-cab { display: none; position: sticky; top: -16px; z-index: 3; background: var(--win-bg); padding: 6px 4px; border-bottom: 1px solid var(--separator); margin-bottom: 8px; font-size: 11.5px; color: var(--text-2); font-weight: 600; } .tar-tabela .tar-cab { display: grid; } .tar-cab button { border: 0; background: none; padding: 0; text-align: left; font: inherit; color: inherit; } .tar-cab button:hover { color: var(--text); } .tar-cab .on { color: var(--accent); } .tar-cab .on::after { content: " ↑"; }
.tar-sits { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; } .tar-sits button { border: 0; height: 28px; border-radius: 7px; background: var(--field-bg); color: var(--text); font-size: 11.5px; white-space: nowrap; display: flex; align-items: center; gap: 6px; padding: 0 8px; } .tar-sits .on { background: color-mix(in srgb, var(--c) 18%, transparent); box-shadow: inset 0 0 0 1.5px var(--c); font-weight: 600; }
.tar-barra { display: grid; grid-template-columns: 92px 1fr 22px; align-items: center; gap: 8px; font-size: 12px; } .tar-barra b { text-align: right; } .tar-gente { display: flex; align-items: center; gap: 8px; font-size: 12.5px; } .tar-gente b { margin-left: auto; font-weight: 600; }
.tar-prox { display: flex; gap: 8px; border: 0; background: none; padding: 3px 6px; margin: 0 -6px; border-radius: 6px; font-size: 12.5px; text-align: left; color: var(--text); } .tar-prox:hover { background: var(--hover); } .tar-prox span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tar-prox small { color: var(--text-2); } .tar-prox small.atrasado { color: #ff3b30; font-weight: 650; } .tar-prox small.hoje { color: color-mix(in srgb, #ff9500 75%, var(--pjx-tinta)); font-weight: 650; }
.tar-fim { padding-top: 12px; display: grid; gap: 8px; color: var(--text-2); } .tar-fim .btn { height: 26px; } .tar-pessoa { width: 210px; }
.tar-mini { position: absolute; inset: 0; padding: 12px 12px; background: #fff; font: 8px/1.3 -apple-system, Helvetica; color: #333; text-align: left; display: grid; gap: 6px; align-content: start; } .tar-mini div { display: flex; align-items: center; gap: 5px; white-space: nowrap; overflow: hidden; } .tar-mini .s { padding-left: 12px; } .tar-mini i { width: 8px; height: 8px; border-radius: 50%; border: 1.2px solid var(--c); flex: none; } .tar-mini .f { background: var(--c); } .tar-mini .v { height: 4px; width: 70%; border-radius: 2px; background: #e5e5ea; }
@container pjx (max-width: 760px) { .tar-lado { display: none; } .tar-fichas { display: flex; } .tar-conteudo { padding: 12px 12px 40px; } .tar-pct { width: 120px; } .tar-dica { display: none; } .tar-linha { padding-left: calc(var(--n) * 18px); } .pm-tarefas:not(.tar-tabela) .tar-linha { flex-wrap: wrap; } .pm-tarefas:not(.tar-tabela) .tar-meta { display: flex; order: 2; flex-basis: 100%; gap: 6px; padding-left: 45px; } .pm-tarefas:not(.tar-tabela) .tar-cel.vazio { display: none; } .pm-tarefas:not(.tar-tabela) .tar-alca { display: none; } }
`;
