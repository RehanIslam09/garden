# Reference Catalog

Acquisition and technical inventory of the seven reference repositories cloned into `reference_sources/`. All repositories were preserved unmodified in their original directory layouts.

## 1. Repository Inventory & Provenance

| # | Repository | Local Path | GitHub URL | Commit SHA (HEAD) | Commit Date | Status |
|---|---|---|---|---|---|---|
| 1 | A Garden For Her | `reference_sources/A-3d-Garden` | https://github.com/Hxni786/A-3d-Garden.git | `976a99a4f38c60ec4d488128c017e3d0ea9fc6fd` | 2026-07-26 | Cloned |
| 2 | Enchanted Night Garden | `reference_sources/enchanted-night-garden` | https://github.com/matt869/enchanted-night-garden.git | `2373d6d5f55458d3b1fd1692b47974011429c2e5` | 2026-12-20 | Cloned |
| 3 | Project Flowerbed | `reference_sources/ProjectFlowerbed` | https://github.com/meta-quest/ProjectFlowerbed.git | `5d6e917201a6b58de36916d206e48d4960408caf` | 2026-11-06 | Cloned |
| 4 | Digital Garden Showcase | `reference_sources/digital-garden-showcase` | https://github.com/Aliciawque/digital-garden-showcase.git | `719adbc69a0535653599a49661ec6ac200e787df` | 2026-12-26 | Cloned |
| 5 | Night Bloom 3D | `reference_sources/night-bloom-3d` | https://github.com/nidheeshgtech/night-bloom-3d.git | `14bccde74dee302147a51617204afbdd421164b9` | 2026-10-18 | Cloned |
| 6 | Three.js Day/Night Garden | `reference_sources/threejs-day-night-garden` | https://github.com/JasonD21/threejs-day-night-garden.git | `4d47cdc2fbbed3b5715ddf0f205c370eb5059aaa` | 2026-07-21 | Cloned |
| 7 | Fleur 3D | `reference_sources/fleur-3d` | https://github.com/RajKandane/fleur-3d.git | `8809adebc326b6f049397f4840f38cf7940dfc61` | 2026-12-04 | Cloned |

---

## 2. Detailed Repository Profiles

### 2.1 A Garden For Her (`A-3d-Garden`)
- **Stack**: Single-file HTML/CSS/JS, Three.js `r128` (CDN), GSAP `3.12.2` (CDN), `EffectComposer` + `UnrealBloomPass`, native Web Audio API. No build step.
- **Directory Structure**:
  - `index.html` (98,008 B, 2,106 lines) — primary self-contained WebGL app
  - `index (3).html` (100,275 B) — earlier draft lacking the camera mode bar and walk mode
  - `README.md` (8,018 B)
  - `garden_demo_screenshot.jpg` (942,058 B)
- **Key Features**:
  - Frosted glass intro overlay (`backdrop-filter: blur(24px)`), 6-stage romantic narrative journey, final love-letter scroll modal.
  - 6 procedural flower species (`ProceduralFlower`: `rose`, `tulip`, `lily`, `cherry`, `lavender` [sunflower], `wild`) using `PlaneGeometry(32, 32)` + `CanvasTexture` gradients/veins + `MeshPhysicalMaterial` (`transmission`, `clearcoat`).
  - Interactive click-to-plant (`raycaster.intersectObject(terrain)`) with 7s GSAP growth & 20-particle burst; click-to-focus flower; 5 camera modes (`story`, `free`, `flower`, `top`, `walk` with WASD + on-screen D-pad).
  - Night sky dome (`CanvasTexture`), 180 random stars + 17-point heart constellation (`THREE.Line`), shooting stars every 14s, 1,000 instanced grass blades (parting around stems), 350 instanced tiny wildflowers, 25 fireflies, 10 drifting mist planes, 80 falling heart petals.
  - Procedural Web Audio (`AudioEngine`): pink-noise wind through modulated lowpass `BiquadFilter` + random C-major pentatonic sine chimes.

### 2.2 Enchanted Night Garden (`enchanted-night-garden`)
- **Stack**: Static HTML/CSS/JS PWA, vendored Three.js `r128` (`public/vendor/three.min.js`), custom GLSL post-processing, Service Worker (`public/sw.js`). No build step.
- **Directory Structure**:
  - `public/index.html` (23,728 B) — UI shell, CSP, PWA metadata, CSS glassmorphism
  - `public/garden.js` (270,344 B, 4,688 lines) — complete 3D engine, flowers, moths, weather, post-processing, watchdog
  - `public/sw.js` (5,675 B) — offline shell cache + HTTP `206 Partial Content` audio range handler
  - `public/manifest.webmanifest` (1,011 B), `public/_headers`, `wrangler.jsonc`
  - `public/audio/night-garden.m4a`, `night-garden.mp3`, `public/audio/README.md`
  - `public/icons/*.png` + `tools/make-icons.py`
- **Key Features**:
  - 18 named procedural flowers (`peony`, `rose`, `dahlia`, `orchid`, `lotus`, `sunflower`, `cherry`, `morningglory`, `cereus`, `dicentra`, `tulip`, `lily`, `anemone`, `ranunculus`, plus fantasy blooms `ember`, `cindervane`, `seraphel`, `rimeglass`) + procedural `dream` generator.
  - Instanced petal rings (`addRing`), parametric `createPetalGeometry`, 5 procedural surface bump textures (`makeSurfaceBump`), custom `onBeforeCompile` Fresnel petal sheen (`applyPetalSheen` with shared `customProgramCacheKey`).
  - Custom 7-pass half-res/third-res bloom pipeline (`brightMat`, `blurMat`, `compMat` with exponential+luminance roll-off and anti-banding dither).
  - 4 Luna moths with painted canvas wings, cambered mirrored wing geometry, time-warped wingbeats, and flower-harmonized hue tinting (`tintMoths`).
  - 4 weather presets (`midnight`, `aurora` shader curtain, `snow`, `rain` + ground ripples + lightning flash), Milky Way particle band, shooting stars, 24 fireflies, 136 instanced grass blades, zoom-revealed hidden keepsake (`keepsakeMesh`), zero-allocation drag stardust trail, mobile FPS cap (60 active / 30 idle), and freeze/stall watchdog + Smooth Mode fallback.

### 2.3 Project Flowerbed (`ProjectFlowerbed`)
- **Stack**: TypeScript 5.9, Vite 7, Meta Immersive Web SDK (`@iwsdk/core` 1.1.0-rc.2), `super-three@0.185.0`, `meshoptimizer` 1.1.1, `@pmndrs/uikit` + `@drawcall/uikitml`, `iwer` 2.7.0 (desktop WebXR emulator), Vitest.
- **Relevant Source Locations** (658 total files):
  - `src/index.ts` — ECS world bootstrap, `RENDER_SCALE = 1.25`, system registration
  - `src/gardening/plant-meshes.ts` — `PlantVariety`, `buildTemplate`, `createPlantMaterial`, `ShadowBlobs`, `MeshoptSimplifier` 3-tier LOD
  - `src/gardening/plant-system.ts` & `src/data/plant-growth.ts` — 5-key semi-implicit PD springs (`pdStep`), thirst/droop, watering growth, swap-and-pop instance compaction
  - `src/data/plants.ts` — 32 plant varieties (flowers + trees)
  - `src/gardening/planting-system.ts`, `watering-system.ts`, `remove-system.ts`, `seedbox-system.ts`, `garden-system.ts`, `progress.ts`
  - `src/world/island-system.ts`, `materials.ts`, `time-of-day-system.ts`, `ground-cover.ts`, `merge.ts`, `prop-batch-system.ts`, `fauna-system.ts`, `ambience-system.ts`, `teleport-system.ts`
  - `src/core/audio.ts`, `colliders.ts`, `bursts.ts`, `storage.ts`
  - `src/desktop/desktop-system.ts` — mouse/keyboard driving emulated XR head & hands via `iwer`
  - `src/camera/` — in-world camera with live viewfinder, photo album (IndexedDB), and display easels
  - `public/flowerbed/` — compressed glTF/KTX2 models, audio, videos; `public/ui/*.uikitml`
- **Key Features**:
  - 72 fps Quest 3 budget: vertex-shader segment scaling replacing skeletal skinning, `toLambert` material downgrades, frozen static scene subtrees, `mergeStaticMeshes`, `PropBatchSystem` instanced/LOD props, opaque GPU-culled grass tufts (`ground-cover.ts`), cached shadow map (`PLANT_SHADOW_LAYER = 5`), morning/sunset/night presets (`LOOKS`), instanced morph-target fauna (fish, ducks, gulls, butterflies), spatial Web Audio mixer.

### 2.4 Digital Garden Showcase (`digital-garden-showcase`)
- **Stack**: Documentation & research notes archive (87 files). The live production site (`digitalgarden.si`) uses Houdini 22 + Three.js 0.186/0.187+ WebGPU/WebGL2, whose runtime and GLB assets are private (`RIGHTS.md`).
- **Directory Structure**:
  - `README.md`, `README.zh-CN.md`, `RIGHTS.md`
  - `notes/*.md` — 84 technical field notes & benchmark summaries covering WebGPU vs WebGL2 instancing, TSL grass wind fields, terrain scatter & `three-mesh-bvh`, mesh LOD vs impostors, `compileAsync`, post-processing GPU pass timings (`N8AO`, `Bloom`, `SMAA`, `AgX`/`ACES`), glTF compression (`Draco` vs `Meshopt` + `KTX2`), and procedural petal projection math.

### 2.5 Night Bloom 3D (`night-bloom-3d`)
- **Stack**: React 19.3.1, TypeScript-ready Vite 8.3.4 (written in JS/JSX), Three.js 0.186.1, `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9, `@react-three/postprocessing` 3.2.0, `postprocessing` 6.39.5, GSAP 3.15.0, Zustand 5.0.15, `qrcode` 1.5.4.
- **Directory Structure** (187 files):
  - `src/App.jsx`, `src/lib/store.js`, `src/lib/audio.js`, `src/lib/nav.js`, `src/lib/picking.js`, `src/lib/player.js`, `src/lib/random.js`
  - `src/lib/flowerGeometry.js`, `src/lib/flowerMaterial.js`, `src/lib/species.js`, `src/scene/` (prototype floating island: `Atmosphere.jsx`, `SkyDome.jsx`, `Fireflies.jsx`, `Flowers.jsx`, `CameraRig.jsx`, `Interaction.jsx`, `Effects.jsx`, `Warmup.jsx`, `Perf.jsx`, `NavArrows.jsx`, `Terrain.jsx`)
  - `src/world/` — multi-zone botanical world (`bloomWorld.js`, `Lake.jsx`, `LightShow.jsx`, `showFormations.js`, `LotusCrown.jsx`, `tour.js`, `plan.js`, `terrain.js`, `CityRing.jsx`, `Skyline.jsx`, `TreeBelts.jsx`)
  - `src/zone/` — `botany/atlas.js`, `botany/builder.js`, `botany/plants.js`, `LodInstances.jsx`, `Grass.jsx`, `Ground.jsx`, `mask.js`, `materials.js`, `nightlight.js`, `nightmap.js`, `ZoneLighting.jsx`, `ZoneEffects.jsx`, `Props.jsx`, `Fanous.jsx`, `Arcade.jsx`, `wingsong/Butterflies.jsx`, `wingsong/Glasshouse.jsx`, `herbarium/HerbariumZone.jsx`, `lantern/`
  - `src/hotel/`, `src/resort/`, `src/event/`, `src/showcase/`, `src/ui/`, `src/brand/`
  - `public/assets/hdri/` & `public/assets/textures/` — Poly Haven CC0 HDRI and 1K/2K PBR texture sets (`diff`, `nor_gl`, `arm`).
- **Key Features**:
  - Closest architectural match to our target stack.
  - Procedural 2048×2048 botanical texture atlas (`atlas.js`) + `Builder` generating dual-LOD plants (`lod0`, `lod1`) with per-instance flower tint (`aTint`), GPU wind sway, and distant ground "flower carpet" shader (`Ground.jsx`).
  - Camera-following 100% GPU `Grass.jsx` (`gl_InstanceID`), quantized shadow-map caching (`ZoneLighting.jsx`), painted 1024×1024 `nightmap.js` injected via `withNightLight`, analytic flower/sculpture/butterfly picking, Street View-style A* + Catmull-Rom walking, dual-mode `CameraRig` (Orbit + Walk + GSAP Bezier flights + Tour), 240 instanced butterflies, 1,100-drone GPU lightshow + fireworks, procedural Web Audio ambience, pixel-budget DPR + delayed `PerformanceMonitor` + `Warmup` shader precompilation.

### 2.6 Three.js Day/Night Garden (`threejs-day-night-garden`)
- **Stack**: Plain HTML/CSS/JS, Three.js `r110` (cdnjs CDN).
- **Directory Structure**:
  - `index.html`, `css/styles.css`, `README.md`
  - `scripts/assignment.js` (378,050 B, 523 lines — includes inline 360 KB base64 JPEG barn texture)
  - `scripts/texture.data.js` (59,091 B — inline base64 JPEG wood texture)
  - `barn_texture.jpg` (29,713,046 B), `barn_texture2.jpg` (994,405 B)
- **Key Features**:
  - Academic coursework (UNISA COS3712): primitive `CubeGeometry` room enclosure, cylinder/cone trees, box+cone barn, circle ponds, 7 `PointLight` posts, `D`/`N` key day/night object swapping, HTML range sliders for camera X and zoom.

### 2.7 Fleur 3D (`fleur-3d`)
- **Stack**: Vanilla ES Module + importmap (`three@0.170.0` via jsDelivr), HTML/CSS, no build step.
- **Directory Structure**:
  - `index.html` (3,191 B), `style.css` (2,283 B), `script.js` (12,965 B, 26 lines), `logo.svg` (518 B), `LICENSE` (1,081 B), `README.md` (1,035 B).
- **Key Features**:
  - Data-driven 20-species floral bouquet studio (`catalog` table of `[color, rings]`).
  - Integrated curve petal mesh generator (`petalGeometry`) with vertex-colored pigment gradients and cosine vein shading (no textures needed), `QuadraticBezierCurve3` stems, golden-angle (`2.39996` rad) seed/stamen cores, `LatheGeometry` ceramic vase / paper wrap, URL hash + `localStorage` persistence, 30-step undo, PNG export, `OrbitControls`, `prefers-reduced-motion` wind check, explicit geometry/material disposal.
