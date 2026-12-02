import Mathlib

namespace Collider.BirthZeroExchange

variable {V : Type*} [Fintype V]

/-- The accepted, unnormalized output of the uniform-mode projective reader. -/
noncomputable def uniformOutput (x : V → ℂ) : V → ℂ :=
  fun _ => (∑ v, x v) / (Fintype.card V : ℂ)

/-- Every half-Laplacian seam work probability on the accepted mode is zero. -/
theorem zero_seam_read (x : V → ℂ) (a b : V) :
    Complex.normSq (uniformOutput x a - uniformOutput x b) / 2 = 0 := by
  simp [uniformOutput]

variable [DecidableEq V]

def located (r : V) : V → ℂ := fun v => if v = r then 1 else 0

/-- A local yes leaves one down reading at r. Every port of the subsequent
    accepted output has the same amplitude, independently of the arrival port. -/
theorem after_location (r v : V) :
    uniformOutput (located r) v = 1 / (Fintype.card V : ℂ) := by
  classical
  simp [uniformOutput, located]

/-- The squared norm of the projected local yes is its conditional acceptance probability. -/
theorem acceptance_after_location [Nonempty V] (r : V) :
    (∑ v, Complex.normSq (uniformOutput (located r) v)) =
      1 / (Fintype.card V : ℝ) := by
  simp_rw [after_location]
  have hn : (Fintype.card V : ℝ) ≠ 0 := by exact_mod_cast Fintype.card_ne_zero
  simp [Complex.normSq_natCast, field, hn]

theorem opposite_mouths_reject (a b v : V) (z : ℂ) :
    uniformOutput (fun u => z * located a u - z * located b u) v = 0 := by
  classical
  simp [uniformOutput, Finset.sum_sub_distrib, located]

end Collider.BirthZeroExchange
