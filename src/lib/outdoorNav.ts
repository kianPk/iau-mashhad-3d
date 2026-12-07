import roadsJson from "../../content/campus/roads.json";
import { buildings } from "./campusData";
import type { RoadSegment, Vec2 } from "./types";

type Node = { id: string; pos: Vec2 };

function dist(a: Vec2, b: Vec2) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function lerp(a: Vec2, b: Vec2, t: number): Vec2 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function closestOnSeg(p: Vec2, a: Vec2, b: Vec2): { q: Vec2; d: number } {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz || 1e-9;
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2));
  const q: Vec2 = [a[0] + dx * t, a[1] + dz * t];
  return { q, d: dist(p, q) };
}

type Graph = {
  nodes: Node[];
  adj: Map<string, { to: string; w: number }[]>;
  segs: { a: Vec2; b: Vec2; foot: boolean }[];
  idOf: Map<string, string>;
};

let graphCache: Graph | null = null;

function buildGraph(): Graph {
  if (graphCache) return graphCache;
  const nodes: Node[] = [];
  const adj = new Map<string, { to: string; w: number }[]>();
  const segs: { a: Vec2; b: Vec2; foot: boolean }[] = [];
  const idOf = new Map<string, string>();
  const keyOf = (p: Vec2) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;

  const ensure = (p: Vec2) => {
    const k = keyOf(p);
    let id = idOf.get(k);
    if (!id) {
      id = `n${nodes.length}`;
      idOf.set(k, id);
      nodes.push({ id, pos: [p[0], p[1]] });
      adj.set(id, []);
    }
    return id;
  };

  const link = (a: string, b: string, weightScale = 1) => {
    if (a === b) return;
    const pa = nodes.find((n) => n.id === a)!.pos;
    const pb = nodes.find((n) => n.id === b)!.pos;
    const w = dist(pa, pb) * weightScale;
    if (w < 0.15) return;
    const la = adj.get(a)!;
    const lb = adj.get(b)!;
    if (!la.some((e) => e.to === b)) la.push({ to: b, w });
    if (!lb.some((e) => e.to === a)) lb.push({ to: a, w });
  };

  const endpoints: string[] = [];

  for (const road of roadsJson as (RoadSegment & { zone?: string })[]) {
    const pts = road.points as Vec2[];
    if (pts.length < 2) continue;
    const foot = road.highway === "footway" || road.highway === "path" || road.zone === "campus";
    const cost = foot ? 0.8 : 1.2;
    endpoints.push(ensure(pts[0]), ensure(pts[pts.length - 1]));
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = dist(a, b);
      const steps = Math.max(1, Math.ceil(len / 7));
      let prevId = ensure(a);
      for (let s = 1; s <= steps; s++) {
        const q = lerp(a, b, s / steps);
        const id = ensure(q);
        link(prevId, id, cost);
        segs.push({
          a: nodes.find((n) => n.id === prevId)!.pos,
          b: nodes.find((n) => n.id === id)!.pos,
          foot,
        });
        prevId = id;
      }
    }
  }

  // short junction stitches only — long links cut through buildings
  for (let i = 0; i < endpoints.length; i++) {
    for (let j = i + 1; j < endpoints.length; j++) {
      const a = nodes.find((n) => n.id === endpoints[i])!;
      const b = nodes.find((n) => n.id === endpoints[j])!;
      const d = dist(a.pos, b.pos);
      if (d > 0.5 && d < 8) link(a.id, b.id, 1);
    }
  }

  // snap building doors onto nearest footway node (prefer campus paths)
  for (const b of buildings) {
    if ((b.priority ?? 0) < 40 && !b.hasInterior) continue;
    const e: Vec2 = [b.entrance[0], b.entrance[1]];
    const eid = ensure(e);
    let best: string | null = null;
    let bestD = 45;
    for (const n of nodes) {
      if (n.id === eid) continue;
      const d = dist(n.pos, e);
      if (d < bestD) {
        bestD = d;
        best = n.id;
      }
    }
    if (best) link(eid, best, 0.75);
  }

  graphCache = { nodes, adj, segs, idOf };
  return graphCache;
}

function ensureNode(g: Graph, p: Vec2): string {
  const k = `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  let id = g.idOf.get(k);
  if (id) return id;
  id = `n${g.nodes.length}`;
  g.idOf.set(k, id);
  g.nodes.push({ id, pos: [p[0], p[1]] });
  g.adj.set(id, []);
  return id;
}

function snapToRoad(pos: Vec2): { id: string; q: Vec2 } {
  const g = buildGraph();
  let bestQ: Vec2 = pos;
  let bestD = Infinity;
  for (const s of g.segs) {
    const { q, d } = closestOnSeg(pos, s.a, s.b);
    const score = d * (s.foot ? 0.9 : 1.05);
    if (score < bestD) {
      bestD = score;
      bestQ = q;
    }
  }

  let nearId: string | null = null;
  let nearD = Infinity;
  for (const n of g.nodes) {
    const d = dist(n.pos, bestQ);
    if (d < nearD) {
      nearD = d;
      nearId = n.id;
    }
  }
  if (nearId && nearD < 2.5) return { id: nearId, q: g.nodes.find((n) => n.id === nearId)!.pos };

  const id = ensureNode(g, bestQ);
  if (nearId) {
    const w = Math.max(0.4, nearD);
    if (!g.adj.get(id)!.some((e) => e.to === nearId)) g.adj.get(id)!.push({ to: nearId, w });
    if (!g.adj.get(nearId)!.some((e) => e.to === id)) g.adj.get(nearId)!.push({ to: id, w });
  }
  return { id, q: bestQ };
}

function aStar(start: string, goal: string): string[] {
  const g = buildGraph();
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  if (!byId.has(start) || !byId.has(goal)) return [];

  const open = new Set<string>([start]);
  const came = new Map<string, string | null>([[start, null]]);
  const gScore = new Map<string, number>([[start, 0]]);
  const fScore = new Map<string, number>([
    [start, dist(byId.get(start)!.pos, byId.get(goal)!.pos)],
  ]);

  while (open.size) {
    let u: string | null = null;
    let bestF = Infinity;
    open.forEach((id) => {
      const f = fScore.get(id) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        u = id;
      }
    });
    if (u === null) break;
    if (u === goal) break;
    open.delete(u);
    const gu = gScore.get(u) ?? Infinity;
    for (const { to, w } of g.adj.get(u) || []) {
      const alt = gu + w;
      if (alt < (gScore.get(to) ?? Infinity)) {
        came.set(to, u);
        gScore.set(to, alt);
        const toPos = byId.get(to)?.pos;
        const goalPos = byId.get(goal)!.pos;
        fScore.set(to, alt + (toPos ? dist(toPos, goalPos) : 0));
        open.add(to);
      }
    }
  }

  if (!came.has(goal)) return [];
  const chain: string[] = [];
  let cur: string | null = goal;
  while (cur) {
    chain.push(cur);
    cur = came.get(cur) ?? null;
  }
  chain.reverse();
  return chain;
}

/** Outdoor walk path snapped onto roads/footways (Google Maps style). */
export function findOutdoorPath(from: Vec2, to: Vec2): Vec2[] {
  const g = buildGraph();
  if (!g.nodes.length) return [from, to];

  const start = snapToRoad(from);
  const goal = snapToRoad(to);
  const chain = aStar(start.id, goal.id);
  const byId = new Map(g.nodes.map((n) => [n.id, n]));

  if (chain.length < 2) {
    // stay on snapped points — avoid long diagonal cuts through buildings
    return [from, start.q, goal.q, to].filter((p, i, arr) => i === 0 || dist(arr[i - 1], p) > 0.5);
  }

  const mid = chain.map((id) => byId.get(id)!.pos);
  const path: Vec2[] = [];
  // only step off-road onto the walker if nearby; else start on the road
  if (dist(from, start.q) < 28) path.push(from);
  path.push(start.q);
  for (const p of mid) {
    if (dist(path[path.length - 1], p) > 0.9) path.push(p);
  }
  // finish on the snapped goal, then short hop to the exact door/POI
  if (dist(path[path.length - 1], goal.q) > 0.9) path.push(goal.q);
  if (dist(goal.q, to) > 0.6 && dist(goal.q, to) < 35) path.push(to);
  else if (dist(path[path.length - 1], to) > 0.6) path.push(to);
  return path.length >= 2 ? path : [from, to];
}

export function buildingEntrance(buildingId: string): Vec2 | null {
  const b = buildings.find((x) => x.id === buildingId);
  return b ? [b.entrance[0], b.entrance[1]] : null;
}

export function resetOutdoorNavCache() {
  graphCache = null;
}
