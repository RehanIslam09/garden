# Third-Party Notices & Provenance

This project ("The Garden") is an original React Three Fiber / Three.js application. All code and assets reused or adapted from external open-source repositories are documented below in accordance with their licences.

---

## 1. Adapted Open-Source Code (MIT License)

### Fleur 3D (`reference_sources/fleur-3d`)
- **Source**: https://github.com/RajKandane/fleur-3d.git (commit `8809adebc326b6f049397f4840f38cf7940dfc61`)
- **Files Referenced**: `script.js` (`petalGeometry` integrated surface curvature, vein vertex shading, and golden-angle core distribution)
- **Usage in This Project**: Adapted and extended into TypeScript in `src/scene/flora/petalBuilder.ts` and `src/scene/flora/flowerBuilder.ts`.
- **Licence**: MIT License — `Copyright (c) 2026 RAJ`

```text
MIT License

Copyright (c) 2026 RAJ

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

### Project Flowerbed (`reference_sources/ProjectFlowerbed`)
- **Source**: https://github.com/meta-quest/ProjectFlowerbed.git (commit `5d6e917201a6b58de36916d206e48d4960408caf`)
- **Files Referenced**: `src/gardening/plant-system.ts` (`pdStep` semi-implicit PD spring integrator)
- **Usage in This Project**: Adapted `pdStep` spring physics in `src/scene/flora/FlowerField.tsx` for smooth proximity and click-triggered flower blooming.
- **Licence**: MIT License — `Copyright (c) 2026 Meta Platforms, Inc. and affiliates.`

```text
MIT License

Copyright (c) 2026 Meta Platforms, Inc. and affiliates.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. External PBR Textures (CC0 1.0 Universal)

Sourced via Poly Haven (originally documented in `reference_sources/night-bloom-3d/LICENSES.md`) and copied cleanly into `public/assets/textures/`:

| Local Path | Original Source | Author | Licence |
|---|---|---|---|
| `public/assets/textures/grass_ground/*` | [Poly Haven — grass_ground](https://polyhaven.com/a/grass_ground) | Poly Haven | CC0 1.0 |
| `public/assets/textures/farm_soil/*` | [Poly Haven — farm_soil](https://polyhaven.com/a/farm_soil) | Poly Haven | CC0 1.0 |
| `public/assets/textures/wood_floor_deck/*` | [Poly Haven — wood_floor_deck](https://polyhaven.com/a/wood_floor_deck) | Poly Haven | CC0 1.0 |
| `public/assets/textures/mossy_rock/*` | [Poly Haven — mossy_rock](https://polyhaven.com/a/mossy_rock) | Rob Tuytel / Poly Haven | CC0 1.0 |

CC0 1.0 places no legal conditions on reuse, modification, or distribution. Attribution above is provided for provenance and traceability.

---

## 3. Clean-Room Research References (No Source Code Copied)

Architectural concepts (e.g., spatial-grid LOD instancing, GPU grass blades, top-down night lightmap, quantized shadow frustum caching, analytic flower picking, Bridson Poisson-disc sampling, and dithered night tone-mapping) were studied from `docs/` and implemented independently in original TypeScript and GLSL.
