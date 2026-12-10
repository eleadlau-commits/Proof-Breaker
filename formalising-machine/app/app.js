// The room. The default view always carries the current state (DAW D2): the spine with its threads,
// the readings on their spans, the next question and the scenes. Side views (the panels, the trail
// slider) add detail and never hide state behind a mode.

import { drawWorld, drawScene, sortColours } from './draw.js';
const sceneId = (sc) => JSON.stringify([sc?.world || null, sc?.facts || null, sc?.conclusion || null]);
import { proposeClaim, proposerAvailable } from './propose.js';
import { leanNote } from '../core/leanstatus.js';
import { leanLookups, proofChip, proofChipShort } from '../core/proofchip.js';
import { compileClaim } from '../core/claim.js';
import { claimCoverage } from '../core/claim.js';
import { boundText, floorsOf } from '../core/worlds.js';

const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v; else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
};
const svgEl = (tag, attrs = {}) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };

export const VERSION = '0.1.0';

// ---------- the engine, in a worker ----------
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
let nextId = 1; const pending = new Map();
worker.onmessage = (e) => { const p = pending.get(e.data.id); if (p) { pending.delete(e.data.id); e.data.error ? p.reject(new Error(e.data.error)) : p.resolve(e.data); } };
const ask = (msg) => new Promise((resolve, reject) => { const id = nextId++; pending.set(id, { resolve, reject }); worker.postMessage({ id, ...msg }); });

// ---------- state ----------
const S = { claims: [], claim: null, report: null, reading: null, scene: null, tab: 'History', step: null, lean: null, highlight: new Set(), mine: null };
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('ufm:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ufm:' + k, JSON.stringify(v)); } catch { /* full or blocked */ } },
};

async function loadExamples() {
  const index = await (await fetch('../examples/index.json')).json();
  const out = [];
  for (const f of index.files) out.push(await (await fetch('../examples/' + f)).json());
  return out;
}

// ---------- Home ----------
function showHome() {
  $('#room').hidden = true; $('#home').hidden = false; $('#home-btn').hidden = true;
  $('#title').textContent = 'Formalising machine'; $('#summary').textContent = '';
  location.hash = '';
  const home = $('#home'); home.replaceChildren();
  home.append(unsortedPane());
  for (const c of S.claims) {
    const cov = homeCoverage(c); // computed from the claim each time, never read from storage (D8)
    const nReadings = (c.readings || []).length;
    const p = el('div', { class: 'pane glass', onclick: () => openClaim(c.id), tabindex: 0, onkeydown: (e) => { if (e.key === 'Enter') openClaim(c.id); } },
      el('div', { class: 'edge' }, c.text),
      el('div', { class: 'cov', title: 'Coverage: how much of the sentence is formalised' }, el('i', { style: `height:${Math.round((cov ?? 0) * 100)}%` })),
      el('div', { class: 'domain' }, c.domain || ''),
      el('h3', {}, c.text),
      miniSpine(c),
      el('div', { class: 'dots' }, ...(c.readings || []).map((r) => el('span', { class: 'dot live', title: `Reading ${r.id}` })), ` ${nReadings} reading${nReadings === 1 ? '' : 's'}`),
      el('div', { class: 'routes' }, [...new Set((c.readings || []).map((r) => r.route || 'classical'))].join(' · ')));
    home.append(p);
  }
}

function homeCoverage(c) {
  try { return claimCoverage(c); } catch { return null; }
}

function miniSpine(c) {
  const svg = svgEl('svg', { class: 'mini', width: 190, height: 34, viewBox: '0 0 190 34' });
  const words = c.words || []; const n = words.length || 1;
  const anchored = new Set();
  for (const r of c.readings || []) for (const m of (r.formula || '').matchAll(/@([\d+\-]+)/g)) for (const part of m[1].split('+')) { const [a, b] = part.split('-').map(Number); for (let w = a; w <= (b ?? a); w++) anchored.add(w); }
  words.forEach((w, i) => {
    const x = 6 + (i * 178) / Math.max(1, n - 1);
    svg.append(svgEl('line', { x1: x, y1: 26, x2: x, y2: anchored.has(i) ? 8 : 22, stroke: anchored.has(i) ? '#1d2126' : '#c4c9cf', 'stroke-width': 1.5 }));
  });
  svg.append(svgEl('line', { x1: 2, y1: 28, x2: 188, y2: 28, stroke: '#1d2126', 'stroke-width': 1 }));
  return svg;
}

function unsortedPane() {
  const ta = el('textarea', { placeholder: 'Type any sentence…', 'aria-label': 'A sentence to formalise' });
  const status = el('div', { class: 'routes' });
  const go = el('button', { class: 'primary', onclick: async (e) => {
    e.stopPropagation();
    const text = ta.value.trim(); if (!text) return;
    if (!(await proposerAvailable())) { status.textContent = 'Formalising a new sentence needs the live app (it asks Claude). Here you can paste a claim written from prompts/formalise.md.'; return; }
    status.textContent = 'Asking the proposer, with the compiler as its tool…';
    try {
      const claim = await proposeClaim(text, { check: (c) => ask({ cmd: 'check', claim: c }), onStatus: (s) => { status.textContent = s; } });
      addClaim(claim); openClaim(claim.id);
    } catch (err) { status.textContent = `The proposer failed: ${err.message}`; }
  } }, 'Formalise');
  const paste = el('button', { onclick: (e) => {
    e.stopPropagation();
    try { const claim = JSON.parse(ta.value); if (claim.format !== 'ufm/1') throw new Error('not a ufm/1 claim'); addClaim(claim); openClaim(claim.id); }
    catch (err) { status.textContent = `Paste a ufm/1 claim as JSON (${err.message}).`; }
  } }, 'Open pasted claim');
  return el('div', { class: 'pane glass unsorted' },
    el('div', { class: 'edge' }, 'Unsorted'),
    el('h3', {}, 'Unsorted'),
    el('div', { class: 'domain' }, 'a sentence not yet formalised'),
    ta, el('div', { style: 'display:flex;gap:6px;margin-top:6px' }, go, paste), status);
}

function addClaim(claim) {
  const mine = store.get('claims', []);
  const i = mine.findIndex((c) => c.id === claim.id);
  if (i >= 0) mine[i] = claim; else mine.push(claim);
  store.set('claims', mine);
  const j = S.claims.findIndex((c) => c.id === claim.id);
  if (j >= 0) S.claims[j] = claim; else S.claims.push(claim);
}

// ---------- the room ----------
async function openClaim(id) {
  const base = S.claims.find((c) => c.id === id);
  if (!base) return showHome();
  S.claim = { ...base, verdicts: store.get(`verdicts:${id}`, base.verdicts || []) };
  S.lean = null; S.scene = null; S.step = null; S.mine = null;
  location.hash = id;
  $('#home').hidden = true; $('#room').hidden = false; $('#home-btn').hidden = false;
  $('#title').textContent = S.claim.text;
  await rerun();
}

async function rerun() {
  $('#busy').hidden = false;
  try {
    const res = await ask({ cmd: 'run', claim: S.claim });
    const report = res.report; S.report = report;
    const starred = starred_();
    if (!S.reading || !report.readings.some((r) => r.id === S.reading)) S.reading = starred?.id;
    S.leanHit = undefined; S.proofsHit = undefined; S.proofsText = null; S.compiled = null; S.lean = res.lean || null;
    render();
    checkLeanStatus();
  } catch (err) {
    $('#question').replaceChildren(el('div', { class: 'ask glass err' }, `The engine failed: ${err.message}`));
  } finally { $('#busy').hidden = true; }
}

// What the cut-off check found for a "never": how many larger sizes were re-checked.
function cutNote(s) {
  const c = s.cutoff; if (!c) return '';
  const none = c.tried.filter((t) => t.result === 'none').length, big = c.tried.filter((t) => t.result === 'budget').length;
  return `; still never at ${none} larger size${none === 1 ? '' : 's'}${big ? ` (${big} too large to search)` : ''}`;
}

function starred_() {
  const r = S.report; if (!r) return null;
  const want = Object.fromEntries((S.claim.choices || []).map((c) => [c.id, c.star]));
  const live = (x) => !(r.verdictStatus[x.id]?.contradicted.length);
  return r.readings.find((x) => live(x) && Object.entries(want).every(([k, v]) => !(k in x.choices) || x.choices[k] === v))
    || r.readings.find(live) || r.readings[0];
}

function render() {
  renderSummary(); renderChoices(); renderSpine(); renderQuestion(); renderScenes(); renderTrailBar(); renderTabs(); renderPanel();
}

function renderSummary() {
  const r = S.report; const st = starred_();
  const live = r.readings.filter((x) => !(r.verdictStatus[x.id]?.contradicted.length)).length;
  const agree = st ? r.verdictStatus[st.id]?.agrees.length || 0 : 0;
  const idle = st ? (r.pieces[st.id] || []).filter((p) => p.idle).length : 0;
  const proof = (S.claim.proofs || []).find((p) => p.reading === st?.id && p.lean);
  const proofFull = proof && S.leanHit !== undefined ? proofChip(chipArgs(proof)) : null;
  const evidence = proof ? (S.leanHit === undefined ? 'proof: checking its Lean status…' : proofChipShort(proofFull)) : st && st.fails.none ? `no counter-world ${boundStr(st.fails.bound)}` : `${agree} verdict${agree === 1 ? '' : 's'} agree`;
  $('#summary').replaceChildren(...[
    el('span', { class: 'chip', title: 'Words of the sentence with a thread, in the starred reading' }, `Coverage ${Math.round((st?.coverage.value ?? 0) * 100)}%`, el('span', { class: 'bar' }, el('i', { style: `width:${Math.round((st?.coverage.value ?? 0) * 100)}%` }))),
    el('span', { class: 'chip' }, `${live} of ${r.readings.length} readings live`),
    r.residual && r.residual.judged ? el('span', { class: 'chip', title: `Soft weights from your ${r.residual.judged} verdict(s), allowing a slip rate of ${Math.round(r.residual.epsilon * 100)}% per verdict` },
      r.residual.missing ? 'a reading may be missing' : `leading ${r.residual.leading} ${Math.round(r.residual.surviving[0].weight * 100)}%`) : null,
    el('span', { class: 'chip', title: proofFull || 'How strong the evidence for the starred reading is' }, evidence),
    ...(st?.flags || []).filter((f) => f.kind !== 'always').map((f) => el('span', { class: 'chip', style: 'color:var(--bad)', title: f.text }, f.kind === 'trivial' ? 'only one-element worlds' : f.kind === 'noFiniteWorld' ? (st.inconsistency?.below ? 'no world at the claim\'s sizes; one below them' : `no world ${boundStr(st.holds.bound)}`) : f.kind === 'inconsistent' ? 'inconsistent (proved)' : 'vacuous')),
    st?.conflict ? el('span', { class: 'chip', style: 'color:var(--bad)', title: `The rules of the starred reading cannot all hold in any world ${boundStr(st.conflict.bound)}; larger worlds were not searched. The collision scenes show where` }, `rules conflict ${boundStr(st.conflict.bound)}${st.conflict.certified ? ' (certified)' : ''}`) : null,
    idle ? el('span', { class: 'chip', style: 'color:var(--bad)' }, `${idle} idle piece${idle === 1 ? '' : 's'}`) : null,
    r.errors.length ? el('span', { class: 'chip', style: 'color:var(--bad)' }, `${r.errors.length} compile problem${r.errors.length === 1 ? '' : 's'}`) : null].filter(Boolean));
}
const boundStr = (b) => (b ? boundText(b, floorsOf(S.report?.vocab)) : '');

function readingStatus(id) {
  const v = S.report.verdictStatus[id];
  return v?.contradicted.length ? 'faded' : '';
}

function renderChoices() {
  const box = $('#choices'); box.replaceChildren();
  const r = S.report;
  const choiceOf = new Map();
  for (const c of r.choices) for (const o of c.options) for (const rid of o.readings) choiceOf.set(rid, c.id);
  for (const c of r.choices) {
    box.append(el('div', { class: 'choice glass' },
      el('div', { class: 't' }, c.title || c.id, c.at.length ? ` · words ${c.at.map((w) => S.report.words[w]).join(', ')}` : ''),
      ...c.options.map((o) => el('span', { class: `opt ${S.claim.choices.find((x) => x.id === c.id)?.star === o.id ? 'star' : ''} ${o.live ? '' : 'faded'}`, title: o.live ? 'Click to star this option' : 'Faded: a verdict contradicts it',
        onclick: () => { const cc = S.claim.choices.find((x) => x.id === c.id); cc.star = o.id; S.reading = null; rerun(); } },
        el('span', { class: 'k' }, o.readings.join('')), o.label || o.id))));
  }
  // Readings not under any choice point.
  const loose = r.readings.filter((x) => !choiceOf.has(x.id));
  if (loose.length > 1 || !r.choices.length) box.append(el('div', { class: 'choice glass' }, el('div', { class: 't' }, 'Readings'),
    ...r.readings.map((x) => el('span', { class: `opt ${x.id === S.reading ? 'star' : ''} ${readingStatus(x.id)}`, onclick: () => { S.reading = x.id; render(); } }, el('span', { class: 'k' }, x.id), x.label || x.route))));
  box.append(el('div', { class: 'choice glass' }, el('div', { class: 't' }, 'Showing reading'),
    ...r.readings.map((x) => el('span', { class: `opt ${x.id === S.reading ? 'star' : ''} ${readingStatus(x.id)}`, onclick: () => { S.reading = x.id; render(); } }, el('span', { class: 'k' }, x.id), x.route))));
}

// The spine: words in order; the scope tree above; each piece threaded to its words. Threads cross where
// scope runs against word order, and the crossing is the information.
function renderSpine() {
  const svg = $('#spine'); svg.replaceChildren();
  const words = S.report.words; const reading = S.report.readings.find((x) => x.id === S.reading);
  const ctx = document.createElement('canvas').getContext('2d'); ctx.font = '19px ' + getComputedStyle(document.body).fontFamily;
  const xs = []; let x = 20;
  for (const w of words) { const wd = ctx.measureText(w).width; xs.push({ x, w: wd, c: x + wd / 2 }); x += wd + 26; }
  const tree = reading ? layoutTree(reading.anchored, xs) : { nodes: [], depth: 0 };
  // Keep every box on the canvas: shift words and tree together if a box would start left of 0.
  const boxW = (n) => Math.max(26, n.label.length * 7.4 + 12);
  const minLeft = Math.min(8, ...tree.nodes.map((n) => n.x - boxW(n) / 2));
  if (minLeft < 8) { const d = 8 - minLeft; for (const w of xs) { w.x += d; w.c += d; } for (const n of tree.nodes) n.x += d; x += d; }
  const width = Math.max(x + 160, ...tree.nodes.map((n) => n.x + 120));
  const top = 14, rowH = 44, baseY = top + (tree.depth + 1) * rowH + 30;
  svg.setAttribute('width', width); svg.setAttribute('height', baseY + 28);
  const gaps = new Set(reading ? reading.coverage.gaps : []);
  const colours = sortColours(S.report.vocab);
  // Highlighted words (from the trail, a Lean line, a choice point).
  for (const w of S.highlight) if (xs[w]) svg.append(svgEl('rect', { class: 'hl', x: xs[w].x - 4, y: baseY - 20, width: xs[w].w + 8, height: 28, rx: 5 }));
  words.forEach((w, i) => {
    const t = svgEl('text', { class: `word ${gaps.has(i) ? 'gap' : ''}`, x: xs[i].x, y: baseY }); t.textContent = w; svg.append(t);
    const nn = svgEl('text', { class: 'wnum', x: xs[i].c, y: baseY + 16, 'text-anchor': 'middle' }); nn.textContent = i; svg.append(nn);
  });
  for (const n of tree.nodes) for (const c of n.children) svg.append(svgEl('path', { class: 'edge', d: `M${n.x} ${top + n.depth * rowH + 22} L${c.x} ${top + c.depth * rowH}` }));
  for (const n of tree.nodes) {
    const y = top + n.depth * rowH;
    const colour = n.sort ? colours[n.sort] : '#1d2126';
    for (const w of n.at) if (xs[w]) {
      const wx = xs[w].c, wy = baseY - 20;
      svg.append(svgEl('path', { class: 'thread', stroke: colour, d: `M${n.x} ${y + 22} C ${n.x} ${(y + wy) / 2}, ${wx} ${(y + wy) / 2}, ${wx} ${wy}` }));
    }
    const g = svgEl('g', { class: `node ${n.at.length ? '' : 'added'}` });
    const label = n.label; const wd = Math.max(26, label.length * 7.4 + 12);
    g.append(svgEl('rect', { x: n.x - wd / 2, y, width: wd, height: 22, rx: 6 }));
    const t = svgEl('text', { x: n.x, y: y + 15, 'text-anchor': 'middle' }); t.textContent = label; g.append(t);
    if (!n.at.length) { const tg = svgEl('text', { class: 'tag', x: n.x, y: y - 3, 'text-anchor': 'middle' }); tg.textContent = 'added'; g.append(tg); }
    svg.append(g);
  }
}

// Lay out the scope tree from the printed formula with anchors (the worker's AST is not shared, so the
// page reads the anchored print, which is the same formula).
function layoutTree(src, xs) {
  const nodes = [];
  let i = 0;
  const peek = () => src.slice(i);
  const skip = () => { while (src[i] === ' ') i++; };
  const anchor = () => { const m = /^@([\d+\-]+)/.exec(peek()); if (!m) return []; i += m[0].length; const out = []; for (const part of m[1].split('+')) { const [a, b] = part.split('-').map(Number); for (let w = a; w <= (b ?? a); w++) out.push(w); } return out; };
  const node = (label, at, children, sort) => { const n = { label, at, children, sort }; nodes.push(n); return n; };
  const Q = /^(forall|exists|no|most|atleast|atmost|exactly|share|raises)/;
  function formula() { return bin(0); }
  const OPS = [['<->', 'iff'], ['->', 'if'], ['|', 'or'], ['&', 'and']];
  function bin(level) {
    if (level >= OPS.length) return unary();
    let a = bin(level + 1);
    for (;;) {
      skip();
      const [sym, name] = OPS[level];
      if (!peek().startsWith(sym) || (sym === '->' && peek().startsWith('<->'))) return a;
      i += sym.length; const at = anchor(); skip();
      const b = level <= 1 ? bin(level) : bin(level + 1);
      a = node(name, at, [a, b]);
      if (level <= 1) return a;
    }
  }
  function unary() {
    skip();
    if (peek().startsWith('~')) { i++; const at = anchor(); return node('not', at, [unary()]); }
    const qm = Q.exec(peek());
    if (qm) {
      i += qm[0].length; const at = anchor(); skip();
      let n = ''; const nm = /^(\d+(\.\d+)?)\s+/.exec(peek()); if (nm) { n = nm[1] + ' '; i += nm[0].length; }
      const vm = /^([A-Za-z_][\w']*):([A-Za-z_][\w']*)/.exec(peek()); i += vm[0].length;
      const sat = anchor(); skip();
      let restrict = null;
      if (peek().startsWith('[')) { i++; restrict = formula(); skip(); i++; }
      skip(); i++; // '.'
      const body = formula();
      const word = { forall: 'every', exists: 'some', no: 'no', most: 'most', atleast: 'at least', atmost: 'at most', exactly: 'exactly', share: 'share', raises: 'raises' }[qm[1]];
      const qn = node(`${word} ${n}${vm[1]}:${vm[2]}`, [...at, ...sat], restrict ? [restrict, body] : [body], vm[2]);
      qn.q = !n && !restrict && (word === 'every' || word === 'some') ? word : null; qn.vars = [[vm[1], vm[2]]];
      return qn;
    }
    if (peek().startsWith('(')) { i++; const f = formula(); skip(); i++; return f; }
    // atom or comparison: read up to the end of the atomic part
    const m = /^([A-Za-z_][\w']*)(@[\d+\-]+)?(\(([^()]|\([^()]*\))*\))?/.exec(peek());
    if (!m) { i = src.length; return node('?', [], []); }
    i += m[0].length;
    const at = m[2] ? m[2].slice(1).split('+').flatMap((part) => { const [a, b] = part.split('-').map(Number); const o = []; for (let w = a; w <= (b ?? a); w++) o.push(w); return o; }) : [];
    for (const am of (m[3] || '').matchAll(/@([\d+\-]+)/g)) for (const part of am[1].split('+')) { const [a, b] = part.split('-').map(Number); for (let w = a; w <= (b ?? a); w++) at.push(w); }
    skip();
    const cm = /^(<=|!=|=|<)(@[\d+\-]+)?\s*/.exec(peek());
    if (cm) {
      i += cm[0].length;
      const rm = /^([A-Za-z_][\w']*)(@[\d+\-]+)?(\(([^()]|\([^()]*\))*\))?/.exec(peek()); i += rm ? rm[0].length : 0;
      const cat = cm[2] ? cm[2].slice(1).split('+').map(Number) : [];
      return node(`${m[1].replace(/@.*/, '')} ${cm[1]} ${rm ? rm[1] : ''}`, [...at, ...cat], []);
    }
    if (m[1] === 'true' || m[1] === 'false') return node(m[1], at, []);
    return node(m[1], at, []);
  }
  let root;
  try { root = formula(); } catch { return { nodes: [], depth: 0 }; }
  // Adjacent "every"s (or "some"s) commute, so a chain of them is one box: nothing about scope is lost.
  const merge = (n) => {
    while (n.q && n.children.length === 1 && n.children[0].q === n.q) {
      const c = n.children[0];
      n.vars.push(...c.vars); n.at = [...n.at, ...c.at]; n.children = c.children;
      nodes.splice(nodes.indexOf(c), 1);
    }
    if (n.q) {
      const bySort = []; for (const [v, so] of n.vars) { const g = bySort.find((x) => x[1] === so); if (g) g[0].push(v); else bySort.push([[v], so]); }
      n.label = `${n.q} ${bySort.map(([vs, so]) => `${vs.join(',')}:${so}`).join(' ')}`;
      if (bySort.length > 1) n.sort = null;
    }
    n.children.forEach(merge);
  };
  merge(root);
  // Depths, then x: a node sits over its own words, or over its children's.
  let depth = 0;
  const setDepth = (n, d) => { n.depth = d; depth = Math.max(depth, d); n.children.forEach((c) => setDepth(c, d + 1)); };
  setDepth(root, 0);
  const placeX = (n) => {
    n.children.forEach(placeX);
    const ws = n.at.filter((w) => xs[w]).map((w) => xs[w].c);
    if (ws.length) n.x = ws.reduce((a, b) => a + b, 0) / ws.length;
    else if (n.children.length) n.x = n.children.reduce((a, c) => a + c.x, 0) / n.children.length;
    else n.x = null;
  };
  placeX(root);
  // A part with no words of its own and no placed children sits under its parent, spread by position.
  const placeOrphans = (n) => {
    n.children.forEach((c, i) => { if (c.x === null) c.x = n.x + (i - (n.children.length - 1) / 2) * 90; placeOrphans(c); });
  };
  if (root.x === null) root.x = 60;
  placeOrphans(root);
  const right = Math.max(...xs.map((x) => x.x + x.w), 0) + 70;
  let extra = 0;
  for (const n of nodes) if (n.x === null) { n.x = right + extra; extra += 90; }
  // Separate nodes on the same row that would overlap.
  const rows = new Map();
  for (const n of nodes) { if (!rows.has(n.depth)) rows.set(n.depth, []); rows.get(n.depth).push(n); }
  for (const row of rows.values()) { row.sort((a, b) => a.x - b.x); for (let k = 1; k < row.length; k++) { const minGap = (row[k - 1].label.length + row[k].label.length) * 3.9 + 18; if (row[k].x - row[k - 1].x < minGap) row[k].x = row[k - 1].x + minGap; } }
  return { nodes, depth };
}

// ---------- questions and scenes ----------
function sceneBlock(scene, { pairWith = null, changes = null } = {}) {
  const vocab = S.report.vocab;
  const wrap = el('div', { class: 'row' });
  if (scene.world || scene.kind === 'facts') {
    const pic = el('div', { class: pairWith ? 'pair' : '' });
    if (pairWith?.world) { pic.append(drawWorld(pairWith.world, vocab, pairWith.description), el('span', { class: 'vs' }, 'one fact changed →')); }
    pic.append(drawScene(scene, vocab, { changes }));
    wrap.append(pic);
  }
  const d = el('div', { class: 'desc' });
  for (const l of scene.description?.lines || []) d.append(el('div', { class: l.added ? 'added' : '' }, l.text, l.added ? ' (added: no word of the sentence)' : ''));
  if (scene.conclusion) d.append(el('div', {}, el('b', {}, 'Does it follow that '), (scene.description?.conclusionText || '').replace(/^./, (c) => c.toLowerCase()), '?'));
  wrap.append(d);
  return wrap;
}

function renderQuestion() {
  const box = $('#question'); box.replaceChildren();
  const q = S.report.question;
  const reading = S.report.readings.find((r) => r.id === S.reading);
  if (!q) { box.append(el('div', { class: 'ask glass' }, el('div', { class: 'q' }, 'Nothing more to ask'), el('div', { class: 'why' }, 'Every question the room planned for the reading your answers now support has an answer, and no further scene at a new size was found. Steps marked "not settled" in the trail stay unsettled. Use "Why not mine?" in the Properties panel to challenge the reading.'))); return; }
  if (q.kind === 'missing') {
    box.append(el('div', { class: 'ask glass' }, el('div', { class: 'q' }, 'No reading fits all your answers'),
      el('div', { class: 'why' }, `${q.why} Either one answer was a slip (change it in the Scene panel), or the reading you mean was never proposed.`),
      el('div', { class: 'answers' }, el('button', { class: 'primary', onclick: () => { S.tab = 'Properties'; renderTabs(); renderPanel(); } }, 'Why not mine? Add the reading you mean'))));
    return;
  }
  if (q.kind === 'beyond' || q.kind === 'open' || q.kind === 'context') {
    box.append(el('div', { class: 'ask glass' }, el('div', { class: 'q' }, q.kind === 'beyond' ? `Reading ${q.reading}: no scene left to ask` : q.kind === 'context' ? 'The context is impossible: no scene can be shown' : 'No question can be asked yet'), el('div', { class: 'why' }, q.why)));
    return;
  }
  // The question is about the reading it names, not the one selected in the panel.
  const qReading = S.report.readings.find((r) => r.id === q.reading) || reading;
  const view = viewOf(qReading);
  const outcomesNoRank = qReading?.view === 'outcomes' && !S.report.vocab.sorts.some((x) => x.role === 'outcomes' && x.rank);
  const title = q.scene.kind === 'facts' ? VIEW_TEXT.facts.complete : (qReading?.view === 'facts' ? VIEW_TEXT.situation.complete : outcomesNoRank ? 'Do these outcomes fit the rules?' : view.complete);
  box.append(el('div', { class: 'ask glass' },
    el('div', { class: 'q' }, title),
    el('div', { class: 'why' }, q.why),
    sceneBlock(q.scene, q.partner ? { pairWith: q.partner } : {}),
    answerButtons(q.scene)));
}

const VIEW_TEXT = {
  situation: { complete: 'Does the sentence count this situation?' },
  timeline: { complete: 'Does the sentence count this?' },
  outcomes: { complete: 'Do these preferences between outcomes fit the rule?' },
  branches: { complete: 'Given these possibilities, is the sentence right?' },
  tickets: { complete: 'Given these equally likely outcomes, is the sentence right?' },
  closest: { complete: 'In these closest versions, is the sentence right?' },
  facts: { complete: 'Knowing only this, does the conclusion follow?' },
  scale: { complete: 'Does the sentence count this?' },
  valuation: { complete: 'Can the sentence have this value?' },
};
const viewOf = (reading) => VIEW_TEXT[reading?.view] || VIEW_TEXT.situation;

function answerButtons(scene) {
  const judged = (S.claim.verdicts || []).find((v) => sceneId(v.scene) === sceneId(scene));
  const yes = scene.kind === 'facts' ? 'Follows' : 'Counts', no = scene.kind === 'facts' ? "Doesn't follow" : "Doesn't count";
  return el('div', { class: 'answers' },
    el('button', { class: judged?.answer === 'counts' ? 'primary' : '', onclick: () => judge(scene, 'counts') }, yes),
    el('button', { class: judged?.answer === 'doesnt' ? 'primary' : '', onclick: () => judge(scene, 'doesnt') }, no),
    scene.kind === 'facts' ? null : el('button', { class: judged?.answer === 'misleading' ? 'primary' : '', title: 'True, but an odd way to put it (counts for the truth of the sentence)', onclick: () => judge(scene, 'misleading') }, 'True but misleading'),
    el('button', { class: judged?.answer === 'cant' ? 'primary' : '', onclick: () => judge(scene, 'cant') }, "Can't tell"),
    judged ? el('span', { class: 'judged' }, `judged by ${judged.by}`) : null);
}

function judge(scene, answer) {
  const by = $('#judge').value.trim() || 'You';
  const v = { id: `v${Date.now().toString(36)}`, scene: { kind: scene.kind, world: scene.world, facts: scene.facts, fixed: scene.fixed, conclusion: scene.conclusion, sizes: scene.sizes, ...(scene.further ? { further: true } : {}) }, answer, by, layer: by, at: new Date().toISOString() };
  const key = (x) => JSON.stringify([sceneId(x.scene), x.layer]);
  S.claim.verdicts = [...(S.claim.verdicts || []).filter((x) => key(x) !== key(v)), v];
  store.set(`verdicts:${S.claim.id}`, S.claim.verdicts);
  rerun();
}

function renderScenes() {
  const box = $('#scenes'); box.replaceChildren();
  const r = S.report; const reading = r.readings.find((x) => x.id === S.reading);
  const cards = [];
  for (const k of reading?.conflict?.collisions || []) if (k.scene) cards.push({ label: `Collision: where the other rule holds, "${k.text}" fails`, scene: k.scene, conflict: true });
  for (const c of r.choices) for (const s of c.splits) if (s.scene) cards.push({ label: `Splits "${s.a}" from "${s.b}"`, scene: s.scene });
  if (reading) {
    if (reading.holds.open) cards.push({ label: `Reading ${reading.id}: not settled whether it can be true (the search was cut short)`, none: true });
    else if (!reading.holds.none) cards.push({ label: reading.holds.beyondBound ? `Reading ${reading.id} holds only above the bound (an artefact of the cut-off)` : `Reading ${reading.id} holds`, scene: reading.holds });
    else cards.push({ label: `Reading ${reading.id} never holds ${boundStr(reading.holds.bound)}${cutNote(reading.holds)}`, none: true, certified: reading.holds.certified });
    if (reading.fails.open) cards.push({ label: `Reading ${reading.id}: not settled whether it can be false (the search was cut short)`, none: true });
    else if (!reading.fails.none) cards.push({ label: reading.fails.beyondBound ? `Reading ${reading.id} fails only above the bound (an artefact of the cut-off)` : `Reading ${reading.id} fails`, scene: reading.fails });
    else cards.push({ label: `Reading ${reading.id} never fails ${boundStr(reading.fails.bound)}${cutNote(reading.fails)}`, none: true, certified: reading.fails.certified });
    for (const p of r.pieces[reading.id] || []) {
      const words = p.at?.length ? p.at.map((i) => r.words[i]).join(' ') : p.name;
      if (p.hypothesis) {
        if (p.needed) cards.push({ label: `${p.atClaimSizes ? 'At the claim\'s sizes, the reading needs' : 'The theorem needs'} "${words}": without it, this is a counterexample`, scene: p.scene });
        else if (p.unsettled) cards.push({ label: `Without "${words}": not settled ${boundStr(p.bound)}`, none: true, neutral: true });
        else cards.push({ label: `"${words}" is not needed ${boundStr(p.bound)}: the other conditions already give the conclusion`, none: true, certified: p.certified, neutral: true });
      } else if (p.unaskable) cards.push({ label: `"${words}": cannot be asked about here (${p.whyUnaskable})`, none: true, neutral: true });
      else if (p.unsettled) cards.push({ label: `"${words}": not settled ${boundStr(p.bound)} (${p.whyUnsettled || 'the search was cut short'}; nothing is concluded)`, none: true, neutral: true });
      else if (p.idle) cards.push({ label: `"${words}" is idle: no scene needs it ${boundStr(p.bound)}`, none: true, idle: true });
      else cards.push({ label: `Without "${words}", the sentence would ${p.readingSays ? 'rule out' : 'allow'} this scene (it says ${p.readingSays ? 'yes' : 'no'} here)`, scene: p.scene, pair: p.pair });
    }
  }
  for (const c of cards) {
    const judged = c.scene && (S.claim.verdicts || []).filter((v) => sceneId(v.scene) === sceneId(c.scene));
    const card = el('div', { class: `scene-card glass ${S.scene === c ? 'sel' : ''} ${c.conflict ? 'conflict' : ''}`, onclick: () => { if (c.scene) { S.scene = c; S.tab = 'Scene'; renderTabs(); renderPanel(); } } },
      el('div', { class: 'lbl' }, c.label),
      c.scene ? drawScene(c.scene, r.vocab, { small: true }) : el('div', { class: c.idle ? 'err' : c.neutral ? 'alt' : 'ok', style: 'font-size:12px' }, c.none ? (c.certified ? 'Certified by the independent proof checker.' : 'Within the search bound.') : ''),
      c.scene ? el('div', { class: 'ans' }, ...Object.entries(c.scene.answers || {}).map(([k, v]) => el('span', { class: v ? 'y' : 'n' }, `${k}:${v ? 'yes' : 'no'} `))) : null,
      judged && judged.length ? el('div', { class: 'judged' }, judged.map((v) => `${v.by}: ${v.answer}`).join(' · ')) : null);
    box.append(card);
  }
}

// ---------- the trail slider (a side view; the default view always shows the current state) ----------
function renderTrailBar() {
  const s = $('#trail-slider'); const steps = S.report.trail;
  s.max = steps.length; s.value = S.step === null ? steps.length : S.step;
  s.oninput = () => { const k = Number(s.value); S.step = k === steps.length ? null : k; applyStep(); };
  applyStep(false);
}
function applyStep(redraw = true) {
  const steps = S.report.trail; const k = S.step;
  const box = $('#trail-step');
  if (k === null) { box.textContent = `${steps.length} steps. Drag to replay how this formalisation was made.`; S.highlight = new Set(); }
  else {
    const st = steps[k];
    S.highlight = new Set(st.refs?.words || []);
    box.replaceChildren(el('span', { class: `mark ${st.mark}` }, st.mark), el('b', {}, `${k + 1}. ${st.title}`), ' ', st.why || '');
  }
  if (redraw) { renderSpine(); if (S.tab === 'History') renderPanel(); }
}

// ---------- panels, one per job ----------
const TABS = ['Properties', 'Versions', 'History', 'Anchors', 'Checks', 'Scene', 'Context', 'Lean'];
function renderTabs() {
  const nav = $('#tabs'); nav.replaceChildren(...TABS.map((t) => el('button', { class: t === S.tab ? 'on' : '', onclick: () => { S.tab = t; renderTabs(); renderPanel(); } }, t)));
}
function renderPanel() {
  const p = $('#panel'); p.replaceChildren();
  const r = S.report; const reading = r.readings.find((x) => x.id === S.reading);
  const H = (t) => el('h4', {}, t);
  if (S.tab === 'Properties') {
    if (reading) {
      p.append(H(`Reading ${reading.id}`), el('div', { class: 'kv' },
        el('div', {}, 'Formula'), el('code', {}, reading.formula),
        el('div', {}, 'Threads'), el('code', {}, reading.anchored),
        el('div', {}, 'Meaning'), el('div', {}, reading.gloss || '—'),
        el('div', {}, 'Route'), el('div', {}, reading.route),
        el('div', {}, 'View'), el('div', {}, reading.view)));
      for (const fl of reading.flags || []) p.append(el('div', { class: `box ${fl.kind === 'always' ? '' : 'err'}` }, el('b', {}, fl.kind === 'trivial' ? 'Only one-element worlds: ' : fl.kind === 'vacuous' ? 'Vacuous: ' : fl.kind === 'noFiniteWorld' ? 'No world found: ' : fl.kind === 'inconsistent' ? 'Inconsistent: ' : 'Always true: '), fl.text, fl.certified ? ' (certified)' : ''));
      if (reading.conflict) p.append(el('div', { class: 'box err' }, el('b', {}, 'Conflict: '), `these rules cannot all hold ${boundStr(reading.conflict.bound)}${reading.conflict.certified ? ' (certified)' : ''}; see the collision scenes.`));
    }
    p.append(H('Concepts'));
    const colours = sortColours(r.vocab);
    for (const s of r.vocab.sorts) p.append(el('div', { class: 'box' }, el('span', { class: 'sortkey' }, el('i', { style: `background:${colours[s.name]}` }), el('b', {}, s.name)), s.gloss || '', s.ordered ? ' · ordered' : '', s.size ? ` · size ${s.size.join('–')}` : ''));
    for (const c of r.vocab.constants) p.append(el('div', { class: 'box' }, el('b', {}, c.name), ` : ${c.sort} `, c.gloss || ''));
    for (const f of r.vocab.functions) p.append(el('div', { class: 'box' }, el('b', {}, f.name), ` : ${f.args.join(' × ')} → ${f.result} `, f.say ? el('code', {}, f.say) : ''));
    for (const q of r.vocab.predicates) p.append(el('div', { class: 'box' }, el('b', {}, q.name), ` (${(q.args || []).join(', ')}) `, q.say ? el('code', {}, q.say) : '', el('div', { class: 'alt' }, q.def ? `defined: ${q.def.body}` : 'opaque: declared and used, not defined (unfold when a question needs it)')));
    p.append(H('Why not mine?'), mineBox(reading));
  } else if (S.tab === 'Versions') {
    p.append(H('Encodings of the reading (same meaning, different target)'));
    if (reading) {
      p.append(el('div', { class: 'box' }, el('div', { class: 'alt' }, 'Core language (the engine runs this)'), el('code', {}, reading.anchored)));
      const lean = S.lean ? leanBlockFor(reading.id) : null;
      p.append(el('div', { class: 'box' }, el('div', { class: 'alt' }, 'Lean 4, core'), lean ? el('pre', { class: 'lean' }, lean) : el('button', { onclick: loadLean }, 'Export to Lean')));
      p.append(el('div', { class: 'box alt' }, 'Lean with Mathlib: not built. Exports use core Lean 4 only.'));
    }
  } else if (S.tab === 'History') {
    p.append(H('Every step, and why'));
    r.trail.forEach((st, k) => {
      p.append(el('div', { class: `step ${S.step === k ? 'on' : ''}`, onclick: () => { S.step = k; $('#trail-slider').value = k; applyStep(); } },
        el('div', { class: 't' }, el('span', { class: `mark ${st.mark}` }, st.mark), st.title, st.flagged ? el('span', { class: 'flag' }, '  ⚑ contradicts a checked fact') : ''),
        st.why ? el('div', { class: 'w' }, st.why) : null,
        ...(st.alternatives || []).map((a) => el('div', { class: 'alt' }, el('b', {}, 'Not chosen: '), a.option, ' — ', a.whyNot)),
        ...(st.checks || []).map((c) => el('div', { class: `alt ${c.ok ? 'ok' : 'err'}` }, `${c.ok ? '✓' : '✗'} ${c.claim.type}: ${c.why}`))));
    });
  } else if (S.tab === 'Anchors') {
    if (!reading) return;
    p.append(H(`Threads of reading ${reading.id}`));
    const map = new Map();
    for (const m of reading.anchored.matchAll(/([A-Za-z_][\w']*|[~&|]|<->|->|<=|=|<)(@[\d+\-]+)/g)) for (const part of m[2].slice(1).split('+')) { const [a, b] = part.split('-').map(Number); for (let w = a; w <= (b ?? a); w++) { if (!map.has(w)) map.set(w, []); map.get(w).push(m[1]); } }
    r.words.forEach((w, i) => p.append(el('div', { class: 'kv' }, el('div', {}, `${i} ${w}`), el('div', {}, map.has(i) ? map.get(i).join(', ') : (reading.coverage.gaps.includes(i) ? el('span', { class: 'err' }, 'no thread: not formalised') : el('span', { class: 'alt' }, 'stop-list word, no thread'))))));
    if (reading.coverage.added.length) p.append(H('Added pieces (no word)'), ...reading.coverage.added.map((a) => el('div', { class: 'box' }, a.name)));
  } else if (S.tab === 'Checks') {
    p.append(H('Compiler'), r.errors.length ? el('div', {}, ...r.errors.map((e) => el('div', { class: 'err' }, `${e.where}: ${e.text}`))) : el('div', { class: 'ok' }, 'Everything compiles.'));
    p.append(H('Worlds'));
    for (const x of r.readings) {
      const cert = (c) => c ? el('div', { class: 'alt' }, `${c.searched} size${c.searched === 1 ? '' : 's'} searched, ${c.checked} refutation${c.checked === 1 ? '' : 's'} checked by the independent DRUP checker${c.overBudget ? `, ${c.overBudget} too large to search` : ''}; ${c.clauses.toLocaleString()} clauses in all${c.largest ? `, the largest ${c.largest.vars.toLocaleString()} variables and ${c.largest.clauses.toLocaleString()} clauses (${Object.entries(c.largest.sizes).map(([k, v]) => `${v} ${k}`).join(', ')})` : ''}.`) : null;
      const line = (lbl, s) => el('div', {}, `${lbl}: `, s.open ? el('span', { class: 'alt' }, `not settled ${boundStr(s.bound)}: ${s.why}`) : s.beyondBound ? el('span', { class: 'err' }, `never up to the bound, but found at ${Object.entries(s.sizes || {}).map(([k, v]) => `${v} ${k}`).join(', ')}: the "never" was an artefact of the cut-off`) : s.none ? el('span', {}, `none ${boundStr(s.bound)} `, s.certified ? el('span', { class: 'ok' }, '(certified by the independent proof checker)') : s.certificate ? '(not certified)' : '(not certified: every scene of the known-facts view up to the bound was enumerated; no refutation is written)', cert(s.certificate)) : el('span', { class: 'ok' }, `found (${Object.entries(s.sizes || {}).map(([k, v]) => `${v} ${k}`).join(', ')}), re-checked by direct evaluation`));
      p.append(el('div', { class: 'box' }, el('b', {}, `Reading ${x.id}`), line('holds', x.holds), line('fails', x.fails)));
    }
    p.append(H('Routes considered'), el('div', {}, ...r.routesRanked.map((x) => el('div', { class: 'alt' }, `${x.cued ? '●' : '○'} ${x.name}${(S.claim.routes?.skipped || []).find((s) => s.route === x.id) ? ' — skipped: ' + S.claim.routes.skipped.find((s) => s.route === x.id).why : ''}`))));
    p.append(H('Trusted base'), el('div', { class: 'alt' }, 'Checked: every world found (direct evaluation). Certified by the independent DRUP checker: a reading never true or never false up to the bound, two options the same up to the bound, a hypothesis not needed. Proved: a reading inconsistent at every size, only when its shape (no "some" inside an "every", no functions) lets any world be cut down to a computed size and every size from 1 up to it was searched, each "none" certified. Trusted, cross-checked by a naive evaluator in the tests: grounding, the Tseitin step, the counting encoding. Not certified: idle pieces, the cut-off re-check, context and conflict searches, and every search in the known-facts view (an enumeration; when it is cut short it says "not settled"), minimality on the default route, and the choice of the best split.'), el('div', { class: 'alt' }, `Lean: ${leanSays('the Lean export of this room')}.`));
  } else if (S.tab === 'Scene') {
    const c = S.scene;
    if (!c) { p.append(el('div', { class: 'alt' }, 'Click a scene below the spine.')); return; }
    p.append(H(c.label), sceneBlock(c.scene), el('div', { class: 'ans', style: 'margin:8px 0' }, ...Object.entries(c.scene.answers || {}).map(([k, v]) => el('div', {}, `Reading ${k}: ${v ? 'yes, it can be true here' : 'no'}`))), answerButtons(c.scene));
    if (c.pair) p.append(H('Minimal pair: one fact changed, the answer flips'), sceneBlock(c.pair.scene, { changes: c.pair.changes }), el('div', { class: 'alt' }, c.pair.changes.map((ch) => `${ch.name}(${(ch.args || []).join(',')}) → ${ch.to}`).join(', ')));
  } else if (S.tab === 'Context') {
    p.append(H('Context items'));
    for (const c of r.context) p.append(el('div', { class: 'box' }, el('b', {}, `${c.id} `), el('span', { class: 'alt' }, `${c.slot || ''} · ${c.status}`), el('div', {}, c.text), c.formula ? el('code', {}, c.formula) : null,
      el('div', { class: c.loadBearing ? 'ok' : 'alt' }, c.loadBearing === undefined ? '' : c.loadBearing === null ? 'Not settled: a search was cut short, so whether dropping it changes anything is open.' : c.loadBearing ? `Load-bearing: ${c.changes.join('; ')}` : 'Not load-bearing: dropping it changes nothing the room shows.'),
      c.why ? el('div', { class: 'alt' }, c.why) : null, c.scene ? drawScene(c.scene, r.vocab, { small: true }) : null));
  } else if (S.tab === 'Lean') {
    if (!S.lean) { p.append(el('button', { class: 'primary', onclick: loadLean }, 'Export to Lean 4')); return; }
    p.append(el('div', { class: 'alt' }, `${leanSays('This export')}. Click a line to light its words.`), leanPre(S.lean),
      el('button', { onclick: () => download(`${S.claim.id}.lean`, S.lean) }, 'Download .lean'));
    if (S.proofsText) p.append(H('Proofs (a separate file that imports this export)'), el('div', { class: 'alt' }, (S.claim.proofs || []).filter((x) => x.lean).map((x) => `${x.title || 'untitled'}: ${proofChip(chipArgs(x))}`).join(' · ')), leanPre(S.proofsText),
      el('button', { onclick: () => download(`${S.claim.id}-proofs.lean`, S.proofsText) }, 'Download proofs .lean'));
  }
}

function mineBox(reading) {
  const ta = el('textarea', { rows: 3, placeholder: 'Type your own formula, e.g. exists y:Book. forall x:Student. read(x, y)' });
  const out = el('div');
  return el('div', {}, el('div', { class: 'alt' }, `The machine answers with a scene that tells your formula from reading ${reading?.id}, or says they are the same within the bound. Logged as a checked step.`), ta,
    el('button', { onclick: async () => {
      const res = await ask({ cmd: 'try', claim: S.claim, formula: ta.value, against: reading.id });
      out.replaceChildren();
      if (res.errors) { out.append(...res.errors.map((e) => el('div', { class: 'err' }, typeof e === 'string' ? e : e.text))); return; }
      if (res.same) out.append(el('div', { class: 'ok' }, `Same as reading ${reading.id} ${boundStr(res.bound)}${res.certified ? ' (certified)' : ''}.`));
      else out.append(el('div', {}, `Your formula says ${res.altSays ? 'yes' : 'no'} here; reading ${reading.id} says ${res.altSays ? 'no' : 'yes'}.`), sceneBlock(res.scene));
      S.report.trail.push({ id: `u${Date.now()}`, by: $('#judge').value, mark: 'checked', kind: 'challenge', title: `Why not "${res.formula || ta.value}"?`, why: res.same ? `Same as reading ${reading.id} ${boundStr(res.bound)}.` : `Told apart from reading ${reading.id} by a scene.` });
    } }, 'Compare'), out);
}

// Ask CI's record whether this exact export was checked by Lean (see core/leanstatus.js).
let leanStatusFile;
async function checkLeanStatus() {
  const claim = S.claim;
  try {
    if (leanStatusFile === undefined) leanStatusFile = await fetch('lean-status.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    const text = S.lean || (await ask({ cmd: 'lean', claim })).text;
    if (S.claim !== claim) return;
    S.lean = text;
    const { leanHit, proofsText, proofsHit } = await leanLookups(leanStatusFile, claim, text);
    S.compiled = compileClaim(claim);
    S.proofsText = proofsText; S.proofsHit = proofsHit; S.leanHit = leanHit;
  } catch { S.leanHit = null; S.proofsHit = null; }
  renderSummary(); if (['Checks', 'Lean'].includes(S.tab)) renderPanel();
}
// What the proof chip and the Lean tab say about a proof: core/proofchip.js, from CI's record.
const chipArgs = (proof) => ({ proof, proofsHit: S.proofsHit, compiled: S.compiled || compileClaim(S.claim), contextImpossible: (S.report?.trail || []).some((t) => t.kind === 'context' && /has no world/.test(t.title)) });
const leanSays = (what) => (S.leanHit === undefined ? `comparing ${what} with what CI has checked…` : leanNote(S.leanHit, what));

async function loadLean() {
  $('#busy').hidden = false;
  try { S.lean = (await ask({ cmd: 'lean', claim: S.claim })).text; } finally { $('#busy').hidden = true; }
  renderPanel();
}
function leanBlockFor(id) {
  const lines = S.lean.split('\n'); const start = lines.findIndex((l) => l.startsWith(`/-- Reading ${id}`));
  if (start < 0) return null;
  let end = start; while (end < lines.length && lines[end].trim() !== '') end++;
  return lines.slice(start, end).join('\n');
}
function leanPre(text) {
  const pre = el('pre', { class: 'lean' });
  for (const line of text.split('\n')) {
    const [code, comment] = line.split(/  -- /);
    const span = el('span', { class: 'ln', onclick: () => {
      const quoted = [...(comment || '').matchAll(/"([^"]+)"/g)].map((m) => m[1]).join(' ').split(' ');
      S.highlight = new Set(S.report.words.map((w, i) => (quoted.includes(w) ? i : -1)).filter((i) => i >= 0));
      const steps = [...(line.matchAll(/\b(t\d+|m\d+)\b/g))].map((m) => m[1]);
      renderSpine();
      if (steps.length) $('#trail-step').textContent = `This line comes from steps ${steps.join(', ')}.`;
    } }, code, comment ? el('span', { class: 'c' }, '  -- ' + comment) : '');
    pre.append(span);
  }
  return pre;
}
function download(name, text) { const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: name }); document.body.append(a); a.click(); a.remove(); }

// ---------- start ----------
$('#home-btn').onclick = showHome;
$('#version').textContent = `v${VERSION}`;
$('#version').onclick = () => alertBox();
$('#judge').value = store.get('judge', 'You');
$('#judge').onchange = () => store.set('judge', $('#judge').value);
function alertBox() { $('#trail-step').textContent = `Formalising machine v${VERSION}: first prototype.`; }

(async () => {
  try { S.claims = [...(await loadExamples()), ...store.get('claims', [])]; }
  catch (err) { document.body.append(el('p', { class: 'err' }, `Could not load the examples: ${err.message}`)); return; }
  const id = location.hash.slice(1);
  if (id && S.claims.some((c) => c.id === id)) openClaim(id); else showHome();
})();
