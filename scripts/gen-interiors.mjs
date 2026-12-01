/**
 * Engineering interiors from official floor-guide boards (همکف / اول / دوم).
 * H / butterfly plan: C north spine, A/B west double-loaded wings,
 * D/E east double-loaded wings, lobby south (همکف).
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
  A03: { name: "کلاس A03", kind: "classroom" },
  B01: { name: "آموزش دانشکده", kind: "office" },
  B02: { name: "اداره کل امور مالی", kind: "office" },
  B03: { name: "امور دانشجویی", kind: "office" },
  B04: { name: "حراست دانشکده", kind: "office" },
  D01: { name: "تالار افتخارات دانشکده", kind: "hall" },
  D02: { name: "دفتر مشاوره", kind: "office" },
  D03: { name: "انجمن‌های علمی / اساتید مدعو", kind: "office" },
  E01: { name: "دفتر گروه مهندسی برق", kind: "office" },
  E02: { name: "اتاق اساتید مهندسی برق", kind: "office" },
  E03: { name: "اتاق اساتید مهندسی برق", kind: "office" },
  C01: { name: "کلاس C01", kind: "classroom" },
  A10: { name: "دفتر گروه مواد و متالورژی", kind: "office" },
  A11: { name: "اتاق اساتید متالورژی", kind: "office" },
  A12: { name: "اتاق اساتید مهندسی نفت", kind: "office" },
  A13: { name: "امور کتابخانه", kind: "office" },
  B10: { name: "دفتر گروه مهندسی پزشکی", kind: "office" },
  B11: { name: "اتاق اساتید مهندسی پزشکی", kind: "office" },
  C10: { name: "دفتر گروه مهندسی کامپیوتر", kind: "office" },
  C11: { name: "اتاق اساتید کامپیوتر", kind: "office" },
  D10: { name: "اتاق اساتید کامپیوتر", kind: "office" },
  D11: { name: "اتاق اساتید کشاورزی", kind: "office" },
  E10: { name: "کتابخانه دانشکده مهندسی", kind: "hall" },
  E11: { name: "اتاق اساتید کامپیوتر", kind: "office" },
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
  if (floor === 0 && /^[BE]/.test(code)) return "office";
  if (floor === 0 && /^D/.test(code)) return "office";
  if (floor === 0 && /^A/.test(code) && Number(code.slice(1)) <= 2) return "office";
  if (floor >= 1 && /^[ABCDE]/.test(code)) {
    // department offices + faculty rooms mix; majority classrooms on floor 1–2 boards
    const n = Number(code.slice(1));
    if (n % 5 === 0) return "office";
    return "classroom";
  }
  return "classroom";
}

function genEngineering() {
  const roomW = 6.4;
  const roomD = 7.2;
  const corrW = 3.4;
  const gap = 0.35;
  const margin = 2.8;

  const maxWest = Math.max(...FLOOR_WINGS.map((f) => Math.ceil(f.A.length / 2) + Math.ceil(f.B.length / 2)));
  const maxEast = Math.max(...FLOOR_WINGS.map((f) => Math.ceil(f.D.length / 2) + Math.ceil(f.E.length / 2)));
  const wingLen = Math.max(maxWest, maxEast) * (roomD + gap) + 4;

  const lobbyW = 22;
  const lobbyD = 12;
  const hubW = 14;
  const hubD = 10;

  // West: outer rooms | corr | inner rooms | courtyard | (hub)
  const westOuterX = margin;
  const westCorrX = westOuterX + roomW + corrW / 2;
  const westInnerX = westCorrX + corrW / 2;
  // East mirror
  const eastInnerX = westInnerX + roomW + hubW;
  const eastCorrX = eastInnerX + roomW + corrW / 2;
  const eastOuterX = eastCorrX + corrW / 2;

  const hubX = (westInnerX + roomW + eastInnerX) / 2;
  const wingZ0 = margin + 2.5;
  const midZ = wingZ0 + wingLen * 0.48;
  const cRoomD = roomD;
  const cCorrZ = midZ - hubD / 2 - corrW - 0.5;
  const cZ0 = cCorrZ - corrW / 2 - cRoomD; // north of C corridor
  const cZ1 = cCorrZ + corrW / 2; // south of C corridor (toward hub)
  const lobbyZ0 = midZ + hubD / 2 + 2;
  const w = eastOuterX + roomW + margin;
  const d = lobbyZ0 + lobbyD + margin;
  const cWingLen = Math.max(...FLOOR_WINGS.map((f) => Math.ceil(f.C.length / 2))) * (roomW + gap) * 2;
  const cX0 = hubX - cWingLen / 2;

  const rooms = [];
  const nodes = [];
  const edges = [];
  const stairsByFloor = [];

  const addEdge = (a, b) => {
    if (a && b) edges.push({ from: a, to: b });
  };
  const addNode = (n) => {
    nodes.push(n);
    return n.id;
  };

  function pushRoom(floor, wing, num, rx, rz, doorX, doorZ) {
    const code = `${wing}${String(num).padStart(2, "0")}`;
    const kind = defaultKind(floor, code);
    const nameFa = NAMED[code]?.name || (kind === "classroom" ? `کلاس ${code}` : `اتاق ${code}`);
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
    return { id, code, doorX, doorZ, rx, rz };
  }

  /** Double-loaded Z wing: outer + inner rooms along corridor. */
  function placeWingZ(floor, wing, nums, corrX, outerX, innerX, zStart, joinId) {
    const half = Math.ceil(nums.length / 2);
    const outer = nums.slice(0, half);
    const inner = nums.slice(half);
    const corrIds = [];

    const placeCol = (list, rx, side) => {
      list.forEach((num, i) => {
        const rz = zStart + i * (roomD + gap);
        const doorX = side < 0 ? rx + roomW : rx;
        const doorZ = rz + roomD / 2;
        const r = pushRoom(floor, wing, num, rx, rz, doorX, doorZ);
        const cid = `${BID}-f${floor}-${wing}-c${side}-${i}`;
        const did = `${BID}-f${floor}-d-${r.code}`;
        addNode({ id: cid, floor, position: [corrX, doorZ], kind: "corridor" });
        addNode({ id: did, floor, position: [doorX, doorZ], kind: "door", roomId: r.id });
        addEdge(cid, did);
        corrIds.push(cid);
        if (corrIds.length > 1) addEdge(corrIds[corrIds.length - 2], cid);
      });
    };

    placeCol(outer, outerX, outerX < corrX ? -1 : +1);
    placeCol(inner, innerX, innerX < corrX ? -1 : +1);

    if (corrIds[0]) addEdge(joinId, corrIds[0]);
    if (corrIds[Math.floor(corrIds.length / 2)]) addEdge(joinId, corrIds[Math.floor(corrIds.length / 2)]);
    return corrIds;
  }

  /** Double-loaded X wing (C spine): north + south of corridor. */
  function placeWingX(floor, wing, nums, corrZ, northZ, southZ, xStart, joinId) {
    const half = Math.ceil(nums.length / 2);
    const north = nums.slice(0, half);
    const south = nums.slice(half);
    const corrIds = [];

    const placeRow = (list, rz, doorTowardSouth) => {
      list.forEach((num, i) => {
        const rx = xStart + i * (roomW + gap);
        const doorX = rx + roomW / 2;
        const doorZ = doorTowardSouth ? rz + roomD : rz;
        const r = pushRoom(floor, wing, num, rx, rz, doorX, doorZ);
        const cid = `${BID}-f${floor}-${wing}-cx${i}-${doorTowardSouth ? "n" : "s"}`;
        const did = `${BID}-f${floor}-d-${r.code}`;
        addNode({ id: cid, floor, position: [doorX, corrZ], kind: "corridor" });
        addNode({ id: did, floor, position: [doorX, doorZ], kind: "door", roomId: r.id });
        addEdge(cid, did);
        corrIds.push(cid);
        if (corrIds.length > 1) addEdge(corrIds[corrIds.length - 2], cid);
      });
    };

    placeRow(north, northZ, true);
    placeRow(south, southZ, false);
    if (corrIds[0]) addEdge(joinId, corrIds[0]);
    if (corrIds[Math.floor(corrIds.length / 2)]) addEdge(joinId, corrIds[Math.floor(corrIds.length / 2)]);
    return corrIds;
  }

  for (let floor = 0; floor < 3; floor++) {
    const hubId = `${BID}-f${floor}-hub`;
    addNode({ id: hubId, floor, position: [hubX, midZ], kind: "corridor" });

    if (floor === 0) {
      const entS = `${BID}-f0-ent-south`;
      const entN = `${BID}-f0-ent-yousefi`;
      addNode({ id: entS, floor: 0, position: [hubX, lobbyZ0 + lobbyD * 0.55], kind: "entrance" });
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

    // twin stairs cores (boards show stairs near C)
    const stairsId = `${BID}-stairs-${floor}`;
    const stairsId2 = `${BID}-stairs-b-${floor}`;
    stairsByFloor[floor] = stairsId;
    addNode({ id: stairsId, floor, position: [hubX - 4.5, midZ - 2.2], kind: "stairs" });
    addNode({ id: stairsId2, floor, position: [hubX + 4.5, midZ - 2.2], kind: "stairs" });
    addEdge(hubId, stairsId);
    addEdge(hubId, stairsId2);
    rooms.push({
      id: `${BID}-stairs-room-${floor}`,
      buildingId: BID,
      floor,
      nameFa: "راه‌پله و آسانسور غربی",
      code: `ST-${floor}`,
      kind: "stairs",
      rect: { x: hubX - 6.2, z: midZ - 4.4, w: 3.4, d: 4.2 },
      door: [hubX - 4.5, midZ - 2.2],
    });
    rooms.push({
      id: `${BID}-stairs-room-b-${floor}`,
      buildingId: BID,
      floor,
      nameFa: "راه‌پله و آسانسور شرقی",
      code: `STB-${floor}`,
      kind: "stairs",
      rect: { x: hubX + 2.8, z: midZ - 4.4, w: 3.4, d: 4.2 },
      door: [hubX + 4.5, midZ - 2.2],
    });
    rooms.push({
      id: `${BID}-wc-${floor}-a`,
      buildingId: BID,
      floor,
      nameFa: "سرویس بهداشتی",
      code: `WC-${floor}A`,
      kind: "service",
      rect: { x: hubX - 1.5, z: midZ + 2.2, w: 3, d: 2.8 },
      door: [hubX, midZ + 2.2],
    });

    if (floor === 1) {
      rooms.push({
        id: `${BID}-abbaspour`,
        buildingId: BID,
        floor: 1,
        nameFa: "سالن اجتماعات شهید عباس‌پور",
        code: "عباس‌پور",
        kind: "hall",
        rect: { x: hubX - 7, z: midZ - 1.5, w: 6.5, d: 8 },
        door: [hubX - 3.75, midZ],
      });
      rooms.push({
        id: `${BID}-amphitheater`,
        buildingId: BID,
        floor: 1,
        nameFa: "آمفی‌تئاتر دانشکده مهندسی",
        code: "آمفی",
        kind: "hall",
        rect: { x: hubX + 0.5, z: midZ - 1.5, w: 6.5, d: 8 },
        door: [hubX + 3.75, midZ],
      });
    }

    if (floor === 2) {
      rooms.push({
        id: `${BID}-hall-west`,
        buildingId: BID,
        floor: 2,
        nameFa: "سالن اجتماعات بال غربی",
        code: "سالن‌غ",
        kind: "hall",
        rect: { x: westInnerX, z: midZ - 3.5, w: 5.5, d: 6 },
        door: [westInnerX + 2.75, midZ],
      });
      rooms.push({
        id: `${BID}-hall-east`,
        buildingId: BID,
        floor: 2,
        nameFa: "سالن اجتماعات بال شرقی",
        code: "سالن‌ش",
        kind: "hall",
        rect: { x: eastInnerX, z: midZ - 3.5, w: 5.5, d: 6 },
        door: [eastInnerX + 2.75, midZ],
      });
    }

    const westJoin = addNode({ id: `${BID}-f${floor}-west`, floor, position: [westCorrX, midZ], kind: "corridor" });
    const eastJoin = addNode({ id: `${BID}-f${floor}-east`, floor, position: [eastCorrX, midZ], kind: "corridor" });
    addEdge(hubId, westJoin);
    addEdge(hubId, eastJoin);

    const fw = FLOOR_WINGS[floor];
    const aLen = Math.ceil(fw.A.length / 2);
    const aEnd = wingZ0 + aLen * (roomD + gap) + 1.2;
    placeWingZ(floor, "A", fw.A, westCorrX, westOuterX, westInnerX, wingZ0, westJoin);
    placeWingZ(floor, "B", fw.B, westCorrX, westOuterX, westInnerX, aEnd, westJoin);

    const eLen = Math.ceil(fw.E.length / 2);
    const eEnd = wingZ0 + eLen * (roomD + gap) + 1.2;
    placeWingZ(floor, "E", fw.E, eastCorrX, eastOuterX, eastInnerX, wingZ0, eastJoin);
    placeWingZ(floor, "D", fw.D, eastCorrX, eastOuterX, eastInnerX, eEnd, eastJoin);

    const cJoin = addNode({ id: `${BID}-f${floor}-cjoin`, floor, position: [hubX, cCorrZ], kind: "corridor" });
    addEdge(hubId, cJoin);
    placeWingX(floor, "C", fw.C, cCorrZ, cZ0, cZ1, cX0, cJoin);

    // WC at ends of C (boards)
    rooms.push({
      id: `${BID}-wc-${floor}-c-l`,
      buildingId: BID,
      floor,
      nameFa: "سرویس بهداشتی بال C",
      code: `WC-${floor}CL`,
      kind: "service",
      rect: { x: cX0 - 3.2, z: cZ0 + 1, w: 2.8, d: 2.6 },
      door: [cX0 - 1.8, cCorrZ],
    });
    rooms.push({
      id: `${BID}-wc-${floor}-c-r`,
      buildingId: BID,
      floor,
      nameFa: "سرویس بهداشتی بال C",
      code: `WC-${floor}CR`,
      kind: "service",
      rect: { x: cX0 + Math.ceil(fw.C.length / 2) * (roomW + gap) + 0.4, z: cZ0 + 1, w: 2.8, d: 2.6 },
      door: [cX0 + Math.ceil(fw.C.length / 2) * (roomW + gap) + 1.8, cCorrZ],
    });

    if (floor === 2) {
      ADMIN_F2.forEach((a, i) => {
        const col = i % 4;
        const row = Math.floor(i / 4);
        const rx = cX0 + col * (roomW + 0.4);
        const rz = cZ0 - (row + 1) * (roomD + 0.6);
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
}
writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 2) + "\n");
writeFileSync(join(root, "content/campus/interiors-bundle.json"), JSON.stringify(bundle) + "\n");
console.log("interiors", index.join(", "), "rooms", bundle.engineering?.rooms?.length);
