#!/usr/bin/env python3
"""Contact operator of more_quanta.py against flight.py on random field vectors, for three quanta, for four quanta, and for four
quanta in a part of the patterns, where the large space is restricted to the kept states."""
import numpy as np
import flight as fl
import qlight as q
import more_quanta as mq

rng = np.random.default_rng(7)
Z = lambda *s: rng.normal(size=s) + 1j * rng.normal(size=s)


def index(s):
    return sum(int(t[x]) for t, x in zip((np.arange(mq.KMAX), mq.T2, mq.T3, mq.T4), s))


for K, N, K4 in ((14, 3, 0), (12, 4, 12), (12, 4, 5)):
    mq.Space.K4 = K4
    F = mq.Space(K, N)
    big = fl.Fast(K, N)
    states = q.Fock(K, N).states
    Y = [Z(n, 3) for n in F.sizes]
    kept = np.array([len(s) < 4 or max(s) < K4 for s in states])
    place = [(len(s), index(s)) for s in states]
    y = np.array([Y[n][i] if k else np.zeros(3) for (n, i), k in zip(place, kept)])
    G, c, beta = Z(2 * N + 1, 3), .4 * Z(K), .3 * Z(K)
    for b in (None, beta):
        want = fl.Op(big, c, b).apply(y, G)
        got = F.contact(Y, G, c, b)
        got = np.array([got[n][i] if k else np.zeros(3) for (n, i), k in zip(place, kept)])
        err = np.abs(got - want)[kept].max() / np.abs(want).max()
        print(f"patterns {K}, quanta {N}, fourth in {K4}, {'stay' if b is None else 'move'}: relative difference {err:.1e}")
        assert err < 1e-12
