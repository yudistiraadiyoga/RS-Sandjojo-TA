/**
 * Materials for the building and the site. The .glb only carries flat colours and no UVs, so its
 * `mat_*` names are mapped to the recipes below and UVs are projected in metres.
 *
 * Reflections are the dearest part of shading on integrated graphics. Only glass and water get
 * them; every matte surface uses the Lambert model, which looks the same at this distance.
 */

import * as THREE from 'three';
import { fineShadow, shadowTurn } from './shadows.js';
import { leafTexture, surfaceLayers } from './textures.js';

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
  mat_basement: { color: 0xcfc9be, layer: 'concrete' },
  mat_semibasement: { color: 0xdad5ca, layer: 'concrete' },
  mat_slab: { color: 0xefece6, layer: 'concrete' },
  mat_podium_fin: { color: 0xb39a83, layer: 'timber', vary: 0.1 },
  mat_upper_wall: { color: 0xe9e5dc, layer: 'concrete' },
  mat_garden: { color: 0x9caa8c, layer: 'grass' },
  mat_parking_slab: { color: 0xe5e1d8, layer: 'concrete' },
  mat_parking_core: { color: 0xd9d4ca, layer: 'concrete' },
  mat_mep: { color: 0xcbc7be, layer: 'louvre' },
  // Gedung FK: ivory walls and muted timber louvres.
  fkWall: { color: 0xefece6, layer: 'concrete' },
  fkFrame: { color: 0xe8e4db, layer: 'concrete' },
  fkLouvre: { color: 0xb39a83, layer: 'timber', vary: 0.1 },
  fkRoof: { color: 0xe3dfd7 },
  fkSoffit: { color: 0xa89079, layer: 'deck' },
  fkFloor: { color: 0xdfdcd5, layer: 'paving' },
  // Buildings round the campus: dark glass and timber frames turned light, so that they stay behind the hospital.
  campusWall: { color: 0xeae7df, layer: 'concrete' },
  campusGlass: { color: 0x9fadb3 },
  campusFrame: { color: 0x8c8078 },
  // Skin after the architect's SketchUp model, its colours held back to the soft light of the site.
  terracotta: { color: 0xb5998b, vary: 0.05 },
  screenGreen: { color: 0x9aa08c },
  crimson: { color: 0xc4857a },
  bandGrey: { color: 0xc9c6bf, layer: 'concrete' },
  fkWhite: { color: 0xf4f2ed },
  fkGrey: { color: 0xc6c4bf, layer: 'concrete' },
  fkRoofDeck: { color: 0xcfccc5, layer: 'concrete' },
  fkFin: { color: 0xd6d3cc },
  fkTan: { color: 0xb8a48f },
  fkUnder: { color: 0xdcd9d2 },
  fkDark: { color: 0x7d7973 },
  fkGold: { color: 0xc2b78a },
  // The model of the architect in its own tones, a step softer.
  wallCream: { color: 0xece7dc, layer: 'concrete' },
  planterGrey: { color: 0xb4b1aa, layer: 'concrete' },
  roofCream: { color: 0xe9e3d6, layer: 'concrete' },
  roofJoint: { color: 0xcbc3b4 },
  frameGrey: { color: 0x97948f },
  frameBrown: { color: 0x86725f },
  darkMetal: { color: 0x726e69 },
  stoneMid: { color: 0xc0bcb5, layer: 'concrete' },
  stoneDark: { color: 0x918e88, layer: 'concrete' },
  pavingPale: { color: 0xdedad2, layer: 'paving' },
  brick: { color: 0xc6ac9b, layer: 'paving' },
  jointGrey: { color: 0xb3aea6 },
  taupe: { color: 0xcbc2b3, layer: 'concrete' },
  lawn: { color: 0xa2af8f, layer: 'grass' },
  soil: { color: 0x9a8878 },
  hallWood: { color: 0x94796a, layer: 'timber' },
  hallSlat: { color: 0xb39a83, layer: 'timber', vary: 0.06 },
  // Sections: what the cut passes through, the ground below, the rooms by use, and the furniture of the model.
  cut: { color: 0x5b5651 },
  earth: { color: 0xd8d0c4 },
  maketTop: { color: 0xe6e2da },
  zone_public: { color: 0xeddfcd }, zone_ward: { color: 0xecd6c0 }, zone_clinic: { color: 0xdde4d8 },
  zone_sterile: { color: 0xcfdfd8 }, zone_critical: { color: 0xcfdbe3 }, zone_staff: { color: 0xe9d8c1 },
  zone_wet: { color: 0xcddde0 }, zone_service: { color: 0xdedbd4 }, zone_garden: { color: 0xc3cfb3 },
  kitA: { color: 0xf1eee8 }, kitB: { color: 0xdcd8d0 }, kitC: { color: 0xc2beb7 }, kitD: { color: 0xa19a93 },
  kitE: { color: 0x7f7a75 }, kitF: { color: 0xd0bb9f }, kitG: { color: 0xbcc6bf }, kitH: { color: 0xb8a18a },
  kitP: { color: 0x857c74 },
  // Letters on the facades.
  sign: { color: 0x5c5a56 },
  signRed: { color: 0xb06157 },
  // Added by the code around the parts of the .glb.
  metal: { color: 0xa29d95 },
  steel: { color: 0xcfccc6 },
  timber: { color: 0xbda68f, layer: 'deck' },
  louvre: { color: 0xccc8c0, layer: 'louvre' },
  white: { color: 0xf4f2ed, layer: 'concrete' },
  hallFloor: { color: 0xdedad1, layer: 'concrete' },
  led: { color: 0xf6f3ec },
  paint: { color: 0xffffff },
  carGlass: { color: 0x6d7377 },
  // Site
  asphalt: { color: 0xc2bfb8, layer: 'asphalt' },
  lane: { color: 0xcdcac3, layer: 'asphalt' },
  paving: { color: 0xdfdcd5, layer: 'paving' },
  curb: { color: 0xebe8e1, layer: 'concrete' },
  grass: { color: 0xb0b8a3, layer: 'grass' },
  turf: { color: 0xbac2ad, layer: 'grass' },
  track: { color: 0xb98374 },
  terrain: { color: 0xffffff, layer: 'grass' },
  marking: { color: 0xf8f7f3 },
  bridge: { color: 0xc9c5bd },
  pole: { color: 0xb3afa7 },
  bark: { color: 0xa59483 },
  lamp: { color: 0xf8f5ee },
  softLamp: { color: 0xf8f5ee },
};

const TURF_SCALE = '7.3';
const LAYERS = ['plain', 'concrete', 'asphalt', 'paving', 'grass', 'timber', 'deck', 'louvre'];
/** How much of each texture shows. The colour of a finish stays exactly as written above. */
const GRAIN = [0, 0.22, 0.12, 0.6, 0.3, 0.35, 0.4, 0.45];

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
 *
 * Around the three buildings and on the field the site keeps its colours; further out it turns greyer and a little
 * darker, so the light facades stand out against the town.
 */
function patchSite(shader) {
  shader.vertexShader = `varying vec2 vSite;\n${shader.vertexShader}`;
  after(shader, 'vertexShader', 'project_vertex', `
  vec4 onSite = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    onSite = instanceMatrix * onSite;
  #endif
  vSite = ( modelMatrix * onSite ).xz;`);
  shader.fragmentShader = `varying vec2 vSite;\n${shader.fragmentShader}`;
  replace(shader, 'fragmentShader', 'opaque_fragment', `
  float away = smoothstep( 2.0, 60.0, length( max( abs( vSite - vec2( -19.0, 44.0 ) ) - vec2( 73.0, 96.0 ), 0.0 ) ) );
  vec3 quiet = mix( outgoingLight, vec3( dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.30 ) * vec3( 0.75, 0.765, 0.78 );
  gl_FragColor = vec4( mix( outgoingLight * 0.94, quiet, away ), opacity > 0.999 ? 0.0 : diffuseColor.a );`);
}

export const MAX_FLOORS = 31;

/**
 * All floors share one mesh. Floors that X-ray mode hides are skipped, as one uniform array says.
 */
const patchFloors = (opacities, pass) => (shader) => {
  shader.uniforms.uOpacity = opacities;
  shader.vertexShader = `attribute float floorIndex;\nuniform float uOpacity[ ${MAX_FLOORS} ];\nvarying vec2 vFloor;\n${shader.vertexShader}`;
  after(shader, 'vertexShader', 'project_vertex', `
  vFloor = vec2( floorIndex + 1.0, uOpacity[ int( floorIndex + 0.5 ) ] );
  if ( vFloor.y < 0.5 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );`);
  shader.fragmentShader = `varying vec2 vFloor;\n${shader.fragmentShader}`;
  const alpha = pass === 'solid' ? `floor( vFloor.x + 0.5 ) / ${MAX_FLOORS + 1}.0` : 'diffuseColor.a * vFloor.y';
  // The buildings get more contrast and colour than their surroundings.
  const lift = pass === 'clear' ? '' : 'float tone = dot( outgoingLight, vec3( 0.2126, 0.7152, 0.0722 ) );\noutgoingLight = max( mix( vec3( tone ), outgoingLight, 1.10 ), 0.0 ) * mix( 0.80, 1.09, smoothstep( 0.05, 0.75, tone ) );';
  replace(shader, 'fragmentShader', 'opaque_fragment', `${lift}\ngl_FragColor = vec4( outgoingLight, ${alpha} );`);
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
  shader.vertexShader = `attribute vec2 surface;\nuniform vec2 uRepeat[ ${LAYERS.length} ];\nconst float GRAIN[ ${LAYERS.length} ] = float[]( ${GRAIN.map((g) => g.toFixed(2)).join(', ')} );\nvarying vec3 vLayer;\nvarying float vGlow;\nvarying float vGrain;\n${shader.vertexShader}`;
  after(shader, 'vertexShader', 'begin_vertex', 'vLayer = vec3( uv * uRepeat[ int( surface.x + 0.5 ) ], surface.x );\nvGlow = surface.y;\nvGrain = GRAIN[ int( surface.x + 0.5 ) ];');
  shader.fragmentShader = `uniform sampler2DArray uLayers;\nvarying vec3 vLayer;\nvarying float vGlow;\nvarying float vGrain;\n${shader.fragmentShader}`;
  after(shader, 'fragmentShader', 'color_fragment', `
  float layer = floor( vLayer.z + 0.5 );
  // Divided by its own average, a texture adds detail without darkening the finish.
  vec3 average = textureLod( uLayers, vec3( 0.5, 0.5, layer ), 9.0 ).rgb;
  vec3 grain = texture( uLayers, vec3( vLayer.xy, layer ) ).rgb / average;
  // Lawns repeat their blades at a finer scale and vary over tens of metres, so they are sharp up close and show no tiles.
  vec2 dx = dFdx( vLayer.xy ) * ${TURF_SCALE};
  vec2 dy = dFdy( vLayer.xy ) * ${TURF_SCALE};
  if ( abs( vLayer.z - ${LAYERS.indexOf('grass')}.0 ) < 0.5 ) {
    vec3 blades = textureGrad( uLayers, vec3( vLayer.yx * ${TURF_SCALE} + 0.37, ${LAYERS.indexOf('grass')}.0 ), dx.yx, dy.yx ).rgb;
    vec3 patches = textureLod( uLayers, vec3( vLayer.xy * 0.137, ${LAYERS.indexOf('grass')}.0 ), 5.0 ).rgb;
    grain *= blades / average * mix( vec3( 1.0 ), patches / average, 0.5 );
  }
  grain = mix( vec3( 1.0 ), grain, vGrain );
  diffuseColor.rgb *= grain;`);
  // Grain, joints and sheen are only worked out for the picture at rest: the lightness of the
  // texture is read as height, and smooth spots mirror the sky at a flat angle.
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
  vec3 above = mix( vec3( 0.81, 0.84, 0.86 ), vec3( 0.90, 0.91, 0.93 ), smoothstep( 0.0, 0.7, mirrored.y ) );
  totalEmissiveRadiance += above * sheen * 0.10 * diffuseColor.a;`);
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
  // Self-shading makes greens richer; sage stays muted.
  after(shader, 'fragmentShader', 'color_fragment', 'diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, 0.62 );');
  // Leaves between the eye and the sun let some of its light through.
  after(shader, 'fragmentShader', 'emissivemap_fragment', `
  #if NUM_DIR_LIGHTS > 0
    float through = pow( saturate( dot( normalize( - vViewPosition ), directionalLights[ 0 ].direction ) ), 2.0 );
    totalEmissiveRadiance += diffuseColor.rgb * directionalLights[ 0 ].color * ( 0.035 + 0.16 * through ) * vec3( 1.0, 1.02, 0.85 );
  #endif`);
}

/** Ground picks up baked contact shade from one map seen from above. */
const patchGround = (ground) => (shader) => {
  worldVarying(shader);
  shader.uniforms.uGround = ground.map;
  shader.uniforms.uGroundBox = ground.box;
  shader.fragmentShader = `uniform sampler2D uGround;\nuniform vec4 uGroundBox;\n${shader.fragmentShader}`;
  after(shader, 'fragmentShader', 'alphamap_fragment', `
  vec2 onMap = ( vWorld.xz - uGroundBox.xy ) / uGroundBox.zw;
  float baked = texture2D( uGround, onMap ).r;
  baked *= step( 0.0, min( onMap.x, onMap.y ) ) * step( max( onMap.x, onMap.y ), 1.0 );
  diffuseColor.rgb *= 1.0 - 0.52 * baked * vec3( 1.0, 1.04, 1.08 );`);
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

  float power = mix( 0.55, 0.8, r.y );
  vec3 tone = vec3( 1.0, 0.97, 0.92 );
  vec3 lamp = vec3( W * 0.5, H - 0.3, D * 0.42 ) - h;
  float light = 1.2 / ( 1.0 + dot( lamp, lamp ) * 0.16 );

  vec3 c;
  if ( t == to.y ) {
    if ( d.y > 0.0 ) {
      float panel = step( abs( h.x - W * 0.5 ), 0.75 ) * step( abs( fract( h.z / 1.8 ) - 0.5 ), 0.17 );
      c = vec3( 0.80 ) * light + panel * 0.5;
    } else c = vec3( 0.62, 0.56, 0.48 ) * light;
  } else if ( t == to.z ) {
    float door = step( abs( h.x - 0.9 - r.z * 2.0 ), 0.5 ) * step( h.y, 2.1 );
    float shelf = step( h.y, 1.0 ) * step( 0.5, r.y );
    c = vec3( 0.80, 0.77, 0.72 ) * ( 1.0 - 0.3 * door ) * ( 1.0 - 0.2 * shelf ) * light;
  } else c = vec3( 0.74, 0.71, 0.66 ) * light;

  // Beds, desks and people stand as quiet shapes one or two metres inside.
  float z = 0.9 + r.z * 1.5;
  float s = z / d.z;
  if ( s < t ) {
    vec2 q = o.xy + d.xy * s;
    float cell = floor( q.x / 0.62 );
    float k = hash1( vec2( cell + id * 9.0, seed.y ) );
    float top = k > 0.90 ? 1.62 : k > 0.42 ? 0.45 + k * 0.6 : 0.0;
    float slim = k > 0.90 ? step( abs( fract( q.x / 0.62 ) - 0.5 ), 0.27 ) : 1.0;
    c = mix( c, vec3( 0.34, 0.31, 0.28 ), step( q.y, top ) * slim );
  }
  // Curtains hang right behind the glass, drawn over part of the bay.
  float drawn = r.y < 0.42 ? W * ( 0.18 + r.x * 0.5 ) : 0.0;
  float side = r.z > 0.5 ? o.x : W - o.x;
  float fold = 0.82 + 0.18 * sin( o.x * 34.0 );
  c = mix( c, vec3( 0.86, 0.84, 0.79 ) * fold * ( 0.7 + 0.2 * o.y / H ), step( side, drawn ) );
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
  float frame = bar( abs( fract( across + 0.5 ) - 0.5 ) * 1.33333, 0.014, px.x );
  frame = max( frame, bar( abs( vPlace.y - 0.95 ), 0.012, px.y ) );
  frame = max( frame, bar( min( vPlace.y, vStorey - vPlace.y ), 0.035, px.y ) );
  frame *= upright;
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.36, 0.34, 0.31 ), frame );`);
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

/**
 * The white net of the rear facade: wires 14 mm thick, 50 mm apart across and 134 mm up, drawn per pixel. Where they
 * are finer than a pixel they blend into a veil of the same density, so the net never shimmers.
 */
function patchNet(shader) {
  worldVarying(shader);
  shader.vertexShader = `attribute vec2 net;\nvarying vec2 vNet;\n${shader.vertexShader}`;
  after(shader, 'vertexShader', 'begin_vertex', 'vNet = net;');
  shader.fragmentShader = `varying vec2 vNet;
float wire( float at, float gap, float r ) {
  float px = max( fwidth( at ), 1e-5 );
  float near = clamp( ( r - abs( fract( at / gap + 0.5 ) - 0.5 ) * gap ) / px + 0.5, 0.0, 1.0 ) * min( 1.0, 2.0 * r / px );
  return mix( near, 2.0 * r / gap, smoothstep( 0.3, 0.7, px / gap ) );
}
${shader.fragmentShader}`;
  after(shader, 'fragmentShader', 'color_fragment', `
  if ( vNet.y > 0.5 ) {
    float across = wire( vNet.x, 0.05, 0.007 );
    float up = wire( vWorld.y, 0.134, 0.007 );
    diffuseColor = vec4( 0.91, 0.90, 0.86, 1.0 - ( 1.0 - across ) * ( 1.0 - up ) );
  }`);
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
  // Crowns shade themselves; this brings them back to the tone they are given.
  const LEAF_LIFT = new THREE.Color().setScalar(1.55);
  const ground = { map: { value: null }, box: { value: new THREE.Vector4(0, 0, 1, 1) } };
  const opacities = { value: new Array(MAX_FLOORS).fill(1) };

  const surface = (name, ...patches) =>
    build(new THREE.MeshLambertMaterial({ vertexColors: true }), `surface-${name}`, patchSurface(layers), ...patches);
  const glass = (name, color, emissiveIntensity, ...patches) =>
    build(
      new THREE.MeshStandardMaterial({
        color, emissive: 0xffffff, emissiveIntensity, roughness: 0.08, metalness: 0,
        envMap: reflections, envMapIntensity: 1.25,
      }),
      `glass-${name}`, patchGlass, ...patches
    );
  const leaf = (name, ...patches) =>
    build(new THREE.MeshLambertMaterial({ color: LEAF_LIFT, map: leafMap, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true }), `leaf-${name}`, patchLeaf, ...patches);

  const solid = patchFloors(opacities, 'solid');
  const building = {
    solid: { surface: surface('solid', solid), glass: glass('solid', 0x8a9499, 0.42, solid), leaf: leaf('solid', solid) },
    clear: setSeeThrough(build(new THREE.MeshLambertMaterial({ color: 0xdfe8ec, opacity: 0.3 }), 'clear', patchNet, patchFloors(opacities, 'clear')), true),
    depth: floorDepth(opacities, 'depth', {}),
    leafDepth: floorDepth(opacities, 'leaf-depth', { map: leafMap, alphaTest: 0.4, side: THREE.DoubleSide }),
  };

  const site = {
    surface: surface('site', patchSite),
    ground: surface('ground', patchGround(ground), patchSite),
    // Context buildings stay matte white, so the hospital remains the subject.
    glass: glass('site', 0x9aa4a8, 0.3, patchSite),
    water: build(
      new THREE.MeshStandardMaterial({ color: 0xa9bcc0, roughness: 0.08, metalness: 0, envMap: reflections, envMapIntensity: 1.1 }),
      'water', patchSite
    ),
    leaf: leaf('site', patchSite),
    palm: build(new THREE.MeshLambertMaterial({ color: LEAF_LIFT, side: THREE.DoubleSide, vertexColors: true }), 'plain', patchSite),
    /** Neighbouring blocks: plain matte white. */
    house: build(new THREE.MeshLambertMaterial({ color: 0xf4f3ef }), 'plain', patchSite),
  };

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

  return { building, site, ground, textures, opacities: opacities.value, paint, samples };
}
