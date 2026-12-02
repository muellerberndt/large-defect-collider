"""Find a balanced six-gateway interferometer base with two mutually enrolled native lanes."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from volume_boundary import DATA, source_board, require


def build(board, aperture, target_edge=None):
    provenance, rows = source_board(board, aperture)
    sites = {n["offset"]: n for n in aperture["stations"]}
    center = aperture["stations"][aperture["center_index"]]["offset"]
    neighbors = {i: sorted(g["offset"] for g in n["neighbors"] if g["offset"] in sites and g["offset"] in rows and
                           g["verified"] and g["enrolled"] and g["peer_enrolled"]) for i, n in rows.items() if i in sites}
    cycles = set()
    def walk(seq):
        here = seq[-1]
        for nxt in neighbors[here]:
            if len(seq) == 6:
                if nxt == seq[0]:
                    cycles.add(min(tuple(seq), tuple([seq[0], *reversed(seq[1:])])))
            elif nxt > seq[0] and nxt not in seq:
                walk([*seq, nxt])
    for idx in neighbors:
        walk([idx])
    require(bool(cycles), "There is no mutually enrolled six-cycle in this aperture")
    def key(cycle):
        return min(sites[i]["ring"] for i in cycle), cycle
    def routes_of(cycle):
        receiver=min(cycle,key=lambda i:(sites[i]["ring"],i));r=cycle.index(receiver)
        return (list(reversed([cycle[(r+i)%6] for i in range(4)])),
                list(reversed([cycle[(r-i)%6] for i in range(4)])))
    if target_edge is not None:
        cycles={c for c in cycles if any(tuple(l[:2])==target_edge for l in routes_of(c))}
        require(bool(cycles), "The requested native target has no enrolled launch-to-slit cycle")
    cycle=min(cycles,key=key);route1,route2=routes_of(cycle);receiver=route1[-1]
    if target_edge is not None and tuple(route2[:2])==target_edge:
        route1,route2=route2,route1
    require(route1[0] == route2[0] and route1[-1] == route2[-1] and set(route1[1:-1]).isdisjoint(route2[1:-1]),
            "Lanes do not split and rejoin")
    def receipts(route):
        result = []
        for a, b in zip(route, route[1:]):
            ab = next(g for g in rows[a]["neighbors"] if g["offset"] == b)
            ba = rows[b]["neighbors"][ab["reverse_slot"]]
            u, v = ab["service_receipt"], ba["service_receipt"]
            require(ab["verified"] and ba["verified"] and ab["enrolled"] and ba["enrolled"] and
                    ba["offset"] == a and ab["service_rank"] == ba["service_rank"] and
                    (u >> 4, u & 3, u >> 2 & 3) == (v >> 4, v >> 2 & 3, v & 3),
                    "Optical lane lacks an acknowledged reciprocal native appointment")
            result.append({"from": a, "to": b, "slots": [ab["slot"], ba["slot"]],
                           "material_words": [u,v], "native_rank": ab["service_rank"]})
        return result
    return {"board": board, "center": center, "receiver": receiver, "source": route1[0], "slits": [route1[1],route2[1]],
            "lanes": [route1, route2], "gateway_receipts": [receipts(route1),receipts(route2)],
            "origin_entries_at_center": {str(i):sites[i]["report"] for i in sorted(cycle)},
            "receiver_hops_from_center": sites[receiver]["ring"],
            "native_material_and_gateway_rows_sha256": provenance["native_material_and_gateway_rows_sha256"]}


if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("--verify",action="store_true")
    raw=(DATA/"volume-apertures.json").read_bytes()
    result={"format":1,"aperture_sha256":sha256(raw).hexdigest(),"boards":{n:build(n,b) for n,b in json.loads(raw)["boards"].items()}}
    bytes_out=(json.dumps(result,separators=(",",":"))+"\n").encode();path=DATA/"volume-interferometer-native.json"
    if parser.parse_args().verify:require(path.read_bytes()==bytes_out,"Native interferometer routes differ")
    else:path.write_bytes(bytes_out)
    print(json.dumps(result,indent=2))
