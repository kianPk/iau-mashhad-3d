import ezdxf
import re
from collections import Counter

path = r"C:\Users\kian\Desktop\iau-mashhad-3d\content\campus\cad\dxf\iau-mashhad-campus.dxf"
doc = ezdxf.readfile(path)
msp = doc.modelspace()

# Campus survey window from PT-* layers
E0, E1 = 725450, 726050
N0, N1 = 4026350, 4026750


def in_campus(x, y):
    return E0 <= x <= E1 and N0 <= y <= N1


print("=== LWPOLYLINE in campus window ===")
for e in msp.query("LWPOLYLINE"):
    pts = [(float(x), float(y)) for x, y, *_ in e.get_points("xy")]
    if not pts:
        continue
    cx = sum(p[0] for p in pts) / len(pts)
    cy = sum(p[1] for p in pts) / len(pts)
    if not in_campus(cx, cy):
        continue
    print(e.dxf.layer, "pts", len(pts), "closed", e.closed, "c", round(cx, 1), round(cy, 1))

print("\n=== LINE counts in campus by layer ===")
lc = Counter()
for e in msp.query("LINE"):
    if in_campus(float(e.dxf.start.x), float(e.dxf.start.y)) or in_campus(float(e.dxf.end.x), float(e.dxf.end.y)):
        lc[e.dxf.layer] += 1
print(lc.most_common(30))

print("\n=== TEXT samples PT-CORD / layer0 in campus ===")
for e in msp.query("TEXT"):
    x, y = float(e.dxf.insert.x), float(e.dxf.insert.y)
    if not in_campus(x, y):
        continue
    if e.dxf.layer in ("PT-CORD", "0", "LEGEND", "STATION") or float(e.dxf.height or 0) > 1.5:
        t = e.dxf.text
        if e.dxf.layer == "PT-CORD" and not re.search(r"\d", t or ""):
            continue
        print(e.dxf.layer, round(float(e.dxf.height or 0), 2), repr(t)[:80], round(x, 1), round(y, 1))

print("\n=== HATCH in campus ===")
for e in msp.query("HATCH"):
    try:
        paths = list(e.paths)
    except Exception:
        continue
    # rough
    print("hatch", e.dxf.layer, "paths", len(paths))
