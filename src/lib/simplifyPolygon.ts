import type { Vec2 } from "./types";

function distPointToSeg(p: Vec2, a: Vec2, b: Vec2) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-8) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dz));
}

function rdp(pts: Vec2[], eps: number): Vec2[] {
  if (pts.length < 3) return pts.slice();
  let maxD = 0;
  let idx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = distPointToSeg(pts[i], pts[0], pts[end]);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > eps) {
    const left = rdp(pts.slice(0, idx + 1), eps);
    const right = rdp(pts.slice(idx), eps);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[end]];
}

/** Clean OSM footprint: drop duplicate close, simplify, drop micro-edges. */
export function simplifyFootprint(points: Vec2[], epsilon = 1.5): Vec2[] {
  if (points.length < 3) return points.slice();
  let pts = points.slice();
  const last = pts[pts.length - 1];
  const first = pts[0];
  if (Math.hypot(last[0] - first[0], last[1] - first[1]) < 0.05) pts = pts.slice(0, -1);

  // drop consecutive near-duplicates
  const dedup: Vec2[] = [];
  for (const p of pts) {
    const prev = dedup[dedup.length - 1];
    if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.4) dedup.push(p);
  }
  if (dedup.length > 2) {
    const a = dedup[0];
    const b = dedup[dedup.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.4) dedup.pop();
  }

  if (dedup.length < 3) return points.slice(0, -1);

  // closed ring for RDP
  const closed = dedup.concat([dedup[0]]);
  let simple = rdp(closed, epsilon);
  if (simple.length > 1) {
    const a = simple[0];
    const b = simple[simple.length - 1];
    if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05) simple = simple.slice(0, -1);
  }

  // drop only tiny jogs
  const out: Vec2[] = [simple[0]];
  for (let i = 1; i < simple.length; i++) {
    const prev = out[out.length - 1];
    if (Math.hypot(simple[i][0] - prev[0], simple[i][1] - prev[1]) >= 1.2) out.push(simple[i]);
  }
  if (out.length >= 3) return out;
  return simple.length >= 3 ? simple : dedup;
}
