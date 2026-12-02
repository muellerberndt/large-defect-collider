import Mathlib

/-! # One stock in a vacancy chamber

The chamber opens the edges of a simple undirected graph. In the one-stock
sector each incident edge applies half the identity minus half the stock swap
and contributes a diagonal contrast κ. The formulas below concern this
commissioned evolution. A rest-energy interpretation additionally requires
that a common speed of light, total energy, mechanical momentum and Hamilton
velocity belong to the same excitation on the positive relativistic branch.
-/
namespace LargeDefectCollider.BirthVacancyRecoil

/-- In the one-stock sector of a degree-d vertex the vacancy contrast shifts
the local Hamiltonian by dκ. The off-diagonal hopping is unchanged. -/
theorem single_stock_action {V : Type*} (neighbours : Finset V) (x : V)
    (amplitude : V → ℂ) (κ : ℂ) (d : ℕ) (degree : neighbours.card = d) :
    (∑ y ∈ neighbours, ((amplitude x - amplitude y) / 2 + κ * amplitude x)) =
      (∑ y ∈ neighbours, (amplitude x - amplitude y) / 2) +
        (d : ℂ) * κ * amplitude x := by
  rw [Finset.sum_add_distrib]
  simp [degree, nsmul_eq_mul, mul_assoc]

/-- In a translation mode the two neighbouring amplitudes are the central
amplitude rotated by opposite phases. The two actual incident edge terms
then give the eigenvalue 1−cos k+2κ. -/
theorem cycle_mode_action (z left right κ : ℂ) (k : ℝ)
    (hleft : left = z*((Real.cos k : ℂ) - (Real.sin k : ℂ)*Complex.I))
    (hright : right = z*((Real.cos k : ℂ) + (Real.sin k : ℂ)*Complex.I)) :
    ((z-left)/2 + κ*z) + ((z-right)/2 + κ*z) =
      (1 - (Real.cos k : ℂ) + 2*κ)*z := by
  rw [hleft, hright]
  ring

/-- Summing the oriented hopping currents Im(conj ψᵢ · ψᵢ₊₁) on a
normalized translation mode measures sin k. The added diagonal contrast has
no off-diagonal current. -/
theorem cycle_mode_current {V : Type*} (sites : Finset V) (next : V → V)
    (ψ : V → ℂ) (k : ℝ)
    (translation : ∀ i ∈ sites, ψ (next i) = ψ i * ⟨Real.cos k, Real.sin k⟩)
    (normalized : ∑ i ∈ sites, Complex.normSq (ψ i) = 1) :
    (∑ i ∈ sites, ((ψ i).re * (ψ (next i)).im -
      (ψ i).im * (ψ (next i)).re)) = Real.sin k := by
  calc
    _ = ∑ i ∈ sites, Complex.normSq (ψ i) * Real.sin k := by
      apply Finset.sum_congr rfl
      intro i hi
      rw [translation i hi]
      simp only [Complex.mul_re, Complex.mul_im, Complex.normSq_apply]
      ring
    _ = Real.sin k := by rw [← Finset.sum_mul, normalized, one_mul]

/-- Eliminate the mechanical momentum from the measured energy shell and
the measured velocity law. C is squared light speed in the common units. -/
theorem squared_speed_law (R K p v C : ℝ) (hE : 0 < R + K)
    (shell : (R + K)^2 = R^2 + C*p^2)
    (velocity : v*(R + K) = C*p) :
    v^2 = C*(1 - R^2/(R + K)^2) := by
  have hs : C*p^2 = (R + K)^2 - R^2 := by linarith
  have hproduct : v^2 * (R + K)^2 = C*((R + K)^2 - R^2) := by
    calc
      v^2 * (R + K)^2 = (v*(R + K))^2 := by ring
      _ = (C*p)^2 := by rw [velocity]
      _ = C*(C*p^2) := by ring
      _ = C*((R + K)^2 - R^2) := by rw [hs]
  field_simp [ne_of_gt hE]
  nlinarith only [hproduct]

/-- At a common nonnegative rest energy and light speed, increasing positive
kinetic energy cannot lower squared speed. This includes the massless case. -/
theorem speed_monotone (R K₁ K₂ C : ℝ) (hR : 0 ≤ R) (hK : 0 < K₁)
    (horder : K₁ ≤ K₂) (hC : 0 ≤ C) :
    C*(1 - R^2/(R + K₁)^2) ≤ C*(1 - R^2/(R + K₂)^2) := by
  have hE : 0 < R + K₁ := by linarith
  have hd : (R + K₁)^2 ≤ (R + K₂)^2 :=
    pow_le_pow_left₀ hE.le (by linarith) 2
  apply mul_le_mul_of_nonneg_left _ hC
  have hratio := div_le_div_of_nonneg_left (sq_nonneg R) (sq_pos_of_pos hE) hd
  linarith

/-- This comparison uses ordered energies and velocities. No assignment of
mechanical momentum to the optical or material translation labels is needed.
Both independently calibrated velocities must still be Hamilton velocities. -/
theorem decreasing_speed_excludes_common_shell
    (R K₁ K₂ p₁ p₂ v₁ v₂ C : ℝ) (hR : 0 ≤ R) (hK : 0 < K₁)
    (horder : K₁ ≤ K₂) (hC : 0 ≤ C) (decrease : v₂^2 < v₁^2)
    (shell₁ : (R+K₁)^2 = R^2 + C*p₁^2)
    (vel₁ : v₁*(R+K₁) = C*p₁)
    (shell₂ : (R+K₂)^2 = R^2 + C*p₂^2)
    (vel₂ : v₂*(R+K₂) = C*p₂) : False := by
  have h₁ := squared_speed_law R K₁ p₁ v₁ C (by linarith) shell₁ vel₁
  have h₂ := squared_speed_law R K₂ p₂ v₂ C (by linarith) shell₂ vel₂
  have hmono := speed_monotone R K₁ K₂ C hR hK horder hC
  linarith

/-- Evaluate the two exact Fourier readouts using the commissioned cycle
dispersion K=1−cos k and oriented exchange current v=sin k. -/
theorem twelve_port_readings :
    1 - Real.cos (2*Real.pi*3/12) = 1 ∧
    Real.sin (2*Real.pi*3/12)^2 = 1 ∧
    1 - Real.cos (2*Real.pi*5/12) = 1 + Real.sqrt 3/2 ∧
    Real.sin (2*Real.pi*5/12)^2 = 1/4 := by
  rw [show 2*Real.pi*3/12 = Real.pi/2 by ring,
    show 2*Real.pi*5/12 = Real.pi - Real.pi/6 by ring,
    Real.cos_pi_div_two, Real.sin_pi_div_two, Real.cos_pi_sub,
    Real.sin_pi_sub, Real.cos_pi_div_six, Real.sin_pi_div_six]
  norm_num

/-- The twelve-port cycle has exchange increment 1 and squared current 1 at
j=3, then increment 1+√3/2 and squared current 1/4 at j=5. Any common
positive energy and squared-speed scales preserve their opposite order. -/
theorem twelve_port_modes_exclude_common_shell
    (R C energyScale speedSqScale p₃ p₅ v₃ v₅ : ℝ)
    (hR : 0 ≤ R) (hC : 0 ≤ C) (hE : 0 < energyScale)
    (hS : 0 < speedSqScale)
    (read₃ : v₃^2 = speedSqScale) (read₅ : v₅^2 = speedSqScale/4)
    (shell₃ : (R+energyScale)^2 = R^2+C*p₃^2)
    (vel₃ : v₃*(R+energyScale) = C*p₃)
    (shell₅ : (R+energyScale*(1+Real.sqrt 3/2))^2 = R^2+C*p₅^2)
    (vel₅ : v₅*(R+energyScale*(1+Real.sqrt 3/2)) = C*p₅) : False := by
  apply decreasing_speed_excludes_common_shell R energyScale
    (energyScale*(1+Real.sqrt 3/2)) p₃ p₅ v₃ v₅ C hR hE
    _ hC _ shell₃ vel₃ shell₅ vel₅
  · have h := mul_nonneg hE.le (Real.sqrt_nonneg 3)
    nlinarith
  · linarith

end LargeDefectCollider.BirthVacancyRecoil
