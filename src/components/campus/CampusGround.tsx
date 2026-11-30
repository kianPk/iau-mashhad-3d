"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { getDirtPathTexture, getGrassTexture, getPlazaTexture } from "./envTextures";

/** Graphical 3D campus grounds — no flat green discs (they z-fight from top view). */
export function CampusGround() {
  const b = getCampusPlayBounds(85);
  const grass = useMemo(() => {
    const t = getGrassTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set((b.w + 80) / 22, (b.d + 80) / 22);
    t.anisotropy = 16;
    return t;
  }, [b.d, b.w]);
  const plaza = useMemo(() => {
    const t = getPlazaTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 10);
    t.anisotropy = 12;
    return t;
  }, []);
  const path = useMemo(() => {
    const t = getDirtPathTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 18);
    return t;
  }, []);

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

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.4, b.cz]} receiveShadow>
        <planeGeometry args={[b.w + 220, b.d + 220]} />
        <meshStandardMaterial color="#2a3530" roughness={1} />
      </mesh>

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0, b.cz]} receiveShadow>
        <planeGeometry args={[b.w + 90, b.d + 90]} />
        <meshStandardMaterial map={grass} roughness={0.96} metalness={0} />
      </mesh>

      {paths.map(([x, z, w, len, rot], i) => (
        <mesh key={`path-${i}`} position={[x, 0.06, z]} rotation={[-Math.PI / 2, 0, rot]} receiveShadow>
          <planeGeometry args={[w, len]} />
          <meshStandardMaterial
            map={path}
            color="#e0d6c4"
            roughness={0.9}
            polygonOffset
            polygonOffsetFactor={-1}
            polygonOffsetUnits={-1}
          />
        </mesh>
      ))}

      {/* plazas as slight raised discs — high enough to avoid grass z-fight */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0.08, b.cz]} receiveShadow>
        <circleGeometry args={[Math.min(b.w, b.d) * 0.15, 64]} />
        <meshStandardMaterial map={plaza} roughness={0.78} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0.09, b.cz]}>
        <ringGeometry args={[Math.min(b.w, b.d) * 0.15, Math.min(b.w, b.d) * 0.15 + 1.2, 64]} />
        <meshStandardMaterial color="#b8b0a2" roughness={0.85} />
      </mesh>

      {[
        [b.cx - 42, b.cz + 55, 24],
        [b.cx + 58, b.cz - 28, 20],
        [b.cx - 72, b.cz - 48, 18],
        [b.cx + 35, b.cz + 75, 16],
      ].map(([x, z, r], i) => (
        <group key={`pl-${i}`}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.07, z]} receiveShadow>
            <circleGeometry args={[r, 48]} />
            <meshStandardMaterial
              map={plaza}
              color="#ebe4d6"
              roughness={0.82}
              polygonOffset
              polygonOffsetFactor={-2}
              polygonOffsetUnits={-2}
            />
          </mesh>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.08, z]}>
            <ringGeometry args={[r, r + 0.9, 48]} />
            <meshStandardMaterial color="#aea79a" roughness={0.88} />
          </mesh>
        </group>
      ))}

      {/* rectangular planting beds (not flat green circles — those flicker from above) */}
      {[
        [b.cx + 88, b.cz + 38, 22, 14],
        [b.cx - 95, b.cz + 68, 26, 16],
        [b.cx + 28, b.cz - 88, 20, 12],
      ].map(([x, z, sx, sz], i) => (
        <group key={`bed-${i}`} position={[x, 0, z]}>
          <mesh position={[0, 0.12, 0]} receiveShadow>
            <boxGeometry args={[sx, 0.24, sz]} />
            <meshStandardMaterial color="#6a5a48" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.28, 0]} receiveShadow>
            <boxGeometry args={[sx - 0.6, 0.12, sz - 0.6]} />
            <meshStandardMaterial color="#3a6e3a" roughness={0.95} />
          </mesh>
        </group>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.2, b.cz]}>
        <ringGeometry args={[Math.max(b.w, b.d) * 0.55, Math.max(b.w, b.d) * 1.7, 80]} />
        <meshStandardMaterial color="#1a242c" roughness={1} />
      </mesh>
    </group>
  );
}
