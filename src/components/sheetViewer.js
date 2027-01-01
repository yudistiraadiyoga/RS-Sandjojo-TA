/**
 * Shows one CAD sheet as real lines, so it stays sharp at any zoom and moves at the frame rate of the
 * screen. The lines and hatches of a sheet are drawn by WebGL from a small .sheet file, its texts and the
 * colours under it by two plain canvases. cad-source/v6/lembar/pack.py writes the files:
 * gzip of [length, JSON header, byte planes of zigzag differences].
 */

import { asset } from '../utils/assets.js';
import { prefersReducedMotion } from '../utils/dom.js';

const PAPER = '#fbfaf6';
const MAX_ZOOM = 40;
const MIN_ZOOM = 0.6;
const PLOT_WIDTH = 0.25; // of every line on the plotted sheet, in points
const DRAG_THRESHOLD = 4;
const METRES_PER_POINT = 0.0254 / 72;

const decoded = new Map(); // url -> Promise of a sheet

async function read(url) {
  const answer = await fetch(asset(url));
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  const bytes = new Uint8Array(await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const size = new DataView(bytes.buffer).getUint32(0, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + size)));
  let at = 4 + size;
  const planes = (n, signed = true) => {
    const out = new Int32Array(n);
    for (let i = 0; i < n; i += 1) {
      const v = bytes[at + i] | (bytes[at + n + i] << 8) | (bytes[at + 2 * n + i] << 16);
      out[i] = signed ? (v >>> 1) ^ -(v & 1) : v;
    }
    at += n * 3;
    return out;
  };
  const { runs, points, colors, counts } = head.lines;
  const lengths = planes(runs, false);
  const steps = planes(points * 2);
  const total = points - runs;
  const lines = new Uint16Array(total * 4);
  const tint = new Uint8Array(total);
  let [x, y, p, s] = [0, 0, 0, 0];
  for (let r = 0; r < runs; r += 1) {
    for (let k = 0; k <= lengths[r]; k += 1, p += 1) {
      const [px, py] = [x, y];
      x += steps[p];
      y += steps[points + p];
      if (k) {
        lines.set([px, py, x, y], s * 4);
        s += 1;
      }
    }
  }
  const paint = (list, each, size1) => {
    let from = 0;
    each.forEach((n, i) => {
      list.fill(i, from * size1, (from + n) * size1);
      from += n;
    });
  };
  paint(tint, counts, 1);

  const corners = head.fills.counts.reduce((a, b) => a + b, 0) * 3;
  const moves = planes(corners * 2);
  const fills = new Uint16Array(corners * 2);
  const fillTint = new Uint8Array(corners);
  [x, y] = [0, 0];
  for (let i = 0; i < corners; i += 1) {
    x += moves[i];
    y += moves[corners + i];
    fills[i * 2] = x;
    fills[i * 2 + 1] = y;
  }
  paint(fillTint, head.fills.counts, 3);
  const rgba = (hex) => [0, 2, 4, 6].map((i) => (hex.length > i ? parseInt(hex.slice(i, i + 2), 16) / 255 : 1));
  return {
    box: head.box, span: head.span, texts: head.texts, textColors: head.textColors.map((c) => `#${c}`),
    lines, tint, lineColors: colors.flatMap(rgba), fills, fillTint, fillColors: head.fills.colors.flatMap(rgba),
  };
}

/** Fetches and unpacks a sheet once; the latest few stay in memory. */
export function loadSheet(url) {
  const known = decoded.get(url);
  if (known) return known;
  const wanted = read(url);
  decoded.set(url, wanted);
  wanted.catch(() => decoded.delete(url));
  if (decoded.size > 9) decoded.delete(decoded.keys().next().value);
  return wanted;
}

const HEAD = '#version 300 es\nprecision highp float;\n';
const PALETTE = 48;
const LINE_VERTEX = `${HEAD}
layout( location = 0 ) in vec4 ends;
layout( location = 1 ) in float tint;
uniform vec4 uSheet; // origin and span of the sheet, width of a line
uniform vec3 uView; // offset and pixels per point
uniform vec2 uScreen;
uniform vec4 uColors[ ${PALETTE} ];
out vec4 vColor;
out float vAcross;
out float vHalf;
void main() {
  vec2 a = ( ends.xy * uSheet.z + uSheet.xy ) * uView.z + uView.xy;
  vec2 b = ( ends.zw * uSheet.z + uSheet.xy ) * uView.z + uView.xy;
  vec2 along = b - a;
  float len = max( length( along ), 1e-4 );
  along /= len;
  float wide = uSheet.w * uView.z;
  vHalf = max( wide, 1.0 ) * 0.5;
  vec2 corner = vec2( gl_VertexID & 1, gl_VertexID >> 1 );
  vAcross = ( corner.y * 2.0 - 1.0 ) * ( vHalf + 0.5 );
  vec2 p = mix( a - along * 0.3, b + along * 0.3, corner.x ) + vec2( - along.y, along.x ) * vAcross;
  gl_Position = vec4( p / uScreen * vec2( 2.0, -2.0 ) + vec2( -1.0, 1.0 ), 0.0, 1.0 );
  vColor = uColors[ int( tint + 0.5 ) ];
  // A line thinner than a pixel is drawn one pixel wide and lighter, as on a plot seen from afar.
  vColor.a *= clamp( 0.16 + wide * 0.84, 0.0, 1.0 );
}`;
const LINE_FRAGMENT = `${HEAD}
in vec4 vColor;
in float vAcross;
in float vHalf;
out vec4 color;
void main() {
  float a = vColor.a * clamp( vHalf + 0.5 - abs( vAcross ), 0.0, 1.0 );
  color = vec4( vColor.rgb * a, a );
}`;
const FILL_VERTEX = `${HEAD}
layout( location = 0 ) in vec2 corner;
layout( location = 1 ) in float tint;
uniform vec4 uSheet;
uniform vec3 uView;
uniform vec2 uScreen;
uniform vec4 uColors[ ${PALETTE} ];
out vec4 vColor;
void main() {
  vec2 p = ( corner * uSheet.z + uSheet.xy ) * uView.z + uView.xy;
  gl_Position = vec4( p / uScreen * vec2( 2.0, -2.0 ) + vec2( -1.0, 1.0 ), 0.0, 1.0 );
  vColor = uColors[ int( tint + 0.5 ) ];
}`;
const FILL_FRAGMENT = `${HEAD}
in vec4 vColor;
out vec4 color;
void main() { color = vec4( vColor.rgb * vColor.a, vColor.a ); }`;

/** Without WebGL the same sheet is drawn as paths: slower, but complete. */
function createPathwork(canvas) {
  const ctx = canvas.getContext('2d');
  let paths = [];
  const css = (colors, i) => `rgb(${colors.slice(i * 4, i * 4 + 3).map((v) => Math.round(v * 255)).join(' ')} / ${colors[i * 4 + 3]})`;
  return {
    set(sheet) {
      const unit = sheet.span / 65535;
      const [x0, y0] = sheet.box;
      const lines = new Map();
      const fills = new Map();
      const of = (map, tint) => map.get(tint) ?? map.set(tint, new Path2D()).get(tint);
      sheet.tint.forEach((tint, i) => {
        const path = of(lines, tint);
        path.moveTo(sheet.lines[i * 4] * unit + x0, sheet.lines[i * 4 + 1] * unit + y0);
        path.lineTo(sheet.lines[i * 4 + 2] * unit + x0, sheet.lines[i * 4 + 3] * unit + y0);
      });
      sheet.fillTint.forEach((tint, i) => {
        const path = of(fills, tint);
        path[i % 3 ? 'lineTo' : 'moveTo'](sheet.fills[i * 2] * unit + x0, sheet.fills[i * 2 + 1] * unit + y0);
      });
      paths = [
        ...[...fills].map(([tint, path]) => ({ path, fill: css(sheet.fillColors, tint) })),
        ...[...lines].map(([tint, path]) => ({ path, stroke: css(sheet.lineColors, tint) })),
      ];
    },
    draw({ x, y, k }) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(k, 0, 0, k, x, y);
      ctx.lineWidth = Math.max(PLOT_WIDTH, 0.6 / k);
      paths.forEach(({ path, fill, stroke }) => {
        if (fill) {
          ctx.fillStyle = fill;
          ctx.fill(path);
        } else {
          ctx.strokeStyle = stroke;
          ctx.stroke(path);
        }
      });
    },
    dispose() {},
  };
}

/** The WebGL half: holds one sheet at a time in the memory of the graphics card. */
function createLinework(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: true, depth: false, stencil: false });
  if (!gl) return createPathwork(canvas);
  let programs;
  let sheet = null;
  let buffers = [];
  let lines;
  let fills;

  const compile = (vertex, fragment) => {
    const program = gl.createProgram();
    [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'sheet shader');
    const at = Object.fromEntries(['uSheet', 'uView', 'uScreen', 'uColors'].map((n) => [n, gl.getUniformLocation(program, n)]));
    return { program, at };
  };
  const start = () => {
    programs = { line: compile(LINE_VERTEX, LINE_FRAGMENT), fill: compile(FILL_VERTEX, FILL_FRAGMENT) };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  const array = (data, [place, size, type, normal], each) => {
    const buffer = gl.createBuffer();
    buffers.push(buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(place);
    gl.vertexAttribPointer(place, size, type, normal, 0, 0);
    gl.vertexAttribDivisor(place, each);
  };
  const upload = () => {
    buffers.forEach((b) => gl.deleteBuffer(b));
    [lines, fills].forEach((v) => v && gl.deleteVertexArray(v));
    buffers = [];
    lines = gl.createVertexArray();
    gl.bindVertexArray(lines);
    array(sheet.lines, [0, 4, gl.UNSIGNED_SHORT, true], 1);
    array(sheet.tint, [1, 1, gl.UNSIGNED_BYTE, false], 1);
    fills = gl.createVertexArray();
    gl.bindVertexArray(fills);
    array(sheet.fills, [0, 2, gl.UNSIGNED_SHORT, true], 0);
    array(sheet.fillTint, [1, 1, gl.UNSIGNED_BYTE, false], 0);
  };
  const use = ({ program, at }, colors, view) => {
    gl.useProgram(program);
    gl.uniform4f(at.uSheet, sheet.box[0], sheet.box[1], sheet.span, PLOT_WIDTH);
    gl.uniform3f(at.uView, view.x, view.y, view.k);
    gl.uniform2f(at.uScreen, canvas.width, canvas.height);
    gl.uniform4fv(at.uColors, colors);
  };
  start();
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    buffers = [];
    [lines, fills] = [null, null];
    start();
    if (sheet) upload();
    canvas.dispatchEvent(new Event('redraw'));
  });
  return {
    set(next) {
      sheet = next;
      upload();
    },
    draw(view) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (!sheet) return;
      if (sheet.fillTint.length) {
        use(programs.fill, sheet.fillColors, view);
        gl.bindVertexArray(fills);
        gl.drawArrays(gl.TRIANGLES, 0, sheet.fillTint.length);
      }
      use(programs.line, sheet.lineColors, view);
      gl.bindVertexArray(lines);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, sheet.tint.length);
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}

/**
 * @param {HTMLElement} host positioned element that the sheet fills
 * @param {object} [options]
 * @param {boolean} [options.wheel] false leaves the wheel, and a swipe over the whole sheet, to the page
 * @param {(state: { zoom: number, metresPerPixel: number }) => void} [options.onView]
 * @param {(direction: number) => void} [options.onSwipe] a swipe to the side while the whole sheet is in view
 */
export function createSheetViewer(host, { wheel = true, onView, onSwipe } = {}) {
  host.classList.add('sh-stage');
  const [under, work, over] = ['sh-under', 'sh-lines', 'sh-text'].map((name) => {
    const canvas = document.createElement('canvas');
    canvas.className = `sh-canvas ${name}`;
    canvas.setAttribute('aria-hidden', 'true');
    host.append(canvas);
    return canvas;
  });
  const linework = createLinework(work);
  const [underCtx, overCtx] = [under.getContext('2d'), over.getContext('2d')];
  const listeners = new AbortController();
  const on = (target, type, run, more) => target.addEventListener(type, run, { signal: listeners.signal, ...more });

  let sheet = null;
  let frame = null; // box of the sheet that the view starts with, in points
  let zones = [];
  let marks = [];
  let scale = 400;
  let token = 0;
  let touched = false;
  let size = { w: 0, h: 0, dpr: 1 };
  let fit = 1;
  const now = { k: 1, x: 0, y: 0 }; // CSS pixels per point and offset
  const goal = { k: 1, x: 0, y: 0 };
  let frameId = 0;
  let lastTime = 0;

  const fontOf = (px) => `500 ${px}px "Plus Jakarta Sans", sans-serif`;
  const widths = new WeakMap(); // texts are measured once, at 100 px
  function widthOf(text) {
    if (!widths.has(text)) {
      overCtx.font = fontOf(100);
      widths.set(text, overCtx.measureText(text[0]).width / 100);
    }
    return widths.get(text);
  }

  /** New glyph sizes are slow to make, so while the zoom runs the last drawing of the texts is stretched. */
  const inked = { k: 0, x: 0, y: 0 };
  function placeTexts(moving) {
    const grown = now.k / inked.k;
    if (moving && grown !== 1 && grown > 0.6 && grown < 1.7) {
      over.style.transform = `translate(${now.x - inked.x * grown}px, ${now.y - inked.y * grown}px) scale(${grown})`;
      return;
    }
    over.style.transform = '';
    Object.assign(inked, now);
    drawTexts();
  }

  function drawTexts() {
    const { w, h, dpr } = size;
    overCtx.setTransform(1, 0, 0, 1, 0, 0);
    overCtx.clearRect(0, 0, over.width, over.height);
    if (!sheet) return;
    overCtx.lineJoin = 'round';
    sheet.texts.forEach((t) => {
      const [text, tx, ty, height, turn, width, color] = t;
      const px = height * now.k;
      if (px < 3.6) return;
      const [x, y] = [tx * now.k + now.x, ty * now.k + now.y];
      const reach = width * now.k + px;
      if (x < -reach || y < -reach || x > w + reach || y > h + reach) return;
      const squeeze = Math.min(1.12, Math.max(0.55, width / (widthOf(t) * height)));
      const [c, s] = [Math.cos(turn) * dpr, Math.sin(turn) * dpr];
      overCtx.setTransform(c * squeeze, s * squeeze, -s, c, x * dpr, y * dpr);
      overCtx.font = fontOf(px);
      overCtx.globalAlpha = Math.min(1, (px - 3.2) / 2.2);
      overCtx.strokeStyle = PAPER;
      overCtx.lineWidth = px * 0.24;
      overCtx.strokeText(text, 0, 0);
      overCtx.fillStyle = sheet.textColors[color];
      overCtx.fillText(text, 0, 0);
    });
    overCtx.globalAlpha = 1;
    drawMarks();
  }

  /** Numbered discs that keep their size on the screen. */
  function drawMarks() {
    overCtx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    const radius = size.w < 560 ? 8.5 : 11;
    overCtx.font = `600 ${radius + 1}px "IBM Plex Mono", monospace`;
    overCtx.textAlign = 'center';
    overCtx.textBaseline = 'middle';
    marks.forEach(({ x, y, text, faint }) => {
      const [px, py] = [x * now.k + now.x, y * now.k + now.y];
      overCtx.globalAlpha = faint ? 0.25 : 1;
      overCtx.beginPath();
      overCtx.arc(px, py, radius, 0, Math.PI * 2);
      overCtx.fillStyle = '#fff';
      overCtx.fill();
      overCtx.lineWidth = 1;
      overCtx.strokeStyle = 'rgba(19, 40, 48, 0.55)';
      overCtx.stroke();
      overCtx.fillStyle = '#132830';
      overCtx.fillText(text, px, py + 0.5);
    });
    overCtx.globalAlpha = 1;
    overCtx.textAlign = 'start';
    overCtx.textBaseline = 'alphabetic';
  }

  function drawZones() {
    const { dpr } = size;
    underCtx.setTransform(1, 0, 0, 1, 0, 0);
    underCtx.clearRect(0, 0, under.width, under.height);
    if (!zones.length) return;
    underCtx.setTransform(now.k * dpr, 0, 0, now.k * dpr, now.x * dpr, now.y * dpr);
    zones.forEach(({ path, fill, opacity = 1 }) => {
      underCtx.globalAlpha = opacity;
      underCtx.fillStyle = fill;
      underCtx.fill(path, 'evenodd');
    });
    underCtx.globalAlpha = 1;
  }

  function draw(moving = false) {
    const { dpr } = size;
    drawZones();
    linework.draw({ x: now.x * dpr, y: now.y * dpr, k: now.k * dpr });
    placeTexts(moving);
  }

  const report = () => onView?.({ zoom: goal.k / fit, metresPerPixel: (METRES_PER_POINT * scale) / goal.k });

  function step(time) {
    const share = prefersReducedMotion() ? 1 : 1 - Math.exp(-Math.min(time - lastTime, 40) / 62);
    lastTime = time;
    ['k', 'x', 'y'].forEach((key) => { now[key] += (goal[key] - now[key]) * share; });
    const left = Math.max(Math.abs(goal.x - now.x), Math.abs(goal.y - now.y), (Math.abs(goal.k - now.k) / goal.k) * size.w);
    if (left < 0.3) Object.assign(now, goal);
    draw(left >= 0.3);
    frameId = left < 0.3 ? 0 : requestAnimationFrame(step);
  }
  let settle = 0;
  function move({ jump = false } = {}) {
    report();
    if (jump) {
      cancelAnimationFrame(frameId);
      frameId = 0;
      Object.assign(now, goal);
      draw(true);
      clearTimeout(settle);
      if (over.style.transform) settle = setTimeout(draw, 120);
    } else if (!frameId) {
      lastTime = performance.now();
      frameId = requestAnimationFrame(step);
    }
  }

  /** Keeps some of the sheet in view, however far it is pushed. */
  function hold() {
    const [x0, y0, x1, y1] = sheet.box;
    const edge = 0.35;
    goal.x = Math.min(size.w * (1 - edge) - x0 * goal.k, Math.max(size.w * edge - x1 * goal.k, goal.x));
    goal.y = Math.min(size.h * (1 - edge) - y0 * goal.k, Math.max(size.h * edge - y1 * goal.k, goal.y));
  }

  function home() {
    const [x0, y0, x1, y1] = frame;
    const style = getComputedStyle(host);
    const [left, right, top, bottom] = ['left', 'right', 'top', 'bottom'].map((s) => parseFloat(style.getPropertyValue(`--sh-${s}`)) || 0);
    const [w, h] = [size.w - left - right, size.h - top - bottom];
    fit = Math.min(w / (x1 - x0), h / (y1 - y0)) * 0.96;
    return { k: fit, x: left + w / 2 - ((x0 + x1) / 2) * fit, y: top + h / 2 - ((y0 + y1) / 2) * fit };
  }

  function reset(options) {
    if (!sheet || !size.w) return;
    touched = false;
    Object.assign(goal, home());
    move(options);
  }

  function zoomAt(factor, px = size.w / 2, py = size.h / 2, options) {
    if (!sheet) return;
    const k = Math.min(MAX_ZOOM * fit, Math.max(MIN_ZOOM * fit, goal.k * factor));
    goal.x = px - ((px - goal.x) * k) / goal.k;
    goal.y = py - ((py - goal.y) * k) / goal.k;
    goal.k = k;
    touched = true;
    hold();
    move(options);
  }

  function panBy(dx, dy, options) {
    if (!sheet) return;
    goal.x += dx;
    goal.y += dy;
    touched = true;
    hold();
    move(options);
  }

  const observer = new ResizeObserver(() => {
    const [w, h, dpr] = [host.clientWidth, host.clientHeight, Math.min(window.devicePixelRatio, 2)];
    if (!w || !h) return;
    size = { w, h, dpr };
    [under, work, over].forEach((canvas) => {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    });
    if (!sheet) return;
    if (touched) draw();
    else reset({ jump: true });
  });
  observer.observe(host);
  on(work, 'redraw', () => draw());

  // --- Pointers: one drags, two pinch. Coordinates are those of the host.
  const pointers = new Map();
  let gesture = null;
  const local = (e) => {
    const box = host.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  const spread = () => {
    const [[ax, ay], [bx, by]] = [...pointers.values()];
    return { x: (ax + bx) / 2, y: (ay + by) / 2, d: Math.hypot(ax - bx, ay - by) || 1 };
  };
  const zoomed = () => goal.k > fit * 1.05;
  on(host, 'pointerdown', (e) => {
    if (e.button || !sheet || e.target.closest('button, a')) return;
    pointers.set(e.pointerId, local(e));
    gesture = pointers.size === 2 ? { pinch: spread() } : { at: local(e), from: local(e), moved: false };
  });
  on(window, 'pointermove', (e) => {
    if (!pointers.has(e.pointerId) || !gesture) return;
    const at = local(e);
    pointers.set(e.pointerId, at);
    if (gesture.pinch && pointers.size === 2) {
      const next = spread();
      goal.x += next.x - gesture.pinch.x;
      goal.y += next.y - gesture.pinch.y;
      zoomAt(next.d / gesture.pinch.d, next.x, next.y, { jump: true });
      gesture.pinch = next;
      return;
    }
    if (!gesture.at) return;
    if (!gesture.moved && Math.hypot(at[0] - gesture.from[0], at[1] - gesture.from[1]) < DRAG_THRESHOLD) return;
    if (!gesture.moved) {
      gesture.moved = true;
      gesture.pan = wheel || zoomed();
      if (gesture.pan) host.classList.add('is-dragging');
    }
    if (gesture.pan) {
      panBy(at[0] - gesture.at[0], at[1] - gesture.at[1], { jump: true });
      gesture.at = at;
    }
  });
  const release = (e) => {
    if (!pointers.delete(e.pointerId)) return;
    // A cancelled pointer is the page taking over to scroll; its coordinates mean nothing.
    if (e.type === 'pointerup' && gesture?.from && !gesture.pan && gesture.moved) {
      const [x, y] = local(e);
      const [across, down] = [x - gesture.from[0], y - gesture.from[1]];
      if (Math.abs(across) > 44 && Math.abs(across) > Math.abs(down) * 1.5) onSwipe?.(across < 0 ? 1 : -1);
    }
    host.classList.remove('is-dragging');
    const [rest] = pointers.values();
    gesture = rest ? { at: rest, from: rest, moved: true, pan: true } : null;
  };
  on(window, 'pointerup', release);
  on(window, 'pointercancel', release);
  on(host, 'dblclick', (e) => {
    if (!e.target.closest('button, a')) zoomAt(e.shiftKey ? 1 / 2.2 : 2.2, ...local(e));
  });
  on(host, 'wheel', (e) => {
    if (!wheel && !e.ctrlKey) return;
    e.preventDefault();
    const notch = e.deltaMode ? e.deltaY * 33 : e.deltaY;
    zoomAt(Math.exp(-Math.max(-240, Math.min(240, notch)) * (e.ctrlKey ? 0.01 : 0.0018)), ...local(e));
  }, { passive: false });
  if (!wheel) host.classList.add('is-slide');

  return {
    /**
     * @param {{ file: string, frame?: number[], scale: number }} entry
     * @param {{ zones?: { path: Path2D, fill: string, opacity?: number }[], marks?: object[], keepView?: boolean }} [options]
     */
    async show(entry, { zones: nextZones = [], marks: nextMarks = [], keepView = false } = {}) {
      token += 1;
      const mine = token;
      let loaded;
      try {
        loaded = await loadSheet(entry.file);
      } catch (err) {
        if (mine === token) throw err;
        return false;
      }
      if (mine !== token) return false;
      const stay = keepView && sheet && touched;
      if (!prefersReducedMotion()) host.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      sheet = loaded;
      [zones, marks] = [nextZones, nextMarks];
      scale = entry.scale;
      frame = entry.frame ?? sheet.box;
      linework.set(sheet);
      if (stay) {
        home();
        move({ jump: true });
      } else reset({ jump: true });
      return true;
    },
    /** Changes the colours and discs under the same sheet. */
    paint(nextZones, nextMarks = marks) {
      [zones, marks] = [nextZones, nextMarks];
      if (sheet) draw();
    },
    /** Index of the zone under a point of the window, or -1. */
    pick(clientX, clientY) {
      const box = host.getBoundingClientRect();
      const at = [(clientX - box.left - now.x) / now.k, (clientY - box.top - now.y) / now.k];
      underCtx.setTransform(1, 0, 0, 1, 0, 0);
      return zones.findLastIndex(({ path }) => underCtx.isPointInPath(path, ...at, 'evenodd'));
    },
    zoomBy: (factor) => zoomAt(factor),
    panBy,
    reset,
    dispose() {
      token += 1;
      clearTimeout(settle);
      cancelAnimationFrame(frameId);
      listeners.abort();
      observer.disconnect();
      linework.dispose();
    },
  };
}
