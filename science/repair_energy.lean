import Lean.Elab.Tactic.Omega

/-! Identifiability of an occupied-load energy from primary sharp-load work.
The observable is a metered energy difference across a gateway operation,
including its unchanged surrounding region. Energy is expressed in integer
meter units. Integer shifts already supply infinitely many equivalent
assignments. No premise identifies sharp load with electric charge or mass. -/

namespace ReciprocalSeam.RepairEnergy

inductive Load | vacant | single | double deriving DecidableEq

def amount : Load → Int
  | .vacant => 0 | .single => 1 | .double => 2

/-- A held appointment retains both loads. An enabled strict one writes two singles. -/
def service (enabled : Bool) (a b : Load) : Load × Load :=
  match enabled, a, b with
  | true, .double, .vacant | true, .vacant, .double => (.single, .single)
  | _, _, _ => (a, b)

theorem service_preserves_load (enabled : Bool) (a b : Load) (surrounding : Int) :
    amount a + amount b + surrounding =
      amount (service enabled a b).1 + amount (service enabled a b).2 + surrounding := by
  cases enabled <;> cases a <;> cases b <;> rfl

def payout {S : Type} (energy : S → Int) (before after : S) : Int :=
  energy before - energy after

def shifted {S : Type} (energy count : S → Int) (unit : Int) (s : S) : Int :=
  energy s + unit * count s

/-- Each metered withdrawal is invariant, on any region conserving its total load. -/
theorem identical_reading {S : Type} (energy count : S → Int) (unit : Int)
    (before after : S) (conserved : count before = count after) :
    payout (shifted energy count unit) before after = payout energy before after := by
  simp only [payout, shifted, conserved]
  omega

/-- Retain the entire ordered journal of withdrawals. -/
theorem identical_journal {S : Type} (energy count : S → Int) (unit : Int)
    (history : List (S × S)) (conserved : ∀ pair ∈ history, count pair.1 = count pair.2) :
    history.map (fun p => payout (shifted energy count unit) p.1 p.2) =
      history.map (fun p => payout energy p.1 p.2) := by
  induction history with
  | nil => rfl
  | cons p tail ih =>
    have h := identical_reading energy count unit p.1 p.2 (conserved p (by simp))
    have t := ih (fun q hq => conserved q (by simp [hq]))
    simp [List.map, h, t]

/-- Preparing one single compared to one empty observer crosses load sectors. -/
theorem single_to_vacant (energy : Load → Int) (unit : Int) :
    payout (shifted energy amount unit) .single .vacant =
      payout energy .single .vacant + unit := by
  simp [payout, shifted, amount]
  omega

/-- An arbitrary such gap fits exactly the same load-conserving record. -/
theorem any_single_gap (energy : Load → Int) (target : Int) :
    ∃ unit, payout (shifted energy amount unit) .single .vacant = target := by
  exact ⟨target - payout energy .single .vacant, by rw [single_to_vacant]; omega⟩

end ReciprocalSeam.RepairEnergy
