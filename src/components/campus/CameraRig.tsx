"use client";

import { useEffect, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { useCampusStore } from "@/store/campusStore";
import { getCampusPlayBounds } from "@/lib/campusBounds";

export function CameraRig({ interior }: { interior?: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraTarget = useCampusStore((s) => s.cameraTarget);
  const focusKey = useCampusStore((s) => s.cameraFocusKey);
  const cameraPreset = useCampusStore((s) => s.cameraPreset);
  const goal = useRef(new THREE.Vector3());
  const goalCam = useRef(new THREE.Vector3());
  const anim = useRef(0);
  const bounds = getCampusPlayBounds(90);

  useEffect(() => {
    if (!cameraTarget || !controls.current) return;
    goal.current.set(...cameraTarget);
    if (interior) {
      // pull farther so stacked floors (همکف / اول / دوم) stay clearly separated
      goalCam.current.copy(goal.current).add(new THREE.Vector3(32, 24, 38));
    } else if (cameraPreset === "overview") {
      // high top-down campus overview after exiting a building
      goalCam.current.set(goal.current.x + 28, 168, goal.current.z + 145);
    } else {
      // further south & elevated — looking north at the facade
      goalCam.current.set(goal.current.x + 25, goal.current.y + 14, goal.current.z + 42);
    }
    anim.current = 1;
  }, [cameraTarget, focusKey, interior, cameraPreset]);

  useFrame((_, dt) => {
    if (!controls.current) return;

    if (anim.current > 0) {
      anim.current = Math.max(0, anim.current - dt * 1.45);
      const t = 1 - anim.current;
      const ease = t * t * (3 - 2 * t);
      camera.position.lerp(goalCam.current, 0.1 + ease * 0.14);
      controls.current.target.lerp(goal.current, 0.12 + ease * 0.16);
    }

    // soft XZ nudge only — never force look-at Y to ground (that hid facades)
    if (!interior) {
      const t = controls.current.target;
      const pad = 8;
      const soft = 0.1;
      if (t.x < bounds.minX + pad) t.x += (bounds.minX + pad - t.x) * soft;
      if (t.x > bounds.maxX - pad) t.x += (bounds.maxX - pad - t.x) * soft;
      if (t.z < bounds.minZ + pad) t.z += (bounds.minZ + pad - t.z) * soft;
      if (t.z > bounds.maxZ - pad) t.z += (bounds.maxZ - pad - t.z) * soft;
      t.y = THREE.MathUtils.clamp(t.y, 0, 40);
    }

    controls.current.update();
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enablePan
      screenSpacePanning
      panSpeed={1.15}
      rotateSpeed={0.88}
      zoomSpeed={1.2}
      minDistance={interior ? 12 : 18}
      maxDistance={interior ? 220 : 420}
      maxPolarAngle={interior ? Math.PI * 0.49 : Math.PI * 0.495}
      minPolarAngle={interior ? 0.1 : 0.12}
      target={interior ? [22, 8, 22] : [bounds.cx, 4, bounds.cz]}
    />
  );
}
