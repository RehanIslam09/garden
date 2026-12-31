import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { gardenUniforms } from '../uniforms'
import { useGardenStore } from '../../state/gardenStore'

const SKY_RADIUS = 360

/** Direction vector of the heart constellation in the northern sky (elevation ~33°, slightly east of Moon) */
export const HEART_CONSTELLATION_DIR = new THREE.Vector3(0.09, 0.54, -0.835).normalize()
export const HEART_CONSTELLATION_COS = Math.cos(0.24)

function projectSkyPoint(centerDir: THREE.Vector3, u: number, v: number, scale: number): THREE.Vector3 {
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), centerDir).normalize()
  const up = new THREE.Vector3().crossVectors(centerDir, right).normalize()
  return centerDir
    .clone()
    .addScaledVector(right, u * scale)
    .addScaledVector(up, v * scale)
    .normalize()
    .multiplyScalar(SKY_RADIUS)
}

interface ConstellationBuild {
  starPositions: Float32Array
  starSizes: Float32Array
  starIsHeart: Float32Array
  linePositions: Float32Array
  lineIsHeart: Float32Array
}

function buildConstellations(): ConstellationBuild {
  const starPos: number[] = []
  const starSizes: number[] = []
  const starIsHeart: number[] = []
  const linePos: number[] = []
  const lineIsHeart: number[] = []

  // 1. Hero Heart Constellation (Cor Noctis) — 14 crisp stars forming a graceful heart
  const heartN = 14
  const heartPts: THREE.Vector3[] = []
  for (let i = 0; i < heartN; i++) {
    const t = (i / heartN) * Math.PI * 2
    const hx = (16 * Math.pow(Math.sin(t), 3)) / 16
    const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16
    const pt = projectSkyPoint(HEART_CONSTELLATION_DIR, hx, hy, 0.165)
    heartPts.push(pt)
    starPos.push(pt.x, pt.y, pt.z)
    // Top cleft and bottom tip stars shine slightly brighter
    starSizes.push(i === 0 || i === heartN / 2 ? 1.45 : 1.05)
    starIsHeart.push(1)
  }
  for (let i = 0; i < heartN; i++) {
    const a = heartPts[i]
    const b = heartPts[(i + 1) % heartN]
    linePos.push(a.x, a.y, a.z, b.x, b.y, b.z)
    lineIsHeart.push(1, 1)
  }

  // 2. Companion Constellation West — "The Silver Crown" (Corona arc)
  const crownDir = new THREE.Vector3(-0.62, 0.56, -0.55).normalize()
  const crownCoords: [number, number][] = [
    [-0.95, 0.2],
    [-0.6, -0.15],
    [-0.2, -0.32],
    [0.22, -0.28],
    [0.62, -0.05],
    [0.92, 0.3],
  ]
  const crownPts = crownCoords.map(([u, v]) => {
    const p = projectSkyPoint(crownDir, u, v, 0.14)
    starPos.push(p.x, p.y, p.z)
    starSizes.push(0.95)
    starIsHeart.push(0)
    return p
  })
  for (let i = 0; i < crownPts.length - 1; i++) {
    linePos.push(crownPts[i].x, crownPts[i].y, crownPts[i].z, crownPts[i + 1].x, crownPts[i + 1].y, crownPts[i + 1].z)
    lineIsHeart.push(0, 0)
  }

  // 3. Companion Constellation East — "The Evening Lyre" (diamond + tail)
  const lyreDir = new THREE.Vector3(0.64, 0.52, -0.56).normalize()
  const lyreCoords: [number, number][] = [
    [0.0, 0.75],
    [-0.38, 0.2],
    [0.35, 0.22],
    [0.02, -0.35],
    [-0.25, -0.85],
  ]
  const lyrePts = lyreCoords.map(([u, v], idx) => {
    const p = projectSkyPoint(lyreDir, u, v, 0.13)
    starPos.push(p.x, p.y, p.z)
    starSizes.push(idx === 0 ? 1.3 : 0.9)
    starIsHeart.push(0)
    return p
  })
  const lyreEdges: [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 3],
    [1, 2],
    [3, 4],
  ]
  for (const [a, b] of lyreEdges) {
    linePos.push(lyrePts[a].x, lyrePts[a].y, lyrePts[a].z, lyrePts[b].x, lyrePts[b].y, lyrePts[b].z)
    lineIsHeart.push(0, 0)
  }

  return {
    starPositions: new Float32Array(starPos),
    starSizes: new Float32Array(starSizes),
    starIsHeart: new Float32Array(starIsHeart),
    linePositions: new Float32Array(linePos),
    lineIsHeart: new Float32Array(lineIsHeart),
  }
}

export default function Constellations() {
  const { starGeo, starMat, lineGeo, lineMat } = useMemo(() => {
    const data = buildConstellations()

    const sGeo = new THREE.BufferGeometry()
    sGeo.setAttribute('position', new THREE.BufferAttribute(data.starPositions, 3))
    sGeo.setAttribute('aSize', new THREE.BufferAttribute(data.starSizes, 1))
    sGeo.setAttribute('aHeart', new THREE.BufferAttribute(data.starIsHeart, 1))

    const sMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: gardenUniforms.uTime,
        uHeartGlow: gardenUniforms.uConstellationGlow,
      },
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aHeart;
        uniform float uTime;
        uniform float uHeartGlow;
        varying float vHeart;
        varying float vTwinkle;
        void main() {
          vHeart = aHeart;
          vTwinkle = 0.8 + 0.2 * sin(uTime * 2.2 + position.x * 0.1 + position.y * 0.13);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float boost = mix(1.0, 1.0 + uHeartGlow * 0.45, aHeart);
          gl_PointSize = aSize * boost * 24.0;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uHeartGlow;
        varying float vHeart;
        varying float vTwinkle;
        void main() {
          vec2 p = gl_PointCoord - 0.5;
          float d = length(p);
          // Soft luminous star core + delicate 4-point diffraction cross
          float core = exp(-d * d * 42.0);
          float cross = exp(-abs(p.x) * 28.0) * exp(-abs(p.y) * 5.0) + exp(-abs(p.y) * 28.0) * exp(-abs(p.x) * 5.0);
          float a = clamp(core + cross * 0.35, 0.0, 1.0) * vTwinkle;
          vec3 col = mix(vec3(0.82, 0.88, 1.0), vec3(1.0, 0.82, 0.92), vHeart * (0.45 + 0.55 * uHeartGlow));
          gl_FragColor = vec4(col * (1.1 + uHeartGlow * 0.7) * a, a);
        }
      `,
    })

    const lGeo = new THREE.BufferGeometry()
    lGeo.setAttribute('position', new THREE.BufferAttribute(data.linePositions, 3))
    lGeo.setAttribute('aHeart', new THREE.BufferAttribute(data.lineIsHeart, 1))

    const lMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: gardenUniforms.uTime,
        uHeartGlow: gardenUniforms.uConstellationGlow,
      },
      vertexShader: /* glsl */ `
        attribute float aHeart;
        varying float vHeart;
        void main() {
          vHeart = aHeart;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform float uHeartGlow;
        varying float vHeart;
        void main() {
          float pulse = 0.82 + 0.18 * sin(uTime * 1.4);
          float alpha = vHeart > 0.5 ? (0.24 + 0.56 * uHeartGlow) * pulse : 0.16;
          vec3 col = mix(vec3(0.55, 0.68, 0.95), vec3(0.95, 0.65, 0.82), vHeart);
          gl_FragColor = vec4(col * (1.0 + vHeart * uHeartGlow * 0.6), alpha);
        }
      `,
    })

    return { starGeo: sGeo, starMat: sMat, lineGeo: lGeo, lineMat: lMat }
  }, [])

  useEffect(() => {
    return () => {
      starGeo.dispose()
      starMat.dispose()
      lineGeo.dispose()
      lineMat.dispose()
    }
  }, [starGeo, starMat, lineGeo, lineMat])

  const camDir = useMemo(() => new THREE.Vector3(), [])

  useFrame(({ camera }, delta) => {
    camera.getWorldDirection(camDir)
    const dot = camDir.dot(HEART_CONSTELLATION_DIR)
    const st = useGardenStore.getState()
    const lookingAtHeart = dot > HEART_CONSTELLATION_COS
    const targetGlow = st.constellationRevealed ? 0.9 : lookingAtHeart || st.hoverTarget?.kind === 'constellation' ? 0.85 : 0.35
    gardenUniforms.uConstellationGlow.value +=
      (targetGlow - gardenUniforms.uConstellationGlow.value) * Math.min(1, delta * 3.5)
  })

  return (
    <group>
      <lineSegments geometry={lineGeo} material={lineMat} frustumCulled={false} renderOrder={-8} />
      <points geometry={starGeo} material={starMat} frustumCulled={false} renderOrder={-7} />
    </group>
  )
}
