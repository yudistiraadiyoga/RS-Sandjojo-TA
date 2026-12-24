/**
 * Draws the scene into buffers and puts the picture together on the canvas.
 *
 * Shading the whole scene takes most of a frame on integrated graphics, while the view stands still
 * most of the time. So the shaded picture is kept, and hovering a floor only tints it.
 * A moving picture has every pixel of the screen as well: each surface takes along what the frames
 * before have gathered on it, which smooths edges at far less cost than multisampling.
 * All buffers are allocated once, because reallocating them stalls the first frame of every move.
 */

import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { recall, remember } from '../utils/device.js';
import { fineShadow, shadowTurn } from './shadows.js';

// Share of the screen's pixels, per side, that a slow GPU may leave out of each moving frame. The
// frames are shifted against each other and add up to a picture in the full size of the screen.
const LEAST_SAMPLES = 0.72;
const BLEND_SECONDS = 0.26;
export const CHANGE_SECONDS = 0.44;
// The picture at rest gets more pixels than the screen where one drawing stays under this many ms.
const FAST_STILL = 7;
const MAX_PIXEL_RATIO = 2;
// Parts of a pixel the picture at rest is shifted by each time it is drawn again and averaged.
const SHIFTS = [[0.5, 0.25], [0.25, -0.4], [-0.3, 0.4]];
// The same for moving frames, one after the other: a Halton sequence around the pixel centre.
const halton = (i, base) => (i ? ((i % base) + halton(Math.floor(i / base), base)) / base : 0);
const JITTER = Array.from({ length: 16 }, (_, i) => [halton(i + 1, 2) - 0.5, halton(i + 1, 3) - 0.5]);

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
uniform float uTurn;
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
  float turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) + uTurn ) * 6.2831853;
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

/** Adds a moving frame to the ones before it, each surface taken from where it was last time. */
const carryShader = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uDepth;
uniform sampler2D uHistory;
uniform sampler2D uShade;
uniform mat4 uBack;
uniform vec2 uTexel;
uniform vec2 uHistoryTexel;
uniform vec2 uShift;
uniform bool uFresh;
varying vec2 vUv;
// Bright spots are weighed down, or a single lamp pixel would flicker.
vec3 press( vec3 c ) { return c / ( 1.0 + max( c.r, max( c.g, c.b ) ) ); }
vec3 release( vec3 c ) { return c / max( 1.0 - max( c.r, max( c.g, c.b ) ), 0.002 ); }
/** Bicubic, because plain filtering would blur the picture a little more in every frame. */
vec3 past( vec2 uv ) {
  vec2 at = uv / uHistoryTexel;
  vec2 mid = floor( at - 0.5 ) + 0.5;
  vec2 f = at - mid;
  vec2 w0 = f * ( -0.5 + f * ( 1.0 - 0.5 * f ) );
  vec2 w1 = 1.0 + f * f * ( -2.5 + 1.5 * f );
  vec2 w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) );
  vec2 w3 = f * f * ( -0.5 + 0.5 * f );
  vec2 w12 = w1 + w2;
  vec2 t0 = ( mid - 1.0 ) * uHistoryTexel;
  vec2 t12 = ( mid + w2 / w12 ) * uHistoryTexel;
  vec2 t3 = ( mid + 2.0 ) * uHistoryTexel;
  vec4 sum = vec4( texture2D( uHistory, t12 ).rgb, 1.0 ) * w12.x * w12.y;
  sum += vec4( texture2D( uHistory, vec2( t0.x, t12.y ) ).rgb, 1.0 ) * w0.x * w12.y;
  sum += vec4( texture2D( uHistory, vec2( t3.x, t12.y ) ).rgb, 1.0 ) * w3.x * w12.y;
  sum += vec4( texture2D( uHistory, vec2( t12.x, t0.y ) ).rgb, 1.0 ) * w12.x * w0.y;
  sum += vec4( texture2D( uHistory, vec2( t12.x, t3.y ) ).rgb, 1.0 ) * w12.x * w3.y;
  return max( sum.rgb / sum.a, 0.0 );
}
void main() {
  // The drawn sample nearest to this pixel, and how far from its centre that one lies.
  vec2 at = vUv / uTexel;
  vec2 cell = floor( at - uShift ) + 0.5;
  vec2 off = cell + uShift - at;
  vec2 uv = cell * uTexel;
  vec4 here = texture2D( uMap, uFresh ? vUv : uv );
  // The contact shade is rough in each frame and smoothed along with the edges.
  float shade = mix( 0.26, 1.0, texture2D( uShade, vUv ).r );
  here.rgb *= shade;
  gl_FragColor = here;
  if ( uFresh ) return;
  vec2 dx = vec2( uTexel.x, 0.0 );
  vec2 dy = vec2( 0.0, uTexel.y );
  // An edge moves with the surface in front of it.
  float depth = min( texture2D( uDepth, uv ).r, min(
    min( texture2D( uDepth, uv + dx + dy ).r, texture2D( uDepth, uv - dx - dy ).r ),
    min( texture2D( uDepth, uv + dx - dy ).r, texture2D( uDepth, uv - dx + dy ).r )
  ) );
  vec4 was = uBack * vec4( vec3( vUv, depth ) * 2.0 - 1.0, 1.0 );
  vec2 from = was.xy / was.w * 0.5 + 0.5;
  if ( from.x < 0.0 || from.y < 0.0 || from.x > 1.0 || from.y > 1.0 ) return;
  vec3 c = press( here.rgb );
  vec3 n = press( texture2D( uMap, uv + dy ).rgb * shade );
  vec3 s = press( texture2D( uMap, uv - dy ).rgb * shade );
  vec3 e = press( texture2D( uMap, uv + dx ).rgb * shade );
  vec3 w = press( texture2D( uMap, uv - dx ).rgb * shade );
  vec3 mean = ( c + n + s + e + w ) * 0.2;
  vec3 spread = sqrt( max( ( c * c + n * n + s * s + e * e + w * w ) * 0.2 - mean * mean, 0.0 ) ) * 1.5 + 0.004;
  // Whatever just came into view has no past; its history falls outside of what is around it now.
  vec3 old = clamp( press( past( from ) ), mean - spread, mean + spread );
  gl_FragColor.rgb = release( mix( c, old, mix( 0.97, 0.86, exp( -3.0 * dot( off, off ) ) ) ) );
}`;

const pictureShader = /* glsl */ `
uniform sampler2D uHeld;
uniform sampler2D uTo;
uniform sampler2D uShade;
uniform sampler2D uGlowNear;
uniform sampler2D uGlowFar;
uniform vec2 uPixel;
uniform float uBlend;
uniform float uSharp;
uniform float uContact;
varying vec2 vUv;
/** The shaded scene with its contact shade and glow, faded in over the picture held before it. */
vec3 picture() {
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
  if ( uContact > 0.0 ) c *= mix( 0.26, 1.0, texture2D( uShade, vUv ).r );
  c += texture2D( uGlowNear, vUv ).rgb * 0.16 + texture2D( uGlowFar, vUv ).rgb * 0.2;
  return uBlend < 1.0 ? mix( texture2D( uHeld, vUv ).rgb, c, uBlend ) : c;
}`;

const holdShader = /* glsl */ `${pictureShader}
void main() { gl_FragColor = vec4( picture(), 1.0 ); }`;

const finalShader = /* glsl */ `${pictureShader}
uniform sampler2D uFloors;
uniform sampler2D uLive;
uniform vec3 uStates[ STATES ];
uniform float uMasked;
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
  vec3 c = picture();
  vec4 live = texture2D( uLive, vUv );
  c = c * ( 1.0 - live.a ) + live.rgb;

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
   * @param {THREE.Texture[]} textures those of the large surfaces, which are seen at flat angles
   */
  constructor(renderer, scene, camera, states, textures) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    /** Per floor: x dims, y highlights. Index 0 stays empty. */
    this.states = Array.from({ length: states }, () => new THREE.Vector3());
    this.highlighting = false;
    this.motionScale = 1;
    this.textures = textures;
    this.texturesSharp = true;
    this.blend = 1;
    this.blendSeconds = BLEND_SECONDS;
    this.stillScale = 1;

    this.still = sceneTarget(4);
    this.fine = plainTarget(); // average of the stills drawn so far
    this.shifts = 0;
    this.motion = sceneTarget(0);
    // The moving picture with its past; one is read while the other is written.
    this.smooth = [plainTarget(), plainTarget()];
    this.history = null; // the picture of the last frame, or none after the scene itself changed
    this.lastView = new THREE.Matrix4();
    this.frame = 0;
    // What was on the canvas when the scene changed or came to rest, to fade away from.
    this.held = [plainTarget(), plainTarget()];
    this.source = this.still;
    // Whatever moves by itself, with its own edges smoothed; see livingSite.js.
    this.live = { still: liveTarget(4), motion: liveTarget(0) };
    this.shade = plainTarget(THREE.UnsignedByteType);
    this.shadeSwap = plainTarget(THREE.UnsignedByteType);
    this.near = plainTarget();
    this.nearSwap = plainTarget();
    this.far = plainTarget();
    this.farSwap = plainTarget();

    const range = new THREE.Vector2(camera.near, camera.far);
    this.occlusion = quadMaterial(
      { uTaps: { value: 12 }, uTurn: { value: 0 }, uDepth: { value: null }, uTexel: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uShift: { value: new THREE.Vector2() }, uRange: { value: range } },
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
    this.carry = quadMaterial(
      {
        uMap: { value: this.motion.texture }, uDepth: { value: this.motion.depthTexture }, uHistory: { value: null }, uShade: { value: this.shade.texture }, uFresh: { value: true }, uShift: { value: new THREE.Vector2() },
        uBack: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2() }, uHistoryTexel: { value: new THREE.Vector2() },
      },
      carryShader
    );
    const picture = {
      uHeld: { value: this.held[0].texture }, uTo: { value: null }, uShade: { value: this.shade.texture },
      uGlowNear: { value: this.near.texture }, uGlowFar: { value: this.far.texture },
      uPixel: { value: new THREE.Vector2() }, uBlend: { value: 1 }, uSharp: { value: 0 }, uContact: { value: 1 },
    };
    this.picture = picture;
    this.keep = quadMaterial(picture, holdShader);
    this.final = quadMaterial(
      {
        ...picture,
        uFloors: { value: null }, uLive: { value: null }, uStates: { value: this.states }, uMasked: { value: 0 },
      },
      finalShader
    );
    this.final.defines.STATES = states;
    this.quad = new FullScreenQuad();
  }

  /** Asks for the shaders of all passes at once, long before the first of them is drawn. */
  compile() {
    const { renderer } = this;
    const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const shape = new THREE.PlaneGeometry(2, 2);
    const ask = (materials, target) => {
      renderer.setRenderTarget(target);
      materials.forEach((m) => renderer.compile(new THREE.Mesh(shape, m), flat));
    };
    ask([this.occlusion, this.blur, this.bright, this.average, this.carry, this.keep], this.fine);
    ask([this.final], null);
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
    [...this.held, ...this.smooth, this.live.motion].forEach((t) => t.setSize(w, h));
    this._sizeMotion();
  }

  _sizeMotion() {
    this.motion.setSize(...[this.w, this.h].map((n) => Math.round(n * this.motionScale)));
    this.history = null;
  }

  /**
   * Draws every buffer a few times behind the loading screen, where shaders get compiled. A GPU
   * that needs more than `budget` milliseconds for a moving frame gets fewer samples to draw.
   * `finish` puts a drawn picture on the canvas.
   */
  calibrate(budget, finish) {
    const gl = this.renderer.getContext();
    // The same screen on the same GPU gives the same answer, so a later visit skips the timing.
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const key = [gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER), this.w, this.h, this.renderer.getPixelRatio(), budget].join('|');
    const known = recall(key);
    if (known) {
      [this.stillScale, this.motionScale] = known;
      this.setSize(this.w, this.h);
      this._sizeMotion();
      this.drawStill();
      this.blend = 1;
      return;
    }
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
    const still = timed(() => this.drawStill());
    const spare = MAX_PIXEL_RATIO / this.renderer.getPixelRatio();
    if (still < FAST_STILL && spare > 1) {
      this.stillScale = Math.min(spare, still < FAST_STILL / 2 ? 2 : 1.5);
      this.setSize(this.w, this.h);
    }
    this.hold();
    timed(() => this.drawMotion());
    const measure = () => Math.min(...[0, 1, 2].map(() => timed(() => this.drawMotion())));
    const moving = measure();
    if (moving > budget) {
      this.motionScale = LEAST_SAMPLES;
      this._sizeMotion();
      const least = measure();
      // Time grows with the number of samples, from which the largest size that fits follows.
      const share = (budget - least) / Math.max(moving - least, 0.1);
      this.motionScale = Math.sqrt(LEAST_SAMPLES ** 2 + THREE.MathUtils.clamp(share, 0, 1) * (1 - LEAST_SAMPLES ** 2));
      this._sizeMotion();
    }
    remember(key, [this.stillScale, this.motionScale]);
    this.drawStill();
    this.blend = 1;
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

  /** Draws the scene shifted by part of a pixel. */
  _scene(target, [x, y] = [0, 0]) {
    const p = this.camera.projectionMatrix.elements;
    const [px, py] = [p[8], p[9]];
    p[8] += (2 * x) / target.width;
    p[9] += (2 * y) / target.height;
    const resting = target === this.still;
    fineShadow.value = resting ? 1 : 0;
    shadowTurn.value = this.frame * 0.618034;
    this._sharpenTextures(resting);
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
    p[8] = px;
    p[9] = py;
  }

  /** Reads textures at flat angles in fewer steps while the camera moves, a seventh of the frame. */
  _sharpenTextures(on) {
    if (on === this.texturesSharp) return;
    this.texturesSharp = on;
    const { properties, state } = this.renderer;
    const gl = this.renderer.getContext();
    const ext = this.renderer.extensions.get('EXT_texture_filter_anisotropic');
    if (!ext) return;
    this.textures.forEach((texture) => {
      const { __webglTexture: id } = properties.get(texture);
      if (!id) return;
      const kind = texture.isDataArrayTexture ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D;
      state.bindTexture(kind, id);
      gl.texParameterf(kind, ext.TEXTURE_MAX_ANISOTROPY_EXT, on ? texture.anisotropy : 1);
    });
  }

  /** Contact shade and glow of a drawn scene. */
  _soften(target) {
    const { camera } = this;
    const resting = target === this.still;
    const o = this.occlusion.uniforms;
    o.uTaps.value = resting ? 16 : 4;
    o.uTurn.value = resting ? 0 : this.frame * 0.618034;
    o.uDepth.value = target.depthTexture;
    o.uTexel.value.set(1 / target.width, 1 / target.height);
    // The picture is shifted off centre, so the frustum is read from the projection itself.
    const p = camera.projectionMatrix.elements;
    o.uTan.value.set(1 / p[0], 1 / p[5]);
    o.uShift.value.set(p[8] / p[0], p[9] / p[5]);
    this._pass(this.occlusion, this.shade);
    if (resting) {
      this._blur(this.shade, this.shadeSwap, 1, 0);
      this._blur(this.shadeSwap, this.shade, 0, 1);
    }
    // Glow is wide and soft, so a moving picture shares it between two frames.
    if (!resting && this.history && this.frame % 2) return;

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
  }

  drawMotion() {
    const { camera, motion, smooth } = this;
    this.frame = (this.frame + 1) % JITTER.length;
    this._scene(motion, JITTER[this.frame]);
    this._soften(motion);

    const view = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const u = this.carry.uniforms;
    u.uFresh.value = !this.history;
    u.uShift.value.fromArray(JITTER[this.frame]);
    u.uHistory.value = this.history?.texture ?? null;
    u.uTexel.value.set(1 / motion.width, 1 / motion.height);
    if (this.history) u.uHistoryTexel.value.set(1 / this.history.width, 1 / this.history.height);
    u.uBack.value.copy(view).invert().premultiply(this.lastView);
    smooth.reverse();
    this._pass(this.carry, smooth[0]);
    this.lastView.copy(view);
    this.history = smooth[0];
    this.source = motion;
  }

  /** Keeps what is on the canvas now and lets the next picture fade in over it. */
  hold(seconds = BLEND_SECONDS) {
    this._readPicture();
    this.held.reverse();
    this._pass(this.keep, this.held[0]);
    this.picture.uHeld.value = this.held[0].texture;
    this.blend = 0;
    this.blendSeconds = seconds;
    // The scene is about to look different, so its past is of no use.
    this.history = null;
  }

  /** Full quality for a view at rest, faded in over the last moving picture. */
  drawStill({ fade = false } = {}) {
    if (fade) this.hold();
    else this.blend = 1;
    this._scene(this.still);
    this._soften(this.still);
    this._average(1);
    this.shifts = 0;
    this.source = this.still;
    // A camera that starts to move carries this picture along.
    this.history = this.fine;
    this.lastView.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
  }

  /** Whether the picture at rest can still get smoother. */
  get unrefined() {
    return this.source === this.still && this.shifts < SHIFTS.length;
  }

  /** Draws the still once more, shifted by part of a pixel, which smooths fins and railings. */
  refine() {
    this._scene(this.still, SHIFTS[this.shifts]);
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

  _readPicture() {
    const resting = this.source === this.still;
    const picture = resting ? this.fine : this.smooth[0];
    const u = this.picture;
    u.uTo.value = picture.texture;
    u.uPixel.value.set(1 / this.w, 1 / this.h);
    u.uSharp.value = resting ? 0.26 : 0.2;
    u.uContact.value = resting ? 1 : 0;
    u.uBlend.value = this.blend * this.blend * (3 - 2 * this.blend);
    return picture;
  }

  compose(dt) {
    this.blend = Math.min(1, this.blend + dt / this.blendSeconds);
    const u = this.final.uniforms;
    u.uFloors.value = this._readPicture().texture;
    u.uLive.value = this.liveTarget.texture;
    u.uMasked.value = this.highlighting ? 1 : 0;
    this._pass(this.final, null);
  }
}
