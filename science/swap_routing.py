"""Certify local material transport and compare heralds at correct and deliberately missed mouths."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np

DATA = Path(__file__).resolve().parents[1] / "docs/LSS/data"
PLANS = {
    "delivered": (0, 0), "hold-a-first": (1, 0), "hold-a-last": (2, 0),
    "hold-b-first": (0, 1), "hold-b-last": (0, 2), "hold-both-last": (2, 2),
}
SHOTS = 8192
PAULI = np.array([[[0, 1], [1, 0]], [[0, -1j], [1j, 0]], [[1, 0], [0, -1]]])


def sha(data):
    return hashlib.sha256(data).hexdigest()


def audit_path(row, side, held, adjacency):
    owner = row["face" + side]
    born_port = row["gate" + side][0][1]
    contact_port = row["gateContact"][int(side == "B")][1]
    path = row["route" + side]
    assert path[0] == born_port and path[-1] == contact_port and len(set(path)) == 3
    occupants = list(range(12))
    exchanges = []
    for step, (u, v) in enumerate(zip(path, path[1:]), 1):
        assert (u, v) in adjacency
        if step != held:
            occupants[u], occupants[v] = occupants[v], occupants[u]
            exchanges.append((u, v))
    current, incident = occupants.index(born_port), occupants[contact_port]
    assert (current == contact_port) == (held == 0)
    for u, v in reversed(exchanges):
        occupants[u], occupants[v] = occupants[v], occupants[u]
    assert occupants == list(range(12))
    return [owner, born_port, contact_port, current, incident]


def six_stock(mask):
    # Fixed order RA, FA, FB, RB, spare A, spare B. All arithmetic here is integral.
    singlet_column = np.array([0, 1, -1, 0], dtype=np.int64)
    singlet_num = np.outer(singlet_column, singlet_column)
    rho16 = np.kron(np.kron(singlet_num, singlet_num), np.eye(4, dtype=np.int64))
    assert rho16.trace() == 16
    first, second = 4 if mask[0] else 1, 5 if mask[1] else 2
    perm = np.arange(64).reshape([2] * 6).swapaxes(first, second).reshape(-1)
    switch = np.eye(64, dtype=np.int64)[perm]
    assert np.array_equal(switch @ switch, np.eye(64))
    result = []
    for sign in (1, -1):
        k = np.eye(64, dtype=np.int64) + sign * switch
        branch64 = k @ rho16 @ k.T
        # Reorder bra/ket into remote indices (RA,RB) and four unobserved stocks.
        tensor = branch64.reshape([2] * 12).transpose([0, 3, 1, 2, 4, 5, 6, 9, 7, 8, 10, 11])
        remote64 = np.einsum("aibi->ab", tensor.reshape(4, 16, 4, 16))
        assert remote64.trace() == (48 if sign == 1 else 16)
        result.append(remote64)
    assert np.array_equal(sum(result), np.eye(4, dtype=np.int64) * 16)
    assert np.array_equal(result[1], 8 * singlet_num if not any(mask) else 4 * np.eye(4))
    return result


def booked_law(remote, axes):
    outcomes = ((1, 1), (1, -1), (-1, 1), (-1, -1))
    tags = []
    for a in ("A0", "A1"):
        for b in ("B0", "B1"):
            left = np.einsum("i,ijk->jk", axes[a]["bloch"], PAULI)
            right = np.einsum("i,ijk->jk", axes[b]["bloch"], PAULI)
            p = [np.trace(mat @ np.kron((np.eye(2)+x*left)/2, (np.eye(2)+y*right)/2)).real / 64
                 for mat in remote for x,y in outcomes]
            assert min(p) >= -1e-14 and abs(sum(p)-1) < 1e-13
            tags.append(np.maximum(p,0))
    return np.array(tags)


def sample(laws, seed):
    streams = np.random.SeedSequence(seed).spawn(3)
    left, right, meter = [np.random.Generator(np.random.PCG64(s)) for s in streams]
    settings = 2*left.integers(0, 2, SHOTS, dtype=np.uint8) + right.integers(0, 2, SHOTS, dtype=np.uint8)
    draws = meter.random(SHOTS)
    threshold = laws.cumsum(axis=1)
    tag_and_signs = np.sum(draws[:, None] >= threshold[settings],axis=1).astype(np.uint8)
    receipt = settings * 8 + tag_and_signs
    assert max(receipt) < 32
    return np.bincount(receipt, minlength=32).reshape(4,2,4), receipt.tobytes()


def metrics(counts):
    selected = counts[:, 1, :]
    n = selected.sum(axis=1)
    signs = np.array([1, -1, -1, 1])
    e = (selected@signs)/n
    return dict(heralds=int(n.sum()), heraldRate=float(n.sum()/counts.sum()),
                chsh=float(e@[1,1,1,-1]), chshSE=float(np.sqrt(sum((1-e**2)/(n-1)))))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--verify",action="store_true")
    ap.add_argument("--trial")
    opt = ap.parse_args()
    raw = (DATA/"encounter-swap-sources.json").read_bytes()
    source = json.loads(raw)
    routes = source["materialRoutes"]
    adjacency = {(i,j) for i in range(12) for j in range(12) if len(routes[i][j])==2}
    assert len(adjacency)==60
    branches = {name:six_stock(held) for name,held in PLANS.items()}
    laws = {(name,ref):booked_law(out,source["axes"][ref]) for name,out in branches.items()
            for ref in ["primary","held"]}
    rows, audits, journals = [], {}, bytearray()
    for bi, board in enumerate(["l202","l13"]):
        meta = source["boards"][board]
        blob = (DATA/meta["file"]).read_bytes()
        assert sha(blob) == meta["sha256"]
        packet = json.loads(gzip.decompress(blob))
        sha_book = hashlib.sha256()
        tallies = Counter()
        for packed in packet["rows"]:
            row = dict(zip(packet["columns"],packed))
            assert len({row[k] for k in ["remoteA","faceA","faceB","remoteB"]})==4
            if opt.trial and not opt.trial.startswith(board+"-s"+str(row["ordinal"])+"-"):
                continue
            representatives = list(meta["orientationExamples"].values())
            for pi, (name,held) in enumerate(PLANS.items()):
                physical = [audit_path(row,side,skip,adjacency) for side,skip in zip("AB",held)]
                compact = json.dumps([row["ordinal"],pi,physical],separators=(",",":")).encode()+b"\n"
                sha_book.update(compact)
                tallies[name] += 1
                if row["ordinal"] not in representatives:
                    continue
                for ri,ref in enumerate(["primary","held"]):
                    trial_id = "-".join([board,"s"+str(row["ordinal"]),name,ref])
                    if opt.trial and trial_id != opt.trial:
                        continue
                    seed=[1089017,bi,row["ordinal"],pi,ri]
                    counts, shot_bytes = sample(laws[name,ref], seed)
                    rec=dict(id=trial_id,board=board,ordinal=row["ordinal"],plan=name,
                             reference=ref,owners=[row[k] for k in ["remoteA","faceA","faceB","remoteB"]],
                             facingRoutes=[row["routeA"],row["routeB"]],stockAtMouth=physical,
                             seed=seed,shots=SHOTS,counts=counts.tolist(),journalSHA256=sha(shot_bytes),
                             firstReceipt=shot_bytes[0],observed=metrics(counts))
                    if opt.trial:
                        print(json.dumps(rec));return
                    rec["journalOffset"]=len(journals)
                    journals.extend(shot_bytes)
                    rows.append(rec)
        audits[board]=dict(sources=meta["sources"],plans=dict(tallies),pathReceiptSHA256=sha_book.hexdigest(),
                           sourceSHA256=meta["sha256"])
    if opt.trial:
        raise ValueError("Unknown material routing instrument")
    groups = {}
    for board in audits:
        groups[board]={}
        for ref in ["primary","held"]:
            groups[board][ref]={}
            for name in PLANS:
                sat=[r for r in rows if r["board"]==board and r["reference"]==ref and r["plan"]==name]
                counts=np.sum([r["counts"] for r in sat],axis=0)
                assert len(sat)==4
                groups[board][ref][name]=metrics(counts)
    document=dict(schema="ldc.native-swap-routes/v1",sourceSHA256=sha(raw),
                  physicalColumns=["owner","birthPort","mouthPort","finalTaggedPort","stockAtMouthStartedAt"],
                  plans=PLANS,structuralAudits=audits,remoteBranchDenominator=64,
                  remoteBranchNumerators={k:[m.tolist() for m in v] for k,v in branches.items()},
                  finiteLaws={n:{r:laws[n,r].tolist() for r in ["primary","held"]} for n in PLANS},
                  groups=groups,records=rows,preparations=len(rows),exposures=len(rows)*SHOTS,
                  journalFile="encounter-swap-route-shots.bin",journalSHA256=sha(journals))
    out=(json.dumps(document,allow_nan=False,separators=(",",":"))+"\n").encode()
    path=DATA/"encounter-swap-routes.json"
    if opt.verify:
        assert out==path.read_bytes()
        assert bytes(journals)==(DATA/document["journalFile"]).read_bytes()
    else:
        path.write_bytes(out)
        (DATA/document["journalFile"]).write_bytes(journals)
    print("Checked", sum(sum(v["plans"].values()) for v in audits.values()),"native delivery receipts;",len(rows),"independent six-stock trials.")
    print(groups["l202"]["held"])


if __name__=="__main__":
    main()
