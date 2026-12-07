"use client";

import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { CameraRig } from "./CameraRig";
import { DayNightController } from "./DayNightController";
import { Deferred } from "./Deferred";
import { ProgressiveBuildings } from "./ProgressiveBuildings";
import { getCampusEnclosureBounds } from "./CampusEnclosure";
import { buildingsInPlayArea, getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";
import { useCampusStore } from "@/store/campusStore";

// Code-split heavy layers so the first JS parse stays small
const CampusGround = lazy(() => import("./CampusGround").then((m) => ({ default: m.CampusGround })));
const CitySurround = lazy(() => import("./CampusGround").then((m) => ({ default: m.CitySurround })));
const CampusEnclosure = lazy(() => import("./CampusEnclosure").then((m) => ({ default: m.CampusEnclosure })));
const FootballPitch = lazy(() => import("./FootballPitch").then((m) => ({ default: m.FootballPitch })));
const Roads = lazy(() => import("./Roads").then((m) => ({ default: m.Roads })));
const StreetLife = lazy(() => import("./StreetLife").then((m) => ({ default: m.StreetLife })));
const ParkingLot = lazy(() => import("./ParkingLot").then((m) => ({ default: m.ParkingLot })));
const NatureTrees = lazy(() => import("./NatureTrees").then((m) => ({ default: m.NatureTrees })));

function BootGround() {
  const b = getCampusPlayBounds(80);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, -0.25, b.cz]}>
        <planeGeometry args={[b.w + 500, b.d + 500]} />
        <meshStandardMaterial color="#5a6068" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0, b.cz]} receiveShadow>
        <planeGeometry args={[b.w + 30, b.d + 30]} />
        <meshStandardMaterial color="#4a7d4e" roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[b.cx, 0.08, b.cz]} receiveShadow>
        <circleGeometry args={[Math.min(b.w, b.d) * 0.12, 24]} />
        <meshStandardMaterial color="#d8d0c4" roughness={0.9} />
      </mesh>
    </group>
  );
}

/** Low-poly walking person at GPS position (not a blue blob). */
function UserMarker() {
  const userLocal = useCampusStore((s) => s.userLocal);
  if (!userLocal) return null;
  return (
    <group position={[userLocal[0], 0, userLocal[1]]}>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 20]} />
        <meshBasicMaterial color="#2f7dff" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      {/* legs */}
      <mesh position={[-0.18, 0.45, 0.05]}>
        <capsuleGeometry args={[0.12, 0.45, 4, 8]} />
        <meshStandardMaterial color="#1f3a5c" roughness={0.65} />
      </mesh>
      <mesh position={[0.18, 0.45, 0.05]}>
        <capsuleGeometry args={[0.12, 0.45, 4, 8]} />
        <meshStandardMaterial color="#1f3a5c" roughness={0.65} />
      </mesh>
      {/* torso */}
      <mesh position={[0, 1.15, 0]}>
        <capsuleGeometry args={[0.28, 0.55, 4, 10]} />
        <meshStandardMaterial color="#2f7dff" roughness={0.45} emissive="#1a5ad0" emissiveIntensity={0.25} />
      </mesh>
      {/* arms */}
      <mesh position={[-0.42, 1.15, 0]} rotation={[0, 0, 0.35]}>
        <capsuleGeometry args={[0.09, 0.4, 4, 8]} />
        <meshStandardMaterial color="#2f7dff" roughness={0.5} />
      </mesh>
      <mesh position={[0.42, 1.15, 0]} rotation={[0, 0, -0.35]}>
        <capsuleGeometry args={[0.09, 0.4, 4, 8]} />
        <meshStandardMaterial color="#2f7dff" roughness={0.5} />
      </mesh>
      {/* head */}
      <mesh position={[0, 1.85, 0]}>
        <sphereGeometry args={[0.28, 14, 12]} />
        <meshStandardMaterial color="#f0c9a0" roughness={0.7} />
      </mesh>
    </group>
  );
}

function OutdoorPathLine() {
  const outdoorPath = useCampusStore((s) => s.outdoorPath);
  const { line, glow, arrows } = useMemo(() => {
    if (!outdoorPath || outdoorPath.length < 2) {
      return { line: null as THREE.BufferGeometry | null, glow: null as THREE.BufferGeometry | null, arrows: [] as { x: number; z: number; rot: number }[] };
    }
    try {
      // slight smoothing but keep tension high so it stays on the road
      const pts = outdoorPath.map(([x, z]) => new THREE.Vector3(x, 0.28, z));
      const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.15);
      const segs = Math.max(48, pts.length * 10);
      const line = new THREE.TubeGeometry(curve, segs, 0.95, 10, false);
      const glow = new THREE.TubeGeometry(curve, segs, 1.55, 8, false);
      const arrows: { x: number; z: number; rot: number }[] = [];
      const n = Math.min(18, Math.max(4, Math.floor(outdoorPath.length * 1.2)));
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const p = curve.getPointAt(t);
        const tan = curve.getTangentAt(t);
        arrows.push({ x: p.x, z: p.z, rot: Math.atan2(tan.x, tan.z) });
      }
      return { line, glow, arrows };
    } catch {
      return { line: null, glow: null, arrows: [] };
    }
  }, [outdoorPath]);
  const end = outdoorPath?.length ? outdoorPath[outdoorPath.length - 1] : null;
  const start = outdoorPath?.length ? outdoorPath[0] : null;
  if (!line || !end) return null;
  return (
    <group>
      {glow && (
        <mesh geometry={glow}>
          <meshBasicMaterial color="#7eb6ff" transparent opacity={0.28} depthWrite={false} />
        </mesh>
      )}
      <mesh geometry={line}>
        <meshStandardMaterial color="#1a73e8" emissive="#1a73e8" emissiveIntensity={0.7} roughness={0.35} />
      </mesh>
      {arrows.map((a, i) => (
        <mesh key={i} position={[a.x, 0.42, a.z]} rotation={[-Math.PI / 2, 0, a.rot]}>
          <coneGeometry args={[0.45, 1.1, 3]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
      {start && (
        <mesh position={[start[0], 0.12, start[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.4, 20]} />
          <meshBasicMaterial color="#1a73e8" transparent opacity={0.35} depthWrite={false} />
        </mesh>
      )}
      <group position={[end[0], 0, end[1]]}>
        <mesh position={[0, 2.55, 0]}>
          <sphereGeometry args={[0.58, 14, 12]} />
          <meshStandardMaterial color="#ea4335" emissive="#c5221f" emissiveIntensity={0.5} />
        </mesh>
        <mesh position={[0, 1.4, 0]}>
          <coneGeometry args={[0.38, 1.25, 10]} />
          <meshStandardMaterial color="#ea4335" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.35, 20]} />
          <meshBasicMaterial color="#ea4335" transparent opacity={0.28} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

function SceneContent({ low, enrich }: { low: boolean; enrich: boolean }) {
  const list = useMemo(() => buildingsInPlayArea(), []);
  // shops / arterials sit outside the campus wall (Law is also outside)
  const cityBounds = useMemo(() => getCampusEnclosureBounds(), []);

  return (
    <>
      <DayNightController low={low || !enrich} />
      {/* BootGround only until real ground loads — otherwise planes z-fight while orbiting */}
      {!enrich && <BootGround />}
      <CameraRig />
      <UserMarker />
      <OutdoorPathLine />
      <ProgressiveBuildings buildings={list} />

      {enrich && (
        <>
          <Deferred delayMs={200}>
            <Suspense fallback={<BootGround />}>
              <CampusGround />
              <CampusEnclosure />
              <FootballPitch />
            </Suspense>
          </Deferred>

          <Deferred delayMs={900}>
            <Suspense fallback={null}>
              <Roads />
              <CitySurround b={cityBounds} />
            </Suspense>
          </Deferred>

          <Deferred delayMs={low ? 2400 : 1800}>
            <Suspense fallback={null}>
              {!low && <StreetLife />}
              <ParkingLot />
            </Suspense>
          </Deferred>

          {!low && (
            <Deferred delayMs={2800}>
              <Suspense fallback={null}>
                <NatureTrees low={low} />
              </Suspense>
            </Deferred>
          )}
        </>
      )}
    </>
  );
}

export function CampusScene() {
  const b = getCampusPlayBounds(80);
  const low = useMemo(() => detectGfxQuality() === "low", []);
  const [enrich, setEnrich] = useState(false);
  const [hiDpr, setHiDpr] = useState(false);

  // Let the first frame + camera input land before any heavy work.
  useEffect(() => {
    let idle = 0;
    const t = window.setTimeout(() => {
      const go = () => {
        setEnrich(true);
        window.setTimeout(() => setHiDpr(true), 1200);
      };
      if ("requestIdleCallback" in window) {
        idle = (window as Window & { requestIdleCallback: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback(
          go,
          { timeout: 600 },
        );
      } else {
        go();
      }
    }, 250);
    return () => {
      window.clearTimeout(t);
      if (idle && "cancelIdleCallback" in window) {
        (window as Window & { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idle);
      }
    };
  }, []);

  return (
    <div className="campus-canvas">
      <Canvas
        shadows={enrich && !low}
        dpr={low ? 1 : hiDpr ? [1, 1.75] : 1}
        camera={{ position: [b.cx + 90, 110, b.cz + 140], fov: 46, near: 0.8, far: 1600 }}
        gl={{
          antialias: enrich && !low,
          alpha: false,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          stencil: false,
          // large flat grounds shimmer when orbiting without this
          logarithmicDepthBuffer: true,
        }}
        onCreated={({ gl, scene }) => {
          gl.toneMappingExposure = 1.25;
          gl.shadowMap.enabled = false;
          // soft ground haze — avoids hard sky-blue letterbox bands on mobile
          gl.setClearColor("#5f7d68", 1);
          scene.background = new THREE.Color("#5f7d68");
        }}
        onPointerMissed={() => useCampusStore.getState().selectBuilding(null)}
      >
        <SceneContent low={low} enrich={enrich} />
      </Canvas>
    </div>
  );
}
