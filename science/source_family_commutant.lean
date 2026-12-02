import Mathlib

/-! # Protected internal labels on a connected one-stock vacancy guide

The entries of X have two position and two internal indices. The position
effects and a spin-independent hopping Hamiltonian act on position. A local
current acts on its own internal block. These theorems concern conserved
operators commuting with the stated readouts on this construction.
-/
namespace LargeDefectCollider.SourceFamilyCommutant

variable {S V L : Type*} [Fintype S] [DecidableEq S]
abbrev StockOp (S V : Type*) := S → S → V → V → ℂ

def readsPosition (X : StockOp S V) : Prop :=
  ∀ r i j a b, (if i = r then X i j a b else 0) =
    (if j = r then X i j a b else 0)

def commutesWithHopping (H : S → S → ℂ) (X : StockOp S V) : Prop :=
  ∀ i j a b, (∑ s, H s j * X i s a b) = ∑ s, H i s * X s j a b

omit [Fintype S] in
theorem off_site_zero (X : StockOp S V) (pos : readsPosition X)
    (i j : S) (different : i ≠ j) (a b : V) : X i j a b = 0 := by
  simpa [Ne.symm different] using pos i i j a b

theorem same_on_edge (H : S → S → ℂ) (X : StockOp S V)
    (pos : readsPosition X) (hop : commutesWithHopping H X)
    (i j : S) (edge : H i j ≠ 0) (a b : V) : X i i a b = X j j a b := by
  have atEdge := hop i j a b
  have lhs : (∑ s, H s j * X i s a b) = H i j * X i i a b := by
    apply Finset.sum_eq_single i
    · intro s _ different
      rw [off_site_zero X pos i s different.symm a b, mul_zero]
    · simp
  have rhs : (∑ s, H i s * X s j a b) = H i j * X j j a b := by
    apply Finset.sum_eq_single j
    · intro s _ different
      rw [off_site_zero X pos s j different a b, mul_zero]
    · simp
  rw [lhs, rhs] at atEdge
  exact mul_left_cancel₀ edge atEdge

theorem same_on_connected_guide (H : S → S → ℂ) (X : StockOp S V)
    (pos : readsPosition X) (hop : commutesWithHopping H X) (root site : S)
    (path : Relation.ReflTransGen (fun i j => H i j ≠ 0) root site)
    (a b : V) : X root root a b = X site site a b := by
  induction path with
  | refl => rfl
  | tail prev edge ih => exact ih.trans (same_on_edge H X pos hop _ _ edge a b)

/-- Matrix units within each generated current block suffice. The commuting
condition is the i,j entry of B E(u,v) = E(u,v) B. -/
def readsInternalUnits [DecidableEq V] (sector : V → L) (B : V → V → ℂ) : Prop :=
  ∀ u v, sector u = sector v → ∀ i j,
    (if j = v then B i u else 0) = (if i = u then B v j else 0)

theorem scalar_per_internal_sector [DecidableEq V] (sector : V → L) (B : V → V → ℂ)
    (comm : readsInternalUnits sector B) :
    (∀ i j, i ≠ j → B i j = 0) ∧ (∀ i j, sector i = sector j → B i i = B j j) := by
  constructor
  · intro i j different
    simpa [different] using comm j j rfl i j
  · intro i j same
    simpa using comm i j same i j

/-- Once the weak block acts by a single scalar, its only idempotents are
the zero and full projectors. -/
theorem scalar_projector (z : ℂ) (idem : z*z = z) : z = 0 ∨ z = 1 := by
  have factored : z*(z-1) = 0 := by linear_combination idem
  exact (mul_eq_zero.mp factored).imp_right sub_eq_zero.mp

end LargeDefectCollider.SourceFamilyCommutant
