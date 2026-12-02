import Std

/-! Exact, integer-scaled contraction of the finite four-weak-stock comparison.
The native strict-column audit supplies a retained collar times a singlet at
each of two disjoint forming gateways. Here the two remote stations are retained
spectators and the two middle bits are the only arguments of the local swap.
All reduced matrix entries below are numerators over sixteen. -/

namespace Collider.EncounterSwap

def alternating (a b : Nat) : Int :=
  if a = b then 0 else if a = 0 then 1 else -1

def signPair (r : Nat) : Int := alternating (r/2) (r%2)
def reverseFace (f : Nat) := 2*(f%2) + f/2

/-- The four-stock amplitude is this sign divided by two. Two initial singlets
pair each remote station with its corresponding facing station. -/
def initial (remote face : Nat) : Int :=
  alternating (remote/2) (face/2) * alternating (face%2) (remote%2)

/-- The coherent pointer's Kraus operator is (I ± S)/2. The post-measurement
amplitude is this numerator divided by four. -/
def after (antisymmetric : Bool) (r f : Nat) : Int :=
  initial r f + (if antisymmetric then -1 else 1) * initial r (reverseFace f)

def remoteRead (anti : Bool) (r c : Fin 4) : Int :=
  ((List.range 4).map fun f => after anti r f * after anti c f).sum

/-- A distinguishable direct/swap path is retained as a durable observer
record before the pointer closes. Tracing that record adds probabilities. -/
def durableRead (r c : Fin 4) : Int :=
  ((List.range 4).map fun f =>
      initial r f * initial c f + initial r (reverseFace f) * initial c (reverseFace f)).sum

/-- Separate, permanently recorded facing sharp Z outcomes. Preserve every
sharp branch before combining the two exchange-pointer paths inside it. -/
def sharpAmplitude (h r f : Nat) : Int :=
  (if f=h then initial r f else 0) - (if reverseFace f=h then initial r (reverseFace f) else 0)

def sharpRead (r c : Fin 4) : Int :=
  ((List.range 4).map fun h =>
    ((List.range 4).map fun f => sharpAmplitude h r f * sharpAmplitude h c f).sum).sum

def unit (r c : Fin 4) : Int := if r=c then 1 else 0

/-- The antisymmetric receipt occurs with probability one quarter and carries
a remote singlet. The complement is the remote symmetric projector divided by
four. The unconditioned joined record has the independent uniform marginal. -/
theorem all_remote_matrix_elements :
    ∀ r c : Fin 4,
      remoteRead true r c = 2 * signPair r * signPair c ∧
      remoteRead false r c = 4*unit r c - 2*signPair r*signPair c ∧
      remoteRead true r c + remoteRead false r c = 4*unit r c := by decide

theorem complete_facing_probabilities :
    ((List.finRange 4).map (fun r => remoteRead true r r)).sum = 4 ∧
    ((List.finRange 4).map (fun r => remoteRead false r r)).sum = 12 := by decide

/-- Each marked facing-pointer value occurs with probability half, leaving
uniform independent remote readings. A permanent sign mark instead retains
classical opposite-sign correlations and removes the remote coherence. -/
theorem which_path_and_sharp_controls :
    ∀ r c : Fin 4,
      durableRead r c = 2*unit r c ∧
      sharpRead r c = (if r=c then 2*(signPair r)^2 else 0) := by decide

end Collider.EncounterSwap
