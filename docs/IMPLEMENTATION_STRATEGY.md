# Implementation Strategy for Our Virtual 3D Romantic Garden

Unified architectural blueprint for our original browser-based 3D romantic garden, mapping every product requirement to our target stack (**React 19, TypeScript, Vite, Three.js, React Three Fiber, Drei, React Three Postprocessing, GSAP, Zustand**) and specifying exact reuse/adaptation/clean-room decisions.

---

## 1. Reuse & Clean-Room Matrix

| System | Strategy | Reference Basis & Legal Status |
|---|---|---|
| **Application Shell, State & R3F Scene Graph** | **Original TS implementation** modeled on `night-bloom-3d` architecture | Clean-room TS (modeled conceptually on `night-bloom-3d` [Class D code—do not copy]; uses Zustand `.getState()` inside `useFrame`, shared uniform dicts, `budgetDpr`, `Warmup`) |
| **Procedural Flower Geometry (`petalGeometry`, 20-species `catalog`, cores)** | **Adapt MIT code + extend** | Reuse/port `fleur-3d` (`script.js`, MIT, Copyright 2026 RAJ) integrated petal math & species table; extend with `enchanted-night-garden` concepts (`widthBias`, `notch`, `scallop`) and `night-bloom-3d` dual-LOD multi-bloom plant assembly |
| **Instanced Growth, Blooming & Wind Shaders** | **Adapt MIT code + original GLSL** | Adapt `ProjectFlowerbed` `pdStep` semi-implicit PD springs (MIT, Copyright 2026 Meta) + segment/openness vertex deformation (`aBloom`, `aTint`, `aWind`) with shared `customProgramCacheKey` |
| **Heart Terrain, Paths & Spatial Scattering** | **Original TS implementation** | Implicit heart SDF boundary + gentle terrain heightfield `heightAt(x, z)` + Bridson Poisson-disc sampling (`digital-garden-showcase` method) + flat `Float32Array` flower head buffer for O(N) analytic picking |
| **Wooden Seating Area (Central Bench)** | **Original TS + optional CC0 Wood PBR** | Custom procedural hardwood bench & deck/lantern pergola inside the heart center, using CC0 1.0 Poly Haven `wood_floor_deck` / `wood_floor` textures from `night-bloom-3d/public/assets/` (Class A) |
| **Night Sky, Constellations, Milky Way & Shooting Stars** | **Original GLSL + `THREE.LineSegments`** | Procedural sky dome shader (inspired by `ProjectFlowerbed` `createSkyMaterial` [MIT] & `night-bloom-3d` `SkyDome.jsx`), custom galactic-band Milky Way, procedural twinkling stars, hero heart + custom constellations, pooled shooting stars |
| **Fireflies, Ground Mist, Wind Grass & Falling Petals** | **Hybrid MIT + Original GLSL** | GPU camera-grid grass (concept from `Grass.jsx` or MIT `ground-cover.ts` opaque tufts), player-centered GPU firefly ring (`ProjectFlowerbed` `time-of-day-system.ts`, MIT), instanced falling heart petals, drifting ground mist planes |
| **Night Lighting, Shadows & Post-Processing** | **Original TS + R3F Postprocessing** | Top-down painted night lightmap (concept from `nightmap.js`), cached quantized directional shadow map, `EffectComposer` (`mipmapBlur` Bloom, `ACES_FILMIC`, `HueSaturation`, `SMAA` on high tier; unmounted on low tier) |
| **First-Person Walk, Bench Sit & Camera Transitions** | **Original TS + GSAP + Drei** | Grab-to-look + WASD/Arrows + mobile `DPad` + optional click-to-glide + GSAP Bezier flights for intro, flower focus, and **Sit on Bench / Look at Night Sky** cinematic transitions |
| **Audio Engine** | **Hybrid MIT + Original Web Audio** | Synthesized pink-noise wind + pentatonic chimes + blossom chimes (Web Audio API) + optional Debussy *Arabesque No. 1* (`ProjectFlowerbed`, Public Domain) or original ambient bed via `<audio>` |

---

## 2. Proposed Module Architecture (`src/`)

```text
src/
├── main.tsx                    # React 19 root mount
├── App.tsx                     # Canvas, budgetDpr(), ErrorBoundary, WebGL context recovery, HUD
├── state/
│   └── gardenStore.ts          # Zustand store (mode: intro|explore|seated|inspect, activeMessage, quality, audio, discovered)
├── data/
│   ├── species.ts              # Parametric petal/ring/color definitions (rose, tulip, lily, cherry, peony, daisy, etc.)
│   ├── gardenLayout.ts         # Heart SDF, central wooden clearing/bench, paths, seeded flower placements & personal messages
│   └── constellations.ts       # Heart constellation + custom romantic star patterns
├── scene/
│   ├── uniforms.ts             # Shared mutable shader uniforms (uTime, uPlayer, uNight, uWindDir, uWindStrength)
│   ├── Warmup.tsx              # Asset progress, gl.compile(), 20-frame settle, delayed PerformanceMonitor
│   ├── Environment/
│   │   ├── NightSky.tsx        # Single-draw GLSL sky dome (gradient, horizon haze, Milky Way, twinkling stars, moon)
│   │   ├── Constellations.tsx  # Glowing sky constellations + shooting star pool
│   │   ├── Lighting.tsx        # Moon directional light with quantized cached shadows + hemisphere fill + painted nightmap
│   │   ├── Fireflies.tsx       # Player-anchored GPU firefly shader Points + gentle ground mist planes
│   │   └── FallingPetals.tsx   # Instanced drifting petals in wind field
│   ├── World/
│   │   ├── HeartTerrain.tsx    # Heart-shaped meadow mesh, stone/petal border, ground shader with night lightmap
│   │   ├── GrassField.tsx      # 100% GPU grass blades masked around paths & central patio, parted by player
│   │   └── CentralBench.tsx    # Wooden deck/gazebo platform, carved wooden bench, warm hanging lanterns, sit hitbox
│   ├── Flora/
│   │   ├── petalBuilder.ts     # MIT fleur-3d integrated petal math + notch/scallop/cup extensions + vertex colors
│   │   ├── flowerBuilder.ts    # Multi-bloom + stem + leaf builder producing dual-LOD BufferGeometries w/ aPart & aBloomMask
│   │   ├── flowerMaterial.ts   # MeshStandard/Lambert + onBeforeCompile (wind sway, player push, bloom unfurl, Fresnel rim, night glow)
│   │   └── FlowerField.tsx     # Spatial-grid InstancedMesh pool, PD-spring proximity/click bloom, O(N) analytic picking
│   ├── Camera/
│   │   ├── CameraRig.tsx       # Modes: intro drift -> GSAP Bezier fly -> walk (WASD + grab-to-look + collision) -> seated bench -> flower inspect
│   │   └── Interaction.tsx     # Unified pointer/touch picking (flowers + bench + path click-to-walk)
│   └── Effects.tsx             # High-tier EffectComposer (Bloom threshold 1.1, ACES_FILMIC, HueSaturation, SMAA); unmounted on low-tier
├── audio/
│   └── GardenAudio.ts          # Web Audio wind + pentatonic chimes + bloom sparkle SFX + optional music track + visibility pause
└── ui/
    ├── IntroOverlay.tsx        # Frosted glass romantic welcome screen + audio unlock
    ├── Hud.tsx                 # Minimalist non-intrusive controls, Sit/Stand prompt, discovered counter, mobile D-Pad
    ├── MessageModal.tsx        # Personalized love-note / keepsake card revealed when clicking a bloomed flower
    └── MobileDPad.tsx          # Pointer-capture touch pad for walking & turning on phones
```

---

## 3. Core Technical Designs for Key Product Features

### 3.1 Heart-Shaped Garden & Central Wooden Seating Area
- **Heart Boundary Formula**: Use the smooth algebraic heart curve scaled to e.g. `R = 28 m` (yielding a ~56×50 m explorable meadow):
  - Polar/parametric boundary or implicit test `(x'^2 + z'^2 - 1)^3 - x'^2 * z'^3 <= 0` (rotated/scaled in XZ) for fast point-in-heart containment, perimeter hedge/arch placement, and wall sliding.
- **Central Wooden Patio & Bench**:
  - Placed near the optical center of the heart `(0, heightAt(0,0), 2)` with a circular exclusion radius (`r = 4.5 m`) so wildflower Poisson-disc scattering forms a lush floral amphitheater around the wooden deck.
  - Bench faces the northern night sky where the Moon, Milky Way band, and Heart Constellation sit at ~25°–45° elevation—so **sitting down immediately frames the entire romantic sky vista** without forcing the user to hunt for the stars.

### 3.2 Interactive Flowers: Approach Bloom, Click & Hidden Messages
- **Dual-State Per-Instance Attribute (`aBloom` Float32Array)**:
  - Every flower instance stores `bloom` (`0.25` closed bud/resting → `1.0` open radiant bloom) and `highlight` (`0..1` subtle pulse for message-bearing flowers).
  - In `useFrame`, only flowers within the active spatial-grid neighborhood (`~6 m` around `player.pos`) update their PD spring (`pdStep`) toward `targetBloom = 1.0` when approached (`dist < 3.5 m`) or clicked, writing directly to the `aBloom` `InstancedBufferAttribute` with `addUpdateRange`.
  - In the vertex shader, petal vertices (`aPart == 1.0`) interpolate radially outward and tilt downward around the flower's local head pivot (`uHeadY`) proportional to `aBloom`, creating organic 3D unfurling in **zero extra draw calls**.
- **Hidden Personalized Messages**:
  - Designate `N` special "Keepsake Blooms" placed along romantic focal points (near the entrance arch, winding paths, beside the central bench).
  - Mark them visually with a subtle floating golden heart-glint sprite + faint bioluminescent pulse.
  - Clicking/tapping a flower triggers `Interaction.tsx` analytic ray-to-point check → opens the flower via spring, emits a small additive stardust burst, plays a soft harmonic chime, and opens `MessageModal.tsx` with the personalized note + sender/date/keepsake memory.

### 3.3 Camera Modes & Smooth Transitions
1. **Intro (`mode: 'intro'`)**: Slow drifting vista over the moonlit heart garden behind the frosted-glass title card. Clicking **"Enter the Garden"** unlocks Web Audio (`AudioContext.resume()`), runs a 2.8 s GSAP Quadratic-Bezier flight down to the garden entrance path at eye level (`1.65 m`), and transitions seamlessly to `walk`.
2. **Walk (`mode: 'walk'`)**:
   - Desktop: `WASD` / Arrow keys (`Shift` to move faster) + Grab-to-Look (drag mouse anywhere) + click a flower to read/bloom + double-click ground path to glide smoothly.
   - Mobile: `MobileDPad` (left thumb walk/turn) + swipe anywhere to look + tap flower to bloom/read.
   - Terrain height `heightAt(x, z) + 1.65` with subtle walking head-bob and heart-boundary + bench collision sliding.
3. **Bench Seated (`mode: 'seated'`)**:
   - Clicking the bench (or pressing `E` / tapping the contextual **"Sit on Bench"** pill when within 2.8 m) runs a smooth 2.0 s GSAP Bezier flight onto the bench seat (`y = seatY + 0.65`), smoothly tilts camera pitch up toward the Milky Way & Heart Constellation, and allows relaxed sky-gazing (`±110°` yaw, `-10°..+75°` pitch). Pressing **"Stand Up"** / `Esc` / `W` smoothly stands back up onto the patio.
4. **Flower Inspect (`mode: 'inspect'`)**:
   - Optional "Inspect closer" macro view around a selected flower using constrained `OrbitControls` before smoothly returning to `walk`.

---

## 4. Prioritised Implementation Roadmap

### Phase 1 — Project Scaffold & Core R3F Pipeline (Week 1)
1. Initialize Vite + React 19 + TypeScript + R3F 9 + Drei 10 + Zustand 5 + GSAP + `@react-three/postprocessing`.
2. Implement `gardenStore.ts`, `uniforms.ts`, `budgetDpr()`, `Warmup.tsx`, and WebGL context-loss fallback.
3. Build `HeartTerrain.tsx` (heart SDF, gentle rolling meadow, paved/stone heart path, central patio clearing) + `Lighting.tsx` (moon directional light with quantized shadow caching + painted night lightmap).

### Phase 2 — Night Sky & Living Atmosphere (Week 2)
4. Implement `NightSky.tsx` (GLSL dome with zenith-to-horizon gradient, Milky Way band, procedural twinkling stars, moon + corona) and `Constellations.tsx` (heart constellation + custom star lines + shooting stars).
5. Build `Fireflies.tsx` (player-anchored glowing particles), `GrassField.tsx` (100% GPU grass masked around paths & deck, parted by player), `FallingPetals.tsx`, and drifting ground mist.
6. Set up `Effects.tsx` (high-tier `Bloom` + `ACES_FILMIC` + `HueSaturation` + `SMAA`, unmounted on low tier).

### Phase 3 — Procedural Botany & Interactive Blooming (Week 3)
7. Port MIT `petalBuilder.ts` (`fleur-3d`) + extensions (`notch`, `scallop`, `cup`), assemble 6–8 distinct species into dual-LOD `BufferGeometry` with `aPart` & `aBloomMask`.
8. Implement `flowerMaterial.ts` (vertex wind sway, player parting, per-instance `aBloom` unfurling, Fresnel rim, night lightmap + inner glow) and `FlowerField.tsx` (Bridson Poisson-disc heart scatter, spatial grid LOD, MIT `pdStep` springs for proximity & click bloom).
9. Add `GardenAudio.ts` (Web Audio wind + pentatonic chimes + bloom SFX + optional music fade-in/out).

### Phase 4 — Central Bench, Narrative Messages & Polish (Week 4)
10. Build `CentralBench.tsx` (wooden deck, carved bench with CC0 wood PBR, warm lanterns) and **Sit on Bench** GSAP transition + sky-gazing camera mode.
11. Implement `Interaction.tsx` (O(N) analytic flower picking + bench/path interaction), `MessageModal.tsx` (personalized messages hidden inside keepsake blooms), `IntroOverlay.tsx`, `Hud.tsx`, and `MobileDPad.tsx`.
12. Profile on desktop and real mobile browsers (draw calls, frame times, memory disposal, touch gestures) and tune quality presets.

---

## 5. Attribution Checklist for Shipped Build

If we incorporate the MIT-licensed algorithms/code or CC0/PD assets identified in `docs/LICENSE_AUDIT.md`, include a `THIRD_PARTY_NOTICES.md` (and accessible in-app credits) retaining:
- `fleur-3d` MIT notice (`Copyright (c) 2026 RAJ`) for adapted petal math/catalog.
- `ProjectFlowerbed` MIT notice (`Copyright (c) 2026 Meta Platforms, Inc. and affiliates.`) for adapted PD spring / instanced pool / ground-cover / shader utilities.
- Poly Haven CC0 1.0 source attribution (courtesy) if any wood/ground textures from `night-bloom-3d/public/assets/` are used.
- Debussy *Arabesque No. 1* Public Domain note if `arabesque.mp3` is used (and if any CC BY 4.0 `ProjectFlowerbed` media were ever used, full CC BY 4.0 attribution + modification notice—though staying 100% procedural + CC0 avoids CC BY media obligations).


---

## 6. Shipped Implementation & Verification

The interactive 3D garden application has been implemented in the project root (`index.html`, `package.json`, `tsconfig.json`, `vite.config.ts`, `THIRD_PARTY_NOTICES.md`, `public/assets/textures/`, and `src/`) with `reference_sources/` preserved unmodified.

### Implemented Modules
- **State, Data & Uniforms**: `src/state/gardenStore.ts`, `src/data/gardenLayout.ts`, `src/data/species.ts`, `src/data/messages.ts`, `src/scene/uniforms.ts`
- **World & Seating**: `src/scene/world/HeartTerrain.tsx`, `src/scene/world/GrassField.tsx`, `src/scene/world/CentralBench.tsx`
- **Procedural Botany**: `src/scene/flora/petalBuilder.ts` (MIT `fleur-3d` adapted), `src/scene/flora/flowerBuilder.ts`, `src/scene/flora/flowerMaterial.ts`, `src/scene/flora/FlowerField.tsx` (dual-LOD instanced pools + MIT `pdStep` spring bloom from `ProjectFlowerbed`)
- **Sky & Atmosphere**: `src/scene/sky/NightSky.tsx`, `src/scene/sky/Constellations.tsx`, `src/scene/sky/ShootingStars.tsx`, `src/scene/atmosphere/Lighting.tsx`, `src/scene/atmosphere/Fireflies.tsx`, `src/scene/atmosphere/FallingPetals.tsx`, `src/scene/atmosphere/GroundMist.tsx`
- **Camera, Interaction, Audio & Post-Processing**: `src/scene/camera/CameraRig.tsx`, `src/scene/camera/Interaction.tsx`, `src/audio/GardenAudio.ts`, `src/scene/Warmup.tsx`, `src/scene/Effects.tsx`
- **UI & Entry**: `src/App.tsx`, `src/main.tsx`, `src/styles.css`, `src/ui/IntroOverlay.tsx`, `src/ui/Hud.tsx`, `src/ui/MessageModal.tsx`, `src/ui/FirstBloomModal.tsx`, `src/ui/MobileDPad.tsx`

### Verification Performed
- **TypeScript & Production Build**: Verified `npm run typecheck` and `npm run build` pass after all final source edits.
- **Desktop (`1280x800`) & Mobile (`390x844`) Browser QA**: Verified clean startup with `0` console/page/WebGL errors, romantic pink glass UI theme, clear separate `blooms` and `notes` HUD counters, tactile flower blooming via click/tap/`F` with permanent full bloom and stardust bursts, `"Congratulations on Your First Bloom"` celebration modal, non-blocking flower whisper toasts, dense tulip gap-filling across the heart meadow with full upper-lobe visibility in `"Heart View"`, and clean non-overlapping `390x844` mobile layout.
