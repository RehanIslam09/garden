import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mulberry32 } from '../../data/gardenLayout'
import { useGardenStore } from '../../state/gardenStore'
import { gardenUniforms } from '../uniforms'

const COUNTS = { high: 85, medium: 48, low: 24 }

function createCurvedPetalGeo(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(0.065, 0.085, 3, 4)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const ny = (y + 0.0425) / 0.085
    const taper = Math.sin(ny * Math.PI)
    pos.setX(i, x * (0.25 + 0.85 * taper))
    pos.setZ(i, Math.sin(ny * Math.PI) * 0.014 - (x * x) * 1.8)
  }
  g.computeVertexNormals()
  return g
}

interface PetalParticle {
  x: number
  y: number
  z: number
  fallSpeed: number
  rx: number
  ry: number
  rz: number
  vrx: number
  vry: number
  phase: number
  scale: number
}

/**
 * Instanced floating petals occasionally drifting across the garden in response
 * to the coherent wind vector.
 */
export default function FallingPetals() {
  const quality = useGardenStore((s) => s.quality)
  const count = COUNTS[quality]
  const meshRef = useRef<THREE.InstancedMesh>(null)

  const { geometry, material, particles, colors } = useMemo(() => {
    const rand = mulberry32(3199)
    const geo = createCurvedPetalGeo()
    const mat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#542038',
      emissiveIntensity: 0.35,
      roughness: 0.65,
      side: THREE.DoubleSide,
    })
    const list: PetalParticle[] = []
    const palette = [new THREE.Color('#f5b8cb'), new THREE.Color('#f7dbe6'), new THREE.Color('#d8c4f2'), new THREE.Color('#e88ba5')]
    const cols: THREE.Color[] = []
    for (let i = 0; i < count; i++) {
      list.push({
        x: (rand() - 0.5) * 32,
        y: 0.5 + rand() * 8.5,
        z: (rand() - 0.5) * 32,
        fallSpeed: 0.28 + rand() * 0.34,
        rx: rand() * Math.PI * 2,
        ry: rand() * Math.PI * 2,
        rz: rand() * Math.PI * 2,
        vrx: (rand() - 0.5) * 1.4,
        vry: (rand() - 0.5) * 1.8,
        phase: rand() * Math.PI * 2,
        scale: 0.75 + rand() * 0.65,
      })
      cols.push(palette[Math.floor(rand() * palette.length)])
    }
    return { geometry: geo, material: mat, particles: list, colors: cols }
  }, [count])

  useEffect(() => {
    const mesh = meshRef.current
    if (!mesh) return
    colors.forEach((c, i) => mesh.setColorAt(i, c))
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    return () => {
      geometry.dispose()
      material.dispose()
    }
  }, [geometry, material, colors])

  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame(({ clock }, delta) => {
    const mesh = meshRef.current
    if (!mesh) return
    const dt = Math.min(delta, 0.05)
    const t = clock.elapsedTime
    const wx = gardenUniforms.uWindDir.value.x
    const wz = gardenUniforms.uWindDir.value.y
    const ws = gardenUniforms.uWindStrength.value
    const px = gardenUniforms.uPlayer.value.x
    const pz = gardenUniforms.uPlayer.value.z

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]
      p.y -= p.fallSpeed * dt
      const flutter = Math.sin(t * 1.6 + p.phase) * 0.32
      p.x += (wx * 0.55 * ws + flutter) * dt
      p.z += (wz * 0.55 * ws + Math.cos(t * 1.3 + p.phase) * 0.22) * dt
      p.rx += p.vrx * dt
      p.ry += p.vry * dt

      // Wrap gracefully around player / clearing so density stays natural
      if (p.y < 0.25) {
        p.y = 7.0 + Math.random() * 2.5
        p.x = px * 0.35 + (Math.random() - 0.5) * 32
        p.z = pz * 0.35 + (Math.random() - 0.5) * 32
      }
      if (p.x - px > 24) p.x -= 48
      if (p.x - px < -24) p.x += 48
      if (p.z - pz > 24) p.z -= 48
      if (p.z - pz < -24) p.z += 48

      dummy.position.set(p.x, p.y, p.z)
      dummy.rotation.set(p.rx, p.ry, p.rz)
      dummy.scale.setScalar(p.scale)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return <instancedMesh ref={meshRef} args={[geometry, material, count]} frustumCulled={false} />
}
