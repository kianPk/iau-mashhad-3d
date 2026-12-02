"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { asset } from "@/lib/basePath";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { parkingExclusionPads } from "./ParkingLot";
import { pitchExclusionPad } from "./FootballPitch";

type TreeKind = "broad" | "pine" | "jac" | "bush";
type NatureMaps = Record<string, THREE.Texture>;

const LEAF_NOR = new THREE.Vector2(0.8, 0.8);
const _o = new THREE.Object3D();

function useNatureMaps(): NatureMaps {
  // Minimal set — rgba leaves + one bark (already downsampled to 512/768)
  const maps = useTexture({
    bark: asset("/campus/nature/bark_pine_diff.jpg"),
    leafBroad: asset("/campus/nature/leaf_broad_rgba.png"),
    leafJac: asset("/campus/nature/leaf_jac_rgba.png"),
    leafIsland: asset("/campus/nature/leaf_island_rgba.png"),
    pineTwig: asset("/campus/nature/pine_twig_rgba.png"),
  }) as NatureMaps;

  useEffect(() => {
    for (const [k, t] of Object.entries(maps)) {
      if (!t) continue;
      t.anisotropy = 4;
      if (k === "bark") {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(1.1, 2.2);
      }
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
    }
  }, [maps]);

  return maps;
}

type CardInst = {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  sx: number;
  sy: number;
};

function buildCanopyCards(
  seed: number,
  y: number,
  radius: number,
  count: number,
  cardW: number,
  cardH: number,
  wx: number,
  wy: number,
  wz: number,
  worldRotY: number,
): CardInst[] {
  const list: CardInst[] = [];
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s & 0xffff) / 0xffff;
  };
  const cos = Math.cos(worldRotY);
  const sin = Math.sin(worldRotY);
  const pushLocal = (lx: number, ly: number, lz: number, rx: number, ry: number, rz: number, w: number, h: number) => {
    list.push({
      x: wx + lx * cos - lz * sin,
      y: wy + ly,
      z: wz + lx * sin + lz * cos,
      rx,
      ry: ry + worldRotY,
      rz,
      sx: w,
      sy: h,
    });
  };
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rnd() * 0.35;
    const elev = (rnd() - 0.35) * 0.85;
    const r = radius * (0.4 + rnd() * 0.65);
    pushLocal(
      Math.cos(a) * r,
      y + elev * radius * 0.5,
      Math.sin(a) * r,
      elev * 0.3,
      a + Math.PI / 2,
      (rnd() - 0.5) * 0.35,
      cardW * (0.8 + rnd() * 0.4),
      cardH * (0.8 + rnd() * 0.4),
    );
  }
  pushLocal(0, y, 0, 0.05, 0, 0, cardW * 1.1, cardH);
  return list;
}

function InstancedLeaves({
  map,
  cards,
}: {
  map: THREE.Texture;
  cards: CardInst[];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh || !cards.length) return;
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      _o.position.set(c.x, c.y, c.z);
      _o.rotation.set(c.rx, c.ry, c.rz);
      _o.scale.set(c.sx, c.sy, 1);
      _o.updateMatrix();
      mesh.setMatrixAt(i, _o.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [cards]);

  if (!cards.length) return null;
  return (
    <instancedMesh ref={ref} args={[geo, undefined, cards.length]} castShadow={false} frustumCulled>
      <meshStandardMaterial
        map={map}
        normalScale={LEAF_NOR}
        transparent
        alphaTest={0.42}
        side={THREE.DoubleSide}
        roughness={0.8}
        metalness={0}
        depthWrite
      />
    </instancedMesh>
  );
}

export function NatureTrees({ low = false }: { low?: boolean }) {
  const maps = useNatureMaps();
  const b = getCampusPlayBounds(55);
  const outer = getCampusPlayBounds(85);

  const trees = useMemo(() => {
    const pads = [...parkingExclusionPads(), pitchExclusionPad()];
    const blocked = (x: number, z: number) =>
      pads.some((p) => x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ);
    let s = 17;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };

    const list: { x: number; z: number; scale: number; kind: TreeKind; rot: number; seed: number }[] = [];
    const count = low ? 10 : 16;
    for (let i = 0; i < count; i++) {
      const x = b.minX + 22 + rnd() * (b.w - 44);
      const z = b.minZ + 22 + rnd() * (b.d - 44);
      if (Math.hypot(x - b.cx, z - b.cz) < 28) continue;
      if (blocked(x, z)) continue;
      const r = rnd();
      const kind: TreeKind = r > 0.72 ? "pine" : r > 0.48 ? "jac" : r > 0.3 ? "bush" : "broad";
      list.push({ x, z, scale: 0.9 + rnd() * 0.85, kind, rot: rnd() * Math.PI * 2, seed: 100 + i * 13 });
    }

    const ring = low ? 8 : 14;
    for (let i = 0; i < ring; i++) {
      const side = i % 4;
      let x = 0;
      let z = 0;
      if (side === 0) {
        x = outer.minX - 28 - rnd() * 16;
        z = outer.minZ + rnd() * outer.d;
      } else if (side === 1) {
        x = outer.maxX + 28 + rnd() * 16;
        z = outer.minZ + rnd() * outer.d;
      } else if (side === 2) {
        x = outer.minX + rnd() * outer.w;
        z = outer.minZ - 28 - rnd() * 16;
      } else {
        x = outer.minX + rnd() * outer.w;
        z = outer.maxZ + 28 + rnd() * 16;
      }
      list.push({
        x,
        z,
        scale: 1.05 + rnd() * 0.9,
        kind: rnd() > 0.5 ? "pine" : "broad",
        rot: rnd() * Math.PI * 2,
        seed: 2000 + i * 19,
      });
    }
    return list;
  }, [b.cx, b.cz, b.d, b.minX, b.minZ, b.w, low, outer.d, outer.maxX, outer.maxZ, outer.minX, outer.minZ, outer.w]);

  const leafBuckets = useMemo(() => {
    const broad: CardInst[] = [];
    const jac: CardInst[] = [];
    const island: CardInst[] = [];
    const pine: CardInst[] = [];
    const n = low ? 5 : 7;

    for (const t of trees) {
      const sc = t.scale;
      if (t.kind === "bush") {
        island.push(...buildCanopyCards(t.seed, 1.15 * sc, 1.05 * sc, n - 1, 1.45 * sc, 1.25 * sc, t.x, 0.02, t.z, t.rot));
      } else if (t.kind === "pine") {
        for (let tier = 0; tier < 3; tier++) {
          pine.push(
            ...buildCanopyCards(
              t.seed + tier * 17,
              (2.0 + tier * 1.05) * sc,
              (1.45 - tier * 0.28) * sc,
              n - 1,
              (1.95 - tier * 0.18) * sc,
              (1.7 - tier * 0.12) * sc,
              t.x,
              0.02,
              t.z,
              t.rot,
            ),
          );
        }
      } else if (t.kind === "jac") {
        jac.push(...buildCanopyCards(t.seed, 4.0 * sc, 2.1 * sc, n, 2.2 * sc, 1.95 * sc, t.x, 0.02, t.z, t.rot));
      } else {
        broad.push(...buildCanopyCards(t.seed, 3.7 * sc, 2.0 * sc, n, 2.15 * sc, 1.9 * sc, t.x, 0.02, t.z, t.rot));
      }
    }
    return { broad, jac, island, pine };
  }, [trees, low]);

  return (
    <group>
      {trees.map((t, i) => (
        <mesh
          key={i}
          position={[t.x, (t.kind === "bush" ? 0.45 : t.kind === "pine" ? 2.1 : 1.9) * t.scale, t.z]}
          rotation={[0, t.rot, 0]}
          scale={t.scale}
          castShadow={!low}
        >
          <cylinderGeometry
            args={[
              t.kind === "bush" ? 0.08 : 0.11,
              t.kind === "bush" ? 0.14 : 0.34,
              t.kind === "bush" ? 0.9 : t.kind === "pine" ? 4.2 : 3.7,
              8,
            ]}
          />
          <meshStandardMaterial map={maps.bark} roughness={0.92} metalness={0} />
        </mesh>
      ))}

      <InstancedLeaves map={maps.leafBroad} cards={leafBuckets.broad} />
      <InstancedLeaves map={maps.leafJac} cards={leafBuckets.jac} />
      <InstancedLeaves map={maps.leafIsland} cards={leafBuckets.island} />
      <InstancedLeaves map={maps.pineTwig} cards={leafBuckets.pine} />
    </group>
  );
}
