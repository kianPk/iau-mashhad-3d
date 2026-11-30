"""
Extract campus exterior from IAU Mashhad survey DWG/DXF (UTM) into local meters.
This CAD is a site plan (buildings/roads/trees), not floor plans.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import ezdxf

ROOT = Path(__file__).resolve().parents[1]
DXF = ROOT / "content/campus/cad/dxf/iau-mashhad-campus.dxf"
META = ROOT / "content/campus/meta.json"
OUT_BUILDINGS = ROOT / "content/campus/buildings.json"
OUT_ROADS = ROOT / "content/campus/roads.json"
OUT_TREES = ROOT / "content/campus/trees.json"
OUT_POIS = ROOT / "content/campus/pois.json"
OUT_REPORT = ROOT / "content/campus/cad/cad-extract-report.json"

# UTM zone 40N for Mashhad
UTM_ZONE = 40
UTM_NORTH = True


def utm_to_latlon(easting: float, northing: float, zone: int = 40, northern: bool = True):
    """Convert UTM to WGS84 (simplified USGS formulas)."""
    a = 6378137.0
    e2 = 0.00669437999014
    e1 = (1 - math.sqrt(1 - e2)) / (1 + math.sqrt(1 - e2))
    x = easting - 500000.0
    y = northing
    if not northern:
        y -= 10000000.0
    k0 = 0.9996
    lon0 = math.radians((zone - 1) * 6 - 180 + 3)
    m = y / k0
    mu = m / (a * (1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256))
    phi1 = (
        mu
        + (3 * e1 / 2 - 27 * e1**3 / 32) * math.sin(2 * mu)
        + (21 * e1**2 / 16 - 55 * e1**4 / 32) * math.sin(4 * mu)
        + (151 * e1**3 / 96) * math.sin(6 * mu)
    )
    n1 = a / math.sqrt(1 - e2 * math.sin(phi1) ** 2)
    t1 = math.tan(phi1) ** 2
    c1 = (e2 / (1 - e2)) * math.cos(phi1) ** 2
    r1 = a * (1 - e2) / (1 - e2 * math.sin(phi1) ** 2) ** 1.5
    d = x / (n1 * k0)
    lat = phi1 - (n1 * math.tan(phi1) / r1) * (
        d**2 / 2
        - (5 + 3 * t1 + 10 * c1 - 4 * c1**2 - 9 * (e2 / (1 - e2))) * d**4 / 24
        + (61 + 90 * t1 + 298 * c1 + 45 * t1**2 - 252 * (e2 / (1 - e2)) - 3 * c1**2) * d**6 / 720
    )
    lon = lon0 + (
        d
        - (1 + 2 * t1 + c1) * d**3 / 6
        + (5 - 2 * c1 + 28 * t1 - 3 * c1**2 + 8 * (e2 / (1 - e2)) + 24 * t1**2) * d**5 / 120
    ) / math.cos(phi1)
    return math.degrees(lat), math.degrees(lon)


def ll_to_local(lat: float, lon: float, origin: dict):
    m_lat = 111320.0
    m_lon = 111320.0 * math.cos(math.radians(origin["lat"]))
    x = (lon - origin["lon"]) * m_lon
    z = (origin["lat"] - lat) * m_lat  # south-positive local z
    return [round(x, 2), round(z, 2)]


def utm_to_local(e: float, n: float, origin: dict):
    lat, lon = utm_to_latlon(e, n, UTM_ZONE, UTM_NORTH)
    return ll_to_local(lat, lon, origin)


def poly_points(entity):
    pts = []
    if entity.dxftype() == "LWPOLYLINE":
        for x, y, *_ in entity.get_points("xy"):
            pts.append((float(x), float(y)))
        if entity.closed and pts and pts[0] != pts[-1]:
            pts.append(pts[0])
    elif entity.dxftype() == "POLYLINE":
        for v in entity.vertices:
            pts.append((float(v.dxf.location.x), float(v.dxf.location.y)))
        if entity.is_closed and pts and pts[0] != pts[-1]:
            pts.append(pts[0])
    return pts


def area_m2(pts):
    if len(pts) < 3:
        return 0.0
    a = 0.0
    for i in range(len(pts) - 1):
        x1, y1 = pts[i]
        x2, y2 = pts[i + 1]
        a += x1 * y2 - x2 * y1
    return abs(a) * 0.5


def centroid(pts):
    body = pts[:-1] if len(pts) > 1 and pts[0] == pts[-1] else pts
    if not body:
        return pts[0]
    xs = [p[0] for p in body]
    ys = [p[1] for p in body]
    return (sum(xs) / len(xs), sum(ys) / len(ys))


# Manual name map from known campus (CAD text encoding is broken SHX)
KNOWN = [
    # matched later by proximity to previous OSM named buildings if available
]


def load_prev_named():
    prev = json.loads(OUT_BUILDINGS.read_text(encoding="utf-8"))
    named = [b for b in prev if (b.get("priority") or 0) >= 40 or b.get("hasInterior")]
    return named


def main():
    meta = json.loads(META.read_text(encoding="utf-8"))
    origin = meta["origin"]
    doc = ezdxf.readfile(str(DXF))
    msp = doc.modelspace()

    # --- buildings from BLD / BUILDING ---
    raw_buildings = []
    for e in msp:
        if e.dxftype() not in ("LWPOLYLINE", "POLYLINE"):
            continue
        if e.dxf.layer not in ("BLD", "BUILDING", "Building_H"):
            continue
        pts = poly_points(e)
        if len(pts) < 4:
            continue
        a = area_m2(pts)
        if a < 40:  # skip tiny sheds
            continue
        raw_buildings.append({"utm": pts, "area": a, "layer": e.dxf.layer})

    raw_buildings.sort(key=lambda b: -b["area"])
    print("raw building polys", len(raw_buildings))

    prev_named = load_prev_named()

    def local_fp(utm_pts):
        return [utm_to_local(x, y, origin) for x, y in utm_pts]

    buildings = []
    used_named = set()
    colors = ["#3d5a80", "#4a6fa5", "#2f5d50", "#6b4f3a", "#5c6b73", "#7a5c45", "#355c7d", "#2a9d8f"]

    for i, rb in enumerate(raw_buildings):
        fp = local_fp(rb["utm"])
        # drop closing duplicate for storage? keep closed
        if fp[0] != fp[-1]:
            fp.append(fp[0])
        cx = sum(p[0] for p in fp[:-1]) / (len(fp) - 1)
        cz = sum(p[1] for p in fp[:-1]) / (len(fp) - 1)
        # match nearest previous named building within 45m
        match = None
        best = 1e9
        for nb in prev_named:
            if nb["id"] in used_named:
                continue
            ncx = sum(p[0] for p in nb["footprint"]) / len(nb["footprint"])
            ncz = sum(p[1] for p in nb["footprint"]) / len(nb["footprint"])
            d = math.hypot(cx - ncx, cz - ncz)
            if d < best:
                best = d
                match = nb
        if match and best < 55:
            used_named.add(match["id"])
            b = {
                **match,
                "footprint": fp,
                "entrance": [round(cx, 2), round(cz + (max(p[1] for p in fp) - min(p[1] for p in fp)) * 0.45, 2)],
                "area": round(rb["area"], 1),
                "source": "cad-bld",
            }
        else:
            # height heuristic from area
            h = 8 if rb["area"] < 400 else 12 if rb["area"] < 1200 else 16 if rb["area"] < 3000 else 20
            floors = max(1, round(h / 3.5))
            b = {
                "id": f"cad-b-{i+1}",
                "nameFa": f"ساختمان {i+1}",
                "nameEn": f"Building {i+1}",
                "floors": floors,
                "height": h,
                "color": colors[i % len(colors)],
                "footprint": fp,
                "entrance": [round(cx, 2), round(cz, 2)],
                "hasInterior": False,
                "tags": ["ساختمان"],
                "area": round(rb["area"], 1),
                "priority": 15 if rb["area"] > 800 else 8,
                "source": "cad-bld",
            }
        buildings.append(b)

    # ensure unmatched named buildings kept (fallback) if CAD didn't cover
    for nb in prev_named:
        if nb["id"] not in used_named:
            buildings.append({**nb, "source": nb.get("source", "osm-fallback")})

    buildings.sort(key=lambda b: -(b.get("priority") or 0))
    OUT_BUILDINGS.write_text(json.dumps(buildings, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("wrote buildings", len(buildings), "named matched", len(used_named))

    # --- roads ---
    road_layers = {
        "Asphalt_Road": ("secondary", 9.0),
        "Gravel_Road": ("residential", 6.0),
        "Track_Road": ("service", 4.5),
        "Path": ("footway", 2.4),
        "Curb": ("curb", 1.2),
        "RAMP": ("service", 5.0),
    }
    roads = []
    rid = 0
    for e in msp:
        layer = e.dxf.layer
        if layer not in road_layers:
            continue
        hw, width = road_layers[layer]
        if e.dxftype() in ("LWPOLYLINE", "POLYLINE"):
            pts = poly_points(e)
            if len(pts) < 2:
                continue
            local = [utm_to_local(x, y, origin) for x, y in pts]
            rid += 1
            roads.append({"id": f"cad-{layer}-{rid}", "highway": hw, "width": width, "points": local})
        elif e.dxftype() == "LINE":
            a = utm_to_local(float(e.dxf.start.x), float(e.dxf.start.y), origin)
            b = utm_to_local(float(e.dxf.end.x), float(e.dxf.end.y), origin)
            rid += 1
            roads.append({"id": f"cad-{layer}-{rid}", "highway": hw, "width": width, "points": [a, b]})
    OUT_ROADS.write_text(json.dumps(roads, ensure_ascii=False), encoding="utf-8")
    print("wrote roads", len(roads))

    # --- trees ---
    trees = []
    for e in msp.query("INSERT"):
        if "TREE" not in (e.dxf.name or "").upper() and e.dxf.layer not in ("Tree", "Single_Tree", "Row_of_Trees"):
            continue
        p = utm_to_local(float(e.dxf.insert.x), float(e.dxf.insert.y), origin)
        trees.append({"position": p, "scale": 0.9})
    # also Single_Tree points if any
    OUT_TREES.write_text(json.dumps(trees, ensure_ascii=False), encoding="utf-8")
    print("wrote trees", len(trees))

    # update POIs centroids from matched named buildings
    pois = json.loads(OUT_POIS.read_text(encoding="utf-8"))
    by_id = {b["id"]: b for b in buildings}
    for p in pois:
        # map poi-engineering -> engineering etc
        bid = p["id"].replace("poi-", "")
        if bid in by_id:
            fp = by_id[bid]["footprint"]
            cx = sum(x for x, _ in fp) / len(fp)
            cz = sum(z for _, z in fp) / len(fp)
            p["position"] = [round(cx, 2), round(cz, 2)]
    OUT_POIS.write_text(json.dumps(pois, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    report = {
        "source": str(DXF.name),
        "note": "Site survey CAD (buildings/roads/trees). NOT floor plans — classroom lists cannot be derived from this file.",
        "utm_zone": "40N",
        "buildings": len(buildings),
        "namedMatched": len(used_named),
        "roads": len(roads),
        "trees": len(trees),
        "matchedIds": sorted(used_named),
    }
    OUT_REPORT.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
