"""Face chart of the enrolled gateway graph of one observer's component on a complete sphere.

Input: the native wiring written by export_wiring.mjs. Owner a, gateway slot s leads to owner
peers[a, s], slot back[a, s]. A gateway is enrolled when both owners offer it.

Construction
  dart        the pair (a, s), stored as the index 3a + s. It names corner s of owner a.
  native face one orbit of dart -> (peer, (back + 1) mod 3). The orbit walks round one corner
              point of the native screen. It has 5 members at the twelve corners of the screen
              and 6 members everywhere else.
  seam        one enrolled gateway between two members of the observer's enrolled component.
  chart face  native faces joined across every gateway that is no seam. These are the faces of
              the component drawn on the screen. A seam with the same face on both sides is a
              bridge. It bounds no face and carries no wave.
  area        native corners of the face divided by 6. A hexagon has area 1, a pentagon 5/6,
              and the areas of one chart add to owners / 2 exactly.
  islands     an enrolled gateway outside the component is no seam. Rule 'absorb' (default) joins
              faces across it like across an abstained gateway. Rule 'hole' joins across abstained
              gateways only and drops a native face that touches no seam of the component (the
              inside of a closed ring of outside owners). The two rules differ only when such a
              ring exists. Under 'hole' the areas add to less than owners / 2.
  C           seams x faces. Row i holds +1 at the face of corner (a, s) and -1 at the face of
              corner (b, t) for the seam from owner a, slot s to owner b, slot t with a < b.

Counts, areas and gateway distances are exact integers. Nothing here is a reading of a clock.
"""
import json

import numpy as np
import scipy.sparse as sp
from scipy.sparse import csgraph


def load_wiring(source):
    """Read one wiring document from a path, a JSON string or a parsed dictionary."""
    if isinstance(source, dict):
        doc = source
    elif isinstance(source, (bytes, bytearray)) or (isinstance(source, str) and source.lstrip().startswith("{")):
        doc = json.loads(source)
    else:
        with open(source) as handle:
            doc = json.load(handle)
    n = int(doc["owners"])
    wiring = {
        "level": int(doc["level"]),
        "seed": str(doc["seed"]),
        "owners": n,
        "peers": np.asarray(doc["peers"], dtype=np.int64).reshape(n, 3),
        "back": np.asarray(doc["back"], dtype=np.int64).reshape(n, 3),
        "enrolled": np.asarray(doc["enrolled"], dtype=np.int64).reshape(n, 3) != 0,
        "settlement": doc.get("settlement"),
    }
    if "first_receipts" in doc:
        wiring["receipts"] = np.asarray(doc["first_receipts"]["versions"], dtype=np.int64)
        wiring["last_productive_version"] = int(doc["first_receipts"]["last_productive_version"])
    if "corners" in doc:
        wiring["corners"] = np.asarray(doc["corners"], dtype=np.float64).reshape(n, 3, 3)
    return wiring


def native_faces(peers, back):
    """Orbits of dart -> (peer, (back + 1) mod 3). Returns the orbit of every dart and the orbit sizes."""
    n = peers.shape[0]
    darts = np.arange(3 * n)
    step = (3 * peers + (back + 1) % 3).reshape(-1)
    if not np.array_equal(np.sort(step), darts):
        raise ValueError("The corner walk is no permutation of the darts.")
    label = darts.copy()
    size = np.zeros(3 * n, dtype=np.int64)
    cursor = step.copy()
    turns = 1
    while True:
        closed = (cursor == darts) & (size == 0)
        size[closed] = turns
        if size.all():
            break
        if turns > 64:
            raise ValueError("A corner walk fails to close within 64 turns.")
        label = np.minimum(label, cursor)
        cursor = step[cursor]
        turns += 1
    first, face = np.unique(label, return_inverse=True)
    return face.astype(np.int64), size[first]


def gateway_distances(peers, enrolled, source):
    """Enrolled gateways from `source` to every owner (breadth first), -1 for an owner it never reaches."""
    n = peers.shape[0]
    dist = np.full(n, -1, dtype=np.int64)
    dist[source] = 0
    frontier = np.array([source], dtype=np.int64)
    d = 0
    while frontier.size:
        d += 1
        reach = peers[frontier][enrolled[frontier]]
        reach = np.unique(reach[dist[reach] < 0])
        dist[reach] = d
        frontier = reach
    return dist


class Chart:
    """The face chart of one observer's enrolled component. See the module text for the fields."""

    def area(self, rule="corners"):
        """Face areas. 'corners' is the chart's rule. 'unit' is a mutant that gives every native face area 1."""
        if rule == "corners":
            return self.area6 / 6.0
        if rule == "unit":
            return self.natives.astype(np.float64)
        raise ValueError("Unknown area rule " + str(rule))

    def outward(self, owner):
        """Seams of one owner with the sign that turns a stored seam value into its outward reading.

        Returns (slots, seams, signs) for the slots of the owner that are seams of the chart.
        """
        darts = 3 * owner + np.arange(3)
        seams = self.seam_of[darts]
        keep = seams >= 0
        signs = np.where(self.seam_a[seams[keep]] == owner, 1.0, -1.0)
        return np.arange(3)[keep], seams[keep], signs

    def summary(self):
        return {
            "level": self.level, "seed": self.seed, "enrollment": "full" if self.full else "registered",
            "owners": self.owners, "component": self.V, "seams": self.S, "faces": self.F,
            "bridges": int(self.bridge.sum()), "euler": self.V - self.S + self.F,
            "native_faces": int(self.native_size.size),
            "native_pentagons": int((self.native_size == 5).sum()),
            "native_hexagons": int((self.native_size == 6).sum()),
            "area_sixths_total": int(self.area6.sum()), "area_sixths_largest": int(self.area6.max()),
            "abstained_gateways": self.abstained_gateways,
            "enrolled_gateways_outside_component": self.outside_gateways,
            "faces_joined_only_across_outside_gateways": self.outside_joins,
            "greatest_gateway_distance": int(self.hops.max()),
        }


def build(wiring, full=False, observer=0, islands="absorb"):
    """Build the chart of `observer`'s enrolled component. `full` enrolls every gateway (the regular screen)."""
    if islands not in ("absorb", "hole"):
        raise ValueError("Unknown island rule " + str(islands))
    chart = Chart()
    n = wiring["owners"]
    peers, back = wiring["peers"], wiring["back"]
    enrolled = np.ones((n, 3), dtype=bool) if full else wiring["enrolled"].copy()
    partner = (3 * peers + back).reshape(-1)                     # the far end of every dart's gateway
    darts = np.arange(3 * n)
    if not np.array_equal(partner[partner], darts):
        raise ValueError("A gateway has no matching far end.")
    flat = enrolled.reshape(-1)
    if not np.array_equal(flat, flat[partner]):
        raise ValueError("A gateway is enrolled at one end only.")
    hops = gateway_distances(peers, enrolled, observer)
    member = hops >= 0
    owner = darts // 3
    is_seam = flat & member[owner]
    native, native_size = native_faces(peers, back)
    faces = native_size.size
    if faces != n // 2 + 2 or set(np.unique(native_size).tolist()) - {5, 6} or int((native_size == 5).sum()) != 12:
        raise ValueError("The native faces are not twelve pentagons and owners/2 - 10 hexagons.")

    def classes(removed):
        a, b = native[removed], native[partner[removed]]
        graph = sp.coo_matrix((np.ones(a.size, dtype=np.int8), (a, b)), shape=(faces, faces))
        count, label = csgraph.connected_components(graph, directed=False)
        # Number the classes by their first native face.
        first = np.full(count, faces, dtype=np.int64)
        np.minimum.at(first, label, np.arange(faces))
        rank = np.empty(count, dtype=np.int64)
        rank[np.argsort(first)] = np.arange(count)
        return count, rank[label]

    F, of_native = classes(~is_seam)
    # Joining across abstained gateways only leaves the inside of a closed ring of outside owners as a
    # face of its own. `outside_joins` counts those native-face classes.
    F_abstained, of_native_abstained = classes(~flat)
    chart.outside_joins = int(F_abstained - F)
    chart.abstained_gateways = int((~flat).sum() // 2)
    chart.outside_gateways = int((flat & ~member[owner]).sum() // 2)
    first_end = is_seam & (owner < peers.reshape(-1))
    seam_darts = np.flatnonzero(first_end)
    if islands == "hole":
        touched = np.zeros(F_abstained, dtype=bool)
        touched[of_native_abstained[native[seam_darts]]] = True
        touched[of_native_abstained[native[partner[seam_darts]]]] = True
        renumber = np.full(F_abstained, -1, dtype=np.int64)
        renumber[touched] = np.arange(int(touched.sum()))
        of_native = renumber[of_native_abstained]
        if int(touched.sum()) != F:
            raise ValueError("The two island rules disagree on the number of faces.")

    face = of_native[native]
    S = seam_darts.size
    seam_of = np.full(3 * n, -1, dtype=np.int64)
    seam_of[seam_darts] = np.arange(S)
    seam_of[partner[seam_darts]] = np.arange(S)
    plus, minus = face[seam_darts], face[partner[seam_darts]]
    bridge = plus == minus
    live = np.flatnonzero(~bridge)
    C = sp.coo_matrix(
        (np.concatenate([np.ones(live.size), -np.ones(live.size)]),
         (np.concatenate([live, live]), np.concatenate([plus[live], minus[live]]))),
        shape=(S, F)).tocsr()

    chart.level, chart.seed, chart.owners, chart.full, chart.observer = wiring["level"], wiring["seed"], n, bool(full), observer
    chart.peers, chart.back, chart.enrolled = peers, back, enrolled
    chart.member, chart.hops = member, hops
    chart.native, chart.native_size = native, native_size
    chart.face = face
    chart.islands = islands
    chart.area6 = np.bincount(face[face >= 0], minlength=F).astype(np.int64)
    chart.natives = np.bincount(of_native[of_native >= 0], minlength=F).astype(np.int64)
    chart.seam_of = seam_of
    chart.seam_a, chart.seam_slot = seam_darts // 3, seam_darts % 3
    chart.seam_b, chart.seam_back = partner[seam_darts] // 3, partner[seam_darts] % 3
    chart.plus, chart.minus, chart.bridge, chart.C = plus, minus, bridge, C
    chart.V, chart.S, chart.F = int(member.sum()), int(S), int(F)
    if islands == "absorb" and chart.area6.sum() != 3 * n:
        raise ValueError("The face areas fail to add to owners / 2.")
    if chart.V - chart.S + chart.F != 2:
        raise ValueError("The chart is no sphere: V - E + F = %d." % (chart.V - chart.S + chart.F))
    return chart


if __name__ == "__main__":
    import sys

    for path in sys.argv[1:]:
        w = load_wiring(path)
        for full in (False, True):
            print(json.dumps(build(w, full=full).summary(), sort_keys=True))
