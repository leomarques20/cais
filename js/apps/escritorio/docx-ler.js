// Word (.docx) no Documentos: lê com a mesma aparência do Word e grava de volta sem perder o que não foi editado.
// Cada parágrafo/tabela do HTML leva data-w (posição no XML original); cada desenho, data-d.
import { lib, escHTML } from './comum.js';

// ------------------------------------------------------------------ XML
const lerXML = (s) => new DOMParser().parseFromString(String(s).replace(/^\uFEFF/, ''), 'application/xml');
const kid = (e, n) => { for (let c = e?.firstElementChild; c; c = c.nextElementSibling) if (c.localName === n) return c; return null; };
const kids = (e, n) => (e ? [...e.children].filter((c) => c.localName === n) : []);
const via = (e, ...ns) => ns.reduce((x, n) => kid(x, n), e);
const acha = (e, n) => e?.getElementsByTagNameNS('*', n)[0] || null;
const at = (e, n) => {
  if (!e) return null;
  const v = e.getAttribute(`w:${n}`);
  if (v !== null) return v;
  for (const a of e.attributes) if (a.localName === n) return a.value;
  return null;
};
const val = (e, n) => at(kid(e, n), 'val');
const on = (e) => !/^(0|false|off)$/i.test(at(e, 'val') ?? '1');
const r2 = (n) => Math.round(n * 100) / 100;
const UNID = { pt: 20, in: 1440, cm: 1440 / 2.54, mm: 144 / 2.54, pc: 240, pi: 240 };
/** Medida do Word em twips (1/20 pt); aceita também "1.5cm" dos arquivos Strict. */
const tw = (v) => { const m = /^(-?[\d.]+)([a-z]*)$/i.exec(v ?? ''); return m ? Number(m[1]) * (UNID[m[2]] || 1) : undefined; };
const pt = (t) => r2(t / 20);
const emu = (v) => r2((Number(v) || 0) / 12700);
const PX = 96 / 72;

// ------------------------------------------------------------------ fontes
// Altura da linha simples no Word, em relação ao tamanho da letra.
const RAZAO = {
  arial: 1.15, 'times new roman': 1.15, times: 1.15, helvetica: 1.15, 'helvetica neue': 1.193, cambria: 1.1724, 'courier new': 1.1328, courier: 1.1328, georgia: 1.1362,
  verdana: 1.2153, tahoma: 1.207, 'trebuchet ms': 1.1611, 'segoe ui': 1.3301, garamond: 1.125, 'century gothic': 1.2261, century: 1.2021, 'century schoolbook': 1.2021,
  'book antiqua': 1.2427, 'bookman old style': 1.1738, 'palatino linotype': 1.3491, 'franklin gothic book': 1.1338, 'franklin gothic medium': 1.1338, 'gill sans mt': 1.1597,
  'gill sans': 1.1597, consolas: 1.1709, menlo: 1.164, 'comic sans ms': 1.3936, impact: 1.2197, 'arial narrow': 1.1475, 'arial black': 1.4102, 'arial unicode ms': 1.3398, 'lucida sans': 1.1777,
  'lucida sans unicode': 1.5366, rockwell: 1.1743, 'tw cen mt': 1.0889, 'goudy old style': 1.2002, perpetua: 1.146, avenir: 1.366, 'avenir next': 1.366, futura: 1.33,
  'open sans': 1.3618, roboto: 1.1719, montserrat: 1.219, lato: 1.2, poppins: 1.5, 'microsoft sans serif': 1.1318, 'ms sans serif': 1.1318, palatino: 1.35,
};
export const razaoFonte = (f) => RAZAO[String(f || '').split(',')[0].replace(/["']/g, '').trim().toLowerCase()] || 1.2207;
const PILHA = {
  calibri: 'Calibri,Carlito,sans-serif', 'calibri light': 'Calibri Light,Calibri,Carlito,sans-serif', cambria: 'Cambria,Caladea,serif', 'cambria math': 'Cambria Math,Cambria,Caladea,serif',
  arial: 'Arial,Helvetica,sans-serif', 'times new roman': 'Times New Roman,Times,serif', 'courier new': 'Courier New,Courier,monospace', georgia: 'Georgia,serif', verdana: 'Verdana,sans-serif',
  aptos: 'Aptos,Cais Aptos,Helvetica Neue,Arial,sans-serif', 'aptos display': 'Aptos Display,Aptos,Cais Aptos,Helvetica Neue,Arial,sans-serif', 'aptos narrow': 'Aptos Narrow,Arial Narrow,Arial,sans-serif',
  'segoe ui': 'Segoe UI,Helvetica Neue,Arial,sans-serif', tahoma: 'Tahoma,Verdana,sans-serif', 'century gothic': 'Century Gothic,Futura,sans-serif',
  garamond: 'Garamond,EB Garamond,Times New Roman,serif', 'book antiqua': 'Book Antiqua,Palatino,Palatino Linotype,serif', 'palatino linotype': 'Palatino Linotype,Palatino,serif',
  'bookman old style': 'Bookman Old Style,Georgia,serif', 'century schoolbook': 'Century Schoolbook,Georgia,serif', consolas: 'Consolas,Menlo,monospace', 'gill sans mt': 'Gill Sans MT,Gill Sans,sans-serif',
  candara: 'Candara,Calibri,Carlito,sans-serif', corbel: 'Corbel,Calibri,Carlito,sans-serif', constantia: 'Constantia,Cambria,Caladea,serif',
};
const limpaFonte = (f) => String(f || '').replace(/[^\p{L}\p{N} _.+-]/gu, '').trim();
export function pilhaFonte(nome) {
  const n = limpaFonte(nome), p = PILHA[n.toLowerCase()];
  if (p) return p;
  const q = /^[\p{L}][\w-]*( [\p{L}][\w-]*)*$/u.test(n) ? n : `'${n}'`;
  return `${q},${/serif|roman|garamond|times|book|georgia|schoolbook|palatino|caslon|bodoni|minion|playfair|merriweather/i.test(n) && !/sans/i.test(n) ? 'Times New Roman,serif' : /mono|code|courier|console|typewriter/i.test(n) ? 'Menlo,monospace' : 'Arial,sans-serif'}`;
}

// Letras das fontes de símbolos → Unicode (o iPhone não tem Wingdings).
const tabela = (s) => Object.fromEntries(s.trim().split(/\s+/).map((x) => [parseInt(x.slice(0, 2), 16), [...x.slice(2)].join('')]));
const WING = tabela('22✂ 23✁ 28☎ 29✆ 2A✉ 36⌛ 3E✇ 3F✍ 41✌ 43👍 44👎 45☜ 46☞ 47☝ 48☟ 49✋ 4A☺ 4B😐 4C☹ 4E☠ 51✈ 52☼ 54❄ 55✞ 58✠ 59✡ 5B☯ 6C● 6D❍ 6E■ 6F□ 70❐ 71❑ 72❒ 73⬧ 74⧫ 75◆ 76❖ 77⬥ 78⌧ 7A⌘ 7B❀ 7C✿ 80⓪ 81① 82② 83③ 84④ 85⑤ 86⑥ 87⑦ 88⑧ 89⑨ 8A⑩ 8C❶ 8D❷ 8E❸ 8F❹ 90❺ 91❻ 92❼ 93❽ 94❾ 95❿ 9E· 9F• A0▪ A1○ A4◉ A5◎ A7▪ A8◻ AA✦ AB★ AC✶ AD✴ AE✹ AF✵ B2✧ D8➢ D9⮙ DC➲ DF← E0→ E1↑ E2↓ E3↖ E4↗ E5↙ E6↘ E8➔ EF⇦ F0⇨ F1⇧ F2⇩ F3⬄ F4⇳ FB✗ FC✓ FD☒ FE☑');
const SIMB = tabela('22∀ 24∃ 27∋ 2A∗ 2D− 40≅ 41Α 42Β 43Χ 44Δ 45Ε 46Φ 47Γ 48Η 49Ι 4Aϑ 4BΚ 4CΛ 4DΜ 4EΝ 4FΟ 50Π 51Θ 52Ρ 53Σ 54Τ 55Υ 56ς 57Ω 58Ξ 59Ψ 5AΖ 5C∴ 5E⊥ 61α 62β 63χ 64δ 65ε 66φ 67γ 68η 69ι 6Aϕ 6Bκ 6Cλ 6Dμ 6Eν 6Fο 70π 71θ 72ρ 73σ 74τ 75υ 76ϖ 77ω 78ξ 79ψ 7Aζ 7E∼ A2′ A3≤ A4⁄ A5∞ A7♣ A8♦ A9♥ AA♠ AB↔ AC← AD↑ AE→ AF↓ B0° B1± B2″ B3≥ B4× B5∝ B6∂ B7• B8÷ B9≠ BA≡ BB≈ BC… C5⊕ C6∅ C7∩ C8∪ CE∈ CF∉ D1∇ D5∏ D6√ D7⋅ D9∧ DA∨ DB⇔ DC⇐ DE⇒ E5∑ F2∫');
const ehSimbolo = (f) => (/^(wingdings|webdings)/i.test(f || '') ? WING : /^symbol$/i.test(f || '') ? SIMB : null);
const simbolos = (s, f) => {
  const m = ehSimbolo(f);
  return m ? [...s].map((c) => { const k = c.codePointAt(0), b = k >= 0xf000 && k <= 0xf0ff ? k - 0xf000 : k; return m[b] || (k >= 0xf000 ? (b > 32 ? '•' : ' ') : c); }).join('') : s.replace(/[-]/g, (c) => SIMB[c.charCodeAt(0) - 0xf000] || '•');
};

// ------------------------------------------------------------------ cores
const hex = (v) => (/^[0-9a-f]{6}$/i.test(v || '') ? `#${v.toLowerCase()}` : null);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const deRGB = (a) => `#${a.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('')}`;
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const M = Math.max(r, g, b), m = Math.min(r, g, b), l = (M + m) / 2, d = M - m;
  if (!d) return [0, 0, l];
  return [(M === r ? (g - b) / d + (g < b ? 6 : 0) : M === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6, d / (1 - Math.abs(2 * l - 1)), l];
}
function deHSL([h, s, l]) {
  const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h * 12) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return deRGB([f(0), f(8), f(4)]);
}
const lum = (h, f) => { const c = hsl(rgb(h)); c[2] = Math.max(0, Math.min(1, f(c[2]))); return deHSL(c); };
const escura = (h) => { if (!h) return false; const [r, g, b] = rgb(h); return (b * 29 + g * 151 + r * 76) / 256 <= 62; };
const mistura = (a, b, p) => { const x = rgb(a), y = rgb(b); return deRGB(x.map((v, i) => v * p + y[i] * (1 - p))); };
const REALCE = { yellow: '#ffff00', green: '#00ff00', cyan: '#00ffff', magenta: '#ff00ff', blue: '#0000ff', red: '#ff0000', darkBlue: '#000080', darkCyan: '#008080', darkGreen: '#008000', darkMagenta: '#800080', darkRed: '#800000', darkYellow: '#808000', darkGray: '#808080', lightGray: '#c0c0c0', black: '#000000', white: '#ffffff' };
const TEMA = { dark1: 'dk1', light1: 'lt1', dark2: 'dk2', light2: 'lt2', text1: 'dk1', background1: 'lt1', text2: 'dk2', background2: 'lt2', tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2', hyperlink: 'hlink', followedHyperlink: 'folHlink' };

const LINHAS = { single: 'solid', thick: 'solid', double: 'double', triple: 'double', dotted: 'dotted', dashed: 'dashed', dashSmallGap: 'dashed', dotDash: 'dashed', dotDotDash: 'dashed', dashDotStroked: 'dashed', inset: 'inset', outset: 'outset', threeDEmboss: 'ridge', threeDEngrave: 'groove' };
const cssBorda = (b) => (b && b.w ? `${b.w}pt ${b.s} ${b.c}` : '0');

// ------------------------------------------------------------------ números das listas
const romano = (n) => [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']].reduce((s, [v, l]) => { while (n >= v) { s += l; n -= v; } return s; }, '');
const letra = (n) => (n < 1 ? '' : String.fromCharCode(97 + ((n - 1) % 26)).repeat(Math.floor((n - 1) / 26) + 1));
const FORMATO = {
  decimal: String, decimalZero: (n) => String(n).padStart(2, '0'), lowerRoman: romano, upperRoman: (n) => romano(n).toUpperCase(), lowerLetter: letra, upperLetter: (n) => letra(n).toUpperCase(),
  ordinal: (n) => `${n}º`, none: () => '', bullet: () => '', numberInDash: (n) => `- ${n} -`, chicago: (n) => ['*', '†', '‡', '§'][(n - 1) % 4].repeat(Math.floor((n - 1) / 4) + 1),
};
const numero = (n, f) => (FORMATO[f] || String)(n);

/** Contador das listas do Word. defs: { numId: { a: lista-mãe, so: {nível: início}, n: [{f, t, s, l, r}] } } */
export function contador(defs) {
  const contas = new Map(), vistos = new Set();
  return (id, nv) => {
    const d = defs?.[id], N = d?.n[nv];
    if (!N) return null;
    if (!contas.has(d.a)) contas.set(d.a, []);
    const c = contas.get(d.a);
    if (!vistos.has(id)) { vistos.add(id); for (const [k, v] of Object.entries(d.so || {})) c[k] = v - 1; }
    for (let i = 0; i < nv; i++) c[i] ??= d.n[i]?.s ?? 1;
    c[nv] = (c[nv] ?? N.s - 1) + 1;
    for (let i = nv + 1; i < 9; i++) if (d.n[i] && d.n[i].r !== 0 && !(d.n[i].r > 0 && nv >= d.n[i].r)) c[i] = undefined;
    return N.t.replace(/%(\d)/g, (_, k) => numero(c[k - 1] ?? d.n[k - 1]?.s ?? 1, N.l ? 'decimal' : d.n[k - 1]?.f));
  };
}

// ------------------------------------------------------------------ pacote (.docx): partes, relações, tema e estilos
const pasta = (p) => p.slice(0, p.lastIndexOf('/') + 1);
const resolve = (base, alvo) => {
  if (alvo.startsWith('/')) return alvo.slice(1);
  const out = [];
  for (const x of (base + alvo).split('/')) if (x === '..') out.pop(); else if (x && x !== '.') out.push(x);
  return out.join('/');
};
const relsDe = (p) => `${pasta(p)}_rels/${p.slice(p.lastIndexOf('/') + 1)}.rels`;

class Pacote {
  static async abrir(dados, opts) {
    const k = new Pacote();
    k.zip = dados.files ? dados : await (await lib('zip')).loadAsync(dados, opts);
    k.partes = new Map(); k.rels = new Map();
    const raiz = await k.relacoes('');
    k.doc = [...raiz.values()].find((r) => /\/officeDocument$/.test(r.tipo))?.alvo || 'word/document.xml';
    if (!k.zip.file(k.doc)) throw new Error('não é um documento do Word');
    await k.carregar(k.doc);
    const R = [...k.rels.get(k.doc).values()];
    k.alvo = (tipo) => R.find((r) => r.tipo.endsWith(`/${tipo}`))?.alvo;
    await Promise.all(R.filter((r) => !r.ext && /\/(styles|numbering|settings|theme|footnotes|endnotes|header|footer)$/.test(r.tipo)).map((r) => k.carregar(r.alvo)));
    k.lerTema(); k.lerAjustes(); k.lerEstilos();
    return k;
  }
  async relacoes(parte) {
    const m = new Map(), f = this.zip.file(parte ? relsDe(parte) : '_rels/.rels');
    if (f) for (const r of lerXML(await f.async('string')).documentElement.children) {
      const ext = r.getAttribute('TargetMode') === 'External', alvo = r.getAttribute('Target') || '';
      m.set(r.getAttribute('Id'), { tipo: r.getAttribute('Type') || '', ext, alvo: ext ? alvo : resolve(pasta(parte), alvo) });
    }
    return m;
  }
  async carregar(p) {
    if (this.partes.has(p) || !this.zip.file(p)) return;
    this.partes.set(p, lerXML(await this.zip.file(p).async('string')));
    this.rels.set(p, await this.relacoes(p));
  }
  xml(tipo) { return this.partes.get(this.alvo(tipo))?.documentElement || null; }

  lerTema() {
    const t = this.xml('theme'), f = acha(t, 'fontScheme');
    this.cores = { dk1: '#000000', lt1: '#ffffff', dk2: '#44546a', lt2: '#e7e6e6', accent1: '#4472c4', accent2: '#ed7d31', accent3: '#a5a5a5', accent4: '#ffc000', accent5: '#5b9bd5', accent6: '#70ad47', hlink: '#0563c1', folHlink: '#954f72' };
    for (const c of acha(t, 'clrScheme')?.children || []) { const x = c.firstElementChild; const v = hex(x?.getAttribute('lastClr') || x?.getAttribute('val')); if (v) this.cores[c.localName] = v; }
    this.fTema = { major: kid(kid(f, 'majorFont'), 'latin')?.getAttribute('typeface') || 'Calibri Light', minor: kid(kid(f, 'minorFont'), 'latin')?.getAttribute('typeface') || 'Calibri' };
    this.linhasTema = [...acha(t, 'lnStyleLst')?.children || []].map((l) => emu(l.getAttribute('w') || 9525));
  }
  lerAjustes() {
    const s = this.xml('settings'), map = kid(s, 'clrSchemeMapping');
    this.mapa = { ...TEMA };
    const nome = { dark1: 'dk1', light1: 'lt1', dark2: 'dk2', light2: 'lt2' };
    for (const [k, v] of [['t1', ['text1', 'tx1']], ['bg1', ['background1', 'bg1']], ['t2', ['text2', 'tx2']], ['bg2', ['background2', 'bg2']]]) { const m = nome[at(map, k)]; if (m) v.forEach((x) => { this.mapa[x] = m; }); }
    this.tabPadrao = tw(val(s, 'defaultTabStop')) || 720;
    this.paresImpares = !!kid(s, 'evenAndOddHeaders') && on(kid(s, 'evenAndOddHeaders'));
    this.compat = Number(kids(kid(s, 'compat'), 'compatSetting').filter((c) => at(c, 'name') === 'compatibilityMode').map((c) => at(c, 'val')).pop()) || 12;
  }
  /** Cor do Word: "" = automática; undefined = não definida. */
  cor(e, a = 'val', tema = 'theme') {
    const t = at(e, tema === 'theme' ? 'themeColor' : tema);
    let c = t && t !== 'none' ? this.cores[this.mapa[t] || t] : null;
    if (c) {
      const tint = at(e, `${tema}Tint`), sh = at(e, `${tema}Shade`);
      if (tint) c = lum(c, (l) => l * (parseInt(tint, 16) / 255) + 1 - parseInt(tint, 16) / 255);
      if (sh) c = lum(c, (l) => l * (parseInt(sh, 16) / 255));
      return c;
    }
    const v = at(e, a);
    return v == null ? undefined : hex(v) || '';
  }
  sombra(e) {
    const v = at(e, 'val') || 'clear', fundo = this.cor(e, 'fill', 'themeFill');
    if (v === 'nil') return '';
    const frente = this.cor(e, 'color') || '#000000', p = v === 'solid' ? 1 : /^pct(\d+)/.test(v) ? Number(v.slice(3)) / 100 : /^(horz|vert|diag|thin)/.test(v) ? 0.25 : 0;
    return p ? mistura(frente, fundo || '#ffffff', p) : fundo || '';
  }
  borda(e) {
    if (!e) return undefined;
    const v = at(e, 'val');
    if (!v || v === 'nil' || v === 'none') return { w: 0 };
    const s = LINHAS[v] || 'solid', w = Math.max(0.5, (tw(at(e, 'sz')) ?? 4) / 8);
    return { s, w: s === 'double' ? Math.max(2.25, w * 3) : w, c: this.cor(e, 'color') || '#000000', sp: Number(at(e, 'space')) || 0 };
  }
  bordas(e) { const o = {}; for (const c of e?.children || []) o[{ start: 'left', end: 'right' }[c.localName] || c.localName] = this.borda(c); return o; }
  fonte(e) {
    const t = at(e, 'asciiTheme') || at(e, 'hAnsiTheme');
    return limpaFonte(t ? this.fTema[t.startsWith('major') ? 'major' : 'minor'] : at(e, 'ascii') || at(e, 'hAnsi')) || undefined;
  }

  lerP(e) {
    const o = {};
    for (const c of e?.children || []) {
      const v = at(c, 'val');
      switch (c.localName) {
        case 'pStyle': o.est = v; break;
        case 'jc': o.jc = v; break;
        case 'contextualSpacing': o.ctx = on(c); break;
        case 'pageBreakBefore': o.pb = on(c); break;
        case 'keepNext': o.kn = on(c); break;
        case 'bidi': o.bidi = on(c); break;
        case 'outlineLvl': o.ol = Number(v); break;
        case 'shd': o.shd = this.sombra(c); break;
        case 'pBdr': o.bdr = this.bordas(c); break;
        case 'numPr': o.num = { id: val(c, 'numId'), nv: val(c, 'ilvl') }; break;
        case 'framePr': o.frm = c; break;
        case 'sectPr': o.sec = c; break;
        case 'rPr': o.marca = this.lerR(c); break;
        case 'tabs': o.tabs = kids(c, 'tab').map((t) => ({ p: tw(at(t, 'pos')) || 0, a: at(t, 'val'), l: at(t, 'leader') })); break;
        case 'spacing': {
          const b = tw(at(c, 'before')), a = tw(at(c, 'after')), l = tw(at(c, 'line'));
          if (b !== undefined) { o.sb = b; o.sbA = false; }
          if (a !== undefined) { o.sa = a; o.saA = false; }
          if (at(c, 'beforeAutospacing')) o.sbA = !/^(0|false|off)$/i.test(at(c, 'beforeAutospacing'));
          if (at(c, 'afterAutospacing')) o.saA = !/^(0|false|off)$/i.test(at(c, 'afterAutospacing'));
          if (l !== undefined) { o.ln = Math.abs(l); o.lr = at(c, 'lineRule') || 'auto'; }
          break;
        }
        case 'ind': {
          const l = tw(at(c, 'left') ?? at(c, 'start')), r = tw(at(c, 'right') ?? at(c, 'end')), h = tw(at(c, 'hanging')), f = tw(at(c, 'firstLine'));
          if (l !== undefined) o.il = l;
          if (r !== undefined) o.ir = r;
          if (h !== undefined) o.ti = -h; else if (f !== undefined) o.ti = f;
        }
      }
    }
    return o;
  }
  lerR(e) {
    const o = {};
    for (const c of e?.children || []) {
      const v = at(c, 'val');
      switch (c.localName) {
        case 'rStyle': o.cs = v; break;
        case 'rFonts': { const f = this.fonte(c); if (f) o.f = f; break; }
        case 'b': case 'i': case 'caps': case 'smallCaps': case 'strike': case 'dstrike': case 'vanish': o[c.localName] = on(c); break;
        case 'color': o.c = this.cor(c); break;
        case 'sz': o.sz = (tw(v) || 22) / 2; break;
        case 'u': o.u = v || 'single'; o.uc = this.cor(c, 'color') || ''; break;
        case 'highlight': o.hl = REALCE[v] || ''; break;
        case 'shd': o.sh = this.sombra(c); break;
        case 'vertAlign': o.va = v; break;
        case 'position': o.pos = (tw(v) || 0) / 2; break;
        case 'spacing': o.sp = tw(v) || 0; break;
        case 'kern': o.kern = (tw(v) || 0) / 2; break;
        case 'bdr': o.bd = this.borda(c); break;
        case 'ins': case 'del': case 'moveFrom': o[c.localName] = true; break;
        default:
      }
    }
    return o;
  }
  lerEstilos() {
    const s = this.xml('styles');
    this.est = new Map(); this.padrao = {}; this.memo = new Map();
    for (const e of kids(s, 'style')) {
      const id = at(e, 'styleId'), tipo = at(e, 'type') || 'paragraph';
      this.est.set(id, { id, tipo, e, nome: (val(e, 'name') || '').toLowerCase(), base: val(e, 'basedOn') });
      if (/^(1|true|on)$/i.test(at(e, 'default') || '')) this.padrao[tipo] = id;
    }
    const d = kid(s, 'docDefaults');
    this.dp = this.lerP(via(d, 'pPrDefault', 'pPr'));
    this.dr = { f: 'Times New Roman', sz: 10, ...this.lerR(via(d, 'rPrDefault', 'rPr')) };
    this.lerNumeracao();
  }
  cadeia(id) { const l = []; for (let s = this.est.get(id); s && !l.includes(s) && l.length < 30; s = this.est.get(s.base)) l.unshift(s); return l; }
  /** Propriedades acumuladas de um estilo de parágrafo ou de caractere (sem os padrões do documento). */
  estilo(id) {
    if (this.memo.has(id)) return this.memo.get(id);
    const o = { p: {}, r: {}, titulo: 0 };
    for (const s of this.cadeia(id)) {
      const p = this.lerP(kid(s.e, 'pPr'));
      if (p.num) {
        p.num = { ...o.p.num, ...Object.fromEntries(Object.entries(p.num).filter(([, v]) => v != null)) };
        const nv = this.nivelDoEstilo(p.num, s.id);
        if (nv) { p.num.nv = nv.i; Object.assign(o.p, nv.p); }
      }
      Object.assign(o.p, p, p.tabs && o.p.tabs ? { tabs: [...o.p.tabs, ...p.tabs] } : {}); Object.assign(o.r, this.lerR(kid(s.e, 'rPr')));
      const m = /^(?:heading|título|titulo) (\d)$/.exec(s.nome);
      if (m) o.titulo = Math.min(6, Number(m[1])); else if (s.nome === 'title') o.titulo = 1;
    }
    this.memo.set(id, o);
    return o;
  }

  lerNumeracao() {
    const n = this.xml('numbering');
    this.abs = new Map(); this.nums = new Map(); this.numDefs = {};
    for (const a of kids(n, 'abstractNum')) this.abs.set(at(a, 'abstractNumId'), { e: a, link: val(a, 'numStyleLink'), nv: Object.fromEntries(kids(a, 'lvl').map((l) => [at(l, 'ilvl'), l])) });
    for (const x of kids(n, 'num')) this.nums.set(at(x, 'numId'), { a: val(x, 'abstractNumId'), ov: kids(x, 'lvlOverride') });
  }
  nivel(l) {
    const f = val(l, 'numFmt') || 'decimal', r = this.lerR(kid(l, 'rPr')), t = at(kid(l, 'lvlText'), 'val') || '';
    return { f, s: Number(val(l, 'start') ?? 1), t: f === 'bullet' ? (kid(l, 'lvlPicBulletId') ? '•' : simbolos(t, r.f)) : t, l: kid(l, 'isLgl') ? 1 : 0, r: val(l, 'lvlRestart') == null ? undefined : Number(val(l, 'lvlRestart')),
      jc: val(l, 'lvlJc') || 'left', suf: val(l, 'suff') || 'tab', p: this.lerP(kid(l, 'pPr')), rr: ehSimbolo(r.f) ? (({ f: _, ...x }) => x)(r) : r, est: val(l, 'pStyle') };
  }
  /** Definição completa de uma lista (numId), com as exceções dela aplicadas. */
  lista(id) {
    if (!id || id === '0' || !this.nums.has(id)) return null;
    const x = this.nums.get(id);
    if (x.def) return x.def;
    let a = this.abs.get(x.a), aid = x.a;
    if (a?.link) { const alvo = via(this.est.get(a.link)?.e, 'pPr', 'numPr'); const y = this.nums.get(val(alvo, 'numId')); if (y) { aid = y.a; a = this.abs.get(y.a); } }
    const n = [], so = {};
    for (let i = 0; i < 9; i++) {
      const o = x.ov.find((v) => at(v, 'ilvl') === String(i)), l = kid(o, 'lvl') || a?.nv[i];
      if (val(o, 'startOverride') != null) so[i] = Number(val(o, 'startOverride')); else if (kid(o, 'lvl')) so[i] = Number(val(kid(o, 'lvl'), 'start') ?? 1);
      n[i] = l ? this.nivel(l) : null;
    }
    x.def = { a: aid, so, n };
    return x.def;
  }
  nivelDoEstilo(num, est) {
    const d = this.lista(num.id);
    if (!d) return null;
    let i = d.n.findIndex((x) => x?.est === est);
    if (i < 0) i = Number(num.nv) || 0;
    return d.n[i] ? { i, p: this.recuoNivel(d.n[i]) } : null;
  }
  recuoNivel(n) { const { il, ir, ti, tabs } = n.p; return Object.fromEntries(Object.entries({ il, ir, ti, tabs }).filter(([, v]) => v !== undefined)); }

  // ---------------------------------------------------------------- estilos de tabela
  estiloTabela(id) {
    const k = `t:${id}`;
    if (this.memo.has(k)) return this.memo.get(k);
    const o = { p: {}, r: {}, bd: {}, mar: {}, tc: {}, cond: {}, bandaL: 1, bandaC: 1 };
    for (const s of this.cadeia(id)) {
      this.parteTabela(s.e, o);
      const t = kid(s.e, 'tblPr');
      o.ind = tw(at(kid(t, 'tblInd'), 'w')) ?? o.ind; o.jc = val(t, 'jc') || o.jc;
      o.bandaL = Number(val(t, 'tblStyleRowBandSize')) || o.bandaL; o.bandaC = Number(val(t, 'tblStyleColBandSize')) || o.bandaC;
      for (const c of kids(s.e, 'tblStylePr')) { const tipo = at(c, 'type'); o.cond[tipo] = this.parteTabela(c, o.cond[tipo] || { p: {}, r: {}, bd: {}, mar: {}, tc: {} }); }
    }
    this.memo.set(k, o);
    return o;
  }
  parteTabela(e, o) {
    const t = kid(e, 'tblPr'), c = kid(e, 'tcPr');
    Object.assign(o.p, this.lerP(kid(e, 'pPr'))); Object.assign(o.r, this.lerR(kid(e, 'rPr')));
    Object.assign(o.bd, this.bordas(kid(t, 'tblBorders'))); Object.assign(o.mar, this.margens(kid(t, 'tblCellMar')));
    Object.assign(o.tc, this.celula(c));
    if (kid(t, 'shd') && o.tc.shd === undefined) o.tc.shd = this.sombra(kid(t, 'shd'));
    return o;
  }
  margens(e) { const o = {}; for (const c of e?.children || []) o[{ start: 'left', end: 'right' }[c.localName] || c.localName] = tw(at(c, 'w')) || 0; return o; }
  celula(c) {
    const o = {};
    if (kid(c, 'tcBorders')) o.bd = this.bordas(kid(c, 'tcBorders'));
    if (kid(c, 'shd')) o.shd = this.sombra(kid(c, 'shd'));
    if (kid(c, 'vAlign')) o.va = val(c, 'vAlign');
    if (kid(c, 'tcMar')) o.mar = this.margens(kid(c, 'tcMar'));
    return o;
  }
}

// ------------------------------------------------------------------ HTML
const tela = document.createElement('canvas').getContext('2d');
/** Largura do texto em twips, na fonte dada (serve para posicionar números de lista e tabulações). */
const largura = (s, f, sz, b, i) => { tela.font = `${i ? 'italic ' : ''}${b ? 'bold ' : ''}${sz * PX}px ${pilhaFonte(f)}`; return tela.measureText(s).width * 15; };
const cssTexto = (o) => Object.entries(o).map(([k, v]) => `${k}:${v}`).join(';');
const difere = (o, base) => (base ? Object.fromEntries(Object.entries(o).filter(([k, v]) => base[k] !== v)) : o);
const estiloAttr = (o) => { const s = cssTexto(o); return s ? ` style="${s}"` : ''; };
const r3 = (n) => Math.round(n * 1000) / 1000;
const linkSeguro = (u) => /^(https?:|mailto:|tel:|#)/i.test(u || '');

/** Blocos (p, tbl) e desenhos na ordem do XML: a mesma contagem na leitura e na gravação. */
function indices(raiz) {
  const ns = raiz.namespaceURI, w = [], d = [];
  const t = raiz.ownerDocument.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT);
  for (let e = t.currentNode; e; e = t.nextNode()) if (e.namespaceURI === ns) { if (e.localName === 'p' || e.localName === 'tbl') w.push(e); else if (/^(drawing|pict|object)$/.test(e.localName)) d.push(e); }
  return { w, d };
}
const ENVOLVE = /^(sdt|customXml|ins|moveTo|smartTag|AlternateContent)$/;
/** Filhos de verdade, atravessando controles de conteúdo, revisões aceitas e AlternateContent. */
function* dentro(e) {
  for (const c of e?.children || []) {
    if (c.localName === 'AlternateContent') yield* dentro(kid(c, 'Choice') || kid(c, 'Fallback'));
    else if (ENVOLVE.test(c.localName)) yield* dentro(kid(c, 'sdtContent') || c);
    else yield c;
  }
}

const MIMES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', jfif: 'image/jpeg', gif: 'image/gif', bmp: 'image/bmp', svg: 'image/svg+xml', webp: 'image/webp' };
const base64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode(...u8.subarray(i, i + 32768)); return btoa(s); };
/** EMF e WMF (desenhos antigos do Windows) não abrem no navegador: aproveita a foto que quase sempre vai dentro deles. */
function fotoDentro(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  for (let i = 0; i < u8.length - 12; i++) {
    if (u8[i] === 0x89 && v.getUint32(i) === 0x89504e47) return `data:image/png;base64,${base64(u8.subarray(i))}`;
    if (u8[i] === 0xff && u8[i + 1] === 0xd8 && u8[i + 2] === 0xff && (u8[i + 3] & 0xf0) === 0xe0) return `data:image/jpeg;base64,${base64(u8.subarray(i))}`;
  }
  for (let i = 0; i < u8.length - 44; i += 2) { // bitmap sem compressão: vira um arquivo BMP
    if (v.getUint32(i, true) !== 40 || v.getUint16(i + 12, true) !== 1) continue;
    const w = v.getInt32(i + 4, true), h = Math.abs(v.getInt32(i + 8, true)), bits = v.getUint16(i + 14, true), comp = v.getUint32(i + 16, true);
    if (w < 8 || w > 12000 || h < 8 || h > 12000 || ![1, 4, 8, 24, 32].includes(bits) || (comp !== 0 && comp !== 3)) continue;
    const pal = (bits <= 8 ? (v.getUint32(i + 32, true) || 1 << bits) * 4 : 0) + (comp === 3 ? 12 : 0), tam = 40 + pal + Math.floor((w * bits + 31) / 32) * 4 * h;
    if (i + tam > u8.length + 4) continue;
    const bmp = new Uint8Array(14 + tam), d = new DataView(bmp.buffer);
    bmp.set([0x42, 0x4d]); d.setUint32(2, 14 + tam, true); d.setUint32(10, 54 + pal, true); bmp.set(u8.subarray(i, Math.min(u8.length, i + tam)), 14);
    return `data:image/bmp;base64,${base64(bmp)}`;
  }
  return null;
}

// Formas que não são retângulo: caminho numa caixa de 100 × 100.
const FORMAS = {
  triangle: 'M50 0L100 100L0 100Z', flowChartExtract: 'M50 0L100 100L0 100Z', flowChartMerge: 'M0 0L100 0L50 100Z', rtTriangle: 'M0 0L100 100L0 100Z', diamond: 'M50 0L100 50L50 100L0 50Z', flowChartDecision: 'M50 0L100 50L50 100L0 50Z',
  parallelogram: 'M25 0L100 0L75 100L0 100Z', flowChartInputOutput: 'M20 0L100 0L80 100L0 100Z', trapezoid: 'M25 0L75 0L100 100L0 100Z', hexagon: 'M25 0L75 0L100 50L75 100L25 100L0 50Z', flowChartPreparation: 'M20 0L80 0L100 50L80 100L20 100L0 50Z',
  octagon: 'M29 0L71 0L100 29L100 71L71 100L29 100L0 71L0 29Z', pentagon: 'M50 0L100 38L81 100L19 100L0 38Z', homePlate: 'M0 0L75 0L100 50L75 100L0 100Z', chevron: 'M0 0L75 0L100 50L75 100L0 100L25 50Z',
  rightArrow: 'M0 25L65 25L65 0L100 50L65 100L65 75L0 75Z', leftArrow: 'M100 25L35 25L35 0L0 50L35 100L35 75L100 75Z', upArrow: 'M25 100L25 35L0 35L50 0L100 35L75 35L75 100Z', downArrow: 'M25 0L25 65L0 65L50 100L100 65L75 65L75 0Z',
  leftRightArrow: 'M0 50L25 0L25 25L75 25L75 0L100 50L75 100L75 75L25 75L25 100Z', star5: 'M50 0L62 38L100 38L69 61L81 100L50 76L19 100L31 61L0 38L38 38Z', plus: 'M33 0L67 0L67 33L100 33L100 67L67 67L67 100L33 100L33 67L0 67L0 33L33 33Z',
};
const REDONDAS = { roundRect: 0.16667, flowChartAlternateProcess: 0.16667, wedgeRoundRectCallout: 0.16667, flowChartTerminator: 0.5, round2SameRect: 0.16667, snipRoundRect: 0.16667 };

class Leitor {
  constructor(k) {
    this.k = k; this.parte = k.doc; this.campos = []; this.notas = []; this.recortes = []; this.conta = contador(new Proxy({}, { get: (_, id) => k.lista(id) }));
    this.usados = new Set(); this.listas = new Set(); this.avisos = new Set();
    const { w, d } = indices(k.partes.get(k.doc).documentElement);
    this.iw = new Map(w.map((e, i) => [e, i])); this.id = new Map(d.map((e, i) => [e, i]));
  }

  async imagens() {
    const alvos = new Set();
    for (const m of this.k.rels.values()) for (const r of m.values()) if (/\/image$/.test(r.tipo) && !r.ext) alvos.add(r.alvo);
    this.midia = new Map(await Promise.all([...alvos].map(async (a) => {
      const f = this.k.zip.file(a), e = a.split('.').pop().toLowerCase();
      if (!f) return [a, null];
      if (MIMES[e]) return [a, `data:${MIMES[e]};base64,${await f.async('base64')}`];
      return [a, fotoDentro(await f.async('uint8array'))];
    })));
  }
  rel(id) { return this.k.rels.get(this.parte)?.get(id); }

  // ---------------------------------------------------------------- propriedades
  props(p, tb) {
    const k = this.k, d = k.lerP(kid(p, 'pPr')), idEst = k.est.has(d.est) ? d.est : k.padrao.paragraph, e = k.estilo(idEst);
    const num = d.num ? { ...e.p.num, ...Object.fromEntries(Object.entries(d.num).filter(([, v]) => v != null)) } : e.p.num;
    const N = num && k.lista(num.id)?.n[Number(num.nv) || 0];
    const o = { ...k.dp, ...tb?.p, ...e.p, ...(d.num && N ? k.recuoNivel(N) : {}), ...d };
    const tabs = new Map();
    for (const t of [...(e.p.tabs || []), ...(d.num && N?.p.tabs || []), ...(d.tabs || [])]) if (t.a === 'clear') tabs.delete(t.p); else tabs.set(t.p, t);
    o.tabs = [...tabs.values()].filter((t) => t.a !== 'bar' && t.a !== 'num').sort((a, b) => a.p - b.p);
    o.num = N ? { id: num.id, nv: Number(num.nv) || 0, N } : null;
    o.idEst = idEst; o.titulo = e.titulo; o.direto = d;
    o.r = { ...k.dr, ...tb?.r, ...e.r };
    return o;
  }
  /** Formatação final de um trecho: estilo do parágrafo → estilo de caractere → direta. */
  texto(base, d, c, o) {
    const e = this.k.est.get(d.cs), noSumario = this.campos.some((x) => x.t === 'TOC') && /hyperlink/.test(e?.nome || ''), cs = e && !noSumario ? this.k.estilo(d.cs).r : {};
    const x = { ...base, ...cs };
    for (const t of ['b', 'i', 'caps', 'smallCaps', 'strike', 'dstrike', 'vanish']) if (base[t] && cs[t]) x[t] = false;
    Object.assign(x, d);
    const bg = x.hl || x.sh || '', fundo = bg || o?.shd || c.fundo;
    return {
      f: x.f, sz: x.sz, c: x.c || (escura(fundo) ? '#ffffff' : c.cor || '#000000'), b: !!x.b, i: !!x.i, sp: x.sp || 0, cx: x.caps ? 'uppercase' : 'none', vs: x.smallCaps && !x.caps ? 'small-caps' : 'normal',
      u: x.u && x.u !== 'none' ? x.u : '', uc: x.uc || '', st: x.dstrike ? 2 : x.strike ? 1 : 0, bg: bg === '#ffffff' && !o?.shd && !c.fundo ? '' : bg, va: /^(super|sub)script$/.test(x.va || '') ? x.va.slice(0, 3) : '', pos: x.pos || 0, bd: x.bd?.w ? cssBorda(x.bd) : '', oc: !!x.vanish,
    };
  }

  // ---------------------------------------------------------------- conteúdo do parágrafo
  coleta(p, o, c) {
    const it = [], k = this.k, marcas = [];
    let link = '';
    const poe = (x) => { if (!this.campos.some((f) => !f.r || f.oc)) it.push({ a: link || [...this.campos].reverse().find((f) => f.a)?.a || '', ...x }); };
    const instrucao = (f) => {
      const s = f.s.trim(), t = (f.t = (/^[A-Z]+/i.exec(s) || [''])[0].toUpperCase());
      if (t === 'HYPERLINK') { const l = /\\l\s+"([^"]+)"/.exec(s), u = /HYPERLINK\s+"([^"]+)"/i.exec(s); f.a = l && !u ? `#${l[1]}` : linkSeguro(u?.[1]) ? u[1] : ''; }
      return c.hf && /^(PAGE|NUMPAGES|SECTIONPAGES)$/.test(t);
    };
    const pagina = (f, css) => { const era = this.campos; this.campos = era.filter((x) => x !== f); poe({ k: 'cru', h: `<span class="wpg" data-f="${f.t === 'PAGE' ? 'PAGE' : 'NUMPAGES'}">1</span>`, css, n: 1 }); this.campos = era; f.oc = true; };
    const run = (r, dr = k.lerR(kid(r, 'rPr'))) => {
      const css = this.texto(o.r, dr, c, o), el = k.est.get(dr.cs);
      const simb = ehSimbolo(dr.f || k.estilo(dr.cs)?.r?.f) ? dr.f || k.estilo(dr.cs).r.f : null;
      if (simb) css.f = o.r.f;
      const filho = (x) => {
        if (css.oc && !/^(fldChar|instrText)$/.test(x.localName)) return;
        switch (x.localName) {
          case 't': poe({ k: 'txt', s: simbolos(x.textContent, simb), css }); break;
          case 'tab': poe({ k: 'tab', css }); break;
          case 'ptab': poe({ k: 'tab', css, p: at(x, 'alignment'), l: at(x, 'leader') }); break;
          case 'noBreakHyphen': poe({ k: 'txt', s: '‑', css }); break;
          case 'softHyphen': poe({ k: 'txt', s: '­', css }); break;
          case 'sym': poe({ k: 'txt', s: simbolos(String.fromCharCode(parseInt(at(x, 'char'), 16) || 32), at(x, 'font')), css }); break;
          case 'cr': poe({ k: 'br', css }); break;
          case 'br': poe({ k: at(x, 'type') === 'page' ? 'pag' : 'br', css }); break;
          case 'pgNum': if (c.hf) poe({ k: 'cru', h: '<span class="wpg" data-f="PAGE">1</span>', css, n: 1 }); break;
          case 'ruby': for (const y of kid(x, 'rubyBase')?.children || []) if (y.localName === 'r') run(y); break;
          case 'drawing': case 'pict': case 'object': { const d = this.desenho(x, c, o); if (d) poe({ k: 'cru', css, ...d }); break; }
          case 'AlternateContent': for (const y of dentro({ children: [x] })) filho(y); break;
          case 'footnoteReference': case 'endnoteReference': {
            const tipo = x.localName.startsWith('f') ? 'f' : 'e', nid = at(x, 'id');
            let n = this.notas.findIndex((z) => z.tipo === tipo && z.id === nid);
            if (n < 0) n = this.notas.push({ tipo, id: nid }) - 1;
            poe({ k: 'cru', h: `<a class="wfn" href="#nota-${tipo}${nid}" data-fn="${tipo}${nid}">${n + 1}</a>`, css: { ...css, va: 'sup' }, n: 1, a: '' });
            break;
          }
          case 'footnoteRef': case 'endnoteRef': poe({ k: 'cru', h: `<span class="wfr">${c.nota}</span>`, css: { ...css, va: 'sup' }, n: 1 }); break;
          case 'instrText': { const f = this.campos.at(-1); if (f && !f.r) f.s += x.textContent; break; }
          case 'fldChar': {
            const t = at(x, 'fldCharType'), f = this.campos.at(-1);
            if (t === 'begin') this.campos.push({ s: '', cb: acha(x, 'checkBox') });
            else if (t === 'separate' && f) { f.r = true; if (instrucao(f)) pagina(f, css); }
            else if (t === 'end' && f) {
              if (!f.r && instrucao(f)) pagina(f, css);
              this.campos.pop();
              if (f.cb && f.t === 'FORMCHECKBOX') { const v = kid(f.cb, 'checked') || kid(f.cb, 'default'); poe({ k: 'txt', s: v && on(v) ? '☒' : '☐', css }); }
            }
            break;
          }
          default:
        }
      };
      if (el?.nome === 'annotation reference') return;
      for (const x of r.children) filho(x);
    };
    const corre = (e) => {
      for (const x of e.children) {
        switch (x.localName) {
          case 'r': run(x); break;
          case 'ins': case 'moveTo': case 'smartTag': case 'customXml': case 'dir': case 'bdo': corre(x); break;
          case 'sdt': if (kid(x, 'sdtContent')) corre(kid(x, 'sdtContent')); break;
          case 'AlternateContent': corre(kid(x, 'Choice') || kid(x, 'Fallback') || x); break;
          case 'hyperlink': {
            const u = at(x, 'id') ? this.rel(at(x, 'id'))?.alvo : '', anc = at(x, 'anchor'), antes = link;
            link = u && linkSeguro(u) ? u : anc ? `#${anc}` : antes; corre(x); link = antes;
            break;
          }
          case 'fldSimple': {
            const f = { s: at(x, 'instr') || '', r: true }, css = this.texto(o.r, k.lerR(kid(kid(x, 'r'), 'rPr')), c, o);
            this.campos.push(f); if (instrucao(f)) pagina(f, css); corre(x); this.campos.pop();
            break;
          }
          case 'bookmarkStart': if (at(x, 'name') && at(x, 'name') !== '_GoBack') marcas.push(at(x, 'name')); break;
          case 'oMath': case 'oMathPara': poe({ k: 'cru', h: matematica(x), css: { ...this.texto(o.r, {}, c, o), f: 'Cambria Math' }, n: x.textContent.length }); break;
          default:
        }
      }
    };
    corre(p);
    return { it, marcas };
  }

  /** Formatação que mais aparece no parágrafo: vai no bloco; só as exceções viram <span>. */
  dominante(it, marca) {
    const d = { ...marca, u: '', uc: '', st: 0, bg: '', va: '', pos: 0, bd: '' }, pesos = {};
    for (const x of it) if (x.k === 'txt' || x.n) for (const q of ['f', 'sz', 'c', 'b', 'i', 'sp', 'cx', 'vs']) { const m = (pesos[q] ||= new Map()); m.set(x.css[q], (m.get(x.css[q]) || 0) + (x.n || x.s.length)); }
    for (const [q, m] of Object.entries(pesos)) d[q] = [...m].sort((a, b) => b[1] - a[1])[0][0];
    return d;
  }
  trecho(x, d, rz) {
    const c = x.css, s = {};
    if (c.f !== d.f) { s['font-family'] = pilhaFonte(c.f); const r = razaoFonte(c.f); if (rz.auto && Math.abs(r - razaoFonte(d.f)) > 0.015) s['line-height'] = r3(rz.m * r); }
    if (c.sz !== d.sz) s['font-size'] = `${c.sz}pt`;
    if (c.c !== d.c) s.color = c.c;
    if (c.b !== d.b && !c.b) s['font-weight'] = 400;
    if (c.i !== d.i && !c.i) s['font-style'] = 'normal';
    if (c.sp !== d.sp) s['letter-spacing'] = c.sp ? `${pt(c.sp)}pt` : 'normal';
    if (c.cx !== d.cx) s['text-transform'] = c.cx;
    if (c.vs !== d.vs) s['font-variant-caps'] = c.vs;
    if (c.bg) s['background-color'] = c.bg;
    if (c.bd) s.border = c.bd;
    if (c.pos && !c.va) { s.position = 'relative'; s.top = `${-c.pos}pt`; }
    const especial = c.u && (c.u !== 'single' && c.u !== 'words' || c.uc) ? `underline ${{ double: 'double', dotted: 'dotted', dash: 'dashed', dashLong: 'dashed', wave: 'wavy', wavyDouble: 'wavy' }[c.u] || (/dash/i.test(c.u) ? 'dashed' : /dot/i.test(c.u) ? 'dotted' : 'solid')}${c.uc ? ` ${c.uc}` : ''}${/thick|heavy/i.test(c.u) ? ' 2px' : ''}` : '';
    if (especial) s['text-decoration'] = especial;
    let h = x.k === 'txt' ? escHTML(x.s) : x.h;
    if (c.va) h = `<${c.va}>${h}</${c.va}>`;
    if (c.st) h = c.st === 2 ? `<s style="text-decoration-style:double">${h}</s>` : `<s>${h}</s>`;
    if (c.u && !especial) h = `<u>${h}</u>`;
    if (c.i && !d.i) h = `<i>${h}</i>`;
    if (c.b && !d.b) h = `<b>${h}</b>`;
    const e = estiloAttr(s);
    return e ? `<span${e}>${h}</span>` : h;
  }
  dentroPar(it, d, rz) {
    let h = '', link = '';
    const junta = [];
    for (const x of it) { // une trechos vizinhos com a mesma formatação
      const u = junta.at(-1);
      if (u && x.k === 'txt' && u.k === 'txt' && u.a === x.a && Object.keys(x.css).every((q) => x.css[q] === u.css[q])) u.s += x.s; else junta.push({ ...x });
    }
    for (const x of junta) {
      if (x.a !== link) { if (link) h += '</a>'; if (x.a) h += `<a class="wa" href="${escHTML(x.a)}">`; link = x.a; }
      if (x.k === 'br') h += '<br>';
      else if (x.k === 'tab') h += this.trecho({ ...x, k: 'cru', h: `<span class="wtab"${x.p ? ` data-p="${x.p[0]}${x.l === 'dot' ? 'd' : ''}"` : ''}>\t</span>` }, d, rz);
      else if (x.bloco) h += x.h;
      else h += this.trecho(x, d, rz);
    }
    if (link) h += '</a>';
    return (it.at(-1)?.k === 'br' && !it.at(-1).so) || !h ? `${h}<br>` : h;
  }

  // ---------------------------------------------------------------- parágrafo → CSS
  altura(o, f, sz, imagem) {
    const r = razaoFonte(f), ln = o.ln || 240, rz = { r, m: o.lr === 'auto' || !o.ln ? ln / 240 : 1, auto: true };
    if (o.ln && o.lr !== 'auto' && !(imagem && o.lr === 'exact') && (o.lr === 'exact' || sz * r < pt(ln))) return { v: `${pt(ln)}pt`, rz: { ...rz, auto: false } };
    return { v: String(r3(rz.m * r)), rz };
  }
  cssPar(o, d, lh, esp = {}) {
    const sb = esp.sb ?? (o.sbA ? 280 : o.sb || 0), sa = esp.sa ?? (o.saA ? 280 : o.sa || 0), jc = o.jc || 'left', B = o.bdr || {}, lados = ['top', 'right', 'bottom', 'left'].filter((l) => B[l]?.w);
    const dir = { start: 'left', end: 'right', both: 'justify', distribute: 'justify', center: 'center', right: 'right', left: 'left' }[jc] || (/kashida/i.test(jc) ? 'justify' : 'left');
    const s = {
      'text-align': o.bidi && (dir === 'left' || dir === 'right') ? (dir === 'left' ? 'right' : 'left') : dir, 'margin-top': '0', 'margin-right': `${pt(o.ir || 0)}pt`, 'margin-bottom': `${pt(sa)}pt`, 'margin-left': `${pt(o.il || 0)}pt`, 'padding-top': `${pt(sb)}pt`,
      'text-indent': `${pt(o.ti || 0)}pt`, 'line-height': lh, 'font-family': pilhaFonte(d.f), 'font-size': `${d.sz}pt`, color: d.c, 'font-weight': d.b ? '700' : '400', 'font-style': d.i ? 'italic' : 'normal',
      'letter-spacing': d.sp ? `${pt(d.sp)}pt` : 'normal', 'text-transform': d.cx, 'font-variant-caps': d.vs,
    };
    if (jc === 'distribute') s['text-align-last'] = 'justify';
    if (o.bidi) { s.direction = 'rtl'; [s['margin-left'], s['margin-right']] = [s['margin-right'], s['margin-left']]; }
    if (o.shd || lados.length) { // com fundo ou borda o espaço de antes fica fora da caixa
      s['padding-top'] = '0'; s['margin-top'] = sb ? `${pt(sb + (esp.ant || 0))}pt` : '0';
      if (o.shd) s['background-color'] = o.shd;
      for (const l of lados) {
        if ((l === 'top' && esp.semTopo) || (l === 'bottom' && esp.semBase)) continue;
        s[`border-${l}`] = cssBorda(B[l]); s[`padding-${l}`] = `${B[l].sp}pt`;
        if (l === 'left' || l === 'right') s[`margin-${l}`] = `${r2(parseFloat(s[`margin-${l}`]) - B[l].sp - B[l].w)}pt`;
      }
      if (esp.semBase) { s['padding-bottom'] = s['margin-bottom']; s['margin-bottom'] = '0'; if (B.between?.w) s['border-bottom'] = cssBorda(B.between); }
    }
    return s;
  }

  paragrafo(p, o, v, c) {
    const { it, marcas } = this.coleta(p, o, c), mc = this.texto(o.r, o.marca || {}, c, o), w = this.iw.get(p), dw = w === undefined ? '' : ` data-w="${w}"`;
    if (!it.length && (o.marca?.del || o.marca?.moveFrom)) return { partes: [] };
    const d = this.dominante(it, mc), { v: lh, rz } = this.altura(o, d.f, d.sz, it.some((x) => x.img)), lista = o.num && !o.titulo && !c.semLista;
    const css = this.cssPar(o, d, lh, v);
    for (const x of it.filter((y) => y.faz)) {
      const T = it.filter((y) => y.k === 'txt'), alt = rz.auto ? rz.m * rz.r * d.sz : parseFloat(lh), n = T.length ? Math.ceil(T.reduce((a, y) => a + largura(y.s, y.css.f, y.css.sz, y.css.b, y.css.i), 0) / Math.max(400, c.cw - (o.il || 0) - (o.ir || 0))) : 1, acima = Math.floor(x.faixa / alt + 0.05), fim = T.length && acima >= n / 2;
      it.splice(it.indexOf(x), 1);
      x.h = x.faz(fim ? Math.max(0, x.faixa - n * alt) : x.faixa);
      if (fim) it.push(x); else it.unshift(x);
      if (!T.length && !it.some((y) => y.k === 'br' || (y.img && !y.faz))) it.push({ k: 'br', css: mc, a: '', so: 1 });
    }
    if (it.length && mc.sz >= d.sz + 0.5 && rz.auto && !it.every((x) => x.bloco)) css['--m'] = `${mc.sz}pt`; // a marca de parágrafo maior que o texto estica a última linha
    let attr = '', tag = o.titulo ? `h${o.titulo}` : lista ? 'li' : 'p', cls = '';
    if (it.some((x) => x.bloco) && tag !== 'li') { cls = o.titulo ? ` class="wp" data-h="${o.titulo}"` : ' class="wp"'; tag = 'div'; }
    if (it.some((x) => x.flut)) { css.display = 'flow-root'; css.width = `calc(100% - ${r2(pt(o.il || 0) + pt(o.ir || 0))}pt)`; }
    if (it.some((x) => x.abs)) css.position = 'relative';
    if (o.num) {
      const { id, nv, N } = o.num, n = this.conta(id, nv) ?? '', m = this.texto(o.r, { ...o.marca, ...N.rr, cs: undefined, hl: '', sh: '' }, c, o), ini = (o.il || 0) + (o.ti || 0);
      this.listas.add(id);
      const L = n ? largura(n, m.f, m.sz, m.b, m.i) : 0, jc = /right|end/.test(N.jc) ? L : N.jc === 'center' ? L / 2 : 0;
      attr += ` data-num="${id}:${nv}" data-n="${escHTML(n + (N.suf === 'space' && n ? ' ' : ''))}"`;
      if (N.suf === 'tab') {
        const fim = ini + L - jc, alvo = [...(o.ti < 0 ? [o.il || 0] : []), ...o.tabs.map((t) => t.p)].filter((x) => x > fim + 10).sort((a, b) => a - b)[0] ?? (Math.floor(fim / this.k.tabPadrao) + 1) * this.k.tabPadrao;
        css['--nl'] = `${pt(alvo - ini + jc)}pt`;
      }
      if (jc) css['--nm'] = `${pt(-jc)}pt`;
      if (m.f !== d.f) css['--nf'] = pilhaFonte(m.f);
      if (m.sz !== d.sz) css['--ns'] = `${m.sz}pt`;
      if (m.c !== d.c) css['--nc'] = m.c;
      if (m.b !== d.b) css['--nw'] = m.b ? 700 : 400;
      if (m.i !== d.i) css['--ni'] = m.i ? 'italic' : 'normal';
    }
    if (o.tabs.length && it.some((x) => x.k === 'tab')) attr += ` data-tabs="${o.tabs.map((t) => `${t.p}${{ right: 'r', end: 'r', center: 'c', decimal: 'm' }[t.a] || 'l'}${{ dot: 'd', hyphen: 'h', underscore: 'u', middleDot: 'd', heavy: 'u' }[t.l] || ''}`).join(',')}"`;
    if (marcas.length) attr += ` data-bm="${escHTML(marcas.join(' '))}"`;
    if (o.kn && !o.titulo) attr += ' data-kn="1"';
    const base = this.base[tag] || (tag[0] === 'h' ? null : this.base.p);
    const abre = `<${tag}${cls}${dw}${attr}${estiloAttr(difere(css, base))}>`, pag = [[]], partes = o.pb && !v.primeiro ? [{ hr: `<hr class="pb"${dw} data-pbb="1">` }] : [];
    for (const x of it) if (x.k === 'pag') pag.push([]); else pag.at(-1).push(x);
    pag.forEach((x, i) => {
      if (i) partes.push({ hr: `<hr class="pb"${dw}>` });
      if (x.length || pag.length === 1) partes.push({ h: `${abre}${this.dentroPar(x, d, rz)}</${tag}>` });
    });
    return { partes, li: lista ? (o.num.N.f === 'bullet' ? 'ul' : 'ol') : '' };
  }

  /** Sequência de parágrafos e tabelas (corpo, célula, caixa de texto, cabeçalho). */
  blocos(cont, c, cada) {
    const L = [...dentro(cont)].filter((n) => n.localName === 'p' || n.localName === 'tbl' || n.localName === 'altChunk'), P = L.map((n) => (n.localName === 'p' ? this.props(n, c.tb) : null));
    const caixa = (a, b) => a && b && (a.bdr || a.shd) && JSON.stringify([a.bdr, a.shd, a.il, a.ir]) === JSON.stringify([b.bdr, b.shd, b.il, b.ir]);
    let h = '', aberta = '';
    const fecha = () => { if (aberta) h += `</${aberta}>`; aberta = ''; };
    L.forEach((n, i) => {
      const o = P[i], ant = P[i - 1], prox = P[i + 1];
      if (!o) { fecha(); if (n.localName === 'tbl') h += this.tabela(n, c); return; }
      let sb = o.sbA ? 280 : o.sb || 0, sa = o.saA ? 280 : o.sa || 0;
      if (o.ctx && ant?.idEst === o.idEst) sb = 0;
      if (o.ctx && prox?.idEst === o.idEst) sa = 0;
      if (o.sbA && (!i || ant?.saA || (o.num && ant?.num))) sb = 0;
      if (o.saA && ((c.celula && i === L.length - 1) || (o.num && prox?.num))) sa = 0;
      o._sa = sa;
      const r = this.paragrafo(n, o, { sb, sa, ant: ant?._sa || 0, semTopo: caixa(ant, o), semBase: caixa(o, prox), primeiro: !i }, c);
      for (const x of r.partes) {
        if (x.hr || r.li !== aberta) fecha();
        if (x.h && r.li && !aberta) { h += `<${r.li} class="wl">`; aberta = r.li; }
        h += x.hr || x.h;
      }
      if (cada) { const x = cada(o, i, L.length); if (x) { fecha(); h += x; } }
    });
    fecha();
    return h;
  }

  // ---------------------------------------------------------------- tabelas
  tabela(t, c) {
    const k = this.k, tp = kid(t, 'tblPr'), est = k.estiloTabela(val(tp, 'tblStyle') || k.padrao.table), lk = kid(tp, 'tblLook'), bits = parseInt(at(lk, 'val') || '0', 16);
    const ol = (n, b) => (at(lk, n) == null ? !!(bits & b) : /^(1|true|on)$/i.test(at(lk, n)));
    const V = { l1: ol('firstRow', 0x20), lu: ol('lastRow', 0x40), c1: ol('firstColumn', 0x80), cu: ol('lastColumn', 0x100), bl: !ol('noHBand', 0x200), bc: !ol('noVBand', 0x400) };
    const bd = { ...est.bd, ...k.bordas(kid(tp, 'tblBorders')) }, mar = { top: 0, bottom: 0, left: 115, right: 115, ...est.mar, ...k.margens(kid(tp, 'tblCellMar')) };
    const linhas = [...dentro(t)].filter((r) => r.localName === 'tr' && !via(r, 'trPr', 'del')).map((r) => {
      const rp = kid(r, 'trPr'); let g = Number(val(rp, 'gridBefore')) || 0;
      const L = { rp, antes: g, cel: [] };
      for (const x of dentro(r)) if (x.localName === 'tc') {
        const cp = kid(x, 'tcPr'), n = Number(val(cp, 'gridSpan')) || 1, vm = kid(cp, 'vMerge'), w = kid(cp, 'tcW');
        L.cel.push({ x, cp, g, n, vm: vm ? at(vm, 'val') || 'continue' : '', w: at(w, 'type') === 'pct' ? -parseFloat(at(w, 'w')) : at(w, 'type') === 'auto' ? 0 : tw(at(w, 'w')) || 0 });
        g += n;
      }
      L.fim = g; L.depois = Number(val(rp, 'gridAfter')) || 0;
      return L;
    });
    const nc = Math.max(1, ...linhas.map((l) => l.fim + l.depois)), grade = kids(kid(t, 'tblGrid'), 'gridCol').map((g) => tw(at(g, 'w')) || 0), tW = kid(tp, 'tblW'), alvo = tw(at(tW, 'w')) || 0;
    const total = at(tW, 'type') === 'pct' || /%$/.test(at(tW, 'w') || '') ? (c.cw * parseFloat(at(tW, 'w'))) / (/%$/.test(at(tW, 'w')) ? 100 : 5000) : 0;
    // A largura de cada célula vale mais que a da grade (é assim que o Word desenha).
    const W = Array(nc).fill(0);
    for (const l of linhas) for (const x of l.cel) if (x.n === 1 && x.w && !W[x.g]) W[x.g] = x.w > 0 ? x.w : ((total || alvo || c.cw) * (x.w < -100 || Number.isInteger(x.w) ? -x.w / 5000 : -x.w / 100));
    for (const l of linhas) for (const x of l.cel) if (x.n > 1 && x.w > 0) { const f = []; let s = x.w; for (let i = x.g; i < x.g + x.n; i++) if (W[i]) s -= W[i]; else f.push(i); if (f.length && s > 0) { const q = f.reduce((a, i) => a + (grade[i] || 0), 0); f.forEach((i) => { W[i] = q ? (s * (grade[i] || 0)) / q : s / f.length; }); } }
    const falta = W.filter((x) => !x).length, soma = () => W.reduce((a, b) => a + b, 0), gs = grade.reduce((a, b) => a + b, 0), livre = Math.max(0, (total || alvo || (gs || c.cw)) - soma());
    W.forEach((x, i) => { if (!x) W[i] = grade[i] || livre / falta; });
    if (total && soma()) { const f = total / soma(); W.forEach((x, i) => { W[i] = x * f; }); }
    const auto = !gs && !linhas.some((l) => l.cel.some((x) => x.w)) && at(tW, 'type') !== 'pct', TW = soma();

    const R = linhas.length, ini = V.l1 ? 1 : 0;
    const cond = (r, g, n) => {
      const q = [], C = est.cond, li = Math.floor((r - ini) / est.bandaL), ci = Math.floor((g - (V.c1 ? 1 : 0)) / est.bandaC), ult = g + n >= nc, linha1 = V.l1 && !r, linhaU = V.lu && r === R - 1 && R > 1;
      if (C.wholeTable) q.push(['t', C.wholeTable]);
      if (V.bc && ci >= 0 && !(V.cu && ult)) q.push(['c', C[ci % 2 ? 'band2Vert' : 'band1Vert']]);
      if (V.bl && li >= 0 && !linhaU && !linha1) q.push(['l', C[li % 2 ? 'band2Horz' : 'band1Horz']]);
      if (linha1) q.push(['l', C.firstRow]); if (linhaU) q.push(['l', C.lastRow]);
      if (V.c1 && !g) q.push(['c', C.firstCol]); if (V.cu && ult) q.push(['c', C.lastCol]);
      if (linha1 && V.c1 && !g) q.push(['x', C.nwCell]); if (linha1 && V.cu && ult) q.push(['x', C.neCell]);
      if (linhaU && V.c1 && !g) q.push(['x', C.swCell]); if (linhaU && V.cu && ult) q.push(['x', C.seCell]);
      return q.filter((x) => x[1]);
    };
    let h = '';
    linhas.forEach((l, r) => {
      const alt = kid(l.rp, 'trHeight'), cab = kid(l.rp, 'tblHeader') && on(kid(l.rp, 'tblHeader')), vazio = (n) => (n ? `<td class="wvz"${n > 1 ? ` colspan="${n}"` : ''}></td>` : '');
      h += `<tr${cab ? ' data-th="1"' : ''}${alt && at(alt, 'hRule') !== 'auto' && tw(at(alt, 'val')) ? ` style="height:${pt(tw(at(alt, 'val')))}pt"` : ''}>${vazio(l.antes)}`;
      for (const x of l.cel) {
        if (x.vm === 'continue' && linhas[r - 1]?.cel.some((y) => y.g === x.g && y.vm)) continue;
        let rs = 1;
        if (x.vm) while (linhas[r + rs]?.cel.some((y) => y.g === x.g && y.vm === 'continue')) rs++;
        const q = cond(r, x.g, x.n), tc = Object.assign({}, est.tc, ...q.map(([, e]) => e.tc), k.celula(x.cp)), topo = !r, base = r + rs >= R, esq = !x.g, dir = x.g + x.n >= nc, S = {};
        const poe = (b, t) => { // bordas da tabela, depois de cada parte do estilo, depois da célula
          if (!b) return;
          const inH = t === 'l' || t === 'x', inV = t === 'c' || t === 'x', def = (lado, v) => { if (v) S[lado] = v; };
          def('top', topo || inH ? b.top : b.insideH); def('bottom', base || inH ? b.bottom : b.insideH); def('left', esq || inV ? b.left : b.insideV); def('right', dir || inV ? b.right : b.insideV);
        };
        poe(bd, 't'); for (const [t2, e] of q) { poe(e.bd, t2); poe(e.tc.bd, t2); }
        const cb = k.celula(x.cp).bd || {}; for (const l2 of ['top', 'right', 'bottom', 'left']) if (cb[l2]) S[l2] = cb[l2];
        const m = { ...mar, ...tc.mar }, css = {}, bs = ['top', 'right', 'bottom', 'left'].map((l2) => cssBorda(S[l2]));
        if (new Set(bs).size === 1) { if (bs[0] !== '0') css.border = bs[0]; } else ['top', 'right', 'bottom', 'left'].forEach((l2, i) => { if (bs[i] !== '0') css[`border-${l2}`] = bs[i]; });
        if (tc.mar) css.padding = ['top', 'right', 'bottom', 'left'].map((l2) => `${pt(m[l2])}pt`).join(' ');
        if (tc.shd) css['background-color'] = tc.shd;
        if (tc.va && tc.va !== 'top') css['vertical-align'] = tc.va === 'center' ? 'middle' : 'bottom';
        const td = val(x.cp, 'textDirection');
        if (/btLr|tbRl/.test(td || '')) css['writing-mode'] = td === 'btLr' ? 'sideways-lr' : 'vertical-rl';
        const w = W.slice(x.g, x.g + x.n).reduce((a, b) => a + b, 0) - m.left - m.right;
        const dentroCel = this.blocos(x.x, { ...c, celula: true, nivel: (c.nivel || 0) + 1, cw: Math.max(200, w), fundo: tc.shd || c.fundo, tb: { p: Object.assign({}, c.tb?.p, est.p, ...q.map(([, e]) => e.p)), r: Object.assign({}, c.tb?.r, est.r, ...q.map(([, e]) => e.r)) } });
        h += `<td${x.n > 1 ? ` colspan="${x.n}"` : ''}${rs > 1 ? ` rowspan="${rs}"` : ''}${estiloAttr(css)}>${dentroCel || '<p><br></p>'}</td>`;
      }
      h += `${vazio(nc - l.fim)}</tr>`;
    });

    const fl = kid(tp, 'tblpPr'), jc = at(fl, 'tblpXSpec') || val(tp, 'jc') || est.jc || 'left', i0 = tw(at(kid(tp, 'tblInd'), 'w')) ?? est.ind ?? 0, css = {};
    if (!auto) { css.width = `${pt(TW)}pt`; css['table-layout'] = 'fixed'; }
    if (/center|right|end|outside/.test(jc)) { const sobra = c.cw - TW, e = jc === 'center' ? sobra / 2 : sobra; if (sobra >= 0 || auto) { css['margin-left'] = 'auto'; if (jc === 'center') css['margin-right'] = 'auto'; } else css['margin-left'] = `${pt(e)}pt`; }
    else { const x = fl ? (tw(at(fl, 'tblpX')) || 0) - (at(fl, 'horzAnchor') === 'page' ? c.geo?.[5] * 15 || 0 : 0) : i0 - (k.compat < 15 && !c.nivel ? mar.left : 0); if (x) css['margin-left'] = `${pt(x)}pt`; }
    if (fl) { const y = tw(at(fl, 'tblpY')) || 0; if (y > 0 && !/page|margin/.test(at(fl, 'vertAnchor') || '')) css['margin-top'] = `${pt(y)}pt`; }
    const cm = [mar.top, mar.right, mar.bottom, mar.left].map((x) => `${pt(x)}pt`).join(' ');
    if (cm !== '0pt 5.4pt 0pt 5.4pt') css['--cm'] = cm;
    const w = this.iw.get(t);
    return `<table class="wt"${w === undefined ? '' : ` data-w="${w}"`}${estiloAttr(css)}>${auto ? '' : `<colgroup>${W.map((x) => `<col style="width:${pt(x)}pt">`).join('')}</colgroup>`}<tbody>${h}</tbody></table>`;
  }

  // ---------------------------------------------------------------- desenhos
  /** Cor de DrawingML (schemeClr, srgbClr…) com as variações de brilho. */
  corD(e) {
    const x = e && (/Clr$/.test(e.localName) ? e : [...e.children].find((y) => /Clr$/.test(y.localName)));
    if (!x) return '';
    const v = x.getAttribute('val');
    let c = x.localName === 'schemeClr' ? (v === 'phClr' ? this.ph || '#000000' : this.k.cores[this.k.mapa[v] || v] || '#000000') : hex(x.getAttribute('lastClr') || v) || { white: '#ffffff', black: '#000000', red: '#ff0000', yellow: '#ffff00', blue: '#0000ff', green: '#008000' }[v] || '#000000';
    let alfa = 1;
    for (const m of x.children) {
      const n = Number(m.getAttribute('val')) / 100000;
      if (m.localName === 'lumMod') c = lum(c, (l) => l * n); else if (m.localName === 'lumOff') c = lum(c, (l) => l + n);
      else if (m.localName === 'shade') c = mistura(c, '#000000', n); else if (m.localName === 'tint') c = mistura(c, '#ffffff', n); else if (m.localName === 'alpha') alfa = n;
    }
    return alfa < 1 ? `rgba(${rgb(c).join(',')},${r2(alfa)})` : c;
  }
  preenche(sp, est) {
    for (const f of sp?.children || []) {
      if (f.localName === 'noFill') return '';
      if (f.localName === 'solidFill') return this.corD(f);
      if (f.localName === 'gradFill') { const g = kids(kid(f, 'gsLst'), 'gs').map((x) => [Number(x.getAttribute('pos')) / 1000, this.corD(x)]).sort((a, b) => a[0] - b[0]); return `linear-gradient(${90 + (Number(kid(f, 'lin')?.getAttribute('ang')) || 0) / 60000}deg,${g.map(([p, c]) => `${c} ${p}%`).join(',')})`; }
      if (f.localName === 'pattFill') return this.corD(kid(f, 'bgClr')) || this.corD(kid(f, 'fgClr'));
      if (f.localName === 'blipFill') { const s = this.midia.get(this.rel(kid(f, 'blip')?.getAttribute('r:embed'))?.alvo); return s ? `url('${s}') center/100% 100%` : ''; }
    }
    const r = kid(est, 'fillRef');
    return Number(r?.getAttribute('idx')) ? this.corD(r) : '';
  }
  contorno(sp, est) {
    const l = kid(sp, 'ln'), r = kid(est, 'lnRef'), i = Number(r?.getAttribute('idx')) || 0, cor = kid(l, 'noFill') ? '' : this.corD(kid(l, 'solidFill')) || (i ? this.corD(r) : '');
    if (!cor) return null;
    const d = kid(l, 'prstDash')?.getAttribute('val') || 'solid';
    return { c: cor, w: l?.getAttribute('w') ? emu(l.getAttribute('w')) : this.k.linhasTema[i - 1] || 0.75, s: /dash/i.test(d) ? 'dashed' : /dot/i.test(d) ? 'dotted' : 'solid', a: kid(l, 'headEnd')?.getAttribute('type'), z: kid(l, 'tailEnd')?.getAttribute('type') };
  }
  caminho(g, w, h) {
    const c = kid(kid(g, 'pathLst'), 'path'), W = Number(c?.getAttribute('w')) || 1, H = Number(c?.getAttribute('h')) || 1;
    return kids(kid(g, 'pathLst'), 'path').map((p) => [...p.children].map((m) => {
      const P = kids(m, 'pt').map((q) => `${r2((Number(q.getAttribute('x')) / W) * w)} ${r2((Number(q.getAttribute('y')) / H) * h)}`).join(' ');
      return { moveTo: `M${P}`, lnTo: `L${P}`, cubicBezTo: `C${P}`, quadBezTo: `Q${P}`, close: 'Z' }[m.localName] || '';
    }).join('')).join('');
  }
  /** Uma figura, forma ou grupo do DrawingML, ocupando w × h pontos. */
  forma(n, w, h, c, css = {}, attr = '') {
    const sp = kid(n, 'spPr') || kid(n, 'grpSpPr'), xf = kid(sp, 'xfrm'), rot = (Number(xf?.getAttribute('rot')) || 0) / 60000, fh = xf?.getAttribute('flipH') === '1', fv = xf?.getAttribute('flipV') === '1', est = kid(n, 'style');
    const gira = [rot ? `rotate(${r2(rot)}deg)` : '', fh || fv ? `scale(${fh ? -1 : 1},${fv ? -1 : 1})` : ''].filter(Boolean).join(' ');
    const S = { width: `${w}pt`, height: `${h}pt`, ...css };
    if (n.localName === 'pic') {
      const b = acha(n, 'blip'), alvo = this.rel(b?.getAttribute('r:embed') || b?.getAttribute('r:link'))?.alvo, r = acha(n, 'srcRect'), rc = ['l', 't', 'r', 'b'].map((x) => (Number(r?.getAttribute(x)) || 0) / 100000), ln = this.contorno(sp, null), alt = escHTML(kid(kid(n, 'nvPicPr'), 'cNvPr')?.getAttribute('descr') || '');
      let src = this.midia.get(alvo);
      if (!src) { this.avisos.add('imagem'); return `<span class="wsem"${attr}${estiloAttr(S)}>Imagem</span>`; }
      if (rc.some(Boolean)) src = `cais-recorte:${this.recortes.push({ src, rc }) - 1}`;
      if (gira) S.transform = gira;
      if (ln) S.border = `${ln.w}pt ${ln.s} ${ln.c}`;
      const op = kid(b, 'alphaModFix')?.getAttribute('amt');
      if (op) S.opacity = r2(Number(op) / 100000); else if (kid(b, 'lum')) S.opacity = 0.35;
      return `<img class="wi"${attr} src="${src}" alt="${alt}"${estiloAttr(S)}>`;
    }
    if (/^(wgp|grpSp|wpc|lockedCanvas)$/.test(n.localName)) {
      const e = kid(xf, 'ext'), ce = kid(xf, 'chExt') || e, co = kid(xf, 'chOff'), fx = w / (emu(ce?.getAttribute('cx')) || w), fy = h / (emu(ce?.getAttribute('cy')) || h), x0 = emu(co?.getAttribute('x')), y0 = emu(co?.getAttribute('y'));
      if (gira) S.transform = gira;
      const f = [...dentro(n)].filter((x) => /^(pic|wsp|sp|cxnSp|wgp|grpSp)$/.test(x.localName)).map((x) => {
        const q = kid(kid(x, 'spPr') || kid(x, 'grpSpPr'), 'xfrm'), o = kid(q, 'off'), t = kid(q, 'ext');
        return this.forma(x, r2(emu(t?.getAttribute('cx')) * fx), r2(emu(t?.getAttribute('cy')) * fy), c, { position: 'absolute', left: `${r2((emu(o?.getAttribute('x')) - x0) * fx)}pt`, top: `${r2((emu(o?.getAttribute('y')) - y0) * fy)}pt` });
      }).join('');
      return `<span class="ws"${attr}${estiloAttr(S)}>${f}</span>`;
    }
    const g = kid(sp, 'prstGeom')?.getAttribute('prst') || (kid(sp, 'custGeom') ? 'custom' : 'rect'), fundo = this.preenche(sp, est), ln = this.contorno(sp, est), linha = /line|connector/i.test(g), av = Number(/val (-?\d+)/.exec(acha(sp, 'gd')?.getAttribute('fmla') || '')?.[1]);
    const d = g === 'custom' ? this.caminho(kid(sp, 'custGeom'), w, h) : FORMAS[g]?.replace(/(\d+) (\d+)/g, (_, x, y) => `${r2((x * w) / 100)} ${r2((y * h) / 100)}`) || (linha ? `M${fh ? w : 0} ${fv ? h : 0}L${fh ? 0 : w} ${fv ? 0 : h}` : '');
    let svg = '';
    if (d) {
      const t = ln && linha ? Math.max(6, ln.w * 4) : 0, ang = Math.atan2((fv ? -h : h), (fh ? -w : w)), seta = (x, y, a) => `<path d="M${r2(x)} ${r2(y)}L${r2(x - t * Math.cos(a - 0.4))} ${r2(y - t * Math.sin(a - 0.4))}L${r2(x - t * Math.cos(a + 0.4))} ${r2(y - t * Math.sin(a + 0.4))}Z" fill="${ln.c}"/>`;
      const setas = t ? (ln.z && ln.z !== 'none' ? seta(fh ? 0 : w, fv ? 0 : h, ang) : '') + (ln.a && ln.a !== 'none' ? seta(fh ? w : 0, fv ? h : 0, ang + Math.PI) : '') : '';
      svg = `<svg viewBox="0 0 ${w || 1} ${h || 1}" preserveAspectRatio="none"><path d="${d}" fill="${linha || !fundo || /^(lin|url)/.test(fundo) ? (/^lin/.test(fundo) ? /#\w{6}/.exec(fundo)?.[0] : 'none') : fundo}"${ln ? ` stroke="${ln.c}" stroke-width="${ln.w}"${ln.s === 'solid' ? '' : ' stroke-dasharray="4 3"'}` : ''}/>${setas}</svg>`;
      if (rot) S.transform = `rotate(${r2(rot)}deg)`;
    } else {
      if (fundo) S.background = fundo;
      if (ln) S.border = `${ln.w}pt ${ln.s} ${ln.c}`;
      if (REDONDAS[g] !== undefined) S['border-radius'] = `${r2(Math.min(w, h) * (Number.isFinite(av) ? av / 100000 : REDONDAS[g]))}pt`; else if (/ellipse|Connector$/.test(g)) S['border-radius'] = '50%';
      if (rot) S.transform = `rotate(${r2(rot)}deg)`;
    }
    const tx = acha(kid(n, 'txbx'), 'txbxContent'), bp = kid(n, 'bodyPr'), ins = (k2, v) => emu(bp?.getAttribute(k2) ?? v);
    let dentroF = '';
    if (tx) {
      const pad = [ins('tIns', 45720), ins('rIns', 91440), ins('bIns', 45720), ins('lIns', 91440)], an = bp?.getAttribute('anchor');
      if (kid(bp, 'spAutoFit')) { S['min-height'] = S.height; S.height = 'auto'; }
      dentroF = `<div class="wsx${an === 'ctr' ? ' meio' : an === 'b' ? ' baixo' : ''}" style="padding:${pad.map((x) => `${x}pt`).join(' ')}">${this.caixa(tx, { ...c, cw: (w - pad[1] - pad[3]) * 20, cor: this.corD(kid(est, 'fontRef')) || '#000000', fundo: hex(fundo.slice(1)) || '' })}</div>`;
    }
    return `<span class="ws"${attr}${estiloAttr(S)}>${svg}${dentroF}</span>`;
  }
  caixa(tx, c) { const campos = this.campos; this.campos = []; const h = this.blocos(tx, { ...c, celula: true, nivel: 1, tb: undefined }); this.campos = campos; return h; }

  desenho(x, c, o) {
    const n = this.id.get(x), attr = n === undefined ? '' : ` data-d="${n}"`;
    if (x.localName !== 'drawing') return this.vml(x, c, o, attr);
    const a = x.firstElementChild, e = kid(a, 'extent'), w = emu(e?.getAttribute('cx')), h = emu(e?.getAttribute('cy')), gd = acha(a, 'graphicData'), f = [...dentro(gd)][0];
    if (!f || kid(a, 'docPr')?.getAttribute('hidden') === '1' || (w < 0.2 && h < 0.2)) return null;
    const monta = (css) => {
      if (/^(pic|wsp|wgp|wpc|lockedCanvas)$/.test(f.localName)) return this.forma(f, w, h, c, css, attr);
      const nome = f.localName === 'chart' ? 'Gráfico' : f.localName === 'relIds' ? 'SmartArt' : 'Objeto';
      this.avisos.add(nome);
      return `<span class="wsem"${attr}${estiloAttr({ width: `${w}pt`, height: `${h}pt`, ...css })}>${nome} do Word</span>`;
    };
    const img = f.localName === 'pic', bloco = !img && /txbxContent/.test(f.outerHTML);
    if (a.localName === 'inline') return { h: monta({}), img: true, bloco, n: 0 };
    return this.ancora(a, w, h, c, o, monta, img);
  }
  /** Objeto solto na página: fundo/frente do texto, ao lado do texto ou entre as linhas. */
  ancora(a, w, h, c, o, monta, img) {
    const [pw, ph, mt, mr, mb, ml] = (c.geo || [794, 1123, 94, 94, 94, 94]).map((v) => v * 0.75), cw = c.cw / 20, il = pt(o.il || 0), H = kid(a, 'positionH'), V = kid(a, 'positionV'), rh = H?.getAttribute('relativeFrom') || 'column', rv = V?.getAttribute('relativeFrom') || 'paragraph';
    const pos = (P, ini, tam, eu) => { const al = kid(P, 'align')?.textContent, off = kid(P, 'posOffset') ? emu(kid(P, 'posOffset').textContent) : 0; return ini + (al ? ({ center: (tam - eu) / 2, right: tam - eu, outside: tam - eu, bottom: tam - eu }[al] || 0) : off); };
    const col = c.celula ? 0 : 1; // posição medida a partir da coluna de texto
    const X = /page|leftMargin/.test(rh) ? pos(H, -ml * col, pw, w) : rh === 'rightMargin' ? pos(H, pw - mr - ml, mr, w) : pos(H, 0, cw, w), Y = rv === 'page' || rv === 'topMargin' ? pos(V, 0, ph, h) : rv === 'margin' ? pos(V, mt, ph - mt - mb, h) : rv === 'bottomMargin' ? pos(V, ph - mb, mb, h) : pos(V, 0, h, h);
    const pag = !/paragraph|line/.test(rv), tipo = [...a.children].find((y) => y.localName.startsWith('wrap'))?.localName || 'wrapNone', [dt, db, dl, dr] = ['distT', 'distB', 'distL', 'distR'].map((q) => emu(a.getAttribute(q)));
    const largo = w > cw * 0.72;
    if (tipo === 'wrapNone' || c.hf || (pag && (largo || tipo === 'wrapTopAndBottom'))) {
      const atras = a.getAttribute('behindDoc') === '1' || c.hf, css = { position: 'absolute', left: `${r2(X - (pag && c.hf ? 0 : il))}pt`, top: `${r2(Y)}pt`, 'z-index': atras ? -1 : 2, 'text-indent': 0 };
      const r = monta(css);
      return { h: pag ? r.replace(/ data-d="/, ` data-pv="${r2(Y)}"$&`) : r, bloco: !img, abs: !(pag && c.hf), img: true };
    }
    if (tipo === 'wrapTopAndBottom' || largo) {
      return { faixa: pag ? 0 : Math.max(0, Y), faz: (y) => monta({ display: 'block', 'margin-left': `${r2(X - il)}pt`, 'margin-top': `${r2(y + dt)}pt`, 'margin-bottom': `${r2(db)}pt`, 'text-indent': 0 }), bloco: !img, img: true, n: 0 };
    }
    const esq = X + w / 2 <= cw / 2;
    return { h: monta({ float: esq ? 'left' : 'right', margin: `${r2(Math.max(0, pag ? 0 : Y) + dt)}pt ${r2(esq ? dr : Math.max(0, cw - X - w))}pt ${r2(db)}pt ${r2(esq ? Math.max(0, X - il) : dl)}pt`, 'text-indent': 0 }), bloco: !img, img: true, flut: true };
  }

  vml(x, c, o, attr) {
    const s = [...x.getElementsByTagNameNS('urn:schemas-microsoft-com:vml', '*')].find((y) => /^(shape|rect|roundrect|oval|line|group)$/.test(y.localName) && y.getAttribute('id') !== null) || [...x.children].find((y) => /^(shape|rect|roundrect|oval|line|group)$/.test(y.localName));
    if (!s) return null;
    const st = Object.fromEntries((s.getAttribute('style') || '').split(';').map((y) => y.split(':').map((z) => z.trim())).filter((y) => y[1])), med = (v) => { const m = /^(-?[\d.]+)(\w*)/.exec(v || ''); return m ? r2(m[1] * ({ in: 72, cm: 28.35, mm: 2.835, px: 0.75, pt: 1, '': 0.75 }[m[2]] ?? 1)) : 0; };
    const w = med(st.width), h = med(st.height), im = acha(s, 'imagedata'), tx = acha(s, 'txbxContent'), tp = acha(s, 'textpath'), cor = (v) => { const m = /#([0-9a-f]{3,6})/i.exec(v || ''); return m ? `#${m[1].length === 3 ? [...m[1]].map((q) => q + q).join('') : m[1]}`.toLowerCase() : { white: '#ffffff', black: '#000000', red: '#ff0000', silver: '#c0c0c0', gray: '#808080', yellow: '#ffff00', blue: '#0000ff' }[(v || '').split(' ')[0]] || ''; };
    if (s.getAttribute('o:hr') === 't') return { h: `<span class="ws"${attr} style="display:block;height:${Math.max(1, h)}pt;background:${cor(s.getAttribute('fillcolor')) || '#a0a0a0'}"></span>`, bloco: true, n: 0 };
    const geo = (c.geo || [794, 1123, 94, 94, 94, 94]).map((v) => v * 0.75), css = {};
    let abs = st.position === 'absolute';
    if (abs) {
      const rel = st['mso-position-horizontal-relative'], al = st['mso-position-horizontal'], av = st['mso-position-vertical'], pv = /page|margin/.test(st['mso-position-vertical-relative'] || ''), cw = c.cw / 20;
      const X = al === 'center' ? (cw - w) / 2 + (rel === 'page' ? (geo[3] - geo[5]) / 2 : 0) : al === 'right' ? cw - w : med(st['margin-left']) - (rel === 'page' ? geo[5] : 0), Y = av === 'center' ? (geo[1] - h) / 2 : med(st['margin-top']) + (pv && st['mso-position-vertical-relative'] === 'margin' ? geo[2] : 0);
      Object.assign(css, { position: 'absolute', left: `${r2(X - ((pv || av === 'center') && c.hf ? 0 : pt(o.il || 0)))}pt`, top: `${r2(Y)}pt`, 'z-index': Number(st['z-index']) < 0 || c.hf ? -1 : 2, 'text-indent': 0 });
      if (c.hf && (pv || av === 'center')) abs = false;
      if (st.rotation) css.transform = `rotate(${parseFloat(st.rotation)}deg)`;
    }
    const src = im && this.midia.get(this.rel(im.getAttribute('r:id') || im.getAttribute('o:relid'))?.alvo), S = { width: `${w}pt`, height: `${h}pt`, ...css };
    if (im) {
      if (!src) { this.avisos.add('imagem'); return { h: `<span class="wsem"${attr}${estiloAttr(S)}>Objeto</span>`, img: true, abs, n: 0 }; }
      if (im.getAttribute('gain') || im.getAttribute('blacklevel')) S.opacity = 0.35;
      return { h: `<img class="wi"${attr} src="${src}" alt="${escHTML(im.getAttribute('o:title') || '')}"${estiloAttr(S)}>`, img: true, abs, n: 0 };
    }
    if (tp) { // marca d'água de texto
      const t = tp.getAttribute('string') || '', tam = r2(Math.min(h, (w / (largura(t, 'Calibri', 100) / 20)) * 100));
      abs = abs && !c.hf; return { h: `<span class="ws"${attr}${estiloAttr({ ...S, color: cor(s.getAttribute('fillcolor')) || '#c0c0c0', opacity: 0.5, 'font-size': `${tam}pt`, 'line-height': `${h}pt`, 'text-align': 'center', 'white-space': 'nowrap' })}>${escHTML(t)}</span>`, bloco: true, abs, n: 0 };
    }
    if (s.getAttribute('filled') !== 'f' && s.localName !== 'line') S.background = cor(s.getAttribute('fillcolor')) || '#ffffff';
    if (s.getAttribute('stroked') !== 'f') S.border = `${med(s.getAttribute('strokeweight')) || 0.75}pt solid ${cor(s.getAttribute('strokecolor')) || '#000000'}`;
    if (s.localName === 'roundrect') S['border-radius'] = `${r2(Math.min(w, h) * 0.167)}pt`; else if (s.localName === 'oval') S['border-radius'] = '50%';
    if (!tx && s.localName === 'shape') return null;
    return { h: `<span class="ws"${attr}${estiloAttr(S)}>${tx ? `<div class="wsx" style="padding:3.6pt 7.2pt">${this.caixa(tx, { ...c, cw: (w - 14.4) * 20, cor: '', fundo: '' })}</div>` : ''}</span>`, bloco: true, abs, img: true, n: 0 };
  }

  // ---------------------------------------------------------------- documento inteiro
  /** Estilos do arquivo para p e h1…h6: base do HTML e do que for digitado depois. */
  bases() {
    const k = this.k, faz = (id) => { const e = k.estilo(id), o = { ...k.dp, ...e.p, r: { ...k.dr, ...e.r } }, t = this.texto(o.r, {}, {}, o); return this.cssPar(o, t, this.altura(o, t.f, t.sz).v); };
    this.base = { p: faz(k.padrao.paragraph) };
    for (const s of k.est.values()) { const m = /^heading ([1-6])$/.exec(s.nome); if (m && s.tipo === 'paragraph') this.base[`h${m[1]}`] = faz(s.id); }
  }
  secoes(body) {
    const l = [];
    let antes = { header: {}, footer: {} };
    for (const e of body.getElementsByTagNameNS(body.namespaceURI, 'sectPr')) {
      if (e.parentNode !== body && e.parentNode.localName !== 'pPr') continue;
      const z = kid(e, 'pgSz'), m = kid(e, 'pgMar'), px = (n, d) => r2(Math.abs(tw(at(m, n)) ?? d) / 15), s = { header: { ...antes.header }, footer: { ...antes.footer } };
      for (const r of e.children) if (/^(header|footer)Reference$/.test(r.localName)) s[r.localName.slice(0, 6)][at(r, 'type') || 'default'] = at(r, 'id');
      s.geo = [r2((tw(at(z, 'w')) || 11906) / 15), r2((tw(at(z, 'h')) || 16838) / 15), px('top', 1440), px('right', 1440), px('bottom', 1440), r2(px('left', 1440) + (tw(at(m, 'gutter')) || 0) / 15)];
      s.hd = px('header', 720); s.fd = px('footer', 720); s.tipo = val(e, 'type') || 'nextPage'; s.capa = !!kid(e, 'titlePg') && on(kid(e, 'titlePg')); s.peso = 0;
      s.col = Number(at(kid(e, 'cols'), 'num')) || 1; s.esp = r2((tw(at(kid(e, 'cols'), 'space')) || 720) / 15); s.ini = Number(at(kid(e, 'pgNumType'), 'start') ?? NaN); s.fmt = at(kid(e, 'pgNumType'), 'fmt') || 'decimal';
      s.cw = (s.geo[0] - s.geo[3] - s.geo[5]) * 15;
      l.push(s); antes = s;
    }
    return l.length ? l : [{ header: {}, footer: {}, geo: [794, 1123, 94, 94, 94, 94], hd: 48, fd: 48, tipo: 'nextPage', col: 1, peso: 0, cw: 9090 }];
  }
  /** Cabeçalho e rodapé de uma seção: { headerHTML, footerHTML, capa, par }. */
  cabecalhos(s) {
    const um = (r) => {
      const alvo = r && this.k.rels.get(this.k.doc).get(r)?.alvo, x = this.k.partes.get(alvo);
      if (!x) return '';
      this.parte = alvo; this.campos = [];
      const h = this.blocos(x.documentElement, { geo: s.geo, cw: s.cw, hf: true });
      this.parte = this.k.doc; this.campos = [];
      return h;
    };
    const par = (t) => ({ headerHTML: um(s.header[t]), footerHTML: um(s.footer[t]) });
    return { ...par('default'), ...(s.capa ? { capa: par('first') } : {}), ...(this.k.paresImpares ? { par: par('even') } : {}) };
  }
  async ler() {
    const k = this.k, body = kid(k.partes.get(k.doc).documentElement, 'body');
    this.bases();
    const S = this.secoes(body);
    let si = 0;
    for (const n of dentro(body)) { if (!S[si]) break; S[si].peso += n.textContent.length + 1; if (via(n, 'pPr', 'sectPr')) si++; }
    const M = S.reduce((a, b) => (b.peso > a.peso ? b : a)), c = { geo: S[0].geo, cw: S[0].cw / S[0].col };
    si = 0;
    // Seções com página ou margens diferentes ficam num bloco próprio (data-s); a troca de página vira hr.pb.
    const muda = (s) => JSON.stringify([s.geo, s.col]) !== JSON.stringify([M.geo, M.col]), abre = (i) => (muda(S[i]) ? `<div class="wsec" data-s="${i}">` : ''), fecha = (i) => (muda(S[i]) ? '</div>' : '');
    let html = abre(0) + this.blocos(body, c, (o, i, n) => {
      if (!o.sec || !S[si + 1] || i === n - 1) return '';
      si++; c.geo = S[si].geo; c.cw = S[si].cw / S[si].col;
      return `${fecha(si - 1)}${S[si].tipo === 'continuous' ? '' : `<hr class="pb" data-s="${si}">`}${abre(si)}`;
    }) + fecha(si);
    html += this.htmlNotas();
    const mi = S.indexOf(M), base = this.cabecalhos(M), iguais = (a, b) => JSON.stringify([a.header, a.footer, a.capa, a.geo]) === JSON.stringify([b.header, b.footer, b.capa, b.geo]);
    const secs = S.length > 1 ? S.map((s, i) => ({ geo: s.geo, hd: s.hd, fd: s.fd, col: s.col, esp: s.esp, ...(Number.isFinite(s.ini) ? { ini: s.ini } : {}), ...(s.fmt !== 'decimal' ? { fmt: s.fmt } : {}), ...(i === mi || iguais(s, M) ? {} : { cab: this.cabecalhos(s) }) })) : undefined;
    const feitos = await Promise.all(this.recortes.map(recorta)), poe = (h) => h && h.replace(/cais-recorte:(\d+)/g, (_, i) => feitos[i]), b = this.base.p, cab = JSON.parse(poe(JSON.stringify(base)));
    const texto = (h) => new DOMParser().parseFromString((h || '').replace(/<\/(p|td|div|h\d)>/g, ' $&'), 'text/html').body.textContent.replace(/\s+/g, ' ').trim(), tira = (o, ...q) => cssTexto(Object.fromEntries(Object.entries(o).filter(([x]) => !q.includes(x))));
    const num = {};
    for (const id of this.listas) { const d = k.lista(id); num[id] = { a: d.a, so: d.so, n: d.n.map((n) => n && { f: n.f, t: n.t, s: n.s, l: n.l, r: n.r, p: [n.p.il, n.p.ti] }) }; }
    return {
      html: poe(html) || '<p><br></p>', tam: M.geo.slice(0, 2), mar: M.geo.slice(2), hd: M.hd, fd: M.fd, principal: mi, ...(secs ? { secs: JSON.parse(poe(JSON.stringify(secs))) } : {}), ...(Number.isFinite(M.ini) ? { ini: M.ini } : {}),
      font: b['font-family'], size: parseFloat(b['font-size']), line: parseFloat(b['line-height']), after: parseFloat(b['margin-bottom']), tab: r2(k.tabPadrao / 15), kern: !!(k.dr.kern || k.estilo(k.padrao.paragraph).r.kern),
      est: { cor: b.color, p: tira(b, 'font-family', 'font-size', 'line-height', 'margin-bottom', 'color'), ...Object.fromEntries(Object.entries(this.base).filter(([t]) => t !== 'p').map(([t, o]) => [t, cssTexto(o)])) },
      ...cab, header: texto(cab.headerHTML), footer: texto(cab.footerHTML), pageNumbers: /data-f="PAGE"/.test(`${cab.headerHTML}${cab.footerHTML}`), num, avisos: [...this.avisos],
    };
  }
  htmlNotas() {
    let h = '';
    for (let i = 0; i < this.notas.length; i++) {
      const { tipo, id } = this.notas[i], alvo = this.k.alvo(tipo === 'f' ? 'footnotes' : 'endnotes'), e = [...this.k.partes.get(alvo)?.documentElement.children || []].find((x) => at(x, 'id') === id);
      if (!e) continue;
      this.parte = alvo;
      h += `<div class="wnota" data-fn="${tipo}${id}">${this.blocos(e, { geo: [794, 1123, 94, 94, 94, 94], cw: 9000, nota: i + 1, celula: true, nivel: 1 })}</div>`;
      this.parte = this.k.doc;
    }
    return h && `<div class="wnotas"><p class="wntit">Notas</p>${h}</div>`;
  }
}

/** Recorta a imagem como no Word (o resultado é uma imagem nova, já cortada). */
async function recorta({ src, rc: [l, t, r, b] }) {
  try {
    const i = new Image(); i.src = src; await i.decode();
    const W = i.naturalWidth, H = i.naturalHeight, w = Math.max(1, Math.round(W * (1 - l - r))), h = Math.max(1, Math.round(H * (1 - t - b))), c = document.createElement('canvas');
    c.width = w; c.height = h; c.getContext('2d').drawImage(i, -W * l, -H * t);
    return c.toDataURL(src.startsWith('data:image/jpeg') ? 'image/jpeg' : 'image/png', 0.92);
  } catch { return src; }
}

/** Equação do Word em texto corrido (frações com barra, expoentes e índices). */
function matematica(e) {
  const f = (x) => [...x.children].map(f1).join(''), g = (x, n) => f(kid(x, n) || { children: [] });
  const f1 = (x) => {
    switch (x.localName) {
      case 't': return escHTML(x.textContent);
      case 'f': return `(${g(x, 'num')})/(${g(x, 'den')})`.replace(/\(([\p{L}\p{N}]+)\)/gu, '$1');
      case 'sSup': return `${g(x, 'e')}<sup>${g(x, 'sup')}</sup>`;
      case 'sSub': return `${g(x, 'e')}<sub>${g(x, 'sub')}</sub>`;
      case 'sSubSup': return `${g(x, 'e')}<sub>${g(x, 'sub')}</sub><sup>${g(x, 'sup')}</sup>`;
      case 'rad': return `√(${g(x, 'e')})`;
      case 'nary': return `${kid(kid(x, 'naryPr'), 'chr')?.getAttribute('m:val') || '∫'}<sub>${g(x, 'sub')}</sub><sup>${g(x, 'sup')}</sup>${g(x, 'e')}`;
      case 'd': return `${kid(kid(x, 'dPr'), 'begChr')?.getAttribute('m:val') ?? '('}${kids(x, 'e').map(f).join('; ')}${kid(kid(x, 'dPr'), 'endChr')?.getAttribute('m:val') ?? ')'}`;
      case 'rPr': case 'ctrlPr': return '';
      default: return f(x);
    }
  };
  return f(e);
}

/** CSS do que veio do Word: vale na tela, na impressão e no HTML exportado. */
export function cssWord(d) {
  const e = d.est || {}, P = (x) => x.split(',').map((y) => `.dcw ${y}`).join(',');
  return `
.dcw{font-family:${d.font};font-size:${d.size}pt;line-height:${d.line};color:${e.cor || '#000'};white-space:pre-wrap;overflow-wrap:break-word;${d.kern ? '' : 'font-kerning:none;font-variant-ligatures:none;'}}
${P('p,.wp,.wl>li')}{${e.p || ''};margin-bottom:${d.after}pt}
${['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].filter((t) => e[t]).map((t) => `.dcw ${t}{${e[t]}}`).join('\n')}
.dcw .wl{margin:0;padding:0;list-style:none}
.dcw [data-n]::before{content:attr(data-n);display:inline-block;box-sizing:border-box;min-width:var(--nl,0);margin-left:var(--nm,0);white-space:pre;text-indent:0;text-align:left;letter-spacing:normal;text-transform:none;color:var(--nc,inherit);font-family:var(--nf,inherit);font-size:var(--ns,inherit);font-weight:var(--nw,inherit);font-style:var(--ni,inherit)}
.dcw [style*="--m:"]::after{content:"";font-size:var(--m)}
.dcw sup,.dcw sub{font-size:.65em;line-height:0;vertical-align:baseline;position:relative}
.dcw sup{top:-.46em}
.dcw sub{top:.18em}
.dcw a.wa,.dcw a.wfn{color:inherit;text-decoration:none}
.dcw table.wt{border-collapse:collapse;width:auto;margin:0}
.dcw table.wt td{border:0;min-width:0;padding:var(--cm,0 5.4pt)}
.dcw .wtab{display:inline-block;white-space:pre;tab-size:0;text-indent:0;clip-path:inset(-3px 0);direction:rtl;min-width:1px}
.dcw .wtab[data-l]::after{content:"${'.'.repeat(220)}"}
.dcw .wtab[data-l="h"]::after{content:"${'-'.repeat(200)}"}
.dcw .wtab[data-l="u"]::after{content:"${'_'.repeat(160)}"}
.dcw img.wi{max-width:none;vertical-align:baseline}
.dcw .ws{display:inline-block;position:relative;box-sizing:border-box;vertical-align:bottom;text-indent:0;white-space:normal}
.dcw .ws>svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}
.dcw .wsx{position:relative;box-sizing:border-box;min-height:100%;height:100%;display:flex;flex-direction:column;white-space:pre-wrap}
.dcw .wsx>:last-child{margin-bottom:0}
.dcw .wsx.meio::before,.dcw .wsx.baixo::before,.dcw .wsx.meio::after{content:"";flex:1}
.dcw .wsem{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;border:1px dashed #b8bcc4;background:#f6f7f9;color:#7b8190;font:12px -apple-system,Helvetica,Arial,sans-serif;text-indent:0;overflow:hidden}
.dcw .wnotas{margin-top:18pt;padding-top:6pt;border-top:.75pt solid #000;font-size:10pt}
.dcw .wntit{font-weight:700;margin:0 0 4pt;text-indent:0;text-align:left}
.dcw a.wfn:hover{color:#0a66d8}`;
}

/** Abre um .docx (ArrayBuffer) e devolve os campos do documento do Cais. */
export async function lerDocx(dados) {
  const L = new Leitor(await Pacote.abrir(dados));
  await L.imagens();
  return { ...(await L.ler()), word: { zip: base64(new Uint8Array(dados)) } };
}

// ==================================================================== gravar
const FORA = /^(contenteditable|data-n|data-l|spellcheck|start)$/;
/** Assinatura do conteúdo de um elemento, sem o que muda sozinho na tela (números, larguras de tabulação, folhas). */
function assina(e, n = 7, so) {
  const mais = (t) => { for (let i = 0; i < t.length; i++) n = Math.imul(n ^ t.charCodeAt(i), 16777619); n = Math.imul(n ^ 31, 16777619); };
  const anda = (x) => {
    if (x.nodeType === 3) { mais(x.data); return; }
    if (x.nodeType !== 1 || x.matches('.dc-esp')) return;
    mais(x.tagName);
    for (const a of [...x.attributes].sort((q, w) => (q.name < w.name ? -1 : 1))) {
      if (FORA.test(a.name) || (a.name === 'style' && x.matches('.wtab'))) continue;
      let v = a.value;
      if (a.name === 'class') v = v.replace(/\b(sel|dc-alto)\b/g, '').replace(/\s+/g, ' ').trim();
      if (a.name === 'style') v = (x.style?.cssText ?? v).replace(/(--pc|--fh|clip-path):[^;]*;?|\s+/g, '').replace(x.dataset.pv ? /top:[^;]*/ : /$^/, ''); // cssText: o navegador reescreve o atributo quando o estilo é tocado
      if (v) { mais(a.name); mais(v.length > 4000 ? `${v.length}${v.slice(200, 900)}` : v.replace(/;$/, '')); }
    }
    if (!so) x.childNodes.forEach(anda);
  };
  anda(e);
  return n >>> 0;
}
/** Blocos do HTML em sequência: parágrafos, tabelas e quebras, atravessando listas e agrupamentos. */
function emFila(pai, ctx = {}, fila = []) {
  let solto = null;
  for (const e of pai.childNodes) {
    if (e.nodeType === 3 ? !e.data.trim() && !solto : e.nodeType !== 1) continue;
    const bloco = e.nodeType === 1 && (e.matches('p, h1, h2, h3, h4, h5, h6, pre, blockquote, ul, ol, li, table, hr, div, section, header, footer, article, figure, center, dl, dt, dd, address') || (/^(block|flex|grid|list-item|table)$/.test(getComputedStyle(e).display) && !e.matches('img, br, span, a, b, i, u, s')));
    if (!bloco) { if (!solto) { solto = { tipo: 'p', el: pai, nos: [], ctx }; fila.push(solto); } solto.nos.push(e); continue; }
    solto = null;
    if (e.matches('.dc-esp, .wnotas')) continue;
    if (e.tagName === 'HR') fila.push({ tipo: e.matches('.pb') ? 'pag' : 'hr', el: e, ctx });
    else if (e.tagName === 'TABLE') fila.push({ tipo: 'tab', el: e, ctx });
    else if (/^(UL|OL)$/.test(e.tagName)) emFila(e, { ...ctx, lista: ctx.lista && e.parentElement.closest('li, ul, ol') ? ctx.lista : e, nv: e.parentElement.closest('ul, ol') && ctx.lista ? ctx.nv + 1 : 0, ul: e }, fila);
    else if (e.matches('.wp') || !e.querySelector(':scope > p, :scope > h1, :scope > h2, :scope > h3, :scope > h4, :scope > h5, :scope > h6, :scope > ul, :scope > ol, :scope > table, :scope > div, :scope > blockquote, :scope > pre, :scope > hr')) fila.push({ tipo: 'p', el: e, ctx: e.tagName === 'LI' ? { ...ctx, li: e } : ctx });
    else { const n = fila.length; emFila(e, e.tagName === 'LI' ? { ...ctx, li: e } : ctx, fila); if (e.dataset.w !== undefined) fila.slice(n).forEach((x) => { x.w = e.dataset.w; }); }
  }
  return fila;
}
const pesoW = (x) => x.w ?? (x.nos ? undefined : x.el.dataset.w);
/** Junta os pedaços vizinhos que vieram do mesmo parágrafo do Word (texto + quebra de página + texto). */
function grupos(pai) {
  const G = [];
  for (const x of emFila(pai)) { const w = pesoW(x), u = G.at(-1); if (u && w !== undefined && u.w === w) u.it.push(x); else G.push({ w, it: [x] }); }
  return G;
}
const assinaGrupo = (g) => g.it.reduce((n, x) => (x.nos ? x.nos.reduce((m, y) => assina(y, m), n) : assina(x.el, n)), 7);
const assinaForma = (g) => { const e = g.it.find((x) => x.tipo !== 'pag')?.el; return e ? assina(e, 7, true) : 0; };
/** Assinaturas de tudo o que veio do Word, guardadas ao abrir: na gravação, o que não mudou volta com o XML original. */
export function assinaturas(page, doc) {
  const h = {}, anda = (pai) => { for (const g of grupos(pai)) { if (g.w !== undefined) h[g.w] = `${assinaGrupo(g).toString(36)}.${assinaForma(g).toString(36)}`; for (const x of g.it) if (x.tipo === 'tab') x.el.querySelectorAll('td, th').forEach((c) => { if (c.closest('table') === x.el) anda(c); }); else if (!x.nos) x.el.querySelectorAll('.wsx').forEach((c) => { if (c.parentElement.closest('.wsx') === x.el.closest('.wsx')) anda(c); }); } };
  anda(page);
  return { p: h, n: Object.fromEntries([...page.querySelectorAll('.wnota')].map((e) => [e.dataset.fn, assina(e)])), c: faixasDoc(doc).map(([, , html]) => texto32(html)), b: [doc.font, doc.size, doc.line, doc.after].join('|'), g: [doc.page, doc.orient, doc.margins, doc.tam, doc.mar].join('|') };
}
const texto32 = (t) => { let n = 7; for (let i = 0; i < t.length; i++) n = Math.imul(n ^ t.charCodeAt(i), 16777619); return n >>> 0; };
/** Cabeçalhos e rodapés do modelo: [parte, tipo no Word, HTML]. */
const faixasDoc = (d) => [[d, 'default'], [d.capa, 'first'], [d.par, 'even']].flatMap(([c, t]) => (c ? [['header', t, c.headerHTML || ''], ['footer', t, c.footerHTML || '']] : []));

const xe = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const corCSS = (v) => { const m = (v || '').match(/[\d.]+/g); return !m || (m.length > 3 && Number(m[3]) === 0) ? '' : deRGB(m.length > 3 ? m.slice(0, 3).map((x) => 255 - (255 - x) * m[3]) : m.slice(0, 3).map(Number)).slice(1).toUpperCase(); };
const px20 = (v) => Math.round((parseFloat(v) || 0) * 15);
const familia = (css) => { const f = (css || '').split(',')[0].replace(/["']/g, '').trim(); return /^(-apple-system|system-ui|BlinkMacSystemFont)$/.test(f) ? 'Calibri' : f; };
/** Espessura da borda em 1/8 pt; a do estilo embutido vale mais que a da tela, que o navegador arredonda para 1 px. */
const oitavos = (e, c, l) => { const v = e.style[`border${l}Width`], w = /pt$/.test(v || '') ? parseFloat(v) * 8 : parseFloat(c[`border${l}Width`]) * 6; return Math.min(96, Math.max(2, Math.round(c[`border${l}Style`] === 'double' ? w / 3 : w))); };
const BORDA = { solid: 'single', double: 'double', dotted: 'dotted', dashed: 'dashed', inset: 'inset', outset: 'outset', ridge: 'threeDEmboss', groove: 'threeDEngrave' };
const CT = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

class Gravador {
  constructor(k, doc, page) {
    Object.assign(this, { k, doc, page, parte: k.doc, usados: new Set(), novos: new Map(), n: 0, listas: new Map(), mudou: new Set(), extras: {}, tipos: new Map(), fotos: new Map() });
    const alvo = k.alvo; k.alvo = (t) => this.extras[t] || alvo(t);
    this.raiz = k.partes.get(k.doc).documentElement;
    Object.assign(this, indices(this.raiz));
    this.h = doc.word?.h?.p || {};
    this.ids = Math.max(1000, ...[...this.raiz.getElementsByTagNameNS('*', 'docPr')].map((e) => Number(e.getAttribute('id')) || 0).filter((x) => x < 2e9));
    const ns = {};
    for (const a of this.raiz.attributes) if (a.name.startsWith('xmlns:')) ns[a.name] = a.value;
    this.ns = { 'xmlns:r': REL, 'xmlns:wp': 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing', 'xmlns:a': 'http://schemas.openxmlformats.org/drawingml/2006/main', 'xmlns:pic': 'http://schemas.openxmlformats.org/drawingml/2006/picture', ...ns, 'xmlns:w': this.raiz.namespaceURI };
    this.abre = `<x ${Object.entries(this.ns).map(([a, v]) => `${a}="${xe(v)}"`).join(' ')}>`;
    this.cor = corCSS(getComputedStyle(page).color);
    this.livre = getComputedStyle(page).whiteSpace.startsWith('pre') || getComputedStyle(page).whiteSpace === 'break-spaces';
  }
  nos(xml) { const d = lerXML(`${this.abre}${xml}</x>`); if (d.getElementsByTagName('parsererror').length) throw new Error('XML inválido ao gravar'); return [...d.documentElement.childNodes]; }
  ser(e) { return new XMLSerializer().serializeToString(e).replace(/ (xmlns:\w+)="([^"]*)"/g, (m, a, u) => (this.ns[a] === u ? '' : m)); }
  relacao(tipo, alvo, ext) {
    if (!this.novos.has(this.parte)) this.novos.set(this.parte, new Map());
    const m = this.novos.get(this.parte), k = `${tipo}|${alvo}`;
    if (!m.has(k)) m.set(k, { id: `rIdCais${++this.n}`, tipo, alvo, ext });
    return m.get(k).id;
  }

  // ---------------------------------------------------------------- blocos
  /** XML (nós) de uma sequência de blocos. */
  corpo(pai) {
    const out = [], G = grupos(pai);
    for (let i = 0; i < G.length; i++) {
      const g = G[i], o = g.w === undefined ? null : this.w[g.w], igual = (q) => q && this.h[q.w]?.split('.')[0] === assinaGrupo(q).toString(36) && !this.usados.has(q.w);
      if (o && igual(g)) {
        // Controle de conteúdo inteiro sem mudança (um sumário, por exemplo): volta com a moldura original.
        let m = o.parentNode; while (m && !/^(body|tc|txbxContent|hdr|ftr)$/.test(m.parentNode?.localName || 'body')) m = m.parentNode;
        if (m && m !== o && /^(sdt|customXml)$/.test(m.localName)) {
          const F = [...dentro({ children: [m] })].filter((x) => x.localName === 'p' || x.localName === 'tbl').map((x) => String(this.w.indexOf(x)));
          if (F[0] === g.w && F.every((w, j) => G[i + j]?.w === w && igual(G[i + j]))) { F.forEach((w) => this.usados.add(w)); out.push(m); i += F.length - 1; continue; }
        }
        this.usados.add(g.w); out.push(o);
        continue;
      }
      const quebraAntes = g.it[0].el.matches?.('hr[data-pbb]'), P = g.it.filter((x) => x.tipo === 'p');
      for (const x of g.it) {
        if (x.tipo === 'tab') { if (out.at(-1)?.localName === 'tbl' && !o) out.push(...this.nos('<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="160" w:lineRule="exact"/></w:pPr></w:p>')); out.push(this.tabela(x.el, o?.localName === 'tbl' ? o : null)); }
        else if (x.tipo === 'pag') { if (!x.el.dataset.s && !x.el.dataset.pbb) out.push(...this.nos('<w:p><w:r><w:br w:type="page"/></w:r></w:p>')); } else if (x.tipo === 'hr') out.push(...this.nos('<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="1" w:color="A0A0A0"/></w:pBdr></w:pPr></w:p>'));
        else out.push(...this.nos(this.paragrafo(x, o?.localName === 'p' ? o : null, g, { quebraAntes: quebraAntes && x === P[0], fim: x === P.at(-1) })));
      }
      if (g.w !== undefined) this.usados.add(g.w);
    }
    return out;
  }

  /** Medidas do parágrafo como estão na tela, em unidades do Word. */
  medidas(x) {
    const e = x.el, cs = getComputedStyle(e), cont = x.ctx.cont || this.page, m = { il: 0, ir: 0 };
    let fundo = '', B = {};
    for (let q = e; q && q !== cont && !/^(TD|TH)$/.test(q.tagName) && !q.matches('.wsx, .wsec, .wg'); q = q.parentElement) {
      const c = getComputedStyle(q), bd = ['Top', 'Right', 'Bottom', 'Left'].filter((l) => parseFloat(c[`border${l}Width`]) && c[`border${l}Style`] !== 'none');
      m.il += px20(c.marginLeft) + px20(c.paddingLeft) + px20(c.borderLeftWidth); m.ir += px20(c.marginRight) + px20(c.paddingRight) + px20(c.borderRightWidth);
      fundo ||= corCSS(c.backgroundColor);
      if (!Object.keys(B).length) for (const l of bd) B[l.toLowerCase()] = { v: BORDA[c[`border${l}Style`]] || 'single', sz: oitavos(q, c, l), c: corCSS(c[`border${l}Color`]) || 'auto', sp: Math.min(31, Math.round(parseFloat(c[`padding${l}`]) * 0.75)) };
    }
    const caixa = fundo || Object.keys(B).length, fs = parseFloat(cs.fontSize), lh = parseFloat(cs.lineHeight) || fs * razaoFonte(familia(cs.fontFamily)), ant = x.nos ? null : e.previousElementSibling, abs = /pt|px|cm/.test(e.style?.lineHeight || '');
    if (x.nos) Object.assign(m, { sb: 0, sa: 0 });
    else {
      const mb = ant ? parseFloat(getComputedStyle(ant).marginBottom) || 0 : 0, mt = parseFloat(cs.marginTop) || 0;
      m.sb = px20(caixa ? 0 : cs.paddingTop) + px20(ant?.tagName === 'TABLE' ? Math.max(mt, mb) : Math.max(0, mt - mb));
      m.sa = px20(cs.marginBottom) + px20(caixa ? 0 : cs.paddingBottom);
      if (e.tagName === 'LI' && !e.nextElementSibling) m.sa = Math.max(m.sa, px20(getComputedStyle(e.parentElement).marginBottom));
    }
    m.ti = px20(cs.textIndent); m.jc = { center: 'center', right: 'right', end: 'right', justify: 'both' }[cs.textAlign] || 'left';
    m.ln = abs ? px20(lh) : Math.round((240 * lh) / fs / razaoFonte(familia(cs.fontFamily))); m.lr = abs ? 'atLeast' : 'auto';
    return { ...m, fundo, B };
  }
  estiloPar(tag) {
    const m = /^H([1-6])$/.exec(tag);
    if (m) for (const s of this.k.est.values()) if (s.tipo === 'paragraph' && s.nome === `heading ${m[1]}`) return s.id;
    return '';
  }
  paragrafo(x, base, g, { quebraAntes, fim }) {
    const k = this.k, e = x.el, tag = x.nos ? 'P' : e.tagName, forma = base && this.h[g.w]?.split('.')[1] === assinaForma(g).toString(36), bp = kid(base, 'pPr'), P = {}, ordem = ['pStyle', 'keepNext', 'keepLines', 'pageBreakBefore', 'framePr', 'widowControl', 'numPr', 'suppressLineNumbers', 'pBdr', 'shd', 'tabs', 'suppressAutoHyphens', 'kinsoku', 'wordWrap', 'overflowPunct', 'topLinePunct', 'autoSpaceDE', 'autoSpaceDN', 'bidi', 'adjustRightInd', 'snapToGrid', 'spacing', 'ind', 'contextualSpacing', 'mirrorIndents', 'suppressOverlap', 'jc', 'textDirection', 'textAlignment', 'textboxTightWrap', 'outlineLvl', 'divId', 'cnfStyle', 'rPr', 'sectPr'];
    for (const c of bp?.children || []) if (c.localName !== 'pPrChange' && c.localName !== 'sectPr') P[c.localName] = this.ser(c);
    if (fim && kid(bp, 'sectPr') && !this.usados.has(`s${g.w}`)) { P.sectPr = this.ser(kid(bp, 'sectPr')); this.usados.add(`s${g.w}`); }
    if (P.rPr) P.rPr = P.rPr.replace(/<w:(ins|del|moveFrom|moveTo|rPrChange)\b[^>]*(\/>|>[^]*?<\/w:\1>)/g, '');
    delete P.pageBreakBefore;
    if (quebraAntes) P.pageBreakBefore = '<w:pageBreakBefore/>';
    const h = e.dataset?.h, t = h ? `H${h}` : tag, tit = this.estiloPar(t), eraTit = base && k.estilo(val(bp, 'pStyle') || k.padrao.paragraph).titulo;
    if (tit && (!base || !eraTit)) P.pStyle = `<w:pStyle w:val="${xe(tit)}"/>`; else if (base && eraTit && !/^H\d$/.test(t)) delete P.pStyle;
    // lista: a do Word continua com a numeração dela; a criada no Cais ganha uma definição nova
    const num = !x.nos && e.dataset?.num;
    if (num) P.numPr = `<w:numPr><w:ilvl w:val="${num.split(':')[1]}"/><w:numId w:val="${num.split(':')[0]}"/></w:numPr>`;
    else if (x.ctx.li && !x.ctx.li.dataset.feito) { x.ctx.li.dataset.feito = 1; P.numPr = `<w:numPr><w:ilvl w:val="${Math.min(8, x.ctx.nv)}"/><w:numId w:val="${this.lista(x.ctx)}"/></w:numPr>`; } else if (P.numPr && !num) { delete P.numPr; if (val(kid(bp, 'numPr') || via(k.est.get(val(bp, 'pStyle'))?.e, 'pPr', 'numPr'), 'numId')) P.numPr = '<w:numPr><w:ilvl w:val="0"/><w:numId w:val="0"/></w:numPr>'; }
    const idEst = /w:val="([^"]*)"/.exec(P.pStyle || '')?.[1] || k.padrao.paragraph, E = k.estilo(idEst), R = { ...k.dr, ...E.r };
    if (!forma) {
      const m = this.medidas(x), S = { ...k.dp, ...E.p }, dif = (a, b, t2) => Math.abs((a || 0) - (b || 0)) > t2;
      const sb = S.sbA ? 280 : S.sb, sa = S.saA ? 280 : S.sa;
      for (const q of ['spacing', 'ind', 'jc', 'shd', 'pBdr', 'contextualSpacing']) delete P[q];
      const sp = [dif(m.sb, sb, 5) ? `w:before="${Math.max(0, m.sb)}"${S.sbA ? ' w:beforeAutospacing="0"' : ''}` : '', dif(m.sa, sa, 5) ? `w:after="${Math.max(0, m.sa)}"${S.saA ? ' w:afterAutospacing="0"' : ''}` : '', m.lr !== (S.ln ? S.lr : 'auto') || dif(m.ln, S.ln || 240, 4) ? `w:line="${m.ln}" w:lineRule="${m.lr}"` : ''].filter(Boolean).join(' ');
      if (sp) P.spacing = `<w:spacing ${sp}/>`;
      const nl = num ? k.lista(num.split(':')[0])?.n[num.split(':')[1]]?.p || {} : {}, I = { ...S, ...(num ? k.recuoNivel({ p: nl }) : {}) }, ti = P.numPr && !num && x.ctx.li ? -Math.min(360, m.il) : m.ti;
      const ind = [dif(m.il, I.il, 6) || (ti !== m.ti) ? `w:left="${m.il}"` : '', dif(m.ir, I.ir, 6) ? `w:right="${m.ir}"` : '', dif(ti, I.ti, 6) ? (ti < 0 ? `w:hanging="${-ti}"` : `w:firstLine="${ti}"`) : ''].filter(Boolean).join(' ');
      if (ind) P.ind = `<w:ind ${ind}/>`;
      if (m.jc !== ({ start: 'left', end: 'right' }[S.jc] || S.jc || 'left')) P.jc = `<w:jc w:val="${m.jc}"/>`;
      if (m.fundo && m.fundo !== 'FFFFFF' && `#${m.fundo.toLowerCase()}` !== S.shd) P.shd = `<w:shd w:val="clear" w:color="auto" w:fill="${m.fundo}"/>`;
      if (Object.keys(m.B).length) P.pBdr = `<w:pBdr>${['top', 'left', 'bottom', 'right'].filter((l) => m.B[l]).map((l) => `<w:${l} w:val="${m.B[l].v}" w:sz="${m.B[l].sz}" w:space="${m.B[l].sp}" w:color="${m.B[l].c}"/>`).join('')}</w:pBdr>`;
      if (e.style?.getPropertyValue('--m')) P.rPr = `<w:rPr><w:sz w:val="${Math.round(parseFloat(e.style.getPropertyValue('--m')) * 2)}"/></w:rPr>`;
    }
    // Indicadores e comentários do parágrafo original continuam nele, abraçando o texto novo.
    let antes = '', depois = '';
    if (base && !this.usados.has(`m${g.w}`)) {
      this.usados.add(`m${g.w}`);
      const L = [...base.getElementsByTagNameNS(base.namespaceURI, '*')];
      antes = L.filter((c) => /^(bookmarkStart|commentRangeStart)$/.test(c.localName)).map((c) => this.ser(c)).join('');
      depois = L.filter((c) => /^(bookmarkEnd|commentRangeEnd)$/.test(c.localName) || (c.localName === 'r' && kid(c, 'commentReference'))).map((c) => this.ser(c)).join('');
    }
    const pPr = ordem.filter((q) => P[q]).map((q) => P[q]).join('');
    return `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${antes}${this.trechos(x, R)}${depois}</w:p>`;
  }

  // ---------------------------------------------------------------- texto
  trechos(x, R) {
    const out = [], pre = this.livre || x.el.tagName === 'PRE' || getComputedStyle(x.el).whiteSpace.startsWith('pre');
    let espaco = !pre, ultimo = null;
    const rPr = (el, st) => {
      const cs = getComputedStyle(st.va ? st.va.pai : el), f = familia(cs.fontFamily), sz = Math.round(parseFloat(cs.fontSize) * 1.5), b = Number(cs.fontWeight) >= 600, i = cs.fontStyle !== 'normal', c = corCSS(cs.color), p = [], caps = cs.textTransform === 'uppercase', sc = cs.fontVariantCaps === 'small-caps', sp = cs.letterSpacing === 'normal' ? 0 : px20(cs.letterSpacing);
      if (f.toLowerCase() !== (R.f || '').toLowerCase()) p.push(`<w:rFonts w:ascii="${xe(f)}" w:hAnsi="${xe(f)}" w:cs="${xe(f)}"/>`);
      if (b !== !!R.b) p.push(b ? '<w:b/><w:bCs/>' : '<w:b w:val="0"/><w:bCs w:val="0"/>');
      if (i !== !!R.i) p.push(i ? '<w:i/><w:iCs/>' : '<w:i w:val="0"/><w:iCs w:val="0"/>');
      if (caps !== !!R.caps) p.push(`<w:caps${caps ? '' : ' w:val="0"'}/>`);
      if (sc !== !!(R.smallCaps && !R.caps)) p.push(`<w:smallCaps${sc ? '' : ' w:val="0"'}/>`);
      if (st.dec.has('line-through')) p.push(st.dec.get('line-through') === 'double' ? '<w:dstrike/>' : '<w:strike/>');
      if (c && `#${c.toLowerCase()}` !== (R.c || (this.doc.est ? '#000000' : `#${this.cor.toLowerCase()}`))) p.push(`<w:color w:val="${c}"/>`);
      if (Math.abs(sp - (R.sp || 0)) > 1) p.push(`<w:spacing w:val="${sp}"/>`);
      if (Math.abs(sz - R.sz * 2) >= 1) p.push(`<w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/>`);
      const hl = st.bg && Object.entries(REALCE).find(([, v]) => v.slice(1).toUpperCase() === st.bg)?.[0];
      if (hl) p.push(`<w:highlight w:val="${hl}"/>`);
      if (st.dec.has('underline')) p.push(`<w:u w:val="${{ double: 'double', dotted: 'dotted', dashed: 'dash', wavy: 'wave' }[st.dec.get('underline')] || 'single'}"/>`); else if (R.u && R.u !== 'none') p.push('<w:u w:val="none"/>');
      if (st.bg && !hl) p.push(`<w:shd w:val="clear" w:color="auto" w:fill="${st.bg}"/>`);
      if (st.va) p.push(`<w:vertAlign w:val="${st.va.v}"/>`);
      return p.length ? `<w:rPr>${p.join('')}</w:rPr>` : '';
    };
    const poe = (xml, st) => { const l = st.link; if (l && out.at(-1)?.l === l) out.at(-1).x += xml; else out.push({ l, x: xml }); };
    const anda = (n, el, st) => {
      if (n.nodeType === 3) {
        let t = n.data.replace(/\u200b/g, '');
        if (!pre) { t = t.replace(/[ \t\r\n]+/g, ' '); if (espaco) t = t.replace(/^ /, ''); if (t) espaco = t.endsWith(' '); }
        if (!t) return;
        const rp = rPr(el, st);
        t.split(/(\n|\t)/).forEach((q) => { if (q === '\n') poe(`<w:r>${rp}<w:br/></w:r>`, st); else if (q === '\t') poe(`<w:r>${rp}<w:tab/></w:r>`, st); else if (q) { poe(`<w:r>${rp}<w:t xml:space="preserve">${xe(q)}</w:t></w:r>`, st); ultimo = out.at(-1); } });
        return;
      }
      if (n.nodeType !== 1 || n.matches('.dc-esp, ul, ol, table, script, style')) return;
      if (n.tagName === 'BR') { poe(`<w:r>${rPr(el, st)}<w:br/></w:r>`, st); espaco = !pre; ultimo = 'br'; return; }
      if (n.matches('.wtab')) { poe(`<w:r>${rPr(el, st)}<w:tab/></w:r>`, st); espaco = false; return; }
      if (n.matches('.wpg')) { poe(`<w:fldSimple w:instr=" ${n.dataset.f === 'PAGE' ? 'PAGE' : 'NUMPAGES'} "><w:r>${rPr(n, st)}<w:t>1</w:t></w:r></w:fldSimple>`, st); ultimo = null; return; }
      if (n.matches('.wfn')) { const id = n.dataset.fn, t = id[0] === 'f' ? 'footnote' : 'endnote'; if (!this.usados.has(`n${id}`)) { this.usados.add(`n${id}`); poe(`<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:${t}Reference w:id="${xe(id.slice(1))}"/></w:r>`, st); } return; }
      if (n.matches('.wfr')) { poe(`<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:${st.nota || 'footnote'}Ref/></w:r>`, st); return; }
      if (n.dataset.d !== undefined && this.d[n.dataset.d]) { poe(this.desenho(n), st); espaco = false; ultimo = null; return; }
      if (n.tagName === 'IMG') { poe(`<w:r>${this.imagem(n)}</w:r>`, st); espaco = false; ultimo = null; return; }
      if (n.matches('svg, .ws, .wsem')) return;
      const cs = getComputedStyle(n), s2 = { ...st, dec: new Map(st.dec) };
      for (const d of ['underline', 'line-through']) if ((cs.textDecorationLine || '').includes(d) && !(n.tagName === 'A' && this.doc.est && n.matches('.wa'))) s2.dec.set(d, cs.textDecorationStyle);
      s2.bg = corCSS(cs.backgroundColor) || st.bg;
      if (/^SU[PB]$/.test(n.tagName) || /^(super|sub)$/.test(cs.verticalAlign)) s2.va = { v: n.tagName === 'SUB' || cs.verticalAlign === 'sub' ? 'subscript' : 'superscript', pai: n.parentElement };
      if (n.tagName === 'A') {
        const u = n.getAttribute('href') || '';
        if (u.startsWith('#') && !u.startsWith('#nota-')) s2.link = `<w:hyperlink w:anchor="${xe(u.slice(1))}" w:history="1">`; else if (/^(https?:|mailto:|tel:)/i.test(u)) s2.link = `<w:hyperlink r:id="${this.relacao('hyperlink', u, true)}" w:history="1">`;
      }
      n.childNodes.forEach((c) => anda(c, n, s2));
    };
    for (const n of x.nos || x.el.childNodes) anda(n, x.nos ? n.parentElement : x.el, { dec: new Map(), bg: '', va: null, link: '', nota: x.ctx.nota });
    if (ultimo === 'br') { const u = out.at(-1), i = u.x.lastIndexOf('<w:r>'); u.x = u.x.slice(0, i); } // o último <br> só segura a linha vazia no navegador
    if (!pre && ultimo && ultimo !== 'br') ultimo.x = ultimo.x.replace(/ <\/w:t><\/w:r>$/, '</w:t></w:r>');
    return out.map((o) => (o.l && o.x ? `${o.l}${o.x}</w:hyperlink>` : o.x)).join('');
  }

  // ---------------------------------------------------------------- listas criadas no Cais
  lista({ lista, ul }) {
    if (this.listas.has(lista)) return this.listas.get(lista);
    const n = this.k.xml('numbering') || this.novaParte('numbering', 'numbering'), doc = n.ownerDocument, W = n.namespaceURI, max = (t, a) => Math.max(0, ...kids(n, t).map((e) => Number(at(e, a)) || 0)) + 1, aid = max('abstractNum', 'abstractNumId'), id = max('num', 'numId');
    const tipos = { disc: ['bullet', '•'], circle: ['bullet', '◦'], square: ['bullet', '▪'], 'lower-alpha': ['lowerLetter'], 'lower-latin': ['lowerLetter'], 'upper-alpha': ['upperLetter'], 'upper-latin': ['upperLetter'], 'lower-roman': ['lowerRoman'], 'upper-roman': ['upperRoman'] };
    const nv = (i) => {
      let e = lista; for (let j = 0; j < i && e; j++) e = e.querySelector(':scope > li > ul, :scope > li > ol, :scope > ul, :scope > ol');
      const [f, t] = (e ? tipos[getComputedStyle(e).listStyleType] : null) || (e || ul).tagName === 'UL' ? tipos[getComputedStyle(e || ul).listStyleType] || [['bullet', '•'], ['bullet', '◦'], ['bullet', '▪']][i % 3] : [['decimal'], ['lowerLetter'], ['lowerRoman']][i % 3];
      return `<w:lvl w:ilvl="${i}"><w:start w:val="1"/><w:numFmt w:val="${f}"/><w:lvlText w:val="${t || `%${i + 1}.`}"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${720 * (i + 1)}" w:hanging="360"/></w:pPr></w:lvl>`;
    };
    const [a, b] = this.nos(`<w:abstractNum w:abstractNumId="${aid}"><w:multiLevelType w:val="hybridMultilevel"/>${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(nv).join('')}</w:abstractNum><w:num w:numId="${id}"><w:abstractNumId w:val="${aid}"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="${lista.start || 1}"/></w:lvlOverride></w:num>`).map((e) => doc.importNode(e, true));
    const pri = n.getElementsByTagNameNS(W, 'num')[0] || kid(n, 'numIdMacAtCleanup');
    n.insertBefore(a, pri || null); n.insertBefore(b, kid(n, 'numIdMacAtCleanup'));
    this.mudou.add(this.k.alvo('numbering')); this.listas.set(lista, id);
    return id;
  }

  // ---------------------------------------------------------------- tabelas
  tabela(t, base) {
    const L = [], bp = kid(base, 'tblPr'), T = getComputedStyle(t), P = {};
    let nc = 1;
    const presas = []; // coluna → célula mesclada que desce das linhas de cima
    for (const r of [...t.rows].filter((x) => !x.matches('.dc-esp'))) {
      const out = [], novas = [];
      let c = 0;
      const desce = () => { for (let o = presas[c]; o; o = presas[c]) { out.push({ c, n: o.n, x: o.x, segue: true }); if (--o.faltam <= 0) presas[c] = undefined; c += o.n; } };
      for (const x of r.cells) { desce(); out.push({ c, n: x.colSpan, x, abre: x.rowSpan > 1 }); if (x.rowSpan > 1) novas.push([c, { n: x.colSpan, faltam: x.rowSpan - 1, x }]); c += x.colSpan; }
      desce(); novas.forEach(([i, o]) => { presas[i] = o; });
      nc = Math.max(nc, c); L.push({ r, out });
    }
    const cols = [...t.querySelectorAll(':scope > colgroup > col')], B = [];
    for (const { out } of L) for (const x of out) if (!x.segue) { B[x.c] ??= x.x.offsetLeft; B[x.c + x.n] ??= x.x.offsetLeft + x.x.offsetWidth; }
    for (let i = 0; i <= nc; i++) B[i] ??= (B[i - 1] || 0) + 40;
    const W = cols.length === nc && cols.every((c) => parseFloat(c.style.width)) ? cols.map((c) => Math.round(parseFloat(c.style.width) * 20)) : Array.from({ length: nc }, (_, i) => Math.max(60, Math.round((B[i + 1] - B[i]) * 15)));
    const mar = (c) => ['Top', 'Left', 'Bottom', 'Right'].map((l) => px20(getComputedStyle(c)[`padding${l}`])), m0 = L[0]?.out[0] ? mar(L[0].out[0].x) : [0, 108, 0, 108], xmar = (m, n) => `<w:${n}>${['top', 'left', 'bottom', 'right'].map((l, i) => `<w:${l} w:w="${m[i]}" w:type="dxa"/>`).join('')}</w:${n}>`;
    for (const c of bp?.children || []) if (c.localName !== 'tblPrChange') P[c.localName] = this.ser(c);
    P.tblW = `<w:tblW w:w="${W.reduce((a, b) => a + b, 0)}" w:type="dxa"/>`; P.tblLayout = '<w:tblLayout w:type="fixed"/>'; P.tblCellMar = xmar(m0, 'tblCellMar'); P.tblLook ||= '<w:tblLook w:val="04A0" w:firstRow="1" w:lastRow="0" w:firstColumn="1" w:lastColumn="0" w:noHBand="0" w:noVBand="1"/>';
    if (!base) { const a = t.style.marginLeft === 'auto', b = t.style.marginRight === 'auto'; if (a) P.jc = `<w:jc w:val="${b ? 'center' : 'right'}"/>`; else if (px20(T.marginLeft)) P.tblInd = `<w:tblInd w:w="${px20(T.marginLeft)}" w:type="dxa"/>`; }
    const ordem = ['tblStyle', 'tblpPr', 'tblOverlap', 'bidiVisual', 'tblStyleRowBandSize', 'tblStyleColBandSize', 'tblW', 'jc', 'tblCellSpacing', 'tblInd', 'tblBorders', 'shd', 'tblLayout', 'tblCellMar', 'tblLook', 'tblCaption', 'tblDescription'];
    const xml = L.map(({ r, out }) => {
      const alt = parseFloat(r.style.height), cab = r.dataset.th || (r.cells.length && [...r.cells].every((c) => c.tagName === 'TH')), trp = `${alt ? `<w:trHeight w:val="${Math.round(/px$/.test(r.style.height) ? alt * 15 : alt * 20)}"/>` : ''}${cab ? '<w:tblHeader/>' : ''}`;
      return `<w:tr>${trp ? `<w:trPr>${trp}</w:trPr>` : ''}${out.map((x) => {
        const c = getComputedStyle(x.x), fundo = corCSS(c.backgroundColor), m = mar(x.x), wm = c.writingMode;
        const bordas = ['Top', 'Left', 'Bottom', 'Right'].map((l) => { const w = parseFloat(c[`border${l}Width`]), st = c[`border${l}Style`]; return w && st !== 'none' && st !== 'hidden' ? `<w:${l.toLowerCase()} w:val="${BORDA[st] || 'single'}" w:sz="${oitavos(x.x, c, l)}" w:space="0" w:color="${corCSS(c[`border${l}Color`]) || 'auto'}"/>` : `<w:${l.toLowerCase()} w:val="nil"/>`; }).join('');
        return `<w:tc><w:tcPr><w:tcW w:w="${W.slice(x.c, x.c + x.n).reduce((a, b) => a + b, 0)}" w:type="dxa"/>${x.n > 1 ? `<w:gridSpan w:val="${x.n}"/>` : ''}${x.segue ? '<w:vMerge/>' : x.abre ? '<w:vMerge w:val="restart"/>' : ''}<w:tcBorders>${bordas}</w:tcBorders>${fundo ? `<w:shd w:val="clear" w:color="auto" w:fill="${fundo}"/>` : ''}${m.join() === m0.join() ? '' : xmar(m, 'tcMar')}${wm === 'vertical-rl' ? '<w:textDirection w:val="tbRl"/>' : wm === 'sideways-lr' ? '<w:textDirection w:val="btLr"/>' : ''}${c.verticalAlign === 'middle' ? '<w:vAlign w:val="center"/>' : c.verticalAlign === 'bottom' ? '<w:vAlign w:val="bottom"/>' : ''}</w:tcPr></w:tc>`;
      }).join('')}</w:tr>`;
    }).join('');
    const [tb] = this.nos(`<w:tbl><w:tblPr>${ordem.filter((q) => P[q]).map((q) => P[q]).join('')}</w:tblPr><w:tblGrid>${W.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>${xml}</w:tbl>`);
    kids(tb, 'tr').forEach((tr, i) => kids(tr, 'tc').forEach((tc, j) => {
      const x = L[i].out[j], n = x.segue ? [] : this.corpo(x.x);
      if (n.at(-1)?.localName !== 'p') n.push(...this.nos('<w:p/>'));
      tc.append(...n);
    }));
    return tb;
  }

  // ---------------------------------------------------------------- imagens e desenhos
  /** Lê os bytes das imagens novas; o que o Word não abre vira PNG. */
  async carregarFotos(raizes) {
    for (const i of raizes.flatMap((r) => [...r.querySelectorAll('img')])) {
      if (this.fotos.has(i) || (i.dataset.d !== undefined && this.d[i.dataset.d])) continue;
      try {
        let b = i.src.startsWith('data:') ? new Blob([Uint8Array.from(atob(i.src.split(',')[1]), (c) => c.charCodeAt(0))], { type: i.src.slice(5, i.src.indexOf(';')) }) : await (await fetch(i.src)).blob();
        if (!/png|jpe?g|gif|bmp/.test(b.type)) { await i.decode(); const c = document.createElement('canvas'); c.width = i.naturalWidth || 800; c.height = i.naturalHeight || 600; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); b = await new Promise((ok) => c.toBlob(ok, 'image/png')); }
        this.fotos.set(i, { ext: /jpe?g/.test(b.type) ? 'jpeg' : b.type.split('/')[1], bytes: new Uint8Array(await b.arrayBuffer()), chave: `${i.src.length}${i.src.slice(-200)}` });
      } catch { this.fotos.set(i, null); }
    }
  }
  imagem(i) {
    const f = this.fotos.get(i), cs = getComputedStyle(i), cx = Math.round((i.offsetWidth || 200) * 9525), cy = Math.round((i.offsetHeight || 150) * 9525), id = ++this.ids;
    if (!f) return i.alt ? `<w:t>${xe(i.alt)}</w:t>` : '';
    let alvo = [...this.tipos].find(([, v]) => v === f.chave)?.[0];
    if (!alvo) { let n = 1; while (this.k.zip.file(`${pasta(this.k.doc)}media/cais${n}.${f.ext}`)) n++; alvo = `${pasta(this.k.doc)}media/cais${n}.${f.ext}`; this.k.zip.file(alvo, f.bytes, { createFolders: false }); this.tipos.set(alvo, f.chave); }
    const rid = this.relacao('image', alvo), nome = `Imagem ${id}`, g = `<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="${nome}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rid}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic>`, dp = `<wp:docPr id="${id}" name="${nome}"${i.alt ? ` descr="${xe(i.alt)}"` : ''}/><wp:cNvGraphicFramePr/>`;
    if (cs.float === 'none' && cs.position !== 'absolute') return `<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/>${dp}${g}</wp:inline></w:drawing>`;
    const abs = cs.position === 'absolute', pag = abs && i.offsetParent?.matches('.dc-hf'), off = (v) => `<wp:posOffset>${Math.round((parseFloat(v) || 0) * 9525)}</wp:posOffset>`;
    return `<w:drawing><wp:anchor distT="0" distB="76200" distL="114300" distR="114300" simplePos="0" relativeHeight="${251658240 + id}" behindDoc="${Number(cs.zIndex) < 0 ? 1 : 0}" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column">${abs ? off(cs.left) : `<wp:align>${cs.float}</wp:align>`}</wp:positionH><wp:positionV relativeFrom="${pag ? 'page' : 'paragraph'}">${off(abs ? cs.top : cs.marginTop)}</wp:positionV><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>${abs ? '<wp:wrapNone/>' : '<wp:wrapSquare wrapText="bothSides"/>'}${dp}${g}</wp:anchor></w:drawing>`;
  }
  /** Desenho que já era do arquivo: volta como estava, com o texto das caixas e o tamanho atuais. */
  desenho(n) {
    let a = this.d[n.dataset.d];
    while (a.parentNode && a.parentNode.localName !== 'r') a = a.parentNode;
    const c = a.cloneNode(true), repetido = this.usados.has(`d${n.dataset.d}`);
    this.usados.add(`d${n.dataset.d}`);
    const caixas = [...n.querySelectorAll('.wsx')], F = kid(c, 'Fallback');
    if (caixas.length) {
      F?.remove();
      [...c.getElementsByTagNameNS('*', 'txbxContent')].forEach((t, i) => { if (!caixas[i]) return; const x = this.corpo(caixas[i]).map((q) => q.cloneNode(true)); t.replaceChildren(...(x.length ? x : this.nos('<w:p/>'))); });
    }
    if (repetido) for (const e of c.getElementsByTagNameNS('*', 'docPr')) e.setAttribute('id', ++this.ids);
    const e = c.getElementsByTagNameNS('*', 'extent')[0], w = Number(e?.getAttribute('cx')) / 9525;
    if (n.tagName === 'IMG' && w && /%|px/.test(n.style.width) && Math.abs(n.offsetWidth / w - 1) > 0.02) for (const q of [e, ...c.getElementsByTagNameNS('*', 'ext')]) if (q.getAttribute('cx')) { q.setAttribute('cx', Math.round(n.offsetWidth * 9525)); q.setAttribute('cy', Math.round(n.offsetHeight * 9525)); }
    return `<w:r>${this.ser(c)}</w:r>`;
  }

  // ---------------------------------------------------------------- cabeçalho, rodapé, notas e página
  novaParte(tipo, raiz) {
    let n = ''; while (this.k.zip.file(`${pasta(this.k.doc)}${tipo}${n}.xml`) || this.k.partes.has(`${pasta(this.k.doc)}${tipo}${n}.xml`)) n = Number(n) + 1;
    const alvo = `${pasta(this.k.doc)}${tipo}${n}.xml`, era = this.parte;
    this.k.partes.set(alvo, lerXML(`<w:${raiz} ${Object.entries(this.ns).map(([a, v]) => `${a}="${xe(v)}"`).join(' ')}/>`)); this.k.rels.set(alvo, new Map());
    this.parte = this.k.doc; this.ultimaRel = this.relacao(tipo, alvo); this.parte = era;
    this.extras[tipo] = alvo; this.mudou.add(alvo); this.tipos.set(`/${alvo}`, `${CT}${tipo}+xml`);
    return this.k.partes.get(alvo).documentElement;
  }
  secoes() { return [...this.raiz.getElementsByTagNameNS(this.raiz.namespaceURI, 'sectPr')].filter((e) => e.parentNode.localName === 'body' || e.parentNode.localName === 'pPr'); }
  async faixas() {
    const d = this.doc, txt = (t) => (t ? `<p class="dc-hftxt">${escHTML(t)}</p>` : ''), rico = d.est || d.headerHTML || d.footerHTML, F = rico ? faixasDoc(d) : [['header', 'default', txt(d.header)], ['footer', 'default', txt(d.footer)]], S = this.secoes();
    const semNumero = d.pageNumbers && !F.some(([, , x]) => /data-f="PAGE"/.test(x));
    for (const [i, f] of F.entries()) {
      let html = f[2];
      const [tipo, t] = f;
      if (d.word?.h?.c?.[i] === texto32(html)) continue;
      if (tipo === 'footer' && t === 'default' && semNumero) html += `<p class="dc-hftxt"><span class="wpg" data-f="PAGE">1</span></p>`;
      const refs = S.map((s) => kids(s, `${tipo}Reference`).find((r) => (at(r, 'type') || 'default') === t)).filter(Boolean), alvo = refs[0] && this.k.rels.get(this.k.doc).get(at(refs[0], 'id'))?.alvo;
      if (!html && !refs.length) continue;
      const raiz = alvo && this.k.partes.get(alvo) ? this.k.partes.get(alvo).documentElement : this.novaParte(tipo, tipo === 'header' ? 'hdr' : 'ftr');
      if (!refs.length) for (const s of S.slice(0, 1)) { s.prepend(...this.nos(`<w:${tipo}Reference w:type="${t}" r:id="${this.ultimaRel}"/>`)); if (t === 'first' && !kid(s, 'titlePg')) s.append(...this.nos('<w:titlePg/>')); }
      const c = document.createElement('div');
      c.className = `dc-hf${d.est ? ' dcw' : ''}`; c.style.cssText = 'visibility:hidden;width:640px'; c.innerHTML = html;
      this.page.parentElement.append(c);
      await this.carregarFotos([c]);
      const era = [this.page, this.parte]; this.page = c; this.parte = alvo || this.extras[tipo];
      const n = this.corpo(c); [this.page, this.parte] = era; c.remove();
      raiz.replaceChildren(...(n.length ? n : this.nos('<w:p/>')));
      if (raiz.lastElementChild.localName !== 'p') raiz.append(...this.nos('<w:p/>'));
      this.mudou.add(alvo || this.extras[tipo]);
    }
  }
  notas() {
    for (const e of this.page.querySelectorAll('.wnota')) {
      const id = e.dataset.fn, tipo = id[0] === 'f' ? 'footnote' : 'endnote', alvo = this.k.alvo(`${tipo}s`), o = [...this.k.partes.get(alvo)?.documentElement.children || []].find((x) => at(x, 'id') === id.slice(1));
      if (!o || this.doc.word?.h?.n?.[id] === assina(e)) continue;
      const B = kids(o, 'p'), era = this.parte; this.parte = alvo;
      o.replaceChildren(...grupos(e).flatMap((g, i) => g.it.filter((x) => x.tipo === 'p').flatMap((x) => this.nos(this.paragrafo({ ...x, ctx: { ...x.ctx, nota: tipo, cont: e } }, B[i] || B[0] || null, g, {})))));
      this.parte = era; this.mudou.add(alvo);
    }
  }
  pagina([w, h], [t, r, b, l], normal) {
    const d = this.doc, S = this.secoes(), s = S[d.principal || 0] || S.at(-1);
    if (d.word?.h?.g !== [d.page, d.orient, d.margins, d.tam, d.mar].join('|')) {
      const poe = (n, o) => { const e = kid(s, n); for (const [a, v] of Object.entries(o)) e?.setAttributeNS(s.namespaceURI, `w:${a}`, Math.round(v * 15)); return e; };
      poe('pgSz', { w, h })?.setAttributeNS(s.namespaceURI, 'w:orient', w > h ? 'landscape' : 'portrait'); poe('pgMar', { top: t, right: r, bottom: b, left: l });
    }
    // Fonte, tamanho e espaço do corpo mudados no painel: só o que mudou vai para o estilo (o resto pode vir da tabela).
    const agora = [d.font, d.size, d.line, d.after].map(String), [mF, mS, mL, mA] = normal ? d.word.h.b.split('|').map((v, i) => v !== agora[i]) : [], e = this.k.est.get(this.k.padrao.paragraph)?.e, f = familia(d.font);
    if (!e || !(mF || mS || mL || mA)) return;
    const pp = kid(e, 'pPr') || e.appendChild(this.nos('<w:pPr/>')[0]), rp = kid(e, 'rPr') || e.appendChild(this.nos('<w:rPr/>')[0]);
    if (mL || mA) {
      const sp = kid(pp, 'spacing') || pp.insertBefore(this.nos('<w:spacing/>')[0], [...pp.children].find((c) => /^(ind|contextualSpacing|mirrorIndents|suppressOverlap|jc|textDirection|textAlignment|textboxTightWrap|outlineLvl|divId|cnfStyle|rPr|sectPr|pPrChange)$/.test(c.localName)) || null), poe = (n, v) => sp.setAttributeNS(e.namespaceURI, `w:${n}`, v);
      if (mA) poe('after', Math.round(d.after * 20));
      if (mL) { poe('line', Math.round((240 * d.line) / razaoFonte(f))); poe('lineRule', 'auto'); }
    }
    if (mF) { kid(rp, 'rFonts')?.remove(); rp.prepend(...this.nos(`<w:rFonts w:ascii="${xe(f)}" w:hAnsi="${xe(f)}" w:cs="${xe(f)}"/>`)); }
    if (mS) { kid(rp, 'sz')?.remove(); rp.insertBefore(this.nos(`<w:sz w:val="${Math.round(d.size * 2)}"/>`)[0], [...rp.children].find((c) => /^(szCs|highlight|u|effect|bdr|shd|fitText|vertAlign|rtl|cs|em|lang|eastAsianLayout|specVanish|oMath)$/.test(c.localName)) || null); }
    if (e.lastElementChild !== rp && kid(e, 'tblPr') === null) e.append(pp, rp);
    this.mudou.add(this.k.alvo('styles'));
  }
  /** Campos, indicadores e comentários que perderam o par com a edição saem, para o Word não reclamar. */
  equilibra() {
    const P = [], N = this.raiz.namespaceURI, todos = (n) => [...this.raiz.getElementsByTagNameNS(N, n)], par = (a, b) => { const A = new Map(), B = new Map(); todos(a).forEach((e) => { if (A.has(at(e, 'id'))) e.remove(); else A.set(at(e, 'id'), e); }); todos(b).forEach((e) => { if (!A.has(at(e, 'id')) || B.has(at(e, 'id'))) e.remove(); else B.set(at(e, 'id'), e); }); A.forEach((e, id) => { if (!B.has(id)) e.remove(); }); };
    for (const e of this.raiz.querySelectorAll('*')) {
      if (e.namespaceURI !== N) continue;
      if (e.localName === 'instrText') { const f = P.at(-1); if (!f) e.remove(); else if (!f.sep) f.q.push(e); } else if (e.localName === 'fldChar') {
        const t = at(e, 'fldCharType'), f = P.at(-1);
        if (t === 'begin') P.push({ q: [e] }); else if (!f) e.remove(); else if (t === 'separate') { f.sep = true; f.q.push(e); } else P.pop();
      }
    }
    P.forEach((f) => f.q.forEach((e) => e.remove()));
    par('bookmarkStart', 'bookmarkEnd'); par('commentRangeStart', 'commentRangeEnd');
    const refs = new Set(todos('commentReference').map((e) => at(e, 'id')));
    for (const n of ['commentRangeStart', 'commentRangeEnd']) todos(n).forEach((e) => { if (!refs.has(at(e, 'id'))) e.remove(); });
  }
  async gravar({ titulo, papel, margens }) {
    const { zip, partes } = this.k, body = kid(this.raiz, 'body'), fim = [...body.children].filter((e) => e.localName === 'sectPr').at(-1) || this.nos('<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr>')[0];
    await this.carregarFotos([this.page]);
    const n = this.corpo(this.page);
    this.page.querySelectorAll('li[data-feito]').forEach((e) => e.removeAttribute('data-feito'));
    if (n.at(-1)?.localName !== 'p') n.push(...this.nos('<w:p/>'));
    body.replaceChildren(...n, fim);
    this.notas(); this.pagina(papel, margens, !!this.doc.word); await this.faixas(); this.equilibra();
    const cabeca = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', poe = (p, d) => zip.file(p, cabeca + new XMLSerializer().serializeToString(d.documentElement || d), { createFolders: false });
    this.mudou.add(this.k.doc).forEach((p) => poe(p, partes.get(p)));
    for (const [p, m] of this.novos) {
      const f = zip.file(relsDe(p)), d = lerXML(f ? await f.async('string') : '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"/>');
      for (const r of m.values()) { const e = d.createElementNS('http://schemas.openxmlformats.org/package/2006/relationships', 'Relationship'); e.setAttribute('Id', r.id); e.setAttribute('Type', `${REL}/${r.tipo}`); e.setAttribute('Target', r.ext ? r.alvo : `/${r.alvo}`); if (r.ext) e.setAttribute('TargetMode', 'External'); d.documentElement.append(e); }
      poe(relsDe(p), d);
    }
    const ct = lerXML(await zip.file('[Content_Types].xml').async('string')), tipo = (n2, a, v, c) => { const l = [...ct.documentElement.children].find((e) => e.localName === n2 && e.getAttribute(a)?.toLowerCase() === v.toLowerCase()); const e = l || ct.createElementNS(ct.documentElement.namespaceURI, n2); e.setAttribute(a, v); if (!l || n2 === 'Override') e.setAttribute('ContentType', c); if (!l) ct.documentElement.append(e); };
    for (const [a, v] of this.tipos) if (a.startsWith('/')) tipo('Override', 'PartName', a, v); else tipo('Default', 'Extension', a.split('.').pop(), `image/${a.split('.').pop()}`);
    tipo('Override', 'PartName', `/${this.k.doc}`, `${CT}document.main+xml`); // .docm e .dotx saem como .docx comum
    for (const e of [...ct.documentElement.children]) if (/vba|customUI|keyMapCustomizations/i.test(e.getAttribute('PartName') || '')) { zip.remove(e.getAttribute('PartName').slice(1)); e.remove(); }
    poe('[Content_Types].xml', ct);
    for (const p of Object.keys(zip.files)) if (zip.files[p].dir) delete zip.files[p];
    if (!this.doc.word) zip.file('docProps/core.xml', `${cabeca}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xe(titulo)}</dc:title><dc:creator>Cais</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`, { createFolders: false });
    return zip.generateAsync({ type: 'blob', mimeType: DOCX, compression: 'DEFLATE' });
  }
}

/** Pacote .docx de partida para documentos criados no Cais, com os estilos iguais aos da tela. */
async function pacoteNovo(doc) {
  const Z = await lib('zip'), z = new Z(), W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', f = familia(doc.font), q = razaoFonte(f), poe = (p, x) => z.file(p, `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${x}`, { createFolders: false }), ln = (v) => Math.round((240 * v) / q), sz = (v) => Math.round(doc.size * v * 2);
  const tit = (n, t, antes, depois, l, extra = '') => `<w:style w:type="paragraph" w:styleId="Heading${n}"><w:name w:val="heading ${n}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:uiPriority w:val="9"/><w:qFormat/><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="${Math.round(Math.max(0, doc.size * t * antes - doc.after) * 20)}" w:after="${Math.round(doc.size * t * depois * 20)}" w:line="${ln(l)}" w:lineRule="auto"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:bCs/>${extra}<w:sz w:val="${sz(t)}"/><w:szCs w:val="${sz(t)}"/></w:rPr></w:style>`;
  poe('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${CT}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${CT}styles+xml"/><Override PartName="/word/settings.xml" ContentType="${CT}settings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
  poe('_rels/.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  poe('word/_rels/document.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/settings" Target="settings.xml"/></Relationships>`);
  poe('word/settings.xml', `<w:settings ${W}><w:defaultTabStop w:val="708"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`);
  poe('word/styles.xml', `<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${xe(f)}" w:hAnsi="${xe(f)}" w:cs="${xe(f)}"/><w:sz w:val="${sz(1)}"/><w:szCs w:val="${sz(1)}"/><w:lang w:val="pt-BR"/></w:rPr></w:rPrDefault><w:pPrDefault/></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:spacing w:after="${Math.round(doc.after * 20)}" w:line="${ln(doc.line)}" w:lineRule="auto"/></w:pPr></w:style>
<w:style w:type="character" w:default="1" w:styleId="DefaultParagraphFont"><w:name w:val="Default Paragraph Font"/><w:uiPriority w:val="1"/><w:semiHidden/></w:style>
<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
${tit(1, 2, 0.2, 0.45, 1.15, `<w:spacing w:val="${Math.round(doc.size * -0.4)}"/>`)}${tit(2, 1.45, 1, 0.4, 1.2)}${tit(3, 1.15, 0.9, 0.3, doc.line)}</w:styles>`);
  poe('word/document.xml', `<w:document ${W} xmlns:r="${REL}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body><w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="708"/></w:sectPr></w:body></w:document>`);
  return z;
}

/** Gera o .docx. Arquivos que vieram do Word voltam com tudo o que não foi editado exatamente como estava. */
export async function gravarDocx({ page, doc, ...mais }) {
  const k = doc.word?.zip ? await Pacote.abrir(doc.word.zip, { base64: true }) : await Pacote.abrir(await pacoteNovo(doc));
  return new Gravador(k, doc, page).gravar(mais);
}
