// What Lean has actually checked. Every sentence the app says about Lean comes from here.
//
// CI exports every example and eval claim, runs `lean` on each file, and records the result with the
// SHA-256 of the exact exported text (`lean-status.json`). The app exports the claim it is showing,
// hashes that text, and looks the hash up. A match means: this very file was checked by Lean's kernel in
// that CI run. No match (the claim was edited, CI has not run on this version, or a judged scene is new:
// judged scenes are exported as worlds) means: not yet checked. So no claim about Lean is made from the code alone.

export async function sha256(text) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// status: { toolchain, commit, run, files: { [name]: { sha256, ok, theorems: [...] } } }
export function lookup(status, hash) {
  if (!status || !status.files) return null;
  for (const [name, f] of Object.entries(status.files)) if (f.sha256 === hash) return { name, ...f, toolchain: status.toolchain, commit: status.commit, run: status.run };
  return null;
}

// The only Lean wording the app uses.
export function leanNote(hit, what = 'this export') {
  if (!hit) return `${what} has not been checked by Lean yet (it differs from every file CI has checked)`;
  if (!hit.ok && hit.rejected) return `${what} is not counted as checked: Lean ran it in CI run ${hit.run}, but ${hit.rejected}`;
  if (!hit.ok) return `Lean rejected ${what} in CI run ${hit.run} (${hit.toolchain})`;
  return `${what} was checked by Lean's kernel (${hit.toolchain}) in CI run ${hit.run}, commit ${String(hit.commit).slice(0, 7)}`;
}

// A proof's note. `hit` is the proofs file's entry (from proofsLookup, so it was checked against this very
// export); `reading` is the reading's Lean name. A proof counts for the reading only when the checker
// found a theorem whose type is exactly goal_<reading>, the reading's own statement.
export function proofNote(hit, reading) {
  if (!hit) return 'proof written, not yet checked by Lean';
  if (!hit.ok && hit.rejected) return `proof written, not counted as checked (${hit.rejected})`;
  if (!hit.ok) return 'proof written, rejected by Lean';
  if (!reading) return 'proof checked by Lean, for its own statement (it is not meant for a reading)';
  const p = (hit.proves || []).find((x) => x.reading === reading);
  if (p) return `proof checked by Lean's kernel: ${p.theorem} has type goal_${reading}, so reading ${reading} holds in every world that meets the context`;
  return `proof checked by Lean, but only for its own statement: no theorem in it has type goal_${reading}, so it says nothing about reading ${reading}`;
}

// The proofs file's entry, only if CI checked that exact text against this exact export.
export async function proofsLookup(status, exportHit, text) {
  if (!exportHit || !text) return null;
  const h = lookup(status, await sha256(text));
  return h && h.proofsFor === exportHit.name && h.exportSha === exportHit.sha256 ? h : null;
}

export function theoremsIn(text) {
  return [...text.matchAll(/^theorem\s+([^\s:]+)/gm)].map((m) => m[1]);
}

// Lean source with comments, strings and character literals blanked (newlines kept), by one recursive
// left-to-right scan, so a string cannot hide a comment opener and a comment cannot hide a string. The
// braces of an interpolated string (s!"…{code}…", m!, f!) hold code: they are scanned as code, with
// any strings, comments and braces nested inside them, and the literal parts are blanked. A quoted
// identifier «…» is one name, whatever characters it holds.
export function leanCode(text) {
  const n = text.length;
  const idChar = (c) => /[A-Za-z0-9_'!?.À-￿]/.test(c || '');
  const blank = (str) => str.replace(/[^\n]/g, ' ');
  // Scan code from i; inside interpolation braces, stop at the brace that closes them.
  const code = (i, inBraces) => {
    let out = ''; let depth = 0;
    while (i < n) {
      const c = text[i], d = text[i + 1];
      if (inBraces && c === '}' && depth === 0) return [out, i];
      if (c === '{') depth++;
      if (c === '}') depth--;
      if (c === '-' && d === '-') { const j = text.indexOf('\n', i); const e = j < 0 ? n : j; out += blank(text.slice(i, e)); i = e; continue; }
      if (c === '/' && d === '-') { let dd = 1; let j = i + 2; while (j < n && dd) { if (text[j] === '/' && text[j + 1] === '-') { dd++; j += 2; } else if (text[j] === '-' && text[j + 1] === '/') { dd--; j += 2; } else j++; } out += blank(text.slice(i, j)); i = j; continue; }
      if (c === 'r' && !idChar(text[i - 1]) && /^r#*"/.test(text.slice(i, i + 40))) { const hashes = /^r(#*)"/.exec(text.slice(i))[1]; const close = `"${hashes}`; const j = text.indexOf(close, i + 2 + hashes.length); const e = j < 0 ? n : j + close.length; out += blank(text.slice(i, e)); i = e; continue; }
      if (c === '\u00AB') { const j = text.indexOf('\u00BB', i + 1); const e = j < 0 ? n : j + 1; out += '\u00AB' + text.slice(i + 1, e).replace(/[^\n]/g, '_'); i = e; continue; } // «quoted identifier»: kept as «___, which the screen refuses
      if (c === '"') { const [o, e] = str(i, /[smf]!$/.test(text.slice(Math.max(0, i - 2), i))); out += o; i = e; continue; }
      if (c === "'" && !idChar(text[i - 1])) { const m = /^'(?:\\(?:x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|.)|[^'\\\n])'/.exec(text.slice(i, i + 12)); if (m) { out += blank(m[0]); i += m[0].length; continue; } }
      out += c; i++;
    }
    return [out, i];
  };
  // A string from its opening quote; returns [blanked text, index after the closing quote].
  const str = (i, interp) => {
    let out = ' '; let j = i + 1;
    while (j < n && text[j] !== '"') {
      if (text[j] === '\\') { out += blank(text.slice(j, j + 2)); j += 2; continue; }
      if (interp && text[j] === '{') { const [o, e] = code(j + 1, true); out += ' ' + o; j = e; if (text[j] === '}') { out += ' '; j++; } continue; }
      out += text[j] === '\n' ? '\n' : ' '; j++;
    }
    return [out + (j < n ? ' ' : ''), Math.min(n, j + 1)];
  };
  return code(0, false)[0];
}

// Ways a Lean file can pass without proving what it states, or can act while Lean runs it: a first,
// textual screen over leanCode(text). The decisive check is the kernel replay checker
// (tools/leancheck/Check.lean, read by checkReport), which loads the compiled file without running it.
// Beyond the words: «quoted» names, _root_, the Lean and System namespaces (Lean.addDecl, Lean.Name.mkStr2
// "debug" …), code-registering attributes, and any attribute but simp and reducible.
export const HATCHES = ['«', '_root_', '#guard', '#guard_msgs', 'register_simp_attr', 'declare_syntax_cat', 'unsafeBaseIO', 'unsafeIO', 'unsafeEIO', 'unsafeCast', 'Lean', 'System', 'attribute', 'init', 'builtin_init', 'command_elab', 'term_elab', 'tactic', 'simproc', 'dsimproc', 'by_elab', 'sorry', 'admit', 'axiom', 'axiomDecl', 'addDecl', 'run_cmd', 'run_tac', 'run_elab', 'run_meta', 'native_decide', '+native', 'implemented_by', 'extern', 'unsafe', 'opaque', 'elab', 'elab_rules', 'macro', 'macro_rules', 'syntax', 'initialize', 'builtin_initialize', '#eval', '#eval!', '#print', '#exit', 'IO', 'Process', 'sorryAx', 'skipKernelTC', 'debug'];
export function escapeHatches(text) {
  const code = leanCode(text);
  const hits = HATCHES.filter((w) => (w === '«' ? code.includes('«') : new RegExp(`(^|[^A-Za-z0-9_.])${w.replace(/[[@#+!]/g, '\\$&')}($|[^A-Za-z0-9_!])`, 'm').test(code)));
  const ALLOWED_ATTRS = new Set(['simp', 'reducible']);
  if ([...code.matchAll(/@\[([^\]]*)\]/g)].some((m) => m[1].split(',').some((a) => !ALLOWED_ATTRS.has(a.trim())))) hits.push('@[…] (an attribute other than simp or reducible)');
  return hits;
}

// Every theorem and named definition in a file, with its namespace, to cross-check the checker's list:
// found per command, not per line, so attributes, modifiers, indentation and several declarations on
// one line do not hide one.
export function qualifiedTheorems(text) {
  const out = []; const stack = [];
  for (const m of leanCode(text).matchAll(/(?:^|[\s;)\]])(namespace|section|end|theorem|lemma|def|abbrev)\b[ \t]*([^\s:({[\]]*)/g)) {
    const [, kw, name] = m;
    if (kw === 'namespace') stack.push({ ns: name });
    else if (kw === 'section') stack.push({ section: name });
    else if (kw === 'end') { if (stack.length) stack.pop(); }
    else if (name) out.push([...stack.filter((x) => x.ns).map((x) => x.ns), name].join('.'));
  }
  return out;
}

export const STANDARD_AXIOMS = ['propext', 'Quot.sound', 'Classical.choice'];
// The output of tools/leancheck/Check.lean for one module. The checker loads the compiled module without
// running any of its code, has Lean's kernel re-check every constant the module declares (replay), and
// prints, between two markers carrying a fresh nonce, each constant with the axioms it depends on beyond
// the standard three, then "UFM-PROVES R name" for each theorem whose type is exactly goal_R of the goal
// module, then the count. "UFM-ERROR …" means the kernel refused the module (or it was not found).
export function checkReport(text, output, nonce) {
  const err = /^UFM-ERROR ([^\n]*)/m.exec(output);
  if (err) return { ok: false, bad: [], missing: [], refused: err[1].trim().slice(0, 300), declarations: 0, proves: [] };
  const at = nonce ? output.indexOf(`UFM-AXIOM-REPORT ${nonce}`) : -1;
  const endM = nonce ? new RegExp(`UFM-AXIOM-END ${nonce} (\\d+)`).exec(output) : null;
  if (at < 0 || !endM || endM.index < at) return { ok: false, bad: [], missing: ['no complete report (marker missing)'], declarations: 0, proves: [] };
  const body = output.slice(at, endM.index);
  const answers = [...body.matchAll(/UFM-AX (\d+) \[([^\n]*)\] ([^\n]+)/g)].map((m) => ({ nBad: +m[1], bad: m[2], name: m[3].trim() }));
  const bad = answers.filter((a) => a.nBad !== 0).map((a) => `${a.name} uses ${a.bad}`);
  const missing = [];
  if (answers.length !== +endM[1]) missing.push(`${answers.length} answers read, ${endM[1]} reported`);
  if (!answers.length) missing.push('Lean listed no declarations');
  // The text parser can only add refusals: every theorem it finds must be among Lean's constants.
  const lean = new Set(answers.map((a) => a.name));
  for (const t of qualifiedTheorems(text)) if (!lean.has(t)) missing.push(`${t} (named in the file, not among Lean's constants)`);
  // A proof counts only if its theorem is clean.
  const clean = new Set(answers.filter((a) => a.nBad === 0).map((a) => a.name));
  const proves = [...body.matchAll(/UFM-PROVES (\S+) (\S+)/g)].map((m) => ({ reading: m[1], theorem: m[2] })).filter((p) => clean.has(p.theorem));
  return { ok: !bad.length && !missing.length, bad, missing, declarations: answers.length, proves };
}
