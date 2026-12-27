// Catálogo dos apps vindos do PMOS. Cada app fica num módulo próprio, carregado só na primeira vez que é aberto.
// Não coloque lógica de app aqui: só registro (nome, pasta do Launchpad, extensões, ícone).
import { register } from '../../core.js';
import { registerIcon, registerFileType, tile } from '../../icons.js';
import { notify } from '../../system.js';

const S = (d, w = 5, extra = '') => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
const ICONES = {
  'ia-projetos': () => tile('#818cf8', '#4338ca', '<rect x="24" y="38" width="52" height="36" rx="6" fill="#fff"/><path d="M40 38v-6a5 5 0 0 1 5-5h10a5 5 0 0 1 5 5v6" fill="none" stroke="#fff" stroke-width="5"/><path d="M24 52h52" stroke="#c7d2fe" stroke-width="3"/><path d="M70 16l2.6 6.4L79 25l-6.4 2.6L70 34l-2.6-6.4L61 25l6.4-2.6z" fill="#fde047"/>'),
  tarefas: () => tile('#7dd3fc', '#0369a1', '<rect x="24" y="24" width="52" height="52" rx="8" fill="#fff"/><path d="M33 38l4 4 7-8M33 56l4 4 7-8" fill="none" stroke="#0284c7" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M50 40h18M50 58h18" stroke="#94a3b8" stroke-width="4.5" stroke-linecap="round"/>'),
  kanban: () => tile('#c4b5fd', '#6d28d9', '<rect x="22" y="24" width="16" height="52" rx="4" fill="#fff" fill-opacity=".35"/><rect x="42" y="24" width="16" height="52" rx="4" fill="#fff" fill-opacity=".35"/><rect x="62" y="24" width="16" height="52" rx="4" fill="#fff" fill-opacity=".35"/><rect x="24.5" y="27" width="11" height="13" rx="2.5" fill="#fff"/><rect x="24.5" y="43" width="11" height="10" rx="2.5" fill="#fff"/><rect x="44.5" y="27" width="11" height="17" rx="2.5" fill="#fff"/><rect x="64.5" y="27" width="11" height="9" rx="2.5" fill="#fff"/><rect x="64.5" y="39" width="11" height="13" rx="2.5" fill="#fff"/><rect x="64.5" y="55" width="11" height="9" rx="2.5" fill="#fff"/>'),
  gantt: () => tile('#6ee7b7', '#047857', '<path d="M26 22v56M44 22v56M62 22v56" stroke="#fff" stroke-opacity=".35" stroke-width="2.5"/><rect x="24" y="28" width="26" height="9" rx="4.5" fill="#fff"/><rect x="36" y="42" width="30" height="9" rx="4.5" fill="#fff"/><rect x="50" y="56" width="22" height="9" rx="4.5" fill="#fff"/><path d="M70 70l5 5-5 5-5-5z" fill="#fde047"/>'),
  todo: () => tile('#fda4af', '#be123c', `<circle cx="50" cy="50" r="24" fill="none" stroke="#fff" stroke-width="6"/>${S('M39 51l8 8 16-18', 6)}`),
  checklist: () => tile('#fcd34d', '#d97706', '<rect x="28" y="22" width="44" height="58" rx="7" fill="#fff"/><rect x="40" y="17" width="20" height="10" rx="4" fill="#fff" stroke="#d97706" stroke-width="2.5"/><path d="M35 40l3 3 5-6M35 54l3 3 5-6M35 68l3 3 5-6" fill="none" stroke="#d97706" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M48 41h16M48 55h16M48 69h12" stroke="#cbd5e1" stroke-width="3.5" stroke-linecap="round"/>'),
  habitos: () => tile('#f9a8d4', '#be185d', '<path d="M51 20c4 11 16 15 16 32a17 17 0 0 1-34 0c0-9 5-13 7-19 3 4 5 5 7 4 2-5 1-11 4-17z" fill="#fff"/><path d="M50 50c3 5 8 7 8 14a8 8 0 0 1-16 0c0-6 5-8 8-14z" fill="#f472b6"/>'),
  timer: () => tile('#94a3b8', '#1e293b', `<circle cx="50" cy="56" r="23" fill="none" stroke="#fff" stroke-width="5.5"/>${S('M50 56V42M50 56l9 6', 5)}${S('M42 24h16M50 24v8M68 34l4-4', 5)}`),
  swot: () => tile('#ffffff', '#e2e8f0', '<rect x="22" y="22" width="26" height="26" rx="6" fill="#34c759"/><rect x="52" y="22" width="26" height="26" rx="6" fill="#ff3b30"/><rect x="22" y="52" width="26" height="26" rx="6" fill="#007aff"/><rect x="52" y="52" width="26" height="26" rx="6" fill="#ff9500"/><text x="35" y="41" text-anchor="middle" font-family="-apple-system,Helvetica" font-weight="800" font-size="16" fill="#fff">F</text><text x="65" y="41" text-anchor="middle" font-family="-apple-system,Helvetica" font-weight="800" font-size="16" fill="#fff">F</text><text x="35" y="71" text-anchor="middle" font-family="-apple-system,Helvetica" font-weight="800" font-size="16" fill="#fff">O</text><text x="65" y="71" text-anchor="middle" font-family="-apple-system,Helvetica" font-weight="800" font-size="16" fill="#fff">A</text>'),
  sipoc: () => tile('#67e8f9', '#0e7490', ['S', 'I', 'P', 'O', 'C'].map((l, i) => `<path d="M${19 + i * 12.6} 36h10l5 14-5 14h-10l5-14z" fill="#fff" fill-opacity="${1 - i * 0.12}"/>`).join('') + '<text x="50" y="84" text-anchor="middle" font-family="-apple-system,Helvetica" font-weight="800" font-size="13" fill="#fff">SIPOC</text>'),
  okr: () => tile('#fca5a5', '#b91c1c', '<circle cx="48" cy="52" r="26" fill="#fff"/><circle cx="48" cy="52" r="17" fill="#ef4444"/><circle cx="48" cy="52" r="8.5" fill="#fff"/><path d="M48 52l22-22M64 28l8-2-2 8" fill="none" stroke="#1f2937" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  pdca: () => tile('#86efac', '#15803d', ['P', 'D', 'C', 'A'].map((l, i) => { const a = (i * Math.PI) / 2 - Math.PI / 4, x = 50 + 18 * Math.cos(a), y = 50 + 18 * Math.sin(a); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="#fff" fill-opacity="${i % 2 ? 0.85 : 1}"/><text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="middle" font-family="-apple-system,Helvetica" font-weight="800" font-size="14" fill="#15803d">${l}</text>`; }).join('')),
  '5w2h': () => tile('#fdba74', '#c2410c', '<text x="50" y="50" text-anchor="middle" font-family="-apple-system,Helvetica" font-weight="900" font-size="25" fill="#fff">5W</text><text x="50" y="74" text-anchor="middle" font-family="-apple-system,Helvetica" font-weight="900" font-size="25" fill="#ffedd5">2H</text>'),
  ishikawa: () => tile('#93c5fd', '#1d4ed8', S('M20 50h52M72 50l-9-7M72 50l-9 7', 5) + S('M34 50L26 32M50 50L42 32M34 50L26 68M50 50L42 68', 4)),
  pareto: () => tile('#d8b4fe', '#7e22ce', '<rect x="24" y="36" width="11" height="38" rx="3" fill="#fff"/><rect x="39" y="50" width="11" height="24" rx="3" fill="#fff"/><rect x="54" y="60" width="11" height="14" rx="3" fill="#fff"/><rect x="69" y="66" width="8" height="8" rx="2.5" fill="#fff"/><path d="M29 34c12-8 26-12 46-13" fill="none" stroke="#fde047" stroke-width="4" stroke-linecap="round"/>'),
  rnc: () => tile('#fca5a5', '#991b1b', '<path d="M50 22l30 54H20z" fill="#fff" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M50 42v17" stroke="#dc2626" stroke-width="6.5" stroke-linecap="round"/><circle cx="50" cy="69" r="3.8" fill="#dc2626"/>'),
  dmaic: () => tile('#7dd3fc', '#1d4ed8', ['#007aff', '#30b0c7', '#ff9500', '#af52de', '#34c759'].map((c, i) => `<rect x="${14 + i * 15}" y="${30 + (i % 2) * 0}" width="13" height="40" rx="4" fill="#fff" fill-opacity="${.55 + i * .1}"/><text x="${20.5 + i * 15}" y="55" text-anchor="middle" font-family="-apple-system,Helvetica" font-weight="900" font-size="13" fill="${c}">${'DMAIC'[i]}</text>`).join('') + '<path d="M22 78h56" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M72 73l6 5-6 5" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>'),
  'mapa-mental': () => tile('#fef08a', '#ca8a04', '<path d="M50 50L28 30M50 50L72 30M50 50L26 66M50 50L74 66" stroke="#fff" stroke-width="4"/><rect x="36" y="42" width="28" height="16" rx="8" fill="#fff"/><circle cx="27" cy="29" r="7.5" fill="#fff"/><circle cx="73" cy="29" r="7.5" fill="#fff"/><circle cx="25" cy="67" r="7.5" fill="#fff"/><circle cx="75" cy="67" r="7.5" fill="#fff"/>'),
  bpmn: () => tile('#cbd5e1', '#334155', '<circle cx="24" cy="50" r="6.5" fill="none" stroke="#fff" stroke-width="3.5"/><path d="M31 50h7" stroke="#fff" stroke-width="3.5"/><rect x="38" y="41" width="20" height="18" rx="4" fill="#fff"/><path d="M58 50h6" stroke="#fff" stroke-width="3.5"/><path d="M72 42l8 8-8 8-8-8z" fill="#fff"/>'),
  contratos: () => tile('#5eead4', '#0f766e', '<path d="M30 20h28l12 12v46a4 4 0 0 1-4 4H30a4 4 0 0 1-4-4V24a4 4 0 0 1 4-4z" fill="#fff"/><path d="M36 38h26M36 47h26M36 56h16" stroke="#99f6e4" stroke-width="3.5" stroke-linecap="round"/><path d="M36 72c4-6 7-6 8 0s5 3 8-2 5 2 10 0" fill="none" stroke="#0f766e" stroke-width="3.5" stroke-linecap="round"/>'),
  indicadores: () => tile('#a5b4fc', '#3730a3', '<path d="M22 64a28 28 0 1 1 56 0" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="10"/><path d="M22 64a28 28 0 0 1 42-24" fill="none" stroke="#fff" stroke-width="10"/><path d="M50 64l14-14" stroke="#fde047" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="64" r="5" fill="#fff"/>'),
  curriculo: () => tile('#f1f5f9', '#94a3b8', '<rect x="24" y="20" width="52" height="62" rx="7" fill="#fff"/><circle cx="38" cy="38" r="8" fill="#64748b"/><path d="M27 58c2-8 20-8 22 0" fill="#64748b"/><path d="M54 34h16M54 42h12M31 66h38M31 74h28" stroke="#94a3b8" stroke-width="3.5" stroke-linecap="round"/>'),
  paint: () => tile('#fda4af', '#e11d48', '<path d="M50 22c-17 0-30 12-30 27s13 27 24 27c6 0 5-6 3-9-3-4 0-9 5-9h8c12 0 20-7 20-16 0-12-13-20-30-20z" fill="#fff"/><circle cx="35" cy="42" r="4.5" fill="#3b82f6"/><circle cx="47" cy="33" r="4.5" fill="#22c55e"/><circle cx="61" cy="37" r="4.5" fill="#f59e0b"/><circle cx="33" cy="55" r="4.5" fill="#a855f7"/>'),
  frequencia: () => tile('#bbf7d0', '#16a34a', '<rect x="24" y="22" width="52" height="56" rx="7" fill="#fff"/><path d="M24 36h52M42 22v56" stroke="#bbf7d0" stroke-width="3"/><path d="M47 48l4 4 7-8M47 64l4 4 7-8" fill="none" stroke="#16a34a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="33" cy="50" r="4" fill="#16a34a"/><circle cx="33" cy="66" r="4" fill="#16a34a"/>'),
  diario: () => tile('#fde68a', '#b45309', '<path d="M50 32c-8-7-20-8-28-5v46c8-3 20-2 28 5 8-7 20-8 28-5V27c-8-3-20-2-28 5z" fill="#fff"/><path d="M50 32v46" stroke="#fcd34d" stroke-width="3.5"/><path d="M29 40c5-1 10 0 15 3M56 43c5-3 10-4 15-3M29 52c5-1 10 0 15 3M56 55c5-3 10-4 15-3" stroke="#d97706" stroke-width="3" fill="none" stroke-linecap="round"/>'),
  'base-curricular': () => tile('#7dd3fc', '#0369a1', '<path d="M50 20l30 14-30 14-30-14z" fill="#fff"/><path d="M20 48l30 14 30-14M20 62l30 14 30-14" fill="none" stroke="#fff" stroke-width="5" stroke-linejoin="round"/>'),
};

// id, nome, pasta do Launchpad, [extensões], rótulo no ícone do arquivo, cor, módulo
const APPS = [
  ['ia-projetos', 'Projetos', 'Projetos', ['iaproj'], 'PROJ', '#4f46e5', () => import('./ia-projetos.js')],
  ['tarefas', 'Tarefas', 'Projetos', ['tasks'], 'TAR', '#0284c7', () => import('./tarefas.js')],
  ['kanban', 'Kanban', 'Projetos', ['kanban'], 'KAN', '#6d28d9', () => import('./kanban.js')],
  ['gantt', 'Gantt', 'Projetos', ['gantt'], 'GAN', '#047857', () => import('./gantt.js')],
  ['todo', 'To-Do Avançado', 'Projetos', ['todo'], 'TODO', '#be123c', () => import('./todo.js')],
  ['checklist', 'Checklist', 'Projetos', ['checklist'], 'CHK', '#d97706', () => import('./checklist.js')],
  ['habitos', 'Hábitos', 'Projetos', ['habitos'], 'HAB', '#be185d', () => import('./habitos.js')],
  ['timer', 'Timer', 'Utilitários', [], '', '#1e293b', () => import('./timer.js')],
  ['swot', 'SWOT', 'Qualidade e Processos', ['swot'], 'SWOT', '#0f766e', () => import('./swot.js')],
  ['sipoc', 'SIPOC', 'Qualidade e Processos', ['sipoc'], 'SIPO', '#0e7490', () => import('./sipoc.js')],
  ['okr', 'OKRs', 'Qualidade e Processos', ['okr'], 'OKR', '#b91c1c', () => import('./okr.js')],
  ['pdca', 'PDCA', 'Qualidade e Processos', ['pdca'], 'PDCA', '#15803d', () => import('./pdca.js')],
  ['5w2h', '5W2H', 'Qualidade e Processos', ['5w2h'], '5W2H', '#c2410c', () => import('./5w2h.js')],
  ['dmaic', 'DMAIC', 'Qualidade e Processos', ['dmaic'], 'DMAIC', '#1d4ed8', () => import('./dmaic.js')],
  ['ishikawa', 'Ishikawa', 'Qualidade e Processos', ['ishikawa'], 'ISHI', '#1d4ed8', () => import('./ishikawa.js')],
  ['pareto', 'Pareto', 'Qualidade e Processos', ['pareto'], 'PAR', '#7e22ce', () => import('./pareto.js')],
  ['rnc', 'RNC', 'Qualidade e Processos', ['ncr'], 'RNC', '#991b1b', () => import('./rnc.js')],
  ['mapa-mental', 'Mapa Mental', 'Qualidade e Processos', ['mindmap', 'wosmm'], 'MAPA', '#a16207', () => import('./mapa-mental.js')],
  ['bpmn', 'BPMN', 'Qualidade e Processos', ['bpmn'], 'BPMN', '#334155', () => import('./bpmn.js')],
  ['contratos', 'Contratos', 'Gestão', ['contract'], 'CTR', '#0f766e', () => import('./contratos.js')],
  ['indicadores', 'Indicadores', 'Gestão', ['indicadores'], 'KPI', '#3730a3', () => import('./indicadores.js')],
  ['curriculo', 'Currículo', 'Gestão', ['curriculo', 'cv'], 'CV', '#475569', () => import('./curriculo.js')],
  ['paint', 'Paint', 'Utilitários', [], '', '#e11d48', () => import('./paint.js')],
  ['frequencia', 'Frequência e Notas', 'Educação', ['stracker'], 'NOTA', '#16a34a', () => import('./frequencia.js')],
  ['diario', 'Diário de Classe', 'Educação', ['cjournal'], 'DIÁR', '#b45309', () => import('./diario.js')],
  ['base-curricular', 'Base Curricular', 'Educação', ['curriculum'], 'BASE', '#0369a1', () => import('./base-curricular.js')],
];

// Só aparecem os apps com o módulo pronto.
const PRONTOS = new Set(['dmaic', 'bpmn', 'indicadores', 'contratos', 'curriculo', 'paint', 'frequencia', 'diario', 'base-curricular', '5w2h', 'mapa-mental', 'ishikawa', 'okr', 'pareto', 'pdca', 'rnc', 'sipoc', 'gantt', 'ia-projetos', 'tarefas', 'kanban', 'todo', 'checklist', 'habitos', 'timer', 'swot']);

for (const [id, name, pasta, exts, rotulo, cor, carregar] of APPS) {
  if (!PRONTOS.has(id)) continue;
  registerIcon(id, ICONES[id]);
  for (const e of exts) registerFileType(e, rotulo, cor);
  register({
    id, name, pasta, exts, launchpad: true,
    launch(args = {}) {
      return carregar().then(async (m) => {
        const d = m.default;
        if (typeof d.launch === 'function') return d.launch(args, this);
        const { abrirDocumento } = await import('./kit.js');
        return abrirDocumento(d, args, this);
      }).catch((e) => { console.error(e); notify(name, /Failed to fetch|import/i.test(String(e)) ? 'Este app ainda está sendo preparado.' : `Não foi possível abrir: ${e.message}`, id); });
    },
    menus: (win) => win?.data?.menus?.() || {},
  });
}
