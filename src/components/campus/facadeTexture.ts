import * as THREE from "three";

const cache = new Map<string, THREE.CanvasTexture>();

function hexToRgb(hex: string) {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/** Tileable bay: stone wall + window grid. floors = visual storeys. */
export function getFacadeTexture(color = "#c9b89a", seed = 1, floors = 5) {
  const fl = Math.max(2, Math.min(8, floors));
  const key = `v11-${color}-${seed}-${fl}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const { r, g, b } = hexToRgb(color);
  const W = 128;
  const H = 256;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = `rgb(${r},${g},${b})`;
  ctx.fillRect(0, 0, W, H);

  // subtle vertical cladding
  for (let i = 0; i < 40; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.02 + (i % 3) * 0.01})`;
    ctx.fillRect((i * 37 + seed * 5) % W, 0, 2, H);
  }

  const top = 18;
  const bot = 70;
  const padX = 12;
  const cols = 2;
  const usableH = H - top - bot;
  const floorH = usableH / fl;
  const colW = (W - padX * 2) / cols;

  for (let f = 0; f < fl; f++) {
    const y0 = top + f * floorH;
    ctx.fillStyle = "rgba(60,52,42,0.35)";
    ctx.fillRect(0, y0 + floorH - 5, W, 5);

    for (let c = 0; c < cols; c++) {
      const x0 = padX + c * colW;
      const wx = x0 + 7;
      const wy = y0 + 8;
      const ww = colW - 14;
      const wh = floorH - 20;
      const lit = ((f * 5 + c * 3 + seed) % 4) !== 0;

      ctx.fillStyle = "#f3efe6";
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      ctx.fillStyle = "#1e2630";
      ctx.fillRect(wx, wy, ww, wh);

      const glass = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (lit) {
        glass.addColorStop(0, "#b0d0e4");
        glass.addColorStop(0.5, "#5f90b0");
        glass.addColorStop(1, "#2a5070");
      } else {
        glass.addColorStop(0, "#3a4654");
        glass.addColorStop(1, "#151c24");
      }
      ctx.fillStyle = glass;
      ctx.fillRect(wx + 2, wy + 2, ww - 4, wh - 4);

      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.fillRect(wx + 4, wy + 4, ww * 0.25, wh - 8);

      ctx.strokeStyle = "rgba(35,40,48,0.65)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy + 2);
      ctx.lineTo(wx + ww / 2, wy + wh - 2);
      ctx.moveTo(wx + 2, wy + wh * 0.5);
      ctx.lineTo(wx + ww - 2, wy + wh * 0.5);
      ctx.stroke();
    }
  }

  ctx.fillStyle = `rgb(${Math.max(0, r - 30)},${Math.max(0, g - 26)},${Math.max(0, b - 20)})`;
  ctx.fillRect(0, H - bot, W, bot);
  for (let c = 0; c < 2; c++) {
    const ww = W * 0.38;
    const x = W * 0.1 + c * (ww + W * 0.04);
    ctx.fillStyle = "#efe9dc";
    ctx.fillRect(x - 2, H - bot + 8, ww + 4, bot - 16);
    ctx.fillStyle = "#5a8aaa";
    ctx.fillRect(x, H - bot + 10, ww, bot - 20);
  }

  ctx.fillStyle = "#ece7db";
  ctx.fillRect(0, 0, W, 12);
  ctx.fillStyle = "rgba(0,0,0,0.25)";
  ctx.fillRect(0, 12, W, 3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export function getRoofTexture(seed = 1) {
  const key = `roof-v7-${seed}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const S = 64;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#4f4b44";
  ctx.fillRect(0, 0, S, S);

  const cell = 64;
  for (let y = 0; y < S; y += cell) {
    for (let x = 0; x < S; x += cell) {
      const v = 95 + ((x * 3 + y + seed * 11) % 40);
      ctx.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      ctx.strokeStyle = "rgba(20,18,14,0.6)";
      ctx.lineWidth = 3;
      ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export function getAsphaltTexture() {
  const key = "asphalt-v3";
  const hit = cache.get(key);
  if (hit) return hit;
  const S = 64;
  const canvas = document.createElement("canvas");
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#3e434a";
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 120; i++) {
    const v = 50 + (i % 30);
    ctx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.5)`;
    ctx.fillRect((i * 47) % S, (i * 91) % S, 2, 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}
