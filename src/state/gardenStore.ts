import { create } from 'zustand'

export type QualityTier = 'high' | 'medium' | 'low'

export type GardenMode = 'intro' | 'flying' | 'walk' | 'seated' | 'aerial' | 'inspect'

export interface ActiveMessage {
  id: string
  title: string
  subtitle?: string
  body: string
  signature?: string
  kind: 'flower' | 'constellation'
  speciesLabel?: string
  isFirstBloom?: boolean
}

export interface WhisperToast {
  id: string
  title: string
  body: string
  speciesLabel?: string
}

export interface HoverTarget {
  kind: 'flower' | 'bench' | 'lantern' | 'constellation'
  label: string
  hint: string
  id?: string
}

function detectInitialQuality(): QualityTier {
  if (typeof window === 'undefined') return 'high'
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const small = window.innerWidth < 768
  const cores = navigator.hardwareConcurrency ?? 8
  if (coarse || small) return 'low'
  if (cores <= 4) return 'medium'
  return 'high'
}

export interface GardenState {
  mode: GardenMode
  quality: QualityTier
  isTouch: boolean
  ready: boolean
  warmupProgress: number
  audioEnabled: boolean
  lanternLit: boolean
  nearBench: boolean
  nearFlowerId: string | null
  nearUnbloomedIndex: number | null
  nearUnbloomedName: string | null
  hoverTarget: HoverTarget | null
  activeMessage: ActiveMessage | null
  whisperToast: WhisperToast | null
  bloomCount: number
  firstBloomCelebrateOpen: boolean
  discoveredIds: string[]
  totalKeepsakes: number
  constellationRevealed: boolean
  showControlsHint: boolean
  set: (partial: Partial<GardenState>) => void
  recordBloom: (opts: { opensModal: boolean; whisper?: WhisperToast | null }) => boolean
  dismissFirstBloom: () => void
  discoverMessage: (msg: ActiveMessage) => void
  closeMessage: () => void
}

export const useGardenStore = create<GardenState>((set, get) => ({
  mode: 'intro',
  quality: detectInitialQuality(),
  isTouch: typeof window !== 'undefined' && (window.matchMedia?.('(pointer: coarse)').matches ?? false),
  ready: false,
  warmupProgress: 0,
  audioEnabled: false,
  lanternLit: true,
  nearBench: false,
  nearFlowerId: null,
  nearUnbloomedIndex: null,
  nearUnbloomedName: null,
  hoverTarget: null,
  activeMessage: null,
  whisperToast: null,
  bloomCount: 0,
  firstBloomCelebrateOpen: false,
  discoveredIds: [],
  totalKeepsakes: 0,
  constellationRevealed: false,
  showControlsHint: true,
  set: (partial) => set(partial),
  recordBloom: ({ opensModal, whisper }) => {
    const prevCount = get().bloomCount
    const isFirst = prevCount === 0
    set({
      bloomCount: prevCount + 1,
      firstBloomCelebrateOpen: isFirst && !opensModal ? true : get().firstBloomCelebrateOpen,
      whisperToast: !opensModal && whisper ? whisper : get().whisperToast,
    })
    return isFirst
  },
  dismissFirstBloom: () => set({ firstBloomCelebrateOpen: false }),
  discoverMessage: (msg) => {
    const prev = get().discoveredIds
    const discoveredIds = prev.includes(msg.id) ? prev : [...prev, msg.id]
    set({
      activeMessage: msg,
      discoveredIds,
      constellationRevealed: msg.kind === 'constellation' ? true : get().constellationRevealed,
    })
  },
  closeMessage: () => set({ activeMessage: null }),
}))
