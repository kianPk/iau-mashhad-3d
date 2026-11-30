"use client";

import { Suspense, useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { ContactShadows, Environment, Sky } from "@react-three/drei";
import { buildings, outdoorPois, campusMeta } from "@/lib/campusData";
import { BuildingMesh } from "./BuildingMesh";
import { CameraRig } from "./CameraRig";
import { Html } from "@react-three/drei";
import { useCampusStore } from "@/store/campusStore";

function Ground() {
  const { bounds } = campusMeta;
  const w = bounds.maxX - bounds.minX + 80;
  const d = bounds.maxZ - bounds.minZ + 80;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} receiveShadow>
      <planeGeometry args={[w, d]} />
      <meshStandardMaterial color="#d8e0d2" roughness={1} />
    </mesh>
  );
}

function Paths() {
  // Simple path strips toward main gate
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -80]} receiveShadow>
        <planeGeometry args={[18, 160]} />
        <meshStandardMaterial color="#b8b3a6" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-40, 0.01, 20]} receiveShadow>
        <planeGeometry args={[140, 12]} />
        <meshStandardMaterial color="#b8b3a6" roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[40, 0.01, 20]} receiveShadow>
        <planeGeometry args={[120, 12]} />
        <meshStandardMaterial color="#b8b3a6" roughness={0.95} />
      </mesh>
    </group>
  );
}

function Pois() {
  const focusWorld = useCampusStore((s) => s.focusWorld);
  const selectBuilding = useCampusStore((s) => s.selectBuilding);

  return (
    <group>
      {outdoorPois.map((p) => (
        <group key={p.id} position={[p.position[0], 0, p.position[1]]}>
          <mesh
            position={[0, 1.2, 0]}
            onClick={(e) => {
              e.stopPropagation();
              selectBuilding(null);
              focusWorld([p.position[0], 4, p.position[1]]);
            }}
          >
            <cylinderGeometry args={[1.1, 1.4, 2.4, 10]} />
            <meshStandardMaterial
              color={p.kind === "gate" ? "#1f4d3a" : p.kind === "parking" ? "#445566" : "#3d6b4a"}
            />
          </mesh>
          <Html position={[0, 4.2, 0]} center distanceFactor={55} style={{ pointerEvents: "none" }}>
            <div className="campus-poi-label">{p.nameFa}</div>
          </Html>
        </group>
      ))}
    </group>
  );
}

function Trees() {
  const spots = useMemo(
    () =>
      [
        [-20, -40],
        [20, -40],
        [-50, 0],
        [50, 0],
        [-100, 40],
        [100, 50],
        [0, 80],
        [-80, -100],
        [70, -100],
      ] as [number, number][],
    [],
  );
  return (
    <group>
      {spots.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 1.5, 0]}>
            <cylinderGeometry args={[0.35, 0.5, 3, 6]} />
            <meshStandardMaterial color="#5c4033" />
          </mesh>
          <mesh position={[0, 4.2, 0]}>
            <sphereGeometry args={[2.2, 10, 10]} />
            <meshStandardMaterial color="#3f6b45" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function SceneContent() {
  return (
    <>
      <color attach="background" args={["#e8eef2"]} />
      <fog attach="fog" args={["#e8eef2", 180, 520]} />
      <ambientLight intensity={0.55} />
      <directionalLight
        castShadow
        position={[80, 120, 40]}
        intensity={1.15}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-far={400}
        shadow-camera-left={-200}
        shadow-camera-right={200}
        shadow-camera-top={200}
        shadow-camera-bottom={-200}
      />
      <Sky sunPosition={[80, 40, 40]} turbidity={6} rayleigh={1.2} />
      <Environment preset="city" />
      <CameraRig />
      <Ground />
      <Paths />
      <Trees />
      {buildings.map((b) => (
        <BuildingMesh key={b.id} building={b} />
      ))}
      <Pois />
      <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={500} blur={2.5} far={40} />
    </>
  );
}

export function CampusScene() {
  return (
    <div className="campus-canvas">
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [120, 140, 160], fov: 45, near: 1, far: 900 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onPointerMissed={() => {
          useCampusStore.getState().selectBuilding(null);
        }}
      >
        <Suspense fallback={null}>
          <SceneContent />
        </Suspense>
      </Canvas>
    </div>
  );
}
