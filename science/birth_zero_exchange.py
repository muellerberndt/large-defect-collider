"""Select the uniform exchange mode after a tagged strict birth has propagated."""
from collections import deque
from hashlib import sha256
import json

import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import laplacian
from scipy.sparse.linalg import expm_multiply

from birth_exchange_audit import DATA, graph


def combining_tree(size, edges, root):
    """Choose native edges on which a sequence of splitters collects the uniform mode."""
    neighbours = [[] for _ in range(size)]
    for a, b in edges:
        neighbours[a].append(b)
        neighbours[b].append(a)
    parent = {root: root}
    order = []
    queue = deque([root])
    while queue:
        node = queue.popleft()
        order.append(node)
        for child in sorted(neighbours[node]):
            if child not in parent:
                parent[child] = node
                queue.append(child)
    assert len(order) == size
    weights = [1] * size
    gates = []
    for child in reversed(order[1:]):
        node = parent[child]
        total = weights[node] + weights[child]
        gates.append((node, child, np.sqrt(weights[node] / total),
                      np.sqrt(weights[child] / total)))
        weights[node] = total
    return gates


def operate(stock, gates, inverse=False):
    stock = stock.copy()
    for a, b, cosine, sine in reversed(gates) if inverse else gates:
        if inverse:
            sine = -sine
        stock[a], stock[b] = (cosine * stock[a] + sine * stock[b],
                               -sine * stock[a] + cosine * stock[b])
    return stock


def measure():
    geometry_path = DATA / "compact-cells.json"
    geometry = json.loads(geometry_path.read_bytes())
    case = next(c for c in geometry["cases"] if c["id"] == 4293383343)
    size, edges = graph(case, geometry["internal"], radius=5)
    source = case["source"]["gateway"]
    partner = 12 * case["partner_cell"] + case["partner"]["gateway"]
    receiver_address = case["formation"]["receiver_offset"]
    receiver = next(i for i, cell in enumerate(case["cells"])
                    if cell["offset"] == receiver_address)
    ((_, _, _, receiver_port),) = [edge for edge in case["gateways"]
                                   if edge[0] == 0 and edge[2] == receiver]
    root = 12 * receiver + receiver_port
    assert (source, partner) in edges
    first, second = np.array(edges).T
    adjacency = coo_matrix((np.ones(2 * len(edges)),
                            (np.r_[first, second], np.r_[second, first])),
                           shape=(size, size))
    h = laplacian(adjacency).tocsr() * 0.5
    birth = np.zeros(size, dtype=complex)
    birth[[source, partner]] = [np.sqrt(0.5), -np.sqrt(0.5)]
    exposure = 4
    travelling = expm_multiply(-1j * exposure * h, birth)
    home = np.array([index // 12 in (0, case["partner_cell"]) for index in range(size)])
    assert np.isclose(np.vdot(birth, h @ birth), 3.5)
    assert np.isclose(np.linalg.norm(h @ birth)**2 - 3.5**2, 1.25)

    gates = combining_tree(size, edges, root)
    uniform = np.full(size, 1 / np.sqrt(size), dtype=complex)
    pointer_yes = np.zeros(size, dtype=complex)
    pointer_yes[root] = 1
    np.testing.assert_allclose(operate(uniform, gates), pointer_yes, atol=3e-14)
    accepted = operate(pointer_yes, gates, inverse=True)
    np.testing.assert_allclose(accepted, uniform, atol=3e-14)
    np.testing.assert_allclose(h @ accepted, 0, atol=3e-14)
    np.testing.assert_allclose(expm_multiply(-1j * exposure * h, accepted),
                               accepted, atol=3e-14)

    shots = 2**22
    seed = 20261202
    rng = np.random.default_rng(seed)
    readings = {}
    for label, stock, pulse in (("before_flight_pi", birth, True),
                                ("after_flight_idle", travelling, False),
                                ("after_flight_pi", travelling, True),
                                ("uniform_reference", uniform, False)):
        prepared = stock.copy()
        if pulse:
            prepared[root] *= -1
        output = operate(prepared, gates)
        np.testing.assert_allclose(operate(output, gates, inverse=True), prepared,
                                   atol=3e-14)
        probability = abs(output[root])**2
        if label == "after_flight_pi":
            np.testing.assert_allclose(probability, 4 * abs(stock[root])**2 / size,
                                       atol=1e-14)
        else:
            expected = float(label == "uniform_reference")
            np.testing.assert_allclose(probability, expected, atol=3e-14)
            probability = expected
        readings[label] = {"yes": int(rng.binomial(shots, probability)),
                           "predicted_probability": float(probability)}

    # The first local yes leaves the incident one-down stock at this port.
    # The mode reader acts on that stock before any reset or replacement.
    p_arrival = float(abs(travelling[root])**2)
    arrival_yes = int(rng.binomial(shots, p_arrival))
    p_uniform_after_arrival = float(abs(operate(pointer_yes, gates)[root])**2)
    np.testing.assert_allclose(p_uniform_after_arrival, 1 / size, atol=3e-14)
    both_yes = int(rng.binomial(arrival_yes, p_uniform_after_arrival))
    assert birth[root] == 0
    readings["same_stock_arrival_then_mode"] = {
        "arrival_yes": arrival_yes, "both_yes": both_yes,
        "predicted_joint_probability": p_arrival / size,
        "predicted_mode_probability_given_arrival": 1 / size,
    }
    return {
        "fixture": case["id"], "geometry_sha256": sha256(geometry_path.read_bytes()).hexdigest(),
        "source": [case["formation"]["source_offset"], source],
        "partner": [case["formation"]["partner_offset"], partner % 12],
        "pulse_and_pointer": [receiver_address, receiver_port],
        "ports": size, "seams": len(edges), "splitters_per_pass": len(gates),
        "free_exposure": exposure, "launch_mean_exchange_energy": 3.5,
        "probability_outside_forming_cells_before_pulse": float(np.sum(abs(travelling[~home])**2)),
        "receiver_port_probability_before_pulse": float(abs(travelling[root])**2),
        "accepted_exchange_energy": 0, "trials_per_arm": shots, "sampling_seed": seed,
        "readings": readings,
    }


if __name__ == "__main__":
    print(json.dumps(measure(), indent=2))
