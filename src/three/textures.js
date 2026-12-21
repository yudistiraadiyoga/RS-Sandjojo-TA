/** Procedural textures drawn on small canvases, so the site ships no image files for the 3D scene. */

import * as THREE from 'three';

/** Spacing in metres of the lamps in the parking decks, along x and z. */
export const LAMP_GRID = [5.8, 6.2];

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

/** Fair-faced concrete and render: soft staining, rain streaks and a joint every 4 m. */
export const concreteTexture = () =>
  surface({
    size: 512, seed: 11, cells: 6, mid: 0.94, range: 0.09, metres: [8, 8],
    draw(ctx, size) {
      const rand = seeded(13);
      for (let i = 0; i < 90; i += 1) {
        const x = rand() * size;
        const y = rand() * size;
        const len = 20 + rand() * 90;
        const g = ctx.createLinearGradient(0, y, 0, y + len);
        g.addColorStop(0, 'rgba(70,62,52,0.09)');
        g.addColorStop(1, 'rgba(70,62,52,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, 1 + rand() * 4, len);
      }
      ctx.fillStyle = 'rgba(40,36,32,0.34)';
      [0, size / 2].forEach((x) => ctx.fillRect(x, 0, 2, size));
    },
  });

/** Asphalt with aggregate, patched repairs and fine cracks. */
export const asphaltTexture = () =>
  surface({
    size: 512, seed: 31, cells: 10, octaves: 6, mid: 0.8, range: 0.24, metres: [12, 12],
    draw(ctx, size) {
      const rand = seeded(37);
      for (let i = 0; i < 6; i += 1) {
        ctx.fillStyle = `rgba(20,20,22,${0.08 + rand() * 0.12})`;
        ctx.fillRect(rand() * size, rand() * size, 40 + rand() * 110, 30 + rand() * 60);
      }
      for (let i = 0; i < 9000; i += 1) {
        ctx.fillStyle = rand() > 0.55 ? `rgba(255,250,240,${rand() * 0.3})` : `rgba(0,0,0,${rand() * 0.34})`;
        ctx.fillRect(rand() * size, rand() * size, 1 + rand() * 1.4, 1 + rand() * 1.4);
      }
      ctx.strokeStyle = 'rgba(12,12,13,0.4)';
      for (let i = 0; i < 9; i += 1) {
        let x = rand() * size;
        let y = rand() * size;
        ctx.lineWidth = 0.8 + rand();
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 14; k += 1) {
          x += (rand() - 0.5) * 34;
          y += rand() * 22;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
  });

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

/** Terrace boards of 14 cm. */
export const deckTexture = () =>
  surface({
    seed: 61, cells: 6, mid: 0.84, range: 0.2, metres: [2.24, 2.24],
    draw(ctx, size) {
      const rand = seeded(63);
      const board = size / 16;
      for (let i = 0; i < 16; i += 1) {
        ctx.fillStyle = `rgba(${rand() > 0.5 ? '255,235,205' : '30,16,6'},${rand() * 0.2})`;
        ctx.fillRect(0, i * board, size, board);
        ctx.fillStyle = 'rgba(10,6,3,0.7)';
        ctx.fillRect(0, i * board, size, 2);
      }
    },
  });

/** Horizontal metal louvres for plant screens and equipment. */
export function louvreTexture() {
  const [canvas, ctx] = canvasOf(64, 128);
  for (let i = 0; i < 8; i += 1) {
    const g = ctx.createLinearGradient(0, i * 16, 0, i * 16 + 16);
    g.addColorStop(0, '#f4f4f4');
    g.addColorStop(0.6, '#9a9a9a');
    g.addColorStop(0.75, '#2c2c2c');
    g.addColorStop(1, '#3a3a3a');
    ctx.fillStyle = g;
    ctx.fillRect(0, i * 16, 64, 16);
  }
  return toTexture(canvas, { metres: [2, 1.6] });
}

/** Two fluorescent battens per bay on the ceiling of the parking decks, with their light around them. */
export function lampRowTexture() {
  const [canvas, ctx] = canvasOf(256, 256);
  ctx.fillStyle = '#2a251e';
  ctx.fillRect(0, 0, 256, 256);
  [64, 192].forEach((x) => {
    const g = ctx.createRadialGradient(x, 128, 0, x, 128, 86);
    g.addColorStop(0, 'rgba(255,226,180,0.55)');
    g.addColorStop(1, 'rgba(255,226,180,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 64, 0, 128, 256);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x - 5, 82, 10, 92);
  });
  return toTexture(canvas, { metres: [8, 5] });
}

/** Floor of a parking deck: worn concrete with a pool of light below every batten. */
export const lampPoolTexture = () =>
  surface({
    seed: 87, cells: 8, mid: 0.36, range: 0.1, metres: LAMP_GRID,
    draw(ctx, size) {
      const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.62);
      g.addColorStop(0, 'rgba(255,214,160,0.75)');
      g.addColorStop(1, 'rgba(255,190,120,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    },
  });

const LAYER_SIZE = 512;

/**
 * Stacks textures into one array texture, so surfaces with different finishes fit in one draw call.
 * A missing entry becomes plain white. `repeat` holds one over the tile size, in metres.
 */
export function textureLayers(textures) {
  const bytes = LAYER_SIZE * LAYER_SIZE * 4;
  const data = new Uint8Array(bytes * textures.length).fill(255);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = LAYER_SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  // Array textures are not flipped on upload, canvases are.
  ctx.setTransform(1, 0, 0, -1, 0, LAYER_SIZE);
  textures.forEach((tex, i) => {
    if (!tex) return;
    ctx.drawImage(tex.image, 0, 0, LAYER_SIZE, LAYER_SIZE);
    data.set(ctx.getImageData(0, 0, LAYER_SIZE, LAYER_SIZE).data, i * bytes);
  });
  const texture = new THREE.DataArrayTexture(data, LAYER_SIZE, LAYER_SIZE, textures.length);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { texture, repeat: textures.map((tex) => (tex ? tex.repeat.clone() : new THREE.Vector2(1, 1))) };
}

/** Lit windows for the neighbouring houses: black except for two or three openings. */
export function houseTexture() {
  const [canvas, ctx] = canvasOf(128, 64);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 128, 64);
  [[16, 24, 18, 18, 0.9], [54, 18, 14, 38, 0.35], [92, 24, 18, 18, 0.6]].forEach(([x, y, w, h, v]) => {
    ctx.fillStyle = `rgb(${255 * v},${226 * v},${180 * v})`;
    ctx.fillRect(x, y, w, h);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Map of the site seen from above, painted with `draw`. Red is contact shade, green lamplight.
 * `box` is [x0, z0, x1, z1] in metres and becomes the drawing area of the canvas.
 */
export function groundMap(box, size, draw) {
  const [x0, z0, x1, z1] = box;
  const [canvas, ctx] = canvasOf(size, size);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  // Shade and light share the canvas, one colour channel each.
  ctx.globalCompositeOperation = 'lighter';
  ctx.setTransform(size / (x1 - x0), 0, 0, size / (z1 - z0), (-x0 * size) / (x1 - x0), (-z0 * size) / (z1 - z0));
  draw(ctx, size / (x1 - x0));
  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.anisotropy = 4;
  return tex;
}

/** A cluster of leaves with clean colour under the transparent texels, so mipmaps get no dark fringe. */
export function leafTexture() {
  const size = 256;
  const [, ctx] = canvasOf(size, size);
  const rand = seeded(83);
  for (let i = 0; i < 420; i += 1) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * size * 0.43;
    const shade = 0.62 + rand() * 0.38;
    ctx.save();
    ctx.translate(size / 2 + Math.cos(a) * r, size / 2 + Math.sin(a) * r);
    ctx.rotate(rand() * Math.PI);
    ctx.fillStyle = `rgb(${Math.round(222 * shade)},${Math.round(240 * shade)},${Math.round(178 * shade)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9 + rand() * 7, 3.4 + rand() * 2.4, 0, 0, Math.PI * 2);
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

/** Illuminated sign: light letters on a dark or coloured panel. */
export function signTexture(text, background) {
  const [canvas, ctx] = canvasOf(512, 96);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#fff4e0';
  ctx.font = '600 58px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 51);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
