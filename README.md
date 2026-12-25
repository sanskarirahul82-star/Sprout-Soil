# Sprout & Soil

A cozy, **landscape (horizontal) third-person open-world 3D farming RPG and DDLC-style visual novel** built with **Vite + TypeScript + Three.js + Capacitor (Android)** and self-hosted **Over-The-Air (OTA) updates** powered by `@capgo/capacitor-updater`.

---

## Features

- **Painterly Cel-Shaded Ghibli-Inspired 3D World (`src/world/`)**
  - Cohesive `MeshToonMaterial` rendering with a shared 3-tone gradient map, warm golden-hour rim lighting, and hand-painted procedural `<canvas>` textures (brushstroke meadow grass, cobblestone village paths, dirt trails, weathered timber planks, mossy stone, terracotta tiled roofs, dry/wet soil, bark, plaster).
  - ACES Filmic tone mapping, texel-snapped PCF soft shadows tracking Rowan, atmospheric golden-hour `FogExp2`, sky dome (`185m` radius), swaying stylized trees, instanced wildflowers & grass, wooden signposts, dusk-glowing lanterns, rain showers, golden pollen motes, night fireflies, and animated butterflies.
  - Playable 3D character **Rowan** (woven straw hat, denim overalls, rolled explorer backpack, glowing belt lantern at dusk, animated walking/bobbing legs & arms, interact swing) with a smooth spring-damped third-person follow camera and gentle collision bounds.

- **4 Connected Open-World Valley Zones (`src/world/worldLayout.ts`)**
  1. **Rowan's Homestead:** Farmhouse with curling chimney smoke, windmill, wishing well, compost bin, beehives, mailbox, and 16 raised 3D garden beds with unlockable Glass Greenhouse.
  2. **Oakhaven Market Square:** Walk east to **Sora's Seed & Produce Stall** to buy seeds, sell harvested crops, and fulfill daily contracts.
  3. **Barnaby's Timber Workshop:** Walk west to commission raised garden beds, copper sprinklers, beehives, the greenhouse, compost, and watering can upgrades.
  4. **The Ancient Heart-Tree & Pond:** Walk north across the wooden footbridge to the mystical clearing where **Mei** researches the valley's fading magic (and **Kiki** forages along the mossy trail).

- **Controls**
  - **Mobile Landscape (`sensorLandscape` + safe-area insets):** Bottom-left virtual thumbstick to walk/jog, bottom-right context-sensitive **Interact** button (lights up near garden beds, villagers, shops, signposts, mailbox, and the Heart-Tree shrine), plus quick seed & compost chips when tending beds. Drag on the sky/world to orbit the camera.
  - **Desktop:** `WASD` / Arrow keys to move, `Shift` to sprint, `E` / `Space` to Interact (or advance dialogue), `1–9` to pick dialogue choices or owned seeds, `Q` / `Tab` to cycle seeds, `C` to toggle compost mode, `Esc` to close sheets or open Settings, and mouse drag / wheel to orbit & zoom. Clicking nearby targets also works as a friendly fallback.

- **Deep, Endless Gardening Progression (`src/crops/`, `src/systems/`)**
  - Clear weeds → Till soil → Plant → Water → Compost → Harvest with pooled 3D particle bursts, surface-aware footsteps (`grass`, `stone`, `wood`), zone-entry chimes & banners, and Capacitor haptic feedback.
  - **19 distinct crops** across vegetables, berries, flowers, dwarf orchard trees, **rare cross-pollinated hybrids** (`Moonberry`, `Sunblossom`, `Amber Squash`, `Starlight Turnip`), and prestige heirlooms (`Golden Rose`).
  - **New Season (Prestige)** loop for Year 2, Year 3, … awarding permanent **Golden Heirloom Seeds**, mythic crops, and cosmetic homestead upgrades.

- **DDLC-Style Visual Novel & Neighbors (`src/story/`, `src/ui/`)**
  - Side-by-side landscape visual novel overlay with layered SVG portraits (`happy`, `blush`, `surprised`, `thoughtful`, `proud`), typewriter text with voice blips, branching choices, and wooden signpost cards.
  - Hearts 1–10 with real gameplay perks, 4-chapter story arcs for **Mei**, **Barnaby**, **Sora**, and **Kiki**, seasonal festivals, daily letters, and Heart-Tree lore.

- **Preserved Persistence, Audio & Self-Hosted OTA Updates**
  - Automatic `localStorage` save/load (including Rowan's position & yaw), JSON export/import backup, and procedural Web Audio BGM/rain/SFX.
  - Configured with `autoUpdate: false` in `capacitor.config.ts`, checking `https://sanskarirahul82-star.github.io/Sprout-Soil/ota/version.json` on boot and via **Settings → Check for Updates**, with `CapacitorUpdater.notifyAppReady()` rollback protection.

---

## Development

```bash
npm install
npm run dev
```

Typecheck and build:

```bash
npm run build
```

Sync to Android:

```bash
npx cap sync android
```

---

## CI/CD Workflows (GitHub Actions)

1. **Build Debug APK (`.github/workflows/build-apk.yml`)**
   - Triggers manually (`workflow_dispatch`) or when native `android/`, `package.json`, or `capacitor.config.ts` change.
   - Uploads `SproutAndSoil-debug.apk` as a downloadable artifact.

2. **Self-Hosted OTA Update (`.github/workflows/ota-update.yml`)**
   - Triggers on every push to `main` touching `src/`, `public/`, `index.html`, `vite.config.ts`, or `package.json`.
   - Packages `dist/` into `ota/dist.zip`, creates `ota/version.json`, and deploys to GitHub Pages (enable **Settings → Pages → Source: GitHub Actions** once in the repo).