"use client";

import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Html } from "@react-three/drei";
import * as THREE from "three";
import { getBuilding, getInterior } from "@/lib/campusData";
import { doorNodeForRoom, findPath, nearestEntrance } from "@/lib/campusGraph";
import { useCampusStore } from "@/store/campusStore";
import { CameraRig } from "./CameraRig";
import type { Building, BuildingInterior, Room, Vec2 } from "@/lib/types";

/** Vertical spacing between stacked floors (meters) — tall enough to read as separate levels. */
const FLOOR_H = 9.2;
/** Solid structural slab thickness. */
const SLAB_T = 0.9;
/** Visible air gap under each upper slab. */
const AIR_GAP = 1.6;

const FLOOR_LABEL: Record<number, string> = {
  0: "همکف",
  1: "طبقه اول",
  2: "طبقه دوم",
};

/** Strongly distinct floor colors so the stack is obvious. */
const FLOOR_TINT: Record<number, string> = {
  0: "#d4a84b",
  1: "#3d7ea6",
  2: "#c45c48",
};

const FLOOR_DECK: Record<number, string> = {
  0: "#f0e6d2",
  1: "#dce8f0",
  2: "#f0ddd6",
};

class InteriorErrorBoundary extends Component<{ children: ReactNode }, { err: string | null }> {
  state = { err: null as string | null };
  static getDerivedStateFromError(error: Error) {
    return { err: error?.message || "خطای ناشناخته" };
  }
  render() {
    if (this.state.err) {
      return (
        <div className="campus-loading" style={{ padding: 24 }}>
          خطا در بارگذاری فضای داخلی: {this.state.err}
          <br />
          <button type="button" className="primary-btn" style={{ marginTop: 12 }} onClick={() => this.setState({ err: null })}>
            تلاش دوباره
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function PathLine({ points, y }: { points: Vec2[]; y: number }) {
  const geometry = useMemo(() => {
    if (!points || points.length < 2) return null;
    const pts = points.filter((p, i) => {
      if (i === 0) return true;
      const prev = points[i - 1];
      return Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 0.05;
    });
    if (pts.length < 2) return null;
    try {
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, y + 0.18, z)));
      return new THREE.TubeGeometry(curve, Math.max(12, pts.length * 8), 0.2, 8, false);
    } catch {
      return null;
    }
  }, [points, y]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry}>
      <meshStandardMaterial color="#2f7dff" emissive="#1a4fb8" emissiveIntensity={0.75} roughness={0.35} />
    </mesh>
  );
}

function doorSide(room: Room): "N" | "S" | "E" | "W" {
  if (!room.door) return "S";
  const { x, z, w, d } = room.rect;
  const [dx, dz] = room.door;
  const distS = Math.abs(dz - z);
  const distN = Math.abs(dz - (z + d));
  const distW = Math.abs(dx - x);
  const distE = Math.abs(dx - (x + w));
  const m = Math.min(distS, distN, distW, distE);
  if (m === distS) return "S";
  if (m === distN) return "N";
  if (m === distW) return "W";
  return "E";
}

/** Student desk + chair — always visible so classrooms read clearly from above. */
function StudentDesk() {
  return (
    <group>
      <mesh position={[0, 0.74, 0]} castShadow>
        <boxGeometry args={[1.05, 0.07, 0.52]} />
        <meshStandardMaterial color="#d2b896" roughness={0.5} metalness={0.04} />
      </mesh>
      {[
        [-0.44, -0.18],
        [0.44, -0.18],
        [-0.44, 0.18],
        [0.44, 0.18],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.36, lz]} castShadow>
          <boxGeometry args={[0.055, 0.72, 0.055]} />
          <meshStandardMaterial color="#4a3a2c" roughness={0.75} />
        </mesh>
      ))}
      {/* chair */}
      <mesh position={[0, 0.42, -0.48]} castShadow>
        <boxGeometry args={[0.44, 0.08, 0.42]} />
        <meshStandardMaterial color="#2f5d8c" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.72, -0.66]} castShadow>
        <boxGeometry args={[0.44, 0.55, 0.08]} />
        <meshStandardMaterial color="#274e75" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.22, -0.48]} castShadow>
        <boxGeometry args={[0.06, 0.4, 0.06]} />
        <meshStandardMaterial color="#2a2e33" roughness={0.7} />
      </mesh>
    </group>
  );
}

function OfficeDesk() {
  return (
    <group>
      <mesh position={[0, 0.74, 0]} castShadow>
        <boxGeometry args={[1.7, 0.08, 0.85]} />
        <meshStandardMaterial color="#8b7355" roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow>
        <boxGeometry args={[1.55, 0.68, 0.72]} />
        <meshStandardMaterial color="#6e5a45" roughness={0.68} />
      </mesh>
      <mesh position={[0, 0.98, -0.58]} castShadow>
        <boxGeometry args={[0.5, 0.55, 0.08]} />
        <meshStandardMaterial color="#22262c" roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.48, 0.55]} castShadow>
        <boxGeometry args={[0.48, 0.95, 0.48]} />
        <meshStandardMaterial color="#2f5d8c" roughness={0.6} />
      </mesh>
    </group>
  );
}

function RoomFurniture({ room }: { room: Room }) {
  const { x, z, w, d } = room.rect;
  const side = doorSide(room);

  if (room.kind === "classroom" || room.kind === "lab") {
    const cols = Math.max(3, Math.min(4, Math.floor((w - 1.6) / 1.35)));
    const rows = Math.max(3, Math.min(4, Math.floor((d - 2.2) / 1.45)));
    const board =
      side === "S"
        ? { px: x + w / 2, pz: z + d - 0.18, sx: Math.min(w * 0.75, 5.8), sz: 0.1 }
        : side === "N"
          ? { px: x + w / 2, pz: z + 0.18, sx: Math.min(w * 0.75, 5.8), sz: 0.1 }
          : side === "W"
            ? { px: x + w - 0.18, pz: z + d / 2, sx: 0.1, sz: Math.min(d * 0.75, 5.8) }
            : { px: x + 0.18, pz: z + d / 2, sx: 0.1, sz: Math.min(d * 0.75, 5.8) };

    // desks face the board
    const alongDoor = side === "N" || side === "S";
    const desks: { px: number; pz: number; rot: number }[] = [];
    const mX = 1.2;
    const mZ = 1.5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = x + mX + c * ((w - mX * 2) / Math.max(cols - 1, 1));
        const pz = z + mZ + r * ((d - mZ * 2 - 0.5) / Math.max(rows - 1, 1));
        const rot =
          side === "S" ? 0 : side === "N" ? Math.PI : side === "W" ? Math.PI / 2 : -Math.PI / 2;
        desks.push({ px, pz, rot: alongDoor ? rot : rot });
      }
    }

    const teacher = {
      px: side === "E" || side === "W" ? board.px + (side === "W" ? -1.35 : 1.35) : x + w / 2,
      pz: side === "N" || side === "S" ? board.pz + (side === "S" ? -1.25 : 1.25) : z + d / 2,
    };

    return (
      <group>
        {desks.map((desk, i) => (
          <group key={i} position={[desk.px, 0, desk.pz]} rotation={[0, desk.rot, 0]}>
            <StudentDesk />
          </group>
        ))}
        {/* whiteboard */}
        <mesh position={[board.px, 1.55, board.pz]} castShadow>
          <boxGeometry args={[board.sx, 1.5, board.sz]} />
          <meshStandardMaterial color="#163d30" roughness={0.5} />
        </mesh>
        <mesh position={[board.px, 1.55, board.pz]} castShadow>
          <boxGeometry args={[Math.max(board.sx - 0.18, 0.06), 1.28, Math.max(board.sz * 0.4, 0.05)]} />
          <meshStandardMaterial color="#f7faf6" roughness={0.35} />
        </mesh>
        {/* teacher desk + chair */}
        <mesh position={[teacher.px, 0.72, teacher.pz]} castShadow>
          <boxGeometry args={[1.55, 0.72, 0.75]} />
          <meshStandardMaterial color="#7a6550" roughness={0.6} />
        </mesh>
        <mesh position={[teacher.px, 0.45, teacher.pz + (side === "S" ? 0.7 : side === "N" ? -0.7 : 0)]} castShadow>
          <boxGeometry args={[0.45, 0.9, 0.45]} />
          <meshStandardMaterial color="#3d4650" roughness={0.65} />
        </mesh>
        {/* ceiling lights */}
        {[0.28, 0.72].map((t, i) => (
          <mesh key={`cl-${i}`} position={[x + w * t, 3.05, z + d * 0.5]} castShadow>
            <boxGeometry args={[1.35, 0.08, 0.4]} />
            <meshStandardMaterial color="#f7f9fb" emissive="#ffe9b0" emissiveIntensity={1.35} />
          </mesh>
        ))}
      </group>
    );
  }

  if (room.kind === "office") {
    return (
      <group>
        <group position={[x + w * 0.42, 0, z + d * 0.42]}>
          <OfficeDesk />
        </group>
        <mesh position={[x + w * 0.78, 0.95, z + d * 0.32]} castShadow>
          <boxGeometry args={[1.0, 1.9, 0.38]} />
          <meshStandardMaterial color="#6a5a48" roughness={0.72} />
        </mesh>
        <mesh position={[x + w * 0.78, 0.55, z + d * 0.7]} castShadow>
          <boxGeometry args={[0.85, 1.1, 0.45]} />
          <meshStandardMaterial color="#5a6a58" roughness={0.7} />
        </mesh>
        <mesh position={[x + w / 2, 3.05, z + d / 2]}>
          <boxGeometry args={[1.0, 0.08, 0.32]} />
          <meshStandardMaterial color="#f7f9fb" emissive="#ffe9b0" emissiveIntensity={1.1} />
        </mesh>
      </group>
    );
  }

  if (room.kind === "hall" || room.kind === "entrance") {
    const cols = Math.max(3, Math.floor(w / 1.15));
    const rows = Math.max(2, Math.min(4, Math.floor(d / 1.2)));
    return (
      <group>
        {Array.from({ length: cols * rows }).map((_, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          return (
            <group key={i} position={[x + 1.1 + col * ((w - 2.2) / Math.max(cols - 1, 1)), 0, z + 1.3 + row * 1.15]}>
              <mesh position={[0, 0.42, 0]} castShadow>
                <boxGeometry args={[0.85, 0.42, 0.55]} />
                <meshStandardMaterial color="#4a5d72" roughness={0.65} />
              </mesh>
              <mesh position={[0, 0.72, -0.22]} castShadow>
                <boxGeometry args={[0.85, 0.5, 0.1]} />
                <meshStandardMaterial color="#3d5064" roughness={0.65} />
              </mesh>
            </group>
          );
        })}
        <mesh position={[x + w / 2, 1.55, z + 0.22]} castShadow>
          <boxGeometry args={[Math.min(w * 0.65, 5), 1.2, 0.12]} />
          <meshStandardMaterial color="#1f2a33" roughness={0.45} />
        </mesh>
      </group>
    );
  }

  return null;
}

function RoomMesh({
  room,
  active,
  onPick,
}: {
  room: Room;
  active: boolean;
  onPick: () => void;
}) {
  const { x, z, w, d } = room.rect;
  // cutaway walls so desks/chairs stay visible from overview camera
  const wallH = 1.35;
  const postH = 3.1;
  const floorColor = active
    ? "#f0d27a"
    : room.kind === "lab"
      ? "#cfe8dc"
      : room.kind === "office"
        ? "#ebe0d0"
        : room.kind === "hall" || room.kind === "entrance"
          ? "#d9d2c4"
          : room.kind === "stairs"
            ? "#c8c0b4"
            : room.kind === "service"
              ? "#d5dee6"
              : "#dce8f2";
  const wallColor =
    room.kind === "classroom" || room.kind === "lab"
      ? "#efe8dc"
      : room.kind === "office"
        ? "#f2ebe2"
        : "#f5f1ea";
  const accent =
    room.kind === "classroom" || room.kind === "lab"
      ? "#2f7dff"
      : room.kind === "office"
        ? "#8b6b3d"
        : room.kind === "hall"
          ? "#c45c48"
          : "#5a6a58";
  const doorW = 1.25;
  const side = doorSide(room);
  const doorX = room.door ? room.door[0] : x + w / 2;
  const doorZ = room.door ? room.door[1] : z;
  const wallT = 0.18;

  const wallSeg = (px: number, pz: number, sx: number, sz: number, key: string) => (
    <group key={key}>
      <mesh position={[px, wallH / 2, pz]} castShadow receiveShadow>
        <boxGeometry args={[sx, wallH, sz]} />
        <meshStandardMaterial color={wallColor} roughness={0.84} />
      </mesh>
      <mesh position={[px, 0.09, pz]}>
        <boxGeometry args={[sx + 0.02, 0.18, sz + 0.02]} />
        <meshStandardMaterial color="#b8ab96" roughness={0.78} />
      </mesh>
      <mesh position={[px, wallH - 0.04, pz]}>
        <boxGeometry args={[sx + 0.02, 0.08, sz + 0.02]} />
        <meshStandardMaterial color={accent} roughness={0.55} />
      </mesh>
    </group>
  );

  const gappedNS = (atZ: number) => {
    const left = doorX - doorW / 2 - x;
    const right = x + w - (doorX + doorW / 2);
    return (
      <group key={`gap-ns-${atZ}`}>
        {left > 0.15 && wallSeg(x + left / 2, atZ, left, wallT, `l-${atZ}`)}
        {right > 0.15 && wallSeg(doorX + doorW / 2 + right / 2, atZ, right, wallT, `r-${atZ}`)}
        <mesh position={[doorX, 1.15, atZ]} castShadow>
          <boxGeometry args={[doorW, 2.3, 0.08]} />
          <meshStandardMaterial color="#6a5644" roughness={0.62} />
        </mesh>
        <mesh position={[doorX, 2.45, atZ]} castShadow>
          <boxGeometry args={[doorW + 0.22, 0.28, wallT + 0.06]} />
          <meshStandardMaterial color="#ebe4d8" roughness={0.7} />
        </mesh>
      </group>
    );
  };

  const gappedEW = (atX: number) => {
    const bot = doorZ - doorW / 2 - z;
    const top = z + d - (doorZ + doorW / 2);
    return (
      <group key={`gap-ew-${atX}`}>
        {bot > 0.15 && wallSeg(atX, z + bot / 2, wallT, bot, `b-${atX}`)}
        {top > 0.15 && wallSeg(atX, doorZ + doorW / 2 + top / 2, wallT, top, `t-${atX}`)}
        <mesh position={[atX, 1.15, doorZ]} castShadow>
          <boxGeometry args={[0.08, 2.3, doorW]} />
          <meshStandardMaterial color="#6a5644" roughness={0.62} />
        </mesh>
        <mesh position={[atX, 2.45, doorZ]} castShadow>
          <boxGeometry args={[wallT + 0.06, 0.28, doorW + 0.22]} />
          <meshStandardMaterial color="#ebe4d8" roughness={0.7} />
        </mesh>
      </group>
    );
  };

  const corners: [number, number][] = [
    [x + 0.12, z + 0.12],
    [x + w - 0.12, z + 0.12],
    [x + 0.12, z + d - 0.12],
    [x + w - 0.12, z + d - 0.12],
  ];

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[x + w / 2, 0.045, z + d / 2]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onPick();
        }}
      >
        <planeGeometry args={[Math.max(0.5, w - 0.18), Math.max(0.5, d - 0.18)]} />
        <meshStandardMaterial color={floorColor} roughness={0.76} />
      </mesh>
      {/* rug / classroom zone */}
      {(room.kind === "classroom" || room.kind === "lab") && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x + w / 2, 0.055, z + d / 2]} receiveShadow>
          <planeGeometry args={[Math.max(0.4, w - 0.9), Math.max(0.4, d - 0.9)]} />
          <meshStandardMaterial color="#cfdceb" roughness={0.88} />
        </mesh>
      )}

      {side === "S" ? gappedNS(z) : wallSeg(x + w / 2, z, w, wallT, "south")}
      {side === "N" ? gappedNS(z + d) : wallSeg(x + w / 2, z + d, w, wallT, "north")}
      {side === "W" ? gappedEW(x) : wallSeg(x, z + d / 2, wallT, d, "west")}
      {side === "E" ? gappedEW(x + w) : wallSeg(x + w, z + d / 2, wallT, d, "east")}

      {corners.map(([cx, cz], i) => (
        <mesh key={`post-${i}`} position={[cx, postH / 2, cz]} castShadow>
          <boxGeometry args={[0.22, postH, 0.22]} />
          <meshStandardMaterial color="#d8d0c4" roughness={0.8} />
        </mesh>
      ))}

      {room.kind !== "stairs" && room.kind !== "service" && (
        <Html
          position={[x + w / 2, 2.2, z + d / 2]}
          center
          distanceFactor={active ? 15 : 28}
          style={{ pointerEvents: "none" }}
        >
          <div className={`campus-room-label ${active ? "is-on" : ""}`}>
            {room.code}
            {active && <span>{room.nameFa}</span>}
          </div>
        </Html>
      )}

      {room.kind !== "stairs" && room.kind !== "service" && <RoomFurniture room={room} />}
    </group>
  );
}

/** Bounds of room cluster — used for H-shaped floor mass (not a full rectangle). */
function clusterBounds(rooms: Room[]) {
  if (!rooms.length) return null;
  let minX = Infinity,
    minZ = Infinity,
    maxX = -Infinity,
    maxZ = -Infinity;
  for (const r of rooms) {
    minX = Math.min(minX, r.rect.x);
    minZ = Math.min(minZ, r.rect.z);
    maxX = Math.max(maxX, r.rect.x + r.rect.w);
    maxZ = Math.max(maxZ, r.rect.z + r.rect.d);
  }
  return { minX, minZ, maxX, maxZ, cx: (minX + maxX) / 2, cz: (minZ + maxZ) / 2, w: maxX - minX, d: maxZ - minZ };
}

function FloorPlate({
  floorIndex,
  active,
  building,
  interior,
  rooms,
  corridorSlabs,
  targetRoomId,
  onPickRoom,
}: {
  floorIndex: number;
  active: boolean;
  building: Building;
  interior: BuildingInterior;
  rooms: Room[];
  corridorSlabs: { x: number; z: number; sx: number; sz: number; key: string }[];
  targetRoomId: string | null;
  onPickRoom: (room: Room) => void;
}) {
  const tint = FLOOR_TINT[floorIndex] || "#b0aaa0";
  const deck = FLOOR_DECK[floorIndex] || "#e8e2d8";
  const yBase = floorIndex * FLOOR_H;
  const roomH = FLOOR_H - SLAB_T - AIR_GAP;
  const label = FLOOR_LABEL[floorIndex] || `طبقه ${floorIndex}`;

  // Merge adjacent rooms into wing masses so the floor reads as H, not a filled rectangle
  const west = rooms.filter((r) => /^[AB]/.test(r.code));
  const east = rooms.filter((r) => /^[DE]/.test(r.code));
  const north = rooms.filter((r) => /^C/.test(r.code));
  const south = rooms.filter(
    (r) => r.kind === "entrance" || r.code === "LOBBY" || /ریاست|آموزشی|پژوهشی|فرهنگ|شورا|عمومی|گروه/.test(r.code),
  );
  const core = rooms.filter((r) => r.kind === "stairs" || r.kind === "service");
  const covered = new Set([...west, ...east, ...north, ...south, ...core].map((r) => r.id));
  const orphan = rooms.filter((r) => !covered.has(r.id));
  const wings = [west, east, north, south, core, orphan]
    .map(clusterBounds)
    .filter(Boolean) as NonNullable<ReturnType<typeof clusterBounds>>[];

  const stairsRoom = rooms.find((r) => r.kind === "stairs" || /stairs/i.test(r.id));
  const stairsPos: [number, number] = stairsRoom
    ? [stairsRoom.rect.x + stairsRoom.rect.w / 2, stairsRoom.rect.z + stairsRoom.rect.d / 2]
    : [interior.size.w * 0.72, interior.size.d * 0.28];

  const roomDecks = (
    <>
      {/* per-room structural pads — preserves H courtyard voids */}
      {rooms.map((r) => (
        <mesh
          key={`pad-${r.id}`}
          position={[r.rect.x + r.rect.w / 2, SLAB_T / 2, r.rect.z + r.rect.d / 2]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[r.rect.w + 0.35, SLAB_T, r.rect.d + 0.35]} />
          <meshStandardMaterial color={tint} roughness={active ? 0.58 : 0.68} metalness={0.04} />
        </mesh>
      ))}
      {corridorSlabs.map((s) => (
        <mesh key={s.key} position={[s.x, SLAB_T / 2, s.z]} castShadow receiveShadow>
          <boxGeometry args={[s.sx + 0.5, SLAB_T * 0.9, s.sz + 0.5]} />
          <meshStandardMaterial color={tint} roughness={0.7} />
        </mesh>
      ))}
    </>
  );

  // Inactive: H mass only — no floating HTML labels
  if (!active) {
    return (
      <group position={[0, yBase, 0]}>
        {roomDecks}
        {rooms.map((r) => (
          <mesh
            key={`deck-${r.id}`}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[r.rect.x + r.rect.w / 2, SLAB_T + 0.02, r.rect.z + r.rect.d / 2]}
            receiveShadow
          >
            <planeGeometry args={[r.rect.w, r.rect.d]} />
            <meshStandardMaterial color={deck} roughness={0.88} />
          </mesh>
        ))}
        {wings.map((b, i) => (
          <mesh key={`rim-${i}`} position={[b.cx, SLAB_T + 0.5, b.minZ - 0.12]} castShadow>
            <boxGeometry args={[Math.min(b.w + 0.6, 18), 0.8, 0.3]} />
            <meshStandardMaterial color={tint} roughness={0.5} emissive={tint} emissiveIntensity={0.08} />
          </mesh>
        ))}
        <mesh position={[stairsPos[0], SLAB_T + roomH / 2, stairsPos[1]]} castShadow>
          <boxGeometry args={[2.6, roomH, 2.6]} />
          <meshStandardMaterial color="#6e675e" roughness={0.8} />
        </mesh>
      </group>
    );
  }

  const badgeRoom = south[0] || west[0] || rooms[0];
  const badgeAnchor: [number, number] = badgeRoom
    ? [badgeRoom.rect.x + badgeRoom.rect.w / 2, badgeRoom.rect.z - 1.4]
    : [interior.size.w / 2, 2];

  return (
    <group position={[0, yBase, 0]}>
      {roomDecks}
      {rooms.map((r) => (
        <mesh
          key={`deck-a-${r.id}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[r.rect.x + r.rect.w / 2, SLAB_T + 0.03, r.rect.z + r.rect.d / 2]}
          receiveShadow
        >
          <planeGeometry args={[r.rect.w + 0.1, r.rect.d + 0.1]} />
          <meshStandardMaterial color={deck} roughness={0.84} />
        </mesh>
      ))}

      {corridorSlabs.map((s) => {
        const alongX = s.sx >= s.sz;
        return (
          <group key={`corr-top-${s.key}`}>
            {/* corridor floor — darker stone vs light classroom floors */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[s.x, SLAB_T + 0.06, s.z]} receiveShadow>
              <planeGeometry args={[s.sx + 0.2, s.sz + 0.2]} />
              <meshStandardMaterial color="#6e675e" roughness={0.92} />
            </mesh>
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[s.x, SLAB_T + 0.08, s.z]} receiveShadow>
              <planeGeometry args={[alongX ? s.sx * 0.62 : 1.35, alongX ? 1.35 : s.sz * 0.62]} />
              <meshStandardMaterial color="#d4ccc0" roughness={0.75} />
            </mesh>
            {/* gold guide line down corridor */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[s.x, SLAB_T + 0.09, s.z]} receiveShadow>
              <planeGeometry args={[alongX ? s.sx * 0.9 : 0.22, alongX ? 0.22 : s.sz * 0.9]} />
              <meshStandardMaterial color="#c9a227" roughness={0.5} emissive="#c9a227" emissiveIntensity={0.2} />
            </mesh>
          </group>
        );
      })}

      {wings.slice(0, 4).map((b, i) => (
        <mesh key={`fascia-${i}`} position={[b.cx, SLAB_T + 0.75, b.minZ - 0.28]} castShadow>
          <boxGeometry args={[Math.min(b.w + 1, 16), 1.3, 0.4]} />
          <meshStandardMaterial color={tint} roughness={0.4} emissive={tint} emissiveIntensity={0.2} />
        </mesh>
      ))}

      <mesh position={[stairsPos[0], SLAB_T + roomH / 2, stairsPos[1]]} castShadow>
        <boxGeometry args={[2.8, roomH, 2.8]} />
        <meshStandardMaterial color="#8a8378" roughness={0.7} transparent opacity={0.55} />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh
          key={`step-${i}`}
          position={[stairsPos[0], SLAB_T + 0.2 + i * 0.7, stairsPos[1] - 1.0 + i * 0.15]}
          castShadow
        >
          <boxGeometry args={[2.3, 0.14, 0.48]} />
          <meshStandardMaterial color="#a39a8c" roughness={0.78} />
        </mesh>
      ))}

      {corridorSlabs.map((s, i) =>
        i % 1 === 0 ? (
          <mesh key={`light-${i}`} position={[s.x, SLAB_T + 3.55, s.z]}>
            <boxGeometry args={[Math.min(2.0, Math.max(s.sx, s.sz) * 0.35), 0.1, 0.42]} />
            <meshStandardMaterial color="#f2f5f7" emissive="#fff1c8" emissiveIntensity={1.4} />
          </mesh>
        ) : null,
      )}

      <group position={[0, SLAB_T, 0]}>
        {rooms.map((room) => (
          <RoomMesh
            key={room.id}
            room={room}
            active={room.id === targetRoomId}
            onPick={() => onPickRoom(room)}
          />
        ))}
      </group>

      {/* single badge — only on the active floor */}
      <group position={[badgeAnchor[0], SLAB_T + 1.2, badgeAnchor[1]]}>
        <mesh castShadow>
          <boxGeometry args={[10, 1.5, 0.32]} />
          <meshStandardMaterial color="#1f4d3a" roughness={0.4} emissive="#1f4d3a" emissiveIntensity={0.3} />
        </mesh>
        <Html position={[0, 0, 0.2]} center distanceFactor={16} style={{ pointerEvents: "none" }} zIndexRange={[20, 0]}>
          <div className="campus-floor-badge is-on">
            <span className="floor-num">{label}</span>
          </div>
        </Html>
      </group>

      <mesh position={[interior.size.w / 2, SLAB_T + roomH * 0.4, -0.8]}>
        <boxGeometry args={[8, roomH * 0.5, 0.2]} />
        <meshStandardMaterial color={building.color} roughness={0.75} transparent opacity={0.2} />
      </mesh>
    </group>
  );
}

function buildCorridorSlabs(interior: BuildingInterior, floor: number) {
  const slabs: { x: number; z: number; sx: number; sz: number; key: string }[] = [];
  const floorNodes = interior.nodes.filter((n) => n.floor === floor);
  const byId = new Map(floorNodes.map((n) => [n.id, n]));
  const seen = new Set<string>();
  for (const e of interior.edges) {
    const a = byId.get(e.from);
    const b = byId.get(e.to);
    if (!a || !b) continue;
    if (a.kind === "door" || b.kind === "door") continue;
    const key = [e.from, e.to].sort().join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    const dx = b.position[0] - a.position[0];
    const dz = b.position[1] - a.position[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.3) continue;
    const midX = (a.position[0] + b.position[0]) / 2;
    const midZ = (a.position[1] + b.position[1]) / 2;
    const alongX = Math.abs(dx) >= Math.abs(dz);
    slabs.push({
      key: `${floor}-${key}`,
      x: midX,
      z: midZ,
      sx: alongX ? len + 1.2 : 3.4,
      sz: alongX ? 3.4 : len + 1.2,
    });
  }
  for (const n of floorNodes.filter((n) => n.kind === "corridor")) {
    slabs.push({ key: `hub-${n.id}`, x: n.position[0], z: n.position[1], sx: 3.6, sz: 3.6 });
  }
  return slabs;
}

function InteriorBuilding() {
  const buildingId = useCampusStore((s) => s.selectedBuildingId);
  const floor = useCampusStore((s) => s.interiorFloor);
  const targetRoomId = useCampusStore((s) => s.targetRoomId);
  const pathPoints = useCampusStore((s) => s.pathPoints);
  const setTargetRoom = useCampusStore((s) => s.setTargetRoom);
  const setFloor = useCampusStore((s) => s.setFloor);
  const focusWorld = useCampusStore((s) => s.focusWorld);

  const building = buildingId ? getBuilding(buildingId) : undefined;
  const interior = buildingId ? getInterior(buildingId) : undefined;

  const floorCount = building?.floors ?? 1;

  const slabsByFloor = useMemo(() => {
    if (!interior) return [] as { x: number; z: number; sx: number; sz: number; key: string }[][];
    return Array.from({ length: floorCount }, (_, f) => buildCorridorSlabs(interior, f));
  }, [interior, floorCount]);

  useEffect(() => {
    if (!interior) return;
    try {
      const y = floor * FLOOR_H + SLAB_T + 2;
      if (!targetRoomId) {
        // look at mid stack so همکف / اول / دوم all stay readable
        focusWorld([
          interior.size.w / 2,
          FLOOR_H * Math.max(0, floorCount - 1) * 0.55 + 2,
          interior.size.d * 0.38,
        ]);
        return;
      }
      const room = interior.rooms.find((r) => r.id === targetRoomId);
      if (room) {
        if (room.floor !== floor) setFloor(room.floor);
        const fy = room.floor * FLOOR_H + SLAB_T;
        focusWorld([room.rect.x + room.rect.w / 2, fy + 2, room.rect.z + room.rect.d / 2]);
        if (pathPoints.length === 0 && room.floor === floor) {
          const door = doorNodeForRoom(interior, targetRoomId);
          const start = nearestEntrance(interior, floor);
          if (door && start && door.floor === floor) {
            const path = findPath(interior, floor, start.id, door.id);
            if (path.length >= 2) setTargetRoom(targetRoomId, path);
          }
        }
      } else {
        focusWorld([interior.size.w / 2, y, interior.size.d * 0.48]);
      }
    } catch (e) {
      console.error("interior focus failed", e);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildingId, targetRoomId, floor]);

  if (!building || !interior) {
    return (
      <Html center>
        <div className="campus-empty">فضای داخلی این ساختمان هنوز آماده نیست.</div>
      </Html>
    );
  }

  const pickRoom = (room: Room) => {
    try {
      if (room.floor !== floor) setFloor(room.floor);
      const door = doorNodeForRoom(interior, room.id);
      const start = nearestEntrance(interior, room.floor);
      if (!door || !start) {
        setTargetRoom(room.id, []);
        return;
      }
      setTargetRoom(room.id, findPath(interior, room.floor, start.id, door.id));
      focusWorld([
        room.rect.x + room.rect.w / 2,
        room.floor * FLOOR_H + SLAB_T + 2,
        room.rect.z + room.rect.d / 2,
      ]);
    } catch (e) {
      console.error(e);
      setTargetRoom(room.id, []);
    }
  };

  return (
    <group>
      <pointLight position={[interior.size.w / 2, floor * FLOOR_H + 6.8, interior.size.d * 0.35]} intensity={1.55} distance={130} color="#fff2d2" />
      <pointLight position={[interior.size.w * 0.2, floor * FLOOR_H + 5.2, interior.size.d * 0.55]} intensity={0.8} distance={75} color="#fff2d2" />
      <pointLight position={[interior.size.w * 0.8, floor * FLOOR_H + 5.5, interior.size.d * 0.25]} intensity={0.65} distance={70} color="#e8f0ff" />
      <pointLight position={[interior.size.w * 0.5, floor * FLOOR_H + 5, interior.size.d * 0.7]} intensity={0.5} distance={55} color="#ffe8c8" />

      {Array.from({ length: floorCount }, (_, f) => {
        const rooms = interior.rooms.filter((r) => r.floor === f);
        return (
          <FloorPlate
            key={f}
            floorIndex={f}
            active={f === floor}
            building={building}
            interior={interior}
            rooms={rooms}
            corridorSlabs={slabsByFloor[f] || []}
            targetRoomId={targetRoomId}
            onPickRoom={pickRoom}
          />
        );
      })}

      <PathLine points={pathPoints} y={floor * FLOOR_H + SLAB_T} />
    </group>
  );
}

export function InteriorScene() {
  return (
    <div className="campus-canvas">
      <InteriorErrorBoundary>
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [55, 36, 62], fov: 46, near: 0.5, far: 600 }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
          onCreated={({ gl }) => {
            gl.toneMappingExposure = 1.15;
            gl.shadowMap.enabled = true;
            gl.shadowMap.type = THREE.PCFSoftShadowMap;
            gl.setClearColor("#c5d0da", 1);
          }}
        >
          <color attach="background" args={["#c5d0da"]} />
          <fog attach="fog" args={["#c5d0da", 140, 380]} />
          <ambientLight intensity={0.48} />
          <hemisphereLight args={["#f5f7fa", "#9aa090", 0.55]} />
          <directionalLight
            castShadow
            position={[55, 90, 40]}
            intensity={1.55}
            shadow-mapSize={[2048, 2048]}
            shadow-bias={-0.00015}
            shadow-normalBias={0.03}
          />
          <directionalLight position={[-40, 40, -30]} intensity={0.35} color="#d0e0f5" />
          <Suspense fallback={null}>
            <Environment preset="apartment" environmentIntensity={0.4} />
          </Suspense>
          <CameraRig interior />
          <Suspense fallback={null}>
            <InteriorBuilding />
          </Suspense>
        </Canvas>
      </InteriorErrorBoundary>
    </div>
  );
}
