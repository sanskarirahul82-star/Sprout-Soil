import * as THREE from 'three';
import type { CropDefinition } from '../systems/types';
import { createFlatToonMaterial } from '../world/toonMaterials';

// Shared smooth organic geometries (reused across every bed/crop to save mobile GPU memory)
const seedGeo = new THREE.SphereGeometry(0.044, 6, 5);
const sproutStemGeo = new THREE.CapsuleGeometry(0.015, 0.12, 3, 6);
const leafGeo = new THREE.SphereGeometry(0.078, 7, 5);
const bulbGeo = new THREE.SphereGeometry(0.14, 11, 9);
const petalGeo = new THREE.CapsuleGeometry(0.036, 0.085, 3, 6);
const cylinderGeo = new THREE.CylinderGeometry(0.032, 0.052, 0.42, 7);
const coneGeo = new THREE.ConeGeometry(0.095, 0.28, 7);
const gemGeo = new THREE.OctahedronGeometry(0.062, 0);

// Smooth LatheGeometry profiles for crisp, appetizing silhouettes
const turnipGeo = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.032, 0.015),
    new THREE.Vector2(0.115, 0.075),
    new THREE.Vector2(0.148, 0.145),
    new THREE.Vector2(0.118, 0.215),
    new THREE.Vector2(0.045, 0.24),
    new THREE.Vector2(0, 0.245),
  ],
  12
);

const carrotGeo = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.042, 0.04),
    new THREE.Vector2(0.082, 0.12),
    new THREE.Vector2(0.095, 0.18),
    new THREE.Vector2(0.07, 0.215),
    new THREE.Vector2(0, 0.22),
  ],
  10
);

const appleGeo = new THREE.LatheGeometry(
  [
    new THREE.Vector2(0, 0.012),
    new THREE.Vector2(0.055, 0),
    new THREE.Vector2(0.088, 0.042),
    new THREE.Vector2(0.092, 0.098),
    new THREE.Vector2(0.058, 0.138),
    new THREE.Vector2(0.015, 0.126),
    new THREE.Vector2(0, 0.12),
  ],
  10
);

const pumpkinLobeGeo = new THREE.SphereGeometry(0.115, 10, 8);
const melonGeo = new THREE.SphereGeometry(0.165, 12, 10);

const SLOTS: Array<[number, number]> = [
  [-0.36, -0.34],
  [0.36, -0.34],
  [-0.36, 0.34],
  [0.36, 0.34],
];

const matCache = new Map<string, THREE.MeshToonMaterial>();
function getMat(
  hex: string,
  emissiveHex?: string,
  emissiveIntensity = 0,
  rimStrength = 0.22,
  rimColor?: string
): THREE.MeshToonMaterial {
  const key = `${hex}_${emissiveHex ?? ''}_${emissiveIntensity}_${rimStrength}_${rimColor ?? ''}`;
  let m = matCache.get(key);
  if (!m) {
    m = createFlatToonMaterial(hex, {
      emissive: emissiveHex,
      emissiveIntensity: emissiveHex ? emissiveIntensity : 0,
      rimStrength,
      rimColor,
    });
    matCache.set(key, m);
  }
  return m;
}

function addSprout(parent: THREE.Group, foliageMat: THREE.MeshToonMaterial, scale = 1): void {
  const stem = new THREE.Mesh(sproutStemGeo, foliageMat);
  stem.position.y = 0.08 * scale;
  stem.scale.setScalar(scale);
  parent.add(stem);

  const l1 = new THREE.Mesh(leafGeo, foliageMat);
  l1.position.set(-0.072 * scale, 0.16 * scale, 0);
  l1.scale.set(1.25 * scale, 0.38 * scale, 0.72 * scale);
  l1.rotation.z = 0.42;
  const l2 = new THREE.Mesh(leafGeo, foliageMat);
  l2.position.set(0.072 * scale, 0.16 * scale, 0);
  l2.scale.set(1.25 * scale, 0.38 * scale, 0.72 * scale);
  l2.rotation.z = -0.42;
  parent.add(l1, l2);
}

function buildFruitBody(crop: CropDefinition, stage: number): THREE.Group {
  const g = new THREE.Group();
  const isSpecial = Boolean(crop.isHybrid || crop.isHeirloom);
  const rim = isSpecial ? 0.36 : 0.22;
  const primary = getMat(
    crop.primaryColor,
    isSpecial ? crop.secondaryColor : undefined,
    isSpecial ? 0.34 : 0,
    rim,
    isSpecial ? crop.accentColor : '#fff0c4'
  );
  const secondary = getMat(
    crop.secondaryColor,
    crop.isHeirloom ? crop.accentColor : undefined,
    crop.isHeirloom ? 0.28 : 0,
    isSpecial ? 0.32 : 0.18,
    isSpecial ? crop.accentColor : '#fff0c4'
  );
  const foliage = getMat(crop.foliageColor, undefined, 0, 0.18, '#e8ffbe');
  const accent = getMat(
    crop.accentColor,
    isSpecial ? crop.accentColor : undefined,
    isSpecial ? 0.4 : 0,
    isSpecial ? 0.4 : 0.22,
    '#fff8d6'
  );

  const ripe = stage >= 4;
  const s = stage === 3 ? 0.72 : 1.0;

  // Keep small crop meshes shadow-free for buttery 60 FPS on mobile GPUs
  switch (crop.archetype) {
    case 'turnip':
    case 'starlight': {
      const bulb = new THREE.Mesh(turnipGeo, primary);
      bulb.position.y = -0.02 * s;
      bulb.scale.setScalar(s);
      g.add(bulb);

      const cap = new THREE.Mesh(bulbGeo, secondary);
      cap.position.y = 0.145 * s;
      cap.scale.set(0.82 * s, 0.48 * s, 0.82 * s);
      g.add(cap);

      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.4;
        const leaf = new THREE.Mesh(leafGeo, foliage);
        leaf.position.set(Math.cos(ang) * 0.08 * s, 0.29 * s, Math.sin(ang) * 0.08 * s);
        leaf.scale.set(0.95 * s, 1.85 * s, 0.36 * s);
        leaf.rotation.set(Math.sin(ang) * 0.48, ang, -Math.cos(ang) * 0.48);
        g.add(leaf);
      }
      if (crop.archetype === 'starlight' && ripe) {
        const gem = new THREE.Mesh(gemGeo, accent);
        gem.position.y = 0.48;
        g.add(gem);
      }
      break;
    }

    case 'radish': {
      const bulb = new THREE.Mesh(turnipGeo, primary);
      bulb.position.y = -0.02 * s;
      bulb.scale.set(0.82 * s, 0.92 * s, 0.82 * s);
      g.add(bulb);

      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.2;
        const leaf = new THREE.Mesh(leafGeo, foliage);
        leaf.position.set(Math.cos(ang) * 0.068 * s, 0.25 * s, Math.sin(ang) * 0.068 * s);
        leaf.scale.set(0.75 * s, 1.65 * s, 0.32 * s);
        leaf.rotation.set(Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5);
        g.add(leaf);
      }
      break;
    }

    case 'carrot': {
      const root = new THREE.Mesh(carrotGeo, primary);
      root.position.y = -0.06 * s;
      root.scale.setScalar(s);
      g.add(root);

      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const frond = new THREE.Mesh(coneGeo, foliage);
        frond.position.set(Math.cos(ang) * 0.05 * s, 0.28 * s, Math.sin(ang) * 0.05 * s);
        frond.scale.set(0.32 * s, 0.95 * s, 0.32 * s);
        frond.rotation.z = -Math.cos(ang) * 0.48;
        frond.rotation.x = Math.sin(ang) * 0.48;
        g.add(frond);
      }
      break;
    }

    case 'lettuce': {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const ruffle = new THREE.Mesh(bulbGeo, i % 2 === 0 ? primary : secondary);
        ruffle.position.set(Math.cos(ang) * 0.1 * s, 0.1 * s, Math.sin(ang) * 0.1 * s);
        ruffle.scale.set(0.86 * s, 0.62 * s, 0.54 * s);
        ruffle.rotation.y = ang;
        g.add(ruffle);
      }
      const core = new THREE.Mesh(bulbGeo, secondary);
      core.position.y = 0.14 * s;
      core.scale.set(0.76 * s, 0.72 * s, 0.76 * s);
      g.add(core);
      break;
    }

    case 'strawberry':
    case 'blueberry':
    case 'moonberry':
    case 'tomato': {
      const bushPositions: Array<[number, number, number, number]> = [
        [0, 0.17, 0, 1.38],
        [-0.09, 0.14, 0.07, 0.92],
        [0.09, 0.15, -0.06, 0.96],
      ];
      for (const [x, y, z, r] of bushPositions) {
        const bush = new THREE.Mesh(bulbGeo, foliage);
        bush.position.set(x * s, y * s, z * s);
        bush.scale.set(r * s, r * 0.84 * s, r * s);
        g.add(bush);
      }
      const berryCount = ripe ? 5 : 3;
      for (let i = 0; i < berryCount; i++) {
        const ang = (i / berryCount) * Math.PI * 2 + 0.3;
        const b = new THREE.Mesh(
          crop.archetype === 'strawberry' ? coneGeo : bulbGeo,
          ripe ? (i % 3 === 0 ? secondary : primary) : accent
        );
        b.position.set(Math.cos(ang) * 0.155 * s, (0.14 + (i % 2) * 0.09) * s, Math.sin(ang) * 0.155 * s);
        if (crop.archetype === 'strawberry') {
          b.rotation.x = Math.PI;
          b.scale.setScalar(0.5 * (ripe ? 1.05 : 0.72));
        } else {
          const bs = crop.archetype === 'tomato' ? 0.56 : 0.42;
          b.scale.setScalar(bs * (ripe ? 1.05 : 0.72));
        }
        g.add(b);
      }
      break;
    }

    case 'corn': {
      const stalk = new THREE.Mesh(cylinderGeo, foliage);
      stalk.position.y = 0.34 * s;
      stalk.scale.set(0.7, 1.58 * s, 0.7);
      g.add(stalk);

      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const leaf = new THREE.Mesh(leafGeo, foliage);
        leaf.position.set(Math.cos(ang) * 0.11 * s, (0.2 + i * 0.085) * s, Math.sin(ang) * 0.11 * s);
        leaf.scale.set(1.7 * s, 0.3 * s, 0.48 * s);
        leaf.rotation.y = ang;
        leaf.rotation.z = -0.36;
        g.add(leaf);
      }

      if (ripe) {
        for (const side of [-1, 1]) {
          const cob = new THREE.Mesh(sproutStemGeo, primary);
          cob.position.set(side * 0.085, 0.39, 0.04 * side);
          cob.scale.set(2.4, 1.25, 2.4);
          cob.rotation.z = side * -0.42;
          g.add(cob);
        }
      }
      break;
    }

    case 'pumpkin':
    case 'ambersquash':
    case 'melon': {
      if (crop.archetype === 'melon') {
        const m = new THREE.Mesh(melonGeo, primary);
        m.position.y = 0.155 * s;
        m.scale.set(1.05 * s, 0.92 * s, 1.05 * s);
        g.add(m);
      } else {
        // Plump 6-ribbed heirloom squash/pumpkin
        for (let i = 0; i < 6; i++) {
          const ang = (i / 6) * Math.PI * 2;
          const lobe = new THREE.Mesh(pumpkinLobeGeo, i % 2 === 0 ? primary : secondary);
          lobe.position.set(Math.cos(ang) * 0.068 * s, 0.13 * s, Math.sin(ang) * 0.068 * s);
          lobe.scale.set(1.02 * s, 0.92 * s, 0.86 * s);
          g.add(lobe);
        }
      }
      const stem = new THREE.Mesh(sproutStemGeo, getMat(crop.accentColor));
      stem.position.y = 0.275 * s;
      stem.rotation.z = 0.24;
      stem.scale.set(1.45, 0.65 * s, 1.45);
      g.add(stem);

      const leaf = new THREE.Mesh(leafGeo, foliage);
      leaf.position.set(-0.15 * s, 0.07 * s, 0.14 * s);
      leaf.scale.set(1.35 * s, 0.32 * s, 1.15 * s);
      g.add(leaf);
      break;
    }

    case 'sunflower':
    case 'sunblossom': {
      const stem = new THREE.Mesh(cylinderGeo, foliage);
      stem.position.y = 0.32 * s;
      stem.scale.set(0.65, 1.48 * s, 0.65);
      g.add(stem);

      const head = new THREE.Group();
      head.position.set(0, 0.63 * s, 0);
      head.rotation.x = 0.44;
      const disk = new THREE.Mesh(bulbGeo, secondary);
      disk.scale.set(0.76 * s, 0.76 * s, 0.36 * s);
      head.add(disk);

      const petals = ripe ? 10 : 7;
      for (let i = 0; i < petals; i++) {
        const ang = (i / petals) * Math.PI * 2;
        const p = new THREE.Mesh(petalGeo, i % 2 === 0 ? primary : accent);
        p.position.set(Math.cos(ang) * 0.135 * s, Math.sin(ang) * 0.135 * s, 0);
        p.rotation.z = ang - Math.PI / 2;
        p.scale.set(1.0 * s, 0.9 * s, 0.38 * s);
        head.add(p);
      }
      g.add(head);
      break;
    }

    case 'lavender': {
      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.25;
        const r = 0.08 * s;
        const stem = new THREE.Mesh(sproutStemGeo, foliage);
        stem.position.set(Math.cos(ang) * r, 0.16 * s, Math.sin(ang) * r);
        stem.scale.set(0.8, 2.0 * s, 0.8);
        stem.rotation.z = -Math.cos(ang) * 0.22;
        stem.rotation.x = Math.sin(ang) * 0.22;
        g.add(stem);

        const spike = new THREE.Mesh(petalGeo, i % 2 === 0 ? primary : secondary);
        spike.position.set(Math.cos(ang) * (r + 0.045), 0.39 * s, Math.sin(ang) * (r + 0.045));
        spike.scale.set(1.15 * s, 1.35 * s, 1.15 * s);
        g.add(spike);
      }
      break;
    }

    case 'apple':
    case 'peach': {
      const trunk = new THREE.Mesh(cylinderGeo, getMat('#8c5d3a', undefined, 0, 0.16));
      trunk.position.y = 0.26 * s;
      trunk.scale.set(1.12, 1.18 * s, 1.12);
      g.add(trunk);

      const canopy = new THREE.Mesh(bulbGeo, foliage);
      canopy.position.y = 0.56 * s;
      canopy.scale.set(1.95 * s, 1.65 * s, 1.95 * s);
      canopy.castShadow = false;
      g.add(canopy);

      const canopy2 = new THREE.Mesh(bulbGeo, crop.archetype === 'peach' ? accent : foliage);
      canopy2.position.set(0.11 * s, 0.65 * s, 0.06 * s);
      canopy2.scale.set(1.18 * s, 1.02 * s, 1.18 * s);
      g.add(canopy2);

      if (ripe) {
        const fruitPos: Array<[number, number, number]> = [
          [-0.18, 0.48, 0.15],
          [0.16, 0.44, 0.16],
          [0.02, 0.62, -0.18],
          [-0.12, 0.56, -0.13],
        ];
        for (const [fx, fy, fz] of fruitPos) {
          const fr = new THREE.Mesh(appleGeo, primary);
          fr.position.set(fx, fy, fz);
          fr.scale.setScalar(0.68);
          g.add(fr);
        }
      }
      break;
    }

    case 'trufflerose': {
      const bush = new THREE.Mesh(bulbGeo, foliage);
      bush.position.y = 0.18 * s;
      bush.scale.set(1.32 * s, 1.1 * s, 1.32 * s);
      g.add(bush);

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(petalGeo, i % 2 === 0 ? primary : secondary);
        p.position.set(Math.cos(ang) * 0.11 * s, 0.36 * s, Math.sin(ang) * 0.11 * s);
        p.rotation.y = ang;
        p.rotation.x = 0.45;
        p.scale.set(1.3 * s, 1.15 * s, 0.72 * s);
        g.add(p);
      }
      const center = new THREE.Mesh(gemGeo, accent);
      center.position.y = 0.4;
      center.scale.setScalar(1.2 * s);
      g.add(center);
      break;
    }
  }

  return g;
}

/**
 * Generates a cel-shaded 3D cluster for a raised bed at growth stage 0..4.
 */
export function buildCropCluster(crop: CropDefinition, stage: number): THREE.Group {
  const cluster = new THREE.Group();
  cluster.name = `crop_${crop.id}_s${stage}`;

  const foliageMat = getMat(crop.foliageColor, undefined, 0, 0.18, '#e8ffbe');
  const seedMat = getMat('#e3c694', undefined, 0, 0.16);

  const positions: Array<[number, number]> =
    crop.archetype === 'apple' || crop.archetype === 'peach'
      ? [
          [-0.28, -0.1],
          [0.3, 0.16],
        ]
      : SLOTS;

  for (let idx = 0; idx < positions.length; idx++) {
    const [x, z] = positions[idx];
    const slot = new THREE.Group();
    slot.position.set(x, 0, z);
    slot.rotation.y = (x * 7 + z * 11) % (Math.PI * 2);

    if (stage <= 0) {
      for (let i = 0; i < 3; i++) {
        const s = new THREE.Mesh(seedGeo, seedMat);
        s.position.set((i - 1) * 0.08, 0.025, (i % 2) * 0.05 - 0.025);
        s.scale.set(1.1, 0.65, 0.85);
        slot.add(s);
      }
    } else if (stage === 1) {
      addSprout(slot, foliageMat, 0.95);
    } else if (stage === 2) {
      addSprout(slot, foliageMat, 1.45);
      const extraLeaf = new THREE.Mesh(leafGeo, foliageMat);
      extraLeaf.position.set(0, 0.21, 0.06);
      extraLeaf.scale.set(1.1, 0.5, 0.9);
      slot.add(extraLeaf);
    } else {
      slot.add(buildFruitBody(crop, stage));
    }

    cluster.add(slot);
  }

  return cluster;
}
