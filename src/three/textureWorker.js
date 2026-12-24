/** Draws the surfaces beside the page and hands the bytes over without copying them. */
import { drawLayers } from './surfaceDrawing.js';

if (typeof OffscreenCanvas === 'undefined') postMessage(null);
else {
  const drawn = drawLayers();
  postMessage(drawn, [drawn.data.buffer]);
}
