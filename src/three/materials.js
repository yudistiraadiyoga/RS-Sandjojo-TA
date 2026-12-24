/**
 * Materials for the building and the site. The .glb only carries flat colours and no UVs, so its
 * `mat_*` names are mapped to the recipes below and UVs are projected in metres.
 *
 * Reflections are the dearest part of shading on integrated graphics. Only glass and water get
 * them; every matte surface uses the Lambert model, which looks the same at this distance.
 */

import * as THREE from 'three';
import { fineShadow, shadowTurn } from './shadows.js';
import { houseTexture, leafTexture, surfaceLayers } from './textures.js';

/** Writes UVs in metres: seen from above on flat faces, along the wall on upright ones. */
export function projectUVs(geometry, { storey = false } = {}) {
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = nor.getX(i);
    const nz = nor.getZ(i);
    const flat = Math.abs(nor.getY(i)) > 0.7;
    const len = Math.hypot(nx, nz) || 1;
    uv[i * 2] = flat ? x : (x * nz - z * nx) / len;
    uv[i * 2 + 1] = flat ? z : storey ? y - min.y : y;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  // Glazing also needs to know how high its rooms are.
  if (storey) geometry.setAttribute('storey', new THREE.BufferAttribute(new Float32Array(pos.count).fill(max.y - min.y), 1));
  return geometry;
}

/**
 * Matte finishes: a colour, a layer of the shared texture array, and an optional glow for lamps.
 * They are written per vertex, so a whole building of twenty finishes is one draw call.
 */
const FINISHES = {
  mat_basement: { color: 0x6d7981, layer: 'concrete' },
  mat_semibasement: { color: 0x7e8a90, layer: 'concrete' },
  mat_slab: { color: 0xe2ddd3, layer: 'concrete' },
  mat_podium_fin: { color: 0xbfa184, layer: 'timber', vary: 0.22 },
  mat_upper_wall: { color: 0xe4dfd5, layer: 'concrete' },
  mat_garden: { color: 0x6a8442, layer: 'grass' },
  mat_parking_slab: { color: 0xcac8c1, layer: 'concrete' },
  mat_parking_core: { color: 0x8a9298, layer: 'concrete', glow: 0.1 },
  mat_mep: { color: 0x8b9399, layer: 'louvre' },
  // Gedung FK: warm ivory walls and natural timber louvres.
  fkWall: { color: 0xe9dfcc, layer: 'concrete' },
  fkFrame: { color: 0xf0ebe0, layer: 'concrete' },
  fkLouvre: { color: 0xc9a67e, layer: 'timber', vary: 0.22 },
  fkRoof: { color: 0xb9bdbd },
  fkSoffit: { color: 0xc49a69, layer: 'deck' },
  fkFloor: { color: 0xcabda8, layer: 'paving' },
  // Letters on the facades.
  sign: { color: 0x16404d },
  signRed: { color: 0xb8342b, glow: 0.35 },
  // Added by the code around the parts of the .glb.
  metal: { color: 0x34393e },
  steel: { color: 0xb4b9bc },
  timber: { color: 0xa9774c, layer: 'deck' },
  louvre: { color: 0xa3a9ac, layer: 'louvre' },
  white: { color: 0xeeebe4, layer: 'concrete' },
  hallFloor: { color: 0xb9ab97, layer: 'pools', glow: 0.55 },
  led: { color: 0xffbd72, glow: 2.4 },
  paint: { color: 0xffffff },
  carGlass: { color: 0x12181d },
  // Site
  asphalt: { color: 0x605f60, layer: 'asphalt' },
  lane: { color: 0x7a746d, layer: 'asphalt' },
  paving: { color: 0xb8ac9c, layer: 'paving' },
  curb: { color: 0xc6c0b5, layer: 'concrete' },
  grass: { color: 0x87a052, layer: 'grass' },
  terrain: { color: 0xffffff, layer: 'grass' },
  marking: { color: 0xe6e1d6 },
  model: { color: 0xd6d1c9 },
  bridge: { color: 0x565b60 },
  pole: { color: 0x2e3236 },
  bark: { color: 0x5f4c3b },
  lamp: { color: 0xffbd72, glow: 7 },
  softLamp: { color: 0xffb060, glow: 2.6 },
};

const TURF_SCALE = '7.3';
const LAYERS = ['plain', 'concrete', 'asphalt', 'paving', 'grass', 'timber', 'deck', 'louvre', 'pools'];

/**
 * Returns a plain copy of a geometry with one finish written into its vertices. An existing vertex
 * colour is kept and multiplied, for example on painted cars.
 */
export function finish(geometry, name, seed = 1) {
  const { color, layer = 'plain', glow = 0, vary = 0 } = FINISHES[name];
  // The .glb exports indexed boxes of 28 vertices, the code draws plain ones of 36.
  const boxed = geometry.index ? 28 : 36;
  const { count } = geometry.attributes.position;
  const own = geometry.attributes.color;
  const c = new THREE.Color(color);
  const colors = new Float32Array(count * 3);
  const surface = new Float32Array(count * 2);
  for (let i = 0; i < count; i += 1) {
    // Every separate box gets its own shade, so rows of fins do not look cloned.
    const n = Math.sin((Math.floor(i / boxed) + 1) * 127.1 + seed * 311.7) * 43758.5453;
    const t = vary * (n - Math.floor(n));
    colors[i * 3] = c.r * (1 - t) * (own ? own.getX(i) : 1);
    colors[i * 3 + 1] = c.g * (1 - t * 1.05) * (own ? own.getY(i) : 1);
    colors[i * 3 + 2] = c.b * (1 - t * 1.1) * (own ? own.getZ(i) : 1);
    surface[i * 2] = LAYERS.indexOf(layer);
    surface[i * 2 + 1] = glow;
  }
  const out = new THREE.BufferGeometry();
  out.setIndex(geometry.index);
  out.setAttribute('position', geometry.attributes.position);
  out.setAttribute('normal', geometry.attributes.normal);
  projectUVs(out);
  out.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  out.setAttribute('surface', new THREE.BufferAttribute(surface, 2));
  return out.index ? out.toNonIndexed() : out;
}

const replace = (shader, stage, chunk, code) => {
  shader[stage] = shader[stage].replace(`#include <${chunk}>`, code);
};
const after = (shader, stage, chunk, code) => replace(shader, stage, chunk, `#include <${chunk}>\n${code}`);

/**
 * Alpha of the solid picture carries the floor number instead of an opacity, which lets the
 * compositor tint a floor without drawing it again. See-through surfaces leave that number alone.
 */
function patchSite(shader) {
  replace(shader, 'fragmentShader', 'opaque_fragment', 'gl_FragColor = vec4( outgoingLight, opacity > 0.999 ? 0.0 : diffuseColor.a );');
}

export const MAX_FLOORS = 31;

/**
 * All floors share one mesh. The solid pass skips floors that are fading and the ghost pass draws
 * only those, with the opacity of each floor taken from one uniform array.
 */
const patchFloors = (opacities, pass) => (shader) => {
  shader.uniforms.uOpacity = opacities;
  shader.vertexShader = `attribute float floorIndex;\nuniform float uOpacity[ ${MAX_FLOORS} ];\nvarying vec2 vFloor;\n${shader.vertexShader}`;
  const skip = { solid: 'vFloor.y < 0.999', ghost: 'vFloor.y > 0.999', clear: 'vFloor.y < 0.02' }[pass];
  after(shader, 'vertexShader', 'project_vertex', `
  vFloor = vec2( floorIndex + 1.0, uOpacity[ int( floorIndex + 0.5 ) ] );
  if ( ${skip} ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );`);
  shader.fragmentShader = `varying vec2 vFloor;\n${shader.fragmentShader}`;
  const alpha = pass === 'solid' ? `floor( vFloor.x + 0.5 ) / ${MAX_FLOORS + 1}.0` : 'diffuseColor.a * vFloor.y';
  replace(shader, 'fragmentShader', 'opaque_fragment', `gl_FragColor = vec4( outgoingLight, ${alpha} );`);
};

/**
 * Blends colour as usual and leaves the floor number in the alpha channel untouched. Three.js
 * compiles a second shader for a material that changes this way, so both states are prepared
 * behind the loading screen.
 */
export function setSeeThrough(material, on) {
  material.transparent = on;
  // Blending costs a tenth of the frame on integrated graphics, so solid surfaces go without.
  material.blending = on ? THREE.CustomBlending : THREE.NormalBlending;
  material.blendSrc = THREE.SrcAlphaFactor;
  material.blendDst = THREE.OneMinusSrcAlphaFactor;
  material.blendSrcAlpha = THREE.ZeroFactor;
  material.blendDstAlpha = THREE.OneFactor;
  material.depthWrite = !on;
  return material;
}

/** Reads the texture layer and the glow that `finish` wrote into the vertices. */
const patchSurface = (layers) => (shader) => {
  shader.uniforms.uLayers = layers.texture;
  shader.uniforms.uRepeat = layers.repeat;
  shader.vertexShader = `attribute vec2 surface;\nuniform vec2 uRepeat[ ${LAYERS.length} ];\nvarying vec3 vLayer;\nvarying float vGlow;\n${shader.vertexShader}`;
  after(shader, 'vertexShader', 'begin_vertex', 'vLayer = vec3( uv * uRepeat[ int( surface.x + 0.5 ) ], surface.x );\nvGlow = surface.y;');
  shader.fragmentShader = `uniform sampler2DArray uLayers;\nvarying vec3 vLayer;\nvarying float vGlow;\n${shader.fragmentShader}`;
  after(shader, 'fragmentShader', 'color_fragment', `
  vec3 grain = texture( uLayers, vec3( vLayer.xy, floor( vLayer.z + 0.5 ) ) ).rgb;
  // Lawns repeat their blades at a finer scale and vary over tens of metres, so they are sharp up close and show no tiles.
  vec2 dx = dFdx( vLayer.xy ) * ${TURF_SCALE};
  vec2 dy = dFdy( vLayer.xy ) * ${TURF_SCALE};
  if ( abs( vLayer.z - ${LAYERS.indexOf('grass')}.0 ) < 0.5 ) {
    vec3 blades = textureGrad( uLayers, vec3( vLayer.yx * ${TURF_SCALE} + 0.37, ${LAYERS.indexOf('grass')}.0 ), dx.yx, dy.yx ).rgb;
    vec3 patches = textureLod( uLayers, vec3( vLayer.xy * 0.137, ${LAYERS.indexOf('grass')}.0 ), 5.0 ).rgb;
    grain *= blades * 1.85 * mix( vec3( 1.0 ), patches * 1.75, 0.8 );
  }
  diffuseColor.rgb *= grain;`);
  // Grain, joints and sheen are only worked out for the picture at rest: the lightness of the
  // texture is read as height, and smooth spots mirror the evening sky at a flat angle.
  after(shader, 'fragmentShader', 'normal_fragment_maps', `
  float sheen = 0.0;
  if ( uFineShadow > 0.5 && vLayer.z > 0.5 ) {
    float height = dot( grain, vec3( 0.333 ) );
    vec3 px = dFdx( vViewPosition );
    vec3 py = dFdy( vViewPosition );
    vec3 rx = cross( py, normal );
    vec3 ry = cross( normal, px );
    float det = dot( px, rx ) * faceDirection;
    // Heights fade out where a pixel covers more than the grain itself.
    float relief = 0.05 * smoothstep( 0.30, 0.03, length( px ) + length( py ) );
    vec3 slope = sign( det ) * ( dFdx( height ) * rx + dFdy( height ) * ry ) * relief;
    normal = normalize( abs( det ) * normal + slope );
    float facing = saturate( dot( normalize( vViewPosition ), normal ) );
    if ( abs( vLayer.z - ${LAYERS.indexOf('grass')}.0 ) > 0.5 ) sheen = pow( 1.0 - facing, 4.0 ) * ( 0.35 + 0.65 * smoothstep( 0.35, 0.9, height ) );
  }`);
  after(shader, 'fragmentShader', 'emissivemap_fragment', `
  totalEmissiveRadiance += diffuseColor.rgb * vGlow;
  vec3 mirrored = ( vec4( reflect( - normalize( vViewPosition ), normal ), 0.0 ) * viewMatrix ).xyz;
  vec3 above = mix( vec3( 0.30, 0.21, 0.17 ), vec3( 0.06, 0.10, 0.17 ), smoothstep( 0.0, 0.7, mirrored.y ) );
  totalEmissiveRadiance += above * sheen * 0.55 * diffuseColor.a;`);
};

const worldVarying = (shader) => {
  shader.vertexShader = `varying vec3 vWorld;\n${shader.vertexShader}`;
  after(shader, 'vertexShader', 'begin_vertex', 'vWorld = ( modelMatrix * vec4( position, 1.0 ) ).xyz;');
  shader.fragmentShader = `varying vec3 vWorld;\n${shader.fragmentShader}`;
};

/** Crown normals point away from the trunk; flipping them on back faces would make cards flicker dark. */
function patchLeaf(shader) {
  replace(
    shader, 'fragmentShader', 'normal_fragment_begin',
    'float faceDirection = 1.0;\nvec3 normal = normalize( vNormal );\nvec3 nonPerturbedNormal = normal;'
  );
  // Leaves between the eye and the low sun let some of its light through.
  after(shader, 'fragmentShader', 'emissivemap_fragment', `
  #if NUM_DIR_LIGHTS > 0
    float through = pow( saturate( dot( normalize( - vViewPosition ), directionalLights[ 0 ].direction ) ), 2.0 );
    totalEmissiveRadiance += diffuseColor.rgb * directionalLights[ 0 ].color * ( 0.035 + 0.16 * through ) * vec3( 1.0, 1.05, 0.5 );
  #endif`);
}

/** Ground picks up baked contact shade (red) and lamplight (green) from one map seen from above. */
const patchGround = (ground) => (shader) => {
  worldVarying(shader);
  shader.uniforms.uGround = ground.map;
  shader.uniforms.uGroundBox = ground.box;
  shader.fragmentShader = `uniform sampler2D uGround;\nuniform vec4 uGroundBox;\n${shader.fragmentShader}`;
  after(shader, 'fragmentShader', 'alphamap_fragment', `
  vec2 onMap = ( vWorld.xz - uGroundBox.xy ) / uGroundBox.zw;
  vec2 baked = texture2D( uGround, onMap ).rg;
  baked *= step( 0.0, min( onMap.x, onMap.y ) ) * step( max( onMap.x, onMap.y ), 1.0 );
  vec3 paint = diffuseColor.rgb;
  diffuseColor.rgb *= 1.0 - 0.80 * baked.r;`);
  after(shader, 'fragmentShader', 'emissivemap_fragment', `
  totalEmissiveRadiance += paint * vec3( 1.0, 0.56, 0.24 ) * baked.g * 4.2 * diffuseColor.a;`);
};

/**
 * Rooms behind the glass, traced per pixel: each 4 m bay is a box with its own lamps, curtains and
 * furniture, so the interior shifts with the view like a real one. No geometry or texture needed.
 */
const roomShader = /* glsl */ `
float hash1( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
vec3 hash3( vec2 p ) { return vec3( hash1( p ), hash1( p + 17.3 ), hash1( p + 41.9 ) ); }
/** Coverage of a line of half width w at distance d, filtered so it never shimmers. */
float bar( float d, float w, float px ) { return clamp( ( w - d ) / px + 0.5, 0.0, 1.0 ) * min( 1.0, 2.0 * w / px ); }

vec3 room( vec2 at, float H, vec3 d, vec2 seed ) {
  const float W = 4.0;
  const float D = 5.5;
  float id = floor( at.x / W );
  vec3 r = hash3( vec2( id, seed.x * 7.0 + seed.y ) );
  vec3 o = vec3( at.x - id * W, clamp( at.y, 0.02, H - 0.02 ), 0.0 );
  d = vec3( abs( d.x ) < 1e-3 ? 1e-3 : d.x, abs( d.y ) < 1e-3 ? 1e-3 : d.y, max( d.z, 1e-3 ) );
  vec3 to = vec3( ( d.x > 0.0 ? W - o.x : - o.x ) / d.x, ( d.y > 0.0 ? H - o.y : - o.y ) / d.y, D / d.z );
  float t = min( to.x, min( to.y, to.z ) );
  vec3 h = o + d * t;

  float power = r.x < 0.17 ? 0.045 : mix( 0.42, 1.0, r.y );
  vec3 tone = r.z > 0.7 ? vec3( 1.0, 0.84, 0.62 ) : vec3( 1.0, 0.66, 0.33 );
  vec3 lamp = vec3( W * 0.5, H - 0.3, D * 0.42 ) - h;
  float light = 1.55 / ( 1.0 + dot( lamp, lamp ) * 0.16 );

  vec3 c;
  if ( t == to.y ) {
    if ( d.y > 0.0 ) {
      float panel = step( abs( h.x - W * 0.5 ), 0.75 ) * step( abs( fract( h.z / 1.8 ) - 0.5 ), 0.17 );
      c = vec3( 0.55 ) * light + panel * 2.6;
    } else c = vec3( 0.30, 0.21, 0.14 ) * light;
  } else if ( t == to.z ) {
    float door = step( abs( h.x - 0.9 - r.z * 2.0 ), 0.5 ) * step( h.y, 2.1 );
    float shelf = step( h.y, 1.0 ) * step( 0.5, r.y );
    c = vec3( 0.66, 0.60, 0.52 ) * ( 1.0 - 0.62 * door ) * ( 1.0 - 0.4 * shelf ) * light;
  } else c = vec3( 0.58, 0.52, 0.45 ) * light;

  // Beds, desks and people stand as dark shapes one or two metres inside.
  float z = 0.9 + r.z * 1.5;
  float s = z / d.z;
  if ( s < t ) {
    vec2 q = o.xy + d.xy * s;
    float cell = floor( q.x / 0.62 );
    float k = hash1( vec2( cell + id * 9.0, seed.y ) );
    float top = k > 0.90 ? 1.62 : k > 0.42 ? 0.45 + k * 0.6 : 0.0;
    float slim = k > 0.90 ? step( abs( fract( q.x / 0.62 ) - 0.5 ), 0.27 ) : 1.0;
    c = mix( c, vec3( 0.075, 0.052, 0.036 ), step( q.y, top ) * slim );
  }
  // Curtains hang right behind the glass, drawn over part of the bay.
  float drawn = r.y < 0.42 ? W * ( 0.18 + r.x * 0.5 ) : 0.0;
  float side = r.z > 0.5 ? o.x : W - o.x;
  float fold = 0.82 + 0.18 * sin( o.x * 34.0 );
  c = mix( c, vec3( 0.50, 0.40, 0.29 ) * fold * ( 0.55 + 0.3 * o.y / H ), step( side, drawn ) );
  return c * tone * power;
}`;

function patchGlass(shader) {
  worldVarying(shader);
  shader.vertexShader = `attribute float storey;\nvarying float vStorey;\nvarying vec3 vWall;\nvarying vec2 vPlace;\n${shader.vertexShader}`;
  after(shader, 'vertexShader', 'beginnormal_vertex', 'vStorey = storey;\nvPlace = uv;\nvWall = mat3( modelMatrix ) * objectNormal;');
  shader.fragmentShader = `varying float vStorey;\nvarying vec3 vWall;\nvarying vec2 vPlace;\n${roomShader}\n${shader.fragmentShader}`;
  after(shader, 'fragmentShader', 'map_fragment', `
  vec3 wall = normalize( vWall );
  float upright = step( abs( wall.y ), 0.7 );
  vec2 px = max( fwidth( vPlace ), vec2( 1e-4 ) );
  float across = vPlace.x / 1.33333;
  vec2 pane = vec2( floor( across ), floor( vWorld.y / 2.0 ) );
  float frame = bar( abs( fract( across + 0.5 ) - 0.5 ) * 1.33333, 0.035, px.x );
  frame = max( frame, bar( abs( vPlace.y - 0.95 ), 0.03, px.y ) );
  frame = max( frame, bar( min( vPlace.y, vStorey - vPlace.y ), 0.09, px.y ) );
  frame *= upright;
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.030, 0.032, 0.036 ), frame );`);
  after(shader, 'fragmentShader', 'roughnessmap_fragment', 'roughnessFactor = mix( 0.045 + 0.10 * hash1( pane ), 0.55, frame );');
  // Panes never sit in one perfect plane, which breaks the sky into slightly different reflections.
  after(shader, 'fragmentShader', 'normal_fragment_maps', `
  vec3 along = vec3( wall.z, 0.0, - wall.x );
  vec3 tilt = ( hash3( pane + 3.0 ) - 0.5 ) * 0.045;
  normal = normalize( normal + ( viewMatrix * vec4( along * tilt.x + vec3( 0.0, tilt.y, 0.0 ), 0.0 ) ).xyz * upright );`);
  replace(shader, 'fragmentShader', 'emissivemap_fragment', `
  vec3 ray = normalize( vWorld - cameraPosition );
  vec3 inside = room( vPlace, vStorey, vec3( dot( ray, along ), ray.y, - dot( ray, wall ) ), vec2( floor( vWorld.y / 2.0 ), floor( dot( wall.xz, vec2( 5.0, 9.0 ) ) ) ) );
  totalEmissiveRadiance *= inside * ( 1.0 - frame ) * upright;`);
}

/** Applies the patches and names the variant for the shader cache. */
function build(material, name, ...patches) {
  // Two-pass drawing of see-through double-sided faces would recompile on every frame.
  material.forceSinglePass = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFineShadow = fineShadow;
    shader.uniforms.uShadowTurn = shadowTurn;
    patches.forEach((p) => p(shader));
  };
  material.customProgramCacheKey = () => name;
  return material;
}

/** Casts the shadow of the floors that are solid. */
function floorDepth(opacities, name, params) {
  const material = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, ...params });
  return build(material, name, (shader) => {
    shader.uniforms.uOpacity = opacities;
    shader.vertexShader = `attribute float floorIndex;\nuniform float uOpacity[ ${MAX_FLOORS} ];\n${shader.vertexShader}`;
    after(shader, 'vertexShader', 'project_vertex', 'if ( uOpacity[ int( floorIndex + 0.5 ) ] < 0.999 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );');
  });
}

/**
 * @param {THREE.Texture} reflections prefiltered sky for glass and water
 */
export function createMaterials(reflections) {
  // Filled by `paint`: the graphics card compiles the shaders while the textures are still being drawn.
  const layers = { texture: { value: null }, repeat: { value: LAYERS.map(() => new THREE.Vector2(1, 1)) } };
  const textures = [];
  const leafMap = leafTexture();
  const ground = { map: { value: null }, box: { value: new THREE.Vector4(0, 0, 1, 1) } };
  const opacities = { value: new Array(MAX_FLOORS).fill(1) };

  const surface = (name, ...patches) =>
    build(new THREE.MeshLambertMaterial({ vertexColors: true }), `surface-${name}`, patchSurface(layers), ...patches);
  const glass = (name, color, emissiveIntensity, ...patches) =>
    build(
      new THREE.MeshStandardMaterial({
        color, emissive: 0xffffff, emissiveIntensity, roughness: 0.08, metalness: 0,
        envMap: reflections, envMapIntensity: 1.55,
      }),
      `glass-${name}`, patchGlass, ...patches
    );
  const leaf = (name, ...patches) =>
    build(new THREE.MeshLambertMaterial({ map: leafMap, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true }), `leaf-${name}`, patchLeaf, ...patches);

  const solid = patchFloors(opacities, 'solid');
  const ghost = patchFloors(opacities, 'ghost');
  const building = {
    solid: { surface: surface('solid', solid), glass: glass('solid', 0x10181d, 2.0, solid), leaf: leaf('solid', solid) },
    ghost: {
      surface: setSeeThrough(surface('ghost', ghost), true),
      glass: setSeeThrough(glass('ghost', 0x10181d, 2.0, ghost), true),
    },
    clear: setSeeThrough(build(new THREE.MeshLambertMaterial({ color: 0x9fb4bd, opacity: 0.26 }), 'clear', patchFloors(opacities, 'clear')), true),
    depth: floorDepth(opacities, 'depth', {}),
    leafDepth: floorDepth(opacities, 'leaf-depth', { map: leafMap, alphaTest: 0.4, side: THREE.DoubleSide }),
  };

  const site = {
    surface: surface('site', patchSite),
    ground: surface('ground', patchGround(ground), patchSite),
    // Context buildings stay matte white, so the hospital remains the subject.
    glass: glass('site', 0x1c262c, 0.8, patchSite),
    water: build(
      new THREE.MeshStandardMaterial({ color: 0x14262e, roughness: 0.05, metalness: 0.2, envMap: reflections, envMapIntensity: 1.4 }),
      'water', patchSite
    ),
    leaf: leaf('site', patchSite),
    palm: build(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }), 'plain', patchSite),
    house: build(
      new THREE.MeshLambertMaterial({ color: 0xc9c0b4, emissive: 0xffb36a, emissiveIntensity: 1.5, emissiveMap: houseTexture() }),
      'plain', patchSite
    ),
  };

  /** Lit lettering. */
  const sign = (map) =>
    build(new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 1.3 }), 'plain', patchSite);

  async function paint() {
    const { texture, repeat } = await surfaceLayers();
    layers.texture.value = texture;
    layers.repeat.value = repeat;
    textures.push(texture, leafMap);
  }

  /** Small stand-ins that need the same shaders as the real scene. */
  function samples() {
    const group = new THREE.Group();
    const shape = new THREE.PlaneGeometry();
    const { solid } = building;
    [solid.surface, solid.glass, solid.leaf, building.clear, site.surface, site.ground, site.water].forEach((m) => group.add(new THREE.Mesh(shape, m)));
    [[site.surface], [site.surface, true], [site.leaf, true], [site.palm, true], [site.house]].forEach(([m, tinted]) => {
      const many = new THREE.InstancedMesh(shape, m, 1);
      if (tinted) many.setColorAt(0, new THREE.Color());
      group.add(many);
    });
    return group;
  }

  return { building, site, sign, ground, textures, opacities: opacities.value, paint, samples };
}
