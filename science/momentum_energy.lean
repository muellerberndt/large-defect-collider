import Mathlib

/- On one positive-energy relativistic branch, the translation/current pair and
   independently registered kinetic energy give a scale-free necessary interval. -/
namespace LargeDefectCollider.MomentumEnergy

theorem product_identity (p v K R c : ℝ)
    (hdisp : (K + R)^2 = R^2 + (c*p)^2)
    (hcurr : v * (K + R) = c^2 * p) :
    (p*v)*(K + R) = K*(K + 2*R) := by
  calc
    (p*v)*(K + R) = p*(v*(K+R)) := by ring
    _ = p*(c^2*p) := by rw [hcurr]
    _ = K*(K+2*R) := by nlinarith [hdisp]

theorem necessary_interval (p v K R c : ℝ) (hK : 0 < K) (hR : 0 ≤ R)
    (hd : (K+R)^2 = R^2+(c*p)^2) (hc : v*(K+R)=c^2*p) :
    1 ≤ p*v/K ∧ p*v/K ≤ 2 := by
  have h := product_identity p v K R c hd hc
  have hsum : 0 < K+R := by linarith
  constructor
  · apply (le_div_iff₀ hK).2
    apply (le_of_mul_le_mul_right _ hsum)
    rw [h]
    nlinarith [mul_nonneg hK.le hR]
  · apply (div_le_iff₀ hK).2
    apply (le_of_mul_le_mul_right _ hsum)
    rw [h]
    nlinarith [sq_nonneg K]

theorem infer_rest (p v K R c : ℝ)
    (hd : (K+R)^2 = R^2+(c*p)^2) (hc : v*(K+R)=c^2*p)
    (hne : 2*K-p*v ≠ 0) :
    R = K*(p*v-K)/(2*K-p*v) := by
  apply (eq_div_iff hne).2
  nlinarith [product_identity p v K R c hd hc]

end LargeDefectCollider.MomentumEnergy
