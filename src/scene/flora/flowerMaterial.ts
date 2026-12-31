import * as THREE from 'three'
import { gardenUniforms } from '../uniforms'
import { MASK_EXTENT, nightLightShared } from '../world/HeartTerrain'

/**
 * Custom botanical shader extending MeshStandardMaterial:
 * - Per-instance petal coloring via instanceColor masked by aTint (stems/leaves stay green)
 * - Per-instance dynamic bloom unfurling (`aBloom` in [0..1.15]) rotating petal vertices around `aPivot`
 * - Coherent wind sway matching GrassField.tsx (`uWindDir`, `uWindStrength`) + subtle petal tremor
 * - Gentle visitor stem parting near `uPlayer`
 * - Soft grazing Fresnel rim + painted top-down night lightmap (`uNightMap`) + subtle inner night glow
 */
export function createFlowerMaterial(windAmp = 1.0, nightGlow = 0.25): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.56,
    metalness: 0.02,
  })

  const E = MASK_EXTENT.toFixed(1)

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = gardenUniforms.uTime
    shader.uniforms.uPlayer = gardenUniforms.uPlayer
    shader.uniforms.uWindDir = gardenUniforms.uWindDir
    shader.uniforms.uWindStrength = gardenUniforms.uWindStrength
    shader.uniforms.uNightMap = nightLightShared.uNightMap
    shader.uniforms.uWindAmp = { value: windAmp }
    shader.uniforms.uNightGlow = { value: nightGlow }

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float aPart;
        attribute float aTint;
        attribute vec3 aPivot;
        attribute float aBloom;
        uniform float uTime;
        uniform vec3 uPlayer;
        uniform vec2 uWindDir;
        uniform float uWindStrength;
        uniform float uWindAmp;
        varying float vPart;
        varying float vBloom;
        varying vec3 vFlowerWorld;`,
      )
      .replace(
        '#include <color_vertex>',
        `vColor *= 0.0;
        vColor += 1.0;
        #ifdef USE_COLOR
          vColor.rgb *= color.rgb;
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, aTint);
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPart = aPart;
        vBloom = aBloom;

        // 1. Dynamic bloom unfolding on petals (aPart == 1.0)
        if (aPart > 0.5 && aPart < 1.5) {
          vec3 rel = transformed - aPivot;
          float rXZ = length(rel.xz);
          if (rXZ > 0.002) {
            // Closed bud (aBloom=0) curls upward & inward; open bloom (aBloom=1) flares gracefully
            float openDelta = (1.0 - clamp(aBloom, 0.0, 1.15)) * 0.78;
            float c = cos(openDelta);
            float s = sin(openDelta);
            vec2 radialDir = rel.xz / rXZ;
            float newR = rXZ * c - rel.y * s;
            float newY = rXZ * s + rel.y * c;
            float scaleF = mix(0.74, 1.0 + max(0.0, aBloom - 1.0) * 0.35, min(aBloom, 1.0));
            rel = vec3(radialDir.x * newR, newY, radialDir.y * newR) * scaleF;
            transformed = aPivot + rel;
          }
        }

        // 2. Coherent world-space wind wave + petal flutter + visitor parting
        #ifdef USE_INSTANCING
          vec3 ip = instanceMatrix[3].xyz;
        #else
          vec3 ip = vec3(0.0);
        #endif

        float h = max(0.0, transformed.y);
        float bendW = h * h;
        float along = dot(ip.xz, uWindDir);
        float crossW = dot(ip.xz, vec2(-uWindDir.y, uWindDir.x));
        float wave = 0.55 * sin(uTime * 1.6 - along * 0.38 + crossW * 0.14) + 0.45 * sin(uTime * 2.9 - along * 0.72 + 1.1);
        float gust = (0.55 + 0.45 * wave) * uWindStrength * uWindAmp;

        vec3 worldOffset = vec3(uWindDir.x * gust * 0.075 * bendW, -abs(gust) * 0.015 * bendW, uWindDir.y * gust * 0.075 * bendW);
        if (aPart > 0.5 && aPart < 1.5) {
          worldOffset.y += sin(uTime * 3.1 + ip.x * 2.1 + transformed.x * 12.0) * 0.008 * uWindStrength;
        }

        vec2 away = ip.xz - uPlayer.xz;
        float pDist = length(away);
        float push = (1.0 - smoothstep(0.25, 1.25, pDist)) * h;
        worldOffset.xz += normalize(away + 1e-4) * push * 0.28;

        #ifdef USE_INSTANCING
          float invScale2 = 1.0 / max(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), 0.0001);
          transformed += transpose(mat3(instanceMatrix)) * worldOffset * invScale2;
          vFlowerWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          transformed += worldOffset;
          vFlowerWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D uNightMap;
        uniform float uNightGlow;
        varying float vPart;
        varying float vBloom;
        varying vec3 vFlowerWorld;`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        vec2 nUv = clamp((vFlowerWorld.xz + ${E}) / (2.0 * ${E}), 0.0, 1.0);
        nUv.y = 1.0 - nUv.y;
        vec3 nLight = texture2D(uNightMap, nUv).rgb;
        totalEmissiveRadiance += diffuseColor.rgb * nLight * 1.1;

        if (vPart > 0.5) {
          float ndv = abs(dot(normalize(normal), normalize(vViewPosition)));
          float fresnel = pow(1.0 - clamp(ndv, 0.0, 1.0), 2.5);
          float bloomBoost = 0.65 + 0.55 * clamp(vBloom, 0.0, 1.2);
          float isCore = step(1.5, vPart);
          totalEmissiveRadiance += diffuseColor.rgb * (uNightGlow * bloomBoost + fresnel * 0.28 + isCore * 0.18);
        }`,
      )
  }

  mat.customProgramCacheKey = () => `garden-flower-v1-${windAmp.toFixed(2)}-${nightGlow.toFixed(2)}`
  return mat
}
