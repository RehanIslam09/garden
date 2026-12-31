# Camera, Movement & Interaction Analysis

Evaluation of locomotion, camera modes, input handling, raycasting, collision avoidance, mobile controls, and interactive flower/environment mechanics across all repositories.

---

## 1. Locomotion & Camera Systems Compared

| Repository | Orbit / Aerial | First-Person Walk | Look Controls | Collision & Terrain Following | Camera Transitions | Mobile Support |
|---|---|---|---|---|---|---|
| **Night Bloom 3D** | `Drei OrbitControls` (`enableDamping: 0.06`, `autoRotate`, `enablePan: false`, `maxPolarAngle`) | WASD/Arrows (`4 m/s`, Shift run `8 m/s`) + head-bob (`sin(t*9)*0.03`) + **Street View double-click A\* path glide** | **Grab-to-look** (`yaw += dx * degToRad(fov) / height`, no pointer-lock friction!) + `DPad.jsx` touch turn | Spatial-hashed circular colliders + wall segment push-out (`r = 0.35 m`) + `heightAt(x, z) + 1.7` damped (`dt * 10`) | **GSAP Quadratic-Bezier flights** (`fly(toPos, toLook, { arc })`) + multi-segment Catmull-Rom `tour()` with `.tour-fade` dip-to-black cuts | Dedicated `DPad.jsx` (pointer capture + haptics), single-tap move/select, swipe-to-look |
| **Project Flowerbed** | Static slow-drifting `AttractCameraSystem` on landing page | VR teleport arc (`castArc`) + smooth glide (`WASD`) + snap/smooth turn | Pointer-lock mouse look (`DesktopSystem`: `LOOK_SPEED = 0.0022`) driving emulated IWER headset | Authored collider meshes extracted into `collisionWorld` + `LocomotionEnvironment` | Instant teleport blink (comfort vignette option) | WebXR headset native + desktop fallback |
| **A Garden For Her** | Custom spherical orbit (`orbitTheta`, `orbitPhi`, `orbitRadius`) + right-click/2-finger pan + breathing sway | WASD/Arrows (`2.4 m/s`) + on-screen D-pad | Click-and-drag yaw/pitch (`0.0035 rad/px`) | Clamped `[-13, 13]` square + `getTerrainHeight(x, z) + 0.85` | GSAP `camera.position` + `look` proxy tweens (`6.8s` story transitions, `2.0s` mode switch) | Touch 1-finger orbit, 2-finger pinch+pan, touch D-pad |
| **Enchanted Night Garden** | Damped angular inertia (`rotX`, `rotY`, `velX`, `velY` with `exp(-dt * 5.5)` damping) + desktop mouse parallax + idle auto-rotate | None (single-flower orbit) | Drag + pinch zoom (`1.8..18`) + double-click/tap recenter | None | Smooth exponential zoom lerp | Touch drag, pinch zoom, double-tap recenter |
| **Fleur 3D** | `OrbitControls` (`enableDamping`, `minDistance: 2`, `maxDistance: 15`) | None | Orbit/Zoom/Pan | None | Instant `view` reset | `OrbitControls` touch gestures |

---

## 2. Deep Technical Insights for Our Product Features

### 2.1 First-Person Exploration: Grab-to-Look vs. Pointer Lock
Our product requires desktop and mobile first-person exploration, clicking flowers for hidden messages, and sitting on the central wooden bench to gaze at the night sky:
- **Why `night-bloom-3d`'s Grab-to-Look (`Interaction.jsx`) excels for romantic browser experiences**:
  - Standard FPS `requestPointerLock()` (`ProjectFlowerbed/DesktopSystem`) hides the cursor, triggers browser "Press Esc to exit" banners, fails inside embedded iframes, and prevents direct clicking on specific flowers without an awkward center crosshair.
  - Grab-to-look keeps the cursor visible for hovering/clicking individual flowers and reading notes, works identically on mouse drag and mobile touch swipe, and scales angular delta precisely to vertical FOV (`THREE.MathUtils.degToRad(camera.fov) / el.clientHeight`) so the world stays anchored under the user's finger/cursor.
  - **Optional Enhancement**: Support *both*—default to frictionless Grab-to-Look + WASD/Arrows + optional "Click ground to glide" (for casual visitors/mobile), and optionally allow a Pointer-Lock toggle if a desktop user prefers classic FPS mouselook.

### 2.2 Sitting on the Central Bench & Looking at the Night Sky
None of the 7 references implement a "sit on bench and look up at the sky" interaction (`night-bloom-3d` renders a park bench in `Props.jsx` as a collider, and `ProjectFlowerbed` has benches as static props), **so we will design this system ourselves**, combining proven primitives from the references:
1. **Approach & Sit Trigger**: When the player walks within ~2.5 m of the central wooden bench inside the heart garden (or clicks the bench / taps a "Sit on Bench" prompt), trigger a smooth **GSAP Bezier camera transition** (like `CameraRig.fly` in `night-bloom-3d`) from eye height (`~1.65 m`) down to seated eye height (`~1.05 m`) positioned on the bench cushion, smoothly pitching upward (`+0.35` to `+0.55 rad`) toward the heart constellation and Milky Way!
2. **Seated Look Constraints**: While seated (`mode === 'seated'`), disable WASD translation (or make `W`/`Esc`/a "Stand up" button smoothly stand back up), and widen pitch limits (`[-0.2, +1.35]` rad) + comfortable yaw arc (`±110°`) so the visitor can gaze freely across the night sky, fireflies, and moonlit heart garden.
3. **Bench Collider Exclusion**: Model the bench collider (`night-bloom-3d` circular/wall push-out) so walking visitors cannot clip through the bench, while temporarily disabling or offsetting the push-out when transitioning into the seated anchor.

### 2.3 Raycasting & Interaction Detection at Scale
- **The Problem**: Calling `THREE.Raycaster.intersectObjects()` against 5,000+ high-poly procedural flower meshes or `InstancedMesh` triangles every click/hover causes noticeable CPU spikes, especially on mobile.
- **The Solution (`night-bloom-3d/src/scene/Interaction.jsx`)**:
  - Maintain a flat `Float32Array` (`heads`: `[x, y, z, ...]`) of every interactive flower's bloom center and a parallel metadata array (species, message ID, bloom state).
  - On click/tap (or throttled hover), cast a single `Ray` from camera NDC (`raycaster.ray`) and compute `ray.distanceSqToPoint(pt)` against flower centers within reach (`e.g., 12 m`), using a distance-adaptive hit radius (`baseRadius + dist * 0.012`).
  - **O(N) simple vector math over a `Float32Array` checks 5,000 flowers in < 0.2 ms** with zero triangle intersection or BVH memory overhead!
  - For large props (the central wooden bench, garden lanterns, gate), use simple bounding spheres (`ray.intersectSphere(sphere, hit)`) with `pickBias` so small flowers in front of large objects win ties.

### 2.4 Proximity Bloom & Hidden Personalized Messages
- **Proximity + Click Blooming**:
  - Maintain per-flower `bloomTarget` (`0` = bud/partially closed, `1` = full bloom) and current `bloomValue` (driven by `ProjectFlowerbed`'s `pdStep` spring or smooth exponential damper).
  - In `useFrame`, check distance from `player.pos` to nearby flowers (accelerated by a 2D spatial grid like `night-bloom-3d/LodInstances.jsx`'s `CELL = 8 m` or `nav.js`'s spatial hash!). Flowers within `3.5–4.5 m` of the visitor gently open to welcome them; clicking a flower triggers full bloom + a subtle stardust/pollen burst (`enchanted-night-garden` / `ProjectFlowerbed`) + a soft chime (`A-3d-Garden`) + opens its personalized message card if that flower carries a note!
- **Visual Cues for Message-Bearing Flowers**:
  - Give message-bearing flowers a subtle golden/rose heart-glint or firefly orbit (`enchanted-night-garden`'s `glintSprite` + `ringSprite` or a soft emissive pulse) so the visitor naturally discovers them while wandering without breaking immersion with loud UI arrows.

### 2.5 Garden Boundaries & Collision
- **Heart-Shaped Garden Boundary**:
  - `night-bloom-3d`'s `world.clamp(x, z)` clamps to a circle (`QUAY_RADIUS` to `WORLD_RADIUS`). For our **heart-shaped garden**, we can define an exact signed-distance or implicit heart boundary function (e.g., $(x^2 + \frac{9}{4}z^2 - 1)^3$ or a smooth parametric heart polygon/SDF) to:
    1. Keep the player gracefully inside the garden perimeter (hedge/trellis/stone wall) using smooth sliding push-back (`clamp` + `walls` segment sliding from `nav.js`).
    2. Exclude paths, central wooden patio/bench area, and borders cleanly when scattering flowers.
