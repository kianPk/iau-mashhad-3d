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
      {[
        [b.cx, b.cz - Math.max(b.d, b.w) * 0.62, 900, 18],
        [b.cx, b.cz + Math.max(b.d, b.w) * 0.62, 900, 18],
        [b.cx - Math.max(b.d, b.w) * 0.62, b.cz, 18, 900],
        [b.cx + Math.max(b.d, b.w) * 0.62, b.cz, 18, 900],
      ].map(([x, z, sx, sz], i) => (
        <mesh key={`artery-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, -0.18, z]} receiveShadow>
          <planeGeometry args={[sx, sz]} />
          <meshStandardMaterial color="#3a3f46" roughness={0.94} />
        </mesh>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.14, b.maxZ + 14]} receiveShadow>
        <planeGeometry args={[b.w + 80, 14]} />
        <meshStandardMaterial color="#3e434a" roughness={0.93} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.14, b.minZ - 14]} receiveShadow>
        <planeGeometry args={[b.w + 80, 14]} />
        <meshStandardMaterial color="#3e434a" roughness={0.93} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.maxX + 14, -0.14, b.cz]} receiveShadow>
        <planeGeometry args={[14, b.d + 60]} />
        <meshStandardMaterial color="#3e434a" roughness={0.93} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.minX - 14, -0.14, b.cz]} receiveShadow>
        <planeGeometry args={[14, b.d + 60]} />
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

  // secondary grass tint patches (varied lawn)
  const grassAlt = useMemo(() => {
    const t = grassMap.clone();
    return prepMap(t, b.w / 9, b.d / 9, aniso);
  }, [grassMap, b.w, b.d, aniso]);

  const paths = useMemo(
    () =>
      [
        [b.cx, b.cz, 14, 120, 0],
        [b.cx - 50, b.cz + 20, 10, 90, 0.4],
        [b.cx + 45, b.cz - 15, 10, 100, -0.35],
        [b.cx + 10, b.cz + 60, 9, 70, 1.1],
      ] as [number, number, number, number, number][],
    [b.cx, b.cz],
  );

  const shadow = true;
  const circleSeg = low ? 32 : 48;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.35, b.cz]} receiveShadow={shadow}>
        <planeGeometry args={[b.w + 900, b.d + 900]} />
        <meshStandardMaterial map={asphalt} color="#6a7078" roughness={0.96} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.12, b.cz]} receiveShadow={shadow}>
        <ringGeometry args={[Math.max(b.w, b.d) * 0.52, Math.max(b.w, b.d) * 0.72, 64]} />
        <meshStandardMaterial map={asphalt} color="#4a4f56" roughness={0.93} />
      </mesh>

      {/* main lawn */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0, b.cz]} receiveShadow={shadow}>
        <planeGeometry args={[b.w + 40, b.d + 40]} />
        <meshStandardMaterial map={grass} color="#6a9a5e" roughness={0.92} metalness={0} />
      </mesh>

      {/* soft darker lawn patches for depth */}
      {[
        [b.cx - 55, b.cz + 30, 48, 36],
        [b.cx + 62, b.cz - 40, 40, 32],
        [b.cx - 20, b.cz - 70, 36, 28],
        [b.cx + 35, b.cz + 75, 42, 30],
      ].map(([x, z, sx, sz], i) => (
        <mesh
          key={`lawn-${i}`}
          rotation={[-Math.PI / 2, 0, (i % 2) * 0.4]}
          position={[x, 0.02, z]}
          receiveShadow={shadow}
        >
          <planeGeometry args={[sx, sz]} />
          <meshStandardMaterial
            map={grassAlt}
            color={i % 2 ? "#5a8a52" : "#7aaa68"}
            roughness={0.93}
            transparent
            opacity={0.55}
            depthWrite={false}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
      ))}

      {paths.map(([x, z, w, len, rot], i) => (
        <mesh key={`path-${i}`} position={[x, 0.12, z]} rotation={[-Math.PI / 2, 0, rot]} receiveShadow={shadow}>
          <planeGeometry args={[w, len]} />
          <meshStandardMaterial
            map={path}
            color="#d8ceb8"
            roughness={0.88}
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0.16, b.cz]} receiveShadow={shadow}>
        <circleGeometry args={[Math.min(b.w, b.d) * 0.14, circleSeg]} />
        <meshStandardMaterial
          map={plaza}
          color="#e8e0d2"
          roughness={0.74}
          polygonOffset
          polygonOffsetFactor={-3}
          polygonOffsetUnits={-3}
        />
      </mesh>

      {[
        [b.cx - 42, b.cz + 55, 22],
        [b.cx + 58, b.cz - 28, 18],
        [b.cx - 72, b.cz - 48, 16],
      ].map(([x, z, r], i) => (
        <mesh key={`pl-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.15, z]} receiveShadow={shadow}>
          <circleGeometry args={[r, circleSeg]} />
          <meshStandardMaterial
            map={plaza}
            color="#ebe4d6"
            roughness={0.8}
            polygonOffset
            polygonOffsetFactor={-3}
            polygonOffsetUnits={-3}
          />
        </mesh>
      ))}

      {/* flower / shrub beds with textured soil + grass top */}
      {[
        [b.cx + 88, b.cz + 38, 22, 14],
        [b.cx - 95, b.cz + 68, 26, 16],
        [b.cx + 28, b.cz - 88, 20, 12],
        [b.cx - 30, b.cz + 90, 18, 10],
        [b.cx + 70, b.cz + 70, 16, 12],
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
