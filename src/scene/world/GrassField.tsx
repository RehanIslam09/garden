import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useGardenStore } from '../../state/gardenStore'
import { gardenUniforms } from '../uniforms'
import { MASK_EXTENT, getGroundMask, nightLightShared } from './HeartTerrain'

const SETTINGS = {
  high: { cell: 0.2, radius: 17 },
  medium: { cell: 0.24, radius: 14 },
  low: { cell: 0.31, radius: 11 },
}

const _camDir = new THREE.Vector3()

/**
 * 100% GPU instanced grass blades following the camera on a snapped grid.
 * Masked seamlessly around stone walkways and the central clearing using the ground mask,
 * culled behind the camera in vertex shader, bent coherently by wind, and parted by the visitor.
 */
export default function GrassField() {
  const quality = useGardenStore((s) => s.quality)
  const { cell, radius } = SETTINGS[quality]
  const side = Math.ceil((radius * 2) / cell)

  const { mesh, uniforms } = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry()
    // 5-vertex curved tapered blade (3 triangles instead of 5): x in [-0.5, 0.5], y in [0, 1]
    const v = [-0.5, 0, 0.5, 0, -0.32, 0.48, 0.32, 0.48, 0, 1]
    const pos: number[] = []
    for (let i = 0; i < v.length; i += 2) pos.push(v[i], v[i + 1], 0)
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0), 3))
    g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4])
    g.instanceCount = side * side

    const u = {
      uCenter: { value: new THREE.Vector2() },
      uCam: { value: new THREE.Vector2() },
      uCamDir: { value: new THREE.Vector2(0, -1) },
      uCell: { value: cell },
      uN: { value: side },
      uRadius: { value: radius },
      uMask: { value: getGroundMask() },
      uNightMap: nightLightShared.uNightMap,
      uTime: gardenUniforms.uTime,
      uPlayer: gardenUniforms.uPlayer,
      uWindDir: gardenUniforms.uWindDir,
      uWindStrength: gardenUniforms.uWindStrength,
    }

    const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
    const E = MASK_EXTENT.toFixed(1)

    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u)
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform vec2 uCenter;
          uniform vec2 uCam;
          uniform vec2 uCamDir;
          uniform float uCell;
          uniform float uN;
          uniform float uRadius;
          uniform float uTime;
          uniform vec3 uPlayer;
          uniform vec2 uWindDir;
          uniform float uWindStrength;
          uniform sampler2D uMask;
          varying float vH;
          varying float vTone;
          varying vec3 vGrassWorld;

          float hash12(vec2 p) {
            vec3 p3 = fract(vec3(p.xyx) * 0.1031);
            p3 += dot(p3, p3.yzx + 33.33);
            return fract((p3.x + p3.y) * p3.z);
          }

          float approxHeight(vec2 p) {
            float rClear = length(p - vec2(0.0, 1.5));
            float clearFlat = smoothstep(3.6, 8.5, rClear);
            float rolling = sin(p.x * 0.085 + 0.4) * cos(p.y * 0.075 - 0.3) * 0.48 + sin(p.x * 0.19 - p.y * 0.14) * 0.14;
            return 0.35 + rolling * clearFlat;
          }`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `float n = uN;
          float fid = float(gl_InstanceID);
          vec2 cellId = vec2(mod(fid, n), floor(fid / n)) - n * 0.5;
          vec2 gp = (cellId + 0.5) * uCell + uCenter;
          vec2 p = gp + (vec2(hash12(gp), hash12(gp + 17.3)) - 0.5) * uCell;
          vec2 relCam = p - uCam;
          float dist = length(relCam);
          float keep = 0.0;
          float ca = 1.0, sa = 0.0;
          if (dist <= uRadius && (dist < 2.2 || dot(relCam, uCamDir) > -0.25 * dist)) {
            vec2 muv = clamp((p + ${E}) / (2.0 * ${E}), 0.0, 1.0);
            muv.y = 1.0 - muv.y;
            vec4 msk = texture2D(uMask, muv);
            float radial = 1.0 - smoothstep(uRadius * 0.62, uRadius, dist);
            keep = (1.0 - smoothstep(0.18, 0.55, msk.r)) * (1.0 - msk.g * 0.65) * radial;
          }
          if (keep > 0.02) {
            float ang = hash12(p * 3.1) * 6.2831;
            ca = cos(ang);
            sa = sin(ang);
          }
          vec3 objectNormal = normalize(vec3(sa * 0.35, 1.0, ca * 0.35));`,
        )
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed;
          if (keep <= 0.02) {
            transformed = vec3(uCam.x, -50.0, uCam.y);
            vH = 0.0;
            vTone = 0.0;
            vGrassWorld = transformed;
          } else {
            float h = (0.16 + 0.24 * hash12(p * 1.7)) * keep;
            float w = 0.029 + 0.015 * hash12(p * 2.3);
            vec3 local = vec3(position.x * w, position.y * h, 0.0);
            local.z += (0.25 + 0.45 * hash12(p * 5.3)) * position.y * position.y * h;
            local = vec3(local.x * ca - local.z * sa, local.y, local.x * sa + local.z * ca);

            float along = dot(p, uWindDir);
            float crossW = dot(p, vec2(-uWindDir.y, uWindDir.x));
            float wave = 0.55 * sin(uTime * 1.6 - along * 0.38 + crossW * 0.14) + 0.45 * sin(uTime * 2.9 - along * 0.72 + 1.1);
            float gust = (0.65 + 0.45 * wave) * uWindStrength;
            local.xz += uWindDir * gust * position.y * position.y * h * 0.55;

            vec2 away = p - uPlayer.xz;
            float pDist = length(away);
            float push = (1.0 - smoothstep(0.25, 1.15, pDist)) * position.y * keep;
            local.xz += normalize(away + 1e-4) * push * 0.28;
            local.y -= push * 0.08;

            float groundY = approxHeight(p);
            transformed = vec3(p.x, groundY - 0.01, p.y) + local;
            vH = position.y;
            vTone = hash12(p * 7.7);
            vGrassWorld = transformed;
          }`,
        )

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying float vH;
          varying float vTone;
          varying vec3 vGrassWorld;
          uniform sampler2D uNightMap;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          vec3 baseCol = vec3(0.05, 0.11, 0.07);
          vec3 tipCol = mix(vec3(0.14, 0.29, 0.17), vec3(0.20, 0.34, 0.21), vTone);
          diffuseColor.rgb *= mix(baseCol, tipCol, smoothstep(0.0, 1.0, vH));`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec2 nUv = clamp((vGrassWorld.xz + ${E}) / (2.0 * ${E}), 0.0, 1.0);
          nUv.y = 1.0 - nUv.y;
          vec3 nLight = texture2D(uNightMap, nUv).rgb;
          totalEmissiveRadiance += diffuseColor.rgb * nLight * (0.65 + 0.55 * vH);`,
        )
    }
    m.customProgramCacheKey = () => `gpu-grass-v2-${quality}`

    const mesh = new THREE.Mesh(g, m)
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    return { mesh, uniforms: u }
  }, [cell, radius, side, quality])

  useEffect(() => {
    return () => {
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
    }
  }, [mesh])

  useFrame(({ camera }) => {
    const cx = camera.position.x
    const cz = camera.position.z
    camera.getWorldDirection(_camDir)
    uniforms.uCam.value.set(cx, cz)
    if (_camDir.x * _camDir.x + _camDir.z * _camDir.z > 1e-4) {
      uniforms.uCamDir.value.set(_camDir.x, _camDir.z).normalize()
    }
    uniforms.uCenter.value.set(Math.floor(cx / cell) * cell, Math.floor(cz / cell) * cell)
    mesh.geometry.instanceCount = camera.position.y > 26 ? 0 : side * side
  })

  return <primitive object={mesh} />
}
