"use client";

import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import shopsJson from "../../../content/campus/shops.json";
import { llToLocal } from "@/lib/geo";
import { getCampusEnclosureBounds } from "./CampusEnclosure";
import { useCampusStore } from "@/store/campusStore";
import { useFacadeKit } from "./facadeMaterials";
import { LandmarkCafes } from "./LandmarkCafes";

type ShopDef = {
  id: string;
  nameFa: string;
  kind: string;
  side?: "east" | "west" | "north" | "south";
  t?: number;
  lat?: number;
  lon?: number;
  rotY?: number;
  awning: string;
  signBg: string;
  signFg: string;
  body: string;
  accent: string;
  note?: string;
};

const KIND_FA: Record<string, string> = {
  cafe: "کافی‌شاپ",
  restaurant: "رستوران",
  fastfood: "فست‌فود",
  bakery: "نانوایی",
  pharmacy: "داروخانه",
};

function makeSignTexture(name: string, kind: string, bg: string, fg: string, accent: string, note?: string) {
  const W = 768;
  const H = 220;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, shade(bg, -18));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, W, 14);
  ctx.fillRect(0, H - 14, W, 14);
  ctx.fillRect(0, 0, 10, H);
  ctx.fillRect(W - 10, 0, 10, H);

  // soft vignette / grain
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.015 + (i % 4) * 0.008})`;
    ctx.fillRect((i * 41) % W, (i * 23) % H, 4, 2);
  }

  ctx.direction = "rtl";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = fg;
  ctx.font = "bold 58px Tahoma, 'Segoe UI', Vazirmatn, sans-serif";
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 6;
  ctx.fillText(name, W / 2, H * 0.42);
  ctx.shadowBlur = 0;

  ctx.fillStyle = withAlpha(fg, 0.75);
  ctx.font = "28px Tahoma, 'Segoe UI', Vazirmatn, sans-serif";
  const sub = note || KIND_FA[kind] || kind;
  ctx.fillText(sub, W / 2, H * 0.72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function makeWindowTexture(kind: string, lit: boolean, accent: string) {
  const W = 320;
  const H = 240;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (lit) {
    g.addColorStop(0, "#ffe9b8");
    g.addColorStop(0.55, "#e0a858");
    g.addColorStop(1, "#8a5a28");
  } else if (kind === "pharmacy") {
    g.addColorStop(0, "#d4f5e4");
    g.addColorStop(1, "#5a9a78");
  } else if (kind === "bakery") {
    g.addColorStop(0, "#fff0d0");
    g.addColorStop(1, "#c89858");
  } else {
    g.addColorStop(0, "#b8d8ec");
    g.addColorStop(1, "#3a6080");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // shelves / interior
  ctx.fillStyle = "rgba(40,30,20,0.18)";
  for (let y = 50; y < H - 20; y += 36) {
    ctx.fillRect(18, y, W - 36, 4);
  }
  if (kind === "cafe" || kind === "restaurant") {
    ctx.fillStyle = withAlpha(accent, 0.35);
    ctx.fillRect(28, H * 0.58, 70, 48);
    ctx.fillRect(W - 98, H * 0.58, 70, 48);
  }

  ctx.strokeStyle = "rgba(18,22,28,0.65)";
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, W - 12, H - 12);
  ctx.beginPath();
  ctx.moveTo(W / 2, 6);
  ctx.lineTo(W / 2, H - 6);
  ctx.moveTo(6, H * 0.42);
  ctx.lineTo(W - 6, H * 0.42);
  ctx.stroke();

  // glass reflection
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.moveTo(20, 16);
  ctx.lineTo(90, 16);
  ctx.lineTo(50, H - 20);
  ctx.lineTo(20, H - 20);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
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

function RealStorefront({
  shop,
  x,
  z,
  rotY,
}: {
  shop: ShopDef;
  x: number;
  z: number;
  rotY: number;
}) {
  const night = useCampusStore((s) => s.nightFactor);
  const kit = useFacadeKit();
  const lit = night > 0.3;

  const [sign, setSign] = useState<THREE.CanvasTexture | null>(null);
  const [win, setWin] = useState<THREE.CanvasTexture | null>(null);

  useEffect(() => {
    const tex = makeSignTexture(shop.nameFa, shop.kind, shop.signBg, shop.signFg, shop.accent, shop.note);
    setSign(tex);
    return () => tex.dispose();
  }, [shop.nameFa, shop.kind, shop.signBg, shop.signFg, shop.accent, shop.note]);

  useEffect(() => {
    const tex = makeWindowTexture(shop.kind, lit, shop.accent);
    setWin(tex);
    return () => tex.dispose();
  }, [shop.kind, shop.accent, lit]);

  const w = shop.kind === "restaurant" ? 15.5 : shop.kind === "fastfood" ? 14 : 12.8;
  const d = 10.8;
  const h = shop.kind === "pharmacy" ? 7.8 : 8.6 + (shop.id.charCodeAt(0) % 3) * 0.55;

  return (
    <group position={[x, 0, z]} rotation={[0, rotY, 0]}>
      <mesh position={[0, h / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
        <meshStandardMaterial map={kit.plasterDiff} color={shop.body} roughness={0.8} />
      </mesh>
      <mesh position={[0, h + 0.14, 0]}>
        <boxGeometry args={[w + 0.45, 0.28, d + 0.45]} />
        <meshStandardMaterial color="#7a7468" roughness={0.9} />
      </mesh>

      {/* cornice */}
      <mesh position={[0, 4.15, d / 2 + 0.08]}>
        <boxGeometry args={[w + 0.2, 0.18, 0.35]} />
        <meshStandardMaterial color={shade(shop.body, -30)} roughness={0.85} />
      </mesh>

      {/* vitrine glass */}
      <mesh position={[0, 1.75, d / 2 + 0.06]} castShadow>
        <boxGeometry args={[w * 0.9, 2.85, 0.1]} />
        <meshStandardMaterial
          map={win ?? undefined}
          color={win ? "#ffffff" : "#8ab4cc"}
          transparent
          opacity={0.94}
          metalness={0.28}
          roughness={0.14}
          emissive={lit ? shop.accent : "#000000"}
          emissiveIntensity={lit ? 0.28 : 0}
        />
      </mesh>
      <mesh position={[0, 1.75, d / 2 + 0.12]}>
        <boxGeometry args={[w * 0.92, 3.0, 0.05]} />
        <meshStandardMaterial color="#2a3038" metalness={0.55} roughness={0.32} />
      </mesh>

      {/* entry door */}
      <mesh position={[w * 0.3, 1.25, d / 2 + 0.14]} castShadow>
        <boxGeometry args={[1.2, 2.4, 0.1]} />
        <meshStandardMaterial map={kit.doors} color="#ffffff" roughness={0.48} />
      </mesh>

      {/* branded awning */}
      <mesh position={[0, 3.25, d / 2 + 1.05]} rotation={[0.4, 0, 0]} castShadow>
        <boxGeometry args={[w * 0.95, 0.1, 2.0]} />
        <meshStandardMaterial color={shop.awning} roughness={0.55} />
      </mesh>
      {[-0.42, 0.42].map((ox) => (
        <mesh key={ox} position={[w * ox, 2.55, d / 2 + 1.65]}>
          <cylinderGeometry args={[0.045, 0.045, 1.35, 6]} />
          <meshStandardMaterial color="#4a4f56" metalness={0.55} roughness={0.35} />
        </mesh>
      ))}

      {/* lightbox sign with real Persian name */}
      <mesh position={[0, 3.95, d / 2 + 0.2]} castShadow>
        <boxGeometry args={[w * 0.86, 1.05, 0.18]} />
        <meshStandardMaterial
          map={sign ?? undefined}
          color={sign ? "#ffffff" : shop.signBg}
          roughness={0.4}
          emissive={lit ? shop.accent : "#000000"}
          emissiveIntensity={lit ? 0.5 : 0}
          toneMapped={!lit}
        />
      </mesh>
      <mesh position={[0, 3.95, d / 2 + 0.32]}>
        <boxGeometry args={[w * 0.88, 1.12, 0.05]} />
        <meshStandardMaterial
          color={shop.accent}
          emissive={shop.accent}
          emissiveIntensity={lit ? 0.85 : 0.12}
        />
      </mesh>

      {(shop.kind === "cafe" || shop.kind === "pharmacy") && (
        <mesh position={[-w / 2 - 0.14, 2.9, d / 2 - 0.15]} castShadow>
          <boxGeometry args={[0.2, 3.4, 0.75]} />
          <meshStandardMaterial
            color={shop.signBg}
            emissive={lit ? shop.accent : "#000000"}
            emissiveIntensity={lit ? 0.45 : 0}
          />
        </mesh>
      )}

      {/* upper floors */}
      {Array.from({ length: Math.max(1, Math.floor((h - 4.9) / 2.95)) }).map((_, row) => (
        <group key={row}>
          {[-0.3, 0.3].map((ox, i) => (
            <mesh key={i} position={[w * ox, 5.2 + row * 2.85, d / 2 + 0.05]}>
              <boxGeometry args={[w * 0.26, 1.25, 0.08]} />
              <meshStandardMaterial
                color={lit ? "#ffd8a0" : "#6aa8c8"}
                transparent
                opacity={lit ? 0.72 : 0.48}
                emissive={lit ? "#ffc070" : "#000000"}
                emissiveIntensity={lit ? night * 0.75 : 0}
              />
            </mesh>
          ))}
        </group>
      ))}

      {(shop.kind === "cafe" || shop.kind === "restaurant") && (
        <group position={[0, 0, d / 2 + 2.55]}>
          {[-2.4, 0, 2.4].map((ox, i) => (
            <group key={i} position={[ox, 0, 0]}>
              <mesh position={[0, 0.42, 0]} castShadow>
                <cylinderGeometry args={[0.44, 0.44, 0.07, 12]} />
                <meshStandardMaterial color="#cfc7ba" roughness={0.7} />
              </mesh>
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.05, 0.07, 0.38, 8]} />
                <meshStandardMaterial color="#5a5048" />
              </mesh>
              <mesh position={[0.55, 0.48, 0.12]} castShadow>
                <boxGeometry args={[0.36, 0.06, 0.36]} />
                <meshStandardMaterial color={shop.accent} roughness={0.65} />
              </mesh>
            </group>
          ))}
        </group>
      )}
    </group>
  );
}

/** Soft T-junction / cul-de-sac — asphalt disk + sidewalk ring + curb (no hard cut). */
function JunctionPad({ x, z, r = 9 }: { x: number; z: number; r?: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <cylinderGeometry args={[r, r, 0.1, 28]} />
        <meshStandardMaterial color="#3e434a" roughness={0.93} />
      </mesh>
      {/* sidewalk apron as thick ring of boxes around the turn */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const rr = r * 0.78;
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * rr, 0.08, Math.sin(a) * rr]}
            rotation={[0, -a, 0]}
            receiveShadow
          >
            <boxGeometry args={[2.4, 0.08, 3.2]} />
            <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
          </mesh>
        );
      })}
      {/* curb lip */}
      <mesh position={[0, 0.12, 0]}>
        <cylinderGeometry args={[r * 0.55, r * 0.55, 0.06, 24]} />
        <meshStandardMaterial color="#a8a297" roughness={0.85} />
      </mesh>
      {/* center island / planter for cul-de-sac feel */}
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[r * 0.22, r * 0.22, 0.22, 16]} />
        <meshStandardMaterial color="#2f6b4f" roughness={0.88} />
      </mesh>
    </group>
  );
}

/** Yousefi boulevard + Tehranchi alleys — continuous into the outer ring. */
function GateDistrictStreets() {
  const b = useMemo(() => getCampusEnclosureBounds(), []);
  const yousefiZ = b.maxZ + 28;
  const tehranchiX = 95;
  const ringZ = b.maxZ + 18;

  return (
    <group>
      {/* continuous Yousefi strip that meets the ring */}
      <mesh position={[b.cx, 0.05, yousefiZ]} receiveShadow>
        <boxGeometry args={[b.w + 90, 0.12, 20]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.93} />
      </mesh>
      <mesh position={[b.cx, 0.07, yousefiZ]} receiveShadow>
        <boxGeometry args={[b.w + 70, 0.04, 0.35]} />
        <meshStandardMaterial color="#cfc7b8" roughness={0.7} />
      </mesh>
      {/* sidewalks both sides */}
      <mesh position={[b.cx, 0.08, yousefiZ + 12]} receiveShadow>
        <boxGeometry args={[b.w + 70, 0.08, 4.5]} />
        <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
      </mesh>
      <mesh position={[b.cx, 0.08, yousefiZ - 12]} receiveShadow>
        <boxGeometry args={[b.w + 70, 0.08, 4.5]} />
        <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
      </mesh>

      {/* Tehranchi — merges into Yousefi/ring with flared mouth */}
      <mesh position={[tehranchiX, 0.05, (ringZ + 278) / 2]} receiveShadow>
        <boxGeometry args={[10, 0.12, 278 - ringZ]} />
        <meshStandardMaterial color="#42484f" roughness={0.93} />
      </mesh>
      <mesh position={[tehranchiX + 7.5, 0.08, (ringZ + 278) / 2]} receiveShadow>
        <boxGeometry args={[4.5, 0.1, 278 - ringZ - 4]} />
        <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
      </mesh>
      <mesh position={[tehranchiX - 7.5, 0.08, (ringZ + 278) / 2]} receiveShadow>
        <boxGeometry args={[4.5, 0.1, 278 - ringZ - 4]} />
        <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
      </mesh>
      {/* flared T where Tehranchi meets Yousefi */}
      <JunctionPad x={tehranchiX} z={yousefiZ} r={11} />
      {/* soft end bulb near Nira/Temsah cluster — not a hard cut */}
      <JunctionPad x={tehranchiX} z={278} r={8} />

      {/* cross alleys that terminate in round pads */}
      {[252, 268].map((z, i) => (
        <group key={`alley-${i}`}>
          <mesh position={[40, 0.05, z]} receiveShadow>
            <boxGeometry args={[110, 0.1, 7.5]} />
            <meshStandardMaterial color="#454b52" roughness={0.93} />
          </mesh>
          <mesh position={[40, 0.08, z + 4.8]} receiveShadow>
            <boxGeometry args={[100, 0.08, 3]} />
            <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
          </mesh>
          <mesh position={[40, 0.08, z - 4.8]} receiveShadow>
            <boxGeometry args={[100, 0.08, 3]} />
            <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
          </mesh>
          <JunctionPad x={-20} z={z} r={7} />
          <JunctionPad x={tehranchiX} z={z} r={7.5} />
        </group>
      ))}

      {/* Emamiyeh continues into ring corner pads */}
      <mesh position={[b.maxX + 18, 0.05, b.cz + 40]} receiveShadow>
        <boxGeometry args={[14, 0.12, b.d + 140]} />
        <meshStandardMaterial color="#3a3f46" roughness={0.93} />
      </mesh>
      <mesh position={[b.maxX + 27, 0.08, b.cz + 40]} receiveShadow>
        <boxGeometry args={[5.5, 0.1, b.d + 120]} />
        <meshStandardMaterial color="#b8b2a6" roughness={0.9} />
      </mesh>
      <JunctionPad x={b.maxX + 18} z={b.maxZ + 18} r={10} />
      <JunctionPad x={b.maxX + 18} z={b.minZ - 18} r={10} />
    </group>
  );
}

/** Real campus-adjacent shops from map listings, outside the wall. */
export function RealShops() {
  const b = useMemo(() => getCampusEnclosureBounds(), []);
  const shops = shopsJson as ShopDef[];
  const pad = 26;

  const placed = useMemo(() => {
    // Temsah & Nira get custom landmark meshes
    return shops
      .filter((shop) => shop.id !== "temsah" && shop.id !== "nira")
      .map((shop) => {
      if (typeof shop.lat === "number" && typeof shop.lon === "number") {
        const [x, z] = llToLocal(shop.lat, shop.lon);
        return { shop, x, z, rotY: shop.rotY ?? Math.PI };
      }
      let x = 0;
      let z = 0;
      let rotY = 0;
      const t = shop.t ?? 0.5;
      if (shop.side === "east") {
        x = b.maxX + pad;
        z = b.minZ + (b.d - 20) * t + 10;
        rotY = -Math.PI / 2;
      } else if (shop.side === "west") {
        x = b.minX - pad;
        z = b.minZ + (b.d - 20) * t + 10;
        rotY = Math.PI / 2;
      } else if (shop.side === "north") {
        x = b.minX + (b.w - 20) * t + 10;
        z = b.minZ - pad;
        rotY = 0;
      } else {
        x = b.minX + (b.w - 20) * t + 10;
        z = b.maxZ + pad;
        rotY = Math.PI;
      }
      return { shop, x, z, rotY };
    });
  }, [b.d, b.maxX, b.maxZ, b.minX, b.minZ, b.w, shops]);

  return (
    <group>
      <GateDistrictStreets />
      <LandmarkCafes />
      {placed.map(({ shop, x, z, rotY }) => (
        <RealStorefront key={shop.id} shop={shop} x={x} z={z} rotY={rotY} />
      ))}
    </group>
  );
}
