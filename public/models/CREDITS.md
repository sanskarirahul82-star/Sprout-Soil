# Character Models — Drop-In `.glb` Pipeline Guide

All legacy stubby/blocky Kenney Mini Character `.glb` assets have been removed. By default, Sprout & Soil renders built-in, properly proportioned stylized 3D humanoids (~5.5 heads tall, natural slender torsos, tapered multi-segment limbs, sculpted hair, and warm painted canvas facial textures).

## Dropping In Custom `.glb` Models

Drop any rigged `.glb` humanoid into `public/models/` using one of these filenames:

| File | Character |
| --- | --- |
| `rowan.glb` | Rowan (Player) |
| `mei.glb` | Mei (Botanist) |
| `sora.glb` | Sora (Merchant) |
| `barnaby.glb` | Barnaby (Carpenter) |
| `kiki.glb` | Kiki (Forager) |

## Automatic Normalization & Blending

`CharacterModelLoader` automatically:
1. Detects whether a real binary `.glb` exists at the URL (skipping HTML SPA fallbacks cleanly without console errors).
2. Normalizes the model height to **`1.7` world units** (`targetHeight = 1.7` by default).
3. Grounds the feet flush at **`y = 0`** and centers X/Z.
4. Preserves embedded PBR textures while converting materials to a warm cel-shaded `MeshToonMaterial` with the shared gradient map and subtle rim highlight.
5. Smoothly cross-fades **`Idle`**, **`Walk`**, **`Run`**, **`Jump`**, and optional **`Interact`** animation clips via `THREE.AnimationMixer`.

If a `.glb` is not present (or fails to load), the built-in stylized humanoid rig is used seamlessly.
