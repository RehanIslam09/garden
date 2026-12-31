import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { LANTERN_POS, CLEARING_CENTER, HEART_SCALE } from '../../data/gardenLayout'
import { useGardenStore } from '../../state/gardenStore'
import { MOON_DIR } from '../sky/NightSky'
import { MASK_EXTENT, nightLightShared } from '../world/HeartTerrain'
import { gardenUniforms } from '../uniforms'

export const shadowDirty = { value: true }

/**
 * Top-down painted 512x512 night lightmap covering [-MASK_EXTENT, MASK_EXTENT]:
 * Gives warm amber lantern pools near the bench/clearing, soft rose-lavender
 * uplights along the heart flower border, and cool moonlight fill—at the cost
 * of a single texture lookup per pixel.
 */
function buildNightLightMap(): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#080b18'
  ctx.fillRect(0, 0, size, size)
  ctx.globalCompositeOperation = 'lighter'

  const scale = size / (2 * MASK_EXTENT)
  const toPx = (x: number, z: number): [number, number] => [
    (x + MASK_EXTENT) * scale,
    (z + MASK_EXTENT) * scale,
  ]

  const glow = (x: number, z: number, radius: number, rgb: string, alpha: number) => {
    const [cx, cy] = toPx(x, z)
    const r = radius * scale
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    g.addColorStop(0, `rgba(${rgb}, ${alpha})`)
    g.addColorStop(0.45, `rgba(${rgb}, ${alpha * 0.45})`)
    g.addColorStop(1, `rgba(${rgb}, 0)`)
    ctx.fillStyle = g
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2)
  }

  // Soft moonlit silver-blue ambient pool over the whole inner meadow
  glow(0, -1, 34, '105, 130, 195', 0.24)

  // Warm golden lantern pool around the central bench & clearing
  glow(LANTERN_POS.x, LANTERN_POS.z, 9.5, '255, 184, 98', 0.72)
  glow(CLEARING_CENTER.x, CLEARING_CENTER.y, 7.0, '255, 196, 128', 0.32)

  // Gentle rose & lavender uplighting along the heart flower border
  for (let i = 0; i < 40; i++) {
    const t = (i / 40) * Math.PI * 2
    const hx = 16 * Math.pow(Math.sin(t), 3) * HEART_SCALE * 0.9
    const hz = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * HEART_SCALE * 0.9
    const rgb = i % 2 === 0 ? '185, 135, 225' : '225, 130, 175'
    glow(hx, hz, 6.2, rgb, 0.26)
  }

  // Subtle warm path stepping pools along the southern approach
  for (let z = 7; z <= 25; z += 4.5) {
    const t = Math.max(0, Math.min(1, (z - 1.5) / 24.5))
    const cx = Math.sin(t * Math.PI * 1.45) * 2.1 * (1 - t * 0.3)
    glow(cx, z, 4.2, '180, 190, 235', 0.22)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.NoColorSpace
  tex.generateMipmaps = true
  return tex
}

export default function Lighting() {
  const quality = useGardenStore((s) => s.quality)
  const { gl, controls } = useThree()
  const shadowHalf = useRef(0)
  const shadowKey = useRef('')

  const nightMap = useMemo(() => buildNightLightMap(), [])
  useEffect(() => {
    nightLightShared.uNightMap.value = nightMap
    return () => {
      nightMap.dispose()
      nightLightShared.uNightMap.value = null
    }
  }, [nightMap])

  // Cache shadow map and re-render only when focus moves onto a new grid cell
  useEffect(() => {
    gl.shadowMap.autoUpdate = false
    gl.shadowMap.needsUpdate = true
    return () => {
      gl.shadowMap.autoUpdate = true
    }
  }, [gl])

  const moonLight = useMemo(() => {
    const l = new THREE.DirectionalLight('#b9cbff', 1.35)
    l.castShadow = quality !== 'low'
    l.shadow.camera.near = 5
    l.shadow.camera.far = 160
    l.shadow.bias = -0.0004
    l.shadow.normalBias = 0.03
    l.shadow.radius = 2
    return l
  }, [quality])

  useEffect(() => {
    moonLight.shadow.mapSize.setScalar(quality === 'high' ? 2048 : 1024)
    if (moonLight.shadow.map) {
      moonLight.shadow.map.dispose()
      moonLight.shadow.map = null
    }
    shadowDirty.value = true
  }, [moonLight, quality])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    gardenUniforms.uTime.value = t

    const fog = state.scene.fog as THREE.FogExp2 | null
    if (fog) {
      const h = THREE.MathUtils.clamp((state.camera.position.y - 12) / 30, 0, 1)
      fog.density = THREE.MathUtils.lerp(0.0145, 0.0072, h)
    }

    if (quality === 'low') return

    const mode = useGardenStore.getState().mode
    const cam = state.camera
    const ctrl = controls as { target?: THREE.Vector3 } | null
    const focus = mode === 'aerial' && ctrl?.target ? ctrl.target : cam.position

    const want = mode === 'aerial' ? 38 : 18
    const half = [20, 32, 46].find((h) => h >= want) ?? 46
    const sc = moonLight.shadow.camera
    if (half !== shadowHalf.current) {
      shadowHalf.current = half
      sc.left = sc.bottom = -half
      sc.right = sc.top = half
      sc.updateProjectionMatrix()
    }

    const grid = half * 0.25
    const fx = Math.round(focus.x / grid) * grid
    const fz = Math.round(focus.z / grid) * grid
    const key = `${half}:${fx}:${fz}`
    if (key !== shadowKey.current || shadowDirty.value || t < 2.0) {
      shadowKey.current = key
      shadowDirty.value = false
      moonLight.target.position.set(fx, 0, fz)
      moonLight.position.set(fx, 0, fz).addScaledVector(MOON_DIR, 65)
      moonLight.target.updateMatrixWorld()
      gl.shadowMap.needsUpdate = true
    }
  })

  return (
    <>
      <color attach="background" args={['#070a18']} />
      <fogExp2 attach="fog" args={['#0b1024', 0.0145]} />
      <hemisphereLight args={['#586ab8', '#151c22', 0.72]} />
      <directionalLight args={['#8a7fd9', 0.26]} position={[30, 18, 35]} />
      <primitive object={moonLight} />
      <primitive object={moonLight.target} />
    </>
  )
}
