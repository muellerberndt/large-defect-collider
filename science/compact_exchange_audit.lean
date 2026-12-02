import Mathlib

/-! Compact material frequency sectors under the equal-load, blank-collar
one-down-stock half-Laplacian. Exterior edges touch a declared mouth or an
external vertex at *each* of their ends. Couplings and the exterior graph are
otherwise arbitrary. The last two sections certify the all-time readout and
the rational projector on both native mouth triples. -/

namespace Collider.CompactExchange

variable {C O V E F : Type*}

def extendZero (x : C → ℂ) : C ⊕ O → ℂ := Sum.elim x (fun _ => 0)

noncomputable def seam [DecidableEq V] (a b : V) (w : ℂ) (x : V → ℂ) (p : V) : ℂ :=
  if p = a then w / 2 * (x a - x b) else if p = b then w / 2 * (x b - x a) else 0

noncomputable def graph [DecidableEq V] (edges : Finset E) (a b : E → V) (w : E → ℂ)
    (x : V → ℂ) (p : V) : ℂ := ∑ e ∈ edges, seam (a e) (b e) (w e) x p

def mayAttach (mouth : Set C) : C ⊕ O → Prop := Sum.elim (fun p => p ∈ mouth) (fun _ => True)

theorem exterior_zero (mouth : Set C) (x : C → ℂ) (dark : ∀ p ∈ mouth, x p = 0)
    (p : C ⊕ O) (permitted : mayAttach mouth p) : extendZero x p = 0 := by
  cases p with
  | inl i => exact dark i permitted
  | inr _ => rfl

/-- Extending a mouth-dark mode by zero is an exact eigenmode of the full
attached finite graph, for all outside topologies and coefficients. -/
theorem exact_extension [DecidableEq C] [DecidableEq O]
    (inside : Finset E) (a b : E → C) (w : E → ℂ)
    (outside : Finset F) (u v : F → C ⊕ O) (z : F → ℂ)
    (mouth : Set C) (x : C → ℂ) (energy : ℂ)
    (localEigen : ∀ p, graph inside a b w x p = energy * x p)
    (dark : ∀ p ∈ mouth, x p = 0)
    (permitted : ∀ e ∈ outside, mayAttach mouth (u e) ∧ mayAttach mouth (v e))
    (p : C ⊕ O) :
    graph inside (Sum.inl ∘ a) (Sum.inl ∘ b) w (extendZero x) p +
    graph outside u v z (extendZero x) p = energy * extendZero x p := by
  have attached : graph outside u v z (extendZero x) p = 0 := by
    unfold graph
    apply Finset.sum_eq_zero
    intro e he
    obtain ⟨left,right⟩ := permitted e he
    simp [seam, exterior_zero mouth x dark _ left, exterior_zero mouth x dark _ right]
  rw [attached, add_zero]
  cases p with
  | inl i => simpa [graph, seam, extendZero, Function.comp_def] using localEigen i
  | inr _ => simp [graph, seam, extendZero]

/-- On the five-regular cell, adjacency minus one gives half-Laplacian three. -/
theorem frequency_three (value adjacency : ℂ) (reading : adjacency = -value) :
    (5 * value - adjacency) / 2 = 3 * value := by rw [reading]; ring

noncomputable def overlap [Fintype V] (x y : V → ℂ) : ℂ := ∑ p, star (x p) * y p

theorem disjoint_orthogonal [Fintype V] (x y : V → ℂ)
    (separate : ∀ p, x p = 0 ∨ y p = 0) : overlap x y = 0 := by
  unfold overlap;apply Finset.sum_eq_zero;intro p _
  rcases separate p with h | h <;> simp [h]

theorem gateway_launch_is_dark [Fintype V] [DecidableEq V] (mode : V → ℂ)
    (mouth : V) (dark : mode mouth = 0) :
    overlap mode (fun p => if p = mouth then 1 else 0) = 0 := by
  apply disjoint_orthogonal
  intro p;by_cases equal : p = mouth
  · exact Or.inl (equal ▸ dark)
  · exact Or.inr (by simp [equal])

section Free

variable {X J : Type*} [NormedAddCommGroup X] [NormedSpace ℂ X]

/-- Arbitrary coherent superpositions of equal-frequency modes still have
exactly that frequency, including modes on disjoint cells. -/
theorem flat_span (H : X →L[ℂ] X) (set : Finset J) (vectors : J → X) (coeffs : J → ℂ)
    (energy : ℂ) (each : ∀ j ∈ set, H (vectors j) = energy • vectors j) :
    H (∑ j ∈ set, coeffs j • vectors j) = energy • ∑ j ∈ set, coeffs j • vectors j := by
  rw [map_sum, Finset.smul_sum]
  apply Finset.sum_congr rfl;intro j hj
  rw [map_smul, each j hj, smul_smul, smul_smul, mul_comm]

private theorem read_powers (H : X →L[ℂ] X) (read : X →L[ℂ] ℂ) (energy z : ℂ)
    (owned : ∀ x, read (H x) = energy * read x) (x : X) (n : ℕ) :
    read (((z • H)^n) x) = (z*energy)^n * read x := by
  induction n with
  | zero => simp
  | succ n ih =>
    rw [pow_succ', ContinuousLinearMap.mul_apply, ContinuousLinearMap.smul_apply,
        map_smul, owned, ih, pow_succ']
    simp only [smul_eq_mul];ring

variable [CompleteSpace X]

/-- A row readout that intertwines with a single energy receives exactly its
free exponential at all complex exposures. Physical free time uses z = -it. -/
theorem free_row_phase (H : X →L[ℂ] X) (read : X →L[ℂ] ℂ) (energy z : ℂ)
    (owned : ∀ x, read (H x) = energy * read x) (x : X) :
    read ((NormedSpace.exp (z • H)) x) = NormedSpace.exp (z * energy) * read x := by
  let R := read.comp ((ContinuousLinearMap.apply ℂ X) x)
  change R (NormedSpace.exp (z • H)) = _
  rw [NormedSpace.exp_eq_tsum ℂ, R.map_tsum (NormedSpace.expSeries_summable' (𝕂 := ℂ) (z • H))]
  rw [NormedSpace.exp_eq_tsum ℂ, ← tsum_mul_right]
  apply tsum_congr;intro n
  simp only [map_smul, smul_eq_mul]
  change _ * read (((z • H)^n) x) = _
  rw [read_powers H read energy z owned]
  ring

theorem no_free_port_signal (H : X →L[ℂ] X) (read : X →L[ℂ] ℂ) (energy z : ℂ)
    (owned : ∀ x, read (H x) = energy * read x) (initial : X) (dark : read initial = 0) :
    read ((NormedSpace.exp (z • H)) initial) = 0 := by
  rw [free_row_phase H read energy z owned, dark, mul_zero]

end Free

section Hermitian

variable {X : Type*} [NormedAddCommGroup X] [InnerProductSpace ℂ X]

/-- The eigenvector condition on a symmetric exchange Hamiltonian also
establishes the row-readout premise in no_free_port_signal. -/
theorem hermitian_readout (H : X →L[ℂ] X) (h : H.toLinearMap.IsSymmetric)
    (mode : X) (energy : ℝ) (eigen : H mode = (energy : ℂ) • mode) (x : X) :
    (innerSL ℂ mode) (H x) = (energy : ℂ) * (innerSL ℂ mode) x := by
  change inner ℂ mode (H x) = (energy : ℂ) * inner ℂ mode x
  have atMode := h mode x
  change inner ℂ (H mode) x = inner ℂ mode (H x) at atMode
  rw [← atMode, eigen, inner_smul_left]
  simp

/-- For a unit vector in a self-adjoint projection's range, the point-source
amplitude is bounded by the norm of the projected source. The executable audit
supplies a maximizing real integer ray at each nonzero native point. -/
theorem compact_point_bound (P : X →L[ℂ] X) (selfAdjoint : P.toLinearMap.IsSymmetric)
    (mode point : X) (fixed : P mode = mode) (unitMode : ‖mode‖ = 1) :
    ‖inner ℂ point mode‖ ≤ ‖P point‖ := by
  have h := selfAdjoint point mode
  change inner ℂ (P point) mode = inner ℂ point (P mode) at h
  rw [fixed] at h
  rw [← h]
  simpa [unitMode] using norm_inner_le_norm (𝕜 := ℂ) (P point) mode

end Hermitian

private def edges : List (Nat × Nat) :=
  [(0,1),(0,5),(0,7),(0,10),(0,11),(1,5),(1,7),(1,8),(1,9),(2,3),(2,4),(2,6),
   (2,10),(2,11),(3,4),(3,6),(3,8),(3,9),(4,5),(4,9),(4,11),(5,9),(5,11),(6,7),
   (6,8),(6,10),(7,8),(7,10),(8,9),(10,11)]
private def adj (i j : Nat) : Int := if edges.contains (i,j) || edges.contains (j,i) then 1 else 0
private def ports := List.range 12
private def sumPorts (f : Nat → Int) := (ports.map f).sum
private def rayA : List Int := [0,0,0,0,0,1,1,0,0,-1,-1,0]
private def rayB : List Int := [0,0,0,0,0,1,1,0,-1,0,0,-1]
private def second : List Int := [0,0,0,0,1,-1,-1,1,0,0,0,0]
private def sixProjector (r : List Int) (i j : Nat) : Int :=
  let a := r[i]?.getD 0
  let b := second[i]?.getD 0
  let c := r[j]?.getD 0
  let d := second[j]?.getD 0
  2*a*c + a*d + b*c + 2*b*d

private def certificate (ray mouths : List Int) : Bool :=
  let q := sixProjector ray
  (sumPorts (fun i => q i i) == 12) &&
    ports.all (fun i => (q i i == 0 || q i i == 2) &&
      ports.all (fun j => q i j == q j i &&
        sumPorts (fun k => q i k * q k j) == 6 * q i j &&
        sumPorts (fun k => adj i k * q k j) == -q i j &&
        (!mouths.contains (Int.ofNat i) || q i j == 0)))

/-- Integer verification of the two rational compact projectors on all six
true frames. P=Q/6 is symmetric, idempotent, has trace two, satisfies AP=-P,
has zero mouth rows, and has only 0 and 1/3 as point-source weights. -/
theorem six_native_frames :
    certificate rayA [0,2,8] = true ∧ certificate rayB [1,10,3] = true ∧
    certificate rayA [2,8,0] = true ∧ certificate rayB [3,1,10] = true ∧
    certificate rayA [8,0,2] = true ∧ certificate rayB [10,3,1] = true := by native_decide

end Collider.CompactExchange
