# Reusable Systems Inventory

Detailed inventory of algorithms, components, and systems across the reference repositories, classified by legal reusability (per `docs/LICENSE_AUDIT.md`) and exact source location.

---

## 1. Directly Reusable Code & Assets (Verified MIT / CC BY 4.0 / CC0 1.0)

### 1.1 `fleur-3d` (MIT License — `Copyright (c) 2026 RAJ`) — Class B
All algorithms in [script.js](file:///c:/Users/rehan/Projects/garden/reference_sources/fleur-3d/script.js) are MIT-licensed and reusable if the MIT copyright and permission notice are preserved:
- **`petalGeometry(length, width, angle, curl, color, az, open)`** (`script.js`): Compact 22×12 parametric petal surface integrating polar arc length along `u` with opening factor `open` (`[0.25..1]`), width tapering `pow(sin(PI * u), 0.72)`, lateral cupping (`0.42 * w * v^2`), subtle sinusoidal edge crinkle, and vertex-colored pigment + vein shading (`cos(v * 25 + u * 5)`). No texture files required.
- **`catalog`** (`script.js`): Data-driven ring descriptors (`[petalCount, length, width, angle, curl]`) for 20 real flower species (`Rose`, `Tulip`, `Lily`, `Lotus`, `Peony`, `Sunflower`, `Daisy`, `Cosmos`, `Poppy`, `Hibiscus`, `Dahlia`, `Magnolia`, `Camellia`, `Anemone`, `Crocus`, `Gardenia`, `Zinnia`, `Orchid`, `Daffodil`, `Ranunculus`).
- **Golden-Angle Core / Stamen Placement** (`script.js`, `buildFlower`): Phyllotaxis loop using `a = j * 2.39996`, `r = radius * sqrt(j / N)`.
- **Explicit Geometry/Material Cleanup** (`script.js`, `clear()`): Collects unique `geometry` and `material` instances into `Set`s during scene traversal and calls `.dispose()`.

### 1.2 `ProjectFlowerbed` (MIT Code / CC BY 4.0 Media — `Copyright (c) 2026 Meta Platforms, Inc.`) — Class B
All TypeScript systems under `src/` are MIT-licensed:
- **PD-Spring Plant Growth & Shrink** ([plant-system.ts](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/src/gardening/plant-system.ts#L66-L75), `pdStep` & `GROWTH_PROFILES` in [plant-growth.ts](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/src/data/plant-growth.ts)): Semi-implicit PD spring integrator with staggered segment delays and convergence window—produces lively, slightly bouncy botanical sprouting.
- **Instanced Segment-Scaled Plant Pool + `MeshoptSimplifier` LOD** (`PlantVariety` in [plant-meshes.ts](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/src/gardening/plant-meshes.ts#L106-L246)):
  - Swap-and-pop slot allocation/release.
  - Vertex shader scaling 4 bone-weight segments (`aSegWeight`, `aSegments`, `uPivots[4]`) without skeletal skinning overhead.
  - `MeshoptSimplifier.simplifyWithAttributes` generating 3 LOD index buffers sharing 1 vertex buffer, plus behind-camera frustum culling (`BEHIND_COS`) and `addUpdateRange` partial GPU uploads.
- **Contact Shadow Blobs** (`ShadowBlobs` in [plant-meshes.ts](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/src/gardening/plant-meshes.ts#L422-L476)): Single `InstancedMesh` of 64×64 radial gradient quads under plants.
- **Opaque Distance-Faded Grass Tufts** (`createGroundCover`, `updateGroundCover` in [ground-cover.ts](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/src/world/ground-cover.ts)): Area-weighted triangle sampling, zero-alpha-test opaque tapered blade tufts, vertex-shader wind bend, and distance collapse (`smoothstep(14.0, 20.0, ...)`).
- **Water & Sky Material Patches** (`createWaterMaterial`, `createSkyMaterial`, `toLambert`, `patchMatteFog` in [materials.ts](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/src/world/materials.ts)): 3-layer scrolling Voronoi normal water with Fresnel alpha and analytical sky gradient reflection; single-draw sky gradient + clouds + sun/moon disc + hashed twinkling stars (`skyHash`).
- **Static Mesh Merger** (`mergeStaticMeshes` in [merge.ts](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/src/world/merge.ts)): World-space static mesh merging grouped by material.
- **Spatial Web Audio Mixer** (`FlowerbedAudio` in [audio.ts](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/src/core/audio.ts)): Pre-warmed voice pool, `loop.swap()` crossfader, dB gain helpers, and music ducking.
- **Public Domain Piano Track**: `public/flowerbed/audio/soundtrack/arabesque.mp3` (Debussy *Arabesque No. 1*, Class A).
- **CC BY 4.0 Props/Audio** (`public/flowerbed/*`): Watering can, wooden bench/fences/props, nature loops (`SFX_WATER_FLOW`, `HEADLOCKED_AMBIENT_LOOP`)—reusable with CC BY 4.0 attribution if desired, though original procedural/synthesized equivalents avoid external asset weight.

### 1.3 `night-bloom-3d` External Assets (CC0 1.0 — Poly Haven) — Class A
- **HDRI & PBR Texture Sets** (`public/assets/hdri/autumn_field_puresky_2k.hdr` and 12 texture folders under `public/assets/textures/`, documented in [LICENSES.md](file:///c:/Users/rehan/Projects/garden/reference_sources/night-bloom-3d/LICENSES.md)): Specifically `wood_floor_deck`, `wood_floor`, `grass_ground`, `farm_soil`, `mossy_rock`, and `herringbone_pavement` are CC0 1.0 and directly usable for our wooden bench, soil beds, paths, and lawn!

---

## 2. Conceptual Reference Systems Only (Do Not Copy Code — Class C / D)

These systems contain valuable mathematical and architectural techniques that **must be designed and written cleanly from scratch** in our codebase due to missing or closed licences:

| Technique / Concept | Reference Source (Do Not Copy) | Why Study It |
|---|---|---|
| **Single-Atlas Procedural Botany (`2048²`) + Dual-LOD `Builder`** | `night-bloom-3d`: `src/zone/botany/atlas.js`, `builder.js`, `plants.js` | Shows how to pack 14 procedural botanical textures into one atlas (`3 px` inset) and generate `lod0`/`lod1` meshes with `aTint` per-instance petal coloring |
| **100% GPU Camera-Grid Grass** | `night-bloom-3d`: `src/zone/Grass.jsx` | Zero CPU blade memory: uses `gl_InstanceID` snapped to `uCenter`, masked by a canvas map, displaced on terrain + wind in vertex shader |
| **Painted Top-Down Night Light Map** | `night-bloom-3d`: `src/zone/nightmap.js`, `nightlight.js` | Replaces dozens of expensive dynamic `PointLight`s with a single 1024×1024 additive canvas lookup in `emissivemap_fragment` |
| **Quantized Shadow Frustum Caching** | `night-bloom-3d`: `src/zone/ZoneLighting.jsx` | Snaps shadow camera to discrete half-sizes and a grid so small camera movements never re-render the shadow map |
| **Analytic Ray-to-Point Flower Picking & A\* Walk** | `night-bloom-3d`: `src/scene/Interaction.jsx`, `src/lib/nav.js`, `src/scene/CameraRig.jsx` | `ray.distanceSqToPoint` against a flat `Float32Array` of flower centers avoids expensive raycasting against 10,000+ instanced triangles; A\* + string-pulling + Catmull-Rom smooth walk |
| **Pixel-Budget DPR & Shader Warmup** | `night-bloom-3d`: `src/App.jsx`, `src/scene/Warmup.jsx` | `budgetDpr()` caps total rendered pixels (~1.5M) rather than naive DPR, and `Warmup` delays `PerformanceMonitor` until `gl.compile()` + 20 frames complete |
| **Instanced GPU Butterfly Swarm** | `night-bloom-3d`: `src/zone/wingsong/Butterflies.jsx` | 240 butterflies in 1 draw call using vertex-shader wing hinge rotation (`aSide`, `aAngle`) |
| **Instanced Petal Rings + Fresnel Rim Shader + Dithered Bloom** | `enchanted-night-garden`: `public/garden.js` (`addRing`, `applyPetalSheen`, `makeSurfaceBump`, `compMat`, `animate`) | Shows how to combine procedural normal/bump maps, shared `onBeforeCompile` Fresnel rim, anti-banded night tone mapping, and mobile FPS/idle throttling + freeze watchdog |
| **Heart Constellation & Romantic Narrative Beats** | `A-3d-Garden`: `index.html` (heart parametric equations, grass parting around stems, pentatonic chimes) | Parametric heart curve `(16 sin³ t, 13 cos t - 5 cos 2t - 2 cos 3t - cos 4t)` projected onto sky dome; grass bending away from nearby flower stems |
| **Terrain Scatter & BVH / Poisson Contracts** | `digital-garden-showcase`: `notes/threejs-scatter-objects-uneven-terrain.md`, `notes/threejs-postprocessing-cost-per-pass.md` | Validates Bridson Poisson-disc sampling + `three-mesh-bvh` placement, world-matrix transforms for `MeshSurfaceSampler`, and unmounting disabled post-passes |
