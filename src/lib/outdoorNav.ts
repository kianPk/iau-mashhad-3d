import roadsJson from "../../content/campus/roads.json";
import { buildings } from "./campusData";
import type { RoadSegment, Vec2 } from "./types";

type Node = { id: string; pos: Vec2 };

function dist(a: Vec2, b: Vec2) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

let graphCache: { nodes: Node[]; adj: Map<string, { to: string; w: number }[]> } | null = null;

function buildGraph() {
  if (graphCache) return graphCache;
  const nodes: Node[] = [];
  const adj = new Map<string, { to: string; w: number }[]>();
  const key = (x: number, z: number) => `${x.toFixed(1)},${z.toFixed(1)}`;
  const idOf = new Map<string, string>();

  const ensure = (p: Vec2) => {
    const k = key(p[0], p[1]);
    let id = idOf.get(k);
    if (!id) {
      id = `n${nodes.length}`;
      idOf.set(k, id);
      nodes.push({ id, pos: p });
      adj.set(id, []);
    }
    return id;
  };

  const link = (a: string, b: string) => {
    const pa = nodes.find((n) => n.id === a)!.pos;
    const pb = nodes.find((n) => n.id === b)!.pos;
    const w = dist(pa, pb);
    if (w < 0.2) return;
    adj.get(a)!.push({ to: b, w });
    adj.get(b)!.push({ to: a, w });
  };

  for (const road of roadsJson as RoadSegment[]) {
    const pts = road.points as Vec2[];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = ensure(pts[i]);
      const b = ensure(pts[i + 1]);
      link(a, b);
    }
  }

  // connect nearby campus entrances to nearest road node
  for (const b of buildings) {
    if ((b.priority ?? 0) < 40 && !b.hasInterior) continue;
    const e = b.entrance;
    const eid = ensure([e[0], e[1]]);
    let best: string | null = null;
    let bestD = 40;
    for (const n of nodes) {
      if (n.id === eid) continue;
      const d = dist(n.pos, e);
      if (d < bestD) {
        bestD = d;
        best = n.id;
      }
    }
    if (best) link(eid, best);
  }

  graphCache = { nodes, adj };
  return graphCache;
}

function nearestNodeId(pos: Vec2) {
  const { nodes } = buildGraph();
  let best = nodes[0]?.id;
  let bestD = Infinity;
  for (const n of nodes) {
    const d = dist(n.pos, pos);
    if (d < bestD) {
      bestD = d;
      best = n.id;
    }
  }
  return best;
}

/** Outdoor walk path in campus local meters [x,z]. */
export function findOutdoorPath(from: Vec2, to: Vec2): Vec2[] {
  const { nodes, adj } = buildGraph();
  if (!nodes.length) return [from, to];

  const start = nearestNodeId(from);
  const goal = nearestNodeId(to);
  if (!start || !goal) return [from, to];

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const remaining = new Set(nodes.map((n) => n.id));
  const distMap = new Map<string, number>();
  const prev = new Map<string, string | null>();
  remaining.forEach((id) => distMap.set(id, Infinity));
  distMap.set(start, 0);
  prev.set(start, null);

  while (remaining.size) {
    let u: string | null = null;
    let best = Infinity;
    remaining.forEach((id) => {
      const d = distMap.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        u = id;
      }
    });
    if (u === null || best === Infinity) break;
    remaining.delete(u);
    if (u === goal) break;
    for (const { to, w } of adj.get(u) || []) {
      if (!remaining.has(to)) continue;
      const alt = best + w;
      if (alt < (distMap.get(to) ?? Infinity)) {
        distMap.set(to, alt);
        prev.set(to, u);
      }
    }
  }

  if (!prev.has(goal) && goal !== start) return [from, to];
  const chain: string[] = [];
  let cur: string | null = goal;
  while (cur) {
    chain.push(cur);
    cur = prev.get(cur) ?? null;
  }
  chain.reverse();
  const path = chain.map((id) => byId.get(id)!.pos);
  // snap ends to exact from/to
  if (path.length) {
    path[0] = from;
    path[path.length - 1] = to;
  }
  return path.length >= 2 ? path : [from, to];
}

export function buildingEntrance(buildingId: string): Vec2 | null {
  const b = buildings.find((x) => x.id === buildingId);
  return b ? [b.entrance[0], b.entrance[1]] : null;
}
