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

function Desks({ room }: { room: Room }) {
  const desks = useMemo(() => {
    const list: [number, number][] = [];
    if (room.rect.w < 3 || room.rect.d < 3) return list;
    const cols = Math.max(2, Math.min(4, Math.floor(room.rect.w / 2.4)));
    const rows = Math.max(2, Math.min(3, Math.floor(room.rect.d / 2.6)));
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        list.push([
          room.rect.x + 1.1 + c * ((room.rect.w - 2.2) / Math.max(cols - 1, 1)),
          room.rect.z + 1.2 + r * ((room.rect.d - 2.2) / Math.max(rows - 1, 1)),
        ]);
      }
    }
    return list;
  }, [room]);

  if (room.kind !== "classroom" && room.kind !== "lab") return null;
  return (
    <group>
      {desks.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.45, 0]} castShadow>
            <boxGeometry args={[1.05, 0.08, 0.6]} />
            <meshStandardMaterial color="#d8c3a3" roughness={0.7} />
          </mesh>
          <mesh position={[0, 0.22, 0]} castShadow>
            <boxGeometry args={[0.08, 0.4, 0.08]} />
            <meshStandardMaterial color="#6b553f" />
          </mesh>
        </group>
      ))}
      <mesh position={[room.rect.x + room.rect.w / 2, 1.7, room.rect.z + 0.18]} castShadow>
        <boxGeometry args={[Math.min(room.rect.w * 0.7, 5.2), 1.25, 0.08]} />
        <meshStandardMaterial color="#1f4d3a" />
      </mesh>
    </group>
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
  const wallH = 2.85;
  const color = active
    ? "#f0d27a"
    : room.kind === "lab"
      ? "#d7ebe0"
      : room.kind === "office"
        ? "#efe6d8"
        : "#e9eef3";
  const doorW = 1.15;
  const side = doorSide(room);
  const doorX = room.door ? room.door[0] : x + w / 2;
  const doorZ = room.door ? room.door[1] : z;
  const opacity = dimmed ? 0.42 : 1;

  const wallSeg = (px: number, pz: number, sx: number, sz: number, key: string) => (
    <mesh key={key} position={[px, wallH / 2, pz]} castShadow={!dimmed} receiveShadow={!dimmed}>
      <boxGeometry args={[sx, wallH, sz]} />
      <meshStandardMaterial color="#f7f4ee" roughness={0.88} transparent={dimmed} opacity={opacity} />
    </mesh>
  );

  const gappedNS = (atZ: number) => {
    const left = doorX - doorW / 2 - x;
    const right = x + w - (doorX + doorW / 2);
    return (
      <group key={`gap-ns-${atZ}`}>
        {left > 0.15 && wallSeg(x + left / 2, atZ, left, 0.14, `l-${atZ}`)}
        {right > 0.15 && wallSeg(doorX + doorW / 2 + right / 2, atZ, right, 0.14, `r-${atZ}`)}
        <mesh position={[doorX, wallH - 0.35, atZ]} castShadow={!dimmed}>
          <boxGeometry args={[doorW + 0.1, 0.7, 0.16]} />
          <meshStandardMaterial color="#ebe4d8" transparent={dimmed} opacity={opacity} />
        </mesh>
        {!dimmed && (
          <mesh position={[doorX, 1.05, atZ]}>
            <boxGeometry args={[doorW, 2.1, 0.06]} />
            <meshStandardMaterial color="#6b553f" transparent opacity={0.35} />
          </mesh>
        )}
      </group>
    );
  };

  const gappedEW = (atX: number) => {
    const bot = doorZ - doorW / 2 - z;
    const top = z + d - (doorZ + doorW / 2);
    return (
      <group key={`gap-ew-${atX}`}>
        {bot > 0.15 && wallSeg(atX, z + bot / 2, 0.14, bot, `b-${atX}`)}
        {top > 0.15 && wallSeg(atX, doorZ + doorW / 2 + top / 2, 0.14, top, `t-${atX}`)}
        <mesh position={[atX, wallH - 0.35, doorZ]} castShadow={!dimmed}>
          <boxGeometry args={[0.16, 0.7, doorW + 0.1]} />
          <meshStandardMaterial color="#ebe4d8" transparent={dimmed} opacity={opacity} />
        </mesh>
        {!dimmed && (
          <mesh position={[atX, 1.05, doorZ]}>
            <boxGeometry args={[0.06, 2.1, doorW]} />
            <meshStandardMaterial color="#6b553f" transparent opacity={0.35} />
          </mesh>
        )}
      </group>
    );
  };

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[x + w / 2, 0.03, z + d / 2]}
        receiveShadow={!dimmed}
        onClick={(e) => {
          if (dimmed) return;
          e.stopPropagation();
          onPick();
        }}
      >
        <planeGeometry args={[Math.max(0.5, w - 0.15), Math.max(0.5, d - 0.15)]} />
        <meshStandardMaterial color={color} roughness={0.82} transparent={dimmed} opacity={opacity} />
      </mesh>

      {side === "S" ? gappedNS(z) : wallSeg(x + w / 2, z, w, 0.14, "south")}
      {side === "N" ? gappedNS(z + d) : wallSeg(x + w / 2, z + d, w, 0.14, "north")}
      {side === "W" ? gappedEW(x) : wallSeg(x, z + d / 2, 0.14, d, "west")}
      {side === "E" ? gappedEW(x + w) : wallSeg(x + w, z + d / 2, 0.14, d, "east")}

      {!dimmed && <Desks room={room} />}
      {!dimmed && (active || room.kind === "hall" || room.kind === "entrance" || room.kind === "office") && (
        <Html position={[x + w / 2, 3.1, z + d / 2]} center distanceFactor={28} style={{ pointerEvents: "none" }}>
          <div className={`campus-room-label ${active ? "is-on" : ""}`}>
            {room.code}
            <span>{room.nameFa}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

function FloorBadge({ floorIndex, active }: { floorIndex: number; active: boolean }) {
  return (
    <div className={`campus-floor-badge ${active ? "is-on" : ""}`}>
      <span className="floor-num">{FLOOR_LABEL[floorIndex] || `طبقه ${floorIndex}`}</span>
      <span className="floor-sub">{active ? "طبقه فعال" : "برای دیدن جزئیات انتخاب کنید"}</span>
    </div>
  );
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
  const { w, d } = interior.size;
  const tint = FLOOR_TINT[floorIndex] || "#b0aaa0";
  const deck = FLOOR_DECK[floorIndex] || "#e8e2d8";
  const yBase = floorIndex * FLOOR_H;
  const roomH = FLOOR_H - SLAB_T - AIR_GAP;

  // Corner pillars that visually connect the stack
  const pillars: [number, number][] = [
    [1.2, 1.2],
    [w - 1.2, 1.2],
    [1.2, d - 1.2],
    [w - 1.2, d - 1.2],
    [w / 2, 1.2],
    [w / 2, d - 1.2],
  ];

  // Inactive floors: solid cake layer + big badge (no muddy ghost rooms)
  if (!active) {
    return (
      <group position={[0, yBase, 0]}>
        {/* underside shadow lip */}
        <mesh position={[w / 2, 0.08, d / 2]}>
          <boxGeometry args={[w + 4.2, 0.16, d + 4.2]} />
          <meshStandardMaterial color="#2a2e33" roughness={1} />
        </mesh>
        {/* thick colorful structural slab */}
        <mesh position={[w / 2, SLAB_T / 2, d / 2]} castShadow receiveShadow>
          <boxGeometry args={[w + 4, SLAB_T, d + 4]} />
          <meshStandardMaterial color={tint} roughness={0.72} metalness={0.08} />
        </mesh>
        {/* top deck tint */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[w / 2, SLAB_T + 0.03, d / 2]} receiveShadow>
          <planeGeometry args={[w + 3.4, d + 3.4]} />
          <meshStandardMaterial color={deck} roughness={0.9} />
        </mesh>
        {/* tall identity fascia on all 4 sides */}
        <mesh position={[w / 2, SLAB_T + 0.85, -0.55]} castShadow>
          <boxGeometry args={[w + 4.2, 1.7, 0.7]} />
          <meshStandardMaterial color={tint} roughness={0.55} emissive={tint} emissiveIntensity={0.18} />
        </mesh>
        <mesh position={[w / 2, SLAB_T + 0.85, d + 0.55]} castShadow>
          <boxGeometry args={[w + 4.2, 1.7, 0.7]} />
          <meshStandardMaterial color={tint} roughness={0.55} emissive={tint} emissiveIntensity={0.12} />
        </mesh>
        <mesh position={[-0.55, SLAB_T + 0.85, d / 2]} castShadow>
          <boxGeometry args={[0.7, 1.7, d + 4.2]} />
          <meshStandardMaterial color={tint} roughness={0.55} emissive={tint} emissiveIntensity={0.12} />
        </mesh>
        <mesh position={[w + 0.55, SLAB_T + 0.85, d / 2]} castShadow>
          <boxGeometry args={[0.7, 1.7, d + 4.2]} />
          <meshStandardMaterial color={tint} roughness={0.55} emissive={tint} emissiveIntensity={0.12} />
        </mesh>
        {/* short perimeter wall so mass reads as a floor plate */}
        <mesh position={[w / 2, SLAB_T + 1.9, -0.35]}>
          <boxGeometry args={[w + 3.6, 0.9, 0.35]} />
          <meshStandardMaterial color="#5a5550" roughness={0.85} />
        </mesh>
        <mesh position={[w / 2, SLAB_T + 1.9, d + 0.35]}>
          <boxGeometry args={[w + 3.6, 0.9, 0.35]} />
          <meshStandardMaterial color="#5a5550" roughness={0.85} />
        </mesh>
        {/* pillars up through air gap */}
        {pillars.map(([px, pz], i) => (
          <mesh key={i} position={[px, SLAB_T + roomH / 2, pz]} castShadow>
            <boxGeometry args={[0.85, roomH, 0.85]} />
            <meshStandardMaterial color="#6e675e" roughness={0.8} />
          </mesh>
        ))}
        {/* stair core */}
        <mesh position={[w - 4, SLAB_T + roomH / 2, d * 0.28]} castShadow>
          <boxGeometry args={[3.2, roomH, 3.2]} />
          <meshStandardMaterial color="#7a7368" roughness={0.78} />
        </mesh>
        <Html position={[w / 2, SLAB_T + 2.6, -4.5]} center distanceFactor={28} style={{ pointerEvents: "none" }}>
          <FloorBadge floorIndex={floorIndex} active={false} />
        </Html>
      </group>
    );
  }

  return (
    <group position={[0, yBase, 0]}>
      <mesh position={[w / 2, 0.08, d / 2]}>
        <boxGeometry args={[w + 4.4, 0.16, d + 4.4]} />
        <meshStandardMaterial color="#2a2e33" roughness={1} />
      </mesh>
      <mesh position={[w / 2, SLAB_T / 2, d / 2]} castShadow receiveShadow>
        <boxGeometry args={[w + 4, SLAB_T, d + 4]} />
        <meshStandardMaterial color={tint} roughness={0.7} metalness={0.06} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[w / 2, SLAB_T + 0.03, d / 2]} receiveShadow>
        <planeGeometry args={[w + 3.4, d + 3.4]} />
        <meshStandardMaterial color={deck} roughness={0.9} />
      </mesh>

      {/* bright identity band */}
      <mesh position={[w / 2, SLAB_T + 1.0, -0.6]} castShadow>
        <boxGeometry args={[w + 4.4, 2.0, 0.75]} />
        <meshStandardMaterial color={tint} roughness={0.45} emissive={tint} emissiveIntensity={0.28} />
      </mesh>
      <mesh position={[w / 2, SLAB_T + 1.0, d + 0.6]} castShadow>
        <boxGeometry args={[w + 4.4, 2.0, 0.75]} />
        <meshStandardMaterial color={tint} roughness={0.5} emissive={tint} emissiveIntensity={0.18} />
      </mesh>
      <mesh position={[-0.6, SLAB_T + 1.0, d / 2]} castShadow>
        <boxGeometry args={[0.75, 2.0, d + 4.4]} />
        <meshStandardMaterial color={tint} roughness={0.5} emissive={tint} emissiveIntensity={0.18} />
      </mesh>
      <mesh position={[w + 0.6, SLAB_T + 1.0, d / 2]} castShadow>
        <boxGeometry args={[0.75, 2.0, d + 4.4]} />
        <meshStandardMaterial color={tint} roughness={0.5} emissive={tint} emissiveIntensity={0.18} />
      </mesh>

      {/* outer wall shell for active floor */}
      <mesh position={[w / 2, SLAB_T + roomH * 0.45, -0.2]}>
        <boxGeometry args={[w + 3.2, roomH * 0.7, 0.28]} />
        <meshStandardMaterial color={building.color} roughness={0.75} transparent opacity={0.35} />
      </mesh>
      <mesh position={[w / 2, SLAB_T + roomH * 0.45, d + 0.2]}>
        <boxGeometry args={[w + 3.2, roomH * 0.7, 0.28]} />
        <meshStandardMaterial color={building.color} roughness={0.75} transparent opacity={0.28} />
      </mesh>

      {corridorSlabs.map((s) => (
        <mesh key={s.key} rotation={[-Math.PI / 2, 0, 0]} position={[s.x, SLAB_T + 0.05, s.z]} receiveShadow>
          <planeGeometry args={[s.sx, s.sz]} />
          <meshStandardMaterial color="#9e958a" roughness={0.86} />
        </mesh>
      ))}

      {pillars.map(([px, pz], i) => (
        <mesh key={`p-${i}`} position={[px, SLAB_T + roomH / 2, pz]} castShadow>
          <boxGeometry args={[0.7, roomH, 0.7]} />
          <meshStandardMaterial color="#6e675e" roughness={0.8} />
        </mesh>
      ))}

      <mesh position={[w - 4, SLAB_T + roomH / 2, d * 0.28]} castShadow>
        <boxGeometry args={[3.2, roomH, 3.2]} />
        <meshStandardMaterial color="#8a8378" roughness={0.75} transparent opacity={0.55} />
      </mesh>
      {Array.from({ length: 8 }).map((_, i) => (
        <mesh key={`step-${i}`} position={[w - 4, SLAB_T + 0.25 + i * 0.85, d * 0.28 - 1.0 + i * 0.18]} castShadow>
          <boxGeometry args={[2.5, 0.2, 0.55]} />
          <meshStandardMaterial color="#a39a8c" roughness={0.8} />
        </mesh>
      ))}

      {Array.from({ length: 5 }).map((_, i) => (
        <mesh key={`light-${i}`} position={[(w * (i + 1)) / 6, SLAB_T + 3.6, d * 0.28]}>
          <boxGeometry args={[1.4, 0.1, 0.4]} />
          <meshStandardMaterial color="#f2f5f7" emissive="#fff1c8" emissiveIntensity={1.1} />
        </mesh>
      ))}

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

      <Html position={[w / 2, SLAB_T + 3.2, -5]} center distanceFactor={26} style={{ pointerEvents: "none" }}>
        <FloorBadge floorIndex={floorIndex} active />
      </Html>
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
      <pointLight position={[interior.size.w / 2, floor * FLOOR_H + 6.5, interior.size.d * 0.35]} intensity={1.35} distance={110} color="#fff2d2" />
      <pointLight position={[interior.size.w * 0.2, floor * FLOOR_H + 5, interior.size.d * 0.6]} intensity={0.65} distance={60} color="#fff2d2" />
      <pointLight position={[interior.size.w * 0.8, floor * FLOOR_H + 5.5, interior.size.d * 0.2]} intensity={0.45} distance={55} color="#e8f0ff" />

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
          dpr={[1, 1.5]}
          camera={{ position: [55, 36, 62], fov: 46, near: 0.5, far: 600 }}
          gl={{
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
          onCreated={({ gl }) => {
            gl.toneMappingExposure = 1.08;
            gl.setClearColor("#cfd8e0", 1);
          }}
        >
          <color attach="background" args={["#cfd8e0"]} />
          <fog attach="fog" args={["#cfd8e0", 120, 320]} />
          <ambientLight intensity={0.58} />
          <hemisphereLight args={["#f5f7fa", "#9aa090", 0.5]} />
          <directionalLight castShadow position={[55, 90, 40]} intensity={1.35} shadow-mapSize={[1024, 1024]} />
          <Suspense fallback={null}>
            <Environment preset="apartment" environmentIntensity={0.28} />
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
