"use client";

import { useEffect, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { useCampusStore } from "@/store/campusStore";

export function CameraRig({ interior }: { interior?: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraTarget = useCampusStore((s) => s.cameraTarget);
  const focusKey = useCampusStore((s) => s.cameraFocusKey);
  const goal = useRef(new THREE.Vector3());
  const goalCam = useRef(new THREE.Vector3());
  const anim = useRef(0);

  useEffect(() => {
    if (!cameraTarget || !controls.current) return;
    goal.current.set(...cameraTarget);
    const offset = interior ? new THREE.Vector3(18, 22, 18) : new THREE.Vector3(55, 70, 55);
    goalCam.current.copy(goal.current).add(offset);
    anim.current = 1;
  }, [cameraTarget, focusKey, interior]);

  useFrame((_, dt) => {
    if (anim.current <= 0 || !controls.current) return;
    anim.current = Math.max(0, anim.current - dt * 1.4);
    const t = 1 - anim.current;
    const ease = t * t * (3 - 2 * t);
    camera.position.lerp(goalCam.current, 0.08 + ease * 0.12);
    controls.current.target.lerp(goal.current, 0.1 + ease * 0.15);
    controls.current.update();
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={interior ? 8 : 40}
      maxDistance={interior ? 80 : 420}
      maxPolarAngle={Math.PI * 0.48}
      target={interior ? [0, 2, 0] : [0, 0, 0]}
    />
  );
}
