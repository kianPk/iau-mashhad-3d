"use client";

import { Component, Suspense, useEffect, useMemo, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Html } from "@react-three/drei";
import * as THREE from "three";
import { getBuilding, getInterior } from "@/lib/campusData";
import { doorNodeForRoom, findPath, nearestEntrance } from "@/lib/campusGraph";
import { detectGfxQuality } from "@/lib/gfxQuality";
import { useCampusStore } from "@/store/campusStore";
import { CameraRig } from "./CameraRig";
import type { Building, BuildingInterior, Room, Vec2 } from "@/lib/types";

/** Vertical spacing between stacked floors (meters). */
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

const FLOOR_TINT: Record<number, string> = {
  0: "#c9a227",
  1: "#3d7ea6",
  2: "#c45c48",
};

const FLOOR_DECK: Record<number, string> = {
  0: "#ebe3d4",
  1: "#e2eaf0",
  2: "#efe0da",
};

/** Shared procedural textures — created once on client. */
let _tileTex: THREE.CanvasTexture | null = null;
let _wallTex: THREE.CanvasTexture | null = null;
let _woodTex: THREE.CanvasTexture | null = null;
let _stoneTex: THREE.CanvasTexture | null = null;

function makeNoiseCanvas(w: number, h: number, paint: (ctx: CanvasRenderingContext2D, W: number, H: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  paint(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function getTileTex() {
  if (typeof document === "undefined") return null;
  if (_tileTex) return _tileTex;
  _tileTex = makeNoiseCanvas(256, 256, (ctx, W, H) => {
    ctx.fillStyle = "#e8e0d2";
    ctx.fillRect(0, 0, W, H);
    const step = 32;
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const shade = 220 + ((x * 7 + y * 13) % 18);
        ctx.fillStyle = `rgb(${shade},${shade - 6},${shade - 14})`;
        ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        ctx.strokeStyle = "rgba(120,110,95,0.22)";
        ctx.strokeRect(x + 0.5, y + 0.5, step - 1, step - 1);
      }
    }
  });
  _tileTex.repeat.set(4, 4);
  return _tileTex;
}

function getWallTex() {
  if (typeof document === "undefined") return null;
  if (_wallTex) return _wallTex;
  _wallTex = makeNoiseCanvas(256, 256, (ctx, W, H) => {
    ctx.fillStyle = "#f3eee6";
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      const a = 0.015 + (i % 5) * 0.008;
      ctx.fillStyle = `rgba(160,145,125,${a})`;
      ctx.fillRect((i * 47) % W, (i * 29) % H, 2 + (i % 3), 1 + (i % 2));
    }
    // subtle vertical plaster stroke
    for (let x = 0; x < W; x += 48) {
      ctx.fillStyle = "rgba(200,190,175,0.12)";
      ctx.fillRect(x, 0, 2, H);
    }
  });
  _wallTex.repeat.set(2, 1.2);
  return _wallTex;
}

function getWoodTex() {
  if (typeof document === "undefined") return null;
  if (_woodTex) return _woodTex;
  _woodTex = makeNoiseCanvas(128, 128, (ctx, W, H) => {
    ctx.fillStyle = "#c4a574";
    ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y++) {
      const n = Math.sin(y * 0.35) * 8 + Math.sin(y * 0.11) * 4;
      ctx.fillStyle = `rgba(90,60,30,${0.04 + (y % 7) * 0.01})`;
      ctx.fillRect(0, y, W, 1);
      ctx.fillStyle = `rgba(255,230,190,0.05)`;
      ctx.fillRect(n + 20, y, 18, 1);
    }
  });
  return _woodTex;
}

function getStoneTex() {
  if (typeof document === "undefined") return null;
  if (_stoneTex) return _stoneTex;
  _stoneTex = makeNoiseCanvas(256, 256, (ctx, W, H) => {
    ctx.fillStyle = "#6a635a";
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = `rgba(${90 + (i % 40)},${85 + (i % 30)},${75 + (i % 25)},0.15)`;
      ctx.fillRect((i * 53) % W, (i * 37) % H, 6, 4);
    }
    for (let y = 0; y < H; y += 40) {
      for (let x = 0; x < W; x += 40) {
        ctx.strokeStyle = "rgba(40,36,30,0.25)";
        ctx.strokeRect(x + 1, y + 1, 38, 38);
      }
    }
  });
  _stoneTex.repeat.set(3, 3);
  return _stoneTex;
}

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
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, y + 0.22, z)));
      return new THREE.TubeGeometry(curve, Math.max(12, pts.length * 8), 0.18, 8, false);
    } catch {
      return null;
    }
  }, [points, y]);
  if (!geometry) return null;
  return (
    <mesh geometry={geometry} renderOrder={4}>
      <meshStandardMaterial
        color="#2f7dff"
        emissive="#1a4fb8"
        emissiveIntensity={0.85}
        roughness={0.3}
        depthWrite={false}
      />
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

function StudentDesk() {
  const wood = useMemo(() => getWoodTex(), []);
  return (
    <group>
      <mesh position={[0, 0.74, 0]} castShadow>
        <boxGeometry args={[1.05, 0.07, 0.52]} />
        <meshStandardMaterial map={wood ?? undefined} color="#d2b896" roughness={0.42} metalness={0.05} />
      </mesh>
      {[
        [-0.44, -0.18],
        [0.44, -0.18],
        [-0.44, 0.18],
        [0.44, 0.18],
      ].map(([lx, lz], i) => (
        <mesh key={i} position={[lx, 0.36, lz]} castShadow>
          <boxGeometry args={[0.055, 0.72, 0.055]} />
          <meshStandardMaterial color="#3a2e24" roughness={0.7} metalness={0.15} />
        </mesh>
      ))}
      <mesh position={[0, 0.42, -0.48]} castShadow>
        <boxGeometry args={[0.44, 0.08, 0.42]} />
        <meshStandardMaterial color="#2f5d8c" roughness={0.48} />
      </mesh>
      <mesh position={[0, 0.72, -0.66]} castShadow>
        <boxGeometry args={[0.44, 0.55, 0.08]} />
        <meshStandardMaterial color="#274e75" roughness={0.48} />
      </mesh>
      <mesh position={[0, 0.22, -0.48]} castShadow>
        <boxGeometry args={[0.06, 0.4, 0.06]} />
        <meshStandardMaterial color="#2a2e33" roughness={0.65} metalness={0.2} />
      </mesh>
    </group>
  );
}

function OfficeDesk() {
  const wood = useMemo(() => getWoodTex(), []);
  return (
    <group>
      <mesh position={[0, 0.74, 0]} castShadow>
        <boxGeometry args={[1.7, 0.08, 0.85]} />
        <meshStandardMaterial map={wood ?? undefined} color="#8b7355" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.36, 0]} castShadow>
        <boxGeometry args={[1.55, 0.68, 0.72]} />
        <meshStandardMaterial color="#6e5a45" roughness={0.62} />
      </mesh>
      <mesh position={[0, 0.98, -0.58]} castShadow>
        <boxGeometry args={[0.5, 0.55, 0.08]} />
        <meshStandardMaterial color="#1a1e24" roughness={0.28} metalness={0.35} emissive="#223044" emissiveIntensity={0.15} />
      </mesh>
      <mesh position={[0, 0.48, 0.55]} castShadow>
        <boxGeometry args={[0.48, 0.95, 0.48]} />
        <meshStandardMaterial color="#2f5d8c" roughness={0.55} />
      </mesh>
    </group>
  );
}

function RoomFurniture({ room, low }: { room: Room; low: boolean }) {
  const { x, z, w, d } = room.rect;
  const side = doorSide(room);

  if (room.kind === "classroom" || room.kind === "lab") {
    if (low) {
      // single board + a few desks — avoids hundreds of meshes on phones
      return (
        <group>
          <mesh position={[x + w / 2, 1.55, side === "S" ? z + d - 0.22 : z + 0.22]}>
            <boxGeometry args={[Math.min(w * 0.7, 5.2), 1.4, 0.1]} />
            <meshStandardMaterial color="#163d30" roughness={0.5} />
          </mesh>
          {[0.35, 0.65].map((t, i) => (
            <mesh key={i} position={[x + w * t, 0.4, z + d * 0.45]}>
              <boxGeometry args={[1.1, 0.55, 0.55]} />
              <meshStandardMaterial color="#8a7358" roughness={0.7} />
            </mesh>
          ))}
        </group>
      );
    }
    const cols = Math.max(3, Math.min(4, Math.floor((w - 1.6) / 1.35)));
    const rows = Math.max(3, Math.min(4, Math.floor((d - 2.2) / 1.45)));
    const board =
      side === "S"
        ? { px: x + w / 2, pz: z + d - 0.22, sx: Math.min(w * 0.75, 5.8), sz: 0.1, nx: 0, nz: -1 }
        : side === "N"
          ? { px: x + w / 2, pz: z + 0.22, sx: Math.min(w * 0.75, 5.8), sz: 0.1, nx: 0, nz: 1 }
          : side === "W"
            ? { px: x + w - 0.22, pz: z + d / 2, sx: 0.1, sz: Math.min(d * 0.75, 5.8), nx: -1, nz: 0 }
            : { px: x + 0.22, pz: z + d / 2, sx: 0.1, sz: Math.min(d * 0.75, 5.8), nx: 1, nz: 0 };

    const desks: { px: number; pz: number; rot: number }[] = [];
    const mX = 1.2;
    const mZ = 1.5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const px = x + mX + c * ((w - mX * 2) / Math.max(cols - 1, 1));
        const pz = z + mZ + r * ((d - mZ * 2 - 0.5) / Math.max(rows - 1, 1));
        const rot = side === "S" ? 0 : side === "N" ? Math.PI : side === "W" ? Math.PI / 2 : -Math.PI / 2;
        desks.push({ px, pz, rot });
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
        {/* whiteboard frame + surface (offset to avoid z-fight) */}
        <mesh position={[board.px, 1.55, board.pz]} castShadow>
          <boxGeometry args={[board.sx, 1.5, board.sz]} />
          <meshStandardMaterial color="#163d30" roughness={0.48} />
        </mesh>
        <mesh
          position={[board.px + board.nx * 0.04, 1.55, board.pz + board.nz * 0.04]}
          castShadow
          renderOrder={1}
        >
          <boxGeometry args={[Math.max(board.sx - 0.16, 0.06), 1.28, Math.max(board.sz * 0.35, 0.04)]} />
          <meshStandardMaterial
            color="#f7faf6"
            roughness={0.28}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
        <mesh position={[teacher.px, 0.72, teacher.pz]} castShadow>
          <boxGeometry args={[1.55, 0.72, 0.75]} />
          <meshStandardMaterial color="#7a6550" roughness={0.55} />
        </mesh>
        <mesh position={[teacher.px, 0.45, teacher.pz + (side === "S" ? 0.7 : side === "N" ? -0.7 : 0)]} castShadow>
          <boxGeometry args={[0.45, 0.9, 0.45]} />
          <meshStandardMaterial color="#3d4650" roughness={0.6} />
        </mesh>
        {/* recessed ceiling light panels */}
        {[0.28, 0.72].map((t, i) => (
          <group key={`cl-${i}`} position={[x + w * t, 3.18, z + d * 0.5]}>
            <mesh>
              <boxGeometry args={[1.5, 0.06, 0.55]} />
              <meshStandardMaterial color="#d8dde2" roughness={0.55} />
            </mesh>
            <mesh position={[0, -0.04, 0]}>
              <boxGeometry args={[1.35, 0.04, 0.4]} />
              <meshStandardMaterial color="#fff8e8" emissive="#ffe9b0" emissiveIntensity={1.55} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }

  if (room.kind === "office") {
    if (low) {
      return (
        <mesh position={[x + w * 0.45, 0.4, z + d * 0.45]}>
          <boxGeometry args={[1.2, 0.55, 0.7]} />
          <meshStandardMaterial color="#7a6550" roughness={0.6} />
        </mesh>
      );
    }
    return (
      <group>
        <group position={[x + w * 0.42, 0, z + d * 0.42]}>
          <OfficeDesk />
        </group>
        <mesh position={[x + w * 0.78, 0.95, z + d * 0.32]} castShadow>
          <boxGeometry args={[1.0, 1.9, 0.38]} />
          <meshStandardMaterial color="#6a5a48" roughness={0.68} />
        </mesh>
        <mesh position={[x + w * 0.78, 0.55, z + d * 0.7]} castShadow>
          <boxGeometry args={[0.85, 1.1, 0.45]} />
          <meshStandardMaterial color="#5a6a58" roughness={0.65} />
        </mesh>
        <mesh position={[x + w / 2, 3.15, z + d / 2]}>
          <boxGeometry args={[1.05, 0.06, 0.36]} />
          <meshStandardMaterial color="#fff8e8" emissive="#ffe9b0" emissiveIntensity={1.25} toneMapped={false} />
        </mesh>
      </group>
    );
  }

  if (room.kind === "hall" || room.kind === "entrance") {
    if (low) {
      return (
        <mesh position={[x + w / 2, 1.4, z + 0.22]}>
          <boxGeometry args={[Math.min(w * 0.6, 4.5), 1.1, 0.12]} />
          <meshStandardMaterial color="#1f2a33" roughness={0.4} />
        </mesh>
      );
    }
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
                <meshStandardMaterial color="#4a5d72" roughness={0.58} />
              </mesh>
              <mesh position={[0, 0.72, -0.22]} castShadow>
                <boxGeometry args={[0.85, 0.5, 0.1]} />
                <meshStandardMaterial color="#3d5064" roughness={0.58} />
              </mesh>
            </group>
          );
        })}
        <mesh position={[x + w / 2, 1.55, z + 0.22]} castShadow>
          <boxGeometry args={[Math.min(w * 0.65, 5), 1.2, 0.12]} />
          <meshStandardMaterial color="#1f2a33" roughness={0.4} />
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
  low,
}: {
  room: Room;
  active: boolean;
  onPick: () => void;
  low: boolean;
}) {
  const { x, z, w, d } = room.rect;
  const wallH = 2.35;
  const postH = 3.35;
  const tile = useMemo(() => (low ? null : getTileTex()), [low]);
  const wall = useMemo(() => (low ? null : getWallTex()), [low]);
  const wing = room.code.match(/^([A-E])/)?.[1] || "";
  const wingTint: Record<string, string> = {
    A: "#dce8f8",
    B: "#d8f0e4",
    C: "#f5e6d8",
    D: "#efe0f0",
    E: "#e8f0d8",
  };

  const floorColor = active
    ? "#f2d78a"
    : room.kind === "lab"
      ? "#c8e8da"
      : room.kind === "classroom"
        ? wingTint[wing] || "#e4ecf4"
        : room.kind === "office"
          ? "#ebe2d4"
          : room.kind === "hall" || room.kind === "entrance"
            ? "#ddd5c8"
            : room.kind === "stairs"
              ? "#cfc6ba"
              : room.kind === "service"
                ? "#d8e0e8"
                : "#e4ecf4";
  const wallColor =
    room.kind === "classroom" || room.kind === "lab"
      ? "#f7f1e8"
      : room.kind === "office"
        ? "#f4ede6"
        : "#f7f3ec";
  const accent =
    wing === "A"
      ? "#2f7dff"
      : wing === "B"
        ? "#2f8a5a"
        : wing === "C"
          ? "#c47a3a"
          : wing === "D"
            ? "#8a4c9c"
            : wing === "E"
              ? "#6a8a2f"
              : room.kind === "classroom" || room.kind === "lab"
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
  const wallT = 0.16;

  const wallSeg = (px: number, pz: number, sx: number, sz: number, key: string) => (
    <group key={key}>
      <mesh position={[px, wallH / 2, pz]} castShadow={!low} receiveShadow={!low}>
        <boxGeometry args={[sx, wallH, sz]} />
        <meshStandardMaterial
          map={wall ?? undefined}
          color={wallColor}
          roughness={0.82}
          polygonOffset
          polygonOffsetFactor={1}
          polygonOffsetUnits={1}
        />
      </mesh>
      {!low && (
        <>
          <mesh position={[px, 0.08, pz]}>
            <boxGeometry args={[Math.max(0.05, sx - 0.04), 0.16, Math.max(0.05, sz - 0.04)]} />
            <meshStandardMaterial color="#a89880" roughness={0.72} />
          </mesh>
          <mesh position={[px, wallH - 0.05, pz]}>
            <boxGeometry args={[Math.max(0.05, sx - 0.02), 0.1, Math.max(0.05, sz - 0.02)]} />
            <meshStandardMaterial color={accent} roughness={0.48} metalness={0.08} />
          </mesh>
        </>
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
        <mesh position={[doorX, 1.15, atZ]} castShadow>
          <boxGeometry args={[doorW, 2.3, 0.07]} />
          <meshStandardMaterial color="#6a5644" roughness={0.55} />
        </mesh>
        <mesh position={[doorX, 2.48, atZ]} castShadow>
          <boxGeometry args={[doorW + 0.18, 0.24, wallT + 0.04]} />
          <meshStandardMaterial color="#e8e0d4" roughness={0.65} />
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
          <boxGeometry args={[0.07, 2.3, doorW]} />
          <meshStandardMaterial color="#6a5644" roughness={0.55} />
        </mesh>
        <mesh position={[atX, 2.48, doorZ]} castShadow>
          <boxGeometry args={[wallT + 0.04, 0.24, doorW + 0.18]} />
          <meshStandardMaterial color="#e8e0d4" roughness={0.65} />
        </mesh>
      </group>
    );
  };

  const corners: [number, number][] = [
    [x + 0.14, z + 0.14],
    [x + w - 0.14, z + 0.14],
    [x + 0.14, z + d - 0.14],
    [x + w - 0.14, z + d - 0.14],
  ];

  return (
    <group>
      {/* single room floor finish — no second coplanar rug plane */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[x + w / 2, 0.04, z + d / 2]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onPick();
        }}
        renderOrder={1}
      >
        <planeGeometry args={[Math.max(0.5, w - 0.22), Math.max(0.5, d - 0.22)]} />
        <meshStandardMaterial
          map={tile ?? undefined}
          color={floorColor}
          roughness={0.72}
          polygonOffset
          polygonOffsetFactor={-2}
          polygonOffsetUnits={-2}
        />
      </mesh>
      {/* soft classroom zone as thin box, not a second plane */}
      {(room.kind === "classroom" || room.kind === "lab") && (
        <mesh position={[x + w / 2, 0.07, z + d / 2]} receiveShadow renderOrder={2}>
          <boxGeometry args={[Math.max(0.4, w - 1.0), 0.03, Math.max(0.4, d - 1.0)]} />
          <meshStandardMaterial
            color={active ? "#e8d090" : "#c5d4e8"}
            roughness={0.85}
            polygonOffset
            polygonOffsetFactor={-3}
            polygonOffsetUnits={-3}
          />
        </mesh>
      )}

      {side === "S" ? gappedNS(z) : wallSeg(x + w / 2, z, w, wallT, "south")}
      {side === "N" ? gappedNS(z + d) : wallSeg(x + w / 2, z + d, w, wallT, "north")}
      {side === "W" ? gappedEW(x) : wallSeg(x, z + d / 2, wallT, d, "west")}
      {side === "E" ? gappedEW(x + w) : wallSeg(x + w, z + d / 2, wallT, d, "east")}

      {!low &&
        corners.map(([cx, cz], i) => (
          <mesh key={`post-${i}`} position={[cx, postH / 2, cz]} castShadow>
            <boxGeometry args={[0.2, postH, 0.2]} />
            <meshStandardMaterial color="#d4ccc0" roughness={0.75} />
          </mesh>
        ))}

      {/* Always show classroom/lab codes so the floor plan stays readable */}
      {(room.kind === "classroom" || room.kind === "lab" || room.kind === "hall" || active) &&
        room.kind !== "stairs" &&
        room.kind !== "service" && (
          <Html
            position={[x + w / 2, 2.55, z + d / 2]}
            center
            distanceFactor={active ? 12 : low ? 22 : 18}
            style={{ pointerEvents: "none" }}
            zIndexRange={[30, 10]}
          >
            <div
              className={`campus-room-label ${active ? "is-on" : ""} ${room.kind === "classroom" || room.kind === "lab" ? "is-class" : ""}`}
              style={{ borderColor: accent }}
            >
              <strong>{room.code}</strong>
              {(active || (!low && (room.kind === "classroom" || room.kind === "lab"))) && (
                <span>{room.nameFa}</span>
              )}
            </div>
          </Html>
        )}

      {room.kind !== "stairs" && room.kind !== "service" && <RoomFurniture room={room} low={low} />}
    </group>
  );
}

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

/** Thin ghost slab for non-active floors — no walls/furniture, no view blocking. */
function GhostFloorHint({
  floorIndex,
  rooms,
  corridorSlabs,
}: {
  floorIndex: number;
  rooms: Room[];
  corridorSlabs: { x: number; z: number; sx: number; sz: number; key: string }[];
}) {
  const tint = FLOOR_TINT[floorIndex] || "#b0aaa0";
  const yBase = floorIndex * FLOOR_H;
  const label = FLOOR_LABEL[floorIndex] || `طبقه ${floorIndex}`;
  const b = clusterBounds(rooms);
  if (!b) return null;

  return (
    <group position={[0, yBase, 0]}>
      {/* single translucent plate — depthWrite off so it never occludes the active floor */}
      <mesh position={[b.cx, SLAB_T * 0.35, b.cz]} renderOrder={0}>
        <boxGeometry args={[b.w + 2, 0.25, b.d + 2]} />
        <meshStandardMaterial
          color={tint}
          transparent
          opacity={0.14}
          depthWrite={false}
          roughness={0.9}
        />
      </mesh>
      {corridorSlabs.slice(0, 6).map((s) => (
        <mesh key={s.key} position={[s.x, SLAB_T * 0.4, s.z]} renderOrder={0}>
          <boxGeometry args={[s.sx, 0.12, s.sz]} />
          <meshStandardMaterial color={tint} transparent opacity={0.1} depthWrite={false} />
        </mesh>
      ))}
      <Html position={[b.cx, SLAB_T + 0.8, b.minZ - 1]} center distanceFactor={22} style={{ pointerEvents: "none" }}>
        <div className="campus-floor-badge" style={{ opacity: 0.55, transform: "scale(0.85)" }}>
          <span className="floor-num">{label}</span>
        </div>
      </Html>
    </group>
  );
}

function FloorPlate({
  floorIndex,
  building,
  interior,
  rooms,
  corridorSlabs,
  targetRoomId,
  onPickRoom,
  low,
}: {
  floorIndex: number;
  building: Building;
  interior: BuildingInterior;
  rooms: Room[];
  corridorSlabs: { x: number; z: number; sx: number; sz: number; key: string }[];
  targetRoomId: string | null;
  onPickRoom: (room: Room) => void;
  low: boolean;
}) {
  const tint = FLOOR_TINT[floorIndex] || "#b0aaa0";
  const deck = FLOOR_DECK[floorIndex] || "#e8e2d8";
  const yBase = floorIndex * FLOOR_H;
  const roomH = FLOOR_H - SLAB_T - AIR_GAP;
  const label = FLOOR_LABEL[floorIndex] || `طبقه ${floorIndex}`;
  const stone = useMemo(() => (low ? null : getStoneTex()), [low]);
  const tile = useMemo(() => (low ? null : getTileTex()), [low]);
  const corrLite = low ? corridorSlabs.filter((_, i) => i % 2 === 0) : corridorSlabs;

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

  const badgeRoom = south[0] || west[0] || rooms[0];
  const badgeAnchor: [number, number] = badgeRoom
    ? [badgeRoom.rect.x + badgeRoom.rect.w / 2, badgeRoom.rect.z - 1.4]
    : [interior.size.w / 2, 2];

  return (
    <group position={[0, yBase, 0]}>
      {rooms.map((r) => (
        <mesh
          key={`pad-${r.id}`}
          position={[r.rect.x + r.rect.w / 2, SLAB_T / 2, r.rect.z + r.rect.d / 2]}
          castShadow={!low}
          receiveShadow={!low}
        >
          <boxGeometry args={[r.rect.w + 0.4, SLAB_T, r.rect.d + 0.4]} />
          <meshStandardMaterial color={tint} roughness={0.55} metalness={0.06} />
        </mesh>
      ))}
      {corrLite.map((s) => (
        <mesh key={s.key} position={[s.x, SLAB_T / 2, s.z]} castShadow={!low} receiveShadow={!low}>
          <boxGeometry args={[s.sx + 0.55, SLAB_T * 0.92, s.sz + 0.55]} />
          <meshStandardMaterial color={tint} roughness={0.62} />
        </mesh>
      ))}

      {!low &&
        rooms.map((r) => (
          <mesh
            key={`deck-a-${r.id}`}
            position={[r.rect.x + r.rect.w / 2, SLAB_T + 0.02, r.rect.z + r.rect.d / 2]}
            receiveShadow
          >
            <boxGeometry args={[r.rect.w + 0.08, 0.04, r.rect.d + 0.08]} />
            <meshStandardMaterial map={tile ?? undefined} color={deck} roughness={0.8} />
          </mesh>
        ))}

      {corrLite.map((s) => {
        const alongX = s.sx >= s.sz;
        return (
          <group key={`corr-top-${s.key}`}>
            <mesh position={[s.x, SLAB_T + 0.03, s.z]} receiveShadow={!low}>
              <boxGeometry args={[s.sx + 0.15, 0.05, s.sz + 0.15]} />
              <meshStandardMaterial map={stone ?? undefined} color="#6e675e" roughness={0.88} />
            </mesh>
            {!low && (
              <mesh position={[s.x, SLAB_T + 0.07, s.z]} receiveShadow>
                <boxGeometry args={[alongX ? s.sx * 0.88 : 0.2, 0.03, alongX ? 0.2 : s.sz * 0.88]} />
                <meshStandardMaterial color="#c9a227" roughness={0.42} emissive="#c9a227" emissiveIntensity={0.25} />
              </mesh>
            )}
          </group>
        );
      })}

      {!low &&
        wings.slice(0, 4).map((b, i) => (
          <mesh key={`fascia-${i}`} position={[b.cx, SLAB_T + 0.7, b.minZ - 0.3]} castShadow>
            <boxGeometry args={[Math.min(b.w + 1, 16), 1.2, 0.35]} />
            <meshStandardMaterial color={tint} roughness={0.38} emissive={tint} emissiveIntensity={0.18} metalness={0.08} />
          </mesh>
        ))}

      <mesh position={[stairsPos[0], SLAB_T + roomH / 2, stairsPos[1]]} castShadow={!low}>
        <boxGeometry args={[2.8, roomH, 2.8]} />
        <meshStandardMaterial color="#8a8378" roughness={0.68} transparent opacity={0.4} depthWrite={false} />
      </mesh>
      {Array.from({ length: low ? 4 : 8 }).map((_, i) => (
        <mesh
          key={`step-${i}`}
          position={[stairsPos[0], SLAB_T + 0.2 + i * (low ? 1.2 : 0.7), stairsPos[1] - 1.0 + i * 0.15]}
          castShadow={!low}
        >
          <boxGeometry args={[2.3, 0.14, 0.48]} />
          <meshStandardMaterial color="#a39a8c" roughness={0.72} />
        </mesh>
      ))}

      {!low &&
        corridorSlabs.map((s, i) => (
          <group key={`light-${i}`} position={[s.x, SLAB_T + 3.55, s.z]}>
            <mesh>
              <boxGeometry args={[Math.min(2.2, Math.max(s.sx, s.sz) * 0.38), 0.08, 0.48]} />
              <meshStandardMaterial color="#cfd4d8" roughness={0.5} />
            </mesh>
            <mesh position={[0, -0.05, 0]}>
              <boxGeometry args={[Math.min(2.0, Math.max(s.sx, s.sz) * 0.32), 0.04, 0.36]} />
              <meshStandardMaterial color="#fff6e0" emissive="#fff1c8" emissiveIntensity={1.55} toneMapped={false} />
            </mesh>
          </group>
        ))}

      <group position={[0, SLAB_T + 0.05, 0]}>
        {rooms.map((room) => (
          <RoomMesh
            key={room.id}
            room={room}
            active={room.id === targetRoomId}
            onPick={() => onPickRoom(room)}
            low={low}
          />
        ))}
      </group>

      <group position={[badgeAnchor[0], SLAB_T + 1.15, badgeAnchor[1]]}>
        <mesh castShadow={!low}>
          <boxGeometry args={[10, 1.45, 0.3]} />
          <meshStandardMaterial color="#1f4d3a" roughness={0.38} emissive="#1f4d3a" emissiveIntensity={0.28} />
        </mesh>
        <Html position={[0, 0, 0.2]} center distanceFactor={16} style={{ pointerEvents: "none" }} zIndexRange={[20, 0]}>
          <div className="campus-floor-badge is-on">
            <span className="floor-num">{label}</span>
          </div>
        </Html>
      </group>

      <mesh position={[interior.size.w / 2, SLAB_T + roomH * 0.35, -0.9]}>
        <boxGeometry args={[8, roomH * 0.45, 0.18]} />
        <meshStandardMaterial color={building.color} roughness={0.7} transparent opacity={0.22} depthWrite={false} />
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
  const low = useMemo(() => detectGfxQuality() === "low", []);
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
        // frame the selected floor only — not the whole stack
        focusWorld([interior.size.w / 2, y, interior.size.d * 0.4]);
        return;
      }
      const room = interior.rooms.find((r) => r.id === targetRoomId);
      if (room) {
        if (room.floor !== floor) setFloor(room.floor);
        // Focus the path start (entrance/stairs) — never jump camera into the classroom
        const door = doorNodeForRoom(interior, targetRoomId);
        const start =
          room.floor === 0
            ? nearestEntrance(interior, 0)
            : interior.nodes.find((n) => n.floor === room.floor && n.kind === "stairs") ||
              nearestEntrance(interior, room.floor);
        if (start) {
          focusWorld([start.position[0], room.floor * FLOOR_H + SLAB_T + 2, start.position[1]]);
        } else {
          focusWorld([interior.size.w / 2, y, interior.size.d * 0.4]);
        }
        if (pathPoints.length === 0 && room.floor === floor && door && start && door.floor === floor) {
          const path = findPath(interior, floor, start.id, door.id);
          if (path.length >= 2) setTargetRoom(targetRoomId, path);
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
      <pointLight
        position={[interior.size.w / 2, floor * FLOOR_H + 7.2, interior.size.d * 0.35]}
        intensity={low ? 2.2 : 1.85}
        distance={140}
        color="#fff2d2"
        castShadow={!low}
        shadow-mapSize={low ? [512, 512] : [1024, 1024]}
        shadow-bias={-0.0002}
      />
      {!low && (
        <>
          <pointLight position={[interior.size.w * 0.18, floor * FLOOR_H + 5.4, interior.size.d * 0.55]} intensity={0.95} distance={80} color="#fff2d2" />
          <pointLight position={[interior.size.w * 0.82, floor * FLOOR_H + 5.6, interior.size.d * 0.22]} intensity={0.8} distance={75} color="#e8f0ff" />
          <pointLight position={[interior.size.w * 0.5, floor * FLOOR_H + 5.2, interior.size.d * 0.72]} intensity={0.65} distance={60} color="#ffe8c8" />
        </>
      )}

      {Array.from({ length: floorCount }, (_, f) => {
        const rooms = interior.rooms.filter((r) => r.floor === f);
        if (f === floor) {
          return (
            <FloorPlate
              key={`active-${f}`}
              floorIndex={f}
              building={building}
              interior={interior}
              rooms={rooms}
              corridorSlabs={slabsByFloor[f] || []}
              targetRoomId={targetRoomId}
              onPickRoom={pickRoom}
              low={low}
            />
          );
        }
        if (f > floor || low) return null;
        return (
          <GhostFloorHint
            key={`ghost-${f}`}
            floorIndex={f}
            rooms={rooms}
            corridorSlabs={slabsByFloor[f] || []}
          />
        );
      })}

      <PathLine points={pathPoints} y={floor * FLOOR_H + SLAB_T} />
    </group>
  );
}

export function InteriorScene() {
  const low = useMemo(() => detectGfxQuality() === "low", []);

  return (
    <div className="campus-canvas">
      <InteriorErrorBoundary>
        <Canvas
          shadows={!low}
          dpr={low ? 1 : [1, 1.5]}
          camera={{ position: [48, 28, 52], fov: 44, near: 0.4, far: 500 }}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
          gl={{
            antialias: !low,
            alpha: false,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            stencil: false,
          }}
          onCreated={({ gl }) => {
            gl.toneMappingExposure = low ? 1.35 : 1.2;
            gl.shadowMap.enabled = !low;
            if (!low) gl.shadowMap.type = THREE.PCFSoftShadowMap;
            gl.setClearColor("#b8c4d0", 1);
            gl.domElement.style.display = "block";
            gl.domElement.style.width = "100%";
            gl.domElement.style.height = "100%";
          }}
        >
          <color attach="background" args={["#b8c4d0"]} />
          {!low && <fog attach="fog" args={["#b8c4d0", 120, 340]} />}
          <ambientLight intensity={low ? 0.72 : 0.42} />
          <hemisphereLight args={["#f7f9fc", "#8a9078", low ? 0.85 : 0.62]} />
          <directionalLight
            castShadow={!low}
            position={[50, 85, 35]}
            intensity={low ? 1.15 : 1.7}
            shadow-mapSize={low ? [512, 512] : [1024, 1024]}
            shadow-bias={-0.00012}
            shadow-normalBias={0.035}
            shadow-camera-near={2}
            shadow-camera-far={220}
            shadow-camera-left={-80}
            shadow-camera-right={80}
            shadow-camera-top={80}
            shadow-camera-bottom={-80}
          />
          {!low && <directionalLight position={[-35, 45, -25]} intensity={0.42} color="#d0e0f5" />}
          {!low && (
            <Suspense fallback={null}>
              <Environment preset="apartment" environmentIntensity={0.48} />
            </Suspense>
          )}
          <CameraRig interior />
          <Suspense fallback={null}>
            <InteriorBuilding />
          </Suspense>
        </Canvas>
      </InteriorErrorBoundary>
    </div>
  );
}
