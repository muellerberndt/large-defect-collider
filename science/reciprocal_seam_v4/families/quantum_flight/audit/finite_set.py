"""BETWEEN.md, finitely many settings: how far two rules of limited bandwidth can differ between whole numbers when they agree
for all |n| <= X."""
# If a rival agrees only on the integers |n|<=X (a finite chart), how large can an in-band (bandwidth sigma<pi)
# difference be between them?  L2-extremal: max |f(x0)|^2/||F||^2 over f with spectrum in [-sigma,sigma], f(n)=0 for |n|<=X,
# relative to the unconstrained maximum 2*sigma.
import mpmath as mp
mp.mp.dps = 60
def k(a, b, s):
    d = a-b
    return 2*s if d == 0 else 2*mp.sin(s*d)/d
for frac in (mp.mpf('0.5'), mp.mpf('0.9'), mp.mpf('0.99')):
    s = frac*mp.pi
    row = []
    for X in (2, 5, 10, 20, 40):
        nodes = [mp.mpf(n) for n in range(-X, X+1)]
        G = mp.matrix([[k(a, b, s) for b in nodes] for a in nodes])
        worst = 0
        for x0 in (mp.mpf('0.5'), mp.mpf('1.5'), mp.mpf('3.5')):
            gv = mp.matrix([k(a, x0, s) for a in nodes])
            r = (k(x0, x0, s) - (gv.T*mp.lu_solve(G, gv))[0])/(2*s)
            worst = max(worst, r)
        row.append(f"X={X}: {mp.nstr(mp.sqrt(worst), 3)}")
    print(f"sigma={mp.nstr(frac,2)}*pi  max relative in-band deviation at x0 in {{.5,1.5,3.5}}:  " + "  ".join(row))
