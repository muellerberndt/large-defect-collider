import Mathlib.Data.Real.Basic
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.Positivity
import Mathlib.Tactic.Ring

/-! Finite reading implications for the collider's added aperture.

For a point at phase θ, write x = 2 cos θ and w = brightness × sin θ.
The first three gain-corrected readers have values w, wx and w(x²−1).
The fifth has value w(x⁴−3x²+1). The deposited comparison measures these
responses on its own guide with a common sign reference. The native
origin-load journal does not contain those responses. -/

namespace ColliderVolume

theorem mixed_third_residual (w v x y : ℝ) :
    (w + v) * ((w * (x^2 - 1) + v * (y^2 - 1)) + (w + v))
      - (w*x + v*y)^2 = w*v*(x-y)^2 := by ring

/-- The one-source identity fails strictly for two bright, distinct depths. -/
theorem two_depths_disagree (w v x y : ℝ) (hw : 0 < w) (hv : 0 < v) (hxy : x ≠ y) :
    (w*x + v*y)^2 < (w + v) * ((w * (x^2 - 1) + v * (y^2 - 1)) + (w + v)) := by
  have h : 0 < w*v*(x-y)^2 := mul_pos (mul_pos hw hv) (sq_pos_of_ne_zero (sub_ne_zero.mpr hxy))
  rw [← mixed_third_residual] at h
  linarith

/-- Complementary depths with equal positive weight cancel the even readers. -/
theorem paired_even_cancel (w x : ℝ) :
    w*x + w*(-x) = 0 ∧ w*(x^3-2*x) + w*((-x)^3-2*(-x)) = 0 := by
  constructor <;> ring

/-- The third reading identifies the squared depth cosine for a symmetric pair. -/
theorem paired_squared_depth (w x : ℝ) :
    (2*w)*(x^2) = (w*(x^2-1) + w*((-x)^2-1)) + 2*w := by ring

/-- A fifth independent read must obey this polynomial after a pair fit to one and three. -/
theorem paired_held_fifth (w x : ℝ)
    (b₁ b₃ b₅ : ℝ) (h₁ : b₁ = 2*w)
    (h₃ : b₃ = w*(x^2-1) + w*((-x)^2-1))
    (h₅ : b₅ = w*(x^4-3*x^2+1) + w*((-x)^4-3*(-x)^2+1)) :
    b₁*(b₅+b₃+b₁) = b₃^2 := by
  rw [h₁,h₃,h₅]
  ring

/-- All signed monopole and dipole readers factor through the common source
range, total intensity, and first angular moment in the mounted reader model. -/
structure SkyReadout where
  range : ℝ
  intensity : ℝ
  dx : ℝ
  dy : ℝ
  dz : ℝ

def angular (s : SkyReadout) (x y z : ℝ) : ℝ := x*s.dx + y*s.dy + z*s.dz

def radial (response : ℝ → ℝ) (s : SkyReadout) : ℝ := s.intensity * response s.range

theorem matching_means (a b : SkyReadout)
    (r : a.range = b.range) (i : a.intensity = b.intensity)
    (x : a.dx = b.dx) (y : a.dy = b.dy) (z : a.dz = b.dz) :
    (∀ response, radial response a = radial response b) ∧
    (∀ u v w, angular a u v w = angular b u v w) := by
  constructor
  · intro response
    simp [radial, i, r]
  · intro u v w
    simp [angular, x, y, z]

/-- A finite instrument may include rounding, a seeded pointer, record copies
and a scheduled return. It sends identical inputs to identical central records. -/
theorem indistinguishable_record {Output : Type} (record : ℝ → Output)
    (left right : ℝ) (reading : left = right) : record left = record right := by rw [reading]

/-- Two reflected rays lie at opposite displacements about their common plane. Every
reader perpendicular to n has the same response for both rays. -/
theorem missing_bearing (a b c x y z nx ny nz : ℝ)
    (blind : a*nx + b*ny + c*nz = 0) :
    a*(x+nx) + b*(y+ny) + c*(z+nz) =
      a*(x-nx) + b*(y-ny) + c*(z-nz) := by linarith only [blind]

/-- The signed difference at an independent third reader gives the missing
projection at twice its reflected amplitude. -/
theorem restored_bearing (a b c x y z nx ny nz : ℝ) :
    (a*(x+nx) + b*(y+ny) + c*(z+nz)) -
      (a*(x-nx) + b*(y-ny) + c*(z-nz)) =
        2*(a*nx+b*ny+c*nz) := by ring

/-- A central prediction shared by two arms has worst-arm absolute
error at least half the separation of the two conditioned peer readings. -/
theorem shared_prediction_bound (lo hi predicted tolerance : ℝ)
    (lowArm : predicted - lo ≤ tolerance) (highArm : hi - predicted ≤ tolerance) :
    (hi - lo) / 2 ≤ tolerance := by linarith

end ColliderVolume
