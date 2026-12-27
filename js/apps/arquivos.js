// Arquivos: o Finder do Cais. Ícones, lista, colunas e galeria, etiquetas, área de transferência, .zip, Informações e Lixeira.
import { salvarVarios } from '../aparelho.js';
import { h, clamp, isTouch, onDoubleTap, onContext, fmtBytes, pickFiles } from '../util.js';
import { wm } from '../wm.js';
import { appData } from '../store.js';
import { vfs, DIRS, displayName, guessMime, kindOf, ext, name as baseName, parent, join } from '../vfs.js';
import { register, apps, openPath, sys, launch as abrirApp } from '../core.js';
import { appIcon, glyph, registerIcon, registerFileType, tile } from '../icons.js';
import { lib } from './escritorio/comum.js';
import { GRUPOS, appsPara, arte, atualizarQuickLook, chave, compartilhar, grupoDe, icone, medidas, pesoDa, plural, podeCompartilhar, previa, quando, quickLook, quickLookAberto, tipoDe } from '../quicklook.js';

const MAC = /Mac|iPhone|iPad/.test(navigator.platform), LIXO = DIRS.trash;
const overlays = () => document.getElementById('overlays');
const ultimo = (l) => l[l.length - 1];
const traco = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICO = {
  colunas: traco('<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M9.2 5v14M14.8 5v14"/>'),
  galeria: traco('<rect x="3.5" y="4.5" width="17" height="10" rx="2"/><path d="M5 18.5h2.6M10.7 18.5h2.6M16.4 18.5H19" stroke-width="2.6"/>'),
  grupo: traco('<rect x="4" y="4.5" width="5" height="4" rx="1.2"/><rect x="4" y="12.5" width="5" height="4" rx="1.2"/><path d="M12.5 6.5H20M12.5 14.5H20M4 20.2h16" />'),
  tag: traco('<path d="M11.8 4H5.5A1.5 1.5 0 0 0 4 5.5v6.3c0 .4.2.8.4 1.1l7.2 7.2c.6.6 1.5.6 2.1 0l6.4-6.4c.6-.6.6-1.5 0-2.1l-7.2-7.2c-.3-.2-.7-.4-1.1-.4z"/><circle cx="8.3" cy="8.3" r="1.2"/>'),
  mais: traco('<circle cx="12" cy="12" r="8.6"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke-width="2.3"/>'),
  disco: traco('<rect x="3.5" y="12.5" width="17" height="6.5" rx="1.8"/><path d="M4.2 13 7 5.5h10l2.8 7.5M16.8 15.8h.01M13.6 15.8h.01"/>'),
  pasta: traco('<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>'),
};
const VISOES = [['icones', 'Ícones', glyph('grid')], ['lista', 'Lista', glyph('list')], ['colunas', 'Colunas', ICO.colunas], ['galeria', 'Galeria', ICO.galeria]];
const TAGS = { vermelho: ['Vermelho', '#ff453a'], laranja: ['Laranja', '#ff9f0a'], amarelo: ['Amarelo', '#ffcc00'], verde: ['Verde', '#30d158'], azul: ['Azul', '#0a84ff'], roxo: ['Roxo', '#bf5af2'], cinza: ['Cinza', '#8e8e93'] };
const FAVORITOS = [['recentes', 'clock'], [DIRS.desktop, 'desktop'], [DIRS.docs, 'doc'], [DIRS.downloads, 'download'], [DIRS.images, 'image'], [DIRS.videos, 'film'], [DIRS.audio, 'mic']];
const ORDENS = [['nome', 'Nome'], ['tipo', 'Tipo'], ['data', 'Data de Modificação'], ['tamanho', 'Tamanho'], ['tags', 'Etiquetas']];

const virtual = (p) => p === 'recentes' || p.startsWith('tag:');
const rotulo = (p) => (p === 'recentes' ? 'Recentes' : p.startsWith('tag:') ? TAGS[p.slice(4)][0] : displayName(p));
const dentro = (p, dir) => p === dir || p.startsWith(dir === '/' ? '/' : `${dir}/`);
const fixo = (p) => p === '/' || Object.values(DIRS).includes(p);
const semNetos = (l) => l.filter((p) => !l.some((o) => o !== p && dentro(p, o)));
const aviso = (titulo, texto) => sys.notify(titulo, texto, 'arquivos');
const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Salvar um documento regrava o item inteiro: criação, etiquetas, comentário e dados do Fotos passam do item antigo para o novo.
const gravar = vfs.put.bind(vfs);
vfs.put = async (n) => {
  if (n.criado) return gravar(n);
  const v = await vfs.get(n.path), m = { criado: n.mtime };
  for (const k of ['criado', 'tags', 'nota', 'fav', 'albuns']) if (v?.[k] != null) m[k] = v[k];
  return gravar({ ...m, ...n });
};

// ================================================================= opções gerais e por pasta
const PADRAO = { ver: 'icones', por: 'nome', inv: false, grupo: '', tam: 64, info: false };
const prefs = () => appData.get('arquivosVer', {}) || {};
const prefDe = (p, atual) => ({ ...PADRAO, ver: atual.ver, tam: atual.tam, ...(p === 'recentes' ? { por: 'data', grupo: 'data' } : {}), ...prefs()[p] });
const opc = { caminho: true, status: true, previa: false, lado: 196, favoritos: [], fechados: [], col: [178, 84, 150], ...appData.get('arquivosOpc', {}) };
const janelas = new Set();
const salvarOpc = (m) => { Object.assign(opc, m); appData.set('arquivosOpc', opc); janelas.forEach((j) => j.opcoes()); };

// ================================================================= operações com arquivos
const feitos = [];
let area = null, arrasto = null;   // área de transferência { caminhos, cortar } e itens sendo arrastados { caminhos }
const registrar = (nome, volta) => { feitos.push({ nome, volta }); feitos.splice(0, feitos.length - 30); };
async function desfazer() { const f = feitos.pop(); if (f) try { await f.volta(); } catch (e) { aviso('Desfazer', e.message); } }

/** Move ou renomeia mantendo as datas do item. */
async function mudarCaminho(p, dest, extra = {}) {
  if (p === dest) return p;
  if (dentro(dest, p)) throw new Error('Não dá para mover uma pasta para dentro dela mesma.');
  if (await vfs.exists(dest)) throw new Error(`Já existe um item chamado “${baseName(dest)}”.`);
  for (const n of (await vfs.all()).filter((x) => dentro(x.path, p))) {
    const { trashedFrom, ...resto } = n;
    await vfs.put({ ...resto, ...(n.path === p ? extra : {}), path: dest + n.path.slice(p.length) });
    await vfs.del(n.path);
  }
  if (opc.favoritos.some((f) => dentro(f, p))) salvarOpc({ favoritos: dentro(dest, LIXO) ? opc.favoritos.filter((f) => !dentro(f, p)) : opc.favoritos.map((f) => (dentro(f, p) ? dest + f.slice(p.length) : f)) });
  janelas.forEach((j) => j.mudou(p, dest));
  vfs.emit('change', parent(p));
  if (parent(dest) !== parent(p)) vfs.emit('change', parent(dest));
  return dest;
}
async function copiarNo(p, dest) {
  for (const n of (await vfs.all()).filter((x) => dentro(x.path, p))) { const { trashedFrom, fav, albuns, ...resto } = n; await vfs.put({ ...resto, criado: Date.now(), path: dest + n.path.slice(p.length) }); }
  vfs.emit('change', parent(dest));
  return dest;
}
async function nomeDeCopia(p) {
  const n = await vfs.get(p), nome = baseName(p), i = n.type === 'file' ? nome.lastIndexOf('.') : -1;
  return vfs.uniqueName(parent(p), i > 0 ? `${nome.slice(0, i)} cópia${nome.slice(i)}` : `${nome} cópia`);
}
async function apagar(caminhos) {
  for (const n of await vfs.all()) if (caminhos.some((p) => dentro(n.path, p))) await vfs.del(n.path);
  new Set(caminhos.map(parent)).forEach((d) => vfs.emit('change', d));
}
async function paraLixeira(caminhos, calado = false) {
  const l = semNetos(caminhos).filter((p) => !fixo(p) && !dentro(p, LIXO)), foi = [];
  if (caminhos.some(fixo)) aviso('Arquivos', 'As pastas do próprio Cais não vão para a Lixeira.');
  for (const p of l) { const d = await vfs.uniqueName(LIXO, baseName(p)); await mudarCaminho(p, d, { trashedFrom: p }); foi.push([p, d]); }
  if (foi.length && !calado) registrar('Mover para a Lixeira', async () => { for (const [p, d] of foi) await mudarCaminho(d, await vfs.uniqueName(parent(p), baseName(p))); });
}
async function devolver(caminhos) {
  const out = [];
  for (const p of semNetos(caminhos)) {
    const n = await vfs.get(p), de = n?.trashedFrom;
    if (n) out.push(await mudarCaminho(p, await vfs.uniqueName(de && await vfs.exists(parent(de)) ? parent(de) : DIRS.docs, baseName(de || p))));
  }
  if (out.length) aviso('Lixeira', out.length === 1 ? `“${baseName(out[0])}” voltou para ${displayName(parent(out[0]))}.` : `${out.length} itens voltaram para o lugar.`);
}
async function apagarDeVez(caminhos) {
  const l = semNetos(caminhos);
  if (!l.length || !await sys.dialogo({ titulo: l.length === 1 ? `Apagar “${baseName(l[0])}” para sempre?` : `Apagar ${l.length} itens para sempre?`, texto: 'Não dá para desfazer.', icone: appIcon('lixeira', true), botoes: [{ label: 'Cancelar', valor: null }, { label: 'Apagar', valor: true, padrao: true, perigo: true }] })) return;
  await apagar(l);
}
/** Leva itens para uma pasta (mover ou copiar) e pergunta quando já existe outro com o mesmo nome. Devolve os caminhos novos. */
async function levar(dir, caminhos, copiar = false) {
  const l = semNetos(caminhos).filter((p) => copiar || parent(p) !== dir), iguais = [], foi = [];
  if (!copiar && l.some(fixo)) { aviso('Arquivos', 'As pastas do próprio Cais não mudam de lugar.'); return []; }
  if (l.some((p) => dentro(dir, p))) { aviso('Arquivos', 'Não dá para colocar uma pasta dentro dela mesma.'); return []; }
  for (const p of l) if (parent(p) !== dir && await vfs.exists(join(dir, baseName(p)))) iguais.push(p);
  const modo = iguais.length ? await sys.dialogo({
    titulo: iguais.length === 1 ? `Já existe um item chamado “${baseName(iguais[0])}” neste local. Deseja substituí-lo pelo que você está ${copiar ? 'copiando' : 'movendo'}?` : `Já existem ${iguais.length} itens com os mesmos nomes neste local. Deseja substituí-los?`,
    texto: 'O item substituído vai para a Lixeira.', icone: appIcon('arquivos'), botoes: [{ label: 'Manter Ambos', valor: 'ambos' }, { label: 'Parar', valor: null }, { label: 'Substituir', valor: 'troca', padrao: true }] }) : 'ambos';
  if (!modo) return [];
  for (const p of l) {
    let dest = join(dir, baseName(p));
    try {
      if (parent(p) === dir) dest = await nomeDeCopia(p);
      else if (iguais.includes(p) && modo === 'troca') await paraLixeira([dest], true);
      else if (await vfs.exists(dest)) dest = await vfs.uniqueName(dir, baseName(p));
      await (copiar ? copiarNo : mudarCaminho)(p, dest);
      foi.push([p, dest]);
    } catch (e) { aviso('Arquivos', e.message); }
  }
  if (foi.length) registrar(copiar ? 'Copiar' : 'Mover', async () => { if (copiar) return apagar(foi.map(([, d]) => d)); for (const [p, d] of foi) await mudarCaminho(d, await vfs.uniqueName(parent(p), baseName(p))); return undefined; });
  return foi.map(([, d]) => d);
}
async function duplicar(caminhos) {
  const novos = [];
  for (const p of semNetos(caminhos).filter((x) => !fixo(x))) novos.push(await copiarNo(p, await nomeDeCopia(p)));
  if (novos.length) registrar('Duplicar', () => apagar(novos));
  return novos;
}
async function renomearPara(p, texto) {
  let nome = texto.replace(/\s+/g, ' ').trim(), extra = {};
  if (!nome || nome === baseName(p)) return p;
  if (nome.includes('/') || nome.startsWith('.')) { aviso('Renomear', 'O nome não pode ter barra (/) nem começar com ponto.'); return p; }
  const n = await vfs.get(p), a = ext(p), b = ext(`/${nome}`);
  if (!n) return p;
  if (n.type === 'file' && a && a !== b) {
    const r = await sys.dialogo({ titulo: b ? `Tem certeza de que deseja alterar a extensão de “.${a}” para “.${b}”?` : `Tem certeza de que deseja remover a extensão “.${a}”?`, texto: 'Com essa alteração, o documento pode passar a abrir em outro aplicativo.', icone: appIcon('arquivos'), botoes: [{ label: b ? `Usar .${b}` : 'Remover', valor: 'novo' }, { label: `Manter .${a}`, valor: 'velho', padrao: true }] });
    if (!r) return p;
    if (r === 'velho') nome = `${b ? nome.slice(0, -b.length - 1) : nome}.${a}`; else extra = { mime: guessMime(nome) };
  }
  try {
    const d = await mudarCaminho(p, join(parent(p), nome), extra);
    if (d !== p) registrar('Renomear', () => mudarCaminho(d, p, { mime: n.mime }));
    return d;
  } catch (e) { aviso('Renomear', e.message); return p; }
}
async function etiquetar(caminhos, tag, ligar) {
  for (const p of caminhos) { const n = await vfs.get(p); if (n) await vfs.put({ ...n, tags: [...(n.tags || []).filter((t) => t !== tag), ...(ligar ? [tag] : [])] }); }
  new Set(caminhos.map(parent)).forEach((d) => vfs.emit('change', d));
}

// ------------------------------------------------------------------ .zip
const progresso = (v) => sys.dockProgresso?.('arquivos', v);
const fuso = (t, sinal) => new Date(+t + sinal * new Date(t).getTimezoneOffset() * 60000); // o ZIP guarda a hora local, e o JSZip escreve em UTC
async function comprimir(caminhos) {
  const l = semNetos(caminhos), todos = await vfs.all(), z = new (await lib('zip'))(), dir = dentro(l[0], LIXO) ? DIRS.docs : parent(l[0]);
  for (const p of l) for (const n of todos.filter((x) => dentro(x.path, p))) { const rel = n.path.slice(parent(p) === '/' ? 1 : parent(p).length + 1), date = fuso(n.mtime, -1); if (n.type === 'dir') z.file(`${rel}/`, null, { dir: true, date }); else z.file(rel, n.blob, { date }); }
  try {
    const blob = await z.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE' }, (m) => progresso(m.percent / 100));
    const novo = await vfs.writeFile(await vfs.uniqueName(dir, l.length === 1 ? `${baseName(l[0])}.zip` : 'Arquivo Comprimido.zip'), blob);
    registrar('Comprimir', () => apagar([novo]));
    return novo;
  } catch (e) { aviso('Comprimir', `Não foi possível criar o .zip: ${e.message}`); return null; } finally { progresso(null); }
}
/** Expande um .zip na mesma pasta: um item só sai solto; vários saem dentro de uma pasta com o nome do arquivo. */
async function expandir(p) {
  const n = await vfs.get(p), dir = dentro(p, LIXO) ? DIRS.downloads : parent(p);
  let z;
  try { z = await (await lib('zip')).loadAsync(n.blob); } catch (e) { aviso('Não foi possível expandir', /encrypt/i.test(e.message) ? `“${baseName(p)}” tem senha.` : `“${baseName(p)}” não é um .zip válido.`); return null; }
  const itens = Object.values(z.files).map((f) => ({ f, partes: f.name.normalize('NFC').split(/[\\/]/).filter((s) => s && s !== '.' && s !== '..') })).filter((x) => x.partes.length && x.partes[0] !== '__MACOSX' && ultimo(x.partes) !== '.DS_Store');
  if (!itens.length) { aviso('Expandir', `“${baseName(p)}” está vazio.`); return null; }
  const u = await vfs.usage(), peso = itens.reduce((a, x) => a + (x.f._data?.uncompressedSize || 0), 0);
  if (peso > 4e9 || (u.quota && peso > u.quota - (u.total || 0))) { aviso('Não foi possível expandir', `O conteúdo ocupa ${fmtBytes(peso)} e não cabe no espaço disponível.`); return null; }
  const raizes = new Set(itens.map((x) => x.partes[0])), um = raizes.size === 1, novo = await vfs.uniqueName(dir, um ? [...raizes][0] : baseName(p).replace(/\.zip$/i, '')), pastas = new Set();
  const pasta = async (d) => { if (d === dir || pastas.has(d)) return; await pasta(parent(d)); pastas.add(d); await vfs.put({ path: d, type: 'dir', mtime: Date.now() }); };
  try {
    for (const [i, { f, partes }] of itens.entries()) {
      const dest = join(novo, (um ? partes.slice(1) : partes).join('/'));
      if (f.dir) { await pasta(dest); continue; }
      await pasta(parent(dest));
      const mime = guessMime(dest), blob = new Blob([await f.async('arraybuffer')], { type: mime }), t = +fuso(f.date, 1);
      await vfs.put({ path: dest, type: 'file', mime, size: blob.size, mtime: t > 3e11 ? t : Date.now(), blob });
      progresso(i / itens.length);
    }
    registrar('Expandir', () => apagar([novo]));
  } catch (e) { await apagar([novo]); aviso('Não foi possível expandir', /encrypt/i.test(e.message) ? `“${baseName(p)}” tem senha.` : e.message); return null; } finally { progresso(null); vfs.emit('change', dir); }
  return novo;
}

// ------------------------------------------------------------------ arquivos que vêm do computador
/** Lê o que foi solto, inclusive pastas: Promise de [{ rel: 'pasta/a.txt', f }] ou { rel, pasta: true }. Começa durante o evento. */
function soltos(dt) {
  const ent = [...(dt.items || [])].map((i) => i.webkitGetAsEntry?.()).filter(Boolean), fs = [...dt.files];
  if (!ent.some((e) => e.isDirectory)) return Promise.resolve(fs.map((f) => ({ rel: f.name, f })));
  const ler = async (e, pre = '') => {
    if (e.isFile) return [{ rel: pre + e.name, f: await new Promise((ok, no) => e.file(ok, no)) }];
    const r = e.createReader(), l = [];
    for (;;) { const b = await new Promise((ok, no) => r.readEntries(ok, no)); if (!b.length) break; l.push(...b); }
    return [{ rel: pre + e.name, pasta: true }, ...(await Promise.all(l.map((x) => ler(x, `${pre}${e.name}/`)))).flat()];
  };
  return Promise.all(ent.map((e) => ler(e))).then((l) => l.flat().filter((x) => !/(^|\/)\.DS_Store$/.test(x.rel)));
}
async function importar(dir, lista) {
  const raizes = new Map(), novos = [];
  for (const [i, x] of lista.entries()) {
    const [topo, ...resto] = x.rel.normalize('NFC').split('/');
    if ((!resto.length && !x.pasta) || !raizes.has(topo)) { raizes.set(topo, await vfs.uniqueName(dir, topo)); novos.push(raizes.get(topo)); }
    const dest = [raizes.get(topo), ...resto].join('/');
    if (x.pasta) await vfs.put({ path: dest, type: 'dir', mtime: Date.now() }); else await vfs.writeFile(dest, x.f, x.f.type);
    if (lista.length > 3) progresso(i / lista.length);
  }
  progresso(null);
  vfs.emit('change', dir);
  return novos;
}

// ================================================================= arrastar: alvos e realce (valem para o mouse, o controle pelo celular e o dedo)
let realcado = null, mola = 0;
/** Onde cairia o que está sendo arrastado, dentro de uma janela do Arquivos: { el, p }. */
function alvoDe(t) {
  const fx = t?.closest?.('.fx');
  if (!fx) return null;
  const marcado = t.closest('[data-alvo]'), pasta = t.closest('.fx-it[data-dir]'), col = t.closest('.fx-col[data-col]');
  if (marcado) return { el: marcado, p: marcado.dataset.alvo, fx };
  if (t.closest('.fx-lado')) return { el: t.closest('.fx-lado'), p: 'lado', fx };
  if (pasta && !arrasto?.caminhos.includes(pasta.dataset.path)) return { el: pasta, p: pasta.dataset.path, fx };
  return { el: col || fx.querySelector('.fx-main'), p: col ? col.dataset.col : fx._cwd(), fx };
}
function realcar(a) {
  const el = a?.el || null;
  if (el === realcado) return;
  clearTimeout(mola);
  realcado?.classList.remove('alvo');
  realcado = el;
  el?.classList.add('alvo');
  // Pasta com mola: parar sobre ela por um instante abre a pasta.
  if (a?.fx && a.p && a.p !== 'lado' && !el.matches('.fx-main, .fx-col')) mola = setTimeout(() => a.fx._ir(a.p), 1000);
}
const alvoGeral = (t) => { const d = t?.closest?.('.dock-item, .desk-icon[data-dir]'); return d ? { el: d } : alvoDe(t); };
/** Entrega itens do Cais ao que está sob o ponteiro: Dock, janela do Arquivos, Mesa ou outro app. */
async function soltarEm(t, { clientX, clientY, altKey }, caminhos) {
  const dock = t?.closest?.('.dock-item'), a = dock ? null : alvoDe(t), livres = caminhos.filter((p) => !fixo(p));
  if (dock) return sys.soltarNoDock(dock, livres);
  if (a) return a.fx._receber(a.p, caminhos, altKey || document.getElementById('os').classList.contains('alt-down'));
  if (!t || t.closest('#menubar')) return undefined;
  for (const p of livres) {
    const n = await vfs.get(p), dt = new DataTransfer();
    dt.setData('text/x-cais-path', p);
    if (n?.blob) dt.items.add(new File([n.blob], baseName(p), { type: n.mime }));
    t.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt, clientX, clientY }));
    await pausa(70);
  }
  return undefined;
}
document.addEventListener('dragover', (e) => { if (arrasto && !e.target.closest?.('.fx')) realcar(alvoGeral(e.target)); }, true);
document.addEventListener('drop', (e) => {
  if (!e.isTrusted || !arrasto || e.target.closest?.('.fx')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  document.getElementById('os').classList.remove('drop-target');
  const { caminhos } = arrasto;
  arrasto = null; realcar(null);
  soltarEm(e.target, e, caminhos);
}, true);
document.addEventListener('dragend', () => { arrasto = null; realcar(null); }, true);

// ================================================================= nomes e etiquetas na tela
const lousa = document.createElement('canvas').getContext('2d');
/** Nome em até duas linhas; se não couber, corta o meio da segunda, como no Finder. `folga` é o espaço das etiquetas. */
function encurtar(nome, larg, folga = 0) {
  lousa.font = '12px -apple-system, BlinkMacSystemFont, "Helvetica Neue", Arial';
  const cabe = (t, w = larg) => lousa.measureText(t).width <= w, letras = (t, w, fim = '') => { let n = t.length; while (n > 1 && !cabe(t.slice(0, n) + fim, w)) n--; return n; };
  if (cabe(nome, larg - folga)) return nome;
  const max = letras(nome, larg - folga), quebra = Math.max(nome.lastIndexOf(' ', max), ...['-', '–', '_'].map((c) => nome.lastIndexOf(c, max - 1) + 1)), corte = quebra > max * 0.4 ? quebra : max;
  const resto = nome.slice(corte).trimStart(), fim = `…${resto.slice(-7)}`;
  return `${nome.slice(0, corte).trimEnd()}\n${cabe(resto) ? resto : resto.slice(0, letras(resto.slice(0, -7), larg, fim)).trimEnd() + fim}`;
}
const curto = (t) => (t.length > 36 ? `${t.slice(0, 20).trimEnd()}…${t.slice(-12)}` : t);
/** Nome numa linha só: o começo encolhe e o fim (com a extensão) fica sempre à vista. */
const nomeEl = (t) => { const c = t.length > 16 ? t.length - 9 : t.length; return h('span.fx-nome', h('span', t.slice(0, c)), c < t.length ? h('i', t.slice(c)) : null); };
const tagsEl = (n) => (n.tags?.length ? h('span.fx-tags', n.tags.slice(-3).map((t) => h('i', { style: { '--t': TAGS[t]?.[1] || '#888' } }))) : null);
/** Bolinhas para ligar e desligar etiquetas de um ou mais itens. */
function linhaTags(nos, depois) {
  const el = h('div.fx-bolas', { 'data-fixo': '' });
  const pintar = () => el.replaceChildren(...Object.entries(TAGS).map(([t, [nome, cor]]) => {
    const on = nos.length && nos.every((n) => n.tags?.includes(t)), b = h(`button${on ? '.on' : ''}`, { title: on ? `Remover “${nome}”` : `Etiqueta “${nome}”`, 'aria-label': nome, style: { '--t': cor } });
    b.onclick = async (e) => { e.stopPropagation(); nos.forEach((n) => { n.tags = [...(n.tags || []).filter((x) => x !== t), ...(on ? [] : [t])]; }); pintar(); await etiquetar(nos.map((n) => n.path), t, !on); depois?.(); };
    return b;
  }));
  pintar();
  return el;
}
const VAGA = '⁣';
/** Mostra um menu; o item { header: VAGA } vira a linha de bolinhas das etiquetas. */
function menuComTags(itens, nos, x, y, op) {
  const m = sys.showMenu(itens, x, y, op), vaga = [...m.querySelectorAll('.menu-header')].find((el) => el.textContent === VAGA);
  vaga?.replaceWith(linhaTags(nos, () => sys.closeMenu()));
  const r = m.getBoundingClientRect();
  if (r.bottom > innerHeight - 4) m.style.top = `${Math.max(4, innerHeight - r.height - 4)}px`;
  if (r.right > innerWidth - 4) m.style.left = `${Math.max(4, innerWidth - r.width - 4)}px`;
  return m;
}
const fatos = (pares) => h('dl.fx-fatos', pares.filter(Boolean).flatMap(([a, b]) => [h('dt', a), h('dd', b)]));
const semNome = (t) => h('p.fx-nada', t);

/** Preenche a coluna (ou painel) de prévia com um ou mais itens. */
async function detalhar(cx, nos) {
  const meu = cx._v = (cx._v || 0) + 1;
  if (nos.length !== 1) {
    cx._limpar?.(); cx._limpar = null; cx._de = null;
    if (!nos.length) return cx.replaceChildren(semNome('Nenhum item selecionado'));
    const tam = nos.reduce((a, n) => a + (n.size || 0), 0);
    return cx.replaceChildren(h('div.fx-det-topo.varios', nos.slice(0, 3).reverse().map((n) => arte(n, 320))), h('div.fx-det-dados', h('b.fx-det-nome', plural(nos.length, 'item', 'itens')), h('p.fx-det-sub', tam ? fmtBytes(tam) : ''), h('h5', 'Etiquetas'), linhaTags(nos)));
  }
  const [n] = nos, marca = `${n.path}|${n.mtime}|${(n.tags || []).join()}`;
  if (cx._de === marca && cx.isConnected) return undefined;
  const [r, peso] = [await previa(n, { mini: true }), n.type === 'dir' ? await pesoDa(n.path) : null];
  const extra = peso ? [['Conteúdo', plural(peso.itens, 'item', 'itens')]] : r.nat ? [['Dimensões', r.nat.map((x) => x.toLocaleString('pt-BR')).join(' × ')]] : await medidas(n);
  if (cx._v !== meu) return r.limpar?.();
  cx._limpar?.(); cx._limpar = r.limpar; cx._de = marca;
  const dados = h('div.fx-det-dados', h('b.fx-det-nome', displayName(n.path)), h('p.fx-det-sub', `${tipoDe(n)} – ${fmtBytes(peso ? peso.tamanho : n.size)}`),
    h('h5', 'Informações'), fatos([['Criado', quando(n.criado || n.mtime)], ['Modificado', quando(n.mtime)], ...extra]), h('h5', 'Etiquetas'), linhaTags([n]), n.nota ? [h('h5', 'Comentários'), h('p.fx-det-nota', n.nota)] : null);
  return cx.replaceChildren(h('div.fx-det-topo', r.el), dados);
}

// ================================================================= janela
const periodo = (t) => { const d = Math.floor((new Date().setHours(24, 0, 0, 0) - t) / 864e5); return d < 1 ? 'Hoje' : d < 2 ? 'Ontem' : d < 8 ? '7 Dias Anteriores' : d < 31 ? '30 Dias Anteriores' : new Date(t).getFullYear() === new Date().getFullYear() ? (() => { const m = new Date(t).toLocaleDateString('pt-BR', { month: 'long' }); return m[0].toUpperCase() + m.slice(1); })() : String(new Date(t).getFullYear()); };
const faixaTam = (n) => (n.type === 'dir' ? 'Pastas' : n.size >= 1e8 ? 'Mais de 100 MB' : n.size >= 1e7 ? 'De 10 a 100 MB' : n.size >= 1e6 ? 'De 1 a 10 MB' : n.size >= 1e4 ? 'De 10 KB a 1 MB' : 'Até 10 KB');
const porNome = (a, b) => baseName(a.path).localeCompare(baseName(b.path), 'pt-BR', { numeric: true, sensitivity: 'base' });
const ordemTag = (n) => Object.keys(TAGS).indexOf(ultimo(n.tags || [])) + 1 || 99;
const COMPARA = { nome: (a, b) => (a.type === b.type ? porNome(a, b) : a.type === 'dir' ? -1 : 1), data: (a, b) => b.mtime - a.mtime, tamanho: (a, b) => (b.size || 0) - (a.size || 0) || porNome(a, b), tipo: (a, b) => tipoDe(a).localeCompare(tipoDe(b), 'pt-BR') || porNome(a, b), tags: (a, b) => ordemTag(a) - ordemTag(b) || porNome(a, b) };

function launch({ path = DIRS.docs, selecionar: mostrar } = {}) {
  let cwd = path, hist = [path], hi = 0, sel = new Set(), ancora = null, foco = null, itens = [], nos = new Map();
  let busca = '', filtro = '', escopo = 'pasta', buscaAberta = false, base = virtual(path) ? null : path, editando = null, pedido = 0, pendente = false, modoSel = false, focadaEm = 0, tNome = 0, tDet = 0, tRol = 0;
  let V = prefDe(path, { ...PADRAO, ...prefs()['*'] });
  const abertas = new Set();

  // ---------------------------------------------------------------- barra de ferramentas e estrutura
  const tb = (html, titulo, fn, cls = '') => { const b = h(`button.tb-btn${cls}`, { html, title: titulo, 'aria-label': titulo }); b.addEventListener('click', () => fn(b)); return b; };
  const emMenu = (b, l, op = {}) => { const r = b.getBoundingClientRect(); return menuComTags(l, nosSel(), op.align === 'right' ? r.right : r.left, r.bottom + 4, { owner: b, ...op }); };
  const ladoB = tb(glyph('sidebar'), 'Barra Lateral', () => raiz.classList.toggle('lado-on'), '.fx-ladob');
  const voltar = tb(glyph('back'), 'Voltar', () => historico(-1)), avancar = tb(glyph('forward'), 'Avançar', () => historico(1));
  const titulo = h('span.title');
  const verBs = VISOES.map(([id, nome, ic]) => tb(ic, `Como ${nome}`, () => mudar({ ver: id })));
  const verB = tb('', 'Visualização', (b) => emMenu(b, [...menuVisao(), { sep: true }, ...menuOrdem()]), '.fx-verb');
  const grupoB = tb(ICO.grupo, 'Agrupar e Ordenar', (b) => emMenu(b, menuOrdem()), '.fx-some1');
  const envB = tb(glyph('share'), 'Compartilhar', () => enviar(nosSel()), '.fx-some2'), tagB = tb(ICO.tag, 'Editar Etiquetas', (b) => emMenu(b, [{ header: nosSel().length === 1 ? `Etiquetas de “${baseName(nosSel()[0].path)}”` : `Etiquetas de ${nosSel().length} itens` }, { header: VAGA }]), '.fx-some2');
  const maisB = tb(ICO.mais, 'Ações', (b) => emMenu(b, sel.size ? [...menuItem(), { sep: true }, ...menuToque()] : [...menuVazio(), { sep: true }, ...menuToque()], { align: 'right' }));
  const campo = h('input.field', { type: 'search', placeholder: 'Buscar', spellcheck: false, 'aria-label': 'Buscar' }), buscaB = tb(glyph('search'), 'Buscar', () => abrirBusca(), '.fx-lupa');
  const barra = h('div.fx-barra', ladoB, h('div.fx-nav', voltar, avancar), titulo, h('div.fx-folga'), h('div.fx-vers', verBs), verB, grupoB, envB, tagB, maisB, buscaB, h('label.fx-busca', { html: glyph('search') }, campo));

  const lateral = h('div.sidebar.fx-lado'), criterios = h('div.fx-crit', { hidden: true }), main = h('div.fx-main'), painel = h('div.fx-painel.fx-det', { hidden: true }), trilha = h('div.fx-trilha'), texto = h('span'), tamanho = h('input.fx-tam', { type: 'range', min: 32, max: 192, step: 4, 'aria-label': 'Tamanho dos ícones' }), pe = h('div.fx-pe', h('i'), texto, h('div', tamanho));
  const divisor = h('div.fx-divisor'), raiz = h('div.fx', lateral, divisor, h('div.fx-direita', criterios, h('div.fx-meio', main, painel), trilha, pe));
  const win = wm.open({ app: APP, title: rotulo(path), width: 940, height: 580, tall: true, toolbar: barra, content: raiz, noScroll: true, minWidth: 320, minHeight: 240 });
  win.titleEl.remove();

  // ---------------------------------------------------------------- estado
  const naLixeira = () => dentro(cwd, LIXO), buscando = () => !!(busca || filtro), elDe = (p) => [...main.querySelectorAll('.fx-it')].find((x) => x.dataset.path === p);
  const nosSel = () => [...sel].map((p) => nos.get(p)).filter(Boolean), visiveis = () => [...main.querySelectorAll('.fx-it')].map((x) => x.dataset.path);
  const destino = () => (virtual(cwd) || naLixeira() ? DIRS.docs : cwd);
  const mudar = (m) => {
    V = { ...V, ...m };
    const p = prefs(); delete p[cwd];
    const l = Object.entries(p).filter(([k]) => k !== '*').slice(-199);
    appData.set('arquivosVer', { ...Object.fromEntries(l), [cwd]: V, '*': { ver: V.ver, tam: V.tam } });
    if (m.ver === 'colunas') base = null;
    render();
  };
  const go = async (p, { push = true, escolher, emColunas = false } = {}) => {
    if (!virtual(p) && !(await vfs.get(p))) { aviso('Arquivos', `“${baseName(p)}” não existe mais.`); p = DIRS.docs; }
    confirmarNome();
    cwd = p; busca = filtro = campo.value = ''; buscaAberta = false; raiz.classList.remove('lado-on');
    sel = new Set([escolher].flat().filter(Boolean)); ancora = foco = ultimo([...sel]) || null;
    if (!emColunas) { base = virtual(p) ? null : p; V = prefDe(p, V); abertas.clear(); }
    if (push && p !== hist[hi]) { hist = [...hist.slice(0, hi + 1), p]; hi = hist.length - 1; }
    await render();
    if (foco) elDe(foco)?.scrollIntoView({ block: 'nearest' }); else if (!emColunas) main.scrollTop = 0;
  };
  const historico = (d) => { if (hist[hi + d]) { hi += d; go(hist[hi], { push: false }); } };
  const subir = () => { if (!virtual(cwd) && cwd !== '/' && cwd !== LIXO) go(parent(cwd), { escolher: cwd }); };
  const abrirItens = (l) => {
    clearTimeout(tNome);
    if (naLixeira() && l.some((n) => n.type !== 'dir')) return aviso('Lixeira', 'Para abrir este item, primeiro devolva-o ao lugar de onde saiu.');
    if (l.length === 1 && l[0].type === 'dir') return go(l[0].path);
    return l.slice(0, 12).forEach((n) => (n.type === 'dir' ? launch({ path: n.path }) : openPath(n.path)));
  };

  // ---------------------------------------------------------------- conteúdo
  const procurar = async () => {
    const raizBusca = escopo === 'pasta' && !virtual(cwd) ? cwd : '/', k = chave(busca).trim();
    const l = (await vfs.all()).filter((n) => dentro(n.path, raizBusca) && n.path !== raizBusca && (naLixeira() || !dentro(n.path, LIXO)) && (!filtro || grupoDe(n) === filtro));
    if (!k) return l.slice(0, 600);
    const pelo = l.filter((n) => chave(baseName(n.path)).includes(k)), resto = l.filter((n) => !pelo.includes(n) && kindOf(n) === 'text' && n.size < 3e5).slice(0, 400);
    return [...pelo, ...(await Promise.all(resto.map(async (n) => (chave(await n.blob.text()).includes(k) ? n : null)))).filter(Boolean)].slice(0, 600);
  };
  const ordenar = (l) => { const o = [...l].sort(COMPARA[V.por] || porNome); return V.inv ? o.reverse() : o; };
  const listar = async (d) => ordenar((await vfs.list(d)).filter((n) => !baseName(n.path).startsWith('.')));
  const carregar = async () => {
    if (buscando()) return ordenar(await procurar());
    if (cwd === 'recentes') return ordenar((await vfs.all()).filter((n) => n.type === 'file' && !dentro(n.path, LIXO)).sort((a, b) => b.mtime - a.mtime).slice(0, 60));
    if (virtual(cwd)) return ordenar((await vfs.all()).filter((n) => n.tags?.includes(cwd.slice(4)) && !dentro(n.path, LIXO)));
    return listar(cwd);
  };
  const agrupar = (l) => {
    const f = { tipo: grupoDe, data: (n) => periodo(n.mtime), tamanho: faixaTam, tags: (n) => TAGS[ultimo(n.tags || [])]?.[0] || 'Sem Etiqueta' }[V.grupo];
    if (!f) return [{ l }];
    const g = new Map();
    for (const n of l) { const t = f(n); if (!g.has(t)) g.set(t, []); g.get(t).push(n); }
    const r = [...g].map(([t, x]) => ({ t, l: x })), primeira = { tipo: (a, b) => GRUPOS.indexOf(a.t) - GRUPOS.indexOf(b.t), data: (a, b) => Math.max(...b.l.map((n) => n.mtime)) - Math.max(...a.l.map((n) => n.mtime)), tamanho: (a, b) => (b.l[0].size || 0) - (a.l[0].size || 0), tags: (a, b) => ordemTag(a.l[0]) - ordemTag(b.l[0]) };
    return r.sort(primeira[V.grupo]);
  };
  const caixa = (n, cls, ...k) => { nos.set(n.path, n); return h(`div.fx-it${cls}`, { 'data-path': n.path, 'data-dir': n.type === 'dir' ? '' : null, draggable: !isTouch }, ...k); };
  const infoDe = (n) => { const s = h('small', n.type === 'dir' ? '' : fmtBytes(n.size)); if (n.type === 'dir') vfs.list(n.path).then((l) => { s.textContent = plural(l.length, 'item', 'itens'); }); return s; };
  const itemIcone = (n) => { const el = caixa(n, '.fx-qd', h('div.fx-fig', arte(n, V.tam > 100 ? 512 : 256)), h('div.fx-rot', h('span', tagsEl(n), encurtar(displayName(n.path), Math.max(84, V.tam + 36) - 12, n.tags?.length ? 10 + n.tags.slice(-3).length * 6 : 0))), V.info ? infoDe(n) : null); el.title = baseName(n.path); return el; };
  const linhaLista = (n, nivel = 0) => {
    const seta = n.type === 'dir' && !buscando() ? h(`button.fx-seta${abertas.has(n.path) ? '.on' : ''}`, { html: glyph('forward'), 'aria-label': 'Mostrar o conteúdo', tabindex: -1 }) : h('i.fx-seta');
    if (n.type === 'dir') seta.addEventListener('click', (e) => { e.stopPropagation(); expandirLinha(n.path); });
    return caixa(n, '.fx-li', h('div.fx-c1', { style: { paddingLeft: `${nivel * 18}px` } }, seta, arte(n, 256), nomeEl(displayName(n.path)), tagsEl(n)), h('span.fx-c2', quando(n.mtime)), h('span.fx-c3', n.type === 'dir' ? '--' : fmtBytes(n.size)), h('span.fx-c4', tipoDe(n)));
  };
  const ramos = async (l, nivel = 0) => { const out = []; for (const n of l) { out.push(linhaLista(n, nivel)); if (abertas.has(n.path) && n.type === 'dir' && !buscando()) out.push(...await ramos(await listar(n.path), nivel + 1)); } return out; };
  const expandirLinha = (p, on = !abertas.has(p)) => { on ? abertas.add(p) : abertas.delete(p); return render(); };
  const cabecalho = () => h('div.fx-cab', [['nome', 'Nome', '1'], ['data', 'Data de Modificação', '2'], ['tamanho', 'Tamanho', '3'], ['tipo', 'Tipo', '4']].map(([por, nome, c], i) => {
    const b = h(`button.fx-c${c}${V.por === por ? '.on' : ''}`, nome, V.por === por ? h('i', { html: glyph('up') }) : null);
    // Nome e tipo começam de A a Z; data e tamanho, do maior para o menor (a seta mostra isso).
    if (V.por === por && (por === 'data' || por === 'tamanho') !== V.inv) b.classList.add('desce');
    b.addEventListener('click', () => mudar(V.por === por ? { inv: !V.inv } : { por, inv: false }));
    if (!i) return b;
    const alca = h('u');
    alca.addEventListener('click', (e) => e.stopPropagation());
    alca.addEventListener('pointerdown', (e) => { e.stopPropagation(); const sx = e.clientX, w = opc.col[i - 1]; wm.track(e, (ev) => { opc.col[i - 1] = clamp(w + sx - ev.clientX, 60, 320); larguras(); }, () => salvarOpc({})); });
    b.append(alca);
    return b;
  }));
  const larguras = () => { opc.col.forEach((w, i) => raiz.style.setProperty(`--c${i + 2}`, `${w}px`)); raiz.style.setProperty('--lado', `${opc.lado}px`); };
  /** Pastas de cada coluna, da primeira até a atual. */
  const cadeia = () => {
    if (virtual(cwd) || buscando()) return [cwd];
    if (!base || !dentro(cwd, base)) base = cwd === '/' ? '/' : dentro(cwd, LIXO) ? LIXO : `/${cwd.split('/')[1]}`;
    const l = [cwd];
    while (l[0] !== base && l[0] !== '/') l.unshift(parent(l[0]));
    return l;
  };
  const colunas = async (l) => {
    const dirs = cadeia(), rol = new Map([...main.querySelectorAll('.fx-col')].map((c) => [c.dataset.col, c.scrollTop])), x = main.scrollLeft;
    const cols = [];
    for (const [i, d] of dirs.entries()) {
      const dentroDela = i === dirs.length - 1 ? l : await listar(d);
      cols.push(h('div.fx-col', { 'data-col': d }, dentroDela.map((n) => { const it = caixa(n, '.fx-cl', arte(n, 256), nomeEl(displayName(n.path)), tagsEl(n), n.type === 'dir' ? h('i.fx-vai', { html: glyph('forward') }) : null); if (n.path === dirs[i + 1]) it.classList.add('via'); return it; })));
    }
    return () => {
      const n = nosSel();
      main.replaceChildren(...cols, n.length && n.some((y) => y.type !== 'dir') ? h('div.fx-col.fx-colprev.fx-det') : h('div.fx-col.fx-colvazia'));
      main.querySelectorAll('.fx-col').forEach((c) => { c.scrollTop = rol.get(c.dataset.col) || 0; });
      main.scrollLeft = x;
      const prev = main.querySelector('.fx-colprev');
      if (prev) detalhar(prev, n);
      // Espera um instante antes de rolar: assim o segundo clique de um clique duplo ainda cai no mesmo item.
      clearTimeout(tRol);
      tRol = setTimeout(() => main.scrollTo({ left: main.scrollWidth, behavior: 'smooth' }), 340);
      main.querySelectorAll('.via').forEach((v) => { if (!rol.has(v.parentElement.dataset.col)) v.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    };
  };
  const galeria = (l) => {
    if (l.length && !l.some((n) => sel.has(n.path))) { sel = new Set([l[0].path]); ancora = foco = l[0].path; }
    const fita = h('div.fx-fita', l.map((n) => { const it = caixa(n, '.fx-gi', arte(n, 256)); it.title = baseName(n.path); return it; }));
    fita.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) fita.scrollLeft += e.deltaY; }, { passive: true });
    return () => { const palco = main.querySelector('.fx-palco') || h('div.fx-palco'), x = main.querySelector('.fx-fita')?.scrollLeft || 0; main.replaceChildren(palco, fita); fita.scrollLeft = x; };
  };
  /** Prévia grande da galeria. */
  const grande = async () => {
    const palco = main.querySelector('.fx-palco'), [n] = nosSel().slice(-1), meu = palco && (palco._v = (palco._v || 0) + 1), marca = n && `${n.path}|${n.mtime}`;
    if (!palco || palco._de === marca) return;
    const r = n ? await previa(n) : null;
    if (palco._v !== meu) return r?.limpar?.();
    palco._limpar?.(); palco._limpar = r?.limpar; palco._de = marca;
    palco.replaceChildren(...(r ? [r.el] : []));
    elDe(n?.path)?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  };
  const semItens = () => {
    const lixo = cwd === LIXO, frase = lixo ? 'A Lixeira está vazia' : buscando() ? 'Nenhum resultado' : virtual(cwd) ? 'Nenhum item' : 'Esta pasta está vazia', pode = !lixo && !buscando() && !virtual(cwd) && !naLixeira();
    return h('div.empty-state', { html: lixo ? glyph('trash') : buscando() ? glyph('search') : ICO.pasta }, h('b', frase), pode ? h('span', 'Importe arquivos do seu aparelho ou arraste-os para cá.') : null, pode ? h('button.btn.primary', { onclick: () => escolherArquivos(), style: { marginTop: '8px' } }, 'Importar…') : null);
  };
  const render = async () => {
    if (editando) { pendente = true; return; }
    const meu = ++pedido, l = await carregar();
    if (meu !== pedido || editando || !janelas.has(eu)) return;
    const antes = nos, topo = main.scrollTop, mesma = main._cwd === cwd && main._ver === V.ver;
    nos = new Map();
    let aplicar;
    if (V.ver === 'colunas' && (l.length || cadeia().length > 1)) aplicar = await colunas(l);
    else if (!l.length) aplicar = () => main.replaceChildren(semItens());
    else if (V.ver === 'galeria') aplicar = galeria(l);
    else {
      const blocos = [];
      for (const g of agrupar(l)) blocos.push(h(`div.fx-gr${g.t ? '.com' : ''}`, g.t ? h('h4', g.t) : null, V.ver === 'lista' ? await ramos(g.l) : h('div.fx-grade', g.l.map(itemIcone))));
      aplicar = () => main.replaceChildren(...(V.ver === 'lista' ? [cabecalho()] : []), ...blocos);
    }
    if (meu !== pedido || editando) { nos = antes; return; }
    itens = l;
    sel = new Set([...sel].filter((p) => nos.has(p)));
    main.className = `fx-main v-${l.length || V.ver === 'colunas' ? V.ver : 'vazio'}`;
    main.style.setProperty('--ic', `${V.tam}px`);
    if (main._cwd !== cwd || main._ver !== V.ver) { const p = main.querySelector('.fx-palco'); p?._limpar?.(); }
    aplicar();
    main._cwd = cwd; main._ver = V.ver;
    if (mesma) main.scrollTop = topo;
    cabeca(); lado(); pintar();
  };
  const cabeca = () => {
    const nome = rotulo(cwd);
    titulo.textContent = buscando() ? `Buscando em ${escopo === 'pasta' && !virtual(cwd) ? `“${nome}”` : 'todo o Cais'}` : nome;
    if (win.title !== nome) win.setTitle(nome);
    voltar.disabled = !hist[hi - 1]; avancar.disabled = !hist[hi + 1];
    VISOES.forEach(([id, , ic], i) => { verBs[i].classList.toggle('on', V.ver === id); if (V.ver === id) verB.innerHTML = ic; });
    tamanho.value = V.tam; tamanho.style.visibility = V.ver === 'icones' && itens.length ? '' : 'hidden';
    const ver = buscaAberta || buscando(), lixo = cwd === LIXO && !ver;
    criterios.hidden = !ver && !lixo;
    if (lixo) {
      const b = (t, fn, off, cls = '') => h(`button.btn${cls}`, { disabled: !!off, onclick: fn }, t);
      criterios.replaceChildren(h('b', 'Lixeira'), h('div.fx-folga'), b('Devolver', () => devolver([...sel]), !sel.size), b('Apagar…', () => apagarDeVez([...sel]), !sel.size), b('Esvaziar', () => sys.emptyTrash(), !itens.length));
    } else if (ver) {
      const op = (v, t) => { const b = h(`button${escopo === v ? '.on' : ''}`, t); b.addEventListener('click', () => { escopo = v; render(); }); return b; };
      const s = h('select.field', ['', ...GRUPOS].map((g) => h('option', { value: g, selected: g === filtro }, g || 'Qualquer tipo')));
      s.addEventListener('change', () => { filtro = s.value; render(); });
      criterios.replaceChildren(h('span', 'Buscar:'), h('div.segmented', virtual(cwd) ? null : op('pasta', `“${nome}”`), op('tudo', 'Todo o Cais')), h('div.fx-folga'), h('label', h('span', 'Tipo:'), s));
    }
  };

  // ---------------------------------------------------------------- barra lateral, caminho e status
  const lado = () => {
    const item = (p, ic, nome = rotulo(p)) => { const el = h(`div.side-item${cwd === p && !buscando() ? '.sel' : ''}`, { 'data-alvo': p, html: ic }, h('span', nome)); el.addEventListener('click', () => go(p)); return el; };
    const grupo = (nome, l) => {
      const on = !opc.fechados.includes(nome), t = h(`div.side-group.fx-sg${on ? '' : '.fechado'}`, nome, h('i', { html: glyph('forward') }));
      t.addEventListener('click', () => salvarOpc({ fechados: on ? [...opc.fechados, nome] : opc.fechados.filter((x) => x !== nome) }));
      return [t, ...(on ? l : [])];
    };
    const meus = opc.favoritos.map((p) => { const el = item(p, ICO.pasta); onContext(el, (e) => sys.showMenu([{ label: 'Abrir em Nova Janela', action: () => launch({ path: p }) }, { sep: true }, { label: 'Remover da Barra Lateral', action: () => salvarOpc({ favoritos: opc.favoritos.filter((x) => x !== p) }) }], e.clientX, e.clientY)); return el; });
    const lixeira = item(LIXO, glyph('trash'));
    onContext(lixeira, (e) => sys.showMenu([{ label: 'Abrir', action: () => go(LIXO) }, { label: 'Esvaziar Lixeira…', action: () => sys.emptyTrash() }], e.clientX, e.clientY));
    lateral.replaceChildren(...grupo('Favoritos', [...FAVORITOS.map(([p, g]) => item(p, glyph(g))), ...meus]), ...grupo('Locais', [item('/', ICO.disco), lixeira]), ...grupo('Etiquetas', Object.entries(TAGS).map(([t, [, cor]]) => item(`tag:${t}`, `<i class="fx-bola" style="--t:${cor}"></i>`))));
  };
  const rodape = () => {
    const l = nosSel(), de = l.length ? l : itens, tam = de.reduce((a, n) => a + (n.size || 0), 0), um = l.length === 1 ? l[0] : null;
    const frase = l.length ? `${l.length} de ${plural(itens.length, 'selecionado', 'selecionados')}` : plural(itens.length, 'item', 'itens');
    texto.textContent = [frase, tam ? fmtBytes(tam) : null].filter(Boolean).join(', ') + (rodape.livre && !l.length ? ` · ${rodape.livre} disponíveis` : '');
    trilha.hidden = !opc.caminho; pe.hidden = !opc.status;
    const alvo = um ? um.path : virtual(cwd) ? null : cwd, passos = [];
    if (alvo) for (let p = alvo; ; p = parent(p)) { if (p !== LIXO || alvo === LIXO || dentro(alvo, LIXO)) passos.unshift(p); if (p === '/' || p === LIXO) break; }
    trilha.replaceChildren(...(passos.length ? passos.flatMap((p, i) => {
      const n = p === um?.path ? um : { path: p, type: 'dir' }, b = h('button', { 'data-alvo': n.type === 'dir' ? p : null }, h('span', { html: icone(n) }), h('em', displayName(p)));
      b.addEventListener('click', () => { if (n.type === 'dir') go(p); else elDe(p)?.scrollIntoView({ block: 'nearest' }); });
      return i ? [h('i', { html: glyph('forward') }), b] : [b];
    }) : [h('button', h('span', { html: cwd === 'recentes' ? glyph('clock') : `<i class="fx-bola" style="--t:${TAGS[cwd.slice(4)]?.[1]}"></i>` }), h('em', rotulo(cwd)))]));
  };
  const pintar = () => {
    main.querySelectorAll('.fx-it').forEach((x) => { x.classList.toggle('sel', sel.has(x.dataset.path)); x.classList.toggle('cortado', !!area?.cortar && area.caminhos.includes(x.dataset.path)); });
    const l = nosSel(), galeriaLarga = V.ver === 'galeria' && win.w >= 720 && itens.length > 0;
    envB.disabled = !l.some((n) => n.blob); tagB.disabled = !l.length;
    if (cwd === LIXO && !criterios.hidden && !buscando()) criterios.querySelectorAll('.btn').forEach((b, i) => { b.disabled = i < 2 ? !l.length : !itens.length; });
    rodape();
    painel.hidden = !(galeriaLarga || (opc.previa && V.ver !== 'colunas' && win.w >= 560));
    main.classList.toggle('curta', main.clientWidth < 600);
    clearTimeout(tDet);
    tDet = setTimeout(() => {
      if (!painel.hidden) detalhar(painel, nosSel());
      if (V.ver === 'galeria') grande();
      if (quickLookAberto() && wm.focused === win) atualizarQuickLook([...sel], espiao);
    }, quickLookAberto() ? 0 : 50);
  };
  const escolher = (l, novoFoco = ultimo(l) || null) => { sel = new Set(l); foco = novoFoco; pintar(); };

  // ---------------------------------------------------------------- clique, toque e laço
  const mesmaLista = (p) => (V.ver === 'colunas' ? visiveis().filter((x) => parent(x) === parent(p) || virtual(cwd) || buscando()) : visiveis());
  const faixa = (p) => { const l = mesmaLista(p), a = l.indexOf(ancora), b = l.indexOf(p); return a < 0 ? [p] : l.slice(Math.min(a, b), Math.max(a, b) + 1); };
  const clicar = (p, { shiftKey = false, soma = false } = {}) => {
    if (shiftKey && ancora && V.ver !== 'icones') return abrirColuna(p, () => escolher(faixa(p), p), true);
    if (soma || shiftKey) { const l = new Set(sel); l.has(p) ? l.delete(p) : l.add(p); ancora = p; return abrirColuna(p, () => escolher([...l], p), true); }
    ancora = p;
    return abrirColuna(p, () => escolher([p]));
  };
  /** Na visualização em colunas, escolher um item também muda as colunas que aparecem depois dele. */
  const abrirColuna = (p, escolha, varios = false) => {
    if (V.ver !== 'colunas') return escolha();
    const n = nos.get(p), pasta = n?.type === 'dir' && !varios && !virtual(cwd) && !buscando();
    escolha();
    if (virtual(cwd) || buscando()) return render();
    return go(pasta ? p : parent(p), { escolher: [...sel], emColunas: true });
  };
  const nomeComCalma = (e, p) => { clearTimeout(tNome); if (e.target.closest('.fx-rot span, .fx-nome') && performance.now() - focadaEm > 400) tNome = setTimeout(() => { if (sel.size === 1 && sel.has(p) && wm.focused === win) renomear(p); }, 650); };
  let levantado = false;
  main.addEventListener('pointerdown', (e) => {
    clearTimeout(tNome);
    if (e.target.closest('.fx-edit, button, input, select, [data-fixo], .fx-cab, .fx-det, .fx-palco')) return undefined;
    confirmarNome();
    const el = e.target.closest('.fx-it');
    if (!el) return noVazio(e);
    const p = el.dataset.path, tinha = sel.has(p), dedo = e.pointerType === 'touch', soma = e.metaKey || (e.ctrlKey && !MAC) || modoSel;
    if (e.button === 2 || (MAC && e.ctrlKey && !dedo)) return tinha ? undefined : clicar(p);
    if (e.button) return undefined;
    if (dedo) {
      // Toque seleciona; toque longo mostra o menu (onContext) e, sem soltar, arrastar leva os itens.
      levantado = false;
      const sx = e.clientX, sy = e.clientY;
      let mexeu = false;
      return wm.track(e, (ev) => { if (mexeu || Math.hypot(ev.clientX - sx, ev.clientY - sy) < 10) return; mexeu = true; if (levantado) { sys.closeMenu(); arrastar(ev, null, true); } }, (ev) => { if (!mexeu && !levantado && ev.type === 'pointerup') clicar(p, { soma }); if (!mexeu) levantado = false; });
    }
    const muda = e.shiftKey || soma;
    if (muda || !tinha) clicar(p, { shiftKey: e.shiftKey, soma });
    const semMover = () => { if (!tinha || muda) return; if (sel.size > 1) clicar(p); else nomeComCalma(e, p); };
    if (!e.isTrusted) return arrastar(e, semMover);
    const fim = (ev) => { removeEventListener('pointerup', fim, true); removeEventListener('pointercancel', fim, true); if (ev.type === 'pointerup') semMover(); };
    addEventListener('pointerup', fim, true); addEventListener('pointercancel', fim, true);
    return undefined;
  });
  main.addEventListener('touchmove', (e) => { if (levantado) e.preventDefault(); }, { passive: false });
  main.addEventListener('touchend', () => { levantado = false; });
  const noVazio = (e) => {
    const soma = e.shiftKey || e.metaKey || (e.ctrlKey && !MAC), r = main.getBoundingClientRect(), col = e.target.closest('.fx-col[data-col]');
    if (e.clientX > r.left + main.clientWidth || e.clientY > r.top + main.clientHeight) return undefined; // barra de rolagem
    if (e.button && !(e.button === 2)) return undefined;
    if (e.pointerType === 'touch') { const sx = e.clientX, sy = e.clientY; return wm.track(e, () => {}, (ev) => { if (ev.type === 'pointerup' && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 10 && !modoSel) escolher([]); }); }
    if (col && !virtual(cwd) && !buscando()) return go(col.dataset.col, { emColunas: true });
    if (V.ver === 'galeria') return undefined;
    const antes = soma ? [...sel] : [];
    if (!soma) escolher([]);
    if (e.button === 2) return undefined;
    const x0 = e.clientX - r.left + main.scrollLeft, y0 = e.clientY - r.top + main.scrollTop;
    const alvos = [...main.querySelectorAll('.fx-it')].map((el) => { const q = (el.querySelector('.fx-fig') || el).getBoundingClientRect(), t = el.getBoundingClientRect(); return { p: el.dataset.path, a: q.left - r.left + main.scrollLeft, b: q.right - r.left + main.scrollLeft, c: q.top - r.top + main.scrollTop, d: t.bottom - r.top + main.scrollTop }; });
    let laco = null, ult = e, raf = 0;
    const medir = () => {
      const x = clamp(ult.clientX - r.left, 0, main.clientWidth) + main.scrollLeft, y = clamp(ult.clientY - r.top, 0, main.clientHeight) + main.scrollTop, l = Math.min(x, x0), t = Math.min(y, y0), w = Math.abs(x - x0), hh = Math.abs(y - y0);
      Object.assign(laco.style, { left: `${l}px`, top: `${t}px`, width: `${w}px`, height: `${hh}px` });
      const dentroDele = alvos.filter((q) => q.a < l + w && q.b > l && q.c < t + hh && q.d > t).map((q) => q.p), novo = [...new Set([...antes, ...dentroDele])];
      if (novo.length !== sel.size || novo.some((p) => !sel.has(p))) { ancora = novo[0] || null; escolher(novo); }
    };
    const rolar = () => { const d = ult.clientY < r.top + 24 ? -9 : ult.clientY > r.bottom - 24 ? 9 : 0; if (d) { main.scrollTop += d; medir(); } raf = requestAnimationFrame(rolar); };
    return wm.track(e, (ev) => { ult = ev; if (!laco) { if (Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 4) return; laco = h('div.fx-laco'); main.append(laco); rolar(); } medir(); }, () => { cancelAnimationFrame(raf); laco?.remove(); });
  };
  onDoubleTap(main, (e) => { const el = e.target.closest?.('.fx-it'); if (!el || e.target.closest('button, .fx-edit') || modoSel || editando) return; const n = nos.get(el.dataset.path); if (n) abrirItens([n]); });
  onContext(main, (e) => {
    const el = e.target.closest?.('.fx-it');
    if (e.target.closest?.('.fx-edit, .fx-cab')) return;
    clearTimeout(tNome);
    if (el && !sel.has(el.dataset.path)) clicar(el.dataset.path);
    levantado = !!el && !e.isTrusted;
    if (!el && !e.target.closest?.('.fx-det')) escolher([]);
    menuComTags(sel.size ? menuItem() : menuVazio(), nosSel(), e.clientX, e.clientY);
  });

  // ---------------------------------------------------------------- arrastar e soltar
  const fantasma = (x, y) => {
    const els = [...main.querySelectorAll('.fx-it.sel')].slice(0, 10), compacto = V.ver !== 'icones';
    const f = h('div.fx-fantasma', els.map((el, i) => { const r = el.getBoundingClientRect(), c = el.cloneNode(true); c.classList.remove('sel', 'via'); Object.assign(c.style, compacto ? { left: `${x + 12}px`, top: `${y - 10 + i * 25}px`, width: `${Math.min(r.width, 240)}px` } : { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` }); return c; }), sel.size > 1 ? h('b', { style: { left: `${x + 8}px`, top: `${y + 8}px` } }, sel.size) : null);
    f.style.setProperty('--ic', `${V.tam}px`);
    return f;
  };
  /** Arraste por eventos de ponteiro: controle pelo celular e dedo. Com o mouse de verdade, o arraste é o do navegador. */
  const arrastar = (e, semMover, ja = false) => {
    const sx = e.clientX, sy = e.clientY;
    let f = null, sob = null;
    wm.track(e, (ev) => {
      if (!f) {
        if (!ja && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        arrasto = { caminhos: [...sel] }; f = fantasma(sx, sy); overlays().append(f);
      }
      f.style.transform = `translate(${ev.clientX - sx}px, ${ev.clientY - sy}px)`;
      sob = document.elementFromPoint(ev.clientX, ev.clientY);
      realcar(alvoGeral(sob));
    }, async (ev) => {
      levantado = false;
      if (!f) return semMover?.();
      const { caminhos } = arrasto;
      f.remove(); realcar(null); arrasto = null;
      return ev.type === 'pointerup' ? soltarEm(sob, ev, caminhos) : undefined;
    });
  };
  main.addEventListener('dragstart', (e) => {
    const el = e.target.closest?.('.fx-it'), l = nosSel();
    if (!el || editando || !l.length) return e.preventDefault();
    clearTimeout(tNome);
    arrasto = { caminhos: l.map((n) => n.path) };
    const dt = e.dataTransfer, f = fantasma(e.clientX, e.clientY);
    dt.effectAllowed = 'all';
    dt.setData(l.some((n) => fixo(n.path)) ? 'text/x-cais-fixo' : 'text/x-cais-path', l[0].path);
    if (l.length === 1 && l[0].blob) { const url = URL.createObjectURL(l[0].blob); dt.setData('DownloadURL', `${l[0].mime}:${baseName(l[0].path)}:${url}`); setTimeout(() => URL.revokeObjectURL(url), 12e4); } // solto no Finder do Mac, o arquivo é copiado para lá
    overlays().append(f);
    f.style.zIndex = -1;
    dt.setDragImage(f, e.clientX, e.clientY);
    return setTimeout(() => f.remove(), 0);
  });
  const receber = async (p, caminhos, copiar = false) => {
    if (p === 'lado') { const pastas = []; for (const c of caminhos) if (!fixo(c) && !opc.favoritos.includes(c) && (await vfs.get(c))?.type === 'dir') pastas.push(c); return pastas.length && salvarOpc({ favoritos: [...opc.favoritos, ...pastas] }); }
    if (p.startsWith('tag:')) return etiquetar(caminhos, p.slice(4), true);
    if (p === 'recentes') return undefined;
    if (p === LIXO) return paraLixeira(caminhos);
    const novos = await levar(p, caminhos, copiar);
    if (novos.length && (p === cwd || V.ver === 'lista')) { await render(); escolher(novos.filter((x) => nos.has(x))); }
    return undefined;
  };
  raiz.addEventListener('dragover', (e) => {
    const a = alvoDe(e.target), interno = !!arrasto || [...e.dataTransfer.types].some((t) => t.startsWith('text/x-cais-'));
    document.getElementById('os').classList.remove('drop-target');
    if (!a || (interno && a.p === 'recentes') || (!interno && (![...e.dataTransfer.types].includes('Files') || a.p === 'lado' || a.p.startsWith('tag:')))) return realcar(null);
    e.preventDefault(); e.stopPropagation();
    e.dataTransfer.dropEffect = !interno || e.altKey ? 'copy' : a.p === 'lado' || a.p.startsWith('tag:') ? 'link' : 'move';
    return realcar(a);
  });
  raiz.addEventListener('dragleave', (e) => { if (!raiz.contains(e.relatedTarget)) realcar(null); });
  raiz.addEventListener('drop', async (e) => {
    const a = alvoDe(e.target), um = e.dataTransfer.getData('text/x-cais-path'), caminhos = e.isTrusted && arrasto ? arrasto.caminhos : um ? [um] : null;
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    realcar(null);
    if (caminhos) { arrasto = null; await receber(a.p, caminhos, e.altKey); return; }
    const dir = virtual(a.p) || a.p === 'lado' || dentro(a.p, LIXO) ? DIRS.downloads : a.p, novos = await importar(dir, await soltos(e.dataTransfer));
    if (novos.length) { wm.focus(win); if (dir === cwd) { await render(); escolher(novos); } else aviso('Arquivos importados', `${plural(novos.length, 'item foi copiado', 'itens foram copiados')} para ${displayName(dir)}.`); }
  });

  // ---------------------------------------------------------------- ações
  const escolherArquivos = async () => { const fs = await pickFiles(); if (!fs.length) return; const dir = virtual(cwd) || naLixeira() ? DIRS.downloads : cwd, novos = await importar(dir, fs.map((f) => ({ rel: f.name.replace(/\//g, '-'), f }))); if (dir !== cwd) await go(dir); await render(); escolher(novos); };
  const novaPasta = async (com = []) => {
    if (naLixeira()) return;
    const dir = com.length ? (dentro(com[0], cwd) ? parent(com[0]) : destino()) : destino();
    if (dir !== cwd) await go(dir, { emColunas: V.ver === 'colunas' });
    const p = await vfs.mkdir(await vfs.uniqueName(dir, com.length ? 'Nova Pasta com Itens' : 'pasta sem título'));
    const n = feitos.length;
    if (com.length) await levar(p, com); else registrar('Nova Pasta', () => apagar([p]));
    if (com.length && feitos.length > n) { const { volta } = feitos.pop(); registrar('Nova Pasta com a Seleção', async () => { await volta(); await apagar([p]); }); }
    await render();
    ancora = p; escolher([p]);
    elDe(p)?.scrollIntoView({ block: 'nearest' });
    renomear(p);
  };
  let fimNome = null;
  const confirmarNome = () => fimNome?.(true);
  const renomear = (p) => {
    const el = elDe(p);
    if (!el || editando || naLixeira()) return;
    if (fixo(p)) { aviso('Renomear', 'As pastas do próprio Cais não podem ser renomeadas.'); return; }
    const nome = baseName(p), emIcone = V.ver === 'icones', lugar = el.querySelector(emIcone ? '.fx-rot' : '.fx-nome'), c = h(`${emIcone ? 'textarea' : 'input'}.fx-edit`, { rows: emIcone ? 1 : null, spellcheck: false, 'aria-label': 'Novo nome' });
    if (!lugar) return;
    const medir = () => { if (emIcone) { c.style.height = '0'; c.style.height = `${c.scrollHeight + 2}px`; } };
    el.draggable = false;
    editando = p; c.value = nome;
    lugar.replaceChildren(c);
    fimNome = async (salvar) => {
      if (editando !== p) return;
      fimNome = null;
      const novo = c.value;
      c.disabled = true;
      const d = salvar ? await renomearPara(p, novo) : p;
      editando = null; pendente = false;
      if (sel.has(p) || !sel.size) { sel = new Set([d]); ancora = foco = d; }
      await render();
      elDe(d)?.scrollIntoView({ block: 'nearest' });
    };
    c.addEventListener('input', medir);
    c.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); fimNome?.(e.key === 'Enter'); } });
    c.addEventListener('blur', () => fimNome?.(true));
    medir(); c.focus();
    const i = nos.get(p)?.type === 'file' ? nome.lastIndexOf('.') : -1;
    c.setSelectionRange(0, i > 0 ? i : nome.length);
  };
  const copiar = (cortar = false) => {
    const l = nosSel().filter((n) => !cortar || !fixo(n.path));
    if (!l.length) return;
    area = { caminhos: l.map((n) => n.path), cortar };
    navigator.clipboard?.writeText?.(l.map((n) => baseName(n.path)).join('\n')).catch(() => {}); // como no Mac: colado num texto, vira o nome do arquivo
    janelas.forEach((j) => j.pintar());
  };
  const colar = async () => {
    if (!area || virtual(cwd) || naLixeira()) return;
    const { caminhos, cortar } = area, existem = [];
    for (const p of caminhos) if (await vfs.exists(p)) existem.push(p);
    if (cortar) area = null;
    const novos = await levar(cwd, existem, !cortar);
    await render();
    if (novos.length) { escolher(novos); elDe(novos[0])?.scrollIntoView({ block: 'nearest' }); }
  };
  const espiao = { origem: (p) => elDe(p)?.querySelector('.pr-arte'), seguir: (e) => { setas(e); return sel.size === 1 ? [...sel][0] : null; } };
  const espiar = () => { const l = visiveis().filter((p) => sel.has(p)); if (l.length) quickLook(l, 0, espiao); };
  const informar = () => (sel.size ? [...sel].slice(0, 6) : virtual(cwd) ? [] : [cwd]).forEach((p) => abrirApp('info', { path: p }));
  const enviar = async (l) => {
    const arquivos = l.filter((n) => n.blob);
    if (podeCompartilhar(arquivos)) return compartilhar(arquivos);
    return salvarVarios(arquivos, { win });
  };
  const comprimirSel = async () => { const z = await comprimir(nosSel().map((n) => n.path)); if (z) { await render(); if (nos.has(z)) escolher([z]); } };
  const abrirBusca = () => { buscaAberta = true; raiz.classList.add('busca-on'); barra.classList.add('busca-on'); cabeca(); campo.focus(); };
  const fecharBusca = () => { buscaAberta = false; busca = filtro = campo.value = ''; barra.classList.remove('busca-on'); campo.blur(); render(); };

  // ---------------------------------------------------------------- menus
  const menuVisao = () => VISOES.map(([id, nome, ic], i) => ({ label: `como ${nome}`, icon: ic, shortcut: `⌥${i + 1}`, checked: V.ver === id, action: () => mudar({ ver: id }) }));
  const menuOrdem = () => [
    { label: 'Agrupar por', submenu: [['', 'Nenhum'], ['tipo', 'Tipo'], ['data', 'Data de Modificação'], ['tamanho', 'Tamanho'], ['tags', 'Etiquetas']].map(([v, l]) => ({ label: l, checked: V.grupo === v, action: () => mudar({ grupo: v }) })) },
    { label: 'Ordenar por', submenu: [...ORDENS.map(([v, l]) => ({ label: l, checked: V.por === v, action: () => mudar({ por: v, inv: false }) })), { sep: true }, { label: 'Ordem Inversa', checked: V.inv, action: () => mudar({ inv: !V.inv }) }] },
  ];
  const menuMover = () => ({ label: 'Mover para', submenu: () => [...FAVORITOS.slice(1).map(([p]) => p), ...opc.favoritos, ...[...nos.values()].filter((n) => n.type === 'dir' && !sel.has(n.path) && !fixo(n.path)).map((n) => n.path)].filter((p, i, l) => l.indexOf(p) === i && p !== cwd).slice(0, 18).map((p) => ({ label: displayName(p), icon: icone({ path: p, type: 'dir' }), action: () => levar(p, [...sel]) })) });
  const menuToque = () => [{ label: modoSel ? 'Concluir Seleção' : 'Selecionar Vários', checked: modoSel, action: () => { modoSel = !modoSel; raiz.classList.toggle('modo-sel', modoSel); } }, { label: 'Selecionar Tudo', shortcut: '⌥A', action: () => escolher(visiveis()) }, area ? { label: 'Colar', shortcut: '⌥V', disabled: virtual(cwd) || naLixeira(), action: colar } : null, feitos.length ? { label: `Desfazer ${ultimo(feitos).nome}`, shortcut: '⌥Z', action: desfazer } : null];
  const menuVazio = () => (naLixeira() ? [{ label: 'Esvaziar Lixeira…', disabled: !itens.length, action: () => sys.emptyTrash() }, { sep: true }, ...menuVisao(), { sep: true }, ...menuOrdem()] : [
    { label: 'Nova Pasta', shortcut: '⇧⌥N', disabled: virtual(cwd), action: () => novaPasta() },
    { label: 'Importar Arquivos…', action: escolherArquivos },
    area && !virtual(cwd) ? { label: area.caminhos.length === 1 ? 'Colar Item' : `Colar ${area.caminhos.length} Itens`, shortcut: '⌥V', action: colar } : null,
    { sep: true },
    virtual(cwd) ? null : { label: 'Obter Informações', shortcut: '⌥I', action: informar },
    { label: 'Visualizar', submenu: menuVisao }, ...menuOrdem(),
    { sep: true },
    { label: opc.previa ? 'Ocultar Pré-visualização' : 'Mostrar Pré-visualização', shortcut: '⇧⌥P', action: () => salvarOpc({ previa: !opc.previa }) },
  ]);
  const menuItem = () => {
    const l = nosSel(), [n] = l, so = l.length === 1, nome = so ? `“${curto(baseName(n.path))}”` : `${l.length} Itens`, caminhos = l.map((x) => x.path), com = so && n.type === 'file' ? appsPara(n) : [];
    if (!n) return menuVazio();
    if (naLixeira()) return [{ label: so ? 'Devolver' : `Devolver ${nome}`, action: () => devolver(caminhos) }, { label: 'Apagar Imediatamente…', action: () => apagarDeVez(caminhos) }, { sep: true }, { label: 'Obter Informações', shortcut: '⌥I', action: informar }, { label: 'Visualização Rápida', shortcut: 'espaço', action: espiar }, { sep: true }, { label: 'Esvaziar Lixeira…', action: () => sys.emptyTrash() }];
    const doCais = caminhos.some(fixo);
    return [
      so ? null : { label: `Nova Pasta com a Seleção (${nome})`, disabled: doCais, action: () => novaPasta(caminhos) }, so ? null : { sep: true },
      { label: 'Abrir', shortcut: '⌥↓', action: () => abrirItens(l) },
      com.length ? { label: 'Abrir com', submenu: com.map((id, i) => ({ label: `${apps.get(id).name}${i ? '' : ' (padrão)'}`, icon: appIcon(apps.get(id).icon || id), action: () => abrirApp(id, { path: n.path }) })) } : null,
      so && n.type === 'dir' ? { label: 'Abrir em Nova Janela', action: () => launch({ path: n.path }) } : null,
      virtual(cwd) || buscando() ? { label: 'Mostrar na Pasta', action: () => go(parent(n.path), { escolher: n.path }) } : null,
      { sep: true },
      { label: so ? 'Mover para a Lixeira' : `Mover ${nome} para a Lixeira`, shortcut: '⌥⌫', disabled: doCais, action: () => paraLixeira(caminhos) },
      { sep: true },
      { label: 'Obter Informações', shortcut: '⌥I', action: informar },
      so ? { label: 'Renomear', shortcut: '↩', disabled: doCais, action: () => renomear(n.path) } : null,
      { label: `Comprimir ${nome}`, action: comprimirSel },
      { label: 'Duplicar', shortcut: '⌥D', disabled: doCais, action: () => duplicarSel() },
      { label: 'Visualização Rápida', shortcut: 'espaço', action: espiar },
      { sep: true },
      { label: so ? 'Copiar' : `Copiar ${nome}`, shortcut: '⌥C', action: () => copiar() },
      { label: so ? 'Recortar' : `Recortar ${nome}`, shortcut: '⌥X', disabled: doCais, action: () => copiar(true) },
      doCais ? null : menuMover(),
      l.some((x) => x.blob) && (!so || podeCompartilhar(l)) ? { label: podeCompartilhar(l) ? 'Compartilhar…' : 'Salvar Cópias…', action: () => enviar(l) } : null,
      (so ? n.blob : podeCompartilhar(l)) ? { label: so ? 'Salvar uma Cópia…' : 'Salvar Cópias…', action: () => salvarVarios(l, { win }) } : null,
      so && n.type === 'dir' && !doCais ? { label: opc.favoritos.includes(n.path) ? 'Remover da Barra Lateral' : 'Adicionar à Barra Lateral', action: () => salvarOpc({ favoritos: opc.favoritos.includes(n.path) ? opc.favoritos.filter((p) => p !== n.path) : [...opc.favoritos, n.path] }) } : null,
      { sep: true }, { header: VAGA },
    ];
  };
  const duplicarSel = async () => { const novos = await duplicar([...sel]); await render(); if (novos.length) escolher(novos.filter((p) => nos.has(p))); };

  // ---------------------------------------------------------------- teclado
  const irPara = (p, junta) => { if (!p) return; if (junta) escolher(V.ver === 'icones' ? [...new Set([...sel, p])] : faixa(p), p); else clicar(p); elDe(p)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); };
  function setas(e) {
    const k = e.key, junta = !!e.shiftKey, todos = visiveis(), atual = foco && todos.includes(foco) ? foco : ultimo([...sel]), n = nos.get(atual);
    if (!todos.length) return;
    if (!atual) return irPara(V.ver === 'colunas' ? itens[0]?.path || todos[0] : k === 'ArrowUp' || k === 'End' ? ultimo(todos) : todos[0]);
    if (V.ver === 'colunas') {
      const l = mesmaLista(atual), i = l.indexOf(atual);
      if (k === 'ArrowRight') { if (n?.type === 'dir') { const filho = todos.find((p) => parent(p) === atual); if (filho) irPara(filho); } return undefined; }
      if (k === 'ArrowLeft') return todos.includes(parent(atual)) ? irPara(parent(atual)) : undefined;
      return irPara(l[clamp(i + (k === 'ArrowDown' ? 1 : -1), 0, l.length - 1)], junta);
    }
    if (V.ver === 'lista' && (k === 'ArrowRight' || k === 'ArrowLeft')) {
      if (n?.type === 'dir' && abertas.has(atual) !== (k === 'ArrowRight')) return expandirLinha(atual, k === 'ArrowRight');
      return k === 'ArrowLeft' && todos.includes(parent(atual)) ? irPara(parent(atual)) : undefined;
    }
    if (V.ver !== 'icones') return irPara(todos[clamp(todos.indexOf(atual) + (k === 'ArrowDown' || k === 'ArrowRight' ? 1 : -1), 0, todos.length - 1)], junta);
    const i = todos.indexOf(atual);
    if (k === 'ArrowRight' || k === 'ArrowLeft') return irPara(todos[clamp(i + (k === 'ArrowRight' ? 1 : -1), 0, todos.length - 1)], junta);
    const meio = (p) => { const q = elDe(p).getBoundingClientRect(); return { x: q.left + q.width / 2, y: q.top + V.tam / 2 }; }, de = meio(atual), d = k === 'ArrowDown' ? 1 : -1;
    const alvo = todos.map((p) => ({ p, ...meio(p) })).filter((q) => (q.y - de.y) * d > 8).sort((a, b) => (a.y - b.y) * d || Math.abs(a.x - de.x) - Math.abs(b.x - de.x)), linhaY = alvo[0]?.y;
    return irPara(alvo.filter((q) => Math.abs(q.y - linhaY) < 8).sort((a, b) => Math.abs(a.x - de.x) - Math.abs(b.x - de.x))[0]?.p, junta);
  }
  let digitado = '', tDig = 0;
  /** Teclas da janela, como no Finder. Devolve true se usou a tecla. */
  const tecla = (e) => {
    const k = e.key, c = e.code || k, atalho = (e.altKey || e.metaKey) && !e.ctrlKey, um = sel.size === 1 ? [...sel][0] : null;
    if (atalho) {
      if (e.metaKey && c === 'KeyV') { clearTimeout(tecla.colar); tecla.colar = setTimeout(colar, 90); return false; } // o evento “paste” decide: arquivos do computador têm preferência
      const faz = e.shiftKey ? { KeyN: () => novaPasta(), KeyP: () => salvarOpc({ previa: !opc.previa }) }[c] : { KeyA: () => escolher(visiveis()), KeyC: () => copiar(), KeyX: () => copiar(true), KeyV: colar, KeyD: duplicarSel, KeyI: informar, KeyZ: desfazer, KeyF: abrirBusca, KeyO: () => abrirItens(nosSel()), KeyY: espiar, ArrowDown: () => abrirItens(nosSel()), ArrowUp: subir, BracketLeft: () => historico(-1), BracketRight: () => historico(1), Backspace: () => (naLixeira() ? apagarDeVez([...sel]) : paraLixeira([...sel])), Delete: () => (naLixeira() ? apagarDeVez([...sel]) : paraLixeira([...sel])), Digit1: () => mudar({ ver: 'icones' }), Digit2: () => mudar({ ver: 'lista' }), Digit3: () => mudar({ ver: 'colunas' }), Digit4: () => mudar({ ver: 'galeria' }) }[c];
      if (!faz) return false;
      faz();
      return true;
    }
    if (e.ctrlKey) return false;
    if (k === 'Enter' && um) renomear(um);
    else if (k === ' ') espiar();
    else if (/^Arrow/.test(k)) setas(e);
    else if (k === 'Home' || k === 'End') irPara(k === 'Home' ? visiveis()[0] : ultimo(visiveis()), e.shiftKey);
    else if (k === 'Escape' && (buscaAberta || buscando())) fecharBusca();
    else if (k === 'Escape' && area?.cortar) { area = null; janelas.forEach((j) => j.pintar()); } else if (k === 'Escape' && sel.size) escolher([]);
    else if (k.length === 1) {
      clearTimeout(tDig); tDig = setTimeout(() => { digitado = ''; }, 900);
      digitado += chave(k);
      const p = mesmaLista(foco || cwd).find((x) => chave(displayName(x)).startsWith(digitado));
      if (p) irPara(p);
    } else return false;
    return true;
  };

  // ---------------------------------------------------------------- ligações
  campo.addEventListener('focus', () => { if (!buscaAberta) { buscaAberta = true; cabeca(); } });
  campo.addEventListener('input', () => { clearTimeout(campo._t); campo._t = setTimeout(() => { busca = campo.value.trim(); render(); }, 140); });
  campo.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); fecharBusca(); } else if (e.key === 'ArrowDown' || e.key === 'Enter') { e.preventDefault(); campo.blur(); setas({ key: 'ArrowDown' }); } });
  campo.addEventListener('blur', () => setTimeout(() => { if (!buscando() && !criterios.contains(document.activeElement)) { buscaAberta = false; barra.classList.remove('busca-on'); cabeca(); } }, 200));
  tamanho.addEventListener('input', () => { V.tam = +tamanho.value; main.style.setProperty('--ic', `${V.tam}px`); });
  tamanho.addEventListener('change', () => mudar({ tam: +tamanho.value }));
  divisor.addEventListener('pointerdown', (e) => { const sx = e.clientX, w = opc.lado; wm.track(e, (ev) => { opc.lado = clamp(w + ev.clientX - sx, 140, 320); larguras(); }, () => salvarOpc({})); });
  raiz.addEventListener('pointerdown', (e) => { if (raiz.classList.contains('lado-on') && !e.target.closest('.fx-lado')) { raiz.classList.remove('lado-on'); e.stopPropagation(); } }, true);
  const ajustar = () => { const w = win.w; for (const el of [raiz, barra]) { el.classList.toggle('estreita', w < 640); el.classList.toggle('media', w < 830); } };
  win.opts.onResize = () => { ajustar(); clearTimeout(ajustar.t); ajustar.t = setTimeout(() => { if (janelas.has(eu)) pintar(); }, 120); };
  win.opts.onFocus = () => { focadaEm = performance.now(); };
  const livre = () => vfs.usage().then((u) => { rodape.livre = u.quota ? fmtBytes(u.quota - (u.total || 0)) : ''; if (janelas.has(eu)) rodape(); });
  const eu = {
    win, pintar, opcoes: () => { larguras(); lado(); pintar(); },
    mudou: (p, d) => { const novo = (x) => (dentro(x, p) ? d + x.slice(p.length) : x); sel = new Set([...sel].map(novo)); if (foco) foco = novo(foco); if (ancora) ancora = novo(ancora); if (dentro(d, LIXO) && dentro(cwd, p) && !naLixeira()) cwd = parent(p); else cwd = novo(cwd); hist = hist.map(novo); if (base) base = dentro(d, LIXO) && dentro(base, p) ? null : novo(base); },
  };
  janelas.add(eu);
  let tMud = 0;
  const off = vfs.on('change', (d) => { if (d === cwd || virtual(cwd) || buscando() || V.ver === 'colunas' || abertas.has(d) || (V.info && V.ver === 'icones')) { clearTimeout(tMud); tMud = setTimeout(async () => { if (janelas.has(eu) && !virtual(cwd) && !(await vfs.get(cwd))) go(parent(cwd)); else render(); }, 30); } });
  win.opts.onClose = () => { janelas.delete(eu); off(); for (const t of [tNome, tDet, tRol, tMud]) clearTimeout(t); [painel, ...main.querySelectorAll('.fx-palco, .fx-det')].forEach((x) => x._limpar?.()); };
  raiz._cwd = () => cwd; raiz._ir = (p) => go(p); raiz._receber = receber;
  Object.assign(win.data, { go, tecla, sel: () => [...sel], cwd: () => cwd, ver: (ver) => mudar({ ver }), colarDeFora: async (fs) => { clearTimeout(tecla.colar); const dir = destino(), novos = await importar(dir, fs.map((f) => ({ rel: f.name || 'Imagem colada.png', f }))); if (dir !== cwd) await go(dir); await render(); escolher(novos); },
    menus: () => ({
      Arquivo: [
        { label: 'Nova Janela', shortcut: '⌥N', action: () => launch({ path: virtual(cwd) ? DIRS.docs : cwd }) }, { label: 'Nova Pasta', shortcut: '⇧⌥N', disabled: virtual(cwd) || naLixeira(), action: () => novaPasta() }, { label: 'Importar Arquivos…', action: escolherArquivos },
        { sep: true }, ...(sel.size ? menuItem().filter((i) => i && i.header !== VAGA && !/^(Copiar|Recortar)/.test(i.label || '')) : []),
        sel.size && !naLixeira() ? { label: 'Etiquetas', submenu: Object.entries(TAGS).map(([t, [nome, cor]]) => { const on = nosSel().every((n) => n.tags?.includes(t)); return { label: nome, checked: on, icon: `<i class="fx-bola" style="--t:${cor}"></i>`, action: () => etiquetar([...sel], t, !on) }; }) } : null,
        { sep: true }, { label: 'Buscar', shortcut: '⌥F', action: abrirBusca }, { label: 'Fechar Janela', shortcut: '⌥W', action: () => wm.close(win) },
      ],
      Editar: [
        { label: feitos.length ? `Desfazer ${ultimo(feitos).nome}` : 'Desfazer', shortcut: '⌥Z', disabled: !feitos.length, action: desfazer }, { sep: true },
        { label: 'Recortar', shortcut: '⌥X', disabled: !sel.size || naLixeira(), action: () => copiar(true) }, { label: 'Copiar', shortcut: '⌥C', disabled: !sel.size, action: () => copiar() },
        { label: area ? `Colar ${plural(area.caminhos.length, 'Item', 'Itens')}` : 'Colar', shortcut: '⌥V', disabled: !area || virtual(cwd) || naLixeira(), action: colar }, { label: 'Selecionar Tudo', shortcut: '⌥A', action: () => escolher(visiveis()) },
      ],
      Visualizar: [
        ...menuVisao(), { sep: true }, ...menuOrdem(), { sep: true },
        { label: opc.caminho ? 'Ocultar Barra de Caminho' : 'Mostrar Barra de Caminho', action: () => salvarOpc({ caminho: !opc.caminho }) }, { label: opc.status ? 'Ocultar Barra de Status' : 'Mostrar Barra de Status', action: () => salvarOpc({ status: !opc.status }) },
        { label: opc.previa ? 'Ocultar Pré-visualização' : 'Mostrar Pré-visualização', shortcut: '⇧⌥P', action: () => salvarOpc({ previa: !opc.previa }) }, { label: 'Mostrar Informações do Item', checked: V.info, action: () => mudar({ info: !V.info }) },
        { sep: true }, { label: win.state === 'fullscreen' ? 'Sair da Tela Cheia' : 'Entrar em Tela Cheia', shortcut: '⌃⌥F', action: () => wm.toggleFullscreen(win) }, { label: 'Mostrar Todas as Janelas', shortcut: '⌃↑', action: () => sys.missionControl() },
      ],
      Ir: [{ label: 'Voltar', shortcut: '⌥[', disabled: !hist[hi - 1], action: () => historico(-1) }, { label: 'Avançar', shortcut: '⌥]', disabled: !hist[hi + 1], action: () => historico(1) }, { label: 'Pasta Superior', shortcut: '⌥↑', disabled: virtual(cwd) || cwd === '/' || cwd === LIXO, action: subir }, { sep: true }, ...lugares((p) => go(p))],
    }) });
  larguras(); ajustar();
  if (path !== cwd || mostrar) go(path, { push: false, escolher: mostrar }); else go(path, { push: false });
  livre();
  return win;
}
const lugares = (abrir) => [...FAVORITOS.map(([p, g]) => [p, glyph(g)]), ['/', ICO.disco], [LIXO, glyph('trash')]].map(([p, icon]) => ({ label: rotulo(p), icon, action: () => abrir(p) }));

// Teclado e colar valem para a janela do Arquivos que está na frente.
const porCima = (e) => e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('.menu, .dg-fundo, .spotlight, .launchpad, .ql') || document.getElementById('os').classList.contains('mission');
addEventListener('keydown', (e) => { const w = wm.focused; if (w?.app === APP && w.data.tecla && !porCima(e) && w.data.tecla(e)) { e.preventDefault(); e.stopPropagation(); } });
addEventListener('paste', (e) => { const w = wm.focused, fs = [...(e.clipboardData?.files || [])]; if (w?.app === APP && fs.length && !porCima(e)) { e.preventDefault(); w.data.colarDeFora(fs); } });

// ================================================================= Informações (⌥I), também usada pela Mesa
const INFO = { id: 'info', name: 'Informações', icon: 'arquivos', launchpad: false, semDock: true, launch({ path }) {
  const ja = wm.windowsOf('info').find((w) => w.data.path === path);
  if (ja) { wm.focus(ja); return ja; }
  const corpo = h('div.in.fx-info'), win = wm.open({ app: this, title: `Informações de ${displayName(path)}`, width: 280, height: 520, minWidth: 250, minimizable: false, content: corpo, data: { path } });
  const parte = (titulo, ...k) => h('details', { open: true }, h('summary', titulo), ...k);
  let limpar = null;
  const render = async () => {
    const n = await vfs.get(win.data.path), p = win.data.path;
    if (!n) return wm.close(win);
    const peso = n.type === 'dir' ? await pesoDa(p) : null, tam = peso ? peso.tamanho : n.size, r = await previa(n, { mini: true }), extra = r.nat ? [['Dimensões', r.nat.map((x) => x.toLocaleString('pt-BR')).join(' × ')]] : n.blob ? await medidas(n) : [], com = n.type === 'file' ? appsPara(n) : [];
    limpar?.(); limpar = r.limpar;
    win.setTitle(`Informações de ${displayName(p)}`);
    const nome = h('input.field', { value: baseName(p), spellcheck: false, disabled: fixo(p) || dentro(p, LIXO) }), nota = h('textarea.field', { rows: 2, placeholder: 'Escreva um comentário', value: n.nota || '' });
    nome.addEventListener('change', async () => { const novo = await renomearPara(p, nome.value); win.data.path = novo; render(); });
    nota.addEventListener('change', async () => { await vfs.put({ ...await vfs.get(p), nota: nota.value.trim() }); vfs.emit('change', parent(p)); });
    const onde = h('a', { role: 'button' }, dentro(p, LIXO) ? 'Lixeira' : `Cais${parent(p) === '/' ? '' : parent(p).replace(/\//g, ' ▸ ')}`);
    onde.addEventListener('click', () => launch({ path: parent(p), selecionar: p }));
    return corpo.replaceChildren(
      h('div.in-topo', arte(n, 256), h('div', h('b', displayName(p)), h('small', `Modificado: ${quando(n.mtime)}`)), h('b', fmtBytes(tam))),
      h('div.fx-info-tags', linhaTags([n])),
      parte('Geral', h('dl', [['Tipo', tipoDe(n)], ['Tamanho', `${fmtBytes(tam)}${tam >= 1000 ? ` (${tam.toLocaleString('pt-BR')} bytes)` : ''}`], peso ? ['Conteúdo', plural(peso.total, 'item', 'itens')] : null, ['Onde', onde], ['Criado', new Date(n.criado || n.mtime).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })], ['Modificado', new Date(n.mtime).toLocaleString('pt-BR', { dateStyle: 'long', timeStyle: 'short' })], ...extra].filter(Boolean).flatMap(([a, b]) => [h('dt', a), h('dd', b)]))),
      parte('Nome e extensão', nome), parte('Comentários', nota),
      ...(com.length ? [parte('Abrir com', h('div.in-com', com.map((id) => { const b = h('button.btn', h('span', { html: appIcon(apps.get(id).icon || id) }), apps.get(id).name); b.onclick = () => abrirApp(id, { path: p }); return b; })))] : []),
      parte('Pré-visualização', h('div.fx-info-prev', r.el)));
  };
  const off = vfs.on('change', (d) => { if (d === parent(win.data.path) && !corpo.contains(document.activeElement)) { clearTimeout(render.t); render.t = setTimeout(render, 60); } });
  const eu = { pintar() {}, opcoes() {}, mudou: (p, d) => { if (dentro(win.data.path, p)) win.data.path = d + win.data.path.slice(p.length); } };
  janelas.add(eu);
  win.opts.onClose = () => { off(); janelas.delete(eu); clearTimeout(render.t); limpar?.(); };
  render();
  return win;
} };

// ================================================================= registro
registerIcon('compactador', () => tile('#f5f5f7', '#c9ccd3', '<rect x="28" y="20" width="44" height="60" rx="6" fill="#fff" stroke="#b8bcc6" stroke-width="2"/><path d="M50 22v6M50 32v6M50 42v6" stroke="#8e94a3" stroke-width="5" stroke-linecap="butt"/><rect x="43" y="50" width="14" height="18" rx="4" fill="#8e94a3"/><rect x="47" y="58" width="6" height="6" rx="1.5" fill="#fff"/>'));
registerFileType('zip', 'ZIP', '#6b7280');
register({ id: 'compactador', name: 'Descompactador', exts: ['zip'], launchpad: false, semDock: true, action: async ({ path } = {}) => {
  if (!path) return;
  const novo = await expandir(path), w = wm.focused;
  if (novo && w?.app === APP && w.data.cwd() === parent(novo)) w.data.go(parent(novo), { push: false, escolher: novo });
} });

const APP = { id: 'arquivos', name: 'Arquivos', launch, onReopen: (w, a) => a.path && w.data.go(a.path, { escolher: a.selecionar }),
  menus: (win) => {
    // A barra de menus pede estes menus ao iniciar, depois que o sistema registrou as janelas dele: aqui a Informações completa assume o lugar.
    if (apps.has('info') && apps.get('info') !== INFO) register(INFO);
    return win?.data.menus?.() || { Arquivo: [{ label: 'Nova Janela', shortcut: '⌥N', action: () => launch({}) }, { sep: true }, { label: 'Fechar Janela', shortcut: '⌥W', disabled: true }], Ir: lugares((p) => launch({ path: p })) };
  } };
register(APP);
