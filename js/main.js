// Início do Cais: escolhe o modo (painel do celular, desktop ou assistir) e liga tudo.
import { store } from './store.js';
import { vfs } from './vfs.js';
import { wm } from './wm.js';
import { launch, sys } from './core.js';
import { initSystem } from './system.js';
import { startDisplay, showPairHint } from './remote.js';
import { showPanel } from './controle.js';
import { createViewer } from './viewer.js';
import { isIOS, isStandalone, compact, h } from './util.js';
import { aplicarResolucao } from './resolucao.js';
import './aparelho.js';
import './apps/arquivos.js';
import './apps/navegador.js';
import './apps/basicos.js';
import './apps/ajustes.js';
import './apps/monitor.js';
import './apps/terminal.js';
import './apps/compartilhar.js';
import './apps/fotos.js';
import './apps/relogio.js';
import './apps/escritorio/documentos.js';
import './apps/escritorio/planilhas.js';
import './apps/escritorio/apresentacoes.js';
import './apps/pmos/catalogo.js';

// App instalado no iPhone: ver css/iphone.css. ios-vidro = a página passa por baixo da barra de status (ícones antigos);
// ios-opaco = em pé, a página começa logo abaixo dela (o iOS informa 0 de área protegida no topo).
if (isIOS && isStandalone) {
  const raiz = document.documentElement, emPe = matchMedia('(orientation: portrait)');
  const modo = () => {
    const sat = parseFloat(getComputedStyle(raiz).getPropertyValue('--sat')) || 0;
    raiz.classList.toggle('ios-opaco', emPe.matches && !sat && Math.min(screen.width, screen.height) < 500);
  };
  raiz.classList.add('ios-app', ...(CSS.supports('anchor-name', '--a') ? ['ios-vidro'] : []));
  modo();
  addEventListener('resize', modo);
  emPe.addEventListener('change', modo);
}

const params = new URLSearchParams(location.search);
const phone = /iPhone|Android.+Mobile/.test(navigator.userAgent) || (compact() && matchMedia('(pointer: coarse)').matches);

async function desktop() {
  document.body.className = 'mode-desktop';
  aplicarResolucao();
  await vfs.init();
  wm.init();
  initSystem();
  // No celular, o menu do Cais ganha "Voltar ao painel".
  if (phone) sys.backToPanel = () => { location.href = location.pathname; };
  // Telas grandes ficam prontas para receber o controle do celular.
  if (!phone) { startDisplay(); setTimeout(showPairHint, 1200); }
  if (params.get('abrir')) launch(params.get('abrir'));
  else if (!localStorage.getItem('cais.visto')) { localStorage.setItem('cais.visto', '1'); setTimeout(() => launch('ajuda'), 600); }
}

function watch() {
  document.body.className = 'mode-watch';
  const v = createViewer(params.get('codigo') || '');
  document.getElementById('app-root').replaceChildren(v.el);
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
// Evita o zoom por gesto e o "puxar para atualizar" no iPhone.
document.addEventListener('gesturestart', (e) => e.preventDefault());

const mode = params.get('modo') || (phone ? 'painel' : 'desktop');
if (mode === 'painel' || mode === 'controle') showPanel();
else if (mode === 'assistir') watch();
else desktop().catch((e) => { console.error(e); document.body.append(h('pre', { style: { color: '#fff', padding: '20px' } }, `Erro ao iniciar o Cais: ${e.message}`)); });

export { isIOS, store };
