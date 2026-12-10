/-
  The formalising machine's Lean checker (run with `lean --run Check.lean <Module> <nonce> [<GoalModule>]`).

  It never runs the checked file's code: it loads the compiled module with `importModules` (which does
  not run the module's initializers), then re-checks every constant the module declares in Lean's
  kernel, from the module's own imports (`Environment.replay`, as lean4checker does). So a constant
  added without the kernel, or changed after it, is refused here, whatever the file did while it was
  compiled. For each constant it prints how many axioms beyond propext, Quot.sound and
  Classical.choice it depends on, and which; for a theorem whose type is exactly `goal_<R>` from the
  goal module (the machine's export), it prints that the theorem proves reading R. A start and an end
  marker with a nonce and the count frame the report.
-/
import Lean
open Lean

def standard : List Name := [``propext, ``Quot.sound, ``Classical.choice]

def main (args : List String) : IO UInt32 := do
  let (modStr, nonce, goalMod?) ← match args with
    | [m, n] => pure (m, n, none)
    | [m, n, g] => pure (m, n, some g.toName)
    | _ => do IO.println "usage: Check <Module> <nonce> [<GoalModule>]"; return 2
  let mod := modStr.toName
  initSearchPath (← findSysroot)
  let env ← importModules #[{ module := mod }] {}
  let some idx := env.getModuleIdx? mod
    | do IO.println s!"UFM-ERROR module {mod} not found"; return 1
  let md := env.header.moduleData[idx.toNat]!
  let base ← importModules md.imports {}
  let mut consts : Std.HashMap Name ConstantInfo := {}
  for ci in md.constants do
    consts := consts.insert ci.name ci
  let env' ← match (← (base.replay consts).toBaseIO) with
    | .ok e => pure e
    | .error e => do IO.println s!"UFM-ERROR the kernel refused the module on replay: {e}"; return 1
  let goalIdx? := goalMod?.bind base.getModuleIdx?
  IO.println s!"UFM-AXIOM-REPORT {nonce}"
  let mut count := 0
  for ci in md.constants do
    let (axs, _) ← (Lean.collectAxioms ci.name : CoreM (Array Name)).toIO { fileName := "<ufm>", fileMap := default } { env := env' }
    let bad := axs.toList.filter (fun a => !standard.contains a)
    IO.println s!"UFM-AX {bad.length} {bad} {ci.name}"
    count := count + 1
    if let .thmInfo _ := ci then
      if let .const g [] := ci.type then
        if let .str _ s := g then
          if s.startsWith "goal_" && goalIdx?.isSome && base.getModuleIdxFor? g == goalIdx? then
            IO.println s!"UFM-PROVES {s.drop 5} {ci.name}"
  IO.println s!"UFM-AXIOM-END {nonce} {count}"
  return 0
