// PowerPoint (.pptx): geometria das formas, fontes, mídia, leitura fiel e escrita do arquivo.
import { h, uid } from '../../util.js';
import { lib, escHTML } from './comum.js';

const f2 = (v) => Math.round(v * 100) / 100;
const f4 = (v) => Math.round(v * 10000) / 10000;
const RAD = Math.PI / 180;
const pin = (a, v, b) => Math.max(a, Math.min(v, b));

// ================================================================== geometria
/** Monta um caminho SVG. Os arcos do DrawingML viram curvas, para o caminho poder ser escalado e espelhado. */
function cam(casas = f2) {
  let d = '', x = 0, y = 0;
  const par = (p) => p.map(casas).join(' ');
  const o = {
    M(a, b) { x = a; y = b; d += `M${par([a, b])}`; return o; },
    L(...p) { for (let i = 0; i < p.length; i += 2) d += `L${par([p[i], p[i + 1]])}`; [x, y] = p.slice(-2); return o; },
    C(...p) { for (let i = 0; i < p.length; i += 6) d += `C${par(p.slice(i, i + 6))}`; [x, y] = p.slice(-2); return o; },
    Q(...p) { for (let i = 0; i < p.length; i += 4) d += `Q${par(p.slice(i, i + 4))}`; [x, y] = p.slice(-2); return o; },
    A(wr, hr, ini, giro) {
      const t = (g) => { const a = Math.atan2(wr * Math.sin(g * RAD), hr * Math.cos(g * RAD)); return a + 2 * Math.PI * Math.round((g * RAD - a) / (2 * Math.PI)); };
      if (!wr || !hr) { const c = (g) => [wr * Math.cos(g * RAD), hr * Math.sin(g * RAD)], [a, b] = c(ini), [e, f] = c(ini + giro); return o.L(x + e - a, y + f - b); }
      const t0 = t(ini), dt = t(ini + giro) - t0, n = Math.max(1, Math.ceil(Math.abs(dt) / 1.5708 - 1e-6)), s = dt / n, k = (4 / 3) * Math.tan(s / 4);
      const cx = x - wr * Math.cos(t0), cy = y - hr * Math.sin(t0);
      for (let i = 0; i < n; i++) {
        const a = t0 + i * s, b = a + s, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        o.C(cx + wr * (ca - k * sa), cy + hr * (sa + k * ca), cx + wr * (cb + k * sb), cy + hr * (sb - k * cb), cx + wr * cb, cy + hr * sb);
      }
      return o;
    },
    Z() { d += 'Z'; return o; },
    toString: () => d,
  };
  return o;
}
const PAR = /(-?[\d.]+(?:e-?\d+)?)[ ,]+(-?[\d.]+(?:e-?\d+)?)/g;
/** Aplica f(x, y) a todos os pontos de um caminho (só M, L, C, Q e Z absolutos). */
export const mapear = (d, f, casas = f2) => d.replace(PAR, (_, a, b) => f(+a, +b).map(casas).join(' '));
const lin = (...p) => { const c = cam().M(p[0], p[1]); if (p.length > 2) c.L(...p.slice(2)); return `${c}`; };
const pol = (...p) => `${lin(...p)}Z`;
const elp = (cx, cy, rx, ry, inv) => `${cam().M(cx - rx, cy).A(rx, ry, 180, inv ? -360 : 360).Z()}`;
const grade = (g, W, H, ...p) => pol(...p.map((v, i) => (i % 2 ? (v * g.h) / H : (v * g.w) / W)));
const ponto = (g, rx, ry, ang) => { const t = Math.atan2(rx * Math.sin(ang * RAD), ry * Math.cos(ang * RAD)); return [g.hc + rx * Math.cos(t), g.vc + ry * Math.sin(t)]; };
const dentroElipse = (g) => { const x = g.hc * 0.29289, y = g.vc * 0.29289; return [x, y, g.w - x, g.h - y]; };
const I29 = 0.29289, C45 = Math.SQRT1_2;
function estrela(n, adj, hf = 1, vf = 1, [tx, ty, tb] = [C45, C45]) { // tx, ty, tb: área de texto, em partes do raio interno
  return (g) => {
    const rx = g.hc * hf, ry = g.vc * vf, cy = g.vc * vf, k = pin(0, g.a(1, adj), 50000) / 50000, p = [];
    for (let i = 0; i < n * 2; i++) { const a = (-90 + (i * 180) / n) * RAD, r = i % 2 ? k : 1; p.push(g.hc + rx * r * Math.cos(a), cy + ry * r * Math.sin(a)); }
    return [pol(...p), [g.hc - rx * k * tx, cy - ry * k * ty, g.hc + rx * k * tx, cy + ry * k * (tb ?? ty)]];
  };
}
function cantos(modo) { // [sup. esq., sup. dir., inf. dir., inf. esq.]: r arredonda, s corta
  return (g) => {
    const t = modo(g), { w, h } = g, m = (i) => t[i][1] * (t[i][0] === 'r' ? I29 : 0.5), c = cam();
    const [a, b, d, e] = t.map((x) => x[1]);
    c.M(a, 0).L(w - b, 0); if (b) t[1][0] === 'r' ? c.A(b, b, 270, 90) : c.L(w, b);
    c.L(w, h - d); if (d) t[2][0] === 'r' ? c.A(d, d, 0, 90) : c.L(w - d, h);
    c.L(e, h); if (e) t[3][0] === 'r' ? c.A(e, e, 90, 90) : c.L(0, h - e);
    c.L(0, a); if (a) t[0][0] === 'r' ? c.A(a, a, 180, 90) : c.L(a, 0);
    return [`${c.Z()}`, [Math.max(m(0), m(3)), Math.max(m(0), m(1)), w - Math.max(m(1), m(2)), h - Math.max(m(2), m(3))]];
  };
}
/** Versões viradas da mesma forma: 'e' esquerda, 'c' cima, 'b' baixo. */
function vira(base, para) {
  return (g) => {
    const giro = para !== 'e', b = giro ? novaG(g.h, g.w, g.adj) : g, { w, h } = g;
    const f = { e: (x, y) => [w - x, y], c: (x, y) => [y, h - x], b: (x, y) => [y, x] }[para];
    const [p, r = [0, 0, b.w, b.h]] = base(b), a = f(r[0], r[1]), c = f(r[2], r[3]);
    return [[p].flat().map((q) => (typeof q === 'string' ? mapear(q, f) : { ...q, d: mapear(q.d, f) })), [Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.max(a[0], c[0]), Math.max(a[1], c[1])]];
  };
}
const setaDir = (g) => {
  const a1 = pin(0, g.a(1, 50000), 100000), dx = (g.ss * pin(0, g.a(2, 50000), (100000 * g.w) / g.ss)) / 1e5, x1 = g.w - dx, dy = (g.h * a1) / 2e5, y1 = g.vc - dy, y2 = g.vc + dy;
  return [pol(0, y1, x1, y1, x1, 0, g.w, g.vc, x1, g.h, x1, y2, 0, y2), [0, y1, x1 + (y1 * dx) / g.vc, y2]];
};
const setaDupla = (g) => {
  const x2 = (g.ss * pin(0, g.a(2, 50000), (50000 * g.w) / g.ss)) / 1e5, x3 = g.w - x2, dy = (g.h * pin(0, g.a(1, 50000), 1e5)) / 2e5, y1 = g.vc - dy, y2 = g.vc + dy, d = (y1 * x2) / g.vc;
  return [pol(0, g.vc, x2, 0, x2, y1, x3, y1, x3, 0, g.w, g.vc, x3, g.h, x3, y2, x2, y2, x2, g.h), [x2 - d, y1, x3 + d, y2]];
};
const setaCaixa = (g) => {
  const a2 = pin(0, g.a(2, 25000), (50000 * g.h) / g.ss), a1 = pin(0, g.a(1, 25000), a2 * 2), a3 = pin(0, g.a(3, 25000), (1e5 * g.w) / g.ss), a4 = pin(0, g.a(4, 64977), 1e5 - (a3 * g.ss) / g.w);
  const d1 = (g.ss * a2) / 1e5, d2 = (g.ss * a1) / 2e5, x3 = g.w - (g.ss * a3) / 1e5, x2 = (g.w * a4) / 1e5, v = g.vc;
  return [pol(0, 0, x2, 0, x2, v - d2, x3, v - d2, x3, v - d1, g.w, v, x3, v + d1, x3, v + d2, x2, v + d2, x2, g.h, 0, g.h), [0, 0, x2, g.h]];
};
const setaCaixaDupla = (g) => {
  const a2 = pin(0, g.a(2, 25000), (50000 * g.h) / g.ss), a1 = pin(0, g.a(1, 25000), a2 * 2), a3 = pin(0, g.a(3, 25000), (50000 * g.w) / g.ss), a4 = pin(0, g.a(4, 48123), 1e5 - (a3 * g.ss) / g.hc);
  const d1 = (g.ss * a2) / 1e5, d2 = (g.ss * a1) / 2e5, x1 = (g.ss * a3) / 1e5, dx = (g.w * a4) / 2e5, x2 = g.hc - dx, x3 = g.hc + dx, x4 = g.w - x1, v = g.vc;
  return [pol(0, v, x1, v - d1, x1, v - d2, x2, v - d2, x2, 0, x3, 0, x3, v - d2, x4, v - d2, x4, v - d1, g.w, v, x4, v + d1, x4, v + d2, x3, v + d2, x3, g.h, x2, g.h, x2, v + d2, x1, v + d2, x1, v + d1), [x2, 0, x3, g.h]];
};
const setaCurva = (g) => {
  const { w, h, ss } = g, a2 = pin(0, g.a(2, 50000), (50000 * h) / ss), th = (ss * pin(0, g.a(1, 25000), a2)) / 1e5, aw = (ss * a2) / 1e5, hR = h / 2 - (th + aw) / 4;
  const idx = (Math.sqrt(Math.max(0, 4 * hR * hR - th * th)) * w) / (2 * hR), ah = (ss * pin(0, g.a(3, 25000), (1e5 * idx) / ss)) / 1e5;
  const dy = (Math.sqrt(Math.max(0, w * w - ah * ah)) * hR) / w, y5 = hR + dy, y7 = y5 + th, dh = (aw - th) / 2, x1 = w - ah, gi = Math.atan2(dy, ah) / RAD, d2 = Math.atan2(th / 2, idx) / RAD;
  const frente = cam().M(0, hR).A(w, hR, 180, -gi).L(x1, y5 - dh, w, h - aw / 2, x1, y7 + dh, x1, y7).A(w, hR, 180 - gi, gi).Z();
  const fundo = cam().M(w, th).A(w, hR, 270, d2 - 90).A(w, hR, 180 - d2, 90 + d2).Z();
  return [[`${frente}`, { d: `${fundo}`, f: 'darkenLess' }]];
};
const setaCircular = (sent) => (g) => {
  const a5 = pin(0, g.a(5, 12500), 25000), th = (g.ss * pin(0, g.a(1, 12500), a5 * 2)) / 1e5, aw = (g.ss * a5) / 1e5, ponta = pin(1, Math.abs(g.a(2, 1142319)), 21599999) / 60000;
  const fim = g.a(3, sent > 0 ? 20457681 : 1142319) / 60000, ini = g.a(4, 10800000) / 60000, rx = g.hc - aw, ry = g.vc - aw, base = fim - sent * ponta, giro = sent * (((sent * (base - ini)) % 360 + 360) % 360);
  const P = (r, a) => ponto(g, rx + r, ry + r, a);
  return [`${cam().M(...P(th / 2, ini)).A(rx + th / 2, ry + th / 2, ini, giro).L(...P(aw, base), ...P(0, fim), ...P(-aw, base), ...P(-th / 2, base)).A(rx - th / 2, ry - th / 2, base, -giro).Z()}`, dentroElipse(g)];
};
const balao = (g, raio) => {
  const { w, h, hc, vc } = g, dx = (w * g.a(1, -20833)) / 1e5, dy = (h * g.a(2, 62500)) / 1e5, X = hc + dx, Y = vc + dy, dz = Math.abs(dy) - Math.abs((dx * h) / w) > 0;
  const x1 = (w * (dx > 0 ? 7 : 2)) / 12, x2 = (w * (dx > 0 ? 10 : 5)) / 12, y1 = (h * (dy > 0 ? 7 : 2)) / 12, y2 = (h * (dy > 0 ? 10 : 5)) / 12, u = raio, c = cam();
  c.M(0, u); if (u) c.A(u, u, 180, 90);
  c.L(x1, 0); if (dz && dy <= 0) c.L(X, Y); c.L(x2, 0, w - u, 0); if (u) c.A(u, u, 270, 90);
  c.L(w, y1); if (!dz && dx > 0) c.L(X, Y); c.L(w, y2, w, h - u); if (u) c.A(u, u, 0, 90);
  c.L(x2, h); if (dz && dy > 0) c.L(X, Y); c.L(x1, h, u, h); if (u) c.A(u, u, 90, 90);
  c.L(0, y2); if (!dz && dx <= 0) c.L(X, Y); c.L(0, y1).Z();
  return [`${c}`, [u * I29, u * I29, w - u * I29, h - u * I29]];
};
const NUVEM = [[6753, 9190, -11429249, 7426832], [5333, 7267, -8646143, 5396714], [4365, 5945, -8748475, 5983381], [4857, 6595, -7859164, 7034504], [5333, 7273, -4722533, 6541615], [6775, 9220, -2776035, 7816140], [5785, 7867, 37501, 6842000], [6752, 9215, 1347096, 6910353], [7720, 10543, 3974558, 4542661], [4360, 5918, -16496525, 8804134], [4345, 5945, -14809710, 9151131]];
const nuvem = (g) => { const c = cam().M(3900, 14370); NUVEM.forEach(([a, b, s, t]) => c.A(a, b, s / 60000, t / 60000)); return mapear(`${c.Z()}`, (x, y) => [(x * g.w) / 43200, (y * g.h) / 43200]); };
const linhaCh = (borda, barra, n) => (g) => {
  const D = { 1: [18750, -8333, 112500, -38333], 2: [18750, -8333, 18750, -16667, 112500, -46667], 3: [18750, -8333, 18750, -16667, 100000, -16667, 112963, -8333] }[n], p = [];
  for (let i = 0; i <= n; i++) p.push((g.w * g.a(i * 2 + 2, D[i * 2 + 1])) / 1e5, (g.h * g.a(i * 2 + 1, D[i * 2])) / 1e5);
  return [[{ d: pol(0, 0, g.w, 0, g.w, g.h, 0, g.h), s: borda }, ...(barra ? [{ d: lin(p[0], 0, p[0], g.h), f: 'none' }] : []), { d: lin(...p), f: 'none' }]];
};
const engrenagem = (n, a1, a2) => (g) => {
  const th = (g.ss * pin(0, g.a(1, a1), 20000)) / 1e5, l = pin(0, g.a(2, a2), 5358) / 1e5, rx = g.hc - th, ry = g.vc - th, p = [], passo = 360 / n, vao = passo * 0.25, topo = passo * (0.16 - l);
  for (let i = 0; i < n; i++) { const c = -90 + i * passo; for (const [r, a] of [[0, c - vao], [1, c - topo], [1, c + topo], [0, c + vao]]) p.push(g.hc + (rx + r * th) * Math.cos(a * RAD), g.vc + (ry + r * th) * Math.sin(a * RAD)); }
  return [pol(...p), [g.hc - rx * C45, g.vc - ry * C45, g.hc + rx * C45, g.vc + ry * C45]];
};
const chave = (g) => {
  const a2 = pin(0, g.a(2, 50000), 1e5), y1 = (g.ss * pin(0, g.a(1, 8333), ((Math.min(1e5 - a2, a2) / 2) * g.h) / g.ss)) / 1e5, y3 = (g.h * a2) / 1e5, r = g.hc;
  const d = `${cam().M(g.w, g.h).A(r, y1, 90, 90).L(r, y3 + y1).A(r, y1, 0, -90).A(r, y1, 90, -90).L(r, y1).A(r, y1, 180, 90)}`;
  return [[{ d: `${d}Z`, s: 0 }, { d, f: 'none' }], [g.w - r * C45, y1 * I29, g.w, g.h - y1 * I29]];
};
const colchete = (g) => {
  const y1 = (g.ss * pin(0, g.a(1, 8333), (50000 * g.h) / g.ss)) / 1e5, d = `${cam().M(g.w, g.h).A(g.w, y1, 90, 90).L(0, y1).A(g.w, y1, 180, 90)}`;
  return [[{ d: `${d}Z`, s: 0 }, { d, f: 'none' }], [g.w * I29, y1 * I29, g.w, g.h - y1 * I29]];
};
const fita = (g) => { // fita com as pontas para baixo
  const { w, h, hc } = g, a1 = pin(0, g.a(1, 16667), 33333), dx = (w * pin(25000, g.a(2, 50000), 75000)) / 2e5, x2 = hc - dx, x9 = hc + dx, u = w / 32, x3 = x2 + u, x8 = x9 - u, x5 = x2 + w / 8, x6 = x9 - w / 8;
  const y2 = (h * a1) / 1e5, y4 = h - y2, y3 = y4 / 2, r = (h * a1) / 4e5, y1 = y2 / 2;
  const corpo = cam().M(0, 0).L(x3 + u, 0).A(u, r, 270, 180).L(x3, y1).A(u, r, 270, -180).L(x8, y2).A(u, r, 90, -180).L(x8 - u, y1).A(u, r, 90, 180).L(w, 0, w - w / 8, y3, w, y4, x9, y4, x9, h - r).A(u, r, 0, 90).L(x3, h).A(u, r, 90, 90).L(x2, y4, 0, y4, w / 8, y3).Z();
  return [[`${corpo}`, { d: `${cam().M(x3 + u, 0).A(u, r, 270, 180).L(x3, y1).A(u, r, 270, -180).L(x5, y2, x5, y1).Z()}`, f: 'darkenLess' }, { d: `${cam().M(x8 - u, 0).A(u, r, 270, -180).L(x8, y1).A(u, r, 270, 180).L(x6, y2, x6, y1).Z()}`, f: 'darkenLess' }, { d: `${lin(x2, y2 - r, x2, y4)}${lin(x9, y2 - r, x9, y4)}`, f: 'none' }], [x2, y2, x9, h]];
};
const onda = (n, pad) => (g) => {
  const y1 = (g.h * pin(0, g.a(1, pad), n === 1 ? 20000 : 12500)) / 1e5, d = (y1 * 10) / 3, of = (g.w * pin(-10000, g.a(2, 0), 10000)) / 50000, x2 = Math.max(0, -of), x5 = g.w - Math.max(0, of), x6 = Math.max(0, of), x10 = g.w - Math.max(0, -of), y4 = g.h - y1, c = cam().M(x2, y1), L = (x5 - x2) / n;
  for (let i = 0; i < n; i++) c.C(x2 + L * (i + 1 / 3), y1 - d, x2 + L * (i + 2 / 3), y1 + d, x2 + L * (i + 1), y1);
  c.L(x10, y4); for (let i = n; i > 0; i--) c.C(x6 + L * (i - 1 / 3), y4 + d, x6 + L * (i - 2 / 3), y4 - d, x6 + L * (i - 1), y4);
  return [`${c.Z()}`, [Math.max(x2, x6), y1 * 2, Math.min(x5, x10), g.h - y1 * 2]];
};
const rolo = (g) => { // pergaminho na horizontal
  const { w, h } = g, ch = (g.ss * pin(0, g.a(1, 12500), 25000)) / 1e5, c2 = ch / 2, c4 = ch / 4;
  const corpo = cam().M(0, ch + c2).A(c2, c2, 180, 90).L(w - ch, ch, w - ch, c2).A(c2, c2, 180, 180).L(w, h - ch - c2).A(c2, c2, 0, 90).L(ch, h - ch, ch, h - c2).A(c2, c2, 0, 180).Z();
  return [[`${corpo}`, { d: `${cam().M(c2, ch * 2).A(c4, c4, 90, -180).A(c2, c2, 180, -90)}${cam().M(ch, h - ch).L(ch, ch + c2).A(c2, c2, 0, 90)}${cam().M(w - ch, ch).L(w - c2, ch).A(c2, c2, 90, -90)}${cam().M(w - c2, ch).L(w - c2, c2).A(c4, c4, 0, 180)}`, f: 'none' }], [ch, ch, w - c2, h - ch]];
};
const caixaAcao = (icone) => (g) => {
  const s = (g.ss * 3) / 8, [x, y] = [g.hc, g.vc], P = (...v) => v.map((k, i) => (i % 2 ? y : x) + k * s);
  const i = { next: pol(...P(-1, -1, 1, 0, -1, 1)), prev: pol(...P(1, -1, -1, 0, 1, 1)), end: pol(...P(-1, -1, 0.5, 0, -1, 1)) + pol(...P(0.7, -1, 1, -1, 1, 1, 0.7, 1)), begin: pol(...P(1, -1, -0.5, 0, 1, 1)) + pol(...P(-0.7, -1, -1, -1, -1, 1, -0.7, 1)), home: pol(...P(0, -1, 1, 0, 0.7, 0, 0.7, 1, -0.7, 1, -0.7, 0, -1, 0)), blank: '' }[icone] ?? elp(x, y, s, s);
  return [[pol(0, 0, g.w, 0, g.w, g.h, 0, g.h), ...(i ? [{ d: i, f: 'darken' }] : [])]];
};
const quad = (g) => pol(0, 0, g.w, 0, g.w, g.h, 0, g.h);
const px = (g, n, d) => (g.ss * pin(0, g.a(n, d), 50000)) / 1e5;
const GEO = {
  rect: (g) => [quad(g)],
  roundRect: cantos((g) => { const r = px(g, 1, 16667); return [['r', r], ['r', r], ['r', r], ['r', r]]; }),
  round1Rect: cantos((g) => [['r', 0], ['r', px(g, 1, 16667)], ['r', 0], ['r', 0]]),
  round2SameRect: cantos((g) => { const a = px(g, 1, 16667), b = px(g, 2, 0); return [['r', a], ['r', a], ['r', b], ['r', b]]; }),
  round2DiagRect: cantos((g) => { const a = px(g, 1, 16667), b = px(g, 2, 0); return [['r', a], ['r', b], ['r', a], ['r', b]]; }),
  snip1Rect: cantos((g) => [['s', 0], ['s', px(g, 1, 16667)], ['s', 0], ['s', 0]]),
  snip2SameRect: cantos((g) => { const a = px(g, 1, 16667), b = px(g, 2, 0); return [['s', a], ['s', a], ['s', b], ['s', b]]; }),
  snip2DiagRect: cantos((g) => { const a = px(g, 1, 0), b = px(g, 2, 16667); return [['s', a], ['s', b], ['s', a], ['s', b]]; }),
  snipRoundRect: cantos((g) => [['r', px(g, 1, 16667)], ['s', px(g, 2, 16667)], ['s', 0], ['s', 0]]),
  flowChartAlternateProcess: cantos((g) => { const r = g.ss / 6; return [['r', r], ['r', r], ['r', r], ['r', r]]; }),
  plaque: (g) => { const x = px(g, 1, 16667), i = x * C45; return [`${cam().M(0, x).A(x, x, 90, -90).L(g.w - x, 0).A(x, x, 180, -90).L(g.w, g.h - x).A(x, x, 270, -90).L(x, g.h).A(x, x, 0, -90).Z()}`, [i, i, g.w - i, g.h - i]]; },
  ellipse: (g) => [elp(g.hc, g.vc, g.hc, g.vc), dentroElipse(g)],
  triangle: (g) => { const x = (g.w * pin(0, g.a(1, 50000), 1e5)) / 1e5; return [pol(0, g.h, x, 0, g.w, g.h), [x / 2, g.vc, x / 2 + g.hc, g.h]]; },
  rtTriangle: (g) => [pol(0, g.h, 0, 0, g.w, g.h), [g.w / 12, (g.h * 7) / 12, (g.w * 7) / 12, (g.h * 11) / 12]],
  diamond: (g) => [pol(0, g.vc, g.hc, 0, g.w, g.vc, g.hc, g.h), [g.w / 4, g.h / 4, g.w * 0.75, g.h * 0.75]],
  parallelogram: (g) => { const m = (1e5 * g.w) / g.ss, a = pin(0, g.a(1, 25000), m), x = (g.ss * a) / 1e5, q = (1 + (5 * a) / m) / 12; return [pol(0, g.h, x, 0, g.w, 0, g.w - x, g.h), [q * g.w, q * g.h, g.w - q * g.w, g.h - q * g.h]]; },
  trapezoid: (g) => { const m = (50000 * g.w) / g.ss, a = pin(0, g.a(1, 25000), m), x = (g.ss * a) / 1e5, i = ((g.w / 3) * a) / m; return [pol(0, g.h, x, 0, g.w - x, 0, g.w, g.h), [i, ((g.h / 3) * a) / m, g.w - i, g.h]]; },
  nonIsoscelesTrapezoid: (g) => { const m = (50000 * g.w) / g.ss, a = (g.ss * pin(0, g.a(1, 25000), m)) / 1e5, b = (g.ss * pin(0, g.a(2, 25000), m)) / 1e5; return [pol(0, g.h, a, 0, g.w - b, 0, g.w, g.h), [a / 2, g.h / 6, g.w - b / 2, g.h]]; },
  pentagon: (g) => { const rx = g.hc * 1.05146, ry = g.vc * 1.10557, p = [198, 270, 342, 54, 126].flatMap((a) => [g.hc + rx * Math.cos(a * RAD), ry + ry * Math.sin(a * RAD)]); return [pol(...p), [p[8], (p[1] * (g.hc - p[8])) / (g.hc - p[0]), p[6], p[7]]]; },
  hexagon: (g) => {
    const m = (50000 * g.w) / g.ss, a = pin(0, g.a(1, 25000), m), x = (g.ss * a) / 1e5, dy = (g.vc * (g.adj?.vf ?? 115470) * Math.sin(60 * RAD)) / 1e5, p = a > m / 2, k = ((p ? 4 : 2) + ((a - (p ? m / 2 : 0)) / (m / 2)) * (p ? 3 : 2)) / 24;
    return [pol(0, g.vc, x, g.vc - dy, g.w - x, g.vc - dy, g.w, g.vc, g.w - x, g.vc + dy, x, g.vc + dy), [g.w * k, g.h * k, g.w - g.w * k, g.h - g.h * k]];
  },
  heptagon: (g) => { const rx = g.hc * 1.02572, ry = g.vc * 1.0521, p = []; for (let i = 0; i < 7; i++) p.push(g.hc + rx * Math.cos((-90 + (i * 360) / 7) * RAD), ry + ry * Math.sin((-90 + (i * 360) / 7) * RAD)); return [pol(...p), [p[12], p[13], p[2], g.h - p[3]]]; },
  octagon: (g) => { const x = px(g, 1, 29289), i = x / 2, { w, h } = g; return [pol(0, x, x, 0, w - x, 0, w, x, w, h - x, w - x, h, x, h, 0, h - x), [i, i, w - i, h - i]]; },
  decagon: (g) => { const ry = g.vc * 1.05146, p = []; for (let i = 0; i < 10; i++) p.push(g.hc + g.hc * Math.cos((180 + i * 36) * RAD), g.vc + ry * Math.sin((180 + i * 36) * RAD)); return [pol(...p), [p[2], p[3], p[8], g.h - p[3]]]; },
  dodecagon: (g) => [grade(g, 21600, 21600, 0, 7906, 2894, 2894, 7906, 0, 13694, 0, 18706, 2894, 21600, 7906, 21600, 13694, 18706, 18706, 13694, 21600, 7906, 21600, 2894, 18706, 0, 13694), [g.w * 0.134, g.h * 0.134, g.w * 0.866, g.h * 0.866]],
  star4: estrela(4, 12500), star5: estrela(5, 19098, 1.05146, 1.10557, [0.951, 0.809, 1]), star6: estrela(6, 28868, 1.1547, 1, [1, 0.866]), star7: estrela(7, 34601, 1.02572, 1.0521, [0.782, 0.901, 0.623]), star8: estrela(8, 37500, 1, 1, [0.924, 0.924]), star10: estrela(10, 42533, 1.05146, 1, [0.809, 0.588]), star12: estrela(12, 37500), star16: estrela(16, 37500), star24: estrela(24, 37500), star32: estrela(32, 37500),
  plus: (g) => { const x = px(g, 1, 25000), { w, h } = g, l = w > h; return [pol(0, x, x, x, x, 0, w - x, 0, w - x, x, w, x, w, h - x, w - x, h - x, w - x, h, x, h, x, h - x, 0, h - x), l ? [0, x, w, h - x] : [x, 0, w - x, h]]; },
  homePlate: (g) => { const x = g.w - (g.ss * pin(0, g.a(1, 50000), (1e5 * g.w) / g.ss)) / 1e5; return [pol(0, 0, x, 0, g.w, g.vc, x, g.h, 0, g.h), [0, 0, (x + g.w) / 2, g.h]]; },
  chevron: (g) => { const x = (g.ss * pin(0, g.a(1, 50000), (1e5 * g.w) / g.ss)) / 1e5, x2 = g.w - x; return [pol(0, 0, x2, 0, g.w, g.vc, x2, g.h, 0, g.h, x, g.vc), x2 > x ? [x, 0, x2, g.h] : [0, 0, g.w, g.h]]; },
  pie: (g) => { const a = g.a(1, 0) / 60000, s = ((g.a(2, 16200000) / 60000 - a) % 360 + 360) % 360 || 360; return [`${cam().M(...ponto(g, g.hc, g.vc, a)).A(g.hc, g.vc, a, s).L(g.hc, g.vc).Z()}`, dentroElipse(g)]; },
  chord: (g) => { const a = g.a(1, 2700000) / 60000, s = ((g.a(2, 16200000) / 60000 - a) % 360 + 360) % 360; return [`${cam().M(...ponto(g, g.hc, g.vc, a)).A(g.hc, g.vc, a, s).Z()}`, dentroElipse(g)]; },
  arc: (g) => { const a = g.a(1, 16200000) / 60000, s = ((g.a(2, 0) / 60000 - a) % 360 + 360) % 360, c = () => cam().M(...ponto(g, g.hc, g.vc, a)).A(g.hc, g.vc, a, s); return [[{ d: `${c().L(g.hc, g.vc).Z()}`, s: 0 }, { d: `${c()}`, f: 'none' }]]; },
  pieWedge: (g) => [`${cam().M(0, g.h).A(g.w, g.h, 180, 90).L(g.w, g.h).Z()}`, [g.w * I29, g.h * I29, g.w, g.h]],
  blockArc: (g) => { const a = g.a(1, 10800000) / 60000, s = ((g.a(2, 0) / 60000 - a) % 360 + 360) % 360 || 360, t = px(g, 3, 25000), rx = g.hc - t, ry = g.vc - t; return [`${cam().M(...ponto(g, g.hc, g.vc, a)).A(g.hc, g.vc, a, s).L(...ponto(g, rx, ry, a + s)).A(rx, ry, a + s, -s).Z()}`]; },
  donut: (g) => { const t = px(g, 1, 25000); return [elp(g.hc, g.vc, g.hc, g.vc) + elp(g.hc, g.vc, g.hc - t, g.vc - t, 1), dentroElipse(g)]; },
  noSmoking: (g) => {
    const t = px(g, 1, 18750), rx = g.hc - t, ry = g.vc - t, a = Math.atan2(g.h, g.w), r = (rx * ry) / Math.hypot(ry * Math.cos(a), rx * Math.sin(a)), d = Math.atan2(t / 2, r) / RAD, s = -180 + d * 2, i = a / RAD - d;
    return [elp(g.hc, g.vc, g.hc, g.vc) + cam().M(...ponto(g, rx, ry, i)).A(rx, ry, i, s).Z() + cam().M(...ponto(g, rx, ry, i - 180)).A(rx, ry, i - 180, s).Z(), dentroElipse(g)];
  },
  teardrop: (g) => { const a = pin(0, g.a(1, 1e5), 2e5) / 1e5, x = g.hc + g.hc * a, y = g.vc - g.vc * a; return [`${cam().M(0, g.vc).A(g.hc, g.vc, 180, 90).Q((g.hc + x) / 2, 0, x, y, g.w, (g.vc + y) / 2, g.w, g.vc).A(g.hc, g.vc, 0, 180).Z()}`, dentroElipse(g)]; },
  rightArrow: setaDir, leftArrow: vira(setaDir, 'e'), upArrow: vira(setaDir, 'c'), downArrow: vira(setaDir, 'b'),
  leftRightArrow: setaDupla, upDownArrow: vira(setaDupla, 'b'),
  rightArrowCallout: setaCaixa, leftArrowCallout: vira(setaCaixa, 'e'), upArrowCallout: vira(setaCaixa, 'c'), downArrowCallout: vira(setaCaixa, 'b'),
  leftRightArrowCallout: setaCaixaDupla, upDownArrowCallout: vira(setaCaixaDupla, 'b'),
  curvedRightArrow: setaCurva, curvedLeftArrow: vira(setaCurva, 'e'), curvedDownArrow: vira(setaCurva, 'b'), curvedUpArrow: vira(setaCurva, 'c'),
  circularArrow: setaCircular(1), leftCircularArrow: setaCircular(-1), leftRightCircularArrow: setaCircular(1),
  stripedRightArrow: (g) => { const [d, r] = setaDir({ ...g, a: (n, v) => (n === 2 ? Math.min(g.a(2, 50000), (84375 * g.w) / g.ss) : g.a(n, v)) }), s = g.ss, y1 = r[1], y2 = r[3], f = (a, b) => pol(a, y1, b, y1, b, y2, a, y2); return [f(0, s / 32) + f(s / 16, s / 8) + mapear(d, (x, y) => [x === 0 ? (s * 5) / 32 : x, y]), [(s * 5) / 32, y1, r[2], y2]]; },
  notchedRightArrow: (g) => { const dx = (g.ss * pin(0, g.a(2, 50000), (1e5 * g.w) / g.ss)) / 1e5, x2 = g.w - dx, dy = (g.h * pin(0, g.a(1, 50000), 1e5)) / 2e5, y1 = g.vc - dy, y2 = g.vc + dy, x1 = (dy * dx) / g.vc; return [pol(0, y1, x2, y1, x2, 0, g.w, g.vc, x2, g.h, x2, y2, 0, y2, x1, g.vc), [x1, y1, g.w - x1, y2]]; },
  quadArrow: (g) => {
    const a2 = pin(0, g.a(2, 22500), 50000), a1 = pin(0, g.a(1, 22500), a2 * 2), a3 = pin(0, g.a(3, 22500), (1e5 - a2 * 2) / 2), { w, h, hc, vc, ss } = g, x = (ss * a3) / 1e5, d2 = (ss * a2) / 1e5, d = (ss * a1) / 2e5, i = (d * x) / d2;
    return [pol(0, vc, x, vc - d2, x, vc - d, hc - d, vc - d, hc - d, x, hc - d2, x, hc, 0, hc + d2, x, hc + d, x, hc + d, vc - d, w - x, vc - d, w - x, vc - d2, w, vc, w - x, vc + d2, w - x, vc + d, hc + d, vc + d, hc + d, h - x, hc + d2, h - x, hc, h, hc - d2, h - x, hc - d, h - x, hc - d, vc + d, x, vc + d, x, vc + d2), [i, vc - d, w - i, vc + d]];
  },
  quadArrowCallout: (g) => {
    const a2 = pin(0, g.a(2, 18515), 50000), a1 = pin(0, g.a(1, 18515), a2 * 2), a3 = pin(0, g.a(3, 18515), 50000 - a2), a4 = pin(a1, g.a(4, 48123), 1e5 - a3 * 2), { w, h, hc, vc, ss } = g, D = (ss * a2) / 1e5, d = (ss * a1) / 2e5, x = (ss * a3) / 1e5, X = (w * a4) / 2e5, Y = (h * a4) / 2e5;
    return [pol(0, vc, x, vc - D, x, vc - d, hc - X, vc - d, hc - X, vc - Y, hc - d, vc - Y, hc - d, x, hc - D, x, hc, 0, hc + D, x, hc + d, x, hc + d, vc - Y, hc + X, vc - Y, hc + X, vc - d, w - x, vc - d, w - x, vc - D, w, vc, w - x, vc + D, w - x, vc + d, hc + X, vc + d, hc + X, vc + Y, hc + d, vc + Y, hc + d, h - x, hc + D, h - x, hc, h, hc - D, h - x, hc - d, h - x, hc - d, vc + Y, hc - X, vc + Y, hc - X, vc + d, x, vc + d, x, vc + D), [hc - X, vc - Y, hc + X, vc + Y]];
  },
  bentUpArrow: (g) => { const { w, h, ss } = g, a1 = pin(0, g.a(1, 25000), 50000), a2 = pin(0, g.a(2, 25000), 50000), y1 = px(g, 3, 25000), x3 = w - (ss * a2) / 1e5, d = (ss * a1) / 2e5, y2 = h - d * 2; return [pol(0, y2, x3 - d, y2, x3 - d, y1, w - (ss * a2) / 5e4, y1, x3, 0, w, y1, x3 + d, y1, x3 + d, h, 0, h), [0, y2, x3 + d, h]]; },
  leftUpArrow: (g) => { const { w, h, ss } = g, a2 = pin(0, g.a(2, 25000), 50000), a1 = pin(0, g.a(1, 25000), a2 * 2), x1 = (ss * pin(0, g.a(3, 25000), 1e5 - a2 * 2)) / 1e5, d2 = (ss * a2) / 5e4, x4 = w - d2 / 2, y4 = h - d2 / 2, d = (ss * a1) / 2e5; return [pol(0, y4, x1, h - d2, x1, y4 - d, x4 - d, y4 - d, x4 - d, x1, w - d2, x1, x4, 0, w, x1, x4 + d, x1, x4 + d, y4 + d, x1, y4 + d, x1, h), [(d * x1 * 2) / d2, y4 - d, x4 + d, y4 + d]]; },
  leftRightUpArrow: (g) => { const { w, h, hc, ss } = g, a2 = pin(0, g.a(2, 25000), 50000), a1 = pin(0, g.a(1, 25000), a2 * 2), x1 = (ss * pin(0, g.a(3, 25000), (1e5 - a2 * 2) / 2)) / 1e5, D = (ss * a2) / 1e5, d = (ss * a1) / 2e5, y4 = h - D, y2 = h - D * 2; return [pol(0, y4, x1, y2, x1, y4 - d, hc - d, y4 - d, hc - d, x1, hc - D, x1, hc, 0, hc + D, x1, hc + d, x1, hc + d, y4 - d, w - x1, y4 - d, w - x1, y2, w, y4, w - x1, h, w - x1, y4 + d, x1, y4 + d, x1, h), [(d * x1) / D, y4 - d, w - (d * x1) / D, y4 + d]]; },
  bentArrow: (g) => { const { w, h, ss } = g, a2 = pin(0, g.a(2, 25000), 50000), th = (ss * pin(0, g.a(1, 25000), a2 * 2)) / 1e5, aw = (ss * a2) / 1e5, dh = aw - th / 2, ah = px(g, 3, 25000), x4 = w - ah, bd = (ss * pin(0, g.a(4, 43750), (1e5 * Math.min(x4, h - dh)) / ss)) / 1e5, b2 = Math.max(bd - th, 0), y3 = dh + th; return [`${cam().M(0, h).L(0, dh + bd).A(bd, bd, 180, 90).L(x4, dh, x4, 0, w, aw, x4, y3 + dh, x4, y3, th + b2, y3).A(b2, b2, 270, -90).L(th, h).Z()}`]; },
  uturnArrow: (g) => {
    const { w, h, ss } = g, a2 = pin(0, g.a(2, 25000), 25000), a1 = pin(0, g.a(1, 25000), a2 * 2), a3 = pin(0, g.a(3, 25000), ((1e5 - (a1 * ss) / h) * h) / ss), y5 = (h * pin(((a3 + a1) * ss) / h, g.a(5, 75000), 1e5)) / 1e5, th = (ss * a1) / 1e5, aw = (ss * a2) / 1e5, dh = aw - th / 2, y4 = y5 - (ss * a3) / 1e5, x9 = w - dh, bd = (ss * pin(0, g.a(4, 43750), (Math.min(x9 / 2, y4) * 1e5) / ss)) / 1e5, b2 = Math.max(bd - th, 0), x8 = w - aw, x7 = x8 - aw + dh;
    return [`${cam().M(0, h).L(0, bd).A(bd, bd, 180, 90).L(x9 - bd, 0).A(bd, bd, 270, 90).L(x9, y4, w, y4, x8, y5, x8 - aw, y4, x7, y4, x7, th + b2).A(b2, b2, 0, -90).L(th + b2, th).A(b2, b2, 270, -90).L(th, h).Z()}`];
  },
  cube: (g) => { const y = (g.ss * pin(0, g.a(1, 25000), 1e5)) / 1e5, { w, h } = g, x = w - y; return [[pol(0, y, x, y, x, h, 0, h), { d: pol(0, y, y, 0, w, 0, x, y), f: 'lightenLess' }, { d: pol(x, y, w, 0, w, h - y, x, h), f: 'darkenLess' }], [0, y, x, h]]; },
  can: (g) => { const y = (g.ss * pin(0, g.a(1, 25000), (50000 * g.h) / g.ss)) / 2e5, r = g.hc; return [[`${cam().M(0, y).A(r, y, 180, -180).L(g.w, g.h - y).A(r, y, 0, 180).Z()}`, { d: elp(r, y, r, y), f: 'lighten' }], [0, y * 2, g.w, g.h - y]]; },
  bevel: (g) => { const x = px(g, 1, 12500), { w, h } = g, X = w - x, Y = h - x; return [[pol(x, x, X, x, X, Y, x, Y), { d: pol(0, 0, w, 0, X, x, x, x), f: 'lightenLess' }, { d: pol(0, h, x, Y, X, Y, w, h), f: 'darkenLess' }, { d: pol(0, 0, x, x, x, Y, 0, h), f: 'lighten' }, { d: pol(w, 0, w, h, X, Y, X, x), f: 'darken' }], [x, x, X, Y]]; },
  frame: (g) => { const x = px(g, 1, 12500), { w, h } = g; return [quad(g) + pol(x, x, x, h - x, w - x, h - x, w - x, x), [x, x, w - x, h - x]]; },
  halfFrame: (g) => { const { w, h, ss } = g, x = (ss * pin(0, g.a(2, 33333), (1e5 * w) / ss)) / 1e5, y = (ss * pin(0, g.a(1, 33333), (1e5 * (h - (h * x) / w)) / ss)) / 1e5; return [pol(0, 0, w, 0, w - (y * w) / h, y, x, y, x, h - (x * h) / w, 0, h)]; },
  corner: (g) => { const { w, h, ss } = g, x = (ss * pin(0, g.a(2, 50000), (1e5 * w) / ss)) / 1e5, y = h - (ss * pin(0, g.a(1, 50000), (1e5 * h) / ss)) / 1e5; return [pol(0, 0, x, 0, x, y, w, y, w, h, 0, h), w > h ? [0, y, w, h] : [0, 0, x, h]]; },
  diagStripe: (g) => { const a = pin(0, g.a(1, 50000), 1e5) / 1e5; return [pol(0, g.h * a, g.w * a, 0, g.w, 0, 0, g.h), [0, 0, (g.w * (a + 1)) / 2, (g.h * (a + 1)) / 2]]; },
  foldedCorner: (g) => { const d = px(g, 1, 16667), { w, h } = g, x = w - d, y = h - d; return [[pol(0, 0, w, 0, w, y, x, h, 0, h), { d: pol(x, h, x + d / 5, y + d / 5, w, y), f: 'darkenLess' }], [0, 0, w, y]]; },
  heart: (g) => { const { w, h, hc } = g, a = (w * 49) / 48, b = (w * 10) / 48; return [`${cam().M(hc, h / 4).C(hc + b, -h / 3, hc + a, h / 4, hc, h, hc - a, h / 4, hc - b, -h / 3, hc, h / 4).Z()}`, [w / 6, h / 4, (w * 5) / 6, (h * 2) / 3]]; },
  lightningBolt: (g) => [grade(g, 21600, 21600, 8472, 0, 12860, 6080, 11050, 6797, 16577, 12007, 14767, 12877, 21600, 21600, 10012, 14915, 12222, 13987, 5022, 9705, 7602, 8382, 0, 3890), [g.w * 0.39, g.h * 0.35, g.w * 0.61, g.h * 0.62]],
  sun: (g) => { const a = pin(12500, g.a(1, 25000), 46875) / 1e5, r = 0.5 - a, { w, h } = g, R = r + (0.5 - r) * 0.28; let d = elp(g.hc, g.vc, w * r, h * r); for (let i = 0; i < 8; i++) { const c = i * 45, P = (k, o) => [g.hc + w * k * Math.cos((c + o) * RAD), g.vc + h * k * Math.sin((c + o) * RAD)]; d += pol(...P(0.5, 0), ...P(R, 13), ...P(R, -13)); } return [d, [g.hc - w * r * C45, g.vc - h * r * C45, g.hc + w * r * C45, g.vc + h * r * C45]]; },
  moon: (g) => { const a = pin(0, g.a(1, 50000), 87500) / 1e5; return [`${cam().M(g.w, g.h).A(g.w, g.vc, 90, 180).A(g.w * (1 - a), g.vc, 270, -180).Z()}`, [g.w * 0.13, g.h * 0.2, g.w * a, g.h * 0.8]]; },
  smileyFace: (g) => { const { w, h } = g, a = (h * pin(-4653, g.a(1, 4653), 4653)) / 1e5, y = h * 0.764, X = (w * 1125) / 21600, Y = (h * 1125) / 21600, o = (x) => elp((x * w) / 21600, (h * 7570) / 21600, X, Y); return [[elp(g.hc, g.vc, g.hc, g.vc), { d: o(7305) + o(14295), f: 'darkenLess' }, { d: `${cam().M((w * 4969) / 21600, y - a).Q(g.hc, y + a * 3, (w * 16640) / 21600, y - a)}`, f: 'none' }], dentroElipse(g)]; },
  irregularSeal1: (g) => [grade(g, 21600, 21600, 10800, 5800, 14522, 0, 14155, 5325, 18380, 4457, 16702, 7315, 21097, 8137, 17607, 10475, 21600, 13290, 16837, 12942, 18145, 18095, 14020, 14457, 13247, 19737, 10532, 14935, 8485, 21600, 7715, 15627, 4762, 17617, 5667, 13937, 135, 14587, 3722, 11775, 0, 8615, 4627, 7617, 370, 2295, 7312, 6320, 8352, 2295), [g.w * 0.214, g.h * 0.292, g.w * 0.78, g.h * 0.64]],
  irregularSeal2: (g) => [grade(g, 21600, 21600, 11462, 4342, 14790, 0, 14525, 5777, 18007, 3172, 16380, 6532, 21600, 6645, 16985, 9402, 18270, 11290, 16380, 12310, 18877, 15632, 14640, 14350, 14942, 17370, 12180, 15935, 11612, 18842, 9872, 17370, 8700, 19712, 7527, 18125, 4917, 21600, 4805, 18240, 1285, 17825, 3330, 15370, 0, 12877, 3935, 11592, 1172, 8270, 5372, 7817, 4502, 3625, 8550, 6382, 9722, 1887), [g.w * 0.25, g.h * 0.3, g.w * 0.76, g.h * 0.66]],
  cloud: (g) => [nuvem(g), [(g.w * 2977) / 21600, (g.h * 3262) / 21600, (g.w * 17087) / 21600, (g.h * 17337) / 21600]],
  cloudCallout: (g) => { const X = g.hc + (g.w * g.a(1, -20833)) / 1e5, Y = g.vc + (g.h * g.a(2, 62500)) / 1e5, b = g.ss / 24, P = (t) => [g.hc + (X - g.hc) * t, g.vc + (Y - g.vc) * t]; return [nuvem(g) + elp(...P(0.78), b * 2, b * 2) + elp(...P(0.9), b * 1.3, b * 1.3) + elp(X, Y, b * 0.7, b * 0.7), GEO.cloud(g)[1]]; },
  wedgeRectCallout: (g) => balao(g, 0), wedgeRoundRectCallout: (g) => balao(g, px(g, 3, 16667)),
  wedgeEllipseCallout: (g) => { const dx = (g.w * g.a(1, -20833)) / 1e5, dy = (g.h * g.a(2, 62500)) / 1e5, p = Math.atan2(dy * g.w, dx * g.h) / RAD, t = (a) => [g.hc + g.hc * Math.cos(a * RAD), g.vc + g.vc * Math.sin(a * RAD)], v = ([x, y]) => Math.atan2(y - g.vc, x - g.hc) / RAD, A = t(p + 11), B = t(p - 11), s = ((v(B) - v(A)) % 360 + 360) % 360; return [`${cam().M(g.hc + dx, g.vc + dy).L(...A).A(g.hc, g.vc, v(A), s).Z()}`, dentroElipse(g)]; },
  leftBracket: colchete, rightBracket: vira(colchete, 'e'), leftBrace: chave, rightBrace: vira(chave, 'e'),
  bracketPair: (g) => { const x = px(g, 1, 16667), { w, h } = g; return [[{ d: GEO.roundRect(g)[0], s: 0 }, { d: `${cam().M(x, h).A(x, x, 90, 90).L(0, x).A(x, x, 180, 90)}${cam().M(w - x, 0).A(x, x, 270, 90).L(w, h - x).A(x, x, 0, 90)}`, f: 'none' }], [x * I29, x * I29, w - x * I29, h - x * I29]]; },
  bracePair: (g) => { const x = (g.ss * pin(0, g.a(1, 8333), 25000)) / 1e5, { w, h, vc } = g, e = cam().M(x * 2, h).A(x, x, 90, 90).L(x, vc + x).A(x, x, 0, -90).A(x, x, 90, -90).L(x, x).A(x, x, 180, 90); return [[{ d: `${e}${mapear(`${e}`, (a, b) => [w - a, b])}`, f: 'none' }], [x * 1.3, x * I29, w - x * 1.3, h - x * I29]]; },
  ribbon: fita, ribbon2: (g) => { const [p, r] = fita(g), f = (x, y) => [x, g.h - y]; return [p.map((q) => (typeof q === 'string' ? mapear(q, f) : { ...q, d: mapear(q.d, f) })), [r[0], 0, r[2], g.h - r[1]]]; },
  ellipseRibbon: (g) => GEO.ribbon(g), ellipseRibbon2: (g) => GEO.ribbon2(g),
  wave: onda(1, 12500), doubleWave: onda(2, 6250), horizontalScroll: rolo, verticalScroll: vira(rolo, 'c'),
  gear6: engrenagem(6, 15000, 3526), gear9: engrenagem(9, 10000, 1763),
  funnel: (g) => { const { w, h, hc } = g, t = h * 0.22, b = w * 0.12, d = g.ss / 20; return [`${cam().M(d, t).A(hc - d, t - d, 180, 180).L(hc + b, h - b * 0.6).A(b, b * 0.6, 0, 180).Z()}${elp(hc, t, hc - d * 2, t - d * 2, 1)}`]; },
  mathPlus: (g) => { const X = g.w * 0.36745, Y = g.h * 0.36745, d = (g.ss * pin(0, g.a(1, 23520), 73490)) / 2e5, { hc, vc } = g; return [pol(hc - X, vc - d, hc - d, vc - d, hc - d, vc - Y, hc + d, vc - Y, hc + d, vc - d, hc + X, vc - d, hc + X, vc + d, hc + d, vc + d, hc + d, vc + Y, hc - d, vc + Y, hc - d, vc + d, hc - X, vc + d)]; },
  mathMinus: (g) => { const X = g.w * 0.36745, d = (g.h * pin(0, g.a(1, 23520), 1e5)) / 2e5; return [pol(g.hc - X, g.vc - d, g.hc + X, g.vc - d, g.hc + X, g.vc + d, g.hc - X, g.vc + d)]; },
  mathMultiply: (g) => {
    const { w, h, hc, vc } = g, th = (g.ss * pin(0, g.a(1, 23520), 51965)) / 2e5, a = Math.atan2(h, w), s = Math.sin(a), c = Math.cos(a), t = Math.tan(a), L = (Math.hypot(w, h) * 0.48035) / 2;
    const xA = c * L - s * th, yA = s * L + c * th, xB = c * L + s * th, yB = s * L - c * th, yC = (hc - xB) * t + yB, f = (vc - yA) / t;
    return [pol(xA, yA, xB, yB, hc, yC, w - xB, yB, w - xA, yA, w - xA - f, vc, w - xA, h - yA, w - xB, h - yB, hc, h - yC, xB, h - yB, xA, h - yA, xA + f, vc)];
  },
  mathDivide: (g) => { const d = (g.h * g.a(1, 23520)) / 2e5, r = (g.h * g.a(3, 11760)) / 1e5, e = (g.h * g.a(2, 5880)) / 1e5 + r + d, X = g.w * 0.36745; return [pol(g.hc - X, g.vc - d, g.hc + X, g.vc - d, g.hc + X, g.vc + d, g.hc - X, g.vc + d) + elp(g.hc, g.vc - e, r, r) + elp(g.hc, g.vc + e, r, r)]; },
  mathEqual: (g) => { const t = (g.h * g.a(1, 23520)) / 1e5, e = (g.h * g.a(2, 11760)) / 2e5, X = g.w * 0.36745, b = (y) => pol(g.hc - X, y, g.hc + X, y, g.hc + X, y + t, g.hc - X, y + t); return [b(g.vc - e - t) + b(g.vc + e)]; },
  mathNotEqual: (g) => { const s = g.h * 0.09, i = g.h * 0.18; return [{ nz: 1, d: GEO.mathEqual({ ...g, a: (n, v) => g.a(n === 2 ? 3 : n, v) })[0] + pol(g.hc + i - s, g.h * 0.1, g.hc + i + s, g.h * 0.1, g.hc - i + s, g.h * 0.9, g.hc - i - s, g.h * 0.9) }]; },
  flowChartProcess: (g) => [quad(g)], flowChartDecision: (g) => GEO.diamond(g), flowChartConnector: (g) => GEO.ellipse(g),
  flowChartInputOutput: (g) => [grade(g, 5, 5, 0, 5, 1, 0, 5, 0, 4, 5), [g.w / 5, 0, g.w * 0.8, g.h]],
  flowChartPredefinedProcess: (g) => { const x = g.w / 8; return [[quad(g), { d: lin(x, 0, x, g.h) + lin(g.w - x, 0, g.w - x, g.h), f: 'none' }], [x, 0, g.w - x, g.h]]; },
  flowChartInternalStorage: (g) => [[quad(g), { d: lin(g.w / 8, 0, g.w / 8, g.h) + lin(0, g.h / 8, g.w, g.h / 8), f: 'none' }], [g.w / 8, g.h / 8, g.w, g.h]],
  flowChartDocument: (g) => [mapear(`${cam().M(0, 0).L(21600, 0, 21600, 17322).C(10800, 17322, 10800, 23922, 0, 20172).Z()}`, (x, y) => [(x * g.w) / 21600, (y * g.h) / 21600]), [0, 0, g.w, g.h * 0.802]],
  flowChartMultidocument: (g) => { const f = (d) => mapear(d, (x, y) => [(x * g.w) / 21600, (y * g.h) / 21600]), c = (x, y) => f(`${cam().M(x, y).L(x + 18595, y, x + 18595, y + 13927).C(x + 9298, y + 13927, x + 9298, y + 19500, x, y + 16400).Z()}`); return [[c(2972, 0), c(1532, 1815), c(0, 3675)], [0, g.h * 0.17, g.w * 0.86, g.h * 0.84]]; },
  flowChartTerminator: (g) => { const x = (g.w * 3475) / 21600; return [`${cam().M(x, 0).L(g.w - x, 0).A(x, g.vc, 270, 180).L(x, g.h).A(x, g.vc, 90, 180).Z()}`, [g.w * 0.047, g.h * 0.146, g.w * 0.953, g.h * 0.854]]; },
  flowChartPreparation: (g) => [grade(g, 10, 10, 0, 5, 2, 0, 8, 0, 10, 5, 8, 10, 2, 10), [g.w / 5, 0, g.w * 0.8, g.h]],
  flowChartManualInput: (g) => [grade(g, 5, 5, 0, 1, 5, 0, 5, 5, 0, 5), [0, g.h / 5, g.w, g.h]],
  flowChartManualOperation: (g) => [grade(g, 5, 5, 0, 0, 5, 0, 4, 5, 1, 5), [g.w / 5, 0, g.w * 0.8, g.h]],
  flowChartOffpageConnector: (g) => [grade(g, 10, 10, 0, 0, 10, 0, 10, 8, 5, 10, 0, 8), [0, 0, g.w, g.h * 0.8]],
  flowChartPunchedCard: (g) => [grade(g, 5, 5, 0, 1, 1, 0, 5, 0, 5, 5, 0, 5), [0, g.h / 5, g.w, g.h]],
  flowChartPunchedTape: (g) => { const c = cam().M(0, 2).A(5, 2, 180, -180).A(5, 2, 180, 180).L(20, 18).A(5, 2, 0, -180).A(5, 2, 0, 180).Z(); return [mapear(`${c}`, (x, y) => [(x * g.w) / 20, (y * g.h) / 20]), [0, g.h / 5, g.w, g.h * 0.8]]; },
  flowChartSummingJunction: (g) => { const [l, t, r, b] = dentroElipse(g); return [[elp(g.hc, g.vc, g.hc, g.vc), { d: lin(l, t, r, b) + lin(r, t, l, b), f: 'none' }], [l, t, r, b]]; },
  flowChartOr: (g) => [[elp(g.hc, g.vc, g.hc, g.vc), { d: lin(g.hc, 0, g.hc, g.h) + lin(0, g.vc, g.w, g.vc), f: 'none' }], dentroElipse(g)],
  flowChartCollate: (g) => [grade(g, 2, 2, 0, 0, 2, 0, 1, 1, 2, 2, 0, 2, 1, 1), [g.w / 4, g.h / 4, g.w * 0.75, g.h * 0.75]],
  flowChartSort: (g) => [[GEO.diamond(g)[0], { d: lin(0, g.vc, g.w, g.vc), f: 'none' }], GEO.diamond(g)[1]],
  flowChartExtract: (g) => [grade(g, 2, 2, 0, 2, 1, 0, 2, 2), [g.w / 4, g.vc, g.w * 0.75, g.h]],
  flowChartMerge: (g) => [grade(g, 2, 2, 0, 0, 2, 0, 1, 2), [g.w / 4, 0, g.w * 0.75, g.vc]],
  flowChartOfflineStorage: (g) => [[grade(g, 2, 2, 0, 0, 2, 0, 1, 2), { d: lin(g.w * 0.4, g.h * 0.8, g.w * 0.6, g.h * 0.8), f: 'none' }], [g.w / 4, 0, g.w * 0.75, g.vc]],
  flowChartOnlineStorage: (g) => { const x = g.w / 6; return [`${cam().M(x, 0).L(g.w, 0).A(x, g.vc, 270, -180).L(x, g.h).A(x, g.vc, 90, 180).Z()}`, [x, 0, g.w - x, g.h]]; },
  flowChartMagneticTape: (g) => [`${cam().M(g.hc, g.h).A(g.hc, g.vc, 90, 315).L(g.w, g.h * 0.854, g.w, g.h).Z()}`, dentroElipse(g)],
  flowChartMagneticDisk: (g) => { const y = g.h / 6, r = g.hc; return [[`${cam().M(0, y).A(r, y, 180, 180).L(g.w, g.h - y).A(r, y, 0, 180).Z()}`, { d: `${cam().M(g.w, y).A(r, y, 0, 180)}`, f: 'none' }], [0, y * 2, g.w, g.h - y]]; },
  flowChartMagneticDrum: (g) => { const x = g.w / 6; return [[`${cam().M(x, 0).L(g.w - x, 0).A(x, g.vc, 270, 180).L(x, g.h).A(x, g.vc, 90, 180).Z()}`, { d: `${cam().M(g.w - x, g.h).A(x, g.vc, 90, 180)}`, f: 'none' }], [x, 0, g.w - x * 2, g.h]]; },
  flowChartDisplay: (g) => { const x = g.w / 6; return [`${cam().M(0, g.vc).L(x, 0, g.w - x, 0).A(x, g.vc, 270, 180).L(x, g.h).Z()}`, [x, 0, g.w - x, g.h]]; },
  flowChartDelay: (g) => [`${cam().M(0, 0).L(g.hc, 0).A(g.hc, g.vc, 270, 180).L(0, g.h).Z()}`, [0, g.h * 0.146, g.w * 0.854, g.h * 0.854]],
  callout1: linhaCh(0, 0, 1), callout2: linhaCh(0, 0, 2), callout3: linhaCh(0, 0, 3), accentCallout1: linhaCh(0, 1, 1), accentCallout2: linhaCh(0, 1, 2), accentCallout3: linhaCh(0, 1, 3),
  borderCallout1: linhaCh(1, 0, 1), borderCallout2: linhaCh(1, 0, 2), borderCallout3: linhaCh(1, 0, 3), accentBorderCallout1: linhaCh(1, 1, 1), accentBorderCallout2: linhaCh(1, 1, 2), accentBorderCallout3: linhaCh(1, 1, 3),
  actionButtonBlank: caixaAcao('blank'), actionButtonHome: caixaAcao('home'), actionButtonForwardNext: caixaAcao('next'), actionButtonBackPrevious: caixaAcao('prev'), actionButtonEnd: caixaAcao('end'), actionButtonBeginning: caixaAcao('begin'), actionButtonHelp: caixaAcao('x'), actionButtonInformation: caixaAcao('x'), actionButtonReturn: caixaAcao('prev'), actionButtonDocument: caixaAcao('x'), actionButtonSound: caixaAcao('x'), actionButtonMovie: caixaAcao('next'),
  straightConnector1: (g) => [{ d: lin(0, 0, g.w, g.h), f: 'none' }],
  lineInv: (g) => [{ d: lin(0, g.h, g.w, 0), f: 'none' }],
  bentConnector2: (g) => [{ d: lin(0, 0, g.w, 0, g.w, g.h), f: 'none' }],
  bentConnector3: (g) => { const x = (g.w * g.a(1, 50000)) / 1e5; return [{ d: lin(0, 0, x, 0, x, g.h, g.w, g.h), f: 'none' }]; },
  bentConnector4: (g) => { const x = (g.w * g.a(1, 50000)) / 1e5, y = (g.h * g.a(2, 50000)) / 1e5; return [{ d: lin(0, 0, x, 0, x, y, g.w, y, g.w, g.h), f: 'none' }]; },
  bentConnector5: (g) => { const x = (g.w * g.a(1, 50000)) / 1e5, y = (g.h * g.a(2, 50000)) / 1e5, z = (g.w * g.a(3, 50000)) / 1e5; return [{ d: lin(0, 0, x, 0, x, y, z, y, z, g.h, g.w, g.h), f: 'none' }]; },
  curvedConnector2: (g) => [{ d: `${cam().M(0, 0).C(g.hc, 0, g.w, g.vc, g.w, g.h)}`, f: 'none' }],
  curvedConnector3: (g) => { const x = (g.w * g.a(1, 50000)) / 1e5; return [{ d: `${cam().M(0, 0).C(x / 2, 0, x, g.h / 4, x, g.vc, x, g.h * 0.75, (g.w + x) / 2, g.h, g.w, g.h)}`, f: 'none' }]; },
  curvedConnector4: (g) => { const x = (g.w * g.a(1, 50000)) / 1e5, y = (g.h * g.a(2, 50000)) / 1e5, m = (g.w + x) / 2; return [{ d: `${cam().M(0, 0).C(x / 2, 0, x, y / 4, x, y / 2, x, y * 0.75, (x + m) / 2, y, m, y, (m + g.w) / 2, y, g.w, (g.h + y) / 2, g.w, g.h)}`, f: 'none' }]; },
  curvedConnector5: (g) => { const x = (g.w * g.a(1, 50000)) / 1e5, y = (g.h * g.a(2, 50000)) / 1e5, z = (g.w * g.a(3, 50000)) / 1e5, m = (x + z) / 2, q = (y + g.h) / 2; return [{ d: `${cam().M(0, 0).C(x / 2, 0, x, y / 4, x, y / 2, x, y, x, y, m, y, z, y, z, y, z, q, z, g.h, z, g.h, (z + g.w) / 2, g.h, g.w, g.h, g.w, g.h, g.w, g.h)}`, f: 'none' }]; },
};
const novaG = (w, hh, adj) => ({ w, h: hh, ss: Math.max(0.01, Math.min(w, hh)), hc: w / 2, vc: hh / 2, adj, a: (n, v) => Number(adj?.[`adj${n}`] ?? (n === 1 ? adj?.adj : undefined) ?? v) });
export const temForma = (n) => n in GEO;
/** Caminhos e área de texto de uma forma no tamanho pedido: { p: [{ d, f, s }], r: [esq, topo, dir, base] }. */
export function geometria(el) {
  const w = Math.max(0, el.w), hh = Math.max(0, el.h);
  if (el.path) {
    const kx = w / (el.path.w || 1), ky = hh / (el.path.h || 1), igual = Math.abs(kx - 1) < 1e-4 && Math.abs(ky - 1) < 1e-4, r = el.path.r;
    return { p: el.path.p.map((q) => ({ ...q, d: igual ? q.d : mapear(q.d, (x, y) => [x * kx, y * ky]) })), r: r ? [r[0] * w, r[1] * hh, r[2] * w, r[3] * hh] : [0, 0, w, hh] };
  }
  const [p, r] = (GEO[el.shape] || GEO.rect)(novaG(w || 0.01, hh || 0.01, el.adj));
  return { p: [p].flat().map((q) => (typeof q === 'string' ? { d: q } : q)), r: r || [0, 0, w, hh] };
}

/** Área de texto de uma forma, espelhada junto com ela. */
export function areaTexto(el) {
  if (!el.ox || el.st?.livre) return undefined;
  const [l, t, r, b] = geometria(el).r; return [el.fh ? el.w - r : l, el.fv ? el.h - b : t, el.fh ? el.w - l : r, el.fv ? el.h - t : b];
}

// ================================================================== fontes
const SANS = "'Helvetica Neue',Helvetica,Arial,sans-serif", GEOM = "'Avenir Next',Avenir,Futura,sans-serif";
const SUBST = [ // fontes do Office e da web → a mais parecida que existe no Mac e no iPhone
  [/^(calibri|carlito|candara|corbel)/, 'Calibri,Carlito,sans-serif'], [/^(cambria|caladea)/, 'Cambria,Caladea,serif'],
  [/^(arial black|.* black$|.* heavy$)/, "'Arial Black','Avenir Next','Helvetica Neue',sans-serif"],
  [/^(impact|anton|bebas|oswald|league gothic|fjalla|haettenschweiler|teko)/, "Impact,'DIN Condensed','Avenir Next Condensed',sans-serif"],
  [/(narrow|condensed)/, "'Arial Narrow','Avenir Next Condensed','Helvetica Neue',sans-serif"],
  [/^(arial|helvetica|liberation sans|arimo)/, 'Arial,Helvetica,sans-serif'], [/^(segoe ui|selawik|sf pro|san francisco|system-ui|-apple-system)/, "-apple-system,system-ui,'Helvetica Neue',sans-serif"],
  [/^(verdana|dejavu sans$|lucida sans)/, 'Verdana,Geneva,sans-serif'], [/^tahoma/, 'Tahoma,Geneva,Verdana,sans-serif'], [/^(trebuchet|fira sans)/, "'Trebuchet MS',sans-serif"],
  [/^gill sans/, "'Gill Sans',Calibri,sans-serif"], [/^(tw cen|futura|josefin sans|jost)/, 'Futura,sans-serif'],
  [/^(century gothic|montserrat|poppins|gotham|proxima|raleway|nunito|quicksand|comfortaa|league spartan|urbanist|outfit|manrope|plus jakarta|figtree|sora|lexend|dm sans|red hat|avenir|hussar|varela|mulish|avant garde|questrial|didact|kumbh|be vietnam|epilogue|glacial|canva sans|tt |garet|now$|telegraf)/, GEOM],
  [/(\bmono\b|monospace|consolas|courier|console|menlo|monaco|fira code|source code|cascadia|typewriter)/, "Menlo,Consolas,'Courier New',monospace"],
  [/^(times|liberation serif|tinos|stix)/, "'Times New Roman',Times,serif"], [/^(garamond|eb garamond|cormorant|goudy|perpetua|centaur|baskerville|libre baskerville)/, 'Baskerville,Garamond,Palatino,serif'],
  [/^(book antiqua|palatino)/, 'Palatino,serif'], [/^(bodoni|didot|playfair|abril|dm serif|bauer|prata|yeseva)/, "Didot,'Bodoni 72',Georgia,serif"], [/^(rockwell|roboto slab|arvo|zilla|josefin slab|bitter|alfa slab)/, 'Rockwell,Georgia,serif'],
  [/(georgia|merriweather|constantia|lora|serif(?! display)|crimson|charter|century|bookman|spectral|cardo|vollkorn|gelasio|literata|newsreader)/, 'Georgia,serif'],
  [/(comic|segoe print|ink free|caveat|patrick hand|kalam|indie flower|shadows into|bradley|chalk|handlee|gochi)/, "'Comic Sans MS','Chalkboard SE','Bradley Hand',cursive"],
  [/(script|pacifico|vibes|lobster|satisfy|corsiva|vivaldi|handwriting|kunstler|parisienne|sacramento|allura|calligraphy|brittany)/, "'Snell Roundhand','Savoye LET',cursive"],
  [/^papyrus/, 'Papyrus,fantasy'], [/^copperplate/, 'Copperplate,serif'], [/^optima/, 'Optima,sans-serif'],
];
// altura da linha simples (ascendente + descendente + entrelinha), em relação ao tamanho da letra
const LINHA = { calibri: 1.2207, 'calibri light': 1.2207, candara: 1.2207, corbel: 1.2207, constantia: 1.2207, cambria: 1.1724, arial: 1.1499, helvetica: 1.1499, 'arial narrow': 1.1494, 'arial black': 1.4102, 'times new roman': 1.1499, georgia: 1.1362, verdana: 1.2153, tahoma: 1.207, 'trebuchet ms': 1.1611, 'segoe ui': 1.3301, 'courier new': 1.1328, consolas: 1.1709, 'comic sans ms': 1.3936, impact: 1.2197, 'century gothic': 1.1797, 'franklin gothic book': 1.1328, 'franklin gothic medium': 1.1328, 'palatino linotype': 1.349, rockwell: 1.1733, garamond: 1.1245, 'tw cen mt': 1.0894, 'century schoolbook': 1.2007, aptos: 1.2207, 'aptos display': 1.2207, 'aptos narrow': 1.2207, roboto: 1.1719, 'open sans': 1.3618, lato: 1.2, montserrat: 1.219, poppins: 1.5, raleway: 1.174, oswald: 1.482, merriweather: 1.257, 'playfair display': 1.333, 'source sans pro': 1.257, 'source sans 3': 1.257, nunito: 1.364, inter: 1.2102, 'noto sans': 1.362, ubuntu: 1.149, 'dm sans': 1.302, quicksand: 1.25, 'work sans': 1.173, 'helvetica neue': 1.193 };
const limpaFonte = (n) => String(n || '').replace(/["'<>;{}\\&]/g, '').trim().slice(0, 60);
/** Pilha CSS para uma fonte do arquivo: ela mesma, se existir no aparelho, e depois a mais parecida. */
export function pilha(nome, familia = 0) {
  const n = limpaFonte(nome); if (!n) return SANS;
  const s = SUBST.find(([re]) => re.test(n.toLowerCase()))?.[1] || ({ 1: 'Georgia,serif', 3: "Menlo,'Courier New',monospace", 4: "'Snell Roundhand',cursive" }[familia >> 4] || SANS);
  const q = /^[a-z][\w-]*$/i.test(n) ? n : `'${n}'`;
  return s.split(',').some((x) => x.replace(/'/g, '').toLowerCase() === n.toLowerCase()) && s.toLowerCase().startsWith(q.toLowerCase()) ? s : `${q},${s}`;
}
export const nomeFonte = (css) => { const n = String(css || '').split(',')[0].replace(/["']/g, '').trim(); return /^(-apple-system|system-ui|BlinkMacSystemFont|ui-)/i.test(n) ? 'Helvetica Neue' : n; };
let tela = null;
const largura = (familia) => { tela ||= document.createElement('canvas').getContext('2d'); tela.font = `72px ${familia}`; return tela.measureText('mmMwWLli10Oç@').width; };
const temCache = new Map(), linhaCache = new Map();
/** A fonte existe neste aparelho (instalada ou embutida)? */
export function temFonte(nome) {
  if (/^(calibri|carlito|cambria|caladea)/i.test(nome)) return true; // vêm com o Cais
  if (!temCache.has(nome)) temCache.set(nome, ['monospace', 'serif'].some((g) => Math.abs(largura(`'${nome}',${g}`) - largura(g)) > 0.5));
  return temCache.get(nome);
}
export function fatorLinha(css) {
  const n = nomeFonte(css).toLowerCase();
  if (LINHA[n]) return LINHA[n];
  if (!linhaCache.has(css)) {
    const d = h('div', { style: { position: 'absolute', visibility: 'hidden', font: `100px ${css}`, lineHeight: 'normal', whiteSpace: 'nowrap' } }, 'Hg');
    document.body.append(d); linhaCache.set(css, pin(0.9, d.offsetHeight / 100, 2.2)); d.remove();
  }
  return linhaCache.get(css);
}
const pesoFonte = (f) => (/bold|black|heavy/i.test(f.nome) ? '100 900' : f.b ? '700' : '400');
/** As fontes embutidas em CSS, para o quadro de impressão. */
export const fontesCSS = (lista) => (lista || []).filter((f) => MIDIA.get(f.m)?.fonte).map((f) => `@font-face{font-family:'${f.nome}';font-weight:${pesoFonte(f)};font-style:${f.i ? 'italic' : 'normal'};src:url('${MIDIA.get(f.m).fonte}')}`).join('');
/** Fontes embutidas (.fntdata é um EOT): carrega as que não estão comprimidas. */
export async function carregarFontes(lista) {
  for (const f of lista || []) {
    const m = MIDIA.get(f.m); if (!m || m.carregada) continue;
    m.carregada = true;
    try {
      const b = await m.blob.arrayBuffer(), v = new DataView(b), tam = v.getUint32(4, true), bandeiras = v.getUint32(12, true);
      if (bandeiras & 4) continue;
      const dados = new Uint8Array(b.slice(v.getUint32(0, true) - tam, v.getUint32(0, true)));
      if (bandeiras & 0x10000000) dados.forEach((x, i) => { dados[i] = x ^ 0x50; });
      const face = new FontFace(f.nome, dados.buffer, { weight: pesoFonte(f), style: f.i ? 'italic' : 'normal' });
      await face.load(); document.fonts.add(face); m.fonte = URL.createObjectURL(new Blob([dados])); temCache.delete(f.nome); linhaCache.clear();
    } catch { /* fonte inválida: fica a substituta */ }
  }
}

// ================================================================== mídia (fora do JSON do deck, para desfazer e miniaturas ficarem leves)
export const MIDIA = new Map(); // id → { blob, url, mini, w, h, original }
const VAZIO = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export const midiaDe = (src) => (typeof src === 'string' && src.startsWith('m:') ? MIDIA.get(src.slice(2)) : null);
export const urlDe = (src, mini) => { if (!String(src || '').startsWith('m:')) return src || VAZIO; const m = midiaDe(src); return (mini && m?.mini) || m?.url || VAZIO; };
export function novaMidia(blob, extra = {}, id = uid() + uid().slice(0, 3)) { MIDIA.set(id, { blob, url: blob ? URL.createObjectURL(blob) : '', ...extra }); return `m:${id}`; }
const semImagem = (rotulo) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100" preserveAspectRatio="none"><rect x=".5" y=".5" width="159" height="99" fill="#8e8e93" fill-opacity=".12" stroke="#8e8e93" stroke-opacity=".5"/><text x="80" y="54" font-family="Helvetica" font-size="10" fill="#8e8e93" text-anchor="middle">${rotulo}</text></svg>`)}`;
async function abrirImagem(blob, opc) {
  if (!/svg/.test(blob.type)) try { return await createImageBitmap(blob, opc); } catch { try { return await createImageBitmap(blob); } catch { /* tenta pelo <img> */ } }
  const url = URL.createObjectURL(blob);
  try { const i = new Image(); i.src = url; await i.decode(); return i; } finally { setTimeout(() => URL.revokeObjectURL(url), 2000); }
}
const desenha = (im, w, hh) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); const g = c.getContext('2d', { willReadFrequently: false }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, c.width, c.height); return c; };
const paraBlob = (c, tipo, q) => new Promise((ok) => { c.toBlob(ok, tipo, q); });
const opaca = (im) => { const c = desenha(im, 48, 48), d = c.getContext('2d').getImageData(0, 0, 48, 48).data; for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return false; return true; };
/** Reduz imagens muito grandes (e fotos gravadas em PNG) e cria a miniatura. `alvo`: maior lado que aparece na tela, em px. */
export async function prepararImagem(m, alvo = 1600) {
  const blob = m.blob, png = /png|webp|gif|avif/.test(blob.type);
  if (/svg/.test(blob.type)) { const i = await abrirImagem(blob); m.w = i.naturalWidth || 300; m.h = i.naturalHeight || 150; return; }
  const im = await abrirImagem(blob); m.w = im.width || im.naturalWidth; m.h = im.height || im.naturalHeight;
  const maior = Math.max(m.w, m.h), lim = pin(640, alvo, 2400), k = Math.min(1, lim / maior), semAlfa = png ? opaca(im) : true;
  const foto = /png/.test(blob.type) && blob.size > 350_000 && blob.size / (m.w * m.h) > 0.75;
  if ((k < 0.85 || foto) && !/gif/.test(blob.type)) {
    const c = desenha(im, m.w * k, m.h * k), novo = await paraBlob(c, semAlfa ? 'image/jpeg' : 'image/webp', 0.9);
    if (novo && novo.size < blob.size * 0.9) { m.blob = novo; m.url = trocaURL(m, 'url', novo); }
  }
  if (maior > 400) { const q = 280 / maior, b = await paraBlob(desenha(im, m.w * q, m.h * q), semAlfa ? 'image/jpeg' : 'image/png', 0.8); if (b) m.mini = URL.createObjectURL(b); }
  im.close?.();
}
const trocaURL = (m, k, blob) => { if (m[k]) { const velha = m[k]; setTimeout(() => URL.revokeObjectURL(velha), 5000); } return URL.createObjectURL(blob); };
/** Troca, na tela, as imagens que acabaram de ficar prontas. */
export function mostrarMidia(id) {
  document.querySelectorAll(`[data-m="${id}"]`).forEach((e) => {
    const u = urlDe(`m:${id}`, e.closest('.ap-mini'));
    if (e.tagName === 'IMG') e.src = u; else if (e.tagName === 'image') e.setAttribute('href', u); else e.style.backgroundImage = `url("${u}")`;
  });
}
export const dataURLparaBlob = async (u) => (await fetch(u)).blob();

// ================================================================== texto: CSS e HTML de uma caixa
/** Cores que acompanham o tema: 'accent', 'accent1f' (com transparência) e 'sobre' (texto legível em cima do destaque). */
export function corDe(c, t) {
  if (c === 'sobre') { const [r, g, b] = deHex(t.accent); return 0.299 * r + 0.587 * g + 0.114 * b > 0.6 ? '#1d1d1f' : '#ffffff'; }
  return /^accent([0-9a-f]{2})?$/.test(c || '') ? t.accent + c.slice(6) : c;
}
const JUST = { top: 'flex-start', middle: 'center', bottom: 'flex-end' };
export function textStyle(el, t) {
  const s = el.st || {}, titulo = el.role === 'title';
  return `font-family:${s.font || (titulo ? t.tfont : t.font)};font-size:${s.size || 28}px;color:${corDe(s.color, t) || (titulo ? t.title : t.text)};text-align:${s.align || 'left'};${s.lh ? `line-height:${s.lh};` : ''}${s.bold ? 'font-weight:700;' : ''}${s.italic ? 'font-style:italic;' : ''}${s.underline ? 'text-decoration:underline;' : ''}${s.opacity != null ? `opacity:${s.opacity};` : ''}${s.tab ? `tab-size:${s.tab}px;-moz-tab-size:${s.tab}px;` : ''}${s.sombra ? `text-shadow:${s.sombra};` : ''}justify-content:${JUST[s.valign || 'top']}`;
}
/** Caixa de texto de um elemento. `r` é a área de texto da forma (esq, topo, dir, base). */
export function textoHTML(el, t, r = [0, 0, el.w, el.h]) {
  const s = el.st || {}, i = s.ins || [0, 0, 0, 0], l = r[0] + i[0], tp = r[1] + i[1], w = Math.max(1, r[2] - i[2] - l), hh = Math.max(1, r[3] - i[3] - tp), giro = (s.vert === '90' ? 90 : s.vert === '270' ? -90 : 0) + (s.rot || 0) + (el.fv ? 180 : 0); // virar na vertical deixa o texto de ponta-cabeça, como no PowerPoint
  const deitado = s.vert === '90' || s.vert === '270', W = deitado ? hh : w, H = deitado ? w : hh;
  const pos = s.ox ? `left:${f2(l + (w - W) / 2)}px;top:${f2(tp + (hh - H) / 2)}px;width:${f2(W)}px;height:${f2(H)}px;right:auto;bottom:auto;${giro ? `transform:rotate(${giro}deg);` : ''}` : '';
  const dentro = `${s.wrap === false || s.meio ? `width:max-content;${s.meio ? 'max-width:100%;align-self:center' : `min-width:100%;white-space:pre;align-self:${{ center: 'center', right: 'flex-end' }[s.align] || 'flex-start'}`};` : ''}${s.col ? `height:100%;column-count:${s.col[0]};column-gap:${s.col[1]}px;column-fill:auto;` : ''}${s.esp ? `letter-spacing:${s.esp}em;` : ''}${s.vert === 'pilha' ? `writing-mode:vertical-lr;text-orientation:upright;height:100%;width:auto;align-self:${{ middle: 'center', bottom: 'flex-end' }[s.valign] || 'flex-start'};` : ''}`;
  return `<div class="ap-text${s.ox ? ' ox' : ''}" style="${pos}${textStyle(el, t).replace(/"/g, "'")}"><div class="ap-tc"${dentro ? ` style="${dentro}"` : ''}>${el.html || ''}</div></div>`;
}
const ROM = [['m', 1000], ['cm', 900], ['d', 500], ['cd', 400], ['c', 100], ['xc', 90], ['l', 50], ['xl', 40], ['x', 10], ['ix', 9], ['v', 5], ['iv', 4], ['i', 1]];
function marcaNum(tipo, n) {
  const [, base = 'arabic', caixa = '', fim = ''] = /^(arabic|alpha|roman|circleNum)(Lc|Uc)?(ParenBoth|ParenR|Period|Plain|.*)$/.exec(tipo) || [];
  let s = String(n);
  if (base === 'alpha') { s = ''; for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(97 + ((k - 1) % 26)) + s; } else if (base === 'roman') { s = ''; let k = n; for (const [r, v] of ROM) while (k >= v) { s += r; k -= v; } } else if (base === 'circleNum') return n <= 20 ? String.fromCharCode(0x245f + n) : s;
  if (caixa === 'Uc') s = s.toUpperCase();
  return fim === 'ParenBoth' ? `(${s})` : fim === 'ParenR' ? `${s})` : fim === 'Plain' ? s : `${s}.`;
}
/** Recalcula os números das listas numeradas (parágrafos com data-n) dentro de um elemento. */
export function numerar(raiz) {
  const cont = [];
  for (const p of raiz.children) {
    const l = Number(p.dataset.l || 0), tipo = p.dataset.n;
    cont.length = Math.min(cont.length, l + 1);
    if (!tipo) { if (p.textContent.trim()) cont.length = Math.min(cont.length, l); continue; }
    if (!p.textContent.trim()) continue;
    cont[l] = cont[l]?.t === tipo ? { t: tipo, n: cont[l].n + 1 } : { t: tipo, n: Number(p.dataset.i || 1) };
    p.style.setProperty('--b', `'${marcaNum(tipo, cont[l].n)}'`);
  }
}

// ================================================================== XML e cores
const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const e1 = (n, nome) => { for (let c = n?.firstElementChild; c; c = c.nextElementSibling) if (c.localName === nome) return c; return null; };
const es = (n, nome) => [...(n?.children || [])].filter((c) => !nome || c.localName === nome);
const ec = (n, ...nomes) => nomes.reduce((a, b) => e1(a, b), n);
const prof = (n, nome) => n?.getElementsByTagNameNS('*', nome)[0] || null;
const A = (n, a) => n?.getAttribute(a) ?? null;
const N = (n, a, d = 0) => { const v = A(n, a); return v == null || v === '' || Number.isNaN(Number(v)) ? d : Number(v); };
const sim = (v) => v === '1' || v === 'true' || v === 'on';
const pct = (v, d = 0) => (v == null ? d : String(v).endsWith('%') ? parseFloat(v) / 100 : Number(v) / 1e5);
const rid = (n, a) => n?.getAttributeNS(R_NS, a) || A(n, `r:${a}`) || [...(n?.attributes || [])].find((x) => x.localName === a && /relationships/.test(x.namespaceURI || ''))?.value || null;
/** Filhos, com mc:AlternateContent já resolvido (a alternativa simples primeiro). */
const filhos = (n) => es(n).flatMap((c) => { if (c.localName !== 'AlternateContent') return [c]; const f = es(e1(c, 'Fallback')); return f.length ? f : es(e1(c, 'Choice')); });

const lin01 = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const sr01 = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const rgbHsl = ([r, g, b]) => { const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2; if (!d) return [0, 0, l]; return [((M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) / 6, d / (1 - Math.abs(2 * l - 1)), l]; };
const hslRgb = ([hh, s, l]) => { const f = (n) => { const k = (n + hh * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)]; };
const hx = (v) => Math.round(pin(0, v, 1) * 255).toString(16).padStart(2, '0');
const paraHex = (c) => `#${hx(c[0])}${hx(c[1])}${hx(c[2])}${c[3] < 0.998 ? hx(c[3]) : ''}`;
const deHex = (s) => (/^#[0-9a-f]{6}/i.test(s || '') ? [1, 3, 5, 7].map((i) => (i === 7 && s.length < 9 ? 1 : parseInt(s.slice(i, i + 2), 16) / 255)) : [0, 0, 0, 1]);
const nomeada = (n) => { tela ||= document.createElement('canvas').getContext('2d'); tela.fillStyle = '#000000'; tela.fillStyle = n.replace(/^dk/, 'dark').replace(/^lt/, 'light').replace(/^med/, 'medium'); return deHex(tela.fillStyle); };
const E_COR = /^(srgbClr|schemeClr|sysClr|prstClr|hslClr|scrgbClr)$/;
/** Cor de um nó (ou do primeiro filho de cor), com os ajustes de brilho, tom e transparência. `ph` é a cor do phClr. */
function cor(n, cx, ph) {
  if (n && !E_COR.test(n.localName)) n = es(n).find((c) => E_COR.test(c.localName));
  if (!n) return null;
  const v = A(n, 'val');
  let c = { srgbClr: () => deHex(`#${v}`), sysClr: () => deHex(`#${A(n, 'lastClr') || (/^window$/i.test(v) ? 'ffffff' : '000000')}`), prstClr: () => nomeada(v || 'black'), schemeClr: () => deHex(v === 'phClr' ? ph : cx.tema.cores[cx.mapa[v] || v]),
    hslClr: () => [...hslRgb([N(n, 'hue') / 21600000, pct(A(n, 'sat')), pct(A(n, 'lum'))]), 1], scrgbClr: () => [...['r', 'g', 'b'].map((k) => sr01(pct(A(n, k)))), 1] }[n.localName]();
  for (const t of n.children) {
    const x = pct(A(t, 'val')), nome = t.localName, [, canal, op] = /^(lum|sat|hue|alpha)(Mod|Off)?$/.exec(nome) || [];
    if (canal === 'alpha') c[3] = pin(0, op === 'Mod' ? c[3] * x : op === 'Off' ? c[3] + x : x, 1);
    else if (canal) { const q = rgbHsl(c), i = { hue: 0, sat: 1, lum: 2 }[canal], y = canal === 'hue' && op !== 'Mod' ? N(t, 'val') / 21600000 : x; q[i] = op === 'Mod' ? q[i] * y : op === 'Off' ? q[i] + y : y; q[0] = ((q[0] % 1) + 1) % 1; c = [...hslRgb([q[0], pin(0, q[1], 1), pin(0, q[2], 1)]), c[3]]; }
    else if (nome === 'tint') c = [...c.slice(0, 3).map((k) => sr01(lin01(k) * x + 1 - x)), c[3]];
    else if (nome === 'shade') c = [...c.slice(0, 3).map((k) => sr01(lin01(k) * x)), c[3]];
    else if (nome === 'inv') c = [1 - c[0], 1 - c[1], 1 - c[2], c[3]];
    else if (nome === 'comp') { const q = rgbHsl(c); c = [...hslRgb([(q[0] + 0.5) % 1, q[1], q[2]]), c[3]]; }
    else if (nome === 'gray') { const y = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; c = [y, y, y, c[3]]; }
  }
  return paraHex(c);
}
const cortes = (n) => ['l', 't', 'r', 'b'].map((a) => pct(A(n, a)));
function degrade(n, cx, ph) {
  const s = es(e1(n, 'gsLst'), 'gs').map((g) => [f4(pct(A(g, 'pos'))), cor(g, cx, ph) || '#000000']).sort((a, b) => a[0] - b[0]), l = e1(n, 'lin'), p = e1(n, 'path');
  if (s.length < 2) return s[0]?.[1] || null;
  if (p) return { g: 'rad', forma: A(p, 'path') || 'circle', to: cortes(e1(p, 'fillToRect')), s };
  return { g: 'lin', ang: N(l, 'ang') / 60000, ...(sim(A(l, 'scaled')) ? { sc: 1 } : {}), ...(A(n, 'rotWithShape') === '0' ? { fixo: 1 } : {}), s };
}
/** Imagem de um blipFill: { img, c: posição da imagem inteira em frações da caixa, op, filtro, tile }. */
function imagemDe(n, cx) {
  const b = e1(n, 'blip'), r = cx.rels[rid(b, 'embed') || rid(b, 'link')];
  if (!r) return null;
  const o = { img: cx.midia(r) }, [sl, st, sr, sb] = cortes(e1(n, 'srcRect')), [fl, ft, fr, fb] = cortes(ec(n, 'stretch', 'fillRect')), t = e1(n, 'tile');
  const w = (1 - fl - fr) / Math.max(0.0005, 1 - sl - sr), hh = (1 - ft - fb) / Math.max(0.0005, 1 - st - sb), c = { x: fl - sl * w, y: ft - st * hh, w, h: hh };
  if (Math.abs(c.x) + Math.abs(c.y) + Math.abs(c.w - 1) + Math.abs(c.h - 1) > 0.002) o.c = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, Math.round(v * 1e5) / 1e5]));
  if (t) o.tile = { x: f2(N(t, 'tx') * cx.k), y: f2(N(t, 'ty') * cx.k), sx: pct(A(t, 'sx'), 1), sy: pct(A(t, 'sy'), 1), k: f4(9525 * cx.k), f: A(t, 'flip') || 'none' };
  const filtro = [];
  for (const x of es(b)) {
    if (x.localName === 'alphaModFix' && pct(A(x, 'amt'), 1) < 0.995) o.op = f2(pct(A(x, 'amt'), 1));
    else if (x.localName === 'lum') filtro.push(`brightness(${f2(1 + pct(A(x, 'bright')))}) contrast(${f2(1 + pct(A(x, 'contrast')))})`);
    else if (/^(grayscl|duotone|biLevel)$/.test(x.localName)) filtro.push('grayscale(1)');
  }
  if (filtro.length) o.filtro = filtro.join(' ');
  return o;
}
function umPreench(c, cx, ph) {
  return { noFill: () => null, solidFill: () => cor(c, cx, ph), gradFill: () => degrade(c, cx, ph), blipFill: () => imagemDe(c, cx), grpFill: () => cx.fillGrupo,
    pattFill: () => ({ pat: A(c, 'prst') || 'pct50', a: cor(e1(c, 'fgClr'), cx, ph) || '#000000', b: cor(e1(c, 'bgClr'), cx, ph) || '#ffffff' }) }[c.localName]?.();
}
/** Preenchimento dito dentro de n: undefined (não diz), null (nenhum), '#cor' ou objeto (degradê, imagem, hachura). */
const preench = (n, cx, ph) => { for (const c of es(n)) if (/Fill$/.test(c.localName)) return umPreench(c, cx, ph); return undefined; };
function linha(ln, cx, base, ph) {
  if (!ln) return base || null;
  const o = { w: 9525 * cx.k, ...base }, f = preench(ln, cx, ph), d = A(e1(ln, 'prstDash'), 'val');
  if (f !== undefined) o.c = f?.pat ? f.a : f?.img ? null : f;
  if (A(ln, 'w') != null) o.w = N(ln, 'w') * cx.k;
  if (d) o.d = d; else if (e1(ln, 'custDash')) o.d = 'dash';
  if (A(ln, 'cap')) o.cap = A(ln, 'cap');
  if (A(ln, 'cmpd') && A(ln, 'cmpd') !== 'sng') o.cmpd = A(ln, 'cmpd');
  for (const j of ['round', 'bevel', 'miter']) if (e1(ln, j)) o.j = j;
  for (const [k, q] of [['ini', 'headEnd'], ['fim', 'tailEnd']]) { const p = e1(ln, q), t = A(p, 'type'); if (p) o[k] = t && t !== 'none' ? [t, A(p, 'w') || 'med', A(p, 'len') || 'med', f2(2 * cx.pt)] : null; }
  return o;
}
const aplicaLinha = (el, l) => {
  if (!l?.c || !(l.w >= 0)) return;
  el.stroke = l.c; el.sw = f2(Math.max(l.w, 0.35));
  if (l.d && l.d !== 'solid') el.dash = l.d;
  if (l.cap && l.cap !== 'flat') el.cap = l.cap;
  if (l.j && l.j !== 'round') el.join = l.j;
  if (l.ini) el.ini = l.ini; if (l.fim) el.fim = l.fim;
};
/** Sombra externa ou brilho: { x, y, b: desfoque, c, f: não gira com a forma }. */
function sombraDe(n, cx, ph) {
  const l = e1(n, 'effectLst'); if (!l) return undefined;
  const s = e1(l, 'outerShdw'), g = e1(l, 'glow');
  if (s) { const d = N(s, 'dist') * cx.k, a = (N(s, 'dir') / 60000) * RAD; return { x: f2(d * Math.cos(a)), y: f2(d * Math.sin(a)), b: f2(N(s, 'blurRad') * cx.k), c: cor(s, cx, ph) || '#00000066', ...(A(s, 'rotWithShape') === '0' ? { f: 1 } : {}) }; }
  return g ? { x: 0, y: 0, b: f2(N(g, 'rad') * cx.k), c: cor(g, cx, ph) || '#00000066' } : null;
}

// ================================================================== texto do arquivo
const WING = { 0x21: '✏', 0x22: '✂', 0x28: '☎', 0x2a: '✉', 0x36: '⌛', 0x46: '☞', 0x4a: '☺', 0x4c: '☹', 0x51: '✈', 0x52: '☼', 0x6c: '●', 0x6d: '❍', 0x6e: '■', 0x6f: '□', 0x70: '❐', 0x71: '❑', 0x72: '❒', 0x73: '⬧', 0x74: '⧫', 0x75: '◆', 0x76: '❖', 0x77: '⬥', 0x78: '⌧', 0x9e: '·', 0x9f: '•', 0xa1: '○', 0xa2: '⭕', 0xa4: '◉', 0xa7: '▪', 0xa8: '◻', 0xaa: '✦', 0xab: '★', 0xb5: '✪', 0xd8: '➢', 0xdf: '←', 0xe0: '→', 0xe1: '↑', 0xe2: '↓', 0xe8: '➔', 0xef: '⇦', 0xf0: '⇨', 0xfb: '✗', 0xfc: '✓', 0xfd: '☒', 0xfe: '☑' };
const WING2 = { 0x4f: '✗', 0x50: '✓', 0x51: '☒', 0x52: '☑', 0x54: '☒', 0x96: '●', 0x97: '●', 0x98: '●', 0x99: '○', 0x9f: '▪', 0xa0: '■', 0xa1: '■', 0xa2: '■', 0xa3: '□' };
const WEB = { 0x34: '▶', 0x61: '✔', 0x67: '■', 0x6e: '●', 0x72: '✘', 0x77: '▲' };
const GREGO = 'αβχδεφγηιϕκλμνοπθρστυϖωξψζ';
/** Letras de fontes de símbolos (Wingdings, Symbol…) viram os sinais equivalentes, que existem em qualquer aparelho. */
function simbolo(t, fonte) {
  const f = String(fonte || '').toLowerCase();
  if (!/^(wingdings|webdings|symbol$)/.test(f)) return null;
  return [...t].map((ch) => {
    const c = ch.codePointAt(0), k = c >= 0xf000 && c <= 0xf0ff ? c - 0xf000 : c;
    if (f === 'symbol') return { 0xb7: '•', 0xae: '→', 0xac: '←', 0xde: '⇒', 0xb0: '°', 0xb1: '±', 0xb3: '≥', 0xa3: '≤', 0xb4: '×', 0xb9: '≠', 0xa5: '∞', 0xd6: '√', 0xe5: '∑' }[k] || (k >= 97 && k < 123 ? GREGO[k - 97] : k >= 65 && k < 91 ? GREGO[k - 65].toUpperCase() : ch);
    if (f === 'wingdings 3') return { 0x70: '▲', 0x71: '▼', 0x74: '◀', 0x75: '▶', 0x7d: '▶', 0x7c: '◀' }[k] || '▸';
    if (f === 'wingdings' && k >= 0x80 && k <= 0x95) return k <= 0x8a ? '⓪①②③④⑤⑥⑦⑧⑨⑩'[k - 0x80] : '⓿❶❷❸❹❺❻❼❽❾❿'[k - 0x8b];
    return (f === 'wingdings 2' ? WING2 : f === 'webdings' ? WEB : WING)[k] || (k < 33 ? ch : '•');
  }).join('');
}
function lerP(n, o, cx) {
  if (!n) return o;
  for (const a of ['algn', 'rtl']) if (A(n, a) != null) o[a] = A(n, a);
  for (const a of ['marL', 'marR', 'indent', 'defTabSz']) if (A(n, a) != null) o[a] = N(n, a);
  for (const c of n.children) {
    const q = c.firstElementChild;
    switch (c.localName) {
      case 'lnSpc': case 'spcBef': case 'spcAft': if (q) o[c.localName] = q.localName === 'spcPct' ? { p: pct(A(q, 'val'), 1) } : { v: N(q, 'val') / 100 }; break;
      case 'buNone': o.bu = null; break;
      case 'buChar': o.bu = { c: A(c, 'char') || '•' }; break;
      case 'buAutoNum': o.bu = { n: A(c, 'type') || 'arabicPeriod', i: N(c, 'startAt', 1) }; break;
      case 'buBlip': o.bu = { c: '•' }; break;
      case 'buClr': o.buClr = cor(c, cx); break;
      case 'buClrTx': o.buClr = null; break;
      case 'buSzPct': o.buSz = pct(A(c, 'val'), 1); break;
      case 'buSzPts': o.buSz = { v: N(c, 'val') / 100 }; break;
      case 'buSzTx': o.buSz = 1; break;
      case 'buFont': o.buFont = A(c, 'typeface'); break;
      case 'buFontTx': o.buFont = null; break;
      case 'tabLst': o.tabs = es(c, 'tab').map((x) => N(x, 'pos')); break;
      default:
    }
  }
  return o;
}
const fonteTema = (f, cx) => (/^\+mj/.test(f) ? cx.tema.maj : /^\+mn/.test(f) ? cx.tema.min : f);
function lerR(n, o, cx) {
  if (!n) return o;
  if (A(n, 'sz') != null) o.sz = N(n, 'sz') / 100;
  for (const a of ['b', 'i']) if (A(n, a) != null) o[a] = sim(A(n, a));
  if (A(n, 'u') != null) o.u = A(n, 'u') !== 'none';
  if (A(n, 'strike') != null) o.s = A(n, 'strike') !== 'noStrike';
  if (A(n, 'cap') != null) o.cap = A(n, 'cap');
  if (A(n, 'spc') != null) o.spc = N(n, 'spc') / 100;
  if (A(n, 'baseline') != null) o.base = pct(A(n, 'baseline'));
  for (const c of n.children) switch (c.localName) {
    case 'solidFill': o.c = cor(c, cx) || o.c; delete o.g; break;
    case 'gradFill': { const g = degrade(c, cx); if (g?.s) { o.g = g; o.c = g.s[0][1]; } else if (g) o.c = g; break; }
    case 'pattFill': o.c = cor(e1(c, 'fgClr'), cx) || o.c; break;
    case 'noFill': o.c = '#00000000'; break;
    case 'ln': { const l = linha(c, cx); o.ol = l?.c && typeof l.c === 'string' ? [f2(l.w), l.c] : null; break; }
    case 'latin': if (A(c, 'typeface')) { o.f = fonteTema(A(c, 'typeface'), cx); o.fam = N(c, 'pitchFamily'); } break;
    case 'sym': o.sym = A(c, 'typeface'); break;
    case 'highlight': o.hl = cor(c, cx); break;
    case 'effectLst': { const s = e1(c, 'outerShdw'); if (s) { const d = N(s, 'dist') * cx.k, a = (N(s, 'dir') / 60000) * RAD; o.sh = `${f2(d * Math.cos(a))}px ${f2(d * Math.sin(a))}px ${f2(N(s, 'blurRad') * cx.k)}px ${cor(s, cx) || '#00000066'}`; } else o.sh = null; break; }
    case 'hlinkClick': { const r = cx.rels[rid(c, 'id')]; if (/^(https?|mailto|tel):/i.test(r?.url || '')) { o.link = r.url; o.c = prof(c, 'hlinkClr') ? o.c : cx.tema.cores[cx.mapa.hlink || 'hlink'] || '#0000ff'; o.u = true; } break; }
    default:
  }
  return o;
}
/** Parágrafo e trecho herdados para um nível, do estilo mais geral ao mais específico. */
function nivel(fontes, l, cx) {
  const p = {}, r = {};
  for (const f of fontes) {
    if (typeof f === 'function') { f(r); continue; }
    const n = e1(f, `lvl${l + 1}pPr`); if (n) { lerP(n, p, cx); lerR(e1(n, 'defRPr'), r, cx); }
  }
  return [p, r];
}
const ALINHA = { l: 'left', ctr: 'center', r: 'right', just: 'justify', dist: 'justify', justLow: 'justify', thaiDist: 'justify' };
const cssGrad = (g) => (g.g === 'lin' ? `linear-gradient(${f2(g.ang + 90)}deg,${g.s.map(([p, c]) => `${c} ${f2(p * 100)}%`).join(',')})` : `radial-gradient(circle,${g.s.map(([p, c]) => `${c} ${f2(p * 100)}%`).join(',')})`);
const cssTrecho = (r, b) => {
  const o = [];
  if (r.sz !== b.sz) o.push(`font-size:${r.sz}px`);
  if (r.c !== b.c) o.push(`color:${r.c}`);
  if (r.f !== b.f) o.push(`font-family:${r.f}`);
  if (r.b !== b.b) o.push(`font-weight:${r.b ? 700 : 400}`);
  if (r.i !== b.i) o.push(`font-style:${r.i ? 'italic' : 'normal'}`);
  if ((r.u && !b.u) || (r.s && !b.s)) o.push(`text-decoration:${[r.u && !b.u && 'underline', r.s && !b.s && 'line-through'].filter(Boolean).join(' ')}`);
  if (r.spc) o.push(`letter-spacing:${r.spc}px`);
  if (r.cap === 'all') o.push('text-transform:uppercase'); else if (r.cap === 'small') o.push('font-variant:small-caps');
  if (r.hl) o.push(`background-color:${r.hl}`);
  if (r.sh) o.push(`text-shadow:${r.sh}`);
  if (r.ol) o.push(`-webkit-text-stroke:${r.ol[0]}px ${r.ol[1]}`);
  if (r.g) o.push(`background-image:${cssGrad(r.g)};-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent`);
  return o.join(';');
};
/**
 * Lê um txBody e devolve { html, st }: o estilo mais usado vai para `st` e cada trecho guarda só o que difere.
 * fontes: estilos de lista, do geral ao específico; corpos: bodyPr na mesma ordem.
 */
function lerTexto(tx, cx, { fontes, corpos = [], papel, vazio = false }) {
  const bp = {}; let fit = null;
  for (const b of corpos) if (b) { for (const a of b.attributes) bp[a.localName] = a.value; for (const c of b.children) if (/auto-?fit$/i.test(c.localName)) fit = c; }
  const auto = fit?.localName === 'normAutofit', esc = auto ? pct(A(fit, 'fontScale'), 1) : 1, red = auto ? pct(A(fit, 'lnSpcReduction')) : 0, pt = cx.pt, t = cx.tema, titulo = papel === 'title';
  const padC = titulo ? t.title : t.text, padF = titulo ? t.tfont : t.font;
  const norm = (r) => ({ sz: f2((r.sz || 18) * esc * pt), c: r.c || padC, f: pilha(r.f || t.min, r.fam), b: !!r.b, i: !!r.i, u: !!r.u, s: !!r.s, spc: r.spc ? f2(r.spc * esc * pt) : 0, cap: r.cap, hl: r.hl, sh: r.sh, ol: r.ol, g: r.g, base: r.base || 0, link: r.link });
  const ps = es(tx, 'p').map((p) => {
    const pPr = e1(p, 'pPr'), l = pin(0, N(pPr, 'lvl'), 8), [pp, rr] = nivel(fontes, l, cx), runs = [];
    lerP(pPr, pp, cx);
    for (const c of filhos(p)) {
      if (c.localName === 'br') { runs.push({ br: 1, r: norm(lerR(e1(c, 'rPr'), { ...rr }, cx)) }); continue; }
      if (c.localName !== 'r' && c.localName !== 'fld') continue;
      const q = lerR(e1(c, 'rPr'), { ...rr }, cx); let s = e1(c, 't')?.textContent || '';
      const sy = /[-]/.test(s) ? simbolo(s, q.sym || q.f || 'wingdings') : simbolo(s, q.f);
      if (sy != null) { s = sy; if (/^(wingd|webd|symbol)/i.test(q.f || '')) q.f = t.min; }
      const fld = c.localName === 'fld' && /^slidenum/i.test(A(c, 'type') || '') ? 'slidenum' : null;
      if (s || fld) s.split(/_x000[BD]_|\v/).forEach((parte, i) => { if (i) runs.push({ br: 1, r: norm(q) }); if (parte || fld) runs.push({ t: parte, r: norm(q), fld }); });
    }
    return { l, pp, runs, fim: norm(lerR(e1(p, 'endParaRPr'), { ...rr }, cx)) };
  });
  if (!ps.length) ps.push({ l: 0, pp: {}, runs: [], fim: norm(nivel(fontes, 0, cx)[1]) });
  const tem = ps.some((p) => p.runs.some((r) => r.fld || r.t?.trim()));
  if (!tem && !vazio) return null;
  // o estilo mais usado vira a base
  const votos = {}, base = {};
  for (const p of ps) for (const r of p.runs.length ? p.runs : [{ r: p.fim, t: tem ? '' : 'x' }]) if (r.t?.trim()) for (const k of ['sz', 'c', 'f', 'b', 'i']) { const v = (votos[k] ||= new Map()); v.set(r.r[k], (v.get(r.r[k]) || 0) + r.t.length); }
  for (const k of ['sz', 'c', 'f', 'b', 'i']) base[k] = [...(votos[k] || new Map([[ps[0]?.fim[k], 1]]))].sort((a, b) => b[1] - a[1])[0][0];
  base.u = tem && ps.every((p) => p.runs.every((r) => r.br || !r.t?.trim() || (r.r.u && !r.link))) && !ps.some((p) => p.runs.some((r) => r.r.link)); base.s = false;
  const alt = (p) => { const e = p.pp.lnSpc, f = (p.runs.find((r) => r.t?.trim()) || { r: p.fim }).r.f; return e?.v ? `${f2(e.v * pt * (auto ? Math.max(0.2, 1 - red) * esc : 1))}px` : f4(fatorLinha(f) * Math.max(0.1, (e?.p ?? 1) - red)); };
  const ref = ps.find((p) => p.runs.length) || ps[0], al = (p) => ALINHA[p.pp.algn] || (sim(p.pp.rtl) ? 'right' : 'left'), esp = (e, sz) => (e?.v ? e.v * pt * esc : e?.p ? e.p * sz * 1.2 : 0);
  const st = { ox: 1, size: base.sz, align: al(ref), valign: { ctr: 'middle', b: 'bottom' }[bp.anchor] || 'top', lh: alt(ref), ins: ['lIns', 'tIns', 'rIns', 'bIns'].map((a, i) => f2(Number(bp[a] ?? (i % 2 ? 45720 : 91440)) * cx.k)), tab: f2((ref.pp.defTabSz || 914400) * cx.k) };
  if (base.c !== padC) st.color = base.c;
  if (base.f !== padF) st.font = base.f;
  if (base.b) st.bold = true; if (base.i) st.italic = true; if (base.u) st.underline = true;
  if (bp.wrap === 'none') st.wrap = false;
  if (sim(bp.anchorCtr)) st.meio = 1;
  if (fit && !/^no/i.test(fit.localName)) st.fit = auto ? 'n' : 's';
  if (/^(vert|eaVert|mongolianVert)$/.test(bp.vert)) st.vert = '90'; else if (bp.vert === 'vert270') st.vert = '270'; else if (/^wordArtVert/.test(bp.vert || '')) st.vert = 'pilha';
  if (Number(bp.rot)) st.rot = Number(bp.rot) / 60000;
  if (Number(bp.numCol) > 1) st.col = [Number(bp.numCol), f2(Number(bp.spcCol || 0) * cx.k)];
  if (sim(bp.spcFirstLastPara)) { st.ins[1] = f2(st.ins[1] + esp(ps[0].pp.spcBef, ps[0].runs[0]?.r.sz || base.sz)); st.ins[3] = f2(st.ins[3] + esp(ps.at(-1).pp.spcAft, base.sz)); }
  let numerada = false;
  const html = ps.map((p, ix) => {
    const rs = p.runs.filter((r) => !r.br), jeito = {}, uni = {}, o = [], at = [];
    for (const k of ['sz', 'c', 'f', 'b', 'i', 'u', 's']) { const v = new Set((rs.length ? rs : [{ r: p.fim }]).map((r) => r.r[k])); uni[k] = v.size === 1 ? [...v][0] : k === 'sz' ? Math.min(...v) : base[k]; }
    if (base.u) uni.u = true; if (rs.some((r) => r.r.link)) uni.u = base.u;
    Object.assign(jeito, base, uni);
    const css = cssTrecho({ ...jeito, spc: 0 }, base); if (css) o.push(css);
    const lh = alt(p), a = al(p), pr = rs[0]?.r || p.fim;
    if (lh !== st.lh) o.push(`line-height:${lh}`);
    if (a !== st.align) o.push(`text-align:${a}`);
    const antes = ix ? f2(esp(p.pp.spcBef, pr.sz)) : 0, depois = ix < ps.length - 1 ? f2(esp(p.pp.spcAft, pr.sz)) : 0, mar = f2((p.pp.marL || 0) * cx.k), ind = f2((p.pp.indent || 0) * cx.k);
    if (antes) o.push(`padding-top:${antes}px`);
    if (depois) o.push(`padding-bottom:${depois}px`);
    if (mar) o.push(`padding-left:${mar}px`);
    if (ind) o.push(`text-indent:${Math.max(ind, -mar)}px`);
    if (ind < 0 && mar && p.pp.bu) o.push(`--rec:${Math.min(mar, -ind)}px`);
    if (p.pp.marR) o.push(`padding-right:${f2(p.pp.marR * cx.k)}px`);
    if (sim(p.pp.rtl)) o.push('direction:rtl');
    if (p.pp.tabs?.[0] > 0) o.push(`tab-size:${f2(p.pp.tabs[0] * cx.k)}px`);
    if (p.l) at.push(`data-l="${p.l}"`);
    if (p.pp.bu && rs.some((r) => r.t?.trim())) {
      const b = p.pp.bu, sy = b.c && (simbolo(b.c, p.pp.buFont) ?? (/[-]/.test(b.c) ? simbolo(b.c, 'wingdings') : null)), tam = p.pp.buSz?.v ? p.pp.buSz.v * pt * esc : (p.pp.buSz || 1) * pr.sz, cb = p.pp.buClr || pr.c;
      at.push('class="b"');
      if (b.n) { numerada = true; at.push(`data-n="${escHTML(b.n)}"`); if (b.i > 1) at.push(`data-i="${b.i}"`); } else o.push(`--b:'${escHTML((sy ?? b.c).replace(/[\\']/g, '\\$&'))}'`);
      if (Math.abs(tam - jeito.sz) > 0.05) o.push(`--bs:${f2(tam)}px`);
      if (cb !== jeito.c) o.push(`--bc:${cb}`);
      if (b.c && sy == null && p.pp.buFont && pilha(fonteTema(p.pp.buFont, cx)) !== jeito.f) o.push(`--bf:${pilha(fonteTema(p.pp.buFont, cx))}`);
      if (b.n && pr.b && !jeito.b) o.push('--bw:700');
    }
    let dentro = '', ant = null, buf = '';
    const solta = () => { dentro += ant ? `${ant[0]}${buf}${ant[1]}` : buf; buf = ''; ant = null; };
    for (const r of p.runs) {
      if (r.br) { solta(); dentro += '<br>'; continue; }
      const c = cssTrecho(r.r, jeito), tag = r.r.base > 0 ? 'sup' : r.r.base < 0 ? 'sub' : r.r.link ? 'a' : 'span';
      const abre = c || tag !== 'span' || r.fld ? `<${tag}${r.r.link ? ` href="${escHTML(r.r.link)}"` : ''}${r.fld ? ` data-fld="${r.fld}"` : ''}${c ? ` style="${c}"` : ''}>` : '';
      if ((ant?.[0] || '') !== abre || r.fld) solta();
      if (abre) ant = [abre, `</${tag}>`];
      buf += escHTML(r.t);
    }
    solta();
    if (!dentro || /<br>$/.test(dentro)) dentro += '<br>';
    return `<p${at.length ? ` ${at.join(' ')}` : ''}${o.length ? ` style="${o.join(';')}"` : ''}>${dentro}</p>`;
  }).join('');
  if (!numerada) return { html, st, vazio: !tem };
  const d = h('div', { html }); numerar(d);
  return { html: d.innerHTML, st, vazio: !tem };
}

// ================================================================== formas do arquivo
const caixa = (x, k) => { const o = e1(x, 'off'), e = e1(x, 'ext'); return o && e ? { x: N(o, 'x') * k, y: N(o, 'y') * k, w: N(e, 'cx') * k, h: N(e, 'cy') * k, rot: N(x, 'rot') / 60000, fh: sim(A(x, 'flipH')), fv: sim(A(x, 'flipV')) } : null; };
/** Leva uma caixa do espaço interno do grupo para o espaço de fora (escala, espelha e gira). */
function noGrupo(b, g) {
  const sx = g.cw ? g.w / g.cw : 1, sy = g.ch ? g.h / g.ch : 1, deitado = Math.abs((((b.rot % 180) + 180) % 180) - 90) < 45, gx = g.x + g.w / 2, gy = g.y + g.h / 2;
  const w = b.w * (deitado ? sy : sx), hh = b.h * (deitado ? sx : sy); let { rot, fh, fv } = b, mx = g.x + (b.x + b.w / 2 - g.cx) * sx, my = g.y + (b.y + b.h / 2 - g.cy) * sy;
  if (g.fh) { mx = 2 * gx - mx; fh = !fh; rot = -rot; }
  if (g.fv) { my = 2 * gy - my; fv = !fv; rot = -rot; }
  if (g.rot) { const a = g.rot * RAD, dx = mx - gx, dy = my - gy; mx = gx + dx * Math.cos(a) - dy * Math.sin(a); my = gy + dx * Math.sin(a) + dy * Math.cos(a); rot += g.rot; }
  return { x: mx - w / 2, y: my - hh / 2, w, h: hh, rot, fh, fv };
}
const fora = (b, grupos) => { for (let i = grupos.length - 1; i >= 0; i--) b = noGrupo(b, grupos[i]); return b; };
const poe = (b) => { const r = ((b.rot % 360) + 540) % 360 - 180; return { x: f2(b.x), y: f2(b.y), w: f2(b.w), h: f2(b.h), ...(Math.abs(r) > 0.01 ? { rot: f2(r) } : {}), ...(b.fh ? { fh: 1 } : {}), ...(b.fv ? { fv: 1 } : {}) }; };
/** Valores das guias (fórmulas) de uma geometria livre. */
function guias(c, w, hh) {
  const ss = Math.min(w, hh), v = { l: 0, t: 0, r: w, b: hh, w, h: hh, hc: w / 2, vc: hh / 2, ss, ls: Math.max(w, hh), cd2: 108e5, cd4: 54e5, cd8: 27e5, '3cd4': 162e5, '3cd8': 81e5, '5cd8': 135e5, '7cd8': 189e5 };
  for (const n of [2, 3, 4, 5, 6, 8, 10, 12, 16, 32]) { v[`wd${n}`] = w / n; v[`hd${n}`] = hh / n; v[`ssd${n}`] = ss / n; }
  const val = (s) => (s in v ? v[s] : Number(s) || 0), a6 = RAD / 60000;
  const op = { '*/': (a, b, d) => (a * b) / (d || 1), '+-': (a, b, d) => a + b - d, '+/': (a, b, d) => (a + b) / (d || 1), '?:': (a, b, d) => (a > 0 ? b : d), abs: Math.abs, at2: (a, b) => Math.atan2(b, a) / a6, cat2: (a, b, d) => a * Math.cos(Math.atan2(d, b)), sat2: (a, b, d) => a * Math.sin(Math.atan2(d, b)), cos: (a, b) => a * Math.cos(b * a6), sin: (a, b) => a * Math.sin(b * a6), tan: (a, b) => a * Math.tan(b * a6), max: Math.max, min: Math.min, mod: (a, b, d) => Math.hypot(a, b, d), pin, sqrt: Math.sqrt, val: (a) => a };
  for (const g of [...es(e1(c, 'avLst'), 'gd'), ...es(e1(c, 'gdLst'), 'gd')]) { const [f, ...p] = (A(g, 'fmla') || '').trim().split(/\s+/); v[A(g, 'name')] = op[f]?.(...p.map(val)) ?? 0; }
  return val;
}
function formaLivre(c, b, k) {
  const W = b.w / k, H = b.h / k, val = guias(c, W, H), R = e1(c, 'rect');
  const p = es(e1(c, 'pathLst'), 'path').map((q) => {
    const pw = N(q, 'w') || W || 1, ph = N(q, 'h') || H || 1, cc = cam(f4), pts = (n) => es(n, 'pt').flatMap((t) => [val(A(t, 'x')), val(A(t, 'y'))]);
    for (const s of q.children) switch (s.localName) {
      case 'moveTo': cc.M(...pts(s)); break;
      case 'lnTo': cc.L(...pts(s)); break;
      case 'cubicBezTo': cc.C(...pts(s)); break;
      case 'quadBezTo': cc.Q(...pts(s)); break;
      case 'arcTo': cc.A(val(A(s, 'wR')), val(A(s, 'hR')), val(A(s, 'stAng')) / 60000, val(A(s, 'swAng')) / 60000); break;
      case 'close': cc.Z(); break;
      default:
    }
    return { d: mapear(`${cc}`, (x, y) => [(x * b.w) / pw, (y * b.h) / ph]), ...(A(q, 'fill') && A(q, 'fill') !== 'norm' ? { f: A(q, 'fill') } : {}), ...(A(q, 'stroke') != null && !sim(A(q, 'stroke')) ? { s: 0 } : {}) };
  }).filter((q) => q.d);
  // retângulo simples desenhado à mão (é como a Canva grava fotos e fundos)
  if (p.length === 1 && !p[0].f && /^M[^C]*Z$/.test(p[0].d)) {
    const n = (p[0].d.match(/-?[\d.]+/g) || []).map(Number), q = []; for (let i = 0; i < n.length; i += 2) q.push(`${Math.abs(n[i]) < 0.6 ? 0 : Math.abs(n[i] - b.w) < 0.6 ? 1 : 'x'}${Math.abs(n[i + 1]) < 0.6 ? 0 : Math.abs(n[i + 1] - b.h) < 0.6 ? 1 : 'x'}`);
    if (q.length <= 5 && new Set(q).size === 4 && !q.join('').includes('x')) return { shape: 'rect' };
  }
  const r = R ? ['l', 't', 'r', 'b'].map((a, i) => f4(val(A(R, a)) / (i % 2 ? H || 1 : W || 1))) : null;
  return { shape: 'livre', path: { w: f2(b.w), h: f2(b.h), p, ...(r && r.join() !== '0,0,1,1' && r[2] > r[0] && r[3] > r[1] ? { r } : {}) } };
}
function geoDe(spPr, b, k) {
  const c = e1(spPr, 'custGeom'), p = e1(spPr, 'prstGeom');
  if (c) return formaLivre(c, b, k);
  if (!p) return null;
  let n = A(p, 'prst') || 'rect'; if (n === 'line') n = 'straightConnector1';
  const adj = {}; for (const g of es(e1(p, 'avLst'), 'gd')) { const v = Number((A(g, 'fmla') || '').split(/\s+/)[1]); if (Number.isFinite(v)) adj[A(g, 'name')] = v; }
  return { shape: temForma(n) ? n : 'rect', ...(Object.keys(adj).length ? { adj } : {}) };
}
const idTipo = (ph) => ({ tipo: A(ph, 'type') || 'obj', idx: A(ph, 'idx') });
const phDe = (n) => prof(e1(n, 'nvSpPr') || e1(n, 'nvPicPr') || e1(n, 'nvGraphicFramePr'), 'ph');
const familiaPh = (t) => ({ ctrTitle: 'title', subTitle: 'body', obj: 'body', pic: 'body', chart: 'body', tbl: 'body', dgm: 'body', media: 'body', clipArt: 'body' }[t] || t);
const reservas = (doc) => filhos(ec(doc?.documentElement, 'cSld', 'spTree')).map((n) => ({ n, ph: phDe(n) })).filter((x) => x.ph).map((x) => ({ n: x.n, ...idTipo(x.ph) }));
function cadeiaPh(n, cx) { // reserva de texto do slide: mestre → layout → próprio
  const ph = phDe(n); if (!ph) return { cadeia: [n] };
  const { tipo, idx } = idTipo(ph), fam = familiaPh(tipo), igual = (a) => a.tipo === tipo || (fam === 'title' && familiaPh(a.tipo) === 'title');
  const lay = cx.propria ? null : (idx != null && cx.layPh.find((a) => a.idx === idx && (familiaPh(a.tipo) === fam || tipo === 'obj'))) || (idx == null || fam !== 'body' ? cx.layPh.find(igual) : null) || (idx != null ? cx.layPh.find((a) => a.idx === idx) : null);
  const f2a = familiaPh(lay && tipo === 'obj' ? lay.tipo : tipo), mas = cx.masPh.find((a) => familiaPh(a.tipo) === f2a);
  return { tipo: tipo === 'obj' && lay ? lay.tipo : tipo, fam: f2a, cadeia: [mas?.n, lay?.n, n].filter(Boolean) };
}
/** Preenchimento, contorno e sombra, com a herança das reservas e do estilo do tema. */
function aparencia(cadeia, cx) {
  const props = cadeia.map((n) => e1(n, 'spPr')), estilo = [...cadeia].reverse().map((n) => e1(n, 'style')).find(Boolean), ref = (q) => { const r = e1(estilo, q); return r ? [N(r, 'idx'), cor(r, cx)] : [0]; };
  let fill, sombra, lin; const [fi, fc] = ref('fillRef'), [li, lc] = ref('lnRef'), [ei, ec2] = ref('effectRef');
  for (const p of [...props].reverse()) { if (fill === undefined) fill = preench(p, cx); if (sombra === undefined) sombra = sombraDe(p, cx); }
  if (fill === undefined && fi) { const b = fi > 1000 ? cx.tema.fundos[fi - 1001] : cx.tema.fills[fi - 1]; if (b) fill = umPreench(b, cx, fc); }
  if (sombra === undefined && ei) sombra = sombraDe(cx.tema.efeitos[ei - 1], cx, ec2);
  if (li && cx.tema.linhas[li - 1]) lin = linha(cx.tema.linhas[li - 1], cx, null, lc);
  for (const p of props) lin = linha(e1(p, 'ln'), cx, lin);
  return { fill: fill ?? null, sombra: sombra || null, lin, fonte: e1(estilo, 'fontRef') };
}
const vista = (b, c) => [b.w * (c?.w ?? 1), b.h * (c?.h ?? 1)];
const nomeDe = (n) => { const c = prof(n, 'cNvPr'); return { ...(A(c, 'descr') ? { alt: A(c, 'descr').slice(0, 300) } : {}), ...(c && e1(c, 'hlinkClick') ? { hl: e1(c, 'hlinkClick') } : {}) }; };
function comLink(el, n, cx) { // clique na forma: site ou outro slide
  const { alt, hl } = nomeDe(n); if (alt) el.alt = alt;
  if (!hl) return el;
  const r = cx.rels[rid(hl, 'id')], a = A(hl, 'action') || '';
  if (/^(https?|mailto|tel):/i.test(r?.url || '')) el.link = r.url;
  else if (/hlinksldjump/.test(a) && r?.p) el.link = `#${r.p}`;
  else { const j = /jump=(\w+)/.exec(a)?.[1]; if (/^(nextslide|previousslide|firstslide|lastslide)$/.test(j || '')) el.link = `#${j}`; }
  return el;
}
function imagemEl(f, b, geo, cx, ap, n) {
  const el = { id: uid(), type: 'image', src: f.img, ...poe(b), fit: 'fill', anim: 'none' };
  cx.usar(f.img, ...vista(b, f.c));
  if (f.c) el.crop = f.c; if (f.op != null) el.opacity = f.op; if (f.filtro) el.filtro = f.filtro; if (f.tile) el.tile = f.tile;
  if (geo?.shape === 'roundRect') el.radius = f2((Math.min(b.w, b.h) * pin(0, geo.adj?.adj ?? 16667, 50000)) / 1e5); else if (geo && geo.shape !== 'rect') Object.assign(el, geo);
  if (ap.sombra) el.sombra = ap.sombra;
  if (typeof ap.fill === 'string') el.fill = ap.fill;
  aplicaLinha(el, ap.lin);
  return comLink(el, n, cx);
}
function lerSp(n, cx, grupos) {
  const { cadeia, tipo, fam } = cadeiaPh(n, cx), props = cadeia.map((q) => e1(q, 'spPr')).reverse();
  let b = null; for (const p of props) { b = caixa(e1(p, 'xfrm'), cx.k); if (b) break; }
  if (!b) return null;
  b = fora(b, grupos);
  const conector = n.localName === 'cxnSp', ap = aparencia(cadeia, cx), papel = fam === 'title' ? 'title' : tipo === 'subTitle' ? 'sub' : fam === 'body' ? 'body' : undefined;
  let geo = null; for (const p of props) { geo = geoDe(p, b, cx.k); if (geo) break; }
  geo ||= { shape: conector ? 'straightConnector1' : 'rect' };
  const tx = e1(n, 'txBody'); let texto = null;
  if (tx && !conector) {
    const corF = ap.fonte && cor(ap.fonte, cx), base = fam ? [cx.estilos[fam === 'title' ? 'titleStyle' : fam === 'body' ? 'bodyStyle' : 'otherStyle']] : [cx.padrao || cx.estilos.otherStyle];
    if (fam && fam !== 'title' && fam !== 'body') base.unshift(cx.padrao);
    if (!fam && ap.fonte) base.push((r) => { if (corF) r.c = corF; if (A(ap.fonte, 'idx') === 'major') r.f = cx.tema.maj; });
    texto = lerTexto(tx, cx, { fontes: [...base, ...cadeia.map((q) => ec(q, 'txBody', 'lstStyle'))], corpos: cadeia.map((q) => ec(q, 'txBody', 'bodyPr')), papel, vazio: cx.modelo });
    const tr = e1(n, 'txXfrm'), sx = caixa(ec(n, 'spPr', 'xfrm'), cx.k); // SmartArt: área de texto própria
    if (texto && tr && sx) { const t = caixa(tr, cx.k), i = texto.st.ins; texto.st.ins = [i[0] + t.x - sx.x, i[1] + t.y - sx.y, i[2] + sx.x + sx.w - t.x - t.w, i[3] + sx.y + sx.h - t.y - t.h].map(f2); if (t.rot) texto.st.rot = t.rot; texto.st.livre = 1; }
  }
  const pinta = ap.fill || (ap.lin?.c && ap.lin.w >= 0);
  if (!texto && !pinta) return null;
  if (ap.fill?.img && !texto && !ap.fill.tile) return imagemEl(ap.fill, b, geo, cx, { ...ap, fill: null }, n);
  if (ap.fill?.img) cx.usar(ap.fill.img, ...vista(b, ap.fill.c));
  const el = { id: uid(), type: 'text', ...(papel ? { role: papel } : {}), ...poe(b), anim: 'none' };
  if (pinta || geo.shape !== 'rect') { Object.assign(el, { type: 'shape', ox: 1, ...geo, fill: ap.fill || null, stroke: null, sw: 0 }); aplicaLinha(el, ap.lin); if (ap.sombra && pinta) el.sombra = ap.sombra; }
  if (texto) { el.html = texto.html; el.st = texto.st; if (ap.sombra && !pinta) el.st.sombra = `${ap.sombra.x}px ${ap.sombra.y}px ${ap.sombra.b}px ${ap.sombra.c}`; if (texto.vazio) el.vazio = 1; }
  if (tipo) el.ph = tipo;
  return comLink(el, n, cx);
}
function lerPic(n, cx, grupos) {
  const { cadeia } = cadeiaPh(n, cx); let b = null, geo = null;
  for (const q of [...cadeia].reverse()) { b ||= caixa(ec(q, 'spPr', 'xfrm'), cx.k); }
  if (!b) return null;
  b = fora(b, grupos);
  for (const q of [...cadeia].reverse()) geo ||= geoDe(e1(q, 'spPr'), b, cx.k);
  const f = e1(n, 'blipFill') && imagemDe(e1(n, 'blipFill'), cx); if (!f) return null;
  return imagemEl(f, b, geo, cx, aparencia(cadeia, cx), n);
}

// ------------------------------------------------------------------ tabelas
const bd = (w, c) => `<a:ln w="${w}"><a:solidFill>${c}</a:solidFill></a:ln>`, sc = (v, t = '') => `<a:schemeClr val="${v}">${t}</a:schemeClr>`, tinta = (v, n, q = 'tint') => sc(v, `<a:${q} val="${n}"/>`);
const todas = (w, c, l = 'left right top bottom insideH insideV') => l.split(' ').map((k) => `<a:${k}>${bd(w, c)}</a:${k}>`).join('');
const parteT = (nome, { b, c, bo = '', f }) => `<a:${nome}><a:tcTxStyle${b ? ' b="on"' : ''}>${c ? sc(c) : ''}</a:tcTxStyle><a:tcStyle><a:tcBdr>${bo}</a:tcBdr>${f ? `<a:fill>${f === 'nada' ? '<a:noFill/>' : `<a:solidFill>${f}</a:solidFill>`}</a:fill>` : ''}</a:tcStyle></a:${nome}>`;
/** Estilos de tabela embutidos no PowerPoint (o arquivo nem sempre traz a definição). */
const FAMILIAS = {
  grade: (x) => parteT('wholeTbl', { c: 'tx1', bo: todas(12700, sc(x === 'dk1' ? 'tx1' : x)) }),
  nada: () => parteT('wholeTbl', { c: 'tx1' }),
  claro1: (x) => parteT('wholeTbl', { c: 'tx1', bo: todas(12700, sc(x), 'top bottom') }) + parteT('band1H', { f: sc(x, '<a:alpha val="20000"/>') }) + parteT('firstRow', { b: 1, bo: todas(12700, sc(x), 'bottom') }) + parteT('lastRow', { b: 1, bo: todas(12700, sc(x), 'top') }) + parteT('firstCol', { b: 1 }) + parteT('lastCol', { b: 1 }),
  claro2: (x) => parteT('wholeTbl', { c: 'tx1', bo: todas(12700, sc(x), 'left right top bottom') }) + parteT('band1H', { bo: todas(12700, sc(x), 'top bottom') }) + parteT('firstRow', { b: 1, c: 'bg1', f: sc(x) }) + parteT('lastRow', { b: 1, bo: todas(50800, sc(x), 'top') }) + parteT('firstCol', { b: 1 }) + parteT('lastCol', { b: 1 }),
  claro3: (x) => parteT('wholeTbl', { c: 'tx1', bo: todas(12700, sc(x)) }) + parteT('band1H', { f: sc(x, '<a:alpha val="20000"/>') }) + parteT('firstRow', { b: 1, c: x, bo: todas(25400, sc(x), 'bottom') }) + parteT('lastRow', { b: 1, bo: todas(50800, sc(x), 'top') }) + parteT('firstCol', { b: 1 }) + parteT('lastCol', { b: 1 }),
  medio1: (x) => parteT('wholeTbl', { c: 'dk1', bo: todas(12700, sc(x), 'left right top bottom insideH'), f: sc('lt1') }) + parteT('band1H', { f: tinta(x, 20000) }) + parteT('firstRow', { b: 1, c: 'lt1', f: sc(x) }) + parteT('lastRow', { b: 1, bo: todas(50800, sc(x), 'top'), f: sc('lt1') }) + parteT('firstCol', { b: 1 }) + parteT('lastCol', { b: 1 }),
  medio2: (x) => parteT('wholeTbl', { c: 'dk1', bo: todas(12700, sc('lt1')), f: tinta(x, 20000) }) + parteT('band1H', { f: tinta(x, 40000) }) + parteT('band1V', { f: tinta(x, 40000) }) + parteT('lastCol', { b: 1, c: 'lt1', f: sc(x) }) + parteT('firstCol', { b: 1, c: 'lt1', f: sc(x) }) + parteT('lastRow', { b: 1, c: 'lt1', bo: todas(38100, sc('lt1'), 'top'), f: sc(x) }) + parteT('firstRow', { b: 1, c: 'lt1', bo: todas(38100, sc('lt1'), 'bottom'), f: sc(x) }),
  medio3: (x) => parteT('wholeTbl', { c: 'dk1', bo: todas(25400, sc('dk1'), 'top bottom'), f: sc('lt1') }) + parteT('band1H', { f: tinta('dk1', 20000) }) + parteT('lastCol', { b: 1, c: 'lt1', f: sc(x) }) + parteT('firstCol', { b: 1, c: 'lt1', f: sc(x) }) + parteT('lastRow', { b: 1, bo: todas(50800, sc('dk1'), 'top'), f: sc('lt1') }) + parteT('firstRow', { b: 1, c: 'lt1', bo: todas(25400, sc('dk1'), 'bottom'), f: sc(x) }),
  medio4: (x) => parteT('wholeTbl', { c: 'dk1', bo: todas(12700, sc(x)), f: tinta(x, 20000) }) + parteT('band1H', { f: tinta(x, 40000) }) + parteT('lastRow', { b: 1, bo: todas(25400, sc(x), 'top'), f: tinta(x, 20000) }) + parteT('firstRow', { b: 1, c: x, f: tinta(x, 20000) }) + parteT('firstCol', { b: 1 }) + parteT('lastCol', { b: 1 }),
  tema1: (x) => parteT('wholeTbl', { c: 'dk1', bo: todas(12700, sc(x)), f: 'nada' }) + parteT('band1H', { f: sc(x, '<a:alpha val="40000"/>') }) + parteT('firstRow', { b: 1, c: 'lt1', f: sc(x) }) + parteT('lastRow', { b: 1, bo: todas(12700, sc(x), 'top') }) + parteT('firstCol', { b: 1 }) + parteT('lastCol', { b: 1 }),
  tema2: (x) => parteT('wholeTbl', { c: 'lt1', bo: todas(12700, tinta(x, 50000), 'left right top bottom'), f: sc(x) }) + parteT('band1H', { f: sc('lt1', '<a:alpha val="20000"/>') }) + parteT('firstRow', { b: 1, bo: todas(12700, sc('lt1'), 'bottom') }) + parteT('lastRow', { b: 1, bo: todas(12700, sc('lt1'), 'top') }),
  escuro1: (x) => parteT('wholeTbl', { c: 'lt1', f: x === 'dk1' ? tinta('dk1', 20000) : sc(x) }) + parteT('band1H', { f: x === 'dk1' ? tinta('dk1', 40000) : tinta(x, 60000, 'shade') }) + parteT('firstRow', { b: 1, bo: todas(25400, sc('lt1'), 'bottom'), f: sc('dk1') }) + parteT('lastRow', { b: 1, bo: todas(25400, sc('lt1'), 'top'), f: tinta(x, 40000, 'shade') }) + parteT('firstCol', { b: 1, bo: todas(25400, sc('lt1'), 'right'), f: tinta(x, 60000, 'shade') }),
  escuro2: (x) => parteT('wholeTbl', { c: 'dk1', f: tinta(x, 20000) }) + parteT('band1H', { f: tinta(x, 40000) }) + parteT('firstRow', { b: 1, c: 'lt1', f: sc({ accent1: 'accent2', accent3: 'accent4', accent5: 'accent6' }[x] || 'dk1') }) + parteT('lastRow', { b: 1, bo: todas(50800, sc('dk1'), 'top') }),
};
const IDS = { nada: '2D5ABB26', grade: '5940675A', tema1: '- 3C2FFA5D 284E427A 69C7853C 775DCB02 35758FB7 08FB837D', tema2: '- D113A9D2 18603FDC 306799F8 E269D01E 327F97BB 638B1855', claro1: '9D7B030F 3B4B98B0 0E3FDE45 C083E6E3 D27102A9 5FD0F851 68D230F3', claro2: '7E9639D4 69012ECD 72833802 F2DE63D5 17292A2E 5A111915 912C8C85', claro3: '616DA210 BC89EF96 5DA37D80 8799B23B ED083AE6 BDBED569 E8B1032C', medio1: '793D81CF B301B821 9DCAF9ED 1FECB4D8 1E171933 FABFCF23 10A1B5D5', medio2: '073A0DAA 5C22544A 21E4AEA4 F5AB1C69 00A15C55 7DF18680 93296810', medio3: '8EC20E35 6E25E649 85BE263C EB344D84 EB9631B5 74C1A8A3 2A488322', medio4: 'D7AC3CCA 69CF1AB2 8A107856 0505E3EF C4B1156A 22838BEF 16D9F66E', escuro1: 'E8034E78 125E5076 37CE84F3 D03447BB E929F9F4 8FD4443E AF606853', escuro2: '5202B0CA 0660B408 - 91EBBBCC - 46F890A9 -' };
function estiloTabela(id, doc) {
  const no = es(doc?.documentElement, 'tblStyle').find((s) => A(s, 'styleId') === id); if (no) return no;
  const c = String(id || '').replace(/[{}]/g, '').slice(0, 8).toUpperCase(); if (!c) return null;
  for (const [f, l] of Object.entries(IDS)) { const i = l.split(' ').indexOf(c); if (i >= 0) return new DOMParser().parseFromString(`<a:tblStyle xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${FAMILIAS[f](i ? `accent${i}` : 'dk1')}</a:tblStyle>`, 'application/xml').documentElement; }
  return null;
}
function lerTabela(tbl, cx, b) {
  const pr = e1(tbl, 'tblPr'), on = (a) => sim(A(pr, a)), est = estiloTabela(e1(pr, 'tableStyleId')?.textContent?.trim(), cx.estilosTab), cols = es(e1(tbl, 'tblGrid'), 'gridCol').map((c) => f2(N(c, 'w') * cx.k)), trs = es(tbl, 'tr'), nl = trs.length, nc = cols.length;
  const regioes = (r, c) => {
    const l = ['wholeTbl'], pl = on('firstRow') ? 1 : 0, pc = on('firstCol') ? 1 : 0, fim = on('lastRow') && r === nl - 1, cab = pl && r === 0;
    if (on('bandRow') && !cab && !fim) l.push((r - pl) % 2 ? 'band2H' : 'band1H');
    if (on('bandCol') && !(pc && c === 0) && !(on('lastCol') && c === nc - 1)) l.push((c - pc) % 2 ? 'band2V' : 'band1V');
    if (on('lastCol') && c === nc - 1) l.push('lastCol'); if (pc && c === 0) l.push('firstCol');
    if (fim) l.push('lastRow'); if (cab) l.push('firstRow');
    return l.map((n) => [n, e1(est, n)]).filter((x) => x[1]);
  };
  const umaBorda = (n, ph) => { if (!n) return undefined; const rf = e1(n, 'lnRef'), l = rf ? linha(cx.tema.linhas[N(rf, 'idx') - 1], cx, null, cor(rf, cx)) : linha(n.localName === 'ln' || /^ln[LRTB]$/.test(n.localName) ? n : e1(n, 'ln'), cx, null, ph); return l && l.c && typeof l.c === 'string' && l.w > 0 ? [f2(Math.max(0.5, l.w)), l.c, l.d && l.d !== 'solid' ? (/dot/i.test(l.d) ? 'dotted' : 'dashed') : l.cmpd === 'dbl' ? 'double' : 'solid'] : l ? null : undefined; };
  const rows = trs.map((tr, r) => ({ h: f2(N(tr, 'h') * cx.k), c: es(tr, 'tc').map((tc, c) => {
    if (sim(A(tc, 'hMerge')) || sim(A(tc, 'vMerge'))) return { m: 1 };
    const p = e1(tc, 'tcPr'), rg = regioes(r, c), cs = N(tc, 'gridSpan', 1), rs = N(tc, 'rowSpan', 1), o = {}, bo = {}; let f;
    for (const [nome, n] of rg) {
      const e = e1(n, 'tcStyle'), t = e1(e, 'tcBdr'), g = ec(e, 'fill') ? preench(e1(e, 'fill'), cx) : undefined, fr = e1(e, 'fillRef'); if (g !== undefined) f = g; else if (fr && N(fr, 'idx')) f = umPreench(cx.tema.fills[N(fr, 'idx') - 1], cx, cor(fr, cx));
      const col = /Col|V$/.test(nome), lin = /Row|H$/.test(nome), lado = { l: !c || col ? 'left' : 'insideV', r: c + cs >= nc || col ? 'right' : 'insideV', t: !r || lin ? 'top' : 'insideH', b: r + rs >= nl || lin ? 'bottom' : 'insideH' };
      for (const k of 'lrtb') { const v = umaBorda(e1(t, lado[k])); if (v !== undefined) bo[k] = v; }
    }
    const g = preench(p, cx); if (g !== undefined) f = g;
    for (const [k, q] of [['l', 'lnL'], ['r', 'lnR'], ['t', 'lnT'], ['b', 'lnB']]) { const v = umaBorda(e1(p, q)); if (v !== undefined) bo[k] = v; }
    const estilo = (q) => { for (const [, n] of rg) { const s = e1(n, 'tcTxStyle'); if (!s) continue; if (A(s, 'b')) q.b = sim(A(s, 'b')); if (A(s, 'i')) q.i = sim(A(s, 'i')); q.c = cor(s, cx) || q.c; } };
    const t = lerTexto(e1(tc, 'txBody'), cx, { fontes: [cx.padrao || cx.estilos.otherStyle, estilo, ec(tc, 'txBody', 'lstStyle')], corpos: [ec(tc, 'txBody', 'bodyPr')], vazio: true });
    o.html = t.html; o.st = t.st;
    o.st.ins = [['marL', 91440], ['marT', 45720], ['marR', 91440], ['marB', 45720]].map(([a, d]) => f2(N(p, a, d) * cx.k)); o.st.valign = { ctr: 'middle', b: 'bottom' }[A(p, 'anchor')] || 'top';
    if (A(p, 'vert') === 'vert270') o.st.vert = '270'; else if (/^(vert|eaVert)$/.test(A(p, 'vert') || '')) o.st.vert = '90';
    if (f) { o.f = f.s ? f : f.img ? null : f.pat ? f.a : f; }
    o.b = Object.fromEntries(Object.entries(bo).filter(([, v]) => v)); if (cs > 1) o.cs = cs; if (rs > 1) o.rs = rs;
    return o;
  }) }));
  return { id: uid(), type: 'table', ...poe(b), w: f2(cols.reduce((a, c) => a + c, 0)) || f2(b.w), h: f2(rows.reduce((a, r) => a + r.h, 0)) || f2(b.h), cols, rows, anim: 'none' };
}

// ------------------------------------------------------------------ quadros (tabela, gráfico, SmartArt, objeto)
async function lerQuadro(n, cx, grupos) {
  const { cadeia } = cadeiaPh(n, cx), dado = ec(n, 'graphic', 'graphicData'), uri = A(dado, 'uri') || ''; let b = caixa(e1(n, 'xfrm'), cx.k);
  if (!b || (!b.w && !b.h)) for (const q of cadeia.slice(0, -1).reverse()) b = caixa(ec(q, 'spPr', 'xfrm'), cx.k) || b;
  if (!b) return [];
  b = fora(b, grupos);
  const tbl = e1(dado, 'tbl'); if (tbl) return [comLink(lerTabela(tbl, cx, b), n, cx)];
  const aviso = (t) => [{ id: uid(), type: 'shape', shape: 'rect', ...poe(b), fill: '#8e8e931f', stroke: '#8e8e9380', sw: 1, html: `<p>${t}</p>`, st: { size: 20, align: 'center', valign: 'middle', color: '#8e8e93' }, anim: 'none' }];
  if (/\/chart$/.test(uri)) {
    const r = cx.rels[rid(prof(dado, 'chart'), 'id')], x = r && await cx.pac.xml(r.p); if (!x) return aviso('Gráfico');
    const ch = lerGrafico(x, { ...cx, rels: await cx.pac.rels(r.p) }); if (!ch) return aviso('Gráfico');
    return [comLink({ id: uid(), type: 'chart', ...poe(b), ch, ...(await guardaGrafico(x, r.p, cx)), anim: 'none' }, n, cx)];
  }
  if (/\/diagram$/.test(uri)) {
    const rr = cx.rels[rid(prof(dado, 'relIds'), 'dm')], dm = rr && await cx.pac.xml(rr.p), idr = A(prof(dm, 'dataModelExt'), 'relId'), alvo = cx.rels[idr] || Object.values(cx.rels).find((q) => /diagramDrawing$/.test(q.tipo || ''));
    const d = alvo && await cx.pac.xml(alvo.p); if (!d) return aviso('SmartArt');
    return lerItens(e1(d.documentElement, 'spTree'), { ...cx, rels: await cx.pac.rels(alvo.p) }, [...grupos, { ...caixaPura(b, grupos, n, cx), cx: 0, cy: 0 }]);
  }
  const pic = prof(dado, 'pic'); if (pic) { const p = lerPic(pic, cx, []); if (p) { const { id: _i, ...resto } = p; return [{ ...resto, id: uid(), ...poe(b) }]; } }
  return /chartex/.test(uri) ? aviso('Gráfico') : /media|video/.test(uri) ? aviso('Vídeo') : aviso('Objeto');
}
const caixaPura = (b, grupos, n, cx) => { const q = caixa(e1(n, 'xfrm'), cx.k) || b; return { ...q, cw: q.w, ch: q.h }; };
async function lerItens(arvore, cx, grupos = []) {
  const out = [];
  for (const n of filhos(arvore)) {
    if (sim(A(prof(e1(n, 'nvSpPr') || e1(n, 'nvPicPr') || e1(n, 'nvGrpSpPr') || e1(n, 'nvGraphicFramePr') || e1(n, 'nvCxnSpPr'), 'cNvPr'), 'hidden'))) continue;
    if (cx.semReservas && phDe(n)) continue;
    const novos = [];
    switch (n.localName) {
      case 'sp': case 'cxnSp': novos.push(lerSp(n, cx, grupos)); break;
      case 'pic': novos.push(lerPic(n, cx, grupos)); break;
      case 'graphicFrame': novos.push(...await lerQuadro(n, cx, grupos)); break;
      case 'grpSp': {
        const p = e1(n, 'grpSpPr'), x = e1(p, 'xfrm'), b = caixa(x, cx.k), o = e1(x, 'chOff'), e = e1(x, 'chExt'), f = preench(p, cx);
        const g = b ? { ...b, cx: o ? N(o, 'x') * cx.k : b.x, cy: o ? N(o, 'y') * cx.k : b.y, cw: e ? N(e, 'cx') * cx.k : b.w, ch: e ? N(e, 'cy') * cx.k : b.h } : null;
        novos.push(...await lerItens(n, f !== undefined ? { ...cx, fillGrupo: f } : cx, g && (g.w || g.h) ? [...grupos, g] : grupos)); break;
      }
      default:
    }
    for (const e of novos) if (e) { if (cx.anima) (e.sp ||= []).push(A(prof(n, 'cNvPr'), 'id')); out.push(e); }
  }
  return out;
}

// ================================================================== pacote e leitura principal
const MIMES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', jpe: 'image/jpeg', jfif: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff', emf: 'image/x-emf', wmf: 'image/x-wmf', wdp: 'image/vnd.ms-photo', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
const extDe = (p) => (p.split('.').pop() || '').toLowerCase();
class Pacote {
  constructor(zip) { this.ix = new Map(Object.keys(zip.files).map((n) => [n.replace(/\\/g, '/').replace(/^\//, '').toLowerCase(), zip.files[n]])); this.docs = new Map(); }
  arq(p) { return this.ix.get(String(p || '').toLowerCase()) || this.ix.get(decodeURIComponent(String(p || '')).toLowerCase()); }
  async xml(p) {
    if (!this.docs.has(p)) { const f = this.arq(p), d = f ? new DOMParser().parseFromString((await f.async('string')).replace(/^﻿/, ''), 'application/xml') : null; this.docs.set(p, d && !d.getElementsByTagName('parsererror').length ? d : null); }
    return this.docs.get(p);
  }
  async rels(p) {
    const i = p.lastIndexOf('/'), dir = i < 0 ? '' : p.slice(0, i + 1), d = await this.xml(`${dir}_rels/${p.slice(i + 1)}.rels`), o = {};
    for (const r of es(d?.documentElement)) {
      const alvo = A(r, 'Target') || '', tipo = A(r, 'Type') || '';
      if (A(r, 'TargetMode') === 'External') { o[A(r, 'Id')] = { url: alvo, tipo }; continue; }
      const q = []; for (const s of (alvo.startsWith('/') ? alvo : dir + alvo).split('/')) if (s === '..') q.pop(); else if (s && s !== '.') q.push(s);
      o[A(r, 'Id')] = { p: q.join('/'), tipo };
    }
    return o;
  }
}
const porTipo = (rels, t) => Object.values(rels).find((r) => r.tipo?.endsWith(`/${t}`))?.p;
async function lerTema(pac, p) {
  const d = p && await pac.xml(p), el = prof(d, 'themeElements'), cores = {}, fs = e1(el, 'fmtScheme'), ff = e1(el, 'fontScheme'), face = (q) => A(ec(ff, q, 'latin'), 'typeface') || 'Calibri', vazio = { tema: { cores: {} }, mapa: {} };
  for (const c of es(e1(el, 'clrScheme'))) cores[c.localName] = (cor(c, vazio) || '#000000').slice(0, 7);
  return { nome: A(d?.documentElement, 'name') || 'Do arquivo', cores: { dk1: '#000000', lt1: '#ffffff', dk2: '#44546a', lt2: '#e7e6e6', accent1: '#4472c4', accent2: '#ed7d31', accent3: '#a5a5a5', accent4: '#ffc000', accent5: '#5b9bd5', accent6: '#70ad47', hlink: '#0563c1', folHlink: '#954f72', ...cores }, maj: face('majorFont'), min: face('minorFont'), fills: es(e1(fs, 'fillStyleLst')), linhas: es(e1(fs, 'lnStyleLst')), efeitos: es(e1(fs, 'effectStyleLst')), fundos: es(e1(fs, 'bgFillStyleLst')) };
}
const mapaDe = (n, base = {}) => { const o = { ...base }; for (const a of n?.attributes || []) if (!a.name.includes(':') && a.name !== 'xmlns') o[a.name] = a.value; return o; };
function fundoDe(doc, cx) {
  const bg = ec(doc?.documentElement, 'cSld', 'bg'), p = e1(bg, 'bgPr'), r = e1(bg, 'bgRef'); let f;
  if (p) f = preench(p, cx); else if (r) { const i = N(r, 'idx'), c = cor(r, cx), n = i > 1000 ? cx.tema.fundos[i - 1001] : cx.tema.fills[i - 1]; f = n ? umPreench(n, cx, c) : c; }
  if (f?.img) cx.usar(f.img, ...vista({ w: 1280, h: cx.altura }, f.c));
  return f;
}
const TRANSICAO = { fade: 'fade', dissolve: 'fade', blinds: 'fade', checker: 'fade', randomBar: 'fade', circle: 'fade', diamond: 'fade', plus: 'fade', wheel: 'fade', wedge: 'fade', newsflash: 'zoom', zoom: 'zoom', push: 'push', cover: 'push', pull: 'push', wipe: 'push', split: 'fade', strips: 'push', comb: 'push', pan: 'push', conveyor: 'push', gallery: 'push', reveal: 'fade', morph: 'fade', warp: 'zoom', flythrough: 'zoom' };
/** Abre um .pptx. Devolve o deck já desenhável e `preparar()`, que trata as imagens em segundo plano. */
export async function lerPptx(blob, aoAndar = () => {}) {
  const inicio = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  if (inicio[0] === 0xd0 && inicio[1] === 0xcf) throw new Error('o arquivo está protegido por senha ou no formato antigo .ppt; salve como .pptx no PowerPoint.');
  const Zip = await lib('zip'); let zip;
  try { zip = await Zip.loadAsync(blob); } catch { throw new Error('o arquivo não é um .pptx válido ou está incompleto.'); }
  const pac = new Pacote(zip), raiz = porTipo(await pac.rels(''), 'officeDocument') || 'ppt/presentation.xml', pres = await pac.xml(raiz); if (!pres) throw new Error('não encontrei os slides no arquivo.');
  const prels = await pac.rels(raiz), P = pres.documentElement, sz = e1(P, 'sldSz'), larg = N(sz, 'cx', 9144000), alt = N(sz, 'cy', 6858000), k = 1280 / larg;
  const deck = { v: 2, theme: 'arquivo', w: 1280, h: Math.round(alt * k), inW: f4(larg / 914400), temaArq: null, mestres: {}, layouts: [], fontes: [], slides: [] };
  if (N(P, 'firstSlideNum', 1) !== 1) deck.n1 = N(P, 'firstSlideNum', 1);
  const midias = new Map(), zipBlob = blob;
  const midia = (r) => {
    if (r.url) return semImagem('Imagem externa');
    if (!midias.has(r.p)) { const f = pac.arq(r.p); if (!f) return semImagem('Imagem ausente'); midias.set(r.p, { f, p: r.p, alvo: 0, src: novaMidia(null, { mime: MIMES[extDe(r.p)] || 'image/png', original: { zip: zipBlob, p: f.name } }) }); }
    return midias.get(r.p).src;
  };
  const usar = (src, w, hh) => { for (const m of midias.values()) if (m.src === src) m.alvo = Math.max(m.alvo, w, hh); };
  for (const f of es(e1(P, 'embeddedFontLst'))) {
    const nome = limpaFonte(A(e1(f, 'font'), 'typeface')); if (!nome) continue;
    for (const [q, b, i] of [['regular'], ['bold', 1], ['italic', 0, 1], ['boldItalic', 1, 1]]) { const a = pac.arq(prels[rid(e1(f, q), 'id')]?.p); if (a) deck.fontes.push({ nome, ...(b ? { b } : {}), ...(i ? { i } : {}), m: novaMidia(await a.async('blob'), { mime: 'application/x-fontdata' }).slice(2) }); }
  }
  await carregarFontes(deck.fontes);
  const estilosTab = await pac.xml(porTipo(prels, 'tableStyles')), comum = { k, pt: 12700 * k, altura: deck.h, pac, midia, usar, padrao: e1(P, 'defaultTextStyle'), estilosTab };
  // contexto de cada layout: tema, mapa de cores, reservas e enfeites do mestre
  const ctxs = new Map();
  const ctxLayout = async (p) => {
    if (ctxs.has(p)) return ctxs.get(p);
    const L = await pac.xml(p), lr = await pac.rels(p), mp = porTipo(lr, 'slideMaster') || porTipo(prels, 'slideMaster'), M = await pac.xml(mp), mr = await pac.rels(mp || ''), tema = await lerTema(pac, porTipo(mr, 'theme') || porTipo(prels, 'theme')), mapaM = mapaDe(prof(M, 'clrMap')), tx = e1(M?.documentElement, 'txStyles');
    const base = { ...comum, tema, mapa: mapaM, layPh: reservas(L), masPh: reservas(M), estilos: { titleStyle: e1(tx, 'titleStyle'), bodyStyle: e1(tx, 'bodyStyle'), otherStyle: e1(tx, 'otherStyle') } };
    const corNivel = (e) => cor(ec(e, 'lvl1pPr', 'defRPr', 'solidFill'), base);
    Object.assign(tema, { mapa: mapaM, text: corNivel(base.estilos.bodyStyle) || corNivel(base.padrao) || '#000000', font: pilha(tema.min), tfont: pilha(tema.maj) }); tema.title = corNivel(base.estilos.titleStyle) || tema.text;
    const cM = { ...base, rels: mr, semReservas: true }, cL = { ...base, rels: lr, semReservas: true, mapa: mapaDe(ec(L?.documentElement, 'clrMapOvr', 'overrideClrMapping'), mapaM) };
    const comMestre = A(L?.documentElement, 'showMasterSp') == null || sim(A(L?.documentElement, 'showMasterSp'));
    const els = [...(comMestre ? await lerItens(ec(M?.documentElement, 'cSld', 'spTree'), cM) : []), ...await lerItens(ec(L?.documentElement, 'cSld', 'spTree'), cL)], bg = fundoDe(L, cL) ?? fundoDe(M, cM) ?? '#ffffff', chave = uid();
    deck.mestres[chave] = { nome: A(ec(L?.documentElement, 'cSld'), 'name') || 'Modelo', bg, els };
    const c = { ...base, mapa: cL.mapa, chave, L, lr, mp }; ctxs.set(p, c); return c;
  };
  const ordem = es(e1(P, 'sldIdLst'), 'sldId').map((s) => prels[rid(s, 'id')]?.p).filter(Boolean), idDe = {};
  for (const [ix, p] of ordem.entries()) {
    const doc = await pac.xml(p); if (!doc) continue;
    const rels = await pac.rels(p), lay = await ctxLayout(porTipo(rels, 'slideLayout') || ''), S = doc.documentElement, cx = { ...lay, rels, mapa: mapaDe(ec(S, 'clrMapOvr', 'overrideClrMapping'), lay.mapa) };
    const tr = prof(S, 'transition'), tipo = tr && [...es(tr)].map((x) => x.localName).find((x) => x !== 'sndAc' && x !== 'extLst'), bg = fundoDe(doc, cx);
    const s = { id: uid(), layout: lay.chave, mestre: lay.chave, bg: bg ?? null, transition: tr ? TRANSICAO[tipo] || 'fade' : 'none', notes: '', els: await lerItens(ec(S, 'cSld', 'spTree'), { ...cx, anima: !!e1(S, 'timing') }) };
    if (JSON.stringify(cx.mapa) !== JSON.stringify(lay.tema.mapa)) s.mapa = cx.mapa;
    if (A(S, 'showMasterSp') != null && !sim(A(S, 'showMasterSp'))) s.semMestre = 1;
    if (A(S, 'show') != null && !sim(A(S, 'show'))) s.oculto = 1;
    const np = porTipo(rels, 'notesSlide'), nd = np && await pac.xml(np);
    if (nd) s.notes = reservas(nd).filter((x) => x.tipo === 'body').flatMap((x) => es(e1(x.n, 'txBody'), 'p').map((q) => [...q.getElementsByTagNameNS('*', '*')].map((t) => (t.localName === 't' ? t.textContent : t.localName === 'br' ? '\n' : '')).join(''))).join('\n').trim();
    animacoes(S, s);
    idDe[p] = s.id; deck.slides.push(s); deck.temaArq ||= lay.tema; pac.docs.delete(p);
    if (ix % 6 === 5) { aoAndar((ix + 1) / ordem.length); await new Promise((ok) => { setTimeout(ok); }); }
  }
  if (!deck.slides.length) throw new Error('nenhum slide encontrado.');
  for (const s of deck.slides) for (const e of s.els) if (e.link?.startsWith('#ppt')) { const id = idDe[e.link.slice(1)]; if (id) e.link = `#${id}`; else delete e.link; }
  // modelos do próprio arquivo, para os slides novos saírem iguais aos que já existem
  const mp = [...ctxs.values()][0].mp;
  for (const r of Object.values(await pac.rels(mp || ''))) {
    if (!r.tipo.endsWith('/slideLayout') || deck.layouts.length >= 24) continue;
    const c = await ctxLayout(r.p), cx = { ...c, rels: c.lr, propria: true, modelo: true }, els = [];
    for (const q of c.layPh) if (q.n.localName === 'sp' && /^(title|ctrTitle|subTitle|body|obj)$/.test(q.tipo)) { const e = lerSp(q.n, cx, []); if (e) { const tit = e.role === 'title', d = h('div', { html: e.html }); d.replaceChildren(d.firstElementChild); d.firstElementChild.textContent = tit ? 'Título' : 'Texto'; e.html = d.innerHTML; delete e.vazio; els.push(e); } }
    deck.layouts.push([c.chave, deck.mestres[c.chave].nome, els]);
  }
  const t = deck.temaArq, fundo = deck.mestres[deck.slides[0].mestre]?.bg;
  deck.temaArq = { nome: t.nome, cores: t.cores, mapa: t.mapa, maj: t.maj, min: t.min, bg: typeof fundo === 'string' ? fundo : '#ffffff', text: t.text, title: t.title, accent: t.cores.accent1, font: t.font, tfont: t.tfont };
  const usados = new Set([...deck.slides.map((s) => s.mestre), ...deck.layouts.map((l) => l[0])]); for (const c of Object.keys(deck.mestres)) if (!usados.has(c)) delete deck.mestres[c];
  await apertar(deck);
  return { deck, preparar: () => prepararTudo(deck, midias) };
}
/** Trata as imagens na ordem dos slides: extrai, reduz as enormes e mostra assim que ficam prontas. */
async function prepararTudo(deck, midias) {
  const txt = JSON.stringify(deck), lista = [...midias.values()].sort((a, b) => txt.indexOf(a.src) - txt.indexOf(b.src)); let i = 0;
  const uma = async (x) => {
    const id = x.src.slice(2), m = MIDIA.get(id); if (!m) return; // a janela já fechou
    try { m.blob = new Blob([await x.f.async('arraybuffer')], { type: m.mime }); } catch { m.url = semImagem('Imagem'); mostrarMidia(id); return; }
    await tratarMidia(id, x.alvo * 1.6);
  };
  await Promise.all([0, 1, 2].map(async () => { while (i < lista.length) await uma(lista[i++]); }));
}
/** Deixa uma imagem pronta para a tela. O que o navegador não sabe desenhar (EMF, TIFF…) vira um retângulo discreto, sem perder o original. */
export async function tratarMidia(id, alvo) {
  const m = MIDIA.get(id); if (!m?.blob) return;
  const tipo = m.blob.type;
  try {
    if (/emf|wmf/.test(tipo)) { const j = await dentroDoEmf(m.blob); if (!j) throw new Error('vetor'); m.cru = m.blob; m.blob = j; m.url = ''; }
    m.url ||= URL.createObjectURL(m.blob);
    await prepararImagem(m, alvo);
  } catch { m.url = semImagem({ 'image/tiff': 'TIFF', 'image/x-emf': 'EMF', 'image/x-wmf': 'WMF' }[tipo] || 'Imagem'); }
  mostrarMidia(id);
}
/** Muitos EMF/WMF são só uma foto embrulhada: procura um PNG ou JPEG dentro. */
async function dentroDoEmf(blob) {
  const b = new Uint8Array(await blob.arrayBuffer()), acha = (s, de = 0) => { for (let i = de; i < b.length - s.length; i++) { let j = 0; while (j < s.length && b[i + j] === s[j]) j++; if (j === s.length) return i; } return -1; };
  const p = acha([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]); if (p >= 0) { const f = acha([0x49, 0x45, 0x4e, 0x44], p); if (f > 0) return new Blob([b.slice(p, f + 8)], { type: 'image/png' }); }
  const j = acha([0xff, 0xd8, 0xff]); if (j >= 0) { let f = -1; for (let i = b.length - 2; i > j; i--) if (b[i] === 0xff && b[i + 1] === 0xd9) { f = i; break; } if (f > 0 && f - j > 500) return new Blob([b.slice(j, f + 2)], { type: 'image/jpeg' }); }
  return null;
}
/**
 * O texto tem de quebrar onde quebrava no original. Onde a fonte do arquivo não existe aqui, ou onde a caixa "ajusta a
 * forma ao texto" (a altura gravada diz quantas linhas havia), aproxima as letras só o bastante para caber. Vale só na tela.
 */
async function apertar(deck) {
  const t = deck.temaArq, alvo = [];
  for (const s of [...deck.slides, ...Object.values(deck.mestres)]) for (const e of s.els) if (e.html && e.st?.ox && !e.st.vert) { const falta = !temFonte(nomeFonte(e.st.font || (e.role === 'title' ? t.tfont : t.font))); if (falta || (e.st.fit === 's' && e.st.wrap !== false)) alvo.push([e, falta ? [-0.01, -0.02, -0.03, -0.045] : [-0.004, -0.01, -0.02, -0.03]]); }
  if (!alvo.length) return;
  const host = h('div.ap-slide', { style: { position: 'absolute', left: '-9999px', top: '0', width: '1280px', height: '10px', visibility: 'hidden', overflow: 'visible' } }); document.body.append(host);
  for (let i = 0; i < alvo.length; i += 60) {
    const lote = alvo.slice(i, i + 60); host.innerHTML = lote.map(([e]) => `<div class="ap-el" style="left:0;top:0;width:${e.w}px;height:${e.h}px">${textoHTML(e, t, e.type === 'shape' ? areaTexto(e) : undefined)}</div>`).join('');
    const meda = lote.map(([e], j) => { const cx = host.children[j].firstElementChild, tc = cx.firstElementChild, folga = (parseFloat(getComputedStyle(tc.firstElementChild || tc).lineHeight) || e.st.size) * 0.5; return [tc, () => (e.st.wrap === false ? tc.scrollWidth > cx.clientWidth + 2 : tc.offsetHeight > cx.clientHeight + folga || tc.scrollWidth > cx.clientWidth + 2)]; });
    meda.map(([, passa]) => passa()).forEach((sobra, j) => {
      if (!sobra) return; const [e, tentativas] = lote[j], [tc, passa] = meda[j];
      for (const v of tentativas) { tc.style.letterSpacing = `${v}em`; if (!passa()) { e.st.esp = v; return; } }
    });
    await new Promise((ok) => { setTimeout(ok); });
  }
  host.remove();
}

// ================================================================== animações e gráficos
const ENTRA = { 2: 'rise', 12: 'rise', 37: 'rise', 42: 'rise', 47: 'rise', 23: 'zoom', 31: 'zoom', 49: 'zoom', 53: 'zoom', 26: 'zoom' };
/** Efeitos de entrada e de saída por clique, do jeito que o app sabe tocar. `ord` é o clique (0 = sozinho, ao abrir o slide). */
function animacoes(S, s) {
  const t = e1(S, 'timing'); let ord = 0; const vistos = new Set();
  for (const c of t?.getElementsByTagNameNS('*', 'cTn') || []) {
    const classe = A(c, 'presetClass'); if (!classe) continue;
    if (A(c, 'nodeType') === 'clickEffect') ord++;
    const alvo = A(prof(c, 'spTgt'), 'spid'), k = `${classe}${alvo}`; if (!alvo || vistos.has(k) || !/^(entr|exit)$/.test(classe)) continue;
    vistos.add(k);
    for (const e of s.els) if (e.sp?.includes(alvo)) { if (classe === 'exit') e.sai = ord; else { e.ord = ord; e.anim = N(c, 'presetID') === 2 && N(c, 'presetSubtype') === 8 ? 'left' : ENTRA[N(c, 'presetID')] || 'fade'; } }
  }
  for (const e of s.els) delete e.sp;
}
const textoDe = (n) => es(n, 'p').map((p) => [...p.getElementsByTagNameNS('*', '*')].map((t) => (t.localName === 't' ? t.textContent : t.localName === 'br' ? '\n' : '')).join('')).join('\n').trim();
const pontos = (n) => { const r = prof(n, 'strCache') || prof(n, 'numCache') || prof(n, 'strLit') || prof(n, 'numLit') || prof(n, 'lvl'); if (!r) return null; const o = []; for (const p of es(r, 'pt')) o[N(p, 'idx')] = e1(p, 'v')?.textContent ?? ''; o.length = Math.max(o.length, N(e1(r, 'ptCount') || prof(n, 'ptCount'), 'val')); return { v: Array.from(o), fmt: e1(r, 'formatCode')?.textContent, num: /^num/.test(r.localName) }; };
const V = (n, nome, d) => A(e1(n, nome), 'val') ?? d;
const ligado = (n, nome, d = false) => { const c = e1(n, nome); return c ? A(c, 'val') == null || sim(A(c, 'val')) : d; };
const manual = (n) => { const m = ec(n, 'layout', 'manualLayout'); return m && e1(m, 'x') && e1(m, 'w') ? [...['x', 'y', 'w', 'h'].map((k) => f4(Number(V(m, k, 0)))), V(m, 'layoutTarget', 'outer')] : null; };
function lerGrafico(doc, cx) {
  const R = doc.documentElement, C = e1(R, 'chart'), PA = e1(C, 'plotArea'); if (!PA) return null;
  const mod = e1(R, 'clrMapOvr'); if (mod) cx = { ...cx, mapa: mapaDe(mod, cx.mapa) };
  const txt = (n, b) => { const r = lerR(ec(e1(n, 'txPr'), 'p', 'pPr', 'defRPr') || ec(n, 'tx', 'rich', 'p', 'pPr', 'defRPr'), {}, cx), q = lerR(ec(n, 'tx', 'rich', 'p', 'r', 'rPr'), r, cx); return { sz: q.sz ? f2(q.sz * cx.pt) : b.sz, c: q.c || b.c, f: q.f ? pilha(q.f) : b.f, b: q.b ?? b.b ?? false }; };
  const base = txt(R, { sz: f2(10 * cx.pt), c: cx.tema.cores[cx.mapa.tx1 || 'dk1'], f: pilha(cx.tema.min) }), acento = (i) => { const c = cx.tema.cores[`accent${(i % 6) + 1}`], v = Math.floor(i / 6); if (!v) return c; const q = rgbHsl(deHex(c)); return paraHex([...hslRgb([q[0], q[1], v === 1 ? q[2] * 0.6 : pin(0, q[2] * 0.8 + 0.2, 1)]), 1]); };
  const pinta = (n, d) => { const p = e1(n, 'spPr'), f = preench(p, cx), l = e1(p, 'ln') ? linha(e1(p, 'ln'), cx) : undefined; return { f: f === undefined ? d : f?.img ? d : f?.pat ? f.a : f, l: l === undefined ? undefined : l?.c ? [f2(l.w), typeof l.c === 'string' ? l.c : l.c.s[0][1], l.d && l.d !== 'solid' ? 1 : 0] : l && 'c' in l ? null : l ? [f2(l.w)] : null }; };
  const rot = (n, b) => { const d = e1(n, 'dLbls'); if (!d || ligado(d, 'delete')) return d ? null : b; const o = { v: ligado(d, 'showVal'), p: ligado(d, 'showPercent'), k: ligado(d, 'showCatName'), s: ligado(d, 'showSerName'), pos: V(d, 'dLblPos'), fmt: A(e1(d, 'numFmt'), 'formatCode'), sep: e1(d, 'separator')?.textContent, t: txt(d, base), fora: es(d, 'dLbl').filter((x) => ligado(x, 'delete')).map((x) => N(e1(x, 'idx'), 'val')) }; return o.v || o.p || o.k || o.s ? o : null; };
  let cats = null, fmtCat = null, total = 0; const plots = [];
  for (const g of es(PA)) {
    const [, t] = /^(bar|line|pie|doughnut|area|scatter|radar|bubble|stock|ofPie|surface)(?:3D)?Chart$/.exec(g.localName) || []; if (!t) continue;
    const tipo = t === 'bar' ? (V(g, 'barDir', 'col') === 'bar' ? 'bar' : 'col') : { ofPie: 'pie', stock: 'line', surface: 'area' }[t] || t, vary = ligado(g, 'varyColors', /pie|doughnut/.test(tipo)), dl = rot(g, null), varios = es(g, 'ser').length > 1;
    const ser = es(g, 'ser').map((s) => {
      const ix = N(e1(s, 'idx'), 'val', total), ct = pontos(e1(s, 'cat')), y = pontos(e1(s, 'val') || e1(s, 'yVal')), x = pontos(e1(s, 'xVal')), cor0 = acento(ix), p = pinta(s, cor0), mk = e1(s, 'marker'), sym = V(mk, 'symbol'); total++;
      if (ct && (!cats || ct.v.length > cats.length)) { cats = ct.v; fmtCat = ct.num ? ct.fmt : null; }
      const o = { n: pontos(e1(s, 'tx'))?.v[0] || ec(s, 'tx', 'v')?.textContent || `Série ${ix + 1}`, v: (y?.v || []).map((q) => (q == null || q === '' ? null : Number(q))), c: p.f, fmt: y?.fmt };
      if (x) o.x = x.v.map((q, i) => (x.num ? Number(q) : i + 1)); if (tipo === 'bubble') o.r = (pontos(e1(s, 'bubbleSize'))?.v || []).map(Number);
      if (/line|scatter|radar/.test(tipo)) { o.l = p.l === null ? null : [p.l?.[0] || f2(2.25 * cx.pt), p.l?.[1] || cor0, p.l?.[2] || 0]; o.c = o.l?.[1] || cor0; if (tipo === 'scatter' && /marker$/i.test(V(g, 'scatterStyle', '')) && !/line/i.test(V(g, 'scatterStyle', ''))) o.l = null; } else if (p.l) o.b = [p.l[0], p.l[1] || cor0];
      if (/line|scatter|radar/.test(tipo)) { const auto = !sym && (tipo === 'scatter' || ligado(g, 'marker', tipo === 'line' && !!mk) || V(g, 'radarStyle') === 'marker'); if ((sym && sym !== 'none') || auto) { const q = pinta(mk, o.c); o.mk = [sym && sym !== 'auto' ? sym : ['diamond', 'square', 'triangle', 'x', 'star', 'circle'][ix % 6], f2(Number(V(mk, 'size', 5)) * cx.pt), q.f ?? '#ffffff', q.l?.[1] || null]; } }
      if (ligado(s, 'smooth')) o.sm = 1; if (e1(s, 'explosion')) o.ex = N(e1(s, 'explosion'), 'val');
      const pt = {}; for (const d of es(s, 'dPt')) { const q = pinta(d, undefined), i = N(e1(d, 'idx'), 'val'); pt[i] = { ...(q.f !== undefined ? { c: q.f } : {}), ...(q.l ? { b: [q.l[0], q.l[1] || '#ffffff'] } : {}), ...(e1(d, 'explosion') ? { ex: N(e1(d, 'explosion'), 'val') } : {}) }; }
      if (vary && (!varios || /pie|doughnut/.test(tipo))) o.v.forEach((_, i) => { pt[i] = { c: acento(i), ...pt[i] }; });
      if (Object.keys(pt).length) o.pt = pt;
      const r = rot(s, dl); if (r) o.dl = r;
      return o;
    });
    if (ser.length) plots.push({ t: tipo, g: V(g, 'grouping', 'standard'), gap: Number(V(g, 'gapWidth', 150)), ov: Number(V(g, 'overlap', /tacked/.test(V(g, 'grouping', '')) ? 100 : 0)), hole: Number(V(g, 'holeSize', 50)), ang: Number(V(g, 'firstSliceAng', 0)), ...(V(g, 'radarStyle') === 'filled' ? { cheio: 1 } : {}), ax: es(g, 'axId').map((a) => A(a, 'val')), ser });
  }
  if (!plots.length) return null;
  const eixos = {}; for (const a of es(PA)) if (/Ax$/.test(a.localName)) {
    const s = e1(a, 'scaling'), g = e1(a, 'majorGridlines'), t = e1(a, 'title'), l = pinta(a).l, n = (x, y) => (e1(x, y) ? Number(V(x, y)) : undefined), gl = g && pinta(g).l;
    eixos[V(a, 'axId')] = { t: a.localName === 'valAx' ? 'val' : 'cat', pos: V(a, 'axPos', 'b'), del: ligado(a, 'delete'), rev: V(s, 'orientation') === 'maxMin', min: n(s, 'min'), max: n(s, 'max'), log: n(s, 'logBase'), maj: n(a, 'majorUnit'), fmt: A(e1(a, 'numFmt'), 'formatCode'), fonte: sim(A(e1(a, 'numFmt'), 'sourceLinked')) || !e1(a, 'numFmt'), lbl: V(a, 'tickLblPos', 'nextTo'), meio: V(a, 'crossBetween', 'between'), cruza: V(a, 'crossAx'), tk: V(a, 'majorTickMark', 'out'), tx: txt(a, base), ...(g ? { g: gl === null ? null : [gl?.[0] || f2(0.75 * cx.pt), gl?.[1] || '#868686', gl?.[2] || 0] } : {}), l: l === null ? null : [l?.[0] || f2(0.75 * cx.pt), l?.[1] || '#868686'], ...(t ? { tit: { t: textoDe(ec(t, 'tx', 'rich')) || pontos(e1(t, 'tx'))?.v[0] || 'Título do eixo', ...txt(t, { ...base, b: true }) } } : {}) };
  }
  const eixoCat = Object.values(eixos).find((e) => e.t === 'cat' && !e.del);
  if (fmtCat && cats) cats = cats.map((c) => formatar(c, (!eixoCat?.fonte && eixoCat?.fmt) || fmtCat));
  const T = e1(C, 'title'), so = plots.length === 1 && plots[0].ser.length === 1, tit = T ? { t: textoDe(ec(T, 'tx', 'rich')) || pontos(e1(T, 'tx'))?.v[0] || (so ? plots[0].ser[0].n : 'Título do gráfico'), ...txt(T, { ...base, sz: f2(base.sz * 1.2), b: true }), ov: ligado(T, 'overlay'), lay: manual2(T) } : so && !ligado(C, 'autoTitleDeleted') ? { t: plots[0].ser[0].n, ...base, sz: f2(base.sz * 1.2), b: true } : null;
  const L = e1(C, 'legend'), area = pinta(R, null), pa = pinta(PA, null);
  return { t: base, cats: cats || [], plots, eixos, tit, leg: L ? { pos: V(L, 'legendPos', 'r'), ov: ligado(L, 'overlay'), lay: manual(L), fora: es(L, 'legendEntry').filter((x) => ligado(x, 'delete')).map((x) => N(e1(x, 'idx'), 'val')), ...txt(L, base) } : null, lay: manual(PA), bg: area.f, bo: area.l?.[1] ? area.l : null, pbg: pa.f };
}
const manual2 = (n) => { const m = ec(n, 'layout', 'manualLayout'); return m && e1(m, 'x') ? [f4(Number(V(m, 'x', 0))), f4(Number(V(m, 'y', 0)))] : null; };
async function guardaGrafico(doc, p, cx) {
  const rels = await cx.pac.rels(p), R = doc.documentElement, rel = []; for (const n of es(R)) if (n.localName === 'userShapes') n.remove();
  let xml = new XMLSerializer().serializeToString(doc);
  for (const [id, r] of Object.entries(rels)) { if (!xml.includes(`"${id}"`)) continue; const f = r.p && cx.pac.arq(r.p); if (f) rel.push([id, r.tipo, novaMidia(await f.async('blob'), { mime: MIMES[extDe(r.p)] || 'application/octet-stream' }), extDe(r.p)]); else xml = xml.replace(new RegExp(`<c:externalData[^>]*"${id}"[\\s\\S]*?</c:externalData>`), ''); }
  return { xml, rel };
}
/** Formata um número no padrão do Excel mais comum (milhar, casas, %, moeda, data). */
function formatar(v, fmt) {
  const n = Number(v); if (v === '' || v == null || Number.isNaN(n)) return String(v ?? '');
  const f = String(fmt || 'General').split(';')[n < 0 && String(fmt).split(';')[1] ? 1 : 0].replace(/\[[^\]]*\]|_.|\*./g, '');
  if (/^(general|@|geral)?$/i.test(f.trim())) return Number(n.toPrecision(10)).toLocaleString('pt-BR', { maximumFractionDigits: 6, useGrouping: false });
  const puro = f.replace(/"[^"]*"/g, '');
  if (/[ymd]/i.test(puro) && !/[#0]/.test(puro)) { const d = new Date(Math.round((n - 25569) * 864e5)), z = (x) => String(x).padStart(2, '0'), mes = (o) => d.toLocaleDateString('pt-BR', { month: o, timeZone: 'UTC' }).replace('.', ''); return f.replace(/"([^"]*)"|\\(.)|yyyy|yy|mmmm|mmm|mm|m|dd|d|hh|h|ss/gi, (t, a, b) => a ?? b ?? { yyyy: d.getUTCFullYear(), yy: z(d.getUTCFullYear() % 100), mmmm: mes('long'), mmm: mes('short'), mm: z(d.getUTCMonth() + 1), m: d.getUTCMonth() + 1, dd: z(d.getUTCDate()), d: d.getUTCDate(), hh: z(d.getUTCHours()), h: d.getUTCHours(), ss: z(d.getUTCSeconds()) }[t.toLowerCase()]); }
  const m = /[#0?][#0?,.]*/.exec(puro); if (!m) return f.replace(/"/g, '');
  const casas = (m[0].split('.')[1] || '').replace(/[^0#?]/g, '').length, fim = /,+$/.exec(m[0])?.[0].length || 0, x = (Math.abs(n) * (/%/.test(puro) ? 100 : 1)) / 1000 ** fim, s = x.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas, useGrouping: /,[#0]/.test(m[0]) });
  const [a, b] = [f.slice(0, f.indexOf(m[0])), f.slice(f.indexOf(m[0]) + m[0].length)].map((t) => t.replace(/["\\]/g, '')); return `${n < 0 && !String(fmt).split(';')[1] ? '-' : ''}${a}${s}${b}`;
}
const largTx = (s, t) => { tela ||= document.createElement('canvas').getContext('2d'); tela.font = `${t.b ? 700 : 400} ${t.sz}px ${t.f}`; return Math.max(...String(s).split('\n').map((l) => tela.measureText(l).width)); };
/** Mínimo, máximo e marcas de um eixo de valores, com passos redondos (1, 2 ou 5). */
function escala(min, max, comprimento, sz, e) {
  if (!(max > min)) { max = min > 0 ? min : max + 1; min = Math.min(0, min); }
  const folga = (max - min) / 2;
  let lo = e.min ?? (min >= 0 && (max - min) / max > 1 / 6 ? 0 : min < 0 || min < folga ? Math.min(0, min) : min - folga);
  let hi = e.max ?? (max <= 0 ? 0 : max + (max - Math.min(lo, min)) * 0.05);
  if (hi <= lo) hi = lo + 1;
  let u = e.maj;
  if (!u) {
    const alvo = pin(2, Math.floor(comprimento / (sz * 1.5)), 12), b = 10 ** Math.floor(Math.log10((hi - lo) / alvo));
    u = [1, 2, 5, 10, 20].map((m) => m * b).find((q) => (hi - lo) / q <= alvo) || b * 10;
  }
  if (e.min == null) lo = Math.floor(lo / u + 1e-9) * u;
  if (e.max == null) hi = Math.ceil(hi / u - 1e-9) * u;
  const t = [];
  for (let v = lo; v <= hi + u * 1e-6 && t.length < 60; v += u) t.push(Math.abs(v) < u * 1e-9 ? 0 : Number(v.toPrecision(12)));
  return { lo, hi, t };
}
function marca([s, z, c, b], x, y) {
  const r = z / 2, at = `fill="${c}"${b ? ` stroke="${b}" stroke-width="1"` : ''}`;
  if (s === 'square') return `<rect x="${f2(x - r)}" y="${f2(y - r)}" width="${z}" height="${z}" ${at}/>`;
  if (s === 'diamond') return `<path d="${pol(x, y - r * 1.25, x + r * 1.25, y, x, y + r * 1.25, x - r * 1.25, y)}" ${at}/>`;
  if (s === 'triangle') return `<path d="${pol(x, y - r, x + r, y + r, x - r, y + r)}" ${at}/>`;
  const mais = lin(x - r, y, x + r, y), riscos = { plus: mais + lin(x, y - r, x, y + r), dash: mais, x: 1, star: 1 }[s];
  if (riscos) return `<path d="${riscos === 1 ? lin(x - r, y - r, x + r, y + r) + lin(x + r, y - r, x - r, y + r) : riscos}" stroke="${b || c}" stroke-width="${f2(Math.max(1, z / 5))}" fill="none"/>`;
  return `<circle cx="${f2(x)}" cy="${f2(y)}" r="${f2(r)}" ${at}/>`;
}
const curva = (p) => {
  const c = cam().M(...p[0]);
  for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], d = p[i + 1], e = p[i + 2] || d; c.C(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, d[0], d[1]); }
  return `${c}`;
};
const ehSetor = (ch) => /pie|doughnut/.test(ch.plots[0].t);
/** Texto do rótulo de um ponto: série, categoria, valor e porcentagem, conforme o gráfico pede. */
function rotulo(ch, s, i) {
  const d = s.dl; if (!d || d.fora?.includes(i)) return '';
  const total = s.v.reduce((a, b) => a + Math.abs(b || 0), 0) || 1, p = [];
  if (d.s) p.push(s.n);
  if (d.k) p.push(ch.cats[i] ?? '');
  if (d.v) p.push(formatar(s.v[i], d.fmt || s.fmt));
  if (d.p) p.push(formatar(Math.abs(s.v[i] || 0) / total, /%/.test(d.fmt || '') ? d.fmt : '0%'));
  return p.join(d.sep || (p.length > 1 && ehSetor(ch) ? '\n' : '; '));
}

/** Desenha um gráfico em SVG. `fill(valor, caixa)` resolve degradês e devolve [atributo, defs]. */
export function graficoSVG(el, fill = (c) => [c?.s ? c.s[0][1] : c || 'none', '']) {
  const { ch, w, h: H } = el, pad = Math.max(4, Math.min(w, H) * 0.02);
  // q é o quadro: o que falta ocupar (x0…y1), a saída e as ferramentas de desenho
  const q = {
    ch, w, H, pad, x0: pad, y0: pad, x1: w - pad, y1: H - pad, out: [], defs: '',
    cor(c, caixa) { const [a, d] = fill(c, caixa || [0, 0, w, H]); q.defs += d; return a; },
    poe(x) { q.out.push(x); },
    traco(pts, l) { if (l) q.poe(`<path d="${lin(...pts)}" stroke="${l[1]}" stroke-width="${l[0]}" fill="none"${l[2] ? ' stroke-dasharray="4 3"' : ''}/>`); },
    texto(s, x, y, t, { a = 'middle', r } = {}) {
      const ls = String(s).split('\n'), dentro = ls.length > 1 ? ls.map((l, i) => `<tspan x="${f2(x)}" dy="${i ? f2(t.sz * 1.2) : 0}">${escHTML(l)}</tspan>`).join('') : escHTML(s);
      q.poe(`<text x="${f2(x)}" y="${f2(y)}" font-size="${t.sz}" fill="${t.c}" font-family="${t.f}"${t.b ? ' font-weight="700"' : ''} text-anchor="${a}"${r ? ` transform="rotate(${r} ${f2(x)} ${f2(y)})"` : ''}>${dentro}</text>`);
    },
  };
  if (ch.bg || ch.bo) q.poe(`<rect width="${w}" height="${H}" fill="${q.cor(ch.bg)}"${ch.bo ? ` stroke="${ch.bo[1]}" stroke-width="${ch.bo[0]}"` : ''}/>`);
  const { tit } = ch;
  if (tit) {
    if (tit.lay) q.texto(tit.t, tit.lay[0] * w, tit.lay[1] * H + tit.sz, tit, { a: 'start' }); else q.texto(tit.t, w / 2, q.y0 + tit.sz * 1.15, tit);
    if (!tit.ov) q.y0 += tit.sz * (1.2 * tit.t.split('\n').length + 0.55);
  }
  if (ch.leg) legenda(q);
  const M = ch.lay; // posição gravada no arquivo
  if (M && (ehSetor(ch) || M[4] === 'outer')) Object.assign(q, { x0: M[0] * w, y0: M[1] * H, x1: (M[0] + M[2]) * w, y1: (M[1] + M[3]) * H });
  if (ehSetor(ch)) setores(q); else if (ch.plots[0].t === 'radar') radar(q); else comEixos(q);
  return `<svg class="ap-svg" width="${w}" height="${H}" viewBox="0 0 ${w} ${H}"><defs>${q.defs}</defs>${q.out.join('')}</svg>`;
}

function legenda(q) {
  const { ch: { leg, plots, cats }, w, H, pad } = q, s0 = plots[0].ser[0];
  let itens = ehSetor(q.ch) ? (cats.length ? cats : s0.v.map((_, i) => String(i + 1))).map((c, i) => [c, s0.pt?.[i]?.c ?? s0.c]) : plots.flatMap((p) => p.ser.map((s) => [s.n, s.c, s.l !== undefined ? s : null]));
  itens = itens.filter((_, i) => !leg.fora.includes(i));
  const lado = /^(r|l|tr)$/.test(leg.pos), quad_ = leg.sz * 0.5, vao = leg.sz * 0.45, chave_ = itens.some((i) => i[2]) ? leg.sz * 1.8 : quad_;
  if (/^[rl]$/.test(leg.pos) && plots[0].t === 'bar') itens.reverse();
  const item = ([n, c, s], x, y) => {
    if (s?.l) q.poe(`<path d="${lin(x, y, x + chave_, y)}" stroke="${s.l[1]}" stroke-width="${s.l[0]}" fill="none"/>`);
    if (s?.mk) q.poe(marca(s.mk, x + chave_ / 2, y));
    if (!s) q.poe(`<rect x="${f2(x + (chave_ - quad_) / 2)}" y="${f2(y - quad_ / 2)}" width="${f2(quad_)}" height="${f2(quad_)}" fill="${q.cor(c, [x, y - quad_ / 2, x + quad_, y + quad_ / 2])}"/>`);
    q.texto(n, x + chave_ + vao, y + leg.sz * 0.35, leg, { a: 'start' });
  };
  if (lado) {
    const lw = Math.min(w * 0.45, Math.max(...itens.map((i) => largTx(i[0], leg))) + chave_ + vao + leg.sz * 0.3), passo = leg.sz * 1.45;
    const x = leg.lay ? leg.lay[0] * w + 3 : leg.pos === 'l' ? q.x0 : q.x1 - lw, meio = leg.lay ? (leg.lay[1] + leg.lay[3] / 2) * H : (q.y0 + q.y1) / 2;
    itens.forEach((i, k) => item(i, x, leg.pos === 'tr' ? q.y0 + passo * (k + 0.5) : meio + (k - (itens.length - 1) / 2) * passo));
    if (!leg.ov) { if (leg.pos === 'l') q.x0 += lw + pad; else q.x1 -= lw + pad; }
    return;
  }
  const linhas = [[]], passo = leg.sz * 1.4, vaoItem = leg.sz * 1.1; let largura = 0;
  for (const i of itens) {
    const l = largTx(i[0], leg) + chave_ + vao + vaoItem;
    if (largura + l > w - pad * 2 && linhas.at(-1).length) { linhas.push([]); largura = 0; }
    linhas.at(-1).push([i, l]); largura += l;
  }
  const alto = passo * linhas.length, y = leg.lay ? leg.lay[1] * H + passo / 2 : leg.pos === 't' ? q.y0 + passo / 2 : q.y1 - alto + passo / 2;
  linhas.forEach((l, k) => { let x = (w - l.reduce((s, i) => s + i[1], 0) + vaoItem) / 2; for (const [i, larg] of l) { item(i, x, y + k * passo); x += larg; } });
  if (!leg.ov) { if (leg.pos === 't') q.y0 += alto + pad; else q.y1 -= alto + pad * 0.6; }
}

/** Pizza e rosca. */
function setores(q) {
  const { ch, x0, y0, x1, y1 } = q, P = ch.plots[0], pizza = P.t === 'pie', s0 = P.ser[0], cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const porFora = pizza && s0.dl?.pos === 'outEnd' ? s0.v.map((_, i) => rotulo(ch, s0, i)).filter(Boolean) : [], t0 = s0.dl?.t;
  const solta = Math.max(0, s0.ex || 0, ...Object.values(s0.pt || {}).map((p) => p.ex || 0)) / 100;
  const R = Math.max(10, Math.min((x1 - x0) / 2 - (porFora.length ? Math.max(...porFora.map((r) => largTx(r, t0))) + t0.sz : 0), (y1 - y0) / 2 - (porFora.length ? t0.sz * 1.8 : 0)) * 0.97) / (1 + solta);
  const furo = pizza ? 0 : (R * P.hole) / 100, anel = (R - furo) / (pizza ? 1 : P.ser.length);
  P.ser.slice(0, pizza ? 1 : 9).forEach((s, k) => {
    const ri = furo + k * anel, re = pizza ? R : ri + anel, total = s.v.reduce((a, b) => a + Math.abs(b || 0), 0) || 1;
    const cada = (f) => { let a = P.ang - 90; s.v.forEach((v, i) => { const g = (Math.abs(v || 0) / total) * 360; if (g) f(i, a, g); a += g; }); };
    cada((i, a, g) => {
      const m = (a + g / 2) * RAD, ex = ((s.pt?.[i]?.ex ?? s.ex ?? 0) / 100) * R, ox = cx + ex * Math.cos(m), oy = cy + ex * Math.sin(m), Q = (r, ang) => [ox + r * Math.cos(ang * RAD), oy + r * Math.sin(ang * RAD)], b = s.pt?.[i]?.b || s.b;
      const d = g > 359.9 ? elp(ox, oy, re, re) + (ri ? elp(ox, oy, ri, ri, 1) : '') : ri ? cam().M(...Q(re, a)).A(re, re, a, g).L(...Q(ri, a + g)).A(ri, ri, a + g, -g).Z() : cam().M(ox, oy).L(...Q(re, a)).A(re, re, a, g).Z();
      q.poe(`<path d="${d}" fill="${q.cor(s.pt?.[i]?.c ?? s.c, [cx - R, cy - R, cx + R, cy + R])}"${b ? ` stroke="${b[1]}" stroke-width="${b[0]}" stroke-linejoin="round"` : ''} fill-rule="evenodd"/>`);
    });
    cada((i, a, g) => {
      const r = rotulo(ch, s, i); if (!r) return;
      const m = (a + g / 2) * RAD, { t, pos } = s.dl, fora = pos === 'outEnd' && !ri, d = ri ? (ri + re) / 2 : fora ? re + t.sz * 0.9 : pos === 'inEnd' ? re - t.sz * 1.1 : re * 0.62;
      q.texto(r, cx + d * Math.cos(m) + (fora ? (Math.cos(m) * largTx(r, t)) / 2 : 0), cy + d * Math.sin(m) + t.sz * (0.35 - (r.split('\n').length - 1) * 0.6), t);
    });
  });
}

const SEM_EIXO = (ch) => ({ tx: ch.t, del: true, lbl: 'none', l: null, meio: 'between' });
const categorias = (ch) => Array.from({ length: Math.max(ch.cats.length, ...ch.plots.flatMap((p) => p.ser.map((s) => s.v.length)), 1) }, (_, i) => String(ch.cats[i] ?? i + 1));
function radar(q) {
  const { ch, x0, y0, x1, y1 } = q, P = ch.plots[0], acha = (t) => P.ax.map((a) => ch.eixos[a]).find((e) => e?.t === t), e = acha('val') || SEM_EIXO(ch), t = acha('cat')?.tx || ch.t, cats = categorias(ch);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2 + t.sz * 0.3, R = Math.min(x1 - x0, y1 - y0) / 2 - t.sz * 1.4, todos = ch.plots.flatMap((p) => p.ser.flatMap((s) => s.v)).filter((v) => v != null), E = escala(Math.min(...todos), Math.max(...todos), R, e.tx.sz, e);
  const ang = (i) => ((i * 360) / cats.length - 90) * RAD, Q = (v, i) => { const r = ((v - E.lo) / (E.hi - E.lo)) * R; return [cx + r * Math.cos(ang(i)), cy + r * Math.sin(ang(i))]; }, grade_ = e.g || [0.75, '#c8c8c8'];
  for (const v of E.t) if (v > E.lo) q.poe(`<path d="${pol(...cats.flatMap((_, i) => Q(v, i)))}" fill="none" stroke="${grade_[1]}" stroke-width="${grade_[0]}"/>`);
  cats.forEach((c, i) => {
    const [x, y] = Q(E.hi, i), co = Math.cos(ang(i)); q.traco([cx, cy, x, y], grade_);
    q.texto(c, x + co * t.sz * 0.6, y + Math.sin(ang(i)) * t.sz * 0.8 + t.sz * 0.35, t, { a: Math.abs(co) < 0.1 ? 'middle' : co > 0 ? 'start' : 'end' });
  });
  if (!e.del && e.lbl !== 'none') for (const v of E.t) q.texto(formatar(v, e.fonte ? P.ser[0].fmt : e.fmt), cx - e.tx.sz * 0.3, Q(v, 0)[1] + e.tx.sz * 0.35, e.tx, { a: 'end' });
  for (const p of ch.plots) for (const s of p.ser) {
    const pts = s.v.map((v, i) => Q(v ?? E.lo, i));
    q.poe(`<path d="${pol(...pts.flat())}" fill="${p.cheio ? s.c : 'none'}"${p.cheio ? ' fill-opacity=".75"' : ''} stroke="${s.l?.[1] || s.c}" stroke-width="${s.l?.[0] || 2}"/>`);
    if (s.mk) pts.forEach((z) => q.poe(marca(s.mk, ...z)));
  }
}

/** Colunas, barras, linhas, áreas, dispersão e bolhas. */
function comEixos(q) {
  const { ch, w, H, pad } = q, { plots, eixos, leg } = ch, M = ch.lay, interno = M?.[4] === 'inner', xy = /scatter|bubble/.test(plots[0].t), deitado = plots[0].t === 'bar', cats = categorias(ch), nCat = cats.length, nada = SEM_EIXO(ch);
  const doPlot = (p, f) => p.ax.map((a) => eixos[a]).find((e) => e && f(e)) || nada;
  const eixoV = (p) => doPlot(p, xy ? (e) => /^[lr]$/.test(e.pos) : (e) => e.t === 'val'), eC = xy ? doPlot(plots[0], (e) => /^[bt]$/.test(e.pos)) : doPlot(plots[0], (e) => e.t === 'cat'), prim = eixoV(plots[0]);
  const empilha = (p) => /tacked/.test(p.g), mostra = (e) => !e.del && e.lbl !== 'none', naDireita = (e) => e.pos === 'r';
  // 1. faixa de dados e marcas de cada eixo de valores
  const faixas = new Map(), comp = (deitado ? q.x1 - q.x0 : q.y1 - q.y0) * 0.85;
  for (const p of plots) {
    const e = eixoV(p), f = faixas.get(e) || { min: Infinity, max: -Infinity, fmt: p.ser[0].fmt }, junta = (...v) => { f.min = Math.min(f.min, ...v); f.max = Math.max(f.max, ...v); }; faixas.set(e, f);
    if (empilha(p)) cats.forEach((_, i) => {
      const v = p.ser.map((s) => s.v[i] || 0), soma = (g) => v.filter(g).reduce((a, b) => a + b, 0), total = p.g === 'percentStacked' ? v.reduce((a, b) => a + Math.abs(b), 0) || 1 : 1;
      junta(soma((x) => x > 0) / total, soma((x) => x < 0) / total); if (p.g === 'percentStacked') f.pc = true;
    }); else for (const s of p.ser) for (const v of s.v) if (v != null) junta(v);
    if (/bar|col|area/.test(p.t)) f.min = Math.min(0, f.min);
  }
  for (const [e, f] of faixas) {
    if (f.pc) {
      f.lo = e.min ?? (f.min < 0 ? -1 : 0); f.hi = e.max ?? 1; f.t = []; f.fmt = /%/.test(e.fmt || '') ? e.fmt : '0%';
      for (let v = f.lo; v <= f.hi + 0.001; v += e.maj || (comp / 0.85 / e.tx.sz > 16 ? 0.1 : 0.2)) f.t.push(Number(v.toFixed(4)));
    } else Object.assign(f, escala(f.min, f.max, comp, e.tx.sz * (deitado ? 1.6 : 1), e));
    f.rot = f.t.map((v) => formatar(v, f.pc || e.fonte ? f.fmt : e.fmt));
  }
  const F0 = faixas.get(prim), sec = [...faixas.keys()].find((e) => e !== prim), largRot = (e) => Math.max(...faixas.get(e).rot.map((r) => largTx(r, e.tx))) + e.tx.sz * 0.6;
  let eixoX = null;
  if (xy) { const v = plots.flatMap((p) => p.ser.flatMap((s) => s.x || s.v.map((_, i) => i + 1))).filter(Number.isFinite); eixoX = escala(Math.min(...v), Math.max(...v), (q.x1 - q.x0) * 0.8, eC.tx.sz * 2, eC); }
  // 2. espaço para títulos e rótulos dos eixos
  if (interno) Object.assign(q, { x0: M[0] * w, y0: M[1] * H, x1: (M[0] + M[2]) * w, y1: (M[1] + M[3]) * H });
  else {
    if (prim.tit) { const e = prim.tit.sz * 1.5; if (deitado) q.y1 -= e; else if (naDireita(prim)) q.x1 -= e; else q.x0 += e; }
    if (eC.tit) { if (deitado) q.x0 += eC.tit.sz * 1.5; else q.y1 -= eC.tit.sz * 1.5; }
    if (mostra(prim)) { if (deitado) q.y1 -= prim.tx.sz * 1.5; else if (naDireita(prim)) q.x1 -= largRot(prim); else q.x0 += largRot(prim); }
    if (sec && mostra(sec)) { if (naDireita(sec)) q.x1 -= largRot(sec); else q.x0 += largRot(sec); }
    if (xy && !eC.del) q.y1 -= eC.tx.sz * 1.5;
    if (!deitado) q.y0 += mostra(prim) ? prim.tx.sz * 0.4 : 2;
  }
  const temC = mostra(eC) && !xy, tc = eC.tx; let passo = 1, gira = 0, linhas = cats.map((c) => [c]);
  if (temC && deitado && !interno) q.x0 += Math.min(w * 0.4, Math.max(...cats.map((c) => largTx(c, tc))) + tc.sz * 0.6);
  if (temC && !deitado) { // categorias longas: quebram em até três linhas; se ainda não couberem, giram
    const cw = (q.x1 - q.x0) / nCat, maior = Math.max(...cats.map((c) => largTx(c, tc)));
    linhas = cats.map((c) => { const ls = ['']; for (const p of c.split(/\s+/)) { const z = ls.at(-1) ? `${ls.at(-1)} ${p}` : p; if (largTx(z, tc) <= cw * 0.95 || !ls.at(-1)) ls[ls.length - 1] = z; else ls.push(p); } return ls; });
    if (linhas.some((l) => l.length > 3 || l.some((z) => largTx(z, tc) > cw * 1.02))) { linhas = cats.map((c) => [c]); if (maior > cw) { gira = -45; passo = Math.max(1, Math.ceil((tc.sz * 1.3) / cw)); } }
    if (!interno) q.y1 -= gira ? Math.min(H * 0.3, maior * 0.71 + tc.sz) : tc.sz * (1.2 * Math.max(...linhas.map((l) => l.length)) + 0.4);
  }
  // 3. posições
  const { x0, y0, x1, y1 } = q, W = x1 - x0, A_ = y1 - y0, noMeio = !xy && !(plots.every((p) => /line|area/.test(p.t)) && prim.meio === 'midCat'), passoC = (deitado ? A_ : W) / (noMeio ? nCat : Math.max(1, nCat - 1)), inverte = deitado ? !eC.rev : eC.rev;
  const g = {
    deitado, inverte, passoC, nCat,
    val: (f, v, e) => { let k = (v - f.lo) / (f.hi - f.lo || 1); if (e.rev) k = 1 - k; return deitado ? x0 + k * W : y1 - k * A_; },
    cat: (i) => (deitado ? y0 : x0) + ((inverte ? nCat - 1 - i : i) + (noMeio ? 0.5 : 0)) * passoC,
    x: (v) => x0 + ((v - eixoX.lo) / (eixoX.hi - eixoX.lo || 1)) * W,
    rotulos: [],
  };
  const zero = (f, e) => g.val(f, pin(f.lo, 0, f.hi), e), base = zero(F0, prim), naVal = (p, a, b) => (deitado ? [p, a, p, b] : [a, p, b, p]), naCat = (p, a, b) => (deitado ? [a, p, b, p] : [p, a, p, b]);
  // 4. fundo, linhas de grade e dados
  if (ch.pbg) q.poe(`<rect x="${f2(x0)}" y="${f2(y0)}" width="${f2(W)}" height="${f2(A_)}" fill="${q.cor(ch.pbg, [x0, y0, x1, y1])}"/>`);
  if (prim.g) for (const v of F0.t) q.traco(naVal(g.val(F0, v, prim), deitado ? y0 : x0, deitado ? y1 : x1), prim.g);
  if (eC.g && !xy) for (let i = 0; i <= nCat; i++) q.traco(naCat((deitado ? y0 : x0) + i * passoC, deitado ? x0 : y0, deitado ? x1 : y1), eC.g);
  if (eC.g && xy) for (const v of eixoX.t) q.traco([g.x(v), y0, g.x(v), y1], eC.g);
  const ordem = ['area', 'col', 'bar', 'line'];
  for (const p of [...plots].sort((a, b) => ordem.indexOf(a.t) - ordem.indexOf(b.t))) {
    const e = eixoV(p), f = faixas.get(e), total = p.g === 'percentStacked' ? cats.map((_, i) => p.ser.reduce((a, s) => a + Math.abs(s.v[i] || 0), 0) || 1) : null;
    (/col|bar/.test(p.t) ? barras : xy ? pontosXY : linhasAreas)(q, p, g, f, e, empilha(p), total, zero(f, e));
  }
  // 5. eixos, marcas, rótulos e títulos
  if (!eC.del) q.traco(xy ? [x0, y1, x1, y1] : deitado ? [base, y0, base, y1] : [x0, base, x1, base], eC.l);
  if (!prim.del) q.traco(deitado ? [x0, y1, x1, y1] : naDireita(prim) ? [x1, y0, x1, y1] : [x0, y0, x0, y1], prim.l);
  if (!prim.del && prim.tk !== 'none') for (const v of F0.t) { const p = g.val(F0, v, prim); q.traco(deitado ? [p, y1, p, y1 + 4] : naDireita(prim) ? [x1, p, x1 + 4, p] : [x0 - 4, p, x0, p], prim.l); }
  if (temC && eC.tk !== 'none') for (let i = 0; i <= (noMeio ? nCat : nCat - 1); i++) q.traco(deitado ? [base - 4, y0 + i * passoC, base, y0 + i * passoC] : [x0 + i * passoC, base, x0 + i * passoC, base + 4], eC.l);
  const escreveV = (e) => { const f = faixas.get(e), t = e.tx, d = naDireita(e); f.t.forEach((v, i) => { const p = g.val(f, v, e); if (deitado) q.texto(f.rot[i], p, y1 + t.sz * 1.3, t); else q.texto(f.rot[i], d ? x1 + t.sz * 0.5 : x0 - t.sz * 0.5, p + t.sz * 0.35, t, { a: d ? 'start' : 'end' }); }); };
  if (mostra(prim)) escreveV(prim);
  if (sec && mostra(sec)) { const x = naDireita(sec) ? x1 : x0; q.traco([x, y0, x, y1], sec.l); escreveV(sec); }
  if (xy && mostra(eC)) eixoX.t.forEach((v) => q.texto(formatar(v, eC.fonte ? null : eC.fmt), g.x(v), y1 + tc.sz * 1.3, tc));
  if (temC) {
    const p = eC.lbl === 'low' ? (deitado ? x0 : y1) : base;
    cats.forEach((c, i) => { if (i % passo) return; if (deitado) q.texto(c, p - tc.sz * 0.5, g.cat(i) + tc.sz * 0.35, tc, { a: 'end' }); else if (gira) q.texto(c, g.cat(i) + tc.sz * 0.35, p + tc.sz * 1.1, tc, { a: 'end', r: gira }); else q.texto(linhas[i].join('\n'), g.cat(i), p + tc.sz * 1.25, tc); });
  }
  const aoLado = deitado ? eC.tit : prim.tit, embaixo = deitado ? prim.tit : eC.tit;
  if (aoLado) q.texto(aoLado.t, pad + aoLado.sz * 0.9, (y0 + y1) / 2, aoLado, { r: -90 });
  if (embaixo) q.texto(embaixo.t, (x0 + x1) / 2, Math.min(H - pad, leg?.pos === 'b' ? y1 + embaixo.sz * 3 : H - pad), embaixo);
  for (const r of g.rotulos) q.texto(...r);
}
function barras(q, p, g, f, e, empilhada, total) {
  const n = empilhada ? 1 : p.ser.length, o = p.ov / 100, bw = g.passoC / (n - (n - 1) * o + p.gap / 100), ini = -(bw * (n - (n - 1) * o)) / 2, sobe = [], desce = [];
  p.ser.forEach((s, k) => s.v.forEach((v0, i) => {
    if (v0 == null) return;
    const v = total ? v0 / total[i] : v0, pilha_ = v >= 0 ? sobe : desce, de = empilhada ? pilha_[i] || 0 : Math.max(f.lo, Math.min(0, f.hi)), ate = empilhada ? de + v : v; if (empilhada) pilha_[i] = ate;
    const a = g.val(f, pin(f.lo, de, f.hi), e), b = g.val(f, pin(f.lo, ate, f.hi), e), vez = empilhada ? 0 : g.deitado && g.inverte ? n - 1 - k : k, c = g.cat(i) + ini + vez * bw * (1 - o);
    const [x, y, w, h_] = g.deitado ? [Math.min(a, b), c, Math.abs(b - a), bw] : [c, Math.min(a, b), bw, Math.abs(b - a)], borda = s.pt?.[i]?.b || s.b;
    q.poe(`<rect x="${f2(x)}" y="${f2(y)}" width="${f2(w)}" height="${f2(h_)}" fill="${q.cor(s.pt?.[i]?.c ?? s.c, [x, y, x + w, y + h_])}"${borda ? ` stroke="${borda[1]}" stroke-width="${borda[0]}"` : ''}/>`);
    const r = rotulo(q.ch, s, i); if (!r) return;
    const { t } = s.dl, l = s.dl.pos || (empilhada ? 'ctr' : 'outEnd'), sinal = ate >= de ? 1 : -1, z = t.sz;
    if (g.deitado) g.rotulos.push([r, { ctr: (a + b) / 2, inEnd: b - sinal * z * 0.3, inBase: a + sinal * z * 0.3 }[l] ?? b + sinal * z * 0.3, c + bw / 2 + z * 0.35, t, { a: l === 'ctr' ? 'middle' : (l === 'outEnd' || l === 'inBase') === sinal > 0 ? 'start' : 'end' }]);
    else g.rotulos.push([r, c + bw / 2, { ctr: (a + b) / 2 + z * 0.35, inEnd: b + (sinal > 0 ? z * 1.05 : -z * 0.3), inBase: a - sinal * z * 0.35 }[l] ?? b - (sinal > 0 ? z * 0.35 : -z * 1.05), t]);
  }));
}
function pontosXY(q, p, g, f, e) {
  const maior = Math.max(1, ...p.ser.flatMap((s) => s.r || [])), lado = Math.min(q.x1 - q.x0, q.y1 - q.y0);
  for (const s of p.ser) {
    const pts = s.v.map((v, i) => [g.x(s.x?.[i] ?? i + 1), g.val(f, v ?? 0, e)]);
    if (s.l) q.poe(`<path d="${s.sm && pts.length > 2 ? curva(pts) : lin(...pts.flat())}" stroke="${s.l[1]}" stroke-width="${s.l[0]}" fill="none" stroke-linejoin="round"/>`);
    pts.forEach((z, i) => {
      if (p.t === 'bubble') q.poe(`<circle cx="${f2(z[0])}" cy="${f2(z[1])}" r="${f2((Math.sqrt((s.r?.[i] || 1) / maior) * lado) / 8)}" fill="${q.cor(s.pt?.[i]?.c ?? s.c)}" fill-opacity=".8"/>`); else if (s.mk) q.poe(marca(s.mk, ...z));
      const r = rotulo(q.ch, s, i); if (r) g.rotulos.push([r, z[0] + s.dl.t.sz * 0.5, z[1] + s.dl.t.sz * 0.35, s.dl.t, { a: 'start' }]);
    });
  }
}
function linhasAreas(q, p, g, f, e, empilhada, total, zero) {
  const soma = new Array(g.nCat).fill(0), caixa_ = [q.x0, q.y0, q.x1, q.y1];
  for (const s of p.ser) {
    const pts = s.v.map((v0, i) => { if (v0 == null && !empilhada) return null; const v = (v0 || 0) / (total ? total[i] : 1) + (empilhada ? soma[i] : 0); return [g.cat(i), g.val(f, v, e), v]; });
    const chao = empilhada ? pts.map((z, i) => [z[0], g.val(f, soma[i], e)]).reverse().flat() : null; if (empilhada) pts.forEach((z, i) => { soma[i] = z[2]; });
    const trechos = [[]]; for (const z of pts) if (z) trechos.at(-1).push([z[0], z[1]]); else trechos.push([]); // valor vazio interrompe a linha
    for (const c of trechos.filter((x) => x.length)) {
      if (p.t === 'area') q.poe(`<path d="${lin(...c.flat(), ...(chao || [c.at(-1)[0], zero, c[0][0], zero]))}Z" fill="${q.cor(s.c, caixa_)}"${s.b ? ` stroke="${s.b[1]}" stroke-width="${s.b[0]}"` : ''}/>`);
      else if (s.l && c.length > 1) q.poe(`<path d="${s.sm && c.length > 2 ? curva(c) : lin(...c.flat())}" stroke="${s.l[1]}" stroke-width="${s.l[0]}" fill="none" stroke-linejoin="round" stroke-linecap="round"${s.l[2] ? ` stroke-dasharray="${f2(s.l[0] * 3)} ${f2(s.l[0] * 2)}"` : ''}/>`);
    }
    pts.forEach((z, i) => {
      if (!z) return;
      if (s.mk) q.poe(marca(s.pt?.[i]?.c ? [s.mk[0], s.mk[1], s.pt[i].c, s.mk[3]] : s.mk, z[0], z[1]));
      const r = rotulo(q.ch, s, i); if (!r) return;
      const { t } = s.dl, l = s.dl.pos || 'r', [dx, a] = { r: [0.5, 'start'], l: [-0.5, 'end'] }[l] || [0, 'middle'];
      g.rotulos.push([r, z[0] + dx * t.sz, z[1] + t.sz * ({ t: -0.6, b: 1.3 }[l] ?? 0.35), t, { a }]);
    });
  }
}

// ================================================================== escrita do .pptx
const X = (s) => escHTML(String(s ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, ''));
const NSS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const CAB = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', T_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/', CT = 'application/vnd.openxmlformats-officedocument.';
const PATS = 'pct5 pct10 pct20 pct25 pct30 pct40 pct50 pct60 pct70 pct75 pct80 pct90 horz vert ltHorz ltVert dkHorz dkVert narHorz narVert dashHorz dashVert cross dnDiag upDiag ltDnDiag ltUpDiag dkDnDiag dkUpDiag wdDnDiag wdUpDiag dashDnDiag dashUpDiag diagCross smCheck lgCheck smGrid lgGrid dotGrid smConfetti lgConfetti horzBrick diagBrick solidDmnd openDmnd dotDmnd plaid sphere weave divot shingle wave trellis zigZag'.split(' ');
const NATIVA = { round: ['roundRect', () => ({ adj: 12000 })], arrow: ['rightArrow', (e) => ({ adj1: 40000, adj2: Math.round((e.w * 38000) / Math.min(e.w, e.h)) })], star: ['star5', () => ({ adj: 20000, hf: 100000, vf: 100000 })] };
const rgba = (c) => { if (/^#/.test(c || '')) return deHex(c); const n = (String(c).match(/[\d.]+/g) || [0, 0, 0]).map(Number), k = /^color/.test(c) ? 1 : 255; return [n[0] / k, n[1] / k, n[2] / k, n[3] ?? 1]; };
/** Gera o .pptx do deck. As imagens do arquivo original voltam inteiras, sem a redução feita para a tela. */
export async function escreverPptx(deck, { titulo, tema, comMestre }) {
  const Zip = await lib('zip'), zip = new Zip(), grava = (p, d, o) => zip.file(p, d, { createFolders: false, ...o }), hh = deck.h || 720, inW = deck.inW || 40 / 3, k = (inW * 914400) / 1280, pt = (inW * 72) / 1280, E = (px) => Math.round(px * k), cx = E(1280), cy = E(hh);
  const tipos = [], ext = new Map([['rels', 'application/vnd.openxmlformats-package.relationships+xml'], ['xml', 'application/xml']]), parte = (p, xml, tipo) => { grava(p, CAB + xml); if (tipo) tipos.push([`/${p}`, tipo]); };
  const host = h('div.ap-slide', { style: { position: 'absolute', left: '-9999px', top: '0', width: '1280px', height: '10px', visibility: 'hidden', overflow: 'visible' } }); document.body.append(host);
  // ---------- relações e mídia
  const gravaRels = (p, l) => { const i = p.lastIndexOf('/'); grava(`${p.slice(0, i + 1)}_rels/${p.slice(i + 1)}.rels`, `${CAB}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map((r) => `<Relationship Id="${r.id}" Type="${/^http/.test(r.t) ? r.t : T_REL + r.t}" Target="${X(r.alvo)}"${r.fora ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`); };
  const novasRels = () => { const l = []; return { l, add: (t, alvo, fora) => { const a = l.find((r) => r.t === t && r.alvo === alvo); if (a) return a.id; l.push({ id: `rId${l.length + 1}`, t, alvo, fora }); return l.at(-1).id; } }; };
  const zips = new Map(), midias = new Map(); let nMid = 0;
  async function bytesDe(src) {
    const m = midiaDe(src); if (!m) return /^data:/.test(src) ? dataURLparaBlob(src) : null;
    const o = m.original; if (o) { if (!zips.has(o.zip)) zips.set(o.zip, await Zip.loadAsync(o.zip)); const f = zips.get(o.zip).file(o.p); if (f) return new Blob([await f.async('arraybuffer')], { type: m.mime }); }
    return m.cru || m.blob;
  }
  async function midia(src) {
    if (midias.has(src)) return midias.get(src);
    let b = await bytesDe(src), e = { 'image/png': 'png', 'image/jpeg': 'jpeg', 'image/gif': 'gif', 'image/bmp': 'bmp', 'image/tiff': 'tiff', 'image/x-emf': 'emf', 'image/x-wmf': 'wmf', 'image/vnd.ms-photo': 'wdp' }[b?.type], nome = null;
    if (b && !e) try { const im = await abrirImagem(b), w = im.naturalWidth || im.width || 600, z = im.naturalHeight || im.height || 400, q = /svg/.test(b.type) ? Math.min(4, 1600 / Math.max(w, z)) : 1; b = await paraBlob(desenha(im, w * q, z * q), 'image/png'); e = 'png'; } catch { b = null; }
    if (b && e) { nome = `image${++nMid}.${e}`; ext.set(e, { jpeg: 'image/jpeg', tiff: 'image/tiff' }[e] || (e === 'wdp' ? 'image/vnd.ms-photo' : /mf$/.test(e) ? `image/x-${e}` : `image/${e}`)); grava(`ppt/media/${nome}`, b, { compression: 'STORE' }); }
    midias.set(src, nome); return nome;
  }
  const imgRel = async (src, rels) => { const n = await midia(src); return n && rels.add('image', `../media/${n}`); };
  // ---------- cores, preenchimentos e contornos
  const clr = (c) => { const v = rgba(corDe(c, tema)), a = Math.round(v[3] * 100) * 1000, t = `<a:srgbClr val="${paraHex([v[0], v[1], v[2], 1]).slice(1).toUpperCase()}"`; return a < 100000 ? `${t}><a:alpha val="${a}"/></a:srgbClr>` : `${t}/>`; };
  const solido = (c) => `<a:solidFill>${clr(c)}</a:solidFill>`, P5 = (v) => Math.round(v * 1e5);
  const rect = (tag, c) => `<a:${tag}${['l', 't', 'r', 'b'].map((q, i) => (P5(c[i]) ? ` ${q}="${P5(c[i])}"` : '')).join('')}/>`;
  /** Miolo de um blipFill. Em figuras o recorte vai no srcRect; em formas, no fillRect. */
  const daImagem = (f, id, recorta) => {
    const c = f.c || { x: 0, y: 0, w: 1, h: 1 }, q = f.tile, luz = /brightness\(([\d.]+)\) contrast\(([\d.]+)\)/.exec(f.filtro || '');
    const ajustes = `${(f.op ?? 1) < 0.995 ? `<a:alphaModFix amt="${P5(f.op)}"/>` : ''}${/grayscale/.test(f.filtro || '') ? '<a:grayscl/>' : ''}${luz ? `<a:lum bright="${P5(luz[1] - 1)}" contrast="${P5(luz[2] - 1)}"/>` : ''}`;
    const blip = `<a:blip r:embed="${id}">${ajustes}</a:blip>`;
    if (q) return `${blip}<a:srcRect/><a:tile tx="${E(q.x)}" ty="${E(q.y)}" sx="${P5(q.sx)}" sy="${P5(q.sy)}" flip="${q.f}" algn="tl"/>`;
    if (recorta) return `${blip}${rect('srcRect', [-c.x / c.w, -c.y / c.h, (c.x + c.w - 1) / c.w, (c.y + c.h - 1) / c.h])}<a:stretch><a:fillRect/></a:stretch>`;
    return `${blip}<a:srcRect/><a:stretch>${rect('fillRect', [c.x, c.y, 1 - c.x - c.w, 1 - c.y - c.h])}</a:stretch>`;
  };
  async function preenche(f, rels) {
    if (!f) return '<a:noFill/>'; if (typeof f === 'string') return solido(f);
    if (f.img) { const id = await imgRel(f.img, rels); return id ? `<a:blipFill dpi="0" rotWithShape="1">${daImagem(f, id)}</a:blipFill>` : '<a:noFill/>'; }
    if (f.pat) return PATS.includes(f.pat) ? `<a:pattFill prst="${f.pat}"><a:fgClr>${clr(f.a)}</a:fgClr><a:bgClr>${clr(f.b)}</a:bgClr></a:pattFill>` : solido(f.b);
    const gs = `<a:gsLst>${f.s.map(([p, c]) => `<a:gs pos="${P5(pin(0, p, 1))}">${clr(c)}</a:gs>`).join('')}</a:gsLst>`;
    return `<a:gradFill rotWithShape="${f.fixo ? 0 : 1}">${gs}${f.g === 'rad' ? `<a:path path="${/^(rect|shape)$/.test(f.forma) ? f.forma : 'circle'}">${rect('fillToRect', f.to)}</a:path>` : `<a:lin ang="${Math.round((((f.ang % 360) + 360) % 360) * 60000)}" scaled="${f.sc ? 1 : 0}"/>`}</a:gradFill>`;
  }
  const contorno = async (e, rels) => { if (!e.stroke || !e.sw) return '<a:ln><a:noFill/></a:ln>'; const p = (t, v) => (v ? `<a:${t} type="${v[0]}" w="${v[1]}" len="${v[2]}"/>` : ''); return `<a:ln w="${pin(0, E(e.sw), 20116800)}"${e.cap ? ` cap="${e.cap}"` : ''}>${await preenche(e.stroke, rels)}<a:prstDash val="${e.dash || 'solid'}"/>${e.join === 'miter' ? '<a:miter lim="800000"/>' : `<a:${e.join || 'round'}/>`}${p('headEnd', e.ini)}${p('tailEnd', e.fim)}</a:ln>`; };
  const efeito = (s) => { if (!s) return ''; const d = Math.hypot(s.x, s.y); return `<a:effectLst><a:outerShdw blurRad="${E(s.b)}" dist="${E(d)}" dir="${Math.round((((Math.atan2(s.y, s.x) / RAD) + 360) % 360) * 60000)}" algn="ctr" rotWithShape="${s.f ? 0 : 1}">${clr(s.c)}</a:outerShdw></a:effectLst>`; };
  const xfrm = (e, tag = 'a:xfrm') => { const r = Math.round(((((e.rot || 0) % 360) + 360) % 360) * 60000) % 21600000; return `<${tag}${r ? ` rot="${r}"` : ''}${e.fh ? ' flipH="1"' : ''}${e.fv ? ' flipV="1"' : ''}><a:off x="${E(e.x)}" y="${E(e.y)}"/><a:ext cx="${Math.max(0, E(e.w))}" cy="${Math.max(0, E(e.h))}"/></${tag}>`; };
  function geom(e) {
    if (e.path) {
      const W = E(e.path.w), Z = E(e.path.h), r = e.path.r, cmd = (d) => d.replace(/([MLCQZ])([^MLCQZ]*)/g, (_, c, n) => { if (c === 'Z') return '<a:close/>'; const v = (n.match(/-?[\d.]+(?:e-?\d+)?/g) || []).map((q) => E(+q)), p = []; for (let i = 0; i < v.length; i += 2) p.push(`<a:pt x="${v[i]}" y="${v[i + 1]}"/>`); const t = { M: 'moveTo', L: 'lnTo', C: 'cubicBezTo', Q: 'quadBezTo' }[c]; return `<a:${t}>${p.join('')}</a:${t}>`; });
      return `<a:custGeom><a:avLst/><a:gdLst>${r ? ['l', 't', 'r', 'b'].map((q, i) => `<a:gd name="t${q}" fmla="*/ ${i % 2 ? 'h' : 'w'} ${P5(r[i])} 100000"/>`).join('') : ''}</a:gdLst><a:ahLst/><a:cxnLst/>${r ? '<a:rect l="tl" t="tt" r="tr" b="tb"/>' : '<a:rect l="l" t="t" r="r" b="b"/>'}<a:pathLst>${e.path.p.map((p) => `<a:path w="${W}" h="${Z}"${p.f ? ` fill="${p.f}"` : ''}${p.s === 0 ? ' stroke="0"' : ''}>${cmd(p.d)}</a:path>`).join('')}</a:pathLst></a:custGeom>`;
    }
    const n = !e.ox && NATIVA[e.shape], nome = n ? n[0] : temForma(e.shape) ? e.shape : 'rect', adj = n ? n[1](e) : e.adj;
    return `<a:prstGeom prst="${nome}"><a:avLst>${Object.entries(adj || {}).map(([a, v]) => `<a:gd name="${X(a)}" fmla="val ${Math.round(v)}"/>`).join('')}</a:avLst></a:prstGeom>`;
  }
  // ---------- texto: lê o que aparece na tela (estilos calculados), trecho por trecho
  function paragrafos(tc, ox) {
    const out = []; let at = null;
    const abre = (e) => { if (at && !at.r.length && at.e.contains(e) && at.e !== e) out.pop(); at = { e, r: [] }; out.push(at); };
    const anda = (n, dono) => {
      if (n.nodeType === 3) { const s = ox ? n.data : n.data.replace(/\s+/g, ' '); if (!at) { if (!s.trim()) return; abre(dono); } s.split('\n').forEach((q, i) => { if (i) at.r.push({ br: 1, e: n.parentElement }); if (q) at.r.push({ t: q, e: n.parentElement }); }); return; }
      if (n.nodeType !== 1) return;
      if (n.tagName === 'BR') { if (!at) abre(dono); at.r.push({ br: 1, e: n.parentElement }); return; }
      const bloco = /^(P|LI|DIV|H[1-6]|BLOCKQUOTE|UL|OL)$/.test(n.tagName); if (bloco) /^[UO]L$/.test(n.tagName) ? (at = null) : abre(n);
      for (const c of n.childNodes) anda(c, bloco ? n : dono); if (bloco) at = null;
    };
    for (const c of tc.childNodes) anda(c, tc);
    for (const p of out) if (p.r.at(-1)?.br) p.r.pop();
    return out.length ? out : [{ e: tc, r: [] }];
  }
  function trechoXML(e, tc, rels, tag = 'a:rPr') {
    const c = getComputedStyle(e), sobe = (f) => { for (let x = e; x && x !== tc.parentElement?.parentElement; x = x.parentElement) { const v = f(x, getComputedStyle(x)); if (v) return v; } return null; }, sub = e.closest('sup,sub'), dono = sub && tc.contains(sub) ? sub : null, a = e.closest('a[href]'), sz = parseFloat(dono ? getComputedStyle(dono.parentElement).fontSize : c.fontSize) * pt;
    const u = sobe((_, q) => /underline/.test(q.textDecorationLine)), s = sobe((_, q) => /line-through/.test(q.textDecorationLine));
    const hl = sobe((x, q) => x !== tc && x !== tc.parentElement && !/^rgba\(.*, 0\)$|transparent/.test(q.backgroundColor) && q.backgroundColor);
    const f = X(nomeFonte(c.fontFamily) || 'Arial'), esp = parseFloat(c.letterSpacing), lk = a && /^(https?|mailto|tel):/i.test(a.href) ? rels.add('hyperlink', a.href, true) : null;
    const contornoL = parseFloat(c.webkitTextStrokeWidth) || 0, op = Number(getComputedStyle(tc.parentElement).opacity), cor = rgba(c.color);
    if (Number.isFinite(op) && tc.classList.contains('ap-tc')) cor[3] *= op;
    const atr = [`lang="pt-BR" sz="${pin(100, Math.round(sz * 100), 400000)}" b="${Number(c.fontWeight) >= 600 ? 1 : 0}" i="${c.fontStyle === 'normal' ? 0 : 1}" u="${u ? 'sng' : 'none'}"`, s && 'strike="sngStrike"',
      c.textTransform === 'uppercase' ? 'cap="all"' : /small-caps/.test(c.fontVariantCaps) && 'cap="small"', esp && `spc="${Math.round(esp * pt * 100)}"`, dono && `baseline="${dono.tagName === 'SUP' ? 30000 : -25000}"`, 'dirty="0"'].filter(Boolean).join(' ');
    const dentro = [contornoL && `<a:ln w="${E(contornoL)}">${solido(paraHex(rgba(c.webkitTextStrokeColor)))}</a:ln>`, solido(paraHex(cor)), hl && `<a:highlight>${clr(paraHex(rgba(hl)))}</a:highlight>`,
      `<a:latin typeface="${f}"/><a:ea typeface="${f}"/><a:cs typeface="${f}"/>`, lk && `<a:hlinkClick r:id="${lk}"/>`].filter(Boolean).join('');
    return `<${tag} ${atr}>${dentro}</${tag}>`;
  }
  function corpoXML(tc, e, rels) {
    const s = e.st || {}, ox = !!s.ox, v = (q) => parseFloat(q) || 0, var1 = (p, n) => p.style?.getPropertyValue(n).trim();
    return paragrafos(tc, ox).map((p) => {
      const c = getComputedStyle(p.e), li = p.e.tagName === 'LI', em = v(c.fontSize), b = p.e.classList?.contains('b') && p.r.length, r0 = p.r.find((r) => r.t)?.e || p.e; let nivelL = Number(p.e.dataset?.l || 0), mar = 0, ind = 0;
      if (li) { nivelL = -1; for (let x = p.e.parentElement; x && x !== tc; x = x.parentElement) if (/^[UO]L$/.test(x.tagName)) nivelL++; mar = em * 1.1 * (nivelL + 1); ind = -em * 1.1; } else if (p.e !== tc) { mar = v(c.paddingLeft); ind = v(c.textIndent); }
      const bloco = p.e !== tc, antes = bloco ? (ox ? v(c.paddingTop) : v(c.marginTop)) : 0, depois = bloco ? (ox ? v(c.paddingBottom) : v(c.marginBottom)) : 0, lh = p.e.style?.lineHeight || s.lh, lnSpc = !ox || !lh ? '' : /px$/.test(lh) ? `<a:lnSpc><a:spcPts val="${pin(0, Math.round(v(lh) * pt * 100), 158400)}"/></a:lnSpc>` : `<a:lnSpc><a:spcPct val="${Math.round((v(lh) / fatorLinha(getComputedStyle(r0).fontFamily.replace(/"/g, "'"))) * 1000) * 100}"/></a:lnSpc>`;
      const al = { center: 'ctr', right: 'r', justify: 'just', '-webkit-center': 'ctr', '-webkit-right': 'r', end: 'r' }[c.textAlign] || 'l', bs = var1(p.e, '--bs'), bc = var1(p.e, '--bc'), bf = var1(p.e, '--bf'), num = li ? p.e.parentElement.tagName === 'OL' && 'arabicPeriod' : p.e.dataset?.n, sinal = (var1(p.e, '--b') || "'•'").replace(/^['"]|['"]$/g, '').replace(/\\(.)/g, '$1') || '•';
      const marcador = !(b || li) ? '<a:buNone/>' : `${bc ? `<a:buClr>${clr(bc)}</a:buClr>` : ''}${bs ? `<a:buSzPct val="${P5(pin(0.25, v(bs) / v(getComputedStyle(r0).fontSize), 4))}"/>` : ''}${num ? `<a:buFont typeface="+mj-lt"/><a:buAutoNum type="${X(num)}"${p.e.dataset?.i ? ` startAt="${Number(p.e.dataset.i)}"` : ''}/>` : `${bf || li ? `<a:buFont typeface="${X(bf ? nomeFonte(bf) : 'Arial')}"/>` : ''}<a:buChar char="${X(sinal)}"/>`}`;
      const marR = bloco && ox ? v(c.paddingRight) : 0, tab = v(p.e.style?.getPropertyValue('tab-size')), pontosE = (px_) => `<a:spcPts val="${pin(0, Math.round(px_ * pt * 100), 158400)}"/>`;
      const ppr = `<a:pPr marL="${pin(0, E(mar), 51206400)}"${marR ? ` marR="${E(marR)}"` : ''} indent="${E(ind)}" algn="${al}"${s.tab ? ` defTabSz="${E(s.tab)}"` : ''}${nivelL > 0 ? ` lvl="${Math.min(8, nivelL)}"` : ''}${c.direction === 'rtl' ? ' rtl="1"' : ''}>`
        + `${lnSpc}<a:spcBef>${pontosE(antes)}</a:spcBef><a:spcAft>${pontosE(depois)}</a:spcAft>${marcador}${tab ? `<a:tabLst><a:tab pos="${E(tab)}" algn="l"/></a:tabLst>` : ''}</a:pPr>`;
      return `<a:p>${ppr}${p.r.map((r) => { const f = r.e.closest('[data-fld]'); return r.br ? `<a:br>${trechoXML(r.e, tc, rels)}</a:br>` : f ? `<a:fld id="{B6F15528-21DE-4FAA-801E-634DDDAF4B2B}" type="slidenum">${trechoXML(r.e, tc, rels)}<a:t>${X(r.t)}</a:t></a:fld>` : `<a:r>${trechoXML(r.e, tc, rels)}<a:t>${X(r.t)}</a:t></a:r>`; }).join('')}${p.r.length ? '' : trechoXML(p.e, tc, rels, 'a:endParaRPr')}</a:p>`;
    }).join('');
  }
  function texto(e, rels, celula) {
    const s = e.st || {}; host.innerHTML = textoHTML({ ...e, w: e.w || 400, h: e.h || 100, st: { ...s, esp: undefined } }, tema);
    const corpo = corpoXML(host.querySelector('.ap-tc'), e, rels); if (celula) return `<a:txBody><a:bodyPr/><a:lstStyle/>${corpo}</a:txBody>`;
    let i = s.ins || [0, 0, 0, 0]; if (s.livre) { const g = geometria(e).r; i = [i[0] - g[0], i[1] - g[1], i[2] - (e.w - g[2]), i[3] - (e.h - g[3])]; }
    const at = `${s.rot ? ` rot="${Math.round(s.rot * 60000)}"` : ''}${s.vert ? ` vert="${{ 90: 'vert', 270: 'vert270', pilha: 'wordArtVert' }[s.vert]}"` : ''} wrap="${s.wrap === false ? 'none' : 'square'}" lIns="${E(i[0])}" tIns="${E(i[1])}" rIns="${E(i[2])}" bIns="${E(i[3])}"${s.col ? ` numCol="${s.col[0]}" spcCol="${E(s.col[1])}"` : ''} rtlCol="0" anchor="${{ middle: 'ctr', bottom: 'b' }[s.valign] || 't'}"${s.meio ? ' anchorCtr="1"' : ''}`;
    return `<p:txBody><a:bodyPr${at}>${!s.ox ? '<a:normAutofit/>' : { n: '<a:normAutofit/>', s: '<a:spAutoFit/>' }[s.fit] || '<a:noAutofit/>'}</a:bodyPr><a:lstStyle/>${corpo}</p:txBody>`;
  }
  // ---------- elementos
  let nGraf = 0;
  async function elemento(e, id, rels, ph) {
    const aoClicar = () => {
      const l = e.link || '', alvo = saltos.get(l.slice(1));
      if (!l) return '';
      if (!l.startsWith('#')) return `<a:hlinkClick r:id="${rels.add('hyperlink', l, true)}"/>`;
      if (alvo) return `<a:hlinkClick r:id="${rels.add('slide', alvo)}" action="ppaction://hlinksldjump"/>`;
      return /^#(next|previous|first|last)slide$/.test(l) ? `<a:hlinkClick r:id="" action="ppaction://hlinkshowjump?jump=${l.slice(1)}"/>` : '';
    };
    const nome = `${{ text: 'Texto', shape: 'Forma', image: 'Imagem', table: 'Tabela', chart: 'Gráfico' }[e.type] || 'Objeto'} ${id}`;
    const nv = (tipo, meio, np = '') => `<p:nv${tipo}><p:cNvPr id="${id}" name="${nome}"${e.alt ? ` descr="${X(e.alt)}"` : ''}>${aoClicar()}</p:cNvPr>${meio}<p:nvPr>${np}</p:nvPr></p:nv${tipo}>`;
    const quadro = (uri, dentro) => `<p:graphicFrame>${nv('GraphicFramePr', '<p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr>')}${xfrm({ ...e, rot: 0 }, 'p:xfrm')}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/${uri}">${dentro}</a:graphicData></a:graphic></p:graphicFrame>`;
    if (e.type === 'image') {
      const r = await imgRel(e.src, rels), m = midiaDe(e.src); if (!r) return '';
      let b = e, c = e.crop; const ri = (m?.w || e.w) / (m?.h || e.h), rb = e.w / e.h, fit = e.fit || 'cover';
      if (!c && fit === 'cover') c = ri > rb ? { x: (1 - ri / rb) / 2, y: 0, w: ri / rb, h: 1 } : { x: 0, y: (1 - rb / ri) / 2, w: 1, h: rb / ri };
      if (!c && fit === 'contain') { const w = Math.min(e.w, e.h * ri), z = w / ri; b = { ...e, x: e.x + (e.w - w) / 2, y: e.y + (e.h - z) / 2, w, h: z }; }
      const forma = e.shape && e.shape !== 'rect' ? { ...e, ox: 1 } : e.radius ? { shape: 'roundRect', adj: { adj: pin(0, (e.radius / Math.min(b.w, b.h)) * 1e5, 50000) } } : { shape: 'rect' };
      return `<p:pic>${nv('PicPr', '<p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr>')}<p:blipFill>${daImagem({ c, op: e.opacity, filtro: e.filtro }, r, true)}</p:blipFill><p:spPr>${xfrm(b)}${geom(forma)}${e.fill ? await preenche(e.fill, rels) : ''}${await contorno(e, rels)}${efeito(e.sombra)}</p:spPr></p:pic>`;
    }
    if (e.type === 'table') {
      const bo = (t, b) => (b ? `<a:${t} w="${E(b[0])}" cap="flat" cmpd="${b[2] === 'double' ? 'dbl' : 'sng'}" algn="ctr">${solido(b[1])}<a:prstDash val="${{ dotted: 'sysDot', dashed: 'dash' }[b[2]] || 'solid'}"/></a:${t}>` : ''), linhas = [];
      const cobre = (r, c) => { for (let i = r; i >= 0; i--) for (let j = c; j >= 0; j--) { const q = e.rows[i].c[j], rs = q?.rs || 1, cs = q?.cs || 1; if (q && !q.m && rs > r - i && cs > c - j) return `${i === r && rs > 1 ? ` rowSpan="${rs}"` : ''}${j === c && cs > 1 ? ` gridSpan="${cs}"` : ''}${j < c ? ' hMerge="1"' : ''}${i < r ? ' vMerge="1"' : ''}`; } return ' hMerge="1"'; };
      for (const [r, l] of e.rows.entries()) {
        let x = '';
        for (const [j, c] of l.c.entries()) {
          if (c.m) { x += `<a:tc${cobre(r, j)}><a:txBody><a:bodyPr/><a:lstStyle/><a:p/></a:txBody><a:tcPr/></a:tc>`; continue; }
          const i = c.st?.ins || [8, 4, 8, 4], props = `marL="${E(i[0])}" marR="${E(i[2])}" marT="${E(i[1])}" marB="${E(i[3])}"${c.st?.vert ? ` vert="${c.st.vert === '270' ? 'vert270' : 'vert'}"` : ''} anchor="${{ middle: 'ctr', bottom: 'b' }[c.st?.valign] || 't'}"`;
          x += `<a:tc${c.rs > 1 ? ` rowSpan="${c.rs}"` : ''}${c.cs > 1 ? ` gridSpan="${c.cs}"` : ''}>${texto({ ...c, html: c.html || '<p><br></p>' }, rels, true)}`
            + `<a:tcPr ${props}>${bo('lnL', c.b?.l)}${bo('lnR', c.b?.r)}${bo('lnT', c.b?.t)}${bo('lnB', c.b?.b)}${await preenche(c.f, rels)}</a:tcPr></a:tc>`;
        }
        linhas.push(`<a:tr h="${E(l.h)}">${x}</a:tr>`);
      }
      return quadro('table', `<a:tbl><a:tblPr><a:tableStyleId>{2D5ABB26-0587-4C30-8999-92F81FD0307C}</a:tableStyleId></a:tblPr><a:tblGrid>${e.cols.map((c) => `<a:gridCol w="${E(c)}"/>`).join('')}</a:tblGrid>${linhas.join('')}</a:tbl>`);
    }
    if (e.type === 'chart') {
      const n = ++nGraf, p = `ppt/charts/chart${n}.xml`, l = []; grava(p, e.xml.startsWith('<?xml') ? e.xml : CAB + e.xml); tipos.push([`/${p}`, `${CT}drawingml.chart+xml`]);
      for (const [i, [rid2, t, src, x]] of (e.rel || []).entries()) { const b = midiaDe(src)?.blob, d = /package$/.test(t) ? 'embeddings' : 'media', q = `${d === 'media' ? 'chartimg' : 'Microsoft_Excel_Sheet'}${n}${i || ''}.${x}`; if (!b) continue; ext.set(x, MIMES[x] || 'application/octet-stream'); grava(`ppt/${d}/${q}`, b); l.push({ id: rid2, t, alvo: `../${d}/${q}` }); }
      if (l.length) gravaRels(p, l);
      return quadro('chart', `<c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="${rels.add('chart', `../charts/chart${n}.xml`)}"/>`);
    }
    let f = e; if (e.type === 'shape' && !e.ox) { // formas do app: contorno por dentro; no PowerPoint ele fica no meio da borda
      const s = e.stroke ? e.sw || 0 : 0; f = e.shape === 'line' ? { ...e, shape: 'straightConnector1', ox: 1, y: e.y + e.h / 2, h: 0, fill: null, stroke: e.stroke || e.fill || '#000000', sw: Math.max(2, e.sw || 4) } : { ...e, x: e.x + s / 2, y: e.y + s / 2, w: e.w - s, h: e.h - s };
    }
    if (f.type === 'shape' && /Connector\d$/.test(f.shape) && !f.html) return `<p:cxnSp>${nv('CxnSpPr', '<p:cNvCxnSpPr/>')}<p:spPr>${xfrm(f)}${geom(f)}${await contorno(f, rels)}${efeito(f.sombra)}</p:spPr></p:cxnSp>`;
    const tx = f.type !== 'shape', corpo = f.html ? texto(f, rels) : '<p:txBody><a:bodyPr rtlCol="0" anchor="ctr"/><a:lstStyle/><a:p><a:endParaRPr lang="pt-BR"/></a:p></p:txBody>';
    return `<p:sp>${nv('SpPr', ph ? '<p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr>' : `<p:cNvSpPr${tx ? ' txBox="1"' : ''}/>`, ph || '')}<p:spPr>${xfrm(f)}${tx ? '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/>' : `${geom(f)}${await preenche(f.fill, rels)}${await contorno(f, rels)}${efeito(f.sombra)}`}</p:spPr>${corpo}</p:sp>`;
  }
  async function fundo(f, rels) {
    if (typeof f === 'string' && /url\(/.test(f)) { // imagem cobrindo o slide, como no CSS
      const src = /url\(['"]?(m:\w+|data:[^'")]+)/.exec(f)?.[1], m = midiaDe(src), r = ((m?.w || 16) / (m?.h || 9)) / (1280 / hh);
      f = { img: src, c: r > 1 ? { x: (1 - r) / 2, y: 0, w: r, h: 1 } : { x: 0, y: (1 - 1 / r) / 2, w: 1, h: 1 / r } };
    } else if (typeof f === 'string' && /gradient/.test(f)) {
      const ang = Number(/(-?[\d.]+)deg/.exec(f)?.[1] ?? 180) - 90, s = [...f.matchAll(/(#[0-9a-f]{3,8})\s*([\d.]+%)?/gi)];
      f = { g: 'lin', ang, s: s.map((q, i) => [q[2] ? parseFloat(q[2]) / 100 : i / Math.max(1, s.length - 1), q[1]]) };
    }
    return `<p:bg><p:bgPr>${f ? await preenche(f, rels) : solido('#ffffff')}<a:effectLst/></p:bgPr></p:bg>`;
  }
  const arvore = (x) => `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${x}</p:spTree>`, MAPA = '<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr>';
  // ---------- tema, mestre e layouts (um por conjunto de enfeites)
  const cores = { dk1: '#000000', lt1: '#ffffff', dk2: '#44546a', lt2: '#e7e6e6', accent1: tema.accent || '#4472c4', accent2: '#ed7d31', accent3: '#a5a5a5', accent4: '#ffc000', accent5: '#5b9bd5', accent6: '#70ad47', hlink: '#0563c1', folHlink: '#954f72' }, nomesC = Object.keys(cores);
  if (comMestre) Object.assign(cores, tema.cores);
  const maj = X(comMestre ? tema.maj : nomeFonte(tema.tfont)), min = X(comMestre ? tema.min : nomeFonte(tema.font)), fonteX = (t, f) => `<a:${t}><a:latin typeface="${f}"/><a:ea typeface=""/><a:cs typeface=""/></a:${t}>`, ph3 = (x) => x.repeat(3), pc = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const temaXML = `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${X(tema.nome || 'Cais')}"><a:themeElements>`
    + `<a:clrScheme name="Cais">${nomesC.map((c) => `<a:${c}>${clr(cores[c])}</a:${c}>`).join('')}</a:clrScheme>`
    + `<a:fontScheme name="Cais">${fonteX('majorFont', maj)}${fonteX('minorFont', min)}</a:fontScheme>`
    + `<a:fmtScheme name="Cais"><a:fillStyleLst>${ph3(pc)}</a:fillStyleLst><a:lnStyleLst>${ph3(`<a:ln w="9525" cap="flat" cmpd="sng" algn="ctr">${pc}<a:prstDash val="solid"/></a:ln>`)}</a:lnStyleLst><a:effectStyleLst>${ph3('<a:effectStyle><a:effectLst/></a:effectStyle>')}</a:effectStyleLst><a:bgFillStyleLst>${ph3(pc)}</a:bgFillStyleLst></a:fmtScheme>`
    + '</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>';
  parte('ppt/theme/theme1.xml', temaXML, `${CT}theme+xml`);
  const saltos = new Map(deck.slides.map((s, i) => [s.id, `slide${i + 1}.xml`])), usados = new Set(deck.slides.map((s) => s.mestre)), layouts = [], indice = new Map(), M = comMestre ? deck.mestres || {} : {};
  for (const [c, m] of Object.entries(M)) if (usados.has(c) || deck.layouts?.some((l) => l[0] === c)) layouts.push({ c, nome: m.nome, bg: m.bg, els: m.els, ph: deck.layouts?.find((l) => l[0] === c)?.[2] || [] });
  if (!layouts.length || deck.slides.some((s) => !M[s.mestre])) layouts.push({ c: null, nome: 'Em branco', bg: tema.bg, ph: [], els: tema.bar ? [{ type: 'shape', ox: 1, shape: 'rect', x: 0, y: 0, w: 18, h: hh, fill: tema.accent }] : [] });
  for (const [i, l] of layouts.entries()) {
    const rels = novasRels(), p = `ppt/slideLayouts/slideLayout${i + 1}.xml`; rels.add('slideMaster', '../slideMasters/slideMaster1.xml'); indice.set(l.c, i + 1); let x = '', id = 2, tit = 0, ix = 10;
    for (const e of l.els) x += await elemento(e, id++, rels);
    for (const e of l.ph) { const t = e.role === 'title' && !tit++; x += await elemento(e, id++, rels, t ? `<p:ph type="${e.ph === 'ctrTitle' ? 'ctrTitle' : 'title'}"/>` : `<p:ph type="${e.ph === 'subTitle' ? 'subTitle' : 'body'}" idx="${ix++}"/>`); }
    parte(p, `<p:sldLayout ${NSS} preserve="1" userDrawn="1"><p:cSld name="${X(l.nome)}">${await fundo(l.bg, rels)}${arvore(x)}</p:cSld>${MAPA}</p:sldLayout>`, `${CT}presentationml.slideLayout+xml`); gravaRels(p, rels.l);
  }
  const estiloTx = (f, sz, al, n) => Array.from({ length: n }, (_, i) => `<a:lvl${i + 1}pPr marL="${i * 457200}" indent="0" algn="${al}" defTabSz="914400" rtl="0" eaLnBrk="1" latinLnBrk="0" hangingPunct="1"><a:buNone/><a:defRPr sz="${sz}" kern="1200"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="${f}"/><a:ea typeface="+mn-ea"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl${i + 1}pPr>`).join('');
  const reserva = (id, nome, ph, y, z, tx) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${nome}"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr>${ph}</p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="${E(88)}" y="${E(y)}"/><a:ext cx="${E(1104)}" cy="${E(z)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="pt-BR"/><a:t>${tx}</a:t></a:r></a:p></p:txBody></p:sp>`;
  const atribC = (m) => ['bg1', 'tx1', 'bg2', 'tx2', ...nomesC.slice(4)].map((c) => `${c}="${X(m?.[c] || { bg1: 'lt1', tx1: 'dk1', bg2: 'lt2', tx2: 'dk2' }[c] || c)}"`).join(' ');
  const reservasM = reserva(2, 'Título', '<p:ph type="title"/>', hh * 0.05, hh * 0.17, 'Título') + reserva(3, 'Texto', '<p:ph type="body" idx="1"/>', hh * 0.25, hh * 0.64, 'Texto');
  parte('ppt/slideMasters/slideMaster1.xml', `<p:sldMaster ${NSS}><p:cSld>${await fundo(typeof tema.bg === 'string' && /^#/.test(tema.bg) ? tema.bg : '#ffffff', novasRels())}${arvore(reservasM)}</p:cSld><p:clrMap ${atribC(comMestre && tema.mapa)}/>`
    + `<p:sldLayoutIdLst>${layouts.map((_, i) => `<p:sldLayoutId id="${2147483649 + i}" r:id="rId${i + 1}"/>`).join('')}</p:sldLayoutIdLst>`
    + `<p:txStyles><p:titleStyle>${estiloTx('+mj-lt', 4400, 'l', 1)}</p:titleStyle><p:bodyStyle>${estiloTx('+mn-lt', 2400, 'l', 9)}</p:bodyStyle><p:otherStyle>${estiloTx('+mn-lt', 1800, 'l', 9)}</p:otherStyle></p:txStyles></p:sldMaster>`, `${CT}presentationml.slideMaster+xml`);
  gravaRels('ppt/slideMasters/slideMaster1.xml', [...layouts.map((_, i) => ({ id: `rId${i + 1}`, t: 'slideLayout', alvo: `../slideLayouts/slideLayout${i + 1}.xml` })), { id: `rId${layouts.length + 1}`, t: 'theme', alvo: '../theme/theme1.xml' }]);
  // ---------- slides e notas
  const comNotas = deck.slides.some((s) => s.notes);
  for (const [i, s] of deck.slides.entries()) {
    const n = i + 1, rels = novasRels(), p = `ppt/slides/slide${n}.xml`, ids = new Map(); rels.add('slideLayout', `../slideLayouts/slideLayout${indice.get(M[s.mestre] ? s.mestre : null)}.xml`); let x = '', tit = 0;
    for (const [j, e] of s.els.entries()) { ids.set(e.id, j + 2); x += await elemento(e, j + 2, rels, e.role === 'title' && e.type !== 'image' && !tit++ ? `<p:ph type="${e.ph === 'ctrTitle' ? 'ctrTitle' : 'title'}"/>` : ''); }
    const bg = s.bg != null ? await fundo(s.bg, rels) : '', tr = { fade: '<p:transition spd="med"><p:fade/></p:transition>', push: '<p:transition spd="med"><p:push dir="l"/></p:transition>', zoom: '<p:transition spd="med"><p:zoom dir="in"/></p:transition>' }[s.transition] || '';
    if (s.notes) rels.add('notesSlide', `../notesSlides/notesSlide${n}.xml`);
    parte(p, `<p:sld ${NSS}${s.semMestre ? ' showMasterSp="0"' : ''}${s.oculto ? ' show="0"' : ''}><p:cSld>${bg}${arvore(x)}</p:cSld>${s.mapa && comMestre ? `<p:clrMapOvr><a:overrideClrMapping ${atribC(s.mapa)}/></p:clrMapOvr>` : MAPA}${tr}${tempos(s, ids)}</p:sld>`, `${CT}presentationml.slide+xml`); gravaRels(p, rels.l);
    if (s.notes) {
      const q = `ppt/notesSlides/notesSlide${n}.xml`, paragrafosN = s.notes.split('\n').map((l) => `<a:p>${l ? `<a:r><a:rPr lang="pt-BR"/><a:t>${X(l)}</a:t></a:r>` : ''}</a:p>`).join('');
      const formasN = '<p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp>'
        + `<p:sp><p:nvSpPr><p:cNvPr id="3" name="Notas"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paragrafosN}</p:txBody></p:sp>`;
      parte(q, `<p:notes ${NSS}><p:cSld>${arvore(formasN)}</p:cSld>${MAPA}</p:notes>`, `${CT}presentationml.notesSlide+xml`);
      gravaRels(q, [{ id: 'rId1', t: 'notesMaster', alvo: '../notesMasters/notesMaster1.xml' }, { id: 'rId2', t: 'slide', alvo: `../slides/slide${n}.xml` }]);
    }
    if (i % 8 === 7) await new Promise((ok) => { setTimeout(ok); });
  }
  host.remove();
  if (comNotas) {
    const nsp = (id, nome, ph, y, z, tx) => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${nome}"/><p:cNvSpPr><a:spLocks noGrp="1"${tx ? '' : ' noRot="1" noChangeAspect="1"'}/></p:cNvSpPr><p:nvPr>${ph}</p:nvPr></p:nvSpPr>`
      + `<p:spPr><a:xfrm><a:off x="685800" y="${y}"/><a:ext cx="5486400" cy="${z}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>${tx ? '' : '<a:noFill/><a:ln w="12700"><a:solidFill><a:prstClr val="black"/></a:solidFill></a:ln>'}</p:spPr>`
      + `${tx ? '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="pt-BR"/><a:t>Notas</a:t></a:r></a:p></p:txBody>' : ''}</p:sp>`;
    const formasM = nsp(2, 'Slide', '<p:ph type="sldImg" idx="2"/>', 1143000, 3086100) + nsp(3, 'Notas', '<p:ph type="body" sz="quarter" idx="3"/>', 4400550, 3600450, 1);
    parte('ppt/notesMasters/notesMaster1.xml', `<p:notesMaster ${NSS}><p:cSld><p:bg><p:bgPr>${solido('#ffffff')}<a:effectLst/></p:bgPr></p:bg>${arvore(formasM)}</p:cSld><p:clrMap ${atribC()}/><p:notesStyle>${estiloTx('+mn-lt', 1200, 'l', 9)}</p:notesStyle></p:notesMaster>`, `${CT}presentationml.notesMaster+xml`);
    gravaRels('ppt/notesMasters/notesMaster1.xml', [{ id: 'rId1', t: 'theme', alvo: '../theme/theme2.xml' }]); parte('ppt/theme/theme2.xml', temaXML, `${CT}theme+xml`);
  }
  // ---------- apresentação
  const pr = novasRels(), rM = pr.add('slideMaster', 'slideMasters/slideMaster1.xml'), rS = deck.slides.map((_, i) => pr.add('slide', `slides/slide${i + 1}.xml`)), rN = comNotas && pr.add('notesMaster', 'notesMasters/notesMaster1.xml'), fontes = new Map();
  for (const f of deck.fontes || []) { const b = MIDIA.get(f.m)?.blob; if (!b) continue; const a = `font${fontes.size + 1}${f.b ? 'b' : ''}${f.i ? 'i' : ''}.fntdata`; grava(`ppt/fonts/${a}`, b); ext.set('fntdata', 'application/x-fontdata'); fontes.set(f.nome, { ...fontes.get(f.nome), [f.b ? (f.i ? 'boldItalic' : 'bold') : f.i ? 'italic' : 'regular']: pr.add('font', `fonts/${a}`) }); }
  for (const [t, a] of [['presProps', 'presProps.xml'], ['viewProps', 'viewProps.xml'], ['theme', 'theme/theme1.xml'], ['tableStyles', 'tableStyles.xml']]) pr.add(t, a);
  const fontesX = [...fontes].map(([n, v]) => `<p:embeddedFont><p:font typeface="${X(n)}"/>${['regular', 'bold', 'italic', 'boldItalic'].map((q) => (v[q] ? `<p:${q} r:id="${v[q]}"/>` : '')).join('')}</p:embeddedFont>`).join('');
  parte('ppt/presentation.xml', `<p:presentation ${NSS} saveSubsetFonts="1"${deck.n1 != null ? ` firstSlideNum="${deck.n1}"` : ''}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="${rM}"/></p:sldMasterIdLst>`
    + `${rN ? `<p:notesMasterIdLst><p:notesMasterId r:id="${rN}"/></p:notesMasterIdLst>` : ''}<p:sldIdLst>${rS.map((r, i) => `<p:sldId id="${256 + i}" r:id="${r}"/>`).join('')}</p:sldIdLst>`
    + `<p:sldSz cx="${pin(914400, cx, 51206400)}" cy="${pin(914400, cy, 51206400)}"/><p:notesSz cx="6858000" cy="9144000"/>${fontesX ? `<p:embeddedFontLst>${fontesX}</p:embeddedFontLst>` : ''}`
    + `<p:defaultTextStyle>${estiloTx('+mn-lt', 1800, 'l', 9)}</p:defaultTextStyle></p:presentation>`, `${CT}presentationml.presentation.main+xml`);
  gravaRels('ppt/presentation.xml', pr.l);
  parte('ppt/presProps.xml', `<p:presentationPr ${NSS}/>`, `${CT}presentationml.presProps+xml`); parte('ppt/viewProps.xml', `<p:viewPr ${NSS}/>`, `${CT}presentationml.viewProps+xml`); parte('ppt/tableStyles.xml', '<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>', `${CT}presentationml.tableStyles+xml`);
  const agora = new Date().toISOString().replace(/\.\d+Z/, 'Z');
  parte('docProps/core.xml', `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${X(titulo)}</dc:title><dcterms:created xsi:type="dcterms:W3CDTF">${agora}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${agora}</dcterms:modified></cp:coreProperties>`, 'application/vnd.openxmlformats-package.core-properties+xml');
  parte('docProps/app.xml', `<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Cais</Application><Slides>${deck.slides.length}</Slides></Properties>`, `${CT}extended-properties+xml`);
  grava('_rels/.rels', `${CAB}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${T_REL}officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${T_REL}extended-properties" Target="docProps/app.xml"/></Relationships>`);
  grava('[Content_Types].xml', `${CAB}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">${[...ext].map(([e, t]) => `<Default Extension="${e}" ContentType="${t}"/>`).join('')}${tipos.map(([p, t]) => `<Override PartName="${p}" ContentType="${t}"/>`).join('')}</Types>`);
  return zip.generateAsync({ type: 'blob', mimeType: `${CT}presentationml.presentation`, compression: 'DEFLATE', compressionOptions: { level: 6 } });
}
/** Linha do tempo das animações: um clique por ordem, entrada com esmaecer e saída simples. */
function tempos(s, ids) {
  const g = new Map(); let solto = 1000; for (const e of s.els) { if (e.anim && e.anim !== 'none') { const o = e.ord ?? ++solto; g.set(o, [...(g.get(o) || []), [ids.get(e.id), 0]]); } if (e.sai != null) g.set(e.sai, [...(g.get(e.sai) || []), [ids.get(e.id), 1]]); }
  if (!g.size) return '';
  let n = 3; const c0 = '<p:stCondLst><p:cond delay="0"/></p:stCondLst>', alvo = (i) => `<p:tgtEl><p:spTgt spid="${i}"/></p:tgtEl>`;
  const set = (i, v, atraso) => `<p:set><p:cBhvr><p:cTn id="${n++}" dur="1" fill="hold"><p:stCondLst><p:cond delay="${atraso}"/></p:stCondLst></p:cTn>${alvo(i)}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="${v}"/></p:to></p:set>`, anima = (i, t) => `<p:animEffect transition="${t}" filter="fade"><p:cBhvr><p:cTn id="${n++}" dur="500"/>${alvo(i)}</p:cBhvr></p:animEffect>`;
  const efeito = ([i, sai], j, o) => {
    const id = n++, passos = sai ? anima(i, 'out') + set(i, 'hidden', 499) : set(i, 'visible', 0) + anima(i, 'in');
    return `<p:par><p:cTn id="${id}" presetID="10" presetClass="${sai ? 'exit' : 'entr'}" presetSubtype="0" fill="hold" nodeType="${j || !o ? 'withEffect' : 'clickEffect'}">${c0}<p:childTnLst>${passos}</p:childTnLst></p:cTn></p:par>`;
  };
  const cliques = [...g].sort((a, b) => a[0] - b[0]).map(([o, l]) => {
    const a = n++, b = n++, dentro = l.map((x, j) => efeito(x, j, o)).join(''), sozinho = o ? '' : '<p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond>';
    return `<p:par><p:cTn id="${a}" fill="hold"><p:stCondLst><p:cond delay="indefinite"/>${sozinho}</p:stCondLst><p:childTnLst><p:par><p:cTn id="${b}" fill="hold">${c0}<p:childTnLst>${dentro}</p:childTnLst></p:cTn></p:par></p:childTnLst></p:cTn></p:par>`;
  }).join('');
  const cond = (t) => `<p:${t}CondLst><p:cond evt="on${t === 'prev' ? 'Prev' : 'Next'}" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond></p:${t}CondLst>`;
  return `<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst><p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>${cliques}</p:childTnLst></p:cTn>${cond('prev')}${cond('next')}</p:seq></p:childTnLst></p:cTn></p:par></p:tnLst></p:timing>`;
}
