"use client";

import { useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { asset } from "@/lib/basePath";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { parkingExclusionPads } from "./ParkingLot";

type TreeKind = "broad" | "pine" | "jac" | "bush";

type NatureMaps = Record<string, THREE.Texture>;

const LEAF_NORMAL_SCALE = new THREE.Vector2(0.9, 0.9);
const BARK_NORMAL_SCALE = new THREE.Vector2(1.15, 1.15);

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
    branchNor: asset("/campus/nature/branch_small_nor.jpg"),
    branchRough: asset("/campus/nature/branch_small_rough.jpg"),
    leafBroad: asset("/campus/nature/leaf_broad_rgba.png"),
    leafBroadNor: asset("/campus/nature/leaf_broad_nor.jpg"),
    leafBroadRough: asset("/campus/nature/leaf_broad_rough.jpg"),
    leafJac: asset("/campus/nature/leaf_jac_rgba.png"),
    leafJacNor: asset("/campus/nature/leaf_jac_nor.jpg"),
    leafJacRough: asset("/campus/nature/leaf_jac_rough.jpg"),
    leafIsland: asset("/campus/nature/leaf_island_rgba.png"),
    leafIslandNor: asset("/campus/nature/leaf_island_nor.jpg"),
    leafIslandRough: asset("/campus/nature/leaf_island_rough.jpg"),
    pineTwig: asset("/campus/nature/pine_twig_rgba.png"),
    pineTwigNor: asset("/campus/nature/pine_twig_nor.jpg"),
    pineTwigRough: asset("/campus/nature/pine_twig_rough.jpg"),
    plant: asset("/campus/nature/plant_celandine_rgba.png"),
  }) as NatureMaps;

  useEffect(() => {
    const barkKeys = [
      "barkPineDiff",
      "barkJacDiff",
      "barkIslandDiff",
      "branchDiff",
      "barkPineNor",
      "barkJacNor",
      "barkIslandNor",
      "branchNor",
      "barkPineRough",
      "barkJacRough",
      "barkIslandRough",
      "branchRough",
    ];
    for (const k of barkKeys) {
      const t = maps[k];
      if (!t) continue;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1.2, 2.4);
      t.anisotropy = 12;
      if (k.endsWith("Diff")) t.colorSpace = THREE.SRGBColorSpace;
      else t.colorSpace = THREE.NoColorSpace;
      t.needsUpdate = true;
    }
    const leafKeys = [
      "leafBroad",
      "leafJac",
      "leafIsland",
      "pineTwig",
      "plant",
      "leafBroadNor",
      "leafJacNor",
      "leafIslandNor",
      "pineTwigNor",
      "leafBroadRough",
      "leafJacRough",
      "leafIslandRough",
      "pineTwigRough",
    ];
    for (const k of leafKeys) {
      const t = maps[k];
      if (!t) continue;
      t.anisotropy = 8;
      t.colorSpace = k.includes("Nor") || k.includes("Rough") ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      t.needsUpdate = true;
    }
  }, [maps]);

  return maps;
}

function LeafCard({
  map,
  normalMap,
  roughMap,
  w,
  h,
  position,
  rotation,
  cast,
}: {
  map: THREE.Texture;
  normalMap?: THREE.Texture;
  roughMap?: THREE.Texture;
  w: number;
  h: number;
  position: [number, number, number];
  rotation: [number, number, number];
  cast: boolean;
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow={cast}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial
        map={map}
        normalMap={normalMap}
        roughnessMap={roughMap}
        normalScale={LEAF_NORMAL_SCALE}
        transparent
        alphaTest={0.42}
        side={THREE.DoubleSide}
        roughness={0.78}
        metalness={0}
        depthWrite
      />
    </mesh>
  );
}

function Trunk({
  diff,
  nor,
  rough,
  h,
  rTop,
  rBot,
  y,
  cast,
}: {
  diff: THREE.Texture;
  nor: THREE.Texture;
  rough: THREE.Texture;
  h: number;
  rTop: number;
  rBot: number;
  y: number;
  cast: boolean;
}) {
  return (
    <mesh position={[0, y, 0]} castShadow={cast} receiveShadow>
      <cylinderGeometry args={[rTop, rBot, h, 14]} />
      <meshStandardMaterial
        map={diff}
        normalMap={nor}
        roughnessMap={rough}
        normalScale={BARK_NORMAL_SCALE}
        roughness={0.92}
        metalness={0}
      />
    </mesh>
  );
}

function Branch({
  maps,
  cast,
  len,
  thick,
  position,
  rotation,
}: {
  maps: NatureMaps;
  cast: boolean;
  len: number;
  thick: number;
  position: [number, number, number];
  rotation: [number, number, number];
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow={cast}>
      <cylinderGeometry args={[thick * 0.55, thick, len, 7]} />
      <meshStandardMaterial
        map={maps.branchDiff}
        normalMap={maps.branchNor}
        roughnessMap={maps.branchRough}
        roughness={0.9}
        metalness={0}
      />
    </mesh>
  );
}

function Canopy({
  map,
  nor,
  rough,
  y,
  radius,
  count,
  cardW,
  cardH,
  cast,
  seed,
}: {
  map: THREE.Texture;
  nor: THREE.Texture;
  rough: THREE.Texture;
  y: number;
  radius: number;
  count: number;
  cardW: number;
  cardH: number;
  cast: boolean;
  seed: number;
}) {
  const cards = useMemo(() => {
    const list: { pos: [number, number, number]; rot: [number, number, number]; w: number; h: number }[] = [];
    let s = seed;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rnd() * 0.4;
      const elev = (rnd() - 0.35) * 0.9;
      const r = radius * (0.35 + rnd() * 0.7);
      list.push({
        pos: [Math.cos(a) * r, y + elev * radius * 0.55, Math.sin(a) * r],
        rot: [elev * 0.35, a + Math.PI / 2, (rnd() - 0.5) * 0.4],
        w: cardW * (0.75 + rnd() * 0.45),
        h: cardH * (0.75 + rnd() * 0.45),
      });
    }
    // crossed center cards for density from all angles
    for (let i = 0; i < 3; i++) {
      list.push({
        pos: [0, y + (i - 1) * 0.35, 0],
        rot: [0.1 * i, (i * Math.PI) / 3, 0],
        w: cardW * 1.15,
        h: cardH * 1.05,
      });
    }
    return list;
  }, [cardH, cardW, count, radius, seed, y]);

  return (
    <group>
      {cards.map((c, i) => (
        <LeafCard
          key={i}
          map={map}
          normalMap={nor}
          roughMap={rough}
          w={c.w}
          h={c.h}
          position={c.pos}
          rotation={c.rot}
          cast={cast}
        />
      ))}
    </group>
  );
}

function TexturedTree({
  kind,
  maps,
  cast,
  low,
  seed,
}: {
  kind: TreeKind;
  maps: NatureMaps;
  cast: boolean;
  low: boolean;
  seed: number;
}) {
  if (kind === "bush") {
    return (
      <group>
        <Trunk
          diff={maps.branchDiff}
          nor={maps.branchNor}
          rough={maps.branchRough}
          h={0.9}
          rTop={0.08}
          rBot={0.14}
          y={0.45}
          cast={cast}
        />
        <Canopy
          map={maps.leafIsland}
          nor={maps.leafIslandNor}
          rough={maps.leafIslandRough}
          y={1.15}
          radius={1.15}
          count={low ? 7 : 12}
          cardW={1.55}
          cardH={1.35}
          cast={cast}
          seed={seed}
        />
      </group>
    );
  }

  if (kind === "pine") {
    return (
      <group>
        <Trunk
          diff={maps.barkPineDiff}
          nor={maps.barkPineNor}
          rough={maps.barkPineRough}
          h={4.2}
          rTop={0.1}
          rBot={0.32}
          y={2.1}
          cast={cast}
        />
        {[0, 1, 2, 3].map((tier) => (
          <Canopy
            key={tier}
            map={maps.pineTwig}
            nor={maps.pineTwigNor}
            rough={maps.pineTwigRough}
            y={2.0 + tier * 1.05}
            radius={1.55 - tier * 0.28}
            count={low ? 6 : 10}
            cardW={2.1 - tier * 0.2}
            cardH={1.85 - tier * 0.15}
            cast={cast}
            seed={seed + tier * 17}
          />
        ))}
      </group>
    );
  }

  if (kind === "jac") {
    return (
      <group>
        <Trunk
          diff={maps.barkJacDiff}
          nor={maps.barkJacNor}
          rough={maps.barkJacRough}
          h={4.0}
          rTop={0.12}
          rBot={0.36}
          y={2.0}
          cast={cast}
        />
        {!low && (
          <>
            <Branch maps={maps} cast={cast} len={1.8} thick={0.1} position={[0.55, 3.1, 0.1]} rotation={[0, 0.2, 1.1]} />
            <Branch maps={maps} cast={cast} len={1.6} thick={0.09} position={[-0.5, 3.3, -0.15]} rotation={[0.1, -0.3, -1.05]} />
          </>
        )}
        <Canopy
          map={maps.leafJac}
          nor={maps.leafJacNor}
          rough={maps.leafJacRough}
          y={4.0}
          radius={2.35}
          count={low ? 10 : 16}
          cardW={2.4}
          cardH={2.15}
          cast={cast}
          seed={seed}
        />
        <Canopy
          map={maps.leafJac}
          nor={maps.leafJacNor}
          rough={maps.leafJacRough}
          y={4.9}
          radius={1.55}
          count={low ? 6 : 10}
          cardW={1.9}
          cardH={1.7}
          cast={cast}
          seed={seed + 41}
        />
      </group>
    );
  }

  // broad
  return (
    <group>
      <Trunk
        diff={maps.barkIslandDiff}
        nor={maps.barkIslandNor}
        rough={maps.barkIslandRough}
        h={3.6}
        rTop={0.11}
        rBot={0.34}
        y={1.8}
        cast={cast}
      />
      {!low && (
        <>
          <Branch maps={maps} cast={cast} len={1.7} thick={0.1} position={[0.45, 2.8, 0.2]} rotation={[0.05, 0.4, 1.0]} />
          <Branch maps={maps} cast={cast} len={1.5} thick={0.08} position={[-0.4, 3.0, -0.2]} rotation={[-0.05, -0.2, -1.05]} />
          <Branch maps={maps} cast={cast} len={1.3} thick={0.07} position={[0.1, 3.4, 0.45]} rotation={[0.55, 0.1, 0.35]} />
        </>
      )}
      <Canopy
        map={maps.leafBroad}
        nor={maps.leafBroadNor}
        rough={maps.leafBroadRough}
        y={3.7}
        radius={2.2}
        count={low ? 10 : 15}
        cardW={2.35}
        cardH={2.1}
        cast={cast}
        seed={seed}
      />
      <Canopy
        map={maps.leafIsland}
        nor={maps.leafIslandNor}
        rough={maps.leafIslandRough}
        y={4.55}
        radius={1.45}
        count={low ? 5 : 9}
        cardW={1.85}
        cardH={1.65}
        cast={cast}
        seed={seed + 23}
      />
    </group>
  );
}

function GroundPlant({ maps, cast, seed }: { maps: NatureMaps; cast: boolean; seed: number }) {
  const cards = useMemo(() => {
    let s = seed;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };
    return Array.from({ length: 4 }).map((_, i) => ({
      rotY: (i * Math.PI) / 4 + rnd() * 0.2,
      x: (rnd() - 0.5) * 0.35,
      z: (rnd() - 0.5) * 0.35,
      w: 0.75 + rnd() * 0.35,
      h: 0.6 + rnd() * 0.3,
    }));
  }, [seed]);

  return (
    <group>
      {cards.map((c, i) => (
        <mesh key={i} position={[c.x, c.h * 0.45, c.z]} rotation={[0, c.rotY, 0]} castShadow={cast}>
          <planeGeometry args={[c.w, c.h]} />
          <meshStandardMaterial
            map={maps.plant}
            transparent
            alphaTest={0.35}
            side={THREE.DoubleSide}
            roughness={0.86}
            depthWrite
          />
        </mesh>
      ))}
    </group>
  );
}

/** High-quality textured vegetation using full Poly Haven PBR maps. */
export function NatureTrees({ low = false }: { low?: boolean }) {
  const maps = useNatureMaps();
  const b = getCampusPlayBounds(55);
  const outer = getCampusPlayBounds(85);

  const { trees, plants } = useMemo(() => {
    const pads = parkingExclusionPads();
    const inParking = (x: number, z: number) =>
      pads.some((p) => x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ);
    let s = 17;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };

    const trees: { x: number; z: number; scale: number; kind: TreeKind; rot: number; seed: number }[] = [];
    // fewer trees, much higher fidelity each
    const count = low ? 22 : 42;
    for (let i = 0; i < count; i++) {
      const x = b.minX + 22 + rnd() * (b.w - 44);
      const z = b.minZ + 22 + rnd() * (b.d - 44);
      if (Math.hypot(x - b.cx, z - b.cz) < 28) continue;
      if (inParking(x, z)) continue;
      const r = rnd();
      const kind: TreeKind = r > 0.76 ? "pine" : r > 0.5 ? "jac" : r > 0.32 ? "bush" : "broad";
      trees.push({ x, z, scale: 0.85 + rnd() * 0.95, kind, rot: rnd() * Math.PI * 2, seed: 100 + i * 13 });
    }
    if (!low) {
      for (let i = 0; i < 14; i++) {
        trees.push({
          x: b.cx - 36 + i * 5.2,
          z: b.cz + 27,
          scale: 0.78 + (i % 3) * 0.08,
          kind: "bush",
          rot: i * 0.45,
          seed: 900 + i,
        });
      }
    }

    const ring = low ? 18 : 48;
    for (let i = 0; i < ring; i++) {
      const side = i % 4;
      let x = 0;
      let z = 0;
      if (side === 0) {
        x = outer.minX - 24 - rnd() * 20;
        z = outer.minZ + rnd() * outer.d;
      } else if (side === 1) {
        x = outer.maxX + 24 + rnd() * 20;
        z = outer.minZ + rnd() * outer.d;
      } else if (side === 2) {
        x = outer.minX + rnd() * outer.w;
        z = outer.minZ - 24 - rnd() * 20;
      } else {
        x = outer.minX + rnd() * outer.w;
        z = outer.maxZ + 24 + rnd() * 20;
      }
      const r = rnd();
      trees.push({
        x,
        z,
        scale: 1.05 + rnd() * 1.15,
        kind: r > 0.65 ? "pine" : r > 0.35 ? "jac" : "broad",
        rot: rnd() * Math.PI * 2,
        seed: 2000 + i * 19,
      });
    }

    const plants: { x: number; z: number; scale: number; rot: number; seed: number }[] = [];
    const pCount = low ? 22 : 70;
    for (let i = 0; i < pCount; i++) {
      const x = b.cx + (rnd() - 0.5) * b.w * 0.72;
      const z = b.cz + (rnd() - 0.5) * b.d * 0.72;
      if (inParking(x, z)) continue;
      if (Math.hypot(x - b.cx, z - b.cz) < 9) continue;
      plants.push({ x, z, scale: 0.85 + rnd() * 0.9, rot: rnd() * Math.PI, seed: 5000 + i * 7 });
    }
    return { trees, plants };
  }, [b.cx, b.cz, b.d, b.minX, b.minZ, b.w, low, outer.d, outer.maxX, outer.maxZ, outer.minX, outer.minZ, outer.w]);

  const cast = true;

  return (
    <group>
      {trees.map((t, i) => (
        <group key={`t-${i}`} position={[t.x, 0.02, t.z]} rotation={[0, t.rot, 0]} scale={t.scale}>
          <TexturedTree kind={t.kind} maps={maps} cast={cast} low={low} seed={t.seed} />
        </group>
      ))}
      {plants.map((p, i) => (
        <group key={`p-${i}`} position={[p.x, 0.02, p.z]} rotation={[0, p.rot, 0]} scale={p.scale}>
          <GroundPlant maps={maps} cast={cast} seed={p.seed} />
        </group>
      ))}
    </group>
  );
}
