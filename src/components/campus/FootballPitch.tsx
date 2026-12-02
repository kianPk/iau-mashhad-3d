"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { getGrassTexture } from "./envTextures";

/**
 * Grass pitch east of Engineering, north of sports hall (from satellite).
 */
export const FOOTBALL_PITCH = {
  cx: 112,
  cz: 118,
  width: 48,
  length: 75,
} as const;

export function pitchExclusionPad() {
  const { cx, cz, width, length } = FOOTBALL_PITCH;
  const pad = 6;
  return {
    minX: cx - width / 2 - pad,
    maxX: cx + width / 2 + pad,
    minZ: cz - length / 2 - pad,
    maxZ: cz + length / 2 + pad,
  };
}

function makeMarkingsTexture() {
  const W = 640;
  const H = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, W, H);

  const stroke = (fn: () => void, width = 5) => {
    ctx.strokeStyle = "rgba(255,255,255,0.92)";
    ctx.lineWidth = width;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    fn();
    ctx.stroke();
  };

  const pad = 28;
  const L = pad;
  const R = W - pad;
  const T = pad;
  const B = H - pad;
  const mx = W / 2;
  const my = H / 2;

  stroke(() => ctx.rect(L, T, R - L, B - T), 6);
  stroke(() => {
    ctx.moveTo(L, my);
    ctx.lineTo(R, my);
  }, 5);
  stroke(() => ctx.arc(mx, my, 72, 0, Math.PI * 2), 5);
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath();
  ctx.arc(mx, my, 5, 0, Math.PI * 2);
  ctx.fill();

  const box = (goalY: number, dir: 1 | -1) => {
    const boxD = 118;
    const boxW = 268;
    const sixD = 42;
    const sixW = 128;
    const y1 = goalY + dir * boxD;
    const y6 = goalY + dir * sixD;
    stroke(() => {
      ctx.moveTo(mx - boxW / 2, goalY);
      ctx.lineTo(mx - boxW / 2, y1);
      ctx.lineTo(mx + boxW / 2, y1);
      ctx.lineTo(mx + boxW / 2, goalY);
    });
    stroke(() => {
      ctx.moveTo(mx - sixW / 2, goalY);
      ctx.lineTo(mx - sixW / 2, y6);
      ctx.lineTo(mx + sixW / 2, y6);
      ctx.lineTo(mx + sixW / 2, goalY);
    });
    ctx.beginPath();
    ctx.arc(mx, goalY + dir * 72, 4.5, 0, Math.PI * 2);
    ctx.fill();
    stroke(() => {
      ctx.arc(mx, goalY + dir * 72, 55, dir > 0 ? -1.05 : Math.PI - 1.05, dir > 0 ? 1.05 : Math.PI + 1.05);
    }, 4);
  };
  box(T, 1);
  box(B, -1);

  // corners
  for (const [cx, cy, a0, a1] of [
    [L, T, 0, Math.PI / 2],
    [R, T, Math.PI / 2, Math.PI],
    [L, B, -Math.PI / 2, 0],
    [R, B, Math.PI, Math.PI * 1.5],
  ] as const) {
    stroke(() => ctx.arc(cx, cy, 18, a0, a1), 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function makeStripeOverlay() {
  const W = 256;
  const H = 512;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const bands = 14;
  for (let i = 0; i < bands; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.08)";
    ctx.fillRect(0, (i / bands) * H, W, H / bands + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function Goal({ z, rotY }: { z: number; rotY: number }) {
  return (
    <group position={[0, 0, z]} rotation={[0, rotY, 0]}>
      {([-3.66, 3.66] as const).map((x) => (
        <mesh key={x} position={[x, 1.22, 0]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 2.44, 10]} />
          <meshStandardMaterial color="#f2f5f2" metalness={0.55} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 2.44, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 7.32, 10]} />
        <meshStandardMaterial color="#f2f5f2" metalness={0.55} roughness={0.28} />
      </mesh>
      {/* net volume */}
      <mesh position={[0, 1.2, -1.05]}>
        <boxGeometry args={[7.15, 2.3, 0.03]} />
        <meshStandardMaterial color="#e8efe8" transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {([-3.55, 3.55] as const).map((x) => (
        <mesh key={`s${x}`} position={[x, 1.2, -0.55]} rotation={[0, x > 0 ? -0.08 : 0.08, 0]}>
          <boxGeometry args={[0.03, 2.3, 1.1]} />
          <meshStandardMaterial color="#e8efe8" transparent opacity={0.18} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[0, 0.08, -1.05]}>
        <boxGeometry args={[7.15, 0.04, 1.1]} />
        <meshStandardMaterial color="#e8efe8" transparent opacity={0.16} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Floodlight({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 5.2, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 10.4, 8]} />
        <meshStandardMaterial color="#4a5058" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 10.5, 0.35]} castShadow>
        <boxGeometry args={[1.8, 0.7, 0.45]} />
        <meshStandardMaterial color="#2f343a" metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={[0, 10.5, 0.55]}>
        <boxGeometry args={[1.5, 0.45, 0.08]} />
        <meshStandardMaterial color="#fff4d0" emissive="#ffd978" emissiveIntensity={0.35} />
      </mesh>
    </group>
  );
}

export function FootballPitch() {
  const { cx, cz, width, length } = FOOTBALL_PITCH;
  const grass = useMemo(() => {
    const t = getGrassTexture().clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(width / 7, length / 7);
    t.anisotropy = 8;
    return t;
  }, [width, length]);
  const stripes = useMemo(() => makeStripeOverlay(), []);
  const marks = useMemo(() => makeMarkingsTexture(), []);

  const fencePosts = useMemo(() => {
    const list: [number, number][] = [];
    const hw = width / 2 + 2.2;
    const hl = length / 2 + 2.2;
    for (let i = -hw; i <= hw; i += 3.2) {
      list.push([i, -hl], [i, hl]);
    }
    for (let i = -hl + 3.2; i < hl; i += 3.2) {
      list.push([-hw, i], [hw, i]);
    }
    return list;
  }, [width, length]);

  return (
    <group position={[cx, 0, cz]}>
      {/* packed earth apron */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
        <planeGeometry args={[width + 10, length + 10]} />
        <meshStandardMaterial color="#8d7d62" roughness={0.96} />
      </mesh>

      {/* rich grass */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial map={grass} color="#4a9a52" roughness={0.93} />
      </mesh>
      {/* mow stripes */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]}>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial map={stripes} transparent opacity={0.85} depthWrite={false} />
      </mesh>
      {/* white lines */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial map={marks} transparent opacity={1} depthWrite={false} />
      </mesh>

      {/* curb */}
      {(
        [
          [0, -length / 2 - 0.2, width + 1.4, 0.4],
          [0, length / 2 + 0.2, width + 1.4, 0.4],
          [-width / 2 - 0.2, 0, 0.4, length + 1.4],
          [width / 2 + 0.2, 0, 0.4, length + 1.4],
        ] as const
      ).map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0.14, z]}>
          <boxGeometry args={[w, 0.22, d]} />
          <meshStandardMaterial color="#d2c8b6" roughness={0.85} />
        </mesh>
      ))}

      <Goal z={-length / 2 + 0.15} rotY={0} />
      <Goal z={length / 2 - 0.15} rotY={Math.PI} />

      {/* corner flags */}
      {(
        [
          [-width / 2 + 0.35, -length / 2 + 0.35],
          [width / 2 - 0.35, -length / 2 + 0.35],
          [-width / 2 + 0.35, length / 2 - 0.35],
          [width / 2 - 0.35, length / 2 - 0.35],
        ] as const
      ).map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.85, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 1.7, 6]} />
            <meshStandardMaterial color="#eeeeee" />
          </mesh>
          <mesh position={[0.2, 1.5, 0]} rotation={[0, 0, 0.4]}>
            <boxGeometry args={[0.4, 0.28, 0.02]} />
            <meshStandardMaterial color="#c62828" roughness={0.65} />
          </mesh>
        </group>
      ))}

      {/* low perimeter fence */}
      {fencePosts.map(([x, z], i) => (
        <mesh key={i} position={[x, 1.05, z]}>
          <cylinderGeometry args={[0.05, 0.05, 2.1, 6]} />
          <meshStandardMaterial color="#5a6570" metalness={0.45} roughness={0.4} />
        </mesh>
      ))}
      <mesh position={[0, 1.55, -length / 2 - 2.2]}>
        <boxGeometry args={[width + 4.4, 0.06, 0.06]} />
        <meshStandardMaterial color="#7a8690" metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={[0, 1.55, length / 2 + 2.2]}>
        <boxGeometry args={[width + 4.4, 0.06, 0.06]} />
        <meshStandardMaterial color="#7a8690" metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={[-width / 2 - 2.2, 1.55, 0]}>
        <boxGeometry args={[0.06, 0.06, length + 4.4]} />
        <meshStandardMaterial color="#7a8690" metalness={0.4} roughness={0.45} />
      </mesh>
      <mesh position={[width / 2 + 2.2, 1.55, 0]}>
        <boxGeometry args={[0.06, 0.06, length + 4.4]} />
        <meshStandardMaterial color="#7a8690" metalness={0.4} roughness={0.45} />
      </mesh>

      {/* west bleachers facing pitch (toward engineering) */}
      {[0, 1, 2].map((row) => (
        <mesh key={row} position={[-width / 2 - 5.5 - row * 0.55, 0.35 + row * 0.38, 0]} castShadow>
          <boxGeometry args={[1.1, 0.32, length * 0.55]} />
          <meshStandardMaterial color="#8a9098" roughness={0.82} />
        </mesh>
      ))}

      <Floodlight x={-width / 2 - 3} z={-length / 2 - 3} />
      <Floodlight x={width / 2 + 3} z={-length / 2 - 3} />
      <Floodlight x={-width / 2 - 3} z={length / 2 + 3} />
      <Floodlight x={width / 2 + 3} z={length / 2 + 3} />

      {/* blue multi-sport court east of pitch */}
      <group position={[width / 2 + 15, 0, 12]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]} receiveShadow>
          <planeGeometry args={[20, 32]} />
          <meshStandardMaterial color="#2f5f8a" roughness={0.88} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
          <planeGeometry args={[18.5, 30]} />
          <meshStandardMaterial color="#3f74a4" roughness={0.82} />
        </mesh>
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[20.4, 0.18, 0.35]} />
          <meshStandardMaterial color="#cfc7ba" />
        </mesh>
      </group>
    </group>
  );
}
