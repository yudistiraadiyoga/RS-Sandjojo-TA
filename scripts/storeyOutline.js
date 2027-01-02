/** Kontur satu lantai dari volume polosnya, dipakai oleh makeExternalView.js untuk diagram massa. */

const STEP = 0.02; // metres within which two corners are one
const STRAIGHT = 0.12; // metres a corner may stick out of a straight line before it is kept
const SMALLEST = 12; // square metres; smaller parts are canopies and shafts
const TOP = 0.35; // metres below the top of a storey in which its roof is looked for
const STOREY = 4.2; // metres of an ordinary storey; a closed bridge keeps to it where the storey itself is taller

export const areaOf = (ring) => ring.reduce((sum, [x, z], i) => {
  const [nx, nz] = ring[(i + 1) % ring.length];
  return sum + (x * nz - nx * z) / 2;
}, 0);

/** Leaves out corners that lie on the line between their neighbours. */
function straighten(ring) {
  let kept = ring;
  for (let again = true; again && kept.length > 4;) {
    again = false;
    for (let i = 0; i < kept.length; i += 1) {
      const [a, b, c] = [kept[(i + kept.length - 1) % kept.length], kept[i], kept[(i + 1) % kept.length]];
      const length = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const off = length ? Math.abs((c[0] - a[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (c[1] - a[1])) / length : 0;
      if (off > STRAIGHT) continue;
      kept = kept.filter((_, j) => j !== i);
      again = true;
      break;
    }
  }
  return kept;
}

/**
 * Outlines of the faces that look up at the top of a storey.
 * @param {{ points: number[][], index: number[] }} volume corners in metres, and three of them per face
 * @returns {number[][][]} rings of [x, z]
 */
export function outlineOf({ points, index }) {
  const heights = points.map((p) => p[1]);
  const top = Math.min(Math.max(...heights), Math.min(...heights) + STOREY);
  const keys = points.map(([x, , z]) => `${Math.round(x / STEP)},${Math.round(z / STEP)}`);
  const places = new Map(keys.map((key, i) => [key, [points[i][0], points[i][2]]]));
  const edges = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const corners = [index[i], index[i + 1], index[i + 2]];
    if (corners.some((v) => points[v][1] < top - TOP)) continue;
    const [a, b, c] = corners.map((v) => points[v]);
    const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (up <= 1e-6) continue;
    [[0, 1], [1, 2], [2, 0]].forEach(([m, n]) => {
      const [from, to] = [keys[corners[m]], keys[corners[n]]];
      if (from === to) return;
      if (edges.get(to)?.delete(from)) return; // shared by two faces
      if (!edges.has(from)) edges.set(from, new Set());
      edges.get(from).add(to);
    });
  }
  const rings = [];
  for (const [start, next] of edges) {
    while (next.size) {
      const ring = [];
      let at = start;
      while (edges.get(at)?.size) {
        const [to] = edges.get(at);
        edges.get(at).delete(to);
        ring.push(places.get(at));
        at = to;
        if (at === start) break;
      }
      if (ring.length > 2) rings.push(ring);
    }
  }
  return rings.map(straighten).filter((r) => r.length > 2 && Math.abs(areaOf(r)) > SMALLEST);
}
