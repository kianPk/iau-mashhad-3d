import * as THREE from "three";

const cache = new Map<string, THREE.CanvasTexture>();

/** Tiny procedural textures — old 768px / 18k-loop versions froze the main thread for minutes. */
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
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

export function getGrassTexture() {
  return makeTex("grass-v5-fast", 128, (ctx, S) => {
    ctx.fillStyle = "#3f7a45";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 400; i++) {
      const x = (i * 73) % S;
      const y = (i * 97) % S;
      ctx.fillStyle = i % 2 ? "#356b3c" : "#4a8a50";
      ctx.fillRect(x, y, 2, 2);
    }
  });
}

export function getPlazaTexture() {
  return makeTex("plaza-v5-fast", 128, (ctx, S) => {
    ctx.fillStyle = "#d5cdc0";
    ctx.fillRect(0, 0, S, S);
    const cell = 32;
    for (let y = 0; y < S; y += cell) {
      for (let x = 0; x < S; x += cell) {
        ctx.strokeStyle = "rgba(90,82,70,0.35)";
        ctx.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
      }
    }
  });
}

export function getAsphaltEnvTexture() {
  return makeTex("asphalt-v5-fast", 128, (ctx, S) => {
    ctx.fillStyle = "#3e434a";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 300; i++) {
      const v = 55 + (i % 30);
      ctx.fillStyle = `rgb(${v},${v},${v + 4})`;
      ctx.fillRect((i * 47) % S, (i * 91) % S, 2, 2);
    }
  });
}

export function getDirtPathTexture() {
  return makeTex("path-v5-fast", 64, (ctx, S) => {
    ctx.fillStyle = "#c2b49a";
    ctx.fillRect(0, 0, S, S);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = "#b4a488";
      ctx.fillRect((i * 37) % S, (i * 59) % S, 2, 2);
    }
  });
}
