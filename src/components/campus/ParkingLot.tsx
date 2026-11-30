"use client";

import { useMemo } from "react";

const CAR_COLORS = ["#c45c48", "#2f5d8c", "#d9d3c7", "#3a3f45", "#5b8c5a", "#8b6b3d", "#6a4c8c", "#2c2c2c"];

function ParkedCar({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[1.8, 0.5, 4.0]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.88, -0.1]} castShadow>
        <boxGeometry args={[1.6, 0.48, 2.05]} />
        <meshStandardMaterial color="#9ec4de" metalness={0.2} roughness={0.22} transparent opacity={0.82} />
      </mesh>
      {[
        [-0.72, 0.26, 1.15],
        [0.72, 0.26, 1.15],
        [-0.72, 0.26, -1.15],
        [0.72, 0.26, -1.15],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.26, 0.26, 0.2, 8]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.75} />
        </mesh>
      ))}
    </group>
  );
}

type LotSpec = {
  id: string;
  /** Center in campus local meters (x=east, z=south). */
  cx: number;
  cz: number;
  w: number;
  d: number;
  rows: number;
  cols: number;
  fill: number;
  seed: number;
  /** Clear corridor for campus gate (row/col skip). */
  gateClear?: { row0: number; row1: number; col0: number };
};

/**
 * Parking aligned to satellite + OSM:
 * - Main lot south of Faculty of Law / along Ostad Yousefi & Adib
 *   (dense car asphalt ~ z 250–340, x -260..-100)
 * - West strip north of Law, west of Architecture/Engineering
 * Campus entrance gate sits on the north edge of the main lot → into grounds.
 */
const LOTS: LotSpec[] = [
  {
    id: "yousefi-main",
    // south of Law (law max z≈261) along Yousefi / Adib
    cx: -175,
    cz: 318,
    w: 175,
    d: 100,
    rows: 6,
    cols: 24,
    fill: 0.74,
    seed: 91,
    gateClear: { row0: 0, row1: 1, col0: 10 },
  },
  {
    id: "west-strip",
    // west of Architecture / Engineering, north of Law
    cx: -172,
    cz: 168,
    w: 125,
    d: 95,
    rows: 5,
    cols: 16,
    fill: 0.68,
    seed: 47,
  },
];

/** Axis-aligned pads used to keep trees / clutter out of parking. */
export function parkingExclusionPads() {
  return LOTS.map((l) => ({
    minX: l.cx - l.w / 2 - 6,
    maxX: l.cx + l.w / 2 + 8,
    minZ: l.cz - l.d / 2 - 6,
    maxZ: l.cz + l.d / 2 + 10,
  }));
}

function LotMesh({ lot }: { lot: LotSpec }) {
  const stallW = 2.55;
  const stallD = 5.1;
  const aisle = 6.0;

  const { lines, cars, lamps } = useMemo(() => {
    let s = lot.seed;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };

    const totalDepth = lot.rows * stallD + (lot.rows - 1) * aisle;
    const totalWidth = lot.cols * stallW;
    const ox = -totalWidth / 2;
    const oz = -totalDepth / 2;

    const linePts: [number, number, number, number][] = [];
    const carList: { x: number; z: number; rot: number; color: string }[] = [];
    const lampList: [number, number][] = [];

    for (let r = 0; r < lot.rows; r++) {
      const z0 = oz + r * (stallD + aisle);
      for (let c = 0; c < lot.cols; c++) {
        if (
          lot.gateClear &&
          r >= lot.gateClear.row0 &&
          r <= lot.gateClear.row1 &&
          c >= lot.gateClear.col0 &&
          c <= lot.gateClear.col0 + 4
        ) {
          continue;
        }
        const x0 = ox + c * stallW;
        linePts.push([x0 + 0.08, z0 + 0.12, stallW - 0.16, 0.08]);
        linePts.push([x0 + 0.08, z0 + stallD - 0.2, stallW - 0.16, 0.08]);
        linePts.push([x0 + 0.08, z0 + 0.12, 0.08, stallD - 0.24]);
        if (c === lot.cols - 1) {
          linePts.push([x0 + stallW - 0.16, z0 + 0.12, 0.08, stallD - 0.24]);
        }
        if (rnd() < lot.fill) {
          carList.push({
            x: x0 + stallW / 2 + (rnd() - 0.5) * 0.12,
            z: z0 + stallD / 2 + (rnd() - 0.5) * 0.15,
            rot: rnd() > 0.5 ? 0 : Math.PI,
            color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
          });
        }
      }
      if (r < lot.rows - 1) {
        const az = z0 + stallD + aisle / 2;
        for (let m = 0; m < 8; m++) {
          linePts.push([ox + (m + 0.5) * (totalWidth / 8) - 0.55, az - 0.12, 1.1, 0.16]);
        }
      }
    }

    for (let i = 0; i < 8; i++) {
      lampList.push([ox - 2.2, oz + 5 + i * ((totalDepth - 10) / 7)]);
      lampList.push([ox + totalWidth + 2.2, oz + 5 + i * ((totalDepth - 10) / 7)]);
    }

    return { lines: linePts, cars: carList, lamps: lampList };
  }, [lot]);

  return (
    <group position={[lot.cx, 0, lot.cz]}>
      <mesh position={[0, 0.04, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[lot.w, lot.d]} />
        <meshStandardMaterial color="#3a3d42" roughness={0.92} metalness={0.05} />
      </mesh>
      <mesh position={[0, 0.12, -lot.d / 2 + 0.28]}>
        <boxGeometry args={[lot.w, 0.22, 0.55]} />
        <meshStandardMaterial color="#6a6e74" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.12, lot.d / 2 - 0.28]}>
        <boxGeometry args={[lot.w, 0.22, 0.55]} />
        <meshStandardMaterial color="#6a6e74" roughness={0.85} />
      </mesh>
      <mesh position={[-lot.w / 2 + 0.28, 0.12, 0]}>
        <boxGeometry args={[0.55, 0.22, lot.d]} />
        <meshStandardMaterial color="#6a6e74" roughness={0.85} />
      </mesh>
      <mesh position={[lot.w / 2 - 0.28, 0.12, 0]}>
        <boxGeometry args={[0.55, 0.22, lot.d]} />
        <meshStandardMaterial color="#6a6e74" roughness={0.85} />
      </mesh>

      {/* street access from Yousefi / Adib (south edge) */}
      <mesh position={[0, 0.05, lot.d / 2 + 6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[16, 14]} />
        <meshStandardMaterial color="#3a3d42" roughness={0.92} />
      </mesh>

      {lines.map(([x, z, w, d], i) => (
        <mesh key={i} position={[x + w / 2, 0.055, z + d / 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w, d]} />
          <meshStandardMaterial color="#e8e4d8" roughness={0.95} />
        </mesh>
      ))}

      {cars.map((c, i) => (
        <group key={i} position={[c.x, 0.05, c.z]} rotation={[0, c.rot, 0]}>
          <ParkedCar color={c.color} />
        </group>
      ))}

      {lamps.map(([x, z], i) => (
        <group key={`lamp-${i}`} position={[x, 0, z]}>
          <mesh position={[0, 2.5, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.1, 5.0, 8]} />
            <meshStandardMaterial color="#4a4e55" roughness={0.6} metalness={0.4} />
          </mesh>
          <mesh position={[0, 5.1, 0]}>
            <boxGeometry args={[0.55, 0.18, 0.55]} />
            <meshStandardMaterial color="#f0e6c8" emissive="#ffe9a8" emissiveIntensity={0.35} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/** Gate from main Yousefi parking north into campus (toward Law / Architecture). */
function ParkingCampusGate() {
  const main = LOTS[0];
  const gx = main.cx;
  const gz = main.cz - main.d / 2 - 1;
  return (
    <group position={[gx, 0, gz]}>
      <mesh position={[-11, 1.5, 0]} castShadow>
        <boxGeometry args={[8, 3.0, 0.45]} />
        <meshStandardMaterial color="#b8a88c" roughness={0.88} />
      </mesh>
      <mesh position={[11, 1.5, 0]} castShadow>
        <boxGeometry args={[8, 3.0, 0.45]} />
        <meshStandardMaterial color="#b8a88c" roughness={0.88} />
      </mesh>
      <mesh position={[-6, 3.6, 0]} castShadow>
        <boxGeometry args={[1.6, 7.2, 1.6]} />
        <meshStandardMaterial color="#c4b49a" roughness={0.85} />
      </mesh>
      <mesh position={[6, 3.6, 0]} castShadow>
        <boxGeometry args={[1.6, 7.2, 1.6]} />
        <meshStandardMaterial color="#c4b49a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 7.0, 0]} castShadow>
        <boxGeometry args={[13.5, 1.2, 1.5]} />
        <meshStandardMaterial color="#2f6b4f" roughness={0.7} />
      </mesh>
      <mesh position={[0, 7.0, 0.85]}>
        <boxGeometry args={[10, 0.65, 0.1]} />
        <meshStandardMaterial color="#f2efe6" roughness={0.55} />
      </mesh>
      <mesh position={[-2.8, 2.3, 0.5]} rotation={[0, 0.55, 0]} castShadow>
        <boxGeometry args={[5.2, 4.4, 0.12]} />
        <meshStandardMaterial color="#3d4650" metalness={0.45} roughness={0.38} />
      </mesh>
      <mesh position={[2.8, 2.3, 0.5]} rotation={[0, -0.55, 0]} castShadow>
        <boxGeometry args={[5.2, 4.4, 0.12]} />
        <meshStandardMaterial color="#3d4650" metalness={0.45} roughness={0.38} />
      </mesh>
      {/* path into campus */}
      <mesh position={[0, 0.05, -10]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[12, 22]} />
        <meshStandardMaterial color="#4a4e54" roughness={0.92} />
      </mesh>
      <mesh position={[-5.2, 0.07, -10]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.4, 22]} />
        <meshStandardMaterial color="#9a958c" roughness={0.9} />
      </mesh>
      <mesh position={[5.2, 0.07, -10]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.4, 22]} />
        <meshStandardMaterial color="#9a958c" roughness={0.9} />
      </mesh>
      <group position={[8.5, 0, 2]}>
        <mesh position={[0, 1.05, 0]} castShadow>
          <boxGeometry args={[2.2, 2.1, 2.0]} />
          <meshStandardMaterial color="#c9b896" roughness={0.7} />
        </mesh>
        <mesh position={[0, 2.25, 0]} castShadow>
          <boxGeometry args={[2.5, 0.28, 2.3]} />
          <meshStandardMaterial color="#5a4030" roughness={0.8} />
        </mesh>
      </group>
    </group>
  );
}

export function ParkingLot() {
  return (
    <group>
      {LOTS.map((lot) => (
        <LotMesh key={lot.id} lot={lot} />
      ))}
      <ParkingCampusGate />
    </group>
  );
}
