// Widgets do Cais (Calendário, Próximos, Lembretes, Relógio, Bateria e Clima), na Central de Notificações e na Mesa.
import { h, uid, compact, onContext } from './util.js';
import { wm } from './wm.js';
import { store, appData } from './store.js';
import { apps, launch, sys } from './core.js';
import { appIcon, glyph, registerIcon } from './icons.js';

const os = () => document.getElementById('os');
const DIA = 864e5;

// ================================================================= dados: eventos, lembretes, hora no mundo, bateria
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const textoEvento = (e) => (typeof e === 'string' ? e : e?.titulo || e?.title || e?.text || 'Evento');
const diaMais = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + n); return d; };
/** Eventos do Calendário, de hoje em diante: [{ dias, data, texto }]. */
export function eventos(ate = 45) {
  const ev = appData.get('eventos', {}) || {};
  return Array.from({ length: ate }, (_, i) => diaMais(i)).flatMap((data, dias) => (ev[iso(data)] || []).map((e) => ({ dias, data, texto: textoEvento(e) })));
}
const quandoDia = (e) => (e.dias === 0 ? 'Hoje' : e.dias === 1 ? 'Amanhã' : e.data.toLocaleDateString('pt-BR', e.dias < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'short' }));

/** Lembretes. Com o app aberto quem grava é ele: o widget usa os controles da janela para um não apagar o que o outro fez. */
export const lembretes = {
  lista: () => appData.get('lembretes', []) || [],
  alternar(i, texto) {
    const itens = this.lista(), it = itens[i];
    if (it?.text !== texto) return;
    const linha = wm.windowsOf('lembretes')[0]?.el.querySelectorAll('.rm-item')[i];
    if (linha?.textContent.includes(it.text) && linha.querySelector('.rm-check')) return linha.querySelector('.rm-check').click();
    it.done = !it.done;
    appData.set('lembretes', itens);
  },
  adicionar(texto) {
    const campo = wm.windowsOf('lembretes')[0]?.el.querySelector('.rm-new');
    if (campo) { campo.value = texto; campo.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); } else appData.set('lembretes', [...this.lista(), { text: texto, done: false }]);
  },
};

const formatos = new Map();
/** Hora num fuso: { h, m, s, dif (minutos em relação a este aparelho), dia (-1, 0 ou 1) }. */
export function horaEm(tz, t = new Date()) {
  if (!formatos.has(tz)) formatos.set(tz, new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  const p = Object.fromEntries(formatos.get(tz).formatToParts(t).map((x) => [x.type, +x.value]));
  const la = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second), aqui = Math.floor(t.getTime() / 1000) * 1000 - t.getTimezoneOffset() * 60000;
  return { h: p.hour, m: p.minute, s: p.second, dif: Math.round((la - aqui) / 60000), dia: Math.floor(la / DIA) - Math.floor(aqui / DIA) };
}
export const textoFuso = ({ dif, dia }) => {
  const a = Math.abs(dif), n = `${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`;
  return [dia < 0 ? 'Ontem' : dia > 0 ? 'Amanhã' : 'Hoje', dif ? `${dif > 0 ? '+' : '−'}${n} h` : 'mesma hora'];
};

/** Cidades do relógio mundial e da Busca (“hora em Tóquio”): [nome, fuso, outros nomes]. */
export const CIDADES = `Belo Horizonte|America/Sao_Paulo|minas gerais
São Paulo|America/Sao_Paulo
Rio de Janeiro|America/Sao_Paulo
Brasília|America/Sao_Paulo|brasil
Salvador|America/Bahia|bahia
Fortaleza|America/Fortaleza|ceara
Recife|America/Recife|pernambuco
Belém|America/Belem
Manaus|America/Manaus|amazonas
Cuiabá|America/Cuiaba|mato grosso
Campo Grande|America/Campo_Grande
Porto Velho|America/Porto_Velho|rondonia
Rio Branco|America/Rio_Branco|acre
Fernando de Noronha|America/Noronha
Buenos Aires|America/Argentina/Buenos_Aires|argentina
Montevidéu|America/Montevideo|uruguai
Assunção|America/Asuncion|paraguai
Santiago|America/Santiago|chile
Lima|America/Lima|peru
Bogotá|America/Bogota|colombia
Caracas|America/Caracas|venezuela
La Paz|America/La_Paz|bolivia
Quito|America/Guayaquil|equador
Cidade do México|America/Mexico_City|mexico
Havana|America/Havana|cuba
Nova York|America/New_York|new york estados unidos eua
Miami|America/New_York|florida orlando
Washington|America/New_York
Chicago|America/Chicago
Denver|America/Denver
Los Angeles|America/Los_Angeles|california las vegas
São Francisco|America/Los_Angeles|san francisco cupertino
Honolulu|Pacific/Honolulu|havai
Toronto|America/Toronto|canada montreal
Vancouver|America/Vancouver
Lisboa|Europe/Lisbon|portugal porto
Açores|Atlantic/Azores
Madri|Europe/Madrid|espanha madrid barcelona
Paris|Europe/Paris|franca
Londres|Europe/London|inglaterra reino unido london
Dublin|Europe/Dublin|irlanda
Amsterdã|Europe/Amsterdam|holanda amsterdam
Bruxelas|Europe/Brussels|belgica
Berlim|Europe/Berlin|alemanha frankfurt munique
Zurique|Europe/Zurich|suica genebra
Viena|Europe/Vienna|austria
Roma|Europe/Rome|italia milao vaticano
Atenas|Europe/Athens|grecia
Praga|Europe/Prague
Varsóvia|Europe/Warsaw|polonia
Budapeste|Europe/Budapest|hungria
Estocolmo|Europe/Stockholm|suecia
Oslo|Europe/Oslo|noruega
Copenhague|Europe/Copenhagen|dinamarca
Helsinque|Europe/Helsinki|finlandia
Reykjavik|Atlantic/Reykjavik|islandia
Kiev|Europe/Kiev|ucrania
Moscou|Europe/Moscow|russia
Istambul|Europe/Istanbul|turquia
Jerusalém|Asia/Jerusalem|israel tel aviv
Cairo|Africa/Cairo|egito
Dubai|Asia/Dubai|emirados arabes
Riad|Asia/Riyadh|arabia saudita
Doha|Asia/Qatar|catar
Teerã|Asia/Tehran|ira
Nova Délhi|Asia/Kolkata|india mumbai delhi
Bangcoc|Asia/Bangkok|tailandia
Singapura|Asia/Singapore
Jacarta|Asia/Jakarta|indonesia
Hong Kong|Asia/Hong_Kong
Pequim|Asia/Shanghai|china xangai
Taipé|Asia/Taipei|taiwan
Seul|Asia/Seoul|coreia
Tóquio|Asia/Tokyo|japao tokyo osaka
Manila|Asia/Manila|filipinas
Perth|Australia/Perth
Sydney|Australia/Sydney|australia melbourne
Auckland|Pacific/Auckland|nova zelandia
Luanda|Africa/Luanda|angola
Maputo|Africa/Maputo|mocambique
Praia|Atlantic/Cape_Verde|cabo verde
Lagos|Africa/Lagos|nigeria
Nairóbi|Africa/Nairobi|quenia
Joanesburgo|Africa/Johannesburg|africa do sul
Casablanca|Africa/Casablanca|marrocos`.split('\n').map((l) => l.split('|'));

let bat = null;
export const bateria = () => bat;
navigator.getBattery?.().then((b) => {
  bat = b;
  const mudou = () => { atualizar('bateria'); sys.renderMenubar?.(); };
  for (const e of ['levelchange', 'chargingchange', 'chargingtimechange', 'dischargingtimechange']) b.addEventListener(e, mudou);
  mudou();
}).catch(() => {});
const duracao = (s) => (Number.isFinite(s) && s > 0 ? (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min` : `${Math.round(s / 60)} min`) : '');
export const textoBateria = (b = bat) => (!b ? 'O navegador não informa a bateria' : b.charging ? (b.level >= 0.995 ? 'Totalmente carregada' : `Carregando${duracao(b.chargingTime) ? `, faltam ${duracao(b.chargingTime)}` : ''}`) : `Na bateria${duracao(b.dischargingTime) ? `, restam ${duracao(b.dischargingTime)}` : ''}`);

// ================================================================= clima (Open-Meteo: envia só a posição da cidade escolhida e, na busca de cidades, o nome digitado)
const VALIDADE = 30 * 60000;
/** Pede ao Open-Meteo com limite de 20 segundos: sem ele, uma conexão travada prenderia o widget em “Buscando…”. */
async function pedir(endereco, parametros) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 20000);
  try {
    const r = await fetch(`${endereco}?${new URLSearchParams(parametros)}`, { signal: c.signal, referrerPolicy: 'no-referrer', credentials: 'omit' });
    if (!r.ok) throw new Error(`Open-Meteo ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
let pedido = null, falhaEm = 0;
const chaveClima = () => { const c = store.get('climaCidade'); return `${c.lat},${c.lon}`; };
export const climaAtual = () => { const c = appData.get('clima'); return c?.chave === chaveClima() ? c : null; };
/** Busca a previsão se a guardada tiver mais de 30 minutos. Chamada só quando há um widget de clima à vista. */
export function buscarClima() {
  const c = climaAtual();
  if (document.hidden || (c && Date.now() - c.t < VALIDADE) || Date.now() - falhaEm < 60000) return Promise.resolve(c);
  const { lat, lon } = store.get('climaCidade'), chave = chaveClima();
  if (pedido?.chave === chave) return pedido;
  const q = { latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 7, current: 'temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m', hourly: 'temperature_2m,weather_code,is_day,precipitation_probability', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset' };
  pedido = pedir('https://api.open-meteo.com/v1/forecast', q).then((d) => {
    const i0 = Math.max(0, d.hourly.time.findIndex((t) => t > d.current.time) - 1);
    appData.set('clima', { chave, t: Date.now(),
      agora: { temp: d.current.temperature_2m, sens: d.current.apparent_temperature, umid: d.current.relative_humidity_2m, vento: d.current.wind_speed_10m, cod: d.current.weather_code, dia: !!d.current.is_day },
      horas: d.hourly.time.slice(i0, i0 + 24).map((t, k) => ({ hora: t.slice(11, 13), temp: d.hourly.temperature_2m[i0 + k], cod: d.hourly.weather_code[i0 + k], dia: !!d.hourly.is_day[i0 + k], chuva: d.hourly.precipitation_probability[i0 + k] })),
      dias: d.daily.time.map((t, k) => ({ data: t, cod: d.daily.weather_code[k], max: d.daily.temperature_2m_max[k], min: d.daily.temperature_2m_min[k], chuva: d.daily.precipitation_probability_max[k], nasce: d.daily.sunrise[k].slice(11), poe: d.daily.sunset[k].slice(11) })) });
    falhaEm = 0;
  }).catch(() => { falhaEm = Date.now(); }).then(() => { pedido = null; atualizar('clima'); return climaAtual(); });
  pedido.chave = chave;
  return pedido;
}
export async function buscarCidade(nome) {
  const { results = [] } = await pedir('https://geocoding-api.open-meteo.com/v1/search', { name: nome, count: 6, language: 'pt', format: 'json' });
  return results.map((c) => ({ nome: c.name, onde: [c.admin1, c.country].filter(Boolean).join(', '), lat: +c.latitude.toFixed(4), lon: +c.longitude.toFixed(4) }));
}
export const graus = (c) => `${Math.round(store.get('climaUnidade') === 'f' ? c * 1.8 + 32 : c)}°`;
export function textoClima(cod, dia = true) {
  if (cod <= 1) return cod ? (dia ? 'Predomínio de sol' : 'Poucas nuvens') : dia ? 'Ensolarado' : 'Céu limpo';
  return { 2: 'Parcialmente nublado', 3: 'Nublado', 45: 'Neblina', 48: 'Neblina', 51: 'Garoa', 53: 'Garoa', 55: 'Garoa forte', 56: 'Garoa gelada', 57: 'Garoa gelada', 61: 'Chuva fraca', 63: 'Chuva', 65: 'Chuva forte', 66: 'Chuva gelada', 67: 'Chuva gelada', 71: 'Neve fraca', 73: 'Neve', 75: 'Neve forte', 77: 'Neve', 80: 'Pancadas de chuva', 81: 'Pancadas de chuva', 82: 'Chuva forte', 85: 'Pancadas de neve', 86: 'Pancadas de neve', 95: 'Tempestade', 96: 'Chuva com granizo', 99: 'Chuva com granizo' }[cod] || 'Nublado';
}
const NUVEM = (y = 0, cor = '#fff') => `<path transform="translate(0 ${y})" d="M10 24h13a5 5 0 0 0 .6-9.96A7 7 0 0 0 10.2 12.4 5.8 5.8 0 0 0 10 24z" fill="${cor}"/>`;
const SOL = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffd426"/>${Array.from({ length: 8 }, (_, i) => `<path d="M${x} ${y - r - 2.2}v-2.6" stroke="#ffd426" stroke-width="1.9" stroke-linecap="round" transform="rotate(${i * 45} ${x} ${y})"/>`).join('')}`;
const LUA = (x, y, k) => `<path transform="translate(${x} ${y}) scale(${k})" d="M6.5 3.2A8 8 0 1 1-3.2-6.5 6.6 6.6 0 0 0 6.5 3.2z" fill="#f5f1d6"/>`;
export function iconeClima(cod, dia = true) {
  const gotas = (n, cor, d = 'l-1.6 4') => Array.from({ length: n }, (_, i) => `<path d="M${11.5 + i * (n > 2 ? 4.6 : 6)} 23.6${d}" stroke="${cor}" stroke-width="1.9" stroke-linecap="round"/>`).join('');
  let d;
  if (cod === 0) d = dia ? SOL(16, 16, 6) : LUA(16, 16, 1.15);
  else if (cod <= 2) d = (dia ? SOL(21, 11, 4.6) : LUA(21.5, 10.5, 0.72)) + NUVEM(1);
  else if (cod === 3) d = NUVEM(0);
  else if (cod < 50) d = `${NUVEM(-4)}<path d="M8 24.5h16M10.5 28h11" stroke="#e5e7eb" stroke-width="1.9" stroke-linecap="round"/>`;
  else if (cod >= 95) d = `${NUVEM(-4, '#d7dbe2')}<path d="M17.4 18.5l-4.2 5.6h3.2l-1.4 5 5-6.6h-3.2l1.6-4z" fill="#ffd426"/>`;
  else if ((cod >= 71 && cod <= 77) || cod >= 85) d = NUVEM(-4) + [11, 16, 21].map((x, i) => `<circle cx="${x}" cy="${i % 2 ? 28.4 : 25}" r="1.5" fill="#fff"/>`).join('');
  else d = NUVEM(-4) + gotas(cod < 60 ? 2 : 3, '#6cc4ff', cod === 65 || cod === 82 ? 'l-2.2 5.4' : undefined);
  return `<svg viewBox="3 3.5 26 26" fill="none">${d}</svg>`;
}
const ceu = (c) => { const a = c?.agora; if (!a) return 'dia'; if (a.cod >= 95) return 'tempestade'; if (a.cod >= 51) return 'chuva'; if (a.cod >= 3) return a.dia ? 'nuvem' : 'nuvem-noite'; return a.dia ? 'dia' : 'noite'; };

// ================================================================= desenho dos widgets
function mostrador(tz, completo) {
  const n = completo ? 60 : 12;
  const tracos = Array.from({ length: n }, (_, i) => { const f = !completo || i % 5 === 0; return `<path d="M50 5v${f ? (completo ? 5 : 7) : 2.6}" stroke-width="${f ? (completo ? 1.5 : 2.4) : 0.9}" ${f ? '' : 'opacity=".5"'} transform="rotate(${(i * 360) / n} 50 50)"/>`; }).join('');
  const nums = completo ? Array.from({ length: 12 }, (_, i) => { const a = ((i + 1) * Math.PI) / 6; return `<text x="${(50 + 32.5 * Math.sin(a)).toFixed(1)}" y="${(50 - 32.5 * Math.cos(a) + 3.9).toFixed(1)}">${i + 1}</text>`; }).join('') : '';
  const w = completo ? [4, 3] : [5.4, 4];
  const el = h('div.wg-dial', { html: `<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="49" class="d-fundo"/><g class="d-tracos">${tracos}</g><g class="d-nums">${nums}</g><g class="d-hora"><path d="M50 50V27" stroke-width="${w[0]}"/></g><g class="d-min"><path d="M50 50V12" stroke-width="${w[1]}"/></g><g class="d-seg"><path d="M50 60V10" stroke-width="1.3"/><circle cx="50" cy="50" r="2.6"/></g></svg>` });
  el._tz = tz;
  return el;
}
function girar(el, t = new Date()) {
  const p = el._tz ? horaEm(el._tz, t) : { h: t.getHours(), m: t.getMinutes(), s: t.getSeconds() };
  const por = (c, g) => el.querySelector(c).setAttribute('transform', `rotate(${g} 50 50)`);
  por('.d-hora', (p.h % 12) * 30 + p.m / 2); por('.d-min', p.m * 6 + p.s / 10); por('.d-seg', p.s * 6);
  el.classList.toggle('noite', p.h < 6 || p.h >= 18);
}
export function relogio(tz, completo = true) { const el = mostrador(tz, completo); girar(el); return el; }

function mes() {
  const hoje = new Date(), ev = appData.get('eventos', {}) || {};
  const ini = new Date(hoje.getFullYear(), hoje.getMonth(), 1), dias = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
  return h('div.wg-mes', h('b', hoje.toLocaleDateString('pt-BR', { month: 'long' })), h(`div.wg-dias${ini.getDay() + dias > 35 ? '.seis' : ''}`, ...'DSTQQSS'.split('').map((d) => h('small', d)), ...Array.from({ length: ini.getDay() }, () => h('i')),
    ...Array.from({ length: dias }, (_, i) => h(`i${i + 1 === hoje.getDate() ? '.hoje' : ''}${ev[iso(new Date(hoje.getFullYear(), hoje.getMonth(), i + 1))]?.length ? '.ev' : ''}`, i + 1))));
}
function agenda(max) {
  const hoje = new Date(), lista = eventos().slice(0, max);
  let ult = 0;
  return h('div.wg-agenda', h('b.wg-sem', hoje.toLocaleDateString('pt-BR', { weekday: 'long' }).replace('-feira', '')), h('div.wg-num', hoje.getDate()),
    lista.length ? lista.map((e) => { const cab = e.dias !== ult ? h('small', quandoDia(e)) : null; ult = e.dias; return [cab, h('div.wg-ev', e.texto)]; }) : h('p.wg-vazio', 'Nenhum evento'));
}
function listaLembretes(max) {
  const abertos = lembretes.lista().map((it, i) => ({ ...it, i })).filter((it) => !it.done);
  const linhas = abertos.slice(0, max).map((it) => {
    const b = h('button.wg-check', { 'aria-label': `Concluir ${it.text}` });
    b.addEventListener('click', (e) => { e.stopPropagation(); if (b.classList.contains('on')) return; b.classList.add('on'); setTimeout(() => lembretes.alternar(it.i, it.text), 450); });
    return h('div.wg-lem', b, h('span', it.text));
  });
  return { n: abertos.length, corpo: h('div.wg-lems', linhas.length ? linhas : h('p.wg-vazio', 'Tudo concluído')) };
}
const anel = (pct, cor, glifo) => h('div.wg-anel', { html: `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" fill="none" stroke="currentColor" stroke-opacity=".16" stroke-width="6"/><circle cx="32" cy="32" r="27" fill="none" stroke="${cor}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(pct * 169.6).toFixed(1)} 170" transform="rotate(-90 32 32)"/></svg>${glyph(glifo)}` });
const RAIO = '<svg class="wg-raio" viewBox="0 0 12 12"><path d="M7 .8 2.6 6.9h2.9L5 11.2l4.4-6.1H6.5z" fill="currentColor"/></svg>';

/** tipo → { nome, app (abre ao clicar), tams: { p, m } = descrições, desenhar(tam) → conteúdo }. */
export const TIPOS = {
  calendario: { nome: 'Calendário', app: 'calendario', tams: { p: 'Mês', m: 'Mês e eventos' }, desenhar: (t) => (t === 'm' ? [agenda(3), mes()] : mes()) },
  proximos: { nome: 'Próximos eventos', app: 'calendario', tams: { p: 'Dia de hoje' }, desenhar: () => agenda(2) },
  lembretes: { nome: 'Lembretes', app: 'lembretes', tams: { p: 'Lista', m: 'Lista' }, desenhar: (t) => {
    const l = listaLembretes(t === 'm' ? 5 : 3);
    return [h('div.wg-lcab', h('span.wg-lic', { html: glyph('list') }), h('b', String(l.n)), h('em', 'Lembretes')), l.corpo];
  } },
  relogio: { nome: 'Relógio', app: 'relogio', tams: { p: 'Hora local', m: 'Relógio mundial' }, desenhar: (t) => (t === 'm'
    ? store.get('relogioCidades').slice(0, 4).map(([nome, tz]) => { const [dia, dif] = textoFuso(horaEm(tz)); return h('div.wg-cidade', relogio(tz, false), h('b', nome), h('small', dia), h('small', dif)); })
    : relogio(null)) },
  bateria: { nome: 'Bateria', app: 'monitor', args: { page: 'energia' }, tams: { p: 'Este aparelho', m: 'Este aparelho' }, desenhar: (t) => {
    const n = bat ? bat.level : 0, cor = bat && !bat.charging && n <= 0.2 ? '#ff453a' : '#30d158';
    return [anel(n, cor, matchMedia('(pointer: coarse)').matches ? 'phone' : 'screen'), h('div.wg-bat', h('b', bat ? `${Math.round(n * 100)}%` : '—', bat?.charging ? h('span', { html: RAIO }) : null), h('small', t === 'm' || !bat ? textoBateria() : bat.charging ? 'Carregando' : 'Na bateria'))];
  } },
  clima: { nome: 'Clima', app: 'clima', tams: { p: 'Agora', m: 'Próximas horas' }, desenhar: (t, el) => {
    const c = climaAtual(), cid = store.get('climaCidade').nome;
    el.dataset.ceu = ceu(c);
    buscarClima();
    if (!c) return h('div.wg-cx', h('b', cid), h('p.wg-vazio', falhaEm ? 'Sem conexão com a previsão do tempo' : 'Buscando a previsão…'));
    const hj = c.dias[0], cond = h('div.wg-cond', h('span.wg-tic', { html: iconeClima(c.agora.cod, c.agora.dia) }), h('span', textoClima(c.agora.cod, c.agora.dia)), h('small', `Máx.: ${graus(hj.max)} Mín.: ${graus(hj.min)}`));
    return h('div.wg-cx', h('div.wg-ctopo', h('div', h('b', cid), h('div.wg-temp', graus(c.agora.temp))), cond),
      t === 'm' ? h('div.wg-horas', ...c.horas.slice(0, 6).map((x, i) => h('div', h('small', i ? `${x.hora}h` : 'Agora'), h('span.wg-tic', { html: iconeClima(x.cod, x.dia) }), h('b', graus(x.temp))))) : null);
  } },
};

if (!navigator.getBattery) delete TIPOS.bateria; // iPhone e Safari não informam a bateria: o widget some da Central e da galeria

const montados = new Set();
let ritmo = 0, minuto = -1;
function pintar(el) { const { tipo, tam } = el._w; el.firstChild.replaceChildren(...[TIPOS[tipo].desenhar(tam, el)].flat(Infinity).filter(Boolean)); }
/** Redesenha os widgets de um tipo (ou todos) que ainda estão na tela. */
export function atualizar(tipo) { for (const el of montados) { if (!el.isConnected) montados.delete(el); else if (!tipo || el._w.tipo === tipo) pintar(el); } }
/** Cria o elemento de um widget { tipo, tam }. Um clique abre o app dele. */
export function criarWidget(w, { abrir = true } = {}) {
  const def = TIPOS[w.tipo], el = h(`div.wg.wg-${w.tipo}.${w.tam}`, h('div.wg-c'));
  el._w = w;
  pintar(el);
  if (abrir) {
    el.addEventListener('click', () => {
      if (os().classList.contains('editando-widgets') || el._arrastou) return;
      sys.fecharCentral?.();
      apps.has(def.app) ? launch(def.app, def.args) : launch('ajustes', { page: 'widgets' });
    });
  }
  montados.add(el);
  if (!ritmo) ritmo = setInterval(bater, 1000);
  return el;
}
function bater() {
  if (document.hidden) return;
  const t = new Date();
  for (const el of montados) if (!el.isConnected) montados.delete(el); else el.querySelectorAll('.wg-dial').forEach((d) => girar(d, t));
  if (!montados.size) { clearInterval(ritmo); ritmo = 0; return; }
  if (t.getMinutes() === minuto) return;
  if (minuto >= 0) { atualizar('calendario'); atualizar('proximos'); if ([...montados].some((el) => el._w.tipo === 'clima')) buscarClima(); if ([...montados].some((el) => el._w.tipo === 'relogio' && el._w.tam === 'm')) atualizar('relogio'); }
  minuto = t.getMinutes();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) atualizar(); });
appData.on((k) => { if (k === 'eventos') { atualizar('calendario'); atualizar('proximos'); } else if (k === 'lembretes') atualizar('lembretes'); });
store.on('change', (k) => { if (k === 'climaCidade' || k === 'climaUnidade') { falhaEm = 0; atualizar('clima'); } else if (k === 'relogioCidades') atualizar('relogio'); });

/** Menu de um widget (tamanho, ajustes, remover). `chave` é a lista em que ele está: mesaWidgets ou ncWidgets. */
export function menuWidget(w, chave, e) {
  const def = TIPOS[w.tipo], lista = () => store.get(chave);
  const temAjustes = ['clima', 'relogio'].includes(w.tipo);
  sys.showMenu([
    temAjustes ? { label: `Editar “${def.nome}”…`, action: () => launch('ajustes', { page: 'widgets' }) } : null,
    temAjustes ? { sep: true } : null,
    ...(Object.keys(def.tams).length > 1 ? [['p', 'Pequeno'], ['m', 'Médio']].map(([t, l]) => ({ label: l, checked: w.tam === t, action: () => store.set(chave, lista().map((x) => (x.id === w.id ? { ...x, tam: t } : x))) })).concat({ sep: true }) : []),
    { label: 'Remover Widget', action: () => store.set(chave, lista().filter((x) => x.id !== w.id)) },
    { sep: true },
    { label: 'Editar Widgets…', action: () => editarWidgets() },
  ], e.clientX, e.clientY);
}
export function botaoRemover(w, chave) {
  const b = h('button.wg-menos', { 'aria-label': `Remover ${TIPOS[w.tipo].nome}` });
  b.addEventListener('pointerdown', (e) => e.stopPropagation());
  b.addEventListener('click', (e) => { e.stopPropagation(); store.set(chave, store.get(chave).filter((x) => x.id !== w.id)); });
  return b;
}

// ================================================================= widgets na Mesa
const LADO = 164, VAO = 16, PASSO = (LADO + VAO) / 2;
const larg = (w) => (w.tam === 'm' ? LADO * 2 + VAO : LADO);
const limites = () => { const a = wm.area(); return { x: a.x + 12, y: a.y + 12, w: a.w - 24, h: a.h - 24 }; };
const cabe = (x, y, w, outros) => outros.every((o) => x + larg(w) <= o.x || o.x + larg(o) <= x || y + LADO <= o.y || o.y + LADO <= y);
/** Lugar livre mais perto de (x, y), na grade da Mesa. */
function lugar(w, x, y, outros) {
  const a = limites(), cols = Math.max(0, Math.floor((a.w - larg(w)) / PASSO)), lins = Math.max(0, Math.floor((a.h - LADO) / PASSO));
  let melhor = { x: a.x, y: a.y }, d = Infinity;
  for (let i = 0; i <= cols; i++) for (let j = 0; j <= lins; j++) {
    const px = a.x + i * PASSO, py = a.y + j * PASSO, dist = Math.hypot(px - x, py - y);
    if (dist < d && cabe(px, py, w, outros)) { melhor = { x: px, y: py }; d = dist; }
  }
  return melhor;
}
export function adicionarWidget(tipo, tam, onde = 'mesa', x = 0, y = 0) {
  const w = { id: uid(), tipo, tam };
  if (onde === 'central') return store.set('ncWidgets', [...store.get('ncWidgets'), w]);
  store.set('mesaWidgetsMostrar', true);
  store.set('mesaWidgets', [...store.get('mesaWidgets'), { ...w, ...lugar(w, x, y, store.get('mesaWidgets')) }]);
}
export function iniciarWidgetsMesa() {
  const camada = h('div#desk-widgets');
  document.getElementById('wallpaper').after(camada);
  const render = () => {
    camada.replaceChildren();
    if (!store.get('mesaWidgetsMostrar')) return;
    const postos = [];
    for (const w of store.get('mesaWidgets')) {
      if (!TIPOS[w.tipo]) continue;
      const p = { ...w, ...lugar(w, w.x, w.y, postos) }; // tela menor: o widget volta para dentro sem perder o lugar guardado
      postos.push(p);
      const el = criarWidget(w);
      el.classList.add('na-mesa');
      Object.assign(el.style, { left: `${p.x}px`, top: `${p.y}px` });
      el.append(botaoRemover(w, 'mesaWidgets'));
      el._base = p;
      el.addEventListener('pointerdown', (e) => arrastar(e, el, w));
      onContext(el, (e) => menuWidget(w, 'mesaWidgets', e));
      camada.append(el);
    }
  };
  const arrastar = (e, el, w) => {
    if (e.button > 0) return;
    el._arrastou = false;
    const sx = e.clientX, sy = e.clientY, { x, y } = el._base, sombra = h(`div.wg-vaga.${w.tam}`);
    const outros = [...camada.children].filter((o) => o !== el && o._base).map((o) => o._base);
    let destino = null;
    wm.track(e, (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!destino && Math.hypot(dx, dy) < 5) return;
      if (!destino) { el._arrastou = true; el.classList.add('arrastando'); el.before(sombra); }
      el.style.transform = `translate(${dx}px, ${dy}px) scale(1.03)`;
      destino = lugar(w, x + dx, y + dy, outros);
      Object.assign(sombra.style, { left: `${destino.x}px`, top: `${destino.y}px` });
    }, () => {
      if (!destino) return;
      sombra.remove();
      const de = el.getBoundingClientRect();
      store.set('mesaWidgets', store.get('mesaWidgets').map((o) => (o.id === w.id ? { ...o, ...destino } : o)));
      [...camada.children].find((o) => o._w?.id === w.id)?.animate([{ transform: `translate(${de.left - destino.x}px, ${de.top - destino.y}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  };
  const apagar = () => camada.classList.toggle('apagado', !!wm.focused && !os().classList.contains('editando-widgets'));
  wm.on('focus', apagar); wm.on('change', apagar);
  store.on('change', (k) => { if (k === 'mesaWidgets' || k === 'mesaWidgetsMostrar' || k === 'dockPosition') render(); });
  let t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(render, 250); });
  sys.apagarWidgets = apagar;
  render();
}

// ================================================================= galeria (Editar Widgets)
let galeria = null;
export function fecharGaleria() {
  if (!galeria) return;
  const g = galeria;
  galeria = null;
  g.classList.add('out');
  os().classList.remove('editando-widgets');
  wm.showDesktop(false);
  sys.apagarWidgets?.();
  setTimeout(() => g.remove(), 220);
}
export function editarWidgets() {
  if (galeria) return fecharGaleria();
  os().classList.add('editando-widgets');
  wm.showDesktop(true);
  sys.abrirCentral?.();
  sys.apagarWidgets?.();
  let filtro = 'todos', destino = compact() ? 'central' : 'mesa';
  const lista = h('div.wg-gcats'), grade = h('div.wg-gitens');
  const previa = (tipo, tam) => {
    const cx = h(`div.wg-prev.${tam}`, criarWidget({ tipo, tam }, { abrir: false })), item = h('div.wg-gitem', { role: 'button', 'aria-label': `Adicionar ${TIPOS[tipo].nome}` }, cx, h('span', TIPOS[tipo].nome), h('small', `${TIPOS[tipo].tams[tam]} · ${tam === 'm' ? 'médio' : 'pequeno'}`));
    item.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      const sx = e.clientX, sy = e.clientY;
      let f = null;
      wm.track(e, (ev) => {
        if (!f && (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 8 || (e.pointerType === 'touch' && Math.abs(ev.clientX - sx) > Math.abs(ev.clientY - sy)))) return;
        if (!f) { f = criarWidget({ tipo, tam }, { abrir: false }); f.classList.add('wg-fantasma'); document.getElementById('overlays').append(f); }
        Object.assign(f.style, { left: `${ev.clientX - f.offsetWidth / 2}px`, top: `${ev.clientY - f.offsetHeight / 2}px` });
      }, (ev) => {
        if (!f) return;
        const meio = { x: ev.clientX - f.offsetWidth / 2, y: ev.clientY - f.offsetHeight / 2 };
        f.remove();
        item._arrastou = performance.now();
        const sob = document.elementFromPoint(ev.clientX, ev.clientY);
        if (ev.type === 'pointercancel' || sob?.closest('.wg-galeria')) return;
        adicionarWidget(tipo, tam, sob?.closest('.nc') ? 'central' : 'mesa', meio.x, meio.y);
      });
    });
    item.addEventListener('click', () => { if (performance.now() - (item._arrastou || 0) > 80) adicionarWidget(tipo, tam, destino); });
    return item;
  };
  const render = () => {
    lista.replaceChildren(...[['todos', 'Todos os widgets', 'grid'], ...Object.entries(TIPOS).map(([k, d]) => [k, d.nome])].map(([k, nome, g]) => {
      const it = h(`div.side-item${k === filtro ? '.sel' : ''}`, h('span.wg-gic', { html: g ? glyph(g) : k === 'bateria' ? ICONE_BATERIA : appIcon(apps.has(TIPOS[k].app) ? TIPOS[k].app : 'timer') }), nome);
      it.addEventListener('click', () => { filtro = k; render(); });
      return it;
    }));
    grade.replaceChildren(...Object.entries(TIPOS).filter(([k]) => filtro === 'todos' || k === filtro).flatMap(([k, d]) => Object.keys(d.tams).map((t) => previa(k, t))));
  };
  const seg = h('div.segmented', ...[['mesa', 'Mesa'], ['central', 'Central de Notificações']].map(([v, l]) => { const b = h(`button${v === destino ? '.on' : ''}`, l); b.onclick = () => { destino = v; seg.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }; return b; }));
  galeria = h('div.wg-galeria', h('div.wg-gtopo', h('b', 'Widgets'), h('span.wg-gdica', 'Clique para adicionar ou arraste para o lugar'), h('label', 'Adicionar a:', seg), h('button.btn.primary', { onclick: fecharGaleria }, 'Concluído')), h('div.wg-gcorpo', lista, grade));
  document.getElementById('overlays').append(galeria);
  render();
}
const ICONE_BATERIA = '<svg viewBox="0 0 100 100"><rect x="6" y="6" width="88" height="88" rx="20.5" fill="#f4f4f5"/><rect x="20" y="35" width="54" height="30" rx="9" fill="none" stroke="#3f3f46" stroke-width="5"/><rect x="27" y="42" width="34" height="16" rx="4" fill="#30d158"/><path d="M80 44v12" stroke="#3f3f46" stroke-width="6" stroke-linecap="round"/></svg>';

// ================================================================= app Clima (o que o widget abre)
let gid = 0;
registerIcon('clima', () => `<svg viewBox="0 0 100 100"><defs><linearGradient id="wc${++gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f80ed"/><stop offset="1" stop-color="#7cc7ff"/></linearGradient></defs><rect x="6" y="6" width="88" height="88" rx="20.5" fill="url(#wc${gid})"/><circle cx="62" cy="38" r="15" fill="#ffd426"/><path d="M32 72h34a13 13 0 0 0 1.5-26A18 18 0 0 0 33 42a15 15 0 0 0-1 30z" fill="#fff"/></svg>`);
export const appClima = { id: 'clima', name: 'Clima', single: true, launch() {
  const box = h('div.cl');
  const win = wm.open({ app: this, title: 'Clima', width: 440, height: 620, transparentTitle: true, content: box, minWidth: 320, minHeight: 360 });
  win.el.classList.add('cl-win');
  const card = (titulo, ...k) => h('div.cl-card', h('small', titulo), ...k);
  const render = () => {
    const c = climaAtual();
    win.el.dataset.ceu = ceu(c);
    const trocar = h('button.cl-cidade', { title: 'Trocar de cidade' }, store.get('climaCidade').nome);
    trocar.onclick = () => launch('ajustes', { page: 'widgets' });
    if (!c) { box.replaceChildren(trocar, h('p.wg-vazio', falhaEm ? 'Sem conexão com a previsão do tempo. O Cais tenta de novo em um minuto.' : 'Buscando a previsão…')); return; }
    const min = Math.min(...c.dias.map((d) => d.min)), faixa = Math.max(...c.dias.map((d) => d.max)) - min || 1, a = c.agora, hj = c.dias[0];
    box.replaceChildren(trocar, h('div.cl-temp', graus(a.temp)), h('b', textoClima(a.cod, a.dia)), h('span', `Máx.: ${graus(hj.max)}  Mín.: ${graus(hj.min)}`),
      card('Próximas 24 horas', h('div.cl-horas', ...c.horas.map((x, i) => h('div', h('small', i ? `${x.hora}h` : 'Agora'), h('span.wg-tic', { html: iconeClima(x.cod, x.dia) }), h('em', x.chuva >= 20 ? `${x.chuva}%` : ''), h('b', graus(x.temp)))))),
      card('Previsão para 7 dias', ...c.dias.map((d, i) => h('div.cl-dia', h('b', i ? new Date(`${d.data}T12:00`).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '') : 'Hoje'), h('span.wg-tic', { html: iconeClima(d.cod) }), h('em', d.chuva >= 20 ? `${d.chuva}%` : ''), h('span', graus(d.min)),
        h('i.cl-barra', h('u', { style: { left: `${((d.min - min) / faixa) * 100}%`, right: `${100 - ((d.max - min) / faixa) * 100}%` } })), h('span', graus(d.max))))),
      h('div.cl-grade', card('Sensação', h('strong', graus(a.sens))), card('Umidade', h('strong', `${a.umid}%`)), card('Vento', h('strong', `${Math.round(a.vento)} km/h`)), card('Nascer e pôr do sol', h('strong', `${hj.nasce} · ${hj.poe}`))),
      h('p.cl-fonte', `Open-Meteo · atualizado às ${new Date(c.t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`));
  };
  const ver = () => { render(); buscarClima(); };
  const parar = [appData.on((k) => k === 'clima' && render()), store.on('change', (k) => /^clima/.test(k) && ver())], timer = setInterval(ver, 60000);
  win.opts.onClose = () => { parar.forEach((f) => f()); clearInterval(timer); };
  ver();
  return win;
} };
