/** Late-afternoon sky over Mijen, also used as the reflection environment. */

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

/** Low western sun: rakes along the street facade and leaves the ambulance side in cool shade. */
export const SUN_DIRECTION = direction(288, 21);

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
  // On the far plane: drawn last, the sky only shades the pixels nothing else covers.
  gl_Position.z = gl_Position.w * 0.999999;
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uSun;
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
  float toSun = dot( flatDir, normalize( uSun.xz ) ) * 0.5 + 0.5;

  if ( h < -0.17 ) { gl_FragColor = vec4( 0.010, 0.022, 0.036, 0.0 ); return; }

  vec3 zenith = vec3( 0.014, 0.042, 0.110 );
  vec3 middle = vec3( 0.085, 0.160, 0.275 );
  vec3 low = mix( vec3( 0.400, 0.255, 0.165 ), vec3( 0.950, 0.440, 0.150 ), pow( toSun, 1.6 ) );

  vec3 col = mix( low, middle, smoothstep( 0.0, 0.20, h ) );
  col = mix( col, zenith, smoothstep( 0.16, 0.85, h ) );
  col += vec3( 1.0, 0.52, 0.20 ) * pow( max( dot( d, uSun ), 0.0 ), 18.0 ) * 0.55;

  // Thin stretched cloud, lit from below on the sunset side.
  vec2 plane = d.xz / max( h + 0.10, 0.05 );
  float cloud = smoothstep( 0.50, 0.82, fbm( plane * vec2( 0.9, 2.1 ) ) ) * smoothstep( 0.02, 0.16, h );
  col = mix( col, mix( vec3( 0.30, 0.27, 0.32 ), vec3( 0.95, 0.52, 0.30 ), toSun ), cloud * 0.45 );

  // Mount Ungaran stands to the south, about seven degrees high seen from Mijen.
  float az = atan( dot( flatDir, vec2( -uSouth.z, uSouth.x ) ), dot( flatDir, uSouth.xz ) );
  float ridge = 0.112 * exp( -pow( abs( az + 0.03 ) / 0.23, 1.35 ) ) + 0.052 * exp( -pow( ( az - 0.34 ) / 0.17, 2.0 ) );
  ridge += 0.010 * noise( vec2( az * 26.0, 3.0 ) ) + 0.004 * noise( vec2( az * 90.0, 9.0 ) );
  vec3 haze = mix( low, vec3( 0.150, 0.190, 0.280 ), 0.72 );
  col = mix( col, mix( low * 0.85, haze, smoothstep( 0.0, 0.07, h ) ), 1.0 - smoothstep( ridge - 0.0015, ridge + 0.0015, h ) );

  // Below the horizon: dark, so X-ray mode keeps its contrast.
  col = mix( col, vec3( 0.010, 0.022, 0.036 ), smoothstep( 0.0, -0.16, h ) );
  col += ( hash( gl_FragCoord.xy ) - 0.5 ) * 0.006;

  // Alpha holds a floor number in the compositor; the sky belongs to none.
  gl_FragColor = vec4( max( col, 0.0 ), 0.0 );
}`;

export function createSky(radius) {
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.ShaderMaterial({
      uniforms: { uSun: { value: SUN_DIRECTION }, uSouth: { value: NORTH.clone().negate() } },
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
  const ground = new THREE.Mesh(new THREE.CircleGeometry(49, 32), new THREE.MeshBasicMaterial({ color: 0x3a352f }));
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
