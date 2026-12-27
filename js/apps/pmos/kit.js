// Kit dos apps de documento vindos do PMOS: janela, título, salvar/abrir (.kanban, .gantt…), menus, exportar e modelos.
// Cada app é um módulo que exporta por padrão um objeto "def" (ver o modelo em swot.js e o guia LEIA-ME-PMOS.md).
import { h } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs, name as baseName, parent } from '../../vfs.js';
import { launch } from '../../core.js';
import { painelAbrir } from '../../aparelho.js';
import { bigBtn, btnSalvar, entregar, menuEm, imprimir, notify, galeria, pedirNome, semExt } from '../escritorio/comum.js';

/**
 * Abre uma janela de documento.
 * def: {
 *   id, nome, ext, nomeDoc ('Nova análise'), largura, altura,
 *   vazio() → estado inicial,
 *   ler(texto) → estado            (texto = conteúdo do arquivo do PMOS; lance erro se não for válido)
 *   gravar(estado) → objeto JSON   (mesmo formato do getData() do app no PMOS; pode ter chaves extras "cais")
 *   modelos?: [{ nome, desc?, preview (html), estado: () => estado }]
 *   rascunho?(caminho) → o arquivo foi criado sozinho e ainda não tem nome escolhido (To-Do e Hábitos: ver biblioteca em kanban.js)
 *   gravou?(caminho)
 *   ia?: { dica, exemplo, regras, ajustar?(estado) → estado } (o botão IA gera ou completa o documento no formato do arquivo; ia: false tira o botão)
 *   montar(ctx) → { barra?: [botões bigBtn], render(), imprimir?() → html, exportar?: [{label, action}], menus?: () => ({...}) }
 * }
 * ctx: { win, root, estado (get/set), mudou(), salvar(como), gravar() (sem perguntar nada), notificar(texto), arquivo, titulo(texto?) }
 */
export async function abrirDocumento(def, args = {}, app) {
  const { path, modelo } = args;
  if (path) {
    const aberta = wm.windowsOf(app.id).find((w) => w.data.path === path);
    if (aberta) { wm.restore(aberta); return aberta; }
  }
  let estado = def.vazio();
  let sujo = false, arquivo = null, sugestao = null;
  const root = h(`div.pm-app.pm-${def.id}`);
  const toolbar = h('div.of-toolbar');
  const win = wm.open({
    app, title: def.nomeDoc || def.nome, width: def.largura || 1000, height: def.altura || 680, tall: true, toolbar, content: root,
    noScroll: true, minWidth: 420, minHeight: 300, documento: { nome: () => nomeAtual(), alterado: () => sujo, salvar: () => salvar() },
  });
  const nomeAtual = () => (arquivo ? semExt(arquivo) : sugestao || def.nomeDoc || def.nome);
  const titulo = (t) => { if (t) sugestao = t; win.setTitle(`${nomeAtual()}${sujo ? ' — Editado' : ''}`); };
  const ctx = {
    win, root, app,
    get estado() { return estado; },
    set estado(v) { estado = v; },
    get arquivo() { return arquivo; },
    mudou() { if (!sujo) { sujo = true; titulo(); } },
    salvar: (como) => salvar(como),
    gravar: () => gravar(),
    notificar: (t) => notify(def.nome, t, app.id),
    titulo,
  };
  const ui = def.montar(ctx) || {};

  const texto = () => JSON.stringify(def.gravar(estado), null, 2);
  async function gravar(p = arquivo) {
    try { await vfs.writeFile(p, new Blob([texto()], { type: 'application/json' })); } catch (e) { notify(def.nome, `Não foi possível salvar: ${e.message}`, app.id); return false; }
    arquivo = p; sujo = false; win.data.path = p; titulo(); def.gravou?.(p);
    return true;
  }
  async function salvar(como = false) {
    const rascunho = !!arquivo && def.rascunho?.(arquivo), antigo = arquivo;
    if (arquivo && !como && !rascunho) return gravar();
    const p = await pedirNome(nomeAtual(), def.ext, { atual: arquivo, win });
    if (!p || !(await gravar(p))) return false;
    if (rascunho && p !== antigo) { await vfs.del(antigo); vfs.emit('change', parent(antigo)); } // o rascunho mudou de nome ou de lugar
    if (rascunho) def.nomeou(p);
    return true;
  }
  function carregar(txt, nome) {
    try { estado = def.ler(txt); } catch (e) { notify(def.nome, `Não foi possível abrir ${nome}: ${e.message}`, app.id); return false; }
    ui.render?.();
    return true;
  }
  const exportar = () => {
    const nome = nomeAtual();
    return [
      ui.imprimir ? { label: 'PDF…', action: () => imprimir(ui.imprimir(), nome) } : null,
      ...(ui.exportar || []),
      { label: `Arquivo do PMOS (.${def.ext})`, action: () => entregar(new Blob([texto()], { type: 'application/json' }), `${nome}.${def.ext}`) },
      ui.imprimir ? { sep: true } : null,
      ui.imprimir ? { label: 'Imprimir…', action: () => imprimir(ui.imprimir(), nome) } : null,
    ].filter(Boolean);
  };
  const btnExportar = bigBtn('share', 'Exportar', (e) => menuEm(e.currentTarget, exportar()));
  // IA: a mesma em todos os apps. Manda o formato do arquivo (o primeiro modelo) e devolve um documento nesse formato.
  // O exemplo que vai à IA é o modelo mais completo (o primeiro costuma ser "Em branco", e lista vazia não mostra o formato de cada item).
  function exemploIA() {
    const fmt = (e) => JSON.stringify(def.gravar(e));
    const op = (def.modelos || []).map((m) => { try { return fmt(m.estado()); } catch { return ''; } }).filter((t) => t && t.length < 20000);
    return op.sort((a, b) => b.length - a.length)[0] || fmt(def.vazio());
  }
  async function comIA() {
    const { painelIA, perguntar } = await import('../../ia.js'), { aviso } = await import('./kanban.js');
    const fmt = (e) => JSON.stringify(def.gravar(e)), vazio = fmt(def.vazio()), atual = fmt(estado), exemplo = exemploIA();
    const hoje = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), cfg = def.ia || {};
    await painelIA(win, {
      titulo: `${def.nome} com IA`, dica: cfg.dica || 'Diga o assunto e o que deve entrar. A IA monta o documento, e você revisa.', exemplo: cfg.exemplo, atual: atual !== vazio,
      async executar({ texto, imagem, completar }) {
        const sistema = `Você preenche arquivos do app "${def.nome}" (arquivo .${def.ext}), um app de gestão. Responda SOMENTE com um objeto JSON no MESMO formato do exemplo abaixo: as mesmas chaves, os mesmos tipos e o mesmo aninhamento; não invente chaves. Escreva em português do Brasil, com frases curtas e concretas, sem dados pessoais reais. Hoje é ${hoje}: use datas a partir de hoje, no mesmo formato do exemplo. Onde o exemplo tem ids, crie ids novos e únicos e mantenha coerentes as referências entre eles. Troque todo o conteúdo do exemplo pelo assunto pedido. ${cfg.regras || ''}\n\nExemplo do formato:\n${exemplo}`;
        const pedido = completar ? `Arquivo atual:\n${atual}\n\nDevolva o arquivo inteiro, alterado ou completado conforme o pedido, mantendo o que o pedido não manda mudar.\n\nPedido: ${texto}` : `Pedido: ${texto}`;
        let novo = def.ler(JSON.stringify(await perguntar({ sistema, texto: pedido, imagem, exemplo })));
        if (cfg.ajustar) novo = cfg.ajustar(novo, { completar }); // o app corrige o que o modelo costuma errar
        win.body.querySelector('.of-gallery')?.remove(); // a galeria de modelos cobria o documento criado pela IA
        const antes = estado; estado = novo; ui.render?.(); ctx.mudou();
        aviso(root, completar ? 'Documento atualizado pela IA' : 'Documento criado pela IA', 'Desfazer', () => { estado = antes; ui.render?.(); });
      },
    });
  }
  const btnIA = def.ia === false ? null : bigBtn('<path d="M9.5 2.8l1.5 4.2 4.2 1.5-4.2 1.5-1.5 4.2L8 10 3.8 8.5 8 7z"/><path d="M15 12.3l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>', 'IA', () => comIA());
  toolbar.append(...(ui.barra || []), ...(btnIA ? [btnIA] : []), h('span.of-tsep'), btnSalvar(() => salvar()), btnExportar);

  const abrirOutro = (vazia) => painelAbrir(app.id, [...new Set([def.ext, ...(app.exts || []), 'json'])], vazia);
  win.data.menus = () => ({
    Arquivo: [
      { label: 'Novo', shortcut: '⌥N', action: () => launch(app.id) },
      { label: 'Abrir…', shortcut: '⌥O', action: () => abrirOutro() },
      { sep: true },
      btnIA ? { label: 'Gerar com IA…', action: () => comIA() } : null,
      { sep: true },
      { label: 'Salvar', shortcut: '⌥S', action: () => salvar() },
      { label: 'Salvar como…', shortcut: '⇧⌥S', action: () => salvar(true) },
      { label: 'Exportar', submenu: exportar() },
      { sep: true },
      ui.imprimir ? { label: 'Imprimir…', shortcut: '⌥P', action: () => imprimir(ui.imprimir(), arquivo ? semExt(arquivo) : def.nome) } : null,
      ui.imprimir ? { sep: true } : null,
      { label: 'Fechar Janela', shortcut: '⌥W', action: () => wm.close(win) },
    ].filter(Boolean),
    ...(ui.menus?.() || {}),
  });
  root.addEventListener('keydown', (e) => {
    const mod = e.metaKey || e.ctrlKey || e.altKey;
    if (mod && e.code === 'KeyO') { e.preventDefault(); abrirOutro(); } else if (mod && e.code === 'KeyS') { e.preventDefault(); salvar(e.shiftKey); }
    else if (mod && e.code === 'KeyP' && ui.imprimir) { e.preventDefault(); imprimir(ui.imprimir(), def.nome); }
  });

  if (path) {
    const node = await vfs.get(path);
    const ok = node && carregar(await node.blob.text(), baseName(path));
    if (ok) { arquivo = path; win.data.path = path; sujo = false; titulo(); }
    else { ui.render?.(); }
  } else if (modelo) {
    const m = (def.modelos || []).find((x) => x.nome === modelo);
    estado = m ? m.estado() : def.vazio(); ui.render?.(); titulo();
  } else {
    ui.render?.(); titulo();
    if (def.modelos?.length) {
      galeria(win, { titulo: 'Escolha um modelo', modelos: def.modelos, abrir: () => abrirOutro(win) }).then((m) => {
        if (m?.estado) { estado = m.estado(); ui.render?.(); }
        ui.foco?.();
      });
    } else ui.foco?.();
  }
  return win;
}

/** Coloca o CSS do app uma vez só (evita mexer no index.html). */
const estilos = new Set();
export function estilo(id, css) {
  if (estilos.has(id)) return;
  estilos.add(id);
  document.head.append(h('style', { 'data-app': id }, css));
}

/** Edição de texto no lugar: input que vira texto quando perde o foco. */
export function campoTexto(valor, aoMudar, { placeholder = '', classe = 'pm-inline', aoEnter } = {}) {
  const i = h(`input.${classe}`, { value: valor ?? '', placeholder, spellcheck: true });
  i.addEventListener('input', () => aoMudar(i.value));
  i.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (aoEnter) aoEnter(i); else i.blur(); } });
  return i;
}
export function areaTexto(valor, aoMudar, { placeholder = '', linhas = 3 } = {}) {
  const t = h('textarea.pm-field', { placeholder, rows: linhas });
  t.value = valor ?? '';
  t.addEventListener('input', () => aoMudar(t.value));
  return t;
}
export function dataBR(iso) { if (!iso) return ''; const d = new Date(`${String(iso).slice(0, 10)}T12:00:00`); return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('pt-BR'); }
export const hojeISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const novoId = (p = 'id') => `${p}_${Math.random().toString(36).slice(2, 10)}`;
export { h, notify, imprimir, menuEm, bigBtn };
