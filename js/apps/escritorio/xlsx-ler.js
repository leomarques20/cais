// Lê .xlsx direto do XML do arquivo: valores, fórmulas, estilos, mesclagens, tamanhos, regras, tabelas, validações, imagens e gráficos.
// As células são lidas por varredura de texto (e não com uma árvore XML), para abrir planilhas com dezenas de milhares de linhas.
import { interna, soEstilo, VAZIO, INDEXADAS, TEMA_PADRAO, INTERNOS, tom, mistura, fonteCSS, tipoDe } from './planilha-formato.js';
import { fromExcel, shiftFormula, colIndex, parseAddr, erroDe, toSerial } from './formulas.js';
import { novaAba, fundoDe } from './planilha-modelo.js';

// ------------------------------------------------------------------ XML e pacote
const filho = (el, ...caminho) => { for (const n of caminho) { let x = el?.firstElementChild; while (x && x.localName !== n) x = x.nextElementSibling; el = x; } return el || null; };
const filhos = (el, nome) => { const o = []; for (let x = el?.firstElementChild; x; x = x.nextElementSibling) if (!nome || x.localName === nome) o.push(x); return o; };
const netos = (el, nome) => (el ? [...el.getElementsByTagNameNS('*', nome)] : []);
const at = (el, n) => el?.getAttribute(n) ?? null;
const num = (el, n, padrao) => { const v = at(el, n); return v == null || v === '' || isNaN(v) ? padrao : Number(v); };
const liga = (el, n, padrao = false) => { const v = at(el, n); return v == null ? padrao : v === '1' || v === 'true' || v === 'on'; };
const relDe = (el, nome = 'id') => [...(el?.attributes || [])].find((a) => a.localName === nome && /relationships$/.test(a.namespaceURI || ''))?.value;
const atributos = (el) => (el ? Object.fromEntries([...el.attributes].filter((a) => !a.prefix && a.name !== 'xmlns').map((a) => [a.name, a.value])) : null);

class Pacote {
  constructor(zip) { this.zip = zip; this.nomes = new Map(Object.keys(zip.files).map((n) => [n.replace(/\\/g, '/').toLowerCase(), n])); }
  arquivo(p) { return this.zip.file(this.nomes.get(p.toLowerCase()) || p); }
  async texto(p) {
    const f = this.arquivo(p); if (!f) return null;
    const u8 = await f.async('uint8array');
    return new TextDecoder(u8[0] === 0xff && u8[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(u8);
  }
  xml(txt) { const d = new DOMParser().parseFromString(txt, 'application/xml'); if (d.querySelector('parsererror')) throw new Error('o arquivo está danificado'); return d.documentElement; }
  async raiz(p) { const t = p && await this.texto(p); return t ? this.xml(t) : null; }
  /** Relações de uma parte: id → { tipo, alvo }. */
  async rels(p) {
    const k = p.lastIndexOf('/'), pasta = p.slice(0, k), m = new Map();
    for (const r of filhos(await this.raiz(`${p.slice(0, k + 1)}_rels/${p.slice(k + 1)}.rels`))) {
      const alvo = at(r, 'Target') || '', fora = at(r, 'TargetMode') === 'External';
      m.set(at(r, 'Id'), { tipo: (at(r, 'Type') || '').split('/').pop(), alvo: fora ? alvo : alvo[0] === '/' ? alvo.slice(1) : caminho(pasta, alvo), fora });
    }
    return m;
  }
}
const caminho = (pasta, alvo) => { const p = pasta ? pasta.split('/') : []; for (const x of alvo.split('/')) { if (x === '..') p.pop(); else if (x && x !== '.') p.push(x); } return p.join('/'); };
const doTipo = (rels, tipo) => [...rels.values()].filter((r) => r.tipo === tipo).map((r) => r.alvo);

// ------------------------------------------------------------------ textos
const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const semEnt = (t) => (t.includes('&') ? t.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e] ?? m)) : t);
const texto = (t) => { if (t.includes('<![CDATA[')) t = t.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (m, x) => x.replace(/&/g, '&amp;')); t = semEnt(t); if (t.includes('_x')) t = t.replace(/_x([0-9A-Fa-f]{4})_/g, (m, h) => String.fromCharCode(parseInt(h, 16))); return t.includes('\r') ? t.replace(/\r\n?/g, '\n') : t; };
const RE_T = /<(?:[\w.-]+:)?t(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:[\w.-]+:)?t>)/g, RE_RUN = /<(?:[\w.-]+:)?r(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?r>/g, RE_FON = /<(?:[\w.-]+:)?rPh\b[\s\S]*?<\/(?:[\w.-]+:)?rPh>/g;
const juntaT = (x) => { let o = ''; for (const m of x.matchAll(RE_T)) o += texto(m[1] || ''); return o; };
/** Conteúdo de <si> ou <is> → { v: texto, rt: [[quantidade de letras, estilo do trecho ou null]] }. */
function textoRico(x, fonteDe) {
  if (x.includes('rPh')) x = x.replace(RE_FON, '');
  if (!/<(?:[\w.-]+:)?r[\s>]/.test(x)) return { v: juntaT(x) };
  let v = ''; const rt = [];
  for (const m of x.matchAll(RE_RUN)) { const t = juntaT(m[1]); if (!t) continue; const p = /<(?:[\w.-]+:)?rPr[\s>][\s\S]*?<\/(?:[\w.-]+:)?rPr>/.exec(m[1]); v += t; rt.push([t.length, p ? fonteDe(p[0]) : null]); }
  return rt.some((t) => t[1]) ? { v, rt } : { v };
}

// ------------------------------------------------------------------ cores e estilos
function lerTema(xml) {
  const esq = netos(xml, 'clrScheme')[0]; if (!esq) return TEMA_PADRAO;
  const c = Object.fromEntries(filhos(esq).map((e) => { const x = e.firstElementChild, v = at(x, 'lastClr') || at(x, 'val') || ''; return [e.localName, /^[0-9a-f]{6}$/i.test(v) ? `#${v.toLowerCase()}` : null]; }));
  return ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'].map((n, i) => c[n] || TEMA_PADRAO[i]); // o Excel troca 0↔1 e 2↔3
}
function leitorDeEstilos(cores, indexadas) {
  const cor = (el) => {
    if (!el || liga(el, 'auto')) return undefined;
    const rgb = at(el, 'rgb'), t = at(el, 'theme'), i = at(el, 'indexed');
    const c = /^[0-9a-f]{6,8}$/i.test(rgb || '') ? `#${rgb.slice(-6).toLowerCase()}` : t != null ? cores[t] : i != null ? indexadas[i] : undefined;
    return c && tom(c, num(el, 'tint', 0));
  };
  // Cor de texto do tema "Texto 1" em preto é a automática: segue o tema do Cais no modo escuro.
  const corTexto = (el) => (el && (at(el, 'theme') === '1' && !num(el, 'tint', 0) && cores[1] === '#000000') ? undefined : cor(el));
  const fonte = (el) => {
    const o = {};
    for (const x of filhos(el)) {
      const v = at(x, 'val'), sim = v == null || v === '1' || v === 'true';
      switch (x.localName) {
        case 'b': if (sim) o.b = true; break;
        case 'i': if (sim) o.i = true; break;
        case 'strike': if (sim) o.tc = true; break;
        case 'u': if (v !== 'none') o.u = /double/i.test(v || '') ? 2 : 1; break;
        case 'sz': if (Number(v)) o.fs = Number(v); break;
        case 'color': { const c = corTexto(x); if (c) o.c = c; break; }
        case 'name': case 'rFont': if (v) o.ff = v; break;
        case 'vertAlign': if (v === 'superscript' || v === 'subscript') o.vs = v; break;
      }
    }
    return o;
  };
  const GRAU = { gray125: 0.125, gray0625: 0.0625, lightGray: 0.25, mediumGray: 0.5, darkGray: 0.75 };
  const fundo = (el, dxf) => {
    const p = filho(el, 'patternFill'), g = filho(el, 'gradientFill');
    if (g) {
      const st = filhos(g, 'stop').map((s) => [num(s, 'position', 0), cor(filho(s, 'color')) || '#ffffff']);
      return st.length ? { bg: st[0][1], grad: { a: num(g, 'degree', 0), p: st, ...(at(g, 'type') === 'path' ? { c: ['left', 'right', 'top', 'bottom'].map((k) => num(g, k, 0)) } : {}) } } : {};
    }
    if (!p) return {};
    const tipo = at(p, 'patternType') || (dxf ? 'solid' : 'none'), fg = cor(filho(p, 'fgColor')), bg = cor(filho(p, 'bgColor'));
    if (tipo === 'none') return {};
    if (tipo === 'solid') { const c = dxf ? bg || fg : fg || (filho(p, 'fgColor') ? '#000000' : bg); return c ? { bg: c } : {}; }
    return { bg: mistura(bg || '#ffffff', fg || '#000000', GRAU[tipo] ?? (/^light/.test(tipo) ? 0.2 : 0.45)), pad: [tipo, fg || '#000000', bg || '#ffffff'] };
  };
  const bordas = (el) => {
    const br = {};
    const lado = (n, k) => { const x = filho(el, n), e = at(x, 'style'); if (!e || e === 'none') return; const c = cor(filho(x, 'color')); br[k] = c ? [e, c] : [e]; };
    lado('left', 'l'); lado('start', 'l'); lado('right', 'r'); lado('end', 'r'); lado('top', 't'); lado('bottom', 'b'); lado('horizontal', 'h'); lado('vertical', 'v');
    if (liga(el, 'diagonalUp') || liga(el, 'diagonalDown')) { lado('diagonal', 'd'); if (br.d) br.dd = (liga(el, 'diagonalUp') ? 'u' : '') + (liga(el, 'diagonalDown') ? 'd' : ''); }
    return Object.keys(br).length ? { br } : {};
  };
  const alinha = (el) => {
    const o = {}, h = at(el, 'horizontal'), v = at(el, 'vertical'), rot = num(el, 'textRotation', 0), rec = num(el, 'indent', 0);
    if (h && h !== 'general') o.al = h;
    if (v && v !== 'bottom') o.va = v;
    if (liga(el, 'wrapText')) o.q = true;
    if (liga(el, 'shrinkToFit')) o.enc = true;
    if (rot) o.rot = rot;
    if (rec) o.rec = rec;
    return o;
  };
  return { cor, fonte, fundo, bordas, alinha };
}
function lerEstilos(raiz, cores) {
  const indexadas = INDEXADAS.slice();
  filhos(filho(raiz, 'colors', 'indexedColors')).forEach((x, i) => { const v = at(x, 'rgb'); if (v && i < 64) indexadas[i] = `#${v.slice(-6).toLowerCase()}`; });
  const L = leitorDeEstilos(cores, indexadas);
  const codigos = {};
  for (const n of filhos(filho(raiz, 'numFmts'))) codigos[at(n, 'numFmtId')] = at(n, 'formatCode');
  const formato = (id) => { const c = codigos[id]; return c != null ? (/^general$/i.test(c) ? undefined : c) : id && INTERNOS[id] ? id : undefined; };
  const fontes = filhos(filho(raiz, 'fonts'), 'font').map(L.fonte), fundos = filhos(filho(raiz, 'fills'), 'fill').map((x) => L.fundo(x)), bordas = filhos(filho(raiz, 'borders'), 'border').map(L.bordas);
  const normal = filhos(filho(raiz, 'cellStyles')).find((x) => at(x, 'builtinId') === '0');
  const padrao = fontes[num(filhos(filho(raiz, 'cellStyleXfs'))[num(normal, 'xfId', 0)], 'fontId', 0)] || fontes[0] || {};
  const fonteBase = { n: padrao.ff || 'Calibri', sz: padrao.fs || 11 };
  const semPadrao = ({ ff, fs, ...o }) => { if (ff && ff !== fonteBase.n) o.ff = ff; if (fs && fs !== fonteBase.sz) o.fs = fs; return o; };
  const xfs = filhos(filho(raiz, 'cellXfs')).map((x) => {
    const nf = formato(num(x, 'numFmtId', 0)), a = filho(x, 'alignment'), p = filho(x, 'protection');
    return interna({ ...semPadrao(fontes[num(x, 'fontId', 0)] || {}), ...fundos[num(x, 'fillId', 0)], ...bordas[num(x, 'borderId', 0)], ...(a ? L.alinha(a) : {}), ...(nf != null ? { nf } : {}), ...(p && !liga(p, 'locked', true) ? { ul: 1 } : {}) });
  });
  const dxf = (x) => {
    const o = {}, f = filho(x, 'font'), n = filho(x, 'numFmt'), a = filho(x, 'alignment');
    if (f) { const g = L.fonte(f); delete g.ff; delete g.fs; Object.assign(o, g); for (const k of ['b', 'i']) if (filho(f, k) && !o[k]) o[k] = 0; const c = L.cor(filho(f, 'color')); if (c) o.c = c; }
    Object.assign(o, L.fundo(filho(x, 'fill'), true), L.bordas(filho(x, 'border')), a ? L.alinha(a) : {});
    if (n) o.nf = at(n, 'formatCode');
    return o;
  };
  const dxfs = filhos(filho(raiz, 'dxfs')).map(dxf);
  const tabelas = {};
  for (const t of filhos(filho(raiz, 'tableStyles'), 'tableStyle')) tabelas[at(t, 'name')] = filhos(t).map((e) => ({ t: at(e, 'type'), s: dxfs[num(e, 'dxfId', -1)] || {}, n: num(e, 'size', 1) }));
  const trecho = new Map();
  const fonteDe = (xml) => { // formatação de um pedaço do texto: vale inteira, sem herdar a da célula
    if (!trecho.has(xml)) trecho.set(xml, interna(L.fonte(new DOMParser().parseFromString(xml.replace(/<(\/?)[\w.-]+:/g, '<$1'), 'application/xml').documentElement)));
    return trecho.get(xml);
  };
  return { xfs: xfs.length ? xfs : [VAZIO], dxfs, dxf, fonteBase, tabelas, fonteDe, cor: L.cor };
}

/** Largura do maior algarismo da fonte padrão (px), a unidade das larguras de coluna do Excel. */
function larguraDigito({ n, sz }) {
  if (/^(calibri|carlito|aptos)/i.test(n)) return { 8: 5, 9: 6, 10: 7, 11: 7, 12: 8, 14: 9, 16: 11 }[sz] || Math.round(sz * 0.67);
  const c = document.createElement('canvas').getContext('2d');
  c.font = `${sz * 4 / 3}px ${fonteCSS(n)}`;
  return Math.max(4, Math.round(c.measureText('0').width - 0.1));
}

// ------------------------------------------------------------------ áreas e regras
const areas = (t) => (t || '').split(/\s+/).filter(Boolean).map((x) => {
  const [a, b = a] = x.replace(/\$/g, '').split(':'), p = /^([A-Z]*)(\d*)$/i.exec(a), q = /^([A-Z]*)(\d*)$/i.exec(b);
  return p && q ? [p[2] ? p[2] - 1 : 0, p[1] ? colIndex(p[1]) : 0, q[2] ? q[2] - 1 : 1048575, q[1] ? colIndex(q[1]) : 16383] : null;
}).filter(Boolean);
const formula = (t) => fromExcel(t, { pt: true });
function lerRegras(raiz, E) {
  const out = [], ext = new Map();
  const limites = (el) => filhos(el, 'cfvo').map((v) => ({ t: at(v, 'type'), v: at(v, 'val') ?? filho(v, 'f')?.textContent ?? null, ...(liga(v, 'gte', true) ? {} : { gt: 1 }) }));
  const regra = (x, refs, d) => {
    const t = at(x, 'type'), o = { refs, t, p: num(x, 'priority', 999), f: [...filhos(x, 'formula'), ...filhos(x, 'f')].map((f) => formula(f.textContent)) };
    if (liga(x, 'stopIfTrue')) o.stop = 1;
    if (d) o.s = d;
    for (const [a, k] of [['operator', 'op'], ['text', 'txt'], ['timePeriod', 'per']]) if (at(x, a) != null) o[k] = at(x, a);
    if (t === 'top10') Object.assign(o, { n10: num(x, 'rank', 10), pct: liga(x, 'percent'), inf: liga(x, 'bottom') });
    if (t === 'aboveAverage') Object.assign(o, { acima: liga(x, 'aboveAverage', true), igual: liga(x, 'equalAverage'), dp: num(x, 'stdDev', 0) });
    const cs = filho(x, 'colorScale'), db = filho(x, 'dataBar'), ic = filho(x, 'iconSet');
    if (cs) o.cs = { v: limites(cs), c: filhos(cs, 'color').map((c) => E.cor(c) || '#ffffff') };
    if (db) o.db = { v: limites(db), c: E.cor(filho(db, 'color') || filho(db, 'fillColor')) || '#638ec6', ...(liga(db, 'showValue', true) ? {} : { sem: 1 }), ...(liga(db, 'gradient', true) ? {} : { chapado: 1 }) };
    if (ic) o.ic = { n: at(ic, 'iconSet') || '3TrafficLights1', v: limites(ic), ...(liga(ic, 'reverse') ? { inv: 1 } : {}), ...(liga(ic, 'showValue', true) ? {} : { sem: 1 }) };
    return o;
  };
  for (const g of filhos(raiz, 'conditionalFormatting')) for (const x of filhos(g, 'cfRule')) {
    const o = regra(x, areas(at(g, 'sqref')), E.dxfs[num(x, 'dxfId', -1)]);
    const id = netos(filho(x, 'extLst'), 'id')[0]?.textContent; if (id) ext.set(id, o);
    out.push(o);
  }
  for (const g of netos(filho(raiz, 'extLst'), 'conditionalFormatting')) for (const x of filhos(g, 'cfRule')) {
    const ja = ext.get(at(x, 'id')), d = filho(x, 'dxf');
    if (ja) { const b = filho(x, 'dataBar'); if (b && ja.db) { if (filhos(b, 'cfvo').length) ja.db.v = limites(b); if (!liga(b, 'gradient', true)) ja.db.chapado = 1; if (at(b, 'minLength')) ja.db.mn = num(b, 'minLength', 10); if (at(b, 'maxLength')) ja.db.mx = num(b, 'maxLength', 90); } continue; }
    const o = regra(x, areas(filho(g, 'sqref')?.textContent), d && E.dxf(d));
    if (o.refs.length) out.push({ ...o, x14: 1 });
  }
  return out.filter((r) => r.refs.length).sort((a, b) => a.p - b.p);
}
function lerValidacoes(raiz) {
  const um = (x, refs, f) => { const a = atributos(x); delete a.sqref; return { refs: areas(refs), a, f1: f('formula1'), f2: f('formula2') }; };
  const txt = (t) => (t == null ? undefined : formula(t));
  return [...filhos(filho(raiz, 'dataValidations')).map((x) => um(x, at(x, 'sqref'), (n) => txt(filho(x, n)?.textContent))),
    ...netos(filho(raiz, 'extLst'), 'dataValidation').map((x) => um(x, filho(x, 'sqref')?.textContent, (n) => txt(filho(x, n, 'f')?.textContent)))].filter((v) => v.refs.length);
}
function lerFiltro(el) {
  const a = areas(at(el, 'ref'))[0]; if (!a) return undefined;
  const cols = {};
  for (const f of filhos(el, 'filterColumn')) {
    const l = filho(f, 'filters'), k = num(f, 'colId', 0), v = filhos(l, 'filter').map((x) => at(x, 'val') ?? '');
    if (l && !filhos(l, 'dateGroupItem').length) cols[k] = { v, ...(liga(l, 'blank') ? { b: 1 } : {}) };
    else if (f.firstElementChild) cols[k] = { x: [...f.children].map((x) => new XMLSerializer().serializeToString(x)).join('') };
    if (liga(f, 'hiddenButton') || at(f, 'showButton') === '0') (cols[k] ||= {}).semBotao = 1;
  }
  return { a, cols };
}
function lerTabela(x) {
  const a = areas(at(x, 'ref'))[0]; if (!a) return null;
  const e = filho(x, 'tableStyleInfo'), af = filho(x, 'autoFilter');
  return { n: at(x, 'displayName') || at(x, 'name'), a, cab: num(x, 'headerRowCount', 1) ? 1 : 0, tot: num(x, 'totalsRowCount', 0) ? 1 : 0, est: at(e, 'name') || '', ...(liga(e, 'showRowStripes') ? { lin: 1 } : {}), ...(liga(e, 'showColumnStripes') ? { col: 1 } : {}), ...(liga(e, 'showFirstColumn') ? { pc: 1 } : {}), ...(liga(e, 'showLastColumn') ? { uc: 1 } : {}),
    ...(af ? { filtro: lerFiltro(af)?.cols || {} } : {}),
    cols: filhos(filho(x, 'tableColumns')).map((c) => { const f = filho(c, 'calculatedColumnFormula'), tf = filho(c, 'totalsRowFormula'); return { n: texto(at(c, 'name') || ''), ...(f ? { f: f.textContent } : {}), ...(at(c, 'totalsRowFunction') ? { tf: at(c, 'totalsRowFunction') } : {}), ...(at(c, 'totalsRowLabel') ? { tl: at(c, 'totalsRowLabel') } : {}), ...(tf ? { tx: tf.textContent } : {}) }; }) };
}

// ------------------------------------------------------------------ células
const A = (n) => new RegExp(`(?:^|\\s)${n}\\s*=\\s*["']([^"']*)["']`);
const AT = Object.fromEntries(['r', 's', 't', 'ht', 'hidden', 'customHeight', 'customFormat', 'outlineLevel', 'ref', 'si'].map((n) => [n, A(n)]));
const pegaAt = (a, n) => AT[n].exec(a)?.[1];
const ehSim = (v) => v === '1' || v === 'true';
const RE_F = /<(?:[\w.-]+:)?f(\s[^>]*?)?(?:\/>|>([\s\S]*?)<\/(?:[\w.-]+:)?f>)/, RE_V = /<(?:[\w.-]+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?v>/, RE_IS = /<(?:[\w.-]+:)?is(?:\s[^>]*)?>([\s\S]*?)<\/(?:[\w.-]+:)?is>/;

function lerCelulas(txt, s, { xfs, fonteDe, ptpx, data1904 }, textos) {
  const tag = /<(?:([\w.-]+):)?(row|c)((?:\s[^>]*?)?)(\/?)>/g, mestras = new Map();
  let r = -1, c = -1, linha = null, m;
  while ((m = tag.exec(txt))) {
    const a = m[3];
    if (m[2] === 'row') {
      const n = pegaAt(a, 'r'); r = n ? n - 1 : r + 1; c = -1; linha = null;
      const ht = pegaAt(a, 'ht'), x = {};
      if (ht) { x.h = ptpx(ht); if (!ehSim(pegaAt(a, 'customHeight'))) x.a = 1; }
      if (ehSim(pegaAt(a, 'hidden'))) x.o = 1;
      if (ehSim(pegaAt(a, 'customFormat'))) x.s = xfs[pegaAt(a, 's') || 0] || VAZIO;
      const g = pegaAt(a, 'outlineLevel'); if (g > 0) x.g = Number(g);
      if (Object.keys(x).length) s.rows[r] = x;
      continue;
    }
    let dentro = '';
    if (!m[4]) { const fecha = `</${m[1] ? `${m[1]}:` : ''}c>`, fim = txt.indexOf(fecha, tag.lastIndex); dentro = txt.slice(tag.lastIndex, fim); tag.lastIndex = fim + fecha.length; }
    const ref = pegaAt(a, 'r'); if (ref) { const p = parseAddr(ref); if (!p) continue; c = p.c; r = p.r; } else c++;
    const est = xfs[pegaAt(a, 's') || 0] || VAZIO, herda = fundoDe(s, r, c), x = dentro ? lerValor(dentro, pegaAt(a, 't'), r, c, mestras, textos, fonteDe) : null;
    if (!x && est === herda) continue;
    linha ||= s.lin[r] ||= [];
    if (!x) { linha[c] = soEstilo(est); continue; }
    if (data1904 && typeof x.v === 'number' && /^data/.test(tipoDe(est.nf))) x.v += 1462;
    if (est !== VAZIO || herda !== VAZIO) x.s = est;
    linha[c] = x;
  }
}
function lerValor(dentro, t, r, c, mestras, textos, fonteDe) {
  const f = RE_F.exec(dentro), mv = RE_V.exec(dentro), bruto = mv ? mv[1] : null;
  let x = null;
  switch (t) {
    case 's': x = textos[bruto] ? { ...textos[bruto] } : null; break;
    case 'inlineStr': { const i = RE_IS.exec(dentro); x = i ? textoRico(i[1], fonteDe) : null; break; }
    case 'str': x = bruto == null ? null : { v: texto(bruto) }; break;
    case 'b': x = { v: bruto === '1' || bruto === 'true' }; break;
    case 'e': x = { v: erroDe(semEnt(bruto || ''))?.code || '#N/D', e: 1 }; break;
    case 'd': x = bruto ? { v: toSerial(new Date(bruto.length < 11 ? `${bruto}T00:00` : bruto.replace(/Z$/, ''))) } : null; break;
    default: x = bruto != null && bruto.trim() !== '' ? { v: Number(bruto) } : null;
  }
  if (!f) {
    if (!x || x.v === '') return null;
    if (x.e) return { v: x.v };
    if (typeof x.v === 'string' && (x.v[0] === '=' || erroDe(x.v))) x.x = 1;
    return x;
  }
  const at2 = f[1] || '', tipo = pegaAt(at2, 't'), si = pegaAt(at2, 'si'), guarda = x ? (x.e ? { e: x.v } : x.v) : undefined;
  let fm = f[2] ? semEnt(f[2]).trim() : '';
  if (tipo === 'shared') {
    if (fm) mestras.set(si, { fm, r, c });
    else { const b = mestras.get(si); fm = b ? shiftFormula(b.fm, r - b.r, c - b.c, 'en') : ''; }
  }
  if (!fm || tipo === 'dataTable') return x && x.v !== '' ? { v: x.v } : null;
  return { v: formula(fm), ...(guarda !== undefined ? { k: guarda } : {}), ...(tipo === 'array' ? { fa: pegaAt(at2, 'ref') } : {}) };
}

// ------------------------------------------------------------------ imagens e gráficos
const EMU = 9525, MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', webp: 'image/webp', svg: 'image/svg+xml' };
const TIPOS = { barChart: 'colunas', bar3DChart: 'colunas', lineChart: 'linhas', line3DChart: 'linhas', areaChart: 'area', area3DChart: 'area', pieChart: 'pizza', pie3DChart: 'pizza', ofPieChart: 'pizza', doughnutChart: 'rosca', scatterChart: 'dispersao' };
const dataURL = (blob) => new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
function lerGrafico(raiz, cores) {
  const area = netos(raiz, 'plotArea')[0], grupos = filhos(area).filter((x) => TIPOS[x.localName]);
  if (!grupos.length) return null;
  const val = (el, ...p) => at(filho(el, ...p), 'val');
  const corDe = (sp) => { const x = filho(sp, 'solidFill') || filho(sp, 'ln', 'solidFill'), c = x?.firstElementChild; if (!c) return undefined; let h = c.localName === 'srgbClr' ? `#${at(c, 'val').toLowerCase()}` : c.localName === 'schemeClr' ? cores[{ bg1: 0, lt1: 0, tx1: 1, dk1: 1, bg2: 2, lt2: 2, tx2: 3, dk2: 3, accent1: 4, accent2: 5, accent3: 6, accent4: 7, accent5: 8, accent6: 9 }[at(c, 'val')]] : undefined; if (!h) return undefined; const mod = num(filho(c, 'lumMod'), 'val', 1e5) / 1e5, off = num(filho(c, 'lumOff'), 'val', 0) / 1e5; return off ? tom(h, off) : mod < 1 ? tom(h, mod - 1) : h; };
  const fx = (el) => { const f = netos(el, 'f')[0]?.textContent; return f && !f.includes('[') ? `=${f.replace(/^=/, '')}` : undefined; };
  const guardados = (el) => { const p = []; for (const x of netos(el, 'pt')) p[num(x, 'idx', p.length)] = filho(x, 'v')?.textContent ?? ''; return p.length ? Array.from(p, (v) => v ?? '') : undefined; };
  const g0 = grupos[0], horiz = /^bar/.test(g0.localName) && val(g0, 'barDir') === 'bar', emp = val(g0, 'grouping');
  const sers = grupos.flatMap((g) => filhos(g, 'ser').map((s) => {
    const tx = filho(s, 'tx'), cat = filho(s, 'cat') || filho(s, 'xVal'), v = filho(s, 'val') || filho(s, 'yVal'), pts = {};
    for (const d of filhos(s, 'dPt')) { const c = corDe(filho(d, 'spPr')); if (c) pts[val(d, 'idx')] = c; }
    const tipo = TIPOS[g.localName];
    return { n: fx(tx) ?? (filho(tx, 'v')?.textContent || netos(tx, 'v')[0]?.textContent || ''), ...(cat ? { cat: fx(cat), gc: fx(cat) ? undefined : guardados(cat) } : {}), val: fx(v), gv: fx(v) ? undefined : guardados(v)?.map(Number), cor: corDe(filho(s, 'spPr')), ...(Object.keys(pts).length ? { pts } : {}), ...(tipo !== TIPOS[g0.localName] ? { tipo } : {}) };
  }));
  const t = filho(raiz, 'chart', 'title'), auto = sers.length === 1 && t && !netos(t, 't').length ? sers[0].n : '';
  const rot = filho(g0, 'dLbls') || filho(filho(g0, 'ser'), 'dLbls');
  return { type: horiz ? 'barras' : TIPOS[g0.localName], sers, title: t ? netos(t, 't').map((x) => x.textContent).join('') || (auto && auto[0] !== '=' ? auto : '') : '', ...(auto && auto[0] === '=' ? { tf: auto } : {}), ...(/stacked/i.test(emp || '') ? { emp: emp === 'percentStacked' ? 2 : 1 } : {}), leg: val(raiz, 'chart', 'legend', 'legendPos') || (filho(raiz, 'chart', 'legend') ? 'r' : ''), ...(val(rot, 'showVal') === '1' ? { rot: 1 } : val(rot, 'showPercent') === '1' ? { rot: 2 } : {}), xl: 1 };
}
async function lerDesenhos(P, caminhoDes, s, cores, perdas) {
  const raiz = await P.raiz(caminhoDes), rels = await P.rels(caminhoDes);
  let n = 0;
  for (const anc of filhos(raiz).flatMap((x) => (x.localName === 'AlternateContent' ? filhos(filho(x, 'Choice')) : [x]))) {
    const n0 = (el, n) => Number(filho(el, n)?.textContent || 0), ponto = (el) => [n0(el, 'col'), n0(el, 'colOff') / EMU, n0(el, 'row'), n0(el, 'rowOff') / EMU];
    const de = filho(anc, 'from'), ate = filho(anc, 'to'), pos = filho(anc, 'pos'), ext = filho(anc, 'ext');
    if (!de && !pos) continue;
    const cx = { id: `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}${n++}`, w: Math.max(8, Math.round(num(ext, 'cx', 0) / EMU)), h: Math.max(8, Math.round(num(ext, 'cy', 0) / EMU)), anc: [...(de ? ponto(de) : [0, num(pos, 'x', 0) / EMU, 0, num(pos, 'y', 0) / EMU]), ...(ate ? ponto(ate) : [])] };
    const pic = netos(anc, 'pic')[0], gr = netos(anc, 'chart')[0];
    if (gr) {
      const alvo = rels.get(relDe(gr))?.alvo, g = alvo && lerGrafico(await P.raiz(alvo), cores);
      if (g) s.charts.push({ ...cx, ...g }); else perdas.add('alguns gráficos');
    } else if (pic) {
      const blip = netos(pic, 'blip')[0], svg = netos(pic, 'svgBlip')[0], alvo = rels.get(relDe(blip, 'embed'))?.alvo || rels.get(relDe(svg, 'embed'))?.alvo, f = alvo && P.arquivo(alvo), mime = MIME[alvo?.split('.').pop().toLowerCase()];
      if (!f || !mime) { perdas.add('imagens em formato antigo (EMF/WMF)'); continue; }
      const src = await dataURL(new Blob([await f.async('uint8array')], { type: mime })), corte = netos(pic, 'srcRect')[0], rot = num(netos(pic, 'xfrm')[0], 'rot', 0) / 60000;
      const cr = corte ? ['l', 't', 'r', 'b'].map((k) => num(corte, k, 0) / 1e5) : null;
      s.imgs.push({ ...cx, src, ...(cr?.some(Boolean) ? { cr } : {}), ...(rot ? { rot } : {}) });
    } else if (netos(anc, 'sp').length || netos(anc, 'grpSp').length) perdas.add('formas e caixas de texto');
  }
}

// ------------------------------------------------------------------ livro
async function lerAba(P, info, G, perdas) {
  const s = novaAba(info.nome), { E, textos, cores, mdw } = G;
  if (info.estado && info.estado !== 'visible') s.est = info.estado;
  const txt = await P.texto(info.alvo); if (!txt) return s;
  // Separa <sheetData> do resto: as células vão pela varredura; o resto, que é pequeno, pela árvore XML.
  const abre = /<(?:[\w.-]+:)?sheetData\b[^>]*?(\/?)>/.exec(txt); let dados = '', casca = txt;
  if (abre && !abre[1]) { const i = abre.index + abre[0].length, f = txt.lastIndexOf('sheetData>'), j = txt.lastIndexOf('<', f); dados = txt.slice(i, j); casca = txt.slice(0, i) + txt.slice(j); }
  const raiz = P.xml(casca), rels = await P.rels(info.alvo), ptpx = (pt) => Math.round(Number(pt) * 4 / 3), larg = (w) => Math.trunc((256 * w + Math.trunc(128 / mdw)) / 256 * mdw);

  const fmt = filho(raiz, 'sheetFormatPr'), dcw = num(fmt, 'defaultColWidth', 0);
  s.dw = dcw ? larg(dcw) : Math.ceil((num(fmt, 'baseColWidth', 8) * mdw + 5) / 8) * 8;
  s.dh = ptpx(num(fmt, 'defaultRowHeight', 15)) || 20;
  if (E.xfs[0] !== VAZIO) s.base = E.xfs[0];
  for (const c of filhos(filho(raiz, 'cols'))) {
    const de = num(c, 'min', 1) - 1, ate = num(c, 'max', de + 1) - 1, w = at(c, 'width') != null ? larg(num(c, 'width', 0)) : undefined, st = at(c, 'style') != null ? E.xfs[num(c, 'style', 0)] : undefined, o = liga(c, 'hidden') || w === 0, g = num(c, 'outlineLevel', 0);
    if (ate - de > 500) { s.resto = { de, ...(w != null && w !== s.dw && !o ? { w } : {}), ...(st && st !== s.base && st !== VAZIO ? { s: st } : {}), ...(o ? { o: 1 } : {}) }; continue; }
    for (let k = de; k <= ate; k++) {
      if (w && w !== s.dw) s.cols[k] = w;
      const x = { ...(st && st !== s.base && st !== VAZIO ? { s: st } : {}), ...(o ? { o: 1 } : {}), ...(g ? { g } : {}) };
      if (Object.keys(x).length) s.colA[k] = x;
    }
  }
  lerCelulas(dados, s, { ...E, ptpx, data1904: G.data1904 }, textos);
  if (liga(fmt, 'zeroHeight')) s.fimLin = Math.max(s.lin.length, ...Object.keys(s.rows).map((r) => Number(r) + 1), 1);

  const v = filho(raiz, 'sheetViews', 'sheetView'), pane = filho(v, 'pane');
  if (v && !liga(v, 'showGridLines', true)) s.semGrade = true;
  if (v && !liga(v, 'showRowColHeaders', true)) s.semCab = true;
  if (v && !liga(v, 'showZeros', true)) s.semZeros = true;
  const zoom = num(v, 'zoomScale', 100); if (zoom !== 100) s.zoom = Math.min(400, Math.max(10, zoom));
  if (pane && /frozen/i.test(at(pane, 'state') || '')) s.fz = [Math.round(num(pane, 'ySplit', 0)), Math.round(num(pane, 'xSplit', 0))];
  const cor = E.cor(filho(raiz, 'sheetPr', 'tabColor')); if (cor) s.cor = cor;
  s.merges = filhos(filho(raiz, 'mergeCells')).map((m) => areas(at(m, 'ref'))[0]).filter((m) => m && (m[0] !== m[2] || m[1] !== m[3]));

  const cf = lerRegras(raiz, E); if (cf.length) s.cf = cf;
  const dv = lerValidacoes(raiz); if (dv.length) s.dv = dv;
  const af = filho(raiz, 'autoFilter'); if (af) s.filtro = lerFiltro(af);
  const links = filhos(filho(raiz, 'hyperlinks')).map((h) => { const u = rels.get(relDe(h))?.alvo, l = at(h, 'location') || (u?.[0] === '#' ? u.slice(1) : ''); return { a: areas(at(h, 'ref'))[0], ...(u && u[0] !== '#' ? { u } : {}), ...(l ? { l } : {}), ...(at(h, 'tooltip') ? { d: at(h, 'tooltip') } : {}) }; }).filter((h) => h.a && (h.u || h.l));
  if (links.length) s.links = links;
  const tabs = []; for (const t of doTipo(rels, 'table')) { const x = await P.raiz(t), b = x && lerTabela(x); if (b) tabs.push(b); }
  if (tabs.length) s.tabs = tabs;
  // Linhas escondidas dentro da área de um filtro ativo são do filtro (limpar o filtro mostra de novo).
  for (const f of [s.filtro, ...tabs.filter((t) => t.filtro).map((t) => ({ a: t.a, cols: t.filtro }))]) if (f && Object.values(f.cols).some((x) => x.v || x.x)) for (let r = f.a[0] + 1; r <= Math.min(f.a[2], s.lin.length); r++) if (s.rows[r]?.o) { const { o, ...x } = s.rows[r]; s.rows[r] = { ...x, f: 1 }; }

  const conversas = {};
  for (const c of doTipo(rels, 'threadedComment')) for (const x of filhos(await P.raiz(c))) { const a = at(x, 'ref'); conversas[a] = (conversas[a] ? `${conversas[a]}\n` : '') + (filho(x, 'text')?.textContent || ''); }
  const notas = {};
  for (const c of doTipo(rels, 'comments')) for (const x of filhos(filho(await P.raiz(c), 'commentList'))) notas[at(x, 'ref')] = conversas[at(x, 'ref')] || netos(x, 't').map((t) => t.textContent).join('').replace(/\r\n?/g, '\n');
  if (Object.keys(notas).length) s.notas = notas;

  const pag = { m: atributos(filho(raiz, 'pageMargins')), s: atributos(filho(raiz, 'pageSetup')), o: atributos(filho(raiz, 'printOptions')), fit: liga(filho(raiz, 'sheetPr', 'pageSetUpPr'), 'fitToPage') || undefined };
  const hf = filho(raiz, 'headerFooter'); if (hf) pag.hf = { a: atributos(hf), t: filhos(hf).map((x) => [x.localName, x.textContent]) };
  if (pag.m || pag.s || pag.hf) s.pag = pag;
  const prot = filho(raiz, 'sheetProtection'); if (prot) s.prot = atributos(prot);

  for (const d of doTipo(rels, 'drawing')) await lerDesenhos(P, d, s, cores, perdas);
  if (doTipo(rels, 'pivotTable').length) perdas.add('tabelas dinâmicas (ficam os valores)');
  if (netos(filho(raiz, 'extLst'), 'sparklineGroup').length) perdas.add('minigráficos');
  return s;
}

/** ArrayBuffer de um .xlsx → livro das Planilhas. JSZip é passado por quem chama (carregado sob demanda). */
export async function lerXlsx(buf, JSZip) {
  const P = new Pacote(await JSZip.loadAsync(buf));
  const principal = doTipo(await P.rels(''), 'officeDocument')[0] || 'xl/workbook.xml';
  const wb = await P.raiz(principal); if (!wb) throw new Error('não parece uma planilha do Excel');
  const rels = await P.rels(principal), perdas = new Set();
  const temaXml = await P.texto(doTipo(rels, 'theme')[0] || ''), cores = temaXml ? lerTema(P.xml(temaXml)) : TEMA_PADRAO;
  const E = lerEstilos(await P.raiz(doTipo(rels, 'styles')[0]), cores);
  const sst = (await P.texto(doTipo(rels, 'sharedStrings')[0] || '')) || '', textos = [];
  for (const m of sst.matchAll(/<(?:[\w.-]+:)?si(?:\s[^>]*)?(?:\/>|>([\s\S]*?)<\/(?:[\w.-]+:)?si>)/g)) textos.push(textoRico(m[1] || '', E.fonteDe));
  const G = { E, textos, cores, mdw: larguraDigito(E.fonteBase), data1904: liga(filho(wb, 'workbookPr'), 'date1904') };
  const b = { v: 2, font: E.fonteBase, active: 0, sheets: [] }, posicao = [];
  if (temaXml) { b.tema = temaXml; b.cores = cores; }
  if (Object.keys(E.tabelas).length) b.estTab = E.tabelas;
  for (const x of filhos(filho(wb, 'sheets'))) {
    const r = rels.get(relDe(x));
    if (!r || r.tipo !== 'worksheet') { posicao.push(-1); perdas.add('folhas só de gráfico'); continue; }
    posicao.push(b.sheets.length);
    b.sheets.push(await lerAba(P, { nome: at(x, 'name'), estado: at(x, 'state'), alvo: r.alvo }, G, perdas));
  }
  if (!b.sheets.length) throw new Error('nenhuma aba encontrada');
  const nomes = filhos(filho(wb, 'definedNames')).map((d) => ({ n: at(d, 'name'), f: formula(d.textContent), ...(at(d, 'localSheetId') != null ? { aba: posicao[at(d, 'localSheetId')] } : {}), ...(liga(d, 'hidden') ? { h: 1 } : {}) })).filter((d) => d.n && !/_FilterDatabase$/i.test(d.n) && d.aba !== -1);
  if (nomes.length) b.nomes = nomes;
  const ativa = posicao[num(filho(wb, 'bookViews', 'workbookView'), 'activeTab', 0)];
  b.active = ativa >= 0 && !b.sheets[ativa].est ? ativa : Math.max(0, b.sheets.findIndex((s) => !s.est));
  if (liga(filho(wb, 'calcPr'), 'iterate')) b.iter = 1;
  if (P.arquivo('xl/vbaProject.bin')) perdas.add('macros');
  if (perdas.size) b.perdas = [...perdas];
  return b;
}
