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
  /** Straight road segments only — no CatmullRom that cuts through walls. */
  const segs = useMemo(() => {
    if (!outdoorPath || outdoorPath.length < 2) return [] as { x: number; z: number; len: number; rot: number }[];
    const out: { x: number; z: number; len: number; rot: number }[] = [];
    for (let i = 0; i < outdoorPath.length - 1; i++) {
      const a = outdoorPath[i];
      const b = outdoorPath[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.4) continue;
      out.push({
        x: (a[0] + b[0]) / 2,
        z: (a[1] + b[1]) / 2,
        len,
        rot: Math.atan2(dx, dz),
      });
    }
    return out;
  }, [outdoorPath]);
  const arrows = useMemo(() => {
    if (!outdoorPath || outdoorPath.length < 2) return [] as { x: number; z: number; rot: number }[];
    const list: { x: number; z: number; rot: number }[] = [];
    for (let i = 0; i < outdoorPath.length - 1; i++) {
      const a = outdoorPath[i];
      const b = outdoorPath[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 4) continue;
      list.push({
        x: a[0] + dx * 0.55,
        z: a[1] + dz * 0.55,
        rot: Math.atan2(dx, dz),
      });
    }
    return list.slice(0, 24);
  }, [outdoorPath]);
  const end = outdoorPath?.length ? outdoorPath[outdoorPath.length - 1] : null;
  const start = outdoorPath?.length ? outdoorPath[0] : null;
  if (!segs.length || !end) return null;
  return (
    <group>
      {segs.map((s, i) => (
        <group key={i}>
          <mesh position={[s.x, 0.2, s.z]} rotation={[0, s.rot, 0]}>
            <boxGeometry args={[3.1, 0.06, s.len + 0.2]} />
            <meshBasicMaterial color="#8ab4f8" transparent opacity={0.55} depthWrite={false} />
          </mesh>
          <mesh position={[s.x, 0.34, s.z]} rotation={[0, s.rot, 0]}>
            <boxGeometry args={[1.7, 0.14, s.len + 0.08]} />
            <meshStandardMaterial color="#1a73e8" emissive="#1a73e8" emissiveIntensity={1.05} roughness={0.35} />
          </mesh>
        </group>
      ))}
      {arrows.map((a, i) => (
        <mesh key={`a-${i}`} position={[a.x, 0.55, a.z]} rotation={[Math.PI / 2, a.rot, 0]}>
          <coneGeometry args={[0.7, 1.55, 3]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
      {start && (
        <mesh position={[start[0], 0.14, start[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.1, 24]} />
          <meshBasicMaterial color="#1a73e8" transparent opacity={0.45} depthWrite={false} />
        </mesh>
      )}
      <group position={[end[0], 0, end[1]]}>
        <mesh position={[0, 2.9, 0]}>
          <sphereGeometry args={[0.72, 14, 12]} />
          <meshStandardMaterial color="#ea4335" emissive="#c5221f" emissiveIntensity={0.7} />
        </mesh>
        <mesh position={[0, 1.5, 0]}>
          <coneGeometry args={[0.48, 1.45, 10]} />
          <meshStandardMaterial color="#ea4335" roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.85, 22]} />
          <meshBasicMaterial color="#ea4335" transparent opacity={0.38} depthWrite={false} />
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
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }}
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
          // sky clear — scene sky/fog take over; avoid solid letterbox bands
          gl.setClearColor("#b7cce0", 1);
          scene.background = new THREE.Color("#b7cce0");
          const canvas = gl.domElement;
          canvas.style.display = "block";
          canvas.style.width = "100%";
          canvas.style.height = "100%";
        }}
        onPointerMissed={() => useCampusStore.getState().selectBuilding(null)}
      >
        <SceneContent low={low} enrich={enrich} />
      </Canvas>
    </div>
  );
}
