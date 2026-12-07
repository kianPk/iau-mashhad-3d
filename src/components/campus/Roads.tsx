"use client";

import { useMemo, type ReactNode } from "react";
import * as THREE from "three";
import roadsJson from "../../../content/campus/roads.json";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";
import type { RoadSegment } from "@/lib/types";
import { getAsphaltEnvTexture, getPlazaTexture } from "./envTextures";
import { getCampusEnclosureBounds } from "./CampusEnclosure";

type Zone = "outer" | "campus";

function zoneOf(r: RoadSegment & { zone?: string }): Zone {
  if (r.zone === "outer" || r.zone === "campus") return r.zone;
  if (r.highway === "footway" || r.highway === "path" || r.highway === "curb") return "campus";
  return "outer";
}

function insideWall(x: number, z: number, b: ReturnType<typeof getCampusEnclosureBounds>, pad = 1) {
  return x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad;
}

/** Drop any vehicle-road points that leak inside the campus wall. */
function clipOuterPoints(
  points: [number, number][],
  wall: ReturnType<typeof getCampusEnclosureBounds>,
): [number, number][] {
  return points.filter(([x, z]) => !insideWall(x, z, wall, 2));
}

function segmentMeshes(
  points: [number, number][],
  width: number,
  y: number,
  zone: Zone,
  kind: "main" | "service" | "foot",
  asphalt: THREE.Texture,
  paver: THREE.Texture,
  keyPrefix: string,
  low: boolean,
) {
  const nodes: ReactNode[] = [];
  const shadow = !low;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.4) continue;
    const midX = (a[0] + b[0]) / 2;
    const midZ = (a[1] + b[1]) / 2;
    const rotY = Math.atan2(dx, dz);
    const rightX = Math.cos(rotY);
    const rightZ = -Math.sin(rotY);

    if (zone === "campus" || kind === "foot") {
      const walkW = Math.max(width, 3.6);
      // single raised walkway slab — avoid stacked coplanar layers on mobile
      nodes.push(
        <mesh key={`${keyPrefix}-${i}`} position={[midX, y + 0.08, midZ]} rotation={[0, rotY, 0]} receiveShadow={shadow}>
          <boxGeometry args={[walkW, 0.16, len + 0.25]} />
          <meshStandardMaterial
            map={low ? undefined : paver}
            color="#ddd6c8"
            roughness={0.88}
            polygonOffset
            polygonOffsetFactor={-4}
            polygonOffsetUnits={-4}
          />
        </mesh>,
      );
      if (!low) {
        for (const side of [-1, 1]) {
          nodes.push(
            <mesh
              key={`${keyPrefix}-edge-${side}-${i}`}
              position={[midX + rightX * (walkW / 2 + 0.12) * side, y + 0.14, midZ + rightZ * (walkW / 2 + 0.12) * side]}
              rotation={[0, rotY, 0]}
            >
              <boxGeometry args={[0.22, 0.12, len + 0.2]} />
              <meshStandardMaterial color="#cfc7ba" roughness={0.8} />
            </mesh>,
          );
        }
      }
      continue;
    }

    const roadW = Math.max(width, kind === "main" ? 9.5 : 7);
    const sideWalk = low ? 0 : 2.4;

    if (!low) {
      for (const side of [-1, 1]) {
        nodes.push(
          <mesh
            key={`${keyPrefix}-sw-${side}-${i}`}
            position={[
              midX + rightX * ((roadW / 2 + sideWalk / 2 + 0.15) * side),
              y + 0.06,
              midZ + rightZ * ((roadW / 2 + sideWalk / 2 + 0.15) * side),
            ]}
            rotation={[0, rotY, 0]}
            receiveShadow
          >
            <boxGeometry args={[sideWalk, 0.12, len + 0.4]} />
            <meshStandardMaterial map={paver} color="#d2cbc0" roughness={0.88} />
          </mesh>,
        );
        nodes.push(
          <mesh
            key={`${keyPrefix}-curb-${side}-${i}`}
            position={[midX + rightX * ((roadW / 2 + 0.12) * side), y + 0.16, midZ + rightZ * ((roadW / 2 + 0.12) * side)]}
            rotation={[0, rotY, 0]}
          >
            <boxGeometry args={[0.26, 0.2, len + 0.25]} />
            <meshStandardMaterial color="#a8a297" roughness={0.82} />
          </mesh>,
        );
      }
    }

    // thicker raised asphalt — clear separation from grass (stops mobile z-fight pop)
    nodes.push(
      <mesh key={`${keyPrefix}-${i}`} position={[midX, y + 0.1, midZ]} rotation={[0, rotY, 0]} receiveShadow={shadow}>
        <boxGeometry args={[roadW, low ? 0.22 : 0.18, len + 0.35]} />
        <meshStandardMaterial
          map={low ? undefined : asphalt}
          color={kind === "main" ? "#5a616a" : "#484f58"}
          roughness={0.92}
          metalness={0.04}
          polygonOffset
          polygonOffsetFactor={-4}
          polygonOffsetUnits={-4}
        />
      </mesh>,
    );

    if (!low && kind === "main" && len > 8) {
      const dashCount = Math.floor(len / 6.5);
      for (let d = 0; d < dashCount; d++) {
        const t = (d + 0.5) / dashCount;
        nodes.push(
          <mesh
            key={`${keyPrefix}-dash-${i}-${d}`}
            position={[a[0] + dx * t, y + 0.22, a[1] + dz * t]}
            rotation={[0, rotY, 0]}
          >
            <boxGeometry args={[0.18, 0.025, 2.2]} />
            <meshStandardMaterial color="#f0e6b8" roughness={0.55} />
          </mesh>,
        );
      }
    }

    if (!low) {
      for (const side of [-1, 1]) {
        nodes.push(
          <mesh
            key={`${keyPrefix}-eline-${side}-${i}`}
            position={[midX + rightX * (roadW * 0.42 * side), y + 0.2, midZ + rightZ * (roadW * 0.42 * side)]}
            rotation={[0, rotY, 0]}
          >
            <boxGeometry args={[0.12, 0.02, len + 0.1]} />
            <meshStandardMaterial color="#e8e2d4" roughness={0.6} />
          </mesh>,
        );
      }
    }
  }
  return nodes;
}

export function Roads() {
  const low = useMemo(() => detectGfxQuality() === "low", []);
  const bounds = getCampusPlayBounds(low ? 90 : 120);
  const wall = useMemo(() => getCampusEnclosureBounds(), []);
  const asphalt = useMemo(() => {
    const t = getAsphaltEnvTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.2, 8);
    t.anisotropy = low ? 1 : 8;
    return t;
  }, [low]);
  const paver = useMemo(() => {
    const t = getPlazaTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2.5, 10);
    t.anisotropy = low ? 1 : 4;
    return t;
  }, [low]);

  const roads = useMemo(() => {
    const list = roadsJson as (RoadSegment & { zone?: string })[];
    const pad = low ? 40 : 100;
    return list
      .map((r) => {
        if (low && (r.highway === "curb" || (r.width ?? 0) < 2.5)) return null;
        const z = zoneOf(r);
        let pts = (r.points as [number, number][]).filter(
          (p) =>
            p[0] >= bounds.minX - pad &&
            p[0] <= bounds.maxX + pad &&
            p[1] >= bounds.minZ - pad &&
            p[1] <= bounds.maxZ + pad,
        );
        // vehicle asphalt never crosses into the walled campus
        if (z === "outer") {
          pts = clipOuterPoints(pts, wall);
        } else {
          // pedestrian paths stay inside / near campus green — drop wall-crossing stubs
          pts = pts.filter(([x, zz]) => insideWall(x, zz, wall, 8));
        }
        if (pts.length < 2) return null;
        return { ...r, points: pts, zone: z };
      })
      .filter(Boolean) as (RoadSegment & { zone?: string })[];
  }, [bounds.maxX, bounds.maxZ, bounds.minX, bounds.minZ, low, wall]);

  const endCaps = useMemo(() => {
    const caps: { x: number; z: number; r: number }[] = [];
    for (const r of roads) {
      if (zoneOf(r) !== "outer") continue;
      const pts = r.points as [number, number][];
      if (pts.length < 2) continue;
      const closed =
        (r as { closed?: boolean }).closed === true ||
        Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 5;
      if (closed) continue;
      const rW = Math.max(r.width, 8) * 0.85;
      caps.push({ x: pts[0][0], z: pts[0][1], r: rW });
      caps.push({ x: pts[pts.length - 1][0], z: pts[pts.length - 1][1], r: rW });
    }
    // ring corners already continuous — add soft bulbs at Emamiyeh/Yousefi far extents
    caps.push({ x: wall.maxX + 30, z: wall.maxZ + 30, r: 11 });
    caps.push({ x: wall.minX - 20, z: wall.maxZ + 30, r: 11 });
    caps.push({ x: wall.maxX + 30, z: wall.minZ - 20, r: 10 });
    return caps;
  }, [roads, wall.maxX, wall.maxZ, wall.minX, wall.minZ]);

  return (
    <group>
      {roads.map((r) => {
        const z = zoneOf(r);
        // inside campus: only footways (no car streets)
        if (z === "campus" && r.highway !== "footway" && r.highway !== "path") return null;
        const kind: "main" | "service" | "foot" =
          z === "campus" || r.highway === "footway"
            ? "foot"
            : r.highway === "secondary" || r.width >= 9
              ? "main"
              : "service";
        const w = Math.max(r.width, kind === "main" ? 10 : kind === "foot" ? 4 : 7);
        return (
          <group key={String(r.id)}>
            {segmentMeshes(r.points as [number, number][], w, 0.05, z, kind, asphalt, paver, String(r.id), low)}
          </group>
        );
      })}
      {/* cul-de-sac / junction bulbs so asphalt never ends as a hard cut */}
      {endCaps.map((c, i) => (
        <group key={`end-${i}`} position={[c.x, 0, c.z]}>
          <mesh position={[0, 0.04, 0]} receiveShadow>
            <cylinderGeometry args={[c.r, c.r, 0.12, 24]} />
            <meshStandardMaterial color="#3e434a" roughness={0.93} />
          </mesh>
          <mesh position={[0, 0.09, 0]} receiveShadow>
            <cylinderGeometry args={[c.r * 0.72, c.r * 0.72, 0.06, 20]} />
            <meshStandardMaterial map={low ? undefined : paver} color="#b8b2a6" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.18, 0]}>
            <cylinderGeometry args={[c.r * 0.28, c.r * 0.28, 0.2, 14]} />
            <meshStandardMaterial color="#2f6b4f" roughness={0.88} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
