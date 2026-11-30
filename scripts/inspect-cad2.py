import ezdxf
from collections import defaultdict

path = r"C:\Users\kian\Desktop\iau-mashhad-3d\content\campus\cad\dxf\iau-mashhad-campus.dxf"
doc = ezdxf.readfile(path)
msp = doc.modelspace()

layer_box = defaultdict(lambda: [1e18, 1e18, -1e18, -1e18, 0])


def add(layer, x, y):
    b = layer_box[layer]
    b[0] = min(b[0], x)
    b[1] = min(b[1], y)
    b[2] = max(b[2], x)
    b[3] = max(b[3], y)
    b[4] += 1


for e in msp:
    layer = e.dxf.layer
    t = e.dxftype()
    try:
        if t == "LWPOLYLINE":
            for x, y, *_ in e.get_points("xy"):
                add(layer, float(x), float(y))
        elif t == "LINE":
            add(layer, float(e.dxf.start.x), float(e.dxf.start.y))
            add(layer, float(e.dxf.end.x), float(e.dxf.end.y))
        elif t == "INSERT":
            add(layer, float(e.dxf.insert.x), float(e.dxf.insert.y))
        elif t == "TEXT":
            add(layer, float(e.dxf.insert.x), float(e.dxf.insert.y))
        elif t == "CIRCLE":
            add(layer, float(e.dxf.center.x), float(e.dxf.center.y))
        elif t == "POINT":
            add(layer, float(e.dxf.location.x), float(e.dxf.location.y))
    except Exception:
        pass

print("layer extents (minE minN maxE maxN count)")
for layer, b in sorted(layer_box.items(), key=lambda kv: -kv[1][4]):
    print(f"{layer:28} {b[0]:.1f} {b[1]:.1f} {b[2]:.1f} {b[3]:.1f} n={b[4]}")

# Expected campus UTM approx
print("\nexpected campus around E=725744 N=4026669")
# BLD polys detail
print("\nBLD polys:")
for i, e in enumerate(msp.query("LWPOLYLINE")):
    if e.dxf.layer != "BLD":
        continue
    pts = list(e.get_points("xy"))
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    area = 0.0
    for j in range(len(pts) - 1):
        area += pts[j][0] * pts[j + 1][1] - pts[j + 1][0] * pts[j][1]
    area = abs(area) * 0.5
    if e.closed:
        # include close edge approx already if closed flag with repeated?
        pass
    print(
        i,
        "pts",
        len(pts),
        "closed",
        e.closed,
        "bbox",
        round(min(xs), 1),
        round(min(ys), 1),
        round(max(xs), 1),
        round(max(ys), 1),
        "area",
        round(area, 1),
    )
