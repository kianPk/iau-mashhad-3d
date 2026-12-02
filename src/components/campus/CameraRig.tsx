"use client";

import { useEffect, useMemo, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import * as THREE from "three";
import { useCampusStore } from "@/store/campusStore";
import { getCampusPlayBounds } from "@/lib/campusBounds";
import { detectGfxQuality } from "@/lib/gfxQuality";

/**
 * Minimal orbit rig. Do NOT:
 * - pass a new `target={[...]}` every render (resets look-at)
 * - call controls.update() here (drei already does)
 * - soft/hard-clamp the target every frame (fights pan/rotate)
 */
export function CameraRig({ interior }: { interior?: boolean }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, gl } = useThree();
  const cameraTarget = useCampusStore((s) => s.cameraTarget);
  const focusKey = useCampusStore((s) => s.cameraFocusKey);
  const cameraPreset = useCampusStore((s) => s.cameraPreset);
  const bounds = useMemo(() => getCampusPlayBounds(90), []);
  const mobile = useMemo(() => detectGfxQuality() === "low", []);
  const ready = useRef(false);

  const goal = useRef(new THREE.Vector3(bounds.cx, 4, bounds.cz));
  const goalCam = useRef(new THREE.Vector3(bounds.cx + 130, 78, bounds.cz + 175));
  const anim = useRef(0);
  const dragging = useRef(false);

  // Initial look-at once
  useEffect(() => {
    const c = controls.current;
    if (!c || ready.current) return;
    c.target.set(bounds.cx, 4, bounds.cz);
    c.update();
    ready.current = true;
  }, [bounds.cx, bounds.cz, interior]);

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

  useEffect(() => {
    const el = gl.domElement;
    const prevent = (e: TouchEvent) => {
      if (e.touches.length >= 1) e.preventDefault();
    };
    el.addEventListener("touchmove", prevent, { passive: false });
    return () => el.removeEventListener("touchmove", prevent);
  }, [gl]);

  useEffect(() => {
    if (!cameraTarget || !controls.current || dragging.current) return;
    goal.current.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
    if (interior) {
      goalCam.current.set(goal.current.x + 32, goal.current.y + 24, goal.current.z + 38);
    } else if (cameraPreset === "overview") {
      goalCam.current.set(goal.current.x + 28, 168, goal.current.z + 145);
    } else {
      goalCam.current.set(goal.current.x + 25, goal.current.y + 14, goal.current.z + 42);
    }
    anim.current = 1;
  }, [cameraTarget, focusKey, interior, cameraPreset]);

  useFrame((_, dt) => {
    const c = controls.current;
    if (!c || anim.current <= 0 || dragging.current) return;
    anim.current = Math.max(0, anim.current - Math.min(dt, 0.05) * 2.2);
    const t = 1 - anim.current;
    const ease = t * t * (3 - 2 * t);
    camera.position.lerp(goalCam.current, 0.15 + ease * 0.25);
    c.target.lerp(goal.current, 0.18 + ease * 0.28);
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      domElement={gl.domElement}
      enableDamping
      dampingFactor={0.12}
      enablePan
      enableRotate
      enableZoom
      screenSpacePanning
      panSpeed={mobile ? 2.8 : 1.5}
      rotateSpeed={mobile ? 0.8 : 1}
      zoomSpeed={mobile ? 1.45 : 1.3}
      minDistance={interior ? 10 : 12}
      maxDistance={interior ? 260 : 560}
      maxPolarAngle={Math.PI * 0.49}
      minPolarAngle={0.08}
      onStart={() => {
        dragging.current = true;
        anim.current = 0;
      }}
      onEnd={() => {
        dragging.current = false;
      }}
    />
  );
}
