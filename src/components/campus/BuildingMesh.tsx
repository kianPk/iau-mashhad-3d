"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Building } from "@/lib/types";
import { relativeFootprint } from "@/lib/geo";
import { simplifyFootprint } from "@/lib/simplifyPolygon";
import { useCampusStore } from "@/store/campusStore";
import { getFacadeTexture, getRoofTexture } from "./facadeTexture";
import { wallStyleFor } from "./facadeMaterials";

const BAY_M = 8;
const STONE = ["#cbb892", "#c4b49a", "#d0c0a4", "#bba889", "#cfc3ad", "#c2b190"];

/** World-space point the main door should face (engineering ↔ humanities). */
const ENTRANCE_AIM: Record<string, [number, number]> = {
  engineering: [8.8, 5.7], // toward Humanities (north)
  humanities: [-0.6, 127.5], // toward Engineering (south)
};

type Entrance = {
  pos: [number, number, number];
  rotY: number;
};

type Prep = {
  centroid: [number, number];
  labelY: number;
  plinthGeom: THREE.BufferGeometry;
  floorGeom: THREE.BufferGeometry;
  wallsGeom: THREE.BufferGeometry;
  roofGeom: THREE.BufferGeometry;
  parapetGeom: THREE.BufferGeometry;
  roofEquip: { key: string; pos: [number, number, number]; size: [number, number, number]; color: string }[];
  entrance: Entrance | null;
  stone: string;
  floors: number;
};

function signedArea(pts: [number, number][]) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i];
    const [x2, z2] = pts[(i + 1) % pts.length];
    a += x1 * z2 - x2 * z1;
  }
  return a * 0.5;
}

/**
 * Shape XY → Extrude → rotateX(-PI/2) maps (x,y) → (x, height, -y).
 * Pass y = -z so final world Z matches footprint z.
 */
function makeShape(pts: [number, number][]) {
  const shape = new THREE.Shape();
  pts.forEach(([x, z], i) => {
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  shape.closePath();
  return shape;
}

/** Thin wall; nx/nz = true outward. Facade UVs on outer face. */
function wallSlab(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  y0: number,
  y1: number,
  outward: number,
  thickness: number,
  nx: number,
  nz: number,
): THREE.BufferGeometry {
  const dx = bx - ax;
  const dz = bz - az;
  const len = Math.hypot(dx, dz);
  const tx = dx / len;
  const tz = dz / len;

  const ox = nx * outward;
  const oz = nz * outward;
  const hx = nx * (outward - thickness);
  const hz = nz * (outward - thickness);

  const o0: [number, number, number] = [ax + ox, y0, az + oz];
  const o1: [number, number, number] = [bx + ox, y0, bz + oz];
  const o2: [number, number, number] = [bx + ox, y1, bz + oz];
  const o3: [number, number, number] = [ax + ox, y1, az + oz];
  const i0: [number, number, number] = [ax + hx, y0, az + hz];
  const i1: [number, number, number] = [bx + hx, y0, bz + hz];
  const i2: [number, number, number] = [bx + hx, y1, bz + hz];
  const i3: [number, number, number] = [ax + hx, y1, az + hz];

  const uMax = len / BAY_M;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  let v = 0;

  const pushFace = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number],
    n: [number, number, number],
    ua: [number, number],
    ub: [number, number],
    uc: [number, number],
    ud: [number, number],
  ) => {
    positions.push(...a, ...b, ...c, ...d);
    normals.push(...n, ...n, ...n, ...n);
    uvs.push(...ua, ...ub, ...uc, ...ud);
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    v += 4;
  };

  // outer: winding o0→o3→o2→o1 so front-face faces outward (matches nx,nz)
  pushFace(o0, o3, o2, o1, [nx, 0, nz], [0, 0], [0, 1], [uMax, 1], [uMax, 0]);
  // inner
  pushFace(i0, i1, i2, i3, [-nx, 0, -nz], [0, 0], [0, 0], [0, 0], [0, 0]);
  // bottom / top / ends
  pushFace(o0, o1, i1, i0, [0, -1, 0], [0, 0], [0, 0], [0, 0], [0, 0]);
  pushFace(o3, i3, i2, o2, [0, 1, 0], [0, 0], [0, 0], [0, 0], [0, 0]);
  pushFace(o0, i0, i3, o3, [-tx, 0, -tz], [0, 0], [0, 0], [0, 0], [0, 0]);
  pushFace(o1, o2, i2, i1, [tx, 0, tz], [0, 0], [0, 0], [0, 0], [0, 0]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function boxAt(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, rotY: number) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

function prepBuilding(building: Building): Prep {
  const simplified = simplifyFootprint(building.footprint, 1.6);
  const { local, centroid } = relativeFootprint(simplified);
  const pts = local as [number, number][];
  const shape = makeShape(pts);
  const ccw = signedArea(pts) > 0;
  const seed = building.osmId || 1;
  const stone = STONE[seed % STONE.length];
  const floors = Math.max(2, Math.min(8, building.floors || Math.round(building.height / 3.5)));

  const plinthH = 0.65;
  const wallH = Math.max(building.height - plinthH - 0.35, 5);
  const roofThick = 0.42;
  const parapetH = 0.8;
  const roofY = plinthH + wallH;

  // no solid extruded body — only facade slabs (avoids windows buried in volume)
  const WALL_OUT = 0.28;
  const WALL_THICK = 0.3;
  const CORNER_OVERLAP = 0.2;

  const plinth = new THREE.ExtrudeGeometry(shape, { depth: plinthH, bevelEnabled: false });
  plinth.rotateX(-Math.PI / 2);
  plinth.scale(1.02, 1, 1.02);

  // interior floor only (not a full-height volume that covers facades)
  const floor = new THREE.ExtrudeGeometry(shape, { depth: 0.18, bevelEnabled: false });
  floor.rotateX(-Math.PI / 2);
  floor.translate(0, plinthH, 0);
  floor.scale(0.92, 1, 0.92);

  // expand footprint to outer wall face so roof sits flush on walls
  const roofPts: [number, number][] = pts.map((p, i) => {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const next = pts[(i + 1) % pts.length];
    const e1x = p[0] - prev[0];
    const e1z = p[1] - prev[1];
    const e2x = next[0] - p[0];
    const e2z = next[1] - p[1];
    const l1 = Math.hypot(e1x, e1z) || 1;
    const l2 = Math.hypot(e2x, e2z) || 1;
    // outward for CCW edges ending/starting at p
    let n1x = e1z / l1;
    let n1z = -e1x / l1;
    let n2x = e2z / l2;
    let n2z = -e2x / l2;
    if (!ccw) {
      n1x = -n1x;
      n1z = -n1z;
      n2x = -n2x;
      n2z = -n2z;
    }
    const nx = n1x + n2x;
    const nz = n1z + n2z;
    const nl = Math.hypot(nx, nz) || 1;
    return [p[0] + (nx / nl) * WALL_OUT, p[1] + (nz / nl) * WALL_OUT] as [number, number];
  });
  const roofShape = makeShape(roofPts);
  const roofSlab = new THREE.ExtrudeGeometry(roofShape, { depth: roofThick, bevelEnabled: false });
  roofSlab.rotateX(-Math.PI / 2);
  roofSlab.translate(0, roofY - 0.02, 0);
  {
    const pos = roofSlab.attributes.position;
    const uv = roofSlab.attributes.uv;
    let minX = Infinity,
      maxX = -Infinity,
      minZ = Infinity,
      maxZ = -Infinity;
    for (let i = 0; i < pos.count; i++) {
      minX = Math.min(minX, pos.getX(i));
      maxX = Math.max(maxX, pos.getX(i));
      minZ = Math.min(minZ, pos.getZ(i));
      maxZ = Math.max(maxZ, pos.getZ(i));
    }
    const sx = Math.max(maxX - minX, 0.001);
    const sz = Math.max(maxZ - minZ, 0.001);
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, ((pos.getX(i) - minX) / sx) * (sx / 8), ((pos.getZ(i) - minZ) / sz) * (sz / 8));
    }
    uv.needsUpdate = true;
  }

  const wallParts: THREE.BufferGeometry[] = [];
  const parapets: THREE.BufferGeometry[] = [];

  let bestEntrance: { score: number; midX: number; midZ: number; nx: number; nz: number; rotY: number } | null =
    null;

  for (let i = 0; i < pts.length; i++) {
    let ax = pts[i][0];
    let az = pts[i][1];
    let bx = pts[(i + 1) % pts.length][0];
    let bz = pts[(i + 1) % pts.length][1];

    // walk CCW so left = interior
    if (!ccw) {
      const t0 = ax;
      const t1 = az;
      ax = bx;
      az = bz;
      bx = t0;
      bz = t1;
    }

    const dx = bx - ax;
    const dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len < 2.0) continue;

    // outward for CCW in XZ (Y-up): right of directed edge
    const nx = dz / len;
    const nz = -dx / len;
    const tx = dx / len;
    const tz = dz / len;
    const rotY = Math.atan2(nx, nz);
    const midX = (ax + bx) / 2;
    const midZ = (az + bz) / 2;

    // extend past corners so slabs meet without gaps
    const eax = ax - tx * CORNER_OVERLAP;
    const eaz = az - tz * CORNER_OVERLAP;
    const ebx = bx + tx * CORNER_OVERLAP;
    const ebz = bz + tz * CORNER_OVERLAP;

    wallParts.push(wallSlab(eax, eaz, ebx, ebz, plinthH, plinthH + wallH + 0.08, WALL_OUT, WALL_THICK, nx, nz));

    parapets.push(
      boxAt(
        midX + nx * (WALL_OUT - 0.04),
        roofY + roofThick + parapetH / 2,
        midZ + nz * (WALL_OUT - 0.04),
        len + 0.06,
        parapetH,
        0.3,
        rotY,
      ),
    );

    // Prefer entrance facing a paired building when configured
    // (engineering ↔ humanities face each other across the north plaza).
    const aimWorld = ENTRANCE_AIM[building.id];
    let score = len;
    if (aimWorld) {
      const aimLocalX = aimWorld[0] - centroid[0];
      const aimLocalZ = aimWorld[1] - centroid[1];
      const al = Math.hypot(aimLocalX, aimLocalZ) || 1;
      const axn = aimLocalX / al;
      const azn = aimLocalZ / al;
      // outward normal aligned with aim direction
      const align = Math.max(0, nx * axn + nz * azn);
      score = len * (0.35 + align * 4.5);
    } else {
      const faceSouth = Math.max(0, nz);
      score = len * (1 + faceSouth * 3);
    }
    if (len >= 5.5 && (!bestEntrance || score > bestEntrance.score)) {
      bestEntrance = { score, midX, midZ, nx, nz, rotY };
    }
  }

  const xs = pts.map((p) => p[0]);
  const zs = pts.map((p) => p[1]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const inset = 4;
  const roofEquip: Prep["roofEquip"] = [];
  if (maxX - minX > 12 && maxZ - minZ > 12) {
    (
      [
        [0.3, 0.35, 2.8, 1.35, 2.2, "#6a7380"],
        [0.65, 0.55, 2.3, 1.1, 1.8, "#757e88"],
        [0.48, 0.72, 1.6, 0.8, 1.5, "#868078"],
      ] as const
    ).forEach((s, i) => {
      roofEquip.push({
        key: `eq-${i}`,
        pos: [
          minX + inset + (maxX - minX - inset * 2) * s[0],
          roofY + roofThick + s[3] / 2 + 0.1,
          minZ + inset + (maxZ - minZ - inset * 2) * s[1],
        ],
        size: [s[2], s[3], s[4]],
        color: s[5],
      });
    });
  }

  // doors on all notable buildings (priority>=30) so campus has clear entrances
  const wantDoor = (building.priority ?? 0) >= 30 || !!building.hasInterior;
  let entrance: Entrance | null = null;
  if (wantDoor && bestEntrance) {
    const e = bestEntrance;
    entrance = {
      pos: [e.midX + e.nx * (WALL_OUT + 0.2), 0, e.midZ + e.nz * (WALL_OUT + 0.2)],
      rotY: e.rotY,
    };
  }

  return {
    centroid,
    labelY: building.height + 5.5,
    plinthGeom: plinth,
    floorGeom: floor,
    wallsGeom: wallParts.length ? mergeGeometries(wallParts, false)! : new THREE.BoxGeometry(0.01, 0.01, 0.01),
    roofGeom: roofSlab,
    parapetGeom: parapets.length ? mergeGeometries(parapets, false)! : new THREE.BoxGeometry(0.01, 0.01, 0.01),
    roofEquip,
    entrance,
    stone,
    floors,
  };
}

function EntranceDoor({ entrance }: { entrance: Entrance }) {
  const { pos, rotY } = entrance;
  return (
    <group position={pos} rotation={[0, rotY, 0]}>
      {/* wide steps */}
      <mesh position={[0, 0.1, 1.6]} castShadow receiveShadow>
        <boxGeometry args={[7.2, 0.22, 2.4]} />
        <meshStandardMaterial color="#9a9388" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.28, 1.05]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 0.22, 1.5]} />
        <meshStandardMaterial color="#a8a197" roughness={0.88} />
      </mesh>

      {/* stone portal flush with facade */}
      <mesh position={[0, 2.6, -0.05]} castShadow>
        <boxGeometry args={[6.2, 5.2, 0.55]} />
        <meshStandardMaterial color="#e8e2d6" roughness={0.7} />
      </mesh>
      <mesh position={[0, 2.45, 0.2]}>
        <boxGeometry args={[4.4, 4.6, 0.35]} />
        <meshStandardMaterial color="#1e242c" roughness={0.85} />
      </mesh>

      {/* double doors */}
      <mesh position={[-1.0, 2.0, 0.4]} castShadow>
        <boxGeometry args={[1.85, 3.7, 0.14]} />
        <meshStandardMaterial color="#2f4f6e" metalness={0.22} roughness={0.38} />
      </mesh>
      <mesh position={[1.0, 2.0, 0.4]} castShadow>
        <boxGeometry args={[1.85, 3.7, 0.14]} />
        <meshStandardMaterial color="#2f4f6e" metalness={0.22} roughness={0.38} />
      </mesh>
      <mesh position={[-1.0, 2.55, 0.5]}>
        <boxGeometry args={[1.35, 1.7, 0.05]} />
        <meshStandardMaterial color="#8eb8d4" roughness={0.15} metalness={0.3} />
      </mesh>
      <mesh position={[1.0, 2.55, 0.5]}>
        <boxGeometry args={[1.35, 1.7, 0.05]} />
        <meshStandardMaterial color="#8eb8d4" roughness={0.15} metalness={0.3} />
      </mesh>
      <mesh position={[-0.2, 1.85, 0.52]}>
        <boxGeometry args={[0.1, 0.42, 0.1]} />
        <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh position={[0.2, 1.85, 0.52]}>
        <boxGeometry args={[0.1, 0.42, 0.1]} />
        <meshStandardMaterial color="#c9a227" metalness={0.8} roughness={0.25} />
      </mesh>

      {/* canopy + columns */}
      <mesh position={[0, 5.0, 1.5]} castShadow>
        <boxGeometry args={[7.5, 0.22, 3.4]} />
        <meshStandardMaterial color="#d8d2c6" metalness={0.15} roughness={0.5} />
      </mesh>
      <mesh position={[-2.9, 2.55, 2.7]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 5.0, 10]} />
        <meshStandardMaterial color="#4f555c" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[2.9, 2.55, 2.7]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 5.0, 10]} />
        <meshStandardMaterial color="#4f555c" metalness={0.5} roughness={0.4} />
      </mesh>
    </group>
  );
}

export function BuildingMesh({ building }: { building: Building }) {
  const selected = useCampusStore((s) => s.selectedBuildingId === building.id);
  const hovered = useCampusStore((s) => s.hoveredBuildingId === building.id);
  const nightFactor = useCampusStore((s) => s.nightFactor);
  const hoverBuilding = useCampusStore((s) => s.hoverBuilding);
  const selectBuilding = useCampusStore((s) => s.selectBuilding);

  const data = useMemo(() => prepBuilding(building), [building]);
  const seed = building.osmId || 1;
  const style = wallStyleFor(seed);
  // Canvas facades only — no Suspense texture stack on first paint
  const facade = useMemo(
    () => getFacadeTexture(data.stone, seed % 21, data.floors),
    [data.stone, data.floors, seed],
  );
  const roofMap = useMemo(() => getRoofTexture(seed % 8), [seed]);

  const highlight = selected || hovered;
  const important = (building.priority ?? 0) >= 40;
  const cast = important || highlight;
  const wallEmissive = highlight ? 0.1 : nightFactor * 0.45;
  const wallEmissiveColor = highlight ? "#b8922a" : nightFactor > 0.2 ? "#ffd090" : "#000000";
  const tint =
    style === "brick" ? "#c4a090" : style === "trim" ? "#d8d0c4" : style === "plaster" ? data.stone : "#ffffff";

  const onOver = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    hoverBuilding(building.id);
    document.body.style.cursor = "pointer";
  };
  const onOut = () => {
    hoverBuilding(null);
    document.body.style.cursor = "auto";
  };
  const onClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    selectBuilding(building.id);
  };

  return (
    <group position={[data.centroid[0], 0, data.centroid[1]]}>
      <mesh geometry={data.plinthGeom} castShadow={cast} receiveShadow onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
        <meshStandardMaterial color="#5a544a" roughness={0.95} />
      </mesh>

      <mesh geometry={data.floorGeom} receiveShadow onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
        <meshStandardMaterial color="#6a655c" roughness={0.95} />
      </mesh>

      <mesh geometry={data.wallsGeom} castShadow={cast} receiveShadow onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
        <meshStandardMaterial
          map={facade}
          color={tint}
          roughness={0.55}
          metalness={0.03}
          emissive={wallEmissiveColor}
          emissiveIntensity={wallEmissive}
        />
      </mesh>

      <mesh geometry={data.roofGeom} castShadow={cast} receiveShadow onPointerOver={onOver} onPointerOut={onOut} onClick={onClick}>
        <meshStandardMaterial
          map={roofMap}
          color="#b0aaa0"
          roughness={0.88}
          emissive={highlight ? "#c9a227" : "#000000"}
          emissiveIntensity={highlight ? 0.08 : 0}
        />
      </mesh>

      <mesh geometry={data.parapetGeom} castShadow={cast}>
        <meshStandardMaterial color="#9a9184" roughness={0.8} />
      </mesh>

      {data.roofEquip.map((p) => (
        <mesh key={p.key} position={p.pos} castShadow={cast}>
          <boxGeometry args={p.size} />
          <meshStandardMaterial color={p.color} metalness={0.4} roughness={0.42} />
        </mesh>
      ))}

      {data.entrance && <EntranceDoor entrance={data.entrance} />}

      {important && (
        <Html
          position={[0, data.labelY, 0]}
          center
          distanceFactor={48}
          zIndexRange={[50, 0]}
          pointerEvents="none"
          style={{ pointerEvents: "none" }}
        >
          <div className={`campus-label is-main ${highlight ? "is-on" : ""}`}>
            <strong>{building.nameFa}</strong>
            {building.faculty ? <span>{building.faculty}</span> : null}
          </div>
        </Html>
      )}
    </group>
  );
}
