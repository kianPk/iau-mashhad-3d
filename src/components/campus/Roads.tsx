"use client";

import { useMemo, type ReactNode } from "react";
import * as THREE from "three";
import roadsJson from "../../../content/campus/roads.json";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";
import type { RoadSegment } from "@/lib/types";
import { getAsphaltEnvTexture, getPlazaTexture } from "./envTextures";
import { getCampusEnclosureBounds } from "./CampusEnclosure";
import { pitchExclusionPad } from "./FootballPitch";

type Zone = "outer" | "campus";

function zoneOf(r: RoadSegment & { zone?: string }): Zone {
  if (r.zone === "outer" || r.zone === "campus") return r.zone;
  if (r.highway === "footway" || r.highway === "path" || r.highway === "curb") return "campus";
  return "outer";
}

function insideWall(x: number, z: number, b: ReturnType<typeof getCampusEnclosureBounds>, pad = 1) {
  return x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad;
}

/** Keep outer polylines continuous — push leaked points just outside the wall instead of deleting. */
function clipOuterPoints(
  points: [number, number][],
  wall: ReturnType<typeof getCampusEnclosureBounds>,
): [number, number][] {
  const pad = 4;
  return points.map(([x, z]) => {
    if (!insideWall(x, z, wall, 2)) return [x, z] as [number, number];
    let nx = x;
    let nz = z;
    if (x > wall.minX && x < wall.maxX) {
      const toW = x - wall.minX;
      const toE = wall.maxX - x;
      nx = toW < toE ? wall.minX - pad : wall.maxX + pad;
    }
    if (z > wall.minZ && z < wall.maxZ) {
      const toN = z - wall.minZ;
      const toS = wall.maxZ - z;
      nz = toN < toS ? wall.minZ - pad : wall.maxZ + pad;
    }
    return [nx, nz] as [number, number];
  });
}

/** Soft asphalt disk that fills mitre gaps at polyline corners. */
function CornerPad({ x, z, r, color = "#4a515a" }: { x: number; z: number; r: number; color?: string }) {
  return (
    <mesh position={[x, 0.1, z]} receiveShadow>
      <cylinderGeometry args={[r, r, 0.2, 20]} />
      <meshStandardMaterial color={color} roughness={0.92} />
    </mesh>
  );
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
          // never let footways cut through the football pitch
          const pitch = pitchExclusionPad();
          pts = pts.filter(
            ([x, zz]) => !(x > pitch.minX && x < pitch.maxX && zz > pitch.minZ && zz < pitch.maxZ),
          );
        }
        if (pts.length < 2) return null;
        return { ...r, points: pts, zone: z };
      })
      .filter(Boolean) as (RoadSegment & { zone?: string })[];
  }, [bounds.maxX, bounds.maxZ, bounds.minX, bounds.minZ, low, wall]);

  /** Fill every outer-road corner so box segments never leave a triangular cut. */
  const cornerPads = useMemo(() => {
    const pads: { x: number; z: number; r: number; color: string }[] = [];
    const seen = new Set<string>();
    const push = (x: number, z: number, r: number, color: string) => {
      const k = `${x.toFixed(0)},${z.toFixed(0)}`;
      if (seen.has(k)) return;
      seen.add(k);
      pads.push({ x, z, r, color });
    };

    for (const r of roads) {
      if (zoneOf(r) !== "outer") continue;
      const pts = r.points as [number, number][];
      if (pts.length < 2) continue;
      const roadW = Math.max(r.width, 9);
      const color = r.highway === "secondary" || r.width >= 9 ? "#5a616a" : "#484f58";
      for (let i = 0; i < pts.length; i++) {
        const prev = pts[(i - 1 + pts.length) % pts.length];
        const cur = pts[i];
        const next = pts[(i + 1) % pts.length];
        const closed =
          (r as { closed?: boolean }).closed === true ||
          Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 5;
        if (!closed && (i === 0 || i === pts.length - 1)) {
          push(cur[0], cur[1], roadW * 0.72, color);
          continue;
        }
        const ax = cur[0] - prev[0];
        const az = cur[1] - prev[1];
        const bx = next[0] - cur[0];
        const bz = next[1] - cur[1];
        const la = Math.hypot(ax, az) || 1;
        const lb = Math.hypot(bx, bz) || 1;
        const dot = (ax / la) * (bx / lb) + (az / la) * (bz / lb);
        // pad turns and every vertex of closed rings for seamless asphalt
        if (dot < 0.92 || closed) push(cur[0], cur[1], roadW * 0.62, color);
      }
    }

    // ring / Emamiyeh / Yousefi intersection bulbs
    push(wall.maxX + 18, wall.maxZ + 18, 14, "#4a515a");
    push(wall.minX - 16, wall.maxZ + 18, 14, "#4a515a");
    push(wall.maxX + 18, wall.minZ - 16, 13, "#4a515a");
    push(wall.minX - 16, wall.minZ - 16, 13, "#4a515a");
    return pads;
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
      {cornerPads.map((c, i) => (
        <CornerPad key={`corner-${i}`} x={c.x} z={c.z} r={c.r} color={c.color} />
      ))}
    </group>
  );
}
