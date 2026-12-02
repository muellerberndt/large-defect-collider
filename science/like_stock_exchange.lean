import Mathlib.Data.Complex.Basic
import Mathlib.Algebra.BigOperators.Ring.Finset
import Mathlib.Algebra.Order.BigOperators.Group.Finset
import Mathlib.Tactic.Ring

/-! Two coherent six-pulse paths on a four-port star. Sharp tensor SWAP
acts by permuting the port word with coefficient one. The exterior-square
control reads the alternating two-column coefficient on the same ports. -/

namespace Collider.LikeStockExchange

inductive Edge | OA | OB | OC deriving DecidableEq
open Edge

structure Ports (α : Type*) where
  o : α
  a : α
  b : α
  c : α

def pulse {α : Type*} (edge : Edge) (p : Ports α) : Ports α :=
  match edge with
  | OA => ⟨p.a, p.o, p.b, p.c⟩
  | OB => ⟨p.b, p.a, p.o, p.c⟩
  | OC => ⟨p.c, p.a, p.b, p.o⟩

def run {α : Type*} (p : Ports α) (edges : List Edge) : Ports α :=
  edges.foldl (fun s e => pulse e s) p

def crossed : List Edge := [OA, OC, OB, OA, OC, OB]
def held : List Edge := [OA, OC, OC, OA, OB, OB]

def launch {α : Type*} (a b : α) : Ports (Option α) := ⟨none, some a, some b, none⟩

def outer {α : Type*} (edge : Edge) (p : Ports α) : α :=
  match edge with
  | OA => p.a
  | OB => p.b
  | OC => p.c

/-- Verify the two endpoint occupations at each pulse, before its swap. -/
def allVacancySwaps {α : Type*} (p : Ports (Option α)) : List Edge → Bool
  | [] => true
  | e :: rest =>
    (p.o.isSome != (outer e p).isSome) && allVacancySwaps (pulse e p) rest

theorem only_stock_against_vacancy {α : Type*} (a b : α) :
    allVacancySwaps (launch a b) crossed = true ∧
      allVacancySwaps (launch a b) held = true := ⟨rfl, rfl⟩

theorem two_pulses_at_each_edge (e : Edge) :
    crossed.count e = 2 ∧ held.count e = 2 := by cases e <;> decide

/-- The two original labelled stocks exchange on one arm; both vacancies
return to vacant ports. Retaining the labels distinguishes the histories. -/
theorem traced_routes {α : Type*} (a b : α) :
    run (launch a b) crossed = launch b a ∧
      run (launch a b) held = launch a b := ⟨rfl, rfl⟩

def armPhase (phase : Edge → ℂ) (edges : List Edge) : ℂ :=
  (edges.map phase).prod

/-- A scalar pulse phase depending only on the edge is common to both arms. -/
theorem matched_edge_phases (phase : Edge → ℂ) :
    armPhase phase crossed = armPhase phase held := by
  simp only [armPhase, crossed, held, List.map_cons, List.map_nil, List.prod_cons, List.prod_nil]
  ring

/-- The tensor permutation of a sharp basis word transports its amplitude.
Consequently the two arms have identical *complex coefficients* on the final
word when the input stocks are alike, including matched scalar edge phases. -/
def tensorArm {α : Type*} (phase : Edge → ℂ) (input : ℂ × Ports α)
    (edges : List Edge) : ℂ × Ports α :=
  (input.1 * armPhase phase edges, run input.2 edges)

theorem equal_sharp_arm_amplitudes {α : Type*} (a : α) (amplitude : ℂ)
    (phase : Edge → ℂ) :
    tensorArm phase (amplitude, launch a a) crossed =
      tensorArm phase (amplitude, launch a a) held := by
  unfold tensorArm
  rw [matched_edge_phases]
  rfl

/-- The coefficient of A∧B in two one-particle orbitals is their A,B minor. -/
def exteriorAB (u v : Ports ℂ) : ℂ := u.a * v.b - u.b * v.a

theorem exterior_relative_sign (u v : Ports ℂ) :
    exteriorAB (run u crossed) (run v crossed) =
      -exteriorAB (run u held) (run v held) := by
  change u.b * v.a - u.a * v.b = -(u.a * v.b - u.b * v.a)
  ring

theorem exterior_occupied_reference :
    let u : Ports ℂ := ⟨0, 1, 0, 0⟩
    let v : Ports ℂ := ⟨0, 0, 1, 0⟩
    exteriorAB (run u held) (run v held) = 1 ∧
      exteriorAB (run u crossed) (run v crossed) = -1 := by
  change (1 : ℂ) * 1 - 0 * 0 = 1 ∧ (0 : ℂ) * 0 - 1 * 1 = -1
  constructor <;> ring

/-- On a passive classical source word the matched marker contributes unit
overlap and a distinct orthogonal record contributes zero. Arbitrary classical
mixing preserves the interval [0,1]. Identical retained collars give one.
An active coherent interaction or a route-dependent phase is a different
instrument from this equality reader. -/
theorem passive_marker_overlap {W M : Type*} [DecidableEq M] (words : Finset W)
    (weight : W → ℝ) (heldMarker crossedMarker : W → M)
    (nonnegative : ∀ w ∈ words, 0 ≤ weight w) (normalized : ∑ w ∈ words, weight w = 1) :
    let overlap := ∑ w ∈ words, if heldMarker w = crossedMarker w then weight w else 0
    0 ≤ overlap ∧ overlap ≤ 1 ∧ ((∀ w ∈ words, heldMarker w = crossedMarker w) → overlap = 1) := by
  dsimp only
  constructor
  · apply Finset.sum_nonneg
    intro w hw
    split_ifs <;> first | exact nonnegative w hw | exact le_rfl
  constructor
  · rw [← normalized]
    apply Finset.sum_le_sum
    intro w hw
    split_ifs <;> first | exact le_rfl | exact nonnegative w hw
  · intro equalMarkers
    rw [← normalized]
    apply Finset.sum_congr rfl
    intro w hw
    simp [equalMarkers w hw]

/-- Each word may encode all ports, internal stocks and coherent dressing of
one whole block. Independent identical preparations have product amplitude
f(x)f(y). An ordinary rigid tensor SWAP exchanges the two full arguments;
it leaves every amplitude fixed and its overlap with the held arm is one.
This hypothesis imposes no factorization inside either block. -/
theorem identical_whole_block_exchange {W : Type*} (words : Finset W) (f : W → ℂ)
    (normalized : ∑ x ∈ words, star (f x) * f x = 1) :
    (∀ x y, f y * f x = f x * f y) ∧
    (∑ x ∈ words, ∑ y ∈ words, star (f x * f y) * (f y * f x)) = 1 := by
  constructor
  · intro x y
    exact mul_comm _ _
  · calc
      (∑ x ∈ words, ∑ y ∈ words, star (f x * f y) * (f y * f x)) =
          ∑ x ∈ words, ∑ y ∈ words, (star (f x) * f x) * (star (f y) * f y) := by
        apply Finset.sum_congr rfl
        intro x hx
        apply Finset.sum_congr rfl
        intro y hy
        rw [star_mul]
        ring
      _ = 1 := by
        simp_rw [← Finset.mul_sum, normalized, mul_one]
        exact normalized

/-- The nonzero sharp words of the strict weak singlet are ordered up/down
and down/up, with opposite amplitudes. A global phase is allowed. -/
def singletWords : Finset (Bool × Bool) := {(true, false), (false, true)}

def strictSinglet (q : ℂ) (word : Bool × Bool) : ℂ :=
  if word = (true, false) then q else if word = (false, true) then -q else 0

/-- Swapping two independently formed *whole* weak singlets preserves the
relative sign within each pair and gives unit overlap with the held path. -/
theorem two_whole_strict_singlets (q : ℂ) (hq : star q * q = 1 / 2) :
    (∑ x ∈ singletWords, ∑ y ∈ singletWords,
      star (strictSinglet q x * strictSinglet q y) * (strictSinglet q y * strictSinglet q x)) = 1 := by
  apply (identical_whole_block_exchange singletWords (strictSinglet q) ?_).2
  change (starRingEnd ℂ) q * q = 1 / 2 at hq
  simp [singletWords, strictSinglet, hq]
  ring

end Collider.LikeStockExchange
