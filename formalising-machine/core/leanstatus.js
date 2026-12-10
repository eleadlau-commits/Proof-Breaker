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
  return hit.theorems.includes(name) ? 'proof checked by Lean' : 'proof written, not yet checked by Lean';
}

export function theoremsIn(text) {
  return [...text.matchAll(/^theorem\s+([^\s:]+)/gm)].map((m) => m[1]);
}

// Lean source with comments, strings and character literals blanked (newlines kept), by one left-to-right
// scan, so a string cannot hide a comment opener and a comment cannot hide a string. Interpolated
// strings (s!"…", m!"…", f!"…") are kept as code, since their braces hold code.
export function leanCode(text) {
  let out = ''; let i = 0; const n = text.length;
  const idChar = (c) => /[A-Za-z0-9_'!?.À-￿]/.test(c || '');
  const blank = (str) => str.replace(/[^\n]/g, ' ');
  while (i < n) {
    const c = text[i], d = text[i + 1];
    if (c === '-' && d === '-') { const j = text.indexOf('\n', i); const e = j < 0 ? n : j; out += blank(text.slice(i, e)); i = e; continue; }
    if (c === '/' && d === '-') { let depth = 1; let j = i + 2; while (j < n && depth) { if (text[j] === '/' && text[j + 1] === '-') { depth++; j += 2; } else if (text[j] === '-' && text[j + 1] === '/') { depth--; j += 2; } else j++; } out += blank(text.slice(i, j)); i = j; continue; }
    if (c === 'r' && !idChar(text[i - 1]) && /^r#*"/.test(text.slice(i, i + 40))) { const hashes = /^r(#*)"/.exec(text.slice(i))[1]; const close = `"${hashes}`; const j = text.indexOf(close, i + 2 + hashes.length); const e = j < 0 ? n : j + close.length; out += 'r""' + blank(text.slice(i + 3, e)); i = e; continue; }
    if (c === '"') {
      const interp = /[smf]!$/.test(text.slice(Math.max(0, i - 2), i));
      let j = i + 1; while (j < n && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      const e = Math.min(n, j + 1);
      out += interp ? text.slice(i, e) : '"' + blank(text.slice(i + 1, e - 1)) + (e - 1 > i ? '"' : ''); i = e; continue;
    }
    if (c === "'" && !idChar(text[i - 1])) { const m = /^'(?:\\(?:x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|.)|[^'\\\n])'/.exec(text.slice(i, i + 12)); if (m) { out += "' '".padEnd(m[0].length, ' '); i += m[0].length; continue; } }
    out += c; i++;
  }
  return out;
}

// Ways a Lean file can pass without proving what it states, or can talk to the checker: a first,
// textual screen over leanCode(text). The decisive check is the axiom report (axiomReport).
export const HATCHES = ['sorry', 'admit', 'axiom', 'axiomDecl', 'addDecl', 'run_cmd', 'run_tac', 'run_elab', 'native_decide', 'implemented_by', '@[extern', 'unsafe', 'opaque', 'elab', 'elab_rules', 'macro', 'macro_rules', 'syntax', 'initialize', 'builtin_initialize', '#eval', '#print', '#exit', 'IO'];
export function escapeHatches(text) {
  const code = leanCode(text);
  return HATCHES.filter((w) => new RegExp(`(^|[^A-Za-z0-9_.])${w.replace(/[[@#]/g, '\\$&')}($|[^A-Za-z0-9_])`, 'm').test(code));
}

// Every theorem and named definition in an export, with its namespace, so "#print axioms" can name it:
// at any indentation, after attributes (@[…]) and modifiers (private, protected, noncomputable, …).
export function qualifiedTheorems(text) {
  const out = []; const stack = [];
  const decl = /^\s*(?:@\[[^\]]*\]\s*)*(?:(?:private|protected|noncomputable|partial|nonrec|scoped)\s+)*(theorem|lemma|def|abbrev)\s+([^\s:({[]+)/;
  for (const line of leanCode(text).split('\n')) {
    let m;
    if ((m = /^\s*namespace\s+(\S+)/.exec(line))) stack.push({ ns: m[1] });
    else if ((m = /^\s*section\b\s*(\S*)/.exec(line))) stack.push({ section: m[1] });
    else if ((m = /^\s*end\b\s*(\S*)/.exec(line)) && stack.length) stack.pop();
    else if ((m = decl.exec(line))) out.push([...stack.filter((x) => x.ns).map((x) => x.ns), m[2]].join('.'));
  }
  return out;
}

// The export with a marker and then a "#print axioms" line for each declaration, for CI to run instead
// of the bare file. The marker carries a fresh random nonce, so text in the export cannot print a fake
// report ahead of the real one: only output after the marker is read, one answer per line, in order.
export function withAxiomReport(text, nonce) {
  return `${text}\n#eval IO.println "UFM-AXIOM-REPORT ${nonce}"\n${qualifiedTheorems(text).map((t) => `#print axioms ${t}`).join('\n')}\n`;
}
export function nonceOf(variant) {
  const m = /#eval IO\.println "UFM-AXIOM-REPORT ([0-9a-f]{32})"\n[^]*$/.exec(variant);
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
