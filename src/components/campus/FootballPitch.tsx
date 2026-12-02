"use client";

import { useMemo } from "react";
import * as THREE from "three";

/**
 * Grass football pitch east of Engineering, north of the sports hall.
 * Local meters tuned from campus satellite / building footprints:
 * Engineering east wall ~x59, Sports hall ~x157–208 / z153–193.
 */
export const FOOTBALL_PITCH = {
  cx: 112,
  cz: 118,
  /** east–west (touchline span) */
  width: 52,
  /** north–south (goal-to-goal) */
  length: 78,
} as const;

export function pitchExclusionPad() {
  const { cx, cz, width, length } = FOOTBALL_PITCH;
  const pad = 4;
  return {
    minX: cx - width / 2 - pad,
    maxX: cx + width / 2 + pad,
    minZ: cz - length / 2 - pad,
    maxZ: cz + length / 2 + pad,
  };
}

function makePitchTexture() {
  const W = 512;
  const H = 768;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  // mowed stripe bands
  const bands = 12;
  for (let i = 0; i < bands; i++) {
    const y0 = (i / bands) * H;
    ctx.fillStyle = i % 2 === 0 ? "#3f9a4a" : "#348640";
    ctx.fillRect(0, y0, W, H / bands + 1);
  }

  // subtle noise
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * W;
    const y = Math.random() * H;
    ctx.fillStyle = `rgba(20,70,30,${0.04 + Math.random() * 0.06})`;
    ctx.fillRect(x, y, 2, 2);
  }

  const line = (x1: number, y1: number, x2: number, y2: number, w = 3) => {
    ctx.strokeStyle = "#f4f7f2";
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  const pad = 18;
  const left = pad;
  const right = W - pad;
  const top = pad;
  const bot = H - pad;
  const midY = H / 2;
  const midX = W / 2;

  // outer boundary
  ctx.strokeStyle = "#f4f7f2";
  ctx.lineWidth = 4;
  ctx.strokeRect(left, top, right - left, bot - top);

  // halfway
  line(left, midY, right, midY, 3.5);

  // center circle
  ctx.beginPath();
  ctx.arc(midX, midY, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(midX, midY, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#f4f7f2";
  ctx.fill();

  const box = (yGoal: number, dir: 1 | -1) => {
    const boxD = 90;
    const boxW = 220;
    const penD = 36;
    const penW = 110;
    const y0 = yGoal;
    const y1 = yGoal + dir * boxD;
    const yP = yGoal + dir * penD;
    const x0 = midX - boxW / 2;
    const x1 = midX + boxW / 2;
    line(x0, y0, x0, y1);
    line(x1, y0, x1, y1);
    line(x0, y1, x1, y1);
    const px0 = midX - penW / 2;
    const px1 = midX + penW / 2;
    line(px0, y0, px0, yP);
    line(px1, y0, px1, yP);
    line(px0, yP, px1, yP);
    // penalty spot
    ctx.beginPath();
    ctx.arc(midX, yGoal + dir * 58, 3, 0, Math.PI * 2);
    ctx.fill();
    // arc
    ctx.beginPath();
    ctx.arc(midX, yGoal + dir * 58, 42, dir > 0 ? -0.9 : Math.PI - 0.9, dir > 0 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
  };
  box(top, 1);
  box(bot, -1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function Goal({ z, rotY }: { z: number; rotY: number }) {
  const post = "#e8ece8";
  const net = "#d7e0d8";
  return (
    <group position={[0, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[-3.66, 1.22, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 2.44, 8]} />
        <meshStandardMaterial color={post} metalness={0.35} roughness={0.35} />
      </mesh>
      <mesh position={[3.66, 1.22, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 2.44, 8]} />
        <meshStandardMaterial color={post} metalness={0.35} roughness={0.35} />
      </mesh>
      <mesh position={[0, 2.44, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.07, 0.07, 7.32, 8]} />
        <meshStandardMaterial color={post} metalness={0.35} roughness={0.35} />
      </mesh>
      {/* net back */}
      <mesh position={[0, 1.15, -1.1]}>
        <boxGeometry args={[7.2, 2.2, 0.04]} />
        <meshStandardMaterial color={net} transparent opacity={0.35} depthWrite={false} />
      </mesh>
      <mesh position={[-3.6, 1.15, -0.55]} rotation={[0, 0.05, 0]}>
        <boxGeometry args={[0.04, 2.2, 1.15]} />
        <meshStandardMaterial color={net} transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh position={[3.6, 1.15, -0.55]} rotation={[0, -0.05, 0]}>
        <boxGeometry args={[0.04, 2.2, 1.15]} />
        <meshStandardMaterial color={net} transparent opacity={0.28} depthWrite={false} />
      </mesh>
    </group>
  );
}

export function FootballPitch() {
  const { cx, cz, width, length } = FOOTBALL_PITCH;
  const turf = useMemo(() => makePitchTexture(), []);

  return (
    <group position={[cx, 0, cz]}>
      {/* dirt / track apron */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} receiveShadow>
        <planeGeometry args={[width + 8, length + 8]} />
        <meshStandardMaterial color="#9a8b6e" roughness={0.95} />
      </mesh>

      {/* turf with markings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} receiveShadow>
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial map={turf} roughness={0.92} metalness={0} />
      </mesh>

      {/* low curb */}
      <mesh position={[0, 0.12, -length / 2 - 0.15]}>
        <boxGeometry args={[width + 1.2, 0.22, 0.35]} />
        <meshStandardMaterial color="#cfc7ba" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.12, length / 2 + 0.15]}>
        <boxGeometry args={[width + 1.2, 0.22, 0.35]} />
        <meshStandardMaterial color="#cfc7ba" roughness={0.85} />
      </mesh>
      <mesh position={[-width / 2 - 0.15, 0.12, 0]}>
        <boxGeometry args={[0.35, 0.22, length + 1.2]} />
        <meshStandardMaterial color="#cfc7ba" roughness={0.85} />
      </mesh>
      <mesh position={[width / 2 + 0.15, 0.12, 0]}>
        <boxGeometry args={[0.35, 0.22, length + 1.2]} />
        <meshStandardMaterial color="#cfc7ba" roughness={0.85} />
      </mesh>

      {/* goals at N/S ends (local −Z / +Z) */}
      <Goal z={-length / 2 + 0.2} rotY={0} />
      <Goal z={length / 2 - 0.2} rotY={Math.PI} />

      {/* corner poles */}
      {(
        [
          [-width / 2 + 0.4, -length / 2 + 0.4],
          [width / 2 - 0.4, -length / 2 + 0.4],
          [-width / 2 + 0.4, length / 2 - 0.4],
          [width / 2 - 0.4, length / 2 - 0.4],
        ] as const
      ).map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.75, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 1.5, 6]} />
            <meshStandardMaterial color="#f2f2f2" />
          </mesh>
          <mesh position={[0.18, 1.35, 0]} rotation={[0, 0, 0.5]}>
            <boxGeometry args={[0.35, 0.22, 0.02]} />
            <meshStandardMaterial color="#c45c48" roughness={0.7} />
          </mesh>
        </group>
      ))}

      {/* small hard court east of pitch (visible on satellite) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width / 2 + 14, 0.04, 18]} receiveShadow>
        <planeGeometry args={[18, 28]} />
        <meshStandardMaterial color="#3a5f8c" roughness={0.88} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[width / 2 + 14, 0.05, 18]}>
        <planeGeometry args={[16.5, 26]} />
        <meshStandardMaterial color="#4a74a0" roughness={0.8} />
      </mesh>
    </group>
  );
}
