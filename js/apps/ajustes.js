// Ajustes do Cais (no estilo dos Ajustes do Sistema).
import { h, fmtBytes, pickFiles, compact, clamp } from '../util.js';
import { wm } from '../wm.js';
import { store } from '../store.js';
import { vfs, DIRS, displayName } from '../vfs.js';
import { register, apps, launch, sys } from '../core.js';
import { appIcon, glyph } from '../icons.js';
import { WALLPAPERS } from '../wallpapers.js';
import { RESOLUCOES, aplicarResolucao, resolucaoFunciona } from '../resolucao.js';
import { ACOES_CANTO, protecaoDeTela, sobreEsteCais, wallpaperCss } from '../system.js';
import { foco, focoAtivo, limparNotificacoes, notify, opcoesFoco, textoFoco } from '../notificacoes.js';
import { CIDADES, buscarCidade, editarWidgets } from '../widgets.js';
import { semServidor } from '../net.js';

const ACCENTS = ['#7d5cff', '#007aff', '#30b0c7', '#34c759', '#ffcc00', '#ff9500', '#ff3b30', '#ff2d55', '#af52de', '#8e8e93'];
// [id, nome, glifo, cor, outras palavras (Busca e campo de busca)]; null separa os grupos da lista
const SECTIONS = [
  ['notificacoes', 'Notificações e Foco', 'bell', '#ff3b30', 'avisos nao perturbe silenciar historico'], null,
  ['aparencia', 'Aparência', 'sun', '#3b82f6', 'modo escuro claro tema cor de destaque transparencia nome usuario'], ['papel', 'Papel de Parede', 'image', '#22b8cf', 'fundo imagem foto'], ['dock', 'Mesa e Dock', 'desktop', '#1c1c1e', 'icones pilhas janelas encaixe cantos ativos genio minimizar recentes ampliacao posicao'],
  ['menubar', 'Barra de Menus', 'control', '#8e8e93', 'central de controle relogio bateria wifi som segundos transparente'], ['widgets', 'Widgets e Clima', 'cloud', '#0a84ff', 'cidade previsao tempo temperatura relogio mundial'], ['tela', 'Tela', 'screen', '#007aff', 'brilho night shift tamanho do texto resolucao tela cheia mesas'], ['protecao', 'Proteção de Tela', 'moon', '#5e5ce6', 'descanso ondas relogio fotos parado inatividade'], null,
  ['navegador', 'Navegador', 'link', '#6366f1', 'busca google pagina inicial sites'], ['mouse', 'Mouse e Trackpad', 'mouse', '#71717a', 'cursor velocidade rolagem clicar'], ['acoes', 'Ações Rápidas', 'overview', '#64748b', 'barra celular controle'], ['teclado', 'Teclado', 'keyboard', '#6b7280', 'bluetooth digitar'], ['atalhos', 'Atalhos de Teclado', 'key', '#f97316', 'teclas comandos option'], null,
  ['armazenamento', 'Armazenamento', 'doc', '#78716c', 'espaco disco lixeira apagar tudo'], ['permissoes', 'Permissões', 'lock', '#2563eb', 'camera microfone localizacao privacidade'], ['gravacao', 'Gravação', 'record', '#ef4444', 'gravar tela audio video'], ['controle', 'Controle pelo Celular', 'phone', '#22c55e', 'codigo pareamento trackpad iphone'], ['terminal', 'Terminal SSH', 'key', '#27272a', 'servidor chave'], ['sobre', 'Sobre', 'info', '#8e8e93', 'versao navegador memoria aparelho informacoes'],
];
// Ajustes que têm nome próprio na Busca: [nome, página, outras palavras]
const DIRETOS = [['Cantos Ativos', 'dock', 'canto cursor mission control'], ['Night Shift', 'tela', 'luz quente amarela noite'], ['Cor de Destaque', 'aparencia', 'azul tema'], ['Tamanho do Texto', 'tela', 'fonte letra maior'], ['Não Perturbe', 'notificacoes', 'foco silencio'], ['Cidade do Clima', 'widgets', 'previsao do tempo'], ['Relógio Mundial', 'widgets', 'fuso cidades'], ['Brilho', 'tela', 'escurecer'], ['Posição do Dock', 'dock', 'esquerda direita embaixo'], ['Efeito ao Minimizar', 'dock', 'genio escala'], ['Seu Nome', 'aparencia', 'usuario']];
const SINO = '<path d="M6.5 16.5v-5.8a5.5 5.5 0 0 1 11 0v5.8l1.6 1.8H4.9zM10 20.3a2.1 2.1 0 0 0 4 0" />';
const glifo = (g) => (g === 'bell' ? glyph('clock').replace(/(<svg[^>]*>).*(<\/svg>)/, `$1${SINO}$2`) : glyph(g));
const semAcento = (t) => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Versão sem servidor (GitHub Pages): sem Controle pelo Celular nem Terminal SSH; entra a página da IA com a chave do aparelho.
if (semServidor) {
  const t = SECTIONS.findIndex((s) => s?.[0] === 'terminal');
  SECTIONS.splice(t, 1, ['ia', 'Inteligência Artificial', 'star', '#7d5cff', 'ia chave zai glm assistente inteligencia artificial']);
  SECTIONS.splice(SECTIONS.findIndex((s) => s?.[0] === 'controle'), 1);
}
const PAGINAS = SECTIONS.filter(Boolean);
/** Lista usada pela Busca do Cais para abrir um ajuste pelo nome. */
sys.ajustesIndice = () => {
  const icone = ([, , g, cor]) => `<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="20.5" fill="${cor}"/><g transform="translate(22 22) scale(2.33)" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" color="#fff">${glifo(g).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`;
  const pag = (id) => PAGINAS.find((s) => s[0] === id);
  return [...PAGINAS.map((s) => ({ id: s[0], nome: s[1], palavras: s[4], icone: icone(s), resumo: '' })), ...DIRETOS.map(([nome, id, palavras]) => ({ id, nome, palavras, icone: icone(pag(id)), resumo: `Fica em ${pag(id)[1]}` }))];
};

// Componentes
const row = (label, control, sub) => h('div.st-row', h('div.st-label', label, sub ? h('small', sub) : null), control);
const group = (...rows) => h('div.st-group', ...rows);
const toggle = (key, after) => {
  const b = h(`button.switch${store.get(key) ? '.on' : ''}`, { role: 'switch' });
  b.onclick = () => { store.set(key, !store.get(key)); b.classList.toggle('on', !!store.get(key)); after?.(); };
  return b;
};
const seg = (key, options, after) => {
  const s = h('div.segmented');
  for (const [v, label] of options) {
    const b = h(`button${store.get(key) === v ? '.on' : ''}`, label);
    b.onclick = () => { store.set(key, v); s.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); after?.(); };
    s.append(b);
  }
  return s;
};
const range = (key, min, max, step = 1) => {
  const r = h('input.st-range', { type: 'range', min, max, step, value: store.get(key) });
  r.oninput = () => store.set(key, Number(r.value));
  return r;
};
const select = (key, options, after) => {
  const s = h('select.field', ...options.map(([v, l]) => h('option', { value: v, selected: String(store.get(key)) === String(v) }, l)));
  s.onchange = () => { store.set(key, typeof store.get(key) === 'number' ? Number(s.value) : s.value); after?.(); };
  return s;
};
const titulo = (t, ...mais) => h('div.st-head', h('h3', t), ...mais);
const refazer = () => sys.ajustesRefresh?.();
/** Cantos Ativos: uma tela em miniatura com uma escolha em cada canto. */
const cantos = () => h('div.st-cantos', h('div.st-mini', { style: { backgroundImage: wallpaperCss() } }), ...['TL', 'TR', 'BL', 'BR'].map((c) => { const s = select(`hotCorner${c}`, Object.entries(ACOES_CANTO).map(([v, [l]]) => [v, v === 'nada' ? '—' : l])); s.classList.add(`c${c}`); s.setAttribute('aria-label', { TL: 'Canto superior esquerdo', TR: 'Canto superior direito', BL: 'Canto inferior esquerdo', BR: 'Canto inferior direito' }[c]); return s; }));

const PAGES = {
  notificacoes: () => [
    group(
      row('Não Perturbe', (() => { const b = h(`button.switch${focoAtivo() ? '.on' : ''}`, { role: 'switch' }); b.onclick = () => { foco(!focoAtivo()); refazer(); }; return b; })(), focoAtivo() ? textoFoco() : 'Os avisos vão direto para a Central de Notificações'),
      row('Ativar por um tempo', h('div.st-botoes', ...opcoesFoco().filter((o) => o.ate).map((o) => h('button.btn', { onclick: () => { o.action(); refazer(); } }, o.label)))),
    ),
    group(
      row('Central de Notificações', h('button.btn', { onclick: () => setTimeout(() => sys.abrirCentral(), 0) }, 'Abrir'), 'Clique no relógio da barra de menus, ou ⌃⌥N'),
      row('Aviso de teste', h('button.btn', { onclick: () => notify('Aviso de teste', 'É assim que os avisos do Cais aparecem. Deslize para a direita para dispensar.', 'ajustes') }, 'Mostrar')),
      row('Histórico de avisos', h('button.btn', { onclick: () => limparNotificacoes() }, 'Limpar')),
    ),
  ],
  aparencia: () => [
    group(
      row('Aparência', seg('appearance', [['claro', 'Claro'], ['escuro', 'Escuro'], ['auto', 'Automático']])),
      row('Cor de destaque', h('div.st-accents', ...ACCENTS.map((c) => {
        const b = h(`button.st-accent${store.get('accent') === c ? '.on' : ''}`, { style: { background: c }, title: c });
        b.onclick = () => { store.set('accent', c); b.parentElement.querySelectorAll('.st-accent').forEach((x) => x.classList.toggle('on', x === b)); };
        return b;
      }))),
      row('Barra de menus transparente', toggle('menubarTransparente')),
      row('Reduzir transparência', toggle('reduceTransparency'), 'Deixa o Cais mais leve em TVs e aparelhos antigos'),
    ),
    group(row('Seu nome', (() => { const i = h('input.field', { value: store.get('userName') }); i.onchange = () => { store.set('userName', i.value || 'Você'); refazer(); }; return i; })(), 'Aparece na tela bloqueada')),
  ],
  papel: () => [
    h('div.st-atual', h('div', { style: { backgroundImage: wallpaperCss() } }), h('div', h('b', store.get('wallpaper') === 'custom' ? 'Sua imagem' : WALLPAPERS.find((w) => w.id === store.get('wallpaper'))?.name || 'Baía'), h('small', 'Muda com o modo claro e escuro'), h('button.btn', { onclick: async () => {
      const [f] = await pickFiles({ multiple: false, accept: 'image/*' });
      if (!f) return;
      const url = await shrink(f);
      store.set('wallpaperCustom', url); store.set('wallpaper', 'custom'); refazer();
    } }, 'Importar Imagem…'))),
    h('div.st-walls', ...[...WALLPAPERS, ...(store.get('wallpaperCustom') ? [{ id: 'custom', name: 'Sua imagem', light: `url(${store.get('wallpaperCustom')})` }] : [])].map((w) => {
      const b = h(`button.st-wall${store.get('wallpaper') === w.id ? '.on' : ''}`, h('div', { style: { backgroundImage: w.light } }), h('span', w.name));
      b.onclick = () => { store.set('wallpaper', w.id); refazer(); };
      return b;
    })),
  ],
  menubar: () => [
    group(row('Fundo transparente', toggle('menubarTransparente')), row('Wi-Fi e internet', toggle('mbWifi'), 'Sem internet, o ícone sempre aparece'), row('Som', toggle('mbSom')), row('Bateria', toggle('mbBateria'), navigator.getBattery ? null : 'Este navegador não informa a bateria'), row('Busca', toggle('mbBusca'))),
    titulo('Relógio'),
    group(row('Dia da semana', toggle('mbDia')), row('Data', toggle('mbData')), row('Segundos', toggle('mbSegundos'))),
    h('p.st-note', 'Clicar no relógio abre a Central de Notificações, com os avisos e os widgets.'),
  ],
  widgets: () => {
    const lista = h('div.st-cidades'), campo = h('input.field', { placeholder: 'Buscar cidade', type: 'search', style: { width: '180px' } });
    let t = 0;
    const buscar = async () => {
      const q = campo.value.trim();
      if (q.length < 2) return lista.replaceChildren();
      lista.replaceChildren(h('p', 'Buscando…'));
      try {
        const r = await buscarCidade(q);
        if (campo.value.trim() !== q) return undefined;
        return lista.replaceChildren(...(r.length ? r.map((c) => { const b = h('button', h('b', c.nome), h('small', c.onde)); b.onclick = () => { store.set('climaCidade', { nome: c.nome, lat: c.lat, lon: c.lon }); refazer(); }; return b; }) : [h('p', 'Nenhuma cidade encontrada')]));
      } catch { return campo.value.trim() === q && lista.replaceChildren(h('p', navigator.onLine ? 'O serviço de cidades não respondeu. Tente de novo.' : 'Sem internet para buscar cidades')); }
    };
    campo.oninput = () => { clearTimeout(t); t = setTimeout(buscar, 350); };
    const nomes = CIDADES.map(([n]) => n), atuais = store.get('relogioCidades');
    return [
      group(row('Widgets', h('button.btn.primary', { onclick: () => setTimeout(editarWidgets, 0) }, 'Editar Widgets…'), 'Na Mesa e na Central de Notificações'), row('Mostrar widgets na Mesa', toggle('mesaWidgetsMostrar'))),
      titulo('Clima'),
      group(row('Cidade', h('b', store.get('climaCidade').nome)), row('Trocar', campo), lista, row('Temperatura', seg('climaUnidade', [['c', '°C'], ['f', '°F']]))),
      h('p.st-note', 'A previsão vem do Open-Meteo a cada 30 minutos, só com um widget de clima à vista. O Cais envia só o nome digitado na busca e a posição da cidade escolhida; não usa a sua localização.'),
      titulo('Relógio mundial'),
      group(...[0, 1, 2, 3].map((i) => { const s = h('select.field', ...nomes.map((n) => h('option', { value: n, selected: atuais[i]?.[0] === n }, n))); s.onchange = () => { const l = [...store.get('relogioCidades')], c = CIDADES.find(([n]) => n === s.value); l[i] = [c[0], c[1]]; store.set('relogioCidades', l); }; return row(`Cidade ${i + 1}`, s); })),
    ];
  },
  protecao: () => {
    const estilos = { ondas: ['Ondas', 'As cores do papel de parede em movimento'], relogio: ['Relógio', 'Horas grandes, mudando de lugar'], fotos: ['Fotos', 'As imagens da pasta Imagens'] };
    return [
      h('div.st-protecoes', ...Object.entries(estilos).map(([id, [nome, sub]]) => { const b = h(`button.st-prot${store.get('protecaoEstilo') === id ? '.on' : ''}`, h(`div.p-${id}`, id === 'ondas' ? { style: { backgroundImage: wallpaperCss() } } : {}, id === 'relogio' ? new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : id === 'fotos' ? h('i') : null), h('b', nome), h('small', sub)); b.onclick = () => { store.set('protecaoEstilo', id); refazer(); }; return b; })),
      group(
        row('Iniciar depois de', select('protecaoMin', [[0, 'Nunca'], [1, '1 minuto'], [2, '2 minutos'], [5, '5 minutos'], [10, '10 minutos'], [20, '20 minutos'], [30, '30 minutos'], [60, '1 hora']]), 'Sem mexer no mouse, no teclado nem na tela'),
        row('Mostrar a tela bloqueada ao voltar', toggle('protecaoBloqueia')),
        row('Ver agora', h('button.btn', { onclick: () => protecaoDeTela() }, 'Visualizar')),
      ),
      h('p.st-note', 'A proteção não entra com vídeo ou áudio tocando, durante uma apresentação, gravação ou transmissão, nem com um site em uso.'),
    ];
  },
  navegador: () => [group(
    row('Mecanismo de busca', select('searchEngine', [['google', 'Google'], ['bing', 'Bing'], ['duck', 'DuckDuckGo']])),
    row('Página inicial', (() => { const i = h('input.field', { value: store.get('homepage') === 'cais:inicio' ? '' : store.get('homepage'), placeholder: 'Página inicial do Cais', style: { width: '220px' } }); i.onchange = () => store.set('homepage', i.value.trim() || 'cais:inicio'); return i; })()),
    row('Sites instalados', h('span.st-muted', `${(store.get('customWebApps') || []).length} no Launchpad`), 'Use “Instalar site como app” no menu ⋮ do Navegador'),
    row('Remover sites instalados', h('button.btn', { onclick: () => { store.set('customWebApps', []); sys.notify('Navegador', 'Sites instalados removidos.', 'navegador'); } }, 'Remover')),
  ), h('p.st-note', 'Muitos sites não deixam ser abertos dentro de outra página (proteção deles). Esses abrem numa aba nova do navegador.')],
  tela: () => {
    const brilho = h('input.st-range', { type: 'range', min: 30, max: 100, value: Math.round((store.get('_brightness') || 1) * 100) });
    brilho.oninput = () => store.set('_brightness', brilho.value / 100);
    const hora = (k) => { const i = h('input.field', { type: 'time', value: store.get(k) }); i.onchange = () => i.value && store.set(k, i.value); return i; };
    return [
      group(row('Brilho', brilho), row('Tamanho do texto', select('textoTam', [[85, 'Menor'], [100, 'Padrão'], [115, 'Maior'], [130, 'Grande'], [150, 'Muito grande']]), 'Notas, Lembretes, Calendário, Editor de Texto, Ajuda e Ajustes')),
      titulo('Night Shift'),
      group(row('Night Shift', toggle('nightShift'), 'Deixa as cores mais quentes à noite'), row('Intensidade', range('nightShiftForca', 5, 100)),
        row('Programação', select('nightShiftAgenda', [['nada', 'Desativada'], ['sol', 'Do anoitecer ao amanhecer'], ['custom', 'Personalizada']], refazer)),
        ...(store.get('nightShiftAgenda') === 'custom' ? [row('Das', hora('nightShiftDe')), row('Até as', hora('nightShiftAte'))] : [])),
      titulo('Tela'),
      group(
        row('Tela cheia do navegador', h('button.btn', { onclick: () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => sys.notify('Tela', 'Este navegador não permite tela cheia aqui.')) }, 'Alternar'), 'No iPhone, instale o Cais na Tela de Início para ocupar a tela toda'),
        row('Resolução', seg('resolucao', RESOLUCOES, () => { aplicarResolucao(); setTimeout(() => { document.querySelector('.st-res').textContent = `${innerWidth} × ${innerHeight}`; if (!resolucaoFunciona()) sys.notify('Resolução', 'Neste navegador de computador, mude a escala com ⌘+ e ⌘− (Ctrl+ e Ctrl− no Windows).', 'ajustes'); }, 300); }), 'Mais alta: mais espaço e itens menores. Vale para TV, iPhone e tablet'),
        row('Tamanho atual', h('span.st-muted.st-res', `${innerWidth} × ${innerHeight}`), `Densidade ×${Math.round(devicePixelRatio * 100) / 100}`),
        row('Mesas', h('span.st-muted', `${wm.spaces.length}`), 'Adicione ou remova no Mission Control (⌃↑)'),
      ), h('p.st-note', 'Para ver o Cais na TV: espelhe o iPhone pelo AirPlay, ou abra o endereço do Cais no navegador da TV e use o celular de controle.')];
  },
  mouse: () => [group(
    row('Velocidade do cursor', range('mouseSpeed', 0.6, 3.5, 0.1), 'Trackpad do celular'),
    row('Velocidade da rolagem', range('scrollSpeed', 0.3, 3, 0.1)),
    row('Inverter direção da rolagem', toggle('invertScroll'), 'Rolagem tradicional'),
    row('Tocar para clicar', toggle('tapToClick')),
  ), h('p.st-note', 'Mouse Bluetooth no iPhone: ative em Ajustes › Acessibilidade › Toque › AssistiveTouch › Dispositivos. O ponteiro passa a funcionar no Cais como toque.')],
  acoes: () => {
    const all = [['overview', 'Visão geral das janelas'], ['back', 'Voltar'], ['forward', 'Avançar'], ['flex', 'Espaço flexível'], ['pointer', 'Ponteiro (clique)'], ['keyboard', 'Teclado'], ['spaces', 'Mesas'], ['desktop', 'Mostrar a Mesa'], ['close', 'Fechar janela'], ['launchpad', 'Launchpad']];
    return [h('p.st-note', 'Barra que aparece no celular, acima do teclado, quando ele controla outra tela.'), group(...all.map(([id, label]) => {
      const on = store.get('quickActions').includes(id);
      const b = h(`button.switch${on ? '.on' : ''}`);
      b.onclick = () => { const l = store.get('quickActions'); store.set('quickActions', l.includes(id) ? l.filter((x) => x !== id) : [...l, id]); b.classList.toggle('on'); };
      return row(label, b);
    }))];
  },
  teclado: () => [group(
    row('Mostrar o que você digita', toggle('showTypedText'), 'No celular, acima do teclado'),
    row('Teclado físico', h('span.st-muted', 'Bluetooth ou USB, no celular ou nesta tela')),
  ), h('p.st-note', 'Teclado Bluetooth ligado ao iPhone funciona no controle: as teclas vão para a outra tela. O iOS reserva alguns atalhos com ⌘ (⌘Tab, ⌘Espaço, ⌘H).')],
  atalhos: () => [h('p.st-note', 'O navegador e o macOS guardam alguns atalhos com ⌘ para si. Por isso o Cais usa ⌥ (Option) e ⌃ (Control).'), ...ATALHOS.flatMap(([nome, l]) => [titulo(nome), group(...l.map(([k, d]) => row(d, h('kbd.st-tecla', k))))])],
  dock: () => [
    group(
      row('Tamanho do Dock', range('dockSize', 32, 72)),
      row('Ampliação', toggle('dockMagnify'), 'Os ícones crescem quando o ponteiro passa; a régua fica do mesmo tamanho'),
      row('Tamanho ampliado', range('dockMagnifySize', 48, 120)),
      row('Posição na tela', seg('dockPosition', [['left', 'Esquerda'], ['bottom', 'Embaixo'], ['right', 'Direita']])),
      row('Minimizar janelas usando', seg('dockMinEfeito', [['genio', 'Efeito Gênio'], ['escala', 'Efeito Escala']])),
      row('Minimizar janelas no ícone do app', toggle('dockMinNoIcone')),
      row('Ocultar e mostrar automaticamente', toggle('dockAutohide')),
      row('Mostrar apps recentes no Dock', toggle('dockRecentes')),
    ),
    titulo('Pastas no Dock'),
    group(...[DIRS.downloads, DIRS.docs, DIRS.images, DIRS.desktop].map((p) => {
      const tem = () => store.get('dockPastas').some((x) => x.path === p), b = h(`button.switch${tem() ? '.on' : ''}`, { role: 'switch' });
      b.onclick = () => { store.set('dockPastas', tem() ? store.get('dockPastas').filter((x) => x.path !== p) : [...store.get('dockPastas'), { path: p, ver: 'auto', icone: 'pilha', ordem: 'data' }]); b.classList.toggle('on', tem()); };
      return row(displayName(p), b);
    })),
    titulo('Mesa'),
    group(row('Mostrar ícones na Mesa', toggle('showDesktopIcons')), row('Usar Pilhas', toggle('mesaPilhas'), 'Agrupa os arquivos da Mesa por tipo ou data'), row('Clicar no papel de parede mostra a Mesa', toggle('mesaClique')), row('Opções de visualização', h('button.btn', { onclick: () => launch('opcoes-mesa') }, 'Abrir…'))),
    titulo('Janelas'),
    group(row('Dois cliques na barra de título', select('tituloDuplo', [['zoom', 'Zoom'], ['minimizar', 'Minimizar'], ['nada', 'Não fazer nada']])), row('Encaixar ao arrastar para as bordas', toggle('encaixeArrastar'), 'Lados: metades. Cantos: quartos. Topo: preencher. Com ⌥, vale em qualquer ponto da tela'), row('Margens entre as janelas encaixadas', toggle('encaixeMargens'))),
    titulo('Cantos Ativos'),
    h('div.st-group', cantos(), row('Só com a tecla ⌥ pressionada', toggle('cantosAlt'), 'Evita disparos sem querer')),
    titulo('Apps no Dock'),
    group(...[...apps.values()].filter((a) => a.launchpad !== false || ['launchpad', 'busca'].includes(a.id)).map((a) => {
      const on = store.get('dockApps').includes(a.id);
      const b = h(`button.switch${on ? '.on' : ''}`);
      b.onclick = () => { const l = store.get('dockApps'); store.set('dockApps', l.includes(a.id) ? l.filter((x) => x !== a.id) : [...l, a.id]); b.classList.toggle('on'); };
      return row(h('span.st-appname', h('span', { html: appIcon(a.icon || a.id) }), a.name), b);
    })),
  ],
  armazenamento: () => {
    const box = group(row('Calculando…', h('span')));
    vfs.usage().then((u) => box.replaceChildren(
      row('Arquivos do Cais', h('span.st-muted', `${u.count} · ${fmtBytes(u.used)}`)),
      row('Usado pelo site', h('span.st-muted', fmtBytes(u.total))),
      row('Disponível para o Cais', h('span.st-muted', u.quota ? fmtBytes(u.quota - (u.total || 0)) : '—')),
      row('Armazenamento permanente', h('button.btn', { onclick: async () => { const ok = await navigator.storage?.persist?.(); sys.notify('Armazenamento', ok ? 'O navegador vai manter os arquivos do Cais.' : 'O navegador não garantiu. Instale o Cais como app para ajudar.', 'arquivos'); } }, 'Pedir'), 'Evita que o navegador apague os arquivos'),
      row('Esvaziar Lixeira', h('button.btn', { onclick: () => sys.emptyTrash() }, 'Esvaziar')),
      row('Apagar tudo e recomeçar', h('button.btn', { style: { color: '#ff3b30' }, onclick: async () => { if (!(await sys.perguntar('Apagar tudo e recomeçar?', 'Todos os arquivos, notas e ajustes do Cais neste aparelho são apagados. Não dá para desfazer.', 'Apagar Tudo', appIcon('ajustes'), { perigo: true }))) return; wm.saindo = true; localStorage.clear(); indexedDB.deleteDatabase('cais-fs'); location.reload(); } }, 'Apagar tudo')),
    ));
    return [box, h('p.st-note', 'Tudo fica guardado neste aparelho, dentro do navegador. Nada vai para a internet.')];
  },
  permissoes: () => {
    const box = group();
    const perms = [['camera', 'Câmera'], ['microphone', 'Microfone'], ['geolocation', 'Localização'], ['notifications', 'Notificações']];
    const words = { granted: 'Permitida', denied: 'Bloqueada', prompt: 'Perguntar' };
    const ask = { camera: () => navigator.mediaDevices.getUserMedia({ video: true }).then((s) => s.getTracks().forEach((t) => t.stop())), microphone: () => navigator.mediaDevices.getUserMedia({ audio: true }).then((s) => s.getTracks().forEach((t) => t.stop())), geolocation: () => new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no)), notifications: () => Notification.requestPermission() };
    const draw = async () => box.replaceChildren(...await Promise.all(perms.map(async ([p, label]) => {
      const st = await navigator.permissions?.query({ name: p }).then((r) => r.state).catch(() => 'prompt') || 'prompt';
      return row(label, h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } }, h('span.st-muted', words[st] || st), st !== 'granted' ? h('button.btn', { onclick: () => ask[p]?.().catch(() => {}).finally(draw) }, 'Pedir') : null));
    })));
    draw();
    return [h('p.st-note', 'O Cais pede cada permissão uma vez ao sistema. Para mudar uma bloqueada, use os ajustes do navegador (no iPhone: Ajustes › Safari).'), box];
  },
  gravacao: () => [group(
    row('Gravar a tela', h('button.btn.primary', { onclick: () => sys.screenRecord?.() }, 'Começar'), 'Salva em Vídeos'),
    row('Áudio', select('recAudio', [['sistema', 'Do sistema'], ['mic', 'Microfone'], ['ambos', 'Sistema e microfone'], ['nenhum', 'Nenhum']])),
  ), h('p.st-note', 'Gravar e compartilhar a tela funciona no Chrome, Edge, Firefox e Safari do computador. O Safari do iPhone não permite.')],
  controle: () => {
    const st = sys.remoteState?.() || {};
    return [group(
      row('Situação', h('span.st-muted', st.paired ? 'Celular conectado' : st.code ? 'Aguardando o celular' : st.server === false ? 'Sem servidor' : 'Desligado')),
      row('Código de pareamento', h('b.st-code', st.code ? st.code.replace(/(\d{4})(\d{4})/, '$1 $2') : '—')),
      row('Endereço para o celular', h('span.st-muted', location.origin)),
    ), h('div', { style: { display: 'flex', gap: '8px', marginTop: '12px' } },
      h('button.btn.primary', { onclick: () => launch('compartilhar') }, 'Abrir Compartilhamento'),
      h('button.btn', { onclick: () => launch('ajuda', { page: 'controle' }) }, 'Como usar'))];
  },
  ia: () => {
    const guardada = () => (localStorage.getItem('cais.zai.chave') ? 'Chave guardada neste aparelho' : 'Sem chave');
    const i = h('input.field', { type: 'password', value: localStorage.getItem('cais.zai.chave') || '', placeholder: 'Cole a chave da Z.AI', autocomplete: 'off', spellcheck: 'false', style: { width: '260px' } }), msg = h('span.st-muted', guardada());
    const salvar = async () => { (await import('../ia.js')).guardarChaveIA(i.value); msg.textContent = guardada(); };
    const testar = async () => {
      await salvar();
      if (!localStorage.getItem('cais.zai.chave')) return i.focus();
      msg.textContent = 'Testando…';
      try { await (await import('../ia.js')).perguntar({ texto: 'Responda apenas: ok', json: false }); msg.textContent = 'A IA respondeu. Tudo certo.'; } catch (e) { msg.textContent = e.message; }
    };
    i.onkeydown = (e) => { if (e.key === 'Enter') testar(); };
    return [group(row('Chave da Z.AI', i, 'Fica só neste navegador'), row('Situação', msg),
      row('', h('div.st-botoes', h('button.btn.primary', { onclick: testar }, 'Salvar e testar'), h('button.btn', { onclick: () => { i.value = ''; salvar(); } }, 'Apagar chave')))),
    h('p.st-note', 'Esta versão do Cais não tem servidor: a IA vai deste aparelho direto para a Z.AI, com a sua chave, usando os modelos gratuitos (GLM-4.7-Flash para texto, GLM-4.6V-Flash para fotos e BPMN). Crie a chave em z.ai › API Keys. Ela fica guardada só neste navegador e não vai para o site. Quem usar este aparelho pode usar a IA com a sua chave.')];
  },
  terminal: () => {
    const i = h('input.field', { type: 'password', value: store.get('sshKey'), placeholder: 'Chave de acesso', style: { width: '220px' } });
    i.onchange = () => store.set('sshKey', i.value.trim());
    return [group(row('Chave de acesso ao servidor', i, 'Definida no servidor do Cais (CAIS_SSH_KEY)')),
      h('p.st-note', 'O Terminal SSH conecta pelo servidor do Cais, porque o navegador não abre conexões SSH sozinho. Por isso só alcança servidores públicos na internet. A chave de acesso impede que outras pessoas usem o seu servidor.')];
  },
  sobre: () => {
    const dados = group(row('Lendo…', h('span'))), barra = h('div.st-disco', h('i'));
    sobreEsteCais().then((s) => {
      dados.replaceChildren(...[['Versão do Cais', s.versao], ['Aparelho', s.aparelho], ['Navegador', s.navegador], ['Tela', s.tela], ['Memória', s.memoria], ['Núcleos do processador', s.nucleos || '—'], ['Instalado', s.instalado], ['Arquivos no Cais', `${s.itens} (${fmtBytes(s.usado)})`], ['Armazenamento', s.armazenamento]].map(([a, b]) => row(a, h('span.st-muted', b))), h('div.st-row', barra));
      barra.firstChild.style.width = `${clamp(s.cota ? (s.total / s.cota) * 100 : 0, 1, 100)}%`;
    });
    return [h('div.st-about', h('img', { src: 'icons/icon.svg', alt: '' }), h('h2', 'Cais'), h('p.st-muted', 'Um desktop no navegador, com janelas, Dock, Mesas e apps.')), dados,
      h('div.st-botoes', h('button.btn', { onclick: () => launch('monitor') }, 'Monitor de Atividade'), h('button.btn', { onclick: () => launch('ajuda') }, 'Ajuda'))];
  },
};
const ATALHOS = [
  ['Sistema', [['⌥ Espaço', 'Busca'], ['⌃ ↑ ou F3', 'Mission Control'], ['⌃ ↓', 'Janelas do app'], ['F4', 'Launchpad'], ['⌃⌥ D', 'Mostrar a Mesa'], ['⌃⌥ N', 'Central de Notificações'], ['⌥⌘ esc ou ⌃⌥ esc', 'Forçar Encerrar'], ['⌃⌥ Q', 'Bloquear a tela'], ['⌃ ← · ⌃ →', 'Mesa anterior · seguinte'], ['⌃ 1–9 · ⌃⇧ 1–9', 'Ir para a Mesa · levar a janela']]],
  ['Apps e janelas', [['⌥ Tab', 'Alternar entre apps'], ['⌃ Tab', 'Próxima janela'], ['⌥ W · ⌥ M · ⌥ H', 'Fechar · minimizar · ocultar o app'], ['⌥ N · ⌥ Q', 'Nova janela · encerrar o app'], ['⌃⌥ ← → ↑ ↓', 'Metades da tela'], ['⌃⌥ U I J K', 'Quartos da tela'], ['⌃⌥ ↩ · ⌃⌥ C', 'Preencher · centralizar'], ['⌃⌥ R', 'Voltar ao tamanho anterior'], ['⌃⌥ F', 'Tela cheia'], ['⇧ no botão amarelo', 'Minimizar em câmera lenta'], ['⌥ no botão verde', 'Zoom em vez de tela cheia']]],
  ['Mesa (sem janela ativa)', [['↩', 'Renomear'], ['espaço', 'Visualização rápida'], ['⌥ ↓', 'Abrir'], ['⌥ I', 'Obter Informações'], ['⌥ D', 'Duplicar'], ['⌥ ⌫', 'Mover para a Lixeira'], ['⌥ A', 'Selecionar tudo']]],
];

async function shrink(file) {
  const img = await createImageBitmap(file);
  const s = Math.min(1, 2560 / Math.max(img.width, img.height));
  const c = h('canvas', { width: Math.round(img.width * s), height: Math.round(img.height * s) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

register({ id: 'ajustes', name: 'Ajustes', single: true, launch({ page } = {}) {
  const busca = h('input.field.st-busca', { placeholder: 'Buscar', type: 'search', 'aria-label': 'Buscar nos Ajustes' }), lista = h('div');
  const side = h('div.sidebar.st-side', busca, lista), main = h('div.st-main'), corpo = h('div.st', side, main);
  const win = wm.open({ app: this, title: 'Ajustes', width: 800, height: 590, content: corpo, noScroll: true, minWidth: 560 });
  let cur = page || 'aparencia';
  const desenharLista = () => {
    const q = semAcento(busca.value.trim()), serve = (s) => semAcento(`${s[1]} ${s[4]} ${DIRETOS.filter((d) => d[1] === s[0]).map((d) => d[0]).join(' ')}`).includes(q);
    const nome = store.get('userName');
    const conta = h(`div.st-conta${q ? '.oculta' : ''}`, { role: 'button' }, h('span', nome[0]?.toUpperCase()), h('div', h('b', nome), h('small', 'Este Cais')));
    conta.onclick = () => show('aparencia');
    lista.replaceChildren(conta, ...SECTIONS.filter((s) => (s ? !q || serve(s) : !q)).map((s) => {
      if (!s) return h('div.st-vao');
      const [id, label, ic, color] = s, it = h(`div.side-item${id === cur ? '.sel' : ''}`, { role: 'button' }, h('span.st-ic', { html: glifo(ic), style: { background: color } }), label);
      it.onclick = () => show(id);
      return it;
    }));
  };
  const show = (p) => {
    const mesma = p === cur && main.childElementCount, y = main.scrollTop;
    cur = PAGES[p] ? p : 'aparencia';
    desenharLista();
    const label = PAGINAS.find((s) => s[0] === cur)[1], voltar = h('button.st-voltar', { title: 'Voltar' }, '‹ Ajustes');
    voltar.onclick = () => corpo.classList.remove('na-pagina');
    corpo.classList.add('na-pagina');
    main.replaceChildren(voltar, h('h2.st-title', label), ...PAGES[cur]());
    main.scrollTop = mesma ? y : 0;
    win.setTitle(label);
  };
  busca.oninput = desenharLista;
  busca.onkeydown = (e) => { if (e.key === 'Enter') lista.querySelector('.side-item')?.click(); };
  win.data.show = show;
  sys.ajustesRefresh = () => { if (wm.windows.has(win.id)) show(cur); };
  show(cur);
  if (!page && compact()) corpo.classList.remove('na-pagina'); // no celular, começa pela lista
  return win;
}, onReopen: (w, a) => a.page && w.data.show(a.page) });
