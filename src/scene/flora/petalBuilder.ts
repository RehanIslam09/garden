import * as THREE from 'three'

/**
 * Adapted from Fleur 3D (MIT License, Copyright (c) 2026 RAJ)
 * `reference_sources/fleur-3d/script.js` — `petalGeometry` integrated surface curvature
 * and vertex-color vein shading, extended with botanical shape parameters (widthBias, tipPinch,
 * notch, cup) and per-vertex shader attributes for instanced bloom & wind animation.
 */
export class FlowerMeshBuilder {
  readonly positions: number[] = []
  readonly colors: number[] = []
  readonly parts: number[] = [] // 0 = stem/leaf, 1 = petal, 2 = center/stamen
  readonly tints: number[] = [] // 1 = multiply by instanceColor, 0 = keep vertex color
  readonly pivots: number[] = [] // local head pivot for vertex-shader bloom unfurling
  readonly indices: number[] = []

  get vertexCount(): number {
    return this.positions.length / 3
  }

  addVertex(
    p: THREE.Vector3,
    c: THREE.Color,
    part: number,
    tint: number,
    pivot: THREE.Vector3,
  ): number {
    this.positions.push(p.x, p.y, p.z)
    this.colors.push(c.r, c.g, c.b)
    this.parts.push(part)
    this.tints.push(tint)
    this.pivots.push(pivot.x, pivot.y, pivot.z)
    return this.vertexCount - 1
  }

  addTube(
    curve: THREE.Curve<THREE.Vector3>,
    segments: number,
    rBase: number,
    rTip: number,
    radialSegs: number,
    color: THREE.Color,
    part = 0,
    pivot = ZERO_VEC,
  ): void {
    const baseIdx = this.vertexCount
    const up = new THREE.Vector3(0, 1, 0)
    const right = new THREE.Vector3()
    const binorm = new THREE.Vector3()

    for (let i = 0; i <= segments; i++) {
      const t = i / segments
      const pt = curve.getPoint(t)
      const tan = curve.getTangent(t).normalize()
      const ref = Math.abs(tan.y) > 0.94 ? X_AXIS : up
      right.crossVectors(tan, ref).normalize()
      binorm.crossVectors(tan, right).normalize()
      const r = THREE.MathUtils.lerp(rBase, rTip, t)
      const shade = 0.78 + 0.22 * t
      const col = color.clone().multiplyScalar(shade)

      for (let j = 0; j <= radialSegs; j++) {
        const a = (j / radialSegs) * Math.PI * 2
        const vPos = pt
          .clone()
          .addScaledVector(right, Math.cos(a) * r)
          .addScaledVector(binorm, Math.sin(a) * r)
        this.addVertex(vPos, col, part, 0, pivot)
      }
    }

    const stride = radialSegs + 1
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const a = baseIdx + i * stride + j
        const b = a + 1
        const c = a + stride
        const d = c + 1
        this.indices.push(a, c, b, b, c, d)
      }
    }
  }

  toGeometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3))
    g.setAttribute('aPart', new THREE.Float32BufferAttribute(this.parts, 1))
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.tints, 1))
    g.setAttribute('aPivot', new THREE.Float32BufferAttribute(this.pivots, 3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

const ZERO_VEC = new THREE.Vector3(0, 0, 0)
const X_AXIS = new THREE.Vector3(1, 0, 0)

export interface PetalParams {
  length: number
  width: number
  /** Base pitch angle from vertical (radians) */
  angle: number
  /** Progressive curl along the petal spine */
  curl: number
  /** Azimuthal orientation around pivot */
  az: number
  /** Origin of petal attachment */
  origin: THREE.Vector3
  /** Head pivot passed to shader for dynamic bloom unfurling */
  pivot: THREE.Vector3
  /** Neutral base & tip lightness multipliers (vertex color) so instanceColor tints cleanly */
  baseShade?: number
  tipShade?: number
  /** >1 shifts widest shoulder toward tip (spoon shape); 1 is symmetric */
  widthBias?: number
  widthPow?: number
  /** Narrows apex [0..1] */
  tipPinch?: number
  /** Heart-shaped cleft at tip [0..0.35] */
  notch?: number
  /** Lateral cupping depth */
  cup?: number
  /** Edge ruffle */
  ruffle?: number
  segU?: number
  segV?: number
  part?: number
  tint?: number
  /** Fixed color when tint = 0 (e.g., green leaves/sepals) */
  fixedColor?: THREE.Color
}

/**
 * Generates a curved parametric petal or leaf surface directly into a FlowerMeshBuilder.
 */
export function addParametricPetal(b: FlowerMeshBuilder, p: PetalParams): void {
  const N = p.segU ?? 10
  const M = p.segV ?? 6
  const widthBias = p.widthBias ?? 1.0
  const widthPow = p.widthPow ?? 0.72
  const tipPinch = p.tipPinch ?? 0.0
  const notch = p.notch ?? 0.0
  const cup = p.cup ?? 0.36
  const ruffle = p.ruffle ?? 0.025
  const baseShade = p.baseShade ?? 0.62
  const tipShade = p.tipShade ?? 1.04
  const part = p.part ?? 1
  const tint = p.tint ?? 1
  const baseColor = p.fixedColor ?? new THREE.Color(1, 1, 1)

  const baseIdx = b.vertexCount
  const cosAz = Math.cos(p.az)
  const sinAz = Math.sin(p.az)
  let r = 0
  let y = 0
  const tmpPos = new THREE.Vector3()
  const tmpCol = new THREE.Color()

  for (let i = 0; i <= N; i++) {
    const u = i / N
    const ph = p.angle + p.curl * u
    if (i > 0) {
      r += (Math.sin(ph) * p.length) / N
      y += (Math.cos(ph) * p.length) / N
    }
    const uw = Math.pow(u, widthBias)
    let w = p.width * Math.pow(Math.sin(Math.PI * uw), widthPow)
    w *= 1 - tipPinch * Math.pow(u, 2.6)

    for (let j = 0; j <= M; j++) {
      const v = (j / M) * 2 - 1 // [-1, 1]
      const v2 = v * v
      const notchDip = notch > 0 ? notch * p.length * Math.pow(u, 8) * Math.exp(-(v2 / 0.12)) : 0
      const rr = r - 0.18 * w * v2 + Math.sin(u * 15 + v * 5) * w * ruffle * v2 - notchDip * Math.sin(ph)
      const yy = y + cup * w * v2 - notchDip * Math.cos(ph)
      const lat = w * v

      tmpPos.set(
        p.origin.x + cosAz * rr - sinAz * lat,
        p.origin.y + yy,
        p.origin.z + sinAz * rr + cosAz * lat,
      )

      const vein = 0.94 + 0.06 * Math.cos(v * 20 + u * 4)
      const edgeHighlight = 1 + 0.12 * Math.pow(Math.abs(v), 2.5)
      const shade = THREE.MathUtils.lerp(baseShade, tipShade, Math.pow(u, 0.75)) * vein * edgeHighlight
      tmpCol.copy(baseColor).multiplyScalar(shade)

      b.addVertex(tmpPos, tmpCol, part, tint, p.pivot)
    }
  }

  const stride = M + 1
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const a = baseIdx + i * stride + j
      b.indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride)
    }
  }
}

/**
 * Adds a small domed or spherical blossom core / stamen cluster into the builder.
 */
export function addDomeCore(
  b: FlowerMeshBuilder,
  center: THREE.Vector3,
  radius: number,
  heightScale: number,
  color: THREE.Color,
  segs = 8,
  rings = 4,
  part = 2,
  pivot = center,
): void {
  const baseIdx = b.vertexCount
  const v = new THREE.Vector3()
  const c = new THREE.Color()

  for (let i = 0; i <= rings; i++) {
    const phi = (i / rings) * (Math.PI * 0.55)
    const rr = Math.sin(phi) * radius
    const yy = Math.cos(phi) * radius * heightScale
    const shade = 0.75 + 0.25 * (1 - i / rings)
    c.copy(color).multiplyScalar(shade)
    for (let j = 0; j <= segs; j++) {
      const th = (j / segs) * Math.PI * 2
      v.set(center.x + Math.cos(th) * rr, center.y + yy, center.z + Math.sin(th) * rr)
      b.addVertex(v, c, part, 0, pivot)
    }
  }

  const stride = segs + 1
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segs; j++) {
      const a = baseIdx + i * stride + j
      b.indices.push(a, a + stride, a + 1, a + 1, a + stride, a + stride + 1)
    }
  }
}
