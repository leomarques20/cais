// Ajustes do Cais, guardados no próprio navegador.
import { Emitter } from './util.js';

const KEY = 'cais.settings.v1';
const DEFAULTS = {
  appearance: 'auto',            // claro | escuro | auto
  accent: '#007aff',
  reduceTransparency: false,
  wallpaper: 'baia',             // id de um papel de parede embutido, ou 'custom'
  wallpaperCustom: null,         // dataURL de uma imagem importada
  buttonsSide: 'left',           // lado dos botões da janela
  showDesktopIcons: true,
  dockSize: 48,
  dockMagnify: true,
  dockMagnifySize: 76,
  dockPosition: 'bottom',
  dockAutohide: false,
  dockApps: ['launchpad', 'busca', 'navegador', 'arquivos', 'notas', 'calendario', 'lembretes', 'documentos', 'planilhas', 'apresentacoes', 'ia-projetos', 'gantt', 'kanban', 'bpmn', 'mapa-mental', 'editor', 'visualizador', 'video', 'gravador', 'calculadora', 'camera', 'compartilhar', 'terminal', 'ajustes', 'monitor', 'ajuda'],
  salvarOnde: '/Documentos',     // último lugar escolhido no painel Salvar
  resolucao: 'auto',             // Automática / 720 / 1080 / 1440 (Ajustes › Tela)
  // cantos ativos: mission | mesa | launchpad | notificacoes | bloquear | protecao | nota | nada
  hotCornerTL: 'mission', hotCornerTR: 'nada', hotCornerBL: 'nada', hotCornerBR: 'nada',
  cantosAlt: false,              // só dispara com ⌥ pressionada
  // barra de menus
  menubarTransparente: false, mbWifi: true, mbSom: false, mbBateria: true, mbBusca: true, mbDia: true, mbData: true, mbSegundos: false,
  // Dock
  dockMinEfeito: 'genio',        // genio | escala
  dockMinNoIcone: false,
  dockRecentes: true,
  dockPastas: [{ path: '/Downloads', ver: 'auto', icone: 'pilha', ordem: 'data' }],
  // janelas
  tituloDuplo: 'zoom',           // zoom | minimizar | nada
  encaixeArrastar: true, encaixeMargens: true,
  // Mesa
  mesaPilhas: false, mesaGrupo: 'tipo', mesaOrdem: 'nada', mesaIcone: 64, mesaEspaco: 1, mesaTexto: 12, mesaInfo: false, mesaPrevia: true, mesaClique: false,
  // Night Shift, texto e proteção de tela
  nightShift: false, nightShiftForca: 50, nightShiftAgenda: 'nada', nightShiftDe: '22:00', nightShiftAte: '07:00',
  textoTam: 100,
  protecaoMin: 20, protecaoEstilo: 'ondas', protecaoBloqueia: false,
  // Central de Notificações, widgets e clima
  ncWidgets: [{ id: 'n1', tipo: 'clima', tam: 'm' }, { id: 'n2', tipo: 'calendario', tam: 'p' }, { id: 'n3', tipo: 'relogio', tam: 'p' }, { id: 'n4', tipo: 'lembretes', tam: 'm' }, { id: 'n5', tipo: 'bateria', tam: 'p' }, { id: 'n6', tipo: 'proximos', tam: 'p' }],
  mesaWidgets: [], mesaWidgetsMostrar: true,
  climaCidade: { nome: 'Belo Horizonte', lat: -19.9208, lon: -43.9378 },
  climaUnidade: 'c',
  relogioCidades: [['Belo Horizonte', 'America/Sao_Paulo'], ['Nova York', 'America/New_York'], ['Lisboa', 'Europe/Lisbon'], ['Tóquio', 'Asia/Tokyo']],
  mouseSpeed: 1.6,
  scrollSpeed: 1,
  invertScroll: false,
  tapToClick: true,
  showTypedText: false,
  quickActions: ['overview', 'back', 'forward', 'flex', 'pointer', 'keyboard'],
  searchEngine: 'google',
  homepage: 'cais:inicio',
  devtools: false,
  sshKey: '',                    // chave de acesso ao Terminal SSH do servidor
  userName: 'Você',
  webApps: null,                 // catálogo de apps web personalizado (null = padrão)
  desktops: 1,
  customWebApps: [],
  recAudio: 'sistema',
  ctlMouse: 'trackpad',
};

class Store extends Emitter {
  constructor() {
    super();
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch {}
    this.s = { ...DEFAULTS, ...saved };
    // Quem já usava o Cais ganha os apps de escritório no Dock (uma vez só).
    if (!this.s._escritorio && Array.isArray(saved.dockApps)) {
      const d = saved.dockApps.filter((x) => !['documentos', 'planilhas', 'apresentacoes'].includes(x));
      const i = d.indexOf('editor') >= 0 ? d.indexOf('editor') : d.length;
      d.splice(i, 0, 'documentos', 'planilhas', 'apresentacoes');
      this.s.dockApps = d;
    }
    this.s._escritorio = true;
    // Quem já usava ganha Projetos, Gantt, Kanban, BPMN e Mapa Mental no Dock, depois do escritório (uma vez só).
    if (!this.s._pmosDock && Array.isArray(saved.dockApps)) {
      const novos = ['ia-projetos', 'gantt', 'kanban', 'bpmn', 'mapa-mental'], d = this.s.dockApps.filter((x) => !novos.includes(x));
      const i = d.indexOf('apresentacoes') >= 0 ? d.indexOf('apresentacoes') + 1 : d.length;
      d.splice(i, 0, ...novos);
      this.s.dockApps = d;
    }
    this.s._pmosDock = true;
  }
  get(k) { return this.s[k]; }
  set(k, v) {
    if (this.s[k] === v) return;
    this.s[k] = v;
    try { localStorage.setItem(KEY, JSON.stringify(this.s)); } catch (e) { console.warn('ajustes não salvos', e); }
    this.emit('change', k, v);
    this.emit(`change:${k}`, v);
  }
  reset() { localStorage.removeItem(KEY); location.reload(); }
}

export const store = new Store();

/** Pequeno armazenamento de dados dos apps (notas, lembretes, abas…). `on(fn)` avisa quem mostra esses dados (widgets). */
const avisos = new Emitter();
export const appData = {
  get(app, d = null) { try { const v = localStorage.getItem(`cais.app.${app}`); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(app, v) { try { localStorage.setItem(`cais.app.${app}`, JSON.stringify(v)); } catch (e) { console.warn(e); } avisos.emit('change', app); },
  on: (fn) => avisos.on('change', fn),
};
