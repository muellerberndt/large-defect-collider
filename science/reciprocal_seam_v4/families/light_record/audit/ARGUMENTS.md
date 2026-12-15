# Two arguments to check

Notation of `reciprocal_seam/SPEC.md` (c2 to c6) and `reciprocal_seam_v4/SPEC.md`. Contacts e, faces f, stocks of the owners, electric readings E_e, face flux Φ_f, areas A_f, h = 1/3, κ = 18, g = π/4. S_e is the registered full exchange on contact e: it swaps the two stocks and writes the moved charge on E_e, at fixed flux.

## A · One joint step

**Registered operation 1 (matter held).** The quantized face step on any chart:
Mag · El with El = Π_e exp(−i h E_e²/(2κ)) applied first and Mag = Π_f exp(−i h Φ_f²/(2κ A_f)) second.

**Registered operation 2 (no closed face).** The release on a tree: R = Π_e exp(−i [h E_e²/(2κ) + g χ_e (I − S_e)]), χ_e = 1 on an active contact of the matching and 0 otherwise.

**Assumptions about one count on a chart with closed faces and an active matching.**

(a) One count is a product of one factor C_e per contact and one factor F_f per face, with all C_e on one side of all F_f.
(b) C_e acts on the stocks of its two owners and on its own electric coordinate (E_e and the write on E_e). It is the same operator whether or not the contact borders a closed face, since the two owners hold no record of that.
(c) F_f is a function of Φ_f.
(d) With no active contact the count is operation 1. On a tree it is operation 2.

**Claim.** Then, up to a constant phase, the count is Mag · Π_e exp(−i [h E_e²/(2κ) + g χ_e (I − S_e)]): the release on every contact, then the magnetic half of the face step. The opposite order (faces first) is excluded by (c) and (d) as soon as one closed face exists.

**Argument.** A single contact is a tree, so (d) with operation 2 fixes C_e for χ_e = 0 and for χ_e = 1 up to a phase. By (b) it is the same on every chart. With no active contact Π_e C_e = El. If the faces act last, Π_f F_f · El = Mag · El, so Π_f F_f = Mag. If the faces act first, El · Π_f F_f = Mag · El, so Π_f F_f = El⁻¹ Mag El, which is no function of the fluxes, because it does not commute with them.

## B · Two polarizations and the two parts of the electric reading

**B1.** At an owner with three contacts the three signed readings add to the charge of the owner, so two components stay free. On the sphere these are one gradient pattern (fixed by the charges) and one circulating pattern (moved by the declared wave).

**B2.** Consider a flat sheet inside a three-dimensional space with a free Maxwell field of speed c, and observers who read the two electric components in the sheet. A plane wave of frequency ω whose wavevector has the component k in the sheet, with ω > ck, has two polarizations. One has its in-sheet electric field across k. The other has it along k, smaller by the factor sqrt(1 − (ck/ω)²) at equal intensity. So for an equal, incoherent mixture of both polarizations the ratio of the power along k to the power across k, at equal (ω, k), is 1 − (ck/ω)², with no free parameter. For a wave that runs in the sheet, ω = ck, the part along k vanishes and one polarization is left.

**B3.** Consequence for the sphere: the declared wave with matter held has one transverse channel per mode and no part along k. A second polarization would need the gradient part, hence moving charges, at the same (ω, k). So the test for two polarizations needs the joint step of A and a direction on the sphere.
