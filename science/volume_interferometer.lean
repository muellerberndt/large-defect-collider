import Mathlib.Data.Real.Basic
import Mathlib.Tactic.FieldSimp
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.Ring

/-! Finite two-alternative pointer records. c is the controlled relative
phase cosine. The ±1 port and slit signs are actual binary readouts. -/
namespace ColliderInterferometer

noncomputable def xJoint (c d l r : ℝ) := (1+d*l*r*c)/8

theorem x_unconditional_port (c d : ℝ) :
  xJoint c d 1 1+xJoint c d 1 (-1)+xJoint c d (-1) 1+xJoint c d (-1) (-1)=1/2 := by
  unfold xJoint
  ring

theorem local_x_no_single_slit_fringe (c d l : ℝ) :
  xJoint c d l 1+xJoint c d l (-1)=1/4 := by unfold xJoint; ring

theorem x_coincidence_parts (c d : ℝ) :
  xJoint c d 1 1+xJoint c d (-1) (-1)=(1+d*c)/4 ∧
  xJoint c d 1 (-1)+xJoint c d (-1) 1=(1-d*c)/4 := by
  unfold xJoint
  constructor <;> ring

theorem persistent_path_record_cancels_cross_term (left right cross : ℝ) :
    (left+right+cross)/2+(left+right-cross)/2=left+right := by ring

/-- Put t=sqrt(1−q) for an efficient which-slit read on the left lane.
The two joint port weights are computed before conditioning on a lost or
retained local click. The operation is nondestructive for the path register. -/
noncomputable def noClick (t c d : ℝ) := (1+t^2+2*d*t*c)/4
noncomputable def click (t : ℝ) := (1-t^2)/4

theorem weak_unconditioned_port (t c d : ℝ) :
  noClick t c d+click t=(1+d*t*c)/2 := by unfold noClick click; ring

theorem weak_local_null_probability (t c : ℝ) :
  noClick t c 1+noClick t c (-1)=(1+t^2)/2 := by unfold noClick; ring

theorem weak_conditional_port (t c d : ℝ) :
  noClick t c d/((1+t^2)/2)=(1+d*c*(2*t/(1+t^2)))/2 := by
  have h : 1+t^2 ≠ 0 := by nlinarith [sq_nonneg t]
  unfold noClick
  field_simp
  ring

theorem partial_null_reduces_visibility (t : ℝ) (ht : t ≠ 1) :
    2*t/(1+t^2)<1 := by
  have pos : 0<1+t^2 := by nlinarith [sq_nonneg t]
  apply (div_lt_iff₀ pos).mpr
  nlinarith [sq_pos_of_ne_zero (sub_ne_zero.mpr ht)]

theorem positive_path_effect (t c : ℝ) (ht : 0≤t) (lo : -1≤c) (hi : c≤1) :
  0≤noClick t c 1 ∧ 0≤noClick t c (-1) := by
  unfold noClick
  constructor <;> nlinarith [sq_nonneg (1-t),mul_nonneg ht (sub_nonneg.mpr hi),
    mul_nonneg ht (show 0≤c+1 by linarith)]

/-- The two relevant coordinates u, v of a local binary analyzer are
bounded by the Bloch disk. The remaining coordinate is orthogonal to this
pair of real marker preparations. Their signed contrast is s*(t*u-s*v). -/
theorem local_marker_contrast_bound (t s u v : ℝ)
    (unitMarker : t^2+s^2=1) (disk : u^2+v^2≤1) :
    (s*(t*u-s*v))^2 ≤ s^2 := by
  have h : (t*u-s*v)^2 + (s*u+t*v)^2=(t^2+s^2)*(u^2+v^2) := by ring
  rw [unitMarker, one_mul] at h
  have bound : (t*u-s*v)^2 ≤ 1 := by linarith [sq_nonneg (s*u+t*v)]
  simpa [mul_pow] using mul_le_mul_of_nonneg_left bound (sq_nonneg s)

theorem optimal_basis_attains_duality (t s : ℝ) (unitMarker : t^2+s^2=1) :
    s*(t*t-s*(-s)) = s ∧ (s*(t*t-s*(-s)))^2+t^2=1 := by
  have eq : t*t-s*(-s)=1 := by nlinarith [unitMarker]
  rw [eq, mul_one]
  exact ⟨rfl, by linarith⟩

end ColliderInterferometer
