"use client";

import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { llToLocal } from "@/lib/geo";
import { useCampusStore } from "@/store/campusStore";
import { useFacadeKit } from "./facadeMaterials";

function makeBrandSign(
  title: string,
  subtitle: string,
  bg: string,
  fg: string,
  accent: string,
  drawExtra?: (ctx: CanvasRenderingContext2D, W: number, H: number) => void,
) {
  const W = 1024;
  const H = 280;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, bg);
  g.addColorStop(1, shade(bg, -28));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 18);
  ctx.fillRect(0, H - 18, W, 18);
  for (let i = 0; i < 160; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + (i % 4) * 0.01})`;
    ctx.fillRect((i * 53) % W, (i * 29) % H, 3, 2);
  }
  drawExtra?.(ctx, W, H);
  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = fg;
  ctx.font = "bold 72px Tahoma, 'Segoe UI', sans-serif";
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 10;
  ctx.fillText(title, W / 2, H * 0.42);
  ctx.shadowBlur = 0;
  ctx.font = "30px Tahoma, 'Segoe UI', sans-serif";
  ctx.fillStyle = withAlpha(fg, 0.85);
  ctx.fillText(subtitle, W / 2, H * 0.72);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function makeVitrineTex(kind: "temsah" | "nira", lit: boolean) {
  const W = 512;
  const H = 384;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (lit) {
    g.addColorStop(0, "#ffe9c0");
    g.addColorStop(1, "#c48a40");
  } else if (kind === "temsah") {
    g.addColorStop(0, "#d8f0d4");
    g.addColorStop(1, "#5a9a68");
  } else {
    g.addColorStop(0, "#f0e0f5");
    g.addColorStop(1, "#7a5a90");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // counter / shelves
  ctx.fillStyle = "rgba(40,30,20,0.25)";
  ctx.fillRect(20, H * 0.55, W - 40, 18);
  ctx.fillRect(20, H * 0.7, W - 40, 14);
  // cups / bottles
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = kind === "temsah" ? "#2e7d32" : "#6a1b9a";
    ctx.fillRect(40 + i * 55, H * 0.38, 18, 48);
    ctx.fillStyle = "rgba(255,255,255,0.35)";
    ctx.fillRect(42 + i * 55, H * 0.4, 10, 12);
  }
  // menu boards
  ctx.fillStyle = kind === "temsah" ? "#1b5e20" : "#4a148c";
  ctx.fillRect(30, 30, 120, 90);
  ctx.fillRect(W - 150, 30, 120, 90);
  ctx.fillStyle = "#fff8e1";
  ctx.font = "16px Tahoma";
  ctx.fillText("MENU", 55, 80);
  ctx.fillText("MENU", W - 125, 80);
  // reflection
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath();
  ctx.moveTo(16, 12);
  ctx.lineTo(140, 12);
  ctx.lineTo(70, H - 20);
  ctx.lineTo(16, H - 20);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function shade(hex: string, amount: number) {
  const n = hex.replace("#", "");
  const num = parseInt(n.length === 3 ? n.split("").map((c) => c + c).join("") : n, 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (num & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function withAlpha(hex: string, a: number) {
  const n = hex.replace("#", "");
  const full = n.length === 3 ? n.split("").map((c) => c + c).join("") : n;
  const num = parseInt(full, 16);
  return `rgba(${(num >> 16) & 255},${(num >> 8) & 255},${num & 255},${a})`;
}

function drawCrocodile(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.save();
  ctx.translate(W * 0.12, H * 0.5);
  ctx.scale(1.35, 1.35);
  ctx.fillStyle = "#8bc34a";
  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(42, -5);
  ctx.lineTo(72, 0);
  ctx.lineTo(42, 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#558b2f";
  for (let i = -32; i < 34; i += 9) {
    ctx.beginPath();
    ctx.moveTo(i, -16);
    ctx.lineTo(i + 4, -26);
    ctx.lineTo(i + 8, -16);
    ctx.fill();
  }
  ctx.fillStyle = "#1b5e20";
  ctx.beginPath();
  ctx.arc(30, -5, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function OutdoorTable({ accent, wood = "#d8cfc2" }: { accent: string; wood?: string }) {
  return (
    <group>
      <mesh position={[0, 0.74, 0]} castShadow>
        <cylinderGeometry args={[0.5, 0.5, 0.07, 16]} />
        <meshStandardMaterial color={wood} roughness={0.48} />
      </mesh>
      <mesh position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.05, 0.07, 0.72, 8]} />
        <meshStandardMaterial color="#3a322c" metalness={0.35} roughness={0.4} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        return (
          <group key={i} position={[Math.cos(a) * 0.78, 0, Math.sin(a) * 0.78]}>
            <mesh position={[0, 0.42, 0]} castShadow>
              <boxGeometry args={[0.36, 0.06, 0.36]} />
              <meshStandardMaterial color={accent} roughness={0.55} />
            </mesh>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.035, 0.04, 0.4, 6]} />
              <meshStandardMaterial color="#2a2e28" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

/** کافه تمساح — takeaway سبز برند @cafe_temsah، کانتر باز دانشجویی */
function CafeTemsah({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  const kit = useFacadeKit();
  const night = useCampusStore((s) => s.nightFactor);
  const lit = night > 0.3;
  const [sign, setSign] = useState<THREE.CanvasTexture | null>(null);
  const [vitrine, setVitrine] = useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    const tex = makeBrandSign("کافه تمساح", "طهرانچی · بین ۱۷ و ۱۹ · @cafe_temsah", "#0a2e10", "#dcedc8", "#8bc34a", drawCrocodile);
    setSign(tex);
    return () => tex.dispose();
  }, []);
  useEffect(() => {
    const tex = makeVitrineTex("temsah", lit);
    setVitrine(tex);
    return () => tex.dispose();
  }, [lit]);

  const w = 14.2;
  const d = 11.5;
  const h = 8.2;

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial map={kit.plasterDiff} color="#e6efe2" roughness={0.76} />
      </mesh>
      <mesh position={[0, h + 0.14, 0]}>
        <boxGeometry args={[w + 0.5, 0.28, d + 0.5]} />
        <meshStandardMaterial color="#1b4332" roughness={0.82} />
      </mesh>

      {/* corrugated metal side accent */}
      <mesh position={[-w / 2 - 0.08, 2.4, 0]} castShadow>
        <boxGeometry args={[0.12, 4.6, d * 0.9]} />
        <meshStandardMaterial color="#2e7d32" metalness={0.35} roughness={0.45} />
      </mesh>

      {/* brand lightbox */}
      <mesh position={[0, 3.7, d / 2 + 0.14]} castShadow>
        <boxGeometry args={[w * 0.96, 1.45, 0.24]} />
        <meshStandardMaterial
          map={sign ?? undefined}
          color={sign ? "#ffffff" : "#0a2e10"}
          roughness={0.3}
          emissive={lit ? "#8bc34a" : "#000000"}
          emissiveIntensity={lit ? 0.7 : 0}
          toneMapped={!lit}
        />
      </mesh>
      <mesh position={[0, 3.7, d / 2 + 0.28]}>
        <boxGeometry args={[w * 0.98, 1.52, 0.05]} />
        <meshStandardMaterial color="#8bc34a" emissive="#8bc34a" emissiveIntensity={lit ? 1.05 : 0.18} />
      </mesh>

      {/* takeaway vitrine + painted interior */}
      <mesh position={[0, 1.6, d / 2 + 0.08]} castShadow>
        <boxGeometry args={[w * 0.88, 2.55, 0.1]} />
        <meshStandardMaterial
          map={vitrine ?? undefined}
          color={vitrine ? "#ffffff" : "#9fd4a8"}
          transparent
          opacity={0.92}
          metalness={0.28}
          roughness={0.12}
          emissive={lit ? "#a5d6a7" : "#000000"}
          emissiveIntensity={lit ? 0.3 : 0}
        />
      </mesh>
      <mesh position={[0, 1.05, d / 2 + 0.65]} castShadow>
        <boxGeometry args={[w * 0.72, 0.14, 0.85]} />
        <meshStandardMaterial color="#3e2723" roughness={0.5} />
      </mesh>
      {/* espresso machine block */}
      <mesh position={[-2.4, 1.55, d / 2 + 0.35]} castShadow>
        <boxGeometry args={[1.4, 0.9, 0.55]} />
        <meshStandardMaterial color="#263238" metalness={0.55} roughness={0.3} />
      </mesh>

      {/* striped green awning */}
      <mesh position={[0, 3.05, d / 2 + 1.15]} rotation={[0.38, 0, 0]} castShadow>
        <boxGeometry args={[w * 0.96, 0.1, 2.15]} />
        <meshStandardMaterial color="#1b5e20" roughness={0.52} />
      </mesh>
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={i} position={[-w * 0.4 + i * (w * 0.1), 3.05, d / 2 + 1.15]} rotation={[0.38, 0, 0]}>
          <boxGeometry args={[0.42, 0.11, 2.15]} />
          <meshStandardMaterial color={i % 2 ? "#aed581" : "#1b5e20"} roughness={0.52} />
        </mesh>
      ))}

      {/* vertical neon-ish crocodile blade */}
      <mesh position={[-w / 2 - 0.16, 2.8, d / 2 - 0.2]} castShadow>
        <boxGeometry args={[0.22, 4.0, 1.35]} />
        <meshStandardMaterial
          color="#1b5e20"
          emissive={lit ? "#8bc34a" : "#1b5e20"}
          emissiveIntensity={lit ? 0.75 : 0.12}
        />
      </mesh>

      {/* outdoor stools + standing counter */}
      <mesh position={[0, 1.05, d / 2 + 2.0]} castShadow>
        <boxGeometry args={[w * 0.7, 0.1, 0.55]} />
        <meshStandardMaterial color="#33691e" roughness={0.55} />
      </mesh>
      {[-4, -2, 0, 2, 4].map((ox, i) => (
        <group key={i} position={[ox, 0, d / 2 + 2.55]}>
          <mesh position={[0, 0.48, 0]} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 0.07, 12]} />
            <meshStandardMaterial color="#8bc34a" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.24, 0]}>
            <cylinderGeometry args={[0.04, 0.05, 0.46, 8]} />
            <meshStandardMaterial color="#1b1f18" />
          </mesh>
        </group>
      ))}

      {[-0.28, 0.28].map((ox, i) => (
        <mesh key={i} position={[w * ox, 5.55, d / 2 + 0.05]}>
          <boxGeometry args={[w * 0.3, 1.2, 0.08]} />
          <meshStandardMaterial
            color={lit ? "#ffe0a0" : "#81c784"}
            transparent
            opacity={0.68}
            emissive={lit ? "#ffc070" : "#000000"}
            emissiveIntensity={lit ? night * 0.75 : 0}
          />
        </mesh>
      ))}
    </group>
  );
}

/** کافه نیرا — سالن سفارش میز (nira.venust.ir)، ویترین گرم و تراس */
function CafeNira({ x, z, rotY }: { x: number; z: number; rotY: number }) {
  const kit = useFacadeKit();
  const night = useCampusStore((s) => s.nightFactor);
  const lit = night > 0.3;
  const [sign, setSign] = useState<THREE.CanvasTexture | null>(null);
  const [vitrine, setVitrine] = useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    const tex = makeBrandSign("کافه نیرا", "طهرانچی ۲۱ · سفارش میز · ۸ تا ۲۲", "#1a0a2e", "#f8eaff", "#e1bee7");
    setSign(tex);
    return () => tex.dispose();
  }, []);
  useEffect(() => {
    const tex = makeVitrineTex("nira", lit);
    setVitrine(tex);
    return () => tex.dispose();
  }, [lit]);

  const w = 15.8;
  const d = 12.5;
  const h = 9.6;

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial map={kit.plasterDiff} color="#f6efe8" roughness={0.74} />
      </mesh>
      <mesh position={[0, h + 0.15, 0]}>
        <boxGeometry args={[w + 0.5, 0.3, d + 0.5]} />
        <meshStandardMaterial color="#4a3560" roughness={0.82} />
      </mesh>

      {/* wood vitrine frame */}
      <mesh position={[0, 1.9, d / 2 + 0.05]} castShadow>
        <boxGeometry args={[w * 0.94, 3.25, 0.14]} />
        <meshStandardMaterial color="#4e342e" roughness={0.5} />
      </mesh>
      <mesh position={[0, 1.9, d / 2 + 0.14]} castShadow>
        <boxGeometry args={[w * 0.86, 2.95, 0.1]} />
        <meshStandardMaterial
          map={vitrine ?? undefined}
          color={vitrine ? "#ffffff" : "#e8c8a0"}
          transparent
          opacity={0.9}
          metalness={0.32}
          roughness={0.1}
          emissive={lit ? "#ffcc80" : "#000000"}
          emissiveIntensity={lit ? 0.4 : 0}
        />
      </mesh>

      {/* purple curtains */}
      {[-0.34, 0.34].map((ox, i) => (
        <mesh key={i} position={[w * ox, 2.45, d / 2 + 0.2]}>
          <boxGeometry args={[0.62, 2.35, 0.05]} />
          <meshStandardMaterial color="#6a1b9a" transparent opacity={0.62} roughness={0.85} />
        </mesh>
      ))}

      {/* lightbox */}
      <mesh position={[0, 4.05, d / 2 + 0.24]} castShadow>
        <boxGeometry args={[w * 0.9, 1.25, 0.22]} />
        <meshStandardMaterial
          map={sign ?? undefined}
          color={sign ? "#ffffff" : "#1a0a2e"}
          roughness={0.28}
          emissive={lit ? "#ce93d8" : "#000000"}
          emissiveIntensity={lit ? 0.75 : 0}
          toneMapped={!lit}
        />
      </mesh>
      <mesh position={[0, 4.05, d / 2 + 0.38]}>
        <boxGeometry args={[w * 0.92, 1.32, 0.05]} />
        <meshStandardMaterial color="#e1bee7" emissive="#e1bee7" emissiveIntensity={lit ? 1.0 : 0.18} />
      </mesh>

      {/* fabric awning */}
      <mesh position={[0, 3.25, d / 2 + 1.2]} rotation={[0.4, 0, 0]} castShadow>
        <boxGeometry args={[w * 0.97, 0.1, 2.25]} />
        <meshStandardMaterial color="#7b1fa2" roughness={0.58} />
      </mesh>
      {[-0.42, 0.42].map((ox) => (
        <mesh key={ox} position={[w * ox, 2.55, d / 2 + 1.75]}>
          <cylinderGeometry args={[0.045, 0.045, 1.4, 6]} />
          <meshStandardMaterial color="#4a4f56" metalness={0.5} roughness={0.35} />
        </mesh>
      ))}

      <mesh position={[w * 0.3, 1.3, d / 2 + 0.18]} castShadow>
        <boxGeometry args={[1.3, 2.5, 0.1]} />
        <meshStandardMaterial map={kit.doors} color="#ffffff" roughness={0.42} />
      </mesh>

      {/* terrace seating */}
      {[-4.6, -1.55, 1.55, 4.6].map((ox, i) => (
        <group key={i} position={[ox, 0, d / 2 + 3.0]}>
          <OutdoorTable accent="#ce93d8" wood="#cbb39a" />
        </group>
      ))}

      {/* planters */}
      {[-6.2, 6.2].map((ox, i) => (
        <group key={`p-${i}`} position={[ox, 0, d / 2 + 1.7]}>
          <mesh position={[0, 0.32, 0]} castShadow>
            <boxGeometry args={[1.2, 0.6, 0.6]} />
            <meshStandardMaterial color="#5d4037" roughness={0.68} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <sphereGeometry args={[0.4, 12, 10]} />
            <meshStandardMaterial color="#66bb6a" roughness={0.82} />
          </mesh>
        </group>
      ))}

      {/* fairy lights */}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={`bulb-${i}`} position={[-5.6 + i * 1.4, 3.4, d / 2 + 1.85]}>
          <sphereGeometry args={[0.08, 8, 6]} />
          <meshStandardMaterial
            color="#fff8e1"
            emissive="#ffe082"
            emissiveIntensity={lit ? 1.6 : 0.3}
            toneMapped={false}
          />
        </mesh>
      ))}

      {[-0.32, 0, 0.32].map((ox, i) => (
        <mesh key={i} position={[w * ox, 6.35, d / 2 + 0.05]}>
          <boxGeometry args={[w * 0.22, 1.35, 0.08]} />
          <meshStandardMaterial
            color={lit ? "#ffd8a0" : "#b39ddb"}
            transparent
            opacity={0.72}
            emissive={lit ? "#ffc070" : "#000000"}
            emissiveIntensity={lit ? night * 0.85 : 0}
          />
        </mesh>
      ))}
    </group>
  );
}

/** High-detail storefronts for gate-front cafes. */
export function LandmarkCafes() {
  const places = useMemo(() => {
    const [tx, tz] = llToLocal(36.35655, 59.51685);
    const [nx, nz] = llToLocal(36.35626, 59.51722);
    return {
      temsah: { x: tx, z: tz, rotY: Math.PI / 2 },
      nira: { x: nx, z: nz, rotY: Math.PI / 2 },
    };
  }, []);

  return (
    <group>
      <CafeTemsah {...places.temsah} />
      <CafeNira {...places.nira} />
    </group>
  );
}
