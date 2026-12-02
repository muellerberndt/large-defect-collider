import Mathlib.Analysis.SpecialFunctions.ExpDeriv
import Mathlib.Analysis.SpecialFunctions.Log.Deriv
import Mathlib.Analysis.Calculus.Deriv.Mul
import Mathlib.Tactic.FieldSimp
import Mathlib.Tactic.Ring

/-! Calibration theorems for a finite ensemble of comparable terminal energy
readings. A recorded transport sector retains its preparation weight during
the thermostat scan. Energy is in the calibrated graph meter's units and
Boltzmann's constant is one. Entropy in this file uses natural logarithms. -/

namespace Collider.SectorCalorimetry
open scoped BigOperators

section Single
variable {ι : Type*} [Fintype ι] [Nonempty ι]

noncomputable def weight (e : ℝ) (b : ℝ) := Real.exp (-b * e)
noncomputable def z (e : ι → ℝ) (b : ℝ) := ∑ i, weight (e i) b
noncomputable def first (e : ι → ℝ) (b : ℝ) := ∑ i, e i * weight (e i) b
noncomputable def second (e : ι → ℝ) (b : ℝ) := ∑ i, e i ^ 2 * weight (e i) b
noncomputable def energy (e : ι → ℝ) (b : ℝ) := first e b / z e b
noncomputable def variance (e : ι → ℝ) (b : ℝ) := second e b / z e b - (energy e b)^2
noncomputable def probability (e : ι → ℝ) (b : ℝ) (i : ι) := weight (e i) b / z e b
noncomputable def entropy (e : ι → ℝ) (b : ℝ) := Real.log (z e b) + b * energy e b
noncomputable def shannon (e : ι → ℝ) (b : ℝ) := - ∑ i, probability e b i * Real.log (probability e b i)

theorem z_pos (e : ι → ℝ) (b : ℝ) : 0 < z e b :=
  Finset.sum_pos (fun _ _ => Real.exp_pos _) Finset.univ_nonempty

theorem probability_sums_to_one (e : ι → ℝ) (b : ℝ) :
    ∑ i, probability e b i = 1 := by
  simp only [probability, div_eq_mul_inv, ← Finset.sum_mul]
  change z e b * (z e b)⁻¹ = 1
  exact mul_inv_cancel₀ (z_pos e b).ne'

omit [Nonempty ι] in
theorem measured_mean (e : ι → ℝ) (b : ℝ) :
    ∑ i, e i * probability e b i = energy e b := by
  simp only [probability, div_eq_mul_inv, ← mul_assoc, ← Finset.sum_mul, energy, first]

omit [Nonempty ι] in
/-- Uniformity among the configurations in an energy bin licenses the
degeneracy correction from the finite spectrum to a terminal word law. -/
theorem energy_bin_probability (e : ι → ℝ) (b level : ℝ)
    (bin : Finset ι) (agreement : ∀ i ∈ bin, e i = level) :
    ∑ i ∈ bin, probability e b i = (bin.card : ℝ) * (weight level b / z e b) := by
  calc
    _ = ∑ _i ∈ bin, (weight level b / z e b) := Finset.sum_congr rfl
      (fun i hi => by rw [probability, agreement i hi])
    _ = _ := by simp

theorem variance_is_measured_spread (e : ι → ℝ) (b : ℝ) :
    ∑ i, (e i - energy e b)^2 * probability e b i = variance e b := by
  have secondMoment : ∑ i, e i^2 * probability e b i = second e b / z e b := by
    simp only [probability,div_eq_mul_inv,← mul_assoc,← Finset.sum_mul,second]
  have expansion (i : ι) : (e i - energy e b)^2 * probability e b i =
      e i^2 * probability e b i - (2 * energy e b) * (e i * probability e b i) +
      (energy e b)^2 * probability e b i := by ring
  simp only [expansion,Finset.sum_add_distrib,Finset.sum_sub_distrib,← Finset.mul_sum,
    secondMoment,measured_mean,probability_sums_to_one,mul_one,variance]
  ring

theorem shift_weight (e c b : ℝ) : weight (e+c) b = weight e b * weight c b := by
  simp [weight,mul_add,Real.exp_add]

omit [Nonempty ι] in
theorem shift_partition (e : ι → ℝ) (b c : ℝ) :
    z (fun i => e i + c) b = z e b * weight c b := by
  simp only [z,shift_weight,Finset.sum_mul]

/-- Every terminal word has the same canonical reading after an arbitrary
change of the energy zero within its conserved sector. -/
theorem shift_preserves_probability (e : ι → ℝ) (b c : ℝ) (i : ι) :
    probability (fun j => e j + c) b i = probability e b i := by
  rw [probability,probability,shift_weight,shift_partition]
  have hc : weight c b ≠ 0 := (Real.exp_pos _).ne'
  field_simp [(z_pos e b).ne',hc]

theorem shift_preserves_every_transfer (before after c : ℝ) :
    (before+c) - (after+c) = before-after := by ring

theorem sector_zero_changes_mean (e : ι → ℝ) (b c : ℝ) :
    energy (fun i => e i + c) b = energy e b + c := by
  rw [← measured_mean,← measured_mean]
  simp only [shift_preserves_probability,add_mul,Finset.sum_add_distrib,← Finset.mul_sum,
    probability_sums_to_one,mul_one]

theorem entropy_is_shannon (e : ι → ℝ) (b : ℝ) : entropy e b = shannon e b := by
  classical
  have logarithm (i : ι) : Real.log (probability e b i) = -b * e i - Real.log (z e b) := by
    rw [probability, weight, Real.log_div (Real.exp_pos _).ne' (z_pos e b).ne', Real.log_exp]
  unfold shannon
  simp only [logarithm]
  have termwise (i : ι) : probability e b i * (-b * e i - Real.log (z e b)) =
      (-b) * (e i * probability e b i) - probability e b i * Real.log (z e b) := by ring
  simp only [termwise, Finset.sum_sub_distrib, ← Finset.mul_sum, ← Finset.sum_mul,
    measured_mean,probability_sums_to_one,one_mul,entropy]
  ring

theorem shift_preserves_entropy (e : ι → ℝ) (b c : ℝ) :
    entropy (fun i => e i + c) b = entropy e b := by
  rw [entropy_is_shannon,entropy_is_shannon]
  simp only [shannon,shift_preserves_probability]

theorem weightD (e b : ℝ) : HasDerivAt (weight e) (-e * weight e b) b := by
  change HasDerivAt (fun t => Real.exp (-t*e)) (-e*Real.exp (-b*e)) b
  simpa [mul_comm,id_eq] using (((hasDerivAt_id b).neg.mul_const e).exp)

omit [Nonempty ι] in
theorem zD (e : ι → ℝ) (b : ℝ) : HasDerivAt (z e) (-(first e b)) b := by
  have h := HasDerivAt.fun_sum (u := Finset.univ) (fun i _ => weightD (e i) b)
  simpa [z,first,neg_mul,Finset.sum_neg_distrib] using h

omit [Nonempty ι] in
theorem firstD (e : ι → ℝ) (b : ℝ) : HasDerivAt (first e) (-(second e b)) b := by
  have h := HasDerivAt.fun_sum (u := Finset.univ) (fun i _ => (weightD (e i) b).const_mul (e i))
  change HasDerivAt (fun t => ∑ i, e i * weight (e i) t) _ b
  convert h using 1
  unfold second
  rw [← Finset.sum_neg_distrib]
  apply Finset.sum_congr rfl
  intro i _
  ring

/-- A thermostat change measures minus the energy variance inside the same
recorded transport sector. -/
theorem energyD (e : ι → ℝ) (b : ℝ) : HasDerivAt (energy e) (-(variance e b)) b := by
  have h := (firstD e b).div (zD e b) (z_pos e b).ne'
  change HasDerivAt (fun t => first e t / z e t) _ _
  convert h using 1
  unfold variance energy
  field_simp [(z_pos e b).ne']
  ring

theorem entropyD (e : ι → ℝ) (b : ℝ) : HasDerivAt (entropy e) (-(b*variance e b)) b := by
  have h := ((zD e b).log (z_pos e b).ne').add ((hasDerivAt_id b).mul (energyD e b))
  change HasDerivAt (fun t => Real.log (z e t) + t * energy e t) _ _
  convert h using 1
  unfold energy
  simp [id_eq]
  ring

end Single
section Mixture
variable {σ : Type*} [Fintype σ] {ι : σ → Type*} [∀ s, Fintype (ι s)] [∀ s, Nonempty (ι s)]
variable (w : σ → ℝ) (e : (s : σ) → ι s → ℝ)

noncomputable def meanEnergy (b : ℝ) := ∑ s, w s * energy (e s) b
noncomputable def withinVariance (b : ℝ) := ∑ s, w s * variance (e s) b
noncomputable def joinedEntropy (b : ℝ) :=
  -(∑ s, w s * Real.log (w s)) + ∑ s, w s * entropy (e s) b

theorem mixed_energy_response (b : ℝ) :
    HasDerivAt (meanEnergy w e) (-(withinVariance w e b)) b := by
  have h := HasDerivAt.fun_sum (u := Finset.univ) (fun s _ => (energyD (e s) b).const_mul (w s))
  simpa [meanEnergy,withinVariance,mul_neg,Finset.sum_neg_distrib] using h

theorem mixed_entropy_response (b : ℝ) :
    HasDerivAt (joinedEntropy w e) (-(b*withinVariance w e b)) b := by
  have h := HasDerivAt.fun_sum (u := Finset.univ) (fun s _ => (entropyD (e s) b).const_mul (w s))
  have termwise (s : σ) : w s * -(b * variance (e s) b) = - (b * (w s * variance (e s) b)) := by ring
  have derivs := h.const_add (-(∑ s, w s * Real.log (w s)))
  simpa only [joinedEntropy, withinVariance,termwise,Finset.sum_neg_distrib,← Finset.mul_sum] using derivs

/-- Once a nonzero thermal response has been observed on a fixed mixture, the
entropy response divided by the energy response yields the inverse temperature. -/
theorem entropy_energy_ratio (b : ℝ) (responsive : withinVariance w e b ≠ 0) :
    deriv (joinedEntropy w e) b / deriv (meanEnergy w e) b = b := by
  rw [(mixed_entropy_response w e b).deriv,(mixed_energy_response w e b).deriv]
  field_simp [responsive]

end Mixture
end Collider.SectorCalorimetry
