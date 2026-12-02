"use client";

import { useEffect } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { asset } from "@/lib/basePath";

/** Slim kit — only albedo maps (no giant rgba / full PBR stack on boot). */
export type FacadeKit = {
  plasterDiff: THREE.Texture;
  brickDiff: THREE.Texture;
  trimDiff: THREE.Texture;
  doors: THREE.Texture;
  lamp: THREE.Texture;
};

export type WallStyle = "plaster" | "brick" | "trim" | "canvas";

function prep(t: THREE.Texture, rx: number, ry: number) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
}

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

export function useFacadeKit(): FacadeKit {
  const maps = useTexture({
    plasterDiff: asset("/campus/facades/plaster_diff.jpg"),
    brickDiff: asset("/campus/facades/brick_diff.jpg"),
    trimDiff: asset("/campus/facades/trim_diff.jpg"),
    doors: asset("/campus/facades/doors_diff.jpg"),
    lamp: asset("/campus/facades/lamp_diff.jpg"),
  }) as FacadeKit;

  useEffect(() => {
    prep(maps.plasterDiff, 1, 1);
    prep(maps.brickDiff, 2.4, 3.4);
    prep(maps.trimDiff, 1.5, 2.0);
    prep(maps.doors, 1, 1);
    prep(maps.lamp, 1, 1);
  }, [maps]);

  return maps;
}

export type WallMaps = {
  map?: THREE.Texture;
  color: string;
  roughness: number;
  metalness: number;
};

export function wallMapsFor(kit: FacadeKit, style: WallStyle, tint: string): WallMaps {
  if (style === "canvas") return { color: "#ffffff", roughness: 0.5, metalness: 0.04 };
  if (style === "brick") return { map: kit.brickDiff, color: tint, roughness: 0.88, metalness: 0.03 };
  if (style === "trim") return { map: kit.trimDiff, color: tint, roughness: 0.78, metalness: 0.05 };
  return { map: kit.plasterDiff, color: tint, roughness: 0.82, metalness: 0.02 };
}

export function plasterProps(kit: FacadeKit, tint = "#ffffff", nightGlow = 0) {
  return {
    map: kit.plasterDiff,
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
    color: tint,
    roughness: 0.88,
    metalness: 0.03,
    emissive: nightGlow > 0.2 ? "#ffc878" : "#000000",
    emissiveIntensity: nightGlow * 0.08,
  } as const;
}
