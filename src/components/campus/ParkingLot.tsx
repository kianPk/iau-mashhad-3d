"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { detectGfxQuality } from "@/lib/gfxQuality";
import { StreetCar } from "./StreetLife";

const CAR_COLORS = ["#c45c48", "#2f5d8c", "#d9d3c7", "#3a3f45", "#5b8c5a", "#8b6b3d", "#6a4c8c", "#2c2c2c"];

function ParkedCar({ color, cast }: { color: string; cast: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.42, 0]} castShadow={cast}>
        <boxGeometry args={[1.8, 0.5, 4.0]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.88, -0.1]} castShadow={cast}>
        <boxGeometry args={[1.6, 0.48, 2.05]} />
        <meshStandardMaterial color="#9ec4de" metalness={0.2} roughness={0.22} transparent opacity={0.82} />
      </mesh>
    </group>
  );
}

/** Slow cars circulating in parking aisles. */
function CirculatingLotCar({
  cx,
  cz,
  halfW,
  halfD,
  speed,
  offset,
  color,
}: {
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  speed: number;
  offset: number;
  color: string;
}) {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(offset);
  // rectangle loop perimeter
  const peri = 2 * (halfW * 2 + halfD * 2);

  useFrame((_, dt) => {
    if (!ref.current) return;
    t.current = (t.current + speed * Math.min(dt, 0.05)) % peri;
    const d = t.current;
    const w = halfW * 2;
    const h = halfD * 2;
    let x = 0;
    let z = 0;
    let rot = 0;
    if (d < w) {
      x = -halfW + d;
      z = -halfD;
      rot = Math.PI / 2;
    } else if (d < w + h) {
      x = halfW;
      z = -halfD + (d - w);
      rot = 0;
    } else if (d < w + h + w) {
      x = halfW - (d - w - h);
      z = halfD;
      rot = -Math.PI / 2;
    } else {
      x = -halfW;
      z = halfD - (d - w - h - w);
      rot = Math.PI;
    }
    ref.current.position.set(cx + x, 0.16, cz + z);
    ref.current.rotation.y = rot;
  });

  return (
    <group ref={ref} position={[cx, 0.16, cz]}>
      <StreetCar color={color} />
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
 * Parking aligned to satellite + campus layout:
 * - Main lot south of Faculty of Law / along Ostad Yousefi & Adib
 * - West strip north of Law, west of Architecture
 * - Cafeteria-west (اساتید) — west of سلف, with gate into campus on cafeteria's right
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
    fill: 0.55,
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
    fill: 0.48,
    seed: 47,
  },
  {
    id: "cafeteria-west",
    // west of cafeteria / اساتید — enters campus beside سلف
    cx: -148,
    cz: 28,
    w: 78,
    d: 72,
    rows: 5,
    cols: 12,
    fill: 0.52,
    seed: 63,
    gateClear: { row0: 1, row1: 3, col0: 9 },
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

function LotMesh({ lot, low }: { lot: LotSpec; low: boolean }) {
  const stallW = 2.55;
  const stallD = 5.1;
  const aisle = 6.0;
  const rows = low ? Math.min(3, lot.rows) : lot.rows;
  const cols = low ? Math.min(10, lot.cols) : lot.cols;
  const fill = low ? lot.fill * 0.45 : lot.fill;

  const { lines, cars, lamps } = useMemo(() => {
    let s = lot.seed;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };

    const totalDepth = rows * stallD + (rows - 1) * aisle;
    const totalWidth = cols * stallW;
    const ox = -totalWidth / 2;
    const oz = -totalDepth / 2;

    const linePts: [number, number, number, number][] = [];
    const carList: { x: number; z: number; rot: number; color: string }[] = [];
    const lampList: [number, number][] = [];

    for (let r = 0; r < rows; r++) {
      const z0 = oz + r * (stallD + aisle);
      for (let c = 0; c < cols; c++) {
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
        if (!low) {
          linePts.push([x0 + 0.08, z0 + 0.12, stallW - 0.16, 0.08]);
          linePts.push([x0 + 0.08, z0 + stallD - 0.2, stallW - 0.16, 0.08]);
          linePts.push([x0 + 0.08, z0 + 0.12, 0.08, stallD - 0.24]);
        }
        if (rnd() < fill) {
          carList.push({
            x: x0 + stallW / 2 + (rnd() - 0.5) * 0.12,
            z: z0 + stallD / 2 + (rnd() - 0.5) * 0.15,
            rot: rnd() > 0.5 ? 0 : Math.PI,
            color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
          });
        }
      }
    }

    if (!low) {
      for (let i = 0; i < 6; i++) {
        lampList.push([ox - 2.2, oz + 5 + i * ((totalDepth - 10) / 5)]);
        lampList.push([ox + totalWidth + 2.2, oz + 5 + i * ((totalDepth - 10) / 5)]);
      }
    }

    return { lines: linePts, cars: carList, lamps: lampList };
  }, [lot, rows, cols, fill, low]);

  return (
    <group position={[lot.cx, 0, lot.cz]}>
      <mesh position={[0, 0.14, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[lot.w, lot.d]} />
        <meshStandardMaterial
          color="#3a3d42"
          roughness={0.92}
          metalness={0.05}
          polygonOffset
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
        />
      </mesh>
      <mesh position={[0, 0.05, lot.d / 2 + 6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, 14]} />
        <meshStandardMaterial color="#3a3d42" roughness={0.92} />
      </mesh>

      {lines.map(([x, z, w, d], i) => (
        <mesh key={i} position={[x + w / 2, 0.16, z + d / 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[w, d]} />
          <meshStandardMaterial color="#e8e4d8" roughness={0.95} />
        </mesh>
      ))}

      {cars.map((c, i) => (
        <group key={i} position={[c.x, 0.14, c.z]} rotation={[0, c.rot, 0]}>
          <ParkedCar color={c.color} cast={!low} />
        </group>
      ))}

      {lamps.map(([x, z], i) => (
        <group key={`lamp-${i}`} position={[x, 0, z]}>
          <mesh position={[0, 2.5, 0]} castShadow={!low}>
            <cylinderGeometry args={[0.08, 0.1, 5.0, 6]} />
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

/** Gate from cafeteria-west parking east into campus (right of سلف). */
function CafeteriaParkingGate() {
  const lot = LOTS.find((l) => l.id === "cafeteria-west")!;
  const gx = lot.cx + lot.w / 2 + 1.2;
  const gz = lot.cz + 4;
  return (
    <group position={[gx, 0, gz]}>
      <mesh position={[0, 3.2, -7.5]} castShadow>
        <boxGeometry args={[1.5, 6.4, 1.5]} />
        <meshStandardMaterial color="#c4b49a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 3.2, 7.5]} castShadow>
        <boxGeometry args={[1.5, 6.4, 1.5]} />
        <meshStandardMaterial color="#c4b49a" roughness={0.85} />
      </mesh>
      <mesh position={[0, 6.5, 0]} castShadow>
        <boxGeometry args={[1.4, 1.1, 16.5]} />
        <meshStandardMaterial color="#2f6b4f" roughness={0.7} />
      </mesh>
      <mesh position={[0.75, 6.5, 0]}>
        <boxGeometry args={[0.1, 0.7, 12]} />
        <meshStandardMaterial color="#f2efe6" roughness={0.55} />
      </mesh>
      <mesh position={[0.4, 2.2, -3.2]} rotation={[0, 0.62, 0]} castShadow>
        <boxGeometry args={[0.12, 4.2, 5.4]} />
        <meshStandardMaterial color="#2a3038" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0.4, 2.2, 3.2]} rotation={[0, -0.62, 0]} castShadow>
        <boxGeometry args={[0.12, 4.2, 5.4]} />
        <meshStandardMaterial color="#2a3038" metalness={0.5} roughness={0.35} />
      </mesh>
      {/* drive into campus toward right of cafeteria */}
      <mesh position={[14, 0.05, 0]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[28, 11]} />
        <meshStandardMaterial color="#4a4e54" roughness={0.92} />
      </mesh>
      <mesh position={[14, 0.07, -5.2]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[28, 1.2]} />
        <meshStandardMaterial color="#9a958c" roughness={0.9} />
      </mesh>
      <mesh position={[14, 0.07, 5.2]} receiveShadow rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[28, 1.2]} />
        <meshStandardMaterial color="#9a958c" roughness={0.9} />
      </mesh>
      <group position={[-3.5, 0, -9]}>
        <mesh position={[0, 1.05, 0]} castShadow>
          <boxGeometry args={[2.4, 2.1, 2.2]} />
          <meshStandardMaterial color="#c9b896" roughness={0.7} />
        </mesh>
        <mesh position={[0, 2.25, 0]} castShadow>
          <boxGeometry args={[2.7, 0.28, 2.5]} />
          <meshStandardMaterial color="#5a4030" roughness={0.8} />
        </mesh>
        <mesh position={[1.25, 1.2, 0]}>
          <boxGeometry args={[0.08, 1.0, 1.4]} />
          <meshStandardMaterial color="#7eb8d8" transparent opacity={0.5} />
        </mesh>
      </group>
    </group>
  );
}

export function ParkingLot() {
  const low = useMemo(() => detectGfxQuality() === "low", []);
  // Keep main + cafeteria gate lot even on low; drop densest west-strip cars
  const lots = low ? LOTS.filter((l) => l.id !== "west-strip") : LOTS;
  const movers = useMemo(() => {
    let s = 77;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };
    const list: { lot: LotSpec; speed: number; offset: number; color: string; scale: number }[] = [];
    for (const lot of lots) {
      const n = low ? 1 : lot.id === "cafeteria-west" ? 3 : 5;
      for (let i = 0; i < n; i++) {
        list.push({
          lot,
          speed: 4.5 + rnd() * 3.5,
          offset: rnd() * 400,
          color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
          scale: 0.72 + rnd() * 0.12,
        });
      }
    }
    return list;
  }, [lots, low]);

  return (
    <group>
      {lots.map((lot) => (
        <LotMesh key={lot.id} lot={lot} low={low} />
      ))}
      {movers.map((m, i) => (
        <CirculatingLotCar
          key={`circ-${i}`}
          cx={m.lot.cx}
          cz={m.lot.cz}
          halfW={m.lot.w * m.scale * 0.5}
          halfD={m.lot.d * m.scale * 0.5}
          speed={m.speed}
          offset={m.offset}
          color={m.color}
        />
      ))}
      <ParkingCampusGate />
      <CafeteriaParkingGate />
    </group>
  );
}
