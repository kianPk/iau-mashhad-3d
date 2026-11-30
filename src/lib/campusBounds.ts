import { buildings } from "./campusData";
import type { Vec2 } from "./types";

/** Tight playable campus area: named faculties + nearby context only. */
export function getCampusPlayBounds(pad = 70) {
  const core = buildings.filter((b) => (b.priority ?? 0) >= 40);
  const pts: Vec2[] = core.flatMap((b) => b.footprint);
  if (!pts.length) {
    return { minX: -200, maxX: 200, minZ: -150, maxZ: 200, cx: 0, cz: 40, w: 400, d: 350 };
  }
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const minX = Math.min(...xs) - pad;
  const maxX = Math.max(...xs) + pad;
  const minZ = Math.min(...zs) - pad;
  const maxZ = Math.max(...zs) + pad;
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
    w: maxX - minX,
    d: maxZ - minZ,
  };
}

export function buildingsInPlayArea() {
  const b = getCampusPlayBounds(120);
  return buildings.filter((building) => {
    if (building.hasInterior || (building.priority ?? 0) >= 40) return true;
    const cX = building.footprint.reduce((s, p) => s + p[0], 0) / building.footprint.length;
    const cZ = building.footprint.reduce((s, p) => s + p[1], 0) / building.footprint.length;
    return cX >= b.minX && cX <= b.maxX && cZ >= b.minZ && cZ <= b.maxZ;
  });
}
