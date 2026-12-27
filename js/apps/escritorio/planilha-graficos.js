// Gráficos das Planilhas (SVG): colunas, barras, linhas, área, pizza, rosca e dispersão, inclusive os que vêm do Excel.
import { escHTML } from './comum.js';
import { formatValue } from './formulas.js';

export const CORES = ['#0a84ff', '#30d158', '#ff9f0a', '#ff375f', '#bf5af2', '#64d2ff', '#ffd60a', '#ac8e68'];
export const TIPOS_GRAFICO = [['colunas', 'Colunas'], ['barras', 'Barras'], ['linhas', 'Linhas'], ['area', 'Área'], ['pizza', 'Pizza'], ['rosca', 'Rosca']];

/** Eixo com passos redondos (1, 2, 5 × 10ⁿ) e um respiro acima do maior valor, como no Excel: { top, bot, passo }. */
function eixo(min, max, divisoes) {
  if (max === min) max = min + 1;
  const bruto = (max - min) / divisoes, e = 10 ** Math.floor(Math.log10(bruto)), passo = [1, 2, 5, 10].find((k) => k * e >= bruto * 0.999) * e, folga = (max - min) * 0.04;
  return { passo, top: max > 0 ? Math.ceil((max + folga) / passo) * passo : 0, bot: min < 0 ? Math.floor((min - folga) / passo) * passo : 0 };
}
/** d: { labels, series: [{ name, vals, cor, pts, tipo }], cores }. ch: { type, emp (1 empilhado, 2 em 100%), rot (1 valor, 2 %), leg }. */
export function svgGrafico(ch, d, W, H) {
  if (!d || !d.series.length || !d.labels.length) return '<text x="20" y="40" fill="#8e8e93">Sem dados</text>';
  const pal = d.cores || CORES, cor = (i) => pal[i % pal.length], corta = (t, n) => escHTML(String(t).length > n ? `${String(t).slice(0, Math.max(1, n - 1))}…` : t);
  if (ch.type === 'pizza' || ch.type === 'rosca') {
    const s = d.series[0], vs = s.vals.map((v) => Math.max(0, v)), tot = vs.reduce((a, b) => a + b, 0) || 1;
    const cx = W * 0.36, cy = H / 2, rad = Math.max(10, Math.min(W * 0.32, H / 2 - 12)), dentro = ch.type === 'rosca' ? rad * 0.58 : 0;
    let ang = -Math.PI / 2, out = '';
    vs.forEach((v, i) => {
      const a2 = ang + (v / tot) * Math.PI * 2 * 0.99999, large = a2 - ang > Math.PI ? 1 : 0, p = (a, r) => `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      out += `<path d="M${dentro ? p(ang, dentro) : `${cx},${cy}`} L${p(ang, rad)} A${rad},${rad} 0 ${large} 1 ${p(a2, rad)} ${dentro ? `L${p(a2, dentro)} A${dentro},${dentro} 0 ${large} 0 ${p(ang, dentro)}` : ''}Z" fill="${s.pts?.[i] || cor(i)}" stroke="#fff" stroke-width="1.5"><title>${escHTML(d.labels[i])}: ${formatValue(s.vals[i])}</title></path>`;
      if (ch.rot && v / tot > 0.04) { const m = (ang + a2) / 2, r = dentro ? (rad + dentro) / 2 : rad * 0.68; out += `<text x="${cx + r * Math.cos(m)}" y="${cy + r * Math.sin(m) + 4}" font-size="11" font-weight="600" text-anchor="middle" fill="#fff">${ch.rot === 2 ? `${Math.round(v / tot * 100)}%` : formatValue(s.vals[i])}</text>`; }
      ang = a2;
    });
    const passo = Math.min(20, (H - 12) / d.labels.length);
    return out + d.labels.map((l, i) => `<rect x="${W * 0.72}" y="${8 + i * passo}" width="10" height="10" rx="2" fill="${s.pts?.[i] || cor(i)}"/><text x="${W * 0.72 + 16}" y="${17 + i * passo}" font-size="11" fill="currentColor">${corta(l, Math.max(4, Math.floor((W * 0.28 - 54) / 6)))} (${Math.round((vs[i] / tot) * 100)}%)</text>`).join('');
  }
  const horiz = ch.type === 'barras', ns = d.series.length, n = d.labels.length, emp = ch.emp && ch.type !== 'linhas', legenda = ns > 1 || ch.leg;
  const somas = d.labels.map((_, i) => d.series.reduce((a, s) => a + Math.abs(s.vals[i] || 0), 0) || 1);
  const vals = (s) => (ch.emp === 2 ? s.vals.map((v, i) => v / somas[i]) : s.vals);
  const all = emp ? d.labels.flatMap((_, i) => [d.series.reduce((a, s) => a + Math.max(0, vals(s)[i]), 0), d.series.reduce((a, s) => a + Math.min(0, vals(s)[i]), 0)]) : d.series.flatMap(vals);
  const max = all.reduce((a, b) => Math.max(a, b), 0), min = all.reduce((a, b) => Math.min(a, b), 0);
  const { top, bot, passo } = ch.emp === 2 ? { top: 1, bot: 0, passo: 0.25 } : eixo(min, max, Math.max(2, Math.min(8, Math.round((ch.type === 'barras' ? W / 90 : H / 45))))), mostra = (v) => (ch.emp === 2 ? formatValue(v, 'pct') : formatValue(Math.round(v * 1e6) / 1e6, 'auto')).slice(0, 9);
  const maior = Math.max(...d.labels.map((l) => String(l).length)), pad = { l: horiz ? Math.min(W * 0.38, Math.max(50, maior * 5.6 + 14)) : 50, r: 24, t: 14, b: legenda ? 40 : 26 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b, scale = (v) => (horiz ? pad.l + ((v - bot) / (top - bot)) * iw : pad.t + ih - ((v - bot) / (top - bot)) * ih);
  let out = '';
  for (let v = bot; v <= top + passo / 1000; v += passo) {
    const p = scale(v);
    out += horiz ? `<line x1="${p}" y1="${pad.t}" x2="${p}" y2="${pad.t + ih}" stroke="currentColor" stroke-opacity=".12"/><text x="${p}" y="${pad.t + ih + 14}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".6">${mostra(v)}</text>`
      : `<line x1="${pad.l}" y1="${p}" x2="${W - pad.r}" y2="${p}" stroke="currentColor" stroke-opacity=".12"/><text x="${pad.l - 6}" y="${p + 3}" font-size="10" text-anchor="end" fill="currentColor" opacity=".6">${mostra(v)}</text>`;
  }
  const band = (horiz ? ih : iw) / Math.max(1, n), barras = d.series.filter((s) => !/linhas|area|dispersao/.test(s.tipo || ch.type)), nb = emp ? 1 : barras.length || 1, pos = new Array(n).fill(0), neg = new Array(n).fill(0);
  d.series.forEach((s, si) => {
    const color = s.cor || cor(si), tipo = s.tipo || ch.type, vs = vals(s), dica = (i) => `<title>${escHTML(`${s.name ? `${s.name} · ` : ''}${d.labels[i]}`)}: ${formatValue(s.vals[i])}</title>`;
    if (/linhas|area|dispersao/.test(tipo)) {
      const base = vs.map((v, i) => { if (!emp) return 0; const b = pos[i]; pos[i] += v; return b; }), x = (i) => pad.l + band * (i + 0.5), pts = vs.map((v, i) => `${x(i)},${scale(v + base[i])}`);
      if (tipo === 'area') out += `<polygon points="${pts.join(' ')} ${vs.map((_, i) => `${x(n - 1 - i)},${scale(base[n - 1 - i])}`).join(' ')}" fill="${color}" fill-opacity="${emp ? 0.85 : 0.35}"/>`;
      if (tipo !== 'dispersao') out += `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
      if (n <= 60) out += vs.map((v, i) => `<circle cx="${x(i)}" cy="${scale(v + base[i])}" r="3.2" fill="${color}">${dica(i)}</circle>`).join('');
      return;
    }
    const bw = (band * 0.72) / nb, k = emp ? 0 : barras.indexOf(s);
    vs.forEach((v, i) => {
      const o = band * 0.14 + bw * k + band * i, b = emp ? (v >= 0 ? pos : neg) : null, ini = b ? b[i] : 0; if (b) b[i] += v;
      const z = scale(ini), p = scale(ini + v), c = s.pts?.[i] || color, larg = Math.max(0.8, bw - 1);
      out += horiz ? `<rect x="${Math.min(z, p)}" y="${pad.t + o}" width="${Math.abs(p - z)}" height="${larg}" rx="${emp ? 0 : Math.min(2, larg / 3)}" fill="${c}">${dica(i)}</rect>` : `<rect x="${pad.l + o}" y="${Math.min(z, p)}" width="${larg}" height="${Math.abs(p - z)}" rx="${emp ? 0 : Math.min(2, larg / 3)}" fill="${c}">${dica(i)}</rect>`;
      if (ch.rot && bw > 9) out += horiz ? `<text x="${emp ? (z + p) / 2 : p + 4}" y="${pad.t + o + bw / 2 + 3.5}" font-size="10" ${emp ? 'text-anchor="middle" fill="#fff"' : 'fill="currentColor"'}>${mostra(v)}</text>` : `<text x="${pad.l + o + bw / 2}" y="${emp ? (z + p) / 2 + 3 : Math.min(z, p) - 3}" font-size="10" text-anchor="middle" fill="${emp ? '#fff' : 'currentColor'}">${mostra(v)}</text>`;
    });
  });
  const pula = horiz ? Math.ceil(12 / band) : Math.ceil(Math.min(maior * 5.6, 40) / band);
  out += d.labels.map((l, i) => (i % pula ? '' : horiz ? `<text x="${pad.l - 6}" y="${pad.t + band * (i + 0.5) + 3}" font-size="10" text-anchor="end" fill="currentColor" opacity=".75">${corta(l, Math.floor((pad.l - 10) / 5.4))}</text>` : `<text x="${pad.l + band * (i + 0.5)}" y="${pad.t + ih + 14}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".75">${corta(l, Math.max(3, Math.floor(band * pula / 5.6)))}</text>`)).join('');
  if (legenda) { let x = pad.l; out += d.series.map((s, i) => { const t = corta(s.name || `Série ${i + 1}`, 22), o = `<rect x="${x}" y="${H - 14}" width="10" height="10" rx="2" fill="${s.cor || cor(i)}"/><text x="${x + 14}" y="${H - 5}" font-size="10.5" fill="currentColor">${t}</text>`; x += 30 + Math.min(22, String(s.name || `Série ${i + 1}`).length) * 6; return o; }).join(''); }
  return out;
}
