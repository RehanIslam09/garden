import { Bloom, EffectComposer, HueSaturation, SMAA, ToneMapping, Vignette } from '@react-three/postprocessing'
import { useThree } from '@react-three/fiber'
import { ToneMappingMode } from 'postprocessing'
import { useGardenStore } from '../state/gardenStore'

/**
 * Quality-adaptive post-processing:
 * - HIGH: Bloom (5 mip levels), ACES_FILMIC tone mapping, HueSaturation, Vignette,
 *   plus SMAA only when DPR < 1.35 (high-DPI displays stay crisp natively without 3 extra passes).
 * - MEDIUM: 5-level half-res Bloom + ACES_FILMIC + Vignette.
 * - LOW: Unmounted so low-power / mobile GPUs run at full frame rate.
 */
export default function Effects() {
  const quality = useGardenStore((s) => s.quality)
  const dpr = useThree((s) => s.viewport.dpr)

  if (quality === 'low') return null

  if (quality === 'medium') {
    return (
      <EffectComposer multisampling={0}>
        <Bloom mipmapBlur levels={5} luminanceThreshold={1.08} intensity={0.45} resolutionScale={0.5} />
        <Vignette darkness={0.38} offset={0.28} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    )
  }

  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur levels={5} luminanceThreshold={1.04} intensity={0.52} resolutionScale={0.5} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <HueSaturation saturation={0.12} />
      <Vignette darkness={0.4} offset={0.26} />
      {dpr < 1.35 ? <SMAA /> : <></>}
    </EffectComposer>
  )
}
