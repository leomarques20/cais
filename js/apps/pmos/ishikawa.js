// Ishikawa — diagrama de causa e efeito (espinha de peixe), editado direto no desenho.
// Arquivo .ishikawa do PMOS: { problem, categories: [{ id, name, causes: [{ id, text, subCauses: ['texto'] }] }] }.
// Só do Cais, na chave "cais": cor e categoria recolhida, causa raiz provável (nas subcausas, guardada pelo texto).
import { h } from '../../util.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, menuEm, novoId } from './kit.js';
import { group, escHTML } from '../escritorio/comum.js';
import { areaAuto, aviso, historico, menuEditar, nomeDoc, paleta, plural, topoDetalhes } from './kanban.js';
import { estiloLista, exportarTabela, folha, hojeExtenso, medida, painel } from './5w2h.js';
import { RAMOS, TEMA, contraste, corOk, diagrama, exportarDesenho, maisPerto, mistura, quebrar, svgDe, textoSVG } from './mapa-mental.js';

const CONJUNTOS = {
  '6M': ['Método', 'Máquina', 'Mão de obra', 'Material', 'Medição', 'Meio ambiente'],
  Serviços: ['Políticas', 'Procedimentos', 'Pessoas', 'Infraestrutura'],
  Atendimento: ['Pessoas', 'Processo', 'Sistemas', 'Informação', 'Estrutura', 'Demanda'],
};
const PROBLEMA = 'problema', RAIZ = '#ff3b30', INCLINA = .4;
const sub = (texto = '', x = {}) => ({ id: novoId('subIsh'), texto, ...x }), causa = (texto = '', subs = [], x = {}) => ({ id: novoId('cauIsh'), texto, subs: subs.map((s) => sub(s)), ...x }), categoria = (nome = '', causas = [], x = {}) => ({ id: novoId('catIsh'), nome, causas, ...x });
const branco = (nomes, problema = '') => () => ({ problema, categorias: nomes.map((n) => categoria(n)) });
const exemplo = () => ({
  problema: 'Atraso na entrega de medicamentos',
  categorias: [
    categoria('Método', [causa('Pedido feito sem calendário', ['Cada unidade usa uma planilha']), causa('Conferência refeita em duas etapas')]), categoria('Máquina', [causa('Sistema lento no fim do mês', ['Relatórios pesados em horário de pico'])]),
    categoria('Mão de obra', [causa('Equipe reduzida nas férias'), causa('Falta de treinamento no recebimento', [], { raiz: true })]), categoria('Material', [causa('Estoque mínimo desatualizado', ['Consumo revisto uma vez por ano', 'Itens novos sem histórico'], { raiz: true })]),
    categoria('Medição', [causa('Prazo do fornecedor não é acompanhado')]), categoria('Meio ambiente', [causa('Estradas interditadas na chuva')]),
  ],
});

/** Monta a espinha de peixe. Devolve o desenho e, em C, a geometria de cada categoria. */
export function desenharPeixe(est, T, { arquivo } = {}) {
  const itens = [], fios = [], C = [], cats = est.categorias, B = { x1: 1e9, y1: 1e9, x2: -1e9, y2: -1e9 };
  const por = (i) => { itens.push(i); B.x1 = Math.min(B.x1, i.x); B.y1 = Math.min(B.y1, i.y); B.x2 = Math.max(B.x2, i.x + i.w); B.y2 = Math.max(B.y2, i.y + i.h); };
  cats.forEach((c, n) => {
    const cor = c.cor || RAMOS[n % RAMOS.length], q = quebrar(c.nome || 'Categoria', 150, 13.5, 650), lw = Math.ceil(q.w) + 26, lh = q.linhas.length * 18 + 13, cima = n % 2 === 0;
    const blocos = (c.fechada ? [] : c.causas).map((k) => {
      const t = quebrar(k.texto || 'Causa', 196, 13, k.raiz ? 650 : 500), subs = (k.fechada ? [] : k.subs).map((s) => { const z = quebrar(s.texto || 'Subcausa', 176, 12, s.raiz ? 650 : 400); return { s, z, w: Math.ceil(z.w) + 8, h: z.linhas.length * 16 }; });
      const th = t.linhas.length * 17.5, sh = subs.reduce((a, s) => a + s.h + 5, 0), tw = Math.ceil(t.w) + 8, desvio = cima ? 0 : sh * INCLINA, extra = k.fechada && k.subs.length ? 26 : 0;
      return { k, t, subs, th, tw, desvio, alt: th + 4 + sh + (sh ? 3 : 0), w: Math.max(tw + extra + 10 + (cima ? th * INCLINA : 4), subs.length ? 16 + desvio + 10 + Math.max(...subs.map((s) => s.w)) + 12 : 0, 90) };
    });
    C.push({ c, n, cima, cor, q, lw, lh, blocos, soma: blocos.reduce((a, b) => a + b.alt, 0), larg: Math.max(128, lw + 18 - 30, ...blocos.map((b) => b.w + 30)) });
  });
  const alt = [0, 1].map((r) => Math.max(120, ...C.filter((c) => c.n % 2 === r).map((c) => c.soma + 16 * (c.blocos.length + 1) + 8)));
  let J = 0;
  for (let n = 0; n < C.length; n += 2) { J += Math.max(C[n].larg, C[n + 1]?.larg || 0); C[n].J = J; if (C[n + 1]) C[n + 1].J = J; }
  const px = quebrar(est.problema || 'Qual é o problema?', 200, 16, 700), ph = Math.max(86, px.linhas.length * 21 + 44), pw = Math.max(130, Math.ceil(px.w) + 58), hx = J + 52, cauda = Math.min(-34, (C[0]?.J || 0) - (C[0]?.larg || 0) - 20);
  fios.push({ k: 'espinha', t: 'l', p: [cauda, 0, hx + 4, 0], cor: T.forte, l: 5 });
  const fundo = `<path d="M${cauda + 4} 0L${cauda - 34}-28Q${cauda - 20} 0 ${cauda - 34} 28Z" fill="${T.forte}" stroke="${T.forte}" stroke-width="4" stroke-linejoin="round"/>`;
  B.x1 = cauda - 38;

  for (const c of C) {
    const H = alt[c.n % 2], s = c.cima ? -1 : 1, osso = (y) => c.J - Math.abs(y) * INCLINA, folga = (H - c.soma) / (c.blocos.length + 1), fx = osso(H), forte = mistura(c.cor, '#000000', T.escuro ? .12 : .1), id = c.c.id, oculto = c.c.fechada ? c.c.causas.length : 0;
    c.H = H; c.osso = osso;
    fios.push({ k: `osso:${id}`, dono: id, t: 'l', p: [fx, s * H, c.J, 0], cor: c.cor, l: 3.4 });
    let y = c.cima ? -H + folga : folga;
    c.lugares = [];
    for (const b of c.blocos) {
      const ly = y + b.th + 3, xb = osso(ly), x0 = xb - b.w, k = b.k;
      c.lugares.push({ id: k.id, y, fim: y + b.alt });
      fios.push({ k: `linha:${k.id}`, dono: k.id, t: 'l', p: [x0, ly, xb, ly], cor: c.cor, l: 1.8 });
      por({ id: k.id, x: x0, y, w: b.tw, h: b.th, r: 5, svg: `<rect width="${b.tw}" height="${b.th}" rx="5" fill="${k.raiz ? mistura(RAIZ, T.fundo, T.escuro ? .7 : .84) : 'transparent'}"/><g class="dsn-txt">${textoSVG(b.t.linhas, 4, 0, { px: 13, peso: k.raiz ? 650 : 500, lh: 17.5, cor: k.texto ? T.tinta : T.tinta2 })}</g>${k.fechada && k.subs.length ? `<g data-bt="dobra" transform="translate(${b.tw + 11} ${b.th / 2})"><circle r="13" fill="transparent"/><circle r="8" fill="${c.cor}"/><text y="3.3" font-size="9.5" font-weight="700" text-anchor="middle" fill="${contraste(c.cor)}">${k.subs.length}</text></g>` : ''}`,
        ed: { x: 4, y: 0, w: b.tw - 2, h: b.th, px: 13, peso: k.raiz ? 650 : 500, lh: 17.5, cor: T.tinta, ph: 'Causa' } });
      if (b.subs.length) {
        const gx = (yy) => x0 + 16 + b.desvio + (yy - ly) * INCLINA * (c.cima ? 1 : -1);
        let sy = ly + 6;
        for (const z of b.subs) {
          const meio = sy + z.h - 3, tx = gx(meio);
          fios.push({ k: `tique:${z.s.id}`, dono: z.s.id, t: 'l', p: [tx, meio, tx + 8 + z.w - 6, meio], cor: mistura(c.cor, T.fundo, .45), l: 1.2 });
          por({ id: z.s.id, x: tx + 5, y: sy - 2, w: z.w, h: z.h, r: 4, svg: `<rect width="${z.w}" height="${z.h}" rx="4" fill="${z.s.raiz ? mistura(RAIZ, T.fundo, T.escuro ? .7 : .84) : 'transparent'}"/><g class="dsn-txt">${textoSVG(z.z.linhas, 4, 0, { px: 12, peso: z.s.raiz ? 650 : 400, lh: 16, cor: z.s.texto && !z.s.raiz ? T.tinta2 : z.s.raiz ? T.tinta : T.tinta2 })}</g>`, ed: { x: 4, y: 0, w: z.w - 2, h: z.h, px: 12, peso: z.s.raiz ? 650 : 400, lh: 16, cor: T.tinta, ph: 'Subcausa' } });
          sy += z.h + 5;
        }
        fios.push({ k: `galho:${k.id}`, dono: k.id, t: 'l', p: [gx(ly), ly, gx(sy - 8), sy - 8], cor: mistura(c.cor, T.fundo, .25), l: 1.4 });
      }
      y += b.alt + folga;
    }
    const ly = c.cima ? -H - c.lh : H, lx = fx - c.lw / 2;
    por({ id, x: lx, y: ly, w: c.lw, h: c.lh, r: 10, svg: `<rect width="${c.lw}" height="${c.lh}" rx="10" fill="${forte}"/><g class="dsn-txt">${textoSVG(c.q.linhas, c.lw / 2, 6.5, { px: 13.5, peso: 650, lh: 18, cor: contraste(forte), ancora: 'middle' })}</g>${oculto ? `<g data-bt="dobra" transform="translate(${c.lw} 0)"><circle r="14" fill="transparent"/><circle r="9" fill="${T.fundo}" stroke="${c.cor}" stroke-width="1.6"/><text y="3.5" font-size="10" font-weight="700" text-anchor="middle" fill="${T.tinta}">${oculto}</text></g>` : ''}`,
      ed: { x: 10, y: 6.5, w: c.lw - 20, h: c.lh - 13, px: 13.5, peso: 650, lh: 18, cor: contraste(forte), alinhar: 'center', fundoReal: forte, ph: 'Categoria' } });
    if (!c.c.causas.length && !arquivo) {
      const my = s * H * .5, xb = osso(my);
      itens.push({ id: `nova:${id}`, x: xb - 112, y: my - 22, w: 106, h: 22, r: 6, svg: `<g data-bt="causa"><rect x="-6" y="-6" width="124" height="36" fill="transparent"/><path d="M0 22H112" stroke="${mistura(c.cor, T.fundo, .5)}" stroke-width="1.6" stroke-dasharray="1 5" stroke-linecap="round"/>${textoSVG(['+ Causa'], 4, 2, { px: 12.5, lh: 18, cor: T.tinta2 })}</g>` });
    }
  }
  const e = hx + pw - 34, f = hx + pw + 18, m = ph / 2;
  por({ id: PROBLEMA, x: hx, y: -m, w: pw + 18, h: ph, r: 18, svg: `<path transform="translate(${-hx} ${m})" d="M${hx + 12}-${m}H${e}C${e + 34}-${m} ${f}-${m * .42} ${f} 0C${f} ${m * .42} ${e + 34} ${m} ${e} ${m}H${hx + 12}Q${hx} ${m} ${hx} ${m - 12}V-${m - 12}Q${hx}-${m} ${hx + 12}-${m}Z" fill="${T.forte}"/><g class="dsn-txt">${textoSVG(px.linhas, 22, m - (px.linhas.length * 21) / 2, { px: 16, peso: 700, lh: 21, cor: est.problema ? T.sobreForte : mistura(T.sobreForte, T.forte, .4) })}</g>`,
    ed: { x: 22, y: m - (px.linhas.length * 21) / 2, w: Math.max(150, Math.ceil(px.w) + 6), h: px.linhas.length * 21, px: 16, peso: 700, lh: 21, cor: T.sobreForte, fundoReal: T.forte, ph: 'Qual é o problema?' } });
  return { itens, fios, fundo, C, caixa: { x: B.x1, y: B.y1, w: B.x2 - B.x1, h: B.y2 - B.y1 } };
}
const mini = (e) => `<div class="ish-mini">${svgDe(desenharPeixe(e, TEMA.claro, { arquivo: true }), { margem: 20 }).replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"')}</div>`;

export default {
  id: 'ishikawa', nome: 'Ishikawa', ext: 'ishikawa', nomeDoc: 'Diagrama de Ishikawa', largura: 1260, altura: 740,
  vazio: branco(CONJUNTOS['6M']),
  ler(texto) {
    const r = JSON.parse(texto);
    if (!r || typeof r !== 'object' || Array.isArray(r) || !('categories' in r || 'problem' in r)) throw new Error('não é um diagrama de Ishikawa');
    const { problem, categories, ...resto } = r;
    return {
      problema: String(problem ?? ''), resto,
      categorias: (Array.isArray(categories) ? categories : []).filter(Boolean).map(({ id, name, causes, cais, ...extra }) => ({
        id: String(id || novoId('catIsh')), nome: String(name ?? ''), extra, ...(corOk(cais?.cor) ? { cor: cais.cor } : {}), ...(cais?.fechada ? { fechada: true } : {}),
        causas: (Array.isArray(causes) ? causes : []).filter((c) => c != null).map((c) => {
          const { id: i, text, subCauses, cais: k, ...x } = typeof c === 'string' ? { text: c } : c, raizes = [...(k?.raizes || [])];
          return { id: String(i || novoId('cauIsh')), texto: String(text ?? ''), extra: x, ...(k?.raiz ? { raiz: true } : {}), ...(k?.fechada ? { fechada: true } : {}),
            subs: (Array.isArray(subCauses) ? subCauses : []).map((s) => { const t = String((s && typeof s === 'object' ? s.text : s) ?? ''), p = raizes.indexOf(t); if (p >= 0) raizes.splice(p, 1); return sub(t, p >= 0 ? { raiz: true } : {}); }) };
        }),
      })),
    };
  },
  gravar: (e) => ({
    problem: e.problema,
    categories: e.categorias.map((c) => ({
      id: c.id, name: c.nome, ...c.extra,
      causes: c.causas.map((k) => { const raizes = k.subs.filter((s) => s.raiz).map((s) => s.texto), cais = { ...(k.raiz ? { raiz: true } : {}), ...(k.fechada ? { fechada: true } : {}), ...(raizes.length ? { raizes } : {}) }; return { id: k.id, text: k.texto, subCauses: k.subs.map((s) => s.texto), ...k.extra, ...(Object.keys(cais).length ? { cais } : {}) }; }),
      ...(c.cor || c.fechada ? { cais: { ...(c.cor ? { cor: c.cor } : {}), ...(c.fechada ? { fechada: true } : {}) } } : {}),
    })),
    ...e.resto,
  }),
  modelos: [
    { nome: '6M', desc: 'Método, máquina, material…', preview: mini(branco(CONJUNTOS['6M'])()), estado: branco(CONJUNTOS['6M']) }, { nome: 'Serviços', desc: 'Quatro categorias', preview: mini(branco(CONJUNTOS.Serviços)()), estado: branco(CONJUNTOS.Serviços) },
    { nome: 'Atendimento', desc: 'Pessoas, processo, sistemas…', preview: mini(branco(CONJUNTOS.Atendimento)()), estado: branco(CONJUNTOS.Atendimento) }, { nome: 'Exemplo', desc: 'Atraso na entrega', preview: mini(exemplo()), estado: exemplo },
  ],

  montar(ctx) {
    estiloLista(ctx.root); estilo('ishikawa', ESTILO);
    let peixe = null;
    const est = () => ctx.estado, cats = () => ctx.estado.categorias;
    /** → { tipo, o (objeto), lista e posição dele, c (categoria), k (causa) } */
    const achar = (id) => {
      if (id === PROBLEMA) return { tipo: 'problema', o: est() };
      for (const [i, c] of cats().entries()) {
        if (c.id === id) return { tipo: 'categoria', o: c, c, lista: cats(), i };
        for (const [j, k] of c.causas.entries()) { if (k.id === id) return { tipo: 'causa', o: k, c, k, lista: c.causas, i: j }; const m = k.subs.findIndex((s) => s.id === id); if (m >= 0) return { tipo: 'sub', o: k.subs[m], c, k, lista: k.subs, i: m }; }
      }
      return null;
    };
    const campo = { problema: 'problema', categoria: 'nome', causa: 'texto', sub: 'texto' }, corDe = (c) => c.cor || RAMOS[cats().indexOf(c) % RAMOS.length];
    const hist = historico(ctx, () => { d.descartar(); atualizar(); }), det = painel(ctx, () => { const r = d.sel && achar(d.sel); return r ? [d.sel, ...ficha(r, d.sel)] : ['', ...resumo()]; });
    const d = diagrama(ctx, hist, {
      encaixar: true, montar: (T) => (peixe = desenharPeixe(est(), T)), centro: () => ({ x: peixe.caixa.x + peixe.caixa.w, y: 0 }), primeiro: () => PROBLEMA,
      texto: (id) => { const r = achar(id); return r.o[campo[r.tipo]]; }, escrever(id, v) { const r = achar(id); r.o[campo[r.tipo]] = v; },
      fimTexto(id, v, { original, novo }) {
        const r = achar(id); if (!r) return false;
        if (!v && novo && r.lista) { r.lista.splice(r.i, 1); d.selecionar(r.lista[r.i - 1]?.id || { sub: r.k?.id, causa: r.c?.id }[r.tipo] || PROBLEMA); return false; }
        r.o[campo[r.tipo]] = v || (r.tipo === 'problema' ? '' : original); if (r.tipo === 'problema') sugerir(); hist.registrar(); return true;
      },
      familia(id) { const r = achar(id); return r.tipo === 'categoria' ? [id, ...r.o.causas.flatMap((k) => [k.id, ...k.subs.map((s) => s.id)])] : r.tipo === 'causa' ? [id, ...r.o.subs.map((s) => s.id)] : [id]; },
      podeArrastar: (id) => id !== PROBLEMA && !id.startsWith('nova:'), acao, menu, alvo, soltar, vizinho: (id, dir) => maisPerto(peixe.itens.filter((i) => !i.id.startsWith('nova:')), id, dir), aoSelecionar: () => det.render(),
      botao(b, id) { if (b === 'causa') acao('filho', id.slice(5)); else acao('recolher', id); },
      alcas(id) {
        const r = achar(id), i = d.item(id); if (!r) return [];
        const cima = r.c && cats().indexOf(r.c) % 2 === 0;
        if (r.tipo === 'problema') return [{ acao: 'filho', x: i.w / 2, y: i.h + 16, titulo: 'Nova categoria (Tab)' }];
        if (r.tipo === 'categoria') return [{ acao: 'filho', x: i.w / 2 + 14, y: cima ? i.h + 17 : -17, titulo: 'Nova causa (Tab)' }, { acao: 'irmao', x: i.w + 17, y: i.h / 2, titulo: 'Nova categoria (Enter)' }];
        return [{ acao: 'irmao', x: -14, y: i.h / 2, titulo: r.tipo === 'causa' ? 'Nova causa (Enter)' : 'Nova subcausa (Enter)' }, ...(r.tipo === 'causa' ? [{ acao: 'filho', x: r.o.subs.length ? -14 : 12, y: i.h + (r.o.subs.length ? 14 : 17), titulo: 'Nova subcausa (Tab)' }] : [])];
      },
      barra(id) {
        const r = achar(id), f = { problema: 'Categoria', categoria: 'Causa', causa: 'Subcausa' }[r?.tipo], irm = { categoria: 'Categoria', causa: 'Causa', sub: 'Subcausa' }[r?.tipo]; if (!r) return [];
        return [f && [SVG.filho, f, () => acao('filho', id)], irm && [SVG.irmao, irm, () => acao('irmao', id)], [SVG.lapis, 'Editar', () => d.editar(id)], r.tipo === 'causa' || r.tipo === 'sub' ? [SVG.alvo, 'Raiz', () => acao('raiz', id)] : null, r.lista && [SVG.lixo, 'Apagar', () => acao('apagar', id)]].filter(Boolean);
      },
      copy(id, area) { const r = achar(id), t = (k) => `- ${k.texto}\n${k.subs.map((s) => `  - ${s.texto}\n`).join('')}`; area.setData('text/plain', r.tipo === 'categoria' ? `${r.o.nome}\n${r.o.causas.map(t).join('')}` : r.tipo === 'causa' ? t(r.o) : r.o[campo[r.tipo]]); },
      paste(id, area) {
        const r = achar(id), linhas = area.getData('text/plain').split(/\r?\n/).filter((l) => l.trim()).map((l) => [l.match(/^\s*/)[0].length, l.trim().replace(/^(?:[-*•–]|\d{1,3}[.)])\s+/, '')]);
        if (!linhas.length || r.tipo === 'problema') return false;
        if (r.tipo === 'categoria') { let k = null; const base = linhas[0][0]; for (const [rec, t] of linhas) if (k && rec > base) k.subs.push(sub(t)); else r.o.causas.push(k = causa(t)); delete r.o.fechada; } else { r.k.subs.push(...linhas.map(([, t]) => sub(t))); delete r.k.fechada; }
        return mudar();
      },
    });
    ctx.root.append(h('div.pm-main', h('div.ish-palco', d.el), det.el));

    const atualizar = () => { d.pintar(); det.render(); }, mudar = (k) => { hist.registrar(k); atualizar(); };
    const sugerir = () => { if (!ctx.arquivo && est().problema.trim()) ctx.titulo(est().problema.split('\n')[0].slice(0, 60)); };
    const nascer = (id) => { d.pintar(); d.editar(id, { novo: true }); };
    function acao(nome, id) {
      const r = achar(id); if (!r) return;
      const { tipo, o, c, k, lista, i } = r;
      if (nome === 'filho' || nome === 'irmao' || nome === 'antes') {
        const p = i + (nome === 'antes' ? 0 : 1), filho = nome === 'filho';
        if (tipo === 'problema' || (tipo === 'categoria' && !filho)) { const n = categoria(); cats().splice(tipo === 'problema' ? cats().length : p, 0, n); return nascer(n.id); }
        if (tipo === 'categoria' || (tipo === 'causa' && !filho)) { const n = causa(); delete c.fechada; c.causas.splice(tipo === 'categoria' ? c.causas.length : p, 0, n); return nascer(n.id); }
        const n = sub(); delete k.fechada; k.subs.splice(tipo === 'causa' ? k.subs.length : p, 0, n); return nascer(n.id);
      }
      if (nome === 'recolher') { const a = tipo === 'sub' ? k : o; if (tipo === 'problema' || !(a.causas || a.subs).length) return; if (a.fechada) delete a.fechada; else a.fechada = true; mudar(); return d.selecionar(a.id); }
      if (nome === 'raiz' && (tipo === 'causa' || tipo === 'sub')) { if (o.raiz) delete o.raiz; else o.raiz = true; return mudar(); }
      if (nome === 'apagar' && lista) {
        const viz = lista[i + 1] || lista[i - 1], q = tipo === 'categoria' ? o.causas.length : tipo === 'causa' ? o.subs.length : 0;
        lista.splice(i, 1); d.selecionar(null); mudar(); d.selecionar(viz?.id || { sub: k?.id, causa: c.id }[tipo] || PROBLEMA);
        if (q) aviso(ctx.root, `“${o.nome || o.texto || 'Item'}” apagado com ${tipo === 'categoria' ? plural(q, 'causa', 'causas') : plural(q, 'subcausa', 'subcausas')}`, 'Desfazer', hist.desfazer);
        return;
      }
      if (nome === 'duplicar' && lista && tipo !== 'categoria') { const n = tipo === 'causa' ? causa(o.texto, o.subs.map((s) => s.texto)) : sub(o.texto); lista.splice(i + 1, 0, n); mudar(); return d.selecionar(n.id, true); }
      if (nome.startsWith('mover-') && lista) mover(r, id, nome.slice(6));
    }
    /** Antes de trocar categorias de lugar, cada uma guarda a cor que tem (a automática vem da posição). */
    const fixarCores = () => { const c = cats().map(corDe); cats().forEach((x, i) => { x.cor = c[i]; }); };
    /** ⌥ com as setas: causa sobe, desce ou vai para a categoria vizinha; categoria troca de lugar; subcausa para a esquerda vira causa. */
    function mover({ tipo, o, c, k, lista, i }, id, dir) {
      const n = cats().indexOf(c), vert = dir === 'cima' || dir === 'baixo', s = dir === 'cima' || dir === 'esq' ? -1 : 1, troca = (a, b) => { if (!lista[b]) return; [lista[a], lista[b]] = [lista[b], lista[a]]; };
      if (tipo === 'categoria') { fixarCores(); if (vert) { if ((n % 2 === 0) === (dir === 'baixo')) troca(n, n % 2 ? n - 1 : n + 1); } else troca(n, n + 2 * s); }
      else if (vert) troca(i, i + s);
      else if (tipo === 'causa') { const alvoC = cats()[n + 2 * s] || cats()[n + s]; if (!alvoC) return; lista.splice(i, 1); delete alvoC.fechada; alvoC.causas.push(o); }
      else if (dir === 'esq') { lista.splice(i, 1); c.causas.splice(c.causas.indexOf(k) + 1, 0, { id, texto: o.texto, subs: [], ...(o.raiz ? { raiz: true } : {}) }); }
      mudar(); d.selecionar(id, true);
    }
    function alvo(id, x, y) {
      const r = achar(id), cx = (i) => `<rect x="${i.x - 4}" y="${i.y - 4}" width="${i.w + 8}" height="${i.h + 8}" rx="${i.r + 4}" fill="rgba(var(--accent-rgb), .16)" stroke="var(--accent)" stroke-width="2.5"/>`;
      if (r.tipo === 'categoria') { const p = peixe.C.map((c) => ({ c, i: peixe.itens.find((z) => z.id === c.c.id) })).sort((a, b) => Math.hypot(a.i.x + a.i.w / 2 - x, a.i.y + a.i.h / 2 - y) - Math.hypot(b.i.x + b.i.w / 2 - x, b.i.y + b.i.h / 2 - y))[0]; return p.c.c.id === id ? null : { cat: p.c.n, guia: cx(p.i) }; }
      const levando = new Set([id, ...(r.tipo === 'causa' ? r.o.subs.map((s) => s.id) : [])]);
      if (r.tipo === 'sub' || !r.o.subs.length) for (const c of cats()) for (const k of c.causas) { const i = !levando.has(k.id) && k !== r.k && peixe.itens.find((z) => z.id === k.id); if (i && x > i.x - 4 && x < i.x + i.w + 14 && y > i.y - 2 && y < i.y + i.h + 4) return { causa: k.id, guia: cx(i) }; }
      const perto = peixe.C.filter((c) => c.cima === y < 0).map((c) => [c, Math.abs(x - (c.osso(Math.min(Math.abs(y), c.H)) - c.larg * .45))]).sort((a, b) => a[1] - b[1])[0]?.[0];
      if (!perto || Math.abs(y) > perto.H + 90) return null;
      const l = (perto.lugares || []).filter((p) => !levando.has(p.id)), p = l.find((z) => y < (z.y + z.fim) / 2), ult = l[l.length - 1], gy = p ? p.y - 5 : ult ? ult.fim + 5 : (perto.cima ? -1 : 1) * perto.H * .5, xb = perto.osso(gy), rot = peixe.itens.find((z) => z.id === perto.c.id);
      return { destino: perto.c.id, antes: p?.id || null, depois: ult && !p ? ult.id : null, guia: `${cx(rot)}<path d="M${xb - Math.min(perto.larg - 34, 190)} ${gy}H${xb}" stroke="var(--accent)" stroke-width="3" stroke-linecap="round"/><circle cx="${xb}" cy="${gy}" r="4.5" fill="var(--accent)"/>` };
    }
    function soltar(id, a) {
      const { tipo, o, lista, i } = achar(id);
      if (tipo === 'categoria') fixarCores();
      lista.splice(i, 1);
      if (tipo === 'categoria') lista.splice(a.cat, 0, o);
      else if (a.causa) { const k = achar(a.causa).o; delete k.fechada; k.subs.push({ id, texto: o.texto, ...(o.raiz ? { raiz: true } : {}) }); }
      else { const c = achar(a.destino).o, n = tipo === 'causa' ? o : { id, texto: o.texto, subs: [], ...(o.raiz ? { raiz: true } : {}) }, p = a.antes ? c.causas.findIndex((k) => k.id === a.antes) : c.causas.length; delete c.fechada; c.causas.splice(p < 0 ? c.causas.length : p, 0, n); }
      mudar(); d.selecionar(id);
    }
    const semCategorias = (nomes) => { // troca o conjunto sem perder causas: as de mesmo nome continuam, as outras ficam se tiverem conteúdo
      const velhas = cats(), igual = (n) => velhas.find((c) => c.nome.toLowerCase().replace(/-/g, ' ') === n.toLowerCase());
      est().categorias = [...nomes.map((n) => igual(n) || categoria(n)), ...velhas.filter((c) => c.causas.length && !nomes.some((n) => igual(n) === c))]; mudar(); d.tela.ajustar();
    };
    const dobrar = (f) => { cats().forEach((c) => { if (f && c.causas.length) c.fechada = true; else delete c.fechada; c.causas.forEach((k) => delete k.fechada); }); mudar(); d.tela.ajustar(); };
    const menuConjuntos = () => Object.entries(CONJUNTOS).map(([label, n]) => ({ label: `${label}: ${n.slice(0, 3).join(', ')}…`, action: () => semCategorias(n) }));
    function menu(id, x, y) {
      const r = id && achar(id.startsWith('nova:') ? id.slice(5) : id);
      if (!r) return showMenu([{ label: 'Nova categoria', action: () => acao('filho', PROBLEMA) }, { label: 'Trocar categorias', submenu: menuConjuntos() }, { sep: true }, { label: 'Recolher tudo', action: () => dobrar(true) }, { label: 'Abrir tudo', action: () => dobrar(false) }, { sep: true }, { label: 'Ajustar à janela', shortcut: '⌥0', action: () => d.tela.ajustar() }], x, y);
      const { tipo, o, c } = r, oid = tipo === 'problema' ? PROBLEMA : o.id, filho = { problema: 'Nova categoria', categoria: 'Nova causa', causa: 'Nova subcausa' }[tipo], itemCausa = tipo === 'causa' || tipo === 'sub';
      showMenu([
        { label: 'Editar texto', shortcut: 'F2', action: () => d.editar(oid) }, filho ? { label: filho, shortcut: '⇥', action: () => acao('filho', oid) } : null, tipo === 'problema' ? null : { label: { categoria: 'Nova categoria ao lado', causa: 'Nova causa abaixo', sub: 'Nova subcausa abaixo' }[tipo], shortcut: '↩', action: () => acao('irmao', oid) }, { sep: true },
        itemCausa ? { label: 'Causa raiz provável', checked: !!o.raiz, action: () => acao('raiz', oid) } : null,
        itemCausa ? { label: 'Mover para', submenu: cats().map((z) => ({ label: z.nome || 'Categoria', checked: z === c, action: () => { const a = achar(oid); if (z === c && tipo === 'causa') return; a.lista.splice(a.i, 1); delete z.fechada; z.causas.push(tipo === 'causa' ? o : { id: oid, texto: o.texto, subs: [], ...(o.raiz ? { raiz: true } : {}) }); mudar(); d.selecionar(oid); } })) } : null,
        tipo === 'categoria' ? { label: 'Cor', submenu: RAMOS.map((cor, i) => ({ label: ['Azul', 'Laranja', 'Verde', 'Roxo', 'Rosa', 'Turquesa', 'Índigo', 'Marrom', 'Vermelho', 'Amarelo'][i], icon: `<svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="6" fill="${cor}"/></svg>`, checked: corDe(o) === cor, action: () => { o.cor = cor; mudar(); } })) } : null,
        (o.causas || o.subs)?.length ? { label: o.fechada ? 'Abrir' : 'Recolher', shortcut: '␣', action: () => acao('recolher', oid) } : null, itemCausa ? { label: 'Duplicar', shortcut: '⌥D', action: () => acao('duplicar', oid) } : null, tipo === 'problema' ? null : { label: 'Apagar', shortcut: '⌫', action: () => acao('apagar', oid) },
      ].filter((x, i, l) => x && !(x.sep && !l.slice(i + 1).some(Boolean))), x, y);
    }

    // ---------------------------------------------------------------- painel Detalhes
    function ficha({ tipo, o, c, k }, id) {
      const grava = (v) => { o[campo[tipo]] = v; if (tipo === 'problema') sugerir(); hist.registrar(`texto:${id}`); det.quieto(() => d.pintar(false)); };
      const apagar = tipo === 'problema' ? null : h('div.qld-fim', tipo === 'categoria' ? null : h('button.btn', { onclick: () => acao('duplicar', id) }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: () => acao('apagar', id) }, 'Apagar'));
      const linhas = (lista, fn, rotulo) => [...lista.map((x) => h('button.ish-lin', { onclick: () => d.selecionar(x.id, true) }, h('i', { style: { background: x.raiz ? RAIZ : corDe(c) } }), h('span', x.texto || 'Sem texto'))), h('button.pm-add', { onclick: fn }, rotulo)];
      const raiz = tipo === 'causa' || tipo === 'sub' ? group('Análise', h('label.ish-raiz', h('span', 'Causa raiz provável'), h(`button.switch${o.raiz ? '.on' : ''}`, { role: 'switch', 'aria-checked': String(!!o.raiz), onclick: () => acao('raiz', id) }))) : null;
      return [topoDetalhes({ problema: 'Problema', categoria: 'Categoria', causa: 'Causa', sub: 'Subcausa' }[tipo], () => det.abrir(false)), areaAuto(o[campo[tipo]], grava, { ph: tipo === 'problema' ? 'Qual é o problema?' : 'Texto', classe: '.pjx-titulo' }),
        tipo === 'categoria' ? group('Cor', paleta(corDe(o), (cor) => { if (cor) o.cor = cor; else delete o.cor; mudar(); })) : null, raiz, tipo === 'categoria' ? group('Causas', linhas(o.causas, () => acao('filho', id), '+ Causa')) : null, tipo === 'causa' ? group('Por que isso acontece?', linhas(o.subs, () => acao('filho', id), '+ Subcausa')) : null,
        tipo === 'sub' ? group('Faz parte de', h('button.ish-lin', { onclick: () => d.selecionar(k.id, true) }, h('i', { style: { background: corDe(c) } }), h('span', k.texto || 'Causa'))) : null, ...(tipo === 'problema' ? resumo().slice(1) : []), apagar].filter(Boolean);
    }
    function resumo() {
      const peso = (c) => c.causas.length + c.causas.reduce((s, k) => s + k.subs.length, 0), max = Math.max(1, ...cats().map(peso)), raizes = cats().flatMap((c) => c.causas.flatMap((k) => [k, ...k.subs]).filter((x) => x.raiz).map((x) => [x, c]));
      const rasas = cats().filter((c) => peso(c) < 2).map((c) => c.nome).filter(Boolean);
      return [topoDetalhes('Resumo', () => det.abrir(false)), group('Causas por categoria', cats().map((c) => medida(c.nome || 'Categoria', (peso(c) / max) * 100, peso(c), corDe(c)))),
        group('Causas raiz prováveis', raizes.length ? raizes.map(([x, c]) => h('button.ish-lin', { onclick: () => { delete c.fechada; d.pintar(); d.selecionar(x.id, true); } }, h('i', { style: { background: RAIZ } }), h('span', x.texto, h('small', c.nome)))) : h('div.of-muted', 'Selecione uma causa e marque como raiz provável. Ela fica destacada no desenho.')),
        rasas.length && rasas.length < cats().length ? group('Pouco exploradas', h('div.of-muted', rasas.join(', '))) : null, group('Categorias', h('button.btn', { onclick: (e) => menuEm(e.currentTarget, menuConjuntos()) }, 'Trocar conjunto…')),
        group('Atalhos', ...[['⇥', 'Causa ou subcausa'], ['↩', 'Outra do mesmo tipo'], ['Setas', 'Andar pelo desenho'], ['⌥ e setas', 'Mover'], ['Espaço', 'Recolher ou abrir'], ['⌫', 'Apagar']].map(([t, r]) => h('div.ish-tecla', h('kbd', t), h('span', r))))].filter(Boolean);
    }

    function render() { if (hist.novo()) { d.descartar(); d.selecionar(null); sugerir(); d.pintar(false); d.tela.ajustar(false, true); det.render(); } else atualizar(); }
    const claro = () => svgDe(desenharPeixe(est(), TEMA.claro, { arquivo: true })), total = () => cats().reduce((s, c) => s + c.causas.length, 0);
    const tabela = () => [['Categoria', 'Causa', 'Subcausa', 'Causa raiz provável'], ...cats().flatMap((c) => c.causas.flatMap((k) => (k.subs.length ? k.subs.map((s) => [c.nome, k.texto, s.texto, s.raiz || k.raiz ? 'Sim' : '']) : [[c.nome, k.texto, '', k.raiz ? 'Sim' : '']])))];
    return {
      render, foco: () => { if (!est().problema) d.editar(PROBLEMA); else d.selecionar(PROBLEMA); },
      barra: [bigBtn(SVG.categoria, 'Categoria', () => acao('filho', PROBLEMA)), bigBtn(SVG.causa, 'Causa', () => { const r = d.sel && achar(d.sel); acao(r?.tipo === 'causa' ? 'irmao' : 'filho', r?.tipo === 'causa' ? d.sel : (r?.c || cats()[0])?.id || PROBLEMA); }), bigBtn(SVG.sub, 'Subcausa', () => { const r = d.sel && achar(d.sel); if (r?.k) acao('filho', r.k.id); else ctx.notificar('Selecione uma causa para adicionar a subcausa.'); }), bigBtn(SVG.alvo, 'Raiz', () => { const r = d.sel && achar(d.sel); if (r?.tipo === 'causa' || r?.tipo === 'sub') acao('raiz', d.sel); else ctx.notificar('Selecione uma causa para marcar como raiz provável.'); }), det.btn],
      menus: () => {
        const s = d.sel, r = s && achar(s), f = (n) => () => acao(n, s), sem = !r || r.tipo === 'problema';
        return { Editar: menuEditar(hist), Diagrama: [
          { label: 'Nova categoria', action: () => acao('filho', PROBLEMA) }, { label: 'Novo item dentro do selecionado', shortcut: '⇥', disabled: !r, action: f('filho') }, { label: 'Novo item ao lado', shortcut: '↩', disabled: sem, action: f('irmao') }, { label: 'Causa raiz provável', disabled: !r || !/causa|sub/.test(r.tipo), checked: !!r?.o.raiz, action: f('raiz') }, { label: 'Apagar', shortcut: '⌫', disabled: sem, action: f('apagar') }, { sep: true },
          { label: 'Trocar categorias', submenu: menuConjuntos() }, { label: 'Recolher tudo', action: () => dobrar(true) }, { label: 'Abrir tudo', action: () => dobrar(false) }, { label: 'Ajustar à janela', shortcut: '⌥0', action: () => d.tela.ajustar() }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => det.abrir() }] };
      },
      exportar: [...exportarDesenho(claro, () => nomeDoc(ctx)), { sep: true }, ...exportarTabela(tabela, () => nomeDoc(ctx), [22, 42, 42, 20])],
      imprimir: () => folha(est().problema || nomeDoc(ctx), `Diagrama de Ishikawa · ${hojeExtenso()} · ${plural(total(), 'causa', 'causas')}`, '.m{display:flex;align-items:center;justify-content:center;margin-bottom:12px}.m svg{max-width:100%;max-height:15cm;width:auto;height:auto}table{break-before:page}.r{color:#d70015;font-weight:600}', `<div class="m">${claro()}</div>${total() ? `<table><thead><tr>${tabela()[0].map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${tabela().slice(1).map((l) => `<tr>${l.map((x, i) => `<td${i === 3 ? ' class="r"' : ''}>${escHTML(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''}`, true),
    };
  },
};
const SVG = {
  categoria: '<path d="M3 13h14M13 13 8.5 5"/><rect x="4" y="2.8" width="7" height="4" rx="1.4"/>', causa: '<path d="M14 17 8 4M3 9.5h7.5M14.5 7v5M12 9.5h5"/>', sub: '<path d="M3 6h14M6 6l3 8M9 14h5M15.5 11.5v5M13 14h5"/>', alvo: '<circle cx="10" cy="10" r="6.8"/><circle cx="10" cy="10" r="3.2"/><circle cx="10" cy="10" r=".6" fill="currentColor"/>',
  filho: '<rect x="2.5" y="4" width="7" height="5" rx="1.6"/><path d="M6 9v3.5a2 2 0 0 0 2 2h2"/><path d="M14.5 11.5v6M11.5 14.5h6"/>', irmao: '<rect x="3" y="3.5" width="14" height="5" rx="1.6"/><path d="M10 11.5v6M7 14.5h6"/>', lapis: '<path d="M13 3.8 16.2 7 7.5 15.7l-4 .8.8-4z"/>', lixo: '<path d="M4.5 6h11M8 6V4.2h4V6M6 6l.7 10.2h6.6L14 6"/>',
};

const ESTILO = `
.pm-ishikawa .of-inspector { width: 272px; } .ish-palco { flex: 1; min-width: 0; position: relative; } .ish-mini { position: absolute; inset: 0; background: #fff; }
.ish-lin { display: flex; align-items: baseline; gap: 8px; border: 0; background: none; color: var(--text); text-align: left; font-size: 12.5px; padding: 3px 6px; margin: 0 -6px; border-radius: 6px; } .ish-lin:hover { background: var(--hover); } .ish-lin i { width: 7px; height: 7px; border-radius: 50%; flex: none; } .ish-lin small { display: block; color: var(--text-2); }
.ish-raiz { display: flex; align-items: center; justify-content: space-between; font-size: 12.5px; } .pm-ishikawa .of-group .btn { align-self: flex-start; } .pm-ishikawa .of-group .pm-add { padding: 4px 6px; margin: 0 -6px; width: auto; }
.ish-tecla { display: flex; align-items: center; gap: 8px; font-size: 12px; color: var(--text-2); } .ish-tecla kbd { font: 600 11px var(--font); color: var(--text); background: var(--field-bg); border-radius: 5px; padding: 2px 6px; min-width: 66px; text-align: center; } @media (pointer: coarse) { .of-group:has(.ish-tecla) { display: none; } }
`;
