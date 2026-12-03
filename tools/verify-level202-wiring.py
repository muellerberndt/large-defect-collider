"""Check every Level 202 catalogue tile and gateway against native triangle subdivision."""
from argparse import ArgumentParser
from collections import Counter
from hashlib import file_digest, sha256
import gzip
import json
from pathlib import Path

import numpy as np


def require(condition, message):
    if not np.all(condition):
        raise ValueError(message)


def triangle_keys(a, b, depth):
    """Invert the ordered child maps from exact three-coordinate centroids."""
    side = 3 << depth
    c = side - a - b
    keys = np.zeros(a.shape, dtype=np.int64)
    for _ in range(depth):
        side //= 2
        digit = np.select([a > side, b > side, c > side], [0, 1, 2], default=3)
        keys = 4 * keys + digit
        first, second, third = (digit == x for x in range(3))
        a, b, c = (np.select([first, second, third], [a - side, b - side, c - side], default=side - c),
                   np.select([first, second, third], [b, c, a], default=side - a),
                   np.select([first, second, third], [c, a, b], default=side - b))
    require((a == 1) & (b == 1) & (c == 1), "Invalid native centroid")
    return keys


def neighbors(keys, slot, depth):
    """Reflect the selected child edge, crossing parent edges only when necessary."""
    if depth == 0:
        raise ValueError("The catalogue aperture crossed its registered ancestor face")
    child = keys % 4
    base = keys - child
    local = (child == 3) | (slot == 1)
    peer = base + np.where(child == 3, (slot + 1) % 3, 3)
    back = np.where(child == 3, 1, (child + 2) % 3)
    edge = ~local
    if np.any(edge):
        leading = slot[edge] == 0
        parent_slot = np.where(leading, child[edge], (child[edge] + 2) % 3)
        parent, facing = neighbors(keys[edge] // 4, parent_slot, depth - 1)
        peer[edge] = 4 * parent + np.where(leading, (facing + 1) % 3, facing)
        back[edge] = np.where(leading, 2, 0)
    return peer, back


def verify(folder):
    raw = (folder/"manifest.json").read_bytes()
    manifest = json.loads(raw)
    board = manifest["boards"]["l202"]
    side = manifest["cells_per_side"]
    depth = board["depth"]
    coordinates = [tuple(map(int, name.split(","))) for name in board["tiles"]]
    x0, y0 = np.min(coordinates, axis=0) * side - 1
    width, height = (np.max(coordinates, axis=0) + 1) * side - [x0, y0] + 1
    shape = (height, width, 2)
    keys = np.full(shape, -1, dtype=np.int64)
    planes_per_cell = manifest["bytes_per_cell"]
    if planes_per_cell not in (9,24):
        raise ValueError("Unrecognized tile plane order")
    record = np.zeros((*shape, planes_per_cell), dtype=np.uint8)
    sections = []
    counts = Counter()
    packed = None
    if planes_per_cell == 24:
        packed = (folder/manifest["pack"]["name"]).open("rb")
        require(file_digest(packed,"sha256").hexdigest()==manifest["pack"]["sha256"],"Complete tile pack digest differs")
        owners = np.full(board["summary"]["archived_stations"],-1,dtype=np.int64)
    for name, (file, count, size, zipped_hash, raw_hash, *offset) in board["tiles"].items():
        if packed is None:
            compressed = (folder/"l202"/file).read_bytes()
        else:
            require(file == manifest["pack"]["name"],"Tile index points outside the registered pack")
            packed.seek(offset[0])
            compressed = packed.read(size)
        require(len(compressed) == size and sha256(compressed).hexdigest() == zipped_hash, "Bad compressed tile "+file)
        data = gzip.decompress(compressed)
        require(sha256(data).hexdigest() == raw_hash, "Bad tile contents "+file)
        planes = np.frombuffer(data,dtype=np.uint8).reshape(planes_per_cell,side,side,2)
        y, x, parity = np.nonzero(planes[0] & 128)
        require(len(x) == count, "Tile count differs from its receiver data")
        tx, ty = map(int,name.split(","))
        x += tx*side
        y += ty*side
        address = triangle_keys(3*x+parity+1, 3*y+parity+1, depth)
        if packed:
            indices = planes[20:24,y % side,x % side,parity].T.copy().view("<u4").ravel()
            require(np.all(indices<len(owners)) and np.unique(indices).size==indices.size and np.all(owners[indices]==-1),
                    "Invalid or duplicated native storage row")
            owners[indices]=address
        position = (y-y0, x-x0, parity)
        keys[position] = address
        record[position] = planes[:,y % side,x % side,parity].T
        sections.append((slice(ty*side-y0,(ty+1)*side-y0),slice(tx*side-x0,(tx+1)*side-x0)))
        counts["populated_tiles"] += 1
    if packed:
        packed.close()
        require(owners[0]>=0 and np.all(owners[1:]>owners[:-1]),"Storage index does not reproduce native key ordering")
    for yrange, xrange in sections:
        y, x, parity = np.nonzero(keys[yrange,xrange] >= 0)
        y += yrange.start
        x += xrange.start
        local = keys[y,x,parity]
        home = record[y,x,parity]
        core = (home[:,0] & 64) != 0
        if planes_per_cell == 24:
            signed = home[:,9:17].view("i1")
            third_sums = np.where(signed[:,:3]==-128,0,signed[:,:3]).sum(axis=1)
            require(third_sums==signed[:,6].astype(int)-signed[:,5],"Budget differs from the two charge cuts")
            require(np.all(home[:,17:20]<12,axis=1) & (home[:,17]!=home[:,18]) & (home[:,18]!=home[:,19])
                    & (home[:,17]!=home[:,19]),"Gateway-to-material-port assignment is invalid")
        counts.update(archived_stations=len(x), reporting_stations=int(core.sum()), halo_stations=int((~core).sum()))
        sign = 1 - 2*parity
        # A triangle of either orientation has three possible neighbours.
        adjacent = [(y, x, 1-parity), (y, x-sign, 1-parity), (y-sign, x, 1-parity)]
        candidates = np.stack([keys[where] for where in adjacent],axis=1)
        for slot in range(3):
            predicted, back = neighbors(local, np.full_like(local,slot), depth)
            direction = (home[:,2] >> (2*slot)) & 3
            outside = direction == 3
            require(~outside | (~core & ~np.any(candidates == predicted[:,None],axis=1)),
                    "Unobserved port is in the core or has a stored matching neighbour")
            counts["exterior_directed_ports"] += int(outside.sum())
            for which, where in enumerate(adjacent):
                mask = direction == which
                require(candidates[mask,which] == predicted[mask], "Tile connects the wrong native addresses")
                facing = record[tuple(axis[mask] for axis in where)]
                reverse = back[mask]
                idx = np.arange(len(reverse))
                require((facing[:,2] >> (2*reverse)) & 3 == which, "Peer does not point back at the registered slot")
                if planes_per_cell == 24:
                    lflux=home[mask,9+slot].view("i1")
                    rflux=facing[idx,9+reverse].view("i1")
                    require(((lflux==-128)&(rflux==-128))|(lflux.astype(int)==-rflux.astype(int)),
                            "Peer electrical reader disagrees")
                require(home[mask,3+slot] == facing[idx,3+reverse], "Peer service rank differs")
                left, right = home[mask,6+slot], facing[idx,6+reverse]
                require((left >> 4 == right >> 4) & ((left & 3) == ((right >> 2) & 3))
                        & (((left >> 2) & 3) == (right & 3)), "Peer's service receipt differs")
                mutual = ((home[mask,0] >> slot) & (facing[:,0] >> reverse) & 1).astype(bool)
                rank = home[mask,3+slot]
                require(mutual == ((rank > 0) & (rank < 255)), "Enrollment and service disagree")
                counts.update(internal_directed_ports=len(reverse), mutual_directed_ports=int(mutual.sum()),
                              core_core_directed_ports=int((core[mask] & ((facing[:,0] & 64) != 0)).sum()))
    require(dict(counts) == board["summary"], "Wiring census differs from the catalogue manifest")
    return {"board":"l202", "manifest_sha256":sha256(raw).hexdigest(), **counts}


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--tiles", type=Path, default=Path(__file__).resolve().parents[1]/"docs/LSS/data/native-wiring")
    print(json.dumps(verify(parser.parse_args().tiles),indent=2))
