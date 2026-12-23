/**
 * Traffic, people and birds. They are drawn in every frame into a picture of their own, which the
 * compositor lays over the building and its site. That costly part stays untouched while the camera
 * rests; its depth hides whatever is behind a wall or a tree.
 */

import * as THREE from 'three';
import { FIGURES } from './figures.js';
import { SUN_DIRECTION } from './sky.js';
import { seeded } from './textures.js';
import { thereAndBack, timetable } from './timetable.js';
import { PAINT } from './vehicles.js';

/** Layer of everything that moves; lights have to be on it as well. */
export const LIVE_LAYER = 2;

const ROAD = 0.12;
const STRIDE = 1.5; // metres for two steps
// The day starts with the ambulance on its way in.
const FIRST_SECOND = 24;
const CLOTHES = [0xd9d3c7, 0x55707c, 0x93877a, 0xb39a78, 0x6f8b8a, 0x3f464e, 0xa3705a, 0xc7c9c6];
const COAT = 0xf1efe9;
const VAN = 0xf0eee8;

const sceneDepth = /* glsl */ `
uniform highp sampler2D uDepth;
uniform vec2 uScreen;
uniform vec2 uRange;
bool hidden( float distance ) {
  float seen = uRange.x * uRange.y / ( uRange.y - texture2D( uDepth, gl_FragCoord.xy / uScreen ).r * ( uRange.y - uRange.x ) );
  return distance > seen + 0.16 + seen * 0.0012;
}`;

/** Bends the legs and arms of walkers and the wings of birds. */
const pose = /* glsl */ `
attribute vec3 limb;
attribute vec4 motion;
vec3 posed( vec3 p ) {
  float a = limb.y * motion.y * sin( motion.x );
  float c = cos( a );
  float s = sin( a );
  vec2 d = p.xy - vec2( 0.0, limb.x );
  if ( limb.y != 0.0 ) p.xy = vec2( d.x * c - d.y * s, d.x * s + d.y * c ) + vec2( 0.0, limb.x );
  p.y += limb.z * abs( p.z ) * sin( motion.x );
  return p;
}`;

const swap = (shader, stage, chunk, code) => {
  shader[stage] = shader[stage].replace(`#include <${chunk}>`, code);
};

function solidMaterial(uniforms) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide });
  material.forceSinglePass = true;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `attribute vec3 look;\nattribute vec3 tone;\nvarying vec2 vShine;\n${pose}\n${shader.vertexShader}`;
    swap(shader, 'vertexShader', 'color_vertex', '#include <color_vertex>\nvColor.rgb *= mix( vec3( 1.0 ), tone, look.x );\nvShine = look.yz;');
    swap(shader, 'vertexShader', 'begin_vertex', 'vec3 transformed = posed( position );');
    shader.fragmentShader = `uniform float uTime;\nvarying vec2 vShine;\n${sceneDepth}\n${shader.fragmentShader}`;
    swap(shader, 'fragmentShader', 'clipping_planes_fragment', 'if ( hidden( vViewPosition.z ) ) discard;');
    swap(shader, 'fragmentShader', 'emissivemap_fragment', `
    float beacon = mix( 1.0, 0.25 + 0.75 * smoothstep( 0.2, 0.9, sin( uTime * 5.0 ) ), vShine.y );
    totalEmissiveRadiance += diffuseColor.rgb * vShine.x * beacon;`);
  };
  material.customProgramCacheKey = () => 'living';
  return material;
}

/** The figure laid flat along the sunlight, drawn only where the sun reaches the ground. */
function shadowMaterial(uniforms) {
  const material = new THREE.ShadowMaterial({ color: 0x0a1020 });
  // Overlapping parts darken the ground once.
  Object.assign(material, { stencilWrite: true, stencilFunc: THREE.EqualStencilFunc, stencilRef: 0, stencilZPass: THREE.IncrementStencilOp, depthWrite: false });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = `uniform vec3 uSun;\nvarying float vDistance;\n${pose}\n${shader.vertexShader}`;
    swap(shader, 'vertexShader', 'begin_vertex', 'vec3 transformed = posed( position );');
    swap(shader, 'vertexShader', 'project_vertex', `
    vec4 laid = instanceMatrix * vec4( transformed, 1.0 );
    laid.xz -= uSun.xz / uSun.y * ( laid.y - instanceMatrix[ 3 ].y );
    laid.y = instanceMatrix[ 3 ].y + 0.03;
    vec4 mvPosition = viewMatrix * laid;
    vDistance = - mvPosition.z;
    gl_Position = projectionMatrix * mvPosition;`);
    swap(shader, 'vertexShader', 'worldpos_vertex', 'vec4 worldPosition = laid;\ntransformedNormal = mat3( viewMatrix ) * vec3( 0.0, 1.0, 0.0 );');
    shader.fragmentShader = `varying float vDistance;\n${sceneDepth}\n${shader.fragmentShader}`
      .replace('opacity * ( 1.0 - getShadowMask() )', 'opacity * getShadowMask()')
      .replace('void main() {', 'void main() {\nif ( hidden( vDistance ) ) discard;');
  };
  material.customProgramCacheKey = () => 'living-shadow';
  return material;
}

function effectMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // Light adds, shade covers: both in one draw call.
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */ `
    attribute vec2 corner;
    attribute vec3 spread;
    attribute vec4 light;
    attribute float shade;
    varying vec2 vCorner;
    varying vec4 vLight;
    varying float vShade;
    varying float vDistance;
    void main() {
      vCorner = corner;
      vLight = light;
      vShade = shade;
      vec3 p = position;
      if ( spread.z > 0.5 ) p.xz += corner * spread.xy;
      vec4 mv = viewMatrix * instanceMatrix * vec4( p, 1.0 );
      float size = length( instanceMatrix[ 0 ].xyz );
      if ( spread.z < 0.5 ) {
        mv.xy += corner * spread.xy * size;
        // Lamps shine forward: seen from the side or from behind only a little is left.
        vec3 ahead = normalize( ( viewMatrix * instanceMatrix * vec4( position.x, 0.0, 0.0, 0.0 ) ).xyz + 1e-5 );
        vLight.rgb *= smoothstep( -0.1, 0.9, ahead.z );
        mv.z += 0.4;
      }
      vDistance = - mv.z;
      gl_Position = projectionMatrix * mv;
    }`,
    fragmentShader: /* glsl */ `
    uniform float uOpacity;
    varying vec2 vCorner;
    varying vec4 vLight;
    varying float vShade;
    varying float vDistance;
    ${sceneDepth}
    void main() {
      if ( hidden( vDistance ) ) discard;
      float r = length( vCorner );
      float soft = 1.0 - smoothstep( 0.0, 1.0, r );
      float mask = soft * soft;
      if ( vLight.a > 0.5 && vLight.a < 1.5 ) {
        // A beam widens and thins out ahead of the lamps.
        float ahead = vCorner.x * 0.5 + 0.5;
        float wide = mix( 0.35, 1.0, ahead );
        mask = smoothstep( 0.0, 0.12, ahead ) * pow( 1.0 - ahead, 1.6 ) * ( 1.0 - smoothstep( 0.2, 1.0, abs( vCorner.y ) / wide ) );
      }
      gl_FragColor = vec4( vLight.rgb * mask, vShade * ( 1.0 - smoothstep( 0.35, 1.0, r ) ) ) * uOpacity;
    }`,
  });
}

/**
 * @param {object} layout src/config/siteContext.js
 * @param {THREE.PerspectiveCamera} camera
 */
export function createLivingSite({ traffic, walks, people }, camera) {
  const group = new THREE.Group();
  group.name = 'Site_Living';
  const rand = seeded(909);
  const uniforms = {
    uDepth: { value: null }, uScreen: { value: new THREE.Vector2() }, uRange: { value: new THREE.Vector2(camera.near, camera.far) },
    uTime: { value: 0 }, uOpacity: { value: 1 }, uSun: { value: SUN_DIRECTION },
  };

  // Everyone and everything as { kind, tone, scale, move(t, out) }, where `move` fills
  // [x, z, heading, metres, speed, size, y].
  const cast = [];
  const shadows = [];
  const routes = Object.fromEntries(Object.entries(traffic.routes).map(([name, r]) => [name, timetable(r)]));
  traffic.trips.forEach(([kind, route, start], i) => {
    const { period } = traffic;
    cast.push({
      kind, scale: 1,
      tone: kind === 'ambulans' ? VAN : PAINT[(i * 5) % PAINT.length],
      move(t, out) {
        routes[route].at((((t - start) % period) + period) % period, out);
        out[6] = ROAD;
      },
    });
  });
  const dress = (role) => ({
    kind: role === 'pengunjung' ? 'pengunjung' : 'medis',
    tone: role === 'pengunjung' ? CLOTHES[Math.floor(rand() * CLOTHES.length)] : COAT,
    scale: 0.94 + rand() * 0.11,
  });
  walks.forEach(({ path, y, people: roles }) => {
    const ends = [path[0], path.at(-1)].map((at) => ({ at, wait: 2.5 }));
    roles.forEach((role, i) => {
      const walk = timetable({
        path: thereAndBack(path, 0.8 + rand() * 0.3), speed: 1.05 + rand() * 0.3, corner: 0.7, radius: 0.5, loop: true, stops: ends, brake: 0.9,
      });
      const start = ((i + rand() * 0.6) / roles.length) * walk.duration;
      cast.push({
        ...dress(role),
        move(t, out) {
          walk.at(t + start, out);
          out[6] = y;
        },
      });
    });
  });
  people.forEach(([x, z, y = 0.16], i) => {
    const turn = rand() * Math.PI * 2;
    cast.push({
      ...dress(i % 4 === 1 ? 'medis' : 'pengunjung'),
      move(_, out) {
        out.set([x, z, turn, 0, 0, 1, y]);
      },
    });
  });
  for (let i = 0; i < 9; i += 1) {
    const [lag, side, up] = [i * 0.021 + rand() * 0.02, (rand() - 0.5) * 16, rand() * 7];
    cast.push({
      kind: 'burung', tone: 0xffffff, scale: 1.5,
      move(t, out) {
        // One slow oval round the site, high above the roof.
        const a = t * 0.052 - lag * 6;
        const x = 20 + Math.cos(a) * (150 + side);
        const z = 40 + Math.sin(a) * (110 + side);
        out.set([x, z, Math.atan2(-Math.cos(a) * 110, -Math.sin(a) * 150), t * 1.1 + i * 0.9, 1, 1, 62 + up + Math.sin(t * 0.3 + i) * 1.4]);
      },
    });
  }

  const [solid, shadow, effect] = [solidMaterial(uniforms), shadowMaterial(uniforms), effectMaterial(uniforms)];
  const crowds = Object.entries(FIGURES).map(([kind, { shape, effects }]) => {
    const members = cast.filter((c) => c.kind === kind);
    const n = members.length;
    const geometry = shape();
    const tones = new Float32Array(members.flatMap((m) => new THREE.Color(m.tone).toArray()));
    geometry.setAttribute('tone', new THREE.InstancedBufferAttribute(tones, 3));
    const motion = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    motion.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('motion', motion);
    const body = new THREE.InstancedMesh(geometry, solid, n);
    body.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    body.receiveShadow = true;
    body.renderOrder = 2;
    const add = (mesh, order) => {
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      mesh.layers.set(LIVE_LAYER);
      group.add(mesh);
    };
    add(body, 2);
    if (effects) {
      [[effects(), effect, 0], [geometry, shadow, 1]].forEach(([g, material, order]) => {
        const mesh = new THREE.InstancedMesh(g, material, 0);
        // All three follow the same places.
        mesh.instanceMatrix = body.instanceMatrix;
        mesh.count = n;
        mesh.receiveShadow = true;
        add(mesh, order);
        if (material === shadow) shadows.push(mesh);
      });
    }
    return { members, body, motion };
  });

  const at = new Float32Array(7);
  const o = new THREE.Object3D();
  let time = FIRST_SECOND;

  return {
    group,
    step(dt) {
      time += dt;
      uniforms.uTime.value = time;
      crowds.forEach(({ members, body, motion }) => {
        members.forEach((m, i) => {
          m.move(time, at);
          o.position.set(at[0], at[6], at[1]);
          o.rotation.y = at[2];
          o.scale.setScalar(Math.max(1e-4, at[5] * m.scale));
          o.updateMatrix();
          body.setMatrixAt(i, o.matrix);
          motion.setXY(i, m.kind === 'burung' ? at[3] * 5 : (at[3] / STRIDE) * Math.PI * 2, Math.min(1, at[4] / 1.1));
        });
        body.instanceMatrix.needsUpdate = true;
        motion.needsUpdate = true;
      });
    },
    /** Fades along with the site in X-ray mode. */
    setOpacity(value) {
      // Bright paint stands out more than the ground it drives on, so it fades further.
      const share = value ** 1.6;
      solid.opacity = share;
      shadow.opacity = 0.5 * share;
      uniforms.uOpacity.value = share;
    },
    /** Draws on a clear ground, leaving out whatever stands behind something nearer in `depth`. */
    draw(renderer, scene, depth, target, { quick }) {
      // Thin shadows are lost in the smaller picture of a moving camera anyway.
      shadows.forEach((mesh) => {
        mesh.visible = !quick;
      });
      uniforms.uDepth.value = depth;
      uniforms.uScreen.value.set(target.width, target.height);
      renderer.setRenderTarget(target);
      renderer.setClearAlpha(0);
      camera.layers.set(LIVE_LAYER);
      renderer.render(scene, camera);
      camera.layers.set(0);
      renderer.setClearAlpha(1);
    },
  };
}
