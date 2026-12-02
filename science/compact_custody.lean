import Mathlib

/-! Complete registered coordinate swaps are permutations. Full transfer of
an unknown compact sector must move each original coordinate on which some
allowed preparation has nonzero amplitude. One use of a single cut edge
adds at most one of those coordinates to the target. -/

namespace Collider.CompactCustody

variable {V M : Type*} [DecidableEq V]

def arrivals (source : Finset V) (right : V → Bool) (p : Equiv.Perm V) : Finset V :=
  source.filter (fun i => right (p i) = true)

def bill (right : V → Bool) (e : V × V) : ℕ := if right e.1 = right e.2 then 0 else 1

def booked (right : V → Bool) : List (V × V) → ℕ
  | [] => 0
  | e :: rest => bill right e + booked right rest

def route (p : Equiv.Perm V) : List (V × V) → Equiv.Perm V
  | [] => p
  | e :: rest => route (p.trans (Equiv.swap e.1 e.2)) rest

private theorem same_side (right : V → Bool) (a b i : V)
    (own : right a = right b) : right (Equiv.swap a b i) = right i := by
  by_cases ha : i = a <;> by_cases hb : i = b <;> simp_all [Equiv.swap_apply_def]

private theorem new_arrival (right : V → Bool) (a b i : V)
    (reaches : right (Equiv.swap a b i) = true) :
    right i = true ∨ i = (if right a then b else a) := by
  by_cases ha : i = a <;> by_cases hb : i = b <;>
    cases hr : right a <;> simp_all [Equiv.swap_apply_def]

theorem one_gateway_adds_at_most_one (source : Finset V) (right : V → Bool)
    (p : Equiv.Perm V) (a b : V) :
    (arrivals source right (p.trans (Equiv.swap a b))).card ≤
    (arrivals source right p).card + bill right (a,b) := by
  by_cases equalSide : right a = right b
  · have fixed : arrivals source right (p.trans (Equiv.swap a b)) = arrivals source right p := by
      ext i
      simp [arrivals, same_side right a b (p i) equalSide]
    simp [fixed, bill, equalSide]
  · let incoming := p.symm (if right a then b else a)
    have contained : arrivals source right (p.trans (Equiv.swap a b)) ⊆
        insert incoming (arrivals source right p) := by
      intro i hi
      obtain ⟨mem, reached⟩ := Finset.mem_filter.mp hi
      rcases new_arrival right a b (p i) reached with old | fresh
      · exact Finset.mem_insert_of_mem (Finset.mem_filter.mpr ⟨mem,old⟩)
      · have identity : i = incoming := by simp [incoming, ← fresh]
        exact Finset.mem_insert.mpr (Or.inl identity)
    calc
      _ ≤ (insert incoming (arrivals source right p)).card := Finset.card_le_card contained
      _ ≤ (arrivals source right p).card + 1 := Finset.card_insert_le _ _
      _ = _ := by simp [bill,equalSide]

theorem cumulative_bound (source : Finset V) (right : V → Bool) (p : Equiv.Perm V)
    (schedule : List (V × V)) :
    (arrivals source right (route p schedule)).card ≤
    (arrivals source right p).card + booked right schedule := by
  induction schedule generalizing p with
  | nil => simp [route,booked]
  | cons e rest ih =>
    obtain ⟨a,b⟩ := e
    have one := one_gateway_adds_at_most_one source right p a b
    have after := ih (p.trans (Equiv.swap a b))
    simp only [route,booked]
    omega

omit [DecidableEq V] in
/-- An allowed ray with a nonzero coordinate supplies a test that would
fail full target custody if that original coordinate remained outside. -/
theorem full_custody_crosses_every_supported_coordinate
    (source : Finset V) (right : V → Bool) (p : Equiv.Perm V)
    (amplitude : M → V → ℂ) (coordinateWitness : ∀ i ∈ source, ∃ m, amplitude m i ≠ 0)
    (targetCustody : ∀ m j, right j = false → amplitude m (p.symm j) = 0) :
    arrivals source right p = source := by
  apply Finset.filter_eq_self.mpr
  intro i hi
  obtain ⟨m,active⟩ := coordinateWitness i hi
  cases h : right (p i)
  · have lost := targetCustody m (p i) h
    simp at lost
    exact (active lost).elim
  · rfl

/-- Every allowed interior swap costs zero and every crossing swap costs one.
In the declared single-gateway class this is exactly the gateway-use count. -/
theorem unknown_code_requires_support_size (source : Finset V) (right : V → Bool)
    (amplitude : M → V → ℂ) (coordinateWitness : ∀ i ∈ source, ∃ m, amplitude m i ≠ 0)
    (startsLeft : ∀ i ∈ source, right i = false) (schedule : List (V × V))
    (targetCustody : ∀ m j, right j = false →
        amplitude m ((route (Equiv.refl V) schedule).symm j) = 0) :
    source.card ≤ booked right schedule := by
  have initially : arrivals source right (Equiv.refl V) = ∅ := by
    ext i
    simp only [arrivals,Finset.mem_filter,Equiv.refl_apply,Finset.notMem_empty,iff_false]
    rintro ⟨mem,h⟩
    simp [startsLeft i mem] at h
  have finished :=  full_custody_crosses_every_supported_coordinate source right
    (route (Equiv.refl V) schedule) amplitude coordinateWitness targetCustody
  simpa [finished,initially] using cumulative_bound source right (Equiv.refl V) schedule

/-- On the certified native projector the maximally entangled code reference
has marginal coordinate probability 1/6 on each of the six supporting ports.
Every coordinate-preserving route therefore has the indicated measured bound. -/
theorem reference_target_occupation (source : Finset V) (right : V → Bool)
    (p : Equiv.Perm V) (schedule : List (V × V)) (weight : V → ℚ)
    (uniform : ∀ i ∈ source, weight i = (1:ℚ)/6)
    (initially : (arrivals source right p).card = 0) :
    ∑ i ∈ arrivals source right (route p schedule), weight i ≤ (booked right schedule : ℚ)/6 := by
  have count := cumulative_bound source right p schedule
  rw [initially,zero_add] at count
  have bound : ((arrivals source right (route p schedule)).card : ℚ) ≤ (booked right schedule : ℚ) :=
    by exact_mod_cast count
  calc
    _ = ∑ i ∈ arrivals source right (route p schedule), (1:ℚ)/6 :=
      Finset.sum_congr rfl (fun i hi => uniform i (Finset.mem_filter.mp hi).1)
    _ = ((arrivals source right (route p schedule)).card : ℚ)/6 := by
      simp [div_eq_mul_inv]
    _ ≤ _ := by linarith

end Collider.CompactCustody
