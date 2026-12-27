// Arquivos do aparelho: painéis de Abrir e Salvar como os do macOS, com acesso às pastas do Mac, do PC ou do celular.
// Todos os apps usam a mesma janela de salvar (janelaSalvar): documentos por painelSalvar, exportações e cópias por
// salvarArquivo/salvarVarios, e o que acabou de ser gravado (foto, áudio, tela) por salvarCaptura.
//
// Chrome e Edge (computador) têm a janela do sistema: o arquivo escolhido vira um caminho /Aparelho/<id>/<nome> no
// sistema de arquivos do Cais, e qualquer app lê e grava nele direto. No iPhone e no Safari não existe essa ligação:
// abrir traz uma cópia para Documentos do Cais, e salvar oferece o arquivo pela folha do sistema ("Salvar em Arquivos").
import { h, isIOS, uid, download, pickFiles, fmtDate } from './util.js';
import { vfs, DIRS, name as baseName, parent, ext as extOf, guessMime, displayName } from './vfs.js';
import { wm } from './wm.js';
import { store } from './store.js';
import { launch, apps, sys } from './core.js';
import { notify } from './system.js';
import { fileIcon } from './icons.js';

const RAIZ = '/Aparelho/';
export const temJanela = 'showSaveFilePicker' in window;
const UA = navigator.userAgent;
const APARELHO = isIOS ? (/iPad/.test(UA) || Math.min(screen.width, screen.height) > 600 ? 'iPad' : 'iPhone') : /Android/.test(UA) ? 'celular' : /Mac/.test(UA) ? 'Mac' : /Windows/.test(UA) ? 'PC' : 'computador';
const NESTE = isIOS ? `No ${APARELHO}` : `Neste ${APARELHO}`;
const neste = NESTE[0].toLowerCase() + NESTE.slice(1);
const temFolha = !temJanela && navigator.maxTouchPoints > 0 && !!navigator.canShare; // folha de compartilhar do celular
const cancelou = (e) => e?.name === 'AbortError';
const semGesto = (e) => e?.name === 'SecurityError' || e?.name === 'NotAllowedError';

// ------------------------------------------------------------------ arquivos ligados (/Aparelho/…)
const ligados = new Map(); // id → { handle, mtime (a última versão que o Cais leu ou gravou) }
let banco = null;
const db = () => (banco ||= new Promise((ok, erro) => {
  const r = indexedDB.open('cais-aparelho', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('ligados');
  r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error);
}));
async function guardado(modo, fn) { const d = await db(); return new Promise((ok, erro) => { const r = fn(d.transaction('ligados', modo).objectStore('ligados')); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); }); }

async function ligar(handle) {
  for (const [id, l] of ligados) if (await l.handle.isSameEntry(handle).catch(() => false)) return `${RAIZ}${id}/${handle.name}`;
  const id = uid();
  ligados.set(id, { handle, mtime: 0 });
  guardado('readwrite', (s) => s.put(handle, id)).catch(() => {}); // para reabrir depois de recarregar a página
  return `${RAIZ}${id}/${handle.name}`;
}
async function achar(path, modo) {
  const id = path.slice(RAIZ.length).split('/')[0];
  if (!ligados.has(id)) { const handle = await guardado('readonly', (s) => s.get(id)).catch(() => null); if (!handle) return null; ligados.set(id, { handle, mtime: 0 }); }
  const l = ligados.get(id);
  if (await l.handle.queryPermission?.({ mode: modo }) !== 'granted' && l.handle.requestPermission && await l.handle.requestPermission({ mode: modo }) !== 'granted') throw new Error(`sem permissão para usar ${l.handle.name}`);
  return l;
}
vfs.aparelho = {
  raiz: RAIZ,
  async get(path) {
    const l = await achar(path, 'read'); if (!l) return undefined;
    const f = await l.handle.getFile(); l.mtime = f.lastModified;
    return { path, type: 'file', mime: f.type || guessMime(path), size: f.size, mtime: f.lastModified, blob: f };
  },
  async writeFile(path, blob) {
    const l = await achar(path, 'readwrite'); if (!l) throw new Error('o arquivo não está mais ligado ao Cais; use Salvar como');
    const antes = await l.handle.getFile().catch(() => null);
    if (l.mtime && antes && antes.lastModified > l.mtime && !(await painelAlterado(l.handle.name))) throw new Error('gravação cancelada');
    await gravarNo(l.handle, blob);
    l.mtime = (await l.handle.getFile()).lastModified;
    return path;
  },
};
async function gravarNo(handle, blob) {
  const w = await handle.createWritable();
  try { await w.write(blob); await w.close(); } catch (e) { await w.abort?.().catch(() => {}); throw e; }
}
export const ehDoAparelho = (p) => !!p && p.startsWith(RAIZ);

// ------------------------------------------------------------------ folha presa à janela
const alvoDa = (win) => (win && wm.windows.has(win.id) && win.state !== 'minimized' ? win.el : document.getElementById('overlays'));
/** A janela já está com uma folha aberta? (⌥S duas vezes não abre duas) */
export const ocupada = (win = wm.focused) => !!alvoDa(win).querySelector(':scope > .folha-fundo:not(.saindo)');
/** win: janela que recebe a folha (null = a tela toda). presa: Esc não fecha, a pessoa escolhe um botão. */
export function folha({ classe, win = wm.focused, presa }, ...filhos) {
  const caixa = h(`form.folha.${classe}`, { role: 'dialog', 'aria-modal': 'true' }, ...filhos);
  const fundo = h('div.folha-fundo', caixa);
  let resolver; const fim = new Promise((r) => { resolver = r; });
  const antes = document.activeElement;
  const fechar = (v) => { if (!fundo.isConnected || fundo.classList.contains('saindo')) return; fundo.classList.add('saindo'); setTimeout(() => fundo.remove(), 160); antes?.focus?.({ preventScroll: true }); resolver(v); };
  fundo.addEventListener('pointerdown', (e) => e.stopPropagation());
  fundo.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); if (!presa) fechar(null); } });
  alvoDa(win).append(fundo);
  return { caixa, fechar, fim };
}
export const botoes = (...b) => h('div.folha-botoes', ...b);
export const botao = (texto, fn, classe = '') => h(`button.btn${classe}`, { type: 'button', onclick: fn }, texto);
/** Pergunta curta na própria janela. opcoes: [[texto, valor, classe]]; a última é a principal. */
function aviso(win, titulo, texto, opcoes) {
  const f = folha({ classe: 'folha-aviso', win }, h('b', titulo), h('p', texto), botoes(...opcoes.map(([t, v, c]) => botao(t, () => f.fechar(v), c))));
  setTimeout(() => f.caixa.querySelector('.primary')?.focus(), 60);
  return f.fim;
}

// ------------------------------------------------------------------ salvar
const PASTAS = [DIRS.docs, DIRS.desktop, DIRS.downloads, DIRS.images, DIRS.videos, DIRS.audio];
const nomePasta = (p) => p.split('/').slice(1).map((x, i) => (i ? x : displayName(`/${x}`))).join(' › ');
async function pastasDoCais() {
  const l = (await vfs.all()).filter((n) => n.type === 'dir' && n.path !== '/' && !n.path.startsWith(DIRS.trash)).map((n) => n.path);
  return [...PASTAS.filter((p) => p === DIRS.docs || l.includes(p)), ...l.filter((p) => !PASTAS.includes(p)).sort((a, b) => a.localeCompare(b, 'pt-BR'))];
}
/** Caminho livre na pasta. atual: o próprio arquivo, que pode ser regravado sem virar "nome 2". */
const noCais = (pasta, nome, atual) => (`${pasta}/${nome}` === atual ? atual : vfs.uniqueName(pasta, nome));

/**
 * A janela de salvar do Cais, a mesma em todos os apps: Salvar como, Onde (pastas do aparelho ou do Cais) e Formato.
 * modo: 'documento' (o app continua no arquivo salvo), 'exportar', 'copia' ou 'captura' (Cancelar vira Descartar).
 * pasta: onde começa (lembrar: volta ao último lugar usado); atual: arquivo que está sendo salvo; itens: quantidade, para
 * salvar vários de uma vez, sem nome. Devolve null (undefined se a janela já tem uma folha aberta) ou { nome, pasta } no Cais, { nome, handle } ou { diretorio } no computador, { nome, aparelho: true } no celular.
 */
async function janelaSalvar({ nome = '', formatos = [['', '']], formato = formatos[0][0], livre = false, modo = 'documento', pasta, atual, itens, titulo, lembrar = true, win = wm.focused }) {
  const pastas = await pastasDoCais(); if (ocupada(win)) return undefined;
  const fora = modo === 'exportar' || modo === 'copia', verbo = modo === 'exportar' ? 'Exportar' : 'Salvar';
  const chave = fora ? 'exportarOnde' : pasta ? `salvarOnde:${pasta}` : 'salvarOnde';
  const campo = h('input.field', { value: nome, 'aria-label': 'Nome do arquivo', spellcheck: false, autocomplete: 'off' });
  const onde = h('select.field', { 'aria-label': 'Onde salvar' },
    h('optgroup', { label: NESTE }, h('option', { value: 'aparelho' }, temJanela ? `${NESTE}: escolher a pasta…` : temFolha ? (isIOS ? `${NESTE}, em Arquivos…` : `${NESTE}: escolher onde…`) : `${NESTE}: pasta de downloads`)),
    h('optgroup', { label: 'No Cais' }, ...pastas.map((p) => h('option', { value: p }, nomePasta(p)))));
  const daqui = modo === 'documento' && atual ? (ehDoAparelho(atual) ? 'aparelho' : parent(atual)) : null;
  onde.value = [daqui, lembrar && store.get(chave), fora ? 'aparelho' : pasta, DIRS.docs].find((v) => v && [...onde.options].some((o) => o.value === v));
  const tipo = formatos.length > 1 ? h('select.field', { 'aria-label': 'Formato' }, ...formatos.map(([e, r]) => h('option', { value: e }, r))) : null;
  if (tipo) tipo.value = formato;
  const dica = h('p.folha-dica'), ok = h('button.btn.primary', { type: 'submit' }, verbo);
  const passo = temJanela ? 'Na próxima tela, escolha a pasta.' : isIOS && temFolha ? 'Na folha do iOS, toque em “Salvar em Arquivos” e escolha a pasta.' : temFolha ? 'Na próxima tela, escolha o app ou a pasta.' : 'Vai para a pasta de downloads do navegador.';
  const depois = fora ? '' : modo === 'documento' && temJanela ? ' Depois, Salvar grava direto nesse arquivo.' : ` Uma cópia fica em ${nomePasta(pasta || DIRS.docs)}, no Cais.`;
  const pintar = () => {
    const ap = onde.value === 'aparelho';
    ok.textContent = ap && temJanela ? 'Escolher Pasta…' : verbo;
    dica.textContent = ap ? passo + depois : 'Fica guardado neste navegador, dentro do Cais.'; dica.classList.remove('erro');
  };
  onde.addEventListener('change', pintar); pintar();
  const f = folha({ classe: 'folha-salvar', win, presa: modo === 'captura' },
    titulo ? h('b.folha-titulo', titulo) : null, itens ? null : h('label.folha-linha', h('span', `${verbo} como:`), campo), h('label.folha-linha', h('span', 'Onde:'), onde),
    tipo ? h('label.folha-linha', h('span', 'Formato:'), tipo) : null, dica, botoes(modo === 'captura' ? botao('Descartar', () => f.fechar(null), '.perigo.esq') : botao('Cancelar', () => f.fechar(null)), ok));
  f.caixa.addEventListener('submit', async (e) => {
    e.preventDefault();
    const digitado = campo.value.trim().replace(/[/\\:]/g, '-'); if (!digitado && !itens) return campo.focus();
    const ext = tipo?.value || formato, conhecidas = formatos.map(([x]) => x), sua = extOf(digitado);
    const final = livre && /\.[a-z0-9]{1,8}$/i.test(digitado) ? digitado : `${sua && conhecidas.includes(sua) ? digitado.slice(0, -sua.length - 1) : digitado}${ext && `.${ext}`}`;
    if (lembrar) store.set(chave, onde.value);
    if (onde.value !== 'aparelho') return f.fechar({ nome: final, pasta: onde.value });
    if (!temJanela) return f.fechar({ nome: final, aparelho: true });
    try { f.fechar(itens ? { diretorio: await showDirectoryPicker({ mode: 'readwrite' }) } : { nome: final, handle: await showSaveFilePicker({ suggestedName: final }) }); } catch (x) {
      if (cancelou(x)) return;
      dica.textContent = semGesto(x) ? `Para escolher a pasta, clique em “Escolher Pasta…” neste ${APARELHO} (o controle pelo celular não pode abrir a janela do sistema).` : `Não foi possível: ${x.message}`;
      dica.classList.add('erro');
    }
  });
  if (!itens) setTimeout(() => { campo.focus(); campo.setSelectionRange(0, livre && nome.includes('.') ? nome.lastIndexOf('.') : nome.length); }, 60);
  return f.fim;
}

/**
 * Salvar como, para apps de documento. formatos: [[ext, rótulo]]; livre: aceita a extensão digitada (Editor de Texto).
 * Devolve o caminho onde o app deve gravar (no Cais ou /Aparelho/…), ou null se a pessoa desistir.
 */
export async function painelSalvar(op) {
  const d = await janelaSalvar(op);
  if (!d) return null;
  if (d.handle) return ligar(d.handle);
  const p = await noCais(d.pasta || op.pasta || DIRS.docs, d.nome, op.atual);
  if (d.aparelho) depoisDeGravar.add(p);
  return p;
}

const salvou = (titulo, texto, caminho) => notify(titulo, texto, 'arquivos', caminho ? { acao: () => launch('arquivos', { path: parent(caminho), selecionar: caminho }) } : {});
const falhou = (e) => { notify('Não foi possível salvar', e.message, 'arquivos'); return false; };
/** Exporta um arquivo pronto, ou salva uma cópia dele (modo 'copia'), no Cais ou numa pasta do aparelho. Devolve true se guardou. */
export async function salvarArquivo(blob, nome, { modo = 'exportar', titulo, win } = {}) {
  const e = extOf(nome), d = await janelaSalvar({ nome: e ? nome.slice(0, -e.length - 1) : nome, formatos: [[e, '']], modo, titulo, win });
  if (!d) return false;
  if (d.aparelho) return guardarNoAparelho(blob, d.nome, win);
  try {
    if (d.handle) { await gravarNo(d.handle, blob); salvou('Arquivo salvo', `“${d.handle.name}” foi salvo neste ${APARELHO}.`); return true; }
    const p = await vfs.writeFile(await noCais(d.pasta, d.nome), blob);
    salvou('Arquivo salvo', `“${baseName(p)}” está em ${nomePasta(d.pasta)}.`, p);
    return true;
  } catch (x) { return falhou(x); }
}
/** Salva uma cópia de um ou vários arquivos do Cais (nós do vfs), perguntando uma vez só onde guardar. */
export async function salvarVarios(nos, { win } = {}) {
  const l = nos.filter((n) => n.blob).map((n) => new File([n.blob], baseName(n.path), { type: n.mime || n.blob.type || guessMime(n.path) }));
  if (l.length < 2) return l.length ? salvarArquivo(l[0], l[0].name, { modo: 'copia', win }) : false;
  const d = await janelaSalvar({ itens: l.length, titulo: `Salvar cópias de ${l.length} itens`, modo: 'copia', win });
  if (!d) return false;
  try {
    if (d.aparelho) {
      if (temFolha && navigator.canShare({ files: l })) { await navigator.share({ files: l }); return true; }
      for (const x of l) { download(x, x.name); await new Promise((r) => setTimeout(r, 250)); }
      return true;
    }
    let p;
    for (const x of l) {
      if (!d.diretorio) { p = await vfs.writeFile(await noCais(d.pasta, x.name), x); continue; }
      const e = extOf(x.name), base = e ? x.name.slice(0, -e.length - 1) : x.name; let nome = x.name, i = 1;
      while (await d.diretorio.getFileHandle(nome).catch((z) => z.name !== 'NotFoundError')) nome = `${base} ${++i}${e && `.${e}`}`; // nunca substitui o que já está na pasta
      await gravarNo(await d.diretorio.getFileHandle(nome, { create: true }), x);
    }
    salvou('Arquivos salvos', `${l.length} itens estão em ${d.diretorio ? `“${d.diretorio.name}”, neste ${APARELHO}` : nomePasta(d.pasta)}.`, p);
    return true;
  } catch (x) { return cancelou(x) ? false : falhou(x); }
}
/**
 * Foto, áudio ou vídeo que acabou de ser gravado. Já entra no Cais antes da pergunta, para nada se perder; a janela dá o
 * nome e o lugar, e Descartar manda para a Lixeira. Devolve o caminho no Cais, ou null se foi descartado.
 */
export async function salvarCaptura(blob, nome, pasta, win) {
  const p = await vfs.writeFile(await vfs.uniqueName(pasta, nome), blob), e = extOf(p);
  const d = await janelaSalvar({ nome: baseName(p).slice(0, -e.length - 1), formatos: [[e, '']], modo: 'captura', pasta, win });
  if (d === undefined) return p;
  if (!d) { await vfs.trash(p); return null; }
  const q = await noCais(d.pasta || pasta, d.nome, p);
  if (q !== p) await vfs.move(p, q);
  if (d.handle) await gravarNo(d.handle, blob).then(() => salvou('Arquivo salvo', `“${d.handle.name}” foi salvo neste ${APARELHO}.`), falhou);
  else if (d.aparelho) await guardarNoAparelho(blob, d.nome, win);
  else salvou('Arquivo salvo', `“${baseName(q)}” está em ${nomePasta(d.pasta)}.`, q);
  return q;
}
Object.assign(sys, { salvarArquivo, salvarVarios, salvarCaptura });

/** Arquivo do Office aberto no Cais: ao salvar, substituir o original ou fazer uma cópia? → 'substituir' | 'copia' | null */
export async function painelSubstituir(caminho, programa, perdas = [], win = wm.focused) {
  if (ocupada(win)) return null;
  return aviso(win, `Substituir “${baseName(caminho)}”?`,
    perdas.length ? `O original tem itens que o Cais não guarda e que vão sumir: ${perdas.join(', ')}.` : `O Cais mantém a formatação, mas alguns recursos avançados do ${programa} podem mudar. Na dúvida, salve uma cópia.`,
    [['Cancelar', null], ['Substituir', 'substituir'], ['Salvar uma Cópia…', 'copia', '.primary']]);
}
const painelAlterado = (nome) => aviso(wm.focused, `“${nome}” foi alterado por outro programa`, 'Se você substituir, o que foi mudado fora do Cais se perde.', [['Cancelar', false], ['Substituir', true, '.primary']]);

// Fechar um documento com alterações (opts.documento da janela: { nome(), alterado(), salvar() }) pergunta sempre do mesmo jeito.
wm.aoFecharAlterado = async (win) => {
  const d = win.opts.documento;
  wm.restore(win);
  if (ocupada(win)) return;
  const r = await aviso(win, `Deseja salvar as alterações feitas em “${d.nome()}”?`, 'Se você não salvar, elas se perdem.', [['Não Salvar', 'nao', '.perigo.esq'], ['Cancelar', null], ['Salvar', 'salvar', '.primary']]);
  if (r === 'nao') wm.close(win, { force: true });
  else if (r) { await d.salvar(); if (!d.alterado()) wm.close(win); }
};
// Fechar ou recarregar a página do navegador com documento alterado também avisa (aí só o navegador pode perguntar).
addEventListener('beforeunload', (e) => { if (!wm.saindo && [...wm.windows.values()].some((w) => w.opts.documento?.alterado())) e.preventDefault(); });

// Sem a janela do sistema: o app grava no Cais, e o arquivo é oferecido ao aparelho logo em seguida.
const depoisDeGravar = new Set();
vfs.aposGravar = (p, blob) => { if (depoisDeGravar.delete(p)) guardarNoAparelho(blob, baseName(p)); };
/** Celular e navegadores sem a janela do sistema: folha de compartilhar ou pasta de downloads. Devolve true se entregou. */
async function guardarNoAparelho(blob, nome, win = wm.focused) {
  const arquivo = new File([blob], nome, { type: blob.type || guessMime(nome) });
  if (!temFolha || !navigator.canShare({ files: [arquivo] })) { download(blob, nome); return true; }
  const tentar = () => navigator.share({ files: [arquivo] }).then(() => true);
  try { return await tentar(); } catch (e) {
    if (cancelou(e)) return false;
    if (!semGesto(e)) { download(blob, nome); return true; }
  }
  // O navegador exige um toque novo para abrir a folha (gerar o arquivo demorou mais que o permitido).
  const f = folha({ classe: 'folha-aviso', win }, h('b', `“${nome}” está pronto`), h('p', `Escolha onde guardar ${neste}.`), botoes(botao('Cancelar', () => f.fechar(false)), botao('Baixar', () => { download(blob, nome); f.fechar(true); }),
    botao('Escolher Onde…', async () => { try { f.fechar(await tentar()); } catch (e) { if (!cancelou(e)) { download(blob, nome); f.fechar(true); } } }, '.primary')));
  return !!(await f.fim);
}

// ------------------------------------------------------------------ abrir
/** Abre a janela de arquivos do aparelho e devolve o caminho do escolhido, ou null. */
export async function escolherNoAparelho(exts = []) {
  if (temJanela) { const [hd] = await showOpenFilePicker(exts.length ? { types: [{ description: 'Arquivos deste app', accept: { 'application/octet-stream': exts.map((e) => `.${e}`) } }] } : {}); return ligar(hd); }
  const [f] = await pickFiles({ multiple: false, accept: isIOS ? '' : exts.map((e) => `.${e}`).join(',') }); // o iOS apaga da lista as extensões que não conhece
  if (!f) return null;
  if (exts.length && !exts.includes(extOf(f.name).toLowerCase())) throw new Error(`este app não abre “${f.name}”`);
  const p = await vfs.uniqueName(DIRS.docs, f.name);
  await vfs.writeFile(p, f);
  return p;
}

/**
 * Painel "Abrir": arquivos do Cais que o app entende e o botão para procurar nas pastas do aparelho.
 * vazia: janela nova, ainda sem uso (galeria de modelos), que dá lugar ao arquivo aberto.
 */
export async function painelAbrir(appId, exts, vazia) {
  if (ocupada()) return null;
  const todos = (await vfs.all()).filter((n) => n.type === 'file' && !n.path.startsWith(DIRS.trash) && exts.includes(extOf(n.path).toLowerCase())).sort((a, b) => b.mtime - a.mtime);
  let sel = todos[0]?.path;
  const lista = h('div.folha-lista', { role: 'listbox', tabindex: 0 }), busca = h('input.field', { type: 'search', placeholder: 'Buscar no Cais', 'aria-label': 'Buscar' });
  const ok = h('button.btn.primary', { type: 'submit' }, 'Abrir'), dica = h('p.folha-dica');
  const visiveis = () => todos.filter((n) => baseName(n.path).toLowerCase().includes(busca.value.trim().toLowerCase())).slice(0, 200);
  const pintar = () => {
    const v = visiveis(); if (!v.some((n) => n.path === sel)) sel = v[0]?.path; ok.disabled = !sel;
    lista.replaceChildren(...(v.length ? v.map((n) => h(`div.folha-item${n.path === sel ? '.sel' : ''}`, { role: 'option', onclick: () => { if (sel === n.path && Date.now() - toque < 420) return f.fechar(n.path); toque = Date.now(); sel = n.path; pintar(); } },
      h('span.folha-ic', { html: fileIcon(n, 'text') }), h('span.folha-nome', baseName(n.path)), h('small', displayName(n.path.slice(0, n.path.lastIndexOf('/')) || '/')), h('small', fmtDate(n.mtime)))) : [h('p.folha-vazio', todos.length ? 'Nada encontrado.' : 'Nenhum arquivo deste app no Cais ainda.')]));
  };
  let toque = 0;
  const doAparelho = h('button.folha-grande', { type: 'button', onclick: async () => {
    try { const p = await escolherNoAparelho(exts); if (p) f.fechar(p); } catch (e) {
      if (cancelou(e)) return;
      dica.textContent = semGesto(e) ? `Clique aqui usando o mouse ou o dedo neste ${APARELHO}: o controle pelo celular não pode abrir a janela do sistema.` : `Não foi possível: ${e.message}.`; dica.classList.add('erro');
    }
  } }, h('span', { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.6l2 2.2h7.4A2.5 2.5 0 0 1 21 9.7v6.8a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5z"/><path d="M12 10.5v5M9.8 12.6 12 10.4l2.2 2.2"/></svg>' }),
  h('span', h('b', `Procurar ${neste}…`), h('small', temJanela ? 'Abre as pastas do computador. Salvar grava no mesmo arquivo.' : isIOS ? 'Abre o app Arquivos, com o iCloud Drive. Uma cópia entra no Cais.' : 'Abre as pastas do aparelho. Uma cópia entra no Cais.')));
  const f = folha({ classe: 'folha-abrir' }, h('b.folha-titulo', `Abrir no ${apps.get(appId)?.name || 'Cais'}`), doAparelho, dica, h('div.folha-sub', h('span', 'Arquivos no Cais'), busca), lista, botoes(botao('Cancelar', () => f.fechar(null)), ok));
  busca.addEventListener('input', pintar);
  f.caixa.addEventListener('submit', (e) => { e.preventDefault(); if (sel) f.fechar(sel); });
  f.caixa.addEventListener('keydown', (e) => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const v = visiveis(); const i = v.findIndex((n) => n.path === sel); sel = v[Math.max(0, Math.min(v.length - 1, i + d))]?.path; pintar(); lista.querySelector('.sel')?.scrollIntoView({ block: 'nearest' }); });
  pintar();
  setTimeout(() => (todos.length ? lista : doAparelho).focus(), 60);
  const p = await f.fim;
  if (p) { launch(appId, { path: p }); if (vazia) wm.close(vazia); }
  return p;
}

// Pede ao navegador para não apagar os arquivos do Cais quando faltar espaço (o Firefox perguntaria: deixa quieto).
if (!/Firefox/.test(UA)) navigator.storage?.persist?.().catch(() => {});
