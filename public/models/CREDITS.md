# Character Models — Attribution & Drop-In Guide

The `.glb` files in this directory are **Kenney Mini Characters** (CC0 1.0 Universal Public Domain Dedication), sourced from [kenney.nl](https://kenney.nl) via the public CC0 mirror in `adityaagarw/Pantheon`.

- License: **CC0 1.0 Universal** (no attribution required; credit to *Kenney, www.kenney.nl* appreciated).
- Shared texture: `Textures/colormap.png` (referenced relative to each `.glb`).

## Model Mapping

| File | Character | Source Asset |
| --- | --- | --- |
| `rowan.glb` | Rowan (Player) | `character-male-a.glb` |
| `mei.glb` | Mei (Botanist) | `character-female-a.glb` |
| `barnaby.glb` | Barnaby (Carpenter) | `character-male-f.glb` |
| `sora.glb` | Sora (Merchant) | `character-female-f.glb` |
| `kiki.glb` | Kiki (Forager) | `character-female-c.glb` |
| `townsfolk_1.glb` | Pip | `character-male-b.glb` |
| `townsfolk_2.glb` | Mabel | `character-female-b.glb` |
| `townsfolk_3.glb` | Toby | `character-male-d.glb` |
| `townsfolk_4.glb` | Wren | `character-female-e.glb` |
| `townsfolk_5.glb` | Bram | `character-male-e.glb` |
| `townsfolk_6.glb` | Lina | `character-female-d.glb` |

## Replacing With Custom `.glb` Models

Drop any rigged `.glb` humanoid (ideally containing `Idle`/`idle` and `Walk`/`walk` animation clips, optional `interact`/`sprint`) into `public/models/` with one of the filenames above. `CharacterModelLoader` automatically normalizes height, grounds the feet at `y = 0`, aligns forward facing (`+Z`), converts PBR materials to cohesive cel-shaded `MeshToonMaterial` with the shared gradient map, and falls back to the articulated low-poly humanoid rig if a model fails to load.
