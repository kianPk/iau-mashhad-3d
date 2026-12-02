"use client";

import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { BuildingMesh } from "./BuildingMesh";
import { CameraRig } from "./CameraRig";
import { CampusGround, CitySurround } from "./CampusGround";
import { DayNightController } from "./DayNightController";
import { Deferred } from "./Deferred";
import { FootballPitch } from "./FootballPitch";
import { CampusEnclosure, getCampusEnclosureBounds } from "./CampusEnclosure";
import { Roads } from "./Roads";
import { StreetLife } from "./StreetLife";
import { ParkingLot } from "./ParkingLot";
import { NatureTrees } from "./NatureTrees";
import { buildingsInPlayArea, getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";
import { useCampusStore } from "@/store/campusStore";

function UserMarker() {
  const userLocal = useCampusStore((s) => s.userLocal);
  if (!userLocal) return null;
  return (
    <group position={[userLocal[0], 0, userLocal[1]]}>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.4, 24]} />
        <meshBasicMaterial color="#2f7dff" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <sphereGeometry args={[0.7, 16, 12]} />
        <meshStandardMaterial color="#2f7dff" emissive="#1a5ad0" emissiveIntensity={0.65} />
      </mesh>
      <mesh position={[0, 2.4, 0]}>
        <coneGeometry args={[0.35, 1.1, 10]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>
    </group>
  );
}

function OutdoorPathLine() {
  const outdoorPath = useCampusStore((s) => s.outdoorPath);
  const geom = useMemo(() => {
    if (!outdoorPath || outdoorPath.length < 2) return null;
    try {
      const pts = outdoorPath.map(([x, z]) => new THREE.Vector3(x, 0.45, z));
      const curve = new THREE.CatmullRomCurve3(pts);
      return new THREE.TubeGeometry(curve, Math.max(24, pts.length * 6), 0.55, 8, false);
    } catch {
      return null;
    }
  }, [outdoorPath]);
  if (!geom) return null;
  return (
    <mesh geometry={geom}>
      <meshStandardMaterial color="#2f7dff" emissive="#1a4fb8" emissiveIntensity={0.85} roughness={0.35} />
    </mesh>
  );
}

function SceneContent({ low }: { low: boolean }) {
  const list = useMemo(() => buildingsInPlayArea(), []);
  // City fabric sits outside the campus wall
  const cityBounds = useMemo(() => getCampusEnclosureBounds(8), []);

  return (
    <>
      {/* Phase 0 — interactive immediately */}
      <DayNightController low={low} />
      <CampusGround />
      <CampusEnclosure />
      <FootballPitch />
      <UserMarker />
      <OutdoorPathLine />
      <CameraRig />
      {list.map((building) => (
        <BuildingMesh key={building.id} building={building} />
      ))}

      {/* Phase 1 — roads / city after first paint */}
      <Deferred delayMs={400}>
        <Suspense fallback={null}>
          <Roads />
          <CitySurround b={cityBounds} />
        </Suspense>
      </Deferred>

      {/* Phase 2 — traffic / parking */}
      <Deferred delayMs={1200}>
        <Suspense fallback={null}>
          <StreetLife />
          <ParkingLot />
        </Suspense>
      </Deferred>

      {/* Phase 3 — trees last (largest GPU hit) */}
      <Deferred delayMs={2200}>
        <Suspense fallback={null}>
          <NatureTrees low={low} />
        </Suspense>
      </Deferred>
    </>
  );
}

export function CampusScene() {
  const b = getCampusPlayBounds(80);
  const low = useMemo(() => detectGfxQuality() === "low", []);

  return (
    <div className="campus-canvas">
      <Canvas
        shadows={!low}
        dpr={low ? [1, 1.25] : [1, 1.75]}
        camera={{ position: [b.cx + 130, 78, b.cz + 175], fov: 40, near: 1, far: 1400 }}
        gl={{
          antialias: !low,
          alpha: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
        onCreated={({ gl, scene }) => {
          gl.toneMappingExposure = 1.28;
          gl.shadowMap.enabled = !low;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
          gl.setClearColor("#7ea8c0", 1);
          scene.background = new THREE.Color("#7ea8c0");
        }}
        onPointerMissed={() => useCampusStore.getState().selectBuilding(null)}
      >
        <SceneContent low={low} />
      </Canvas>
    </div>
  );
}
