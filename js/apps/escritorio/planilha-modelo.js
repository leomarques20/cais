// Modelo das Planilhas em memória. As células e as linhas nunca mudam no lugar: cada edição troca a linha inteira por uma
// cópia, então guardar um passo do desfazer é só copiar as listas (nada de converter a planilha toda em texto).
import { interna, soEstilo, VAZIO } from './planilha-formato.js';
import { addr, parseAddr, ajustarRefs, moverTrecho, renomearAba } from './formulas.js';

export const HW = 46, HH = 24;  // cabeçalhos das linhas e das colunas (px)
export const CW = 100, RH = 24; // coluna e linha padrão das planilhas do Cais (px); as do Excel trazem as próprias (dw, dh)
/*
 * Aba: name, lin[r][c] = célula, cols {c: largura px}, colA {c: {s: estilo, o: oculta, g: nível}}, resto {de, w, s, o} (colunas até o fim da folha),
 * rows {r: {h: altura px, a: automática, o: oculta, f: oculta pelo filtro, s: estilo, g: nível}}, merges [[r0, c0, r1, c1]], charts, imgs, e se houver:
 * dw/dh (tamanhos padrão), base (estilo padrão), fz [linhas, colunas] congeladas, semGrade, zoom, cf, dv, links, notas, tabs, filtro, cor, est, pag, prot.
 * Célula: v (valor ou "=fórmula"), s (estilo), k (resultado que veio do arquivo), x (texto literal, mesmo começando por "="), rt (trechos formatados), fa (faixa de fórmula de matriz).
 */
export const novaAba = (name = 'Planilha 1') => ({ name, lin: [], cols: {}, colA: {}, rows: {}, merges: [], charts: [], imgs: [], nrows: 100, ncols: 26 });
export const novoLivro = () => ({ v: 2, sheets: [novaAba()], active: 0 });

export const cel = (s, r, c) => s.lin[r]?.[c];
export const ehFormula = (x) => typeof x?.v === 'string' && x.v[0] === '=' && !x.x && x.v.length > 1;
export function poe(s, r, c, x) {
  const l = s.lin[r] ? s.lin[r].slice() : [];
  if (x) l[c] = x; else delete l[c];
  s.lin[r] = l;
}
/** Estilo que a célula vazia mostra: o da linha, o da coluna ou o padrão da aba. */
export const fundoDe = (s, r, c) => s.rows[r]?.s || s.colA[c]?.s || (s.resto && c >= s.resto.de && s.resto.s) || s.base || VAZIO;
export const estiloDe = (s, r, c) => s.lin[r]?.[c]?.s || fundoDe(s, r, c);
/** Última linha e coluna com alguma célula. */
export function usado(s, soValores = false) {
  let R = -1, C = -1;
  s.lin.forEach((l, r) => { if (!l) return; let c = l.length - 1; while (c >= 0 && !(soValores ? l[c] && 'v' in l[c] : l[c])) c--; if (c >= 0) { R = r; if (c > C) C = c; } });
  return { r: R, c: C };
}
export const larguraDe = (s, c) => { const fim = s.resto && c >= s.resto.de; return s.colA[c]?.o || (fim && s.resto.o && !(c in s.cols)) ? 0 : s.cols[c] ?? (fim ? s.resto.w : null) ?? s.dw ?? CW; };
export const alturaDe = (s, r) => { const x = s.rows[r]; return x?.o || x?.f ? 0 : x?.h ?? s.dh ?? RH; };
export const somaLarguras = (s, a, b) => { let t = 0; for (let c = a; c < b; c++) t += larguraDe(s, c); return t; };
export const somaAlturas = (s, a, b) => { let t = 0; for (let r = a; r < b; r++) t += alturaDe(s, r); return t; };

/** Põe gráficos e imagens do arquivo nas células em que estavam ancorados (anc: coluna, sobra, linha, sobra do começo e do fim, em px). "fim" solta a âncora: dali em diante valem x, y, w e h. */
export function ancorar(s, fim = false) {
  const coloca = (o) => {
    if (!o.anc) return o;
    const [c0, dx, r0, dy, c1, ex, r1, ey] = o.anc, x = Math.round(HW + somaLarguras(s, 0, c0) + dx), y = Math.round(HH + somaAlturas(s, 0, r0) + dy);
    const n = { ...o, x, y, ...(c1 == null ? {} : { w: Math.max(8, Math.round(HW + somaLarguras(s, 0, c1) + ex - x)), h: Math.max(8, Math.round(HH + somaAlturas(s, 0, r1) + ey - y)) }) };
    if (fim) delete n.anc;
    return n;
  };
  s.charts = s.charts.map(coloca); s.imgs = s.imgs.map(coloca);
}

// ------------------------------------------------------------------ áreas e mesclagens ([r0, c0, r1, c1])
export const dentro = (a, r, c) => r >= a[0] && r <= a[2] && c >= a[1] && c <= a[3];
export const cruza = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
export const mesclaEm = (s, r, c) => s.merges.find((m) => dentro(m, r, c));
/** Aumenta a área até nenhuma mesclagem ficar cortada. */
export function envolver(s, a) {
  let x = a.slice(), mudou = true;
  while (mudou) { mudou = false; for (const m of s.merges) if (cruza(m, x) && (m[0] < x[0] || m[1] < x[1] || m[2] > x[2] || m[3] > x[3])) { x = [Math.min(x[0], m[0]), Math.min(x[1], m[1]), Math.max(x[2], m[2]), Math.max(x[3], m[3])]; mudou = true; } }
  return x;
}
export const areaTxt = (a) => (a[0] === a[2] && a[1] === a[3] ? addr(a[0], a[1]) : `${addr(a[0], a[1])}:${addr(a[2], a[3])}`);

// ------------------------------------------------------------------ desfazer
/** Cópia rasa do livro: guarda as listas, sem duplicar linhas nem células. */
export const foto = (b) => ({ ...b, sheets: b.sheets.map((s) => ({ ...s, lin: s.lin.slice(), cols: { ...s.cols }, colA: { ...s.colA }, rows: { ...s.rows }, merges: s.merges.slice(), charts: s.charts.map((c) => ({ ...c })), imgs: s.imgs.map((c) => ({ ...c })) })) });

// ------------------------------------------------------------------ arquivo .cplan
export function paraJSON(b) {
  const ids = new Map(), estilos = [];
  const id = (s) => { if (!ids.has(s)) { ids.set(s, estilos.length); estilos.push(s); } return ids.get(s); };
  const comId = (o) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, x?.s ? { ...x, s: id(x.s) } : x]));
  const sheets = b.sheets.map(({ lin, ...s }) => {
    const cells = {};
    lin.forEach((l, r) => l?.forEach((x, c) => { if (x) cells[addr(r, c)] = x.s ? { ...x, s: id(x.s) } : x; }));
    return { ...s, cells, colA: comId(s.colA), rows: comId(s.rows), ...(s.resto?.s ? { resto: { ...s.resto, s: id(s.resto.s) } } : {}), ...(s.base ? { base: id(s.base) } : {}) };
  });
  return JSON.stringify({ ...b, v: 2, sheets, estilos });
}
/** Estilo salvo pela primeira versão das Planilhas: tamanho em px e borda única. */
function estiloAntigo({ sz, bd, ...s }) {
  if (sz) s.fs = Math.round(sz * 7.5) / 10;
  if (bd) s.br = { l: ['thin'], r: ['thin'], t: ['thin'], b: ['thin'] };
  return s;
}
export function deJSON(txt) {
  const b = JSON.parse(txt), lista = (b.estilos || []).map(interna);
  const est = (s) => (s == null ? undefined : typeof s === 'number' ? lista[s] : interna(estiloAntigo(s)));
  const comEst = (o) => { for (const x of Object.values(o || {})) if (x.s != null) x.s = est(x.s); return o || {}; };
  b.sheets = (b.sheets || []).map(({ cells = {}, ...s }) => {
    const n = { ...novaAba(s.name), ...s, lin: [], colA: comEst(s.colA), rows: comEst(s.rows) };
    if (n.resto) n.resto.s = est(n.resto.s);
    if (n.base != null) n.base = est(n.base);
    for (const [a, x] of Object.entries(cells)) {
      const p = parseAddr(a); if (!p) continue;
      const st = est(x.s);
      (n.lin[p.r] ||= [])[p.c] = 'v' in x ? (st ? { ...x, s: st } : x) : soEstilo(st || VAZIO);
    }
    return n;
  });
  delete b.estilos;
  if (!b.sheets.length) b.sheets = [novaAba()];
  b.active = Math.min(b.active || 0, b.sheets.length - 1);
  return { ...b, v: 2 };
}

// ------------------------------------------------------------------ inserir e apagar linhas e colunas
export function moverArea(a, eixo, de, qtd) {
  const i = eixo === 'r' ? 0 : 1, t = moverTrecho(a[i], a[i + 2], de, qtd);
  if (!t) return null;
  const n = a.slice(); [n[i], n[i + 2]] = t;
  return n;
}
/** Aplica fn às fórmulas do livro todo (células, nomes, regras e gráficos). fn(fórmula, nome da aba) → fórmula. */
function cadaFormula(b, fn) {
  for (const s of b.sheets) {
    const f = (x) => (typeof x === 'string' && x[0] === '=' ? fn(x, s.name) : x);
    s.lin.forEach((l, r) => {
      let n = null;
      l?.forEach((x, c) => { if (!ehFormula(x)) return; const v = fn(x.v, s.name); if (v !== x.v) { n ||= l.slice(); n[c] = { ...x, v }; } });
      if (n) s.lin[r] = n;
    });
    if (s.cf) s.cf = s.cf.map((x) => (x.f?.length ? { ...x, f: x.f.map(f) } : x));
    if (s.dv) s.dv = s.dv.map((x) => ({ ...x, f1: f(x.f1), f2: f(x.f2) }));
    s.charts = s.charts.map((c) => (c.sers ? { ...c, sers: c.sers.map((x) => ({ ...x, n: f(x.n), cat: f(x.cat), val: f(x.val) })) } : { ...c, range: f(`=${c.range}`).slice(1) }));
  }
  if (b.nomes) b.nomes = b.nomes.map((n) => ({ ...n, f: fn(n.f, b.sheets[n.aba ?? 0]?.name || '') }));
}
/** Insere (qtd > 0) ou apaga (qtd < 0) linhas (eixo 'r') ou colunas ('c') a partir de "de", levando junto tudo o que depende da posição. */
export function inserirApagar(b, si, eixo, de, qtd) {
  const s = b.sheets[si], linhas = eixo === 'r';
  const px = (linhas ? somaAlturas : somaLarguras)(s, 0, de), antes = qtd < 0 ? (linhas ? somaAlturas : somaLarguras)(s, de, de - qtd) : 0;
  const molde = de - 1; // a linha ou coluna nova copia a formatação da anterior, como no Excel
  const nova = (x) => (x?.s && x.s !== VAZIO ? soEstilo(x.s) : undefined);
  const chaves = (o, copia) => { const n = {}; for (const [k, x] of Object.entries(o)) { const i = Number(k), t = moverTrecho(i, i, de, qtd); if (t) n[t[0]] = x; } if (qtd > 0 && o[molde] != null) for (let k = 0; k < qtd; k++) n[de + k] = copia(o[molde]); return n; };
  const semOculta = ({ o, f, ...x }) => x;
  if (linhas) {
    if (s.lin.length > de) { if (qtd > 0) s.lin.splice(de, 0, ...Array.from({ length: qtd }, () => undefined)); else s.lin.splice(de, -qtd); }
    if (qtd > 0 && s.lin[molde]) for (let k = 0; k < qtd; k++) { const l = []; s.lin[molde].forEach((x, c) => { const n = nova(x); if (n) l[c] = n; }); if (l.length) s.lin[de + k] = l; }
    s.rows = chaves(s.rows, semOculta);
    s.nrows = Math.max(1, s.nrows + qtd);
  } else {
    s.lin.forEach((l, r) => { if (!l || l.length < de) return; const n = l.slice(); if (n.length < de) n.length = de; if (qtd > 0) n.splice(de, 0, ...Array.from({ length: qtd }, () => nova(l[molde]))); else n.splice(de, -qtd); s.lin[r] = n; });
    s.cols = chaves(s.cols, (x) => x);
    s.colA = chaves(s.colA, semOculta);
    if (s.resto) { const t = moverTrecho(s.resto.de, 16383, de, qtd); s.resto = t && { ...s.resto, de: t[0] }; }
    s.ncols = Math.max(1, s.ncols + qtd);
  }
  const area = (a) => moverArea(a, eixo, de, qtd), areas = (l) => l.map(area).filter(Boolean);
  s.merges = areas(s.merges).filter((m) => m[0] !== m[2] || m[1] !== m[3]);
  for (const k of ['cf', 'dv']) if (s[k]) s[k] = s[k].map((x) => ({ ...x, refs: areas(x.refs) })).filter((x) => x.refs.length);
  if (s.links) s.links = s.links.map((x) => ({ ...x, a: area(x.a) })).filter((x) => x.a);
  if (s.notas) s.notas = Object.fromEntries(Object.entries(s.notas).map(([a, t]) => { const p = parseAddr(a), n = area([p.r, p.c, p.r, p.c]); return n && [addr(n[0], n[1]), t]; }).filter(Boolean));
  if (s.filtro) { const a = area(s.filtro.a); s.filtro = a && a[2] > a[0] ? { ...s.filtro, a, cols: linhas ? s.filtro.cols : {} } : undefined; }
  if (s.tabs) {
    s.tabs = s.tabs.map((t) => {
      const a = area(t.a); if (!a || (linhas && qtd < 0 && t.cab && t.a[0] >= de && t.a[0] < de - qtd)) return null;
      if (linhas) return { ...t, a };
      const cols = t.cols.slice(), k = de - t.a[1];
      if (qtd > 0 && k > 0 && k < cols.length) cols.splice(k, 0, ...Array.from({ length: qtd }, () => ({})));
      else if (qtd < 0) cols.splice(Math.max(0, k), Math.max(0, Math.min(cols.length, k - qtd) - Math.max(0, k)));
      return { ...t, a, cols };
    }).filter(Boolean);
  }
  if (s.fz) { const i = linhas ? 0 : 1, t = moverTrecho(0, s.fz[i] - 1, de, qtd); s.fz = s.fz.slice(); if (s.fz[i]) s.fz[i] = t ? t[1] + 1 : 0; }
  cadaFormula(b, (f, aba) => ajustarRefs(f, eixo, de, qtd, s.name, aba));
  // gráficos e imagens andam com as células
  const d = qtd > 0 ? (linhas ? somaAlturas : somaLarguras)(s, de, de + qtd) : -antes, k = linhas ? 'y' : 'x', orig = linhas ? HH : HW;
  for (const lista of ['charts', 'imgs']) s[lista] = s[lista].map((o) => (o[k] - orig >= px ? { ...o, [k]: Math.max(orig, qtd > 0 ? o[k] + d : Math.max(orig + px, o[k] + d)) } : o));
}
export function trocarNomeAba(b, si, novo) {
  const antigo = b.sheets[si].name;
  b.sheets[si].name = novo;
  cadaFormula(b, (f) => renomearAba(f, antigo, novo));
}
