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

function StudentDesk({ detailed }: { detailed: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.72, 0]} castShadow>
        <boxGeometry args={[1.15, 0.06, 0.55]} />
        <meshStandardMaterial color="#c9b896" roughness={0.55} metalness={0.05} />
      </mesh>
      {[
        [-0.48, -0.18],
        [0.48, -0.18],
        [-0.48, 0.18],
        [0.48, 0.18],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.35, lz]} castShadow>
          <boxGeometry args={[0.06, 0.7, 0.06]} />
          <meshStandardMaterial color="#5a4a3a" roughness={0.75} />
        </mesh>
      ))}
      {detailed && (
        <>
          <mesh position={[0, 0.42, -0.38]} castShadow>
            <boxGeometry args={[0.42, 0.45, 0.42]} />
            <meshStandardMaterial color="#3d5a80" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.68, -0.38]} castShadow>
            <boxGeometry args={[0.4, 0.06, 0.4]} />
            <meshStandardMaterial color="#2f4a6a" roughness={0.65} />
          </mesh>
        </>
      )}
    </group>
  );
}

function OfficeDesk() {
  return (
    <group>
      <mesh position={[0, 0.72, 0]} castShadow>
        <boxGeometry args={[1.6, 0.07, 0.8]} />
        <meshStandardMaterial color="#8b7355" roughness={0.55} />
      </mesh>
      <mesh position={[0, 0.35, 0]} castShadow>
        <boxGeometry args={[1.5, 0.65, 0.7]} />
        <meshStandardMaterial color="#6e5a45" roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.95, -0.55]} castShadow>
        <boxGeometry args={[0.45, 0.5, 0.08]} />
        <meshStandardMaterial color="#2a2e33" roughness={0.4} />
      </mesh>
    </group>
  );
}

function RoomFurniture({ room, detailed }: { room: Room; detailed: boolean }) {
  const { x, z, w, d } = room.rect;
  const side = doorSide(room);

  if (room.kind === "classroom" || room.kind === "lab") {
    const cols = Math.max(3, Math.min(5, Math.floor(w / 1.45)));
    const rows = Math.max(3, Math.min(5, Math.floor(d / 1.55)));
    // board opposite the door wall
    const board =
      side === "S"
        ? { px: x + w / 2, pz: z + d - 0.2, sx: Math.min(w * 0.72, 5.6), sz: 0.08 }
        : side === "N"
          ? { px: x + w / 2, pz: z + 0.2, sx: Math.min(w * 0.72, 5.6), sz: 0.08 }
          : side === "W"
            ? { px: x + w - 0.2, pz: z + d / 2, sx: 0.08, sz: Math.min(d * 0.72, 5.6) }
            : { px: x + 0.2, pz: z + d / 2, sx: 0.08, sz: Math.min(d * 0.72, 5.6) };
    const desks: [number, number][] = [];
    const marginX = 1.15;
    const marginZ = 1.35;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        desks.push([
          x + marginX + c * ((w - marginX * 2) / Math.max(cols - 1, 1)),
          z + marginZ + r * ((d - marginZ * 2 - 0.4) / Math.max(rows - 1, 1)),
        ]);
      }
    }
    return (
      <group>
        {desks.map(([dx, dz], i) => (
          <group key={i} position={[dx, 0, dz]}>
            <StudentDesk detailed={detailed} />
          </group>
        ))}
        <mesh position={[board.px, 1.85, board.pz]} castShadow>
          <boxGeometry args={[board.sx, 1.35, board.sz]} />
          <meshStandardMaterial color="#1a4d3a" roughness={0.55} />
        </mesh>
        <mesh position={[board.px, 1.85, board.pz + (board.sz > board.sx ? 0 : 0.02)]} castShadow>
          <boxGeometry args={[Math.max(board.sx - 0.15, 0.05), 1.15, Math.max(board.sz - 0.02, 0.04)]} />
          <meshStandardMaterial color="#f4f7f2" roughness={0.4} />
        </mesh>
        {/* teacher desk near board */}
        <mesh
          position={[
            side === "E" || side === "W" ? board.px + (side === "W" ? -1.2 : 1.2) : x + w / 2,
            0.7,
            side === "N" || side === "S" ? board.pz + (side === "S" ? -1.1 : 1.1) : z + d / 2,
          ]}
          castShadow
        >
          <boxGeometry args={[1.4, 0.7, 0.7]} />
          <meshStandardMaterial color="#7a6550" roughness={0.65} />
        </mesh>
        {detailed &&
          Array.from({ length: 2 }).map((_, i) => (
            <mesh key={`cl-${i}`} position={[x + w * (0.3 + i * 0.4), 2.95, z + d / 2]}>
              <boxGeometry args={[1.2, 0.08, 0.35]} />
              <meshStandardMaterial color="#f5f7fa" emissive="#fff1c8" emissiveIntensity={1.1} />
            </mesh>
          ))}
      </group>
    );
  }

  if (room.kind === "office") {
    return (
      <group>
        <group position={[x + w * 0.45, 0, z + d * 0.45]}>
          <OfficeDesk />
        </group>
        <mesh position={[x + w * 0.45, 0.45, z + d * 0.7]} castShadow>
          <boxGeometry args={[0.5, 0.9, 0.5]} />
          <meshStandardMaterial color="#3d5a80" roughness={0.7} />
        </mesh>
        <mesh position={[x + w * 0.78, 0.9, z + d * 0.35]} castShadow>
          <boxGeometry args={[0.9, 1.8, 0.35]} />
          <meshStandardMaterial color="#6a5a48" roughness={0.75} />
        </mesh>
        {detailed && (
          <mesh position={[x + w / 2, 2.95, z + d / 2]}>
            <boxGeometry args={[0.9, 0.08, 0.3]} />
            <meshStandardMaterial color="#f5f7fa" emissive="#fff1c8" emissiveIntensity={0.9} />
          </mesh>
        )}
      </group>
    );
  }

  if (room.kind === "hall" || room.kind === "entrance") {
    const seats = Math.min(12, Math.floor(w / 1.2) * 2);
    return (
      <group>
        {Array.from({ length: seats }).map((_, i) => {
          const col = i % Math.max(2, Math.floor(w / 1.3));
          const row = Math.floor(i / Math.max(2, Math.floor(w / 1.3)));
          return (
            <mesh
              key={i}
              position={[x + 1.2 + col * 1.25, 0.4, z + 1.4 + row * 1.1]}
              castShadow
            >
              <boxGeometry args={[0.9, 0.45, 0.55]} />
              <meshStandardMaterial color="#5a6a7a" roughness={0.7} />
            </mesh>
          );
        })}
        <mesh position={[x + w / 2, 1.6, z + 0.25]} castShadow>
          <boxGeometry args={[Math.min(w * 0.6, 4.5), 1.1, 0.1]} />
          <meshStandardMaterial color="#1f2a33" roughness={0.5} />
        </mesh>
      </group>
    );
  }

  return null;
}

function RoomMesh({
  room,
  active,
  dimmed,
  onPick,
}: {
  room: Room;
  active: boolean;
  dimmed: boolean;
  onPick: () => void;
}) {
  const { x, z, w, d } = room.rect;
  const wallH = 3.15;
  const floorColor = active
    ? "#f2d78a"
    : room.kind === "lab"
      ? "#d5ebe3"
      : room.kind === "office"
        ? "#ebe2d4"
        : room.kind === "hall" || room.kind === "entrance"
          ? "#ddd6ca"
          : room.kind === "stairs"
            ? "#cfc8bc"
            : room.kind === "service"
              ? "#dce4ea"
              : "#e6edf4";
  const wallColor = room.kind === "classroom" || room.kind === "lab" ? "#f3f0e8" : "#f7f4ee";
  const doorW = 1.2;
  const side = doorSide(room);
  const doorX = room.door ? room.door[0] : x + w / 2;
  const doorZ = room.door ? room.door[1] : z;
  const opacity = dimmed ? 0.38 : 1;
  const wallT = 0.16;

  const wallSeg = (px: number, pz: number, sx: number, sz: number, key: string) => (
    <group key={key}>
      <mesh position={[px, wallH / 2, pz]} castShadow={!dimmed} receiveShadow={!dimmed}>
        <boxGeometry args={[sx, wallH, sz]} />
        <meshStandardMaterial color={wallColor} roughness={0.86} transparent={dimmed} opacity={opacity} />
      </mesh>
      {!dimmed && (
        <mesh position={[px, 0.08, pz]}>
          <boxGeometry args={[sx + 0.02, 0.16, sz + 0.02]} />
          <meshStandardMaterial color="#cfc3ad" roughness={0.8} />
        </mesh>
      )}
    </group>
  );

  const gappedNS = (atZ: number) => {
    const left = doorX - doorW / 2 - x;
    const right = x + w - (doorX + doorW / 2);
    return (
      <group key={`gap-ns-${atZ}`}>
        {left > 0.15 && wallSeg(x + left / 2, atZ, left, wallT, `l-${atZ}`)}
        {right > 0.15 && wallSeg(doorX + doorW / 2 + right / 2, atZ, right, wallT, `r-${atZ}`)}
        <mesh position={[doorX, wallH - 0.28, atZ]} castShadow={!dimmed}>
          <boxGeometry args={[doorW + 0.18, 0.55, wallT + 0.04]} />
          <meshStandardMaterial color="#ebe4d8" transparent={dimmed} opacity={opacity} />
        </mesh>
        {!dimmed && (
          <>
            <mesh position={[doorX, 1.1, atZ]} castShadow>
              <boxGeometry args={[doorW, 2.2, 0.07]} />
              <meshStandardMaterial color="#6e5844" roughness={0.65} metalness={0.05} />
            </mesh>
            <mesh position={[doorX + doorW * 0.32, 1.1, atZ + (atZ <= z + 0.01 ? -0.06 : 0.06)]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <meshStandardMaterial color="#c9a227" metalness={0.7} roughness={0.25} />
            </mesh>
          </>
        )}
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
        <mesh position={[atX, wallH - 0.28, doorZ]} castShadow={!dimmed}>
          <boxGeometry args={[wallT + 0.04, 0.55, doorW + 0.18]} />
          <meshStandardMaterial color="#ebe4d8" transparent={dimmed} opacity={opacity} />
        </mesh>
        {!dimmed && (
          <>
            <mesh position={[atX, 1.1, doorZ]} castShadow>
              <boxGeometry args={[0.07, 2.2, doorW]} />
              <meshStandardMaterial color="#6e5844" roughness={0.65} metalness={0.05} />
            </mesh>
            <mesh position={[atX + (atX <= x + 0.01 ? -0.06 : 0.06), 1.1, doorZ + doorW * 0.32]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <meshStandardMaterial color="#c9a227" metalness={0.7} roughness={0.25} />
            </mesh>
          </>
        )}
      </group>
    );
  };

  // window strip on wall opposite door
  const win =
    side === "S"
      ? { px: x + w / 2, pz: z + d, sx: w * 0.55, sz: 0.08 }
      : side === "N"
        ? { px: x + w / 2, pz: z, sx: w * 0.55, sz: 0.08 }
        : side === "W"
          ? { px: x + w, pz: z + d / 2, sx: 0.08, sz: d * 0.55 }
          : { px: x, pz: z + d / 2, sx: 0.08, sz: d * 0.55 };

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[x + w / 2, 0.04, z + d / 2]}
        receiveShadow={!dimmed}
        onClick={(e) => {
          e.stopPropagation();
          onPick();
        }}
      >
        <planeGeometry args={[Math.max(0.5, w - 0.2), Math.max(0.5, d - 0.2)]} />
        <meshStandardMaterial color={floorColor} roughness={0.78} transparent={dimmed} opacity={opacity} />
      </mesh>
      {!dimmed && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x + w / 2, 0.05, z + d / 2]}>
          <planeGeometry args={[Math.max(0.4, w - 0.55), Math.max(0.4, d - 0.55)]} />
          <meshStandardMaterial
            color={room.kind === "classroom" ? "#dfe8f0" : floorColor}
            roughness={0.9}
            transparent
            opacity={0.55}
          />
        </mesh>
      )}

      {side === "S" ? gappedNS(z) : wallSeg(x + w / 2, z, w, wallT, "south")}
      {side === "N" ? gappedNS(z + d) : wallSeg(x + w / 2, z + d, w, wallT, "north")}
      {side === "W" ? gappedEW(x) : wallSeg(x, z + d / 2, wallT, d, "west")}
      {side === "E" ? gappedEW(x + w) : wallSeg(x + w, z + d / 2, wallT, d, "east")}

      {!dimmed && room.kind !== "stairs" && room.kind !== "service" && (
        <mesh position={[win.px, 1.85, win.pz]}>
          <boxGeometry args={[win.sx, 1.2, win.sz]} />
          <meshStandardMaterial color="#8ec4e0" transparent opacity={0.45} metalness={0.35} roughness={0.15} />
        </mesh>
      )}

      {/* room code plaque by door */}
      {!dimmed && (
        <mesh
          position={[
            side === "E" || side === "W" ? doorX + (side === "W" ? -0.12 : 0.12) : doorX + doorW * 0.55,
            2.15,
            side === "N" || side === "S" ? doorZ + (side === "S" ? -0.12 : 0.12) : doorZ + doorW * 0.55,
          ]}
        >
          <boxGeometry args={[0.55, 0.28, 0.04]} />
          <meshStandardMaterial color="#1f4d3a" roughness={0.5} />
        </mesh>
      )}

      <RoomFurniture room={room} detailed={active && !dimmed} />
      {active && (
        <Html position={[x + w / 2, 3.05, z + d / 2]} center distanceFactor={20} style={{ pointerEvents: "none" }}>
          <div className="campus-room-label is-on">
            {room.code}
            <span>{room.nameFa}</span>
          </div>
        </Html>
      )}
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

      {corridorSlabs.map((s) => (
        <group key={`corr-top-${s.key}`}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[s.x, SLAB_T + 0.06, s.z]} receiveShadow>
            <planeGeometry args={[s.sx, s.sz]} />
            <meshStandardMaterial color="#a39a8c" roughness={0.82} />
          </mesh>
          {/* corridor center stripe */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[s.x, SLAB_T + 0.07, s.z]} receiveShadow>
            <planeGeometry args={[Math.max(0.35, s.sx * 0.18), Math.max(0.35, s.sz * 0.18)]} />
            <meshStandardMaterial color="#8a8378" roughness={0.88} />
          </mesh>
        </group>
      ))}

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
        i % 2 === 0 ? (
          <mesh key={`light-${i}`} position={[s.x, SLAB_T + 3.45, s.z]}>
            <boxGeometry args={[Math.min(1.8, s.sx * 0.55), 0.1, 0.38]} />
            <meshStandardMaterial color="#f2f5f7" emissive="#fff1c8" emissiveIntensity={1.25} />
          </mesh>
        ) : null,
      )}

      <group position={[0, SLAB_T, 0]}>
        {rooms.map((room) => (
          <RoomMesh
            key={room.id}
            room={room}
            active={room.id === targetRoomId}
            dimmed={false}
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
