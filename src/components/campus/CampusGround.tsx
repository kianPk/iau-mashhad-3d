"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { useTexture } from "@react-three/drei";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";
import { asset } from "@/lib/basePath";
import { getDirtPathTexture } from "./envTextures";
import { RealShops } from "./RealShops";

/** Roads + real named shops only — no fake residential blocks. */
export function CitySurround({ b }: { b: ReturnType<typeof getCampusPlayBounds> }) {
  return (
    <group>
      {/* arterial roads as thick slabs — never coplanar with campus grass */}
      {[
        [b.cx, b.cz - Math.max(b.d, b.w) * 0.62, 900, 18],
        [b.cx, b.cz + Math.max(b.d, b.w) * 0.62, 900, 18],
        [b.cx - Math.max(b.d, b.w) * 0.62, b.cz, 18, 900],
        [b.cx + Math.max(b.d, b.w) * 0.62, b.cz, 18, 900],
      ].map(([x, z, sx, sz], i) => (
        <mesh key={`artery-${i}`} position={[x, -0.25, z]} receiveShadow>
          <boxGeometry args={[sx, 0.2, sz]} />
          <meshStandardMaterial color="#3a3f46" roughness={0.94} />
        </mesh>
      ))}

      <mesh position={[b.cx, -0.2, b.maxZ + 14]} receiveShadow>
        <boxGeometry args={[b.w + 80, 0.18, 14]} />
        <meshStandardMaterial color="#3e434a" roughness={0.93} />
      </mesh>
      <mesh position={[b.cx, -0.2, b.minZ - 14]} receiveShadow>
        <boxGeometry args={[b.w + 80, 0.18, 14]} />
        <meshStandardMaterial color="#3e434a" roughness={0.93} />
      </mesh>
      <mesh position={[b.maxX + 14, -0.2, b.cz]} receiveShadow>
        <boxGeometry args={[14, 0.18, b.d + 60]} />
        <meshStandardMaterial color="#3e434a" roughness={0.93} />
      </mesh>
      <mesh position={[b.minX - 14, -0.2, b.cz]} receiveShadow>
        <boxGeometry args={[14, 0.18, b.d + 60]} />
        <meshStandardMaterial color="#3e434a" roughness={0.93} />
      </mesh>

      <RealShops />
    </group>
  );
}

function prepMap(tex: THREE.Texture, repeatX: number, repeatY: number, anisotropy: number) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function CampusGround() {
  const low = useMemo(() => detectGfxQuality() === "low", []);
  const b = getCampusPlayBounds(85);
  const aniso = low ? 4 : 16;

  const [grassMap, plazaMap, asphaltMap] = useTexture([
    asset("/campus/textures/grass.jpg"),
    asset("/campus/textures/plaza.jpg"),
    asset("/campus/textures/asphalt.jpg"),
  ]);

  const grass = useMemo(
    () => prepMap(grassMap.clone(), b.w / 12, b.d / 12, aniso),
    [grassMap, b.w, b.d, aniso],
  );
  const plaza = useMemo(() => prepMap(plazaMap.clone(), 10, 10, aniso), [plazaMap, aniso]);
  const asphalt = useMemo(() => prepMap(asphaltMap.clone(), 36, 36, aniso), [asphaltMap, aniso]);
  const path = useMemo(() => {
    const t = getDirtPathTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 18);
    t.anisotropy = low ? 2 : 8;
    return t;
  }, [low]);

  // keep decorative dirt walks west/south of the football pitch (cx≈112, cz≈118)
  const paths = useMemo(
    () =>
      [
        [b.cx - 10, b.cz, 12, 110, 0],
        [b.cx - 55, b.cz + 10, 9, 80, 0.35],
        [b.cx - 5, b.cz - 40, 9, 70, -0.2],
        [b.cx + 5, b.cz + 75, 8, 55, 0.9],
      ] as [number, number, number, number, number][],
    [b.cx, b.cz],
  );

  const shadow = true;
  const circleSeg = low ? 32 : 48;

  return (
    <group>
      {/* deep urban base — well below everything else */}
      <mesh position={[b.cx, -0.55, b.cz]} receiveShadow={shadow}>
        <boxGeometry args={[b.w + 900, 0.4, b.d + 900]} />
        <meshStandardMaterial map={asphalt} color="#6a7078" roughness={0.96} />
      </mesh>

      {/* single solid campus lawn slab — no stacked transparent overlays */}
      <mesh position={[b.cx, -0.06, b.cz]} receiveShadow={shadow}>
        <boxGeometry args={[b.w + 40, 0.16, b.d + 40]} />
        <meshStandardMaterial map={grass} color="#6a9a5e" roughness={0.92} metalness={0} />
      </mesh>

      {/* raised dirt paths as boxes (avoids plane z-fight when orbiting) */}
      {paths.map(([x, z, w, len, rot], i) => (
        <mesh key={`path-${i}`} position={[x, 0.06, z]} rotation={[0, rot, 0]} receiveShadow={shadow}>
          <boxGeometry args={[w, 0.1, len]} />
          <meshStandardMaterial map={path} color="#d8ceb8" roughness={0.88} />
        </mesh>
      ))}

      {/* plazas as raised disks/boxes */}
      <mesh position={[b.cx, 0.08, b.cz]} receiveShadow={shadow}>
        <cylinderGeometry args={[Math.min(b.w, b.d) * 0.14, Math.min(b.w, b.d) * 0.14, 0.1, circleSeg]} />
        <meshStandardMaterial map={plaza} color="#e8e0d2" roughness={0.74} />
      </mesh>

      {[
        [b.cx - 42, b.cz + 55, 22],
        [b.cx + 58, b.cz - 28, 18],
        [b.cx - 72, b.cz - 48, 16],
      ].map(([x, z, r], i) => (
        <mesh key={`pl-${i}`} position={[x, 0.07, z]} receiveShadow={shadow}>
          <cylinderGeometry args={[r, r, 0.09, circleSeg]} />
          <meshStandardMaterial map={plaza} color="#ebe4d6" roughness={0.8} />
        </mesh>
      ))}

      {[
        [b.cx - 95, b.cz + 68, 26, 16],
        [b.cx + 28, b.cz - 88, 20, 12],
        [b.cx - 30, b.cz + 90, 18, 10],
        [b.cx + 55, b.cz - 55, 16, 12],
      ].map(([x, z, sx, sz], i) => (
        <group key={`bed-${i}`} position={[x, 0, z]}>
          <mesh position={[0, 0.12, 0]} receiveShadow={shadow}>
            <boxGeometry args={[sx, 0.24, sz]} />
            <meshStandardMaterial map={path} color="#6a5a48" roughness={0.88} />
          </mesh>
          <mesh position={[0, 0.28, 0]} receiveShadow={shadow}>
            <boxGeometry args={[sx - 0.7, 0.14, sz - 0.7]} />
            <meshStandardMaterial map={grass} color="#4a8a48" roughness={0.9} />
          </mesh>
        </group>
      ))}

      {[
        [b.cx - 20, b.cz + 10, 1.2, 40],
        [b.cx + 25, b.cz - 5, 1.2, 36],
        [b.cx + 5, b.cz + 35, 28, 1.2],
      ].map(([x, z, sx, sz], i) => (
        <mesh key={`hedge-${i}`} position={[x, 0.55, z]} castShadow={shadow} receiveShadow={shadow}>
          <boxGeometry args={[sx, 1.0, sz]} />
          <meshStandardMaterial map={grass} color="#2f6b3a" roughness={0.85} />
        </mesh>
      ))}

      {[
        [b.cx - 12, b.cz + 8, 0.4],
        [b.cx + 14, b.cz - 6, -0.6],
        [b.cx + 4, b.cz + 16, 1.2],
      ].map(([x, z, rot], i) => (
        <group key={`bench-${i}`} position={[x, 0, z]} rotation={[0, rot, 0]}>
          <mesh position={[0, 0.42, 0]} castShadow>
            <boxGeometry args={[2.4, 0.12, 0.55]} />
            <meshStandardMaterial color="#6a5a48" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.7, -0.22]} castShadow>
            <boxGeometry args={[2.4, 0.55, 0.1]} />
            <meshStandardMaterial color="#5a4a3a" roughness={0.82} />
          </mesh>
          <mesh position={[-1.0, 0.22, 0]}>
            <boxGeometry args={[0.12, 0.4, 0.5]} />
            <meshStandardMaterial color="#4a4038" roughness={0.85} />
          </mesh>
          <mesh position={[1.0, 0.22, 0]}>
            <boxGeometry args={[0.12, 0.4, 0.5]} />
            <meshStandardMaterial color="#4a4038" roughness={0.85} />
          </mesh>
        </group>
      ))}
    </group>
  );
}
