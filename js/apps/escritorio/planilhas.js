// Planilhas: abre .xlsx com a formatação do Excel, edita e exporta de volta; abas, fórmulas em português, tabelas, filtros, gráficos; lê e grava também .ods e CSV.
import { painelAbrir } from '../../aparelho.js';
import { h, compact, clamp, uid, isTouch, onContext } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs } from '../../vfs.js';
import { register, launch } from '../../core.js';
import { lib, tbtn, bigBtn, btnSalvar, select, colorInput, sep, group, row, galeria, destinoSalvar, semExt, extOf, entregar, imprimir, menuEm, notify, escHTML } from './comum.js';
import { evaluate, avaliarFaixa, dependencias, areaDe, estouro, parseInput, formatValue, colName, addr, parseAddr, shiftFormula, fromExcel, toExcel, Err, ERR, erroDe, FORMATOS, FUNCOES, fmtGeneral, toSerial } from './formulas.js';
import { interna, soEstilo, VAZIO, codigoDe, codigoCais, tipoDe, mudarCasas, formatar, fonteCSS, FONTES, TAMANHOS, BORDAS, claro } from './planilha-formato.js';
import { HW, HH, CW, RH, novaAba, novoLivro, cel, poe, ehFormula, fundoDe, estiloDe, usado, larguraDe, alturaDe, ancorar, dentro, cruza, mesclaEm, envolver, areaTxt, foto, paraJSON, deJSON, inserirApagar, trocarNomeAba } from './planilha-modelo.js';
import { criarGrade, exibir, cssFundo, esquecerMedidas } from './planilha-grade.js';
import { criarRegras } from './planilha-regras.js';
import { svgGrafico, TIPOS_GRAFICO } from './planilha-graficos.js';
import { showMenu, perguntar } from '../../system.js';
import { appIcon } from '../../icons.js';

const IC = {
  quebra: '<path d="M3 5h14M3 10h11a3 3 0 0 1 0 6h-4M12 13.5 9.5 16l2.5 2.5"/>', mescla: '<rect x="3" y="5" width="14" height="10" rx="1.5"/><path d="M5.5 10h3.2M11.3 10h3.2M7.2 8.3 8.9 10l-1.7 1.7M12.8 8.3 11.1 10l1.7 1.7"/>',
  top: '<path d="M3 4h14M6 8h8M6 12h8"/>', center: '<path d="M3 3.5h14M6 8.2h8M6 11.8h8M3 16.5h14"/>', bottom: '<path d="M6 8h8M6 12h8M3 16h14"/>',
};
const MOEDA = { fmt: 'moeda' };
function modelo(nome) {
  const b = novoLivro(), s = b.sheets[0];
  s.medida = 1;
  const put = (a, v, st) => { const p = parseInput(String(v)), q = parseAddr(a), e = { ...(p.fmt ? { fmt: p.fmt } : {}), ...st }; poe(s, q.r, q.c, { v: p.f ?? p.v, ...(Object.keys(e).length ? { s: interna(e) } : {}) }); };
  const head = { b: true, bg: '#e8f0fe' };
  if (nome === 'Orçamento') {
    s.name = 'Orçamento';
    [['A1', 'Orçamento mensal', { b: true, fs: 12 }], ['A3', 'Categoria', head], ['B3', 'Previsto', head], ['C3', 'Realizado', head], ['D3', 'Diferença', head]].forEach(([a, v, st]) => put(a, v, st));
    [['Moradia', 1800, 1800], ['Alimentação', 1200, 1340], ['Transporte', 450, 380], ['Saúde', 300, 260], ['Lazer', 400, 520], ['Outros', 250, 190]].forEach(([c, p, r], i) => {
      const n = i + 4; put(`A${n}`, c); put(`B${n}`, p, MOEDA); put(`C${n}`, r, MOEDA); put(`D${n}`, `=B${n}-C${n}`, MOEDA);
    });
    put('A10', 'Total', { b: true }); ['B', 'C', 'D'].forEach((c) => put(`${c}10`, `=SOMA(${c}4:${c}9)`, { b: true, fmt: 'moeda' }));
    s.cols = { 0: 150, 1: 110, 2: 110, 3: 110 };
    s.charts.push({ id: 'g1', type: 'barras', range: 'A3:C9', x: 580, y: 40, w: 420, h: 260, title: 'Previsto × realizado' });
  } else if (nome === 'Lista de tarefas') {
    s.name = 'Tarefas';
    ['Tarefa', 'Responsável', 'Prazo', 'Situação'].forEach((v, i) => put(`${colName(i)}1`, v, head));
    [['Levantar requisitos', 'Ana', '10/12/2026', 'Feito'], ['Montar protótipo', 'Bruno', '15/12/2026', 'Em andamento'], ['Validar com a área', 'Carla', '20/12/2026', 'A fazer']].forEach((r, i) => r.forEach((v, j) => put(`${colName(j)}${i + 2}`, v)));
    put('F1', 'Feitas', head); put('F2', '=CONT.SE(D2:D50;"Feito")'); put('G1', 'Total', head); put('G2', '=CONT.VALORES(A2:A50)');
    s.cols = { 0: 200, 1: 120, 2: 100, 3: 120 };
    s.dv = [{ refs: [[1, 3, 49, 3]], a: { type: 'list', allowBlank: '1' }, f1: '="A fazer,Em andamento,Feito"' }];
  } else if (nome === 'Estoque') {
    s.name = 'Estoque';
    ['Item', 'Unidade', 'Estoque', 'Mínimo', 'Preço', 'Valor', 'Alerta'].forEach((v, i) => put(`${colName(i)}1`, v, head));
    [['Papel A4', 'resma', 40, 20, 24.9], ['Caneta azul', 'caixa', 6, 10, 18.5], ['Toner', 'unid.', 3, 2, 289]].forEach((r, i) => {
      const n = i + 2; r.forEach((v, j) => put(`${colName(j)}${n}`, v, j === 4 ? MOEDA : undefined));
      put(`F${n}`, `=C${n}*E${n}`, MOEDA); put(`G${n}`, `=SE(C${n}<D${n};"Repor";"OK")`);
    });
    s.cols = { 0: 160 };
  }
  return b;
}
const MODELOS = [{ nome: 'Em branco' }, { nome: 'Orçamento' }, { nome: 'Lista de tarefas' }, { nome: 'Estoque' }];
const miniTabela = (nome) => {
  const s = (nome === 'Em branco' ? novoLivro() : modelo(nome)).sheets[0];
  const ctx = { sheet: 0, sheetIndex: () => 0, get: (si, r, c) => { const x = cel(s, r, c); return ehFormula(x) ? evaluate(x.v, ctx) : x?.v ?? ''; } };
  let html = '<table class="of-mini-sheet">';
  for (let r = 0; r < 9; r++) { html += '<tr>'; for (let c = 0; c < 5; c++) { const st = estiloDe(s, r, c); html += `<td${st.bg ? ` style="background:${st.bg};font-weight:600"` : ''}>${escHTML(formatValue(ctx.get(0, r, c), st.fmt))}</td>`; } html += '</tr>'; }
  return `${html}</table>`;
};

/** Separa texto em linhas e colunas, respeitando aspas (CSV e o que vem copiado do Excel). */
function lerTabulado(t, sepr) {
  const out = [[]]; let cur = '', q = false, ini = true;
  const fecha = () => { out[out.length - 1].push(cur); cur = ''; ini = true; };
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else if (ch !== '\r') cur += ch; continue; }
    if (ch === '"' && ini) { q = true; ini = false; } else if (ch === sepr) fecha(); else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; fecha(); out.push([]); } else { cur += ch; ini = false; }
  }
  fecha();
  if (out.length > 1 && out[out.length - 1].length === 1 && out[out.length - 1][0] === '') out.pop();
  return out;
}
/** Lê CSV/TSV (separador ";", "," ou tabulação, detectado pela primeira linha), entendendo números do jeito brasileiro. */
function lerCSV(texto, nome) {
  const t = texto.replace(/^\ufeff/, ''), first = t.split(/\r?\n/)[0] || '';
  const sepr = first.includes('\t') ? '\t' : (first.split(';').length >= first.split(',').length ? ';' : ',');
  const s = novaAba(nome.slice(0, 31) || 'Planilha 1');
  lerTabulado(t, sepr).forEach((l, r) => l.forEach((v, c) => { if (v === '') return; const p = parseInput(v), x = p.f ?? p.v; (s.lin[r] ||= [])[c] = { v: x, ...(p.fmt ? { s: interna({ fmt: p.fmt }) } : {}), ...(p.f ? { v, x: 1 } : {}) }; }));
  return s;
}
const FONTES_LIVRES = /calibri|carlito|aptos|cambria|caladea/i;
/** Espera as fontes com medidas do Office, para as quebras de linha e alturas saírem certas já na primeira vez. */
async function fontesProntas() {
  const l = ['Calibri', 'Cambria'].flatMap((f) => ['', '700 ', 'italic ', 'italic 700 '].map((p) => document.fonts.load(`${p}12px ${f}`, 'aé')));
  await Promise.race([Promise.allSettled(l), new Promise((ok) => setTimeout(ok, 2500))]);
  esquecerMedidas();
}
/** Arrasto com os eventos na janela (funciona com mouse, toque e com o celular de controle). */
function arrastar(mover, fim) {
  const up = (e) => { removeEventListener('pointermove', mover); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); fim?.(e); };
  addEventListener('pointermove', mover); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}

/** Extensões que o painel Abrir mostra. */
const ABRE = ['cplan', 'xlsx', 'xlsm', 'xls', 'ods', 'csv', 'tsv'];

register({ id: 'planilhas', name: 'Planilhas', launch({ path } = {}) {
  const app = this;
  let file = path || null, origem = null, dirty = false, book = novoLivro(), sugestao = null;
  let sel = { r: 0, c: 0, r2: 0, c2: 0 }, editing = null, undo = [], redo = [], ultimo = { g: null, t: 0 };
  const sh = () => book.sheets[book.active];

  // ---------------------------------------------------------------- cálculo
  // Fórmulas vindas do Excel mostram o resultado gravado no arquivo até a primeira edição (menos as que dependem de HOJE() e afins).
  let memo = new Map(), faixas = new Map(), lims = new Map(), volateis = new Map(), sujo = false;
  const visiting = new Set(), iterados = new Map();
  const chave = (si, r, c) => (si * 1048576 + r) * 16384 + c, guardado = (k) => (k?.e ? erroDe(k.e) || ERR.val : k);
  const sheetIndex = (n) => book.sheets.findIndex((s) => s.name.toLowerCase() === n.toLowerCase());
  const limites = (si) => { if (!lims.has(si)) { const u = usado(book.sheets[si]); lims.set(si, { r: Math.max(0, u.r), c: Math.max(0, u.c) }); } return lims.get(si); };
  const faixa = (si, r0, c0, r1, c1) => {
    const k = `${si}:${r0}:${c0}:${r1}:${c1}`; let f = faixas.get(k);
    if (!f) { f = { range: true, vals: [], r0, c0 }; for (let r = r0; r <= r1; r++) { const l = book.sheets[si]?.lin[r], o = new Array(c1 - c0 + 1); for (let c = c0; c <= c1; c++) o[c - c0] = l?.[c] ? value(si, r, c) : null; f.vals.push(o); } faixas.set(k, f); }
    return f;
  };
  const tabela = (nome, si, r, c) => {
    for (let i = 0; i < book.sheets.length; i++) for (const t of book.sheets[i].tabs || []) if (nome ? t.n?.toLowerCase() === nome.toLowerCase() : i === si && dentro(t.a, r, c)) return { sheet: i, r0: t.a[0], c0: t.a[1], r1: t.a[2], c1: t.a[3], cab: t.cab, tot: t.tot, cols: t.cols.map((x, j) => (t.cab ? String(value(i, t.a[0], t.a[1] + j) ?? '') : x.n)) };
    return null;
  };
  const BASE = { get: (si, r, c) => value(si, r, c), sheetIndex, faixa, limites, tabela, nome: (n) => book.nomes?.find((x) => x.n.toLowerCase() === n.toLowerCase())?.f, oculta: (si, r, manual) => { const x = book.sheets[si].rows[r]; return !!(x?.f || (manual && x?.o)); }, bruto: (si, r, c) => cel(book.sheets[si], r, c)?.v };
  const ctx = (si = book.active, r = 0, c = 0, fa) => ({ ...BASE, sheet: si, r, c, ...(fa ? { arr: true } : {}) });
  function precisa(si, r, c, x) {
    if (sujo) return true;
    const k = chave(si, r, c); if (volateis.has(k)) return volateis.get(k);
    volateis.set(k, false);
    const d = dependencias(x.v); let p = d.volatil;
    for (const t of p ? [] : d.refs) { const a = areaDe(t, ctx(si, r, c)), L = a && book.sheets[a.sheet].lin; for (let i = a ? a.r0 : 1; a && !p && i <= Math.min(a.r1, L.length - 1); i++) for (let j = a.c0; !p && L[i] && j <= Math.min(a.c1, L[i].length - 1); j++) if (ehFormula(L[i][j]) && precisa(a.sheet, i, j, L[i][j])) p = true; if (p) break; }
    volateis.set(k, p);
    return p;
  }
  function value(si, r, c) {
    const x = book.sheets[si]?.lin[r]?.[c];
    if (!x || !('v' in x)) return null;
    if (!ehFormula(x)) return (typeof x.v === 'string' && x.v[0] === '#' && !x.x && erroDe(x.v)) || (x.v ?? '');
    const k = chave(si, r, c);
    if (memo.has(k)) return memo.get(k);
    if (x.k !== undefined && !precisa(si, r, c, x)) return guardado(x.k);
    // fórmula que olha para ela mesma (carimbo de data com cálculo iterativo): vale o resultado anterior
    if (visiting.has(k)) return iterados.has(k) ? iterados.get(k) : x.k !== undefined ? guardado(x.k) : book.iter ? null : ERR.circ;
    visiting.add(k);
    let out;
    try { out = evaluate(x.v, ctx(si, r, c, x.fa)); } finally { visiting.delete(k); }
    if (out instanceof Err && out.sup && x.k !== undefined) out = guardado(x.k);
    memo.set(k, out);
    if (book.iter) iterados.set(k, out);
    return out;
  }
  /** Valor de uma célula. Se a cadeia de fórmulas for longa demais para a pilha (saldo linha a linha), calcula por partes e tenta de novo. */
  function valor(r, c, si = book.active) {
    try { return value(si, r, c) ?? ''; } catch (e) {
      if (!estouro(e)) throw e;
      visiting.clear();
      for (const d of [1, -1]) book.sheets.forEach((s, i) => { const n = s.lin.length; for (let j = 0; j < n; j++) { const q = d > 0 ? j : n - 1 - j; s.lin[q]?.forEach((x, k) => { if (ehFormula(x)) try { value(i, q, k); } catch { visiting.clear(); } }); } });
      try { return value(si, r, c) ?? ''; } catch { visiting.clear(); return ERR.val; }
    }
  }
  const regras = criarRegras({ aba: sh, valor: (r, c) => valor(r, c), ctx: () => ctx() });
  const recalc = () => { memo = new Map(); faixas = new Map(); lims = new Map(); volateis = new Map(); visiting.clear(); regras.limpar(); };
  const nativo = () => !book.font;
  const shown = (r, c, si = book.active) => exibir(valor(r, c, si), estiloDe(book.sheets[si], r, c), nativo()).t ?? '########';
  const tipoFmt = (st) => (st.nf != null ? tipoDe(st.nf) : st.fmt || 'auto');

  // ---------------------------------------------------------------- estrutura
  const nameBox = h('input.sp-name', { spellcheck: false, 'aria-label': 'Célula ou intervalo' });
  const fx = h('textarea.sp-fx', { spellcheck: false, rows: 1, placeholder: 'Digite um valor ou uma fórmula (=SOMA(A1:A5))', 'aria-label': 'Conteúdo da célula' });
  const fxBar = h('div.sp-fxbar', nameBox, h('span.sp-fxicon', { html: '<svg viewBox="0 0 20 20"><text x="3" y="15" font-size="13" font-style="italic" fill="currentColor" font-family="Georgia,serif">fx</text></svg>' }), fx);
  const scroller = h('div.sp-scroll', { tabindex: 0 });
  const editor = h('textarea.sp-edit', { spellcheck: false, rows: 1 });
  // Campo invisível que recebe a digitação quando nenhuma célula está em edição (teclado, ditado, celular de controle).
  const sink = h('input.sp-sink', { 'aria-label': 'Célula selecionada', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
  const grade = criarGrade({ scroller, aba: sh, livro: () => book, valor: (r, c) => valor(r, c), regras, escuro: () => document.getElementById('os').dataset.theme === 'dark' });
  const caixaSel = () => h('div.sp-selbox', h('div.sp-fill'), h('i.pl-alca.a'), h('i.pl-alca.b'));
  const selBox = caixaSel(), selFixas = { tm: caixaSel(), ml: caixaSel(), tt: caixaSel() }, listaBtn = h('button.pl-lista', { title: 'Escolher da lista', tabindex: -1 }), balao = h('div.pl-nota');
  grade.camada.append(selBox, editor, sink, listaBtn, balao);
  for (const k of Object.keys(selFixas)) grade.sobre[k].append(selFixas[k]);
  const tabs = h('div.sp-tabs'), status = h('div.sp-stat'), zoomTxt = h('button.pl-zoomv', { title: 'Voltar a 100%', onclick: () => zoom(100) });
  const zoomBar = h('div.pl-zoom', h('button', { title: 'Diminuir o zoom', onclick: () => zoom(passoZoom(-1)) }, '−'), zoomTxt, h('button', { title: 'Aumentar o zoom', onclick: () => zoom(passoZoom(1)) }, '+'));
  const formatBar = h('div.of-formatbar'), inspector = h('aside.of-inspector');
  const root = h('div.of-app.sp', h('div.of-main', h('div.of-center', formatBar, fxBar, scroller, h('div.sp-bottom', tabs, status, zoomBar)), inspector));

  const toolbar = h('div.of-toolbar',
    bigBtn('fx', 'Função', (e) => menuEm(e.currentTarget, [
      ...[['SOMA', 'Soma'], ['MÉDIA', 'Média'], ['MÍNIMO', 'Mínimo'], ['MÁXIMO', 'Máximo'], ['CONT.VALORES', 'Contagem']].map(([f, l]) => ({ label: l, action: () => autoFuncao(f) })),
      { sep: true }, { label: 'Todas as funções…', action: () => { insTab = 'funcoes'; toggleInspector(true); } }])),
    bigBtn('chart', 'Gráfico', (e) => menuEm(e.currentTarget, TIPOS_GRAFICO.map(([t, l]) => ({ label: l, action: () => novoGrafico(t) })))),
    bigBtn('sortAsc', 'Ordenar', (e) => menuEm(e.currentTarget, [{ label: 'Crescente (A→Z)', action: () => ordenar(1) }, { label: 'Decrescente (Z→A)', action: () => ordenar(-1) }, { sep: true }, { label: sh().filtro ? 'Remover o filtro' : 'Filtrar por coluna', action: alternarFiltro }])),
    h('span.of-tsep'),
    bigBtn('format', 'Formatar', () => toggleInspector()),
    h('span.of-tsep'),
    btnSalvar(() => salvar()),
    bigBtn('share', 'Exportar', (e) => menuExportar(e.currentTarget)));

  const tema = new MutationObserver(() => render());
  const win = wm.open({ app, title: 'Sem título', width: 1080, height: 700, tall: true, toolbar, content: root, noScroll: true, minWidth: 420, minHeight: 300,
    documento: { nome: () => (file ? semExt(file) : sugestao || 'Sem título'), alterado: () => dirty, salvar: () => salvar() }, onClose: () => { tema.disconnect(); tamanho.disconnect(); } });
  tema.observe(document.getElementById('os'), { attributes: true, attributeFilter: ['data-theme'] });
  const setTitle = () => win.setTitle(`${file ? semExt(file) : sugestao || 'Sem título'}${dirty ? ' — Editado' : ''}`);
  const snapshot = () => foto(book);
  /** Fecha uma alteração: guarda o passo do desfazer, recalcula, ajusta a altura das linhas automáticas e redesenha. "grupo" junta mudanças seguidas (arrastar a cor). */
  function mudou(antes, linhas = null, grupo = null) {
    const t = Date.now();
    if (antes && !(grupo && grupo === ultimo.g && t - ultimo.t < 1500)) { undo.push(antes); if (undo.length > 100) undo.shift(); }
    redo = []; ultimo = { g: grupo, t }; sujo = true;
    if (!dirty) { dirty = true; setTitle(); }
    recalc();
    const autos = linhas && [...new Set(linhas)].filter((r) => { const x = sh().rows[r]; return !x || x.h == null || x.a; });
    if (autos?.length) grade.ajustarAlturas(autos);
    render();
    // depois de um botão ou menu do painel, a digitação volta para a célula
    const f = document.activeElement; if (!isTouch && f?.closest('.of-inspector, .of-formatbar') && root.contains(f) && !f.matches('[type=color], [type=number], .field')) focusSink();
  }

  root.addEventListener('pointerdown', (e) => { if (e.target.closest('.of-inspector button, .sp-tabs button, .pl-zoom button') && !e.target.closest('input')) e.preventDefault(); }); // não tira o foco da célula

  // ---------------------------------------------------------------- desenho
  function render() { grade.medirFolha(); grade.desenhar(true); renderObjetos(); paintSel(); renderTabs(); }
  let rafScroll = 0, rafTam = 0;
  scroller.addEventListener('scroll', () => { cancelAnimationFrame(rafScroll); rafScroll = requestAnimationFrame(() => { if (grade.desenhar()) marcarCab(); if (editing?.input === editor) posEditor(); }); });
  const tamanho = new ResizeObserver(() => { cancelAnimationFrame(rafTam); rafTam = requestAnimationFrame(() => { grade.medirFolha(); grade.desenhar(true); paintSel(); }); });
  tamanho.observe(scroller);
  const passoZoom = (d) => { const l = [25, 50, 70, 80, 90, 100, 110, 125, 150, 175, 200, 300, 400], z = sh().zoom || 100; return d > 0 ? l.find((x) => x > z) || 400 : l.slice().reverse().find((x) => x < z) || 25; };
  function zoom(z) { const s = sh(), fx0 = scroller.scrollLeft / (s.zoom || 100), fy0 = scroller.scrollTop / (s.zoom || 100); s.zoom = clamp(Math.round(z), 10, 400); render(); scroller.scrollLeft = fx0 * s.zoom; scroller.scrollTop = fy0 * s.zoom; }
  scroller.addEventListener('wheel', (e) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); zoom((sh().zoom || 100) * Math.exp(-e.deltaY * 0.006)); }, { passive: false });

  // ---------------------------------------------------------------- seleção
  /** Área selecionada [r0, c0, r1, c1], sem cortar mesclagens (menos ao selecionar linhas ou colunas inteiras). */
  const area = () => { const a = [Math.min(sel.r, sel.r2), Math.min(sel.c, sel.c2), Math.max(sel.r, sel.r2), Math.max(sel.c, sel.c2)]; return sel.t ? a : envolver(sh(), a); };
  const norm = () => { const [r0, c0, r1, c1] = area(); return { r0, c0, r1, c1 }; };
  /** Só uma célula selecionada (ou uma mesclagem, que vale por uma)? */
  const unica = () => { const a = area(), m = mesclaEm(sh(), a[0], a[1]); return (a[0] === a[2] && a[1] === a[3]) || (!!m && m[2] === a[2] && m[3] === a[3] && m[0] === a[0] && m[1] === a[1]); };
  const rangeTxt = () => { const a = area(); return unica() ? addr(a[0], a[1]) : areaTxt(a); };
  const ancora = (r, c) => { const m = mesclaEm(sh(), r, c); return m ? [m[0], m[1]] : [r, c]; };
  function marcarCab() {
    const n = norm();
    grade.folha.querySelectorAll('th[data-c]').forEach((th) => th.classList.toggle('on', th.dataset.c >= n.c0 && th.dataset.c <= n.c1));
    grade.folha.querySelectorAll('th[data-r]').forEach((th) => th.classList.toggle('on', th.dataset.r >= n.r0 && th.dataset.r <= n.r1));
  }
  function caixaEm(a) {
    const { x, y, w, h: alt } = grade.caixa(a), multi = !unica(), G = grade.G, dy = G.ys[G.fl];
    Object.assign(selBox.style, { left: `${x - 1}px`, top: `${y - 1}px`, width: `${w + 1}px`, height: `${alt + 1}px` });
    for (const [k, el] of Object.entries(selFixas)) Object.assign(el.style, { left: `${x - 1}px`, top: `${y - 1 - (k === 'ml' ? dy : 0)}px`, width: `${w + 1}px`, height: `${alt + 1}px` });
    for (const el of [selBox, ...Object.values(selFixas)]) el.classList.toggle('multi', multi);
  }
  let rafIns = 0;
  function paintSel() {
    const n = norm(), s = sh();
    caixaEm(area()); marcarCab();
    nameBox.value = rangeTxt();
    const [ar, ac] = ancora(sel.r, sel.c);
    if (!editing) { fx.value = textoEdicao(ar, ac); fx.style.height = ''; }
    // estatística da seleção
    const u = usado(s); let q = 0, qn = 0, soma = 0;
    if (!unica()) for (let r = n.r0; r <= Math.min(n.r1, u.r); r++) { const l = s.lin[r]; if (l && !s.rows[r]?.f) for (let c = n.c0; c <= Math.min(n.c1, l.length - 1); c++) { if (!l[c] || !('v' in l[c])) continue; const v = valor(r, c); if (v === '') continue; q++; if (typeof v === 'number') { qn++; soma += v; } } }
    status.replaceChildren(...(q > 1 ? [qn ? h('span', `Soma: ${formatValue(soma, 'auto')}`) : null, qn ? h('span', `Média: ${formatValue(soma / qn, 'auto')}`) : null, h('span', `Contagem: ${q}`)].filter(Boolean) : []));
    zoomTxt.textContent = `${s.zoom || 100}%`;
    // lista suspensa e nota da célula
    const b = grade.caixa(mesclaEm(s, ar, ac) || [ar, ac, ar, ac]), nota = s.notas?.[addr(ar, ac)], fixa = grade.painelDe(ar, ac) !== 'mm';
    const lista = unica() && !fixa && validacao(ar, ac); listaBtn.hidden = !lista;
    if (lista) Object.assign(listaBtn.style, { left: `${b.x + b.w}px`, top: `${b.y + b.h - 21}px` });
    if (!balao.contains(document.activeElement)) { balao.hidden = !nota || !unica() || fixa; if (!balao.hidden) mostrarNota(ar, ac, nota); }
    cancelAnimationFrame(rafIns); rafIns = requestAnimationFrame(renderInspector);
  }
  function goto(r, c, extend = false) {
    const s = sh(), G = grade.G;
    r = clamp(r, 0, s.fimLin ? G.nl - 1 : 1048575); c = clamp(c, 0, s.resto?.o ? G.nc - 1 : 16383);
    if (r >= s.nrows || c >= s.ncols) { s.nrows = Math.max(s.nrows, Math.min(1048576, r + 40)); s.ncols = Math.max(s.ncols, Math.min(16384, c + 8)); grade.medirFolha(); grade.desenhar(true); }
    if (extend) { sel.r2 = r; sel.c2 = c; } else { const [ar, ac] = ancora(r, c); sel = { r: ar, c: ac, r2: ar, c2: ac }; }
    grade.rolarAte(r, c);
    if (grade.desenhar()) marcarCab();
    paintSel();
  }
  /** Anda uma célula, saltando linhas e colunas ocultas e saindo inteira de uma mesclagem. "fim" vai até a borda dos dados. */
  function mover(dr, dc, extend = false, fim = false) {
    const s = sh(); let [r, c] = extend ? [sel.r2, sel.c2] : [sel.r, sel.c];
    const m = mesclaEm(s, r, c); if (m) { if (dr > 0) r = m[2]; if (dr < 0) r = m[0]; if (dc > 0) c = m[3]; if (dc < 0) c = m[1]; }
    const oculta = () => (dr ? r >= 0 && !alturaDe(s, r) && r < grade.G.nl : c >= 0 && !larguraDe(s, c) && c < grade.G.nc), cheia = (y, x) => { const z = cel(s, y, x); return !!z && 'v' in z && z.v !== ''; };
    const passo = () => { do { r += dr; c += dc; } while (oculta()); };
    if (fim) { const u = usado(s), ate = (y, x) => y < 0 || x < 0 || y > u.r || x > u.c; const dentroDados = cheia(r, c) && cheia(r + dr, c + dc); passo(); while (!ate(r + dr, c + dc) && (dentroDados ? cheia(r + dr, c + dc) : !cheia(r, c))) passo(); if (ate(r, c) && !dentroDados) { r = clamp(r, 0, Math.max(0, u.r)); c = clamp(c, 0, Math.max(0, u.c)); } } else passo();
    if (r < 0 || c < 0) return;
    goto(r, c, extend);
  }
  const deslocado = (r, c) => { const p = grade.painelDe(r, c), G = grade.G, b = grade.caixa(mesclaEm(sh(), r, c) || [r, c, r, c]); return { ...b, x: b.x + (c < G.fc ? scroller.scrollLeft : 0), y: b.y + (r < G.fl ? scroller.scrollTop : 0), fixa: p !== 'mm' }; };
  function focusSink() { const b = deslocado(sel.r, sel.c); Object.assign(sink.style, { left: `${b.x}px`, top: `${b.y}px` }); sink.focus({ preventScroll: true }); }
  const doSink = () => { const v = sink.value; sink.value = ''; if (v && !editing) startEdit(v); };
  sink.addEventListener('input', (e) => { if (!e.isComposing) doSink(); }); // acento em composição (´ + a) só entra quando a letra fecha
  sink.addEventListener('compositionend', () => setTimeout(doSink, 0));

  /** Editando uma fórmula com o cursor depois de um operador? Então clicar nas células escreve a referência. */
  const querRef = () => editing && editing.input.value[0] === '=' && /[=(;,+\-*/^&<>:]\s*$/.test(editing.input.value.slice(0, editing.input.selectionStart ?? undefined));
  function apontar(e, p) {
    e.preventDefault();
    const inp = editing.input, i = inp.selectionStart, ini = inp.value.slice(0, i), fim = inp.value.slice(inp.selectionEnd), [r, c] = ancora(p.r, p.c);
    const escreve = (q) => { const t = q.r === r && q.c === c ? addr(r, c) : areaTxt([Math.min(r, q.r), Math.min(c, q.c), Math.max(r, q.r), Math.max(c, q.c)]); inp.value = ini + t + fim; inp.focus(); inp.setSelectionRange(i + t.length, i + t.length); (inp === editor ? fx : editor).value = inp.value; };
    escreve({ r, c });
    arrastar((ev) => escreve(grade.em(ev.clientX, ev.clientY)));
  }
  /** Seleciona arrastando, rolando a folha quando o ponteiro passa da borda. */
  function arrastarSel(aplicar) {
    let ult = null, raf = 0;
    const anda = () => { raf = 0; if (!ult) return; const b = scroller.getBoundingClientRect(), G = grade.G, v = (p, a, z) => (p < a ? (p - a) / 2 : p > z ? (p - z) / 2 : 0), dx = v(ult.clientX, b.left + G.xs[G.fc] * (scroller.scrollLeft ? 1 : 0), b.right - 12), dy = v(ult.clientY, b.top + G.ys[G.fl] * (scroller.scrollTop ? 1 : 0), b.bottom - 12); if (!dx && !dy) return; scroller.scrollBy(clamp(dx, -40, 40), clamp(dy, -40, 40)); if (grade.desenhar()) marcarCab(); aplicar(grade.em(ult.clientX, ult.clientY)); raf = requestAnimationFrame(anda); };
    arrastar((ev) => { ult = ev; aplicar(grade.em(ev.clientX, ev.clientY)); raf ||= requestAnimationFrame(anda); }, () => { ult = null; cancelAnimationFrame(raf); });
  }
  const selecionar = (t, i, estende) => { const s = grade.G; if (t === 'col') sel = { r: 0, r2: s.nl - 1, c: estende && sel.t === 'col' ? sel.c : i, c2: i, t }; else if (t === 'lin') sel = { c: 0, c2: s.nc - 1, r: estende && sel.t === 'lin' ? sel.r : i, r2: i, t }; else sel = { r: 0, c: 0, r2: s.nl - 1, c2: s.nc - 1, t }; paintSel(); };
  let toque = null;
  grade.folha.addEventListener('pointerdown', (e) => {
    const alvo = e.target; if (alvo.closest('.sp-chart, .pl-img, .sp-edit, .pl-lista, .pl-nota')) return;
    if (alvo.closest('.sp-fill')) return preencherArrastando(e);
    if (alvo.closest('.pl-alca')) return alcaToque(e, alvo.closest('.pl-alca').classList.contains('a'));
    if (alvo.closest('.pl-filtro')) { e.preventDefault(); return; }
    if (e.button > 0) { const p = grade.em(e.clientX, e.clientY), a = area(); if (editing) commit(); focusSink(); if (!dentro(a, p.r, p.c) || (p.zona !== 'cel' && sel.t !== p.zona)) { if (p.zona === 'cel') goto(p.r, p.c); else selecionar(p.zona, p.zona === 'col' ? p.c : p.r); } return; }
    const rz = alvo.closest('.sp-rz'), ra = alvo.closest('.pl-ra');
    if (rz) return redimensionar(e, 'c', Number(rz.dataset.c));
    if (ra) return redimensionar(e, 'r', Number(ra.dataset.r));
    const p = grade.em(e.clientX, e.clientY);
    if (p.zona === 'cel' && querRef()) return apontar(e, p);
    if (e.pointerType === 'touch') { toque = { t: performance.now() }; return; } // no toque, a seleção sai no "click": arrastar o dedo rola a folha
    if (editing) commit();
    e.preventDefault();
    focusSink();
    if (p.zona !== 'cel') { const i = p.zona === 'col' ? p.c : p.r; selecionar(p.zona, i, e.shiftKey); if (p.zona !== 'canto') arrastarSel((q) => { const k = p.zona === 'col' ? q.c : q.r; if (p.zona === 'col') sel.c2 = k; else sel.r2 = k; paintSel(); }); return; }
    if (e.metaKey || e.ctrlKey) { const l = linkEm(p.r, p.c); if (l) { goto(p.r, p.c); abrirLink(l); return; } }
    if (e.shiftKey) sel.t = undefined;
    goto(p.r, p.c, e.shiftKey);
    arrastarSel((q) => { if (q.r === sel.r2 && q.c === sel.c2) return; sel.r2 = q.r; sel.c2 = q.c; paintSel(); });
  });
  let ultToque = { t: 0 };
  grade.folha.addEventListener('click', (e) => {
    const alvo = e.target; if (alvo.closest('.sp-chart, .pl-img, .sp-edit, .pl-lista, .pl-nota, .sp-fill, .pl-alca, .sp-rz, .pl-ra')) return;
    const p = grade.em(e.clientX, e.clientY);
    if (alvo.closest('.pl-filtro')) { const [r, c] = [Number(alvo.closest('td').dataset.r), Number(alvo.closest('td').dataset.c)]; if (editing) commit(); goto(r, c); return menuFiltro(r, c, alvo.closest('.pl-filtro')); }
    if (toque) {
      toque = null;
      if (editing && !querRef()) commit();
      if (p.zona !== 'cel') { selecionar(p.zona, p.zona === 'col' ? p.c : p.r); return; }
      const dois = performance.now() - ultToque.t < 380 && ultToque.r === p.r && ultToque.c === p.c; ultToque = { t: dois ? 0 : performance.now(), r: p.r, c: p.c };
      goto(p.r, p.c); focusSink(); if (dois) startEdit();
    } else if (!editing) focusSink(); // o controle remoto tira o foco ao clicar; aqui ele volta
  });
  grade.folha.addEventListener('dblclick', (e) => {
    const rz = e.target.closest('.sp-rz'), ra = e.target.closest('.pl-ra');
    if (rz) return ajustarColunas(Number(rz.dataset.c)); if (ra) return ajustarLinhas(Number(ra.dataset.r));
    if (e.target.closest('.sp-chart, .pl-img, .sp-edit, .sp-fill, .pl-nota, .pl-filtro')) return;
    const p = grade.em(e.clientX, e.clientY); if (p.zona === 'cel') { goto(p.r, p.c); startEdit(); }
  });
  onContext(grade.folha, (e) => { if (e.target.closest('.sp-edit, .pl-nota')) return; const p = grade.em(e.clientX, e.clientY); toque = null; if (!dentro(area(), p.r, p.c)) { if (p.zona === 'cel') goto(p.r, p.c); else selecionar(p.zona, p.zona === 'col' ? p.c : p.r); } menuCelula(e.clientX, e.clientY, p.zona); });
  /** Bolinhas nos cantos da seleção (toque): arrastar aumenta ou diminui a área. */
  function alcaToque(e, inicio) { e.preventDefault(); e.stopPropagation(); const a = area(), fixo = inicio ? [a[2], a[3]] : [a[0], a[1]]; arrastarSel((q) => { sel = { r: fixo[0], c: fixo[1], r2: q.r, c2: q.c }; paintSel(); }); }

  function redimensionar(e, eixo, i) {
    e.preventDefault(); e.stopPropagation();
    const s = sh(), z = grade.G.z, linhas = eixo === 'r', p0 = linhas ? e.clientY : e.clientX, t0 = linhas ? alturaDe(s, i) : larguraDe(s, i), antes = snapshot(), a = area(), varias = sel.t === (linhas ? 'lin' : 'col') && i >= a[linhas ? 0 : 1] && i <= a[linhas ? 2 : 3];
    let raf = 0, novo = t0;
    const aplica = () => { raf = 0; for (let k = varias ? a[linhas ? 0 : 1] : i; k <= (varias ? a[linhas ? 2 : 3] : i); k++) tamanhoDe(eixo, k, novo); grade.medirFolha(); grade.desenhar(true); renderObjetos(); caixaEm(area()); marcarCab(); };
    arrastar((ev) => { novo = Math.max(linhas ? 6 : 10, Math.round(t0 + ((linhas ? ev.clientY : ev.clientX) - p0) / z)); raf ||= requestAnimationFrame(aplica); }, () => { cancelAnimationFrame(raf); if (novo === t0) return; aplica(); mudou(antes, linhas ? null : linhasComQuebra()); });
  }
  function tamanhoDe(eixo, i, px) {
    const s = sh();
    if (eixo === 'c') { s.cols[i] = px; if (s.colA[i]?.o) { const { o, ...x } = s.colA[i]; s.colA[i] = x; } } else { const { a, o, f, ...x } = s.rows[i] || {}; s.rows[i] = { ...x, h: px }; }
  }
  /** Linhas automáticas com texto quebrado (mudam de altura quando a largura da coluna muda). */
  const linhasComQuebra = () => { const s = sh(), l = []; s.lin.forEach((x, r) => { if ((s.rows[r]?.a || (s.rows[r]?.h == null)) && x?.some((y, c) => y && 'v' in y && (y.s || estiloDe(s, r, c)).q)) l.push(r); }); return l; };
  function ajustarColunas(so) { const antes = snapshot(), n = norm(), [a, b] = so == null || (sel.t === 'col' && so >= n.c0 && so <= n.c1) ? [n.c0, n.c1] : [so, so]; for (let c = a; c <= Math.min(b, usado(sh()).c); c++) tamanhoDe('c', c, grade.larguraIdeal(c)); mudou(antes, linhasComQuebra()); }
  function ajustarLinhas(so) { const antes = snapshot(), n = norm(), s = sh(), [a, b] = so == null || (sel.t === 'lin' && so >= n.r0 && so <= n.r1) ? [n.r0, n.r1] : [so, so], l = []; for (let r = a; r <= Math.min(b, s.lin.length + 1); r++) { const { h: _, o, f, ...x } = s.rows[r] || {}; s.rows[r] = x; l.push(r); } mudou(antes, l); }
  function ocultar(eixo, sim) {
    const antes = snapshot(), n = norm(), s = sh(), [k, a, b, fim] = eixo === 'r' ? ['rows', n.r0, n.r1, grade.G.nl] : ['colA', n.c0, n.c1, grade.G.nc];
    for (let i = sim ? a : Math.max(0, a - (a && !(eixo === 'r' ? alturaDe(s, a - 1) : larguraDe(s, a - 1)) ? 500 : 0)); i <= Math.min(b + (sim ? 0 : 1), fim - 1); i++) { const { o, f, ...x } = s[k][i] || {}; if (sim) s[k][i] = { ...x, o: 1 }; else if (o || f) s[k][i] = x; }
    mudou(antes);
  }

  // Alça de preencher (canto da seleção): arrastar copia e continua sequências.
  function preencherArrastando(e) {
    e.preventDefault(); e.stopPropagation();
    const src = norm(); let tgt = { ...src };
    arrastarSel(({ r, c }) => {
      tgt = Math.max(0, r - src.r1) >= Math.max(0, c - src.c1) ? { ...src, r1: Math.max(src.r1, r) } : { ...src, c1: Math.max(src.c1, c) };
      caixaEm([tgt.r0, tgt.c0, tgt.r1, tgt.c1]);
    });
    const fim = () => { removeEventListener('pointerup', fim); preencher(src, tgt); };
    addEventListener('pointerup', fim);
  }
  const SERIES = ['jan fev mar abr mai jun jul ago set out nov dez', 'janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro', 'seg ter qua qui sex sáb dom', 'segunda terça quarta quinta sexta sábado domingo', 'segunda-feira terça-feira quarta-feira quinta-feira sexta-feira sábado domingo'].map((l) => l.split(' '));
  /** Continuação de uma sequência (números, datas, "Item 1", meses, dias da semana): devolve fn(j) para o j-ésimo valor seguinte, ou null para só repetir. */
  function sequencia(itens, st) {
    const n = itens.length, ult = itens[n - 1];
    if (itens.every((v) => typeof v === 'number')) { const passo = n >= 2 ? itens[1] - itens[0] : /^data/.test(tipoFmt(st)) ? 1 : null; return passo == null ? null : (j) => Math.round((ult + passo * j) * 1e10) / 1e10; }
    if (!itens.every((v) => typeof v === 'string' && v[0] !== '=')) return null;
    const caixa = (t, m) => (m === m.toUpperCase() ? t.toUpperCase() : m[0] === m[0].toUpperCase() ? t[0].toUpperCase() + t.slice(1) : t);
    for (const S of SERIES) { const ix = itens.map((v) => S.indexOf(v.toLowerCase())); if (ix.every((i) => i >= 0)) { const passo = n > 1 ? ix[1] - ix[0] : 1; return (j) => caixa(S[(((ix[n - 1] + passo * j) % S.length) + S.length) % S.length], ult); } }
    const p = itens.map((v) => /^(.*?)(\d+)$/.exec(v)); if (!p.every((m) => m && m[1] === p[0][1]) || !p[0][1]) return null;
    const passo = n > 1 ? p[1][2] - p[0][2] : 1; return (j) => `${p[0][1]}${String(Number(p[n - 1][2]) + passo * j).padStart(p[0][2][0] === '0' ? p[0][2].length : 1, '0')}`;
  }
  function preencher(src, tgt) {
    if (tgt.r1 === src.r1 && tgt.c1 === src.c1) return paintSel();
    const antes = snapshot(), s = sh(), down = tgt.r1 > src.r1, linhas = [];
    const alvo = down ? [src.r1 + 1, src.c0, tgt.r1, src.c1] : [src.r0, src.c1 + 1, src.r1, tgt.c1], len = down ? src.r1 - src.r0 + 1 : src.c1 - src.c0 + 1;
    const moldes = s.merges.filter((m) => m[0] >= src.r0 && m[2] <= src.r1 && m[1] >= src.c0 && m[3] <= src.c1);
    s.merges = s.merges.filter((m) => !cruza(m, alvo));
    for (const m of moldes) for (let k = len; k <= (down ? tgt.r1 - src.r0 : tgt.c1 - src.c0); k += len) { const n = down ? [m[0] + k, m[1], m[2] + k, m[3]] : [m[0], m[1] + k, m[2], m[3] + k]; if (n[2] <= tgt.r1 && n[3] <= tgt.c1) s.merges.push(n); }
    for (let k = 0; k <= (down ? src.c1 - src.c0 : src.r1 - src.r0); k++) {
      const seq = Array.from({ length: len }, (_, i) => { const r = down ? src.r0 + i : src.r0 + k, c = down ? src.c0 + k : src.c0 + i; return { r, c, cell: cel(s, r, c) }; });
      const cont = seq.every((x) => x.cell && 'v' in x.cell) ? sequencia(seq.map((x) => x.cell.v), estiloDe(s, seq[0].r, seq[0].c)) : null;
      for (let j = 1; j <= (down ? tgt.r1 - src.r1 : tgt.c1 - src.c1); j++) {
        const base = seq[(j - 1) % len], r = down ? src.r1 + j : base.r, c = down ? base.c : src.c1 + j;
        if (down && s.rows[r]?.f) continue;
        poe(s, r, c, copiaDe(base.cell, r - base.r, c - base.c, cont && cont(j))); linhas.push(r);
      }
    }
    sel = { r: tgt.r0, c: tgt.c0, r2: tgt.r1, c2: tgt.c1 };
    mudou(antes, linhas);
  }
  /** Cópia de uma célula dr linhas e dc colunas adiante (com outro valor, se vier). */
  function copiaDe(x, dr, dc, v = null) {
    if (!x) return null;
    if (v != null) { const { rt, k, ...y } = x; return { ...y, v }; }
    if (!ehFormula(x)) return x;
    const { k, fa, ...y } = x; return { ...y, v: shiftFormula(x.v, dr, dc) };
  }

  // ---------------------------------------------------------------- edição
  /** O que aparece no editor: data como data, % como %, fórmula inteira. */
  function textoEdicao(r, c) {
    const x = cel(sh(), r, c); if (!x || !('v' in x) || x.v == null) return '';
    const v = x.v;
    if (typeof v === 'boolean') return v ? 'VERDADEIRO' : 'FALSO';
    if (typeof v === 'number') { const t = tipoFmt(estiloDe(sh(), r, c)); if (t === 'pct') return `${fmtGeneral(Math.round(v * 1e14) / 1e12)}%`; if (v >= 0 && /^data|^hora/.test(t)) { const h0 = v % 1, dt = formatar('dd/mm/yyyy', v).t, hr = formatar(Math.round(h0 * 86400) % 60 ? 'hh:mm:ss' : 'hh:mm', v).t; return t === 'hora' && v < 1 ? hr : h0 > 1e-6 ? `${dt} ${hr}` : dt ?? fmtGeneral(v); } return fmtGeneral(v); }
    if (ehFormula(x)) return v;
    const p = tipoFmt(estiloDe(sh(), r, c)) === 'texto' ? null : parseInput(v);
    return p && (p.f || p.v !== v || x.x) ? `'${v}` : v;
  }
  function posEditor() {
    const { r, c } = editing, s = sh(), b = deslocado(r, c), st = grade.estiloFinal(r, c), F = grade.fonteDe(st), quebra = st.q || mesclaEm(s, r, c), max = Math.max(b.w, scroller.scrollLeft + scroller.clientWidth - b.x - 14);
    Object.assign(editor.style, { display: 'block', left: `${b.x - 1}px`, top: `${b.y - 1}px`, font: `${F.peso}${Math.max(F.px, 9)}px/${Math.max(F.lh, 12)}px ${F.fam}`, textAlign: st.al === 'center' || st.al === 'right' ? st.al : 'left', zIndex: b.fixa ? 6 : 2, color: st.bg ? grade.corDe(st) : '', background: st.bg || '', whiteSpace: quebra ? 'pre-wrap' : 'pre' });
    grade.camada.classList.toggle('alta', b.fixa);
    editor.style.width = `${b.w + 1}px`; editor.style.height = `${b.h + 1}px`;
    if (!quebra && editor.scrollWidth > editor.clientWidth) { const w = Math.min(max, editor.scrollWidth + 14); editor.style.width = `${w}px`; if (w === max) editor.style.whiteSpace = 'pre-wrap'; }
    if (editor.scrollHeight > editor.clientHeight) editor.style.height = `${Math.min(Math.max(60, scroller.clientHeight * 0.7), editor.scrollHeight + 4)}px`;
  }
  function startEdit(initial = null) {
    const [r, c] = ancora(sel.r, sel.c), atual = textoEdicao(r, c);
    grade.rolarAte(r, c);
    editing = { r, c, aba: book.active, input: editor, antes: atual };
    editor.value = initial ?? atual;
    posEditor();
    editor.focus({ preventScroll: true });
    if (initial == null && !isTouch && !atual.includes('\n')) editor.select(); else editor.setSelectionRange(editor.value.length, editor.value.length);
    fx.value = editor.value;
  }
  function commit(move = null) {
    if (!editing) return;
    const { r, c, input, antes } = editing, txt = input.value;
    editing = null; editor.style.display = 'none'; grade.camada.classList.remove('alta');
    if (txt !== antes) setCell(r, c, txt);
    focusSink();
    if (move) { sel = { r, c, r2: r, c2: c }; mover(...move); } else paintSel();
  }
  /** Formato que a fórmula nova herda: data de HOJE() e afins, ou a moeda/data da célula de que ela depende. */
  function formatoHerdado(f) {
    if (/^=\s*(HOJE|TODAY|DATA|DATE|DATAM|EDATE|FIMM[ÊE]S|EOMONTH|DIATRABALHO|WORKDAY)\(/i.test(f)) return { fmt: 'data' };
    if (/^=\s*(AGORA|NOW)\(/i.test(f)) return { fmt: 'datahora' };
    const d = dependencias(f), a = d.refs[0] && areaDe(d.refs[0], ctx()); if (!a) return {};
    const st = estiloDe(book.sheets[a.sheet], a.r0, a.c0), t = tipoFmt(st);
    if (t === 'moeda' ? /CONT|COUNT|[<>=]/.test(f.slice(1)) : !(t === 'data' && d.refs.length === 1 && /^=[^(*/]*$/.test(f))) return {};
    return st.nf != null ? { nf: st.nf } : { fmt: st.fmt, ...(st.dec != null ? { dec: st.dec } : {}) };
  }
  function setCell(r, c, txt) {
    const antes = snapshot(), s = sh(), st = estiloDe(s, r, c), tipo = tipoFmt(st), p = tipo === 'texto' || (txt[0] === '=' && txt.length === 1) ? { v: txt, x: 1 } : parseInput(txt);
    let v = p.f ?? p.v, x = null;
    if (p.f) { const semTxt = v.replace(/"(?:[^"]|"")*"/g, ''), falta = semTxt.split('(').length - semTxt.split(')').length; if (falta > 0) v += ')'.repeat(falta); }
    if (v === '' || v == null) poe(s, r, c, st !== fundoDe(s, r, c) || cel(s, r, c)?.s ? soEstilo(st) : null);
    else {
      let novo = st;
      if (typeof v === 'number' && tipo === 'pct' && !p.fmt && Math.abs(v) >= 1) v /= 100;
      if (tipo === 'auto' && st.dec == null) { const f = p.fmt ? { fmt: p.fmt } : p.f ? formatoHerdado(v) : {}; if (Object.keys(f).length) novo = interna({ ...st, ...f }); }
      if (typeof v === 'string' && v.includes('\n') && !st.q) novo = interna({ ...novo, q: true });
      x = { v, ...(novo !== VAZIO ? { s: novo } : {}), ...(typeof v === 'string' && !p.f && (v[0] === '=' || (txt[0] === "'" && erroDe(v))) ? { x: 1 } : {}) };
      poe(s, r, c, x);
      // escrever logo abaixo de uma tabela acrescenta a linha à tabela
      const t = s.tabs?.find((y) => !y.tot && r === y.a[2] + 1 && c >= y.a[1] && c <= y.a[3]);
      if (t) { s.tabs = s.tabs.map((y) => (y === t ? { ...t, a: [t.a[0], t.a[1], r, t.a[3]] } : y)); for (let k = t.a[1]; k <= t.a[3]; k++) { const m = cel(s, r - 1, k); if (!cel(s, r, k) && m) poe(s, r, k, ehFormula(m) && r - 1 > t.a[0] ? copiaDe(m, 1, 0) : m.s ? soEstilo(m.s) : null); else if (k === c && !x.s && m?.s) poe(s, r, k, { ...x, s: m.s }); } }
    }
    mudou(antes, [r]);
  }
  const cancel = () => { editing = null; editor.style.display = 'none'; grade.camada.classList.remove('alta'); focusSink(); paintSel(); };
  const altoFx = () => { fx.style.height = ''; if (document.activeElement === fx && fx.scrollHeight > 30) fx.style.height = `${Math.min(130, fx.scrollHeight + 2)}px`; };
  const novaLinha = (inp) => { inp.setRangeText('\n', inp.selectionStart, inp.selectionEnd, 'end'); inp.dispatchEvent(new Event('input')); };
  editor.addEventListener('input', () => { fx.value = editor.value; if (editing?.input === editor) posEditor(); });
  editor.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); if (e.altKey || e.ctrlKey) novaLinha(editor); else commit([e.shiftKey ? -1 : 1, 0]); } else if (e.key === 'Tab') { e.preventDefault(); commit([0, e.shiftKey ? -1 : 1]); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
  });
  fx.addEventListener('focus', () => { if (editing?.input === editor) { editing.input = fx; return; } const [r, c] = ancora(sel.r, sel.c); editing = { r, c, aba: book.active, input: fx, antes: textoEdicao(r, c) }; altoFx(); });
  fx.addEventListener('input', () => { altoFx(); if (editing && editor.style.display === 'block') editor.value = fx.value; });
  fx.addEventListener('keydown', (e) => {
    if (e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); if (e.altKey || e.ctrlKey) novaLinha(fx); else commit([1, 0]); } else if (e.key === 'Tab') { e.preventDefault(); commit([0, e.shiftKey ? -1 : 1]); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); cancel(); }
  });
  fx.addEventListener('blur', () => { setTimeout(() => { if (editing?.input === fx && document.activeElement !== fx && document.activeElement !== editor) commit(); }, 120); });
  nameBox.addEventListener('focus', () => nameBox.select());
  nameBox.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const t = nameBox.value.trim(), def = book.nomes?.find((n) => n.n.toLowerCase() === t.toLowerCase()), a = areaDe(def ? def.f.slice(1) : t.toUpperCase().replace(/^.*!/, ''), ctx());
    if (a) { if (a.sheet !== book.active) trocarAba(a.sheet); goto(a.r0, a.c0); if (a.r1 !== a.r0 || a.c1 !== a.c0) { sel = { r: a.r0, c: a.c0, r2: a.r1, c2: a.c1 }; paintSel(); } focusSink(); } else paintSel();
  });

  scroller.addEventListener('keydown', (e) => {
    if (editing || (e.target !== scroller && e.target !== sink) || e.isComposing) return;
    const mod = e.metaKey || e.ctrlKey || e.altKey, k = e.key, ext = e.shiftKey, so = (f) => { e.preventDefault(); f(); };
    const moves = { ArrowDown: [1, 0], ArrowUp: [-1, 0], ArrowRight: [0, 1], ArrowLeft: [0, -1] };
    if (moves[k]) return so(() => { if (!ext) sel.t = undefined; mover(...moves[k], ext, e.metaKey || e.ctrlKey); });
    if (k === 'Enter') return so(() => (ext ? mover(-1, 0) : startEdit()));
    if (k === 'Tab') return so(() => mover(0, ext ? -1 : 1));
    if (k === 'F2') return so(startEdit);
    if (k === 'PageDown' || k === 'PageUp') return so(() => { const G = grade.G, n = Math.max(1, Math.round((scroller.clientHeight - G.ys[G.fl]) / ((sh().dh ?? RH) * G.z)) - 1); goto(Math.max(0, (ext ? sel.r2 : sel.r) + (k === 'PageDown' ? n : -n)), ext ? sel.c2 : sel.c, ext); });
    if (k === 'Home') return so(() => goto(mod ? 0 : ext ? sel.r2 : sel.r, 0, ext));
    if (k === 'End') return so(() => { const u = usado(sh(), true); goto(mod ? Math.max(0, u.r) : sel.r, Math.max(0, u.c), ext); });
    if (k === 'Backspace' || k === 'Delete') return so(() => { const o = grade.folha.querySelector('.pl-obj.sel'); if (o) apagarObjeto(o.dataset.id); else limpar(); });
    if (mod && e.code === 'KeyZ') return so(() => (ext ? refazer() : desfazer()));
    if (mod && e.code === 'KeyY') return so(refazer);
    if (mod && e.code === 'KeyB') return so(() => estilo({ b: 'toggle' }));
    if (mod && e.code === 'KeyI') return so(() => estilo({ i: 'toggle' }));
    if (mod && e.code === 'KeyU') return so(() => estilo({ u: 'toggle' }));
    if (mod && e.code === 'KeyS') return so(() => salvar(ext));
    if (mod && e.code === 'KeyO') return so(() => painelAbrir('planilhas', ABRE));
    if (mod && e.code === 'KeyA') return so(() => selecionar('canto'));
    if (mod && (e.code === 'KeyD' || e.code === 'KeyR')) return so(() => { const n = norm(); if (e.code === 'KeyD' && n.r1 > n.r0) preencher({ ...n, r1: n.r0 }, n); else if (e.code === 'KeyR' && n.c1 > n.c0) preencher({ ...n, c1: n.c0 }, n); });
    if (!mod && k.length === 1) so(() => startEdit(k));
  });

  // ---------------------------------------------------------------- copiar, recortar e colar
  let clip = null;
  /** Área a copiar, sem passar do que está em uso quando linhas ou colunas inteiras estão selecionadas. */
  const areaUtil = () => { const a = area(), u = usado(sh()); return sel.t ? [a[0], a[1], Math.max(a[0], Math.min(a[2], u.r)), Math.max(a[1], Math.min(a[3], u.c))] : a; };
  function copiar(e) {
    const a = areaUtil(), s = sh(), cells = [], linhas = [], T = (t) => (/[\t\n"]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
    for (let r = a[0]; r <= a[2]; r++) { if (s.rows[r]?.f) continue; const l = [], t = []; for (let c = a[1]; c <= a[3]; c++) { const x = cel(s, r, c), st = estiloDe(s, r, c); l.push(x || (st !== VAZIO ? soEstilo(st) : null)); t.push(T(shown(r, c))); } cells.push({ r, l }); linhas.push(t.join('\t')); }
    const txt = linhas.join('\n');
    clip = { cells, txt, r0: a[0], c0: a[1], merges: s.merges.filter((m) => m[0] >= a[0] && m[2] <= a[2] && m[1] >= a[1] && m[3] <= a[3]).map((m) => [m[0] - a[0], m[1] - a[1], m[2] - a[0], m[3] - a[1]]) };
    e.clipboardData.setData('text/plain', txt);
    if (cells.length * (a[3] - a[1] + 1) < 20000) e.clipboardData.setData('text/html', `<meta charset="utf-8">${tabelaHTML(a)}`);
  }
  scroller.addEventListener('copy', (e) => { if (editing || e.target.closest?.('.pl-nota')) return; e.preventDefault(); copiar(e); });
  scroller.addEventListener('cut', (e) => { if (editing || e.target.closest?.('.pl-nota')) return; e.preventDefault(); copiar(e); limpar(); });
  scroller.addEventListener('paste', (e) => { if (editing || e.target.closest?.('.pl-nota')) return; e.preventDefault(); colar(e.clipboardData.getData('text/plain')); });
  function colar(txt, soValores = false) {
    if (!txt && !clip) return;
    const antes = snapshot(), s = sh(), a = area(), linhas = [], interno = clip && clip.txt.replace(/\r/g, '') === (txt || '').replace(/\r/g, '');
    const dados = interno ? clip.cells.map((x) => x.l) : lerTabulado(txt.replace(/\r\n?/g, '\n'), '\t'), nl = dados.length, nc = Math.max(...dados.map((l) => l.length));
    // uma célula (ou um bloco) colada numa área maior se repete para preencher
    const vl = !unica() && (a[2] - a[0] + 1) % nl === 0 ? (a[2] - a[0] + 1) / nl : 1, vc = !unica() && (a[3] - a[1] + 1) % nc === 0 ? (a[3] - a[1] + 1) / nc : 1;
    const limR = sel.t ? Math.max(usado(s).r, a[0] + nl - 1) : Infinity, fim = [a[0], a[1], Math.min(a[0] + nl * vl - 1, limR), a[1] + nc * vc - 1];
    if (interno && !soValores) { s.merges = s.merges.filter((m) => !cruza(m, fim)); }
    for (let i = 0; i < nl * vl && a[0] + i <= limR; i++) {
      const r = a[0] + i; linhas.push(r);
      for (let j = 0; j < nc * vc; j++) {
        const c = a[1] + j, x = dados[i % nl][j % nc];
        if (interno && !soValores) poe(s, r, c, copiaDe(x, r - clip.cells[i % nl].r, c - (clip.c0 + (j % nc))));
        else if (interno) { const v = x && 'v' in x ? x.v : '', st = estiloDe(s, r, c); poe(s, r, c, v === '' ? (st !== VAZIO ? soEstilo(st) : null) : { v: ehFormula(x) ? clip.vals?.[i % nl]?.[j % nc] ?? v : v, ...(st !== VAZIO ? { s: st } : {}), ...(x.x ? { x: 1 } : {}) }); } else if (x !== undefined) {
          const st = estiloDe(s, r, c), p = tipoFmt(st) === 'texto' ? { v: x } : parseInput(x), novo = p.fmt && tipoFmt(st) === 'auto' ? interna({ ...st, fmt: p.fmt }) : st, v = p.f ?? p.v;
          poe(s, r, c, x === '' ? (st !== VAZIO ? soEstilo(st) : null) : { v, ...(novo !== VAZIO ? { s: novo } : {}) });
        }
      }
    }
    if (interno && !soValores) for (let y = 0; y < vl; y++) for (let z = 0; z < vc; z++) for (const m of clip.merges) s.merges.push([a[0] + m[0] + y * nl, a[1] + m[1] + z * nc, a[0] + m[2] + y * nl, a[1] + m[3] + z * nc]);
    sel = { r: a[0], c: a[1], r2: fim[2], c2: fim[3] };
    mudou(antes, linhas);
  }
  function limpar() {
    const antes = snapshot(), n = norm(), s = sh(), linhas = [];
    for (let r = n.r0; r <= Math.min(n.r1, s.lin.length - 1); r++) { const l = s.lin[r]; if (!l || s.rows[r]?.f) continue; const x = l.slice(); for (let c = n.c0; c <= Math.min(n.c1, l.length - 1); c++) if (x[c] && 'v' in x[c]) { if (x[c].s) x[c] = soEstilo(x[c].s); else delete x[c]; } s.lin[r] = x; linhas.push(r); }
    mudou(antes, linhas);
  }
  const volta = (de, para) => { if (!de.length) return; if (editing) cancel(); para.push(book); book = de.pop(); ultimo.g = null; recalc(); render(); };
  function desfazer() { volta(undo, redo); }
  function refazer() { volta(redo, undo); }

  // ---------------------------------------------------------------- formatação
  /** Troca o estilo de toda a seleção. fn(estilo, r, c) → estilo novo. Linhas e colunas inteiras guardam o estilo nelas, como no Excel. */
  function aplicarEstilo(fn, grupo, porCelula = false) {
    const antes = snapshot(), n = norm(), s = sh(), feitos = new Map(), linhas = [], u = usado(s);
    const novo = (st, r, c) => { if (porCelula) return interna(fn(st, r, c)); if (!feitos.has(st)) feitos.set(st, interna(fn(st, r, c))); return feitos.get(st); };
    const cols = sel.t === 'col' || sel.t === 'canto', lins = sel.t === 'lin';
    if (cols) for (let c = n.c0; c <= n.c1; c++) s.colA[c] = { ...s.colA[c], s: novo(fundoDe(s, -1, c), 0, c) };
    if (lins) for (let r = n.r0; r <= n.r1; r++) s.rows[r] = { ...s.rows[r], s: novo(s.rows[r]?.s || s.base || VAZIO, r, 0) };
    for (let r = n.r0; r <= (cols ? Math.min(n.r1, u.r) : n.r1); r++) {
      const l = s.lin[r] ? s.lin[r].slice() : [], rs = cols && s.rows[r]?.s; let tem = false;
      for (let c = n.c0; c <= (lins ? Math.min(n.c1, Math.max(u.c, l.length - 1)) : n.c1); c++) {
        const x = l[c]; if ((cols && !x && !rs) || (lins && !x && !s.colA[c]?.s)) continue;
        const st = novo(x?.s || estiloDe(s, r, c), r, c); tem = true;
        l[c] = x && 'v' in x ? { ...x, s: st } : soEstilo(st);
      }
      if (tem) { s.lin[r] = l; linhas.push(r); }
    }
    mudou(antes, linhas, grupo);
  }
  function estilo(changes, grupo) {
    const first = estiloDe(sh(), ...ancora(sel.r, sel.c));
    aplicarEstilo((st0) => {
      const st = { ...st0 };
      if ('fmt' in changes || 'nf' in changes) { delete st.nf; delete st.fmt; delete st.dec; }
      if ('bg' in changes) { delete st.pad; delete st.grad; }
      for (const [k, v] of Object.entries(changes)) { const x = v === 'toggle' ? (first[k] ? null : k === 'u' ? 1 : true) : v; if (x == null || x === '' || x === false) delete st[k]; else st[k] = x; }
      return st;
    }, grupo);
  }
  let bordaTipo = 'thin', bordaCor = '';
  function bordas(modo) {
    const n = norm(), b = modo === 'nenhuma' ? null : bordaCor ? [bordaTipo, bordaCor] : [bordaTipo], s = sh();
    aplicarEstilo((st, r, c) => {
      const br = { ...st.br }, poeB = (k, fora) => { if (modo === 'todas' || modo === 'nenhuma' || (modo === 'externas' && fora) || (modo === 'inferior' && k === 'b' && fora) || (modo === 'superior' && k === 't' && fora)) { if (b) br[k] = b; else delete br[k]; } };
      poeB('t', r === n.r0); poeB('b', r === n.r1); poeB('l', c === n.c0); poeB('r', c === n.c1);
      if (modo === 'nenhuma') { delete br.d; delete br.dd; }
      const { br: _, ...x } = st; return Object.keys(br).length ? { ...x, br } : x;
    }, null, true);
    if (modo !== 'nenhuma' || sel.t) return;
    // as vizinhas também perdem a borda do lado da seleção, senão ela continuaria aparecendo
    const tira = (r, c, k) => { const x = cel(s, r, c); if (!x?.s?.br?.[k]) return; const { [k]: _, ...br } = x.s.br, { br: __, ...y } = x.s, st = interna(Object.keys(br).length ? { ...y, br } : y); poe(s, r, c, 'v' in x ? { ...x, s: st } : soEstilo(st)); };
    for (let c = n.c0; c <= n.c1; c++) { if (n.r0) tira(n.r0 - 1, c, 'b'); tira(n.r1 + 1, c, 't'); }
    for (let r = n.r0; r <= n.r1; r++) { if (n.c0) tira(r, n.c0 - 1, 'r'); tira(r, n.c1 + 1, 'l'); }
    render();
  }
  function mesclar(centro = false) {
    if (unica()) { if (mesclaEm(sh(), sel.r, sel.c)) desmesclar(); else notify('Planilhas', 'Selecione mais de uma célula para mesclar.', 'planilhas'); return; }
    const a = areaUtil(), s = sh(); let dono = null, sobra = 0;
    if (s.tabs?.some((t) => cruza(t.a, a))) { notify('Planilhas', 'Dentro de uma tabela não dá para mesclar células.', 'planilhas'); return; }
    const antes = snapshot();
    for (let r = a[0]; r <= a[2]; r++) for (let c = a[1]; c <= a[3]; c++) { const x = cel(s, r, c); if (x && 'v' in x && x.v !== '') { if (dono) sobra++; else dono = x; } }
    let st = estiloDe(s, a[0], a[1]); if (centro) st = interna({ ...st, al: 'center', va: 'center' });
    const limpo = cel(s, a[0], a[1]);
    for (let r = a[0]; r <= a[2]; r++) for (let c = a[1]; c <= a[3]; c++) poe(s, r, c, soEstilo(st));
    if (dono) poe(s, a[0], a[1], { ...dono, s: st }); else if (limpo) poe(s, a[0], a[1], soEstilo(st));
    s.merges = [...s.merges.filter((m) => !cruza(m, a)), a];
    sel = { r: a[0], c: a[1], r2: a[0], c2: a[1] };
    mudou(antes);
    if (sobra) notify('Planilhas', 'Ficou só o conteúdo da primeira célula. Use Desfazer para voltar.', 'planilhas');
  }
  function desmesclar() { const antes = snapshot(), a = area(), s = sh(), n = s.merges.filter((m) => !cruza(m, a)); if (n.length === s.merges.length) return; s.merges = n; sel = { r: a[0], c: a[1], r2: a[2], c2: a[3] }; mudou(antes); }
  function congelar(linhas, colunas) { const antes = snapshot(), s = sh(); s.fz = linhas || colunas ? [linhas, colunas] : undefined; scroller.scrollTo(0, 0); mudou(antes); }

  const nomeFonte = (st) => st.ff || book.font?.n || '';
  const opcoesFonte = (atual) => [['', book.font ? `${book.font.n} (padrão)` : 'Sistema'], ...[...new Set([...FONTES, atual].filter(Boolean))].filter((f) => f !== book.font?.n).sort()];
  const refazSelect = (s, op, v) => { const k = JSON.stringify(op); if (s.dataset.k !== k) { s.dataset.k = k; s.replaceChildren(...op.map((o) => { const [x, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: x }, l); })); } s.value = v; };
  const bB = tbtn('bold', 'Negrito (⌘B)', () => estilo({ b: 'toggle' }));
  const iB = tbtn('italic', 'Itálico (⌘I)', () => estilo({ i: 'toggle' }));
  const uB = tbtn('underline', 'Sublinhado', () => estilo({ u: 'toggle' }));
  const tB = tbtn('strike', 'Tachado', () => estilo({ tc: 'toggle' }));
  const alB = ['left', 'center', 'right'].map((al) => tbtn(al, { left: 'À esquerda', center: 'Centralizar', right: 'À direita' }[al], () => estilo({ al: estiloDe(sh(), ...ancora(sel.r, sel.c)).al === al ? null : al })));
  const qB = tbtn(IC.quebra, 'Quebrar texto', () => estilo({ q: 'toggle' })), mB = tbtn(IC.mescla, 'Mesclar e centralizar', () => mesclar(true));
  const fmtSel = select([...FORMATOS, ['outro', 'Personalizado']], 'auto', (v) => { if (v !== 'outro') estilo({ fmt: v === 'auto' ? null : v }); });
  const ffSel = select([''], '', (v) => estilo({ ff: v || null })), fsSel = select([''], '', (v) => estilo({ fs: Number(v) === (book.font?.sz || 10) ? null : Number(v) }));
  ffSel.title = 'Fonte'; fsSel.title = 'Tamanho'; ffSel.classList.add('pl-ff'); fsSel.classList.add('pl-fs');
  const decMenos = tbtn('<text x="2" y="14" font-size="9.5" fill="currentColor" stroke="none" font-family="-apple-system">,00</text><path d="M13 13h5"/>', 'Menos casas decimais', () => decimais(-1));
  const decMais = tbtn('<text x="2" y="14" font-size="9.5" fill="currentColor" stroke="none" font-family="-apple-system">,0</text><path d="M13 13h5M15.5 10.5v5"/>', 'Mais casas decimais', () => decimais(1));
  function decimais(d) {
    const [r, c] = ancora(sel.r, sel.c), st = estiloDe(sh(), r, c), v = valor(r, c);
    if (st.nf != null) { const nf = mudarCasas(codigoDe(st.nf), d); return estilo({ nf }); }
    const cur = st.dec ?? ({ num: 2, moeda: 2 }[st.fmt] ?? (typeof v === 'number' ? Math.min(10, (fmtGeneral(st.fmt === 'pct' ? v * 100 : v).split(',')[1] || '').length) : 2)), dec = clamp(cur + d, 0, 10);
    aplicarEstilo((x) => ({ ...x, dec }));
  }
  const menuBordas = (e) => menuEm(e.currentTarget, [['todas', 'Todas as bordas'], ['externas', 'Bordas externas'], ['inferior', 'Borda inferior'], ['superior', 'Borda superior']].map(([k, label]) => ({ label, action: () => bordas(k) })).concat([{ sep: true }, { label: 'Sem bordas', action: () => bordas('nenhuma') }]));
  const balde = '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 9.5 9.5 4l6 6-5.5 5.5z"/></svg>';
  const corT = colorInput('#1d1d1f', (v) => estilo({ c: v }, 'c'), 'Cor do texto'), corF = colorInput('#fff3a3', (v) => estilo({ bg: v }, 'bg'), 'Preenchimento');
  formatBar.append(
    tbtn('undo', 'Desfazer (⌘Z)', desfazer), tbtn('redo', 'Refazer', refazer), sep(),
    fmtSel, decMenos, decMais, sep(), ffSel, fsSel, sep(), bB, iB, uB, tB, sep(), ...alB, qB, mB, sep(),
    h('label.of-colorlab', { title: 'Cor do texto' }, h('span', 'A'), corT),
    h('label.of-colorlab.hl', { title: 'Cor de preenchimento' }, h('span', { html: balde }), corF),
    tbtn('table', 'Bordas', menuBordas));

  function autoFuncao(f) {
    const n = norm();
    if (unica()) {
      // célula única: soma a coluna de números logo acima
      let r = n.r0 - 1; while (r >= 0 && typeof valor(r, n.c0) === 'number') r--;
      const ini = r + 1;
      if (ini < n.r0) setCell(n.r0, n.c0, `=${f}(${addr(ini, n.c0)}:${addr(n.r0 - 1, n.c0)})`); else { goto(n.r0, n.c0); startEdit(`=${f}(`); }
      return;
    }
    // intervalo: resultado na linha de baixo de cada coluna
    const antes = snapshot(), s = sh(), r1 = Math.min(n.r1, Math.max(n.r0, usado(s).r));
    for (let c = n.c0; c <= (sel.t ? Math.min(n.c1, usado(s).c) : n.c1); c++) poe(s, r1 + 1, c, { v: `=${f}(${addr(n.r0, c)}:${addr(r1, c)})`, s: interna({ ...estiloDe(s, r1, c), b: true }) });
    mudou(antes, [r1 + 1]);
  }
  const compara = (x, y, dir) => { if (x instanceof Err) x = x.code; if (y instanceof Err) y = y.code; if (x === '' && y !== '') return 1; if (y === '' && x !== '') return -1; return (typeof x === 'number' && typeof y === 'number' ? x - y : typeof x === 'number' ? -1 : typeof y === 'number' ? 1 : String(x).localeCompare(String(y), 'pt-BR', { numeric: true })) * dir; };
  /** Reordena as linhas [r0, c0, r1, c1] pela coluna k, levando estilos e ajustando as fórmulas. */
  function ordenarArea([r0, c0, r1, c1], k, dir) {
    const s = sh();
    if (s.merges.some((m) => cruza(m, [r0, c0, r1, c1]))) { notify('Planilhas', 'Para ordenar, desfaça antes as células mescladas desse trecho.', 'planilhas'); return; }
    const antes = snapshot(), vis = [], linhas = []; for (let r = r0; r <= r1; r++) if (!s.rows[r]?.f) vis.push(r);
    const rows = vis.map((r) => ({ r, k: valor(r, k), l: Array.from({ length: c1 - c0 + 1 }, (_, j) => cel(s, r, c0 + j)) }));
    rows.sort((a, b) => compara(a.k, b.k, dir) || a.r - b.r);
    rows.forEach((x, i) => { const r = vis[i]; linhas.push(r); x.l.forEach((y, j) => poe(s, r, c0 + j, copiaDe(y, r - x.r, 0))); });
    mudou(antes, linhas);
  }
  function ordenar(dir) {
    const n = norm(), s = sh(), u = usado(s), v = (r, c) => valor(r, c), tab = s.tabs?.find((t) => dentro(t.a, sel.r, sel.c));
    if (tab && unica()) return ordenarArea([tab.a[0] + (tab.cab ? 1 : 0), tab.a[1], tab.a[2] - (tab.tot ? 1 : 0), tab.a[3]], sel.c, dir);
    let { r0, r1, c0, c1 } = n;
    if (unica() || sel.t === 'col') { // uma célula: ordena a tabela contígua da coluna, mantendo o cabeçalho
      r0 = unica() ? sel.r : 0;
      if (v(r0, c0) === '') { r0 = 0; while (r0 < u.r && v(r0, c0) === '') r0++; }
      r1 = r0; while (r1 < u.r && v(r1 + 1, c0) !== '') r1++;
      while (r0 > 0 && v(r0 - 1, c0) !== '') r0--;
      if (c0 === c1) { while (c0 > 0 && (v(r0, c0 - 1) !== '' || v(r1, c0 - 1) !== '')) c0--; while (c1 < u.c && (v(r0, c1 + 1) !== '' || v(r1, c1 + 1) !== '')) c1++; }
      const cab = (c) => typeof v(r0, c) === 'string' && (typeof v(r0 + 1, c) !== 'string' || (estiloDe(s, r0, c).b && !estiloDe(s, r0 + 1, c).b) || estiloDe(s, r0, c).bg !== estiloDe(s, r0 + 1, c).bg);
      if (r1 > r0 && cab(sel.c)) r0++;
    } else if (c0 === c1) { while (c0 > 0 && v(r0, c0 - 1) !== '') c0--; while (c1 < u.c && v(r0, c1 + 1) !== '') c1++; }
    if (r1 > r0) ordenarArea([r0, c0, Math.min(r1, u.r), c1], clamp(sel.c, c0, c1), dir);
  }

  // ---------------------------------------------------------------- filtros
  /** Filtro que cobre a célula de cabeçalho: { a, cols, dono } (dono = tabela, ou null para o filtro da aba). */
  function filtroEm(r, c) {
    const s = sh(), f = s.filtro; if (f && r === f.a[0] && c >= f.a[1] && c <= f.a[3]) return { a: f.a, cols: f.cols, dono: null };
    const t = s.tabs?.find((x) => x.filtro && x.cab && r === x.a[0] && c >= x.a[1] && c <= x.a[3]); return t && { a: [t.a[0], t.a[1], t.a[2] - (t.tot ? 1 : 0), t.a[3]], cols: t.filtro, dono: t };
  }
  function alternarFiltro() {
    const antes = snapshot(), s = sh();
    if (s.filtro) { for (let r = s.filtro.a[0]; r <= s.filtro.a[2]; r++) if (s.rows[r]?.f) { const { f, ...x } = s.rows[r]; s.rows[r] = x; } s.filtro = undefined; return mudou(antes); }
    let a = areaUtil();
    if (unica()) { const u = usado(s, true), cheia = (r, c) => valor(r, c) !== ''; let [r0, c0] = a, r1 = r0, c1 = c0; while (c0 > 0 && cheia(r0, c0 - 1)) c0--; while (c1 < u.c && cheia(r0, c1 + 1)) c1++; const linha = (r) => { for (let c = c0; c <= c1; c++) if (cheia(r, c)) return true; return false; }; while (r0 > 0 && linha(r0 - 1)) r0--; while (r1 < u.r && linha(r1 + 1)) r1++; a = [r0, c0, r1, c1]; }
    if (a[2] <= a[0]) { notify('Planilhas', 'Clique numa tabela com cabeçalho e dados para filtrar.', 'planilhas'); return; }
    s.filtro = { a, cols: {} }; mudou(antes);
  }
  function aplicarFiltro(F, cols) {
    const antes = snapshot(), s = sh(), usados = Object.entries(cols).filter(([, x]) => x.v), listas = usados.map(([k, x]) => [F.a[1] + Number(k), new Set(x.v.map((t) => t.toLowerCase())), x.b]);
    for (let r = F.a[0] + 1; r <= F.a[2]; r++) { const passa = listas.every(([c, l, b]) => { const t = shown(r, c); return t === '' ? b : l.has(t.toLowerCase()); }), { f, ...x } = s.rows[r] || {}; if (!passa) s.rows[r] = { ...x, f: 1 }; else if (f) s.rows[r] = x; }
    if (F.dono) s.tabs = s.tabs.map((t) => (t === F.dono ? { ...t, filtro: cols } : t)); else s.filtro = { ...s.filtro, cols };
    mudou(antes);
  }
  function menuFiltro(r, c, btn) {
    const F = filtroEm(r, c); if (!F) return;
    root.querySelector('.pl-pop')?.remove();
    const k = c - F.a[1], atual = F.cols[k], vistos = new Map(); let vazio = false;
    for (let i = F.a[0] + 1; i <= F.a[2]; i++) { const t = shown(i, c); if (t === '') vazio = true; else if (!vistos.has(t.toLowerCase())) vistos.set(t.toLowerCase(), [t, valor(i, c)]); }
    const itens = [...vistos.values()].sort((a, b) => compara(a[1], b[1], 1)).map((x) => x[0]); if (vazio) itens.push('');
    const marcado = (t) => !atual?.v || (t === '' ? !!atual.b : atual.v.some((x) => x.toLowerCase() === t.toLowerCase()));
    const fecha = () => { pop.remove(); removeEventListener('pointerdown', fora, true); }, fora = (e) => { if (!pop.contains(e.target)) fecha(); };
    const caixas = itens.slice(0, 2000).map((t) => { const i = h('input', { type: 'checkbox', checked: marcado(t) }); return { t, i, el: h('label.of-check', i, t === '' ? h('em', '(Vazias)') : t) }; });
    const tudo = h('input', { type: 'checkbox', checked: caixas.every((x) => x.i.checked), onchange: () => caixas.forEach((x) => { if (!x.el.hidden) x.i.checked = tudo.checked; }) });
    const busca = h('input.field', { placeholder: 'Buscar', oninput: () => { const q = busca.value.toLowerCase(); caixas.forEach((x) => { x.el.hidden = !x.t.toLowerCase().includes(q); if (q) x.i.checked = !x.el.hidden; }); } });
    const ok = () => { fecha(); const cols = Object.fromEntries(Object.entries(F.cols).filter(([i, x]) => Number(i) !== k && (x.v || x.semBotao))), m = caixas.filter((x) => x.i.checked); if (m.length < caixas.length) cols[k] = { v: m.map((x) => x.t).filter(Boolean), ...(m.some((x) => x.t === '') ? { b: 1 } : {}) }; aplicarFiltro(F, cols); };
    const ord = (d) => { fecha(); ordenarArea([F.a[0] + 1, F.a[1], F.a[2], F.a[3]], c, d); };
    const pop = h('div.pl-pop', h('button.pl-op', { onclick: () => ord(1) }, 'Ordenar de A a Z'), h('button.pl-op', { onclick: () => ord(-1) }, 'Ordenar de Z a A'), atual?.v || atual?.x ? h('button.pl-op', { onclick: () => { fecha(); const { [k]: _, ...cols } = F.cols; aplicarFiltro(F, cols); } }, 'Limpar o filtro desta coluna') : null, busca, h('label.of-check', tudo, h('b', 'Selecionar tudo')), h('div.pl-valores', caixas.map((x) => x.el)), h('div.pl-botoes', h('button.btn.small', { onclick: fecha }, 'Cancelar'), h('button.btn.small.primary', { onclick: ok }, 'OK')));
    root.append(pop);
    const b = btn.getBoundingClientRect(), R = root.getBoundingClientRect();
    Object.assign(pop.style, { left: `${clamp(b.right - R.left - 230, 6, Math.max(6, R.width - 246))}px`, top: `${clamp(b.bottom - R.top + 4, 6, Math.max(6, R.height - pop.offsetHeight - 6))}px` });
    addEventListener('pointerdown', fora, true);
  }

  // ---------------------------------------------------------------- listas de validação, links e notas
  const validacao = (r, c) => sh().dv?.find((v) => v.a.type === 'list' && v.f1 && v.refs.some((a) => dentro(a, r, c)));
  listaBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
  listaBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const [r, c] = ancora(sel.r, sel.c), v = validacao(r, c); if (!v) return;
    const r0 = Math.min(...v.refs.map((a) => a[0])), c0 = Math.min(...v.refs.map((a) => a[1])), l = avaliarFaixa(v.f1, { ...ctx(book.active, r, c), dr: r - r0, dc: c - c0 }).flat();
    const op = v.f1[1] === '"' ? String(l[0]).split(/[,;]/).map((x) => x.trim()) : l.filter((x) => x !== '' && !(x instanceof Err)), atual = valor(r, c);
    menuEm(listaBtn, op.slice(0, 200).map((x) => ({ label: formatValue(x), checked: x === atual, action: () => { setCell(r, c, typeof x === 'number' ? fmtGeneral(x) : String(x)); focusSink(); } })));
  });
  const linkEm = (r, c) => sh().links?.find((l) => dentro(l.a, r, c));
  function abrirLink(l) {
    if (l.u) { if (/^(https?|mailto|tel):/i.test(l.u)) window.open(l.u, '_blank', 'noopener'); else notify('Planilhas', 'Este link aponta para um arquivo do computador de origem e não abre aqui.', 'planilhas'); return; }
    const a = areaDe(l.l, ctx()); if (a) { if (a.sheet !== book.active) trocarAba(a.sheet); goto(a.r0, a.c0); focusSink(); }
  }
  function mostrarNota(r, c, txt) {
    const b = grade.caixa(mesclaEm(sh(), r, c) || [r, c, r, c]), t = h('textarea', { placeholder: 'Escreva a nota', spellcheck: false });
    t.value = txt;
    t.onblur = () => { const k = addr(r, c), v = t.value.trim(); if (v === (sh().notas?.[k] || '').trim()) return; const antes = snapshot(), { [k]: _, ...n } = sh().notas || {}; if (v) n[k] = v; sh().notas = Object.keys(n).length ? n : undefined; mudou(antes); };
    t.onkeydown = (e) => { if (e.key === 'Escape') { e.stopPropagation(); focusSink(); } };
    balao.replaceChildren(t); balao.hidden = false;
    Object.assign(balao.style, { left: `${b.x + b.w + 10 + (validacao(r, c) ? 20 : 0)}px`, top: `${b.y}px` });
    return t;
  }

  // ---------------------------------------------------------------- linhas, colunas e menu da célula
  const inserir = (eixo, de, qtd) => { const antes = snapshot(); iterados.clear(); inserirApagar(book, book.active, eixo, de, qtd); if (sel.t) sel = { r: sel.r, c: sel.c, r2: sel.r, c2: sel.c }; mudou(antes); };
  function menuCelula(x, y, kind) {
    const n = norm(), s = sh(), nl = n.r1 - n.r0 + 1, nc = n.c1 - n.c0 + 1, [ar, ac] = ancora(sel.r, sel.c), l = linkEm(ar, ac), comando = (c) => () => { focusSink(); document.execCommand(c); };
    const lin = kind !== 'col', col = kind !== 'lin', ql = kind === 'lin' ? nl : 1, qc = kind === 'col' ? nc : 1;
    const deCola = (so) => () => { focusSink(); (navigator.clipboard?.readText?.() || Promise.reject(new Error())).then((t) => { if (so && clip) clip.vals = clip.cells.map((q) => q.l.map((z, j) => (z && 'v' in z ? valorPuro(q.r, clip.c0 + j) : ''))); colar(t, so); }).catch(() => (clip ? colar(clip.txt, so) : notify('Planilhas', 'Use ⌘V para colar.', 'planilhas'))); };
    const valorPuro = (r, c) => { const v = valor(r, c); return v instanceof Err ? v.code : v; };
    showMenu([
      l ? { label: 'Abrir link', action: () => abrirLink(l) } : null, l ? { sep: true } : null,
      { label: 'Recortar', shortcut: '⌘X', action: comando('cut') },
      { label: 'Copiar', shortcut: '⌘C', action: comando('copy') },
      { label: 'Colar', shortcut: '⌘V', action: deCola(false) },
      { label: 'Colar só os valores', action: deCola(true) },
      { sep: true },
      ...(lin ? [{ label: ql > 1 ? `Inserir ${ql} linhas acima` : 'Inserir linha acima', action: () => inserir('r', n.r0, ql) }, { label: ql > 1 ? `Inserir ${ql} linhas abaixo` : 'Inserir linha abaixo', action: () => inserir('r', n.r1 + 1, ql) }] : []),
      ...(col ? [{ label: qc > 1 ? `Inserir ${qc} colunas à esquerda` : 'Inserir coluna à esquerda', action: () => inserir('c', n.c0, qc) }, { label: qc > 1 ? `Inserir ${qc} colunas à direita` : 'Inserir coluna à direita', action: () => inserir('c', n.c1 + 1, qc) }] : []),
      { sep: true },
      ...(lin ? [{ label: nl > 1 ? 'Apagar linhas' : 'Apagar linha', action: () => inserir('r', n.r0, -nl) }] : []),
      ...(col ? [{ label: nc > 1 ? 'Apagar colunas' : 'Apagar coluna', action: () => inserir('c', n.c0, -nc) }] : []),
      { label: 'Limpar conteúdo', action: limpar },
      { label: 'Limpar formatação', action: () => aplicarEstilo(() => ({})) },
      { sep: true },
      kind === 'cel' ? (mesclaEm(s, ar, ac) && unica() ? { label: 'Desfazer mesclagem', action: desmesclar } : !unica() ? { label: 'Mesclar células', action: () => mesclar() } : null) : null,
      kind === 'cel' ? { label: s.notas?.[addr(ar, ac)] ? 'Editar nota' : 'Adicionar nota', action: () => mostrarNota(ar, ac, s.notas?.[addr(ar, ac)] || '').focus() } : null,
      kind === 'col' ? { label: 'Ajustar largura ao conteúdo', action: () => ajustarColunas() } : null,
      kind === 'lin' ? { label: 'Ajustar altura ao conteúdo', action: () => ajustarLinhas() } : null,
      ...(kind === 'col' || kind === 'lin' ? [{ label: 'Ocultar', action: () => ocultar(kind === 'lin' ? 'r' : 'c', true) }, { label: 'Reexibir', action: () => ocultar(kind === 'lin' ? 'r' : 'c', false) }] : []),
      { sep: true },
      { label: 'Ordenar crescente', action: () => ordenar(1) }, { label: 'Ordenar decrescente', action: () => ordenar(-1) },
    ], x, y);
  }

  // ---------------------------------------------------------------- abas
  const vistas = new Map();
  function prepararAba() { const s = sh(); if (s.medida) return; s.medida = 1; ancorar(s); grade.medirFolha(); grade.ajustarAlturas(); ancorar(s, true); }
  function trocarAba(i) {
    if (i === book.active || !book.sheets[i]) return;
    if (editing) commit();
    vistas.set(sh().name, { sel, x: scroller.scrollLeft, y: scroller.scrollTop });
    book.active = i;
    const v = vistas.get(sh().name); sel = v?.sel || { r: 0, c: 0, r2: 0, c2: 0 };
    regras.limpar(); prepararAba(); grade.medirFolha();
    scroller.scrollTo(v?.x || 0, v?.y || 0);
    render();
  }
  function renderTabs() {
    const k = book.sheets.map((s) => `${s.name}|${s.cor}|${s.est}`).join('¦') + book.active;
    if (tabs.dataset.k === k) return; tabs.dataset.k = k;
    tabs.replaceChildren(...book.sheets.map((s, i) => {
      if (s.est) return null;
      const t = h(`button.sp-tab${i === book.active ? '.on' : ''}`, { 'data-i': i, ...(s.cor ? { style: { '--pl-aba': s.cor } } : {}) }, s.name);
      if (s.cor) t.classList.add('cor');
      t.onclick = () => trocarAba(i);
      t.ondblclick = () => renomear(i);
      onContext(t, (e) => menuAba(i, e.clientX, e.clientY));
      return t;
    }).filter(Boolean), h('button.sp-tab.add', { title: 'Nova aba', onclick: () => { if (editing) commit(); const antes = snapshot(); let n = book.sheets.length + 1; while (sheetIndex(`Planilha ${n}`) >= 0) n++; const nova = novaAba(`Planilha ${n}`); if (book.font) { nova.dw = 64; nova.dh = 20; } nova.medida = 1; book.sheets.push(nova); book.active = book.sheets.length - 1; sel = { r: 0, c: 0, r2: 0, c2: 0 }; scroller.scrollTo(0, 0); mudou(antes); } }, '+'));
    tabs.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function menuAba(i, x, y) {
    const s = book.sheets[i], visiveis = book.sheets.filter((a) => !a.est).length, ocultas = book.sheets.map((a, j) => [a, j]).filter(([a]) => a.est), muda = (f) => () => { if (editing) commit(); const antes = snapshot(); f(); mudou(antes); };
    const move = (d) => muda(() => { const [a] = book.sheets.splice(i, 1); book.sheets.splice(i + d, 0, a); if (book.nomes) book.nomes = book.nomes.map((n) => (n.aba === i ? { ...n, aba: i + d } : n.aba === i + d ? { ...n, aba: i } : n)); book.active = i + d; });
    showMenu([
      { label: 'Renomear…', action: () => renomear(i) },
      { label: 'Duplicar', action: muda(() => { let n = `${s.name} (cópia)`.slice(0, 31), k = 2; while (sheetIndex(n) >= 0) n = `${s.name.slice(0, 22)} (cópia ${k++})`; const c = { ...foto({ sheets: [s] }).sheets[0], name: n, tabs: undefined }; book.sheets.splice(i + 1, 0, c); book.active = i + 1; }) },
      { label: 'Mover para a esquerda', disabled: i === 0, action: move(-1) }, { label: 'Mover para a direita', disabled: i === book.sheets.length - 1, action: move(1) },
      { sep: true },
      { label: 'Ocultar', disabled: visiveis < 2, action: muda(() => { s.est = 'hidden'; if (book.active === i) book.active = book.sheets.findIndex((a) => !a.est); }) },
      ...(ocultas.length ? [{ label: 'Reexibir', submenu: ocultas.map(([a, j]) => ({ label: a.name, action: muda(() => { a.est = undefined; book.active = j; a.medida || setTimeout(() => { prepararAba(); render(); }); }) })) }] : []),
      { label: 'Apagar', disabled: visiveis < 2, action: async () => { if (!(await perguntar(`Apagar a aba “${s.name}”?`, 'O conteúdo dela sai da planilha.', 'Apagar', appIcon('planilhas'), { perigo: true }))) return; muda(() => { book.sheets.splice(i, 1); if (book.nomes) book.nomes = book.nomes.filter((n) => n.aba !== i).map((n) => (n.aba > i ? { ...n, aba: n.aba - 1 } : n)); book.active = Math.max(0, Math.min(i, book.sheets.length) - 1); if (sh().est) book.active = book.sheets.findIndex((a) => !a.est); prepararAba(); })(); } },
    ], x, y);
  }
  function nomeAba(i, bruto) {
    const n = bruto.replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 31);
    if (!n || n === book.sheets[i].name) return;
    if (sheetIndex(n) >= 0 && sheetIndex(n) !== i) { notify('Planilhas', 'Já existe uma aba com esse nome.', 'planilhas'); return; }
    const antes = snapshot(); trocarNomeAba(book, i, n); mudou(antes);
  }
  function renomear(i) {
    const t = tabs.querySelector(`[data-i="${i}"]`); if (!t) return;
    const inp = h('input.pl-nome', { value: book.sheets[i].name, size: Math.max(6, book.sheets[i].name.length) }); let fim = false;
    const ok = (vale) => { if (fim) return; fim = true; tabs.dataset.k = ''; if (vale) nomeAba(i, inp.value); renderTabs(); focusSink(); };
    inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') ok(true); else if (e.key === 'Escape') ok(false); };
    inp.onblur = () => ok(true);
    t.replaceChildren(inp); inp.focus(); inp.select();
  }

  // ---------------------------------------------------------------- gráficos e imagens
  const objetos = new Map();
  function novoGrafico(type) {
    const n = norm();
    if (unica()) { notify('Planilhas', 'Selecione os dados do gráfico (com os títulos) antes.', 'planilhas'); return; }
    const antes = snapshot(), b = grade.caixa([n.r0, n.c0, n.r1, n.c1]), { z, hw, hh } = grade.G;
    sh().charts.push({ id: uid(), type, range: areaTxt(areaUtil()), x: Math.round((b.x + b.w - hw) / z) + HW + 20, y: Math.round((b.y - hh) / z) + HH, w: 420, h: 270, title: '' });
    mudou(antes);
  }
  function dadosGrafico(ch) {
    if (ch.sers) { // gráfico do Excel: cada série tem as próprias referências
      const lista = (f) => (f?.[0] === '=' ? avaliarFaixa(f, ctx()).flat() : null), n = (v) => (typeof v === 'number' ? v : 0);
      const series = ch.sers.map((s) => ({ name: s.n?.[0] === '=' ? String(lista(s.n)[0] ?? '') : s.n, vals: (lista(s.val) || s.gv || []).map(n), cor: s.cor, pts: s.pts, tipo: s.tipo })), cat = ch.sers.find((s) => s.cat || s.gc), a = cat?.cat && areaDe(cat.cat.slice(1), ctx());
      const rot = cat ? (lista(cat.cat) || cat.gc || []).map((v, i) => (a && typeof v === 'number' ? exibir(v, estiloDe(book.sheets[a.sheet], a.r0 + (a.r1 > a.r0 ? i : 0), a.c0 + (a.r1 > a.r0 ? 0 : i)), false).t : formatValue(v))) : [], q = Math.max(rot.length, ...series.map((s) => s.vals.length));
      return { labels: Array.from({ length: q }, (_, i) => rot[i] ?? String(i + 1)), series: series.map((s) => ({ ...s, vals: Array.from({ length: q }, (_, i) => s.vals[i] ?? 0) })), cores: book.cores?.slice(4, 10) };
    }
    const [a, b] = ch.range.split(':').map(parseAddr); if (!a || !b) return null;
    const r0 = Math.min(a.r, b.r), r1 = Math.max(a.r, b.r), c0 = Math.min(a.c, b.c), c1 = Math.max(a.c, b.c), v = (r, c) => valor(r, c);
    const hasHead = typeof v(r0, c1) === 'string' && v(r0, c1) !== '', hasLabels = c1 > c0 && (typeof v(hasHead ? r0 + 1 : r0, c0) === 'string' || typeof v(r0 + 1, c0) !== 'number' || /^data/.test(tipoFmt(estiloDe(sh(), r0 + 1, c0))));
    const labels = [], series = [], rs = hasHead ? r0 + 1 : r0, cs = hasLabels ? c0 + 1 : c0, cat = hasLabels ? [rs, c0, r1, c0] : null;
    for (let r = rs; r <= r1; r++) labels.push(hasLabels ? shown(r, c0) : String(r - rs + 1));
    for (let c = cs; c <= c1; c++) series.push({ name: hasHead ? String(v(r0, c)) : colName(c), rn: hasHead ? [r0, c, r0, c] : null, rv: [rs, c, r1, c], vals: labels.map((_, i) => { const x = v(rs + i, c); return typeof x === 'number' ? x : 0; }) });
    return { labels, series, cat };
  }
  const apagarObjeto = (id) => { const antes = snapshot(), s = sh(); s.charts = s.charts.filter((c) => c.id !== id); s.imgs = s.imgs.filter((c) => c.id !== id); mudou(antes); };
  /** Move ou redimensiona um gráfico ou imagem; as medidas ficam guardadas a 100% de zoom. */
  function pegarObjeto(e, el) {
    if (e.target.closest('button, select, input')) return;
    e.preventDefault(); e.stopPropagation();
    grade.folha.querySelectorAll('.pl-obj.sel').forEach((x) => x.classList.toggle('sel', x === el)); el.classList.add('sel');
    if (!editing) focusSink();
    const s = sh(), id = el.dataset.id, lista = s.charts.some((c) => c.id === id) ? 'charts' : 'imgs', o = s[lista].find((c) => c.id === id), a = { ...o }, x0 = e.clientX, y0 = e.clientY, z = grade.G.z, antes = snapshot(), tam = e.target.classList.contains('sp-chrz'), img = lista === 'imgs'; let andou = false;
    arrastar((ev) => {
      const dx = (ev.clientX - x0) / z, dy = (ev.clientY - y0) / z; if (!andou && Math.hypot(dx, dy) < 3) return; andou = true;
      if (tam) { o.w = Math.max(img ? 16 : 180, Math.round(a.w + dx)); o.h = img ? Math.max(16, Math.round(o.w * a.h / a.w)) : Math.max(120, Math.round(a.h + dy)); } else { o.x = Math.max(HW, Math.round(a.x + dx)); o.y = Math.max(HH, Math.round(a.y + dy)); }
      desenharObjeto(el, o);
    }, () => { if (andou) mudou(antes); });
  }
  grade.folha.addEventListener('pointerdown', (e) => { if (!e.target.closest('.pl-obj')) grade.folha.querySelectorAll('.pl-obj.sel').forEach((x) => x.classList.remove('sel')); }, true);
  function renderObjetos() {
    const s = sh(), todos = [...s.charts, ...s.imgs], ids = new Set(todos.map((o) => o.id));
    for (const [id, el] of objetos) if (!ids.has(id)) { el.remove(); objetos.delete(id); }
    for (const o of todos) {
      let el = objetos.get(o.id);
      if (!el) { el = h(`div.pl-obj${o.src ? '.pl-img' : '.sp-chart'}`, { 'data-id': o.id }); objetos.set(o.id, el); el.addEventListener('pointerdown', (e) => pegarObjeto(e, el)); }
      desenharObjeto(el, o);
    }
  }
  function desenharObjeto(el, o) {
    const { z, hw, hh, xs, ys, fl, fc } = grade.G, X = (o.x - HW) * z + hw, Y = (o.y - HH) * z + hh, p = `${fl && Y < ys[fl] ? 't' : 'm'}`, q = fc && X < xs[fc] ? (p === 't' ? 't' : 'l') : 'm', pai = grade.sobre[p + q], W = o.w * z, H = o.h * z;
    if (el.parentNode !== pai) pai.append(el);
    Object.assign(el.style, { left: `${X}px`, top: `${Y - (p + q === 'ml' ? ys[fl] : 0)}px`, width: `${W}px`, height: `${H}px` });
    if (o.src) {
      if (el.dataset.src !== o.id) { el.dataset.src = o.id; el.replaceChildren(h('div.pl-corte', h('img', { src: o.src, alt: '', draggable: false })), h('button.sp-chdel', { title: 'Apagar imagem', onclick: () => apagarObjeto(o.id) }, '✕'), h('div.sp-chrz')); }
      const [l, t, r, b] = o.cr || [0, 0, 0, 0], fw = 1 - l - r || 1, fh = 1 - t - b || 1;
      Object.assign(el.querySelector('img').style, { width: `${100 / fw}%`, height: `${100 / fh}%`, left: `${-l / fw * 100}%`, top: `${-t / fh * 100}%` });
      el.style.rotate = o.rot ? `${o.rot}deg` : '';
      return;
    }
    const grava = (k, f = (v) => v) => (e) => { const antes = snapshot(), ch = sh().charts.find((c) => c.id === o.id); ch[k] = f(e.target ? e.target.value : e); mudou(antes); };
    const tituloAuto = o.tf ? String(avaliarFaixa(o.tf, ctx())[0][0] ?? '') : '', title = h('input.sp-chtitle', { value: o.title || tituloAuto, placeholder: 'Título do gráfico', onchange: grava('title') });
    const tipo = select([...TIPOS_GRAFICO, ...(TIPOS_GRAFICO.some(([t]) => t === o.type) ? [] : [[o.type, 'Dispersão']])], o.type, (v) => grava('type')(v), '.mini');
    const faixaD = o.sers ? null : h('input.sp-chrange', { value: o.range, title: 'Dados', onchange: grava('range', (v) => v.toUpperCase()) });
    const del = h('button.sp-chdel', { title: 'Apagar gráfico', onclick: () => apagarObjeto(o.id) }, '✕');
    const semTitulo = o.xl && !o.title && !tituloAuto, alto = o.xl ? (semTitulo ? 8 : 30) : 34, w = o.w, alt = Math.max(60, o.h - alto);
    el.classList.toggle('xl', !!o.xl); el.classList.toggle('semt', !!semTitulo);
    el.replaceChildren(h('div.sp-chhead', title, faixaD, tipo, del), h('div', { html: `<svg width="${w * z}" height="${alt * z}" viewBox="0 0 ${w} ${alt}">${svgGrafico(o, dadosGrafico(o), w, alt)}</svg>` }), h('div.sp-chrz'));
  }

  // ---------------------------------------------------------------- inspetor
  let insTab = 'celula';
  function toggleInspector(force) {
    const on = force ?? !root.classList.contains('ins-on');
    root.classList.toggle('ins-on', on);
    toolbar.querySelectorAll('.of-big')[3].classList.toggle('on', on);
    renderInspector();
  }
  const chk = (rotulo, on, fn) => h('label.of-check', h('input', { type: 'checkbox', checked: !!on, onchange: (e) => fn(e.target.checked) }), rotulo);
  const numero = (v, passo, fn, dica) => h('input.field.pl-num', { type: 'number', value: v, step: passo, min: 0, title: dica, onchange: (e) => { const x = Number(String(e.target.value).replace(',', '.')); if (x > 0) fn(x); } });
  const abaMuda = (f) => { const antes = snapshot(); f(sh()); mudou(antes); };
  function renderInspector() {
    const s = sh(), [r, c] = ancora(sel.r, sel.c), st = estiloDe(s, r, c), tipo = tipoFmt(st), liga = (b, on) => b.classList.toggle('on', !!on);
    liga(bB, st.b); liga(iB, st.i); liga(uB, st.u); liga(tB, st.tc); liga(qB, st.q); liga(mB, mesclaEm(s, r, c));
    alB.forEach((b, i) => liga(b, st.al === ['left', 'center', 'right'][i]));
    fmtSel.value = tipo;
    const tam = st.fs || book.font?.sz || 10, tams = [...new Set([...TAMANHOS, tam])].sort((a, b) => a - b).map((x) => [String(x), String(x).replace('.', ',')]);
    refazSelect(ffSel, opcoesFonte(st.ff), st.ff || ''); refazSelect(fsSel, tams, String(tam));
    if (st.c) corT.value = st.c; if (st.bg) corF.value = st.bg;
    if (!root.classList.contains('ins-on') || inspector.contains(document.activeElement) && document.activeElement.matches('input[type=number], input.field')) return;
    const tabsEl = h('div.segmented.of-tabs', ...[['celula', 'Célula'], ['aba', 'Aba'], ['funcoes', 'Funções']].map(([k, l]) => h(`button${insTab === k ? '.on' : ''}`, { onclick: () => { insTab = k; renderInspector(); } }, l)));
    const btn = (l, f, on) => h(`button.btn.small${on ? '.primary' : ''}`, { onclick: f }, l), ib = (ic, t, f, on) => { const b = tbtn(ic, t, f); liga(b, on); return b; };
    let body = [];
    if (insTab === 'celula') {
      const ff = select(opcoesFonte(st.ff), st.ff || '', (v) => estilo({ ff: v || null })), fs = select(tams, String(tam), (v) => estilo({ fs: Number(v) === (book.font?.sz || 10) ? null : Number(v) })), va = st.va || (nativo() ? 'center' : 'bottom'), mdw = 7;
      ff.style.fontFamily = fonteCSS(nomeFonte(st));
      body = [
        group('Formato do dado', select([...FORMATOS, ...(tipo === 'outro' ? [['outro', 'Personalizado']] : [])], tipo, (v) => { if (v !== 'outro') estilo({ fmt: v === 'auto' ? null : v }); }), typeof st.nf === 'string' ? h('div.of-muted.pl-cod', { title: 'Código do formato no Excel' }, st.nf) : null),
        group('Fonte', ff, row(fs, ib('bold', 'Negrito', () => estilo({ b: 'toggle' }), st.b), ib('italic', 'Itálico', () => estilo({ i: 'toggle' }), st.i), ib('underline', 'Sublinhado', () => estilo({ u: 'toggle' }), st.u), ib('strike', 'Tachado', () => estilo({ tc: 'toggle' }), st.tc))),
        group('Alinhamento', row(...['left', 'center', 'right', 'justify'].map((a) => ib(a, { left: 'À esquerda', center: 'Centralizar', right: 'À direita', justify: 'Justificar' }[a], () => estilo({ al: st.al === a ? null : a }), st.al === a)), sep(), ...['top', 'center', 'bottom'].map((a) => ib(IC[a], { top: 'Em cima', center: 'No meio', bottom: 'Embaixo' }[a], () => estilo({ va: a === (nativo() ? 'center' : 'bottom') ? null : a }), va === a))),
          chk('Quebrar texto na célula', st.q, () => estilo({ q: 'toggle' })),
          row(h('span', 'Recuo'), btn('−', () => estilo({ rec: Math.max(0, (st.rec || 0) - 1) || null })), btn('+', () => estilo({ rec: (st.rec || 0) + 1, ...(st.al && st.al !== 'center' ? {} : { al: 'left' }) })), h('span.of-grow'), select([['0', 'Na horizontal'], ['45', 'Inclinado'], ['90', 'Para cima'], ['180', 'Para baixo'], ...(st.rot && ![45, 90, 180].includes(st.rot) ? [[String(st.rot), 'Outro ângulo']] : [])], String(st.rot || 0), (v) => estilo({ rot: Number(v) || null })))),
        group('Cores', row(h('span', 'Texto'), colorInput(st.c || '#000000', (v) => estilo({ c: v }, 'c')), btn('Automática', () => estilo({ c: null }))), row(h('span', 'Fundo'), colorInput(st.bg || '#ffffff', (v) => estilo({ bg: v }, 'bg')), btn('Nenhum', () => estilo({ bg: null })))),
        group('Bordas', row(btn('Todas', () => bordas('todas')), btn('Externas', () => bordas('externas')), btn('Nenhuma', () => bordas('nenhuma'))), row(select(BORDAS, bordaTipo, (v) => { bordaTipo = v; }), colorInput(bordaCor || '#000000', (v) => { bordaCor = v; }, 'Cor da borda'))),
        group('Mesclar células', row(btn('Mesclar', () => mesclar()), btn('Mesclar e centralizar', () => mesclar(true)), btn('Desmesclar', desmesclar))),
        group('Tamanho', row(h('span', 'Linha'), numero(Math.round(alturaDe(s, r) * 7.5) / 10, 0.75, (v) => { const antes = snapshot(), n = norm(); for (let i = n.r0; i <= n.r1; i++) tamanhoDe('r', i, Math.round(v * 4 / 3)); mudou(antes); }, 'Altura em pontos, como no Excel'), btn('Ajustar', () => ajustarLinhas())),
          row(h('span', 'Coluna'), numero(Math.max(0, Math.round((larguraDe(s, c) - 5) / mdw * 100) / 100), 1, (v) => { const antes = snapshot(), n = norm(); for (let i = n.c0; i <= n.c1; i++) tamanhoDe('c', i, Math.round(v * mdw + 5)); mudou(antes, linhasComQuebra()); }, 'Largura em caracteres, como no Excel'), btn('Ajustar', () => ajustarColunas()))),
      ];
    } else if (insTab === 'aba') {
      const fz = s.fz || [0, 0];
      body = [
        group('Nome da aba', h('input.field', { value: s.name, onchange: (e) => { e.target.blur(); nomeAba(book.active, e.target.value); } })),
        group('Exibir', chk('Linhas de grade', !s.semGrade, (v) => abaMuda((x) => { x.semGrade = v ? undefined : true; })), chk('Cabeçalhos de linhas e colunas', !s.semCab, (v) => abaMuda((x) => { x.semCab = v ? undefined : true; })), row(h('span', 'Cor da aba'), colorInput(s.cor || '#8e8e93', (v) => { const antes = snapshot(); sh().cor = v; mudou(antes, null, 'aba'); }), btn('Nenhuma', () => abaMuda((x) => { x.cor = undefined; })))),
        group('Congelar', h('div.of-muted', fz[0] || fz[1] ? `Presas: ${[fz[0] ? `${fz[0]} linha${fz[0] > 1 ? 's' : ''}` : '', fz[1] ? `${fz[1]} coluna${fz[1] > 1 ? 's' : ''}` : ''].filter(Boolean).join(' e ')}.` : 'As linhas e colunas presas ficam à vista ao rolar.'),
          row(btn(`Linhas até ${area()[2] + 1}`, () => congelar(area()[2] + 1, fz[1])), btn(`Colunas até ${colName(area()[3])}`, () => congelar(fz[0], area()[3] + 1))), row(btn('Acima e à esquerda da célula', () => congelar(r, c))), fz[0] || fz[1] ? row(btn('Descongelar', () => congelar(0, 0))) : null),
        group('Gráficos nesta aba', ...(s.charts.length ? s.charts.map((x) => h('div.of-line', `${x.title || 'Sem título'}${x.range ? ` · ${x.range}` : ''}`)) : [h('div.of-muted', 'Selecione os dados e use Gráfico na barra.')])),
        group('Dica', h('div.of-muted', 'Arraste o quadradinho no canto da seleção para copiar fórmulas ou continuar sequências (1, 2, 3…). Clique com o botão direito (ou segure o dedo) para inserir, apagar ou ocultar linhas e colunas. Para quebrar a linha dentro da célula, use ⌥Return.')),
      ];
    } else {
      body = [h('div.of-muted', { style: { margin: '2px 2px 8px' } }, 'Toque para inserir na célula selecionada. Use ";" entre os argumentos.'),
        ...FUNCOES.map(([n, d, ex]) => h('button.of-fn', { onclick: () => { goto(sel.r, sel.c); startEdit(`=${ex.split('(')[0]}(`); } }, h('b', n), h('span', d), h('code', `=${ex}`)))];
    }
    const y = inspector.scrollTop;
    inspector.replaceChildren(tabsEl, ...body);
    inspector.scrollTop = y;
  }

  // ---------------------------------------------------------------- arquivos
  /** .xls e .ods (SheetJS): valores, fórmulas, formatos, mesclagens, larguras e alturas. */
  async function lerOutros(buf) {
    const X = await lib('xlsx'), wb = X.read(buf, { type: 'array', cellFormula: true, cellNF: true, cellStyles: true });
    const b = { v: 2, font: { n: 'Calibri', sz: 11 }, active: 0, sheets: [] };
    wb.SheetNames.forEach((name, i) => {
      const ws = wb.Sheets[name], s = novaAba(name); s.dw = 64; s.dh = 20;
      if (wb.Workbook?.Sheets?.[i]?.Hidden) s.est = 'hidden';
      for (const [a, c] of Object.entries(ws)) {
        const p = a[0] !== '!' && parseAddr(a); if (!p) continue;
        const st = { ...(c.z && c.z !== 'General' ? { nf: c.z } : {}), ...(c.s?.patternType === 'solid' && /^[0-9a-f]{6}$/i.test(c.s.fgColor?.rgb || '') ? { bg: `#${c.s.fgColor.rgb.toLowerCase()}` } : {}) };
        let v = c.t === 'n' ? c.v : c.t === 'b' ? !!c.v : c.t === 'd' ? toSerial(new Date(c.v)) : c.t === 'e' ? c.w || '#N/D' : c.v == null ? '' : String(c.v).replace(/\r\n?/g, '\n');
        if (c.t === 'd' && !st.nf) st.nf = 14;
        if (typeof v === 'string' && v.includes('\n')) st.q = true;
        const x = c.f ? { v: fromExcel(c.f, { pt: true }), k: c.t === 'e' ? { e: erroDe(v)?.code || '#N/D' } : v } : { v, ...(typeof v === 'string' && v[0] === '=' ? { x: 1 } : {}) }, e = interna(st);
        if (x.v !== '') (s.lin[p.r] ||= [])[p.c] = { ...x, ...(e !== VAZIO ? { s: e } : {}) }; else if (e !== VAZIO) (s.lin[p.r] ||= [])[p.c] = soEstilo(e);
      }
      (ws['!cols'] || []).forEach((col, k) => { if (col?.hidden) s.colA[k] = { o: 1 }; if (col?.wpx) s.cols[k] = Math.round(col.wpx); else if (col?.wch) s.cols[k] = Math.round(col.wch * 7 + 5); });
      (ws['!rows'] || []).forEach((l, k) => { if (l?.hidden) s.rows[k] = { o: 1 }; else if (l?.hpt && Math.round(l.hpt * 4 / 3) !== 20) s.rows[k] = { h: Math.round(l.hpt * 4 / 3), a: 1 }; });
      s.merges = (ws['!merges'] || []).map((m) => [m.s.r, m.s.c, m.e.r, m.e.c]);
      b.sheets.push(s);
    });
    b.active = Math.max(0, b.sheets.findIndex((s) => !s.est));
    return b;
  }
  async function abrir(p) {
    const node = await vfs.get(p); if (!node) return;
    const e = extOf(p).toLowerCase(), caminho = p;
    root.classList.add('abrindo');
    try {
      let novo;
      if (e === 'cplan') novo = deJSON(await node.blob.text());
      else if (e === 'csv' || e === 'tsv' || e === 'txt') novo = { v: 2, active: 0, sheets: [lerCSV(await node.blob.text(), semExt(p))] };
      else {
        const buf = await node.blob.arrayBuffer(), u8 = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
        if (u8[0] === 0x50 && u8[1] === 0x4b && e !== 'ods') { const [{ lerXlsx }, zip] = await Promise.all([import('./xlsx-ler.js'), lib('zip')]); novo = await lerXlsx(buf, zip); } else novo = await lerOutros(buf).catch((err) => { throw /password/i.test(err.message) ? new Error('o arquivo tem senha') : err; });
      }
      if (!novo.sheets.length) novo = novoLivro();
      if (e === 'cplan' && !novo.font) novo.sheets.forEach((s) => { s.medida = 1; });
      if (novo.font) await fontesProntas();
      book = novo;
      if (e !== 'cplan') { sugestao = semExt(p); p = null; }
    } catch (err) { root.classList.remove('abrindo'); notify('Planilhas', `Não foi possível abrir: ${err.message}`, 'planilhas'); return; }
    root.classList.remove('abrindo');
    file = p; origem = p ? null : caminho; dirty = false; sujo = false; undo = []; redo = []; vistas.clear(); iterados.clear(); clip = null; sel = { r: 0, c: 0, r2: 0, c2: 0 };
    recalc(); setTitle(); prepararAba(); scroller.scrollTo(0, 0); render(); focusSink();
  }
  async function salvar(como = false) {
    if (editing) commit();
    const p = await destinoSalvar({ como, file, origem, nome: file ? semExt(file) : sugestao || 'Sem título', programa: 'Excel', win, perdas: book.perdas, formatos: [['cplan', 'Planilha do Cais (.cplan)'], ['xlsx', 'Excel (.xlsx)']] });
    if (!p) return;
    try { await vfs.writeFile(p, extOf(p).toLowerCase() === 'xlsx' ? await xlsx() : new Blob([paraJSON(book)], { type: 'application/x-cais-planilha' })); } catch (err) { notify('Planilhas', `Não foi possível salvar: ${err.message}`, 'planilhas'); return; }
    file = p; dirty = false; setTitle();
  }
  async function xlsx() {
    const [{ gravarXlsx }, zip] = await Promise.all([import('./xlsx-gravar.js'), lib('zip')]);
    return gravarXlsx(book, { JSZip: zip, valor: (si, r, c) => valor(r, c, si), dados: dadosGrafico });
  }
  const nomeArquivo = () => (file ? semExt(file) : sugestao || 'Planilha');
  async function exportar(tipo) {
    if (editing) commit();
    if (tipo === 'csv') { // padrão brasileiro: ";" entre colunas, vírgula decimal, como aparece na tela
      const { r: maxR, c: maxC } = usado(sh(), true), q = (t) => (/[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t);
      const lines = []; for (let r = 0; r <= maxR; r++) { const l = []; for (let c = 0; c <= maxC; c++) l.push(q(shown(r, c).trim())); lines.push(l.join(';')); }
      await entregar(new Blob([`\ufeff${lines.join('\r\n')}`], { type: 'text/csv' }), `${nomeArquivo()}.csv`);
      return;
    }
    if (tipo === 'xlsx') {
      await entregar(await xlsx(), `${nomeArquivo()}.xlsx`);
      if (book.perdas?.length) notify('Planilhas', `O original tinha itens que o Cais não guarda: ${book.perdas.join(', ')}.`, 'planilhas');
      return;
    }
    const X = await lib('xlsx'), wb = X.utils.book_new();
    book.sheets.forEach((s, si) => {
      const ws = {}, u = usado(s);
      s.lin.forEach((l, r) => l?.forEach((x, c) => {
        if (!x || !('v' in x)) return;
        const val = valor(r, c, si), st = estiloDe(s, r, c), z = codigoDe(st.nf ?? codigoCais(st.fmt, st.dec, val)).replace(/\\ /g, ' ');
        const o = typeof val === 'number' ? { t: 'n', v: val } : typeof val === 'boolean' ? { t: 'b', v: val } : val instanceof Err ? { t: 's', v: val.code } : { t: 's', v: String(val ?? '') };
        if (ehFormula(x)) o.f = toExcel(x.v);
        if (z !== 'General') o.z = z;
        ws[addr(r, c)] = o;
      }));
      ws['!ref'] = `A1:${addr(Math.max(0, u.r), Math.max(0, u.c))}`;
      ws['!cols'] = Array.from({ length: u.c + 1 }, (_, c) => ({ wpx: larguraDe(s, c) || s.cols[c] || CW, ...(s.colA[c]?.o ? { hidden: true } : {}) }));
      ws['!rows'] = Array.from({ length: u.r + 1 }, (_, r) => (s.rows[r]?.h ? { hpx: s.rows[r].h } : {}));
      ws['!merges'] = s.merges.map((m) => ({ s: { r: m[0], c: m[1] }, e: { r: m[2], c: m[3] } }));
      X.utils.book_append_sheet(wb, ws, s.name.slice(0, 31));
    });
    await entregar(new Blob([X.write(wb, { bookType: tipo, type: 'array' })], { type: 'application/vnd.oasis.opendocument.spreadsheet' }), `${nomeArquivo()}.${tipo}`);
  }
  /** Área da aba como tabela HTML com a formatação (copiar para outros apps, imprimir e PDF). */
  function tabelaHTML([r0, c0, r1, c1]) {
    const s = sh(), larg = []; let t = '';
    for (let c = c0; c <= c1; c++) larg.push(larguraDe(s, c));
    const lado = (b) => (b ? `${{ medium: 2, thick: 3, double: 3 }[b[0]] || 1}px ${{ double: 'double', dotted: 'dotted', hair: 'dotted' }[b[0]] || (/ash/.test(b[0]) ? 'dashed' : 'solid')} ${b[1] || '#000'}` : '');
    for (let r = r0; r <= r1; r++) {
      const H = alturaDe(s, r); if (!H) continue;
      t += `<tr style="height:${H}px">`;
      for (let c = c0; c <= c1; c++) {
        if (!larg[c - c0]) continue;
        const m = mesclaEm(s, r, c); if (m && (r !== Math.max(m[0], r0) || c !== Math.max(m[1], c0))) continue;
        const st = grade.estiloFinal(r, c), v = valor(...(m ? [m[0], m[1]] : [r, c])), b = st.br || {}, fim = m ? grade.estiloFinal(Math.min(m[2], r1), Math.min(m[3], c1)).br || {} : b, n = st.ff || book.font?.n, vis = (a, z, f) => { let q = 0; for (let i = a; i <= z; i++) if (f(s, i)) q++; return q; };
        const css = [`font:${st.i ? 'italic ' : ''}${st.b ? '700 ' : ''}${st.fs || book.font?.sz || 10}pt ${fonteCSS(n).replace(/"/g, "'")}`, st.u || st.tc ? `text-decoration:${st.u ? 'underline' : ''}${st.tc ? ' line-through' : ''}` : '', `text-align:${st.al && !/fill|Cont|distr/.test(st.al) ? st.al : st.al === 'centerContinuous' ? 'center' : typeof v === 'number' ? 'right' : typeof v === 'boolean' ? 'center' : 'left'}`, `vertical-align:${{ center: 'middle', top: 'top' }[st.va || (nativo() ? 'center' : '')] || 'bottom'}`, st.q ? 'white-space:pre-wrap' : 'white-space:nowrap', st.bg ? `background:${cssFundo(st)}` : '', st.c ? `color:${st.c}` : st.bg && nativo() && !claro(st.bg) ? 'color:#fff' : '', st.rec ? `padding-left:${st.rec * 9 + 2}px` : ''];
        for (const [k, x] of [['top', b.t], ['left', b.l], ['bottom', m ? fim.b : b.b], ['right', m ? fim.r : b.r]]) if (x) css.push(`border-${k}:${lado(x)}`);
        t += `<td${m ? ` colspan="${vis(Math.max(m[1], c0), Math.min(m[3], c1), larguraDe)}" rowspan="${vis(Math.max(m[0], r0), Math.min(m[2], r1), alturaDe)}"` : ''} style="${css.filter(Boolean).join(';')}">${escHTML(exibir(v, st, nativo(), typeof v === 'number' ? 11 : 0).t ?? '####').replace(/\n/g, '<br>')}</td>`;
      }
      t += '</tr>';
    }
    return `<table style="border-collapse:collapse;table-layout:fixed;width:${larg.reduce((a, b) => a + b, 0)}px"><colgroup>${larg.filter(Boolean).map((w) => `<col style="width:${w}px">`).join('')}</colgroup>${t}</table>`;
  }
  function htmlImpressao() {
    const s = sh(), u = usado(s, true), larga = s.pag?.s ? s.pag.s.orientation === 'landscape' : true, w = Array.from({ length: u.c + 1 }, (_, c) => larguraDe(s, c)).reduce((a, b) => a + b, 0), util = larga ? 1030 : 700, escala = Math.min(1, util / Math.max(1, w));
    const fotos = s.imgs.map((o) => `<img src="${o.src}" style="position:absolute;left:${o.x - HW}px;top:${o.y - HH}px;width:${o.w}px;height:${o.h}px">`).join('');
    const charts = s.charts.map((ch) => `<div style="margin-top:16px;break-inside:avoid"><b>${escHTML(ch.title || '')}</b><br><svg width="${ch.w}" height="${ch.h - 34}" viewBox="0 0 ${ch.w} ${ch.h - 34}" style="color:#333">${svgGrafico(ch, dadosGrafico(ch), ch.w, ch.h - 34)}</svg></div>`).join('');
    const fontes = FONTES_LIVRES.test(`${book.font?.n} ${s.lin.flat().map((x) => x?.s?.ff || '').join(' ')}`) ? `<link rel="stylesheet" href="${new URL('css/fontes.css', document.baseURI)}">` : '';
    return `${fontes}<style>@page{size:A4 ${larga ? 'landscape' : 'portrait'};margin:1.2cm}body{margin:0;font:10pt -apple-system,Helvetica,Arial;-webkit-print-color-adjust:exact;print-color-adjust:exact}.g{zoom:${escala.toFixed(3)};position:relative}td{padding:0 3px;overflow:hidden;${(nativo() ? !s.semGrade : s.pag?.o?.gridLines === '1') ? 'border:1px solid #d4d4d8' : ''}}tr{break-inside:avoid}</style>${nativo() ? `<h3 style="margin:0 0 8px">${escHTML(s.name)}</h3>` : ''}<div class="g">${u.r < 0 ? '' : tabelaHTML([0, 0, u.r, u.c])}${fotos}</div>${charts}`;
  }
  function menuExportar(btn) {
    const run = (t) => () => exportar(t).catch((e) => { console.error(e); notify('Planilhas', `Falhou: ${e.message}`, 'planilhas'); });
    menuEm(btn, [
      { label: 'Excel (.xlsx)', action: run('xlsx') }, { label: 'LibreOffice / OpenOffice (.ods)', action: run('ods') }, { label: 'CSV (aba atual)', action: run('csv') },
      { label: 'PDF…', action: () => imprimir(htmlImpressao(), sh().name) }, { sep: true }, { label: 'Imprimir…', action: () => imprimir(htmlImpressao(), sh().name) },
    ]);
  }
  win.data = { save: salvar, exportar: () => menuExportar(toolbar.lastElementChild), print: () => imprimir(htmlImpressao(), sh().name), inspector: () => toggleInspector(), undo: desfazer, redo: refazer };

  // ---------------------------------------------------------------- começo
  if (!compact()) toggleInspector(true);
  render();
  setTimeout(() => focusSink(), 60);
  if (path) abrir(path);
  else galeria(win, { titulo: 'Escolha um modelo', modelos: MODELOS.map((m) => ({ ...m, preview: miniTabela(m.nome) })), abrir: () => painelAbrir('planilhas', ABRE, win) })
    .then((m) => { if (m && m.nome !== 'Em branco') { book = modelo(m.nome); recalc(); render(); } focusSink(); });
  return win;
}, menus: (win) => ({
  Arquivo: [
    { label: 'Nova', shortcut: '⌥N', action: () => launch('planilhas') },
    { label: 'Abrir…', shortcut: '⌥O', action: () => painelAbrir('planilhas', ABRE) },
    { sep: true },
    { label: 'Salvar', shortcut: '⌥S', disabled: !win, action: () => win.data.save() },
    { label: 'Salvar como…', shortcut: '⇧⌥S', disabled: !win, action: () => win.data.save(true) },
    { label: 'Exportar para', disabled: !win, action: () => win.data.exportar() },
    { sep: true },
    { label: 'Imprimir…', disabled: !win, action: () => win.data.print() },
    { sep: true },
    { label: 'Fechar Janela', shortcut: '⌥W', disabled: !win, action: () => wm.close(win) },
  ],
  Editar: [
    { label: 'Desfazer', shortcut: '⌥Z', disabled: !win, action: () => win.data.undo() },
    { label: 'Refazer', shortcut: '⇧⌥Z', disabled: !win, action: () => win.data.redo() },
    { sep: true },
    { label: 'Recortar', shortcut: '⌘X', action: () => document.execCommand('cut') },
    { label: 'Copiar', shortcut: '⌘C', action: () => document.execCommand('copy') },
  ],
  Formatar: [{ label: 'Mostrar/ocultar Formatar', disabled: !win, action: () => win.data.inspector() }],
}) });
