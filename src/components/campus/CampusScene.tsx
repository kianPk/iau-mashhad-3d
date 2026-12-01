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

function ParkTrees({ low }: { low: boolean }) {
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
    const count = low ? 36 : 120;
    for (let i = 0; i < count; i++) {
      const x = b.minX + 22 + rnd() * (b.w - 44);
      const z = b.minZ + 22 + rnd() * (b.d - 44);
      if (Math.hypot(x - b.cx, z - b.cz) < 32) continue;
      if (inParking(x, z)) continue;
      const kind = rnd() > 0.72 ? "cypress" : rnd() > 0.55 ? "bush" : "round";
      list.push([x, z, 0.75 + rnd() * 0.85, kind]);
    }
    if (!low) {
      for (let i = 0; i < 18; i++) {
        list.push([b.cx - 40 + i * 4.6, b.cz + 28, 0.9 + (i % 3) * 0.05, "bush"]);
      }
    }
    return list;
  }, [b.cx, b.cz, b.d, b.minX, b.minZ, b.w, low]);

  const cast = !low;
  const segs = low ? 8 : 12;

  return (
    <group>
      {trees.map(([x, z, scale, kind], i) => {
        if (kind === "bush") {
          return (
            <group key={i} position={[x, 0.05, z]} scale={scale * 0.85}>
              <mesh position={[0, 0.7, 0]} castShadow={cast}>
                <sphereGeometry args={[0.95, segs, Math.max(6, segs - 2)]} />
                <meshStandardMaterial color="#2d6b38" roughness={0.85} />
              </mesh>
            </group>
          );
        }
        if (kind === "cypress") {
          return (
            <group key={i} position={[x, 0.05, z]} scale={scale}>
              <mesh position={[0, 1.5, 0]} castShadow={cast}>
                <cylinderGeometry args={[0.16, 0.26, 3.0, 6]} />
                <meshStandardMaterial color="#3d2a1e" roughness={0.92} />
              </mesh>
              <mesh position={[0, 4.2, 0]} castShadow={cast}>
                <coneGeometry args={[0.95, 4.6, segs]} />
                <meshStandardMaterial color="#1a4f2c" roughness={0.7} />
              </mesh>
            </group>
          );
        }
        return (
          <group key={i} position={[x, 0.05, z]} scale={scale}>
            <mesh position={[0, 1.35, 0]} castShadow={cast}>
              <cylinderGeometry args={[0.2, 0.32, 2.7, 6]} />
              <meshStandardMaterial color="#4a3224" roughness={0.92} />
            </mesh>
            <mesh position={[0, 3.6, 0]} castShadow={cast}>
              <icosahedronGeometry args={[1.7, low ? 0 : 1]} />
              <meshStandardMaterial color="#246b34" roughness={0.72} />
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

function SceneContent({ low }: { low: boolean }) {
  const list = useMemo(() => buildingsInPlayArea(), []);
  const b = getCampusPlayBounds(80);

  return (
    <>
      <color attach="background" args={["#7ea0b8"]} />
      <fog attach="fog" args={["#8eabc0", low ? 160 : 220, low ? 480 : 620]} />

      <ambientLight intensity={low ? 0.55 : 0.38} />
      <hemisphereLight args={["#e8f3ff", "#5f7348", low ? 0.85 : 0.72]} />
      <directionalLight
        castShadow={!low}
        position={[140, 190, 80]}
        intensity={low ? 1.55 : 2.05}
        color="#fff4e0"
        shadow-mapSize={low ? [512, 512] : [2048, 2048]}
        shadow-camera-far={700}
        shadow-camera-left={-280}
        shadow-camera-right={280}
        shadow-camera-top={280}
        shadow-camera-bottom={-280}
        shadow-bias={-0.0002}
        shadow-normalBias={0.035}
      />
      {!low && <directionalLight position={[-90, 60, -70]} intensity={0.35} color="#a8c4e0" />}

      <Sky sunPosition={[120, 40, 50]} turbidity={3.2} rayleigh={0.65} mieCoefficient={0.004} mieDirectionalG={0.85} />
      {!low && (
        <Clouds material={THREE.MeshLambertMaterial}>
          <Cloud seed={1} position={[b.cx - 80, 95, b.cz - 40]} opacity={0.4} speed={0.12} bounds={[90, 14, 45]} segments={24} volume={32} color="#ffffff" />
          <Cloud seed={2} position={[b.cx + 110, 105, b.cz + 50]} opacity={0.32} speed={0.08} bounds={[80, 12, 40]} segments={20} volume={26} color="#eef3ff" />
        </Clouds>
      )}

      <Suspense fallback={null}>
        {!low && <Environment preset="city" environmentIntensity={0.7} />}
        <CampusGround />
      </Suspense>
      <Suspense fallback={null}>
        <Roads />
      </Suspense>
      {!low && <StreetLife />}
      <ParkingLot />
      <ParkTrees low={low} />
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
        shadows={!low}
        dpr={low ? [1, 1.25] : [1, 1.75]}
        camera={{ position: [b.cx + 130, 78, b.cz + 175], fov: 40, near: low ? 2 : 1, far: low ? 900 : 1800 }}
        gl={{
          antialias: !low,
          alpha: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          logarithmicDepthBuffer: low,
        }}
        onCreated={({ gl, scene }) => {
          gl.toneMappingExposure = low ? 1.1 : 1.22;
          gl.shadowMap.enabled = !low;
          if (!low) gl.shadowMap.type = THREE.PCFSoftShadowMap;
          gl.setClearColor("#7ea0b8", 1);
          scene.background = new THREE.Color("#7ea0b8");
        }}
        onPointerMissed={() => useCampusStore.getState().selectBuilding(null)}
      >
        <SceneContent low={low} />
      </Canvas>
    </div>
  );
}
