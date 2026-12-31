# Performance & Optimization Analysis

Technical analysis of draw calls, instancing, LOD, culling, shader compilation, mobile GPU/thermal budgets, and memory management across the reference repositories.

---

## 1. Benchmark & Bottleneck Findings Across Repositories

| Area | Poor / Unoptimized Pattern Observed | High-Performance Pattern Observed | Measured / Expected Impact |
|---|---|---|---|
| **Flower Draw Calls** | `A-3d-Garden`: 1 `Mesh` per petal + 7 new 512² `CanvasTexture`s per rose (~73 draw calls/rose) | `night-bloom-3d`: Single 2048² atlas + `Builder` + `LodInstances` (`1 InstancedMesh` per LOD per species)<br>`ProjectFlowerbed`: `InstancedMesh` + vertex-shader bone scaling<br>`enchanted-night-garden`: `InstancedMesh` per petal ring | Reduces 5,000 flowers from ~100,000+ draw calls down to **~6–18 draw calls total** |
| **Grass Rendering** | `A-3d-Garden`: CPU loop updating 1,000 matrices every frame + `MeshPhysicalMaterial(transmission: 0.25)` | `night-bloom-3d` (`Grass.jsx`): 100% GPU `InstancedBufferGeometry` (`gl_InstanceID`), zero CPU matrices<br>`ProjectFlowerbed` (`ground-cover.ts`): Opaque Lambert tufts, distance shrink `14–20 m`, near-buffer copy on 2 m move<br>`digital-garden-showcase`: Shared TSL wind field (1M blades in **1.22–1.51 ms GPU** on RTX 5070 Ti) | Eliminates CPU matrix churn & avoids expensive alpha-test overdraw / transmission pass |
| **Shadow Maps** | `threejs-day-night-garden` / `A-3d-Garden`: Re-rendering 2048² shadows every frame | `ProjectFlowerbed`: `autoUpdate = false`, static world, `PLANT_SHADOW_LAYER = 5` updated `<= 4 Hz`<br>`night-bloom-3d`: `autoUpdate = false`, quantized frustum (`[30,48,75,120]`) + coarse grid snap + cheap `lod1` `shadowOnly` proxy | Cuts shadow pass cost to **0 ms** on nearly every frame |
| **Material Shading Cost** | `A-3d-Garden`: `MeshPhysicalMaterial` with `transmission` + `clearcoat` on every blade/petal | `ProjectFlowerbed`: `toLambert()` on matte terrain/foliage<br>`night-bloom-3d`: `MeshStandardMaterial` without transmission + painted `nightmap` | `ProjectFlowerbed` measured **~2 ms/frame Quest 3 GPU savings** switching matte terrain to Lambert; avoiding `transmission` eliminates an entire extra scene render pass |
| **Post-Processing** | `A-3d-Garden`: Always-on `UnrealBloomPass` at full DPR<br>`digital-garden-showcase`: `Bloom` at `intensity: 0` still runs **16 draw calls** | `night-bloom-3d`: Unmount `EffectComposer` on `quality === 'low'`; use `multisampling={0}`, `halfRes` N8AO, `resolutionScale={0.5}` mipmapBlur Bloom, SMAA<br>`enchanted-night-garden`: 1/2–1/3 res bloom + mobile 60/30 fps cap | Keeps mobile/low-end fill-rate within thermal budget; avoids paying GPU passes for disabled effects |
| **Scene Graph Traversal** | Standard Three.js walks every `Object3D` matrix every frame | `ProjectFlowerbed`: Freezes static island/prop matrices (`root.updateMatrixWorld = () => {}`)<br>`enchanted-night-garden`: Eliminates 3 nested `Object3D`s per petal by composing matrix directly | `ProjectFlowerbed` measured **~1 ms/frame CPU savings** on Quest 3 |
| **Shader Stutter & DPR** | Calling `PerformanceMonitor` during initial shader compilation | `night-bloom-3d`: `Warmup.jsx` runs `gl.compile(scene, camera)` + 20 frames before enabling `PerformanceMonitor` (4s delay); `budgetDpr` caps total pixels (~1.5M high / 1.3M low) | Prevents first-frame camera stutter and avoids false-positive permanent DPR drops on startup |

---

## 2. Instancing, LOD & Partial Buffer Uploads

1. **Distant Vegetation Strategy (`night-bloom-3d`: `LodInstances.jsx` + `Ground.jsx`)**:
   - **Close (`< 15–20 m`)**: `lod0` detailed instanced plants (3D curved petals, leaves, stems).
   - **Mid (`20–45 m`)**: `lod1` simplified instanced plants (1×1 petals, leaf cards; or `MeshoptSimplifier` 35%/12% index buffers as in `ProjectFlowerbed`).
   - **Far (`> 45 m`, or aerial overview)**: **Ground Shader Flower Carpet** (`Ground.jsx` blends a painted `uBloom` canvas mask + high-frequency procedural speckle beyond `PLANT_FAR * 0.7`), drawing zero distant plant instances!
2. **Spatial Grid + Partial GPU Upload**:
   - Bin static plant coordinates into an `8 m × 8 m` spatial grid (`CELL = 8`). Only re-bin when camera moves `> 1.5 m` and `> 0.12 s` has elapsed (`LodInstances.jsx`), or use `ProjectFlowerbed`'s `0.25 m` / `3°` behind-camera frustum culling (`BEHIND_COS`).
   - Use `attribute.clearUpdateRanges(); attribute.addUpdateRange(0, count * itemSize);` so if only 120 of 2,048 allocated slots are visible, Three.js uploads only 120 instances.
3. **Terrain Placement Speed (`digital-garden-showcase/notes/threejs-scatter-objects-uneven-terrain.md`)**:
   - Plain downward `Raycaster` for 10,000 placements took **2,047.9 ms** vs **10.2 ms** with `three-mesh-bvh` (200× speedup) and **3.6 ms** with weighted `MeshSurfaceSampler` (71.2 ms with Bridson Poisson-disc hard spacing).
   - For an analytic or heightmap terrain (like a smooth heart meadow), evaluating `heightAt(x, z)` directly in JS is even faster (**< 1 ms** for 10,000 points), while using Bridson Poisson-disc sampling guarantees natural, non-clumping flower spacing!

---

## 3. Mobile Rendering, Memory & Thermal Management

Key lessons from `enchanted-night-garden` and `night-bloom-3d` for mobile browsers (iOS Safari / Android Chrome):
1. **Pixel Budget Over Raw `devicePixelRatio` (`night-bloom-3d/App.jsx`)**:
   - Phones report DPR 3.0+, which multiplies fragment count by 9×. `budgetDpr()` computes `sqrt(PIXEL_BUDGET / (innerWidth * innerHeight))` clamped to `[1.0..2.0]`, keeping high-DPI phones sharp without melting the GPU.
   - Never step DPR *up* dynamically after load (`PerformanceMonitor onDecline` only steps down toward `1.0`), because resizing render targets reallocates framebuffers and causes a visible stutter.
2. **Thermal & Idle Throttling (`enchanted-night-garden`)**:
   - On 120 Hz ProMotion mobile screens, uncapped `rAF` doubles GPU heat. On mobile (`pointer: coarse`), optionally capping active rate (or stepping down post-processing / particle counts) and pausing completely on `document.hidden` (`visibilitychange`) preserves battery and prevents browser tab kills.
3. **Context Loss & Memory Hygiene**:
   - Always listen for `webglcontextlost` / `webglcontextrestored`.
   - Dispose dynamic `BufferGeometry`, `Material`, and `CanvasTexture` instances on unmount (critical in React StrictMode / Vite HMR, where `useEffect` mounts twice in dev!).
   - Share `customProgramCacheKey` across `onBeforeCompile` materials (`enchanted-night-garden`, `ProjectFlowerbed`, `night-bloom-3d`) so Three.js compiles one WebGL shader program per material archetype rather than recompiling per flower!
