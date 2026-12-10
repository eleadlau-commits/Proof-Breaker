namespace Claim_Smoke
structure Sig where
  p : Prop
abbrev readingA (M : Sig) : Prop := M.p → M.p
abbrev goal_A : Prop := ∀ M : Sig, readingA M
end Claim_Smoke
