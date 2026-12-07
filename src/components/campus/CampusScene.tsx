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

function UserMarker() {
  const userLocal = useCampusStore((s) => s.userLocal);
  if (!userLocal) return null;
  return (
    <group position={[userLocal[0], 0, userLocal[1]]}>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.4, 16]} />
        <meshBasicMaterial color="#2f7dff" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <sphereGeometry args={[0.7, 12, 10]} />
        <meshStandardMaterial color="#2f7dff" emissive="#1a5ad0" emissiveIntensity={0.65} />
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
      return new THREE.TubeGeometry(curve, Math.max(16, pts.length * 4), 0.55, 6, false);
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
        camera={{ position: [b.cx + 130, 78, b.cz + 175], fov: 40, near: 0.8, far: 1600 }}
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
          gl.setClearColor("#7ea8c0", 1);
          scene.background = new THREE.Color("#7ea8c0");
        }}
        onPointerMissed={() => useCampusStore.getState().selectBuilding(null)}
      >
        <SceneContent low={low} enrich={enrich} />
      </Canvas>
    </div>
  );
}
