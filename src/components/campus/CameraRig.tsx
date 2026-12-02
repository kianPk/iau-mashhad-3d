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
  const userDriving = useRef(false);
  const bounds = getCampusPlayBounds(90);
  const mobile = useMemo(() => detectGfxQuality() === "low", []);

  useEffect(() => {
    if (!cameraTarget || !controls.current) return;
    // Don't fight the user if they are actively dragging
    if (userDriving.current) return;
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
    const c = controls.current;
    const step = Math.min(dt, 0.05);

    if (anim.current > 0 && !userDriving.current) {
      anim.current = Math.max(0, anim.current - step * 1.8);
      const t = 1 - anim.current;
      const ease = t * t * (3 - 2 * t);
      camera.position.lerp(goalCam.current, 0.12 + ease * 0.2);
      c.target.lerp(goal.current, 0.14 + ease * 0.22);
      c.update();
      return;
    }

    if (!interior) {
      const t = c.target;
      const pad = 4;
      // Hard clamp — soft push previously felt like a stuck camera at edges
      t.x = THREE.MathUtils.clamp(t.x, bounds.minX + pad, bounds.maxX - pad);
      t.z = THREE.MathUtils.clamp(t.z, bounds.minZ + pad, bounds.maxZ - pad);
      t.y = THREE.MathUtils.clamp(t.y, 0, 48);
    }

    c.update();
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={mobile ? 0.18 : 0.1}
      enablePan
      screenSpacePanning
      panSpeed={mobile ? 2.6 : 1.35}
      rotateSpeed={mobile ? 0.75 : 0.95}
      zoomSpeed={mobile ? 1.4 : 1.25}
      minDistance={interior ? 12 : 16}
      maxDistance={interior ? 220 : 480}
      maxPolarAngle={interior ? Math.PI * 0.49 : Math.PI * 0.495}
      minPolarAngle={interior ? 0.1 : 0.1}
      target={interior ? [22, 8, 22] : [bounds.cx, 4, bounds.cz]}
      onStart={() => {
        userDriving.current = true;
        anim.current = 0;
      }}
      onEnd={() => {
        userDriving.current = false;
      }}
    />
  );
}
