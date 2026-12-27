// 5W2H — plano de ação em tabela: o quê, por quê, onde, quando, quem, como e quanto.
// Arquivo .5w2h do PMOS: lista de ações. "when" é texto livre ("Sprint 12"); data escolhida no calendário é gravada como dd/mm/aaaa.
import { h } from '../../util.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { group, escHTML, ico, entregar, lib } from '../escritorio/comum.js';
import {
  IC, arrastavel, avatar, aviso, baixarCSV, busca, campoPessoa, dataOk, diasAte, encher, escolherData, estiloComum, estreita, historico, ib, marca, menuEditar, nomeDoc, plural,
  posicaoSolta, rotuloData, semAcento, somaDias, teclas, tomPrazo, topoDetalhes, transicao,
} from './kanban.js';

// ================================================================= peças usadas também por OKRs, PDCA, RNC, SIPOC e Pareto
/** Campo de texto que cresce com o conteúdo, sem medir nada: uma cópia invisível no ::after dá a altura. */
export function areaViva(valor, aoMudar, { ph = '', classe = '', rotulo = ph } = {}) {
  const t = h('textarea', { rows: 1, placeholder: ph, 'aria-label': rotulo, spellcheck: 'true' }), c = h(`div.qld-viva${classe}`, t);
  const copiar = () => { c.dataset.v = t.value || ph; };
  t.value = valor ?? '';
  copiar();
  t.addEventListener('input', () => { copiar(); aoMudar?.(t.value); });
  c.campo = t;
  c.por = (v) => { t.value = v; copiar(); };
  return c;
}
/** Painel Detalhes. conteudo() devolve [chave, ...elementos]; a rolagem fica parada enquanto a chave for a mesma. */
export function painel(ctx, conteudo, aberto = false) {
  const el = h('aside.of-inspector'), btn = bigBtn('format', 'Detalhes', () => p.abrir());
  const p = {
    el, btn, parado: false,
    get aberto() { return ctx.root.classList.contains('ins-on'); },
    abrir(on = !p.aberto) { ctx.root.classList.toggle('ins-on', on); btn.classList.toggle('on', on); p.render(); },
    render() {
      if (!p.aberto || p.parado) return;
      const [chave, ...filhos] = conteudo(), y = el.dataset.de === chave ? el.scrollTop : 0;
      encher(el, filhos); el.dataset.de = chave; el.scrollTop = y;
    },
    /** Grava vindo de um campo do próprio painel: roda fn sem redesenhar o painel (não perde o foco). */
    quieto(fn) { p.parado = true; try { fn(); } finally { p.parado = false; } },
  };
  ctx.root.classList.toggle('ins-on', aberto); btn.classList.toggle('on', aberto);
  return p;
}
export const ficha = (on, acao, ...filhos) => h(`button.pjx-ficha${on ? '.on' : ''}`, { 'aria-pressed': String(!!on), onclick: acao }, ...filhos);
export const ponto = (cor) => h('i.pm-dot', { style: { '--c': cor } });
export const barra = (pct, cor = 'var(--accent)') => h('div.pm-progress', h('i', { style: { width: `${Math.min(100, Math.max(0, pct))}%`, '--c': cor } }));
/** Linha de resumo do painel: rótulo, barra e número. */
export const medida = (rotulo, pct, valor, cor) => h('div.qld-medida', h('span', { title: rotulo }, rotulo), barra(pct, cor), h('b', String(valor)));
/** Pílula de situação que abre um menu com as opções. opcoes: { chave: [rótulo, cor] }. */
export function situacao(atual, opcoes, aoMudar, classe = '') {
  const [rotulo, cor] = opcoes[atual];
  return h(`button.qld-sit${classe}`, { style: { '--c': cor }, title: 'Mudar situação', onclick: (e) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    showMenu(Object.entries(opcoes).map(([k, [label]]) => ({ label, checked: k === atual, action: () => k !== atual && aoMudar(k) })), r.left, r.bottom + 4, { owner: e.currentTarget });
  } }, ponto(cor), h('span', rotulo));
}
export const moeda = (n) => Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
/** "R$ 1.234,56", "1234.56" e "1,5 mil" viram número; texto sem número vira null. */
export function lerValor(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  let s = String(v ?? '').replace(/[^\d.,-]/g, '');
  if (!/\d/.test(s)) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s) * (/\bmil\b/i.test(String(v)) ? 1000 : 1);
  return Number.isFinite(n) ? n : null;
}
/** Células copiadas do Excel, do Numbers ou do Planilhas (com aspas quando há quebra de linha). */
export function lerCelulas(texto) {
  const linhas = [['']], s = String(texto).replace(/\r\n?/g, '\n').replace(/\n+$/, '');
  for (let i = 0, aspas = false; i < s.length; i++) {
    const l = linhas[linhas.length - 1], c = s[i];
    if (aspas) { if (c !== '"') l[l.length - 1] += c; else if (s[i + 1] === '"') { l[l.length - 1] += '"'; i++; } else aspas = false; }
    else if (c === '"' && l[l.length - 1] === '') aspas = true;
    else if (c === '\t') l.push('');
    else if (c === '\n') linhas.push(['']);
    else l[l.length - 1] += c;
  }
  return linhas.map((l) => l.map((x) => x.trim()));
}
export async function baixarPlanilha(linhas, nome, larguras = []) {
  const X = await lib('xlsx'), f = X.utils.aoa_to_sheet(linhas), l = X.utils.book_new();
  f['!cols'] = larguras.map((wch) => ({ wch }));
  X.utils.book_append_sheet(l, f, nome.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Planilha');
  return entregar(new Blob([X.write(l, { type: 'array', bookType: 'xlsx' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${nome}.xlsx`);
}
/** Exportações de tabela para o menu Exportar. */
export const exportarTabela = (linhas, nome, larguras) => [
  { label: 'Planilha (.xlsx)', action: () => baixarPlanilha(linhas(), nome(), larguras) }, { label: 'CSV', action: () => baixarCSV(linhas(), nome()) },
];
export const hojeExtenso = () => new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' });
/** Página A4 para imprimir, sempre em tema claro. */
export const folha = (titulo, sub, css, corpo, paisagem = false) => `<style>@page{size:A4${paisagem ? ' landscape' : ''};margin:1.4cm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:9.5pt/1.4 -apple-system,Helvetica,Arial;color:#1d1d1f;margin:0}h1{font-size:19pt;line-height:1.2;margin:0;letter-spacing:-.01em}.s{color:#6e6e73;margin:3px 0 14px}table{width:100%;border-collapse:collapse}th{font-size:8pt;color:#6e6e73;font-weight:600;text-align:left}td,th{border:1px solid #d1d1d6;padding:5px 7px;vertical-align:top}tr{break-inside:avoid}thead{display:table-header-group}.q{white-space:pre-wrap}${css}</style><h1>${escHTML(titulo)}</h1><div class="s">${sub}</div>${corpo}`;
export const estiloLista = (root) => { estiloComum(root); estilo('qld', ESTILO_LISTA); };

// ================================================================= 5W2H
const CAMPOS = [['what', 'O quê', 'Ação'], ['why', 'Por quê', 'Motivo'], ['where', 'Onde', 'Local ou área'], ['when', 'Quando', 'Prazo'], ['who', 'Quem', 'Responsável'], ['how', 'Como', 'Passos'], ['howMuch', 'Quanto', 'R$']];
const TEXTOS = CAMPOS.slice(0, 6).map(([k]) => k);
const SIT = { planejado: ['Planejado', '#007aff'], em_andamento: ['Em andamento', '#ff9500'], aguardando: ['Aguardando', '#af52de'], concluido: ['Concluído', '#34c759'], cancelado: ['Cancelado', '#8e8e93'] };
const PERGUNTAS = { what: 'O que será feito?', why: 'Por que será feito?', where: 'Onde será feito?', when: 'Quando será feito?', who: 'Quem vai fazer?', how: 'Como será feito?', howMuch: 'Quanto vai custar?' };
const acao = (x = {}) => ({ id: novoId('5w2h'), what: '', why: '', where: '', when: '', who: '', how: '', howMuch: 0, status: 'planejado', ...x });
const dia = (n) => dataBR(somaDias(hojeISO(), n));
const M = {
  melhoria: () => [
    acao({ what: 'Revisar o estoque mínimo dos itens críticos', why: 'Evitar falta de produto', where: 'Almoxarifado', when: dia(7), who: 'Ana Souza', how: 'Cruzar o consumo de seis meses com o prazo de entrega', status: 'em_andamento' }),
    acao({ what: 'Treinar a equipe na rotina nova', why: 'Diminuir o retrabalho', where: 'Sala de reuniões', when: dia(15), who: 'Bruno Lima', how: 'Duas turmas de duas horas, com lista de presença', howMuch: 1200 }),
    acao({ what: 'Criar painel de acompanhamento semanal', why: 'Enxergar o desvio antes que vire problema', where: 'Coordenação', when: dia(21), who: 'Carla Dias', how: 'Planilha com três indicadores e envio toda segunda-feira' }),
  ],
  sistema: () => [
    acao({ what: 'Levantar requisitos com as áreas', why: 'Construir o que a área precisa', where: 'Áreas usuárias', when: dia(5), who: 'Ana Souza', how: 'Entrevistas de 40 minutos e registro em ata', status: 'em_andamento' }),
    acao({ what: 'Homologar com usuários', why: 'Achar falhas antes da publicação', where: 'Ambiente de testes', when: dia(30), who: 'Bruno Lima', how: 'Roteiro de testes com cinco usuários' }),
    acao({ what: 'Publicar e acompanhar a primeira semana', why: 'Responder rápido aos chamados', where: 'Produção', when: dia(40), who: 'Carla Dias', how: 'Plantão da equipe e relatório diário', howMuch: 3500 }),
  ],
  evento: () => [
    acao({ what: 'Reservar o auditório', why: 'Garantir a data', where: 'Sede', when: dia(3), who: 'Ana Souza', how: 'Pedido pelo sistema de reservas', status: 'concluido' }),
    acao({ what: 'Enviar convites', why: 'Confirmar o público', where: 'E-mail', when: dia(10), who: 'Bruno Lima', how: 'Lista por unidade, com confirmação de presença' }),
    acao({ what: 'Contratar o café', why: 'Receber bem os participantes', where: 'Foyer', when: dia(12), who: 'Carla Dias', how: 'Três orçamentos', howMuch: 2800, status: 'aguardando' }),
  ],
};
const mini = (l) => `<div class="w5-mini"><div class="c">${CAMPOS.map(([, r]) => `<b>${r}</b>`).join('')}</div>${(l.length ? l : Array(4).fill({})).map((i) => `<div><u style="background:${i.status ? SIT[i.status][1] : '#d1d1d6'}"></u>${['what', 'why', 'where', 'when', 'who', 'how'].map((k) => `<span>${escHTML(i[k] || '')}</span>`).join('')}<span></span></div>`).join('')}</div>`;

export default {
  id: '5w2h', nome: '5W2H', ext: '5w2h', nomeDoc: 'Plano de ação', largura: 1350, altura: 720,
  vazio: () => [],
  ler(texto) {
    const raw = JSON.parse(texto), l = Array.isArray(raw) ? raw : raw?.items;
    if (!Array.isArray(l)) throw new Error('não é um plano 5W2H');
    return l.filter((i) => i && typeof i === 'object').map((i) => ({
      ...i, id: String(i.id || novoId('5w2h')), ...Object.fromEntries(TEXTOS.map((k) => [k, String(i[k] ?? '')])), howMuch: lerValor(i.howMuch) || 0, status: SIT[i.status] ? i.status : 'planejado',
    }));
  },
  gravar: (e) => e.filter(cheia).map((i) => ({ ...i, ...Object.fromEntries(TEXTOS.map((k) => [k, i[k].trim()])) })),
  modelos: [
    { nome: 'Em branco', preview: mini([]), estado: () => [acao()] }, { nome: 'Melhoria', desc: 'Corrigir um processo', preview: mini(M.melhoria()), estado: M.melhoria },
    { nome: 'Sistema', desc: 'Dos requisitos à publicação', preview: mini(M.sistema()), estado: M.sistema }, { nome: 'Evento', desc: 'Local, convites e café', preview: mini(M.evento()), estado: M.evento },
  ],

  montar(ctx) {
    estiloLista(ctx.root); estilo('5w2h', ESTILO);
    let sel = null;
    const filtro = { texto: '', sit: '', modo: '', quem: '' };
    const filtros = h('div.qld-filtros'), topo = h('div.w5-stats'), tabela = h('div.w5-tab'), conteudo = h('div.pm-content.w5-conteudo', topo, tabela);
    const hist = historico(ctx, () => transicao(tabela, '.w5-lin', render)), det = painel(ctx, () => { const i = sel && achar(sel); return i ? [i.id, ...formulario(i)] : ['', ...resumo()]; });
    ctx.root.append(filtros, h('div.pm-main', conteudo, det.el));

    const todas = () => ctx.estado, uteis = () => todas().filter(cheia), achar = (id) => todas().find((i) => i.id === id);
    const nomes = () => [...new Set(uteis().map((i) => i.who.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const aberta = (i) => i.status !== 'concluido' && i.status !== 'cancelado', tom = (i) => tomPrazo(dataOk(i.when), !aberta(i));
    const MODOS = { atrasadas: ['Atrasadas', (i) => tom(i) === 'atrasado'], lacunas: ['Com lacuna', (i) => aberta(i) && TEXTOS.some((k) => !i[k].trim())] };
    const filtrando = () => !!(filtro.texto.trim() || filtro.sit || filtro.modo || filtro.quem);
    const casa = (i) => {
      if (i.id === sel && !cheia(i)) return true;
      if ((filtro.sit && i.status !== filtro.sit) || (filtro.modo && !MODOS[filtro.modo][1](i)) || (filtro.quem && i.who.trim() !== filtro.quem)) return false;
      const q = semAcento(filtro.texto.trim());
      return !q || semAcento(TEXTOS.map((k) => i[k]).join(' ')).includes(q);
    };
    const visiveis = () => (filtrando() ? todas().filter(casa) : todas());
    const custo = (l) => l.reduce((s, i) => s + (i.status === 'cancelado' ? 0 : i.howMuch), 0);
    const deslizar = (fn) => transicao(tabela, '.w5-lin', fn), mudar = (k) => { hist.registrar(k); render(); };
    const linhaDe = (id) => tabela.querySelector(`.w5-lin[data-id="${CSS.escape(id)}"]`), campoDe = (id, k) => linhaDe(id)?.querySelector(`[data-k="${k}"] textarea, [data-k="${k}"] input`);
    function focar(id, k = 'what', fim = true) { const c = campoDe(id, k); if (!c) return; c.focus(); if (fim) c.setSelectionRange(c.value.length, c.value.length); linhaDe(id).scrollIntoView({ block: 'nearest' }); }

    // ---------------------------------------------------------------- ações
    function selecionar(id) { if (sel === id) return; sel = id; tabela.querySelectorAll('.w5-lin').forEach((l) => l.classList.toggle('sel', l.dataset.id === id)); det.render(); }
    function limpar() { Object.assign(filtro, { texto: '', sit: '', modo: '', quem: '' }); campoBusca.value = ''; }
    function nova(depois = sel, x) {
      const n = acao(x), p = depois ? todas().findIndex((i) => i.id === depois) + 1 : 0;
      if (filtrando()) limpar();
      todas().splice(p || todas().length, 0, n); sel = n.id; mudar(); focar(n.id);
    }
    function situar(i, s) { i.status = s; hist.registrar(); deslizar(render); }
    function apagar(id, quieto) {
      const i = achar(id), v = visiveis(), viz = v[v.indexOf(i) - 1] || v[v.indexOf(i) + 1];
      todas().splice(todas().indexOf(i), 1); sel = null; deslizar(() => mudar());
      if (quieto) { if (viz) focar(viz.id); } else { if (estreita(ctx)) det.abrir(false); if (cheia(i)) aviso(ctx.root, `“${i.what || 'Ação'}” apagada`, 'Desfazer', hist.desfazer); }
    }
    function duplicar(i) { const n = { ...JSON.parse(JSON.stringify(i)), id: novoId('5w2h'), status: 'planejado' }; todas().splice(todas().indexOf(i) + 1, 0, n); sel = n.id; deslizar(() => mudar()); }
    function ordenar(k, ordem = 1) {
      const valor = { when: (i) => dataOk(i.when) || `9${semAcento(i.when)}`, howMuch: (i) => i.howMuch, status: (i) => Object.keys(SIT).indexOf(i.status) }[k] || ((i) => semAcento(i[k]) || '￿');
      todas().sort((a, b) => { const x = valor(a), y = valor(b); return (typeof x === 'number' ? x - y : x.localeCompare(y, 'pt-BR', { numeric: true })) * ordem; });
      deslizar(() => mudar());
    }
    /** Cola um bloco de células a partir da linha e da coluna do cursor; cria as linhas que faltarem. */
    function colar(i, k, celulas) {
      const c0 = CAMPOS.findIndex(([x]) => x === k), p0 = todas().indexOf(i);
      celulas.forEach((cs, n) => {
        const alvo = todas()[p0 + n] || todas()[todas().push(acao()) - 1];
        cs.forEach((v, j) => {
          const campo = CAMPOS[c0 + j]?.[0];
          if (campo === 'howMuch') alvo.howMuch = lerValor(v) || 0;
          else if (campo) alvo[campo] = campo === 'why' ? v : v.replace(/\s*\n\s*/g, ' ');
          else if (c0 + j === CAMPOS.length) alvo.status = Object.keys(SIT).find((s) => semAcento(SIT[s][0]) === semAcento(v)) || alvo.status;
        });
      });
      mudar(); focar(todas()[Math.min(p0 + celulas.length, todas().length) - 1].id, k);
    }
    function menuLinha(i, x, y) {
      selecionar(i.id);
      showMenu([
        { label: 'Situação', submenu: Object.entries(SIT).map(([k, [label]]) => ({ label, checked: i.status === k, action: () => situar(i, k) })) }, { label: 'Detalhes', action: () => det.abrir(true) }, { sep: true },
        { label: 'Inserir ação abaixo', action: () => nova(i.id) }, { label: 'Duplicar', action: () => duplicar(i) }, { sep: true }, { label: 'Apagar', action: () => apagar(i.id) },
      ], x, y);
    }

    // ---------------------------------------------------------------- tabela
    function celula(i, [k, rotulo, ph]) {
      const atributos = { 'data-k': k, 'data-r': rotulo }, aoFocar = () => selecionar(i.id);
      let campo, corpo;
      const gravar = (v) => { i[k] = v; hist.registrar(`${k}:${i.id}`); caixa.classList.toggle('vazia', !v); if (k === 'when') caixa.dataset.tom = tom(i); renderResumo(); det.render(); };
      if (k === 'howMuch') {
        campo = corpo = campoMoeda(i.howMuch, gravar, ph);
      } else {
        corpo = areaViva(k === 'when' ? prazoBR(i) : i[k], (v) => gravar(k === 'why' ? v : v.replace(/\n/g, ' ')), { ph: k === 'what' ? 'O que será feito?' : ph, rotulo });
        campo = corpo.campo;
      }
      const caixa = h(`div.w5-cel${i[k] ? '' : '.vazia'}`, atributos, k === 'who' && i.who.trim() ? avatar(i.who) : null, corpo,
        k === 'when' ? ib('calendario', 'Escolher no calendário', (e) => { selecionar(i.id); escolherData(e.currentTarget, dataOk(i.when), (v) => { i.when = dataBR(v); mudar(); }); }, '.w5-cal') : null);
      if (k === 'when') caixa.dataset.tom = tom(i);
      if (k === 'who') campo.addEventListener('change', () => { const av = caixa.querySelector('.pjx-av'), n = i.who.trim() ? avatar(i.who) : null; av?.remove(); if (n) caixa.prepend(n); });
      campo.addEventListener('focus', aoFocar);
      campo.addEventListener('paste', (e) => {
        const t = e.clipboardData?.getData('text/plain') || '';
        if (t.includes('\t') || (k !== 'why' && /\n\s*\S/.test(t))) { e.preventDefault(); colar(i, k, lerCelulas(t)); }
      });
      campo.addEventListener('keydown', (e) => {
        const v = visiveis(), p = v.indexOf(i), ini = campo.selectionStart === 0 && campo.selectionEnd === 0, fim = campo.selectionStart === campo.value.length;
        if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
        if (e.key === 'Enter' && !(e.shiftKey && k === 'why')) { e.preventDefault(); if (v[p + 1]) focar(v[p + 1].id, k); else if (cheia(i)) nova(i.id); else campo.blur(); }
        else if (e.key === 'ArrowDown' && fim && v[p + 1]) { e.preventDefault(); focar(v[p + 1].id, k); }
        else if (e.key === 'ArrowUp' && ini && v[p - 1]) { e.preventDefault(); focar(v[p - 1].id, k); }
        else if (e.key === 'Backspace' && k === 'what' && !campo.value && !cheia(i)) { e.preventDefault(); apagar(i.id, true); }
      });
      return caixa;
    }
    const linha = (i) => h(`div.w5-lin${sel === i.id ? '.sel' : ''}${aberta(i) ? '' : `.${i.status}`}`, { 'data-id': i.id },
      h('div.w5-ok', h('span.w5-alca', { 'data-alca': '', title: 'Arrastar', html: ico(IC.alca) }), marca(i.status === 'concluido', () => situar(i, i.status === 'concluido' ? 'planejado' : 'concluido'), '#34c759')),
      ...CAMPOS.map((c) => celula(i, c)), h('div.w5-cel.w5-sit', situacao(i.status, SIT, (s) => situar(i, s))),
      ib('mais', 'Opções', (e) => { const r = e.currentTarget.getBoundingClientRect(); menuLinha(i, r.left, r.bottom + 4); }, '.pjx-some'));

    function cabecalho() {
      const abrir = (k) => (e) => { const r = e.currentTarget.getBoundingClientRect(), n = k === 'howMuch', d = k === 'when';
        showMenu([{ label: n ? 'Menor custo primeiro' : d ? 'Prazo mais próximo primeiro' : k === 'status' ? 'Pela ordem das situações' : 'Ordenar de A a Z', action: () => ordenar(k) }, { label: n ? 'Maior custo primeiro' : d ? 'Prazo mais distante primeiro' : k === 'status' ? 'Pela ordem inversa' : 'Ordenar de Z a A', action: () => ordenar(k, -1) }], r.left, r.bottom, { owner: e.currentTarget }); };
      return h('div.w5-cab', h('span'), ...[...CAMPOS, ['status', 'Situação']].map(([k, r]) => h('button', { 'data-k': k, title: PERGUNTAS[k] ? `${PERGUNTAS[k]} Clique para ordenar` : 'Clique para ordenar', onclick: abrir(k) }, r)), h('span'));
    }
    const cartao = (rotulo, valor, sub, extra) => h(`${extra?.acao ? 'button' : 'div'}.pm-stat.w5-stat${extra?.classe || ''}`, extra?.acao ? { onclick: extra.acao } : {}, h('small', rotulo), h('b', valor), h('span', sub), extra?.barra ?? null);
    function renderResumo() {
      const u = uteis(), n = (s) => u.filter((i) => i.status === s).length, vivas = u.filter((i) => i.status !== 'cancelado').length, fim = n('concluido'), pct = vivas ? Math.round((fim / vivas) * 100) : 0;
      const atr = u.filter(MODOS.atrasadas[1]), prox = u.filter((i) => aberta(i) && dataOk(i.when) && diasAte(dataOk(i.when)) >= 0).sort((a, b) => dataOk(a.when).localeCompare(dataOk(b.when)))[0];
      const filtrar = (k, v) => () => { filtro[k] = filtro[k] === v ? '' : v; deslizar(render); };
      encher(topo, cartao('Ações', String(u.length), u.length ? plural(u.filter(aberta).length, 'em aberto', 'em aberto') : 'Nenhuma ainda'),
        cartao('Concluídas', `${pct}%`, `${fim} de ${vivas}`, { barra: barra(pct, '#34c759') }),
        cartao('Custo do plano', moeda(custo(u)), custo(u.filter((i) => i.status === 'concluido')) ? `${moeda(custo(u.filter((i) => i.status === 'concluido')))} já concluído` : 'Sem contar as canceladas'),
        cartao('Atrasadas', String(atr.length), prox ? `Próximo prazo: ${rotuloData(dataOk(prox.when), true).toLowerCase()}` : 'Nenhum prazo à frente', { classe: atr.length ? '.alerta' : '', acao: atr.length ? filtrar('modo', 'atrasadas') : null }));
      const x = filtros.scrollLeft;
      encher(filtros, Object.entries(SIT).filter(([k]) => n(k) || filtro.sit === k).map(([k, [r, c]]) => ficha(filtro.sit === k, filtrar('sit', k), ponto(c), r, h('b', String(n(k))))),
        Object.entries(MODOS).map(([k, [r, f]]) => [k, r, u.filter(f).length]).filter(([k, , q]) => q || filtro.modo === k).map(([k, r, q]) => ficha(filtro.modo === k, filtrar('modo', k), r, h('b', String(q)))),
        nomes().length ? h('span.of-sep') : null,
        nomes().map((p) => h(`button.qld-pessoa${filtro.quem === p ? '.on' : ''}`, { title: `Só as ações de ${p}`, 'aria-label': `Filtrar por ${p}`, 'aria-pressed': String(filtro.quem === p), onclick: filtrar('quem', p) }, avatar(p))),
        filtrando() ? h('button.qld-limpar', { onclick: () => { limpar(); deslizar(render); } }, 'Limpar') : null, u.length ? null : h('span.of-muted', 'Os filtros aparecem aqui quando houver ações'));
      filtros.scrollLeft = x;
      const total = tabela.querySelector('.w5-total'); if (total) total.textContent = moeda(custo(visiveis()));
    }
    function render() {
      if (hist.novo()) { sel = null; limpar(); }
      const y = conteudo.scrollTop, x = conteudo.scrollLeft, v = visiveis();
      if (!todas().length || !v.length) {
        encher(tabela, h('div.pm-empty', { html: ico(IC.lista) }, h('b', todas().length ? 'Nenhuma ação com este filtro' : 'Comece o plano de ação'), h('span', todas().length ? 'Escolha outro filtro acima.' : 'Escreva a ação e use Tab para passar pelas colunas. Dá para colar linhas do Excel.'),
          todas().length ? h('button.btn', { onclick: () => { limpar(); render(); } }, 'Limpar filtros') : h('button.btn.primary', { onclick: () => nova() }, 'Adicionar ação')));
      } else {
        encher(tabela, cabecalho(), h('div.w5-corpo', v.map(linha)), filtrando() ? null : h('button.pm-add.w5-add', { onclick: () => nova(null) }, '+ Adicionar ação'),
          h('div.w5-pe', h('span', filtrando() ? `${v.length} de ${plural(todas().length, 'ação', 'ações')}` : 'Total'), h('b.w5-total')));
      }
      conteudo.scrollTop = y; conteudo.scrollLeft = x;
      renderResumo(); det.render();
    }

    // ---------------------------------------------------------------- painel Detalhes
    function formulario(i) {
      const grava = (k) => (v) => { i[k] = v; hist.registrar(`${k}:${i.id}`); det.quieto(() => { linhaDe(i.id)?.replaceWith(linha(i)); renderResumo(); }); };
      const area = (k) => group(PERGUNTAS[k], areaViva(i[k], (v) => grava(k)(k === 'why' ? v : v.replace(/\n/g, ' ')), { ph: CAMPOS.find(([c]) => c === k)[2], classe: '.caixa' }));
      const prazo = areaViva(prazoBR(i), (v) => grava('when')(v.replace(/\n/g, ' ')), { ph: 'Data ou período', classe: '.caixa' });
      return [topoDetalhes('Ação', () => det.abrir(false)), group('Situação', situacao(i.status, SIT, (s) => situar(i, s), '.larga')), area('what'), area('why'), area('where'),
        group(PERGUNTAS.when, h('div.w5-quando', prazo, ib('calendario', 'Escolher no calendário', (e) => escolherData(e.currentTarget, dataOk(i.when), (v) => { i.when = dataBR(v); mudar(); })))),
        group(PERGUNTAS.who, campoPessoa(i.who, nomes(), grava('who'))), area('how'), group(PERGUNTAS.howMuch, campoMoeda(i.howMuch, grava('howMuch'), 'R$ 0,00', '.pm-field')),
        h('div.qld-fim', h('button.btn', { onclick: () => duplicar(i) }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: () => apagar(i.id) }, 'Apagar'))];
    }
    function resumo() {
      const u = uteis(), vivas = u.filter((i) => i.status !== 'cancelado'), gente = nomes().map((p) => [p, u.filter((i) => i.who.trim() === p && aberta(i)), custo(u.filter((i) => i.who.trim() === p))]).sort((a, b) => b[1].length - a[1].length);
      const maior = Math.max(1, ...Object.keys(SIT).map((s) => u.filter((i) => i.status === s).reduce((t, i) => t + i.howMuch, 0)));
      return [topoDetalhes('Resumo', () => det.abrir(false)),
        group('Custo por situação', Object.entries(SIT).map(([s, [r, c]]) => [r, c, u.filter((i) => i.status === s).reduce((t, i) => t + i.howMuch, 0)]).filter(([, , t]) => t).map(([r, c, t]) => medida(r, (t / maior) * 100, moeda(t).replace(/,00$/, ''), c)), custo(u) ? null : h('div.of-muted', 'Nenhum custo informado')),
        gente.length ? group('Por responsável', gente.map(([p, l, c]) => h('div.qld-gente', avatar(p), h('span', p, c ? h('small', moeda(c)) : null), h('b', String(l.length))))) : null,
        group('Preenchimento', CAMPOS.slice(0, 6).map(([k, r]) => [r, vivas.filter((i) => i[k].trim()).length]).map(([r, q]) => medida(r, vivas.length ? (q / vivas.length) * 100 : 0, `${q}/${vivas.length}`))),
        group('Atalhos', h('div.of-muted', 'Tab muda de coluna, Enter desce uma linha, N cria uma ação. Linhas copiadas do Excel podem ser coladas na tabela.'))];
    }

    // ---------------------------------------------------------------- mouse, toque e teclado
    conteudo.addEventListener('click', (e) => { const l = e.target.closest('.w5-lin'); if (l) selecionar(l.dataset.id); else if (!e.target.closest('button, input, textarea')) selecionar(null); });
    tabela.addEventListener('contextmenu', (e) => { const l = e.target.closest('.w5-lin'); if (!l || e.target === document.activeElement) return; e.preventDefault(); menuLinha(achar(l.dataset.id), e.clientX, e.clientY); });
    arrastavel(conteudo, { item: '.w5-lin', lista: '.w5-corpo', soAlca: true, reto: true, classe: 'pm-5w2h', aoSegurar: (el, x, y) => menuLinha(achar(el.dataset.id), x, y),
      aoSoltar(s) { const i = achar(s.el.dataset.id); todas().splice(todas().indexOf(i), 1); todas().splice(posicaoSolta(todas(), s, '.w5-lin'), 0, i); mudar(); } });
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      const v = visiveis(), p = v.findIndex((i) => i.id === sel), passo = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); nova(); } else if (e.key === '/') { e.preventDefault(); campoBusca.focus(); }
      else if (passo && v.length) { e.preventDefault(); const n = v[p < 0 ? 0 : Math.min(v.length - 1, Math.max(0, p + passo))]; selecionar(n.id); linhaDe(n.id)?.scrollIntoView({ block: 'nearest' }); }
      else if (sel && e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); focar(sel); }
      else if (sel && e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); const i = achar(sel); situar(i, i.status === 'concluido' ? 'planejado' : 'concluido'); }
      else if (sel && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); apagar(sel); } else if (e.key === 'Escape') selecionar(null);
    });
    const campoBusca = busca('Buscar', (v) => { filtro.texto = v; render(); });
    const tabelaDados = () => [[...CAMPOS.map(([, r]) => r), 'Situação'], ...uteis().map((i) => [...TEXTOS.map((k) => (k === 'when' ? prazoBR(i) : i[k]).trim()), i.howMuch, SIT[i.status][0]])];
    return {
      render, foco: () => { const v = todas().find((i) => !cheia(i)); if (v) focar(v.id); },
      barra: [campoBusca, bigBtn('plus', 'Ação', () => nova()), det.btn],
      menus: () => ({
        Editar: menuEditar(hist),
        Plano: [{ label: 'Nova ação', shortcut: 'N', action: () => nova() }, { label: 'Duplicar ação', disabled: !sel, action: () => duplicar(achar(sel)) }, { label: 'Apagar ação', shortcut: '⌫', disabled: !sel, action: () => apagar(sel) }, { sep: true },
          { label: 'Ordenar por', submenu: [...CAMPOS, ['status', 'Situação']].map(([k, label]) => ({ label, action: () => ordenar(k) })) }, { label: 'Limpar filtros', disabled: !filtrando(), action: () => { limpar(); render(); } }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => det.abrir() }],
      }),
      exportar: exportarTabela(tabelaDados, () => nomeDoc(ctx), [42, 36, 20, 14, 20, 42, 14, 16]),
      imprimir: () => folha(nomeDoc(ctx), `${hojeExtenso()} · ${plural(uteis().length, 'ação', 'ações')} · Custo do plano: ${moeda(custo(uteis()))}`, '.v{text-align:right;white-space:nowrap}.p{color:var(--c);font-weight:600;white-space:nowrap}.x td{color:#8e8e93}.x td:nth-child(2){text-decoration:line-through}tfoot td{font-weight:700;background:#f5f5f7}',
        `<table><thead><tr><th></th>${CAMPOS.map(([, r]) => `<th>${r}</th>`).join('')}<th>Situação</th></tr></thead><tbody>${uteis().map((i, n) => `<tr${i.status === 'cancelado' ? ' class="x"' : ''}><td>${n + 1}</td><td><b>${escHTML(i.what)}</b></td>${TEXTOS.slice(1).map((k) => `<td class="q">${escHTML(k === 'when' ? prazoBR(i) : i[k])}</td>`).join('')}<td class="v">${i.howMuch ? moeda(i.howMuch) : ''}</td><td class="p" style="--c:${SIT[i.status][1]}">${SIT[i.status][0]}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="7">Total</td><td class="v">${moeda(custo(uteis()))}</td><td></td></tr></tfoot></table>`, true),
    };
  },
};
/** Data gravada como AAAA-MM-DD aparece como dd/mm/aaaa; o resto é texto livre. */
function prazoBR(i) { return /^\d{4}-\d\d-\d\d$/.test(i.when) ? dataBR(i.when) : i.when; }
function cheia(i) { return TEXTOS.some((k) => i[k].trim()) || i.howMuch > 0; }
/** Valor em reais: mostra formatado e, durante a edição, só o número. */
function campoMoeda(valor, aoMudar, ph, classe = '') {
  const mostrar = () => { c.value = valor ? moeda(valor) : ''; }, c = h(`input.w5-moeda${classe}`, { placeholder: ph, inputmode: 'decimal', 'aria-label': 'Quanto' });
  mostrar();
  c.addEventListener('focus', () => { c.value = valor ? String(valor).replace('.', ',') : ''; c.select(); });
  c.addEventListener('input', () => { valor = lerValor(c.value) || 0; aoMudar(valor); });
  c.addEventListener('blur', mostrar);
  return c;
}

const ESTILO_LISTA = `
.qld-viva { display: grid; min-width: 0; } .qld-viva::after { content: attr(data-v) " "; visibility: hidden; white-space: pre-wrap; pointer-events: none; } .qld-viva > textarea, .qld-viva::after { grid-area: 1 / 1; font: inherit; line-height: inherit; letter-spacing: inherit; padding: 4px 6px; margin: 0; border: 0; overflow-wrap: anywhere; min-width: 0; }
.qld-viva > textarea { width: 100%; height: 100%; resize: none; overflow: hidden; background: none; color: inherit; outline: none; border-radius: 6px; } .qld-viva > textarea::placeholder { color: var(--text-3); } .qld-viva > textarea:focus { background: var(--win-bg); box-shadow: 0 0 0 2.5px rgba(var(--accent-rgb), .5); }
.qld-viva.caixa > textarea { background: var(--field-bg); } .qld-viva.caixa > textarea, .qld-viva.caixa::after { padding: 5px 8px; line-height: 1.4; } .qld-viva.caixa > textarea:focus { background: var(--win-bg); }
.qld-filtros { display: flex; align-items: center; gap: 6px; padding: 7px 14px; border-bottom: 1px solid var(--separator); overflow-x: auto; scrollbar-width: none; flex: none; background: var(--win-bg); min-height: 39px; } .qld-filtros::-webkit-scrollbar { display: none; }
.qld-pessoa { border: 0; background: none; padding: 0; flex: none; border-radius: 12px; display: grid; opacity: .85; margin-right: -2px; } .qld-pessoa:hover { opacity: 1; } .qld-pessoa.on { opacity: 1; box-shadow: 0 0 0 2px var(--win-bg), 0 0 0 4px var(--accent); margin: 0 4px 0 2px; } .qld-limpar { border: 0; background: none; color: var(--accent); font-size: 12px; flex: none; }
.qld-sit { display: inline-flex; align-items: center; gap: 6px; height: 22px; padding: 0 9px 0 8px; border: 0; border-radius: 11px; font-size: 11.5px; font-weight: 600; white-space: nowrap; max-width: 100%; color: color-mix(in srgb, var(--c) 56%, var(--pjx-tinta)); background: color-mix(in srgb, var(--c) 15%, transparent); } .qld-sit .pm-dot { width: 7px; height: 7px; } .qld-sit span { overflow: hidden; text-overflow: ellipsis; } .qld-sit:hover, .qld-sit.open { background: color-mix(in srgb, var(--c) 25%, transparent); } .qld-sit.larga { width: 100%; height: 28px; border-radius: 7px; font-size: 13px; }
.qld-medida { display: grid; grid-template-columns: 92px 1fr auto; align-items: center; gap: 8px; font-size: 12px; } .qld-medida span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .qld-medida b { text-align: right; font-weight: 600; min-width: 22px; font-variant-numeric: tabular-nums; }
.qld-gente { display: flex; align-items: center; gap: 8px; font-size: 12.5px; } .qld-gente span { min-width: 0; overflow: hidden; text-overflow: ellipsis; } .qld-gente small { display: block; color: var(--text-2); font-size: 11px; } .qld-gente > b { margin-left: auto; font-weight: 600; } .qld-gente .pjx-av { overflow: visible; }
.qld-fim { display: flex; gap: 8px; padding-top: 14px; } .qld-fim .btn { flex: 1; height: 26px; }
`;

const ESTILO = `
.pm-5w2h .of-inspector { width: 262px; } .w5-conteudo { padding: 14px 16px 40px; }
.w5-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; position: sticky; left: 0; } .w5-stat { border: 0; text-align: left; color: var(--text); font: inherit; position: relative; } .w5-stat b { font-size: 21px; line-height: 26px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .w5-stat span { font-size: 11.5px; color: var(--text-2); display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .w5-stat .pm-progress { position: absolute; right: 14px; top: 16px; width: 34%; } .w5-stat.alerta b { color: #ff3b30; } button.w5-stat:hover { box-shadow: 0 0 0 2px #ff3b30; }
.w5-tab { background: var(--pm-card); border-radius: 12px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 3px rgba(0, 0, 0, .06); min-width: 1054px; }
.w5-cab, .w5-lin, .w5-pe { display: grid; grid-template-columns: 44px minmax(150px, 1.6fr) minmax(136px, 1.4fr) minmax(104px, .8fr) minmax(104px, .5fr) minmax(112px, .6fr) minmax(136px, 1.4fr) 108px 132px 28px; }
.w5-cab { position: sticky; top: -14px; z-index: 3; background: color-mix(in srgb, var(--text) 4%, var(--pm-card)); border-radius: 12px 12px 0 0; border-bottom: 1px solid var(--pm-line); } .w5-cab button { border: 0; background: none; text-align: left; font-size: 11.5px; font-weight: 600; color: var(--text-2); height: 30px; padding: 0 10px; border-radius: 6px; } .w5-cab button:hover, .w5-cab button.open { color: var(--text); background: var(--hover); } .w5-cab [data-k="howMuch"] { text-align: right; }
.w5-corpo { position: relative; } .w5-lin { position: relative; background: var(--pm-card); border-bottom: 1px solid var(--pm-line); line-height: 18px; } .w5-lin:hover { background: color-mix(in srgb, var(--text) 2.5%, var(--pm-card)); } .w5-lin.sel { background: color-mix(in srgb, var(--accent) 9%, var(--pm-card)); }
.w5-cel { padding: 5px 4px; min-width: 0; display: flex; align-items: flex-start; } .w5-cel .qld-viva { flex: 1; } .w5-cel[data-k="what"] { font-weight: 600; } .w5-cel .pjx-av { width: 20px; height: 20px; font-size: 8px; margin: 3px 0 0 4px; } .w5-sit { padding-top: 7px; padding-left: 8px; } .w5-lin > .pm-ib { margin-top: 6px; }
.w5-ok { display: flex; align-items: flex-start; gap: 4px; padding: 9px 0 0 4px; } .w5-alca { width: 14px; height: 18px; display: grid; place-items: center; color: var(--text-3); opacity: 0; } .w5-alca svg { width: 14px; height: 14px; } .w5-lin:hover .w5-alca, .w5-lin.rhover .w5-alca { opacity: 1; } @media (pointer: coarse) { .w5-alca { opacity: .7; } }
.w5-cel[data-k="when"] { position: relative; } .w5-cal { position: absolute; right: 2px; top: 5px; opacity: 0; background: inherit; } .w5-cel:hover .w5-cal, .w5-cel:focus-within .w5-cal, .w5-cel.rhover .w5-cal { opacity: 1; } .w5-cel[data-tom="atrasado"] .qld-viva { color: #ff3b30; font-weight: 600; } .w5-cel[data-tom="hoje"] .qld-viva, .w5-cel[data-tom="breve"] .qld-viva { color: color-mix(in srgb, #ff9500 72%, var(--pjx-tinta)); font-weight: 600; }
.w5-moeda:not(.pm-field) { width: 100%; border: 0; background: none; color: inherit; font: inherit; line-height: 18px; text-align: right; padding: 4px 6px; border-radius: 6px; outline: none; font-variant-numeric: tabular-nums; } .w5-moeda:not(.pm-field):focus { background: var(--win-bg); box-shadow: 0 0 0 2.5px rgba(var(--accent-rgb), .5); } .w5-moeda::placeholder { color: var(--text-3); }
.w5-lin.concluido .w5-cel:not(.w5-sit), .w5-lin.cancelado .w5-cel:not(.w5-sit) { color: var(--text-2); } .w5-lin.cancelado [data-k="what"] textarea { text-decoration: line-through; } .w5-lin.cancelado [data-k="howMuch"] { opacity: .5; }
.w5-add { padding: 8px 14px 8px 52px; border-radius: 0; border-bottom: 1px solid var(--pm-line); } .w5-pe { padding: 9px 0 10px; color: var(--text-2); font-size: 12px; } .w5-pe span { grid-column: 2 / 7; padding-left: 10px; } .w5-pe b { grid-column: 7 / 9; text-align: right; padding-right: 10px; color: var(--text); font-size: 13px; font-variant-numeric: tabular-nums; } .w5-tab .pm-empty { padding: 70px 20px; } .w5-tab .pm-empty .btn { margin-top: 6px; height: 26px; }
.w5-quando { display: flex; gap: 4px; align-items: center; } .w5-quando .qld-viva { flex: 1; }
.w5-mini { position: absolute; inset: 0; background: #fff; padding: 9px 7px; font: 5px/1.3 -apple-system, Helvetica; color: #333; text-align: left; } .w5-mini > div { display: grid; grid-template-columns: 5px 1.6fr 1.3fr 1fr .9fr .9fr 1.4fr .5fr; gap: 3px; padding: 4px 0; border-bottom: .5px solid #e5e5ea; min-height: 14px; } .w5-mini .c { grid-template-columns: 1.6fr 1.3fr 1fr .9fr .9fr 1.4fr .5fr; padding-left: 8px; min-height: 0; } .w5-mini b { color: #8e8e93; font-size: 5px; white-space: nowrap; overflow: hidden; } .w5-mini u { width: 4px; height: 4px; border-radius: 50%; margin-top: 1px; } .w5-mini span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
@container pjx (max-width: 760px) {
  .w5-conteudo { padding: 12px 12px 60px; } .w5-stats { grid-template-columns: 1fr 1fr; gap: 8px; position: static; } .w5-stat { padding: 9px 12px; } .w5-stat b { font-size: 18px; line-height: 23px; } .w5-tab { min-width: 0; background: none; box-shadow: none; } .w5-tab .pm-empty { background: var(--pm-card); border-radius: 12px; } .w5-cab { display: none; }
  .w5-lin { grid-template-columns: 34px 1fr 1fr 30px; border-radius: 12px; border: 0; margin-bottom: 8px; padding: 6px 4px 8px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 3px rgba(0, 0, 0, .06); } .w5-lin.sel { background: var(--pm-card); box-shadow: 0 0 0 2px var(--accent); } .w5-ok { grid-row: 1; padding: 8px 0 0 10px; } .w5-alca { display: none; }
  .w5-cel { grid-column: 2 / 4; padding: 1px 0; } .w5-cel[data-k="what"] { grid-row: 1; font-size: 14.5px; line-height: 20px; padding-top: 3px; } .w5-lin > .pm-ib { grid-row: 1; grid-column: 4; opacity: .6; } .w5-cel[data-k="when"], .w5-cel[data-k="howMuch"] { grid-column: 2; } .w5-cel[data-k="who"], .w5-sit { grid-column: 3; }
  .w5-cel:not([data-k="what"]):not(.w5-sit) { display: block; } .w5-cel:not([data-k="what"]):not(.w5-sit)::before { content: attr(data-r); display: block; font-size: 10.5px; font-weight: 600; color: var(--text-2); padding: 3px 6px 0; } .w5-cel[data-k="who"] .pjx-av, .w5-cal { display: none; } .w5-moeda:not(.pm-field) { text-align: left; } .w5-sit { align-self: end; padding: 4px 0 4px 4px; } .w5-lin:not(.sel) :is(.w5-cel.vazia:not([data-k="what"]), [data-k="why"], [data-k="where"], [data-k="how"]) { display: none; }
  .w5-add { padding: 10px 14px; border: 0; } .w5-pe { display: flex; justify-content: space-between; padding: 4px 6px; }
}
`;
