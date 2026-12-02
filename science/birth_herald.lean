import Mathlib

/-! A local Lüders yes/no measurement is additional apparatus. On the two
disjoint audited compact projectors its outcomes are mutually exclusive; a
shared one-stock preparation exhausts the two yes arms and their complement. -/

namespace Collider.BirthHerald

variable {X : Type*} [NormedAddCommGroup X] [NormedSpace ℂ X]

theorem rejected_is_orthogonal (P Q : X →L[ℂ] X) (x : X)
    (pId : ∀ v, P (P v) = P v) (qId : ∀ v, Q (Q v) = Q v)
    (disjointP : ∀ v, P (Q v) = 0) (disjointQ : ∀ v, Q (P v) = 0) :
    P (x-P x-Q x)=0 ∧ Q (x-P x-Q x)=0 := by
  simp [map_sub,pId,qId,disjointP,disjointQ]

theorem mutual_exclusion (P Q : X →L[ℂ] X) (x : X) (committed : P x = x)
    (separate : ∀ v, Q (P v) = 0) : Q x = 0 := by
  rw [← committed];exact separate x

theorem local_probability (P : X →L[ℂ] X) (a b : X) (coefficient opposite : ℂ)
    (distant : P b = 0) (half : ‖coefficient‖^2 = 1/2)
    (pointWeight : ‖P a‖^2 = 1/3) :
    ‖P (coefficient • a + opposite • b)‖^2 = 1/6 := by
  simp only [map_add,map_smul,distant,smul_zero,add_zero,norm_smul,mul_pow,half,pointWeight]
  norm_num

theorem total_probability (source partner remainder : ℚ) (s : source=1/6)
    (p : partner=1/6) (complete : source+partner+remainder=1) :
    source+partner=1/3 ∧ remainder=2/3 := by constructor <;> linarith

theorem accepted_energy (H P : X →L[ℂ] X) (x : X) (coefficient : ℂ)
    (compact : ∀ v, H (P v) = (3:ℂ) • P v) :
    H (coefficient • P x) = (3:ℂ) • (coefficient • P x) := by
  rw [map_smul,compact,smul_smul,smul_smul,mul_comm]

theorem rejected_energy_both (rejected : ℚ)
    (split : (1/6)*3+(1/6)*3+(2/3)*rejected=5/2) : rejected=9/4 := by linarith

theorem rejected_energy_one (rejected : ℚ) (split : (1/6)*3+(5/6)*rejected=11/4) :
    rejected=27/10 := by linarith

end Collider.BirthHerald
