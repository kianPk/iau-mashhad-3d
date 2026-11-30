import { allRooms, buildings, outdoorPois } from "./campusData";
import type { Building, OutdoorPoi, Room } from "./types";

export type SearchHit =
  | { type: "building"; item: Building; score: number }
  | { type: "room"; item: Room; score: number }
  | { type: "poi"; item: OutdoorPoi; score: number };

function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreText(query: string, fields: string[]) {
  const q = norm(query);
  if (!q) return 0;
  let score = 0;
  for (const f of fields) {
    const t = norm(f);
    if (!t) continue;
    if (t === q) score += 100;
    else if (t.startsWith(q)) score += 60;
    else if (t.includes(q)) score += 35;
    else {
      const parts = q.split(" ").filter(Boolean);
      if (parts.length > 1 && parts.every((p) => t.includes(p))) score += 40;
    }
  }
  return score;
}

export function searchCampus(query: string, limit = 12): SearchHit[] {
  const q = norm(query);
  if (!q) return [];

  const hits: SearchHit[] = [];

  for (const b of buildings) {
    const score = scoreText(q, [b.nameFa, b.nameEn, b.faculty || "", b.id, ...b.tags]);
    if (score > 0) {
      const boost = (b.priority ?? 0) >= 40 ? 15 : 0;
      hits.push({ type: "building", item: b, score: score + boost });
    }
  }

  for (const r of allRooms) {
    const b = buildings.find((x) => x.id === r.buildingId);
    const score = scoreText(q, [r.nameFa, r.code, r.kind, b?.nameFa || "", ...(b?.tags || [])]);
    if (score > 0) hits.push({ type: "room", item: r, score: score + (r.kind === "classroom" ? 5 : 0) });
  }

  for (const p of outdoorPois) {
    const score = scoreText(q, [p.nameFa, p.kind, ...p.tags]);
    if (score > 0) hits.push({ type: "poi", item: p, score });
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
