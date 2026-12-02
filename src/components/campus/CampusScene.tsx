"use client";

import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Sky, Cloud, Clouds } from "@react-three/drei";
import * as THREE from "three";
import { BuildingMesh } from "./BuildingMesh";
import { CameraRig } from "./CameraRig";
import { CampusGround } from "./CampusGround";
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

function CampusGate({ cx, maxZ }: { cx: number; maxZ: number }) {
  // main university gate at south edge of play area
  const z = maxZ - 18;
  return (
    <group position={[cx, 0, z]}>
      {/* side walls / fence stubs */}
      <mesh position={[-14, 1.6, 0]} castShadow>
        <boxGeometry args={[10, 3.2, 0.45]} />
        <meshStandardMaterial color="#b8a88c" roughness={0.88} />
      </mesh>
      <mesh position={[14, 1.6, 0]} castShadow>
        <boxGeometry args={[10, 3.2, 0.45]} />
        <meshStandardMaterial color="#b8a88c" roughness={0.88} />
      </mesh>
      {/* pillars */}
      <mesh position={[-7.5, 4.0, 0]} castShadow>
        <boxGeometry args={[1.8, 8.0, 1.8]} />
        <meshStandardMaterial color="#c4b49a" roughness={0.85} />
      </mesh>
      <mesh position={[7.5, 4.0, 0]} castShadow>
        <boxGeometry args={[1.8, 8.0, 1.8]} />
        <meshStandardMaterial color="#c4b49a" roughness={0.85} />
      </mesh>
      {/* lintel + sign */}
      <mesh position={[0, 7.6, 0]} castShadow>
        <boxGeometry args={[17, 1.4, 1.5]} />
        <meshStandardMaterial color="#2f6b4f" roughness={0.7} />
      </mesh>
      <mesh position={[0, 7.6, 0.8]}>
        <boxGeometry args={[12, 0.7, 0.1]} />
        <meshStandardMaterial color="#f2efe6" roughness={0.55} />
      </mesh>
      {/* open gate leaves */}
      <mesh position={[-3.6, 2.5, 0.4]} rotation={[0, 0.45, 0]} castShadow>
        <boxGeometry args={[6.2, 4.8, 0.14]} />
        <meshStandardMaterial color="#3d4650" metalness={0.45} roughness={0.38} />
      </mesh>
      <mesh position={[3.6, 2.5, 0.4]} rotation={[0, -0.45, 0]} castShadow>
        <boxGeometry args={[6.2, 4.8, 0.14]} />
        <meshStandardMaterial color="#3d4650" metalness={0.45} roughness={0.38} />
      </mesh>
      <mesh position={[0, 0.08, 5]} receiveShadow>
        <boxGeometry args={[22, 0.18, 14]} />
        <meshStandardMaterial color="#6a7078" roughness={0.9} />
      </mesh>
    </group>
  );
}

function SceneContent({ low }: { low: boolean }) {
  const list = useMemo(() => buildingsInPlayArea(), []);
  const b = getCampusPlayBounds(80);

  return (
    <>
      <color attach="background" args={["#7ea8c0"]} />
      <fog attach="fog" args={["#8eb0c4", low ? 180 : 260, low ? 520 : 780]} />

      <ambientLight intensity={low ? 0.45 : 0.28} />
      <hemisphereLight args={["#eef6ff", "#5f7348", low ? 0.85 : 0.9]} />
      <directionalLight
        castShadow
        position={[150, 210, 90]}
        intensity={low ? 1.75 : 2.45}
        color="#fff2dc"
        shadow-mapSize={low ? [1024, 1024] : [4096, 4096]}
        shadow-camera-far={900}
        shadow-camera-left={-320}
        shadow-camera-right={320}
        shadow-camera-top={320}
        shadow-camera-bottom={-320}
        shadow-bias={-0.00015}
        shadow-normalBias={0.028}
      />
      <directionalLight position={[-100, 70, -80]} intensity={low ? 0.28 : 0.5} color="#a8c8e8" />
      <directionalLight position={[40, 30, 120]} intensity={0.22} color="#ffe6c4" />

      <Sky sunPosition={[130, 45, 55]} turbidity={2.4} rayleigh={0.75} mieCoefficient={0.0035} mieDirectionalG={0.88} />
      {!low && (
        <Clouds material={THREE.MeshLambertMaterial}>
          <Cloud seed={1} position={[b.cx - 80, 95, b.cz - 40]} opacity={0.42} speed={0.12} bounds={[90, 14, 45]} segments={28} volume={34} color="#ffffff" />
          <Cloud seed={2} position={[b.cx + 110, 105, b.cz + 50]} opacity={0.34} speed={0.08} bounds={[80, 12, 40]} segments={24} volume={28} color="#eef3ff" />
          <Cloud seed={3} position={[b.cx + 20, 110, b.cz - 90]} opacity={0.28} speed={0.06} bounds={[70, 10, 35]} segments={20} volume={22} color="#f7faff" />
        </Clouds>
      )}

      <Suspense fallback={null}>
        <Environment preset="park" environmentIntensity={low ? 0.5 : 1.05} />
        <CampusGround />
      </Suspense>
      <Suspense fallback={null}>
        <Roads />
      </Suspense>
      <StreetLife />
      <ParkingLot />
      <Suspense fallback={null}>
        <NatureTrees low={low} />
      </Suspense>
      <CampusGate cx={b.cx} maxZ={b.maxZ} />
      <UserMarker />
      <OutdoorPathLine />
      <CameraRig />
      <Suspense fallback={null}>
        {list.map((building) => (
          <BuildingMesh key={building.id} building={building} />
        ))}
      </Suspense>
    </>
  );
}

export function CampusScene() {
  const b = getCampusPlayBounds(80);
  const low = useMemo(() => detectGfxQuality() === "low", []);

  return (
    <div className="campus-canvas">
      <Canvas
        shadows
        dpr={low ? [1, 1.5] : [1, 2]}
        camera={{ position: [b.cx + 130, 78, b.cz + 175], fov: 40, near: 1, far: 2200 }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
        onCreated={({ gl, scene }) => {
          gl.toneMappingExposure = 1.35;
          gl.shadowMap.enabled = true;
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
