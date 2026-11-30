"use client";

import { useLayoutEffect } from "react";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";
import { satelliteMeta } from "@/lib/campusData";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { asset } from "@/lib/basePath";

/** Real Esri imagery aligned to campus local meters — clipped to campus play area. */
export function SatelliteGround() {
  const texture = useTexture(asset("/campus/satellite.jpg"));
  const b = getCampusPlayBounds(80);

  useLayoutEffect(() => {
    const satW = satelliteMeta.maxX - satelliteMeta.minX;
    const satD = satelliteMeta.maxZ - satelliteMeta.minZ;
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.wrapS = THREE.ClampToEdgeWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.repeat.set(b.w / satW, b.d / satD);
    texture.offset.set((b.minX - satelliteMeta.minX) / satW, 1 - (b.maxZ - satelliteMeta.minZ) / satD);
    texture.needsUpdate = true;
  }, [texture, b.w, b.d, b.minX, b.maxZ]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0, b.cz]} receiveShadow>
      <planeGeometry args={[b.w, b.d]} />
      <meshStandardMaterial map={texture} roughness={0.9} metalness={0.02} />
    </mesh>
  );
}
