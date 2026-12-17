# Can a pair of waves stand in for a freely falling clock?

At station B, prepare two equally strong signals travelling in opposite directions. The surrounding receivers compare their local wave energies at three successive counts. Initially the centre of the combined readings is at rest. Does its next change measure the pull of the source A?

This is a **propagation control**. It supplies the spatial continuation of the [local response measured with cold receivers](https://github.com/FloatingPragma/observer-patch-holography/blob/archive-2026-12-17/model/candidate_laws/reciprocal_seam/openwave/row_27/phase_source/stationary/medium/autonomous/NOTE.md). It uses no Level 202 archive or native source run. It tests the predicted motion using wave energy alone. The two packets are free to separate.

[Stepper](packet.py) · [Readings](readings.json) · [Tests](test_energy_motion.py)

## The propagation experiment

Use unit pitches on a triangular chart with three unoriented unit bond directions $b$. The blank field advances by two shears with $h=1/3$, giving $c^2=1/6$ in pitches and paired counts. At each bond midpoint $X$ relative to A, change its stiffness to
$$
 w_b=1-8\alpha(b\cdot X)^2/|X|^3 .
$$
This represents one choice of local wave equation. The angular fourth moment gives
$$
 M=\tfrac23\sum_b w_b b b^\top=I-2\alpha H,\qquad
 H=(I+2NN^\top)/|X|,\qquad N=X/|X|.
$$
Thus a long wave with normal $n$ has fractional slowness increment $\alpha n^\top Hn$ to first order. Only this local optical response is supplied. Vary $\alpha$ through zero to measure sensitivity. There is no acceleration term in the stepper.

Let $L$ be the positive weighted graph Laplacian. At a count with displacement $u$ and centred rate $v$, take $v_* = v-hLu/2$, then $u'=u+hv_*$ and $v'=v_*-hLu'/2$. Station $i$ reports
$$
 2e_i=|v_i|^2-(h/2)^2|(Lu)_i|^2+
 \tfrac12\sum_{j\sim i}w_{ij}|u_i-u_j|^2.
$$
The sum is conserved by the two shears in exact arithmetic. This is a local quadratic assignment. Individual sites need not be positive. The complex notation adds two real quadratures on separate preparations. Measure the centroid along the initial outward axis, weighting by $e_i$. Use the second difference at launch, changing $v$ to $-v$ on the reversed copy. Opposite carriers have zero combined initial velocity. The two-step support lies inside the patch.

For the blank recoil control, give both carriers the same small change of wave vector along that axis. Compare the centred velocity change per unit kick with $c^2/\omega$, where $\omega$ is the blank discrete frequency and each carrier has the same action. This tests the normalization independently of the spatial gradient.

## Why the sign can change

There is a separate check without ray tracing. In the smooth wave equation $u_{tt}=c^2\partial_i(M_{ij}\partial_j u)$ set $v=u_t/c$ in this paragraph, $u_j=\partial_j u$, $U=M_{ij}u_i u_j$ and $E=\int(v^2+U)/2$. The energy flux is $-cvM_{ij}u_j$. Differentiate the integrated flux and integrate by parts for compact data. For the energy centroid $Y$,
$$
 \frac{E}{c^2}\ddot Y_i=\int\left[
 (\partial_l M_{ij})M_{lk}u_j u_k+
 \tfrac12(\partial_j M_{ij})(v^2-U)-
 \tfrac12 M_{ij}(\partial_j M_{kl})u_k u_l\right].
$$
All terms already contain a spatial derivative of $M$. In the slope at zero use the blank packet in the remaining factors. For many wavelengths across an envelope narrow compared with range $R$, the two quadratures give equal kinetic and gradient energies to leading order and $\int u_k u_l/E\to n_k n_l$. This yields
$$
 -\frac{R^2}{c^2}N\cdot\partial_\alpha\ddot Y\big|_0=5-8(n\cdot N)^2 .
$$
The gradient changes the direction of energy transport as well as the wave vector. The formula is for the smooth limit. The finite calculation below retains the lattice, aperture and exact time differences.

| Bearing from outward axis | Recoil relative to blank prediction | Inward slope at 1,792 | Smooth prediction |
|---:|---:|---:|---:|
| 0° | 0.975 | −2.919 | −3 |
| 30° | 0.977 | −0.942 | −1 |
| 60° | 0.982 | 2.997 | 3 |
| 90° | 0.985 | 4.960 | 5 |

Average the three unoriented axes at 0° and ±60°. At ranges 896 and 1,792 the scaled inward readings are 1.0260 and 1.0253. Halving the response step from $10^{-4}R$ at the larger range changes the four slopes by less than $10^{-7}$. This tests numerical differentiation. Aperture and dispersion effects are larger. The table also retains the two smaller apertures. The mean can resemble an inverse-square attraction even though the same waves turn outward when launched radially. A mass in free fall cannot be identified from that mean.

From the Collider root with NumPy and pytest installed, run

~~~sh
python3 -B -W error science/packet_release/packet.py --verify
python3 -B -W error -m pytest -q -p no:cacheprovider science/packet_release
~~~
