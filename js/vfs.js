// Sistema de arquivos do Cais, guardado no IndexedDB do navegador.
// Cada nó: { path, type: 'dir'|'file', mime, size, mtime, blob?, trashedFrom? }
import { Emitter } from './util.js';

const DB = 'cais-fs', STORE = 'nodes';
export const DIRS = { desktop: '/Mesa', docs: '/Documentos', downloads: '/Downloads', images: '/Imagens', videos: '/Vídeos', audio: '/Gravações', trash: '/.Lixeira' };

class VFS extends Emitter {
  async init() {
    this.db = await new Promise((ok, fail) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'path' });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => fail(r.error);
    });
    if (!(await this.get('/'))) {
      await this.put({ path: '/', type: 'dir', mtime: Date.now() });
      for (const p of Object.values(DIRS)) await this.put({ path: p, type: 'dir', mtime: Date.now() });
      await this.writeFile(`${DIRS.docs}/Bem-vindo.txt`,
        'Bem-vindo ao Cais!\n\nArraste arquivos para a Mesa ou use Importar no app Arquivos.\nEles ficam guardados neste aparelho, dentro do navegador.\n\nAtalhos: ⌥Espaço abre a Busca, ⌃↑ mostra as Mesas, ⌥Tab troca de app.\n');
      await this.writeFile(`${DIRS.desktop}/Leia-me.txt`, 'Dê dois cliques (ou dois toques) para abrir.\n');
    }
  }
  tx(mode = 'readonly') { return this.db.transaction(STORE, mode).objectStore(STORE); }
  req(r) { return new Promise((ok, fail) => { r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); }); }
  /** Caminhos /Aparelho/… são arquivos do computador ligados ao Cais (js/aparelho.js). */
  doAparelho(p) { return this.aparelho && p.startsWith(this.aparelho.raiz); }
  get(path) { path = norm(path); return this.doAparelho(path) ? this.aparelho.get(path) : this.req(this.tx().get(path)); }
  put(node) { return this.req(this.tx('readwrite').put(node)); }
  del(path) { return this.req(this.tx('readwrite').delete(path)); }
  all() { return this.req(this.tx().getAll()); }

  async list(dir) {
    dir = norm(dir);
    const pre = dir === '/' ? '/' : dir + '/';
    return (await this.all()).filter((n) => n.path !== dir && n.path.startsWith(pre) && !n.path.slice(pre.length).includes('/'))
      .sort((a, b) => (a.type === b.type ? name(a.path).localeCompare(name(b.path), 'pt-BR', { numeric: true }) : a.type === 'dir' ? -1 : 1));
  }
  async exists(p) { return !!(await this.get(p)); }
  async mkdir(p) {
    p = norm(p);
    if (await this.exists(p)) throw new Error('Já existe um item com esse nome.');
    await this.put({ path: p, type: 'dir', mtime: Date.now() });
    this.emit('change', parent(p));
    return p;
  }
  async writeFile(p, data, mime) {
    p = norm(p);
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime || guessMime(p) });
    if (this.doAparelho(p)) return this.aparelho.writeFile(p, blob);
    await this.put({ path: p, type: 'file', mime: blob.type || guessMime(p), size: blob.size, mtime: Date.now(), blob });
    this.emit('change', parent(p));
    this.aposGravar?.(p, blob);
    return p;
  }
  async readText(p) { const n = await this.get(p); return n?.blob ? n.blob.text() : ''; }
  async uniqueName(dir, wanted) {
    const dot = wanted.lastIndexOf('.');
    const base = dot > 0 ? wanted.slice(0, dot) : wanted, ext = dot > 0 ? wanted.slice(dot) : '';
    let n = 1, cand = wanted;
    while (await this.exists(join(dir, cand))) cand = `${base} ${++n}${ext}`;
    return join(dir, cand);
  }
  async importFiles(dir, files) {
    const out = [];
    for (const f of files) out.push(await this.writeFile(await this.uniqueName(dir, f.name), f, f.type));
    return out;
  }
  async move(from, to) {
    from = norm(from); to = norm(to);
    if (from === to) return to;
    if (to.startsWith(from + '/')) throw new Error('Não dá para mover uma pasta para dentro dela mesma.');
    if (await this.exists(to)) throw new Error('Já existe um item com esse nome.');
    const nodes = (await this.all()).filter((n) => n.path === from || n.path.startsWith(from + '/'));
    for (const n of nodes) { await this.del(n.path); await this.put({ ...n, path: to + n.path.slice(from.length), mtime: n.path === from ? Date.now() : n.mtime }); }
    this.emit('change', parent(from)); this.emit('change', parent(to));
    return to;
  }
  async trash(p) {
    const dest = await this.uniqueName(DIRS.trash, name(p));
    await this.move(p, dest);
    const n = await this.get(dest); n.trashedFrom = p; await this.put(n);
    this.emit('change', DIRS.trash);
  }
  async restore(p) { const n = await this.get(p); return this.move(p, await this.uniqueName(parent(n.trashedFrom || `${DIRS.docs}/x`), name(n.trashedFrom || p))); }
  async emptyTrash() {
    for (const n of await this.all()) if (n.path.startsWith(DIRS.trash + '/')) await this.del(n.path);
    this.emit('change', DIRS.trash);
  }
  async search(q) {
    q = q.toLowerCase();
    return (await this.all()).filter((n) => n.path !== '/' && !n.path.startsWith(DIRS.trash) && name(n.path).toLowerCase().includes(q)).slice(0, 20);
  }
  async usage() {
    const est = await navigator.storage?.estimate?.().catch(() => null);
    const files = (await this.all()).filter((n) => n.type === 'file');
    return { used: files.reduce((a, n) => a + (n.size || 0), 0), count: files.length, quota: est?.quota, total: est?.usage };
  }
}

export const norm = (p) => ('/' + String(p).split('/').filter(Boolean).join('/'));
export const name = (p) => norm(p).split('/').pop() || '/';
export const parent = (p) => { const a = norm(p).split('/'); a.pop(); return a.join('/') || '/'; };
export const join = (d, n) => norm(`${d}/${n}`);
export const ext = (p) => { const n = name(p); const i = n.lastIndexOf('.'); return i > 0 ? n.slice(i + 1).toLowerCase() : ''; };
export const displayName = (p) => ({ '/Mesa': 'Mesa', '/.Lixeira': 'Lixeira', '/': 'Cais' }[norm(p)] || name(p));

export function guessMime(p) {
  const e = ext(p);
  return ({ txt: 'text/plain', md: 'text/markdown', json: 'application/json', csv: 'text/csv', html: 'text/html', js: 'text/javascript', css: 'text/css',
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', heic: 'image/heic',
    pdf: 'application/pdf', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', m4v: 'video/mp4',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ods: 'application/vnd.oasis.opendocument.spreadsheet', cdoc: 'application/x-cais-doc', cplan: 'application/x-cais-planilha', capr: 'application/x-cais-apresentacao',
    mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', ogg: 'audio/ogg', weba: 'audio/webm' })[e] || 'application/octet-stream';
}

/** Qual app abre um arquivo. */
export function kindOf(node) {
  if (node.type === 'dir') return 'dir';
  const m = node.mime || guessMime(node.path);
  if (m.startsWith('image/')) return 'image';
  if (m === 'application/pdf') return 'pdf';
  if (m.startsWith('video/')) return 'video';
  if (m.startsWith('audio/')) return 'audio';
  if (m.startsWith('text/') || ['application/json'].includes(m) || ['txt', 'md', 'csv', 'json', 'log', 'js', 'css', 'html'].includes(ext(node.path))) return 'text';
  return 'other';
}

export const vfs = new VFS();
