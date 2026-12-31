import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { heartSDF, heightAt, mulberry32 } from '../../data/gardenLayout'
import { useGardenStore } from '../../state/gardenStore'
import { gardenUniforms } from '../uniforms'

const COUNTS = { high: 320, medium: 180, low: 85 }

/**
 * Glowing nocturnal fireflies:
 * - Half clustered organically over the heart flower beds
 * - Half anchored in a soft aura around the visitor's current position so fireflies
 *   always drift nearby while exploring
 */
export default function Fireflies() {
  const quality = useGardenStore((s) => s.quality)
  const count = COUNTS[quality]

  const { geometry, material } = useMemo(() => {
    const rand = mulberry32(7711)
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    const size = new Float32Array(count)
    const mode = new Float32Array(count) // 0 = garden bed cluster, 1 = player-relative ring

    const bedCount = Math.floor(count * 0.62)
    let placed = 0
    for (let attempt = 0; attempt < 2000 && placed < bedCount; attempt++) {
      const x = (rand() - 0.5) * 52
      const z = (rand() - 0.5) * 52
      const sd = heartSDF(x, z)
      if (sd > 1.2) continue
      const y = heightAt(x, z) + 0.35 + rand() * 1.9
      pos.set([x, y, z], placed * 3)
      seed[placed] = rand() * 100
      size[placed] = 0.7 + rand() * 0.9
      mode[placed] = 0
      placed++
    }

    // Fill remainder as player-relative fireflies
    for (let i = placed; i < count; i++) {
      const a = rand() * Math.PI * 2
      const r = 1.6 + Math.sqrt(rand()) * 11.5
      pos.set([Math.cos(a) * r, 0.35 + rand() * 1.8, Math.sin(a) * r], i * 3)
      seed[i] = rand() * 100
      size[i] = 0.75 + rand() * 0.85
      mode[i] = 1
    }

    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aMode', new THREE.BufferAttribute(mode, 1))

    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: gardenUniforms.uTime,
        uPlayer: gardenUniforms.uPlayer,
        uWindDir: gardenUniforms.uWindDir,
        uWindStrength: gardenUniforms.uWindStrength,
      },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        attribute float aSize;
        attribute float aMode;
        uniform float uTime;
        uniform vec3 uPlayer;
        uniform vec2 uWindDir;
        uniform float uWindStrength;
        varying float vBlink;
        varying float vSeed;

        void main() {
          vec3 base = position;
          if (aMode > 0.5) {
            base.x += uPlayer.x;
            base.z += uPlayer.z;
            base.y += max(0.0, uPlayer.y - 1.5);
          }

          // Organic lazy figure-8 drift + subtle advection with coherent wind
          float t = uTime * 0.45 + aSeed;
          vec3 drift = vec3(
            sin(t * 0.9 + aSeed) * 0.85 + cos(t * 0.41) * 0.45,
            sin(t * 1.25 + aSeed * 1.7) * 0.38,
            cos(t * 0.82 + aSeed * 0.6) * 0.85 + sin(t * 0.37) * 0.45
          );
          drift.xz += uWindDir * sin(uTime * 0.35 + aSeed) * 0.45 * uWindStrength;

          vec3 worldPos = base + drift;
          float pulse = 0.5 + 0.5 * sin(uTime * (1.4 + mod(aSeed, 1.3)) + aSeed * 4.3);
          vBlink = 0.08 + 0.92 * pow(pulse, 2.6);
          vSeed = aSeed;

          vec4 mv = modelViewMatrix * vec4(worldPos, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp((76.0 * aSize) / max(-mv.z, 0.5), 2.5, 22.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vBlink;
        varying float vSeed;

        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float core = exp(-d * d * 18.0);
          float halo = exp(-d * d * 3.8) * 0.55;
          float a = (core + halo) * vBlink;

          // Subtle variation between warm chartreuse-gold and soft honey-amber
          vec3 colA = vec3(0.84, 1.0, 0.46);
          vec3 colB = vec3(1.0, 0.82, 0.48);
          vec3 col = mix(colA, colB, fract(vSeed * 0.37));
          gl_FragColor = vec4(col * 1.85 * a, a);
        }
      `,
    })

    return { geometry: g, material: m }
  }, [count])

  useEffect(() => {
    return () => {
      geometry.dispose()
      material.dispose()
    }
  }, [geometry, material])

  return <points geometry={geometry} material={material} frustumCulled={false} />
}
