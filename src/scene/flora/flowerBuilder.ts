import * as THREE from 'three'
import type { SpeciesId } from '../../data/species'
import { FlowerMeshBuilder, addDomeCore, addParametricPetal } from './petalBuilder'

const STEM_GREEN = new THREE.Color('#284c2a')
const LEAF_GREEN = new THREE.Color('#356634')
const SAGE_GREEN = new THREE.Color('#4b6b4d')
const GOLD_CORE = new THREE.Color('#ebb844')
const AMBER_CORE = new THREE.Color('#c47d24')
const ROSE_CENTER = new THREE.Color('#f0c869')

export interface DualLodGeometry {
  lod0: THREE.BufferGeometry
  lod1: THREE.BufferGeometry
}

function addStemAndLeaves(
  b: FlowerMeshBuilder,
  height: number,
  leanX: number,
  leanZ: number,
  radius: number,
  leafCount: number,
  leafLen: number,
  leafWidth: number,
  detail: boolean,
  leafColor = LEAF_GREEN,
  leafAngle = 1.05,
): THREE.Vector3 {
  const start = new THREE.Vector3(0, -0.02, 0)
  const mid = new THREE.Vector3(leanX * 0.45, height * 0.52, leanZ * 0.45)
  const end = new THREE.Vector3(leanX, height, leanZ)
  const curve = new THREE.QuadraticBezierCurve3(start, mid, end)

  b.addTube(curve, detail ? 8 : 4, radius, radius * 0.68, detail ? 6 : 4, STEM_GREEN, 0, end)

  const actualLeaves = detail ? leafCount : Math.max(1, Math.floor(leafCount / 2))
  for (let i = 0; i < actualLeaves; i++) {
    const t = 0.2 + (i / Math.max(1, actualLeaves)) * 0.48
    const pt = curve.getPoint(t)
    const az = i * 2.39996 + 0.4
    addParametricPetal(b, {
      length: leafLen * (0.85 + 0.25 * (1 - t)),
      width: leafWidth,
      angle: leafAngle,
      curl: 0.45,
      az,
      origin: pt,
      pivot: end,
      part: 0,
      tint: 0,
      fixedColor: leafColor,
      baseShade: 0.72,
      tipShade: 1.05,
      cup: 0.24,
      ruffle: 0.01,
      segU: detail ? 5 : 2,
      segV: detail ? 4 : 2,
    })
  }
  return end
}

/** 1. Rose: layered spiral rings with cupped broad petals + green sepals */
function buildRose(detail: boolean): THREE.BufferGeometry {
  const b = new FlowerMeshBuilder()
  const head = addStemAndLeaves(b, 0.72, 0.04, 0.02, 0.017, 3, 0.21, 0.075, detail)

  const rings = detail
    ? [
        { n: 8, len: 0.19, wid: 0.14, ang: 0.92, curl: 0.58, y: 0.0, shade: 0.95 },
        { n: 7, len: 0.16, wid: 0.125, ang: 0.65, curl: 0.68, y: 0.012, shade: 0.85 },
        { n: 5, len: 0.13, wid: 0.105, ang: 0.38, curl: 0.78, y: 0.024, shade: 0.72 },
        { n: 3, len: 0.095, wid: 0.08, ang: 0.15, curl: 0.88, y: 0.032, shade: 0.58 },
      ]
    : [
        { n: 6, len: 0.19, wid: 0.145, ang: 0.88, curl: 0.55, y: 0.0, shade: 0.95 },
        { n: 4, len: 0.13, wid: 0.11, ang: 0.42, curl: 0.72, y: 0.02, shade: 0.72 },
      ]

  rings.forEach((ring, rk) => {
    for (let j = 0; j < ring.n; j++) {
      const az = (j / ring.n) * Math.PI * 2 + rk * 0.46
      const origin = new THREE.Vector3(head.x, head.y + ring.y, head.z)
      addParametricPetal(b, {
        length: ring.len,
        width: ring.wid,
        angle: ring.ang,
        curl: ring.curl,
        az,
        origin,
        pivot: head,
        widthBias: 1.35,
        widthPow: 0.65,
        cup: 0.42,
        baseShade: ring.shade * 0.62,
        tipShade: ring.shade * 1.08,
        segU: detail ? 5 : 3,
        segV: detail ? 4 : 2,
      })
    }
  })

  if (detail) {
    // Green calyx sepals cradling the bloom
    for (let k = 0; k < 5; k++) {
      addParametricPetal(b, {
        length: 0.11,
        width: 0.035,
        angle: 1.48,
        curl: 0.4,
        az: (k / 5) * Math.PI * 2 + 0.2,
        origin: new THREE.Vector3(head.x, head.y - 0.01, head.z),
        pivot: head,
        part: 0,
        tint: 0,
        fixedColor: STEM_GREEN,
        tipPinch: 0.6,
        segU: 4,
        segV: 2,
      })
    }
    addDomeCore(b, head, 0.026, 0.8, ROSE_CENTER, 6, 3, 2, head)
  }

  return b.toGeometry()
}

/** 2. Tulip: twin alternating whorls of deep spoon-cupped petals + upright clasping leaves */
function buildTulip(detail: boolean): THREE.BufferGeometry {
  const b = new FlowerMeshBuilder()
  const head = addStemAndLeaves(b, 0.68, 0.025, -0.02, 0.018, 2, 0.36, 0.068, detail, LEAF_GREEN, 0.48)

  const whorls = detail ? [0, 1] : [0]
  whorls.forEach((w) => {
    const count = detail ? 3 : 5
    for (let j = 0; j < count; j++) {
      const az = (j / count) * Math.PI * 2 + w * (Math.PI / 3)
      addParametricPetal(b, {
        length: 0.26 - w * 0.015,
        width: 0.145,
        angle: 0.24 - w * 0.06,
        curl: 0.68,
        az,
        origin: new THREE.Vector3(head.x, head.y + w * 0.008, head.z),
        pivot: head,
        widthBias: 1.3,
        widthPow: 0.68,
        cup: 0.46,
        baseShade: 0.56,
        tipShade: 1.06,
        segU: detail ? 6 : 3,
        segV: detail ? 4 : 2,
      })
    }
  })

  if (detail) {
    addDomeCore(b, new THREE.Vector3(head.x, head.y + 0.02, head.z), 0.032, 1.4, GOLD_CORE, 6, 3, 2, head)
  }

  return b.toGeometry()
}

/** 3. Lily: six long star-flared recurved tepals + prominent stamens */
function buildLily(detail: boolean): THREE.BufferGeometry {
  const b = new FlowerMeshBuilder()
  const head = addStemAndLeaves(b, 0.82, 0.06, 0.03, 0.017, 4, 0.22, 0.052, detail)

  const count = 6
  for (let j = 0; j < count; j++) {
    const az = (j / count) * Math.PI * 2
    const inner = j % 2 === 1
    addParametricPetal(b, {
      length: inner ? 0.29 : 0.32,
      width: inner ? 0.088 : 0.098,
      angle: 0.78,
      curl: 0.82, // graceful outward recurve
      az,
      origin: new THREE.Vector3(head.x, head.y + (inner ? 0.012 : 0), head.z),
      pivot: head,
      widthBias: 0.9,
      widthPow: 0.78,
      tipPinch: 0.68,
      cup: 0.26,
      baseShade: 0.68,
      tipShade: 1.08,
      segU: detail ? 8 : 3,
      segV: detail ? 4 : 2,
    })
  }

  if (detail) {
    // 6 graceful arched stamens tipped with warm golden anthers
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.26
      const tip = new THREE.Vector3(head.x + Math.cos(a) * 0.085, head.y + 0.16, head.z + Math.sin(a) * 0.085)
      const mid = new THREE.Vector3(head.x + Math.cos(a) * 0.035, head.y + 0.09, head.z + Math.sin(a) * 0.035)
      const stamenCurve = new THREE.QuadraticBezierCurve3(head, mid, tip)
      b.addTube(stamenCurve, 4, 0.0045, 0.003, 4, new THREE.Color('#d8e2b8'), 2, head)
      addDomeCore(b, tip, 0.014, 0.9, GOLD_CORE, 5, 2, 2, head)
    }
  } else {
    addDomeCore(b, head, 0.035, 0.9, GOLD_CORE, 5, 2, 2, head)
  }

  return b.toGeometry()
}

/** 4. Daisy: crisp radiant ring of narrow ray florets around a warm domed disc */
function buildDaisy(detail: boolean): THREE.BufferGeometry {
  const b = new FlowerMeshBuilder()
  const head = addStemAndLeaves(b, 0.56, 0.03, -0.02, 0.013, 3, 0.16, 0.055, detail)

  const count = detail ? 18 : 10
  for (let j = 0; j < count; j++) {
    const az = (j / count) * Math.PI * 2 + (j % 2) * 0.04
    addParametricPetal(b, {
      length: 0.21,
      width: detail ? 0.042 : 0.062,
      angle: 1.44 + (j % 2) * 0.08,
      curl: 0.12,
      az,
      origin: new THREE.Vector3(head.x, head.y + (j % 2) * 0.005, head.z),
      pivot: head,
      widthBias: 1.15,
      widthPow: 0.6,
      tipPinch: 0.25,
      cup: 0.12,
      baseShade: 0.85,
      tipShade: 1.05,
      segU: detail ? 5 : 2,
      segV: detail ? 3 : 1,
    })
  }

  addDomeCore(b, new THREE.Vector3(head.x, head.y + 0.004, head.z), 0.058, 0.65, GOLD_CORE, detail ? 10 : 6, detail ? 4 : 2, 2, head)
  if (detail) {
    // Golden-angle seed spiral dots on center
    for (let s = 0; s < 14; s++) {
      const a = s * 2.39996
      const r = 0.042 * Math.sqrt(s / 14)
      const pt = new THREE.Vector3(head.x + Math.cos(a) * r, head.y + 0.024, head.z + Math.sin(a) * r)
      addDomeCore(b, pt, 0.009, 0.8, AMBER_CORE, 4, 2, 2, head)
    }
  }

  return b.toGeometry()
}

/** 5. Lavender: tall slender stalk with spiraling whorled floret clusters + sage leaves */
function buildLavender(detail: boolean): THREE.BufferGeometry {
  const b = new FlowerMeshBuilder()
  const top = addStemAndLeaves(b, 0.74, 0.045, 0.02, 0.011, 4, 0.18, 0.024, detail, SAGE_GREEN, 0.55)

  // Spike florets arranged along upper 42% of stem
  const tiers = detail ? 10 : 5
  const floretsPerTier = detail ? 4 : 3
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, -0.02, 0),
    new THREE.Vector3(0.045 * 0.45, 0.74 * 0.52, 0.02 * 0.45),
    top,
  )

  for (let ti = 0; ti < tiers; ti++) {
    const frac = 0.56 + (ti / (tiers - 1)) * 0.44
    const center = curve.getPoint(frac)
    const sizeScale = 1 - Math.abs(frac - 0.76) * 0.85
    for (let f = 0; f < floretsPerTier; f++) {
      const az = (f / floretsPerTier) * Math.PI * 2 + ti * 0.85
      addParametricPetal(b, {
        length: (detail ? 0.055 : 0.075) * sizeScale,
        width: (detail ? 0.032 : 0.046) * sizeScale,
        angle: 0.75,
        curl: 0.45,
        az,
        origin: center,
        pivot: center,
        cup: 0.5,
        baseShade: 0.65,
        tipShade: 1.12,
        segU: detail ? 3 : 1,
        segV: detail ? 2 : 1,
      })
    }
  }

  return b.toGeometry()
}

/** 6. Wildflower: airy branching spray of 3 small cupped 5-petal blossoms */
function buildWildflower(detail: boolean): THREE.BufferGeometry {
  const b = new FlowerMeshBuilder()
  const mainPivot = new THREE.Vector3(0.02, 0.5, 0)
  addStemAndLeaves(b, 0.48, 0.02, 0.01, 0.01, 2, 0.13, 0.04, detail)

  const branches = detail
    ? [
        { pos: new THREE.Vector3(0.02, 0.5, 0.01), tilt: 0.15, scale: 1.0 },
        { pos: new THREE.Vector3(-0.08, 0.41, 0.06), tilt: -0.35, scale: 0.82 },
        { pos: new THREE.Vector3(0.09, 0.39, -0.05), tilt: 0.35, scale: 0.78 },
      ]
    : [{ pos: new THREE.Vector3(0.02, 0.5, 0.01), tilt: 0.15, scale: 1.05 }]

  branches.forEach((br, bi) => {
    if (bi > 0) {
      const stemCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0.01, 0.24, 0),
        new THREE.Vector3(br.pos.x * 0.6, 0.34, br.pos.z * 0.6),
        br.pos,
      )
      b.addTube(stemCurve, 3, 0.007, 0.005, 4, STEM_GREEN, 0, mainPivot)
    }

    const petals = 5
    for (let j = 0; j < petals; j++) {
      const az = (j / petals) * Math.PI * 2 + bi * 0.5
      addParametricPetal(b, {
        length: 0.105 * br.scale,
        width: 0.058 * br.scale,
        angle: 1.08,
        curl: 0.28,
        az,
        origin: br.pos,
        pivot: br.pos,
        notch: 0.14,
        cup: 0.26,
        baseShade: 0.75,
        tipShade: 1.08,
        segU: detail ? 4 : 2,
        segV: detail ? 3 : 1,
      })
    }

    addDomeCore(b, br.pos, 0.022 * br.scale, 0.9, GOLD_CORE, detail ? 6 : 4, 2, 2, br.pos)
  })

  return b.toGeometry()
}

const BUILDERS: Record<SpeciesId, (detail: boolean) => THREE.BufferGeometry> = {
  rose: buildRose,
  tulip: buildTulip,
  lily: buildLily,
  daisy: buildDaisy,
  lavender: buildLavender,
  wildflower: buildWildflower,
}

export function buildAllSpeciesGeometries(): Record<SpeciesId, DualLodGeometry> {
  const result = {} as Record<SpeciesId, DualLodGeometry>
  for (const id of Object.keys(BUILDERS) as SpeciesId[]) {
    result[id] = {
      lod0: BUILDERS[id](true),
      lod1: BUILDERS[id](false),
    }
  }
  return result
}
