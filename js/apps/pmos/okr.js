// OKRs — objetivos com resultados-chave, valor atual, meta, confiança, período e responsáveis.
// Arquivo .okr do PMOS: lista de { id, text, cycle, keyResults: [{ id, text, current, target, unit, confidence }] }.
// Só do Cais, na chave "cais" de cada objetivo e resultado: responsável, nota, valor inicial (metas de redução) e histórico dos valores.
import { h, clamp } from '../../util.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { group, escHTML, ico } from '../escritorio/comum.js';
import { IC, areaAuto, arrastavel, avatar, aviso, barras, busca, campoPessoa, diasAte, encher, estreita, historico, ib, menuEditar, nomeDoc, plural, posicaoSolta, segmentos, semAcento, teclas, topoDetalhes, transicao } from './kanban.js';
import { areaViva, estiloLista, exportarTabela, ficha, folha, hojeExtenso, lerValor, painel, ponto } from './5w2h.js';

const SAUDE = { trilho: ['No trilho', '#34c759'], risco: ['Em risco', '#ff9500'], fora: ['Fora do trilho', '#ff3b30'] };
const CONF = { alta: ['Alta', '#34c759', 3], media: ['Média', '#ff9500', 2], baixa: ['Baixa', '#ff3b30', 1] };
const kr = (text = '', x = {}) => ({ id: novoId('kr'), text, current: null, target: null, unit: '', confidence: 'media', ...x }), objetivo = (text = '', cycle = '', keyResults = [kr()], cais) => ({ id: novoId('obj'), text, cycle, keyResults, ...(cais ? { cais } : {}) });
const numero = (n) => (n == null ? '' : Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 }));
/** Mesma conta do PMOS (atual ÷ meta, até 100%); com valor inicial, mede o caminho andado entre ele e a meta. */
export function progresso(k) {
  const ini = k.cais?.inicio, a = k.current ?? (ini ?? 0), t = k.target;
  if (t == null || (ini == null && t <= 0)) return 0;
  return ini != null && ini !== t ? clamp(((a - ini) / (t - ini)) * 100, 0, 100) : clamp((a / t) * 100, 0, 100);
}
const andamento = (o) => (o.keyResults.length ? o.keyResults.reduce((s, k) => s + progresso(k), 0) / o.keyResults.length : 0);
const saude = (p) => (p >= 70 ? 'trilho' : p >= 40 ? 'risco' : 'fora');
const trimestre = (n = 0) => { const d = new Date(), q = Math.floor(d.getMonth() / 3) + n; return `Q${(((q % 4) + 4) % 4) + 1}/${d.getFullYear() + Math.floor(q / 4)}`; };
/** "Q4/2026", "T4 2026", "S2/2026" e "2026" → quanto do período já passou (0 a 1); null se não der para saber. */
function decorrido(ciclo) {
  const m = /(?:([qt])\s*([1-4])|(s)\s*([12]))?\s*[/ .-]?\s*(20\d\d)\b/i.exec(ciclo || ''); if (!m) return null;
  const [mes, dura] = m[2] ? [(m[2] - 1) * 3, 3] : m[4] ? [(m[4] - 1) * 6, 6] : [0, 12], a = new Date(+m[5], mes, 1), b = new Date(+m[5], mes + dura, 1);
  return clamp((Date.now() - a) / (b - a), 0, 1);
}
const anel = (pct, cor, r = 19, l = 5) => { const c = 2 * Math.PI * r, t = 2 * r + l + 1; return `<svg viewBox="0 0 ${t} ${t}" width="${t}" height="${t}" fill="none" stroke-width="${l}"><circle cx="${t / 2}" cy="${t / 2}" r="${r}" stroke="var(--pm-line)"/><circle class="okr-arco" cx="${t / 2}" cy="${t / 2}" r="${r}" stroke="${cor}" stroke-linecap="round" stroke-dasharray="${Math.max(pct > 0 ? .1 : 0, (pct / 100) * c)} ${c}" ${pct > 0 ? '' : 'opacity="0"'} transform="rotate(-90 ${t / 2} ${t / 2})"/></svg>`; };
const M = {
  equipe: () => [
    objetivo('Responder mais rápido às unidades', trimestre(), [kr('Pedidos respondidos em até 48 horas', { current: 62, target: 90, unit: '%', confidence: 'media' }), kr('Reduzir a fila de pendências', { current: 85, target: 40, unit: 'casos', confidence: 'baixa', cais: { inicio: 120 } })], { responsavel: 'Ana Souza' }),
    objetivo('Entregar com previsibilidade', trimestre(), [kr('Entregas no prazo combinado', { current: 8, target: 10, unit: 'entregas', confidence: 'alta' }), kr('Planos validados com as áreas', { current: 3, target: 4, unit: 'planos', confidence: 'alta' })], { responsavel: 'Bruno Lima' }),
    objetivo('Cuidar da qualidade dos dados', trimestre(), [kr('Cadastros revisados', { current: 340, target: 1000, unit: 'cadastros', confidence: 'media' })], { responsavel: 'Carla Dias' }),
  ],
  pessoal: () => [objetivo('Voltar a correr', trimestre(), [kr('Treinos no mês', { current: 5, target: 12, unit: 'treinos', confidence: 'alta' }), kr('Distância mais longa', { current: 4, target: 10, unit: 'km' })]), objetivo('Ler mais', String(new Date().getFullYear()), [kr('Livros terminados', { current: 7, target: 12, unit: 'livros' })])],
};
const mini = (l) => `<div class="okr-mini">${l.map((o) => { const p = Math.round(andamento(o)), c = SAUDE[saude(p)][1]; return `<div><b>${escHTML(o.text) || '<i></i>'}<u style="color:${c}">${o.text ? `${p}%` : ''}</u></b>${o.keyResults.map((k) => `<span>${escHTML(k.text) || '<i></i>'}<em><s style="width:${progresso(k)}%;background:${c}"></s></em></span>`).join('')}</div>`; }).join('')}</div>`;

export default {
  id: 'okr', nome: 'OKRs', ext: 'okr', nomeDoc: 'OKRs', largura: 1180, altura: 750,
  vazio: () => [],
  ler(texto) {
    const raw = JSON.parse(texto), l = Array.isArray(raw) ? raw : raw?.objectives, n = (v) => (v == null || v === '' ? null : lerValor(v));
    if (!Array.isArray(l)) throw new Error('não é um arquivo de OKRs');
    return l.filter((o) => o && typeof o === 'object').map((o) => ({
      ...o, id: String(o.id || novoId('obj')), text: String(o.text ?? ''), cycle: String(o.cycle ?? ''),
      keyResults: (Array.isArray(o.keyResults) ? o.keyResults : []).filter(Boolean).map((k) => ({ ...k, id: String(k.id || novoId('kr')), text: String(k.text ?? ''), current: n(k.current), target: n(k.target), unit: String(k.unit ?? ''), confidence: CONF[k.confidence] ? k.confidence : 'media' })),
    }));
  },
  gravar: (e) => e.filter((o) => o.text.trim() || o.keyResults.some(cheio)).map((o) => enxuto({ ...o, text: o.text.trim(), cycle: o.cycle.trim(), keyResults: o.keyResults.filter((k) => cheio(k) || o.keyResults.length === 1).map((k) => enxuto({ ...k, text: k.text.trim() })) })),
  modelos: [{ nome: 'Em branco', preview: mini([objetivo('', '', [kr(), kr()]), objetivo('', '', [kr()])]), estado: () => [objetivo('', trimestre())] }, { nome: 'Equipe', desc: 'Três objetivos do trimestre', preview: mini(M.equipe()), estado: M.equipe }, { nome: 'Pessoal', desc: 'Hábitos e metas', preview: mini(M.pessoal()), estado: M.pessoal }],

  montar(ctx) {
    estiloLista(ctx.root); estilo('okr', ESTILO);
    let sel = null, texto = '', visao = { tipo: '', v: '' }; const fechados = new Set();
    const lado = h('aside.pm-side'), filtros = h('div.qld-filtros.okr-fichas'), topo = h('div'), corpo = h('div.okr-lista'), conteudo = h('div.pm-content.okr-conteudo', topo, corpo);
    const hist = historico(ctx, () => transicao(corpo, '.okr-obj', render)), det = painel(ctx, () => { const r = sel && achar(sel); return r ? [sel, ...(r.k ? fichaKR(r) : fichaObj(r))] : ['', ...resumo()]; });
    ctx.root.append(filtros, h('div.pm-main', lado, conteudo, det.el));

    const os = () => ctx.estado, achar = (id) => { for (const o of os()) { if (o.id === id) return { o }; const k = o.keyResults.find((x) => x.id === id); if (k) return { o, k }; } return null; };
    const uteis = () => os().filter((o) => o.text.trim() || o.keyResults.some(cheio)), donos = (o) => [o.cais?.responsavel, ...o.keyResults.map((k) => k.cais?.responsavel)].map((n) => (n || '').trim()).filter(Boolean);
    const nomes = () => [...new Set(os().flatMap(donos))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const noFiltro = { saude: (o, v) => saude(andamento(o)) === v, conf: (o) => o.keyResults.some((k) => k.confidence === 'baixa'), ciclo: (o, v) => o.cycle.trim() === v, dono: (o, v) => donos(o).includes(v) };
    const casa = (o) => (!visao.tipo || noFiltro[visao.tipo](o, visao.v) || o.id === sel || o.keyResults.some((k) => k.id === sel)) && (!texto.trim() || semAcento([o.text, o.cycle, ...donos(o), ...o.keyResults.map((k) => k.text)].join(' ')).includes(semAcento(texto.trim())));
    const visiveis = () => os().filter(casa), mudar = (k) => { hist.registrar(k); render(); }, deslizar = (fn) => transicao(corpo, '.okr-obj', fn);
    const el = (id) => corpo.querySelector(`[data-id="${CSS.escape(id)}"]`), focar = (id) => { const c = el(id)?.querySelector('.okr-txt textarea'); if (!c) return; c.focus(); c.setSelectionRange(c.value.length, c.value.length); el(id).scrollIntoView({ block: 'nearest' }); };

    // ---------------------------------------------------------------- ações
    function selecionar(id) { if (sel === id) return; sel = id; corpo.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel')); if (id) el(id)?.classList.add('sel'); det.render(); }
    const ver = (tipo, v = '') => { const mesma = visao.tipo === tipo && visao.v === v; visao = mesma ? { tipo: '', v: '' } : { tipo, v }; sel = null; deslizar(render); };
    function novoObjetivo() { const n = objetivo('', visao.tipo === 'ciclo' ? visao.v : os()[os().length - 1]?.cycle || trimestre()); texto = campoBusca.value = ''; if (visao.tipo !== 'ciclo') visao = { tipo: '', v: '' }; os().push(n); sel = n.id; mudar(); focar(n.id); }
    function novoKR(o, depois) { const n = kr(); fechados.delete(o.id); o.keyResults.splice(depois ? o.keyResults.indexOf(depois) + 1 : o.keyResults.length, 0, n); sel = n.id; mudar(); focar(n.id); }
    /** Grava o valor atual e guarda um ponto por dia no histórico. */
    function atualizar(k, v, chave) {
      const antes = k.current; k.current = v;
      if (v !== antes) { const l = [...(k.cais?.historico || [])], hoje = hojeISO(); if (!l.length && antes != null) l.push({ d: hoje, v: antes }); if (l.length > 1 && l[l.length - 1].d === hoje) l[l.length - 1] = { d: hoje, v }; else l.push({ d: hoje, v }); k.cais = { ...k.cais, historico: l.slice(-60) }; }
      hist.registrar(chave);
    }
    function apagar(id, quieto) {
      const { o, k } = achar(id), lista = k ? o.keyResults : os(), x = k || o, i = lista.indexOf(x), viz = k ? (lista[i - 1] || o).id : lista[i - 1]?.id;
      lista.splice(i, 1); sel = null; deslizar(() => mudar());
      if (quieto) { if (viz) focar(viz); } else { if (estreita(ctx)) det.abrir(false); aviso(ctx.root, `“${x.text || (k ? 'Resultado' : 'Objetivo')}” apagado`, 'Desfazer', hist.desfazer); }
    }
    function repetir(o) { // leva o objetivo para o período seguinte, com os resultados zerados
      const m = /^([qt])([1-4])\/(\d{4})$/i.exec(o.cycle.trim()), prox = m ? (m[2] < 4 ? `${m[1]}${+m[2] + 1}/${m[3]}` : `${m[1]}1/${+m[3] + 1}`) : trimestre(1);
      const n = { ...JSON.parse(JSON.stringify(o)), id: novoId('obj'), cycle: prox }; n.keyResults = n.keyResults.map((k) => { const { historico: _h, ...c } = k.cais || {}; return { ...k, id: novoId('kr'), current: c.inicio ?? null, cais: c }; });
      os().splice(os().indexOf(o) + 1, 0, n); visao = { tipo: '', v: '' }; sel = n.id; deslizar(() => mudar()); el(n.id)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    const mover = (o, n) => { const i = os().indexOf(o); if (!os()[i + n]) return; os().splice(i, 1); os().splice(i + n, 0, o); deslizar(() => mudar()); };
    const menuConf = (k, e) => { const r = e.currentTarget.getBoundingClientRect(); showMenu([{ header: 'Confiança em chegar à meta' }, ...Object.entries(CONF).map(([c, [label]]) => ({ label, checked: k.confidence === c, action: () => { k.confidence = c; mudar(); } }))], r.left, r.bottom + 4); };
    function menu(id, x, y) {
      const { o, k } = achar(id); selecionar(id);
      showMenu(k ? [{ label: 'Detalhes', action: () => det.abrir(true) }, { label: 'Novo resultado abaixo', action: () => novoKR(o, k) }, { label: 'Confiança', submenu: Object.entries(CONF).map(([c, [label]]) => ({ label, checked: k.confidence === c, action: () => { k.confidence = c; mudar(); } })) }, { sep: true }, { label: 'Apagar resultado', action: () => apagar(id) }]
        : [{ label: 'Novo resultado-chave', action: () => novoKR(o) }, { label: 'Detalhes', action: () => det.abrir(true) }, { label: fechados.has(id) ? 'Abrir' : 'Recolher', action: () => dobrar(o) }, { label: 'Copiar para o próximo período', action: () => repetir(o) }, { sep: true }, { label: 'Mover para cima', disabled: os().indexOf(o) === 0, action: () => mover(o, -1) }, { label: 'Mover para baixo', disabled: os().indexOf(o) === os().length - 1, action: () => mover(o, 1) }, { sep: true }, { label: 'Apagar objetivo', action: () => apagar(id) }], x, y);
    }
    const dobrar = (o) => { if (!fechados.delete(o.id)) fechados.add(o.id); render(); };
    const opcoes = (id) => ib('mais', 'Opções', (e) => { const r = e.currentTarget.getBoundingClientRect(); menu(id, r.left, r.bottom + 4); }, '.pjx-some');

    // ---------------------------------------------------------------- desenho
    const campoNumero = (valor, aoMudar, ph, rotulo) => { const c = h('input.okr-num', { value: numero(valor), placeholder: ph, inputmode: 'decimal', 'aria-label': rotulo, size: Math.max(2, numero(valor).length) }); c.addEventListener('input', () => { c.size = Math.max(2, c.value.length); aoMudar(c.value.trim() ? lerValor(c.value) : null); }); c.addEventListener('focus', () => c.select()); c.addEventListener('keydown', (e) => { if (e.key === 'Enter') c.blur(); }); return c; };
    /** Barra de progresso que também é controle: arraste para atualizar o valor atual. */
    function regua(k, o) {
      const p = progresso(k), cor = SAUDE[saude(p)][1], r = h('div.okr-regua', { role: 'slider', 'aria-label': `Progresso: ${k.text}`, 'aria-valuenow': Math.round(p), title: k.target == null ? 'Informe a meta para acompanhar' : 'Arraste para atualizar o valor atual', style: { '--p': `${p}%`, '--c': cor } }, h('i'), k.target == null ? null : h('b'));
      const passo = (v) => { const vao = Math.abs(k.target - (k.cais?.inicio ?? 0)), u = vao > 400 ? 10 : vao > 20 ? 1 : vao > 4 ? (Number.isInteger(k.target) ? 1 : .5) : .1; return +(Math.round(v / u) * u).toFixed(2); };
      r.addEventListener('pointerdown', (e) => {
        if (e.button > 0 || k.target == null) return;
        e.preventDefault(); selecionar(k.id);
        const ir = (ev) => { const q = r.getBoundingClientRect(), f = clamp((ev.clientX - q.left) / q.width, 0, 1), ini = k.cais?.inicio ?? 0, v = passo(ini + (k.target - ini) * f); if (v !== k.current) { atualizar(k, v, `atual:${k.id}`); const n = progresso(k); r.style.setProperty('--p', `${n}%`); r.style.setProperty('--c', SAUDE[saude(n)][1]); const c = el(k.id)?.querySelector('.okr-num'); if (c) { c.value = numero(v); c.size = Math.max(2, c.value.length); } const t = el(k.id)?.querySelector('.okr-pct'); if (t) t.textContent = `${Math.round(n)}%`; medir(o); } };
        const fim = () => { removeEventListener('pointermove', ir, true); removeEventListener('pointerup', fim, true); removeEventListener('pointercancel', fim, true); r.classList.remove('pega'); render(); };
        r.classList.add('pega'); ir(e); addEventListener('pointermove', ir, true); addEventListener('pointerup', fim, true); addEventListener('pointercancel', fim, true);
      });
      return r;
    }
    function areaTexto(x, ph, { enter, vazio }) {
      const c = areaViva(x.text, (v) => { x.text = v.replace(/\n/g, ' '); hist.registrar(`texto:${x.id}`); renderLado(); det.render(); }, { ph, classe: '.okr-txt' });
      c.campo.addEventListener('focus', () => selecionar(x.id));
      c.campo.addEventListener('keydown', (e) => {
        const t = c.campo, cs = [...corpo.querySelectorAll('.okr-txt textarea')], p = cs.indexOf(t), ir = (n) => { if (cs[p + n]) { e.preventDefault(); cs[p + n].focus(); } };
        if (e.isComposing) return;
        if (e.key === 'Enter') { e.preventDefault(); if (x.text.trim()) enter(); else t.blur(); } else if (e.key === 'Backspace' && !t.value && vazio()) { e.preventDefault(); apagar(x.id, true); }
        else if (e.key === 'ArrowUp' && !t.selectionEnd) ir(-1); else if (e.key === 'ArrowDown' && t.selectionStart === t.value.length) ir(1);
      });
      return c;
    }
    const linhaKR = (k, o, i) => h(`div.okr-kr${sel === k.id ? '.sel' : ''}`, { 'data-id': k.id },
      h('span.okr-alca', { 'data-alca': '.okr-kr', title: 'Arrastar', html: ico(IC.alca) }), h('span.okr-n', String(i + 1)), areaTexto(k, 'Resultado que dá para medir', { enter: () => novoKR(o, k), vazio: () => k.target == null && k.current == null }), regua(k, o),
      h('div.okr-vals', campoNumero(k.current, (v) => { atualizar(k, v, `atual:${k.id}`); medir(o, k); }, '0', 'Valor atual'), h('span', k.cais?.inicio > k.target ? 'para' : 'de'), campoNumero(k.target, (v) => { k.target = v; hist.registrar(`meta:${k.id}`); medir(o, k); }, 'meta', 'Meta'), h('input.okr-uni', { value: k.unit, placeholder: 'un.', 'aria-label': 'Unidade', size: Math.max(3, k.unit.length), oninput: (e) => { k.unit = e.target.value; e.target.size = Math.max(3, k.unit.length); hist.registrar(`uni:${k.id}`); } })),
      h('span.okr-pct', k.target == null ? '–' : `${Math.round(progresso(k))}%`), k.cais?.responsavel ? avatar(k.cais.responsavel) : null, h('button.okr-conf', { 'aria-label': `Confiança ${CONF[k.confidence][0].toLowerCase()}`, onclick: (e) => menuConf(k, e) }, barras(CONF[k.confidence][2], CONF[k.confidence][1], `Confiança ${CONF[k.confidence][0].toLowerCase()}`)), opcoes(k.id));
    /** Atualiza números e anéis sem refazer a linha que está sendo editada. */
    function medir(o, k) {
      const p = andamento(o), c = el(o.id), q = k && el(k.id);
      if (c) { c.querySelector('.okr-anel').innerHTML = `${anel(p, SAUDE[saude(p)][1])}<b>${Math.round(p)}%</b>`; const s = c.querySelector('.okr-saude'); if (s) s.replaceWith(selo(o)); }
      if (q) { const n = progresso(k), r = q.querySelector('.okr-regua'); r.style.setProperty('--p', `${n}%`); r.style.setProperty('--c', SAUDE[saude(n)][1]); q.querySelector('.okr-pct').textContent = k.target == null ? '–' : `${Math.round(n)}%`; }
      renderTopo(); renderLado();
    }
    const selo = (o) => { const [r, c] = SAUDE[saude(andamento(o))]; return h('span.pm-chip.okr-saude', { style: { '--c': c } }, r); };
    function cartao(o) {
      const p = andamento(o), f = fechados.has(o.id), t = decorrido(o.cycle), atras = t != null && t < 1 && p < t * 100 - 12;
      return h(`section.pm-card.okr-obj${sel === o.id ? '.sel' : ''}${f ? '.fechado' : ''}`, { 'data-id': o.id },
        h('header', h('span.okr-alca', { 'data-alca': '.okr-obj', title: 'Arrastar', html: ico(IC.alca) }), h('div.okr-anel', { html: `${anel(p, SAUDE[saude(p)][1])}<b>${Math.round(p)}%</b>` }),
          h('div.okr-cab', areaTexto(o, 'Aonde queremos chegar?', { enter: () => (o.keyResults[0] && !cheio(o.keyResults[0]) ? focar(o.keyResults[0].id) : novoKR(o)), vazio: () => !o.keyResults.some(cheio) }),
            h('div.okr-meta', selo(o), o.cycle ? h('span', { html: ico(IC.calendario) }, o.cycle) : null, t != null && t > 0 && t < 1 ? h(`span${atras ? '.atras' : ''}`, { title: 'Parte do período que já passou' }, atras ? `Ritmo esperado: ${Math.round(t * 100)}%` : `${Math.round(t * 100)}% do período`) : null, f ? h('span', plural(o.keyResults.length, 'resultado', 'resultados')) : null)),
          o.cais?.responsavel ? avatar(o.cais.responsavel) : null, ib(f ? 'dir' : 'baixo', f ? 'Abrir' : 'Recolher', () => dobrar(o)), opcoes(o.id)),
        f ? null : h('div.okr-krs', { 'data-id': o.id }, o.keyResults.map((k, i) => linhaKR(k, o, i))), f ? null : h('button.pm-add.okr-add', { onclick: () => novoKR(o) }, '+ Resultado-chave'));
    }
    const GRUPOS = () => {
      const u = uteis(), n = (t, v) => u.filter((o) => noFiltro[t](o, v)).length, ciclos = [...new Set(u.map((o) => o.cycle.trim()))].sort((a, b) => b.replace(/^(\D*\d)\D+(\d{4})$/, '$2$1').localeCompare(a.replace(/^(\D*\d)\D+(\d{4})$/, '$2$1')));
      return [['Andamento', [['', '', 'Todos', u.length, h('span', { html: ico(IC.lista) })], ...Object.entries(SAUDE).map(([v, [r, c]]) => ['saude', v, r, n('saude', v), ponto(c)]), ['conf', '', 'Baixa confiança', n('conf'), barras(1, '#ff3b30', 'Baixa confiança')]]],
        ['Períodos', ciclos.map((c) => ['ciclo', c, c || 'Sem período', n('ciclo', c), h('span', { html: ico(IC.calendario) })])], ['Responsáveis', nomes().map((p) => ['dono', p, p, n('dono', p), avatar(p)])]];
    };
    function renderLado() {
      const g = GRUPOS(), on = ([t, v]) => visao.tipo === t && visao.v === v, x = filtros.scrollLeft, y = lado.scrollTop;
      encher(lado, g.filter(([, l]) => l.length).flatMap(([r, l]) => [h('div.pm-side-head', r), ...l.map((i) => h(`div.pm-side-item${on(i) ? '.sel' : ''}`, { role: 'button', onclick: () => (on(i) ? null : ver(i[0], i[1])) }, i[4], h('span.okr-nome', i[2]), h('span.pm-count', String(i[3]))))]));
      encher(filtros, g.flatMap(([, l]) => l).filter((i) => i[3] || on(i)).map((i) => ficha(on(i), () => ver(i[0], i[1]), i[0] === 'saude' ? ponto(SAUDE[i[1]][1]) : null, i[2], h('b', String(i[3]))))); filtros.scrollLeft = x; lado.scrollTop = y;
    }
    function renderTopo() {
      const l = visiveis().filter((o) => o.text.trim() || o.keyResults.some(cheio)), p = l.length ? l.reduce((s, o) => s + andamento(o), 0) / l.length : 0, ks = l.reduce((s, o) => s + o.keyResults.filter(cheio).length, 0), [r, c] = SAUDE[saude(p)], g = GRUPOS().flatMap(([, i]) => i).find((i) => i[0] === visao.tipo && i[1] === visao.v);
      encher(topo, l.length ? h('div.okr-topo', h('div.okr-anel.g', { html: `${anel(p, c, 28, 7)}<b>${Math.round(p)}%</b>` }), h('div', h('h1', visao.tipo ? g?.[2] || 'OKRs' : 'Todos os objetivos'), h('span', `${plural(l.length, 'objetivo', 'objetivos')}, ${plural(ks, 'resultado-chave', 'resultados-chave')} · ${r}`))) : null);
    }
    function render() {
      if (hist.novo()) { sel = null; texto = campoBusca.value = ''; visao = { tipo: '', v: '' }; fechados.clear(); }
      const y = conteudo.scrollTop, v = visiveis();
      encher(corpo, v.map(cartao), v.length ? h('button.pm-add.okr-novo', { 'data-fim': '', onclick: novoObjetivo }, '+ Novo objetivo') : h('div.pm-empty', { html: ico('<circle cx="10" cy="10" r="7"/><circle cx="10" cy="10" r="3.6"/><circle cx="10" cy="10" r=".8"/>') }, h('b', os().length ? 'Nenhum objetivo aqui' : 'Comece pelo objetivo'), h('span', os().length ? 'Escolha outra visão ou limpe a busca.' : 'Escreva aonde quer chegar e depois os resultados que mostram que chegou.'), h('button.btn.primary', { onclick: novoObjetivo }, 'Novo objetivo')));
      conteudo.scrollTop = y; renderLado(); renderTopo(); det.render();
    }

    // ---------------------------------------------------------------- painel Detalhes
    const cais = (x, v) => { x.cais = { ...x.cais, ...v }; for (const k of Object.keys(x.cais)) if (x.cais[k] == null || x.cais[k] === '') delete x.cais[k]; }, trocar = (o) => det.quieto(() => { el(o.id)?.replaceWith(cartao(o)); renderLado(); renderTopo(); });
    const campo = (x, o, k) => (v) => { x[k] = v; hist.registrar(`${k}:${x.id}`); trocar(o); }, extra = (x, o, k) => (v) => { cais(x, { [k]: typeof v === 'string' && k === 'responsavel' ? v.trim() && v : v }); hist.registrar(`${k}:${x.id}`); trocar(o); };
    function fichaObj({ o }) {
      const per = h('input.pm-field', { value: o.cycle, placeholder: 'Ex.: Q1/2027', oninput: () => campo(o, o, 'cycle')(per.value) }), t = decorrido(o.cycle);
      return [topoDetalhes('Objetivo', () => det.abrir(false)), areaAuto(o.text, campo(o, o, 'text'), { ph: 'Aonde queremos chegar?', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }),
        group('Período', per, h('div.okr-pers', [trimestre(), trimestre(1), String(new Date().getFullYear())].map((c) => ficha(o.cycle === c, () => { o.cycle = c; mudar(); }, c))), t != null && t > 0 && t < 1 ? h('small.of-muted', `${Math.round(t * 100)}% do período já passou`) : null), group('Responsável', campoPessoa(o.cais?.responsavel, nomes(), extra(o, o, 'responsavel'))),
        group('Nota', areaViva(o.cais?.nota || '', extra(o, o, 'nota'), { ph: 'Contexto, combinados, dependências…', classe: '.caixa' })), h('div.qld-fim', h('button.btn', { onclick: () => repetir(o) }, 'Próximo período'), h('button.btn.pjx-perigo', { onclick: () => apagar(o.id) }, 'Apagar'))];
    }
    function grafico(k) { // linha do histórico, com a meta tracejada
      const l = k.cais?.historico || []; if (l.length < 2) return h('div.of-muted', 'O histórico aparece aqui conforme o valor atual muda.');
      const vs = [...l.map((x) => x.v ?? 0), ...(k.target != null ? [k.target] : [])], a = Math.min(...vs), b = Math.max(...vs), X = (i) => 6 + (i / (l.length - 1)) * 216, Y = (v) => 62 - ((v - a) / (b - a || 1)) * 50, u = l[l.length - 1];
      return h('div', h('div.okr-graf', { html: `<svg viewBox="0 0 230 72">${k.target != null ? `<path d="M4 ${Y(k.target)}H226" stroke="var(--text-3)" stroke-dasharray="3 4"/>` : ''}<path d="${l.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(x.v ?? 0).toFixed(1)}`).join('')}" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(l.length - 1)}" cy="${Y(u.v ?? 0)}" r="4" fill="var(--accent)" stroke="var(--win-bg)" stroke-width="2"/></svg>` }),
        l.slice(-4).reverse().map((x) => h('div.okr-hist', h('span', dataBR(x.d)), h('b', `${numero(x.v ?? 0)} ${k.unit}`))));
    }
    function fichaKR({ o, k }) {
      const num = (rotulo, v, fn, ph) => h('label', h('small', rotulo), h('input.pm-field', { value: numero(v), placeholder: ph, inputmode: 'decimal', oninput: (e) => { fn(e.target.value.trim() ? lerValor(e.target.value) : null); trocar(o); } })), u = k.cais?.historico?.at(-1)?.d, dias = u ? -diasAte(u) : null;
      return [topoDetalhes('Resultado-chave', () => det.abrir(false)), areaAuto(k.text, campo(k, o, 'text'), { ph: 'Resultado que dá para medir', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }),
        group('Valores', h('div.okr-grade', num('Inicial', k.cais?.inicio, (v) => { cais(k, { inicio: v }); hist.registrar(`ini:${k.id}`); }, '0'), num('Atual', k.current, (v) => atualizar(k, v, `atual:${k.id}`), '0'), num('Meta', k.target, (v) => { k.target = v; hist.registrar(`meta:${k.id}`); }, '100'), h('label', h('small', 'Unidade'), h('input.pm-field', { value: k.unit, placeholder: 'un.', oninput: (e) => campo(k, o, 'unit')(e.target.value) }))), h('small.of-muted', k.cais?.inicio != null ? 'O progresso conta a partir do valor inicial.' : 'Meta de reduzir? Preencha o valor inicial.')),
        group('Confiança', segmentos(Object.entries(CONF).reverse().map(([v, [r]]) => [v, r]), k.confidence, (v) => { k.confidence = v; mudar(); })), group('Responsável', campoPessoa(k.cais?.responsavel, nomes(), extra(k, o, 'responsavel'))),
        group('Histórico', grafico(k), dias > 14 ? h('small.okr-velho', `Sem atualização há ${dias} dias`) : null), group('Nota', areaViva(k.cais?.nota || '', extra(k, o, 'nota'), { ph: 'Como medir, fonte do dado…', classe: '.caixa' })), h('div.qld-fim', h('button.btn.pjx-perigo', { onclick: () => apagar(k.id) }, 'Apagar resultado'))];
    }
    function resumo() {
      const ks = uteis().flatMap((o) => o.keyResults.filter(cheio).map((k) => ({ k, o, p: progresso(k) }))), piores = [...ks].filter((x) => x.p < 70).sort((a, b) => a.p - b.p).slice(0, 5), conf = Object.entries(CONF).map(([c, [r, cor, n]]) => [r, cor, n, ks.filter((x) => x.k.confidence === c).length]);
      return [topoDetalhes('Resumo', () => det.abrir(false)), piores.length ? group('Precisam de atenção', piores.map(({ k, o, p }) => h('button.okr-pior', { onclick: () => { fechados.delete(o.id); visao = { tipo: '', v: '' }; sel = k.id; render(); el(k.id)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } }, h('span', k.text || 'Sem texto', h('small', o.text)), h('b', { style: { color: SAUDE[saude(p)][1] } }, `${Math.round(p)}%`)))) : null,
        ks.length ? group('Confiança', conf.map(([r, c, n, q]) => h('div.okr-lconf', barras(n, c, r), h('span', r), h('b', String(q))))) : null, group('Como funciona', h('div.of-muted', 'A partir de 70% o objetivo está no trilho; de 40% a 69%, em risco; abaixo disso, fora do trilho. Arraste a barra de um resultado para atualizar o valor.'))].filter(Boolean);
    }

    // ---------------------------------------------------------------- mouse, toque e teclado
    conteudo.addEventListener('click', (e) => { const x = e.target.closest('.okr-kr, .okr-obj'); if (x) { if (!e.target.closest('button, .okr-regua')) selecionar(x.dataset.id); } else if (!e.target.closest('button, input, textarea')) selecionar(null); });
    corpo.addEventListener('contextmenu', (e) => { const x = e.target.closest('.okr-kr, .okr-obj'); if (!x || e.target === document.activeElement) return; e.preventDefault(); menu(x.dataset.id, e.clientX, e.clientY); });
    const segurou = (x, a, b) => menu(x.dataset.id, a, b);
    arrastavel(conteudo, { item: '.okr-kr', lista: '.okr-krs', soAlca: true, empilhadas: true, reto: true, classe: 'pm-okr', aoSegurar: segurou, aoSoltar(s) { const { o, k } = achar(s.el.dataset.id), alvo = os().find((x) => x.id === s.lista.dataset.id); o.keyResults.splice(o.keyResults.indexOf(k), 1); alvo.keyResults.splice(posicaoSolta(alvo.keyResults, s, '.okr-kr'), 0, k); mudar(); } });
    arrastavel(conteudo, { item: '.okr-obj', lista: '.okr-lista', soAlca: true, reto: true, classe: 'pm-okr', aoSegurar: segurou, aoSoltar(s) { const { o } = achar(s.el.dataset.id); os().splice(os().indexOf(o), 1); os().splice(posicaoSolta(os(), s, '.okr-obj'), 0, o); mudar(); } });
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      const passo = { ArrowUp: -1, ArrowDown: 1 }[e.key];
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); novoObjetivo(); } else if (e.key === '/') { e.preventDefault(); campoBusca.focus(); }
      else if (passo) { const ids = [...corpo.querySelectorAll('.okr-obj, .okr-kr')].map((x) => x.dataset.id), n = ids[sel ? ids.indexOf(sel) + passo : 0]; if (n) { e.preventDefault(); selecionar(n); el(n).scrollIntoView({ block: 'nearest' }); } }
      else if (sel && e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); focar(sel); } else if (sel && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); apagar(sel); } else if (e.key === 'Escape') selecionar(null);
    });
    const campoBusca = busca('Buscar', (v) => { texto = v; render(); });
    const tabela = () => [['Objetivo', 'Período', 'Responsável', 'Resultado-chave', 'Inicial', 'Atual', 'Meta', 'Unidade', 'Progresso', 'Confiança'], ...uteis().flatMap((o) => o.keyResults.map((k) => [o.text, o.cycle, k.cais?.responsavel || o.cais?.responsavel || '', k.text, k.cais?.inicio ?? '', k.current ?? '', k.target ?? '', k.unit, `${Math.round(progresso(k))}%`, CONF[k.confidence][0]]))];
    return {
      render, foco: () => { const v = os().find((o) => !o.text); if (v) focar(v.id); },
      barra: [campoBusca, bigBtn('plus', 'Objetivo', novoObjetivo), bigBtn('<path d="M3 5.5h14M3 10h8M3 14.5h8M15 11v6M12 14h6"/>', 'Resultado', () => { const o = (sel && achar(sel)?.o) || visiveis().at(-1); if (o) novoKR(o); else novoObjetivo(); }), det.btn],
      menus: () => ({ Editar: menuEditar(hist), Objetivo: [{ label: 'Novo objetivo', shortcut: 'N', action: novoObjetivo }, { label: 'Novo resultado-chave', disabled: !os().length, action: () => novoKR((sel && achar(sel)?.o) || os().at(-1)) }, { label: 'Copiar objetivo para o próximo período', disabled: !sel, action: () => repetir(achar(sel).o) }, { sep: true }, { label: 'Recolher todos', action: () => { os().forEach((o) => fechados.add(o.id)); render(); } }, { label: 'Abrir todos', action: () => { fechados.clear(); render(); } }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => det.abrir() }] }),
      exportar: exportarTabela(tabela, () => nomeDoc(ctx), [40, 12, 20, 42, 10, 10, 10, 12, 11, 12]),
      imprimir: () => folha(nomeDoc(ctx), `${hojeExtenso()} · ${plural(uteis().length, 'objetivo', 'objetivos')}`, '.o{break-inside:avoid;border:1px solid #d1d1d6;border-left:5px solid var(--c);border-radius:8px;padding:10px 14px;margin:0 0 10px}h2{font-size:12.5pt;margin:0;display:flex;justify-content:space-between;gap:12px}h2 b{color:var(--c)}.o>small{color:#6e6e73}.k{display:grid;grid-template-columns:1fr 3.4cm 3.8cm 1.1cm;gap:10px;align-items:center;margin-top:7px}.k i{display:block;height:6px;border-radius:3px;background:#e5e5ea;overflow:hidden}.k u{display:block;height:6px;background:var(--k)}.k span:nth-child(3){color:#6e6e73}.k b{text-align:right}',
        uteis().map((o) => { const p = andamento(o); return `<div class="o" style="--c:${SAUDE[saude(p)][1]}"><h2><span>${escHTML(o.text)}</span><b>${Math.round(p)}%</b></h2><small>${[o.cycle, o.cais?.responsavel, SAUDE[saude(p)][0]].filter(Boolean).map(escHTML).join(' · ')}</small>${o.keyResults.filter(cheio).map((k) => `<div class="k" style="--k:${SAUDE[saude(progresso(k))][1]}"><span>${escHTML(k.text)}</span><i><u style="width:${progresso(k)}%"></u></i><span>${numero(k.current ?? 0)} ${k.cais?.inicio > k.target ? 'para' : 'de'} ${numero(k.target) || '–'} ${escHTML(k.unit)}</span><b>${Math.round(progresso(k))}%</b></div>`).join('')}</div>`; }).join('')),
    };
  },
};
function cheio(k) { return !!k.text.trim() || k.target != null || k.current != null; }
/** Não grava "cais" vazio. */
function enxuto(x) { if (!x.cais || Object.keys(x.cais).length) return x; const { cais: _c, ...r } = x; return r; }

const ESTILO = `
.pm-okr .of-inspector { width: 272px; } .pm-okr .pm-side { width: 208px; } .okr-fichas { display: none; } .okr-nome { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .pm-okr .pm-side-item > span:first-child { display: grid; width: 16px; place-items: center; flex: none; } .pm-okr .pm-side-item .pjx-av { width: 18px !important; height: 18px; font-size: 7.5px; margin: 0 -1px; } .pm-okr .pm-side-item .pm-dot { margin: 0 4px; } .pm-okr .pm-side-item .pjx-prio svg { width: 13px; height: 13px; }
.okr-conteudo { padding: 16px 20px 40px; } .okr-topo { display: flex; align-items: center; gap: 14px; margin: 0 0 16px 2px; } .okr-topo h1 { margin: 0; font-size: 21px; letter-spacing: -.01em; } .okr-topo span { color: var(--text-2); } .okr-anel { position: relative; flex: none; display: grid; } .okr-anel b { position: absolute; inset: 0; display: grid; place-items: center; font-size: 11px; font-weight: 650; } .okr-anel.g b { font-size: 15px; } .okr-arco { transition: stroke-dasharray .35s; }
.okr-lista { position: relative; max-width: 980px; } .okr-obj { padding: 12px 10px 6px 6px; margin-bottom: 14px; position: relative; } .okr-obj.sel { box-shadow: 0 0 0 2px var(--accent), 0 1px 3px rgba(0, 0, 0, .06); } .okr-obj header { display: flex; align-items: center; gap: 10px; } .okr-cab { flex: 1; min-width: 0; } .okr-cab .okr-txt { font-size: 15.5px; font-weight: 650; line-height: 21px; margin-left: -6px; } .okr-cab .okr-txt > textarea, .okr-cab .okr-txt::after { padding: 2px 6px; }
.okr-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; font-size: 12px; color: var(--text-2); margin-top: 2px; } .okr-meta span { display: inline-flex; align-items: center; gap: 4px; } .okr-meta svg { width: 13px; height: 13px; } .okr-meta .pm-chip { height: 19px; font-size: 11px; color: color-mix(in srgb, var(--c) 60%, var(--pjx-tinta)); } .okr-meta .atras { color: color-mix(in srgb, #ff9500 72%, var(--pjx-tinta)); font-weight: 600; }
.okr-alca { width: 14px; align-self: stretch; display: grid; place-items: center; color: var(--text-3); opacity: 0; flex: none; margin-right: -6px; } .okr-alca svg { width: 14px; height: 14px; } .okr-obj header:hover .okr-alca, .okr-kr:hover .okr-alca, .rhover > .okr-alca { opacity: 1; } @media (pointer: coarse) { .okr-alca { opacity: .6; } }
.okr-krs { margin-top: 8px; position: relative; min-height: 4px; } .okr-kr { display: grid; grid-template-columns: 8px 22px minmax(120px, 1fr) minmax(90px, 170px) 176px 40px auto 24px 24px; align-items: center; gap: 6px; padding: 4px 0; border-radius: 8px; line-height: 18px; position: relative; background: var(--pm-card); } .okr-kr + .okr-kr::before { content: ""; position: absolute; left: 34px; right: 4px; top: 0; height: 1px; background: var(--pm-line); } .okr-kr:hover { background: color-mix(in srgb, var(--text) 3%, var(--pm-card)); } .okr-kr.sel { background: color-mix(in srgb, var(--accent) 11%, var(--pm-card)); } .okr-kr > .pjx-av { width: 20px; height: 20px; font-size: 8px; grid-column: 7; } .okr-conf { grid-column: 8; } .okr-kr > .pm-ib { grid-column: 9; }
.okr-n { text-align: right; color: var(--text-2); font-size: 12px; font-variant-numeric: tabular-nums; } .okr-vals { display: flex; align-items: center; justify-content: flex-end; gap: 3px; font-size: 12.5px; color: var(--text-2); overflow: hidden; } .okr-num, .okr-uni { border: 0; background: none; font: inherit; color: var(--text); outline: none; border-radius: 5px; padding: 3px 4px; min-width: 0; field-sizing: content; } .okr-num { text-align: right; font-weight: 600; font-variant-numeric: tabular-nums; max-width: 74px; } .okr-uni { color: var(--text-2); max-width: 78px; text-overflow: ellipsis; } .okr-num:hover, .okr-uni:hover { background: var(--hover); } .okr-num:focus, .okr-uni:focus { background: var(--win-bg); box-shadow: 0 0 0 2.5px rgba(var(--accent-rgb), .5); } .okr-num::placeholder, .okr-uni::placeholder { color: var(--text-3); font-weight: 400; }
.okr-pct { text-align: right; font-weight: 600; font-size: 12.5px; font-variant-numeric: tabular-nums; } .okr-conf { border: 0; background: none; padding: 0; width: 24px; height: 24px; display: grid; place-items: center; border-radius: 6px; } .okr-conf:hover { background: var(--hover); }
.okr-regua { height: 22px; position: relative; touch-action: none; cursor: ew-resize; } .okr-regua::before { content: ""; position: absolute; left: 0; right: 0; top: 8px; height: 6px; border-radius: 3px; background: var(--pm-line); } .okr-regua i { position: absolute; left: 0; top: 8px; height: 6px; width: var(--p); border-radius: 3px; background: var(--c); transition: width .2s; } .okr-regua b { position: absolute; left: clamp(6px, var(--p), calc(100% - 6px)); top: 4px; width: 14px; height: 14px; margin-left: -7px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .18), 0 1px 4px rgba(0, 0, 0, .3); opacity: 0; transition: opacity .12s; } .okr-kr:hover .okr-regua b, .okr-regua.pega b { opacity: 1; } .okr-regua.pega i { transition: none; } @media (pointer: coarse) { .okr-regua b { opacity: 1; } }
.okr-add { padding: 6px 8px 7px 36px; } .okr-novo { width: auto; font-weight: 550; } .okr-pers { display: flex; flex-wrap: wrap; gap: 5px; } .okr-grade { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .okr-grade small { display: block; color: var(--text-2); font-size: 11px; margin-bottom: 3px; } .okr-graf svg { width: 100%; display: block; } .okr-hist { display: flex; justify-content: space-between; font-size: 12px; color: var(--text-2); padding: 2px 0; } .okr-hist b { color: var(--text); font-weight: 600; } .okr-velho { color: color-mix(in srgb, #ff9500 72%, var(--pjx-tinta)); font-weight: 600; }
.okr-pior { display: flex; align-items: center; gap: 10px; border: 0; background: none; color: var(--text); text-align: left; font-size: 12.5px; padding: 4px 6px; margin: 0 -6px; border-radius: 6px; } .okr-pior:hover { background: var(--hover); } .okr-pior span { flex: 1; min-width: 0; } .okr-pior small { display: block; color: var(--text-2); font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .okr-lconf { display: flex; align-items: center; gap: 8px; font-size: 12.5px; } .okr-lconf b { margin-left: auto; font-weight: 600; } .okr-conteudo .pm-empty { padding: 90px 20px; } .okr-conteudo .pm-empty .btn { height: 26px; margin-top: 6px; }
.okr-mini { position: absolute; inset: 0; background: #f5f5f7; padding: 8px; font: 6px/1.35 -apple-system, Helvetica; color: #333; text-align: left; display: flex; flex-direction: column; gap: 5px; } .okr-mini div { background: #fff; border-radius: 4px; padding: 5px 6px; } .okr-mini b { display: flex; justify-content: space-between; font-size: 6.5px; margin-bottom: 2px; } .okr-mini u { text-decoration: none; } .okr-mini span { display: flex; align-items: center; justify-content: space-between; gap: 6px; margin-top: 2px; white-space: nowrap; overflow: hidden; } .okr-mini em { width: 38px; height: 3px; border-radius: 2px; background: #e5e5ea; flex: none; overflow: hidden; } .okr-mini s { display: block; height: 3px; } .okr-mini i { height: 4px; width: 60px; border-radius: 2px; background: #e5e5ea; display: block; margin: 2px 0; }
@container pjx (max-width: 860px) { .pm-okr .pm-side { display: none; } .okr-fichas { display: flex; } } @container pjx (max-width: 1060px) { .okr-kr { grid-template-columns: 8px 22px 1fr auto 40px auto 24px 24px; } .okr-kr .okr-regua { grid-column: 3 / 6; grid-row: 2; } .okr-kr > .pjx-av { grid-column: 6; } .okr-conf { grid-column: 7; } .okr-kr > .pm-ib { grid-column: 8; } }
@container pjx (max-width: 560px) { .okr-conteudo { padding: 14px 12px 60px; } .okr-obj { padding: 12px 8px 6px; } .okr-kr { grid-template-columns: 14px 1fr auto auto 26px; gap: 3px 5px; padding: 8px 0; } .okr-kr .okr-alca { display: none; } .okr-n { text-align: left; } .okr-kr .okr-txt { grid-column: 2 / 4; } .okr-kr > .pjx-av { grid-column: 4; grid-row: 1; } .okr-conf { grid-column: 4; grid-row: 2; } .okr-kr > .pm-ib { grid-column: 5; grid-row: 1; } .okr-pct { grid-column: 3; grid-row: 2; } .okr-vals { grid-column: 2; grid-row: 2; justify-content: flex-start; } .okr-kr .okr-regua { grid-column: 2 / 5; grid-row: 3; height: 28px; } .okr-regua::before, .okr-regua i { top: 11px; } .okr-regua b { width: 20px; height: 20px; top: 4px; margin-left: -10px; } .okr-kr + .okr-kr::before { left: 4px; } .okr-add { padding-left: 14px; } }
`;
