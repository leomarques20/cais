// Pareto — causas em ordem de peso, curva acumulada e corte 80/20.
// Arquivo .pareto do PMOS: { items: [{ id, category, value }], valueType: 'frequencia' | 'impacto', keepOriginalOrder }.
// Só do Cais, na chave "cais": título, unidade, corte diferente de 80% e agrupar as menores em "Outros".
import { h, clamp } from '../../util.js';
import { wm } from '../../wm.js';
import { estilo, bigBtn, novoId } from './kit.js';
import { group, escHTML, ico } from '../escritorio/comum.js';
import { IC, arrastavel, aviso, encher, estreita, historico, ib, menuEditar, nomeDoc, plural, posicaoSolta, segmentos, semAcento, teclas, topoDetalhes, transicao } from './kanban.js';
import { areaViva, estiloLista, exportarTabela, folha, hojeExtenso, lerCelulas, lerValor, painel } from './5w2h.js';
import { FONTE, TEMA, exportarDesenho, largura, quebrar, textoSVG } from './mapa-mental.js';

const TIPOS = { frequencia: ['Frequência', 'ocorrências'], impacto: ['Impacto', 'de impacto'] }, CORES = { claro: ['#007aff', '#c7c7cc', '#ff9500'], escuro: ['#0a84ff', '#5a5a5e', '#cc7a00'] };
const item = (category = '', value = null) => ({ id: novoId('pareto_item'), category, value }), num = (n) => Number(n || 0).toLocaleString('pt-BR', { maximumFractionDigits: 2 }), pct = (n) => `${n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const de = (titulo, pares, cais = {}) => () => ({ itens: pares.map(([c, v]) => item(c, v)), tipo: 'frequencia', original: false, cais: { ...(titulo ? { titulo } : {}), ...cais } });
const M = {
  vazio: de('', []), atraso: de('Motivos de atraso na entrega', [['Pedido fora do prazo', 46], ['Item sem estoque', 31], ['Nota fiscal com erro', 17], ['Transporte indisponível', 9], ['Endereço desatualizado', 6], ['Feriado local', 3]]),
  custo: () => ({ ...de('Custo das perdas por motivo', [['Validade vencida', 18400], ['Quebra no transporte', 9200], ['Falha de refrigeração', 7600], ['Extravio', 2100], ['Embalagem violada', 1300]], { unidade: 'R$' })(), tipo: 'impacto' }),
};
/** Ordena, soma e marca o corte. Com agrupar, o que passa de 95% do total (a partir da 7ª causa) vira "Outros". */
export function calcular(e) {
  const corte = e.cais.corte || 80, l = e.itens.filter((i) => i.category.trim() || i.value).map((i) => ({ id: i.id, nome: i.category.trim() || 'Sem nome', valor: Math.max(0, Number(i.value) || 0) }));
  if (!e.original) l.sort((a, b) => b.valor - a.valor);
  const total = l.reduce((s, i) => s + i.valor, 0);
  let soma = 0; l.forEach((i) => { soma += i.valor; i.pct = total ? (i.valor / total) * 100 : 0; i.ac = total ? (soma / total) * 100 : 0; });
  const p = l.findIndex((i) => i.ac >= corte - 1e-9), vitais = !total ? 0 : p < 0 ? l.length : p + 1;
  l.forEach((i, n) => { i.vital = n < vitais; });
  const q = e.cais.agrupar ? Math.max(6, l.findIndex((i) => i.ac >= 95) + 1) : l.length, resto = l.slice(q);
  return { l, total, vitais, corte, barras: resto.length > 1 ? [...l.slice(0, q), { id: 'outros', nome: `Outros (${resto.length})`, valor: resto.reduce((s, i) => s + i.valor, 0), pct: resto.reduce((s, i) => s + i.pct, 0), ac: 100, vital: false }] : l };
}
const degrau = (max, n = 5) => { const b = max / n, g = 10 ** Math.floor(Math.log10(b || 1)), f = b / g; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * g; };
/** Barras e curva na mesma escala: 100% do eixo da direita é o total do eixo da esquerda. Devolve o SVG e a posição de cada barra. */
export function graficoPareto(c, { w, a, T, unidade = '', titulo = '', sel }) {
  const { barras: B, total, corte } = c, [azul, cinza, laranja] = CORES[T.escuro ? 'escuro' : 'claro'], reais = /^r\$$/i.test(unidade.trim()), v = (n) => (reais ? `R$ ${num(n)}` : num(n)), y0 = titulo ? 44 : 16, passo = degrau(total), marcas = []; for (let t = 0; t <= total * 1.0001; t += passo) marcas.push(t);
  const esq = Math.max(34, ...marcas.map((t) => largura(v(t), 11) + 16)), dirt = 46, W = w - esq - dirt, banda = W / Math.max(1, B.length), lb = Math.min(72, banda * .7), gira = banda < 52;
  const nomes = B.map((i, n) => { if (gira) { const cabe = Math.min(100, (esq + banda * (n + .5)) / .76); let s = i.nome; while (s.length > 2 && largura(s, 11) > cabe) s = s.slice(0, -2); return [s === i.nome ? s : `${s.trimEnd()}…`]; } const q = quebrar(i.nome, banda - 6, 11).linhas; return q.length > 3 ? [...q.slice(0, 2), `${q[2].slice(0, -1)}…`] : q; });
  const pe = gira ? 84 : Math.max(1, ...nomes.map((n) => n.length)) * 14.5 + 14, H = a - y0 - pe, Y = (n) => y0 + H - (total ? n / total : 0) * H, X = (i) => esq + banda * (i + .5), pos = [];
  let s = titulo ? textoSVG([titulo], 4, 4, { px: 15, peso: 650, lh: 24, cor: T.tinta }) : '';
  for (const t of marcas) s += `<path d="M${esq} ${Y(t).toFixed(1)}H${esq + W}" stroke="${T.linha}" stroke-opacity="${t ? .55 : 1}"/><text x="${esq - 8}" y="${(Y(t) + 3.8).toFixed(1)}" font-size="11" text-anchor="end" fill="${T.tinta2}">${v(t)}</text>`;
  for (const p of [0, 25, 50, 75, 100]) if (Math.abs(p - corte) > 6) s += `<text x="${esq + W + 8}" y="${(y0 + H - (p / 100) * H + 3.8).toFixed(1)}" font-size="11" fill="${T.tinta2}">${p}%</text>`;
  B.forEach((i, n) => {
    const x = X(n) - lb / 2, y = Y(i.valor), alt = Math.max(0, y0 + H - y), r = Math.min(4, alt, lb / 2); pos.push({ id: i.id, x: X(n), banda, topo: Math.min(y, Y((i.ac / 100) * total)) });
    if (sel === i.id) s += `<rect x="${(X(n) - banda / 2).toFixed(1)}" y="${y0}" width="${banda.toFixed(1)}" height="${H.toFixed(1)}" rx="6" fill="${azul}" opacity=".1"/>`;
    if (alt > .4) s += `<path d="M${x.toFixed(1)} ${(y0 + H).toFixed(1)}V${(y + r).toFixed(1)}q0-${r} ${r}-${r}h${(lb - 2 * r).toFixed(1)}q${r} 0 ${r} ${r}V${(y0 + H).toFixed(1)}Z" fill="${i.vital ? azul : cinza}"/>`;
    s += gira ? `<text transform="translate(${(X(n) + 4).toFixed(1)} ${(y0 + H + 14).toFixed(1)}) rotate(-42)" font-size="11" text-anchor="end" fill="${i.vital ? T.tinta : T.tinta2}">${escHTML(nomes[n][0])}</text>` : textoSVG(nomes[n], X(n), y0 + H + 7, { px: 11, peso: i.vital ? 600 : 400, lh: 14.5, cor: i.vital ? T.tinta : T.tinta2, ancora: 'middle' });
  });
  const yc = y0 + H - (corte / 100) * H, ult = B.findIndex((i) => i.ac >= corte - 1e-9), L = B.map((i, n) => [X(n), y0 + H - (i.ac / 100) * H]);
  if (total) {
    s += `<path d="M${esq} ${yc.toFixed(1)}H${esq + W}" stroke="${T.tinta2}" stroke-width="1.2" stroke-dasharray="4 4"/><text x="${esq + W + 8}" y="${(yc + 4).toFixed(1)}" font-size="11.5" font-weight="700" fill="${T.tinta}">${corte}%</text>`;
    s += `<path d="M${L.map((p) => p.map((z) => z.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="${laranja}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${L.map(([x, y], n) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${n === ult ? 5.5 : 4}" fill="${laranja}" stroke="${T.fundo}" stroke-width="2"/>`).join('')}`;
    // Valor no topo da barra, só quando cabe sem encostar na curva.
    B.forEach((i, n) => { const y = Y(i.valor) - 6, txt = v(i.valor); if (i.valor && largura(txt, 11, 600) < banda - 4 && n && y - 12 > L[n][1] + 7) s += `<text x="${X(n).toFixed(1)}" y="${y.toFixed(1)}" font-size="11" font-weight="600" text-anchor="middle" fill="${T.tinta}">${txt}</text>`; });
    if (Y(B[0].valor) < y0 + H - 24 && largura(v(B[0].valor), 11, 650) < lb - 6) s += `<text x="${X(0).toFixed(1)}" y="${(Y(B[0].valor) + 22).toFixed(1)}" font-size="11" font-weight="650" text-anchor="middle" fill="${B[0].vital ? '#fff' : T.tinta}">${v(B[0].valor)}</text>`;
  }
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w)}" height="${Math.round(a)}" viewBox="0 0 ${Math.round(w)} ${Math.round(a)}" font-family="${FONTE}">${s}</svg>`, pos, y0, H };
}
const paraArquivo = (e, w = 980, a = 540) => { const c = calcular(e), g = graficoPareto(c, { w, a, T: TEMA.claro, unidade: e.cais.unidade || '', titulo: e.cais.titulo || '' }).svg; return `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 48}" height="${a + 48}" viewBox="-24 -24 ${w + 48} ${a + 48}"><rect x="-24" y="-24" width="${w + 48}" height="${a + 48}" fill="#fff"/>${g}</svg>`; };
const mini = (e) => `<div class="par-mini">${e.itens.length ? graficoPareto(calcular(e), { w: 400, a: 290, T: TEMA.claro }).svg.replace(/width="\d+" height="\d+"/, 'width="100%" height="100%"') : '<svg viewBox="0 0 120 90" width="100%" height="100%"><g fill="#d1d1d6"><rect x="22" y="30" width="13" height="42" rx="2"/><rect x="41" y="48" width="13" height="24" rx="2"/><rect x="60" y="58" width="13" height="14" rx="2"/><rect x="79" y="64" width="13" height="8" rx="2"/></g><path d="M28 30 47 22 66 18 86 16" fill="none" stroke="#ff9500" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>'}</div>`;

export default {
  id: 'pareto', nome: 'Pareto', ext: 'pareto', nomeDoc: 'Diagrama de Pareto', largura: 1200, altura: 720,
  vazio: M.vazio,
  ler(texto) {
    const r = JSON.parse(texto), l = Array.isArray(r) ? r : r?.items;
    if (!Array.isArray(l)) throw new Error('não é um diagrama de Pareto');
    const { items, valueType, keepOriginalOrder, cais, ...resto } = Array.isArray(r) ? {} : r;
    return { itens: l.filter((i) => i && typeof i === 'object').map((i) => ({ ...i, id: String(i.id || novoId('pareto_item')), category: String(i.category ?? ''), value: i.value == null || i.value === '' ? null : lerValor(i.value) })), tipo: TIPOS[valueType] ? valueType : 'frequencia', original: keepOriginalOrder === true, cais: ajustesOk(cais), resto };
  },
  gravar: (e) => ({ items: e.itens.filter((i) => i.category.trim() || i.value).map((i) => ({ ...i, category: i.category.trim(), value: i.value ?? 0 })), valueType: e.tipo, keepOriginalOrder: e.original, ...e.resto, ...(Object.keys(e.cais).length ? { cais: e.cais } : {}) }),
  modelos: [{ nome: 'Em branco', preview: mini(M.vazio()), estado: M.vazio }, { nome: 'Ocorrências', desc: 'Quantas vezes aconteceu', preview: mini(M.atraso()), estado: M.atraso }, { nome: 'Custos', desc: 'Quanto cada causa custa', preview: mini(M.custo()), estado: M.custo }],

  montar(ctx) {
    estiloLista(ctx.root); estilo('pareto', ESTILO);
    let sel = null, pos = [], tamanho = '', editando = null;
    const est = () => ctx.estado, its = () => ctx.estado.itens, achar = (id) => its().find((i) => i.id === id);
    const cab = h('div.par-cab'), grafico = h('div.par-graf'), dica = h('div.par-dica', { hidden: true }), quadro = h('section.pm-card.par-quadro', cab, h('div.par-palco', grafico, dica)), tabela = h('section.pm-card.par-tab'), conteudo = h('div.pm-content.par-conteudo', tabela, quadro);
    const hist = historico(ctx, () => transicao(tabela, '.par-lin', render)), det = painel(ctx, () => ['', ...ajustes()]);
    ctx.root.append(h('div.pm-main', conteudo, det.el));
    const tema = () => TEMA[document.getElementById('os').dataset.theme === 'dark' ? 'escuro' : 'claro'], uni = () => (est().cais.unidade || '').trim();
    const naOrdem = () => { if (est().original) return its(); const cheios = its().filter((i) => i.value != null || i.id === editando); const o = [...its()]; return o.sort((a, b) => (cheios.includes(b) ? Number(b.value) || 0 : -1) - (cheios.includes(a) ? Number(a.value) || 0 : -1)); };
    const mudar = (k) => { hist.registrar(k); render(); }, deslizar = (fn) => transicao(tabela, '.par-lin', fn), linhaDe = (id) => tabela.querySelector(`.par-lin[data-id="${CSS.escape(id)}"]`);
    const focar = (id, k = 'nome') => { const c = linhaDe(id)?.querySelector(k === 'nome' ? 'textarea' : '.par-val'); if (!c) return; c.focus(); if (k === 'nome') c.setSelectionRange(c.value.length, c.value.length); linhaDe(id).scrollIntoView({ block: 'nearest' }); };

    // ---------------------------------------------------------------- ações
    function selecionar(id) { if (sel === id) return; sel = id; tabela.querySelectorAll('.par-lin').forEach((l) => l.classList.toggle('sel', l.dataset.id === id)); desenhar(); }
    function nova(x = item()) { its().push(x); sel = x.id; deslizar(() => mudar()); focar(x.id); }
    function apagar(id, quieto) { const i = achar(id), o = naOrdem(), p = o.indexOf(i), viz = o[p - 1] || o[p + 1]; its().splice(its().indexOf(i), 1); sel = null; deslizar(() => mudar()); if (quieto) { if (viz) focar(viz.id); } else if (i.category || i.value) aviso(ctx.root, `“${i.category || 'Causa'}” apagada`, 'Desfazer', hist.desfazer); }
    /** Duas colunas coladas viram causa e valor; uma coluna só, com nomes repetidos, é contada. */
    function colar(i, texto) {
      const c = lerCelulas(texto).filter((l) => l.some(Boolean)), vazio = !i.category.trim() && i.value == null;
      let novos;
      if (c.some((l) => l.length > 1 && lerValor(l[1]) != null)) novos = c.filter((l, n) => l[0] && (lerValor(l[1]) != null || n)).map((l) => item(l[0], lerValor(l[1])));
      else { const m = new Map(); for (const [n] of c) { const k = semAcento(n).trim(); if (!k) continue; const x = m.get(k) || item(n, 0); x.value++; m.set(k, x); } novos = [...m.values()]; if (novos.length === c.length) novos.forEach((x) => { x.value = null; }); else ctx.notificar(`${plural(c.length, 'linha contada', 'linhas contadas')} em ${plural(novos.length, 'causa', 'causas')}.`); }
      if (!novos.length) return;
      const iguais = (x) => its().find((y) => y !== i && semAcento(y.category).trim() === semAcento(x.category).trim());
      for (const x of novos) { const y = iguais(x); if (y && x.value != null) y.value = (Number(y.value) || 0) + x.value; else its().push(x); }
      if (vazio) its().splice(its().indexOf(i), 1);
      sel = null; deslizar(() => mudar());
    }

    // ---------------------------------------------------------------- tabela
    function linha(i, d) {
      const nome = areaViva(i.category, (v) => { i.category = v.replace(/\n/g, ' '); hist.registrar(`nome:${i.id}`); desenhar(); }, { ph: 'Causa ou categoria' });
      const val = h('input.par-val', { value: i.value == null ? '' : num(i.value), placeholder: '0', inputmode: 'decimal', 'aria-label': 'Valor' });
      const ordenar = () => { editando = null; val.value = i.value == null ? '' : num(i.value); const agora = naOrdem().map((x) => x.id).join(), tela = [...tabela.querySelectorAll('.par-lin')].map((x) => x.dataset.id).join(); if (agora !== tela) { const a = document.activeElement, l = a?.closest?.('.par-lin')?.dataset.id, k = a?.matches?.('.par-val') ? 'valor' : 'nome'; deslizar(render); if (l) focar(l, k); } };
      val.addEventListener('input', () => { i.value = val.value.trim() ? Math.max(0, lerValor(val.value) ?? 0) : null; hist.registrar(`valor:${i.id}`); desenhar(); numeros(); });
      for (const c of [nome.campo, val]) {
        c.addEventListener('focus', () => { editando = i.id; selecionar(i.id); if (c === val) val.select(); });
        c.addEventListener('paste', (e) => { const t = e.clipboardData?.getData('text/plain') || ''; if (/\t|\n\s*\S/.test(t)) { e.preventDefault(); colar(i, t); } });
        c.addEventListener('keydown', (e) => {
          const ls = [...tabela.querySelectorAll('.par-lin')], p = ls.indexOf(linhaDe(i.id)), ir = (n) => { if (ls[p + n]) { e.preventDefault(); focar(ls[p + n].dataset.id, c === val ? 'valor' : 'nome'); } };
          if (e.isComposing) return;
          if (e.key === 'Enter') { e.preventDefault(); if (c !== val) focar(i.id, 'valor'); else if (i.category.trim() || i.value != null) { const v = its().find((x) => !x.category.trim() && x.value == null); editando = null; if (v) { deslizar(render); focar(v.id); } else nova(); } else c.blur(); }
          else if (e.key === 'Backspace' && c !== val && !c.value && i.value == null) { e.preventDefault(); apagar(i.id, true); } else if (e.key === 'ArrowUp' && (c === val || !c.selectionEnd)) ir(-1); else if (e.key === 'ArrowDown' && (c === val || c.selectionStart === c.value.length)) ir(1);
        });
      }
      val.addEventListener('blur', () => setTimeout(() => { if (val.isConnected && !linhaDe(i.id)?.contains(document.activeElement)) ordenar(); }, 60)); nome.campo.addEventListener('blur', () => setTimeout(() => { if (val.isConnected && !linhaDe(i.id)?.contains(document.activeElement)) ordenar(); }, 60));
      return h(`div.par-lin${sel === i.id ? '.sel' : ''}${d?.vital ? '.vital' : ''}`, { 'data-id': i.id }, est().original ? h('span.par-alca', { 'data-alca': '', title: 'Arrastar', html: ico(IC.alca) }) : h('i.par-cor'), nome, val, h('span.par-pct', d ? pct(d.pct) : ''), h('span.par-ac', d ? pct(d.ac) : ''), ib('x', 'Apagar', () => apagar(i.id), '.pjx-some'));
    }
    /** Atualiza porcentagens e cores sem refazer as linhas (o cursor continua no campo). */
    function numeros() {
      const c = calcular(est()), m = new Map(c.l.map((x) => [x.id, x]));
      tabela.querySelectorAll('.par-lin').forEach((l) => { const d = m.get(l.dataset.id); l.classList.toggle('vital', !!d?.vital); l.querySelector('.par-pct').textContent = d ? pct(d.pct) : ''; l.querySelector('.par-ac').textContent = d ? pct(d.ac) : ''; });
      const t = tabela.querySelector('.par-total'); if (t) t.textContent = `${/^r\$$/i.test(uni()) ? 'R$ ' : ''}${num(c.total)}`;
    }
    function render() {
      if (hist.novo()) { sel = null; editando = null; }
      const c = calcular(est()), m = new Map(c.l.map((x) => [x.id, x])), y = tabela.querySelector('.par-linhas')?.scrollTop || 0;
      encher(tabela, h('div.par-th', h('span'), h('span', 'Causa'), h('span', TIPOS[est().tipo][0]), h('span', '%'), h('span', 'Acum.'), h('span')), h('div.par-linhas', naOrdem().map((i) => linha(i, m.get(i.id)))), h('button.pm-add', { onclick: () => nova() }, '+ Adicionar causa'), c.l.length ? h('div.par-pe', h('span'), h('span', `Total (${c.l.length})`), h('b.par-total')) : null);
      const l = tabela.querySelector('.par-linhas'); l.scrollTop = y; numeros(); desenhar(); det.render();
    }

    // ---------------------------------------------------------------- gráfico
    function desenhar() {
      const c = calcular(est()), w = quadro.clientWidth - 32, cheio = c.l.length && c.total, titulo = h('input.pm-title-input.par-titulo', { value: est().cais.titulo || '', placeholder: 'Título do gráfico', 'aria-label': 'Título do gráfico' });
      titulo.addEventListener('input', () => { ajuste('titulo', titulo.value, true); if (!ctx.arquivo && titulo.value.trim()) ctx.titulo(titulo.value.trim()); });
      if (!cab.contains(document.activeElement)) encher(cab, titulo, h('p.par-frase'), h('div.par-leg', h('span', h('i', { style: { background: CORES.claro[0] } }), 'Poucas vitais'), h('span', h('i.c'), 'Demais causas'), h('span', h('i.l'), 'Acumulado')));
      const frase = cab.querySelector('.par-frase'), un = uni() && !/^r\$$/i.test(uni()) ? `das ${uni()}` : est().tipo === 'impacto' ? 'do impacto' : 'das ocorrências', real = c.vitais ? Math.round(c.l[c.vitais - 1].ac) : 0;
      frase.textContent = !cheio ? 'Escreva as causas e os valores na tabela. Dá para colar do Excel.' : est().original ? `${c.vitais} de ${plural(c.l.length, 'causa', 'causas')}, na ordem digitada, chegam a ${real}% ${un}.` : c.vitais === 1 ? `Uma única causa responde por ${real}% ${un}.` : `${c.vitais} de ${c.l.length} causas respondem por ${real}% ${un}.`;
      if (w < 60) return;
      const a = Math.max(250, Math.min(estreita(ctx) ? 320 : 900, conteudo.clientHeight - cab.offsetHeight - 78));
      if (!cheio) { pos = []; return encher(grafico, h('div.pm-empty', { html: ico('<path d="M4 16V6M8.5 16V9.5M13 16v-3.5M17 16H3"/><path d="M5 5c4-2 7-2.4 11-2.5"/>') }, h('b', 'O gráfico aparece aqui'), h('span', 'Comece por três ou quatro causas.'), its().length ? null : h('button.btn.primary', { onclick: () => nova() }, 'Adicionar causa'))); }
      const g = graficoPareto(c, { w, a, T: { ...tema(), fundo: tema().escuro ? '#2a2a2d' : '#ffffff' }, unidade: uni(), sel }); pos = g.pos; grafico.innerHTML = g.svg; grafico.dados = c;
    }
    const barraEm = (e) => { const r = grafico.getBoundingClientRect(), x = e.clientX - r.left; return pos.find((p) => Math.abs(x - p.x) <= p.banda / 2); };
    grafico.addEventListener('pointermove', (e) => {
      const p = barraEm(e), d = p && grafico.dados.barras.find((x) => x.id === p.id); dica.hidden = !d; if (!d) return;
      encher(dica, h('b', `${/^r\$$/i.test(uni()) ? 'R$ ' : ''}${num(d.valor)}${uni() && !/^r\$$/i.test(uni()) ? ` ${uni()}` : ''}`), h('span', d.nome), h('small', `${pct(d.pct)} do total, ${pct(d.ac)} acumulado`));
      const l = dica.offsetWidth / 2; dica.style.left = `${clamp(p.x, l, grafico.clientWidth - l)}px`; dica.style.top = `${Math.max(0, p.topo - dica.offsetHeight - 14)}px`;
    });
    grafico.addEventListener('pointerleave', () => { dica.hidden = true; });
    grafico.addEventListener('click', (e) => { const p = barraEm(e); selecionar(p && p.id !== 'outros' ? (sel === p.id ? null : p.id) : null); linhaDe(sel)?.scrollIntoView({ block: 'nearest' }); });

    // ---------------------------------------------------------------- painel Detalhes
    function ajuste(k, v, quieto) { const c = { ...est().cais, [k]: v }; if (!v || (k === 'corte' && v === 80)) delete c[k]; est().cais = c; hist.registrar(`ajuste:${k}`); if (!quieto) det.quieto(render); }
    const chave = (rotulo, on, fn) => h('label.par-chave', h('span', rotulo), h(`button.switch${on ? '.on' : ''}`, { role: 'switch', 'aria-checked': String(!!on), onclick: () => { fn(!on); render(); } }));
    function ajustes() {
      const c = calcular(est()), corte = h('b', `${c.corte}%`), reg = h('input', { type: 'range', min: 50, max: 95, step: 5, value: c.corte, 'aria-label': 'Corte' }), un = h('input.pm-field', { value: est().cais.unidade || '', placeholder: 'Ex.: pedidos, horas, R$', oninput: () => ajuste('unidade', un.value) });
      reg.addEventListener('input', () => { corte.textContent = `${reg.value}%`; ajuste('corte', +reg.value); });
      reg.addEventListener('change', () => det.render());
      return [topoDetalhes('Gráfico', () => det.abrir(false)), group('O que está sendo medido', segmentos(Object.entries(TIPOS).map(([k, [r]]) => [k, r]), est().tipo, (v) => { est().tipo = v; mudar(); })), group('Unidade', un), group('Corte', h('div.par-corte', reg, corte), h('small.of-muted', 'A regra comum é 80%: poucas causas explicam a maior parte do resultado.')),
        group('Barras', chave('Manter a ordem digitada', est().original, (v) => { est().original = v; hist.registrar(); }), chave('Juntar as menores em “Outros”', est().cais.agrupar, (v) => ajuste('agrupar', v, true))), c.vitais ? group('Comece por aqui', c.l.slice(0, Math.min(c.vitais, 6)).map((i) => h('div.par-top', h('span', i.nome), h('b', pct(i.pct))))) : null].filter(Boolean);
    }

    tabela.addEventListener('click', (e) => { const l = e.target.closest('.par-lin'); if (l) selecionar(l.dataset.id); });
    arrastavel(tabela, { item: '.par-lin', lista: '.par-linhas', soAlca: true, reto: true, classe: 'pm-pareto', aoSoltar(s) { const i = achar(s.el.dataset.id); its().splice(its().indexOf(i), 1); its().splice(posicaoSolta(its(), s, '.par-lin'), 0, i); mudar(); } });
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      const o = naOrdem(), p = o.findIndex((i) => i.id === sel), passo = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[e.key];
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); nova(); } else if (passo && o.length) { e.preventDefault(); selecionar(o[p < 0 ? 0 : clamp(p + passo, 0, o.length - 1)].id); linhaDe(sel)?.scrollIntoView({ block: 'nearest' }); }
      else if (sel && e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); focar(sel); } else if (sel && (e.key === 'Delete' || e.key === 'Backspace')) { e.preventDefault(); apagar(sel); } else if (e.key === 'Escape') selecionar(null);
    });
    const ro = new ResizeObserver(() => { const t = `${quadro.clientWidth}x${conteudo.clientHeight}`; if (t !== tamanho) { tamanho = t; desenhar(); } }); ro.observe(conteudo); ro.observe(quadro);
    const mo = new MutationObserver(desenhar); mo.observe(document.getElementById('os'), { attributes: true, attributeFilter: ['data-theme'] });
    const sair = wm.on('close', (w) => { if (w === ctx.win) { sair(); ro.disconnect(); mo.disconnect(); } });
    const dados = () => [['Causa', TIPOS[est().tipo][0], '% do total', '% acumulado', `Dentro do corte de ${calcular(est()).corte}%`], ...calcular(est()).l.map((i) => [i.nome, i.valor, +i.pct.toFixed(1), +i.ac.toFixed(1), i.vital ? 'Sim' : ''])];
    const nome = () => (ctx.arquivo ? nomeDoc(ctx) : est().cais.titulo || nomeDoc(ctx));
    return {
      render, foco: () => { if (!its().length) nova(); },
      barra: [bigBtn('plus', 'Causa', () => nova()), det.btn],
      menus: () => ({ Editar: menuEditar(hist), Gráfico: [{ label: 'Nova causa', shortcut: 'N', action: () => nova() }, { label: 'Apagar causa', shortcut: '⌫', disabled: !sel, action: () => apagar(sel) }, { sep: true }, { label: 'Manter a ordem digitada', checked: est().original, action: () => { est().original = !est().original; mudar(); } }, { label: 'Juntar as menores em “Outros”', checked: !!est().cais.agrupar, action: () => { ajuste('agrupar', !est().cais.agrupar); render(); } }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => det.abrir() }] }),
      exportar: [...exportarDesenho(() => paraArquivo(est()), nome), { sep: true }, ...exportarTabela(dados, nome, [40, 14, 12, 14, 26])],
      imprimir: () => folha(est().cais.titulo || nomeDoc(ctx), `${hojeExtenso()} · ${escHTML(cab.querySelector('.par-frase').textContent)}`, '.m svg{width:100%;height:auto;max-height:11.5cm}table{margin-top:12px}td:nth-child(n+2),th:nth-child(n+2){text-align:right}.v td{font-weight:600}.v td:first-child{border-left:4px solid #007aff}', `<div class="m">${graficoPareto(calcular(est()), { w: 1000, a: 460, T: TEMA.claro, unidade: uni() }).svg}</div><table><thead><tr>${dados()[0].slice(0, 4).map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${calcular(est()).l.map((i) => `<tr${i.vital ? ' class="v"' : ''}><td>${escHTML(i.nome)}</td><td>${num(i.valor)}</td><td>${pct(i.pct)}</td><td>${pct(i.ac)}</td></tr>`).join('')}</tbody></table>`, true),
    };
  },
};

/** Corte sempre numérico: ele entra no desenho. */
function ajustesOk(c) { const { corte, ...r } = c && typeof c === 'object' ? c : {}, n = Number(corte); return n >= 50 && n <= 95 ? { ...r, corte: n } : r; }

const ESTILO = `
.pm-pareto .of-inspector { width: 262px; } .par-conteudo { display: grid; grid-template-columns: minmax(330px, 400px) minmax(0, 1fr); gap: 16px; align-items: start; padding: 16px 18px 24px; } .par-tab { padding: 4px 0 6px; overflow: hidden; display: flex; flex-direction: column; max-height: calc(100cqh - 40px); } .par-quadro { padding: 14px 16px 12px; min-width: 0; }
.par-th, .par-lin, .par-pe { display: grid; grid-template-columns: 20px minmax(90px, 1fr) 78px 52px 56px 24px; align-items: center; gap: 2px; padding: 0 8px; } .par-th { font-size: 11.5px; font-weight: 600; color: var(--text-2); height: 30px; border-bottom: 1px solid var(--pm-line); flex: none; } .par-th span:nth-child(2) { padding-left: 6px; } .par-th span:nth-child(n+3) { text-align: right; } .par-th span:nth-child(3) { padding-right: 6px; } .par-linhas { position: relative; overflow-y: auto; min-height: 0; }
.par-lin { min-height: 34px; line-height: 18px; border-bottom: 1px solid var(--pm-line); background: var(--pm-card); } .par-lin:hover { background: color-mix(in srgb, var(--text) 3%, var(--pm-card)); } .par-lin.sel { background: color-mix(in srgb, var(--accent) 11%, var(--pm-card)); } .par-cor { width: 9px; height: 9px; border-radius: 2.5px; background: #c7c7cc; margin-left: 5px; } #os[data-theme="dark"] .par-cor { background: #5a5a5e; } #os .par-lin.vital .par-cor { background: #007aff; } .par-lin.vital .qld-viva { font-weight: 600; } .par-alca { display: grid; place-items: center; height: 26px; color: var(--text-3); } .par-alca svg { width: 14px; height: 14px; }
.par-val { width: 100%; border: 0; background: none; outline: none; border-radius: 6px; font: 600 13px var(--font); color: var(--text); text-align: right; padding: 4px 6px; font-variant-numeric: tabular-nums; } .par-val:hover { background: var(--hover); } .par-val:focus { background: var(--win-bg); box-shadow: 0 0 0 2.5px rgba(var(--accent-rgb), .5); } .par-val::placeholder { color: var(--text-3); font-weight: 400; } .par-pct, .par-ac { text-align: right; font-size: 12px; color: var(--text-2); font-variant-numeric: tabular-nums; } .par-tab .pm-add { padding: 8px 14px 8px 36px; border-radius: 0; flex: none; } .par-pe { font-size: 12px; color: var(--text-2); height: 30px; border-top: 1px solid var(--pm-line); flex: none; } .par-pe span { padding-left: 6px; } .par-pe b { text-align: right; padding-right: 6px; color: var(--text); font-size: 13px; font-variant-numeric: tabular-nums; }
.par-titulo { font-size: 20px; } .par-titulo::placeholder { color: var(--text-3); } .par-frase { margin: 3px 0 8px; color: var(--text-2); font-size: 13.5px; } .par-leg { display: flex; flex-wrap: wrap; gap: 4px 16px; font-size: 11.5px; color: var(--text-2); margin-bottom: 10px; } .par-leg span { display: inline-flex; align-items: center; gap: 6px; } .par-leg i { width: 10px; height: 10px; border-radius: 3px; background: #c7c7cc; } #os[data-theme="dark"] .par-leg .c { background: #5a5a5e; } .par-leg .l { height: 2.5px; width: 14px; background: #ff9500; }
.par-palco { position: relative; } .par-graf svg { display: block; width: 100%; height: auto; } .par-graf .pm-empty { min-height: 320px; } .par-graf .pm-empty svg { width: 44px; height: 44px; } .par-graf .btn { height: 26px; margin-top: 6px; } .par-dica { position: absolute; transform: translateX(-50%); pointer-events: none; background: var(--material-strong); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--material-border), 0 6px 20px rgba(0, 0, 0, .2); border-radius: 9px; padding: 7px 11px; z-index: 4; max-width: 230px; width: max-content; } .par-dica b { display: block; font-size: 15px; } .par-dica span { display: block; } .par-dica small { color: var(--text-2); }
.par-chave { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 12.5px; padding: 2px 0; } .par-corte { display: flex; align-items: center; gap: 10px; } .par-corte input { flex: 1; min-width: 0; accent-color: var(--accent); } .par-corte b { font-variant-numeric: tabular-nums; } .par-top { display: flex; justify-content: space-between; gap: 10px; font-size: 12.5px; } .par-top b { font-weight: 600; } .par-mini { position: absolute; inset: 10px 6px 4px; }
.pm-pareto .pm-main { container-type: size; } @container pjx (max-width: 860px) { .par-conteudo { grid-template-columns: 1fr; padding: 12px 12px 60px; } .par-quadro { order: -1; } .par-tab { max-height: none; } }
`;
