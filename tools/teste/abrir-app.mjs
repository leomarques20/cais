// Abre o Cais num Chrome sem janela, inicia um app (ou abre um arquivo) e tira uma captura.
// Uso:
//   node tools/teste/abrir-app.mjs --app kanban --saida /tmp/kanban.png
//   node tools/teste/abrir-app.mjs --arquivo ~/Downloads/x.kanban --saida /tmp/x.png
//   node tools/teste/abrir-app.mjs --app swot --script passos.js --saida /tmp/s.png   (passos.js roda na página: async, pode usar await)
// Opções: --porta 8195 (sobe um servidor próprio nessa porta se não houver um), --largura 1440 --altura 900,
//         --escuro (tema escuro), --espera 1500 (ms antes da captura)
// Imprime erros do console e da página. Código de saída 1 se houver erro.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, arr) => {
  if (a.startsWith('--')) acc.push([a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true]);
  return acc;
}, []));
const porta = Number(args.porta || 8195);
const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const base = `http://localhost:${porta}`;

async function servidorPronto() { try { const r = await fetch(`${base}/saude`); return r.ok; } catch { return false; } }
let srv = null;
if (!(await servidorPronto())) {
  srv = spawn(process.execPath, [resolve(raiz, 'server/server.js')], { env: { ...process.env, PORT: String(porta), CAIS_SSH_KEY: 'teste-local' }, stdio: 'ignore' });
  for (let i = 0; i < 50 && !(await servidorPronto()); i++) await new Promise((r) => setTimeout(r, 100));
}

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(args.largura || 1440), height: Number(args.altura || 900) }, deviceScaleFactor: 1, colorScheme: args.escuro ? 'dark' : 'light' });
const page = await ctx.newPage();
const erros = [];
page.on('console', (m) => { if (m.type() === 'error') erros.push(`console: ${m.text()}`); });
page.on('pageerror', (e) => erros.push(`página: ${e.message}`));
await page.addInitScript((escuro) => {
  localStorage.setItem('cais.visto', '1');
  const s = JSON.parse(localStorage.getItem('cais.settings.v1') || '{}');
  s.appearance = escuro ? 'escuro' : 'claro';
  localStorage.setItem('cais.settings.v1', JSON.stringify(s));
}, !!args.escuro);
await page.goto(`${base}/?modo=desktop`);
await page.waitForSelector('#dock .dock-item', { timeout: 15000 });
await page.evaluate(() => document.querySelector('.pair-hint button')?.click());

if (args.arquivo) {
  const caminho = resolve(String(args.arquivo).replace(/^~/, process.env.HOME));
  const b64 = readFileSync(caminho).toString('base64');
  await page.evaluate(async ({ b64, nome }) => {
    const { vfs } = await import('/js/vfs.js');
    const core = await import('/js/core.js');
    const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const p = `/Documentos/${nome}`;
    await vfs.writeFile(p, new Blob([bin]));
    await core.openPath(p);
  }, { b64, nome: basename(caminho) });
} else if (args.app) {
  await page.evaluate(async (id) => { const core = await import('/js/core.js'); core.launch(id); }, String(args.app));
}
await page.waitForTimeout(Number(args.espera || 1500));
if (args.script) {
  const codigo = readFileSync(resolve(String(args.script)), 'utf8');
  try {
    const saida = await page.evaluate(`(async () => { ${codigo} })()`);
    if (saida !== undefined) console.log('script:', typeof saida === 'string' ? saida : JSON.stringify(saida, null, 1));
  } catch (e) { erros.push(`script: ${e.message}`); }
  await page.waitForTimeout(600);
}
await page.evaluate(() => document.querySelectorAll('.pair-hint').forEach((e) => e.remove()));
if (args.saida) await page.screenshot({ path: String(args.saida) });
await browser.close();
srv?.kill();
if (erros.length) { console.log(erros.join('\n')); process.exit(1); }
console.log('ok, sem erros no console');
