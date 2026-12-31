import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import gsap from 'gsap'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import {
  BENCH_POS,
  WORLD_COLLIDERS,
  clampToGarden,
  heightAt,
} from '../../data/gardenLayout'
import { useGardenStore } from '../../state/gardenStore'
import { HEART_CONSTELLATION_DIR } from '../sky/Constellations'
import { cameraActions, gardenUniforms, playerRuntime, touchInput } from '../uniforms'

const EYE_HEIGHT = 1.65
const SEATED_EYE_OFFSET = 1.02
const WALK_SPEED = 4.2
const RUN_SPEED = 7.4
const TURN_SPEED = 1.75
const WALK_PITCH_DEFAULT = -0.04
const _seatTarget = new THREE.Vector3()

const forwardVec = (yaw: number, pitch: number) =>
  new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  )

/**
 * Unified camera controller:
 * - intro: gentle orbital drift overlooking the moonlit heart garden
 * - flying: GSAP quadratic-Bezier flight transitions
 * - walk: smooth WASD / Arrows + touch D-pad + grab-to-look + collision & terrain following
 * - seated: smooth GSAP flight onto the central bench facing the night sky, wide sky-gazing pitch
 * - aerial: high OrbitControls overview showing the recognizable heart-shaped garden
 */
export default function CameraRig() {
  const mode = useGardenStore((s) => s.mode)
  const { camera } = useThree()
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const tweenRef = useRef<gsap.core.Tween | null>(null)
  const keysRef = useRef<Record<string, boolean>>({})
  const walkAnchorRef = useRef({
    pos: new THREE.Vector3(0, heightAt(0, 21) + EYE_HEIGHT, 21),
    yaw: 0,
    pitch: WALK_PITCH_DEFAULT,
  })
  const velRef = useRef(new THREE.Vector2(0, 0))

  useEffect(() => {
    camera.rotation.order = 'YXZ'
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 1.2, 2.0)
      controlsRef.current.update()
    }
  }, [camera])

  useEffect(() => {
    const set = useGardenStore.setState

    const getCurrentLook = () => {
      const m = useGardenStore.getState().mode
      if ((m === 'intro' || m === 'aerial') && controlsRef.current) {
        return controlsRef.current.target.clone()
      }
      const d = new THREE.Vector3()
      camera.getWorldDirection(d)
      return camera.position.clone().addScaledVector(d, 10)
    }

    const flyBezier = (
      toPos: THREE.Vector3,
      toLook: THREE.Vector3,
      { duration = 2.4, arc = 2.5, onDone }: { duration?: number; arc?: number; onDone?: () => void },
    ) => {
      tweenRef.current?.kill()
      playerRuntime.autoRoute = null
      const fromPos = camera.position.clone()
      const fromLook = getCurrentLook()
      const mid = fromPos.clone().lerp(toPos, 0.5)
      mid.y += arc
      const look = new THREE.Vector3()
      const state = { t: 0 }
      set({ mode: 'flying' })

      tweenRef.current = gsap.to(state, {
        t: 1,
        duration,
        ease: 'power2.inOut',
        onUpdate: () => {
          const t = state.t
          const u = 1 - t
          camera.position.set(
            u * u * fromPos.x + 2 * u * t * mid.x + t * t * toPos.x,
            u * u * fromPos.y + 2 * u * t * mid.y + t * t * toPos.y,
            u * u * fromPos.z + 2 * u * t * mid.z + t * t * toPos.z,
          )
          camera.lookAt(look.lerpVectors(fromLook, toLook, t))
        },
        onComplete: onDone,
      })
    }

    const beginWalkAt = (pos: THREE.Vector3, yaw: number, pitch: number) => {
      playerRuntime.pos.copy(pos)
      playerRuntime.yaw = yaw
      playerRuntime.pitch = pitch
      velRef.current.set(0, 0)
      camera.position.copy(pos)
      camera.rotation.set(pitch, yaw, 0, 'YXZ')
      set({ mode: 'walk' })
    }

    cameraActions.enterGarden = () => {
      const startPos = new THREE.Vector3(0, heightAt(0, 23.6) + EYE_HEIGHT, 23.6)
      const startYaw = 0
      const startLook = startPos.clone().add(forwardVec(startYaw, -0.02).multiplyScalar(12))
      flyBezier(startPos, startLook, {
        duration: 2.6,
        arc: 4.5,
        onDone: () => beginWalkAt(startPos, startYaw, -0.02),
      })
    }

    cameraActions.sitOnBench = () => {
      const st = useGardenStore.getState()
      if (st.mode === 'flying' || st.mode === 'seated') return
      set({ hoverTarget: null })
      walkAnchorRef.current = {
        pos: playerRuntime.pos.clone(),
        yaw: playerRuntime.yaw,
        pitch: playerRuntime.pitch,
      }
      const seatPos = new THREE.Vector3(BENCH_POS.x, BENCH_POS.y + SEATED_EYE_OFFSET, BENCH_POS.z - 0.06)
      // Look gently upward toward the Moon, Milky Way, and Heart Constellation
      const skyPitch = 0.42
      const skyYaw = -0.04
      const skyLook = seatPos.clone().add(forwardVec(skyYaw, skyPitch).multiplyScalar(18))

      flyBezier(seatPos, skyLook, {
        duration: 2.1,
        arc: 0.7,
        onDone: () => {
          playerRuntime.pos.copy(seatPos)
          playerRuntime.yaw = skyYaw
          playerRuntime.pitch = skyPitch
          camera.position.copy(seatPos)
          camera.rotation.set(skyPitch, skyYaw, 0, 'YXZ')
          set({ mode: 'seated', hoverTarget: null })
        },
      })
    }

    cameraActions.standFromBench = () => {
      const st = useGardenStore.getState()
      if (st.mode !== 'seated') return
      set({ hoverTarget: null })
      // Step forward just in front of the bench (-Z) onto the stone clearing
      const standX = 0
      const standZ = BENCH_POS.z - 1.35
      const standPos = new THREE.Vector3(standX, heightAt(standX, standZ) + EYE_HEIGHT, standZ)
      const standYaw = 0
      const standLook = standPos.clone().add(forwardVec(standYaw, WALK_PITCH_DEFAULT).multiplyScalar(10))

      flyBezier(standPos, standLook, {
        duration: 1.5,
        arc: 0.35,
        onDone: () => {
          set({ hoverTarget: null })
          beginWalkAt(standPos, standYaw, WALK_PITCH_DEFAULT)
        },
      })
    }

    cameraActions.toggleAerialView = () => {
      const st = useGardenStore.getState()
      if (st.mode === 'flying' || st.mode === 'intro') return
      set({ hoverTarget: null })
      if (st.mode === 'aerial') {
        const back = walkAnchorRef.current
        const look = back.pos.clone().add(forwardVec(back.yaw, back.pitch).multiplyScalar(10))
        flyBezier(back.pos, look, {
          duration: 2.2,
          arc: 5.0,
          onDone: () => beginWalkAt(back.pos, back.yaw, back.pitch),
        })
      } else {
        walkAnchorRef.current = {
          pos: playerRuntime.pos.clone(),
          yaw: playerRuntime.yaw,
          pitch: playerRuntime.pitch,
        }
        const aerialPos = new THREE.Vector3(0, 55, 50)
        const aerialTarget = new THREE.Vector3(0, 0.5, 8.5)
        flyBezier(aerialPos, aerialTarget, {
          duration: 2.2,
          arc: 4.0,
          onDone: () => {
            if (controlsRef.current) {
              controlsRef.current.target.copy(aerialTarget)
              controlsRef.current.update()
            }
            set({ mode: 'aerial', hoverTarget: null })
          },
        })
      }
    }

    cameraActions.focusConstellation = () => {
      const st = useGardenStore.getState()
      if (st.mode === 'flying' || st.mode === 'intro' || st.mode === 'aerial') return
      const targetYaw = Math.atan2(-HEART_CONSTELLATION_DIR.x, -HEART_CONSTELLATION_DIR.z)
      const targetPitch = Math.asin(THREE.MathUtils.clamp(HEART_CONSTELLATION_DIR.y, -0.95, 0.95))
      const obj = { yaw: playerRuntime.yaw, pitch: playerRuntime.pitch }
      gsap.to(obj, {
        yaw: targetYaw,
        pitch: targetPitch,
        duration: 1.4,
        ease: 'power2.inOut',
        onUpdate: () => {
          playerRuntime.yaw = obj.yaw
          playerRuntime.pitch = obj.pitch
        },
      })
    }

    cameraActions.walkTo = (x: number, z: number) => {
      if (useGardenStore.getState().mode !== 'walk') return false
      const [cx, cz] = clampToGarden(x, z)
      const p0 = playerRuntime.pos.clone()
      const p1 = new THREE.Vector3(cx, heightAt(cx, cz) + EYE_HEIGHT, cz)
      if (p0.distanceTo(p1) < 0.6) return false
      const curve = new THREE.LineCurve3(p0, p1)
      playerRuntime.autoRoute = { curve, length: curve.getLength(), s: 0, v: 0 }
      return true
    }

    return () => {
      tweenRef.current?.kill()
    }
  }, [camera])

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      keysRef.current[e.code] = true
      const st = useGardenStore.getState()

      if (e.code === 'Escape') {
        if (st.firstBloomCelebrateOpen) st.dismissFirstBloom()
        else if (st.activeMessage) st.closeMessage()
        else if (st.mode === 'seated') cameraActions.standFromBench()
        else if (st.mode === 'aerial') cameraActions.toggleAerialView()
      } else if (e.code === 'KeyE') {
        if (st.mode === 'walk' && st.nearBench) cameraActions.sitOnBench()
        else if (st.mode === 'seated') cameraActions.standFromBench()
      } else if (e.code === 'KeyF') {
        if (st.mode === 'walk' && st.nearUnbloomedIndex !== null && !st.activeMessage && !st.firstBloomCelebrateOpen) {
          cameraActions.bloomFlower(st.nearUnbloomedIndex)
        }
      } else if (e.code === 'KeyV') {
        cameraActions.toggleAerialView()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false
    }
    const onBlur = () => {
      keysRef.current = {}
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', onBlur)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', onBlur)
    }
  }, [])

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const st = useGardenStore.getState()

    if (st.mode === 'seated') {
      _seatTarget.set(BENCH_POS.x, BENCH_POS.y + SEATED_EYE_OFFSET, BENCH_POS.z - 0.06)
      camera.position.lerp(_seatTarget, Math.min(1, dt * 8))
      // Gently constrained sky-gazing angles while seated on the bench
      playerRuntime.yaw = THREE.MathUtils.clamp(playerRuntime.yaw, -1.9, 1.9)
      playerRuntime.pitch = THREE.MathUtils.clamp(playerRuntime.pitch, -0.22, 1.35)
      camera.rotation.set(playerRuntime.pitch, playerRuntime.yaw, 0, 'YXZ')
      gardenUniforms.uPlayer.value.copy(camera.position)
      return
    }

    if (st.mode !== 'walk') {
      gardenUniforms.uPlayer.value.set(0, -999, 0)
      return
    }

    const k = keysRef.current
    let mx = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0)
    let mz = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + touchInput.move
    const len = Math.hypot(mx, mz)
    if (len > 1) {
      mx /= len
      mz /= len
    }

    if (touchInput.turn !== 0) {
      playerRuntime.yaw -= touchInput.turn * TURN_SPEED * dt
    }

    if (len > 0.01 || touchInput.turn !== 0) {
      playerRuntime.autoRoute = null
      if (st.showControlsHint) useGardenStore.setState({ showControlsHint: false })
    }

    let nx = playerRuntime.pos.x
    let nz = playerRuntime.pos.z
    let moving = false

    const auto = playerRuntime.autoRoute
    if (auto) {
      moving = true
      const remain = auto.length - auto.s
      const vmax = Math.min(3.8, Math.sqrt(2 * 3 * Math.max(remain, 0)) + 0.15)
      auto.v = Math.min(vmax, auto.v + 4.5 * dt)
      auto.s = Math.min(auto.length, auto.s + auto.v * dt)
      const pt = auto.curve.getPointAt(auto.s / auto.length)
      nx = pt.x
      nz = pt.z
      if (auto.s >= auto.length - 0.01) playerRuntime.autoRoute = null
    } else {
      const targetSpeed = k.ShiftLeft || k.ShiftRight ? RUN_SPEED : WALK_SPEED
      const sin = Math.sin(playerRuntime.yaw)
      const cos = Math.cos(playerRuntime.yaw)
      const targetVx = (-sin * mz + cos * mx) * targetSpeed
      const targetVz = (-cos * mz - sin * mx) * targetSpeed

      // Smooth acceleration & deceleration inertia
      const accel = len > 0.01 ? 10.5 : 8.5
      velRef.current.x += (targetVx - velRef.current.x) * Math.min(1, dt * accel)
      velRef.current.y += (targetVz - velRef.current.y) * Math.min(1, dt * accel)
      moving = velRef.current.length() > 0.25

      nx += velRef.current.x * dt
      nz += velRef.current.y * dt
    }

    // Clamp inside heart garden perimeter & resolve bench/lantern collisions
    ;[nx, nz] = clampToGarden(nx, nz)
    for (const c of WORLD_COLLIDERS) {
      const dx = nx - c.x
      const dz = nz - c.z
      const d = Math.hypot(dx, dz)
      if (d < c.r && d > 1e-5) {
        nx = c.x + (dx / d) * c.r
        nz = c.z + (dz / d) * c.r
      }
    }

    playerRuntime.pos.x = nx
    playerRuntime.pos.z = nz
    const targetY = heightAt(nx, nz) + EYE_HEIGHT
    playerRuntime.pos.y += (targetY - playerRuntime.pos.y) * Math.min(1, dt * 11)

    const bob = moving ? Math.sin(clock.elapsedTime * 8.5) * 0.024 : 0
    camera.position.set(nx, playerRuntime.pos.y + bob, nz)
    camera.rotation.set(playerRuntime.pitch, playerRuntime.yaw, 0, 'YXZ')
    gardenUniforms.uPlayer.value.set(nx, playerRuntime.pos.y - EYE_HEIGHT, nz)

    const distBench = Math.hypot(nx - BENCH_POS.x, nz - BENCH_POS.z)
    const isNearBench = distBench < 3.1
    if (isNearBench !== st.nearBench) {
      useGardenStore.setState({ nearBench: isNearBench })
    }
  })

  const orbiting = mode === 'intro' || mode === 'aerial'
  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={orbiting}
      autoRotate={orbiting}
      autoRotateSpeed={mode === 'intro' ? 0.28 : 0.4}
      enableDamping
      dampingFactor={0.06}
      enablePan={false}
      minDistance={mode === 'aerial' ? 14 : 22}
      maxDistance={mode === 'aerial' ? 92 : 42}
      maxPolarAngle={Math.PI / 2 - 0.12}
      minPolarAngle={0.22}
    />
  )
}
