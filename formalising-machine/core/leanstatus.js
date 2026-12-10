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

export function proofNote(hit, name) {
  if (!hit) return 'proof written, not yet checked by Lean';
  if (!hit.ok && hit.rejected) return `proof written, not counted as checked (${hit.rejected})`;
  if (!hit.ok) return 'proof written, rejected by Lean';
  // Every theorem the proof text declares must be among the file's checked declarations.
  const names = [].concat(name || []);
  const has = (t) => (hit.theorems || []).some((x) => x === t || x.endsWith(`.${t}`) || t.endsWith(`.${x}`));
  return names.length && names.every(has) ? 'proof checked by Lean' : 'proof written, not yet checked by Lean';
}

export function theoremsIn(text) {
  return [...text.matchAll(/^theorem\s+([^\s:]+)/gm)].map((m) => m[1]);
}

// Lean source with comments, strings and character literals blanked (newlines kept), by one recursive
// left-to-right scan, so a string cannot hide a comment opener and a comment cannot hide a string. The
// braces of an interpolated string (s!"…{code}…", m!, f!) hold code: they are scanned as code, with
// any strings, comments and braces nested inside them, and the literal parts are blanked.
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
// textual screen over leanCode(text). The decisive check is the axiom report (axiomReport), which runs
// in a separate file that imports the compiled export.
export const HATCHES = ['sorry', 'admit', 'axiom', 'axiomDecl', 'addDecl', 'run_cmd', 'run_tac', 'run_elab', 'run_meta', 'native_decide', '+native', 'implemented_by', 'extern', 'unsafe', 'opaque', 'elab', 'elab_rules', 'macro', 'macro_rules', 'syntax', 'initialize', 'builtin_initialize', '#eval', '#eval!', '#print', '#exit', 'IO', 'Process'];
export function escapeHatches(text) {
  const code = leanCode(text);
  return HATCHES.filter((w) => new RegExp(`(^|[^A-Za-z0-9_.])${w.replace(/[[@#+!]/g, '\\$&')}($|[^A-Za-z0-9_!])`, 'm').test(code));
}

// Every theorem and named definition in a file, with its namespace, so "#print axioms" can name it:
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

// The report file CI runs after compiling the export to an .olean: it imports the export and asks
// "#print axioms" of each declaration. Nothing in the export runs while this file runs, so the export
// cannot print a fake answer or cut the report short; a marker with a fresh random nonce opens the
// report, and only output after it is read, one answer per declaration, in order.
export function withAxiomReport(text, nonce, module) {
  return `import ${module}\n#eval IO.println "UFM-AXIOM-REPORT ${nonce}"\n${qualifiedTheorems(text).map((t) => `#print axioms ${t}`).join('\n')}\n`;
}
export function nonceOf(variant) {
  const m = /#eval IO\.println "UFM-AXIOM-REPORT ([0-9a-f]{32})"/.exec(variant);
  return m ? m[1] : null;
}

// Lean's answer to those lines: each declaration must depend on nothing beyond the three standard axioms.
export const STANDARD_AXIOMS = ['propext', 'Quot.sound', 'Classical.choice'];
export function axiomReport(text, output, nonce) {
  const names = qualifiedTheorems(text);
  const at = nonce ? output.lastIndexOf(`UFM-AXIOM-REPORT ${nonce}`) : -1;
  if (at < 0) return { ok: false, bad: [], missing: names, why: 'no report marker in Lean\'s output' };
  const answers = [...output.slice(at).matchAll(/'([^'\n]+)' (?:does not depend on any axioms|depends on axioms: \[([^\]]*)\])/g)];
  const bad = []; const missing = [];
  names.forEach((t, k) => {
    const a = answers[k];
    if (!a || a[1] !== t) { missing.push(t); return; }
    const extra = (a[2] || '').split(',').map((x) => x.trim()).filter((x) => x && !STANDARD_AXIOMS.includes(x));
    if (extra.length) bad.push(`${t} uses ${extra.join(', ')}`);
  });
  if (answers.length !== names.length) missing.push(`${answers.length} answers for ${names.length} declarations`);
  return { ok: !bad.length && !missing.length, bad, missing };
}
