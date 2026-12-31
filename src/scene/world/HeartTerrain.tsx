import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import {
  CLEARING_CENTER,
  CLEARING_RADIUS,
  PATH_HALF_WIDTH,
  heartSDF,
  heightAt,
  mulberry32,
  pathDistance,
} from '../../data/gardenLayout'
import { useGardenStore } from '../../state/gardenStore'

export const TERRAIN_SIZE = 140
export const MASK_EXTENT = 48

function loadPbrMap(path: string, repeat: number, srgb = false): THREE.Texture {
  const tex = new THREE.TextureLoader().load(path)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat, repeat)
  tex.anisotropy = 4
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/**
 * Generates a 512x512 RGBA ground mask covering [-MASK_EXTENT, MASK_EXTENT]:
 * R = stone path & central clearing mask
 * G = flower-bed dark soil mask
 * B = outer clearing / foliage density mask
 */
export function buildGroundMaskTexture(): THREE.CanvasTexture {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const data = img.data

  for (let py = 0; py < size; py++) {
    const z = ((py + 0.5) / size - 0.5) * 2 * MASK_EXTENT
    for (let px = 0; px < size; px++) {
      const x = ((px + 0.5) / size - 0.5) * 2 * MASK_EXTENT
      const idx = (py * size + px) * 4

      const rClear = Math.hypot(x - CLEARING_CENTER.x, z - CLEARING_CENTER.y)
      const pd = pathDistance(x, z)
      const clearAmt = 1 - THREE.MathUtils.smoothstep(rClear, CLEARING_RADIUS - 0.55, CLEARING_RADIUS + 0.35)
      const pathAmt = 1 - THREE.MathUtils.smoothstep(pd, PATH_HALF_WIDTH - 0.35, PATH_HALF_WIDTH + 0.35)
      const walkMask = Math.max(clearAmt, pathAmt)

      const sd = heartSDF(x, z)
      const borderBed =
        THREE.MathUtils.smoothstep(sd, -5.6, -4.6) * (1 - THREE.MathUtils.smoothstep(sd, -0.1, 0.7))
      const innerRingBed =
        THREE.MathUtils.smoothstep(rClear, CLEARING_RADIUS - 0.1, CLEARING_RADIUS + 0.7) *
        (1 - THREE.MathUtils.smoothstep(rClear, 7.0, 8.2))
      const soilMask = Math.max(borderBed, innerRingBed) * (1 - walkMask)

      const grassKeep = (1 - walkMask) * (1 - soilMask * 0.75)

      data[idx] = Math.round(walkMask * 255)
      data[idx + 1] = Math.round(soilMask * 255)
      data[idx + 2] = Math.round(grassKeep * 255)
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.NoColorSpace
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

export const sharedGroundMask: { texture: THREE.CanvasTexture | null } = { texture: null }

export function getGroundMask(): THREE.CanvasTexture {
  if (!sharedGroundMask.texture) {
    sharedGroundMask.texture = buildGroundMaskTexture()
  }
  return sharedGroundMask.texture
}

export const nightLightShared = {
  uNightMap: { value: null as THREE.Texture | null },
}

export default function HeartTerrain() {
  const quality = useGardenStore((s) => s.quality)
  const segments = quality === 'high' ? 220 : quality === 'medium' ? 160 : 110

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, segments, segments)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i)
      const z = pos.getZ(i)
      pos.setY(i, heightAt(x, z))
    }
    g.computeVertexNormals()
    return g
  }, [segments])

  const material = useMemo(() => {
    const grassDiff = loadPbrMap('/assets/textures/grass_ground/diff.jpg', 32, true)
    const grassNorm = loadPbrMap('/assets/textures/grass_ground/nor_gl.jpg', 32)
    const soilDiff = loadPbrMap('/assets/textures/farm_soil/diff.jpg', 1, true)
    const stoneDiff = loadPbrMap('/assets/textures/mossy_rock/diff.jpg', 1, true)
    const mask = getGroundMask()

    const m = new THREE.MeshStandardMaterial({
      map: grassDiff,
      normalMap: grassNorm,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.94,
      metalness: 0.02,
    })

    const ext = MASK_EXTENT.toFixed(1)
    const sz = TERRAIN_SIZE.toFixed(1)
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uMask = { value: mask }
      shader.uniforms.uSoil = { value: soilDiff }
      shader.uniforms.uStone = { value: stoneDiff }
      shader.uniforms.uNightMap = nightLightShared.uNightMap
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        )
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vWorldPos;
          uniform sampler2D uMask;
          uniform sampler2D uSoil;
          uniform sampler2D uStone;
          uniform sampler2D uNightMap;`,
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          vec2 muv = clamp((vWorldPos.xz + ${ext}) / (2.0 * ${ext}), 0.0, 1.0);
          muv.y = 1.0 - muv.y;
          vec4 msk = texture2D(uMask, muv);

          // Rich nocturnal botanical lawn tint
          float patchN = 0.5 + 0.5 * sin(vWorldPos.x * 0.23 + sin(vWorldPos.z * 0.19) * 1.6) * cos(vWorldPos.z * 0.21);
          vec3 grassCol = diffuseColor.rgb * mix(vec3(0.28, 0.55, 0.34), vec3(0.36, 0.64, 0.40), patchN);

          // Dark moist soil in flower beds
          vec3 soilCol = texture2D(uSoil, vWorldPos.xz / 2.2).rgb * vec3(0.45, 0.38, 0.34);

          // Cool moonlit stone pathway with subtle cobblestone grout modulation
          vec3 stoneTex = texture2D(uStone, vWorldPos.xz / 2.8).rgb * vec3(0.56, 0.58, 0.66);
          float cobble = sin(vWorldPos.x * 6.5) * cos(vWorldPos.z * 6.5);
          stoneTex *= 0.88 + 0.12 * smoothstep(-0.3, 0.6, cobble);

          vec3 groundCol = mix(grassCol, soilCol, msk.g * 0.88);
          groundCol = mix(groundCol, stoneTex, msk.r);

          // Subtle perimeter fade into dark hillside moss beyond ${sz}
          float edgeFade = smoothstep(32.0, 62.0, length(vWorldPos.xz));
          diffuseColor.rgb = mix(groundCol, grassCol * 0.55, edgeFade);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec2 nUv = clamp((vWorldPos.xz + ${ext}) / (2.0 * ${ext}), 0.0, 1.0);
          nUv.y = 1.0 - nUv.y;
          vec3 nLight = texture2D(uNightMap, nUv).rgb;
          totalEmissiveRadiance += diffuseColor.rgb * nLight * 1.25;`,
        )
    }
    m.customProgramCacheKey = () => 'heart-terrain-v1'
    return m
  }, [])

  // Natural stepping stones along the curved southern walk and ring border
  const steppingStones = useMemo(() => {
    const rand = mulberry32(901)
    const geo = new THREE.CylinderGeometry(0.42, 0.48, 0.09, 7)
    geo.scale(1.15, 1, 0.85)
    const mat = new THREE.MeshStandardMaterial({
      color: '#4e5263',
      roughness: 0.9,
      metalness: 0.05,
    })
    const matrices: THREE.Matrix4[] = []
    const dummy = new THREE.Object3D()

    // Stepping stones embedded gently along the southern path
    for (let z = 5.4; z <= 25.5; z += 1.35) {
      const t = Math.max(0, Math.min(1, (z - 1.5) / 24.5))
      const cx = Math.sin(t * Math.PI * 1.45) * 2.1 * (1 - t * 0.3)
      const x = cx + (rand() - 0.5) * 0.38
      const y = heightAt(x, z) - 0.02
      dummy.position.set(x, y, z)
      dummy.rotation.set((rand() - 0.5) * 0.04, rand() * Math.PI * 2, (rand() - 0.5) * 0.04)
      const s = 0.72 + rand() * 0.36
      dummy.scale.set(s, 1, s * (0.85 + rand() * 0.3))
      dummy.updateMatrix()
      matrices.push(dummy.matrix.clone())
    }

    // Low border stones outlining the outer rim of the heart (subtle architectural framing)
    for (let i = 0; i < 96; i++) {
      const t = (i / 96) * Math.PI * 2
      const bx = 16 * Math.pow(Math.sin(t), 3) * 1.62
      const bz = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 1.62
      // Skip southern entrance gap
      if (bz > 23.0 && Math.abs(bx) < 2.4) continue
      const len = Math.hypot(bx, bz) || 1
      const ox = bx + (bx / len) * 0.75 + (rand() - 0.5) * 0.25
      const oz = bz + (bz / len) * 0.75 + (rand() - 0.5) * 0.25
      dummy.position.set(ox, heightAt(ox, oz) + 0.02, oz)
      dummy.rotation.set((rand() - 0.5) * 0.12, rand() * Math.PI * 2, (rand() - 0.5) * 0.12)
      const s = 0.55 + rand() * 0.45
      dummy.scale.set(s, 1.4 + rand() * 0.8, s)
      dummy.updateMatrix()
      matrices.push(dummy.matrix.clone())
    }

    const mesh = new THREE.InstancedMesh(geo, mat, matrices.length)
    matrices.forEach((mtx, i) => mesh.setMatrixAt(i, mtx))
    mesh.instanceMatrix.needsUpdate = true
    mesh.receiveShadow = true
    mesh.castShadow = true
    return mesh
  }, [])

  // Sheltering outer multi-tiered pine silhouettes outside the heart garden
  const outerTrees = useMemo(() => {
    const rand = mulberry32(4411)
    const trunkGeo = new THREE.CylinderGeometry(0.16, 0.28, 2.8, 7)
    trunkGeo.translate(0, 1.0, 0)
    // Two-tier layered pine silhouette merged into one geometry
    const lowTier = new THREE.ConeGeometry(1.75, 3.4, 9)
    lowTier.translate(0, 3.1, 0)
    const topTier = new THREE.ConeGeometry(1.22, 3.1, 9)
    topTier.translate(0, 5.0, 0)

    const trunkMat = new THREE.MeshStandardMaterial({ color: '#261e1a', roughness: 0.95 })
    const crownMat = new THREE.MeshStandardMaterial({ color: '#172821', roughness: 0.88 })

    const count = quality === 'low' ? 36 : 68
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count)
    const lowCrowns = new THREE.InstancedMesh(lowTier, crownMat, count)
    const topCrowns = new THREE.InstancedMesh(topTier, crownMat, count)
    const dummy = new THREE.Object3D()

    let placed = 0
    for (let attempt = 0; attempt < 420 && placed < count; attempt++) {
      const a = rand() * Math.PI * 2
      const r = 27 + rand() * 23
      const x = Math.cos(a) * r
      const z = Math.sin(a) * r
      const sd = heartSDF(x, z)
      if (sd < 5.0) continue
      if (z > 22 && Math.abs(x) < 6) continue
      // Sink trunk base slightly into the slope so steep ridges never show gaps
      const y = heightAt(x, z) - 0.38
      const s = 0.82 + rand() * 0.92
      dummy.position.set(x, y, z)
      dummy.rotation.set((rand() - 0.5) * 0.03, rand() * Math.PI * 2, (rand() - 0.5) * 0.03)
      dummy.scale.set(s, s * (0.9 + rand() * 0.4), s)
      dummy.updateMatrix()
      trunks.setMatrixAt(placed, dummy.matrix)
      lowCrowns.setMatrixAt(placed, dummy.matrix)
      topCrowns.setMatrixAt(placed, dummy.matrix)
      placed++
    }
    trunks.count = lowCrowns.count = topCrowns.count = placed
    trunks.instanceMatrix.needsUpdate = true
    lowCrowns.instanceMatrix.needsUpdate = true
    topCrowns.instanceMatrix.needsUpdate = true
    trunks.castShadow = lowCrowns.castShadow = topCrowns.castShadow = quality !== 'low'
    lowCrowns.receiveShadow = topCrowns.receiveShadow = true
    return { trunks, lowCrowns, topCrowns }
  }, [quality])

  useEffect(() => {
    return () => {
      geometry.dispose()
      material.dispose()
      steppingStones.geometry.dispose()
      ;(steppingStones.material as THREE.Material).dispose()
      outerTrees.trunks.geometry.dispose()
      ;(outerTrees.trunks.material as THREE.Material).dispose()
      outerTrees.lowCrowns.geometry.dispose()
      outerTrees.topCrowns.geometry.dispose()
      ;(outerTrees.lowCrowns.material as THREE.Material).dispose()
    }
  }, [geometry, material, steppingStones, outerTrees])

  return (
    <group>
      <mesh geometry={geometry} material={material} receiveShadow />
      <primitive object={steppingStones} />
      <primitive object={outerTrees.trunks} />
      <primitive object={outerTrees.lowCrowns} />
      <primitive object={outerTrees.topCrowns} />
    </group>
  )
}
