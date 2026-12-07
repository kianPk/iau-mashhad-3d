"use client";

import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { buildings } from "@/lib/campusData";
import type { Vec2 } from "@/lib/types";

/** Faculties inside the main wall — Law is across the street, outside. */
const INSIDE_IDS = new Set([
  "engineering",
  "humanities",
  "sports",
  "mosque",
  "cafeteria",
  "physical-edu",
]);

/** Campus grounds inside the perimeter wall (excludes Law / street side). */
export function getCampusEnclosureBounds() {
  const core = buildings.filter((b) => INSIDE_IDS.has(b.id));
  const pts: Vec2[] = core.flatMap((b) => b.footprint);
  // football pitch east of engineering
  pts.push([86, 80], [140, 80], [86, 160], [140, 160]);
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  // asymmetric pad: leave a clear boulevard south toward Law
  const minX = Math.min(...xs) - 28;
  const maxX = Math.max(...xs) + 30;
  const minZ = Math.min(...zs) - 26;
  const maxZ = Math.max(...zs) + 8;
  return {
    minX,
    maxX,
    minZ,
    maxZ,
    cx: (minX + maxX) / 2,
    cz: (minZ + maxZ) / 2,
    w: maxX - minX,
    d: maxZ - minZ,
    /** South gate opening half-width */
    gateHalf: 14,
    /** West gate (from cafeteria parking) center Z + half-width */
    westGateZ: 40,
    westGateHalf: 8,
  };
}

function WallSegment({
  x,
  z,
  w,
  d,
  h = 3.6,
}: {
  x: number;
  z: number;
  w: number;
  d: number;
  h?: number;
}) {
  return (
    <mesh position={[x, h / 2, z]} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
      <meshStandardMaterial color="#c9bba3" roughness={0.9} />
    </mesh>
  );
}

function Pillar({ x, z, h = 4.4 }: { x: number; z: number; h?: number }) {
  return (
    <mesh position={[x, h / 2, z]} castShadow>
      <boxGeometry args={[0.75, h, 0.75]} />
      <meshStandardMaterial color="#b8a88c" roughness={0.86} />
    </mesh>
  );
}

function Cap({ x, z, w, d }: { x: number; z: number; w: number; d: number }) {
  return (
    <mesh position={[x, 3.75, z]}>
      <boxGeometry args={[w, 0.3, d]} />
      <meshStandardMaterial color="#9a8b74" roughness={0.88} />
    </mesh>
  );
}

function makeGateNameTexture() {
  const W = 1024;
  const H = 220;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#1f4d3a";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#c9a227";
  ctx.fillRect(0, 0, W, 10);
  ctx.fillRect(0, H - 10, W, 10);
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f7f3ea";
  ctx.font = "bold 52px Tahoma, 'Segoe UI', sans-serif";
  ctx.fillText("دانشگاه آزاد اسلامی واحد مشهد", W / 2, H * 0.42);
  ctx.font = "28px Tahoma, 'Segoe UI', sans-serif";
  ctx.fillStyle = "#c9a227";
  ctx.fillText("پردیس قاسم‌آباد · ورودی اصلی", W / 2, H * 0.72);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/** Perimeter wall + grand south gate. Streets and Law sit outside. */
export function CampusEnclosure() {
  const b = useMemo(() => getCampusEnclosureBounds(), []);
  const t = 0.6;
  const gh = b.gateHalf;
  const wgh = b.westGateHalf;
  const wgz = b.westGateZ;
  const [nameTex, setNameTex] = useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    const tex = makeGateNameTexture();
    setNameTex(tex);
    return () => tex.dispose();
  }, []);

  const southLeftW = b.cx - gh - b.minX;
  const southRightW = b.maxX - (b.cx + gh);
  const westNorthH = wgz - wgh - b.minZ;
  const westSouthH = b.maxZ - (wgz + wgh);

  const pillars = useMemo(() => {
    const list: [number, number][] = [];
    const step = 34;
    for (let x = b.minX + 12; x < b.maxX - 12; x += step) {
      list.push([x, b.minZ]);
      if (Math.abs(x - b.cx) > gh + 10) list.push([x, b.maxZ]);
    }
    for (let z = b.minZ + 12; z < b.maxZ - 12; z += step) {
      if (Math.abs(z - wgz) > wgh + 8) list.push([b.minX, z]);
      list.push([b.maxX, z]);
    }
    list.push([b.cx - gh, b.maxZ], [b.cx + gh, b.maxZ]);
    list.push([b.minX, wgz - wgh], [b.minX, wgz + wgh]);
    return list;
  }, [b.cx, b.maxX, b.maxZ, b.minX, b.minZ, gh, wgh, wgz]);

  return (
    <group>
      <WallSegment x={b.cx} z={b.minZ} w={b.w} d={t} />
      <Cap x={b.cx} z={b.minZ} w={b.w + 0.4} d={t + 0.28} />
      <WallSegment x={b.maxX} z={b.cz} w={t} d={b.d} />
      <Cap x={b.maxX} z={b.cz} w={t + 0.28} d={b.d + 0.4} />

      {/* West wall with cafeteria parking gate opening */}
      <WallSegment x={b.minX} z={(b.minZ + wgz - wgh) / 2} w={t} d={westNorthH} />
      <Cap x={b.minX} z={(b.minZ + wgz - wgh) / 2} w={t + 0.28} d={westNorthH + 0.3} />
      <WallSegment x={b.minX} z={(b.maxZ + wgz + wgh) / 2} w={t} d={westSouthH} />
      <Cap x={b.minX} z={(b.maxZ + wgz + wgh) / 2} w={t + 0.28} d={westSouthH + 0.3} />

      <WallSegment x={(b.minX + b.cx - gh) / 2} z={b.maxZ} w={southLeftW} d={t} />
      <Cap x={(b.minX + b.cx - gh) / 2} z={b.maxZ} w={southLeftW + 0.3} d={t + 0.28} />
      <WallSegment x={(b.maxX + b.cx + gh) / 2} z={b.maxZ} w={southRightW} d={t} />
      <Cap x={(b.maxX + b.cx + gh) / 2} z={b.maxZ} w={southRightW + 0.3} d={t + 0.28} />

      {pillars.map(([x, z], i) => (
        <Pillar key={i} x={x} z={z} />
      ))}

      {/* West / cafeteria parking gate */}
      <group position={[b.minX, 0, wgz]}>
        <mesh position={[0, 3.4, -wgh - 0.6]} castShadow>
          <boxGeometry args={[1.8, 6.8, 1.8]} />
          <meshStandardMaterial color="#c4b49a" roughness={0.85} />
        </mesh>
        <mesh position={[0, 3.4, wgh + 0.6]} castShadow>
          <boxGeometry args={[1.8, 6.8, 1.8]} />
          <meshStandardMaterial color="#c4b49a" roughness={0.85} />
        </mesh>
        <mesh position={[0, 6.8, 0]} castShadow>
          <boxGeometry args={[1.6, 1.2, wgh * 2 + 3]} />
          <meshStandardMaterial color="#2f6b4f" roughness={0.7} />
        </mesh>
        <mesh position={[0.85, 6.8, 0]}>
          <boxGeometry args={[0.1, 0.65, wgh * 2]} />
          <meshStandardMaterial color="#f2efe6" roughness={0.55} />
        </mesh>
        <mesh position={[0.35, 2.4, -3.6]} rotation={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[0.12, 4.6, 6]} />
          <meshStandardMaterial color="#1a1e24" metalness={0.65} roughness={0.28} />
        </mesh>
        <mesh position={[0.35, 2.4, 3.6]} rotation={[0, -0.55, 0]} castShadow>
          <boxGeometry args={[0.12, 4.6, 6]} />
          <meshStandardMaterial color="#1a1e24" metalness={0.65} roughness={0.28} />
        </mesh>
        <mesh position={[10, 0.05, 0]} receiveShadow>
          <boxGeometry args={[22, 0.12, 12]} />
          <meshStandardMaterial color="#4a5058" roughness={0.92} />
        </mesh>
        <mesh position={[-8, 0.05, 0]} receiveShadow>
          <boxGeometry args={[16, 0.12, 12]} />
          <meshStandardMaterial color="#4a5058" roughness={0.92} />
        </mesh>
      </group>

      {/* Perimeter arterials (Google Maps): Shahed N, Emamiyeh E, Yousefi S, Adib W */}
      {/* Shahed Blvd — north */}
      <mesh position={[b.cx, -0.12, b.minZ - 18]} receiveShadow>
        <boxGeometry args={[b.w + 120, 0.2, 18]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.94} />
      </mesh>
      <mesh position={[b.cx, 0.02, b.minZ - 18]} receiveShadow>
        <boxGeometry args={[b.w + 80, 0.08, 2.2]} />
        <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
      </mesh>
      {/* Emamiyeh Blvd — east */}
      <mesh position={[b.maxX + 22, -0.12, b.cz]} receiveShadow>
        <boxGeometry args={[18, 0.2, b.d + 80]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.94} />
      </mesh>
      <mesh position={[b.maxX + 22, 0.02, b.cz]} receiveShadow>
        <boxGeometry args={[2.4, 0.08, b.d + 40]} />
        <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
      </mesh>
      {/* Adib Blvd — west of the parking apron (not glued to the wall) */}
      <mesh position={[-196, -0.12, b.cz + 20]} receiveShadow>
        <boxGeometry args={[18, 0.2, b.d + 100]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.94} />
      </mesh>
      <mesh position={[-196, 0.02, b.cz + 20]} receiveShadow>
        <boxGeometry args={[2.4, 0.08, b.d + 60]} />
        <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
      </mesh>
      {/* Ostad Yousefi Blvd — south of main gate (street, NOT parking) */}
      <mesh position={[b.cx, -0.1, b.maxZ + 16]} receiveShadow>
        <boxGeometry args={[b.w + 140, 0.22, 22]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.94} />
      </mesh>
      <mesh position={[b.cx, 0.04, b.maxZ + 16]} receiveShadow>
        <boxGeometry args={[b.w + 100, 0.1, 2.6]} />
        <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
      </mesh>
      {/* short apron from gate curb onto Yousefi only */}
      <mesh position={[b.cx, 0.05, b.maxZ + 6]} receiveShadow>
        <boxGeometry args={[gh * 2 + 8, 0.12, 10]} />
        <meshStandardMaterial color="#4a5058" roughness={0.92} />
      </mesh>
      {(
        [
          [-196, b.minZ - 18],
          [b.maxX + 22, b.minZ - 18],
          [b.maxX + 22, b.maxZ + 16],
          [-196, b.maxZ + 16],
        ] as const
      ).map(([x, z], i) => (
        <mesh key={`corner-${i}`} position={[x, -0.08, z]} receiveShadow>
          <cylinderGeometry args={[16, 16, 0.18, 24]} />
          <meshStandardMaterial color="#3a3f46" roughness={0.94} />
        </mesh>
      ))}

      {/* ——— Main gate — sculptural cream IAU Mashhad style (asymmetric fins + ribbon) ——— */}
      <group position={[b.cx, 0, b.maxZ]}>
        {/* LEFT: vertical blade fins (taller toward gate) */}
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh
            key={`lfin-${i}`}
            position={[-gh - 1.2 - i * 1.15, 4.2 + i * 0.55, 0.4 + i * 0.15]}
            rotation={[0, 0.08 * i, 0]}
            castShadow
          >
            <boxGeometry args={[0.85, 8.2 + i * 1.35, 2.4 + i * 0.25]} />
            <meshStandardMaterial color="#e4d8c6" roughness={0.78} />
          </mesh>
        ))}
        {/* LEFT solid pier */}
        <mesh position={[-gh - 0.4, 6.5, 0]} castShadow>
          <boxGeometry args={[3.2, 13, 3.4]} />
          <meshStandardMaterial color="#ebe3d4" roughness={0.76} />
        </mesh>

        {/* RIGHT: massive pier + logo face */}
        <mesh position={[gh + 2.8, 7.2, 0]} castShadow>
          <boxGeometry args={[6.5, 14.4, 4.2]} />
          <meshStandardMaterial color="#ebe3d4" roughness={0.76} />
        </mesh>
        {/* crest / logo medallion */}
        <mesh position={[gh + 2.8, 9.2, 2.2]} castShadow>
          <cylinderGeometry args={[1.35, 1.35, 0.18, 24]} />
          <meshStandardMaterial color="#1f4d3a" roughness={0.45} />
        </mesh>
        <mesh position={[gh + 2.8, 9.2, 2.32]}>
          <cylinderGeometry args={[0.85, 0.85, 0.1, 20]} />
          <meshStandardMaterial color="#c9a227" metalness={0.55} roughness={0.35} />
        </mesh>

        {/* sweeping ribbon canopy (right → over arch) */}
        <mesh position={[gh * 0.35, 11.6, 0.6]} rotation={[0, 0, -0.18]} castShadow>
          <boxGeometry args={[gh * 2.2 + 8, 1.8, 4.8]} />
          <meshStandardMaterial color="#f0e8da" roughness={0.72} />
        </mesh>
        <mesh position={[gh * 0.55, 12.7, 0.8]} rotation={[0, 0, -0.12]} castShadow>
          <boxGeometry args={[gh * 1.6 + 4, 0.9, 3.6]} />
          <meshStandardMaterial color="#e8dfd0" roughness={0.74} />
        </mesh>

        {/* arched opening lintel */}
        <mesh position={[0, 9.8, 0]} castShadow>
          <boxGeometry args={[gh * 2 + 2.5, 2.2, 3.2]} />
          <meshStandardMaterial color="#e6dccb" roughness={0.74} />
        </mesh>

        {/* name board on ribbon */}
        <mesh position={[0, 11.2, 2.4]} castShadow>
          <boxGeometry args={[gh * 2 + 4, 1.55, 0.22]} />
          <meshStandardMaterial
            map={nameTex ?? undefined}
            color={nameTex ? "#ffffff" : "#1f4d3a"}
            roughness={0.42}
          />
        </mesh>

        {/* black metal vehicle leaves (partly open) */}
        <mesh position={[-4.8, 4.0, 1.1]} rotation={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[9.2, 7.6, 0.16]} />
          <meshStandardMaterial color="#1a1e24" metalness={0.7} roughness={0.25} />
        </mesh>
        <mesh position={[4.8, 4.0, 1.1]} rotation={[0, -0.55, 0]} castShadow>
          <boxGeometry args={[9.2, 7.6, 0.16]} />
          <meshStandardMaterial color="#1a1e24" metalness={0.7} roughness={0.25} />
        </mesh>
        {[-2.5, -0.8, 0.8, 2.5].map((ox, i) => (
          <group key={`gbar-${i}`}>
            <mesh position={[-4.8 + ox * 0.12, 4.0, 1.2]} rotation={[0, 0.55, 0]}>
              <boxGeometry args={[0.1, 7.0, 0.06]} />
              <meshStandardMaterial color="#c9a227" metalness={0.65} roughness={0.3} />
            </mesh>
            <mesh position={[4.8 - ox * 0.12, 4.0, 1.2]} rotation={[0, -0.55, 0]}>
              <boxGeometry args={[0.1, 7.0, 0.06]} />
              <meshStandardMaterial color="#c9a227" metalness={0.65} roughness={0.3} />
            </mesh>
          </group>
        ))}

        {/* pedestrian passage left of arch */}
        <mesh position={[-gh + 1.0, 2.3, 1.6]} castShadow>
          <boxGeometry args={[2.6, 4.4, 0.14]} />
          <meshStandardMaterial color="#3a424c" metalness={0.55} roughness={0.32} />
        </mesh>

        {/* low wing walls */}
        <mesh position={[-gh - 9, 1.9, 1.2]} castShadow>
          <boxGeometry args={[10, 3.8, 1.4]} />
          <meshStandardMaterial color="#d8d0c0" roughness={0.86} />
        </mesh>
        <mesh position={[gh + 8.5, 1.9, 1.2]} castShadow>
          <boxGeometry args={[8, 3.8, 1.4]} />
          <meshStandardMaterial color="#d8d0c0" roughness={0.86} />
        </mesh>

        {/* security booth */}
        <mesh position={[-gh - 6.2, 1.4, 5.2]} castShadow>
          <boxGeometry args={[3.4, 2.8, 3.2]} />
          <meshStandardMaterial color="#e4ddd0" roughness={0.78} />
        </mesh>
        <mesh position={[-gh - 6.2, 1.55, 6.85]}>
          <boxGeometry args={[2.6, 1.25, 0.08]} />
          <meshStandardMaterial color="#7eb8d8" transparent opacity={0.55} metalness={0.3} roughness={0.15} />
        </mesh>

        {/* approach plaza + zebra */}
        <mesh position={[0, 0.05, 18]} receiveShadow>
          <boxGeometry args={[44, 0.12, 36]} />
          <meshStandardMaterial color="#4a5058" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.06, -16]} receiveShadow>
          <boxGeometry args={[26, 0.12, 30]} />
          <meshStandardMaterial color="#6a7078" roughness={0.9} />
        </mesh>
        {Array.from({ length: 9 }).map((_, i) => (
          <mesh key={`zebra-${i}`} position={[-8 + i * 2, 0.08, 9]}>
            <boxGeometry args={[1.15, 0.03, 5]} />
            <meshStandardMaterial color="#f0ebe0" roughness={0.7} />
          </mesh>
        ))}
        {[-11, -7, 7, 11].map((ox, i) => (
          <mesh key={`bol-${i}`} position={[ox, 0.45, 5.5]} castShadow>
            <cylinderGeometry args={[0.13, 0.15, 0.9, 8]} />
            <meshStandardMaterial color="#c9a227" metalness={0.55} roughness={0.35} />
          </mesh>
        ))}
        <mesh position={[-10, 0.22, 22]}>
          <boxGeometry args={[1.5, 0.4, 12]} />
          <meshStandardMaterial color="#2f6b4f" roughness={0.85} />
        </mesh>
        <mesh position={[10, 0.22, 22]}>
          <boxGeometry args={[1.5, 0.4, 12]} />
          <meshStandardMaterial color="#2f6b4f" roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
}
