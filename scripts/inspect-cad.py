import ezdxf
from collections import Counter

path = r"C:\Users\kian\Desktop\iau-mashhad-3d\content\campus\cad\dxf\iau-mashhad-campus.dxf"
doc = ezdxf.readfile(path)
msp = doc.modelspace()

for k in ["$DWGCODEPAGE", "$CODEPAGE", "$ACADVER", "$INSUNITS", "$MEASUREMENT"]:
    try:
        print(k, doc.header[k])
    except Exception as e:
        print(k, "ERR", e)

cands = []
for e in msp.query("TEXT"):
    t = e.dxf.text or ""
    h = float(e.dxf.height or 0)
    if e.dxf.layer in ("0", "LEGEND", "STATION", "BUILDING", "BLD", "Building_H") or h >= 3:
        cands.append((h, e.dxf.layer, repr(t), float(e.dxf.insert.x), float(e.dxf.insert.y)))
cands.sort(reverse=True)
print("--- large/label texts ---")
for row in cands[:50]:
    print(row)

print("--- blocks ---")
print(Counter(e.dxf.name for e in msp.query("INSERT")).most_common(40))

print("--- building-like poly counts ---")
for layer in ["BUILDING", "BLD", "Building_H", "Wall", "WAL", "Asphalt_Road", "Path", "PARK", "Grass_Land", "Forest", "Curb"]:
    n = 0
    for e in msp:
        if e.dxf.layer == layer and e.dxftype() in ("LWPOLYLINE", "POLYLINE", "LINE", "HATCH"):
            n += 1
    print(layer, n)

# bbox of BUILDING polys
xs, ys = [], []
for e in msp.query("LWPOLYLINE"):
    if e.dxf.layer not in ("BUILDING", "BLD", "Building_H"):
        continue
    for x, y, *_ in e.get_points("xy"):
        xs.append(x)
        ys.append(y)
if xs:
    print("building bbox", min(xs), min(ys), max(xs), max(ys), "count pts", len(xs))
