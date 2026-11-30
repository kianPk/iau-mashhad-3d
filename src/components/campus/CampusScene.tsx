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
import { ParkingLot, parkingExclusionPads } from "./ParkingLot";
import { buildingsInPlayArea, getCampusPlayBounds } from "@/lib/campusBounds";
import { useCampusStore } from "@/store/campusStore";

function ParkTrees() {
  const b = getCampusPlayBounds(55);
  const trees = useMemo(() => {
    const list: [number, number, number, "round" | "cypress" | "bush"][] = [];
    const pads = parkingExclusionPads();
    const inParking = (x: number, z: number) =>
      pads.some((p) => x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ);
    let s = 17;
    const rnd = () => {
      s = (s * 16807) % 2147483647;
      return (s & 0xffff) / 0xffff;
    };
    for (let i = 0; i < 120; i++) {
      const x = b.minX + 22 + rnd() * (b.w - 44);
      const z = b.minZ + 22 + rnd() * (b.d - 44);
      if (Math.hypot(x - b.cx, z - b.cz) < 32) continue;
      if (inParking(x, z)) continue;
      const kind = rnd() > 0.72 ? "cypress" : rnd() > 0.55 ? "bush" : "round";
      list.push([x, z, 0.75 + rnd() * 0.85, kind]);
    }
    // formal hedge row near center
    for (let i = 0; i < 18; i++) {
      list.push([b.cx - 40 + i * 4.6, b.cz + 28, 0.9 + (i % 3) * 0.05, "bush"]);
    }
    return list;
  }, [b.cx, b.cz, b.d, b.minX, b.minZ, b.w]);

  return (
    <group>
      {trees.map(([x, z, scale, kind], i) => {
        if (kind === "bush") {
          return (
            <group key={i} position={[x, 0.05, z]} scale={scale * 0.85}>
              <mesh position={[0, 0.7, 0]} castShadow>
                <sphereGeometry args={[0.95, 12, 10]} />
                <meshStandardMaterial color="#2d6b38" roughness={0.85} />
              </mesh>
              <mesh position={[0.35, 0.85, 0.2]} castShadow>
                <sphereGeometry args={[0.55, 10, 8]} />
                <meshStandardMaterial color="#3a8244" roughness={0.85} />
              </mesh>
            </group>
          );
        }
        if (kind === "cypress") {
          return (
            <group key={i} position={[x, 0.05, z]} scale={scale}>
              <mesh position={[0, 1.5, 0]} castShadow>
                <cylinderGeometry args={[0.16, 0.26, 3.0, 8]} />
                <meshStandardMaterial color="#3d2a1e" roughness={0.92} />
              </mesh>
              <mesh position={[0, 4.2, 0]} castShadow>
                <coneGeometry args={[0.95, 4.6, 12]} />
                <meshStandardMaterial color="#1a4f2c" roughness={0.7} />
              </mesh>
              <mesh position={[0, 6.4, 0]} castShadow>
                <coneGeometry args={[0.65, 2.4, 10]} />
                <meshStandardMaterial color="#246338" roughness={0.7} />
              </mesh>
            </group>
          );
        }
        return (
          <group key={i} position={[x, 0.05, z]} scale={scale}>
            <mesh position={[0, 1.35, 0]} castShadow>
              <cylinderGeometry args={[0.2, 0.32, 2.7, 8]} />
              <meshStandardMaterial color="#4a3224" roughness={0.92} />
            </mesh>
            <mesh position={[0, 3.6, 0]} castShadow>
              <icosahedronGeometry args={[1.7, 1]} />
              <meshStandardMaterial color="#246b34" roughness={0.72} />
            </mesh>
            <mesh position={[0.55, 4.2, -0.25]} castShadow>
              <icosahedronGeometry args={[1.15, 1]} />
              <meshStandardMaterial color="#348a42" roughness={0.7} />
            </mesh>
            <mesh position={[-0.45, 4.0, 0.35]} castShadow>
              <icosahedronGeometry args={[1.0, 1]} />
              <meshStandardMaterial color="#1f5c30" roughness={0.74} />
            </mesh>
          </group>
        );
      })}
    </group>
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

function SceneContent() {
  const list = useMemo(() => buildingsInPlayArea(), []);
  const b = getCampusPlayBounds(80);

  return (
    <>
      <color attach="background" args={["#7ea0b8"]} />
      <fog attach="fog" args={["#8eabc0", 220, 620]} />

      <ambientLight intensity={0.38} />
      <hemisphereLight args={["#e8f3ff", "#5f7348", 0.72]} />
      <directionalLight
        castShadow
        position={[140, 190, 80]}
        intensity={2.05}
        color="#fff4e0"
        shadow-mapSize={[3072, 3072]}
        shadow-camera-far={700}
        shadow-camera-left={-280}
        shadow-camera-right={280}
        shadow-camera-top={280}
        shadow-camera-bottom={-280}
        shadow-bias={-0.0002}
        shadow-normalBias={0.035}
      />
      <directionalLight position={[-90, 60, -70]} intensity={0.35} color="#a8c4e0" />

      <Sky sunPosition={[120, 40, 50]} turbidity={3.2} rayleigh={0.65} mieCoefficient={0.004} mieDirectionalG={0.85} />
      <Clouds material={THREE.MeshLambertMaterial}>
        <Cloud seed={1} position={[b.cx - 80, 95, b.cz - 40]} opacity={0.4} speed={0.12} bounds={[90, 14, 45]} segments={24} volume={32} color="#ffffff" />
        <Cloud seed={2} position={[b.cx + 110, 105, b.cz + 50]} opacity={0.32} speed={0.08} bounds={[80, 12, 40]} segments={20} volume={26} color="#eef3ff" />
      </Clouds>

      <Suspense fallback={null}>
        <Environment preset="city" environmentIntensity={0.7} />
        <CampusGround />
      </Suspense>
      <Suspense fallback={null}>
        <Roads />
      </Suspense>
      <StreetLife />
      <ParkingLot />
      <ParkTrees />
      <CampusGate cx={b.cx} maxZ={b.maxZ} />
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

  return (
    <div className="campus-canvas">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [b.cx + 130, 78, b.cz + 175], fov: 40, near: 0.5, far: 1800 }}
        gl={{
          antialias: true,
          alpha: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
        }}
        onCreated={({ gl, scene }) => {
          gl.toneMappingExposure = 1.22;
          gl.shadowMap.type = THREE.PCFSoftShadowMap;
          gl.setClearColor("#7ea0b8", 1);
          scene.background = new THREE.Color("#7ea0b8");
        }}
        onPointerMissed={() => useCampusStore.getState().selectBuilding(null)}
      >
        <SceneContent />
      </Canvas>
    </div>
  );
}
