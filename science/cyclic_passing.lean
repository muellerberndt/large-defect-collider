import Std
import Lean.Elab.Tactic.Omega

/-! A native cyclic-order meter on a finite reflecting loop of signed carriers.
The recorded word lists signed station readings in cyclic gateway order, omitting
vacancies. Each licensed stroke transports one carrier to a neighbouring vacancy.
The meter counts successive sign changes, including the reading across the seam.
Addresses in the concrete seven-station comparison come from the released L202
side-gate case. The finite proposition concerns this transport interface. -/

namespace Collider.CyclicPassing

def reading (word : List (Option Bool)) : List Bool := word.filterMap id

def jump (a b : Bool) : Nat := if a = b then 0 else 1

def through (start : Bool) (rest : List Bool) (finish : Bool) : Nat :=
  match rest with
  | [] => jump start finish
  | y :: ys => jump start y + through y ys finish

def meter : List Bool → Nat
  | [] => 0
  | x :: xs => through x xs x

theorem through_snoc (start endPoint close : Bool) (xs : List Bool) :
    through start (xs ++ [endPoint]) close =
      through start xs endPoint + jump endPoint close := by
  induction xs generalizing start with
  | nil => simp [through]
  | cons y ys ih => simp [through, ih, Nat.add_assoc]

theorem rotation_preserves_meter (x : Bool) (xs : List Bool) :
    meter (x :: xs) = meter (xs ++ [x]) := by
  cases xs with
  | nil => rfl
  | cons y ys => simp [meter, through, through_snoc, Nat.add_comm]

/-- Interior constructors cover either direction on any native neighbouring
pair. Seam constructors cover transport across the chosen origin of the ring. -/
inductive Hop : List (Option Bool) → List (Option Bool) → Prop
  | forward (p s : List (Option Bool)) (x : Bool) :
      Hop (p ++ some x :: none :: s) (p ++ none :: some x :: s)
  | backward (p s : List (Option Bool)) (x : Bool) :
      Hop (p ++ none :: some x :: s) (p ++ some x :: none :: s)
  | seamRight (middle : List (Option Bool)) (x : Bool) :
      Hop (some x :: (middle ++ [none])) (none :: (middle ++ [some x]))
  | seamLeft (middle : List (Option Bool)) (x : Bool) :
      Hop (none :: (middle ++ [some x])) (some x :: (middle ++ [none]))

theorem single_hop_preserves_reading (w v : List (Option Bool)) (licensed : Hop w v) :
    meter (reading w) = meter (reading v) := by
  cases licensed with
  | forward p s x => simp [reading]
  | backward p s x => simp [reading]
  | seamRight middle x => simpa [reading] using rotation_preserves_meter x (reading middle)
  | seamLeft middle x => simpa [reading] using (rotation_preserves_meter x (reading middle)).symm

inductive History : List (Option Bool) → List (Option Bool) → Prop
  | start (w) : History w w
  | append {w v u} (previous : History w v) (step : Hop v u) : History w u

theorem exact_history_preserves_reading (w v : List (Option Bool)) (journal : History w v) :
    meter (reading w) = meter (reading v) := by
  induction journal with
  | start => rfl
  | append previous step ih => exact ih.trans (single_hop_preserves_reading _ _ step)

theorem alternating_and_grouped_differ {w v : List (Option Bool)}
    (alt : meter (reading w) = 4) (group : meter (reading v) = 2) :
    ¬ History w v := by
  intro record
  have eq := exact_history_preserves_reading _ _ record
  omega

/-- The first six addresses are the catalogued cycle in order. Its fifth station
has one additional native gate to the seventh station (zero-based indices 4,6). -/
def addresses : List Nat :=
  [1431127786, 1431127797, 1431127805, 1431127802, 1431127781, 1431127789, 1431127783]

def gates : List (Nat × Nat) :=
  [(0,1),(1,2),(2,3),(3,4),(4,5),(5,0),(4,6)]

def directed : List (Nat × Nat) := gates ++ gates.map (fun p => (p.2,p.1))

abbrev W := List (Option Bool)

def flip? (w : W) (g : Nat × Nat) : Option W := do
  let (a,b) := g
  if !directed.contains g then failure
  let some carrier ← w[a]? | failure
  let target ← w[b]?
  if target.isSome then failure
  return (w.set a none).set b (some carrier)

def advance (w : W) (route : List (Nat × Nat)) : Option W :=
  route.foldlM flip? w

def initial : W := [none,some false,some true,some false,some true,none,none]
def finalWord : W := [none,some false,some true,none,some true,some false,none]

theorem four_measured_gateways_change_order :
    advance initial [(4,6),(3,4),(4,5),(6,4)] = some finalWord ∧
    meter (reading (initial.take 6)) = 4 ∧ meter (reading (finalWord.take 6)) = 2 ∧
    initial[6]? = some none ∧ finalWord[6]? = some none := by decide

def words : Nat → List W
  | 0 => [[]]
  | n+1 => [none,some true,some false].flatMap (fun q => (words n).map (q :: ·))

def initialAlternating (w : W) : Bool :=
  w[6]? == some none && w.count (some true) == 2 && w.count (some false) == 2 &&
  meter (reading (w.take 6)) == 4

def grouped (w : W) : Bool :=
  w[6]? == some none && meter (reading (w.take 6)) == 2

def canGroupWithin : Nat → W → Bool
  | 0, w => grouped w
  | n+1, w => grouped w || directed.any (fun g =>
      (flip? w g).any (fun v => canGroupWithin n v))

/-- Exhaust the seven ternary station readings. Among branch-empty preparations
with two carriers of each sign, the 30 alternating words all require four or
more licensed moves before a branch-empty grouped reading is available. -/
theorem three_strokes_never_suffice :
    ((words 7).filter initialAlternating).length = 30 ∧
    ((words 7).filter initialAlternating).any (canGroupWithin 3) = false := by native_decide

end Collider.CyclicPassing
