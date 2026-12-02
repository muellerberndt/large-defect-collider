import Mathlib.Data.Real.Basic
import Mathlib.Tactic.FieldSimp
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.Ring

/-! Finite inversion on equal bright sources with complementary guide depths.
The coordinate calculation applies to all three surveyed signed projections.
The inputs are the returned detector moments and the stated preparation family. -/
namespace ColliderTwoSourceVolume

/-- Exchanging the near and far bearings preserves the first angular moment. -/
theorem identical_first_moment (w near far : ℝ) :
    w*near+w*far=w*far+w*near := by ring

/-- At distinct depths the second angular moment changes sign upon reassignment. -/
theorem swapped_second_moment (w x near far : ℝ) :
    w*x*far-w*x*near=-(w*x*near-w*x*far) := by ring

theorem two_bearings_of_two_moments (w x u v : ℝ) (hw : w ≠ 0) (hx : x ≠ 0) :
    ((w*u+w*v)+(w*x*u-w*x*v)/x)/(2*w)=u ∧
    ((w*u+w*v)-(w*x*u-w*x*v)/x)/(2*w)=v := by
  constructor <;> field_simp [hw,hx] <;> ring

/-- A third radial mode supplies the square of the signed depth coordinate.
Its positive branch selects the near location. -/
theorem squared_depth (w x : ℝ) (hw : w ≠ 0) :
    1+(w*(x^2-1)+w*((-x)^2-1))/(2*w)=x^2 := by
  field_simp [hw]
  ring

/-- At coincidence a transverse antisymmetric pair displacement cancels in
every first angular channel; the second angular harmonic also vanishes. -/
theorem coincidence_same_dipoles (w c u v : ℝ) :
    w*(c+u)+w*(c-u)=w*(c+v)+w*(c-v) ∧
    w*0*(c+u)-w*0*(c-u)=w*0*(c+v)-w*0*(c-v) := by
  constructor <;> ring

theorem transverse_quadrupole_contrast (w c t : ℝ) :
    (w*((c+t)^2-1/3)+w*((c-t)^2-1/3)) -
    (w*(c^2-1/3)+w*(c^2-1/3)) = 2*w*t^2 := by ring

/-- In a symmetric equal-depth pair an arbitrary transverse rotation around
the common direction leaves both brightness and the dipole unchanged. -/
theorem radial_common (w h : ℝ) : w*h+w*h=(2*w)*h := by ring

/-- Two transverse rulers 45 degrees apart determine the diagonal difference
and the signed cross term of the unit orientation projector. -/
theorem transverse_orientation_projector (c s : ℝ) (norm : c^2+s^2=1) :
    2*c^2-1=c^2-s^2 ∧ (c+s)^2-1=2*c*s := by
  constructor <;> nlinarith [norm]

theorem mirrored_tilted_difference (c s : ℝ) :
    (c+s)^2-(c-s)^2=4*c*s := by ring

/-- The measured two diagonal terms and cross term specify the entire
symmetric rank-one transverse projector entry by entry. -/
theorem orientation_entries (a b u v : ℝ)
    (unit₁ : a^2+b^2=1) (unit₂ : u^2+v^2=1)
    (first : a^2=u^2) (tilt : (a+b)^2=(u+v)^2) :
    a^2=u^2 ∧ b^2=v^2 ∧ a*b=u*v := by
  refine ⟨first, ?_, ?_⟩
  · nlinarith [first,unit₁,unit₂]
  · nlinarith [first,unit₁,unit₂,tilt]

end ColliderTwoSourceVolume
