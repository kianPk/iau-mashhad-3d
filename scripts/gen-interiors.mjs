/**
 * Generate walkable interiors.
 * Engineering is research-based (IAU Mashhad faculty channels / news):
 * - 3 floors: همکف، اول، دوم (not 5)
 * - Classroom codes A/B/C/D/E + floor digit + room digit (e.g. A21, B11, E17)
 * - Named halls: خیام (همکف)، خوارزمی (اول)، خواجه نصیر (دوم)
 * Exact XY still approximate until official DWG; codes/floors match published notices.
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

const WINGS = ["A", "B", "C", "D", "E"];

/**
 * IAU Mashhad Engineering layout:
 * south lobby spine + five northbound wings A–E (double-loaded corridors).
 * Room code = wing + floorDigit + index  (همکف→0, اول→1, دوم→2)  e.g. B11, A21, E17
 */
function genEngineering() {
  const floors = 3; // همکف، اول، دوم
  const roomAlong = 6.4; // room length along wing corridor (Z)
  const roomDepth = 7.2; // room depth off corridor (X)
  const wingCorrW = 3.6;
  const lobbyCorrW = 5.2;
  const wingGap = 1.1;
  const roomsPerSide = 4; // 8 rooms / wing / floor
  const margin = 2.2;
  const lobbyDepth = 9.5;

  const wingPitch = roomDepth * 2 + wingCorrW + wingGap;
  const w = margin * 2 + WINGS.length * wingPitch - wingGap;
  const wingLen = roomsPerSide * roomAlong + (roomsPerSide - 1) * 0.35;
  const d = margin + lobbyDepth + lobbyCorrW + wingLen + margin;

  const lobbyZ = margin + lobbyDepth / 2;
  const spineZ = margin + lobbyDepth + lobbyCorrW / 2;
  const wingZ0 = margin + lobbyDepth + lobbyCorrW;

  const rooms = [];
  const nodes = [];
  const edges = [];

  // Special overrides by floor + wing + side + index (0..roomsPerSide-1)
  // side: "W" | "E"
  // Admin cluster near lobby (همکف); classrooms keep A/B/C/D/E codes.
  // Sources: faculty news (آموزش/کارآفرینی/انتشارات همکف؛ ریاست طبقه دوم؛ خواجه‌نصیر طبقه دوم)
  const SPECIAL = {
    // —— همکف: دفاتر اداری کنار لابی (یال A/B) + سالن/سایت ——
    "0-A-W-0": { code: "آموزش", name: "دفتر آموزش دانشکده", kind: "office" },
    "0-A-E-0": { code: "مالی", name: "دفتر مالی / امور دانشجویی", kind: "office" },
    "0-A-W-1": { code: "حراست", name: "حفاظت فیزیکی دانشکده", kind: "office" },
    "0-A-E-1": { code: "انتشارات", name: "انتشارات دانشجویی", kind: "service" },
    "0-B-W-0": { code: "کارآفرینی", name: "سرای کارآفرینی", kind: "office" },
    "0-B-E-0": { code: "انجمن", name: "انجمن‌های علمی", kind: "office" },
    "0-B-W-1": { code: "سایت", name: "سایت کامپیوتر دانشکده", kind: "lab" },
    "0-B-E-1": { code: "PCB", name: "سایت نمونه‌سازی برد الکترونیکی", kind: "lab" },
    "0-C-W-0": { code: "خیام", name: "سالن دفاع خیام", kind: "hall" },
    "0-C-E-0": { code: "کتابخانه", name: "کتابخانه دانشکده فنی", kind: "hall" },
    "0-D-W-0": { code: "فیزیک۱", name: "آزمایشگاه فیزیک ۱", kind: "lab" },
    "0-D-E-0": { code: "مقاومت", name: "آزمایشگاه مقاومت مصالح", kind: "lab" },
    "0-E-W-0": { code: "ترمو", name: "آزمایشگاه ترمودینامیک", kind: "lab" },
    "0-E-E-0": { code: "کارگاه‌ع", name: "کارگاه عمران", kind: "lab" },
    // —— طبقه اول: گروه‌های آموزشی (B11/E17 آزاد می‌مانند) ——
    "1-A-W-3": { code: "خوارزمی", name: "سالن شورای خوارزمی", kind: "hall" },
    "1-A-E-3": { code: "چایخوری", name: "چایخوری اساتید", kind: "service" },
    "1-B-W-3": { code: "گروه‌م", name: "اتاق گروه مکانیک", kind: "office" },
    "1-B-E-3": { code: "گروه‌ع", name: "اتاق گروه عمران", kind: "office" },
    "1-C-W-3": { code: "گروه‌ک", name: "اتاق گروه کامپیوتر", kind: "office" },
    "1-C-E-3": { code: "گروه‌فنا", name: "اتاق گروه فناوری اطلاعات", kind: "office" },
    "1-D-W-3": { code: "گروه‌ب", name: "اتاق گروه برق", kind: "office" },
    "1-D-E-3": { code: "گروه‌پ", name: "اتاق گروه مهندسی پزشکی", kind: "office" },
    "1-E-W-3": { code: "هیدرولیک", name: "آزمایشگاه هیدرولیک", kind: "lab" },
    "1-E-E-3": { code: "شبکه", name: "آزمایشگاه شبکه", kind: "lab" },
    "1-D-E-0": { code: "مدار", name: "آزمایشگاه مدارهای الکتریکی", kind: "lab" },
    // —— طبقه دوم: ریاست و سالن‌ها (A21 آزاد می‌ماند) ——
    "2-A-W-3": { code: "خواجه‌نصیر", name: "سالن خواجه نصیر", kind: "hall" },
    "2-A-E-3": { code: "ریاست", name: "دفتر ریاست دانشکده", kind: "office" },
    "2-B-W-3": { code: "پژوهش", name: "معاونت پژوهشی", kind: "office" },
    "2-B-E-3": { code: "دکتری", name: "فضای دانشجویان دکتری", kind: "office" },
    "2-C-W-3": { code: "منطقی", name: "آزمایشگاه مدار منطقی", kind: "lab" },
    "2-C-E-3": { code: "ریزپ", name: "آزمایشگاه ریزپردازنده", kind: "lab" },
    "2-D-W-3": { code: "الکترونیک", name: "آزمایشگاه الکترونیک", kind: "lab" },
    "2-D-E-3": { code: "پزشکی", name: "آزمایشگاه مهندسی پزشکی", kind: "lab" },
    "2-E-W-3": { code: "متالورژی", name: "آزمایشگاه متالورژی", kind: "lab" },
    "2-E-E-3": { code: "خودرو", name: "کارگاه مکانیک خودرو", kind: "lab" },
  };

  function roomCode(wing, floor, side, idx) {
    // side W → odd-ish low numbers 1..4, E → 5..8  (matches E17 style denser numbering)
    const n = side === "W" ? idx + 1 : idx + 5;
    return `${wing}${floor}${n}`;
  }

  function wingCenterX(wi) {
    return margin + wingPitch * wi + roomDepth + wingCorrW / 2;
  }

  for (let floor = 0; floor < floors; floor++) {
    const entranceId = `engineering-f${floor}-ent`;
    const hubId = `engineering-f${floor}-hub`;
    nodes.push({
      id: entranceId,
      floor,
      position: [w / 2, floor === 0 ? lobbyZ : spineZ],
      kind: floor === 0 ? "entrance" : "stairs",
    });
    nodes.push({ id: hubId, floor, position: [w / 2, spineZ], kind: "corridor" });
    edges.push({ from: entranceId, to: hubId });

    if (floor === 0) {
      rooms.push({
        id: "engineering-lobby",
        buildingId: "engineering",
        floor: 0,
        nameFa: "لابی دانشکده فنی و مهندسی",
        code: "LOBBY",
        kind: "entrance",
        rect: { x: w * 0.5 - 10, z: margin, w: 20, d: lobbyDepth },
        door: [w / 2, margin + lobbyDepth],
      });
      const lobbyDoor = "engineering-f0-lobby-door";
      nodes.push({
        id: lobbyDoor,
        floor: 0,
        position: [w / 2, spineZ - lobbyCorrW / 2 + 0.2],
        kind: "door",
        roomId: "engineering-lobby",
      });
      edges.push({ from: entranceId, to: lobbyDoor });
      edges.push({ from: lobbyDoor, to: hubId });
    }

    // stairs + WC near hub
    rooms.push({
      id: `engineering-stairs-${floor}`,
      buildingId: "engineering",
      floor,
      nameFa: floor === 0 ? "راه‌پله / آسانسور (همکف)" : `راه‌پله / آسانسور طبقه ${floor === 1 ? "اول" : "دوم"}`,
      code: `ST-${floor}`,
      kind: "stairs",
      rect: { x: w - margin - 4.2, z: spineZ - 2, w: 4.2, d: 4 },
      door: [w - margin - 2.1, spineZ],
    });
    rooms.push({
      id: `engineering-svc-${floor}`,
      buildingId: "engineering",
      floor,
      nameFa: "سرویس بهداشتی",
      code: `SVC-${floor}`,
      kind: "service",
      rect: { x: margin, z: spineZ - 1.6, w: 3.4, d: 3.2 },
      door: [margin + 1.7, spineZ],
    });

    let prevWingJoin = hubId;

    for (let wi = 0; wi < WINGS.length; wi++) {
      const wing = WINGS[wi];
      const cx = wingCenterX(wi);
      const joinId = `engineering-f${floor}-join-${wing}`;
      nodes.push({ id: joinId, floor, position: [cx, spineZ], kind: "corridor" });
      edges.push({ from: prevWingJoin, to: joinId });
      prevWingJoin = joinId;

      const wingNodes = [];
      for (let i = 0; i < roomsPerSide; i++) {
        const z = wingZ0 + i * (roomAlong + 0.35);
        const midZ = z + roomAlong / 2;
        const nid = `engineering-f${floor}-${wing}-c${i}`;
        nodes.push({ id: nid, floor, position: [cx, midZ], kind: "corridor" });
        wingNodes.push(nid);
        edges.push({ from: i === 0 ? joinId : wingNodes[i - 1], to: nid });

        for (const side of /** @type {const} */ (["W", "E"])) {
          const key = `${floor}-${wing}-${side}-${i}`;
          const special = SPECIAL[key];
          const code = special?.code || roomCode(wing, floor, side, i);
          const kind = special?.kind || (i === 3 && side === "E" ? "lab" : "classroom");
          const nameFa =
            special?.name ||
            (kind === "lab" ? `آزمایشگاه ${code}` : `کلاس ${code}`);
          const id = `engineering-${code}`;

          const x = side === "W" ? cx - wingCorrW / 2 - roomDepth : cx + wingCorrW / 2;
          rooms.push({
            id,
            buildingId: "engineering",
            floor,
            nameFa,
            code,
            kind,
            rect: { x, z, w: roomDepth, d: roomAlong },
            door: [side === "W" ? x + roomDepth : x, midZ],
          });

          const doorId = `engineering-f${floor}-d-${wing}${side}${i}`;
          nodes.push({
            id: doorId,
            floor,
            position: [
              side === "W" ? cx - wingCorrW / 2 + 0.15 : cx + wingCorrW / 2 - 0.15,
              midZ,
            ],
            kind: "door",
            roomId: id,
          });
          edges.push({ from: nid, to: doorId });
        }
      }
    }
  }

  return { buildingId: "engineering", size: { w, d }, rooms, nodes, edges };
}

const index = [];
const bundle = {};

// Only engineering interiors are maintained (user priority).
for (const b of buildings) {
  if (b.id !== "engineering" || !b.hasInterior) continue;
  const data = genEngineering();
  writeFileSync(join(outDir, `${b.id}.json`), JSON.stringify(data, null, 2) + "\n");
  index.push(b.id);
  bundle[b.id] = data;
  console.log("wrote", b.id, "rooms", data.rooms.length, "floors", 3, "size", data.size);
  const sample = data.rooms.filter((r) => /^[A-E]\d{2}$/.test(r.code)).slice(0, 12).map((r) => r.code);
  console.log("sample codes", sample.join(", "));
}

writeFileSync(join(outDir, "index.json"), JSON.stringify(index, null, 2) + "\n");
writeFileSync(join(root, "content/campus/interiors-bundle.json"), JSON.stringify(bundle) + "\n");
console.log("index", index.length);
