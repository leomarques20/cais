import { h, clamp } from '../../util.js';
import { wm } from '../../wm.js';
import { appData } from '../../store.js';
import { sys } from '../../core.js';
import { notify } from '../../system.js';
import { estilo, bigBtn, hojeISO, dataBR } from './kit.js';
import { ico, select } from '../escritorio/comum.js';
import { IC, aviso, baixarCSV, encher, estiloComum, isoLocal, meioDia, plural, popover, somaDias, teclas } from './kanban.js';

// O relógio vive no módulo: continua com a janela minimizada ou fechada, e o estado guardado sobrevive a recarregar o Cais.
const PADRAO = {
  aba: 'pomodoro', som: 'sino', volume: 70, auto: true, min: { foco: 25, curta: 5, longa: 15 }, ciclos: 4,
  pomodoro: {
    fase: 'foco', feitos: 0, rotulo: '', total: 25 * 60e3, resta: 25 * 60e3, fim: null
  }, timer: { rotulo: '', total: 5 * 60e3, resta: 5 * 60e3, fim: null }, cronometro: { inicio: null, acum: 0, voltas: [] }, historico: [],
};
const E = { ...structuredClone(PADRAO), ...appData.get('timer', {}) };
const guardar = () => appData.set('timer', E);
const FASES = { foco: ['Foco', '#ff3b30'], curta: ['Pausa curta', '#34c759'], longa: ['Pausa longa', '#007aff'] };
const ABAS = { pomodoro: 'Pomodoro', timer: 'Temporizador', cronometro: 'Cronômetro', historico: 'Histórico' };
const SONS = { sino: 'Sino', suave: 'Suave', digital: 'Digital', mudo: 'Sem som' };
const IC_VOLTAR = '<path d="M15.5 10a5.5 5.5 0 1 1-1.7-4M14 3v3.2h-3.2"/>', IC_INICIO = '<path d="M6.5 4.5v11l9-5.5z" fill="currentColor"/>', IC_PAUSA = '<path d="M7 5v10M13 5v10" stroke-width="2.6"/>';
let janela = null, ui = null, relogio = null, audio = null, alarme = null;

const dois = (n) => String(n).padStart(2, '0');
const resta = (c) => (c.fim ? Math.max(0, c.fim - Date.now()) : c.resta);
const passou = (c) => c.acum + (c.inicio ? Date.now() - c.inicio : 0);
/** Contagem regressiva em segundos cheios, sem mostrar 00:00 antes da hora. */
const relogioDe = (ms) => { const s = Math.ceil(ms / 1000), hh = Math.floor(s / 3600); return `${hh ? `${hh}:` : ''}${dois(Math.floor((s % 3600) / 60))}:${dois(s % 60)}`; };
const cronoDe = (ms) => {
  const c = Math.floor(ms / 10), hh = Math.floor(c / 360000);
  return `${hh ? `${hh}:` : ''}${dois(Math.floor((c % 360000) / 6000))}:${dois(Math.floor((c % 6000) / 100))},${dois(c % 100)}`;
};
const duracao = (ms) => {
  const m = Math.round(ms / 60e3);
  return ms < 60e3 ? `${Math.round(ms / 1000)} s` : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
};
const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function prepararSom() { audio ||= new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume().catch(() => {}); }
function tocar(tipo = E.som) {
  if (tipo === 'mudo') return;
  prepararSom();
  const t0 = audio.currentTime + .05, vol = audio.createGain(); vol.gain.value = E.volume / 100; vol.connect(audio.destination);
  const nota = (f, t, dur, onda, forca) => {
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = onda;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t0 + t);
    g.gain.linearRampToValueAtTime(forca, t0 + t + .012);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + t + dur);
    o.connect(g).connect(vol);
    o.start(t0 + t);
    o.stop(t0 + t + dur + .05);
  };
  if (tipo === 'sino') for (let i = 0; i < 3; i++) [[880, .45], [1760, .2], [2637, .12], [3729, .05]].forEach(([f, g]) => nota(f, i * 1.1, 1.8, 'sine', g));
  else if (tipo === 'suave') for (let i = 0; i < 2; i++) [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => nota(f, i * 1.7 + k * .18, 1.1, 'triangle', .35));
  else for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) nota(1568, i * .75 + k * .16, .11, 'square', .16);
}

/** O temporizador toca de novo a cada 5 s, até alguém parar (no máximo 1 minuto). */
function tocarAlarme(rotulo, total, em) {
  pararAlarme();
  let n = 0;
  const vez = () => { if (n++ < 12) tocar(); else pararAlarme(true); };
  alarme = { rotulo, total, em, i: setInterval(vez, 5000) }; vez();
  document.querySelector('.notifs .notif')?.addEventListener('click', () => pararAlarme(true));
}
function pararAlarme(desenhar) { if (!alarme) return; clearInterval(alarme.i); alarme = null; if (desenhar) mudou(); }

const registrar = (t, rotulo, d, em = Date.now()) => { if (d >= 1000) { E.historico.unshift({ t, r: rotulo.trim(), d: Math.round(d), em }); E.historico.splice(1000); } };
const correndo = () => !!(E.pomodoro.fim || E.timer.fim || E.cronometro.inicio);
function acertarRelogio() {
  if (correndo() && !relogio) {
    // Num worker o tique não atrasa quando a aba fica em segundo plano.
    try {
      const u = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 200)'])), w = new Worker(u);
      URL.revokeObjectURL(u);
      w.onmessage = tique;
      relogio = () => w.terminate();
    } catch { const i = setInterval(tique, 200); relogio = () => clearInterval(i); }
  } else if (!correndo() && relogio) { relogio(); relogio = null; }
  tique();
}
function iniciar(c) { pararAlarme(); prepararSom(); if (c.resta <= 0) c.resta = c.total; if (c.resta <= 0) return; c.fim = Date.now() + c.resta; mudou(); }
function pausar(c) { c.resta = resta(c); c.fim = null; mudou(); }
function zerar(c) { c.fim = null; c.resta = c.total; mudou(); }
function fase(f, comecar = false) { const p = E.pomodoro; p.fase = f; p.total = p.resta = E.min[f] * 60e3; p.fim = comecar ? Date.now() + p.total : null; }
function proximaFase(comecar) { const p = E.pomodoro; fase(p.fase !== 'foco' ? 'foco' : p.feitos && p.feitos % E.ciclos === 0 ? 'longa' : 'curta', comecar); }
/** atraso: terminou com o Cais fechado; registra na hora certa, sem som. */
function terminar(qual, atraso = false) {
  const c = E[qual], em = c.fim;
  c.fim = null; c.resta = c.total;
  if (qual === 'timer') {
    registrar('timer', c.rotulo, c.total, em);
    notify(c.rotulo || 'Tempo esgotado', atraso ? `Terminou às ${hora(em)}, com o Cais fechado.` : `O temporizador de ${duracao(c.total)} terminou.`, 'timer');
  }
  else {
    const foco = c.fase === 'foco'; if (foco) { c.feitos++; registrar('foco', c.rotulo, c.total, em); }
    proximaFase(E.auto && !atraso);
    notify(
      foco ? 'Hora da pausa' : 'Hora de focar',
      atraso ? `Terminou às ${hora(em)}, com o Cais fechado.` : foco ? `${c.rotulo ? `${c.rotulo}: ` : ''}foco concluído. ${FASES[c.fase][0]} de ${E.min[c.fase]} min.` : `A pausa acabou.${c.rotulo ? ` Volte para “${c.rotulo}”.` : ''}`,
      'timer'
    );
  }
  if (atraso) return;
  if (qual === 'timer') tocarAlarme(c.rotulo, c.total, em); else tocar();
  sys.bounce?.('timer'); ui?.terminou(qual);
}
function tique() {
  for (const q of ['pomodoro', 'timer']) if (E[q].fim && Date.now() >= E[q].fim) { terminar(q); mudou(); return; }
  const ativos = [
    ['pomodoro', E.pomodoro.fim && relogioDe(resta(E.pomodoro)), FASES[E.pomodoro.fase][0]], ['timer', E.timer.fim && relogioDe(resta(E.timer)), E.timer.rotulo || 'Temporizador'],
    ['cronometro', E.cronometro.inicio && cronoDe(passou(E.cronometro)).split(',')[0], 'Cronômetro']
  ].filter((a) => a[1]);
  const p = ativos.find((a) => a[0] === E.aba) || ativos[0], t = alarme ? `Tempo esgotado${alarme.rotulo ? ` — ${alarme.rotulo}` : ''}` : p ? `${p[1]} — ${p[2]}` : 'Timer', aba = alarme ? `${t} — Cais` : p ? `${p[1]} ${p[2]} — Cais` : 'Cais';
  // Direto no elemento: setTitle redesenharia o Dock a cada segundo.
  if (janela && janela.titleEl.textContent !== t) { janela.titleEl.textContent = t; janela.title = t; }
  if (document.title !== aba) document.title = aba;
  ui?.tique();
}
function mudou() { guardar(); acertarRelogio(); ui?.render(); if (janela) wm.emit('change'); }
for (const q of ['pomodoro', 'timer']) if (E[q].fim && Date.now() >= E[q].fim) terminar(q, true);
guardar(); acertarRelogio();

function abrir(app) {
  if (janela && wm.windows.has(janela.id)) { wm.restore(janela); return janela; }
  const root = h('div.pm-app.pm-timer'), abas = h('div.pm-tabs.tmr-abas'), corpo = h('div.tmr-corpo'), toolbar = h('div.of-toolbar');
  let antes = null, quadro = 0;
  const win = wm.open({
    app, title: 'Timer', width: 440, height: 600, minWidth: 250, minHeight: 190, tall: true, toolbar, noScroll: true, content: root,
    onResize: (w) => w.el.classList.toggle('tmr-mini', w.w < 330),
    onClose: () => { cancelAnimationFrame(quadro); ui = null; janela = null; pararAlarme(); tique(); if (correndo()) notify('Timer', 'A contagem continua. Abra o Timer para acompanhar.', 'timer'); }
  });
  janela = win; estiloComum(root); estilo('timer', ESTILO); root.append(abas, corpo);
  const ir = (a) => { E.aba = a; guardar(); ui.render(); tique(); };

  const mostrador = (c, cor, topo, pe) => {
    const R = 112, C = 2 * Math.PI * R, anel = h(
      'div.tmr-anel',
      {html: `<svg viewBox="0 0 240 240" fill="none" stroke-width="8"><circle cx="120" cy="120" r="${R}" stroke="var(--pm-line)"/><circle class="v" cx="120" cy="120" r="${R}" stroke="${cor}" stroke-linecap="round" stroke-dasharray="${C}" transform="rotate(-90 120 120)"/></svg>`}
    ), t = h('b.tmr-hora', { role: 'timer' }), v = anel.querySelector('.v');
    anel.append(h('div', h('span.tmr-fase', { style: { color: cor } }, topo), t, pe));
    anel.tique = () => {
      const r = resta(c), s = relogioDe(r);
      t.textContent = s;
      t.classList.toggle('longa', s.length > 5);
      v.style.strokeDashoffset = C * (1 - (c.total ? r / c.total : 0));
    };
    return anel;
  };
  const redondo = (rotulo, cls, fn, icone, extra = {}) => h(
    `button.tmr-b.${cls}`, { onclick: fn, 'aria-label': rotulo, title: rotulo, ...extra }, icone ? h('span', { html: ico(icone) }) : null, h('small', rotulo)
  );
  const rotulo = (c, ph) => {
    const i = h('input.tmr-rotulo', { value: c.rotulo, placeholder: ph, 'aria-label': ph, maxlength: '80' });
    i.addEventListener('input', () => { c.rotulo = i.value; guardar(); });
    i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { i.blur(); if (!c.fim) iniciar(c); } });
    return i;
  };
  const doDia = (d) => E.historico.filter((x) => x.t === 'foco' && isoLocal(new Date(x.em)) === d);

  const TELAS = {
    pomodoro() {
      const p = E.pomodoro, cor = FASES[p.fase][1], hoje = doDia(hojeISO()), no = p.feitos % E.ciclos, feitos = p.fase === 'longa' && !no ? E.ciclos : no;
      const anel = mostrador(
        p, cor, FASES[p.fase][0],
        h(
          'span.tmr-pontos', { title: `${feitos} de ${E.ciclos} focos até a pausa longa` },
          Array.from({ length: E.ciclos }, (_, i) => h(`i${i < feitos ? '.on' : ''}`, { style: { '--c': FASES.foco[1] } }))
        )
      );
      return [h(
        'div.segmented.tmr-extra', Object.entries(FASES).map(([k, [l]]) => h(`button${p.fase === k ? '.on' : ''}`, { onclick: () => { fase(k); mudou(); } }, l))
      ), anel, rotulo(p, 'No que você vai focar?'),
        h(
          'div.tmr-bs', redondo('Reiniciar', 'cinza', () => zerar(p), IC_VOLTAR),
          p.fim ? redondo('Pausar', 'laranja', () => pausar(p), IC_PAUSA) : redondo(p.resta < p.total ? 'Continuar' : 'Iniciar', 'verde', () => iniciar(p), IC_INICIO),
          redondo(
            'Pular', 'cinza', () => { if (p.fase === 'foco') registrar('foco', p.rotulo, p.total - resta(p)); proximaFase(!!p.fim); mudou(); },
            '<path d="M5 5v10l7-5zM14.5 5v10" fill="currentColor"/>'
          )
        ),
        h('div.tmr-nota.tmr-extra', hoje.length ? `Hoje: ${plural(hoje.length, 'foco', 'focos')}, ${duracao(hoje.reduce((a, x) => a + x.d, 0))}` : 'O primeiro foco do dia começa agora')];
    },
    timer() {
      const c = E.timer, parado = !c.fim && c.resta === c.total;
      if (alarme) return [
        h('div.tmr-acabou', h('b', 'Tempo esgotado'), h('span', `${alarme.rotulo || `Temporizador de ${duracao(alarme.total)}`}, às ${hora(alarme.em)}`)),
        h('div.tmr-bs', redondo('Repetir', 'cinza', () => iniciar(c), IC_VOLTAR), redondo('Parar', 'laranja', () => pararAlarme(true), '<rect x="6" y="6" width="8" height="8" rx="1.5" fill="currentColor"/>'))
      ];
      if (!parado) return [
        mostrador(c, '#ff9500', c.rotulo || 'Temporizador', h('span.tmr-fim', c.fim ? `termina às ${hora(c.fim)}` : 'pausado')),
        h(
          'div.tmr-bs', redondo('Cancelar', 'cinza', () => { registrar('timer', c.rotulo, c.total - resta(c)); zerar(c); }, IC.x),
          c.fim ? redondo('Pausar', 'laranja', () => pausar(c), IC_PAUSA) : redondo('Continuar', 'verde', () => iniciar(c), IC_INICIO),
          redondo('+1 min', 'cinza', () => { c.total += 60e3; if (c.fim) c.fim += 60e3; else c.resta += 60e3; mudou(); }, IC.soma)
        )
      ];
      const s = Math.round(c.total / 1000), partes = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60], campos = [];
      const ler = () => {
        const [a, b, d] = campos.map((i) => parseInt(i.value, 10) || 0);
        c.total = c.resta = (Math.min(23, a) * 3600 + Math.min(59, b) * 60 + Math.min(59, d)) * 1000;
        guardar();
        iniciarB.disabled = !c.total;
      };
      const roda = (i, l, max) => {
        const x = h('input', { value: dois(partes[i]), inputmode: 'numeric', maxlength: '2', 'aria-label': l }), somar = (n) => {
          x.value = dois((((parseInt(x.value, 10) || 0) + n) % (max + 1) + max + 1) % (max + 1));
          ler();
        };
        campos.push(x);
        x.addEventListener('focus', () => x.select());
        x.addEventListener('input', () => { x.value = x.value.replace(/\D/g, ''); ler(); if (x.value.length === 2) campos[i + 1]?.focus(); });
        x.addEventListener('blur', () => { x.value = dois(clamp(parseInt(x.value, 10) || 0, 0, max)); ler(); });
        x.addEventListener(
          'keydown',
          (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); somar(e.key === 'ArrowUp' ? 1 : -1); } else if (e.key === 'Enter') { ler(); iniciar(c); } }
        );
        const r = h(
          'div.tmr-roda', h('button', { 'aria-label': `Mais ${l}`, html: ico('<path d="m5 12 5-5 5 5"/>'), onclick: () => somar(1) }), x,
          h('button', { 'aria-label': `Menos ${l}`, html: ico(IC.baixo), onclick: () => somar(-1) }), h('small', l)
        );
        r.addEventListener('wheel', (e) => { e.preventDefault(); somar(e.deltaY < 0 ? 1 : -1); }, { passive: false });
        return r;
      };
      const iniciarB = redondo('Iniciar', 'verde', () => iniciar(c), IC_INICIO, { disabled: !c.total }), rodas = h(
        'div.tmr-rodas', roda(0, 'horas', 23), h('i', ':'), roda(1, 'min', 59), h('i', ':'), roda(2, 's', 59)
      );
      return [
        rodas,
        h(
          'div.tmr-pre.tmr-extra',
          [1, 3, 5, 10, 15, 25, 30, 45, 60].map((m) => h('button.pjx-ficha', { onclick: () => { c.total = c.resta = m * 60e3; iniciar(c); } }, m === 60 ? '1 hora' : `${m} min`))
        ),
        rotulo(c, 'Nome do temporizador'), h('div.tmr-bs', iniciarB)
      ];
    },
    cronometro() {
      const c = E.cronometro, t = h(
        'b.tmr-hora.tmr-crono', { role: 'timer' }
      ), parc = c.voltas.map((v, i) => v - (c.voltas[i - 1] || 0)), atual = h('b'), min = Math.min(...parc), max = Math.max(...parc), tela = h('div.tmr-ct', t);
      tela.tique = () => { const p = passou(c); t.textContent = cronoDe(p); t.classList.toggle('longa', p >= 36e5); atual.textContent = cronoDe(p - (c.voltas.at(-1) || 0)); };
      return [tela, h(
        'div.tmr-bs',
        c.inicio ? redondo('Volta', 'cinza', () => { c.voltas.push(passou(c)); mudou(); }, '<path d="M6 17V4M6 4.5h8.5l-2 3 2 3H6"/>') : redondo(
          'Zerar', 'cinza', () => { registrar('crono', '', c.acum); c.acum = 0; c.voltas = []; mudou(); }, IC_VOLTAR, { disabled: !c.acum }
        ),
        c.inicio ? redondo('Parar', 'vermelho', () => { c.acum = passou(c); c.inicio = null; mudou(); }, IC_PAUSA) : redondo(
          c.acum ? 'Continuar' : 'Iniciar', 'verde', () => { c.inicio = Date.now(); mudou(); }, IC_INICIO
        )
      ),
        h(
          'div.tmr-voltas.tmr-extra', c.voltas.length || c.acum || c.inicio ? h('div', h('span', `Volta ${c.voltas.length + 1}`), atual) : null,
          parc.map((p, i) => h(
            `div${parc.length > 1 && p === min ? '.melhor' : parc.length > 1 && p === max ? '.pior' : ''}`, h('span', `Volta ${i + 1}`), h('small', cronoDe(c.voltas[i])), h('b', cronoDe(p))
          )).reverse()
        )];
    },
    historico() {
      const dias = Array.from(
        { length: 7 }, (_, i) => somaDias(hojeISO(), i - 6)
      ), foco = dias.map((d) => doDia(d).reduce((a, x) => a + x.d, 0)), max = Math.max(1, ...foco), por = new Map();
      for (const x of E.historico.slice(0, 200)) { const d = isoLocal(new Date(x.em)); por.set(d, [...(por.get(d) || []), x]); }
      const nome = { foco: 'Foco', timer: 'Temporizador', crono: 'Cronômetro' }, cor = { foco: '#ff3b30', timer: '#ff9500', crono: '#34c759' };
      return h('div.tmr-hist', h(
        'div.pm-grid.tmr-g2', h('div.pm-stat', h('small', 'Foco hoje'), h('b', duracao(foco[6]))),
        h('div.pm-stat', h('small', 'Foco em 7 dias'), h('b', duracao(foco.reduce((a, b) => a + b, 0))))
      ), h(
        'section.pm-card', h('h3', 'Foco por dia'),
        h(
          'div.tmr-graf',
          dias.map((d, i) => h(
            `div${i === 6 ? '.hoje' : ''}`, { title: `${dataBR(d)}: ${duracao(foco[i])}` }, h('i', { style: { height: `${(foco[i] / max) * 66 + 3}px` } }),
            h('small', meioDia(d).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''))
          ))
        )
      ),
        [...por].map(([d, l]) => h(
          'section.pm-card',
          h(
            'h3',
            d === hojeISO() ? 'Hoje' : d === somaDias(hojeISO(), -1) ? 'Ontem' : meioDia(d).toLocaleDateString(
              'pt-BR', { weekday: 'long', day: 'numeric', month: 'long' }
            ).replace(/^./, (x) => x.toUpperCase())
          ),
          l.map((x) => h(
            'div.tmr-reg', h('i.pm-dot', { style: { '--c': cor[x.t] } }), h('span', x.r || nome[x.t]), x.r ? h('small', nome[x.t]) : null, h('small', hora(x.em)), h('b', duracao(x.d))
          ))
        )),
        E.historico.length ? h('div.tmr-hb', h('button.btn', { onclick: exportar }, 'Exportar CSV'), h('button.btn.pjx-perigo', { onclick: limpar }, 'Limpar histórico')) : h(
          'div.pm-empty', { html: ico('<circle cx="10" cy="10" r="6.5"/><path d="M10 6.5V10l2.5 1.5"/>') }, h('b', 'Nenhum registro'),
          h('span', 'Focos, temporizadores e cronômetros terminados aparecem aqui.')
        ));
    },
  };
  const exportar = () => baixarCSV(
    [
      ['Data', 'Hora', 'Tipo', 'Nome', 'Minutos'],
      ...E.historico.map((x) => [new Date(x.em).toLocaleDateString('pt-BR'), hora(x.em), { foco: 'Foco', timer: 'Temporizador', crono: 'Cronômetro' }[x.t], x.r, (x.d / 60e3).toFixed(1).replace('.', ',')])
    ],
    'Histórico do Timer'
  );
  const limpar = () => { const g = E.historico; E.historico = []; mudou(); aviso(root, 'Histórico apagado', 'Desfazer', () => { E.historico = [...E.historico, ...g]; mudou(); }); };
  function ajustes(ancora) {
    const passo = (l, ler, por, un) => {
      const n = h('b'), p = () => { n.textContent = un ? `${ler()} ${un}` : String(ler()); }, m = (d) => { por(ler() + d); p(); mudou(); };
      p();
      return h(
        'div.tmr-aj', h('span', l), h('button.btn', { 'aria-label': `Menos, ${l}`, onclick: () => m(-1) }, '−'), n, h('button.btn', { 'aria-label': `Mais, ${l}`, onclick: () => m(1) }, '+')
      );
    };
    const tempo = (k) => passo(FASES[k][0], () => E.min[k], (v) => { E.min[k] = clamp(v, 1, 120); const p = E.pomodoro; if (p.fase === k && !p.fim && p.resta === p.total) fase(k); }, 'min');
    const auto = h(
      `button.switch${E.auto ? '.on' : ''}`,
      {
        role: 'switch', 'aria-checked': String(E.auto), 'aria-label': 'Emendar foco e pausa',
        onclick: () => { E.auto = !E.auto; auto.classList.toggle('on', E.auto); auto.setAttribute('aria-checked', String(E.auto)); guardar(); }
      }
    ), vol = h('input', { type: 'range', min: '5', max: '100', value: String(E.volume), 'aria-label': 'Volume' });
    vol.addEventListener('input', () => { E.volume = +vol.value; guardar(); }); vol.addEventListener('change', () => tocar());
    popover(
      ancora,
      h(
        'div.tmr-ajustes', h('h4', 'Pomodoro'), tempo('foco'), tempo('curta'), tempo('longa'), passo('Focos até a pausa longa', () => E.ciclos, (v) => { E.ciclos = clamp(v, 2, 8); }),
        h('div.tmr-aj', h('span', 'Emendar foco e pausa'), auto), h('h4', 'Som do alarme'),
        h('div.tmr-aj', select(Object.entries(SONS), E.som, (v) => { E.som = v; guardar(); tocar(); }), h('button.btn', { onclick: () => tocar() }, 'Ouvir')),
        h('div.tmr-aj', h('span', 'Volume'), vol)
      )
    );
  }
  function mini() {
    if (antes) { const r = antes; antes = null; wm.animateTo(win, { ...r, x: win.x + win.w - r.w, y: win.y }); }
    else {
      if (win.state !== 'normal') wm.zoom(win);
      antes = { w: win.w, h: win.h };
      if (E.aba === 'historico') ir('pomodoro');
      wm.animateTo(win, { x: win.x + win.w - 250, y: win.y, w: 250, h: 190 });
    }
    btnMini.classList.toggle('on', !!antes);
  }
  const btnMini = bigBtn('<rect x="3" y="4.5" width="14" height="11" rx="2"/><rect x="10" y="10" width="5.5" height="4" rx="1" fill="currentColor"/>', 'Mini', mini);
  toolbar.append(
    btnMini, bigBtn('<path d="M10 4v12M4 7h3M4 13h8M10 7h6M14 13h2"/><circle cx="8" cy="7" r="1.5"/><circle cx="13" cy="13" r="1.5"/>', 'Ajustes', (e) => ajustes(e.currentTarget))
  );
  /** Centésimos do cronômetro: só anima quando está contando e à vista. */
  const animar = () => {
    cancelAnimationFrame(quadro);
    if (ui && E.aba === 'cronometro' && E.cronometro.inicio && win.state !== 'minimized') { corpo.firstChild.tique(); quadro = requestAnimationFrame(animar); }
  };
  const alternar = () => {
    if (alarme) return pararAlarme(true);
    const c = E[E.aba];
    if (E.aba === 'cronometro') corpo.querySelector('.tmr-b.verde, .tmr-b.vermelho').click();
    else if (E.aba !== 'historico') (c.fim ? pausar : iniciar)(c);
  };
  ui = {
    render() {
      root.classList.toggle('tmr-h', E.aba === 'historico'); const r = corpo.querySelector('.tmr-rotulo'), foco = r && document.activeElement === r;
      encher(
        abas,
        h(
          'div.segmented',
          Object.entries(ABAS).map(([k, l]) => h(
            `button${E.aba === k ? '.on' : ''}`, { onclick: () => ir(k) }, l,
            E[k].fim || E[k].inicio ? h('i.pm-dot', { style: { '--c': k === 'pomodoro' ? FASES[E.pomodoro.fase][1] : k === 'timer' ? '#ff9500' : '#34c759' } }) : null
          ))
        )
      );
      encher(corpo, TELAS[E.aba]()); ui.tique(); animar(); if (foco) corpo.querySelector('.tmr-rotulo')?.focus();
    },
    tique() { for (const e of corpo.children) e.tique?.(); },
terminou(q) { if (q === 'timer') E.aba = q; root.classList.remove('tmr-fimja'); void root.offsetWidth; root.classList.add('tmr-fimja'); },
  };
  win.data.menus = () => ({
    Timer: [
      { label: 'Iniciar ou pausar', shortcut: 'Espaço', action: alternar },
      { label: 'Marcar volta', shortcut: 'L', action: () => { if (E.cronometro.inicio) { E.cronometro.voltas.push(passou(E.cronometro)); E.aba = 'cronometro'; mudou(); } } }, { sep: true },
      ...Object.entries(ABAS).map(([k, label], i) => ({ label, shortcut: String(i + 1), action: () => ir(k) })), { sep: true }, { label: 'Mostrador pequeno', shortcut: 'M', action: mini },
      { label: 'Ajustes do Timer…', action: () => ajustes(toolbar.lastChild) }
    ],
    Arquivo: [{ label: 'Exportar histórico (CSV)', action: exportar }, { sep: true }, { label: 'Fechar Janela', shortcut: '⌥W', action: () => wm.close(win) }],
  });
  teclas({ win, root, salvar() {} }, null, (e, digitando) => {
    if (digitando || e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase(), aba = Object.keys(ABAS)[+e.key - 1];
    if (k === ' ') { e.preventDefault(); document.activeElement?.blur?.(); alternar(); } else if (aba) ir(aba);
    else if (k === 'm') mini();
    else if (k === 'l' && E.aba === 'cronometro' && E.cronometro.inicio) { E.cronometro.voltas.push(passou(E.cronometro)); mudou(); }
    else if (k === 'r' && E.aba !== 'historico') {
      if (E.aba === 'cronometro') { if (!E.cronometro.inicio) corpo.querySelector('.tmr-b.cinza:not([disabled])')?.click(); } else zerar(E[E.aba]);
    }
  });
  ui.render(); tique(); wm.emit('change');
  return win;
}
export default { launch: (args, app) => abrir(app) };

const ESTILO = `
.pm-timer { background: var(--win-bg); } .window.tmr-mini .title, .window.tmr-mini .of-big:last-child { display: none; } .tmr-abas .segmented button { padding: 0 11px; display: inline-flex; align-items: center; gap: 5px; } .tmr-abas .pm-dot { width: 6px; height: 6px; }
.tmr-corpo { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 16px; padding: 16px 18px 20px; container: tmr / size; overflow: hidden; } .tmr-h .tmr-corpo { display: block; padding: 0; background: var(--pm-card-2); }
.tmr-anel { position: relative; width: min(250px, 78cqw, 46cqh); aspect-ratio: 1; flex: none; } .tmr-anel svg { position: absolute; inset: 0; } .tmr-anel .v { transition: stroke-dashoffset .25s linear; } .tmr-anel > div { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; }
.tmr-hora { font-size: clamp(34px, 13.5cqw, 60px); line-height: 1.08; font-weight: 300; letter-spacing: -.02em; font-variant-numeric: tabular-nums; } .tmr-hora.longa { font-size: clamp(28px, 10.5cqw, 46px); } .tmr-fase { font-weight: 650; max-width: 70%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tmr-fim { color: var(--text-2); font-size: 12.5px; }
.tmr-pontos { display: flex; gap: 6px; padding-top: 6px; } .tmr-pontos i { width: 8px; height: 8px; border-radius: 50%; background: var(--pm-line); } .tmr-pontos .on { background: var(--c); }
.tmr-rotulo { width: min(300px, 100%); border: 0; border-radius: 8px; outline: none; background: none; text-align: center; font: 500 14px var(--font); color: var(--text); padding: 6px 10px; } .tmr-rotulo:hover { background: var(--hover); } .tmr-rotulo:focus { background: var(--field-bg); box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .35); }
.tmr-bs { display: flex; align-items: flex-start; justify-content: center; gap: 22px; } .tmr-b { border: 0; background: none; padding: 0; color: var(--text); display: grid; justify-items: center; gap: 6px; width: 64px; } .tmr-b span { width: 54px; height: 54px; border-radius: 50%; display: grid; place-items: center; background: var(--f); color: var(--c); transition: filter .15s, transform .1s; } .tmr-b svg { width: 23px; height: 23px; } .tmr-b small { font-size: 11.5px; color: var(--text-2); } .tmr-b:hover span { filter: brightness(.94); } .tmr-b:active span { transform: scale(.94); } .tmr-b[disabled] { opacity: .4; pointer-events: none; }
.tmr-b.cinza { --f: var(--field-bg); --c: var(--text); } .tmr-b.verde { --f: rgba(52, 199, 89, .2); --c: color-mix(in srgb, #34c759 78%, var(--pjx-tinta)); } .tmr-b.laranja { --f: rgba(255, 149, 0, .2); --c: color-mix(in srgb, #ff9500 82%, var(--pjx-tinta)); } .tmr-b.vermelho { --f: rgba(255, 59, 48, .18); --c: #ff3b30; }
.tmr-nota { color: var(--text-2); font-size: 12.5px; } .tmr-rodas { display: flex; align-items: center; gap: 4px; } .tmr-rodas > i { font: 300 40px var(--font); color: var(--text-3); padding-bottom: 24px; } .tmr-roda { display: grid; justify-items: center; } .tmr-roda input { width: 84px; border: 0; border-radius: 12px; outline: none; background: var(--field-bg); text-align: center; font: 300 46px/1.2 var(--font); letter-spacing: -.02em; font-variant-numeric: tabular-nums; color: var(--text); padding: 6px 0; } .tmr-roda input:focus { box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .45); } .tmr-roda button { border: 0; background: none; color: var(--text-2); width: 60px; height: 26px; display: grid; place-items: center; padding: 0; border-radius: 8px; } .tmr-roda button:hover { background: var(--hover); } .tmr-roda svg { width: 17px; height: 17px; } .tmr-roda small { color: var(--text-2); }
.tmr-pre { display: flex; flex-wrap: wrap; justify-content: center; gap: 7px; max-width: 330px; } .tmr-pre .pjx-ficha { height: 28px; border-radius: 14px; padding: 0 13px; }
.tmr-ct { padding: 12px 0 4px; } .tmr-crono { font-size: clamp(38px, 17cqw, 76px); } .tmr-crono.longa { font-size: clamp(32px, 14cqw, 62px); } .tmr-voltas { width: min(340px, 100%); flex: 1; min-height: 0; overflow-y: auto; font-variant-numeric: tabular-nums; } .tmr-voltas div { display: flex; align-items: center; gap: 12px; padding: 8px 4px; border-top: 1px solid var(--separator); } .tmr-voltas small { margin-left: auto; color: var(--text-2); } .tmr-voltas b { font-weight: 500; min-width: 74px; text-align: right; } .tmr-voltas div > span + b { margin-left: auto; } .tmr-voltas .melhor { color: color-mix(in srgb, #34c759 75%, var(--pjx-tinta)); } .tmr-voltas .pior { color: #ff3b30; }
.tmr-hist { height: 100%; overflow-y: auto; padding: 14px 16px 24px; display: flex; flex-direction: column; gap: 12px; } .tmr-hist > * { flex: none; } .tmr-g2 { grid-template-columns: 1fr 1fr; } .tmr-graf { display: flex; gap: 8px; align-items: flex-end; height: 92px; } .tmr-graf div { flex: 1; display: grid; justify-items: center; gap: 5px; color: var(--text-2); } .tmr-graf i { width: 100%; max-width: 26px; border-radius: 5px 5px 2px 2px; background: rgba(255, 59, 48, .35); } .tmr-graf .hoje i { background: #ff3b30; } .tmr-graf small { font-size: 10.5px; } .tmr-graf .hoje small { color: #ff3b30; font-weight: 700; }
.tmr-reg { display: flex; align-items: center; gap: 8px; padding: 6px 0; } .tmr-reg + .tmr-reg { border-top: 1px solid var(--pm-line); } .tmr-reg span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tmr-reg small { color: var(--text-2); white-space: nowrap; } .tmr-reg b { margin-left: auto; font-weight: 600; white-space: nowrap; } .tmr-hb { display: flex; justify-content: center; gap: 8px; }
.tmr-ajustes { width: 262px; display: grid; gap: 8px; } .tmr-ajustes h4 { margin: 2px 0 0; font-size: 12px; color: var(--text-2); } .tmr-aj { display: flex; align-items: center; gap: 6px; min-height: 24px; } .tmr-aj > span { flex: 1; } .tmr-aj b { min-width: 48px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; } .tmr-aj .of-select { flex: 1; max-width: none; } .tmr-aj input { width: 130px; accent-color: var(--accent); }
.tmr-acabou { display: grid; justify-items: center; gap: 4px; text-align: center; } .tmr-acabou b { font-size: clamp(22px, 8cqw, 34px); font-weight: 600; color: color-mix(in srgb, #ff9500 85%, var(--pjx-tinta)); letter-spacing: -.02em; } .tmr-acabou span { color: var(--text-2); font-size: 14px; }
.tmr-fimja .tmr-anel, .tmr-fimja .tmr-acabou b { animation: tmrPulsa .5s ease-in-out 5; } @keyframes tmrPulsa { 50% { transform: scale(1.04); opacity: .6; } }
@container tmr (max-height: 400px) { .tmr-extra, .tmr-rotulo { display: none; } .tmr-anel { width: auto; aspect-ratio: auto; } .tmr-anel svg { display: none; } .tmr-anel > div { position: static; } } @container tmr (max-height: 200px) { .tmr-b small, .tmr-pontos, .tmr-roda button, .tmr-roda small { display: none; } .tmr-b span { width: 34px; height: 34px; } .tmr-b { width: 40px; } .tmr-b svg { width: 17px; height: 17px; } .tmr-rodas > i { padding: 0; font-size: 24px; } .tmr-roda input { width: 52px; font-size: 26px; padding: 2px 0; } .tmr-ct { padding: 0; } }
@container pjx (max-width: 340px) { .tmr-abas { display: none; } .tmr-corpo { gap: 6px; padding: 6px 10px 10px; } .tmr-bs { gap: 8px; } } @container pjx (max-width: 400px) { .tmr-abas .segmented button { padding: 0 8px; } }
`;
