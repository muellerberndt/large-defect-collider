import Mathlib

/-! The five-regular twelve-port carrier consists of six opposite pairs.
Each vertex sees exactly one neighbor in every other pair. Twice applying
adjacency multiplies every antipodal difference by five. These finite
identities explain the entire adjacency-minus-one sector. -/

namespace Collider.CompactAntipodal

abbrev Port := Fin 12
abbrev Axis := Fin 6

def axis : Port → Axis := ![0,1,1,0,2,3,3,2,4,5,5,4]
def opposite : Port → Port := ![3,2,1,0,7,6,5,4,11,10,9,8]
def near : Port → List Port :=
  ![[1,5,7,10,11],[0,5,7,8,9],[3,4,6,10,11],[2,4,6,8,9],
    [2,3,5,9,11],[0,1,4,9,11],[2,3,7,8,10],[0,1,6,8,10],
    [1,3,6,7,9],[1,3,4,5,8],[0,2,6,7,11],[0,2,4,5,10]]

def adjacency : Matrix Port Port ℤ := fun i j => if j ∈ near i then 1 else 0
def liftPair : Matrix Port Axis ℤ := fun v i => if axis v = i then 1 else 0
def flip : Matrix Port Port ℤ := fun i j => if opposite i = j then 1 else 0
def minusPair : Matrix Port Port ℤ := 1 - flip
def pairAdjacency : Matrix Axis Axis ℤ := fun i j => if i = j then 0 else 1

/-- Checked at all 72 vertex/pair interfaces. -/
theorem six_pair_quotient : adjacency * liftPair = liftPair * pairAdjacency := by native_decide
/-- Checked at all 144 vertex/port interfaces. -/
theorem squared_odd_sector : minusPair * (adjacency * adjacency) = (5:ℤ) • minusPair := by
  native_decide
theorem every_opposite_pair_is_two : ∀ v, v ≠ opposite v ∧ opposite (opposite v) = v
    ∧ axis (opposite v) = axis v := by native_decide

/-- General readout implication over complex amplitudes. An adjacency
minus-one source has identically zero antipodal differences whenever the
odd-sector identity is satisfied. -/
theorem minus_one_is_even {X : Type*} [AddCommGroup X] [Module ℂ X]
    (A : X →ₗ[ℂ] X) (difference : X →ₗ[ℂ] ℂ) (v : X)
    (odd : ∀ x, difference (A (A x)) = 5 * difference x)
    (eigen : A v = -v) : difference v = 0 := by
  have h := odd v
  rw [eigen, map_neg, eigen, neg_neg] at h
  linear_combination (norm := ring_nf) -(1/4:ℂ)*h

/-- In the antipode-even quotient all other pair values are compared.
A zero-sum preparation has exactly eigenvalue minus one at each pair. -/
theorem even_zero_sum_gives_minus_one {I : Type*} [Fintype I] [DecidableEq I]
    (amplitude : I → ℂ) (total : ∑ i, amplitude i = 0) (read : I) :
    ∑ i ∈ Finset.univ.erase read, amplitude i = -amplitude read := by
  have split := Finset.sum_erase_add (s:=Finset.univ) (f:=amplitude) (Finset.mem_univ read)
  rw [total] at split
  linear_combination split

theorem minus_one_forces_zero_pair_sum {I : Type*} [Fintype I] [DecidableEq I]
    (amplitude : I → ℂ) (read : I)
    (eigen : ∑ i ∈ Finset.univ.erase read, amplitude i = -amplitude read) :
    ∑ i, amplitude i = 0 := by
  rw [← Finset.sum_erase_add (s:=Finset.univ) (f:=amplitude) (Finset.mem_univ read),eigen]
  simp

end Collider.CompactAntipodal
