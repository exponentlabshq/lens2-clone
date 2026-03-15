# Lens2 Clone

A 1:1 clone of [r3f.maximeheckel.com/lens2](https://r3f.maximeheckel.com/lens2) — a real-time **lens distortion post-processing demo** built with React Three Fiber. The effect simulates a magnifying glass that follows the cursor, complete with chromatic aberration, refractive zoom, edge glow, and an optional pixelate mode.

![React](https://img.shields.io/badge/React-18-blue?logo=react)
![Three.js](https://img.shields.io/badge/Three.js-r167-black?logo=three.js)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)

---

## Table of Contents

- [Quick Start](#quick-start)
- [Prerequisites](#prerequisites)
- [Setup](#setup)
- [Running the Dev Server](#running-the-dev-server)
- [Building for Production](#building-for-production)
- [Project Breakdown](#project-breakdown)
  - [Architecture Overview](#architecture-overview)
  - [Key Files](#key-files)
  - [How the Lens Shader Works](#how-the-lens-shader-works)
  - [Interactive Controls](#interactive-controls)
- [Reusability in Other Projects](#reusability-in-other-projects)

---

## Quick Start

```bash
npm install
npm run download-assets   # downloads the landscape video into public/
npm run dev               # opens on http://localhost:3000
```

---

## Prerequisites

| Tool    | Version  |
|---------|----------|
| Node.js | ≥ 18     |
| npm     | ≥ 9      |

---

## Setup

1. **Clone the repository**

   ```bash
   git clone <repo-url>
   cd lens2-clone
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Download assets**

   The project requires a landscape video (`public/assets/landscape.mp4`) that is used as the background texture. A helper script fetches it (and any other referenced assets) from the original site:

   ```bash
   npm run download-assets
   ```

   > The script scrapes asset URLs from the original page, downloads each file into `public/`, and prints a summary. Only `landscape.mp4` is strictly required at runtime; other assets are archived for analysis.

---

## Running the Dev Server

```bash
npm run dev
```

This starts Vite on **http://localhost:3000**. The page hot-reloads on file changes.

---

## Building for Production

```bash
npm run build
npm run preview   # serves the production bundle locally
```

The optimised output is written to the `dist/` directory.

---

## Project Breakdown

### Architecture Overview

```
lens2-clone/
├── index.html                # Entry point – minimal shell with full-bleed canvas
├── vite.config.js            # Vite config (React plugin, dev port 3000)
├── package.json
├── public/
│   └── assets/
│       └── landscape.mp4     # Background video (downloaded via script)
├── scripts/
│   └── download-assets.js    # Node script to scrape & download original assets
└── src/
    ├── main.jsx              # React root mount
    ├── App.jsx               # Top-level component – full-viewport Scene
    ├── components/
    │   └── Scene.jsx         # R3F Canvas, camera, video plane, post-processing
    └── shaders/
        └── LensEffect.js     # Custom postprocessing Effect + GLSL fragment shader
```

The app is a single **React Three Fiber** scene. A `<Canvas>` renders a textured plane (the video) and a full-screen post-processing pass that applies the lens effect.

### Key Files

| File | Responsibility |
|------|----------------|
| **`src/shaders/LensEffect.js`** | Defines the `LensEffect` class (extends `postprocessing.Effect`) and the raw GLSL fragment shader. This is the heart of the project — it contains all the math for the lens distortion. |
| **`src/components/Scene.jsx`** | Orchestrates the 3D scene: sets up the camera, loads the video texture via `@react-three/drei`'s `useVideoTexture`, wires up Leva controls, and tracks the mouse with exponential damping from `maath`. |
| **`scripts/download-assets.js`** | A standalone Node.js utility that fetches the original page HTML, regex-extracts every referenced asset URL, and downloads them into `public/`. |

### How the Lens Shader Works

The fragment shader runs as a full-screen post-processing pass. For every pixel it:

1. **Computes a signed-distance field (SDF)** from the cursor position to determine whether the pixel is inside the lens circle.
2. **Applies a refraction offset** — pixels inside the lens are UV-shifted based on their distance from the lens centre, creating a magnification / distortion effect.
3. **Splits RGB channels** with slightly different offsets to produce **chromatic aberration** (dispersion).
4. **Adds an edge glow** near the circle boundary using an inverse-distance falloff, tinted by a configurable colour.
5. **Multi-samples** the refraction (5 taps: centre + 4 cardinal neighbours) and averages the results for smoother gradients and anti-aliased edges.
6. **Optionally pixelates** by snapping UVs to a grid when in `Pixelate` mode.

### Interactive Controls

The demo ships with a [Leva](https://github.com/pmndrs/leva) control panel (top-right corner) exposing:

| Control | Default | Description |
|---------|---------|-------------|
| `enabled` | `true` | Toggle the entire effect on/off |
| `mode` | `Refract` | Switch between **Refract** and **Pixelate** modes |
| `lensRadius` | `0.12` | Radius of the lens circle (normalised) |
| `refraction` | `0.75` | Strength of the refractive distortion |
| `dispersion` | `0.5` | Amount of chromatic aberration |
| `edgeTint` | `0.1` | Brightness of the lens edge glow |
| `zoom` | `1.5` | Zoom factor inside the lens |
| `pixelSize` | `8` | Pixel grid size (only in Pixelate mode) |

---

## Reusability in Other Projects

The lens effect is designed as a **self-contained, framework-agnostic post-processing effect** that can be dropped into any React Three Fiber project. Here's what makes it portable:

### 1. Drop-in Post-Processing Effect

`LensEffect.js` exports a standard `postprocessing` `Effect` subclass. To use it in another R3F project:

```jsx
import { EffectComposer, wrapEffect } from "@react-three/postprocessing";
import { LensEffect } from "./shaders/LensEffect";

const LensPass = wrapEffect(LensEffect);

// Inside your Canvas:
<EffectComposer>
  <LensPass lensRadius={0.15} refraction={1} dispersion={0.5} />
</EffectComposer>
```

No changes to the shader are required — it works on _any_ scene, not just the video plane.

### 2. Works with Any Scene Content

The shader operates on `inputBuffer` (the rendered frame), so it will distort whatever is behind the lens — 3D models, UI overlays, particle systems, etc.

### 3. Reusable Patterns

Beyond the shader itself, the project demonstrates several patterns that translate directly to other R3F work:

- **Custom post-processing effects** — extending `Effect`, writing GLSL, and integrating with `@react-three/postprocessing`
- **Damped mouse tracking** — using `maath/easing`'s `damp` for smooth, frame-rate-independent cursor following
- **Runtime uniform updates** — modifying shader uniforms in `useFrame` without re-creating the material
- **Video textures** — using `useVideoTexture` from `@react-three/drei` for video-as-material workflows
- **Leva debug UI** — adding real-time tweakable parameters during development

### 4. Asset Pipeline Script

The `download-assets.js` script is a handy reference for anyone needing to **scrape and archive remote web assets** for offline development — it handles redirects, preserves directory structure, and provides a clean summary output.

---

## License

This project is a learning/reference clone of [Maxime Heckel's R3F demos](https://r3f.maximeheckel.com). Please refer to the original author's licensing terms before using in production.
