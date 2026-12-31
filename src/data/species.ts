export type SpeciesId = 'rose' | 'tulip' | 'lily' | 'daisy' | 'lavender' | 'wildflower'

export interface SpeciesSpec {
  id: SpeciesId
  name: string
  latin: string
  /** Base scale in meters */
  baseScale: number
  /** Height variation multiplier range [min, max] */
  scaleRange: [number, number]
  /** Approximate flower head height offset in local space (before scaling) for analytic picking */
  headHeight: number
  /** Subtle rest openness [0..1] before visitor approaches */
  restBloom: number
  /** Palette hex strings sampled per instance for natural botanical variation */
  palette: string[]
  /** Wind bend responsiveness */
  windAmp: number
  /** Night bioluminescent tint intensity */
  nightGlow: number
}

export const SPECIES: Record<SpeciesId, SpeciesSpec> = {
  rose: {
    id: 'rose',
    name: 'Garden Rose',
    latin: 'Rosa nocturna',
    baseScale: 0.92,
    scaleRange: [0.82, 1.16],
    headHeight: 0.72,
    restBloom: 0.35,
    palette: ['#d1436a', '#eb7597', '#f5b8cb', '#b82f57', '#f9dce7'],
    windAmp: 0.7,
    nightGlow: 0.24,
  },
  tulip: {
    id: 'tulip',
    name: 'Moonlit Tulip',
    latin: 'Tulipa lunaris',
    baseScale: 0.88,
    scaleRange: [0.8, 1.12],
    headHeight: 0.68,
    restBloom: 0.28,
    palette: ['#e66d93', '#f29ab8', '#f7c5d8', '#d95f86', '#f5b8a4', '#fae0ea'],
    windAmp: 0.8,
    nightGlow: 0.22,
  },
  lily: {
    id: 'lily',
    name: 'Starlight Lily',
    latin: 'Lilium argentum',
    baseScale: 0.98,
    scaleRange: [0.85, 1.18],
    headHeight: 0.82,
    restBloom: 0.45,
    palette: ['#f5eff8', '#e6dcf7', '#f7dbe8', '#dcd6f7', '#ffffff'],
    windAmp: 0.85,
    nightGlow: 0.34,
  },
  daisy: {
    id: 'daisy',
    name: 'Moonbeam Daisy',
    latin: 'Bellis perennis',
    baseScale: 0.82,
    scaleRange: [0.74, 1.1],
    headHeight: 0.56,
    restBloom: 0.55,
    palette: ['#faf8f2', '#f5e8ef', '#eae6f8', '#fff5e6', '#ffffff'],
    windAmp: 1.05,
    nightGlow: 0.28,
  },
  lavender: {
    id: 'lavender',
    name: 'Evening Lavender',
    latin: 'Lavandula angustifolia',
    baseScale: 0.95,
    scaleRange: [0.82, 1.2],
    headHeight: 0.74,
    restBloom: 0.6,
    palette: ['#8a6fd1', '#9f87e0', '#7357b8', '#b7a2ed', '#8474c9'],
    windAmp: 1.25,
    nightGlow: 0.3,
  },
  wildflower: {
    id: 'wildflower',
    name: 'Meadow Wildflower',
    latin: 'Sylva flora',
    baseScale: 0.78,
    scaleRange: [0.68, 1.15],
    headHeight: 0.5,
    restBloom: 0.5,
    palette: ['#b5c4f5', '#e8b5d8', '#f5dfb3', '#c8b8f0', '#a7d8de'],
    windAmp: 1.35,
    nightGlow: 0.36,
  },
}

export const SPECIES_LIST: SpeciesSpec[] = Object.values(SPECIES)
