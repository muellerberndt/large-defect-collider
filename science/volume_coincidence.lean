import Mathlib.Data.Real.Basic
import Mathlib.Tactic.FieldSimp
import Mathlib.Tactic.Ring

/-! Two independent binary detector windows conditioned on two local
emitter signs. C is the expected product of those fair native signs. -/
namespace ColliderVolumeCoincidence

noncomputable def high (C : ℝ) := (1+C)/4
noncomputable def low (C : ℝ) := (1-C)/4
noncomputable def mean (d a b : ℝ) := d+(a+b)/2
noncomputable def both (C d a b e f g : ℝ) :=
  high C*d*e + low C*(d+a)*(e+f) +
  low C*(d+b)*(e+g) + high C*(d+a+b)*(e+f+g)

theorem own_window_mean (C d a b : ℝ) :
  high C*d+low C*(d+a)+low C*(d+b)+high C*(d+a+b)=mean d a b := by
  unfold high low mean
  ring

theorem window_covariance (C d a b e f g : ℝ) :
  both C d a b e f g - mean d a b * mean e f g =
    (a*f+b*g)/4+C*(a*g+b*f)/4 := by
  unfold both mean high low
  ring

theorem recovered_source_product (C d a b e f g : ℝ) (responds : a*g+b*f ≠ 0) :
  (4*(both C d a b e f g-mean d a b*mean e f g)-(a*f+b*g))/(a*g+b*f)=C := by
  rw [window_covariance]
  apply (div_eq_iff responds).2
  ring

theorem distinct_joint_same_singles (C D d a b e f g : ℝ) :
  both C d a b e f g - both D d a b e f g = (C-D)*(a*g+b*f)/4 := by
  unfold both high low
  ring

end ColliderVolumeCoincidence
