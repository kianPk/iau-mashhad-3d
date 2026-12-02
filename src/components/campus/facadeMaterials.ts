"use client";

import { useEffect, useMemo } from "react";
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
  trimNor: THREE.Texture;
  trimRough: THREE.Texture;
  windows: THREE.Texture;
  doors: THREE.Texture;
  lamp: THREE.Texture;
};

export type WallStyle = "plaster" | "brick" | "trim" | "canvas";

const NOR = new THREE.Vector2(1.0, 1.0);

function prep(t: THREE.Texture, rx: number, ry: number, srgb: boolean) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 6;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
}

/** Pick a wall look from building seed so neighbors don't all match. */
export function wallStyleFor(seed: number): WallStyle {
  const styles: WallStyle[] = [
    "plaster",
    "brick",
    "canvas",
    "trim",
    "plaster",
    "brick",
    "canvas",
    "trim",
    "plaster",
    "brick",
  ];
  return styles[Math.abs(seed) % styles.length];
}

function cloneTile(
  src: THREE.Texture,
  seed: number,
  rx: number,
  ry: number,
  srgb: boolean,
): THREE.Texture {
  const t = src.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.offset.set(((seed * 17) % 97) / 97, ((seed * 31) % 89) / 89);
  t.anisotropy = 6;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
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
    trimNor: asset("/campus/facades/trim_nor.jpg"),
    trimRough: asset("/campus/facades/trim_rough.jpg"),
    windows: asset("/campus/facades/windows_rgba.png"),
    doors: asset("/campus/facades/doors_diff.jpg"),
    lamp: asset("/campus/facades/lamp_diff.jpg"),
  }) as FacadeKit;

  useEffect(() => {
    prep(maps.plasterDiff, 1, 1, true);
    prep(maps.plasterNor, 1, 1, false);
    prep(maps.plasterRough, 1, 1, false);
    prep(maps.brickDiff, 2.6, 3.8, true);
    prep(maps.brickNor, 2.6, 3.8, false);
    prep(maps.brickRough, 2.6, 3.8, false);
    prep(maps.trimDiff, 1.6, 2.2, true);
    prep(maps.trimNor, 1.6, 2.2, false);
    prep(maps.trimRough, 1.6, 2.2, false);
    prep(maps.windows, 1, 1, true);
    prep(maps.doors, 1, 1, true);
    prep(maps.lamp, 1, 1, true);
  }, [maps]);

  return maps;
}

export type WallMaps = {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  normalScale?: THREE.Vector2;
  color: string;
  roughness: number;
  metalness: number;
};

/** Per-building wall maps (cloned + offset) so facades don't look identical. */
export function useBuildingWallMaps(
  kit: FacadeKit,
  style: WallStyle,
  seed: number,
  tint: string,
): WallMaps {
  return useMemo(() => {
    if (style === "canvas") {
      return { color: "#ffffff", roughness: 0.5, metalness: 0.04 };
    }
    if (style === "brick") {
      return {
        map: cloneTile(kit.brickDiff, seed, 1.15, 1.35, true),
        normalMap: cloneTile(kit.brickNor, seed, 1.15, 1.35, false),
        roughnessMap: cloneTile(kit.brickRough, seed, 1.15, 1.35, false),
        normalScale: NOR,
        color: tint,
        roughness: 0.88,
        metalness: 0.03,
      };
    }
    if (style === "trim") {
      return {
        map: cloneTile(kit.trimDiff, seed, 1.05, 1.25, true),
        normalMap: cloneTile(kit.trimNor, seed, 1.05, 1.25, false),
        roughnessMap: cloneTile(kit.trimRough, seed, 1.05, 1.25, false),
        normalScale: NOR,
        color: tint,
        roughness: 0.78,
        metalness: 0.05,
      };
    }
    // plaster
    return {
      map: cloneTile(kit.plasterDiff, seed, 1.0, 1.15, true),
      normalMap: cloneTile(kit.plasterNor, seed, 1.0, 1.15, false),
      roughnessMap: cloneTile(kit.plasterRough, seed, 1.0, 1.15, false),
      normalScale: NOR,
      color: tint,
      roughness: 0.82,
      metalness: 0.02,
    };
  }, [kit, style, seed, tint]);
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
