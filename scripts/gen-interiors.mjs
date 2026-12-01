/**
 * Engineering interiors from official floor-guide boards (همکف / اول / دوم).
 * H-plan: C north, A/B west, D/E east, lobby south.
 * Codes: A01… / A10… / A20… (letter + two digits).
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const buildings = JSON.parse(readFileSync(join(root, "content/campus/buildings.json"), "utf8"));
const outDir = join(root, "content/campus/rooms");
mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) {
  if (f.endsWith(".json")) unlinkSync(join(outDir, f));
}

const BID = "engineering";

/** Room number lists per wing per floor (exact board ranges). */
const FLOOR_WINGS = [
  {
    A: range(1, 8),
    B: range(1, 4),
    C: range(1, 6),
    D: range(1, 3),
    E: range(1, 7),
  },
  {
    A: range(10, 17),
    B: range(10, 19),
    C: range(10, 17),
    D: range(10, 19),
    E: range(10, 17),
  },
  {
    A: range(20, 29),
    B: range(20, 29),
    C: range(20, 21),
    D: range(20, 26),
    E: range(20, 29),
  },
];

function range(a, b) {
  const out = [];
  for (let i = a; i <= b; i++) out.push(i);
  return out;
}

const NAMED = {
  A01: { name: "انتشارات اداری", kind: "office" },
  A02: { name: "انتشارات / تکثیر", kind: "service" },
  B01: { name: "آموزش دانشکده", kind: "office" },
  B02: { name: "اداره کل امور مالی", kind: "office" },
  B03: { name: "امور دانشجویی", kind: "office" },
  B04: { name: "حراست دانشکده", kind: "office" },
  D01: { name: "تالار افتخارات دانشکده", kind: "hall" },
  D02: { name: "دفتر مشاوره", kind: "office" },
  D03: { name: "انجمن‌های علمی / اساتید مدعو", kind: "office" },
  E01: { name: "دفتر گروه مهندسی برق", kind: "office" },
  E02: { name: "اتاق اساتید مهندسی برق", kind: "office" },
  A10: { name: "دفتر گروه مواد و متالورژی", kind: "office" },
  A11: { name: "اتاق اساتید متالورژی", kind: "office" },
  A12: { name: "اتاق اساتید مهندسی نفت", kind: "office" },
  A13: { name: "امور کتابخانه", kind: "office" },
  B10: { name: "دفتر گروه مهندسی پزشکی", kind: "office" },
  C10: { name: "دفتر گروه مهندسی کامپیوتر", kind: "office" },
  E10: { name: "کتابخانه دانشکده مهندسی", kind: "hall" },
  C20: { name: "دفتر گروه نفت و معدن", kind: "office" },
  C21: { name: "دفتر گروه مهندسی کشاورزی", kind: "office" },
  D20: { name: "اتاق اساتید عمران", kind: "office" },
  B20: { name: "اتاق اساتید مکانیک / انرژی", kind: "office" },
  E20: { name: "اتاق اساتید کشاورزی", kind: "office" },
  A20: { name: "اتاق اساتید نفت / شیمی / جغرافیا", kind: "office" },
};

const ADMIN_F2 = [
  { code: "ریاست", name: "دفتر ریاست دانشکده", kind: "office" },
  { code: "آموزشی", name: "دفتر معاونت آموزشی", kind: "office" },
  { code: "پژوهشی", name: "دفتر معاونت پژوهشی", kind: "office" },
  { code: "فرهنگ", name: "دفتر فرهنگ اسلامی", kind: "office" },
  { code: "شورا", name: "اتاق شورا", kind: "hall" },
  { code: "عمومی", name: "امور عمومی دانشکده", kind: "office" },
  { code: "گروه‌ش", name: "دفتر گروه مهندسی شیمی", kind: "office" },
  { code: "گروه‌ع", name: "دفتر گروه مهندسی عمران", kind: "office" },
];

function defaultKind(floor, code) {
  if (NAMED[code]?.kind) return NAMED[code].kind;
  if (floor === 0 && /^[CD]/.test(code)) return code.startsWith("D") ? "office" : "classroom";
  if (floor === 0 && /^[BE]/.test(code)) return "office";
  if (floor >= 1) return "classroom";
  return "classroom";
}

function genEngineering() {
  const roomW = 5.5;
  const roomD = 6.5;
  const corrW = 3.6;
  const margin = 2.4;

  const westCount = Math.max(...FLOOR_WINGS.map((f) => f.A.length + f.B.length));
  const eastCount = Math.max(...FLOOR_WINGS.map((f) => f.D.length + f.E.length));
  const wingLen = Math.max(westCount, eastCount) * (roomD + 0.3);

  const lobbyW = 20;
  const lobbyD = 11;
  const hubW = 13;
  const hubD = 9;

  const westCorrX = margin + roomW + corrW / 2;
  const eastCorrX = westCorrX + corrW / 2 + hubW + corrW / 2 + corrW / 2;
  const hubX = (westCorrX + eastCorrX) / 2;
  const wingZ0 = margin + 2;
  const midZ = wingZ0 + wingLen * 0.45;
  const cRoomD = roomD;
  const cCorrZ = midZ - hubD / 2 - corrW - cRoomD / 2;
  const cZ0 = cCorrZ - corrW / 2 - cRoomD;
  const lobbyZ0 = midZ + hubD / 2 + 1.5;
  const w = eastCorrX + corrW / 2 + roomW + margin;
  const d = lobbyZ0 + lobbyD + margin;
  const cWingLen = Math.max(...FLOOR_WINGS.map((f) => f.C.length)) * (roomW + 0.3);
  const cX0 = hubX - cWingLen / 2;

  const rooms = [];
  const nodes = [];
  const edges = [];
  const stairsByFloor = [];

  const addEdge = (a, b) => edges.push({ from: a, to: b });
  const addNode = (n) => {
    nodes.push(n);
    return n.id;
  };

  function placeAlongZ(floor, wing, nums, corrX, zStart, side) {
    // side -1 = rooms west of corridor, +1 = east
    const ids = [];
    nums.forEach((num, i) => {
      const code = `${wing}${String(num).padStart(2, "0")}`;
      const kind = defaultKind(floor, code);
      const nameFa = NAMED[code]?.name || (kind === "classroom" ? `کلاس ${code}` : `اتاق ${code}`);
      const rz = zStart + i * (roomD + 0.3);
      const rx = side < 0 ? corrX - corrW / 2 - roomW : corrX + corrW / 2;
      const doorX = side < 0 ? rx + roomW : rx;
      const doorZ = rz + roomD / 2;
      const id = `${BID}-${code}`;
      rooms.push({
        id,
        buildingId: BID,
        floor,
        nameFa,
        code,
        kind,
        rect: { x: rx, z: rz, w: roomW, d: roomD },
        door: [doorX, doorZ],
      });
      const cid = `${BID}-f${floor}-${wing}-c${i}`;
      const did = `${BID}-f${floor}-d-${code}`;
      addNode({ id: cid, floor, position: [corrX, doorZ], kind: "corridor" });
      addNode({ id: did, floor, position: [doorX, doorZ], kind: "door", roomId: id });
      addEdge(cid, did);
      ids.push(cid);
      if (i > 0) addEdge(ids[i - 1], cid);
    });
    return ids;
  }

  function placeAlongX(floor, wing, nums, xStart, roomZ, corrZ) {
    const ids = [];
    nums.forEach((num, i) => {
      const code = `${wing}${String(num).padStart(2, "0")}`;
      const kind = defaultKind(floor, code);
      const nameFa = NAMED[code]?.name || (kind === "classroom" ? `کلاس ${code}` : `اتاق ${code}`);
      const rx = xStart + i * (roomW + 0.3);
      const doorX = rx + roomW / 2;
      const doorZ = roomZ + roomD;
      const id = `${BID}-${code}`;
      rooms.push({
        id,
        buildingId: BID,
        floor,
        nameFa,
        code,
        kind,
        rect: { x: rx, z: roomZ, w: roomW, d: roomD },
        door: [doorX, doorZ],
      });
      const cid = `${BID}-f${floor}-${wing}-c${i}`;
      const did = `${BID}-f${floor}-d-${code}`;
      addNode({ id: cid, floor, position: [doorX, corrZ], kind: "corridor" });
      addNode({ id: did, floor, position: [doorX, doorZ], kind: "door", roomId: id });
      addEdge(cid, did);
      ids.push(cid);
      if (i > 0) addEdge(ids[i - 1], cid);
    });
    return ids;
  }

  for (let floor = 0; floor < 3; floor++) {
    const hubId = `${BID}-f${floor}-hub`;
    addNode({ id: hubId, floor, position: [hubX, midZ], kind: "corridor" });

    if (floor === 0) {
      const entS = `${BID}-f0-ent-south`;
      const entN = `${BID}-f0-ent-yousefi`;
      addNode({ id: entS, floor: 0, position: [hubX, lobbyZ0 + lobbyD * 0.6], kind: "entrance" });
      addNode({ id: entN, floor: 0, position: [hubX, cCorrZ + 1], kind: "entrance" });
      addEdge(entS, hubId);
      addEdge(entN, hubId);
      rooms.push({
        id: `${BID}-lobby`,
        buildingId: BID,
        floor: 0,
        nameFa: "لابی ورودی (روبروی علوم انسانی)",
        code: "LOBBY",
        kind: "entrance",
        rect: { x: hubX - lobbyW / 2, z: lobbyZ0, w: lobbyW, d: lobbyD },
        door: [hubX, lobbyZ0],
      });
    }

    const stairsId = `${BID}-stairs-${floor}`;
    stairsByFloor[floor] = stairsId;
    addNode({ id: stairsId, floor, position: [hubX + 5, midZ - 2.5], kind: "stairs" });
    addEdge(hubId, stairsId);
    rooms.push({
      id: `${BID}-stairs-room-${floor}`,
      buildingId: BID,
      floor,
      nameFa: "راه‌پله و آسانسور",
      code: `ST-${floor}`,
      kind: "stairs",
      rect: { x: hubX + 3.2, z: midZ - 4.5, w: 3.6, d: 4 },
      door: [hubX + 5, midZ - 2.5],
    });
    rooms.push({
      id: `${BID}-wc-${floor}-a`,
      buildingId: BID,
      floor,
      nameFa: "سرویس بهداشتی",
      code: `WC-${floor}A`,
      kind: "service",
      rect: { x: hubX - 7, z: midZ - 4.2, w: 3, d: 3 },
      door: [hubX - 5.5, midZ - 2.5],
    });

    if (floor === 1) {
      rooms.push({
        id: `${BID}-abbaspour`,
        buildingId: BID,
        floor: 1,
        nameFa: "سالن اجتماعات شهید عباس‌پور",
        code: "عباس‌پور",
        kind: "hall",
        rect: { x: hubX - 6.5, z: midZ - 4, w: 6, d: 7.5 },
        door: [hubX - 3.5, midZ],
      });
      rooms.push({
        id: `${BID}-amphitheater`,
        buildingId: BID,
        floor: 1,
        nameFa: "آمفی‌تئاتر دانشکده مهندسی",
        code: "آمفی",
        kind: "hall",
        rect: { x: hubX + 0.5, z: midZ - 4, w: 6, d: 7.5 },
        door: [hubX + 3.5, midZ],
      });
    }

    const westJoin = addNode({ id: `${BID}-f${floor}-west`, floor, position: [westCorrX, midZ], kind: "corridor" });
    const eastJoin = addNode({ id: `${BID}-f${floor}-east`, floor, position: [eastCorrX, midZ], kind: "corridor" });
    addEdge(hubId, westJoin);
    addEdge(hubId, eastJoin);

    const fw = FLOOR_WINGS[floor];
    // A south-west, B north-west
    const aN = placeAlongZ(floor, "A", fw.A, westCorrX, wingZ0, -1);
    const bStart = wingZ0 + fw.A.length * (roomD + 0.3) + 1.0;
    const bN = placeAlongZ(floor, "B", fw.B, westCorrX, bStart, -1);
    if (aN[0]) addEdge(westJoin, aN[Math.min(2, aN.length - 1)]);
    if (aN[0]) addEdge(westJoin, aN[0]);
    if (bN[0]) addEdge(westJoin, bN[0]);
    if (aN.length && bN.length) addEdge(aN[aN.length - 1], bN[0]);

    // E south-east, D north-east
    const eN = placeAlongZ(floor, "E", fw.E, eastCorrX, wingZ0, +1);
    const dStart = wingZ0 + fw.E.length * (roomD + 0.3) + 1.0;
    const dN = placeAlongZ(floor, "D", fw.D, eastCorrX, dStart, +1);
    if (eN[0]) addEdge(eastJoin, eN[0]);
    if (dN[0]) addEdge(eastJoin, dN[0]);
    if (eN.length && dN.length) addEdge(eN[eN.length - 1], dN[0]);

    // C north
    const cJoin = addNode({ id: `${BID}-f${floor}-cjoin`, floor, position: [hubX, cCorrZ], kind: "corridor" });
    addEdge(hubId, cJoin);
    const cN = placeAlongX(floor, "C", fw.C, cX0, cZ0, cCorrZ);
    if (cN.length) {
      addEdge(cJoin, cN[Math.floor(cN.length / 2)]);
      addEdge(cJoin, cN[0]);
      addEdge(cJoin, cN[cN.length - 1]);
    }

    if (floor === 2) {
      ADMIN_F2.forEach((a, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const rx = cX0 + col * (roomW + 0.35);
        const rz = cZ0 - (row + 1) * (roomD + 0.5);
        const id = `${BID}-admin-${i}`;
        rooms.push({
          id,
          buildingId: BID,
          floor: 2,
          nameFa: a.name,
          code: a.code,
          kind: a.kind,
          rect: { x: rx, z: rz, w: roomW, d: roomD },
          door: [rx + roomW / 2, rz + roomD],
        });
        const cid = `${BID}-f2-admc${i}`;
        const did = `${BID}-f2-admd${i}`;
        addNode({ id: cid, floor: 2, position: [rx + roomW / 2, cCorrZ], kind: "corridor" });
        addNode({ id: did, floor: 2, position: [rx + roomW / 2, rz + roomD], kind: "door", roomId: id });
        addEdge(cid, did);
        addEdge(cJoin, cid);
      });
    }
  }

  for (let f = 0; f < 2; f++) addEdge(stairsByFloor[f], stairsByFloor[f + 1]);

  return { buildingId: BID, size: { w: Math.ceil(w), d: Math.ceil(d) }, rooms, nodes, edges };
}

const index = [];
const bundle = {};
for (const b of buildings) {
  if (b.id !== "engineering" || !b.hasInterior) continue;
  const data = genEngineering();
  writeFileSync(join(outDir, `${b.id}.json`), JSON.stringify(data, null, 2) + "\n");
  index.push(b.id);
  bundle[b.id] = data;
  const codes = data.rooms.filter((r) => /^[A-E]\d{2}$/.test(r.code)).map((r) => r.code);
  console.log("rooms", data.rooms.length, "codes", codes.length, "size", data.size);
  console.log(
    "key",
    ["A01", "B01", "C01", "A10", "B11", "E17", "A21", "C20", "E29"].filter((c) => codes.includes(c)).join(", "),
  );
}
writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 2) + "\n");
writeFileSync(join(root, "content/campus/interiors-bundle.json"), JSON.stringify(bundle) + "\n");
