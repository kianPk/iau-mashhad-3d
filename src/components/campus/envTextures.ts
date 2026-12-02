import * as THREE from "three";

const cache = new Map<string, THREE.CanvasTexture>();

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
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

/** Rich grass with clump variation — not a flat green sheet. */
export function getGrassTexture() {
  return makeTex("grass-v4", 768, (ctx, S) => {
    ctx.fillStyle = "#3a7340";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 18000; i++) {
      const x = (i * 73) % S;
      const y = (i * 97) % S;
      const shade = 42 + (i % 60);
      ctx.fillStyle = `rgb(${28 + (i % 28)},${shade + 18},${26 + (i % 20)})`;
      ctx.fillRect(x, y, 1 + (i % 3), 2 + (i % 3));
    }
    for (let i = 0; i < 70; i++) {
      const x = (i * 113) % S;
      const y = (i * 151) % S;
      const r = 22 + (i % 28);
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, "rgba(22,62,28,0.5)");
      g.addColorStop(1, "rgba(22,62,28,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 55; i++) {
      const x = (i * 67) % S;
      const y = (i * 131) % S;
      const r = 14 + (i % 18);
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, "rgba(150,200,95,0.32)");
      g.addColorStop(1, "rgba(150,200,95,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // blade-like strokes
    for (let i = 0; i < 1200; i++) {
      const x = (i * 41) % S;
      const y = (i * 89) % S;
      ctx.strokeStyle = `rgba(${40 + (i % 30)},${90 + (i % 50)},${35 + (i % 20)},0.35)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (i % 5) - 2, y - 4 - (i % 6));
      ctx.stroke();
    }
  });
}

/** Stone paver plaza. */
export function getPlazaTexture() {
  return makeTex("plaza-v3", 512, (ctx, S) => {
    ctx.fillStyle = "#d8d0c4";
    ctx.fillRect(0, 0, S, S);
    const cell = 64;
    for (let y = 0; y < S; y += cell) {
      for (let x = 0; x < S; x += cell) {
        const v = 200 + ((x * 3 + y * 7) % 28);
        ctx.fillStyle = `rgb(${v},${v - 8},${v - 18})`;
        ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
        ctx.strokeStyle = "rgba(90,82,70,0.35)";
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }
  });
}

/** Asphalt with subtle grit (lane marks drawn in scene). */
export function getAsphaltEnvTexture() {
  return makeTex("asphalt-v3", 512, (ctx, S) => {
    ctx.fillStyle = "#3e434a";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 12000; i++) {
      const x = (i * 47) % S;
      const y = (i * 91) % S;
      const v = 50 + (i % 35);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.55)`;
      ctx.fillRect(x, y, 1 + (i % 2), 1 + (i % 2));
    }
    // faint wear streaks
    for (let i = 0; i < 18; i++) {
      ctx.strokeStyle = `rgba(70,74,80,${0.15 + (i % 3) * 0.05})`;
      ctx.lineWidth = 6 + (i % 4);
      ctx.beginPath();
      ctx.moveTo((i * 40) % S, 0);
      ctx.lineTo(((i * 40) + 30) % S, S);
      ctx.stroke();
    }
  });
}

export function getDirtPathTexture() {
  return makeTex("path-v1", 256, (ctx, S) => {
    ctx.fillStyle = "#c2b49a";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 3000; i++) {
      const x = (i * 37) % S;
      const y = (i * 59) % S;
      const v = 160 + (i % 40);
      ctx.fillStyle = `rgb(${v},${v - 14},${v - 35})`;
      ctx.fillRect(x, y, 2, 2);
    }
  });
}
