import Mathlib

/-! Native occupation fringe readings use four internal phase preparations.
The common absolute energy origin drops out of every count. -/

namespace Collider.CompactFrequencyGaps

theorem common_phase_unobservable (phase amplitude : ℂ) (unit : ‖phase‖ = 1) :
    ‖phase * amplitude‖ ^ 2 = ‖amplitude‖ ^ 2 := by simp [unit]

/-- The two opposite preparations give a real interference quadrature.
The factor two divides out the common normalization of the balanced inputs. -/
theorem opposite_occupation_comparison (a b : ℝ) (s : ℂ) :
    (Complex.normSq ((a:ℂ) + (b:ℂ) * s) -
      Complex.normSq ((a:ℂ) - (b:ℂ) * s))/2 = 2*a*b*s.re := by
  simp [Complex.normSq_apply,Complex.mul_re,Complex.mul_im]
  ring

theorem quarter_occupation_comparison (a b : ℝ) (s : ℂ) :
    (Complex.normSq ((a:ℂ) + (b:ℂ) * (Complex.I*s)) -
      Complex.normSq ((a:ℂ) - (b:ℂ) * (Complex.I*s)))/2 = -(2*a*b*s.im) := by
  rw [opposite_occupation_comparison]
  simp [Complex.mul_re]

/-- Equal classical mixing of the opposite relative phases removes the
fringe. The same two modes and the same port detector give this control. -/
theorem dephased_control (a b : ℝ) (s : ℂ) (unit : Complex.normSq s = 1) :
    (Complex.normSq ((a:ℂ)+(b:ℂ)*s) + Complex.normSq ((a:ℂ)-(b:ℂ)*s))/4 =
      (a^2+b^2)/2 := by
  have square : s.re*s.re+s.im*s.im=1 := unit
  simp [Complex.normSq_apply,Complex.mul_re,Complex.mul_im]
  nlinarith [show b^2*(s.re*s.re+s.im*s.im)=b^2 by rw [square]; ring]

end Collider.CompactFrequencyGaps
