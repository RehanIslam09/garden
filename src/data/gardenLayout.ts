import * as THREE from 'three'
import { FLOWER_KEEPSAKES, type KeepsakeConfig } from './messages'
import type { SpeciesId } from './species'

/** Deterministic PRNG (Mulberry32) so the garden layout is stable across loads */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Heart garden scale: ~52 m wide, ~48 m north-south.
 * Parametric curve oriented so the cleft & twin lobes face -Z (North, toward the Moon & Milky Way)
 * and the pointed entrance tip faces +Z (South).
 */
export const HEART_SCALE = 1.62 // 16 * 1.62 ≈ 25.9 m half-width
const POLY_SAMPLES = 256

interface HeartSample {
  x: number
  z: number
}

const HEART_POLY: HeartSample[] = (() => {
  const pts: HeartSample[] = []
  for (let i = 0; i < POLY_SAMPLES; i++) {
    const t = (i / POLY_SAMPLES) * Math.PI * 2
    const x = 16 * Math.pow(Math.sin(t), 3) * HEART_SCALE
    // Negated Y so t=0 (cleft/lobes) is at -Z (North) and t=PI (tip) is at +Z (South)
    const z = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * HEART_SCALE
    pts.push({ x, z })
  }
  return pts
})()

/**
 * Exact 2D Signed Distance Function to the heart boundary (in meters).
 * Negative = inside the heart garden; 0 = on the heart perimeter; Positive = outside.
 */
export function heartSDF(x: number, z: number): number {
  let minD2 = Infinity
  let sign = 1
  const n = HEART_POLY.length
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = HEART_POLY[j].x
    const az = HEART_POLY[j].z
    const bx = HEART_POLY[i].x
    const bz = HEART_POLY[i].z
    const ex = bx - ax
    const ez = bz - az
    const wx = x - ax
    const wz = z - az
    const proj = Math.max(0, Math.min(1, (wx * ex + wz * ez) / (ex * ex + ez * ez || 1)))
    const dx = wx - ex * proj
    const dz = wz - ez * proj
    const d2 = dx * dx + dz * dz
    if (d2 < minD2) minD2 = d2

    // Winding / ray-cast inside-outside test
    const cond = (az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az || 1e-9) + ax
    if (cond) sign = -sign
  }
  return sign * Math.sqrt(minD2)
}

/** Central sanctuary clearing center & radius */
export const CLEARING_CENTER = new THREE.Vector2(0, 1.5)
export const CLEARING_RADIUS = 4.6

/** Curved stone pathways */
export function pathCenterX(z: number): number {
  // Gently S-curving entrance walkway from South tip (z = +26) to central clearing (z = +1.5)
  const t = Math.max(0, Math.min(1, (z - 1.5) / 24.5))
  return Math.sin(t * Math.PI * 1.45) * 2.1 * (1 - t * 0.3)
}

/** Distance in meters to the nearest stone path (main entrance, ring around clearing, or lobe loops) */
export function pathDistance(x: number, z: number): number {
  let d = Infinity

  // 1. Southern entrance walk (z from +4.5 to +27)
  if (z >= 4.0 && z <= 28.0) {
    const cx = pathCenterX(z)
    d = Math.min(d, Math.abs(x - cx))
  } else if (z > 28.0) {
    d = Math.min(d, Math.hypot(x - pathCenterX(28.0), z - 28.0))
  }

  // 2. Central clearing stone ring & plaza edge
  const rClear = Math.hypot(x - CLEARING_CENTER.x, z - CLEARING_CENTER.y)
  d = Math.min(d, Math.abs(rClear - 4.2))

  // 3. Two gentle curved lobe stroll paths branching from clearing into West & East heart lobes
  // Left lobe arc: centered around (-9.5, -5.5), radius ~8.5 m
  const dLeft = Math.abs(Math.hypot(x + 9.2, z + 4.8) - 9.4)
  if (x < 0.5 && z < 4.0) d = Math.min(d, dLeft)

  // Right lobe arc: centered around (+9.5, -5.5), radius ~8.5 m
  const dRight = Math.abs(Math.hypot(x - 9.2, z + 4.8) - 9.4)
  if (x > -0.5 && z < 4.0) d = Math.min(d, dRight)

  return d
}

export const PATH_HALF_WIDTH = 1.15

export function isOnWalkway(x: number, z: number): boolean {
  const rClear = Math.hypot(x - CLEARING_CENTER.x, z - CLEARING_CENTER.y)
  if (rClear < CLEARING_RADIUS) return true
  return pathDistance(x, z) < PATH_HALF_WIDTH
}

/**
 * Natural organic terrain elevation:
 * - Central clearing sits on a gentle, flat-topped knoll (y ≈ 0.35 m) for clean bench & path grounding.
 * - Inner meadow undulates softly.
 * - Outer perimeter beyond the heart swells gently into surrounding moonlit hills.
 */
export function heightAt(x: number, z: number): number {
  const rClear = Math.hypot(x - CLEARING_CENTER.x, z - CLEARING_CENTER.y)
  const clearingFlatten = THREE.MathUtils.smoothstep(rClear, 3.6, 8.5)
  const pathFlatten = THREE.MathUtils.smoothstep(pathDistance(x, z), 0.9, 2.8)
  const flatFactor = Math.min(clearingFlatten, pathFlatten)

  const rolling =
    Math.sin(x * 0.085 + 0.4) * Math.cos(z * 0.075 - 0.3) * 0.48 +
    Math.sin(x * 0.19 - z * 0.14) * 0.14

  const sd = heartSDF(x, z)
  // Gentle bowl rise outside the heart boundary so the garden sits in a sheltered dell
  const outerRim = sd > 1.5 ? Math.min(4.8, Math.pow((sd - 1.5) * 0.14, 1.35) * 1.4) : 0
  // Subtle raised berm right along the heart flower-bed border
  const borderBerm = Math.exp(-Math.pow((sd + 2.4) / 2.6, 2)) * 0.24

  return 0.35 + (rolling + borderBerm) * flatFactor + outerRim
}

export function terrainNormal(x: number, z: number): THREE.Vector3 {
  const e = 0.25
  const hL = heightAt(x - e, z)
  const hR = heightAt(x + e, z)
  const hD = heightAt(x, z - e)
  const hU = heightAt(x, z + e)
  return new THREE.Vector3(hL - hR, 2 * e, hD - hU).normalize()
}

/** Central wooden bench & lantern coordinates */
export const BENCH_POS = new THREE.Vector3(0, heightAt(0, 1.6), 1.6)
export const BENCH_YAW = 0 // Facing -Z (North toward the heart lobes, moon & heart constellation)
export const LANTERN_POS = new THREE.Vector3(-1.75, heightAt(-1.75, 1.15), 1.15)

/** Circular colliders for walking collision */
export interface Collider {
  x: number
  z: number
  r: number
}

export const WORLD_COLLIDERS: Collider[] = [
  // Bench footprint (approximated by two overlapping circles along X)
  { x: -0.65, z: BENCH_POS.z, r: 0.72 },
  { x: 0.65, z: BENCH_POS.z, r: 0.72 },
  // Lantern post beside the bench
  { x: LANTERN_POS.x, z: LANTERN_POS.z, r: 0.38 },
]

/** Clamp player position softly within the heart garden + outer stroll rim */
export function clampToGarden(x: number, z: number): [number, number] {
  const sd = heartSDF(x, z)
  const maxOutside = 2.6
  if (sd <= maxOutside) return [x, z]
  // Compute approximate inward gradient of heartSDF
  const e = 0.2
  const gx = (heartSDF(x + e, z) - heartSDF(x - e, z)) / (2 * e)
  const gz = (heartSDF(x, z + e) - heartSDF(x, z - e)) / (2 * e)
  const len = Math.hypot(gx, gz) || 1
  const push = sd - maxOutside
  return [x - (gx / len) * push, z - (gz / len) * push]
}

export interface FlowerPlacement {
  id: string
  species: SpeciesId
  x: number
  y: number
  z: number
  yaw: number
  scale: number
  colorHex: string
  tiltX: number
  tiltZ: number
  keepsake?: KeepsakeConfig
}

/**
 * Bridson Poisson-disc sampling inside the heart garden, separated into:
 * 1. Dense heart-border ribbon (`heartSDF in [-5.4, 0.4]`) forming a vivid heart silhouette
 * 2. Inner meadow drifts & clusters (`heartSDF < -5.4`) leaving clearings & walkways open
 * 3. Guaranteed keepsake placements at curated romantic landmarks
 */
export function generateFlowerPlacements(
  speciesPalette: Record<SpeciesId, string[]>,
  targetBorderCount = 2100,
  targetMeadowCount = 1350,
  targetTulipFillCount = 1450,
): FlowerPlacement[] {
  const rand = mulberry32(202612)
  const placements: FlowerPlacement[] = []

  // Fast global 2D spatial hash for O(1) collision checks across all passes
  const GLOBAL_CELL = 0.55
  const MIN_X = -30
  const MAX_X = 30
  const MIN_Z = -28
  const MAX_Z = 30
  const G_COLS = Math.ceil((MAX_X - MIN_X) / GLOBAL_CELL)
  const G_ROWS = Math.ceil((MAX_Z - MIN_Z) / GLOBAL_CELL)
  const occGrid: number[][] = Array.from({ length: G_COLS * G_ROWS }, () => [])
  const occPoints: { x: number; z: number; r: number }[] = []

  const registerOccupied = (x: number, z: number, r: number) => {
    const idx = occPoints.length
    occPoints.push({ x, z, r })
    const gx = Math.floor((x - MIN_X) / GLOBAL_CELL)
    const gz = Math.floor((z - MIN_Z) / GLOBAL_CELL)
    if (gx >= 0 && gx < G_COLS && gz >= 0 && gz < G_ROWS) {
      occGrid[gz * G_COLS + gx].push(idx)
    }
  }

  const canPlaceGlobal = (x: number, z: number, minDist: number): boolean => {
    if (x < MIN_X || x >= MAX_X || z < MIN_Z || z >= MAX_Z) return false
    if (isOnWalkway(x, z)) return false
    const rClear = Math.hypot(x - CLEARING_CENTER.x, z - CLEARING_CENTER.y)
    if (rClear < CLEARING_RADIUS + 0.12) return false
    const gx = Math.floor((x - MIN_X) / GLOBAL_CELL)
    const gz = Math.floor((z - MIN_Z) / GLOBAL_CELL)
    const span = Math.ceil(Math.max(minDist, 0.75) / GLOBAL_CELL) + 1
    for (let dz = -span; dz <= span; dz++) {
      const nz = gz + dz
      if (nz < 0 || nz >= G_ROWS) continue
      for (let dx = -span; dx <= span; dx++) {
        const nx = gx + dx
        if (nx < 0 || nx >= G_COLS) continue
        const bucket = occGrid[nz * G_COLS + nx]
        for (let b = 0; b < bucket.length; b++) {
          const o = occPoints[bucket[b]]
          const req = Math.max(minDist, o.r)
          const ddx = x - o.x
          const ddz = z - o.z
          if (ddx * ddx + ddz * ddz < req * req) return false
        }
      }
    }
    return true
  }

  // 1. Curated keepsake blooms first (so nothing overlaps them)
  for (const ks of FLOWER_KEEPSAKES) {
    const [ax, az] = ks.anchor ?? [0, 8]
    const x = ax
    const z = az
    const sp = (ks.speciesId as SpeciesId) || 'rose'
    const pal = speciesPalette[sp]
    placements.push({
      id: ks.id,
      species: sp,
      x,
      y: heightAt(x, z),
      z,
      yaw: rand() * Math.PI * 2,
      scale: 1.18,
      colorHex: pal[0],
      tiltX: (rand() - 0.5) * 0.06,
      tiltZ: (rand() - 0.5) * 0.06,
      keepsake: ks,
    })
    registerOccupied(x, z, 0.72)
  }

  // Helper: spatial-grid Bridson Poisson-disc sampler with optional systematic lattice seeding
  const poissonScatter = (
    minRadius: number,
    maxCount: number,
    domainFilter: (x: number, z: number) => boolean,
    speciesPicker: (x: number, z: number) => SpeciesId,
    latticeSeedStep = 0,
  ) => {
    const cellSize = minRadius / Math.SQRT2
    const cols = Math.ceil((MAX_X - MIN_X) / cellSize)
    const rows = Math.ceil((MAX_Z - MIN_Z) / cellSize)
    const grid = new Int32Array(cols * rows).fill(-1)
    const points: { x: number; z: number }[] = []
    const active: number[] = []

    const toGrid = (x: number, z: number) => [
      Math.floor((x - MIN_X) / cellSize),
      Math.floor((z - MIN_Z) / cellSize),
    ]

    const fits = (x: number, z: number) => {
      if (x < MIN_X || x >= MAX_X || z < MIN_Z || z >= MAX_Z) return false
      if (!domainFilter(x, z)) return false
      if (!canPlaceGlobal(x, z, minRadius)) return false
      const [gx, gz] = toGrid(x, z)
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = gx + dx
          const nz = gz + dz
          if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue
          const idx = grid[nz * cols + nx]
          if (idx >= 0) {
            const p = points[idx]
            if ((p.x - x) ** 2 + (p.z - z) ** 2 < minRadius * minRadius) return false
          }
        }
      }
      return true
    }

    const addCandidate = (sx: number, sz: number) => {
      if (!fits(sx, sz)) return false
      const idx = points.length
      points.push({ x: sx, z: sz })
      active.push(idx)
      const [gx, gz] = toGrid(sx, sz)
      grid[gz * cols + gx] = idx
      return true
    }

    if (latticeSeedStep > 0) {
      // Systematic jittered lattice seeding ensures zero missed gaps anywhere in the heart
      for (let sz = MIN_Z + 0.5; sz < MAX_Z - 0.5; sz += latticeSeedStep) {
        for (let sx = MIN_X + 0.5; sx < MAX_X - 0.5; sx += latticeSeedStep) {
          if (points.length >= maxCount * 2) break
          addCandidate(sx + (rand() - 0.5) * latticeSeedStep * 0.7, sz + (rand() - 0.5) * latticeSeedStep * 0.7)
        }
      }
    } else {
      for (let s = 0; s < 120; s++) {
        addCandidate(MIN_X + rand() * (MAX_X - MIN_X), MIN_Z + rand() * (MAX_Z - MIN_Z))
      }
    }

    while (active.length > 0 && points.length < maxCount * 2) {
      const aIdx = Math.floor(rand() * active.length)
      const p = points[active[aIdx]]
      let added = false
      for (let k = 0; k < 20; k++) {
        const angle = rand() * Math.PI * 2
        const dist = minRadius * (1 + rand())
        if (addCandidate(p.x + Math.cos(angle) * dist, p.z + Math.sin(angle) * dist)) {
          added = true
          break
        }
      }
      if (!added) active.splice(aIdx, 1)
    }

    // Shuffle and take up to maxCount
    for (let i = points.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1))
      ;[points[i], points[j]] = [points[j], points[i]]
    }

    const chosen = points.slice(0, maxCount)
    for (let i = 0; i < chosen.length; i++) {
      const { x, z } = chosen[i]
      const species = speciesPicker(x, z)
      const pal = speciesPalette[species]
      const drift = Math.sin(x * 0.22 + z * 0.18) * 0.5 + 0.5
      const cIdx = Math.min(
        pal.length - 1,
        Math.floor(drift * pal.length * 0.8 + rand() * pal.length * 0.35) % pal.length,
      )
      placements.push({
        id: `fl-${placements.length}`,
        species,
        x,
        y: heightAt(x, z),
        z,
        yaw: rand() * Math.PI * 2,
        scale: 0.78 + rand() * 0.44,
        colorHex: pal[cIdx],
        tiltX: (rand() - 0.5) * 0.12,
        tiltZ: (rand() - 0.5) * 0.12,
      })
      registerOccupied(x, z, minRadius * 0.86)
    }
  }

  // 2. Dense Heart Border Ribbon (makes the heart shape unmistakably lush from both ground & aerial view)
  poissonScatter(
    0.47,
    targetBorderCount,
    (x, z) => {
      const sd = heartSDF(x, z)
      return sd >= -5.3 && sd <= 0.45
    },
    (x, z) => {
      const sd = heartSDF(x, z)
      const n = Math.sin(x * 0.3 + z * 0.25)
      if (sd > -1.8) {
        if (n > 0.25) return 'rose'
        if (n < -0.25) return 'lavender'
        return rand() < 0.55 ? 'rose' : 'tulip'
      }
      if (sd > -3.5) {
        const r = rand()
        if (r < 0.32) return 'tulip'
        if (r < 0.56) return 'lily'
        if (r < 0.78) return 'lavender'
        return 'rose'
      }
      return rand() < 0.48 ? 'daisy' : 'wildflower'
    },
    0.95,
  )

  // 3. Inner Meadow Botanical Clusters (lush drifts of lilies, lavender, roses, daisies, wildflowers)
  poissonScatter(
    0.55,
    targetMeadowCount,
    (x, z) => {
      const sd = heartSDF(x, z)
      if (sd >= -5.3) return false
      const rClear = Math.hypot(x - CLEARING_CENTER.x, z - CLEARING_CENTER.y)
      if (rClear < 7.8) return true
      const cluster =
        Math.sin(x * 0.24 + 1.1) * Math.cos(z * 0.22 - 0.6) +
        0.5 * Math.sin((x + z) * 0.17)
      return cluster > -0.15
    },
    (x, z) => {
      const rClear = Math.hypot(x - CLEARING_CENTER.x, z - CLEARING_CENTER.y)
      if (rClear < 7.8) {
        const r = rand()
        if (r < 0.28) return 'rose'
        if (r < 0.52) return 'lily'
        if (r < 0.76) return 'lavender'
        return 'tulip'
      }
      const zone = Math.sin(x * 0.18 - z * 0.15)
      if (zone > 0.4) return rand() < 0.58 ? 'lavender' : 'lily'
      if (zone < -0.4) return rand() < 0.55 ? 'daisy' : 'wildflower'
      const r = rand()
      if (r < 0.26) return 'wildflower'
      if (r < 0.5) return 'daisy'
      if (r < 0.75) return 'tulip'
      return 'rose'
    },
    1.1,
  )

  // 4. Tulip Gap-Fill Pass: fills every remaining gap & border pocket across the heart with Moonlit Tulips
  poissonScatter(
    0.49,
    targetTulipFillCount,
    (x, z) => {
      const sd = heartSDF(x, z)
      return sd < 0.25
    },
    () => 'tulip',
    0.72,
  )

  return placements
}
