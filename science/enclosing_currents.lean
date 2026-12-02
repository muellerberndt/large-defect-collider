import Lean.Elab.Tactic.Omega

/-! Local continuity on the three sharp observer loads. Each directed current
comes from the pre-service load of its reporting endpoint and the strict receipt.
Inside/outside membership is fixed by the observers' declared screen region. -/

namespace ReciprocalSeam.EnclosingCurrents

inductive Load | vacant | single | double deriving DecidableEq
def amount : Load → Int | .vacant => 0 | .single => 1 | .double => 2
def strict (enabled : Bool) (a b : Load) : Bool :=
  enabled && ((a == .double && b == .vacant) || (a == .vacant && b == .double))
def after (enabled : Bool) (a b : Load) : Load := if strict enabled a b then .single else a
def outward (enabled : Bool) (a b : Load) : Int := if strict enabled a b then amount a - 1 else 0
def select (inside : Bool) (x : Int) : Int := if inside then x else 0

theorem reciprocal (enabled : Bool) (a b : Load) :
    outward enabled a b = -outward enabled b a := by
  cases enabled <;> cases a <;> cases b <;> decide

theorem boundary_reading (enabled insideA insideB : Bool) (a b : Load) :
    (select insideA (amount (after enabled a b)) + select insideB (amount (after enabled b a))) -
    (select insideA (amount a) + select insideB (amount b)) =
    (select insideB (outward enabled a b) - select insideA (outward enabled a b)) := by
  cases enabled <;> cases insideA <;> cases insideB <;> cases a <;> cases b <;> decide

theorem paired_withdrawal (qa qb qa' qb' ja jb : Int)
    (archived : qa' - qa = ja) (controlled : qb' - qb = jb) :
    (qb' - qa') - (qb - qa) = jb - ja := by omega

/-- Compare a whole ordered sequence of boundary receipts with the endpoint
regional readings. The hypotheses are exactly the adjacency and local meter
equalities, and any finite number of registered services is allowed. -/
inductive Journal : Int → List Int → Int → Prop
  | empty (q : Int) : Journal q [] q
  | step {q middle last flux : Int} {rest : List Int} :
      middle - q = flux → Journal middle rest last → Journal q (flux :: rest) last

theorem enclosed_reading {first last : Int} {receipts : List Int}
    (history : Journal first receipts last) : last - first = receipts.sum := by
  induction history with
  | empty q => simp
  | step h _ ih => simp; omega

/-- A pair with identical entire remote journals and distinct native home
readings closes the obstruction premise for every deterministic decoder of
those remote records on a domain containing the two preparations. -/
theorem no_remote_home_decoder {Preparation Journal Reading : Type}
    (remote : Preparation → Journal) (home : Preparation → Reading)
    (ordinary held : Preparation) (agreement : remote ordinary = remote held)
    (different : home ordinary ≠ home held) :
    ¬ ∃ decoder : Journal → Reading, ∀ p, decoder (remote p) = home p := by
  intro existsDecoder
  obtain ⟨decoder, sound⟩ := existsDecoder
  apply different
  calc home ordinary = decoder (remote ordinary) := (sound ordinary).symm
       _ = decoder (remote held) := congrArg decoder agreement
       _ = home held := sound held

end ReciprocalSeam.EnclosingCurrents
