import { h, isTouch } from '../../util.js';
import { showMenu, closeMenu } from '../../system.js';
import { openWebApp } from '../../core.js';
import { estilo, bigBtn, novoId, hojeISO, dataBR } from './kit.js';
import { escHTML, ico } from '../escritorio/comum.js';
import {
  IC, aoColarLinhas, areaAuto, arrastavel, aviso, baixarCSV, biblioteca, busca, dataOk, encher, escolherData, estiloComum, focarTexto, historico, ib, interpretar, marca, meioDia, menuEditar, nomeDoc,
  paleta, plural, popover, rotuloData, salvarSozinho, semAcento, somaDias, teclas, textoEditavel, tomPrazo, transicao,
} from './kanban.js';

const SIMBOLOS = {
  chama: '<path d="M10.3 2.8c.8 2.8 4.2 4.1 4.2 8a4.5 4.5 0 0 1-9 0c0-2 .9-2.9 1.5-4.3.7.9 1.3 1.2 1.9 1 .6-1.5.5-3.2 1.4-4.7z"/>', gota: '<path d="M10 3c2.8 3.3 4.7 5.8 4.7 8.4a4.7 4.7 0 0 1-9.4 0C5.3 8.8 7.2 6.3 10 3z"/>',
  livro: '<path d="M10 5.5C8 4 5.5 3.9 3.5 4.5V15c2-.6 4.5-.5 6.5 1 2-1.5 4.5-1.6 6.5-1V4.5c-2-.6-4.5-.5-6.5 1zM10 5.5V16"/>', haltere: '<path d="M7 10h6M4.8 6.5v7M7 5v10M13 5v10M15.2 6.5v7M3 8.8v2.4M17 8.8v2.4"/>',
  folha: '<path d="M4.5 15.5c0-7 4-11 11.5-11 0 7.5-4 11.5-9.5 10.5M4.5 15.5c1.5-3.5 4-6 7-7.5"/>', lua: '<path d="M15.8 12A6.3 6.3 0 0 1 8 4.2a6.3 6.3 0 1 0 7.8 7.8z"/>', lapis: '<path d="M4 16l.9-3.7L13.5 3.7l2.8 2.8L7.7 15.1z"/>',
  maca: '<path d="M10 6.5c-1.5-1.2-5-1-5 3.3 0 3.5 2.2 6.2 3.7 6.2.6 0 .8-.3 1.3-.3s.7.3 1.3.3c1.5 0 3.7-2.7 3.7-6.2 0-4.3-3.5-4.5-5-3.3zM10 6.5c0-1.5.7-2.8 2-3.3"/>', pulso: '<path d="M3 10.5h3.2l1.8-5 3.2 9 2-4H17"/>',
  coracao: '<path d="M10 16C6 13 3.5 10.8 3.5 8A3.3 3.3 0 0 1 10 7a3.3 3.3 0 0 1 6.5 1c0 2.8-2.5 5-6.5 8z"/>', sol: '<circle cx="10" cy="10" r="3.2"/><path d="M10 3v1.5M10 15.5V17M3 10h1.5M15.5 10H17M5.1 5.1l1 1M13.9 13.9l1 1M5.1 14.9l1-1M13.9 6.1l1-1"/>',
  nota: '<path d="M8 14.5V5l7.5-1.5V13"/><circle cx="6.2" cy="14.5" r="1.8"/><circle cx="13.7" cy="13" r="1.8"/>', moeda: '<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5v7M12 8c-.5-.6-1.2-.8-2-.8-1.1 0-1.9.5-1.9 1.4 0 2 3.9 1 3.9 2.9 0 .9-.9 1.4-2 1.4-.9 0-1.7-.3-2.1-1"/>', estrela: '<path d="m10 3.5 2 4.2 4.6.5-3.4 3.1 1 4.5L10 13.5l-4.2 2.3 1-4.5-3.4-3.1L8 7.7z"/>',
};
const PALPITES = [
  [/agua|hidrat/, 'gota'], [/\bler\b|livro|leitura|pagina/, 'livro'], [/academia|trein|exerc|muscula|alonga/, 'haltere'], [/medit|respir|yoga|oracao|orar|rezar/, 'folha'],
  [/dorm|sono|acord/, 'lua'], [/estud|escrev|curso|ingles|idioma/, 'lapis'], [/fruta|comer|dieta|salada|cozinh/, 'maca'], [/caminh|corr|pedal|bicicl|passo/, 'pulso'],
  [/famil|filh|ligar|mae|pai/, 'coracao'], [/music|viol|piano|cantar/, 'nota'], [/econom|gasto|finan/, 'moeda']
];
const TONS = ['#34c759', '#007aff', '#ff9500', '#af52de', '#ff2d55', '#30b0c7', '#5856d6', '#a2845e'];
const IDEIAS = [['Beber água', '#007aff'], ['Ler 20 minutos', '#af52de'], ['Caminhar', '#34c759'], ['Meditar', '#30b0c7'], ['Dormir cedo', '#5856d6'], ['Comer fruta', '#ff2d55']];
const QUADRO = { todo: ['Para Fazer', '#8e8e93'], doing: ['Em Andamento', '#007aff'], done: ['Concluído', '#34c759'] };
const ROTINA = { morning: ['Rotina da manhã', 'sol', '#ff9500'], evening: ['Rotina da noite', 'lua', '#5856d6'] };
const semana = (iso) => meioDia(iso).getDay();
const lista = (v) => (Array.isArray(v) ? v : []);
/** "05/12/2026, 22:02:41" (formato do PMOS) → Date, ou null. */
const dataDiario = (s) => { const m = /^(\d{2})\/(\d{2})\/(\d{4}),?\s+(\d{2}):(\d{2})/.exec(String(s)); return m ? new Date(+m[3], m[2] - 1, +m[1], +m[4], +m[5]) : null; };
const urlOk = (u) => { const s = String(u || '').trim(); return /^https?:\/\//i.test(s) ? s : /^[a-z][\w+.-]*:/i.test(s) ? '' : s && `https://${s}`; };

const def = {
  id: 'habitos', nome: 'Hábitos', ext: 'habitos', nomeDoc: 'Novo Plano', largura: 1090, altura: 730,
  vazio: () => ({ planner: [], kanban: { todo: [], doing: [], done: [] }, habits: [], habitLog: {}, routines: { morning: [], evening: [] }, journal: [], links: [] }),
  ler(texto) {
    const r = JSON.parse(texto);
    if (!r || typeof r !== 'object' || Array.isArray(r)) throw new Error('não é um arquivo do Hábitos');
    const obj = (l, p) => lista(l).filter((x) => x && typeof x === 'object').map((x) => ({ ...x, id: String(x.id || novoId(p)), text: String(x.text ?? '') })), habits = obj(r.habits, 'h');
    return {
      ...r, planner: obj(r.planner, 'p').map((t) => ({ ...t, date: dataOk(t.date), done: !!t.done })), kanban: Object.fromEntries(Object.keys(QUADRO).map((k) => [k, obj(r.kanban?.[k], 'k')])), habits,
      habitLog: {
        ...r.habitLog, ...Object.fromEntries(habits.map((x) => [x.id, lista(r.habitLog?.[x.id]).filter(dataOk)]))
      }, routines: { morning: lista(r.routines?.morning).map(String), evening: lista(r.routines?.evening).map(String) },
      journal: lista(r.journal).filter(Boolean).map((e) => ({ ...e, date: String(e.date ?? ''), text: String(e.text ?? '') })), links: lista(r.links).filter(Boolean).map((l) => ({ ...l, title: String(l.title ?? ''), url: String(l.url ?? '') })),
    };
  },
  gravar(e) {
    const corte = somaDias(hojeISO(), -60), rot = Object.fromEntries(Object.entries(e.cais?.rotinas || {}).filter(([d, v]) => d >= corte && (v.morning?.length || v.evening?.length)));
    const { cais, ...r } = e, extra = { ...cais, rotinas: Object.keys(rot).length ? rot : undefined };
    return { ...r, planner: e.planner.filter((t) => t.text.trim()), habits: e.habits.filter((x) => x.text.trim() || e.habitLog[x.id]?.length), ...(Object.values(extra).some((v) => v != null) ? { cais: extra } : {}) };
  },

  montar(ctx) {
    estiloComum(ctx.root); estilo('habitos', ESTILO); salvarSozinho(ctx, 'habitos');
    let visao = 'hoje', dia = hojeISO(), ano = +hojeISO().slice(0, 4), filtro = '', feitos = new Map(), agora = '';
    const lado = h('nav.pm-side.hbt-lado'), fichas = h('div.hbt-fichas'), corpo = h('div.pm-content.hbt-corpo');
    ctx.root.append(fichas, h('div.pm-main', lado, corpo));
    const hist = historico(ctx, () => render()), e = () => ctx.estado, hs = () => e().habits;
    const mudar = (k) => { hist.registrar(k); render(); }, ir = (v) => {
      visao = v;
      filtro = '';
      if (v === 'hoje') dia = hojeISO();
      ano = +hojeISO().slice(0, 4);
      render();
      corpo.scrollTop = 0;
    };
    const cor = (x) => x.cais?.cor || TONS[Math.max(0, hs().indexOf(x)) % TONS.length], simb = (x) => SIMBOLOS[x.cais?.simbolo] || SIMBOLOS[PALPITES.find(([r]) => r.test(semAcento(x.text)))?.[1]] || SIMBOLOS.chama;
    const log = (x) => {
      if (!feitos.has(x.id)) feitos.set(x.id, new Set(e().habitLog[x.id] || []));
      return feitos.get(x.id);
    }, feito = (x, d) => log(x).has(d), previsto = (x, d) => !x.cais?.dias?.length || x.cais.dias.includes(semana(d));

    // ---------------------------------------------------------------- contas
    function sequencia(x) {
      let d = hojeISO(), n = 0;
      if (!feito(x, d)) d = somaDias(d, -1);
      for (let i = 0; i < 4000; i++, d = somaDias(d, -1)) { if (feito(x, d)) n++; else if (previsto(x, d)) break; } return n;
    }
    function melhor(x) {
      const l = [...log(x)].sort();
      let m = 0, n = 0;
      if (!l.length) return 0;
      for (let d = l[0], f = hojeISO(), i = 0; d <= f && i < 4000; d = somaDias(d, 1), i++) { if (feito(x, d)) m = Math.max(m, ++n); else if (previsto(x, d) && d !== f) n = 0; } return m;
    }
    /** Parte cumprida nos últimos n dias previstos (conta a partir do primeiro registro). */
    function taxa(x, n = 30) {
      const ini = [...log(x)].sort()[0];
      let ok = 0, t = 0;
      for (let i = 0; i < n; i++) {
        const d = somaDias(hojeISO(), -i);
        if (!ini || d < ini) break;
        if (i === 0 && !feito(x, d)) continue;
        if (previsto(x, d)) t++;
        if (feito(x, d)) ok++;
      } return t ? Math.min(100, Math.round((ok / t) * 100)) : 0;
    }
    const doDia = (d) => {
      const p = hs().filter((x) => previsto(x, d) || feito(x, d)), ok = p.filter((x) => feito(x, d)).length;
      return { ok, total: p.length, r: p.length ? ok / p.length : 0 };
    };
    function alternar(x, d) { if (d > hojeISO()) return; const l = e().habitLog[x.id] ||= [], i = l.indexOf(d); if (i >= 0) l.splice(i, 1); else l.push(d); agora = x.id; mudar(); agora = ''; }
    const novoHabito = (text = '', c) => {
      const x = { id: novoId('h'), text, ...(c ? { cais: { cor: c } } : {}) };
      hs().push(x);
      e().habitLog[x.id] = [];
      hist.registrar();
      if (!text) { visao = `h:${x.id}`; render(); focarTexto(corpo.querySelector('.hbt-nome')); } else render();
    };
    function apagar(x) {
      const i = hs().indexOf(x);
      hs().splice(i, 1);
      delete e().habitLog[x.id];
      if (visao === `h:${x.id}`) visao = 'hoje';
      mudar();
      aviso(ctx.root, `“${x.text || 'Hábito'}” apagado com o histórico`, 'Desfazer', hist.desfazer);
    }
    function menuHabito(x, px, py) {
      const i = hs().indexOf(x), mover = (n) => { hs().splice(i, 1); hs().splice(i + n, 0, x); mudar(); };
      showMenu(
        [
          { label: 'Ver histórico', action: () => ir(`h:${x.id}`) }, { label: feito(x, dia) ? 'Desmarcar' : 'Marcar como feito', action: () => alternar(x, dia) }, { sep: true },
          { label: 'Mover para cima', disabled: !i, action: () => mover(-1) }, { label: 'Mover para baixo', disabled: i === hs().length - 1, action: () => mover(1) }, { sep: true },
          { label: 'Apagar hábito', action: () => apagar(x) }
        ],
        px, py
      );
    }

    // ---------------------------------------------------------------- peças
    const selo = (x, g = '') => h(`span.hbt-ic${g}`, { style: { '--c': cor(x) }, html: ico(simb(x)) });
    const anel = (r, c, txt, tam = 64, esp = 7) => {
      const R = (tam - esp) / 2, C = 2 * Math.PI * R;
      return h(
        'div.hbt-anel',
        {
          style: { width: `${tam}px`, height: `${tam}px` },
          html: `<svg viewBox="0 0 ${tam} ${tam}" fill="none" stroke-width="${esp}"><circle cx="${tam / 2}" cy="${tam / 2}" r="${R}" stroke="var(--pm-line)"/>${r > 0 ? `<circle cx="${tam / 2}" cy="${tam / 2}" r="${R}" stroke="${c}" stroke-linecap="round" stroke-dasharray="${r * C} ${C}" transform="rotate(-90 ${tam / 2} ${tam / 2})"/>` : ''}</svg>`
        },
        h('b', txt)
      );
    };
    const cabecalho = (t, sub, ...dir) => h('div.pm-head', h('div', h('h1', t), sub ? h('div.pm-sub', sub) : null), dir.length ? h('div.pm-actions', dir) : null);
    const tile = (l, v, s) => h('div.pm-stat', h('small', l), h('b', String(v)), s ? h('span.hbt-nota', s) : null);
    const bolinhas = (x, fim) => h(
      'div.hbt-sem',
      Array.from({ length: 7 }, (_, i) => somaDias(fim, i - 6)).map((d) => h(
        `button${feito(x, d) ? '.on' : ''}${previsto(x, d) ? '' : '.folga'}${d === dia ? '.sel' : ''}`,
        {
          title: dataBR(d), 'aria-label': `${x.text}, ${dataBR(d)}`, 'aria-pressed': String(feito(x, d)), style: { '--c': cor(x) }, onclick: (ev) => { ev.stopPropagation(); alternar(x, d); }
        },
        h('small', meioDia(d).toLocaleDateString('pt-BR', { weekday: 'narrow' })), h('i', { html: ico(IC.certo) })
      ))
    );
    function mapa(nivel, aoClicar, c, dica) {
      const hoje = hojeISO(), ini = somaDias(`${ano}-01-01`, -semana(`${ano}-01-01`)), dias = [], meses = [];
      for (let d = ini, i = 0; d.slice(0, 4) <= String(ano); d = somaDias(d, 1), i++) {
        const fora = d.slice(0, 4) !== String(ano);
        if (!fora && d.endsWith('-01')) meses.push(h('span', { style: { gridColumn: `${Math.floor(i / 7) + 1} / span 4` } }, meioDia(d).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '')));
        const n = fora || d > hoje ? 0 : nivel(d);
        dias.push(fora ? h('i.fora') : h(
          `i${d > hoje ? '.futuro' : ''}${d === hoje ? '.hoje' : ''}`,
          {
            title: d > hoje ? null : `${meioDia(d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' })}: ${dica(d)}`,
            style: n ? { background: `color-mix(in srgb, ${c} ${Math.round(28 + n * 72)}%, transparent)` } : null, onclick: aoClicar && d <= hoje ? () => aoClicar(d) : null
          }
        ));
      }
      const m = h('div.hbt-mapa', h('div.hbt-meses', meses), h('div.hbt-grade', dias));
      requestAnimationFrame(() => { m.scrollLeft = ano === +hoje.slice(0, 4) ? Math.max(0, (m.querySelector('.hoje')?.offsetLeft || 0) - m.clientWidth + 40) : 0; });
      return m;
    }
    const anos = () => h(
      'div.hbt-anos', ib('esq', 'Ano anterior', () => { ano--; render(); }), h('b', String(ano)), ib('dir', 'Próximo ano', () => { if (ano < +hojeISO().slice(0, 4)) { ano++; render(); } })
    );

    // ---------------------------------------------------------------- telas
    function telaHoje() {
      const r = doDia(dia), hoje = dia === hojeISO(), d = meioDia(dia), pend = e().planner.filter((t) => !t.done && t.date && t.date <= dia), tudo = r.total && r.ok === r.total;
      const faixa = h(
        'div.hbt-dias',
        Array.from({ length: 7 }, (_, i) => somaDias(dia < somaDias(hojeISO(), -6) ? dia : hojeISO(), i - 6)).map((x) => {
          const q = doDia(x);
          return h(
            `button${x === dia ? '.on' : ''}`, { 'aria-label': dataBR(x), onclick: () => { dia = x; render(); } },
            h('small', meioDia(x).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')),
            anel(q.r, q.r === 1 ? '#34c759' : 'var(--accent)', String(meioDia(x).getDate()), 34, 3.5)
          );
        })
      );
      const rotina = (k) => {
        const [nome, s, c] = ROTINA[k], itens = e().routines[k], marcados = e().cais?.rotinas?.[dia]?.[k] || [];
        const marcar = (t) => {
          const rs = { ...e().cais?.rotinas }, m = marcados.includes(t) ? marcados.filter((z) => z !== t) : [...marcados, t];
          rs[dia] = { ...rs[dia], [k]: m };
          e().cais = { ...e().cais, rotinas: rs };
          mudar();
        };
        const add = h('input.pm-inline', { placeholder: itens.length ? 'Novo passo' : 'Primeiro passo da rotina', 'aria-label': `Novo passo em ${nome}`, 'data-r': k });
        const criar = (l) => { itens.push(...l.filter((t) => !itens.includes(t))); mudar(); corpo.querySelector(`input[data-r="${k}"]`)?.focus(); };
        add.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && add.value.trim()) { ev.preventDefault(); criar([add.value.trim()]); } }); aoColarLinhas(add, criar);
        return h('section.pm-card.hbt-rot', h(
          'h3', h('span.hbt-ic.p', { style: { '--c': c }, html: ico(SIMBOLOS[s]) }), nome,
          itens.length ? h('small', `${marcados.filter((t) => itens.includes(t)).length} de ${itens.length}`) : null
        ),
          itens.map((t, i) => h(
            `div.hbt-passo${marcados.includes(t) ? '.feito' : ''}`, marca(marcados.includes(t), () => marcar(t), c),
            textoEditavel(
              t,
              {
                ph: 'Passo', aoMudar(v) { itens[i] = v; hist.registrar(`rot:${k}${i}`); }, aoEnter: (z) => z.blur(), aoVazio() { itens.splice(i, 1); mudar(); },
                aoSair() { if (!itens[i]?.trim()) { itens.splice(i, 1); mudar(); } }
              }
            ),
            ib('x', 'Apagar passo', () => { itens.splice(i, 1); mudar(); }, '.pjx-some')
          )), h('div.hbt-passo.novo', h('span.pjx-marca'), add));
      };
      return [cabecalho(
        hoje ? 'Hoje' : dia === somaDias(hojeISO(), -1) ? 'Ontem' : d.toLocaleDateString('pt-BR', { weekday: 'long' }).replace(/^./, (c) => c.toUpperCase()),
        d.toLocaleDateString('pt-BR', { ...(hoje ? { weekday: 'long' } : {}), day: 'numeric', month: 'long' }), faixa
      ),
        hs().length ? h('section.pm-card.hbt-lista', h(
          'div.hbt-resumo', anel(r.r, tudo ? '#34c759' : 'var(--accent)', `${r.ok}/${r.total}`, 56, 6),
          h(
            'div', h('b', tudo ? 'Tudo feito' : !r.total ? 'Dia livre' : r.ok ? 'Continue assim' : 'Vamos começar?'),
            h(
              'span',
              tudo ? 'Todos os hábitos do dia estão completos.' : r.total ? `${r.total - r.ok === 1 ? 'Falta 1 hábito' : `Faltam ${r.total - r.ok} hábitos`} ${hoje ? 'para hoje' : 'neste dia'}.` : 'Nenhum hábito previsto.'
            )
          )
        ),
          hs().map((x) => {
            const s = sequencia(x), ok = feito(x, dia), l = h(
              `div.hbt-hab${ok ? '.ok' : ''}${previsto(x, dia) ? '' : '.folga'}`, { 'data-id': x.id, onclick: () => ir(`h:${x.id}`) }, selo(x),
              h(
                'div.hbt-meio', h('b', x.text || 'Sem nome'),
                h('span', s > 1 ? [h('i', { html: ico(SIMBOLOS.chama) }), `${s} dias seguidos`] : previsto(x, dia) ? (s ? 'Começou a sequência' : 'Comece a sequência') : 'Dia de folga')
              ),
              bolinhas(x, dia),
              h(
                `button.hbt-feito${ok ? '.on' : ''}${agora === x.id ? '.agora' : ''}`,
                { style: { '--c': cor(x) }, 'aria-label': ok ? `Desmarcar ${x.text}` : `Marcar ${x.text}`, onclick: (ev) => { ev.stopPropagation(); alternar(x, dia); }, html: ico(IC.certo) }
              )
            );
            l.addEventListener('contextmenu', (ev) => { ev.preventDefault(); menuHabito(x, ev.clientX, ev.clientY); });
            return l;
          }), h('button.pm-add', { onclick: () => novoHabito() }, '+ Novo hábito'))
          : h(
            'section.pm-card.pm-empty.hbt-vazio', { html: ico(SIMBOLOS.chama) }, h('b', 'Escolha um hábito para começar'), h('span', 'Toque em uma sugestão ou crie o seu.'),
            h('div.hbt-ideias', IDEIAS.map(([t, c]) => h('button.pjx-ficha', { onclick: () => novoHabito(t, c) }, h('i.pm-dot', { style: { '--c': c } }), t))),
            h('button.btn.primary', { onclick: () => novoHabito() }, 'Criar hábito')
          ),
        pend.length ? h('section.pm-card.hbt-pend', h('h3', 'Tarefas do dia'), pend.map(linhaTarefa)) : null, h('div.pm-grid.c2.hbt-rots', rotina('morning'), rotina('evening'))];
    }
    function telaHabito(x) {
      const dias = x.cais?.dias?.length ? x.cais.dias : [0, 1, 2, 3, 4, 5, 6], noAno = [...log(x)].filter((d) => d.startsWith(String(ano))), ult = Array.from(
        { length: 182 }, (_, i) => somaDias(hojeISO(), -i)
      ).filter((d) => !log(x).size || d >= [...log(x)].sort()[0]), ds = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
      const barras = (l) => {
        const max = Math.max(1, ...l.map((b) => b[1]));
        return h(
          'div.hbt-barras', l.map(([r, v, t]) => h('div', { title: t }, h('i', { style: { height: `${(v / max) * 76 + 2}px`, '--c': cor(x), opacity: v ? 1 : .25 } }), h('small', r)))
        );
      };
      const extra = (v) => { x.cais = { ...x.cais, ...v }; mudar(); };
      const aparencia = (ev) => {
        const caixa = h('div.hbt-apar');
        const pintar = () => encher(
          caixa, paleta(cor(x), (c) => { extra({ cor: c }); pintar(); }, false),
          h(
            'div.hbt-simb',
            Object.entries(SIMBOLOS).map(([k, s]) => h(`button${s === simb(x) ? '.on' : ''}`, { style: { '--c': cor(x) }, 'aria-label': k, html: ico(s), onclick: () => { extra({ simbolo: k }); pintar(); } }))
          )
        );
        pintar();
        popover(ev.currentTarget, caixa);
      };
      return [h(
        'div.pm-head.hbt-hcab', h('button.hbt-apb', { title: 'Cor e símbolo', 'aria-label': 'Cor e símbolo', onclick: aparencia }, selo(x, '.g')),
        h(
          'div',
          textoEditavel(
            x.text,
            {
              ph: 'Nome do hábito', classe: '.hbt-nome', aoMudar(v) { x.text = v; hist.registrar(`hab:${x.id}`); renderLado(); }, aoEnter: (c) => c.blur(),
              // Novo e sem nome some; um que já tinha nome recupera o anterior.
              aoSair(antes) {
                if (x.text.trim() || !hs().includes(x)) return;
                if (antes.trim()) x.text = antes; else { hs().splice(hs().indexOf(x), 1); delete e().habitLog[x.id]; visao = 'hoje'; }
                mudar(`hab:${x.id}`);
              }
            }
          ),
          h('div.pm-sub', dias.length === 7 ? 'Todos os dias' : dias.map((d) => ds[d].toLowerCase()).join(', '))
        ),
        h(
          'div.pm-actions', h(`button.btn${feito(x, hojeISO()) ? '' : '.primary'}`, { onclick: () => alternar(x, hojeISO()) }, feito(x, hojeISO()) ? 'Feito hoje' : 'Marcar hoje'),
          ib('mais', 'Opções', (ev) => { const r = ev.currentTarget.getBoundingClientRect(); menuHabito(x, r.left - 120, r.bottom + 4); })
        )
      ),
        h(
          'div.pm-grid.c4.hbt-nums', tile('Sequência atual', sequencia(x), sequencia(x) === 1 ? 'dia' : 'dias'), tile('Melhor sequência', melhor(x), melhor(x) === 1 ? 'dia' : 'dias'),
          tile('Últimos 30 dias', `${taxa(x)}%`, 'do previsto'), tile(`Em ${ano}`, noAno.length, noAno.length === 1 ? 'vez' : 'vezes')
        ),
        h(
          'section.pm-card', h('h3', 'Mapa do ano', anos()), mapa((d) => (feito(x, d) ? 1 : 0), (d) => alternar(x, d), cor(x), (d) => (feito(x, d) ? 'feito' : 'não feito')),
          h('p.hbt-nota', 'Clique em um dia para marcar ou desmarcar.')
        ),
        h(
          'div.pm-grid.c2',
          h(
            'section.pm-card', h('h3', `Por mês em ${ano}`),
            barras([
              'J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'
            ].map((m, i) => { const n = noAno.filter((d) => +d.slice(5, 7) === i + 1).length; return [m, n, plural(n, 'vez', 'vezes')]; }))
          ),
          h(
            'section.pm-card', h('h3', 'Por dia da semana'),
            barras(ds.map((d, i) => {
              const t = ult.filter((q) => semana(q) === i), n = t.filter((q) => feito(x, q)).length, p = t.length ? Math.round((n / t.length) * 100) : 0;
              return [d, p, `${p}% dos últimos 6 meses`];
            }))
          )
        ),
        h(
          'section.pm-card.hbt-freq', h('h3', 'Dias previstos'),
          h(
            'div',
            ds.map((d, i) => h(
              `button.pjx-ficha${dias.includes(i) ? '.on' : ''}`,
              {
                'aria-pressed': String(dias.includes(i)),
                onclick: () => { const n = dias.includes(i) ? dias.filter((z) => z !== i) : [...dias, i].sort(); extra({ dias: n.length && n.length < 7 ? n : undefined }); }
              },
              d
            ))
          ),
          h('p.hbt-nota', 'Dia que não está previsto não quebra a sequência.')
        )];
    }
    function telaAno() {
      const hoje = hojeISO(), marcas = hs().reduce((a, x) => a + [...log(x)].filter((d) => d.startsWith(String(ano))).length, 0); let perf = 0, ativos = 0;
      for (let d = `${ano}-01-01`; d.startsWith(String(ano)) && d <= hoje; d = somaDias(d, 1)) { const q = doDia(d); if (q.ok) ativos++; if (q.total && q.ok === q.total) perf++; }
      const rec = hs().map((x) => [x, melhor(x)]).sort((a, b) => b[1] - a[1])[0];
      return [cabecalho('Ano', 'Todos os hábitos juntos', anos()), h(
        'div.pm-grid.c4.hbt-nums', tile('Dias com registro', ativos), tile('Dias completos', perf, 'todos os hábitos feitos'), tile('Marcações', marcas),
        tile('Maior sequência', rec?.[1] || 0, rec?.[1] ? rec[0].text : '')
      ),
        h(
          'section.pm-card', h('h3', 'Mapa do ano'), mapa((d) => doDia(d).r, (d) => { visao = 'hoje'; dia = d; render(); }, '#34c759', (d) => `${doDia(d).ok} de ${doDia(d).total}`),
          h('div.hbt-leg', 'Menos', [0, .25, .5, .75, 1].map((n) => h('i', { style: n ? { background: `color-mix(in srgb, #34c759 ${28 + n * 72}%, transparent)` } : null })), 'Mais')
        ),
        hs().length ? h(
          'section.pm-card.hbt-comp', h('h3', 'Comparar hábitos'),
          hs().map((x) => h(
            'button', { onclick: () => ir(`h:${x.id}`) }, selo(x, '.p'), h('span', x.text),
            h('div.hbt-30', Array.from({ length: 30 }, (_, i) => somaDias(hoje, i - 29)).map((d) => h('i', { style: feito(x, d) ? { background: cor(x) } : null }))), h('b', `${taxa(x)}%`),
            h('em', { html: ico(SIMBOLOS.chama) }, String(sequencia(x)))
          ))
        ) : null];
    }
    function linhaTarefa(t) {
      const b = h(
        `button.hbt-data.${tomPrazo(t.date, t.done) || 'normal'}${t.date ? '' : '.vazio'}`, { onclick: () => escolherData(b, t.date, (v) => { t.date = v; mudar(); }) },
        t.date ? rotuloData(t.date, true) : 'Data'
      );
      return h(
        `div.hbt-tar${t.done ? '.feito' : ''}`, { 'data-id': t.id }, marca(t.done, () => { t.done = !t.done; transicao(corpo, '.hbt-tar', () => mudar()); }),
        textoEditavel(
          t.text,
          {
            ph: 'Tarefa', aoMudar(v) { t.text = v; hist.registrar(`tar:${t.id}`); }, aoEnter: (c) => c.blur(), aoVazio() { e().planner = e().planner.filter((x) => x !== t); mudar(); },
            aoSair() { if (!t.text.trim()) { e().planner = e().planner.filter((x) => x !== t); mudar(); } }
          }
        ),
        b, ib('x', 'Apagar tarefa', () => { e().planner = e().planner.filter((x) => x !== t); mudar(); aviso(ctx.root, `“${t.text}” apagada`, 'Desfazer', hist.desfazer); }, '.pjx-some')
      );
    }
    function telaTarefas() {
      const ab = e().planner.filter((t) => !t.done).sort((a, b) => (a.date || '9').localeCompare(b.date || '9')), ok = e().planner.filter((t) => t.done), i = h(
        'input.hbt-novo', { placeholder: 'Nova tarefa. Ex.: Marcar consulta sexta', 'aria-label': 'Nova tarefa' }
      );
      const criar = (l) => {
        l.forEach((f) => { const r = interpretar(f, ''); if (r.texto) e().planner.push({ id: novoId('p'), text: r.texto, date: r.data, done: false }); });
        mudar();
        corpo.querySelector('.hbt-novo')?.focus();
      };
      i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && i.value.trim()) { ev.preventDefault(); criar([i.value]); } }); aoColarLinhas(i, criar);
      return [
        cabecalho('Tarefas', `${plural(ab.length, 'pendente', 'pendentes')}, ${plural(ok.length, 'concluída', 'concluídas')}`), i,
        ab.length ? h('section.pm-card.hbt-pend', h('h3', 'Pendentes'), ab.map(linhaTarefa)) : null,
        ok.length ? h(
          'section.pm-card.hbt-pend',
          h('h3', 'Concluídas', h('button.hbt-link', { onclick: () => { e().planner = ab; mudar(); aviso(ctx.root, 'Concluídas apagadas', 'Desfazer', hist.desfazer); } }, 'Limpar')),
          ok.map(linhaTarefa)
        ) : null,
        ab.length || ok.length ? null : h('div.pm-empty', { html: ico(IC.lista) }, h('b', 'Nenhuma tarefa'), h('span', 'Escreva acima e aperte Enter.'))
      ];
    }
    function telaQuadro() {
      const editar = (k, t, el) => {
        const a = areaAuto(t.text, (v) => { t.text = v; hist.registrar(`q:${t.id}`); }, { classe: '.hbt-qed', aoEnter: (x) => x.blur() });
        a.addEventListener('blur', () => { if (!t.text.trim()) e().kanban[k] = e().kanban[k].filter((x) => x !== t); mudar(`q:${t.id}`); });
        el.replaceChildren(a);
        a.focus();
        a.select();
      };
      return [cabecalho('Quadro', isTouch ? 'Segure um cartão para arrastar' : 'Dois cliques editam o cartão'), h('div.hbt-quadro', Object.entries(QUADRO).map(([k, [nome, c]]) => {
        const i = h('input.pm-inline', { placeholder: '+ Novo cartão', 'aria-label': `Novo cartão em ${nome}`, 'data-q': k }), criar = (l) => {
          e().kanban[k].push(...l.map((text) => ({ id: novoId('k'), text })));
          mudar();
          corpo.querySelector(`input[data-q="${k}"]`)?.focus();
        };
        i.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && i.value.trim()) { ev.preventDefault(); criar([i.value.trim()]); } }); aoColarLinhas(i, criar);
        return h(
          'section.hbt-col', h('header', h('i.pm-dot', { style: { '--c': c } }), nome, h('b', String(e().kanban[k].length))),
          h(
            'div.hbt-qlista', { 'data-k': k },
            e().kanban[k].map((t) => {
              const el = h(
                'div.hbt-card', { 'data-id': t.id, ondblclick: () => editar(k, t, el) }, h('span', t.text),
                ib('mais', 'Opções', (ev) => { const r = ev.currentTarget.getBoundingClientRect(); menuCard(k, t, r.left, r.bottom + 4, el); }, '.pjx-some')
              );
              el._menu = (x, y) => menuCard(k, t, x, y, el);
              el.addEventListener('contextmenu', (ev) => { ev.preventDefault(); el._menu(ev.clientX, ev.clientY); });
              return el;
            })
          ),
          i
        );
      }))];
      function menuCard(k, t, x, y, el) {
        showMenu(
          [
            { label: 'Editar', action: () => editar(k, t, el) },
            ...Object.entries(QUADRO).filter(([q]) => q !== k).map(([q, [n]]) => ({ label: `Mover para ${n}`, action: () => { e().kanban[k] = e().kanban[k].filter((z) => z !== t); e().kanban[q].push(t); mudar(); } })),
            { sep: true },
            { label: 'Apagar', action: () => { e().kanban[k] = e().kanban[k].filter((z) => z !== t); mudar(); aviso(ctx.root, `“${t.text}” apagado`, 'Desfazer', hist.desfazer); } }
          ],
          x, y
        );
      }
    }
    function telaDiario() {
      const a = areaAuto('', null, { ph: 'Como foi o seu dia?', classe: '.hbt-escrever' }), salvar = () => {
        if (!a.value.trim()) return;
        e().journal.push({ date: new Date().toLocaleString('pt-BR'), text: a.value.trim() });
        mudar();
      }, q = semAcento(filtro);
      a.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && (ev.metaKey || ev.ctrlKey)) { ev.preventDefault(); salvar(); } });
      const b = busca('Buscar no diário', (v) => { filtro = v; render(); const n = corpo.querySelector('.pjx-busca'); n.focus(); n.setSelectionRange(v.length, v.length); });
      b.value = filtro;
      const l = e().journal.map((x, i) => [x, i]).filter(([x]) => !q || semAcento(`${x.text} ${x.date}`).includes(q)).reverse();
      return [cabecalho('Diário', plural(e().journal.length, 'registro', 'registros'), b), h(
        'section.pm-card.hbt-dnovo', a, h('div', h('small', '⌘↩ salva'), h('button.btn.primary', { onclick: salvar }, 'Salvar'))
      ),
        l.map(([x, i]) => {
          const d = dataDiario(x.date);
          return h(
            'article.pm-card.hbt-reg',
            h(
              'header',
              h(
                'b',
                d ? d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) }) : x.date
              ),
              d ? h('small', d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })) : null,
              ib('x', 'Apagar registro', () => { e().journal.splice(i, 1); mudar(); aviso(ctx.root, 'Registro apagado', 'Desfazer', hist.desfazer); }, '.pjx-some')
            ),
            areaAuto(x.text, (v) => { x.text = v; hist.registrar(`dia:${i}`); }, { classe: '.hbt-dtxt' })
          );
        }),
        l.length ? null : h(
          'div.pm-empty', { html: ico(SIMBOLOS.lapis) }, h('b', q ? 'Nada encontrado' : 'O primeiro registro'),
          h('span', q ? 'Tente outra palavra.' : 'Duas linhas por dia já contam uma história.')
        )];
    }
    function telaLinks() {
      const t = h('input.pm-field', { placeholder: 'Título', 'aria-label': 'Título' }), u = h(
        'input.pm-field', { placeholder: 'endereco.com.br', 'aria-label': 'Endereço', inputmode: 'url' }
      ), q = semAcento(filtro);
      const criar = () => {
        const url = urlOk(u.value);
        if (!url) return u.focus();
        let host = url;
        try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { return u.focus(); } e().links.push({ title: t.value.trim() || host, url });
        mudar();
        corpo.querySelector('.hbt-lnovo input')?.focus();
      };
      for (const c of [t, u]) c.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); if (c === t && !u.value) u.focus(); else criar(); } });
      const b = busca('Buscar link', (v) => { filtro = v; render(); const n = corpo.querySelector('.pjx-busca'); n.focus(); n.setSelectionRange(v.length, v.length); }); b.value = filtro;
      const editar = (l, a) => {
        const ti = h('input.pm-field', { value: l.title }), ur = h('input.pm-field', { value: l.url });
        ti.oninput = () => { l.title = ti.value; mudar(`link:${l.url}`); };
        ur.onchange = () => { l.url = urlOk(ur.value) || l.url; mudar(); };
        popover(a, h('div.hbt-apar', ti, ur, h('button.btn', { onclick: closeMenu }, 'Pronto')));
        ti.focus();
      };
      const ls = e().links.filter((l) => !q || semAcento(`${l.title} ${l.url}`).includes(q));
      return [cabecalho('Links', plural(e().links.length, 'link salvo', 'links salvos'), b), h('div.hbt-lnovo', t, u, h('button.btn.primary', { onclick: criar }, 'Adicionar')),
        ls.length ? h(
          'div.hbt-links',
          ls.map((l, i) => {
            const c = h(
              'a.pm-card.hbt-linkc',
              { href: urlOk(l.url) || '#', rel: 'noopener', onclick: (ev) => { ev.preventDefault(); const url = urlOk(l.url); if (url) openWebApp({ name: l.title, url }); } },
              h('span.hbt-letra', { style: { '--c': TONS[(l.title.charCodeAt(0) || i) % TONS.length] } }, (l.title[0] || '?').toUpperCase()),
              h('div', h('b', l.title), h('small', l.url.replace(/^https?:\/\/(www\.)?/, ''))),
              ib(
                'mais', 'Opções',
                (ev) => {
                  ev.preventDefault();
                  const r = ev.currentTarget.getBoundingClientRect();
                  showMenu(
                    [
                      { label: 'Editar…', action: () => editar(l, c) }, { label: 'Copiar endereço', action: () => navigator.clipboard?.writeText(l.url) }, { sep: true },
                      { label: 'Apagar', action: () => { e().links = e().links.filter((x) => x !== l); mudar(); aviso(ctx.root, `“${l.title}” apagado`, 'Desfazer', hist.desfazer); } }
                    ],
                    r.left, r.bottom + 4
                  );
                },
                '.pjx-some'
              )
            );
            return c;
          })
        ) : h(
          'div.pm-empty', { html: ico('<path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-1 1M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1-1"/>') },
          h('b', q ? 'Nada encontrado' : 'Nenhum link salvo'), h('span', q ? 'Tente outra palavra.' : 'Guarde aqui os endereços que você usa sempre.')
        )];
    }
    const FIXAS = { hoje: ['Hoje', SIMBOLOS.sol], ano: ['Ano', '<path d="M4 16V9.5M8 16V5M12 16v-4.5M16 16V7.5"/>'] }, PLANO = {
      tarefas: ['Tarefas', IC.lista, () => e().planner.filter((t) => !t.done).length], quadro: ['Quadro', IC.quadro, () => e().kanban.todo.length + e().kanban.doing.length],
      diario: ['Diário', SIMBOLOS.livro, () => e().journal.length],
      links: ['Links', '<path d="M8.5 11.5a3 3 0 0 0 4.2 0l2.6-2.6a3 3 0 0 0-4.2-4.2l-1 1M11.5 8.5a3 3 0 0 0-4.2 0l-2.6 2.6a3 3 0 0 0 4.2 4.2l1-1"/>', () => e().links.length]
    };
    function renderLado() {
      const it = (k, ic, l, n) => h(
        `div.pm-side-item${visao === k ? '.sel' : ''}`, { role: 'button', onclick: () => ir(k) }, ic, h('span.hbt-corta', l), n ? h('span.pm-count', String(n)) : null
      ), g = (s) => h('span.hbt-gl', { html: ico(s) });
      encher(
        lado, Object.entries(FIXAS).map(([k, [l, s]]) => it(k, g(s), l)), h('div.pm-side-head', 'Hábitos'),
        hs().map((x) => {
          const i = it(`h:${x.id}`, selo(x, '.p'), x.text || 'Novo hábito');
          if (feito(x, hojeISO())) i.append(h('span.hbt-ok', { title: 'Feito hoje', html: ico(IC.certo) }));
          i.addEventListener('contextmenu', (ev) => { ev.preventDefault(); menuHabito(x, ev.clientX, ev.clientY); });
          return i;
        }),
        h('button.pm-add', { onclick: () => novoHabito() }, '+ Novo hábito'), h('div.pm-side-head', 'Planejamento'), Object.entries(PLANO).map(([k, [l, s, n]]) => it(k, g(s), l, n()))
      );
      encher(
        fichas,
        [
          ...Object.entries(FIXAS), ...Object.entries(PLANO)
        ].map(([k, [l, , n]]) => h(`button.pjx-ficha${visao === k ? '.on' : ''}`, { onclick: () => ir(k) }, l, n?.() ? h('b', String(n())) : null))
      );
    }
    function render() {
      if (hist.novo()) { visao = 'hoje'; dia = hojeISO(); filtro = ''; }
      feitos = new Map(); const x = visao.startsWith('h:') && hs().find((z) => z.id === visao.slice(2)); if (visao.startsWith('h:') && !x) visao = 'hoje';
      const y = corpo.dataset.v === visao ? corpo.scrollTop : 0;
      encher(corpo, x ? telaHabito(x) : { hoje: telaHoje, ano: telaAno, tarefas: telaTarefas, quadro: telaQuadro, diario: telaDiario, links: telaLinks }[visao]());
      corpo.dataset.v = visao;
      corpo.scrollTop = y;
      renderLado();
    }
    arrastavel(corpo, { item: '.hbt-card', lista: '.hbt-qlista', zona: '.hbt-col', classe: 'pm-habitos', rolarX: () => corpo.querySelector('.hbt-quadro'), aoSegurar: (el, x, y) => el._menu(x, y),
      aoSoltar({ el, lista: l, antes }) {
        let t = null;
        for (const k of Object.keys(QUADRO)) {
          const i = e().kanban[k].findIndex((z) => z.id === el.dataset.id);
          if (i >= 0) [t] = e().kanban[k].splice(i, 1);
        } const d = e().kanban[l.dataset.k], p = antes ? d.findIndex((z) => z.id === antes.dataset.id) : -1;
        d.splice(p < 0 ? d.length : p, 0, t);
        mudar();
      } });
    teclas(ctx, hist, (ev, digitando) => {
      if (digitando || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const n = +ev.key, p = visao === 'hoje' && n ? hs()[n - 1] : null;
      if (p) alternar(p, dia);
      else if (ev.key === 'n' || ev.key === 'N') {
        ev.preventDefault();
        const c = corpo.querySelector('.hbt-novo, .hbt-escrever, .hbt-lnovo input, .hbt-col input');
        if (c) c.focus();
        else novoHabito();
      } else if (visao === 'hoje' && /^Arrow(Left|Right)$/.test(ev.key)) { const d = somaDias(dia, ev.key === 'ArrowLeft' ? -1 : 1); if (d <= hojeISO()) { dia = d; render(); } }
    });
    const ALT = Object.fromEntries([...Object.entries(FIXAS), ...Object.entries(PLANO)].map(([k, v]) => [k, v[0]]));
    return {
      render, barra: [bigBtn('plus', 'Hábito', () => novoHabito()), bigBtn(SIMBOLOS.sol, 'Hoje', () => ir('hoje')), bigBtn('chart', 'Ano', () => ir('ano'))],
      menus: () => ({
        Editar: menuEditar(hist),
        Hábitos: [{ label: 'Novo hábito', shortcut: 'N', action: () => novoHabito() }, { sep: true }, ...Object.entries(ALT).map(([k, label]) => ({ label, action: () => ir(k) }))]
      }),
      exportar: [{
        label: 'Histórico em CSV (planilha)',
        action: () => {
          feitos = new Map();
          const ds = [...new Set(hs().flatMap((x) => [...log(x)]))].sort();
          baixarCSV([['Data', ...hs().map((x) => x.text)], ...ds.map((d) => [dataBR(d), ...hs().map((x) => (feito(x, d) ? 'Sim' : ''))])], nomeDoc(ctx));
        }
      }],
      imprimir() {
        feitos = new Map();
        const hoje = hojeISO(), ds = Array.from(
          { length: 30 }, (_, i) => somaDias(hoje, i - 29)
        ), li = (l) => (l.length ? `<ul>${l.map((t) => `<li>${t}</li>`).join('')}</ul>` : '<p class="s">Nada registrado.</p>');
        return `<style>@page{size:A4 landscape;margin:1.3cm}body{font:10pt -apple-system,Helvetica,Arial;color:#1d1d1f;margin:0}h1{font-size:19pt;margin:0}h2{font-size:12.5pt;margin:18px 0 6px}.s{color:#6e6e73;margin:2px 0 10px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #e0e0e5;padding:4px 5px;text-align:center;font-size:8.5pt}td:first-child,th:first-child{text-align:left;white-space:nowrap;font-size:10pt}.f{background:var(--c);-webkit-print-color-adjust:exact;print-color-adjust:exact}.g{display:grid;grid-template-columns:1fr 1fr;gap:0 26px}ul{margin:0;padding-left:18px}li{margin:3px 0;break-inside:avoid}</style><h1>${escHTML(nomeDoc(ctx))}</h1><div class="s">${new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })} · últimos 30 dias</div><table><tr><th>Hábito</th>${ds.map((d) => `<th>${+d.slice(8)}</th>`).join('')}<th>30 dias</th><th>Sequência</th></tr>${hs().map((x) => `<tr style="--c:${cor(x)}"><td>${escHTML(x.text)}</td>${ds.map((d) => `<td class="${feito(x, d) ? 'f' : ''}"></td>`).join('')}<td>${taxa(x)}%</td><td>${sequencia(x)}</td></tr>`).join('')}</table><div class="g"><div><h2>Rotina da manhã</h2>${li(e().routines.morning.map(escHTML))}<h2>Rotina da noite</h2>${li(e().routines.evening.map(escHTML))}<h2>Tarefas</h2>${li(e().planner.map((t) => `${t.done ? '☑' : '☐'} ${escHTML(t.text)}${t.date ? ` <span class="s">${dataBR(t.date)}</span>` : ''}`))}</div><div><h2>Quadro</h2>${li(Object.entries(QUADRO).flatMap(([k, [n]]) => e().kanban[k].map((t) => `<b>${n}:</b> ${escHTML(t.text)}`)))}<h2>Links</h2>${li(e().links.map((l) => `${escHTML(l.title)} <span class="s">${escHTML(l.url)}</span>`))}</div></div><h2>Diário</h2>${li([...e().journal].reverse().map((r) => `<b>${escHTML(r.date)}</b> ${escHTML(r.text)}`))}`;
      },
    };
  },
};
export default { ...def, launch: biblioteca(def, 'Meus Hábitos') };

const ESTILO = `
.hbt-lado .hbt-gl { display: grid; } .hbt-corta { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .hbt-ok { margin-left: auto; color: #34c759; display: grid; } .hbt-ok svg { color: #34c759 !important; stroke-width: 2.4; }
.hbt-fichas { display: none; gap: 6px; padding: 7px 10px; overflow-x: auto; scrollbar-width: none; border-bottom: 1px solid var(--separator); flex: none; } .hbt-fichas::-webkit-scrollbar { display: none; }
.hbt-ic { width: 36px; height: 36px; border-radius: 50%; background: color-mix(in srgb, var(--c) 18%, transparent); color: color-mix(in srgb, var(--c) 78%, var(--pjx-tinta)); display: grid; place-items: center; flex: none; } .hbt-ic svg { width: 20px !important; height: 20px !important; color: inherit !important; display: block; } .hbt-ic.p { width: 20px; height: 20px; background: var(--c); color: #fff; } .hbt-ic.p svg { width: 13px !important; height: 13px !important; } .hbt-ic.g { width: 52px; height: 52px; } .hbt-ic.g svg { width: 28px !important; height: 28px !important; }
.hbt-corpo { position: relative; } .hbt-corpo > * { max-width: 900px; margin-left: auto; margin-right: auto; } .hbt-corpo > .pm-card, .hbt-corpo > .pm-grid { margin-bottom: 14px; } .hbt-corpo > .pm-head { margin-bottom: 16px; } .hbt-corpo .pm-grid.c4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.hbt-anel { position: relative; flex: none; } .hbt-anel svg { position: absolute; inset: 0; } .hbt-anel circle { transition: stroke-dasharray .35s; } .hbt-anel b { position: absolute; inset: 0; display: grid; place-items: center; font-size: 14px; font-variant-numeric: tabular-nums; }
.hbt-dias { display: flex; gap: 4px; } .hbt-dias button { border: 0; background: none; color: var(--text); padding: 4px 5px 6px; border-radius: 11px; display: grid; justify-items: center; gap: 3px; } .hbt-dias button:hover { background: var(--hover); } .hbt-dias .on { background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 4px rgba(0, 0, 0, .1); } .hbt-dias small { font-size: 10.5px; color: var(--text-2); } .hbt-dias b { font-size: 12px; font-weight: 600; }
.hbt-lista { padding: 8px 8px 6px; } .hbt-resumo { display: flex; align-items: center; gap: 14px; padding: 8px 10px 14px; border-bottom: 1px solid var(--pm-line); margin-bottom: 4px; } .hbt-resumo > div:last-child b { display: block; font-size: 16px; } .hbt-resumo span { color: var(--text-2); }
.hbt-hab { display: flex; align-items: center; gap: 12px; padding: 9px 10px; border-radius: 10px; } .hbt-hab:hover, .hbt-hab.rhover { background: var(--pm-soft); } .hbt-hab.folga .hbt-ic, .hbt-hab.folga .hbt-meio b { opacity: .5; } .hbt-meio { flex: 1; min-width: 0; } .hbt-meio b { display: block; font-size: 14px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .hbt-meio span { display: flex; align-items: center; gap: 3px; color: var(--text-2); font-size: 12px; } .hbt-meio i { color: #ff9500; display: grid; } .hbt-meio svg { width: 13px; height: 13px; fill: rgba(255, 149, 0, .35); }
.hbt-sem { display: flex; gap: 5px; } .hbt-sem button { border: 0; background: none; padding: 0; display: grid; justify-items: center; gap: 2px; } .hbt-sem small { font-size: 9.5px; color: var(--text-2); text-transform: uppercase; } .hbt-sem i { width: 20px; height: 20px; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--text-3); display: grid; place-items: center; color: transparent; } .hbt-sem .folga i { box-shadow: inset 0 0 0 1px var(--pm-line); } .hbt-sem .on i { background: var(--c); box-shadow: none; color: #fff; } .hbt-sem svg { width: 12px; height: 12px; stroke-width: 2.6; } .hbt-sem .sel small { color: var(--accent); font-weight: 800; } .hbt-sem button:hover i { box-shadow: inset 0 0 0 1.5px var(--c); }
.hbt-feito { width: 38px; height: 38px; border-radius: 50%; border: 0; padding: 0; background: var(--field-bg); color: var(--text-3); display: grid; place-items: center; flex: none; transition: background .15s, transform .2s cubic-bezier(.3, 1.8, .5, 1); } .hbt-feito svg { width: 22px; height: 22px; stroke-width: 2.2; } .hbt-feito:hover { color: var(--c); } .hbt-feito.on { background: var(--c); color: #fff; } .hbt-feito.on.agora { animation: hbtPop .28s cubic-bezier(.3, 1.8, .5, 1); } .hbt-feito:active { transform: scale(.9); } @keyframes hbtPop { from { transform: scale(.82); } }
.hbt-vazio { padding: 40px 20px; } .hbt-ideias { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; max-width: 460px; margin: 8px 0 10px; } .hbt-ideias .pjx-ficha { height: 28px; border-radius: 14px; padding: 0 12px; }
.hbt-rot h3 { margin-bottom: 4px; } .hbt-rot h3 small { margin-left: auto; color: var(--text-2); font-weight: 500; } .hbt-passo, .hbt-tar { display: flex; align-items: flex-start; gap: 9px; padding: 5px 0; } .hbt-passo .pjx-marca, .hbt-tar .pjx-marca { margin-top: 1px; } .hbt-passo .pjx-txt, .hbt-tar .pjx-txt { flex: 1; min-width: 0; } .hbt-passo .pm-ib, .hbt-tar .pm-ib { height: 20px; } .hbt-passo.feito .pjx-txt, .hbt-tar.feito .pjx-txt { color: var(--text-2); text-decoration: line-through; text-decoration-color: var(--text-3); } .hbt-passo.novo .pjx-marca { border: 1.5px dashed var(--text-3); box-shadow: none; opacity: .6; } .hbt-passo.novo input { margin: 0 -4px; padding-top: 0; }
.hbt-pend .hbt-tar + .hbt-tar { border-top: 1px solid var(--pm-line); } .hbt-link { margin-left: auto; border: 0; background: none; color: var(--accent); font-size: 12px; font-weight: 400; padding: 0; } .hbt-data { border: 0; background: none; border-radius: 6px; padding: 0 6px; height: 20px; font-size: 12px; color: var(--text-2); white-space: nowrap; } .hbt-data:hover, .hbt-data.open { background: var(--selected); } .hbt-data.vazio { opacity: 0; } .hbt-tar:hover .vazio { opacity: .7; } .hbt-data.atrasado { color: #ff3b30; font-weight: 650; } .hbt-data.hoje { color: color-mix(in srgb, #ff9500 75%, var(--pjx-tinta)); font-weight: 650; }
.hbt-novo { display: block; width: 100%; height: 40px; border: 0; border-radius: 10px; background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line); color: var(--text); font: 14px var(--font); padding: 0 14px; outline: none; margin-bottom: 14px !important; } .hbt-novo:focus { box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .4); }
.hbt-hcab { align-items: center; } .hbt-apb { border: 0; background: none; padding: 0; border-radius: 50%; } .hbt-apb:hover { box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .35); } .hbt-nome { display: block; font-size: 24px; font-weight: 700; line-height: 1.2; letter-spacing: -.01em; min-width: 180px; } .hbt-nota { color: var(--text-2); font-size: 12px; margin: 8px 0 0; } .pm-stat .hbt-nota { margin: 0; display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.hbt-anos { display: inline-flex; align-items: center; gap: 2px; margin-left: auto; font-variant-numeric: tabular-nums; } .hbt-mapa { overflow-x: auto; padding-bottom: 4px; position: relative; scrollbar-width: thin; } .hbt-meses, .hbt-grade { display: grid; grid-auto-columns: 12px; gap: 3px; width: max-content; } .hbt-meses { grid-template-columns: repeat(54, 12px); font-size: 10.5px; color: var(--text-2); margin-bottom: 4px; } .hbt-grade { grid-template-rows: repeat(7, 12px); grid-auto-flow: column; } .hbt-grade i, .hbt-leg i { width: 12px; height: 12px; border-radius: 3px; background: var(--pm-line); } .hbt-grade i:not(.fora):not(.futuro):hover { box-shadow: 0 0 0 1.5px var(--text-2); } .hbt-grade .fora { visibility: hidden; } .hbt-grade .futuro { opacity: .4; } .hbt-grade .hoje { box-shadow: 0 0 0 1.5px var(--accent); }
.hbt-leg { display: flex; align-items: center; justify-content: flex-end; gap: 3px; font-size: 11px; color: var(--text-2); margin-top: 6px; } .hbt-leg i:first-of-type { margin-left: 4px; } .hbt-leg i:last-of-type { margin-right: 4px; }
.hbt-barras { display: flex; align-items: flex-end; gap: 6px; height: 102px; } .hbt-barras div { flex: 1; display: grid; justify-items: center; gap: 5px; } .hbt-barras i { width: 100%; max-width: 22px; border-radius: 4px 4px 2px 2px; background: var(--c); } .hbt-barras small { font-size: 10.5px; color: var(--text-2); } .hbt-freq > div { display: flex; flex-wrap: wrap; gap: 6px; }
.hbt-comp button { width: 100%; border: 0; background: none; color: var(--text); display: flex; align-items: center; gap: 10px; padding: 7px 6px; border-radius: 8px; text-align: left; } .hbt-comp button:hover { background: var(--pm-soft); } .hbt-comp button > span:nth-child(2) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .hbt-30 { display: flex; gap: 2px; } .hbt-30 i { width: 7px; height: 18px; border-radius: 2px; background: var(--pm-line); } .hbt-comp b { width: 42px; text-align: right; } .hbt-comp em { font-style: normal; width: 42px; display: inline-flex; align-items: center; justify-content: flex-end; gap: 2px; color: #ff9500; } .hbt-comp em svg { width: 14px; height: 14px; }
.hbt-quadro { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; align-items: start; } .hbt-col { background: var(--pm-soft); border-radius: 12px; padding: 8px; transition: background .15s; } .hbt-col.pjx-alvo { background: rgba(var(--accent-rgb), .1); } .hbt-col header { display: flex; align-items: center; gap: 7px; font-weight: 650; padding: 2px 6px 8px; } .hbt-col header b { color: var(--text-2); font-weight: 500; } .hbt-qlista { position: relative; display: flex; flex-direction: column; gap: 7px; min-height: 24px; margin-bottom: 4px; } .hbt-card { display: flex; gap: 4px; background: var(--pm-card); border-radius: 9px; padding: 9px 6px 9px 11px; box-shadow: 0 0 0 .5px var(--pm-line), 0 1px 2px rgba(0, 0, 0, .06); overflow-wrap: anywhere; -webkit-touch-callout: none; } .hbt-card span { flex: 1; } .hbt-card .pm-ib { height: 18px; } .hbt-qed { width: 100%; border: 0; outline: none; background: none; color: var(--text); font: 13px/1.350 var(--font); padding: 0; } .hbt-col > input { color: var(--text-2); padding: 6px 8px; }
.hbt-dnovo { padding: 12px 14px 10px; } .hbt-escrever, .hbt-dtxt { width: 100%; border: 0; outline: none; background: none; color: var(--text); font: 14px/1.550 var(--font); padding: 0; } .hbt-escrever { min-height: 46px !important; } .hbt-dnovo > div { display: flex; align-items: center; justify-content: flex-end; gap: 10px; color: var(--text-2); } .hbt-reg header { display: flex; align-items: baseline; gap: 8px; margin-bottom: 4px; } .hbt-reg header b::first-letter { text-transform: uppercase; } .hbt-reg header small { color: var(--text-2); } .hbt-reg .pm-ib { margin-left: auto; align-self: center; height: 18px; }
.hbt-lnovo { display: grid; grid-template-columns: 1fr 1.6fr auto; gap: 8px; margin-bottom: 14px !important; } .hbt-lnovo .btn { height: 26px; } .hbt-links { display: grid; grid-template-columns: repeat(auto-fill, minmax(230px, 1fr)); gap: 12px; } .hbt-linkc { display: flex; align-items: center; gap: 10px; padding: 10px 8px 10px 12px; color: var(--text); text-decoration: none; } .hbt-linkc:hover { box-shadow: 0 0 0 .5px var(--pm-line), 0 4px 14px rgba(0, 0, 0, .12); } .hbt-linkc > div { flex: 1; min-width: 0; } .hbt-linkc b, .hbt-linkc small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .hbt-linkc small { color: var(--text-2); } .hbt-letra { width: 34px; height: 34px; border-radius: 9px; background: linear-gradient(rgba(255, 255, 255, .25), transparent), var(--c); color: #fff; font-weight: 700; font-size: 16px; display: grid; place-items: center; flex: none; }
.hbt-apar { width: 214px; display: grid; gap: 10px; } .hbt-apar .pjx-cores { max-width: none; } .hbt-simb { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; } .hbt-simb button { aspect-ratio: 1; border: 0; border-radius: 50%; padding: 0; background: var(--field-bg); color: var(--text); display: grid; place-items: center; } .hbt-simb svg { width: 16px; height: 16px; } .hbt-simb .on { background: var(--c); color: #fff; }
@container pjx (max-width: 860px) { .hbt-sem { display: none; } } @container pjx (max-width: 760px) { .hbt-lado { display: none; } .hbt-fichas { display: flex; } .hbt-corpo { padding: 14px 12px 40px; } .hbt-corpo .pm-grid.c4 { grid-template-columns: 1fr 1fr; gap: 10px; } .hbt-corpo .pm-grid.c2 { grid-template-columns: 1fr; } .hbt-dias { width: 100%; justify-content: space-between; } .hbt-corpo > .pm-head .pm-actions:has(.hbt-dias) { width: 100%; margin: 4px 0 0; } .hbt-quadro { display: flex; overflow-x: auto; margin: 0 -12px; padding: 0 12px 10px; } .hbt-col { width: 76vw; max-width: 280px; flex: none; } .hbt-30 i { width: 3px; } .hbt-30 { gap: 1px; } .hbt-lnovo { grid-template-columns: 1fr; } }
`;
