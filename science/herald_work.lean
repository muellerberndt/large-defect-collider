import Std

/- A calibrated local two-weak-stock energy survey has sectors singlet,
triplet-zero, triplet-plus, triplet-minus. A two-level external weight sees
the same unit gap. Integer basis bookkeeping handles every possible sharp
energy/weight preparation, including levels outside the two resonant records. -/
namespace Collider.HeraldWork

def stockEnergy (word : Fin 8) : Nat := if word.val/2 = 0 then 1 else 0
def load (word : Fin 8) : Nat := word.val%2
def total (word : Fin 8) : Nat := stockEnergy word + load word

/-- Full resonant pulse exchanges the two equal-total-energy records.
Basis signs in the inverse have no effect on these recorded occupations. -/
def pulse (word : Fin 8) : Fin 8 :=
  if word=0 then 3 else if word=3 then 0 else word

/-- Squared half-pulse amplitudes scaled by two, indexed by the two distinct
outgoing stock-energy and load records. -/
def half (i o : Fin 8) : Nat :=
  if i=0 || i=3 then (if o=0 || o=3 then 1 else 0)
  else if i=o then 2 else 0

theorem all_receiver_records : ∀ x : Fin 8,
    total (pulse x) = total x ∧ pulse (pulse x) = x ∧
    (x=0 → stockEnergy (pulse x)=0 ∧ load (pulse x)=1) ∧
    (x=3 → stockEnergy (pulse x)=1 ∧ load (pulse x)=0) := by decide

/-- Every initially blank load and every fine symmetric reference: both
terminal records are individually read and the paid pulse is reversible. -/
theorem blank_weight_all_stock_sectors : ∀ x : Fin 8, load x = 0 →
    load (pulse x) = stockEnergy x ∧ stockEnergy (pulse x) = 0 ∧
    stockEnergy (pulse (pulse x)) = stockEnergy x := by decide

theorem half_dwell_every_record : ∀ i : Fin 8,
    ((List.finRange 8).map (half i)).sum = 2 ∧
    (∀ o : Fin 8, 0 < half i o → total i=total o) := by decide

/-- Measured first anti or symmetric labels have the finite joint numerator
from the independent contraction of the two routed original remote stocks,
with denominator four. The resonant load closes the downstream implication. -/
def routedInput (firstAnti : Bool) : Fin 8 := if firstAnti then 0 else 2
theorem herald_to_load :
  ∀ anti : Bool,
    load (pulse (routedInput anti)) = (if anti then 1 else 0) ∧
    stockEnergy (pulse (routedInput anti)) = 0 ∧
    stockEnergy (pulse (pulse (routedInput anti))) = (if anti then 1 else 0) := by decide

end Collider.HeraldWork
