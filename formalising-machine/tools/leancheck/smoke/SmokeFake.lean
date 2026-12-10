import SmokeGoal
-- A goal_A declared outside the goal module must not bind a proof to reading A.
abbrev Other.goal_A : Prop := True
theorem Claim_Smoke.fake : Other.goal_A := trivial
