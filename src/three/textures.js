/** Textures of the 3D scene. The repeating surfaces are drawn by surfaceDrawing.js, the single ones here. */

import * as THREE from 'three';
import { LAYER_SIZE, canvasOf, drawLayers, seeded } from './surfaceDrawing.js';

export { seeded } from './surfaceDrawing.js';

let drawn = null;

/** Starts to draw the surfaces in a worker, which takes a second off the page, or here where that fails. */
export function prepareSurfaces() {
  drawn ??= new Promise((done, fail) => {
    const worker = new Worker(new URL('./textureWorker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      worker.terminate();
      if (data) done(data);
      else fail(new Error('no canvas in workers'));
    };
    worker.onerror = fail;
  }).catch(() => drawLayers());
  return drawn;
}

/**
 * One array texture, so surfaces with different finishes fit in one draw call.
 * `repeat` holds one over the tile size, in metres.
 */
export async function surfaceLayers() {
  const { data, metres } = await prepareSurfaces();
  const texture = new THREE.DataArrayTexture(data, LAYER_SIZE, LAYER_SIZE, metres.length);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { texture, repeat: metres.map(([x, y]) => new THREE.Vector2(1 / x, 1 / y)) };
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
