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

const LEAF_NOR = new THREE.Vector2(0.85, 0.85);
const BARK_NOR = new THREE.Vector2(1.05, 1.05);
const _o = new THREE.Object3D();

function useNatureMaps(): NatureMaps {
  const maps = useTexture({
    barkPineDiff: asset("/campus/nature/bark_pine_diff.jpg"),
    barkPineNor: asset("/campus/nature/bark_pine_nor.jpg"),
    barkPineRough: asset("/campus/nature/bark_pine_rough.jpg"),
    barkJacDiff: asset("/campus/nature/bark_jac_diff.jpg"),
    barkJacNor: asset("/campus/nature/bark_jac_nor.jpg"),
    barkJacRough: asset("/campus/nature/bark_jac_rough.jpg"),
    barkIslandDiff: asset("/campus/nature/bark_island_diff.jpg"),
    barkIslandNor: asset("/campus/nature/bark_island_nor.jpg"),
    barkIslandRough: asset("/campus/nature/bark_island_rough.jpg"),
    branchDiff: asset("/campus/nature/branch_small_diff.jpg"),
    leafBroad: asset("/campus/nature/leaf_broad_rgba.png"),
    leafBroadNor: asset("/campus/nature/leaf_broad_nor.jpg"),
    leafJac: asset("/campus/nature/leaf_jac_rgba.png"),
    leafJacNor: asset("/campus/nature/leaf_jac_nor.jpg"),
    leafIsland: asset("/campus/nature/leaf_island_rgba.png"),
    leafIslandNor: asset("/campus/nature/leaf_island_nor.jpg"),
    pineTwig: asset("/campus/nature/pine_twig_rgba.png"),
    pineTwigNor: asset("/campus/nature/pine_twig_nor.jpg"),
    plant: asset("/campus/nature/plant_celandine_rgba.png"),
  }) as NatureMaps;

  useEffect(() => {
    for (const [k, t] of Object.entries(maps)) {
      if (!t) continue;
      t.anisotropy = 8;
      if (k.includes("bark") || k.includes("branch")) {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(1.1, 2.2);
      }
      t.colorSpace = k.includes("Nor") || k.includes("Rough") ? THREE.NoColorSpace : THREE.SRGBColorSpace;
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
    const rxw = lx * cos - lz * sin;
    const rzw = lx * sin + lz * cos;
    list.push({
      x: wx + rxw,
      y: wy + ly,
      z: wz + rzw,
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
  for (let i = 0; i < 2; i++) {
    pushLocal(0, y + (i - 0.5) * 0.3, 0, 0.08 * i, (i * Math.PI) / 2, 0, cardW * 1.1, cardH);
  }
  return list;
}

function InstancedLeaves({
  map,
  normalMap,
  cards,
  cast,
}: {
  map: THREE.Texture;
  normalMap?: THREE.Texture;
  cards: CardInst[];
  cast: boolean;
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
    <instancedMesh ref={ref} args={[geo, undefined, cards.length]} castShadow={cast} frustumCulled>
      <meshStandardMaterial
        map={map}
        normalMap={normalMap}
        normalScale={LEAF_NOR}
        transparent
        alphaTest={0.42}
        side={THREE.DoubleSide}
        roughness={0.78}
        metalness={0}
        depthWrite
      />
    </instancedMesh>
  );
}

function TrunkMesh({
  diff,
  nor,
  rough,
  h,
  rTop,
  rBot,
  x,
  y,
  z,
  rotY,
  scale,
  cast,
}: {
  diff: THREE.Texture;
  nor: THREE.Texture;
  rough?: THREE.Texture;
  h: number;
  rTop: number;
  rBot: number;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  cast: boolean;
}) {
  return (
    <mesh position={[x, y * scale, z]} rotation={[0, rotY, 0]} scale={scale} castShadow={cast} receiveShadow>
      <cylinderGeometry args={[rTop, rBot, h, 10]} />
      <meshStandardMaterial
        map={diff}
        normalMap={nor}
        roughnessMap={rough}
        normalScale={BARK_NOR}
        roughness={0.92}
        metalness={0}
      />
    </mesh>
  );
}

/** High-quality vegetation with instanced leaves (few draw calls). */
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
    const count = low ? 14 : 22;
    for (let i = 0; i < count; i++) {
      const x = b.minX + 22 + rnd() * (b.w - 44);
      const z = b.minZ + 22 + rnd() * (b.d - 44);
      if (Math.hypot(x - b.cx, z - b.cz) < 28) continue;
      if (blocked(x, z)) continue;
      const r = rnd();
      const kind: TreeKind = r > 0.72 ? "pine" : r > 0.48 ? "jac" : r > 0.3 ? "bush" : "broad";
      list.push({ x, z, scale: 0.9 + rnd() * 0.9, kind, rot: rnd() * Math.PI * 2, seed: 100 + i * 13 });
    }

    // light boulevard row — skip pitch
    if (!low) {
      for (let i = 0; i < 10; i++) {
        const x = b.cx - 28 + i * 5.5;
        const z = b.cz + 27;
        if (blocked(x, z)) continue;
        list.push({ x, z, scale: 0.8 + (i % 3) * 0.07, kind: "bush", rot: i * 0.4, seed: 900 + i });
      }
    }

    const ring = low ? 10 : 20;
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
      const r = rnd();
      list.push({
        x,
        z,
        scale: 1.1 + rnd() * 1.0,
        kind: r > 0.6 ? "pine" : r > 0.3 ? "jac" : "broad",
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
    const nBroad = low ? 7 : 10;
    const nJac = low ? 7 : 10;
    const nPine = low ? 5 : 7;

    for (const t of trees) {
      const sc = t.scale;
      if (t.kind === "bush") {
        island.push(
          ...buildCanopyCards(t.seed, 1.15 * sc, 1.1 * sc, nBroad - 2, 1.5 * sc, 1.3 * sc, t.x, 0.02, t.z, t.rot),
        );
      } else if (t.kind === "pine") {
        for (let tier = 0; tier < (low ? 3 : 4); tier++) {
          pine.push(
            ...buildCanopyCards(
              t.seed + tier * 17,
              (2.0 + tier * 1.05) * sc,
              (1.5 - tier * 0.28) * sc,
              nPine,
              (2.0 - tier * 0.18) * sc,
              (1.8 - tier * 0.12) * sc,
              t.x,
              0.02,
              t.z,
              t.rot,
            ),
          );
        }
      } else if (t.kind === "jac") {
        jac.push(
          ...buildCanopyCards(t.seed, 4.0 * sc, 2.2 * sc, nJac, 2.3 * sc, 2.05 * sc, t.x, 0.02, t.z, t.rot),
        );
        jac.push(
          ...buildCanopyCards(t.seed + 41, 4.85 * sc, 1.45 * sc, nJac - 3, 1.8 * sc, 1.6 * sc, t.x, 0.02, t.z, t.rot),
        );
      } else {
        broad.push(
          ...buildCanopyCards(t.seed, 3.7 * sc, 2.1 * sc, nBroad, 2.25 * sc, 2.0 * sc, t.x, 0.02, t.z, t.rot),
        );
        island.push(
          ...buildCanopyCards(t.seed + 23, 4.5 * sc, 1.35 * sc, nBroad - 4, 1.75 * sc, 1.55 * sc, t.x, 0.02, t.z, t.rot),
        );
      }
    }
    return { broad, jac, island, pine };
  }, [trees, low]);

  const castTrunk = !low;

  return (
    <group>
      {trees.map((t, i) => {
        if (t.kind === "bush") {
          return (
            <TrunkMesh
              key={i}
              diff={maps.branchDiff}
              nor={maps.barkIslandNor}
              h={0.9}
              rTop={0.08}
              rBot={0.14}
              x={t.x}
              y={0.45}
              z={t.z}
              rotY={t.rot}
              scale={t.scale}
              cast={castTrunk}
            />
          );
        }
        if (t.kind === "pine") {
          return (
            <TrunkMesh
              key={i}
              diff={maps.barkPineDiff}
              nor={maps.barkPineNor}
              rough={maps.barkPineRough}
              h={4.2}
              rTop={0.1}
              rBot={0.32}
              x={t.x}
              y={2.1}
              z={t.z}
              rotY={t.rot}
              scale={t.scale}
              cast={castTrunk}
            />
          );
        }
        if (t.kind === "jac") {
          return (
            <TrunkMesh
              key={i}
              diff={maps.barkJacDiff}
              nor={maps.barkJacNor}
              rough={maps.barkJacRough}
              h={4.0}
              rTop={0.12}
              rBot={0.36}
              x={t.x}
              y={2.0}
              z={t.z}
              rotY={t.rot}
              scale={t.scale}
              cast={castTrunk}
            />
          );
        }
        return (
          <TrunkMesh
            key={i}
            diff={maps.barkIslandDiff}
            nor={maps.barkIslandNor}
            rough={maps.barkIslandRough}
            h={3.6}
            rTop={0.11}
            rBot={0.34}
            x={t.x}
            y={1.8}
            z={t.z}
            rotY={t.rot}
            scale={t.scale}
            cast={castTrunk}
          />
        );
      })}

      <InstancedLeaves map={maps.leafBroad} normalMap={maps.leafBroadNor} cards={leafBuckets.broad} cast={false} />
      <InstancedLeaves map={maps.leafJac} normalMap={maps.leafJacNor} cards={leafBuckets.jac} cast={false} />
      <InstancedLeaves map={maps.leafIsland} normalMap={maps.leafIslandNor} cards={leafBuckets.island} cast={false} />
      <InstancedLeaves map={maps.pineTwig} normalMap={maps.pineTwigNor} cards={leafBuckets.pine} cast={false} />
    </group>
  );
}
