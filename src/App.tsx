import { Component, type ReactNode, useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { useGardenStore, type QualityTier } from './state/gardenStore'
import Warmup from './scene/Warmup'
import Effects from './scene/Effects'
import NightSky from './scene/sky/NightSky'
import Constellations from './scene/sky/Constellations'
import ShootingStars from './scene/sky/ShootingStars'
import Lighting from './scene/atmosphere/Lighting'
import Fireflies from './scene/atmosphere/Fireflies'
import FallingPetals from './scene/atmosphere/FallingPetals'
import GroundMist from './scene/atmosphere/GroundMist'
import HeartTerrain from './scene/world/HeartTerrain'
import GrassField from './scene/world/GrassField'
import CentralBench from './scene/world/CentralBench'
import FlowerField from './scene/flora/FlowerField'
import CameraRig from './scene/camera/CameraRig'
import Interaction from './scene/camera/Interaction'
import IntroOverlay from './ui/IntroOverlay'
import Hud from './ui/Hud'
import MessageModal from './ui/MessageModal'
import FirstBloomModal from './ui/FirstBloomModal'

const PIXEL_BUDGET: Record<QualityTier, number> = {
  high: 1.45e6,
  medium: 1.15e6,
  low: 0.9e6,
}

function budgetDpr(quality: QualityTier): number {
  const cssPixels = Math.max(1, window.innerWidth * window.innerHeight)
  const ideal = Math.sqrt(PIXEL_BUDGET[quality] / cssPixels)
  const floor = quality === 'high' ? 1.1 : 1.0
  return Math.round(Math.min(window.devicePixelRatio || 1, 1.75, Math.max(floor, ideal)) * 100) / 100
}

class CanvasErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="fallback-screen">
          <h2>WebGL Unavailable</h2>
          <p>Please enable hardware acceleration or open in a modern WebGL-capable browser.</p>
        </div>
      )
    }
    return this.props.children
  }
}

export default function App() {
  const quality = useGardenStore((s) => s.quality)
  const ready = useGardenStore((s) => s.ready)
  const maxDpr = budgetDpr(quality)
  const [dpr, setDpr] = useState(maxDpr)
  const [monitorActive, setMonitorActive] = useState(false)

  useEffect(() => {
    setDpr(maxDpr)
  }, [maxDpr])

  useEffect(() => {
    if (!ready) return
    const timer = window.setTimeout(() => setMonitorActive(true), 3500)
    return () => window.clearTimeout(timer)
  }, [ready])

  return (
    <div className="app-shell">
      <CanvasErrorBoundary>
        <Canvas
          dpr={dpr}
          shadows={quality !== 'low'}
          camera={{ position: [14, 15, 34], fov: 48, near: 0.1, far: 520 }}
          gl={{ antialias: quality === 'low', powerPreference: 'high-performance' }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault(), false)
          }}
        >
          {monitorActive && (
            <PerformanceMonitor
              onDecline={() => setDpr((prev) => Math.max(1, Math.round(prev * 0.85 * 100) / 100))}
            />
          )}

          <Lighting />
          <NightSky />
          <Constellations />
          <ShootingStars />

          <HeartTerrain />
          <GrassField />
          <CentralBench />
          <FlowerField />

          <Fireflies />
          <FallingPetals />
          <GroundMist />

          <CameraRig />
          <Interaction />
          <Warmup />
          <Effects />
        </Canvas>
      </CanvasErrorBoundary>

      <IntroOverlay />
      <Hud />
      <MessageModal />
      <FirstBloomModal />
    </div>
  )
}
