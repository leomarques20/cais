import { h } from '../../util.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, novoId } from './kit.js';
import { group, select, escHTML, ico } from '../escritorio/comum.js';
import {
  IC, areaAuto, arrastavel, avatar, aviso, baixarCSV, busca, campoPessoa, encher, estiloComum, estreita, focarTexto, historico, ib, menuEditar, nomeDoc, plural, semAcento, teclas, textoEditavel, topoDetalhes, transicao,
} from './kanban.js';

const SIT = {
  conforme: ['Conforme', '#34c759', IC.certo, 'Conformes'], nao_conforme: ['Não conforme', '#ff3b30', IC.x, 'Não conformes'],
  na: ['Não se aplica', '#8e8e93', '<path d="M5.5 10h9"/>', 'N/A'], pendente: ['Pendente', '#ff9500', '<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5V10l2.5 1.5"/>', 'Pendentes'],
};
const FRASE = { conforme: ['conforme', 'conformes'], nao_conforme: ['não conforme', 'não conformes'], na: ['não se aplica', 'não se aplicam'], pendente: ['pendente', 'pendentes'] };
const SECOES = { documentacao: 'Documentação', processo: 'Processo', seguranca: 'Segurança', outro: 'Outro', '': 'Geral' };
const nomeSecao = (k) => SECOES[k] ?? k;
/** Nome digitado → valor gravado (as categorias do PMOS continuam com a chave original). */
const chaveSecao = (n) => Object.entries(SECOES).find(([, l]) => semAcento(l) === semAcento(n.trim()))?.[0] ?? n.trim();
const item = (text = '', category = '', x = {}) => ({ id: novoId('checklist'), text, category, status: 'pendente', responsible: '', notes: '', ...x });
const de = (o) => () => Object.entries(o).flatMap(([c, l]) => l.map((t) => item(t, c)));
const M = {
  auditoria: {
    documentacao: ['Termo de referência assinado e com anexos', 'Publicação no diário oficial', 'Contrato e aditivos no processo'],
    processo: ['Trilha de aprovação completa', 'Plano de contingência definido', 'Indicadores acompanhados todo mês'], seguranca: ['Perfis de acesso revisados', 'Cópia de segurança testada']
  },
  reuniao: {
    Antes: ['Pauta enviada com dois dias de antecedência', 'Sala e videochamada reservadas', 'Material impresso ou compartilhado'],
    Durante: ['Lista de presença', 'Decisões registradas com responsável e prazo'], Depois: ['Ata enviada', 'Tarefas criadas e distribuídas']
  },
  sistema: {
    'Antes da publicação': ['Testes feitos no ambiente de homologação', 'Cópia do banco de dados', 'Usuários avisados da janela'],
    Publicação: ['Versão publicada', 'Teste rápido das telas principais'], Depois: ['Monitorar erros por 24 horas', 'Registrar a versão e as mudanças']
  },
};
const mini = (o) => `<div class="ckl-mini">${Object.entries(o).slice(0, 3).map(([c, l]) => `<b>${escHTML(nomeSecao(c))}</b>${l.slice(0, 3).map((t, i) => `<div><span>${escHTML(t)}</span><i class="${i ? '' : 'v'}"></i></div>`).join('')}`).join('') || `<b>Geral</b>${'<div><span class="r"></span><i></i></div>'.repeat(5)}`}</div>`;

export default {
  id: 'checklist', nome: 'Checklist', ext: 'checklist', nomeDoc: 'Checklist', largura: 1060, altura: 730,
  vazio: () => [],
  ler(texto) {
    const raw = JSON.parse(texto), l = Array.isArray(raw) ? raw : raw?.items;
    if (!Array.isArray(l)) throw new Error('não é um checklist');
    return l.filter((i) => i && typeof i === 'object').map((i) => ({
      ...i, id: String(i.id || novoId('checklist')), text: String(i.text ?? ''), category: String(i.category ?? ''), status: SIT[i.status] ? i.status : 'pendente',
      responsible: String(i.responsible ?? ''), notes: String(i.notes ?? '')
    }));
  },
  gravar: (e) => e.filter((i) => i.text.trim()).map(({ cais, ...i }) => ({ ...i, text: i.text.trim(), responsible: i.responsible.trim(), ...(cais?.em ? { cais } : {}) })),
  modelos: [
    { nome: 'Em branco', preview: mini({}), estado: () => [item()] }, { nome: 'Auditoria', desc: 'Documentos, processo e segurança', preview: mini(M.auditoria), estado: de(M.auditoria) },
    { nome: 'Reunião', desc: 'Antes, durante e depois', preview: mini(M.reuniao), estado: de(M.reuniao) },
    { nome: 'Publicar sistema', desc: 'Da homologação ao acompanhamento', preview: mini(M.sistema), estado: de(M.sistema) }
  ],

  montar(ctx) {
    estiloComum(ctx.root); estilo('checklist', ESTILO);
    let sel = null, filtro = '', texto = '', painelParado = false, verificando = null;
    const topo = h('div'), corpo = h('div.ckl-secoes'), conteudo = h('div.pm-content.ckl-conteudo', topo, corpo), inspetor = h('aside.of-inspector');
    ctx.root.append(h('div.pm-main', conteudo, inspetor));
    ctx.root.classList.toggle('ins-on', ctx.root.clientWidth > 900);
    const hist = historico(ctx, () => { verificando?.remove(); verificando = null; deslizar(render); }), is = () => ctx.estado, achar = (id) => is().find((i) => i.id === id);
    const secoes = () => [...new Set(is().map((i) => i.category))], nomes = () => [...new Set(is().map((i) => i.responsible.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const uteis = () => is().filter((i) => i.text.trim()), conta = (s, l = uteis()) => l.filter((i) => i.status === s).length;
    const balanco = () => Object.entries(FRASE).filter(([k]) => conta(k)).map(([k, f]) => plural(conta(k), ...f)).join(', ');
    const casa = (i) => (!filtro || i.status === filtro || i.id === sel) && (!texto.trim() || semAcento(`${i.text} ${i.notes} ${i.responsible}`).includes(semAcento(texto.trim())));
    const mudar = (k) => { hist.registrar(k); render(); }, deslizar = (fn) => transicao(corpo, '.ckl-item', fn);
    const textoDe = (id) => corpo.querySelector(`.ckl-item[data-id="${CSS.escape(id)}"] .ckl-txt`);

    // ---------------------------------------------------------------- ações
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDetalhes.classList.toggle('on', on); renderInspetor(); }
    function selecionar(id) { if (sel === id) return; sel = id; corpo.querySelectorAll('.ckl-item').forEach((e) => e.classList.toggle('sel', e.dataset.id === id)); renderInspetor(); }
    /** Marca a situação; clicar de novo na mesma volta para pendente. */
    function situar(i, s) {
      i.status = i.status === s ? 'pendente' : s; i.cais = { ...i.cais, em: i.status === 'pendente' ? undefined : new Date().toISOString() };
      hist.registrar(); trocar(i); renderTopo(); renderInspetor();
      if (i.status === 'nao_conforme' && !i.notes) corpo.querySelector(`.ckl-item[data-id="${CSS.escape(i.id)}"]`)?.classList.add('pede');
      // Com filtro ligado, o item resolvido sai da lista depois de um instante.
      else if (filtro && i.status !== filtro) setTimeout(() => { if (sel === i.id) sel = null; deslizar(render); }, 700);
    }
    const trocar = (i) => {
      corpo.querySelector(`.ckl-item[data-id="${CSS.escape(i.id)}"]`)?.replaceWith(linha(i));
      corpo.querySelectorAll('.ckl-sec').forEach((s) => {
        const l = uteis().filter((x) => x.category === s.dataset.k), ok = l.filter((x) => x.status !== 'pendente').length;
        s.querySelector('.ckl-feitos').textContent = `${ok} de ${l.length}`;
        s.querySelector('.pm-progress i').style.width = `${l.length ? (ok / l.length) * 100 : 0}%`;
      });
    };
    function novo(category = (sel && achar(sel)?.category) ?? secoes().at(-1) ?? '', depois) {
      const n = item('', category), l = is(), p = depois ? l.indexOf(depois) + 1 : l.findLastIndex((i) => i.category === category) + 1;
      filtro = texto = campoBusca.value = ''; l.splice(p || l.length, 0, n); sel = n.id; mudar(); focarTexto(textoDe(n.id));
    }
    function novaSecao() { let n = 'Nova seção', k = 2; while (secoes().includes(n)) n = `Nova seção ${k++}`; novo(n); renomear(n); }
    function renomear(k) {
      const t = [...corpo.querySelectorAll('.ckl-sec')].find((s) => s.dataset.k === k)?.querySelector('.ckl-nome'); if (!t) return;
      const i = h('input.ckl-nome-ed', { value: nomeSecao(k), 'aria-label': 'Nome da seção' }); let fim = false;
      const ok = (salvar) => {
        if (fim) return;
        fim = true;
        const n = chaveSecao(i.value), vazio = is().find((x) => x.category === k && !x.text);
        if (salvar && i.value.trim()) is().forEach((x) => { if (x.category === k) x.category = n; });
        mudar();
        if (vazio) focarTexto(textoDe(vazio.id));
      };
      i.addEventListener('blur', () => ok(true));
      i.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); ok(e.key === 'Enter'); } });
      t.replaceWith(i); i.focus(); i.select();
    }
    function apagar(id, quieto) {
      const i = achar(id), ids = [...corpo.querySelectorAll('.ckl-item')].map((e) => e.dataset.id), viz = ids[ids.indexOf(id) - 1];
      is().splice(is().indexOf(i), 1); sel = null; deslizar(() => mudar());
      if (quieto) focarTexto(viz && textoDe(viz)); else { if (estreita(ctx)) detalhes(false); aviso(ctx.root, `“${i.text || 'Item'}” apagado`, 'Desfazer', hist.desfazer); }
    }
    function reiniciar() {
      is().forEach((i) => { i.status = 'pendente'; delete i.cais; });
      filtro = '';
      mudar();
      aviso(ctx.root, 'Todos os itens voltaram para pendente', 'Desfazer', hist.desfazer);
    }
    function menuSecao(k, x, y) {
      const s = secoes(), p = s.indexOf(k), dela = is().filter((i) => i.category === k);
      const mover = (n) => {
        const ordem = [...s];
        ordem.splice(p, 1);
        ordem.splice(p + n, 0, k);
        is().splice(0, is().length, ...ordem.flatMap((c) => is().filter((i) => i.category === c)));
        deslizar(() => mudar());
      };
      showMenu([{ label: 'Novo item', action: () => novo(k) }, { label: 'Renomear seção', action: () => renomear(k) }, { sep: true }, {
        label: 'Marcar pendentes como conformes', disabled: !conta('pendente', dela),
        action: () => { dela.forEach((i) => { if (i.status === 'pendente') { i.status = 'conforme'; i.cais = { em: new Date().toISOString() }; } }); mudar(); }
      }, { sep: true },
        { label: 'Mover para cima', disabled: !p, action: () => mover(-1) }, { label: 'Mover para baixo', disabled: p === s.length - 1, action: () => mover(1) }, { sep: true },
        {
          label: 'Apagar seção',
          action: () => {
            dela.forEach((i) => is().splice(is().indexOf(i), 1));
            sel = null;
            mudar();
            aviso(ctx.root, `Seção “${nomeSecao(k)}” apagada com ${plural(dela.length, 'item', 'itens')}`, 'Desfazer', hist.desfazer);
          }
        }], x, y);
    }
    function menuItem(id, x, y) {
      const i = achar(id); selecionar(id);
      showMenu([...Object.entries(SIT).map(([k, [label]]) => ({ label, checked: i.status === k, action: () => { if (i.status !== k) situar(i, k === 'pendente' ? i.status : k); } })), { sep: true }, {
        label: 'Detalhes', action: () => detalhes(true)
      }, {
        label: 'Novo item abaixo', action: () => novo(i.category, i)
      },
        {
          label: 'Mover para a seção', submenu: secoes().map((k) => ({ label: nomeSecao(k), checked: k === i.category, action: () => { i.category = k; deslizar(() => mudar()); } }))
        }, { sep: true }, { label: 'Apagar', action: () => apagar(id) }], x, y);
    }

    // ---------------------------------------------------------------- desenho
    const botoes = (i, grande) => h(
      `div.ckl-bts${grande ? '.g' : ''}`, { role: 'group', 'aria-label': 'Situação' },
      ...['conforme', 'nao_conforme', 'na'].map((k) => h(
        `button${i.status === k ? '.on' : ''}`,
        {
          style: { '--c': SIT[k][1] }, title: SIT[k][0], 'aria-label': SIT[k][0], 'aria-pressed': String(i.status === k),
          onclick: (e) => { e.stopPropagation(); if (grande) grande(k); else { selecionar(i.id); situar(i, k); } }
        },
        k === 'na' ? h('span', 'N/A') : h('span', { html: ico(SIT[k][2]) }), grande ? h('b', SIT[k][0]) : null
      ))
    );
    const observacao = (i) => textoEditavel(
      i.notes,
      {
        ph: i.status === 'nao_conforme' ? 'O que está fora do padrão?' : 'Observação', classe: '.ckl-obs', aoFocar: () => selecionar(i.id),
        aoMudar(v) { i.notes = v; hist.registrar(`obs:${i.id}`); const a = sel === i.id && inspetor.querySelector('.ckl-notas'); if (a) a.value = v; }, aoEnter: (c) => c.blur(),
        aoSair() { if (!i.notes) trocar(i); }
      }
    );
    function linha(i) {
      const n = is().filter((x) => x.category === i.category).indexOf(i) + 1;
      return h(`div.ckl-item.${i.status}${sel === i.id ? '.sel' : ''}`, { 'data-id': i.id, style: { '--c': SIT[i.status][1] } },
        h('span.ckl-alca', { 'data-alca': '', title: 'Arrastar', html: ico(IC.alca) }), h('span.ckl-n', String(n)),
        h('div.ckl-meio', textoEditavel(i.text, {
          ph: 'O que verificar?', classe: '.ckl-txt', aoFocar: () => selecionar(i.id), aoEnter: (c) => (i.text.trim() ? novo(i.category, i) : c.blur()), aoVazio: () => i.notes || i.status !== 'pendente' || apagar(i.id, true),
          aoMudar(v) { i.text = v; hist.registrar(`texto:${i.id}`); const t = sel === i.id && inspetor.querySelector('.pjx-titulo'); if (t) t.value = v; renderTopo(); },
          // Criado e deixado em branco some; se já tinha observação ou situação, o texto volta.
          aoSair(antes) {
            if (i.text.trim() || !achar(i.id) || is().length < 2 || corpo.querySelector('.ckl-nome-ed')) return;
            if (antes.trim() && (i.notes || i.status !== 'pendente')) i.text = antes; else { is().splice(is().indexOf(i), 1); if (sel === i.id) sel = null; }
            mudar(`texto:${i.id}`);
          },
          aoColar(l) {
            const novos = l.slice(i.text.trim() ? 0 : 1).map((x) => item(x, i.category));
            if (!i.text.trim()) i.text = l[0];
            is().splice(is().indexOf(i) + 1, 0, ...novos);
            mudar();
            focarTexto(textoDe((novos.pop() || i).id));
          },
          vizinho(d) { const c = [...corpo.querySelectorAll('.ckl-txt')]; return c[c.indexOf(textoDe(i.id)) + d]; },
        }), observacao(i)),
        i.responsible.trim() ? avatar(i.responsible) : null, botoes(i), ib(
          'mais', 'Opções', (e) => { const r = e.currentTarget.getBoundingClientRect(); menuItem(i.id, r.left, r.bottom + 4); }, '.pjx-some'
        ));
    }
    function renderTopo() {
      const l = uteis(), t = l.length, vistos = t - conta('pendente'), pct = t ? Math.round((vistos / t) * 100) : 0, R = 2 * Math.PI * 26;
      let giro = 0;
      const arcos = ['conforme', 'nao_conforme', 'na'].map((k) => {
        const p = t ? conta(k) / t : 0, a = `<circle cx="32" cy="32" r="26" stroke="${SIT[k][1]}" stroke-dasharray="${Math.max(0, p * R - 1.5)} ${R}" stroke-dashoffset="${-giro * R}"/>`;
        giro += p;
        return p ? a : '';
      }).join('');
      encher(topo, h('div.ckl-topo', h(
        'div.ckl-anel',
        { html: `<svg viewBox="0 0 64 64" fill="none" stroke-width="7"><circle cx="32" cy="32" r="26" stroke="var(--pm-line)"/><g transform="rotate(-90 32 32)">${arcos}</g></svg>` },
        h('b', `${pct}%`)
      ),
        h(
          'div.ckl-res',
          h(
            'b',
            !t ? 'Checklist vazio' : vistos === t ? (conta('nao_conforme') ? `Verificado, com ${plural(conta('nao_conforme'), 'não conformidade', 'não conformidades')}` : 'Tudo verificado') : `${vistos} de ${plural(t, 'item verificado', 'itens verificados')}`
          ),
          h(
            'span',
            t ? (vistos - conta('na') ? `${Math.round((conta('conforme') / (vistos - conta('na'))) * 100)}% de conformidade nos itens avaliados` : 'Marque cada item como conforme, não conforme ou N/A') : 'Escreva o primeiro item abaixo'
          )
        ),
        h(
          'div.ckl-filtros',
          ...Object.entries(SIT).map(([k, [, c, , l2]]) => h(
            `button${filtro === k ? '.on' : ''}`,
            { style: { '--c': c }, 'aria-pressed': String(filtro === k), onclick: () => { filtro = filtro === k ? '' : k; sel = null; deslizar(render); } }, h('b', String(conta(k))),
            h('span', h('i.pm-dot', { style: { '--c': c } }), l2)
          ))
        )));
    }
    function render() {
      if (hist.novo()) { sel = null; filtro = texto = campoBusca.value = ''; verificando?.remove(); verificando = null; }
      const y = conteudo.scrollTop;
      encher(corpo, secoes().map((k) => {
        const l = is().filter((i) => i.category === k), vis = l.filter(casa), ok = l.filter((i) => i.text.trim() && i.status !== 'pendente').length, n = l.filter((i) => i.text.trim()).length;
        return vis.length || (!filtro && !texto) ? h('section.pm-card.ckl-sec', { 'data-k': k }, h(
          'header', h('span.ckl-nome', nomeSecao(k)), h('span.ckl-feitos', `${ok} de ${n}`),
          h('div.pm-progress', h('i', { style: { width: `${n ? (ok / n) * 100 : 0}%`, '--c': '#34c759' } })),
          ib('mais', 'Opções da seção', (e) => { const r = e.currentTarget.getBoundingClientRect(); menuSecao(k, r.left, r.bottom + 4); })
        ),
          h('div.ckl-lista', { 'data-k': k }, vis.map(linha)), filtro || texto ? null : h('button.pm-add', { onclick: () => novo(k) }, '+ Adicionar item')) : null;
      }), is().some(casa) ? null : h(
        'div.pm-empty', { html: ico(IC.lista) }, h('b', is().length ? 'Nenhum item com este filtro' : 'Comece o checklist'),
        h('span', is().length ? 'Escolha outra situação acima.' : 'Crie os itens e depois toque em Verificar.'),
        is().length ? null : h('button.btn.primary', { onclick: () => novo('') }, 'Adicionar item')
      ));
      conteudo.scrollTop = y; renderTopo(); renderInspetor();
    }
    function resumo() {
      const nc = uteis().filter((i) => i.status === 'nao_conforme'), carga = Object.entries(uteis().filter((i) => i.status === 'nao_conforme' || i.status === 'pendente').reduce((a, i) => { const n = i.responsible.trim(); a[n] = (a[n] || 0) + 1; return a; }, {})).sort((a, b) => b[1] - a[1]).slice(0, 7);
      return [topoDetalhes('Resumo', () => detalhes(false)), nc.length ? group(
        'Não conformidades',
        nc.map((i) => h(
          'button.ckl-nc', { onclick: () => { filtro = ''; sel = i.id; render(); corpo.querySelector('.ckl-item.sel')?.scrollIntoView({ block: 'center', behavior: 'smooth' }); } },
          h('b', i.text), i.notes ? h('span', i.notes) : null
        ))
      ) : null,
        carga.length ? group('Em aberto por responsável', carga.map(([n, q]) => h('div.ckl-gente', avatar(n), h('span', n || 'Sem responsável'), h('b', String(q))))) : null, group(
          'Atalhos', h('div.of-muted', 'Com um item selecionado: 1 conforme, 2 não conforme, 3 não se aplica, 0 pendente. Enter cria o próximo item.')
        )].filter(Boolean);
    }
    function ficha(i) {
      const grava = (campo) => (v) => { i[campo] = v; hist.registrar(`${campo}:${i.id}`); painelParado = true; trocar(i); painelParado = false; };
      return [topoDetalhes('Item', () => detalhes(false)), areaAuto(i.text, grava('text'), { ph: 'O que verificar?', classe: '.pjx-titulo', aoEnter: (x) => x.blur() }),
        group(
          'Situação',
          h(
            'div.ckl-sits',
            Object.entries(SIT).map(([k, [l, c]]) => h(
              `button${i.status === k ? '.on' : ''}`, { style: { '--c': c }, onclick: () => { if (i.status !== k) situar(i, k === 'pendente' ? i.status : k); } },
              h('i.pm-dot', { style: { '--c': c } }), l
            ))
          ),
          i.cais?.em ? h('small.of-muted', `Verificado em ${new Date(i.cais.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}`) : null
        ),
        group(
          'Observação',
          areaAuto(i.notes, grava('notes'), { ph: i.status === 'nao_conforme' ? 'O que está fora do padrão?' : 'Evidência, pendência ou combinado', classe: '.pm-field.ckl-notas' })
        ), group('Responsável', campoPessoa(i.responsible, nomes(), grava('responsible'))),
        group('Seção', select(secoes().map((k) => [k, nomeSecao(k)]), i.category, (v) => { i.category = v; deslizar(() => mudar()); })), h(
          'div.ckl-fim',
          h(
            'button.btn', { onclick: () => { const c = { ...JSON.parse(JSON.stringify(i)), id: novoId('checklist') }; is().splice(is().indexOf(i) + 1, 0, c); sel = c.id; mudar(); } },
            'Duplicar'
          ),
          h('button.btn.pjx-perigo', { onclick: () => apagar(i.id) }, 'Apagar')
        )];
    }
    function renderInspetor() {
      if (painelParado || !ctx.root.classList.contains('ins-on')) return;
      const i = sel && achar(sel), y = inspetor.dataset.de === (i ? sel : '') ? inspetor.scrollTop : 0;
      encher(inspetor, i ? ficha(i) : resumo()); inspetor.dataset.de = i ? sel : ''; inspetor.scrollTop = y;
    }
    /** Um item por vez, com botões grandes: bom para verificar em campo, pelo celular. */
    function verificar() {
      const l = uteis(); if (!l.length) return novo('');
      let p = Math.max(0, l.findIndex((i) => i.status === 'pendente'));
      verificando = h('div.ckl-ver');
      const sair = () => { verificando?.remove(); verificando = null; render(); };
      const andar = (n) => { p = Math.min(l.length, Math.max(0, p + n)); desenhar(); }, faltam = () => l.filter((i) => i.status === 'pendente').length;
      /** Vai ao próximo pendente; com voltar, recomeça pelos que ficaram para trás. */
      const seguir = (voltar) => {
        const prox = l.findIndex((i, k) => k > p && i.status === 'pendente'), ant = voltar ? l.findIndex((i) => i.status === 'pendente') : -1;
        p = prox >= 0 ? prox : ant >= 0 ? ant : l.length;
        desenhar();
      };
      const desenhar = () => {
        const i = l[p], barra = h(
          'div.ckl-ver-topo', h('button.btn', { onclick: sair }, 'Concluir'),
          h('div.pm-progress', h('i', { style: { width: `${((l.length - faltam()) / l.length) * 100}%`, '--c': '#34c759' } })),
          h('span', i ? `${p + 1} de ${l.length}` : plural(l.length, 'item', 'itens'))
        );
        if (!i) return encher(
          verificando, barra,
          h(
            `div.ckl-ver-fim${faltam() ? '.falta' : ''}`, h('span', { html: ico(faltam() ? SIT.pendente[2] : IC.certo) }),
            h('h2', faltam() ? (faltam() === 1 ? 'Falta 1 item' : `Faltam ${faltam()} itens`) : 'Verificação concluída'), h('p', balanco()),
            h('div.ckl-ver-bts', faltam() ? h('button.btn', { onclick: () => { p = -1; seguir(true); } }, 'Continuar') : null, h('button.btn.primary', { onclick: sair }, 'Ver o checklist'))
          )
        );
        const marcar = (k) => {
          i.status = k;
          i.cais = { ...i.cais, em: new Date().toISOString() };
          hist.registrar();
          if (k === 'nao_conforme') { desenhar(); verificando.querySelector('textarea').focus(); } else {
            desenhar();
            setTimeout(() => { if (l[p] === i && verificando) seguir(true); }, 260);
          }
        };
        encher(verificando, barra, h(
          'div.ckl-ver-item', h('small', nomeSecao(i.category)), h('h2', i.text), i.responsible ? h('div.ckl-gente', avatar(i.responsible), h('span', i.responsible)) : null,
          botoes(i, marcar),
          areaAuto(i.notes, (v) => { i.notes = v; hist.registrar(`obs:${i.id}`); }, { ph: i.status === 'nao_conforme' ? 'O que está fora do padrão?' : 'Observação (opcional)' })
        ),
          h(
            'div.ckl-ver-pe', h('button.btn', { disabled: !p, onclick: () => andar(-1) }, 'Anterior'),
            h(
              'button.btn.primary', { onclick: () => (i.status === 'na' || i.status === 'conforme' ? andar(1) : seguir(i.status === 'nao_conforme')) },
              i.status === 'pendente' ? 'Pular' : 'Próximo'
            )
          ));
      };
      verificando.marcar = (k) => verificando.querySelector('.ckl-bts') && verificando.querySelectorAll('.ckl-bts button')[k]?.click(); verificando.andar = andar; verificando.sair = sair;
      desenhar(); ctx.root.append(verificando); document.activeElement?.blur?.();
    }

    // ---------------------------------------------------------------- mouse, toque e teclado
    conteudo.addEventListener(
      'click',
      (e) => {
        const i = e.target.closest('.ckl-item');
        if (i) {
          selecionar(i.dataset.id);
          if (estreita(ctx) && !e.target.closest('[contenteditable], button')) detalhes(true);
        } else if (!e.target.closest('button, input') && sel) { sel = null; render(); }
      }
    );
    corpo.addEventListener('contextmenu', (e) => { const i = e.target.closest('.ckl-item'); if (i) { e.preventDefault(); menuItem(i.dataset.id, e.clientX, e.clientY); } });
    corpo.addEventListener('dblclick', (e) => { const n = e.target.closest('.ckl-nome'); if (n) renomear(n.closest('.ckl-sec').dataset.k); });
    arrastavel(conteudo, { item: '.ckl-item', lista: '.ckl-lista', soAlca: true, empilhadas: true, reto: true, classe: 'pm-checklist', aoSegurar: (el, x, y) => menuItem(el.dataset.id, x, y),
      aoSoltar({ el, lista: l, antes }) {
        const i = achar(el.dataset.id), ult = [...l.querySelectorAll(':scope > .ckl-item')].filter((x) => x !== el).pop();
        is().splice(is().indexOf(i), 1);
        const p = antes ? is().findIndex((x) => x.id === antes.dataset.id) : ult ? is().findIndex((x) => x.id === ult.dataset.id) + 1 : is().length;
        is().splice(p, 0, i);
        i.category = l.dataset.k;
        mudar();
      } });
    teclas(ctx, hist, (e, digitando) => {
      if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = { 1: 'conforme', 2: 'nao_conforme', 3: 'na' }[e.key];
      if (verificando) {
        if (k) { e.preventDefault(); verificando.marcar(+e.key - 1); } else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.target.closest('button'))) verificando.andar(1);
        else if (e.key === 'ArrowLeft') verificando.andar(-1);
        else if (e.key === 'Escape') verificando.sair();
        return;
      }
      if (sel && (k || e.key === '0')) { const i = achar(sel); if (k ? i.status !== k : i.status !== 'pendente') situar(i, k || i.status); }
      else if (e.key === 'n' || e.key === 'N') { e.preventDefault(); novo(); } else if (e.key === '/') { e.preventDefault(); campoBusca.focus(); }
      else if (sel && (e.key === 'Backspace' || e.key === 'Delete')) { e.preventDefault(); apagar(sel); } else if (sel && e.key === 'Enter' && !e.target.closest('button')) {
        e.preventDefault();
        focarTexto(textoDe(sel));
      }
      else if (/^Arrow(Up|Down)$/.test(e.key)) {
        const ids = [...corpo.querySelectorAll('.ckl-item')].map((x) => x.dataset.id), n = ids[sel ? ids.indexOf(sel) + (e.key === 'ArrowUp' ? -1 : 1) : 0];
        if (n) { e.preventDefault(); selecionar(n); corpo.querySelector('.ckl-item.sel')?.scrollIntoView({ block: 'nearest' }); }
      }
    });
    const campoBusca = busca('Buscar', (v) => { texto = v; render(); }), btnDetalhes = bigBtn('format', 'Detalhes', () => detalhes());
    btnDetalhes.classList.toggle('on', ctx.root.classList.contains('ins-on'));
    return {
      render, foco: () => { const v = is().find((i) => !i.text); if (v) focarTexto(textoDe(v.id)); },
      barra: [
        campoBusca, bigBtn('plus', 'Item', () => novo()), bigBtn('<path d="M3.5 5.5h13M3.5 10h6M3.5 14.5h6M14 10.5v5M11.5 13h5"/>', 'Seção', novaSecao),
        bigBtn('play', 'Verificar', verificar), btnDetalhes
      ],
      menus: () => ({
        Editar: menuEditar(hist),
        Checklist: [
          { label: 'Novo item', shortcut: 'N', action: () => novo() }, { label: 'Nova seção', action: novaSecao }, { sep: true }, { label: 'Verificar item a item', action: verificar },
          { label: 'Reiniciar (tudo pendente)', action: reiniciar }, { sep: true }, { label: 'Mostrar/ocultar Detalhes', action: () => detalhes() }
        ]
      }),
      exportar: [{
        label: 'Lista em CSV (planilha)',
        action: () => baixarCSV(
          [
            ['Seção', 'Item', 'Situação', 'Responsável', 'Observação', 'Verificado em'],
            ...uteis().map((i) => [nomeSecao(i.category), i.text, SIT[i.status][0], i.responsible, i.notes, i.cais?.em ? new Date(i.cais.em).toLocaleString('pt-BR') : ''])
          ],
          nomeDoc(ctx)
        )
      }],
      imprimir: () => `<style>@page{size:A4;margin:1.5cm}body{font:10pt -apple-system,Helvetica,Arial;color:#1d1d1f;margin:0}h1{font-size:19pt;margin:0}.s{color:#6e6e73;margin:2px 0 12px}h2{font-size:12pt;margin:16px 0 4px}table{width:100%;border-collapse:collapse}th{font-size:8pt;color:#6e6e73;font-weight:600;text-align:left}td,th{border:1px solid #d1d1d6;padding:5px 7px;vertical-align:top}tr{break-inside:avoid}.c{width:30px;text-align:center;font-size:12pt;padding:3px 0}th.c{font-size:8pt}.n{width:22px;color:#6e6e73}.r{width:20%}small{display:block;color:#48484a;margin-top:2px}.x{color:#d70015}.a{display:flex;gap:40px;margin-top:46px;break-inside:avoid}.a div{flex:1;border-top:1px solid #1d1d1f;padding-top:5px;color:#48484a;font-size:9pt}</style><h1>${escHTML(nomeDoc(ctx))}</h1><div class="s">${new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })} · ${balanco()}</div>${secoes().map((k) => { const l = uteis().filter((i) => i.category === k); return l.length ? `<h2>${escHTML(nomeSecao(k))}</h2><table><tr><th class="n"></th><th>Item</th><th class="c">Sim</th><th class="c">Não</th><th class="c">N/A</th><th class="r">Responsável</th></tr>${l.map((i, n) => `<tr><td class="n">${n + 1}</td><td>${escHTML(i.text)}${i.notes ? `<small>${escHTML(i.notes)}</small>` : ''}</td>${['conforme', 'nao_conforme', 'na'].map((s) => `<td class="c ${s === 'nao_conforme' && i.status === s ? 'x' : ''}">${i.status === s ? '☒' : '☐'}</td>`).join('')}<td>${escHTML(i.responsible)}</td></tr>`).join('')}</table>` : ''; }).join('')}<div class="a"><div>Verificado por</div><div>Data e assinatura</div></div>`,
    };
  },
};

const ESTILO = `
.ckl-conteudo { padding: 16px 20px 40px; } .ckl-topo { display: flex; align-items: center; gap: 16px; flex-wrap: wrap; margin-bottom: 16px; } .ckl-anel { position: relative; width: 64px; height: 64px; flex: none; } .ckl-anel svg { width: 64px; height: 64px; display: block; } .ckl-anel circle { transition: stroke-dasharray .4s; } .ckl-anel b { position: absolute; inset: 0; display: grid; place-items: center; font-size: 14px; font-variant-numeric: tabular-nums; }
.ckl-res { flex: 1; min-width: 190px; } .ckl-res b { display: block; font-size: 17px; letter-spacing: -.01em; } .ckl-res span { color: var(--text-2); } .ckl-filtros { display: flex; gap: 8px; } .ckl-filtros button { border: 0; border-radius: 10px; background: var(--pm-card); color: var(--text); box-shadow: 0 0 0 .5px var(--pm-line); padding: 7px 12px 8px; text-align: left; min-width: 96px; } .ckl-filtros b { display: block; font-size: 19px; line-height: 22px; font-variant-numeric: tabular-nums; } .ckl-filtros span { display: flex; align-items: center; gap: 5px; font-size: 11.5px; color: var(--text-2); white-space: nowrap; } .ckl-filtros .pm-dot { width: 7px; height: 7px; } .ckl-filtros .on { box-shadow: 0 0 0 2px var(--c); }
.ckl-sec { padding: 10px 8px 6px; margin-bottom: 14px; } .ckl-sec header { display: flex; align-items: center; gap: 10px; padding: 0 4px 6px 12px; } .ckl-nome { font-size: 14px; font-weight: 650; } .ckl-nome-ed { border: 0; border-radius: 5px; outline: none; font: 650 14px var(--font); background: var(--win-bg); color: var(--text); padding: 1px 5px; margin: -1px -5px; box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .45); } .ckl-feitos { color: var(--text-2); font-size: 12px; margin-left: auto; } .ckl-sec header .pm-progress { width: 90px; }
.ckl-lista { position: relative; min-height: 6px; } .ckl-item { display: flex; align-items: flex-start; gap: 8px; padding: 7px 4px 7px 0; border-radius: 8px; background: var(--pm-card); position: relative; } .ckl-item + .ckl-item::before { content: ""; position: absolute; left: 34px; right: 6px; top: 0; height: 1px; background: var(--pm-line); } .ckl-item:hover { background: color-mix(in srgb, var(--text) 3%, var(--pm-card)); } .ckl-item.sel { background: color-mix(in srgb, var(--accent) 11%, var(--pm-card)); }
.ckl-alca { width: 12px; height: 24px; display: grid; place-items: center; color: var(--text-3); opacity: 0; flex: none; margin-right: -8px; } .ckl-alca svg { width: 14px; height: 14px; } .ckl-item:hover .ckl-alca, .ckl-item.rhover .ckl-alca { opacity: 1; } @media (pointer: coarse) { .ckl-alca { opacity: .7; } }
.ckl-n { width: 22px; text-align: right; color: var(--text-2); font-size: 12px; line-height: 24px; flex: none; font-variant-numeric: tabular-nums; } .ckl-meio { flex: 1; min-width: 0; padding-top: 2px; } .ckl-meio .pjx-txt { display: block; } .ckl-obs { font-size: 12px; line-height: 17px; color: var(--text-2); } .ckl-item:not(.sel):not(.pede) .ckl-obs:empty:not(:focus) { display: none; } .ckl-item.nao_conforme .ckl-obs { color: color-mix(in srgb, #ff3b30 75%, var(--pjx-tinta)); } .ckl-item.na .ckl-txt { color: var(--text-2); } .ckl-item .pm-ib { margin-top: 0; }
.ckl-bts { display: flex; gap: 4px; flex: none; } .ckl-bts button { width: 32px; height: 24px; border: 0; border-radius: 7px; background: var(--field-bg); color: var(--text-2); display: grid; place-items: center; padding: 0; transition: background .12s; } .ckl-bts span { display: grid; font-size: 10.5px; font-weight: 700; } .ckl-bts svg { width: 16px; height: 16px; stroke-width: 2.1; } .ckl-bts button:hover, .ckl-bts .rhover { color: var(--c); background: color-mix(in srgb, var(--c) 15%, transparent); } .ckl-bts .on { background: var(--c) !important; color: #fff !important; }
.ckl-sits { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; } .ckl-sits button { border: 0; height: 28px; border-radius: 7px; background: var(--field-bg); color: var(--text); font-size: 11.5px; white-space: nowrap; display: flex; align-items: center; gap: 6px; padding: 0 8px; } .ckl-sits .on { background: color-mix(in srgb, var(--c) 18%, transparent); box-shadow: inset 0 0 0 1.5px var(--c); font-weight: 600; }
.ckl-nc { border: 0; border-left: 3px solid #ff3b30; background: none; color: var(--text); text-align: left; padding: 1px 0 1px 9px; font-size: 12.5px; } .ckl-nc b { font-weight: 550; display: block; } .ckl-nc span { color: var(--text-2); font-size: 12px; } .ckl-gente { display: flex; align-items: center; gap: 8px; font-size: 12.5px; } .ckl-gente b { margin-left: auto; } .ckl-fim { display: flex; gap: 8px; padding-top: 12px; } .ckl-fim .btn { flex: 1; height: 26px; }
.ckl-ver { position: absolute; inset: 0; z-index: 40; background: var(--pm-card-2); display: flex; flex-direction: column; animation: of-in .2s ease-out; } .ckl-ver-topo { display: flex; align-items: center; gap: 14px; padding: 12px 18px; color: var(--text-2); font-variant-numeric: tabular-nums; } .ckl-ver-topo .pm-progress { flex: 1; } .ckl-ver .btn { height: 28px; padding: 0 14px; }
.ckl-ver-item { flex: 1; overflow: auto; width: min(620px, 100%); margin: 0 auto; padding: 4vh 22px 20px; display: flex; flex-direction: column; gap: 14px; animation: cklEntra .25s cubic-bezier(.2, .8, .2, 1); } @keyframes cklEntra { from { opacity: 0; transform: translateX(24px); } } .ckl-ver-item small { color: var(--accent); font-weight: 650; font-size: 13px; } .ckl-ver-item h2 { margin: 0; font-size: 26px; line-height: 1.25; letter-spacing: -.015em; overflow-wrap: anywhere; } .ckl-ver-item textarea { flex: none; font-size: 15px; padding: 10px 12px; min-height: 44px !important; background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line); border-radius: 10px; }
.ckl-bts.g { gap: 10px; margin-top: 8px; } .ckl-bts.g button { flex: 1; width: auto; height: 92px; border-radius: 16px; background: var(--pm-card); box-shadow: 0 0 0 .5px var(--pm-line), 0 2px 8px rgba(0, 0, 0, .06); color: var(--c); align-content: center; gap: 7px; } .ckl-bts.g svg { width: 28px; height: 28px; } .ckl-bts.g span { font-size: 17px; height: 28px; place-items: center; } .ckl-bts.g b { font-size: 13px; color: var(--text); } .ckl-bts.g .on b { color: #fff; }
.ckl-ver-pe { display: flex; justify-content: space-between; padding: 12px 18px 18px; } .ckl-ver-pe .btn[disabled] { opacity: .4; } .ckl-ver-fim { flex: 1; display: grid; place-content: center; justify-items: center; text-align: center; padding: 20px; } .ckl-ver-fim > span { width: 76px; height: 76px; border-radius: 50%; background: #34c759; color: #fff; display: grid; place-items: center; } .ckl-ver-fim svg { width: 42px; height: 42px; } .ckl-ver-fim.falta > span { background: #ff9500; } .ckl-ver-bts { display: flex; gap: 8px; } .ckl-ver-fim h2 { margin: 16px 0 2px; font-size: 22px; } .ckl-ver-fim p { color: var(--text-2); margin: 0 0 18px; }
.ckl-mini { position: absolute; inset: 0; padding: 10px 12px; background: #fff; font: 7.5px/1.3 -apple-system, Helvetica; color: #333; text-align: left; overflow: hidden; } .ckl-mini b { display: block; margin: 5px 0 3px; } .ckl-mini div { display: flex; align-items: center; gap: 4px; padding: 2px 0; border-bottom: .5px solid #eee; } .ckl-mini span { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ckl-mini i { width: 11px; height: 8px; border-radius: 2.5px; background: #e5e5ea; flex: none; } .ckl-mini .v { background: #34c759; } .ckl-mini .r { height: 4px; background: #e5e5ea; border-radius: 2px; margin-right: 30px; }
@container pjx (max-width: 760px) { .ckl-conteudo { padding: 12px 10px 40px; } .ckl-filtros { width: 100%; gap: 6px; } .ckl-filtros button { flex: 1; min-width: 0; padding: 6px 8px; } .ckl-filtros span { font-size: 10px; overflow: hidden; } .ckl-filtros .pm-dot { display: none; } .ckl-item { flex-wrap: wrap; } .ckl-meio { flex: 1 1 0; } .ckl-bts:not(.g) { order: 5; flex-basis: 100%; padding: 4px 4px 2px 28px; } .ckl-bts:not(.g) button { flex: 1; height: 32px; } .ckl-sec header .pm-progress { width: 60px; } .ckl-ver-item { padding-top: 2vh; } .ckl-ver-item h2 { font-size: 23px; } }
`;
