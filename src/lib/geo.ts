import type { Vec2 } from "./types";

/** Footprint centroid in local meters. */
export function polygonCentroid(points: Vec2[]): Vec2 {
  if (!points.length) return [0, 0];
  let x = 0;
  let z = 0;
  for (const [px, pz] of points) {
    x += px;
    z += pz;
  }
  return [x / points.length, z / points.length];
}

export function footprintBounds(points: Vec2[]) {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
    w: Math.max(...xs) - Math.min(...xs),
    d: Math.max(...zs) - Math.min(...zs),
  };
}

/** ShapeGeometry needs a centered shape; return points relative to centroid. */
export function relativeFootprint(points: Vec2[]): { local: Vec2[]; centroid: Vec2 } {
  const centroid = polygonCentroid(points);
  return {
    centroid,
    local: points.map(([x, z]) => [x - centroid[0], z - centroid[1]] as Vec2),
  };
}

/** Look-at point just outside the building (south side) so facades are framed. */
export function exteriorFocusPoint(points: Vec2[], height: number): [number, number, number] {
  const { centroid } = relativeFootprint(points);
  const b = footprintBounds(points);
  // stand off the +Z edge — never aim at roof centroid
  return [centroid[0], Math.min(Math.max(height * 0.35, 5), 11), b.maxZ + 18];
}
