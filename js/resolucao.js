// Resolução da tela do Cais (como no XeOS: Automática, 720p, 1080p, 1440p).
// Muda a largura lógica da página pelo <meta viewport>: a TV, o iPhone e o tablet desenham o Cais nesse tamanho e
// encaixam na tela. Navegadores de computador ignoram isso; neles a escala muda com ⌘+ / ⌘− (Ctrl no Windows).
import { store } from './store.js';

export const RESOLUCOES = [['auto', 'Automática'], ['720', '720p'], ['1080', '1080p'], ['1440', '1440p']];
const LARGURA = { 720: [1280, 720], 1080: [1920, 1080], 1440: [2560, 1440] };

export function aplicarResolucao() {
  // Alguns navegadores não avisam a mudança de tamanho: o Cais avisa para o Dock e as janelas se reajustarem.
  setTimeout(() => dispatchEvent(new Event('resize')), 250);
  const meta = document.querySelector('meta[name="viewport"]');
  if (!meta) return;
  const r = store.get('resolucao') || 'auto';
  const base = 'viewport-fit=cover, user-scalable=no';
  if (r === 'auto' || !LARGURA[r]) { meta.content = `width=device-width, initial-scale=1, ${base}`; return; }
  const deitada = matchMedia('(orientation: landscape)').matches;
  const [w, hgt] = LARGURA[r];
  meta.content = `width=${deitada ? w : hgt}, ${base}`;
}
/** true quando este navegador obedece à troca (TV, celular, tablet). */
export const resolucaoFunciona = () => matchMedia('(pointer: coarse)').matches || !matchMedia('(hover: hover)').matches || /SmartTV|Tizen|Web0S|webOS|CrKey|AppleTV|Android/i.test(navigator.userAgent);

addEventListener('orientationchange', () => setTimeout(aplicarResolucao, 50));
