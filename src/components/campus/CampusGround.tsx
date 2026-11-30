"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";
import { getDirtPathTexture, getGrassTexture, getPlazaTexture } from "./envTextures";

/** Graphical 3D campus grounds — layers spaced to avoid mobile z-fight flicker. */
export function CampusGround() {
  const low = useMemo(() => detectGfxQuality() === "low", []);
  const b = getCampusPlayBounds(85);
  const grass = useMemo(() => {
    const t = getGrassTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set((b.w + 80) / 22, (b.d + 80) / 22);
    t.anisotropy = low ? 1 : 8;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    return t;
  }, [b.d, b.w, low]);
  const plaza = useMemo(() => {
    const t = getPlazaTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(10, 10);
    t.anisotropy = low ? 1 : 4;
    return t;
  }, [low]);
  const path = useMemo(() => {
    const t = getDirtPathTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 18);
    t.anisotropy = low ? 1 : 4;
    return t;
  }, [low]);

  const paths = useMemo(
    () =>
      (
        low
          ? [
              [b.cx, b.cz, 14, 120, 0],
              [b.cx - 50, b.cz + 20, 10, 90, 0.4],
            ]
          : [
              [b.cx, b.cz, 14, 120, 0],
              [b.cx - 50, b.cz + 20, 10, 90, 0.4],
              [b.cx + 45, b.cz - 15, 10, 100, -0.35],
              [b.cx + 10, b.cz + 60, 9, 70, 1.1],
            ]
      ) as [number, number, number, number, number][],
    [b.cx, b.cz, low],
  );

  const circleSeg = low ? 24 : 48;
  const shadow = !low;

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.5, b.cz]}>
        <planeGeometry args={[b.w + 220, b.d + 220]} />
        <meshStandardMaterial color="#2a3530" roughness={1} />
      </mesh>

      {/* grass base — no receiveShadow on mobile (shadow acne flicker) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0, b.cz]} receiveShadow={shadow}>
        <planeGeometry args={[b.w + 90, b.d + 90]} />
        <meshStandardMaterial map={grass} roughness={0.96} metalness={0} />
      </mesh>

      {paths.map(([x, z, w, len, rot], i) => (
        <mesh key={`path-${i}`} position={[x, 0.12, z]} rotation={[-Math.PI / 2, 0, rot]} receiveShadow={shadow}>
          <planeGeometry args={[w, len]} />
          <meshStandardMaterial
            map={path}
            color="#e0d6c4"
            roughness={0.9}
            depthWrite
            polygonOffset
            polygonOffsetFactor={-2}
            polygonOffsetUnits={-2}
          />
        </mesh>
      ))}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0.16, b.cz]} receiveShadow={shadow}>
        <circleGeometry args={[Math.min(b.w, b.d) * 0.15, circleSeg]} />
        <meshStandardMaterial
          map={plaza}
          roughness={0.78}
          polygonOffset
          polygonOffsetFactor={-3}
          polygonOffsetUnits={-3}
        />
      </mesh>

      {!low && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0.17, b.cz]}>
          <ringGeometry args={[Math.min(b.w, b.d) * 0.15, Math.min(b.w, b.d) * 0.15 + 1.2, circleSeg]} />
          <meshStandardMaterial color="#b8b0a2" roughness={0.85} />
        </mesh>
      )}

      {(low
        ? [[b.cx - 42, b.cz + 55, 24] as const]
        : ([
            [b.cx - 42, b.cz + 55, 24],
            [b.cx + 58, b.cz - 28, 20],
            [b.cx - 72, b.cz - 48, 18],
            [b.cx + 35, b.cz + 75, 16],
          ] as const)
      ).map(([x, z, r], i) => (
        <mesh key={`pl-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.15, z]} receiveShadow={shadow}>
          <circleGeometry args={[r, circleSeg]} />
          <meshStandardMaterial
            map={plaza}
            color="#ebe4d6"
            roughness={0.82}
            polygonOffset
            polygonOffsetFactor={-3}
            polygonOffsetUnits={-3}
          />
        </mesh>
      ))}

      {(low
        ? [[b.cx + 88, b.cz + 38, 22, 14] as const]
        : ([
            [b.cx + 88, b.cz + 38, 22, 14],
            [b.cx - 95, b.cz + 68, 26, 16],
            [b.cx + 28, b.cz - 88, 20, 12],
          ] as const)
      ).map(([x, z, sx, sz], i) => (
        <group key={`bed-${i}`} position={[x, 0, z]}>
          <mesh position={[0, 0.14, 0]} receiveShadow={shadow}>
            <boxGeometry args={[sx, 0.28, sz]} />
            <meshStandardMaterial color="#6a5a48" roughness={0.9} />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <boxGeometry args={[sx - 0.6, 0.12, sz - 0.6]} />
            <meshStandardMaterial color="#3a6e3a" roughness={0.95} />
          </mesh>
        </group>
      ))}

      {!low && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.25, b.cz]}>
          <ringGeometry args={[Math.max(b.w, b.d) * 0.55, Math.max(b.w, b.d) * 1.7, 64]} />
          <meshStandardMaterial color="#1a242c" roughness={1} />
        </mesh>
      )}
    </group>
  );
}
