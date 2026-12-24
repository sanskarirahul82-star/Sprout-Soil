# Sprout & Soil

A cozy, mobile-first **3D gardening simulation and DDLC-style visual novel** built with **Vite + TypeScript + Three.js + Capacitor (Android)** and self-hosted **Over-The-Air (OTA) updates** powered by `@capgo/capacitor-updater`.

---

## Features

- **Living 3D Cottagecore World (`src/world/`)**
  - WebGLRenderer with ACES Filmic tone mapping, soft PCF shadows, capped DPR (`<= 2`), and subtle `UnrealBloomPass` post-processing.
  - Stylized farmhouse with glowing dusk windows and curling chimney smoke, rotating wooden windmill, crystal pond with lily pads & lotuses, market stall, wishing well, garden lanterns, swaying pine & fruit trees, and instanced wind-swaying grass blades.
  - Dynamic **Morning → Golden Hour → Sunset → Starry Night** lighting cycle, drifting clouds, rain showers (auto-waters outdoor beds + wet soil sheen), daytime golden pollen motes, night fireflies, and animated butterflies.
  - Touch-friendly orbit, pan, pinch-to-zoom camera clamped to homestead bounds, plus raycast tapping directly on garden beds, villagers, and the market stall.

- **Deep, Endless Gardening Progression (`src/crops/`, `src/systems/`)**
  - Begin with **1 overgrown weed-choked raised bed**, a rusty watering can, and Cream Turnip seeds.
  - Clear weeds → Till soil → Plant → Water → Compost → Harvest with pooled 3D particle bursts and Capacitor haptic feedback.
  - Expand up to **16 raised garden beds**, unlock the **Glass Greenhouse** (protects back row from winter frost + growth boost), **Copper Sprinklers** (auto-waters self + adjacent beds), **Beehives** (orbiting bees boost growth & hybrid discovery), and **Watering Can Tiers 1–4**.
  - **19 distinct crops** across vegetables, berries, flowers, dwarf orchard trees, **rare cross-pollinated hybrids** (`Moonberry`, `Sunblossom`, `Amber Squash`, `Starlight Turnip`), and prestige heirlooms (`Golden Rose`).
  - Dynamic daily village market with trend indicators (`▲`, `▼`, `SURGE`) and Neighbor Bulk Contracts.
  - **New Season (Prestige)** loop for Year 2, Year 3, … awarding permanent **Golden Heirloom Seeds**, unlocking mythic crops, and cosmetic homestead upgrades.

- **DDLC-Style Visual Novel & Neighbors (`src/story/`, `src/ui/`)**
  - Translucent cream dialogue box, floating color-coded nameplate with heart badge, smooth typewriter reveal with pitch-tuned voice blips, tap-to-fast-forward / advance, blinking continue arrow, and branching choices.
  - Layered expressive SVG character portraits (`happy`, `blush`, `surprised`, `thoughtful`, `proud`) for **Mei (Botanist)**, **Barnaby (Carpenter)**, **Sora (Merchant)**, and **Kiki (Forager)**.
  - Hearts 1–10 with real gameplay perks, 4-chapter story arcs per villager, seasonal festivals, endless procedural daily letters, and dynamic visits.

- **Self-Hosted OTA Updates (Free via GitHub Pages)**
  - Configured with `autoUpdate: false` in `capacitor.config.ts`.
  - Checks `https://sanskarirahul82-star.github.io/Sprout-Soil/ota/version.json` on launch and via **Settings → Check for Updates**.
  - Calls `CapacitorUpdater.notifyAppReady()` on boot for automatic rollback protection.

---

## Development

```bash
npm install
npm run dev
```

Build and typecheck:

```bash
npm run build
```

Sync to Android:

```bash
npm run cap:sync
```

---

## CI/CD Workflows (GitHub Actions)

1. **Build Debug APK (`.github/workflows/build-apk.yml`)**
   - Triggers manually (`workflow_dispatch`) or when native `android/`, `package.json`, or `capacitor.config.ts` change.
   - Uploads `SproutAndSoil-debug.apk` as a downloadable artifact.

2. **Self-Hosted OTA Update (`.github/workflows/ota-update.yml`)**
   - Triggers on every push to `main` touching `src/`, `public/`, `index.html`, `vite.config.ts`, or `package.json`.
   - Packages `dist/` into `ota/dist.zip`, creates `ota/version.json`, and deploys to GitHub Pages (enable **Settings → Pages → Source: GitHub Actions** once in the repo).