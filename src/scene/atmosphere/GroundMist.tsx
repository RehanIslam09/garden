import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { heightAt, mulberry32 } from '../../data/gardenLayout'
import { useGardenStore } from '../../state/gardenStore'
import { gardenUniforms } from '../uniforms'

interface MistPatch {
  baseX: number
  baseZ: number
  y: number
  scale: number
  speed: number
  phase: number
  baseOpacity: number
}

/**
 * Low-lying nocturnal mist blankets drifting smoothly with the wind over the meadow.
 */
export default function GroundMist() {
  const quality = useGardenStore((s) => s.quality)
  const count = quality === 'low' ? 6 : 12
  const groupRef = useRef<THREE.Group>(null)

  const { tex, patches, materials } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60)
    g.addColorStop(0, 'rgba(175, 192, 235, 0.16)')
    g.addColorStop(0.45, 'rgba(140, 158, 215, 0.08)')
    g.addColorStop(0.8, 'rgba(110, 130, 190, 0.025)')
    g.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
    const texture = new THREE.CanvasTexture(c)

    const rand = mulberry32(8831)
    const list: MistPatch[] = []
    const mats: THREE.MeshBasicMaterial[] = []
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rand() * 0.4
      const r = 6 + rand() * 17
      const bx = Math.cos(a) * r
      const bz = Math.sin(a) * r
      const op = 0.28 + rand() * 0.18
      list.push({
        baseX: bx,
        baseZ: bz,
        y: heightAt(bx, bz) + 0.22 + rand() * 0.25,
        scale: 11 + rand() * 8,
        speed: 0.14 + rand() * 0.12,
        phase: rand() * Math.PI * 2,
        baseOpacity: op,
      })
      mats.push(
        new THREE.MeshBasicMaterial({
          map: texture,
          transparent: true,
          opacity: op,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      )
    }
    return { tex: texture, patches: list, materials: mats }
  }, [count])

  useEffect(() => {
    return () => {
      tex.dispose()
      materials.forEach((m) => m.dispose())
    }
  }, [tex, materials])

  useFrame(({ clock }) => {
    const grp = groupRef.current
    if (!grp) return
    const t = clock.elapsedTime
    const wx = gardenUniforms.uWindDir.value.x
    const wz = gardenUniforms.uWindDir.value.y

    const children = grp.children
    for (let i = 0; i < children.length; i++) {
      const child = children[i]
      const p = patches[i]
      if (!p) continue
      const drift = Math.sin(t * p.speed + p.phase) * 2.4
      child.position.set(p.baseX + wx * drift, p.y, p.baseZ + wz * drift)
      child.rotation.z = p.phase + t * 0.025
      materials[i].opacity = p.baseOpacity * (0.75 + 0.25 * Math.sin(t * 0.35 + p.phase))
    }
  })

  return (
    <group ref={groupRef}>
      {patches.map((p, i) => (
        <mesh
          key={i}
          position={[p.baseX, p.y, p.baseZ]}
          rotation={[-Math.PI / 2, 0, p.phase]}
          scale={[p.scale, p.scale, 1]}
          material={materials[i]}
          renderOrder={2}
        >
          <planeGeometry args={[1, 1]} />
        </mesh>
      ))}
    </group>
  )
}
