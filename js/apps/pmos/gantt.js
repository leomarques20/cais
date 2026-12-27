// Gantt — cronograma com árvore de tarefas, linha do tempo, dependências e caminho crítico.
// Arquivo .gantt compatível com o PMOS (dhtmlx): { data, links }, datas "dd-mm-aaaa HH:MM" e fim exclusivo.
// O motor (motorGantt) e o cálculo das datas também são usados pelo iaProjetos.
import { h, clamp, isTouch, svgEl } from '../../util.js';
import { appData } from '../../store.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, menuEm, novoId, hojeISO, dataBR } from './kit.js';
import { group, select, escHTML, ico, entregar } from '../escritorio/comum.js';
import {
  IC, areaAuto, avatar, aviso, baixarCSV, barras as nivelPrio, busca, campoPessoa, dataOk, diasAte, escolherData, estiloComum, estreita, historico, ib, marca, menuEditar, nomeDoc, paleta,
  plural, rotuloData, segmentos, semAcento, teclas, topoDetalhes,
} from './kanban.js';

// ================================================================= datas em número de dia
const DIA = 864e5;
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const diaN = (iso) => Math.round(Date.UTC(+iso.slice(0, 4), iso.slice(5, 7) - 1, +iso.slice(8, 10)) / DIA);
export const diaISO = (n) => new Date(n * DIA).toISOString().slice(0, 10);
const diaSemana = (n) => (((n + 4) % 7) + 7) % 7; // 0 = domingo
const segunda = (n) => n - ((diaSemana(n) + 6) % 7);
const hojeN = () => diaN(hojeISO());
/** Dias úteis (segunda a sexta) em [a, b). */
export function uteis(a, b) {
  if (b < a) return -uteis(b, a);
  const s = Math.floor((b - a) / 7);
  let n = s * 5;
  for (let d = a + s * 7; d < b; d++) if (diaSemana(d) % 6) n++;
  return n;
}
export const dataCurta = (n) => { const i = diaISO(n); return `${i.slice(8)}/${i.slice(5, 7)}/${i.slice(2, 4)}`; };
/** "16 set" ou "16 set 2027" quando não é deste ano. */
export const dataMes = (n, ano = diaISO(n).slice(0, 4) !== hojeISO().slice(0, 4)) => { const i = diaISO(n); return `${+i.slice(8)} ${MESES[i.slice(5, 7) - 1].slice(0, 3)}${ano ? ` ${i.slice(0, 4)}` : ''}`; };
export const periodo = (a, b) => (a === b ? dataMes(a) : `${dataMes(a, diaISO(a).slice(0, 4) !== diaISO(b).slice(0, 4))} – ${dataMes(b)}`);
/** Data digitada na tabela: 12, 12/3, 12/3/27, hoje, amanhã, +5 (a partir de base). Devolve AAAA-MM-DD ou ''. */
export function lerDigitada(txt, base) {
  const s = semAcento(txt).trim(), b = base || hojeISO();
  if (s === 'hoje') return hojeISO();
  if (s === 'amanha') return diaISO(hojeN() + 1);
  if (/^[+-]\d{1,4}$/.test(s)) return diaISO(diaN(b) + +s);
  const m = /^(\d{1,2})(?:[/.-](\d{1,2}))?(?:[/.-](\d{4}|\d{2}))?$/.exec(s);
  return m ? dataOk(`${m[1]}/${m[2] || b.slice(5, 7)}/${(m[3] || b.slice(0, 4)).padStart(4, '20')}`) : dataOk(s);
}

// ================================================================= lógica do plano
// Linha: { id, pai, nome, ini: 'AAAA-MM-DD' | '', dias, prog: 0 a 1, marco, feito, aberto, cor, dono, base: { ini, dias } }. Vínculo: { id, de, para, tipo: '0' TI | '1' II | '2' TT | '3' IT, lag }.
export const TIPOS = { 0: ['TI', 'Término → Início'], 1: ['II', 'Início → Início'], 2: ['TT', 'Término → Término'], 3: ['IT', 'Início → Término'] };
export const geo = (l) => (l.ini ? { a: diaN(l.ini), n: l.marco ? 0 : Math.max(1, l.dias) } : null);
const fimEx = (g) => g.a + (g.n || 1); // o marco ocupa o próprio dia
export function plano(lista, links) {
  const por = new Map(lista.map((l) => [l.id, l])), filhos = new Map(), saem = new Map(), entram = new Map();
  const por1 = (m, k, v) => { if (m.has(k)) m.get(k).push(v); else m.set(k, [v]); };
  for (const l of lista) if (l.pai && por.has(l.pai)) por1(filhos, l.pai, l);
  for (const k of links) if (por.has(k.de) && por.has(k.para)) { por1(saem, k.de, k); por1(entram, k.para, k); }
  const pais = (l) => { const r = []; for (let p = por.get(l.pai); p && !r.includes(p); p = por.get(p.pai)) r.push(p); return r; };
  const folhas = (id) => { const f = filhos.get(id); return f ? f.flatMap((x) => folhas(x.id)) : [por.get(id)]; };
  return { lista, links, por, filhos, saem, entram, pais, folhas };
}
/** Primeiro dia em que "para" pode começar por causa do vínculo. Um marco pode cair no último dia da tarefa anterior. */
function inicioMin(k, de, para) {
  const inicio = k.tipo === '1' || k.tipo === '3', alvo = inicio ? de.a : de.a + de.n - (para.n === 0 && de.n ? 1 : 0);
  return (k.tipo === '2' || k.tipo === '3' ? alvo - para.n : alvo) + (k.lag || 0);
}
export const proximoUtil = (d, passo = 1) => { while (!(diaSemana(d) % 6)) d += passo; return d; };
/** Leva a tarefa para o dia a mantendo os dias úteis dela. Só vale para quem já começa e termina em dia útil. */
function encaixar(g, a) {
  const fds = (d) => !(diaSemana(d) % 6);
  if (a === g.a || fds(g.a) || fds(g.a + Math.max(0, g.n - 1))) return { a, n: g.n };
  a = proximoUtil(a, a > g.a ? 1 : -1);
  if (!g.n) return { a, n: 0 };
  let f = a;
  for (let faltam = uteis(g.a, g.a + g.n) - 1; faltam > 0; f++) if (!fds(f + 1)) faltam--;
  return { a, n: f - a + 1 };
}
/**
 * Efeito de mudar datas: leva os grupos inteiros, ajusta as dependentes e refaz os grupos de cima.
 * modo: 'empurrar' (só o que passaria a se sobrepor), 'junto' (as dependentes andam o mesmo tanto) ou 'livre'. Sobreposição que já existia não aumenta nem é corrigida.
 * pular: quem muda de lugar sozinho não cai no fim de semana e mantém os dias úteis. mud: [{ id, a, n? }] → Map id → { a, n }.
 */
export function propagar(P, mud, { modo = 'empurrar', pular = true } = {}) {
  const novo = new Map(), antes = (id) => geo(P.por.get(id)), ver = (id) => novo.get(id) || antes(id), fila = [];
  const por = (id, a, n) => { novo.set(id, { a, n }); fila.push(id); }, por2 = (id, g, a) => { const x = pular ? encaixar(g, a) : { a, n: g.n }; por(id, x.a, x.n); };
  const resumir = (id) => {
    for (const p of P.pais(P.por.get(id))) {
      const f = P.filhos.get(p.id).map((x) => ver(x.id)).filter(Boolean); if (!f.length) continue;
      const a = Math.min(...f.map((x) => x.a)), n = Math.max(...f.map(fimEx)) - a, era = ver(p.id);
      if (!era || era.a !== a || era.n !== n) por(p.id, a, n);
    }
  };
  const mover = (id, d) => { if (!d) return; for (const l of P.folhas(id)) { const g = ver(l.id); if (g) { por2(l.id, g, g.a + d); resumir(l.id); } } };
  for (const m of mud) {
    const g = ver(m.id);
    if (P.filhos.get(m.id)) mover(m.id, g ? m.a - g.a : 0);
    else { if (g && m.n == null) por2(m.id, g, m.a); else por(m.id, m.a, P.por.get(m.id).marco ? 0 : Math.max(1, m.n ?? 1)); resumir(m.id); }
  }
  if (modo === 'junto') {
    const vistos = new Set(mud.flatMap((m) => P.folhas(m.id).map((l) => l.id))), seguir = [...fila];
    while (seguir.length) {
      const id = seguir.shift(), o = antes(id), g = ver(id); if (!o) continue;
      for (const k of P.saem.get(id) || []) {
        if (!antes(k.para) || vistos.has(k.para) || P.folhas(k.para).some((l) => vistos.has(l.id))) continue;
        vistos.add(k.para); P.folhas(k.para).forEach((l) => vistos.add(l.id));
        mover(k.para, k.tipo === '1' || k.tipo === '3' ? g.a - o.a : g.a + g.n - o.a - o.n);
        seguir.push(k.para, ...P.folhas(k.para).map((l) => l.id), ...P.pais(P.por.get(k.para)).map((p) => p.id));
      }
    }
  }
  for (let voltas = 0; modo !== 'livre' && fila.length && voltas < 20000; voltas++) {
    const id = fila.shift(), o = antes(id), g = ver(id);
    for (const k of P.saem.get(id) || []) {
      const p = ver(k.para), po = antes(k.para); if (!p || !po) continue;
      const folga = o ? Math.min(0, po.a - inicioMin(k, o, po)) : 0, falta = inicioMin(k, g, p) + folga - p.a;
      if (falta > 0) mover(k.para, falta);
    }
  }
  return novo;
}
/** Há caminho de "de" até "para" pelos vínculos ou pela hierarquia? (evita ciclos) */
export function alcanca(P, de, para) {
  const vistos = new Set(), fila = [de];
  while (fila.length) {
    const id = fila.pop(); if (id === para) return true;
    if (vistos.has(id)) continue;
    vistos.add(id);
    fila.push(...(P.saem.get(id) || []).map((k) => k.para), ...(P.filhos.get(id) || []).map((l) => l.id));
  }
  return false;
}
/** Caminho crítico pelas datas atuais: folga, em dias úteis, até atrasar o fim do projeto. */
export function criticas(P) {
  const tarefas = new Set(), links = new Set(), memo = new Map(), pilha = new Set();
  const ok = P.lista.filter((l) => l.ini && !P.filhos.get(l.id)), fim = Math.max(...ok.map((l) => fimEx(geo(l))));
  const dist = (k, de) => { const g = geo(P.por.get(k.para)); return g ? Math.max(0, uteis(inicioMin(k, de, g), g.a)) : Infinity; };
  const folga = (id) => {
    if (memo.has(id)) return memo.get(id);
    if (pilha.has(id)) return Infinity;
    pilha.add(id);
    const l = P.por.get(id), g = geo(l);
    let f = Infinity;
    if (P.filhos.get(id)) f = Math.min(...P.filhos.get(id).map((x) => folga(x.id)));
    else if (g) {
      f = uteis(fimEx(g), fim);
      for (const p of [l, ...P.pais(l)]) for (const k of P.saem.get(p.id) || []) { const gp = geo(p); if (gp) f = Math.min(f, uteis(fimEx(g), fimEx(gp)) + dist(k, gp) + folga(k.para)); }
    }
    pilha.delete(id); memo.set(id, f);
    return f;
  };
  for (const l of ok) if (folga(l.id) <= 0 && !l.feito) tarefas.add(l.id);
  for (const k of P.links) if (tarefas.has(k.de) && tarefas.has(k.para) && dist(k, geo(P.por.get(k.de))) === 0) links.add(k.id);
  return { tarefas, links, folga: (id) => folga(id) };
}
/** Números do cronograma para os resumos. */
export function indicadores(P) {
  const t = P.lista.filter((l) => !P.filhos.get(l.id) && !l.grupo), hoje = hojeN(), g = t.map(geo).filter(Boolean);
  const peso = t.reduce((s, l) => s + (l.marco ? 0 : Math.max(1, l.dias)), 0), atrasadas = t.filter((l) => atrasada(l, hoje));
  return {
    t, atrasadas, feitas: t.filter((l) => l.feito).length, andamento: t.filter((l) => !l.feito && l.prog > 0).length, marcos: t.filter((l) => l.marco),
    prog: peso ? t.reduce((s, l) => s + (l.marco ? 0 : Math.max(1, l.dias) * (l.feito ? 1 : l.prog)), 0) / peso : t.length ? t.filter((l) => l.feito).length / t.length : 0,
    a: g.length ? Math.min(...g.map((x) => x.a)) : null, b: g.length ? Math.max(...g.map(fimEx)) - 1 : null,
  };
}
export const atrasada = (l, hoje = hojeN()) => !l.feito && !!l.ini && fimEx(geo(l)) <= hoje;
/** "Ana, Bruno / TI" → nomes separados. */
export const pessoas = (s) => String(s || '').split(/\s*[,;/]\s*|\s+e\s+(?=[A-ZÀ-Ú])/).map((x) => x.trim()).filter((x) => x && !/^(a definir|n[ãa]o definido|-|—|–)$/i.test(x));

// ================================================================= desenho (tela e impressão)
const NIVEIS = { dia: ['Dia', 34], semana: ['Semana', 13], mes: ['Mês', 4.4], tri: ['Trimestre', 1.4], ano: ['Ano', 0.5] };
const nivelDe = (ppd) => (ppd >= 20 ? 'dia' : ppd >= 6.5 ? 'semana' : ppd >= 2 ? 'mes' : ppd >= 0.8 ? 'tri' : 'ano');
const FAIXAS = { dia: ['mes', 'dia'], semana: ['mes', 'semana'], mes: ['ano', 'mes'], tri: ['ano', 'tri'], ano: ['ano', 'tri'] };
function cortes(tipo, a, b) {
  const r = [];
  if (tipo === 'dia' || tipo === 'semana') { const p = tipo === 'dia' ? 1 : 7; for (let d = p === 7 ? segunda(a) : Math.floor(a); d < b; d += p) r.push([d, d + p]); return r; }
  const n = { mes: 1, tri: 3, ano: 12 }[tipo], x = new Date(a * DIA);
  for (let y = x.getUTCFullYear(), m = Math.floor(x.getUTCMonth() / n) * n; ; m += n) { const i = Date.UTC(y, m, 1) / DIA; if (i >= b) return r; r.push([i, Date.UTC(y, m + n, 1) / DIA]); }
}
function rotuloCorte(tipo, d, larg) {
  const i = diaISO(d), m = +i.slice(5, 7) - 1, ano = i.slice(0, 4), M = MESES[m][0].toUpperCase() + MESES[m].slice(1);
  if (tipo === 'dia') return String(+i.slice(8));
  if (tipo === 'semana') { const f = diaISO(d + 6); return larg > 78 ? `${+i.slice(8)} – ${+f.slice(8)}` : String(+i.slice(8)); }
  if (tipo === 'mes') return larg > 150 ? `${M} ${ano}` : larg > 72 ? M : larg > 30 ? M.slice(0, 3) : M[0];
  if (tipo === 'tri') return larg > 92 ? `${m / 3 + 1}º trimestre` : larg > 20 ? `T${m / 3 + 1}` : '';
  return ano;
}
const MEDIO = { semana: 7, mes: 30.4, tri: 91.3 };
const CORTE_TOPO = { mes: (d) => { const i = diaISO(d); return `${MESES[i.slice(5, 7) - 1]} ${i.slice(0, 4)}`; }, ano: (d) => diaISO(d).slice(0, 4) };
/** Caminho ortogonal do vínculo. A e B: { e, d, y, h, m } (esquerda, direita, meio e altura da barra; m = marco). Devolve pontos e o sentido da seta. As linhas passam por trás das barras. */
function rota(tipo, A, B, linha) {
  const g = 8, desce = B.y >= A.y, v = desce ? 1 : -1, topoB = B.y - (v * B.h) / 2, ym = B.y + (desce ? -linha / 2 : linha / 2);
  if (tipo === '1') { const x = Math.min(A.e, B.e) - g; return [[[A.e, A.y], [x, A.y], [x, B.y], [B.e, B.y]], [1, 0]]; }
  if (tipo === '2') { const x = Math.max(A.d, B.d) + g; return [[[A.d, A.y], [x, A.y], [x, B.y], [B.d, B.y]], [-1, 0]]; }
  if (tipo === '3') {
    const [x1, x2] = [A.e, B.d];
    return [x1 - x2 >= 2 * g ? [[x1, A.y], [x1 - g, A.y], [x1 - g, B.y], [x2, B.y]] : [[x1, A.y], [x1 - g, A.y], [x1 - g, ym], [x2 + g, ym], [x2 + g, B.y], [x2, B.y]], [-1, 0]];
  }
  const [x1, x2] = [A.m ? (A.e + A.d) / 2 : A.d, B.e], cB = (B.e + B.d) / 2;
  if (B.m && (A.m ? Math.abs(cB - x1) < 4 : cB >= A.e + 3 && cB < A.d + 10)) return [[[cB, A.y], [cB, topoB]], [0, v]];
  if (A.m && x2 - x1 >= 12) return [[[x1, A.y], [x1, B.y], [x2, B.y]], [1, 0]];
  if (A.m && x2 > x1 - 60 && B.d > x1 + 2) { const x = Math.max(x1, x2 + 4); return [[[x, A.y], [x, topoB]], [0, v]]; }
  if (x2 - x1 >= 2 * g) return [[[x1, A.y], [x1 + g, A.y], [x1 + g, B.y], [x2, B.y]], [1, 0]];
  // tarefas encostadas: a seta desce direto na barra seguinte
  if (x2 >= x1 - 2) { const x = Math.max(x1 + g, x2 + Math.min(6, (B.d - B.e) / 2)); return [[[x1, A.y], [x, A.y], [x, topoB]], [0, v]]; }
  return [[[x1, A.y], [x1 + g, A.y], [x1 + g, ym], [x2 - g, ym], [x2 - g, B.y], [x2, B.y]], [1, 0]];
}
const r1 = (n) => Math.round(n * 10) / 10;
const curva = (p, r = 5) => p.map(([x, y], i) => {
  const n = p[i + 1], a = p[i - 1];
  if (!i || !n) return `${i ? 'L' : 'M'}${r1(x)} ${r1(y)}`;
  const la = Math.hypot(a[0] - x, a[1] - y) || 1, ln = Math.hypot(n[0] - x, n[1] - y) || 1, q = Math.min(r, la / 2, ln / 2);
  return `L${r1(x + (a[0] - x) / la * q)} ${r1(y + (a[1] - y) / la * q)}Q${r1(x)} ${r1(y)} ${r1(x + (n[0] - x) / ln * q)} ${r1(y + (n[1] - y) / ln * q)}`;
}).join('');
const ponta = ([x, y], [dx, dy], t = 6) => `M${r1(x)} ${r1(y)}L${r1(x - dx * t - dy * t * .6)} ${r1(y - dy * t - dx * t * .6)}L${r1(x - dx * t + dy * t * .6)} ${r1(y - dy * t + dx * t * .6)}Z`;
const corDe = (l) => l.cor || (l.marco ? '#ff9500' : l.feito ? '#34c759' : '');
const corClara = (c) => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c); return !!m && (parseInt(m[1], 16) * 299 + parseInt(m[2], 16) * 587 + parseInt(m[3], 16) * 114) / 1000 > 168; };
let pincel = null;
const larguras = new Map();
function larguraTexto(t, fonte = '500 11.5px -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif') {
  const k = fonte + t;
  if (!larguras.has(k)) { if (larguras.size > 6000) larguras.clear(); pincel ||= document.createElement('canvas').getContext('2d'); pincel.font = fonte; larguras.set(k, pincel.measureText(t).width); }
  return larguras.get(k);
}
function caber(t, larg, fonte) {
  if (larguraTexto(t, fonte) <= larg) return t;
  let a = 0, b = t.length;
  while (a < b) { const m = (a + b + 1) >> 1; if (larguraTexto(`${t.slice(0, m).trimEnd()}…`, fonte) <= larg) a = m; else b = m - 1; }
  return a ? `${t.slice(0, a).trimEnd()}…` : '';
}

/** Nome em até duas linhas, para a impressão. */
function duasLinhas(nome, larg, peso) {
  const f = (t) => `${peso} ${t}px -apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif`;
  if (larguraTexto(nome, f(8)) <= larg) return [nome];
  const p = nome.split(' '), a = [p.shift()];
  while (p.length && larguraTexto([...a, p[0]].join(' '), f(8)) <= larg) a.push(p.shift());
  return p.length ? [a.join(' '), caber(p.join(' '), larg, f(8))] : [a.join(' ')];
}

// ================================================================= motor
/**
 * o: { pref: { ppd, arvore, arvoreE, critico, base, fds, nomes, modo, cols }, guardar(), estreita(), linhas(), links(), filtro() → fn | null, colunas: [{ k, nome, larg, ver(l, g, grupo) → texto | Node, classe?(l), valor?(l), aplicar?(l, texto), data? }],
 *      aoDatas([{ id, ini, dias }]), aoProg(id, 0 a 1), aoFeito(id), aoNome(id, texto), aoEnter(id), aoVazio(id), aoDobrar(id, aberto), aoSelecionar(ids), aoAbrir(id), aoLigar(de, para, tipo), aoZoom(),
 *      aoOrdenar?(ids, pai, antes), semFilhos? (tarefa não vira grupo), aoCriar?({ iso, depois, marco }), menuLinha(ids, x, y), menuLink(id, x, y), menuVazio(x, y, iso, depois), menuColunas(x, y), vazio: Node }
 */
export function motorGantt(o) {
  estilo('gt-motor', ESTILO_MOTOR);
  const LIN = isTouch ? 40 : 32, ALT = isTouch ? 24 : 20, TOPO = 46, pref = o.pref;
  let P = plano([], []), vis = [], indice = new Map(), d0 = 0, d1 = 1, previa = null, crit = null, voltar = null, linkSel = null, ancora = null, gesto = null, jan = null, editando = null, medida = 0;
  const sel = new Set(), vivos = new Map();
  const cab = h('div.gt-cab'), escala = h('div.gt-escala'), arvore = h('div.gt-arvore'), grade = h('div.gt-grade'), barras = h('div.gt-barras'), realce = h('div.gt-realce'), alvo = h('i.gt-alvo', { hidden: true });
  const fios = svgEl('<svg class="gt-links" width="1" height="1"><g></g><path class="gt-elastico" d=""/></svg>'), camada = fios.firstElementChild, elastico = fios.lastElementChild;
  const tempo = h('div.gt-tempo', grade, realce, fios, barras), mesa = h('div.gt-mesa', h('div.gt-topo', cab, escala), arvore, tempo), rol = h('div.gt-rol', { tabindex: 0, role: 'treegrid', 'aria-label': 'Cronograma' }, mesa);
  const divisa = h('div.gt-div', { title: 'Arraste para mudar a largura da lista' }), dica = h('div.gt-dica', { hidden: true }), vazio = h('div.gt-vazio', o.vazio);
  const el = h('div.gt', rol, divisa, vazio, dica);
  el.style.setProperty('--lin', `${LIN}px`); el.style.setProperty('--alt', `${ALT}px`);

  const X = (d) => (d - d0) * pref.ppd, g = (l) => previa?.get(l.id) || geo(l), grupo = (l) => !!P.filhos.get(l.id) || !!l.grupo;
  const chaveArv = () => (o.estreita() ? 'arvoreE' : 'arvore'), arv = () => clamp(pref[chaveArv()], 0, Math.max(0, el.clientWidth - (o.estreita() ? 0 : 160)));
  const larg = () => Math.max(60, rol.clientWidth - arv()), cols = () => o.colunas.filter((c) => pref.cols[c.k] && (!o.estreita() || ['fim', 'prog', 'dono'].includes(c.k)));
  let guardando = 0;
  const guardar = () => { clearTimeout(guardando); guardando = setTimeout(o.guardar, 300); };

  // ---------------------------------------------------------------- medidas e desenho
  function medir() {
    const gs = P.lista.map(g).filter(Boolean), hoje = hojeN(), sobra = Math.ceil((larg() * 1.1) / pref.ppd) + 7;
    for (const l of P.lista) if (pref.base && l.base) gs.push({ a: diaN(l.base.ini), n: l.base.dias });
    let a = hoje, b = hoje + 1;
    for (const x of gs) { if (x.a < a) a = x.a; if (fimEx(x) > b) b = fimEx(x); }
    d0 = segunda(a - sobra); d1 = b + sobra;
    const w = arv(), mini = w < 240, tot = cols().reduce((s, c) => s + c.larg, mini ? w : 170);
    el.style.setProperty('--arv', `${w}px`); el.style.setProperty('--tot', `${Math.max(w, tot)}px`);
    el.classList.toggle('so-lista', el.clientWidth - w < 60); el.classList.toggle('mini', mini);
    const alto = (vis.length + (o.aoCriar ? 1.5 : 0)) * LIN;
    Object.assign(mesa.style, { width: `${w + X(d1)}px`, height: `${TOPO + alto}px` });
    arvore.style.height = tempo.style.height = `max(${alto}px, 100% - ${TOPO}px)`; tempo.style.width = `${X(d1)}px`;
  }
  function render() {
    const temVista = rol.clientWidth > 0 && medida > 0, { d: esq, y } = voltar || { d: d0 + rol.scrollLeft / pref.ppd, y: rol.scrollTop }; voltar = null;
    P = plano(o.linhas(), o.links());
    for (const id of sel) if (!P.por.has(id)) sel.delete(id);
    if (linkSel && !P.links.some((k) => k.id === linkSel)) linkSel = null;
    const f = o.filtro?.(), some = new Set(), mostra = new Set();
    if (f) for (const l of P.lista) if (f(l)) { mostra.add(l.id); P.pais(l).forEach((p) => mostra.add(p.id)); }
    vis = P.lista.filter((l) => {
      if (f) return mostra.has(l.id);
      const p = l.pai && P.por.get(l.pai);
      if (p && (some.has(p.id) || p.aberto === false)) { some.add(l.id); return false; }
      return true;
    });
    indice = new Map(vis.map((l, i) => [l.id, i]));
    crit = pref.critico && P.lista.length ? criticas(P) : null;
    vazio.hidden = !!P.lista.length;
    medir(); cabecalho();
    if (temVista) { rol.scrollLeft = X(esq); rol.scrollTop = y; }
    medida = rol.clientWidth;
    pintar(true);
  }
  function cabecalho() {
    const th = (c) => h(`div.gt-c${c.centro ? '.centro' : ''}`, { style: c.larg ? { width: `${c.larg}px` } : null }, c.nome);
    cab.replaceChildren(h('div.gt-l', h('div.gt-c.nome', 'Tarefa', h('button.gt-mais', { title: 'Colunas', 'aria-label': 'Escolher colunas', html: ico(IC.mais), onclick: (e) => { const r = e.currentTarget.getBoundingClientRect(); o.menuColunas(r.left, r.bottom + 4); } })), ...cols().map(th)));
  }
  function pintar(tudo) {
    if (!rol.clientWidth) return;
    const y0 = rol.scrollTop / LIN, y1 = y0 + (rol.clientHeight - TOPO) / LIN, v0 = d0 + rol.scrollLeft / pref.ppd, v1 = v0 + larg() / pref.ppd;
    const linhasOk = jan && !tudo && y0 >= jan.y0 && y1 <= jan.y1, diasOk = jan && !tudo && v0 >= jan.v0 && v1 <= jan.v1;
    if (linhasOk && diasOk) return;
    const m = (v1 - v0) * .6;
    jan = { y0: linhasOk ? jan.y0 : Math.max(0, Math.floor(y0) - 10), y1: linhasOk ? jan.y1 : Math.ceil(y1) + 10, v0: diasOk ? jan.v0 : Math.max(d0, v0 - m), v1: diasOk ? jan.v1 : Math.min(d1, v1 + m) };
    // perto das bordas não há mais o que desenhar: evita refazer a cada rolagem
    if (jan.y0 === 0) jan.y0 = -1e9; if (jan.v0 === d0) jan.v0 = -1e9; if (jan.v1 === d1) jan.v1 = 1e9;
    if (!diasOk) pintarDias(Math.max(d0, jan.v0), Math.min(d1, jan.v1));
    if (!linhasOk) pintarLinhas(Math.max(0, jan.y0), Math.min(vis.length, jan.y1), tudo);
    pintarLinks();
  }
  function pintarDias(a, b) {
    const ppd = pref.ppd, nivel = nivelDe(ppd), [cima, baixo] = FAIXAS[nivel], hoje = hojeN(), caixa = (tag, i, f, ...k) => h(tag, { style: { left: `${r1(X(i))}px`, width: `${r1((f - i) * ppd)}px` } }, ...k);
    escala.replaceChildren(
      ...cortes(cima, a, b).map(([i, f]) => caixa('div.gt-e.cima', Math.max(i, d0), f, h('span', CORTE_TOPO[cima](i)))),
      ...cortes(baixo, a, b).map(([i, f]) => (baixo === 'dia'
        ? caixa(`div.gt-e.dia${i === hoje ? '.hoje' : ''}${diaSemana(i) % 6 ? '' : '.fds'}`, i, f, ppd > 30 ? h('small', 'DSTQQSS'[diaSemana(i)]) : null, h('b', rotuloCorte('dia', i)))
        : caixa(`div.gt-e${baixo === 'semana' && hoje >= i && hoje < f ? '.agora' : ''}`, i, f, rotuloCorte(baixo, i, MEDIO[baixo] * ppd)))),
    );
    const fds = pref.fds && ppd >= 5.5 ? cortes('semana', a, b).map(([i]) => caixa('i.fds', i + 5, i + 7)) : [];
    const riscos = cortes(nivel === 'tri' ? 'mes' : baixo, a, b).map(([i]) => h('i.risco', { style: { left: `${r1(X(i))}px` } })), fortes = baixo === 'dia' || baixo === 'semana' ? cortes('mes', a, b).map(([i]) => h('i.risco.forte', { style: { left: `${r1(X(i))}px` } })) : [];
    const agora = new Date(), frac = ppd >= 20 ? (agora.getHours() + agora.getMinutes() / 60) / 24 : .5;
    grade.replaceChildren(...fds, ...riscos, ...fortes);
    let marcaHoje = tempo.querySelector('.gt-hoje'); if (!marcaHoje) { marcaHoje = h('i.gt-hoje'); tempo.append(marcaHoje); }
    marcaHoje.style.left = `${r1(X(hoje + frac))}px`;
  }
  function pintarLinhas(i0, i1, tudo) {
    for (const [id, v] of vivos) { const i = indice.get(id); if (tudo || i == null || i < i0 || i >= i1) { v.l.remove(); v.b?.remove(); v.base?.remove(); vivos.delete(id); } }
    const ls = [], bs = [];
    for (let i = i0; i < i1; i++) {
      const l = vis[i]; if (vivos.has(l.id)) continue;
      const v = { l: linha(l, i), b: barra(l, i), base: pref.base && l.base ? h('i.gt-base', { style: { left: `${X(diaN(l.base.ini))}px`, width: `${Math.max(3, l.base.dias * pref.ppd)}px`, top: `${i * LIN + (LIN + ALT) / 2 + 1}px` }, title: `Linha de base: ${periodo(diaN(l.base.ini), diaN(l.base.ini) + Math.max(1, l.base.dias) - 1)}` }) : null };
      vivos.set(l.id, v); ls.push(v.l); if (v.base) bs.push(v.base); if (v.b) bs.push(v.b);
    }
    arvore.append(...ls); barras.append(...bs);
    if (o.aoCriar) {
      let n = arvore.querySelector('.gt-nova');
      if (!n) { n = h('button.gt-nova', { onclick: () => o.aoCriar({ depois: vis.at(-1)?.id }) }, '+ Nova tarefa'); arvore.append(n); }
      n.style.top = `${vis.length * LIN}px`; n.hidden = !P.lista.length;
    }
  }
  function linha(l, i) {
    const gr = grupo(l), f = P.filhos.get(l.id), x = g(l), nivel = P.pais(l).length;
    return h(`div.gt-l${sel.has(l.id) ? '.sel' : ''}${gr ? '.grupo' : ''}${l.feito ? '.feito' : ''}${!gr && atrasada(l) ? '.atr' : ''}`, { 'data-id': l.id, role: 'row', style: { top: `${i * LIN}px` } },
      h('div.gt-c.nome', { 'data-k': 'nome', style: { '--n': nivel } },
        f ? h(`button.gt-seta${l.aberto === false ? '' : '.on'}`, { 'aria-label': l.aberto === false ? 'Expandir' : 'Recolher', tabindex: -1, html: ico(IC.dir), onclick: (e) => { e.stopPropagation(); o.aoDobrar(l.id, l.aberto === false); } }) : h('span.gt-seta'),
        gr ? null : l.marco ? h(`button.gt-los${l.feito ? '.on' : ''}`, { tabindex: -1, 'aria-label': l.feito ? 'Reabrir' : 'Concluir', style: { '--c': corDe(l) }, onclick: (e) => { e.stopPropagation(); o.aoFeito(l.id); } }) : marca(l.feito, () => o.aoFeito(l.id), '#34c759'),
        h('span.gt-nome', { title: l.nome }, l.nome || h('i', 'Sem nome'))),
      ...cols().map((c) => { const t = c.ver(l, x, gr); return h(`div.gt-c${c.centro ? '.centro' : ''}${c.classe ? `.${c.classe(l, x, gr) || 'n'}` : ''}`, { 'data-k': c.k, style: { width: `${c.larg}px` } }, t); }));
  }
  function barra(l, i) {
    const x = g(l); if (!x) return null;
    const gr = grupo(l), cor = corDe(l), tipo = l.marco ? 'marco' : gr ? 'resumo' : 'tarefa';
    const b = h(`div.gt-b.${tipo}${sel.has(l.id) ? '.sel' : ''}${l.feito ? '.feito' : ''}${crit?.tarefas.has(l.id) ? '.crit' : ''}${!gr && atrasada(l) ? '.atr' : ''}${corClara(cor) ? '.clara' : ''}${pref.links !== false && P.saem.get(l.id)?.some((k) => k.tipo === '0' || k.tipo === '2') ? '.sai' : ''}`, { 'data-id': l.id, style: cor ? { '--c': cor } : null },
      l.marco ? h('i.gt-dia') : h('div.gt-corpo', h('i.gt-p', { style: { width: `${(l.feito ? 1 : l.prog) * 100}%` } }), h('span.gt-dentro')), h('span.gt-fora'),
      gr ? null : [l.marco ? null : [h('i.gt-ha.i'), h('i.gt-ha.f'), h('i.gt-pk', { style: { left: `${(l.feito ? 1 : l.prog) * 100}%` } })]], l.grupo ? null : [h('i.gt-lig.i', { title: 'Arraste até outra barra para ligar' }), h('i.gt-lig.f', { title: 'Arraste até outra barra para ligar' })]);
    posicionar(b, l, i);
    return b;
  }
  function posicionar(b, l, i) {
    const x = g(l), w = l.marco ? ALT - 2 : Math.max(4, x.n * pref.ppd - (pref.ppd > 8 ? 2 : 0)), e = l.marco ? X(x.a + .5) - w / 2 : X(x.a) + (pref.ppd > 8 ? 1 : 0);
    Object.assign(b.style, { transform: `translate(${r1(e)}px, ${i * LIN + (LIN - ALT) / 2}px)`, width: `${r1(w)}px` });
    b.classList.toggle('fina', w < 34);
    const txt = pref.nomes ? l.nome : '', dentro = !l.marco && !grupo(l) && larguraTexto(txt) + 18 <= w, d = b.querySelector('.gt-dentro'), quem = pref.donos && l.dono ? l.dono : '';
    if (d) d.textContent = dentro ? txt : '';
    b.querySelector('.gt-fora').textContent = [dentro ? '' : l.marco && txt ? `${txt} · ${dataMes(x.a)}` : txt, quem].filter(Boolean).join(' · ');
    b.title = `${l.nome}\n${periodo(x.a, fimEx(x) - 1)}${l.marco ? '' : ` · ${plural(x.n, 'dia', 'dias')} (${plural(uteis(x.a, x.a + x.n), 'útil', 'úteis')})`}\n${l.marco ? (l.feito ? 'Concluído' : 'Marco') : `${Math.round((l.feito ? 1 : l.prog) * 100)}%`}${l.dono ? ` · ${l.dono}` : ''}`;
  }
  const caixaDe = (l, i) => {
    const x = g(l), y = i * LIN + LIN / 2;
    if (l.marco) { const c = X(x.a + .5), m = (ALT - 2) / 2; return { e: c - m, d: c + m, y, h: ALT, m: true }; }
    return { e: X(x.a) + (pref.ppd > 8 ? 1 : 0), d: X(x.a + x.n) - (pref.ppd > 8 ? 1 : 0), y: grupo(l) ? y - 3 : y, h: grupo(l) ? 10 : ALT };
  };
  function pintarLinks() {
    if (pref.links === false) return camada.replaceChildren();
    const i0 = Math.max(0, jan.y0) - 2, i1 = jan.y1 + 2, partes = [];
    for (const k of P.links) {
      const a = indice.get(k.de), b = indice.get(k.para);
      if (a == null || b == null || (a < i0 && b < i0) || (a > i1 && b > i1)) continue;
      const A = vis[a], B = vis[b]; if (!g(A) || !g(B)) continue;
      const [p, s] = rota(k.tipo, caixaDe(A, a), caixaDe(B, b), LIN), fim = p.at(-1), d = curva([...p.slice(0, -1), [fim[0] - s[0] * 4, fim[1] - s[1] * 4]]);
      partes.push([k.id === linkSel ? 3 : sel.has(k.de) || sel.has(k.para) ? 2 : crit?.links.has(k.id) ? 1 : 0, `<g class="gt-k${k.id === linkSel ? ' sel' : sel.has(k.de) || sel.has(k.para) ? ' viz' : ''}${crit?.links.has(k.id) ? ' crit' : ''}" data-link="${escHTML(k.id)}"><path class="toque" d="${d}"/><path class="fio" d="${d}"/><path class="seta" d="${ponta(fim, s)}"/></g>`]);
    }
    camada.innerHTML = partes.sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('');
  }

  // ---------------------------------------------------------------- seleção e vista
  function selecionar(ids, { avisar = true, link = null } = {}) {
    sel.clear(); ids.forEach((i) => sel.add(i)); linkSel = link;
    if (ids.length) ancora = ids.at(-1);
    for (const [id, v] of vivos) { v.l.classList.toggle('sel', sel.has(id)); v.b?.classList.toggle('sel', sel.has(id)); }
    if (jan) pintarLinks();
    if (avisar) o.aoSelecionar([...sel], link);
  }
  function clicar(id, e) {
    if (e.shiftKey && ancora && indice.has(ancora)) { const [a, b] = [indice.get(ancora), indice.get(id)].sort((x, y) => x - y), era = ancora; selecionar(vis.slice(a, b + 1).map((l) => l.id)); ancora = era; }
    else if (e.metaKey || e.ctrlKey) selecionar(sel.has(id) ? [...sel].filter((x) => x !== id) : [...sel, id]);
    else selecionar([id]);
  }
  function revelar(id, { x = true, suave = true } = {}) {
    const i = indice.get(id); if (i == null) return;
    const y = i * LIN, topo = rol.scrollTop, alto = rol.clientHeight - TOPO, l = vis[i], q = g(l), ida = {};
    if (y < topo) ida.top = Math.max(0, y - LIN); else if (y + LIN > topo + alto) ida.top = y - alto + LIN * 2;
    if (x && q && !el.classList.contains('so-lista')) { const a = X(q.a), b = X(fimEx(q)), e = rol.scrollLeft, w = larg(); if (b < e + 12 || a > e + w - 24) ida.left = Math.max(0, a - w * .25); }
    if (ida.top != null || ida.left != null) rol.scrollTo({ ...ida, behavior: suave ? 'smooth' : 'instant' });
  }
  const irPara = (d, suave = true) => rol.scrollTo({ left: Math.max(0, X(d) - larg() / 3), behavior: suave ? 'smooth' : 'instant' });
  function zoom(novo, px = larg() / 2) {
    novo = clamp(novo, .25, 90); const d = d0 + (rol.scrollLeft + px) / pref.ppd;
    pref.ppd = novo; medir(); rol.scrollLeft = X(d) - px; pintar(true); guardar(); o.aoZoom?.();
  }
  let anim = 0;
  function zoomSuave(novo, px = larg() / 2, d = d0 + (rol.scrollLeft + px) / pref.ppd) {
    cancelAnimationFrame(anim);
    const de = Math.log(pref.ppd), ate = Math.log(clamp(novo, .25, 90)), esq = d0 + (rol.scrollLeft + px) / pref.ppd, t0 = performance.now();
    const passo = (t) => {
      const k = Math.min(1, (t - t0) / 260), s = 1 - (1 - k) ** 3, dd = esq + (d - esq) * s;
      pref.ppd = Math.exp(de + (ate - de) * s); medir(); rol.scrollLeft = X(dd) - px; pintar(true); o.aoZoom?.();
      if (k < 1) anim = requestAnimationFrame(passo); else guardar();
    };
    anim = requestAnimationFrame(passo);
  }
  function ajustar(suave = true, min = .25) {
    const gs = P.lista.map(geo).filter(Boolean); if (!gs.length) return irPara(hojeN(), suave);
    const a = Math.min(...gs.map((x) => x.a)), b = Math.max(...gs.map(fimEx)), w = larg(), folga = Math.min(150, w * .14), ppd = clamp((w - folga - 20) / (b - a), min, 34), px = w / 2;
    const meio = ppd * (b - a) > w ? Math.max(a, Math.min(b, hojeN())) + (w * .2) / ppd : a + (w / 2 - 20) / ppd;
    if (suave) return zoomSuave(ppd, px, meio);
    pref.ppd = ppd; medir(); rol.scrollLeft = X(meio) - px;
    // projeto longo, aberto na altura de hoje: começa na primeira tarefa ainda em curso ou por vir
    const i = ppd * (b - a) > w ? vis.findIndex((l) => { const x = !grupo(l) && !l.feito && g(l); return x && fimEx(x) > hojeN(); }) : 0;
    rol.scrollTop = i * LIN > rol.clientHeight - TOPO - LIN * 4 ? (i - 2) * LIN : 0;
    pintar(true); o.aoZoom?.();
  }

  // ---------------------------------------------------------------- gestos (mouse, toque e controle remoto)
  /** a: { espera (toque longo no toque), iniciar() → false cancela, mover(s), fim(ok), clique(e), segurou(x, y), classe, solto (sem rolagem nas bordas) } */
  function comecar(e, a) {
    const toque = e.pointerType === 'touch', s = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, sx: rol.scrollLeft, sy: rol.scrollTop, on: false, mexeu: false }, pid = e.pointerId;
    s.dx = () => s.x - s.x0 + rol.scrollLeft - s.sx;
    let raf = 0, t = 0;
    const iniciar = () => { if (gesto || a.iniciar?.(s) === false) return sair(); s.on = true; gesto = s; el.classList.add(a.classe || 'gt-move'); if (toque && a.espera) navigator.vibrate?.(8); quadro(); };
    const quadro = () => { if (!a.solto) rolarBorda(s); if (s.mexeu) a.mover(s); raf = requestAnimationFrame(quadro); };
    const mv = (ev) => {
      if (ev.pointerId !== pid) return;
      s.x = ev.clientX; s.y = ev.clientY;
      const longe = Math.hypot(s.x - s.x0, s.y - s.y0);
      if (s.on) { if (longe > 3) s.mexeu = true; return; }
      if (toque && a.espera) { if (longe > 9) sair(); } else if (longe > 3) { s.mexeu = true; iniciar(); }
    };
    const sair = () => {
      clearTimeout(t); cancelAnimationFrame(raf); if (gesto === s) gesto = null; el.classList.remove(a.classe || 'gt-move');
      removeEventListener('pointermove', mv, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', parar, true); removeEventListener('keydown', esc, true);
    };
    const up = (ev) => {
      if (ev.pointerId !== pid) return;
      const { on } = s; sair();
      if (!on) return a.clique?.(ev);
      const engole = (c) => { c.stopPropagation(); c.preventDefault(); };
      addEventListener('click', engole, { capture: true, once: true }); setTimeout(() => removeEventListener('click', engole, true), 60);
      if (!s.mexeu) { a.fim?.(false); return a.segurou?.(s.x, s.y); }
      a.mover(s); a.fim?.(true);
    };
    const parar = (ev) => { if (ev.pointerId != null && ev.pointerId !== pid) return; const { on } = s; sair(); if (on) a.fim?.(false); };
    const esc = (ev) => { if (ev.key === 'Escape' && s.on) { ev.preventDefault(); ev.stopPropagation(); parar({}); } };
    if (toque && a.espera) t = setTimeout(iniciar, 260);
    addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', parar, true); addEventListener('keydown', esc, true);
  }
  function rolarBorda(s) {
    const q = rol.getBoundingClientRect(), v = (p, a, b, m) => (p < a + m ? -(((a + m - Math.max(p, a - m)) / m) ** 2) : p > b - m ? ((Math.min(p, b + m) - b + m) / m) ** 2 : 0) * 9;
    const para = (v1, ida) => (v1 * ida > 0 && Math.abs(ida) > 12 ? v1 : 0); // só rola para o lado em que a mão foi
    const dx = s.soY ? 0 : para(v(s.x, q.left + arv(), q.right, 44), s.x - s.x0), dy = para(v(s.y, q.top + TOPO, q.bottom, 34), s.y - s.y0);
    if (dx) rol.scrollLeft += dx < 0 ? Math.floor(dx) : Math.ceil(dx);
    if (dy) rol.scrollTop += dy < 0 ? Math.floor(dy) : Math.ceil(dy);
  }
  function mostrarDica(s, ...txt) {
    const q = el.getBoundingClientRect(); dica.hidden = false; dica.replaceChildren(...txt);
    dica.style.transform = `translate(${clamp(s.x - q.left - dica.offsetWidth / 2, 6, q.width - dica.offsetWidth - 6)}px, ${Math.max(4, s.y - q.top - 46)}px)`;
  }
  const textoGeo = (l, x) => [h('b', l.marco ? dataMes(x.a) : periodo(x.a, fimEx(x) - 1)), l.marco ? null : h('span', `${plural(x.n, 'dia', 'dias')} · ${plural(uteis(x.a, x.a + x.n), 'útil', 'úteis')}`)].filter(Boolean);
  function simular(mud) {
    const era = previa; previa = propagar(P, mud, pref);
    for (const id of new Set([...(era?.keys() || []), ...previa.keys()])) {
      const v = vivos.get(id), i = indice.get(id); if (!v) continue;
      const l = vis[i]; if (v.b) posicionar(v.b, l, i);
      const nova = linha(l, i); v.l.replaceWith(nova); v.l = nova;
    }
    pintarLinks();
  }
  function concluir(ok) {
    const p = previa; previa = null; dica.hidden = true;
    if (ok && p?.size) o.aoDatas([...p].map(([id, x]) => ({ id, ini: diaISO(x.a), dias: P.por.get(id).marco ? P.por.get(id).dias : x.n }))); else render();
  }
  const raizes = (ids) => { const s = new Set(ids); return P.lista.filter((l) => s.has(l.id) && !P.pais(l).some((p) => s.has(p.id))).map((l) => l.id); };
  function moverBarra(e, l) {
    let ult = 0, ids = [];
    comecar(e, {
      espera: !sel.has(l.id),
      iniciar() { if (l.fixo) return false; if (!sel.has(l.id)) selecionar([l.id]); ids = raizes([...sel]).filter((id) => geo(P.por.get(id)) && !P.por.get(id).fixo); return true; },
      mover(s) { const d = Math.round(s.dx() / pref.ppd); if (d !== ult) { ult = d; simular(ids.map((id) => ({ id, a: geo(P.por.get(id)).a + d }))); } mostrarDica(s, ...textoGeo(l, g(l))); },
      fim: (ok) => concluir(ok && ult), clique: (ev) => { clicar(l.id, ev); rol.focus({ preventScroll: true }); o.aoTocar?.(l.id, 'barra', ev); }, segurou: (x, y) => o.menuLinha([...sel], x, y),
    });
  }
  function redimensionar(e, l, inicio) {
    const q = geo(l); let ult = 0;
    comecar(e, {
      iniciar() { if (l.fixo) return false; selecionar([l.id]); return true; }, classe: 'gt-estica',
      mover(s) {
        const d = inicio ? Math.min(q.n - 1, Math.round(s.dx() / pref.ppd)) : Math.max(1 - q.n, Math.round(s.dx() / pref.ppd));
        if (d !== ult) { ult = d; simular([inicio ? { id: l.id, a: q.a + d, n: q.n - d } : { id: l.id, a: q.a, n: q.n + d }]); }
        mostrarDica(s, ...textoGeo(l, g(l)));
      }, fim: (ok) => concluir(ok && ult), clique: (ev) => clicar(l.id, ev),
    });
  }
  function progredir(e, l, b) {
    let p = l.prog;
    comecar(e, {
      iniciar: () => { if (l.fixo) return false; selecionar([l.id]); return true; }, classe: 'gt-estica', solto: true,
      mover(s) {
        const q = b.getBoundingClientRect(); p = clamp(Math.round(((s.x - q.left) / q.width) * 20) / 20, 0, 1);
        b.querySelector('.gt-p').style.width = b.querySelector('.gt-pk').style.left = `${p * 100}%`; mostrarDica(s, h('b', `${Math.round(p * 100)}%`));
      }, fim: (ok) => { dica.hidden = true; if (ok && p !== l.prog) o.aoProg(l.id, p); else render(); },
    });
  }
  function ligar(e, l, inicio) {
    const i = indice.get(l.id), cx = caixaDe(l, i), x1 = inicio ? cx.e : cx.d; let destino = null;
    const barraEm = (s) => {
      const q = tempo.getBoundingClientRect(), n = Math.floor((s.y - q.top) / LIN), m = vis[n], px = s.x - q.left;
      if (!m || m.id === l.id || m.grupo || !g(m)) return null;
      const c = caixaDe(m, n); return px > c.e - 26 && px < c.d + 26 ? { m, c, ini: px < (c.e + c.d) / 2 } : null;
    };
    comecar(e, {
      iniciar: () => { selecionar([l.id]); return true; }, classe: 'gt-liga',
      mover(s) {
        const q = tempo.getBoundingClientRect(), px = s.x - q.left, py = s.y - q.top; destino = barraEm(s);
        barras.querySelectorAll('.gt-b.mira').forEach((b) => b.classList.remove('mira', 'ini'));
        const x2 = destino ? (destino.ini ? destino.c.e : destino.c.d) : px, y2 = destino ? destino.c.y : py;
        if (destino) vivos.get(destino.m.id)?.b?.classList.add('mira', ...(destino.ini ? ['ini'] : []));
        elastico.setAttribute('d', `M${r1(x1)} ${cx.y}L${r1(x2)} ${r1(y2)}`);
        const tipo = destino && (inicio ? (destino.ini ? '1' : '3') : destino.ini ? '0' : '2');
        mostrarDica(s, ...(destino ? [h('b', TIPOS[tipo][1]), h('span', destino.m.nome)] : [h('span', 'Solte no começo ou no fim de outra barra')]));
      },
      fim(ok) { elastico.setAttribute('d', ''); dica.hidden = true; barras.querySelectorAll('.gt-b.mira').forEach((b) => b.classList.remove('mira', 'ini')); if (ok && destino) o.aoLigar(l.id, destino.m.id, inicio ? (destino.ini ? '1' : '3') : destino.ini ? '0' : '2'); },
    });
  }
  const diaEm = (x) => Math.floor(d0 + (x - tempo.getBoundingClientRect().left) / pref.ppd), linhaEm = (y) => vis[Math.floor((y - tempo.getBoundingClientRect().top) / LIN)];
  tempo.addEventListener('pointerdown', (e) => {
    if (e.button > 0 || e.ctrlKey || gesto) return;
    const b = e.target.closest('.gt-b'), k = e.target.closest('.gt-k'), l = b && P.por.get(b.dataset.id);
    if (l) {
      const c = e.target.classList;
      if (c.contains('gt-lig')) return ligar(e, l, c.contains('i'));
      if (c.contains('gt-ha')) return redimensionar(e, l, c.contains('i'));
      if (c.contains('gt-pk')) return progredir(e, l, b);
      return moverBarra(e, l);
    }
    if (k) return selecionar([], { link: k.dataset.link });
    const solta = linhaEm(e.clientY);
    if (solta && !g(solta) && !grupo(solta) && !solta.fixo) { // sem data: arrastar desenha o período
      let r = null;
      return comecar(e, {
        espera: true, iniciar: () => { selecionar([solta.id]); return true; },
        mover(s) { const q = diaEm(s.x0 + s.sx - rol.scrollLeft), f = diaEm(s.x), a = Math.min(q, f); r = { a, n: Math.abs(f - q) + 1 }; previa = new Map([[solta.id, r]]); const v = vivos.get(solta.id); v.b?.remove(); v.b = barra(solta, indice.get(solta.id)); barras.append(v.b); mostrarDica(s, ...textoGeo(solta, r)); },
        fim: (ok) => concluir(ok && r), clique: (ev) => clicar(solta.id, ev),
      });
    }
    if (e.pointerType === 'mouse') {
      comecar(e, { solto: true, classe: 'gt-mao', mover(s) { rol.scrollLeft = s.sx - (s.x - s.x0); rol.scrollTop = s.sy - (s.y - s.y0); }, clique: () => selecionar([]) });
    }
  });
  tempo.addEventListener('dblclick', (e) => {
    const b = e.target.closest('.gt-b'), k = e.target.closest('.gt-k');
    if (b) o.aoAbrir(b.dataset.id); else if (k) o.menuLink(k.dataset.link, e.clientX, e.clientY); else o.aoCriar?.({ iso: diaISO(diaEm(e.clientX)), depois: (linhaEm(e.clientY) || vis.at(-1))?.id });
  });
  tempo.addEventListener('click', (e) => { if (isTouch && !e.target.closest('.gt-b, .gt-k')) selecionar([]); });

  // ---------------------------------------------------------------- árvore: clique, ordem e nível
  arvore.addEventListener('pointerdown', (e) => {
    const r = e.target.closest('.gt-l'); if (!r || e.button > 0 || e.ctrlKey || gesto || e.target.closest('button, input')) return;
    const l = P.por.get(r.dataset.id); let fant = null, para = null, ids = [];
    comecar(e, {
      espera: true, classe: 'gt-ordem',
      iniciar(s) {
        if (!o.aoOrdenar || l.grupo || o.filtro?.()) return e.pointerType === 'touch'; // no toque ainda serve para abrir o menu
        s.soY = true; if (!sel.has(l.id)) selecionar([l.id]); ids = raizes([...sel]);
        fant = h('div.gt-fant', ids.length > 1 ? plural(ids.length, 'tarefa', 'tarefas') : l.nome || 'Sem nome'); el.append(fant); arvore.append(alvo); return true;
      },
      mover(s) {
        if (!fant) return;
        const q = arvore.getBoundingClientRect(), c = el.getBoundingClientRect(), dentro = new Set(ids), i = clamp(Math.round((s.y - q.top) / LIN), 0, vis.length);
        fant.style.transform = `translate(${s.x - c.left + 12}px, ${s.y - c.top + 8}px)`;
        const move = (x) => dentro.has(x.id) || P.pais(x).some((p) => dentro.has(p.id));
        let ant = i - 1; while (ant >= 0 && move(vis[ant])) ant--;
        let pro = i; while (pro < vis.length && move(vis[pro])) pro++;
        const A = vis[ant], B = vis[pro], nivelA = A ? P.pais(A).length : -1, podeEntrar = A && !A.marco && (A.grupo || !o.semFilhos), min = B ? P.pais(B).length : 0, max = A ? nivelA + (podeEntrar ? 1 : 0) : 0;
        const nivel = clamp(P.pais(l).length + Math.round((s.x - s.x0) / 16), Math.min(min, max), max), cadeia = A ? [A, ...P.pais(A)] : [];
        const pai = nivel ? cadeia.find((x) => P.pais(x).length === nivel - 1) : null, irmaos = (pai ? P.filhos.get(pai.id) || [] : P.lista.filter((x) => !P.pais(x).length)).filter((x) => !dentro.has(x.id));
        const depois = cadeia.find((x) => P.pais(x).length === nivel), antes = depois ? irmaos[irmaos.indexOf(depois) + 1] : irmaos[0];
        para = { pai: pai?.id || '', antes: antes?.id || null };
        alvo.hidden = false; Object.assign(alvo.style, { top: `${(ant + 1) * LIN}px`, left: `${24 + nivel * 16}px` });
      },
      fim(ok) { fant?.remove(); alvo.hidden = true; if (ok && fant && para) o.aoOrdenar(ids, para.pai, para.antes); },
      clique(ev) { const era = sel.size === 1 && sel.has(l.id); clicar(l.id, ev); rol.focus({ preventScroll: true }); if (!ev.shiftKey && !ev.metaKey && !ev.ctrlKey) { revelar(l.id); o.aoTocar?.(l.id, 'linha', ev, era); } },
      segurou: (x, y) => { if (!sel.has(l.id)) selecionar([l.id]); o.menuLinha([...sel], x, y); },
    });
  });
  arvore.addEventListener('dblclick', (e) => { const r = e.target.closest('.gt-l'), c = e.target.closest('[data-k]'); if (r && !e.target.closest('button, input')) editar(r.dataset.id, c?.dataset.k || 'nome'); });
  el.addEventListener('contextmenu', (e) => {
    if (e.target.closest('input, textarea')) return;
    e.preventDefault(); e.stopPropagation();
    const r = e.target.closest('.gt-l[data-id], .gt-b'), k = e.target.closest('.gt-k');
    if (gesto) return;
    if (e.target.closest('.gt-cab')) return o.menuColunas(e.clientX, e.clientY);
    if (r) { if (!sel.has(r.dataset.id)) selecionar([r.dataset.id]); return o.menuLinha([...sel], e.clientX, e.clientY); }
    if (k) { selecionar([], { link: k.dataset.link }); return o.menuLink(k.dataset.link, e.clientX, e.clientY); }
    if (e.target.closest('.gt-tempo')) o.menuVazio?.(e.clientX, e.clientY, diaISO(diaEm(e.clientX)), (linhaEm(e.clientY) || vis.at(-1))?.id);
  });

  // ---------------------------------------------------------------- edição na tabela
  const editaveis = () => ['nome', ...cols().filter((c) => c.aplicar).map((c) => c.k)];
  function editar(id, k = 'nome', { sumir = false } = {}) {
    revelar(id, { x: false, suave: false }); pintar();
    const l = P.por.get(id), cel = vivos.get(id)?.l.querySelector(`[data-k="${k}"]`), c = o.colunas.find((x) => x.k === k);
    if (!l || !cel || l.fixo || (k !== 'nome' && !(c?.aplicar && c.valor(l) != null))) return false;
    selecionar([id]);
    const campo = h('input.gt-campo', { value: k === 'nome' ? l.nome : c.valor(l), 'aria-label': k === 'nome' ? 'Nome' : c.nome, inputmode: c?.numero ? 'decimal' : 'text', placeholder: k === 'nome' ? 'Nome da tarefa' : '' });
    let pronto = false;
    const fechar = (salvar) => {
      if (pronto) return false;
      pronto = true; editando = null; const v = campo.value.trim();
      if (k === 'nome' && !v && (sumir || salvar)) { if (!l.nome) { o.aoVazio(id); return false; } render(); return true; }
      if (salvar && k === 'nome' && v !== l.nome) o.aoNome(id, v); else if (salvar && k !== 'nome' && v !== c.valor(l)) o.colunas.find((x) => x.k === k).aplicar(l, v); else render();
      return true;
    };
    const ir = (passo, k2 = k) => { const i = indice.get(id); if (fechar(true)) { const p = vis[clamp(i + passo, 0, vis.length - 1)]; if (p && !(passo && p.id === id)) editar(p.id, k2); else rol.focus({ preventScroll: true }); } };
    campo.addEventListener('blur', () => setTimeout(() => fechar(true), 0));
    campo.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.isComposing) return;
      const lista = editaveis(), j = lista.indexOf(k);
      if (e.key === 'Escape') { e.preventDefault(); if (k === 'nome' && !l.nome) { pronto = true; o.aoVazio(id); } else fechar(false); rol.focus({ preventScroll: true }); }
      else if (e.key === 'Enter') { e.preventDefault(); if (k !== 'nome') return ir(1); const tem = campo.value.trim(); if (fechar(true) && tem) o.aoEnter?.(id); }
      else if (e.key === 'Tab') { e.preventDefault(); const n = j + (e.shiftKey ? -1 : 1); if (n < 0) ir(-1, lista.at(-1)); else if (n >= lista.length) ir(1, 'nome'); else ir(0, lista[n]); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); ir(e.key === 'ArrowUp' ? -1 : 1); }
      else if (e.key === 'Backspace' && k === 'nome' && !campo.value) { e.preventDefault(); const i = indice.get(id); pronto = true; o.aoVazio(id); const p = vis[Math.max(0, i - 1)]; if (p) editar(p.id); }
    });
    campo.addEventListener('pointerdown', (e) => e.stopPropagation());
    const alvoCel = k === 'nome' ? cel.querySelector('.gt-nome') : cel;
    if (k === 'nome') alvoCel.replaceWith(campo); else {
      cel.replaceChildren(campo);
      if (c.data) cel.append(h('button.gt-cal', { 'aria-label': 'Calendário', html: ico(IC.calendario), onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); }, onclick: (e) => { e.stopPropagation(); const a = cel; pronto = true; escolherData(a, c.data(l), (v) => { c.aplicar(l, v); }); render(); } }));
    }
    editando = { id, k }; campo.focus({ preventScroll: true }); campo.select();
    return true;
  }

  // ---------------------------------------------------------------- rolagem, zoom e divisória
  let pedido = 0;
  rol.addEventListener('scroll', () => { if (!pedido) pedido = requestAnimationFrame(() => { pedido = 0; pintar(); el.classList.toggle('rolou', rol.scrollLeft > 2); }); }, { passive: true });
  rol.addEventListener('wheel', (e) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault(); zoom(pref.ppd * Math.exp(-clamp(e.deltaY, -60, 60) * (e.ctrlKey && Math.abs(e.deltaY) < 30 ? .012 : .006)), clamp(e.clientX - rol.getBoundingClientRect().left - arv(), 0, larg()));
  }, { passive: false });
  let pinca = null;
  const dedos = (t) => ({ d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), x: (t[0].clientX + t[1].clientX) / 2 - rol.getBoundingClientRect().left - arv() });
  rol.addEventListener('touchstart', (e) => { if (e.touches.length === 2 && !gesto) pinca = { ...dedos(e.touches), ppd: pref.ppd }; }, { passive: true });
  rol.addEventListener('touchmove', (e) => {
    if (pinca && e.touches.length === 2) { e.preventDefault(); const n = dedos(e.touches); zoom(pinca.ppd * (n.d / pinca.d), n.x); } else if (gesto) e.preventDefault();
  }, { passive: false });
  for (const t of ['touchend', 'touchcancel']) rol.addEventListener(t, (e) => { if (e.touches.length < 2) pinca = null; }, { passive: true });
  // pinça no trackpad do Safari
  let gs = null;
  rol.addEventListener('gesturestart', (e) => { if (isTouch) return; e.preventDefault(); gs = pref.ppd; });
  rol.addEventListener('gesturechange', (e) => { if (gs) { e.preventDefault(); zoom(gs * e.scale, e.clientX - rol.getBoundingClientRect().left - arv()); } });
  divisa.addEventListener('pointerdown', (e) => {
    if (e.button > 0) return; e.preventDefault(); const w = arv(), x = e.clientX, esq = d0 + rol.scrollLeft / pref.ppd;
    const mv = (ev) => { pref[chaveArv()] = clamp(w + ev.clientX - x, 0, el.clientWidth - (o.estreita() ? 0 : 160)); medir(); rol.scrollLeft = X(esq); pintar(true); };
    const up = () => { removeEventListener('pointermove', mv, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); el.classList.remove('gt-estica'); guardar(); o.aoZoom?.(); };
    el.classList.add('gt-estica'); addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  });
  divisa.addEventListener('dblclick', () => larguraArvore(o.estreita() ? 150 : cols().reduce((s, c) => s + c.larg, 300)));
  function larguraArvore(w) { const esq = d0 + rol.scrollLeft / pref.ppd; pref[chaveArv()] = w; medir(); rol.scrollLeft = X(esq); pintar(true); guardar(); }
  mesa.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || gesto) return;
    const i = Math.floor((e.clientY - tempo.getBoundingClientRect().top) / LIN), ok = i >= 0 && i < vis.length && !e.target.closest('.gt-topo');
    realce.hidden = !ok; if (ok) realce.style.transform = `translateY(${i * LIN}px)`;
  });
  mesa.addEventListener('pointerleave', () => { realce.hidden = true; });
  new ResizeObserver(() => {
    if (!rol.clientWidth || !P) return;
    const esq = d0 + rol.scrollLeft / pref.ppd, primeira = !medida; medir(); if (!primeira) rol.scrollLeft = X(esq); medida = rol.clientWidth; pintar(true); if (primeira) o.aoMostrar?.();
  }).observe(el);

  /** Teclado com o foco fora dos campos. Devolve true se tratou. */
  function tecla(e) {
    const id = [...sel].at(-1), i = indice.get(id), l = vis[i];
    if (e.altKey || e.metaKey || e.ctrlKey) {
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyA') { selecionar(vis.map((x) => x.id)); return true; }
      if ((e.metaKey || e.ctrlKey) && /^[=+-]$/.test(e.key)) { zoomSuave(pref.ppd * (e.key === '-' ? .6 : 1.6)); return true; }
      return false;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      const p = vis[i == null ? 0 : clamp(i + (e.key === 'ArrowDown' ? 1 : -1), 0, vis.length - 1)]; if (!p) return true;
      if (e.shiftKey && id) { const a = ancora; selecionar([...[...sel].filter((x) => x !== p.id), p.id]); ancora = a; } else selecionar([p.id]);
      revelar(p.id); return true;
    }
    if (e.key === 'ArrowLeft' && l) { if (P.filhos.get(id) && l.aberto !== false) o.aoDobrar(id, false); else if (P.por.has(l.pai)) { selecionar([l.pai]); revelar(l.pai); } return true; }
    if (e.key === 'ArrowRight' && l) { if (P.filhos.get(id) && l.aberto === false) o.aoDobrar(id, true); else if (P.filhos.get(id)) { selecionar([vis[i + 1].id]); revelar(vis[i + 1].id); } return true; }
    if (e.key === 'Enter' && l) return editar(id);
    if (e.key === 'Escape') { selecionar([]); return true; }
    if (e.key === 'Home' || e.key === 'End') { const p = e.key === 'Home' ? vis[0] : vis.at(-1); if (p) { selecionar([p.id]); revelar(p.id); } return true; }
    return false;
  }
  return {
    el, render, pintar, selecionar, guardarVista() { voltar = { d: d0 + rol.scrollLeft / pref.ppd, y: rol.scrollTop }; }, // ao sair da tela o navegador zera a rolagem
    revelar, irPara, editar, tecla, ajustar, zoomSuave, larguraArvore, raizes,
    hoje: () => irPara(hojeN()), nivel: () => nivelDe(pref.ppd), larguraAtual: arv, get sel() { return [...sel]; }, get link() { return linkSel; }, get plano() { return P; }, get editando() { return editando; }, get visiveis() { return vis; }, get critico() { return crit; },
  };
}

// ================================================================= impressão e imagem
/** Páginas A4 deitadas com a tabela e a linha do tempo inteira na largura. Devolve SVGs (1 mm = 4 unidades). */
export function paginasSVG(lista, links, { titulo, sub = '', critico = false, porPagina = 0 } = {}) {
  const P = plano(lista, links), gs = lista.map(geo).filter(Boolean), W = 1108, H = 752, T = 490, y0 = 92, F = '-apple-system, "Helvetica Neue", Helvetica, Arial, sans-serif', crit = critico && lista.length ? criticas(P) : null;
  const util = H - y0 - 8, n = porPagina ? 1 : Math.max(1, Math.ceil(lista.length / Math.floor(util / 18))), cabem = porPagina || Math.max(1, Math.ceil(lista.length / n)), LIN = porPagina ? 22 : clamp(util / cabem, 18, 22), alto = porPagina ? y0 + porPagina * LIN + 12 : H;
  let a = gs.length ? Math.min(...gs.map((x) => x.a)) : hojeN(), b = gs.length ? Math.max(...gs.map(fimEx)) : a + 30;
  const sobra = Math.max(1, Math.round((b - a) * .02)); a -= sobra; b += sobra + Math.round((b - a) * .06);
  const ppd = (W - T) / (b - a), X = (d) => T + (d - a) * ppd, nivel = nivelDe(Math.min(ppd, 34)), [cima, baixo] = FAIXAS[nivel], hoje = hojeN();
  const txt = (x, y, s, o = '', tam = 9.5, peso = 400) => `<text x="${r1(x)}" y="${r1(y)}" font-size="${tam}" font-weight="${peso}" ${o}>${escHTML(s)}</text>`, fonte = (p, t) => `${p} ${t}px ${F}`;
  const letra = lista.some((l) => larguraTexto(l.nome, fonte(P.filhos.get(l.id) || l.grupo ? 700 : 400, 9.5)) > 290 - P.pais(l).length * 10) ? 8 : 9.5;
  return Array.from({ length: n }, (_, pg) => {
    const linhas = lista.slice(pg * cabem, (pg + 1) * cabem), fim = y0 + linhas.length * LIN, s = [], idx = new Map(linhas.map((l, i) => [l.id, i]));
    s.push(txt(0, 20, caber(titulo, 800, fonte(700, 20)), '', 20, 700), txt(0, 38, sub, 'fill="#6e6e73"', 11), txt(W, 20, dataBR(hojeISO()), 'text-anchor="end" fill="#6e6e73"', 10), txt(W, 36, n > 1 ? `Página ${pg + 1} de ${n}` : '', 'text-anchor="end" fill="#6e6e73"', 10));
    if (nivel !== 'ano' && nivel !== 'tri' && ppd >= 2.2) for (const [i] of cortes('semana', a, b)) if (i + 5 >= a && i + 5 < b) s.push(`<rect x="${r1(X(i + 5))}" y="${y0}" width="${r1(Math.min(2, b - i - 5) * ppd)}" height="${fim - y0}" fill="#f5f5f7"/>`);
    for (const [t, y, al] of [[cima, 54, 18], [baixo, 72, 20]]) for (const [i, f] of cortes(t, a, b)) {
      const x = X(Math.max(i, a)), w = X(Math.min(f, b)) - x; s.push(`<rect x="${r1(x)}" y="${y}" width="${r1(w)}" height="${al}" fill="${y === 54 ? '#f5f5f7' : '#fff'}" stroke="#d8d8dc" stroke-width=".6"/>`);
      const r = y === 54 ? CORTE_TOPO[t](i) : rotuloCorte(t, i, w * 1.15); if (larguraTexto(r, fonte(600, 9)) < w - 3) s.push(txt(x + w / 2, y + al / 2 + 3.2, r, 'text-anchor="middle" fill="#3a3a3c"', 9, y === 54 ? 600 : 500));
      if (y === 72) s.push(`<path d="M${r1(x)} ${y0}V${fim}" stroke="#ececf0" stroke-width=".6"/>`);
    }
    for (const [x, r, an] of [[0, 'Tarefa', 'start'], [345, 'Início', 'end'], [393, 'Fim', 'end'], [418, '%', 'end'], [426, 'Responsável', 'start']]) s.push(txt(x, 86, r, `text-anchor="${an}" fill="#6e6e73"`, 9, 600));
    const caixa = (l, i) => { const x = geo(l), y = y0 + i * LIN + LIN / 2, gr = !!P.filhos.get(l.id) || l.grupo; return l.marco ? { e: X(x.a + .5) - 5, d: X(x.a + .5) + 5, y, h: 11, m: true } : { e: X(x.a), d: X(x.a + x.n), y: gr ? y - 2 : y, h: gr ? 6 : 11 }; };
    for (const k of links) {
      const i = idx.get(k.de), j = idx.get(k.para); if (i == null || j == null || !linhas[i].ini || !linhas[j].ini) continue;
      const [p, d] = rota(k.tipo, caixa(linhas[i], i), caixa(linhas[j], j), LIN), f = p.at(-1), c = crit?.links.has(k.id) ? '#ff3b30' : '#8e8e93';
      s.push(`<path d="${curva([...p.slice(0, -1), [f[0] - d[0] * 3, f[1] - d[1] * 3]], 3)}" fill="none" stroke="${c}" stroke-width=".8"/><path d="${ponta(f, d, 4)}" fill="${c}"/>`);
    }
    linhas.forEach((l, i) => {
      const y = y0 + i * LIN, m = y + LIN / 2, gr = !!P.filhos.get(l.id) || l.grupo, x = geo(l), rec = P.pais(l).length * 10, peso = gr ? 700 : 400, pr = l.feito ? 1 : l.prog, nome = duasLinhas(l.nome || 'Sem nome', 296 - rec, peso);
      s.push(`<path d="M0 ${y + LIN}H${W}" stroke="#ececf0" stroke-width=".6"/>`, ...(nome.length > 1 ? [txt(rec, m - 1.4, nome[0], '', 8, peso), txt(rec, m + 7, nome[1], '', 8, peso)] : [txt(rec, m + 3.2, nome[0], '', letra, peso)]));
      if (x) s.push(txt(345, m + 3.4, dataCurta(x.a), 'text-anchor="end"', 9), txt(393, m + 3.4, dataCurta(fimEx(x) - 1), `text-anchor="end"${!gr && atrasada(l) ? ' fill="#d70015"' : ''}`, 9));
      s.push(txt(418, m + 3.4, l.marco ? (l.feito ? '✓' : '') : `${Math.round(pr * 100)}`, 'text-anchor="end"', 9), txt(426, m + 3.2, caber(l.dono, 60, fonte(400, 8)), 'fill="#6e6e73"', 8));
      if (!x) return;
      const c = crit?.tarefas.has(l.id) ? '#ff3b30' : corDe(l) || '#0a7aff', q = caixa(l, i), w = Math.max(2, q.d - q.e);
      if (l.marco) s.push(`<path d="M${r1(q.e + 5)} ${m - 6}l6 6-6 6-6-6z" fill="${c}"/>`);
      else if (gr) s.push(`<path d="M${r1(q.e)} ${m - 5}h${r1(w)}v8l-4-4h${r1(8 - w)}l-4 4z" fill="${l.cor || '#48484a'}"/>`);
      else s.push(`<rect x="${r1(q.e)}" y="${m - 5.5}" width="${r1(w)}" height="11" rx="3" fill="#fff"/><rect x="${r1(q.e)}" y="${m - 5.5}" width="${r1(w)}" height="11" rx="3" fill="${c}" fill-opacity=".38"/>`, pr ? `<rect x="${r1(q.e)}" y="${m - 5.5}" width="${r1(w * pr)}" height="11" rx="3" fill="${c}"/>` : '');
      if (l.marco && W - q.d > 50) s.push(txt(q.d + 5, m + 3, dataMes(x.a, false), 'fill="#48484a" stroke="#fff" stroke-width="2.4" paint-order="stroke"', 8.5));
    });
    if (hoje >= a && hoje < b) s.push(`<path d="M${r1(X(hoje + .5))} ${y0 - 4}V${fim}" stroke="#ff3b30" stroke-width="1.1"/><circle cx="${r1(X(hoje + .5))}" cy="${y0 - 4}" r="2.4" fill="#ff3b30"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${alto}" width="${W}" height="${alto}" font-family='${F}' fill="#1d1d1f">${s.join('')}</svg>`;
  });
}
export const htmlGantt = (lista, links, op) => `<style>@page{size:A4 landscape;margin:10mm}body{margin:0}svg{display:block;width:277mm;height:188mm;break-after:page}svg:last-child{break-after:auto}</style>${paginasSVG(lista, links, op).join('')}`;
export async function pngGantt(lista, links, op, nome) {
  const [svg] = paginasSVG(lista, links, { ...op, porPagina: Math.max(6, lista.length) }), img = new Image();
  await new Promise((ok, falha) => { img.onload = ok; img.onerror = falha; img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; });
  const esc = Math.min(2, 16000 / img.height), m = 28, c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = (img.width + m * 2) * esc; c.height = (img.height + m * 2) * esc; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, m * esc, m * esc, img.width * esc, img.height * esc);
  await entregar(await new Promise((ok) => c.toBlob(ok, 'image/png')), `${nome}.png`);
}

// ================================================================= arquivo do PMOS
const STATUS = { 'To Do': ['A fazer', '#8e8e93'], 'In Progress': ['Em andamento', '#007aff'], Done: ['Concluída', '#34c759'] };
const PRIO = { High: ['Alta', '#ff3b30', 3], Medium: ['Média', '#ff9500', 2], Low: ['Baixa', '#8e8e93', 1] };
const DE_STATUS = { 'a fazer': 'To Do', 'em progresso': 'In Progress', 'em andamento': 'In Progress', feito: 'Done', concluido: 'Done', concluida: 'Done', todo: 'To Do', doing: 'In Progress', done: 'Done', 'to do': 'To Do', 'in progress': 'In Progress' };
const DE_PRIO = { alta: 'High', media: 'Medium', baixa: 'Low', high: 'High', medium: 'Medium', low: 'Low' };
/** Lê as datas que o PMOS já gravou: "dd-mm-aaaa HH:MM" (dhtmlx), "aaaa-mm-dd[ HH:MM]" e ISO com fuso. Devolve { n: dia, hora } ou null. */
function lerData(v) {
  if (v == null || v === '') return null;
  const s = String(v).trim(), m = /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s) || null, i = !m && /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/.exec(s);
  let y, me, d, hh = 0, mm = 0;
  if (m) [, d, me, y, hh = 0, mm = 0] = m.map(Number); else if (i && !/(Z|[+-]\d{2}:?\d{2})$/.test(s.slice(10))) [, y, me, d, hh = 0, mm = 0] = i.map(Number);
  else { const x = new Date(typeof v === 'number' ? v : s); if (Number.isNaN(x.getTime())) return null; [y, me, d, hh, mm] = [x.getFullYear(), x.getMonth() + 1, x.getDate(), x.getHours(), x.getMinutes()]; }
  let n = Math.round(Date.UTC(y, me - 1, d) / DIA); if (!Number.isFinite(n)) return null;
  hh ||= 0; mm ||= 0;
  // A janela de edição do PMOS grava o dia em UTC: no Brasil, 06/04 vira 05/04 às 21h.
  if (hh >= 21) { n++; hh = 0; mm = 0; }
  return { n, hora: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` };
}
const gravarData = (n, hora) => `${diaISO(n).split('-').reverse().join('-')} ${hora || '00:00'}`;
export const tarefaGantt = (nome = '', x = {}) => ({ id: novoId('gtsk'), pai: '', nome, ini: hojeISO(), dias: 1, prog: 0, marco: false, feito: false, status: 'To Do', prio: 'Medium', dono: '', notas: '', cor: '', ...x });
/** Põe a lista na ordem da árvore (pai, filhos, netos), aceitando qualquer ordem no arquivo. */
export function emArvore(lista) {
  const ids = new Set(lista.map((t) => t.id)), filhos = new Map(), r = [], vistos = new Set();
  for (const t of lista) { if (!ids.has(t.pai) || t.pai === t.id) t.pai = ''; if (!filhos.has(t.pai)) filhos.set(t.pai, []); filhos.get(t.pai).push(t); }
  const andar = (p) => { for (const t of filhos.get(p) || []) if (!vistos.has(t.id)) { vistos.add(t.id); r.push(t); andar(t.id); } };
  andar('');
  for (const t of lista) if (!vistos.has(t.id)) { t.pai = ''; vistos.add(t.id); r.push(t); andar(t.id); } // ciclo no arquivo
  return r;
}
/** Refaz datas (e progresso) dos grupos, de baixo para cima. so: Set com os grupos a refazer. */
export function resumir(lista, so = null, comProg = true) {
  for (let i = lista.length - 1; i >= 0; i--) {
    const p = lista[i]; if (so && !so.has(p.id)) continue;
    const f = lista.filter((t) => t.pai === p.id), gs = f.map(geo).filter(Boolean); if (!f.length) continue;
    if (gs.length) { const a = Math.min(...gs.map((x) => x.a)); p.ini = diaISO(a); p.dias = Math.max(...gs.map(fimEx)) - a; }
    if (!comProg) continue;
    const peso = f.reduce((s, t) => s + (t.marco ? 0 : Math.max(1, t.dias)), 0);
    p.prog = peso ? Math.round((f.reduce((s, t) => s + (t.marco ? 0 : Math.max(1, t.dias) * (t.feito ? 1 : t.prog)), 0) / peso) * 1000) / 1000 : f.every((t) => t.feito) ? 1 : 0;
    p.feito = f.every((t) => t.feito); p.status = p.feito ? 'Done' : p.prog > 0 ? 'In Progress' : 'To Do';
  }
}
/** Pacote de importação do PMOS (pmos.import.bundle): a parte do iaProjetos. */
export const doPacote = (raw) => (Array.isArray(raw?.apps) ? raw.apps.find((a) => a?.app === 'iaProjetos' && Array.isArray(a.tasks)) : /iaProjetos/i.test(raw?.schema || '') && Array.isArray(raw.tasks) ? raw : null);
export const statusPacote = (t) => { const s = semAcento(`${t.status_gerencial || ''} ${t.status || ''}`); return /conclu|homologad|corrigid/.test(s) && !/corrigido \?|ressalva/.test(s) ? 'done' : /andamento|teste|ressalva|aguard|tratativa/.test(s) ? 'doing' : 'todo'; };

function lerGantt(raw) {
  const pac = doPacote(raw);
  if (pac) {
    const fases = new Map(), lista = [];
    for (const t of pac.tasks) {
      const f = String(t.wbs || t.modulo_area || 'Outras'); if (!fases.has(f)) { const p = tarefaGantt(f, { tipo: 'project' }); fases.set(f, p); lista.push(p); }
      const st = DE_STATUS[statusPacote(t)], ini = dataOk(t.prazo);
      lista.push(tarefaGantt(String(t.titulo || ''), { pai: fases.get(f).id, ini, prog: st === 'Done' ? 1 : 0, feito: st === 'Done', status: st, prio: DE_PRIO[semAcento(t.prioridade)] || 'Medium', dono: String(t.responsavel_pessoa || t.area_responsavel || ''), notas: [t.descricao, t.observacao].filter(Boolean).join('\n\n') }));
    }
    for (const f of fases.values()) if (!lista.some((t) => t.pai === f.id && t.ini)) f.ini = '';
    const r = emArvore(lista); resumir(r); return { tarefas: r, links: [] };
  }
  let dados = Array.isArray(raw) ? raw : raw?.data || raw?.tasks;
  if (!Array.isArray(dados)) throw new Error('não é um cronograma');
  if (dados[0] && dados[0].text == null && (dados[0].title != null || dados[0].startDate != null)) { // tarefas do iaProjetos
    dados = dados.map((t) => { const a = dataOk(t.startDate) || dataOk(t.dueDate), b = dataOk(t.dueDate) || a, [i, f] = a <= b ? [a, b] : [b, a]; return { id: t.id, text: t.title, ...(a ? { start_date: i, duration: diaN(f) - diaN(i) + 1 } : { unscheduled: true }), progress: (+t.progress || 0) / 100, status: t.status, priority: t.priority, owner: t.owner, notes: t.description }; });
  }
  const ids = new Set(), lista = dados.filter((t) => t && typeof t === 'object').map((t) => {
    const i = lerData(t.start_date), f = lerData(t.end_date), marco = t.type === 'milestone', dur = Number(t.duration);
    let dias = i && f ? f.n - i.n : Number.isFinite(dur) ? Math.round(dur) : 1;
    if (dias < 0 || (!dias && !marco)) dias = 1;
    const ini = t.unscheduled ? '' : i ? diaISO(i.n) : f ? diaISO(f.n - dias) : hojeISO(), p = parseFloat(String(t.progress ?? 0).replace(',', '.')) || 0, prog = clamp(p > 1 ? p / 100 : p, 0, 1);
    const status = STATUS[t.status] ? t.status : DE_STATUS[semAcento(t.status)] || (prog >= 1 ? 'Done' : prog > 0 ? 'In Progress' : 'To Do'), rep = t.id == null || ids.has(String(t.id)), id = rep ? novoId('gtsk') : String(t.id), bi = lerData(t.baseline_start), bf = lerData(t.baseline_end);
    ids.add(id);
    return {
      id, pai: t.parent ? String(t.parent) : '', nome: String(t.text ?? ''), ini, dias, prog, marco, feito: status === 'Done' || prog >= 1, status, prio: PRIO[t.priority] ? t.priority : DE_PRIO[semAcento(t.priority)] || 'Medium', dono: t.owner === 'User' ? '' : String(t.owner ?? ''),
      notas: String(t.notes ?? ''), cor: /^#[0-9a-f]{6}$/i.test(t.color || '') ? t.color : '', ...(t.type ? { tipo: String(t.type) } : {}), ...(typeof t.open === 'boolean' ? { aberto: t.open } : {}), ...(i && i.hora !== '00:00' ? { hora: i.hora } : {}),
      ...(bi && bf ? { base: { ini: diaISO(bi.n), dias: Math.max(0, bf.n - bi.n) } } : {}), ...(+t.actual_time ? { tempo: +t.actual_time } : {}), bruto: rep ? { ...t, id } : t,
    };
  });
  const tarefas = emArvore(lista), tem = new Set(tarefas.map((t) => t.id)), projetos = new Set(tarefas.filter((t) => t.tipo === 'project').map((t) => t.id));
  if (projetos.size) resumir(tarefas, projetos, false); // como no PMOS, o grupo "project" segue as datas dos filhos
  const links = (Array.isArray(raw.links) ? raw.links : []).filter((k) => k && tem.has(String(k.source)) && tem.has(String(k.target))).map((k) => ({ id: String(k.id ?? novoId('lnk')), de: String(k.source), para: String(k.target), tipo: TIPOS[k.type] ? String(k.type) : '0', ...(+k.lag ? { lag: +k.lag } : {}), bruto: k }));
  return { tarefas, links };
}
/** Uma tarefa no formato do dhtmlx. Só escreve o que já existia no arquivo ou foi definido aqui. */
function gravarGantt(e) {
  const bruto = new Map(e.tarefas.map((t) => [t.id, t.bruto?.id ?? t.id])), pais = new Set(e.tarefas.map((t) => t.pai));
  const data = e.tarefas.filter((t) => t.nome.trim() || pais.has(t.id)).map((t) => {
    const b = t.bruto || {}, r = { ...b, id: bruto.get(t.id), text: t.nome }, por = (k, v, padrao = '') => { if (k in b || v !== padrao) r[k] = v; };
    if (t.ini) { const a = diaN(t.ini); Object.assign(r, { start_date: gravarData(a, t.hora), duration: t.dias, end_date: gravarData(a + t.dias, t.hora) }); delete r.unscheduled; } else { delete r.start_date; delete r.end_date; r.duration = t.dias; r.unscheduled = true; }
    Object.assign(r, { progress: t.prog, parent: t.pai ? bruto.get(t.pai) ?? 0 : 0 });
    const tipo = t.marco ? 'milestone' : t.tipo === 'milestone' ? '' : t.tipo || ''; if (tipo) r.type = tipo; else delete r.type;
    if (t.status !== b.status && !(DE_STATUS[semAcento(b.status)] === t.status)) r.status = t.status;
    if (t.prio !== b.priority && !(DE_PRIO[semAcento(b.priority)] === t.prio)) r.priority = t.prio;
    if (t.dono || b.owner !== 'User') por('owner', t.dono);
    por('notes', t.notas); if (t.cor !== b.color) { if (t.cor) r.color = t.cor; else delete r.color; }
    if (t.aberto != null && pais.has(t.id)) r.open = t.aberto;
    if (t.base) { const a = diaN(t.base.ini); r.baseline_start = gravarData(a, t.hora); r.baseline_end = gravarData(a + t.base.dias, t.hora); } else { delete r.baseline_start; delete r.baseline_end; }
    if (t.tempo) r.actual_time = t.tempo;
    return r;
  }), tem = new Set(data.map((t) => String(t.id)));
  return { data, links: e.links.filter((k) => tem.has(String(bruto.get(k.de))) && tem.has(String(bruto.get(k.para)))).map((k) => { const r = { ...k.bruto, id: k.bruto?.id ?? k.id, source: bruto.get(k.de), target: bruto.get(k.para), type: k.tipo }; if (k.lag) r.lag = k.lag; else delete r.lag; return r; }) };
}

// ================================================================= modelos
/** [nome, nível, começo em dias a partir da próxima segunda, dias (0 = marco), progresso, responsável, depende da linha anterior?] */
function modelo(linhas) {
  return () => {
    const base = segunda(hojeN()) + 7, pilha = [], tarefas = [], links = [];
    for (const [nome, nivel, a, dias, prog = 0, dono = '', dep = null] of linhas) {
      const t = tarefaGantt(nome, { pai: nivel ? pilha[nivel - 1].id : '', ini: diaISO(base + a), dias: dias || 1, marco: dias === 0, prog, feito: prog >= 1, status: prog >= 1 ? 'Done' : prog ? 'In Progress' : 'To Do', dono });
      pilha[nivel] = t; tarefas.push(t);
      for (const d of [dep].flat()) if (d != null) links.push({ id: novoId('lnk'), de: tarefas.find((x) => x.nome === d).id, para: t.id, tipo: '0' });
    }
    for (const t of tarefas) if (tarefas.some((x) => x.pai === t.id)) Object.assign(t, { tipo: 'project', aberto: true });
    resumir(tarefas); return { tarefas, links };
  };
}
const M_PROJETO = modelo([
  ['Preparação', 0, 0, 5], ['Termo de abertura', 1, 0, 5, .6, 'Ana Souza'], ['Levantar requisitos', 1, 7, 12, .2, 'Bruno Lima', 'Termo de abertura'], ['Plano aprovado', 1, 18, 0, 0, 'Direção', 'Levantar requisitos'],
  ['Execução', 0, 21, 5], ['Configurar o ambiente', 1, 21, 5, 0, 'Bruno Lima', 'Plano aprovado'], ['Desenvolver a solução', 1, 28, 26, 0, 'Equipe técnica', 'Configurar o ambiente'], ['Migrar os dados', 1, 42, 12, 0, 'Carla Dias', 'Configurar o ambiente'], ['Testar com os usuários', 1, 56, 12, 0, 'Ana Souza', ['Desenvolver a solução', 'Migrar os dados']],
  ['Implantação', 0, 70, 5], ['Treinar as equipes', 1, 70, 5, 0, 'Carla Dias', 'Testar com os usuários'], ['Entrada em produção', 1, 77, 0, 0, 'Direção', 'Treinar as equipes'], ['Acompanhar e ajustar', 1, 78, 18, 0, 'Bruno Lima', 'Entrada em produção'],
]);
const M_EVENTO = modelo([
  ['Antes do evento', 0, 0, 5], ['Definir tema e público', 1, 0, 4, 1, 'Ana Souza'], ['Reservar o auditório', 1, 4, 1, 1, 'Bruno Lima', 'Definir tema e público'], ['Confirmar palestrantes', 1, 7, 12, .3, 'Ana Souza', 'Definir tema e público'], ['Divulgar e abrir inscrições', 1, 21, 19, 0, 'Comunicação', 'Confirmar palestrantes'], ['Preparar materiais', 1, 28, 12, 0, 'Carla Dias'],
  ['Evento', 0, 42, 2], ['Abertura', 1, 42, 0, 0, 'Direção', ['Divulgar e abrir inscrições', 'Preparar materiais']], ['Palestras e oficinas', 1, 42, 2, 0, 'Ana Souza'],
  ['Depois do evento', 0, 45, 5], ['Enviar certificados', 1, 45, 3, 0, 'Bruno Lima', 'Palestras e oficinas'], ['Relatório final', 1, 45, 10, 0, 'Carla Dias', 'Palestras e oficinas'],
]);
function mini(e) {
  const gs = e.tarefas.map(geo).filter(Boolean), a = Math.min(...gs.map((x) => x.a)), n = Math.max(...gs.map(fimEx)) - a || 1;
  return `<div class="gnt-mini">${e.tarefas.slice(0, 12).map((t) => { const x = geo(t), gr = e.tarefas.some((f) => f.pai === t.id); return `<div><span${gr ? ' class="g"' : ''}>${escHTML(t.nome)}</span><p><i class="${t.marco ? 'm' : gr ? 'r' : ''}" style="left:${((x.a - a) / n) * 100}%;width:${(x.n / n) * 100}%"></i></p></div>`; }).join('')}</div>`;
}

// ================================================================= app
const FILTROS = [['atrasadas', 'Atrasadas'], ['semana', 'Próximos 7 dias'], ['andamento', 'Em andamento'], ['alta', 'Prioridade alta'], ['marcos', 'Marcos'], ['livres', 'Sem responsável']];
const MODO = { empurrar: 'Empurrar as dependentes, se preciso', junto: 'Mover as dependentes junto', livre: 'Não mexer nas outras' };
const G_IC = {
  marco: '<path d="M10 3.5 16.5 10 10 16.5 3.5 10z"/>', hoje: '<rect x="3.5" y="4.5" width="13" height="12" rx="2.2"/><path d="M3.5 8.5h13M7 2.8v3M13 2.8v3"/><circle cx="10" cy="12.4" r="1.5" fill="currentColor"/>',
  ajustar: '<path d="M3 4v12M17 4v12M5.5 10h9M8 7.2 5.2 10 8 12.8M12 7.2l2.8 2.8-2.8 2.8"/>', ver: '<path d="M2.5 10S5.2 4.8 10 4.8 17.5 10 17.5 10 14.8 15.2 10 15.2 2.5 10 2.5 10z"/><circle cx="10" cy="10" r="2.3"/>',
  lista: '<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M8.5 4v12M11 7.5h4M11 10h3"/>', play: '<path d="M7 5v10l8-5z" fill="currentColor"/>', pausa: '<path d="M7 5v10M13 5v10" stroke-width="2.6"/>',
};
export const ICG = G_IC;
export const estiloGantt = () => estilo('gantt', ESTILO);
export const passo = (v, fn, suf = '') => h('div.gnt-passo', h('button.btn', { 'aria-label': 'Menos', onclick: () => fn(-1) }, '−'), h('b', `${v}${suf}`), h('button.btn', { 'aria-label': 'Mais', onclick: () => fn(1) }, '+'));
export const botaoDia = (rot, iso, fn) => { const b = h(`button.gnt-data${iso ? '' : '.vazio'}`, { onclick: () => escolherData(b, iso, fn) }, h('small', rot), h('b', iso ? dataMes(diaN(iso), true) : 'Sem data')); return b; };
/** Avatar sem o complemento entre parênteses: "Ana (TI)" vira AN. */
export const rosto = (n, vazio) => { const a = avatar(String(n || '').replace(/\s*[([].*$/, '').trim() || n, vazio); if (n) a.title = n; return a; };
export const quem = (s) => { const p = pessoas(s); return p.length > 1 ? h('span.gt-gente', { title: s }, rosto(p[0]), h('small', `+${p.length - 1}`)) : p.length ? rosto(s.trim()) : ''; };
export { NIVEIS, inicioMin, atrasada as linhaAtrasada };
const relogio = (s) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export default {
  id: 'gantt', nome: 'Gantt', ext: 'gantt', nomeDoc: 'Cronograma', largura: 1300, altura: 760,
  vazio: () => ({ tarefas: [], links: [] }),
  ler: (texto) => lerGantt(JSON.parse(texto)),
  gravar: gravarGantt,
  modelos: [
    { nome: 'Em branco', preview: '<div class="gnt-mini"></div>', estado: () => ({ tarefas: [], links: [] }) }, { nome: 'Projeto', desc: 'Da abertura à entrega', preview: mini(M_PROJETO()), estado: M_PROJETO },
    { nome: 'Evento', desc: 'Antes, durante e depois', preview: mini(M_EVENTO()), estado: M_EVENTO },
  ],

  montar(ctx) {
    estiloComum(ctx.root); estiloGantt();
    const guardado = appData.get('gantt', {}), pref = { ppd: 13, arvore: 488, arvoreE: 150, critico: false, base: true, fds: true, nomes: true, donos: false, links: true, modo: 'empurrar', pular: true, ...guardado, cols: { ini: true, fim: true, dias: true, prog: true, dono: true, ...guardado.cols } };
    const filtro = { texto: '', modo: '', pessoa: '' }, guardar = () => appData.set('gantt', pref);
    let novoDoc = false, cron = null, copia = [];
    const fita = h('div.gnt-fita'), inspetor = h('aside.of-inspector'), hist = historico(ctx, () => render());
    const T = () => ctx.estado.tarefas, L = () => ctx.estado.links, achar = (id) => T().find((t) => t.id === id), filhosDe = (id) => T().filter((t) => t.pai === id), ehGrupo = (id) => T().some((t) => t.pai === id);
    const mudar = (chave) => { hist.registrar(chave); render(); }, M = () => plano(T(), L());
    const nomes = () => [...new Set(T().flatMap((t) => pessoas(t.dono)))].sort((a, b) => a.localeCompare(b, 'pt-BR')), num = (id) => T().findIndex((t) => t.id === id) + 1;
    /** Bloco contíguo da tarefa com tudo o que está dentro dela. */
    const ramo = (l, id) => { const i = l.findIndex((t) => t.id === id), dentro = new Set([id]); let f = i + 1; while (f < l.length && dentro.has(l[f].pai)) dentro.add(l[f++].id); return [i, f]; };
    const acima = (ids) => { const r = new Set(); for (const id of ids) for (let p = achar(achar(id)?.pai); p && !r.has(p.id); p = achar(p.pai)) r.add(p.id); return r; };

    // ---------------------------------------------------------------- alterações
    function situar(t, { prog, status }) {
      if (status) { t.status = status; if (status === 'Done') t.prog = 1; else if (t.prog >= 1) t.prog = 0; } else { t.prog = prog; t.status = prog >= 1 ? 'Done' : prog > 0 ? 'In Progress' : t.status === 'Done' ? 'To Do' : t.status; }
      t.feito = t.status === 'Done';
    }
    function aplicar(ids, fn, chave) { // em grupos, vale para as tarefas de dentro
      const alvo = new Set(ids.flatMap((id) => M().folhas(id).map((t) => t.id)));
      T().forEach((t) => alvo.has(t.id) && fn(t)); resumir(T(), acima(alvo)); mudar(chave);
    }
    const emTodas = (ids, fn, chave) => { ids.forEach((id) => fn(achar(id))); mudar(chave); };
    function datas(mud, chave) { for (const m of mud) Object.assign(achar(m.id), { ini: m.ini, dias: m.dias }); mudar(chave); }
    /** Muda as datas por fora do arraste (tabela, painel e menus), com o mesmo efeito nas dependentes. */
    function agendar(mud, chave) { const p = propagar(M(), mud, pref); datas([...p].map(([id, x]) => ({ id, ini: diaISO(x.a), dias: achar(id).marco ? achar(id).dias : x.n })), chave); }
    function porInicio(t, iso) {
      if (!iso) { if (ehGrupo(t.id)) return motor.render(); t.ini = ''; resumir(T(), acima([t.id])); return mudar(); }
      if (!t.ini) { t.ini = iso; resumir(T(), acima([t.id])); return mudar(); }
      agendar([{ id: t.id, a: diaN(iso) }]);
    }
    function porFim(t, iso) { if (!iso || ehGrupo(t.id) || t.marco) return iso && t.marco ? porInicio(t, iso) : motor.render(); const a = t.ini ? diaN(t.ini) : diaN(iso), f = diaN(iso); t.ini ||= iso; agendar([f >= a ? { id: t.id, a, n: f - a + 1 } : { id: t.id, a: f, n: 1 }]); }
    const adiar = (ids, d) => agendar(motor.raizes(ids).filter((id) => achar(id).ini).map((id) => ({ id, a: diaN(achar(id).ini) + d })));
    function criar({ iso, depois, marco = false, dentro = false, nome = '' } = {}) {
      if (filtro.texto || filtro.modo || filtro.pessoa) limparFiltros(false);
      const l = T(), ref = depois && achar(depois), t = tarefaGantt(nome, { marco, dias: 1, dono: '' });
      if (dentro && ref) { t.pai = ref.id; ref.aberto = true; } else if (ref) t.pai = ehGrupo(ref.id) && ref.aberto !== false && !iso ? ref.id : ref.pai;
      const irmas = l.filter((x) => x.pai === t.pai), ult = t.pai === ref?.id ? irmas.at(-1) : ref, g = ult && geo(ult);
      t.ini = iso || (g ? diaISO(ult.marco ? g.a : proximoUtil(g.a + g.n)) : achar(t.pai)?.ini || hojeISO());
      if (!iso && !marco && g && !ult.marco && !ehGrupo(ult.id)) t.dias = Math.min(5, g.n);
      const p = t.pai && t.pai === ref?.id ? (dentro ? ramo(l, ref.id)[1] : ramo(l, ref.id)[0] + 1) : ref ? ramo(l, ref.id)[1] : l.length;
      l.splice(p, 0, t); virarGrupo(t.pai); resumir(l, acima([t.id]), false); hist.registrar('nova'); render();
      motor.revelar(t.id, { suave: false });
      if (estreita(ctx)) { motor.selecionar([t.id]); detalhes(true); inspetor.querySelector('.pjx-titulo')?.focus(); } else motor.editar(t.id);
    }
    const virarGrupo = (id) => { const p = id && achar(id); if (!p || p.marco || p.tipo === 'project') return; if (filhosDe(id).length < 2) p.era = { ini: p.ini, dias: p.dias, prog: p.prog, feito: p.feito, status: p.status }; p.tipo = 'project'; };
    const desvirar = (ids) => ids.forEach((id) => { const p = achar(id); if (p && p.tipo === 'project' && !ehGrupo(id)) { Object.assign(p, p.era); delete p.tipo; delete p.era; } }); // volta às datas que tinha antes de virar grupo
    function apagar(ids, { calado = false } = {}) {
      const raiz = motor.raizes(ids); if (!raiz.length) return;
      const l = T(), i = motor.visiveis.findIndex((t) => t.id === raiz[0]), pais = [...acima(raiz)], tira = new Set(), nome = achar(raiz[0]).nome;
      for (const id of raiz) { const [a, f] = ramo(l, id); l.splice(a, f - a).forEach((t) => tira.add(t.id)); }
      ctx.estado.links = L().filter((k) => !tira.has(k.de) && !tira.has(k.para)); desvirar(pais); resumir(l, new Set(pais)); mudar(calado ? 'nova' : null);
      const viz = motor.visiveis[Math.min(i, motor.visiveis.length - 1)]; motor.selecionar(viz && !estreita(ctx) ? [viz.id] : []);
      if (!calado) aviso(ctx.root, tira.size > 1 ? `${tira.size} tarefas apagadas` : `“${nome || 'Tarefa'}” apagada`, 'Desfazer', hist.desfazer);
    }
    function levar(ids, pai, antes) {
      const l = T(), velhos = [...acima(ids)], blocos = motor.raizes(ids).map((id) => { const [a, f] = ramo(l, id); return l.splice(a, f - a); });
      let p = antes ? l.findIndex((t) => t.id === antes) : pai ? ramo(l, pai)[1] : l.length; if (p < 0) p = l.length;
      for (const b of blocos) { b[0].pai = pai; l.splice(p, 0, ...b); p += b.length; }
      if (pai) { achar(pai).aberto = true; virarGrupo(pai); } desvirar(velhos); resumir(l, new Set([...velhos.filter(achar), ...acima(ids)])); mudar();
    }
    function nivel(ids, d) {
      for (const id of motor.raizes(ids)) {
        const t = achar(id), irmas = filhosDe(t.pai), i = irmas.indexOf(t);
        if (d > 0) { const a = irmas[i - 1]; if (a && !a.marco) levar([id], a.id, null); } else if (t.pai) { const p = achar(t.pai), tios = filhosDe(p.pai); levar([id], p.pai, tios[tios.indexOf(p) + 1]?.id || null); }
      }
      motor.selecionar(ids);
    }
    function ordem(ids, d) { const r = motor.raizes(ids), t = achar(d < 0 ? r[0] : r.at(-1)), irmas = filhosDe(t.pai).filter((x) => x === t || !r.includes(x.id)), i = irmas.indexOf(t) + d; if (i < 0 || i >= irmas.length) return; levar(r, t.pai, d < 0 ? irmas[i].id : irmas[i + 1]?.id || null); motor.selecionar(ids); motor.revelar(ids[0]); }
    function duplicar(ids, nomeExtra = ' (cópia)') {
      const l = T(), novos = [], mapa = new Map();
      for (const id of motor.raizes(ids)) {
        const [a, f] = ramo(l, id), b = l.slice(a, f).map((t) => { const { bruto, ...x } = JSON.parse(JSON.stringify(t)); const n = { ...x, id: novoId('gtsk') }; mapa.set(t.id, n.id); return n; });
        b.forEach((t) => { if (mapa.has(t.pai)) t.pai = mapa.get(t.pai); }); b[0].nome += nomeExtra; l.splice(f, 0, ...b); novos.push(b[0].id);
      }
      for (const k of [...L()]) if (mapa.has(k.de) && mapa.has(k.para)) L().push({ id: novoId('lnk'), de: mapa.get(k.de), para: mapa.get(k.para), tipo: k.tipo, ...(k.lag ? { lag: k.lag } : {}) });
      mudar(); motor.selecionar(novos); motor.revelar(novos[0]);
    }
    function ligar(de, para, tipo = '0', calado = false) {
      const P = M(), a = achar(de), b = achar(para), ja = L().find((k) => (k.de === de && k.para === para) || (k.de === para && k.para === de));
      const erro = P.pais(a).includes(b) || P.pais(b).includes(a) ? 'Uma tarefa não pode depender do próprio grupo' : !ja && alcanca(P, para, de) ? 'Essa ligação criaria um ciclo' : ja && ja.de === para ? 'As duas já estão ligadas no sentido contrário' : '';
      if (erro) { if (!calado) aviso(ctx.root, erro); motor.render(); return false; }
      if (ja) ja.tipo = tipo; else L().push({ id: novoId('lnk'), de, para, tipo });
      if (pref.modo !== 'livre' && a.ini && b.ini) { const k = ja || L().at(-1), falta = inicioMin(k, geo(a), geo(b)) - geo(b).a; if (falta > 0) { const p = propagar(M(), [{ id: para, a: geo(b).a + falta }], pref); for (const [id, x] of p) Object.assign(achar(id), { ini: diaISO(x.a), dias: achar(id).marco ? achar(id).dias : x.n }); } }
      mudar(); return true;
    }
    const emSequencia = (ids) => { const l = T().filter((t) => ids.includes(t.id) && !ehGrupo(t.id)); for (let i = 1; i < l.length; i++) ligar(l[i - 1].id, l[i].id, '0', true); motor.selecionar(ids); };
    const desligar = (ids) => { ctx.estado.links = L().filter((k) => !(ids.includes(k.de) || ids.includes(k.para))); mudar(); };
    const apagarLink = (id) => { ctx.estado.links = L().filter((k) => k.id !== id); mudar(); aviso(ctx.root, 'Dependência apagada', 'Desfazer', hist.desfazer); };
    const alternarMarco = (ids) => emTodas(ids.filter((id) => !ehGrupo(id)), (t) => { t.marco = !t.marco; if (t.marco) t.tipo = 'milestone'; else { delete t.tipo; t.dias = Math.max(1, t.dias); } });
    function ordenar(f) { const l = T(), por = new Map(); l.forEach((t) => { if (!por.has(t.pai)) por.set(t.pai, []); por.get(t.pai).push(t); }); por.forEach((v) => v.sort(f)); const r = [], andar = (p) => (por.get(p) || []).forEach((t) => { r.push(t); andar(t.id); }); andar(''); ctx.estado.tarefas.splice(0, l.length, ...r); mudar(); }
    function linhaBase(acao) { T().forEach((t) => { if (acao === 'apagar') delete t.base; else if (t.ini) t.base = { ini: t.ini, dias: t.dias }; }); if (acao !== 'apagar') { pref.base = true; guardar(); } mudar(); aviso(ctx.root, acao === 'apagar' ? 'Linha de base apagada' : 'Linha de base salva: as próximas mudanças aparecem comparadas a ela', 'Desfazer', hist.desfazer); }

    // ---------------------------------------------------------------- colunas e motor
    const COLS = [
      { k: 'ini', nome: 'Início', larg: 64, centro: true, ver: (l, g) => (g ? dataCurta(g.a) : '—'), valor: (l) => (l.ini ? dataBR(l.ini) : ''), data: (l) => l.ini, aplicar: (l, v) => { const t = achar(l.id), iso = v && lerDigitada(v, t.ini); if (v && !iso) return motor.render(); porInicio(t, iso); } },
      { k: 'fim', nome: 'Fim', larg: 64, centro: true, classe: (l, g, gr) => (!gr && atrasada(l) ? 'atraso' : ''), ver: (l, g) => (g ? dataCurta(fimEx(g) - 1) : '—'), valor: (l) => (l.ini ? dataBR(diaISO(fimEx(geo(l)) - 1)) : ''), data: (l) => l.ini && diaISO(fimEx(geo(l)) - 1), aplicar: (l, v) => porFim(achar(l.id), lerDigitada(v, l.ini)) },
      { k: 'dias', nome: 'Dias', larg: 42, centro: true, numero: true, ver: (l, g) => (l.marco || !g ? '—' : String(g.n)), valor: (l) => (l.marco || ehGrupo(l.id) ? null : String(l.dias)), aplicar: (l, v) => { const n = parseInt(v, 10); if (n > 0 && n < 5000) { if (l.ini) agendar([{ id: l.id, a: diaN(l.ini), n }]); else { achar(l.id).dias = n; mudar(); } } else motor.render(); } },
      { k: 'uteis', nome: 'Úteis', larg: 42, centro: true, ver: (l, g) => (l.marco || !g ? '—' : String(uteis(g.a, g.a + g.n))) },
      { k: 'prog', nome: '%', larg: 44, centro: true, numero: true, classe: (l) => (l.feito ? 'verde' : ''), ver: (l) => (l.marco ? (l.feito ? '✓' : '—') : `${Math.round((l.feito ? 1 : l.prog) * 100)}%`), valor: (l) => (l.marco || ehGrupo(l.id) ? null : String(Math.round(l.prog * 100))), aplicar: (l, v) => { const n = parseFloat(v.replace(',', '.')); if (n >= 0) aplicar([l.id], (t) => situar(t, { prog: clamp(n / 100, 0, 1) })); else motor.render(); } },
      { k: 'sit', nome: 'Situação', larg: 92, ver: (l) => h('span.gt-sit', { style: { '--c': STATUS[l.status][1] } }, STATUS[l.status][0]) },
      { k: 'prio', nome: 'Prior.', larg: 42, centro: true, ver: (l, g, gr) => (gr ? '' : nivelPrio(PRIO[l.prio][2], PRIO[l.prio][1], `Prioridade ${PRIO[l.prio][0].toLowerCase()}`)) },
      { k: 'pred', nome: 'Depende de', larg: 78, ver: (l) => L().filter((k) => k.para === l.id).map((k) => `${num(k.de)}${k.tipo === '0' ? '' : TIPOS[k.tipo][0]}${k.lag ? (k.lag > 0 ? `+${k.lag}` : k.lag) : ''}`).join('; '), valor: (l) => L().filter((k) => k.para === l.id).map((k) => `${num(k.de)}${k.tipo === '0' && !k.lag ? '' : TIPOS[k.tipo][0]}${k.lag ? (k.lag > 0 ? `+${k.lag}` : k.lag) : ''}`).join('; '), aplicar: predecessoras },
      { k: 'num', nome: 'Nº', larg: 34, centro: true, ver: (l) => String(num(l.id)) },
      { k: 'dono', nome: 'Resp.', larg: 44, centro: true, ver: (l, g, gr) => (l.dono || !gr ? quem(l.dono) : ''), valor: (l) => l.dono, aplicar: (l, v) => { achar(l.id).dono = v; mudar(); } },
    ];
    /** "3; 5II+2": números das linhas, tipo e dias de espera, como no MS Project. */
    function predecessoras(l, v) {
      const pedidos = v.split(/[;,]/).map((x) => /^\s*(\d+)\s*(TI|II|TT|IT)?\s*([+-]\s*\d+)?\s*$/i.exec(x)).filter(Boolean), antes = L().filter((k) => k.para === l.id); ctx.estado.links = L().filter((k) => k.para !== l.id);
      let erro = false;
      for (const [, n, tp = 'TI', lag] of pedidos) {
        const de = T()[n - 1]?.id, tipo = Object.keys(TIPOS).find((t) => TIPOS[t][0] === tp.toUpperCase());
        if (!de || de === l.id || alcanca(M(), l.id, de)) { erro = true; continue; }
        const era = antes.find((k) => k.de === de), k = { ...(era || { id: novoId('lnk'), de, para: l.id }), tipo }; if (lag) k.lag = +lag.replace(/\s/g, ''); else delete k.lag; L().push(k);
      }
      mudar(); if (erro) aviso(ctx.root, 'Alguma dependência não vale: linha inexistente ou ciclo');
    }
    const motor = motorGantt({
      pref, guardar, estreita: () => estreita(ctx), linhas: T, links: L, colunas: COLS,
      filtro: () => (filtro.texto.trim() || filtro.modo || filtro.pessoa ? casa : null),
      aoDatas: (m) => datas(m), aoProg: (id, prog) => aplicar([id], (t) => situar(t, { prog })), aoFeito: (id) => aplicar([id], (t) => situar(t, { status: t.feito ? 'To Do' : 'Done' })), aoNome: (id, v) => { const t = achar(id), nova = !t.nome; t.nome = v; mudar(nova ? 'nova' : null); }, aoVazio: (id) => apagar([id], { calado: true }),
      aoEnter: (id) => criar({ depois: id }), aoDobrar: (id, on) => { achar(id).aberto = on; hist.registrar('dobrar'); motor.render(); }, aoSelecionar: () => renderInspetor(), aoAbrir: (id) => { motor.selecionar([id]); detalhes(true); if (!estreita(ctx)) { const t = inspetor.querySelector('.pjx-titulo'); t?.focus(); t?.select(); } },
      aoTocar: (id, onde, ev, era) => { if (estreita(ctx) && (onde === 'linha' || era)) detalhes(true); }, aoLigar: ligar, aoZoom: pintarNivel, aoOrdenar: (ids, pai, antes) => { levar(ids, pai, antes); motor.selecionar(ids); }, aoCriar: criar, aoMostrar: () => { if (novoDoc) { novoDoc = false; motor.ajustar(false, estreita(ctx) ? 4.4 : 2.2); } },
      menuLinha: (ids, x, y) => showMenu(itensTarefa(ids), x, y), menuLink, menuColunas: (x, y) => showMenu(itensColunas(), x, y),
      menuVazio: (x, y, iso, depois) => showMenu([{ label: `Nova tarefa em ${dataMes(diaN(iso))}`, action: () => criar({ iso, depois }) }, { label: `Novo marco em ${dataMes(diaN(iso))}`, action: () => criar({ iso, depois, marco: true }) }, copia.length ? { label: 'Colar tarefa', action: () => colar() } : null, { sep: true }, { label: 'Ir para hoje', action: motor.hoje }, { label: 'Ajustar à janela', action: () => motor.ajustar() }, { sep: true }, { label: 'Expandir tudo', action: () => dobrarTudo(true) }, { label: 'Recolher tudo', action: () => dobrarTudo(false) }], x, y),
      vazio: h('div.pm-empty', h('span', { html: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M8 6v36M8 42h34" opacity=".5"/><rect x="13" y="10" width="16" height="6" rx="3"/><rect x="19" y="20" width="18" height="6" rx="3"/><rect x="30" y="30" width="11" height="6" rx="3"/></svg>' }), h('b', 'Cronograma vazio'), h('span', 'Crie a primeira tarefa e arraste a barra para ajustar as datas.'), h('button.btn.primary', { onclick: () => criar() }, 'Nova tarefa')),
    });
    ctx.root.append(fita, h('div.pm-main', motor.el, inspetor));
    ctx.root.classList.toggle('ins-on', !estreita(ctx) && (pref.detalhes ?? ctx.root.clientWidth > 1500));
    const copiar = (ids) => { copia = motor.raizes(ids); }, colar = () => { const v = copia.filter(achar); if (v.length) duplicar(v); };
    const dobrarTudo = (on) => { T().forEach((t) => { if (ehGrupo(t.id)) t.aberto = on; }); hist.registrar(); motor.render(); };

    // ---------------------------------------------------------------- menus
    const itensPref = [['critico', 'Caminho crítico'], ['links', 'Dependências'], ['base', 'Linha de base'], ['fds', 'Fins de semana'], ['nomes', 'Nomes nas barras'], ['donos', 'Responsáveis nas barras']];
    const trocarPref = (k, v = !pref[k]) => { pref[k] = v; guardar(); render(); };
    const itensVer = () => [...itensPref.map(([k, label]) => ({ label, checked: pref[k], action: () => trocarPref(k) })), { sep: true }, { label: 'Colunas', submenu: itensColunas() }];
    const itensColunas = () => COLS.map((c) => ({ label: { prog: 'Progresso', prio: 'Prioridade', num: 'Número da linha', dono: 'Responsável', uteis: 'Dias úteis', dias: 'Duração' }[c.k] || c.nome, checked: !!pref.cols[c.k], action: () => { const s = pref.cols[c.k]; pref.cols[c.k] = !s; if (!estreita(ctx)) pref.arvore = clamp(pref.arvore + (s ? -c.larg : c.larg), 200, 900); guardar(); motor.render(); } }));
    const itensModo = () => [...Object.entries(MODO).map(([v, label]) => ({ label, checked: pref.modo === v, action: () => { pref.modo = v; guardar(); } })), { sep: true }, { label: 'Pular fins de semana e manter os dias úteis', checked: pref.pular, action: () => { pref.pular = !pref.pular; guardar(); } }];
    const itensZoom = () => [...Object.entries(NIVEIS).map(([k, [label, ppd]]) => ({ label, checked: motor.nivel() === k, action: () => motor.zoomSuave(ppd) })), { sep: true }, { label: 'Ajustar à janela', shortcut: '⌥0', action: () => motor.ajustar() }];
    const itensAdiar = (ids) => [['Um dia depois', 1], ['Uma semana depois', 7], ['Duas semanas depois', 14], null, ['Um dia antes', -1], ['Uma semana antes', -7]].map((x) => (x ? { label: x[0], action: () => adiar(ids, x[1]) } : { sep: true }));
    function itensTarefa(ids) {
      const t = achar(ids[0]), um = ids.length === 1, gr = um && ehGrupo(t.id); if (!t) return [];
      return [
        um ? { label: 'Abrir detalhes', action: () => { motor.selecionar(ids); detalhes(true); } } : { header: plural(ids.length, 'tarefa', 'tarefas') }, um ? { label: 'Nova tarefa abaixo', action: () => criar({ depois: t.id }) } : null, um && !t.marco ? { label: 'Nova subtarefa', action: () => criar({ depois: t.id, dentro: true }) } : null, { sep: true },
        { label: 'Situação', submenu: Object.entries(STATUS).map(([v, [label]]) => ({ label, checked: um && t.status === v, action: () => aplicar(ids, (x) => situar(x, { status: v })) })) }, { label: 'Prioridade', submenu: Object.entries(PRIO).map(([v, [label]]) => ({ label, checked: um && t.prio === v, action: () => aplicar(ids, (x) => { x.prio = v; }) })) },
        { label: 'Mover datas', submenu: itensAdiar(ids) }, gr ? null : { label: 'Marco', checked: t.marco, action: () => alternarMarco(ids) }, { sep: true },
        um ? null : { label: 'Ligar em sequência', action: () => emSequencia(ids) }, L().some((k) => ids.includes(k.de) || ids.includes(k.para)) ? { label: 'Desfazer as ligações', action: () => desligar(ids) } : null,
        { label: 'Avançar nível', shortcut: '⌥→', action: () => nivel(ids, 1) }, { label: 'Recuar nível', shortcut: '⌥←', disabled: !t.pai, action: () => nivel(ids, -1) }, { sep: true },
        { label: 'Copiar', action: () => copiar(ids) }, copia.length ? { label: 'Colar', action: colar } : null, { label: 'Duplicar', action: () => duplicar(ids) }, { label: um ? 'Apagar' : `Apagar ${ids.length} tarefas`, shortcut: '⌫', action: () => apagar(ids) },
      ].filter(Boolean);
    }
    function menuLink(id, x, y) {
      const k = L().find((z) => z.id === id); if (!k) return;
      showMenu([{ header: `${achar(k.de).nome} → ${achar(k.para).nome}`.slice(0, 60) }, ...Object.entries(TIPOS).map(([v, [s, label]]) => ({ label: `${label} (${s})`, checked: k.tipo === v, action: () => { k.tipo = v; mudar(); } })), { sep: true },
        { label: `Espera${k.lag ? ` (${k.lag} d)` : ''}`, submenu: [['Nenhuma', 0], ['1 dia', 1], ['2 dias', 2], ['5 dias', 5], ['7 dias', 7], ['Antecipar 2 dias', -2]].map(([label, v]) => ({ label, checked: (k.lag || 0) === v, action: () => { if (v) k.lag = v; else delete k.lag; mudar(); } })) }, { sep: true }, { label: 'Apagar dependência', shortcut: '⌫', action: () => apagarLink(id) }], x, y);
    }

    // ---------------------------------------------------------------- faixa de filtros
    const noFiltro = (t, m) => ({ atrasadas: () => atrasada(t), semana: () => !t.feito && !!t.ini && diasAte(diaISO(fimEx(geo(t)) - 1)) >= 0 && diasAte(diaISO(fimEx(geo(t)) - 1)) <= 7, andamento: () => !t.feito && (t.status === 'In Progress' || t.prog > 0), alta: () => !t.feito && t.prio === 'High', marcos: () => t.marco, livres: () => !t.feito && !pessoas(t.dono).length }[m]());
    const casa = (t) => {
      const folha = !ehGrupo(t.id), q = semAcento(filtro.texto.trim());
      return (folha || (!filtro.modo && !filtro.pessoa)) && (!filtro.modo || noFiltro(t, filtro.modo)) && (!filtro.pessoa || pessoas(t.dono).includes(filtro.pessoa)) && (!q || semAcento(`${t.nome} ${t.dono} ${t.notas}`).includes(q));
    };
    function limparFiltros(redesenhar = true) { Object.assign(filtro, { texto: '', modo: '', pessoa: '' }); campoBusca.value = ''; if (redesenhar) render(); }
    const seg = segmentos(Object.entries(NIVEIS).map(([k, [l]]) => [k, l]), '', (k) => motor.zoomSuave(NIVEIS[k][1])); seg.classList.add('gnt-zoom');
    function pintarNivel() { const n = Object.keys(NIVEIS).indexOf(motor.nivel()); [...seg.children].forEach((b, i) => b.classList.toggle('on', i === n)); }
    function renderFita() {
      const folhas = T().filter((t) => !ehGrupo(t.id)), i = indicadores(motor.plano), ligado = filtro.texto.trim() || filtro.modo || filtro.pessoa, gente = nomes(), rx = fita.scrollLeft;
      fita.replaceChildren(...[
        seg, h('span.of-sep'),
        ...FILTROS.map(([m, l]) => [m, l, folhas.filter((t) => noFiltro(t, m)).length]).filter(([m, , n]) => n || filtro.modo === m).map(([m, l, n]) => h(`button.pjx-ficha${filtro.modo === m ? '.on' : ''}`, { 'aria-pressed': String(filtro.modo === m), onclick: () => { filtro.modo = filtro.modo === m ? '' : m; render(); } }, m === 'atrasadas' ? h('i.pm-dot', { style: { '--c': '#ff3b30' } }) : null, l, h('b', String(n)))),
        gente.length ? h('span.of-sep') : null, ...gente.slice(0, 8).map((n) => h(`button.gnt-pessoa${filtro.pessoa === n ? '.on' : ''}`, { title: `Só as tarefas de ${n}`, 'aria-label': `Filtrar por ${n}`, 'aria-pressed': String(filtro.pessoa === n), onclick: () => { filtro.pessoa = filtro.pessoa === n ? '' : n; render(); } }, rosto(n))),
        ligado ? h('button.gnt-limpar', { onclick: () => limparFiltros() }, 'Limpar') : null,
        h('span.gnt-conta', { title: i.a != null ? periodo(i.a, i.b) : null }, plural(folhas.length, 'tarefa', 'tarefas')),
      ].filter(Boolean)); fita.scrollLeft = rx; pintarNivel();
    }

    // ---------------------------------------------------------------- painel Detalhes
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDetalhes.classList.toggle('on', on); if (!estreita(ctx)) { pref.detalhes = on; guardar(); } renderInspetor(); }
    function resumo() {
      const i = indicadores(motor.plano), c = i.t.length ? criticas(motor.plano) : null, base = T().some((t) => t.base), abertos = i.t.filter((t) => !t.feito && t.ini).sort((a, b) => fimEx(geo(a)) - fimEx(geo(b))), hoje = hojeN();
      const carga = new Map(); i.t.filter((t) => !t.feito).forEach((t) => (pessoas(t.dono).length ? pessoas(t.dono) : ['']).forEach((p) => carga.set(p, (carga.get(p) || 0) + 1)));
      const prox = abertos.filter((t) => !t.marco).slice(0, 5), marcos = i.marcos.filter((t) => !t.feito && t.ini).sort((a, b) => a.ini.localeCompare(b.ini)).slice(0, 4), gente = [...carga].sort((a, b) => b[1] - a[1]).slice(0, 6), max = Math.max(1, ...gente.map((x) => x[1]));
      const item = (t) => h('button.gnt-prox', { onclick: () => { motor.selecionar([t.id]); motor.revelar(t.id); } }, h('span', t.nome || 'Sem nome'), h(`small${atrasada(t) ? '.atrasado' : ''}`, rotuloData(diaISO(fimEx(geo(t)) - 1), true)));
      const conta = (rot, n, cor) => h('div.gnt-conta2', h('span.pm-dot', { style: { '--c': cor } }), h('span', rot), h('b', String(n)));
      return [
        topoDetalhes('Resumo do cronograma', () => detalhes(false)),
        i.t.length ? group('Andamento', h('div.gnt-pct', h('b', `${Math.round(i.prog * 100)}%`), h('span', `${i.feitas} de ${plural(i.t.length, 'tarefa concluída', 'tarefas concluídas')}`)), h('div.pm-progress', h('i', { style: { width: `${i.prog * 100}%`, '--c': '#34c759' } })),
          i.a != null ? h('div.of-muted', `${periodo(i.a, i.b)} · ${plural(i.b - i.a + 1, 'dia', 'dias')}${hoje >= i.a && hoje <= i.b ? ` · ${plural(i.b - hoje, 'dia restante', 'dias restantes')}` : ''}`) : null) : h('p.of-muted', 'Crie tarefas, ligue as dependências e acompanhe o prazo por aqui.'),
        i.t.length ? group('Situação', conta('A fazer', i.t.length - i.feitas - i.t.filter((t) => noFiltro(t, 'andamento')).length, '#8e8e93'), conta('Em andamento', i.t.filter((t) => noFiltro(t, 'andamento')).length, '#007aff'), conta('Concluídas', i.feitas, '#34c759'), i.atrasadas.length ? conta('Atrasadas', i.atrasadas.length, '#ff3b30') : null, c && L().length ? conta('No caminho crítico', c.tarefas.size, '#ff2d55') : null) : null,
        marcos.length ? group('Próximos marcos', ...marcos.map(item)) : null, prox.length ? group('Próximos prazos', ...prox.map(item)) : null,
        gente.length && !(gente.length === 1 && !gente[0][0]) ? group('Tarefas abertas por pessoa', ...gente.map(([n, q]) => h('div.gnt-carga', rosto(n), h('span', n || 'Sem responsável'), h('div.pm-progress', h('i', { style: { width: `${(q / max) * 100}%` } })), h('b', String(q))))) : null,
        i.t.length ? group('Linha de base', h('div.of-muted', base ? 'As barras finas mostram as datas combinadas.' : 'Guarde as datas de hoje para comparar com o que mudar depois.'), h('div.gnt-botoes', h('button.btn', { onclick: () => linhaBase() }, base ? 'Atualizar' : 'Salvar linha de base'), base ? h('button.btn', { onclick: () => linhaBase('apagar') }, 'Apagar') : null)) : null,
        h('p.of-muted.gnt-ajuda', 'Arraste a barra para mover, as pontas para mudar a duração e o círculo até outra barra para ligar. Roda do mouse com ⌘ ou pinça muda o zoom.'),
      ].filter(Boolean);
    }
    function varias(ids) {
      return [
        topoDetalhes(`${ids.length} tarefas`, () => detalhes(false)), group('Situação', segmentos(Object.entries(STATUS).map(([v, [l]]) => [v, l.replace('Em andamento', 'Andamento')]), '', (v) => aplicar(ids, (t) => situar(t, { status: v })))),
        group('Prioridade', segmentos([['Low', 'Baixa'], ['Medium', 'Média'], ['High', 'Alta']], '', (v) => aplicar(ids, (t) => { t.prio = v; }))), group('Mover datas', h('div.gnt-botoes', ...[['−7 d', -7], ['−1 d', -1], ['+1 d', 1], ['+7 d', 7]].map(([l, d]) => h('button.btn', { onclick: () => adiar(ids, d) }, l)))),
        group('Responsável', campoPessoa('', nomes(), (v, motivo) => { if (motivo === 'escolheu') emTodas(ids, (t) => { t.dono = v.trim(); }); })), group('Cor', paleta(null, (v) => emTodas(ids, (t) => { t.cor = v; }))),
        group('Dependências', h('div.gnt-botoes', h('button.btn', { onclick: () => emSequencia(ids) }, 'Ligar em sequência'), h('button.btn', { onclick: () => desligar(ids) }, 'Desligar'))), h('div.gnt-fim', h('button.btn', { onclick: () => duplicar(ids) }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: () => apagar(ids) }, 'Apagar')),
      ];
    }
    function ligacoes(t) {
      const linhaL = (k, outro, entra) => h('div.gnt-lig', h('button', { title: 'Ir para a tarefa', onclick: () => { motor.selecionar([outro.id]); motor.revelar(outro.id); } }, outro.nome || 'Sem nome'), select(Object.entries(TIPOS).map(([v, [s]]) => [v, s]), k.tipo, (v) => { k.tipo = v; mudar(); }, '.mini'), ib('x', 'Apagar dependência', () => apagarLink(k.id)));
      const ent = L().filter((k) => k.para === t.id), sai = L().filter((k) => k.de === t.id), P = M(), livres = T().filter((x) => x.id !== t.id && !P.pais(t).includes(x) && !P.pais(x).includes(t) && !ent.some((k) => k.de === x.id) && !alcanca(P, t.id, x.id));
      const b = h('button.pm-add', { onclick: () => showMenu(livres.slice(0, 60).map((x) => ({ label: `${num(x.id)}. ${x.nome || 'Sem nome'}`.slice(0, 58), action: () => ligar(x.id, t.id) })), b.getBoundingClientRect().left, b.getBoundingClientRect().bottom, { owner: b }) }, '+ Depende de…');
      return group('Dependências', ...ent.map((k) => linhaL(k, achar(k.de), true)), livres.length ? b : null, sai.length ? h('div.of-glabel.gnt-sub', 'Libera') : null, ...sai.map((k) => linhaL(k, achar(k.para), false)));
    }
    function cronometro(t) {
      const vis2 = h('b', relogio(t.tempo || 0)), on = cron?.id === t.id;
      const parar = () => { if (!cron) return; clearInterval(cron.t); const x = achar(cron.id), s = Math.round((Date.now() - cron.ini) / 1000); cron = null; if (x && s) { x.tempo = (x.tempo || 0) + s; hist.registrar('tempo'); } };
      if (on) { const ver = () => { if (cron) vis2.textContent = relogio((t.tempo || 0) + (Date.now() - cron.ini) / 1000); }; clearInterval(cron.t); const t0 = setInterval(() => { if (!ctx.root.isConnected) clearInterval(t0); else if (vis2.isConnected) ver(); }, 500); cron.t = t0; ver(); }
      return group('Tempo de trabalho', h('div.gnt-crono', vis2, ib(on ? G_IC.pausa : G_IC.play, on ? 'Pausar' : 'Contar o tempo', () => { const era = cron?.id; parar(); if (era !== t.id) cron = { id: t.id, ini: Date.now(), t: 0 }; renderInspetor(); })));
    }
    function ficha(t) {
      const gr = ehGrupo(t.id), x = geo(t), c = motor.critico, grava = (k) => (v) => { t[k] = v; hist.registrar(`${k}:${t.id}`); motor.render(); renderFita(); }, pct = Math.round((t.feito ? 1 : t.prog) * 100), vPct = h('b', `${pct}%`), faixa = h('input', { type: 'range', min: 0, max: 100, step: 5, 'aria-label': 'Progresso' });
      faixa.value = pct; faixa.addEventListener('input', () => { vPct.textContent = `${faixa.value}%`; }); faixa.addEventListener('change', () => aplicar([t.id], (y) => situar(y, { prog: faixa.value / 100 })));
      const desvio = t.base && x ? fimEx(x) - (diaN(t.base.ini) + Math.max(1, t.base.dias)) : 0, folga = !gr && x && L().length ? criticas(M()).folga(t.id) : null;
      return [
        topoDetalhes(gr ? 'Grupo' : t.marco ? 'Marco' : 'Tarefa', () => detalhes(false)), areaAuto(t.nome, grava('nome'), { ph: 'Nome', classe: '.pjx-titulo', aoEnter: (e) => e.blur() }),
        gr ? null : group(null, segmentos([['t', 'Tarefa'], ['m', 'Marco']], t.marco ? 'm' : 't', (v) => { if ((v === 'm') !== t.marco) alternarMarco([t.id]); })),
        group('Datas', h('div.gnt-datas', botaoDia(t.marco ? 'Data' : 'Início', t.ini, (v) => porInicio(t, v)), t.marco ? null : botaoDia('Fim', x && diaISO(fimEx(x) - 1), (v) => porFim(t, v))),
          x && !t.marco ? h('div.gnt-dur', gr ? h('span', plural(x.n, 'dia', 'dias')) : passo(x.n, (d) => agendar([{ id: t.id, a: x.a, n: Math.max(1, x.n + d) }], `dur:${t.id}`), x.n === 1 ? ' dia' : ' dias'), h('small', plural(uteis(x.a, x.a + x.n), 'dia útil', 'dias úteis'))) : null,
          desvio ? h(`div.gnt-nota${desvio > 0 ? '.ruim' : '.bom'}`, `${plural(Math.abs(desvio), 'dia', 'dias')} ${desvio > 0 ? 'depois' : 'antes'} da linha de base`) : null, atrasada(t) && !gr ? h('div.gnt-nota.ruim', `${plural(hojeN() - fimEx(x) + 1, 'dia', 'dias')} de atraso`) : null,
          folga != null && Number.isFinite(folga) && !t.feito ? h(`div.gnt-nota${folga <= 0 ? '.ruim' : ''}`, folga <= 0 ? 'No caminho crítico: se atrasar, o fim do projeto atrasa' : `Folga de ${plural(folga, 'dia útil', 'dias úteis')}`) : null),
        gr ? group('Progresso', h('div.gnt-pct', vPct, h('span', 'calculado pelas tarefas')), h('div.pm-progress', h('i', { style: { width: `${pct}%` } }))) : group('Situação', segmentos(Object.entries(STATUS).map(([v, [l]]) => [v, l.replace('Em andamento', 'Andamento')]), t.status, (v) => aplicar([t.id], (y) => situar(y, { status: v }))), t.marco ? null : h('div.gnt-faixa', faixa, vPct)),
        gr ? null : group('Prioridade', segmentos([['Low', 'Baixa'], ['Medium', 'Média'], ['High', 'Alta']], t.prio, (v) => { t.prio = v; mudar(); })), group('Responsável', campoPessoa(t.dono, nomes(), (v, m) => { t.dono = v; hist.registrar(`dono:${t.id}`); motor.render(); if (m !== 'digitou') renderFita(); })), ligacoes(t),
        group('Cor', paleta(t.cor, (v) => { t.cor = v; mudar(); })), group('Observações', areaAuto(t.notas, grava('notas'), { ph: 'Detalhes, links, combinados…' })), gr || t.marco ? null : cronometro(t),
        h('div.gnt-fim', h('button.btn', { onclick: () => duplicar([t.id]) }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: () => apagar([t.id]) }, 'Apagar')),
      ].filter(Boolean);
    }
    function renderInspetor() {
      if (!ctx.root.classList.contains('ins-on')) return;
      const ids = motor.sel.filter(achar), de = ids.join(), y = inspetor.dataset.de === de ? inspetor.scrollTop : 0;
      if (inspetor.dataset.de === de && inspetor.contains(document.activeElement) && document.activeElement.matches('textarea, input:not([type=range])')) return; // não tira o cursor de quem digita
      inspetor.replaceChildren(...(ids.length > 1 ? varias(ids) : ids.length ? ficha(achar(ids[0])) : resumo())); inspetor.dataset.de = de; inspetor.scrollTop = y;
    }
    function render() {
      if (hist.novo()) { novoDoc = true; Object.assign(filtro, { texto: '', modo: '', pessoa: '' }); campoBusca.value = ''; motor.selecionar([], { avisar: false }); }
      motor.render(); renderFita(); renderInspetor();
      if (novoDoc && motor.el.clientWidth) { novoDoc = false; motor.ajustar(false, estreita(ctx) ? 4.4 : 2.2); }
    }

    teclas(ctx, hist, (e, digitando) => {
      if (digitando) return;
      const ids = motor.sel, pega = (fn) => { e.preventDefault(); fn(); };
      if (e.altKey && ids.length && /^Arrow/.test(e.key)) return pega(() => ({ ArrowRight: () => nivel(ids, 1), ArrowLeft: () => nivel(ids, -1), ArrowUp: () => ordem(ids, -1), ArrowDown: () => ordem(ids, 1) }[e.key]()));
      if (e.altKey && e.code === 'Digit0') return pega(() => motor.ajustar());
      if ((e.metaKey || e.ctrlKey) && e.code === 'KeyD' && ids.length) return pega(() => duplicar(ids));
      if (motor.tecla(e)) return e.preventDefault();
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest('button')) return;
      if (e.key === 'Backspace' || e.key === 'Delete') pega(() => (motor.link ? apagarLink(motor.link) : ids.length && apagar(ids)));
      else if (e.key === 'Tab' && ids.length) pega(() => nivel(ids, e.shiftKey ? -1 : 1));
      else if (e.key === ' ' && ids.length) pega(() => { const v = ids.some((id) => !achar(id).feito); aplicar(ids, (t) => situar(t, { status: v ? 'Done' : 'To Do' })); });
      else if (/^[nN+]$/.test(e.key)) pega(() => criar({ depois: ids.at(-1) })); else if (/^[mM]$/.test(e.key)) pega(() => criar({ depois: ids.at(-1), marco: true })); else if (/^[hH]$/.test(e.key)) pega(motor.hoje); else if (e.key === '/') pega(() => campoBusca.focus());
    });

    const campoBusca = busca('Buscar', (v) => { filtro.texto = v; render(); }), btnDetalhes = bigBtn('format', 'Detalhes', () => detalhes()); btnDetalhes.classList.toggle('on', ctx.root.classList.contains('ins-on'));
    const btnLista = bigBtn(G_IC.lista, 'Lista', () => { const w = motor.larguraAtual(), t = ctx.root.clientWidth; motor.larguraArvore(w > t * .6 ? 0 : w < 60 ? 150 : t); }), sub = () => { const i = indicadores(M()); return i.a != null ? `${periodo(i.a, i.b)} · ${plural(i.t.length, 'tarefa', 'tarefas')} · ${Math.round(i.prog * 100)}% concluído` : ''; };
    btnLista.classList.add('gnt-so-estreita');
    const opImp = () => ({ titulo: nomeDoc(ctx), sub: sub(), critico: pref.critico });
    return {
      render,
      barra: [campoBusca, bigBtn('plus', 'Tarefa', () => criar({ depois: motor.sel.at(-1) })), bigBtn(G_IC.marco, 'Marco', () => criar({ depois: motor.sel.at(-1), marco: true })), btnLista, bigBtn(G_IC.hoje, 'Hoje', motor.hoje), bigBtn(G_IC.ajustar, 'Ajustar', () => motor.ajustar()), bigBtn(G_IC.ver, 'Mostrar', (e) => menuEm(e.currentTarget, itensVer())), btnDetalhes],
      menus: () => ({
        Editar: [...menuEditar(hist), { sep: true }, { label: 'Copiar tarefa', disabled: !motor.sel.length, action: () => copiar(motor.sel) }, { label: 'Colar tarefa', disabled: !copia.length, action: colar }],
        Tarefa: [{ label: 'Nova tarefa', shortcut: 'N', action: () => criar({ depois: motor.sel.at(-1) }) }, { label: 'Novo marco', shortcut: 'M', action: () => criar({ depois: motor.sel.at(-1), marco: true }) }, { sep: true }, ...(motor.sel.length ? itensTarefa(motor.sel) : [{ label: 'Selecione uma tarefa para ver as ações', disabled: true }])],
        Cronograma: [{ label: 'Hoje', shortcut: 'H', action: motor.hoje }, { label: 'Zoom', submenu: itensZoom() }, { label: 'Mostrar', submenu: itensPref.map(([k, label]) => ({ label, checked: pref[k], action: () => trocarPref(k) })) }, { label: 'Colunas', submenu: itensColunas() }, { sep: true }, { label: 'Ao mover uma tarefa', submenu: itensModo() },
          { label: 'Linha de base', submenu: [{ label: 'Salvar com as datas atuais', action: () => linhaBase() }, { label: 'Apagar', action: () => linhaBase('apagar') }] },
          { label: 'Ordenar por', submenu: [['Início', (a, b) => (a.ini || '9').localeCompare(b.ini || '9')], ['Nome', (a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true })], ['Prioridade', (a, b) => PRIO[b.prio][2] - PRIO[a.prio][2]], ['Responsável', (a, b) => a.dono.localeCompare(b.dono, 'pt-BR')], ['Situação', (a, b) => Object.keys(STATUS).indexOf(a.status) - Object.keys(STATUS).indexOf(b.status)]].map(([label, f]) => ({ label, action: () => ordenar(f) })) },
          { sep: true }, { label: 'Expandir tudo', action: () => dobrarTudo(true) }, { label: 'Recolher tudo', action: () => dobrarTudo(false) }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => detalhes() }],
      }),
      exportar: [
        { label: 'Imagem (PNG)', action: () => pngGantt(T(), L(), opImp(), nomeDoc(ctx)) },
        { label: 'Tabela em CSV (planilha)', action: () => baixarCSV([['Nº', 'Nível', 'Tarefa', 'Tipo', 'Início', 'Fim', 'Dias', 'Dias úteis', 'Progresso', 'Situação', 'Prioridade', 'Responsável', 'Depende de', 'Observações'], ...T().map((t, i) => { const x = geo(t); return [i + 1, M().pais(t).length + 1, t.nome, t.marco ? 'Marco' : ehGrupo(t.id) ? 'Grupo' : 'Tarefa', x ? dataBR(t.ini) : '', x ? dataBR(diaISO(fimEx(x) - 1)) : '', t.marco || !x ? '' : x.n, t.marco || !x ? '' : uteis(x.a, x.a + x.n), `${Math.round((t.feito ? 1 : t.prog) * 100)}%`, STATUS[t.status][0], PRIO[t.prio][0], t.dono, COLS.find((c) => c.k === 'pred').ver(t), t.notas]; })], nomeDoc(ctx)) },
      ],
      imprimir: () => htmlGantt(T(), L(), opImp()),
    };
  },
};

const ESTILO_MOTOR = `
.gt { --gt-linha: rgba(0, 0, 0, .055); --gt-fds: rgba(0, 0, 0, .028); --gt-fio: #a1a1a8; position: relative; flex: 1; min-width: 0; overflow: hidden; background: var(--win-bg); font-size: 12.5px; }
#os[data-theme="dark"] .gt { --gt-linha: rgba(255, 255, 255, .06); --gt-fds: rgba(255, 255, 255, .025); --gt-fio: #7c7c84; }
.gt-rol { position: absolute; inset: 0; overflow: auto; outline: none; overscroll-behavior: contain; touch-action: pan-x pan-y; }
.gt-mesa { position: relative; min-height: 100%; }
.gt-topo { position: sticky; top: 0; z-index: 6; height: 46px; background: var(--win-bg); box-shadow: 0 1px 0 var(--separator); }
.gt-cab { position: sticky; left: 0; z-index: 2; width: var(--arv); height: 46px; overflow: hidden; background: var(--win-bg); } .gt-cab .gt-l { position: static; height: 46px; align-items: flex-end; padding-bottom: 6px; } .gt-cab .gt-c { height: auto; font-size: 11px; font-weight: 600; color: var(--text-2); } .gt.gt .gt-cab .gt-c.nome { padding-left: 14px; }
.gt-mais { border: 0; background: none; padding: 0 5px; margin-left: 2px; border-radius: 5px; color: var(--text-3); height: 18px; display: grid; place-items: center; } .gt-mais:hover { background: var(--hover); color: var(--text); } .gt-mais svg { width: 14px; height: 14px; display: block; }
.gt-escala { position: absolute; left: var(--arv); top: 0; height: 46px; } .gt-e { position: absolute; top: 23px; height: 23px; display: flex; align-items: center; justify-content: center; gap: 4px; font-size: 11px; color: var(--text-2); white-space: nowrap; box-shadow: inset .5px 0 0 var(--separator); font-variant-numeric: tabular-nums; overflow: hidden; }
.gt-e.cima { top: 0; justify-content: flex-start; font-weight: 650; color: var(--text); font-size: 12px; overflow: visible; } .gt-e.cima span { position: sticky; left: calc(var(--arv) + 8px); padding: 0 8px; } .gt-e.cima span::first-letter { text-transform: uppercase; }
.gt-e.dia { gap: 2px; } .gt-e small { font-size: 9px; color: var(--text-3); } .gt-e b { font-weight: 500; } .gt-e.fds { color: var(--text-3); } .gt-e.hoje b { display: grid; place-items: center; min-width: 18px; height: 18px; border-radius: 9px; background: #ff3b30; color: #fff; font-weight: 700; } .gt-e.hoje small { display: none; } .gt-e.agora { color: #ff3b30; font-weight: 650; }
.gt-arvore { position: sticky; left: 0; z-index: 4; width: var(--arv); overflow: hidden; background: var(--win-bg); } .gt.rolou .gt-arvore, .gt.rolou .gt-cab { box-shadow: 4px 0 10px -4px rgba(0, 0, 0, .12); clip-path: inset(0 -12px 0 0); }
.gt-l { position: absolute; left: 0; width: var(--tot); height: var(--lin); display: flex; align-items: center; box-shadow: inset 0 -1px 0 var(--gt-linha); } .gt-arvore .gt-l:hover { background: var(--pm-soft, var(--hover)); } .gt-arvore .gt-l.sel { background: rgba(var(--accent-rgb), .15); }
.gt-c { flex: none; height: 100%; display: flex; align-items: center; padding: 0 5px; overflow: hidden; white-space: nowrap; color: var(--text-2); font-variant-numeric: tabular-nums; font-size: 12px; } .gt-c.centro { justify-content: center; } .gt-c.atraso { color: #ff3b30; font-weight: 600; } .gt-c.verde { color: color-mix(in srgb, #34c759 70%, var(--pjx-tinta)); font-weight: 600; } .gt-c .pjx-av { width: 22px; height: 22px; font-size: 9px; }
.gt-c.nome { flex: 1; min-width: 0; gap: 6px; color: var(--text); font-size: 12.5px; padding-left: calc(6px + var(--n, 0) * 16px); } .gt.mini .gt-c.nome { gap: 3px; font-size: 12px; padding-left: calc(2px + var(--n, 0) * 8px); } .gt.mini .gt-c.nome :is(.pjx-marca, .gt-los) { display: none; } .gt.mini span.gt-seta { width: 4px; } .gt-c.nome .pjx-marca { width: 15px; height: 15px; } .gt-c.nome .pjx-marca svg { width: 11px; height: 11px; }
.gt-nome { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; } .gt-nome i { color: var(--text-3); font-style: normal; } .gt-l.grupo .gt-nome { font-weight: 650; } @media (pointer: coarse) { .gt.mini .gt-nome { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; line-height: 1.22; overflow-wrap: anywhere; } } .gt-l.grupo .gt-c:not(.nome) { color: var(--text); } .gt-l.feito:not(.grupo) .gt-nome { color: var(--text-2); }
.gt-seta { width: 16px; height: 22px; border: 0; background: none; padding: 0; display: grid; place-items: center; flex: none; color: var(--text-2); border-radius: 4px; } button.gt-seta:hover { background: var(--hover); } .gt-seta svg { width: 13px; height: 13px; stroke-width: 2.2; transition: transform .18s; } .gt-seta.on svg { transform: rotate(90deg); }
.gt-los { width: 15px; height: 15px; border: 0; background: none; padding: 0; display: grid; place-items: center; flex: none; } .gt-los::before { content: ""; width: 9px; height: 9px; border-radius: 2px; transform: rotate(45deg); box-shadow: inset 0 0 0 2px var(--c); } .gt-los.on::before { background: var(--c); }
.gt-gente { display: inline-flex; align-items: center; } .gt-gente small { font-size: 10px; font-weight: 600; margin-left: 2px; } .gt-sit { display: inline-flex; align-items: center; gap: 5px; } .gt-sit::before { content: ""; width: 7px; height: 7px; border-radius: 50%; background: var(--c); }
.gt-campo { flex: 1; min-width: 0; width: 100%; height: 22px; border: 0; outline: none; border-radius: 5px; padding: 0 5px; background: var(--win-bg); color: var(--text); font: inherit; box-shadow: 0 0 0 2.5px rgba(var(--accent-rgb), .55); } .gt-c:has(> .gt-campo):not(.nome) { overflow: visible; padding: 0 2px; } .gt-c:has(.gt-cal) .gt-campo { width: 92px; flex: none; position: relative; z-index: 3; padding-right: 22px; } .gt-c.centro:has(.gt-cal) { justify-content: flex-start; }
.gt-cal { position: relative; z-index: 4; margin-left: -22px; width: 20px; height: 20px; border: 0; padding: 0; background: none; color: var(--text-2); display: grid; place-items: center; } .gt-cal svg { width: 14px; height: 14px; }
.gt-nova { position: absolute; left: 0; height: var(--lin); border: 0; background: none; color: var(--accent); padding: 0 12px 0 28px; font-size: 12.5px; }
.gt-alvo { position: absolute; right: 0; height: 2px; margin-top: -1px; border-radius: 1px; background: var(--accent); z-index: 3; pointer-events: none; } .gt-alvo::before { content: ""; position: absolute; left: -6px; top: -3px; width: 5px; height: 5px; border-radius: 50%; border: 1.5px solid var(--accent); background: var(--win-bg); }
.gt-fant { position: absolute; left: 0; top: 0; z-index: 20; pointer-events: none; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 5px 11px; border-radius: 8px; background: var(--material-strong); -webkit-backdrop-filter: blur(20px); backdrop-filter: blur(20px); box-shadow: 0 0 0 .5px var(--material-border), 0 8px 22px rgba(0, 0, 0, .22); font-weight: 550; }
.gt-div { position: absolute; top: 0; bottom: 0; left: calc(var(--arv) - 4px); width: 8px; z-index: 8; cursor: col-resize; touch-action: none; } .gt-div::after { content: ""; position: absolute; left: 3.5px; top: 0; bottom: 0; width: 1px; background: var(--separator); transition: background .15s, width .15s; } .gt-div:hover::after, .gt-div:active::after { background: var(--accent); width: 2px; left: 3px; }
.gt-tempo { position: absolute; left: var(--arv); top: 46px; background-image: linear-gradient(transparent calc(100% - 1px), var(--gt-linha) 0); background-size: 100% var(--lin); } .gt-grade, .gt-barras { position: absolute; left: 0; top: 0; } .gt-grade { bottom: 0; } .gt-grade i { position: absolute; top: 0; bottom: 0; } .gt-grade .fds { background: var(--gt-fds); } .gt-grade .risco { width: 1px; background: var(--gt-linha); } .gt-grade .forte { background: var(--separator); }
.gt-realce { position: absolute; left: 0; right: 0; top: 0; height: var(--lin); background: var(--pm-soft, var(--hover)); pointer-events: none; } .gt-hoje { position: absolute; top: 0; bottom: 0; width: 1.5px; margin-left: -.75px; background: #ff3b30; pointer-events: none; z-index: 1; opacity: .85; }
.gt-links { position: absolute; left: 0; top: 0; overflow: visible; } .gt-k path { fill: none; } .gt-k .toque { stroke: transparent; stroke-width: 11; pointer-events: stroke; } .gt-k .fio { stroke: var(--gt-fio); stroke-width: 1.3; pointer-events: none; } .gt-k .seta { fill: var(--gt-fio); pointer-events: none; } .gt-k:hover .fio { stroke: var(--text); } .gt-k:hover .seta { fill: var(--text); }
.gt-k.viz .fio { stroke: var(--accent); } .gt-k.viz .seta { fill: var(--accent); } .gt-k.crit .fio { stroke: #ff3b30; stroke-width: 1.6; } .gt-k.crit .seta { fill: #ff3b30; } .gt-k.sel .fio { stroke: var(--accent); stroke-width: 2.6; } .gt-k.sel .seta { fill: var(--accent); } .gt-elastico { fill: none; stroke: var(--accent); stroke-width: 2; stroke-dasharray: 5 4; pointer-events: none; }
.gt-b { position: absolute; left: 0; top: 0; height: var(--alt); --c: var(--accent); color: #fff; -webkit-touch-callout: none; } .gt-b.clara { color: rgba(0, 0, 0, .78); } .gt-b::before { content: ""; position: absolute; inset: -5px -22px; }
.gt-move .gt-b, .gt-estica .gt-b { transition: transform .09s ease-out, width .09s ease-out; }
.gt-corpo { position: absolute; inset: 0; border-radius: 6px; overflow: hidden; background: linear-gradient(rgba(255, 255, 255, .16), rgba(255, 255, 255, 0)), color-mix(in srgb, var(--c) 62%, var(--win-bg)); box-shadow: inset 0 0 0 .5px color-mix(in srgb, var(--c) 75%, #000), 0 1px 2px rgba(0, 0, 0, .1); }
.gt-p { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(rgba(255, 255, 255, .18), rgba(255, 255, 255, 0)), var(--c); } .gt-dentro { position: absolute; left: 8px; right: 8px; line-height: var(--alt); font-size: 11.5px; font-weight: 550; white-space: nowrap; overflow: hidden; text-shadow: 0 .5px 1.5px rgba(0, 0, 0, .35); } .gt-b.clara .gt-dentro { text-shadow: none; }
.gt-fora { position: absolute; left: calc(100% + 5px); line-height: calc(var(--alt) - 4px); margin-top: 2px; padding: 0 4px; text-shadow: 0 1px 1px var(--win-bg), 0 -1px 1px var(--win-bg), 1px 0 1px var(--win-bg), -1px 0 1px var(--win-bg), 0 0 4px var(--win-bg); font-size: 11.5px; color: var(--text-2); white-space: nowrap; pointer-events: none; transition: transform .12s; } .gt-fora:empty { display: none; } .gt-b.sai .gt-fora { left: calc(100% + 13px); } .gt-b:is(:hover, .sel) .gt-fora { transform: translateX(13px); } .gt-b.sai:is(:hover, .sel) .gt-fora { transform: translateX(6px); }
.gt-b.resumo .gt-corpo { inset: 2px 0 auto; height: 11px; border-radius: 2.5px; box-shadow: none; background: color-mix(in srgb, var(--gr) 45%, var(--win-bg)); clip-path: polygon(0 0, 100% 0, 100% 100%, calc(100% - 5px) 6px, 5px 6px, 0 100%); } .gt-b.resumo { --gr: var(--text); } .gt-b.resumo[style*="--c"] { --gr: var(--c); } .gt-b.resumo .gt-p { background: var(--gr); opacity: .8; } .gt-b.resumo .gt-fora { color: var(--text); font-weight: 600; margin-top: -1px; }
.gt-dia { position: absolute; inset: 2px; border-radius: 3.5px; transform: rotate(45deg) scale(.82); background: linear-gradient(135deg, rgba(255, 255, 255, .3), rgba(255, 255, 255, 0)), var(--c); box-shadow: 0 0 0 .5px color-mix(in srgb, var(--c) 70%, #000), 0 1px 2px rgba(0, 0, 0, .18); } .gt-b.marco { --c: #ff9500; } .gt-b.marco .gt-fora { color: var(--text); } .gt-b.marco.feito .gt-dia { opacity: .6; }
.gt-b.sel .gt-corpo { box-shadow: 0 0 0 1.5px var(--win-bg), 0 0 0 3.5px var(--accent); } .gt-b.resumo.sel .gt-corpo { box-shadow: none; background: var(--accent); } .gt-b.resumo.sel .gt-p { opacity: .35; } .gt-b.sel .gt-dia { box-shadow: 0 0 0 1.5px var(--win-bg), 0 0 0 3.5px var(--accent); } .gt-b.sel { z-index: 2; } .gt-b.crit { --c: #ff3b30 !important; color: #fff; }
.gt-b.mira .gt-corpo { box-shadow: 0 0 0 2px var(--win-bg), 0 0 0 4px var(--accent); } .gt-b.mira.ini .gt-lig.i, .gt-b.mira:not(.ini) .gt-lig.f { opacity: 1; background: var(--accent); }
.gt-ha { position: absolute; top: -2px; bottom: -2px; width: 9px; cursor: ew-resize; } .gt-ha.i { left: -2px; } .gt-ha.f { right: -2px; } .gt-b.fina .gt-ha.i { left: -7px; } .gt-b.fina .gt-ha.f { right: -7px; } .gt-ha::after { content: ""; position: absolute; top: 6px; bottom: 6px; left: 4px; width: 2px; border-radius: 1px; background: currentColor; opacity: 0; } .gt-b:not(.fina):hover .gt-ha::after { opacity: .75; }
.gt-pk { position: absolute; bottom: -6px; width: 13px; height: 10px; margin-left: -6.5px; cursor: ew-resize; opacity: 0; } .gt-pk::after { content: ""; position: absolute; left: 2px; bottom: 1px; border: 4.5px solid transparent; border-top: 0; border-bottom: 7px solid var(--text); filter: drop-shadow(0 0 1px var(--win-bg)); } .gt-b:not(.fina):is(:hover, .sel) .gt-pk { opacity: 1; }
.gt-lig { position: absolute; top: 50%; width: 10px; height: 10px; margin-top: -5px; border-radius: 50%; background: var(--win-bg); box-shadow: inset 0 0 0 2px var(--accent); opacity: 0; cursor: crosshair; transition: opacity .12s; } .gt-lig::after { content: ""; position: absolute; inset: -5px; } .gt-lig.i { left: -16px; } .gt-lig.f { right: -16px; } .gt-b:is(:hover, .sel) .gt-lig { opacity: 1; } .gt-move .gt-lig, .gt-estica .gt-lig { opacity: 0 !important; } .gt-b.resumo .gt-lig { margin-top: -8px; }
.gt-b.tarefa, .gt-b.marco { cursor: grab; } .gt.gt-move, .gt.gt-move *, .gt.gt-mao, .gt.gt-mao * { cursor: grabbing !important; } .gt.gt-estica, .gt.gt-estica * { cursor: ew-resize !important; } .gt.gt-liga, .gt.gt-liga * { cursor: crosshair !important; }
.gt-base { position: absolute; height: 3px; border-radius: 1.5px; background: var(--text-3); }
.gt-dica { position: absolute; left: 0; top: 0; z-index: 30; pointer-events: none; display: flex; gap: 8px; align-items: baseline; padding: 5px 11px; border-radius: 9px; white-space: nowrap; max-width: 90%; background: rgba(40, 40, 43, .94); color: #fff; font-size: 12px; box-shadow: 0 6px 20px rgba(0, 0, 0, .28); } .gt-dica b { font-weight: 650; } .gt-dica span { opacity: .75; overflow: hidden; text-overflow: ellipsis; }
.gt-vazio { position: absolute; inset: 46px 0 0; z-index: 9; display: grid; place-items: center; background: var(--win-bg); } .gt.so-lista .gt-escala { display: none; }
@media (pointer: coarse) {
  .gt-b.sel, .gt-b.sel * { touch-action: none; } .gt-ha, .gt-pk, .gt-lig { display: none; } .gt-b.sel > :is(.gt-ha, .gt-pk, .gt-lig) { display: block; opacity: 1; }
  .gt-b.sel .gt-ha { width: 26px; top: -9px; bottom: -9px; } .gt-b.sel .gt-ha.i { left: -15px; } .gt-b.sel .gt-ha.f { right: -15px; } .gt-b.sel .gt-ha::after { opacity: 1; top: 13px; bottom: auto; left: 5px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 0 0 2px var(--accent), 0 1px 4px rgba(0, 0, 0, .3); }
  .gt-b.sel .gt-lig { width: 16px; height: 16px; margin-top: -8px; } .gt-b.sel .gt-lig.i { left: -42px; } .gt-b.sel .gt-lig.f { right: -42px; } .gt-b.sel .gt-lig::after { inset: -10px; } .gt-b.sel::before { inset: -6px -20px; } .gt-b.sel .gt-fora { transform: translateX(42px); } .gt-div { width: 16px; left: calc(var(--arv) - 8px); } .gt-div::after { left: 7.5px; }
}
`;

const ESTILO = `
.pm-gantt .of-inspector { width: 288px; }
.gnt-fita { display: flex; align-items: center; gap: 6px; padding: 7px 14px; border-bottom: 1px solid var(--separator); overflow-x: auto; scrollbar-width: none; flex: none; background: var(--win-bg); min-height: 39px; } .gnt-fita::-webkit-scrollbar { display: none; }
.gnt-zoom { flex: none; } .gnt-zoom button { padding: 0 10px; height: 20px; white-space: nowrap; }
.gnt-pessoa { border: 0; background: none; padding: 0; flex: none; border-radius: 12px; display: grid; margin-right: -2px; opacity: .85; } .gnt-pessoa:hover { opacity: 1; } .gnt-pessoa.on { opacity: 1; box-shadow: 0 0 0 2px var(--win-bg), 0 0 0 4px var(--accent); margin: 0 4px 0 2px; }
.gnt-limpar { border: 0; background: none; color: var(--accent); font-size: 12px; flex: none; } .gnt-conta { margin-left: auto; position: sticky; right: 0; padding-left: 12px; font-size: 12px; line-height: 24px; color: var(--text-2); white-space: nowrap; background: var(--win-bg); box-shadow: -8px 0 8px var(--win-bg), 14px 0 0 var(--win-bg); } @container pjx (max-width: 760px) { .gnt-conta { display: none; } }
.gnt-pct { display: flex; align-items: baseline; gap: 8px; color: var(--text-2); font-size: 12px; } .gnt-pct b { font-size: 26px; color: var(--text); letter-spacing: -.02em; }
.gnt-conta2 { display: flex; align-items: center; gap: 8px; font-size: 12.5px; } .gnt-conta2 b { margin-left: auto; font-weight: 600; font-variant-numeric: tabular-nums; }
.gnt-prox { display: flex; gap: 8px; border: 0; background: none; padding: 3px 6px; margin: 0 -6px; border-radius: 6px; font-size: 12.5px; text-align: left; color: var(--text); } .gnt-prox:hover { background: var(--hover); } .gnt-prox span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .gnt-prox small { color: var(--text-2); white-space: nowrap; } .gnt-prox small.atrasado { color: #ff3b30; font-weight: 650; }
.gnt-carga { display: grid; grid-template-columns: 24px minmax(0, 1fr) 62px 20px; align-items: center; gap: 8px; font-size: 12.5px; } .gnt-carga span:not(.pjx-av) { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .gnt-carga b { text-align: right; font-weight: 600; }
.gnt-botoes { display: flex; gap: 6px; flex-wrap: wrap; } .gnt-botoes .btn { flex: 1; height: 24px; white-space: nowrap; padding: 0 8px; } .gnt-ajuda { margin: 12px 0 0; font-size: 11.5px; } @media (pointer: coarse) { .gnt-ajuda { display: none; } }
.gnt-datas { display: flex; gap: 8px; } .gnt-data { flex: 1; min-width: 0; border: 0; border-radius: 8px; background: var(--field-bg); color: var(--text); padding: 5px 10px 6px; text-align: left; } .gnt-data small { display: block; font-size: 10.5px; color: var(--text-2); } .gnt-data b { font-weight: 600; font-size: 13px; white-space: nowrap; } .gnt-data:hover, .gnt-data.open { box-shadow: 0 0 0 2px rgba(var(--accent-rgb), .4); } .gnt-data.vazio b { color: var(--text-2); font-weight: 400; }
.gnt-dur { display: flex; align-items: center; justify-content: space-between; } .gnt-dur small { color: var(--text-2); } .gnt-passo { display: flex; align-items: center; gap: 8px; } .gnt-passo .btn { width: 26px; padding: 0; } .gnt-passo b { font-weight: 600; min-width: 50px; text-align: center; font-variant-numeric: tabular-nums; }
.gnt-nota { font-size: 12px; color: var(--text-2); } .gnt-nota.ruim { color: #ff3b30; } .gnt-nota.bom { color: color-mix(in srgb, #34c759 70%, var(--pjx-tinta)); } .gnt-faixa { display: flex; align-items: center; gap: 10px; } .gnt-faixa input { flex: 1; min-width: 0; accent-color: var(--accent); } .gnt-faixa b { min-width: 38px; text-align: right; font-variant-numeric: tabular-nums; }
.gnt-lig { display: flex; align-items: center; gap: 4px; } .gnt-lig > button:first-child { flex: 1; min-width: 0; border: 0; background: none; padding: 3px 6px; margin-left: -6px; border-radius: 6px; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12.5px; } .gnt-lig > button:first-child:hover { background: var(--hover); } .of-group .gnt-lig .of-select { width: 46px; height: 22px; } .gnt-sub { margin-top: 2px; }
.gnt-crono { display: flex; align-items: center; justify-content: space-between; } .gnt-crono b { font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; } .gnt-fim { display: flex; gap: 8px; padding-top: 12px; } .gnt-fim .btn { flex: 1; height: 26px; }
.of-big.gnt-so-estreita { display: none; } @media (max-width: 760px) { .of-big.gnt-so-estreita { display: inline-flex; } .gnt-fita { padding: 7px 10px; } }
.gnt-mini { position: absolute; inset: 0; display: flex; flex-direction: column; padding: 8px; background: linear-gradient(90deg, #fff 38%, #f5f5f7 38%); font: 5.5px/1 -apple-system, Helvetica; color: #333; text-align: left; } .gnt-mini div { display: flex; height: 9.6px; align-items: center; } .gnt-mini span { width: 36%; flex: none; overflow: hidden; white-space: nowrap; padding-left: 4px; } .gnt-mini span.g { font-weight: 700; padding-left: 0; } .gnt-mini p { flex: 1; margin: 0 2px 0 6px; position: relative; height: 6px; }
.gnt-mini i { position: absolute; height: 5px; border-radius: 2px; background: #0a84ff; min-width: 2px; } .gnt-mini i.r { background: #48484a; height: 2.5px; border-radius: 1px; } .gnt-mini i.m { background: #ff9500; width: 4.5px !important; height: 4.5px; border-radius: 1px; transform: rotate(45deg); }
`;
