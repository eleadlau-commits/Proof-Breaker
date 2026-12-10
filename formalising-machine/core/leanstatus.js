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
  if (!hit.ok) return `Lean rejected ${what} in CI run ${hit.run} (${hit.toolchain})`;
  return `${what} was checked by Lean's kernel (${hit.toolchain}) in CI run ${hit.run}, commit ${String(hit.commit).slice(0, 7)}`;
}

export function proofNote(hit, name) {
  if (!hit) return 'proof written, not yet checked by Lean';
  if (!hit.ok) return 'proof written, rejected by Lean';
  return hit.theorems.includes(name) ? 'proof checked by Lean' : 'proof written, not yet checked by Lean';
}

export function theoremsIn(text) {
  return [...text.matchAll(/^theorem\s+([^\s:]+)/gm)].map((m) => m[1]);
}

// Ways a Lean file can pass without proving what it states. Comments and strings are stripped first.
export function escapeHatches(text) {
  const code = text.replace(/\/-[\s\S]*?-\//g, '').replace(/--.*$/gm, '').replace(/"(?:[^"\\]|\\.)*"/g, '""');
  return ['sorry', 'admit', 'axiom', 'native_decide', 'implemented_by', '@[extern', 'unsafe', 'opaque'].filter((w) => new RegExp(`(^|[^A-Za-z0-9_.])${w.replace(/[[@]/g, '\\$&')}($|[^A-Za-z0-9_])`, 'm').test(code));
}
