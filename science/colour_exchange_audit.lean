import Mathlib

/-! One equal-load blank-collar edge acts by half the identity minus the
simultaneous transposition of its two *sites*. A native three-colour word has
ordered red, green and blue coordinates. Alternating those coordinates is the
six-term colour singlet. The proof applies before any order is imposed on
vertices and allows arbitrary real or complex scalar edge coefficients. -/

namespace Collider.ColourExchange

variable {V K E : Type*} [DecidableEq V] [Field K]

def siteSwap (u v x : V) : V := if x = u then v else if x = v then u else x

structure Alternating (f : V → V → V → K) : Prop where
  swap₁₂ : ∀ a b c, f b a c = -f a b c
  swap₁₃ : ∀ a b c, f c b a = -f a b c
  swap₂₃ : ∀ a b c, f a c b = -f a b c
  zero₁₂ : ∀ a c, f a a c = 0
  zero₁₃ : ∀ a b, f a b a = 0
  zero₂₃ : ∀ a b, f a b b = 0

def nativeEdge (f : V → V → V → K) (u v a b c : V) : K :=
  f a b c - f (siteSwap u v a) (siteSwap u v b) (siteSwap u v c)

def orbitalEdge (f : V → V → V → K) (u v a b c : V) : K :=
  (f a b c - f (siteSwap u v a) b c) +
  (f a b c - f a (siteSwap u v b) c) +
  (f a b c - f a b (siteSwap u v c))

private theorem atEndpoint (u v x : V) : x = u ∨ x = v ∨ (x ≠ u ∧ x ≠ v) := by
  by_cases a : x = u
  · exact Or.inl a
  · by_cases b : x = v
    · exact Or.inr (Or.inl b)
    · exact Or.inr (Or.inr ⟨a, b⟩)

/-- The full colour-word transposition equals the sum of the three independent
one-site Laplacian terms on an alternating amplitude. Equal coordinates are
excluded by the native one-stock-per-site preparation. -/
theorem edge_intertwines (f : V → V → V → K) (alt : Alternating f)
    (u v a b c : V) (edge : u ≠ v) (ab : a ≠ b) (ac : a ≠ c) (bc : b ≠ c) :
    nativeEdge f u v a b c = orbitalEdge f u v a b c := by
  have p := alt.swap₁₂ a b c
  have q := alt.swap₁₃ a b c
  have r := alt.swap₂₃ a b c
  rcases atEndpoint u v a with ha | ha | ⟨ha, ha'⟩ <;>
    rcases atEndpoint u v b with hb | hb | ⟨hb, hb'⟩ <;>
    rcases atEndpoint u v c with hc | hc | ⟨hc, hc'⟩ <;>
    subst_vars <;> simp_all [nativeEdge, orbitalEdge, siteSwap, eq_comm, alt.zero₁₂, alt.zero₁₃, alt.zero₂₃]

/-- Summing the exact edge equality includes any finite connectivity, repeated
endpoints across different edges, and all declared edge weights. -/
theorem weighted_graph_intertwines (edges : Finset E) (src dst : E → V)
    (weight : E → K) (f : V → V → V → K) (alt : Alternating f)
    (a b c : V) (ab : a ≠ b) (ac : a ≠ c) (bc : b ≠ c)
    (valid : ∀ e ∈ edges, src e ≠ dst e) :
    ∑ e ∈ edges, weight e / 2 * nativeEdge f (src e) (dst e) a b c =
    ∑ e ∈ edges, weight e / 2 * orbitalEdge f (src e) (dst e) a b c := by
  apply Finset.sum_congr rfl
  intro e he
  rw [edge_intertwines f alt (src e) (dst e) a b c (valid e he) ab ac bc]

def oneBody (edges : Finset E) (src dst : E → V) (w : E → K) (f : V → K) (a : V) : K :=
  ∑ e ∈ edges, w e / 2 * (f a - f (siteSwap (src e) (dst e) a))

def threeBody (edges : Finset E) (src dst : E → V) (w : E → K)
    (f : V → V → V → K) (a b c : V) : K :=
  ∑ e ∈ edges, w e / 2 * orbitalEdge f (src e) (dst e) a b c

def tensor (x y z : V → K) (a b c : V) : K := x a * y b * z c

def determinant (x y z : V → K) (a b c : V) : K :=
  tensor x y z a b c + tensor y z x a b c + tensor z x y a b c -
  tensor z y x a b c - tensor y x z a b c - tensor x z y a b c

omit [DecidableEq V] in
theorem determinant_alternates (x y z : V → K) : Alternating (determinant x y z) := by
  constructor <;> intros <;> dsimp [determinant, tensor] <;> ring

theorem three_on_tensor (edges : Finset E) (src dst : E → V) (w : E → K)
    (x y z : V → K) (a b c : V) :
    threeBody edges src dst w (tensor x y z) a b c =
    oneBody edges src dst w x a * y b * z c +
    x a * oneBody edges src dst w y b * z c +
    x a * y b * oneBody edges src dst w z c := by
  unfold threeBody oneBody
  simp only [Finset.sum_mul, Finset.mul_sum, ← Finset.sum_add_distrib]
  apply Finset.sum_congr rfl
  intro e _
  simp only [orbitalEdge, tensor]
  ring

theorem tensor_eigen (edges : Finset E) (src dst : E → V) (w : E → K)
    (x y z : V → K) (ex ey ez : K)
    (hx : ∀ p, oneBody edges src dst w x p = ex * x p)
    (hy : ∀ p, oneBody edges src dst w y p = ey * y p)
    (hz : ∀ p, oneBody edges src dst w z p = ez * z p) (a b c : V) :
    threeBody edges src dst w (tensor x y z) a b c = (ex + ey + ez) * tensor x y z a b c := by
  rw [three_on_tensor, hx, hy, hz]
  dsimp [tensor]
  ring

private theorem three_distributes (edges : Finset E) (src dst : E → V) (w : E → K)
    (x y z : V → K) (a b c : V) :
    threeBody edges src dst w (determinant x y z) a b c =
    threeBody edges src dst w (tensor x y z) a b c + threeBody edges src dst w (tensor y z x) a b c +
    threeBody edges src dst w (tensor z x y) a b c - threeBody edges src dst w (tensor z y x) a b c -
    threeBody edges src dst w (tensor y x z) a b c - threeBody edges src dst w (tensor x z y) a b c := by
  unfold threeBody
  simp only [← Finset.sum_add_distrib, ← Finset.sum_sub_distrib]
  apply Finset.sum_congr rfl
  intro e _
  simp only [orbitalEdge, determinant]
  ring

/-- If the three declared orbital eigenmodes receive energies ex, ey and ez,
their signed native determinant is an exact eigenmode at the sum. -/
theorem native_slater_eigen (edges : Finset E) (src dst : E → V) (w : E → K)
    (valid : ∀ e ∈ edges, src e ≠ dst e)
    (x y z : V → K) (ex ey ez : K)
    (hx : ∀ p, oneBody edges src dst w x p = ex * x p)
    (hy : ∀ p, oneBody edges src dst w y p = ey * y p)
    (hz : ∀ p, oneBody edges src dst w z p = ez * z p)
    (a b c : V) (ab : a ≠ b) (ac : a ≠ c) (bc : b ≠ c) :
    ∑ e ∈ edges, w e / 2 * nativeEdge (determinant x y z) (src e) (dst e) a b c =
    (ex + ey + ez) * determinant x y z a b c := by
  rw [weighted_graph_intertwines edges src dst w _ (determinant_alternates x y z) a b c ab ac bc valid]
  change threeBody edges src dst w (determinant x y z) a b c = _
  rw [three_distributes, tensor_eigen edges src dst w x y z ex ey ez hx hy hz,
    tensor_eigen edges src dst w y z x ey ez ex hy hz hx,
    tensor_eigen edges src dst w z x y ez ex ey hz hx hy,
    tensor_eigen edges src dst w z y x ez ey ex hz hy hx,
    tensor_eigen edges src dst w y x z ey ex ez hy hx hz,
    tensor_eigen edges src dst w x z y ex ez ey hx hz hy]
  dsimp only [determinant]
  ring

/-- In a diagonal orbital basis, any occupied triple of distinct ordered
eigenmodes is bounded below by the sum of the three lowest orbital modes. -/
theorem orbital_floor (energy : ℕ → ℝ) (ordered : Monotone energy)
    (i j k : ℕ) (ij : i < j) (jk : j < k) :
    energy 0 + energy 1 + energy 2 ≤ energy i + energy j + energy k := by
  exact add_le_add (add_le_add (ordered (Nat.zero_le i)) (ordered (by omega))) (ordered (by omega))

section Complete

open scoped ExteriorAlgebra
open Module

variable {I : Type*} [LinearOrder I] [LinearOrder V] [Fintype V]

abbrev Triples (X : Type*) := Set.powersetCard X 3
abbrev ColourSpace (scalar vertices : Type*) [Field scalar] := ⋀[scalar]^3 (vertices → scalar)

noncomputable def vertex {X : Type*} [LinearOrder X] (s : Triples X) (i : Fin 3) : X :=
  Set.powersetCard.ofFinEmbEquiv.symm s i

noncomputable def sortedRead {V K : Type*} [Field K] [LinearOrder V] [Fintype V]
    (v : ColourSpace K V) (s : Triples V) : K := ((Pi.basisFun K V).exteriorPower 3).repr v s

omit [DecidableEq V] in
theorem eyes_separate (x y : ColourSpace K V) (agreement : ∀ s, sortedRead x s = sortedRead y s) : x = y := by
  apply ((Pi.basisFun K V).exteriorPower 3).repr.injective
  ext s
  exact agreement s

omit [DecidableEq V] in
/-- The observable sorted-triple coordinate of each complete exterior
eigenbasis vector is precisely the six-term determinant audited above. -/
theorem basis_word (b : Basis I K (V → K)) (m : Triples I) (s : Triples V) :
    sortedRead ((b.exteriorPower 3) m) s =
    determinant (b (vertex m 0)) (b (vertex m 1)) (b (vertex m 2))
      (vertex s 0) (vertex s 1) (vertex s 2) := by
  unfold sortedRead
  rw [exteriorPower.basis_repr_apply, exteriorPower.basis_apply]
  unfold exteriorPower.ιMulti_family
  rw [exteriorPower.ιMultiDual_apply_ιMulti, Matrix.det_fin_three]
  simp only [Matrix.of_apply, Basis.coord_apply, Pi.basisFun_repr, Function.comp_apply,
    determinant, tensor, vertex]
  ring

/-- Every eigenvalue of a linear operator on a *complete* diagonal basis is
one of the recorded diagonal entries. -/
theorem eigenvalue_in_basis {M J : Type*} [AddCommGroup M] [Module K M]
    (b : Basis J K M) (H : M →ₗ[K] M) (strength : J → K)
    (diagonal : ∀ j, H (b j) = strength j • b j) (v : M) (nonzero : v ≠ 0)
    (level : K) (eigen : H v = level • v) : ∃ j, level = strength j := by
  classical
  have support : ∃ j, b.coord j v ≠ 0 := by
    by_contra! h
    apply nonzero
    apply b.repr.injective
    ext j
    simpa [Basis.coord_apply] using h j
  obtain ⟨j, hj⟩ := support
  have equalMaps : (b.coord j).comp H = strength j • b.coord j := by
    apply b.ext
    intro k
    by_cases eq : k = j <;> simp [diagonal, Basis.coord_apply, eq, Ne.symm]
  have hv := LinearMap.congr_fun equalMaps v
  simp only [LinearMap.comp_apply, eigen, map_smul, LinearMap.smul_apply, smul_eq_mul] at hv
  exact ⟨j, mul_right_cancel₀ hj hv⟩

/-- The native exchange law specified on the sorted-triple readings has no
hidden singlet level outside the sums of three *different* orbital modes. -/
theorem spectrum_exhausted (edges : Finset E) (src dst : E → V) (w : E → K)
    (valid : ∀ e ∈ edges, src e ≠ dst e)
    (b : Basis I K (V → K)) (energy : I → K)
    (orbital : ∀ i p, oneBody edges src dst w (b i) p = energy i * b i p)
    (H : ColourSpace K V →ₗ[K] ColourSpace K V)
    (native : ∀ m s, sortedRead (H ((b.exteriorPower 3) m)) s =
        ∑ e ∈ edges, w e / 2 * nativeEdge
          (determinant (b (vertex m 0)) (b (vertex m 1)) (b (vertex m 2)))
          (src e) (dst e) (vertex s 0) (vertex s 1) (vertex s 2))
    (v : ColourSpace K V) (nonzero : v ≠ 0) (level : K) (reading : H v = level • v) :
    ∃ m : Triples I, level = energy (vertex m 0) + energy (vertex m 1) + energy (vertex m 2) := by
  apply eigenvalue_in_basis (b.exteriorPower 3) H _ _ v nonzero level reading
  intro m
  apply eyes_separate
  intro s
  have inj := (Set.powersetCard.ofFinEmbEquiv.symm s).injective
  have distinct (i j : Fin 3) (h : i ≠ j) : vertex s i ≠ vertex s j := fun h' => h (inj h')
  rw [native, native_slater_eigen edges src dst w valid _ _ _ _ _ _
      (orbital (vertex m 0)) (orbital (vertex m 1)) (orbital (vertex m 2)) _ _ _
      (distinct 0 1 (by decide)) (distinct 0 2 (by decide)) (distinct 1 2 (by decide))]
  rw [← basis_word]
  simp [sortedRead, smul_eq_mul]

/-- Apply spectral exhaustion on an ordered finite orbital basis. -/
theorem no_level_below_first_three {n : ℕ} (energy : Fin (n+3) → ℝ)
    (ordered : Monotone energy) (level : ℝ)
    (exhausted : ∃ m : Triples (Fin (n+3)),
      level = energy (vertex m 0) + energy (vertex m 1) + energy (vertex m 2)) :
    energy ⟨0, by omega⟩ + energy ⟨1, by omega⟩ + energy ⟨2, by omega⟩ ≤ level := by
  obtain ⟨m, rfl⟩ := exhausted
  have h₁ : (vertex m 0).val < (vertex m 1).val :=
    (Set.powersetCard.ofFinEmbEquiv.symm m).strictMono (by decide : (0 : Fin 3) < 1)
  have h₂ : (vertex m 1).val < (vertex m 2).val :=
    (Set.powersetCard.ofFinEmbEquiv.symm m).strictMono (by decide : (1 : Fin 3) < 2)
  exact add_le_add (add_le_add (ordered (show 0 ≤ (vertex m 0).val by omega))
    (ordered (show 1 ≤ (vertex m 1).val by omega))) (ordered (show 2 ≤ (vertex m 2).val by omega))

end Complete

end Collider.ColourExchange
