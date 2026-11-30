"""Export OSM campus buildings as GeoJSON for MapLibre fill-extrusion."""
from __future__ import annotations

import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "content" / "campus"
PUBLIC = ROOT / "public" / "campus"
PUBLIC.mkdir(parents=True, exist_ok=True)

NAME_MAP = [
    (r"مهندسی", {"id": "engineering", "nameFa": "دانشکده فنی و مهندسی", "height": 22, "color": "#4a6d82", "priority": 100, "hasInterior": True}),
    (r"علوم انسانی", {"id": "humanities", "nameFa": "دانشکده علوم انسانی", "height": 18, "color": "#6b5b8c", "priority": 90, "hasInterior": True}),
    (r"حقوق", {"id": "law", "nameFa": "دانشکده حقوق، علوم سیاسی و زبان‌های خارجی", "height": 17, "color": "#3f6b5a", "priority": 90, "hasInterior": True}),
    (r"هنر و معماری.*شماره\s*۱|شماره ۱.*هنر", {"id": "architecture-1", "nameFa": "دانشکده هنر و معماری — ساختمان ۱", "height": 16, "color": "#8c6b4a", "priority": 85, "hasInterior": True}),
    (r"هنر و معماری.*شماره\s*۲|شماره ۲.*هنر", {"id": "architecture-2", "nameFa": "دانشکده هنر و معماری — ساختمان ۲", "height": 16, "color": "#7a5a3d", "priority": 84, "hasInterior": True}),
    (r"تربیت بدنی", {"id": "physical-edu", "nameFa": "دانشکده تربیت بدنی", "height": 14, "color": "#5a6b3a", "priority": 70, "hasInterior": True}),
    (r"جوانمرد|سالن ورزشی", {"id": "sports", "nameFa": "سالن ورزشی شهید جوانمرد قصاب", "height": 12, "color": "#6b3a3a", "priority": 65, "hasInterior": True}),
    (r"مسجد", {"id": "mosque", "nameFa": "مسجد جامع حضرت مهدی (عج)", "height": 14, "color": "#2f6b4a", "priority": 80, "hasInterior": True}),
    (r"سلف", {"id": "cafeteria", "nameFa": "سلف سرویس", "height": 9, "color": "#6b5a3a", "priority": 60, "hasInterior": True}),
    (r"فرهنگی", {"id": "cultural", "nameFa": "مجتمع فرهنگی دانشگاه", "height": 13, "color": "#4a5568", "priority": 55, "hasInterior": True}),
    (r"سینما|سیمرغ", {"id": "cinema", "nameFa": "سینما سیمرغ", "height": 11, "color": "#3a3a5a", "priority": 40, "hasInterior": False}),
]


def match_meta(name: str):
    for pattern, meta in NAME_MAP:
        if re.search(pattern, name or ""):
            return dict(meta)
    return None


def ring_area(coords):
    a = 0.0
    for i in range(len(coords) - 1):
        x1, y1 = coords[i]
        x2, y2 = coords[i + 1]
        a += x1 * y2 - x2 * y1
    return abs(a) * 0.5


def main():
    raw = json.loads((CAMPUS / "osm-raw.json").read_text(encoding="utf-8"))
    features = []
    used = set()

    for el in raw.get("elements", []):
        if el.get("type") != "way" or not el.get("geometry"):
            continue
        tags = el.get("tags") or {}
        if tags.get("amenity") == "university" and not tags.get("building"):
            continue
        name = tags.get("name") or tags.get("name:fa") or ""
        coords = [[p["lon"], p["lat"]] for p in el["geometry"]]
        if coords[0] != coords[-1]:
            coords.append(coords[0])
        if ring_area(coords) < 1e-10:
            continue

        meta = match_meta(name)
        if meta:
            bid = meta["id"]
            if bid in used:
                bid = f"{bid}-{el['id']}"
                meta["id"] = bid
            used.add(bid)
            props = {
                **meta,
                "osmId": el["id"],
                "base": 0,
                "label": meta["nameFa"],
            }
        else:
            # keep sizable buildings for context
            if ring_area(coords) < 5e-9:
                continue
            props = {
                "id": f"b-{el['id']}",
                "nameFa": name or f"ساختمان {el['id']}",
                "height": 10,
                "color": "#8a9096",
                "priority": 10,
                "hasInterior": False,
                "osmId": el["id"],
                "base": 0,
                "label": name or "",
            }

        features.append({
            "type": "Feature",
            "properties": props,
            "geometry": {"type": "Polygon", "coordinates": [coords]},
        })

    # sync buildings.json ids with geojson for app data layer
    buildings = []
    ORIGIN_LAT = 36.358658
    ORIGIN_LON = 59.515914
    import math
    M_PER_DEG_LAT = 111320.0
    M_PER_DEG_LON = 111320.0 * math.cos(math.radians(ORIGIN_LAT))

    def ll_to_local(lat, lon):
        return [
            round((lon - ORIGIN_LON) * M_PER_DEG_LON, 2),
            round(-(lat - ORIGIN_LAT) * M_PER_DEG_LAT, 2),
        ]

    for f in features:
        p = f["properties"]
        ring = f["geometry"]["coordinates"][0][:-1]
        fp = [ll_to_local(lat, lon) for lon, lat in ring]
        xs = [x for x, _ in fp]
        zs = [z for _, z in fp]
        buildings.append({
            "id": p["id"],
            "nameFa": p["nameFa"],
            "nameEn": p.get("nameEn") or p["nameFa"],
            "faculty": p.get("faculty"),
            "floors": max(2, int(p["height"] / 3.5)),
            "height": p["height"],
            "color": p["color"],
            "tags": p.get("tags") or [p["nameFa"]],
            "hasInterior": bool(p.get("hasInterior")),
            "priority": p.get("priority", 10),
            "osmId": p.get("osmId"),
            "footprint": fp,
            "entrance": [round(sum(xs) / len(xs), 2), round(max(zs), 2)],
            "area": round(abs(max(xs) - min(xs)) * abs(max(zs) - min(zs)), 1),
        })

    geo = {"type": "FeatureCollection", "features": features}
    (PUBLIC / "buildings.geojson").write_text(json.dumps(geo, ensure_ascii=False), encoding="utf-8")
    (CAMPUS / "buildings.geojson").write_text(json.dumps(geo, ensure_ascii=False), encoding="utf-8")
    (CAMPUS / "buildings.json").write_text(json.dumps(buildings, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("features", len(features), "named", sum(1 for f in features if f["properties"].get("priority", 0) >= 40))


if __name__ == "__main__":
    main()
