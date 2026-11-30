"use client";

import { useMemo } from "react";
import roadsJson from "../../../content/campus/roads.json";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import type { RoadSegment } from "@/lib/types";

const CAR_COLORS = ["#c45c48", "#2f5d8c", "#d9d3c7", "#3a3f45", "#5b8c5a", "#8b6b3d"];

function Car({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[1.85, 0.55, 4.2]} />
        <meshStandardMaterial color={color} metalness={0.45} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.95, -0.15]} castShadow>
        <boxGeometry args={[1.65, 0.55, 2.2]} />
        <meshStandardMaterial color="#9ec4de" metalness={0.2} roughness={0.2} transparent opacity={0.85} />
      </mesh>
      {[
        [-0.75, 0.28, 1.25],
        [0.75, 0.28, 1.25],
        [-0.75, 0.28, -1.25],
        [0.75, 0.28, -1.25],
      ].map(([x, y, z], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.22, 10]} />
          <meshStandardMaterial color="#1a1a1a" roughness={0.7} />
        </mesh>
      ))}
      <mesh position={[0.55, 0.55, 2.05]}>
        <boxGeometry args={[0.35, 0.12, 0.08]} />
        <meshStandardMaterial color="#fff4c2" emissive="#ffd56a" emissiveIntensity={0.6} />
      </mesh>
      <mesh position={[-0.55, 0.55, 2.05]}>
        <boxGeometry args={[0.35, 0.12, 0.08]} />
        <meshStandardMaterial color="#fff4c2" emissive="#ffd56a" emissiveIntensity={0.6} />
      </mesh>
    </group>
  );
}

/** Parked / circulating cars along main campus roads. */
export function StreetLife() {
  const bounds = getCampusPlayBounds(90);
  const cars = useMemo(() => {
    const roads = roadsJson as RoadSegment[];
    const list: { pos: [number, number]; rot: number; color: string }[] = [];
    let s = 41;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };

    for (const road of roads) {
      const zone = (road as { zone?: string }).zone;
      // cars only on outer streets — not on campus walkways
      if (zone === "campus" || road.highway === "footway" || road.highway === "curb" || road.highway === "path") continue;
      const pts = road.points as [number, number][];
      if (pts.length < 2) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 12) continue;
        const count = Math.min(3, Math.floor(len / 28));
        for (let k = 0; k < count; k++) {
          const t = 0.18 + (k + rnd() * 0.35) / Math.max(count, 1);
          const x = a[0] + (b[0] - a[0]) * t;
          const z = a[1] + (b[1] - a[1]) * t;
          // keep cars near campus edge / outer ring
          if (x < bounds.minX - 40 || x > bounds.maxX + 40 || z < bounds.minZ - 40 || z > bounds.maxZ + 40) continue;
          const side = (rnd() > 0.5 ? 1 : -1) * (road.width * 0.28);
          const dx = b[0] - a[0];
          const dz = b[1] - a[1];
          const nl = Math.hypot(dx, dz) || 1;
          const nx = (-dz / nl) * side;
          const nz = (dx / nl) * side;
          list.push({
            pos: [x + nx, z + nz],
            rot: Math.atan2(dx, dz) + (rnd() > 0.85 ? Math.PI : 0),
            color: CAR_COLORS[Math.floor(rnd() * CAR_COLORS.length)],
          });
        }
      }
    }
    return list.slice(0, 36);
  }, [bounds.maxX, bounds.maxZ, bounds.minX, bounds.minZ]);

  const lamps = useMemo(() => {
    const roads = roadsJson as RoadSegment[];
    const list: { pos: [number, number]; rot: number }[] = [];
    for (const road of roads) {
      if (road.width < 6) continue;
      const pts = road.points as [number, number][];
      for (let i = 0; i < pts.length - 1; i += 2) {
        const a = pts[i];
        const b = pts[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 18) continue;
        const t = 0.5;
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[1] + (b[1] - a[1]) * t;
        if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) continue;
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
    return list.slice(0, 28);
  }, [bounds.maxX, bounds.maxZ, bounds.minX, bounds.minZ]);

  return (
    <group>
      {cars.map((c, i) => (
        <group key={`car-${i}`} position={[c.pos[0], 0.08, c.pos[1]]} rotation={[0, c.rot, 0]}>
          <Car color={c.color} />
        </group>
      ))}
      {lamps.map((l, i) => (
        <group key={`lamp-${i}`} position={[l.pos[0], 0, l.pos[1]]} rotation={[0, l.rot, 0]}>
          <mesh position={[0, 2.4, 0]} castShadow>
            <cylinderGeometry args={[0.08, 0.12, 4.8, 8]} />
            <meshStandardMaterial color="#4a4f56" metalness={0.55} roughness={0.4} />
          </mesh>
          <mesh position={[0, 4.95, 0.35]} castShadow>
            <boxGeometry args={[0.35, 0.2, 0.7]} />
            <meshStandardMaterial color="#2f3338" metalness={0.4} roughness={0.45} />
          </mesh>
          <mesh position={[0, 4.82, 0.35]}>
            <sphereGeometry args={[0.16, 10, 8]} />
            <meshStandardMaterial color="#fff2c8" emissive="#ffd978" emissiveIntensity={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
