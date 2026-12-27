// Compartilhamento de Tela: o equivalente do XeLink no Cais.
import { h } from '../util.js';
import { wm } from '../wm.js';
import { register, sys } from '../core.js';
import { glyph } from '../icons.js';
import { serverAvailable, semServidor, SEM_SERVIDOR_TEXTO } from '../net.js';
import { createViewer } from '../viewer.js';

register({ id: 'compartilhar', name: 'Compartilhamento de Tela', single: true, launch({ tab = 'out' } = {}) {
  const tabsEl = h('div.sh-tabs');
  const body = h('div.sh-body');
  const win = wm.open({ app: this, title: 'Compartilhamento de Tela', width: 700, height: 520, content: h('div.sh', tabsEl, body), minWidth: 460 });
  let cur = tab;
  const fmt = (c) => (c ? c.replace(/(\d{4})(\d{4})/, '$1 $2') : '— — — —');

  const out = () => {
    const st = sys.remoteState?.() || {};
    if (!serverAvailable() || st.server === false) {
      return [h('div.sh-card', h('b', 'Sem servidor do Cais'), h('p', semServidor ? SEM_SERVIDOR_TEXTO : 'O controle pelo celular e a transmissão precisam do servidor do Cais. Abra o Cais pelo endereço publicado (https://…), não por um arquivo local.'))];
    }
    const flow = h('div.sh-flow', h('div.sh-node.on', { html: glyph('screen') }, h('span', 'Este Cais')), h(`div.sh-line${st.paired || st.viewers ? '.live' : ''}`),
      h('div.sh-node', { html: glyph('phone') }, h('span', st.paired ? 'Celular conectado' : st.viewers ? `${st.viewers} assistindo` : 'Ninguém conectado')));
    const shareBtn = h(`button.btn${st.sharing ? '' : '.primary'}`, st.sharing ? 'Parar transmissão' : 'Transmitir esta tela');
    shareBtn.onclick = async () => { st.sharing ? sys.stopSharing() : await sys.startSharing(); render(); };
    const recBtn = h('button.btn', st.recording ? 'Parar gravação' : 'Gravar a tela');
    recBtn.onclick = async () => { await sys.screenRecord(); setTimeout(render, 300); };
    return [
      flow,
      h('div.sh-card',
        h('div.sh-card-head', h('span.sh-step', '1'), h('b', 'Controlar pelo celular'), st.paired ? h('span.sh-badge', 'AO VIVO') : null),
        h('p', 'No celular, abra ', h('b', location.host), ' (ou o app Cais instalado), toque em ', h('i', 'Controlar outra tela'), ' e digite o código:'),
        h('div.sh-code', fmt(st.code)),
        h('div.sh-actions', h('button.btn', { onclick: () => { sys.newCode(); setTimeout(render, 800); } }, 'Gerar outro código'),
          navigator.share ? h('button.btn', { onclick: () => navigator.share({ title: 'Cais', text: `Código do Cais: ${fmt(st.code)}`, url: location.origin }).catch(() => {}) }, 'Compartilhar link') : null)),
      h('div.sh-card',
        h('div.sh-card-head', h('span.sh-step', '2'), h('b', 'Espelhar o Cais em qualquer navegador'), st.sharing ? h('span.sh-badge', 'AO VIVO') : null),
        h('p', 'Transmite esta tela para outro aparelho. Lá, abra o Cais, vá em Compartilhamento › ', h('i', 'Espelhar outro Cais aqui'), ' e use o mesmo código. Quem assiste também pode controlar com mouse e teclado.'),
        h('div.sh-actions', shareBtn, recBtn),
        h('p.sh-small', 'Transmitir e gravar funcionam no Chrome, Edge, Firefox e Safari do computador. O Safari do iPhone não permite capturar a tela.')),
    ];
  };

  let viewer = null;
  const inn = () => {
    const input = h('input.field.sh-input', { placeholder: '0000 0000', inputmode: 'numeric', maxlength: 9, autocomplete: 'one-time-code' });
    const stage = h('div.sh-stage');
    const go = () => {
      const code = input.value.replace(/\D/g, '');
      if (code.length !== 8) return;
      viewer?.close();
      viewer = createViewer(code);
      stage.replaceChildren(viewer.el);
      wm.zoom(win, { force: true });
    };
    input.oninput = () => { const d = input.value.replace(/\D/g, '').slice(0, 8); input.value = d.length > 4 ? `${d.slice(0, 4)} ${d.slice(4)}` : d; if (d.length === 8) go(); };
    return [
      h('div.sh-flow', h('div.sh-node', { html: glyph('desktop') }, h('span', 'Outro Cais')), h('div.sh-line'), h('div.sh-node.on', { html: glyph('screen') }, h('span', 'Este Cais'))),
      h('div.sh-card', h('b', 'Espelhar outro Cais aqui'), h('p', 'Digite o código que aparece no Compartilhamento do outro aparelho. Ele precisa estar transmitindo.'), input),
      stage,
    ];
  };

  const render = () => {
    tabsEl.replaceChildren(...[['out', 'Espelhar este Cais'], ['in', 'Espelhar outro Cais aqui']].map(([id, l]) => {
      const b = h(`button.sh-tab${id === cur ? '.on' : ''}`, l);
      b.onclick = () => { cur = id; render(); };
      return b;
    }));
    if (cur !== 'in') { viewer?.close(); viewer = null; }
    body.replaceChildren(...(cur === 'out' ? out() : inn()));
  };
  const prevHook = sys.remoteChanged;
  sys.remoteChanged = (st) => { prevHook?.(st); if (cur === 'out' && wm.windows.has(win.id)) render(); };
  win.opts.onClose = () => { viewer?.close(); sys.remoteChanged = prevHook; };
  render();
  return win;
} });
