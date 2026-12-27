import { h, onContext } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs } from '../../vfs.js';
import { appData } from '../../store.js';
import { launch } from '../../core.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { group, select, escHTML, ico, semExt } from '../escritorio/comum.js';
import { IC, areaAuto, arrastavel, aviso, baixarCSV, busca, encher, estiloComum, estreita, focarTexto, historico, ib, menuEditar, nomeDoc, plural, posicaoSolta, salvarSozinho, segmentos, semAcento, teclas, textoEditavel, topoDetalhes } from './kanban.js';
import { IMPRESSO, abrirUltimo, arquivosDe, barras, campo, colunas, estiloEdu, folha, folhaAberta, linhaCampo, lista, mostrarEm, navegar, num, numero, objeto, remedir, vazio } from './frequencia.js';

const TIPOS = {
  school: { name: 'Escola', period: 'Bimestre', area: 'Disciplina', unit: 'Unidade', topic: 'Conteúdo' }, university: { name: 'Faculdade', period: 'Semestre', area: 'Área', unit: 'Disciplina', topic: 'Tópico' },
  church: { name: 'Igreja', period: 'Trimestre', area: 'Eixo Temático', unit: 'Módulo', topic: 'Lição' }, corporate: { name: 'Corporativo', period: 'Período', area: 'Trilha', unit: 'Módulo', topic: 'Tópico' },
  custom: { name: 'Personalizado', period: 'Período', area: 'Área', unit: 'Unidade', topic: 'Tópico' },
};
const SIT = { planned: ['Planejado', '#8e8e93'], active: ['Em andamento', '#ff9500'], done: ['Concluído', '#34c759'] }, CICLO = Object.keys(SIT);
const ICB = {
  arvore: '<path d="M4 4.5h6M4 4.5v10.5h4M4 9.8h4M11 9.8h5.5M11 15h5.5"/>', periodos: IC.quadro, resumo: '<path d="M4 16V10M8.2 16V5M12.4 16v-4.5M16.6 16V7.5"/>', base: '<path d="m10 3.5 7 3.4-7 3.4-7-3.4zM3 10.3l7 3.4 7-3.4M3 13.6l7 3.4 7-3.4"/>',
  habilidades: '<path d="M10 3.2 15.6 5.4v4.2c0 3.6-2.4 5.9-5.6 7.2-3.2-1.3-5.6-3.6-5.6-7.2V5.4z"/><path d="m7.6 9.9 1.7 1.7 3.2-3.5"/>',
};
/** "Lição" → "Lições", "Eixo Temático" → "Eixos Temáticos". */
const varios = (s) => s.split(' ').map((p) => p.replace(/ão$/, 'õe').replace(/m$/, 'n').replace(/([rz])$/, '$1e').replace(/l$/, 'i') + (/s$/.test(p) ? '' : 's')).join(' ');
const femin = (s) => /(a|dade|ção|são)$/.test(semAcento(s.split(' ')[0]).replace(/cao$/, 'ção').replace(/sao$/, 'são')) && !/(ema|ama)$/.test(semAcento(s.split(' ')[0]));
const minus = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const horas = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; }, hTxt = (n) => `${num(n, 2)} h`;
const codigos = (t) => String(t?.skills || '').split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
const BNCC = /\(?\b(E[FIM]\d{2}[A-Z]{2,3}\d{2,3}[A-Z]?|EM\d{2}[A-Z]{3}\d{3})\b\)?/g;
/** "Ciclo das rochas EF06CI12 4h": separa habilidades e carga horária do título. */
function lerTitulo(s) {
  const skills = [...s.matchAll(BNCC)].map((m) => m[1]);
  let t = s.replace(BNCC, ' ').replace(/\s{2,}/g, ' ').trim();
  const m = /(?:\s*[-–(,]\s*|\s+)(\d{1,3}(?:[.,]\d{1,2})?)\s?h(?:oras?)?\)?$/i.exec(t); if (m && m.index) t = t.slice(0, m.index);
  return { title: t.replace(/[\s:;,–-]+$/, ''), skills: skills.join(', '), hours: m && m.index ? m[1].replace(',', '.') : '' };
}
const topico = (s = '', x = {}) => { const r = lerTitulo(s); return { id: novoId('t'), title: r.title, description: '', hours: r.hours, skills: r.skills, resources: '', status: 'planned', ...x }; };
const unidade = (name = '', topics = [], x = {}) => ({ id: novoId('u'), name, topics, description: '', hours: '', ...x }), area = (name = '', units = [], x = {}) => ({ id: novoId('a'), name, units, description: '', hours: '', ...x });

/** Texto com recuo, numeração (1, 1.1, 1.1.1) ou títulos (#, ##) → áreas. Com um ou dois níveis, o que falta em cima ganha um nome genérico. */
export function lerEstrutura(texto, L) {
  const linhas = texto.replace(/\t/g, '    ').split(/\r?\n/).filter((l) => l.trim()).map((l) => {
    const n = /^\s*(\d{1,2}(?:\.\d{1,2})*)[.)]?\s+(?=\S)/.exec(l), t = /^\s*(#{1,4})\s+/.exec(l), m = /^\s*[-*•–]\s+/.exec(l);
    return { num: n ? n[1].split('.').length : 0, tit: t ? t[1].length : 0, recuo: /^ */.exec(l)[0].length, texto: l.slice((n || t || m)?.[0].length || 0).trim() };
  });
  if (!linhas.length) return [];
  const porNum = linhas.some((l) => l.num > 1), porTit = !porNum && linhas.some((l) => l.tit), recuos = [...new Set(linhas.map((l) => l.recuo))].sort((a, b) => a - b);
  const nivel = (l) => (porNum ? l.num || 9 : porTit ? l.tit || 9 : recuos.indexOf(l.recuo) + 1), niveis = [...new Set(linhas.map(nivel))].sort((a, b) => a - b), fundo = Math.min(3, niveis.length), out = [];
  for (const l of linhas) {
    const n = 3 - fundo + Math.min(fundo, niveis.indexOf(nivel(l)) + 1); // o nível mais fundo é sempre o conteúdo
    if (n === 1) { const r = lerTitulo(l.texto); out.push(area(r.title, [], { hours: r.hours })); continue; }
    if (!out.length) out.push(area(L.area));
    const us = out[out.length - 1].units;
    if (n === 2) { us.push(unidade(lerTitulo(l.texto).title)); continue; }
    if (!us.length) us.push(unidade(L.unit));
    us[us.length - 1].topics.push(topico(l.texto));
  }
  return out;
}

const MODELO = {
  school: [['Ciências', '80', [['Terra e universo', 1, ['Ciclo das rochas EF06CI12 4h', 'Formação do solo EF06CI11 3h', 'Forma e movimentos da Terra EF06CI13 5h']], ['Vida e evolução', 2, ['Célula como unidade da vida EF06CI05 4h', 'Níveis de organização EF06CI06 3h', 'Sistema nervoso EF06CI07 4h']], ['Matéria e energia', 3, ['Misturas EF06CI01 3h', 'Separação de materiais EF06CI03 4h']]]]],
  university: [['Gestão', '120', [['Gestão de Projetos', 1, ['Ciclo de vida 8h', 'Escopo e cronograma 12h', 'Riscos 8h']], ['Métodos Ágeis', 2, ['Scrum 8h', 'Kanban 6h', 'Métricas de fluxo 6h']]]]],
  corporate: [['Integração', '8', [['Primeira semana', 1, ['Boas-vindas e apresentação 1h', 'Ferramentas de trabalho 2h', 'Segurança da informação 1h']], ['Primeiro mês', 1, ['Processos da área 2h', 'Conversa de acompanhamento 1h']]]]],
};
const montarModelo = (tipo) => () => { const e = def.vazio(); e.template = tipo; e.labels = { ...TIPOS[tipo] }; e.areas = (MODELO[tipo] || []).map(([n, hours, us]) => area(n, us.map(([u, p, ts]) => unidade(u, ts.map((t) => topico(t)), { cais: { periodo: p } })), { hours })); return e; };
const mini = (tipo) => `<div class="cur-mini">${(MODELO[tipo] || []).map(([a, , us]) => `<b class="a">${a}</b>${us.slice(0, 2).map(([u, , ts]) => `<b class="u">${u}</b>${ts.slice(0, 3).map((t) => `<i>${lerTitulo(t).title}</i>`).join('')}`).join('')}`).join('')}</div>`;

const def = {
  id: 'base-curricular', nome: 'Base Curricular', ext: 'curriculum', nomeDoc: 'Nova Base Curricular', largura: 1100, altura: 730,
  vazio: () => ({ template: 'school', labels: { ...TIPOS.school }, areas: [], settings: { institution: '', context: '', year: hojeISO().slice(0, 4), responsible: '', notes: '' } }),
  ler(texto) {
    const r = JSON.parse(texto);
    if (!r || typeof r !== 'object' || Array.isArray(r) || !('areas' in r || 'labels' in r || 'template' in r)) throw new Error('não é um arquivo da Base Curricular');
    const nos = (l, p, campoNome, f) => lista(l).filter((x) => x && typeof x === 'object').map((x) => ({ ...x, id: String(x.id ?? novoId(p)), [campoNome]: String(x[campoNome] ?? ''), ...f(x) })), template = TIPOS[r.template] ? r.template : 'school';
    return { ...r, template, labels: { ...TIPOS[template], ...objeto(r.labels) }, areas: nos(r.areas, 'a', 'name', (a) => ({ units: nos(a.units, 'u', 'name', (u) => ({ topics: nos(u.topics, 't', 'title', (t) => ({ status: SIT[t.status] ? t.status : 'planned' })) })) })), settings: { ...def.vazio().settings, ...objeto(r.settings) } };
  },
  gravar: (e) => ({ ...e, areas: e.areas.filter((a) => a.name.trim() || a.units.length).map((a) => ({ ...a, units: a.units.filter((u) => u.name.trim() || u.topics.length).map((u) => ({ ...u, topics: u.topics.filter((t) => t.title.trim()) })) })) }),
  modelos: [
    { nome: 'Em branco', desc: 'Disciplina, unidade e conteúdo', preview: mini(''), estado: () => def.vazio() }, { nome: 'Escola', desc: 'Com habilidades da BNCC', preview: mini('school'), estado: montarModelo('school') },
    { nome: 'Faculdade', desc: 'Área, disciplina e tópico', preview: mini('university'), estado: montarModelo('university') }, { nome: 'Corporativo', desc: 'Trilha, módulo e tópico', preview: mini('corporate'), estado: montarModelo('corporate') },
  ],

  montar(ctx) {
    estiloComum(ctx.root); estiloEdu(ctx.root); estilo('base-curricular', ESTILO); salvarSozinho(ctx, 'base-curricular');
    const VISOES = { estrutura: ['Estrutura', ICB.arvore], periodos: ['Períodos', ICB.periodos], habilidades: ['Habilidades', ICB.habilidades], resumo: ['Resumo', ICB.resumo] };
    let visao = VISOES[appData.get('base-curricular.visao')] ? appData.get('base-curricular.visao') : 'estrutura', sel = null, texto = '', foco = '', parado = false, dadas = new Map();
    const fechados = new Set(), corpo = h('div.pm-content.cur-corpo'), inspetor = remedir(h('aside.of-inspector'));
    const hist = historico(ctx, () => render()), e = () => ctx.estado, L = () => e().labels, as = () => e().areas, nPeriodos = () => Math.max(1, ...as().flatMap((a) => a.units.map((u) => u.cais?.periodo || 0)), e().settings.cais?.periodos || (e().template === 'university' ? 8 : 4));
    const mudar = (k) => { hist.registrar(k); render(); }, ir = (v) => { visao = v; appData.set('base-curricular.visao', v); render(); corpo.scrollTop = 0; };
    const novoR = (k) => `${femin(L()[k]) ? 'Nova' : 'Novo'} ${minus(L()[k])}`, conta = (n, k) => `${n} ${minus(n === 1 ? L()[k] : varios(L()[k]))}`;
    const nav = navegar(ctx, def, { visoes: VISOES, ir, rotulo: 'Bases', novo: 'Nova base', extra: () => (as().length > 1 ? h('div', h('div.pm-side-head', varios(L().area)), [null, ...as()].map((a) => { const c = a && contas(a); return h(`div.pm-side-item.cur-filtro${foco === (a?.id || '') && visao === 'estrutura' ? '.on' : ''}`, { role: 'button', onclick: () => { foco = a?.id || ''; ir('estrutura'); } }, h('span', a ? a.name || novoR('area') : 'Tudo'), c?.total ? h('span.pm-count', `${c.pct}%`) : null); })) : null) });
    ctx.root.append(nav.fichas, h('div.pm-main', nav.lado, corpo, inspetor));

    const tops = (x) => (x.topics ? x.topics : x.units.flatMap((u) => u.topics)), todos = () => as().flatMap((a) => a.units.flatMap((u) => u.topics.map((t) => ({ a, u, t }))));
    function contas(x) { const l = Array.isArray(x) ? x : tops(x), feitos = l.filter((t) => t.status === 'done').length, hs = l.reduce((s, t) => s + horas(t.hours), 0); return { total: l.length, feitos, hs, hf: l.reduce((s, t) => s + (t.status === 'done' ? horas(t.hours) : 0), 0), pct: l.length ? Math.round((feitos / l.length) * 100) : 0 }; }
    /** Onde está o item: { tipo, no, l (lista que o contém), i, a, u } */
    function onde(id) {
      for (const [i, a] of as().entries()) {
        if (a.id === id) return { tipo: 'area', no: a, l: as(), i, a };
        for (const [j, u] of a.units.entries()) { if (u.id === id) return { tipo: 'unit', no: u, l: a.units, i: j, a, u }; const k = u.topics.findIndex((t) => t.id === id); if (k >= 0) return { tipo: 'topic', no: u.topics[k], l: u.topics, i: k, a, u }; }
      }
      return null;
    }
    const nomeDe = (p) => (p.tipo === 'topic' ? p.no.title : p.no.name), leve = (p) => !tops({ units: [], ...(p.tipo === 'topic' ? { topics: [] } : p.no) }).length && !(p.tipo === 'area' && p.no.units.length) && !p.no.description && !p.no.resources;

    // Aulas do Diário de Classe que vieram desta base: mostra em que dia cada conteúdo foi dado.
    async function lerDiarios() {
      const m = new Map();
      for (const n of await arquivosDe('cjournal')) { try { for (const x of lista(JSON.parse(await n.blob.text()).entries)) if (x.cais?.topico) m.set(x.cais.topico, [...(m.get(x.cais.topico) || []), { dia: x.date, path: n.path }]); } catch { /* arquivo inválido */ } }
      dadas = m; if (ctx.root.isConnected) renderInspetor();
    }
    let espera = 0;
    const parar = vfs.on('change', () => { clearTimeout(espera); espera = setTimeout(lerDiarios, 400); }), sair = wm.on('close', (w) => { if (w === ctx.win) { parar(); sair(); clearTimeout(espera); } });
    lerDiarios();

    // ---------------------------------------------------------------- ações
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDetalhes.classList.toggle('on', on); renderInspetor(); }
    function selecionar(id, abrir) { sel = id; corpo.querySelectorAll('[data-id]').forEach((x) => x.classList.toggle('sel', x.dataset.id === id)); if (abrir && !ctx.root.classList.contains('ins-on')) detalhes(true); else renderInspetor(); }
    const txtDe = (id) => corpo.querySelector(`[data-id="${CSS.escape(id)}"] > .cur-linha .cur-txt`);
    function escrever(id) { sel = id; if (visao !== 'estrutura') visao = 'estrutura'; texto = campoBusca.value = ''; render(); const c = txtDe(id); focarTexto(c); mostrarEm(corpo, c, [20, -999, 60, -999]); }
    function criar(tipo, onde1 = null) {
      const no = tipo === 'area' ? area() : tipo === 'unit' ? unidade() : topico(), p = onde1 || (sel && onde(sel));
      if (tipo === 'area') as().splice(p?.a ? as().indexOf(p.a) + 1 : as().length, 0, no);
      else {
        if (!as().length) as().push(area(L().area));
        const a = p?.a || as().find((x) => x.id === foco) || as()[as().length - 1];
        if (tipo === 'unit') a.units.splice(p?.u ? a.units.indexOf(p.u) + 1 : a.units.length, 0, no);
        else { if (!a.units.length) a.units.push(unidade(L().unit)); const u = p?.u || a.units[a.units.length - 1]; u.topics.splice(p?.tipo === 'topic' ? p.i + 1 : u.topics.length, 0, no); fechados.delete(u.id); }
        fechados.delete(a.id);
      }
      hist.registrar(); escrever(no.id);
    }
    /** Enter: a linha nova aparece logo abaixo. Num item vazio, sobe um nível. */
    function abaixo(id) {
      const p = onde(id); if (!p) return;
      if (!nomeDe(p).trim()) { if (p.tipo !== 'area') nivel(id, -1); return; }
      const filho = p.tipo === 'area' ? unidade() : topico();
      if (p.tipo === 'topic' || fechados.has(id)) { const n = p.tipo === 'topic' ? topico() : p.tipo === 'unit' ? unidade() : area(); p.l.splice(p.i + 1, 0, n); hist.registrar(); return void escrever(n.id); }
      (p.tipo === 'area' ? p.no.units : p.no.topics).unshift(filho); hist.registrar(); escrever(filho.id);
    }
    /** Tab desce um nível e ⇧Tab sobe, quando o item não tem outros dentro dele. */
    function nivel(id, n) {
      const p = onde(id), { no, tipo } = p; let novo = null;
      if (n < 0 && tipo === 'topic') { p.a.units.splice(p.a.units.indexOf(p.u) + 1, 0, novo = unidade(no.title, [], { id: no.id, description: no.description || '' })); }
      else if (n < 0 && tipo === 'unit' && !no.topics.length) as().splice(as().indexOf(p.a) + 1, 0, novo = area(no.name, [], { id: no.id, description: no.description || '' }));
      else if (n > 0 && tipo === 'unit' && p.i && !no.topics.length) { p.l[p.i - 1].topics.push(novo = topico(no.name, { id: no.id, description: no.description || '' })); fechados.delete(p.l[p.i - 1].id); }
      else if (n > 0 && tipo === 'area' && p.i && !no.units.length) { p.l[p.i - 1].units.push(novo = unidade(no.name, [], { id: no.id, description: no.description || '' })); fechados.delete(p.l[p.i - 1].id); }
      if (!novo) return;
      p.l.splice(p.l.findIndex((x) => x === no), 1); hist.registrar(); escrever(id);
    }
    function mover(id, n) {
      const p = onde(id), j = p.i + n, pais = p.tipo === 'topic' ? as().flatMap((a) => a.units) : p.tipo === 'unit' ? as() : [], pai = pais[pais.indexOf(p.tipo === 'topic' ? p.u : p.a) + n];
      if (j >= 0 && j < p.l.length) { p.l.splice(p.i, 1); p.l.splice(j, 0, p.no); } else if (pai) { p.l.splice(p.i, 1); (pai.topics || pai.units).splice(n < 0 ? (pai.topics || pai.units).length : 0, 0, p.no); fechados.delete(pai.id); } else return;
      const digitando = document.activeElement?.isContentEditable; mudar(); if (digitando) focarTexto(txtDe(id));
    }
    function apagar(id, quieto) {
      const p = onde(id); if (!p) return;
      const ids = [...corpo.querySelectorAll('.cur-txt')].map((x) => x.closest('[data-id]').dataset.id), viz = ids[ids.indexOf(id) - 1];
      p.l.splice(p.i, 1); if (sel === id) sel = null; if (foco === id) foco = ''; mudar();
      if (quieto) { if (viz) focarTexto(txtDe(viz)); } else if (nomeDe(p).trim()) { const n = p.tipo === 'topic' ? 0 : tops(p.no).length; aviso(ctx.root, `“${nomeDe(p)}” ${femin(L()[p.tipo]) ? 'apagada' : 'apagado'}${n ? `, com ${conta(n, 'topic')}` : ''}`, 'Desfazer', hist.desfazer); if (estreita(ctx)) detalhes(false); }
    }
    function duplicar(id) {
      const p = onde(id), novoNo = (x) => ({ ...x, id: novoId(x.units ? 'a' : x.topics ? 'u' : 't'), ...(x.units ? { units: x.units.map(novoNo) } : {}), ...(x.topics ? { topics: x.topics.map(novoNo) } : {}), ...(x.status ? { status: 'planned' } : {}) }), n = novoNo(JSON.parse(JSON.stringify(p.no)));
      p.l.splice(p.i + 1, 0, n); sel = n.id; mudar();
    }
    const situar = (id, s) => { const p = onde(id); (p.tipo === 'topic' ? [p.no] : tops(p.no)).forEach((t) => { t.status = s; }); mudar(); };
    const rotPeriodo = (n) => `${n}º ${minus(L().period)}`, porPeriodo = (u, n) => { u.cais = { ...u.cais, periodo: n || undefined }; mudar(); };
    function menuNo(id, x, y) {
      const p = onde(id); selecionar(id);
      showMenu([{ label: 'Detalhes', action: () => selecionar(id, true) }, ...(p.tipo === 'topic' ? [] : [{ label: novoR(p.tipo === 'area' ? 'unit' : 'topic'), action: () => criar(p.tipo === 'area' ? 'unit' : 'topic', { a: p.a, u: p.u }) }]), { sep: true },
        { label: p.tipo === 'topic' ? 'Situação' : `Situação de ${minus(varios(L().topic))}`, disabled: p.tipo !== 'topic' && !tops(p.no).length, submenu: CICLO.map((k) => ({ label: SIT[k][0], checked: p.no.status === k, action: () => situar(id, k) })) },
        ...(p.tipo === 'unit' ? [{ label: L().period, submenu: [0, ...Array.from({ length: nPeriodos() }, (_, i) => i + 1)].map((n) => ({ label: n ? rotPeriodo(n) : 'Sem período', checked: (p.no.cais?.periodo || 0) === n, action: () => porPeriodo(p.no, n) })) }] : []), { sep: true },
        { label: 'Mover para cima', shortcut: '⌥↑', action: () => mover(id, -1) }, { label: 'Mover para baixo', shortcut: '⌥↓', action: () => mover(id, 1) }, { label: 'Duplicar', action: () => duplicar(id) }, { sep: true }, { label: 'Apagar', action: () => apagar(id) }], x, y);
    }
    function importar() {
      const area1 = h('textarea.pm-field.cur-colar', { spellcheck: 'false', placeholder: `1 Ciências\n1.1 Terra e solo\n1.1.1 Ciclo das rochas EF06CI12 4h\n1.1.2 Formação do solo 3h` }), previa = h('div.cur-previa'); let achadas = [];
      const ver = () => { achadas = lerEstrutura(area1.value, L()); const us = achadas.flatMap((a) => a.units), ts = us.flatMap((u) => u.topics); encher(previa, achadas.length ? [h('b', `${conta(achadas.length, 'area')}, ${conta(us.length, 'unit')} e ${conta(ts.length, 'topic')}`), ts.some((t) => horas(t.hours)) ? `, ${hTxt(contas(ts).hs)}` : '', ts.some((t) => t.skills) ? `, ${plural(new Set(ts.flatMap(codigos)).size, 'habilidade', 'habilidades')}` : ''] : 'O resultado aparece aqui.'); f.botoes[1].disabled = !achadas.length; };
      const f = folha(ctx, { titulo: 'Importar estrutura', texto: 'Cole uma lista com recuo, numeração ou títulos. Códigos da BNCC e carga horária no fim da linha são reconhecidos.', larga: true, corpo: h('div', area1, previa), botoes: [{ label: 'Cancelar' }, { label: 'Adicionar', padrao: true, acao: () => { as().push(...achadas); foco = ''; hist.registrar(); ir('estrutura'); aviso(ctx.root, 'Estrutura adicionada', 'Desfazer', hist.desfazer); } }] });
      area1.addEventListener('input', ver); ver(); area1.focus();
    }

    // ---------------------------------------------------------------- estrutura
    const bola = (t) => h(`button.cur-sit.${t.status}`, { title: SIT[t.status][0], 'aria-label': `Situação: ${SIT[t.status][0]}`, 'data-sit': '', html: t.status === 'done' ? ico(IC.certo) : '' });
    const seta = (id) => h(`button.cur-seta${fechados.has(id) ? '.fechada' : ''}`, { 'data-dobra': id, 'aria-label': fechados.has(id) ? 'Mostrar' : 'Ocultar', html: ico(IC.baixo) });
    const progresso = (c) => h('span.cur-prog', { title: `${c.feitos} de ${c.total} concluídos` }, h('i', { style: { width: `${c.pct}%` } }));
    function escrita(p0, ph) {
      const { id } = p0, k = p0.units || p0.topics ? 'name' : 'title';
      return textoEditavel(p0[k], {
        ph, classe: '.cur-txt', aoFocar: () => selecionar(id), aoEnter: () => { separar(p0); abaixo(id); }, aoVazio: () => { const p = onde(id); if (p && leve(p)) apagar(id, true); },
        aoMudar(v) { p0[k] = v; hist.registrar(`txt:${id}`); const ti = sel === id && inspetor.querySelector('.pjx-titulo'); if (ti) { ti.value = v; ti.dispatchEvent(new Event('remedir')); } },
        aoSair(antes) { const p = onde(id); if (!p) return; if (p0[k].trim()) { if (separar(p0)) render(); } else if (leve(p)) { p.l.splice(p.i, 1); if (sel === id) sel = null; mudar(`txt:${id}`); } else { p0[k] = antes.trim() || L()[p.tipo]; mudar(`txt:${id}`); } },
        aoColar(ls) { const p = onde(id), cria = { topic: (x) => topico(x), unit: (x) => unidade(x), area: (x) => area(x) }[p.tipo]; const vazioAgora = !nomeDe(p).trim(), novos = ls.map(cria); p.l.splice(p.i + (vazioAgora ? 0 : 1), vazioAgora ? 1 : 0, ...novos); hist.registrar(); escrever(novos[novos.length - 1].id); },
        vizinho(n) { const c = [...corpo.querySelectorAll('.cur-txt')]; return c[c.indexOf(txtDe(id)) + n]; },
        tecla(ev) {
          if (ev.key === 'Tab') { ev.preventDefault(); nivel(id, ev.shiftKey ? -1 : 1); return true; }
          if (ev.altKey && /^Arrow(Up|Down)$/.test(ev.key)) { ev.preventDefault(); mover(id, ev.key === 'ArrowUp' ? -1 : 1); return true; }
          return false;
        },
      });
    }
    /** Tira do título o código da habilidade e a carga horária digitados no fim. */
    function separar(t) {
      if (t.units || t.topics) return false;
      const r = lerTitulo(t.title); if (!r.title || (!r.skills && !r.hours)) return false;
      t.title = r.title; if (r.skills) t.skills = [...new Set([...codigos(t), ...r.skills.split(', ')])].join(', '); if (r.hours) t.hours = r.hours;
      hist.registrar(`txt:${t.id}`); return true;
    }
    const alca = (s) => h('span.cur-alca', { 'data-alca': s, title: 'Arrastar', html: ico(IC.alca) }), opcoes = () => ib('mais', 'Opções', (ev) => { const r = ev.currentTarget.getBoundingClientRect(); menuNo(ev.currentTarget.closest('[data-id]').dataset.id, r.left, r.bottom + 2); }, '.pjx-some');
    const maisUm = (k) => h('button.pm-ib.pjx-some.cur-mais', { 'data-add': k, title: novoR(k), 'aria-label': novoR(k), html: ico(IC.soma) });
    const casa = (t, q) => semAcento(`${t.title} ${t.skills || ''} ${t.description || ''} ${t.resources || ''}`).includes(q);
    function noTopico(t) { return h(`div.cur-topico${sel === t.id ? '.sel' : ''}${t.status === 'done' ? '.feito' : ''}`, { 'data-id': t.id }, h('div.cur-linha', alca('.cur-topico'), bola(t), h('div.cur-meio', escrita(t, novoR('topic')), t.description ? h('small', t.description) : null), codigos(t).length ? h('span.cur-cods', codigos(t).slice(0, 2).map((c) => h('span', { title: c }, c)), codigos(t).length > 2 ? h('span', `+${codigos(t).length - 2}`) : null) : null, h('span.cur-h', horas(t.hours) ? hTxt(horas(t.hours)) : ''), h('span.cur-mais.pm-ib'), opcoes())); }
    function noUnidade(u, ts) {
      const c = contas(u), aberto = !fechados.has(u.id) || texto;
      return h(`div.cur-unidade${sel === u.id ? '.sel' : ''}`, { 'data-id': u.id }, h('div.cur-linha', alca('.cur-unidade'), seta(u.id), h('div.cur-meio', escrita(u, novoR('unit')), u.description ? h('small', u.description) : null), u.cais?.periodo ? h('span.cur-per', rotPeriodo(u.cais.periodo)) : null, c.total ? progresso(c) : null, h('span.cur-h', c.hs ? hTxt(c.hs) : ''), maisUm('topic'), opcoes()),
        aberto ? h('div.cur-topicos', { 'data-u': u.id }, ts.map(noTopico), texto ? null : h('button.pm-add.cur-add', { 'data-fim': '', 'data-add': 'topic' }, `+ ${novoR('topic')}`)) : null);
    }
    function noArea(a, us) {
      const c = contas(a), prev = horas(a.hours), aberto = !fechados.has(a.id) || texto;
      return h(`section.pm-card.cur-area${sel === a.id ? '.sel' : ''}`, { 'data-id': a.id }, h('div.cur-linha', alca('.cur-area'), seta(a.id), h('div.cur-meio', escrita(a, novoR('area')), a.description ? h('small', a.description) : null), c.total ? progresso(c) : null, h('span.cur-h', prev && c.hs !== prev ? `${num(c.hs, 2)} de ${hTxt(prev)}` : c.hs ? hTxt(c.hs) : ''), maisUm('unit'), opcoes()),
        aberto ? h('div.cur-unidades', { 'data-a': a.id }, us.map(([u, ts]) => noUnidade(u, ts)), texto ? null : h('button.pm-add.cur-add', { 'data-fim': '', 'data-add': 'unit' }, `+ ${novoR('unit')}`)) : null);
    }
    const cabeca = (titulo, sub, ...acoes) => h('div.pm-head.edu-cab', h('div', h('h1', titulo), sub ? h('div.pm-sub', sub) : null), acoes.length ? h('div.pm-actions', ...acoes) : null);
    const tituloBase = () => [e().settings.institution, e().settings.context].map((s) => String(s || '').trim()).filter(Boolean).join(', ');
    function verEstrutura() {
      if (!as().length) return [vazio(ICB.base, 'Monte a estrutura', `Comece por ${femin(L().area) ? 'uma' : 'um'} ${minus(L().area)}. Enter cria a linha de baixo, Tab e ⇧Tab mudam o nível.`, h('button.btn.primary', { onclick: () => criar('area') }, novoR('area')), h('button.btn', { onclick: importar }, 'Colar estrutura pronta…'))];
      const q = semAcento(texto.trim()), c = contas(todos().map((x) => x.t)), l = as().filter((a) => q || !foco || a.id === foco).map((a) => {
        const toda = q && semAcento(a.name).includes(q), us = a.units.map((u) => [u, !q || toda || semAcento(u.name).includes(q) ? u.topics : u.topics.filter((t) => casa(t, q))]).filter(([u, ts]) => !q || ts.length || toda || semAcento(u.name).includes(q)); return [a, us, !q || toda || us.length];
      }).filter(([, , ok]) => ok);
      const tudo = as().flatMap((a) => [a, ...a.units]), algum = tudo.some((x) => fechados.has(x.id));
      return [cabeca(q ? `Busca: “${texto.trim()}”` : foco ? as().find((a) => a.id === foco)?.name || 'Estrutura' : tituloBase() || 'Estrutura', `${conta(as().length, 'area')}, ${conta(as().reduce((s, a) => s + a.units.length, 0), 'unit')} e ${conta(c.total, 'topic')}${c.hs ? `, ${hTxt(c.hs)}` : ''}`, h('button.btn', { onclick: () => { if (algum) fechados.clear(); else as().forEach((a) => a.units.forEach((u) => fechados.add(u.id))); render(); } }, algum ? 'Expandir tudo' : 'Recolher tudo')),
        h('div.cur-areas', l.map(([a, us]) => noArea(a, us)), l.length ? null : h('div.edu-nada', 'Nada encontrado.')), q || foco ? null : h('button.pm-add.cur-add.raiz', { 'data-add': 'area' }, `+ ${novoR('area')}`)];
    }

    // ---------------------------------------------------------------- períodos, habilidades e resumo
    function verPeriodos() {
      const us = as().flatMap((a) => a.units.map((u) => ({ a, u }))), n = nPeriodos(), semP = us.filter((x) => !x.u.cais?.periodo);
      if (!us.length) return [vazio(ICB.periodos, `Nada para distribuir ainda`, `Crie ${minus(varios(L().unit))} na Estrutura e arraste cada uma para o ${minus(L().period)} certo.`, h('button.btn.primary', { onclick: () => ir('estrutura') }, 'Ir para a Estrutura'))];
      const col = (k) => { const l = us.filter((x) => (x.u.cais?.periodo || 0) === k), c = contas(l.flatMap((x) => x.u.topics)); return h('section.cur-col', h('h3', k ? rotPeriodo(k) : 'Sem período', h('span', c.hs ? hTxt(c.hs) : '')), h('div.cur-cartoes', { 'data-p': k }, l.map(({ a, u }) => { const cu = contas(u); return h(`div.cur-cartao${sel === u.id ? '.sel' : ''}`, { 'data-id': u.id, role: 'button' }, h('small', a.name), h('b', u.name || L().unit), h('div', h('span', conta(cu.total, 'topic')), cu.hs ? h('span', hTxt(cu.hs)) : null, cu.total ? progresso(cu) : null)); }))); };
      return [cabeca(varios(L().period), `Arraste ${minus(varios(L().unit))} para distribuir no tempo.`, h('span.cur-passo', h('button.btn', { 'aria-label': `Menos um ${minus(L().period)}`, disabled: n < 2 || us.some((x) => x.u.cais?.periodo === n), onclick: () => { e().settings.cais = { ...e().settings.cais, periodos: n - 1 }; mudar(); } }, '−'), plural(n, minus(L().period), minus(varios(L().period))), h('button.btn', { 'aria-label': `Mais um ${minus(L().period)}`, disabled: n > 11, onclick: () => { e().settings.cais = { ...e().settings.cais, periodos: n + 1 }; mudar(); } }, '+'))),
        h('div.cur-quadro', semP.length ? col(0) : null, Array.from({ length: n }, (_, i) => col(i + 1)))];
    }
    function verHabilidades() {
      const m = new Map(), q = semAcento(texto.trim()); for (const x of todos()) for (const c of codigos(x.t)) m.set(c, [...(m.get(c) || []), x]);
      const l = [...m].filter(([c, xs]) => !q || semAcento(c).includes(q) || xs.some((x) => semAcento(x.t.title).includes(q))).sort((a, b) => a[0].localeCompare(b[0], 'pt-BR', { numeric: true })), sem = todos().filter((x) => !codigos(x.t).length);
      if (!m.size) return [vazio(ICB.habilidades, 'Nenhuma habilidade', `Escreva o código junto do ${minus(L().topic)} (por exemplo, EF06CI12) ou preencha Habilidades em Detalhes.`, h('button.btn.primary', { onclick: () => ir('estrutura') }, 'Ir para a Estrutura'))];
      const ficha = ({ u, t }) => h('button.pjx-ficha', { title: u.name, onclick: () => { foco = ''; fechados.clear(); visao = 'estrutura'; texto = campoBusca.value = ''; sel = t.id; render(); mostrarEm(corpo, corpo.querySelector(`[data-id="${CSS.escape(t.id)}"]`), [80, -999, 80, -999]); } }, h('i.pm-dot', { style: { '--c': SIT[t.status][1] } }), t.title);
      return [cabeca('Habilidades', `${plural(m.size, 'habilidade', 'habilidades')} em ${conta(todos().length - sem.length, 'topic')}`), h('div.pm-card.cur-habs', l.map(([c, xs]) => h('div', h('b', c), h('div', xs.map(ficha)))), l.length ? null : h('div.edu-nada', 'Nada encontrado.')), sem.length && !q ? h('section.pm-card.cur-sem', h('h3', 'Sem habilidade', h('span.pm-count', String(sem.length))), h('div', sem.map(ficha))) : null];
    }
    function verResumo() {
      const ts = todos(), c = contas(ts.map((x) => x.t)), prev = as().reduce((s, a) => s + horas(a.hours), 0), porHora = c.hs > 0, per = Array.from({ length: nPeriodos() }, (_, i) => contas(as().flatMap((a) => a.units).filter((u) => u.cais?.periodo === i + 1).flatMap((u) => u.topics)));
      if (!ts.length) return [vazio(ICB.resumo, 'Ainda não há conteúdos', 'O resumo mostra o andamento e a carga horária da base.', h('button.btn.primary', { onclick: () => ir('estrutura') }, 'Ir para a Estrutura'))];
      return [cabeca(tituloBase() || 'Resumo', [e().settings.year, e().settings.responsible].filter(Boolean).join(' · ')), h('div.pm-grid.c4.cur-numeros', numero(varios(L().topic), String(c.total), conta(as().reduce((s, a) => s + a.units.length, 0), 'unit')), numero('Concluídos', `${c.pct}%`, `${c.feitos} de ${c.total}`), numero('Em andamento', String(ts.filter((x) => x.t.status === 'active').length), plural(ts.filter((x) => x.t.status === 'planned').length, 'planejado', 'planejados')), numero('Carga horária', c.hs ? hTxt(c.hs) : '–', prev ? `de ${hTxt(prev)} previstas` : 'distribuída')),
        h('div.pm-grid.c2', h('section.pm-card', h('h3', `Andamento por ${minus(L().area)}`), h('small.edu-legenda.cur-leg', `${porHora ? 'Horas' : varios(L().topic)}; em cor cheia, o que já foi concluído`), barras(as().map((a) => { const x = contas(a); return { r: a.name || L().area, v: porHora ? x.hs : x.total, feito: porHora ? x.hf : x.feitos, t: porHora ? hTxt(x.hs) : String(x.total) }; }))),
          h('section.pm-card', h('h3', `Por ${minus(L().period)}`), h('small.edu-legenda', porHora ? `Horas em cada ${minus(L().period)}` : `${varios(L().topic)} em cada ${minus(L().period)}`), per.some((x) => x.total) ? colunas(per.map((x, i) => { const v = porHora ? x.hs : x.total; return { v, topo: v ? num(v) : '', r: `${i + 1}º`, d: `${porHora ? hTxt(x.hs) : conta(x.total, 'topic')}|no ${rotPeriodo(i + 1)}` }; }), { altura: 130 }) : h('div.edu-nada', `Distribua ${minus(varios(L().unit))} na visão Períodos.`)))];
    }

    // ---------------------------------------------------------------- painel Detalhes
    function fichaNo(p) {
      const { no, tipo } = p, k = tipo === 'topic' ? 'title' : 'name', c = tipo === 'topic' ? null : contas(no), gravar = (q) => { hist.registrar(`${no.id}:${q}`); parado = true; render(); parado = false; };
      const titulo = areaAuto(no[k], (v) => { no[k] = v.replace(/\n/g, ' '); gravar(k); }, { ph: L()[tipo], classe: '.pjx-titulo', aoEnter: (x) => x.blur() }), texto1 = (q, ph) => areaAuto(no[q] || '', (v) => { no[q] = v; gravar(q); }, { ph });
      const campoH = (q) => h('span.cur-hcampo', campo(horas(no[q]) ? num(horas(no[q]), 2) : '', (v, i) => { const ok = !v.trim() || horas(v); i.classList.toggle('erro', !ok); if (ok) { no[q] = v.trim() ? String(horas(v)) : ''; gravar(q); } }, { ph: '0', inputmode: 'decimal' }), 'horas'), aulas = tipo === 'topic' ? dadas.get(no.id) || [] : [];
      return [topoDetalhes(L()[tipo], () => detalhes(false)), titulo,
        tipo === 'topic' ? group('Situação', segmentos(CICLO.map((s) => [s, SIT[s][0]]), no.status, (s) => situar(no.id, s))) : group('Andamento', h('div.cur-pct', h('b', `${c.pct}%`), h('span', `${c.feitos} de ${conta(c.total, 'topic')}`)), h('div.pm-progress', h('i', { style: { width: `${c.pct}%`, '--c': '#34c759' } }))),
        tipo === 'unit' ? group(L().period, select([['0', 'Sem período'], ...Array.from({ length: nPeriodos() }, (_, i) => [String(i + 1), rotPeriodo(i + 1)])], String(no.cais?.periodo || 0), (v) => porPeriodo(no, +v))) : null,
        group('Carga horária', tipo === 'unit' ? h('div.of-muted', c.hs ? `${hTxt(c.hs)}, somando ${minus(varios(L().topic))}.` : `Soma as horas de cada ${minus(L().topic)}.`) : campoH('hours'), tipo === 'area' && horas(no.hours) ? h('div.of-muted', c.hs > horas(no.hours) ? `${hTxt(c.hs)} distribuídas, ${hTxt(c.hs - horas(no.hours))} além do previsto.` : `${hTxt(c.hs)} distribuídas, faltam ${hTxt(horas(no.hours) - c.hs)}.`) : null),
        tipo === 'topic' ? group('Habilidades', texto1('skills', 'EF06CI12, EF06CI11')) : null, group('Descrição', texto1('description', 'Adicionar descrição')), tipo === 'topic' ? group('Recursos', texto1('resources', 'Livro, vídeo, laboratório')) : null,
        aulas.length ? group('No Diário de Classe', h('div.cur-dadas', aulas.sort((a, b) => a.dia.localeCompare(b.dia)).map((x) => h('button.pjx-ficha', { title: `Abrir ${semExt(x.path)}`, onclick: () => launch('diario', { path: x.path, dia: x.dia }) }, dataBR(x.dia)))), no.status !== 'done' ? h('button.pm-add', { onclick: () => situar(no.id, 'done') }, 'Marcar como concluído') : null) : null,
        h('div.cur-fim', h('button.btn', { onclick: () => duplicar(no.id) }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: () => apagar(no.id) }, 'Apagar'))];
    }
    function fichaBase() {
      const st = e().settings, c = (k, rotulo, ph = '') => linhaCampo(rotulo, campo(st[k], (v) => { st[k] = v; if (!ctx.arquivo) ctx.titulo(tituloBase() || def.nomeDoc); hist.registrar(`cfg:${k}`); parado = true; render(); parado = false; }, { ph })), rot = (k, nome) => linhaCampo(nome, campo(L()[k], (v) => { e().labels[k] = v.trim() || TIPOS[e().template][k]; hist.registrar(`rot:${k}`); parado = true; render(); parado = false; }));
      return [topoDetalhes('Base', () => detalhes(false)), group('Identificação', c('institution', 'Instituição', 'Escola'), c('context', 'Contexto', '6º ano'), c('year', 'Ano'), c('responsible', 'Responsável')),
        group('Tipo', select(Object.entries(TIPOS).map(([k, t]) => [k, t.name]), e().template, (v) => { e().template = v; e().labels = { ...TIPOS[v] }; mudar(); }), h('div.of-muted', 'Muda os nomes dos níveis. O conteúdo continua igual.')), group('Nomes dos níveis', rot('area', '1º nível'), rot('unit', '2º nível'), rot('topic', '3º nível'), rot('period', 'Período')),
        group('Observações', areaAuto(st.notes, (v) => { st.notes = v; hist.registrar('cfg:notes'); }, { ph: 'Adicionar observações' }))];
    }
    function renderInspetor() {
      if (parado || !ctx.root.classList.contains('ins-on')) return;
      const p = sel && onde(sel), y = inspetor.dataset.de === (p ? sel : '') ? inspetor.scrollTop : 0;
      encher(inspetor, p ? fichaNo(p) : fichaBase()); inspetor.dataset.de = p ? sel : ''; inspetor.scrollTop = y;
    }
    function render() {
      if (hist.novo()) { sel = null; foco = ''; texto = campoBusca.value = ''; fechados.clear(); if (!as().length) visao = 'estrutura'; if (!ctx.arquivo && tituloBase()) ctx.titulo(tituloBase()); }
      if (sel && !onde(sel)) sel = null;
      if (foco && !as().some((a) => a.id === foco)) foco = '';
      const y = corpo.scrollTop, x = corpo.querySelector('.cur-quadro')?.scrollLeft;
      encher(corpo, { estrutura: verEstrutura, periodos: verPeriodos, habilidades: verHabilidades, resumo: verResumo }[visao]());
      corpo.classList.toggle('quadro', visao === 'periodos' && !!corpo.querySelector('.cur-quadro'));
      if (corpo.dataset.v === visao) { corpo.scrollTop = y; const q = corpo.querySelector('.cur-quadro'); if (q) q.scrollLeft = x || 0; } corpo.dataset.v = visao;
      nav.pintar(visao, {}); renderInspetor();
    }

    // ---------------------------------------------------------------- mouse, toque e teclado
    corpo.addEventListener('click', (ev) => {
      const id = ev.target.closest('[data-id]')?.dataset.id, dobra = ev.target.closest('[data-dobra]'), add = ev.target.closest('[data-add]');
      if (dobra) { const d = dobra.dataset.dobra; if (fechados.has(d)) fechados.delete(d); else fechados.add(d); return render(); }
      if (add) { const p = id && onde(id); return criar(add.dataset.add, add.dataset.add === 'area' ? {} : add.dataset.add === 'unit' ? { a: p.a } : { a: p.a, u: p.u }); }
      if (ev.target.closest('[data-sit]')) { const t = onde(id).no; return situar(id, CICLO[(CICLO.indexOf(t.status) + 1) % 3]); }
      if (ev.target.closest('.cur-cartao')) return selecionar(id, true);
      if (id && ev.target.closest('.cur-linha')) return selecionar(id);
      if (!ev.target.closest('button, input') && sel) selecionar(null);
      return null;
    });
    onContext(corpo, (ev) => { const x = ev.target.closest?.('[data-id]'); if (x && !document.getElementById('os').classList.contains('pjx-arrastando')) menuNo(x.dataset.id, ev.clientX, ev.clientY); });
    const segurar = (el, x, y) => menuNo(el.dataset.id, x, y), soltou = (destino, seletor) => ({ el, lista: l, antes }) => { const p = onde(el.dataset.id); p.l.splice(p.i, 1); const alvo = destino(l); alvo.splice(posicaoSolta(alvo, { el, lista: l, antes }, seletor), 0, p.no); mudar(); };
    arrastavel(corpo, { item: '.cur-topico', lista: '.cur-topicos', soAlca: true, empilhadas: true, reto: true, classe: 'pm-base-curricular', aoSegurar: segurar, aoSoltar: soltou((l) => onde(l.dataset.u).no.topics, '.cur-topico') });
    arrastavel(corpo, { item: '.cur-unidade', lista: '.cur-unidades', soAlca: true, empilhadas: true, reto: true, classe: 'pm-base-curricular', aoSegurar: segurar, aoSoltar: soltou((l) => onde(l.dataset.a).no.units, '.cur-unidade') });
    arrastavel(corpo, { item: '.cur-area', lista: '.cur-areas', soAlca: true, reto: true, classe: 'pm-base-curricular', aoSegurar: segurar, aoSoltar: soltou(() => as(), '.cur-area') });
    arrastavel(corpo, { item: '.cur-cartao', lista: '.cur-cartoes', zona: '.cur-col', rolarX: () => corpo.querySelector('.cur-quadro'), classe: 'pm-base-curricular', aoSegurar: segurar, aoSoltar: ({ el, lista: l }) => porPeriodo(onde(el.dataset.id).no, +l.dataset.p) });
    teclas(ctx, hist, (ev, digitando) => {
      if (digitando || ev.metaKey || ev.ctrlKey || folhaAberta(ctx)) return;
      const ids = [...corpo.querySelectorAll('.cur-txt')].map((x) => x.closest('[data-id]').dataset.id), i = ids.indexOf(sel), seta1 = /^Arrow(Up|Down)$/.test(ev.key);
      if (ev.altKey) { if (seta1 && sel) { ev.preventDefault(); mover(sel, ev.key === 'ArrowUp' ? -1 : 1); } return; }
      const v = Object.keys(VISOES)[+ev.key - 1];
      if (v) ir(v); else if (ev.key === '/') { ev.preventDefault(); campoBusca.focus(); } else if (seta1 && ids.length) { ev.preventDefault(); const n = ids[i < 0 ? 0 : i + (ev.key === 'ArrowUp' ? -1 : 1)]; if (n) { selecionar(n); mostrarEm(corpo, txtDe(n), [30, -999, 30, -999]); } }
      else if (sel && onde(sel) && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && visao === 'estrutura') { ev.preventDefault(); if (onde(sel).tipo !== 'topic') { if (ev.key === 'ArrowLeft') fechados.add(sel); else fechados.delete(sel); render(); } else if (ev.key === 'ArrowLeft') selecionar(onde(sel).u.id); }
      else if (sel && (ev.key === 'Backspace' || ev.key === 'Delete')) { ev.preventDefault(); apagar(sel); } else if (sel && ev.key === 'Enter' && !ev.target.closest?.('button')) { ev.preventDefault(); focarTexto(txtDe(sel)); } else if (sel && ev.key === ' ' && onde(sel)?.tipo === 'topic' && !ev.target.closest?.('button')) { ev.preventDefault(); situar(sel, CICLO[(CICLO.indexOf(onde(sel).no.status) + 1) % 3]); }
    });

    const campoBusca = busca('Buscar', (v) => { texto = v; if (v && !['estrutura', 'habilidades'].includes(visao)) visao = 'estrutura'; render(); }), btnDetalhes = bigBtn('format', 'Detalhes', () => detalhes());
    const novos = () => [...['area', 'unit', 'topic'].map((k) => ({ label: novoR(k), action: () => criar(k) })), { sep: true }, { label: 'Importar estrutura…', action: importar }], btnMais = bigBtn('plus', 'Adicionar', () => { const r = btnMais.getBoundingClientRect(); showMenu(novos(), r.left, r.bottom + 4, { owner: btnMais }); });
    return {
      render, barra: [campoBusca, btnMais, btnDetalhes],
      menus: () => ({ Editar: menuEditar(hist), Estrutura: [...novos(), { sep: true }, ...Object.entries(VISOES).map(([k, [label]], i) => ({ label, shortcut: String(i + 1), checked: visao === k, action: () => ir(k) })), { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => detalhes() }] }),
      exportar: [{ label: 'Conteúdos em CSV (planilha)', action: () => baixarCSV([[L().area, L().unit, L().period, L().topic, 'Descrição', 'Habilidades', 'Recursos', 'Carga horária', 'Situação'], ...todos().map(({ a, u, t }) => [a.name, u.name, u.cais?.periodo ? rotPeriodo(u.cais.periodo) : '', t.title, t.description, t.skills, t.resources, horas(t.hours) ? num(horas(t.hours), 2) : '', SIT[t.status][0]])], nomeDoc(ctx)) }],
      imprimir: () => { const c = contas(todos().map((x) => x.t)), s = e().settings; return `<style>@page{size:A4;margin:1.5cm}${IMPRESSO}h2{font-size:15pt;margin:20px 0 2px;border-bottom:2px solid #1d1d1f;padding-bottom:4px;display:flex;justify-content:space-between}h2 span,h3 span{font-weight:400;color:#6e6e73;font-size:10pt}h3{font-size:11.5pt;margin:14px 0 5px;display:flex;justify-content:space-between;break-after:avoid}p{margin:3px 0 6px;color:#48484a}td{font-size:9pt}td small{display:block;color:#6e6e73}</style><h1>${escHTML(tituloBase() || nomeDoc(ctx))}</h1><div class="s">${escHTML([s.year, s.responsible].filter(Boolean).join(' · '))}${s.year || s.responsible ? ' · ' : ''}${escHTML(conta(c.total, 'topic'))}${c.hs ? ` · ${hTxt(c.hs)}` : ''} · Impresso em ${new Date().toLocaleDateString('pt-BR')}</div>${s.notes ? `<p>${escHTML(s.notes).replace(/\n/g, '<br>')}</p>` : ''}${as().map((a) => { const ca = contas(a); return `<h2>${escHTML(a.name)}<span>${horas(a.hours) ? hTxt(horas(a.hours)) : ca.hs ? hTxt(ca.hs) : ''}</span></h2>${a.description ? `<p>${escHTML(a.description)}</p>` : ''}${a.units.map((u) => { const cu = contas(u); return `<h3>${escHTML(u.name)}<span>${[u.cais?.periodo && escHTML(rotPeriodo(u.cais.periodo)), cu.hs && hTxt(cu.hs)].filter(Boolean).join(' · ')}</span></h3>${u.description ? `<p>${escHTML(u.description)}</p>` : ''}${u.topics.length ? `<table><thead><tr><th>${escHTML(L().topic)}</th><th style="width:110px">Habilidades</th><th style="width:110px">Recursos</th><th class="n" style="width:46px">Horas</th><th style="width:78px">Situação</th></tr></thead><tbody>${u.topics.map((t) => `<tr><td>${escHTML(t.title)}${t.description ? `<small>${escHTML(t.description)}</small>` : ''}</td><td>${escHTML(t.skills)}</td><td>${escHTML(t.resources)}</td><td class="n">${horas(t.hours) ? num(horas(t.hours), 2) : ''}</td><td>${SIT[t.status][0]}</td></tr>`).join('')}</tbody></table>` : ''}`; }).join('')}`; }).join('')}`; },
    };
  },
};
export default { ...def, launch: abrirUltimo(def) };

const ESTILO = `
.pm-base-curricular .of-inspector { width: 272px; } .cur-corpo { position: relative; } .cur-filtro { padding-left: 33px; } .cur-filtro span:first-child { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cur-filtro.on { font-weight: 600; color: var(--accent); }
.cur-areas { display: grid; gap: 14px; position: relative; } .cur-area { padding: 8px 10px 8px 4px; min-width: 0; } .cur-unidades, .cur-topicos { position: relative; } .cur-linha { display: flex; align-items: center; gap: 8px; min-height: 32px; padding: 4px 6px 4px 0; border-radius: 8px; } .cur-linha:hover { background: var(--pm-soft); } .sel > .cur-linha { background: rgba(var(--accent-rgb), .12); }
.cur-meio { flex: 1; min-width: 0; } .cur-txt { display: block; } .cur-meio small { display: block; color: var(--text-2); font-size: 11.5px; line-height: 1.35; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cur-area > .cur-linha .cur-txt { font-size: 17px; font-weight: 700; letter-spacing: -.01em; line-height: 24px; } .cur-unidade > .cur-linha .cur-txt { font-weight: 600; } .cur-topico .cur-txt { font-weight: 400; } .cur-area .cur-unidade .cur-txt { font-size: 13px; letter-spacing: 0; line-height: 20px; }
.cur-unidade { padding-left: 18px; } .cur-topico { padding-left: 22px; background: var(--pm-card); border-radius: 8px; } .cur-unidade { background: var(--pm-card); border-radius: 8px; } .cur-topico.feito .cur-txt { color: var(--text-2); }
.cur-alca { width: 12px; height: 20px; margin-right: -6px; flex: none; display: grid; place-items: center; color: var(--text-3); opacity: 0; } .cur-alca svg { width: 14px; height: 14px; } .cur-linha:hover > .cur-alca, .cur-linha.rhover > .cur-alca { opacity: 1; } @media (pointer: coarse) { .cur-alca { opacity: .7; } }
.cur-seta { width: 20px; height: 20px; border: 0; border-radius: 5px; background: none; color: var(--text-2); padding: 0; display: grid; place-items: center; flex: none; } .cur-seta:hover { background: var(--hover); } .cur-seta svg { width: 14px; height: 14px; transition: transform .15s; } .cur-seta.fechada svg { transform: rotate(-90deg); }
.cur-sit { width: 17px; height: 17px; border-radius: 50%; border: 0; padding: 0; margin: 0 1px; flex: none; display: grid; place-items: center; color: #fff; background: none; box-shadow: inset 0 0 0 1.5px var(--text-3); position: relative; } .cur-sit::after { content: ""; position: absolute; inset: -7px; } .cur-sit:hover { box-shadow: inset 0 0 0 1.5px var(--accent); } .cur-sit.active { box-shadow: inset 0 0 0 1.5px #ff9500; background: linear-gradient(90deg, #ff9500 50%, transparent 50%); background-size: 11px 11px; background-position: center; background-repeat: no-repeat; -webkit-mask: none; } .cur-sit.active::before { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: linear-gradient(90deg, #ff9500 50%, var(--pm-card) 50%); } .cur-sit.active { background: none; } .cur-sit.done { background: #34c759; box-shadow: none; } .cur-sit svg { width: 12px; height: 12px; stroke-width: 2.6; }
.cur-cods { display: flex; gap: 4px; flex: none; } .cur-cods span { font-size: 10.5px; font-weight: 600; color: color-mix(in srgb, var(--accent) 75%, var(--pjx-tinta)); background: rgba(var(--accent-rgb), .11); border-radius: 5px; padding: 2px 6px; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cur-h { min-width: 42px; text-align: right; color: var(--text-2); font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap; } .cur-per { font-size: 11.5px; color: var(--text-2); background: var(--field-bg); border-radius: 9px; padding: 2px 8px; white-space: nowrap; } .cur-prog { width: 52px; height: 5px; border-radius: 3px; background: var(--pm-line); overflow: hidden; flex: none; } .cur-prog i { display: block; height: 100%; border-radius: 3px; background: #34c759; }
.cur-add { width: auto; font-size: 12.5px; padding: 4px 8px; display: none; } .cur-linha .pm-ib + .pm-ib { margin-left: -6px; } .cur-linha .cur-mais svg { color: var(--accent); } span.cur-mais { visibility: hidden; } .cur-topicos > .cur-add { margin-left: 49px; } .cur-unidades > .cur-add { margin-left: 44px; } .cur-add.raiz { display: flex; margin: 8px 0 0; font-size: 13px; padding: 6px 8px; } .cur-add:first-child { display: flex; } @media (pointer: coarse) { .cur-add { display: flex; } .cur-linha .cur-mais { display: none; } }
.cur-corpo.quadro { display: flex; flex-direction: column; overflow: hidden; padding-bottom: 0; } .cur-quadro { flex: 1; min-height: 0; display: flex; gap: 12px; overflow-x: auto; margin: 0 -22px; padding: 2px 22px 18px; align-items: flex-start; position: relative; } .cur-col { flex: 1 0 172px; max-width: 250px; max-height: 100%; display: flex; flex-direction: column; border-radius: 13px; background: #ebebef; } #os[data-theme="dark"] .cur-col { background: #1b1b1d; box-shadow: inset 0 0 0 .5px rgba(255, 255, 255, .07); } .cur-col.pjx-alvo { background: color-mix(in srgb, var(--accent) 12%, #ebebef); } #os[data-theme="dark"] .cur-col.pjx-alvo { background: color-mix(in srgb, var(--accent) 18%, #1b1b1d); }
.cur-col h3 { margin: 0; padding: 10px 13px 6px; font-size: 13px; display: flex; justify-content: space-between; } .cur-col h3 span { font-weight: 400; color: var(--text-2); font-size: 12px; } .cur-cartoes { display: grid; gap: 8px; padding: 2px 8px 10px; min-height: 64px; align-content: start; overflow-y: auto; position: relative; } .cur-cartao { background: var(--pm-card); border-radius: 10px; padding: 9px 11px; display: grid; gap: 3px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .07); cursor: grab; } .cur-cartao.sel { box-shadow: 0 0 0 2px var(--accent); } .cur-cartao small, .cur-cartao div { color: var(--text-2); font-size: 11.5px; } .cur-cartao b { font-weight: 600; line-height: 1.3; } .cur-cartao div { display: flex; align-items: center; gap: 10px; margin-top: 2px; } .cur-cartao .cur-prog { margin-left: auto; width: 44px; } .cur-passo { display: inline-flex; align-items: center; gap: 8px; color: var(--text-2); white-space: nowrap; } .cur-passo .btn { width: 28px; padding: 0; }
.cur-habs { padding: 4px 16px; } .cur-habs > div:not(.edu-nada) { display: grid; grid-template-columns: 120px 1fr; gap: 14px; align-items: baseline; padding: 9px 0; } .cur-habs > div + div { border-top: 1px solid var(--pm-line); } .cur-habs b { font-weight: 600; font-size: 12.5px; overflow-wrap: anywhere; } .cur-habs div div, .cur-sem div { display: flex; flex-wrap: wrap; gap: 6px; } .cur-sem { margin-top: 14px; } .cur-corpo .pjx-ficha { max-width: 100%; overflow: hidden; text-overflow: ellipsis; } .cur-numeros { margin-bottom: 14px; } .cur-leg { margin-bottom: 16px; }
.cur-pct { display: flex; align-items: baseline; gap: 8px; color: var(--text-2); font-size: 12px; } .cur-pct b { font-size: 24px; color: var(--text); letter-spacing: -.02em; } .cur-hcampo { display: flex; align-items: center; gap: 7px; color: var(--text-2); } .cur-hcampo .pm-field { width: 66px; text-align: right; } .cur-fim { display: flex; gap: 8px; padding-top: 12px; } .cur-fim .btn { flex: 1; height: 26px; } .cur-dadas { display: flex; flex-wrap: wrap; gap: 5px; } .pm-base-curricular .of-inspector .pjx-seg button { flex: 1 1 auto; padding: 0 5px; font-size: 11.5px; white-space: nowrap; }
.cur-colar { height: 210px !important; white-space: pre; overflow: auto; font: 12.5px/1.5 var(--mono) !important; } .cur-previa { margin-top: 9px; color: var(--text-2); } .cur-previa b { color: var(--text); font-weight: 600; }
.cur-mini { position: absolute; inset: 0; background: #fff; padding: 11px 12px; text-align: left; font: 7.5px/1.5 -apple-system, Helvetica; color: #1d1d1f; } .of-tpl .cur-mini b.a { display: block; font-size: 10px; font-weight: 700; } .of-tpl .cur-mini b.u { display: block; font-size: 8px; font-weight: 600; margin: 3px 0 1px 7px; } .cur-mini i { display: block; font-style: normal; padding-left: 22px; position: relative; } .cur-mini i::before { content: ""; position: absolute; left: 13px; top: 3px; width: 5px; height: 5px; border-radius: 50%; box-shadow: inset 0 0 0 .7px #8e8e93; } .cur-mini:empty::after { content: ""; position: absolute; left: 12px; right: 30px; top: 14px; height: 70px; background: linear-gradient(#d1d1d6 0 0) 0 0 / 40% 7px, linear-gradient(#e5e5ea 0 0) 10px 18px / 55% 5px, linear-gradient(#e5e5ea 0 0) 20px 32px / 60% 5px, linear-gradient(#e5e5ea 0 0) 20px 44px / 48% 5px, linear-gradient(#e5e5ea 0 0) 10px 58px / 50% 5px; background-repeat: no-repeat; }
@container pjx (max-width: 760px) { .cur-area { padding: 6px 6px 6px 2px; } .cur-unidade { padding-left: 4px; } .cur-topico { padding-left: 10px; } .cur-topicos > .cur-add { margin-left: 34px; } .cur-unidades > .cur-add { margin-left: 28px; } .cur-linha { gap: 7px; padding: 5px 2px 5px 0; } .cur-linha .cur-prog, .cur-per { display: none; } .cur-topico .cur-cods { display: none; } .cur-h { min-width: 0; } .cur-quadro { margin: 0 -12px; padding: 2px 12px 14px; } .cur-col { flex-basis: 230px; } .edu-app .cur-corpo.quadro { padding-bottom: 0; } .cur-habs > div:not(.edu-nada) { grid-template-columns: 1fr; gap: 6px; } }
`;
