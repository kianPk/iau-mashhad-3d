"""
Build real campus data from OSM footprints + Esri World Imagery ground texture.
Origin: Wikidata / campus center ~ 36.358658, 59.515914
"""
from __future__ import annotations

import json
import math
import pathlib
import re
import urllib.request
from typing import Any

ROOT = pathlib.Path(__file__).resolve().parents[1]
CAMPUS = ROOT / "content" / "campus"
PUBLIC = ROOT / "public" / "campus"
PUBLIC.mkdir(parents=True, exist_ok=True)

# Campus geographic origin (meters local frame)
ORIGIN_LAT = 36.358658
ORIGIN_LON = 59.515914
M_PER_DEG_LAT = 111_320.0
M_PER_DEG_LON = 111_320.0 * math.cos(math.radians(ORIGIN_LAT))

# Map OSM names → stable ids + UI metadata
NAME_MAP = [
    (r"مهندسی", {
        "id": "engineering",
        "nameFa": "دانشکده فنی و مهندسی",
        "nameEn": "Faculty of Engineering",
        "faculty": "فنی و مهندسی",
        "floors": 5,
        "height": 22,
        "color": "#4a6d82",
        "tags": ["مهندسی", "فنی", "کلاس", "آزمایشگاه"],
        "hasInterior": True,
        "priority": 100,
    }),
    (r"علوم انسانی", {
        "id": "humanities",
        "nameFa": "دانشکده علوم انسانی",
        "nameEn": "Faculty of Humanities",
        "faculty": "علوم انسانی",
        "floors": 4,
        "height": 18,
        "color": "#6b5b8c",
        "tags": ["علوم انسانی", "مدیریت", "حسابداری"],
        "hasInterior": True,
        "priority": 90,
    }),
    (r"حقوق", {
        "id": "law",
        "nameFa": "دانشکده حقوق، علوم سیاسی و زبان‌های خارجی",
        "nameEn": "Faculty of Law & Languages",
        "faculty": "حقوق و زبان",
        "floors": 4,
        "height": 17,
        "color": "#3f6b5a",
        "tags": ["حقوق", "علوم سیاسی", "زبان"],
        "hasInterior": True,
        "priority": 90,
    }),
    (r"هنر و معماری.*شماره\s*۱|شماره ۱.*هنر", {
        "id": "architecture-1",
        "nameFa": "دانشکده هنر و معماری — ساختمان ۱",
        "nameEn": "Architecture Building 1",
        "faculty": "معماری و هنر",
        "floors": 4,
        "height": 16,
        "color": "#8c6b4a",
        "tags": ["معماری", "هنر", "آتلیه"],
        "hasInterior": True,
        "priority": 85,
    }),
    (r"هنر و معماری.*شماره\s*۲|شماره ۲.*هنر", {
        "id": "architecture-2",
        "nameFa": "دانشکده هنر و معماری — ساختمان ۲",
        "nameEn": "Architecture Building 2",
        "faculty": "معماری و هنر",
        "floors": 4,
        "height": 16,
        "color": "#7a5a3d",
        "tags": ["معماری", "هنر"],
        "hasInterior": True,
        "priority": 84,
    }),
    (r"تربیت بدنی", {
        "id": "physical-edu",
        "nameFa": "دانشکده تربیت بدنی",
        "nameEn": "Faculty of Physical Education",
        "faculty": "تربیت بدنی",
        "floors": 3,
        "height": 14,
        "color": "#5a6b3a",
        "tags": ["تربیت بدنی", "ورزش"],
        "hasInterior": True,
        "priority": 70,
    }),
    (r"جوانمرد|سالن ورزشی", {
        "id": "sports",
        "nameFa": "سالن ورزشی شهید جوانمرد قصاب",
        "nameEn": "Sports Hall",
        "floors": 2,
        "height": 12,
        "color": "#6b3a3a",
        "tags": ["ورزش", "سالن"],
        "hasInterior": True,
        "priority": 65,
    }),
    (r"مسجد", {
        "id": "mosque",
        "nameFa": "مسجد جامع حضرت مهدی (عج)",
        "nameEn": "Campus Mosque",
        "floors": 2,
        "height": 14,
        "color": "#2f6b4a",
        "tags": ["مسجد", "نمازخانه"],
        "hasInterior": True,
        "priority": 80,
    }),
    (r"سلف", {
        "id": "cafeteria",
        "nameFa": "سلف سرویس",
        "nameEn": "Cafeteria",
        "floors": 2,
        "height": 9,
        "color": "#6b5a3a",
        "tags": ["سلف", "غذا", "بوفه"],
        "hasInterior": True,
        "priority": 60,
    }),
    (r"فرهنگی", {
        "id": "cultural",
        "nameFa": "مجتمع فرهنگی دانشگاه",
        "nameEn": "Cultural Complex",
        "floors": 3,
        "height": 13,
        "color": "#4a5568",
        "tags": ["فرهنگی", "سالن"],
        "hasInterior": True,
        "priority": 55,
    }),
    (r"سینما|سیمرغ", {
        "id": "cinema",
        "nameFa": "سینما سیمرغ",
        "nameEn": "Simorgh Cinema",
        "floors": 2,
        "height": 11,
        "color": "#3a3a5a",
        "tags": ["سینما", "فرهنگی"],
        "hasInterior": False,
        "priority": 40,
    }),
]


def ll_to_local(lat: float, lon: float) -> list[float]:
    x = (lon - ORIGIN_LON) * M_PER_DEG_LON
    z = -(lat - ORIGIN_LAT) * M_PER_DEG_LAT  # +z south for three.js-ish map feel? keep +z north-up via negative
    # Use +x east, +z south so map matches screen intuition with camera from south
    return [round(x, 2), round(-(lat - ORIGIN_LAT) * M_PER_DEG_LAT, 2)]


def poly_area(pts: list[list[float]]) -> float:
    if len(pts) < 3:
        return 0.0
    a = 0.0
    for i in range(len(pts)):
        x1, z1 = pts[i]
        x2, z2 = pts[(i + 1) % len(pts)]
        a += x1 * z2 - x2 * z1
    return abs(a) * 0.5


def centroid(pts: list[list[float]]) -> list[float]:
    xs = [p[0] for p in pts]
    zs = [p[1] for p in pts]
    return [sum(xs) / len(xs), sum(zs) / len(zs)]


def match_meta(name: str) -> dict[str, Any] | None:
    for pattern, meta in NAME_MAP:
        if re.search(pattern, name):
            return dict(meta)
    return None


def download(url: str, dest: pathlib.Path, timeout: int = 90) -> None:
    req = urllib.request.Request(url, headers={"User-Agent": "iau-mashhad-3d/1.2"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        dest.write_bytes(r.read())
    print("downloaded", dest.name, dest.stat().st_size)


def fetch_satellite(bounds: dict[str, float]) -> None:
    # Expand a bit for ground plane
    pad = 40
    minx, maxx = bounds["minX"] - pad, bounds["maxX"] + pad
    minz, maxz = bounds["minZ"] - pad, bounds["maxZ"] + pad
    # Convert local meters back to lon/lat
    min_lon = ORIGIN_LON + minx / M_PER_DEG_LON
    max_lon = ORIGIN_LON + maxx / M_PER_DEG_LON
    # z positive south => lat decreases as z increases
    max_lat = ORIGIN_LAT - minz / M_PER_DEG_LAT
    min_lat = ORIGIN_LAT - maxz / M_PER_DEG_LAT
    bbox = f"{min_lon},{min_lat},{max_lon},{max_lat}"
    size = 2048
    # Esri World Imagery export (public tile service)
    url = (
        "https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer/export"
        f"?bbox={bbox}&bboxSR=4326&imageSR=4326&size={size},{size}&format=jpg&f=image"
    )
    dest = PUBLIC / "satellite.jpg"
    download(url, dest)
    meta = {
        "minX": minx,
        "maxX": maxx,
        "minZ": minz,
        "maxZ": maxz,
        "minLat": min_lat,
        "maxLat": max_lat,
        "minLon": min_lon,
        "maxLon": max_lon,
        "src": "Esri World Imagery",
        "note": "Aligned to campus local meter frame",
    }
    (PUBLIC / "satellite.meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
    (CAMPUS / "satellite.meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")


def main() -> None:
    raw = json.loads((CAMPUS / "osm-raw.json").read_text(encoding="utf-8"))
    buildings: list[dict[str, Any]] = []
    extras: list[dict[str, Any]] = []
    used_ids: set[str] = set()

    for el in raw.get("elements", []):
        if el.get("type") != "way" or not el.get("geometry"):
            continue
        tags = el.get("tags") or {}
        if tags.get("amenity") == "university" and not tags.get("building"):
            # campus outline — skip as solid building
            continue
        name = tags.get("name") or tags.get("name:fa") or tags.get("name:en") or ""
        geom = el["geometry"]
        fp = [ll_to_local(p["lat"], p["lon"]) for p in geom]
        # drop closing duplicate
        if len(fp) > 2 and fp[0] == fp[-1]:
            fp = fp[:-1]
        area = poly_area(fp)
        if area < 80:
            continue
        c = centroid(fp)
        # entrance = south-most edge midpoint approximation
        entrance = [c[0], max(p[1] for p in fp)]

        meta = match_meta(name) if name else None
        if meta:
            bid = meta["id"]
            if bid in used_ids:
                bid = f"{bid}-{el['id']}"
                meta["id"] = bid
            used_ids.add(bid)
            buildings.append({
                **meta,
                "osmId": el["id"],
                "footprint": fp,
                "entrance": [round(entrance[0], 2), round(entrance[1], 2)],
                "area": round(area, 1),
            })
        else:
            # keep significant unnamed campus buildings for visual accuracy
            if area < 400:
                continue
            bid = f"b-{el['id']}"
            extras.append({
                "id": bid,
                "nameFa": name or f"ساختمان {el['id']}",
                "nameEn": name or f"Building {el['id']}",
                "floors": max(2, min(6, int(math.sqrt(area) / 12))),
                "height": max(8, min(24, int(math.sqrt(area) / 5))),
                "color": "#6a737a",
                "footprint": fp,
                "entrance": [round(entrance[0], 2), round(entrance[1], 2)],
                "hasInterior": False,
                "tags": ["ساختمان"],
                "osmId": el["id"],
                "area": round(area, 1),
                "priority": 10,
            })

    buildings.sort(key=lambda b: (-b.get("priority", 0), -b.get("area", 0)))
    extras.sort(key=lambda b: -b.get("area", 0))
    all_b = buildings + extras[:18]

    xs = [p[0] for b in all_b for p in b["footprint"]]
    zs = [p[1] for b in all_b for p in b["footprint"]]
    bounds = {
        "minX": min(xs) - 20,
        "maxX": max(xs) + 20,
        "minZ": min(zs) - 20,
        "maxZ": max(zs) + 20,
    }

    meta = {
        "nameFa": "دانشگاه آزاد اسلامی واحد مشهد — پردیس قاسم‌آباد",
        "nameEn": "Islamic Azad University of Mashhad — Qasemabad Campus",
        "origin": {"lat": ORIGIN_LAT, "lon": ORIGIN_LON},
        "bounds": bounds,
        "source": "OpenStreetMap building footprints + Esri World Imagery",
    }

    pois = []
    for b in buildings:
        if b["id"] in {"mosque", "cafeteria", "sports", "engineering", "humanities", "law"}:
            pois.append({
                "id": f"poi-{b['id']}",
                "nameFa": b["nameFa"],
                "kind": "landmark",
                "position": centroid(b["footprint"]),
                "tags": b.get("tags", []),
            })

    # main gate approx south of engineering cluster
    pois.insert(0, {
        "id": "gate-main",
        "nameFa": "ورودی اصلی (بلوار استاد یوسفی)",
        "kind": "gate",
        "position": [0, max(zs) + 30],
        "tags": ["ورودی", "استاد یوسفی"],
    })

    (CAMPUS / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (CAMPUS / "buildings.json").write_text(json.dumps(all_b, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (CAMPUS / "pois.json").write_text(json.dumps(pois, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("buildings", len(all_b), "named", len(buildings), "extras", len(extras[:18]))
    fetch_satellite(bounds)

    # Google Maps static-like screenshot helper note
    gmaps = (
        f"https://www.google.com/maps/@{ORIGIN_LAT},{ORIGIN_LON},18z/data=!3m1!1e3"
    )
    (CAMPUS / "google-maps.url.txt").write_text(gmaps + "\n", encoding="utf-8")
    print("google maps", gmaps)


if __name__ == "__main__":
    main()
