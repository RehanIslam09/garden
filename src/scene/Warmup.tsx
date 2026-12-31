import { useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useProgress } from '@react-three/drei'
import { useGardenStore } from '../state/gardenStore'

/**
 * Precompiles shaders once assets finish loading and lets several frames settle
 * before exposing the interactive experience, preventing first-move hitches.
 */
export default function Warmup() {
  const { gl, scene, camera } = useThree()
  const frames = useRef(-1)

  useFrame(() => {
    const st = useGardenStore.getState()
    if (st.ready) return
    const { active, progress } = useProgress.getState()
    const pct = Math.round(progress)
    if (pct !== st.warmupProgress) {
      useGardenStore.setState({ warmupProgress: pct })
    }
    if (frames.current < 0) {
      if (active || (progress > 0 && progress < 100)) return
      gl.compile(scene, camera)
      frames.current = 0
    }
    if (++frames.current > 12) {
      useGardenStore.setState({ ready: true, warmupProgress: 100 })
    }
  })

  return null
}
