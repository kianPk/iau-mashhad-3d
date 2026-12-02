"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";
import { useCampusStore } from "@/store/campusStore";
import { brickProps, plasterProps, useFacadeKit } from "./facadeMaterials";
import { getAsphaltEnvTexture, getDirtPathTexture, getGrassTexture, getPlazaTexture } from "./envTextures";

type ShopKind = "restaurant" | "cafe" | "shop" | "bakery";

const SHOP_PALETTE: Record<ShopKind, { awning: string; sign: string; glass: string }> = {
  restaurant: { awning: "#c45c48", sign: "#1f2a33", glass: "#7eb8d8" },
  cafe: { awning: "#8b5a2b", sign: "#3d2a1e", glass: "#a8c8e0" },
  shop: { awning: "#2f6b4f", sign: "#152028", glass: "#9ec4de" },
  bakery: { awning: "#c9a227", sign: "#5a4030", glass: "#d4e8f5" },
};

/** Low commercial storefront facing campus — restaurants / cafes / shops. */
function Storefront({
  w,
  d,
  h,
  kind,
  rotY,
}: {
  w: number;
  d: number;
  h: number;
  kind: ShopKind;
  rotY: number;
}) {
  const kit = useFacadeKit();
  const nightFactor = useCampusStore((s) => s.nightFactor);
  const p = SHOP_PALETTE[kind];
  const body = kind === "restaurant" ? "#e8e0d4" : kind === "cafe" ? "#d9d0c4" : "#d4cdc2";
  const wall = plasterProps(kit, body, nightFactor);
  return (
    <group rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial {...wall} />
      </mesh>
      {/* flat roof + parapet */}
      <mesh position={[0, h + 0.12, 0]}>
        <boxGeometry args={[w + 0.35, 0.24, d + 0.35]} />
        <meshStandardMaterial color="#7a7468" roughness={0.9} />
      </mesh>
      {/* ground-floor glass storefront */}
      <mesh position={[0, 1.55, d / 2 + 0.04]}>
        <boxGeometry args={[w * 0.82, 2.4, 0.08]} />
        <meshStandardMaterial color={p.glass} transparent opacity={0.55} metalness={0.4} roughness={0.15} />
      </mesh>
      {/* door */}
      <mesh position={[w * 0.18, 1.15, d / 2 + 0.06]}>
        <boxGeometry args={[1.1, 2.2, 0.1]} />
        <meshStandardMaterial map={kit.doors} color="#ffffff" roughness={0.55} />
      </mesh>
      {/* awning */}
      <mesh position={[0, 2.95, d / 2 + 0.85]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[w * 0.9, 0.08, 1.6]} />
        <meshStandardMaterial color={p.awning} roughness={0.65} />
      </mesh>
      {/* signboard */}
      <mesh position={[0, 3.55, d / 2 + 0.12]} castShadow>
        <boxGeometry args={[w * 0.7, 0.7, 0.12]} />
        <meshStandardMaterial color={p.sign} roughness={0.55} emissive={p.sign} emissiveIntensity={0.15} />
      </mesh>
      {/* upper windows */}
      {h > 6 &&
        Array.from({ length: Math.floor((h - 4.5) / 3.2) }).map((_, row) => (
          <mesh key={row} position={[0, 5.2 + row * 3.2, d / 2 + 0.03]}>
            <boxGeometry args={[w * 0.72, 1.15, 0.06]} />
            <meshStandardMaterial color="#6aa8c8" transparent opacity={0.45} metalness={0.3} roughness={0.2} />
          </mesh>
        ))}
      {/* sidewalk café tables for restaurants/cafes */}
      {(kind === "restaurant" || kind === "cafe") && (
        <group position={[0, 0, d / 2 + 2.2]}>
          {[-1.4, 1.4].map((ox, i) => (
            <group key={i} position={[ox, 0, 0]}>
              <mesh position={[0, 0.4, 0]} castShadow>
                <cylinderGeometry args={[0.45, 0.45, 0.08, 12]} />
                <meshStandardMaterial color="#cfc7ba" roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.06, 0.08, 0.4, 8]} />
                <meshStandardMaterial color="#5a5048" roughness={0.8} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

/** Dense urban fabric + commercial strip around campus. */
function CitySurround({ b }: { b: ReturnType<typeof getCampusPlayBounds> }) {
  const kit = useFacadeKit();
  const nightFactor = useCampusStore((s) => s.nightFactor);
  const { blocks, lots, shops, sidewalks } = useMemo(() => {
    const blocks: {
      x: number;
      z: number;
      w: number;
      d: number;
      h: number;
      color: string;
      kind: "brick" | "plaster" | "trim";
    }[] = [];
    const lots: { x: number; z: number; w: number; d: number }[] = [];
    const shops: { x: number; z: number; w: number; d: number; h: number; kind: ShopKind; rotY: number }[] = [];
    const sidewalks: { x: number; z: number; w: number; d: number; rot: number }[] = [];
    let s = 91;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };
    const colors = ["#d8d0c4", "#cfc7ba", "#e2dcd0", "#b8b2a6", "#ddd6ca", "#c4bdb0", "#c9c2b4", "#ebe4d8"];
    const kinds: ShopKind[] = ["restaurant", "cafe", "shop", "bakery"];
    const wallKinds: Array<"brick" | "plaster" | "trim"> = ["brick", "plaster", "trim", "brick", "plaster"];

    // mid/far residential & mixed blocks (slightly thinner grid for FPS)
    for (let ix = -4; ix <= 4; ix++) {
      for (let iz = -4; iz <= 4; iz++) {
        if (Math.abs(ix) < 2 && Math.abs(iz) < 2) continue;
        const x = b.cx + ix * 96 + (rnd() - 0.5) * 14;
        const z = b.cz + iz * 96 + (rnd() - 0.5) * 14;
        if (x > b.minX - 18 && x < b.maxX + 18 && z > b.minZ - 18 && z < b.maxZ + 18) continue;
        const w = 22 + rnd() * 36;
        const d = 18 + rnd() * 30;
        const h = 8 + rnd() * 24;
        blocks.push({
          x,
          z,
          w,
          d,
          h,
          color: colors[Math.floor(rnd() * colors.length)],
          kind: wallKinds[Math.floor(rnd() * wallKinds.length)],
        });
        if (rnd() > 0.55) lots.push({ x: x + w * 0.55 + 8, z, w: 12 + rnd() * 10, d: 9 + rnd() * 8 });
      }
    }

    // commercial strip just outside campus edges (restaurants facing inward)
    const pad = 28;
    const shopDepth = 11;
    const shopW = 14;
    const placeRow = (along: "x" | "z", fixed: number, from: number, to: number, faceRot: number) => {
      const span = to - from;
      const n = Math.max(4, Math.floor(span / (shopW + 3)));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const alongPos = from + span * t + (rnd() - 0.5) * 2;
        const x = along === "x" ? alongPos : fixed;
        const z = along === "z" ? alongPos : fixed;
        shops.push({
          x,
          z,
          w: shopW - 1 + rnd() * 2.5,
          d: shopDepth - 1 + rnd() * 2,
          h: 5.5 + rnd() * 5.5,
          kind: kinds[Math.floor(rnd() * kinds.length)],
          rotY: faceRot,
        });
      }
      // sidewalk toward campus from storefronts
      const inward = faceRot === 0 ? 1 : faceRot === Math.PI ? -1 : faceRot > 0 ? -1 : 1;
      if (along === "x") {
        sidewalks.push({ x: (from + to) / 2, z: fixed + inward * 7, w: span + 10, d: 5, rot: 0 });
      } else {
        sidewalks.push({ x: fixed + inward * 7, z: (from + to) / 2, w: 5, d: span + 10, rot: 0 });
      }
    };

    placeRow("x", b.maxZ + pad, b.minX + 10, b.maxX - 10, Math.PI); // south edge, face north
    placeRow("x", b.minZ - pad, b.minX + 10, b.maxX - 10, 0); // north edge, face south
    placeRow("z", b.maxX + pad, b.minZ + 10, b.maxZ - 10, -Math.PI / 2); // east, face west
    placeRow("z", b.minX - pad, b.minZ + 10, b.maxZ - 10, Math.PI / 2); // west, face east

    // denser second row of shops/restaurants a bit farther out on south (gate approach)
    placeRow("x", b.maxZ + pad + 22, b.minX + 40, b.maxX - 40, Math.PI);

    return { blocks, lots, shops, sidewalks };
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

      {/* ring road hugging campus */}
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

      {sidewalks.map((sw, i) => (
        <mesh key={`sw-${i}`} rotation={[-Math.PI / 2, 0, sw.rot]} position={[sw.x, -0.05, sw.z]} receiveShadow>
          <planeGeometry args={[sw.w, sw.d]} />
          <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
        </mesh>
      ))}

      {lots.map((lot, i) => (
        <mesh key={`lot-${i}`} rotation={[-Math.PI / 2, 0, 0]} position={[lot.x, -0.2, lot.z]} receiveShadow>
          <planeGeometry args={[lot.w, lot.d]} />
          <meshStandardMaterial color="#4a4f56" roughness={0.95} />
        </mesh>
      ))}

      {shops.map((sh, i) => (
        <group key={`shop-${i}`} position={[sh.x, 0, sh.z]}>
          <Storefront w={sh.w} d={sh.d} h={sh.h} kind={sh.kind} rotY={sh.rotY} />
        </group>
      ))}

      {blocks.map((bl, i) => {
        const wall =
          bl.kind === "plaster"
            ? plasterProps(kit, bl.color, nightFactor)
            : bl.kind === "trim"
              ? {
                  map: kit.trimDiff,
                  normalMap: kit.trimNor,
                  roughnessMap: kit.trimRough,
                  color: bl.color,
                  roughness: 0.8,
                  metalness: 0.04,
                  emissive: nightFactor > 0.2 ? "#ffc878" : "#000000",
                  emissiveIntensity: nightFactor * 0.07,
                }
              : brickProps(kit, bl.color, nightFactor);
        const lit = nightFactor > 0.35;
        const rows = Math.min(4, Math.max(1, Math.floor(bl.h / 4.2)));
        return (
          <group key={i} position={[bl.x, 0, bl.z]}>
            <mesh position={[0, bl.h / 2, 0]} castShadow receiveShadow>
              <boxGeometry args={[bl.w, bl.h, bl.d]} />
              <meshStandardMaterial {...wall} />
            </mesh>
            <mesh position={[0, bl.h + 0.15, 0]}>
              <boxGeometry args={[bl.w + 0.4, 0.3, bl.d + 0.4]} />
              <meshStandardMaterial color="#8a8478" roughness={0.9} />
            </mesh>
            {Array.from({ length: rows }).map((_, row) => (
              <group key={row}>
                <mesh position={[0, 2.2 + row * 3.6, bl.d / 2 + 0.04]}>
                  <boxGeometry args={[bl.w * 0.78, 1.1, 0.07]} />
                  <meshStandardMaterial
                    color={lit ? "#ffd8a0" : "#6aa8c8"}
                    transparent
                    opacity={lit ? 0.72 : 0.48}
                    metalness={0.35}
                    roughness={0.18}
                    emissive={lit ? "#ffc070" : "#000000"}
                    emissiveIntensity={lit ? nightFactor * 0.9 : 0}
                  />
                </mesh>
              </group>
            ))}
          </group>
        );
      })}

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
    t.anisotropy = low ? 4 : 16;
    return t;
  }, [b.d, b.w, low]);
  const plaza = useMemo(() => {
    const t = getPlazaTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(8, 8);
    t.anisotropy = low ? 4 : 12;
    return t;
  }, [low]);
  const path = useMemo(() => {
    const t = getDirtPathTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 16);
    t.anisotropy = low ? 2 : 8;
    return t;
  }, [low]);
  const asphalt = useMemo(() => {
    const t = getAsphaltEnvTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(28, 28);
    t.anisotropy = low ? 4 : 12;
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
        [b.cx - 30, b.cz + 90, 18, 10],
        [b.cx + 70, b.cz + 70, 16, 12],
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

      {/* hedge rows along paths */}
      {[
        [b.cx - 20, b.cz + 10, 1.2, 40],
        [b.cx + 25, b.cz - 5, 1.2, 36],
        [b.cx + 5, b.cz + 35, 28, 1.2],
      ].map(([x, z, sx, sz], i) => (
        <mesh key={`hedge-${i}`} position={[x, 0.55, z]} castShadow={shadow} receiveShadow={shadow}>
          <boxGeometry args={[sx, 1.0, sz]} />
          <meshStandardMaterial color="#2f6b3a" roughness={0.88} />
        </mesh>
      ))}

      {/* benches near plaza */}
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
