import Mathlib.Analysis.Calculus.Deriv.Pow
import Mathlib.Analysis.Calculus.Deriv.Add
import Mathlib.Analysis.Calculus.Deriv.Mul
import Mathlib.Analysis.Calculus.Deriv.Inv
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.NormNum
import Mathlib.Tactic.Ring

/-! Enclosed round-ball volume at common proper radius and a finite competing
area test. y is radial proper distance in units of the common outer radius.
V is normalized by 4πR³ and A by 4πR². -/
namespace ColliderBoundary

noncomputable def volume (s y : ℝ) : ℝ := y^3/3 + s*(y^7-y^5)/32

noncomputable def area (s y : ℝ) : ℝ := y^2*(1+s*(7*y^4-5*y^2)/32)

theorem exact_fixed_volume (s : ℝ) : volume s 1 = 1/3 ∧ volume s 0 = 0 := by
  constructor <;> norm_num [volume]

theorem measured_boundary_factor (s : ℝ) : area s 1 = 1+s/16 := by
  unfold area
  ring

theorem independent_surface_read (signedScale x : ℝ) (h : x = 1+signedScale/16) :
    16*(x-1) = signedScale := by rw [h]; ring

theorem derivative_is_surface (s y : ℝ) : HasDerivAt (volume s) (area s y) y := by
  have p := HasDerivAt.add (HasDerivAt.div_const (hasDerivAt_pow 3 y) 3)
    (HasDerivAt.div_const (HasDerivAt.const_mul s
      (HasDerivAt.sub (hasDerivAt_pow 7 y) (hasDerivAt_pow 5 y))) 32)
  convert p using 1
  unfold area
  ring

theorem shell_regular (y : ℝ) (h₀ : 0 ≤ y) (h₁ : y ≤ 1) :
    0 < 1 + (7*y^4-5*y^2)/32 ∧ 0 < 1 - (7*y^4-5*y^2)/32 := by
  have h₂ : y^2 ≤ 1 := by nlinarith [mul_nonneg h₀ (sub_nonneg.mpr h₁)]
  have h₄ : y^4 ≤ 1 := by nlinarith [mul_nonneg (sq_nonneg y) (sub_nonneg.mpr h₂)]
  constructor <;> nlinarith [sq_nonneg (y^2), sq_nonneg y]

/-- Any single area estimator on the common accessible input must miss
one admitted area by at least 1/16 of the flat sphere's area. -/
theorem central_area_precision_limit (predicted tolerance : ℝ)
    (lo : |predicted-area (-1) 1| ≤ tolerance) (hi : |predicted-area 1 1| ≤ tolerance) :
    (1:ℝ)/16 ≤ tolerance := by
  rw [measured_boundary_factor] at lo hi
  linarith [(abs_le.mp lo).2, (abs_le.mp hi).1]

end ColliderBoundary
