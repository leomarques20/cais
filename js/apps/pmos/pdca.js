// PDCA — ciclos de melhoria: planejar, executar, verificar e agir.
// Arquivo .pdca do PMOS: lista de { id, title, plan, do, check, act, responsible, startDate, status }.
// Só do Cais, na chave "cais" de cada ciclo: prazo de cada fase, registro do andamento, número da volta e fase em que foi suspenso.
import { h } from '../../util.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { group, escHTML, ico } from '../escritorio/comum.js';
import { IC, areaAuto, arrastavel, avatar, aviso, botaoData, busca, campoPessoa, dataOk, encher, escolherData, estreita, historico, ib, menuEditar, nomeDoc, plural, posicaoSolta, rotuloData, semAcento, somaDias, teclas, tomPrazo, topoDetalhes } from './kanban.js';
import { areaViva, estiloLista, exportarTabela, folha, hojeExtenso, medida, painel, ponto, situacao } from './5w2h.js';

const FASES = [
  { k: 'plan', s: 'planejamento', l: 'P', nome: 'Planejar', sub: 'O problema, a meta e o que fazer', cor: '#007aff', ph: 'Qual é o problema? Qual é a meta? O que será feito, por quem e até quando?' },
  { k: 'do', s: 'execucao', l: 'D', nome: 'Executar', sub: 'O que foi feito, de preferência em teste', cor: '#34c759', ph: 'O que foi feito? O que mudou em relação ao plano?' },
  { k: 'check', s: 'verificacao', l: 'C', nome: 'Verificar', sub: 'O resultado comparado com a meta', cor: '#ff9500', ph: 'Qual foi o resultado? A meta foi alcançada? Que evidência mostra isso?' },
  { k: 'act', s: 'acao', l: 'A', nome: 'Agir', sub: 'Padronizar o que deu certo ou corrigir', cor: '#af52de', ph: 'O que vira padrão? O que precisa mudar na próxima volta?' },
];
const SIT = { ...Object.fromEntries(FASES.map((f) => [f.s, [f.nome, f.cor]])), concluido: ['Concluído', '#248a3d'], suspenso: ['Suspenso', '#8e8e93'] }, ORDEM = Object.keys(SIT);
const ciclo = (title = '', x = {}) => ({ id: novoId('pdca'), title, plan: '', do: '', check: '', act: '', responsible: '', startDate: hojeISO(), status: 'planejamento', ...x });
const M = {
  melhoria: () => [ciclo('Reduzir o tempo de atendimento', { responsible: 'Ana Souza', startDate: somaDias(hojeISO(), -20), status: 'execucao', plan: 'Hoje a espera média é de 40 minutos. Meta: 25 minutos até o fim do mês.\nSeparar os casos simples em um guichê próprio.', do: 'Guichê rápido funcionando há duas semanas, só pela manhã.', cais: { prazos: { do: somaDias(hojeISO(), 4), check: somaDias(hojeISO(), 12) } } })],
  equipe: () => [
    ciclo('Organizar a agenda da semana', { responsible: 'Ana Souza', status: 'planejamento', plan: 'Definir um horário fixo para as prioridades da equipe.' }), ciclo('Diminuir erros no cadastro', { responsible: 'Bruno Lima', startDate: somaDias(hojeISO(), -15), status: 'execucao', plan: 'Meta: menos de 2% de cadastros devolvidos.', do: 'Lista de conferência em uso por duas pessoas.' }),
    ciclo('Padronizar o fechamento do mês', { responsible: 'Ana Souza', startDate: somaDias(hojeISO(), -30), status: 'verificacao', plan: 'Fechar os números até o terceiro dia útil.', do: 'Roteiro testado em novembro.', check: 'Fechado no quarto dia útil, um dia depois da meta.' }),
    ciclo('Registrar lições aprendidas', { responsible: 'Carla Dias', startDate: somaDias(hojeISO(), -60), status: 'concluido', plan: 'Uma página por projeto.', do: 'Três projetos registrados.', check: 'Equipe consultou duas vezes no mês.', act: 'Modelo adotado em todos os projetos.' }),
  ],
};
const feitas = (c) => FASES.filter((f) => c[f.k].trim()).length, aberto = (c) => c.status !== 'concluido', cheio = (c) => !!c.title.trim() || feitas(c) > 0;
/** Roda do PDCA: quatro arcos; o da fase atual vem cheio, os já escritos em tom médio. */
const roda = (c, t = 150, mini = false) => {
  const R = 58, r = 34, p = (a, q) => `${(75 + q * Math.cos(a)).toFixed(1)} ${(75 + q * Math.sin(a)).toFixed(1)}`;
  return `<svg viewBox="0 0 150 150" width="${t}" height="${t}">${FASES.map((f, i) => {
    const a = Math.PI + (i * Math.PI) / 2 + .05, b = a + Math.PI / 2 - .16, m = (a + b) / 2, on = c.status === f.s, ok = c[f.k].trim() || c.status === 'concluido';
    return `<g data-fase="${f.k}"><path d="M${p(a, R)}A${R} ${R} 0 0 1 ${p(b, R)}L${p(b + .13, (R + r) / 2)}L${p(b, r)}A${r} ${r} 0 0 0 ${p(a, r)}L${p(a + .13, (R + r) / 2)}Z" fill="${f.cor}" stroke="${f.cor}" stroke-width="3" stroke-linejoin="round" opacity="${on ? 1 : ok ? .5 : .18}"/>${mini ? '' : `<text x="${(75 + 46.5 * Math.cos(m + .06)).toFixed(1)}" y="${(75 + 46.5 * Math.sin(m + .06) + 6).toFixed(1)}" text-anchor="middle" font-size="17" font-weight="800" fill="${on || ok ? '#fff' : 'var(--text-2)'}">${f.l}</text>`}</g>`;
  }).join('')}</svg>`;
};
const mini = (l) => `<div class="pdc-mini">${roda(l[0] || ciclo(), 96)}${l.length > 1 ? `<div>${l.map((c) => `<span><i style="background:${SIT[c.status][1]}"></i>${escHTML(c.title)}</span>`).join('')}</div>` : ''}</div>`;

export default {
  id: 'pdca', nome: 'PDCA', ext: 'pdca', nomeDoc: 'Ciclos PDCA', largura: 1200, altura: 760,
  vazio: () => [],
  ler(texto) {
    const raw = JSON.parse(texto), l = Array.isArray(raw) ? raw : raw?.items;
    if (!Array.isArray(l)) throw new Error('não é um arquivo PDCA');
    return l.filter((c) => c && typeof c === 'object').map((c) => ({ ...c, id: String(c.id || novoId('pdca')), ...Object.fromEntries(['title', 'plan', 'do', 'check', 'act', 'responsible', 'startDate'].map((k) => [k, String(c[k] ?? '')])), status: SIT[c.status] ? c.status : 'planejamento' }));
  },
  gravar: (e) => e.filter(cheio).map(({ cais, ...c }) => { const u = Object.entries(cais || {}).filter(([, v]) => v && (typeof v !== 'object' || Object.values(v).some(Boolean))); return { ...c, title: c.title.trim() || 'Sem título', ...(u.length ? { cais: Object.fromEntries(u) } : {}) }; }),
  modelos: [{ nome: 'Em branco', preview: mini([]), estado: () => [ciclo()] }, { nome: 'Melhoria', desc: 'Um ciclo em andamento', preview: mini(M.melhoria()), estado: M.melhoria }, { nome: 'Equipe', desc: 'Vários ciclos, um em cada fase', preview: mini(M.equipe()), estado: M.equipe }],

  montar(ctx) {
    estiloLista(ctx.root); estilo('pdca', ESTILO);
    let sel = null, modo = 'ciclo', texto = '';
    const lado = h('aside.pm-side.pdc-lado'), palco = h('div.pm-content.pdc-palco'), cs = () => ctx.estado, achar = (id) => cs().find((c) => c.id === id), atual = () => achar(sel) || null;
    const hist = historico(ctx, () => render()), det = painel(ctx, () => { const c = atual(); return c ? [c.id, ...fichaCiclo(c)] : ['', ...resumo()]; });
    ctx.root.append(h('div.pm-main', lado, palco, det.el));
    const casa = (c) => !texto.trim() || semAcento(`${c.title} ${c.responsible} ${FASES.map((f) => c[f.k]).join(' ')}`).includes(semAcento(texto.trim())), visiveis = () => cs().filter(casa);
    const nomes = () => [...new Set(cs().map((c) => c.responsible.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR')), mudar = (k) => { hist.registrar(k); render(); }, cais = (c, v) => { c.cais = { ...c.cais, ...v }; };
    const faseDe = (c) => FASES.find((f) => f.s === c.status) || (c.status === 'suspenso' && FASES.find((f) => f.s === c.cais?.fase)) || null, prazo = (c) => { const f = faseDe(c); return (f && c.status !== 'suspenso' && dataOk(c.cais?.prazos?.[f.k])) || ''; };

    // ---------------------------------------------------------------- ações
    function abrir(id, m = 'ciclo') { sel = id; modo = m; render(); palco.scrollTop = 0; }
    function novo(x) { const c = ciclo('', x); texto = campoBusca.value = ''; cs().unshift(c); hist.registrar(); abrir(c.id); palco.querySelector('.pdc-titulo textarea')?.focus(); }
    const anotar = (c, t, auto = false) => cais(c, { registro: [...(c.cais?.registro || []), { d: hojeISO(), t, ...(auto ? { auto: true } : {}) }] });
    function situar(c, s) {
      if (c.status === s) return;
      if (s === 'suspenso') cais(c, { fase: c.status === 'concluido' ? 'acao' : c.status });
      anotar(c, s === 'suspenso' ? 'Suspenso' : s === 'concluido' ? 'Ciclo concluído' : c.status === 'suspenso' ? `Retomado em ${SIT[s][0]}` : `Passou para ${SIT[s][0]}`, true); c.status = s; mudar();
    }
    const proxima = (c) => (c.status === 'suspenso' ? c.cais?.fase || FASES[Math.min(3, feitas(c))].s : ORDEM[Math.min(4, ORDEM.indexOf(c.status) + 1)]);
    function girar(c) { // nova volta: o que ficou decidido em Agir vira o ponto de partida do plano
      const v = (c.cais?.volta || 1) + 1, n = ciclo(c.title, { responsible: c.responsible, plan: c.act.trim() ? `Da volta anterior: ${c.act.trim()}` : '', cais: { volta: v } });
      cs().splice(cs().indexOf(c), 0, n); hist.registrar(); abrir(n.id); aviso(ctx.root, `${v}ª volta criada`, 'Desfazer', () => { hist.desfazer(); abrir(c.id); });
    }
    function apagar(id) { const c = achar(id), v = visiveis(), viz = v[v.indexOf(c) + 1] || v[v.indexOf(c) - 1]; cs().splice(cs().indexOf(c), 1); sel = viz?.id || null; mudar(); if (estreita(ctx)) { modo = 'quadro'; det.abrir(false); render(); } if (cheio(c)) aviso(ctx.root, `“${c.title || 'Ciclo'}” apagado`, 'Desfazer', hist.desfazer); }
    function duplicar(c) { const n = { ...JSON.parse(JSON.stringify(c)), id: novoId('pdca'), title: `${c.title} (cópia)` }; cs().splice(cs().indexOf(c) + 1, 0, n); hist.registrar(); abrir(n.id, modo); }
    const menu = (c, x, y) => showMenu([{ label: 'Abrir', action: () => abrir(c.id) }, { label: 'Situação', submenu: Object.entries(SIT).map(([s, [label]]) => ({ label, checked: c.status === s, action: () => situar(c, s) })) }, { label: 'Rodar de novo', disabled: c.status !== 'concluido', action: () => girar(c) }, { sep: true }, { label: 'Duplicar', action: () => duplicar(c) }, { label: 'Apagar', action: () => apagar(c.id) }], x, y);

    // ---------------------------------------------------------------- lista e quadro
    const linha = (c) => h(`div.pdc-lin${c.id === sel ? '.sel' : ''}`, { 'data-id': c.id, role: 'button', onclick: () => abrir(c.id) }, h('span.pdc-rodinha', { html: roda(c, 26, true) }), h('div', h('b', c.title || 'Ciclo sem título'), h('small', [c.cais?.volta > 1 ? `${c.cais.volta}ª volta` : null, c.responsible, prazo(c) ? rotuloData(prazo(c)) : null].filter(Boolean).join(' · ') || `${feitas(c)} de 4 fases escritas`)), prazo(c) && tomPrazo(prazo(c)) === 'atrasado' ? h('i.pdc-atraso', { title: 'Fase atrasada' }) : null);
    function renderLado() { const y = lado.scrollTop; encher(lado, ORDEM.map((s) => [s, visiveis().filter((c) => c.status === s)]).filter(([, l]) => l.length).flatMap(([s, l]) => [h('div.pm-side-head.pdc-gr', ponto(SIT[s][1]), SIT[s][0], h('span', String(l.length))), ...l.map(linha)]), visiveis().length ? null : h('div.of-muted.pdc-nada', cs().length ? 'Nada encontrado' : 'Nenhum ciclo ainda')); lado.scrollTop = y; }
    const cartao = (c) => { const p = prazo(c); return h(`article.pdc-card${c.id === sel ? '.sel' : ''}`, { 'data-id': c.id }, h('b', c.title || 'Ciclo sem título'), h('p', (faseDe(c) && c[faseDe(c).k]) || c.act || c.plan || 'Nada escrito nesta fase'), h('footer', FASES.map((f) => h(`i${c[f.k].trim() ? '.ok' : ''}`, { style: { '--c': f.cor }, title: `${f.nome}: ${c[f.k].trim() ? 'preenchida' : 'em branco'}` }, f.l)), p ? h(`small.${tomPrazo(p) || 'normal'}`, rotuloData(p)) : null, c.responsible.trim() ? avatar(c.responsible) : null)); };
    const quadro = () => h('div.pdc-quadro', ORDEM.map((s) => { const l = visiveis().filter((c) => c.status === s); return h('section.pdc-col', { 'data-s': s }, h('header', ponto(SIT[s][1]), h('b', SIT[s][0]), h('span', String(l.length))), h('div.pdc-itens', { 'data-s': s }, l.map(cartao), h('div.pdc-solte', { 'data-fim': '', hidden: !!l.length }, 'Solte um ciclo aqui'))); }));

    // ---------------------------------------------------------------- ciclo aberto
    function cartaoFase(c, f) {
      const on = c.status === f.s, p = dataOk(c.cais?.prazos?.[f.k]), a = areaViva(c[f.k], (v) => { c[f.k] = v; hist.registrar(`${f.k}:${c.id}`); centro(c); renderLado(); }, { ph: f.ph, rotulo: f.nome, classe: '.pdc-texto' });
      const data = h(`button.pdc-prazo.${(aberto(c) && on && tomPrazo(p)) || 'normal'}`, { title: 'Prazo desta fase', onclick: () => escolherData(data, p, (v) => { cais(c, { prazos: { ...c.cais?.prazos, [f.k]: v } }); mudar(); }) }, h('span', { html: ico(IC.calendario) }), p ? rotuloData(p) : 'Prazo');
      return h(`section.pm-card.pdc-fase${on ? '.on' : ''}`, { 'data-k': f.k, style: { '--c': f.cor }, onclick: (e) => { if (!e.target.closest('button, textarea')) a.campo.focus(); } }, h('header', h('span.pdc-letra', f.l), h('div', h('b', f.nome), h('small', f.sub)), on ? h('span.pdc-atual', 'Fase atual') : null, data), a);
    }
    const centro = (c) => { const r = palco.querySelector('.pdc-roda'); if (r) encher(r, h('div', { html: roda(c) }), h('span', c.cais?.volta > 1 ? `${c.cais.volta}ª` : `${feitas(c)}/4`, h('small', c.cais?.volta > 1 ? 'volta' : 'fases'))); };
    function folhaCiclo(c) {
      const t = areaViva(c.title, (v) => { c.title = v.replace(/\n/g, ' '); hist.registrar(`titulo:${c.id}`); renderLado(); det.render(); }, { ph: 'O que você quer melhorar?', classe: '.pdc-titulo' }), prox = proxima(c), i = dataOk(c.startDate);
      t.campo.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); palco.querySelector('.pdc-texto textarea')?.focus(); } });
      return h('div.pdc-folha', h('button.pdc-volta', { onclick: () => abrir(null, 'quadro'), html: ico(IC.esq) }, 'Ciclos'),
        h('header.pdc-cab', h('div', t, h('div.pdc-meta', situacao(c.status, SIT, (s) => situar(c, s)), c.responsible.trim() ? h('span', avatar(c.responsible), c.responsible) : h('button', { onclick: () => { det.abrir(true); det.el.querySelector('.pjx-campo input')?.focus(); } }, 'Definir responsável'), i ? h('span', `Desde ${dataBR(i)}`) : null)),
          c.status === 'concluido' ? h('button.btn.primary', { onclick: () => girar(c) }, 'Rodar de novo') : h('button.btn.primary', { onclick: () => situar(c, prox) }, c.status === 'suspenso' ? `Retomar em ${SIT[prox][0]}` : prox === 'concluido' ? 'Concluir ciclo' : `Avançar para ${SIT[prox][0]}`)),
        h('div.pdc-grade', FASES.map((f) => cartaoFase(c, f)), h('div.pdc-roda', { onclick: (e) => { const k = e.target.closest('[data-fase]')?.dataset.fase; if (k) palco.querySelector(`.pdc-fase[data-k="${k}"] textarea`)?.focus(); } })));
    }
    function render() {
      const outro = hist.novo(); if (outro) { texto = campoBusca.value = ''; sel = cs()[0]?.id || null; modo = estreita(ctx) && cs().length > 1 ? 'quadro' : 'ciclo'; }
      if (sel && !atual()) sel = cs()[0]?.id || null;
      const c = atual(), y = palco.scrollTop, qx = palco.querySelector('.pdc-quadro')?.scrollLeft || 0;
      btnModo.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === modo)); ctx.root.classList.toggle('pdc-noquadro', modo === 'quadro');
      if (!cs().length) encher(palco, h('div.pm-empty', h('span', { html: roda(ciclo('', { status: '' }), 120) }), h('b', 'Comece um ciclo de melhoria'), h('span', 'Planeje uma mudança pequena, teste, confira o resultado e ajuste.'), h('button.btn.primary', { onclick: () => novo() }, 'Novo ciclo')));
      else if (modo === 'quadro' || !c) encher(palco, quadro()); else { encher(palco, folhaCiclo(c)); centro(c); }
      palco.scrollTop = y; const q = palco.querySelector('.pdc-quadro'); if (q) q.scrollLeft = outro ? (q.querySelector('.pdc-card')?.closest('.pdc-col').offsetLeft || 12) - 12 : qx; renderLado(); det.render();
    }

    // ---------------------------------------------------------------- painel Detalhes
    function fichaCiclo(c) {
      const campoR = (v) => { c.responsible = v; hist.registrar(`resp:${c.id}`); det.quieto(render); }, reg = [...(c.cais?.registro || [])], nota = h('input.pm-field', { placeholder: 'Anotar andamento…' });
      nota.addEventListener('keydown', (e) => { if (e.key === 'Enter' && nota.value.trim()) { anotar(c, nota.value.trim()); mudar(); det.el.querySelector('.pdc-nota input')?.focus(); } });
      return [topoDetalhes('Ciclo', () => det.abrir(false)), areaAuto(c.title, (v) => { c.title = v; hist.registrar(`titulo:${c.id}`); det.quieto(render); }, { ph: 'Título', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }), group('Responsável', campoPessoa(c.responsible, nomes(), campoR)), group('Início', botaoData(dataOk(c.startDate), (v) => { c.startDate = v; mudar(); }, { ph: 'Sem data', feito: true })),
        group('Prazo de cada fase', FASES.map((f) => h('div.pdc-linprazo', h('i', { style: { background: f.cor } }, f.l), botaoData(dataOk(c.cais?.prazos?.[f.k]), (v) => { cais(c, { prazos: { ...c.cais?.prazos, [f.k]: v } }); mudar(); }, { feito: c.status !== f.s })))),
        group('Registro', h('div.pdc-nota', nota), reg.length ? h('div.pdc-reg', [...reg].reverse().map((r) => h(`div${r.auto ? '.auto' : ''}`, h('small', dataBR(r.d)), h('span', r.t), r.auto ? null : ib('x', 'Apagar anotação', () => { cais(c, { registro: reg.filter((x) => x !== r) }); mudar(); }, '.pjx-some')))) : null),
        h('div.qld-fim', h('button.btn', { onclick: () => duplicar(c) }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: () => apagar(c.id) }, 'Apagar'))];
    }
    function resumo() {
      const u = cs().filter(cheio), max = Math.max(1, ...ORDEM.map((s) => u.filter((c) => c.status === s).length)), lac = u.filter((c) => { const f = faseDe(c); return aberto(c) && f && FASES.slice(0, FASES.indexOf(f)).some((x) => !c[x.k].trim()); });
      return [topoDetalhes('Resumo', () => det.abrir(false)), group('Ciclos por fase', ORDEM.map((s) => { const n = u.filter((c) => c.status === s).length; return medida(SIT[s][0], (n / max) * 100, n, SIT[s][1]); })), lac.length ? group('Avançaram com fase em branco', lac.map((c) => h('button.pdc-lac', { onclick: () => abrir(c.id) }, c.title))) : null].filter(Boolean);
    }

    palco.addEventListener('click', (e) => { const c = e.target.closest('.pdc-card'); if (c) { if (estreita(ctx) || sel === c.dataset.id) abrir(c.dataset.id); else { sel = c.dataset.id; render(); } } });
    ctx.root.addEventListener('contextmenu', (e) => { const x = e.target.closest('.pdc-card, .pdc-lin'); if (x) { e.preventDefault(); menu(achar(x.dataset.id), e.clientX, e.clientY); } });
    arrastavel(palco, { item: '.pdc-card', lista: '.pdc-itens', zona: '.pdc-col', classe: 'pm-pdca', rolarX: () => palco.querySelector('.pdc-quadro'), aoSegurar: (el, x, y) => menu(achar(el.dataset.id), x, y),
      aoSoltar(s) { const c = achar(s.el.dataset.id), st = s.lista.dataset.s; cs().splice(cs().indexOf(c), 1); cs().splice(posicaoSolta(cs(), s, '.pdc-card'), 0, c); sel = c.id; if (c.status !== st) situar(c, st); else mudar(); } });
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      const l = ORDEM.flatMap((s) => visiveis().filter((c) => c.status === s)), p = l.findIndex((c) => c.id === sel), passo = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); novo(); } else if (e.key === '/') { e.preventDefault(); campoBusca.focus(); } else if (passo && l[p + passo]) { e.preventDefault(); abrir(l[p + passo].id, modo); lado.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }); }
      else if (sel && e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); abrir(sel); palco.querySelector('.pdc-fase.on textarea, .pdc-titulo textarea')?.focus(); } else if (sel && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); apagar(sel); }
    });
    const campoBusca = busca('Buscar', (v) => { texto = v; if (modo === 'quadro') render(); else renderLado(); }), btnModo = h('div.segmented.pdc-modo', ...[['ciclo', 'Ciclo'], ['quadro', 'Quadro']].map(([m, r]) => h('button', { 'data-m': m, onclick: () => { modo = m; sel ||= cs()[0]?.id || null; render(); } }, r)));
    const tabela = () => [['Ciclo', 'Situação', 'Responsável', 'Início', 'Volta', ...FASES.map((f) => f.nome)], ...cs().filter(cheio).map((c) => [c.title, SIT[c.status][0], c.responsible, dataBR(dataOk(c.startDate)), c.cais?.volta || 1, ...FASES.map((f) => c[f.k])])];
    return {
      render, foco: () => { if (cs().length === 1 && !cs()[0].title) palco.querySelector('.pdc-titulo textarea')?.focus(); },
      barra: [btnModo, campoBusca, bigBtn('plus', 'Ciclo', () => novo()), det.btn],
      menus: () => { const c = atual(); return { Editar: menuEditar(hist), Ciclo: [{ label: 'Novo ciclo', shortcut: 'N', action: () => novo() }, { label: 'Avançar de fase', disabled: !c || !aberto(c), action: () => situar(c, proxima(c)) }, { label: 'Suspender', disabled: !c || c.status === 'suspenso', action: () => situar(c, 'suspenso') }, { label: 'Rodar de novo', disabled: c?.status !== 'concluido', action: () => girar(c) }, { sep: true }, { label: 'Duplicar', disabled: !c, action: () => duplicar(c) }, { label: 'Apagar', shortcut: '⌫', disabled: !c, action: () => apagar(c.id) }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => det.abrir() }] }; },
      exportar: exportarTabela(tabela, () => nomeDoc(ctx), [36, 14, 20, 12, 7, 48, 48, 48, 48]),
      imprimir: () => folha(nomeDoc(ctx), `${hojeExtenso()} · ${plural(cs().filter(cheio).length, 'ciclo', 'ciclos')}`, '.c{break-inside:avoid;margin:0 0 18px}h2{font-size:13pt;margin:0}.c>small{color:#6e6e73}.g{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:7px}.f{border:1px solid #d1d1d6;border-top:4px solid var(--c);border-radius:7px;padding:8px 11px;min-height:2.6cm;white-space:pre-wrap}.f b{display:block;color:var(--c);margin-bottom:3px}.f:nth-child(3){order:4}.f:nth-child(4){order:3}.f:nth-child(1){order:1}.f:nth-child(2){order:2}',
        cs().filter(cheio).map((c) => `<div class="c"><h2>${escHTML(c.title)}</h2><small>${[SIT[c.status][0], c.cais?.volta > 1 ? `${c.cais.volta}ª volta` : '', c.responsible, dataOk(c.startDate) ? `desde ${dataBR(dataOk(c.startDate))}` : ''].filter(Boolean).map(escHTML).join(' · ')}</small><div class="g">${FASES.map((f) => `<div class="f" style="--c:${f.cor}"><b>${f.l} · ${f.nome}</b>${escHTML(c[f.k])}</div>`).join('')}</div></div>`).join('')),
    };
  },
};

const ESTILO = `
.pm-pdca .of-inspector { width: 268px; } .pdc-modo { margin-right: 10px; flex: none; } .pdc-modo button { height: 24px; } #os[data-theme="dark"] .pdc-modo button.on { background: #636366; } .pdc-lado { width: 250px; } .pdc-noquadro .pdc-lado { display: none; } .pdc-gr { display: flex; align-items: center; gap: 6px; } .pdc-gr .pm-dot { width: 7px; height: 7px; } .pdc-gr span { margin-left: auto; font-weight: 500; } .pdc-nada { padding: 14px 10px; }
.pdc-lin { display: flex; align-items: center; gap: 9px; padding: 6px 8px; border-radius: 8px; } .pdc-lin:hover { background: var(--hover); } .pdc-lin.sel { background: var(--selected); } .pdc-lin div { min-width: 0; flex: 1; } .pdc-lin b { font-weight: 550; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; line-height: 17px; } .pdc-lin small { color: var(--text-2); font-size: 11.5px; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pdc-rodinha { display: grid; flex: none; } .pdc-atraso { width: 8px; height: 8px; border-radius: 50%; background: #ff3b30; flex: none; }
.pdc-palco { padding: 18px 22px 40px; } .pdc-folha { max-width: 1060px; margin: 0 auto; } .pdc-volta { display: none; } .pdc-cab { display: flex; align-items: flex-start; gap: 16px; margin-bottom: 16px; } .pdc-cab > div { flex: 1; min-width: 0; } .pdc-cab .btn { height: 28px; padding: 0 14px; flex: none; margin-top: 3px; } .pdc-titulo { font-size: 22px; line-height: 29px; font-weight: 700; letter-spacing: -.012em; margin-left: -6px; } .pdc-titulo > textarea, .pdc-titulo::after { padding: 2px 6px; } .pdc-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 5px; color: var(--text-2); font-size: 12.5px; } .pdc-meta > span { display: inline-flex; align-items: center; gap: 6px; } .pdc-meta .pjx-av { width: 20px; height: 20px; font-size: 8px; } .pdc-meta > button:not(.qld-sit) { border: 0; background: none; color: var(--accent); padding: 0; font-size: 12.5px; }
.pdc-grade { display: grid; grid-template-columns: 1fr 1fr; grid-template-areas: "p d" "a c"; gap: 16px; position: relative; } .pdc-fase { border-top: 4px solid var(--c); min-height: 232px; display: flex; flex-direction: column; padding: 12px 14px; cursor: text; } .pdc-fase[data-k="plan"] { grid-area: p; padding-bottom: 74px; } .pdc-fase[data-k="do"] { grid-area: d; padding-bottom: 74px; } .pdc-fase[data-k="check"] { grid-area: c; padding-top: 74px; } .pdc-fase[data-k="act"] { grid-area: a; padding-top: 74px; } .pdc-fase[data-k="check"] header, .pdc-fase[data-k="act"] header { margin-top: -62px; } .pdc-fase[data-k="act"], .pdc-fase[data-k="plan"] { padding-right: 20px; } .pdc-fase[data-k="check"] .pdc-texto, .pdc-fase[data-k="act"] .pdc-texto { margin-top: 16px; } .pdc-fase[data-k="check"] header { padding-left: 80px; } .pdc-fase[data-k="act"] header { padding-right: 70px; } .pdc-fase.on { box-shadow: 0 0 0 2px color-mix(in srgb, var(--c) 55%, transparent), 0 4px 14px rgba(0, 0, 0, .08); }
.pdc-fase header { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; cursor: default; } .pdc-fase header > div { flex: 1; min-width: 0; } .pdc-fase header b { display: block; font-size: 14px; } .pdc-fase header small { display: block; color: var(--text-2); font-size: 11.5px; line-height: 15px; } .pdc-letra { width: 28px; height: 28px; border-radius: 8px; background: var(--c); color: #fff; font-weight: 800; font-size: 15px; display: grid; place-items: center; flex: none; } .pdc-atual { font-size: 11px; font-weight: 650; color: color-mix(in srgb, var(--c) 62%, var(--pjx-tinta)); background: color-mix(in srgb, var(--c) 15%, transparent); border-radius: 9px; padding: 2px 8px; white-space: nowrap; } .pdc-texto { line-height: 19px; margin: 0 -4px; user-select: text; }
.pdc-prazo { border: 0; background: none; color: var(--text-2); font-size: 11.5px; display: inline-flex; align-items: center; gap: 4px; padding: 3px 6px; border-radius: 6px; white-space: nowrap; flex: none; } .pdc-prazo:hover, .pdc-prazo.open { background: var(--hover); } .pdc-prazo span { display: grid; } .pdc-prazo svg { width: 13px; height: 13px; } .pdc-prazo.atrasado { color: #ff3b30; font-weight: 650; } .pdc-prazo.hoje, .pdc-prazo.breve { color: color-mix(in srgb, #ff9500 72%, var(--pjx-tinta)); font-weight: 600; }
.pdc-roda { position: absolute; left: 50%; top: 50%; width: 158px; height: 158px; transform: translate(-50%, -50%); border-radius: 50%; background: var(--pm-card-2); display: grid; place-items: center; } .pdc-roda > div { grid-area: 1 / 1; display: grid; } .pdc-roda [data-fase] { cursor: pointer; } .pdc-roda > span { grid-area: 1 / 1; text-align: center; font-size: 17px; font-weight: 700; line-height: 18px; pointer-events: none; } .pdc-roda small { display: block; font-size: 10.5px; font-weight: 500; color: var(--text-2); line-height: 12px; }
.pdc-quadro { position: relative; display: flex; gap: 12px; align-items: flex-start; overflow-x: auto; margin: -4px -22px; padding: 0 22px 14px; min-height: 100%; } .pdc-col { width: 226px; flex: 1 0 206px; max-width: 290px; border-radius: 13px; background: color-mix(in srgb, var(--text) 5%, var(--pm-card-2)); } .pdc-col.pjx-alvo { background: color-mix(in srgb, var(--accent) 12%, var(--pm-card-2)); } .pdc-col header { display: flex; align-items: center; gap: 8px; padding: 10px 13px 7px; } .pdc-col header span { color: var(--text-2); font-size: 12px; } .pdc-col header b { font-weight: 650; } .pdc-itens { display: flex; flex-direction: column; gap: 8px; padding: 2px 8px 10px; position: relative; min-height: 70px; } .pdc-solte { border: 1.5px dashed var(--pm-line); border-radius: 10px; color: var(--text-2); font-size: 12px; text-align: center; padding: 16px 8px; } .pdc-solte[hidden], .pjx-vaga ~ .pdc-solte { display: none; }
.pdc-card { background: var(--pm-card); border-radius: 10px; padding: 10px 11px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .07); -webkit-touch-callout: none; } .pdc-card.sel { box-shadow: 0 0 0 2px var(--accent); } .pdc-card b { font-weight: 600; line-height: 17.5px; display: block; } .pdc-card p { margin: 4px 0 8px; font-size: 12px; line-height: 16px; color: var(--text-2); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .pdc-card footer { display: flex; align-items: center; gap: 4px; } .pdc-card footer i { width: 17px; height: 17px; border-radius: 5px; display: grid; place-items: center; font: 800 9.5px var(--font); color: var(--text-2); background: var(--field-bg); } .pdc-card footer .ok { background: var(--c); color: #fff; } .pdc-card footer small { margin-left: 5px; color: var(--text-2); } .pdc-card footer .atrasado { color: #ff3b30; font-weight: 650; } .pdc-card .pjx-av { margin-left: auto; width: 20px; height: 20px; font-size: 8px; }
.pdc-linprazo { display: flex; align-items: center; gap: 8px; } .pdc-linprazo > i { width: 20px; height: 20px; border-radius: 6px; color: #fff; font: 800 11px var(--font); display: grid; place-items: center; flex: none; } .pdc-reg { display: flex; flex-direction: column; gap: 6px; } .pdc-reg > div { position: relative; padding-left: 12px; border-left: 2px solid var(--accent); font-size: 12.5px; } .pdc-reg .auto { border-color: var(--separator); color: var(--text-2); } .pdc-reg small { display: block; color: var(--text-2); font-size: 11px; } .pdc-reg .pm-ib { position: absolute; right: -4px; top: 2px; } .pdc-lac { border: 0; background: none; color: var(--text); text-align: left; padding: 3px 6px; margin: 0 -6px; border-radius: 6px; font-size: 12.5px; } .pdc-lac:hover { background: var(--hover); } .pdc-palco .pm-empty { padding: 80px 20px; } .pdc-palco .pm-empty svg { width: 120px; height: 120px; opacity: 1; } .pdc-palco .pm-empty .btn { height: 26px; margin-top: 6px; }
.pdc-mini { position: absolute; inset: 0; background: #f5f5f7; display: grid; place-items: center; align-content: center; gap: 4px; --text-2: #8e8e93; } .pdc-mini > div { font: 7px/1.3 -apple-system, Helvetica; color: #333; text-align: left; width: 84%; display: grid; grid-template-columns: 1fr 1fr; gap: 2px 6px; } .pdc-mini span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .pdc-mini i { display: inline-block; width: 5px; height: 5px; border-radius: 50%; margin-right: 3px; }
@container pjx (max-width: 900px) { .pdc-lado { display: none; } .pdc-volta { display: inline-flex; align-items: center; gap: 2px; border: 0; background: none; color: var(--accent); font-size: 14px; padding: 0; margin: -4px 0 8px -6px; } .pdc-volta svg { width: 18px; height: 18px; } }
@container pjx (max-width: 700px) { .pdc-palco { padding: 14px 12px 60px; } .pdc-cab { flex-direction: column; gap: 10px; } .pdc-cab > div { width: 100%; } .pdc-cab .btn { width: 100%; height: 34px; } .pdc-grade { grid-template: none; display: flex; flex-direction: column; gap: 12px; } .pdc-roda { position: static; transform: none; order: -1; margin: 0 auto -4px; } .pdc-fase { min-height: 0; padding: 12px 14px !important; } .pdc-fase header { margin-top: 0 !important; padding: 0 !important; flex-wrap: wrap; } .pdc-fase .pdc-texto { margin-top: 2px !important; } .pdc-texto > textarea { min-height: 62px; } .pdc-quadro { margin: 0 -12px; padding: 0 12px 14px; } .pdc-col { flex: none; width: min(270px, 78vw); } }
@media (max-width: 760px) { .pdc-modo { margin-right: 4px; } .pdc-modo button { padding: 0 8px; } .titlebar:has(.pdc-modo) .pjx-busca { display: none; } }
`;
