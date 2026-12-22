/**
 * Draws the scene into buffers and puts the picture together on the canvas.
 *
 * Shading the whole scene costs several frames on integrated graphics, while the view stands still
 * most of the time. So the shaded picture is kept, and hovering a floor only tints it. While the
 * camera moves, the scene is drawn into a second, smaller buffer.
 * Both buffers are allocated once, because reallocating them stalls the first frame of every move.
 */

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { fineShadow } from './shadows.js';

// Tried from the top at start-up; the first one that fits the frame budget is used in motion.
const MOTION_LEVELS = [
  { scale: 1, samples: 4 },
  { scale: 1, samples: 2 },
  { scale: 0.85, samples: 2 },
  { scale: 0.72, samples: 2 },
  { scale: 0.6, samples: 2 },
  { scale: 0.5, samples: 2 },
  { scale: 0.42, samples: 2 },
];
const BLEND_SECONDS = 0.26;
// The picture at rest gets more pixels than the screen where one drawing stays under this many ms.
const FAST_STILL = 7;
const MAX_PIXEL_RATIO = 2;
// Parts of a pixel the picture at rest is shifted by each time it is drawn again and averaged.
const SHIFTS = [[0.5, 0.25], [0.25, -0.4], [-0.3, 0.4]];

const fullScreen = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;

const viewZ = /* glsl */ `
uniform vec2 uRange;
float viewDistance( float depth ) {
  return uRange.x * uRange.y / ( uRange.y - depth * ( uRange.y - uRange.x ) );
}`;

const quadMaterial = (uniforms, fragmentShader) =>
  new THREE.ShaderMaterial({ uniforms, vertexShader: fullScreen, fragmentShader, depthTest: false, depthWrite: false });

/** Half-resolution contact shading from the depth buffer alone. */
const occlusionShader = /* glsl */ `
uniform sampler2D uDepth;
uniform vec2 uTexel;
uniform vec2 uTan;
uniform vec2 uShift;
varying vec2 vUv;
${viewZ}
uniform int uTaps;
vec3 at( vec2 uv ) {
  float d = viewDistance( textureLod( uDepth, uv, 0.0 ).r );
  return vec3( ( ( uv * 2.0 - 1.0 ) * uTan + uShift ) * d, d );
}
void main() {
  vec3 p = at( vUv );
  if ( p.z > 900.0 ) { gl_FragColor = vec4( 1.0 ); return; }
  // The smaller step on each side keeps normals clean along silhouettes.
  vec3 r = at( vUv + vec2( uTexel.x, 0.0 ) ) - p;
  vec3 l = p - at( vUv - vec2( uTexel.x, 0.0 ) );
  vec3 u = at( vUv + vec2( 0.0, uTexel.y ) ) - p;
  vec3 d = p - at( vUv - vec2( 0.0, uTexel.y ) );
  vec3 dx = abs( r.z ) < abs( l.z ) ? r : l;
  vec3 dy = abs( u.z ) < abs( d.z ) ? u : d;
  vec3 n = normalize( cross( dy, dx ) );
  if ( n.z > 0.0 ) n = -n;

  float radius = 3.2;
  vec2 reach = radius / ( p.z * uTan ) * 0.5;
  float turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
  float sum = 0.0;
  for ( int i = 0; i < uTaps; i ++ ) {
    float f = ( float( i ) + 0.5 ) / float( uTaps );
    float a = turn + float( i ) * 2.3999632;
    vec3 v = at( vUv + vec2( cos( a ), sin( a ) ) * reach * f ) - p;
    float len = length( v );
    sum += max( 0.0, dot( v, n ) / ( len + 0.001 ) - 0.12 ) * smoothstep( radius * 1.6, radius * 0.4, len );
  }
  float ao = clamp( 1.0 - 2.25 * sum / float( uTaps ), 0.0, 1.0 );
  gl_FragColor = vec4( vec3( mix( ao, 1.0, smoothstep( 320.0, 700.0, p.z ) ) ), 1.0 );
}`;

const blurShader = /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uStep;
varying vec2 vUv;
void main() {
  vec4 c = texture2D( uMap, vUv ) * 0.227;
  c += ( texture2D( uMap, vUv + uStep * 1.385 ) + texture2D( uMap, vUv - uStep * 1.385 ) ) * 0.316;
  c += ( texture2D( uMap, vUv + uStep * 3.231 ) + texture2D( uMap, vUv - uStep * 3.231 ) ) * 0.0705;
  gl_FragColor = c;
}`;

/** Keeps only what is brighter than white: lamps, lit rooms and the sun side of the sky. */
const brightShader = /* glsl */ `
uniform sampler2D uMap;
uniform vec2 uTexel;
varying vec2 vUv;
vec3 tap( vec2 o ) { return min( texture2D( uMap, vUv + o * uTexel ).rgb, vec3( 6.0 ) ); }
void main() {
  vec3 c = ( tap( vec2( -1.0 ) ) + tap( vec2( 1.0, -1.0 ) ) + tap( vec2( -1.0, 1.0 ) ) + tap( vec2( 1.0 ) ) ) * 0.25;
  float peak = max( c.r, max( c.g, c.b ) );
  gl_FragColor = vec4( c * smoothstep( 0.85, 1.6, peak ), 1.0 );
}`;

const averageShader = /* glsl */ `
uniform sampler2D uMap;
uniform float uShare;
varying vec2 vUv;
void main() { gl_FragColor = vec4( texture2D( uMap, vUv ).rgb, uShare < 1.0 ? uShare : texture2D( uMap, vUv ).a ); }`;

const finalShader = /* glsl */ `
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform sampler2D uShade;
uniform sampler2D uGlowNear;
uniform sampler2D uGlowFar;
uniform sampler2D uFloors;
uniform sampler2D uLive;
uniform vec3 uStates[ STATES ];
uniform vec2 uPixel;
uniform float uBlend;
uniform float uMasked;
uniform float uSharp;
varying vec2 vUv;
// The solid picture keeps the number of the floor in its alpha channel; 0 is anything else.
float floorAt( vec2 o ) { return texture2D( uFloors, vUv + o * uPixel ).a * float( STATES ); }
vec3 stateOf( float code ) { return uStates[ int( clamp( code + 0.5, 0.0, float( STATES ) - 0.5 ) ) ]; }
bool same( float a, float b ) { return abs( a - b ) < 0.03; }
/**
 * A smoothed edge pixel holds a mix of two numbers, which may happen to be the number of a third
 * floor. Such pixels lie in thin runs, so a highlight only counts where the number also repeats
 * across the run.
 */
vec3 stateAt( float code, vec2 at ) {
  vec3 s = stateOf( code );
  if ( s.y > 0.0 ) {
    bool wide = same( code, floorAt( at + vec2( 1.0, 0.0 ) ) ) || same( code, floorAt( at - vec2( 1.0, 0.0 ) ) );
    bool tall = same( code, floorAt( at + vec2( 0.0, 1.0 ) ) ) || same( code, floorAt( at - vec2( 0.0, 1.0 ) ) );
    // Half dimmed, like the edge between the building and the sky that it is.
    if ( ! wide || ! tall ) s = vec3( s.y * 0.43, 0.0, 0.0 );
  }
  return s;
}
/** State of the surface on one side, looking past a mixed pixel. */
vec3 beside( float here, vec2 o, inout bool inside ) {
  float near = floorAt( o );
  float far = floorAt( o * 2.0 );
  bool joined = same( near, here );
  inside = inside || joined;
  bool pure = joined || same( near, far );
  return stateAt( pure ? near : far, pure ? o : o * 2.0 );
}
void main() {
  vec3 c = texture2D( uTo, vUv ).rgb;
  if ( uSharp > 0.0 ) {
    // Brings back the edge contrast that smoothing takes away, less where contrast is high already.
    vec3 n = texture2D( uTo, vUv + vec2( 0.0, uPixel.y ) ).rgb;
    vec3 s = texture2D( uTo, vUv - vec2( 0.0, uPixel.y ) ).rgb;
    vec3 e = texture2D( uTo, vUv + vec2( uPixel.x, 0.0 ) ).rgb;
    vec3 w = texture2D( uTo, vUv - vec2( uPixel.x, 0.0 ) ).rgb;
    vec3 low = min( c, min( min( n, s ), min( e, w ) ) );
    vec3 high = max( c, max( max( n, s ), max( e, w ) ) );
    vec3 room = 1.0 - ( high - low ) / ( high + low + 0.02 );
    c = clamp( c + ( c * 4.0 - n - s - e - w ) * uSharp * room, low * 0.92, high * 1.06 );
  }
  c *= mix( 0.26, 1.0, texture2D( uShade, vUv ).r );
  if ( uBlend < 1.0 ) c = mix( texture2D( uFrom, vUv ).rgb, c, uBlend );
  vec4 live = texture2D( uLive, vUv );
  c = c * ( 1.0 - live.a ) + live.rgb;
  c += texture2D( uGlowNear, vUv ).rgb * 0.16 + texture2D( uGlowFar, vUv ).rgb * 0.2;

  if ( uMasked > 0.0 ) {
    float here = floorAt( vec2( 0.0 ) );
    bool inside = false;
    vec3 r = beside( here, vec2( 1.0, 0.0 ), inside );
    vec3 l = beside( here, vec2( -1.0, 0.0 ), inside );
    vec3 u = beside( here, vec2( 0.0, 1.0 ), inside );
    vec3 d = beside( here, vec2( 0.0, -1.0 ), inside );
    vec3 around = ( r + l + u + d ) * 0.25;
    vec3 m = inside ? stateAt( here, vec2( 0.0 ) ) : around;
    // Only where lit and unlit pixels meet, however far the light has faded in.
    float peak = max( max( r.y, l.y ), max( u.y, d.y ) );
    float line = peak > 0.0 ? 4.0 * around.y * ( peak - around.y ) / peak : 0.0;

    float lum = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
    c = mix( c, vec3( 0.012, 0.018, 0.028 ) + min( lum, 0.6 ) * vec3( 0.14, 0.18, 0.23 ), m.x );
    c = mix( c, c * vec3( 1.25, 1.06, 0.76 ) + vec3( 0.26, 0.16, 0.055 ), m.y * 0.85 );
    c = mix( c, vec3( 1.7, 1.42, 0.98 ), line * 0.8 );
  }

  // Cool shadows against warm light, then a slight falloff towards the corners.
  float light = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c *= mix( vec3( 0.95, 1.0, 1.08 ), vec3( 1.03, 1.0, 0.96 ), smoothstep( 0.01, 0.30, light ) );
  vec2 q = vUv - 0.5;
  c *= 1.0 - dot( q, q ) * 0.34;

  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // One step of noise hides banding in the evening sky.
  gl_FragColor.rgb += ( fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5 ) / 255.0;
}`;

function sceneTarget(samples) {
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples });
  target.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  return target;
}

const liveTarget = (samples) =>
  new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, stencilBuffer: true, resolveDepthBuffer: false, resolveStencilBuffer: false });

const plainTarget = (type = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false });

export class Compositor {
  /**
   * @param {THREE.WebGLRenderer} renderer
   * @param {THREE.Scene} scene
   * @param {THREE.PerspectiveCamera} camera
   * @param {number} states how many floor numbers the materials can write, plus one for none
   */
  constructor(renderer, scene, camera, states) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    /** Per floor: x dims, y highlights. Index 0 stays empty. */
    this.states = Array.from({ length: states }, () => new THREE.Vector3());
    this.highlighting = false;
    this.level = MOTION_LEVELS.length - 1;
    this.blend = 1;
    this.stillScale = 1;

    this.still = sceneTarget(4);
    this.fine = plainTarget(); // average of the stills drawn so far
    this.shifts = 0;
    this.motion = sceneTarget(2);
    this.source = this.still;
    // Whatever moves by itself, with its own edges smoothed; see livingSite.js.
    this.live = { still: liveTarget(4), motion: liveTarget(2) };
    this.shade = plainTarget(THREE.UnsignedByteType);
    this.shadeSwap = plainTarget(THREE.UnsignedByteType);
    this.near = plainTarget();
    this.nearSwap = plainTarget();
    this.far = plainTarget();
    this.farSwap = plainTarget();

    const range = new THREE.Vector2(camera.near, camera.far);
    this.occlusion = quadMaterial(
      { uTaps: { value: 12 }, uDepth: { value: null }, uTexel: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uRange: { value: range } },
      occlusionShader
    );
    this.blur = quadMaterial({ uMap: { value: null }, uStep: { value: new THREE.Vector2() } }, blurShader);
    this.bright = quadMaterial({ uMap: { value: null }, uTexel: { value: new THREE.Vector2() } }, brightShader);
    this.average = quadMaterial({ uMap: { value: this.still.texture }, uShare: { value: 1 } }, averageShader);
    // Colours mix, while the floor number in the alpha channel stays that of the first still.
    Object.assign(this.average, {
      blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.final = quadMaterial(
      {
        uFrom: { value: this.motion.texture }, uTo: { value: null }, uShade: { value: this.shade.texture },
        uGlowNear: { value: this.near.texture }, uGlowFar: { value: this.far.texture },
        uFloors: { value: null }, uLive: { value: null }, uStates: { value: this.states }, uPixel: { value: new THREE.Vector2() }, uBlend: { value: 1 }, uMasked: { value: 0 }, uSharp: { value: 0 },
      },
      finalShader
    );
    this.final.defines.STATES = states;
    this.quad = new FullScreenQuad();
  }

  /** Size in device pixels. */
  setSize(w, h) {
    this.w = w;
    this.h = h;
    [this.still, this.fine].forEach((t) => t.setSize(Math.round(w * this.stillScale), Math.round(h * this.stillScale)));
    this.live.still.setSize(w, h);
    [this.shade, this.shadeSwap].forEach((t) => t.setSize(w >> 1, h >> 1));
    [this.near, this.nearSwap].forEach((t) => t.setSize(w >> 2, h >> 2));
    [this.far, this.farSwap].forEach((t) => t.setSize(w >> 4, h >> 4));
    this._setLevel(this.level);
  }

  _setLevel(level) {
    this.level = level;
    const { scale, samples } = MOTION_LEVELS[level];
    if (this.motion.samples !== samples) {
      this.motion.samples = samples;
      this.motion.dispose();
    }
    [this.motion, this.live.motion].forEach((t) => t.setSize(Math.round(this.w * scale), Math.round(this.h * scale)));
  }

  /**
   * Draws every buffer a few times behind the loading screen: shaders get compiled there, and the
   * sharpest motion level that fits `budget` milliseconds is picked before anything is on show.
   * `finish` puts a drawn picture on the canvas.
   */
  calibrate(budget, finish) {
    const gl = this.renderer.getContext();
    const pixel = new Uint8Array(4);
    const timed = (draw) => {
      const start = performance.now();
      draw();
      finish();
      this.renderer.setRenderTarget(null);
      // Reading one pixel back waits until the GPU is really done.
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      return performance.now() - start;
    };
    timed(() => this.drawStill());
    const still = Math.min(...[0, 1].map(() => timed(() => this.drawStill())));
    const spare = MAX_PIXEL_RATIO / this.renderer.getPixelRatio();
    if (still < FAST_STILL && spare > 1) {
      this.stillScale = Math.min(spare, still < FAST_STILL / 2 ? 2 : 1.5);
      this.setSize(this.w, this.h);
    }
    for (let level = 0; level < MOTION_LEVELS.length; level += 1) {
      this._setLevel(level);
      timed(() => this.drawMotion());
      const best = Math.min(...[0, 1, 2].map(() => timed(() => this.drawMotion())));
      if (best <= budget) break;
      // A level that is far too slow rules out its neighbour as well.
      if (best > budget * 2.2) level += 1;
    }
    this.drawStill();
    this.blend = 1;
  }

  /** One step softer in motion, for a machine that slows down while in use. */
  stepDown() {
    if (this.level < MOTION_LEVELS.length - 1) this._setLevel(this.level + 1);
  }

  _pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
  }

  _blur(map, swap, dx, dy, spread = 1) {
    const { uMap, uStep } = this.blur.uniforms;
    uMap.value = map.texture;
    uStep.value.set((dx * spread) / map.width, (dy * spread) / map.height);
    this._pass(this.blur, swap);
  }

  _draw(target) {
    const { renderer, camera } = this;
    fineShadow.value = target === this.still ? 1 : 0;
    renderer.setRenderTarget(target);
    renderer.render(this.scene, camera);

    const o = this.occlusion.uniforms;
    o.uTaps.value = target === this.still ? 16 : 7;
    o.uDepth.value = target.depthTexture;
    o.uTexel.value.set(1 / target.width, 1 / target.height);
    // The picture is shifted off centre, so the frustum is read from the projection itself.
    const p = camera.projectionMatrix.elements;
    o.uTan.value.set(1 / p[0], 1 / p[5]);
    o.uShift.value.set(p[8] / p[0], p[9] / p[5]);
    this._pass(this.occlusion, this.shade);
    this._blur(this.shade, this.shadeSwap, 1, 0);
    this._blur(this.shadeSwap, this.shade, 0, 1);

    const b = this.bright.uniforms;
    b.uMap.value = target.texture;
    b.uTexel.value.set(1 / target.width, 1 / target.height);
    this._pass(this.bright, this.near);
    this._blur(this.near, this.nearSwap, 1, 0);
    this._blur(this.nearSwap, this.near, 0, 1);
    this._blur(this.near, this.farSwap, 1, 0, 2);
    this._blur(this.farSwap, this.far, 0, 1);
    this._blur(this.far, this.farSwap, 1, 0, 1.6);
    this._blur(this.farSwap, this.far, 0, 1, 1.6);
    this.source = target;
  }

  drawMotion() {
    this._draw(this.motion);
    this.blend = 1;
  }

  /** Full quality for a view at rest, faded in over the last moving picture. */
  drawStill({ fade = false } = {}) {
    this._draw(this.still);
    this._average(1);
    this.shifts = 0;
    this.blend = fade ? 0 : 1;
  }

  /** Whether the picture at rest can still get smoother. */
  get unrefined() {
    return this.source === this.still && this.shifts < SHIFTS.length;
  }

  /** Draws the still once more, shifted by part of a pixel, which smooths fins and railings. */
  refine() {
    const p = this.camera.projectionMatrix.elements;
    const [x, y] = SHIFTS[this.shifts];
    const [px, py] = [p[8], p[9]];
    p[8] += (2 * x) / this.still.width;
    p[9] += (2 * y) / this.still.height;
    fineShadow.value = 1;
    this.renderer.setRenderTarget(this.still);
    this.renderer.render(this.scene, this.camera);
    p[8] = px;
    p[9] = py;
    this.shifts += 1;
    this._average(1 / (this.shifts + 1));
  }

  _average(share) {
    this.average.uniforms.uShare.value = share;
    this.average.transparent = share < 1;
    this.average.blending = share < 1 ? THREE.CustomBlending : THREE.NoBlending;
    // The average builds on what is there already.
    this.renderer.autoClear = share === 1;
    this._pass(this.average, this.fine);
    this.renderer.autoClear = true;
  }

  /** Where to draw whatever moves by itself, to match the picture it goes over. */
  get liveTarget() {
    return this.source === this.still ? this.live.still : this.live.motion;
  }

  get blending() {
    return this.blend < 1;
  }

  compose(dt) {
    this.blend = Math.min(1, this.blend + dt / BLEND_SECONDS);
    const { source } = this;
    const u = this.final.uniforms;
    u.uTo.value = source === this.still ? this.fine.texture : source.texture;
    u.uFloors.value = u.uTo.value;
    u.uLive.value = this.liveTarget.texture;
    u.uPixel.value.set(1 / Math.min(source.width, this.w), 1 / Math.min(source.height, this.h));
    u.uSharp.value = source === this.still ? 0.26 : 0;
    u.uBlend.value = this.blend * this.blend * (3 - 2 * this.blend);
    u.uMasked.value = this.highlighting ? 1 : 0;
    this._pass(this.final, null);
  }
}
