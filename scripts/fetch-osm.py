import json
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "content" / "campus" / "osm-raw.json"

QUERY = """
[out:json][timeout:90];
(
  way["building"](36.3545,59.511,36.3605,59.521);
  relation["building"](36.3545,59.511,36.3605,59.521);
);
out geom;
"""

ENDPOINTS = [
    "https://overpass.kumi.systems/api/interpreter",
    "https://overpass-api.de/api/interpreter",
]

body = ("data=" + urllib.parse.quote(QUERY)).encode("utf-8")
last_err = None
for url in ENDPOINTS:
    try:
        req = urllib.request.Request(
            url,
            data=body,
            headers={
                "User-Agent": "iau-mashhad-3d/1.0",
                "Content-Type": "application/x-www-form-urlencoded",
            },
        )
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = resp.read()
        payload = json.loads(data)
        OUT.write_bytes(data)
        print(f"ok {url} elements={len(payload.get('elements', []))}")
        raise SystemExit(0)
    except Exception as exc:  # noqa: BLE001
        last_err = exc
        print(f"fail {url}: {exc}")

raise SystemExit(f"OSM fetch failed: {last_err}")
