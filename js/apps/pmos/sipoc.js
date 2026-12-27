// SIPOC — fornecedores, entradas, processo, saídas e clientes, em colunas, por etapa do processo ou em fluxo.
// Arquivo .sipoc do PMOS: { processName, suppliers, inputs, process, outputs, customers }, cada coluna com [{ id, text }].
// Só do Cais, na chave "cais": começo, fim e dono do processo, visão aberta, etapa de cada item e observações (guardadas pelo id do item).
import { h } from '../../util.js';
import { wm } from '../../wm.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, menuEm, novoId } from './kit.js';
import { group, select, escHTML, ico } from '../escritorio/comum.js';
import { IC, aoColarLinhas, arrastavel, aviso, encher, historico, ib, menuEditar, nomeDoc, plural, posicaoSolta, teclas, topoDetalhes, transicao } from './kanban.js';
import { areaViva, estiloLista, exportarTabela, folha, hojeExtenso, medida, painel } from './5w2h.js';
import { TEMA, caminho, exportarDesenho, mistura, quebrar, svgDe, tela, textoSVG } from './mapa-mental.js';

const COL = [
  { k: 'suppliers', l: 'S', nome: 'Fornecedores', sub: 'Quem fornece', cor: '#ff3b30', ph: 'Pessoa, área ou empresa', um: 'fornecedor' }, { k: 'inputs', l: 'I', nome: 'Entradas', sub: 'O que entra', cor: '#ff9500', ph: 'Documento, material ou dado', um: 'entrada' },
  { k: 'process', l: 'P', nome: 'Processo', sub: 'O que é feito', cor: '#007aff', ph: 'Etapa, começando por um verbo', um: 'etapa' }, { k: 'outputs', l: 'O', nome: 'Saídas', sub: 'O que sai', cor: '#34c759', ph: 'Produto, serviço ou registro', um: 'saída' },
  { k: 'customers', l: 'C', nome: 'Clientes', sub: 'Quem recebe', cor: '#af52de', ph: 'Quem usa o resultado', um: 'cliente' },
];
const LADOS = COL.filter((c) => c.k !== 'process'), VISOES = [['colunas', 'Colunas'], ['etapas', 'Por etapa'], ['fluxo', 'Fluxo']];
const item = (text = '', x = {}) => ({ id: novoId('sipocItem'), text, ...x });
const vazio = () => ({ processName: '', ...Object.fromEntries(COL.map((c) => [c.k, []])), cais: {} });
/** Modelo por linhas: [etapa, fornecedores, entradas, saídas, clientes]; textos separados por "|". */
const porLinhas = (processName, linhas, cais = {}) => () => {
  const e = { ...vazio(), processName, cais: { visao: 'etapas', etapas: {}, ...cais } };
  for (const [p, ...l] of linhas) { const et = item(p); e.process.push(et); ['suppliers', 'inputs', 'outputs', 'customers'].forEach((k, i) => (l[i] || '').split('|').filter(Boolean).forEach((t) => { const x = item(t); e[k].push(x); e.cais.etapas[x.id] = et.id; })); }
  return e;
};
const M = {
  entrega: porLinhas('Entrega de medicamentos às unidades', [['Consolidar a programação', 'Unidades de saúde', 'Programação mensal', 'Programação aprovada', 'Almoxarifado'], ['Receber e conferir', 'Laboratórios', 'Medicamentos|Nota fiscal', 'Estoque atualizado', 'Coordenação'], ['Separar e embalar', 'Almoxarifado', 'Pedido liberado', 'Volumes identificados', 'Transportadora'], ['Entregar', 'Transportadora', 'Rota do dia', 'Medicamentos entregues|Recibo assinado', 'Unidades de saúde']], { inicio: 'Programação do mês aberta', fim: 'Recibo assinado pela unidade' }),
  contratacao: () => ({ ...vazio(), processName: 'Homologação de contratação', suppliers: ['Área solicitante', 'Equipe jurídica'].map((t) => item(t)), inputs: ['Termo de referência validado', 'Parecer e lista de conferência'].map((t) => item(t)), process: ['Receber o processo', 'Conferir a conformidade', 'Homologar a decisão', 'Comunicar o resultado'].map((t) => item(t)), outputs: ['Despacho homologado'].map((t) => item(t)), customers: ['Gabinete'].map((t) => item(t)) }),
};
const mini = (e) => `<div class="sip-mini">${COL.map((c) => `<div style="--c:${c.cor}"><b>${c.l}</b>${e[c.k].slice(0, 4).map((i) => `<i>${escHTML(i.text)}</i>`).join('')}</div>`).join('')}</div>`;

/** Fluxo em desenho: etapas em coluna no centro, o que entra à esquerda e o que sai à direita. */
export function desenharFluxo(e, T) {
  const W = 176, GX = 62, itens = [], fios = [], X = (i) => i * (W + GX), P = e.process.filter((i) => i.text.trim()), liga = (i) => P.find((p) => p.id === e.cais.etapas?.[i.id])?.id || '', cinza = T.escuro ? '#7c7c80' : '#a1a1a6';
  const caixa = (i, c) => { const q = quebrar(i.text, W - 24, 12.5, c.k === 'process' ? 600 : 450); return { i, c, q, h: q.linhas.length * 17 + 14 }; };
  const linhas = [...P.map((p) => ({ p: caixa(p, COL[2]), id: p.id })), { id: '' }].map((l) => ({ ...l, lados: LADOS.map((c) => e[c.k].filter((i) => i.text.trim() && liga(i) === l.id).map((i) => caixa(i, c))) }));
  const alt = (b) => b.reduce((s, x) => s + x.h + 8, -8), solta = linhas.at(-1), temSolta = solta.lados.some((b) => b.length), ligadas = linhas.slice(0, -1).some((l) => l.lados.some((b) => b.length));
  let y = 0;
  for (const l of linhas.slice(0, -1)) { l.h = Math.max(l.p.h, ...l.lados.map((b) => (b.length ? alt(b) : 0))); l.y = y + l.h / 2; y += l.h + (ligadas ? 26 : 22); }
  const fim = Math.max(40, y - (ligadas ? 26 : 22)), hs = temSolta ? Math.max(...solta.lados.map((b) => (b.length ? alt(b) : 0))) : 0; solta.y = ligadas ? fim + 44 + hs / 2 : fim / 2;
  const bx = X(2) - 16, bw = W + 32, by = -16, ba = Math.max(fim, ligadas ? 0 : hs) + 32, topo = ligadas ? by : fim / 2 - ba / 2; let b1 = Math.min(topo, solta.y - hs / 2), b2 = Math.max(topo + ba, solta.y + hs / 2);
  const por = (b, col, cy) => { let yy = cy - alt(b) / 2; for (const z of b) { z.x = X(col); z.y = yy; z.cy = yy + z.h / 2; yy += z.h + 8; itens.push({ id: z.i.id, x: z.x, y: z.y, w: W, h: z.h, svg: `<rect width="${W}" height="${z.h}" rx="9" fill="${col === 2 ? mistura(z.c.cor, '#000000', .08) : mistura(z.c.cor, T.fundo, T.escuro ? .76 : .88)}"/>${textoSVG(z.q.linhas, W / 2, 7, { px: 12.5, peso: col === 2 ? 600 : 450, lh: 17, cor: col === 2 ? '#ffffff' : T.tinta, ancora: 'middle' })}` }); } };
  const seta = ' marker-end="url(#sip-seta)"', fio = (p, fimSeta) => fios.push({ k: String(fios.length), t: 'c', p, cor: cinza, l: 1.6, extra: fimSeta ? seta : '' });
  /** Liga um grupo ao próximo; com vários dos dois lados, as linhas passam por um ponto comum. */
  const ligar = (a, b) => { if (!a.length || !b.length) return; if (a.length > 1 && b.length > 1) { const m = [(a[0].x2 + b[0].x1) / 2 - 4, (a.reduce((s, z) => s + z.cy, 0) / a.length + b.reduce((s, z) => s + z.cy, 0) / b.length) / 2]; a.forEach((z) => fio([z.x2, z.cy, ...m])); b.forEach((z) => fio([...m, z.x1 - 5, z.cy], true)); } else a.forEach((z) => b.forEach((w) => fio([z.x2, z.cy, w.x1 - 5, w.cy], true))); };
  for (const l of linhas) {
    const [S, I, O, C] = l.lados; [[S, 0], [I, 1], [O, 3], [C, 4]].forEach(([b, c]) => { por(b, c, l.y); b.forEach((z) => { z.x1 = z.x; z.x2 = z.x + W; }); });
    if (l.p) { por([l.p], 2, l.y); l.p.x1 = l.p.x; l.p.x2 = l.p.x + W; }
    const centro = [l.p ? l.p : { x1: bx, x2: bx + bw, cy: ligadas ? topo + ba - 14 : topo + ba / 2 }];
    ligar(S, I.length ? I : centro); ligar(I, centro); ligar(centro, O.length ? O : C); if (O.length) ligar(O, C);
  }
  linhas.slice(0, -1).forEach((l, n) => { const z = linhas[n + 1]; if (z?.p) fios.push({ k: `p${n}`, t: 'l', p: [X(2) + W / 2, l.p.y + l.p.h, X(2) + W / 2, z.p.y - 5], cor: COL[2].cor, l: 2, extra: ' marker-end="url(#sip-azul)"' }); });
  const marca = (id, cor) => `<marker id="${id}" viewBox="0 0 8 8" refX="5" refY="4" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 .8 6.5 4 0 7.2Z" fill="${cor}"/></marker>`, nota = (t, yy, cima) => (t?.trim() ? textoSVG(quebrar(t, bw + 60, 11.5).linhas, X(2) + W / 2, cima ? yy - quebrar(t, bw + 60, 11.5).linhas.length * 15 : yy, { px: 11.5, lh: 15, cor: T.tinta2, ancora: 'middle' }) : '');
  b1 -= e.cais.inicio ? 46 : 12; b2 += e.cais.fim ? 46 : 8;
  const cab = b1 - 40, fundo = `<defs>${marca('sip-seta', cinza)}${marca('sip-azul', COL[2].cor)}</defs><rect x="${bx}" y="${topo}" width="${bw}" height="${ba}" rx="16" fill="${mistura(COL[2].cor, T.fundo, T.escuro ? .88 : .94)}" stroke="${mistura(COL[2].cor, T.fundo, .6)}" stroke-width="1.2"/>${nota(e.cais.inicio && `Começa: ${e.cais.inicio}`, topo - 6, true)}${nota(e.cais.fim && `Termina: ${e.cais.fim}`, topo + ba + 6)}${COL.map((c, i) => `<g transform="translate(${X(i) + W / 2} ${cab})"><circle cx="${-quebrar(c.nome, 200, 13, 650).w / 2 - 10}" r="11" fill="${c.cor}"/><text x="${-quebrar(c.nome, 200, 13, 650).w / 2 - 10}" y="4.3" font-size="12" font-weight="800" text-anchor="middle" fill="#fff">${c.l}</text><text x="8" y="4.6" font-size="13" font-weight="650" text-anchor="middle" fill="${T.tinta}">${c.nome}</text></g>`).join('')}`;
  return { itens, fios, fundo, caixa: { x: 0, y: cab - 14, w: X(4) + W, h: b2 - cab + 14 } };
}

export default {
  id: 'sipoc', nome: 'SIPOC', ext: 'sipoc', nomeDoc: 'Matriz SIPOC', largura: 1260, altura: 740,
  vazio,
  ler(texto) {
    const r = JSON.parse(texto);
    if (!r || typeof r !== 'object' || Array.isArray(r) || !COL.some((c) => c.k in r)) throw new Error('não é uma matriz SIPOC');
    return { ...r, processName: String(r.processName ?? ''), ...Object.fromEntries(COL.map((c) => [c.k, (Array.isArray(r[c.k]) ? r[c.k] : []).filter((i) => i != null).map((i) => (typeof i === 'object' ? { ...i, id: String(i.id || novoId('sipocItem')), text: String(i.text ?? '') } : item(String(i))))])), cais: Object.fromEntries(Object.entries(r.cais || {}).map(([k, v]) => [k, v && typeof v === 'object' ? v : String(v ?? '')])) };
  },
  gravar(e) {
    const { cais, ...r } = e, vivos = new Set(COL.flatMap((c) => e[c.k].map((i) => i.id))), so = (o) => { const l = Object.entries(o || {}).filter(([id, v]) => vivos.has(id) && v && (o !== cais.etapas || e.process.some((p) => p.id === v))); return l.length ? Object.fromEntries(l) : null; };
    const u = Object.entries({ ...cais, etapas: so(cais.etapas), notas: so(cais.notas) }).filter(([k, v]) => v && !(k === 'visao' && v === 'colunas'));
    return { ...r, ...Object.fromEntries(COL.map((c) => [c.k, e[c.k].filter((i) => i.text.trim()).map((i) => ({ ...i, text: i.text.trim() }))])), ...(u.length ? { cais: Object.fromEntries(u) } : {}) };
  },
  modelos: [{ nome: 'Em branco', preview: mini(vazio()), estado: vazio }, { nome: 'Entrega', desc: 'Ligado por etapa', preview: mini(M.entrega()), estado: M.entrega }, { nome: 'Contratação', desc: 'Só as cinco colunas', preview: mini(M.contratacao()), estado: M.contratacao }],

  montar(ctx) {
    estiloLista(ctx.root); estilo('sipoc', ESTILO);
    let sel = null, modo = 'colunas'; // trocar de visão não conta como edição
    const est = () => ctx.estado, cab = h('header.sip-cab'), palco = h('div.sip-palco'), conteudo = h('div.pm-content.sip-conteudo', cab, palco), visao = () => modo;
    const achar = (id) => { for (const c of COL) { const i = est()[c.k].findIndex((x) => x.id === id); if (i >= 0) return { c, i, o: est()[c.k][i], l: est()[c.k] }; } return null; }, etapaDe = (id) => (est().process.some((p) => p.id === est().cais.etapas?.[id]) ? est().cais.etapas[id] : '');
    const hist = historico(ctx, () => { cais({ visao: modo }); transicao(palco, '.sip-item', render); }), det = painel(ctx, () => { const r = sel && achar(sel); return r ? [sel, ...fichaItem(r)] : ['', ...resumo()]; });
    ctx.root.append(h('div.pm-main', conteudo, det.el));
    const mudar = (k) => { hist.registrar(k); render(); }, deslizar = (fn) => transicao(palco, '.sip-item', fn), el = (id) => palco.querySelector(`.sip-item[data-id="${CSS.escape(id)}"]`), focar = (id) => { const c = el(id)?.querySelector('textarea'); if (!c) return; c.focus(); c.setSelectionRange(c.value.length, c.value.length); };
    const cais = (v) => { const c = { ...est().cais, ...v }; for (const k of Object.keys(c)) if (c[k] == null || c[k] === '') delete c[k]; est().cais = c; }, ligar = (id, et) => { const m = { ...est().cais.etapas }; if (et) m[id] = et; else delete m[id]; cais({ etapas: m }); };

    // ---------------------------------------------------------------- ações
    function selecionar(id) { if (sel === id) return; sel = id; palco.querySelectorAll('.sip-item').forEach((x) => x.classList.toggle('sel', x.dataset.id === id)); det.render(); }
    function novo(k, { depois, etapa } = {}) {
      if (modo === 'fluxo') cais({ visao: modo = 'colunas' });
      const n = item(), l = est()[k], p = depois ? l.findIndex((x) => x.id === depois) + 1 : l.length; l.splice(p, 0, n); if (etapa) ligar(n.id, etapa); sel = n.id; mudar(); focar(n.id);
    }
    function apagar(id, quieto) { const { o, i, l } = achar(id), viz = l[i - 1] || l[i + 1]; l.splice(i, 1); sel = null; deslizar(() => mudar()); if (quieto) { if (viz) focar(viz.id); } else if (o.text) aviso(ctx.root, `“${o.text}” apagado`, 'Desfazer', hist.desfazer); }
    function mover(id, k) { const { o, i, l } = achar(id); l.splice(i, 1); est()[k].push(o); if (k === 'process') ligar(id, ''); deslizar(() => mudar()); }
    const ver = (v) => { if (modo === v) return; cais({ visao: modo = v }); sel = null; render(); conteudo.scrollTop = 0; };
    const opcoesEtapa = (id) => [...est().process.filter((p) => p.text.trim()).map((p, n) => ({ label: `${n + 1}. ${p.text}`, checked: etapaDe(id) === p.id, action: () => { ligar(id, p.id); deslizar(() => mudar()); } })), { sep: true }, { label: 'Processo todo', checked: !etapaDe(id), action: () => { ligar(id, ''); deslizar(() => mudar()); } }];
    function menu(id, x, y) { const { c } = achar(id); selecionar(id); showMenu([{ label: 'Detalhes', action: () => det.abrir(true) }, { label: 'Novo item abaixo', action: () => novo(c.k, { depois: id, etapa: etapaDe(id) }) }, c.k === 'process' ? null : { label: 'Ligar à etapa', submenu: opcoesEtapa(id) }, { label: 'Mover para', submenu: COL.map((z) => ({ label: z.nome, checked: z === c, action: () => z !== c && mover(id, z.k) })) }, { sep: true }, { label: 'Apagar', action: () => apagar(id) }].filter(Boolean), x, y); }

    // ---------------------------------------------------------------- itens
    function cartao(o, c, etapas) {
      const t = areaViva(o.text, (v) => { o.text = v.replace(/\n/g, ' '); hist.registrar(`texto:${o.id}`); det.render(); }, { ph: c.ph, rotulo: c.nome }), n = c.k === 'process' ? est().process.indexOf(o) + 1 : 0, et = !etapas && !n && etapaDe(o.id), ne = et ? est().process.findIndex((p) => p.id === et) + 1 : 0;
      t.campo.addEventListener('focus', () => selecionar(o.id));
      t.campo.addEventListener('keydown', (e) => {
        const cs = [...t.closest('.sip-itens').querySelectorAll('textarea')], p = cs.indexOf(t.campo), ir = (d) => { if (cs[p + d]) { e.preventDefault(); cs[p + d].focus(); } };
        if (e.isComposing) return;
        if (e.key === 'Enter') { e.preventDefault(); if (o.text.trim()) novo(c.k, { depois: o.id, etapa: etapaDe(o.id) }); else t.campo.blur(); } else if (e.key === 'Backspace' && !t.campo.value) { e.preventDefault(); apagar(o.id, true); } else if (e.key === 'ArrowUp' && !t.campo.selectionEnd) ir(-1); else if (e.key === 'ArrowDown' && t.campo.selectionStart === t.campo.value.length) ir(1);
      });
      aoColarLinhas(t.campo, (l) => { const i = est()[c.k].indexOf(o), et2 = etapaDe(o.id), novos = l.slice(o.text.trim() ? 0 : 1).map((x) => item(x)); if (!o.text.trim()) o.text = l[0]; est()[c.k].splice(i + 1, 0, ...novos); if (et2) novos.forEach((x) => ligar(x.id, et2)); mudar(); focar((novos.at(-1) || o).id); });
      return h(`div.sip-item${sel === o.id ? '.sel' : ''}${n ? '.etapa' : ''}`, { 'data-id': o.id, 'data-k': c.k, style: { '--c': c.cor } }, h('span.sip-alca', { 'data-alca': '', title: 'Arrastar', html: ico(IC.alca) }), n ? h('i.sip-n', String(n)) : null, t, est().cais.notas?.[o.id] ? h('span.sip-nota', { title: est().cais.notas[o.id], html: ico(IC.texto) }) : null, ne ? h('button.sip-liga', { title: `Ligado à etapa ${ne}`, onclick: (e) => menuEm(e.currentTarget, opcoesEtapa(o.id)) }, String(ne)) : null, ib('x', 'Apagar', () => apagar(o.id), '.pjx-some'));
    }
    const titulo = (c) => h('div.sip-tit', { style: { '--c': c.cor } }, h('i', c.l), h('div', h('b', c.nome), h('small', c.sub)), h('span', String(est()[c.k].filter((i) => i.text.trim()).length)));
    const colunas = () => h('div.sip-cols', COL.map((c) => h('section.sip-col', { style: { '--c': c.cor } }, titulo(c), h('div.sip-itens', { 'data-k': c.k }, est()[c.k].map((o) => cartao(o, c))), h('button.pm-add', { onclick: () => novo(c.k) }, `+ ${c.um[0].toUpperCase()}${c.um.slice(1)}`))));
    /** Uma linha por etapa; o que não está ligado a nenhuma fica em "Processo todo". */
    function matriz() {
      const p = est().process, celula = (c, et) => h('div.sip-cel', { 'data-r': c.nome, style: { '--c': c.cor } }, h('div.sip-itens', { 'data-k': c.k, 'data-e': et }, est()[c.k].filter((o) => etapaDe(o.id) === et).map((o) => cartao(o, c, true))), h('button.sip-mais', { 'aria-label': `Adicionar ${c.um}`, title: `Adicionar ${c.um}`, onclick: () => novo(c.k, { etapa: et }) }, '+')), [S, I, O, C] = LADOS;
      const linha = (et, meio) => h(`div.sip-linha${et ? '' : '.todo'}`, celula(S, et), celula(I, et), h('div.sip-cel.p', meio), celula(O, et), celula(C, et)), soltos = LADOS.some((c) => est()[c.k].some((o) => !etapaDe(o.id)));
      return h('div.sip-mat', h('div.sip-linha.cab', COL.map(titulo)), p.map((o) => linha(o.id, h('div.sip-itens', { 'data-k': 'process', 'data-so': o.id }, cartao(o, COL[2], true)))), soltos || !p.length ? linha('', h('div.sip-todo', h('b', 'Processo todo'), h('small', p.length ? 'Arraste um item para a etapa a que ele pertence' : 'Crie a primeira etapa'))) : null, h('button.pm-add.sip-novaet', { onclick: () => novo('process') }, '+ Nova etapa'));
    }
    function desenho() {
      if (!COL.some((c) => est()[c.k].some((i) => i.text.trim()))) return h('div.pm-empty', { html: ico('<rect x="2.5" y="7" width="4" height="6" rx="1.2"/><rect x="8" y="7" width="4" height="6" rx="1.2"/><rect x="13.5" y="7" width="4" height="6" rx="1.2"/>') }, h('b', 'O fluxo aparece aqui'), h('span', 'Preencha as colunas para ver o desenho.'), h('button.btn.primary', { onclick: () => { ver('colunas'); novo('process'); } }, 'Adicionar etapa'));
      const m = desenharFluxo(est(), tema()), fluxo = tela({ limites: () => m.caixa, centro: () => ({ x: m.caixa.w / 2, y: m.caixa.y + 100 }), clique(e) { const id = e.target.closest('[data-id]')?.dataset.id; selecionar(id || null); if (id) det.abrir(true); } });
      fluxo.mundo.innerHTML = `${m.fundo}${m.fios.map((f) => `<path d="${caminho(f.t, f.p)}" fill="none" stroke="${f.cor}" stroke-width="${f.l}" stroke-linecap="round"${f.extra}/>`).join('')}${m.itens.map((i) => `<g data-id="${escHTML(i.id)}" transform="translate(${i.x} ${i.y.toFixed(1)})" style="cursor:pointer">${i.svg}</g>`).join('')}`;
      return h('div.sip-fluxo', fluxo.el);
    }
    const tema = () => TEMA[document.getElementById('os').dataset.theme === 'dark' ? 'escuro' : 'claro'];
    function renderCab() {
      if (cab.contains(document.activeElement)) return;
      const campo = (k, rotulo, ph) => { const i = areaViva(est().cais[k] || '', (v) => { cais({ [k]: v.replace(/\n/g, ' ') }); hist.registrar(`cab:${k}`); }, { ph, rotulo }); return h('label.sip-lim', h('small', rotulo), i); }, t = areaViva(est().processName, (v) => { est().processName = v.replace(/\n/g, ' '); hist.registrar('nome'); sugerir(); }, { ph: 'Nome do processo', classe: '.sip-nome' });
      encher(cab, t, h('div.sip-lims', campo('inicio', 'Começa', 'O que dá início'), campo('fim', 'Termina', 'O que encerra'), campo('dono', 'Dono do processo', 'Quem responde por ele')));
    }
    const sugerir = () => { if (!ctx.arquivo && est().processName.trim()) ctx.titulo(`SIPOC ${est().processName.trim().slice(0, 50)}`); };
    function render() {
      if (hist.novo()) { sel = null; modo = VISOES.some(([v]) => v === est().cais.visao) ? est().cais.visao : 'colunas'; encher(cab); sugerir(); }
      if (sel && !achar(sel)) sel = null;
      const y = conteudo.scrollTop, v = visao();
      btnVisao.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); ctx.root.classList.toggle('sip-desenho', v === 'fluxo');
      encher(palco, v === 'fluxo' ? desenho() : v === 'etapas' ? matriz() : colunas()); conteudo.scrollTop = y; renderCab(); det.render();
    }

    // ---------------------------------------------------------------- painel Detalhes
    function fichaItem({ c, o }) {
      const grava = (v) => { o.text = v.replace(/\n/g, ' '); hist.registrar(`texto:${o.id}`); det.quieto(() => { if (visao() === 'fluxo') render(); else el(o.id)?.querySelector('.qld-viva')?.por(o.text); }); }, nota = (v) => { cais({ notas: { ...est().cais.notas, [o.id]: v } }); hist.registrar(`nota:${o.id}`); }, p = est().process.filter((x) => x.text.trim());
      return [topoDetalhes(c.k === 'process' ? 'Etapa' : c.nome, () => det.abrir(false)), group('Texto', areaViva(o.text, grava, { ph: c.ph, classe: '.caixa' })), c.k === 'process' ? null : group('Etapa do processo', select([['', 'Processo todo'], ...p.map((x, n) => [x.id, `${n + 1}. ${x.text}`])], etapaDe(o.id), (v) => { ligar(o.id, v); deslizar(() => mudar()); })), group('Coluna', select(COL.map((z) => [z.k, z.nome]), c.k, (k) => mover(o.id, k))),
        group({ inputs: 'Requisitos da entrada', outputs: 'Requisitos da saída' }[c.k] || 'Observação', areaViva(est().cais.notas?.[o.id] || '', nota, { ph: c.k === 'inputs' || c.k === 'outputs' ? 'Prazo, formato, qualidade esperada…' : 'Contato, sistema, norma…', classe: '.caixa' })), h('div.qld-fim', h('button.btn.pjx-perigo', { onclick: () => apagar(o.id) }, 'Apagar'))].filter(Boolean);
    }
    function resumo() {
      const n = (c) => est()[c.k].filter((i) => i.text.trim()).length, max = Math.max(1, ...COL.map(n)), pouco = COL.filter((c) => n(c) < 2), soltos = LADOS.flatMap((c) => est()[c.k]).filter((i) => i.text.trim() && !etapaDe(i.id)).length;
      return [topoDetalhes('Resumo', () => det.abrir(false)), group('Itens por coluna', COL.map((c) => medida(c.nome, (n(c) / max) * 100, n(c), c.cor))), pouco.length && pouco.length < 5 ? group('Vale completar', h('div.of-muted', pouco.map((c) => c.nome).join(', '))) : null, group('Etapas', h('div.of-muted', soltos ? `${plural(soltos, 'item vale', 'itens valem')} para o processo todo. Na visão Por etapa, arraste cada um para a etapa certa.` : 'Todos os itens estão ligados a uma etapa.')), group('Atalhos', h('div.of-muted', 'Enter cria o próximo item, Backspace em item vazio apaga. Uma lista colada vira vários itens.'))].filter(Boolean);
    }

    palco.addEventListener('click', (e) => { const x = e.target.closest('.sip-item'); if (x) selecionar(x.dataset.id); else if (!e.target.closest('button, .dsn-tela')) selecionar(null); });
    palco.addEventListener('contextmenu', (e) => { const x = e.target.closest('.sip-item'); if (!x || e.target === document.activeElement) return; e.preventDefault(); menu(x.dataset.id, e.clientX, e.clientY); });
    arrastavel(palco, { item: '.sip-item', lista: '.sip-itens:not([data-so])', zona: '.sip-col, .sip-cel', soAlca: true, reto: true, classe: 'pm-sipoc', rolarX: () => palco.querySelector('.sip-cols'), aoSegurar: (x, a, b) => menu(x.dataset.id, a, b),
      aoSoltar(s) {
        const { o, l, i, c } = achar(s.el.dataset.id), k = s.lista.dataset.k;
        if (c.k === 'process' && k !== 'process' && Object.values(est().cais.etapas || {}).includes(o.id)) aviso(ctx.root, 'A etapa saiu do processo; os itens dela valem para o processo todo', 'Desfazer', hist.desfazer);
        l.splice(i, 1); est()[k].splice(posicaoSolta(est()[k], s, '.sip-item'), 0, o); if (k === 'process') ligar(o.id, ''); else if (s.lista.dataset.e != null) ligar(o.id, s.lista.dataset.e); sel = o.id; mudar();
      } });
    // Na visão por etapa, a linha inteira acompanha a etapa.
    const subir = (n) => { const r = sel && achar(sel); if (!r || !r.l[r.i + n]) return; r.l.splice(r.i, 1); r.l.splice(r.i + n, 0, r.o); deslizar(() => mudar()); };
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey) return;
      if (e.altKey) { if (sel && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); subir(e.key === 'ArrowUp' ? -1 : 1); } return; }
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); novo((sel && achar(sel)?.c.k) || 'process'); } else if (/^[1-3]$/.test(e.key)) ver(VISOES[e.key - 1][0]);
      else if (sel && e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); focar(sel); } else if (sel && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); apagar(sel); } else if (e.key === 'Escape') selecionar(null);
      else if (/^Arrow/.test(e.key) && visao() !== 'fluxo') { const t = [...palco.querySelectorAll('.sip-item')], i = t.findIndex((x) => x.dataset.id === sel), n = t[i < 0 ? 0 : i + (/Up|Left/.test(e.key) ? -1 : 1)]; if (n) { e.preventDefault(); selecionar(n.dataset.id); n.scrollIntoView({ block: 'nearest' }); } }
    });
    const mo = new MutationObserver(() => { if (visao() === 'fluxo') render(); }); mo.observe(document.getElementById('os'), { attributes: true, attributeFilter: ['data-theme'] }); const sair = wm.on('close', (w) => { if (w === ctx.win) { sair(); mo.disconnect(); } });
    const btnVisao = h('div.segmented.sip-visao', ...VISOES.map(([v, r]) => h('button', { 'data-v': v, onclick: () => ver(v) }, r)));
    const porEtapa = () => Object.values(est().cais.etapas || {}).some((v) => est().process.some((p) => p.id === v)), t = (k, et) => est()[k].filter((o) => o.text.trim() && etapaDe(o.id) === et).map((o) => o.text);
    /** Tabela para planilha e impressão: por etapa quando há ligações; senão, as cinco listas lado a lado. */
    const linhas = () => { if (porEtapa()) { const l = est().process.filter((p) => p.text.trim()).map((p, n) => [t('suppliers', p.id), t('inputs', p.id), [`${n + 1}. ${p.text}`], t('outputs', p.id), t('customers', p.id)]), s = LADOS.map((c) => t(c.k, '')); return s.some((x) => x.length) ? [...l, [s[0], s[1], ['Processo todo'], s[2], s[3]]] : l; } const c = COL.map((x) => est()[x.k].filter((i) => i.text.trim()).map((i, n) => (x.k === 'process' ? `${n + 1}. ${i.text}` : i.text))); return Array.from({ length: Math.max(0, ...c.map((x) => x.length)) }, (_, n) => c.map((x) => (x[n] ? [x[n]] : []))); };
    const nome = () => (ctx.arquivo ? nomeDoc(ctx) : est().processName.trim() ? `SIPOC ${est().processName.trim()}` : nomeDoc(ctx)), desenhoClaro = () => svgDe(desenharFluxo(est(), TEMA.claro));
    return {
      render, foco: () => { if (!est().processName) cab.querySelector('.sip-nome textarea')?.focus(); },
      barra: [btnVisao, bigBtn('plus', 'Item', (e) => menuEm(e.currentTarget, COL.map((c) => ({ label: `${c.um[0].toUpperCase()}${c.um.slice(1)}`, action: () => novo(c.k) })))), det.btn],
      menus: () => ({ Editar: menuEditar(hist), Matriz: [...COL.map((c) => ({ label: `Adicionar ${c.um}`, action: () => novo(c.k) })), { sep: true }, ...VISOES.map(([v, label], i) => ({ label: `Ver ${label.toLowerCase()}`, shortcut: String(i + 1), checked: visao() === v, action: () => ver(v) })), { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => det.abrir() }] }),
      exportar: [...exportarDesenho(desenhoClaro, nome), { sep: true }, ...exportarTabela(() => [COL.map((c) => c.nome), ...linhas().map((l) => l.map((x) => x.join('\n')))], nome, [32, 36, 40, 36, 32])],
      imprimir: () => folha(est().processName || nomeDoc(ctx), ['Matriz SIPOC', hojeExtenso(), est().cais.dono && `Dono: ${escHTML(est().cais.dono)}`].filter(Boolean).join(' · '), 'th{color:#fff;background:var(--c);font-size:9.5pt;border-color:var(--c);width:20%}td:nth-child(3){background:#f0f6ff;font-weight:600}td div+div{margin-top:4px}.b{display:flex;gap:24px;margin:0 0 10px}.m{break-before:page;text-align:center}.m svg{max-width:100%;max-height:17cm;width:auto;height:auto}',
        `${est().cais.inicio || est().cais.fim ? `<div class="b">${est().cais.inicio ? `<div><b>Começa:</b> ${escHTML(est().cais.inicio)}</div>` : ''}${est().cais.fim ? `<div><b>Termina:</b> ${escHTML(est().cais.fim)}</div>` : ''}</div>` : ''}<table><thead><tr>${COL.map((c) => `<th style="--c:${mistura(c.cor, '#000000', .15)}">${c.nome}</th>`).join('')}</tr></thead><tbody>${linhas().map((l) => `<tr>${l.map((x) => `<td>${x.map((y) => `<div>${escHTML(y)}</div>`).join('')}</td>`).join('')}</tr>`).join('')}</tbody></table><div class="m">${desenhoClaro()}</div>`, true),
    };
  },
};

const ESTILO = `
.pm-sipoc .of-inspector { width: 268px; } .sip-visao { margin-right: 8px; flex: none; } .sip-visao button { height: 24px; } #os[data-theme="dark"] .sip-visao button.on { background: #636366; } .sip-conteudo { padding: 16px 20px 40px; display: flex; flex-direction: column; } .sip-palco { flex: 1; min-height: 0; position: relative; }
.sip-cab { margin-bottom: 14px; } .sip-nome { font-size: 22px; line-height: 28px; font-weight: 700; letter-spacing: -.012em; margin-left: -6px; } .sip-nome > textarea, .sip-nome::after { padding: 1px 6px; } .sip-lims { display: flex; gap: 22px; margin-top: 4px; flex-wrap: wrap; } .sip-lim { display: flex; align-items: baseline; gap: 2px; min-width: 190px; } .sip-lim small { color: var(--text-2); font-size: 12px; font-weight: 600; white-space: nowrap; } .sip-lim .qld-viva { flex: 1; min-width: 130px; } .sip-lim .qld-viva > textarea, .sip-lim .qld-viva::after { padding: 2px 6px; }
.sip-tit { display: flex; align-items: center; gap: 9px; padding: 2px 4px 8px; } .sip-tit i { width: 28px; height: 28px; border-radius: 8px; background: var(--c); color: #fff; font: 800 15px var(--font); display: grid; place-items: center; flex: none; } .sip-tit div { min-width: 0; flex: 1; } .sip-tit b { display: block; font-size: 13.5px; } .sip-tit small { color: var(--text-2); font-size: 11.5px; } .sip-tit > span { color: var(--text-2); font-size: 12px; font-variant-numeric: tabular-nums; }
.sip-cols { display: grid; grid-template-columns: repeat(5, minmax(168px, 1fr)); gap: 20px; align-items: start; } .sip-col { background: var(--pm-card); border-radius: 12px; border-top: 4px solid var(--c); box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 3px rgba(0, 0, 0, .06); padding: 10px 8px 6px; position: relative; min-height: 260px; } .sip-col:not(:last-child)::after { content: ""; position: absolute; right: -16px; top: 20px; width: 11px; height: 14px; background: var(--text-3); clip-path: polygon(0 0, 100% 50%, 0 100%, 30% 50%); } .sip-col .pm-add { padding: 6px 10px; } .sip-col.pjx-alvo, .sip-cel.pjx-alvo { background: color-mix(in srgb, var(--accent) 9%, var(--pm-card)); }
.sip-itens { position: relative; min-height: 8px; display: flex; flex-direction: column; gap: 4px; } .sip-item { display: flex; align-items: flex-start; border-radius: 8px; background: color-mix(in srgb, var(--c) 8%, var(--pm-card)); line-height: 18px; position: relative; padding: 2px 2px 2px 4px; } .sip-item:hover { background: color-mix(in srgb, var(--c) 13%, var(--pm-card)); } .sip-item.sel { box-shadow: 0 0 0 2px var(--accent); } .sip-item .qld-viva { flex: 1; } .sip-item .qld-viva > textarea:focus { background: none; box-shadow: none; } .sip-item.etapa .qld-viva { font-weight: 600; } .sip-item .pm-ib { width: 20px; height: 24px; margin-top: 1px; } .sip-item .pm-ib svg { width: 13px; height: 13px; }
.sip-alca { width: 10px; height: 26px; display: grid; place-items: center; color: var(--text-3); opacity: 0; flex: none; margin: 0 -2px 0 -4px; } .sip-alca svg { width: 13px; height: 13px; } .sip-item:hover .sip-alca, .sip-item.rhover .sip-alca { opacity: 1; } @media (pointer: coarse) { .sip-alca { opacity: .6; width: 16px; } } .sip-n { width: 20px; height: 20px; border-radius: 50%; background: var(--c); color: #fff; font: 700 11px var(--font); display: grid; place-items: center; flex: none; margin: 3px 0 0 3px; } .sip-liga { border: 0; min-width: 18px; height: 18px; border-radius: 9px; background: color-mix(in srgb, #007aff 16%, transparent); color: color-mix(in srgb, #007aff 70%, var(--pjx-tinta)); font: 700 10.5px var(--font); padding: 0 5px; margin: 4px 2px 0 0; flex: none; } .sip-nota { color: var(--text-2); display: grid; margin: 7px 3px 0 0; } .sip-nota svg { width: 12px; height: 12px; }
.sip-mat { background: var(--pm-card); border-radius: 12px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 3px rgba(0, 0, 0, .06); min-width: 880px; } .sip-linha { display: grid; grid-template-columns: 1fr 1fr 1.15fr 1fr 1fr; border-bottom: 1px solid var(--pm-line); } .sip-linha.cab { padding-top: 10px; } .sip-linha.cab .sip-tit { padding: 2px 12px 8px; } .sip-cel { padding: 8px 8px 8px; border-right: 1px solid var(--pm-line); position: relative; min-height: 50px; display: flex; flex-direction: column; } .sip-cel:last-child { border-right: 0; } .sip-cel.p { background: color-mix(in srgb, #007aff 4%, var(--pm-card)); } .sip-cel .sip-itens { flex: none; } .sip-cel:not(.p) .sip-itens { min-height: 14px; } .sip-mais { border: 0; background: none; color: var(--accent); height: 22px; border-radius: 6px; font-size: 15px; line-height: 20px; opacity: 0; margin-top: 2px; } .sip-cel:hover .sip-mais, .sip-cel.rhover .sip-mais, .sip-mais:focus-visible { opacity: 1; } .sip-mais:hover { background: var(--pm-soft); } @media (pointer: coarse) { .sip-mais { opacity: .7; } } .sip-linha.todo { background: var(--pm-soft); } .sip-todo { padding: 4px 8px; } .sip-todo b { display: block; font-weight: 600; } .sip-todo small { color: var(--text-2); font-size: 11.5px; } .sip-novaet { padding: 10px 16px; }
.sip-desenho .sip-conteudo { background: var(--win-bg); overflow: hidden; padding-bottom: 0; } .sip-fluxo { position: absolute; inset: 0 -20px 0; } .sip-palco .pm-empty { padding: 80px 20px; } .sip-palco .pm-empty .btn { height: 26px; margin-top: 6px; }
.sip-mini { position: absolute; inset: 0; background: #f5f5f7; display: flex; gap: 4px; padding: 10px 6px; font: 5.5px/1.3 -apple-system, Helvetica; color: #333; text-align: left; } .sip-mini > div { flex: 1; min-width: 0; background: #fff; border-radius: 4px; border-top: 3px solid var(--c); padding: 3px; overflow: hidden; } .sip-mini b { color: var(--c); font-size: 9px; } .sip-mini i { display: block; font-style: normal; background: color-mix(in srgb, var(--c) 10%, #fff); border-radius: 2px; padding: 1.5px 2px; margin-top: 2.5px; max-height: 17px; overflow: hidden; }
@container pjx (max-width: 1010px) { .sip-cols { overflow-x: auto; padding-bottom: 8px; } }
@container pjx (max-width: 700px) { .sip-conteudo { padding: 12px 12px 60px; } .sip-nome { font-size: 19px; line-height: 25px; } .sip-lims { gap: 2px; flex-direction: column; } .sip-cols { grid-template-columns: 1fr; overflow: visible; gap: 22px; } .sip-col { min-height: 0; } .sip-col:not(:last-child)::after { right: calc(50% - 6px); top: auto; bottom: -18px; rotate: 90deg; } .sip-mat { min-width: 0; background: none; box-shadow: none; } .sip-linha.cab { display: none; } .sip-linha { display: flex; flex-direction: column; background: var(--pm-card) !important; border-radius: 12px; border: 0; margin-bottom: 12px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 3px rgba(0, 0, 0, .06); overflow: hidden; } .sip-cel { border: 0; border-top: 1px solid var(--pm-line); min-height: 0; padding: 6px 10px 8px; } .sip-cel.p { order: -1; border-top: 0; padding: 10px; } .sip-cel[data-r]::before { content: attr(data-r); font-size: 11px; font-weight: 600; color: var(--text-2); padding-bottom: 4px; } .sip-mais { position: absolute; right: 8px; top: 2px; width: 28px; } .sip-fluxo { inset: 0 -12px 0; } }
@media (max-width: 760px) { .sip-visao button { padding: 0 7px; } .sip-visao { margin-right: 2px; } }
`;
