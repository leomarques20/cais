// SWOT — análise de forças, fraquezas, oportunidades e ameaças.
// Arquivo .swot compatível com o PMOS: cada quadrante é um texto com um item por linha.
// O Cais guarda também "cais" com o impacto de cada item (o PMOS ignora essa chave).
import { h } from '../../util.js';
import { estilo, campoTexto, bigBtn, menuEm, novoId } from './kit.js';
import { group, select, escHTML } from '../escritorio/comum.js';

const QUAD = [
  { k: 'strengths', nome: 'Forças', sub: 'Internas, a favor', cor: '#34c759', ph: 'Ponto forte interno', ic: '<path d="M10 2.5 16 5v5c0 4-2.7 6.4-6 7.5C6.7 16.4 4 14 4 10V5z"/><path d="m7.5 10 2 2 3.5-4"/>' },
  { k: 'weaknesses', nome: 'Fraquezas', sub: 'Internas, contra', cor: '#ff3b30', ph: 'Ponto fraco interno', ic: '<path d="M10 3v7M10 14v.5"/><path d="M4 17h12L10 3z" fill="none"/>' },
  { k: 'opportunities', nome: 'Oportunidades', sub: 'Externas, a favor', cor: '#007aff', ph: 'Fator externo positivo', ic: '<path d="M4 14 9 9l3 3 5-6M13 6h4v4"/>' },
  { k: 'threats', nome: 'Ameaças', sub: 'Externas, contra', cor: '#ff9500', ph: 'Fator externo negativo', ic: '<path d="M11 2 5 11h4l-1 7 7-10h-5z"/>' },
];
const IMPACTO = { alto: ['Alto', '#ff3b30'], medio: ['Médio', '#ff9500'], baixo: ['Baixo', '#8e8e93'] };
const item = (text = '', impact = 'medio') => ({ id: novoId('si'), text, impact });
const vazio = () => Object.fromEntries(QUAD.map((q) => [q.k, []]));
const modelo = (d) => () => Object.fromEntries(QUAD.map((q) => [q.k, (d[q.k] || []).map((t) => (Array.isArray(t) ? item(...t) : item(t)))]));
const mini = (d) => `<div class="sw-mini">${QUAD.map((q) => `<div style="border-top:4px solid ${q.cor}"><b style="color:${q.cor}">${q.nome}</b>${(d[q.k] || []).slice(0, 4).map((t) => `<i>${escHTML(Array.isArray(t) ? t[0] : t)}</i>`).join('')}</div>`).join('')}</div>`;
const M_PROJETO = { strengths: [['Equipe experiente', 'alto'], 'Patrocínio da direção'], weaknesses: [['Dependência de um fornecedor', 'alto'], 'Documentação incompleta'], opportunities: ['Novo orçamento no próximo ano', 'Integração com outros sistemas'], threats: [['Mudança de legislação', 'medio'], 'Prazo apertado'] };
const M_CARREIRA = { strengths: ['Conhecimento técnico', 'Boa comunicação'], weaknesses: ['Pouca experiência em gestão'], opportunities: ['Curso oferecido pela empresa'], threats: ['Automação de tarefas da função'] };

export default {
  id: 'swot', nome: 'SWOT', ext: 'swot', nomeDoc: 'Análise SWOT', largura: 1060, altura: 720,
  vazio,
  ler(texto) {
    const raw = JSON.parse(texto);
    const out = vazio();
    for (const q of QUAD) {
      const rico = raw.cais?.[q.k];
      const v = rico || raw[q.k];
      if (Array.isArray(v)) out[q.k] = v.map((x) => (typeof x === 'string' ? item(x) : { id: x.id || novoId('si'), text: x.text || '', impact: x.impact in IMPACTO ? x.impact : 'medio' }));
      else if (typeof v === 'string') out[q.k] = v.split('\n').map((l) => l.replace(/^[-•*]\s*/, '').trim()).filter(Boolean).map((t) => item(t));
    }
    return out;
  },
  gravar(e) {
    const out = {};
    for (const q of QUAD) out[q.k] = e[q.k].map((i) => i.text).filter(Boolean).join('\n');
    out.cais = Object.fromEntries(QUAD.map((q) => [q.k, e[q.k].map(({ text, impact }) => ({ text, impact }))]));
    return out;
  },
  modelos: [
    { nome: 'Em branco', preview: mini({}), estado: vazio },
    { nome: 'Projeto', preview: mini(M_PROJETO), estado: modelo(M_PROJETO) },
    { nome: 'Carreira', preview: mini(M_CARREIRA), estado: modelo(M_CARREIRA) },
  ],

  montar(ctx) {
    estilo('swot', CSS);
    let sel = null; // { k, id }
    const grade = h('div.pm-grid.c2.sw-grade');
    const conteudo = h('div.pm-content', grade);
    const inspetor = h('aside.of-inspector');
    ctx.root.append(h('div.pm-main', conteudo, inspetor));
    ctx.root.classList.add('ins-on');

    const achar = (k, id) => ctx.estado[k].find((i) => i.id === id);
    const remover = (k, id) => { ctx.estado[k] = ctx.estado[k].filter((i) => i.id !== id); if (sel?.id === id) sel = null; ctx.mudou(); render(); };
    const adicionar = (k, depoisDe = null) => {
      const novo = item(); const l = ctx.estado[k];
      const i = depoisDe ? l.findIndex((x) => x.id === depoisDe) + 1 : l.length;
      l.splice(i, 0, novo); sel = { k, id: novo.id }; ctx.mudou(); render();
      grade.querySelector(`[data-id="${novo.id}"] input`)?.focus();
    };

    function cartao(q) {
      const itens = ctx.estado[q.k];
      const lista = h('div.pm-list.sw-lista', { 'data-k': q.k }, ...itens.map((it) => {
        const [, corImp] = IMPACTO[it.impact] || IMPACTO.medio;
        const campo = campoTexto(it.text, (v) => { it.text = v; ctx.mudou(); atualizarResumo(); }, { placeholder: q.ph, aoEnter: () => adicionar(q.k, it.id) });
        campo.addEventListener('focus', () => { sel = { k: q.k, id: it.id }; grade.querySelectorAll('.pm-row.sel').forEach((r) => r.classList.remove('sel')); linha.classList.add('sel'); renderInspetor(); });
        campo.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !campo.value) { e.preventDefault(); remover(q.k, it.id); } });
        const linha = h(`div.pm-row${sel?.id === it.id ? '.sel' : ''}`, { draggable: true, 'data-id': it.id, 'data-k': q.k },
          h('span.pm-dot', { style: { '--c': corImp }, title: `Impacto ${IMPACTO[it.impact]?.[0].toLowerCase()}` }), h('span.pm-grow', campo),
          h('button.pm-ib.sw-x', { title: 'Apagar', onclick: () => remover(q.k, it.id), html: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m6 6 8 8M14 6l-8 8"/></svg>' }));
        return linha;
      }));
      const c = h('section.pm-card.sw-card', { style: { '--c': q.cor } },
        h('h3', h('span.sw-ic', { html: `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${q.ic}</svg>` }), h('span', q.nome, h('small', q.sub)), h('span.pm-badge', { style: { '--c': q.cor, marginLeft: 'auto' } }, String(itens.length))),
        lista, h('button.pm-add', { onclick: () => adicionar(q.k) }, '+ Adicionar'));
      // arrastar entre quadrantes
      lista.addEventListener('dragover', (e) => { e.preventDefault(); c.classList.add('pm-drop'); });
      lista.addEventListener('dragleave', () => c.classList.remove('pm-drop'));
      lista.addEventListener('drop', (e) => {
        e.preventDefault(); c.classList.remove('pm-drop');
        const d = JSON.parse(e.dataTransfer.getData('text/x-swot') || 'null'); if (!d) return;
        const it = achar(d.k, d.id); if (!it) return;
        ctx.estado[d.k] = ctx.estado[d.k].filter((x) => x !== it);
        const alvo = e.target.closest('.pm-row');
        const l = ctx.estado[q.k]; const pos = alvo ? l.findIndex((x) => x.id === alvo.dataset.id) : l.length;
        l.splice(pos < 0 ? l.length : pos, 0, it);
        sel = { k: q.k, id: it.id }; ctx.mudou(); render();
      });
      lista.addEventListener('dragstart', (e) => { const r = e.target.closest('.pm-row'); if (!r) return; e.dataTransfer.setData('text/x-swot', JSON.stringify({ k: r.dataset.k, id: r.dataset.id })); r.classList.add('pm-dragging'); });
      lista.addEventListener('dragend', () => grade.querySelectorAll('.pm-dragging').forEach((r) => r.classList.remove('pm-dragging')));
      return c;
    }

    function atualizarResumo() { if (!sel) renderInspetor(); }
    function renderInspetor() {
      const n = (k) => ctx.estado[k].filter((i) => i.text.trim()).length;
      const it = sel && achar(sel.k, sel.id);
      const linha = (rotulo, v, cor) => h('div.sw-res', h('span.pm-dot', { style: { '--c': cor } }), h('span', rotulo), h('b', String(v)));
      inspetor.replaceChildren(...[
        it ? group('Item selecionado', select(Object.entries(IMPACTO).map(([v, [l]]) => [v, `Impacto ${l.toLowerCase()}`]), it.impact, (v) => { it.impact = v; ctx.mudou(); render(); }),
          select(QUAD.map((q) => [q.k, `Mover para ${q.nome}`]), sel.k, (k) => { ctx.estado[sel.k] = ctx.estado[sel.k].filter((x) => x !== it); ctx.estado[k].push(it); sel = { k, id: it.id }; ctx.mudou(); render(); })) : null,
        group('Resumo', ...QUAD.map((q) => linha(q.nome, n(q.k), q.cor))),
        group('Equilíbrio', linha('Fatores internos', n('strengths') + n('weaknesses'), '#5856d6'), linha('Fatores externos', n('opportunities') + n('threats'), '#30b0c7'),
          linha('A favor', n('strengths') + n('opportunities'), '#34c759'), linha('Contra', n('weaknesses') + n('threats'), '#ff3b30')),
        group('Alto impacto', ...QUAD.flatMap((q) => ctx.estado[q.k].filter((i) => i.impact === 'alto' && i.text).map((i) => h('div.of-line', { style: { borderLeft: `3px solid ${q.cor}`, paddingLeft: '7px', margin: '3px 0' } }, i.text))))].filter(Boolean));
    }
    function render() { grade.replaceChildren(...QUAD.map(cartao)); renderInspetor(); }

    const alternar = () => { ctx.root.classList.toggle('ins-on'); btnF.classList.toggle('on', ctx.root.classList.contains('ins-on')); };
    const btnF = bigBtn('format', 'Detalhes', alternar); btnF.classList.add('on');
    return {
      render,
      barra: [bigBtn('plus', 'Item', (e) => menuEm(e.currentTarget, QUAD.map((q) => ({ label: q.nome, action: () => adicionar(q.k) })))), btnF],
      menus: () => ({ Item: [...QUAD.map((q) => ({ label: `Adicionar em ${q.nome}`, action: () => adicionar(q.k) })), { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: alternar }] }),
      imprimir: () => `<style>@page{size:A4 landscape;margin:1.4cm}body{font:11pt -apple-system,Helvetica,Arial;color:#1d1d1f}h1{font-size:20pt;margin:0 0 12px}.g{display:grid;grid-template-columns:1fr 1fr;gap:12px}.q{border:1px solid #d1d1d6;border-top:5px solid var(--c);border-radius:8px;padding:10px 14px;min-height:6.5cm}.q h2{font-size:13pt;margin:0 0 6px;color:var(--c)}.q li{margin:4px 0}.alto{font-weight:700}</style><h1>${escHTML(ctx.win.title.replace(/ — Editado$/, ''))}</h1><div class="g">${QUAD.map((q) => `<div class="q" style="--c:${q.cor}"><h2>${q.nome}</h2><ul>${ctx.estado[q.k].filter((i) => i.text).map((i) => `<li class="${i.impact}">${escHTML(i.text)}</li>`).join('')}</ul></div>`).join('')}</div>`,
    };
  },
};

const CSS = `
.sw-grade { grid-auto-rows: minmax(250px, auto); }
.sw-card { border-top: 4px solid var(--c); display: flex; flex-direction: column; }
.sw-card h3 small { display: block; font-weight: 400; font-size: 11.5px; color: var(--text-2); }
.sw-ic { width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; color: #fff; background: var(--c); flex: none; }
.sw-ic svg { width: 18px; height: 18px; }
.sw-lista { flex: 1; min-height: 40px; }
.sw-x { opacity: 0; } .pm-row:hover .sw-x, .pm-row.sel .sw-x { opacity: 1; }
.sw-res { display: flex; align-items: center; gap: 8px; font-size: 12.5px; padding: 2px 0; } .sw-res b { margin-left: auto; }
.sw-mini { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; padding: 6px; background: #f5f5f7; font: 6px/1.3 -apple-system, Helvetica; color: #333; text-align: left; }
.sw-mini > div { background: #fff; border-radius: 3px; padding: 3px; overflow: hidden; } .sw-mini b { display: block; font-size: 6.5px; } .sw-mini i { display: block; font-style: normal; white-space: nowrap; }
`;
