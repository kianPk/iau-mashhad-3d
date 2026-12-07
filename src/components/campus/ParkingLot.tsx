"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { detectGfxQuality } from "@/lib/gfxQuality";
import { StreetCar } from "./StreetLife";

const CAR_COLORS = ["#c45c48", "#2f5d8c", "#d9d3c7", "#3a3f45", "#5b8c5a", "#8b6b3d", "#6a4c8c", "#2c2c2c", "#b85c38", "#4a6a8c"];

function ParkedCar({ color, cast }: { color: string; cast: boolean }) {
  return (
    <group>
      <mesh position={[0, 0.42, 0]} castShadow={cast}>
        <boxGeometry args={[1.75, 0.48, 3.9]} />
        <meshStandardMaterial color={color} metalness={0.4} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.86, -0.08]} castShadow={cast}>
        <boxGeometry args={[1.55, 0.46, 2.0]} />
        <meshStandardMaterial color="#9ec4de" metalness={0.2} roughness={0.22} transparent opacity={0.82} />
      </mesh>
    </group>
  );
}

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
  cx: number;
  cz: number;
  w: number;
  d: number;
  rows: number;
  cols: number;
  fill: number;
  seed: number;
  /** Diagonal / herringbone stalls (radians from aisle-forward). */
  angle?: number;
  gateClear?: { row0: number; row1: number; col0: number };
};

/**
 * - main-gate: south of main entrance (direct to campus, not behind Law)
 * - cafeteria + ostad: one connected west apron outside the wall by سلف
 *   wall minX≈-111 — lots stay west of it; ostad shares asphalt with cafeteria
 */
const LOTS: LotSpec[] = [
  {
    id: "main-gate",
    cx: 72,
    cz: 268,
    w: 145,
    d: 88,
    rows: 8,
    cols: 24,
    fill: 0.84,
    seed: 91,
    angle: Math.PI / 5,
    gateClear: { row0: 0, row1: 1, col0: 10 },
  },
  {
    id: "cafeteria",
    // west of wall / gate (westGateZ≈22), beside سلف
    cx: -152,
    cz: 18,
    w: 76,
    d: 64,
    rows: 7,
    cols: 14,
    fill: 0.88,
    seed: 63,
    angle: Math.PI / 4.2,
    gateClear: { row0: 2, row1: 4, col0: 11 },
  },
  {
    id: "ostad",
    // glued immediately north of cafeteria lot (اساتید) — continuous apron
    cx: -160,
    cz: 74,
    w: 88,
    d: 70,
    rows: 8,
    cols: 15,
    fill: 0.86,
    seed: 47,
    angle: -Math.PI / 4.5,
  },
];

export function parkingExclusionPads() {
  return LOTS.map((l) => ({
    minX: l.cx - l.w / 2 - 6,
    maxX: l.cx + l.w / 2 + 8,
    minZ: l.cz - l.d / 2 - 6,
    maxZ: l.cz + l.d / 2 + 10,
  }));
}

function LotMesh({ lot, low }: { lot: LotSpec; low: boolean }) {
  const angle = lot.angle ?? 0;
  const angled = Math.abs(angle) > 0.05;
  // angled stalls need more lateral pitch, less depth
  const stallW = angled ? 2.85 : 2.55;
  const stallD = angled ? 5.4 : 5.1;
  const aisle = angled ? 5.2 : 5.6;
  const rows = low ? Math.min(8, lot.rows) : lot.rows;
  const cols = low ? Math.min(14, lot.cols) : lot.cols;
  const fill = low ? Math.min(0.72, lot.fill * 0.85) : lot.fill;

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

    const linePts: { x: number; z: number; w: number; d: number; rot: number }[] = [];
    const carList: { x: number; z: number; rot: number; color: string }[] = [];
    const lampList: [number, number][] = [];

    for (let r = 0; r < rows; r++) {
      const z0 = oz + r * (stallD + aisle);
      // alternate bay angle like real herringbone lots (mirror each row)
      const rowAngle = angled ? (r % 2 === 0 ? angle : -angle) : 0;
      const rowShift = angled ? (r % 2 === 0 ? stallW * 0.22 : -stallW * 0.22) : 0;

      for (let c = 0; c < cols; c++) {
        if (
          lot.gateClear &&
          r >= lot.gateClear.row0 &&
          r <= lot.gateClear.row1 &&
          c >= lot.gateClear.col0 &&
          c <= lot.gateClear.col0 + 3
        ) {
          continue;
        }
        const x0 = ox + c * stallW + rowShift;
        const cx = x0 + stallW / 2;
        const cz = z0 + stallD / 2;

        if (!low) {
          // diagonal stall outline
          linePts.push({ x: cx, z: cz, w: stallW - 0.25, d: 0.08, rot: rowAngle });
          linePts.push({ x: cx, z: cz, w: 0.08, d: stallD - 0.35, rot: rowAngle });
        }

        if (rnd() < fill) {
          carList.push({
            x: cx + (rnd() - 0.5) * 0.1,
            z: cz + (rnd() - 0.5) * 0.12,
            // nose into aisle with slight jitter so rows look lived-in
            rot: rowAngle + (rnd() > 0.5 ? 0 : Math.PI) + (rnd() - 0.5) * 0.04,
            color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
          });
        }
      }
    }

    if (!low) {
      const n = Math.max(4, Math.floor(rows / 2));
      for (let i = 0; i < n; i++) {
        lampList.push([ox - 2.4, oz + 6 + i * ((totalDepth - 12) / Math.max(n - 1, 1))]);
        lampList.push([ox + totalWidth + 2.4, oz + 6 + i * ((totalDepth - 12) / Math.max(n - 1, 1))]);
      }
    }

    return { lines: linePts, cars: carList, lamps: lampList };
  }, [lot, rows, cols, fill, low, stallW, stallD, aisle, angle, angled]);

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
      {/* soft apron so adjacent lots visually weld */}
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[lot.w + 8, lot.d + 6]} />
        <meshStandardMaterial color="#3a3d42" roughness={0.94} transparent opacity={0.55} depthWrite={false} />
      </mesh>

      {lines.map((ln, i) => (
        <mesh
          key={i}
          position={[ln.x, 0.16, ln.z]}
          rotation={[-Math.PI / 2, 0, ln.rot]}
        >
          <planeGeometry args={[ln.w, ln.d]} />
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

/** Asphalt weld between cafeteria + ostad lots so they read as one connected parking. */
function CafeteriaParkingBridge() {
  return (
    <group>
      <mesh position={[-156, 0.12, 48]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[96, 36]} />
        <meshStandardMaterial color="#3a3d42" roughness={0.93} />
      </mesh>
      {/* side fillet so the two pads read as one L-apron */}
      <mesh position={[-196, 0.11, 40]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[28, 52]} />
        <meshStandardMaterial color="#3a3d42" roughness={0.93} />
      </mesh>
    </group>
  );
}

function ParkingCampusGate() {
  const main = LOTS.find((l) => l.id === "main-gate")!;
  const gx = main.cx;
  const gz = main.cz - main.d / 2 - 0.5;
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
  const low = useMemo(() => detectGfxQuality() === "low", []);
  const lots = LOTS;
  const movers = useMemo(() => {
    let s = 77;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };
    const list: { lot: LotSpec; speed: number; offset: number; color: string; scale: number }[] = [];
    for (const lot of lots) {
      const n = low ? 1 : lot.id === "main-gate" ? 5 : 3;
      for (let i = 0; i < n; i++) {
        list.push({
          lot,
          speed: 4.5 + rnd() * 3.5,
          offset: rnd() * 400,
          color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
          scale: 0.7 + rnd() * 0.12,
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
          halfW={m.lot.w * m.scale * 0.45}
          halfD={m.lot.d * m.scale * 0.45}
          speed={m.speed}
          offset={m.offset}
          color={m.color}
        />
      ))}
      <CafeteriaParkingBridge />
      <ParkingCampusGate />
    </group>
  );
}
