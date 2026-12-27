import { h, clamp, pickFiles } from '../../util.js';
import { wm } from '../../wm.js';
import { vfs, DIRS, name as baseName } from '../../vfs.js';
import { launch } from '../../core.js';
import { showMenu } from '../../system.js';
import { estilo, bigBtn, menuEm, imprimir, notify } from './kit.js';
import { group, select, escHTML, ico, btnSalvar, entregar, semExt, galeria, pedirNome, lib } from '../escritorio/comum.js';
import { areaAuto, aviso, estiloComum, estreita, historico, ib, plural, segmentos, teclas, topoDetalhes } from './kanban.js';

// ================================================================= tipos do BPMN 2.0
const NS = {
  bpmn: 'http://www.omg.org/spec/BPMN/20100524/MODEL', bpmndi: 'http://www.omg.org/spec/BPMN/20100524/DI', dc: 'http://www.omg.org/spec/DD/20100524/DC',
  di: 'http://www.omg.org/spec/DD/20100524/DI', xsi: 'http://www.w3.org/2001/XMLSchema-instance',
  bioc: 'http://bpmn.io/schema/bpmn/biocolor/1.0', color: 'http://www.omg.org/spec/BPMN/non-normative/color/1.0',
};
const XMLNS = 'http://www.w3.org/2000/xmlns/';
// tipo: [família, nome, largura, altura, prefixo do id]
const ev = (n) => ['evento', n, 36, 36, 'Event'], at = (n, w = 120, a = 80) => ['atividade', n, w, a, 'Activity'], gw = (n) => ['gateway', n, 50, 50, 'Gateway'];
const TIPOS = {
  startEvent: ev('Evento de início'), intermediateCatchEvent: ev('Evento intermediário'), intermediateThrowEvent: ev('Evento intermediário'), boundaryEvent: ev('Evento de borda'), endEvent: ev('Evento de fim'),
  task: at('Tarefa'), userTask: at('Tarefa de usuário'), serviceTask: at('Tarefa de serviço'), manualTask: at('Tarefa manual'), scriptTask: at('Tarefa de script'),
  businessRuleTask: at('Regra de negócio'), sendTask: at('Tarefa de envio'), receiveTask: at('Tarefa de recebimento'), callActivity: at('Atividade de chamada'),
  subProcess: at('Subprocesso'), transaction: at('Transação'), adHocSubProcess: at('Subprocesso ad hoc'),
  exclusiveGateway: gw('Decisão exclusiva'), parallelGateway: gw('Decisão paralela'), inclusiveGateway: gw('Decisão inclusiva'), eventBasedGateway: gw('Decisão por evento'), complexGateway: gw('Decisão complexa'),
  dataObjectReference: ['dado', 'Objeto de dados', 36, 50, 'DataObjectReference'], dataStoreReference: ['dado', 'Depósito de dados', 50, 50, 'DataStoreReference'],
  dataInput: ['dado', 'Entrada de dados', 36, 50, 'DataInput'], dataOutput: ['dado', 'Saída de dados', 36, 50, 'DataOutput'],
  textAnnotation: ['nota', 'Anotação', 130, 46, 'TextAnnotation'], group: ['grupo', 'Grupo', 300, 200, 'Group'],
  participant: ['pool', 'Piscina', 720, 240, 'Participant'], lane: ['raia', 'Raia', 690, 120, 'Lane'],
};
const SUBS = ['subProcess', 'transaction', 'adHocSubProcess'], TAREFAS = ['task', 'userTask', 'manualTask', 'serviceTask', 'scriptTask', 'businessRuleTask', 'sendTask', 'receiveTask'];
const GATEWAYS = ['exclusiveGateway', 'parallelGateway', 'inclusiveGateway', 'eventBasedGateway', 'complexGateway'];
const LIGACOES = ['sequenceFlow', 'messageFlow', 'association', 'dataInputAssociation', 'dataOutputAssociation'];
const ARTEFATOS = ['association', 'group', 'textAnnotation'];
const GATILHO = {
  '': 'Nenhum', message: 'Mensagem', timer: 'Temporizador', conditional: 'Condicional', signal: 'Sinal', error: 'Erro', escalation: 'Escalonamento', compensate: 'Compensação', link: 'Ligação',
  cancel: 'Cancelamento', terminate: 'Término',
};
const GATILHOS = {
  startEvent: ['', 'message', 'timer', 'conditional', 'signal'], endEvent: ['', 'message', 'signal', 'error', 'escalation', 'compensate', 'cancel', 'terminate'],
  boundaryEvent: ['timer', 'message', 'error', 'conditional', 'signal', 'escalation', 'compensate', 'cancel'],
  intermediateThrowEvent: ['', 'message', 'signal', 'escalation', 'compensate', 'link'], intermediateCatchEvent: ['message', 'timer', 'conditional', 'signal', 'link'],
};
// Mesmas cores do bpmn.io, para o arquivo abrir igual em outros modeladores.
const PALETA = [['', 'Padrão'], ['#BBDEFB|#0D4372', 'Azul'], ['#C8E6C9|#205022', 'Verde'], ['#FFF3C4|#7A5C00', 'Amarelo'], ['#FFE0B2|#6B3C00', 'Laranja'], ['#FFCDD2|#831311', 'Vermelho'], ['#E1BEE7|#5B176D', 'Roxo'], ['#E5E5EA|#48484A', 'Cinza']];

const filho = (el, ns, nome) => [...(el?.children || [])].find((c) => c.localName === nome && c.namespaceURI === ns);
const filhos = (el, ns, nome) => [...(el?.children || [])].filter((c) => c.localName === nome && c.namespaceURI === ns);
const num = (v) => Math.round(v * 100) / 100;
const centro = (f) => ({ x: f.x + f.w / 2, y: f.y + f.h / 2 });
const contem = (c, p, m = 0) => p.x >= c.x - m && p.x <= c.x + c.w + m && p.y >= c.y - m && p.y <= c.y + c.h + m;
const cruza = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const uniao = (l) => {
  if (!l.length) return null;
  const x = Math.min(...l.map((r) => r.x)), y = Math.min(...l.map((r) => r.y));
  return { x, y, w: Math.max(...l.map((r) => r.x + r.w)) - x, h: Math.max(...l.map((r) => r.y + r.h)) - y };
};
const definicao = (el) => [...el.children].find((c) => c.localName.endsWith('EventDefinition'));
const ehFluxo = (f) => ['evento', 'atividade', 'gateway'].includes(f.fam);

function lerXML(texto) {
  const doc = new DOMParser().parseFromString(String(texto).replace(/^﻿/, '').trim(), 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('o XML está com erro');
  if (doc.documentElement.localName !== 'definitions' || doc.documentElement.namespaceURI !== NS.bpmn) throw new Error('não é um arquivo BPMN 2.0');
  return doc;
}
function identar(el, n = 0) {
  const nos = [...el.childNodes];
  if (!el.children.length || el.getAttribute('xml:space') === 'preserve' || nos.some((k) => (k.nodeType === 3 && k.data.trim()) || k.nodeType === 4)) return;
  for (const k of nos) if (k.nodeType === 3) k.remove();
  for (const k of [...el.childNodes]) { el.insertBefore(el.ownerDocument.createTextNode(`\n${'  '.repeat(n + 1)}`), k); if (k.nodeType === 1) identar(k, n + 1); }
  el.append(`\n${'  '.repeat(n)}`);
}

/**
 * O XML é o próprio modelo: cada edição mexe só nos nós envolvidos, e extensões, atributos e elementos que o app não conhece continuam no arquivo.
 * f = formas desenhadas (id → forma), l = ligações (id → ligação), sem = todos os elementos do BPMN por id.
 */
class Diagrama {
  constructor(xml, n = 0) { this.doc = lerXML(xml); this.n = n; this.ler(); }
  get raiz() { return this.doc.documentElement; }

  pre(ns, atributo = false) {
    const r = this.raiz, p = r.lookupPrefix(ns);
    if (p) return `${p}:`;
    if (!atributo && r.lookupNamespaceURI(null) === ns) return '';
    let q = Object.keys(NS).find((k) => NS[k] === ns);
    while (r.lookupNamespaceURI(q)) q += '_';
    r.setAttributeNS(XMLNS, `xmlns:${q}`, ns);
    return `${q}:`;
  }
  novo(ns, nome, atr = {}) {
    const el = this.doc.createElementNS(ns, this.pre(ns) + nome);
    for (const [k, v] of Object.entries(atr)) if (v != null) el.setAttribute(k, v);
    return el;
  }
  id(p) { let v; do v = `${p}_${Math.random().toString(36).slice(2, 9).padEnd(7, '0')}`; while (this.sem.has(v)); return v; }
  ref(q) { return q ? this.sem.get(q) || this.sem.get(q.split(':').pop()) : undefined; }
  texto() { return new XMLSerializer().serializeToString(this.doc); }
  /** XML final, com recuo e declaração UTF-8. */
  arquivo() {
    const doc = this.doc.cloneNode(true);
    identar(doc.documentElement);
    return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(doc).replace(/^\s*<\?xml[^>]*\?>\s*/, '')}\n`;
  }

  // ---------------------------------------------------------------- leitura
  ler() {
    this.sem = new Map(); this.f = new Map(); this.l = new Map();
    for (const el of this.raiz.getElementsByTagNameNS(NS.bpmn, '*')) { const id = el.getAttribute('id'); if (id) this.sem.set(id, el); }
    this.planos = [...this.raiz.getElementsByTagNameNS(NS.bpmndi, 'BPMNPlane')];
    if (!this.planos.length) {
      const alvo = filho(this.raiz, NS.bpmn, 'collaboration') || filho(this.raiz, NS.bpmn, 'process') || this.novoProcesso();
      const d = this.novo(NS.bpmndi, 'BPMNDiagram', { id: this.id('BPMNDiagram') }), p = this.novo(NS.bpmndi, 'BPMNPlane', { id: this.id('BPMNPlane'), bpmnElement: alvo.getAttribute('id') });
      d.append(p); this.raiz.append(d); this.planos = [p];
    }
    this.n = clamp(this.n, 0, this.planos.length - 1);
    this.plano = this.planos[this.n];
    for (const di of this.plano.children) {
      const el = this.ref(di.getAttribute('bpmnElement'));
      if (!el) continue;
      if (di.localName === 'BPMNShape') this.lerForma(di, el); else if (di.localName === 'BPMNEdge') this.lerLigacao(di, el);
    }
    for (const l of this.l.values()) this.aparar(l);
  }
  caixa(di) {
    const b = filho(di, NS.dc, 'Bounds'), v = b && ['x', 'y', 'width', 'height'].map((k) => parseFloat(b.getAttribute(k)));
    return v && v.every(Number.isFinite) ? { x: v[0], y: v[1], w: v[2], h: v[3] } : null;
  }
  lerForma(di, el) {
    const c = this.caixa(di), t = el.localName, rot = this.caixa(filho(di, NS.bpmndi, 'BPMNLabel'));
    if (!c || (!TIPOS[t] && !/Task|Activity|Process|Node|Choreography/.test(t))) return null;
    const f = { id: el.getAttribute('id'), t, fam: TIPOS[t]?.[0] || 'atividade', el, di, ...c, rot: rot?.w > 0 ? rot : null, exp: di.getAttribute('isExpanded') === 'true', vert: di.getAttribute('isHorizontal') === 'false' };
    if (f.fam === 'pool') f.exp = !!this.ref(el.getAttribute('processRef'));
    this.f.set(f.id, f);
    return f;
  }
  pontas(el) {
    const dado = /^data(In|Out)putAssociation$/.exec(el.localName);
    const id = (q) => this.ref(q?.trim())?.getAttribute('id') || null;
    if (!dado) return [id(el.getAttribute('sourceRef')), id(el.getAttribute('targetRef'))];
    const dono = el.parentElement.getAttribute('id');
    return dado[1] === 'In' ? [id(filho(el, NS.bpmn, 'sourceRef')?.textContent), dono] : [dono, id(filho(el, NS.bpmn, 'targetRef')?.textContent)];
  }
  lerLigacao(di, el) {
    const pts = filhos(di, NS.di, 'waypoint').map((p) => ({ x: parseFloat(p.getAttribute('x')), y: parseFloat(p.getAttribute('y')) })).filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
    if (!LIGACOES.includes(el.localName) || pts.length < 2) return null;
    const [de, para] = this.pontas(el), rot = this.caixa(filho(di, NS.bpmndi, 'BPMNLabel'));
    const l = { id: el.getAttribute('id'), t: el.localName, el, di, de, para, pts: limpar(pts), rot: rot?.w > 0 ? rot : null };
    this.l.set(l.id, l);
    return l;
  }
  /** Alguns programas gravam as pontas no meio da forma: traz a linha até a borda. */
  aparar(l) {
    for (const [id, i] of [[l.de, 0], [l.para, l.pts.length - 1]]) {
      const f = this.f.get(id);
      if (f && ehFluxo(f) && contem(f, l.pts[i], -3)) { const viz = l.pts[i ? i - 1 : 1]; if (!contem(f, viz)) l.pts[i] = borda(f, viz, l.pts[i]); }
    }
  }
  nome(el) {
    const t = el.localName;
    if (t === 'textAnnotation') return filho(el, NS.bpmn, 'text')?.textContent || '';
    if (t === 'group') return this.ref(el.getAttribute('categoryValueRef'))?.getAttribute('value') || '';
    return el.getAttribute('name') || (t === 'dataObjectReference' && this.ref(el.getAttribute('dataObjectRef'))?.getAttribute('name')) || '';
  }
  renomear(el, v) {
    const t = el.localName;
    if (t === 'textAnnotation') { let x = filho(el, NS.bpmn, 'text'); if (!x) el.append(x = this.novo(NS.bpmn, 'text')); x.textContent = v; return; }
    if (t === 'group') {
      let cv = this.ref(el.getAttribute('categoryValueRef'));
      if (!cv && v) {
        const cat = this.novo(NS.bpmn, 'category', { id: this.id('Category') }); cv = this.novo(NS.bpmn, 'categoryValue', { id: this.id('CategoryValue') });
        cat.append(cv); this.raiz.insertBefore(cat, filho(this.raiz, NS.bpmndi, 'BPMNDiagram')); el.setAttribute('categoryValueRef', cv.getAttribute('id')); this.sem.set(cv.getAttribute('id'), cv);
      }
      cv?.setAttribute('value', v); return;
    }
    if (v) el.setAttribute('name', v); else el.removeAttribute('name');
  }
  documentacao(el, v) {
    const d = filho(el, NS.bpmn, 'documentation');
    if (v === undefined) return d?.textContent || '';
    if (!v) d?.remove(); else if (d) d.textContent = v; else { const n = this.novo(NS.bpmn, 'documentation'); n.textContent = v; el.prepend(n); }
    return v;
  }
  cor(x, v) {
    const ler = (ns, k) => x.di.getAttributeNS(ns, k) || '';
    if (v === undefined) return [ler(NS.bioc, 'fill') || ler(NS.color, 'background-color'), ler(NS.bioc, 'stroke') || ler(NS.color, 'border-color')].map((c) => (/^#[0-9a-f]{3,8}$|^[a-z]+$|^rgba?\([\d., %]+\)$/i.test(c) ? c : ''));
    const [fundo, traco] = v ? v.split('|') : [], por = (ns, k, c) => (c ? x.di.setAttributeNS(ns, this.pre(ns, true) + k, c) : x.di.removeAttributeNS(ns, k));
    por(NS.bioc, 'fill', x.pts ? '' : fundo); por(NS.bioc, 'stroke', traco); por(NS.color, 'background-color', x.pts ? '' : fundo); por(NS.color, 'border-color', traco);
    return null;
  }

  // ---------------------------------------------------------------- posição no arquivo
  por(b, r) { for (const [k, v] of [['x', r.x], ['y', r.y], ['width', r.w], ['height', r.h]]) b.setAttribute(k, num(v)); }
  rotulo(x) {
    let r = filho(x.di, NS.bpmndi, 'BPMNLabel');
    if (!x.rot) { filho(r, NS.dc, 'Bounds')?.remove(); return; }
    if (!r) x.di.append(r = this.novo(NS.bpmndi, 'BPMNLabel'));
    let b = filho(r, NS.dc, 'Bounds');
    if (!b) r.append(b = this.novo(NS.dc, 'Bounds'));
    this.por(b, x.rot);
  }
  gravar(x) {
    if (x.pts) {
      filhos(x.di, NS.di, 'waypoint').forEach((p) => p.remove());
      const rot = filho(x.di, NS.bpmndi, 'BPMNLabel');
      for (const p of x.pts) x.di.insertBefore(this.novo(NS.di, 'waypoint', { x: num(p.x), y: num(p.y) }), rot || null);
    } else this.por(filho(x.di, NS.dc, 'Bounds'), x);
    this.rotulo(x);
  }

  // ---------------------------------------------------------------- estrutura
  novoProcesso() {
    const p = this.novo(NS.bpmn, 'process', { id: this.id('Process'), isExecutable: 'false' });
    this.raiz.insertBefore(p, filho(this.raiz, NS.bpmndi, 'BPMNDiagram') || null);
    this.sem.set(p.getAttribute('id'), p);
    return p;
  }
  processo(el) { let n = el; while (n && n.localName !== 'process') n = n.parentElement; return n || null; }
  pools() { return [...this.f.values()].filter((f) => f.fam === 'pool'); }
  /** Piscina de uma forma (null quando o processo não tem piscina). */
  poolDe(f) {
    if (f.fam === 'pool') return f;
    const p = this.processo(f.el)?.getAttribute('id');
    return p ? this.pools().find((x) => this.ref(x.el.getAttribute('processRef'))?.getAttribute('id') === p) || null : null;
  }
  procDePool(p) { return this.ref(p.el.getAttribute('processRef')) || null; }
  raias(proc, dentroDe = null) {
    const base = dentroDe ? filho(dentroDe.el, NS.bpmn, 'childLaneSet') : null, conj = dentroDe ? [base].filter(Boolean) : filhos(proc, NS.bpmn, 'laneSet');
    return conj.flatMap((s) => filhos(s, NS.bpmn, 'lane')).map((el) => this.f.get(el.getAttribute('id'))).filter(Boolean).sort((a, b) => (a.vert ? a.x - b.x : a.y - b.y));
  }
  todasRaias(proc) { return [...this.f.values()].filter((f) => f.fam === 'raia' && this.processo(f.el) === proc); }
  /** Processo principal, usado quando o ponto não está em nenhuma piscina. */
  principal() {
    const alvo = this.ref(this.plano.getAttribute('bpmnElement'));
    if (alvo && alvo.localName !== 'collaboration') return alvo;
    const ps = this.pools().filter((p) => p.exp);
    return (ps[0] && this.procDePool(ps[0])) || filho(this.raiz, NS.bpmn, 'process') || this.novoProcesso();
  }
  /** Elemento que recebe o que for solto neste ponto: subprocesso aberto, processo da piscina ou o processo principal. */
  escopo(p, fora = new Set()) {
    const sub = [...this.f.values()].filter((f) => SUBS.includes(f.t) && f.exp && !fora.has(f.id) && contem(f, p)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    if (sub) return sub.el;
    const ps = this.pools().filter((x) => x.exp);
    if (!ps.length) return this.principal();
    const longe = (r) => Math.hypot(Math.max(r.x - p.x, 0, p.x - r.x - r.w), Math.max(r.y - p.y, 0, p.y - r.y - r.h));
    return this.procDePool([...ps].sort((a, b) => longe(a) - longe(b))[0]);
  }
  anexar(pai, el) {
    const art = ARTEFATOS.includes(el.localName) ? null : [...pai.children].find((c) => c.namespaceURI === NS.bpmn && ARTEFATOS.includes(c.localName));
    pai.insertBefore(el, art || null);
    if (el.getAttribute('id')) this.sem.set(el.getAttribute('id'), el);
  }
  criar(t, x, y, o = {}) {
    const [, , w, a, pre] = TIPOS[t], f = { w: o.w || w, h: o.h || a };
    const el = this.novo(NS.bpmn, t, { id: o.id || this.id(pre) }), id = el.getAttribute('id'), pai = o.pai || this.escopo({ x: x + f.w / 2, y: y + f.h / 2 });
    if (t === 'dataObjectReference') {
      const d = this.novo(NS.bpmn, 'dataObject', { id: this.id('DataObject') });
      this.anexar(pai, d); el.setAttribute('dataObjectRef', d.getAttribute('id'));
    }
    if (o.host) { el.setAttribute('attachedToRef', o.host); }
    this.anexar(pai, el);
    if (o.nome) this.renomear(el, o.nome);
    if (o.gatilho) this.gatilho({ el, t }, o.gatilho);
    return this.darForma(el, { x, y, ...f }, o.exp);
  }
  /** Desenho de um elemento que já está no XML. */
  darForma(el, r, exp = false) {
    const t = el.localName, id = el.getAttribute('id'), caixa = t === 'lane' || t === 'participant';
    const s = this.novo(NS.bpmndi, 'BPMNShape', { id: this.id(`${id}_di`), bpmnElement: id, isExpanded: SUBS.includes(t) ? String(!!exp) : null, isMarkerVisible: t === 'exclusiveGateway' ? 'true' : null, isHorizontal: caixa ? 'true' : null });
    const b = this.novo(NS.dc, 'Bounds'); s.append(b); this.por(b, r);
    this.plano.insertBefore(s, caixa ? [...this.plano.children].find((c) => !/^(lane|participant)$/.test(this.ref(c.getAttribute('bpmnElement'))?.localName)) || null : null);
    return this.lerForma(s, el);
  }
  darLinha(el, pts) {
    const id = el.getAttribute('id'), s = this.novo(NS.bpmndi, 'BPMNEdge', { id: this.id(`${id}_di`), bpmnElement: id });
    for (const p of pts) s.append(this.novo(NS.di, 'waypoint', { x: num(p.x), y: num(p.y) }));
    this.plano.append(s);
    return this.lerLigacao(s, el);
  }
  marcar(f, tag, id) {
    const antes = ['documentation', 'extensionElements', 'auditing', 'monitoring', 'categoryValueRef', 'incoming', ...(tag === 'outgoing' ? ['outgoing'] : [])], n = this.novo(NS.bpmn, tag);
    n.textContent = id; f.el.insertBefore(n, [...f.el.children].find((c) => !antes.includes(c.localName)) || null);
  }
  desmarcar(f, tag, id) { if (f) filhos(f.el, NS.bpmn, tag).filter((c) => c.textContent.trim().split(':').pop() === id).forEach((c) => c.remove()); }
  ligar(t, de, para, pts, o = {}) {
    const a = this.f.get(de), b = this.f.get(para), id = o.id || this.id(t === 'sequenceFlow' ? 'Flow' : t === 'messageFlow' ? 'MessageFlow' : t === 'association' ? 'Association' : 'DataAssociation');
    let el;
    if (t.startsWith('data')) {
      el = this.novo(NS.bpmn, t, { id });
      const dono = t === 'dataInputAssociation' ? b : a, r = this.novo(NS.bpmn, t === 'dataInputAssociation' ? 'sourceRef' : 'targetRef');
      r.textContent = t === 'dataInputAssociation' ? de : para; el.append(r);
      if (t === 'dataInputAssociation') { // o padrão exige um destino dentro da atividade
        const prop = this.novo(NS.bpmn, 'property', { id: this.id('Property'), name: '__targetRef_placeholder' }), alvo = this.novo(NS.bpmn, 'targetRef');
        alvo.textContent = prop.getAttribute('id'); el.append(alvo);
        dono.el.insertBefore(prop, [...dono.el.children].find((c) => !['documentation', 'extensionElements', 'incoming', 'outgoing', 'ioSpecification', 'property'].includes(c.localName)) || null);
      }
      dono.el.append(el); this.sem.set(id, el);
    } else {
      el = this.novo(NS.bpmn, t, { id, name: o.nome || null, sourceRef: de, targetRef: para });
      if (t === 'messageFlow') { const c = filho(this.raiz, NS.bpmn, 'collaboration'); c.insertBefore(el, [...c.children].find((x) => ARTEFATOS.includes(x.localName)) || null); this.sem.set(id, el); }
      else this.anexar(t === 'association' ? (a.fam === 'nota' ? a : b).el.parentElement : a.el.parentElement, el);
      if (t === 'sequenceFlow') { this.marcar(a, 'outgoing', id); this.marcar(b, 'incoming', id); }
    }
    return this.darLinha(el, pts);
  }
  /** Que tipo de ligação cabe entre duas formas (null = não pode). */
  podeLigar(a, b) {
    if (!a || !b || a === b || a.fam === 'raia' || b.fam === 'raia' || a.fam === 'grupo' || b.fam === 'grupo') return null;
    if (a.fam === 'nota' || b.fam === 'nota') return a.fam === b.fam ? null : 'association';
    if (a.fam === 'dado' || b.fam === 'dado') {
      const n = a.fam === 'dado' ? b : a;
      return a.fam === b.fam || n.fam === 'pool' ? null : n.fam === 'gateway' ? 'association' : a.fam === 'dado' ? 'dataInputAssociation' : 'dataOutputAssociation';
    }
    if (this.poolDe(a) !== this.poolDe(b)) return this.poolDe(a) && this.poolDe(b) && a.fam !== 'gateway' && b.fam !== 'gateway' && a.t !== 'startEvent' && b.t !== 'endEvent' ? 'messageFlow' : null;
    if (a.fam === 'pool' || b.fam === 'pool' || a.t === 'endEvent' || b.t === 'startEvent' || b.t === 'boundaryEvent' || a.el.parentElement !== b.el.parentElement) return null;
    return 'sequenceFlow';
  }
  presos(f) { return [...this.f.values()].filter((x) => x.t === 'boundaryEvent' && this.ref(x.el.getAttribute('attachedToRef')) === f.el); }
  ligacoesDe(id) { return [...this.l.values()].filter((l) => l.de === id || l.para === id); }
  /** Tudo o que anda junto: conteúdo da piscina ou do subprocesso e eventos presos na borda. */
  juntos(ids) {
    const r = new Set(), por = (f) => {
      if (!f || r.has(f.id)) return;
      if (f.fam === 'raia') { const p = this.poolDe(f); if (p) return por(p); r.add(f.id); const proc = this.processo(f.el); for (const x of this.f.values()) if (this.processo(x.el) === proc) r.add(x.id); return; }
      r.add(f.id);
      if (f.fam === 'pool') {
        const proc = this.procDePool(f);
        for (const x of this.f.values()) if ((proc && this.processo(x.el) === proc) || (['nota', 'grupo'].includes(x.fam) && x.el.parentElement.localName === 'collaboration' && contem(f, centro(x)))) por2(x);
      } else if (SUBS.includes(f.t) && f.exp) for (const x of this.f.values()) if (x !== f && f.el.contains(x.el)) por2(x);
      this.presos(f).forEach(por2);
    }, por2 = (x) => r.add(x.id);
    for (const id of ids) por(this.f.get(id));
    return r;
  }
  tirarLigacao(l) {
    if (l.t === 'sequenceFlow') {
      this.desmarcar(this.f.get(l.de), 'outgoing', l.id); this.desmarcar(this.f.get(l.para), 'incoming', l.id);
      const a = this.ref(l.de); if (a?.getAttribute('default') === l.id) a.removeAttribute('default');
    }
    if (l.t === 'dataInputAssociation') { const p = this.ref(filho(l.el, NS.bpmn, 'targetRef')?.textContent.trim()); if (p?.localName === 'property') p.remove(); }
    l.el.remove(); l.di.remove(); this.l.delete(l.id); this.sem.delete(l.id);
  }
  apagar(ids) {
    const fs = new Set();
    for (const id of ids) {
      const l = this.l.get(id), f = this.f.get(id);
      if (l) this.tirarLigacao(l); else if (f?.fam === 'raia') this.tirarRaia(f); else if (f) for (const x of this.juntos([id])) fs.add(x);
    }
    const pools = [...fs].map((id) => this.f.get(id)).filter((f) => f.fam === 'pool');
    for (const id of fs) {
      const f = this.f.get(id); if (!f) continue;
      this.ligacoesDe(id).forEach((l) => this.tirarLigacao(l));
      if (f.t === 'dataObjectReference') { const d = this.ref(f.el.getAttribute('dataObjectRef')); if (d && ![...this.sem.values()].some((x) => x !== f.el && x.isConnected && x.getAttribute('dataObjectRef') === d.getAttribute('id'))) d.remove(); }
      for (const r of [...this.raiz.getElementsByTagNameNS(NS.bpmn, 'flowNodeRef')]) if (r.textContent.trim() === id) r.remove();
      f.di.remove(); if (f.fam !== 'pool') f.el.remove(); this.f.delete(id); this.sem.delete(id);
    }
    for (const p of pools) this.tirarPool(p);
    this.limparPlanos();
  }
  tirarPool(p) {
    const proc = this.procDePool(p), colab = p.el.parentElement;
    p.el.remove(); proc?.remove();
    if (filho(colab, NS.bpmn, 'participant')) return;
    for (const l of [...this.l.values()]) if (l.t === 'messageFlow') this.tirarLigacao(l);
    const resta = filho(this.raiz, NS.bpmn, 'process') || this.novoProcesso();
    for (const x of [...colab.children]) if (ARTEFATOS.includes(x.localName)) resta.append(x);
    this.plano.setAttribute('bpmnElement', resta.getAttribute('id')); colab.remove();
  }
  /** Tira do arquivo os diagramas internos de elementos que não existem mais. */
  limparPlanos() {
    this.sem = new Map(); for (const el of this.raiz.getElementsByTagNameNS(NS.bpmn, '*')) { const id = el.getAttribute('id'); if (id) this.sem.set(id, el); }
    for (const p of this.planos) if (p !== this.plano && !this.ref(p.getAttribute('bpmnElement'))) p.parentElement.remove();
    this.planos = this.planos.filter((p) => p.isConnected); this.n = this.planos.indexOf(this.plano);
  }
  trocar(f, t, o = {}) {
    if (f.t !== t) {
      const el = this.novo(NS.bpmn, t);
      for (const a of [...f.el.attributes]) if (!(['attachedToRef', 'cancelActivity'].includes(a.name) && t !== 'boundaryEvent') && !(a.name === 'triggeredByEvent' && !SUBS.includes(t))) el.setAttributeNode(f.el.removeAttributeNode(a));
      const some = (c) => (f.fam === 'evento' && c.localName.endsWith('EventDefinition')) || (SUBS.includes(f.t) && !SUBS.includes(t) && !['documentation', 'extensionElements', 'incoming', 'outgoing'].includes(c.localName) && !/Association$|LoopCharacteristics$|^property$|^ioSpecification$/.test(c.localName));
      for (const c of [...f.el.childNodes]) if (c.nodeType !== 1 || !some(c)) el.append(c);
      f.el.replaceWith(el);
      if (SUBS.includes(f.t) && !SUBS.includes(t)) for (const x of [...this.f.values()]) if (x !== f && f.el.contains(x.el)) { this.ligacoesDe(x.id).forEach((l) => { l.di.remove(); this.l.delete(l.id); }); x.di.remove(); this.f.delete(x.id); }
      f.el = el; f.t = t; this.sem.set(f.id, el);
      if (t === 'exclusiveGateway') f.di.setAttribute('isMarkerVisible', 'true'); else f.di.removeAttribute('isMarkerVisible');
      if (f.t !== 'exclusiveGateway' && f.t !== 'inclusiveGateway' && f.t !== 'complexGateway' && f.fam === 'gateway') f.el.removeAttribute('default');
      this.limparPlanos();
    }
    if (SUBS.includes(t)) { f.exp = !!o.exp; f.di.setAttribute('isExpanded', String(f.exp)); } else f.di.removeAttribute('isExpanded');
    return f;
  }
  gatilho(f, g) {
    const d = definicao(f.el);
    if (g === undefined) return d ? d.localName.replace('EventDefinition', '') : '';
    d?.remove();
    if (!g) return '';
    const n = this.novo(NS.bpmn, `${g}EventDefinition`, { id: this.id(`${g[0].toUpperCase()}${g.slice(1)}EventDefinition`) });
    if (g === 'link') n.setAttribute('name', '');
    if (g === 'conditional') n.append(this.novo(NS.bpmn, 'condition'));
    f.el.append(n);
    return g;
  }
  /** Expressão com xsi:type, como os modeladores esperam (condição do fluxo, tempo do temporizador). */
  expressao(pai, nome, texto) {
    const e = this.novo(NS.bpmn, nome);
    e.setAttributeNS(NS.xsi, `${this.pre(NS.xsi, true)}type`, `${this.pre(NS.bpmn)}tFormalExpression`);
    e.textContent = texto; pai.append(e);
    return e;
  }
  repeticao(f, v) {
    const d = [...f.el.children].find((c) => c.localName.endsWith('LoopCharacteristics'));
    if (v === undefined) return !d ? '' : d.localName === 'standardLoopCharacteristics' ? 'ciclo' : d.getAttribute('isSequential') === 'true' ? 'sequencia' : 'paralelo';
    d?.remove();
    if (v) f.el.append(this.novo(NS.bpmn, v === 'ciclo' ? 'standardLoopCharacteristics' : 'multiInstanceLoopCharacteristics', { isSequential: v === 'sequencia' ? 'true' : null }));
    return v;
  }

  // ---------------------------------------------------------------- piscinas e raias
  /** Primeira piscina: o processo que já existe passa a morar dentro dela. */
  criarPool(x, y, nome = 'Piscina', vazia = false) {
    let colab = filho(this.raiz, NS.bpmn, 'collaboration');
    const solto = colab ? null : this.principal();
    if (!colab) {
      colab = this.novo(NS.bpmn, 'collaboration', { id: this.id('Collaboration') });
      this.raiz.insertBefore(colab, filho(this.raiz, NS.bpmn, 'process') || filho(this.raiz, NS.bpmndi, 'BPMNDiagram')); this.sem.set(colab.getAttribute('id'), colab);
      this.plano.setAttribute('bpmnElement', colab.getAttribute('id'));
    }
    const cont = solto ? [...this.f.values()] : [], u = uniao(cont), r = u ? { x: u.x - 60, y: u.y - 30, w: u.w + 100, h: Math.max(160, u.h + 60) } : { x, y, w: 720, h: vazia ? 60 : 220 };
    const raias = solto ? this.raias(solto) : [];
    if (raias.length) Object.assign(r, { x: u.x - 30, y: u.y, w: u.w + 30, h: u.h });
    const p = this.criar('participant', r.x, r.y, { w: r.w, h: r.h, pai: colab, nome: solto?.getAttribute('name') || nome });
    colab.prepend(p.el);
    if (!vazia) p.el.setAttribute('processRef', (solto || this.novoProcesso()).getAttribute('id'));
    p.exp = !vazia;
    return p;
  }
  novaRaia(proc, x, y, w, a, nome) {
    let s = filho(proc, NS.bpmn, 'laneSet');
    if (!s) { s = this.novo(NS.bpmn, 'laneSet', { id: this.id('LaneSet') }); proc.insertBefore(s, [...proc.children].find((c) => !['documentation', 'extensionElements', 'auditing', 'monitoring', 'ioSpecification', 'property'].includes(c.localName)) || null); }
    return this.criar('lane', x, y, { w, h: a, pai: s, nome });
  }
  /** Abre (ou fecha) espaço vertical: tudo o que está abaixo de y anda junto. */
  espaco(proc, y, dy, tocados) {
    const cima = this.pools().find((p) => this.procDePool(p) === proc), tetos = new Set(this.todasRaias(proc).concat(cima || []).map((r) => r.id));
    const anda = new Set([...this.f.values()].filter((f) => !tetos.has(f.id) && centro(f).y > y && (this.processo(f.el) === proc || (cima && f.fam !== 'pool' && !this.processo(f.el) && contem(cima, centro(f))))).map((f) => f.id));
    if (cima) for (const p of this.pools()) if (p !== cima && p.y >= cima.y + cima.h - 1 && p.x < cima.x + cima.w && p.x + p.w > cima.x) this.juntos([p.id]).forEach((i) => anda.add(i));
    this.deslocar(anda, 0, dy, tocados);
  }
  adicionarRaia(ref, depois, tocados) {
    const proc = ref.fam === 'pool' ? this.procDePool(ref) : this.processo(ref.el), pool = this.poolDe(ref), topo = this.raias(proc);
    const por = (r) => { tocados.add(r.id); };
    if (!topo.length) {
      const a = this.novaRaia(proc, pool.x + 30, pool.y, pool.w - 30, pool.h, 'Raia 1');
      this.espaco(proc, pool.y + pool.h, 120, tocados);
      const b = this.novaRaia(proc, pool.x + 30, pool.y + pool.h, pool.w - 30, 120, 'Raia 2');
      pool.h += 120; por(pool); por(a);
      return b;
    }
    const base = ref.fam === 'raia' ? topo.find((r) => r === ref || r.el.contains(ref.el)) : depois ? topo.at(-1) : topo[0], y = depois ? base.y + base.h : base.y;
    this.espaco(proc, y - (depois ? 0 : 1), 120, tocados);
    for (const r of this.todasRaias(proc)) if (centro(r).y > y) { r.y += 120; por(r); }
    if (pool) { pool.h += 120; por(pool); }
    return this.novaRaia(proc, base.x, y, base.w, 120, `Raia ${topo.length + 1}`);
  }
  /** Muda a altura da raia e empurra o que vem depois. */
  alturaRaia(r, dy, tocados) {
    const proc = this.processo(r.el), pool = this.poolDe(r), fim = r.y + r.h;
    const dentro = [...this.f.values()].filter((f) => ehFluxo(f) && contem(r, centro(f))), min = Math.max(50, ...dentro.map((f) => f.y + f.h + 14 - r.y)), d = Math.max(dy, min - r.h);
    this.espaco(proc, fim, d, tocados);
    for (const x of this.todasRaias(proc)) if (x !== r && x.y >= fim - 1) { x.y += d; tocados.add(x.id); } else if (x.el.contains(r.el) || (r.el.contains(x.el) && Math.abs(x.y + x.h - fim) < 2)) { x.h += d; tocados.add(x.id); }
    if (pool) { pool.h += d; tocados.add(pool.id); }
    tocados.add(r.id);
  }
  tirarRaia(r) {
    const proc = this.processo(r.el), irmas = this.raias(proc), i = irmas.indexOf(r), pai = r.el.parentElement;
    const some = (x) => { for (const k of this.todasRaias(proc)) if (x.el.contains(k.el)) { k.di.remove(); this.f.delete(k.id); } };
    if (i >= 0) { const viz = irmas[i - 1] || irmas[i + 1]; if (viz) { if (viz.y > r.y) { viz.y = r.y; } viz.h += r.h; this.gravar(viz); this.gravarFilhas(viz); } }
    some(r); r.el.remove();
    if (!filho(pai, NS.bpmn, 'lane')) pai.remove();
  }
  gravarFilhas(r) { // raias internas acompanham a altura da raia de fora
    const k = this.raias(null, r); if (!k.length) return;
    k[0].h += k[0].y - r.y; k[0].y = r.y; k.at(-1).h = r.y + r.h - k.at(-1).y; k.forEach((x) => { this.gravar(x); this.gravarFilhas(x); });
  }
  trocarRaias(a, b, tocados) { // a fica em cima de b: invertem de lugar com o conteúdo
    const proc = this.processo(a.el), de = (r) => [...this.f.values()].filter((f) => f === r || (f.fam === 'raia' ? r.el.contains(f.el) : this.processo(f.el) === proc && contem(r, centro(f)))).map((f) => f.id), da = de(a), db = de(b), [ha, hb] = [a.h, b.h];
    this.deslocar(new Set(da), 0, hb, tocados); this.deslocar(new Set(db), 0, -ha, tocados);
    a.el.parentElement.insertBefore(b.el, a.el);
  }
  /** Piscina e raias crescem quando algo encosta na borda. */
  crescer(tocados) {
    const donos = [...this.pools().filter((p) => p.exp).map((p) => [this.procDePool(p), p]), ...(this.pools().length ? [] : [[this.principal(), null]])];
    for (const [proc, pool] of donos) {
      const raias = this.todasRaias(proc), topo = this.raias(proc), caixa = pool || uniao(topo);
      if (!caixa || topo.some((r) => r.vert) || pool?.vert) continue;
      const u = uniao([...this.f.values()].filter((f) => ['evento', 'atividade', 'gateway', 'dado'].includes(f.fam) && this.processo(f.el) === proc).map((f) => { const r = !f.rot && caixaRotulo(this, f); return r ? { x: f.x, w: f.w, y: Math.min(f.y, r.y + 8), h: Math.max(f.y + f.h, r.y + r.h - 8) - Math.min(f.y, r.y + 8) } : f; }));
      if (!u) continue;
      const cab = (pool ? 30 : 0) + (topo.length ? 30 : 0), d = Math.max(0, u.x + u.w + 30 - caixa.x - caixa.w), e = Math.max(0, caixa.x + cab + 12 - u.x), b = Math.max(0, u.y + u.h + 14 - caixa.y - caixa.h), c = Math.max(0, caixa.y + 14 - u.y);
      if (d + e + b + c < 1) continue;
      for (const r of [...raias, pool].filter(Boolean)) { r.x -= e; r.w += e + d; tocados.add(r.id); }
      const cresce = (r, i) => { if (!r) return; if (i) r.h += b; else { r.y -= c; r.h += c; } const k = this.raias(null, r); cresce(i ? k.at(-1) : k[0], i); };
      if (b) cresce(topo.at(-1), 1); if (c) cresce(topo[0], 0);
      if (pool) { pool.y -= c; pool.h += b + c; }
    }
    for (const s of [...this.f.values()].filter((f) => SUBS.includes(f.t) && f.exp).sort((a, b) => a.w * a.h - b.w * b.h)) {
      const u = uniao([...this.f.values()].filter((f) => f !== s && s.el.contains(f.el) && f.t !== 'boundaryEvent'));
      if (!u) continue;
      const x = Math.min(s.x, u.x - 20), y = Math.min(s.y, u.y - 30), w = Math.max(s.x + s.w, u.x + u.w + 20) - x, a = Math.max(s.y + s.h, u.y + u.h + 20) - y;
      if (x !== s.x || y !== s.y || w !== s.w || a !== s.h) { Object.assign(s, { x, y, w, h: a }); tocados.add(s.id); }
    }
  }
  /** Cada elemento fica registrado na raia em que está desenhado. */
  lotarRaias() {
    for (const proc of new Set([...this.f.values()].filter((f) => f.fam === 'raia').map((f) => this.processo(f.el)))) {
      const folhas = this.todasRaias(proc).filter((r) => !filho(filho(r.el, NS.bpmn, 'childLaneSet'), NS.bpmn, 'lane'));
      const refs = new Map(); for (const r of proc.getElementsByTagNameNS(NS.bpmn, 'flowNodeRef')) { const id = r.textContent.trim(); refs.set(id, [...(refs.get(id) || []), r]); }
      for (const f of this.f.values()) {
        if (!ehFluxo(f) || f.el.parentElement !== proc) continue;
        const r = folhas.find((x) => contem(x, centro(f))), atual = refs.get(f.id) || [];
        if (!r || atual.some((n) => n.parentElement === r.el)) continue;
        atual.forEach((n) => { if (folhas.some((x) => x.el === n.parentElement)) n.remove(); });
        const n = this.novo(NS.bpmn, 'flowNodeRef'); n.textContent = f.id; r.el.insertBefore(n, filho(r.el, NS.bpmn, 'childLaneSet') || null);
      }
    }
  }
  deslocar(ids, dx, dy, tocados) {
    if (!dx && !dy) return;
    for (const id of ids) { const f = this.f.get(id); if (!f) continue; f.x += dx; f.y += dy; if (f.rot) f.rot = { ...f.rot, x: f.rot.x + dx, y: f.rot.y + dy }; tocados.add(id); }
    for (const l of this.l.values()) {
      const a = ids.has(l.de), b = ids.has(l.para);
      if (!a && !b) continue;
      const antes = l.pts;
      l.pts = a && b ? l.pts.map((p) => ({ x: p.x + dx, y: p.y + dy })) : acompanhar(this, l, a, dx, dy);
      if (l.rot) { const d = a && b ? [dx, dy] : [meio(l.pts).x - meio(antes).x, meio(l.pts).y - meio(antes).y]; l.rot = { ...l.rot, x: l.rot.x + d[0], y: l.rot.y + d[1] }; }
      tocados.add(l.id);
    }
  }
  /** Depois de mudar de piscina ou de subprocesso: muda o elemento de lugar no arquivo e acerta as ligações. Devolve quantas foram tiradas. */
  mudarEscopo(ids) {
    let perdidas = 0;
    const movidos = [...ids].map((id) => this.f.get(id)).filter((f) => f && ['evento', 'atividade', 'gateway', 'dado'].includes(f.fam) && f.t !== 'boundaryEvent' && ![...ids].some((o) => o !== f.id && SUBS.includes(this.f.get(o)?.t) && this.f.get(o).el.contains(f.el)));
    for (const f of movidos) {
      const novo = this.escopo(centro(f), ids);
      if (!novo || novo === f.el.parentElement || f.el.contains(novo)) continue;
      const antigo = this.processo(f.el);
      if (f.t === 'dataObjectReference') { const d = this.ref(f.el.getAttribute('dataObjectRef')); if (d?.localName === 'dataObject') this.anexar(novo, d); }
      for (const x of [f, ...this.presos(f)]) { this.anexar(novo, x.el); for (const r of [...antigo.getElementsByTagNameNS(NS.bpmn, 'flowNodeRef')]) if (r.textContent.trim() === x.id) r.remove(); }
    }
    for (const l of [...this.l.values()]) {
      const a = this.f.get(l.de), b = this.f.get(l.para);
      if (!a || !b || (!ids.has(l.de) && !ids.has(l.para)) || !['sequenceFlow', 'messageFlow'].includes(l.t)) continue;
      const t = this.podeLigar(a, b);
      if (t === l.t) { if (t === 'sequenceFlow' && l.el.parentElement !== a.el.parentElement) this.anexar(a.el.parentElement, l.el); continue; }
      const nome = this.nome(l.el), { pts } = l;
      this.tirarLigacao(l);
      if (t) this.ligar(t, a.id, b.id, pts, { nome }); else perdidas++;
    }
    return perdidas;
  }
}

// ================================================================= caminhos das ligações
const limpar = (pts) => {
  const r = [];
  for (const p of pts) {
    const a = r.at(-1), b = r.at(-2);
    if (a && Math.abs(a.x - p.x) < .5 && Math.abs(a.y - p.y) < .5) continue;
    if (b && ((Math.abs(b.x - a.x) < .5 && Math.abs(a.x - p.x) < .5 && (a.y - b.y) * (p.y - a.y) > 0) || (Math.abs(b.y - a.y) < .5 && Math.abs(a.y - p.y) < .5 && (a.x - b.x) * (p.x - a.x) > 0))) r.pop();
    r.push({ ...p });
  }
  return r.length > 1 ? r : pts.slice(0, 2).map((p) => ({ ...p }));
};
const tamanho = (pts) => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);
function pontoEm(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], t = Math.hypot(b.x - a.x, b.y - a.y);
    if (d <= t || i === pts.length - 1) { const k = t ? clamp(d / t, 0, 1) : 0; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, i }; }
    d -= t;
  }
  return { ...pts[0], i: 1 };
}
const meio = (pts) => pontoEm(pts, tamanho(pts) / 2);
function dentroDe(f, p) {
  const c = centro(f), dx = Math.abs(p.x - c.x), dy = Math.abs(p.y - c.y);
  return f.fam === 'evento' ? Math.hypot(dx, dy) <= f.w / 2 : f.fam === 'gateway' ? dx / (f.w / 2) + dy / (f.h / 2) <= 1 : dx <= f.w / 2 && dy <= f.h / 2;
}
/** Ponto em que a linha que vem de fora toca a borda da forma. */
function borda(f, fora, dentro) {
  let a = fora, b = dentro;
  for (let i = 0; i < 24; i++) { const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; if (dentroDe(f, m)) b = m; else a = m; }
  return { x: num(a.x), y: num(a.y) };
}
function reta(a, b) {
  const ancora = (f, p) => (f.fam === 'nota' ? { x: clamp(p.x, f.x, f.x + f.w), y: clamp(p.y, f.y, f.y + f.h) } : dentroDe(f, p) ? centro(f) : borda(f, p, centro(f)));
  const p = ancora(a, centro(b)), q = ancora(b, p);
  return [a.fam === 'nota' ? p : ancora(a, q), q];
}
const segs = (pts) => pts.slice(1).map((q, i) => ({ x: Math.min(pts[i].x, q.x), y: Math.min(pts[i].y, q.y), w: Math.abs(q.x - pts[i].x), h: Math.abs(q.y - pts[i].y) }));
const atravessa = (pts, f, m = 2) => segs(pts).some((s) => cruza({ ...s, w: s.w || .1, h: s.h || .1 }, { x: f.x + m, y: f.y + m, w: f.w - 2 * m, h: f.h - 2 * m }));
const reto = (pts) => pts.slice(1).every((p, i) => Math.abs(p.x - pts[i].x) < 1 || Math.abs(p.y - pts[i].y) < 1);
const LADOS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // leste, sul, oeste, norte
const ladoDe = (f, p) => { const c = centro(f), dx = (p.x - c.x) / f.w, dy = (p.y - c.y) / f.h; return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3; };

/** A ponta segue a forma que andou; o resto do caminho fica como estava, se ainda servir. */
function acompanhar(d, l, inicio, dx, dy) {
  const a = d.f.get(l.de), b = d.f.get(l.para);
  if (!a || !b) return l.pts;
  if (!['sequenceFlow', 'messageFlow'].includes(l.t)) return reta(a, b);
  const p = l.pts.map((q) => ({ ...q })); if (!inicio) p.reverse();
  const deitada = Math.abs(p[0].y - p[1].y) < 1, ok = p.length > 2 && reto(p);
  if (ok) {
    p[0].x += dx; p[0].y += dy;
    if (deitada) p[1].y += dy; else p[1].x += dx;
    if (!inicio) p.reverse();
    if (reto(p) && !atravessa(p, a) && !atravessa(p, b)) return limpar(p);
  }
  return rotear(d, l, true);
}
function rotear(d, l, rapido = false) {
  const a = d.f.get(l.de), b = d.f.get(l.para);
  if (!a || !b) return l.pts;
  if (!['sequenceFlow', 'messageFlow'].includes(l.t)) return reta(a, b);
  const obst = rapido ? [] : [...d.f.values()].filter((f) => f !== a && f !== b && ['evento', 'atividade', 'gateway', 'dado', 'nota'].includes(f.fam) && !f.el.contains(a.el) && !f.el.contains(b.el) && !a.el.contains(f.el) && !b.el.contains(f.el));
  const outras = [...d.l.values()].filter((x) => x !== l && x.pts), linhas = rapido ? [] : outras.filter((x) => x.para !== l.para && x.t !== 'association').flatMap((x) => segs(x.pts));
  const uso = (f) => { const r = [[0, 0], [0, 0], [0, 0], [0, 0]]; for (const x of outras) { if (x.t === 'association') continue; if (x.de === f.id) r[ladoDe(f, x.pts[0])][0]++; if (x.para === f.id) r[ladoDe(f, x.pts.at(-1))][1]++; } return r; };
  const ua = uso(a), ub = uso(b), msg = l.t === 'messageFlow';
  const sai = (msg ? [70, 0, 70, 0] : a.fam === 'gateway' ? [0, 8, 90, 8] : a.t === 'boundaryEvent' ? [26, 0, 26, 60] : [0, 46, 90, 46]).map((c, i) => c + (msg ? 0 : (ua[i][0] ? (a.fam === 'gateway' ? 34 : 20) : 0) + (ua[i][1] ? 64 : 0)));
  const entra = (msg ? [70, 0, 70, 0] : b.fam === 'gateway' ? [70, 12, 0, 12] : [80, 44, 0, 44]).map((c, i) => c + (msg ? 0 : ub[i][0] ? 44 : 0));
  const nomes = rapido ? [] : [...d.f.values()].filter((f) => f.rot || (f !== a && f !== b)).map((f) => caixaRotulo(d, f)).filter(Boolean).map((c) => ({ x: c.cx - c.w / 2, y: c.y, w: c.w, h: c.h }));
  const bordas = rapido ? [] : [...d.f.values()].filter((f) => f.fam === 'pool' || f.fam === 'raia').flatMap((f) => [{ x: f.x, y: f.y, w: f.w }, { x: f.x, y: f.y + f.h, w: f.w }]);
  return limpar(caminho(a, b, { obst, linhas, sai, entra, msg, nomes, bordas }));
}
function direta(a, b, obst, msg) {
  const ca = centro(a), cb = centro(b), flex = (f) => f.fam === 'atividade' || f.fam === 'pool', livre = (p, q) => !obst.some((o) => atravessa([p, q], o, -3));
  const eixo = (va, vb, ia, fa, ib, fb, folga) => { // coordenada comum, dentro das duas formas
    if (Math.abs(va - vb) < .6) return va;
    if (!msg && Math.abs(va - vb) > folga) return null;
    for (const [v, f, i, e] of [[va, b, ib, fb], [vb, a, ia, fa]]) if (flex(f) && v >= i + 10 && v <= e - 10) return v;
    const i = Math.max(ia, ib) + 10, e = Math.min(fa, fb) - 10;
    return msg && flex(a) && flex(b) && e > i ? (i + e) / 2 : null;
  };
  const y = eixo(ca.y, cb.y, a.y, a.y + a.h, b.y, b.y + b.h, 16), x = eixo(ca.x, cb.x, a.x, a.x + a.w, b.x, b.x + b.w, 12);
  const deitada = () => (y != null && b.x - a.x - a.w >= 6 ? [{ x: a.x + a.w, y }, { x: b.x, y }] : null);
  const emPe = () => (x == null ? null : b.y - a.y - a.h >= 6 ? [{ x, y: a.y + a.h }, { x, y: b.y }] : a.y - b.y - b.h >= 6 ? [{ x, y: a.y }, { x, y: b.y + b.h }] : null);
  for (const f of msg ? [emPe, deitada] : [deitada, emPe]) { const r = f(); if (r && livre(...r)) return r; }
  return null;
}
/** Menor caminho em ângulos retos, com preferência por poucas curvas e desviando das formas e das outras linhas. */
function caminho(a, b, { obst, linhas, sai, entra, msg, nomes = [], bordas = [] }) {
  const folgaX = Math.max(b.x - a.x - a.w, a.x - b.x - b.w), folgaY = Math.max(b.y - a.y - a.h, a.y - b.y - b.h), m = clamp(Math.max(folgaX, folgaY) / 2, 6, 18), mo = Math.min(m, 10), CURVA = 36;
  if (!(sai[0] + entra[2] > 60 && !msg)) { const r = direta(a, b, obst, msg); if (r) return r; }
  const porta = (f, o, i) => {
    const c = centro(f), k = centro(o), [dx, dy] = LADOS[i], x = f.fam === 'pool' && dy ? clamp(k.x, f.x + 40, f.x + f.w - 20) : c.x, y = f.fam === 'pool' && dx ? clamp(k.y, f.y + 12, f.y + f.h - 12) : c.y;
    const doca = { x: dx ? (dx > 0 ? f.x + f.w : f.x) : x, y: dy ? (dy > 0 ? f.y + f.h : f.y) : y };
    return { doca, x: Math.round((doca.x + dx * m) * 10) / 10, y: Math.round((doca.y + dy * m) * 10) / 10, i };
  };
  const pa = [0, 1, 2, 3].map((i) => porta(a, b, i)), pb = [0, 1, 2, 3].map((i) => porta(b, a, i));
  const u = uniao([a, b]), zona = { x: u.x - 240, y: u.y - 240, w: u.w + 480, h: u.h + 480 }, perto = obst.filter((o) => cruza(o, zona)), muros = [...perto.map((o) => [o, mo]), [a, m - .5], [b, m - .5]];
  const X = new Set(), Y = new Set(), por = (s, v) => s.add(Math.round(v * 10) / 10);
  for (const p of [...pa, ...pb]) { por(X, p.x); por(Y, p.y); }
  for (const f of [a, b]) { por(Y, f.y - m - 14); por(Y, f.y + f.h + m + 14); por(X, f.x - m - 14); por(X, f.x + f.w + m + 14); }
  if (folgaX > 0) por(X, b.x > a.x ? (a.x + a.w + b.x) / 2 : (b.x + b.w + a.x) / 2);
  if (folgaY > 0) por(Y, b.y > a.y ? (a.y + a.h + b.y) / 2 : (b.y + b.h + a.y) / 2);
  for (const o of perto) { por(X, o.x - mo); por(X, o.x + o.w + mo); por(Y, o.y - mo); por(Y, o.y + o.h + mo); por(Y, o.y + o.h + mo + 12); por(Y, o.y - mo - 12); }
  const xs = [...X].sort((p, q) => p - q), ys = [...Y].sort((p, q) => p - q), nx = xs.length, ny = ys.length;
  const preso = (x, y) => muros.some(([o, k]) => x > o.x - k && x < o.x + o.w + k && y > o.y - k && y < o.y + o.h + k);
  const hs = linhas.filter((s) => s.h < 1 && s.w > 1 && cruza({ ...s, h: 1 }, zona)), vs = linhas.filter((s) => s.w < 1 && s.h > 1 && cruza({ ...s, w: 1 }, zona));
  const memo = [new Float64Array(nx * ny), new Float64Array(nx * ny)];
  const passo = (i, j, v) => { // custo de andar de (i, j) até o vizinho à direita (v = 0) ou abaixo (v = 1)
    const c = memo[v][j * nx + i];
    if (c) return c;
    const x = xs[i], y = ys[j], fim = v ? ys[j + 1] : xs[i + 1], d = fim - (v ? y : x);
    let r = Infinity;
    if (!(v ? preso(x, y + d / 2) : preso(x + d / 2, y))) {
      r = d;
      for (const z of nomes) if (cruza({ x: v ? x - 2 : x, y: v ? y : y - 2, w: v ? 4 : d, h: v ? d : 4 }, z)) r += 10 + (v ? Math.min(fim, z.y + z.h) - Math.max(y, z.y) : Math.min(fim, z.x + z.w) - Math.max(x, z.x)) * 2;
      if (v) { for (const s of vs) if (Math.abs(s.x - x) < 6) r += Math.max(0, Math.min(fim, s.y + s.h) - Math.max(y, s.y)) * 2; for (const s of hs) if (x > s.x && x < s.x + s.w && s.y > y && s.y <= fim) r += 120; }
      else { for (const s of bordas) if (Math.abs(s.y - y) < 7) r += Math.max(0, Math.min(fim, s.x + s.w) - Math.max(x, s.x)) * .5; for (const s of hs) if (Math.abs(s.y - y) < 6) r += Math.max(0, Math.min(fim, s.x + s.w) - Math.max(x, s.x)) * 2; for (const s of vs) if (y > s.y && y < s.y + s.h && s.x > x && s.x <= fim) r += 120; }
    }
    memo[v][j * nx + i] = r || 1e-6;
    return r;
  };
  const dist = new Float64Array(nx * ny * 4).fill(Infinity), vem = new Int32Array(nx * ny * 4).fill(-1), fila = [];
  const entrar = (c, s) => { let i = fila.length; fila.push([c, s]); while (i) { const p = (i - 1) >> 1; if (fila[p][0] <= c) break; fila[i] = fila[p]; i = p; } fila[i] = [c, s]; };
  const tirar = () => {
    const r = fila[0], u2 = fila.pop();
    if (fila.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= fila.length) break; if (k + 1 < fila.length && fila[k + 1][0] < fila[k][0]) k++; if (fila[k][0] >= u2[0]) break; fila[i] = fila[k]; i = k; } fila[i] = u2; }
    return r;
  };
  const no = (p) => ys.indexOf(p.y) * nx + xs.indexOf(p.x), fins = new Map();
  for (const p of pb) if (!perto.some((o) => contem(o, p, mo - .5))) fins.set(no(p), [...(fins.get(no(p)) || []), p]);
  for (const p of pa) { if (perto.some((o) => contem(o, p, mo - .5))) continue; const s = no(p) * 4 + p.i; if (sai[p.i] < dist[s]) { dist[s] = sai[p.i]; entrar(sai[p.i], s); } }
  let melhor = null;
  while (fila.length) {
    const [c, s] = tirar();
    if (c > dist[s]) continue;
    if (melhor && c >= melhor.c) break;
    const dir = s & 3, k = s >> 2, i = k % nx, j = (k - i) / nx;
    for (const p of fins.get(k) || []) { const quer = (p.i + 2) % 4; if (dir === p.i) continue; const t = c + entra[p.i] + (dir === quer ? 0 : CURVA); if (!melhor || t < melhor.c) melhor = { c: t, s, p }; }
    for (let q = 0; q < 4; q++) {
      if (q === (dir + 2) % 4) continue;
      const [dx, dy] = LADOS[q], i2 = i + dx, j2 = j + dy;
      if (i2 < 0 || j2 < 0 || i2 >= nx || j2 >= ny) continue;
      const t = c + passo(Math.min(i, i2), Math.min(j, j2), dy ? 1 : 0) + (q === dir ? 0 : CURVA), s2 = (j2 * nx + i2) * 4 + q;
      if (t < dist[s2]) { dist[s2] = t; vem[s2] = s; entrar(t, s2); }
    }
  }
  if (!melhor) return direta(a, b, [], msg) || [borda(a, centro(b), centro(a)), borda(b, centro(a), centro(b))];
  const pts = [melhor.p.doca];
  let s = melhor.s;
  for (; s >= 0; s = vem[s]) { const k = s >> 2; pts.unshift({ x: xs[k % nx], y: ys[Math.floor(k / nx)] }); if (vem[s] < 0) break; }
  return [pa[s & 3].doca, ...pts];
}
/** Volta para o próprio elemento. */
const laco = (f) => [{ x: f.x + f.w, y: f.y + f.h / 2 }, { x: f.x + f.w + 22, y: f.y + f.h / 2 }, { x: f.x + f.w + 22, y: f.y + f.h + 22 }, { x: f.x + f.w / 2, y: f.y + f.h + 22 }, { x: f.x + f.w / 2, y: f.y + f.h }];
/** Linhas que passam por cima de caixas (comum em arquivos gerados por outros programas). */
const tortas = (d) => [...d.l.values()].filter((l) => {
  if (!['sequenceFlow', 'messageFlow'].includes(l.t)) return false;
  const a = d.f.get(l.de), b = d.f.get(l.para);
  const alheia = (f) => ['evento', 'atividade', 'gateway'].includes(f.fam) && (f === a || f === b || ![[f, a], [f, b], [a, f], [b, f]].some(([p, q]) => p.el.contains(q.el)));
  return a && b && a !== b && [...d.f.values()].some((f) => alheia(f) && atravessa(l.pts, f, 6));
});

// ================================================================= organizar automaticamente
/** Dispõe um processo (ou subprocesso) em colunas, da esquerda para a direita, com o conteúdo começando em 0,0. */
function arrumar(d, esc, raias = []) {
  const nos = [...esc.children].map((e) => d.f.get(e.getAttribute('id'))).filter((f) => f && ehFluxo(f) && f.t !== 'boundaryEvent'), idx = new Map(nos.map((f) => [f.id, f])), dentro = new Map();
  for (const f of nos) if (SUBS.includes(f.t) && f.exp) { const t = arrumar(d, f.el); dentro.set(f, t.ids); f.w = Math.max(220, t.w + 50); f.h = Math.max(140, t.h + 64); }
  const dono = (id) => { const f = d.f.get(id); return f?.t === 'boundaryEvent' ? d.ref(f.el.getAttribute('attachedToRef'))?.getAttribute('id') : id; };
  const suc = new Map(nos.map((f) => [f.id, []])), pre = new Map(nos.map((f) => [f.id, []]));
  for (const l of [...d.l.values()].sort((a, b) => (dono(a.de) !== a.de) - (dono(b.de) !== b.de))) { const a = dono(l.de), b = dono(l.para); if (l.t === 'sequenceFlow' && a !== b && idx.has(a) && idx.has(b)) { suc.get(a).push(b); pre.get(b).push(a); } }
  const cor = new Map(), volta = new Set(), ordem = [];
  const visitar = (id) => { cor.set(id, 1); for (const s of [...suc.get(id)].reverse()) if (cor.get(s) === 1) volta.add(`${id}>${s}`); else if (!cor.has(s)) visitar(s); cor.set(id, 2); ordem.unshift(id); };
  const soltos = nos.filter((f) => !suc.get(f.id).length && !pre.get(f.id).length);
  for (const f of [...nos.filter((x) => x.t === 'startEvent'), ...nos.filter((x) => !pre.get(x.id).length), ...nos]) if (!cor.has(f.id) && !soltos.includes(f)) visitar(f.id);
  const nivel = new Map(), linha = new Map(), ocup = new Set(), faixa = (f) => Math.max(0, raias.findIndex((r) => filhos(r.el, NS.bpmn, 'flowNodeRef').some((n) => n.textContent.trim() === f.id) || [...r.el.getElementsByTagNameNS(NS.bpmn, 'flowNodeRef')].some((n) => n.textContent.trim() === f.id)));
  for (const id of ordem) { const p = pre.get(id).filter((q) => !volta.has(`${q}>${id}`)); nivel.set(id, p.length ? Math.max(...p.map((q) => nivel.get(q) ?? 0)) + 1 : 0); }
  soltos.forEach((f, i) => { nivel.set(f.id, i); ordem.push(f.id); });
  const nl = Math.max(1, raias.length), linhas = Array.from({ length: nl }, () => []), largura = [];
  for (const id of [...ordem].sort((a, b) => nivel.get(a) - nivel.get(b))) {
    const f = idx.get(id), fx = faixa(f), n = nivel.get(id), base = pre.get(id).find((q) => !volta.has(`${q}>${id}`) && faixa(idx.get(q)) === fx && linha.has(q));
    let r = soltos.includes(f) ? linhas[fx].length : base ? linha.get(base) : 0;
    if (soltos.includes(f) && soltos.filter((x) => faixa(x) === fx).indexOf(f) > 0) r = linha.get(soltos.filter((x) => faixa(x) === fx)[0].id);
    while (ocup.has(`${fx}|${r}|${n}`)) r++;
    ocup.add(`${fx}|${r}|${n}`); linha.set(id, r);
    const L = (linhas[fx][r] ||= { h: 0, nota: 0, dado: 0 });
    L.h = Math.max(L.h, f.h + (f.fam === 'atividade' ? 0 : 44) + (d.presos(f).length ? 24 : 0));
    const extras = d.ligacoesDe(id).map((l) => d.f.get(l.de === id ? l.para : l.de)).filter(Boolean);
    if (extras.some((x) => x.fam === 'nota')) L.nota = 62;
    if (extras.some((x) => x.fam === 'dado')) L.dado = 84;
    largura[n] = Math.max(largura[n] || 0, f.fam === 'evento' && d.nome(f.el) ? Math.min(104, Math.ceil(quebrar(d.nome(f.el), 104, 11.5).larg / 2) * 2) : 0, f.w + (f.fam === 'gateway' && d.ligacoesDe(id).some((l) => l.de === id && d.nome(l.el)) ? 34 : 0));
  }
  for (const fx of linhas) for (let i = 0; i < fx.length; i++) fx[i] ||= { h: 40, nota: 0, dado: 0 };
  const x = []; largura.forEach((w, i) => { x[i] = i ? x[i - 1] + (largura[i - 1] || 0) + 54 : 0; });
  const altura = linhas.map((l) => Math.max(raias.length ? 110 : 0, l.reduce((s, r) => s + r.h + r.nota + r.dado + 34, 0) + (raias.length ? 8 : 0))), topo = altura.map((_, i) => altura.slice(0, i).reduce((s, v) => s + v, 0)), ids = new Set();
  const mover = (f, nx, ny) => { f.x = Math.round(nx); f.y = Math.round(ny); f.rot = null; ids.add(f.id); };
  for (const f of nos) {
    const fx = faixa(f), r = linha.get(f.id), sobra = altura[fx] - linhas[fx].reduce((s, l) => s + l.h + l.nota + l.dado + 34, 0), y0 = topo[fx] + sobra / 2 + linhas[fx].slice(0, r).reduce((s, l) => s + l.h + l.nota + l.dado + 34, 0) + 17, L = linhas[fx][r];
    mover(f, x[nivel.get(f.id)] + (f.fam === 'gateway' ? 0 : (largura[nivel.get(f.id)] - f.w) / 2), y0 + L.nota + (L.h - f.h) / 2);
    if (dentro.has(f)) for (const id of dentro.get(f)) { const k = d.f.get(id); mover(k, k.x + f.x + 25, k.y + f.y + 38); }
    d.presos(f).forEach((p, i) => mover(p, f.x + f.w - 30 - i * 42 - 18, f.y + f.h - 18));
    let nn = 0, nd = 0;
    for (const l of d.ligacoesDe(f.id)) {
      const e = d.f.get(l.de === f.id ? l.para : l.de);
      if (!e || ids.has(e.id) || !['nota', 'dado'].includes(e.fam)) continue;
      if (e.fam === 'nota') mover(e, f.x + f.w / 2 + 14 + nn++ * 150, f.y - 22 - e.h); else mover(e, f.x + f.w / 2 - e.w / 2 + nd++ * 70, f.y + f.h + 26);
    }
  }
  let w = x.length ? x.at(-1) + largura.at(-1) : 0, alt = altura.reduce((s, v) => s + v, 0);
  const avulsos = [...esc.children].map((e) => d.f.get(e.getAttribute('id'))).filter((f) => f && ['nota', 'dado'].includes(f.fam) && !ids.has(f.id));
  avulsos.reduce((px, f) => { mover(f, px, alt - (raias.length ? 70 : 0)); w = Math.max(w, px + f.w); return px + f.w + 40; }, 0);
  if (avulsos.length && !raias.length) alt += 90;
  return { ids, altura, topo, w, h: alt };
}
function organizar(d) {
  const pools = d.pools(), donos = pools.length ? pools.sort((a, b) => a.y - b.y) : [null];
  let y = 0, larg = 0;
  const fim = [];
  for (const p of donos) {
    const proc = p ? d.procDePool(p) : d.principal();
    if (!proc) { Object.assign(p, { x: 0, y, h: 60 }); fim.push(() => { p.w = larg; }); y += 60 + 70; continue; }
    const raias = d.raias(proc), t = arrumar(d, proc, raias), cab = (p ? 30 : 0) + (raias.length ? 30 : 0), ox = cab ? cab + 34 : 40, oy = y + (p && !raias.length ? 16 : 0);
    for (const id of t.ids) { const f = d.f.get(id); f.x += ox; f.y += oy; }
    larg = Math.max(larg, ox + t.w + 40);
    const a = Math.max(p ? 140 : 0, t.h + (p && !raias.length ? 32 : 0));
    raias.forEach((r, i) => { Object.assign(r, { x: p ? 30 : 0, y: y + t.topo[i], h: t.altura[i], vert: false }); r.di.setAttribute('isHorizontal', 'true'); d.raias(null, r).forEach((k, j, l) => Object.assign(k, { x: r.x + 30, y: r.y + (r.h / l.length) * j, h: r.h / l.length })); fim.push(() => { r.w = larg - r.x; d.raias(null, r).forEach((k) => { k.w = r.w - 30; }); }); });
    if (p) { Object.assign(p, { x: 0, y, h: a, vert: false }); p.di.setAttribute('isHorizontal', 'true'); fim.push(() => { p.w = larg; }); }
    y += a + 70;
  }
  fim.forEach((f) => f());
  for (const l of d.l.values()) { l.rot = null; l.pts = l.de === l.para && d.f.get(l.de) ? laco(d.f.get(l.de)) : l.pts; }
  reencaminhar(d, [...d.l.values()]);
  for (const x of [...d.f.values(), ...d.l.values()]) d.gravar(x);
}
function reencaminhar(d, ls) {
  const perto = (l) => { const a = d.f.get(l.de), b = d.f.get(l.para); return a && b ? Math.hypot(centro(a).x - centro(b).x, centro(a).y - centro(b).y) + (b.x < a.x ? 5000 : 0) : 0; };
  const fila = ls.filter((l) => l.de !== l.para).sort((a, b) => perto(a) - perto(b));
  const guardados = fila.map((l) => l.pts);
  for (const l of fila) l.pts = null; // quem ainda não foi traçado não atrapalha os outros
  fila.forEach((l, i) => { l.pts = guardados[i]; l.pts = rotear(d, l); l.rot = null; });
}
/** Cria o desenho dos elementos que só existem no XML. */
function desenharDentro(d, raiz) {
  const esc = (el) => { for (const c of el.children) { if (c.namespaceURI !== NS.bpmn || d.f.has(c.getAttribute('id'))) continue; if (TIPOS[c.localName] && !['dataInput', 'dataOutput', 'group'].includes(c.localName)) { const [, , w, a] = TIPOS[c.localName]; d.darForma(c, { x: 0, y: 0, w, h: a }); } if (['collaboration', 'process', 'laneSet'].includes(c.localName)) esc(c); } };
  esc(raiz);
  for (const el of d.sem.values()) { const [a, b] = LIGACOES.includes(el.localName) ? d.pontas(el) : []; if (a && b && raiz.contains(el) && d.f.has(a) && d.f.has(b) && !d.l.has(el.getAttribute('id'))) d.darLinha(el, [centro(d.f.get(a)), { x: centro(d.f.get(b)).x + 1, y: centro(d.f.get(b)).y }]); }
}
const desenhar = (d) => { desenharDentro(d, d.raiz); organizar(d); };

// ================================================================= modelos
const VAZIO = `<?xml version="1.0" encoding="UTF-8"?>
<bpmn:definitions xmlns:xsi="${NS.xsi}" xmlns:bpmn="${NS.bpmn}" xmlns:bpmndi="${NS.bpmndi}" xmlns:dc="${NS.dc}" xmlns:di="${NS.di}" id="Definitions_1" targetNamespace="http://www.omg.org/spec/BPMN/20100524/MODEL" exporter="Cais BPMN" exporterVersion="1.0">
  <bpmn:process id="Process_1" isExecutable="false" />
  <bpmndi:BPMNDiagram id="BPMNDiagram_1"><bpmndi:BPMNPlane id="BPMNPlane_1" bpmnElement="Process_1" /></bpmndi:BPMNDiagram>
</bpmn:definitions>`;
/** pools: [{ nome, raias, nos: { id: [tipo, nome, raia, gatilho] }, fluxos: [[de, para, rótulo]] }]; sem nome = processo sem piscina. */
function montar(pools, mensagens = []) {
  const d = new Diagrama(VAZIO), ponto = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
  pools.forEach((p, i) => {
    const pool = p.nome ? d.criarPool(0, i * 400, p.nome, !p.nos) : null, proc = pool ? d.procDePool(pool) : d.principal();
    if (!p.nos) return;
    if (p.processo) proc.setAttribute('name', p.processo);
    const raias = (p.raias || []).map((r, k) => d.novaRaia(proc, 30, k * 120, 690, 120, r));
    for (const [id, [t, nome, r, g]] of Object.entries(p.nos)) { d.criar(t, 0, 0, { id, nome, pai: proc, gatilho: g }); if (raias[r || 0]) { const n = d.novo(NS.bpmn, 'flowNodeRef'); n.textContent = id; raias[r || 0].el.append(n); } }
    p.fluxos.forEach(([a, b, nome], k) => d.ligar('sequenceFlow', a, b, ponto, { id: `Flow_${i + 1}_${k + 1}`, nome }));
  });
  mensagens.forEach(([a, b, nome], k) => d.ligar('messageFlow', a.startsWith('pool:') ? d.pools()[+a.slice(5)].id : a, b.startsWith('pool:') ? d.pools()[+b.slice(5)].id : b, ponto, { id: `MessageFlow_${k + 1}`, nome }));
  organizar(d);
  return d.arquivo();
}
const MODELOS = {
  simples: () => montar([{
    nos: { Inicio: ['startEvent', 'Pedido recebido'], Conferir: ['userTask', 'Conferir pedido'], Decisao: ['exclusiveGateway', 'Está completo?'], Atender: ['userTask', 'Atender pedido'], Ajustar: ['userTask', 'Pedir complemento'], Fim: ['endEvent', 'Pedido atendido'] },
    fluxos: [['Inicio', 'Conferir'], ['Conferir', 'Decisao'], ['Decisao', 'Atender', 'Sim'], ['Atender', 'Fim'], ['Decisao', 'Ajustar', 'Não'], ['Ajustar', 'Conferir']],
  }]),
  aprovacao: () => montar([{
    nome: 'Aprovação de solicitação', raias: ['Solicitante', 'Gestor', 'Escritório de projetos'],
    nos: {
      Inicio: ['startEvent', 'Necessidade identificada', 0], Registrar: ['userTask', 'Registrar solicitação', 0], Validar: ['userTask', 'Validar prioridade', 1], Decisao: ['exclusiveGateway', 'Aprovar?', 1],
      Ajustar: ['userTask', 'Ajustar solicitação', 0], Planejar: ['userTask', 'Planejar execução', 2], Entregar: ['userTask', 'Encaminhar entrega', 2], Fim: ['endEvent', 'Solicitação atendida', 2],
    },
    fluxos: [['Inicio', 'Registrar'], ['Registrar', 'Validar'], ['Validar', 'Decisao'], ['Decisao', 'Ajustar', 'Não'], ['Ajustar', 'Validar'], ['Decisao', 'Planejar', 'Sim'], ['Planejar', 'Entregar'], ['Entregar', 'Fim']],
  }]),
  participantes: () => montar([{
    nome: 'Cidadão',
    nos: { Inicio1: ['startEvent', 'Precisa do serviço'], Enviar: ['sendTask', 'Enviar pedido'], Aguardar: ['intermediateCatchEvent', 'Resposta', 0, 'message'], Fim1: ['endEvent', 'Serviço recebido'] },
    fluxos: [['Inicio1', 'Enviar'], ['Enviar', 'Aguardar'], ['Aguardar', 'Fim1']],
  }, {
    nome: 'Órgão público', raias: ['Atendimento', 'Área técnica'],
    nos: { Inicio2: ['startEvent', 'Pedido recebido', 0, 'message'], Triar: ['userTask', 'Conferir documentos', 0], Analisar: ['userTask', 'Analisar pedido', 1], Responder: ['sendTask', 'Enviar resposta', 0], Fim2: ['endEvent', 'Pedido concluído', 0] },
    fluxos: [['Inicio2', 'Triar'], ['Triar', 'Analisar'], ['Analisar', 'Responder'], ['Responder', 'Fim2']],
  }], [['Enviar', 'Inicio2', 'Pedido'], ['Responder', 'Aguardar', 'Resposta']]),
  vazio: () => { const d = new Diagrama(VAZIO); d.criar('startEvent', 200, 200, { id: 'StartEvent_1', nome: 'Início' }); return d.arquivo(); },
};

// ================================================================= desenho (o mesmo na tela, na impressão e nas imagens)
const TEMA = {
  claro: { papel: '#ffffff', tinta: '#1d1d1f', tinta2: '#6e6e73', linha: '#55555c', inicio: ['#e6f8eb', '#2b9c4a'], meio: ['#fff4df', '#d58200'], fim: ['#ffe9e7', '#d7372c'], gateway: ['#fff8da', '#c59a00'], atividade: ['#eff5ff', '#3b7ded'], dado: ['#ffffff', '#8a8a90'], pool: ['#ffffff', '#b3b3ba'], cab: '#eef0f5', sombra: .07 },
  escuro: { papel: '#1f1f21', tinta: '#f2f2f4', tinta2: '#a5a5ab', linha: '#b7b7be', inicio: ['#1c3626', '#42cf6d'], meio: ['#3c2d13', '#ffb340'], fim: ['#3f211f', '#ff6f63'], gateway: ['#3a330f', '#efc531'], atividade: ['#202d45', '#629eff'], dado: ['#2d2d30', '#9a9aa1'], pool: ['#262629', '#59595f'], cab: '#313136', sombra: .25 },
};
const FONTE = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', 'Segoe UI', Arial, sans-serif";
const regua = document.createElement('canvas').getContext('2d'), memoTexto = new Map();
function quebrar(texto, larg, tam, peso = 400) {
  const k = `${tam}|${peso}|${Math.round(larg)}|${texto}`;
  if (memoTexto.has(k)) return memoTexto.get(k);
  regua.font = `${peso} ${tam}px ${FONTE}`;
  const mede = (s) => regua.measureText(s).width, r = [];
  for (const par of String(texto).split(/\r?\n/)) {
    let linha = '', esp = '';
    for (let p of par.match(/[^\s/]*\/|[^\s/]+|\s+/g) || []) {
      if (!p.trim()) { esp = ' '; continue; }
      if (mede(linha + (linha && esp) + p) <= larg) { linha += (linha && esp) + p; esp = ''; continue; }
      if (linha) r.push(linha);
      while (mede(p) > larg && p.length > 3) { let n = p.length - 1; while (n > 2 && mede(`${p.slice(0, n)}-`) > larg) n--; r.push(`${p.slice(0, n)}-`); p = p.slice(n); }
      linha = p; esp = '';
    }
    r.push(linha);
  }
  const out = { linhas: r, larg: Math.max(0, ...r.map(mede)) };
  if (memoTexto.size > 4000) memoTexto.clear();
  memoTexto.set(k, out);
  return out;
}
/** Texto que quebra, diminui e, no limite, corta para caber na caixa. */
function bloco(texto, cx, y, w, a, { cor, tam = 12, peso = 400, ancora = 'middle', topo = false } = {}) {
  if (!texto?.trim()) return '';
  let t = tam, q = quebrar(texto, w, t, peso);
  while (q.linhas.length * t * 1.22 > a + 1 && t > 9) q = quebrar(texto, w, t -= .5, peso);
  const lh = t * 1.22, max = Math.max(1, Math.floor((a + 1) / lh)), ls = q.linhas.slice(0, max);
  if (q.linhas.length > max) ls[max - 1] = `${ls[max - 1].slice(0, -1)}…`;
  const y0 = (topo ? y : y + (a - ls.length * lh) / 2) + t * .95;
  return `<text text-anchor="${ancora}" font-size="${t}" font-weight="${peso}" fill="${cor}">${ls.map((s, i) => `<tspan x="${num(cx)}" y="${num(y0 + i * lh)}">${escHTML(s)}</tspan>`).join('')}</text>`;
}
const rgb = (c) => { const m = /^#([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(c || ''); if (!m) return null; const s = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1]; return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16)); };
const luz = (c) => { const v = rgb(c); return v ? (v[0] * .299 + v[1] * .587 + v[2] * .114) / 255 : .8; };
/** Traço escuro vindo do arquivo ganha luz no modo escuro. */
const visivel = (c, T) => (T === TEMA.escuro && luz(c) < .45 && rgb(c) ? `rgb(${rgb(c).map((v) => Math.round(v + (255 - v) * .55))})` : c);

const EVENTO = { // 20 × 20
  message: ['<path d="M2.6 5.2h14.8v9.8H2.6z"/>', '<path d="m2.8 5.6 7.2 5.4 7.2-5.4"/>'], timer: ['<circle cx="10" cy="10" r="7.4"/>', '<path d="M10 5.6V10l3.1 1.9"/>'],
  conditional: ['<path d="M4.6 3.2h10.8v13.6H4.6z"/>', '<path d="M7 6.6h6M7 9h6M7 11.4h6M7 13.8h6"/>'], signal: ['<path d="M10 3.4 17 15.4H3z"/>', ''], error: ['<path d="M3.6 16.4 7.3 4.2l4.3 6.8 4.9-7.4-3.6 12.2-4.5-6.6z"/>', ''],
  escalation: ['<path d="M10 2.8 15.4 16.4 10 11.4l-5.4 5z"/>', ''], compensate: ['<path d="M9.8 4.8v10.4L3 10zM16.8 4.8v10.4L10 10z"/>', ''], link: ['<path d="M3 7.8h7.6V4.6L17.2 10l-6.6 5.4v-3.2H3z"/>', ''],
  cancel: ['<path d="m5 3.4 5 5 5-5L16.6 5l-5 5 5 5-1.6 1.6-5-5-5 5L3.4 15l5-5-5-5z"/>', ''], terminate: ['<circle cx="10" cy="10" r="7.2"/>', ''], multiple: ['<path d="m10 2.8 7.2 5.3-2.8 8.4H5.6L2.8 8.1z"/>', ''],
};
const MARCA = { // 18 × 18, no canto da tarefa
  userTask: '<circle cx="9" cy="5.6" r="3"/><path d="M3 15.4c.4-3.8 2.8-5.4 6-5.4s5.6 1.6 6 5.4z"/>',
  serviceTask: '<circle cx="9" cy="9" r="2.4"/><path d="M9 2.2v2.2M9 13.6v2.2M2.2 9h2.2M13.6 9h2.2M4.2 4.2l1.6 1.6M12.2 12.2l1.6 1.6M13.8 4.2l-1.6 1.6M5.8 12.2l-1.6 1.6"/><circle cx="9" cy="9" r="4.9"/>',
  manualTask: '<path d="M3 8.4 7 4.6c.8-.6 1.6-.4 1.8.2.2.6 0 1-.4 1.4L7.4 7.4h7.2c1.2 0 1.2 1.7 0 1.7h-3.4 3.2c1.1 0 1.1 1.7 0 1.7h-3.4 2.6c1 0 1 1.6 0 1.6h-2.8 1.6c.9 0 .9 1.5 0 1.5H6.6L3 12.4z"/>',
  scriptTask: '<path d="M5.4 2.6h9c-2.6 2.2-2.6 4.2-.8 6.4s1.8 4.2-.8 6.4h-9c2.6-2.2 2.6-4.2.8-6.4s-1.8-4.2.8-6.4z"/><path d="M6.6 5.8h4.6M7 9h4.6M7 12.2h4.6"/>',
  businessRuleTask: '<path d="M2.6 4h12.8v10H2.6z"/><path d="M2.6 7.2h12.8M6.6 7.2V14M2.6 10.6h12.8"/>', sendTask: '<path d="M2.6 4.6h12.8v9H2.6z" fill="currentColor"/><path d="m2.8 5 6.2 4.6L15.2 5" stroke="var(--p)"/>',
  receiveTask: '<path d="M2.6 4.6h12.8v9H2.6z"/><path d="m2.8 5 6.2 4.6L15.2 5"/>',
};
const doGateway = { exclusiveGateway: '<path d="m19 19 12 12M31 19 19 31" stroke-width="3"/>', parallelGateway: '<path d="M25 15.5v19M15.5 25h19" stroke-width="3"/>', inclusiveGateway: '<circle cx="25" cy="25" r="9.4" stroke-width="2.8"/>', eventBasedGateway: '<circle cx="25" cy="25" r="12.4" stroke-width="1.2"/><circle cx="25" cy="25" r="9.8" stroke-width="1.2"/><path d="m25 19 5.8 4.2-2.2 6.8h-7.2l-2.2-6.8z" stroke-width="1.3"/>', complexGateway: '<path d="M25 15v20M15 25h20M18 18l14 14M32 18 18 32" stroke-width="2.6"/>' };

const ehColecao = (d, f) => f.el.getAttribute('isCollection') === 'true' || d.ref(f.el.getAttribute('dataObjectRef'))?.getAttribute('isCollection') === 'true';
function desenhoForma(d, f, T, ui) {
  const { w, h: a, t } = f, nome = d.nome(f.el), [cf, ct] = d.cor(f);
  const base = f.fam === 'evento' ? T[t === 'startEvent' ? 'inicio' : t === 'endEvent' ? 'fim' : 'meio'] : T[f.fam] || T.pool, fundo = cf || base[0], traco = cf ? ct || base[1] : visivel(ct || base[1], T), cor = cf ? (luz(cf) > .55 ? '#1d1d1f' : '#ffffff') : T.tinta;
  if (f.fam === 'evento') {
    const g = d.gatilho(f), r = w / 2, envia = t === 'endEvent' || t === 'intermediateThrowEvent', [forma, traços] = EVENTO[g] || (g ? EVENTO.multiple : ['', '']);
    const solto = f.el.getAttribute('cancelActivity') === 'false' || f.el.getAttribute('isInterrupting') === 'false' ? ' stroke-dasharray="4.5 3"' : '', k = w / 36;
    return `<circle cx="${r}" cy="${r}" r="${r - (t === 'endEvent' ? 1.6 : .8)}" fill="${fundo}" stroke="${traco}" stroke-width="${t === 'endEvent' ? 3.2 : t === 'startEvent' ? 1.8 : 1.5}"${solto}/>${t === 'startEvent' || t === 'endEvent' ? '' : `<circle cx="${r}" cy="${r}" r="${r - 4}" fill="none" stroke="${traco}" stroke-width="1.4"${solto}/>`}`
      + (g ? `<g transform="translate(${r - 8 * k} ${r - 8 * k}) scale(${.8 * k})" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6" stroke="${traco}"><g fill="${envia && g !== 'timer' ? traco : 'none'}">${forma}</g><g fill="none" stroke="${envia ? fundo : traco}">${traços}</g></g>` : '');
  }
  if (f.fam === 'gateway') {
    const r = `<path d="M${w / 2} 1.2 ${w - 1.2} ${a / 2} ${w / 2} ${a - 1.2} 1.2 ${a / 2}z" fill="${fundo}" stroke="${traco}" stroke-width="1.8" stroke-linejoin="round"/>`;
    return `${r}${f.di.getAttribute('isMarkerVisible') === 'false' ? '' : `<g transform="scale(${w / 50} ${a / 50})" fill="none" stroke="${traco}" stroke-linecap="round" stroke-linejoin="round">${doGateway[t] || ''}</g>`}`;
  }
  if (f.fam === 'atividade') {
    const ev2 = f.el.getAttribute('triggeredByEvent') === 'true', marca = MARCA[t], rep = d.repeticao(f), aberto = f.exp, pe = [];
    if (SUBS.includes(t) && !aberto) pe.push('<path d="M1 1h12v12H1zM7 3.6v6.8M3.6 7h6.8"/>');
    if (rep) pe.push({ ciclo: '<path d="M4 12.2A5.2 5.2 0 1 1 8 12.8M4.6 9v3.4H1.2"/>', paralelo: '<path d="M3 2v10M7 2v10M11 2v10" stroke-width="2"/>', sequencia: '<path d="M2 3h10M2 7h10M2 11h10" stroke-width="2"/>' }[rep]);
    if (f.el.getAttribute('isForCompensation') === 'true') pe.push('<path d="M7 3v8L2 7zM12 3v8L7 7z"/>');
    if (t === 'adHocSubProcess') pe.push('<path d="M1.6 8.6c1.6-3 3.6-3 5.4-1.4s3.8 1.6 5.4-1.4"/>');
    const px = w / 2 - pe.length * 8.5, base2 = pe.length ? 18 : 0;
    return `<rect y="1.5" width="${w}" height="${a}" rx="10" opacity="${T.sombra}"/><rect x=".8" y=".8" width="${w - 1.6}" height="${a - 1.6}" rx="${Math.min(10, a / 4)}" fill="${aberto ? (cf || T.papel) : fundo}" stroke="${traco}" stroke-width="${t === 'callActivity' ? 3.4 : 1.6}"${ev2 ? ' stroke-dasharray="1.5 4" stroke-linecap="round"' : ''}/>`
      + (t === 'transaction' ? `<rect x="4" y="4" width="${w - 8}" height="${a - 8}" rx="7" fill="none" stroke="${traco}" stroke-width="1.2"/>` : '')
      + (marca ? `<g transform="translate(5 5) scale(.86)" style="color:${traco};--p:${fundo}" fill="none" stroke="${traco}" stroke-width="1.35" stroke-linejoin="round" stroke-linecap="round">${marca.replaceAll('currentColor', traco).replaceAll('var(--p)', fundo)}</g>` : '')
      + (aberto ? bloco(nome, w / 2, 7, w - 24, 18, { cor, peso: 600, topo: true }) : bloco(nome, w / 2, marca && quebrar(nome, w - 14, 12).linhas.length * 14.6 > a - 40 - base2 ? 20 : 5, w - 14, a - base2 - (marca && quebrar(nome, w - 14, 12).linhas.length * 14.6 > a - 40 - base2 ? 24 : 10), { cor }))
      + pe.map((p, i) => `<g transform="translate(${px + i * 17 + 1.5} ${a - 17})" fill="none" stroke="${traco}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${p}</g>`).join('');
  }
  if (f.fam === 'dado') {
    if (t === 'dataStoreReference') return `<path d="M1 ${a * .16}v${a * .68}c0 ${a * .18} ${w - 2} ${a * .18} ${w - 2} 0V${a * .16}" fill="${fundo}" stroke="${traco}" stroke-width="1.5"/><ellipse cx="${w / 2}" cy="${a * .16}" rx="${w / 2 - 1}" ry="${a * .13}" fill="${fundo}" stroke="${traco}" stroke-width="1.5"/><path d="M1 ${a * .28}c0 ${a * .17} ${w - 2} ${a * .17} ${w - 2} 0" fill="none" stroke="${traco}" stroke-width="1.2"/>`;
    const col = ehColecao(d, f);
    return `<path d="M1 1h${w - 13}l11 11v${a - 13}H1z" fill="${fundo}" stroke="${traco}" stroke-width="1.5" stroke-linejoin="round"/><path d="M${w - 12} 1v11h11" fill="none" stroke="${traco}" stroke-width="1.5" stroke-linejoin="round"/>${/^data(In|Out)put$/.test(t) ? `<path d="M6 7.5h6V4.6l5 4.6-5 4.6v-2.9H6z" fill="${t === 'dataOutput' ? traco : 'none'}" stroke="${traco}" stroke-width="1.1"/>` : ''}${col ? `<path d="M${w / 2 - 4} ${a - 12}v8M${w / 2} ${a - 12}v8M${w / 2 + 4} ${a - 12}v8" stroke="${traco}" stroke-width="1.6"/>` : ''}`;
  }
  if (f.fam === 'nota') return `<rect width="${w}" height="${a}" fill="${cf || T.papel}" opacity="${cf ? 1 : .01}"/><path d="M12 .8H.8v${a - 1.6}H12" fill="none" stroke="${ct ? traco : T.dado[1]}" stroke-width="1.5" stroke-linejoin="round"/>${bloco(nome, 8, 4, w - 12, a - 8, { cor, ancora: 'start', tam: 11.5 })}`;
  if (f.fam === 'grupo') return `<rect x=".8" y=".8" width="${w - 1.6}" height="${a - 1.6}" rx="12" fill="none" stroke="${ct ? traco : T.dado[1]}" stroke-width="1.5" stroke-dasharray="8 4 1.5 4" stroke-linecap="round" pointer-events="none"/>${bloco(nome, w / 2, 7, w - 24, 16, { cor: T.tinta2, peso: 600, topo: true })}${ui ? `<rect x="2" y="2" width="${w - 4}" height="${a - 4}" rx="12" fill="none" stroke="transparent" stroke-width="12" pointer-events="stroke"/>${nome ? `<rect x="${w / 2 - 60}" y="3" width="120" height="20" fill="transparent"/>` : ''}` : ''}`;
  // piscinas e raias
  const fora = f.fam === 'pool', alvo = ui ? ' pointer-events="none"' : '', cab = fora && !f.exp ? '' : f.vert ? `<path d="M0 30h${w}" stroke="${traco}" stroke-width="1"${alvo}/>` : `<path d="M30 0v${a}" stroke="${traco}" stroke-width="1"${alvo}/>`;
  const texto = fora && !f.exp ? bloco(nome, w / 2, 4, w - 24, a - 8, { cor, peso: 600, tam: 13 }) : f.vert ? bloco(nome, w / 2, 3, w - 12, 25, { cor, peso: fora ? 650 : 500 }) : `<g transform="translate(15 ${a / 2}) rotate(-90)">${bloco(nome, 0, -13, a - 12, 26, { cor, peso: fora ? 650 : 500 })}</g>`;
  return `<rect width="${w}" height="${a}" fill="${cf || (fora && !f.exp ? T.cab : fora || !d.poolDe(f) ? T.pool[0] : 'none')}" stroke="${traco}" stroke-width="${fora ? 1.4 : 1}"${fora && !f.exp ? '' : alvo}/>${fora && !f.exp ? '' : `<rect width="${f.vert ? w : 30}" height="${f.vert ? 30 : a}" fill="${cf || T.cab}" stroke="${traco}" stroke-width="${fora ? 1.4 : 1}"/>`}${cab}${texto}${ui && fora && f.exp ? `<rect width="${w}" height="${a}" fill="none" stroke="transparent" stroke-width="8" pointer-events="stroke"/>` : ''}`;
}

const ROT = 11.5, LH = 14;
/** Onde fica o nome de eventos, decisões e dados: no lado sem ligações, se ninguém o moveu. */
function caixaRotulo(d, f) {
  const nome = ['evento', 'gateway', 'dado'].includes(f.fam) && d.nome(f.el).trim();
  if (!nome) return null;
  if (f.rot) { const q = quebrar(nome, Math.max(f.rot.w + 4, 84), ROT); return { cx: f.rot.x + f.rot.w / 2, y: f.rot.y, q, w: q.larg, h: q.linhas.length * LH }; }
  const q = quebrar(nome, f.fam === 'gateway' ? 124 : 104, ROT), alt = q.linhas.length * LH, c = centro(f), uso = [0, 0, 0, 0];
  for (const l of d.ligacoesDe(f.id)) if (l.pts && l.t !== 'association') uso[ladoDe(f, l.de === f.id ? l.pts[0] : l.pts.at(-1))] = 1;
  const cima = { cx: c.x, y: f.y - alt - 5 }, baixo = { cx: c.x, y: f.y + f.h + 4 };
  const r = f.t === 'boundaryEvent' ? { cx: f.x + f.w + q.larg / 2 + 4, y: f.y + f.h / 2 + 4 } : f.fam === 'gateway' ? (!uso[3] ? cima : !uso[1] ? baixo : { cx: f.x + f.w * .78 + q.larg / 2, y: f.y - alt + 9 }) : !uso[1] ? baixo : !uso[3] ? cima : { cx: f.x + f.w * .9 + q.larg / 2, y: f.y + f.h - 6 };
  const raia = [...d.f.values()].find((x) => (x.fam === 'raia' || (x.fam === 'pool' && x.exp)) && !x.vert && contem(x, c)); // não invade o cabeçalho da raia
  if (raia) r.cx = Math.max(r.cx, Math.max(...[...d.f.values()].filter((x) => (x.fam === 'raia' || (x.fam === 'pool' && x.exp)) && !x.vert && contem(x, c)).map((x) => x.x + 34)) + q.larg / 2);
  return { ...r, q, w: q.larg, h: alt };
}
/** Caixas que o rótulo de uma linha evita: elementos e nomes deles. */
const ocupadas = (d) => ({ caixas: [...d.f.values()].flatMap((f) => { if (fundoDe(f)) return []; const c = caixaRotulo(d, f); return c ? [f, { x: c.cx - c.w / 2, y: c.y, w: c.w, h: c.h }] : [f]; }), linhas: [...d.l.values()].flatMap((l) => segs(l.pts || []).map((s) => ({ ...s, w: s.w || .1, h: s.h || .1, l }))) });
function caixaRotuloLinha(d, l, ocup = null) {
  const nome = d.nome(l.el).trim();
  if (!nome) return null;
  const q = quebrar(nome, 116, ROT), alt = q.linhas.length * LH;
  if (l.rot) return { cx: l.rot.x + l.rot.w / 2, y: l.rot.y + l.rot.h / 2 - alt / 2, q, w: q.larg, h: alt };
  const deGw = d.f.get(l.de)?.fam === 'gateway', ts = l.pts.slice(1).map((p, i) => Math.hypot(p.x - l.pts[i].x, p.y - l.pts[i].y));
  const ordem = ts.map((t, i) => i).filter((i) => ts[i] >= 22 || ts.length === 1), em = (i, lado) => {
    const p = l.pts[i], r = l.pts[i + 1], deitada = Math.abs(p.y - r.y) < Math.abs(p.x - r.x), k = deGw && i === ordem[0] ? Math.min(.5, ((deitada ? q.larg / 2 : alt / 2) + 9) / (ts[i] || 1)) : .5, m = { x: p.x + (r.x - p.x) * k, y: p.y + (r.y - p.y) * k };
    return deitada ? { cx: m.x, y: lado > 0 ? m.y - alt - 3 : m.y + 3, q, w: q.larg, h: alt } : { cx: m.x + (q.larg / 2 + 6) * lado * (deGw && r.y < p.y ? -1 : 1), y: m.y - alt / 2, q, w: q.larg, h: alt };
  };
  if (!deGw) ordem.sort((a, b) => ts[b] - ts[a]);
  const todas = (ordem.length ? ordem : [0]).flatMap((i) => [em(i, 1), em(i, -1)]), { caixas, linhas } = ocup || ocupadas(d), bate = (c, o) => cruza({ x: c.cx - c.w / 2, y: c.y, w: c.w, h: c.h }, o), livres = todas.filter((c) => !caixas.some((o) => bate(c, o)));
  return livres.find((c) => !linhas.some((o) => o.l !== l && bate(c, o))) || livres[0] || todas[0];
}
const textoRotulo = (c, cor, papel) => `<text text-anchor="middle" font-size="${ROT}" fill="${cor}" stroke="${papel}" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke">${c.q.linhas.map((s, i) => `<tspan x="${num(c.cx)}" y="${num(c.y + 11 + i * LH)}">${escHTML(s)}</tspan>`).join('')}</text>`;

function trilha(pts, r = 8) {
  let s = `M${num(pts[0].x)} ${num(pts[0].y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1], t1 = Math.hypot(b.x - a.x, b.y - a.y) || 1, t2 = Math.hypot(c.x - b.x, c.y - b.y) || 1, k = Math.min(r, t1 / 2, t2 / 2);
    s += `L${num(b.x - ((b.x - a.x) / t1) * k)} ${num(b.y - ((b.y - a.y) / t1) * k)}Q${num(b.x)} ${num(b.y)} ${num(b.x + ((c.x - b.x) / t2) * k)} ${num(b.y + ((c.y - b.y) / t2) * k)}`;
  }
  return `${s}L${num(pts.at(-1).x)} ${num(pts.at(-1).y)}`;
}
function desenhoLinha(d, l, T, ui) {
  const pts = l.pts, n = pts.length, cor = visivel(d.cor(l)[1] || (l.t === 'sequenceFlow' ? T.linha : l.t === 'messageFlow' ? T.linha : T.dado[1]), T), ang = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const fim = pts[n - 1], gf = ang(pts[n - 2], fim), gi = ang(pts[0], pts[1]), t = Math.hypot(fim.x - pts[n - 2].x, fim.y - pts[n - 2].y) || 1, recuo = { sequenceFlow: 6, messageFlow: 9 }[l.t] || 0, corte = t > recuo + 1 ? { x: fim.x + ((pts[n - 2].x - fim.x) / t) * recuo, y: fim.y + ((pts[n - 2].y - fim.y) / t) * recuo } : fim;
  const dd = trilha([...pts.slice(0, -1), corte]), em = (p, g, s) => `<g transform="translate(${num(p.x)} ${num(p.y)}) rotate(${num(g)})">${s}</g>`;
  let extra = '', risco = '';
  if (l.t === 'sequenceFlow') {
    extra = em(fim, gf, `<path d="M0 0-10-4.4Q-8 0-10 4.4z" fill="${cor}" stroke="${cor}" stroke-linejoin="round"/>`);
    const dono = d.ref(l.de);
    if (dono?.getAttribute('default') === l.id) extra += em(pts[0], gi, `<path d="M8 5 13-5" stroke="${cor}" stroke-width="1.6" stroke-linecap="round"/>`);
    else if (filho(l.el, NS.bpmn, 'conditionExpression') && d.f.get(l.de)?.fam === 'atividade') extra += em(pts[0], gi, `<path d="M1 0 8-4.5 15 0 8 4.5z" fill="${T.papel}" stroke="${cor}" stroke-width="1.4"/>`);
  } else if (l.t === 'messageFlow') {
    risco = ' stroke-dasharray="7 5"';
    extra = `${em(fim, gf, `<path d="M-.8 0-10.4-5v10z" fill="${T.papel}" stroke="${cor}" stroke-width="1.4" stroke-linejoin="round"/>`)}<circle cx="${num(pts[0].x + Math.cos((gi * Math.PI) / 180) * 4)}" cy="${num(pts[0].y + Math.sin((gi * Math.PI) / 180) * 4)}" r="4" fill="${T.papel}" stroke="${cor}" stroke-width="1.4"/>`;
  } else {
    risco = ' stroke-dasharray="1 5"';
    const dir = l.el.getAttribute('associationDirection'), seta = `<path d="M-8-5 0 0-8 5" fill="none" stroke="${cor}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    if (l.t !== 'association' || dir === 'One' || dir === 'Both') extra += em(fim, gf, seta);
    if (dir === 'Both') extra += em(pts[0], gi + 180, seta);
  }
  return `${ui ? `<path class="bpn-alvo" d="${trilha(pts)}" fill="none" stroke="transparent" stroke-width="16" pointer-events="stroke"/>` : ''}<path class="bpn-traco" d="${dd}" fill="none" stroke="${cor}" stroke-width="1.6" stroke-linecap="round"${risco}/>${extra}`;
}
const fundoDe = (f) => f.fam === 'pool' || f.fam === 'raia' || f.fam === 'grupo' || (f.exp && SUBS.includes(f.t));
function camadas(d) {
  const fs = [...d.f.values()], peso = (f) => ({ pool: 0, raia: 1, grupo: 3 }[f.fam] ?? 2), area = (f) => f.w * f.h;
  return [fs.filter(fundoDe).sort((a, b) => peso(a) - peso(b) || area(b) - area(a)), [...d.l.values()], fs.filter((f) => !fundoDe(f) && f.t !== 'boundaryEvent'), fs.filter((f) => f.t === 'boundaryEvent')];
}
function desenhoTudo(d, T, ui = false) {
  const ocup = ocupadas(d), [fundos, linhas, nos, bordas] = camadas(d), forma = (f) => `<g data-id="${escHTML(f.id)}" transform="translate(${num(f.x)} ${num(f.y)})">${desenhoForma(d, f, T, ui)}</g>`;
  const rot = (x, c) => (c ? `<g data-rot="${escHTML(x.id)}">${ui ? `<rect x="${num(c.cx - c.w / 2 - 3)}" y="${num(c.y - 1)}" width="${num(c.w + 6)}" height="${num(c.h + 2)}" fill="transparent"/>` : ''}${textoRotulo(c, T.tinta, T.papel)}</g>` : '');
  return `${fundos.map(forma).join('')}${linhas.map((l) => `<g data-id="${escHTML(l.id)}">${desenhoLinha(d, l, T, ui)}</g>`).join('')}${[...nos, ...bordas].map(forma).join('')}${[...nos, ...bordas].map((f) => rot(f, caixaRotulo(d, f))).join('')}${linhas.map((l) => rot(l, caixaRotuloLinha(d, l, ocup))).join('')}`;
}
function limites(d, margem = 0) {
  const caixa = (c) => c && { x: c.cx - c.w / 2, y: c.y, w: c.w, h: c.h }, ocup = ocupadas(d);
  const u = uniao([...d.f.values(), ...[...d.f.values()].map((f) => caixa(caixaRotulo(d, f))).filter(Boolean), ...[...d.l.values()].flatMap((l) => [...segs(l.pts), caixa(caixaRotuloLinha(d, l, ocup))]).filter(Boolean)]) || { x: 0, y: 0, w: 400, h: 240 };
  return { x: u.x - margem, y: u.y - margem, w: u.w + 2 * margem, h: u.h + 2 * margem };
}
const svgDe = (d, r, { larg = num(r.w), alt = num(r.h), fundo = '#ffffff' } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" shape-rendering="geometricPrecision" width="${larg}" height="${alt}" viewBox="${[r.x, r.y, r.w, r.h].map(num).join(' ')}" font-family="${FONTE}">${fundo ? `<rect x="${num(r.x)}" y="${num(r.y)}" width="${num(r.w)}" height="${num(r.h)}" fill="${fundo}"/>` : ''}${desenhoTudo(d, TEMA.claro)}</svg>`;
const previa = (xml) => { const d = new Diagrama(xml), r = limites(d, 24); return `<div class="bpn-mini">${svgDe(d, r, { larg: '100%', alt: '100%', fundo: '' })}</div>`; };
async function pngDe(d, escala = 2) {
  const r = limites(d, 24), k = Math.min(escala, 12000 / Math.max(r.w, r.h), Math.sqrt(60e6 / (r.w * r.h))), img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgDe(d, r))}`;
  await img.decode();
  const c = h('canvas', { width: Math.round(r.w * k), height: Math.round(r.h * k) }), g = c.getContext('2d');
  g.scale(k, k); g.drawImage(img, 0, 0, r.w, r.h);
  return new Promise((ok) => c.toBlob(ok, 'image/png'));
}

// ================================================================= conferência do fluxo
const sel1 = (s) => (s.size === 1 ? [...s][0] : null);
function verificar(d) {
  const r = [], por = (texto, ids, acao) => r.push({ texto, ids, acao }), nos = [...d.f.values()].filter(ehFluxo), seq = [...d.l.values()].filter((l) => l.t === 'sequenceFlow');
  for (const e of new Set(nos.map((f) => f.el.parentElement))) {
    const k = nos.filter((f) => f.el.parentElement === e), dono = e.localName === 'process' ? d.pools().find((p) => d.procDePool(p) === e) : d.f.get(e.getAttribute('id')), onde = dono && d.nome(dono.el) ? ` em “${d.nome(dono.el)}”` : '';
    if (!k.some((f) => f.t === 'startEvent')) por(`Falta o evento de início${onde}`, dono ? [dono.id] : []);
    if (!k.some((f) => f.t === 'endEvent')) por(`Falta o evento de fim${onde}`, dono ? [dono.id] : []);
  }
  for (const f of nos) {
    const ent = seq.filter((l) => l.para === f.id), sai = seq.filter((l) => l.de === f.id), nome = d.nome(f.el).split('\n')[0] || TIPOS[f.t]?.[1] || 'Elemento', livre = f.el.getAttribute('triggeredByEvent') === 'true' || f.el.getAttribute('isForCompensation') === 'true';
    if (!ent.length && !sai.length && !livre && f.fam !== 'evento') { por(`“${nome}” está solto no desenho`, [f.id]); continue; }
    if (!ent.length && !livre && !['startEvent', 'boundaryEvent'].includes(f.t)) por(`Nada chega em “${nome}”`, [f.id]);
    if (!sai.length && !livre && f.t !== 'endEvent') por(`“${nome}” não leva a lugar nenhum`, [f.id]);
    if (f.fam === 'atividade' && !d.nome(f.el)) por('Há uma atividade sem nome', [f.id]);
    if (f.fam === 'gateway' && ent.length < 2 && sai.length < 2) por(`“${nome}” tem um caminho só`, [f.id]);
    if (['exclusiveGateway', 'inclusiveGateway'].includes(f.t) && sai.length > 1) { const sem = sai.filter((l) => !d.nome(l.el) && f.el.getAttribute('default') !== l.id); if (sem.length) por(`Saída de “${nome}” sem rótulo`, sem.map((l) => l.id)); }
  }
  const t = tortas(d);
  if (t.length) por(`${plural(t.length, 'linha passa', 'linhas passam')} por cima de caixas`, t.map((l) => l.id), 'reencaminhar');
  return r;
}

// ================================================================= ícones da paleta
const AZ = '#3b7ded', VD = '#2b9c4a', VM = '#d7372c', LR = '#d58200', AM = '#c59a00', CZ = '#8a8a90';
const p24 = (s) => `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
const losango = (s) => p24(`<path d="M12 3 21 12 12 21 3 12z" stroke="${AM}"/><g stroke="${AM}" stroke-width="1.7">${s}</g>`);
const ICONE = {
  startEvent: p24(`<circle cx="12" cy="12" r="8" stroke="${VD}"/>`), endEvent: p24(`<circle cx="12" cy="12" r="7.6" stroke="${VM}" stroke-width="3"/>`), meio: p24(`<circle cx="12" cy="12" r="8.4" stroke="${LR}" stroke-width="1.4"/><circle cx="12" cy="12" r="5.6" stroke="${LR}" stroke-width="1.4"/>`),
  timer: p24(`<circle cx="12" cy="12" r="8.6" stroke="${LR}" stroke-width="1.4"/><circle cx="12" cy="12" r="6" stroke="${LR}" stroke-width="1.2"/><path d="M12 8.6V12l2.2 1.4" stroke="${LR}" stroke-width="1.4"/>`), message: p24(`<circle cx="12" cy="12" r="8.8" stroke="${LR}" stroke-width="1.4"/><path d="M7.6 9h8.8v6H7.6zM7.8 9.3 12 12.6l4.2-3.3" stroke="${LR}" stroke-width="1.3"/>`),
  task: p24(`<rect x="3" y="5.5" width="18" height="13" rx="3.2" stroke="${AZ}"/>`), userTask: p24(`<rect x="3" y="5.5" width="18" height="13" rx="3.2" stroke="${AZ}"/><circle cx="8.4" cy="10.2" r="1.5" stroke="${AZ}" stroke-width="1.3"/><path d="M5.8 14.6c.4-1.6 1.4-2.2 2.6-2.2s2.2.6 2.6 2.2" stroke="${AZ}" stroke-width="1.3"/>`), subProcess: p24(`<rect x="3" y="5.5" width="18" height="13" rx="3.2" stroke="${AZ}"/><path d="M12 12.6v4M10 14.6h4" stroke="${AZ}" stroke-width="1.4"/>`),
  exclusiveGateway: losango('<path d="m9.6 9.6 4.8 4.8M14.4 9.6l-4.8 4.8"/>'), parallelGateway: losango('<path d="M12 8.2v7.6M8.2 12h7.6"/>'), inclusiveGateway: losango('<circle cx="12" cy="12" r="3.3"/>'), eventBasedGateway: losango('<circle cx="12" cy="12" r="4.1" stroke-width="1.1"/><path d="m12 9.9 2.1 1.5-.8 2.5h-2.6l-.8-2.5z" stroke-width="1.1"/>'),
  participant: p24(`<rect x="2.5" y="5" width="19" height="14" rx="1.6" stroke="${CZ}"/><path d="M6.5 5v14" stroke="${CZ}"/>`), lane: p24(`<rect x="2.5" y="5" width="19" height="14" rx="1.6" stroke="${CZ}"/><path d="M6.5 5v14M6.5 12h15" stroke="${CZ}"/>`),
  dataObjectReference: p24(`<path d="M6 3.5h8l4 4v13H6z" stroke="${CZ}"/><path d="M14 3.5v4h4" stroke="${CZ}"/>`), dataStoreReference: p24(`<ellipse cx="12" cy="6.6" rx="7" ry="2.6" stroke="${CZ}"/><path d="M5 6.6v10.8c0 3.4 14 3.4 14 0V6.6" stroke="${CZ}"/>`), textAnnotation: p24(`<path d="M9 5H5.5v14H9" stroke="${CZ}"/><path d="M11 9h8M11 12h8M11 15h5" stroke="${CZ}" stroke-width="1.4"/>`), group: p24(`<rect x="3.5" y="5" width="17" height="14" rx="3" stroke="${CZ}" stroke-dasharray="4 2.6"/>`),
  ligar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 18 6M10 5.5h8.5V14"/></svg>', tipo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13M13.5 4.5 17 8l-3.5 3.5M20 16H7M10.5 12.5 7 16l3.5 3.5"/></svg>',
  apagar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 7h14M9.5 7V4.8h5V7M7 7l.8 12.4h8.4L17 7M10.4 10.5v5.5M13.6 10.5v5.5"/></svg>', lapis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19l1-4.4L16.2 4.4l3.4 3.4L9.4 18z"/></svg>',
  rota: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h8v10h8M17 14l3 3-3 3"/></svg>', cima: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3.5" y="12" width="17" height="8" rx="1.5"/><path d="M12 9V3.6M9.3 6.3h5.4"/></svg>', baixo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="3.5" y="4" width="17" height="8" rx="1.5"/><path d="M12 15v5.4M9.3 17.7h5.4"/></svg>',
};
const PALETA_ITENS = [
  ['Eventos', [['startEvent', 'Início'], ['intermediateThrowEvent', 'Meio', { ic: 'meio' }], ['intermediateCatchEvent', 'Espera', { ic: 'timer', gatilho: 'timer', dica: 'Temporizador: espera um prazo ou uma data' }], ['intermediateCatchEvent', 'Mensagem', { ic: 'message', gatilho: 'message', dica: 'Espera chegar uma mensagem' }], ['endEvent', 'Fim']]],
  ['Atividades', [['task', 'Tarefa'], ['userTask', 'Usuário'], ['subProcess', 'Subprocesso']]],
  ['Decisões', [['exclusiveGateway', 'Exclusiva', { dica: 'Segue um caminho só (ou)' }], ['parallelGateway', 'Paralela', { dica: 'Segue todos os caminhos ao mesmo tempo (e)' }], ['inclusiveGateway', 'Inclusiva', { dica: 'Segue um ou mais caminhos (e/ou)' }], ['eventBasedGateway', 'Por evento', { dica: 'Segue o evento que acontecer primeiro' }]]],
  ['Participantes', [['participant', 'Piscina'], ['lane', 'Raia']]],
  ['Apoio', [['dataObjectReference', 'Documento'], ['dataStoreReference', 'Depósito'], ['textAnnotation', 'Anotação'], ['group', 'Grupo']]],
].map(([g, l]) => [g, l.map(([t, nome, o = {}]) => ({ t, nome, ic: o.ic || t, gatilho: o.gatilho, dica: o.dica || TIPOS[t][1] }))]);
const ALINHAR = {
  esq: ['Alinhar à esquerda', '<path d="M4 3v14"/><rect x="6.5" y="5" width="10" height="3.6" rx="1"/><rect x="6.5" y="11.4" width="6" height="3.6" rx="1"/>'], cx: ['Centralizar na horizontal', '<path d="M10 3v2M10 8.6v2.8M10 15v2"/><rect x="4.5" y="5" width="11" height="3.6" rx="1"/><rect x="6.5" y="11.4" width="7" height="3.6" rx="1"/>'],
  dir: ['Alinhar à direita', '<path d="M16 3v14"/><rect x="3.5" y="5" width="10" height="3.6" rx="1"/><rect x="7.5" y="11.4" width="6" height="3.6" rx="1"/>'], topo: ['Alinhar ao topo', '<path d="M3 4h14"/><rect x="5" y="6.5" width="3.6" height="10" rx="1"/><rect x="11.4" y="6.5" width="3.6" height="6" rx="1"/>'],
  cy: ['Centralizar na vertical', '<path d="M3 10h2M8.6 10h2.8M15 10h2"/><rect x="5" y="4.5" width="3.6" height="11" rx="1"/><rect x="11.4" y="6.5" width="3.6" height="7" rx="1"/>'], base: ['Alinhar à base', '<path d="M3 16h14"/><rect x="5" y="3.5" width="3.6" height="10" rx="1"/><rect x="11.4" y="7.5" width="3.6" height="6" rx="1"/>'],
  dh: ['Distribuir na horizontal', '<path d="M3 4v12M17 4v12"/><rect x="8" y="6" width="4" height="8" rx="1"/>'], dv: ['Distribuir na vertical', '<path d="M4 3h12M4 17h12"/><rect x="6" y="8" width="8" height="4" rx="1"/>'],
};
let prancheta = null; // elementos copiados; vale entre janelas

// ================================================================= editor
function editor(ctx) {
  estiloComum(ctx.root); estilo('bpmn', ESTILO);
  let d = null, sel = new Set(), acao = null, ligando = null, campo = null, els = new Map(), tam = new Map(), espaco = false, enquadrarJa = true, alvoLinha = null, lim = null;
  const v = { x: 0, y: 0, z: 1 }, toques = new Map(), os = document.getElementById('os'), T = () => TEMA[os.dataset.theme === 'dark' ? 'escuro' : 'claro'];
  const tela = h('div.bpn-tela', { html: `<svg class="bpn-svg" shape-rendering="geometricPrecision" font-family="${FONTE}"><g class="bpn-mundo"></g><g class="bpn-ui"></g></svg>` }), [mundo, ui] = tela.querySelectorAll('.bpn-mundo, .bpn-ui');
  const pad = h('div.bpn-pad', { hidden: true }), dica = h('div.bpn-dica', { hidden: true }), mapa = h('div.bpn-mapa', { hidden: true }), zoomN = h('button', { title: 'Tamanho real', onclick: () => zoom(1) });
  const controles = h('div.bpn-zoom', h('button', { title: 'Diminuir', onclick: () => zoom(v.z / 1.25) }, '−'), zoomN, h('button', { title: 'Aumentar', onclick: () => zoom(v.z * 1.25) }, '+'), h('button', { title: 'Ajustar à janela', onclick: () => enquadrar(), html: ico('<path d="M4 7.5V4h3.5M12.5 4H16v3.5M16 12.5V16h-3.5M7.5 16H4v-3.5"/>') }));
  const planoB = h('button.bpn-plano', { hidden: true, onclick: (e) => menuPlanos(e.currentTarget) });
  const palco = h('div.bpn-palco', tela, pad, dica, mapa, planoB, controles), paletaEl = h('aside.bpn-paleta'), inspetor = h('aside.of-inspector');
  ctx.root.append(h('div.pm-main', paletaEl, palco, inspetor));
  ctx.root.classList.toggle('ins-on', !estreita(ctx));
  const hist = historico(ctx, () => abrir(true));

  // ---------------------------------------------------------------- estado
  function abrir(mesmo = false) {
    const primeira = !d;
    d = new Diagrama(ctx.estado.xml, ctx.estado.plano || 0);
    if (!d.f.size && [...d.sem.values()].some((e) => TIPOS[e.localName] && e.localName !== 'participant' && e.localName !== 'lane') && d.planos.length === 1) { desenhar(d); ctx.estado.xml = d.texto(); }
    sel = new Set(mesmo ? [...sel].filter((id) => d.f.has(id) || d.l.has(id)) : []);
    if (!mesmo) enquadrarJa = true;
    render();
    if (!mesmo && d.f.size === 1) selecionar(d.f.keys()); // folha nova: já mostra os próximos passos
    const t = !mesmo && primeira ? tortas(d) : [];
    if (t.length) setTimeout(() => ctx.root.isConnected && aviso(ctx.root, `${plural(t.length, 'linha passa', 'linhas passam')} por cima de caixas neste arquivo`, 'Reencaminhar', () => refazer(tortas(d))), 500);
  }
  /** Grava no XML o que mudou, guarda o passo no histórico e redesenha. */
  function fechar(toc = new Set(), chave = null, painel = true) {
    d.crescer(toc);
    for (const l of d.l.values()) if (l.t === 'messageFlow' && [l.de, l.para].some((id) => toc.has(id) && d.f.get(id)?.fam === 'pool')) { const b = [[l.de, 0], [l.para, l.pts.length - 1]].some(([id, i]) => d.f.get(id)?.fam === 'pool' && !naBorda(d.f.get(id), l.pts[i])); if (b) { l.pts = rotear(d, l); toc.add(l.id); } }
    for (const id of toc) { const x = d.f.get(id) || d.l.get(id); if (x) d.gravar(x); }
    d.lotarRaias();
    ctx.estado.xml = d.texto(); ctx.estado.plano = d.n;
    hist.registrar(chave);
    render(painel);
  }
  const naBorda = (f, p) => contem(f, p, 2) && !contem(f, p, -2);
  const foto = (ids) => ({ f: [...ids].map((id) => d.f.get(id)).filter(Boolean).map((f) => [f, { x: f.x, y: f.y, w: f.w, h: f.h, rot: f.rot }]), l: [...d.l.values()].map((l) => [l, { pts: l.pts, rot: l.rot }]) });
  const repor = (k) => { for (const [x, s] of [...k.f, ...k.l]) Object.assign(x, s); };

  // ---------------------------------------------------------------- tela
  const area = () => { const r = palco.getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: palco.clientWidth, height: palco.clientHeight }; }; // largura sem a animação de abrir a janela
  const noMundo = (cx, cy) => { const r = area(); return { x: (cx - r.left - v.x) / v.z, y: (cy - r.top - v.y) / v.z }; };
  const naTela = (p) => ({ x: p.x * v.z + v.x, y: p.y * v.z + v.y });
  function ver(n = {}) {
    Object.assign(v, n);
    mundo.setAttribute('transform', `translate(${num(v.x)} ${num(v.y)}) scale(${v.z})`);
    const g = 20 * v.z * (v.z < .5 ? 2 : 1);
    Object.assign(tela.style, { backgroundSize: `${g}px ${g}px`, backgroundPosition: `${v.x}px ${v.y}px` });
    zoomN.textContent = `${Math.round(v.z * 100)}%`;
    campo?.lugar(); desenharUI(); desenharMapa();
  }
  function zoom(z, cx, cy) {
    const r = area(), px = cx == null ? r.width / 2 : cx - r.left, py = cy == null ? r.height / 2 : cy - r.top, n = clamp(z, .1, 4), k = n / v.z;
    ver({ z: n, x: px - (px - v.x) * k, y: py - (py - v.y) * k });
  }
  function enquadrar(q = limites(d), max = 1) {
    const r = area(), m = estreita(ctx) ? 18 : 40, z = clamp(Math.min((r.width - m * 2) / q.w, (r.height - m * 2) / q.h), .1, max);
    ver({ z, x: (r.width - q.w * z) / 2 - q.x * z, y: (r.height - q.h * z) / 2 - q.y * z });
  }
  function abertura() { // fluxo comprido abre legível, pelo começo; o mapa no canto mostra o todo
    const r = area(), q = limites(d), cabe = Math.min((r.width - 60) / q.w, (r.height - 60) / q.h);
    if (!r.width) return;
    enquadrarJa = false;
    if (cabe >= .6) return enquadrar();
    const z = clamp((r.height - 90) / q.h, estreita(ctx) ? .5 : .62, .9);
    ver({ z, x: 24 - q.x * z, y: q.h * z < r.height - 40 ? (r.height - q.h * z) / 2 - q.y * z : 24 - q.y * z });
  }
  function mostrar(ids) {
    const q = uniao([...ids].map((id) => d.f.get(id) || uniao(segs(d.l.get(id)?.pts || [])) || null).filter(Boolean)); if (!q) return;
    const r = area(), a = naTela(q), b = naTela({ x: q.x + q.w, y: q.y + q.h }), m = 50;
    let dx = 0, dy = 0;
    if (b.x - a.x > r.width - 2 * m || b.y - a.y > r.height - 2 * m) return enquadrar({ x: q.x - 40, y: q.y - 40, w: q.w + 80, h: q.h + 80 });
    if (a.x < m) dx = m - a.x; else if (b.x > r.width - m - (estreita(ctx) ? 0 : 140)) dx = r.width - m - (estreita(ctx) ? 0 : 140) - b.x;
    if (a.y < m) dy = m - a.y; else if (b.y > r.height - m) dy = r.height - m - b.y;
    if (dx || dy) ver({ x: v.x + dx, y: v.y + dy });
  }
  function render(painel = true) {
    lim = null; mundo.innerHTML = desenhoTudo(d, T(), true);
    els = new Map([...mundo.children].map((g) => [g.dataset.id || `r:${g.dataset.rot}`, g])); tam = new Map([...d.f.values()].map((f) => [f.id, `${f.w}|${f.h}`]));
    tela.classList.toggle('vazia', !d.f.size);
    if (enquadrarJa) requestAnimationFrame(abertura); else ver();
    planoB.hidden = d.planos.length < 2; planoB.textContent = nomePlano(d.n);
    if (painel) renderInspetor();
  }
  /** Redesenha só o que mudou (arrastar fica leve mesmo em fluxos grandes). */
  function pintar(ids) {
    const t = T(), ocup = ocupadas(d);
    lim = null;
    for (const id of ids) {
      const f = d.f.get(id), l = d.l.get(id), g = els.get(id), r = els.get(`r:${id}`), c = f ? caixaRotulo(d, f) : l && caixaRotuloLinha(d, l, ocup);
      if (!g) continue;
      if (l) g.innerHTML = desenhoLinha(d, l, t, true);
      else { g.setAttribute('transform', `translate(${num(f.x)} ${num(f.y)})`); const k = `${f.w}|${f.h}`; if (tam.get(id) !== k) { tam.set(id, k); g.innerHTML = desenhoForma(d, f, t, true); } }
      if (r && c) r.innerHTML = textoRotulo(c, t.tinta, t.papel);
    }
    desenharUI();
  }
  let guias = [];
  function desenharUI() {
    const z = v.z, s = [], retang = (q, r, cls, f = 5) => { const p = naTela(q); return `<rect class="${cls}" x="${num(p.x - f)}" y="${num(p.y - f)}" width="${num(q.w * z + 2 * f)}" height="${num(q.h * z + 2 * f)}" rx="${r}"/>`; };
    const um = sel1(sel), bola = (p, alca, cur, r = 5) => `<circle class="bpn-alca" data-alca="${alca}" cx="${num(p.x)}" cy="${num(p.y)}" r="${r}" style="cursor:${cur}"/>`;
    for (const id of sel) {
      const f = d?.f.get(id), l = d?.l.get(id);
      if (f) s.push(retang(f, f.fam === 'evento' ? f.w * z : f.fam === 'atividade' ? 12 : 6, 'bpn-sel'));
      if (l) s.push(`<path class="bpn-sel-linha" d="${trilha(l.pts.map(naTela))}"/>`);
    }
    if (alvoLinha && d.l.get(alvoLinha)) s.push(`<path class="bpn-sel-linha alvo" d="${trilha(d.l.get(alvoLinha).pts.map(naTela))}"/>`);
    for (const g of guias) { const [a, b] = [naTela(g[0]), naTela(g[1])]; s.push(`<path class="bpn-guia" d="M${num(a.x)} ${num(a.y)}L${num(b.x)} ${num(b.y)}"/>`); }
    const f = um && d.f.get(um), l = um && d.l.get(um);
    if (f && !acao?.livre && (f.fam === 'atividade' || ['nota', 'grupo', 'pool'].includes(f.fam)) && f.w * z > 24) for (const [k, x, y] of [['nw', 0, 0], ['ne', 1, 0], ['sw', 0, 1], ['se', 1, 1]]) { const p = naTela({ x: f.x + f.w * x, y: f.y + f.h * y }); s.push(bola({ x: p.x + (x ? 5 : -5), y: p.y + (y ? 5 : -5) }, k, k === 'nw' || k === 'se' ? 'nwse-resize' : 'nesw-resize')); }
    if (f?.fam === 'raia' && !f.vert && !acao?.livre) { const p = naTela({ x: f.x + f.w / 2, y: f.y + f.h }); s.push(`<rect class="bpn-alca" data-alca="raia" x="${num(p.x - 22)}" y="${num(p.y - 3.5)}" width="44" height="7" rx="3.5" style="cursor:ns-resize"/>`); }
    if (l && !acao?.livre) {
      if (reto(l.pts) && ['sequenceFlow', 'messageFlow'].includes(l.t)) l.pts.slice(1).forEach((q, i) => { const a = naTela(l.pts[i]), b = naTela(q), dv = Math.abs(a.x - b.x) < Math.abs(a.y - b.y); if (Math.hypot(a.x - b.x, a.y - b.y) > 34) s.push(`<rect class="bpn-alca seg" data-alca="seg:${i}" x="${num((a.x + b.x) / 2 - (dv ? 3 : 9))}" y="${num((a.y + b.y) / 2 - (dv ? 9 : 3))}" width="${dv ? 6 : 18}" height="${dv ? 18 : 6}" rx="3" style="cursor:${dv ? 'ew' : 'ns'}-resize"/>`); });
      s.push(bola(naTela(l.pts[0]), 'de', 'grab'), bola(naTela(l.pts.at(-1)), 'para', 'grab'));
    }
    ui.innerHTML = s.join('') + (acao?.extra || '');
    lugarPad();
  }
  function desenharMapa() {
    if (!d?.f.size || estreita(ctx)) { mapa.hidden = true; return; }
    const r = area(), q = (lim ||= limites(d, 20)), a = naTela(q), b = naTela({ x: q.x + q.w, y: q.y + q.h });
    mapa.hidden = a.x >= -60 && a.y >= -60 && b.x <= r.width + 60 && b.y <= r.height + 60;
    if (mapa.hidden) return;
    const k = Math.min(190 / q.w, 110 / q.h), t = T(), vis = { x: -v.x / v.z, y: -v.y / v.z, w: r.width / v.z, h: r.height / v.z }, vista = mapa._q === q && mapa.querySelector('.bpn-vista');
    if (vista) { for (const [n, x] of [['x', vis.x], ['y', vis.y], ['width', vis.w], ['height', vis.h]]) vista.setAttribute(n, x); return; } // mover a tela só muda a moldura
    Object.assign(mapa.style, { width: `${q.w * k}px`, height: `${q.h * k}px` }); mapa._k = { q, k }; mapa._q = q;
    mapa.innerHTML = `<svg viewBox="${q.x} ${q.y} ${q.w} ${q.h}">${[...d.f.values()].map((f) => (f.fam === 'pool' || f.fam === 'raia' ? `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" fill="none" stroke="${t.pool[1]}" stroke-width="${1 / k}"/>` : ehFluxo(f) ? `<rect x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" rx="${f.fam === 'evento' ? f.w : 8}" fill="${f.fam === 'evento' ? t[f.t === 'startEvent' ? 'inicio' : f.t === 'endEvent' ? 'fim' : 'meio'][1] : t[f.fam][1]}" opacity="${f.exp ? .25 : .75}"/>` : '')).join('')}<rect class="bpn-vista" x="${vis.x}" y="${vis.y}" width="${vis.w}" height="${vis.h}" rx="${4 / k}" stroke-width="${1.6 / k}"/></svg>`;
  }
  mapa.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const ir = (k) => { const r = mapa.getBoundingClientRect(), a = area(), m = mapa._k; ver({ x: a.width / 2 - (m.q.x + (k.clientX - r.left) / m.k) * v.z, y: a.height / 2 - (m.q.y + (k.clientY - r.top) / m.k) * v.z }); };
    ir(e);
    const fim = () => { removeEventListener('pointermove', ir, true); removeEventListener('pointerup', fim, true); };
    addEventListener('pointermove', ir, true); addEventListener('pointerup', fim, true);
  });

  // ---------------------------------------------------------------- seleção e arrastar
  function selecionar(ids, painel = true) { sel = new Set([...ids].filter((id) => d.f.has(id) || d.l.has(id))); desenharUI(); if (painel) renderInspetor(); }
  function arrastar(e, o) {
    const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, p0 = noMundo(x0, y0);
    let ult = e, on = false, raf = 0;
    const passo = () => { const p = noMundo(ult.clientX, ult.clientY); o.mover?.(p.x - p0.x, p.y - p0.y, ult, p); };
    const rolar = () => {
      raf = requestAnimationFrame(rolar);
      const r = area(), m = 30, { clientX: x, clientY: y } = ult;
      if (x < r.left || x > r.right || y < r.top || y > r.bottom) return;
      const dx = x < r.left + m ? 1 : x > r.right - m ? -1 : 0, dy = y < r.top + m ? 1 : y > r.bottom - m ? -1 : 0;
      if (dx || dy) { ver({ x: v.x + dx * 8, y: v.y + dy * 8 }); passo(); }
    };
    const mv = (k) => {
      if (k.pointerId !== id) return;
      ult = k;
      if (!on) { if (Math.hypot(k.clientX - x0, k.clientY - y0) < (e.pointerType === 'touch' ? 8 : 4)) return; on = true; clearTimeout(longo); acao.livre = true; if (o.comecar?.(k) === false) { fim(); return; } if (!o.parado) rolar(); }
      passo();
    };
    const up = (k) => { if (k.pointerId !== id) return; ult = k; fim(); if (on) o.soltar?.(k, noMundo(k.clientX, k.clientY)); else o.clique?.(k); desenharUI(); };
    const cancelar = () => { fim(); if (on) { o.cancelar?.(); render(); } };
    const cx = (k) => { if (k.pointerId === id) cancelar(); }, esc = (k) => { if (k.key === 'Escape') { k.preventDefault(); k.stopPropagation(); cancelar(); } };
    function fim() { cancelAnimationFrame(raf); clearTimeout(longo); removeEventListener('pointermove', mv, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', cx, true); removeEventListener('keydown', esc, true); acao = null; guias = []; alvoLinha = null; palco.classList.remove('bpn-movendo', 'bpn-pegando'); }
    const longo = o.segurar && e.pointerType === 'touch' ? setTimeout(() => { if (!on) { fim(); navigator.vibrate?.(10); o.segurar(x0, y0); } }, 520) : 0;
    addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', cx, true); addEventListener('keydown', esc, true);
    acao = { cancelar, livre: false, extra: '' };
  }
  function pinca() {
    const [a, b] = [...toques.values()], m = (p, q) => ({ x: (p.clientX + q.clientX) / 2, y: (p.clientY + q.clientY) / 2, t: Math.hypot(p.clientX - q.clientX, p.clientY - q.clientY) || 1 });
    let ant = m(a, b);
    const mv = (k) => { if (!toques.has(k.pointerId)) return; toques.set(k.pointerId, k); if (toques.size < 2) return; const n = m(...toques.values()); ver({ x: v.x + n.x - ant.x, y: v.y + n.y - ant.y }); zoom(v.z * (n.t / ant.t), n.x, n.y); ant = n; };
    const fim = () => { if (toques.size >= 2) return; removeEventListener('pointermove', mv, true); removeEventListener('pointerup', fim); removeEventListener('pointercancel', fim); };
    addEventListener('pointermove', mv, true); addEventListener('pointerup', fim); addEventListener('pointercancel', fim);
  }
  const moverTela = (e) => { let x = v.x, y = v.y; const cx = e.clientX, cy = e.clientY; palco.classList.add('bpn-pegando'); arrastar(e, { parado: true, mover: (_, __, k) => ver({ x: x + k.clientX - cx, y: y + k.clientY - cy }), clique: () => selecionar([]), segurar: (px, py) => menuVazio(px, py) }); };

  tela.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') { toques.set(e.pointerId, e); if (toques.size === 2) { acao?.cancelar(); pinca(); return; } if (toques.size > 2) return; }
    if (campo) campo.fim(true);
    if (e.button === 1 || (espaco && e.button === 0)) { e.preventDefault(); moverTela(e); return; }
    if (e.button !== 0 || acao) return;
    const alca = e.target.closest('[data-alca]')?.dataset.alca, rot = e.target.closest('[data-rot]')?.dataset.rot, id = rot || e.target.closest('[data-id]')?.dataset.id;
    if (ligando) { const a = ligando; ligando = null; dica.hidden = true; const b = id && d.f.get(id); if (b && b !== a) conectar(a, b); else desenharUI(); return; }
    if (alca) { const x = sel1(sel); if (alca === 'de' || alca === 'para') puxarPonta(e, d.l.get(x), alca); else if (alca.startsWith('seg:')) puxarTrecho(e, d.l.get(x), +alca.slice(4)); else if (alca === 'raia') puxarRaia(e, d.f.get(x)); else redimensionar(e, d.f.get(x), alca); return; }
    if (!id) { if (e.pointerType === 'touch') moverTela(e); else lacoSel(e); return; }
    const soma = e.shiftKey || e.metaKey || e.ctrlKey, ja = sel.has(id);
    if (soma) { const n = new Set(sel); if (ja) n.delete(id); else n.add(id); selecionar(n); return; }
    if (!ja) selecionar([id]);
    const clique = () => { if (sel.size > 1) selecionar([id]); }, segurar = (x, y) => menuDe(id, x, y);
    if (rot && (!d.f.has(id) || !sel.size || sel.size === 1)) puxarRotulo(e, id, { clique, segurar }); else if (d.l.has(id)) arrastar(e, { clique, segurar, comecar: () => false }); else mover(e, { clique, segurar });
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => toques.delete(e.pointerId), true);
  tela.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) zoom(v.z * Math.exp(-clamp(e.deltaY, -60, 60) * .01), e.clientX, e.clientY);
    else { const k = e.deltaMode ? 24 : 1, so = e.shiftKey && !e.deltaX; ver({ x: v.x - (so ? e.deltaY : e.deltaX) * k, y: v.y - (so ? 0 : e.deltaY) * k }); }
  }, { passive: false });
  tela.addEventListener('contextmenu', (e) => { e.preventDefault(); if (acao || e.pointerType === 'touch') return; const id = e.target.closest('[data-rot]')?.dataset.rot || e.target.closest('[data-id]')?.dataset.id; if (id) menuDe(id, e.clientX, e.clientY); else menuVazio(e.clientX, e.clientY); });
  let ultimo = { t: 0, x: 0, y: 0 };
  tela.addEventListener('pointerup', (e) => { // toque duplo (o dblclick do iOS não é confiável)
    const agora = performance.now();
    if (e.button > 0 || e.target.closest('[data-alca]')) return;
    if (agora - ultimo.t < 340 && Math.hypot(e.clientX - ultimo.x, e.clientY - ultimo.y) < 14) {
      ultimo.t = 0;
      const id = e.target.closest('[data-rot]')?.dataset.rot || e.target.closest('[data-id]')?.dataset.id, p = noMundo(e.clientX, e.clientY);
      setTimeout(() => { if (!id) criarEm({ t: 'task' }, p); else if (SUBS.includes(d.f.get(id)?.t) && !d.f.get(id).exp && d.planos.some((x) => x.getAttribute('bpmnElement') === id)) irPlano(d.planos.findIndex((x) => x.getAttribute('bpmnElement') === id)); else editar(id); });
    } else ultimo = { t: agora, x: e.clientX, y: e.clientY };
  });

  function lacoSel(e) {
    const antes = e.shiftKey ? new Set(sel) : new Set();
    arrastar(e, {
      mover(dx, dy, k, p) {
        const q = { x: Math.min(p.x, p.x - dx), y: Math.min(p.y, p.y - dy), w: Math.abs(dx), h: Math.abs(dy) }, t = naTela(q);
        acao.extra = `<rect class="bpn-laco" x="${t.x}" y="${t.y}" width="${q.w * v.z}" height="${q.h * v.z}"/>`;
        selecionar([...antes, ...[...d.f.values()].filter((f) => (['pool', 'raia', 'grupo'].includes(f.fam) || f.exp ? q.x < f.x && q.y < f.y && q.x + q.w > f.x + f.w && q.y + q.h > f.y + f.h : cruza(q, f))).map((f) => f.id)], false);
      },
      soltar: () => renderInspetor(), clique: () => { if (!e.shiftKey) selecionar([]); },
    });
  }
  /** Gruda no alinhamento de outras formas e devolve as linhas-guia. */
  function grudar(q, dx, dy, fora, k) {
    guias = [];
    if (k?.altKey || k?.metaKey) return [dx, dy];
    const m = { x: q.x + dx, y: q.y + dy, w: q.w, h: q.h }, tol = 6 / v.z, r = area(), vis = { x: -v.x / v.z, y: -v.y / v.z, w: r.width / v.z, h: r.height / v.z };
    const outros = [...d.f.values()].filter((f) => !fora.has(f.id) && ehFluxo(f) && f.t !== 'boundaryEvent' && !f.exp && cruza(f, vis)), melhor = [null, null];
    for (const f of outros) for (const [i, p, t] of [[0, 'x', 'w'], [1, 'y', 'h']]) for (const [a, b] of [[.5, .5], [0, 0], [1, 1]]) { const dif = f[p] + f[t] * b - m[p] - m[t] * a, peso = Math.abs(dif) + (a === .5 ? 0 : 2 / v.z); if (Math.abs(dif) < tol && (!melhor[i] || peso < melhor[i].peso - .01)) melhor[i] = { dif, peso, f, b }; }
    const nx = melhor[0] ? dx + melhor[0].dif : Math.round(dx / 5) * 5, ny = melhor[1] ? dy + melhor[1].dif : Math.round(dy / 5) * 5, n = { x: q.x + nx, y: q.y + ny, w: q.w, h: q.h };
    if (melhor[0]) { const { f, b } = melhor[0], x = f.x + f.w * b; guias.push([{ x, y: Math.min(f.y, n.y) - 12 }, { x, y: Math.max(f.y + f.h, n.y + n.h) + 12 }]); }
    if (melhor[1]) { const { f, b } = melhor[1], y = f.y + f.h * b; guias.push([{ x: Math.min(f.x, n.x) - 12, y }, { x: Math.max(f.x + f.w, n.x + n.w) + 12, y }]); }
    return [nx, ny];
  }
  const perimetro = (p, fora = new Set(), tol = 16) => [...d.f.values()].filter((f) => f.fam === 'atividade' && !fora.has(f.id) && contem(f, p, tol) && !contem(f, p, -tol)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
  const colarNaBorda = (f, host) => { const c = centro(f), ds = [[Math.abs(c.x - host.x), 'x', host.x], [Math.abs(c.x - host.x - host.w), 'x', host.x + host.w], [Math.abs(c.y - host.y), 'y', host.y], [Math.abs(c.y - host.y - host.h), 'y', host.y + host.h]].sort((a, b) => a[0] - b[0])[0], p = { x: clamp(c.x, host.x, host.x + host.w), y: clamp(c.y, host.y, host.y + host.h) }; p[ds[1]] = ds[2]; return [p.x - c.x, p.y - c.y]; };
  const fluxoSob = (f) => (ehFluxo(f) && !['startEvent', 'endEvent', 'boundaryEvent'].includes(f.t) && !d.ligacoesDe(f.id).some((l) => l.t === 'sequenceFlow') ? [...d.l.values()].find((l) => l.t === 'sequenceFlow' && d.f.get(l.de) && d.f.get(l.para) && !contem(d.f.get(l.de), centro(f)) && !contem(d.f.get(l.para), centro(f)) && atravessa(l.pts, f, Math.min(f.w, f.h) * .28)) : null);
  function mover(e, o) {
    let ids, base, q, toc, preso;
    arrastar(e, {
      ...o,
      comecar() {
        ids = d.juntos([...sel].filter((id) => d.f.has(id)));
        if (!ids.size) return false;
        preso = ids.size === 1 && d.f.get([...ids][0]).t === 'boundaryEvent' ? d.f.get([...ids][0]) : null;
        base = foto(ids); q = uniao([...sel].map((id) => d.f.get(id)).filter(Boolean)); palco.classList.add('bpn-movendo');
        return true;
      },
      mover(dx, dy, k) {
        repor(base); toc = new Set();
        [dx, dy] = grudar(q, dx, dy, ids, k);
        d.deslocar(ids, dx, dy, toc);
        if (preso) { const h1 = perimetro(centro(preso), ids, 40) || d.ref(preso.el.getAttribute('attachedToRef')) && d.f.get(preso.el.getAttribute('attachedToRef')); if (h1) { const [a, b] = colarNaBorda(preso, h1); d.deslocar(ids, a, b, toc); preso._host = h1.id; } guias = []; }
        const um = ids.size === 1 && d.f.get([...ids][0]); alvoLinha = um && !preso ? fluxoSob(um)?.id || null : null;
        pintar(new Set([...toc, ...[...toc].flatMap((id) => (d.l.has(id) ? [d.l.get(id).de, d.l.get(id).para] : []))]));
      },
      soltar() {
        if (!toc) return;
        const um = ids.size === 1 && d.f.get([...ids][0]);
        if (preso?._host) preso.el.setAttribute('attachedToRef', preso._host);
        else if (um && !fluxoSob(um) && ['intermediateCatchEvent', 'intermediateThrowEvent'].includes(um.t) && !d.ligacoesDe(um.id).some((l) => l.para === um.id)) prenderNaBorda(um, toc);
        const perdidas = d.mudarEscopo(ids), l = um && fluxoSob(um);
        if (l) encaixar(l, um, toc);
        acertar(ids, toc); fechar(toc);
        if (perdidas) aviso(ctx.root, `${plural(perdidas, 'ligação não cabia', 'ligações não cabiam')} no novo lugar e saiu`, 'Desfazer', hist.desfazer);
      },
      cancelar: () => repor(base),
    });
  }
  function prenderNaBorda(f, toc) {
    const host = perimetro(centro(f), new Set([f.id]), 12);
    if (!host) return false;
    const g = d.gatilho(f);
    d.trocar(f, 'boundaryEvent'); d.gatilho(f, GATILHOS.boundaryEvent.includes(g) ? g : 'timer'); f.el.setAttribute('attachedToRef', host.id);
    if (f.el.parentElement !== host.el.parentElement) d.anexar(host.el.parentElement, f.el);
    const [a, b] = colarNaBorda(f, host); d.deslocar(new Set([f.id]), a, b, toc);
    return true;
  }
  /** Solta um elemento em cima de uma seta: ele entra no meio do fluxo. */
  function encaixar(l, f, toc) {
    const { para } = l;
    if (f.el.parentElement !== l.el.parentElement) return;
    reapontar(l, 'para', f);
    const a = d.f.get(l.de), b = d.f.get(para), n = d.ligar('sequenceFlow', f.id, para, [centro(f), centro(b)]), proc = d.processo(f.el), d5 = (v2) => Math.ceil(v2 / 5) * 5;
    // Apertado entre os vizinhos: o resto do processo anda para a direita.
    const d1 = a.x + a.w + 46 - f.x, anda = new Set();
    if (d1 > 0 && centro(f).x > centro(a).x) d.deslocar(new Set([f.id]), d5(d1), 0, toc);
    const d2 = f.x + f.w + 46 - b.x;
    if (d2 > 0 && centro(b).x > centro(f).x - 1 && b.y < f.y + f.h && b.y + b.h > f.y) {
      const lim = Math.min(centro(f).x, b.x);
      for (const id of d.juntos([...d.f.values()].filter((k) => k !== f && k !== a && !['pool', 'raia', 'grupo'].includes(k.fam) && k.t !== 'boundaryEvent' && k.x >= lim && d.processo(k.el) === proc).map((k) => k.id))) anda.add(id);
      d.deslocar(anda, d5(d2), 0, toc);
    }
    l.rot = null; l.pts = rotear(d, l); n.pts = rotear(d, n); toc.add(l.id); toc.add(n.id); toc.add(f.id);
    acertar(anda, toc);
  }
  function reapontar(l, ponta, f) {
    const seq = l.t === 'sequenceFlow', tag = ponta === 'de' ? 'outgoing' : 'incoming', velho = d.f.get(l[ponta]);
    if (seq) { d.desmarcar(velho, tag, l.id); if (ponta === 'de' && velho?.el.getAttribute('default') === l.id) velho.el.removeAttribute('default'); d.marcar(f, tag, l.id); }
    l.el.setAttribute(ponta === 'de' ? 'sourceRef' : 'targetRef', f.id); l[ponta] = f.id;
  }
  /** Depois de mover: caminho novo para as linhas que ficaram ruins ou com curvas a mais. */
  function acertar(ids, toc) {
    const ruins = new Set(tortas(d).map((l) => l.id));
    for (const l of d.l.values()) {
      if (ids.has(l.de) === ids.has(l.para) || !['sequenceFlow', 'messageFlow'].includes(l.t)) continue;
      const n = rotear(d, l);
      if (ruins.has(l.id) || !reto(l.pts) || n.length < l.pts.length) { const a = meio(l.pts), b = meio(n); if (l.rot) l.rot = { ...l.rot, x: l.rot.x + b.x - a.x, y: l.rot.y + b.y - a.y }; l.pts = n; toc.add(l.id); }
    }
  }
  function refazer(ls) { const t = ls.filter((l) => l.de !== l.para); reencaminhar(d, t); fechar(new Set(t.map((l) => l.id))); }
  function redimensionar(e, f, k) {
    const base = foto([f.id, ...d.todasRaias(f.fam === 'pool' ? d.procDePool(f) : null).map((r) => r.id), ...d.presos(f).map((p) => p.id)]), o = { x: f.x, y: f.y, w: f.w, h: f.h }, presos = d.presos(f).map((p) => [p, (centro(p).x - f.x) / f.w, (centro(p).y - f.y) / f.h]);
    const conteudo = f.fam === 'pool' && f.exp ? uniao([...d.f.values()].filter((x) => x.fam !== 'raia' && x !== f && d.processo(x.el) === d.procDePool(f))) : f.exp && SUBS.includes(f.t) ? uniao([...d.f.values()].filter((x) => x !== f && f.el.contains(x.el))) : null;
    const [mw, ma] = { nota: [50, 28], grupo: [80, 60], pool: [f.exp ? 300 : 120, f.exp ? 60 * Math.max(1, d.raias(d.procDePool(f)).length) : 40] }[f.fam] || (f.exp ? [160, 100] : [60, 40]);
    let toc;
    arrastar(e, {
      mover(dx, dy) {
        repor(base); toc = new Set([f.id]);
        let x1 = o.x, y1 = o.y, x2 = o.x + o.w, y2 = o.y + o.h;
        const g = (n) => Math.round(n / 5) * 5;
        if (k.includes('w')) x1 = Math.min(g(x1 + dx), x2 - mw); else x2 = Math.max(g(x2 + dx), x1 + mw);
        if (k.includes('n')) y1 = Math.min(g(y1 + dy), y2 - ma); else y2 = Math.max(g(y2 + dy), y1 + ma);
        if (conteudo) { const cab = f.fam === 'pool' ? 72 : 20; x1 = Math.min(x1, conteudo.x - cab); y1 = Math.min(y1, conteudo.y - (f.fam === 'pool' ? 14 : 30)); x2 = Math.max(x2, conteudo.x + conteudo.w + 20); y2 = Math.max(y2, conteudo.y + conteudo.h + 14); }
        Object.assign(f, { x: x1, y: y1, w: x2 - x1, h: y2 - y1 });
        if (f.fam === 'pool' && f.exp) {
          const proc = d.procDePool(f), topo = d.raias(proc), ajuste = (r, i) => { if (!r) return; if (i) r.h = y2 - r.y; else { r.h += r.y - y1; r.y = y1; } const n = d.raias(null, r); ajuste(i ? n.at(-1) : n[0], i); };
          for (const r of d.todasRaias(proc)) { r.x += x1 - o.x; r.w += (x2 - x1) - o.w; toc.add(r.id); }
          ajuste(topo[0], 0); ajuste(topo.at(-1), 1);
        }
        for (const [p, a, b] of presos) { p.x = f.x + f.w * a - p.w / 2; p.y = f.y + f.h * b - p.h / 2; toc.add(p.id); }
        for (const id of [f.id, ...presos.map(([p]) => p.id)]) for (const l of d.ligacoesDe(id)) { l.pts = rotear(d, l, true); toc.add(l.id); }
        pintar(toc);
      },
      soltar() { if (!toc) return; for (const l of d.ligacoesDe(f.id)) l.pts = rotear(d, l); fechar(toc); }, cancelar: () => repor(base),
    });
  }
  function puxarRaia(e, r) {
    let base = foto(d.f.keys()), toc;
    arrastar(e, { mover(_, dy) { repor(base); toc = new Set(); d.alturaRaia(r, Math.round(dy / 5) * 5, toc); pintar(toc); }, soltar() { if (toc) { acertar(new Set([...toc].filter((id) => d.f.has(id) && ehFluxo(d.f.get(id)))), toc); fechar(toc); } }, cancelar: () => repor(base) });
  }
  function puxarRotulo(e, id, o) {
    const x = d.f.get(id) || d.l.get(id), c = x.pts ? caixaRotuloLinha(d, x) : caixaRotulo(d, x), antes = x.rot;
    arrastar(e, { ...o, mover(dx, dy) { x.rot = { x: num(c.cx - c.w / 2 + dx), y: num(c.y + dy), w: Math.ceil(c.w), h: c.h }; pintar([id]); }, soltar: () => fechar(new Set([id])), cancelar: () => { x.rot = antes; } });
  }
  function puxarTrecho(e, l, i) {
    const o = l.pts.map((p) => ({ ...p })), a = o[i], b = o[i + 1], deitada = Math.abs(a.y - b.y) < 1, ult = i === o.length - 2, passo = (p, q) => { const t = Math.hypot(q.x - p.x, q.y - p.y) || 1, k = Math.min(18, t / 3); return { x: p.x + ((q.x - p.x) / t) * k, y: p.y + ((q.y - p.y) / t) * k }; };
    const fa = d.f.get(l.de), fb = d.f.get(l.para), desliza = (f, p) => f?.fam === 'atividade' && (deitada ? p.y > f.y + 6 && p.y < f.y + f.h - 6 : p.x > f.x + 6 && p.x < f.x + f.w - 6);
    arrastar(e, {
      mover(dx, dy) {
        const m = (p) => (deitada ? { x: p.x, y: Math.round(p.y + dy) } : { x: Math.round(p.x + dx), y: p.y }), pts = o.map((p) => ({ ...p })), q = [m(a), m(b)];
        const ini = i === 0 ? (desliza(fa, q[0]) ? [q[0]] : [a, passo(a, b), m(passo(a, b))]) : [...pts.slice(0, i), q[0]], fim = ult ? (desliza(fb, q[1]) ? [q[1]] : [m(passo(b, a)), passo(b, a), b]) : [q[1], ...pts.slice(i + 2)];
        l.pts = [...ini, ...fim]; pintar([l.id, l.de, l.para]);
      },
      soltar() { l.pts = limpar(l.pts); fechar(new Set([l.id])); }, cancelar: () => { l.pts = o; },
    });
  }
  function elastico(a, p, alvo, ok) {
    const c = a.fam ? borda(a, p, centro(a)) : a, A = naTela(dentroSeguro(a, p) ? centro(a) : c), B = naTela(p), q = alvo && naTela(alvo);
    acao.extra = `<path class="bpn-elastico${alvo && !ok ? ' nao' : ''}" d="M${num(A.x)} ${num(A.y)}L${num(B.x)} ${num(B.y)}"/><circle class="bpn-elastico-fim${alvo && !ok ? ' nao' : ''}" cx="${num(B.x)}" cy="${num(B.y)}" r="5"/>${q ? `<rect class="bpn-destino${ok ? '' : ' nao'}" x="${num(q.x - 5)}" y="${num(q.y - 5)}" width="${num(alvo.w * v.z + 10)}" height="${num(alvo.h * v.z + 10)}" rx="10"/>` : ''}`;
    desenharUI();
  }
  const dentroSeguro = (f, p) => f.fam && dentroDe(f, p);
  const formaEm = (p, fora) => [...d.f.values()].filter((f) => f !== fora && f.fam !== 'raia' && f.fam !== 'grupo' && contem(f, p, 4)).sort((a, b) => a.w * a.h - b.w * b.h)[0] || null;
  const alvoDe = (a, p) => { const f = formaEm(p, a); return f && (f === d.poolDe(a) || f.el.contains(a.el)) ? null : f; };
  function ligarDe(f, e) {
    if (!e) { ligando = f; dica.textContent = 'Toque no destino da ligação'; dica.hidden = false; pad.hidden = true; return; }
    arrastar(e, {
      mover: (_, __, ___, p) => { const b = alvoDe(f, p); elastico(f, p, b, b && d.podeLigar(f, b)); },
      soltar(k, p) { const r = area(); if (k.clientX < r.left || k.clientX > r.right || k.clientY < r.top || k.clientY > r.bottom) return; const b = alvoDe(f, p); if (b) conectar(f, b); else if (ehFluxo(f) && f.t !== 'endEvent') criarEm({ t: 'task' }, p, f); },
      clique: () => ligarDe(f),
    });
  }
  function conectar(a, b) {
    const t = d.podeLigar(a, b);
    if (!t) { aviso(ctx.root, a.t === 'endEvent' ? 'Nada sai de um evento de fim' : b.t === 'startEvent' ? 'Nada chega em um evento de início' : a.el.parentElement !== b.el.parentElement && d.poolDe(a) === d.poolDe(b) ? 'O fluxo não atravessa a borda do subprocesso' : 'Esses elementos não se ligam'); return null; }
    if ([...d.l.values()].some((l) => l.de === a.id && l.para === b.id && l.t === t)) return null;
    const l = d.ligar(t, a.id, b.id, [centro(a), centro(b)]); l.pts = rotear(d, l);
    sel = new Set([l.id]); fechar(new Set([l.id]));
    return l;
  }
  function puxarPonta(e, l, ponta) {
    const o = l.pts, fixo = d.f.get(ponta === 'de' ? l.para : l.de), meu = d.f.get(l[ponta]), par = (b) => (ponta === 'de' ? d.podeLigar(b, fixo) : d.podeLigar(fixo, b)) === l.t;
    if (!fixo || !meu || l.t.startsWith('data')) return;
    arrastar(e, {
      mover: (_, __, ___, p) => { const b = formaEm(p, fixo); elastico(fixo, p, b === meu || !b || b.fam === 'pool' && b === d.poolDe(meu) ? null : b, b && par(b)); },
      soltar(_, p) {
        const b = formaEm(p, fixo);
        if (b && b !== meu && par(b)) { reapontar(l, ponta, b); l.pts = rotear(d, l); l.rot = null; } else if (b === meu && meu.fam === 'atividade') {
          const s = ladoDe(meu, p), q = s % 2 ? { x: clamp(p.x, meu.x + 8, meu.x + meu.w - 8), y: s === 1 ? meu.y + meu.h : meu.y } : { x: s ? meu.x : meu.x + meu.w, y: clamp(p.y, meu.y + 8, meu.y + meu.h - 8) };
          const i = ponta === 'de' ? 0 : o.length - 1, viz = o[ponta === 'de' ? 1 : o.length - 2], pts = o.map((x) => ({ ...x })); pts[i] = q;
          if (o.length > 2 && ladoDe(meu, o[i]) === s) { if (s % 2) pts[ponta === 'de' ? 1 : i - 1] = { x: q.x, y: viz.y }; else pts[ponta === 'de' ? 1 : i - 1] = { x: viz.x, y: q.y }; } else if (Math.abs(q.x - viz.x) > 1 && Math.abs(q.y - viz.y) > 1) { const [dx, dy] = LADOS[s], k = { x: q.x + dx * 18, y: q.y + dy * 18 }, j = s % 2 ? { x: viz.x, y: k.y } : { x: k.x, y: viz.y }; pts.splice(ponta === 'de' ? 1 : i, 0, ...(ponta === 'de' ? [k, j] : [j, k])); }
          l.pts = limpar(pts);
        } else return;
        fechar(new Set([l.id]));
      },
    });
  }

  // ---------------------------------------------------------------- criar
  const livreEm = (q, fora) => ![...d.f.values()].some((f) => f !== fora && ['evento', 'atividade', 'gateway', 'dado', 'nota'].includes(f.fam) && !f.exp && cruza({ x: q.x - 14, y: q.y - 14, w: q.w + 28, h: q.h + 28 }, f));
  function nascer(f, toc = new Set()) {
    toc.add(f.id); sel = new Set([f.id]); fechar(toc); mostrar([f.id]);
    if (!['startEvent', 'endEvent', 'intermediateCatchEvent', 'intermediateThrowEvent', 'parallelGateway', 'eventBasedGateway'].includes(f.t) && matchMedia('(hover: hover)').matches) editar(f.id);
  }
  function criarEm(it, p, de = null) {
    const toc = new Set(), [, , w, a] = TIPOS[it.t];
    if (it.t === 'participant') return nascer(d.criarPool(p.x - 360, p.y - 110, 'Piscina'), toc);
    if (it.t === 'lane') {
      const pool = d.pools().find((x) => x.exp && contem(x, p)) || (d.pools().length ? d.pools().find((x) => x.exp) : null), solta = !d.pools().length && d.raias(d.principal());
      const base = [...d.f.values()].find((f) => f.fam === 'raia' && contem(f, p)) || pool || (solta?.length ? solta.at(-1) : d.criarPool(p.x - 360, p.y - 110, 'Piscina'));
      return nascer(d.adicionarRaia(base, true, toc), toc);
    }
    let x = Math.round(p.x - w / 2), y = Math.round(p.y - a / 2);
    if (it.t !== 'group') { const g = grudar({ x, y, w, h: a }, 0, 0, new Set()); guias = []; x += g[0]; y += g[1]; }
    const f = d.criar(it.t, x, y, { gatilho: it.gatilho });
    const l = !de && fluxoSob(f);
    if (l) encaixar(l, f, toc); else if (!de && it.t.startsWith('intermediate')) prenderNaBorda(f, toc); else if (de) { const t = d.podeLigar(de, f); if (t) { const n = d.ligar(t, de.id, f.id, [centro(de), centro(f)]); n.pts = rotear(d, n); toc.add(n.id); } }
    return nascer(f, toc);
  }
  /** Passo novo entre f e o que vem depois: o resto do processo anda para a direita se faltar espaço. */
  function inserirDepois(f, it, l) {
    const [, , w, a] = TIPOS[it.t], b = d.f.get(l.para), toc = new Set(), x = f.x + f.w + 56, alinhado = b.x >= f.x + f.w && b.y < centro(f).y && b.y + b.h > centro(f).y;
    let y = centro(f).y - a / 2;
    if (!alinhado) while (!livreEm({ x, y, w, h: a }, f) && y < centro(f).y + 500) y += 110;
    const n = d.criar(it.t, Math.round(x), Math.round(y), { gatilho: it.gatilho, pai: f.el.parentElement });
    encaixar(l, n, toc); nascer(n, toc);
  }
  /** Próximo passo: entra à direita do elemento, já ligado, no primeiro espaço livre. */
  function proximo(f, it) {
    const sai = d.ligacoesDe(f.id).filter((l) => l.t === 'sequenceFlow' && l.de === f.id);
    if (sai.length === 1 && f.fam !== 'gateway' && it.t !== 'endEvent' && ehFluxo({ fam: TIPOS[it.t][0] }) && d.f.has(sai[0].para)) return inserirDepois(f, it, sai[0]);
    const [, , w, a] = TIPOS[it.t], nota = it.t === 'textAnnotation', dado = TIPOS[it.t][0] === 'dado', gap = f.fam === 'gateway' ? 84 : 56, c = centro(f), raia = [...d.f.values()].find((r) => r.fam === 'raia' && contem(r, c) && !d.raias(null, r).length);
    let q = null;
    if (nota || dado) for (const [dx, dy] of nota ? [[30, -f.h / 2 - a - 26], [30, f.h / 2 + 26], [180, -f.h / 2 - a - 26], [f.w / 2 + 40, -a / 2]] : [[-w / 2, f.h / 2 + 34], [-w / 2, -f.h / 2 - a - 34], [40, f.h / 2 + 34]]) { const r = { x: c.x + dx, y: c.y + dy, w, h: a }; if (livreEm(r, f)) { q = r; break; } }
    const toc = new Set(), host = f.t === 'boundaryEvent' && d.f.get(f.el.getAttribute('attachedToRef')), x0 = f.x + f.w + (host ? 26 : gap), y0 = host && c.y > centro(host).y ? host.y + host.h + 34 + a / 2 : c.y;
    for (const dy of q ? [] : [0, 110, -110, 220, -220]) { const r = { x: x0, y: y0 + dy - a / 2, w, h: a }; if (livreEm(r, f) && (!raia || (!dy && !host) || (r.y > raia.y + 8 && r.y + a < raia.y + raia.h - 8))) { q = r; break; } }
    if (!q && raia) { // sem lugar na raia: ela cresce para baixo
      const r = { x: x0, y: y0 - a / 2, w, h: a }, dela = [...d.f.values()].filter((k) => !fundoDe(k) && k !== f && contem(raia, centro(k)));
      while (dela.some((k) => cruza({ x: r.x - 14, y: r.y - 14, w: w + 28, h: a + 28 }, k))) r.y += 20;
      const falta = r.y + a + 16 - raia.y - raia.h; if (falta > 0) d.alturaRaia(raia, Math.ceil(falta), toc);
      q = r;
    }
    for (let y = y0 - a / 2; !q; y += 110) if (livreEm({ x: x0, y, w, h: a }, f) || y > y0 + 900) q = { x: x0, y };
    const n = d.criar(it.t, Math.round(q.x), Math.round(q.y), { gatilho: it.gatilho, pai: f.el.parentElement }), t = d.podeLigar(nota ? n : f, nota ? f : n);
    if (t) { const l = d.ligar(t, nota ? n.id : f.id, nota ? f.id : n.id, [c, centro(n)]); l.pts = rotear(d, l); toc.add(l.id); }
    acertar(new Set([...toc].filter((id) => d.f.has(id) && ehFluxo(d.f.get(id)))), toc); nascer(n, toc);
  }
  function rapido(it) {
    const f = sel.size === 1 && d.f.get(sel1(sel)), r = area(), [, , w, a] = TIPOS[it.t];
    if (f && (f.fam === 'raia' || f.fam === 'pool') && it.t === 'lane') { const toc = new Set(); return nascer(d.adicionarRaia(f, true, toc), toc); }
    if (f && ehFluxo(f) && f.t !== 'endEvent' && !['startEvent', 'participant', 'lane', 'group'].includes(it.t)) return proximo(f, it);
    const c = noMundo(r.left + r.width / 2, r.top + r.height / 2);
    for (let i = 0; i < 12 && !['participant', 'lane', 'group'].includes(it.t) && !livreEm({ x: c.x - w / 2, y: c.y - a / 2, w, h: a }); i++) c.y += 100;
    return criarEm(it, c);
  }
  function paleta() {
    paletaEl.replaceChildren(...PALETA_ITENS.map(([g, l]) => h('section', h('h4', g), h('div', ...l.map((it) => {
      const b = h('button.bpn-item', { title: it.dica, 'data-t': it.t, html: ICONE[it.ic] }, h('small', it.nome)), [, , w, a] = TIPOS[it.t];
      b.addEventListener('pointerdown', (e) => {
        if (e.button > 0 || acao) return;
        if (campo) campo.fim(true);
        arrastar(e, {
          comecar: (k) => !(e.pointerType === 'touch' && estreita(ctx) && Math.abs(k.clientX - e.clientX) > Math.abs(k.clientY - e.clientY)),
          mover(_, __, k, p) {
            const z = it.t === 'participant' || it.t === 'group' || it.t === 'lane' ? .4 : 1, q = { x: p.x - (w * z) / 2, y: p.y - (a * z) / 2, w: w * z, h: a * z }, t = naTela(q), fam = TIPOS[it.t][0], l = ehFluxo({ fam }) ? fluxoSob({ ...q, t: it.t, fam, id: '', el: null }) : null;
            alvoLinha = l?.id || null;
            acao.extra = `<rect class="bpn-fantasma" x="${num(t.x)}" y="${num(t.y)}" width="${num(q.w * v.z)}" height="${num(q.h * v.z)}" rx="${fam === 'evento' ? 99 : 9}"${fam === 'gateway' ? ` transform="rotate(45 ${num(t.x + (q.w * v.z) / 2)} ${num(t.y + (q.h * v.z) / 2)}) scale(1)"` : ''}/>`;
            desenharUI();
          },
          soltar(k, p) { const r = area(); if (k.clientX > r.left && k.clientX < r.right && k.clientY > r.top && k.clientY < r.bottom) criarEm(it, p); },
          clique: () => rapido(it),
        });
      });
      b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rapido(it); } });
      return b;
    })))));
  }

  // ---------------------------------------------------------------- nome no lugar
  function editar(id) {
    const f = d.f.get(id), l = d.l.get(id), x = f || l;
    if (!x || (l && !['sequenceFlow', 'messageFlow'].includes(l.t))) return;
    campo?.fim(true);
    sel = new Set([id]); desenharUI();
    const t = h('textarea.bpn-campo', { rows: 1, 'aria-label': 'Nome', placeholder: l ? 'Rótulo' : TIPOS[f.t]?.[1] || 'Nome' }), antes = d.nome(x.el);
    t.value = antes;
    const medir = () => { t.style.height = '0'; t.style.height = `${t.scrollHeight + 2}px`; };
    const lugar = () => {
      const c = l ? caixaRotuloLinha(d, l) || { cx: meio(l.pts).x, y: meio(l.pts).y - 9, w: 60, h: 18 } : f.fam === 'evento' || f.fam === 'gateway' || f.fam === 'dado' ? caixaRotulo(d, f) || { cx: centro(f).x, y: f.y + f.h + 3, w: 90, h: 18 } : f.fam === 'pool' && f.exp || f.fam === 'raia' ? { cx: f.x + 100, y: centro(f).y - 12, w: 170, h: 24 } : f.exp ? { cx: centro(f).x, y: f.y + 5, w: f.w - 30, h: 20 } : { cx: centro(f).x, y: f.y, w: f.w - 8, h: f.h };
      const p = naTela({ x: c.cx, y: c.y }), w = clamp(Math.max(c.w * v.z, 132), 132, 340), dentro = f && !f.exp && ['atividade', 'nota'].includes(f.fam);
      t.style.width = `${w}px`; t.style.fontSize = `${clamp(12 * v.z, 12.5, 20)}px`; medir();
      t.style.left = `${p.x - w / 2}px`; t.style.top = `${dentro ? p.y + (c.h * v.z - t.offsetHeight) / 2 : p.y - 3}px`;
    };
    let feito = false;
    const fim = (ok) => {
      if (feito) return; feito = true; campo = null; t.remove();
      const n = t.value.trim();
      if (ok && n !== antes) { d.renomear(x.el, n); fechar(new Set([id])); } else desenharUI();
    };
    t.addEventListener('input', lugar);
    t.addEventListener('blur', () => fim(true));
    t.addEventListener('pointerdown', (e) => e.stopPropagation());
    t.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.isComposing) return;
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); fim(true); } else if (e.key === 'Escape') { e.preventDefault(); fim(false); } else if (e.key === 'Tab') { e.preventDefault(); fim(true); const k = d.f.get(id); if (k && ehFluxo(k) && k.t !== 'endEvent') proximo(k, { t: 'task' }); }
    });
    palco.append(t); campo = { fim, lugar }; lugar(); t.focus({ preventScroll: true }); t.select(); pad.hidden = true;
  }

  // ---------------------------------------------------------------- ações
  function apagar() {
    if (!sel.size) return;
    const n = sel.size, pool = [...sel].map((id) => d.f.get(id)).find((f) => f?.fam === 'pool' && f.exp), um = sel1(sel), f = um && d.f.get(um);
    // Tira do meio do fluxo: quem vinha antes passa a apontar para quem vinha depois.
    const ent = f && ehFluxo(f) ? d.ligacoesDe(um).filter((l) => l.t === 'sequenceFlow') : [], toc = new Set();
    const a = ent.filter((l) => l.para === um), b = ent.filter((l) => l.de === um);
    let ponte = null;
    if (a.length === 1 && b.length === 1 && a[0].de !== b[0].para && f.t !== 'boundaryEvent') ponte = [a[0].de, b[0].para, d.nome(a[0].el)];
    d.apagar(sel);
    if (ponte && d.f.has(ponte[0]) && d.f.has(ponte[1]) && ![...d.l.values()].some((l) => l.de === ponte[0] && l.para === ponte[1])) { const l = d.ligar('sequenceFlow', ponte[0], ponte[1], [centro(d.f.get(ponte[0])), centro(d.f.get(ponte[1]))], { nome: ponte[2] }); l.pts = rotear(d, l); toc.add(l.id); }
    sel = new Set(); fechar(toc);
    if (n > 1 || pool) aviso(ctx.root, pool ? 'Piscina apagada com o conteúdo' : `${n} itens apagados`, 'Desfazer', hist.desfazer);
  }
  function copiar() {
    const ids = d.juntos([...sel].filter((id) => d.f.has(id) && !['pool', 'raia'].includes(d.f.get(id).fam)));
    for (const id of ids) { const f = d.f.get(id); if (f.t === 'boundaryEvent' && !ids.has(f.el.getAttribute('attachedToRef'))) ids.delete(id); } // evento de borda só vai junto com a atividade
    const fs = [...ids].map((id) => d.f.get(id)), ls = [...d.l.values()].filter((l) => ids.has(l.de) && ids.has(l.para)), s = new XMLSerializer();
    if (!fs.length) return false;
    const topo = (x) => !fs.some((f) => f.el !== x.el && f.el.contains(x.el));
    prancheta = { els: fs.filter(topo).map((f) => s.serializeToString(f.el)), linhas: ls.filter(topo).map((l) => s.serializeToString(l.el)), di: [...fs, ...ls].map((x) => s.serializeToString(x.di)), u: uniao(fs), n: 0 };
    return true;
  }
  function colar(p) {
    if (!prancheta) return;
    const { u } = prancheta, dx = p ? p.x - u.x - u.w / 2 : 30 * ++prancheta.n, dy = p ? p.y - u.y - u.h / 2 : 30 * prancheta.n;
    const doc = new DOMParser().parseFromString(`<r>${prancheta.els.join('')}<s/>${prancheta.linhas.join('')}<s/>${prancheta.di.join('')}</r>`, 'application/xml'), novos = new Map(), tudo = [...doc.getElementsByTagName('*')];
    for (const e of tudo) { const id = e.getAttribute('id'); if (id) novos.set(id, d.id(id.replace(/_(di_?)?[a-z0-9]{0,9}$/i, '') || 'El')); }
    for (const e of tudo) { for (const a of [...e.attributes]) if (novos.has(a.value) && a.name !== 'name') a.value = novos.get(a.value); if (!e.children.length && novos.has(e.textContent.trim())) e.textContent = novos.get(e.textContent.trim()); }
    for (const e of tudo) if (/^(incoming|outgoing)$/.test(e.localName) && ![...novos.values()].includes(e.textContent.trim())) e.remove();
    const partes = [[], [], []]; let i = 0;
    for (const e of [...doc.documentElement.children]) if (e.localName === 's' && !e.namespaceURI) i++; else partes[i].push(d.doc.importNode(e, true));
    const pai = d.escopo({ x: u.x + dx + u.w / 2, y: u.y + dy + u.h / 2 });
    for (const e of [...partes[0], ...partes[1]]) { if (e.localName === 'dataObjectReference') { const o = d.novo(NS.bpmn, 'dataObject', { id: d.id('DataObject') }); d.anexar(pai, o); e.setAttribute('dataObjectRef', o.getAttribute('id')); } d.anexar(pai, e); }
    for (const e of partes[2]) d.plano.append(e);
    d.ler();
    const ids = new Set(partes[2].map((e) => e.getAttribute('bpmnElement')).filter((id) => d.f.has(id))), toc = new Set();
    d.deslocar(ids, dx, dy, toc); for (const id of ids) toc.add(id);
    sel = new Set(ids); fechar(toc); mostrar(ids);
  }
  function duplicar() { const p = prancheta; if (copiar()) colar(); prancheta = p || prancheta; }
  const selecionaveis = () => [...d.f.values()].filter((f) => sel.has(f.id) && (ehFluxo(f) || ['dado', 'nota', 'grupo'].includes(f.fam)) && f.t !== 'boundaryEvent');
  function alinhar(k) {
    const fs = selecionaveis(), u = uniao(fs), toc = new Set();
    if (fs.length < 2) return;
    const eixo = { esq: 'x', cx: 'x', dir: 'x', dh: 'x' }[k] || 'y', t = eixo === 'x' ? 'w' : 'h';
    if (k === 'dh' || k === 'dv') {
      const o = [...fs].sort((a, b) => a[eixo] + a[t] / 2 - b[eixo] - b[t] / 2), vao = (u[t] - o.reduce((s, f) => s + f[t], 0)) / (o.length - 1); let p = u[eixo];
      for (const f of o) { const dif = Math.round(p - f[eixo]); d.deslocar(d.juntos([f.id]), eixo === 'x' ? dif : 0, eixo === 'x' ? 0 : dif, toc); p += f[t] + vao; }
    } else for (const f of fs) { const dif = { esq: u.x - f.x, dir: u.x + u.w - f.x - f.w, cx: u.x + u.w / 2 - f.x - f.w / 2, topo: u.y - f.y, base: u.y + u.h - f.y - f.h, cy: u.y + u.h / 2 - f.y - f.h / 2 }[k]; d.deslocar(d.juntos([f.id]), eixo === 'x' ? dif : 0, eixo === 'x' ? 0 : dif, toc); }
    const ids = new Set(fs.map((f) => f.id));
    for (const l of d.l.values()) if ((ids.has(l.de) || ids.has(l.para)) && ['sequenceFlow', 'messageFlow'].includes(l.t)) { l.pts = rotear(d, l); l.rot = null; toc.add(l.id); }
    fechar(toc);
  }
  function arrumarTudo() { organizar(d); ctx.estado.xml = d.texto(); hist.registrar(); enquadrarJa = true; render(); aviso(ctx.root, 'Fluxo organizado', 'Desfazer', () => { hist.desfazer(); enquadrar(); }); }
  function inverter(l) { const [a, b] = [l.de, l.para]; if (d.podeLigar(d.f.get(b), d.f.get(a)) !== l.t || l.t.startsWith('data')) return aviso(ctx.root, 'Essa ligação não pode ser invertida'); reapontar(l, 'de', d.f.get(b)); reapontar(l, 'para', d.f.get(a)); l.pts = rotear(d, l); l.rot = null; return fechar(new Set([l.id])); }
  /** Fechado, o conteúdo do subprocesso vai para um diagrama próprio (como no bpmn.io); aberto, volta para cá. */
  function abrirFechar(f) {
    const id = f.id, exp = !f.exp, c = centro(f), fim = f.x + f.w, dele = () => [...d.f.values(), ...d.l.values()].filter((x) => x.id !== id && d.f.get(id).el.contains(x.el));
    d.trocar(f, f.t, { exp });
    if (exp) {
      const p = d.planos.find((x) => x !== d.plano && d.ref(x.getAttribute('bpmnElement')) === f.el);
      if (p) { d.plano.append(...p.children); p.parentElement.remove(); }
      d.ler(); f = d.f.get(id);
      if (!dele().length && [...f.el.children].some((e) => TIPOS[e.localName])) { desenharDentro(d, f.el); arrumar(d, f.el); reencaminhar(d, dele().filter((x) => x.pts)); }
      const k = uniao(dele().filter((x) => !x.pts)), w = k ? k.w + 50 : 360, a = k ? k.h + 66 : 200;
      Object.assign(f, { w, h: a, y: Math.round(c.y - a / 2) });
      if (k) d.deslocar(new Set(dele().filter((x) => !x.pts).map((x) => x.id)), f.x + 25 - k.x, f.y + 40 - k.y, new Set());
    } else {
      const itens = dele();
      if (itens.length) { const g = d.novo(NS.bpmndi, 'BPMNDiagram', { id: d.id('BPMNDiagram') }), p = d.novo(NS.bpmndi, 'BPMNPlane', { id: d.id('BPMNPlane'), bpmnElement: id }); g.append(p); d.raiz.append(g); p.append(...itens.map((x) => x.di)); }
      Object.assign(f, { w: 120, h: 80, y: Math.round(c.y - 40) });
    }
    for (const x of [f, ...dele()]) d.gravar(x);
    d.ler(); f = d.f.get(id);
    const toc = new Set([id]), dx = f.x + f.w - fim, anda = d.juntos([...d.f.values()].filter((x) => x.x >= fim && x.y < f.y + f.h && x.y + x.h > f.y && !['pool', 'raia', 'grupo'].includes(x.fam) && x.t !== 'boundaryEvent' && x.el.parentElement === f.el.parentElement).map((x) => x.id));
    d.deslocar(anda, dx, 0, toc);
    d.presos(f).forEach((p) => { const [x, y] = colarNaBorda(p, f); d.deslocar(new Set([p.id]), x, y, toc); });
    for (const l of d.ligacoesDe(id)) { l.pts = rotear(d, l); toc.add(l.id); }
    acertar(anda, toc); fechar(toc); mostrar([id]);
  }
  const nomePlano = (i) => { const p = d.planos[i], e = d.ref(p.getAttribute('bpmnElement')); return (e && d.nome(e)) || p.parentElement.getAttribute('name') || (i ? `Diagrama ${i + 1}` : 'Diagrama principal'); };
  function irPlano(n) { ctx.estado.plano = n; hist.registrar('plano'); d = new Diagrama(ctx.estado.xml, n); sel = new Set(); enquadrarJa = true; render(); }
  const menuPlanos = (b) => menuEm(b, d.planos.map((_, i) => ({ label: nomePlano(i), checked: i === d.n, action: () => irPlano(i) })));

  // ---------------------------------------------------------------- botões ao lado da seleção e menus
  const tipos = (f) => (TAREFAS.includes(f.t) || f.t === 'callActivity' || (SUBS.includes(f.t) && !f.exp) ? [...TAREFAS, 'callActivity', ...SUBS] : SUBS.includes(f.t) ? SUBS : f.fam === 'gateway' ? GATEWAYS : f.t === 'dataObjectReference' || f.t === 'dataStoreReference' ? [f.t] : []);
  const menuTipos = (f) => tipos(f).map((t) => ({ label: TIPOS[t][1], checked: t === f.t, action: () => { d.trocar(f, t, { exp: f.exp && SUBS.includes(t) }); fechar(new Set([f.id])); } }));
  const CHAVE = (f, g) => (f.t.startsWith('intermediate') ? `${f.t === 'intermediateCatchEvent' ? 'c' : 't'}:${g}` : g);
  const gatilhos = (f) => (f.t.startsWith('intermediate') ? [['t:', 'Nenhum'], ['c:message', 'Receber mensagem'], ['t:message', 'Enviar mensagem'], ['c:timer', 'Temporizador'], ['c:conditional', 'Condicional'], ['c:signal', 'Receber sinal'], ['t:signal', 'Enviar sinal'], ['t:escalation', 'Escalonamento'], ['t:compensate', 'Compensação'], ['t:link', 'Ligação (vai para)'], ['c:link', 'Ligação (vem de)']] : (GATILHOS[f.t] || []).map((g) => [g, GATILHO[g]]));
  function porGatilho(f, k) { const m = /^([ct]):(.*)$/.exec(k), g = m ? m[2] : k; if (m) d.trocar(f, m[1] === 'c' ? 'intermediateCatchEvent' : 'intermediateThrowEvent'); d.gatilho(f, g); fechar(new Set([f.id])); }
  function lugarPad() {
    const um = sel1(sel), f = um && d?.f.get(um), l = um && d?.l.get(um), x = f || l;
    if (!x || acao?.livre || campo || ligando || ctx.win.el.querySelector('.of-gallery')) { pad.hidden = true; pad._de = null; return; }
    if (pad._de !== x) {
      pad._de = x;
      const b = (ic, titulo, fn, puxa) => { const e = h('button', { title: titulo, 'aria-label': titulo, html: ICONE[ic] || ic }); if (puxa) e.addEventListener('pointerdown', (k) => { if (k.button > 0 || acao) return; k.preventDefault(); k.stopPropagation(); puxa(k); }); else e.addEventListener('click', fn); return e; };
      const seg = (it, nome) => b(it.ic || it.t, nome, () => proximo(f, it)), lig = () => b('ligar', 'Ligar: arraste até o destino', null, (k) => ligarDe(f, k)), del = () => b('apagar', 'Apagar', apagar), trocarB = () => b('tipo', 'Trocar tipo', (k) => menuEm(k.currentTarget, f.fam === 'evento' ? gatilhos(f).map(([g, label]) => ({ label, checked: CHAVE(f, d.gatilho(f)) === g, action: () => porGatilho(f, g) })) : menuTipos(f)));
      const ap = l ? [['sequenceFlow', 'messageFlow'].includes(l.t) ? b('lapis', 'Editar rótulo', () => editar(l.id)) : null, b('rota', 'Refazer o caminho', () => refazer([l])), del()]
        : f.fam === 'raia' ? [b('cima', 'Raia acima', () => { const t = new Set(); nascer(d.adicionarRaia(f, false, t), t); }), b('baixo', 'Raia abaixo', () => { const t = new Set(); nascer(d.adicionarRaia(f, true, t), t); }), b('lapis', 'Renomear', () => editar(f.id)), del()]
          : f.fam === 'pool' ? [f.exp ? b('baixo', 'Adicionar raia', () => { const t = new Set(); nascer(d.adicionarRaia(f, true, t), t); }) : null, lig(), b('lapis', 'Renomear', () => editar(f.id)), del()]
            : ehFluxo(f) ? [...(f.t === 'endEvent' ? [] : [seg({ t: 'task' }, 'Próxima tarefa (Tab)'), seg({ t: 'exclusiveGateway' }, 'Decisão'), seg({ t: 'intermediateCatchEvent', ic: 'timer', gatilho: 'timer' }, 'Espera'), seg({ t: 'endEvent' }, 'Fim')]), lig(), seg({ t: 'textAnnotation' }, 'Anotação'), tipos(f).length || f.fam === 'evento' ? trocarB() : null, del()]
              : [f.fam === 'grupo' ? null : lig(), b('lapis', 'Editar texto', () => editar(f.id)), del()];
      pad.replaceChildren(...ap.filter(Boolean)); pad.style.setProperty('--n', ap.filter(Boolean).length > 4 ? 4 : ap.filter(Boolean).length);
    }
    pad.hidden = false;
    const r = area(), k = { w: pad.offsetWidth, h: pad.offsetHeight }, cab = f && (f.fam === 'raia' || (f.fam === 'pool' && f.exp)), q = l ? { ...meio(l.pts), w: 0, h: 0 } : cab ? { x: f.x, y: f.y, w: 30, h: f.h } : f, a = naTela(q), b = naTela({ x: q.x + q.w, y: q.y + q.h }), rot = f && caixaRotulo(d, f);
    // Primeiro lugar que não cobre outro elemento: direita, embaixo, em cima, esquerda.
    const baixo = Math.max(b.y, rot ? naTela({ x: 0, y: rot.y + rot.h }).y : 0) + 14, cima = Math.min(a.y, rot ? naTela({ x: 0, y: rot.y }).y : a.y) - 14 - k.h, mx = clamp((a.x + b.x) / 2 - k.w / 2, 8, Math.max(8, r.width - k.w - 8));
    const vagas = l ? [[a.x + 16, a.y + 18], [a.x - 16 - k.w, a.y + 18], [a.x + 16, a.y - 18 - k.h], [a.x - 16 - k.w, a.y - 18 - k.h]] : cab ? [[b.x + 16, clamp((a.y + b.y) / 2 - k.h / 2, 8, r.height - k.h - 8)]] : [[b.x + 16, a.y - 6], [mx, baixo], [mx, cima], [a.x - 16 - k.w, a.y - 6]];
    const outros = cab ? [] : [...d.f.values()].filter((x2) => x2 !== f && !fundoDe(x2) && !(f && x2.t === 'boundaryEvent' && d.presos(f).includes(x2))).map((x2) => ({ ...naTela(x2), w: x2.w * v.z, h: x2.h * v.z }));
    const cabe = ([px, py]) => px >= 8 && py >= 8 && px + k.w <= r.width - 8 && py + k.h <= r.height - 8;
    const [x0, y0] = vagas.find((p) => cabe(p) && !outros.some((o) => cruza({ x: p[0], y: p[1], w: k.w, h: k.h }, o))) || vagas.slice(1).find(cabe) || vagas[0];
    const fora = b.x < -20 || a.x > r.width + 20 || b.y < -20 || a.y > r.height + 20;
    pad.style.visibility = fora ? 'hidden' : ''; pad.style.left = `${Math.round(clamp(x0, 8, r.width - k.w - 8))}px`; pad.style.top = `${Math.round(clamp(y0, 8, r.height - k.h - 8))}px`;
  }
  const coresMenu = () => PALETA.map(([c, label]) => ({ label, action: () => { for (const id of sel) d.cor(d.f.get(id) || d.l.get(id), c); fechar(); } }));
  function menuDe(id, x, y) {
    if (!sel.has(id)) selecionar([id]);
    const f = d.f.get(id), l = d.l.get(id), um = sel.size === 1, irmas = f?.fam === 'raia' ? d.raias(d.processo(f.el)) : [], i = irmas.indexOf(f), raia = (n) => () => { const toc = new Set(); d.trocarRaias(...(n < 0 ? [irmas[i - 1], f] : [f, irmas[i + 1]]), toc); acertar(new Set([...toc].filter((k) => d.f.has(k))), toc); fechar(toc); };
    showMenu([
      um && (f || ['sequenceFlow', 'messageFlow'].includes(l.t)) ? { label: l ? 'Editar rótulo' : 'Editar nome', shortcut: '↩', action: () => editar(id) } : null,
      um && f && tipos(f).length > 1 ? { label: 'Trocar tipo', submenu: menuTipos(f) } : null, um && f?.fam === 'evento' ? { label: 'Gatilho', submenu: gatilhos(f).map(([g, label]) => ({ label, checked: CHAVE(f, d.gatilho(f)) === g, action: () => porGatilho(f, g) })) } : null,
      um && SUBS.includes(f?.t) ? { label: f.exp ? 'Fechar subprocesso' : 'Abrir subprocesso', action: () => abrirFechar(f) } : null,
      f?.fam === 'raia' ? { label: 'Mover raia para cima', disabled: i < 1, action: raia(-1) } : null, f?.fam === 'raia' ? { label: 'Mover raia para baixo', disabled: i < 0 || i === irmas.length - 1, action: raia(1) } : null,
      um && l ? { label: 'Refazer o caminho', action: () => refazer([l]) } : null, um && l ? { label: 'Inverter direção', action: () => inverter(l) } : null,
      um && l?.t === 'sequenceFlow' && ['exclusiveGateway', 'inclusiveGateway', 'complexGateway'].includes(d.f.get(l.de)?.t) ? { label: 'Fluxo padrão', checked: d.f.get(l.de).el.getAttribute('default') === l.id, action: () => padrao(l) } : null,
      l || (f && l) ? null : { label: 'Cor', submenu: coresMenu() },
      sel.size > 1 ? { label: 'Alinhar', submenu: Object.entries(ALINHAR).map(([k, [label]]) => ({ label, action: () => alinhar(k) })) } : null,
      { sep: true },
      f && !['pool', 'raia'].includes(f.fam) ? { label: 'Recortar', shortcut: '⌘X', action: () => { if (copiar()) apagar(); } } : null, f && !['pool', 'raia'].includes(f.fam) ? { label: 'Copiar', shortcut: '⌘C', action: copiar } : null, f && !['pool', 'raia'].includes(f.fam) ? { label: 'Duplicar', shortcut: '⌘D', action: duplicar } : null,
      { label: f?.fam === 'raia' ? 'Apagar raia (o conteúdo fica)' : 'Apagar', shortcut: '⌫', action: apagar },
    ].filter(Boolean), x, y);
  }
  function menuVazio(x, y) {
    const p = noMundo(x, y);
    showMenu([{ label: 'Colar', shortcut: '⌘V', disabled: !prancheta, action: () => colar(p) }, { label: 'Selecionar Tudo', shortcut: '⌘A', action: () => selecionar(d.f.keys()) }, { sep: true }, ...PALETA_ITENS.slice(0, 3).map(([g, l]) => ({ label: g, submenu: l.map((it) => ({ label: it.nome, action: () => criarEm(it, p) })) })), { sep: true }, { label: 'Ajustar à janela', action: () => enquadrar() }, { label: 'Organizar automaticamente', action: arrumarTudo }], x, y);
  }
  function padrao(l) { const e = d.f.get(l.de).el; if (e.getAttribute('default') === l.id) e.removeAttribute('default'); else e.setAttribute('default', l.id); fechar(); }

  // ---------------------------------------------------------------- painel Detalhes
  const detalhes = (on = !ctx.root.classList.contains('ins-on')) => { ctx.root.classList.toggle('ins-on', on); btnDet.classList.toggle('on', on); if (on && d) renderInspetor(); requestAnimationFrame(() => d && ver()); };
  const linhaRes = (r, n) => h('div.bpn-res', h('span', r), h('b', String(n)));
  const cores = (xs) => h('div.bpn-cores', ...PALETA.map(([c, nome]) => h(`button${xs.every((x) => (d.cor(x)[xs[0].pts ? 1 : 0] || '').toLowerCase() === (c.split('|')[xs[0].pts ? 1 : 0] || '').toLowerCase()) ? '.on' : ''}`, { title: nome, 'aria-label': nome, style: c ? { background: c.split('|')[0], boxShadow: `inset 0 0 0 1.5px ${c.split('|')[1]}` } : null, onclick: () => { xs.forEach((x) => d.cor(x, c)); fechar(); } })));
  function chave(rotulo, on, fn) { return h('label.bpn-chave', h('span', rotulo), h(`button.switch${on ? '.on' : ''}`, { role: 'switch', 'aria-checked': String(!!on), onclick: fn })); }
  function renderInspetor() {
    const um = sel1(sel), f = um && d.f.get(um), l = um && d.l.get(um), x = f || l, rola = inspetor.dataset.de === (um || '') ? inspetor.scrollTop : 0, cad = (el, ph) => areaAuto(d.documentacao(el), (t) => { d.documentacao(el, t); fechar(new Set(), `doc:${el.getAttribute('id')}`, false); }, { ph });
    let kids;
    if (x) {
      const nomeavel = f || ['sequenceFlow', 'messageFlow'].includes(l.t), g = f?.fam === 'evento' ? d.gatilho(f) : '', def = f?.fam === 'evento' && definicao(f.el), tempo = g === 'timer' && ['timeDuration', 'timeDate', 'timeCycle'].map((k) => filho(def, NS.bpmn, k)).find(Boolean), cond = l && filho(l.el, NS.bpmn, 'conditionExpression');
      const porTempo = (k, t) => { ['timeDuration', 'timeDate', 'timeCycle'].forEach((n) => filho(def, NS.bpmn, n)?.remove()); if (t || k) d.expressao(def, k || 'timeDuration', t); fechar(new Set(), `tempo:${um}`, false); };
      const ir = (id) => { const k = d.f.get(id); return k ? h('button.bpn-ir', { onclick: () => { selecionar([id]); mostrar([id]); } }, d.nome(k.el).split('\n')[0] || TIPOS[k.t]?.[1]) : h('span.of-muted', '?'); };
      kids = [
        topoDetalhes(f ? TIPOS[f.t]?.[1] || 'Elemento' : { sequenceFlow: 'Fluxo de sequência', messageFlow: 'Fluxo de mensagem', association: 'Associação' }[l.t] || 'Associação de dados', () => detalhes(false)),
        nomeavel ? areaAuto(d.nome(x.el), (t) => { d.renomear(x.el, t); fechar(new Set(), `nome:${um}`, false); }, { ph: l ? 'Rótulo (ex.: Sim)' : 'Nome', classe: '.pjx-titulo', aoEnter: (c) => c.blur() }) : null,
        l ? group('Liga', h('div.bpn-liga', ir(l.de), h('span', '→'), ir(l.para))) : null,
        f && tipos(f).length > 1 ? group('Tipo', select(tipos(f).map((t) => [t, TIPOS[t][1]]), f.t, (t) => { d.trocar(f, t, { exp: f.exp && SUBS.includes(t) }); fechar(new Set([um])); })) : null,
        f?.fam === 'evento' && gatilhos(f).length ? group('Gatilho', select(gatilhos(f), CHAVE(f, g), (k) => porGatilho(f, k)),
          g === 'timer' ? h('div.bpn-tempo', select([['timeDuration', 'Duração'], ['timeDate', 'Data'], ['timeCycle', 'Ciclo']], tempo?.localName || 'timeDuration', (k) => porTempo(k, tempo?.textContent || '')), (() => { const i = h('input.pm-field', { value: tempo?.textContent || '', placeholder: 'Ex.: 5 dias ou P5D', 'aria-label': 'Tempo' }); i.addEventListener('input', () => porTempo(inspetor.querySelector('.bpn-tempo select').value, i.value)); return i; })()) : null,
          f.t === 'boundaryEvent' ? chave('Interrompe a atividade', f.el.getAttribute('cancelActivity') !== 'false', () => { if (f.el.getAttribute('cancelActivity') === 'false') f.el.removeAttribute('cancelActivity'); else f.el.setAttribute('cancelActivity', 'false'); fechar(); }) : null) : null,
        f?.fam === 'atividade' ? group('Repetição', segmentos([['', 'Não'], ['ciclo', 'Ciclo'], ['paralelo', 'Paralela'], ['sequencia', 'Série']], d.repeticao(f), (r) => { d.repeticao(f, r); fechar(); })) : null,
        SUBS.includes(f?.t) ? group(null, chave('Mostrar o conteúdo aqui', f.exp, () => abrirFechar(f))) : null,
        l?.t === 'sequenceFlow' ? group('Condição', areaAuto(cond?.textContent || '', (t) => { const c = filho(l.el, NS.bpmn, 'conditionExpression'); if (!t) c?.remove(); else if (c) c.textContent = t; else d.expressao(l.el, 'conditionExpression', t); fechar(new Set(), `cond:${um}`, false); }, { ph: 'Ex.: valor acima de R$ 10 mil' }), ['exclusiveGateway', 'inclusiveGateway', 'complexGateway'].includes(d.f.get(l.de)?.t) ? chave('Fluxo padrão (se nada mais servir)', d.f.get(l.de).el.getAttribute('default') === l.id, () => padrao(l)) : null) : null,
        group('Descrição', cad(x.el, l ? 'Observações sobre este caminho' : 'Como é feito, responsável, prazo, sistema…')),
        group('Cor', cores([x])),
        h('div.bpn-fim', l ? h('button.btn', { onclick: () => refazer([l]) }, 'Refazer caminho') : !['pool', 'raia'].includes(f.fam) ? h('button.btn', { onclick: duplicar }, 'Duplicar') : h('button.btn', { onclick: () => { const t = new Set(); nascer(d.adicionarRaia(f, true, t), t); }, disabled: f.fam === 'pool' && !f.exp }, 'Nova raia'), h('button.btn.pjx-perigo', { onclick: apagar }, 'Apagar')),
      ];
    } else if (sel.size > 1) {
      const xs = [...sel].map((id) => d.f.get(id) || d.l.get(id)).filter(Boolean), fs = selecionaveis();
      kids = [topoDetalhes(plural(sel.size, 'item selecionado', 'itens selecionados'), () => detalhes(false)), fs.length > 1 ? group('Alinhar', h('div.bpn-alinhar', ...Object.entries(ALINHAR).map(([k, [t, s]]) => h('button.of-btn', { title: t, 'aria-label': t, html: ico(s), disabled: k[0] === 'd' && k !== 'dir' && fs.length < 3, onclick: () => alinhar(k) })))) : null, group('Cor', cores(xs.filter((k) => !k.pts).length ? xs.filter((k) => !k.pts) : xs)), h('div.bpn-fim', h('button.btn', { onclick: duplicar }, 'Duplicar'), h('button.btn.pjx-perigo', { onclick: apagar }, 'Apagar'))];
    } else {
      const fs = [...d.f.values()], proc = d.principal(), av = verificar(d), n = (fam) => fs.filter((f2) => f2.fam === fam).length, nome = h('input.pm-field', { value: proc.getAttribute('name') || '', placeholder: 'Nome do processo', 'aria-label': 'Nome do processo' });
      nome.addEventListener('input', () => { d.renomear(proc, nome.value); fechar(new Set(), 'processo', false); });
      kids = [
        topoDetalhes('Processo', () => detalhes(false)), group(null, nome, cad(proc, 'Objetivo, dono do processo, normas…')),
        group('Resumo', linhaRes('Atividades', n('atividade')), linhaRes('Decisões', n('gateway')), linhaRes('Eventos', n('evento')), n('raia') ? linhaRes('Raias', n('raia')) : null, linhaRes('Ligações', d.l.size)),
        group('Conferência', ...(av.length ? av.slice(0, 14).map((a) => h('button.bpn-aviso', { onclick: () => { if (a.acao) return refazer(a.ids.map((id) => d.l.get(id))); if (a.ids.length) { selecionar(a.ids, false); mostrar(a.ids); } return null; } }, h('i.pm-dot', { style: { '--c': '#ff9500' } }), h('span', a.texto), a.acao ? h('b', 'Corrigir') : null)) : [h('div.bpn-ok', { html: ico('<circle cx="10" cy="10" r="7.2"/><path d="m6.8 10.3 2.2 2.2 4.4-5"/>') }, fs.length ? 'Nenhum problema encontrado' : 'Arraste um elemento da paleta')])),
        h('p.of-muted.bpn-ajuda', matchMedia('(hover: hover)').matches ? 'Tab cria a próxima tarefa. Dois cliques editam o nome. Solte um elemento em cima de uma seta para encaixar no fluxo. ⌘ com a rolagem dá zoom.' : 'Dois toques editam o nome. Segure para ver o menu. Use dois dedos para o zoom.'),
      ];
    }
    inspetor.replaceChildren(...kids.filter(Boolean)); inspetor.dataset.de = um || ''; inspetor.scrollTop = rola;
  }

  // ---------------------------------------------------------------- teclado
  teclas(ctx, hist, (e, digitando) => {
    const ja = !e.shiftKey && (e.metaKey || e.ctrlKey || e.altKey) && ctx.atalhos[e.code]; if (ja) { e.preventDefault(); ja(); return; }
    if (digitando || acao) return;
    const mod = e.metaKey || e.ctrlKey, um = sel1(sel), f = um && d.f.get(um), hit = (fn) => { e.preventDefault(); fn(); };
    if (mod && e.code === 'KeyC') return copiar() && e.preventDefault();
    if (mod && e.code === 'KeyX') return hit(() => { if (copiar()) apagar(); });
    if (mod && e.code === 'KeyV') return hit(() => colar());
    if ((mod || e.altKey) && e.code === 'KeyD') return hit(duplicar);
    if (mod && e.code === 'KeyA') return hit(() => selecionar(d.f.keys()));
    if (mod && (e.key === '=' || e.key === '+')) return hit(() => zoom(v.z * 1.25));
    if (mod && e.key === '-') return hit(() => zoom(v.z / 1.25));
    if (mod && e.key === '0') return hit(() => enquadrar());
    if (mod || e.altKey) return undefined;
    if (e.key === ' ' && !e.target.closest('button')) return hit(() => { espaco = true; palco.classList.add('bpn-mao'); });
    if (e.key === 'Escape') { if (ligando) { ligando = null; dica.hidden = true; desenharUI(); } else selecionar([]); return undefined; }
    if (e.key === 'Backspace' || e.key === 'Delete') return hit(apagar);
    if (e.key === 'Enter' && um && !e.target.closest('button, .bpn-paleta')) return hit(() => editar(um));
    if (e.key === 'Tab' && f && ehFluxo(f) && f.t !== 'endEvent') return hit(() => proximo(f, { t: 'task' }));
    if (/^Arrow/.test(e.key)) {
      const p = e.shiftKey ? 1 : 10, [dx, dy] = { ArrowLeft: [-p, 0], ArrowRight: [p, 0], ArrowUp: [0, -p], ArrowDown: [0, p] }[e.key];
      if (!sel.size) return hit(() => ver({ x: v.x - dx * 4, y: v.y - dy * 4 }));
      return hit(() => { const ids = d.juntos([...sel].filter((id) => d.f.has(id))), toc = new Set(); d.deslocar(ids, dx, dy, toc); d.mudarEscopo(ids); acertar(ids, toc); fechar(toc, `seta:${[...sel].join()}`); });
    }
    return undefined;
  });
  const soltarEspaco = (e) => { if (e.key === ' ') { espaco = false; palco.classList.remove('bpn-mao'); } };
  addEventListener('keyup', soltarEspaco);
  const tema = new MutationObserver(() => d && render()); tema.observe(os, { attributes: true, attributeFilter: ['data-theme'] });
  const tamanhoJanela = new ResizeObserver(() => { if (!d) return; if (enquadrarJa) abertura(); else ver(); }); tamanhoJanela.observe(palco);
  const sair = wm.on('close', (w) => { if (w === ctx.win) { tema.disconnect(); tamanhoJanela.disconnect(); removeEventListener('keyup', soltarEspaco); sair(); } });

  // ---------------------------------------------------------------- impressão
  function impresso() {
    const titulo = ctx.nome(), r = limites(d, 14), W = 1040, A = 610, k = Math.min(1.1, W / r.w, A / r.h), figura = (q, z) => svgDe(d, q, { larg: num(q.w * z), alt: num(q.h * z) });
    const pag = [`<section>${figura(r, k)}</section>`], proc = d.principal();
    if (k < .6) { // fluxo comprido: depois da visão geral, trechos em tamanho de leitura, com as raias repetidas
      const z = .8, lw = W / z, la = Math.min(r.h, (A + 40) / z), cab = [...d.f.values()].filter((f) => (f.fam === 'pool' && f.exp) || f.fam === 'raia'), sobra = cab.some((f) => f.fam === 'raia' && d.poolDe(f)) ? 72 : cab.length ? 42 : 20, fimX = r.x + r.w;
      const nos = [...d.f.values()].filter((f) => !fundoDe(f)), cortes = [], ny = Math.max(1, Math.ceil((r.h - 40) / (la - 40)));
      for (let x = r.x; x < fimX - 1 && cortes.length < 60;) { // corta onde não há caixa
        let c = Math.min(fimX, x + lw);
        if (c < fimX) for (let t = c, menos = Infinity; t > x + lw * .55 && menos; t -= 5) { const n = nos.filter((f) => f.x - 12 < t && f.x + f.w + 12 > t).length; if (n < menos) { menos = n; c = t; } }
        cortes.push([x, c]); x = c < fimX ? c - sobra : c;
      }
      const nx = cortes.length;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const q = { x: cortes[i][0], y: r.y + j * (la - 40), w: cortes[i][1] - cortes[i][0], h: Math.min(la, r.h - j * (la - 40)) };
        const nomes = i ? cab.map((f) => `<g transform="translate(${q.x + (f.fam === 'raia' && d.poolDe(f) ? 30 : 0)} ${f.y})"><rect width="30" height="${f.h}" fill="${TEMA.claro.cab}" stroke="${TEMA.claro.pool[1]}"/><g transform="translate(15 ${f.h / 2}) rotate(-90)">${bloco(d.nome(f.el), 0, -13, f.h - 12, 26, { cor: '#1d1d1f', peso: 600 })}</g></g>`).join('') : '';
        pag.push(`<section class="t"><small>Trecho ${j * nx + i + 1} de ${nx * ny}</small>${figura(q, z).replace('</svg>', `${nomes}</svg>`)}</section>`);
      }
    }
    const desc = [...d.f.values(), ...d.l.values()].filter((x) => d.documentacao(x.el) && x.el !== proc), dono = (x) => { const f = d.f.get(x.id) || d.f.get(x.de); const c = f && centro(f), q = f && [...d.f.values()].find((k2) => k2.fam === 'raia' && contem(k2, c)) || (f && d.poolDe(f)); return q && q !== x ? d.nome(q.el) : ''; };
    return `<style>@page{size:A4 landscape;margin:1.1cm}*{box-sizing:border-box}body{font:10pt -apple-system,Helvetica,Arial;color:#1d1d1f;margin:0}h1{font-size:17pt;margin:0}.s{color:#6e6e73;margin:2px 0 8px}section{break-inside:avoid}section.t{margin-top:14px}section svg{display:block;max-width:100%;height:auto}small{color:#6e6e73}table{border-collapse:collapse;width:100%;margin-top:8px}th{text-align:left;font-size:9pt;color:#6e6e73;border-bottom:1px solid #8e8e93;padding:4px 8px}td{border-bottom:1px solid #e0e0e5;padding:5px 8px;vertical-align:top;white-space:pre-wrap}h2{font-size:13pt;margin:18px 0 0;break-before:page}</style><h1>${escHTML(titulo)}</h1><div class="s">${[proc.getAttribute('name') !== titulo && proc.getAttribute('name'), new Date().toLocaleDateString('pt-BR', { dateStyle: 'long' })].filter(Boolean).map(escHTML).join(' · ')}</div>${d.documentacao(proc) ? `<p>${escHTML(d.documentacao(proc))}</p>` : ''}${pag.join('')}${desc.length ? `<h2>Descrição dos elementos</h2><table><tr><th>Onde</th><th>Elemento</th><th>Tipo</th><th>Descrição</th></tr>${desc.map((x) => `<tr><td>${escHTML(dono(x))}</td><td><b>${escHTML(d.nome(x.el) || '—')}</b></td><td>${escHTML(x.pts ? 'Ligação' : TIPOS[x.t]?.[1] || '')}</td><td>${escHTML(d.documentacao(x.el))}</td></tr>`).join('')}</table>` : ''}`;
  }

  const menuAlinhar = () => [...Object.entries(ALINHAR).slice(0, 6).map(([k, [label]]) => ({ label, disabled: selecionaveis().length < 2, action: () => alinhar(k) })), { sep: true }, ...Object.entries(ALINHAR).slice(6).map(([k, [label]]) => ({ label, disabled: selecionaveis().length < 3, action: () => alinhar(k) })), { sep: true }, { label: 'Refazer os caminhos', action: () => refazer([...d.l.values()]) }, { label: 'Organizar automaticamente', action: arrumarTudo }];
  const btnDet = bigBtn('format', 'Detalhes', () => detalhes()); btnDet.classList.toggle('on', !estreita(ctx));
  const btnPal = bigBtn('shape', 'Paleta', () => { ctx.root.classList.toggle('sem-paleta'); btnPal.classList.toggle('on'); requestAnimationFrame(() => ver()); }); btnPal.classList.add('on');
  paleta();
  return {
    abrir, impresso, hist, get d() { return d; }, svg: () => svgDe(d, limites(d, 24)), png: () => pngDe(d), xml: () => d.arquivo(),
    barra: [btnPal, bigBtn('<path d="M4 3v14"/><rect x="6.5" y="5" width="10" height="3.6" rx="1"/><rect x="6.5" y="11.4" width="6" height="3.6" rx="1"/>', 'Organizar', (e) => menuEm(e.currentTarget, menuAlinhar())), btnDet],
    menus: () => ({
      Editar: [{ label: 'Desfazer', shortcut: '⌥Z', action: hist.desfazer }, { label: 'Refazer', shortcut: '⇧⌥Z', action: hist.refazer }, { sep: true }, { label: 'Recortar', shortcut: '⌘X', disabled: !sel.size, action: () => { if (copiar()) apagar(); } }, { label: 'Copiar', shortcut: '⌘C', disabled: !sel.size, action: copiar }, { label: 'Colar', shortcut: '⌘V', disabled: !prancheta, action: () => colar() }, { label: 'Duplicar', shortcut: '⌘D', disabled: !sel.size, action: duplicar }, { label: 'Apagar', shortcut: '⌫', disabled: !sel.size, action: apagar }, { sep: true }, { label: 'Selecionar Tudo', shortcut: '⌘A', action: () => selecionar(d.f.keys()) }],
      Inserir: PALETA_ITENS.map(([g, l]) => ({ label: g, submenu: l.map((it) => ({ label: it.nome, action: () => rapido(it) })) })),
      Organizar: menuAlinhar(),
      Visualizar: [{ label: 'Aumentar', shortcut: '⌘+', action: () => zoom(v.z * 1.25) }, { label: 'Diminuir', shortcut: '⌘−', action: () => zoom(v.z / 1.25) }, { label: 'Tamanho Real', action: () => zoom(1) }, { label: 'Ajustar à Janela', shortcut: '⌘0', action: () => enquadrar() }, { sep: true }, { label: 'Paleta', checked: !ctx.root.classList.contains('sem-paleta'), action: () => btnPal.click() }, { label: 'Detalhes', checked: ctx.root.classList.contains('ins-on'), action: () => detalhes() }, { sep: true }, { label: ctx.win.state === 'fullscreen' ? 'Sair da Tela Cheia' : 'Entrar em Tela Cheia', shortcut: '⌃⌥F', action: () => wm.toggleFullscreen(ctx.win) }],
    }),
  };
}

// ================================================================= Bizagi (.bpm) e XPDL
/** XPDL 2.x → BPMN, com as posições do desenho original quando existem. */
function deXPDL(texto) {
  const x = new DOMParser().parseFromString(texto, 'application/xml');
  if (x.getElementsByTagName('parsererror').length) return null;
  const todos = (el, n) => [...el.getElementsByTagNameNS('*', n)], dir = (el, n) => [...(el?.children || [])].filter((c) => c.localName === n), atr = (el, k) => el?.getAttribute(k) || '', novoId = (p, v) => `${p}_${v.replace(/[^\w-]/g, '')}`;
  const caixa = (el) => { const g = dir(dir(el, 'NodeGraphicsInfos')[0], 'NodeGraphicsInfo')[0], c = dir(g, 'Coordinates')[0], r = c && { x: +atr(c, 'XCoordinate'), y: +atr(c, 'YCoordinate'), w: +atr(g, 'Width'), h: +atr(g, 'Height') }; return r && r.w > 0 && r.h > 0 ? r : null; };
  const trilho = (el) => todos(el, 'ConnectorGraphicsInfo').flatMap((g) => dir(g, 'Coordinates')).map((c) => ({ x: +atr(c, 'XCoordinate'), y: +atr(c, 'YCoordinate') }));
  const GAT = { Message: 'message', Timer: 'timer', Error: 'error', Cancel: 'cancel', Conditional: 'conditional', Rule: 'conditional', Link: 'link', Signal: 'signal', Compensation: 'compensate', Escalation: 'escalation', Terminate: 'terminate' };
  const TAR = { TaskUser: 'userTask', TaskService: 'serviceTask', TaskManual: 'manualTask', TaskScript: 'scriptTask', TaskBusinessRule: 'businessRuleTask', TaskSend: 'sendTask', TaskReceive: 'receiveTask' };
  const d = new Diagrama(VAZIO), feitos = new Map(), pools = todos(x, 'Pool'), procs = todos(x, 'WorkflowProcess').filter((p) => dir(dir(p, 'Activities')[0], 'Activity').length);
  let semLugar = false;
  if (!procs.length) return null;
  procs.forEach((w, i) => {
    const p = pools.find((k) => atr(k, 'Process') === atr(w, 'Id')), visivel2 = p && atr(p, 'BoundaryVisible') !== 'false', lanes = p ? todos(p, 'Lane') : [], cp = p && caixa(p), pool = visivel2 || lanes.length ? d.criarPool(0, i * 400, atr(p, 'Name') || atr(w, 'Name') || 'Processo') : null, proc = pool ? d.procDePool(pool) : d.principal();
    if (atr(w, 'Name')) proc.setAttribute('name', atr(w, 'Name'));
    const acts = dir(dir(w, 'Activities')[0], 'Activity'), caixas = acts.map(caixa);
    if (caixas.some((c) => !c)) semLugar = true;
    const rel = cp && caixas.filter((c) => c && contem(cp, centro(c))).length < acts.length * .5, ox = rel ? cp.x : 0, oy = rel ? cp.y : 0;
    if (pool && cp) Object.assign(pool, cp);
    let y = pool?.y || 0;
    const raias = new Map(lanes.map((l) => { const c = caixa(l), a = c?.h || 130, r = d.novaRaia(proc, pool.x + 30, y, pool.w - 30, a, atr(l, 'Name') || 'Raia'); y += a; return [atr(l, 'Id'), r]; }));
    if (raias.size) pool.h = Math.max(pool.h, y - pool.y);
    acts.forEach((a, k) => {
      const e = dir(a, 'Event')[0]?.children[0], rota2 = dir(a, 'Route')[0], tarefa = todos(a, 'Task')[0]?.children[0], gt = `${atr(rota2, 'GatewayType')} ${atr(rota2, 'Type')} ${atr(rota2, 'ExclusiveType')}`.toLowerCase(), gat = e && GAT[atr(e, 'Trigger') || atr(e, 'Result')], alvo = e && (atr(e, 'Target') || atr(a, 'Target'));
      const t = e ? { StartEvent: 'startEvent', EndEvent: 'endEvent' }[e.localName] || (alvo ? 'boundaryEvent' : gat && !/throw/i.test(atr(todos(e, 'TriggerResultMessage')[0], 'CatchThrow')) ? 'intermediateCatchEvent' : 'intermediateThrowEvent') : rota2 ? (/event/.test(gt) ? 'eventBasedGateway' : /parallel|and/.test(gt) ? 'parallelGateway' : /inclusive|\bor\b/.test(gt) ? 'inclusiveGateway' : /complex/.test(gt) ? 'complexGateway' : 'exclusiveGateway') : dir(a, 'BlockActivity').length || todos(a, 'SubFlow').length ? 'subProcess' : TAR[tarefa?.localName] || 'task';
      const c = caixas[k] || { x: 0, y: 0 }, id = novoId(TIPOS[t][4], atr(a, 'Id')), f = d.criar(t, c.x + ox, c.y + oy, { id, nome: atr(a, 'Name'), pai: proc, w: c.w, h: c.h, gatilho: gat && GATILHOS[t]?.includes(gat) ? gat : t === 'boundaryEvent' ? 'timer' : '', host: t === 'boundaryEvent' ? novoId('Activity', alvo) : null });
      const doc = dir(a, 'Description')[0]?.textContent.trim(); if (doc) d.documentacao(f.el, doc.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      feitos.set(atr(a, 'Id'), id);
      const r = raias.get(atr(todos(a, 'NodeGraphicsInfo')[0], 'LaneId')); if (r) { const n = d.novo(NS.bpmn, 'flowNodeRef'); n.textContent = id; r.el.append(n); }
    });
    for (const t of dir(dir(w, 'Transitions')[0], 'Transition')) { const a = feitos.get(atr(t, 'From')), b = feitos.get(atr(t, 'To')), pts = trilho(t).map((q) => ({ x: q.x + ox, y: q.y + oy })); if (a && b && a !== b) { const l = d.ligar('sequenceFlow', a, b, pts.length > 1 ? pts : [centro(d.f.get(a)), centro(d.f.get(b))], { id: novoId('Flow', atr(t, 'Id')), nome: atr(t, 'Name') }); if (pts.length < 2) l.refaz = true; } }
  });
  for (const a of todos(x, 'Artifact')) { const c = caixa(a), texto2 = atr(a, 'TextAnnotation') || atr(a, 'Name'); if (c && /annotation/i.test(atr(a, 'ArtifactType')) && texto2) feitos.set(atr(a, 'Id'), d.criar('textAnnotation', c.x, c.y, { id: novoId('TextAnnotation', atr(a, 'Id')), w: c.w, h: c.h, nome: texto2 }).id); }
  for (const m of [...todos(x, 'MessageFlow'), ...todos(x, 'Association')]) { const a = d.f.get(feitos.get(atr(m, 'Source'))), b = d.f.get(feitos.get(atr(m, 'Target'))), t = d.podeLigar(a, b); if (t) { const l = d.ligar(t, a.id, b.id, [centro(a), centro(b)], { nome: atr(m, 'Name') }); l.refaz = true; } }
  if (semLugar) organizar(d); else { const toc = new Set(d.f.keys()); for (const l of d.l.values()) if (l.refaz) l.pts = rotear(d, l); d.crescer(toc); for (const k of [...d.f.values(), ...d.l.values()]) d.gravar(k); d.lotarRaias(); }
  return d.arquivo();
}
async function deBizagi(arq) {
  const Zip = await lib('zip'), xmls = [];
  const abrirZip = async (dados) => {
    for (const n of Object.values((await Zip.loadAsync(dados)).files)) {
      if (n.dir) continue;
      const b = await n.async('uint8array');
      if (b[0] === 0x50 && b[1] === 0x4b) await abrirZip(b).catch(() => {}); else if (b[0] === 0x3c || b[0] === 0xef || b[0] === 0xff) xmls.push(new TextDecoder(b[0] === 0xff ? 'utf-16le' : 'utf-8').decode(b));
    }
  };
  await abrirZip(await arq.arrayBuffer());
  const bpmn = xmls.filter((t) => /<(\w+:)?definitions[\s>]/.test(t.slice(0, 3000)));
  return bpmn.length ? bpmn : xmls.filter((t) => /<(\w+:)?Package[\s>]/.test(t.slice(0, 3000))).map(deXPDL).filter(Boolean);
}

// ================================================================= arquivo e janela
/** O .bpmn pode ser o XML do BPMN 2.0 (Bizagi, Camunda, exportação do PMOS) ou o JSON { xml } que o PMOS guarda; cada um volta no formato em que veio. */
function lerArquivo(texto) {
  const t = texto.replace(/^﻿/, '').trim();
  if (t[0] !== '{') { lerXML(t); return { xml: t, plano: 0, json: null }; }
  const { xml, ...json } = JSON.parse(t);
  if (typeof xml !== 'string') throw new Error('o arquivo não traz um diagrama');
  if (xml.trim()) lerXML(xml);
  return { xml: xml.trim() ? xml : VAZIO, plano: 0, json };
}
let galeriaPronta = null;
const modelos = () => (galeriaPronta ||= [['Em branco', 'vazio'], ['Fluxo simples', 'simples', 'Tarefas e uma decisão'], ['Aprovação', 'aprovacao', 'Piscina com três raias'], ['Atendimento', 'participantes', 'Duas piscinas e mensagens']].map(([nome, k, desc]) => { const xml = MODELOS[k](); return { nome, desc, xml, preview: previa(xml) }; }));

/** Bizagi (.bpm), XPDL ou BPMN de fora: guarda cada diagrama em Documentos como .bpmn e abre o primeiro. */
async function importar(arq, nome, app) {
  try {
    const base = nome.replace(/\.[^.]+$/, ''), xmls = /\.bpm$/i.test(nome) ? await deBizagi(arq) : /\.xpdl$/i.test(nome) ? [deXPDL(await arq.text())].filter(Boolean) : [await arq.text()];
    if (!xmls.length) throw new Error('não há um processo que eu consiga ler. No Bizagi, use Exportar › BPMN');
    let primeiro = null;
    for (const x of xmls) { lerArquivo(x); const p = await vfs.uniqueName(DIRS.docs, `${base}.bpmn`); await vfs.writeFile(p, new Blob([x], { type: 'application/xml' })); primeiro ||= p; }
    if (xmls.length > 1) notify('BPMN', `${xmls.length} diagramas foram salvos em Documentos.`, app.id);
    return launch(app.id, { path: primeiro });
  } catch (e) { notify('BPMN', `Não foi possível abrir ${nome}: ${e.message}`, app.id); return null; }
}
async function abrirJanela({ path, modelo } = {}, app) {
  if (/\.(bpm|xpdl)$/i.test(path || '')) { const no = await vfs.get(path); return no?.blob ? importar(no.blob, baseName(path), app) : null; }
  const aberta = path && wm.windowsOf(app.id).find((w) => w.data.path === path);
  if (aberta) { wm.restore(aberta); return aberta; }
  let estado = { xml: VAZIO, plano: 0, json: null }, sujo = false, arquivo = null;
  const root = h('div.pm-app.pm-bpmn'), toolbar = h('div.of-toolbar');
  const win = wm.open({
    app, title: 'Processo', width: 1260, height: 770, tall: true, toolbar, content: root, noScroll: true, minWidth: 420, minHeight: 320,
    documento: { nome: () => ctx.nome(), alterado: () => sujo, salvar: () => salvar() },
  });
  const titulo = () => win.setTitle(`${arquivo ? semExt(arquivo) : 'Processo'}${sujo ? ' — Editado' : ''}`);
  const ctx = {
    win, root, app, get estado() { return estado; }, set estado(n) { estado = n; }, get arquivo() { return arquivo; },
    mudou() { if (!sujo) { sujo = true; titulo(); } }, salvar: (como) => salvar(como), atalhos: { KeyP: () => imprimirJa(), KeyO: () => abrirOutro() }, nome: () => (arquivo ? semExt(arquivo) : ui.d?.principal().getAttribute('name') || 'Processo'),
  };
  const ui = editor(ctx), texto = (json = estado.json) => (json ? JSON.stringify({ ...json, xml: ui.xml() }, null, 2) : ui.xml());
  async function salvar(como = false) {
    document.activeElement?.closest?.('.bpn-campo')?.blur();
    const p = !arquivo || como ? await pedirNome(ctx.nome(), 'bpmn', { atual: arquivo, win }) : arquivo;
    if (!p) return false;
    try { await vfs.writeFile(p, new Blob([texto()], { type: estado.json ? 'application/json' : 'application/xml' })); } catch (e) { notify('BPMN', `Não foi possível salvar: ${e.message}`, app.id); return false; }
    arquivo = p; sujo = false; win.data.path = p; titulo();
    return true;
  }
  const imprimirJa = () => imprimir(ui.impresso(), ctx.nome());
  const exportar = () => [
    { label: 'PDF…', action: imprimirJa }, { label: 'Imagem PNG', action: async () => entregar(await ui.png(), `${ctx.nome()}.png`) }, { label: 'Imagem SVG', action: () => entregar(new Blob([ui.svg()], { type: 'image/svg+xml' }), `${ctx.nome()}.svg`) },
    { label: 'BPMN 2.0 (Bizagi, Camunda, bpmn.io)', action: () => entregar(new Blob([texto(null)], { type: 'application/xml' }), `${ctx.nome()}.bpmn`) }, { label: 'Arquivo do PMOS (.bpmn)', action: () => entregar(new Blob([texto(estado.json || {})], { type: 'application/json' }), `${ctx.nome()}.bpmn`) },
    { sep: true }, { label: 'Imprimir…', action: imprimirJa },
  ];
  const doAparelho = async () => { const [f] = await pickFiles({ multiple: false, accept: '.bpmn,.bpm,.xml,.xpdl,.json' }); if (f) importar(f, f.name, app); };
  /** Painel Abrir do Cais (js/aparelho.js), o mesmo do kit; numa versão sem ele, mostra a pasta Documentos. */
  const abrirOutro = (vazia) => import('../../aparelho.js').then((m) => m.painelAbrir(app.id, ['bpmn', 'bpm', 'xpdl', 'xml', 'json'], vazia), () => launch('arquivos', { path: DIRS.docs }));
  async function comIA() {
    const { painelIA, perguntar } = await import('../../ia.js'), temAlgo = !!arquivo || sujo;
    await painelIA(win, {
      titulo: 'Desenhar o processo com IA', atual: temAlgo,
      dica: 'Descreva o processo: quem participa, os passos, as decisões e as exceções. Ou use a foto de um fluxo desenhado em papel, quadro ou outro sistema.',
      exemplo: 'Ex.: Raias: Solicitante, Compras e Fornecedor. O solicitante cria a requisição, Compras cota preços; se passar de R$ 10 mil, o gestor aprova…',
      async executar({ texto, imagem, completar }) {
        const pedido = completar ? `Processo atual, em BPMN XML:\n${ui.xml()}\n\nDevolva o processo inteiro, no formato JSON pedido, alterado ou completado conforme o pedido.\n\nPedido: ${texto}` : texto;
        const xml = daIA(await perguntar({ sistema: IA_SISTEMA, texto: pedido, imagem, visual: true }));
        win.el.querySelector('.of-gallery')?.remove();
        const antes = estado; por({ xml, plano: 0, json: null }); ctx.mudou();
        aviso(root, 'Processo desenhado pela IA', 'Desfazer', () => { por(antes); });
      },
    });
  }
  toolbar.append(...ui.barra, bigBtn('<path d="M9.5 2.8l1.5 4.2 4.2 1.5-4.2 1.5-1.5 4.2L8 10 3.8 8.5 8 7z"/><path d="M15 12.3l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>', 'IA', () => comIA()), h('span.of-tsep'), btnSalvar(() => salvar()), bigBtn('share', 'Exportar', (e) => menuEm(e.currentTarget, exportar())));
  win.data.menus = () => ({
    Arquivo: [
      { label: 'Novo', shortcut: '⌥N', action: () => launch(app.id) }, { label: 'Abrir…', shortcut: '⌥O', action: () => abrirOutro() }, { label: 'Importar do aparelho (.bpmn, .bpm, .xpdl)…', action: doAparelho }, { label: 'Desenhar com IA…', action: () => comIA() }, { sep: true },
      { label: 'Salvar', shortcut: '⌥S', action: () => salvar() }, { label: 'Salvar como…', shortcut: '⇧⌥S', action: () => salvar(true) }, { label: 'Exportar', submenu: exportar() }, { sep: true },
      { label: 'Imprimir…', shortcut: '⌥P', action: imprimirJa }, { sep: true }, { label: 'Fechar Janela', shortcut: '⌥W', action: () => wm.close(win) },
    ],
    ...ui.menus(),
  });
  root.addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey || e.altKey) && e.code === 'KeyS') { e.preventDefault(); salvar(e.shiftKey); } });
  const por = (n) => { estado = n; ui.hist.novo(); ui.abrir(); titulo(); };
  if (path) {
    const no = await vfs.get(path);
    try { if (!no?.blob) throw new Error('arquivo não encontrado'); const n = lerArquivo(await no.blob.text()); arquivo = path; win.data.path = path; por(n); } catch (e) { notify('BPMN', `Não foi possível abrir ${baseName(path)}: ${e.message}`, app.id); arquivo = null; por({ xml: MODELOS.vazio(), plano: 0, json: null }); }
    return win;
  }
  const m = modelos().find((x) => x.nome === modelo);
  por({ xml: (m || modelos()[0]).xml, plano: 0, json: null });
  if (!m) galeria(win, { titulo: 'Escolha um modelo', modelos: modelos(), abrir: () => abrirOutro(win) }).then((g) => { if (g?.xml) por({ xml: g.xml, plano: 0, json: null }); });
  return win;
}
export default { id: 'bpmn', nome: 'BPMN', ext: 'bpmn', launch: abrirJanela };

// ================================================================= IA: o fluxo vem como lista de piscinas, raias, nós e ligações, e o Cais desenha
const IA_TIPOS = ['startEvent', 'endEvent', 'intermediateCatchEvent', 'intermediateThrowEvent', ...TAREFAS, 'subProcess', 'callActivity', ...GATEWAYS.slice(0, 3)];
const IA_SISTEMA = `Você é analista de processos e modela em BPMN 2.0. Transforme a descrição (ou a imagem de um fluxo) num processo completo e correto.
Responda SOMENTE com JSON neste formato:
{"pools":[{"nome":"Nome da piscina (organização) ou vazio","processo":"Nome do processo","raias":["Papel 1","Papel 2"],
  "nos":{"Inicio":["startEvent","Pedido recebido",0],"Analisar":["userTask","Analisar pedido",1],"Decisao":["exclusiveGateway","Está completo?",1],"Fim":["endEvent","Pedido atendido",0]},
  "fluxos":[["Inicio","Analisar"],["Analisar","Decisao"],["Decisao","Fim","Sim"]]}],
 "mensagens":[["IdDeUmNo","IdDeOutroNo","Nome da mensagem"]]}
Regras: ids só com letras e números, sem espaço e únicos no arquivo todo. Em "nos", cada item é [tipo, nome, índice da raia, gatilho opcional].
Tipos: ${IA_TIPOS.join(', ')}. Gatilhos de evento: message, timer, signal, error, conditional, terminate.
Tarefas com verbo no infinitivo ("Analisar pedido"). Toda decisão tem saídas com rótulo (Sim/Não ou o critério) e as decisões em paralelo se fecham.
Cada piscina tem um início e pelo menos um fim, e todo nó está ligado. "fluxos" só liga nós da mesma piscina; entre piscinas use "mensagens".
Use uma piscina só, sem nome, quando houver um único participante; use raias para os papéis. Português do Brasil.`;
/** Confere o que a IA mandou e monta o desenho; tira ligações para nós que não existem. */
function daIA(r) {
  const pools = (Array.isArray(r?.pools) ? r.pools : [r]).filter((p) => p && typeof p.nos === 'object'), ids = new Set();
  if (!pools.length) throw new Error('a IA não devolveu um processo');
  const limpos = pools.map((p, i) => {
    const raias = (p.raias || []).map(String).filter(Boolean).slice(0, 12), nos = {};
    for (const [id0, v] of Object.entries(p.nos)) {
      const [t, nome, ra, g] = Array.isArray(v) ? v : [v?.tipo, v?.nome, v?.raia, v?.gatilho], id = String(id0).replace(/[^\w]/g, '') || `N${ids.size}`;
      if (ids.has(id)) continue; ids.add(id);
      nos[id] = [IA_TIPOS.includes(t) ? t : /gateway/i.test(t) ? 'exclusiveGateway' : /start/i.test(t) ? 'startEvent' : /end/i.test(t) ? 'endEvent' : 'task', String(nome || ''), Math.min(Math.max(0, +ra || 0), Math.max(0, raias.length - 1)), GATILHO[g] && g ? g : undefined];
    }
    const fluxos = (p.fluxos || []).filter((f) => Array.isArray(f) && nos[f[0]] && nos[f[1]] && f[0] !== f[1]).map(([a, b, n]) => [a, b, n ? String(n) : undefined]);
    return { nome: pools.length > 1 ? String(p.nome || `Participante ${i + 1}`) : String(p.nome || ''), processo: p.processo ? String(p.processo) : undefined, raias, nos, fluxos };
  });
  const dono = (id) => limpos.findIndex((p) => p.nos[id]);
  const msgs = (r.mensagens || []).filter((m) => Array.isArray(m) && dono(m[0]) >= 0 && dono(m[1]) >= 0 && dono(m[0]) !== dono(m[1]));
  return montar(limpos, msgs);
}

const ESTILO = `
.pm-bpmn .of-inspector { width: 276px; } .pm-bpmn .pm-main { position: relative; overflow: hidden; }
.bpn-paleta { width: 152px; flex: none; overflow-y: auto; padding: 6px 8px 16px; border-right: 1px solid var(--separator); background: var(--sidebar-bg); scrollbar-width: thin; } .pm-bpmn.sem-paleta .bpn-paleta { display: none; }
.bpn-paleta h4 { margin: 8px 4px 3px; font-size: 11px; font-weight: 600; color: var(--text-2); } .bpn-paleta section > div { display: grid; grid-template-columns: 1fr 1fr; gap: 2px; }
.bpn-item { border: 0; background: none; border-radius: 8px; padding: 5px 0 4px; display: flex; flex-direction: column; align-items: center; gap: 1px; color: var(--text); cursor: grab; touch-action: none; min-width: 0; } .bpn-item:hover, .bpn-item.rhover { background: var(--hover); } .bpn-item:active { background: var(--selected); }
.bpn-item svg { width: 28px; height: 28px; } .bpn-item small { font-size: 10.3px; letter-spacing: -.01em; line-height: 1.2; color: var(--text-2); max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #os[data-theme="dark"] .bpn-paleta svg, #os[data-theme="dark"] .bpn-pad button > svg { filter: brightness(1.35); }
.bpn-palco { flex: 1; min-width: 0; position: relative; overflow: hidden; } .bpn-tela { position: absolute; inset: 0; background: #f7f7f9 radial-gradient(circle at 1px 1px, rgba(0, 0, 0, .13) 1px, transparent 1.2px); touch-action: none; } #os[data-theme="dark"] .bpn-tela { background: #19191b radial-gradient(circle at 1px 1px, rgba(255, 255, 255, .11) 1px, transparent 1.2px); }
.bpn-svg { position: absolute; inset: 0; width: 100%; height: 100%; -webkit-user-select: none; user-select: none; } .bpn-svg [data-id], .bpn-svg [data-rot] { cursor: default; } .bpn-mao .bpn-svg, .bpn-mao .bpn-svg * { cursor: grab !important; } .bpn-pegando .bpn-svg, .bpn-pegando .bpn-svg * { cursor: grabbing !important; } .bpn-movendo .bpn-svg, .bpn-movendo .bpn-svg * { cursor: move !important; }
.bpn-ui { pointer-events: none; } .bpn-sel { fill: none; stroke: var(--accent); stroke-width: 2; } .bpn-sel-linha { fill: none; stroke: var(--accent); stroke-width: 5; opacity: .28; stroke-linecap: round; stroke-linejoin: round; } .bpn-sel-linha.alvo { stroke: #34c759; opacity: .5; stroke-width: 8; }
.bpn-alca { fill: #fff; stroke: var(--accent); stroke-width: 1.8; pointer-events: all; touch-action: none; } .bpn-alca.seg { fill: var(--accent); stroke: #fff; stroke-width: 1.4; } .bpn-guia { stroke: #ff2d55; stroke-width: 1; stroke-dasharray: 4 3; } .bpn-laco { fill: rgba(var(--accent-rgb), .1); stroke: rgba(var(--accent-rgb), .7); }
.bpn-fantasma { fill: rgba(var(--accent-rgb), .16); stroke: var(--accent); stroke-width: 1.6; stroke-dasharray: 5 4; } .bpn-elastico { stroke: var(--accent); stroke-width: 2; stroke-dasharray: 6 5; stroke-linecap: round; } .bpn-elastico-fim { fill: var(--accent); } .bpn-destino { fill: rgba(var(--accent-rgb), .1); stroke: var(--accent); stroke-width: 2.4; } .bpn-elastico.nao, .bpn-destino.nao { stroke: #ff3b30; } .bpn-elastico-fim.nao { fill: #ff3b30; } .bpn-destino.nao { fill: rgba(255, 59, 48, .08); }
.bpn-pad { position: absolute; z-index: 5; display: grid; grid-template-columns: repeat(var(--n, 4), 30px); gap: 2px; padding: 4px; border-radius: 11px; background: var(--material-strong); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--material-border), 0 6px 22px rgba(0, 0, 0, .2); animation: of-in .12s ease-out; }
.bpn-pad button { width: 30px; height: 30px; border: 0; border-radius: 7px; background: none; color: var(--text); display: grid; place-items: center; padding: 0; touch-action: none; } .bpn-pad button:hover, .bpn-pad button.rhover { background: var(--selected); } .bpn-pad svg { width: 21px; height: 21px; } @media (pointer: coarse) { .bpn-pad { grid-template-columns: repeat(var(--n, 4), 40px); } .bpn-pad button { width: 40px; height: 40px; } .bpn-pad svg { width: 25px; height: 25px; } .bpn-alca { stroke-width: 2.4; } }
.bpn-campo { position: absolute; z-index: 6; resize: none; overflow: hidden; border: 0; outline: none; border-radius: 8px; padding: 4px 8px; text-align: center; font-family: var(--font); line-height: 1.25; color: var(--text); background: var(--win-bg); box-shadow: 0 0 0 3px rgba(var(--accent-rgb), .55), 0 6px 20px rgba(0, 0, 0, .2); }
.bpn-zoom { position: absolute; right: 12px; bottom: 12px; display: flex; border-radius: 9px; overflow: hidden; background: var(--material-strong); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--material-border), 0 2px 10px rgba(0, 0, 0, .12); } .bpn-zoom button { border: 0; background: none; color: var(--text); height: 28px; min-width: 30px; padding: 0 7px; font-size: 12px; font-variant-numeric: tabular-nums; display: grid; place-items: center; } .bpn-zoom button:hover { background: var(--hover); } .bpn-zoom button:nth-child(2) { min-width: 48px; } .bpn-zoom svg { width: 16px; height: 16px; }
.bpn-mapa { position: absolute; left: 12px; bottom: 12px; border-radius: 9px; overflow: hidden; background: var(--material-strong); -webkit-backdrop-filter: blur(30px); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px var(--material-border), 0 2px 10px rgba(0, 0, 0, .14); touch-action: none; } .bpn-mapa svg { display: block; width: 100%; height: 100%; } .bpn-vista { fill: rgba(var(--accent-rgb), .14); stroke: var(--accent); }
.bpn-dica { position: absolute; left: 50%; top: 14px; transform: translateX(-50%); padding: 7px 14px; border-radius: 10px; background: var(--accent); color: #fff; font-weight: 600; pointer-events: none; } .bpn-plano { position: absolute; left: 12px; top: 12px; height: 28px; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 12px; border: 0; border-radius: 9px; background: var(--material-strong); color: var(--text); box-shadow: 0 0 0 .5px var(--material-border), 0 2px 10px rgba(0, 0, 0, .12); }
.bpn-res { display: flex; font-size: 12.5px; } .bpn-res b { margin-left: auto; font-variant-numeric: tabular-nums; } .bpn-aviso { display: flex; align-items: baseline; gap: 8px; border: 0; background: none; color: var(--text); text-align: left; padding: 4px 6px; margin: 0 -6px; border-radius: 7px; font-size: 12.5px; line-height: 1.35; } .bpn-aviso:hover { background: var(--hover); } .bpn-aviso span { flex: 1; } .bpn-aviso b { color: var(--accent); font-weight: 600; }
.bpn-ok { display: flex; align-items: center; gap: 7px; font-size: 12.5px; color: var(--text-2); } .bpn-ok svg { width: 18px; height: 18px; color: #34c759; flex: none; } .bpn-ajuda { margin: 10px 0 0; } .bpn-fim { display: flex; gap: 8px; padding-top: 12px; } .bpn-fim .btn { flex: 1; height: 26px; }
.bpn-cores { display: flex; gap: 8px; flex-wrap: wrap; } .bpn-cores button { width: 22px; height: 22px; padding: 0; border: 0; border-radius: 6px; background: var(--win-bg); box-shadow: inset 0 0 0 1px var(--text-3); } .bpn-cores .on { outline: 2px solid var(--accent); outline-offset: 2px; } .bpn-chave { display: flex; align-items: center; gap: 10px; font-size: 12.5px; } .bpn-chave span { flex: 1; }
.bpn-liga { display: flex; align-items: center; gap: 6px; font-size: 12.5px; } .bpn-ir { border: 0; background: var(--field-bg); color: var(--text); border-radius: 6px; padding: 3px 8px; min-width: 0; flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: left; font-size: 12px; } .bpn-ir:hover { background: var(--selected); } .bpn-tempo { display: grid; grid-template-columns: 92px 1fr; gap: 6px; } .bpn-alinhar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 4px; } .bpn-alinhar .of-btn { width: 100%; height: 30px; background: var(--field-bg); } .bpn-alinhar .of-btn:disabled { opacity: .35; }
.pm-bpmn .pjx-aviso { bottom: 52px; } .bpn-mini { position: absolute; inset: 8px; } .bpn-mini svg { width: 100%; height: 100%; }
@container pjx (max-width: 760px) {
  .pm-bpmn .pm-main { flex-direction: column-reverse; } .bpn-paleta { width: auto; display: flex; gap: 14px; padding: 4px 10px max(6px, env(safe-area-inset-bottom)); overflow: auto hidden; border-right: 0; border-top: 1px solid var(--separator); scrollbar-width: none; } .bpn-paleta::-webkit-scrollbar { display: none; }
  .bpn-paleta h4 { margin: 2px 4px 0; } .bpn-paleta section > div { display: flex; } .bpn-item { width: 58px; touch-action: pan-x; }
}
`;
