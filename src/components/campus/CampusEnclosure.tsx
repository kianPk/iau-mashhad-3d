"use client";

import { useMemo } from "react";
import { buildings } from "@/lib/campusData";
import type { Vec2 } from "@/lib/types";

/** Campus grounds that sit inside the perimeter wall (faculties + sports). */
export function getCampusEnclosureBounds(pad = 32) {
  const core = buildings.filter((b) => (b.priority ?? 0) >= 55);
  const pts: Vec2[] = core.flatMap((b) => b.footprint);
  // include football pitch area east of engineering
  pts.push([86, 80], [140, 80], [86, 160], [140, 160]);
  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const minX = Math.min(...xs) - pad;
  const maxX = Math.max(...xs) + pad;
  const minZ = Math.min(...zs) - pad;
  const maxZ = Math.max(...zs) + pad;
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
    gateHalf: 9,
  };
}

function WallSegment({
  x,
  z,
  w,
  d,
  h = 3.4,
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

function Pillar({ x, z, h = 4.2 }: { x: number; z: number; h?: number }) {
  return (
    <mesh position={[x, h / 2, z]} castShadow>
      <boxGeometry args={[0.7, h, 0.7]} />
      <meshStandardMaterial color="#b8a88c" roughness={0.86} />
    </mesh>
  );
}

function Cap({ x, z, w, d }: { x: number; z: number; w: number; d: number }) {
  return (
    <mesh position={[x, 3.55, z]}>
      <boxGeometry args={[w, 0.28, d]} />
      <meshStandardMaterial color="#9a8b74" roughness={0.88} />
    </mesh>
  );
}

/** Single main south gate + continuous perimeter wall around campus grounds. */
export function CampusEnclosure() {
  const b = useMemo(() => getCampusEnclosureBounds(32), []);
  const t = 0.55; // wall thickness
  const gh = b.gateHalf;

  const southLeftW = b.cx - gh - b.minX;
  const southRightW = b.maxX - (b.cx + gh);
  const eastL = b.d;
  const westL = b.d;
  const northL = b.w;

  const pillars = useMemo(() => {
    const list: [number, number][] = [];
    const step = 22;
    for (let x = b.minX + 8; x < b.maxX - 8; x += step) {
      list.push([x, b.minZ]);
      if (Math.abs(x - b.cx) > gh + 6) list.push([x, b.maxZ]);
    }
    for (let z = b.minZ + 8; z < b.maxZ - 8; z += step) {
      list.push([b.minX, z]);
      list.push([b.maxX, z]);
    }
    // gate pillars
    list.push([b.cx - gh, b.maxZ], [b.cx + gh, b.maxZ]);
    return list;
  }, [b.cx, b.maxX, b.maxZ, b.minX, b.minZ, gh]);

  return (
    <group>
      {/* North wall */}
      <WallSegment x={b.cx} z={b.minZ} w={northL} d={t} />
      <Cap x={b.cx} z={b.minZ} w={northL + 0.4} d={t + 0.25} />

      {/* East / West */}
      <WallSegment x={b.maxX} z={b.cz} w={t} d={eastL} />
      <Cap x={b.maxX} z={b.cz} w={t + 0.25} d={eastL + 0.4} />
      <WallSegment x={b.minX} z={b.cz} w={t} d={westL} />
      <Cap x={b.minX} z={b.cz} w={t + 0.25} d={westL + 0.4} />

      {/* South wall with gate gap */}
      <WallSegment x={(b.minX + b.cx - gh) / 2} z={b.maxZ} w={southLeftW} d={t} />
      <Cap x={(b.minX + b.cx - gh) / 2} z={b.maxZ} w={southLeftW + 0.3} d={t + 0.25} />
      <WallSegment x={(b.maxX + b.cx + gh) / 2} z={b.maxZ} w={southRightW} d={t} />
      <Cap x={(b.maxX + b.cx + gh) / 2} z={b.maxZ} w={southRightW + 0.3} d={t + 0.25} />

      {pillars.map(([x, z], i) => (
        <Pillar key={i} x={x} z={z} />
      ))}

      {/* Main university gate (only campus entrance) */}
      <group position={[b.cx, 0, b.maxZ]}>
        <mesh position={[-gh - 0.2, 4.2, 0]} castShadow>
          <boxGeometry args={[2.2, 8.4, 2.0]} />
          <meshStandardMaterial color="#c4b49a" roughness={0.84} />
        </mesh>
        <mesh position={[gh + 0.2, 4.2, 0]} castShadow>
          <boxGeometry args={[2.2, 8.4, 2.0]} />
          <meshStandardMaterial color="#c4b49a" roughness={0.84} />
        </mesh>
        <mesh position={[0, 8.0, 0]} castShadow>
          <boxGeometry args={[gh * 2 + 4.5, 1.6, 1.8]} />
          <meshStandardMaterial color="#1f4d3a" roughness={0.7} />
        </mesh>
        <mesh position={[0, 8.0, 0.95]}>
          <boxGeometry args={[gh * 2 + 1.5, 0.75, 0.12]} />
          <meshStandardMaterial color="#f2efe6" roughness={0.55} />
        </mesh>
        {/* open leaves */}
        <mesh position={[-3.8, 2.6, 0.55]} rotation={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[6.4, 5.0, 0.12]} />
          <meshStandardMaterial color="#3d4650" metalness={0.45} roughness={0.38} />
        </mesh>
        <mesh position={[3.8, 2.6, 0.55]} rotation={[0, -0.55, 0]} castShadow>
          <boxGeometry args={[6.4, 5.0, 0.12]} />
          <meshStandardMaterial color="#3d4650" metalness={0.45} roughness={0.38} />
        </mesh>
        {/* approach asphalt into campus */}
        <mesh position={[0, 0.06, 8]} receiveShadow>
          <boxGeometry args={[22, 0.14, 20]} />
          <meshStandardMaterial color="#5a6068" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.07, -10]} receiveShadow>
          <boxGeometry args={[16, 0.12, 22]} />
          <meshStandardMaterial color="#6a7078" roughness={0.9} />
        </mesh>
      </group>
    </group>
  );
}
