// Grava o livro das Planilhas em .xlsx: valores, fórmulas, estilos, mesclagens, tamanhos, regras, tabelas, validações, filtros, notas, imagens e gráficos.
import { VAZIO, codigoCais, INTERNOS } from './planilha-formato.js';
import { toExcel, bemEscrita, erroEmIngles, erroDe, colName, addr, parseAddr, citaAba, Err } from './formulas.js';
import { HW, HH, CW, RH, ehFormula, estiloDe, usado, larguraDe, alturaDe, areaTxt, dentro, cruza, ancorar } from './planilha-modelo.js';
import { exibir } from './planilha-grade.js';
import { CORES } from './planilha-graficos.js';

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006', X14 = 'http://schemas.microsoft.com/office/spreadsheetml/2009/9/main', XM = 'http://schemas.microsoft.com/office/excel/2006/main';
const DML = 'http://schemas.openxmlformats.org/drawingml/2006';
const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ESC[c]).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, ''); // eslint-disable-line no-control-regex
const escA = (t) => esc(t).replace(/\n/g, '&#10;').replace(/\t/g, '&#9;');
const textoXml = (t) => esc(t.slice(0, 32767).replace(/_(x[0-9A-Fa-f]{4}_)/g, '_x005F_$1'));
const atrs = (o) => Object.entries(o).map(([k, v]) => (v == null || v === false ? '' : ` ${k}="${escA(v === true ? 1 : v)}"`)).join('');
const corXml = (n, c) => (c ? `<${n} rgb="FF${c.slice(1, 7).toUpperCase()}"/>` : `<${n} auto="1"/>`);
const fixo = ([r0, c0, r1, c1]) => { const p = (r, c) => `$${colName(c)}$${r + 1}`; return r0 === r1 && c0 === c1 ? p(r0, c0) : `${p(r0, c0)}:${p(r1, c1)}`; };
const guid = () => `{${'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => Math.floor(Math.random() * 16).toString(16)).toUpperCase()}}`;

/** Lista sem repetição: devolve o número de cada item XML. */
const tabelaDe = (iniciais = []) => { const m = new Map(), l = []; const id = (x) => { if (!m.has(x)) { m.set(x, l.length); l.push(x); } return m.get(x); }; iniciais.forEach((x) => { m.set(x, l.length); l.push(x); }); return { id, l }; };

// ------------------------------------------------------------------ estilos
function criarEstilos(b) {
  const nat = !b.font, base = b.font || { n: 'Calibri', sz: 11 };
  const fonteXml = (s, nome = 'name', inteira = true) => `${s.b ? '<b/>' : s.b === 0 ? '<b val="0"/>' : ''}${s.i ? '<i/>' : s.i === 0 ? '<i val="0"/>' : ''}${s.tc ? '<strike/>' : ''}${s.u ? (s.u === 2 ? '<u val="double"/>' : '<u/>') : ''}${s.vs ? `<vertAlign val="${s.vs}"/>` : ''}${inteira || s.fs ? `<sz val="${s.fs || base.sz}"/>` : ''}${s.c ? corXml('color', s.c) : inteira && b.tema ? '<color theme="1"/>' : ''}${inteira || s.ff ? `<${nome} val="${escA(s.ff || base.n)}"/>` : ''}`;
  const fundoXml = (s, dxf) => {
    if (s.grad) { const c = s.grad.c; return `<fill><gradientFill${c ? ` type="path"${atrs({ left: c[0], right: c[1], top: c[2], bottom: c[3] })}` : ` degree="${s.grad.a}"`}>${s.grad.p.map(([p, x]) => `<stop position="${p}">${corXml('color', x)}</stop>`).join('')}</gradientFill></fill>`; }
    if (s.pad) return `<fill><patternFill patternType="${s.pad[0]}">${corXml('fgColor', s.pad[1])}${corXml('bgColor', s.pad[2])}</patternFill></fill>`;
    if (!s.bg) return dxf ? '' : '<fill><patternFill patternType="none"/></fill>';
    return dxf ? `<fill><patternFill patternType="solid">${corXml('fgColor', s.bg)}${corXml('bgColor', s.bg)}</patternFill></fill>` : `<fill><patternFill patternType="solid">${corXml('fgColor', s.bg)}<bgColor indexed="64"/></patternFill></fill>`;
  };
  const bordaXml = (br = {}, dxf) => {
    const l = (n, k) => (br[k] ? `<${n} style="${br[k][0]}">${corXml('color', br[k][1])}</${n}>` : dxf ? '' : `<${n}/>`);
    return `<border${br.dd?.includes('u') ? ' diagonalUp="1"' : ''}${br.dd?.includes('d') ? ' diagonalDown="1"' : ''}>${l('left', 'l')}${l('right', 'r')}${l('top', 't')}${l('bottom', 'b')}${l('diagonal', 'd')}${dxf ? l('vertical', 'v') + l('horizontal', 'h') : ''}</border>`;
  };
  const alinhaXml = (s, va = s.va) => { const a = atrs({ horizontal: s.al, vertical: va, textRotation: s.rot, wrapText: s.q, indent: s.rec, shrinkToFit: s.enc }); return a && `<alignment${a}/>`; };
  const fontes = tabelaDe([`<font>${fonteXml({})}</font>`]), fundos = tabelaDe(['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>']), bordas = tabelaDe([bordaXml()]), codigos = tabelaDe(), xfs = tabelaDe(), dxfs = tabelaDe();
  const numFmt = (nf) => { if (nf == null) return 0; if (typeof nf === 'number') return nf; if (/^general$/i.test(nf)) return 0; const i = [1, 2, 3, 4, 9, 10, 11, 49].find((k) => INTERNOS[k] === nf); return i ?? 164 + codigos.id(nf); };
  const memo = new Map();
  /** Número do estilo (cellXfs). O valor só importa para a porcentagem do Cais, que mostra de 0 a 2 casas. */
  function xf(s, v) {
    const porValor = s.fmt === 'pct' && s.dec == null, pronto = !porValor && memo.get(s); if (pronto != null && pronto !== false) return pronto;
    const n = numFmt(s.nf ?? codigoCais(s.fmt, s.dec, v)), f = fontes.id(`<font>${fonteXml(s)}</font>`), fu = fundos.id(fundoXml(s)), bo = bordas.id(bordaXml(s.br)), al = alinhaXml(s, s.va === 'bottom' ? undefined : s.va || (nat ? 'center' : undefined));
    const id = xfs.id(`<xf numFmtId="${n}" fontId="${f}" fillId="${fu}" borderId="${bo}" xfId="0"${n ? ' applyNumberFormat="1"' : ''}${f ? ' applyFont="1"' : ''}${fu ? ' applyFill="1"' : ''}${bo ? ' applyBorder="1"' : ''}${al ? ' applyAlignment="1"' : ''}${s.ul ? ' applyProtection="1"' : ''}${al || s.ul ? `>${al}${s.ul ? '<protection locked="0"/>' : ''}</xf>` : '/>'}`);
    if (!porValor) memo.set(s, id);
    return id;
  }
  const dxfXml = (s) => { const f = fonteXml(s, 'name', false), br = s.br && Object.keys(s.br).length ? bordaXml(s.br, true) : ''; return `${f ? `<font>${f}</font>` : ''}${s.nf != null ? `<numFmt numFmtId="${numFmt(s.nf)}" formatCode="${escA(typeof s.nf === 'number' ? INTERNOS[s.nf] : s.nf)}"/>` : ''}${fundoXml(s, true)}${alinhaXml(s)}${br}`; };
  const dxf = (s) => dxfs.id(`<dxf>${dxfXml(s)}</dxf>`);
  xf(b.sheets[0].base || VAZIO);
  const xml = () => {
    const tabs = Object.entries(b.estTab || {}).map(([n, l]) => `<tableStyle name="${escA(n)}" pivot="0" count="${l.length}">${l.map((e) => `<tableStyleElement type="${e.t}"${e.n > 1 ? ` size="${e.n}"` : ''} dxfId="${dxf(e.s)}"/>`).join('')}</tableStyle>`);
    const lista = (n, l) => (l.length ? `<${n} count="${l.length}">${l.join('')}</${n}>` : '');
    return `${CAB}<styleSheet xmlns="${NS}">${lista('numFmts', codigos.l.map((c, i) => `<numFmt numFmtId="${164 + i}" formatCode="${escA(c)}"/>`))}${lista('fonts', fontes.l)}${lista('fills', fundos.l)}${lista('borders', bordas.l)}<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${lista('cellXfs', xfs.l)}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>${dxfs.l.length ? lista('dxfs', dxfs.l) : '<dxfs count="0"/>'}<tableStyles count="${tabs.length}" defaultTableStyle="TableStyleMedium2" defaultPivotStyle="PivotStyleLight16"${tabs.length ? `>${tabs.join('')}</tableStyles>` : '/>'}</styleSheet>`;
  };
  return { xf, dxf, dxfXml, fonteXml, xml };
}

// ------------------------------------------------------------------ regras condicionais e validações
const IC_X14 = /3Triangles|3Stars|5Boxes/;
function regrasXml(s, E, form) {
  let xml = '', ext = '', n = 0;
  const sq = (r) => r.refs.map(areaTxt).join(' '), lim = (v, p = '', filhoF = false) => v.map((x) => `<${p}cfvo type="${filhoF ? x.t : { autoMin: 'min', autoMax: 'max' }[x.t] || x.t}"${!filhoF && x.v != null ? ` val="${escA(x.v)}"` : ''}${x.gt ? ' gte="0"' : ''}${filhoF && x.v != null ? `><xm:f>${esc(x.v)}</xm:f></${p}cfvo>` : '/>'}`).join('');
  for (const r of s.cf || []) {
    const pr = ++n, p0 = addr(Math.min(...r.refs.map((a) => a[0])), Math.min(...r.refs.map((a) => a[1]))), q = `"${(r.txt || '').replace(/"/g, '""')}"`, T = (r.txt || '').length;
    const padrao = { containsText: `NOT(ISERROR(SEARCH(${q},${p0})))`, notContainsText: `ISERROR(SEARCH(${q},${p0}))`, beginsWith: `LEFT(${p0},${T})=${q}`, endsWith: `RIGHT(${p0},${T})=${q}`, containsBlanks: `LEN(TRIM(${p0}))=0`, notContainsBlanks: `LEN(TRIM(${p0}))>0`, containsErrors: `ISERROR(${p0})`, notContainsErrors: `NOT(ISERROR(${p0}))` }[r.t];
    const fs = r.f?.length ? r.f.map(form) : padrao ? [padrao] : [], x14 = r.x14 || (r.ic && IC_X14.test(r.ic.n));
    const A = { type: r.t, priority: pr, stopIfTrue: r.stop, aboveAverage: r.t === 'aboveAverage' && !r.acima ? 0 : null, percent: r.pct || null, bottom: r.inf || null, operator: r.op || ({ containsText: 'containsText', notContainsText: 'notContains', beginsWith: 'beginsWith', endsWith: 'endsWith' }[r.t]), text: r.txt, timePeriod: r.per, rank: r.t === 'top10' ? r.n10 : null, stdDev: r.dp || null, equalAverage: r.igual || null };
    if (x14) {
      const corpo = r.ic ? `<x14:iconSet iconSet="${r.ic.n}"${r.ic.sem ? ' showValue="0"' : ''}${r.ic.inv ? ' reverse="1"' : ''}>${lim(r.ic.v, 'x14:', true)}</x14:iconSet>` : `${fs.map((f) => `<xm:f>${esc(f)}</xm:f>`).join('')}${r.s ? `<x14:dxf>${E.dxfXml(r.s)}</x14:dxf>` : ''}`;
      if (r.ic || fs.length) ext += `<x14:conditionalFormatting xmlns:xm="${XM}"><x14:cfRule${atrs(A)} id="${guid()}">${corpo}</x14:cfRule><xm:sqref>${sq(r)}</xm:sqref></x14:conditionalFormatting>`;
      continue;
    }
    let dentroR = fs.map((f) => `<formula>${esc(f)}</formula>`).join('');
    if (r.cs) dentroR = `<colorScale>${lim(r.cs.v)}${r.cs.c.map((c) => corXml('color', c)).join('')}</colorScale>`;
    if (r.ic) dentroR = `<iconSet iconSet="${r.ic.n}"${r.ic.sem ? ' showValue="0"' : ''}${r.ic.inv ? ' reverse="1"' : ''}>${lim(r.ic.v)}</iconSet>`;
    if (r.db) {
      const id = guid();
      dentroR = `<dataBar${r.db.sem ? ' showValue="0"' : ''}>${lim(r.db.v)}${corXml('color', r.db.c)}</dataBar><extLst><ext xmlns:x14="${X14}" uri="{B025F937-C7B1-47D3-B67F-A62EFF666E3E}"><x14:id>${id}</x14:id></ext></extLst>`;
      ext += `<x14:conditionalFormatting xmlns:xm="${XM}"><x14:cfRule type="dataBar" id="${id}"><x14:dataBar minLength="${r.db.mn ?? 10}" maxLength="${r.db.mx ?? 90}" border="1"${r.db.chapado ? ' gradient="0"' : ''}${r.db.sem ? ' showValue="0"' : ''}>${lim(r.db.v, 'x14:', true)}${corXml('x14:borderColor', r.db.c)}<x14:negativeFillColor rgb="FFFF0000"/><x14:negativeBorderColor rgb="FFFF0000"/><x14:axisColor rgb="FF000000"/></x14:dataBar></x14:cfRule><xm:sqref>${sq(r)}</xm:sqref></x14:conditionalFormatting>`;
    }
    xml += `<conditionalFormatting sqref="${sq(r)}"><cfRule${atrs({ type: A.type, dxfId: r.s && !r.cs && !r.db && !r.ic ? E.dxf(r.s) : null, ...A })}>${dentroR}</cfRule></conditionalFormatting>`;
  }
  return { xml, ext };
}
const filtroXml = (a, cols) => `<autoFilter ref="${areaTxt(a)}">${Object.entries(cols).map(([k, x]) => `<filterColumn colId="${k}"${x.semBotao ? ' hiddenButton="1"' : ''}>${x.x || (x.v ? `<filters${x.b ? ' blank="1"' : ''}>${x.v.map((v) => `<filter val="${escA(v)}"/>`).join('')}</filters>` : '')}</filterColumn>`).join('')}</autoFilter>`;

// ------------------------------------------------------------------ gráficos e imagens
function graficoXml(ch, d, aba) {
  const pal = d.cores || CORES, ref = (a) => `${citaAba(aba)}!${fixo(a)}`, limpo = (f) => esc(toExcel(f, { arquivo: true }));
  const pizza = ch.type === 'pizza' || ch.type === 'rosca', pts = (l) => `<c:ptCount val="${l.length}"/>${l.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(v)}</c:v></c:pt>`).join('')}`;
  const cheio = (c) => `<a:solidFill><a:srgbClr val="${c.slice(1, 7).toUpperCase()}"/></a:solidFill>`;
  const serie = (s, i, tipo) => {
    const o = ch.sers?.[i], fn = o ? (o.n?.[0] === '=' ? limpo(o.n) : null) : s.rn && ref(s.rn), fc = ch.sers ? ch.sers.find((x) => x.cat)?.cat : null, fcat = fc ? limpo(fc) : d.cat && ref(d.cat), fv = o ? o.val && limpo(o.val) : ref(s.rv), c = s.cor || pal[i % pal.length], linha = tipo === 'linhas' || tipo === 'dispersao';
    const rot = ch.rot ? `<c:dLbls><c:showLegendKey val="0"/><c:showVal val="${ch.rot === 1 ? 1 : 0}"/><c:showCatName val="0"/><c:showSerName val="0"/><c:showPercent val="${ch.rot === 2 ? 1 : 0}"/><c:showBubbleSize val="0"/></c:dLbls>` : '';
    const ponto = (j, x) => `<c:dPt><c:idx val="${j}"/>${pizza || linha ? '' : '<c:invertIfNegative val="0"/>'}<c:bubble3D val="0"/><c:spPr>${cheio(x)}</c:spPr></c:dPt>`;
    const dPt = pizza ? s.vals.map((_, j) => ponto(j, s.pts?.[j] || pal[j % pal.length])).join('') : Object.entries(s.pts || {}).map(([j, x]) => ponto(j, x)).join('');
    const cat = `<c:${fcat ? 'strRef' : 'strLit'}>${fcat ? `<c:f>${fcat}</c:f><c:strCache>${pts(d.labels)}</c:strCache></c:strRef>` : `${pts(d.labels)}</c:strLit>`}`, val = fv ? `<c:numRef><c:f>${fv}</c:f><c:numCache><c:formatCode>General</c:formatCode>${pts(s.vals)}</c:numCache></c:numRef>` : `<c:numLit><c:formatCode>General</c:formatCode>${pts(s.vals)}</c:numLit>`;
    return `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx>${fn ? `<c:strRef><c:f>${fn}</c:f><c:strCache>${pts([s.name])}</c:strCache></c:strRef>` : `<c:v>${esc(s.name || `Série ${i + 1}`)}</c:v>`}</c:tx><c:spPr>${tipo === 'dispersao' ? '<a:ln w="19050"><a:noFill/></a:ln>' : linha ? `<a:ln w="28575" cap="rnd">${cheio(c)}<a:round/></a:ln>` : pizza ? '' : cheio(c)}</c:spPr>${pizza || linha || tipo === 'area' ? '' : '<c:invertIfNegative val="0"/>'}${linha ? `<c:marker><c:symbol val="circle"/><c:size val="5"/><c:spPr>${cheio(c)}</c:spPr></c:marker>` : ''}${dPt}${rot}<c:${tipo === 'dispersao' ? 'xVal' : 'cat'}>${cat}</c:${tipo === 'dispersao' ? 'xVal' : 'cat'}><c:${tipo === 'dispersao' ? 'yVal' : 'val'}>${val}</c:${tipo === 'dispersao' ? 'yVal' : 'val'}>${linha ? '<c:smooth val="0"/>' : ''}</c:ser>`;
  };
  const grupos = new Map(); d.series.forEach((s, i) => { const t = s.tipo || ch.type; if (!grupos.has(t)) grupos.set(t, []); grupos.get(t).push(serie(s, i, t)); });
  const agrupa = ch.emp === 2 ? 'percentStacked' : ch.emp ? 'stacked' : null, eixos = '<c:axId val="111111111"/><c:axId val="222222222"/>';
  const corpo = [...grupos].map(([t, l]) => {
    const x = l.join('');
    if (t === 'pizza') return `<c:pieChart><c:varyColors val="1"/>${x}<c:firstSliceAng val="0"/></c:pieChart>`;
    if (t === 'rosca') return `<c:doughnutChart><c:varyColors val="1"/>${x}<c:firstSliceAng val="0"/><c:holeSize val="58"/></c:doughnutChart>`;
    if (t === 'linhas') return `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${x}<c:marker val="1"/>${eixos}</c:lineChart>`;
    if (t === 'area') return `<c:areaChart><c:grouping val="${agrupa || 'standard'}"/><c:varyColors val="0"/>${x}${eixos}</c:areaChart>`;
    if (t === 'dispersao') return `<c:scatterChart><c:scatterStyle val="lineMarker"/><c:varyColors val="0"/>${x}${eixos}</c:scatterChart>`;
    return `<c:barChart><c:barDir val="${t === 'barras' ? 'bar' : 'col'}"/><c:grouping val="${agrupa || 'clustered'}"/><c:varyColors val="0"/>${x}<c:gapWidth val="60"/>${agrupa ? '<c:overlap val="100"/>' : ''}${eixos}</c:barChart>`;
  }).join('');
  const horiz = ch.type === 'barras', disp = ch.type === 'dispersao', cinza = '<c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr>';
  const eixo = (valores, id, cruza1, pos) => `<c:${valores ? 'valAx' : 'catAx'}><c:axId val="${id}"/><c:scaling><c:orientation val="${!valores && horiz ? 'maxMin' : 'minMax'}"/></c:scaling><c:delete val="0"/><c:axPos val="${pos}"/>${valores && id === '222222222' ? `<c:majorGridlines>${cinza}</c:majorGridlines>` : ''}<c:numFmt formatCode="${ch.emp === 2 && valores ? '0%' : 'General'}" sourceLinked="${valores && ch.emp !== 2 ? 1 : 0}"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/>${cinza}<c:crossAx val="${cruza1}"/><c:crosses val="${valores && horiz ? 'max' : 'autoZero'}"/>${valores ? `<c:crossBetween val="${disp ? 'midCat' : 'between'}"/>` : '<c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:noMultiLvlLbl val="0"/>'}</c:${valores ? 'valAx' : 'catAx'}>`;
  const titulo = ch.title ? `<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="1400" b="0"/></a:pPr><a:r><a:rPr lang="pt-BR" sz="1400" b="0"/><a:t>${esc(ch.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>` : ch.tf ? `<c:title><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/>` : '<c:autoTitleDeleted val="1"/>';
  const leg = ch.xl ? ch.leg : pizza ? 'r' : d.series.length > 1 ? 'b' : '';
  return `${CAB}<c:chartSpace xmlns:c="${DML}/chart" xmlns:a="${DML}/main" xmlns:r="${R}"><c:roundedCorners val="0"/><c:chart>${titulo}<c:plotArea><c:layout/>${corpo}${pizza ? '' : eixo(disp, '111111111', '222222222', horiz ? 'l' : 'b') + eixo(true, '222222222', '111111111', horiz ? 'b' : 'l')}</c:plotArea>${leg ? `<c:legend><c:legendPos val="${leg}"/><c:overlay val="0"/></c:legend>` : ''}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart><c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr></c:chartSpace>`;
}
/** Célula e sobra (EMU) de um ponto da folha, para prender gráficos e imagens. */
function ponto(s, x, y) {
  let c = 0, r = 0; x = Math.max(0, x - HW); y = Math.max(0, y - HH);
  while (c < 16383 && x >= (larguraDe(s, c) || 0.001)) x -= larguraDe(s, c++);
  while (r < 1048575 && y >= (alturaDe(s, r) || 0.001)) y -= alturaDe(s, r++);
  return `<xdr:col>${c}</xdr:col><xdr:colOff>${Math.round(x * 9525)}</xdr:colOff><xdr:row>${r}</xdr:row><xdr:rowOff>${Math.round(y * 9525)}</xdr:rowOff>`;
}

// ------------------------------------------------------------------ livro
export async function gravarXlsx(b, { JSZip, valor, dados }) {
  b = { ...b, tema: b.tema && !/ r:(embed|link)=/.test(b.tema) ? b.tema : null }; // tema com imagens próprias fica de fora (as cores já estão resolvidas)
  const zip = new JSZip(), E = criarEstilos(b), nat = !b.font, mdw = /^(calibri|carlito|aptos)/i.test(b.font?.n || 'Calibri') && (b.font?.sz || 11) === 11 ? 7 : { 10: 7, 12: 8 }[b.font?.sz] || 7;
  const textos = tabelaDe(), tipos = [], nomesAba = b.sheets.reduce((l, s, i) => { let n = s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31); if (!n.trim()) n = `Planilha ${i + 1}`; let k = n; for (let j = 2; l.some((x) => x.toLowerCase() === k.toLowerCase()); j++) k = `${n.slice(0, 27)} ${j}`; return [...l, k]; }, []), nomes = [], midia = new Map();
  let nTab = 0, nDes = 0, nGraf = 0, nNota = 0, usos = 0;
  const caracteres = (px) => Math.min(255, Math.trunc(px / mdw * 256) / 256), tipo = (p, t) => tipos.push(`<Override PartName="/${p}" ContentType="application/vnd.openxmlformats-officedocument.${t}+xml"/>`);
  const form = (f) => (f == null ? f : toExcel(f, { arquivo: true }));
  // tabelas que podem ir para o arquivo: com cabeçalho e dados e sem se sobrepor (a maior fica)
  const tabelas = new Map(), vistosT = new Set();
  b.sheets.forEach((s) => tabelas.set(s, (s.tabs || []).filter((t) => t.n && t.a[2] > t.a[0]).sort((x, y) => (y.a[3] - y.a[1]) * (y.a[2] - y.a[0]) - (x.a[3] - x.a[1]) * (x.a[2] - x.a[0])).reduce((l, t) => { const k = t.n.toLowerCase(); if (!l.some((x) => cruza(x.a, t.a)) && !vistosT.has(k)) { vistosT.add(k); l.push(t); } return l; }, [])));
  const temTabelas = (f) => [...f.replace(/"[^"]*"|'[^']*'/g, '').matchAll(/([A-Za-zÀ-ú_][\wÀ-ú.]*)?\[(?!\d+\])/g)].every((m) => !m[1] || vistosT.has(m[1].toLowerCase()));

  b.sheets.forEach((s, si) => {
    if ([...s.charts, ...s.imgs].some((o) => o.anc)) ancorar(s); // aba que ainda não foi aberta
    const p = `xl/worksheets/sheet${si + 1}.xml`, rels = [], liga = (t, alvo, fora) => { rels.push(`<Relationship Id="rId${rels.length + 1}" Type="${R}/${t}" Target="${escA(alvo)}"${fora ? ' TargetMode="External"' : ''}/>`); return `rId${rels.length}`; };
    tipo(p, 'spreadsheetml.worksheet');
    const u = usado(s), tabs = tabelas.get(s), cabTab = new Map();
    for (const t of tabs) { // os títulos das colunas precisam ser textos únicos, iguais aos das células
      const vistos = new Set();
      t.nomes = t.cols.slice(0, t.a[3] - t.a[1] + 1).map((c, j) => { let n = t.cab ? String(exibir(valor(si, t.a[0], t.a[1] + j), estiloDe(s, t.a[0], t.a[1] + j), nat).t || '') : c.n || ''; n = n || `Coluna${j + 1}`; const base = n; for (let k = 2; vistos.has(n.toLowerCase()); k++) n = `${base}${k}`; vistos.add(n.toLowerCase()); if (t.cab) cabTab.set(`${t.a[0]}:${t.a[1] + j}`, n); return n; });
      while (t.nomes.length < t.a[3] - t.a[1] + 1) t.nomes.push(`Coluna${t.nomes.length + 1}`);
    }
    const celula = (x, r, c) => {
      const titulo = cabTab.get(`${r}:${c}`), val = x && 'v' in x ? valor(si, r, c) : '', st = x?.s || estiloDe(s, r, c), e = E.xf(st, val), a = `<c r="${addr(r, c)}"${e ? ` s="${e}"` : ''}`;
      const str = (t, rt) => { usos++; return `${a} t="s"><v>${textos.id(rt || `<si><t${/^\s|\s$|\n|  /.test(t) ? ' xml:space="preserve"' : ''}>${textoXml(t)}</t></si>`)}</v></c>`; };
      if (titulo != null) return str(titulo);
      if (!x || !('v' in x) || x.v === '' || x.v == null) return `${a}/>`;
      if (ehFormula(x) && (x.k !== undefined || bemEscrita(x.v)) && temTabelas(x.v)) {
        const t = tabs.find((y) => dentro(y.a, r, c)), f = `<f${x.fa ? ` t="array" ref="${x.fa}"` : ''}>${esc(toExcel(x.v, { arquivo: true, tabela: t?.n }))}</f>`;
        if (val instanceof Err) return `${a} t="e">${f}<v>${erroEmIngles(val)}</v></c>`;
        if (typeof val === 'number') return `${a}>${f}${isFinite(val) ? `<v>${val}</v>` : ''}</c>`;
        if (typeof val === 'boolean') return `${a} t="b">${f}<v>${val ? 1 : 0}</v></c>`;
        return `${a} t="str">${f}<v>${textoXml(String(val ?? ''))}</v></c>`;
      }
      const v = ehFormula(x) && x.k === undefined ? x.v : val;
      if (v instanceof Err) return `${a} t="e"><v>${erroEmIngles(v)}</v></c>`;
      if (typeof v === 'number') return isFinite(v) ? `${a}><v>${v}</v></c>` : `${a}/>`;
      if (typeof v === 'boolean') return `${a} t="b"><v>${v ? 1 : 0}</v></c>`;
      if (!x.rt) return str(String(v));
      let i = 0; const trechos = x.rt.map(([n, q]) => { const t = x.v.slice(i, i += n); return `<r>${q ? `<rPr>${E.fonteXml(q, 'rFont')}</rPr>` : ''}<t xml:space="preserve">${textoXml(t)}</t></r>`; });
      if (i < x.v.length) trechos.push(`<r><t xml:space="preserve">${textoXml(x.v.slice(i))}</t></r>`);
      return str('', `<si>${trechos.join('')}</si>`);
    };
    const linhas = [], ult = Math.max(u.r, ...Object.keys(s.rows).map(Number), ...tabs.map((t) => t.a[0]));
    for (let r = 0; r <= ult; r++) {
      const l = s.lin[r], x = s.rows[r], cab = tabs.filter((t) => t.cab && t.a[0] === r); if (!l && !x && !cab.length) continue;
      const cs = []; let fim = l ? l.length : 0; for (const t of cab) fim = Math.max(fim, t.a[3] + 1);
      for (let c = 0; c < fim; c++) if (l?.[c] || cabTab.has(`${r}:${c}`)) cs.push(celula(l?.[c], r, c));
      const e = x?.s ? E.xf(x.s) : 0, at = atrs({ s: e || null, customFormat: !!x?.s, ht: x?.h != null ? Math.min(409.5, x.h * 0.75) : null, hidden: !!(x?.o || x?.f), customHeight: x?.h != null && !x.a, outlineLevel: x?.g });
      if (cs.length || at) linhas.push(`<row r="${r + 1}"${at}${cs.length ? `>${cs.join('')}</row>` : '/>'}`);
    }
    // colunas: trechos seguidos iguais viram um <col> só
    const cols = [], dw = s.dw ?? CW, ate = Math.max(-1, ...Object.keys(s.cols).map(Number), ...Object.keys(s.colA).map(Number));
    const umaCol = (c) => { const a = s.colA[c], fimC = s.resto && c >= s.resto.de, w = s.cols[c] ?? (fimC ? s.resto.w : null), st = a?.s || (fimC && s.resto.s); return { width: caracteres(w ?? dw), style: st ? E.xf(st) || null : null, hidden: !!(a?.o || (fimC && s.resto.o && !(c in s.cols))), customWidth: w != null, outlineLevel: a?.g }; };
    const poeCol = (c, fimC) => { const o = umaCol(c); if (o.style == null && !o.hidden && !o.customWidth && !o.outlineLevel) return; const k = atrs(o), p0 = cols[cols.length - 1]; if (p0 && p0.k === k && p0.b === c - 1) p0.b = fimC; else cols.push({ a: c, b: fimC, k }); };
    for (let c = 0; c <= ate; c++) poeCol(c, c);
    if (s.resto) { for (let c = ate + 1; c < s.resto.de; c++) poeCol(c, c); poeCol(Math.max(ate + 1, s.resto.de), 16383); }

    const [fl, fc] = s.fz || [0, 0], canto = fl && fc ? 'bottomRight' : fl ? 'bottomLeft' : 'topRight', vista = atrs({ showGridLines: s.semGrade ? 0 : null, showRowColHeaders: s.semCab ? 0 : null, showZeros: s.semZeros ? 0 : null, tabSelected: si === b.active, zoomScale: s.zoom && s.zoom !== 100 ? s.zoom : null, zoomScaleNormal: s.zoom && s.zoom !== 100 ? s.zoom : null, workbookViewId: 0 });
    const filtrando = Object.values(s.filtro?.cols || {}).some((x) => x.v || x.x), cf = regrasXml(s, E, form), dv = s.dv || [];
    const links = (s.links || []).map((l) => `<hyperlink ref="${areaTxt(l.a)}"${l.u ? ` r:id="${liga('hyperlink', l.u, true)}"` : ''}${atrs({ location: l.l, tooltip: l.d })}/>`).join('');
    const P = s.pag || {}, margens = { left: 0.7, right: 0.7, top: 0.75, bottom: 0.75, header: 0.3, footer: 0.3, ...P.m };

    // gráficos e imagens
    let desenho = '';
    if (s.charts.length || s.imgs.length) {
      const k = ++nDes, dr = [], anc = []; const ligaD = (t, alvo) => { dr.push(`<Relationship Id="rId${dr.length + 1}" Type="${R}/${t}" Target="${alvo}"/>`); return `rId${dr.length}`; };
      const caixa = (o, i, dentroA) => anc.push(`<xdr:twoCellAnchor editAs="oneCell"><xdr:from>${ponto(s, o.x, o.y)}</xdr:from><xdr:to>${ponto(s, o.x + o.w, o.y + o.h)}</xdr:to>${dentroA}<xdr:clientData/></xdr:twoCellAnchor>`);
      s.charts.forEach((ch, i) => {
        const d = dados(ch, si); if (!d?.series.length) return;
        const g = ++nGraf; zip.file(`xl/charts/chart${g}.xml`, graficoXml(ch, d, s.name)); tipo(`xl/charts/chart${g}.xml`, 'drawingml.chart');
        caixa(ch, i, `<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Gráfico ${i + 1}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="${DML}/chart"><c:chart xmlns:c="${DML}/chart" r:id="${ligaD('chart', `../charts/chart${g}.xml`)}"/></a:graphicData></a:graphic></xdr:graphicFrame>`);
      });
      s.imgs.forEach((o, i) => {
        const m = /^data:image\/([\w+.-]+);base64,(.*)$/s.exec(o.src); if (!m) return;
        if (!midia.has(o.src)) { const e = { jpeg: 'jpeg', 'svg+xml': 'svg' }[m[1]] || m[1]; midia.set(o.src, `image${midia.size + 1}.${e}`); zip.file(`xl/media/${midia.get(o.src)}`, m[2], { base64: true }); }
        const cr = o.cr ? `<a:srcRect${atrs(Object.fromEntries(['l', 't', 'r', 'b'].map((q, j) => [q, Math.round(o.cr[j] * 1e5) || null])))}/>` : '';
        caixa(o, i, `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${s.charts.length + i + 2}" name="Imagem ${i + 1}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="${ligaD('image', `../media/${midia.get(o.src)}`)}"/>${cr}<a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm${o.rot ? ` rot="${Math.round(o.rot * 60000)}"` : ''}><a:off x="0" y="0"/><a:ext cx="${Math.round(o.w * 9525)}" cy="${Math.round(o.h * 9525)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>`);
      });
      zip.file(`xl/drawings/drawing${k}.xml`, `${CAB}<xdr:wsDr xmlns:xdr="${DML}/spreadsheetDrawing" xmlns:a="${DML}/main" xmlns:r="${R}">${anc.join('')}</xdr:wsDr>`); tipo(`xl/drawings/drawing${k}.xml`, 'drawing');
      zip.file(`xl/drawings/_rels/drawing${k}.xml.rels`, `${CAB}<Relationships xmlns="${PKG}/relationships">${dr.join('')}</Relationships>`);
      desenho = `<drawing r:id="${liga('drawing', `../drawings/drawing${k}.xml`)}"/>`;
    }
    // notas
    const notas = Object.entries(s.notas || {}).map(([a, t]) => ({ ...parseAddr(a), a, t })).sort((x, y) => x.r - y.r || x.c - y.c); let legado = '';
    if (notas.length) {
      const k = ++nNota;
      zip.file(`xl/comments${k}.xml`, `${CAB}<comments xmlns="${NS}"><authors><author>Cais</author></authors><commentList>${notas.map((n) => `<comment ref="${n.a}" authorId="0"><text><r><rPr><sz val="9"/><rFont val="Tahoma"/></rPr><t xml:space="preserve">${textoXml(n.t)}</t></r></text></comment>`).join('')}</commentList></comments>`); tipo(`xl/comments${k}.xml`, 'spreadsheetml.comments');
      zip.file(`xl/drawings/vmlDrawing${k}.vml`, `<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><o:shapelayout v:ext="edit"><o:idmap v:ext="edit" data="${k}"/></o:shapelayout><v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"><v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>${notas.map((n, i) => `<v:shape id="_x0000_s${k * 1024 + i + 1}" type="#_x0000_t202" style="position:absolute;margin-left:60pt;margin-top:2pt;width:140pt;height:70pt;z-index:${i + 1};visibility:hidden" fillcolor="#ffffe1" o:insetmode="auto"><v:fill color2="#ffffe1"/><v:shadow on="t" color="black" obscured="t"/><v:path o:connecttype="none"/><v:textbox style="mso-direction-alt:auto"><div style="text-align:left"></div></v:textbox><x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:Anchor>${n.c + 1}, 12, ${Math.max(0, n.r - 1)}, 8, ${n.c + 3}, 40, ${n.r + 4}, 8</x:Anchor><x:AutoFill>False</x:AutoFill><x:Row>${n.r}</x:Row><x:Column>${n.c}</x:Column></x:ClientData></v:shape>`).join('')}</xml>`);
      liga('comments', `../comments${k}.xml`); legado = `<legacyDrawing r:id="${liga('vmlDrawing', `../drawings/vmlDrawing${k}.vml`)}"/>`;
    }
    const partes = tabs.map((t) => {
      const k = ++nTab, at = (n) => escA(n.replace(/\n/g, '_x000a_')), dadosA = [t.a[0], t.a[1], t.a[2] - (t.tot ? 1 : 0), t.a[3]];
      const col = (n, j) => { const c = t.cols[j] || {}, d = `${c.f ? `<calculatedColumnFormula>${esc(c.f)}</calculatedColumnFormula>` : ''}${t.tot && c.tx ? `<totalsRowFormula>${esc(c.tx)}</totalsRowFormula>` : ''}`; return `<tableColumn id="${j + 1}" name="${at(n)}"${t.tot ? atrs({ totalsRowFunction: c.tf, totalsRowLabel: c.tl }) : ''}${d ? `>${d}</tableColumn>` : '/>'}`; };
      zip.file(`xl/tables/table${k}.xml`, `${CAB}<table xmlns="${NS}" id="${k}" name="${escA(t.n)}" displayName="${escA(t.n)}" ref="${areaTxt(t.a)}"${t.cab ? '' : ' headerRowCount="0"'}${t.tot ? ' totalsRowCount="1"' : ' totalsRowShown="0"'}>${t.filtro && t.cab ? filtroXml(dadosA, t.filtro) : ''}<tableColumns count="${t.nomes.length}">${t.nomes.map(col).join('')}</tableColumns><tableStyleInfo${t.est ? ` name="${escA(t.est)}"` : ''} showFirstColumn="${t.pc ? 1 : 0}" showLastColumn="${t.uc ? 1 : 0}" showRowStripes="${t.lin ? 1 : 0}" showColumnStripes="${t.col ? 1 : 0}"/></table>`); tipo(`xl/tables/table${k}.xml`, 'spreadsheetml.table');
      delete t.nomes;
      return `<tablePart r:id="${liga('table', `../tables/table${k}.xml`)}"/>`;
    });
    const dh = s.dh ?? RH, sp = `${s.cor ? corXml('tabColor', s.cor) : ''}${P.fit ? '<pageSetUpPr fitToPage="1"/>' : ''}`;
    zip.file(p, `${CAB}<worksheet xmlns="${NS}" xmlns:r="${R}">${sp || filtrando ? `<sheetPr${filtrando ? ' filterMode="1"' : ''}>${sp}</sheetPr>` : ''}<dimension ref="${u.r < 0 ? 'A1' : areaTxt([0, 0, u.r, u.c])}"/><sheetViews><sheetView${vista}>${fl || fc ? `<pane${atrs({ xSplit: fc || null, ySplit: fl || null, topLeftCell: addr(fl, fc), activePane: canto, state: 'frozen' })}/><selection pane="${canto}"/>` : ''}</sheetView></sheetViews><sheetFormatPr${atrs({ defaultColWidth: dw === 64 ? null : caracteres(dw), defaultRowHeight: dh * 0.75, customHeight: dh !== 20, zeroHeight: !!s.fimLin })}/>${cols.length ? `<cols>${cols.map((c) => `<col min="${c.a + 1}" max="${c.b + 1}"${c.k}/>`).join('')}</cols>` : ''}<sheetData>${linhas.join('')}</sheetData>${s.prot ? `<sheetProtection${atrs(s.prot)}/>` : ''}${s.filtro ? filtroXml(s.filtro.a, s.filtro.cols) : ''}${s.merges.length ? `<mergeCells count="${s.merges.length}">${s.merges.map((m) => `<mergeCell ref="${areaTxt(m)}"/>`).join('')}</mergeCells>` : ''}${cf.xml}${dv.length ? `<dataValidations count="${dv.length}">${dv.map((v) => `<dataValidation${atrs(v.a)} sqref="${v.refs.map(areaTxt).join(' ')}">${v.f1 != null ? `<formula1>${esc(form(v.f1))}</formula1>` : ''}${v.f2 != null ? `<formula2>${esc(form(v.f2))}</formula2>` : ''}</dataValidation>`).join('')}</dataValidations>` : ''}${links ? `<hyperlinks>${links}</hyperlinks>` : ''}${P.o ? `<printOptions${atrs(P.o)}/>` : ''}<pageMargins${atrs(margens)}/>${P.s ? `<pageSetup${atrs(P.s)}/>` : ''}${P.hf ? `<headerFooter${atrs(P.hf.a || {})}>${P.hf.t.map(([n, t]) => `<${n}>${esc(t)}</${n}>`).join('')}</headerFooter>` : ''}${desenho}${legado}${partes.length ? `<tableParts count="${partes.length}">${partes.join('')}</tableParts>` : ''}${cf.ext ? `<extLst><ext xmlns:x14="${X14}" uri="{78C0D931-6437-407d-A8EE-F0AAD7539E65}"><x14:conditionalFormattings>${cf.ext}</x14:conditionalFormattings></ext></extLst>` : ''}</worksheet>`);
    if (rels.length) zip.file(`xl/worksheets/_rels/sheet${si + 1}.xml.rels`, `${CAB}<Relationships xmlns="${PKG}/relationships">${rels.join('')}</Relationships>`);
    if (s.filtro) nomes.push(`<definedName name="_xlnm._FilterDatabase" localSheetId="${si}" hidden="1">${esc(`${citaAba(s.name)}!${fixo(s.filtro.a)}`)}</definedName>`);
  });
  for (const n of b.nomes || []) if (bemEscrita(n.f) || /^_xlnm\./.test(n.n)) nomes.push(`<definedName name="${escA(n.n)}"${n.aba != null ? ` localSheetId="${n.aba}"` : ''}${n.h ? ' hidden="1"' : ''}>${esc(form(n.f))}</definedName>`);

  zip.file('xl/styles.xml', E.xml()); tipo('xl/styles.xml', 'spreadsheetml.styles');
  zip.file('xl/sharedStrings.xml', `${CAB}<sst xmlns="${NS}" count="${usos}" uniqueCount="${textos.l.length}">${textos.l.join('')}</sst>`); tipo('xl/sharedStrings.xml', 'spreadsheetml.sharedStrings');
  if (b.tema) { zip.file('xl/theme/theme1.xml', b.tema); tipo('xl/theme/theme1.xml', 'theme'); }
  zip.file('xl/workbook.xml', `${CAB}<workbook xmlns="${NS}" xmlns:r="${R}"><workbookPr/><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="17000"${b.active ? ` activeTab="${b.active}"` : ''}/></bookViews><sheets>${nomesAba.map((n, i) => `<sheet name="${escA(n)}" sheetId="${i + 1}"${b.sheets[i].est ? ` state="${b.sheets[i].est}"` : ''} r:id="rId${i + 1}"/>`).join('')}</sheets>${nomes.length ? `<definedNames>${nomes.join('')}</definedNames>` : ''}<calcPr calcId="191029"${b.iter ? ' iterate="1"' : ''} fullCalcOnLoad="1"/></workbook>`);
  const base = b.sheets.length, extras = [['styles', 'styles.xml'], ['sharedStrings', 'sharedStrings.xml'], ...(b.tema ? [['theme', 'theme/theme1.xml']] : [])];
  zip.file('xl/_rels/workbook.xml.rels', `${CAB}<Relationships xmlns="${PKG}/relationships">${b.sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}${extras.map(([t, a], i) => `<Relationship Id="rId${base + i + 1}" Type="${R}/${t}" Target="${a}"/>`).join('')}</Relationships>`);
  const agora = `${new Date().toISOString().slice(0, 19)}Z`;
  zip.file('docProps/core.xml', `${CAB}<cp:coreProperties xmlns:cp="${PKG}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dcterms:created xsi:type="dcterms:W3CDTF">${agora}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${agora}</dcterms:modified></cp:coreProperties>`);
  zip.file('docProps/app.xml', `${CAB}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>`);
  zip.file('_rels/.rels', `${CAB}<Relationships xmlns="${PKG}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="${PKG}/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${R}/extended-properties" Target="docProps/app.xml"/></Relationships>`);
  const exts = [...new Set([...midia.values()].map((n) => n.split('.').pop()))].map((e) => `<Default Extension="${e}" ContentType="image/${{ svg: 'svg+xml' }[e] || e}"/>`).join('');
  zip.file('[Content_Types].xml', `${CAB}<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/>${exts}<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${tipos.join('')}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`);
  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 }, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
