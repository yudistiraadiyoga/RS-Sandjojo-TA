/**
 * Turns a path on the plan into a timetable: where a car or a walker is at any moment. Nothing is
 * simulated while the page runs, so movement can stop and go on at any time and cars that share a
 * road keep the distance they were scheduled with.
 */

const STEP = 0.4;
const RATE = 10; // entries per second
const FADE = 22;
const WIDTH = 7; // numbers per entry
const GENTLE = 0.45; // a turn up to this many radians is taken at full speed

const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const lerp = (a, b, t) => a + (b - a) * t;

/** Samples the path every STEP metres as [x, z, bend, y], with corners rounded to `radius`. */
function trace(path, radius, loop) {
  const points = path.map(([x, z, y = 0]) => [x, z, y]);
  const n = points.length;
  const dense = [];
  const line = (a, b, slow) => {
    const count = Math.max(1, Math.round(dist(a, b) / STEP));
    for (let i = 0; i < count; i += 1) dense.push([lerp(a[0], b[0], i / count), lerp(a[1], b[1], i / count), slow, lerp(a[2], b[2], i / count)]);
  };
  const corner = (i) => {
    const p = points[(i + n) % n];
    if (!loop && (i === 0 || i === n - 1)) return [p, p, p];
    const prev = points[(i - 1 + n) % n];
    const next = points[(i + 1) % n];
    const [before, behind] = [dist(p, prev), dist(p, next)];
    const cut = Math.min(radius, before * 0.5, behind * 0.5);
    const at = (q, d) => [0, 1, 2].map((c) => lerp(p[c], q[c], cut / d));
    return [at(prev, before), p, at(next, behind)];
  };
  const corners = points.map((_, i) => corner(i));
  const sharp = ([a, p, b]) => {
    const turn = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]);
    return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > GENTLE;
  };
  for (let i = 0; i < n; i += 1) {
    const [a, p, b] = corners[i];
    const length = dist(a, p) + dist(p, b);
    if (length > 0.01) {
      const slow = loop || sharp(corners[i]);
      const count = Math.max(2, Math.round((length * 0.85) / STEP));
      for (let k = 0; k < count; k += 1) {
        const t = k / count;
        const [x, z, y] = [0, 1, 2].map((c) => lerp(lerp(a[c], p[c], t), lerp(p[c], b[c], t), t));
        dense.push([x, z, slow, y]);
      }
    }
    if (loop || i < n - 1) line(b, corners[(i + 1) % n][0], false);
  }
  const [x, z, y] = points[n - 1];
  dense.push(loop ? [...dense[0]] : [x, z, false, y]);
  return dense;
}

/**
 * @param {object} route
 * @param {number[][]} route.path corners as [x, z] or [x, z, y], with y the height above the usual ground
 * @param {number} route.speed metres per second on a straight
 * @param {number} [route.corner] metres per second in a bend
 * @param {number} [route.radius] of the bends, in metres
 * @param {boolean} [route.loop] joins the last corner to the first
 * @param {number} [route.period] seconds one lap of a loop has to take
 * @param {{ at: number[], wait: number }[]} [route.stops]
 */
export function timetable({ path, speed, corner = speed, radius = 6, loop = false, period, stops = [], brake = 1.8 }) {
  const dense = trace(path, radius, loop);
  const at = [0];
  for (let i = 1; i < dense.length; i += 1) at.push(at[i - 1] + dist(dense[i - 1], dense[i]));
  const length = at.at(-1);

  const v = dense.map(([, , bend]) => (bend ? corner : speed));
  const waits = new Map();
  stops.forEach(({ at: place, wait }) => {
    const i = dense.reduce((best, p, k) => (dist(p, place) < dist(dense[best], place) ? k : best), 0);
    v[i] = 0;
    waits.set(i, wait);
  });
  const ease = (i, from) => {
    v[i] = Math.min(v[i], Math.sqrt(v[from] ** 2 + 2 * brake * Math.abs(at[i] - at[from])));
  };
  for (let i = 1; i < v.length; i += 1) ease(i, i - 1);
  for (let i = v.length - 2; i >= 0; i -= 1) ease(i, i + 1);

  const time = [0];
  const marks = [{ t: 0, i: 0 }];
  for (let i = 1; i < v.length; i += 1) {
    time.push(time[i - 1] + (at[i] - at[i - 1]) / Math.max(0.3, (v[i] + v[i - 1]) / 2));
    marks.push({ t: time[i], i });
    if (waits.has(i)) {
      time[i] += waits.get(i);
      marks.push({ t: time[i], i });
    }
  }
  const natural = time.at(-1);
  const pace = period ? period / natural : 1;
  const duration = natural * pace;

  // Evenly spaced entries: x, z, heading, metres travelled, speed, size, height.
  const count = Math.ceil(duration * RATE) + 1;
  const table = new Float32Array(count * WIDTH);
  let m = 0;
  let turn = null;
  for (let k = 0; k < count; k += 1) {
    const t = Math.min(k / RATE / pace, natural);
    while (m < marks.length - 2 && marks[m + 1].t < t) m += 1;
    const [a, b] = [marks[m], marks[m + 1]];
    const f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
    const s = lerp(at[a.i], at[b.i], f);
    const [p, q] = [dense[Math.max(0, a.i - 1)], dense[Math.min(dense.length - 1, Math.max(b.i, a.i + 1))]];
    const heading = Math.atan2(p[1] - q[1], q[0] - p[0]);
    turn = turn === null ? heading : turn + Math.atan2(Math.sin(heading - turn), Math.cos(heading - turn));
    table.set(
      [
        lerp(dense[a.i][0], dense[b.i][0], f), lerp(dense[a.i][1], dense[b.i][1], f), turn, s, a.i === b.i ? 0 : lerp(v[a.i], v[b.i], f) / pace,
        loop ? 1 : Math.min(1, s / FADE, (length - s) / FADE), lerp(dense[a.i][3], dense[b.i][3], f),
      ],
      k * WIDTH
    );
  }

  return {
    duration,
    /** Writes [x, z, heading, metres, speed, size, height]; size is 0 before and after a one-way trip. */
    at(seconds, out) {
      if (!loop && (seconds < 0 || seconds >= duration)) {
        out.fill(0);
        return out;
      }
      const k = (loop ? ((seconds % duration) + duration) % duration : seconds) * RATE;
      const i = Math.min(Math.floor(k), count - 2);
      const f = Math.min(1, k - i);
      for (let c = 0; c < WIDTH; c += 1) {
        const a = table[i * WIDTH + c];
        const b = table[(i + 1) * WIDTH + c];
        out[c] = a + (b - a) * f;
      }
      return out;
    },
  };
}

/** A walk there and back again, keeping to one side like people on a pavement do. */
export function thereAndBack(path, width) {
  const side = (points) =>
    points.map((p, i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const d = dist(a, b);
      return [p[0] + ((b[1] - a[1]) / d) * (width / 2), p[1] - ((b[0] - a[0]) / d) * (width / 2)];
    });
  return [...side(path), ...side([...path].reverse())];
}
