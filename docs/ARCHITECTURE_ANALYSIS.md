# Architecture Analysis

Comparative analysis of software architecture, rendering pipelines, scene management, state handling, and design patterns across the seven reference projects.

## 1. Architectural Paradigms Compared

| Repository | Paradigm | Stack / Runtime | Scene Management | State & UI Coupling |
|---|---|---|---|---|
| **Night Bloom 3D** | Declarative R3F + Imperative Three.js hybrids | React 19, R3F 9, Drei 10, Three 0.186, Zustand, GSAP | Multi-world router (`world` config objects), modular zone components | Clean separation: Zustand store (`useGarden`) + imperative `rig` & `player` singletons read via `.getState()` inside `useFrame` |
| **Project Flowerbed** | Entity-Component-System (ECS) | TypeScript, Meta IWSDK (`@iwsdk/core`), `super-three@0.185`, `iwer` | 21 registered ECS systems (`IslandSystem`, `PlantSystem`, `PropBatchSystem`, etc.) | Reactive signals (`@preact/signals-core` style `.peek()`/`.subscribe()`) + spatial UIKitML panels + IndexedDB/localStorage |
| **Enchanted Night Garden** | Single-IIFE Imperative Engine | Vanilla JS, Three.js r128, custom `WebGLRenderTarget` pipeline | Single hero `flowerGroup` swapped via `clearFlower()` + `disposables[]` tracker | Global closure state + direct DOM event listeners + Service Worker offline PWA |
| **A Garden For Her** | Single-HTML Narrative Script | Vanilla JS, Three.js r128, GSAP 3.12, `EffectComposer` | Imperative global `scene` + `STAGES` array driving GSAP timelines | Imperative DOM manipulation mixed with Three.js render loop |
| **Fleur 3D** | Compact State-Driven Studio | ES Module JS, Three.js 0.170, `OrbitControls` | `state` JSON -> full `rebuild()` with Set-based `dispose()` | Unidirectional `change(fn)` -> `snapshot()` -> `sync()` -> `rebuild()` -> `persist()` |
| **Three.js Day/Night Garden** | Monolithic Coursework Script | Vanilla JS, Three.js r110 | Single `initScene()` function adding/removing objects on keypress | DOM input event listeners mutating Three.js objects |
| **Digital Garden Showcase** | Documented Houdini-to-WebGPU Pipeline | Houdini 22 -> GLB -> Three.js 0.186+ `WebGPURenderer` (TSL) | Notes document instanced GLBs, `WebGPURenderer` with WebGL2 fallback, `compileAsync` | N/A (runtime is private) |

---

## 2. Key Architectural Patterns & Tradeoffs

### 2.1 Declarative React Three Fiber vs. Imperative Hot Loops (`night-bloom-3d`)
A common React Three Fiber pitfall is triggering React re-renders during 60 fps animation or camera movement. `night-bloom-3d` avoids this cleanly:
1. **Zero-Re-Render `useFrame` Access**: `CameraRig.jsx`, `Atmosphere.jsx`, `ZoneLighting.jsx`, and `Butterflies.jsx` read `useGarden.getState()` inside `useFrame` instead of subscribing with React hooks. Only UI overlays (`Hud.jsx`) subscribe to React state changes (`mode`, `selected`, `night`).
2. **Memoized Imperative Subtrees (`<primitive object={mesh} />`)**: Performance-critical instanced systems (`LodInstances.jsx`, `Grass.jsx`, `Butterflies.jsx`, `LightShow.jsx`) construct `THREE.InstancedMesh` or `THREE.Points` once in `useMemo`, mutate typed arrays in `useFrame`, and mount via `<primitive>`.
3. **Shared Mutable Uniform Dictionaries**: `shared` (`src/lib/flowerMaterial.js`) and `zoneUniforms` / `nightUniforms` (`src/zone/materials.js`, `nightlight.js`) hold `{ value }` objects referenced directly by custom `onBeforeCompile` shaders, allowing `ZoneLighting.jsx` to advance `uTime`, `uNight`, and `uPlayer` for hundreds of materials in O(1) without traversing the scene or triggering React renders.

### 2.2 ECS & Asset Lifecycle (`ProjectFlowerbed`)
- **Strict Separation of Authored Scene vs. Runtime Optimization**: `IslandSystem.prepare()` loads the authored island glTF (`public/scenes/main.iwsdk.scene.json`), extracts collider meshes into a separate spatial `collisionWorld` (`Layer.Obstacle | Layer.Teleport | Layer.Plantable | Layer.Boundary`), replaces PBR materials with Lambert (`toLambert`) for matte terrain, scatters GPU-culled grass tufts (`createGroundCover`), merges static meshes by material (`mergeStaticMeshes`), and freezes static world matrices (`root.updateMatrixWorld = () => {}`).
- **Packed Slot Pool with Swap-and-Pop (`PlantVariety`)**: Rather than creating/destroying React components or Three.js `Mesh` nodes per plant, each species owns a pre-allocated `InstancedMesh` (`MAX_PER_VARIETY = 1024`) plus 3 LOD meshes. Adding/removing plants allocates/frees slots via swap-and-pop (`release(slot)` copies the last instance into `slot` and notifies the owner callback).

### 2.3 Post-Processing & Tone Mapping Pipelines
- **`A-3d-Garden`**: `EffectComposer` -> `RenderPass` -> `UnrealBloomPass(0.42, 0.32, 0.78)` with `renderer.toneMapping = ACESFilmicToneMapping` (r128). Note that in r128, `UnrealBloomPass` runs after linear rendering and before output encoding unless managed carefully.
- **`enchanted-night-garden`**: Custom 7-pass pipeline (scene RT -> luminance `brightMat` threshold `0.78` -> 2x separable 5-tap Gaussian blur at 1/2 or 1/3 resolution -> `compMat` composite). Crucially, `compMat` solves HDR bloom wash-out by blending per-channel exponential tone mapping (`1 - exp(-c * 1.26)`) with luminance-preserving curve (`0.32`), gamma `pow(c, 0.4545)`, filmic S-curve (`0.14`), and screen-space hash dithering (`(_hash(gl_FragCoord.xy) - 0.5)/255.0`) to eliminate night-sky banding!
- **`night-bloom-3d`**: Uses `@react-three/postprocessing` `EffectComposer` (`multisampling={0}` in `ZoneEffects.jsx` to avoid expensive MSAA renderbuffer resolves), `N8AO` (`halfRes`, `quality="performance"`), `Bloom` (`mipmapBlur`, `luminanceThreshold={1}` or `1.4`, `resolutionScale={0.5}`), `ToneMapping(ACES_FILMIC)`, `HueSaturation(saturation: 0.14)` to restore vibrance flattened by ACES, and `SMAA`. Disabled entirely on `quality === 'low'` (mobile/small screens), falling back to native `gl={{ antialias: true }}`.
- **`digital-garden-showcase` (`notes/threejs-postprocessing-cost-per-pass.md`)**: Measured on RTX 5070 Ti that `Bloom` at `intensity: 0` still executes all 16 bloom draw calls (zero pixel difference, full GPU pass cost). Thus, disabled effects must be **unmounted**, not merely set to intensity `0`.

### 2.4 Data-Driven Species & State Persistence (`fleur-3d`, `ProjectFlowerbed`, `night-bloom-3d`)
- **`fleur-3d`**: Encodes 20 flower species in a compact declarative table (`catalog`), serializes scene state to URL hash (`#design=...`) + `localStorage`, and keeps a 30-entry JSON undo stack. On parameter change, `clear()` uses `Set` deduplication to dispose every old `BufferGeometry` and `Material` cleanly.
- **`ProjectFlowerbed`**: Separates static species metadata (`src/data/plants.ts`), spring physics growth profiles (`src/data/plant-growth.ts`), and lightweight save records (`SavedPlant`: type, position, yaw, scale, growth, 4 segments, thirst) in `localStorage` + photos in IndexedDB.
- **`night-bloom-3d`**: Uses `BRAND` presets (`src/brand/presets.js`) and `world` descriptors (`bloomWorld`, `hotelWorld`, `islandWorld`) so the same engine (`CameraRig`, `Interaction`, `Hud`) drives radically different scenes.

### 2.5 Audio Architectures
- **Synthesized Web Audio (`A-3d-Garden`, `night-bloom-3d`)**: Zero external audio download. Pink/Brown noise through LFO-modulated lowpass `BiquadFilter` creates continuous wind; pentatonic sine oscillators (`A-3d-Garden`) or frequency-swept bird chirps / 4.4 kHz cricket pulses (`night-bloom-3d`) react to `night` state.
- **Sampled Spatial Web Audio (`ProjectFlowerbed`)**: `FlowerbedAudio` pre-warms 6 `PositionalAudio` + 4 `Audio` voices at startup (avoiding Chrome's ~25 ms HRTF stall mid-session), disables matrix updates on idle voices, supports `loop.swap()` crossfades, and streams music via decoded `AudioBuffer` with pause-offset tracking and `visibilityState` suspension.
- **HTML `<audio>` Streaming PWA (`enchanted-night-garden`)**: Deliberately avoids `AudioContext` for its single looping soundtrack because iOS aggressively suspends `AudioContext` in backgrounded PWAs; attaches a hidden `<audio>` element to `document.body` and backs it with a Service Worker HTTP `206` byte-range handler for Safari compatibility.

---

## 3. Relevance to Our Romantic Garden Architecture

| Architectural Need | Best Reference Pattern | Recommended Adaptation |
|---|---|---|
| React 19 + R3F + Zustand state bridge | `night-bloom-3d` (`store.js` + `CameraRig.jsx` + shared shader uniforms) | Keep 60 fps mutations in refs/uniforms; read `useStore.getState()` in `useFrame`; expose UI state to React HUD only on discrete changes |
| Procedural flower pool & growth lifecycle | `ProjectFlowerbed` (`PlantVariety` swap-and-pop + `pdStep` springs) + `fleur-3d` (`catalog` data table) | Build original parametric flower geometry per species, pack into `InstancedMesh` or growth-parameterized shader/groups, animate growth via PD springs |
| Post-processing & quality tiers | `night-bloom-3d` (`ZoneEffects.jsx` + `budgetDpr` + `Warmup.jsx`) & `enchanted-night-garden` (dithered night tone-mapping) | Unmount `EffectComposer` entirely on low-tier/mobile; use `mipmapBlur` Bloom (`luminanceThreshold > 1.0`) + `HueSaturation` + `SMAA`; warm shaders before starting `PerformanceMonitor` |
| Audio engine | Hybrid of `A-3d-Garden` / `night-bloom-3d` + `ProjectFlowerbed` | Use `<audio>` or Web Audio stream for a rich ambient romantic soundtrack + Web Audio synthesized wind, chimes, and blossom interaction SFX |
