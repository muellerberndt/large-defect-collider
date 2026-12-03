"""Regenerate the common oriented icosahedral carrier in both supported geometries."""
from decimal import Decimal, localcontext
import json
from pathlib import Path

OUTPUT = Path(__file__).resolve().parents[1] / "docs/LSS/sphere-frame.js"
FACES=((0,11,5),(0,5,1),(0,1,7),(0,7,10),(0,10,11),(1,5,9),(5,11,4),(11,10,2),(10,7,6),(7,1,8),
       (3,9,4),(3,4,2),(3,2,6),(3,6,8),(3,8,9),(4,9,5),(2,4,11),(6,2,10),(8,6,7),(9,8,1))

def generate(precision):
    with localcontext() as ctx:
        ctx.prec = precision
        phi = (1 + Decimal(5).sqrt()) / 2
        vertices = [(-1,phi,0),(1,phi,0),(-1,-phi,0),(1,-phi,0),
                    (0,-1,phi),(0,1,phi),(0,-1,-phi),(0,1,-phi),
                    (phi,0,-1),(phi,0,1),(-phi,0,-1),(-phi,0,1)]
        def normalize(vertex):
            coordinates = [Decimal(c) for c in vertex]
            norm = sum(c*c for c in coordinates).sqrt()
            return [float(c / norm) for c in coordinates]
        return {"vertices":[normalize(v) for v in vertices],"faces":FACES}

if __name__ == "__main__":
    frame = generate(145)
    if frame != generate(175):
        raise ValueError("Carrier frame changes at higher precision")
    OUTPUT.write_text("export const sphereFrame = "+json.dumps(frame,separators=(",",":"))+";\n")
