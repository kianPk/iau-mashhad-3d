"use client";

import { useEffect, useMemo } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { asset } from "@/lib/basePath";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { parkingExclusionPads } from "./ParkingLot";

type TreeKind = "broad" | "pine" | "jac" | "bush";

type NatureMaps = {
  barkPine: THREE.Texture;
  barkJac: THREE.Texture;
  barkIsland: THREE.Texture;
  leafBroad: THREE.Texture;
  leafJac: THREE.Texture;
  leafIsland: THREE.Texture;
  pineTwig: THREE.Texture;
  plant: THREE.Texture;
};

function useNatureMaps(): NatureMaps {
  const maps = useTexture({
    barkPine: asset("/campus/nature/bark_pine_diff.jpg"),
    barkJac: asset("/campus/nature/bark_jac_diff.jpg"),
    barkIsland: asset("/campus/nature/bark_island_diff.jpg"),
    leafBroad: asset("/campus/nature/leaf_broad_rgba.png"),
    leafJac: asset("/campus/nature/leaf_jac_rgba.png"),
    leafIsland: asset("/campus/nature/leaf_island_rgba.png"),
    pineTwig: asset("/campus/nature/pine_twig_rgba.png"),
    plant: asset("/campus/nature/plant_celandine_rgba.png"),
  }) as NatureMaps;

  useEffect(() => {
    const barks = [maps.barkPine, maps.barkJac, maps.barkIsland];
    for (const t of barks) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1, 2);
      t.anisotropy = 8;
      t.needsUpdate = true;
    }
    const leaves = [maps.leafBroad, maps.leafJac, maps.leafIsland, maps.pineTwig, maps.plant];
    for (const t of leaves) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      t.needsUpdate = true;
    }
  }, [maps]);

  return maps;
}

function LeafCard({
  map,
  w,
  h,
  y,
  rotY,
  cast,
}: {
  map: THREE.Texture;
  w: number;
  h: number;
  y: number;
  rotY: number;
  cast: boolean;
}) {
  return (
    <mesh position={[0, y, 0]} rotation={[0, rotY, 0]} castShadow={cast}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial
        map={map}
        transparent
        alphaTest={0.35}
        side={THREE.DoubleSide}
        roughness={0.85}
        metalness={0}
        depthWrite
      />
    </mesh>
  );
}

function TexturedTree({
  kind,
  maps,
  cast,
  low,
}: {
  kind: TreeKind;
  maps: NatureMaps;
  cast: boolean;
  low: boolean;
}) {
  if (kind === "bush") {
    const cards = low ? 2 : 3;
    return (
      <group>
        {Array.from({ length: cards }).map((_, i) => (
          <LeafCard
            key={i}
            map={maps.leafIsland}
            w={1.8 + (i % 2) * 0.3}
            h={1.5 + (i % 2) * 0.2}
            y={0.85}
            rotY={(i * Math.PI) / cards}
            cast={cast}
          />
        ))}
      </group>
    );
  }

  if (kind === "pine") {
    return (
      <group>
        <mesh position={[0, 1.7, 0]} castShadow={cast}>
          <cylinderGeometry args={[0.12, 0.28, 3.4, 8]} />
          <meshStandardMaterial map={maps.barkPine} roughness={0.92} />
        </mesh>
        {[0, 1, 2].map((tier) => (
          <group key={tier} position={[0, 2.4 + tier * 1.15, 0]} scale={1 - tier * 0.18}>
            {(low ? [0, 1] : [0, 1, 2]).map((i) => (
              <LeafCard
                key={i}
                map={maps.pineTwig}
                w={2.4 - tier * 0.25}
                h={2.1 - tier * 0.2}
                y={0}
                rotY={(i * Math.PI) / (low ? 2 : 3)}
                cast={cast}
              />
            ))}
          </group>
        ))}
      </group>
    );
  }

  if (kind === "jac") {
    return (
      <group>
        <mesh position={[0, 1.8, 0]} castShadow={cast}>
          <cylinderGeometry args={[0.16, 0.34, 3.6, 8]} />
          <meshStandardMaterial map={maps.barkJac} roughness={0.9} />
        </mesh>
        {(low ? [0, 1] : [0, 1, 2]).map((i) => (
          <LeafCard
            key={i}
            map={maps.leafJac}
            w={3.4}
            h={3.0}
            y={3.5}
            rotY={(i * Math.PI) / (low ? 2 : 3)}
            cast={cast}
          />
        ))}
        {!low &&
          [0, 1].map((i) => (
            <LeafCard
              key={`u-${i}`}
              map={maps.leafJac}
              w={2.4}
              h={2.2}
              y={4.6}
              rotY={Math.PI / 4 + (i * Math.PI) / 2}
              cast={cast}
            />
          ))}
      </group>
    );
  }

  // broad / default
  return (
    <group>
      <mesh position={[0, 1.55, 0]} castShadow={cast}>
        <cylinderGeometry args={[0.14, 0.3, 3.1, 8]} />
        <meshStandardMaterial map={maps.barkIsland} roughness={0.9} />
      </mesh>
      {(low ? [0, 1] : [0, 1, 2]).map((i) => (
        <LeafCard
          key={i}
          map={maps.leafBroad}
          w={3.2}
          h={2.9}
          y={3.35}
          rotY={(i * Math.PI) / (low ? 2 : 3)}
          cast={cast}
        />
      ))}
      {!low && (
        <LeafCard map={maps.leafIsland} w={2.2} h={2.0} y={4.3} rotY={0.7} cast={cast} />
      )}
    </group>
  );
}

function GroundPlant({ maps, cast }: { maps: NatureMaps; cast: boolean }) {
  return (
    <group>
      {[0, 1].map((i) => (
        <mesh key={i} position={[0, 0.35, 0]} rotation={[0, (i * Math.PI) / 2, 0]} castShadow={cast}>
          <planeGeometry args={[0.85, 0.7]} />
          <meshStandardMaterial
            map={maps.plant}
            transparent
            alphaTest={0.3}
            side={THREE.DoubleSide}
            roughness={0.88}
            depthWrite
          />
        </mesh>
      ))}
    </group>
  );
}

/** Textured campus + city-edge trees from downloaded Poly Haven maps. */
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

    const trees: { x: number; z: number; scale: number; kind: TreeKind; rot: number }[] = [];
    const count = low ? 42 : 110;
    for (let i = 0; i < count; i++) {
      const x = b.minX + 22 + rnd() * (b.w - 44);
      const z = b.minZ + 22 + rnd() * (b.d - 44);
      if (Math.hypot(x - b.cx, z - b.cz) < 30) continue;
      if (inParking(x, z)) continue;
      const r = rnd();
      const kind: TreeKind = r > 0.78 ? "pine" : r > 0.55 ? "jac" : r > 0.38 ? "bush" : "broad";
      trees.push({ x, z, scale: 0.75 + rnd() * 0.95, kind, rot: rnd() * Math.PI * 2 });
    }
    if (!low) {
      for (let i = 0; i < 16; i++) {
        trees.push({
          x: b.cx - 38 + i * 4.8,
          z: b.cz + 28,
          scale: 0.7 + (i % 3) * 0.08,
          kind: "bush",
          rot: i * 0.4,
        });
      }
    }

    // street trees outside campus near shops / arterials
    const ring = low ? 28 : 70;
    for (let i = 0; i < ring; i++) {
      const side = i % 4;
      let x = 0;
      let z = 0;
      if (side === 0) {
        x = outer.minX - 22 - rnd() * 18;
        z = outer.minZ + rnd() * outer.d;
      } else if (side === 1) {
        x = outer.maxX + 22 + rnd() * 18;
        z = outer.minZ + rnd() * outer.d;
      } else if (side === 2) {
        x = outer.minX + rnd() * outer.w;
        z = outer.minZ - 22 - rnd() * 18;
      } else {
        x = outer.minX + rnd() * outer.w;
        z = outer.maxZ + 22 + rnd() * 18;
      }
      const r = rnd();
      trees.push({
        x,
        z,
        scale: 0.9 + rnd() * 1.1,
        kind: r > 0.7 ? "pine" : r > 0.4 ? "jac" : "broad",
        rot: rnd() * Math.PI * 2,
      });
    }

    const plants: { x: number; z: number; scale: number; rot: number }[] = [];
    const pCount = low ? 18 : 55;
    for (let i = 0; i < pCount; i++) {
      const x = b.cx + (rnd() - 0.5) * b.w * 0.7;
      const z = b.cz + (rnd() - 0.5) * b.d * 0.7;
      if (inParking(x, z)) continue;
      if (Math.hypot(x - b.cx, z - b.cz) < 10) continue;
      plants.push({ x, z, scale: 0.7 + rnd() * 0.8, rot: rnd() * Math.PI });
    }
    return { trees, plants };
  }, [b.cx, b.cz, b.d, b.minX, b.minZ, b.w, low, outer.d, outer.maxX, outer.maxZ, outer.minX, outer.minZ, outer.w]);

  const cast = !low;

  return (
    <group>
      {trees.map((t, i) => (
        <group key={`t-${i}`} position={[t.x, 0.02, t.z]} rotation={[0, t.rot, 0]} scale={t.scale}>
          <TexturedTree kind={t.kind} maps={maps} cast={cast} low={low} />
        </group>
      ))}
      {plants.map((p, i) => (
        <group key={`p-${i}`} position={[p.x, 0.02, p.z]} rotation={[0, p.rot, 0]} scale={p.scale}>
          <GroundPlant maps={maps} cast={cast} />
        </group>
      ))}
    </group>
  );
}
