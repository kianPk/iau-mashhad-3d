"use client";

import { useMemo } from "react";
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

/** Perimeter wall + grand south gate. Streets and Law sit outside. */
export function CampusEnclosure() {
  const b = useMemo(() => getCampusEnclosureBounds(), []);
  const t = 0.6;
  const gh = b.gateHalf;

  const southLeftW = b.cx - gh - b.minX;
  const southRightW = b.maxX - (b.cx + gh);

  const pillars = useMemo(() => {
    const list: [number, number][] = [];
    const step = 34;
    for (let x = b.minX + 12; x < b.maxX - 12; x += step) {
      list.push([x, b.minZ]);
      if (Math.abs(x - b.cx) > gh + 10) list.push([x, b.maxZ]);
    }
    for (let z = b.minZ + 12; z < b.maxZ - 12; z += step) {
      list.push([b.minX, z]);
      list.push([b.maxX, z]);
    }
    list.push([b.cx - gh, b.maxZ], [b.cx + gh, b.maxZ]);
    return list;
  }, [b.cx, b.maxX, b.maxZ, b.minX, b.minZ, gh]);

  return (
    <group>
      {/* North / East / West */}
      <WallSegment x={b.cx} z={b.minZ} w={b.w} d={t} />
      <Cap x={b.cx} z={b.minZ} w={b.w + 0.4} d={t + 0.28} />
      <WallSegment x={b.maxX} z={b.cz} w={t} d={b.d} />
      <Cap x={b.maxX} z={b.cz} w={t + 0.28} d={b.d + 0.4} />
      <WallSegment x={b.minX} z={b.cz} w={t} d={b.d} />
      <Cap x={b.minX} z={b.cz} w={t + 0.28} d={b.d + 0.4} />

      {/* South wall with gate gap */}
      <WallSegment x={(b.minX + b.cx - gh) / 2} z={b.maxZ} w={southLeftW} d={t} />
      <Cap x={(b.minX + b.cx - gh) / 2} z={b.maxZ} w={southLeftW + 0.3} d={t + 0.28} />
      <WallSegment x={(b.maxX + b.cx + gh) / 2} z={b.maxZ} w={southRightW} d={t} />
      <Cap x={(b.maxX + b.cx + gh) / 2} z={b.maxZ} w={southRightW + 0.3} d={t + 0.28} />

      {pillars.map(([x, z], i) => (
        <Pillar key={i} x={x} z={z} />
      ))}

      {/* Outer ring boulevard — streets stay outside the wall */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0.02, b.maxZ + 12]} receiveShadow>
        <planeGeometry args={[b.w + 40, 18]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0.02, b.minZ - 12]} receiveShadow>
        <planeGeometry args={[b.w + 40, 16]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.maxX + 12, 0.02, b.cz]} receiveShadow>
        <planeGeometry args={[16, b.d + 36]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.94} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.minX - 12, 0.02, b.cz]} receiveShadow>
        <planeGeometry args={[16, b.d + 36]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.94} />
      </mesh>
      {/* dashed center lines on south boulevard (toward Law) */}
      {Array.from({ length: 14 }).map((_, i) => (
        <mesh key={`dash-${i}`} position={[b.minX + 20 + i * ((b.w - 40) / 13), 0.04, b.maxZ + 12]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.2, 0.35]} />
          <meshStandardMaterial color="#d8d2c0" roughness={0.7} />
        </mesh>
      ))}

      {/* ——— Grand main gate ——— */}
      <group position={[b.cx, 0, b.maxZ]}>
        {/* massive side pylons */}
        <mesh position={[-gh - 1.6, 6.2, 0]} castShadow>
          <boxGeometry args={[3.6, 12.4, 3.2]} />
          <meshStandardMaterial color="#c4b49a" roughness={0.82} />
        </mesh>
        <mesh position={[gh + 1.6, 6.2, 0]} castShadow>
          <boxGeometry args={[3.6, 12.4, 3.2]} />
          <meshStandardMaterial color="#c4b49a" roughness={0.82} />
        </mesh>
        {/* pylon caps */}
        <mesh position={[-gh - 1.6, 12.7, 0]} castShadow>
          <boxGeometry args={[4.2, 0.7, 3.8]} />
          <meshStandardMaterial color="#1f4d3a" roughness={0.65} />
        </mesh>
        <mesh position={[gh + 1.6, 12.7, 0]} castShadow>
          <boxGeometry args={[4.2, 0.7, 3.8]} />
          <meshStandardMaterial color="#1f4d3a" roughness={0.65} />
        </mesh>
        {/* gold finials */}
        <mesh position={[-gh - 1.6, 13.5, 0]}>
          <cylinderGeometry args={[0.25, 0.35, 1.0, 8]} />
          <meshStandardMaterial color="#c9a227" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[gh + 1.6, 13.5, 0]}>
          <cylinderGeometry args={[0.25, 0.35, 1.0, 8]} />
          <meshStandardMaterial color="#c9a227" metalness={0.7} roughness={0.3} />
        </mesh>

        {/* high lintel / arch beam */}
        <mesh position={[0, 11.2, 0]} castShadow>
          <boxGeometry args={[gh * 2 + 8.5, 2.4, 2.8]} />
          <meshStandardMaterial color="#1f4d3a" roughness={0.68} />
        </mesh>
        {/* decorative cornice */}
        <mesh position={[0, 12.55, 0.2]} castShadow>
          <boxGeometry args={[gh * 2 + 9.2, 0.45, 3.2]} />
          <meshStandardMaterial color="#c9a227" metalness={0.45} roughness={0.4} />
        </mesh>
        {/* university name board */}
        <mesh position={[0, 11.2, 1.5]} castShadow>
          <boxGeometry args={[gh * 2 + 4, 1.5, 0.18]} />
          <meshStandardMaterial color="#f4f1ea" roughness={0.55} />
        </mesh>
        <mesh position={[0, 11.2, 1.62]}>
          <boxGeometry args={[gh * 2 + 3.4, 0.9, 0.06]} />
          <meshStandardMaterial color="#1f4d3a" roughness={0.6} />
        </mesh>

        {/* inner gate columns */}
        <mesh position={[-gh + 1.2, 4.5, 0.4]} castShadow>
          <cylinderGeometry args={[0.45, 0.55, 9, 12]} />
          <meshStandardMaterial color="#d8d0c0" roughness={0.78} />
        </mesh>
        <mesh position={[gh - 1.2, 4.5, 0.4]} castShadow>
          <cylinderGeometry args={[0.45, 0.55, 9, 12]} />
          <meshStandardMaterial color="#d8d0c0" roughness={0.78} />
        </mesh>

        {/* monumental open leaves */}
        <mesh position={[-5.6, 3.6, 1.1]} rotation={[0, 0.65, 0]} castShadow>
          <boxGeometry args={[9.5, 7.0, 0.16]} />
          <meshStandardMaterial color="#2f3842" metalness={0.55} roughness={0.32} />
        </mesh>
        <mesh position={[5.6, 3.6, 1.1]} rotation={[0, -0.65, 0]} castShadow>
          <boxGeometry args={[9.5, 7.0, 0.16]} />
          <meshStandardMaterial color="#2f3842" metalness={0.55} roughness={0.32} />
        </mesh>
        {/* gate leaf gold trim */}
        <mesh position={[-5.6, 3.6, 1.2]} rotation={[0, 0.65, 0]}>
          <boxGeometry args={[9.2, 0.12, 0.08]} />
          <meshStandardMaterial color="#c9a227" metalness={0.7} roughness={0.28} />
        </mesh>
        <mesh position={[5.6, 3.6, 1.2]} rotation={[0, -0.65, 0]}>
          <boxGeometry args={[9.2, 0.12, 0.08]} />
          <meshStandardMaterial color="#c9a227" metalness={0.7} roughness={0.28} />
        </mesh>

        {/* winged side walls framing the gate */}
        <mesh position={[-gh - 6, 2.2, 1.5]} castShadow>
          <boxGeometry args={[7, 4.4, 1.2]} />
          <meshStandardMaterial color="#b8a88c" roughness={0.88} />
        </mesh>
        <mesh position={[gh + 6, 2.2, 1.5]} castShadow>
          <boxGeometry args={[7, 4.4, 1.2]} />
          <meshStandardMaterial color="#b8a88c" roughness={0.88} />
        </mesh>

        {/* approach plaza + boulevard into campus */}
        <mesh position={[0, 0.05, 14]} receiveShadow>
          <boxGeometry args={[36, 0.12, 28]} />
          <meshStandardMaterial color="#4a5058" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.06, -14]} receiveShadow>
          <boxGeometry args={[22, 0.12, 28]} />
          <meshStandardMaterial color="#6a7078" roughness={0.9} />
        </mesh>
        {/* welcome medians */}
        <mesh position={[-8, 0.2, 18]}>
          <boxGeometry args={[1.2, 0.35, 8]} />
          <meshStandardMaterial color="#2f6b4f" roughness={0.85} />
        </mesh>
        <mesh position={[8, 0.2, 18]}>
          <boxGeometry args={[1.2, 0.35, 8]} />
          <meshStandardMaterial color="#2f6b4f" roughness={0.85} />
        </mesh>
      </group>
    </group>
  );
}
