import Mathlib

/-! Initially only the two verified external mouth coordinates have support.
The material audit supplies the ten distinct internal edges. The native weak
singlet, the symmetric control and a recorded end have signed coherences
s = -1, 1 and 0 respectively. -/

namespace Collider.BirthExchange

noncomputable def seamEnergy (s k : ℝ) : ℝ := (1 - s * Real.cos k) / 2
noncomputable def totalEnergy (s k : ℝ) : ℝ := 10 / 4 + seamEnergy s k
noncomputable def seamCurrent (s k : ℝ) : ℝ := s * Real.sin k / 2

theorem native_birth_weight : totalEnergy (-1) 0 = 7 / 2 := by
  norm_num [totalEnergy, seamEnergy]

theorem same_occupations (s : ℝ) : totalEnergy s 0 = 3 - s / 2 := by
  simp [totalEnergy, seamEnergy]; ring

theorem opposite_pulses (s k : ℝ) :
    seamCurrent s k - seamCurrent s (-k) = s * Real.sin k := by
  simp [seamCurrent]; ring

theorem energy_differential_is_current (s k : ℝ) :
    HasDerivAt (totalEnergy s) (seamCurrent s k) k := by
  unfold totalEnergy seamEnergy seamCurrent
  convert (hasDerivAt_const k (10 / 4 : ℝ)).add
    (((hasDerivAt_const k (1 : ℝ)).sub ((Real.hasDerivAt_cos k).const_mul s)).div_const 2) using 1
  ring

theorem sign_of_birth_curvature :
    HasDerivAt (seamCurrent (-1)) (-(1/2 : ℝ)) 0 := by
  unfold seamCurrent
  convert ((Real.hasDerivAt_sin (0:ℝ)).const_mul (-1)).div_const 2 using 1
  norm_num

theorem positive_energy_variance (self norm2 : ℝ) (first : self = 7/2)
    (second : norm2 = (7/2:ℝ)^2 + 10/8) : norm2 - self ^ 2 = 5/4 := by
  rw [first, second]; norm_num

end Collider.BirthExchange
