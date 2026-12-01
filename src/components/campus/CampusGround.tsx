"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";
import { getAsphaltEnvTexture, getDirtPathTexture, getGrassTexture, getPlazaTexture } from "./envTextures";

/** Dense urban fabric outside campus — asphalt streets + mid-rise blocks, not endless grass. */
function CitySurround({ b }: { b: ReturnType<typeof getCampusPlayBounds> }) {
  const { blocks, trees, lots } = useMemo(() => {
    const blocks: { x: number; z: number; w: number; d: number; h: number; color: string }[] = [];
    const trees: [number, number, number][] = [];
    const lots: { x: number; z: number; w: number; d: number }[] = [];
    let s = 91;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };
    const colors = ["#d8d0c4", "#cfc7ba", "#e2dcd0", "#b8b2a6", "#ddd6ca", "#c4bdb0", "#c9c2b4", "#ebe4d8"];
    for (let ix = -5; ix <= 5; ix++) {
      for (let iz = -5; iz <= 5; iz++) {
        if (Math.abs(ix) < 2 && Math.abs(iz) < 2) continue;
        const x = b.cx + ix * 88 + (rnd() - 0.5) * 14;
        const z = b.cz + iz * 88 + (rnd() - 0.5) * 14;
        if (x > b.minX - 20 && x < b.maxX + 20 && z > b.minZ - 20 && z < b.maxZ + 20) continue;
        const w = 24 + rnd() * 38;
        const d = 20 + rnd() * 32;
        const h = 7 + rnd() * 26;
        blocks.push({ x, z, w, d, h, color: colors[Math.floor(rnd() * colors.length)] });
        if (rnd() > 0.45) {
          lots.push({ x: x + w * 0.55 + 8, z, w: 14 + rnd() * 10, d: 10 + rnd() * 8 });
        }
        if (rnd() > 0.35) {
          trees.push([x - w * 0.55 - 4, z + (rnd() - 0.5) * d, 0.7 + rnd() * 0.4]);
        }
      }
    }
    return { blocks, trees, lots };
  }, [b.cx, b.cz, b.maxX, b.maxZ, b.minX, b.minZ]);

  return (
    <group>
      {/* arterial roads outside campus */}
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

      {lots.map((lot, i) => (
        <mesh key={`lot-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[lot.x, -0.2, lot.z]} receiveShadow>
          <planeGeometry args={[lot.w, lot.d]} />
          <meshStandardMaterial color="#4a4f56" roughness={0.95} />
        </mesh>
      ))}

      {blocks.map((bl, i) => (
        <group key={i} position={[bl.x, 0, bl.z]}>
          <mesh position={[0, bl.h / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[bl.w, bl.h, bl.d]} />
            <meshStandardMaterial color={bl.color} roughness={0.86} />
          </mesh>
          <mesh position={[0, bl.h + 0.15, 0]}>
            <boxGeometry args={[bl.w + 0.4, 0.3, bl.d + 0.4]} />
            <meshStandardMaterial color="#8a8478" roughness={0.9} />
          </mesh>
          {Array.from({ length: Math.max(2, Math.floor(bl.h / 3.8)) }).map((_, row) => (
            <group key={row}>
              <mesh position={[0, 2.0 + row * 3.5, bl.d / 2 + 0.04]}>
                <boxGeometry args={[bl.w * 0.78, 1.05, 0.07]} />
                <meshStandardMaterial color="#6aa8c8" transparent opacity={0.5} metalness={0.35} roughness={0.18} />
              </mesh>
              <mesh position={[bl.w / 2 + 0.04, 2.0 + row * 3.5, 0]}>
                <boxGeometry args={[0.07, 1.05, bl.d * 0.72]} />
                <meshStandardMaterial color="#5a98b8" transparent opacity={0.4} metalness={0.3} roughness={0.22} />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {trees.map(([x, z, sc], i) => (
        <group key={`ct-${i}`} position={[x, 0, z]} scale={sc}>
          <mesh position={[0, 1.1, 0]} castShadow>
            <cylinderGeometry args={[0.15, 0.22, 2.2, 6]} />
            <meshStandardMaterial color="#4a3224" roughness={0.92} />
          </mesh>
          <mesh position={[0, 2.8, 0]} castShadow>
            <icosahedronGeometry args={[1.2, 0]} />
            <meshStandardMaterial color="#2d6b38" roughness={0.8} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function CampusGround() {
  const low = useMemo(() => detectGfxQuality() === "low", []);
  const b = getCampusPlayBounds(85);
  const grass = useMemo(() => {
    const t = getGrassTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(b.w / 18, b.d / 18);
    t.anisotropy = low ? 2 : 8;
    return t;
  }, [b.d, b.w, low]);
  const plaza = useMemo(() => {
    const t = getPlazaTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(8, 8);
    t.anisotropy = low ? 2 : 6;
    return t;
  }, [low]);
  const path = useMemo(() => {
    const t = getDirtPathTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 16);
    return t;
  }, []);
  const asphalt = useMemo(() => {
    const t = getAsphaltEnvTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(28, 28);
    t.anisotropy = low ? 2 : 6;
    return t;
  }, [low]);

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
      {/* far city ground — asphalt / dusty urban, NOT endless grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.35, b.cz]} receiveShadow={shadow}>
        <planeGeometry args={[b.w + 900, b.d + 900]} />
        <meshStandardMaterial map={asphalt} color="#5a5f66" roughness={0.95} />
      </mesh>

      {/* ring of darker street around campus */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.12, b.cz]} receiveShadow={shadow}>
        <ringGeometry args={[Math.max(b.w, b.d) * 0.52, Math.max(b.w, b.d) * 0.72, 64]} />
        <meshStandardMaterial color="#3e434a" roughness={0.92} />
      </mesh>

      <CitySurround b={b} />

      {/* campus green core only */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0, b.cz]} receiveShadow={shadow}>
        <planeGeometry args={[b.w + 40, b.d + 40]} />
        <meshStandardMaterial map={grass} roughness={0.94} metalness={0} />
      </mesh>

      {paths.map(([x, z, w, len, rot], i) => (
        <mesh key={`path-${i}`} position={[x, 0.12, z]} rotation={[-Math.PI / 2, 0, rot]} receiveShadow={shadow}>
          <planeGeometry args={[w, len]} />
          <meshStandardMaterial
            map={path}
            color="#e0d6c4"
            roughness={0.9}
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
          roughness={0.78}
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
            roughness={0.82}
            polygonOffset
            polygonOffsetFactor={-3}
            polygonOffsetUnits={-3}
          />
        </mesh>
      ))}

      {[
        [b.cx + 88, b.cz + 38, 22, 14],
        [b.cx - 95, b.cz + 68, 26, 16],
        [b.cx + 28, b.cz - 88, 20, 12],
      ].map(([x, z, sx, sz], i) => (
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
    </group>
  );
}
