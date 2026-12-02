import Std

/- Exact integer contraction of two entangled birth pairs plus two independently
uniform weak spares. No guide field or motion of a remote station is used.
Index i lists FA, FB, spare A, spare B from most to least significant. -/
namespace Collider.MaterialRouting

def bit (i weight : Nat) := i / weight % 2

def alternating (a b : Nat) : Int := if a=b then 0 else if a=0 then 1 else -1

def birth (r i tab : Nat) : Int :=
  if i%4 = tab then
    alternating (r/2) (bit i 8) * alternating (bit i 4) (r%2)
  else 0

/-- The facing meter exchanges the stocks physically incident at the two
registered mouths. A missed route places an independent local spare there. -/
def exchange (missA missB : Bool) (i : Nat) : Nat :=
  let a := if missA then 2 else 8
  let b := if missB then 1 else 4
  if bit i a = bit i b then i else i ^^^ (a+b)

def post (missA missB anti : Bool) (r i spare : Nat) : Int :=
  birth r i spare + (if anti then -1 else 1) * birth r (exchange missA missB i) spare

def reduce (missA missB anti : Bool) (r c : Fin 4) : Int :=
  ((List.range 4).map fun spare =>
    ((List.range 16).map fun i =>
      post missA missB anti r i spare * post missA missB anti c i spare).sum).sum

def entry (r : Nat) : Int := alternating (r/2) (r%2)
def diagonal (r c : Fin 4) : Int := if r=c then 1 else 0

set_option maxRecDepth 16000 in
set_option maxHeartbeats 12000000 in
/-- Denominator sixty-four. Correct delivery yields singlet probability 1/4.
Any single missed stock or both misses leaves a uniform pair even on heralds.
The unconditional remote marginal and the facing pointer frequency coincide
in all four preparations. -/
theorem incident_stock_test :
    ∀ a b : Bool, ∀ r c : Fin 4,
      reduce a b true r c = (if a || b then 4*diagonal r c else 8*entry r*entry c) ∧
      reduce a b false r c + reduce a b true r c = 16*diagonal r c := by decide

end Collider.MaterialRouting
