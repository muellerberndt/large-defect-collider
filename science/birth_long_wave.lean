import Mathlib

/-! # Long-wavelength test on the regular one-stock exchange cycle

The measured kinetic increment K and squared current have native relation
v² = 2K − K². A positive relativistic branch in these instruments requires
one common energy scale, one common squared-speed scale, and the same
nonnegative rest energy at every mode. No relation between the mode index and
mechanical momentum enters the test. The continuum statement refers to the
analytic cycle dispersion, not a continuum of acquisitions on a finite ring.
-/
namespace LargeDefectCollider.BirthLongWave

/-- The kinetic increment and oriented current are determined by the same
normalized translation mode of the uniform cycle. Eliminate the phase. -/
theorem exchange_speed_squared (k K v : ℝ)
    (energy : K = 1-Real.cos k) (current : v = Real.sin k) :
    v^2 = 2*K-K^2 := by
  rw [energy, current]
  nlinarith only [Real.sin_sq_add_cos_sq k]

private def cubic (A B C D x : ℝ) : ℝ := A*x^3 + B*x^2 + C*x + D

private theorem secant (A B C D x y : ℝ) (hxy : x ≠ y)
    (hx : cubic A B C D x = 0) (hy : cubic A B C D y = 0) :
    A*(x^2+x*y+y^2) + B*(x+y) + C = 0 := by
  have h : (x-y)*(A*(x^2+x*y+y^2) + B*(x+y) + C) = 0 := by
    calc
      _ = cubic A B C D x - cubic A B C D y := by unfold cubic; ring
      _ = 0 := by rw [hx, hy]; ring
  exact (mul_eq_zero.mp h).resolve_left (sub_ne_zero.mpr hxy)

private theorem three_roots (A B C D x y z : ℝ)
    (h₁ : x < y) (h₂ : y < z) (hx : cubic A B C D x = 0)
    (hy : cubic A B C D y = 0) (hz : cubic A B C D z = 0) :
    A*(x+y+z) + B = 0 := by
  have s₁ := secant A B C D x y h₁.ne hx hy
  have s₂ := secant A B C D x z (lt_trans h₁ h₂).ne hx hz
  have h : (y-z)*(A*(x+y+z)+B) = 0 := by nlinarith only [s₁, s₂]
  exact (mul_eq_zero.mp h).resolve_left (sub_ne_zero.mpr h₂.ne)

private theorem no_four_roots (A B C D x y z w : ℝ)
    (hA : A ≠ 0) (h₁ : x < y) (h₂ : y < z) (h₃ : z < w)
    (hx : cubic A B C D x = 0) (hy : cubic A B C D y = 0)
    (hz : cubic A B C D z = 0) (hw : cubic A B C D w = 0) : False := by
  have first := three_roots A B C D x y z h₁ h₂ hx hy hz
  have last := three_roots A B C D x y w h₁ (lt_trans h₂ h₃) hx hy hw
  have h : A*(z-w) = 0 := by nlinarith only [first, last]
  exact (mul_ne_zero hA (sub_ne_zero.mpr h₃.ne)) h

/-- u converts kinetic energy and s converts squared speed; C is the
squared light speed. These three common scales are independent. -/
def shellReading (R C u s K : ℝ) : Prop :=
  s*(2*K-K^2) = C*(1 - R^2/(R+u*K)^2)

private theorem reading_cubic (R C u s K : ℝ)
    (hR : 0 ≤ R) (hu : 0 < u) (hK : 0 < K)
    (reading : shellReading R C u s K) :
    cubic (s*u^2) (2*s*u*(R-u)) (s*(R^2-4*R*u)+C*u^2)
      (2*R*(C*u-s*R)) K = 0 := by
  have hpos : 0 < R+u*K := by positivity
  unfold shellReading at reading
  field_simp [ne_of_gt hpos] at reading
  have h : K * cubic (s*u^2) (2*s*u*(R-u)) (s*(R^2-4*R*u)+C*u^2)
      (2*R*(C*u-s*R)) K = 0 := by
    unfold cubic
    nlinarith only [reading]
  exact (mul_eq_zero.mp h).resolve_left (ne_of_gt hK)

/-- Four distinct positive increments suffice, even if the rest energy,
squared light speed and both instrument scales are allowed to float. -/
theorem four_readings_exclude_shell (R C u s x y z w : ℝ) (hR : 0 ≤ R)
    (hu : 0 < u) (hs : 0 < s) (hx : 0 < x)
    (h₁ : x < y) (h₂ : y < z) (h₃ : z < w)
    (rx : shellReading R C u s x) (ry : shellReading R C u s y)
    (rz : shellReading R C u s z) (rw : shellReading R C u s w) : False := by
  apply no_four_roots (s*u^2) (2*s*u*(R-u)) (s*(R^2-4*R*u)+C*u^2)
    (2*R*(C*u-s*R)) x y z w (by positivity) h₁ h₂ h₃
  · exact reading_cubic R C u s x hR hu hx rx
  · exact reading_cubic R C u s y hR hu (by linarith) ry
  · exact reading_cubic R C u s z hR hu (by linarith) rz
  · exact reading_cubic R C u s w hR hu (by linarith) rw

/-- No open interval of positive increments, however small, can obey an
exact common shell on this analytic dispersion. -/
theorem no_open_band (R C u s a b : ℝ) (hR : 0 ≤ R) (hu : 0 < u)
    (hs : 0 < s) (ha : 0 ≤ a) (hab : a < b) :
    ¬ ∀ K : ℝ, a < K → K < b → shellReading R C u s K := by
  intro allRead
  let d := (b-a)/5
  have hd : 0 < d := by dsimp [d]; linarith
  apply four_readings_exclude_shell R C u s
    (a+d) (a+2*d) (a+3*d) (a+4*d) hR hu hs (by linarith)
    (by linarith) (by linarith) (by linarith)
  all_goals apply allRead <;> dsimp [d] <;> linarith

/-- In native units multiply the difference between measured and
relativistic squared speed by the positive denominator (R+K)². -/
def residualNumerator (R C K : ℝ) : ℝ :=
  (2*K-K^2)*(R+K)^2 - C*((R+K)^2-R^2)

theorem squared_speed_residual (R C K : ℝ) (hE : R+K ≠ 0) :
    (2*K-K^2) - C*(1-R^2/(R+K)^2) = residualNumerator R C K/(R+K)^2 := by
  unfold residualNumerator
  field_simp [hE]

theorem residual_coefficients (R C K : ℝ) :
    residualNumerator R C K = (2*R^2-2*R*C)*K +
      (-R^2+4*R-C)*K^2 + (2-2*R)*K^3 - K^4 := by
  unfold residualNumerator
  ring

/-- A freely fitted positive energy offset has a unique second-order match.
Matching the linear coefficient first fixes C=R in native units. -/
theorem best_positive_offset (R C : ℝ) (hR : 0 < R)
    (linear : 2*R^2-2*R*C = 0) (quadratic : -R^2+4*R-C = 0) :
    R = 3 ∧ C = 3 := by
  have h : R*(R-C) = 0 := by nlinarith only [linear]
  have heq : R = C := sub_eq_zero.mp ((mul_eq_zero.mp h).resolve_left hR.ne')
  have h₃ : R*(R-3) = 0 := by rw [← heq] at quadratic; nlinarith only [quadratic]
  have hr := sub_eq_zero.mp ((mul_eq_zero.mp h₃).resolve_left hR.ne')
  exact ⟨hr, heq.symm.trans hr⟩

/-- The remaining cubic discrepancy on the best fitted branch is exact.
The stationary energy measured on the degree-two vacancy cycle is 16. -/
theorem fitted_and_vacancy_residuals (K : ℝ) :
    residualNumerator 3 3 K = -K^3*(4+K) ∧
    residualNumerator 16 16 K = -K^2*(208+30*K+K^2) := by
  unfold residualNumerator
  constructor <;> ring

/-- For positive K the best fit overestimates squared speed. Its absolute
error is bounded by (4+ε)K³/9 on the whole declared window. -/
theorem fitted_error_bound (K ε : ℝ) (hK : 0 < K) (hwindow : K ≤ ε) :
    let error := 3*(1-(3:ℝ)^2/(3+K)^2) - (2*K-K^2)
    0 < error ∧ error ≤ (4+ε)*K^3/9 := by
  dsimp
  have he : (3:ℝ)+K ≠ 0 := by positivity
  have hε : 0 < ε := lt_of_lt_of_le hK hwindow
  have h := squared_speed_residual 3 3 K he
  rw [(fitted_and_vacancy_residuals K).1] at h
  have value : 3*(1-(3:ℝ)^2/(3+K)^2) - (2*K-K^2) =
      (4+K)*K^3/(3+K)^2 := by linarith only [h, show
        -(K^3)*(4+K)/(3+K)^2 = -((4+K)*K^3/(3+K)^2) by ring]
  rw [value]
  constructor
  · positivity
  · calc
      _ ≤ (4+ε)*K^3/(3+K)^2 := by
        apply div_le_div_of_nonneg_right _ (sq_nonneg _)
        exact mul_le_mul_of_nonneg_right (by linarith) (by positivity)
      _ ≤ (4+ε)*K^3/9 := by
        apply div_le_div_of_nonneg_left (by positivity) (by norm_num)
        nlinarith only [sq_nonneg K, hK.le]

/-- Exchange reproduces K=v²/2 to leading order with an explicit error
on any window 0 ≤ K ≤ ε. -/
theorem kinetic_approximation (K vSquared ε : ℝ) (hK : 0 ≤ K)
    (hwindow : K ≤ ε) (readout : vSquared = 2*K-K^2) :
    K-vSquared/2 = K^2/2 ∧ 0 ≤ K-vSquared/2 ∧
      K-vSquared/2 ≤ ε*K/2 := by
  rw [readout]
  constructor
  · ring
  constructor
  · nlinarith only [sq_nonneg K]
  · nlinarith only [mul_nonneg (sub_nonneg.mpr hwindow) hK]

/-- Under independent energy and squared-speed conversions the ratio of
the two converted measurements contains only the common scale ratio. -/
theorem refined_reading_ratio (K s b : ℝ) (hK : 0 < K) (hs : 0 < s) :
    (b*(2*K-K^2))/(s*K) = (b/s)*(2-K) := by
  field_simp [hK.ne', hs.ne']

/-- For homogeneous cycles refined into the small native-K regime, assume
the squared-speed/energy scale ratio tends to one finite A on the whole
band. Converted squared speed per unit converted kinetic energy tends to 2A.
No independent choice of scale as a function of momentum is made. -/
theorem refinement_limit {I : Type*} {f : Filter I} (K ratio : I → ℝ)
    (A : ℝ) (smallK : Filter.Tendsto K f (nhds 0))
    (commonScale : Filter.Tendsto ratio f (nhds A)) :
    Filter.Tendsto (fun i => ratio i*(2-K i)) f (nhds (2*A)) := by
  have constTwo : Filter.Tendsto (fun _ : I => (2 : ℝ)) f (nhds 2) :=
    tendsto_const_nhds
  simpa [mul_comm] using (commonScale.mul (constTwo.sub smallK))

/-- At fixed converted kinetic energy X, the observed converted squared
speed itself tends to 2 A X. -/
theorem fixed_physical_energy_limit {I : Type*} {f : Filter I}
    (K s b : I → ℝ) (A X : ℝ) (hs : ∀ i, 0 < s i)
    (fixedEnergy : ∀ i, s i*K i = X)
    (smallK : Filter.Tendsto K f (nhds 0))
    (commonScale : Filter.Tendsto (fun i => b i/s i) f (nhds A)) :
    Filter.Tendsto (fun i => b i*(2*K i-K i^2)) f (nhds ((2*A)*X)) := by
  have point : (fun i => b i*(2*K i-K i^2)) =
      (fun i => ((b i/s i)*(2-K i))*X) := by
    funext i
    rw [← fixedEnergy i]
    field_simp [(hs i).ne']
  rw [point]
  exact (refinement_limit K (fun i => b i/s i) A smallK commonScale).mul tendsto_const_nhds

private theorem linear_shell_at (R C L K : ℝ) (hR : 0 ≤ R) (hK : 0 < K)
    (reading : L*K = C*(1 - R^2/(R+K)^2)) :
    L*(R+K)^2 = C*(2*R+K) := by
  have he : 0 < R+K := by linarith
  field_simp [he.ne'] at reading
  have h : K*(L*(R+K)^2 - C*(2*R+K)) = 0 := by nlinarith only [reading]
  exact sub_eq_zero.mp ((mul_eq_zero.mp h).resolve_left hK.ne')

/-- In the nontrivial fixed-physical-energy continuation the limiting law is
v²=L K with one L=2A>0. Already two different positive physical energies
cannot agree with a single finite relativistic shell on this continuum. -/
theorem linear_continuum_excludes_two (R C L x y : ℝ) (hR : 0 ≤ R)
    (hL : 0 < L) (hx : 0 < x) (hxy : x < y)
    (rx : L*x = C*(1-R^2/(R+x)^2)) (ry : L*y = C*(1-R^2/(R+y)^2)) : False := by
  have first := linear_shell_at R C L x hR hx rx
  have last := linear_shell_at R C L y hR (lt_trans hx hxy) ry
  have h : L*(y-x)*(3*R^2+2*R*(x+y)+x*y) = 0 := by
    calc
      _ = (L*(R+y)^2)*(2*R+x) - (L*(R+x)^2)*(2*R+y) := by ring
      _ = 0 := by rw [first, last]; ring
  have hy : 0 < y := lt_trans hx hxy
  have hdiff : 0 < y-x := sub_pos.mpr hxy
  have hprod : 0 < L*(y-x)*(3*R^2+2*R*(x+y)+x*y) := by positivity
  exact hprod.ne' h

end LargeDefectCollider.BirthLongWave
