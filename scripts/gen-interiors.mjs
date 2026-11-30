/**
 * Generate data-driven floor interiors from building footprints.
 * Room codes follow faculty prefixes; layouts are corridor-based and editable via JSON.
 */
import { readFileSync, writeFileSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const buildings = JSON.parse(readFileSync(join(root, "content/campus/buildings.json"), "utf8"));
const outDir = join(root, "content/campus/rooms");
mkdirSync(outDir, { recursive: true });

const PREFIX = {
  engineering: "م",
  humanities: "ا",
  architecture: "ع",
  law: "ح",
  science: "پ",
  library: "ک",
  admin: "د",
  "it-center": "ف",
  sports: "و",
  mosque: "مس",
};

function footprintSize(fp) {
  const xs = fp.map((p) => p[0]);
  const zs = fp.map((p) => p[1]);
  return {
    w: Math.max(...xs) - Math.min(...xs),
    d: Math.max(...zs) - Math.min(...zs),
    minX: Math.min(...xs),
    minZ: Math.min(...zs),
  };
}

function genBuilding(b) {
  const { w, d } = footprintSize(b.footprint);
  const rooms = [];
  const nodes = [];
  const edges = [];
  const prefix = PREFIX[b.id] || "ک";
  const corridorZ = d * 0.48;
  const roomDepth = Math.min(10, d * 0.38);
  const roomW = Math.max(6, Math.min(9, w / 8));
  const floors = b.floors;

  for (let floor = 0; floor < floors; floor++) {
    const entranceId = `${b.id}-f${floor}-ent`;
    nodes.push({
      id: entranceId,
      floor,
      position: [w * 0.5, corridorZ],
      kind: floor === 0 ? "entrance" : "stairs",
    });

    if (floor > 0) {
      const prevStairs = `${b.id}-f${floor - 1}-stairs`;
      const thisStairs = `${b.id}-f${floor}-stairs`;
      if (!nodes.find((n) => n.id === prevStairs)) {
        nodes.push({ id: prevStairs, floor: floor - 1, position: [w * 0.08, corridorZ], kind: "stairs" });
      }
      nodes.push({ id: thisStairs, floor, position: [w * 0.08, corridorZ], kind: "stairs" });
      // vertical connection is logical; pathfinding stays per-floor, stairs are endpoints
    }

    const corridorNodes = [];
    const cols = Math.max(4, Math.floor((w - 4) / (roomW + 1.2)));
    for (let i = 0; i < cols; i++) {
      const cx = 3 + i * (roomW + 1.2) + roomW / 2;
      if (cx + roomW / 2 > w - 2) break;
      const nid = `${b.id}-f${floor}-c${i}`;
      nodes.push({ id: nid, floor, position: [cx, corridorZ], kind: "corridor" });
      corridorNodes.push(nid);
      if (i === 0) edges.push({ from: entranceId, to: nid });
      else edges.push({ from: corridorNodes[i - 1], to: nid });

      // north rooms
      const codeN = `${prefix}${floor + 1}${String(i * 2 + 1).padStart(2, "0")}`;
      const roomIdN = `${b.id}-${codeN}`;
      const kindN = i % 5 === 0 ? "lab" : i % 7 === 0 ? "office" : "classroom";
      const nameN =
        kindN === "lab" ? `آزمایشگاه ${codeN}` : kindN === "office" ? `اتاق اساتید ${codeN}` : `کلاس ${codeN}`;
      rooms.push({
        id: roomIdN,
        buildingId: b.id,
        floor,
        nameFa: nameN,
        code: codeN,
        kind: kindN,
        rect: { x: cx - roomW / 2, z: 1.2, w: roomW, d: roomDepth },
        door: [cx, corridorZ - 1.5],
      });
      const doorN = `${b.id}-f${floor}-dN${i}`;
      nodes.push({ id: doorN, floor, position: [cx, corridorZ - 1.2], kind: "door", roomId: roomIdN });
      edges.push({ from: nid, to: doorN });

      // south rooms if depth allows
      if (d > roomDepth * 2 + 6) {
        const codeS = `${prefix}${floor + 1}${String(i * 2 + 2).padStart(2, "0")}`;
        const roomIdS = `${b.id}-${codeS}`;
        const kindS = i % 6 === 0 ? "hall" : "classroom";
        const nameS = kindS === "hall" ? `سالن ${codeS}` : `کلاس ${codeS}`;
        rooms.push({
          id: roomIdS,
          buildingId: b.id,
          floor,
          nameFa: nameS,
          code: codeS,
          kind: kindS,
          rect: { x: cx - roomW / 2, z: corridorZ + 2.2, w: roomW, d: roomDepth },
          door: [cx, corridorZ + 1.5],
        });
        const doorS = `${b.id}-f${floor}-dS${i}`;
        nodes.push({ id: doorS, floor, position: [cx, corridorZ + 1.2], kind: "door", roomId: roomIdS });
        edges.push({ from: nid, to: doorS });
      }
    }

    // services
    rooms.push({
      id: `${b.id}-svc-${floor}`,
      buildingId: b.id,
      floor,
      nameFa: `سرویس بهداشتی طبقه ${floor + 1}`,
      code: `SVC-${floor + 1}`,
      kind: "service",
      rect: { x: w - 7, z: corridorZ - roomDepth * 0.55, w: 5, d: 4 },
      door: [w - 4.5, corridorZ],
    });
  }

  // ground entrance hall
  rooms.unshift({
    id: `${b.id}-lobby`,
    buildingId: b.id,
    floor: 0,
    nameFa: `لابی ${b.nameFa}`,
    code: "LOBBY",
    kind: "entrance",
    rect: { x: w * 0.35, z: corridorZ - 3, w: w * 0.3, d: 5 },
    door: [w * 0.5, corridorZ],
  });

  return {
    buildingId: b.id,
    size: { w, d },
    rooms,
    nodes,
    edges,
  };
}

for (const b of buildings) {
  if (!b.hasInterior) continue;
  const data = genBuilding(b);
  writeFileSync(join(outDir, `${b.id}.json`), JSON.stringify(data, null, 2) + "\n");
  console.log("wrote", b.id, data.rooms.length, "rooms");
}
