// DMAIC — projeto de melhoria Seis Sigma em cinco fases: Definir, Medir, Analisar, Melhorar e Controlar.
// App próprio do Cais (o PMOS não tem DMAIC). Arquivo .dmaic: um projeto por arquivo, em JSON.
// Cada fase tem as ferramentas de costume (termo de abertura, voz do cliente, SIPOC, plano de coleta, gráfico de
// acompanhamento, 6M, 5 porquês, Pareto, matriz impacto × esforço, plano de ação e plano de controle) e um portão
// (perguntas que a fase precisa responder antes de avançar).
import { h } from '../../util.js';
import { estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { group, escHTML, ico } from '../escritorio/comum.js';
import {
  IC, areaAuto, avatar, aviso, botaoData, campoPessoa, dataOk, encher, historico, ib, marca, menuEditar, nomeDoc, plural, segmentos, somaDias, teclas, topoDetalhes,
} from './kanban.js';
import { areaViva, baixarPlanilha, barra, estiloLista, folha, hojeExtenso, lerCelulas, lerValor, painel, ponto, situacao } from './5w2h.js';

// ================================================================= dados
const FASES = [
  { k: 'define', l: 'D', nome: 'Definir', sub: 'Problema, meta, escopo e equipe', cor: '#007aff' },
  { k: 'measure', l: 'M', nome: 'Medir', sub: 'Indicador, linha de base e coleta', cor: '#30b0c7' },
  { k: 'analyze', l: 'A', nome: 'Analisar', sub: 'Causas e causa raiz', cor: '#ff9500' },
  { k: 'improve', l: 'I', nome: 'Melhorar', sub: 'Soluções, teste e implantação', cor: '#af52de' },
  { k: 'control', l: 'C', nome: 'Controlar', sub: 'Resultado, padrão e plano de controle', cor: '#34c759' },
];
const FASE = Object.fromEntries(FASES.map((f) => [f.k, f]));
const SIT = { ...Object.fromEntries(FASES.map((f) => [f.k, [f.nome, f.cor]])), concluido: ['Concluído', '#248a3d'] };
const PORTOES = {
  define: ['O problema está descrito com dados: onde, quando e quanto', 'A meta é mensurável e tem prazo', 'O escopo diz o que fica de fora', 'O patrocinador aprovou o projeto'],
  measure: ['O indicador e a forma de calcular estão definidos', 'Os dados coletados são confiáveis', 'A linha de base foi medida', 'A meta foi confirmada com os números'],
  analyze: ['As causas possíveis foram levantadas com a equipe', 'As causas foram priorizadas (Pareto ou votação)', 'As causas raiz foram confirmadas com dados', 'A equipe concorda com a conclusão'],
  improve: ['As soluções atacam as causas confirmadas', 'As soluções foram priorizadas por impacto e esforço', 'A melhoria foi testada em piloto', 'O plano de implantação tem responsáveis e prazos'],
  control: ['O resultado foi medido depois da mudança', 'O novo padrão foi documentado e treinado', 'Há plano de controle com reação a desvios', 'O processo foi entregue ao dono'],
};
const CATS = [['metodo', 'Método', '#007aff'], ['mao', 'Mão de obra', '#af52de'], ['maquina', 'Máquina', '#ff9500'], ['material', 'Material', '#a2845e'], ['medida', 'Medida', '#30b0c7'], ['meio', 'Meio ambiente', '#34c759']];
const CAT = Object.fromEntries(CATS.map(([k, n, c]) => [k, { n, c }]));
const PAPEIS = ['Líder', 'Patrocinador', 'Dono do processo', 'Membro', 'Especialista', 'Facilitador'];
const ETAPAS = { antes: ['Antes', '#007aff'], depois: ['Depois', '#34c759'] };

const S = (v) => (v == null ? '' : String(v));
const vazio = () => ({
  titulo: '', lider: '', patrocinador: '', inicio: hojeISO(), fase: 'define', prazos: {},
  define: { problema: '', meta: '', dentro: '', fora: '', beneficio: '', vozes: [], equipe: [], sipoc: { fornecedores: '', entradas: '', processo: '', saidas: '', clientes: '' } },
  medir: { indicador: '', unidade: '', sentido: 'menor', base: '', meta: '', coleta: '', medicoes: [] },
  analisar: { causas: [], conclusao: '' },
  melhorar: { solucoes: [], acoes: [], piloto: '' },
  controlar: { plano: [], padrao: '', licoes: '', ganho: '' },
  portoes: Object.fromEntries(FASES.map((f) => [f.k, [false, false, false, false]])),
  registro: [],
});
const voz = (x = {}) => ({ id: novoId('voz'), voz: '', ctq: '', ...x });
const pessoa = (x = {}) => ({ id: novoId('eq'), nome: '', papel: 'Membro', ...x });
const medicao = (x = {}) => ({ id: novoId('med'), data: hojeISO(), valor: '', etapa: 'antes', obs: '', ...x });
const causa = (x = {}) => ({ id: novoId('causa'), texto: '', cat: 'metodo', freq: '', porques: ['', '', '', '', ''], confirmada: false, evidencia: '', ...x });
const solucao = (x = {}) => ({ id: novoId('sol'), texto: '', causa: '', impacto: 3, esforco: 3, escolhida: false, ...x });
const acao = (x = {}) => ({ id: novoId('acao'), oque: '', quem: '', quando: '', feito: false, solucao: '', ...x });
const controle = (x = {}) => ({ id: novoId('ctl'), item: '', como: '', freq: '', quem: '', limite: '', reacao: '', ...x });

/** Lê o arquivo com tolerância: chaves que faltam ganham o valor vazio e os tipos são conferidos. */
function normalizar(r) {
  if (!r || typeof r !== 'object' || Array.isArray(r) || !('define' in r || 'medir' in r || 'titulo' in r)) throw new Error('não é um projeto DMAIC');
  const v = vazio(), o = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), l = (x) => (Array.isArray(x) ? x.filter((i) => i && typeof i === 'object') : []);
  const d = o(r.define), m = o(r.medir), a = o(r.analisar), i = o(r.melhorar), c = o(r.controlar), n15 = (x) => Math.min(5, Math.max(1, Math.round(Number(x)) || 3));
  return {
    titulo: S(r.titulo), lider: S(r.lider), patrocinador: S(r.patrocinador), inicio: dataOk(r.inicio) || '', fase: SIT[r.fase] ? r.fase : 'define',
    prazos: Object.fromEntries(FASES.map((f) => [f.k, dataOk(o(r.prazos)[f.k])]).filter(([, x]) => x)),
    define: {
      ...Object.fromEntries(['problema', 'meta', 'dentro', 'fora', 'beneficio'].map((k) => [k, S(d[k])])),
      vozes: l(d.vozes).map((x) => voz({ id: S(x.id) || novoId('voz'), voz: S(x.voz), ctq: S(x.ctq) })),
      equipe: l(d.equipe).map((x) => pessoa({ id: S(x.id) || novoId('eq'), nome: S(x.nome), papel: S(x.papel) || 'Membro' })),
      sipoc: Object.fromEntries(Object.keys(v.define.sipoc).map((k) => [k, S(o(d.sipoc)[k])])),
    },
    medir: {
      ...Object.fromEntries(['indicador', 'unidade', 'base', 'meta', 'coleta'].map((k) => [k, S(m[k])])), sentido: m.sentido === 'maior' ? 'maior' : 'menor',
      medicoes: l(m.medicoes).map((x) => medicao({ id: S(x.id) || novoId('med'), data: dataOk(x.data) || '', valor: S(x.valor), etapa: x.etapa === 'depois' ? 'depois' : 'antes', obs: S(x.obs) })),
    },
    analisar: {
      conclusao: S(a.conclusao),
      causas: l(a.causas).map((x) => causa({ id: S(x.id) || novoId('causa'), texto: S(x.texto), cat: CAT[x.cat] ? x.cat : 'metodo', freq: S(x.freq), porques: [0, 1, 2, 3, 4].map((j) => S((Array.isArray(x.porques) ? x.porques : [])[j])), confirmada: !!x.confirmada, evidencia: S(x.evidencia) })),
    },
    melhorar: {
      piloto: S(i.piloto),
      solucoes: l(i.solucoes).map((x) => solucao({ id: S(x.id) || novoId('sol'), texto: S(x.texto), causa: S(x.causa), impacto: n15(x.impacto), esforco: n15(x.esforco), escolhida: !!x.escolhida })),
      acoes: l(i.acoes).map((x) => acao({ id: S(x.id) || novoId('acao'), oque: S(x.oque), quem: S(x.quem), quando: dataOk(x.quando) || '', feito: !!x.feito, solucao: S(x.solucao) })),
    },
    controlar: {
      ...Object.fromEntries(['padrao', 'licoes', 'ganho'].map((k) => [k, S(c[k])])),
      plano: l(c.plano).map((x) => controle({ id: S(x.id) || novoId('ctl'), ...Object.fromEntries(['item', 'como', 'freq', 'quem', 'limite', 'reacao'].map((k) => [k, S(x[k])])) })),
    },
    portoes: Object.fromEntries(FASES.map((f) => [f.k, [0, 1, 2, 3].map((j) => !!(Array.isArray(o(r.portoes)[f.k]) ? r.portoes[f.k][j] : false))])),
    registro: l(r.registro).map((x) => ({ d: dataOk(x.d) || hojeISO(), t: S(x.t), ...(x.auto ? { auto: true } : {}) })).filter((x) => x.t),
  };
}
/** Grava sem as linhas que ficaram em branco. */
function gravar(e) {
  const t = (x) => S(x).trim(), c = JSON.parse(JSON.stringify(e));
  c.define.vozes = c.define.vozes.filter((x) => t(x.voz) || t(x.ctq));
  c.define.equipe = c.define.equipe.filter((x) => t(x.nome));
  c.medir.medicoes = c.medir.medicoes.filter((x) => t(x.valor) || t(x.obs));
  c.analisar.causas = c.analisar.causas.filter((x) => t(x.texto));
  c.melhorar.solucoes = c.melhorar.solucoes.filter((x) => t(x.texto));
  c.melhorar.acoes = c.melhorar.acoes.filter((x) => t(x.oque));
  c.controlar.plano = c.controlar.plano.filter((x) => t(x.item) || t(x.como));
  return c;
}

// ================================================================= contas
const num = (v) => lerValor(v);
const media = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
const desvio = (l) => { const m = media(l); return l.length > 1 ? Math.sqrt(l.reduce((a, b) => a + (b - m) ** 2, 0) / (l.length - 1)) : null; };
const fmt = (n, u = '') => (n == null || !Number.isFinite(n) ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: Math.abs(n) < 10 ? 2 : 1 })}${u ? ` ${u}` : ''}`);
const valores = (e, etapa) => e.medir.medicoes.filter((m) => m.etapa === etapa).map((m) => num(m.valor)).filter((n) => n != null);
const baseCalc = (e) => media(valores(e, 'antes'));
const baseDe = (e) => num(e.medir.base) ?? baseCalc(e);
const atualDe = (e) => media(valores(e, 'depois'));
const metaDe = (e) => num(e.medir.meta);
/** Melhoria em %, no sentido do indicador (positivo é melhor). */
function melhoria(e) {
  const b = baseDe(e), a = atualDe(e);
  if (b == null || a == null || b === 0) return null;
  return ((e.medir.sentido === 'menor' ? b - a : a - b) / Math.abs(b)) * 100;
}
const metaBatida = (e) => { const a = atualDe(e), m = metaDe(e); return a == null || m == null ? null : e.medir.sentido === 'menor' ? a <= m : a >= m; };
const portao = (e, k) => e.portoes[k].filter(Boolean).length;
const idx = (k) => FASES.findIndex((f) => f.k === k);
const estadoFase = (e, k) => (e.fase === 'concluido' || idx(k) < idx(e.fase) ? 'feita' : k === e.fase ? 'atual' : 'futura');
const cheio = (e) => JSON.stringify(gravar(e)) !== JSON.stringify(gravar({ ...vazio(), inicio: e.inicio }));
/** Medições em ordem de data (as sem data ficam no fim, na ordem em que entraram). */
const ordenadas = (e) => e.medir.medicoes.map((m, i) => ({ ...m, v: num(m.valor), i })).filter((m) => m.v != null).sort((a, b) => (a.data || '9999') < (b.data || '9999') ? -1 : (a.data || '9999') > (b.data || '9999') ? 1 : a.i - b.i);

// ================================================================= gráficos (SVG em texto, servem para a tela e para a impressão)
const cores = (imp) => (imp ? { t: '#6e6e73', g: '#e5e5ea', f: '#ffffff' } : { t: 'var(--text-2)', g: 'var(--pm-line)', f: 'var(--pm-card)' });
const corte = (s, n) => (S(s).length > n ? `${S(s).slice(0, n - 1)}…` : S(s));

/** Gráfico de acompanhamento: medições antes e depois, linha de base e meta. */
function grafico(e, { imp = false, w = 940, alt = 260 } = {}) {
  const pts = ordenadas(e), c = cores(imp), b = baseDe(e), m = metaDe(e), u = e.medir.unidade;
  if (!pts.length) return `<svg viewBox="0 0 ${w} ${alt}" width="100%" class="dm-svg"><text x="${w / 2}" y="${alt / 2}" text-anchor="middle" font-size="13" fill="${c.t}">Sem medições ainda. Elas aparecem aqui em ordem de data.</text></svg>`;
  const vs = [...pts.map((p) => p.v), ...(b != null ? [b] : []), ...(m != null ? [m] : [])];
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.12; lo -= pad; hi += pad;
  const L = 46, R = 92, T = 14, B = 30, X = (i) => (pts.length === 1 ? (L + w - R) / 2 : L + (i * (w - L - R)) / (pts.length - 1)), Y = (v) => T + ((hi - v) * (alt - T - B)) / (hi - lo);
  const ticks = [0, 1, 2, 3].map((i) => lo + ((hi - lo) * i) / 3);
  let s = ticks.map((t) => `<line x1="${L}" x2="${w - R}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" stroke="${c.g}"/><text x="${L - 6}" y="${(Y(t) + 4).toFixed(1)}" text-anchor="end" font-size="10.5" fill="${c.t}">${fmt(t)}</text>`).join('');
  const linha = (v, cor, rot) => `<line x1="${L}" x2="${w - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="${cor}" stroke-width="1.6" stroke-dasharray="5 4"/><text x="${w - R + 6}" y="${(Y(v) + 4).toFixed(1)}" font-size="10.5" font-weight="600" fill="${cor}">${rot} ${fmt(v)}</text>`;
  if (b != null) s += linha(b, '#8e8e93', 'Base');
  if (m != null) s += linha(m, '#ff9500', 'Meta');
  const vira = pts.findIndex((p, i) => i > 0 && p.etapa === 'depois' && pts[i - 1].etapa === 'antes');
  if (vira > 0) { const x = (X(vira - 1) + X(vira)) / 2; s += `<line x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${T}" y2="${alt - B}" stroke="${c.t}" stroke-dasharray="2 3"/><text x="${(x + 4).toFixed(1)}" y="${T + 9}" font-size="10" fill="${c.t}">mudança</text>`; }
  for (const et of ['antes', 'depois']) {
    const p = pts.map((q, i) => [q, i]).filter(([q]) => q.etapa === et);
    if (p.length > 1) s += `<polyline fill="none" stroke="${ETAPAS[et][1]}" stroke-width="2" stroke-linejoin="round" points="${p.map(([q, i]) => `${X(i).toFixed(1)},${Y(q.v).toFixed(1)}`).join(' ')}"/>`;
  }
  s += pts.map((q, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(q.v).toFixed(1)}" r="3.6" fill="${ETAPAS[q.etapa][1]}" stroke="${c.f}" stroke-width="1.4"><title>${escHTML(`${q.data ? dataBR(q.data) : 'Sem data'}: ${fmt(q.v, u)}${q.obs ? ` · ${q.obs}` : ''}`)}</title></circle>`).join('');
  const passo = Math.max(1, Math.ceil(pts.length / 8));
  s += pts.map((q, i) => (i % passo === 0 || i === pts.length - 1) && q.data ? `<text x="${X(i).toFixed(1)}" y="${alt - 10}" text-anchor="middle" font-size="10" fill="${c.t}">${q.data.slice(8, 10)}/${q.data.slice(5, 7)}</text>` : '').join('');
  return `<svg viewBox="0 0 ${w} ${alt}" width="100%" class="dm-svg">${s}</svg>`;
}

/** Pareto das causas pela frequência: barras em ordem e a curva acumulada, com a linha dos 80%. */
function pareto(e, { imp = false, w = 940, alt = 270 } = {}) {
  const c = cores(imp), l = e.analisar.causas.map((x) => ({ ...x, f: num(x.freq) })).filter((x) => x.texto.trim() && x.f > 0).sort((a, b) => b.f - a.f);
  if (!l.length) return `<svg viewBox="0 0 ${w} 90" width="100%" class="dm-svg"><text x="${w / 2}" y="48" text-anchor="middle" font-size="13" fill="${c.t}">Escreva quantas vezes cada causa aparece para ver o Pareto.</text></svg>`;
  const tot = l.reduce((a, b) => a + b.f, 0), max = l[0].f, L = 40, R = 40, T = 12, B = 54, bw = (w - L - R) / l.length, Y = (v) => T + (1 - v / max) * (alt - T - B), P = (p) => T + (1 - p) * (alt - T - B);
  let s = `<line x1="${L}" x2="${w - R}" y1="${P(0.8).toFixed(1)}" y2="${P(0.8).toFixed(1)}" stroke="#ff3b30" stroke-dasharray="4 4"/><text x="${w - R + 4}" y="${(P(0.8) + 4).toFixed(1)}" font-size="10" fill="#ff3b30">80%</text>`;
  s += [0, 0.5, 1].map((t) => `<text x="${L - 6}" y="${(Y(max * t) + 4).toFixed(1)}" text-anchor="end" font-size="10" fill="${c.t}">${fmt(max * t)}</text>`).join('');
  let acum = 0;
  const pts = l.map((x, i) => {
    acum += x.f;
    const xc = L + bw * i + bw / 2;
    s += `<rect x="${(L + bw * i + bw * 0.14).toFixed(1)}" y="${Y(x.f).toFixed(1)}" width="${(bw * 0.72).toFixed(1)}" height="${(alt - B - Y(x.f)).toFixed(1)}" rx="3" fill="${CAT[x.cat].c}" opacity="${acum - x.f < tot * 0.8 ? 1 : 0.45}"><title>${escHTML(`${x.texto}: ${fmt(x.f)} (${fmt((x.f / tot) * 100)}%)`)}</title></rect>`;
    s += `<text x="${xc.toFixed(1)}" y="${alt - B + 14}" text-anchor="middle" font-size="9.5" fill="${c.t}">${escHTML(corte(x.texto, Math.max(6, Math.floor(bw / 6))))}</text>`;
    return [xc, P(acum / tot)];
  });
  s += `<polyline fill="none" stroke="${imp ? '#1d1d1f' : 'var(--text)'}" stroke-width="1.6" points="${pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}"/>${pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="${imp ? '#1d1d1f' : 'var(--text)'}"/>`).join('')}`;
  s += `<text x="${w - R + 4}" y="${T + 8}" font-size="10" fill="${c.t}">100%</text>`;
  return `<svg viewBox="0 0 ${w} ${alt}" width="100%" class="dm-svg">${s}</svg>`;
}

/** Matriz impacto × esforço: cada solução é um ponto numerado; as escolhidas vêm cheias. */
function matriz(e, { imp = false, t = 300 } = {}) {
  const c = cores(imp), L = 34, B = 30, W = t - L - 8, H = t - B - 8, X = (v) => L + (v * W) / 6, Y = (v) => 8 + ((6 - v) * H) / 6, meio = { x: L + W / 2, y: 8 + H / 2 };
  const q = (x, y, cor, rot, baixo, dir) => `<rect x="${x}" y="${y}" width="${W / 2}" height="${H / 2}" fill="${cor}" opacity=".1"/><text x="${dir ? x + W / 2 - 6 : x + 6}" y="${baixo ? y + H / 2 - 7 : y + 15}" text-anchor="${dir ? 'end' : 'start'}" font-size="10.5" font-weight="600" fill="${cor}">${rot}</text>`;
  let s = q(L, 8, '#34c759', 'Ganhos rápidos') + q(meio.x, 8, '#007aff', 'Grandes projetos', false, true) + q(L, meio.y, '#8e8e93', 'Tarefas simples', true) + q(meio.x, meio.y, '#ff3b30', 'Evitar', true, true);
  s += `<rect x="${L}" y="8" width="${W}" height="${H}" fill="none" stroke="${c.g}"/><text x="${L + W / 2}" y="${t - 8}" text-anchor="middle" font-size="10.5" fill="${c.t}">Esforço →</text><text x="12" y="${8 + H / 2}" text-anchor="middle" font-size="10.5" fill="${c.t}" transform="rotate(-90 12 ${8 + H / 2})">Impacto →</text>`;
  const vistos = {};
  s += e.melhorar.solucoes.map((x, i) => {
    if (!x.texto.trim()) return '';
    const k = `${x.esforco}-${x.impacto}`, n = (vistos[k] = (vistos[k] || 0) + 1) - 1, dx = (n % 3) * 11 - 11, dy = Math.floor(n / 3) * 11;
    const cx = X(x.esforco) + (n ? dx : 0), cy = Y(x.impacto) + dy;
    return `<g><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9" fill="${x.escolhida ? '#af52de' : c.f}" stroke="#af52de" stroke-width="1.6"/><text x="${cx.toFixed(1)}" y="${(cy + 3.6).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${x.escolhida ? '#fff' : '#af52de'}">${i + 1}</text><title>${escHTML(x.texto)}</title></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${t} ${t}" width="${t}" class="dm-svg dm-matriz">${s}</svg>`;
}

/** Miniatura para a galeria de modelos. */
const mini = (e) => `<div class="dm-mini"><div>${FASES.map((f) => `<span style="--c:${f.cor}" class="${estadoFase(e, f.k)}">${f.l}</span>`).join('')}</div>${e.titulo ? `<b>${escHTML(e.titulo)}</b>` : '<b>Projeto em branco</b>'}<small>${e.titulo ? escHTML(SIT[e.fase][0]) : 'Comece pelo problema'}</small></div>`;

// ================================================================= modelos
function exemploFila() {
  const e = vazio(), hoje = hojeISO(), d = (n) => somaDias(hoje, n);
  Object.assign(e, { titulo: 'Reduzir a espera na farmácia da unidade', lider: 'Ana Souza', patrocinador: 'Carlos Mendes', inicio: d(-75), fase: 'improve', prazos: { define: d(-60), measure: d(-40), analyze: d(-15), improve: d(15), control: d(60) } });
  Object.assign(e.define, {
    problema: 'Nas manhãs de segunda a quarta, a espera média para retirar medicamentos chegou a 42 minutos em outubro (eram 25 em junho). As reclamações na ouvidoria subiram de 4 para 19 por mês.',
    meta: 'Reduzir a espera média de 42 para 25 minutos nas manhãs, até o fim do trimestre, sem aumentar a equipe.',
    dentro: 'Atendimento de balcão da farmácia, das 7h às 12h: triagem, conferência da receita, separação e entrega.', fora: 'Compra e abastecimento do estoque; atendimento da tarde; medicamentos de controle especial.',
    beneficio: 'Menos reclamações, menos desistências e equipe menos sobrecarregada no pico.',
    vozes: [voz({ voz: '“Fico mais de meia hora em pé esperando.”', ctq: 'Espera menor que 25 minutos' }), voz({ voz: '“Chego e descubro que falta documento.”', ctq: 'Receita conferida antes da fila' }), voz({ voz: '“Não sei quanto tempo vai demorar.”', ctq: 'Previsão de espera visível' })],
    equipe: [pessoa({ nome: 'Ana Souza', papel: 'Líder' }), pessoa({ nome: 'Carlos Mendes', papel: 'Patrocinador' }), pessoa({ nome: 'Bruno Lima', papel: 'Dono do processo' }), pessoa({ nome: 'Carla Dias', papel: 'Membro' })],
    sipoc: { fornecedores: 'Médicos\nAlmoxarifado\nRecepção', entradas: 'Receita\nDocumento do paciente\nEstoque', processo: 'Senha → conferência → separação → entrega', saidas: 'Medicamento entregue\nOrientação de uso', clientes: 'Pacientes\nCuidadores' },
  });
  const antes = [44, 39, 46, 41, 43, 38, 45, 42, 40, 44], depois = [33, 30, 28];
  Object.assign(e.medir, {
    indicador: 'Espera média na fila (manhã)', unidade: 'min', sentido: 'menor', base: '', meta: '25',
    coleta: 'Registro da hora da senha e da entrega no sistema de senhas. Média das manhãs, de segunda a quarta. Responsável: Bruno, toda sexta.',
    medicoes: [...antes.map((v, i) => medicao({ data: d(-58 + i * 3), valor: String(v), etapa: 'antes' })), ...depois.map((v, i) => medicao({ data: d(-6 + i * 2), valor: String(v), etapa: 'depois', obs: i ? '' : 'Piloto da triagem' }))],
  });
  const c1 = causa({ texto: 'Receitas incompletas só são vistas no balcão', cat: 'metodo', freq: '38', confirmada: true, porques: ['O balcão para para devolver a receita', 'A receita chega sem dado obrigatório', 'Ninguém confere antes da fila', 'Não há triagem na entrada', 'O fluxo nunca previu essa etapa'], evidencia: '38% dos atendimentos de outubro tiveram receita devolvida.' });
  const c2 = causa({ texto: 'Separação depende de buscar no estoque do fundo', cat: 'meio', freq: '24', confirmada: true, porques: ['A separação demora', 'Itens mais pedidos ficam no fundo', 'O leiaute é antigo', '', ''], evidencia: 'Cronometragem: 4,5 minutos por busca no fundo.' });
  const c3 = causa({ texto: 'Pico de chegada às 7h com todos os guichês abrindo juntos', cat: 'mao', freq: '15' });
  const c4 = causa({ texto: 'Sistema lento para dar baixa', cat: 'maquina', freq: '9' });
  const c5 = causa({ texto: 'Falta de medicamento obriga a refazer a receita', cat: 'material', freq: '7' });
  const c6 = causa({ texto: 'Senha não separa casos simples dos complexos', cat: 'metodo', freq: '5' });
  const c7 = causa({ texto: 'Hora da entrega anotada à mão', cat: 'medida', freq: '2' });
  Object.assign(e.analisar, { causas: [c1, c2, c3, c4, c5, c6, c7], conclusao: 'Duas causas explicam 62% das ocorrências: a receita incompleta descoberta no balcão e a separação longe do balcão. As duas foram confirmadas com dados.' });
  const s1 = solucao({ texto: 'Triagem da receita na entrada, antes da senha', causa: c1.id, impacto: 5, esforco: 2, escolhida: true });
  const s2 = solucao({ texto: 'Trazer os 40 itens mais pedidos para perto do balcão', causa: c2.id, impacto: 4, esforco: 2, escolhida: true });
  const s3 = solucao({ texto: 'Escalonar a abertura dos guichês', causa: c3.id, impacto: 3, esforco: 1, escolhida: true });
  const s4 = solucao({ texto: 'Trocar o sistema de baixa', causa: c4.id, impacto: 3, esforco: 5 });
  Object.assign(e.melhorar, {
    solucoes: [s1, s2, s3, s4],
    acoes: [acao({ oque: 'Treinar a recepção na triagem da receita', quem: 'Carla Dias', quando: d(-10), feito: true, solucao: s1.id }), acao({ oque: 'Montar a bancada dos itens mais pedidos', quem: 'Bruno Lima', quando: d(5), solucao: s2.id }), acao({ oque: 'Nova escala de abertura dos guichês', quem: 'Ana Souza', quando: d(8), solucao: s3.id }), acao({ oque: 'Estender a triagem para todas as manhãs', quem: 'Carla Dias', quando: d(12), solucao: s1.id })],
    piloto: 'Triagem testada por duas semanas às segundas: a espera caiu de 42 para cerca de 30 minutos e as devoluções no balcão quase acabaram.',
  });
  Object.assign(e.controlar, { plano: [controle({ item: 'Espera média na fila (manhã)', como: 'Relatório do sistema de senhas', freq: 'Semanal', quem: 'Bruno Lima', limite: 'Até 25 min', reacao: 'Acima de 30 min por duas semanas: reunir a equipe e rever a escala' })] });
  e.portoes = { define: [true, true, true, true], measure: [true, true, true, true], analyze: [true, true, true, true], improve: [true, true, true, false], control: [false, false, false, false] };
  e.registro = [{ d: d(-60), t: 'Passou para Medir', auto: true }, { d: d(-40), t: 'Passou para Analisar', auto: true }, { d: d(-15), t: 'Passou para Melhorar', auto: true }, { d: d(-8), t: 'Piloto da triagem começou' }];
  return e;
}

// ================================================================= app
export default {
  id: 'dmaic', nome: 'DMAIC', ext: 'dmaic', nomeDoc: 'Projeto DMAIC', largura: 1240, altura: 800,
  vazio,
  ler: (texto) => normalizar(JSON.parse(texto)),
  gravar,
  modelos: [{ nome: 'Em branco', desc: 'Comece pelo problema', preview: mini(vazio()), estado: vazio }, { nome: 'Exemplo', desc: 'Espera na farmácia, na fase Melhorar', preview: mini(exemploFila()), estado: exemploFila }],
  ia: {
    dica: 'Descreva o problema, onde acontece, desde quando e o que já se sabe. A IA monta o projeto DMAIC com as cinco fases, e você revisa.',
    exemplo: 'Ex.: A espera na farmácia da unidade passa de 40 minutos nas manhãs de segunda. Queremos baixar para 25 minutos em 3 meses, sem aumentar a equipe.',
    /** Os modelos gratuitos marcam portões de fases que ainda não começaram: aqui as fases depois da atual ficam em aberto. */
    ajustar(e) {
      const i = e.fase === 'concluido' ? 5 : idx(e.fase);
      FASES.forEach((f, j) => { if (j < i) e.portoes[f.k] = [true, true, true, true]; else if (j > i) e.portoes[f.k] = [false, false, false, false]; });
      if (i < idx('improve')) { e.melhorar.solucoes.forEach((x) => { x.escolhida = false; }); e.melhorar.acoes.forEach((x) => { x.feito = false; }); }
      if (i < idx('control')) e.medir.medicoes.forEach((x) => { if (i < idx('improve')) x.etapa = 'antes'; });
      return e;
    },
    regras: 'Preencha as cinco fases de forma coerente com o pedido. Em medir.medicoes crie OBRIGATORIAMENTE de 8 a 12 medições com etapa "antes" e datas dos últimos dois meses (antes de hoje); só crie medições com etapa "depois" se o pedido disser que a melhoria já foi testada. Valores numéricos vão como texto. Em analisar.causas use só as categorias metodo, mao, maquina, material, medida e meio, dê a frequência de cada causa e escreva os 5 porquês das principais. Em melhorar.solucoes o campo "causa" é o id de uma causa; impacto e esforco vão de 1 a 5. Em melhorar.acoes o campo "solucao" é o id de uma solução. Em "fase" ponha a fase atual (define, measure, analyze, improve ou control). Em portoes, as fases antes da atual ficam todas true, a fase atual só com o que o pedido indicar como feito, e as fases depois da atual ficam todas false. Fases depois da atual podem ter ideias, mas não marque soluções como escolhidas nem ações como feitas antes da fase Melhorar.',
  },

  montar(ctx) {
    estiloLista(ctx.root); estilo('dmaic', ESTILO);
    let vista = 'geral', abertos = new Set(), vivos = [];
    const e = () => ctx.estado, lado = h('aside.pm-side.dm-lado'), palco = h('div.pm-content.dm-palco');
    const hist = historico(ctx, () => render()), det = painel(ctx, () => ['proj', ...ficha()]);
    ctx.root.append(h('div.pm-main', lado, palco, det.el));
    const mudou = (k) => { hist.registrar(k); atualizar(); };
    const mexeu = (k) => { hist.registrar(k); render(); };
    const anotar = (t, auto = false) => { e().registro.push({ d: hojeISO(), t, ...(auto ? { auto: true } : {}) }); };
    /** Partes que mostram números e gráficos: redesenhadas a cada tecla, sem tocar nos campos (o foco fica onde está). */
    const vivo = (fn) => { const el = h('div.dm-vivo'); vivos.push([el, fn]); encher(el, fn()); return el; };
    const atualizar = () => { vivos = vivos.filter(([el]) => el.isConnected); for (const [el, fn] of vivos) encher(el, fn()); renderLado(); det.render(); };

    // ---------------- campos
    const campo = (obj, k, ph, chave, o = {}) => {
      const i = h(`input.pm-field${o.classe || ''}`, { value: S(obj[k]), placeholder: ph, 'aria-label': o.rotulo || ph, inputMode: o.numero ? 'decimal' : null, type: o.tipo || 'text' });
      i.addEventListener('input', () => { obj[k] = i.value; o.aoMudar?.(); mudou(`${chave}:${k}`); });
      return i;
    };
    const texto = (obj, k, ph, chave, o = {}) => areaViva(obj[k], (v) => { obj[k] = v; o.aoMudar?.(); mudou(`${chave}:${k}`); }, { ph, classe: `.caixa${o.classe || ''}`, rotulo: o.rotulo || ph });
    /** Texto de uma linha de tabela que quebra em várias quando é longo. */
    const curto = (obj, k, ph, chave) => areaViva(obj[k], (v) => { obj[k] = v.replace(/\n/g, ' '); mudou(`${chave}:${k}`); }, { ph, classe: '.caixa.dm-cx' });
    const escolha = (obj, k, opcoes, chave, o = {}) => {
      const s = h('select.pm-field', { 'aria-label': o.rotulo || k, onchange: () => { obj[k] = o.numero ? Number(s.value) : s.value; (o.render ? mexeu : mudou)(`${chave}:${k}`); } }, opcoes.map(([v, l]) => h('option', { value: String(v) }, l)));
      s.value = String(obj[k]);
      return s;
    };
    const cartao = (titulo, sub, ...filhos) => h('section.pm-card.dm-card', h('h3', titulo, sub ? h('small', sub) : null), ...filhos);
    const tirar = (lista, item, rotulo) => ib('x', rotulo, () => { lista.splice(lista.indexOf(item), 1); mexeu(); }, '.dm-tirar');
    const novaLinha = (rotulo, fn) => h('button.pm-add', { onclick: () => { fn(); mexeu(); setTimeout(() => palco.querySelector('.dm-nova input, .dm-nova textarea')?.focus(), 30); } }, `+ ${rotulo}`);
    let novoId_ = null;
    const linha = (item, ...filhos) => h(`div.dm-lin${item.id === novoId_ ? '.dm-nova' : ''}`, { 'data-id': item.id }, ...filhos);
    const criar = (lista, item) => { lista.push(item); novoId_ = item.id; return item; };

    // ---------------- fases
    function ir(v) { vista = v; render(); palco.scrollTop = 0; }
    function avancar() {
      const f = e().fase;
      if (f === 'concluido') return;
      const i = idx(f), prox = FASES[i + 1]?.k || 'concluido', falta = 4 - portao(e(), f);
      e().fase = prox; anotar(prox === 'concluido' ? 'Projeto concluído' : `Passou para ${FASE[prox].nome}`, true); mexeu();
      if (vista === f && prox !== 'concluido') ir(prox);
      if (falta) aviso(ctx.root, `${FASE[f].nome} ficou com ${plural(falta, 'pergunta', 'perguntas')} do portão em aberto`, 'Desfazer', hist.desfazer);
    }
    function situar(s) { if (s === e().fase) return; anotar(s === 'concluido' ? 'Projeto concluído' : `Voltou para ${FASE[s]?.nome || s}`, true); e().fase = s; mexeu(); }
    const rotuloAvancar = () => (e().fase === 'concluido' ? null : e().fase === 'control' ? 'Concluir projeto' : `Avançar para ${FASE[FASES[idx(e().fase) + 1].k].nome}`);

    function faixa() {
      return h('nav.dm-faixa', h(`button.dm-gbtn${vista === 'geral' ? '.sel' : ''}`, { title: 'Visão geral', 'aria-label': 'Visão geral', onclick: () => ir('geral'), html: ico('<rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/>') }), FASES.map((f) => {
        const st = estadoFase(e(), f.k), n = portao(e(), f.k);
        return h(`button.dm-etapa.${st}${vista === f.k ? '.sel' : ''}`, { style: { '--c': f.cor }, onclick: () => ir(f.k), title: f.sub },
          h('span.dm-letra', st === 'feita' ? h('span', { html: ico(IC.certo) }) : f.l), h('div', h('b', f.nome), h('small', st === 'feita' ? 'Concluída' : st === 'atual' ? `Em andamento · ${n}/4` : `${n}/4 no portão`)));
      }));
    }
    function renderLado() {
      const y = lado.scrollTop;
      encher(lado, h('div.pm-side-head', 'Projeto'),
        h(`div.pm-side-item${vista === 'geral' ? '.sel' : ''}`, { onclick: () => ir('geral') }, h('span', { html: ico('<rect x="3" y="3" width="6" height="6" rx="1.5"/><rect x="11" y="3" width="6" height="6" rx="1.5"/><rect x="3" y="11" width="6" height="6" rx="1.5"/><rect x="11" y="11" width="6" height="6" rx="1.5"/>') }), 'Visão geral'),
        h('div.pm-side-head', 'Fases'),
        FASES.map((f) => { const st = estadoFase(e(), f.k); return h(`div.pm-side-item.dm-lfase.${st}${vista === f.k ? '.sel' : ''}`, { style: { '--c': f.cor }, onclick: () => ir(f.k) }, h('i', st === 'feita' ? h('span', { html: ico(IC.certo) }) : f.l), h('div', h('span', f.nome), h('small', f.sub)), h('span.pm-count', `${portao(e(), f.k)}/4`)); }),
        h('div.pm-side-head', 'Andamento'), h('div.dm-lprog', barra(((FASES.filter((f) => estadoFase(e(), f.k) === 'feita').length) / 5) * 100, '#248a3d'), h('small', e().fase === 'concluido' ? 'Projeto concluído' : `Fase atual: ${FASE[e().fase].nome}`)));
      lado.scrollTop = y;
    }

    function cabecalho() {
      const t = areaViva(e().titulo, (v) => { e().titulo = v.replace(/\n/g, ' '); if (!ctx.arquivo) ctx.titulo(e().titulo.trim() || 'Projeto DMAIC'); mudou('titulo'); }, { ph: 'Nome do projeto de melhoria', classe: '.dm-titulo' });
      const ini = dataOk(e().inicio), r = rotuloAvancar();
      return h('header.dm-cab', h('div', t, h('div.dm-meta', situacao(e().fase, SIT, situar), e().lider.trim() ? h('span', avatar(e().lider), e().lider) : h('button', { onclick: () => { det.abrir(true); det.el.querySelector('.pjx-campo input')?.focus(); } }, 'Definir líder'), e().patrocinador.trim() ? h('span', `Patrocinador: ${e().patrocinador}`) : null, ini ? h('span', `Desde ${dataBR(ini)}`) : null)),
        r ? h('button.btn.primary', { onclick: avancar }, r) : null);
    }
    function portaoCard(k) {
      const f = FASE[k], st = estadoFase(e(), k), n = portao(e(), k);
      return h('section.pm-card.dm-card.dm-portao', { style: { '--c': f.cor } }, h('h3', `Portão de ${f.nome}`, h('small', 'O que precisa estar respondido antes de seguir')),
        h('div.dm-perg', PORTOES[k].map((p, i) => h(`label.dm-pq${e().portoes[k][i] ? '.ok' : ''}`, marca(e().portoes[k][i], () => { e().portoes[k][i] = !e().portoes[k][i]; mexeu(); }, f.cor), h('span', p)))),
        h('footer', barra((n / 4) * 100, f.cor), h('small', `${n} de 4`), st === 'atual' ? h('button.btn.primary', { onclick: avancar }, rotuloAvancar()) : h('small.dm-st', st === 'feita' ? 'Fase concluída' : 'Fase ainda não começou')));
    }
    const stat = (rot, val, sub, cor) => h('div.pm-stat.dm-stat', h('small', rot), h('b', { style: cor ? { color: cor } : null }, val), sub ? h('span', sub) : null);
    function numeros() {
      const u = e().medir.unidade, b = baseDe(e()), a = atualDe(e()), m = metaDe(e()), g = melhoria(e()), ok = metaBatida(e());
      return h('div.pm-grid.c4.dm-nums', stat('Linha de base', fmt(b, u), num(e().medir.base) == null && b != null ? 'média das medições antes' : 'antes da melhoria'),
        stat('Depois', fmt(a, u), a == null ? 'sem medições depois' : `média de ${plural(valores(e(), 'depois').length, 'medição', 'medições')}`), stat('Meta', fmt(m, u), e().medir.sentido === 'menor' ? 'quanto menor, melhor' : 'quanto maior, melhor'),
        stat('Melhoria', g == null ? '—' : `${g > 0 ? '+' : ''}${fmt(g)}%`, ok == null ? 'aparece com as medições depois' : ok ? 'meta alcançada' : 'meta ainda não alcançada', ok ? '#248a3d' : g != null && g < 0 ? '#ff3b30' : null));
    }
    const legenda = () => h('div.dm-leg', Object.values(ETAPAS).map(([l, c]) => h('span', ponto(c), l)), h('span', h('i.dm-tr', { style: { '--c': '#8e8e93' } }), 'Linha de base'), h('span', h('i.dm-tr', { style: { '--c': '#ff9500' } }), 'Meta'));

    // ---------------- visão geral
    function vGeral() {
      const d = e().define, a = e().analisar, i = e().melhorar, feitas = i.acoes.filter((x) => x.feito).length, raiz = a.causas.filter((x) => x.confirmada && x.texto.trim()), esc = i.solucoes.filter((x) => x.escolhida && x.texto.trim());
      const abrir = (k, r = 'Abrir') => h('button.dm-ver', { onclick: () => ir(k) }, `${r} ${FASE[k].nome}`, h('span', { html: ico(IC.dir) }));
      const resumoTexto = (t, k) => (t.trim() ? h('p.dm-p', t) : h('p.dm-vazio', 'Ainda não preenchido. ', abrir(k, 'Ir para')));
      return [cabecalho(), faixa(), vivo(numeros),
        cartao(e().medir.indicador.trim() || 'Indicador do projeto', e().medir.indicador.trim() ? e().medir.unidade : 'defina em Medir', vivo(() => h('div', { html: grafico(e()) })), legenda()),
        h('div.pm-grid.c2', cartao('Problema', null, resumoTexto(d.problema, 'define'), abrir('define')), cartao('Meta', null, resumoTexto(d.meta, 'define'), abrir('define')),
          cartao('Causas raiz confirmadas', plural(raiz.length, 'causa', 'causas'), raiz.length ? h('ul.dm-lista', raiz.map((x) => h('li', h('span.pm-chip', { style: { '--c': CAT[x.cat].c } }, CAT[x.cat].n), x.texto))) : h('p.dm-vazio', 'Nenhuma confirmada ainda.'), abrir('analyze')),
          cartao('Soluções escolhidas', plural(esc.length, 'solução', 'soluções'), esc.length ? h('ul.dm-lista', esc.map((x) => h('li', x.texto))) : h('p.dm-vazio', 'Nenhuma escolhida ainda.'), abrir('improve')),
          cartao('Plano de ação', i.acoes.length ? `${feitas} de ${i.acoes.length} feitas` : null, i.acoes.length ? [barra((feitas / i.acoes.length) * 100, '#af52de'), h('ul.dm-lista', i.acoes.filter((x) => !x.feito && x.oque.trim()).slice(0, 4).map((x) => h('li', x.oque, h('small', [x.quem, x.quando ? dataBR(x.quando) : ''].filter(Boolean).join(' · ')))))] : h('p.dm-vazio', 'Sem ações ainda.'), abrir('improve')),
          cartao('Controle', plural(e().controlar.plano.length, 'item', 'itens'), e().controlar.plano.length ? h('ul.dm-lista', e().controlar.plano.map((x) => h('li', x.item || x.como, h('small', [x.freq, x.quem].filter(Boolean).join(' · '))))) : h('p.dm-vazio', 'O plano de controle entra na última fase.'), abrir('control')))];
    }

    // ---------------- Definir
    function vDefinir() {
      const d = e().define, k = 'def';
      return [cabecalho(), faixa(), h('p.dm-intro', 'Termo de abertura: deixe claro qual é o problema, o que se quer alcançar e quem participa.'),
        h('div.pm-grid.c2', cartao('Problema', 'O que acontece, onde, desde quando e quanto', texto(d, 'problema', 'Ex.: Em outubro a espera média chegou a 42 minutos nas manhãs; em junho eram 25.', k)),
          cartao('Meta', 'Mensurável e com prazo', texto(d, 'meta', 'Ex.: Reduzir a espera média de 42 para 25 minutos até 31/03.', k))),
        h('div.pm-grid.c2', cartao('Dentro do escopo', null, texto(d, 'dentro', 'Etapas, locais e públicos que o projeto cobre', k)), cartao('Fora do escopo', null, texto(d, 'fora', 'O que o projeto não vai tratar', k))),
        cartao('Benefício esperado', 'Para o cliente e para a organização', texto(d, 'beneficio', 'Ex.: menos reclamações, menos retrabalho, economia de horas', k)),
        cartao('Voz do cliente', 'Do que o cliente diz ao requisito crítico (CTQ)', h('div.dm-tab.dm-voc', h('div.dm-th', h('span', 'O que o cliente diz'), h('span', 'Requisito crítico, que dá para medir'), h('span')),
          d.vozes.map((x) => linha(x, curto(x, 'voz', '“O que o cliente fala”', x.id), curto(x, 'ctq', 'Ex.: espera até 25 minutos', x.id), tirar(d.vozes, x, 'Apagar linha')))), novaLinha('Voz do cliente', () => criar(d.vozes, voz()))),
        cartao('Equipe', null, h('div.dm-tab.dm-eq', d.equipe.map((x) => linha(x, h('span.dm-av', avatar(x.nome)), campo(x, 'nome', 'Nome', x.id), escolha(x, 'papel', PAPEIS.map((p) => [p, p]), x.id), tirar(d.equipe, x, 'Tirar da equipe')))), novaLinha('Pessoa', () => criar(d.equipe, pessoa()))),
        cartao('SIPOC', 'Visão do processo de ponta a ponta, um item por linha', h('div.dm-sipoc', [['fornecedores', 'Fornecedores'], ['entradas', 'Entradas'], ['processo', 'Processo'], ['saidas', 'Saídas'], ['clientes', 'Clientes']].map(([c, l]) => h('div', h('b', l[0], h('span', l.slice(1))), texto(d.sipoc, c, l, 'sipoc'))))),
        portaoCard('define')];
    }

    // ---------------- Medir
    function colar(ev) {
      const t = ev.clipboardData?.getData('text/plain') || '';
      if (!/\n|\t/.test(t.trim())) return;
      const linhas = lerCelulas(t).filter((l) => l.some(Boolean)), novas = [];
      for (const l of linhas) {
        const [a, b, c] = l, data = dataOk(a), valor = data ? b : a;
        if (num(valor) == null) continue;
        novas.push(medicao({ data: data || '', valor: S(valor), obs: S(data ? c : b), etapa: e().fase === 'control' ? 'depois' : 'antes' }));
      }
      if (!novas.length) return;
      ev.preventDefault();
      e().medir.medicoes = e().medir.medicoes.filter((m) => S(m.valor).trim() || S(m.obs).trim()).concat(novas); mexeu();
      aviso(ctx.root, `${plural(novas.length, 'medição colada', 'medições coladas')}`, 'Desfazer', hist.desfazer);
    }
    function tabelaMedicoes() {
      const m = e().medir;
      const t = h('div.dm-tab.dm-med', h('div.dm-th', h('span', 'Data'), h('span', `Valor${m.unidade ? ` (${m.unidade})` : ''}`), h('span', 'Etapa'), h('span', 'Observação'), h('span')),
        m.medicoes.map((x) => linha(x, campo(x, 'data', 'Data', x.id, { tipo: 'date' }), campo(x, 'valor', '0', x.id, { numero: true, classe: '.dm-num' }), segmentos(Object.entries(ETAPAS).map(([k, [l]]) => [k, l]), x.etapa, (v) => { x.etapa = v; mexeu(); }), campo(x, 'obs', 'Opcional', x.id), tirar(m.medicoes, x, 'Apagar medição'))));
      t.addEventListener('paste', colar);
      return t;
    }
    function estatisticas() {
      const u = e().medir.unidade, linhaDe = (et) => { const v = valores(e(), et); return [ETAPAS[et][0], v.length, fmt(media(v), u), fmt(v.length ? Math.min(...v) : null, u), fmt(v.length ? Math.max(...v) : null, u), fmt(desvio(v), u)]; };
      return h('table.dm-est', h('thead', h('tr', ['', 'Medições', 'Média', 'Mínimo', 'Máximo', 'Desvio padrão'].map((x) => h('th', x)))), h('tbody', ['antes', 'depois'].map((et) => h('tr', linhaDe(et).map((x, i) => (i ? h('td', String(x)) : h('td', ponto(ETAPAS[et][1]), x)))))));
    }
    function vMedir() {
      const m = e().medir, k = 'med', bc = baseCalc(e());
      return [cabecalho(), faixa(), h('p.dm-intro', 'Defina como o problema é medido e levante a situação atual. A linha de base é o ponto de partida para provar a melhoria.'),
        cartao('Indicador', 'O número que mostra o problema', h('div.dm-ind',
          h('label.dm-f.dm-f2', h('span', 'Nome do indicador'), campo(m, 'indicador', 'Ex.: Espera média na fila', k)), h('label.dm-f', h('span', 'Unidade'), campo(m, 'unidade', 'min, %, dias…', k)),
          h('label.dm-f', h('span', 'Sentido'), segmentos([['menor', 'Menor ↓'], ['maior', 'Maior ↑']], m.sentido, (v) => { m.sentido = v; mexeu(); })),
          h('label.dm-f', h('span', 'Linha de base'), campo(m, 'base', bc != null ? `Calculada: ${fmt(bc)}` : 'Valor de partida', k, { numero: true })), h('label.dm-f', h('span', 'Meta'), campo(m, 'meta', 'Valor a alcançar', k, { numero: true }))),
          h('p.dm-dica', 'Deixe a linha de base em branco para usar a média das medições “antes”.')),
        cartao('Plano de coleta', 'O quê, como, onde, quem e com que frequência', texto(m, 'coleta', 'Ex.: hora da senha e da entrega, pelo sistema de senhas, todas as manhãs, conferido por Bruno às sextas.', k)),
        cartao('Gráfico de acompanhamento', null, vivo(() => h('div', { html: grafico(e()) })), legenda(), vivo(estatisticas)),
        cartao('Medições', 'Cole colunas do Excel: data, valor e observação', tabelaMedicoes(), h('div.dm-acoes', novaLinha('Medição', () => criar(m.medicoes, medicao({ etapa: e().fase === 'control' ? 'depois' : 'antes' }))))),
        portaoCard('measure')];
    }

    // ---------------- Analisar
    function linhaCausa(x) {
      const a = e().analisar, aberto = abertos.has(x.id), feitos = x.porques.filter((p) => p.trim()).length;
      return h(`div.dm-causa${x.confirmada ? '.ok' : ''}${x.id === novoId_ ? '.dm-nova' : ''}`, { 'data-id': x.id },
        h('div.dm-clin', marca(x.confirmada, () => { x.confirmada = !x.confirmada; mexeu(); }, '#ff9500'), curto(x, 'texto', 'Causa possível', x.id), campo(x, 'freq', 'Freq.', x.id, { numero: true, classe: '.dm-freq', rotulo: 'Frequência' }),
          h(`button.dm-pq5${aberto ? '.on' : ''}`, { title: '5 porquês e evidência', onclick: () => { if (aberto) abertos.delete(x.id); else abertos.add(x.id); render(); } }, feitos ? `${feitos}/5` : '5×?'), tirar(a.causas, x, 'Apagar causa')),
        aberto ? h('div.dm-porques', x.porques.map((_, i) => h('label', h('span', `${i + 1}º porquê`), curto(x.porques, i, i ? 'Por que isso acontece?' : 'Por que o problema acontece?', `pq:${x.id}`))),
          h('label', h('span', 'Evidência'), curto(x, 'evidencia', 'Que dado confirma (ou descarta) esta causa?', x.id))) : null);
    }
    function vAnalisar() {
      const a = e().analisar;
      return [cabecalho(), faixa(), h('p.dm-intro', 'Levante as causas possíveis com a equipe (6M), aprofunde com os 5 porquês, priorize pela frequência e confirme com dados. Marque a bolinha das causas confirmadas.'),
        cartao('Causas por categoria (6M)', 'Diagrama de Ishikawa em lista', h('div.dm-6m', CATS.map(([c, n, cor]) => h('div.dm-cat', { style: { '--c': cor } }, h('header', ponto(cor), h('b', n), h('span', String(a.causas.filter((x) => x.cat === c).length))),
          a.causas.filter((x) => x.cat === c).map(linhaCausa), h('button.pm-add', { onclick: () => { criar(a.causas, causa({ cat: c })); mexeu(); setTimeout(() => palco.querySelector('.dm-nova textarea')?.focus(), 30); } }, '+ Causa'))))),
        cartao('Pareto', 'As poucas causas que explicam a maior parte das ocorrências', vivo(() => h('div', { html: pareto(e()) }))),
        cartao('Conclusão', 'Quais são as causas raiz e o que as confirma', texto(a, 'conclusao', 'Ex.: Duas causas explicam 62% das ocorrências e foram confirmadas pela cronometragem…', 'ana')),
        portaoCard('analyze')];
    }

    // ---------------- Melhorar
    function vMelhorar() {
      const i = e().melhorar, causas = e().analisar.causas.filter((x) => x.texto.trim()), op = [['', 'Sem causa ligada'], ...[...causas].sort((a, b) => b.confirmada - a.confirmada).map((x) => [x.id, `${x.confirmada ? '● ' : ''}${corte(x.texto, 48)}`])], n5 = [1, 2, 3, 4, 5].map((n) => [n, String(n)]);
      const solOp = [['', 'Nenhuma'], ...i.solucoes.filter((x) => x.texto.trim()).map((x) => [x.id, `${i.solucoes.indexOf(x) + 1}. ${corte(x.texto, 40)}`])], feitas = i.acoes.filter((x) => x.feito).length;
      const trazer = () => {
        const ja = new Set(i.acoes.map((x) => x.solucao)), novas = i.solucoes.filter((x) => x.escolhida && x.texto.trim() && !ja.has(x.id));
        if (!novas.length) return aviso(ctx.root, 'Todas as soluções escolhidas já têm ação');
        for (const s of novas) i.acoes.push(acao({ oque: s.texto, solucao: s.id }));
        mexeu(); aviso(ctx.root, `${plural(novas.length, 'ação criada', 'ações criadas')}`, 'Desfazer', hist.desfazer);
      };
      return [cabecalho(), faixa(), h('p.dm-intro', 'Proponha soluções para as causas confirmadas, compare impacto e esforço, teste em piloto e planeje a implantação.'),
        h('div.dm-dupla', cartao('Soluções', 'Marque as escolhidas', h('div.dm-tab.dm-sol', h('div.dm-th', h('span', '#'), h('span'), h('span', 'Solução'), h('span', 'Causa que ataca'), h('span', 'Impacto'), h('span', 'Esforço'), h('span')),
          i.solucoes.map((x, n) => linha(x, h('b.dm-n', String(n + 1)), marca(x.escolhida, () => { x.escolhida = !x.escolhida; mexeu(); }, '#af52de'), curto(x, 'texto', 'O que fazer', x.id), escolha(x, 'causa', op, x.id), escolha(x, 'impacto', n5, x.id, { numero: true, render: true, rotulo: 'Impacto' }), escolha(x, 'esforco', n5, x.id, { numero: true, render: true, rotulo: 'Esforço' }), tirar(i.solucoes, x, 'Apagar solução')))),
          novaLinha('Solução', () => criar(i.solucoes, solucao()))),
          cartao('Impacto × esforço', null, vivo(() => h('div.dm-mz', { html: matriz(e()) })))),
        cartao('Plano de ação', i.acoes.length ? `${feitas} de ${i.acoes.length} feitas` : 'Quem faz o quê e até quando', i.acoes.length ? barra((feitas / i.acoes.length) * 100, '#af52de') : null,
          h('div.dm-tab.dm-acao', h('div.dm-th', h('span'), h('span', 'O que fazer'), h('span', 'Responsável'), h('span', 'Prazo'), h('span', 'Solução'), h('span')),
            i.acoes.map((x) => linha(x, marca(x.feito, () => { x.feito = !x.feito; if (x.feito) anotar(`Ação feita: ${x.oque}`, true); mexeu(); }, '#34c759'), curto(x, 'oque', 'Ação', x.id), campo(x, 'quem', 'Quem', x.id), campo(x, 'quando', 'Prazo', x.id, { tipo: 'date' }), escolha(x, 'solucao', solOp, x.id), tirar(i.acoes, x, 'Apagar ação')))),
          h('div.dm-acoes', novaLinha('Ação', () => criar(i.acoes, acao())), h('button.pm-add', { onclick: trazer }, '+ Ações das soluções escolhidas'))),
        cartao('Piloto', 'Como foi o teste e que resultado deu', texto(i, 'piloto', 'Ex.: testado por duas semanas às segundas; a espera caiu de 42 para 30 minutos.', 'mel')),
        portaoCard('improve')];
    }

    // ---------------- Controlar
    function vControlar() {
      const c = e().controlar, m = e().medir, rapida = { data: hojeISO(), valor: '' };
      const add = () => { if (num(rapida.valor) == null) return palco.querySelector('.dm-rapida .dm-num')?.focus(); m.medicoes.push(medicao({ data: rapida.data, valor: rapida.valor, etapa: 'depois' })); mexeu(); setTimeout(() => palco.querySelector('.dm-rapida .dm-num')?.focus(), 30); };
      const v = campo(rapida, 'valor', `Valor${m.unidade ? ` (${m.unidade})` : ''}`, 'rap', { numero: true, classe: '.dm-num' });
      v.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') add(); });
      return [cabecalho(), faixa(), h('p.dm-intro', 'Prove o resultado com as medições depois da mudança, transforme a melhoria em padrão e defina como ela será acompanhada.'),
        vivo(numeros),
        cartao('Antes e depois', m.indicador || null, vivo(() => h('div', { html: grafico(e()) })), legenda(),
          h('div.dm-rapida', h('span', 'Nova medição depois:'), campo(rapida, 'data', 'Data', 'rap', { tipo: 'date' }), v, h('button.btn', { onclick: add }, 'Adicionar'), h('button.dm-ver', { onclick: () => ir('measure') }, 'Todas as medições', h('span', { html: ico(IC.dir) })))),
        cartao('Plano de controle', 'Como o resultado será mantido', h('div.dm-rol', h('div.dm-tab.dm-ctl', h('div.dm-th', ['Item controlado', 'Como medir', 'Frequência', 'Responsável', 'Limite aceitável', 'Reação a desvio', ''].map((x) => h('span', x))),
          c.plano.map((x) => linha(x, curto(x, 'item', 'Indicador ou etapa', x.id), curto(x, 'como', 'Fonte, cálculo', x.id), campo(x, 'freq', 'Semanal…', x.id), campo(x, 'quem', 'Quem', x.id), campo(x, 'limite', 'Ex.: até 25 min', x.id), curto(x, 'reacao', 'O que fazer se sair do limite', x.id), tirar(c.plano, x, 'Apagar item'))))),
          novaLinha('Item de controle', () => criar(c.plano, controle({ item: c.plano.length ? '' : m.indicador, limite: c.plano.length || !m.meta ? '' : `${e().medir.sentido === 'menor' ? 'Até' : 'Pelo menos'} ${m.meta}${m.unidade ? ` ${m.unidade}` : ''}` })))),
        h('div.pm-grid.c3', cartao('Padronização', 'Documentos, rotinas e treinamentos', texto(c, 'padrao', 'Ex.: POP da triagem revisado, equipe treinada em 12/03', 'ctl')), cartao('Ganho obtido', 'Em números, se possível', texto(c, 'ganho', 'Ex.: 17 minutos a menos por paciente; 15 reclamações a menos por mês', 'ctl')), cartao('Lições aprendidas', null, texto(c, 'licoes', 'O que repetir e o que evitar no próximo projeto', 'ctl'))),
        portaoCard('control')];
    }

    // ---------------- painel Detalhes
    function ficha() {
      const p = e(), nomes = [...new Set(p.define.equipe.map((x) => x.nome.trim()).filter(Boolean))], reg = [...p.registro], nota = h('input.pm-field', { placeholder: 'Anotar andamento…' });
      nota.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && nota.value.trim()) { anotar(nota.value.trim()); mexeu(); det.el.querySelector('.dm-nota input')?.focus(); } });
      const pat = h('input.pm-field', { value: p.patrocinador, placeholder: 'Quem aprova e apoia' });
      pat.addEventListener('input', () => { p.patrocinador = pat.value; hist.registrar('pat'); det.quieto(render); });
      return [topoDetalhes('Projeto', () => det.abrir(false)), areaAuto(p.titulo, (v) => { p.titulo = v.replace(/\n/g, ' '); hist.registrar('titulo'); det.quieto(render); }, { ph: 'Nome do projeto', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }),
        group('Líder', campoPessoa(p.lider, nomes, (v) => { p.lider = v; hist.registrar('lider'); det.quieto(render); })), group('Patrocinador', pat),
        group('Início', botaoData(dataOk(p.inicio), (v) => { p.inicio = v; mexeu(); }, { ph: 'Sem data', feito: true })),
        group('Prazo de cada fase', FASES.map((f) => h('div.dm-lprazo', h('i', { style: { background: f.cor } }, f.l), h('span', f.nome), botaoData(dataOk(p.prazos[f.k]), (v) => { if (v) p.prazos[f.k] = v; else delete p.prazos[f.k]; mexeu(); }, { feito: estadoFase(p, f.k) === 'feita' })))),
        group('Registro', h('div.dm-nota', nota), reg.length ? h('div.dm-reg', [...reg].reverse().map((r) => h(`div${r.auto ? '.auto' : ''}`, h('small', dataBR(r.d)), h('span', r.t), r.auto ? null : ib('x', 'Apagar anotação', () => { p.registro.splice(p.registro.indexOf(r), 1); mexeu(); }, '.pjx-some')))) : null)];
    }

    // ---------------- desenho
    const VISTAS = { geral: vGeral, define: vDefinir, measure: vMedir, analyze: vAnalisar, improve: vMelhorar, control: vControlar };
    function render() {
      if (hist.novo()) { abertos = new Set(); vista = cheio(e()) ? 'geral' : 'define'; }
      const y = palco.scrollTop, foco = document.activeElement && palco.contains(document.activeElement) ? document.activeElement.closest('[data-id]')?.dataset.id : null;
      vivos = [];
      encher(palco, h('div.dm-folha', VISTAS[vista]()));
      novoId_ = null;
      palco.scrollTop = y; renderLado(); det.render();
      if (foco) palco.querySelector(`[data-id="${foco}"] :is(input, textarea)`)?.focus({ preventScroll: true });
    }
    teclas(ctx, hist, (ev, digitando) => {
      if (digitando || ev.metaKey || ev.ctrlKey) return;
      const n = /^Digit([0-5])$/.exec(ev.code)?.[1];
      if (ev.altKey && n != null) { ev.preventDefault(); ir(+n ? FASES[n - 1].k : 'geral'); }
    });

    // ---------------- impressão e exportação
    function relatorio() {
      const p = e(), d = p.define, m = p.medir, a = p.analisar, i = p.melhorar, c = p.controlar, u = m.unidade, q = (t) => `<div class="q">${escHTML(t) || '<span class="v">—</span>'}</div>`;
      const tab = (cab, linhas) => (linhas.length ? `<table><thead><tr>${cab.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${linhas.map((l) => `<tr>${l.map((x) => `<td class="q">${escHTML(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="v">Nada registrado.</p>');
      const sec = (f, corpo) => `<section style="--c:${f.cor}"><h2><span>${f.l}</span>${f.nome}</h2>${corpo}<div class="pt">${PORTOES[f.k].map((x, j) => `<span class="${p.portoes[f.k][j] ? 'ok' : ''}">${p.portoes[f.k][j] ? '☑' : '☐'} ${escHTML(x)}</span>`).join('')}</div></section>`;
      const sol = (id) => i.solucoes.findIndex((x) => x.id === id);
      const corpo = `<table class="res"><tr><td><small>Líder</small>${escHTML(p.lider) || '—'}</td><td><small>Patrocinador</small>${escHTML(p.patrocinador) || '—'}</td><td><small>Início</small>${p.inicio ? dataBR(p.inicio) : '—'}</td><td><small>Situação</small>${SIT[p.fase][0]}</td></tr>
        <tr><td><small>Linha de base</small>${fmt(baseDe(p), u)}</td><td><small>Depois</small>${fmt(atualDe(p), u)}</td><td><small>Meta</small>${fmt(metaDe(p), u)}</td><td><small>Melhoria</small>${melhoria(p) == null ? '—' : `${fmt(melhoria(p))}%`}</td></tr></table>
        ${sec(FASE.define, `<div class="g2"><div><h3>Problema</h3>${q(d.problema)}</div><div><h3>Meta</h3>${q(d.meta)}</div><div><h3>Dentro do escopo</h3>${q(d.dentro)}</div><div><h3>Fora do escopo</h3>${q(d.fora)}</div></div><h3>Benefício esperado</h3>${q(d.beneficio)}
          <h3>Voz do cliente</h3>${tab(['O que o cliente diz', 'Requisito crítico (CTQ)'], d.vozes.filter((x) => x.voz || x.ctq).map((x) => [x.voz, x.ctq]))}<h3>Equipe</h3>${tab(['Nome', 'Papel'], d.equipe.filter((x) => x.nome).map((x) => [x.nome, x.papel]))}
          <h3>SIPOC</h3>${tab(['Fornecedores', 'Entradas', 'Processo', 'Saídas', 'Clientes'], [[d.sipoc.fornecedores, d.sipoc.entradas, d.sipoc.processo, d.sipoc.saidas, d.sipoc.clientes]])}`)}
        ${sec(FASE.measure, `<table class="res"><tr><td><small>Indicador</small>${escHTML(m.indicador) || '—'}</td><td><small>Unidade</small>${escHTML(u) || '—'}</td><td><small>Sentido</small>${m.sentido === 'menor' ? 'Menor é melhor' : 'Maior é melhor'}</td></tr></table><h3>Plano de coleta</h3>${q(m.coleta)}
          <div class="graf">${grafico(p, { imp: true })}</div><h3>Medições</h3>${tab(['Data', `Valor${u ? ` (${u})` : ''}`, 'Etapa', 'Observação'], ordenadas(p).map((x) => [x.data ? dataBR(x.data) : '', fmt(x.v), ETAPAS[x.etapa][0], x.obs]))}`)}
        ${sec(FASE.analyze, `<h3>Causas (6M)</h3>${tab(['Categoria', 'Causa', 'Freq.', 'Confirmada', '5 porquês', 'Evidência'], a.causas.filter((x) => x.texto).map((x) => [CAT[x.cat].n, x.texto, x.freq, x.confirmada ? 'Sim' : 'Não', x.porques.filter(Boolean).map((t, j) => `${j + 1}. ${t}`).join('\n'), x.evidencia]))}
          <div class="graf">${pareto(p, { imp: true })}</div><h3>Conclusão</h3>${q(a.conclusao)}`)}
        ${sec(FASE.improve, `<h3>Soluções</h3><div class="mz"><div>${tab(['#', 'Solução', 'Causa', 'Impacto', 'Esforço', 'Escolhida'], i.solucoes.filter((x) => x.texto).map((x) => [String(sol(x.id) + 1), x.texto, a.causas.find((y) => y.id === x.causa)?.texto || '', String(x.impacto), String(x.esforco), x.escolhida ? 'Sim' : 'Não']))}</div>${matriz(p, { imp: true, t: 230 })}</div>
          <h3>Plano de ação</h3>${tab(['Ação', 'Responsável', 'Prazo', 'Feita'], i.acoes.filter((x) => x.oque).map((x) => [x.oque, x.quem, x.quando ? dataBR(x.quando) : '', x.feito ? 'Sim' : 'Não']))}<h3>Piloto</h3>${q(i.piloto)}`)}
        ${sec(FASE.control, `<h3>Plano de controle</h3>${tab(['Item', 'Como medir', 'Frequência', 'Responsável', 'Limite', 'Reação'], c.plano.filter((x) => x.item || x.como).map((x) => [x.item, x.como, x.freq, x.quem, x.limite, x.reacao]))}
          <div class="g2"><div><h3>Padronização</h3>${q(c.padrao)}</div><div><h3>Ganho obtido</h3>${q(c.ganho)}</div></div><h3>Lições aprendidas</h3>${q(c.licoes)}`)}`;
      return folha(p.titulo || nomeDoc(ctx), `Projeto DMAIC · ${hojeExtenso()}`, 'h2{font-size:13pt;margin:18px 0 6px;display:flex;align-items:center;gap:8px;border-bottom:2px solid var(--c);padding-bottom:4px}h2 span{background:var(--c);color:#fff;border-radius:5px;width:22px;height:22px;display:inline-grid;place-items:center;font-size:11pt}h3{font-size:9.5pt;margin:10px 0 3px;color:#3a3a3c}section{break-inside:auto}.g2{display:grid;grid-template-columns:1fr 1fr;gap:4px 16px}.v{color:#8e8e93}.res td{width:25%}.res small{display:block;color:#6e6e73;font-size:7.5pt}.graf{margin:8px 0;break-inside:avoid}.mz{display:grid;grid-template-columns:1fr 230px;gap:12px;align-items:start}.pt{display:grid;grid-template-columns:1fr 1fr;gap:2px 14px;margin-top:8px;font-size:8.5pt;color:#6e6e73}.pt .ok{color:#1d1d1f}', corpo);
    }
    const planilhaAcoes = () => [['Ação', 'Responsável', 'Prazo', 'Feita', 'Solução'], ...e().melhorar.acoes.filter((x) => x.oque.trim()).map((x) => [x.oque, x.quem, x.quando ? dataBR(x.quando) : '', x.feito ? 'Sim' : 'Não', e().melhorar.solucoes.find((s) => s.id === x.solucao)?.texto || ''])];
    const planilhaMed = () => [['Data', `Valor${e().medir.unidade ? ` (${e().medir.unidade})` : ''}`, 'Etapa', 'Observação'], ...ordenadas(e()).map((x) => [x.data ? dataBR(x.data) : '', x.v, ETAPAS[x.etapa][0], x.obs])];
    const planilhaCausas = () => [['Categoria', 'Causa', 'Frequência', 'Confirmada', '1º porquê', '2º porquê', '3º porquê', '4º porquê', '5º porquê', 'Evidência'], ...e().analisar.causas.filter((x) => x.texto.trim()).map((x) => [CAT[x.cat].n, x.texto, num(x.freq) ?? '', x.confirmada ? 'Sim' : 'Não', ...x.porques, x.evidencia])];

    return {
      render,
      foco: () => { if (!cheio(e())) palco.querySelector('.dm-titulo textarea')?.focus(); },
      barra: [bigBtn(IC.dir, 'Avançar', () => avancar()), det.btn],
      menus: () => ({
        Editar: menuEditar(hist),
        Projeto: [{ label: 'Visão geral', shortcut: '⌥0', checked: vista === 'geral', action: () => ir('geral') }, { sep: true },
          ...FASES.map((f, n) => ({ label: f.nome, shortcut: `⌥${n + 1}`, checked: vista === f.k, action: () => ir(f.k) })), { sep: true },
          { label: rotuloAvancar() || 'Projeto concluído', disabled: e().fase === 'concluido', action: () => avancar() },
          { label: 'Reabrir fase anterior', disabled: e().fase === 'define', action: () => situar(e().fase === 'concluido' ? 'control' : FASES[idx(e().fase) - 1].k) }],
      }),
      exportar: [{ label: 'Plano de ação (.xlsx)', action: () => baixarPlanilha(planilhaAcoes(), `${nomeDoc(ctx)} - plano de ação`, [44, 20, 12, 8, 40]) }, { label: 'Medições (.xlsx)', action: () => baixarPlanilha(planilhaMed(), `${nomeDoc(ctx)} - medições`, [12, 12, 10, 40]) }, { label: 'Causas (.xlsx)', action: () => baixarPlanilha(planilhaCausas(), `${nomeDoc(ctx)} - causas`, [14, 40, 10, 10, 30, 30, 30, 30, 30, 40]) }],
      imprimir: relatorio,
    };
  },
};

const ESTILO = `
.pm-dmaic .of-inspector { width: 268px; } .dm-lado { width: 236px; } .dm-palco { padding: 18px 24px 48px; } .dm-folha { max-width: 1120px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
.dm-lfase { align-items: flex-start; } .dm-lfase > i { width: 22px; height: 22px; border-radius: 7px; flex: none; display: grid; place-items: center; font: 800 11.5px var(--font); color: var(--c); background: color-mix(in srgb, var(--c) 15%, transparent); margin-top: 1px; } .dm-lfase.atual > i, .dm-lfase.feita > i { background: var(--c); color: #fff; } .dm-lfase > i svg { width: 13px; height: 13px; stroke-width: 2.4; } .dm-lfase > div { min-width: 0; flex: 1; } .dm-lfase > div > span { display: block; font-weight: 550; } .dm-lfase small { display: block; color: var(--text-2); font-size: 11px; line-height: 14px; } .dm-lfase.atual > div > span { color: color-mix(in srgb, var(--c) 70%, var(--text)); }
.dm-lprog { padding: 4px 8px; display: grid; gap: 5px; } .dm-lprog small { color: var(--text-2); font-size: 11.5px; }
.dm-cab { display: flex; align-items: flex-start; gap: 16px; } .dm-cab > div { flex: 1; min-width: 0; } .dm-cab .btn { height: 28px; padding: 0 14px; flex: none; margin-top: 3px; } .dm-titulo { font-size: 22px; line-height: 29px; font-weight: 700; letter-spacing: -.012em; margin-left: -6px; } .dm-titulo > textarea, .dm-titulo::after { padding: 2px 6px; }
.dm-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 5px; color: var(--text-2); font-size: 12.5px; } .dm-meta > span { display: inline-flex; align-items: center; gap: 6px; } .dm-meta .pjx-av { width: 20px; height: 20px; font-size: 8.5px; } .dm-meta > button:not(.qld-sit) { border: 0; background: none; color: var(--accent); font-size: 12.5px; padding: 0; }
.dm-faixa { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; } .dm-gbtn { display: none; border: 0; border-radius: 11px; background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line); color: var(--accent); place-items: center; } .dm-gbtn svg { width: 18px; height: 18px; } .dm-gbtn.sel { box-shadow: 0 0 0 2px var(--accent); } .dm-etapa { display: flex; align-items: center; gap: 9px; text-align: left; border: 0; border-radius: 11px; padding: 9px 11px; background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line); color: var(--text); min-width: 0; position: relative; }
.dm-etapa:hover { box-shadow: 0 0 0 .5px var(--pm-line), 0 3px 10px rgba(0, 0, 0, .08); } .dm-etapa.sel { box-shadow: 0 0 0 2px var(--c); } .dm-etapa > div { min-width: 0; } .dm-etapa b { display: block; font-size: 13px; font-weight: 650; } .dm-etapa small { display: block; font-size: 11px; color: var(--text-2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dm-letra { width: 30px; height: 30px; border-radius: 9px; flex: none; display: grid; place-items: center; font: 800 15px var(--font); color: var(--c); background: color-mix(in srgb, var(--c) 14%, transparent); } .dm-etapa.atual .dm-letra, .dm-etapa.feita .dm-letra { background: var(--c); color: #fff; } .dm-letra svg { width: 16px; height: 16px; stroke-width: 2.4; } .dm-etapa.atual::after { content: ''; position: absolute; left: 12px; right: 12px; bottom: 0; height: 3px; border-radius: 2px; background: var(--c); }
.dm-intro { margin: 0; color: var(--text-2); font-size: 13px; }
.dm-card h3 { justify-content: flex-start; flex-wrap: wrap; row-gap: 0; } .dm-card h3 small { font-weight: 400; color: var(--text-2); font-size: 12px; } .dm-card .qld-viva.caixa { font-size: 13px; line-height: 1.45; } .dm-card .qld-viva.caixa > textarea { min-height: 54px; }
.dm-nums .pm-stat b { font-size: 22px; } .dm-stat span { display: block; font-size: 11.5px; color: var(--text-2); margin-top: 1px; }
.dm-svg { display: block; overflow: visible; } .dm-leg { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 11.5px; color: var(--text-2); margin-top: 6px; } .dm-leg span { display: inline-flex; align-items: center; gap: 5px; } .dm-tr { width: 14px; height: 0; border-top: 2px dashed var(--c); display: inline-block; }
.dm-est { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 10px; font-variant-numeric: tabular-nums; } .dm-est th { text-align: left; font-weight: 600; color: var(--text-2); font-size: 11px; padding: 4px 6px; border-bottom: 1px solid var(--pm-line); } .dm-est td { padding: 4px 6px; border-bottom: 1px solid var(--pm-line); } .dm-est td:first-child { display: flex; align-items: center; gap: 6px; font-weight: 550; }
.dm-p { margin: 0 0 6px; white-space: pre-wrap; line-height: 1.45; } .dm-vazio { margin: 0 0 6px; color: var(--text-2); } .dm-vazio .dm-ver { display: inline-flex; }
.dm-ver { border: 0; background: none; color: var(--accent); font-size: 12.5px; padding: 0; display: inline-flex; align-items: center; gap: 1px; } .dm-ver span { display: grid; } .dm-ver svg { width: 13px; height: 13px; }
.dm-lista { margin: 0 0 8px; padding: 0; list-style: none; display: grid; gap: 6px; } .dm-lista li { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; line-height: 1.4; } .dm-lista small { color: var(--text-2); font-size: 11.5px; width: 100%; } .dm-card .pm-progress { margin: 2px 0 10px; }
.dm-tab { display: grid; gap: 4px; } .dm-th, .dm-lin { display: grid; gap: 6px; align-items: start; } .dm-lin > .pjx-marca, .dm-lin > .pm-ib, .dm-lin > .dm-n, .dm-lin > .dm-av { margin-top: 2px; } .dm-n { line-height: 22px; } .dm-cx { min-width: 0; } .qld-viva.caixa.dm-cx > textarea, .qld-viva.caixa.dm-cx::after { padding: 4px 8px; line-height: 18px; min-height: 26px; } .dm-cx > textarea { min-height: 26px !important; } .dm-th { font-size: 11px; font-weight: 600; color: var(--text-2); padding: 0 2px; } .dm-lin .pm-field { min-width: 0; } .dm-tirar { opacity: .35; } .dm-lin:hover .dm-tirar, .dm-causa:hover .dm-tirar, .dm-tirar:focus { opacity: 1; }
.dm-voc .dm-th, .dm-voc .dm-lin { grid-template-columns: 1fr 1fr 26px; } .dm-eq .dm-lin { grid-template-columns: 26px 1fr 180px 26px; } .dm-av .pjx-av { width: 24px; height: 24px; font-size: 9.5px; }
.dm-med .dm-th, .dm-med .dm-lin { grid-template-columns: 140px 110px 150px 1fr 26px; } .dm-num { text-align: right; font-variant-numeric: tabular-nums; } .dm-med .pjx-seg button, .dm-rapida .pjx-seg button { padding: 0 10px; }
.dm-sol .dm-th, .dm-sol .dm-lin { grid-template-columns: 18px 22px minmax(140px, 1fr) minmax(120px, .8fr) 62px 62px 26px; } .dm-n { text-align: center; color: #af52de; font-size: 12px; }
.dm-acao .dm-th, .dm-acao .dm-lin { grid-template-columns: 22px minmax(160px, 1.6fr) minmax(100px, .8fr) 140px minmax(110px, .8fr) 26px; }
.dm-rol { overflow-x: auto; margin: 0 -4px; padding: 0 4px 4px; } .dm-ctl { min-width: 900px; } .dm-ctl .dm-th, .dm-ctl .dm-lin { grid-template-columns: 1.1fr 1fr .7fr .8fr .8fr 1.4fr 26px; }
.dm-acoes { display: flex; flex-wrap: wrap; gap: 4px 18px; } .dm-card .pm-add { margin-top: 6px; }
.dm-ind { display: grid; grid-template-columns: 2fr 1fr 1.5fr 1fr 1fr; gap: 10px; } .dm-f { display: grid; gap: 4px; min-width: 0; } .dm-f > span { font-size: 11.5px; font-weight: 600; color: var(--text-2); } .dm-f .pjx-seg { width: 100%; } .dm-f .pjx-seg button { flex: 1; } .dm-dica { margin: 8px 0 0; color: var(--text-2); font-size: 11.5px; }
.dm-sipoc { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; } .dm-sipoc > div > b { display: block; font-size: 12px; margin-bottom: 4px; } .dm-sipoc > div > b { font-size: 15px; color: var(--accent); } .dm-sipoc > div > b span { font-size: 12px; color: var(--text); font-weight: 600; } .dm-sipoc .qld-viva.caixa > textarea { min-height: 96px; }
.dm-6m { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; } .dm-cat { border-radius: 10px; background: var(--pm-card-2); padding: 8px 9px; border-top: 3px solid var(--c); min-width: 0; } .dm-cat header { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; } .dm-cat header span { margin-left: auto; color: var(--text-2); font-size: 12px; }
.dm-causa { border-radius: 8px; } .dm-causa + .dm-causa { margin-top: 3px; } .dm-clin { display: grid; grid-template-columns: 22px 1fr 54px 40px 24px; gap: 5px; align-items: start; } .dm-clin > .pjx-marca, .dm-clin > .pm-ib { margin-top: 2px; } .dm-causa.ok .dm-clin > .dm-cx { font-weight: 600; } .dm-freq { text-align: right; padding: 0 5px; }
.dm-pq5 { border: 0; border-radius: 6px; background: var(--field-bg); color: var(--text-2); font-size: 11px; height: 24px; padding: 0; } .dm-pq5.on { background: #ff9500; color: #fff; } .dm-porques { display: grid; gap: 4px; padding: 6px 0 8px 26px; } .dm-porques label { display: grid; grid-template-columns: 64px 1fr; gap: 6px; align-items: start; } .dm-porques label > span { padding-top: 5px; } .dm-porques span { font-size: 11px; color: var(--text-2); }
.dm-dupla { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 14px; align-items: start; } .dm-mz { display: grid; place-items: center; } .dm-matriz { max-width: 100%; height: auto; }
.dm-rapida { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--pm-line); font-size: 12.5px; } .dm-rapida .pm-field { width: 140px; } .dm-rapida .btn { height: 26px; } .dm-rapida .dm-ver { margin-left: auto; }
.dm-portao { border-left: 4px solid var(--c); } .dm-perg { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; } .dm-pq { display: flex; align-items: flex-start; gap: 8px; line-height: 1.4; cursor: default; } .dm-pq .pjx-marca { flex: none; } .dm-pq.ok span { color: var(--text-2); } .dm-portao footer { display: flex; align-items: center; gap: 10px; margin-top: 12px; } .dm-portao footer .pm-progress { width: 120px; flex: none; } .dm-portao footer small { color: var(--text-2); font-size: 12px; } .dm-portao footer .btn, .dm-portao footer .dm-st { margin-left: auto; }
.dm-lprazo { display: grid; grid-template-columns: 20px 64px 1fr; align-items: center; gap: 6px; } .dm-lprazo > i { width: 20px; height: 20px; border-radius: 6px; color: #fff; font: 800 11px var(--font); display: grid; place-items: center; } .dm-lprazo > span { font-size: 12px; }
.dm-reg { display: flex; flex-direction: column; gap: 6px; } .dm-reg > div { position: relative; padding-left: 12px; border-left: 2px solid var(--accent); font-size: 12.5px; } .dm-reg .auto { border-color: var(--separator); color: var(--text-2); } .dm-reg small { display: block; color: var(--text-2); font-size: 11px; } .dm-reg .pm-ib { position: absolute; right: -4px; top: 0; }
.dm-mini { position: absolute; inset: 0; background: #f5f5f7; display: grid; align-content: center; justify-items: center; gap: 6px; padding: 10px; font-family: -apple-system, Helvetica; } .dm-mini > div { display: flex; gap: 3px; } .dm-mini span { width: 22px; height: 22px; border-radius: 6px; display: grid; place-items: center; font-size: 11px; font-weight: 800; color: var(--c); background: color-mix(in srgb, var(--c) 16%, #fff); } .dm-mini span.feita, .dm-mini span.atual { background: var(--c); color: #fff; } .dm-mini b { font-size: 9px; color: #1d1d1f; text-align: center; line-height: 1.25; } .dm-mini small { font-size: 8px; color: #8e8e93; }
@container pjx (max-width: 1050px) { .dm-dupla { grid-template-columns: 1fr; } .dm-ind { grid-template-columns: 1fr 1fr; } .dm-f2 { grid-column: 1 / -1; } }
@container pjx (max-width: 900px) { .dm-lado { display: none; } .dm-faixa { grid-template-columns: 44px repeat(5, minmax(0, 1fr)); } .dm-gbtn { display: grid; } .dm-sipoc { grid-template-columns: 1fr 1fr; } .dm-etapa small { display: none; } .dm-etapa { padding: 8px; gap: 6px; } }
@container pjx (max-width: 700px) { .dm-palco { padding: 14px 12px 60px; } .dm-cab { flex-direction: column; gap: 10px; } .dm-cab > div { width: 100%; } .dm-cab .btn { width: 100%; height: 34px; } .dm-faixa { gap: 4px; } .dm-etapa { justify-content: center; } .dm-etapa > div { display: none; } .dm-6m, .dm-perg, .dm-sipoc { grid-template-columns: 1fr; }
  .dm-med .dm-th, .dm-sol .dm-th, .dm-acao .dm-th { display: none; } .dm-med .dm-lin { grid-template-columns: 1fr 1fr 26px; } .dm-med .dm-lin > :nth-child(3), .dm-med .dm-lin > :nth-child(4) { grid-column: span 1; } .dm-sol .dm-lin { grid-template-columns: 18px 22px 1fr 26px; } .dm-sol .dm-lin > select { grid-column: 3 / 4; } .dm-acao .dm-lin { grid-template-columns: 22px 1fr 26px; } .dm-acao .dm-lin > :nth-child(n+3):not(:last-child) { grid-column: 2 / 3; } .dm-eq .dm-lin { grid-template-columns: 26px 1fr 26px; } .dm-eq .dm-lin select { grid-column: 2 / 3; } .dm-voc .dm-th { display: none; } .dm-voc .dm-lin { grid-template-columns: 1fr 26px; } .dm-voc .dm-lin > :nth-child(2) { grid-column: 1; } .dm-portao footer { flex-wrap: wrap; } .dm-portao footer .btn { width: 100%; } }
`;
