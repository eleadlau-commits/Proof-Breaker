// Drawing a world: things as dots in one row per sort (each sort its own colour), properties as small
// labels on the dots, relations as arrows. The simplest marks that carry the facts; everything else
// stays in the words under the picture.

const NS = 'http://www.w3.org/2000/svg';
const S = (tag, attrs = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
const PALETTE = ['var(--s0)', 'var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)'];
let uid = 0;

export function sortColours(vocab) {
  const out = {};
  vocab.sorts.forEach((s, i) => { out[s.name] = PALETTE[i % PALETTE.length]; });
  return out;
}

const keyOf = (t) => t.join(',');

export function drawWorld(world, vocab, description, { small = false, changes = null, ask = null } = {}) {
  const names = description?.names || {};
  const colours = sortColours(vocab);
  const gapX = small ? 44 : 62, rowH = small ? 50 : 64, r = small ? 9 : 12;
  const sorts = vocab.sorts.filter((s) => (world.sizes[s.name] ?? 0) > 0);
  const maxN = Math.max(1, ...sorts.map((s) => world.sizes[s.name]));
  const props = vocab.predicates.filter((p) => !p.def && (p.args || []).length === 1);
  const rels = vocab.predicates.filter((p) => !p.def && (p.args || []).length === 2);
  const zero = vocab.predicates.filter((p) => !p.def && (p.args || []).length === 0);
  const width = 40 + maxN * gapX + 30;
  const top = (zero.length ? 26 : 12) + (sorts.length > 1 ? 14 + 11 * props.filter((p) => p.args[0] === sorts[0].name).length : 0);
  const height = top + sorts.length * rowH + 8;
  const svg = S('svg', { class: 'world', width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': description?.text || 'a world' });
  const mid = `arr${++uid}`;
  const defs = S('defs'); const m = S('marker', { id: mid, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto-start-reverse' });
  m.append(S('path', { d: 'M0 0 L10 5 L0 10 z', fill: '#555c66' })); defs.append(m); svg.append(defs);
  const changed = new Set((changes || []).filter((c) => c.kind === 'pred').map((c) => `${c.name}:${keyOf(c.args)}`));
  const pos = {};
  sorts.forEach((s, row) => {
    pos[s.name] = [];
    for (let e = 0; e < world.sizes[s.name]; e++) pos[s.name].push({ x: 30 + e * gapX + (s.ordered ? 0 : 0), y: top + row * rowH + rowH / 2 - 4 });
    if (s.ordered && world.sizes[s.name] > 1) svg.append(S('line', { x1: pos[s.name][0].x, y1: pos[s.name][0].y, x2: pos[s.name].at(-1).x, y2: pos[s.name][0].y, stroke: '#c4c9cf', 'stroke-width': 1 }));
  });
  // 0-ary facts as words along the top.
  let zx = 8;
  for (const p of zero) {
    const on = (world.preds[p.name] || []).includes('');
    const t = S('text', { x: zx, y: 14, class: 'tagtext', 'font-weight': on ? 700 : 400, opacity: on ? 1 : 0.4 });
    t.textContent = `${on ? '' : 'not '}${p.say || p.name}`; svg.append(t); zx += t.textContent.length * 6 + 14;
  }
  // Relations as arrows.
  for (const p of rels) {
    const [A, B] = p.args;
    for (const k of world.preds[p.name] || []) {
      const [a, b] = k.split(',').map(Number);
      const pa = pos[A]?.[a], pb = pos[B]?.[b]; if (!pa || !pb) continue;
      const cls = `rel ${changed.has(`${p.name}:${k}`) ? 'changed' : ''}`;
      let d;
      if (A === B) d = a === b ? `M${pa.x - 6} ${pa.y - r} C ${pa.x - 20} ${pa.y - r - 26}, ${pa.x + 20} ${pa.y - r - 26}, ${pa.x + 6} ${pa.y - r}` : `M${pa.x} ${pa.y - r} Q ${(pa.x + pb.x) / 2} ${pa.y - r - 22 - Math.abs(a - b) * 6} ${pb.x} ${pb.y - r}`;
      else { const dy = pb.y - pa.y, dx = pb.x - pa.x, len = Math.hypot(dx, dy) || 1; d = `M${pa.x + (dx / len) * r} ${pa.y + (dy / len) * r} L${pb.x - (dx / len) * (r + 2)} ${pb.y - (dy / len) * (r + 2)}`; }
      const path = S('path', { class: cls, d }); path.style.markerEnd = `url(#${mid})`; svg.append(path);
      if (!small && rels.length > 1) { const t = S('text', { class: 'tagtext', x: (pa.x + pb.x) / 2 + 4, y: (pa.y + pb.y) / 2 - 4 }); t.textContent = p.name; svg.append(t); }
    }
  }
  // One-place functions as dashed arrows from each thing to its value (a height, a truth value).
  for (const f of vocab.functions) {
    if ((f.args || []).length !== 1) continue;
    for (const [k, r2] of Object.entries(world.funcs[f.name] || {})) {
      const pa = pos[f.args[0]]?.[Number(k)], pb = pos[f.result]?.[r2]; if (!pa || !pb) continue;
      const dy = pb.y - pa.y, dx = pb.x - pa.x, len = Math.hypot(dx, dy) || 1;
      const path = S('path', { class: 'rel', 'stroke-dasharray': '4 3', d: `M${pa.x + (dx / len) * r} ${pa.y + (dy / len) * r} L${pb.x - (dx / len) * (r + 2)} ${pb.y - (dy / len) * (r + 2)}` });
      path.style.markerEnd = `url(#${mid})`; svg.append(path);
    }
  }
  // Things.
  sorts.forEach((s, row) => pos[s.name].forEach((pp, e) => {
    svg.append(S('circle', { class: 'thing', cx: pp.x, cy: pp.y, r, fill: colours[s.name] }));
    // Names sit on the side away from the arrows: above the first row, below the others.
    const above = row === 0 && sorts.length > 1;
    const t = S('text', { x: pp.x, y: above ? pp.y - r - 4 : pp.y + r + 12, 'text-anchor': 'middle' }); t.textContent = names[s.name]?.[e] ?? `${s.name[0].toLowerCase()}${e + 1}`; svg.append(t);
    const on = props.filter((p) => p.args[0] === s.name && (world.preds[p.name] || []).includes(String(e)));
    on.forEach((p, i) => {
      const ch = changed.has(`${p.name}:${e}`);
      const tt = S('text', { class: 'tagtext', x: pp.x, y: above ? pp.y - r - 16 - i * 11 : pp.y - r - 4 - i * 11, 'text-anchor': 'middle', fill: ch ? 'var(--added)' : undefined, 'font-weight': ch ? 700 : 400 });
      tt.textContent = shortSay(p); svg.append(tt);
    });
  }));
  // A known-facts question: ring the thing the conclusion is about and write the asked property in
  // the accent colour with a question mark.
  if (ask) {
    const p = vocab.predicates.find((x) => x.name === ask.pred) || ask.p;
    const sort = p?.args?.[0];
    const pp = sort && pos[sort]?.[ask.args[0]];
    if (pp) {
      svg.append(S('circle', { cx: pp.x, cy: pp.y, r: r + 5, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }));
      const t = S('text', { class: 'tagtext', x: pp.x, y: pp.y + r + 24, 'text-anchor': 'middle', fill: 'var(--accent)', 'font-weight': 700 });
      t.textContent = `${ask.value === false ? 'not ' : ''}${shortSay(p)}?`; svg.append(t);
    }
  }
  return svg;
}

// A known-facts scene: only the known predicates are drawn; the conclusion is the ringed question.
export function drawFacts(scene, vocab, opts = {}) {
  const known = new Set(scene.fixed || []);
  const v = { ...vocab, predicates: vocab.predicates.filter((p) => known.has(p.name)) };
  const preds = {};
  for (const [k, xs] of Object.entries(scene.facts || {})) preds[k] = [...xs].map(String);
  const p = vocab.predicates.find((x) => x.name === scene.conclusion.pred);
  const svg = drawWorld({ sizes: scene.sizes, consts: {}, funcs: {}, preds }, v, scene.description, { ...opts, ask: { ...scene.conclusion, p } });
  const h = Number(svg.getAttribute('height')) + 16;
  svg.setAttribute('height', h); svg.setAttribute('viewBox', `0 0 ${svg.getAttribute('width')} ${h}`);
  return svg;
}

export function drawScene(scene, vocab, opts = {}) {
  if (scene?.kind === 'facts') return drawFacts(scene, vocab, opts);
  if (scene?.world && vocab.sorts.some((s) => s.role === 'outcomes' || s.role === 'versions')) return drawOutcomes(scene.world, vocab, scene.description, opts);
  if (scene?.world) return drawWorld(scene.world, vocab, scene.description, opts);
  return null;
}

// The outcomes view: one row per possible outcome, best first (ranked by how many outcomes the rule
// prefers to it); a day axis if there is an ordered sort, with marked days (such as "the 1st"); each
// fact about an outcome placed on its day; and, on the right, which outcomes it is preferred to.
export function drawOutcomes(world, vocab, description, { small = false } = {}) {
  const names = description?.names || {};
  const O = vocab.sorts.find((s) => s.role === 'outcomes' || s.role === 'versions');
  const rowWord = O.role === 'versions' ? '' : 'Outcome ';
  const rankP = O.rank;
  const T = vocab.sorts.find((s) => s.ordered);
  const nO = world.sizes[O.name] || 0, nT = T ? world.sizes[T.name] || 0 : 0;
  const pref = new Set((world.preds[rankP] instanceof Set ? [...world.preds[rankP]] : world.preds[rankP] || []));
  const above = (v) => [...Array(nO).keys()].filter((u) => pref.has(`${u},${v}`)).length;
  const order = [...Array(nO).keys()].sort((a, b) => above(a) - above(b) || a - b);
  const colW = small ? 46 : 110, rowH = small ? 26 : 46, left = small ? 64 : 92, right = small ? 70 : 150;
  // Facts that do not involve an outcome (such as "Rex is a pet") are listed under the rows.
  const fixedFacts = [];
  for (const p of vocab.predicates) {
    if (p.def || p.hidden || !(p.args || []).length || p.args.includes(O.name)) continue;
    const set = world.preds[p.name] instanceof Set ? [...world.preds[p.name]] : world.preds[p.name] || [];
    for (const k of set) { const t = k.split(',').map(Number); fixedFacts.push(fillIn(p.say || `${p.name}({0})`, t.map((e, j) => names[p.args[j]]?.[e] ?? e))); }
  }
  const width = left + Math.max(1, nT) * colW + right, height = 30 + nO * rowH + 6 + (fixedFacts.length && !small ? 18 : 0);
  const svg = S('svg', { class: 'world outcomes', width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': description?.text || 'outcomes' });
  const colX = (d) => left + d * colW + colW / 2;
  // Marked days: values of functions into the time sort that carry a "mark".
  const marks = {};
  for (const f of vocab.functions) if (T && f.result === T.name && f.mark) for (const r of Object.values(world.funcs[f.name] || {})) marks[r] = f.mark;
  for (let d = 0; d < nT; d++) {
    const t = S('text', { x: colX(d), y: 14, 'text-anchor': 'middle', class: 'tagtext' }); t.textContent = names[T.name]?.[d] ?? `${d + 1}`; svg.append(t);
    if (marks[d]) { const m = S('text', { x: colX(d), y: 26, 'text-anchor': 'middle', class: 'tagtext', fill: 'var(--accent)', 'font-weight': 700 }); m.textContent = marks[d]; svg.append(m);
      svg.append(S('line', { x1: colX(d), y1: 30, x2: colX(d), y2: height - 4, stroke: 'var(--accent)', 'stroke-dasharray': '3 3', 'stroke-width': 1 })); }
  }
  order.forEach((o, i) => {
    const y = 30 + i * rowH + rowH / 2;
    svg.append(S('line', { x1: left, y1: y, x2: left + Math.max(1, nT) * colW, y2: y, stroke: '#d5d9de', 'stroke-width': 1 }));
    // One-place facts about an outcome (such as "allowed") go with its name.
    const status = vocab.predicates.filter((p) => !p.def && !p.hidden && (p.args || []).length === 1 && p.args[0] === O.name);
    const on = status.filter((p) => (world.preds[p.name] instanceof Set ? world.preds[p.name].has(String(o)) : (world.preds[p.name] || []).includes(String(o))));
    const lab = S('text', { x: 8, y: y + 4, 'font-weight': (rankP ? above(o) === 0 : on.length > 0) ? 700 : 400 }); lab.textContent = `${small ? '' : rowWord}${names[O.name]?.[o] ?? o + 1}`; svg.append(lab);
    if (status.length) { const st = S('text', { x: 8, y: y + 16, class: 'tagtext', fill: O.role === 'versions' ? 'var(--ink-2)' : on.length ? 'var(--good)' : 'var(--bad)' }); const nm = names[O.name]?.[o] ?? o + 1; st.textContent = status.map((p) => (on.includes(p) ? fillIn(p.short || 'is ' + p.name, [nm]) : fillIn(p.shortNot || 'not ' + p.name, [nm]))).join(', '); svg.append(st); }
    let placed = 0;
    for (const p of vocab.predicates) {
      if (p.def || p.hidden || p.name === rankP || (p.args || [])[0] !== O.name || p.args.length === 1) continue;
      const ti = T ? p.args.indexOf(T.name) : -1;
      const set = world.preds[p.name] instanceof Set ? [...world.preds[p.name]] : world.preds[p.name] || [];
      for (const k of set) {
        const t = k.split(',').map(Number); if (t[0] !== o) continue;
        const x = ti >= 0 ? colX(t[ti]) : left + 20 + placed * 60;
        svg.append(S('circle', { cx: x, cy: y, r: small ? 5 : 7, fill: 'var(--s0)' }));
        const args = t.map((e, j) => names[p.args[j]]?.[e] ?? e);
        const dot = svg.lastChild; const tip = S('title'); tip.textContent = p.sayIn ? fillIn(p.sayIn, args) : shortSay(p); dot.append(tip);
        if (!small) { const same = set.filter((k2) => { const t2 = k2.split(',').map(Number); return t2[0] === o && (ti < 0 || t2[ti] === t[ti]); }).indexOf(k);
          const tt = S('text', { x, y: y - 9 - same * 10, class: 'tagtext', 'text-anchor': 'middle' }); tt.textContent = p.short ? fillIn(p.short, args) : shortSay(p); svg.append(tt); }
        placed++;
      }
    }
    if (!placed && !small && !status.length) { const n = S('text', { x: left + 6, y: y + 4, class: 'tagtext', opacity: 0.6 }); n.textContent = 'nothing happens'; svg.append(n); }
    if (!rankP) return;
    const worse = [...Array(nO).keys()].filter((v) => pref.has(`${o},${v}`)).map((v) => names[O.name]?.[v] ?? v + 1);
    const r = S('text', { x: left + Math.max(1, nT) * colW + 8, y: y + 4, class: 'tagtext' }); r.textContent = worse.length ? `${O.role === 'versions' ? 'closer than' : 'preferred to'} ${worse.join(', ')}` : (small ? '' : (O.role === 'versions' ? '' : 'preferred to none')); svg.append(r);
  });
  if (fixedFacts.length && !small) { const t = S('text', { x: 8, y: height - 6, class: 'tagtext' }); t.textContent = fixedFacts.map((x) => x.charAt(0).toUpperCase() + x.slice(1)).join('. ') + '.'; svg.append(t); }
  return svg;
}

const fillIn = (tpl, args) => tpl.replace(/\{(\d+)\}/g, (_, i) => args[Number(i)] ?? '?');

function shortSay(p) {
  if (p.short && !/\{[1-9]/.test(p.short)) return p.short.replace(/\{0\}\s*/, '').trim();
  if (!p.say) return p.name;
  return p.say.replace(/\{0\}\s*/, '').replace(/\s*\{\d+\}/g, '').trim() || p.name;
}
