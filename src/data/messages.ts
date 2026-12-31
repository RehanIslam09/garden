import type { ActiveMessage } from '../state/gardenStore'

export interface KeepsakeConfig extends ActiveMessage {
  /** Preferred species ID for keepsake flowers */
  speciesId?: string
  /** Hint coordinate [x, z] inside the heart garden where this keepsake is placed */
  anchor?: [number, number]
}

export const CONSTELLATION_MESSAGE: ActiveMessage = {
  id: 'constellation-heart',
  kind: 'constellation',
  title: 'Cor Noctis — The Heart in the Sky',
  subtitle: 'Written above the garden',
  body:
    'Even on the quietest nights, the sky keeps its oldest promises. Look closely and every scattered light belongs to the same constellation — just like every small moment that brought us here.',
  signature: 'Always beneath the same stars',
}

export const FLOWER_KEEPSAKES: KeepsakeConfig[] = [
  {
    id: 'msg-entrance-rose',
    kind: 'flower',
    speciesId: 'rose',
    speciesLabel: 'Crimson Velvet Rose',
    anchor: [1.3, 17.5],
    title: 'First Bloom by the Gate',
    subtitle: 'Where the path begins',
    body:
      'Some feelings are too quiet for ordinary words, so they grow in petals instead. Thank you for making every ordinary evening feel like a place worth wandering into.',
    signature: 'I.',
  },
  {
    id: 'msg-tulip-path',
    kind: 'flower',
    speciesId: 'tulip',
    speciesLabel: 'Moonlit Apricot Tulip',
    anchor: [-1.8, 11.2],
    title: 'A Cup of Warm Light',
    subtitle: 'Along the southern stone walk',
    body:
      'There is a stillness around you that turns rush into calm. Even a brief conversation feels like stepping out of the wind into lantern warmth.',
    signature: 'II.',
  },
  {
    id: 'msg-lily-west',
    kind: 'flower',
    speciesId: 'lily',
    speciesLabel: 'Silver Starlight Lily',
    anchor: [-11.5, -2.5],
    title: 'In the Western Lobe',
    subtitle: 'Surrounded by mist and fireflies',
    body:
      'I notice the way you listen, the small kindnesses you never announce, and the gentle grace you carry without ever trying to be seen.',
    signature: 'III.',
  },
  {
    id: 'msg-lavender-east',
    kind: 'flower',
    speciesId: 'lavender',
    speciesLabel: 'Midnight Lavender',
    anchor: [11.8, -2.8],
    title: 'Breeze Through Lavender',
    subtitle: 'Along the eastern curve',
    body:
      'If I could bottle a season, it would smell like night air after rain, look like silver on dark leaves, and feel like walking beside you with nowhere to hurry.',
    signature: 'IV.',
  },
  {
    id: 'msg-daisy-north',
    kind: 'flower',
    speciesId: 'daisy',
    speciesLabel: 'Moonbeam Daisy',
    anchor: [0.2, -10.8],
    title: 'Beneath the Cleft',
    subtitle: 'Where the two lobes meet',
    body:
      'Not every treasure needs to be grand. Sometimes the happiest things in life are simple, honest, and quietly loyal — like a daisy waiting for moonlight.',
    signature: 'V.',
  },
  {
    id: 'msg-wildflower-bench',
    kind: 'flower',
    speciesId: 'wildflower',
    speciesLabel: 'Luminous Meadow Wildflower',
    anchor: [-3.3, 3.1],
    title: 'Beside the Wooden Bench',
    subtitle: 'Right beside the sanctuary',
    body:
      'Whenever the world gets noisy, remember there is always a seat here for you — under an unhurried sky, with warm lantern light and a thousand quiet blooms.',
    signature: 'VI.',
  },
  {
    id: 'msg-rose-bench-right',
    kind: 'flower',
    speciesId: 'rose',
    speciesLabel: 'Blush Garden Rose',
    anchor: [3.2, 2.8],
    title: 'Keep Looking Up',
    subtitle: 'For when you sit beneath the stars',
    body:
      'Sit on the bench for a moment and look up toward the northern sky. There is a heart drawn among the stars waiting for you to find it.',
    signature: 'VII.',
  },
]

export const GENERIC_WHISPERS: Record<string, { title: string; lines: string[] }> = {
  rose: {
    title: 'Garden Rose',
    lines: [
      'Velvet petals unfurling slowly into the cool midnight air.',
      'A quiet bloom holding warmth at the heart of its spiral.',
    ],
  },
  tulip: {
    title: 'Night Tulip',
    lines: [
      'Cupped petals catching the amber glow of the nearby lantern.',
      'Standing tall along the edge of the heart path.',
    ],
  },
  lily: {
    title: 'Starlight Lily',
    lines: [
      'Six flared tepals tipped with pale silver moonlight.',
      'Delicate stamens trembling softly in the night breeze.',
    ],
  },
  daisy: {
    title: 'Moonbeam Daisy',
    lines: [
      'Bright white rays open toward the stars above.',
      'A small, cheerful constellation resting on the meadow grass.',
    ],
  },
  lavender: {
    title: 'Evening Lavender',
    lines: [
      'Slender violet spikes swaying in rhythmic unison with the wind.',
      'Fragrant purple clusters along the curve of the border.',
    ],
  },
  wildflower: {
    title: 'Meadow Wildflower',
    lines: [
      'Unplanned, delicate, and quietly thriving in the mist.',
      'A tiny burst of bioluminescent wonder tucked in the grass.',
    ],
  },
}
