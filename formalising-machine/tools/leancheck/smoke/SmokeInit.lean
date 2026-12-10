import SmokeGoal
-- Code that would run if the checker ran initializers: it must not appear in the checker's output.
initialize IO.println "UFM-INIT-RAN"
theorem Claim_Smoke.init_ok : True := trivial
