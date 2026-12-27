import { h, clamp, pickFiles } from '../../util.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, novoId, menuEm, notify } from './kit.js';
import { group, select, escHTML, ico, entregar, lib, dataURL } from '../escritorio/comum.js';
import { arrastavel, aviso, encher, estiloComum, estreita, focarTexto, historico, ib, menuEditar, nomeDoc, plural, segmentos, semAcento, teclas, topoDetalhes } from './kanban.js';

// ================================================================= modelos visuais (as mesmas chaves do PMOS)
const VISUAL = {
  moderno: { nome: 'Moderno', cor: '#1f4e79', lado: true, topo: false, fonte: 'sistema' }, minimalista: { nome: 'Minimalista', cor: '#3a3a3c', fonte: 'sistema' }, inovador: { nome: 'Inovador', cor: '#5b3fd6', lado: true, topo: true, fonte: 'sistema' },
  executivo: { nome: 'Executivo', cor: '#22303f', lado: true, topo: true, fonte: 'georgia' }, formal: { nome: 'Formal', cor: '#1d1d1f', fonte: 'times' }, academico: { nome: 'Acadêmico', cor: '#7a1f2b', fonte: 'palatino' }, criativo: { nome: 'Criativo', cor: '#e2552c', lado: true, topo: true, fonte: 'avenir' },
};
const FONTES = { sistema: ['Sistema', "-apple-system, 'Helvetica Neue', 'Segoe UI', Arial, sans-serif"], avenir: ['Avenir', "'Avenir Next', Avenir, 'Segoe UI', sans-serif"], georgia: ['Georgia', "Georgia, 'Times New Roman', serif"], palatino: ['Palatino', "Palatino, 'Palatino Linotype', 'Book Antiqua', serif"], times: ['Times', "'Times New Roman', Times, serif"] };
const TINTAS = ['#1f4e79', '#0b6e99', '#0f766e', '#2e7d32', '#7a1f2b', '#c2410c', '#e2552c', '#b4236b', '#5b3fd6', '#22303f', '#3a3a3c', '#1d1d1f'];
const CAMPOS = { fullName: 'Seu nome', headline: 'Cargo ou objetivo', email: 'email@exemplo.com', phone: '(31) 90000-0000', location: 'Cidade, UF', links: 'linkedin.com/in/voce', summary: 'Resumo em três ou quatro linhas: sua especialidade, sua experiência e o que você entrega.' };
const IC = {
  email: '<rect x="2.8" y="4.5" width="14.4" height="11" rx="2"/><path d="m3.4 5.6 6.6 5.4 6.6-5.4"/>', phone: '<path d="M6.4 3.2 8.6 7 6.9 8.8c.9 2 2.3 3.4 4.3 4.3L13 11.4l3.8 2.2c.2 2-1.2 3.4-3.2 3.2C8.5 16 4 11.5 3.2 6.4c-.2-2 1.2-3.4 3.2-3.2z"/>', location: '<path d="M10 17.5c3.6-3.8 5.4-6.6 5.4-9a5.4 5.4 0 0 0-10.8 0c0 2.4 1.8 5.2 5.4 9z"/><circle cx="10" cy="8.4" r="1.9"/>', links: '<circle cx="10" cy="10" r="7"/><path d="M3 10h14M10 3c2.6 2.4 2.6 11.6 0 14M10 3c-2.6 2.4-2.6 11.6 0 14"/>',
  olho: '<path d="M2.5 10S5.3 5 10 5s7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5z"/><circle cx="10" cy="10" r="2.2"/>', oculto: '<path d="M2.5 10S5.3 5 10 5s7.5 5 7.5 5-2.8 5-7.5 5-7.5-5-7.5-5zM4 16 16 4"/>', foto: '<rect x="3" y="5.5" width="14" height="10.5" rx="2.2"/><circle cx="10" cy="10.7" r="2.8"/><path d="M7.2 5.5 8.2 4h3.6l1 1.5"/>', secao: '<path d="M3.5 5h13M3.5 9h8M3.5 13h6M14.5 11v6M11.5 14h6"/>', caber: '<rect x="4.5" y="2.8" width="11" height="14.4" rx="1.6"/><path d="M10 5.5v3M8.6 7.3 10 8.7l1.4-1.4M10 14.5v-3M8.6 12.7 10 11.3l1.4 1.4"/>',
  soma: '<path d="M10 4.5v11M4.5 10h11"/>', cima: '<path d="m5 12 5-5 5 5"/>', baixo: '<path d="m5 8 5 5 5-5"/>', x: '<path d="m6 6 8 8M14 6l-8 8"/>', pontos: '<circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="14" r="1.2" fill="currentColor"/><path d="M8.5 6h8M8.5 14h8"/>',
};

// ================================================================= texto com negrito, itálico e links
/** Só o que um currículo precisa; qualquer outra marcação vira texto. */
function limparLinha(html) {
  const d = new DOMParser().parseFromString(`<body>${html ?? ''}</body>`, 'text/html'), s = (no) => [...no.childNodes].map((n) => {
    if (n.nodeType === 3) return escHTML(n.data.replace(/[\s ]+/g, ' '));
    if (n.nodeType !== 1 || /^(script|style|iframe|object|template|noscript)$/i.test(n.tagName)) return '';
    const t = n.tagName.toLowerCase(), k = s(n), w = n.style?.fontWeight, href = t === 'a' && /^(https?:|mailto:)/i.test(n.getAttribute('href') || '') ? n.getAttribute('href') : '';
    return t === 'br' ? '<br>' : !k.trim() ? k : href ? `<a href="${escHTML(href)}">${k}</a>` : t === 'b' || t === 'strong' || w === 'bold' || +w >= 600 ? `<b>${k}</b>` : t === 'i' || t === 'em' || n.style?.fontStyle === 'italic' ? `<i>${k}</i>` : /^(p|div|li)$/.test(t) && no.firstChild !== n ? `<br>${k}` : k;
  }).join('');
  return s(d.body).replace(/(<br>\s*)+$/, '').trim();
}
const puro = (html) => { const d = new DOMParser().parseFromString(String(html ?? '').replace(/<br>/g, '\n'), 'text/html'); return d.body.textContent.trim(); };

// ================================================================= seções
const item = (x = {}) => ({ id: novoId('it'), titulo: '', org: '', periodo: '', texto: '', pontos: [], ...x }), secao = (titulo, tipo, itens, x = {}) => ({ id: novoId('se'), titulo, tipo, itens: itens || (tipo === 'lista' ? [''] : tipo === 'texto' ? [] : [item()]), texto: '', ...x });
const PRESETS = { Experiência: ['Experiência profissional', 'itens'], Formação: ['Formação', 'itens'], Projetos: ['Projetos de destaque', 'itens'], Cursos: ['Cursos e certificações', 'itens'], Competências: ['Competências', 'lista'], Idiomas: ['Idiomas', 'lista'], Publicações: ['Publicações', 'itens'], Voluntariado: ['Trabalho voluntário', 'itens'], Prêmios: ['Prêmios e reconhecimentos', 'itens'], 'Texto livre': ['Sobre mim', 'texto'] };
const DICAS = [[/forma|academ|escolar|educa/, ['Curso', 'Instituição', '2020 – 2024', 'Tema do trabalho, destaque ou área']], [/curso|certific/, ['Curso ou certificação', 'Instituição', '40 h, 2025', 'O que aprendeu']], [/projeto|portf|inova/, ['Projeto', 'Contexto ou cliente', '2025', 'Problema, solução e resultado']], [/public|pesquis|artigo/, ['Título do trabalho', 'Revista ou evento', '2025', 'Coautores, link ou resumo']], [/premio|reconhec/, ['Prêmio', 'Quem concedeu', '2025', 'Por quê']], [/./, ['Cargo', 'Empresa ou órgão', '2022 – atual', 'O que você fez e qual foi o resultado, com números']]];
const dica = (s) => DICAS.find(([r]) => r.test(semAcento(s.titulo) || 'x'))[1];
const INICIAL = { minimalista: ['Experiência', 'Formação', 'Competências'], moderno: ['Experiência', 'Projetos', 'Formação', 'Competências', 'Idiomas'], inovador: ['Projetos', 'Experiência', 'Formação', 'Competências'], executivo: ['Experiência', 'Formação', 'Cursos', 'Competências'], formal: ['Experiência', 'Formação', 'Cursos'], academico: ['Formação', 'Publicações', 'Experiência', 'Cursos'], criativo: ['Projetos', 'Experiência', 'Formação', 'Competências', 'Prêmios'] };
const base = (k = 'moderno', x = {}) => ({ header: Object.fromEntries(Object.keys(CAMPOS).map((c) => [c, ''])), templateKey: k, secoes: INICIAL[k].map((p) => secao(...PRESETS[p])), foto: '', cor: '', fonte: '', tam: 100, esp: 100, resto: {}, ...x });
const AMOSTRA = (k) => base(k, {
  header: { fullName: 'Marina Duarte', headline: 'Gestora de projetos', email: 'marina@exemplo.com', phone: '(31) 90000-0000', location: 'Belo Horizonte, MG', links: 'linkedin.com/in/marina', summary: 'Doze anos liderando projetos de tecnologia e melhoria de processos no setor público, com entregas no prazo e equipes engajadas.' },
  secoes: [
    secao('Experiência profissional', 'itens', [item({ titulo: 'Coordenadora de projetos', org: 'Secretaria de Estado', periodo: '2021 – atual', pontos: ['Conduziu a implantação de um sistema usado em <b>850 municípios</b>.', 'Reduziu de 30 para 12 dias o prazo de análise.'] }), item({ titulo: 'Analista de processos', org: 'Instituto Aurora', periodo: '2016 – 2021', pontos: ['Mapeou 48 processos e implantou indicadores.'] })]),
    secao('Formação', 'itens', [item({ titulo: 'MBA em gestão de projetos', org: 'Universidade Exemplo', periodo: '2018' }), item({ titulo: 'Administração pública', org: 'Escola de Governo', periodo: '2012 – 2016' })]),
    secao('Competências', 'lista', ['Gestão de projetos', 'Análise de dados', 'BPMN', 'Liderança', 'Comunicação']), secao('Idiomas', 'lista', ['Inglês avançado', 'Espanhol intermediário']),
  ],
});

// ================================================================= formato do PMOS: HTML ↔ seções
const marcaDe = (t) => { let x = 7; for (let i = 0; i < t.length; i++) x = (x * 31 + t.charCodeAt(i)) >>> 0; return `${t.length}.${x.toString(36)}`; };
const CONTATO = ['email', 'phone', 'location', 'links'];
function paraHTML(e) {
  const c = e.header, p = (cls, v) => (v.trim() ? `\n    <p class="${cls}">${escHTML(v.trim())}</p>` : ''), b = (t) => t.replace(/<b>/g, '<strong>').replace(/<\/b>/g, '</strong>').replace(/<i>/g, '<em>').replace(/<\/i>/g, '</em>');
  const cab = `<section data-cv-section="header">\n    <h1>${escHTML(c.fullName.trim() || 'Seu Nome Completo')}</h1>${p('cv-role', c.headline)}${p('cv-contact', CONTATO.map((k) => c[k].trim()).filter(Boolean).join(' • '))}${p('cv-summary', c.summary)}\n</section>`;
  return [cab, ...e.secoes.filter((s) => !s.oculta).map((s) => {
    const its = s.tipo === 'itens' ? s.itens.map((i) => {
      const t = [i.titulo.trim() && `<strong>${escHTML(i.titulo.trim())}</strong>`, i.org.trim() && escHTML(i.org.trim())].filter(Boolean).join(' - '), l = [t, i.periodo.trim() && escHTML(i.periodo.trim())].filter(Boolean).join(' | '), ps = i.pontos.filter((x) => puro(x));
      return `${l ? `\n    <p>${l}</p>` : ''}${puro(i.texto) ? `\n    <p>${b(i.texto)}</p>` : ''}${ps.length ? `\n    <ul>${ps.map((x) => `\n        <li>${b(x)}</li>`).join('')}\n    </ul>` : ''}`;
    }).join('') : s.tipo === 'lista' ? (s.itens.some((x) => x.trim()) ? `\n    <p>${escHTML(s.itens.map((x) => x.trim()).filter(Boolean).join(', '))}</p>` : '') : s.texto.split('<br><br>').filter((x) => puro(x)).map((x) => `\n    <p>${b(x)}</p>`).join('');
    return its ? `<section>\n    <h2>${escHTML(s.titulo.trim() || 'Seção')}</h2>${its}\n</section>` : '';
  }).filter(Boolean)].join('\n');
}
const paraTexto = (e) => {
  const c = e.header, l = [c.fullName, c.headline, CONTATO.map((k) => c[k].trim()).filter(Boolean).join(' • '), '', c.summary];
  for (const s of e.secoes.filter((x) => !x.oculta)) { l.push('', s.titulo.toUpperCase()); if (s.tipo === 'lista') l.push(s.itens.filter((x) => x.trim()).join(', ')); else if (s.tipo === 'texto') l.push(puro(s.texto)); else for (const i of s.itens) l.push([[i.titulo, i.org].filter((x) => x.trim()).join(' - '), i.periodo].filter((x) => x.trim()).join(' | '), ...(puro(i.texto) ? [puro(i.texto)] : []), ...i.pontos.filter((x) => puro(x)).map((x) => `• ${puro(x)}`)); }
  return l.join('\n').replace(/\n{3,}/g, '\n\n').trim();
};
/** Texto corrido vira parágrafos e títulos, como o PMOS faz com arquivos .txt. */
const textoParaHTML = (t) => String(t).replace(/\r\n?/g, '\n').trim().split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b, nb) => { const l = b.split('\n').map((x) => x.trim()).filter(Boolean), nome = !nb && l[0].length < 60 && !/[@:|.]|curr[ií]culo|vitae/i.test(l[0]) ? `<h1>${escHTML(l[0] === l[0].toUpperCase() ? l.shift().toLowerCase().replace(/(^|\s)(\p{L})(?=\p{L}{2})/gu, (m, a, c) => a + c.toUpperCase()) : l.shift())}</h1>` : '', tit = (x) => x.length <= 60 && x === x.toUpperCase() && /\p{L}{3}/u.test(x), m = (x) => (/^[-•*–]\s+/.test(x) ? `<li>${escHTML(x.replace(/^[-•*–]\s+/, ''))}</li>` : `<p>${escHTML(x)}</p>`); return nome + l.map((x, i) => (tit(x) && (i === 0 || l.length > 1) ? `<h2>${escHTML(x[0] + x.slice(1).toLowerCase())}</h2>` : m(x))).join(''); }).join('\n');
function deHTML(html, header = {}) {
  const d = new DOMParser().parseFromString(String(html || ''), 'text/html');
  d.querySelectorAll('script, style, iframe, object, template, noscript, form').forEach((x) => x.remove());
  const blocos = [], cab = Object.fromEntries(Object.keys(CAMPOS).map((c) => [c, String(header?.[c] ?? '').trim()]));
  let atual = { titulo: null, nos: [] };
  const anda = (no) => { for (const n of [...no.childNodes]) { if (n.nodeType === 3) { if (n.data.trim()) { const p = d.createElement('p'); p.textContent = n.data; atual.nos.push(p); } continue; } if (n.nodeType !== 1) continue; const t = n.tagName; if (/^H[2-6]$/.test(t) || (t === 'H1' && blocos.some((b) => b.h1))) { blocos.push(atual); atual = { titulo: n.textContent.replace(/\s+/g, ' ').trim(), nos: [] }; } else if (t === 'H1') { atual.h1 = n.textContent.replace(/\s+/g, ' ').trim(); } else if (/^(SECTION|ARTICLE|MAIN|HEADER|BODY)$/.test(t) || (t === 'DIV' && n.querySelector('p, ul, ol, h1, h2, h3, div'))) { if (t === 'SECTION' && (atual.titulo !== null || atual.nos.length || atual.h1)) { blocos.push(atual); atual = { titulo: null, nos: [] }; } anda(n); } else atual.nos.push(n); } };
  anda(d.body); blocos.push(atual);
  const topo = blocos.find((b) => b.h1) || (blocos[0]?.titulo === null && blocos.length > 1 ? blocos[0] : null);
  if (topo) {
    if (topo.h1 && topo.h1 !== 'Seu Nome Completo') cab.fullName = topo.h1;
    const ps = topo.nos.map((n) => [n, n.textContent.replace(/\s+/g, ' ').trim()]).filter(([, t]) => t), ehContato = ([n, t]) => n.classList?.contains('cv-contact') || /•|@|https?:|linkedin|\(\d\d\)/.test(t), sum = [];
    if (!topo.h1 && ps.length && !cab.fullName && ps[0][1].length < 60 && !ehContato(ps[0])) cab.fullName = ps.shift()[1];
    ps.forEach((p, i) => {
      if (ehContato(p)) for (const x of p[1].split(/\s*[•|]\s*/).filter(Boolean)) { const k = /@/.test(x) ? 'email' : /https?:|www\.|linkedin|github|\.com|\.br/i.test(x) ? 'links' : /^[+(\d][\d\s().+-]{6,}$/.test(x) ? 'phone' : 'location'; if (!cab[k] || !cab[k].includes(x)) cab[k] = k === 'links' && cab.links && cab.links !== x ? `${cab.links} • ${x}` : x; } else if (p[0].classList?.contains('cv-role') || (i === 0 && p[1].length < 90 && !p[0].classList?.contains('cv-summary'))) cab.headline = p[1] === 'Cargo / Objetivo' ? '' : p[1]; else sum.push(p[1]);
    });
    if (sum.length) cab.summary = sum.join(' ');
  }
  const secoes = blocos.filter((b) => b !== topo && (b.titulo || b.nos.length)).map((b) => {
    const s = secao(b.titulo || 'Sobre', 'itens', []), nova = (x) => { const i = item(x); s.itens.push(i); return i; };
    let it = null;
    for (const n of b.nos) {
      if (/^(UL|OL)$/.test(n.tagName)) { it ||= nova(); it.pontos.push(...[...n.querySelectorAll('li')].map((l) => limparLinha(l.innerHTML)).filter((x) => puro(x))); continue; }
      if (n.tagName === 'LI') { it ||= nova(); it.pontos.push(limparLinha(n.innerHTML)); continue; }
      if (n.tagName === 'TABLE') { for (const r of n.rows) { const c = [...r.cells].map((x) => x.textContent.trim()).filter(Boolean); if (c.length) nova({ titulo: c[0], org: c.slice(1, -1).join(' · '), periodo: c.length > 1 ? c.at(-1) : '' }); } it = null; continue; }
      const t = n.textContent.replace(/\s+/g, ' ').trim(), f = n.querySelector?.('strong, b'), forte = f && t.startsWith(f.textContent.replace(/\s+/g, ' ').trim()) ? f.textContent.replace(/\s+/g, ' ').trim() : '';
      if (!t) continue;
      const corte = t.lastIndexOf(' | '), per = corte > 0 ? t.slice(corte + 3).trim() : '', resto = (corte > 0 ? t.slice(0, corte) : t).slice(forte.length).replace(/^\s*[-–—:,|]\s*/, '').trim();
      if (forte && forte.length < 120 && resto.length < 160) it = nova({ titulo: forte, org: resto, periodo: per });
      else if (!forte && per && per.length < 40 && t.length < 160) { const m = /^(.*?)\s+[-–—]\s+(.*)$/.exec(resto); it = nova({ titulo: m ? m[1] : resto, org: m ? m[2] : '', periodo: per }); } else if (it && !it.texto && !it.pontos.length) it.texto = limparLinha(n.innerHTML); else if (it && it.titulo) it.texto += `${it.texto ? '<br>' : ''}${limparLinha(n.innerHTML)}`; else { it = null; nova({ texto: limparLinha(n.innerHTML) }); }
    }
    if (!s.itens.length) return { ...s, itens: [item()] };
    if (s.itens.every((i) => !i.titulo && !i.periodo && !i.pontos.length)) {
      const t = s.itens.map((i) => i.texto).join('<br><br>'), l = puro(t).replace(/\.$/, '').split(/\s*[,;•]\s*/).filter(Boolean);
      return /compet|habilid|ferrament|tecnolog|idiom|skill|conheciment|interess/.test(semAcento(s.titulo)) && l.length > 1 && l.every((x) => x.length < 48) ? { ...s, tipo: 'lista', itens: l } : { ...s, tipo: 'texto', itens: [], texto: t };
    }
    if (s.itens.every((i) => !i.titulo && !i.texto) && /compet|habilid|ferrament|tecnolog|idiom|skill/.test(semAcento(s.titulo))) return { ...s, tipo: 'lista', itens: s.itens.flatMap((i) => i.pontos.map(puro)) };
    return s;
  });
  return { header: cab, secoes };
}
/** .docx → HTML simples (parágrafos, títulos, listas e negrito). */
async function deDocx(arq) {
  const z = await (await lib('zip')).loadAsync(await arq.arrayBuffer()), x = new DOMParser().parseFromString(await z.file('word/document.xml').async('string'), 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', um = (e, n) => e.getElementsByTagNameNS(W, n)[0];
  return [...x.getElementsByTagNameNS(W, 'p')].map((p) => {
    const t = [...p.getElementsByTagNameNS(W, 'r')].map((r) => { const s = escHTML([...r.childNodes].map((n) => (n.localName === 't' ? n.textContent : n.localName === 'tab' ? ' | ' : n.localName === 'br' ? ' ' : '')).join('')), b = um(r, 'b'); return b && s.trim() && b.getAttributeNS(W, 'val') !== '0' ? `<b>${s}</b>` : s; }).join('').replace(/<\/b>(\s*)<b>/g, '$1'), nu = t.replace(/<[^>]+>/g, '').trim(), st = um(p, 'pStyle')?.getAttributeNS(W, 'val') || '';
    if (!nu) return '';
    if (/^(title|t[ií]tulo)$/i.test(st)) return `<h1>${nu}</h1>`;
    return /heading|t[ií]tulo|cabe/i.test(st) || (nu.length < 50 && nu === nu.toUpperCase() && /\p{L}{4}/u.test(nu)) ? `<h2>${nu}</h2>` : um(p, 'numPr') ? `<li>${t}</li>` : `<p>${t}</p>`;
  }).join('\n');
}

// ================================================================= folha
const estiloDe = (e) => { const v = VISUAL[e.templateKey]; return `--cor:${e.cor || v.cor};--f:${FONTES[e.fonte || v.fonte][1]};--t:${e.tam / 100};--e:${e.esp / 100}`; };
/** Monta os blocos do currículo. Com "ac" (ações), os textos são editáveis no lugar; sem, sai só o que está preenchido. */
function construir(e, ac = null) {
  const v = VISUAL[e.templateKey], c = e.header;
  const ed = (tag, val, ph, grava, o = {}) => {
    if (!ac) return (o.rico ? puro(val) : String(val || '').trim()) ? h(tag, o.rico ? { html: val } : {}, o.rico ? null : val) : null;
    const x = h(`${tag}.cv-e`, { contenteditable: o.rico ? 'true' : 'plaintext-only', 'data-ph': ph, 'aria-label': ph, role: 'textbox', spellcheck: 'true', ...(o.rico ? { html: val || '' } : {}) }, o.rico ? null : val || '');
    if (!o.rico && x.contentEditable !== 'plaintext-only') x.contentEditable = 'true';
    x.addEventListener('input', () => { if (!x.textContent.trim() && !x.querySelector('br + br')) { if (x.innerHTML) x.replaceChildren(); } grava(o.rico ? limparLinha(x.innerHTML) : x.textContent.replace(/\s+/g, ' ')); ac.digitou(o.chave || ph); });
    x.addEventListener('paste', (k) => { k.preventDefault(); const t = k.clipboardData?.getData('text/plain') || '', l = t.split(/\r?\n/).map((y) => y.replace(/^\s*[-•*–]\s+/, '').trim()).filter(Boolean); if (o.aoColar && l.length > 1) o.aoColar(l); else document.execCommand('insertText', false, l.join(' ')); });
    x.addEventListener('keydown', (k) => { if (k.isComposing) return; if (k.key === 'Enter' && !(k.shiftKey && o.rico)) { k.preventDefault(); if (o.aoEnter) o.aoEnter(x); else { const t = [...x.closest('.cv').querySelectorAll('.cv-e')]; focarTexto(t[t.indexOf(x) + 1]); } } else if (k.key === 'Backspace' && !x.textContent && o.aoVazio) { k.preventDefault(); o.aoVazio(); } else if (k.key === 'Escape') x.blur(); });
    return x;
  };
  const cab = (tag, k, o = {}) => ed(tag, c[k], CAMPOS[k], (x) => { c[k] = x; }, { chave: `h:${k}`, ...o });
  const contato = (icones) => h('div.cv-cont', ...CONTATO.map((k) => { const t = cab('span', k); return t ? h('div', icones ? h('i', { html: ico(IC[k]) }) : null, t) : null; }));
  const foto = () => (e.foto || (ac && v.lado) ? h(`div.cv-foto${e.foto ? '' : '.sem.cv-ui'}`, { title: ac ? 'Trocar foto' : null, ...(ac ? { onclick: ac.foto } : {}), ...(e.foto ? { style: { backgroundImage: `url("${e.foto}")` } } : { html: ico(IC.foto) }) }) : null);
  const cargo = () => { const x = cab('span', 'headline'); return x ? h('div.cv-cargo', x) : null; };
  const bloco = (s, i, ...k) => { // 'vai' e 'vem' marcam os pedaços de um item comprido: um contorno só para todos
    const b = h('div.cv-b', { 'data-s': s?.id || 'topo', 'data-i': i?.id || null }, ...k);
    b.classList.toggle('vai', !!b.lastChild.classList?.contains('segue'));
    if (b.firstChild.classList?.contains('cont')) b.classList.add('vem'); else if (ac) ac.bloco(b, s, i);
    return b;
  };
  const tituloSec = (s) => ed('h2', s.titulo, 'Título da seção', (x) => { s.titulo = x; }, { chave: `t:${s.id}` });
  const itemDe = (s, i) => {
    const ph = dica(s), kid = [], tit = ed('b', i.titulo, ph[0], (x) => { i.titulo = x; }, { chave: `a:${i.id}`, aoVazio: ac && (() => { if (!i.org && !i.periodo && !puro(i.texto) && !i.pontos.some((x) => puro(x))) ac.tirarItem(s, i); }) }), org = ed('span', i.org, ph[1], (x) => { i.org = x; }, { chave: `b:${i.id}` }), per = ed('time', i.periodo, ph[2], (x) => { i.periodo = x; }, { chave: `c:${i.id}`, aoEnter: ac && (() => ac.ponto(s, i, i.pontos.length ? -1 : 0)) });
    if (tit || org || per) kid.push(h('div.cv-cab', h('div.cv-quem', tit, org ? h('span.cv-org', org) : null), per));
    const tx = puro(i.texto) || (ac && !i.pontos.length && (i.texto || ac.abrirTexto === i.id)) ? ed('p', i.texto, ph[3], (x) => { i.texto = x; }, { rico: true, chave: `d:${i.id}`, aoColar: ac && ((l) => ac.colar(s, i, 0, l)) }) : null;
    if (tx) kid.push(tx);
    const ps = i.pontos.map((p, n) => ed('li', p, ph[3], (x) => { i.pontos[n] = x; }, { rico: true, chave: `p:${i.id}:${n}`, aoEnter: ac && ((x) => ac.ponto(s, i, n + 1, x)), aoVazio: ac && (() => ac.tirarPonto(s, i, n)), aoColar: ac && ((l) => ac.colar(s, i, n, l)) })).filter(Boolean);
    const corte = ps.length > 7 ? 4 : ps.length, conts = []; // item comprido pode continuar na folha seguinte
    if (ps.length) kid.push(h('ul', ...ps.slice(0, corte)));
    else if (ac && !tx) kid.push(h('button.cv-mais.cv-ui', { onclick: () => ac.ponto(s, i, 0) }, '+ O que fez e o resultado'));
    for (let n = corte; n < ps.length; n += 3) conts.push(h('div.cv-item.cont', h('ul', ...ps.slice(n, n + 3))));
    return kid.length ? [h(`div.cv-item${conts.length ? '.segue' : ''}`, ...kid), ...conts.map((x, n) => { if (n < conts.length - 1) x.classList.add('segue'); return x; })] : null;
  };
  const P = [], L = [], topo = [];
  const resumo = cab('p', 'summary', { aoEnter: () => {} });
  if (!v.lado) topo.push(bloco(null, null, h('header.cv-topo', foto(), h('div', cab('h1', 'fullName'), cargo(), contato(false))), resumo ? h('div.cv-res', resumo) : null));
  else if (v.topo) { topo.push(bloco(null, null, h('header.cv-topo', foto(), h('div', cab('h1', 'fullName'), cargo()), contato(true)))); if (resumo) P.push(bloco(null, null, h('div.cv-res', resumo))); } else { L.push(bloco(null, null, foto(), contato(true))); P.push(bloco(null, null, h('header.cv-topo', cab('h1', 'fullName'), cargo()), resumo ? h('div.cv-res', resumo) : null)); }
  for (const s of e.secoes) {
    if (s.oculta) continue;
    const alvo = v.lado && (s.lado ?? s.tipo === 'lista') ? L : P, por = (s2, i, ...k) => { const b = k.filter(Boolean); if (b.length) alvo.push(bloco(s2, i, ...b)); };
    if (s.tipo === 'itens') { const its = s.itens.map((i) => [i, itemDe(s, i)]).filter(([, n]) => n); its.forEach(([i, n], k) => { por(s, i, k ? null : tituloSec(s), n[0]); n.slice(1).forEach((x) => por(s, i, x)); }); if (!its.length && ac) por(s, null, tituloSec(s), h('button.cv-mais.cv-ui', { onclick: () => ac.novoItem(s) }, '+ Adicionar')); } else if (s.tipo === 'lista') {
      const l = s.itens.map((t, n) => ed('span', t, 'Item', (x) => { s.itens[n] = x; }, { chave: `l:${s.id}:${n}`, aoEnter: ac && (() => ac.lista(s, n + 1)), aoVazio: ac && (() => ac.tirarLista(s, n)), aoColar: ac && ((k) => { s.itens.splice(n, s.itens[n] ? 0 : 1, ...k); ac.mudar(); }) })).filter(Boolean);
      if (l.length || ac) por(s, null, tituloSec(s), h('div.cv-lista', ...l, ac ? h('button.cv-mais.cv-ui', { 'aria-label': 'Adicionar item', onclick: () => ac.lista(s, s.itens.length) }, '+') : null));
    } else { const t = ed('p', s.texto, 'Escreva aqui. Shift + Enter quebra a linha.', (x) => { s.texto = x; }, { rico: true, chave: `x:${s.id}`, aoEnter: ac && (() => document.execCommand('insertLineBreak')) }); if (t) por(s, null, tituloSec(s), t); }
  }
  return { topo, P, L };
}
/** Distribui os blocos em folhas A4 de verdade. Reaproveita os nós, para não tirar o cursor de quem digita. */
function paginar(cv, { topo, P, L }, fluido = false) {
  const lado = !!VISUAL[cv.dataset.m].lado, nova = () => h('div.cv-pag', h('div.cv-t'), h('div.cv-cols', lado ? h('aside.cv-l') : null, h('main.cv-p')));
  const por = (col, n, k) => { if (col.children[k] !== n) col.insertBefore(n, col.children[k] || null); }, pag = (i) => { while (cv.children.length <= i) cv.append(nova()); return cv.children[i]; };
  const t = pag(0).querySelector('.cv-t'); topo.forEach((n, k) => por(t, n, k));
  let usadas = 1;
  for (const [sel, blocos] of [['.cv-p', P], ['.cv-l', L]]) {
    let p = 0, k = 0;
    for (const b of blocos) {
      let col = pag(p).querySelector(sel); if (!col) break;
      por(col, b, k);
      while (col.children.length > k + 1 && !blocos.includes(col.children[k + 1])) col.children[k + 1].remove();
      const passa = !fluido && k > 0 && b.offsetTop + b.offsetHeight > col.offsetTop + col.clientHeight - parseFloat(getComputedStyle(col).paddingBottom) + 1;
      if (passa) { p++; k = 0; col = pag(p).querySelector(sel); por(col, b, 0); }
      k++; usadas = Math.max(usadas, p + 1);
    }
  }
  while (cv.children.length > usadas) cv.lastChild.remove();
  return usadas;
}
function folhas(e) { // fora da tela: impressão, contagem e miniaturas
  const cv = h(`div.cv.${e.templateKey}`, { 'data-m': e.templateKey, style: estiloDe(e) }), cx = h('div', { style: { position: 'fixed', left: '-9999px', top: '0', width: '794px' } }, cv);
  document.body.append(cx);
  const n = paginar(cv, construir(e)), html = cv.outerHTML;
  cx.remove();
  return { n, html };
}

let galeria = null;
const APP = {
  id: 'curriculo', nome: 'Currículo', ext: 'curriculo', nomeDoc: 'Currículo', largura: 1240, altura: 800,
  vazio: () => base('moderno'),
  ler(texto) {
    let raw; const bruto = String(texto).trim();
    try { raw = JSON.parse(bruto); } catch { raw = /<\/?[a-z][\s\S]*>/i.test(bruto) ? { contentHTML: bruto } : { contentText: bruto }; }
    if (typeof raw === 'string') raw = { contentText: raw };
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('não é um currículo');
    const { header, contentHTML, html, contentText, templateKey, cais: c, modifiedAt, ...resto } = raw, conteudo = String(contentHTML ?? html ?? '').trim() || (contentText ? textoParaHTML(contentText) : ''), k = VISUAL[String(templateKey || '').toLowerCase()] ? String(templateKey).toLowerCase() : 'moderno';
    if (!conteudo && !header) throw new Error('o arquivo não traz um currículo');
    const e = base(k, { resto }), s = (v) => String(v ?? '');
    if (c?.secoes && c.marca === marcaDe(String(contentHTML ?? ''))) {
      e.header = Object.fromEntries(Object.keys(CAMPOS).map((x) => [x, s(header?.[x])]));
      e.secoes = c.secoes.map((x) => ({ id: s(x.id) || novoId('se'), titulo: s(x.titulo), tipo: ['itens', 'lista', 'texto'].includes(x.tipo) ? x.tipo : 'texto', texto: limparLinha(x.texto), ...(typeof x.lado === 'boolean' ? { lado: x.lado } : {}), ...(x.oculta ? { oculta: true } : {}), itens: (x.itens || []).map((i) => (x.tipo === 'lista' ? s(i) : item({ id: s(i.id) || novoId('it'), titulo: s(i.titulo), org: s(i.org), periodo: s(i.periodo), texto: limparLinha(i.texto), pontos: (i.pontos || []).map(limparLinha) }))) }));
    } else if (conteudo) Object.assign(e, deHTML(conteudo, header)); else e.header = { ...e.header, ...Object.fromEntries(Object.keys(CAMPOS).map((x) => [x, s(header[x])])) };
    if (c) Object.assign(e, { foto: /^data:image\/(png|jpeg|webp);base64,[\w+/=]+$/.test(c.foto || '') ? c.foto : '', cor: /^#[0-9a-f]{6}$/i.test(c.cor || '') ? c.cor : '', fonte: FONTES[c.fonte] ? c.fonte : '', tam: clamp(Number(c.tam) || 100, 75, 130), esp: clamp(Number(c.esp) || 100, 40, 170) });
    return e;
  },
  gravar(e) {
    const contentHTML = paraHTML(e), { header, templateKey, secoes, resto, foto, cor, fonte, tam, esp } = e;
    return { ...resto, type: 'PMOS_Curriculo_v1', version: 1, templateKey, shareSnapshot: resto.shareSnapshot ?? null, header, contentHTML, contentText: paraTexto(e), modifiedAt: new Date().toISOString(), cais: { marca: marcaDe(contentHTML), secoes, ...(foto ? { foto } : {}), ...(cor ? { cor } : {}), ...(fonte ? { fonte } : {}), ...(tam !== 100 ? { tam } : {}), ...(esp !== 100 ? { esp } : {}) } };
  },
  get modelos() { estilo('curriculo', ESTILO + CSS_FOLHA); return galeria ||= Object.entries(VISUAL).map(([k, v]) => ({ nome: v.nome, preview: `<div class="cv-previa">${folhas(AMOSTRA(k)).html}</div>`, estado: () => base(k) })); },

  montar(ctx) {
    estiloComum(ctx.root); estilo('curriculo', ESTILO + CSS_FOLHA);
    let sel = null, nos = null, t = 0, paginas = 1;
    const lado = h('nav.pm-side.cur-lado'), mesa = h('div.cur-mesa'), centro = h('div.cur-centro', mesa), pilula = h('div.cur-pilula'), inspetor = h('aside.of-inspector');
    ctx.root.append(h('div.pm-main', lado, h('div.cur-meio', centro, pilula), inspetor));
    ctx.root.classList.toggle('ins-on', !estreita(ctx));
    const hist = historico(ctx, () => render()), E = () => ctx.estado, S = (id) => E().secoes.find((s) => s.id === id), fluido = () => ctx.root.clientWidth < 620;
    const mudar = (foco) => { hist.registrar(); render(); if (foco) focar(foco); };
    const focar = (q) => { const el = typeof q === 'string' ? mesa.querySelector(q) : q(); if (el) { focarTexto(el); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
    const campoDe = (i, q) => `.cv-b[data-i="${i.id}"] ${q}`;

    // ---------------------------------------------------------------- ações chamadas pela folha
    const ac = {
      abrirTexto: null, mudar,
      digitou(chave) { hist.registrar(chave); clearTimeout(t); t = setTimeout(repaginar, 160); if (chave.startsWith('t:')) renderLado(); else if (chave === 'h:fullName') nomear(); },
      novoItem(s, depois = null) { const n = item(), k = depois ? s.itens.indexOf(depois) + 1 : s.itens.length; s.itens.splice(k, 0, n); sel = { s: s.id, i: n.id }; mudar(campoDe(n, '.cv-cab b')); },
      tirarItem(s, i) { const k = s.itens.indexOf(i), v = s.itens[k - 1] || s.itens[k + 1]; s.itens.splice(k, 1); sel = v ? { s: s.id, i: v.id } : { s: s.id }; mudar(); aviso(ctx.root, 'Item apagado', 'Desfazer', hist.desfazer); },
      ponto(s, i, n, el) {
        if (n < 0) return focar(campoDe(i, 'li'));
        let novo = '';
        if (el) { const g = getSelection(), r = g.rangeCount && g.getRangeAt(0); if (r && el.contains(r.startContainer)) { r.deleteContents(); r.setEndAfter(el.lastChild || el); const f = r.extractContents(), x = h('div', f); novo = limparLinha(x.innerHTML); i.pontos[n - 1] = limparLinha(el.innerHTML); } if (!el.textContent.trim() && !novo) { const k = s.itens.indexOf(i); i.pontos.splice(n - 1, 1); if (s.itens[k + 1]) return mudar(campoDe(s.itens[k + 1], '.cv-cab b')); return ac.novoItem(s, i); } }
        i.pontos.splice(n, 0, novo); hist.registrar(); render(); const li = mesa.querySelectorAll(`.cv-b[data-i="${i.id}"] li`)[n]; if (li) focarTexto(li, false); return li;
      },
      tirarPonto(s, i, n) { i.pontos.splice(n, 1); mudar(() => (i.pontos.length ? mesa.querySelectorAll(`.cv-b[data-i="${i.id}"] li`)[Math.max(0, n - 1)] : mesa.querySelector(campoDe(i, 'time')))); },
      colar(s, i, n, l) { i.pontos.splice(n, i.pontos[n] !== undefined && !puro(i.pontos[n]) ? 1 : 0, ...l.map(escHTML)); mudar(); },
      lista(s, n) { s.itens.splice(n, 0, ''); hist.registrar(); render(); focarTexto(mesa.querySelectorAll(`.cv-b[data-s="${s.id}"] .cv-lista .cv-e`)[n]); },
      tirarLista(s, n) { if (s.itens.length < 2) return; s.itens.splice(n, 1); hist.registrar(); render(); focarTexto(mesa.querySelectorAll(`.cv-b[data-s="${s.id}"] .cv-lista .cv-e`)[Math.max(0, n - 1)]); },
      async foto() { const [f] = await pickFiles({ multiple: false, accept: 'image/*' }); if (f) porFoto(f); },
      bloco(b, s, i) {
        if (!s) return;
        const bt = (ic, titulo, fn) => h('button', { title: titulo, 'aria-label': titulo, html: ico(IC[ic]), onclick: (e) => { e.stopPropagation(); fn(e); } });
        b.append(h('div.cv-ac.cv-ui', { contenteditable: 'false' }, s.tipo === 'itens' ? bt('soma', 'Novo item abaixo', () => ac.novoItem(s, i)) : null, i ? bt('pontos', 'Novo tópico', () => ac.ponto(s, i, i.pontos.length)) : null, bt('cima', 'Subir', () => andar(s, i, -1)), bt('baixo', 'Descer', () => andar(s, i, 1)), bt('x', i ? 'Apagar item' : 'Apagar seção', () => (i ? ac.tirarItem(s, i) : tirarSecao(s)))));
      },
    };
    async function porFoto(f) {
      try { const img = new Image(); img.src = await dataURL(f); await img.decode(); const l = Math.min(img.width, img.height), c = h('canvas', { width: 360, height: 360 }); c.getContext('2d').drawImage(img, (img.width - l) / 2, (img.height - l) * .35, l, l, 0, 0, 360, 360); E().foto = c.toDataURL('image/jpeg', .86); mudar(); } catch { notify('Currículo', 'Não consegui abrir essa imagem.', ctx.app.id); }
    }
    function andar(s, i, n) {
      const l = i ? s.itens : E().secoes, x = i || s, k = l.indexOf(x);
      if (i && !l[k + n]) return;
      let p = k + n; if (!i) while (l[p]?.oculta) p += n;
      if (!l[p]) return;
      l.splice(k, 1); l.splice(p, 0, x); mudar(); mesa.querySelector('.cv-sel')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
    function novaSecao(nome) { const s = secao(...PRESETS[nome]), k = sel ? E().secoes.findIndex((x) => x.id === sel.s) : -1; E().secoes.splice(k < 0 ? E().secoes.length : k + 1, 0, s); sel = { s: s.id, i: s.itens[0]?.id }; mudar(`.cv-b[data-s="${s.id}"] ${s.tipo === 'lista' ? '.cv-lista .cv-e' : s.tipo === 'texto' ? 'p' : '.cv-cab b'}`); }
    function tirarSecao(s) { E().secoes = E().secoes.filter((x) => x !== s); sel = null; mudar(); aviso(ctx.root, `Seção “${s.titulo || 'sem título'}” apagada`, 'Desfazer', hist.desfazer); }
    function tipoSecao(s, t) {
      if (s.tipo === t) return;
      const linhas = s.tipo === 'lista' ? s.itens.filter((x) => x.trim()) : s.tipo === 'texto' ? s.texto.split(/<br>/).map(puro).filter(Boolean) : s.itens.flatMap((i) => [[i.titulo, i.org, i.periodo].filter((x) => x.trim()).join(', '), puro(i.texto), ...i.pontos.map(puro)].filter(Boolean));
      s.tipo = t; s.texto = t === 'texto' ? linhas.map(escHTML).join('<br>') : ''; s.itens = t === 'lista' ? (linhas.length === 1 ? linhas[0].split(/\s*[,;]\s*/) : linhas.length ? linhas : ['']) : t === 'itens' ? (linhas.length ? linhas.map((x) => item({ titulo: x })) : [item()]) : [];
      sel = { s: s.id }; mudar();
    }
    /** Procura o maior tamanho que ainda cabe no número de páginas pedido. */
    function caber(n = 1) {
      const e = E(), cabe = (tam, esp) => folhas({ ...e, tam, esp }).n <= n;
      for (const [tam, esp] of [[100, 100], [100, 85], [97, 80], [94, 75], [91, 70], [88, 65], [85, 60], [82, 55], [79, 50], [76, 45]]) if (cabe(tam, esp)) { e.tam = tam; e.esp = esp; mudar(); return aviso(ctx.root, tam === 100 && esp === 100 ? `Já cabe em ${plural(n, 'página', 'páginas')}` : `Ajustado para ${plural(n, 'página', 'páginas')}`, 'Desfazer', hist.desfazer); }
      return aviso(ctx.root, `Tem conteúdo demais para ${n > 1 ? `${n} páginas` : 'uma página'}. Corte alguns itens e tente de novo.`);
    }
    async function importar() {
      const [f] = await pickFiles({ multiple: false, accept: '.docx,.html,.htm,.txt,.md,.curriculo,.cv,.json' }); if (!f) return;
      try {
        const x = /\.docx$/i.test(f.name) ? { contentHTML: await deDocx(f) } : /\.(curriculo|cv|json)$/i.test(f.name) ? JSON.parse(await f.text()) : /\.html?$/i.test(f.name) ? { contentHTML: await f.text() } : { contentText: await f.text() }, n = APP.ler(JSON.stringify({ templateKey: E().templateKey, ...x }));
        ctx.estado = { ...n, foto: n.foto || E().foto, cor: E().cor, fonte: E().fonte }; hist.registrar(); sel = null; render(); aviso(ctx.root, `Conteúdo de ${f.name} importado. Confira as seções.`, 'Desfazer', hist.desfazer);
      } catch (e) { notify('Currículo', `Não foi possível importar ${f.name}: ${e.message}`, ctx.app.id); }
    }

    // ---------------------------------------------------------------- tela
    const marcar = () => { mesa.querySelectorAll('.cv-sel, .cv-sec').forEach((b) => b.classList.remove('cv-sel', 'cv-sec')); if (sel) mesa.querySelectorAll(sel.i ? `.cv-b[data-i="${sel.i}"]` : `.cv-b[data-s="${sel.s}"]`).forEach((b) => b.classList.add(!sel.i && b.dataset.i ? 'cv-sec' : 'cv-sel')); };
    function selecionar(n) { sel = n; marcar(); renderLado(); renderInspetor(); }
    function repaginar() {
      const cv = mesa.firstChild; if (!cv || !nos) return;
      const a = document.activeElement, dentro = cv.contains(a), g = getSelection(), pos = dentro && g.rangeCount ? [g.focusNode, g.focusOffset] : null;
      paginas = paginar(cv, nos, fluido());
      if (dentro && document.activeElement !== a) { a.focus({ preventScroll: true }); if (pos && a.contains(pos[0])) g.collapse(...pos); }
      const n = fluido() ? 0 : paginas > 1 ? folhas(E()).n : paginas; // campos vazios ocupam lugar na tela, mas não na impressão
      encher(pilula, n ? [h('span', plural(n, 'página', 'páginas')), n > 1 ? h('button', { onclick: () => caber(1) }, 'Ajustar para 1 página') : null] : null); escala();
    }
    function escala() {
      const f = fluido(), w = centro.clientWidth - 56, z = f ? 1 : clamp(w / 794, .4, 1.15), cv = mesa.firstChild;
      if (!cv) return;
      mesa.classList.toggle('fluido', f); cv.style.transform = f ? '' : `scale(${z})`; mesa.style.width = f ? '' : `${794 * z}px`; mesa.style.height = f ? '' : `${cv.offsetHeight * z}px`;
    }
    const irPara = (b) => b && centro.scrollTo({ top: centro.scrollTop + b.getBoundingClientRect().top - centro.getBoundingClientRect().top - 44, behavior: 'smooth' }); // rola só a mesa, sem mexer na janela
    function renderLado() {
      const y = lado.scrollTop;
      encher(lado, h('div.pm-side-head', 'Seções'), h('div.cur-lista', ...E().secoes.map((s) => h(`div.pm-side-item.cur-sec${sel?.s === s.id ? '.sel' : ''}${s.oculta ? '.oculta' : ''}`, { 'data-id': s.id, onclick: () => { selecionar({ s: s.id }); irPara(mesa.querySelector(`.cv-b[data-s="${s.id}"]`)); if (estreita(ctx) && !fluido()) detalhes(true); } }, h('span.cur-pega', { 'data-alca': '', html: ico('<path d="M6 7h8M6 10h8M6 13h8"/>') }), h('span', s.titulo || 'Sem título'), ib(s.oculta ? IC.oculto : IC.olho, s.oculta ? 'Mostrar no currículo' : 'Ocultar do currículo', () => { if (s.oculta) delete s.oculta; else s.oculta = true; mudar(); }, s.oculta ? '' : '.pjx-some')))), h('button.pm-add', { onclick: (e) => menuSecoes(e.currentTarget) }, '+ Nova seção'));
      lado.scrollTop = y;
    }
    const menuSecoes = (b) => menuEm(b, Object.keys(PRESETS).map((label) => ({ label, action: () => novaSecao(label) })));
    function detalhes(on = !ctx.root.classList.contains('ins-on')) { ctx.root.classList.toggle('ins-on', on); btnDet.classList.toggle('on', on); if (on) renderInspetor(); requestAnimationFrame(escala); }
    const faixa = (rot, k, min, max) => h('label.cur-faixa', h('span', rot), h('input', { type: 'range', min, max, value: E()[k], oninput: (e) => { E()[k] = +e.target.value; e.target.nextSibling.textContent = `${E()[k]}%`; mesa.firstChild.setAttribute('style', estiloDe(E())); hist.registrar(`faixa:${k}`); clearTimeout(t); t = setTimeout(repaginar, 60); escala(); } }), h('b', `${E()[k]}%`));
    function renderInspetor() {
      const e = E(), s = sel && S(sel.s), v = VISUAL[e.templateKey], cor = (e.cor || v.cor).toLowerCase(), y = inspetor.scrollTop;
      encher(inspetor, topoDetalhes('Aparência', () => detalhes(false)),
        s ? group(`Seção: ${s.titulo || 'sem título'}`, segmentos([['itens', 'Itens'], ['lista', 'Lista'], ['texto', 'Texto']], s.tipo, (t2) => tipoSecao(s, t2)), v.lado ? segmentos([['p', 'Coluna principal'], ['l', 'Lateral']], (s.lado ?? s.tipo === 'lista') ? 'l' : 'p', (x) => { s.lado = x === 'l'; mudar(); }) : null, h('div.cur-dois', h('button.btn', { onclick: () => { s.oculta = !s.oculta; mudar(); } }, s.oculta ? 'Mostrar' : 'Ocultar'), h('button.btn.pjx-perigo', { onclick: () => tirarSecao(s) }, 'Apagar seção'))) : null,
        group('Modelo', h('div.cur-modelos', ...Object.entries(VISUAL).map(([k, m]) => h(`button${k === e.templateKey ? '.on' : ''}`, { title: m.nome, onclick: () => { e.templateKey = k; mudar(); } }, h('i', { html: MINI[k](k === e.templateKey && e.cor ? e.cor : m.cor) }), h('span', m.nome))))),
        group('Cor', h('div.pjx-cores', ...TINTAS.map((c) => h(`button${c === cor ? '.on' : ''}`, { style: { '--c': c }, 'aria-label': `Cor ${c}`, onclick: () => { e.cor = c === v.cor ? '' : c; mudar(); } })), h('input.of-color', { type: 'color', value: cor, title: 'Outra cor', oninput: (k) => { e.cor = k.target.value; hist.registrar('cor'); mesa.firstChild.setAttribute('style', estiloDe(e)); escala(); } }))),
        group('Letra', select(Object.entries(FONTES).map(([k, [n]]) => [k, n]), e.fonte || v.fonte, (k) => { e.fonte = k === v.fonte ? '' : k; mudar(); }), faixa('Tamanho', 'tam', 75, 130), faixa('Espaço', 'esp', 40, 170), h('button.btn', { onclick: () => caber(1) }, 'Ajustar para 1 página')),
        group('Foto', h('div.cur-foto', e.foto ? h('img', { src: e.foto, alt: 'Foto' }) : null, h('button.btn', { onclick: ac.foto }, e.foto ? 'Trocar' : 'Escolher foto…'), e.foto ? h('button.btn', { onclick: () => { e.foto = ''; mudar(); } }, 'Tirar') : null)),
        h('p.of-muted', 'Escreva direto na folha. ⌘B põe negrito, Enter cria o próximo tópico e campos vazios não saem na impressão.'));
      inspetor.scrollTop = y;
    }
    function render() {
      if (hist.novo()) sel = null;
      if (sel && !S(sel.s)) sel = null;
      const e = E(), y = centro.scrollTop, cv = h(`div.cv.cv-edita.${e.templateKey}`, { 'data-m': e.templateKey, style: estiloDe(e) });
      mesa.replaceChildren(cv); mesa.classList.toggle('fluido', fluido()); nos = construir(e, ac); repaginar(); centro.scrollTop = y;
      marcar(); renderLado(); renderInspetor(); nomear();
    }
    const nomear = () => ctx.titulo(E().header.fullName.trim() ? `Currículo de ${E().header.fullName.trim()}` : 'Currículo');
    mesa.addEventListener('focusin', (e) => { const b = e.target.closest('.cv-b'); if (b && b.dataset.s !== 'topo' && (sel?.s !== b.dataset.s || sel?.i !== (b.dataset.i || undefined))) selecionar({ s: b.dataset.s, i: b.dataset.i || undefined }); });
    centro.addEventListener('pointerdown', (e) => { const b = e.target.closest('.cv-b'); if (!b && sel && !e.target.closest('.cv-ui')) selecionar(null); else if (b && b.dataset.s !== 'topo' && !e.target.closest('.cv-e, button')) selecionar({ s: b.dataset.s, i: b.dataset.i || undefined }); });
    centro.addEventListener('click', (e) => { if (e.target.closest('a')) e.preventDefault(); });
    centro.addEventListener('contextmenu', (e) => { const b = e.target.closest('.cv-b'), s = b && S(b.dataset.s), i = s?.itens.find?.((x) => x.id === b.dataset.i); if (!s || String(getSelection())) return; e.preventDefault(); showMenu([i ? { label: 'Novo item abaixo', action: () => ac.novoItem(s, i) } : null, i ? { label: 'Duplicar item', action: () => { const n = { ...structuredClone(i), id: novoId('it') }; s.itens.splice(s.itens.indexOf(i) + 1, 0, n); mudar(); } } : null, { label: 'Subir', action: () => andar(s, i, -1) }, { label: 'Descer', action: () => andar(s, i, 1) }, { sep: true }, i ? { label: 'Apagar item', action: () => ac.tirarItem(s, i) } : null, { label: 'Ocultar seção', action: () => { s.oculta = true; mudar(); } }, { label: 'Apagar seção', action: () => tirarSecao(s) }].filter(Boolean), e.clientX, e.clientY); });
    centro.addEventListener('dragover', (e) => e.preventDefault()); centro.addEventListener('drop', (e) => { const f = [...(e.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/')); if (f) { e.preventDefault(); porFoto(f); } });
    arrastavel(lado, { item: '.cur-sec', lista: '.cur-lista', classe: 'pm-curriculo', reto: true, aoSoltar() { const o = [...lado.querySelectorAll('.cur-sec')].map((x) => x.dataset.id); E().secoes.sort((a, b) => o.indexOf(a.id) - o.indexOf(b.id)); mudar(); } });
    teclas(ctx, hist, (e, digitando) => { if ((e.metaKey || e.ctrlKey) && ['KeyB', 'KeyI'].includes(e.code) && digitando && e.target.contentEditable === 'plaintext-only') e.preventDefault(); });
    new ResizeObserver(() => { const f = fluido(); if (mesa.classList.contains('fluido') !== f && nos) repaginar(); else escala(); }).observe(centro);

    const btnDet = bigBtn('format', 'Aparência', () => detalhes()); btnDet.classList.toggle('on', !estreita(ctx));
    return {
      render, foco: () => focar('.cv-e'),
      barra: [bigBtn(IC.secao, 'Seção', (e) => menuSecoes(e.currentTarget)), bigBtn(IC.foto, 'Foto', ac.foto), bigBtn(IC.caber, '1 página', () => caber(1)), btnDet],
      menus: () => ({ Editar: menuEditar(hist), Currículo: [{ label: 'Nova seção', submenu: Object.keys(PRESETS).map((label) => ({ label, action: () => novaSecao(label) })) }, { label: 'Modelo', submenu: Object.entries(VISUAL).map(([k, m]) => ({ label: m.nome, checked: k === E().templateKey, action: () => { E().templateKey = k; mudar(); } })) }, { label: 'Foto…', action: ac.foto }, { sep: true }, { label: 'Ajustar para 1 página', action: () => caber(1) }, { label: 'Ajustar para 2 páginas', action: () => caber(2) }, { sep: true }, { label: 'Importar Word, HTML ou texto…', action: importar }, { sep: true }, { label: 'Mostrar/ocultar Aparência', action: () => detalhes() }] }),
      exportar: [{ label: 'Texto puro (para colar em formulários)', action: () => entregar(new Blob([paraTexto(E())], { type: 'text/plain' }), `${nomeDoc(ctx)}.txt`) }, { label: 'Página HTML', action: () => entregar(new Blob([`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escHTML(nomeDoc(ctx))}</title><style>body{margin:0;background:#e9e9ee}.cv{margin:24px auto}${CSS_FOLHA}</style></head><body>${folhas(E()).html}</body></html>`], { type: 'text/html' }), `${nomeDoc(ctx)}.html`) }],
      imprimir: () => `<style>@page{size:A4;margin:0}html,body{margin:0;padding:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}${CSS_FOLHA}.cv{gap:0;display:block}.cv-pag{box-shadow:none!important;width:210mm;height:296.9mm;break-after:page}.cv-pag:last-child{break-after:auto}</style>${folhas(E()).html}`,
    };
  },
};

export default APP;

// Desenhos dos modelos no painel: esquema simples da folha.
const tr = (x, y, w, c = '#c7c7cc', a = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${a}" rx="1" fill="${c}"/>`, pg = (s) => `<svg viewBox="0 0 48 62">${s}</svg>`, varias = (x, y, w, n) => Array.from({ length: n }, (_, i) => tr(x, y + i * 4, i === n - 1 ? w * .6 : w)).join('');
const MINI = {
  moderno: (c) => pg(`<rect width="16" height="62" fill="${c}"/><circle cx="8" cy="10" r="4.5" fill="#fff" opacity=".85"/>${tr(3, 20, 10, '#ffffff99')}${tr(3, 24, 8, '#ffffff99')}${tr(20, 7, 20, c, 4)}${varias(20, 16, 23, 4)}${tr(20, 36, 12, c)}${varias(20, 41, 23, 4)}`), minimalista: (c) => pg(`${tr(6, 8, 22, c, 4)}${tr(6, 15, 14)}<path d="M6 21h36" stroke="#e0e0e4"/>${varias(6, 26, 36, 3)}<path d="M6 40h36" stroke="#e0e0e4"/>${varias(6, 45, 36, 3)}`),
  inovador: (c) => pg(`<rect width="48" height="17" fill="${c}"/><circle cx="9" cy="8.5" r="4.5" fill="#fff" opacity=".9"/>${tr(17, 6, 20, '#fff', 3)}${tr(17, 11, 12, '#ffffffaa')}${varias(5, 23, 24, 4)}${varias(5, 43, 24, 4)}<rect x="33" y="22" width="11" height="34" rx="2" fill="${c}" opacity=".14"/>`), executivo: (c) => pg(`<rect width="48" height="14" fill="${c}"/>${tr(5, 5, 22, '#fff', 3)}${tr(5, 10, 12, '#ffffff99', 1.5)}<rect x="32" y="14" width="16" height="48" fill="#f1f1f4"/>${tr(5, 20, 12, c)}${varias(5, 25, 23, 4)}${tr(5, 43, 12, c)}${varias(5, 48, 23, 3)}${varias(35, 20, 10, 4)}`),
  formal: () => pg(`${tr(13, 7, 22, '#1d1d1f', 3)}${tr(17, 12, 14)}<path d="M6 18h36M6 34h36" stroke="#1d1d1f" stroke-width=".8"/>${varias(6, 22, 36, 3)}${varias(6, 38, 36, 4)}`), academico: (c) => pg(`${tr(6, 7, 24, c, 3)}${tr(6, 12, 16)}<path d="M6 18h36" stroke="${c}"/>${tr(6, 23, 7)}${varias(16, 23, 26, 3)}${tr(6, 37, 7)}${varias(16, 37, 26, 2)}${tr(6, 47, 7)}${varias(16, 47, 26, 2)}`),
  criativo: (c) => pg(`<rect x="4" y="4" width="14" height="14" rx="3" fill="${c}"/>${tr(22, 6, 21, c, 5)}${tr(22, 14, 13)}<rect x="4" y="24" width="10" height="4" rx="2" fill="${c}"/><path d="M6 32v24" stroke="${c}" stroke-width="1"/>${varias(10, 32, 19, 3)}${varias(10, 46, 19, 3)}<rect x="33" y="24" width="10" height="4" rx="2" fill="${c}"/>${varias(33, 32, 10, 4)}`),
};

const CSS_FOLHA = `
.cv { width: 794px; display: flex; flex-direction: column; gap: 22px; font-family: var(--f); font-size: calc(13px * var(--t)); line-height: 1.48; color: #26262b; text-align: left; -webkit-font-smoothing: antialiased; } .cv, .cv * { box-sizing: border-box; } .cv [hidden] { display: none; }
.cv-pag { width: 794px; height: 1123px; background: #fff; display: flex; flex-direction: column; overflow: hidden; flex: none; position: relative; } .cv-cols { flex: 1; min-height: 0; display: flex; } .cv-p { flex: 1; min-width: 0; padding: 50px 56px 44px; } .cv-l { width: 250px; flex: none; padding: 44px 28px; overflow-wrap: anywhere; } .cv-b { position: relative; }
.cv h1 { margin: 0; font-size: 2.7em; line-height: 1.08; font-weight: 700; letter-spacing: -.022em; overflow-wrap: anywhere; } .cv h2 { margin: calc(1.9em * var(--e)) 0 calc(.7em * var(--e)); font-size: 1em; line-height: 1.25; font-weight: 700; } .cv p { margin: 0; } .cv a { color: inherit; } .cv ul { margin: calc(.35em * var(--e)) 0 0; padding-left: 1.15em; } .cv li { margin: calc(.2em * var(--e)) 0; padding-left: .1em; } .cv li::marker { color: var(--cor); } .cv b { font-weight: 650; }
.cv-item { margin-bottom: calc(1.05em * var(--e)); } .cv .cv-item.segue { margin-bottom: 0; padding-bottom: 0; } .cv-item.cont > ul { margin-top: 0; } .cv .cv-item.cont::before { display: none; } .cv-cab { display: flex; align-items: baseline; gap: 14px; } .cv-quem { flex: 1; min-width: 0; } .cv-quem > b { display: block; font-size: 1.06em; line-height: 1.32; } .cv-org { color: var(--cor); font-weight: 500; } .cv-cab time { color: #707078; font-size: .92em; white-space: nowrap; } .cv-item > p { margin-top: calc(.3em * var(--e)); } .cv-cargo { font-size: 1.28em; line-height: 1.3; color: var(--cor); margin-top: .28em; } .cv-res { margin-top: calc(1em * var(--e)); color: #45454c; }
.cv-cont { display: flex; flex-wrap: wrap; gap: .25em 1.3em; font-size: .95em; } .cv-cont > div { display: flex; align-items: flex-start; gap: .55em; min-width: 0; } .cv-cont i { flex: none; display: grid; margin-top: .14em; } .cv-cont svg { width: 1.2em; height: 1.2em; } .cv-lista { display: flex; flex-wrap: wrap; gap: .45em; } .cv-lista > span { border-radius: 99px; padding: .2em .8em; background: color-mix(in srgb, var(--cor) 11%, #fff); font-size: .95em; } .cv-foto { width: 118px; height: 118px; border-radius: 50%; background: center / cover no-repeat; flex: none; } .cv-l .cv-cab { display: block; }
.cv.moderno .cv-l { background: var(--cor); color: #fff; } .cv.moderno .cv-l .cv-foto { margin: 0 auto calc(26px * var(--e)); width: 140px; height: 140px; box-shadow: 0 0 0 5px rgba(255, 255, 255, .18); } .cv.moderno .cv-l .cv-cont { flex-direction: column; gap: .7em; } .cv.moderno .cv-l h2 { text-transform: uppercase; letter-spacing: .09em; font-size: .84em; border-bottom: 1px solid rgba(255, 255, 255, .35); padding-bottom: .5em; } .cv.moderno .cv-l .cv-lista { flex-direction: column; gap: .35em; } .cv.moderno .cv-l .cv-lista > span { background: none; padding: 0; } .cv.moderno .cv-l .cv-org, .cv.moderno .cv-l time, .cv.moderno .cv-l li::marker { color: rgba(255, 255, 255, .8); } .cv.moderno .cv-p h2 { text-transform: uppercase; letter-spacing: .08em; font-size: .88em; color: var(--cor); display: flex; align-items: center; gap: 12px; } .cv.moderno .cv-p h2::after { content: ""; flex: 1; height: 1.5px; background: color-mix(in srgb, var(--cor) 25%, #fff); }
.cv.minimalista .cv-t { padding: 64px 72px 0; } .cv.minimalista .cv-p { padding: 0 72px 54px; } .cv.minimalista .cv-pag:not(:first-child) .cv-p { padding-top: 44px; } .cv.minimalista h1 { font-weight: 300; font-size: 3em; } .cv.minimalista .cv-cargo { color: #707078; font-size: 1.15em; } .cv.minimalista .cv-cont { margin-top: .9em; color: #707078; } .cv.minimalista h2 { font-size: .86em; font-weight: 600; color: var(--cor); border-top: 1px solid #dcdce1; padding-top: 1.1em; margin-top: calc(1.6em * var(--e)); letter-spacing: .02em; } .cv.minimalista .cv-org { color: #55555c; font-weight: 400; } .cv.minimalista .cv-lista { gap: .2em 1.5em; } .cv.minimalista .cv-lista > span { background: none; padding: 0; }
.cv.minimalista .cv-topo, .cv.formal .cv-topo, .cv.academico .cv-topo { display: flex; gap: 26px; align-items: center; } .cv.minimalista .cv-topo > div:last-child, .cv.academico .cv-topo > div:last-child { flex: 1; min-width: 0; }
.cv.inovador .cv-t { background: linear-gradient(115deg, var(--cor), color-mix(in srgb, var(--cor) 62%, #18b7d9)); color: #fff; } .cv.inovador .cv-t:empty, .cv.executivo .cv-t:empty { display: none; } .cv.inovador .cv-topo { display: grid; grid-template-columns: auto 1fr; gap: 6px 26px; align-items: center; padding: 38px 48px 30px; } .cv.inovador .cv-topo .cv-foto { grid-row: span 2; box-shadow: 0 0 0 5px rgba(255, 255, 255, .25); } .cv.inovador .cv-cargo { color: rgba(255, 255, 255, .9); } .cv.inovador .cv-topo .cv-cont { grid-column: -2 / -1; align-self: start; color: rgba(255, 255, 255, .92); } .cv.inovador .cv-p { padding: 12px 30px 40px 48px; } .cv.inovador .cv-l { order: 2; width: 252px; padding: 26px 40px 40px 0; } .cv.inovador .cv-l .cv-b { background: color-mix(in srgb, var(--cor) 7%, #fff); border-radius: 14px; padding: 16px 18px; margin-bottom: 14px; } .cv.inovador .cv-l h2 { margin-top: 0; } .cv.inovador h2 { color: var(--cor); font-size: 1.18em; } .cv.inovador .cv-l .cv-lista > span { background: #fff; } .cv.inovador .cv-pag:not(:first-child) .cv-p { padding-top: 40px; }
.cv.executivo .cv-t { background: var(--cor); color: #fff; } .cv.executivo .cv-topo { display: grid; grid-template-columns: auto 1fr; gap: 4px 26px; align-items: center; padding: 40px 52px 32px; } .cv.executivo .cv-topo .cv-foto { grid-row: span 2; border-radius: 6px; width: 108px; height: 124px; } .cv.executivo h1 { font-weight: 400; font-size: 2.8em; letter-spacing: -.01em; } .cv.executivo .cv-cargo { color: rgba(255, 255, 255, .78); font-style: italic; } .cv.executivo .cv-topo .cv-cont { grid-column: -2 / -1; align-self: start; margin-top: 8px; color: rgba(255, 255, 255, .88); font-size: .88em; } .cv.executivo .cv-p { padding: 18px 34px 44px 52px; } .cv.executivo .cv-l { order: 2; width: 236px; background: #f3f3f6; padding: 18px 28px 44px; } .cv.executivo .cv-l .cv-b:first-child h2 { margin-top: .9em; } .cv.executivo h2 { font-size: 1.16em; font-weight: 400; color: var(--cor); border-bottom: 1px solid color-mix(in srgb, var(--cor) 35%, #fff); padding-bottom: .35em; } .cv.executivo .cv-org { font-style: italic; color: #5a5a62; font-weight: 400; } .cv.executivo .cv-l .cv-lista { flex-direction: column; gap: .4em; } .cv.executivo .cv-l .cv-lista > span { background: none; padding: 0; } .cv.executivo .cv-pag:not(:first-child) .cv-cols > * { padding-top: 44px; }
.cv.formal .cv-t { padding: 58px 72px 0; text-align: center; } .cv.formal .cv-topo { flex-direction: column; gap: 14px; } .cv.formal .cv-foto { border-radius: 4px; } .cv.formal h1 { font-size: 2.25em; letter-spacing: .01em; } .cv.formal .cv-cargo { color: #3a3a3f; font-size: 1.15em; } .cv.formal .cv-cont { justify-content: center; margin-top: .5em; } .cv.formal .cv-res { text-align: justify; } .cv.formal .cv-p { padding: 0 72px 54px; } .cv.formal .cv-pag:not(:first-child) .cv-p { padding-top: 48px; } .cv.formal h2 { text-transform: uppercase; letter-spacing: .05em; border-bottom: 1.2px solid var(--cor); color: var(--cor); padding-bottom: .25em; font-size: 1.02em; } .cv.formal .cv-org { color: #3a3a3f; font-style: italic; font-weight: 400; } .cv.formal .cv-cab time { color: #3a3a3f; } .cv.formal .cv-lista { gap: 0; display: block; } .cv.formal .cv-lista > span { background: none; padding: 0; } .cv.formal .cv-lista > span:not(:last-of-type)::after { content: ", "; white-space: pre; } .cv.formal, .cv.academico { font-size: calc(14px * var(--t)); line-height: 1.42; }
.cv.academico .cv-t { padding: 54px 64px 0; } .cv.academico .cv-p { padding: 0 64px 50px; } .cv.academico .cv-pag:not(:first-child) .cv-p { padding-top: 46px; } .cv.academico h1 { font-size: 2.2em; color: var(--cor); font-weight: 600; letter-spacing: 0; } .cv.academico .cv-cargo { color: #3a3a3f; font-size: 1.12em; } .cv.academico .cv-cont { margin-top: .45em; color: #55555c; } .cv.academico h2 { color: var(--cor); font-size: 1.12em; font-variant: small-caps; letter-spacing: .03em; border-bottom: 2.5px double var(--cor); padding-bottom: .15em; } .cv.academico .cv-item { position: relative; padding-left: 112px; min-height: 1.4em; margin-bottom: calc(.8em * var(--e)); } .cv.academico .cv-cab time { position: absolute; left: 0; top: .08em; width: 100px; white-space: normal; } .cv.academico .cv-org { color: #3a3a3f; font-weight: 400; font-style: italic; } .cv.academico .cv-lista { display: block; } .cv.academico .cv-lista > span { background: none; padding: 0; } .cv.academico .cv-lista > span:not(:last-of-type)::after { content: " · "; white-space: pre; }
.cv.criativo .cv-t { padding: 46px 50px 0; } .cv.criativo .cv-topo { display: grid; grid-template-columns: auto 1fr; gap: 4px 28px; align-items: center; } .cv.criativo .cv-topo .cv-foto { grid-row: span 2; border-radius: 26px; width: 138px; height: 138px; box-shadow: 10px 10px 0 color-mix(in srgb, var(--cor) 22%, #fff); } .cv.criativo h1 { font-size: 3.7em; font-weight: 800; color: var(--cor); letter-spacing: -.035em; line-height: .98; } .cv.criativo .cv-cargo { color: #26262b; font-weight: 500; } .cv.criativo .cv-topo .cv-cont { grid-column: -2 / -1; align-self: start; margin-top: 8px; color: #55555c; } .cv.criativo .cv-cont i { color: var(--cor); } .cv.criativo .cv-p { padding: 16px 26px 44px 50px; } .cv.criativo .cv-l { order: 2; padding: 16px 48px 44px 0; } .cv.criativo .cv-pag:not(:first-child) .cv-cols > * { padding-top: 46px; } .cv.criativo h2 { display: table; background: var(--cor); color: #fff; border-radius: 99px; padding: .32em 1.05em; font-size: .98em; } .cv.criativo .cv-p .cv-item { border-left: 2px solid color-mix(in srgb, var(--cor) 40%, #fff); margin-left: 6px; padding: 0 0 calc(.7em * var(--e)) 20px; margin-bottom: 0; position: relative; } .cv.criativo .cv-p .cv-item::before { content: ""; position: absolute; left: -7px; top: .42em; width: 12px; height: 12px; border-radius: 50%; background: #fff; border: 3px solid var(--cor); } .cv.criativo .cv-res { font-size: 1.1em; line-height: 1.5; } .cv.criativo .cv-l .cv-lista > span { background: none; border: 1.5px solid color-mix(in srgb, var(--cor) 45%, #fff); }
`;
const ESTILO = `
.pm-curriculo .of-inspector { width: 264px; } .cur-lado { width: 206px; } .cur-sec { padding-left: 3px; min-height: 30px; } .cur-sec > span:nth-child(2) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cur-sec.oculta { color: var(--text-3); } .cur-sec .pm-ib svg { width: 15px; height: 15px; color: var(--text-2); } .cur-pega { display: grid; color: var(--text-3); } .cur-sec .cur-pega svg { width: 18px; height: 18px; color: inherit; }
.cur-meio { flex: 1; min-width: 0; position: relative; display: flex; } .cur-centro { flex: 1; min-width: 0; overflow: auto; padding: 26px 28px 70px; background: #e4e4e8; } #os[data-theme="dark"] .cur-centro { background: #2b2b2e; } .cur-mesa { margin: 0 auto; } .cur-mesa > .cv { transform-origin: 0 0; } .cur-mesa .cv-pag { box-shadow: 0 1px 3px rgba(0, 0, 0, .2), 0 8px 28px rgba(0, 0, 0, .08); }
.cur-pilula { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); display: flex; gap: 12px; align-items: center; height: 30px; padding: 0 14px; border-radius: 15px; font-size: 12px; color: var(--text-2); background: var(--material-strong); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--material-border), 0 3px 12px rgba(0, 0, 0, .14); white-space: nowrap; } .cur-pilula:empty { display: none; } .cur-pilula button { border: 0; background: none; color: var(--accent); font-weight: 600; padding: 0; } .pm-curriculo .pjx-aviso { bottom: 54px; }
.cv-e { outline: none; cursor: text; border-radius: 4px; min-width: 1ch; -webkit-user-select: text; user-select: text; transition: background .12s; } .cv-e:hover { background: color-mix(in srgb, currentColor 7%, transparent); } .cv-e:focus { background: color-mix(in srgb, currentColor 6%, transparent); box-shadow: 0 0 0 3px color-mix(in srgb, currentColor 6%, transparent); } .cv-e:empty::before { content: attr(data-ph); opacity: .38; } .cv-edita .cv-e:empty { min-width: 3ch; } .cv-edita .cv-lista > .cv-e:empty { opacity: .8; } .cv-edita span.cv-e { display: inline-block; max-width: 100%; }
.cv-edita .cv-b::before { content: ""; position: absolute; inset: -6.5px -11.5px; border-radius: 10px; pointer-events: none; border: 1.5px solid transparent; transition: border-color .12s; } .cv-edita .cv-sel::before, .cv-edita .cv-sec::before { border-color: color-mix(in srgb, var(--accent) 55%, #fff); } .cv-edita .vai::before { bottom: -4px; border-bottom: 0; border-bottom-left-radius: 0; border-bottom-right-radius: 0; } .cv-edita .vem::before { top: 0; border-top: 0; border-top-left-radius: 0; border-top-right-radius: 0; } .cv-ac { position: absolute; right: -8px; top: -30px; z-index: 5; display: none; gap: 1px; padding: 3px; border-radius: 9px; background: #fff; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .18), 0 4px 14px rgba(0, 0, 0, .2); } .cv-sel > .cv-ac { display: flex; } .cv-ac button { width: 26px; height: 24px; border: 0; border-radius: 6px; background: none; color: #3a3a3c; display: grid; place-items: center; padding: 0; } .cv-ac button:hover { background: rgba(0, 0, 0, .07); } .cv-ac svg { width: 16px; height: 16px; } .cv-pag:first-child .cv-cols > * > .cv-b:first-child > .cv-ac { top: auto; bottom: -24px; }
.cv-mais { border: 0; background: none; color: inherit; opacity: 0; font: inherit; font-size: .92em; padding: 1px 4px; border-radius: 5px; transition: opacity .12s; } .cv-b:hover > .cv-item > .cv-mais, .cv-b:hover > .cv-mais, .cv-b:hover .cv-lista .cv-mais, .cv-sel .cv-mais { opacity: .55; } .cv-edita .cv-item { position: relative; } .cv-item > .cv-mais { position: absolute; z-index: 4; left: -4px; top: 100%; background: #fff; color: #3a3a3c; pointer-events: none; } .cv-b:hover > .cv-item > .cv-mais, .cv-sel > .cv-item > .cv-mais { pointer-events: auto; } .cv-mais:hover { opacity: 1 !important; background: color-mix(in srgb, currentColor 9%, transparent); } .cv-edita .cv-foto { cursor: pointer; } .cv-foto.sem { display: grid; place-items: center; border: 1.5px dashed currentColor; opacity: .45; box-shadow: none !important; } .cv-foto.sem:hover { opacity: .9; } .cv-foto.sem svg { width: 34px; height: 34px; }
.cur-modelos { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 6px; } .cur-modelos button { border: 0; background: none; padding: 0; color: var(--text-2); font-size: 10px; display: flex; flex-direction: column; align-items: center; gap: 3px; min-width: 0; } .cur-modelos span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; letter-spacing: -.01em; } .cur-modelos i { display: block; width: 100%; background: #fff; border-radius: 4px; overflow: hidden; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .2), 0 1px 3px rgba(0, 0, 0, .12); } .cur-modelos svg { display: block; width: 100%; } .cur-modelos .on { color: var(--text); font-weight: 600; } .cur-modelos .on i { box-shadow: 0 0 0 2.5px var(--accent); }
.cur-faixa { display: grid; grid-template-columns: 56px 1fr 38px; gap: 8px; align-items: center; font-size: 12px; } .cur-faixa input { min-width: 0; } .cur-faixa b { text-align: right; font-variant-numeric: tabular-nums; font-weight: 500; } .cur-dois { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; } .cur-foto { display: flex; gap: 8px; align-items: center; } .cur-foto img { width: 38px; height: 38px; border-radius: 50%; }
.cv-previa { position: absolute; left: 0; top: 0; width: 794px; transform: scale(.2217); transform-origin: 0 0; pointer-events: none; } .cv-previa .cv-pag:not(:first-child) { display: none; }
.cur-mesa.fluido > .cv { width: auto; font-size: 14.5px !important; } .cur-mesa.fluido .cv-pag { width: auto; height: auto; border-radius: 10px; overflow: visible; } .cur-mesa.fluido .cv-cols { flex-direction: column; } .cur-mesa.fluido .cv-cols > *, .cur-mesa.fluido .cv-pag .cv-t .cv-b > *, .cur-mesa.fluido .cv-pag .cv-t { width: auto !important; order: 0 !important; } .cur-mesa.fluido .cv:not(.moderno) .cv-l { order: 1 !important; } .cur-mesa.fluido .cv-cols > * { padding: 18px 20px !important; } .cur-mesa.fluido .cv-t { padding: 0; } .cur-mesa.fluido .cv-t .cv-b { padding: 22px 20px; } .cur-mesa.fluido .cv-t .cv-topo { padding: 0; } .cur-mesa.fluido h1 { font-size: 2em !important; } .cur-mesa.fluido .cv .cv-topo { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; } .cur-mesa.fluido .cv.formal .cv-topo { align-items: center; } .cur-mesa.fluido .academico .cv-item { padding-left: 0; } .cur-mesa.fluido .academico time { position: static; } .cur-mesa.fluido .cv-cab { flex-wrap: wrap; gap: 0 12px; }
@container pjx (max-width: 980px) { .cur-lado { display: none; } }
@container pjx (max-width: 620px) { .cur-centro { padding: 12px 10px 40px; } }
`;
