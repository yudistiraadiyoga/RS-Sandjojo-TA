/**
 * Two grades of the soft shadow filter of three.js, switched by a uniform instead of a second set
 * of shaders. The full one reads the shadow map 16 times per pixel. A moving frame reads it twice,
 * at spots that change from frame to frame, and the compositor averages the frames.
 */

import * as THREE from 'three';

/** 1 for a picture at rest, 0 while the camera moves. */
export const fineShadow = { value: 1 };
/** Turns the pattern of shadow reads, 0 to 1, in every moving frame. */
export const shadowTurn = { value: 0 };

const chunk = (name, from, to) => {
  const source = THREE.ShaderChunk[name];
  if (source.search(from) < 0) throw new Error(`three.js changed its ${name} shader`);
  THREE.ShaderChunk[name] = source.replace(from, to);
};

chunk('shadowmap_pars_fragment', /float texture2DCompare\(/, 'uniform float uFineShadow;\n\tuniform float uShadowTurn;\n\tfloat texture2DCompare(');
chunk(
  'shadowmap_pars_fragment',
  /uv -= f \* texelSize;\s*shadow = \(/,
  `uv -= f * texelSize;

			if ( uFineShadow < 0.5 ) {
				float spin = 6.2831853 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) + uShadowTurn );
				vec2 away = vec2( cos( spin ), sin( spin ) ) * texelSize;
				vec2 centre = shadowCoord.xy;
				shadow = 0.5 * ( texture2DCompare( shadowMap, centre + away * 1.1, shadowCoord.z ) + texture2DCompare( shadowMap, centre - away * 0.5, shadowCoord.z ) );
			}
			else shadow = (`
);
// Faces turned away from the sun are dark anyway.
chunk(
  'lights_fragment_begin',
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap/,
  'directLight.color *= ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap'
);
