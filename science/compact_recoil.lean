import Mathlib

/-! A potential applied uniformly to every port in each cell preserves that
cell's compact eigenspace. Every free exposure has scalar action there.
Repeated exposures accumulate a phase and preserve all local occupation
records, including after a sign reversal or a common mode shift. -/

namespace Collider.CompactRecoil

variable {X : Type*} [NormedAddCommGroup X] [NormedSpace ℂ X]

theorem cellwise_scalar_gradient (H potential : X →L[ℂ] X) (mode : X) (e v : ℂ)
    (free : H mode = e • mode) (scalar : potential mode = v • mode) :
    (H+potential) mode = (e+v) • mode := by simp [free,scalar,add_smul]

private theorem eigen_powers (H : X →L[ℂ] X) (mode : X) (e z : ℂ)
    (eigen : H mode = e • mode) (n : ℕ) : ((z • H)^n) mode = (z*e)^n • mode := by
  induction n with
  | zero => simp
  | succ n ih =>
    rw [pow_succ', ContinuousLinearMap.mul_apply,ContinuousLinearMap.smul_apply,ih,
      map_smul,eigen,smul_smul,smul_smul,pow_succ']
    congr 1
    ring

theorem free_exposure_of_mode [CompleteSpace X] (H : X →L[ℂ] X) (mode : X) (e z : ℂ)
    (eigen : H mode = e • mode) :
    (NormedSpace.exp (z • H)) mode = Complex.exp (z*e) • mode := by
  let read := (ContinuousLinearMap.apply ℂ X) mode
  change read (NormedSpace.exp (z • H)) = _
  rw [NormedSpace.exp_eq_tsum ℂ,read.map_tsum (NormedSpace.expSeries_summable' (𝕂:=ℂ) (z • H))]
  rw [Complex.exp_eq_exp_ℂ,NormedSpace.exp_eq_tsum ℂ]
  rw [← (NormedSpace.expSeries_summable' (𝕂:=ℂ) (z*e)).tsum_smul_const mode]
  apply tsum_congr
  intro n
  simp only [map_smul,smul_eq_mul]
  change _ • (((z • H)^n) mode) = _
  rw [eigen_powers H mode e z eigen,smul_smul]

noncomputable def evolve (terms : List (X →L[ℂ] X)) (x : X) : X :=
  terms.foldl (fun s op => op s) x

/-- Interchanging the phases at every exposure leaves spatial occupation
unchanged. This includes arbitrary piecewise scalar fields and reversal. -/
theorem finite_phase_history (terms : List (X →L[ℂ] X)) (mode : X)
    (each : ∀ T ∈ terms, ∃ q : ℂ, ‖q‖ = 1 ∧ T mode = q • mode) (start : ℂ) :
    ∃ phase : ℂ, ‖phase‖ = 1 ∧ evolve terms (start • mode) = (phase*start) • mode := by
  induction terms generalizing start with
  | nil => exact ⟨1,by simp,by simp [evolve]⟩
  | cons head rest ih =>
    obtain ⟨q,unit,headMode⟩ := each head (by simp)
    obtain ⟨r,run,tailMode⟩ := ih (fun op h => each op (by simp [h])) (start*q)
    refine ⟨r*q,by simp [run,unit],?_⟩
    change evolve rest (head (start • mode)) = _
    rw [map_smul,headMode,smul_smul,tailMode]
    congr 1
    ring

theorem every_real_field_exposure_is_unit [CompleteSpace X] (H : X →L[ℂ] X) (mode : X) (e t : ℝ)
    (eigen : H mode = (e:ℂ) • mode) :
    ∃ q : ℂ, ‖q‖ = 1 ∧ (NormedSpace.exp ((-Complex.I*(t:ℂ)) • H)) mode = q • mode := by
  let q := Complex.exp ((-Complex.I*(t:ℂ))*(e:ℂ))
  refine ⟨q,?_,free_exposure_of_mode H mode e (-Complex.I*(t:ℂ)) eigen⟩
  simp [q, Complex.norm_exp,Complex.mul_re,Complex.mul_im]

/-- A port samples at most one of the two disjoint modes. The two independent
phase factors therefore preserve every such port's original occupation. -/
theorem disjoint_port_record (meter : X →L[ℂ] ℂ) (a b : X) (left right u v : ℂ)
    (separate : meter a = 0 ∨ meter b = 0) (unitU : ‖u‖=1) (unitV : ‖v‖=1) :
    ‖meter ((u*left) • a + (v*right) • b)‖^2 = ‖meter (left • a + right • b)‖^2 := by
  rcases separate with ha | hb
  · simp [ha,unitV,mul_assoc]
  · simp [hb,unitU,mul_assoc]

/-- A finite nonzero impulse-response mass cannot match a declared nonzero
force together with zero acceleration in a protocol assuming F=m·a. -/
theorem zero_acceleration_blocks_finite_response (gradient mass acceleration : ℝ)
    (commanded : gradient ≠ 0) (stationary : acceleration = 0) :
    gradient ≠ mass * acceleration := by simpa [stationary] using commanded

end Collider.CompactRecoil
