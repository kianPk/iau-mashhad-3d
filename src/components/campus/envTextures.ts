import * as THREE from "three";

const cache = new Map<string, THREE.CanvasTexture>();

/** Procedural fallbacks — keep cheap; prefer JPG maps when available. */
function makeTex(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, size: number) => void) {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export function getGrassTexture() {
  return makeTex("grass-v6", 256, (ctx, S) => {
    // base lawn
    const g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, "#3a6e3a");
    g.addColorStop(0.5, "#458248");
    g.addColorStop(1, "#356b3c");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);

    // mottled patches
    for (let i = 0; i < 220; i++) {
      const x = (i * 73) % S;
      const y = (i * 97) % S;
      const r = 6 + (i % 10);
      ctx.fillStyle = i % 3 === 0 ? "rgba(62,120,58,0.35)" : i % 3 === 1 ? "rgba(40,85,42,0.3)" : "rgba(90,140,70,0.22)";
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // blade strokes
    for (let i = 0; i < 900; i++) {
      const x = (i * 47) % S;
      const y = (i * 89) % S;
      ctx.strokeStyle = i % 2 ? "rgba(30,70,32,0.45)" : "rgba(120,170,90,0.35)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y + 3);
      ctx.quadraticCurveTo(x + 1.2, y + 1, x + (i % 3) - 1, y - 2);
      ctx.stroke();
    }

    // dry spots
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = "rgba(150,140,80,0.12)";
      ctx.fillRect((i * 61) % S, (i * 53) % S, 8, 5);
    }
  });
}

export function getPlazaTexture() {
  return makeTex("plaza-v6", 256, (ctx, S) => {
    ctx.fillStyle = "#d8d0c2";
    ctx.fillRect(0, 0, S, S);
    const cell = 32;
    for (let y = 0; y < S; y += cell) {
      for (let x = 0; x < S; x += cell) {
        const shade = 205 + ((x * 3 + y * 5) % 22);
        ctx.fillStyle = `rgb(${shade},${shade - 6},${shade - 16})`;
        ctx.fillRect(x + 1, y + 1, cell - 2, cell - 2);
        ctx.strokeStyle = "rgba(90,82,70,0.28)";
        ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        // wear
        if ((x + y) % 64 === 0) {
          ctx.fillStyle = "rgba(120,110,95,0.08)";
          ctx.fillRect(x + 4, y + 6, cell - 10, cell - 12);
        }
      }
    }
  });
}

export function getAsphaltEnvTexture() {
  return makeTex("asphalt-v6", 256, (ctx, S) => {
    ctx.fillStyle = "#3e434a";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 800; i++) {
      const v = 52 + (i % 36);
      ctx.fillStyle = `rgb(${v},${v},${v + 3})`;
      ctx.fillRect((i * 47) % S, (i * 91) % S, 1 + (i % 3), 1 + (i % 2));
    }
    // faint cracks
    ctx.strokeStyle = "rgba(20,22,24,0.25)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      ctx.moveTo((i * 40) % S, 0);
      ctx.lineTo(((i * 40) + 30) % S, S);
      ctx.stroke();
    }
  });
}

export function getDirtPathTexture() {
  return makeTex("path-v6", 128, (ctx, S) => {
    ctx.fillStyle = "#c4b69a";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 280; i++) {
      const v = 160 + (i % 40);
      ctx.fillStyle = `rgb(${v},${v - 18},${v - 40})`;
      ctx.fillRect((i * 37) % S, (i * 59) % S, 2 + (i % 3), 2);
    }
    for (let i = 0; i < 20; i++) {
      ctx.fillStyle = "rgba(90,75,55,0.12)";
      ctx.beginPath();
      ctx.ellipse((i * 29) % S, (i * 41) % S, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}
