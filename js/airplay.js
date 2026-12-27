// AirPlay (Apple TV). Uma página da web não consegue ligar sozinha o Espelhamento de Tela do iPhone: isso fica na
// Central de Controle do iOS. O que a página pode fazer é mandar um vídeo para a Apple TV (botão AirPlay do Safari).
// Aqui ficam: o detector de AirPlay, o botão para vídeos e o passo a passo do espelhamento.
import { h, isIOS } from './util.js';

/** O navegador fala AirPlay (Safari no iPhone, iPad e Mac). */
export const temAirPlay = () => 'WebKitPlaybackTargetAvailabilityEvent' in window;

/** Prepara um <video> para AirPlay e devolve um botão que abre a lista de Apple TVs (ou null fora do Safari). */
export function botaoAirPlay(video, { classe = 'ap-airplay' } = {}) {
  video.setAttribute('x-webkit-airplay', 'allow');
  video.disableRemotePlayback = false;
  if (!temAirPlay()) return null;
  const b = h(`button.${classe}`, { title: 'AirPlay: mandar para a Apple TV', 'aria-label': 'AirPlay', html: ICONE });
  b.hidden = true;
  video.addEventListener('webkitplaybacktargetavailabilitychanged', (e) => { b.hidden = e.availability !== 'available'; });
  video.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', () => { b.classList.toggle('on', !!video.webkitCurrentPlaybackTargetIsWireless); });
  b.addEventListener('click', (e) => { e.stopPropagation(); video.webkitShowPlaybackTargetPicker?.(); });
  return b;
}

export const ICONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M6 17H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-2"/><path d="M12 14l5 6H7z" fill="currentColor"/></svg>';

/** Passo a passo do espelhamento, em HTML (usado na Ajuda e no painel do celular). */
export const PASSOS = `
<ol class="airplay-steps">
<li>Deixe o iPhone e a Apple TV (ou a TV com AirPlay) na <b>mesma rede Wi-Fi</b>.</li>
<li>No iPhone, abra a <b>Central de Controle</b> (deslize do canto superior direito para baixo).</li>
<li>Toque em <b>Espelhamento de Tela</b> e escolha a Apple TV. Se a TV pedir, digite o código que aparece nela.</li>
<li>Abra o Cais e toque em <b>Entrar no Cais neste aparelho</b>. <b>Gire o iPhone de lado</b>: assim a imagem ocupa a TV inteira.</li>
<li>Para usar mouse e teclado Bluetooth, ligue-os no iPhone (mouse pelo AssistiveTouch). Para parar, volte na Central de Controle › Espelhamento de Tela › <b>Parar Espelhamento</b>.</li>
</ol>
<p class="airplay-note">No Reprodutor de Vídeo há também o botão AirPlay, que manda só o vídeo para a TV e deixa o iPhone livre.</p>
<p class="airplay-note">Mac com Apple TV: use o ícone de Espelhamento de Tela na barra de menus do macOS e deixe o Cais em tela cheia.</p>`;

export const ehIOS = isIOS;
