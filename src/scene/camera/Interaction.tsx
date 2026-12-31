import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { gardenAudio } from '../../audio/GardenAudio'
import { BENCH_POS, LANTERN_POS, heightAt } from '../../data/gardenLayout'
import { CONSTELLATION_MESSAGE, GENERIC_WHISPERS } from '../../data/messages'
import { SPECIES } from '../../data/species'
import { useGardenStore, type HoverTarget } from '../../state/gardenStore'
import { flowerRegistry } from '../flora/FlowerField'
import { HEART_CONSTELLATION_COS, HEART_CONSTELLATION_DIR } from '../sky/Constellations'
import { cameraActions, playerRuntime } from '../uniforms'

const CLICK_SLOP = 7
const FLOWER_REACH = 14
const DOUBLE_CLICK_MS = 320

function bloomFlowerByIndex(idx: number) {
  const item = flowerRegistry.placements[idx]
  if (!item) return
  const newlyBloomed = flowerRegistry.triggerBloom(idx)
  gardenAudio.playFlowerBloom()
  const st = useGardenStore.getState()
  const spec = SPECIES[item.species]

  if (item.keepsake) {
    const isFirst = newlyBloomed ? st.recordBloom({ opensModal: true }) : false
    st.discoverMessage({ ...item.keepsake, isFirstBloom: isFirst })
    return
  }

  const w = GENERIC_WHISPERS[item.species]
  const line = w.lines[idx % w.lines.length]
  const whisper = {
    id: `whisper-${item.id}`,
    title: w.title,
    speciesLabel: `${spec.name} · ${spec.latin}`,
    body: line,
  }

  if (newlyBloomed) {
    st.recordBloom({ opensModal: false, whisper })
  } else {
    useGardenStore.setState({ whisperToast: whisper })
  }
}

/**
 * Unified mouse & touch interaction handler:
 * - Grab-to-look in walk and seated modes (works identically on desktop & touch)
 * - O(N) analytic picking against flower heads (Float32Array), bench, lantern, and heart constellation
 * - Registers shared cameraActions.bloomFlower for KeyF / mobile bloom button
 * - Double-click ground path to glide forward smoothly
 */
export default function Interaction() {
  const { gl, camera } = useThree()

  useEffect(() => {
    cameraActions.bloomFlower = bloomFlowerByIndex
    const el = gl.domElement
    const raycaster = new THREE.Raycaster()
    const ndc = new THREE.Vector2()
    const pt = new THREE.Vector3()
    const sphere = new THREE.Sphere()
    const hitPt = new THREE.Vector3()
    const pointers = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>()
    let lastHoverCheck = 0
    let lastClickTime = 0
    let lastClickX = 0
    let lastClickY = 0

    const rayAt = (cx: number, cy: number) => {
      const rect = el.getBoundingClientRect()
      ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      return raycaster.ray
    }

    type PickResult =
      | { kind: 'flower'; index: number; dist: number }
      | { kind: 'bench'; dist: number }
      | { kind: 'lantern'; dist: number }
      | { kind: 'constellation'; dist: number }
      | null

    const pickAt = (cx: number, cy: number): PickResult => {
      const ray = rayAt(cx, cy)
      let best: PickResult = null

      const stNow = useGardenStore.getState()
      // 1. Central bench sphere (skip when already seated inside the bench collider)
      if (stNow.mode !== 'seated') {
        sphere.center.set(BENCH_POS.x, BENCH_POS.y + 0.5, BENCH_POS.z)
        sphere.radius = 1.25
        if (!sphere.containsPoint(ray.origin) && ray.intersectSphere(sphere, hitPt)) {
          const d = hitPt.distanceTo(ray.origin)
          if (d < 10) best = { kind: 'bench', dist: d }
        }
      }

      // 2. Lantern sphere
      sphere.center.set(LANTERN_POS.x + 0.35, LANTERN_POS.y + 1.84, LANTERN_POS.z)
      sphere.radius = 0.42
      if (ray.intersectSphere(sphere, hitPt)) {
        const d = hitPt.distanceTo(ray.origin)
        if (d < 10 && (!best || d < best.dist)) best = { kind: 'lantern', dist: d }
      }

      // 3. O(N) analytic flower-head picking
      const heads = flowerRegistry.heads
      const n = flowerRegistry.count
      for (let i = 0; i < n; i++) {
        pt.set(heads[i * 3], heads[i * 3 + 1], heads[i * 3 + 2])
        const d = pt.distanceTo(ray.origin)
        if (d > FLOWER_REACH || (best && d > best.dist)) continue
        const p = flowerRegistry.placements[i]
        const baseR = p.keepsake ? 0.24 : 0.16
        const tol = baseR + d * 0.018
        if (ray.distanceSqToPoint(pt) < tol * tol) {
          best = { kind: 'flower', index: i, dist: d }
        }
      }

      if (best) return best

      // 4. Heart Constellation in the sky
      if (ray.direction.dot(HEART_CONSTELLATION_DIR) > HEART_CONSTELLATION_COS) {
        return { kind: 'constellation', dist: 350 }
      }

      return null
    }

    const toHoverTarget = (res: PickResult): HoverTarget | null => {
      if (!res) return null
      if (res.kind === 'bench') {
        const m = useGardenStore.getState().mode
        return {
          kind: 'bench',
          label: m === 'seated' ? 'Stand up' : 'Wooden Sanctuary Bench',
          hint: m === 'seated' ? 'Click to resume walking' : 'Click to sit & gaze at the night sky',
        }
      }
      if (res.kind === 'lantern') {
        return {
          kind: 'lantern',
          label: 'Garden Lantern',
          hint: 'Click to toggle warm lantern light',
        }
      }
      if (res.kind === 'constellation') {
        return {
          kind: 'constellation',
          label: 'Cor Noctis Constellation',
          hint: 'Click the heart in the stars',
        }
      }
      const p = flowerRegistry.placements[res.index]
      const spec = SPECIES[p.species]
      const alreadyBloomed = flowerRegistry.bloomed[res.index] === 1
      return {
        kind: 'flower',
        id: p.id,
        label: p.keepsake ? p.keepsake.speciesLabel || spec.name : spec.name,
        hint: p.keepsake
          ? 'Keepsake bloom — click to read & bloom'
          : alreadyBloomed
            ? 'In full bloom — click for a shimmer'
            : 'Click to bloom this flower',
      }
    }

    const groundPoint = (cx: number, cy: number): THREE.Vector3 | null => {
      const ray = rayAt(cx, cy)
      if (ray.direction.y >= -0.02) return null
      const tEst = (heightAt(playerRuntime.pos.x, playerRuntime.pos.z) - ray.origin.y) / ray.direction.y
      if (tEst < 0.8 || tEst > 26) return null
      const hit = ray.origin.clone().addScaledVector(ray.direction, tEst)
      hit.y = heightAt(hit.x, hit.z)
      return hit
    }

    const onDown = (e: PointerEvent) => {
      const st = useGardenStore.getState()
      if (st.activeMessage || st.firstBloomCelebrateOpen) return
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() })
      if (st.mode === 'walk' || st.mode === 'seated') {
        el.style.cursor = 'grabbing'
      }
    }

    const onMove = (e: PointerEvent) => {
      const st = useGardenStore.getState()
      const p = pointers.get(e.pointerId)

      if (p && (st.mode === 'walk' || st.mode === 'seated')) {
        const dx = e.clientX - p.x
        const dy = e.clientY - p.y
        p.x = e.clientX
        p.y = e.clientY
        if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > CLICK_SLOP) {
          playerRuntime.dragging = true
        }
        const fov = (camera as THREE.PerspectiveCamera).fov ?? 48
        const k = THREE.MathUtils.degToRad(fov) / Math.max(1, el.clientHeight)
        playerRuntime.yaw += dx * k
        playerRuntime.pitch = THREE.MathUtils.clamp(playerRuntime.pitch + dy * k, -1.25, 1.35)
        return
      }

      if ((st.mode === 'walk' || st.mode === 'seated') && e.pointerType === 'mouse' && !st.activeMessage && !st.firstBloomCelebrateOpen) {
        const now = performance.now()
        if (now - lastHoverCheck > 65) {
          lastHoverCheck = now
          const res = pickAt(e.clientX, e.clientY)
          const next = toHoverTarget(res)
          const prev = st.hoverTarget
          if (next?.kind !== prev?.kind || next?.id !== prev?.id || next?.label !== prev?.label || next?.hint !== prev?.hint) {
            useGardenStore.setState({ hoverTarget: next })
          }
          el.style.cursor = next ? 'pointer' : 'grab'
        }
      }
    }

    const onUp = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId)
      pointers.delete(e.pointerId)
      if (pointers.size === 0) playerRuntime.dragging = false

      const st = useGardenStore.getState()
      el.style.cursor = st.mode === 'walk' || st.mode === 'seated' ? 'grab' : 'default'

      if (!p || st.activeMessage || st.firstBloomCelebrateOpen) return
      if (st.mode !== 'walk' && st.mode !== 'seated') return
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > CLICK_SLOP || performance.now() - p.t > 550) return

      const res = pickAt(e.clientX, e.clientY)
      if (res) {
        if (res.kind === 'bench') {
          if (st.mode === 'seated') cameraActions.standFromBench()
          else cameraActions.sitOnBench()
          return
        }
        if (res.kind === 'lantern') {
          gardenAudio.playLanternToggle()
          useGardenStore.setState({ lanternLit: !st.lanternLit })
          return
        }
        if (res.kind === 'constellation') {
          gardenAudio.playConstellationChord()
          st.discoverMessage(CONSTELLATION_MESSAGE)
          return
        }
        if (res.kind === 'flower') {
          bloomFlowerByIndex(res.index)
          return
        }
      }

      // Double-click ground in walk mode to glide smoothly
      if (st.mode === 'walk' && e.pointerType === 'mouse') {
        const now = performance.now()
        if (now - lastClickTime < DOUBLE_CLICK_MS && Math.hypot(e.clientX - lastClickX, e.clientY - lastClickY) < 18) {
          const gPt = groundPoint(e.clientX, e.clientY)
          if (gPt) cameraActions.walkTo(gPt.x, gPt.z)
          lastClickTime = 0
        } else {
          lastClickTime = now
          lastClickX = e.clientX
          lastClickY = e.clientY
        }
      }
    }

    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)

    return () => {
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [gl, camera])

  return null
}
