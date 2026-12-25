import * as THREE from 'three';
import type { CropDefinition } from '../systems/types';
import { createFlatToonMaterial } from '../world/toonMaterials';

// Shared low-poly friendly geometries to minimize memory & draw calls
const seedGeo = new THREE.SphereGeometry(0.048, 6, 5);
const sproutStemGeo = new THREE.CylinderGeometry(0.016, 0.022, 0.16, 5);
const leafGeo = new THREE.SphereGeometry(0.075, 6, 5);
const bulbGeo = new THREE.SphereGeometry(0.14, 10, 8);
const coneGeo = new THREE.ConeGeometry(0.11, 0.28, 7);
const cylinderGeo = new THREE.CylinderGeometry(0.035, 0.055, 0.42, 6);
const petalGeo = new THREE.SphereGeometry(0.07, 6, 5);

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
  stem.castShadow = true;
  parent.add(stem);

  const l1 = new THREE.Mesh(leafGeo, foliageMat);
  l1.position.set(-0.065 * scale, 0.16 * scale, 0);
  l1.scale.set(1.2 * scale, 0.42 * scale, 0.75 * scale);
  l1.rotation.z = 0.45;
  parent.add(l1);

  const l2 = new THREE.Mesh(leafGeo, foliageMat);
  l2.position.set(0.065 * scale, 0.16 * scale, 0);
  l2.scale.set(1.2 * scale, 0.42 * scale, 0.75 * scale);
  l2.rotation.z = -0.45;
  parent.add(l2);
}

function buildFruitBody(crop: CropDefinition, stage: number): THREE.Group {
  const g = new THREE.Group();
  const isSpecial = Boolean(crop.isHybrid || crop.isHeirloom);
  const rim = isSpecial ? 0.38 : 0.24;
  const primary = getMat(
    crop.primaryColor,
    isSpecial ? crop.secondaryColor : undefined,
    isSpecial ? 0.35 : 0,
    rim,
    isSpecial ? crop.accentColor : '#fff0c4'
  );
  const secondary = getMat(
    crop.secondaryColor,
    crop.isHeirloom ? crop.accentColor : undefined,
    crop.isHeirloom ? 0.28 : 0,
    isSpecial ? 0.34 : 0.2,
    isSpecial ? crop.accentColor : '#fff0c4'
  );
  const foliage = getMat(crop.foliageColor, undefined, 0, 0.18, '#e8ffbe');
  const accent = getMat(
    crop.accentColor,
    isSpecial ? crop.accentColor : undefined,
    isSpecial ? 0.42 : 0,
    isSpecial ? 0.42 : 0.24,
    '#fff8d6'
  );

  const ripe = stage >= 4;
  const s = stage === 3 ? 0.72 : 1.0;

  switch (crop.archetype) {
    case 'turnip':
    case 'starlight': {
      const bulb = new THREE.Mesh(bulbGeo, primary);
      bulb.position.y = 0.1 * s;
      bulb.scale.set(1.05 * s, 0.9 * s, 1.05 * s);
      bulb.castShadow = true;
      g.add(bulb);

      const cap = new THREE.Mesh(bulbGeo, secondary);
      cap.position.y = 0.155 * s;
      cap.scale.set(0.85 * s, 0.55 * s, 0.85 * s);
      g.add(cap);

      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2 + 0.4;
        const leaf = new THREE.Mesh(leafGeo, foliage);
        leaf.position.set(Math.cos(ang) * 0.08 * s, 0.28 * s, Math.sin(ang) * 0.08 * s);
        leaf.scale.set(0.95 * s, 1.8 * s, 0.4 * s);
        leaf.rotation.set(Math.sin(ang) * 0.45, ang, -Math.cos(ang) * 0.45);
        leaf.castShadow = true;
        g.add(leaf);
      }
      if (crop.archetype === 'starlight' && ripe) {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), accent);
        gem.position.y = 0.48;
        g.add(gem);
      }
      break;
    }

    case 'radish': {
      const bulb = new THREE.Mesh(bulbGeo, primary);
      bulb.position.y = 0.08 * s;
      bulb.scale.set(0.85 * s, 0.95 * s, 0.85 * s);
      bulb.castShadow = true;
      g.add(bulb);

      for (let i = 0; i < 3; i++) {
        const ang = (i / 3) * Math.PI * 2;
        const leaf = new THREE.Mesh(leafGeo, foliage);
        leaf.position.set(Math.cos(ang) * 0.07 * s, 0.24 * s, Math.sin(ang) * 0.07 * s);
        leaf.scale.set(0.75 * s, 1.6 * s, 0.35 * s);
        leaf.rotation.set(Math.sin(ang) * 0.5, 0, -Math.cos(ang) * 0.5);
        g.add(leaf);
      }
      break;
    }

    case 'carrot': {
      const root = new THREE.Mesh(coneGeo, primary);
      root.position.y = 0.06 * s;
      root.rotation.x = Math.PI;
      root.scale.set(0.95 * s, 0.72 * s, 0.95 * s);
      root.castShadow = true;
      g.add(root);

      const collar = new THREE.Mesh(bulbGeo, primary);
      collar.position.y = 0.1 * s;
      collar.scale.set(0.68 * s, 0.35 * s, 0.68 * s);
      g.add(collar);

      for (let i = 0; i < 5; i++) {
        const ang = (i / 5) * Math.PI * 2;
        const frond = new THREE.Mesh(coneGeo, foliage);
        frond.position.set(Math.cos(ang) * 0.05 * s, 0.27 * s, Math.sin(ang) * 0.05 * s);
        frond.scale.set(0.35 * s, 0.95 * s, 0.35 * s);
        frond.rotation.z = -Math.cos(ang) * 0.45;
        frond.rotation.x = Math.sin(ang) * 0.45;
        g.add(frond);
      }
      break;
    }

    case 'lettuce': {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const ruffle = new THREE.Mesh(bulbGeo, i % 2 === 0 ? primary : secondary);
        ruffle.position.set(Math.cos(ang) * 0.09 * s, 0.1 * s, Math.sin(ang) * 0.09 * s);
        ruffle.scale.set(0.8 * s, 0.68 * s, 0.55 * s);
        ruffle.rotation.y = ang;
        ruffle.castShadow = true;
        g.add(ruffle);
      }
      const core = new THREE.Mesh(bulbGeo, secondary);
      core.position.y = 0.14 * s;
      core.scale.set(0.75 * s, 0.72 * s, 0.75 * s);
      g.add(core);
      break;
    }

    case 'strawberry':
    case 'blueberry':
    case 'moonberry':
    case 'tomato': {
      // Lush berry/vine bush
      const bushPositions: Array<[number, number, number, number]> = [
        [0, 0.17, 0, 1.35],
        [-0.09, 0.14, 0.07, 0.9],
        [0.09, 0.15, -0.06, 0.95],
      ];
      for (const [x, y, z, r] of bushPositions) {
        const bush = new THREE.Mesh(bulbGeo, foliage);
        bush.position.set(x * s, y * s, z * s);
        bush.scale.set(r * s, r * 0.85 * s, r * s);
        bush.castShadow = true;
        g.add(bush);
      }
      const berryCount = ripe ? 5 : 3;
      for (let i = 0; i < berryCount; i++) {
        const ang = (i / berryCount) * Math.PI * 2 + 0.3;
        const b = new THREE.Mesh(bulbGeo, ripe ? (i % 3 === 0 ? secondary : primary) : accent);
        b.position.set(Math.cos(ang) * 0.15 * s, (0.14 + (i % 2) * 0.09) * s, Math.sin(ang) * 0.15 * s);
        const bs = crop.archetype === 'tomato' ? 0.56 : 0.42;
        b.scale.setScalar(bs * (ripe ? 1.05 : 0.7));
        g.add(b);
      }
      break;
    }

    case 'corn': {
      const stalk = new THREE.Mesh(cylinderGeo, foliage);
      stalk.position.y = 0.34 * s;
      stalk.scale.set(0.7, 1.55 * s, 0.7);
      stalk.castShadow = true;
      g.add(stalk);

      for (let i = 0; i < 4; i++) {
        const ang = (i / 4) * Math.PI * 2;
        const leaf = new THREE.Mesh(leafGeo, foliage);
        leaf.position.set(Math.cos(ang) * 0.1 * s, (0.2 + i * 0.08) * s, Math.sin(ang) * 0.1 * s);
        leaf.scale.set(1.65 * s, 0.32 * s, 0.5 * s);
        leaf.rotation.y = ang;
        leaf.rotation.z = -0.35;
        g.add(leaf);
      }

      if (ripe) {
        for (const side of [-1, 1]) {
          const cob = new THREE.Mesh(bulbGeo, primary);
          cob.position.set(side * 0.08, 0.38, 0.04 * side);
          cob.scale.set(0.45, 1.15, 0.45);
          cob.rotation.z = side * -0.4;
          cob.castShadow = true;
          g.add(cob);
        }
      }
      break;
    }

    case 'pumpkin':
    case 'ambersquash':
    case 'melon': {
      const lobes = crop.archetype === 'melon' ? 1 : 4;
      if (lobes === 1) {
        const m = new THREE.Mesh(bulbGeo, primary);
        m.position.y = 0.15 * s;
        m.scale.set(1.28 * s, 1.05 * s, 1.28 * s);
        m.castShadow = true;
        g.add(m);
      } else {
        for (let i = 0; i < lobes; i++) {
          const ang = (i / lobes) * Math.PI * 2;
          const lobe = new THREE.Mesh(bulbGeo, i % 2 === 0 ? primary : secondary);
          lobe.position.set(Math.cos(ang) * 0.065 * s, 0.13 * s, Math.sin(ang) * 0.065 * s);
          lobe.scale.set(1.05 * s, 0.85 * s, 0.9 * s);
          lobe.castShadow = true;
          g.add(lobe);
        }
      }
      const stem = new THREE.Mesh(sproutStemGeo, getMat(crop.accentColor));
      stem.position.y = 0.28 * s;
      stem.rotation.z = 0.22;
      stem.scale.set(1.5, 0.7 * s, 1.5);
      g.add(stem);

      const leaf = new THREE.Mesh(leafGeo, foliage);
      leaf.position.set(-0.14 * s, 0.08 * s, 0.14 * s);
      leaf.scale.set(1.3 * s, 0.35 * s, 1.1 * s);
      g.add(leaf);
      break;
    }

    case 'sunflower':
    case 'sunblossom': {
      const stem = new THREE.Mesh(cylinderGeo, foliage);
      stem.position.y = 0.32 * s;
      stem.scale.set(0.65, 1.45 * s, 0.65);
      stem.castShadow = true;
      g.add(stem);

      const head = new THREE.Group();
      head.position.set(0, 0.62 * s, 0);
      head.rotation.x = 0.45;
      const disk = new THREE.Mesh(bulbGeo, secondary);
      disk.scale.set(0.75 * s, 0.75 * s, 0.35 * s);
      head.add(disk);

      const petals = ripe ? 10 : 7;
      for (let i = 0; i < petals; i++) {
        const ang = (i / petals) * Math.PI * 2;
        const p = new THREE.Mesh(petalGeo, i % 2 === 0 ? primary : accent);
        p.position.set(Math.cos(ang) * 0.14 * s, Math.sin(ang) * 0.14 * s, 0);
        p.scale.set(1.1 * s, 0.62 * s, 0.35 * s);
        p.rotation.z = ang;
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

        const spike = new THREE.Mesh(coneGeo, i % 2 === 0 ? primary : secondary);
        spike.position.set(Math.cos(ang) * (r + 0.04), 0.38 * s, Math.sin(ang) * (r + 0.04));
        spike.scale.set(0.55 * s, 0.88 * s, 0.55 * s);
        g.add(spike);
      }
      break;
    }

    case 'apple':
    case 'peach': {
      // Dwarf potted orchard tree
      const trunk = new THREE.Mesh(cylinderGeo, getMat('#8c5d3a', undefined, 0, 0.16));
      trunk.position.y = 0.26 * s;
      trunk.scale.set(1.1, 1.15 * s, 1.1);
      trunk.castShadow = true;
      g.add(trunk);

      const canopy = new THREE.Mesh(bulbGeo, foliage);
      canopy.position.y = 0.56 * s;
      canopy.scale.set(1.9 * s, 1.65 * s, 1.9 * s);
      canopy.castShadow = true;
      g.add(canopy);

      const canopy2 = new THREE.Mesh(bulbGeo, crop.archetype === 'peach' ? accent : foliage);
      canopy2.position.set(0.11 * s, 0.64 * s, 0.06 * s);
      canopy2.scale.set(1.15 * s, 1.0 * s, 1.15 * s);
      g.add(canopy2);

      if (ripe) {
        const fruitPos: Array<[number, number, number]> = [
          [-0.18, 0.52, 0.14],
          [0.16, 0.48, 0.16],
          [0.02, 0.66, -0.18],
          [-0.12, 0.6, -0.12],
        ];
        for (const [fx, fy, fz] of fruitPos) {
          const fr = new THREE.Mesh(bulbGeo, primary);
          fr.position.set(fx, fy, fz);
          fr.scale.setScalar(0.45);
          g.add(fr);
        }
      }
      break;
    }

    case 'trufflerose': {
      const bush = new THREE.Mesh(bulbGeo, foliage);
      bush.position.y = 0.18 * s;
      bush.scale.set(1.3 * s, 1.1 * s, 1.3 * s);
      bush.castShadow = true;
      g.add(bush);

      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const p = new THREE.Mesh(petalGeo, i % 2 === 0 ? primary : secondary);
        p.position.set(Math.cos(ang) * 0.12 * s, 0.36 * s, Math.sin(ang) * 0.12 * s);
        p.scale.set(1.1 * s, 0.9 * s, 0.7 * s);
        p.rotation.y = ang;
        g.add(p);
      }
      const center = new THREE.Mesh(new THREE.OctahedronGeometry(0.08 * s, 1), accent);
      center.position.y = 0.4 * s;
      g.add(center);
      break;
    }
  }

  return g;
}

/**
 * Generates a cel-shaded 3D cluster for a raised bed at growth stage 0..4:
 * 0 = freshly planted seeds
 * 1 = tender sprouts
 * 2 = growing leafy stems
 * 3 = budding/immature crop
 * 4 = ripe harvestable crop
 */
export function buildCropCluster(crop: CropDefinition, stage: number): THREE.Group {
  const cluster = new THREE.Group();
  cluster.name = `crop_${crop.id}_s${stage}`;

  const foliageMat = getMat(crop.foliageColor, undefined, 0, 0.18, '#e8ffbe');
  const seedMat = getMat('#e3c694', undefined, 0, 0.16);

  // Orchard trees occupy center-ish gracefully (2 trees per bed)
  const positions: Array<[number, number]> =
    crop.archetype === 'apple' || crop.archetype === 'peach'
      ? [
          [-0.28, -0.1],
          [0.3, 0.16],
        ]
      : SLOTS;

  for (const [x, z] of positions) {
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
