// Monitor de Atividade: o que o navegador deixa medir (quadros por segundo, memória, armazenamento, janelas).
import { h, fmtBytes } from '../util.js';
import { wm } from '../wm.js';
import { vfs } from '../vfs.js';
import { register, apps, quit } from '../core.js';
import { appIcon, glyph } from '../icons.js';

const t0 = performance.now();
const fpsHist = [];
let frames = 0, last = performance.now();
(function loop(now) {
  frames++;
  if (now - last >= 1000) { fpsHist.push(Math.round((frames * 1000) / (now - last))); if (fpsHist.length > 90) fpsHist.shift(); frames = 0; last = now; }
  requestAnimationFrame(loop);
})(performance.now());

const ring = (pct, label, sub, color) => h('div.mo-card',
  h('div.mo-ring', { html: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="none" stroke="rgba(127,127,127,.2)" stroke-width="10"/><circle cx="50" cy="50" r="40" fill="none" stroke="${color}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(Math.min(100, pct) / 100) * 251} 251" transform="rotate(-90 50 50)"/></svg>` }, h('b', label)),
  h('div.mo-sub', sub));
const stat = (k, v, sub, color) => h('div.mo-stat', h('small', k), h('b', { style: color ? { color } : {} }, v), sub ? h('span', sub) : null);

register({ id: 'monitor', name: 'Monitor de Atividade', single: true, launch({ page = 'geral' } = {}) {
  const side = h('div.sidebar.mo-side');
  const main = h('div.mo-main');
  const win = wm.open({ app: this, title: 'Monitor de Atividade', width: 860, height: 540, content: h('div.mo', side, main), noScroll: true });
  let cur = page, timer = 0;
  const nodes = (el) => el.getElementsByTagName('*').length;
  const show = async (p) => {
    cur = p;
    side.replaceChildren(...[['geral', 'Visão geral', 'overview'], ['processos', 'Processos', 'list'], ['energia', 'Energia', 'battery']].map(([id, l, ic]) => {
      const it = h(`div.side-item${id === p ? '.sel' : ''}`, { html: glyph(ic) }, l);
      it.onclick = () => show(id);
      return it;
    }));
    const fps = fpsHist.at(-1) || 0;
    const mem = performance.memory;
    const usage = await vfs.usage();
    if (cur !== p) return;
    if (p === 'geral') {
      const up = Math.round((performance.now() - t0) / 1000);
      main.replaceChildren(
        h('div.mo-cards',
          ring((fps / 60) * 100, `${fps}`, 'Quadros por segundo', fps > 50 ? '#34c759' : fps > 30 ? '#ff9f0a' : '#ff3b30'),
          mem ? ring((mem.usedJSHeapSize / mem.jsHeapSizeLimit) * 100, fmtBytes(mem.usedJSHeapSize), 'Memória do Cais', '#ff9f0a') : ring(0, '—', 'Memória (só no Chrome)', '#ff9f0a'),
          ring(usage.quota ? ((usage.total || 0) / usage.quota) * 100 : 0, fmtBytes(usage.used), 'Arquivos do Cais', '#0a84ff')),
        h('div.mo-stats',
          stat('Janelas abertas', `${wm.windows.size}`, `${new Set([...wm.windows.values()].map((w) => w.app.id)).size} apps`),
          stat('Elementos na tela', `${nodes(document.body)}`, 'nós da página'),
          stat('Núcleos', `${navigator.hardwareConcurrency || '—'}`, 'do processador'),
          stat('Memória do aparelho', navigator.deviceMemory ? `${navigator.deviceMemory} GB` : '—', 'aproximada'),
          stat('Rede', navigator.onLine ? (navigator.connection?.effectiveType || 'Conectado').toUpperCase() : 'Sem rede', navigator.connection?.downlink ? `${navigator.connection.downlink} Mbps` : '', navigator.onLine ? '#34c759' : '#ff3b30'),
          stat('Desde que o Cais abriu', up > 3600 ? `${Math.floor(up / 3600)}h ${Math.floor((up % 3600) / 60)}m` : `${Math.floor(up / 60)}m ${up % 60}s`)),
        h('div.mo-chart-box', h('div.mo-chart-title', 'Quadros por segundo, últimos 90 segundos'), chart()));
    } else if (p === 'processos') {
      const groups = new Map();
      for (const w of wm.windows.values()) { if (!groups.has(w.app.id)) groups.set(w.app.id, []); groups.get(w.app.id).push(w); }
      const head = h('div.mo-row.mo-head', h('span', 'Processo'), h('span', 'Janelas'), h('span', 'Elementos'), h('span', 'Situação'), h('span'));
      const rows = [...groups].map(([id, ws]) => {
        const a = apps.get(id);
        const kill = h('button.btn', 'Encerrar');
        kill.onclick = () => { quit(id); setTimeout(() => show('processos'), 250); };
        return h('div.mo-row', h('span.mo-name', h('span', { html: appIcon(a.icon || a.id) }), a.name), h('span', `${ws.length}`), h('span', `${ws.reduce((n, w) => n + nodes(w.el), 0)}`),
          h('span', { style: { color: '#34c759' } }, ws.every((w) => w.state === 'minimized') ? 'Minimizado' : 'Em execução'), kill);
      });
      const sysRow = h('div.mo-row', h('span.mo-name', h('span', { html: '<img src="icons/icon.svg" style="width:100%">' }), 'Cais (sistema)'), h('span', '—'), h('span', `${nodes(document.getElementById('menubar')) + nodes(document.getElementById('dock'))}`), h('span', { style: { color: '#34c759' } }, 'Em execução'), h('span'));
      main.replaceChildren(h('div.mo-table', head, sysRow, ...rows), rows.length ? null : h('p.st-note', 'Nenhum app aberto além do sistema.'));
    } else {
      const b = await navigator.getBattery?.().catch(() => null);
      main.replaceChildren(h('div.mo-stats',
        stat('Bateria', b ? `${Math.round(b.level * 100)}%` : '—', b ? (b.charging ? 'Carregando' : 'Na bateria') : 'O navegador não informa'),
        stat('Animações', matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Reduzidas' : 'Normais'),
        stat('Tela', `${screen.width}×${screen.height}`, `densidade ${devicePixelRatio}×`)));
    }
  };
  const chart = () => {
    const c = h('canvas.mo-chart', { width: 760, height: 120 });
    const g = c.getContext('2d');
    const W = c.width, H = c.height;
    g.strokeStyle = 'rgba(127,127,127,.2)';
    for (let y = 0; y <= 4; y++) { g.beginPath(); g.moveTo(0, (H / 4) * y + .5); g.lineTo(W, (H / 4) * y + .5); g.stroke(); }
    g.beginPath();
    fpsHist.forEach((v, i) => { const x = (i / 89) * W, y = H - (Math.min(v, 60) / 60) * (H - 6) - 3; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.strokeStyle = '#0a84ff'; g.lineWidth = 2; g.stroke();
    return c;
  };
  win.data.show = show;
  timer = setInterval(() => { if (cur !== 'processos') show(cur); }, 2000);
  win.opts.onClose = () => clearInterval(timer);
  show(page);
  return win;
}, onReopen: (w, a) => a.page && w.data.show(a.page) });
