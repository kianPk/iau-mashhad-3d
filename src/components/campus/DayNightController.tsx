"use client";

import { useEffect, useMemo, useState } from "react";
import { useThree } from "@react-three/fiber";
import { Sky } from "@react-three/drei";
import * as THREE from "three";
import { getDayNightState, type DayNightState } from "@/lib/dayNight";
import { useCampusStore } from "@/store/campusStore";

function useLiveDayNight(pollMs = 30_000): DayNightState {
  const [state, setState] = useState(() => getDayNightState());
  useEffect(() => {
    const tick = () => setState(getDayNightState());
    tick();
    const id = window.setInterval(tick, pollMs);
    const onVis = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [pollMs]);
  return state;
}

/** Syncs real Tehran time → lights, fog, sky, exposure, store nightFactor. */
export function DayNightController({ low = false }: { low?: boolean }) {
  const dn = useLiveDayNight();
  const setNightFactor = useCampusStore((s) => s.setNightFactor);
  const { gl, scene } = useThree();

  useEffect(() => {
    setNightFactor(dn.night);
  }, [dn.night, setNightFactor]);

  useEffect(() => {
    gl.toneMappingExposure = dn.exposure;
    gl.setClearColor(dn.clearColor, 1);
    scene.background = new THREE.Color(dn.clearColor);
  }, [dn.clearColor, dn.exposure, gl, scene]);

  const sunPos = useMemo(
    () => new THREE.Vector3(...dn.sunPosition),
    [dn.sunPosition],
  );

  const fogNear = low ? Math.max(80, dn.fogNear * 0.75) : dn.fogNear;
  const fogFar = low ? Math.max(360, dn.fogFar * 0.75) : dn.fogFar;
  const shadowSize = low ? 512 : 1024;

  return (
    <>
      <color attach="background" args={[dn.clearColor]} />
      <fog attach="fog" args={[dn.fogColor, fogNear, fogFar]} />

      {!low && (
        <Sky
          distance={450000}
          sunPosition={sunPos}
          turbidity={dn.skyTurbidity + 1.2}
          rayleigh={Math.min(0.55, dn.skyRayleigh * 0.7)}
          mieCoefficient={dn.isNight ? 0.001 : 0.004}
          mieDirectionalG={dn.isNight ? 0.6 : 0.85}
        />
      )}

      <ambientLight intensity={dn.ambient} color={dn.isNight ? "#8aa0c0" : "#fff6ea"} />
      <hemisphereLight
        args={[
          dn.isNight ? "#1a2840" : "#eef6ff",
          dn.isNight ? "#0a1018" : "#5f7348",
          dn.hemi,
        ]}
      />
      <directionalLight
        castShadow
        position={dn.sunPosition}
        intensity={dn.sunIntensity * (low ? 0.9 : 1.05)}
        color={dn.isNight ? "#6a7fa0" : "#fff2dc"}
        shadow-mapSize={[shadowSize, shadowSize]}
        shadow-camera-far={620}
        shadow-camera-left={-200}
        shadow-camera-right={200}
        shadow-camera-top={200}
        shadow-camera-bottom={-200}
        shadow-bias={-0.00015}
        shadow-normalBias={0.028}
      />
      <directionalLight
        position={[-100, 70, -80]}
        intensity={dn.fillIntensity * (low ? 0.7 : 1)}
        color={dn.isNight ? "#3a5078" : "#a8c8e8"}
      />
      {!dn.isNight && (
        <directionalLight position={[40, 30, 120]} intensity={0.18 + dn.daylight * 0.12} color="#ffe6c4" />
      )}
    </>
  );
}
