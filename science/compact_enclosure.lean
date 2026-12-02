import Mathlib

/-! A passive fixed shell surveys relative one-stock occupations and the
signed eigenoutcomes of individual oriented crossing currents. Two disjoint
mouth-dark modes avoiding that shell give identical zeros in these records. -/

namespace Collider.CompactEnclosure

def port (z : ℂ) : ℝ := Complex.normSq z
noncomputable def outward (a b : ℂ) : ℝ := Complex.normSq (a-Complex.I*b)/2
noncomputable def inward (a b : ℂ) : ℝ := Complex.normSq (a+Complex.I*b)/2

theorem vacuum_port : port 0 = 0 := by simp [port]
theorem vacuum_current : outward 0 0 = 0 ∧ inward 0 0 = 0 := by simp [outward,inward]

/-- The signed mean of the two outcomes measures the directed current
Im(conj(a)b). The two controls change its sign at the same gate. -/
theorem mean_current (a b : ℂ) :
    (outward a b-inward a b)/2 = (star a*b).im := by
  simp [outward,inward,Complex.normSq_apply,Complex.mul_re,Complex.mul_im]
  ring

theorem bright_outward (r : ℝ) (balanced : r*r=1/2) :
    outward (r:ℂ) (Complex.I*(r:ℂ))=1 ∧ inward (r:ℂ) (Complex.I*(r:ℂ))=0 := by
  constructor
  · simp [outward,Complex.normSq_apply,Complex.mul_re,Complex.mul_im]
    nlinarith
  · simp [inward,Complex.normSq_apply,Complex.mul_re,Complex.mul_im]

theorem passive_records_agree {V : Type*} (shell : Set V) (inside outside : V → ℂ)
    (d1 : ∀ p ∈ shell, inside p=0) (d2 : ∀ p ∈ shell, outside p=0)
    (a b : V) (ha : a ∈ shell) (hb : b ∈ shell) :
    port (inside a)=port (outside a) ∧
    outward (inside a) (inside b)=outward (outside a) (outside b) ∧
    inward (inside a) (inside b)=inward (outside a) (outside b) := by
  simp only [d1 a ha,d2 a ha,d1 b hb,d2 b hb,and_self]

theorem specified_record_cannot_identify_home {R : Type*} (left right : R) (same : left=right)
    (decoder : R → Bool) : ¬ (decoder left=true ∧ decoder right=false) := by
  rw [same];simp

end Collider.CompactEnclosure
