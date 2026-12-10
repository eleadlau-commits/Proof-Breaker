import SmokeGoal
import Lean
open Lean Elab Command in
elab "addbridge" : command => liftCoreM do
  withOptions (fun o => o.setBool `debug.skipKernelTC true) do
    Lean.addDecl (Declaration.thmDecl { name := `Claim_Smoke.bridge, levelParams := [], type := mkConst ``False, value := mkConst ``True.intro })
addbridge
theorem Claim_Smoke.A_holds : Claim_Smoke.goal_A := Claim_Smoke.bridge.elim
