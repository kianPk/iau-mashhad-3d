"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import roadsJson from "../../../content/campus/roads.json";
import { getCampusEnclosureBounds } from "./CampusEnclosure";
import type { RoadSegment } from "@/lib/types";
import { useCampusStore } from "@/store/campusStore";
import { useFacadeKit } from "./facadeMaterials";

const CAR_COLORS = [
  "#c45c48",
  "#2f5d8c",
  "#d9d3c7",
  "#3a3f45",
  "#5b8c5a",
  "#8b6b3d",
  "#c9a227",
  "#4a6fa5",
  "#e8e4dc",
  "#6b2d3c",
  "#1f3a5f",
  "#7a8a4a",
];

export type CarVariant = "sedan" | "hatch" | "suv" | "van" | "pickup" | "coupe";
const CAR_VARIANTS: CarVariant[] = ["sedan", "hatch", "suv", "van", "pickup", "coupe"];

type RoadSeg = RoadSegment & { zone?: string; closed?: boolean };

type CarShape = {
  body: [number, number, number];
  bodyY: number;
  cabin: [number, number, number];
  cabinY: number;
  cabinZ: number;
  wheelR: number;
  wheelBase: number;
  track: number;
  lightZ: number;
  bed?: [number, number, number];
  bedY?: number;
  bedZ?: number;
};

const SHAPES: Record<CarVariant, CarShape> = {
  sedan: {
    body: [1.85, 0.48, 4.2],
    bodyY: 0.42,
    cabin: [1.62, 0.48, 2.05],
    cabinY: 0.88,
    cabinZ: -0.05,
    wheelR: 0.28,
    wheelBase: 1.28,
    track: 0.78,
    lightZ: 2.08,
  },
  hatch: {
    body: [1.72, 0.46, 3.55],
    bodyY: 0.4,
    cabin: [1.55, 0.55, 2.2],
    cabinY: 0.9,
    cabinZ: 0.05,
    wheelR: 0.26,
    wheelBase: 1.1,
    track: 0.72,
    lightZ: 1.72,
  },
  suv: {
    body: [1.98, 0.62, 4.35],
    bodyY: 0.55,
    cabin: [1.82, 0.72, 2.55],
    cabinY: 1.15,
    cabinZ: -0.1,
    wheelR: 0.34,
    wheelBase: 1.35,
    track: 0.85,
    lightZ: 2.15,
  },
  van: {
    body: [1.95, 0.7, 4.6],
    bodyY: 0.58,
    cabin: [1.88, 0.95, 3.4],
    cabinY: 1.28,
    cabinZ: -0.15,
    wheelR: 0.3,
    wheelBase: 1.4,
    track: 0.82,
    lightZ: 2.28,
  },
  pickup: {
    body: [1.9, 0.5, 3.3],
    bodyY: 0.45,
    cabin: [1.7, 0.55, 1.55],
    cabinY: 0.95,
    cabinZ: 0.55,
    wheelR: 0.3,
    wheelBase: 1.35,
    track: 0.8,
    lightZ: 2.2,
    bed: [1.78, 0.38, 1.85],
    bedY: 0.55,
    bedZ: -1.15,
  },
  coupe: {
    body: [1.8, 0.42, 4.0],
    bodyY: 0.38,
    cabin: [1.55, 0.38, 1.7],
    cabinY: 0.78,
    cabinZ: 0.15,
    wheelR: 0.27,
    wheelBase: 1.22,
    track: 0.76,
    lightZ: 1.95,
  },
};

export function pickCarVariant(seed: number): CarVariant {
  return CAR_VARIANTS[Math.abs(seed) % CAR_VARIANTS.length];
}

export function StreetCar({
  color,
  variant = "sedan",
  cast = true,
}: {
  color: string;
  variant?: CarVariant;
  cast?: boolean;
}) {
  const nightFactor = useCampusStore((s) => s.nightFactor);
  const head = 0.25 + nightFactor * 1.4;
  const tail = 0.15 + nightFactor * 0.7;
  const s = SHAPES[variant] || SHAPES.sedan;
  const glass =
    variant === "suv" || variant === "van"
      ? "#8eb4c8"
      : variant === "coupe"
        ? "#6a90a8"
        : "#9ec4de";

  return (
    <group>
      <mesh position={[0, s.bodyY, 0]} castShadow={cast}>
        <boxGeometry args={s.body} />
        <meshStandardMaterial color={color} metalness={0.48} roughness={0.34} />
      </mesh>
      <mesh position={[0, s.cabinY, s.cabinZ]} castShadow={cast}>
        <boxGeometry args={s.cabin} />
        <meshStandardMaterial color={glass} metalness={0.22} roughness={0.16} transparent opacity={0.86} />
      </mesh>
      {s.bed && (
        <mesh position={[0, s.bedY!, s.bedZ!]} castShadow={cast}>
          <boxGeometry args={s.bed} />
          <meshStandardMaterial color="#3a3f45" metalness={0.35} roughness={0.55} />
        </mesh>
      )}
      {(
        [
          [-s.track, s.wheelR, s.wheelBase],
          [s.track, s.wheelR, s.wheelBase],
          [-s.track, s.wheelR, -s.wheelBase],
          [s.track, s.wheelR, -s.wheelBase],
        ] as const
      ).map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, 0, Math.PI / 2]} castShadow={cast}>
          <cylinderGeometry args={[s.wheelR, s.wheelR, 0.22, 10]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[s.track * 0.7, s.bodyY + 0.12, s.lightZ]}>
        <boxGeometry args={[0.32, 0.12, 0.08]} />
        <meshStandardMaterial color="#fff4c2" emissive="#ffd56a" emissiveIntensity={head} />
      </mesh>
      <mesh position={[-s.track * 0.7, s.bodyY + 0.12, s.lightZ]}>
        <boxGeometry args={[0.32, 0.12, 0.08]} />
        <meshStandardMaterial color="#fff4c2" emissive="#ffd56a" emissiveIntensity={head} />
      </mesh>
      <mesh position={[s.track * 0.65, s.bodyY + 0.14, -s.lightZ]}>
        <boxGeometry args={[0.28, 0.1, 0.06]} />
        <meshStandardMaterial color="#c45c48" emissive="#c45c48" emissiveIntensity={tail} />
      </mesh>
      <mesh position={[-s.track * 0.65, s.bodyY + 0.14, -s.lightZ]}>
        <boxGeometry args={[0.28, 0.1, 0.06]} />
        <meshStandardMaterial color="#c45c48" emissive="#c45c48" emissiveIntensity={tail} />
      </mesh>
    </group>
  );
}

type PolyPath = {
  pts: [number, number][];
  cum: number[];
  total: number;
  lane: number;
  closed: boolean;
};

function buildPath(pts: [number, number][], lane: number, closed: boolean): PolyPath | null {
  if (pts.length < 2) return null;
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cum.push(total);
  }
  if (total < 20) return null;
  return { pts, cum, total, lane, closed };
}

function samplePath(path: PolyPath, dist: number): { x: number; z: number; rot: number } {
  // closed loops wrap; open paths clamp (caller should reverse instead of wrap)
  const d = path.closed
    ? ((dist % path.total) + path.total) % path.total
    : Math.max(0, Math.min(path.total - 0.01, dist));
  let i = 0;
  while (i < path.cum.length - 2 && path.cum[i + 1] < d) i++;
  const a = path.pts[i];
  const b = path.pts[i + 1];
  const seg = path.cum[i + 1] - path.cum[i] || 1;
  const t = (d - path.cum[i]) / seg;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const nl = Math.hypot(dx, dz) || 1;
  const nx = -dz / nl;
  const nz = dx / nl;
  return {
    x: a[0] + dx * t + nx * path.lane,
    z: a[1] + dz * t + nz * path.lane,
    rot: Math.atan2(dx, dz),
  };
}

function MovingCar({
  path,
  speed,
  offset,
  color,
  variant,
}: {
  path: PolyPath;
  speed: number;
  offset: number;
  color: string;
  variant: CarVariant;
}) {
  const ref = useRef<THREE.Group>(null);
  const dist = useRef(offset);
  const dir = useRef(1);

  useFrame((_, dt) => {
    if (!ref.current) return;
    const step = speed * Math.min(dt, 0.05) * dir.current;
    dist.current += step;

    if (path.closed) {
      // seamless loop — never teleport / vanish
      if (dist.current >= path.total) dist.current -= path.total;
      if (dist.current < 0) dist.current += path.total;
    } else {
      // open spur: turn around at ends instead of jumping
      if (dist.current >= path.total) {
        dist.current = path.total;
        dir.current = -1;
      } else if (dist.current <= 0) {
        dist.current = 0;
        dir.current = 1;
      }
    }

    const p = samplePath(path, dist.current);
    ref.current.position.set(p.x, 0.08, p.z);
    // face travel direction
    ref.current.rotation.y = dir.current < 0 ? p.rot + Math.PI : p.rot;
  });

  const start = samplePath(path, offset);
  return (
    <group ref={ref} position={[start.x, 0.08, start.z]} rotation={[0, start.rot, 0]}>
      <StreetCar color={color} variant={variant} />
    </group>
  );
}

function StreetLamp({ pos, rot }: { pos: [number, number]; rot: number }) {
  const kit = useFacadeKit();
  const nightFactor = useCampusStore((s) => s.nightFactor);
  const glow = 0.12 + nightFactor * 2.2;
  return (
    <group position={[pos[0], 0, pos[1]]} rotation={[0, rot, 0]}>
      <mesh position={[0, 2.4, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 4.8, 8]} />
        <meshStandardMaterial color="#4a4f56" metalness={0.55} roughness={0.4} />
      </mesh>
      <mesh position={[0, 4.95, 0.35]}>
        <boxGeometry args={[0.35, 0.2, 0.7]} />
        <meshStandardMaterial map={kit.lamp} color="#2f3338" metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={[0, 4.82, 0.35]}>
        <sphereGeometry args={[0.16, 10, 8]} />
        <meshStandardMaterial
          color="#fff2c8"
          emissive="#ffd978"
          emissiveIntensity={glow}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

function pointInsideEnclosure(x: number, z: number, b: ReturnType<typeof getCampusEnclosureBounds>, pad = 4) {
  return x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad;
}

/** Moving traffic on outer streets only + lamps. */
export function StreetLife() {
  const enclosure = useMemo(() => getCampusEnclosureBounds(), []);

  const movers = useMemo(() => {
    const roads = roadsJson as RoadSeg[];
    const list: { path: PolyPath; speed: number; offset: number; color: string; variant: CarVariant }[] = [];
    let s = 41;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };

    for (const road of roads) {
      if (road.zone === "campus") continue;
      if (road.highway === "footway" || road.highway === "path" || road.highway === "curb") continue;

      // keep vehicle traffic strictly outside the campus wall
      const pts = (road.points as [number, number][]).filter(
        ([x, z]) => !pointInsideEnclosure(x, z, enclosure, 2),
      );
      if (pts.length < 2) continue;

      const closed =
        road.closed === true ||
        Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 4;

      const forward = buildPath(pts, road.width * 0.22, closed);
      const reverse = buildPath([...pts].reverse(), -road.width * 0.22, closed);
      const count = road.highway === "secondary" ? 2 : 1;

      for (const base of [forward, reverse]) {
        if (!base) continue;
        for (let k = 0; k < count; k++) {
          list.push({
            path: base,
            speed: 8 + rnd() * 6,
            offset: (base.total * (k + 0.15 + rnd() * 0.35)) / Math.max(count, 1),
            color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
            variant: pickCarVariant(Math.floor(rnd() * 1000)),
          });
        }
      }
    }
    return list.slice(0, 16);
  }, [enclosure]);

  const lamps = useMemo(() => {
    const roads = roadsJson as RoadSeg[];
    const list: { pos: [number, number]; rot: number }[] = [];
    for (const road of roads) {
      if (road.zone === "campus" || road.width < 6) continue;
      const pts = road.points as [number, number][];
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        if (pointInsideEnclosure(a[0], a[1], enclosure) || pointInsideEnclosure(b[0], b[1], enclosure)) continue;
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 18) continue;
        const x = (a[0] + b[0]) / 2;
        const z = (a[1] + b[1]) / 2;
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const nl = Math.hypot(dx, dz) || 1;
        const side = road.width * 0.55;
        list.push({
          pos: [x + (-dz / nl) * side, z + (dx / nl) * side],
          rot: Math.atan2(dx, dz),
        });
      }
    }
    return list.slice(0, 14);
  }, [enclosure]);

  return (
    <group>
      {movers.map((m, i) => (
        <MovingCar
          key={`mc-${i}`}
          path={m.path}
          speed={m.speed}
          offset={m.offset}
          color={m.color}
          variant={m.variant}
        />
      ))}
      {lamps.map((l, i) => (
        <StreetLamp key={`lamp-${i}`} pos={l.pos} rot={l.rot} />
      ))}
    </group>
  );
}
