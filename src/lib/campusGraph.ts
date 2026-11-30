import type { BuildingInterior, NavNode, Vec2 } from "./types";

function dist(a: Vec2, b: Vec2) {
  const dx = a[0] - b[0];
  const dz = a[1] - b[1];
  return Math.hypot(dx, dz);
}

/** Shortest path on floor graph (Dijkstra). Returns local interior positions. */
export function findPath(
  interior: BuildingInterior,
  floor: number,
  fromNodeId: string,
  toNodeId: string,
): Vec2[] {
  const nodes = interior.nodes.filter((n) => n.floor === floor);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  if (!byId.has(fromNodeId) || !byId.has(toNodeId)) return [];

  const adj = new Map<string, string[]>();
  for (const n of nodes) adj.set(n.id, []);
  for (const e of interior.edges) {
    if (!byId.has(e.from) || !byId.has(e.to)) continue;
    adj.get(e.from)!.push(e.to);
    adj.get(e.to)!.push(e.from);
  }

  const remaining = new Set(nodes.map((n) => n.id));
  const distMap = new Map<string, number>();
  const prev = new Map<string, string | null>();
  Array.from(remaining).forEach((id) => distMap.set(id, Infinity));
  distMap.set(fromNodeId, 0);
  prev.set(fromNodeId, null);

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
    if (u === toNodeId) break;
    const uNode = byId.get(u)!;
    const neighbors = adj.get(u) || [];
    for (let i = 0; i < neighbors.length; i++) {
      const v = neighbors[i];
      if (!remaining.has(v)) continue;
      const alt = best + dist(uNode.position, byId.get(v)!.position);
      if (alt < (distMap.get(v) ?? Infinity)) {
        distMap.set(v, alt);
        prev.set(v, u);
      }
    }
  }

  if (!prev.has(toNodeId) && toNodeId !== fromNodeId) return [];
  const chain: string[] = [];
  let cur: string | null = toNodeId;
  while (cur) {
    chain.push(cur);
    cur = prev.get(cur) ?? null;
  }
  chain.reverse();
  return chain.map((id) => byId.get(id)!.position);
}

export function nearestEntrance(interior: BuildingInterior, floor: number): NavNode | undefined {
  return (
    interior.nodes.find((n) => n.floor === floor && n.kind === "entrance") ||
    interior.nodes.find((n) => n.floor === floor && n.kind === "stairs") ||
    interior.nodes.find((n) => n.floor === floor && n.kind === "corridor")
  );
}

export function doorNodeForRoom(interior: BuildingInterior, roomId: string): NavNode | undefined {
  return interior.nodes.find((n) => n.roomId === roomId);
}
