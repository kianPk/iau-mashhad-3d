"use client";

import { useEffect } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { asset } from "@/lib/basePath";

export type FacadeKit = {
  plasterDiff: THREE.Texture;
  plasterNor: THREE.Texture;
  plasterRough: THREE.Texture;
  brickDiff: THREE.Texture;
  brickNor: THREE.Texture;
  brickRough: THREE.Texture;
  trimDiff: THREE.Texture;
  windows: THREE.Texture;
  doors: THREE.Texture;
  lamp: THREE.Texture;
};

const NOR = new THREE.Vector2(1.05, 1.05);

function prep(
  t: THREE.Texture,
  rx: number,
  ry: number,
  srgb: boolean,
) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 12;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
}

export function useFacadeKit(): FacadeKit {
  const maps = useTexture({
    plasterDiff: asset("/campus/facades/plaster_diff.jpg"),
    plasterNor: asset("/campus/facades/plaster_nor.jpg"),
    plasterRough: asset("/campus/facades/plaster_rough.jpg"),
    brickDiff: asset("/campus/facades/brick_diff.jpg"),
    brickNor: asset("/campus/facades/brick_nor.jpg"),
    brickRough: asset("/campus/facades/brick_rough.jpg"),
    trimDiff: asset("/campus/facades/trim_diff.jpg"),
    windows: asset("/campus/facades/windows_rgba.png"),
    doors: asset("/campus/facades/doors_diff.jpg"),
    lamp: asset("/campus/facades/lamp_diff.jpg"),
  }) as FacadeKit;

  useEffect(() => {
    // Building wall UVs already tile by bay length / height → keep plaster near 1×1.
    prep(maps.plasterDiff, 1, 1, true);
    prep(maps.plasterNor, 1, 1, false);
    prep(maps.plasterRough, 1, 1, false);
    // City boxes use default 0–1 UVs → denser brick tiling.
    prep(maps.brickDiff, 3.2, 4.6, true);
    prep(maps.brickNor, 3.2, 4.6, false);
    prep(maps.brickRough, 3.2, 4.6, false);
    prep(maps.trimDiff, 1.4, 1.4, true);
    prep(maps.windows, 1, 1, true);
    prep(maps.doors, 1, 1, true);
    prep(maps.lamp, 1, 1, true);
  }, [maps]);

  return maps;
}

export function plasterProps(kit: FacadeKit, tint = "#ffffff", nightGlow = 0) {
  return {
    map: kit.plasterDiff,
    normalMap: kit.plasterNor,
    roughnessMap: kit.plasterRough,
    normalScale: NOR,
    color: tint,
    roughness: 0.82,
    metalness: 0.02,
    emissive: nightGlow > 0.15 ? "#ffd8a0" : "#000000",
    emissiveIntensity: nightGlow * 0.12,
  } as const;
}

export function brickProps(kit: FacadeKit, tint = "#ffffff", nightGlow = 0) {
  return {
    map: kit.brickDiff,
    normalMap: kit.brickNor,
    roughnessMap: kit.brickRough,
    normalScale: NOR,
    color: tint,
    roughness: 0.88,
    metalness: 0.03,
    emissive: nightGlow > 0.2 ? "#ffc878" : "#000000",
    emissiveIntensity: nightGlow * 0.08,
  } as const;
}
