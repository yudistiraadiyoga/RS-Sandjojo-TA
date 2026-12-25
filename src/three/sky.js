/** Pale, hazy daylight sky over Mijen, also used as the reflection environment. */

import * as THREE from 'three';

/**
 * True north in model axes, measured from the north arrow on the site plans: the long street
 * facade (-z) faces north-west and the ambulance side (+x) north-east.
 */
export const NORTH = new THREE.Vector3(0.654, 0, -0.757);
const EAST = new THREE.Vector3(0.757, 0, 0.654);

/** Unit vector for a compass bearing and a height above the horizon, both in degrees. */
export function direction(bearing, elevation) {
  const b = THREE.MathUtils.degToRad(bearing);
  const e = THREE.MathUtils.degToRad(elevation);
  return new THREE.Vector3()
    .addScaledVector(NORTH, Math.cos(b) * Math.cos(e))
    .addScaledVector(EAST, Math.sin(b) * Math.cos(e))
    .setY(Math.sin(e))
    .normalize();
}

/** High and slightly to the west, so the street facade is lit and shadows stay short. */
export const SUN_DIRECTION = direction(302, 47);

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  // On the far plane: drawn last, the sky only shades the pixels nothing else covers.
  gl_Position.z = gl_Position.w * 0.999999;
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uSouth;
varying vec3 vDir;

float hash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float noise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hash( i ), hash( i + vec2( 1.0, 0.0 ) ), f.x ),
              mix( hash( i + vec2( 0.0, 1.0 ) ), hash( i + 1.0 ), f.x ), f.y );
}
float fbm( vec2 p ) {
  return noise( p ) * 0.5 + noise( p * 2.1 ) * 0.27 + noise( p * 4.3 ) * 0.15 + noise( p * 8.9 ) * 0.08;
}

void main() {
  vec3 d = normalize( vDir );
  float h = d.y;
  vec2 flatDir = normalize( d.xz + 1e-5 );
  // #F3F5F7 overhead, #E8ECEF along the horizon.
  vec3 zenith = vec3( 0.896, 0.913, 0.930 );
  vec3 low = vec3( 0.807, 0.839, 0.863 );
  vec3 col = mix( low, zenith, smoothstep( 0.0, 0.34, h ) );
  // Broad, barely visible cloud.
  vec2 plane = d.xz / max( h + 0.16, 0.06 );
  float cloud = smoothstep( 0.42, 0.86, fbm( plane * vec2( 0.5, 0.9 ) ) ) * smoothstep( 0.03, 0.3, h );
  col = mix( col, vec3( 0.955, 0.960, 0.965 ), cloud * 0.6 );

  // Mount Ungaran stands to the south, about seven degrees high seen from Mijen.
  float az = atan( dot( flatDir, vec2( -uSouth.z, uSouth.x ) ), dot( flatDir, uSouth.xz ) );
  float ridge = 0.112 * exp( -pow( abs( az + 0.03 ) / 0.23, 1.35 ) ) + 0.052 * exp( -pow( ( az - 0.34 ) / 0.17, 2.0 ) );
  ridge += 0.006 * noise( vec2( az * 26.0, 3.0 ) );
  vec3 far = mix( low, vec3( 0.690, 0.735, 0.770 ), smoothstep( 0.0, 0.10, h ) );
  col = mix( col, far, 1.0 - smoothstep( ridge - 0.0015, ridge + 0.0015, h ) );

  // Alpha holds a floor number in the compositor; the sky belongs to none.
  gl_FragColor = vec4( col, 0.0 );
}`;

export function createSky(radius) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { uSouth: { value: NORTH.clone().negate() } },
      vertexShader,
      fragmentShader,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );
  sky.renderOrder = 10;
  sky.frustumCulled = false;
  return sky;
}

/** Prefiltered reflections of that same sky, so glass mirrors what stands around it. */
export function createEnvironmentMap(renderer) {
  const scene = new THREE.Scene();
  const sky = createSky(50);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: 0xd5d1c8 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -2.5;
  scene.add(sky, ground);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const { texture } = pmrem.fromScene(scene, 0.01, 0.1, 100);
  pmrem.dispose();
  [sky, ground].forEach((m) => {
    m.geometry.dispose();
    m.material.dispose();
  });
  return texture;
}
