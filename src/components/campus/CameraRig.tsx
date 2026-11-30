"use client";

import { useEffect, useMemo, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { useCampusStore } from "@/store/campusStore";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";

export function CameraRig({ interior }: { interior?: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, gl } = useThree();
  const cameraTarget = useCampusStore((s) => s.cameraTarget);
  const focusKey = useCampusStore((s) => s.cameraFocusKey);
  const cameraPreset = useCampusStore((s) => s.cameraPreset);
  const goal = useRef(new THREE.Vector3());
  const goalCam = useRef(new THREE.Vector3());
  const anim = useRef(0);
  const bounds = getCampusPlayBounds(90);
  const mobile = useMemo(() => detectGfxQuality() === "low", []);

  useEffect(() => {
    if (!cameraTarget || !controls.current) return;
    goal.current.set(...cameraTarget);
    if (interior) {
      goalCam.current.copy(goal.current).add(new THREE.Vector3(32, 24, 38));
    } else if (cameraPreset === "overview") {
      goalCam.current.set(goal.current.x + 28, 168, goal.current.z + 145);
    } else {
      goalCam.current.set(goal.current.x + 25, goal.current.y + 14, goal.current.z + 42);
    }
    anim.current = 1;
  }, [cameraTarget, focusKey, interior, cameraPreset]);

  // One-finger pan on phones (map-style); two fingers rotate/zoom
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    if (mobile) {
      c.touches.ONE = THREE.TOUCH.PAN;
      c.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
      c.mouseButtons.LEFT = THREE.MOUSE.PAN;
      c.mouseButtons.RIGHT = THREE.MOUSE.ROTATE;
      c.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
    } else {
      c.touches.ONE = THREE.TOUCH.ROTATE;
      c.touches.TWO = THREE.TOUCH.DOLLY_PAN;
      c.mouseButtons.LEFT = THREE.MOUSE.ROTATE;
      c.mouseButtons.RIGHT = THREE.MOUSE.PAN;
      c.mouseButtons.MIDDLE = THREE.MOUSE.DOLLY;
    }
  }, [mobile, interior]);

  // Prevent page scroll while dragging the canvas on iOS
  useEffect(() => {
    const el = gl.domElement;
    const prevent = (e: TouchEvent) => {
      if (e.touches.length >= 1) e.preventDefault();
    };
    el.addEventListener("touchmove", prevent, { passive: false });
    return () => el.removeEventListener("touchmove", prevent);
  }, [gl]);

  useFrame((_, dt) => {
    if (!controls.current) return;

    if (anim.current > 0) {
      anim.current = Math.max(0, anim.current - dt * 1.45);
      const t = 1 - anim.current;
      const ease = t * t * (3 - 2 * t);
      camera.position.lerp(goalCam.current, 0.1 + ease * 0.14);
      controls.current.target.lerp(goal.current, 0.12 + ease * 0.16);
    }

    if (!interior) {
      const t = controls.current.target;
      const pad = 8;
      const soft = mobile ? 0.04 : 0.1;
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
      dampingFactor={mobile ? 0.14 : 0.08}
      enablePan
      screenSpacePanning
      panSpeed={mobile ? 2.4 : 1.15}
      rotateSpeed={mobile ? 0.7 : 0.88}
      zoomSpeed={mobile ? 1.35 : 1.2}
      minDistance={interior ? 12 : 18}
      maxDistance={interior ? 220 : 420}
      maxPolarAngle={interior ? Math.PI * 0.49 : Math.PI * 0.495}
      minPolarAngle={interior ? 0.1 : 0.12}
      target={interior ? [22, 8, 22] : [bounds.cx, 4, bounds.cz]}
    />
  );
}
