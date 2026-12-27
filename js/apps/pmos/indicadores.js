import { h, clamp } from '../../util.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, novoId } from './kit.js';
import { group, select, escHTML, ico } from '../escritorio/comum.js';
import { areaAuto, aviso, baixarCSV, campoPessoa, encher, estiloComum, estreita, historico, ib, menuEditar, nomeDoc, plural, segmentos, teclas, topoDetalhes } from './kanban.js';

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MES3 = MESES.map((m) => m[0].toUpperCase() + m.slice(1)), MESN = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const PERIODOS = { Mensal: 1, Bimestral: 2, Trimestral: 3, Quadrimestral: 4, Semestral: 6, Anual: 12 };
const CONSOLIDA = { media: 'Média dos períodos', soma: 'Soma no ano', ultimo: 'Último valor' };
const FAROL = {
  ok: ['Na meta', '#34c759', '<circle cx="10" cy="10" r="8" fill="var(--c)" stroke="none"/><path d="m6.4 10.3 2.4 2.4 4.8-5.2" stroke="#fff" stroke-width="2"/>'],
  atencao: ['Atenção', '#ff9500', '<path d="M10 2.6 18.4 17H1.6z" fill="var(--c)" stroke="var(--c)"/><path d="M10 8v4M10 14.4v.1" stroke="#fff" stroke-width="2"/>'],
  critico: ['Crítico', '#ff3b30', '<path d="M6.8 2h6.4L18 6.8v6.4L13.2 18H6.8L2 13.2V6.8z" fill="var(--c)" stroke="none"/><path d="m7.2 7.2 5.6 5.6M12.8 7.2l-5.6 5.6" stroke="#fff" stroke-width="2"/>'],
  vazio: ['Sem dados', '#8e8e93', '<circle cx="10" cy="10" r="7.2" stroke="var(--c)" stroke-width="1.8" stroke-dasharray="3 3"/>'],
};
const anoHoje = () => new Date().getFullYear();

// ================================================================= números
const num = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
/** Lê número digitado ou colado: 1.234,5 · 12,5 · 12.5 · R$ 10 · 85%. */
function lerNumero(t) {
  let s = String(t ?? '').replace(/[^\d.,-]/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  return s && s !== '-' ? num(s) : null;
}
const dec = (v, n = 2) => v.toLocaleString('pt-BR', { maximumFractionDigits: n });
function comUnidade(v, un = '', curto = false) {
  if (v == null) return '—';
  const u = un.trim(), t = curto && Math.abs(v) >= 1e5 ? v.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }) : /^R\$/.test(u) && !Number.isInteger(v) ? v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : dec(v, curto && Math.abs(v) >= 100 ? 1 : 2);
  return /^R\$/.test(u) ? `R$ ${t}` : u === '%' ? `${t}%` : u ? `${t} ${u}` : t;
}

// ================================================================= fórmulas (a mesma sintaxe do PMOS, sem executar código do arquivo)
const FUNCOES = ['abs', 'ceil', 'floor', 'round', 'trunc', 'max', 'min', 'pow', 'sqrt', 'log', 'log10', 'exp', 'sign'];
const memoF = new Map();
/** Devolve { calc(variáveis), vars } ou lança um erro com a explicação. */
function compilar(src) {
  if (memoF.has(src)) { const m = memoF.get(src); if (m.erro) throw m.erro; return m; }
  const re = /\s*(?:(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+)|([\p{L}_$][\p{L}\p{N}_$]*(?:\.[\p{L}_$][\p{L}\p{N}_$]*)?)|(\*\*|<=|>=|[=!]==?|&&|\|\||[-+*/%()<>?:,!]))/uy, tk = [], vars = new Set();
  let i = 0;
  const guardar = (m) => { memoF.set(src, m); if (m.erro) throw m.erro; return m; };
  try {
    while (re.lastIndex < src.trimEnd().length) { const p = re.lastIndex, m = re.exec(src); if (!m) throw new Error(`não entendi “${src.slice(p).trim().slice(0, 12)}”`); tk.push(m[1] ? { n: Number(m[1]) } : m[2] ? { id: m[2] } : { s: m[3] }); }
    const ve = (...s) => s.includes(tk[i]?.s), come = (s) => { if (!ve(s)) throw new Error(tk[i] ? `esperava “${s}”` : 'a fórmula está incompleta'); i++; };
    const bin = (prox, ops) => () => { let a = prox(); while (tk[i] && ops[tk[i].s]) { const f = ops[tk[i++].s], x = a, y = prox(); a = (e) => f(x(e), y(e)); } return a; };
    const args = () => { const l = []; come('('); while (!ve(')')) { l.push(tern()); if (!ve(')')) come(','); } come(')'); return l; };
    const prim = () => {
      const t = tk[i++];
      if (!t) throw new Error('a fórmula está incompleta');
      if (t.n !== undefined) return () => t.n;
      if (t.s === '(') { const a = tern(); come(')'); return a; }
      if (t.s === '-') { const a = potencia(); return (e) => -a(e); }
      if (t.s === '+') return potencia();
      if (t.s === '!') { const a = prim(); return (e) => Number(!a(e)); }
      if (!t.id) throw new Error(`não esperava “${t.s}”`);
      const nome = t.id.replace(/^Math\./, '');
      if (t.id.startsWith('Math.') && ['PI', 'E'].includes(nome)) return () => Math[nome];
      if (ve('(')) { if (!FUNCOES.includes(nome)) throw new Error(`a função “${nome}” não existe`); const l = args(); return (e) => Math[nome](...l.map((a) => a(e))); }
      if (t.id.includes('.')) throw new Error(`não entendi “${t.id}”`);
      vars.add(t.id); return (e) => Number(e[t.id] ?? 0);
    };
    const potencia = () => { const a = prim(); if (!ve('**')) return a; i++; const b = potencia(); return (e) => a(e) ** b(e); };
    const mult = bin(potencia, { '*': (a, b) => a * b, '/': (a, b) => a / b, '%': (a, b) => a % b }), soma = bin(mult, { '+': (a, b) => a + b, '-': (a, b) => a - b });
    const rel = bin(soma, { '<': (a, b) => Number(a < b), '>': (a, b) => Number(a > b), '<=': (a, b) => Number(a <= b), '>=': (a, b) => Number(a >= b) }), igual = bin(rel, { '==': (a, b) => Number(a === b), '===': (a, b) => Number(a === b), '!=': (a, b) => Number(a !== b), '!==': (a, b) => Number(a !== b) });
    const e1 = bin(igual, { '&&': (a, b) => a && b }), ou = bin(e1, { '||': (a, b) => a || b });
    function tern() { const c = ou(); if (!ve('?')) return c; i++; const a = tern(); come(':'); const b = tern(); return (e) => (c(e) ? a(e) : b(e)); }
    if (!tk.length) throw new Error('escreva a fórmula');
    const calc = tern();
    if (i < tk.length) throw new Error(`não esperava “${tk[i].s || tk[i].id || tk[i].n}”`);
    return guardar({ vars: [...vars], calc: (env) => { const r = calc(env); return Number.isFinite(r) ? Number(r.toFixed(2)) : null; } });
  } catch (erro) { return guardar({ erro }); }
}
/** Aceita o jeito brasileiro de escrever (× ÷ ^ 0,5 máximo) e guarda do jeito que o PMOS calcula. */
const arrumarFormula = (t) => t.replace(/([\d)]\s*)x(?=\s*[\d(])/g, '$1*').replace(/×/g, '*').replace(/÷/g, '/').replace(/\^/g, '**').replace(/(\d),(\d)/g, (m, a, b, p, s) => (/(max|min|pow)\([^()]*$/.test(s.slice(0, p + 1)) ? m : `${a}.${b}`)).replace(new RegExp(`(^|[^.\\w])(${FUNCOES.join('|')})\\(`, 'g'), '$1Math.$2(').trim();

// ================================================================= cálculo
const mapa = (o) => Object.fromEntries(MESES.map((m) => [m, num(o?.[m])]));
const anoVazio = (meta = 0) => ({ meta, real: mapa(), vars: {}, notas: {} });
const doAno = (i, ano) => i.anos[ano] || anoVazio(metaDe(i, ano));
const metaDe = (i, ano) => { const k = Object.keys(i.anos).map(Number).sort((a, b) => b - a); return i.anos[k.find((a) => a <= ano) ?? k.at(-1)]?.meta ?? 0; };
const pede = (i, k) => (k + 1) % (PERIODOS[i.periodicity] || 1) === 0;
const partes = (i) => 12 / (PERIODOS[i.periodicity] || 1);
const calcula = (i) => !!(i.autoCalculate && i.formula.trim() && i.variables.length);
function valor(i, ano, m) {
  const a = doAno(i, ano);
  if (!calcula(i)) return a.real[m];
  const env = {};
  for (const v of i.variables) { const x = a.vars[v]?.[m]; if (x == null) return a.real[m]; env[v] = x; }
  try { return compilar(i.formula).calc(env); } catch { return a.real[m]; }
}
const valores = (i, ano) => MESES.map((m) => valor(i, ano, m));
/** Quanto da meta foi alcançado, em %. Na polaridade negativa, ficar abaixo da meta é bom. */
function atinge(v, meta, i) {
  if (v == null || meta == null) return null;
  if (i.polarity === 'negativa') return v <= meta ? (v > 0 && meta > 0 ? Math.min(200, (meta / v) * 100) : 100) : meta <= 0 ? 0 : (meta / v) * 100;
  return meta <= 0 ? (v >= meta ? 100 : 0) : (v / meta) * 100;
}
const metaMes = (i, ano) => { const t = doAno(i, ano).meta; return i.consolidar === 'soma' ? t / partes(i) : t; };
const farolDe = (p, i) => (p == null ? 'vazio' : p >= 99.995 ? 'ok' : p >= i.tol ? 'atencao' : 'critico');
function leitura(i, ano) {
  const vs = valores(i, ano), com = vs.filter((v) => v != null), n = com.length, meta = doAno(i, ano).meta;
  const atual = !n ? null : i.consolidar === 'soma' ? com.reduce((a, b) => a + b, 0) : i.consolidar === 'ultimo' ? com.at(-1) : com.reduce((a, b) => a + b, 0) / n;
  const ref = i.consolidar === 'soma' ? (meta / partes(i)) * Math.min(n, partes(i)) : meta, pct = atinge(atual, ref, i), k = vs.findLastIndex((v) => v != null), ant = vs.slice(0, Math.max(0, k)).findLast((v) => v != null);
  return { vs, n, meta, ref, atual: atual == null ? null : Number(atual.toFixed(2)), pct, farol: farolDe(pct, i), ult: k, delta: k > 0 && ant != null ? Number((vs[k] - ant).toFixed(4)) : null, antes: k > 0 ? vs.slice(0, k).findLastIndex((v) => v != null) : -1 };
}
/** Períodos já encerrados e ainda sem resultado. */
function pendentes(i, ano) {
  const h0 = new Date(), lim = ano < h0.getFullYear() ? 12 : ano > h0.getFullYear() ? 0 : h0.getMonth();
  return MESES.map((m, k) => k).filter((k) => k < lim && pede(i, k) && valor(i, ano, MESES[k]) == null);
}

// ================================================================= modelos
const ind = (x = {}) => ({
  id: novoId('ind'), name: '', code: '', unit: '%', periodicity: 'Mensal', polarity: 'positiva', formula: '', autoCalculate: false, variables: [], responsibleName: '', responsibleDept: '', consolidar: 'media', tol: 80, ...x, anos: x.anos || { [anoHoje()]: anoVazio(x.meta ?? 0) },
});
const exemplo = (x, serie, vars) => { // preenche até o mês passado (mínimo de seis meses, para o gráfico fazer sentido)
  const n = clamp(new Date().getMonth(), 6, 12), a = anoVazio(x.meta), i = ind({ ...x, anos: { [anoHoje()]: a } });
  MESES.slice(0, n).forEach((m, k) => { if (!pede(i, k)) return; if (vars) for (const [v, l] of Object.entries(vars)) (a.vars[v] ||= mapa())[m] = l[k % l.length]; else a.real[m] = serie[k % serie.length]; });
  if (vars) MESES.forEach((m) => { a.real[m] = valor(i, anoHoje(), m); });
  delete i.meta;
  return i;
};
const MODELOS = {
  vazio: () => ({ indicators: [], ano: anoHoje() }),
  atendimento: () => ({ ano: anoHoje(), indicators: [
    exemplo({ name: 'Pedidos atendidos no prazo', code: 'AT-01', unit: '%', meta: 90, formula: '(no_prazo / recebidos) * 100', autoCalculate: true, variables: ['no_prazo', 'recebidos'], responsibleName: 'Ana Souza', responsibleDept: 'Atendimento' }, null, { no_prazo: [402, 431, 455, 448, 470, 489, 512, 498, 505, 521, 530, 526], recebidos: [498, 510, 520, 506, 518, 530, 548, 531, 540, 552, 561, 558] }),
    exemplo({ name: 'Tempo médio de resposta', code: 'AT-02', unit: 'dias', meta: 5, polarity: 'negativa', responsibleName: 'Bruno Lima', responsibleDept: 'Atendimento' }, [8.2, 7.9, 7.1, 6.8, 6.1, 5.8, 5.4, 5.6, 5.2, 4.9, 4.8, 4.7]),
    exemplo({ name: 'Satisfação de quem usa o serviço', code: 'QL-01', unit: '%', meta: 85, periodicity: 'Trimestral', responsibleName: 'Carla Dias', responsibleDept: 'Qualidade' }, [0, 0, 82, 0, 0, 86, 0, 0, 88, 0, 0, 90]),
    exemplo({ name: 'Reclamações recebidas', code: 'QL-02', unit: '', meta: 20, polarity: 'negativa', responsibleName: 'Carla Dias', responsibleDept: 'Qualidade' }, [31, 28, 33, 30, 27, 29, 26, 30, 28, 25, 27, 26]),
  ] }),
  projeto: () => ({ ano: anoHoje(), indicators: [
    exemplo({ name: 'Entregas concluídas no prazo', code: 'PJ-01', unit: '%', meta: 95, responsibleDept: 'Escritório de projetos' }, [100, 96, 91, 88, 92, 94, 96, 97, 95, 96, 98, 97]),
    exemplo({ name: 'Orçamento executado', code: 'PJ-02', unit: '%', meta: 100, consolidar: 'ultimo', responsibleDept: 'Financeiro' }, [4, 11, 19, 28, 36, 45, 55, 63, 71, 80, 89, 97]),
    exemplo({ name: 'Pessoas capacitadas', code: 'PJ-03', unit: 'pessoas', meta: 240, consolidar: 'soma', responsibleDept: 'Escritório de projetos' }, [12, 25, 18, 22, 30, 14, 26, 21, 19, 24, 20, 15]),
    exemplo({ name: 'Riscos altos em aberto', code: 'PJ-04', unit: 'riscos', meta: 2, polarity: 'negativa', consolidar: 'ultimo', responsibleDept: 'Escritório de projetos' }, [5, 5, 4, 4, 3, 3, 2, 3, 2, 2, 1, 1]),
  ] }),
};
const faisca = (vs, meta, w = 120, a = 34, cor = 'var(--accent)') => {
  const k = vs.map((v, i) => [i, v]).filter(([, v]) => v != null);
  if (!k.length) return `<svg viewBox="0 0 ${w} ${a}" class="ind-faisca"><path d="M2 ${a / 2}h${w - 4}" stroke="var(--pm-line, #ddd)" stroke-width="1.5"/></svg>`;
  const t = [...k.map(([, v]) => v), meta], lo = Math.min(...t), hi = Math.max(...t), y = (v) => a - 5 - ((v - lo) / (hi - lo || 1)) * (a - 10), x = (i) => 4 + (i / 11) * (w - 8), [ui, uv] = k.at(-1);
  return `<svg viewBox="0 0 ${w} ${a}" class="ind-faisca" preserveAspectRatio="xMinYMid meet"><path d="M2 ${y(meta).toFixed(1)}h${w - 4}" stroke="currentColor" stroke-opacity=".28" stroke-width="1"/><path d="M${k.map(([i, v]) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L')}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(ui).toFixed(1)}" cy="${y(uv).toFixed(1)}" r="3.4" fill="${cor}" stroke="var(--pm-card, #fff)" stroke-width="1.6"/></svg>`;
};
const mini = (e) => `<div class="ind-mini">${e.indicators.slice(0, 4).map((i) => { const r = leitura(i, e.ano), [, c] = FAROL[r.farol]; return `<div><b>${escHTML(i.name)}</b><span style="color:${c}">●</span> ${escHTML(comUnidade(r.atual, i.unit, true))}${faisca(r.vs, metaMes(i, e.ano), 76, 18, '#3478f6')}</div>`; }).join('') || '<em></em>'}</div>`;

// ================================================================= gráfico do ano
function marcas(lo, hi, n = 4) {
  const bruto = (hi - lo || Math.abs(hi) || 1) / n, p = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= bruto), r = [];
  for (let v = Math.floor(lo / passo) * passo; v <= hi + passo * .999; v += passo) r.push(Number(v.toFixed(10)));
  return r;
}
/** o: { vs (12 valores), meta, fmt, alt, barras, notas, rotuloMeta, nome, estatico (largura fixa, para impressão) } */
function desenhoGrafico(o, W) {
  const A = o.alt || 230, m = { e: 48, d: 18, c: 18, b: 26 }, k = o.vs.map((v, i) => [i, v]).filter(([, v]) => v != null), todos = [...k.map(([, v]) => v), ...(o.meta == null ? [] : [o.meta])];
  let lo = Math.min(...todos, Infinity), hi = Math.max(...todos, -Infinity);
  if (!todos.length) { lo = 0; hi = 1; }
  if (o.barras || (lo >= 0 && lo < hi * .6)) lo = Math.min(0, lo); else { const f = (hi - lo || Math.abs(hi) * .1 || 1) * .25; lo -= f; hi += f * .6; }
  const ts = marcas(lo, hi), y0 = ts[0], y1 = ts.at(-1), L = W - m.e - m.d, H = A - m.c - m.b, x = (i) => m.e + (L / 12) * (i + .5), y = (v) => m.c + H - ((v - y0) / (y1 - y0 || 1)) * H, f1 = (n) => n.toFixed(1), tinta = o.estatico ? '#6e6e73' : 'var(--text-2)', cor = o.estatico ? '#257de0' : 'var(--accent)', papel = o.estatico ? '#fff' : 'var(--pm-card)';
  const eixo = (v) => (Math.abs(v) >= 1e4 ? v.toLocaleString('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }) : dec(v, 1));
  let s = ts.map((t) => `<path d="M${m.e} ${f1(y(t))}H${W - m.d}" stroke="${o.estatico ? '#e7e7ea' : 'var(--pm-line)'}"/><text x="${m.e - 8}" y="${f1(y(t) + 3.5)}" text-anchor="end">${eixo(t)}</text>`).join('');
  s += MES3.map((r, i) => `<text x="${f1(x(i))}" y="${A - 8}" text-anchor="middle">${L / 12 < 23 ? r[0] : r}</text>${o.notas?.[MESES[i]] ? `<circle cx="${f1(x(i))}" cy="${A - 2.5}" r="1.8" fill="${cor}"/>` : ''}`).join('');
  if (o.barras) { const lg = Math.min(24, (L / 12) * .62); s += k.map(([i, v]) => { const b = y(Math.max(0, y0)), t = y(v), r = Math.min(4, Math.abs(b - t)); return `<path data-i="${i}" d="M${f1(x(i) - lg / 2)} ${f1(b)}V${f1(t + r)}q0 ${-r} ${r} ${-r}h${f1(lg - 2 * r)}q${r} 0 ${r} ${r}V${f1(b)}z" fill="${cor}"/>`; }).join(''); }
  else if (k.length) {
    s += `<path d="M${f1(x(k[0][0]))} ${f1(y(y0))}L${k.map(([i, v]) => `${f1(x(i))} ${f1(y(v))}`).join('L')}L${f1(x(k.at(-1)[0]))} ${f1(y(y0))}z" fill="${cor}" opacity=".1"/>`;
    s += k.slice(1).map(([i, v], n) => `<path d="M${f1(x(k[n][0]))} ${f1(y(k[n][1]))}L${f1(x(i))} ${f1(y(v))}" stroke="${cor}" stroke-width="2" stroke-linecap="round"${i - k[n][0] > 1 && !o.saltos ? ' stroke-dasharray="1 5"' : ''}/>`).join('');
    s += k.map(([i, v]) => `<circle data-i="${i}" cx="${f1(x(i))}" cy="${f1(y(v))}" r="4.4" fill="${cor}" stroke="${papel}" stroke-width="2"/>`).join('');
  }
  if (o.meta != null) { const ym = y(o.meta), t = `${o.rotuloMeta || 'Meta'} ${o.fmt(o.meta)}`; s += `<path d="M${m.e} ${f1(ym)}H${W - m.d}" stroke="${o.estatico ? '#1d1d1f' : 'var(--text)'}" stroke-opacity=".55" stroke-width="1.5"/><text class="m" paint-order="stroke" stroke-width="4" stroke-linejoin="round" x="${m.e + 5}" y="${f1(ym - 6 < m.c + 4 ? ym + 14 : ym - 6)}" style="fill:${o.estatico ? '#1d1d1f' : 'var(--text)'};stroke:${papel}">${escHTML(t)}</text>`; }
  if (k.length) { const [i, v] = k.at(-1), acima = k.length < 2 || v >= k.at(-2)[1], yt = y(v) + (o.barras || acima ? -11 : 20), t = o.fmt(v); s += `<text class="v" font-weight="650" font-size="12" paint-order="stroke" stroke-width="4" stroke-linejoin="round" x="${f1(clamp(x(i), m.e + t.length * 3.5, W - t.length * 3.6))}" y="${f1(clamp(yt, 11, A - m.b - 4))}" text-anchor="middle" style="fill:${o.estatico ? '#1d1d1f' : 'var(--text)'};stroke:${papel}">${escHTML(t)}</text>`; }
  return { svg: `<svg width="${W}" height="${A}" viewBox="0 0 ${W} ${A}" fill="none" style="--t:${tinta}" font-family="-apple-system, Helvetica, Arial, sans-serif" font-size="11"><style>.ind-svg text{fill:${tinta}}</style><g class="ind-svg" fill="${tinta}">${s}</g></svg>`, x, y, m, L };
}
export function grafico(o) {
  const dica = h('div.ind-dica', { hidden: true }), guia = h('i.ind-guia', { hidden: true }), tela = h('div'), el = h('div.ind-graf', { style: { height: `${o.alt || 230}px` }, role: 'img', 'aria-label': `${o.nome}: ${o.vs.map((v, i) => (v == null ? '' : `${MESN[i]} ${o.fmt(v)}`)).filter(Boolean).join(', ') || 'sem dados'}` }, tela, guia, dica);
  let g = null, larg = 0;
  new ResizeObserver(() => { const w = Math.floor(el.clientWidth); if (w < 60 || w === larg) return; larg = w; g = desenhoGrafico(o, w); tela.innerHTML = g.svg; }).observe(el);
  const sair = () => { dica.hidden = guia.hidden = true; };
  el.addEventListener('pointermove', (e) => {
    if (!g) return;
    const r = el.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left - g.m.e) / (g.L / 12)), 0, 11), v = o.vs[i];
    encher(dica, h('b', v == null ? 'Sem resultado' : o.fmt(v)), h('span', MESN[i]), v != null && o.meta != null ? h('span', `${o.rotuloMeta || 'Meta'} ${o.fmt(o.meta)}`) : null, o.notas?.[MESES[i]] ? h('em', o.notas[MESES[i]]) : null);
    dica.hidden = guia.hidden = false; guia.style.left = `${g.x(i)}px`;
    dica.style.left = `${clamp(g.x(i) - dica.offsetWidth / 2, 4, Math.max(4, larg - dica.offsetWidth - 4))}px`; dica.style.top = `${v != null && g.y(v) < dica.offsetHeight + 26 ? g.y(v) + 16 : Math.max(0, (v == null ? (o.alt || 230) / 2 : g.y(v)) - dica.offsetHeight - 14)}px`;
  });
  el.addEventListener('pointerleave', sair); el.addEventListener('pointercancel', sair);
  return el;
}

export default {
  id: 'indicadores', nome: 'Indicadores', ext: 'indicadores', nomeDoc: 'Painel de indicadores', largura: 1220, altura: 770,
  vazio: MODELOS.vazio,
  ler(texto) {
    const raw = JSON.parse(texto);
    if (!raw || !Array.isArray(raw.indicators)) throw new Error('não é um arquivo de indicadores');
    const { indicators, cais, ...resto } = raw, ano = Number(cais?.ano) || anoHoje();
    const variaveis = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).map(([v, m]) => [v, mapa(m)]));
    return { ...resto, ano, indicators: indicators.filter((i) => i && typeof i === 'object').map((i) => {
      const { target, monthlyAchieved, monthlyVariables, cais: c = {}, ...base } = i, anos = { [ano]: { meta: num(target) ?? 0, real: mapa(monthlyAchieved), vars: variaveis(monthlyVariables), notas: { ...c.notas } } };
      for (const [a, x] of Object.entries(c.anos || {})) anos[a] = { meta: num(x.meta) ?? 0, real: mapa(x.real), vars: variaveis(x.vars), notas: { ...x.notas } };
      return {
        ...base, id: String(i.id || novoId('ind')), name: String(i.name ?? ''), code: String(i.code ?? ''), unit: String(i.unit ?? ''), periodicity: PERIODOS[i.periodicity] ? i.periodicity : 'Mensal', polarity: i.polarity === 'negativa' ? 'negativa' : 'positiva',
        formula: String(i.formula ?? ''), autoCalculate: i.autoCalculate ?? true, variables: Array.isArray(i.variables) ? i.variables.map(String) : [], responsibleName: String(i.responsibleName ?? ''), responsibleDept: String(i.responsibleDept ?? ''),
        consolidar: CONSOLIDA[c.consolidar] ? c.consolidar : 'media', tol: num(c.tol) ?? 80, anos,
      };
    }) };
  },
  gravar(e) {
    const { indicators, ano: _, ...resto } = e, tem = (a) => Object.values(a.real).some((v) => v != null) || Object.values(a.vars).some((m) => Object.values(m).some((v) => v != null)) || Object.keys(a.notas).length;
    // O PMOS só conhece 12 meses: recebe o ano mais recente com dados; os outros ficam na chave extra.
    const p = Math.max(...indicators.flatMap((i) => Object.entries(i.anos).filter(([, a]) => tem(a)).map(([a]) => Number(a))), 0) || e.ano;
    return { ...resto, indicators: indicators.map((i) => {
      const { anos, consolidar, tol, ...base } = i, a = doAno(i, p), outros = Object.fromEntries(Object.entries(anos).filter(([k, x]) => Number(k) !== p && (tem(x) || x.meta !== a.meta)));
      const cais = { ...(Object.keys(a.notas).length ? { notas: a.notas } : {}), ...(consolidar !== 'media' ? { consolidar } : {}), ...(tol !== 80 ? { tol } : {}), ...(Object.keys(outros).length ? { anos: outros } : {}) };
      return { ...base, target: a.meta, monthlyAchieved: Object.fromEntries(MESES.map((m) => [m, valor(i, p, m)])), monthlyVariables: a.vars, ...('currentValue' in base ? { currentValue: leitura(i, p).atual ?? 0 } : {}), ...(Object.keys(cais).length ? { cais } : {}) };
    }), cais: { ano: p } };
  },
  modelos: [
    { nome: 'Em branco', preview: mini({ indicators: [] }), estado: MODELOS.vazio }, { nome: 'Atendimento', desc: 'Prazo, satisfação e reclamações', preview: mini(MODELOS.atendimento()), estado: MODELOS.atendimento },
    { nome: 'Projeto', desc: 'Entregas, orçamento e riscos', preview: mini(MODELOS.projeto()), estado: MODELOS.projeto },
  ],

  montar(ctx) {
    estiloComum(ctx.root); estilo('indicadores', ESTILO);
    let vista = 'painel', filtro = { farol: '', area: '' };
    const lado = h('nav.pm-side.ind-lado'), corpo = h('div.pm-content.ind-corpo'), inspetor = h('aside.of-inspector');
    ctx.root.append(h('div.pm-main', lado, corpo, inspetor));
    ctx.root.classList.toggle('ins-on', !estreita(ctx));
    const hist = historico(ctx, () => render()), E = () => ctx.estado, achar = (id) => E().indicators.find((i) => i.id === id), atual = () => achar(vista);
    const mudar = (chave) => { hist.registrar(chave); render(); }, unidade = (i, curto) => (v) => comUnidade(v, i.unit, curto);
    const guardaAno = (i) => (i.anos[E().ano] ||= anoVazio(metaDe(i, E().ano)));
    const nomes = (k) => [...new Set(E().indicators.map((i) => i[k].trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const sinal = (f) => h('span.ind-sinal', { style: { '--c': FAROL[f][1] }, title: FAROL[f][0], html: ico(FAROL[f][2]) }), selo = (f) => h('span.ind-selo', sinal(f), FAROL[f][0]);

    // ---------------------------------------------------------------- ações
    function ir(v) { vista = v; corpo.scrollTop = 0; render(); }
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDet.classList.toggle('on', on); if (on) renderInspetor(); }
    function novo() {
      const l = E().indicators, modelo = atual(), n = l.map((i) => /^(.*?)(\d+)$/.exec(i.code)).filter(Boolean).filter((m) => !modelo || modelo.code.startsWith(m[1])), pre = n.at(-1)?.[1] ?? 'IND-', i = ind({ code: `${pre}${String(Math.max(0, ...n.filter((m) => m[1] === pre).map((m) => +m[2])) + 1).padStart(2, '0')}`, responsibleDept: modelo?.responsibleDept || '', anos: { [E().ano]: anoVazio(100) } });
      l.splice(modelo ? l.indexOf(modelo) + 1 : l.length, 0, i); vista = i.id; filtro = { farol: '', area: '' }; mudar();
      if (!estreita(ctx)) detalhes(true);
      corpo.querySelector('.pm-title-input')?.focus();
    }
    function duplicar(i) { const c = { ...structuredClone(i), id: novoId('ind'), name: `${i.name} (cópia)` }; E().indicators.splice(E().indicators.indexOf(i) + 1, 0, c); vista = c.id; mudar(); }
    function apagar(i) { E().indicators = E().indicators.filter((x) => x !== i); if (vista === i.id) vista = 'painel'; mudar(); aviso(ctx.root, `“${i.name || 'Indicador'}” apagado`, 'Desfazer', hist.desfazer); }
    function mover(i, n) { const l = E().indicators, p = l.indexOf(i); l.splice(p, 1); l.splice(clamp(p + n, 0, l.length), 0, i); mudar(); }
    const menuDe = (i, x, y) => { const p = E().indicators.indexOf(i); showMenu([{ label: 'Abrir', action: () => ir(i.id) }, { label: 'Duplicar', action: () => duplicar(i) }, { sep: true }, { label: 'Mover para cima', disabled: !p, action: () => mover(i, -1) }, { label: 'Mover para baixo', disabled: p === E().indicators.length - 1, action: () => mover(i, 1) }, { sep: true }, { label: 'Apagar indicador', action: () => apagar(i) }], x, y); };
    const comMenu = (el, i) => { el.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); menuDe(i, e.clientX, e.clientY); }); return el; };

    // ---------------------------------------------------------------- barra lateral e cabeçalho
    function renderLado() {
      const l = E().indicators, item = (v, ic, nome, extra) => h(`button.pm-side-item${vista === v ? '.sel' : ''}`, { 'aria-current': vista === v ? 'page' : null, onclick: () => ir(v) }, ic, h('span', nome), extra), areas = nomes('responsibleDept'), faltam = l.reduce((s, i) => s + pendentes(i, E().ano).length, 0);
      const um = (i) => comMenu(item(i.id, sinal(leitura(i, E().ano).farol), i.name || 'Sem nome'), i), y = lado.scrollTop, x = lado.scrollLeft;
      encher(lado, item('painel', h('i', { html: ico('<rect x="3" y="3.5" width="6" height="7" rx="1.4"/><rect x="11" y="3.5" width="6" height="4" rx="1.4"/><rect x="3" y="12.5" width="6" height="4" rx="1.4"/><rect x="11" y="9.5" width="6" height="7" rx="1.4"/>') }), 'Painel'),
        item('lancar', h('i', { html: ico('<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 8h14M3 12h14M8 4v12"/>') }), 'Lançamentos', faltam ? h('span.pm-count', { title: `${plural(faltam, 'resultado', 'resultados')} por lançar` }, String(faltam)) : null),
        areas.length > 1 ? [...areas, ''].map((a) => { const k = l.filter((i) => i.responsibleDept.trim() === a); return k.length ? [h('div.pm-side-head', a || 'Sem área'), k.map(um)] : null; }) : l.length ? [h('div.pm-side-head', 'Indicadores'), l.map(um)] : null,
        h('button.pm-add.ind-add', { onclick: novo }, '+ Novo indicador'));
      lado.scrollTop = y; lado.scrollLeft = x;
    }
    const ano = () => h('div.ind-ano', ib('esq', 'Ano anterior', () => { E().ano--; render(); }), h('b', String(E().ano)), ib('dir', 'Próximo ano', () => { E().ano++; render(); }));
    const cab = (titulo, sub, ...acoes) => h('div.pm-head', h('div', typeof titulo === 'string' ? h('h1', titulo) : titulo, sub ? h('div.pm-sub', sub) : null), h('div.pm-actions', ...acoes, ano()));

    // ---------------------------------------------------------------- painel
    function painel() {
      const todos = E().indicators.map((i) => ({ i, r: leitura(i, E().ano) }));
      if (!todos.length) return [h('div.pm-empty.ind-nada', { html: ico('<path d="M3.5 13.5a6.5 6.5 0 0 1 13 0"/><path d="m10 13.5 3.4-4"/>') }, h('b', 'Nenhum indicador ainda'), h('span', 'Cadastre o primeiro, defina a meta e lance os resultados de cada mês.'), h('button.btn.primary', { onclick: novo }, 'Novo indicador'))];
      const areas = nomes('responsibleDept'), daArea = todos.filter(({ i }) => !filtro.area || i.responsibleDept.trim() === filtro.area), vis = daArea.filter(({ r }) => !filtro.farol || r.farol === filtro.farol), n = (f) => daArea.filter(({ r }) => r.farol === f).length, com = daArea.filter(({ r }) => r.pct != null);
      const media = MESES.map((m) => { const ps = daArea.map(({ i }) => atinge(valor(i, E().ano, m), metaMes(i, E().ano), i)).filter((p) => p != null).map((p) => Math.min(p, 120)); return ps.length ? Math.round(ps.reduce((a, b) => a + b, 0) / ps.length) : null; });
      const ficha = (on, acao, ...k) => h(`button.pjx-ficha${on ? '.on' : ''}`, { 'aria-pressed': String(!!on), onclick: () => { acao(); render(); } }, ...k);
      const cartao = ({ i, r }) => comMenu(h('button.pm-card.ind-cartao', { onclick: () => ir(i.id) },
        h('div.ind-linha', h('small', [i.code, i.periodicity].filter(Boolean).join(' · ')), selo(r.farol)), h('b.ind-nome', i.name || 'Sem nome'),
        h('div.ind-val', h('strong', comUnidade(r.atual, i.unit, true)), h('span', i.consolidar === 'soma' ? `de ${comUnidade(r.meta, i.unit, true)} no ano` : `${i.polarity === 'negativa' ? 'meta: até' : 'meta'} ${comUnidade(r.meta, i.unit, true)}`)),
        h('div.ind-fim-cartao', { html: faisca(r.vs, metaMes(i, E().ano), 300, 40) })), i);
      return [
        cab('Painel', `${plural(daArea.length, 'indicador', 'indicadores')}${filtro.area ? ` em ${filtro.area}` : ''}`),
        areas.length > 1 ? h('div.ind-fichas', ficha(!filtro.area, () => { filtro.area = ''; }, 'Todas as áreas'), ...areas.map((a) => ficha(filtro.area === a, () => { filtro.area = filtro.area === a ? '' : a; }, a))) : null,
        h('div.ind-topo',
          h('section.pm-card', h('h3', 'Situação'), h('div.ind-hero', h('strong', String(n('ok'))), h('span', `de ${plural(daArea.length, 'indicador', 'indicadores')} na meta`)),
            h('div.ind-barra', { role: 'img', 'aria-label': Object.keys(FAROL).map((f) => `${FAROL[f][0]}: ${n(f)}`).join(', ') }, ...Object.keys(FAROL).filter(n).map((f) => h('i', { title: `${FAROL[f][0]}: ${n(f)}`, style: { flexGrow: n(f), background: FAROL[f][1] } }))),
            h('div.ind-leg', ...Object.keys(FAROL).map((f) => h(`button${filtro.farol === f ? '.on' : ''}`, { disabled: !n(f), 'aria-pressed': String(filtro.farol === f), title: 'Mostrar só estes', onclick: () => { filtro.farol = filtro.farol === f ? '' : f; render(); } }, sinal(f), h('span', FAROL[f][0]), h('b', String(n(f))))))),
          h('section.pm-card', h('h3', 'Alcance médio das metas', h('small', com.length ? 'cada indicador conta até 120%' : 'sem resultados neste ano')), grafico({ vs: media, meta: 100, fmt: (v) => `${dec(v, 0)}%`, alt: 196, nome: 'Alcance médio das metas', saltos: true }))),
        filtro.farol ? h('div.ind-filtrado', `Mostrando só: ${FAROL[filtro.farol][0].toLowerCase()}`, h('button', { onclick: () => { filtro.farol = ''; render(); } }, 'Mostrar todos')) : null,
        h('div.ind-grade', ...vis.map(cartao)),
      ];
    }

    // ---------------------------------------------------------------- lançamentos
    const alvoDe = (i, v) => { const a = guardaAno(i); return v === '' ? a.real : (a.vars[v] ||= mapa()); };
    function celula(i, v, k) {
      const m = MESES[k], x = v === '' ? doAno(i, E().ano).real[m] : doAno(i, E().ano).vars[v]?.[m], c = h('input.ind-cel', { value: x == null ? '' : dec(x, 4), inputmode: 'decimal', 'data-i': i.id, 'data-v': v, 'data-k': k, 'aria-label': `${v || i.name}, ${MESN[k]}`, autocomplete: 'off' });
      const grava = (t) => { alvoDe(i, v)[m] = lerNumero(t); hist.registrar(`cel:${i.id}:${v}:${m}`); pintar(i); };
      c.addEventListener('focus', () => c.select());
      c.addEventListener('input', () => grava(c.value));
      c.addEventListener('blur', () => { const n = lerNumero(c.value); c.value = n == null ? '' : dec(n, 4); });
      c.addEventListener('paste', (e) => {
        const l = (e.clipboardData?.getData('text/plain') || '').replace(/\r/g, '').replace(/\n$/, '').split('\n').map((r) => r.split('\t'));
        if (l.length < 2 && l[0].length < 2) return;
        e.preventDefault();
        const tab = c.closest('table'), linhas = [...tab.querySelectorAll('tr[data-l]')], r0 = linhas.indexOf(c.closest('tr')), mexidos = new Set(); let n = 0;
        l.forEach((r, a) => r.forEach((t, b) => { const d = linhas[r0 + a]?.querySelector(`.ind-cel[data-k="${k + b}"]`); if (!d) return; const j = achar(d.dataset.i); alvoDe(j, d.dataset.v)[MESES[k + b]] = lerNumero(t); mexidos.add(j); n++; }));
        hist.registrar(); render(); aviso(ctx.root, `${plural(n, 'valor colado', 'valores colados')}`, 'Desfazer', hist.desfazer);
      });
      c.addEventListener('keydown', (e) => {
        const dy = e.key === 'ArrowDown' || (e.key === 'Enter' && !e.shiftKey) ? 1 : e.key === 'ArrowUp' || e.key === 'Enter' ? -1 : 0, dx = e.key === 'ArrowRight' && c.selectionEnd === c.value.length ? 1 : e.key === 'ArrowLeft' && c.selectionStart === 0 ? -1 : 0;
        if (!dy && !dx) return;
        const tab = c.closest('table'), cels = [...tab.querySelectorAll('.ind-cel')], mesma = dy ? cels.filter((x2) => x2.dataset.k === c.dataset.k) : [...c.closest('tr').querySelectorAll('.ind-cel')], d = mesma[mesma.indexOf(c) + (dy || dx)];
        e.preventDefault(); d?.focus(); d?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      });
      return c;
    }
    const rotuloVar = (v) => v.replace(/_/g, ' ');
    /** Atualiza resultado, cores e consolidado da linha sem tirar o foco de quem digita. */
    function pintar(i) {
      const r = leitura(i, E().ano), tr = corpo.querySelector(`tr[data-res="${CSS.escape(i.id)}"]`), mm = metaMes(i, E().ano);
      r.vs.forEach((v, k) => { const td = tr?.querySelector(`[data-m="${k}"]`); if (!td) return; td.className = `ind-td ${farolDe(atinge(v, mm, i), i)}${pede(i, k) ? '' : ' fora'}`; if (!td.querySelector('input')) td.textContent = v == null ? '' : dec(v, 2); });
      const at = corpo.querySelector(`[data-atual="${CSS.escape(i.id)}"]`), fa = corpo.querySelector(`[data-farol="${CSS.escape(i.id)}"]`);
      if (at) at.textContent = comUnidade(r.atual, i.unit, true);
      if (fa) fa.replaceChildren(fa.dataset.selo ? selo(r.farol) : sinal(r.farol));
      const gr = corpo.querySelector('.ind-ficha-graf'); if (gr && vista === i.id) gr.replaceChildren(graficoDe(i, r));
      renderLado();
    }
    const tabelaMes = (linhas, cabeca, fim) => h('div.ind-rola', h(`table.ind-tab${fim ? '' : '.so'}`, h('thead', h('tr', h('th.n', cabeca), ...MES3.map((m, k) => h(`th${E().ano === anoHoje() && k === new Date().getMonth() ? '.hoje' : ''}`, m)), fim ? h('th.tot', fim) : null)), h('tbody', ...linhas)));
    const linhasDe = (i, nome, fim) => {
      const r = leitura(i, E().ano), c = calcula(i), mm = metaMes(i, E().ano);
      return [
        h('tr.res', { 'data-res': i.id, ...(c ? {} : { 'data-l': '' }) }, h('th.n', nome), ...MESES.map((m, k) => h(`td.ind-td.${farolDe(atinge(r.vs[k], mm, i), i)}${pede(i, k) ? '' : '.fora'}`, { 'data-m': k, title: pede(i, k) ? null : `Fora da periodicidade (${i.periodicity.toLowerCase()})` }, c ? (r.vs[k] == null ? '' : dec(r.vs[k], 2)) : celula(i, '', k))), fim ? h('td.tot', h('b', { 'data-atual': i.id }, comUnidade(r.atual, i.unit, true)), h('span', { 'data-farol': i.id }, sinal(r.farol))) : null),
        ...(c ? i.variables.map((v) => h('tr.var', { 'data-l': '' }, h('th.n', rotuloVar(v)), ...MESES.map((m, k) => h(`td.ind-td${pede(i, k) ? '' : '.fora'}`, celula(i, v, k))), fim ? h('td.tot') : null)) : []),
      ];
    };
    function lancar() {
      if (!E().indicators.length) return painel();
      const areas = nomes('responsibleDept'), grupos = areas.length > 1 ? [...areas, ''] : [null];
      return [cab('Lançamentos', 'Digite os resultados de cada mês. Setas e Enter andam pela tabela, e dá para colar direto do Excel.'),
        tabelaMes(grupos.flatMap((a) => { const l = E().indicators.filter((i) => a === null || i.responsibleDept.trim() === a); return l.length ? [a === null ? null : h('tr.area', h('th', { colspan: 14 }, a || 'Sem área')), ...l.flatMap((i) => linhasDe(i, h('button.ind-abrir', { onclick: () => ir(i.id) }, h('b', i.name || 'Sem nome'), h('small', `${i.polarity === 'negativa' ? 'Meta: até' : 'Meta'} ${comUnidade(doAno(i, E().ano).meta, i.unit, true)}${i.consolidar === 'soma' ? ' no ano' : ''}`)), true))] : []; }).filter(Boolean), 'Indicador', 'Ano')];
    }

    // ---------------------------------------------------------------- ficha do indicador
    const graficoDe = (i, r) => grafico({ vs: r.vs, meta: r.meta || r.n ? metaMes(i, E().ano) : null, rotuloMeta: i.consolidar === 'soma' ? 'Meta do período' : i.polarity === 'negativa' ? 'Meta: até' : 'Meta', fmt: unidade(i, true), alt: 250, barras: i.consolidar === 'soma', notas: doAno(i, E().ano).notas, nome: i.name, saltos: PERIODOS[i.periodicity] > 1 });
    function ficha(i) {
      const r = leitura(i, E().ano), t = h('input.pm-title-input', { value: i.name, placeholder: 'Nome do indicador', 'aria-label': 'Nome do indicador', spellcheck: true }), a = doAno(i, E().ano), faltam = pendentes(i, E().ano), ant = i.anos[E().ano - 1] && leitura(i, E().ano - 1);
      t.addEventListener('input', () => { i.name = t.value; hist.registrar(`nome:${i.id}`); renderLado(); });
      t.addEventListener('keydown', (e) => { if (e.key === 'Enter') t.blur(); });
      const bom = r.delta && (r.delta > 0) === (i.polarity !== 'negativa'), est = (rot, v, extra) => h('div.pm-stat', h('small', rot), h('b', v), extra ? h('span.ind-sub', extra) : null);
      return [
        cab(t, [i.code, i.responsibleDept, i.responsibleName].filter((x) => x.trim()).join(' · ') || 'Preencha os detalhes no painel à direita'),
        h('div.ind-ests',
          h('div.pm-stat', h('small', { title: CONSOLIDA[i.consolidar] }, { media: 'Média do ano', soma: 'Acumulado no ano', ultimo: 'Último resultado' }[i.consolidar]), h('b', { 'data-atual': i.id }, comUnidade(r.atual, i.unit, true)), h('span.ind-sub', { 'data-farol': i.id, 'data-selo': '1' }, selo(r.farol))),
          est(i.polarity === 'negativa' ? 'Meta (até)' : 'Meta', comUnidade(r.meta, i.unit, true), i.consolidar === 'soma' ? `${comUnidade(r.ref, i.unit, true)} até aqui` : i.periodicity),
          est('Alcance da meta', r.pct == null ? '—' : `${dec(r.pct, 0)}%`, r.delta ? h(`span.ind-delta${bom ? '.bom' : '.ruim'}`, `${r.delta > 0 ? '↑' : '↓'} ${i.unit.trim() === '%' ? `${dec(Math.abs(r.delta))} p.p.` : comUnidade(Math.abs(r.delta), i.unit, true)} ante ${MES3[r.antes].toLowerCase()}`) : r.n > 1 ? 'sem variação' : ' '),
          ant?.atual != null ? est(`Em ${E().ano - 1}`, comUnidade(ant.atual, i.unit, true), FAROL[ant.farol][0]) : est('Lançados', `${r.n} de ${partes(i)}`, faltam.length ? `falta ${faltam.slice(0, 3).map((k) => MES3[k].toLowerCase()).join(', ')}${faltam.length > 3 ? '…' : ''}` : 'em dia')),
        h('section.pm-card', h('h3', 'Resultados do ano', i.formula && calcula(i) ? h('small', i.formula) : null), h('div.ind-ficha-graf', graficoDe(i, r))),
        tabelaMes(linhasDe(i, calcula(i) ? 'Resultado' : h('span', 'Resultado', i.unit ? h('small', ` ${i.unit}`) : null), false), ''),
        h('section.pm-card', h('h3', 'Análise', h('small', 'O que explica cada resultado e o que será feito')), h('div.ind-notas', ...MESES.map((m, k) => [m, k]).filter(([m, k]) => a.notas[m] || r.vs[k] != null).reverse().map(([m, k]) => h('div', h('b', MES3[k]), sinal(farolDe(atinge(r.vs[k], metaMes(i, E().ano), i), i)), areaAuto(a.notas[m], (v) => { const n = guardaAno(i).notas; if (v.trim()) n[m] = v; else delete n[m]; hist.registrar(`nota:${i.id}:${m}`); }, { ph: 'Escrever análise…', classe: '.pm-inline' }))), r.n || Object.keys(a.notas).length ? null : h('p.of-muted', 'As análises aparecem aqui conforme os resultados são lançados.'))),
      ];
    }

    // ---------------------------------------------------------------- painel Detalhes
    function campo(i, k, ph, o = {}) { const c = h('input.pm-field', { value: o.val ?? i[k], placeholder: ph, 'aria-label': o.rot || ph, inputmode: o.modo, list: o.lista }); c.addEventListener('input', () => { if (o.grava) o.grava(c.value); else i[k] = c.value; hist.registrar(`${k}:${i.id}`); renderLado(); }); c.addEventListener('change', () => render()); return c; }
    const lista = (id, v) => h('datalist', { id }, ...v.map((x) => h('option', { value: x })));
    function formula(i) {
      const msg = h('div.ind-msg'), c = areaAuto(i.formula, (t) => { i.formula = t; ver(); hist.registrar(`formula:${i.id}`); }, { ph: 'Ex.: (atendidos / pedidos) * 100' });
      const ver = () => {
        msg.className = 'ind-msg';
        if (!i.formula.trim()) { encher(msg, 'Sem fórmula: o resultado é digitado direto.'); return; }
        try { const { vars } = compilar(arrumarFormula(i.formula)); encher(msg, vars.length ? ['Pede por mês: ', ...vars.map((v) => h('span.pjx-pil', { style: { '--c': '#5856d6' } }, rotuloVar(v)))] : 'A fórmula não usa nenhuma variável'); } catch (e) { msg.classList.add('erro'); encher(msg, `Fórmula: ${e.message}`); }
      };
      c.addEventListener('blur', () => {
        const t = arrumarFormula(i.formula); let vars = null;
        try { vars = t ? compilar(t).vars : []; } catch { return; }
        i.formula = t; if (t) { i.variables = vars; i.autoCalculate = !!vars.length; }
        hist.registrar(`formula:${i.id}`); setTimeout(render);
      });
      ver();
      return [c, msg];
    }
    function renderInspetor() {
      const i = atual(), y = inspetor.dataset.de === vista ? inspetor.scrollTop : 0;
      if (i) {
        const a = doAno(i, E().ano);
        encher(inspetor, topoDetalhes('Indicador', () => detalhes(false)), lista('ind-un', ['%', 'R$', 'dias', 'horas', 'pessoas', 'processos']), lista('ind-ar', nomes('responsibleDept')),
          group('Código e unidade', h('div.ind-dois', campo(i, 'code', 'IND-01', { rot: 'Código' }), campo(i, 'unit', '%, R$, dias…', { rot: 'Unidade', lista: 'ind-un' }))),
          group(`Meta de ${E().ano}`, campo(i, 'meta', '0', { val: a.meta ? dec(a.meta, 4) : a.meta === 0 ? '0' : '', modo: 'decimal', grava: (t) => { guardaAno(i).meta = lerNumero(t) ?? 0; } }), segmentos([['positiva', 'Maior é melhor'], ['negativa', 'Menor é melhor']], i.polarity, (v) => { i.polarity = v; mudar(); })),
          group('Periodicidade', select(Object.keys(PERIODOS), i.periodicity, (v) => { i.periodicity = v; mudar(); })),
          group('Resultado do ano', select(Object.entries(CONSOLIDA), i.consolidar, (v) => { i.consolidar = v; mudar(); })),
          group('Fórmula', ...formula(i)),
          group('Atenção a partir de', h('div.ind-faixa', h('input', { type: 'range', min: 50, max: 99, value: i.tol, 'aria-label': 'Faixa de atenção', oninput: (e) => { i.tol = +e.target.value; e.target.nextSibling.textContent = `${i.tol}%`; hist.registrar(`tol:${i.id}`); pintar(i); } }), h('b', `${i.tol}%`)), h('p.of-muted', 'Abaixo disso da meta, o farol fica crítico.')),
          group('Responsável', campoPessoa(i.responsibleName, nomes('responsibleName'), (v, motivo) => { i.responsibleName = v; hist.registrar(`resp:${i.id}`); if (motivo !== 'digitou') render(); }), campo(i, 'responsibleDept', 'Área ou setor', { lista: 'ind-ar' })),
          h('div.ind-fim', h('button.btn', { onclick: () => duplicar(i) }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: () => apagar(i) }, 'Apagar')));
      } else {
        const l = E().indicators.map((x) => ({ x, r: leitura(x, E().ano), p: pendentes(x, E().ano) })), ruins = l.filter(({ r }) => r.farol === 'critico' || r.farol === 'atencao').sort((a, b) => a.r.pct - b.r.pct).slice(0, 6), faltam = l.filter(({ p }) => p.length), linha = ({ x }, f, t) => h('button.ind-ir', { onclick: () => ir(x.id) }, f ? sinal(f) : null, h('span', x.name || 'Sem nome'), h('small', t));
        encher(inspetor, topoDetalhes('Resumo', () => detalhes(false)),
          group('Precisam de atenção', ...(ruins.length ? ruins.map((k) => linha(k, k.r.farol, `${dec(k.r.pct, 0)}% da meta`)) : [h('p.of-muted', l.length ? 'Nenhum indicador fora da meta.' : 'Cadastre o primeiro indicador.')])),
          faltam.length ? group('Faltam lançar', ...faltam.slice(0, 8).map((k) => linha(k, null, k.p.length > 2 ? plural(k.p.length, 'mês', 'meses') : k.p.map((m) => MES3[m].toLowerCase()).join(', '))), h('button.btn', { onclick: () => ir('lancar') }, 'Abrir lançamentos')) : null,
          group('Farol', ...['ok', 'atencao', 'critico'].map((f) => h('div.ind-regra', sinal(f), h('b', FAROL[f][0]), h('span', { ok: '100% da meta ou mais', atencao: 'de 80% a 99%', critico: 'menos de 80%' }[f]))), h('p.of-muted', 'A faixa de atenção pode mudar em cada indicador.')));
      }
      inspetor.dataset.de = vista; inspetor.scrollTop = y;
    }
    function render() {
      if (hist.novo()) { vista = 'painel'; filtro = { farol: '', area: '' }; }
      if (vista !== 'painel' && vista !== 'lancar' && !atual()) vista = 'painel';
      const y = corpo.scrollTop, f = document.activeElement?.closest?.('.ind-cel'), onde = f && corpo.contains(f) ? `.ind-cel[data-i="${CSS.escape(f.dataset.i)}"][data-v="${CSS.escape(f.dataset.v)}"][data-k="${f.dataset.k}"]` : null;
      encher(corpo, ...(vista === 'painel' ? painel() : vista === 'lancar' ? lancar() : ficha(atual())));
      corpo.scrollTop = y; if (onde) corpo.querySelector(onde)?.focus();
      ctx.root.classList.toggle('ind-largo', vista === 'lancar' && !estreita(ctx)); btnDet.disabled = vista === 'lancar' && !estreita(ctx);
      renderLado(); renderInspetor();
    }
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('.ind-cartao') && e.key === 'Enter') return;
      const l = ['painel', 'lancar', ...E().indicators.map((i) => i.id)], p = l.indexOf(vista);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const n = l[p + (e.key === 'ArrowDown' ? 1 : -1)]; if (n) { e.preventDefault(); ir(n); } } else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); novo(); } else if ((e.key === 'Backspace' || e.key === 'Delete') && atual()) { e.preventDefault(); apagar(atual()); }
    });

    const btnDet = bigBtn('format', 'Detalhes', () => detalhes()); btnDet.classList.toggle('on', !estreita(ctx));
    return {
      render,
      barra: [bigBtn('plus', 'Indicador', novo), bigBtn('table', 'Lançar', () => ir('lancar')), btnDet],
      menus: () => ({
        Editar: menuEditar(hist),
        Indicador: [{ label: 'Novo indicador', shortcut: 'N', action: novo }, { label: 'Duplicar', disabled: !atual(), action: () => duplicar(atual()) }, { label: 'Apagar', shortcut: '⌫', disabled: !atual(), action: () => apagar(atual()) }, { sep: true }, { label: 'Painel', checked: vista === 'painel', action: () => ir('painel') }, { label: 'Lançamentos', checked: vista === 'lancar', action: () => ir('lancar') }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => detalhes() }],
      }),
      exportar: [{ label: 'Resultados em CSV (planilha)', action: () => baixarCSV([['Código', 'Indicador', 'Área', 'Responsável', 'Unidade', 'Polaridade', 'Periodicidade', 'Ano', 'Meta', ...MES3, 'Resultado do ano', 'Alcance da meta (%)', 'Situação'], ...E().indicators.flatMap((i) => Object.keys(i.anos).sort().map((a) => { const r = leitura(i, +a), n = (v) => (v == null ? '' : String(v).replace('.', ',')); return [i.code, i.name, i.responsibleDept, i.responsibleName, i.unit, i.polarity === 'negativa' ? 'Menor é melhor' : 'Maior é melhor', i.periodicity, a, n(r.meta), ...r.vs.map(n), n(r.atual), n(r.pct && Math.round(r.pct)), FAROL[r.farol][0]]; }))], nomeDoc(ctx)) }],
      imprimir() {
        const a = E().ano, l = E().indicators.map((i) => ({ i, r: leitura(i, a) })), n = (f) => l.filter(({ r }) => r.farol === f).length, s = (f) => `<span class="s" style="--c:${FAROL[f][1]}"><svg viewBox="0 0 20 20" fill="none" stroke-linecap="round" stroke-linejoin="round">${FAROL[f][2]}</svg>${FAROL[f][0]}</span>`;
        return `<style>@page{size:A4;margin:1.4cm}*{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{font:9.5pt -apple-system,Helvetica,Arial;color:#1d1d1f;margin:0}h1{font-size:19pt;margin:0}.d{color:#6e6e73;margin:2px 0 12px}.b{display:flex;gap:2px;height:14px;margin:6px 0}.b i{border-radius:3px}.g{display:flex;gap:16px;margin-bottom:14px}.s{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}.s svg{width:12px;height:12px}table{border-collapse:collapse;width:100%}th{text-align:left;font-size:8.5pt;color:#6e6e73;border-bottom:1px solid #8e8e93;padding:4px 6px}td{border-bottom:1px solid #e3e3e8;padding:5px 6px}.r{text-align:right}section{break-inside:avoid;margin-top:20px}h2{font-size:12.5pt;margin:0;display:flex;justify-content:space-between;gap:10px}h2 .s{font-size:9.5pt;font-weight:400}section p{color:#6e6e73;margin:2px 0 6px}.m th,.m td{text-align:center;padding:4px 2px;font-size:8.5pt}.n{margin:6px 0 0;padding-left:16px}.n li{margin:2px 0}svg{max-width:100%}</style><h1>${escHTML(nomeDoc(ctx))}</h1><div class="d">Ano de ${a} · ${new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })}</div><b>${n('ok')} de ${plural(l.length, 'indicador', 'indicadores')} na meta</b><div class="b">${Object.keys(FAROL).filter(n).map((f) => `<i style="flex:${n(f)};background:${FAROL[f][1]}"></i>`).join('')}</div><div class="g">${Object.keys(FAROL).map((f) => `${s(f)} ${n(f)}`).join('&emsp;')}</div>
<table><tr><th>Código</th><th>Indicador</th><th>Área</th><th class="r">Resultado</th><th class="r">Meta</th><th class="r">Alcance</th><th>Situação</th></tr>${l.map(({ i, r }) => `<tr><td style="white-space:nowrap">${escHTML(i.code)}</td><td><b>${escHTML(i.name)}</b></td><td>${escHTML(i.responsibleDept)}</td><td class="r">${escHTML(comUnidade(r.atual, i.unit))}</td><td class="r">${i.polarity === 'negativa' ? 'até ' : ''}${escHTML(comUnidade(r.meta, i.unit))}</td><td class="r">${r.pct == null ? '—' : `${dec(r.pct, 0)}%`}</td><td>${s(r.farol)}</td></tr>`).join('')}</table>
${l.map(({ i, r }) => `<section><h2>${escHTML(i.name || 'Sem nome')} ${s(r.farol)}</h2><p>${[i.code, i.responsibleDept, i.responsibleName, i.periodicity, i.formula].filter((x) => x?.trim()).map(escHTML).join(' · ')}</p>${desenhoGrafico({ vs: r.vs, meta: metaMes(i, a), fmt: unidade(i, true), alt: 170, barras: i.consolidar === 'soma', estatico: true, saltos: PERIODOS[i.periodicity] > 1 }, 660).svg}<table class="m"><tr>${MES3.map((m) => `<th>${m}</th>`).join('')}</tr><tr>${r.vs.map((v) => `<td>${v == null ? '' : dec(v, 2)}</td>`).join('')}</tr></table>${Object.keys(doAno(i, a).notas).length ? `<ul class="n">${MESES.filter((m) => doAno(i, a).notas[m]).map((m) => `<li><b>${MES3[MESES.indexOf(m)]}:</b> ${escHTML(doAno(i, a).notas[m])}</li>`).join('')}</ul>` : ''}</section>`).join('')}`;
      },
    };
  },
};

const ESTILO = `
.pm-indicadores .of-inspector { width: 272px; } .ind-lado { width: 232px; display: flex; flex-direction: column; gap: 1px; } .ind-lado .pm-side-item { border: 0; background: none; text-align: left; width: 100%; flex: none; min-width: 0; } .ind-lado .pm-side-item:hover { background: var(--hover); } .ind-lado .pm-side-item.sel { background: var(--selected); } .ind-lado .pm-side-item > span:not(.ind-sinal):not(.pm-count) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; } .ind-lado i { display: grid; } .ind-add { margin-top: 6px; flex: none; }
.ind-sinal { display: inline-grid; flex: none; } .ind-sinal svg, .ind-lado .pm-side-item .ind-sinal svg { width: 14px; height: 14px; color: inherit; } .ind-selo { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--text); white-space: nowrap; }
.ind-corpo { container: indc / inline-size; } .ind-corpo .pm-head { flex-wrap: nowrap; } .ind-corpo .pm-head > div:first-child { flex: 1; min-width: 0; } .ind-corpo .pm-title-input { text-overflow: ellipsis; } .ind-ano { display: flex; align-items: center; gap: 2px; background: var(--pm-card); border-radius: 8px; padding: 2px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .06); } .ind-ano b { font-size: 13px; font-weight: 650; min-width: 36px; text-align: center; }
.ind-fichas { display: flex; gap: 6px; margin: -4px 0 14px; overflow-x: auto; scrollbar-width: none; } .ind-topo { display: grid; grid-template-columns: minmax(250px, 5fr) 8fr; gap: 14px; margin-bottom: 14px; } .ind-topo .pm-card { min-width: 0; } .ind-corpo h3 small { font-weight: 400; color: var(--text-2); font-size: 11.5px; margin-left: auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ind-hero { display: flex; align-items: baseline; gap: 8px; } .ind-hero strong { font-size: 46px; font-weight: 700; line-height: 1.05; letter-spacing: -.02em; } .ind-hero span { color: var(--text-2); } .ind-barra { display: flex; gap: 2px; height: 10px; margin: 10px 0 8px; } .ind-barra i { border-radius: 3px; min-width: 4px; } .ind-barra i:first-child { border-radius: 5px 3px 3px 5px; } .ind-barra i:last-child { border-radius: 3px 5px 5px 3px; } .ind-barra i:only-child { border-radius: 5px; }
.ind-leg { display: flex; flex-direction: column; margin: 0 -8px -4px; } .ind-leg button { display: flex; align-items: center; gap: 8px; border: 0; background: none; color: var(--text); padding: 4px 8px; border-radius: 7px; text-align: left; } .ind-leg button:hover { background: var(--pm-soft); } .ind-leg button.on { background: var(--selected); } .ind-leg button:disabled { opacity: .45; } .ind-leg b { margin-left: auto; font-variant-numeric: tabular-nums; }
.ind-filtrado { display: flex; gap: 10px; align-items: center; margin: 0 2px 10px; color: var(--text-2); } .ind-filtrado button { border: 0; background: none; color: var(--accent); padding: 0; } .ind-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(236px, 1fr)); gap: 14px; }
.ind-cartao { border: 0; text-align: left; color: var(--text); display: flex; flex-direction: column; gap: 4px; min-width: 0; transition: box-shadow .15s, transform .15s; font: inherit; } .ind-cartao:hover, .ind-cartao:focus-visible { box-shadow: 0 0 0 2px rgba(var(--accent-rgb), .55), 0 6px 18px rgba(0, 0, 0, .08); transform: translateY(-1px); outline: none; } .ind-linha { display: flex; align-items: center; justify-content: space-between; gap: 8px; } .ind-linha small { color: var(--text-2); font-size: 11.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ind-fim-cartao { margin-top: auto; padding-top: 4px; } .ind-nome { font-weight: 600; line-height: 1.3; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .ind-val { display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap; } .ind-val strong { font-size: 23px; letter-spacing: -.01em; } .ind-val span { color: var(--text-2); font-size: 12px; } .ind-faisca { width: 100%; height: 40px; display: block; overflow: visible; color: var(--text); }
.ind-graf { position: relative; touch-action: pan-y; } .ind-graf > div:first-child { position: absolute; inset: 0; overflow: hidden; } .ind-graf svg { display: block; } .ind-svg text { font-variant-numeric: tabular-nums; } 
.ind-guia { position: absolute; top: 14px; bottom: 26px; width: 1px; background: var(--text-3); pointer-events: none; } .ind-dica { position: absolute; z-index: 3; pointer-events: none; display: flex; flex-direction: column; padding: 6px 10px; border-radius: 9px; max-width: 220px; font-size: 11.5px; color: var(--text-2); background: var(--material-strong); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--material-border), 0 6px 18px rgba(0, 0, 0, .18); } .ind-dica b { font-size: 13.5px; color: var(--text); } .ind-dica em { font-style: normal; color: var(--text); margin-top: 3px; }
.ind-ests { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 14px; } .ind-ests .pm-stat b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 22px; } .ind-sub { display: block; font-size: 11.5px; color: var(--text-2); margin-top: 2px; min-height: 18px; } .ind-delta.bom { color: color-mix(in srgb, #34c759 62%, var(--pjx-tinta)); } .ind-delta.ruim { color: color-mix(in srgb, #ff3b30 78%, var(--pjx-tinta)); } .ind-corpo > .pm-card { margin-bottom: 14px; }
.ind-rola { overflow-x: auto; background: var(--pm-card); border-radius: 12px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 3px rgba(0, 0, 0, .06); margin-bottom: 14px; } .ind-tab { border-collapse: separate; border-spacing: 0; width: 100%; min-width: 820px; font-size: 12.5px; } .ind-tab th { font-weight: 500; text-align: center; color: var(--text-2); font-size: 11.5px; padding: 7px 2px; border-bottom: 1px solid var(--pm-line); } .ind-tab thead .hoje { color: var(--accent); font-weight: 700; } .ind-tab th.n { text-align: left; position: sticky; left: 0; z-index: 2; background: var(--pm-card); padding: 5px 10px 5px 14px; min-width: 132px; max-width: 220px; color: var(--text); font-size: 12.5px; } .ind-tab tr:last-child > * { border-bottom: 0; }
.ind-tab td { border-bottom: 1px solid var(--pm-line); padding: 0; } .ind-td { text-align: center; font-variant-numeric: tabular-nums; height: 34px; position: relative; } .ind-td.ok { box-shadow: inset 0 -3px 0 -0px #34c759; background: rgba(52, 199, 89, .1); } .ind-td.atencao { box-shadow: inset 0 -3px 0 #ff9500; background: rgba(255, 149, 0, .12); } .ind-td.critico { box-shadow: inset 0 -3px 0 #ff3b30; background: rgba(255, 59, 48, .1); } .ind-td.fora { background: repeating-linear-gradient(135deg, transparent 0 4px, var(--pm-soft) 4px 8px); } .ind-td:not(:last-child) { border-right: 1px solid var(--pm-line); }
.ind-td { min-width: 48px; } .ind-cel { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; border-radius: 0; background: none; text-align: center; font: inherit; color: var(--text); outline: none; padding: 0 2px; } .ind-cel:hover { background: var(--hover); } .ind-cel:focus { box-shadow: inset 0 0 0 2px var(--accent); background: var(--win-bg); border-radius: 3px; } .ind-tab .var th.n { padding-left: 26px; color: var(--text-2); font-size: 12px; } .ind-tab .area th { text-align: left; padding: 10px 14px 5px; font-weight: 650; background: var(--pm-soft); position: sticky; left: 0; } .ind-tab.so { min-width: 610px; } .ind-tab.so th.n { min-width: 92px; } .ind-tab.so .ind-td { min-width: 38px; } .ind-tab.so td { font-size: 12px; } .ind-largo.ins-on .of-inspector { display: none; } .pm-indicadores ~ * .of-big:disabled, .of-big:disabled { opacity: .4; } .pm-indicadores .of-inspector p.of-muted { margin: 0; }
.ind-tab .tot { text-align: right; padding: 0 12px; white-space: nowrap; } .ind-tab td.tot { font-size: 13px; } .ind-tab td.tot > span { margin-left: 7px; vertical-align: -2px; display: inline-block; }
.ind-abrir { border: 0; background: none; text-align: left; padding: 2px 0; color: var(--text); display: block; width: 100%; } .ind-abrir b { display: block; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ind-abrir:hover b { color: var(--accent); } .ind-abrir small, .ind-tab .n small { color: var(--text-2); font-size: 11px; font-weight: 400; } .ind-notas > div { display: flex; gap: 8px; align-items: flex-start; padding: 2px 0; } .ind-notas b { width: 30px; font-size: 12px; padding-top: 4px; } .ind-notas .ind-sinal { padding-top: 5px; } .ind-notas textarea { flex: 1; line-height: 1.4; }
.ind-dois { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; } .ind-msg { font-size: 11.5px; color: var(--text-2); line-height: 1.7; } .ind-msg .pjx-pil { margin-right: 4px; } .ind-msg.erro { color: #ff3b30; } .ind-faixa { display: flex; align-items: center; gap: 10px; } .ind-faixa input { flex: 1; min-width: 0; } .ind-faixa b { width: 36px; text-align: right; font-variant-numeric: tabular-nums; } .ind-fim { display: flex; gap: 8px; padding-top: 12px; } .ind-fim .btn { flex: 1; height: 26px; }
.ind-ir { display: flex; align-items: center; gap: 8px; border: 0; background: none; color: var(--text); text-align: left; padding: 4px 6px; margin: 0 -6px; border-radius: 7px; font-size: 12.5px; } .ind-ir:hover { background: var(--hover); } .ind-ir span:not(.ind-sinal) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ind-ir small { color: var(--text-2); white-space: nowrap; } .ind-regra { display: flex; align-items: center; gap: 8px; font-size: 12.5px; } .ind-regra b { font-weight: 600; } .ind-regra span:last-child { margin-left: auto; color: var(--text-2); font-size: 12px; } .ind-nada { min-height: 70%; }
.ind-mini { position: absolute; inset: 0; padding: 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 5px; background: #f5f5f7; font: 600 8px -apple-system, Helvetica; color: #1d1d1f; text-align: left; } .ind-mini > div { background: #fff; border-radius: 4px; padding: 4px 5px; overflow: hidden; } .ind-mini b { display: block; font: 500 5.5px/1.3 -apple-system, Helvetica; color: #6e6e73; white-space: nowrap; } .ind-mini svg { height: 15px; margin-top: 2px; } .ind-mini em { grid-column: 1 / -1; background: #fff; border-radius: 4px; }
@container indc (max-width: 640px) { .ind-corpo h3 small { display: none; } .ind-topo { grid-template-columns: 1fr; } .ind-ests { grid-template-columns: 1fr 1fr; } }
@container pjx (max-width: 760px) {
  .pm-indicadores .pm-main { flex-direction: column; } .ind-lado { width: auto; flex-direction: row; overflow: auto hidden; border-right: 0; border-bottom: 1px solid var(--separator); padding: 7px 10px; gap: 6px; scrollbar-width: none; align-items: center; } .ind-lado::-webkit-scrollbar { display: none; } .ind-lado .pm-side-head { display: none; } .ind-lado .pm-side-item { width: auto; max-width: 180px; background: var(--field-bg); border-radius: 9px; padding: 5px 10px; } .ind-add { width: auto; margin: 0; white-space: nowrap; }
  .ind-corpo { padding: 14px 14px 30px; } .ind-corpo .pm-head h1, .ind-corpo .pm-title-input { font-size: 20px; } .ind-corpo .pm-head { align-items: flex-start; } .ind-tab th.n { min-width: 112px; max-width: 128px; padding-left: 10px; }
}
`;
