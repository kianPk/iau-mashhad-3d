"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import roadsJson from "../../../content/campus/roads.json";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import type { RoadSegment } from "@/lib/types";
import { useCampusStore } from "@/store/campusStore";
import { useFacadeKit } from "./facadeMaterials";

const CAR_COLORS = ["#c45c48", "#2f5d8c", "#d9d3c7", "#3a3f45", "#5b8c5a", "#8b6b3d", "#c9a227", "#4a6fa5"];

export function StreetCar({ color }: { color: string }) {
  const nightFactor = useCampusStore((s) => s.nightFactor);
  const head = 0.25 + nightFactor * 1.4;
  const tail = 0.15 + nightFactor * 0.7;
  return (
    <group>
      <mesh position={[0, 0.42, 0]} castShadow>
        <boxGeometry args={[1.85, 0.5, 4.15]} />
        <meshStandardMaterial color={color} metalness={0.5} roughness={0.32} />
      </mesh>
      <mesh position={[0, 0.9, -0.12]} castShadow>
        <boxGeometry args={[1.65, 0.5, 2.15]} />
        <meshStandardMaterial color="#9ec4de" metalness={0.25} roughness={0.18} transparent opacity={0.88} />
      </mesh>
      {[
        [-0.78, 0.26, 1.3],
        [0.78, 0.26, 1.3],
        [-0.78, 0.26, -1.3],
        [0.78, 0.26, -1.3],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.22, 10]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0.55, 0.52, 2.05]}>
        <boxGeometry args={[0.35, 0.12, 0.08]} />
        <meshStandardMaterial color="#fff4c2" emissive="#ffd56a" emissiveIntensity={head} />
      </mesh>
      <mesh position={[-0.55, 0.52, 2.05]}>
        <boxGeometry args={[0.35, 0.12, 0.08]} />
        <meshStandardMaterial color="#fff4c2" emissive="#ffd56a" emissiveIntensity={head} />
      </mesh>
      <mesh position={[0.55, 0.55, -2.05]}>
        <boxGeometry args={[0.3, 0.1, 0.06]} />
        <meshStandardMaterial color="#c45c48" emissive="#c45c48" emissiveIntensity={tail} />
      </mesh>
      <mesh position={[-0.55, 0.55, -2.05]}>
        <boxGeometry args={[0.3, 0.1, 0.06]} />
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
};

function buildPath(pts: [number, number][], lane: number): PolyPath | null {
  if (pts.length < 2) return null;
  const cum = [0];
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    cum.push(total);
  }
  if (total < 8) return null;
  return { pts, cum, total, lane };
}

function samplePath(path: PolyPath, dist: number): { x: number; z: number; rot: number } {
  const d = ((dist % path.total) + path.total) % path.total;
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
}: {
  path: PolyPath;
  speed: number;
  offset: number;
  color: string;
}) {
  const ref = useRef<THREE.Group>(null);
  const dist = useRef(offset);

  useFrame((_, dt) => {
    if (!ref.current) return;
    dist.current += speed * Math.min(dt, 0.05);
    const p = samplePath(path, dist.current);
    ref.current.position.set(p.x, 0.08, p.z);
    ref.current.rotation.y = p.rot;
  });

  const start = samplePath(path, offset);
  return (
    <group ref={ref} position={[start.x, 0.08, start.z]} rotation={[0, start.rot, 0]}>
      <StreetCar color={color} />
    </group>
  );
}

function StreetLamp({
  pos,
  rot,
  castLight,
}: {
  pos: [number, number];
  rot: number;
  castLight: boolean;
}) {
  const kit = useFacadeKit();
  const nightFactor = useCampusStore((s) => s.nightFactor);
  const glow = 0.15 + nightFactor * 2.6;
  return (
    <group position={[pos[0], 0, pos[1]]} rotation={[0, rot, 0]}>
      <mesh position={[0, 2.4, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.12, 4.8, 8]} />
        <meshStandardMaterial color="#4a4f56" metalness={0.55} roughness={0.4} />
      </mesh>
      <mesh position={[0, 4.95, 0.35]} castShadow>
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
      {castLight && nightFactor > 0.35 && (
        <pointLight
          position={[0, 4.7, 0.4]}
          intensity={nightFactor * 3.8}
          distance={32}
          decay={2}
          color="#ffd89a"
        />
      )}
    </group>
  );
}

/** Moving traffic on outer streets + lamps. */
export function StreetLife() {
  const bounds = getCampusPlayBounds(90);

  const movers = useMemo(() => {
    const roads = roadsJson as RoadSegment[];
    const list: { path: PolyPath; speed: number; offset: number; color: string }[] = [];
    let s = 41;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };

    for (const road of roads) {
      const zone = road.zone;
      if (zone === "campus" || road.highway === "footway" || road.highway === "path" || road.highway === "curb") continue;
      const pts = road.points as [number, number][];
      const forward = buildPath(pts, road.width * 0.22);
      const reverse = buildPath([...pts].reverse(), road.width * 0.22);
      const count = road.highway === "secondary" ? 4 : 3;
      for (const base of [forward, reverse]) {
        if (!base) continue;
        for (let k = 0; k < count; k++) {
          list.push({
            path: base,
            speed: 9 + rnd() * 7,
            offset: (base.total * (k + rnd() * 0.4)) / count,
            color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
          });
        }
      }
    }
    return list.slice(0, 48);
  }, []);

  const lamps = useMemo(() => {
    const roads = roadsJson as RoadSegment[];
    const list: { pos: [number, number]; rot: number }[] = [];
    for (const road of roads) {
      if (road.width < 6) continue;
      const pts = road.points as [number, number][];
      for (let i = 0; i < pts.length - 1; i += 1) {
        const a = pts[i];
        const b = pts[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 16) continue;
        const t = 0.5;
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[1] + (b[1] - a[1]) * t;
        if (x < bounds.minX - 30 || x > bounds.maxX + 30 || z < bounds.minZ - 30 || z > bounds.maxZ + 30) continue;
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
    return list.slice(0, 40);
  }, [bounds.maxX, bounds.maxZ, bounds.minX, bounds.minZ]);

  return (
    <group>
      {movers.map((m, i) => (
        <MovingCar key={`mc-${i}`} path={m.path} speed={m.speed} offset={m.offset} color={m.color} />
      ))}
      {lamps.map((l, i) => (
        <StreetLamp key={`lamp-${i}`} pos={l.pos} rot={l.rot} castLight={i % 3 === 0} />
      ))}
    </group>
  );
}
