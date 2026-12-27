// Documentos: processador de texto do Cais (folhas, estilos, tabelas, imagens; abre e exporta Word).
import { painelAbrir } from '../../aparelho.js';
import { h, pickFiles, compact, uid } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs } from '../../vfs.js';
import { register, launch } from '../../core.js';
import { dialogo } from '../../system.js';
import { appIcon } from '../../icons.js';
import {
  tbtn, bigBtn, btnSalvar, select, colorInput, sep, group, row, FONTS, fontLabel, galeria, destinoSalvar, semExt, extOf,
  entregar, menuEm, dataURL, notify, limparHTML, escHTML,
} from './comum.js';
import { lerDocx, gravarDocx, assinaturas, cssWord, contador, razaoFonte } from './docx-ler.js';

const PAGES = { A4: [794, 1123], Carta: [816, 1056], 'Ofício': [816, 1248] };
const MARGINS = { Normal: [94, 94, 94, 94], Estreita: [48, 48, 48, 48], Larga: [94, 144, 94, 144], ABNT: [113, 76, 76, 113] }; // topo, dir., baixo, esq. (px)
const PROPRIO = 'Personalizado';
const VAO = 15; // espaço entre as folhas na tela
const STYLES = [['p', 'Corpo'], ['h1', 'Título'], ['h2', 'Título 2'], ['h3', 'Título 3'], ['blockquote', 'Citação'], ['pre', 'Código']];
const SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 64, 72];
const FONTES = [...FONTS, ['Calibri,Carlito,sans-serif', 'Calibri'], ['Cambria,Caladea,serif', 'Cambria'], ['Arial,Helvetica,sans-serif', 'Arial']];
const num = (n) => Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 2 });
const mm = (px) => `${((px / 96) * 25.4).toFixed(2)}mm`;
/** Opções de uma lista, sempre com o valor atual (arquivos do Word trazem medidas que não estão na lista). */
const comAtual = (ops, v, rotulo) => (ops.some((o) => String(Array.isArray(o) ? o[0] : o) === String(v)) ? ops : [...ops, [String(v), rotulo]]);

/** CSS do conteúdo: o mesmo na tela, na impressão e no HTML exportado. */
const docCSS = (d) => `
.dc-page{font-family:${d.font};font-size:${d.size}pt;line-height:${d.line};color:#1d1d1f}
.dc-page p{margin:0 0 ${d.after}pt}
.dc-page h1{font-size:2em;font-weight:700;margin:.2em 0 .45em;line-height:1.15;letter-spacing:-.01em}
.dc-page h2{font-size:1.45em;font-weight:650;margin:1em 0 .4em;line-height:1.2}
.dc-page h3{font-size:1.15em;font-weight:650;margin:.9em 0 .3em}
.dc-page blockquote{margin:.6em 0;padding:.2em 0 .2em 1em;border-left:3px solid #c7c7cc;color:#48484a;font-style:italic}
.dc-page pre{font-family:Menlo,Consolas,monospace;font-size:.88em;background:#f2f2f7;padding:.7em .9em;border-radius:6px;white-space:pre-wrap}
.dc-page ul,.dc-page ol{margin:0 0 ${d.after}pt;padding-left:1.6em}
.dc-page table{border-collapse:collapse;width:100%;margin:.4em 0 .8em}
.dc-page td,.dc-page th{border:1px solid #c7c7cc;padding:5px 8px;vertical-align:top;min-width:30px}
.dc-page th{background:#f2f2f7;font-weight:600;text-align:left}
.dc-page img{max-width:100%;height:auto}
.dc-page a{color:#0a66d8}
.dc-page hr.pb{border:0;page-break-after:always;break-after:page}
.dc-page .wg{display:flow-root;width:100%}
.dc-hftxt{margin:0;font:9pt -apple-system,Helvetica,Arial;color:#8e8e93;text-align:center}${d.est ? cssWord(d) : ''}`;

const MODELOS = [
  { nome: 'Em branco', html: '<p><br></p>' },
  { nome: 'Relatório', html: `<h1>Título do relatório</h1><p style="color:#6e6e73">Subtítulo ou área responsável · ${new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</p><h2>1. Contexto</h2><p>Descreva aqui a situação, o problema ou a demanda que motivou este relatório.</p><h2>2. Análise</h2><p>Apresente os dados e o que eles mostram.</p><table><tbody><tr><th>Indicador</th><th>Meta</th><th>Resultado</th></tr><tr><td>Exemplo</td><td>100</td><td>87</td></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table><h2>3. Encaminhamentos</h2><ul><li>Primeira ação</li><li>Segunda ação</li></ul>` },
  { nome: 'Carta', html: `<p style="text-align:right">${new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' })}</p><p><br></p><p>Prezado(a) Sr(a). Nome,</p><p>Escreva aqui o corpo da carta. Seja direto: diga logo no primeiro parágrafo o motivo do contato.</p><p>Em seguida, traga os detalhes e o que se espera do destinatário.</p><p><br></p><p>Atenciosamente,</p><p><br></p><p><b>Seu nome</b><br>Cargo · Organização</p>` },
  { nome: 'Ata de reunião', html: `<h1>Ata de reunião</h1><p><b>Data:</b> ${new Date().toLocaleDateString('pt-BR')} &nbsp; <b>Horário:</b> 10h &nbsp; <b>Local:</b> Sala / on-line</p><p><b>Participantes:</b> Nome 1, Nome 2, Nome 3</p><h2>Pauta</h2><ol><li>Primeiro assunto</li><li>Segundo assunto</li></ol><h2>Discussões</h2><p>Resumo do que foi tratado em cada ponto.</p><h2>Encaminhamentos</h2><table><tbody><tr><th>Ação</th><th>Responsável</th><th>Prazo</th></tr><tr><td><br></td><td><br></td><td><br></td></tr></tbody></table>` },
  { nome: 'Currículo', html: `<h1 style="margin-bottom:0">Seu Nome</h1><p style="color:#6e6e73">Cargo pretendido · cidade · e-mail · telefone</p><h2>Resumo</h2><p>Duas ou três linhas sobre sua experiência e o que você entrega.</p><h2>Experiência</h2><p><b>Cargo</b> — Organização <span style="color:#6e6e73">(2022 – hoje)</span></p><ul><li>Resultado concreto que você alcançou.</li></ul><h2>Formação</h2><p><b>Curso</b> — Instituição (ano)</p><h2>Competências</h2><p>Competência 1 · Competência 2 · Competência 3</p>` },
];

const novoDoc = (html = '<p><br></p>') => ({ v: 1, html, page: 'A4', orient: 'retrato', margins: 'Normal', font: FONTS[0][0], size: 12, line: 1.4, after: 8, header: '', footer: '', pageNumbers: true });

/** Documento do Cais a partir do que veio do Word: usa os nomes prontos de papel e margem quando a medida bate. */
function docDoWord(w) {
  const [lar, alt] = w.tam, tam = [Math.min(lar, alt), Math.max(lar, alt)], perto = (a, b, t) => a.every((x, i) => Math.abs(x - b[i]) < t);
  const page = Object.keys(PAGES).find((k) => perto(tam, PAGES[k], 1)) || PROPRIO, margins = Object.keys(MARGINS).find((k) => perto(w.mar, MARGINS[k], 1.5)) || PROPRIO;
  return { ...novoDoc(), ...w, tam, page, tamDe: page, margins, marDe: margins, orient: lar > alt ? 'paisagem' : 'retrato' };
}

/** Extensões que o painel Abrir mostra. */
const ABRE = ['cdoc', 'docx', 'docm', 'dotx', 'html', 'htm', 'txt', 'md'];

register({ id: 'documentos', name: 'Documentos', exts: ['cdoc', 'docx', 'docm', 'dotx'], launch({ path, modelo } = {}) {
  const app = this, marca = `dc-${uid()}`;
  let file = path || null, origem = null, dirty = false, doc = novoDoc(), zoom = 1, zoomAuto = true, sugestao = null;
  let savedRange = null, selImg = null;

  // ---------------------------------------------------------------- estrutura
  const page = h('div.dc-page', { contenteditable: 'true', spellcheck: 'true' });
  const styleEl = h('style'), geoEl = h('style');
  const fundo = h('div.dc-folhas'), fluxo = h('div.dc-fluxo');
  const sheet = h('div.dc-sheet', fluxo, page);
  const paper = h('div.dc-paper', fundo, sheet);
  const canvas = h('div.dc-canvas', paper);
  const status = h('div.of-status');
  const findBar = h('div.dc-find');
  const inspector = h('aside.of-inspector');
  const formatBar = h('div.of-formatbar');
  const main = h('div.of-main', h('div.of-center', formatBar, findBar, canvas, status), inspector);
  const root = h(`div.of-app.dc.${marca}`, styleEl, geoEl, main);

  const toolbar = h('div.of-toolbar',
    bigBtn('table', 'Tabela', (e) => menuTabela(e.currentTarget)),
    bigBtn('image', 'Imagem', () => inserirImagem()),
    bigBtn('link', 'Link', () => inserirLink()),
    bigBtn('pagebreak', 'Quebra', () => { restore(); document.execCommand('insertHTML', false, '<hr class="pb"><p><br></p>'); changed(); }),
    h('span.of-tsep'),
    bigBtn('format', 'Formatar', () => toggleInspector()),
    h('span.of-tsep'),
    btnSalvar(() => salvar()),
    bigBtn('share', 'Exportar', (e) => menuExportar(e.currentTarget)));

  const win = wm.open({ app, title: 'Sem título', width: 1040, height: 720, tall: true, toolbar, content: root, noScroll: true, minWidth: 420, minHeight: 300,
    documento: { nome: () => nome(), alterado: () => dirty, salvar: () => salvar() } });
  const nome = () => (file ? semExt(file) : sugestao || 'Sem título');
  const setTitle = () => win.setTitle(`${nome()}${dirty ? ' — Editado' : ''}`);
  let quadro = 0, pausa = 0;
  const changed = () => {
    if (!dirty) { dirty = true; setTitle(); }
    cancelAnimationFrame(quadro); quadro = requestAnimationFrame(() => paginar());
    page.querySelectorAll('[style*="clip-path"]').forEach((e) => e.style.removeProperty('clip-path'));
    parar(); clearTimeout(pausa); pausa = setTimeout(() => dividirAosPoucos(folhaDoCursor()), 350);
  };

  // ---------------------------------------------------------------- seleção
  const inPage = (n) => n && page.contains(n.nodeType === 1 ? n : n.parentNode);
  const noSel = () => { const n = getSelection().anchorNode, e = n && (n.nodeType === 1 ? n : n.parentNode); return e && inPage(e) ? e : null; };
  const onSel = () => {
    const s = getSelection();
    if (s.rangeCount && inPage(s.anchorNode)) { savedRange = s.getRangeAt(0).cloneRange(); syncToolbar(); }
  };
  document.addEventListener('selectionchange', onSel);
  const restore = () => {
    page.focus({ preventScroll: true });
    if (savedRange) { const s = getSelection(); s.removeAllRanges(); s.addRange(savedRange); }
  };
  const cmd = (c, v = null) => { restore(); document.execCommand('styleWithCSS', false, true); document.execCommand(c, false, v); changed(); onSel(); };
  // Nos arquivos do Word cada item de lista e cada parágrafo de célula tem a própria formatação.
  const DENTRO = '.wsec, .wg, .wl, table.wt, table.wt *';
  const blocosDe = (el) => [...el.children].flatMap((b) => (b.matches('.wsec, .wg, .wl') ? blocosDe(b) : b.matches('table.wt') ? [...b.querySelectorAll('td > *')] : [b]));
  const blockAt = () => {
    let n = noSel();
    while (n && n !== page && n.parentNode !== page && !(n.parentNode.matches(DENTRO) && n.matches('p, li, h1, h2, h3, h4, h5, h6, .wp, table:not(.wt), ul, ol'))) n = n.parentNode;
    return !n || n === page || n.matches('.wsec, .wg') ? null : n;
  };
  const blocksInSel = () => (savedRange ? blocosDe(page).filter((b) => savedRange.intersectsNode(b)) : []);

  // ---------------------------------------------------------------- barra de formatação
  /** Troca o estilo do parágrafo; nos arquivos do Word a formatação antiga sai, para valer a do estilo. */
  const estilar = (v) => { cmd('formatBlock', v.toUpperCase()); if (doc.est) { blocksInSel().forEach((b) => { if (!b.dataset.num) b.removeAttribute('style'); }); } };
  /** Liga ou desliga a lista. O navegador põe a lista dentro do <p> formatado (inválido; por isso vira <div> antes) e, ao desligar, deixa o texto solto. */
  const listar = (c) => { if (doc.est && !document.queryCommandState(c) && noSel()?.closest('p, h1, h2, h3, h4, h5, h6')) cmd('formatBlock', 'DIV'); cmd(c); if (!noSel()?.closest('li, p, h1, h2, h3, h4, h5, h6, td, th, blockquote, pre, .wp')) cmd('formatBlock', 'P'); semRecuoDeLista(); };
  /** Parágrafo que saiu de uma lista do Word não leva o recuo negativo dela. */
  const semRecuoDeLista = () => { const b = doc.est && noSel()?.closest('p, li:not([data-num])'); if (b && !b.dataset.w && parseFloat(b.style.textIndent) < 0 && !b.style.marginLeft) { b.style.textIndent = ''; if (!b.getAttribute('style')) b.removeAttribute('style'); } };
  const st = select(STYLES, 'p', estilar, '.wide');
  const fn = select(FONTES, FONTS[0][0], (v) => cmd('fontName', v), '.wide');
  const fs = select(SIZES.map((s) => [String(s), `${s} pt`]), '12', (v) => setSize(v));
  const bB = tbtn('bold', 'Negrito (⌘B)', () => cmd('bold'));
  const iB = tbtn('italic', 'Itálico (⌘I)', () => cmd('italic'));
  const uB = tbtn('underline', 'Sublinhado (⌘U)', () => cmd('underline'));
  const sB = tbtn('strike', 'Tachado', () => cmd('strikeThrough'));
  const color = colorInput('#1d1d1f', (v) => cmd('foreColor', v), 'Cor do texto');
  const hl = colorInput('#fff3a3', (v) => cmd('hiliteColor', v), 'Cor de realce');
  const aligns = { left: 'justifyLeft', center: 'justifyCenter', right: 'justifyRight', justify: 'justifyFull' };
  const alignBtns = Object.entries(aligns).map(([k, c]) => tbtn(k, { left: 'Alinhar à esquerda', center: 'Centralizar', right: 'Alinhar à direita', justify: 'Justificar' }[k], () => cmd(c)));
  const ulB = tbtn('bullets', 'Lista com marcadores', () => listar('insertUnorderedList'));
  const olB = tbtn('numbers', 'Lista numerada', () => listar('insertOrderedList'));
  formatBar.append(
    tbtn('undo', 'Desfazer', () => cmd('undo')), tbtn('redo', 'Refazer', () => cmd('redo')), sep(),
    st, fn, fs, sep(), bB, iB, uB, sB, h('label.of-colorlab', { title: 'Cor do texto' }, h('span', 'A'), color),
    h('label.of-colorlab.hl', { title: 'Realce' }, h('span', { html: '<svg viewBox="0 0 20 20" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m6 13 7-7 2 2-7 7H6z"/></svg>' }), hl), sep(),
    ...alignBtns, sep(), ulB, olB, tbtn('outdent', 'Diminuir recuo', () => recuar(-1)), tbtn('indent', 'Aumentar recuo', () => recuar(1)), sep(),
    tbtn('search', 'Buscar e substituir (⌥F)', () => toggleFind()));

  function setSize(pt) {
    restore();
    document.execCommand('styleWithCSS', false, true);
    document.execCommand('fontSize', false, '7');
    page.querySelectorAll('[style*="xxx-large"], font[size="7"]').forEach((el) => {
      if (el.tagName === 'FONT') { const s = h('span', { style: { fontSize: `${pt}pt` } }); s.append(...el.childNodes); el.replaceWith(s); } else el.style.fontSize = `${pt}pt`;
    });
    changed();
  }
  /** Recuo: nas listas do Word muda o nível; nos parágrafos do Word anda 1,25 cm; no resto, o comando do navegador. */
  function recuar(d) {
    restore();
    const l = doc.est ? blocksInSel().filter((b) => b.dataset.num || b.matches('p, h1, h2, h3, h4, h5, h6, .wp')) : [];
    if (!l.length) { cmd(d > 0 ? 'indent' : 'outdent'); return; }
    for (const b of l) {
      if (b.dataset.num) nivelar(b, d);
      else b.style.marginLeft = `${Math.max(0, Math.round((parseFloat(getComputedStyle(b).marginLeft) * 0.75 + d * 35.45) * 100) / 100)}pt`;
    }
    renumerar(); changed();
  }
  function nivelar(li, d) {
    const [id, nv] = li.dataset.num.split(':'), n = Number(nv) + d, N = doc.num?.[id]?.n[n];
    if (!N) return;
    li.dataset.num = `${id}:${n}`;
    const [il = 0, ti = 0] = N.p || [];
    li.style.marginLeft = `${il / 20}pt`; li.style.textIndent = `${ti / 20}pt`; li.style.setProperty('--nl', `${Math.max(12, -ti / 20)}pt`);
  }
  /** Refaz os números das listas do Word depois de qualquer edição. */
  function renumerar() {
    if (!doc.num) return;
    const c = contador(doc.num);
    for (const e of page.querySelectorAll('[data-num]')) {
      const [id, nv] = e.dataset.num.split(':'), n = c(id, Number(nv));
      if (n === null) continue;
      const t = n + (n && / $/.test(e.dataset.n) ? ' ' : '');
      if (t !== e.dataset.n) e.dataset.n = t;
    }
  }

  function syncToolbar() {
    const q = (c) => { try { return document.queryCommandState(c); } catch { return false; } };
    bB.classList.toggle('on', q('bold')); iB.classList.toggle('on', q('italic')); uB.classList.toggle('on', q('underline')); sB.classList.toggle('on', q('strikeThrough'));
    ulB.classList.toggle('on', q('insertUnorderedList')); olB.classList.toggle('on', q('insertOrderedList'));
    Object.values(aligns).forEach((c, i) => alignBtns[i].classList.toggle('on', q(c)));
    const b = blockAt();
    if (b) { const t = b.tagName.toLowerCase(); st.value = STYLES.some(([v]) => v === t) ? t : 'p'; }
    const n = noSel() || page.querySelector('p') || page;
    {
      const cs = getComputedStyle(n), pt = Math.round(parseFloat(cs.fontSize) * 1.5) / 2, lab = fontLabel(cs.fontFamily), opt = FONTES.find(([, l]) => l === lab);
      if (![...fs.options].some((o) => o.value === String(pt))) fs.append(h('option', { value: String(pt) }, `${num(pt)} pt`));
      fs.value = String(pt);
      if (!opt && ![...fn.options].some((o) => o.value === cs.fontFamily)) fn.append(h('option', { value: cs.fontFamily }, lab));
      fn.value = opt ? opt[0] : cs.fontFamily;
    }
    renderInspector();
  }

  // ---------------------------------------------------------------- folhas
  // O texto é um bloco editável só. Os espaçadores de .dc-fluxo ficam fora dele e empurram as linhas para a folha
  // seguinte; assim a digitação continua natural e as folhas saem como no Word, com cabeçalho e rodapé em cada uma.
  let folhas = [], total = 1, mapa = [0];
  let cortes = [], soltas = new Map(), marcos = [], feito = 0, obra = 0; // quebras acertadas (ver divisao)
  const alturas = new Map(), leves = new Map();
  const papel = () => { const [a, b] = (doc.tam && doc.tamDe === doc.page && doc.tam) || PAGES[doc.page] || PAGES.A4; return doc.orient === 'paisagem' ? [b, a] : [a, b]; };
  const margens = () => (doc.marDe === doc.margins && doc.mar) || MARGINS[doc.margins] || MARGINS.Normal;
  const principal = () => (doc.secs ? doc.principal || 0 : 0);
  const cabecalho = () => (doc.headerHTML || doc.footerHTML || doc.capa ? doc : { headerHTML: doc.header && !doc.est ? `<p class="dc-hftxt">${escHTML(doc.header)}</p>` : '', footerHTML: doc.footer && !doc.est ? `<p class="dc-hftxt">${escHTML(doc.footer)}</p>` : '' });
  /** Medidas (px) e cabeçalho de uma seção; só arquivos do Word têm mais de uma. */
  function secao(i) {
    const s = doc.secs?.[i], outra = s && i !== principal(), [w, alt] = outra ? s.geo : papel(), [t, r, b, l] = outra ? s.geo.slice(2) : margens();
    return { i, w, h: Math.round(alt), t, r, b, l, hd: (outra ? s.hd : doc.hd) ?? Math.max(12, t - 60), fd: (outra ? s.fd : doc.fd) ?? Math.max(12, b - 60), cab: s?.cab || cabecalho(), ini: outra ? s.ini : doc.ini };
  }
  /** Cabeçalho repetido em toda folha: as imagens usam endereço curto (blob:) em vez do arquivo embutido. */
  const leve = (x) => x.replace(/data:(image\/[\w+.-]+);base64,([A-Za-z0-9+/=]{2000,})/g, (u, tipo, b) => {
    if (!leves.has(u)) leves.set(u, URL.createObjectURL(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: tipo })));
    return leves.get(u);
  });
  const pesado = (x) => { for (const [u, b] of leves) x = x.replaceAll(b, u); return x; };
  const faixa = (tipo, f, html) => h(`div.dc-hf.${tipo}${doc.est ? '.dcw' : ''}`, { html, style: { padding: tipo === 'cab' ? `${f.hd}px ${f.r}px 0 ${f.l}px` : `0 ${f.r}px 0 ${f.l}px`, height: tipo === 'rod' ? `${f.h - f.fd}px` : '' } });
  function alturaFaixa(f, html) {
    const larg = f.w - f.l - f.r, k = `${larg}|${html}`;
    if (!html) return 0;
    if (!alturas.has(k)) { const e = h(`div.dc-hf.medida${doc.est ? '.dcw' : ''}`, { html: leve(html), style: { width: `${larg}px` } }); sheet.append(e); alturas.set(k, e.offsetHeight); e.remove(); }
    return alturas.get(k);
  }
  function montar() {
    const F = [];
    let y = 0, n = 0, numero = 0;
    for (let k = 0; k < total + 2; k++) {
      const i = mapa[Math.min(k, mapa.length - 1)], s = secao(i);
      n = k && F[k - 1].i === i ? n + 1 : 0; numero = !n && Number.isFinite(s.ini) ? s.ini : numero + 1;
      const c = !n && s.cab.capa ? s.cab.capa : s.cab.par && numero % 2 === 0 ? s.cab.par : s.cab;
      const t = Math.round(Math.max(s.t, c.headerHTML ? s.hd + alturaFaixa(s, c.headerHTML) : 0)), b = Math.round(Math.max(s.b, c.footerHTML ? s.fd + alturaFaixa(s, c.footerHTML) : 0)), cabe = t + b < s.h - 120;
      F.push({ ...s, t: cabe ? t : Math.round(s.t), b: cabe ? b : Math.round(s.b), y, c, numero, n });
      y += s.h + VAO;
    }
    for (const f of F) f.C = f.h - f.t - f.b;
    folhas = F;
    const L = Math.max(...F.slice(0, total).map((f) => f.w)), x = (f) => (L - f.w) / 2, m = secao(principal()), esq = x(m) + m.l, dir = x(m) + m.r, A = F[total - 1].y + F[total - 1].h;
    if (zoomAuto && canvas.clientWidth) zoom = Math.max(0.35, Math.min(1, (canvas.clientWidth - 48) / m.w));
    const miolo = (i) => Math.min(...F.filter((f) => f.i === i).map((f) => f.C), ...(F.some((f) => f.i === i) ? [] : [F[0].C]));
    const css = `.${marca} .dc-paper{width:${L * zoom}px;height:${A * zoom}px}
      .${marca} .dc-folhas,.${marca} .dc-sheet{width:${L}px;height:${A}px;transform:scale(${zoom})}
      .${marca} .dc-sheet .dc-page{min-height:${A}px;padding:${F[0].t}px ${dir}px 0 ${esq}px;--pc:${miolo(principal())}px}
      ${(doc.secs || []).map((s, i) => { const g = secao(i); return `.${marca} .wsec[data-s="${i}"]{margin:0 ${x(g) + g.r - dir}px 0 ${x(g) + g.l - esq}px;--pc:${miolo(i)}px${s.col > 1 ? `;column-count:${s.col};column-gap:${s.esp}px` : ''}}.${marca} hr.pb[data-s="${i}"]{--pc:${miolo(i)}px}`; }).join('')}`;
    if (geoEl.textContent !== css) geoEl.textContent = css;
    if (L * zoom > canvas.clientWidth && !canvas.scrollLeft) canvas.scrollLeft = (L * zoom + 48 - canvas.clientWidth) / 2; // folhas deitadas mais largas que a janela
    fluxo.innerHTML = F.map((f, k) => `<i style="height:${f.C + (k ? 0 : f.t) - (cortes[k] || 0)}px"></i>${F[k + 1] ? `<b${soltas.has(k) ? ' class="solta"' : ''} style="height:${f.b + VAO + F[k + 1].t + (cortes[k] || 0)}px"></b>` : ''}`).join('');
    fundo.replaceChildren(...F.slice(0, total).map((f) => {
      const e = h('div.dc-folha', { style: { left: `${x(f)}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px` } });
      if (f.c.headerHTML) e.append(faixa('cab', f, leve(f.c.headerHTML)));
      if (f.c.footerHTML) e.append(faixa('rod', f, leve(f.c.footerHTML)));
      return numerar(e, f);
    }));
  }
  const numerar = (e, f) => { e.querySelectorAll('.wpg').forEach((s) => { s.textContent = s.dataset.f === 'PAGE' ? f.numero : total; }); return e; };
  /** Posição de um elemento dentro do conjunto de folhas, sem o zoom. */
  const rel = (el) => { const r = el.getBoundingClientRect(), s = sheet.getBoundingClientRect(), z = s.width / sheet.offsetWidth || 1; return { t: (r.top - s.top) / z, b: (r.bottom - s.top) / z, h: r.height / z }; };
  const ini = (k) => folhas[k].y + folhas[k].t, fim = (k) => folhas[k].y + folhas[k].h - folhas[k].b;
  const naFolha = (y) => { const k = folhas.findIndex((f) => y < f.y + f.h); return k < 0 ? folhas.length - 1 : k; };
  function contar() {
    const u = page.lastElementChild;
    if (!u) return 1;
    const r = rel(u), y = u.matches('hr.pb') ? r.t + 2 : r.b, k = folhas.findIndex((f, i) => y <= fim(i) + 2);
    return k >= 0 ? k + 1 : folhas.length + Math.ceil((y - fim(folhas.length - 1)) / folhas.at(-1).C);
  }
  /** Seção do Word que começa em folha nova (às vezes de outro tamanho): o hr ocupa o espaço que falta até ela. */
  function abrirSecao(q) {
    const B = emFolhas(page), a = B[B.indexOf(q) - 1], yb = a ? (a.matches('hr.pb:not([data-s])') ? rel(a).t + 1 : rel(a).b) : 0, n = Number(q.dataset.s);
    while (yb > fim(folhas.length - 2)) { total = folhas.length; montar(); }
    const k = Math.max(0, folhas.findIndex((f, i) => yb <= fim(i) + 3)) + 1, m = [...mapa];
    while (m.length < k) m.push(m.at(-1));
    m.length = k; m[k] = n;
    if (mapa[k] !== n || mapa[k - 1] !== m[k - 1] || mapa.length < k + 1) { mapa = m; if (total < k + 1) total = k + 1; montar(); }
    const px = Math.round((ini(k) - rel(q).t) * 10) / 10;
    if (px > 0 && Math.abs(px - rel(q).h) > 0.6) q.style.setProperty('--fh', `${px}px`);
  }
  function paginar() {
    if (!sheet.offsetWidth) return;
    if (!folhas.length) montar();
    const C = Math.min(...folhas.map((f) => f.C));
    for (const t of page.querySelectorAll('table')) { // a que é maior que a folha não caberia em nenhuma; a já dividida pode ter mudado de lugar
      if (t.parentElement.closest('table, .ws, li') || (t.offsetHeight <= C && !t.querySelector('.dc-esp'))) continue;
      const y = comeco(t), k = folhas.findIndex((f, i) => y < fim(i) - 1);
      if (!t.querySelector('.dc-esp') || k < 0 || rel(t).t > (folhas[k + 1] ? ini(k + 1) : y) + 4) repartir(t);
    }
    page.querySelectorAll('hr.pb[data-s]').forEach(abrirSecao);
    const teto = 12 + page.querySelectorAll('hr.pb').length + Math.ceil(emFolhas(page).reduce((x, e) => x + (e.matches('hr.pb') ? 0 : e.offsetHeight + 24), 0) / C) * 2;
    for (let i = 0; i < 14; i++) { const n = Math.min(teto, contar()); if (n === total) break; total = n; montar(); }
  }
  function aplicarPagina() {
    const css = docCSS(doc).replace(/\.(dc-page|dcw|dc-hftxt)\b/g, `.${marca} .$1`);
    if (styleEl.textContent !== css) styleEl.textContent = css;
    page.classList.toggle('dcw', !!doc.est);
    alturas.clear(); folhas = [];
    if (sheet.offsetWidth || canvas.clientWidth) {
      soltas.clear(); cortes = []; marcos = []; feito = 0; montar();
      const C = Math.min(...folhas.map((f) => f.C)); page.querySelectorAll('img[style*="height"]').forEach((i) => { if ((parseFloat(i.style.height) * 4) / 3 > C - 12 && /pt$/.test(i.style.height)) i.classList.add('dc-alto'); });
      tabular(); paginar(); dividirAosPoucos();
    }
    atualizarStatus();
  }

  // Quebras como no Word: tabela dividida entre linhas, título junto do texto dele e nunca uma linha sozinha no fim
  // ou no começo da folha. O texto não muda: a folha só termina um pouco antes (cortes).
  const JUNTO = 'h1, h2, h3, h4, h5, h6, [data-kn]';
  const abaixo = (e) => { let m = 0; for (; e; e = e.lastElementChild) { const c = getComputedStyle(e); m = Math.max(m, parseFloat(c.marginBottom) || 0); if (parseFloat(c.paddingBottom) || parseFloat(c.borderBottomWidth) || !/block|list-item/.test(c.display)) break; } return m; };
  const emFolhas = (pai) => [...pai.children].flatMap((e) => (e.matches('.wsec, .wl, ul, ol') ? emFolhas(e) : e.matches('.dc-esp') ? [] : [e]));
  function linhasDe(e) {
    const g = document.createRange(), s = sheet.getBoundingClientRect(), z = s.width / sheet.offsetWidth, L = [];
    g.selectNodeContents(e);
    for (const q of g.getClientRects()) {
      if (!q.height) continue;
      const t = (q.top - s.top) / z, b = (q.bottom - s.top) / z, u = L.at(-1);
      if (u && (t + b) / 2 < u.b) { u.t = Math.min(u.t, t); u.b = Math.max(u.b, b); } else L.push({ t, b });
    }
    return L.map((l) => ({ ...l, m: (l.t + l.b) / 2 }));
  }
  // Estilos que só servem à tela: altura das quebras e recorte dos blocos com fundo que passam de uma folha para outra.
  const SO_TELA = 'hr.pb[style], [style*="clip-path"], .dc-alto';
  const semVar = (e) => { ['--pc', '--fh', 'clip-path'].forEach((v) => e.style.removeProperty(v)); e.classList.remove('dc-alto'); for (const a of ['style', 'class']) if (!e.getAttribute(a)) e.removeAttribute(a); };
  /** Bloco com fundo ou borda dividido entre folhas: não pinta as margens nem o vão. */
  function recortar() {
    page.querySelectorAll('[style*="clip-path"]').forEach((e) => e.style.removeProperty('clip-path'));
    for (let k = 1; k < Math.min(total, marcos.length); k++) {
      const [x, linha] = marcos[k] || [], cs = x?.isConnected && linha >= 0 && x.tagName !== 'TABLE' ? getComputedStyle(x) : null;
      if (!cs || (cs.backgroundColor === 'rgba(0, 0, 0, 0)' && !['Top', 'Right', 'Bottom', 'Left'].some((l) => parseFloat(cs[`border${l}Width`])))) continue;
      const r = rel(x), l = linha ? linhasDe(x)[linha - 1] : null, a = l ? Math.min(fim(k - 1), l.b + 6) - r.t : 0, b = ini(k) - r.t - 2;
      if (r.t < ini(k) - 3 && b > a) x.style.clipPath = `path(evenodd, "M-9 -9H${x.offsetWidth + 9}V${Math.round(r.h) + 9}H-9ZM-9 ${a ? Math.round(a) : -9}H${x.offsetWidth + 9}V${Math.round(b)}H-9Z")`;
    }
  }
  /** Aplica aos espaçadores o corte (ou a tabela que atravessa) da folha k. */
  function acertar(k) {
    const i = fluxo.children[2 * k], b = fluxo.children[2 * k + 1], c = cortes[k] || 0;
    if (i) i.style.height = `${folhas[k].C + (k ? 0 : folhas[0].t) - c}px`;
    if (b) { b.style.height = `${folhas[k].b + VAO + folhas[k + 1].t + c}px`; b.classList.toggle('solta', soltas.has(k)); }
  }
  /**
   * Acerta as quebras da folha k0 em diante. Cada passo muda o lugar do que vem depois, por isso roda por partes.
   * marcos[k] guarda onde a folha k começa: se, depois da folha editada, uma folha começa no mesmo ponto de antes, o
   * resto não mudou e o trabalho acaba ali.
   */
  function* divisao(k0, editada, falta = feito) {
    const B = emFolhas(page), hr = (e) => e?.matches('hr.pb'), aberta = [];
    const abre = (k, n) => { const a = B[n - 1]; aberta[k] = { hr: B[n], resta: k ? fim(k - 1) - Math.max(ini(k - 1), a ? (hr(a) ? rel(a).t : rel(a).b) : 0) : 0 }; B[n].style.setProperty('--pc', `${Math.round(Math.min(folhas[k].C, aberta[k].resta + 240))}px`); };
    let i = k0 ? B.findIndex((e) => (hr(e) ? rel(e).t > ini(k0) + 3 : rel(e).b > ini(k0) + 1)) : 0, k = k0;
    if (B[i]?.tagName === 'TABLE' && rel(B[i]).t < ini(k0) - 4) k = naFolha(rel(B[i]).t + 1); // tabela que já vinha de outra folha
    else if (i > 0 && k && hr(B[i - 1]) && Math.abs(rel(B[i - 1]).t - ini(k)) < 4) abre(k, i - 1);
    for (; B[i] && k < 4000; k++) {
      feito = k;
      if (folhas.length < k + 4) { total = Math.max(total, k + 2); montar(); }
      if (cortes[k] || (soltas.has(k) && soltas.get(k) !== B[i])) { cortes[k] = 0; soltas.delete(k); acertar(k); }
      while (B[i] && !hr(B[i]) && rel(B[i]).b <= fim(k) + 2) i++;
      const x = B[i];
      if (!x) break;
      let j = i, y = null, linha = 0; // j: primeiro bloco da folha seguinte; linha: a partir de qual linha dele; y: onde a folha termina
      if (hr(x)) { if (x.dataset.s) abrirSecao(x); else abre(k + 1, i); i++; linha = -1; } else {
        const f = x.tagName === 'TABLE' ? repartir(x, k) : k;
        if (f > k) { while (k < f) marcos[++k] = [x, k]; k--; yield; continue; }
        const l = x.tagName === 'TABLE' || x.matches('.wg, .wnotas') ? [] : linhasDe(x), a = l.filter((q) => q.m < fim(k)).length, b = l.length - a;
        if (x.matches('.wp') ? a : a > 1 && b > 1) linha = a; else if (a > 2 && b === 1) { linha = a - 1; y = (l[a - 2].m + l[a - 1].m) / 2 + 1; }
        if (!linha) {
          while (j && B[j - 1].matches(JUNTO) && rel(B[j - 1]).t >= ini(k) - 2) j--;
          const q = j === i && !a ? null : linhasDe(B[j])[0];
          if (q && rel(B[j]).t > ini(k) + 4) y = q.m - (parseFloat(getComputedStyle(B[j]).lineHeight) || q.b - q.t) / 2 + 1; else { j = i; linha = a; }
        }
      }
      if (y !== null) {
        const px = Math.round(fim(k) - y), alt = folhas[k].C - px - 1, ab = aberta[k];
        if (px > 0 && px < folhas[k].C * 0.6 && (!ab || alt > ab.resta + 3)) { ab?.hr.style.setProperty('--pc', `${alt}px`); cortes[k] = px; acertar(k); i = j; } else j = i; // a quebra de página tem de caber na folha encurtada
      }
      const m = marcos[k + 1], igual = m && m[0] === B[j] && m[1] === linha;
      marcos[k + 1] = [B[j], linha];
      if (igual && k >= editada) { i = -1; if (falta < 1e9) yield* divisao(Math.max(k + 1, falta), 1e9, 1e9); break; }
      yield;
    }
    if (i >= 0) { cortes.length = Math.min(cortes.length, k); marcos.length = Math.min(marcos.length, k + 1); for (const q of soltas.keys()) if (q > k) soltas.delete(q); montar(); }
    paginar();
    for (const e of page.querySelectorAll('[data-pv]')) { const r = rel(e.parentElement.closest('p, li, .wp, h1, h2, h3, h4, h5, h6') || page), f = folhas[naFolha(Math.max(r.t, r.b - 20))]; e.style.top = `${Math.round(f.y + (Number(e.dataset.pv) * 4) / 3 - r.t)}px`; }
    recortar();
    feito = 1e9;
  }
  const parar = () => { clearTimeout(obra); obra = 0; };
  /** Termina agora as quebras que faltam (para imprimir e exportar). */
  function dividir() { parar(); if (sheet.offsetWidth) { if (!folhas.length) montar(); for (const _ of divisao(0, 1e9)); } }
  /** Acerta as quebras sem travar a tela: começa perto do cursor e continua em fatias curtas. */
  function dividirAosPoucos(editada = 0) {
    parar();
    if (!sheet.offsetWidth) return;
    const g = divisao(Math.max(0, Math.min(editada - 1, feito, total - 1)), editada);
    const passo = () => { const t = performance.now(); do { if (g.next().done) { obra = 0; atualizarStatus(); return; } } while (performance.now() - t < 14); obra = setTimeout(passo, 6); };
    passo();
  }
  const folhaDoCursor = () => { const q = savedRange?.getClientRects()[0] || (savedRange && (savedRange.startContainer.parentElement || page).getBoundingClientRect()), s = sheet.getBoundingClientRect(); return q ? naFolha((q.top - s.top) / (s.width / sheet.offsetWidth)) : 0; };
  /** Onde a tabela começaria se as margens entre as folhas não a empurrassem. */
  function comeco(t) {
    const a = t.previousElementSibling, mt = parseFloat(getComputedStyle(t).marginTop) || 0;
    return !a ? (t.parentElement === page ? folhas[0].t : rel(t.parentElement).t) + mt : a.matches('hr.pb') ? (a.dataset.s ? rel(a).b : rel(a).t) + mt : rel(a).b + Math.max(abaixo(a), mt);
  }
  /** Divide a tabela que não cabe na folha k: uma linha vazia ocupa o fim de uma folha e o começo da outra. Devolve a folha em que ela termina. */
  function repartir(t, k) {
    t.querySelectorAll(':scope > tbody > .dc-esp').forEach((x) => x.remove());
    for (const [q, d] of soltas) if (d === t) { soltas.delete(q); acertar(q); }
    const r = rel(t), y0 = comeco(t);
    const garante = (n) => { if (folhas.length < n + 3) { total = Math.max(total, n + 1); montar(); } };
    if (k === undefined) { while (y0 > fim(folhas.length - 2)) garante(folhas.length); k = folhas.findIndex((f, i) => y0 < fim(i) - 1); }
    let y = Math.max(y0, ini(k));
    if (y + r.h <= fim(k) + 1) return k;
    const L = [...t.rows], alt = L.map((x) => x.getBoundingClientRect().height * (t.offsetHeight / (t.getBoundingClientRect().height || 1))), G = [], cab = Math.max(0, L.findIndex((x) => !x.dataset.th && [...x.cells].some((c) => c.tagName !== 'TH'))), hc = alt.slice(0, cab).reduce((s, x) => s + x, 0), pontos = [];
    let ate = -1;
    L.forEach((x, i) => { // linhas presas por célula mesclada andam juntas
      if (i > ate) G.push({ x, i, h: 0 });
      G.at(-1).h += alt[i]; ate = Math.max(ate, i, ...[...x.cells].map((c) => i + Math.min(c.rowSpan, 12) - 1));
    });
    if (y + hc + (G.find((g) => g.i >= cab)?.h || 0) > fim(k) + 1) { if (r.h <= folhas[k + 1].C + 1) return k; k++; y = ini(k); } // nem o cabeçalho com uma linha cabe: começa na folha seguinte
    for (const g of G) {
      garante(k + 1);
      if (g.i && y + g.h > fim(k) + 1 && y > ini(k) + hc + 2) { const rep = cab > 0 && g.i >= cab && hc < 260; pontos.push([g.x, ini(k + 1) - y, rep]); soltas.set(k++, t); y = ini(k) + (rep ? hc : 0); }
      for (y += g.h; y > fim(k) + 1; k++) { garante(k + 1); soltas.set(k, t); }
    }
    for (const [q, d] of soltas) if (d === t) { cortes[q] = 0; acertar(q); }
    const nc = t.querySelectorAll(':scope > colgroup > col').length || Math.max(...L.map((x) => [...x.cells].reduce((s, c) => s + c.colSpan, 0)));
    for (const [x, px, rep] of pontos) {
      x.before(h('tr.dc-esp', { contenteditable: 'false' }, h('td', { colSpan: nc, style: { height: `${px}px` } })));
      if (rep) for (const c of L.slice(0, cab)) { const q = c.cloneNode(true); q.classList.add('dc-esp'); q.contentEditable = 'false'; x.before(q); }
    }
    return k;
  }
  /** Imagem com texto ao lado: junta os parágrafos vizinhos num bloco, para o texto seguir contornando a imagem. */
  function agrupar() {
    for (const i of page.querySelectorAll('img[style*="float"], .ws[style*="float"]')) {
      const p = i.closest('p, .wp, h1, h2, h3, h4, h5, h6, li');
      if (!p || i.closest('.wg, td') || p.parentElement.closest('.ws')) continue;
      const g = h('div.wg'), alvo = p.tagName === 'LI' ? p.parentElement : p;
      alvo.before(g); g.append(alvo); p.style.display = ''; p.style.width = '';
      while (g.nextElementSibling?.matches('p, ul, ol, h1, h2, h3, h4, h5, h6, blockquote') && rel(g.lastElementChild).b < rel(i).b - 8) g.append(g.nextElementSibling);
    }
  }

  // ---------------------------------------------------------------- tabulações do Word
  function tabular(alvo = page) {
    const T = [...alvo.querySelectorAll('.wtab')];
    if (!T.length) return;
    const z = sheet.getBoundingClientRect().width / sheet.offsetWidth || 1, passo = doc.tab || 47.2, blocos = new Map();
    for (const t of T) { t.contentEditable = 'false'; t.style.width = '0'; const b = t.closest('p, li, .wp, h1, h2, h3, h4, h5, h6, td') || page; if (!blocos.has(b)) blocos.set(b, []); blocos.get(b).push(t); }
    const faz = [];
    for (const [b, ts] of blocos) {
      const cs = getComputedStyle(b), bx = b.getBoundingClientRect(), ml = parseFloat(cs.marginLeft) || 0, x0 = bx.left / z - ml, col = bx.width / z + ml + (parseFloat(cs.marginRight) || 0), lim = bx.width / z + ml, ti = parseFloat(cs.textIndent) || 0;
      const paradas = (b.dataset.tabs || '').split(',').filter(Boolean).map((s) => { const m = /^(-?[\d.]+)([lcrm])([dhu]?)$/.exec(s); return m && { p: m[1] / 15, a: m[2], l: m[3] }; }).filter(Boolean);
      if (ti < 0) paradas.push({ p: ml, a: 'l', l: '' });
      paradas.sort((q, w) => q.p - w.p);
      let soma = 0, linha = null;
      ts.forEach((t, i) => {
        const r = document.createRange(); r.setStartAfter(t); if (ts[i + 1]) r.setEndBefore(ts[i + 1]); else r.setEndAfter(b.lastChild);
        const tr = t.getBoundingClientRect(), caixas = [...r.getClientRects()].filter((q) => q.width && Math.abs(q.bottom - tr.bottom) < tr.height + 4), larg = caixas.length ? (Math.max(...caixas.map((q) => q.right)) - Math.min(...caixas.map((q) => q.left))) / z : 0;
        if (linha !== null && Math.abs(tr.bottom - linha) > tr.height * 0.6) soma = 0;
        linha = tr.bottom;
        const x = tr.left / z - x0 + soma, fixo = t.dataset.p && { p: t.dataset.p[0] === 'r' ? lim : lim / 2, a: t.dataset.p[0], l: t.dataset.p[1] || '' };
        const s = fixo || paradas.find((q) => q.p > x + 1) || { p: (Math.floor((x + 1) / passo) + 1) * passo, a: 'l', l: '' }, pos = s.a === 'r' ? Math.min(s.p, Math.max(lim, col) - 0.5) : s.p;
        let w = pos - x - (s.a === 'r' ? larg : s.a === 'c' ? larg / 2 : 0);
        if (s.a === 'm') { const tx = r.toString(), v = tx.search(/[,.](?=\d*\D*$)/); w = pos - x - larg * (v < 0 ? 1 : v / tx.length); }
        w = Math.max(s.a === 'l' ? 1 : 4, w); soma += w;
        faz.push([t, w, s.l]);
      });
    }
    for (const [t, w, l] of faz) { t.style.width = `${Math.round(w * 100) / 100}px`; if (l) t.dataset.l = l; else delete t.dataset.l; }
  }

  new ResizeObserver(() => { if (!folhas.length && canvas.clientWidth) aplicarPagina(); }).observe(canvas);
  let rzT = 0;
  new ResizeObserver(() => { if (!zoomAuto || !folhas.length) return; clearTimeout(rzT); rzT = setTimeout(() => { montar(); atualizarStatus(); }, 80); }).observe(canvas);
  page.addEventListener('load', () => { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(() => paginar()); }, true);

  function atualizarStatus() {
    const text = page.innerText || '';
    const words = (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
    status.replaceChildren(
      h('span', `${words.toLocaleString('pt-BR')} ${words === 1 ? 'palavra' : 'palavras'}`), h('span', `${text.replace(/\s/g, '').length.toLocaleString('pt-BR')} caracteres`),
      h('span', `${total} ${total === 1 ? 'página' : 'páginas'}`), h('span.of-grow'),
      select([['auto', `Ajustar (${Math.round(zoom * 100)}%)`], [0.5, '50%'], [0.75, '75%'], [1, '100%'], [1.25, '125%'], [1.5, '150%']], zoomAuto ? 'auto' : String(zoom), (v) => { zoomAuto = v === 'auto'; if (!zoomAuto) zoom = Number(v); montar(); atualizarStatus(); }, '.mini'));
  }

  // ---------------------------------------------------------------- inspetor (Formatar)
  let insTab = 'texto';
  function toggleInspector(force) {
    const on = force ?? !root.classList.contains('ins-on');
    root.classList.toggle('ins-on', on);
    toolbar.querySelectorAll('.of-big')[4].classList.toggle('on', on);
    renderInspector();
  }
  // O espaço "simples" do Word acompanha a fonte; nos documentos do Cais é a medida do CSS.
  const razao = () => (doc.est ? razaoFonte(doc.font) : 1);
  const linhas = (v) => {
    const R = razao(), ops = [[1, 'Simples'], [1.15, '1,15'], [1.4, '1,4'], [1.5, '1,5'], [2, 'Duplo']].map(([x, l]) => [String(Math.round(x * R * 1000) / 1000), l]);
    return comAtual(ops, v, /pt|px/.test(v) ? `${num(parseFloat(v))} pt` : num(parseFloat(v) / R));
  };
  const pontos = (ops, v) => comAtual(ops.map((x) => [String(x), x ? `${x} pt` : ops.length > 4 ? 'Nenhum' : '0 pt']), v, `${num(v)} pt`);
  const medidas = (nomes, v, aoMudar) => h('div.dc-medidas', ...nomes.map((n, i) => h('label', n, h('input.field', { type: 'number', step: 0.1, min: 0, value: ((v[i] / 96) * 2.54).toFixed(2), onchange: (e) => { const x = parseFloat(e.target.value); if (x >= 0) { v[i] = Math.round((x / 2.54) * 9600) / 100; aoMudar(); } } }))));
  function renderInspector() {
    if (!root.classList.contains('ins-on')) return;
    const tabs = h('div.segmented.of-tabs', ...[['texto', 'Texto'], ['documento', 'Documento']].map(([k, l]) => h(`button${insTab === k ? '.on' : ''}`, { onclick: () => { insTab = k; renderInspector(); } }, l)));
    const body = [];
    if (selImg) {
      const larg = selImg.style.width.endsWith('%') ? parseFloat(selImg.style.width) : Math.min(100, Math.round((selImg.offsetWidth / (selImg.closest('p, li, td, .wp, .dc-page').clientWidth || 600)) * 100));
      body.push(group('Imagem',
        row(h('span', 'Largura'), h('input', { type: 'range', min: 5, max: 100, value: larg || 100, oninput: (e) => { selImg.style.width = `${e.target.value}%`; selImg.style.height = 'auto'; changed(); } })),
        row(...[['', 'Na linha'], ['left', 'À esquerda'], ['right', 'À direita'], ['center', 'Centro']].map(([v, l]) => h('button.btn.small', { onclick: () => {
          selImg.style.position = ''; selImg.style.float = v === 'left' || v === 'right' ? v : ''; selImg.style.display = v === 'center' ? 'block' : ''; selImg.style.margin = v === 'center' ? '8px auto' : v ? (v === 'left' ? '4px 14px 8px 0' : '4px 0 8px 14px') : ''; agrupar(); changed();
        } }, l))),
        row(h('button.btn.small', { onclick: () => { selImg.remove(); selImg = null; changed(); renderInspector(); } }, 'Apagar imagem'))));
    }
    const cell = noSel()?.closest('td, th');
    if (cell) body.push(group('Tabela', row(
      h('button.btn.small', { onclick: () => tabela(cell, 'row') }, '+ Linha'), h('button.btn.small', { onclick: () => tabela(cell, 'col') }, '+ Coluna'),
      h('button.btn.small', { onclick: () => tabela(cell, 'delrow') }, '− Linha'), h('button.btn.small', { onclick: () => tabela(cell, 'delcol') }, '− Coluna')),
    row(cell.closest('table').matches('.wt') ? null : h('button.btn.small', { onclick: () => tabela(cell, 'head') }, 'Cabeçalho'), h('button.btn.small', { onclick: () => tabela(cell, 'del') }, 'Apagar tabela'))));
    if (insTab === 'texto') {
      const b = blockAt();
      const cs = b ? getComputedStyle(b) : null, lh = b?.style.lineHeight || String(doc.line), sa = b?.style.marginBottom ? String(parseFloat(b.style.marginBottom)) : String(doc.after), ti = b?.style.textIndent && parseFloat(b.style.textIndent) ? b.style.textIndent : '0';
      body.push(
        group('Estilo de parágrafo', select(STYLES, b && STYLES.some(([v]) => v === b.tagName.toLowerCase()) ? b.tagName.toLowerCase() : 'p', estilar)),
        group('Espaçamento entre linhas', select(linhas(lh), lh, (v) => { blocksInSel().forEach((x) => { x.style.lineHeight = v; }); changed(); })),
        group('Espaço depois do parágrafo', select(pontos([0, 4, 8, 12, 18, 24], sa), sa, (v) => { blocksInSel().forEach((x) => { x.style.marginBottom = `${v}pt`; }); changed(); })),
        group('Recuo da primeira linha', select(comAtual([['0', 'Nenhum'], ['1.25cm', '1,25 cm (ABNT)'], ['2cm', '2 cm']], ti, `${num((parseFloat(ti) / 72) * 2.54)} cm`), ti, (v) => { blocksInSel().forEach((x) => { x.style.textIndent = v === '0' && !doc.est ? '' : v; }); changed(); })),
        group('Cor de fundo do parágrafo', row(colorInput(cs && cs.backgroundColor !== 'rgba(0, 0, 0, 0)' ? rgbHex(cs.backgroundColor) : '#ffffff', (v) => { blocksInSel().forEach((x) => { x.style.background = v; x.style.padding = '4px 8px'; x.style.borderRadius = '4px'; }); changed(); }),
          h('button.btn.small', { onclick: () => { blocksInSel().forEach((x) => { x.style.background = ''; x.style.padding = ''; x.style.borderRadius = ''; }); changed(); } }, 'Sem cor'))),
        group('Limpar', h('button.btn.small', { onclick: () => { cmd('removeFormat'); } }, 'Remover formatação da seleção')));
    } else {
      const set = (k) => (v) => {
        if (k === 'page' && v === PROPRIO) { const t = [...papel()].sort((a, b) => a - b); doc.tam = t; doc.tamDe = PROPRIO; }
        if (k === 'margins' && v === PROPRIO) { doc.mar = [...margens()]; doc.marDe = PROPRIO; }
        doc[k] = ['size', 'line', 'after'].includes(k) ? Number(v) : v; aplicarPagina(); changed(); renderInspector();
      };
      const refaz = () => { aplicarPagina(); changed(); };
      body.push(
        group('Tamanho do papel', select([...Object.keys(PAGES), PROPRIO], doc.page, set('page')), doc.page === PROPRIO ? medidas(['Largura', 'Altura'], doc.tam, refaz) : null),
        group('Orientação', h('div.segmented', ...['retrato', 'paisagem'].map((o) => h(`button${doc.orient === o ? '.on' : ''}`, { onclick: () => { set('orient')(o); } }, o[0].toUpperCase() + o.slice(1))))),
        group('Margens', select([...Object.keys(MARGINS).map((k) => [k, { Normal: 'Normal (2,5 cm)', Estreita: 'Estreita (1,27 cm)', Larga: 'Larga (2,5 × 3,8 cm)', ABNT: 'ABNT (3 e 2 cm)' }[k]]), PROPRIO], doc.margins, set('margins')), doc.margins === PROPRIO ? medidas(['Acima', 'Direita', 'Abaixo', 'Esquerda'], doc.mar, refaz) : null),
        group('Texto do corpo', row(select(comAtual(FONTES, doc.font, fontLabel(doc.font)), doc.font, set('font')), select(comAtual(SIZES.map((s) => [String(s), `${s} pt`]), doc.size, `${num(doc.size)} pt`), String(doc.size), set('size')))),
        group('Espaçamento padrão', row(select(linhas(String(doc.line)), String(doc.line), set('line')), select(pontos([0, 4, 8, 12], doc.after), String(doc.after), set('after')))),
        group('Cabeçalho e rodapé', ...painelFaixas()));
    }
    inspector.replaceChildren(tabs, ...body);
  }
  const rgbHex = (rgb) => { const m = rgb.match(/\d+/g); return m ? `#${m.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, '0')).join('')}` : '#ffffff'; };

  // ---------------------------------------------------------------- cabeçalho e rodapé
  function painelFaixas() {
    if (!doc.est && !doc.headerHTML && !doc.footerHTML) return [
      h('input.field', { placeholder: 'Cabeçalho', value: doc.header, oninput: (e) => { doc.header = e.target.value; montar(); changed(); } }),
      h('input.field', { placeholder: 'Rodapé', value: doc.footer, oninput: (e) => { doc.footer = e.target.value; montar(); changed(); } }),
      h('label.of-check', h('input', { type: 'checkbox', checked: doc.pageNumbers, onchange: (e) => { doc.pageNumbers = e.target.checked; changed(); } }), 'Numerar páginas no Word')];
    const linha = (tipo, campo, rotulo) => row(h('span', rotulo), h('button.btn.small', { onclick: () => editarFaixa(tipo) }, doc[campo] ? 'Editar' : 'Criar'), doc[campo] ? h('button.btn.small', { onclick: () => { for (const c of [doc, doc.capa, doc.par]) if (c) c[campo] = ''; refazFaixas(); } }, 'Remover') : null);
    return [linha('cab', 'headerHTML', 'Cabeçalho'), linha('rod', 'footerHTML', 'Rodapé'),
      h('label.of-check', h('input', { type: 'checkbox', checked: doc.pageNumbers, onchange: (e) => { numerarPaginas(e.target.checked); } }), 'Numerar páginas'),
      h('div.of-muted', 'Dois cliques na margem de cima ou de baixo da página também abrem a edição.')];
  }
  function numerarPaginas(sim) {
    doc.pageNumbers = sim;
    if (sim) doc.footerHTML = `${doc.footerHTML || ''}<p style="text-align:right;margin:0;text-indent:0"><span class="wpg" data-f="PAGE">1</span></p>`;
    else for (const c of [doc, doc.capa, doc.par]) for (const k of ['headerHTML', 'footerHTML']) if (c?.[k]) { const t = h('div', { html: c[k] }); t.querySelectorAll('.wpg[data-f="PAGE"]').forEach((e) => e.remove()); c[k] = t.innerHTML; }
    refazFaixas();
  }
  function refazFaixas() { alturas.clear(); montar(); changed(); renderInspector(); }
  function editarFaixa(tipo, k) {
    const c = canvas.getBoundingClientRect(), s = sheet.getBoundingClientRect(), campo = tipo === 'cab' ? 'headerHTML' : 'footerHTML';
    k ??= Math.min(total - 1, naFolha((c.top + c.height * (tipo === 'cab' ? 0.3 : 0.7) - s.top) / (s.width / sheet.offsetWidth)));
    const f = folhas[k], alvo = [doc.capa, doc.par, ...(doc.secs || []).flatMap((x) => [x.cab, x.cab?.capa, x.cab?.par])].includes(f.c) && f.c ? f.c : doc;
    if (alvo === doc && !doc.headerHTML && !doc.footerHTML) Object.assign(doc, { headerHTML: f.c.headerHTML, footerHTML: f.c.footerHTML, header: '', footer: '' });
    let e = fundo.children[k].querySelector(`.dc-hf.${tipo}`);
    if (!e) { e = faixa(tipo, f, '<p><br></p>'); fundo.children[k].append(e); }
    e.contentEditable = 'true'; e.classList.add('editando'); root.classList.add('dc-faixa'); e.focus(); e.scrollIntoView({ block: tipo === 'cab' ? 'start' : 'end' });
    const antes = e.innerHTML;
    e.addEventListener('keydown', (x) => { x.stopPropagation(); if (x.key === 'Escape') e.blur(); });
    e.addEventListener('blur', () => {
      root.classList.remove('dc-faixa');
      if (e.innerHTML !== antes) { alvo[campo] = pesado(e.textContent.trim() || e.querySelector('img, table, .ws') ? e.innerHTML : ''); refazFaixas(); } else montar();
    }, { once: true });
  }
  page.addEventListener('dblclick', (e) => {
    const s = sheet.getBoundingClientRect(), y = (e.clientY - s.top) / (s.width / sheet.offsetWidth), k = Math.min(total - 1, naFolha(y));
    if (y < ini(k) - 6) editarFaixa('cab', k); else if (y > fim(k) + 6) editarFaixa('rod', k);
  });

  // ---------------------------------------------------------------- inserir
  function menuTabela(btn) {
    const sizes = [[2, 2], [3, 3], [4, 3], [5, 4], [3, 6]];
    menuEm(btn, sizes.map(([c, r]) => ({ label: `${c} colunas × ${r} linhas`, action: () => {
      const head = `<tr>${'<th>Título</th>'.repeat(c)}</tr>`;
      const body = `<tr>${'<td><br></td>'.repeat(c)}</tr>`.repeat(r - 1);
      restore(); document.execCommand('insertHTML', false, `<table><tbody>${head}${body}</tbody></table><p><br></p>`); changed();
    } })));
  }
  /** Célula nova: igual à de referência (no Word, com a mesma borda, fundo e parágrafo), só que vazia. */
  function celulaVazia(c) {
    if (!c?.closest('.wt')) return h(c?.tagName === 'TH' ? 'th' : 'td', { html: '<br>' });
    const n = c.cloneNode(false), p = c.querySelector('p, li, h1, h2, h3, h4, h5, h6, .wp')?.cloneNode(false);
    n.removeAttribute('rowspan');
    if (p && p.tagName !== 'LI') { p.innerHTML = '<br>'; n.append(p); } else n.innerHTML = '<p><br></p>';
    return n;
  }
  function tabela(cell, op) {
    page.querySelectorAll('.dc-esp').forEach((x) => x.remove());
    const tr = cell.parentNode, table = cell.closest('table'), idx = [...tr.children].indexOf(cell), cols = table.querySelectorAll(':scope > colgroup > col'), ajusta = (f) => { const l = [...table.querySelectorAll(':scope > colgroup > col')]; if (l.length) { const t = [...cols].reduce((s, c) => s + parseFloat(c.style.width), 0); f(); const n = [...table.querySelectorAll(':scope > colgroup > col')], u = n.reduce((s, c) => s + parseFloat(c.style.width), 0); n.forEach((c) => { c.style.width = `${Math.round((parseFloat(c.style.width) * t / u) * 100) / 100}pt`; }); } };
    if (op === 'row') {
      const n = tr.cloneNode(false), r = tr.rowIndex; n.append(...[...tr.cells].map((c) => (table.matches('.wt') ? celulaVazia(c) : h('td', { html: '<br>' })))); n.removeAttribute('data-th');
      [...table.rows].slice(0, r + 1).forEach((x) => [...x.cells].forEach((c) => { if (c.rowSpan > 1 && x.rowIndex + c.rowSpan - 1 >= r) { if (x === tr) n.cells[c.cellIndex]?.setAttribute('data-x', '1'); c.rowSpan += 1; } }));
      n.querySelectorAll('[data-x]').forEach((c) => c.remove());
      tr.after(n);
    }
    if (op === 'col') { table.querySelectorAll('tr').forEach((r) => { const ref = r.children[idx], t = celulaVazia(ref || r.lastElementChild); t.removeAttribute('colspan'); if (ref?.rowSpan > 1) t.rowSpan = ref.rowSpan; ref ? ref.after(t) : r.append(t); }); ajusta(() => cols[idx]?.after(cols[idx].cloneNode())); }
    if (op === 'delrow') { tr.remove(); if (!table.querySelector('tr')) table.remove(); }
    if (op === 'delcol') { table.querySelectorAll('tr').forEach((r) => r.children[idx]?.remove()); ajusta(() => { if (cols.length > 1) cols[idx]?.remove(); }); if (!table.querySelector('td,th')) table.remove(); }
    if (op === 'head') { const first = table.querySelector('tr'); [...first.children].forEach((c) => { const t = h(c.tagName === 'TH' ? 'td' : 'th'); t.append(...c.childNodes); c.replaceWith(t); }); }
    if (op === 'del') table.remove();
    changed(); renderInspector();
  }
  async function inserirImagem() {
    const [f] = await pickFiles({ multiple: false, accept: 'image/*' });
    if (!f) return;
    const src = await dataURL(f);
    restore(); document.execCommand('insertHTML', false, `<img src="${src}" alt="${escHTML(f.name)}" style="width:60%">`); changed();
  }
  async function inserirLink() {
    const onde = savedRange?.cloneRange();
    let url = await dialogo({ titulo: 'Inserir Link', texto: 'Endereço da página ou e-mail:', icone: appIcon('documentos'), campo: { dica: 'https://' }, botoes: [{ label: 'Cancelar', valor: null }, { label: 'Inserir', valor: true, padrao: true }] });
    if (!url) return;
    if (!/^[a-z]+:/i.test(url)) url = (/^[^/\s]+@[^/\s]+$/.test(url) ? 'mailto:' : 'https://') + url;
    if (!/^(https?:|mailto:)/i.test(url)) return;
    savedRange = onde || savedRange; restore();
    if (getSelection().isCollapsed) document.execCommand('insertHTML', false, `<a href="${escHTML(url)}">${escHTML(url)}</a>`); else document.execCommand('createLink', false, url);
    changed();
  }
  page.addEventListener('click', (e) => {
    page.querySelectorAll('img.sel').forEach((i) => i.classList.remove('sel'));
    selImg = e.target.tagName === 'IMG' ? e.target : null;
    selImg?.classList.add('sel');
    if (selImg) toggleInspector(true); else renderInspector();
    const a = e.target.closest('a');
    if (!a || !(e.metaKey || e.ctrlKey)) return;
    const alvo = a.getAttribute('href') || '';
    if (alvo.startsWith('#nota-')) page.querySelector(`.wnota[data-fn="${CSS.escape(alvo.slice(6))}"]`)?.scrollIntoView({ block: 'center' });
    else if (alvo.startsWith('#')) page.querySelector(`[data-bm~="${CSS.escape(alvo.slice(1))}"]`)?.scrollIntoView({ block: 'start' });
    else window.open(a.href, '_blank', 'noopener');
  });
  page.addEventListener('input', () => {
    semRecuoDeLista(); renumerar();
    const b = doc.est && noSel()?.closest('p, li, .wp, h1, h2, h3, h4, h5, h6');
    if (b?.querySelector('.wtab')) tabular(b);
    changed();
  });
  page.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const li = noSel()?.closest('li');
      if (li?.dataset.num) { nivelar(li, e.shiftKey ? -1 : 1); renumerar(); changed(); } else if (li) document.execCommand(e.shiftKey ? 'outdent' : 'indent');
      else if (doc.est) { document.execCommand('insertHTML', false, '<span class="wtab">\t</span>​'); tabular(noSel()?.closest('p, .wp, h1, h2, h3, h4, h5, h6') || page); } else document.execCommand('insertText', false, ' ');
    }
    if ((e.key === 'Backspace' || e.key === 'Delete') && selImg) { e.preventDefault(); selImg.remove(); selImg = null; changed(); }
  });
  // Colar de fora: limpa o HTML antes de entrar no documento.
  page.addEventListener('paste', (e) => {
    const html = e.clipboardData?.getData('text/html');
    if (!html) return;
    e.preventDefault();
    const limpo = limparHTML(html.replace(/<!--[^]*?-->/g, ''));
    document.execCommand('insertHTML', false, doc.est ? limpo.replace(/\s*\n\s*/g, ' ').replace(/> +</g, '><').trim() : limpo);
  });

  // ---------------------------------------------------------------- buscar e substituir
  const fIn = h('input.field', { placeholder: 'Buscar', type: 'search' }), rIn = h('input.field', { placeholder: 'Substituir por' });
  const fCount = h('span.dc-count');
  findBar.append(fIn, h('button.btn', { onclick: () => achar() }, 'Próximo'), rIn, h('button.btn', { onclick: () => substituir() }, 'Substituir'), h('button.btn', { onclick: () => substituir(true) }, 'Substituir tudo'), fCount, h('button.of-btn', { html: '✕', title: 'Fechar', onclick: () => toggleFind(false) }));
  function toggleFind(on = !root.classList.contains('find-on')) { root.classList.toggle('find-on', on); if (on) { fIn.focus(); fIn.select(); } }
  fIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); achar(); } if (e.key === 'Escape') toggleFind(false); });
  fIn.addEventListener('input', () => { const q = fIn.value.toLowerCase(); fCount.textContent = q ? `${(page.innerText.toLowerCase().split(q).length - 1)} encontrados` : ''; });
  function nodes() { const w = document.createTreeWalker(page, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('.dc-esp') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT)); const out = []; let n; while ((n = w.nextNode())) out.push(n); return out; }
  function achar() {
    const q = fIn.value.toLowerCase(); if (!q) return false;
    const list = nodes(); const s = getSelection();
    let startNode = s.rangeCount && inPage(s.focusNode) ? s.focusNode : null, startOff = startNode ? s.getRangeAt(0).endOffset : 0;
    let si = startNode ? list.indexOf(startNode) : 0; if (si < 0) { si = 0; startOff = 0; }
    for (let k = 0; k <= list.length; k++) {
      const i = (si + k) % list.length, n = list[i];
      const from = k === 0 ? startOff : 0;
      const at = n.data.toLowerCase().indexOf(q, from);
      if (at >= 0) {
        const r = document.createRange(); r.setStart(n, at); r.setEnd(n, at + q.length);
        s.removeAllRanges(); s.addRange(r); savedRange = r.cloneRange();
        n.parentElement.scrollIntoView({ block: 'center' });
        return true;
      }
    }
    return false;
  }
  function substituir(todos = false) {
    const q = fIn.value; if (!q) return;
    if (todos) {
      let n = 0;
      for (const t of nodes()) { const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); if (re.test(t.data)) { t.data = t.data.replace(re, () => { n++; return rIn.value; }); } }
      fCount.textContent = `${n} substituídos`; changed(); return;
    }
    const s = getSelection();
    if (!s.isCollapsed && s.toString().toLowerCase() === q.toLowerCase() && inPage(s.anchorNode)) { page.focus(); document.execCommand('insertText', false, rIn.value); changed(); }
    achar();
  }

  // ---------------------------------------------------------------- arquivos
  function mostrar(html) {
    soltas.clear(); total = 1; mapa = [0]; selImg = null; savedRange = null;
    page.innerHTML = html; aplicarPagina();
    if (page.querySelector('[style*="float"]')) { agrupar(); feito = 0; dividirAosPoucos(); }
    page.querySelectorAll('.wsem, .wfn, .wpg, .ws > svg').forEach((e) => e.setAttribute('contenteditable', 'false'));
    document.fonts?.ready.then(() => { if (page.isConnected && doc.est) aplicarPagina(); });
  }
  async function abrir(p) {
    const node = await vfs.get(p);
    if (!node) return;
    const e = extOf(p).toLowerCase(), caminho = p;
    let novo;
    root.classList.add('dc-abrindo');
    try {
      if (e === 'cdoc') novo = { ...novoDoc(), ...JSON.parse(await node.blob.text()) };
      else if (['docx', 'docm', 'dotx'].includes(e)) { novo = docDoWord(await lerDocx(await node.blob.arrayBuffer())); p = null; }
      else if (e === 'html' || e === 'htm') { novo = novoDoc(await node.blob.text()); p = null; }
      else { // texto puro / markdown
        const t = await node.blob.text();
        novo = novoDoc(t.split(/\n{2,}/).map((par) => `<p>${escHTML(par).replace(/\n/g, '<br>')}</p>`).join('') || '<p><br></p>'); p = null;
      }
    } catch (err) { root.classList.remove('dc-abrindo'); notify('Documentos', `Não foi possível abrir: ${err.message}`, 'documentos'); return; }
    doc = novo;
    for (const c of [doc, doc.capa, doc.par, ...(doc.secs || []).flatMap((x) => [x.cab, x.cab?.capa, x.cab?.par])]) for (const k of ['headerHTML', 'footerHTML']) if (c?.[k]) c[k] = limparHTML(c[k]);
    mostrar(limparHTML(doc.html));
    root.classList.remove('dc-abrindo');
    if (doc.word && !doc.word.h) doc.word.h = assinaturas(page, doc);
    if (doc.avisos?.length) notify('Documentos', `${doc.avisos.map((a) => ({ imagem: 'Imagem em formato do Windows' }[a] || a)).join(', ')}: aqui aparece como uma caixa, mas continua no arquivo ao exportar para o Word.`, 'documentos');
    delete doc.avisos;
    if (!p) sugestao = semExt(node.path);
    file = p; origem = p ? null : caminho; dirty = false; setTitle(); syncToolbar();
  }
  /** HTML do texto sem o que é só da tela (linhas de espaço entre folhas, imagem selecionada). */
  function conteudo() {
    const c = page.cloneNode(true);
    c.querySelectorAll('.dc-esp').forEach((x) => x.remove());
    c.querySelectorAll(SO_TELA).forEach(semVar);
    c.querySelectorAll('img.sel').forEach((i) => { i.classList.remove('sel'); if (!i.classList.length) i.removeAttribute('class'); });
    return c.innerHTML;
  }
  async function salvar(como = false) {
    const p = await destinoSalvar({ como, file, origem, nome: nome(), programa: 'Word', win, formatos: [['cdoc', 'Documento do Cais (.cdoc)'], ['docx', 'Word (.docx)']] });
    if (!p) return;
    try {
      doc.html = conteudo();
      await vfs.writeFile(p, extOf(p).toLowerCase() === 'docx' ? await docx() : new Blob([JSON.stringify(doc)], { type: 'application/x-cais-doc' }));
    } catch (err) { notify('Documentos', `Não foi possível salvar: ${err.message}`, 'documentos'); return; }
    file = p; dirty = false; setTitle();
  }

  // ---------------------------------------------------------------- imprimir e exportar
  const classes = () => `dc-page${doc.est ? ' dcw' : ''}`;
  /** Texto corrido, sem folhas: página da web e impressão em navegadores que não aceitam tamanho de folha. */
  const htmlCompleto = () => {
    const [w, alt] = papel(), m = margens().map(mm), c = cabecalho(), d = doc.est ? ' dcw' : '';
    return `<style>@page{size:${mm(w)} ${mm(alt)};margin:${m.join(' ')}}body{margin:0}@media screen{body{max-width:${mm(w - margens()[1] - margens()[3])};margin:24px auto;padding:0 16px}}${docCSS(doc)}.dc-hf{font-size:9pt}</style>
      ${c.headerHTML ? `<header class="dc-hf${d}">${c.headerHTML}</header>` : ''}<div class="${classes()}">${conteudo()}</div>${c.footerHTML ? `<footer class="dc-hf${d}">${c.footerHTML}</footer>` : ''}`;
  };
  /** Separa um bloco no ponto em que ele passa para a folha seguinte: [parte que fica, parte que vai]. */
  function cortar(el, limite) {
    const z = sheet.getBoundingClientRect().width / sheet.offsetWidth, y0 = sheet.getBoundingClientRect().top, r = document.createRange(), passa = (q) => q && (q.top + q.height / 2 - y0) / z > limite;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, (n) => (n.nodeType === 3 ? NodeFilter.FILTER_ACCEPT : n.matches('.dc-esp') ? NodeFilter.FILTER_REJECT : n.matches('img, .ws, .wsem, br, table') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP));
    let ponto = null;
    for (let n = w.nextNode(); n && !ponto; n = w.nextNode()) {
      if (n.nodeType === 1) { if (passa(n.getBoundingClientRect())) ponto = [n.parentNode, [...n.parentNode.childNodes].indexOf(n)]; continue; }
      r.selectNodeContents(n);
      if (![...r.getClientRects()].some(passa)) continue;
      let a = 0, b = n.length - 1;
      while (a < b) { const m = (a + b) >> 1; r.setStart(n, m); r.setEnd(n, m + 1); if (passa([...r.getClientRects()].at(-1))) b = m; else a = m + 1; }
      ponto = [n, a];
    }
    if (!ponto) return null;
    r.setStart(el, 0); r.setEnd(...ponto);
    const A = el.cloneNode(false), B = el.cloneNode(false);
    A.append(r.cloneContents());
    if (!A.textContent.trim() && !A.querySelector('img, .ws, table')) return [null, el.cloneNode(true)];
    r.setStart(...ponto); r.setEnd(el, el.childNodes.length); B.append(r.cloneContents());
    // A parte que segue não repete número, recuo nem espaço; a que fica mantém a última linha esticada.
    const meio = ponto[0].nodeType === 3 ? ponto[0].parentElement.closest('p, li, h1, h2, h3, h4, h5, h6, .wp, blockquote, pre') : null;
    for (let a = A, b = B, o = el; a && b && o; a = a.lastElementChild, b = b.firstElementChild, o = [...o.children].find((x) => x.contains(ponto[0]) || x === ponto[0])) {
      if (!/^(P|LI|H\d|UL|OL|DIV|BLOCKQUOTE|PRE)$/.test(a.tagName)) break;
      a.style.marginBottom = 0; a.style.paddingBottom = 0;
      if (a.tagName === 'OL') b.start = (o.start || 1) + a.children.length - (meio && meio.parentElement === o ? 1 : 0);
      if (meio && (o === meio || o.contains(meio)) && a.textContent) { if (o === meio || o.tagName === 'LI') { b.removeAttribute('data-n'); b.style.textIndent = 0; b.style.paddingTop = 0; b.style.marginTop = 0; if (b.tagName === 'LI') b.style.listStyle = 'none'; if (getComputedStyle(o).textAlign === 'justify') a.style.textAlignLast = 'justify'; } }
    }
    return [A, B];
  }
  /** As folhas como estão na tela, cada uma com o próprio cabeçalho e rodapé. */
  function folhasHTML() {
    dividir();
    const P = folhas.slice(0, total).map(() => []), poe = (k, e, r) => {
      if (!P[k]) return;
      for (const q of [e, ...e.querySelectorAll(SO_TELA)]) semVar(q);
      e.classList.remove('sel'); e.querySelectorAll('.sel').forEach((x) => x.classList.remove('sel'));
      if (!P[k].length && r) { if (r.t < ini(k) - 1) { e.style.marginTop = 0; e.style.paddingTop = 0; } else if (r.t > ini(k) + 1) e.style.marginTop = `${r.t - ini(k)}px`; }
      P[k].push(e.outerHTML);
    };
    const anda = (pai) => {
      for (const e of pai.children) {
        if (e.matches('hr.pb, .dc-esp')) continue;
        if (e.matches('.wsec')) { anda(e); continue; }
        const r = rel(e);
        let k = folhas.findIndex((f, i) => r.t < fim(i) - 1 && r.b > ini(i) + 1);
        if (k < 0) k = naFolha(r.t);
        if (e.tagName === 'TABLE') {
          const partes = [[]];
          for (const x of e.rows) if (x.matches('.dc-esp') && !x.matches('[data-th]') && x.cells.length === 1 && !x.textContent) partes.push([]); else partes.at(-1).push(x);
          partes.forEach((L, i) => { const t = e.cloneNode(false), g = e.querySelector(':scope > colgroup'), b = document.createElement('tbody'); if (g) t.append(g.cloneNode(true)); b.append(...L.map((x) => x.cloneNode(true))); t.append(b); if (i) t.style.marginTop = 0; if (i < partes.length - 1) t.style.marginBottom = 0; poe(k + i, t, i ? null : r); });
          continue;
        }
        let resto = e.cloneNode(true), viva = e;
        for (; folhas[k + 1] && r.b > fim(k) + 2; k++) {
          const c = cortar(viva, fim(k) + 1);
          if (!c) break;
          if (c[0]) poe(k, c[0], resto.dataset.meio ? null : r);
          resto = c[1]; resto.dataset.meio = 1;
          if (r.b <= fim(k + 1) + 2) { k++; break; }
          // Bloco que ocupa três folhas ou mais: corta de novo a partir do original.
          const d = cortar(viva, fim(k + 1) + 1);
          if (!d) { k++; break; }
          const prim = c[1], ult = d[1], n = prim.textContent.length - ult.textContent.length;
          const w = document.createTreeWalker(prim, NodeFilter.SHOW_TEXT); let x = w.nextNode(), falta = n;
          while (x && x.length < falta) { falta -= x.length; x = w.nextNode(); }
          if (x) { const q = document.createRange(); q.setStart(x, falta); q.setEnd(prim, prim.childNodes.length); q.deleteContents(); }
          poe(k + 1, prim, null); resto = ult; resto.dataset.meio = 1;
          if (r.b <= fim(k + 2 < folhas.length ? k + 2 : k + 1) + 2) { k += 2; break; }
          k++;
        }
        poe(k, resto, resto.dataset.meio ? null : r);
      }
    };
    anda(page);
    const tipos = new Map();
    const corpo = folhas.slice(0, total).map((f, k) => {
      const t = `${f.w}x${f.h}`; if (!tipos.has(t)) tipos.set(t, `f${tipos.size}`);
      const cab = f.c.headerHTML ? numerar(faixa('cab', f, f.c.headerHTML), f).outerHTML : '', rod = f.c.footerHTML ? numerar(faixa('rod', f, f.c.footerHTML), f).outerHTML : '';
      return `<section class="folha" style="page:${tipos.get(t)};width:${f.w}px;height:${f.h - 0.5}px;padding:${f.t}px ${f.r}px 0 ${f.l}px">${cab}${rod}<div class="${classes()}">${P[k].join('')}</div></section>`;
    }).join('');
    const tam = [...tipos].map(([t, n]) => { const [w, a] = t.split('x'); return `@page ${n}{size:${mm(w)} ${mm(a)};margin:0}`; }), [w0, a0] = [folhas[0].w, folhas[0].h];
    return `<style>@page{size:${mm(w0)} ${mm(a0)};margin:0}${tam.join('')}html,body{margin:0;padding:0}${docCSS(doc)}
      .folha{position:relative;box-sizing:border-box;overflow:hidden;isolation:isolate;break-after:page;-webkit-print-color-adjust:exact;print-color-adjust:exact}.folha:last-child{break-after:auto}
      .folha>.dc-page{position:relative}.dc-hf{position:absolute;left:0;top:0;width:100%;box-sizing:border-box;z-index:-1}.dc-hf.rod{display:flex;flex-direction:column;justify-content:flex-end}</style>${corpo}`;
  }
  async function imprimir() {
    const v = /Version\/([\d.]+).*Safari/.exec(navigator.userAgent)?.[1] || /(?:iPhone|iPad).* OS (\d+_\d+)/.exec(navigator.userAgent)?.[1].replace('_', '.');
    const html = v && parseFloat(v) < 18.2 ? htmlCompleto() : folhasHTML();
    const f = h('iframe', { style: { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' } });
    document.body.append(f);
    const d = f.contentDocument, pronto = new Promise((ok) => { f.addEventListener('load', ok, { once: true }); setTimeout(ok, 8000); });
    d.open(); d.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escHTML(nome())}</title><link rel="stylesheet" href="${new URL('css/fontes.css', document.baseURI)}"></head><body>${html}</body></html>`); d.close();
    await pronto; await d.fonts?.ready;
    try { f.contentWindow.focus(); f.contentWindow.print(); } finally { setTimeout(() => f.remove(), 60_000); }
  }
  const docx = () => { dividir(); return gravarDocx({ page, doc, titulo: nome(), papel: papel(), margens: margens() }); };
  async function exportarWord() {
    notify('Documentos', 'Gerando o arquivo do Word…', 'documentos');
    await entregar(await docx(), `${nome()}.docx`);
  }
  /** Texto simples, com os números e marcadores das listas. */
  function texto() {
    const c = h(`div.${classes().replace(' ', '.')}`, { html: conteudo(), style: { position: 'fixed', left: '-9999px', width: '800px' } });
    c.querySelectorAll('[data-n]').forEach((e) => { if (e.dataset.n) e.prepend(`${e.dataset.n} `); });
    root.append(c);
    const t = c.innerText; c.remove();
    return t;
  }
  function menuExportar(btn) {
    menuEm(btn, [
      { label: 'PDF…', action: imprimir },
      { label: 'Word (.docx)', action: () => exportarWord().catch((e) => { console.error(e); notify('Documentos', `Falhou: ${e.message}`, 'documentos'); }) },
      { label: 'Página da web (.html)', action: () => entregar(new Blob([`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escHTML(nome())}</title></head><body>${htmlCompleto()}</body></html>`], { type: 'text/html' }), `${nome()}.html`) },
      { label: 'Texto simples (.txt)', action: () => entregar(new Blob([texto()], { type: 'text/plain' }), `${nome()}.txt`) },
      { sep: true },
      { label: 'Imprimir…', action: imprimir },
    ]);
  }
  win.data = { save: salvar, exportar: () => menuExportar(toolbar.lastElementChild), abrir, print: imprimir, folhas: folhasHTML, docx, find: () => toggleFind(true), inspector: () => toggleInspector() };
  root.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey || e.altKey;
    if (mod && e.code === 'KeyS') { e.preventDefault(); salvar(e.shiftKey); }
    if (mod && e.code === 'KeyO') { e.preventDefault(); painelAbrir('documentos', ABRE); }
    if (mod && e.code === 'KeyF') { e.preventDefault(); toggleFind(true); }
    if (mod && e.code === 'KeyP') { e.preventDefault(); imprimir(); }
  });
  const acabou = () => { document.removeEventListener('selectionchange', onSel); clearTimeout(pausa); leves.forEach((u) => URL.revokeObjectURL(u)); };
  win.opts.onClose = acabou;

  // ---------------------------------------------------------------- começo
  document.execCommand('defaultParagraphSeparator', false, 'p');
  if (!compact()) toggleInspector(true);
  if (path) { aplicarPagina(); abrir(path); }
  else if (modelo) { doc = novoDoc(MODELOS.find((m) => m.nome === modelo)?.html); mostrar(doc.html); }
  else {
    mostrar(doc.html);
    galeria(win, {
      titulo: 'Escolha um modelo',
      modelos: MODELOS.map((m) => ({ ...m, preview: `<div class="of-mini-doc">${m.html}</div>` })),
      abrir: () => painelAbrir('documentos', ABRE, win),
    }).then((m) => { if (m) { doc = novoDoc(m.html); mostrar(doc.html); } setTimeout(() => { page.focus(); }, 30); });
  }
  return win;
}, menus: (win) => ({
  Arquivo: [
    { label: 'Novo', shortcut: '⌥N', action: () => launch('documentos') },
    { label: 'Abrir…', shortcut: '⌥O', action: () => painelAbrir('documentos', ABRE) },
    { sep: true },
    { label: 'Salvar', shortcut: '⌥S', disabled: !win, action: () => win.data.save() },
    { label: 'Salvar como…', shortcut: '⇧⌥S', disabled: !win, action: () => win.data.save(true) },
    { label: 'Exportar para', disabled: !win, action: () => win.data.exportar() },
    { sep: true },
    { label: 'Imprimir…', shortcut: '⌥P', disabled: !win, action: () => win.data.print() },
    { sep: true },
    { label: 'Fechar Janela', shortcut: '⌥W', disabled: !win, action: () => wm.close(win) },
  ],
  Formatar: [
    { label: 'Mostrar/ocultar Formatar', disabled: !win, action: () => win.data.inspector() },
    { label: 'Buscar e substituir…', shortcut: '⌥F', disabled: !win, action: () => win.data.find() },
  ],
}) });
