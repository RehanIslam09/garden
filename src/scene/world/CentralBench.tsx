import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BENCH_POS, LANTERN_POS, heightAt } from '../../data/gardenLayout'
import { useGardenStore } from '../../state/gardenStore'

/**
 * Emotional centerpiece at the heart clearing:
 * - Timber & stone sanctuary inlay platform
 * - Detailed carved hardwood bench with scrolled iron side frames
 * - Warm flickering garden lantern post (clickable to toggle)
 * - Southern entrance rose trellis arch at the heart's tip
 */
export default function CentralBench() {
  const lanternLit = useGardenStore((s) => s.lanternLit)
  const nearBench = useGardenStore((s) => s.nearBench)
  const mode = useGardenStore((s) => s.mode)
  const lightRef = useRef<THREE.PointLight>(null)

  const { woodMat, ironMat, stoneMat, lanternGlassMat, sideFrameGeo, archGeo } = useMemo(() => {
    const loader = new THREE.TextureLoader()
    const woodDiff = loader.load('/assets/textures/wood_floor_deck/diff.jpg')
    woodDiff.wrapS = woodDiff.wrapT = THREE.RepeatWrapping
    woodDiff.repeat.set(2, 1)
    woodDiff.colorSpace = THREE.SRGBColorSpace
    const woodNorm = loader.load('/assets/textures/wood_floor_deck/nor_gl.jpg')
    woodNorm.wrapS = woodNorm.wrapT = THREE.RepeatWrapping
    woodNorm.repeat.set(2, 1)

    const wMat = new THREE.MeshStandardMaterial({
      map: woodDiff,
      normalMap: woodNorm,
      color: '#9c7250',
      roughness: 0.72,
      metalness: 0.04,
    })

    const iMat = new THREE.MeshStandardMaterial({
      color: '#23262e',
      roughness: 0.45,
      metalness: 0.78,
    })

    const sMat = new THREE.MeshStandardMaterial({
      color: '#3f4557',
      roughness: 0.88,
      metalness: 0.06,
    })

    const lMat = new THREE.MeshStandardMaterial({
      color: '#ffe2b3',
      emissive: new THREE.Color('#ffaa4d'),
      emissiveIntensity: 2.3,
      roughness: 0.25,
    })

    // Scrolled cast-iron side frame profile for the bench
    const shape = new THREE.Shape()
    shape.moveTo(-0.3, 0)
    shape.lineTo(-0.23, 0)
    shape.lineTo(-0.21, 0.42)
    shape.lineTo(0.2, 0.42)
    shape.lineTo(0.24, 0)
    shape.lineTo(0.31, 0)
    shape.lineTo(0.25, 0.47)
    shape.quadraticCurveTo(0.32, 0.63, 0.21, 0.66)
    shape.lineTo(0.06, 0.64)
    shape.lineTo(-0.18, 0.48)
    shape.quadraticCurveTo(-0.3, 0.94, -0.34, 0.92)
    shape.lineTo(-0.39, 0.92)
    shape.quadraticCurveTo(-0.34, 0.52, -0.3, 0)

    const frame = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 })

    // Entrance wooden arch at z = 25.8
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.45, 0, 0),
      new THREE.Vector3(-1.42, 2.25, 0),
      new THREE.Vector3(-0.75, 2.98, 0),
      new THREE.Vector3(0, 3.18, 0),
      new THREE.Vector3(0.75, 2.98, 0),
      new THREE.Vector3(1.42, 2.25, 0),
      new THREE.Vector3(1.45, 0, 0),
    ])
    const arch = new THREE.TubeGeometry(archCurve, 32, 0.075, 8, false)

    return {
      woodMat: wMat,
      ironMat: iMat,
      stoneMat: sMat,
      lanternGlassMat: lMat,
      sideFrameGeo: frame,
      archGeo: arch,
    }
  }, [])

  useEffect(() => {
    lanternGlassMat.emissiveIntensity = lanternLit ? 2.4 : 0.08
    lanternGlassMat.color.set(lanternLit ? '#ffe6bd' : '#4a4e5c')
  }, [lanternLit, lanternGlassMat])

  useEffect(() => {
    return () => {
      woodMat.dispose()
      ironMat.dispose()
      stoneMat.dispose()
      lanternGlassMat.dispose()
      sideFrameGeo.dispose()
      archGeo.dispose()
    }
  }, [woodMat, ironMat, stoneMat, lanternGlassMat, sideFrameGeo, archGeo])

  useFrame(({ clock }) => {
    if (!lightRef.current) return
    if (!lanternLit) {
      lightRef.current.intensity = 0
      return
    }
    const t = clock.elapsedTime
    const flicker = 1 + 0.06 * Math.sin(t * 5.2) + 0.04 * Math.sin(t * 11.7)
    lightRef.current.intensity = 6.2 * flicker
  })

  const entranceZ = 20.6
  const entranceY = heightAt(0, entranceZ)

  return (
    <group>
      {/* Subtle dressed stone & wood deck inlay beneath the bench */}
      <group position={[0, BENCH_POS.y + 0.015, 1.5]}>
        <mesh material={stoneMat} receiveShadow>
          <cylinderGeometry args={[3.4, 3.55, 0.06, 36]} />
        </mesh>
        <mesh position={[0, 0.025, 0]} material={woodMat} receiveShadow>
          <cylinderGeometry args={[2.55, 2.6, 0.04, 32]} />
        </mesh>
      </group>

      {/* Detailed Wooden Sanctuary Bench facing -Z (North toward the sky & heart lobes) */}
      <group position={[BENCH_POS.x, BENCH_POS.y + 0.04, BENCH_POS.z]}>
        {/* Cast-iron side & center supports */}
        {[-0.86, 0, 0.86].map((x) => (
          <mesh
            key={x}
            geometry={sideFrameGeo}
            material={ironMat}
            position={[x - 0.02, 0, 0]}
            rotation={[0, -Math.PI / 2, 0]}
            castShadow
            receiveShadow
          />
        ))}

        {/* Curved ergonomic seat slats */}
        {[
          { z: -0.2, y: 0.44, rx: 0.05 },
          { z: -0.08, y: 0.435, rx: 0.02 },
          { z: 0.04, y: 0.435, rx: -0.02 },
          { z: 0.16, y: 0.45, rx: -0.06 },
        ].map((s, idx) => (
          <mesh
            key={`seat-${idx}`}
            material={woodMat}
            position={[0, s.y, s.z]}
            rotation={[s.rx, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[1.95, 0.036, 0.095]} />
          </mesh>
        ))}

        {/* Angled slatted backrest */}
        {[
          { y: 0.62, z: 0.25 },
          { y: 0.74, z: 0.28 },
          { y: 0.86, z: 0.31 },
        ].map((b, idx) => (
          <mesh
            key={`back-${idx}`}
            material={woodMat}
            position={[0, b.y, b.z]}
            rotation={[-0.22, 0, 0]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[1.95, 0.088, 0.032]} />
          </mesh>
        ))}

        {/* Wooden armrest caps */}
        {[-0.86, 0.86].map((x) => (
          <mesh key={`arm-${x}`} material={woodMat} position={[x, 0.66, -0.02]} castShadow>
            <boxGeometry args={[0.075, 0.035, 0.48]} />
          </mesh>
        ))}

        {/* Subtle warm ground highlight ring when visitor is near the bench */}
        {nearBench && mode === 'walk' && (
          <mesh position={[0, 0.03, -0.55]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.75, 0.88, 32]} />
            <meshBasicMaterial color="#ffdca8" transparent opacity={0.35} depthWrite={false} />
          </mesh>
        )}
      </group>

      {/* Warm Garden Lantern Post beside the bench */}
      <group position={[LANTERN_POS.x, LANTERN_POS.y + 0.04, LANTERN_POS.z]}>
        {/* Timber & iron post */}
        <mesh position={[0, 1.05, 0]} material={woodMat} castShadow>
          <cylinderGeometry args={[0.055, 0.075, 2.1, 10]} />
        </mesh>
        {/* Cross arm */}
        <mesh position={[0.2, 2.04, 0]} material={ironMat} castShadow>
          <boxGeometry args={[0.48, 0.045, 0.045]} />
        </mesh>
        {/* Lantern housing & glowing glass core */}
        <group position={[0.4, 1.84, 0]}>
          <mesh position={[0, 0.16, 0]} material={ironMat} castShadow>
            <coneGeometry args={[0.16, 0.12, 6]} />
          </mesh>
          <mesh material={lanternGlassMat}>
            <cylinderGeometry args={[0.095, 0.075, 0.22, 6]} />
          </mesh>
          <mesh position={[0, -0.13, 0]} material={ironMat}>
            <cylinderGeometry args={[0.09, 0.05, 0.05, 6]} />
          </mesh>
          <pointLight
            ref={lightRef}
            color="#ffba6b"
            intensity={6.2}
            distance={14}
            decay={2}
          />
        </group>
      </group>

      {/* Entrance Wooden Garden Arch framing the southern walkway ahead of spawn */}
      <group position={[0.45, entranceY - 0.05, entranceZ]} rotation={[0, -0.14, 0]}>
        <mesh geometry={archGeo} material={woodMat} castShadow receiveShadow />
        {/* Two warm lantern orbs on the arch pillars */}
        {[-1.34, 1.34].map((x) => (
          <mesh key={x} position={[x, 2.05, 0.12]} material={lanternGlassMat}>
            <sphereGeometry args={[0.085, 12, 12]} />
          </mesh>
        ))}
        {/* Climbing floral clusters crowning the arch */}
        {[
          [-1.15, 2.45, 0.08, '#e3738e'],
          [-0.65, 2.98, 0.06, '#f5d0de'],
          [0.0, 3.22, 0.08, '#c94566'],
          [0.68, 2.96, -0.06, '#f5d0de'],
          [1.15, 2.42, 0.08, '#e3738e'],
        ].map(([bx, by, bz, col], idx) => (
          <mesh key={idx} position={[bx as number, by as number, bz as number]} castShadow>
            <dodecahedronGeometry args={[0.14, 0]} />
            <meshStandardMaterial color={col as string} emissive="#4d182b" emissiveIntensity={0.35} roughness={0.65} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
