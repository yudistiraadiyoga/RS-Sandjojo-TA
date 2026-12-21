/** Procedural textures drawn on small canvases, so the site ships no image files for the 3D scene. */

import * as THREE from 'three';

/** Repeatable random numbers: the scene looks the same on every load. */
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable layered noise in 0..1. */
function tileNoise(size, cells, octaves, seed) {
  const rand = seeded(seed);
  const out = new Float32Array(size * size);
  let amp = 1;
  let total = 0;
  for (let o = 0; o < octaves; o += 1) {
    const n = cells << o;
    const grid = Float32Array.from({ length: n * n }, rand);
    const step = n / size;
    for (let y = 0; y < size; y += 1) {
      const gy = Math.floor(y * step);
      const fy = y * step - gy;
      const sy = fy * fy * (3 - 2 * fy);
      const r0 = gy * n;
      const r1 = ((gy + 1) % n) * n;
      for (let x = 0; x < size; x += 1) {
        const gx = Math.floor(x * step);
        const fx = x * step - gx;
        const sx = fx * fx * (3 - 2 * fx);
        const gx1 = (gx + 1) % n;
        const top = grid[r0 + gx] * (1 - sx) + grid[r0 + gx1] * sx;
        const low = grid[r1 + gx] * (1 - sx) + grid[r1 + gx1] * sx;
        out[y * size + x] += amp * (top * (1 - sy) + low * sy);
      }
    }
    total += amp;
    amp *= 0.55;
  }
  return out.map((v) => v / total);
}

function canvasOf(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d')];
}

function toTexture(canvas, { metres, color = true, anisotropy = 4 }) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = anisotropy;
  // UVs are in metres, so the repeat is one over the size of the tile.
  tex.repeat.set(1 / metres[0], 1 / metres[1]);
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Grey multiplier around `mid`, varied by noise. `draw` can add joints or boards on top. */
function surface({ size = 256, cells = 4, octaves = 5, seed = 1, mid = 0.88, range = 0.24, metres = [6, 6], color = true, draw }) {
  const [canvas, ctx] = canvasOf(size, size);
  const img = ctx.createImageData(size, size);
  tileNoise(size, cells, octaves, seed).forEach((n, i) => {
    const v = Math.max(0, Math.min(1, mid + (n - 0.5) * 2 * range)) * 255;
    img.data.set([v, v, v, 255], i * 4);
  });
  ctx.putImageData(img, 0, 0);
  draw?.(ctx, size);
  return toTexture(canvas, { metres, color });
}

function grid(ctx, size, nx, ny, style, width = 1) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let i = 0; i < nx; i += 1) {
    ctx.moveTo((i * size) / nx + 0.5, 0);
    ctx.lineTo((i * size) / nx + 0.5, size);
  }
  for (let j = 0; j < ny; j += 1) {
    ctx.moveTo(0, (j * size) / ny + 0.5);
    ctx.lineTo(size, (j * size) / ny + 0.5);
  }
  ctx.stroke();
}

export const concreteTexture = () => surface({ seed: 11, cells: 6, mid: 0.93, range: 0.11, metres: [12, 12] });

export const roughnessTexture = () => surface({ seed: 23, cells: 6, mid: 0.8, range: 0.5, metres: [7, 7], color: false });

export const asphaltTexture = () => surface({ size: 512, seed: 31, cells: 12, octaves: 6, mid: 0.84, range: 0.3, metres: [16, 16] });

export const pavingTexture = () =>
  surface({
    seed: 41, cells: 8, mid: 0.87, range: 0.22, metres: [4.8, 4.8],
    draw: (ctx, size) => grid(ctx, size, 8, 8, 'rgba(40,38,36,0.32)'),
  });

export const grassTexture = () =>
  surface({
    size: 512, seed: 53, cells: 14, octaves: 5, mid: 0.8, range: 0.34, metres: [18, 18],
    draw(ctx, size) {
      const rand = seeded(59);
      for (let i = 0; i < 5200; i += 1) {
        const x = rand() * size;
        const y = rand() * size;
        ctx.strokeStyle = rand() > 0.5 ? 'rgba(255,255,220,0.13)' : 'rgba(0,10,0,0.18)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 4, y - 2 - rand() * 4);
        ctx.stroke();
      }
    },
  });

/** Fine vertical grain for the fins. */
export function timberTexture() {
  const [canvas, ctx] = canvasOf(256, 256);
  const rand = seeded(67);
  ctx.fillStyle = '#dcdcdc';
  ctx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 1) {
    const v = Math.round(150 + rand() * 105);
    ctx.fillStyle = `rgba(${v},${v},${v},0.6)`;
    ctx.fillRect(x, 0, 1, 256);
  }
  return toTexture(canvas, { metres: [1.6, 6] });
}

/** Rows of ceiling lamps for the open parking decks. */
export function lampRowTexture() {
  const [canvas, ctx] = canvasOf(128, 128);
  ctx.fillStyle = '#1d1a16';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#fff';
  ctx.fillRect(58, 14, 12, 100);
  return toTexture(canvas, { metres: [4, 4] });
}

const BAYS = 16;

/**
 * One storey of glazing, 16 bays wide: `map` holds the pane and frame colours, `light` the lit rooms.
 * Here v runs from 0 at the floor to 1 at the ceiling and u repeats every 24 m.
 */
export function windowTextures(seed = 71) {
  const w = 2048;
  const h = 256;
  const bay = w / BAYS;
  const [mapCanvas, map] = canvasOf(w, h);
  const [lightCanvas, light] = canvasOf(w, h);
  const rand = seeded(seed);

  map.fillStyle = '#ffffff';
  map.fillRect(0, 0, w, h);
  light.fillStyle = '#000';
  light.fillRect(0, 0, w, h);

  let room = 1;
  for (let i = 0; i < BAYS; i += 1) {
    const x = i * bay;
    // Rooms are two bays wide, and neighbours differ in brightness.
    if (i % 2 === 0) room = [0.95, 0.72, 0.5, 0.85, 0.16, 0.62][Math.floor(rand() * 6)];
    const glow = light.createLinearGradient(0, 0, 0, h);
    glow.addColorStop(0, `rgba(255,232,196,${room})`);
    glow.addColorStop(0.4, `rgba(255,212,156,${room * 0.7})`);
    glow.addColorStop(1, `rgba(224,160,98,${room * 0.36})`);
    light.fillStyle = glow;
    light.fillRect(x, 0, bay, h);

    if (rand() > 0.35) {
      light.fillStyle = `rgba(255,246,226,${Math.min(1, room + 0.1)})`;
      light.fillRect(x + bay * 0.2, 20, bay * 0.6, 7);
    }
    if (rand() > 0.55) {
      // A drawn curtain covers part of the pane.
      light.fillStyle = 'rgba(92,60,34,0.62)';
      light.fillRect(x + (rand() > 0.5 ? 0 : bay * 0.6), 0, bay * 0.4, h);
    }
    // Furniture and people read as low dark shapes against the room.
    light.fillStyle = 'rgba(38,22,12,0.55)';
    for (let k = 0; k < 3; k += 1) {
      const bh = 26 + rand() * 56;
      light.fillRect(x + rand() * bay * 0.8, h - bh, 9 + rand() * 26, bh);
    }
  }

  const frame = (ctx, style) => {
    ctx.fillStyle = style;
    for (let i = 0; i < BAYS; i += 1) ctx.fillRect(i * bay - 4, 0, 8, h);
    ctx.fillRect(w - 4, 0, 4, h);
    ctx.fillRect(0, 0, w, 9);
    ctx.fillRect(0, h - 12, w, 12);
    ctx.fillRect(0, h * 0.3, w, 5);
  };
  frame(map, '#4a4a4c');
  frame(light, '#000');

  return {
    map: toTexture(mapCanvas, { metres: [24, 1] }),
    light: toTexture(lightCanvas, { metres: [24, 1] }),
  };
}

/** A cluster of leaves with clean colour under the transparent texels, so mipmaps get no dark fringe. */
export function leafTexture() {
  const size = 256;
  const [, ctx] = canvasOf(size, size);
  const rand = seeded(83);
  for (let i = 0; i < 230; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * size * 0.41;
    const shade = 0.62 + rand() * 0.38;
    ctx.save();
    ctx.translate(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = `rgb(${Math.round(222 * shade)},${Math.round(240 * shade)},${Math.round(178 * shade)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13 + rand() * 7, 5 + rand() * 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const { data } = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 12) data.set([170, 186, 134, 0], i);
  }
  const tex = new THREE.DataTexture(new Uint8Array(data.buffer), size, size);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Soft round falloff for light pools on the ground. */
export function poolTexture() {
  const [canvas, ctx] = canvasOf(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.42)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
