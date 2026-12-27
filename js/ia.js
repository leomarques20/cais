// IA do Cais: o mesmo painel em todos os apps. O pedido vai ao servidor do Cais (/api/ia), que chama a IA da Z.AI (GLM).
// Texto vai ao GLM-4.7-Flash; foto (OCR) ou pedido gráfico (visual: true) vai ao GLM-4.6V-Flash.
// Na versão sem servidor (GitHub Pages) o pedido vai direto deste aparelho à Z.AI, com a chave que a pessoa guardou em
// Ajustes › Inteligência Artificial. A chave fica só neste navegador (localStorage) e nunca vai para o site.
import { h } from './util.js';
import { semServidor } from './net.js';
import { wm } from './wm.js';
import { folha, botoes, botao, ocupada } from './aparelho.js';

export const ICONE_IA = '<path d="M9.5 2.8l1.5 4.2 4.2 1.5-4.2 1.5-1.5 4.2L8 10 3.8 8.5 8 7z"/><path d="M15 12.3l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>';
let ligada = null;
/** O servidor tem a chave da IA? (pergunta uma vez por sessão) */
export const iaLigada = () => (semServidor ? Promise.resolve(!!chaveIA()) : (ligada ||= fetch('/api/ia').then((r) => r.json()).then((j) => !!j.ligada).catch(() => false)));

// ------------------------------------------------------------------ versão sem servidor: chamada direta à Z.AI
const CHAVE = 'cais.zai.chave', ZAI_URL = 'https://api.z.ai/api/paas/v4/chat/completions', TEXTO = 'glm-4.7-flash', VISAO = 'glm-4.6v-flash';
export const chaveIA = () => localStorage.getItem(CHAVE) || '';
export const guardarChaveIA = (v) => { const k = String(v || '').replace(/\s+/g, ''); if (k) localStorage.setItem(CHAVE, k); else localStorage.removeItem(CHAVE); };
const jsonValido = (t) => {
  const s = String(t).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  for (const c of [s, s.slice(s.search(/[[{]/), Math.max(s.lastIndexOf('}'), s.lastIndexOf(']')) + 1)]) { try { JSON.parse(c); return c; } catch { /* tenta o próximo */ } }
  return null;
};
/** O mesmo que a rota /api/ia do servidor faz, aqui no navegador: escolhe o modelo, confere o JSON e tenta de novo. */
async function direto({ sistema, texto, imagem, json, visual }) {
  const chave = chaveIA();
  if (!chave) throw new Error('A IA precisa da sua chave da Z.AI. Abra Ajustes › Inteligência Artificial.');
  const foto = imagem?.dados && /^image\/(png|jpe?g|webp)$/.test(imagem.tipo || '') ? imagem : null, modelo = foto || visual ? VISAO : TEXTO;
  const sis = [sistema ? String(sistema).slice(0, 100000) : '', json ? 'Responda só com um objeto JSON válido, sem texto antes ou depois e sem cercas de código.' : ''].filter(Boolean).join('\n\n');
  const conteudo = foto ? [{ type: 'image_url', image_url: { url: `data:${foto.tipo};base64,${foto.dados}` } }, { type: 'text', text: texto }] : texto;
  let ultimo = '', extra = '', rede = 0;
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    let r, j;
    try {
      r = await fetch(ZAI_URL, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${chave}` }, signal: AbortSignal.timeout(150000), body: JSON.stringify({
        model: modelo, temperature: extra ? 0.2 : 0.4, thinking: { type: 'disabled' },
        messages: [...(sis ? [{ role: 'system', content: sis + extra }] : []), { role: 'user', content: conteudo }],
        ...(json && modelo === TEXTO ? { response_format: { type: 'json_object' } } : {}),
      }) });
      j = await r.json().catch(() => ({}));
    } catch (e) {
      // A Z.AI responde à checagem de segurança do navegador (CORS) só em parte das vezes; quando responde, o navegador guarda
      // por uma hora. Repetir é barato: o pedido em si nem chega a sair. Não conta como tentativa.
      if (e.name !== 'TimeoutError' && navigator.onLine !== false && rede++ < 12) { tentativa--; await new Promise((ok) => setTimeout(ok, 350)); continue; }
      ultimo = e.name === 'TimeoutError' ? 'A IA demorou demais.' : 'Sem conexão com a Z.AI.'; continue;
    }
    if (r.status === 401) throw new Error('A Z.AI recusou a chave. Confira a chave em Ajustes › Inteligência Artificial.');
    if (!r.ok) { ultimo = j.error?.message || `erro ${r.status}`; if (r.status !== 429 && r.status < 500) break; await new Promise((ok) => setTimeout(ok, 2500)); continue; }
    const c = j.choices?.[0], t = typeof c?.message?.content === 'string' ? c.message.content : (c?.message?.content || []).map((x) => x.text || '').join('');
    if (!t?.trim()) { ultimo = c?.finish_reason === 'sensitive' ? 'A IA recusou o pedido.' : 'A IA não respondeu.'; continue; }
    if (!json) return t;
    const limpo = jsonValido(t);
    if (limpo) return limpo;
    ultimo = 'a IA devolveu dados num formato inválido';
    extra = '\n\nATENÇÃO: a resposta anterior veio com JSON inválido. Confira vírgulas, aspas e chaves antes de responder.';
  }
  throw new Error(`A IA não conseguiu responder: ${ultimo}`);
}

/** Lê o JSON da resposta, mesmo que venha entre ```json … ``` ou com texto em volta. */
export function lerJSON(t) {
  const s = String(t).replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
  try { return JSON.parse(s); } catch { /* procura o primeiro objeto */ }
  const i = s.search(/[[{]/), j = Math.max(s.lastIndexOf('}'), s.lastIndexOf(']'));
  if (i < 0 || j < i) throw new Error('a IA não devolveu dados no formato esperado');
  return JSON.parse(s.slice(i, j + 1));
}

/** Pergunta à IA. json: a resposta é um objeto (padrão) ou texto. imagem: { tipo, dados (base64) }. visual: usa o modelo de imagem mesmo sem foto. */
export async function perguntar({ sistema, texto, imagem, json = true, exemplo, visual = false }) {
  if (semServidor) { const t = await direto({ sistema, texto, imagem, json, visual }); return json ? lerJSON(t) : t; }
  const r = await fetch('/api/ia', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sistema, texto, imagem, json, exemplo, visual }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro || `erro ${r.status}`);
  return json ? lerJSON(j.texto) : j.texto;
}

/** Foto reduzida para até 1600 px, em JPEG, pronta para ir à IA. */
async function prepararFoto(arq) {
  const b = await createImageBitmap(arq), k = Math.min(1, 1600 / Math.max(b.width, b.height)), c = h('canvas', { width: Math.round(b.width * k), height: Math.round(b.height * k) }), g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height);
  const url = c.toDataURL('image/jpeg', 0.85);
  return { tipo: 'image/jpeg', dados: url.slice(url.indexOf(',') + 1), url };
}

/**
 * Painel da IA, preso à janela. executar({ texto, imagem, completar }) faz o trabalho; enquanto isso o painel mostra "Gerando…",
 * e um erro aparece no próprio painel. atual: o documento já tem conteúdo (oferece "Completar este").
 */
export async function painelIA(win, { titulo, dica, exemplo, foto = true, atual = false, executar }) {
  if (ocupada(win)) return;
  const campo = h('textarea.field.ia-campo', { rows: 6, placeholder: exemplo || 'Descreva o que você quer.', 'aria-label': 'Pedido para a IA' });
  const aviso = h('p.folha-dica'), ok = h('button.btn.primary', { type: 'submit' }, 'Gerar');
  let imagem = null, completar = false;
  const previa = h('div.ia-foto', { hidden: true }), entrada = h('input', { type: 'file', accept: 'image/*', hidden: true });
  entrada.onchange = async () => { const f = entrada.files[0]; if (!f) return; try { imagem = await prepararFoto(f); previa.hidden = false; previa.replaceChildren(h('img', { src: imagem.url, alt: '' }), h('span', f.name), h('button.btn', { type: 'button', onclick: () => { imagem = null; previa.hidden = true; } }, 'Tirar')); } catch { aviso.textContent = 'Não consegui ler essa imagem.'; aviso.classList.add('erro'); } };
  const modos = atual ? h('div.segmented.ia-modo', ...[['Criar novo', false], ['Completar este', true]].map(([t, v]) => { const b = h(`button${v === completar ? '.on' : ''}`, { type: 'button' }, t); b.onclick = () => { completar = v; modos.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); }; return b; })) : null;
  const f = folha({ classe: 'folha-ia', win },
    h('b.folha-titulo', titulo), dica ? h('p.ia-texto', dica) : null, modos, campo, previa,
    h('p.ia-privacidade', semServidor ? 'O pedido vai deste aparelho direto para a Z.AI (GLM), com a sua chave. Não escreva dados pessoais nem sigilosos.' : 'O pedido vai para a IA da Z.AI (GLM). Não escreva dados pessoais nem sigilosos.'), aviso,
    botoes(foto ? botao('Usar uma Foto…', () => entrada.click(), '.esq') : null, botao('Cancelar', () => f.fechar(null)), ok), entrada);
  f.caixa.addEventListener('submit', async (e) => {
    e.preventDefault();
    const texto = campo.value.trim();
    if (!texto && !imagem) return campo.focus();
    ok.disabled = true; ok.textContent = 'Gerando…'; aviso.classList.remove('erro'); aviso.textContent = 'Isso pode levar até um minuto.';
    try { await executar({ texto: texto || 'Recrie o que aparece na imagem.', imagem: imagem && { tipo: imagem.tipo, dados: imagem.dados }, completar }); f.fechar(true); } catch (x) {
      ok.disabled = false; ok.textContent = 'Tentar de Novo'; aviso.textContent = x.message; aviso.classList.add('erro');
    }
  });
  f.caixa.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey || e.altKey)) { e.preventDefault(); f.caixa.requestSubmit(); } });
  setTimeout(() => campo.focus(), 60);
  if (!(await iaLigada())) {
    if (semServidor) { aviso.replaceChildren('A IA precisa da sua chave da Z.AI. ', h('button.btn', { type: 'button', onclick: () => { f.fechar(null); import('./core.js').then((m) => m.launch('ajustes', { page: 'ia' })); } }, 'Abrir Ajustes')); }
    else aviso.textContent = 'A IA ainda não foi ligada no servidor do Cais.';
    aviso.classList.add('erro');
  }
  return f.fim;
}
export { wm };
