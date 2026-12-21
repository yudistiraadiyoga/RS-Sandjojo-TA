/**
 * Two grades of the soft shadow filter of three.js, switched by a uniform instead of a second set
 * of shaders. The full one reads the shadow map 16 times per pixel, half of the cost of a moving
 * frame on integrated graphics; four reads look the same while the picture moves.
 */

import * as THREE from 'three';

/** 1 for a picture at rest, 0 while the camera moves. */
export const fineShadow = { value: 1 };

const chunk = (name, from, to) => {
  const source = THREE.ShaderChunk[name];
  if (source.search(from) < 0) throw new Error(`three.js changed its ${name} shader`);
  THREE.ShaderChunk[name] = source.replace(from, to);
};

chunk('shadowmap_pars_fragment', /float texture2DCompare\(/, 'uniform float uFineShadow;\n\tfloat texture2DCompare(');
chunk(
  'shadowmap_pars_fragment',
  /uv -= f \* texelSize;\s*shadow = \(/,
  `uv -= f * texelSize;

			if ( uFineShadow < 0.5 ) shadow = mix(
				mix( texture2DCompare( shadowMap, uv, shadowCoord.z ), texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ), f.x ),
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ), texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ), f.x ),
				f.y
			);
			else shadow = (`
);
// Faces turned away from the sun are dark anyway.
chunk(
  'lights_fragment_begin',
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap/,
  'directLight.color *= ( receiveShadow && dot( geometryNormal, directLight.direction ) > 0.0 ) ? getShadow( directionalShadowMap'
);
