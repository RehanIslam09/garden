# License and Provenance Audit

Legal and attribution audit of all seven reference repositories, their source code, third-party libraries, and bundled media assets.

## Classification Key

- **Class A — Reusable under verified licence terms**: Verified permissive licence (MIT, ISC, CC0 1.0, Public Domain) with minimal/no attribution burden.
- **Class B — Reusable with attribution or other licence obligations**: Verified permissive licence requiring preservation of copyright/licence notices, attribution, and/or indication of modifications (MIT notice retention, CC BY 4.0, SIL OFL 1.1).
- **Class C — Research reference only**: Explicit proprietary/non-open-source notice, or private/showcase-only repository; study concepts and published findings only—do not copy code or assets.
- **Class D — Unclear rights; do not incorporate**: Missing `LICENSE` file, conflicting metadata (e.g., README badge without `LICENSE`), or unverified media provenance; treat as all-rights-reserved and do not incorporate code or assets.

---

## Summary Matrix

| Repository | Code Licence | Asset / Media Licence | Verified Class | Reuse Verdict |
|---|---|---|---|---|
| `ProjectFlowerbed` | MIT (`LICENSE`) | CC BY 4.0 (`public/flowerbed/LICENSE`), PD (`arabesque.mp3`), MIT (`scripts/glove-rerig/ref/`) | **Class B** (Code: MIT; Assets: CC BY 4.0) / **Class A** (`arabesque.mp3`) | Code & assets reusable with strict notice & CC BY 4.0 attribution |
| `fleur-3d` | MIT (`LICENSE`) | No external assets (procedural) | **Class B** (MIT copyright notice required) | Code & algorithms reusable with MIT notice |
| `night-bloom-3d` | **None** (`package.json` `"private": true`, no `LICENSE` for `src/`) | CC0 1.0 (`public/assets/*` from Poly Haven per `LICENSES.md`) | **Assets: Class A** / **Code (`src/`): Class D** | Poly Haven textures/HDRI reusable (CC0); **do not copy `src/` code**—study patterns only and implement independently |
| `A-3d-Garden` | **Missing `LICENSE`** (README badge links to nonexistent `LICENSE`) | No external assets; CDN Three.js/GSAP/Fonts | **Class D** (Missing `LICENSE` file) | Unverified licence despite badge; research reference only unless upstream adds `LICENSE` |
| `enchanted-night-garden` | **None** (no `LICENSE` file or header) | Unverified audio (`night-garden.m4a`/`.mp3`); vendored Three.js r128 (MIT) | **Class D** (All rights reserved by default) | Do not copy code or audio; study techniques only |
| `threejs-day-night-garden` | **None** (coursework, no `LICENSE`) | Unverified textures (`barn_texture.jpg`, `texture.data.js`) | **Class D** | Do not copy code or textures |
| `digital-garden-showcase` | **Explicitly Closed** (`RIGHTS.md`) | Copyrighted artwork/images; benchmark JSON/data on site CC BY 4.0 | **Class C** | Research reference only; private runtime/GLBs must never be scraped or reproduced |

---

## Detailed Repository Audits

### 1. Project Flowerbed
- **GitHub URL**: `https://github.com/meta-quest/ProjectFlowerbed.git`
- **Commit SHA**: `5d6e917201a6b58de36916d206e48d4960408caf`
- **Software Licence**: **MIT License** ([LICENSE](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/LICENSE))
  - **Copyright Notice**: `Copyright (c) 2026 Meta Platforms, Inc. and affiliates.`
  - **Permissions**: Reuse, modification, merging, publishing, distribution, sublicensing, and commercial sale permitted, provided the copyright notice and MIT permission notice are included in all copies or substantial portions.
- **Art, Audio & Video Assets**: **Creative Commons Attribution 4.0 International (CC BY 4.0)** ([public/flowerbed/LICENSE](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/public/flowerbed/LICENSE) and [THIRD_PARTY_ASSETS.md](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/THIRD_PARTY_ASSETS.md))
  - Covers `public/flowerbed/*` (except `arabesque.mp3`), `public/scenes/main.iwsdk.scene.json`, `docs/images/demo.webp`, `public/og-image.jpg`.
  - **Attribution Obligations**: Must retain creator identification (`Meta Platforms, Inc. and affiliates`), copyright notice, CC BY 4.0 licence URI, warranty disclaimer notice, URI to material, and indicate if modified.
  - Note: Meta Quest controller trademarks remain property of their respective owners.
- **Special Assets**:
  - `public/flowerbed/audio/soundtrack/arabesque.mp3`: Synthesized Claude Debussy *Arabesque No. 1* (1888–1891) — **Public Domain** (**Class A**).
  - `scripts/glove-rerig/ref/left.glb`, `right.glb`: `@webxr-input-profiles/assets` 1.0.20 — **MIT License**, `Copyright (c) 2019 Amazon` ([LICENSE.md](file:///c:/Users/rehan/Projects/garden/reference_sources/ProjectFlowerbed/scripts/glove-rerig/ref/LICENSE.md)) (**Class B**).
- **Third-Party Libraries** (`package.json`):
  - `@iwsdk/core`, `iwer`, `meshoptimizer`, `three` (`super-three@0.185.0`), `@pmndrs/uikit`, `@pmndrs/uikit-horizon` (MIT)
  - `@pmndrs/uikit-lucide` (ISC License)
  - `@pmndrs/msdfonts` Inter typeface (SIL Open Font License 1.1)
- **Classification**:
  - `src/*`, `public/ui/*`: **Class B** (MIT)
  - `public/flowerbed/*` models/SFX/textures: **Class B** (CC BY 4.0)
  - `arabesque.mp3`: **Class A** (Public Domain)

### 2. Fleur 3D
- **GitHub URL**: `https://github.com/RajKandane/fleur-3d.git`
- **Commit SHA**: `8809adebc326b6f049397f4840f38cf7940dfc61`
- **Software Licence**: **MIT License** ([LICENSE](file:///c:/Users/rehan/Projects/garden/reference_sources/fleur-3d/LICENSE))
  - **Copyright Notice**: `Copyright (c) 2026 RAJ`
  - **Permissions**: Reuse, modification, and redistribution permitted subject to retaining the copyright and MIT permission notice.
- **Third-Party Libraries & Assets**:
  - Runtime importmap loads `three@0.170.0` (MIT) from `cdn.jsdelivr.net`.
  - `logo.svg`, `script.js`, `style.css`, `index.html`: Original procedural code/markup under MIT. Zero external textures, models, or audio.
- **Classification**: **Class B** (Reusable with MIT copyright and licence notice).

### 3. Night Bloom 3D
- **GitHub URL**: `https://github.com/nidheeshgtech/night-bloom-3d.git`
- **Commit SHA**: `14bccde74dee302147a51617204afbdd421164b9`
- **Software Licence (`src/`)**: **NO `LICENSE` FILE PRESENT**.
  - `package.json` sets `"private": true` and specifies **no `"license"` field**.
  - `LICENSES.md` documents third-party assets and npm dependencies (`React`, `Three.js`, `qrcode`), but grants **no open-source licence for the repository's own `src/` implementation**.
  - Therefore, `src/` must be treated as **all rights reserved / unclear reuse rights** (**Class D / C**). Study its architecture and R3F patterns, and write 100% original code for our project.
- **External Assets (`public/assets/`)**: **CC0 1.0 Universal (Public Domain Dedication)** per [LICENSES.md](file:///c:/Users/rehan/Projects/garden/reference_sources/night-bloom-3d/LICENSES.md):
  - `public/assets/hdri/autumn_field_puresky_2k.hdr` (Poly Haven — Sergej Majboroda / Jarod Guest, CC0 1.0)
  - 12 PBR texture sets under `public/assets/textures/` (`aerial_beach_01`, `farm_soil`, `grass_ground`, `herringbone_pavement`, `marble_01`, `mossy_rock`, `rough_linen`, `thatch_roof_angled`, `white_sandstone_bricks`, `white_stucco`, `wood_floor`, `wood_floor_deck`) — Poly Haven, CC0 1.0. (Verify directly on Poly Haven before shipping).
  - `public/showcase/*.jpg`: Project screenshots (no separate licence; do not redistribute).
- **Third-Party Libraries** (`package.json`):
  - `react` 19.3.1, `react-dom` 19.3.1, `three` 0.186.1, `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9, `@react-three/postprocessing` 3.2.0, `postprocessing` 6.39.5, `zustand` 5.0.15, `qrcode` 1.5.4 (MIT)
  - `gsap` 3.15.0 (GreenSock Standard License — verify current Webflow/GSAP terms before commercial use)
- **Classification**:
  - `public/assets/hdri/*` & `public/assets/textures/*` (Poly Haven CC0): **Class A**
  - `src/*`, `public/showcase/*`: **Class D** (Research reference only; do not copy code).

### 4. A Garden For Her
- **GitHub URL**: `https://github.com/Hxni786/A-3d-Garden.git`
- **Commit SHA**: `976a99a4f38c60ec4d488128c017e3d0ea9fc6fd`
- **Software Licence**: **Unverified / Missing**.
  - `README.md` displays a purple `License-MIT` shield linking to `(LICENSE)` and credits `Designed by Cipher Stack • 2026`.
  - **No `LICENSE` file exists** in the repository, and neither `index.html` nor `index (3).html` contains a copyright/licence header.
- **Third-Party Libraries**:
  - Three.js `r128` via cdnjs/jsDelivr (MIT)
  - GSAP `3.12.2` via cdnjs (**Standard GreenSock "No Charge" License** — note: GSAP 3.12.2 predates the 2025 Webflow open-access update and carries commercial restrictions for multi-user paid products under the old GreenSock licence).
  - Google Fonts (`Pinyon Script`, `Cormorant Garamond`, `Inter` — SIL OFL 1.1).
- **Classification**: **Class D** (Missing `LICENSE` file creates legal ambiguity despite the README badge; treat as research reference only and do not copy source code directly).

### 5. Enchanted Night Garden
- **GitHub URL**: `https://github.com/matt869/enchanted-night-garden.git`
- **Commit SHA**: `2373d6d5f55458d3b1fd1692b47974011429c2e5`
- **Software Licence**: **None**. No `LICENSE` file and no licence statement in `README.md` or `public/garden.js`.
- **Assets & Libraries**:
  - `public/vendor/three.min.js`: Three.js `r128`, `SPDX-License-Identifier: MIT`, `Copyright 2010-2021 Three.js Authors` (**Class B** if used via npm/MIT).
  - `public/audio/night-garden.m4a` & `night-garden.mp3`: Origin, composer, and licence are completely undocumented in `public/audio/README.md`.
- **Classification**: **Class D** (Code and audio have no granted licence; do not copy code or audio files. Study graphics/optimization algorithms conceptually only).

### 6. Three.js Day/Night Garden
- **GitHub URL**: `https://github.com/JasonD21/threejs-day-night-garden.git`
- **Commit SHA**: `4d47cdc2fbbed3b5715ddf0f205c370eb5059aaa`
- **Software Licence**: **None** (UNISA COS3712 coursework by Jason Davids).
- **Assets & Libraries**:
  - Three.js `r110` via cdnjs (MIT), Google Fonts `Roboto Mono` (Apache 2.0).
  - `barn_texture.jpg` (29.7 MB), `barn_texture2.jpg` (994 KB), inline base64 textures in `scripts/assignment.js` and `scripts/texture.data.js` — **unverified provenance / no licence**.
- **Classification**: **Class D** (Do not incorporate code or textures).

### 7. Digital Garden Showcase
- **GitHub URL**: `https://github.com/Aliciawque/digital-garden-showcase.git`
- **Commit SHA**: `719adbc69a0535653599a49661ec6ac200e787df`
- **Software & Asset Licence**: **Explicitly Closed for Runtime/Assets** ([RIGHTS.md](file:///c:/Users/rehan/Projects/garden/reference_sources/digital-garden-showcase/RIGHTS.md)).
  - "The garden runtime and original plant assets are not distributed here. No open-source license for them is granted by this repository."
  - Certain published benchmark datasets linked externally (`digitalgarden.si/benchmarks/...`) are noted in `README.md` as CC BY 4.0, and some study code notes credit Codex/CC BY 4.0, while the Digital Garden artwork/images remain proprietary.
- **Classification**: **Class C** (Research reference only; read field notes for architectural lessons and benchmark methodology only; never attempt to scrape or copy private production assets).
