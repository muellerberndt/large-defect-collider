import Mathlib

/-!
A compensated two-level port turn in the directed ring guide has diagonal
element x+iy. An independently prepared tagged lower stock flips with
probability p. Unitarity gives x²+y²+p=1. A one-step Ramsey return on a
unit phase twist (u,v) reads x*u+y*v. These are instrument premises on
the same turn; a registered booked arrival alone supplies neither.
-/
namespace Collider.GuidedChargeGap

theorem phase_survey (x y u v : ℝ) (h : u ^ 2 + v ^ 2 = 1) :
    (x*u + y*v)^2 + (x*v - y*u)^2 = x^2 + y^2 := by
  calc
    _ = (x^2 + y^2)*(u^2 + v^2) := by ring
    _ = _ := by rw [h, mul_one]

theorem return_bound (x y u v : ℝ) (h : u^2 + v^2 = 1) :
    (x*u + y*v)^2 ≤ x^2 + y^2 := by
  nlinarith [phase_survey x y u v h, sq_nonneg (x*v-y*u)]

theorem return_attained (x y : ℝ) :
    ∃ u v : ℝ, u^2 + v^2 = 1 ∧ x*u + y*v = Real.sqrt (x^2 + y^2) := by
  have h0 : 0 ≤ x^2+y^2 := by positivity
  have hs := Real.sq_sqrt h0
  by_cases h : Real.sqrt (x^2+y^2) = 0
  · have hx : x=0 := by nlinarith [sq_nonneg x, sq_nonneg y, hs]
    have hy : y=0 := by nlinarith [sq_nonneg x, sq_nonneg y, hs]
    refine ⟨1,0,by norm_num,?_⟩
    simp [hx,hy]
  · refine ⟨x/Real.sqrt (x^2+y^2),y/Real.sqrt (x^2+y^2),?_,?_⟩
    · field_simp
      nlinarith [hs]
    · field_simp
      nlinarith [hs]

/-- The positive band minimum uses the largest one-step return cosine.
A nonzero sine-squared gap consumes exactly that much weak-tag flip probability
if the weak register supplies the directions. -/
theorem weak_flip_equals_gap (x y p g : ℝ)
    (unit_column : x^2+y^2+p=1)
    (clock_readout : Real.cos g=Real.sqrt (x^2+y^2)) :
    (Real.sin g)^2=p := by
  have hs := Real.sin_sq_add_cos_sq g
  rw [clock_readout, Real.sq_sqrt (by positivity)] at hs
  linarith

theorem charge_preserving_gap (x y g : ℝ)
    (fixed : x^2+y^2+0=1) (readout : Real.cos g=Real.sqrt (x^2+y^2)) :
    Real.sin g=0 := by
  have h := weak_flip_equals_gap x y 0 g fixed readout
  nlinarith

end Collider.GuidedChargeGap
