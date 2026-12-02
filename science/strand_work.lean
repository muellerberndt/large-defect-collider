import Lean.Elab.Tactic.Omega

/-! A finite work instrument for a strand of odd-incidence endpoints and
active native links. Weighing compares the storage pointer before and after
a preparation. All quantities are in calibrated integer store gaps. -/

namespace Collider.StrandWork

def preparation (endGap : Int) (links : List Int) : Int :=
  2*endGap + links.sum

/-- A fresh store records the work for one and two neighbouring uniform links.
The measurements uniquely recover both parameters. The doubled endpoint form
also makes divisibility of the observed increment testable. -/
theorem two_measured_lengths (endGap tension : Int) :
    preparation endGap [tension,tension] - preparation endGap [tension] = tension ∧
    2*preparation endGap [tension] - preparation endGap [tension,tension] = 2*endGap := by
  simp [preparation]
  omega

theorem same_work_fixes_gaps {a b c d : Int}
    (one : preparation a [b] = preparation c [d])
    (two : preparation a [b,b] = preparation c [d,d]) :
    a = c ∧ b = d := by
  simp [preparation] at one two
  omega

/-- A separate third link measures its excess over the calibrated homogeneous
prediction directly, including either sign. -/
theorem held_out_tension (g t held : Int) :
    preparation g [t,t,held] -
      (2*preparation g [t,t] - preparation g [t]) = held-t := by
  simp [preparation]
  omega

def payout (before after : Int) := before-after

/-- The connected three-link preparation has two terminal endpoints. The
separated outer links have four. The untouched outer tensions and ordinary
background cancel in the signed storage record. -/
theorem fission_fusion_readings (g left middle right background : Int) :
    payout (background+preparation g [left,middle,right])
      (background+preparation g [left]+preparation g [right]) = middle-2*g ∧
    payout (background+preparation g [left]+preparation g [right])
      (background+preparation g [left,middle,right]) = 2*g-middle := by
  simp [preparation,payout]
  omega

theorem same_preparation_and_its_inverse (a b : Int) :
    payout a b + payout b a = 0 ∧ ¬ (0 < payout a b ∧ 0 < payout b a) := by
  simp [payout]
  omega

theorem different_preparations_release :
    payout (preparation 1 [1,4,1]) (preparation 1 [1]+preparation 1 [1]) = 2 ∧
    payout (preparation 1 [1]+preparation 1 [1]) (preparation 1 [1,1,1]) = 1 := by decide

end Collider.StrandWork
