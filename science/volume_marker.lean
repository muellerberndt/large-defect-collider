import Mathlib.Data.Real.Basic
import Mathlib.Tactic.NormNum
import Mathlib.Tactic.Linarith
import Mathlib.Tactic.Ring

/-! Finite comparisons on the two retained components of a strict
weak singlet. a+ib is the unit-modulus pulse on the first occupied
eigenport. The balanced path comparator reads its complex overlap. -/
namespace ColliderNativeMarker

theorem common_column_overlap (a b : ℝ) :
    a/2+a/2=a ∧ b/2+b/2=b := by constructor <;> ring

theorem one_endpoint_overlap (a b : ℝ) :
    a/2+1/2=(a+1)/2 ∧ b/2+0/2=b/2 := by constructor <;> ring

theorem one_endpoint_visibility_squared (a b : ℝ) (unitPulse : a^2+b^2=1) :
    ((a+1)/2)^2+(b/2)^2=(1+a)/2 := by nlinarith [unitPulse]

theorem two_record_x_witness (a : ℝ) :
  (1-a)/4+(1-a)/4=(1-a)/2 ∧
  (1-a)/4+(1+a)/4=(1:ℝ)/2 := by constructor <;> ring

theorem opposite_z_subensembles (c : ℝ) :
    (1-c)/4+(1+c)/4=(1:ℝ)/2 ∧
    (1+c)/4-(1-c)/4=c/2 := by constructor <;> ring

theorem strong_marker_values :
    ((((-1:ℝ)+1)/2)^2+(0/2)^2=0) ∧ ((1-(-1:ℝ))/2=1) := by norm_num

end ColliderNativeMarker
