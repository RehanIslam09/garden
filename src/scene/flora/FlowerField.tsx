import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { generateFlowerPlacements, type FlowerPlacement } from '../../data/gardenLayout'
import { SPECIES, SPECIES_LIST, type SpeciesId } from '../../data/species'
import { useGardenStore } from '../../state/gardenStore'
import { gardenUniforms, playerRuntime } from '../uniforms'
import { buildAllSpeciesGeometries } from './flowerBuilder'
import { createFlowerMaterial } from './flowerMaterial'

const TIER_COUNTS = {
  high: { border: 2100, meadow: 1350, tulipFill: 1450 },
  medium: { border: 1350, meadow: 850, tulipFill: 900 },
  low: { border: 750, meadow: 480, tulipFill: 520 },
}

const CELL_SIZE = 8
const LOD0_DIST = 10.5
const BEHIND_COS = Math.cos((85 * Math.PI) / 180)
const APPROACH_BLOOM_RADIUS = 3.5
const BURST_POOL = 96

/** Shared registry queried in O(N) by Interaction.tsx without mesh raycasting */
export const flowerRegistry = {
  placements: [] as FlowerPlacement[],
  heads: new Float32Array(0),
  bloomed: new Uint8Array(0),
  count: 0,
  /** Returns true when a flower transitions from unbloomed -> permanently bloomed */
  triggerBloom: (_idx: number): boolean => false,
}

/**
 * Adapted from Project Flowerbed (MIT License, Copyright (c) 2026 Meta Platforms, Inc.)
 * `reference_sources/ProjectFlowerbed/src/gardening/plant-system.ts` — `pdStep`
 * semi-implicit PD spring integrator for smooth, organic bloom opening & recovery.
 */
function pdStep(
  val: Float32Array,
  vel: Float32Array,
  target: Float32Array,
  i: number,
  freq: number,
  damp: number,
  dt: number,
): void {
  const x = val[i]
  const v = vel[i]
  const ks = 36 * freq * freq
  const kd = 9 * freq * damp
  const s = 1 / (1 + kd * dt + ks * dt * dt)
  const accel = ks * s * (target[i] - x) + (kd + ks * dt) * s * -v
  const nv = v + accel * dt
  vel[i] = nv
  val[i] = x + nv * dt
}

interface SpeciesPool {
  id: SpeciesId
  poolIdx: number
  indices: number[]
  lod0: THREE.InstancedMesh
  lod1: THREE.InstancedMesh
  bloom0: THREE.InstancedBufferAttribute
  bloom1: THREE.InstancedBufferAttribute
  cells: { x: number; z: number; idx: number[] }[]
  material: THREE.MeshStandardMaterial
}

const _camDir = new THREE.Vector3()

export default function FlowerField() {
  const quality = useGardenStore((s) => s.quality)
  const counts = TIER_COUNTS[quality]

  const {
    placements,
    pools,
    bloomVal,
    bloomVel,
    bloomTarget,
    bloomedMask,
    slotRef,
    matrices,
    colors,
    keepsakeGeo,
    keepsakeMat,
    burstGeo,
    burstMat,
    burstState,
  } = useMemo(() => {
    const paletteMap = Object.fromEntries(SPECIES_LIST.map((s) => [s.id, s.palette])) as Record<
      SpeciesId,
      string[]
    >
    const all = generateFlowerPlacements(paletteMap, counts.border, counts.meadow, counts.tulipFill)
    const geometries = buildAllSpeciesGeometries()

    const n = all.length
    const bVal = new Float32Array(n)
    const bVel = new Float32Array(n)
    const bTarget = new Float32Array(n)
    const bMask = new Uint8Array(n)
    const sRef = new Int32Array(n).fill(-1)
    const matArr = new Float32Array(n * 16)
    const colArr = new Float32Array(n * 3)
    const heads = new Float32Array(n * 3)

    const dummy = new THREE.Object3D()
    const tmpCol = new THREE.Color()
    const keepsakeCoords: number[] = []
    const keepsakeSeeds: number[] = []

    for (let i = 0; i < n; i++) {
      const p = all[i]
      const spec = SPECIES[p.species]
      const s = p.scale * spec.baseScale

      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(p.tiltX, p.yaw, p.tiltZ)
      dummy.scale.setScalar(s)
      dummy.updateMatrix()
      dummy.matrix.toArray(matArr, i * 16)

      tmpCol.set(p.colorHex)
      colArr[i * 3] = tmpCol.r
      colArr[i * 3 + 1] = tmpCol.g
      colArr[i * 3 + 2] = tmpCol.b

      heads[i * 3] = p.x
      heads[i * 3 + 1] = p.y + spec.headHeight * s
      heads[i * 3 + 2] = p.z

      bVal[i] = p.keepsake ? 0.55 : spec.restBloom
      bTarget[i] = bVal[i]

      if (p.keepsake) {
        keepsakeCoords.push(p.x, p.y + spec.headHeight * s + 0.14, p.z)
        keepsakeSeeds.push(i * 1.37)
      }
    }

    flowerRegistry.placements = all
    flowerRegistry.heads = heads
    flowerRegistry.bloomed = bMask
    flowerRegistry.count = n

    const builtPools: SpeciesPool[] = SPECIES_LIST.map((spec, poolIdx) => {
      const indices: number[] = []
      for (let i = 0; i < n; i++) {
        if (all[i].species === spec.id) indices.push(i)
      }
      const cap = Math.max(1, indices.length)
      const geoSet = geometries[spec.id]
      const mat = createFlowerMaterial(spec.windAmp, spec.nightGlow)

      const makeMesh = (baseGeo: THREE.BufferGeometry) => {
        const g = baseGeo.clone()
        const bloomAttr = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1)
        bloomAttr.setUsage(THREE.DynamicDrawUsage)
        g.setAttribute('aBloom', bloomAttr)
        const mesh = new THREE.InstancedMesh(g, mat, cap)
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        mesh.setColorAt(0, new THREE.Color(1, 1, 1))
        mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage)
        mesh.count = 0
        mesh.frustumCulled = false
        mesh.castShadow = false
        mesh.receiveShadow = true
        return { mesh, bloomAttr }
      }

      const l0 = makeMesh(geoSet.lod0)
      const l1 = makeMesh(geoSet.lod1)

      const cellMap = new Map<string, number[]>()
      for (const idx of indices) {
        const p = all[idx]
        const k = `${Math.floor(p.x / CELL_SIZE)},${Math.floor(p.z / CELL_SIZE)}`
        let bucket = cellMap.get(k)
        if (!bucket) {
          bucket = []
          cellMap.set(k, bucket)
        }
        bucket.push(idx)
      }

      const cells = [...cellMap.entries()].map(([k, idxList]) => {
        const [cx, cz] = k.split(',').map(Number)
        return { x: (cx + 0.5) * CELL_SIZE, z: (cz + 0.5) * CELL_SIZE, idx: idxList }
      })

      return {
        id: spec.id,
        poolIdx,
        indices,
        lod0: l0.mesh,
        lod1: l1.mesh,
        bloom0: l0.bloomAttr,
        bloom1: l1.bloomAttr,
        cells,
        material: mat,
      }
    })

    // Subtle floating pink-gold glints above curated keepsake flowers
    const kGeo = new THREE.BufferGeometry()
    kGeo.setAttribute('position', new THREE.Float32BufferAttribute(keepsakeCoords, 3))
    kGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(keepsakeSeeds, 1))
    const kMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: gardenUniforms.uTime },
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime;
        varying float vPulse;
        void main() {
          vec3 p = position;
          p.y += sin(uTime * 1.9 + aSeed) * 0.06;
          vPulse = 0.65 + 0.35 * sin(uTime * 2.4 + aSeed);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = clamp(85.0 / max(-mv.z, 0.5), 5.0, 24.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vPulse;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          float core = exp(-d * d * 26.0);
          float cross = exp(-abs(uv.x) * 24.0) * exp(-abs(uv.y) * 5.0) + exp(-abs(uv.y) * 24.0) * exp(-abs(uv.x) * 5.0);
          float a = clamp(core + cross * 0.45, 0.0, 1.0) * vPulse;
          vec3 col = mix(vec3(1.0, 0.72, 0.84), vec3(1.0, 0.94, 0.96), core);
          gl_FragColor = vec4(col * 1.95 * a, a);
        }
      `,
    })

    // 3D Stardust burst particle pool when blooming flowers
    const bPos = new Float32Array(BURST_POOL * 3)
    const bLife = new Float32Array(BURST_POOL)
    const bVelArr = new Float32Array(BURST_POOL * 3)
    const bSeed = new Float32Array(BURST_POOL)
    for (let i = 0; i < BURST_POOL; i++) {
      bSeed[i] = i * 0.71
    }
    const burstG = new THREE.BufferGeometry()
    const burstPosAttr = new THREE.BufferAttribute(bPos, 3)
    burstPosAttr.setUsage(THREE.DynamicDrawUsage)
    const burstLifeAttr = new THREE.BufferAttribute(bLife, 1)
    burstLifeAttr.setUsage(THREE.DynamicDrawUsage)
    burstG.setAttribute('position', burstPosAttr)
    burstG.setAttribute('aLife', burstLifeAttr)
    burstG.setAttribute('aSeed', new THREE.BufferAttribute(bSeed, 1))

    const burstM = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aLife;
        attribute float aSeed;
        varying float vLife;
        varying float vSeed;
        void main() {
          vLife = aLife;
          vSeed = aSeed;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = aLife > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = clamp((64.0 * aLife) / max(-mv.z, 0.4), 2.0, 18.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vLife;
        varying float vSeed;
        void main() {
          if (vLife <= 0.01) discard;
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          float a = exp(-d * d * 8.0) * vLife;
          vec3 col = mix(vec3(1.0, 0.65, 0.82), vec3(1.0, 0.9, 0.76), fract(vSeed * 1.3));
          gl_FragColor = vec4(col * 2.1 * a, a);
        }
      `,
    })

    return {
      placements: all,
      pools: builtPools,
      bloomVal: bVal,
      bloomVel: bVel,
      bloomTarget: bTarget,
      bloomedMask: bMask,
      slotRef: sRef,
      matrices: matArr,
      colors: colArr,
      keepsakeGeo: kGeo,
      keepsakeMat: kMat,
      burstGeo: burstG,
      burstMat: burstM,
      burstState: { pos: bPos, vel: bVelArr, life: bLife, cursor: 0, posAttr: burstPosAttr, lifeAttr: burstLifeAttr },
    }
  }, [counts.border, counts.meadow, counts.tulipFill])

  // Spatial lookup grid (4 m cells) for O(1) proximity updates around player
  const proximityGrid = useMemo(() => {
    const map = new Map<string, number[]>()
    placements.forEach((p, i) => {
      const k = `${Math.floor(p.x / 4)},${Math.floor(p.z / 4)}`
      let list = map.get(k)
      if (!list) {
        list = []
        map.set(k, list)
      }
      list.push(i)
    })
    return map
  }, [placements])

  const clickedBoostTimers = useRef(new Map<number, number>())
  const forceBin = useRef(true)
  const lastBin = useRef({ pos: new THREE.Vector3(Infinity, 0, 0), dir: new THREE.Vector3(), t: -1, elevated: false })

  useEffect(() => {
    const ksCount = placements.filter((p) => Boolean(p.keepsake)).length
    useGardenStore.setState({ totalKeepsakes: ksCount })
    forceBin.current = true

    const emitBurst = (idx: number) => {
      const hx = flowerRegistry.heads[idx * 3]
      const hy = flowerRegistry.heads[idx * 3 + 1]
      const hz = flowerRegistry.heads[idx * 3 + 2]
      for (let k = 0; k < 16; k++) {
        const s = burstState.cursor
        burstState.cursor = (s + 1) % BURST_POOL
        const a = (k / 16) * Math.PI * 2 + Math.random() * 0.4
        const spd = 0.28 + Math.random() * 0.45
        burstState.pos[s * 3] = hx + Math.cos(a) * 0.06
        burstState.pos[s * 3 + 1] = hy + 0.02
        burstState.pos[s * 3 + 2] = hz + Math.sin(a) * 0.06
        burstState.vel[s * 3] = Math.cos(a) * spd
        burstState.vel[s * 3 + 1] = 0.48 + Math.random() * 0.55
        burstState.vel[s * 3 + 2] = Math.sin(a) * spd
        burstState.life[s] = 1.0
      }
    }

    flowerRegistry.triggerBloom = (idx: number) => {
      if (idx < 0 || idx >= placements.length) return false
      const newlyBloomed = bloomedMask[idx] === 0
      bloomedMask[idx] = 1
      bloomTarget[idx] = 1.2
      bloomVel[idx] = Math.max(bloomVel[idx], 1.75)
      clickedBoostTimers.current.set(idx, 1.35)
      emitBurst(idx)
      return newlyBloomed
    }

    return () => {
      pools.forEach((p) => {
        p.lod0.geometry.dispose()
        p.lod1.geometry.dispose()
        p.material.dispose()
      })
      keepsakeGeo.dispose()
      keepsakeMat.dispose()
      burstGeo.dispose()
      burstMat.dispose()
    }
  }, [placements, pools, bloomTarget, bloomVel, bloomedMask, burstState, keepsakeGeo, keepsakeMat, burstGeo, burstMat])

  const touchedPool0 = useMemo(() => new Uint8Array(SPECIES_LIST.length), [])
  const touchedPool1 = useMemo(() => new Uint8Array(SPECIES_LIST.length), [])

  useFrame(({ camera, clock }, delta) => {
    const dt = Math.min(delta, 0.05)
    const st = useGardenStore.getState()
    const px = playerRuntime.pos.x
    const pz = playerRuntime.pos.z
    const isWalk = st.mode === 'walk' || st.mode === 'seated'

    const syncBloomSlot = (i: number) => {
      const ref = slotRef[i]
      if (ref < 0) return
      const poolIdx = ref >>> 20
      const isLod0 = (ref >>> 19) & 1
      const slot = ref & 0x7ffff
      if (isLod0) {
        ;(pools[poolIdx].bloom0.array as Float32Array)[slot] = bloomVal[i]
        touchedPool0[poolIdx] = 1
      } else {
        ;(pools[poolIdx].bloom1.array as Float32Array)[slot] = bloomVal[i]
        touchedPool1[poolIdx] = 1
      }
    }

    touchedPool0.fill(0)
    touchedPool1.fill(0)

    // 1. Proximity gentle stir + nearest keepsake & nearest unbloomed flower lookup
    const cgx = Math.floor(px / 4)
    const cgz = Math.floor(pz / 4)
    let nearestKeepsakeId: string | null = null
    let nearestKeepsakeDist = 3.2
    let nearestBloomIdx: number | null = null
    let nearestBloomDist = 3.1

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = proximityGrid.get(`${cgx + dx},${cgz + dz}`)
        if (!list) continue
        for (let k = 0; k < list.length; k++) {
          const i = list[k]
          const p = placements[i]
          const dist = Math.hypot(p.x - px, p.z - pz)
          const boostRemaining = clickedBoostTimers.current.get(i) ?? 0
          if (boostRemaining <= 0) {
            if (bloomedMask[i]) {
              bloomTarget[i] = 1.06
            } else {
              const spec = SPECIES[p.species]
              const rest = p.keepsake ? 0.55 : spec.restBloom
              // Gentle partial stir on approach so clicking clearly finishes the full bloom
              bloomTarget[i] = isWalk && dist < APPROACH_BLOOM_RADIUS ? Math.max(rest, 0.72) : rest
            }
          }
          if (p.keepsake && dist < nearestKeepsakeDist) {
            nearestKeepsakeDist = dist
            nearestKeepsakeId = p.keepsake.id
          }
          if (!bloomedMask[i] && dist < nearestBloomDist) {
            nearestBloomDist = dist
            nearestBloomIdx = i
          }
          if (Math.abs(bloomVal[i] - bloomTarget[i]) > 0.002 || Math.abs(bloomVel[i]) > 0.002) {
            pdStep(bloomVal, bloomVel, bloomTarget, i, 1.35, 0.65, dt)
            syncBloomSlot(i)
          }
        }
      }
    }

    const nearBloomName = nearestBloomIdx !== null ? SPECIES[placements[nearestBloomIdx].species].name : null
    if (
      nearestKeepsakeId !== st.nearFlowerId ||
      nearestBloomIdx !== st.nearUnbloomedIndex ||
      nearBloomName !== st.nearUnbloomedName
    ) {
      useGardenStore.setState({
        nearFlowerId: nearestKeepsakeId,
        nearUnbloomedIndex: nearestBloomIdx,
        nearUnbloomedName: nearBloomName,
      })
    }

    // Decay clicked boost timers smoothly down to radiant permanent bloom (1.06)
    for (const [idx, rem] of clickedBoostTimers.current.entries()) {
      const next = rem - dt
      if (next <= 0) {
        clickedBoostTimers.current.delete(idx)
        bloomTarget[idx] = 1.06
      } else {
        clickedBoostTimers.current.set(idx, next)
      }
      if (Math.abs(bloomVal[idx] - bloomTarget[idx]) > 0.002 || Math.abs(bloomVel[idx]) > 0.002) {
        pdStep(bloomVal, bloomVel, bloomTarget, idx, 1.65, 0.62, dt)
        syncBloomSlot(idx)
      }
    }

    // Update stardust burst particles only while active
    let anyBurst = false
    for (let i = 0; i < BURST_POOL; i++) {
      const life = burstState.life[i]
      if (life <= 0) continue
      anyBurst = true
      burstState.life[i] = Math.max(0, life - dt * 0.9)
      burstState.pos[i * 3] += burstState.vel[i * 3] * dt
      burstState.pos[i * 3 + 1] += burstState.vel[i * 3 + 1] * dt
      burstState.pos[i * 3 + 2] += burstState.vel[i * 3 + 2] * dt
      burstState.vel[i * 3 + 1] -= 0.18 * dt
    }
    if (anyBurst) {
      burstState.posAttr.needsUpdate = true
      burstState.lifeAttr.needsUpdate = true
    }

    // 2. LOD binning & behind-camera culling (ONLY runs when camera moves/turns or initially)
    const camPos = camera.position
    camera.getWorldDirection(_camDir)
    const L = lastBin.current
    const isElevated = camPos.y > 18
    const activeFar = isElevated ? 115 : 58
    const moved = camPos.distanceToSquared(L.pos) > 0.36 || _camDir.dot(L.dir) < 0.992 || (isElevated !== L.elevated)
    const intervalOk = clock.elapsedTime - L.t > 0.075

    if (forceBin.current || (moved && intervalOk)) {
      L.pos.copy(camPos)
      L.dir.copy(_camDir)
      L.t = clock.elapsedTime
      L.elevated = isElevated
      forceBin.current = false
      slotRef.fill(-1)

      const near2 = isElevated ? 0 : LOD0_DIST * LOD0_DIST
      const far2 = activeFar * activeFar
      const reach2 = (activeFar + CELL_SIZE) ** 2

      for (let pIdx = 0; pIdx < pools.length; pIdx++) {
        const pool = pools[pIdx]
        let n0 = 0
        let n1 = 0
        const m0 = pool.lod0.instanceMatrix.array as Float32Array
        const c0 = pool.lod0.instanceColor!.array as Float32Array
        const b0 = pool.bloom0.array as Float32Array
        const m1 = pool.lod1.instanceMatrix.array as Float32Array
        const c1 = pool.lod1.instanceColor!.array as Float32Array
        const b1 = pool.bloom1.array as Float32Array

        for (let cIdx = 0; cIdx < pool.cells.length; cIdx++) {
          const cell = pool.cells[cIdx]
          if ((cell.x - camPos.x) ** 2 + (cell.z - camPos.z) ** 2 > reach2) continue
          for (let j = 0; j < cell.idx.length; j++) {
            const i = cell.idx[j]
            const p = placements[i]
            const dx = p.x - camPos.x
            const dy = p.y - camPos.y
            const dz = p.z - camPos.z
            const d2 = dx * dx + dy * dy + dz * dz
            if (d2 > far2) continue
            if (d2 > 6.25) {
              const dist = Math.sqrt(d2)
              if (dx * _camDir.x + dy * _camDir.y + dz * _camDir.z < BEHIND_COS * dist) continue
            }

            if (d2 < near2) {
              m0.set(matrices.subarray(i * 16, i * 16 + 16), n0 * 16)
              c0.set(colors.subarray(i * 3, i * 3 + 3), n0 * 3)
              b0[n0] = bloomVal[i]
              slotRef[i] = (pIdx << 20) | (1 << 19) | n0
              n0++
            } else {
              m1.set(matrices.subarray(i * 16, i * 16 + 16), n1 * 16)
              c1.set(colors.subarray(i * 3, i * 3 + 3), n1 * 3)
              b1[n1] = bloomVal[i]
              slotRef[i] = (pIdx << 20) | n1
              n1++
            }
          }
        }

        const uploadAll = (mesh: THREE.InstancedMesh, bloomAttr: THREE.InstancedBufferAttribute, count: number) => {
          if (count === 0 && mesh.count === 0) return
          mesh.count = count
          if (count === 0) return
          mesh.instanceMatrix.clearUpdateRanges()
          mesh.instanceMatrix.addUpdateRange(0, count * 16)
          mesh.instanceMatrix.needsUpdate = true
          mesh.instanceColor!.clearUpdateRanges()
          mesh.instanceColor!.addUpdateRange(0, count * 3)
          mesh.instanceColor!.needsUpdate = true
          bloomAttr.clearUpdateRanges()
          bloomAttr.addUpdateRange(0, count)
          bloomAttr.needsUpdate = true
        }

        uploadAll(pool.lod0, pool.bloom0, n0)
        uploadAll(pool.lod1, pool.bloom1, n1)
      }
    } else {
      // Zero-copy bloom-only update when only springs moved
      for (let pIdx = 0; pIdx < pools.length; pIdx++) {
        const pool = pools[pIdx]
        if (touchedPool0[pIdx] && pool.lod0.count > 0) {
          pool.bloom0.clearUpdateRanges()
          pool.bloom0.addUpdateRange(0, pool.lod0.count)
          pool.bloom0.needsUpdate = true
        }
        if (touchedPool1[pIdx] && pool.lod1.count > 0) {
          pool.bloom1.clearUpdateRanges()
          pool.bloom1.addUpdateRange(0, pool.lod1.count)
          pool.bloom1.needsUpdate = true
        }
      }
    }
  })

  return (
    <group>
      {pools.map((p) => (
        <group key={p.id}>
          <primitive object={p.lod0} />
          <primitive object={p.lod1} />
        </group>
      ))}
      <points geometry={keepsakeGeo} material={keepsakeMat} frustumCulled={false} />
      <points geometry={burstGeo} material={burstMat} frustumCulled={false} renderOrder={4} />
    </group>
  )
}
