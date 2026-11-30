"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import type { Building } from "@/lib/types";
import { relativeFootprint } from "@/lib/geo";
import { useCampusStore } from "@/store/campusStore";

export function BuildingMesh({ building }: { building: Building }) {
  const selected = useCampusStore((s) => s.selectedBuildingId === building.id);
  const hovered = useCampusStore((s) => s.hoveredBuildingId === building.id);
  const hoverBuilding = useCampusStore((s) => s.hoverBuilding);
  const selectBuilding = useCampusStore((s) => s.selectBuilding);
  const focusWorld = useCampusStore((s) => s.focusWorld);

  const { geometry, centroid, labelY } = useMemo(() => {
    const { local, centroid } = relativeFootprint(building.footprint);
    const shape = new THREE.Shape();
    local.forEach(([x, z], i) => {
      if (i === 0) shape.moveTo(x, z);
      else shape.lineTo(x, z);
    });
    shape.closePath();
    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: building.height,
      bevelEnabled: false,
    });
    geom.rotateX(-Math.PI / 2);
    return {
      geometry: geom,
      centroid,
      labelY: building.height + 3,
    };
  }, [building]);

  const highlight = selected || hovered;
  const color = highlight ? "#c9a227" : building.color;

  return (
    <group position={[centroid[0], 0, centroid[1]]}>
      <mesh
        geometry={geometry}
        castShadow
        receiveShadow
        onPointerOver={(e) => {
          e.stopPropagation();
          hoverBuilding(building.id);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          hoverBuilding(null);
          document.body.style.cursor = "auto";
        }}
        onClick={(e) => {
          e.stopPropagation();
          selectBuilding(building.id);
          focusWorld([centroid[0], building.height * 0.35, centroid[1]]);
        }}
      >
        <meshStandardMaterial color={color} roughness={0.75} metalness={0.06} />
      </mesh>
      {(selected || hovered) && (
        <Html position={[0, labelY, 0]} center distanceFactor={60} style={{ pointerEvents: "none" }}>
          <div className="campus-label">{building.nameFa}</div>
        </Html>
      )}
    </group>
  );
}
