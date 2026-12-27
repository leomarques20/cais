import { h, isTouch, onContext } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs } from '../../vfs.js';
import { appData } from '../../store.js';
import { launch } from '../../core.js';
import { showMenu, closeMenu } from '../../system.js';
import { estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { group, select, escHTML, ico, semExt } from '../escritorio/comum.js';
import {
  IC, areaAuto, aviso, baixarCSV, busca, dataOk, encher, escolherData, estiloComum, estreita, historico, ib, isoLocal, linhasDe, meioDia, menuEditar, nomeDoc, plural, popover, salvarSozinho, semAcento, somaDias, teclas,
  topoDetalhes,
} from './kanban.js';
import {
  IMPRESSO, abrirUltimo, arquivosDe, barras, campo, colunas, dataLonga, diaSemana, estiloEdu, folhaAberta, lerTurma, linhaCampo, lista, maiuscula, mostrarEm, navegar, numero, objeto, remedir, vazio,
} from './frequencia.js';

const METODOS = ['Aula Expositiva', 'Aula Prática', 'Trabalho em Grupo', 'Roda de Conversa', 'Pesquisa Orientada', 'Aula de Campo', 'Avaliação', 'Revisão', 'Projeto', 'Outro'];
const ICD = {
  aulas: '<path d="M10 5.5C8 4 5.5 3.9 3.5 4.5V15c2-.6 4.5-.5 6.5 1 2-1.5 4.5-1.6 6.5-1V4.5c-2-.6-4.5-.5-6.5 1zM10 5.5V16"/>', resumo: '<path d="M4 16V10M8.2 16V5M12.4 16v-4.5M16.6 16V7.5"/>',
  chamada: '<rect x="4" y="3.5" width="12" height="13.5" rx="2.2"/><path d="m6.8 8 1.2 1.2L10 7M6.8 13l1.2 1.2L10 12M12.2 8.4h1.6M12.2 13.4h1.6"/>', base: '<path d="m10 3.5 7 3.4-7 3.4-7-3.4zM3 10.3l7 3.4 7-3.4M3 13.6l7 3.4 7-3.4"/>', menos: '<path d="M5 10h10"/>',
};
const VISOES = { aulas: ['Aulas', ICD.aulas], calendario: ['Calendário', IC.calendario], resumo: ['Resumo', ICD.resumo] };
const CAMPOS = ['topic', 'description', 'methodology', 'resources', 'observations'];
const aulas = (x) => Math.max(1, Math.round(x.cais?.aulas || 1)), vazia = (x) => !CAMPOS.some((k) => String(x[k] || '').trim());
const entrada = (date, topic = '', x = {}) => ({ id: novoId('cje'), date, topic, description: '', methodology: '', resources: '', observations: '', createdAt: new Date().toISOString(), ...x });
const mesDe = (k, curto) => maiuscula(meioDia(`${k}-01`).toLocaleDateString('pt-BR', { month: curto ? 'short' : 'long', ...(curto || k.slice(0, 4) === hojeISO().slice(0, 4) ? {} : { year: 'numeric' }) }).replace('.', ''));
const contar = (l, f) => l.reduce((m, x) => { for (const k of [f(x)].flat()) if (k) m.set(k, (m.get(k) || 0) + 1); return m; }, new Map());
/** Mais usados primeiro, sem separar por maiúsculas ou acentos: [[nome, vezes]] */
const ranking = (l, f) => { const nome = new Map(), n = contar(l, (x) => f(x).map((r) => { const k = semAcento(r); if (!nome.has(k)) nome.set(k, maiuscula(r)); return k; })); return [...n].sort((a, b) => b[1] - a[1]).map(([k, v]) => [nome.get(k), v]); };
const recursosDe = (x) => String(x.resources || '').split(/[,;\n]/).map((r) => r.trim()).filter(Boolean);

/** "Frações equivalentes ontem", "03/11 - Frações": separa a data do conteúdo. Data sem ano é a mais perto de hoje, para trás. */
function lerLinha(frase) {
  const hoje = hojeISO(), t = frase.trim().normalize('NFC'), plano = semAcento(t);
  let m = /\s(hoje|ontem|anteontem|(?:em |dia )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?)$/.exec(plano), texto = m && t.slice(0, m.index);
  if (!m) { m = /^()(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?:\s*[-–—:]\s*|\s+)(?=\S)/.exec(plano); texto = m && t.slice(m[0].length); }
  if (!m) return { texto: t, data: '' };
  const atras = { hoje: 0, ontem: 1, anteontem: 2 }[m[1]];
  if (atras != null) return { texto: texto.trim(), data: somaDias(hoje, -atras) };
  const ano = m[4] ? +m[4].padStart(4, '20') : +hoje.slice(0, 4);
  let data = dataOk(`${m[2]}/${m[3]}/${ano}`);
  if (data && !m[4] && data > somaDias(hoje, 120)) data = dataOk(`${m[2]}/${m[3]}/${ano - 1}`);
  return data ? { texto: texto.trim(), data } : { texto: t, data: '' };
}

const EXEMPLO = [
  ['Números inteiros: reta numérica', 'Aula Expositiva', 'Retomada dos naturais e construção da reta no chão da sala, com fita.', 'Quadro, fita crepe', ''], ['Comparação e módulo', 'Trabalho em Grupo', 'Cartas com temperaturas de cidades; os grupos ordenaram e justificaram.', 'Cartas impressas', 'Grupo 3 precisa de apoio com negativos'],
  ['Adição com números inteiros', 'Aula Expositiva', 'Saldo bancário como situação-problema.', 'Quadro, projetor', ''], ['Adição com números inteiros: jogo do saldo', 'Aula Prática', 'Jogo em duplas com dados de duas cores.', 'Dados, fichas', ''], ['Subtração e oposto', 'Aula Expositiva', '', 'Quadro, livro didático', 'Dois alunos ausentes'],
  ['Expressões com inteiros', 'Pesquisa Orientada', 'Lista 4, com correção entre pares.', 'Livro didático', ''], ['Revisão da unidade', 'Revisão', 'Estações com um tema em cada mesa.', 'Cartas impressas, fichas', ''], ['Avaliação da unidade 1', 'Avaliação', 'Prova individual, 50 minutos.', 'Prova impressa', 'Aplicar segunda chamada'],
  ['Devolutiva e autoavaliação', 'Roda de Conversa', 'Leitura dos erros mais comuns, sem nomes.', 'Quadro', ''], ['Frações: ideia de parte', 'Aula Prática', 'Dobraduras e barras de papel.', 'Papel colorido, tesoura', ''],
];
function exemplo() {
  const e = def.vazio(), hoje = hojeISO(); let d = somaDias(hoje, -33), i = 0;
  Object.assign(e.settings, { courseName: 'Matemática', className: '7º ano C', teacherName: 'Lúcia Ferraz', period: '4º bimestre' });
  for (; i < EXEMPLO.length; d = somaDias(d, 1)) if ([1, 3].includes(meioDia(d).getDay())) { const [topic, methodology, description, resources, observations] = EXEMPLO[i++]; e.entries.push(entrada(d, topic, { methodology, description, resources, observations, ...(methodology === 'Avaliação' ? { cais: { aulas: 2 } } : {}) })); }
  return e;
}
const mini = (l) => `<div class="dia-mini">${l.map(([d, t, m]) => `<div><b>${d}</b><span>${t}<i>${m}</i></span></div>`).join('')}</div>`;

const def = {
  id: 'diario', nome: 'Diário de Classe', ext: 'cjournal', nomeDoc: 'Novo Diário', largura: 1080, altura: 720,
  vazio: () => ({ entries: [], settings: { courseName: '', className: '', teacherName: '', period: '', schoolYear: hojeISO().slice(0, 4) } }),
  ler(texto) {
    const r = JSON.parse(texto);
    if (!r || typeof r !== 'object' || Array.isArray(r) || !('entries' in r || 'settings' in r)) throw new Error('não é um arquivo do Diário de Classe');
    return { ...r, entries: lista(r.entries).filter((x) => x && typeof x === 'object').map((x) => ({ ...x, id: String(x.id ?? novoId('cje')), date: dataOk(x.date), topic: String(x.topic ?? '') })), settings: { ...def.vazio().settings, ...objeto(r.settings) } };
  },
  gravar: (e) => ({ ...e, entries: e.entries.filter((x) => !vazia(x)) }),
  modelos: [
    { nome: 'Em branco', desc: 'Um diário por turma', preview: mini([]), estado: () => def.vazio() },
    { nome: 'Exemplo preenchido', desc: 'Dez aulas fictícias', preview: mini([['3', 'Números inteiros', 'Aula Expositiva'], ['5', 'Comparação e módulo', 'Trabalho em Grupo'], ['10', 'Adição com inteiros', 'Aula Expositiva'], ['12', 'Jogo do saldo', 'Aula Prática']]), estado: exemplo },
  ],

  montar(ctx) {
    estiloComum(ctx.root); estiloEdu(ctx.root); estilo('diario', ESTILO); salvarSozinho(ctx, 'diario');
    let visao = VISOES[appData.get('diario.visao')] ? appData.get('diario.visao') : 'aulas', sel = null, texto = '', mes = hojeISO().slice(0, 7), turma = null, turmas = [], bases = [], aberta = false;
    const corpo = h('div.dia-corpo'), inspetor = h('aside.of-inspector'), itens = h('div.dia-itens'), pagina = remedir(h('div.dia-folha'));
    const hist = historico(ctx, () => render()), e = () => ctx.estado, st = () => e().settings, es = () => e().entries, achar = (id) => es().find((x) => x.id === id);
    const extra = (x) => { st().cais = { ...st().cais, ...x }; hist.registrar(); };
    const ordem = () => [...es()].sort((a, b) => (b.date || '9').localeCompare(a.date || '9') || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    const visiveis = () => { const q = semAcento(texto.trim()); return q ? ordem().filter((x) => semAcento(CAMPOS.map((k) => x[k] || '').join(' ')).includes(q)) : ordem(); };
    const ir = (v) => { visao = v; aberta = false; appData.set('diario.visao', v); limpar(); render(); };
    const nav = navegar(ctx, def, { visoes: VISOES, ir, rotulo: 'Diários', novo: 'Novo diário' });
    ctx.root.append(nav.fichas, h('div.pm-main', nav.lado, corpo, inspetor));
    ctx.win.data.irPara = (d) => { const x = es().find((y) => y.date === d); if (x) abrir(x.id); };
    const tituloDoc = () => [st().courseName, st().className].map((s) => String(s || '').trim()).filter(Boolean).join(', ');

    // A turma ligada e as bases curriculares são arquivos de outros apps: relê quando mudam.
    let espera = 0;
    async function lerOutros() {
      const [t, b, tu] = await Promise.all([arquivosDe('stracker'), arquivosDe('curriculum'), lerTurma(ctx.estado?.settings.cais?.turma)]);
      turmas = t.map((n) => n.path); bases = b.map((n) => n.path); turma = tu;
      if (!ctx.root.isConnected) return;
      if (visao !== 'aulas') return render();
      pintarLigacoes(); renderInspetor();
    }
    const parar = vfs.on('change', () => { clearTimeout(espera); espera = setTimeout(lerOutros, 250); }), sair = wm.on('close', (w) => { if (w === ctx.win) { parar(); sair(); clearTimeout(espera); } });
    const semRegistro = () => { const tem = new Set(es().map((x) => x.date)), hoje = hojeISO(); return turma ? turma.datas.filter((d) => d <= hoje && !tem.has(d)) : []; };
    /** Próxima aula a registrar: a primeira da turma ligada que ficou sem registro depois da última; senão, hoje. */
    function proximaData(depois = ordem().find((x) => x.date && x.date <= hojeISO())?.date || '') { return semRegistro().find((d) => d > depois) || hojeISO(); }
    /** Dia de aula seguinte, para planejar em sequência: pelas datas da turma ou pelos dias da semana que se repetem. */
    function seguinte(d) {
      if (turma) { const n = turma.datas.find((x) => x > d); if (n) return n; }
      const dias = new Set([...contar(es().filter((x) => x.date), (x) => String(meioDia(x.date).getDay()))].filter(([, n]) => n > 1).map(([k]) => +k));
      let n = somaDias(d, 1);
      for (let i = 0; i < 7 && (dias.size ? !dias.has(meioDia(n).getDay()) : meioDia(n).getDay() % 6 === 0); i++) n = somaDias(n, 1);
      return n;
    }

    // ---------------------------------------------------------------- ações
    const limpar = (menos) => { const n = es().length; e().entries = es().filter((x) => x.id === menos || !vazia(x)); if (es().length !== n) hist.registrar(); };
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDetalhes.classList.toggle('on', on); renderInspetor(); }
    function abrir(id, foco) { sel = id; aberta = true; limpar(id); if (visao !== 'aulas') { visao = 'aulas'; appData.set('diario.visao', 'aulas'); } render(); if (foco) pagina.querySelector('.dia-titulo')?.focus(); }
    function nova(date = proximaData(), x = {}) { limpar(); texto = campoBusca.value = ''; const n = entrada(date, '', x); es().push(n); hist.registrar(); abrir(n.id, true); return n; }
    function apagar(x) {
      const l = ordem(), i = l.indexOf(x); e().entries = es().filter((y) => y !== x); sel = (l[i + 1] || l[i - 1])?.id || null; aberta = false; hist.registrar(); render();
      if (!vazia(x)) aviso(ctx.root, `Aula de ${dataBR(x.date) || 'sem data'} apagada`, 'Desfazer', hist.desfazer);
    }
    function repetir(x) { const { id, createdAt, updatedAt, ...y } = JSON.parse(JSON.stringify(x)); const n = { ...entrada(seguinte(x.date || hojeISO())), ...y, date: seguinte(x.date || hojeISO()) }; es().push(n); hist.registrar(); abrir(n.id); aviso(ctx.root, `Copiada para ${dataLonga(n.date).toLowerCase()}`, 'Desfazer', hist.desfazer); }
    const menuAula = (x) => [{ label: 'Repetir na próxima aula', action: () => repetir(x) }, ...(turma ? [{ label: 'Abrir a chamada do dia', disabled: !x.date, action: () => launch('frequencia', { path: turma.path, dia: x.date }) }] : []), { sep: true }, { label: 'Apagar aula', action: () => apagar(x) }];
    /** Uma linha cria uma aula. Várias linhas coladas viram uma sequência, cada uma no dia de aula seguinte. */
    function registrar(linhas) {
      let d = '', n = null;
      for (const l of linhas) { const r = lerLinha(l); if (!r.texto) continue; d = r.data || (d ? seguinte(d) : proximaData()); es().push(n = entrada(d, r.texto)); }
      if (!n) return;
      hist.registrar(); sel = n.id; render();
      if (linhas.length > 1) aviso(ctx.root, `${plural(linhas.length, 'aula criada', 'aulas criadas')}, até ${dataBR(d)}`, 'Desfazer', hist.desfazer);
    }

    // ---------------------------------------------------------------- lista
    function item(x) {
      const fut = x.date > hojeISO(), sub = [fut && 'Planejada', x.methodology, aulas(x) > 1 && `${aulas(x)} aulas`].filter(Boolean).join(' · ') || String(x.description || '').split('\n')[0];
      return h(`div.dia-item${sel === x.id ? '.sel' : ''}${fut ? '.plano' : ''}`, { 'data-id': x.id, role: 'button', tabindex: -1 }, h('span.dia-data', h('b', x.date ? String(+x.date.slice(8)) : '–'), h('small', x.date ? diaSemana(x.date, 'short') : '')), h('div', h('b', x.topic || 'Sem conteúdo'), sub ? h('small', sub) : null));
    }
    function renderLista() {
      const y = itens.scrollTop, l = visiveis(), meses = [...new Set(l.map((x) => x.date.slice(0, 7)))];
      encher(itens, meses.map((m) => { const do1 = l.filter((x) => x.date.slice(0, 7) === m); return h('section', h('h3', m ? mesDe(m) : 'Sem data', h('span', String(do1.reduce((a, x) => a + (vazia(x) ? 0 : aulas(x)), 0)))), do1.map(item)); }), l.length ? null : h('div.edu-nada', texto ? 'Nada encontrado.' : 'As aulas registradas aparecem aqui.'));
      itens.scrollTop = y;
    }
    function rapida() {
      const i = h('input', { placeholder: 'Conteúdo da aula', 'aria-label': 'Registrar aula', title: 'Termine com “ontem” ou uma data, como 03/11' }), dica = h('small');
      i.addEventListener('input', () => { const r = lerLinha(i.value); dica.textContent = i.value.trim() ? dataLonga(r.data || proximaData(), false) : ''; });
      i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && i.value.trim()) { ev.preventDefault(); registrar([i.value]); i.value = dica.textContent = ''; } else if (ev.key === 'Escape') { i.value = dica.textContent = ''; i.blur(); } });
      i.addEventListener('paste', (ev) => { const bruto = ev.clipboardData?.getData('text/plain') || '', l = linhasDe(bruto.replace(/^(\s*\d{1,2}\/\d)/gm, '⁠$1')).map((s) => s.replace(/⁠/g, '').trim()); if (l.length > 1) { ev.preventDefault(); registrar(l); } });
      return h('label.dia-rapida', h('span', { html: ico(IC.soma) }), i, dica);
    }

    // ---------------------------------------------------------------- página da aula
    function editor(x) {
      const gravar = (k) => { x.updatedAt = new Date().toISOString(); hist.registrar(`${x.id}:${k}`); const it = itens.querySelector(`[data-id="${CSS.escape(x.id)}"]`); if (it) it.replaceWith(item(x)); nav.pintar(visao, { aulas: total() }); };
      const texto1 = (k, ph) => areaAuto(x[k], (v) => { x[k] = v; gravar(k); }, { ph, classe: '.dia-area' });
      const quando = h('button.dia-quando', { onclick: () => escolherData(quando, x.date, (d) => { if (!d) return; x.date = d; gravar('date'); render(); }) }, h('span', { html: ico(IC.calendario) }), !x.date ? 'Escolher data' : estreita(ctx) ? maiuscula(meioDia(x.date).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '')) : dataLonga(x.date));
      const passo = (n) => { x.cais = { ...x.cais, aulas: aulas(x) + n }; if (x.cais.aulas === 1) { delete x.cais.aulas; if (!Object.keys(x.cais).length) delete x.cais; } gravar('aulas'); renderEditor(); };
      const metodos = h('div.dia-metodos'), pintarMetodos = () => encher(metodos, [...METODOS, ...(x.methodology && !METODOS.includes(x.methodology) ? [x.methodology] : [])].map((m) => h(`button.pjx-ficha${x.methodology === m ? '.on' : ''}`, { 'aria-pressed': String(x.methodology === m), onclick: () => { x.methodology = x.methodology === m ? '' : m; gravar('metodo'); pintarMetodos(); } }, m)));
      const recursos = texto1('resources', 'Quadro, projetor, livro didático'), usados = h('div.dia-usados');
      const sugerir = () => { const tem = new Set(recursosDe(x).map(semAcento)); encher(usados, ranking(es().filter((y) => y !== x), recursosDe).map(([r]) => r).filter((r) => !tem.has(semAcento(r))).slice(0, 5).map((r) => h('button.pjx-ficha', { onclick: () => { x.resources = [...recursosDe(x), r].join(', '); recursos.value = x.resources; recursos.dispatchEvent(new Event('input')); } }, `+ ${r}`))); };
      recursos.addEventListener('input', sugerir);
      const mais = ib('mais', 'Opções da aula', () => { const r = mais.getBoundingClientRect(); showMenu(menuAula(x), r.left, r.bottom + 4, { owner: mais }); }), l = visiveis(), i = l.indexOf(x), titulo = areaAuto(x.topic, (v) => { x.topic = v.replace(/\n/g, ' '); gravar('topic'); }, { ph: 'Conteúdo da aula', classe: '.dia-titulo', aoEnter: () => desenv.focus() }), desenv = texto1('description', 'Como foi a aula: etapas, atividades, participação da turma');
      pintarMetodos(); sugerir();
      return h('article.dia-pagina', { 'data-id': x.id },
        h('div.dia-topo', h('button.dia-voltar', { onclick: () => { aberta = false; limpar(); render(); } }, h('span', { html: ico(IC.esq) }), 'Aulas'), quando, h('span.dia-passo', h('button', { 'aria-label': 'Menos uma aula', disabled: aulas(x) < 2, onclick: () => passo(-1), html: ico(ICD.menos) }), plural(aulas(x), 'aula', 'aulas'), h('button', { 'aria-label': 'Mais uma aula', onclick: () => passo(1), html: ico(IC.soma) })), h('span.of-grow'),
          ib('<path d="m5 12 5-5 5 5"/>', 'Aula mais recente', () => abrir(l[i - 1].id), l[i - 1] ? '' : '.apagado'), ib('<path d="m5 8 5 5 5-5"/>', 'Aula anterior', () => abrir(l[i + 1].id), l[i + 1] ? '' : '.apagado'), mais),
        titulo, h('div.dia-ligacoes'), h('h4', 'Metodologia'), metodos, h('h4', 'Desenvolvimento'), desenv, h('h4', 'Recursos'), recursos, usados, h('h4', 'Observações'), texto1('observations', 'Ausências, adiamentos, encaminhamentos'),
        x.createdAt ? h('p.dia-pe', `Registrada em ${new Date(x.createdAt).toLocaleDateString('pt-BR')}${x.updatedAt && x.updatedAt.slice(0, 10) !== x.createdAt.slice(0, 10) ? `, alterada em ${new Date(x.updatedAt).toLocaleDateString('pt-BR')}` : ''}`) : null);
    }
    /** Chamada do dia e conteúdo da Base Curricular, logo abaixo do título. */
    function pintarLigacoes() {
      const caixa = pagina.querySelector('.dia-ligacoes'), x = sel && achar(sel); if (!caixa || !x) return;
      const m = turma && x.date ? turma.dia(x.date) : null, tem = turma?.datas.includes(x.date);
      const ligar = h('button.dia-liga', { onclick: () => { const r = ligar.getBoundingClientRect(); showMenu([{ header: 'Turma do Frequência e Notas' }, ...turmas.map((p) => ({ label: semExt(p), action: () => { extra({ turma: p }); lerOutros(); } }))], r.left, r.bottom + 4, { owner: ligar }); } }, h('span', { html: ico(ICD.chamada) }), 'Ligar a uma turma');
      const base = h('button.dia-liga', { onclick: () => escolherConteudo(x, base) }, h('span', { html: ico(ICD.base) }), 'Base Curricular');
      encher(caixa, turma ? h('button.dia-liga', { title: `Abrir a chamada em ${turma.nome}`, onclick: () => launch('frequencia', { path: turma.path, dia: x.date }) }, h('span', { html: ico(ICD.chamada) }), m?.total ? [m.P && plural(m.P, 'presente', 'presentes'), m.F && plural(m.F, 'falta', 'faltas'), m.J && plural(m.J, 'justificada', 'justificadas')].filter(Boolean).join(', ') : tem ? 'Chamada por fazer' : 'Fazer a chamada') : turmas.length ? ligar : null, bases.length ? base : null);
    }
    async function escolherConteudo(x, ancora) {
      const preferida = st().cais?.base, ps = preferida && bases.includes(preferida) ? [preferida] : bases, grupos = [];
      for (const p of ps) { try { const b = JSON.parse(await vfs.readText(p)); for (const a of lista(b.areas)) for (const u of lista(a.units)) grupos.push({ nome: [ps.length > 1 && semExt(p), a.name, u.name].filter(Boolean).join(' › '), itens: lista(u.topics) }); } catch { /* arquivo de outro formato */ } }
      const filtro = h('input.pm-field', { placeholder: 'Buscar conteúdo', 'aria-label': 'Buscar conteúdo' }), l = h('div.dia-base-lista');
      const ver = () => {
        const q = semAcento(filtro.value.trim()), dados = new Set(es().map((y) => y.cais?.topico).filter(Boolean));
        encher(l, grupos.map((g) => { const pelo = g.itens.filter((t) => semAcento(`${t.title} ${t.skills || ''}`).includes(q)), its = pelo.length || !semAcento(g.nome).includes(q) ? pelo : g.itens; return its.length ? h('section', h('h5', g.nome), its.map((t) => h(`button${dados.has(t.id) ? '.dado' : ''}`, { title: dados.has(t.id) ? 'Já registrado em outra aula' : t.description || null, onclick: () => {
          closeMenu(); x.topic = t.title; if (!String(x.description || '').trim()) x.description = t.description || ''; if (!String(x.resources || '').trim()) x.resources = t.resources || '';
          x.cais = { ...x.cais, topico: t.id }; x.updatedAt = new Date().toISOString(); hist.registrar(); render();
        } }, h('span', t.title), t.skills ? h('small', t.skills) : null))) : null; }));
        if (!l.childElementCount) encher(l, h('div.edu-nada', grupos.length ? 'Nada encontrado.' : 'A base ainda não tem conteúdos.'));
      };
      filtro.addEventListener('input', ver); ver(); popover(ancora, h('div.dia-base', filtro, l)); filtro.focus();
    }
    function renderEditor() {
      const x = sel && achar(sel), y = pagina.dataset.de === sel ? pagina.scrollTop : 0;
      encher(pagina, x ? editor(x) : vazio(ICD.aulas, texto ? 'Nenhuma aula selecionada' : 'Escolha uma aula', 'O registro completo aparece aqui.')); pagina.dataset.de = sel || ''; pagina.scrollTop = y; pintarLigacoes();
    }
    const total = () => es().reduce((a, x) => a + (vazia(x) || x.date > hojeISO() ? 0 : aulas(x)), 0);

    // ---------------------------------------------------------------- visões
    function verAulas() {
      if (!es().length) {
        const c = (k, ph) => campo(st()[k], (v) => { st()[k] = v; if (!ctx.arquivo) ctx.titulo(tituloDoc() || def.nomeDoc); hist.registrar(`cfg:${k}`); }, { ph });
        return h('div.dia-comeco', vazio(ICD.aulas, 'Registre a primeira aula', 'Estes dados saem no cabeçalho do diário impresso.', h('div.dia-form', linhaCampo('Disciplina', c('courseName', 'Matemática')), linhaCampo('Turma', c('className', '9º ano A')), linhaCampo('Professor(a)', c('teacherName', 'Seu nome')), linhaCampo('Período', c('period', '1º bimestre'))), h('button.btn.primary', { onclick: () => nova() }, 'Registrar aula')));
      }
      if (!achar(sel)) sel = (visiveis().find((x) => x.date <= hojeISO()) || visiveis()[0])?.id || null;
      dupla.classList.toggle('aberta', aberta); renderLista(); renderEditor();
      return dupla;
    }
    const dupla = h('div.dia-dupla', h('div.dia-lista', rapida(), itens), pagina); // fixa: redesenhar não tira o foco do registro rápido
    function verCalendario() {
      const ini = meioDia(`${mes}-01`), d0 = somaDias(`${mes}-01`, -ini.getDay()), hoje = hojeISO(), falta = new Set(semRegistro()), andar = (n) => () => { const d = meioDia(`${mes}-15`); d.setMonth(d.getMonth() + n); mes = isoLocal(d).slice(0, 7); render(); };
      const semanas = Math.ceil((ini.getDay() + new Date(ini.getFullYear(), ini.getMonth() + 1, 0).getDate()) / 7), doMes = es().filter((x) => x.date.startsWith(mes) && !vazia(x));
      return h('div.pm-content.dia-cal', h('div.pm-head.edu-cab', h('div', h('h1', maiuscula(ini.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }).replace(' de ', ' '))), h('div.pm-sub', plural(doMes.reduce((a, x) => a + aulas(x), 0), 'aula', 'aulas'))), h('div.pm-actions', h('button.btn', { onclick: () => { mes = hoje.slice(0, 7); render(); } }, 'Hoje'), ib('esq', 'Mês anterior', andar(-1)), ib('dir', 'Próximo mês', andar(1)))),
        h('div.dia-grade', { style: { '--s': semanas } }, ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'].map((x) => h('i', x)), Array.from({ length: semanas * 7 }, (_, i) => {
          const d = somaDias(d0, i), l = es().filter((x) => x.date === d && !vazia(x));
          return h(`div.dia-cel${d.startsWith(mes) ? '' : '.fora'}${d === hoje ? '.hoje' : ''}`, { 'data-d': d }, h('b', String(+d.slice(8))), l.map((x) => h(`button${d > hoje ? '.plano' : ''}`, { title: x.topic, 'data-id': x.id }, h('span', x.topic || 'Sem conteúdo'))), falta.has(d) ? h('button.falta', { title: 'Há chamada nesse dia e nenhuma aula registrada' }, h('span', 'Sem registro')) : null);
        })), h('p.dia-ajuda', `${isTouch ? 'Toque' : 'Clique'} num dia para registrar uma aula.`));
    }
    function verResumo() {
      const l = es().filter((x) => !vazia(x) && x.date <= hojeISO()), meses = [...new Set(l.filter((x) => x.date).map((x) => x.date.slice(0, 7)))].sort(), soma = (f) => l.filter(f).reduce((a, x) => a + aulas(x), 0), semanas = new Set(l.filter((x) => x.date).map((x) => somaDias(x.date, -meioDia(x.date).getDay()))).size, plano = es().filter((x) => !vazia(x) && x.date > hojeISO()).length, falta = semRegistro();
      if (!l.length) return h('div.pm-content', vazio(ICD.resumo, 'Ainda não há aulas', 'O resumo mostra as aulas por mês, as metodologias e os recursos mais usados.', h('button.btn.primary', { onclick: () => nova() }, 'Registrar aula')));
      const cont = [...l.reduce((m, x) => m.set(x.methodology || 'Não informada', (m.get(x.methodology || 'Não informada') || 0) + aulas(x)), new Map())].sort((a, b) => b[1] - a[1]), rec = ranking(l, recursosDe).slice(0, 8);
      const colMeses = meses.map((m) => { const n = soma((x) => x.date.startsWith(m)); return { v: n, topo: String(n), r: mesDe(m, true), d: `${plural(n, 'aula', 'aulas')}|em ${mesDe(m).toLowerCase()}` }; });
      return h('div.pm-content', h('div.pm-head.edu-cab', h('div', h('h1', tituloDoc() || 'Resumo'), h('div.pm-sub', [st().period, st().schoolYear, st().teacherName].filter(Boolean).join(' · ')))),
        h('div.pm-grid.c4.dia-numeros', numero('Aulas dadas', String(total()), plural(l.length, 'registro', 'registros')), numero('Meses com aula', String(meses.length), meses.length ? `desde ${mesDe(meses[0]).toLowerCase()}` : ''), numero('Aulas por semana', semanas ? (total() / semanas).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '–', 'em média'), turma ? numero('Sem registro', String(falta.length), 'dias com chamada') : numero('Planejadas', String(plano), 'aulas futuras')),
        falta.length ? h('section.pm-card.dia-falta', h('h3', 'Dias com chamada e sem registro'), h('div', falta.slice(-24).map((d) => h('button.pjx-ficha', { title: 'Registrar essa aula', onclick: () => nova(d) }, dataBR(d).slice(0, 5))))) : null,
        h('div.pm-grid.c2', h('section.pm-card', h('h3', 'Aulas por mês'), colunas(colMeses)), h('section.pm-card', h('h3', 'Metodologias'), barras(cont.map(([r, v]) => ({ r, v, t: String(v) })))), rec.length ? h('section.pm-card', h('h3', 'Recursos mais usados'), barras(rec.map(([r, v]) => ({ r, v, t: String(v) })))) : null));
    }

    function renderInspetor() {
      if (!ctx.root.classList.contains('ins-on') || inspetor.contains(document.activeElement)) return;
      const c = (k, rotulo, ph) => linhaCampo(rotulo, campo(st()[k], (v) => { st()[k] = v; if (!ctx.arquivo) ctx.titulo(tituloDoc() || def.nomeDoc); hist.registrar(`cfg:${k}`); }, { ph }));
      const nomes = (l, atual) => [['', 'Nenhuma'], ...(atual && !l.includes(atual) ? [[atual, `${semExt(atual)} (não encontrada)`]] : []), ...l.map((p) => [p, semExt(p)])];
      encher(inspetor, topoDetalhes('Diário', () => detalhes(false)), group('Identificação', c('courseName', 'Disciplina', 'Matemática'), c('className', 'Turma', '9º ano A'), c('teacherName', 'Professor(a)', 'Nome'), c('period', 'Período', '1º bimestre'), c('schoolYear', 'Ano letivo', hojeISO().slice(0, 4))),
        group('Turma do Frequência e Notas', select(nomes(turmas, st().cais?.turma), st().cais?.turma || '', (v) => { document.activeElement.blur(); extra({ turma: v || undefined }); lerOutros(); }), h('div.of-muted', turma ? `${plural(turma.alunos, 'aluno', 'alunos')} e ${plural(turma.datas.length, 'data de aula', 'datas de aula')}. A chamada de cada dia aparece na aula.` : 'Mostra a chamada do dia em cada aula e aponta os dias sem registro.')),
        group('Base Curricular', select(nomes(bases, st().cais?.base).map(([v, l]) => [v, v ? l : 'Todas']), st().cais?.base || '', (v) => { document.activeElement.blur(); extra({ base: v || undefined }); renderInspetor(); }), h('div.of-muted', bases.length ? 'De onde vêm os conteúdos sugeridos na aula.' : 'Crie uma base no app Base Curricular para escolher conteúdos daqui.')));
    }
    function render() {
      if (hist.novo()) { sel = null; texto = campoBusca.value = ''; aberta = false; mes = hojeISO().slice(0, 7); if (!ctx.arquivo && tituloDoc()) ctx.titulo(tituloDoc()); if (!es().length) visao = 'aulas'; lerOutros(); }
      const y = corpo.dataset.v === visao ? corpo.firstChild?.scrollTop : 0;
      const tela = { aulas: verAulas, calendario: verCalendario, resumo: verResumo }[visao](); if (corpo.firstChild !== tela) encher(corpo, tela); if (visao !== 'aulas') corpo.firstChild.scrollTop = y; corpo.dataset.v = visao;
      if (pagina.isConnected) { mostrarEm(itens, itens.querySelector('.dia-item.sel'), [30, -999, 8, -999]); }
      nav.pintar(visao, { aulas: total() }); renderInspetor();
    }

    // ---------------------------------------------------------------- mouse, toque e teclado
    corpo.addEventListener('click', (ev) => {
      const it = ev.target.closest('.dia-item'); if (it) return abrir(it.dataset.id);
      const c = ev.target.closest('.dia-cel'); if (!c) return null;
      const b = ev.target.closest('[data-id]'); return b ? abrir(b.dataset.id) : nova(c.dataset.d);
    });
    onContext(corpo, (ev) => { const x = achar(ev.target.closest?.('[data-id]')?.dataset.id); if (x && !ev.target.closest('textarea')) showMenu(menuAula(x), ev.clientX, ev.clientY); });
    teclas(ctx, hist, (ev, digitando) => {
      if (digitando || ev.metaKey || ev.ctrlKey || ev.altKey || folhaAberta(ctx)) return;
      const v = Object.keys(VISOES)[+ev.key - 1];
      if (v) ir(v); else if (ev.key === 'n' || ev.key === 'N') { ev.preventDefault(); nova(); } else if (ev.key === '/') { ev.preventDefault(); campoBusca.focus(); }
      else if (visao === 'aulas' && sel && /^Arrow(Up|Down)$/.test(ev.key)) { const l = visiveis(), n = l[l.findIndex((x) => x.id === sel) + (ev.key === 'ArrowUp' ? -1 : 1)]; if (n) { ev.preventDefault(); abrir(n.id); } }
      else if (visao === 'aulas' && sel && (ev.key === 'Backspace' || ev.key === 'Delete')) { ev.preventDefault(); apagar(achar(sel)); } else if (visao === 'aulas' && sel && ev.key === 'Enter' && !ev.target.closest?.('button')) { ev.preventDefault(); pagina.querySelector('.dia-titulo')?.focus(); }
    });

    const campoBusca = busca('Buscar aula', (v) => { texto = v; if (v && visao !== 'aulas') visao = 'aulas'; if (visao === 'aulas' && es().length) { if (!visiveis().some((x) => x.id === sel)) sel = visiveis()[0]?.id || null; render(); } }), btnDetalhes = bigBtn('format', 'Detalhes', () => detalhes());
    const cronologica = () => ordem().filter((x) => !vazia(x)).reverse();
    return {
      render, foco: () => corpo.querySelector('.dia-form input')?.focus(), barra: [campoBusca, bigBtn('plus', 'Nova aula', () => nova()), btnDetalhes],
      menus: () => ({
        Editar: menuEditar(hist),
        Aula: [{ label: 'Nova aula', shortcut: 'N', action: () => nova() }, { label: 'Repetir na próxima aula', disabled: !sel || !achar(sel), action: () => repetir(achar(sel)) }, { label: 'Apagar aula', shortcut: '⌫', disabled: !sel || !achar(sel), action: () => apagar(achar(sel)) }, { sep: true }, ...Object.entries(VISOES).map(([k, [label]], i) => ({ label, shortcut: String(i + 1), checked: visao === k, action: () => ir(k) })), { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => detalhes() }],
      }),
      exportar: [{ label: 'Aulas em CSV (planilha)', action: () => baixarCSV([['Data', 'Aulas', 'Conteúdo', 'Desenvolvimento', 'Metodologia', 'Recursos', 'Observações'], ...cronologica().map((x) => [dataBR(x.date), aulas(x), x.topic, x.description, x.methodology, x.resources, x.observations])], nomeDoc(ctx)) }],
      imprimir: () => `<style>@page{size:A4;margin:1.5cm}${IMPRESSO}td{font-size:9pt}.d{color:#48484a;white-space:pre-line}.a{display:flex;gap:50px;margin-top:52px;break-inside:avoid}.a div{flex:1;border-top:1px solid #1d1d1f;padding-top:5px;text-align:center;color:#6e6e73}</style><h1>Diário de Classe</h1><div class="s">${escHTML([st().courseName, st().className, st().teacherName && `Prof. ${st().teacherName}`, st().period, st().schoolYear].filter(Boolean).join(' · '))}<br>${plural(total(), 'aula dada', 'aulas dadas')} · Impresso em ${new Date().toLocaleDateString('pt-BR')}</div><table><thead><tr><th style="width:62px">Data</th><th style="width:34px">Aulas</th><th>Conteúdo</th><th style="width:92px">Metodologia</th><th style="width:100px">Recursos</th><th style="width:110px">Observações</th></tr></thead><tbody>${cronologica().map((x) => `<tr><td>${dataBR(x.date)}</td><td class="c">${aulas(x)}</td><td><b>${escHTML(x.topic)}</b>${x.description ? `<div class="d">${escHTML(x.description)}</div>` : ''}</td><td>${escHTML(x.methodology)}</td><td>${escHTML(x.resources)}</td><td>${escHTML(x.observations)}</td></tr>`).join('') || '<tr><td colspan="6">Nenhuma aula registrada.</td></tr>'}</tbody></table><div class="a"><div>Professor(a)</div><div>Coordenação</div></div>`,
    };
  },
};
export default { ...def, launch: abrirUltimo(def) };

const ESTILO = `
.dia-corpo { flex: 1; min-width: 0; display: flex; } .dia-corpo > * { flex: 1; min-width: 0; } .pm-diario .of-inspector { width: 270px; }
.dia-dupla { display: flex; min-height: 0; } .dia-lista { width: 292px; flex: none; display: flex; flex-direction: column; border-right: 1px solid var(--separator); background: var(--pm-card-2); min-height: 0; } .dia-itens { flex: 1; overflow-y: auto; padding: 0 8px 20px; position: relative; }
.dia-rapida { display: flex; align-items: center; gap: 7px; margin: 10px 10px 4px; padding: 0 9px; min-height: 30px; border-radius: 8px; background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .05); } .dia-rapida:focus-within { box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .4); } .dia-rapida span { display: grid; color: var(--accent); } .dia-rapida svg { width: 15px; height: 15px; } .dia-rapida input { flex: 1; min-width: 0; border: 0; outline: none; background: none; color: var(--text); font: 13px var(--font); height: 30px; padding: 0; } .dia-rapida small { color: var(--accent); font-size: 11px; white-space: nowrap; }
.dia-itens h3 { position: sticky; top: 0; z-index: 1; margin: 0; padding: 10px 8px 5px; font-size: 12px; font-weight: 650; color: var(--text-2); background: var(--pm-card-2); display: flex; justify-content: space-between; } .dia-itens h3 span { font-weight: 500; font-variant-numeric: tabular-nums; }
.dia-item { display: flex; gap: 11px; align-items: center; padding: 7px 8px; border-radius: 9px; outline: none; } .dia-item:hover { background: var(--hover); } .dia-item.sel { background: var(--accent); color: #fff; } .dia-item > div { min-width: 0; flex: 1; } .dia-item div b { font-weight: 550; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .dia-item div small { display: block; color: var(--text-2); font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; margin-top: 1px; }
.dia-data { width: 36px; height: 38px; border-radius: 8px; flex: none; display: grid; place-content: center; justify-items: center; background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .06); } .dia-data b { font-size: 15px; line-height: 1.1; font-weight: 650; } .dia-data small { font-size: 10px; line-height: 1.1; color: #ff3b30; } .dia-item.plano .dia-data { background: none; box-shadow: inset 0 0 0 1px var(--text-3); } .dia-item.plano:not(.sel) div b { color: var(--text-2); } .dia-item.sel .dia-data { background: rgba(255, 255, 255, .2); box-shadow: none; } .dia-item.sel small { color: rgba(255, 255, 255, .85); }
.dia-folha { flex: 1; min-width: 0; overflow-y: auto; background: var(--win-bg); container: diaf / inline-size; } .dia-pagina { max-width: 720px; margin: 0 auto; padding: 18px 34px 50px; } .dia-topo { display: flex; align-items: center; gap: 8px; margin: 0 -6px 12px; } .dia-topo .apagado { opacity: .25; pointer-events: none; }
.dia-quando { display: inline-flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 8px; border: 0; border-radius: 8px; background: var(--field-bg); color: var(--text); font-weight: 550; white-space: nowrap; min-width: 0; } .dia-quando:hover { background: var(--selected); } .dia-quando span { display: grid; color: #ff3b30; } .dia-quando svg { width: 16px; height: 16px; } .dia-passo { display: inline-flex; align-items: center; gap: 3px; height: 28px; border-radius: 8px; background: var(--field-bg); color: var(--text-2); font-size: 12px; white-space: nowrap; } .dia-passo button { width: 24px; height: 28px; border: 0; background: none; color: var(--text); padding: 0; display: grid; place-items: center; border-radius: 8px; } .dia-passo button:hover { background: var(--selected); } .dia-passo button[disabled] { opacity: .3; } .dia-passo svg { width: 13px; height: 13px; } .dia-voltar { display: none; border: 0; background: none; color: var(--accent); align-items: center; padding: 0; } .dia-voltar span { display: grid; } .dia-voltar svg { width: 20px; height: 20px; margin-left: -4px; }
.dia-titulo { width: 100%; border: 0; outline: none; background: none; color: var(--text); font: 700 25px/1.25 var(--font); letter-spacing: -.015em; padding: 2px 0; } .dia-titulo::placeholder { color: var(--text-3); } .dia-pagina h4 { margin: 20px 0 6px; font-size: 12px; font-weight: 650; color: var(--text-2); } .dia-area { width: calc(100% + 20px); margin: 0 -10px; border: 0; outline: none; border-radius: 8px; background: none; color: var(--text); font: 14px/1.55 var(--font); padding: 6px 10px; } .dia-area::placeholder { color: var(--text-3); } .dia-area:hover { background: var(--pm-soft); } .dia-area:focus { background: var(--pm-soft); box-shadow: 0 0 0 2px rgba(var(--accent-rgb), .35); }
.dia-metodos, .dia-usados { display: flex; flex-wrap: wrap; gap: 6px; } .dia-usados { margin-top: 6px; } .dia-usados .pjx-ficha { height: 22px; font-size: 11.5px; color: var(--text-2); background: none; box-shadow: inset 0 0 0 1px var(--pm-line); } .dia-usados .pjx-ficha:hover { color: var(--text); background: var(--hover); } .dia-ligacoes { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 8px; } .dia-ligacoes:empty { display: none; } .dia-liga { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px 0 7px; border: 0; border-radius: 8px; background: rgba(var(--accent-rgb), .1); color: var(--accent); font-size: 12.5px; font-weight: 550; } .dia-liga:hover { background: rgba(var(--accent-rgb), .18); } .dia-liga span { display: grid; } .dia-liga svg { width: 16px; height: 16px; } .dia-pe { margin: 28px 0 0; color: var(--text-2); font-size: 11.5px; }
.dia-base { width: 310px; } .dia-base-lista { max-height: 320px; overflow-y: auto; margin: 8px -4px -4px; } .dia-base h5 { margin: 8px 6px 3px; font-size: 11px; color: var(--text-2); } .dia-base-lista button { width: 100%; border: 0; background: none; color: var(--text); text-align: left; padding: 5px 6px; border-radius: 6px; display: grid; gap: 1px; } .dia-base-lista button:hover { background: var(--accent); color: #fff; } .dia-base-lista small { color: var(--text-2); font-size: 11px; } .dia-base-lista button:hover small { color: rgba(255, 255, 255, .85); } .dia-base-lista .dado span { text-decoration: line-through; text-decoration-color: var(--text-3); }
.dia-comeco { overflow: auto; display: grid; align-items: center; background: var(--pm-card-2); } .dia-comeco .edu-acoes { flex-direction: column; align-items: center; gap: 14px; } .dia-form { display: grid; gap: 8px; width: 300px; text-align: left; } .dia-form .edu-campo > span:first-child { flex: 0 0 84px; } .dia-form .pm-field { background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .05); } .dia-form .pm-field:focus { box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .4); }
.dia-cal { display: flex; flex-direction: column; } .dia-cal .pm-actions { margin-left: auto !important; } .dia-grade { flex: 1; min-height: 420px; display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); grid-template-rows: auto repeat(var(--s), minmax(0, 1fr)); background: var(--pm-card); border-radius: 12px; overflow: hidden; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 3px rgba(0, 0, 0, .06); } .dia-grade > i { font: 600 11px var(--font); color: var(--text-2); text-align: right; padding: 7px 9px; } .dia-cel { border-top: 1px solid var(--pm-line); border-right: 1px solid var(--pm-line); padding: 4px; display: flex; flex-direction: column; gap: 3px; overflow: hidden; min-height: 62px; } .dia-cel:nth-child(7n) { border-right: 0; } .dia-cel:hover { background: var(--pm-soft); } .dia-cel > b { align-self: flex-end; min-width: 22px; height: 22px; display: grid; place-items: center; border-radius: 11px; font-weight: 500; font-size: 12.5px; } .dia-cel.fora > b { color: var(--text-3); } .dia-cel.hoje > b { background: #ff3b30; color: #fff; font-weight: 650; }
.dia-cel button { border: 0; border-radius: 5px; background: rgba(var(--accent-rgb), .14); color: color-mix(in srgb, var(--accent) 72%, var(--pjx-tinta)); font-size: 11.5px; line-height: 1.25; padding: 2px 6px; text-align: left; } .dia-cel button span { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .dia-cel .plano { background: none; box-shadow: inset 0 0 0 1px rgba(var(--accent-rgb), .45); } .dia-cel .falta { background: none; color: var(--text-2); box-shadow: inset 0 0 0 1px var(--text-3); } .dia-ajuda { text-align: center; color: var(--text-2); font-size: 11.5px; margin: 10px 0 0; } .dia-numeros, .dia-falta { margin-bottom: 14px; } .dia-falta div { display: flex; flex-wrap: wrap; gap: 6px; }
.dia-mini { position: absolute; inset: 0; background: #fff; padding: 10px; display: grid; align-content: start; gap: 6px; text-align: left; font: 8px/1.25 -apple-system, Helvetica; color: #1d1d1f; } .dia-mini > div { display: flex; gap: 6px; align-items: center; } .of-tpl .dia-mini b { width: 18px; height: 20px; border-radius: 4px; display: grid; place-items: center; font-size: 8.5px; box-shadow: 0 0 0 .5px #d1d1d6; flex: none; } .dia-mini i { display: block; font-style: normal; color: #8e8e93; font-size: 6.5px; } .dia-mini:empty::after { content: ""; height: 108px; background: repeating-linear-gradient(transparent 0 17px, #e5e5ea 17px 18px); }
@container diaf (max-width: 470px) { .dia-pagina { padding: 16px 20px 40px; } .dia-topo { flex-wrap: wrap; } .dia-topo .of-grow { flex: 0; } .dia-titulo { font-size: 22px; } }
@container pjx (max-width: 900px) { .dia-lista { width: 244px; } .dia-pagina { padding: 16px 22px 40px; } }
@container pjx (max-width: 760px) { .dia-lista { width: 100%; border: 0; } .dia-dupla .dia-folha { display: none; } .dia-dupla.aberta .dia-lista { display: none; } .dia-dupla.aberta .dia-folha { display: block; } .dia-pagina { padding: 12px 18px 40px; } .dia-voltar { display: inline-flex; } .dia-topo { flex-wrap: wrap; margin: 0 -4px 10px; } .dia-topo .of-grow { display: none; } .dia-topo > .pm-ib:last-child { margin-left: auto; } .dia-topo > .pm-ib:not(:last-child) { display: none; } .dia-item.sel { background: none; color: var(--text); } .dia-item.sel .dia-data { background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .06); } .dia-item.sel small { color: var(--text-2); } .dia-item.sel .dia-data small { color: #ff3b30; } .dia-grade { min-height: 360px; flex: none; } .dia-cel { min-height: 54px; } .dia-cel button { height: 7px; padding: 0; border-radius: 4px; background: var(--accent); } .dia-cel button span { display: none; } .dia-cel .falta, .dia-cel .plano { background: none; } }
`;
