import Mathlib

/-! # Native blank-contact response to two prepared source distributions

Level indices 0 through 6 denote vacancy, three colours, weak upper, weak
lower and the determinant double. The theorem concerns the mean energy of
the registered contact at κ=8. Its contrast uses a different source bank and
the same vacancy-probe subtraction at every target. It proves no spontaneous
emission, field transport to a distant target, or identification of a photon.
-/
namespace LargeDefectCollider.ReceivedCurrent

abbrev Level := Fin 7

def load : Level → ℚ := ![0, 1, 1, 1, 1, 1, 2]
def electric : Level → ℚ := ![0, 1/3, 1/3, 1/3, 0, -1, -1]
def weakThird : Level → ℚ := ![0, 0, 0, 0, 1/2, -1/2, 0]

/-- Fix a sharp source i, then take the j,k matrix element on the target of
κ(n_source−n_target)²+(1−SWAP)/2 in that source. The exchange term has a
nonzero swap matrix element only when all three indices agree. -/
def sharpMatrix (i j k : Level) : ℚ :=
  (if j = k then 8*(load i-load j)^2 + 1/2 else 0) -
  (if i = j ∧ i = k then 1/2 else 0)

def h (i j : Level) : ℚ :=
  8*(load i-load j)^2 + if i = j then 0 else 1/2

theorem sharp_source_target_matrix :
    ∀ i j k : Level, sharpMatrix i j k = (if j = k then h i j else 0) := by
  intro i j k
  by_cases hjk : j = k
  · subst k
    by_cases hij : i = j <;> simp [sharpMatrix, h, hij]
  · have incompatible : ¬ (i = j ∧ i = k) :=
      fun both => hjk (both.1.symm.trans both.2)
    simp [sharpMatrix, hjk, incompatible]

/-- Mean contact reading under source bank w minus the mean for the very
same bank with a vacancy at the probe. Signed w can express a bank difference. -/
def contrast (w : Level → ℚ) (j : Level) : ℚ :=
  ∑ i : Level, w i*(h i j - h i 0)

def strictDifference : Level → ℚ := ![0, 0, 0, 0, 1, -1, 0]
def positiveBank : Level → ℚ := ![0, 10/33, 10/33, 10/33, 1/11, 0, 0]
def negativeBank : Level → ℚ := ![159/715, 0, 0, 0, 0, 6/11, 166/715]
def electricDifference (i : Level) : ℚ := positiveBank i - negativeBank i

theorem valid_calibration_banks :
    (∀ i : Level, 0 ≤ positiveBank i ∧ 0 ≤ negativeBank i ∧
      positiveBank i * negativeBank i = 0) ∧
    (∑ i : Level, positiveBank i) = 1 ∧ (∑ i : Level, negativeBank i) = 1 := by decide +kernel

theorem design_mean_load_difference :
    (∑ i : Level, strictDifference i*load i) = 0 ∧
    (∑ i : Level, electricDifference i*load i) = -7/715 := by decide +kernel

/-- Sharp upper and lower sources have equal load. Their difference selects
only the third weak direction, evaluated here on every target including the
vacancy and the determinant double. -/
theorem upper_minus_lower :
    ∀ j : Level, contrast strictDifference j = -weakThird j := by decide +kernel

/-- The *prepared* disjoint source banks yield the stated electric direction.
The actual two bank readings are subtracted only after their respective common
vacancy readings are removed. -/
theorem prepared_electric_direction :
    ∀ j : Level, contrast positiveBank j - contrast negativeBank j =
      contrast electricDifference j ∧
      contrast electricDifference j = -(7/22)*electric j := by decide +kernel

/-- Changing the mixture of the two strict branches cannot produce a
nonzero electric response on all the levels. The first colour responds to
electric charge, whereas the strict weak difference is zero there. -/
theorem weak_branch_span_excludes_electric (a b : ℚ) (hb : b ≠ 0) :
    ¬ ∀ j : Level, a * contrast strictDifference j = b * electric j := by
  intro equiv
  have witness := equiv 1
  rw [upper_minus_lower] at witness
  have hweak : weakThird 1 = 0 := by decide +kernel
  have hcharge : electric 1 = 1/3 := by decide +kernel
  rw [hweak, hcharge] at witness
  apply hb
  linarith

end LargeDefectCollider.ReceivedCurrent
