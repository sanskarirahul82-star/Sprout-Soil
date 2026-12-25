import * as THREE from 'three';
import { FRUIT_TREES } from '../systems/phase2Data';
import type { ArtisanMachineId, FruitTreeSpecies, GameState } from '../systems/types';
import { createFlatToonMaterial, createToonMaterial, getBlobShadowMaterial, getProceduralTexture } from './toonMaterials';
import {
  ARTISAN_STATIONS,
  BEEHIVE_POSITIONS,
  EAST_DEED_SIGN_POS,
  FARMHOUSE_POS,
  FLOWER_ARCH_POS,
  FORAGE_NODES,
  GARDEN_ORIGIN,
  GRID_OFFSET,
  GRID_SPACING,
  ORCHARD_POSITIONS,
  PLAYER_SPAWN,
  SCARECROW_POS,
  WEST_DEED_SIGN_POS,
  WINDMILL_POS,
  getTerrainHeight,
} from './worldLayout';

function makeBadgeSprite(label: string, bg: string, border: string, textColor = '#3f2814'): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(10, 10, 108, 44, 18);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = textColor;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 64, 33);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    toneMapped: false,
    depthTest: true,
  });
  const spr = new THREE.Sprite(mat);
  spr.scale.set(0.95, 0.48, 1);
  return spr;
}

interface MachineVisual {
  id: ArtisanMachineId;
  root: THREE.Group;
  lockedGroup: THREE.Group;
  builtGroup: THREE.Group;
  spinner: THREE.Object3D;
  readyBadge: THREE.Sprite;
  busy: boolean;
  ready: boolean;
}

interface OrchardVisual {
  id: number;
  root: THREE.Group;
  emptyRing: THREE.Group;
  treeGroup: THREE.Group;
  canopyMat: THREE.MeshToonMaterial;
  fruitMeshes: THREE.Mesh[];
  fruitMat: THREE.MeshToonMaterial;
  readyBadge: THREE.Sprite;
  currentSpecies: FruitTreeSpecies | null;
}

interface PetVisual {
  group: THREE.Group;
  tail: THREE.Mesh;
  legs: THREE.Mesh[];
  pos: THREE.Vector3;
  yaw: number;
  walkPhase: number;
}

/**
 * Modular Phase 2 3D World Layer — strictly ZERO PointLights & InstancedMesh for stepping stones
 * for locked 60 FPS on Android WebView.
 */
export class Phase2WorldSystem {
  public readonly group = new THREE.Group();

  private readonly weatheredGreenhouse = new THREE.Group();
  private readonly machines: Record<ArtisanMachineId, MachineVisual>;
  private readonly orchardVisuals: OrchardVisual[] = [];
  private readonly forageGroups: THREE.Group[] = [];
  private readonly scarecrowGroup = new THREE.Group();
  private readonly crowGroup = new THREE.Group();
  private readonly crowWingL: THREE.Mesh;
  private readonly crowWingR: THREE.Mesh;
  private crowTimer = 0;
  private crowTarget = new THREE.Vector3(0, 6, 0);
  private crowActive = false;
  private crowScared = false;

  private readonly eastDeedSign = new THREE.Group();
  private readonly westDeedSign = new THREE.Group();
  private readonly stonePathsInst: THREE.InstancedMesh;
  private readonly flowerArchGroup = new THREE.Group();
  private readonly pennantGroup = new THREE.Group();
  private readonly beehiveBadges: THREE.Sprite[] = [];

  private readonly dogVisual: PetVisual;
  private readonly catVisual: PetVisual;
  private activePet: 'none' | 'dog' | 'cat' = 'none';
  private petHeartBadge: THREE.Sprite;
  private petHeartTimer = 0;

  private readonly texturesToDispose: THREE.Texture[] = [];

  constructor() {
    this.group.name = 'phase2_homestead_world';

    const timberMat = createToonMaterial({
      color: '#9e6b43',
      map: getProceduralTexture('timber', 1.2, 1.0),
    });
    const darkWoodMat = createToonMaterial({
      color: '#6b4429',
      map: getProceduralTexture('timber', 1.0, 1.0),
    });
    const stoneMat = createToonMaterial({
      color: '#b8b3a5',
      map: getProceduralTexture('mossStone', 1.0, 1.0),
    });
    const copperMat = createFlatToonMaterial('#d97d4c', { rimStrength: 0.3 });
    const brassMat = createFlatToonMaterial('#f2c455', { rimStrength: 0.35 });

    // 1. Weathered Repairable Greenhouse Frame (shown until greenhouseUnlocked)
    this.buildWeatheredGreenhouse(darkWoodMat);
    this.group.add(this.weatheredGreenhouse);

    // 2. 4 Artisan Machine Stations (#22, #28)
    this.machines = {
      jam_maker: this.buildMachineVisual('jam_maker', timberMat, darkWoodMat, copperMat, brassMat),
      tea_dryer: this.buildMachineVisual('tea_dryer', timberMat, darkWoodMat, copperMat, brassMat),
      flour_mill: this.buildMachineVisual('flour_mill', timberMat, darkWoodMat, stoneMat, brassMat),
      seed_maker: this.buildMachineVisual('seed_maker', timberMat, darkWoodMat, brassMat, copperMat),
    };
    for (const s of ARTISAN_STATIONS) {
      const mv = this.machines[s.id];
      mv.root.position.set(s.x, getTerrainHeight(s.x, s.z), s.z);
      mv.root.rotation.y = s.yaw;
      this.group.add(mv.root);
    }

    // 3. 3 Plantable Fruit Tree Orchard Spots (#19)
    for (let i = 0; i < ORCHARD_POSITIONS.length; i++) {
      const ov = this.buildOrchardSpot(i, darkWoodMat);
      const p = ORCHARD_POSITIONS[i];
      ov.root.position.set(p.x, getTerrainHeight(p.x, p.z), p.z);
      this.orchardVisuals.push(ov);
      this.group.add(ov.root);
    }

    // 4. 8 Wild Forage Nodes (#29)
    for (const node of FORAGE_NODES) {
      const fg = this.buildForageNode(node.kind);
      fg.position.set(node.x, getTerrainHeight(node.x, node.z), node.z);
      this.forageGroups.push(fg);
      this.group.add(fg);
    }

    // 5. Scarecrow (#27) & Mischievous Crow
    this.buildScarecrow(darkWoodMat);
    this.scarecrowGroup.position.set(
      SCARECROW_POS.x,
      getTerrainHeight(SCARECROW_POS.x, SCARECROW_POS.z),
      SCARECROW_POS.z
    );
    this.scarecrowGroup.visible = false;
    this.group.add(this.scarecrowGroup);

    const crow = this.buildCrow();
    this.crowWingL = crow.wingL;
    this.crowWingR = crow.wingR;
    this.crowGroup.visible = false;
    this.group.add(this.crowGroup);

    // 6. Expansion Deed Signboards (#34)
    this.buildDeedSign(this.eastDeedSign, 'East Plot', darkWoodMat);
    this.eastDeedSign.position.set(
      EAST_DEED_SIGN_POS.x,
      getTerrainHeight(EAST_DEED_SIGN_POS.x, EAST_DEED_SIGN_POS.z),
      EAST_DEED_SIGN_POS.z
    );
    this.buildDeedSign(this.westDeedSign, 'West Plot', darkWoodMat);
    this.westDeedSign.position.set(
      WEST_DEED_SIGN_POS.x,
      getTerrainHeight(WEST_DEED_SIGN_POS.x, WEST_DEED_SIGN_POS.z),
      WEST_DEED_SIGN_POS.z
    );
    this.group.add(this.eastDeedSign, this.westDeedSign);

    // 7. Homestead Decor (#32): Instanced Stepping Stones, Flower Arch, Pennant Garland
    this.stonePathsInst = this.buildInstancedSteppingStones(stoneMat);
    this.stonePathsInst.visible = false;
    this.group.add(this.stonePathsInst);

    this.buildFlowerArch(timberMat);
    this.flowerArchGroup.position.set(
      FLOWER_ARCH_POS.x,
      getTerrainHeight(FLOWER_ARCH_POS.x, FLOWER_ARCH_POS.z),
      FLOWER_ARCH_POS.z
    );
    this.flowerArchGroup.visible = false;
    this.group.add(this.flowerArchGroup);

    this.buildPennantGarland();
    this.pennantGroup.visible = false;
    this.group.add(this.pennantGroup);

    // 8. Beehive Ready Honey Badges (#21)
    for (let i = 0; i < BEEHIVE_POSITIONS.length; i++) {
      const p = BEEHIVE_POSITIONS[i];
      const badge = makeBadgeSprite('HONEY', '#fff4cc', '#d48d1e', '#6e4209');
      this.texturesToDispose.push((badge.material as THREE.SpriteMaterial).map!);
      badge.position.set(p.x, getTerrainHeight(p.x, p.z) + 1.55, p.z);
      badge.visible = false;
      this.beehiveBadges.push(badge);
      this.group.add(badge);
    }

    // 9. Pet Companions (#33): Dog (Pip) & Cat (Mochi)
    this.dogVisual = this.buildDog();
    this.catVisual = this.buildCat();
    this.dogVisual.group.visible = false;
    this.catVisual.group.visible = false;
    this.group.add(this.dogVisual.group, this.catVisual.group);

    this.petHeartBadge = makeBadgeSprite('♥', '#ffe8ee', '#d95772', '#a82a45');
    this.texturesToDispose.push((this.petHeartBadge.material as THREE.SpriteMaterial).map!);
    this.petHeartBadge.scale.set(0.55, 0.34, 1);
    this.petHeartBadge.visible = false;
    this.group.add(this.petHeartBadge);
  }

  private buildWeatheredGreenhouse(darkWood: THREE.Material): void {
    const gg = this.weatheredGreenhouse;
    gg.position.set(GARDEN_ORIGIN.x, 0, GRID_OFFSET);
    const w = GRID_SPACING * 4 + 0.25;
    const d = GRID_SPACING + 0.2;
    const postGeo = new THREE.BoxGeometry(0.11, 1.35, 0.11);
    for (const px of [-w / 2, w / 2]) {
      for (const pz of [-d / 2, d / 2]) {
        const post = new THREE.Mesh(postGeo, darkWood);
        post.position.set(px, 0.68, pz);
        post.rotation.z = px < 0 ? 0.08 : -0.07;
        gg.add(post);
      }
    }
    const badge = makeBadgeSprite('REPAIR', '#f7ecd4', '#8c5e35');
    this.texturesToDispose.push((badge.material as THREE.SpriteMaterial).map!);
    badge.position.set(0, 2.05, 0);
    badge.scale.set(1.05, 0.5, 1);
    gg.add(badge);
  }

  private buildMachineVisual(
    id: ArtisanMachineId,
    timberMat: THREE.Material,
    darkWood: THREE.Material,
    accentA: THREE.Material,
    accentB: THREE.Material
  ): MachineVisual {
    const root = new THREE.Group();
    root.name = `artisan_${id}`;

    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), getBlobShadowMaterial());
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    root.add(shadow);

    // Locked stake crafting plinth (crafted silhouette instead of flat box)
    const lockedGroup = new THREE.Group();
    const inkMat = new THREE.MeshBasicMaterial({ color: '#4d301d' });
    const trimMat = createFlatToonMaterial('#e5b780');
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.06, 1.02), timberMat);
    deck.position.y = 0.032;
    const deckTrim = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.04, 1.08), darkWood);
    deckTrim.position.y = 0.02;
    lockedGroup.add(deckTrim, deck);
    const lStakeGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.36, 6);
    for (const sx of [-0.52, 0.52]) {
      for (const sz of [-0.46, 0.46]) {
        const st = new THREE.Mesh(lStakeGeo, darkWood);
        st.position.set(sx, 0.18, sz);
        lockedGroup.add(st);
      }
    }
    const labelMap: Record<ArtisanMachineId, string> = {
      jam_maker: 'JAM',
      tea_dryer: 'TEA',
      flour_mill: 'MILL',
      seed_maker: 'SEED',
    };
    const lockBadge = makeBadgeSprite(`+${labelMap[id]}`, '#fff6e3', '#9e6b3d', '#4d301d');
    this.texturesToDispose.push((lockBadge.material as THREE.SpriteMaterial).map!);
    lockBadge.position.y = 0.72;
    lockBadge.scale.set(0.84, 0.42, 1);
    lockedGroup.add(lockBadge);
    root.add(lockedGroup);

    // Built machine crafted workbench (4 corner legs, slatted apron, ink seam, overhanging top)
    const builtGroup = new THREE.Group();
    const legGeo = new THREE.BoxGeometry(0.14, 0.62, 0.14);
    for (const sx of [-0.5, 0.5]) {
      for (const sz of [-0.43, 0.43]) {
        const leg = new THREE.Mesh(legGeo, darkWood);
        leg.position.set(sx, 0.31, sz);
        builtGroup.add(leg);
      }
    }
    const apronLo = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.2, 0.84), darkWood);
    apronLo.position.y = 0.22;
    const apronSeam = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.02, 0.86), inkMat);
    apronSeam.position.y = 0.33;
    const apronHi = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.22, 0.84), timberMat);
    apronHi.position.y = 0.45;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.09, 1.12), trimMat);
    counter.position.y = 0.635;
    const counterRim = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.024, 1.14), inkMat);
    counterRim.position.y = 0.585;
    builtGroup.add(apronLo, apronSeam, apronHi, counterRim, counter);

    const spinner = new THREE.Group();
    spinner.position.y = 0.7;

    if (id === 'jam_maker') {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 0.56, 10), accentA);
      pot.position.y = 0.24;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 6, 12), accentB);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 0.52;
      const spoon = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.06), darkWood);
      spoon.position.set(0.08, 0.58, 0);
      spoon.rotation.z = -0.35;
      spinner.add(spoon);
      builtGroup.add(pot, rim, spinner);
    } else if (id === 'tea_dryer') {
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.9, 0.09), darkWood);
      postL.position.set(-0.44, 1.05, 0);
      const postR = postL.clone();
      postR.position.x = 0.44;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.08, 0.08), darkWood);
      bar.position.y = 1.46;
      const leafMat = createFlatToonMaterial('#73a86b');
      for (const lx of [-0.24, 0, 0.24]) {
        const bundle = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), leafMat);
        bundle.position.set(lx, 0.54, 0);
        bundle.rotation.x = Math.PI;
        spinner.add(bundle);
      }
      spinner.position.y = 0.85;
      builtGroup.add(postL, postR, bar, spinner);
    } else if (id === 'flour_mill') {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.24, 12), accentA);
      wheel.position.y = 0.14;
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.09), darkWood);
      handle.position.set(0.28, 0.32, 0);
      spinner.add(wheel, handle);
      builtGroup.add(spinner);
    } else {
      // Seed Maker
      const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.22, 0.52, 8), accentA);
      hopper.position.y = 0.28;
      const crank = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.07, 0.07), accentB);
      crank.position.y = 0.56;
      spinner.add(crank);
      builtGroup.add(hopper, spinner);
    }

    builtGroup.visible = false;
    root.add(builtGroup);

    const readyBadge = makeBadgeSprite('READY!', '#fff3b8', '#d48b1c', '#633804');
    this.texturesToDispose.push((readyBadge.material as THREE.SpriteMaterial).map!);
    readyBadge.position.set(0, 1.85, 0);
    readyBadge.visible = false;
    root.add(readyBadge);

    return { id, root, lockedGroup, builtGroup, spinner, readyBadge, busy: false, ready: false };
  }

  private buildOrchardSpot(id: number, darkWood: THREE.Material): OrchardVisual {
    const root = new THREE.Group();
    root.name = `orchard_spot_${id}`;

    const soil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.86, 0.96, 0.1, 12),
      createToonMaterial({ color: '#8f6948', map: getProceduralTexture('soilDry', 1, 1) })
    );
    soil.position.y = 0.05;
    root.add(soil);

    const emptyRing = new THREE.Group();
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 6), darkWood);
    stake.position.y = 0.36;
    const sign = makeBadgeSprite('TREE', '#eff7e1', '#5a8f45', '#2a4d1f');
    this.texturesToDispose.push((sign.material as THREE.SpriteMaterial).map!);
    sign.position.y = 1.02;
    sign.scale.set(0.75, 0.38, 1);
    emptyRing.add(stake, sign);
    root.add(emptyRing);

    const treeGroup = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.9, 8), darkWood);
    trunk.position.y = 0.95;
    treeGroup.add(trunk);

    const canopyMat = createFlatToonMaterial('#539445', { rimStrength: 0.2 });
    const puffGeo = new THREE.DodecahedronGeometry(0.95, 1);
    const puffOffsets: [number, number, number, number][] = [
      [0, 2.35, 0, 1.15],
      [-0.65, 2.05, 0.35, 0.78],
      [0.65, 2.1, -0.25, 0.8],
      [0.15, 2.85, 0.25, 0.72],
    ];
    for (const [x, y, z, s] of puffOffsets) {
      const m = new THREE.Mesh(puffGeo, canopyMat);
      m.position.set(x, y, z);
      m.scale.setScalar(s);
      treeGroup.add(m);
    }

    const fruitMat = createFlatToonMaterial('#d94545', { rimStrength: 0.35 });
    const fruitGeo = new THREE.SphereGeometry(0.16, 8, 6);
    const fruitCoords: [number, number, number][] = [
      [-0.55, 2.1, 0.85],
      [0.62, 2.0, 0.72],
      [0.05, 2.75, 0.88],
      [-0.65, 2.25, -0.58],
      [0.52, 2.35, -0.68],
    ];
    const fruitMeshes: THREE.Mesh[] = fruitCoords.map(([fx, fy, fz]) => {
      const fm = new THREE.Mesh(fruitGeo, fruitMat);
      fm.position.set(fx, fy, fz);
      fm.visible = false;
      treeGroup.add(fm);
      return fm;
    });

    treeGroup.visible = false;
    root.add(treeGroup);

    const readyBadge = makeBadgeSprite('FRUIT!', '#fff0f0', '#cf444e', '#751c24');
    this.texturesToDispose.push((readyBadge.material as THREE.SpriteMaterial).map!);
    readyBadge.position.set(0, 3.85, 0);
    readyBadge.visible = false;
    root.add(readyBadge);

    return {
      id,
      root,
      emptyRing,
      treeGroup,
      canopyMat,
      fruitMeshes,
      fruitMat,
      readyBadge,
      currentSpecies: null,
    };
  }

  private buildForageNode(kind: 'berry' | 'mushroom' | 'herb'): THREE.Group {
    const g = new THREE.Group();
    if (kind === 'berry') {
      const bushMat = createFlatToonMaterial('#477d42');
      const berryMat = createFlatToonMaterial('#5c3973', { rimStrength: 0.35 });
      const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 1), bushMat);
      b1.position.y = 0.36;
      b1.scale.set(1.2, 0.85, 1.0);
      g.add(b1);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 6, 5), berryMat);
        orb.position.set(Math.cos(a) * 0.44, 0.42 + (i % 2) * 0.14, Math.sin(a) * 0.38);
        g.add(orb);
      }
    } else if (kind === 'mushroom') {
      const capMat = createFlatToonMaterial('#e09e48', { rimStrength: 0.3 });
      const stemMat = createFlatToonMaterial('#f5ebd8');
      for (const [ox, oz, s] of [
        [0, 0, 1.0],
        [0.28, 0.16, 0.72],
        [-0.24, 0.18, 0.8],
      ]) {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055 * s, 0.08 * s, 0.28 * s, 6), stemMat);
        stem.position.set(ox, 0.14 * s, oz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2 * s, 0.16 * s, 8), capMat);
        cap.position.set(ox, 0.29 * s, oz);
        g.add(stem, cap);
      }
    } else {
      const leafMat = createFlatToonMaterial('#5fa369');
      const bloomMat = createFlatToonMaterial('#b79be6');
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const sprig = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.42, 5), leafMat);
        sprig.position.set(Math.cos(a) * 0.16, 0.19, Math.sin(a) * 0.16);
        sprig.rotation.z = Math.cos(a) * 0.25;
        sprig.rotation.x = Math.sin(a) * 0.25;
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), bloomMat);
        tip.position.set(Math.cos(a) * 0.22, 0.39, Math.sin(a) * 0.22);
        g.add(sprig, tip);
      }
    }
    return g;
  }

  private buildScarecrow(darkWood: THREE.Material): void {
    const g = this.scarecrowGroup;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.95, 6), darkWood);
    pole.position.y = 0.96;
    const arms = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.45, 6), darkWood);
    arms.position.y = 1.38;
    arms.rotation.z = Math.PI / 2;
    const shirt = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.72, 0.34),
      createFlatToonMaterial('#c9684b')
    );
    shirt.position.y = 1.24;
    const sleeveL = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.22, 0.22),
      createFlatToonMaterial('#c9684b')
    );
    sleeveL.position.set(-0.46, 1.38, 0);
    const sleeveR = sleeveL.clone();
    sleeveR.position.x = 0.46;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 8),
      createFlatToonMaterial('#e8cfa2')
    );
    head.position.y = 1.78;
    const hatBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.5, 0.06, 12),
      createFlatToonMaterial('#e6bf63')
    );
    hatBrim.position.y = 1.96;
    const hatTop = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.42, 8),
      createFlatToonMaterial('#d9ad4e')
    );
    hatTop.position.y = 2.16;
    g.add(pole, arms, shirt, sleeveL, sleeveR, head, hatBrim, hatTop);
  }

  private buildCrow(): { wingL: THREE.Mesh; wingR: THREE.Mesh } {
    const mat = createFlatToonMaterial('#2d3142');
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), mat);
    body.scale.set(0.9, 0.8, 1.4);
    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.16, 5),
      createFlatToonMaterial('#e8b238')
    );
    beak.rotation.x = Math.PI / 2;
    beak.position.z = 0.28;
    const wingGeo = new THREE.BoxGeometry(0.48, 0.04, 0.22);
    const wingL = new THREE.Mesh(wingGeo, mat);
    wingL.position.set(-0.28, 0.04, 0);
    const wingR = new THREE.Mesh(wingGeo, mat);
    wingR.position.set(0.28, 0.04, 0);
    this.crowGroup.add(body, beak, wingL, wingR);
    return { wingL, wingR };
  }

  private buildDeedSign(target: THREE.Group, label: string, darkWood: THREE.Material): void {
    const warmWood = createToonMaterial({
      color: '#cf955e',
      map: getProceduralTexture('timber', 1.2, 0.6),
    });
    const creamBoard = createFlatToonMaterial('#fff5df');
    const roofMat = createToonMaterial({
      color: '#d86c48',
      map: getProceduralTexture('roofTile', 1.2, 0.8),
    });
    const inkMat = new THREE.MeshBasicMaterial({ color: '#4d301d' });

    // Twin chamfered side posts for sturdy cottage silhouette
    const postGeo = new THREE.BoxGeometry(0.11, 1.56, 0.11);
    const postL = new THREE.Mesh(postGeo, darkWood);
    postL.position.set(-0.56, 0.78, 0);
    const postR = new THREE.Mesh(postGeo, darkWood);
    postR.position.set(0.56, 0.78, 0);

    // Ink-framed signboard with warm parchment inset
    const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.64, 0.11), inkMat);
    boardFrame.position.y = 1.08;
    const boardWood = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.58, 0.125), warmWood);
    boardWood.position.y = 1.08;
    const boardFace = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.44, 0.14), creamBoard);
    boardFace.position.y = 1.08;

    // Crossbeam + pitched terracotta mini-roof cap
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.1, 0.18), darkWood);
    beam.position.y = 1.52;
    const roofSlopeGeo = new THREE.BoxGeometry(1.62, 0.08, 0.34);
    const roofF = new THREE.Mesh(roofSlopeGeo, roofMat);
    roofF.position.set(0, 1.66, 0.11);
    roofF.rotation.x = 0.55;
    const roofB = new THREE.Mesh(roofSlopeGeo, roofMat);
    roofB.position.set(0, 1.66, -0.11);
    roofB.rotation.x = -0.55;
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.06, 0.08), darkWood);
    ridge.position.y = 1.75;

    // Cozy base tuft & pebbles
    const tuftMat = createFlatToonMaterial('#7ea562');
    const tuftA = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), tuftMat);
    tuftA.scale.set(1.3, 0.55, 1.0);
    tuftA.position.set(-0.56, 0.06, 0.14);
    const tuftB = new THREE.Mesh(new THREE.SphereGeometry(0.15, 6, 5), tuftMat);
    tuftB.scale.set(1.2, 0.55, 0.9);
    tuftB.position.set(0.58, 0.05, 0.12);

    const badge = makeBadgeSprite(label, '#fff6e3', '#a86f34', '#4d301d');
    this.texturesToDispose.push((badge.material as THREE.SpriteMaterial).map!);
    badge.position.y = 2.1;
    target.add(postL, postR, boardFrame, boardWood, boardFace, beam, roofF, roofB, ridge, tuftA, tuftB, badge);
  }

  private buildInstancedSteppingStones(stoneMat: THREE.Material): THREE.InstancedMesh {
    const coords: [number, number][] = [
      [0, -5.8], [0, -4.7], [0, 4.4], [0, 5.4], [0, 6.4],
      [-2.0, 4.6], [-4.0, 4.6], [-5.8, 4.6],
      [2.0, 4.6], [4.0, 4.4], [6.6, 4.6], [8.6, 4.6],
      [8.6, 2.5], [8.6, 0.0], [8.6, -2.0],
    ];
    const geo = new THREE.CylinderGeometry(0.42, 0.48, 0.06, 7);
    const inst = new THREE.InstancedMesh(geo, stoneMat, coords.length);
    const dummy = new THREE.Object3D();
    coords.forEach(([x, z], i) => {
      dummy.position.set(x, getTerrainHeight(x, z) + 0.03, z);
      dummy.rotation.y = (i * 1.7) % (Math.PI * 2);
      const sx = 0.85 + ((i * 17) % 10) * 0.035;
      const sz = 0.72 + ((i * 23) % 10) * 0.03;
      dummy.scale.set(sx, 1, sz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    return inst;
  }

  private buildFlowerArch(timberMat: THREE.Material): void {
    const g = this.flowerArchGroup;
    const postGeo = new THREE.BoxGeometry(0.18, 2.4, 0.18);
    const pL = new THREE.Mesh(postGeo, timberMat);
    pL.position.set(-1.32, 1.2, 0);
    const pR = pL.clone();
    pR.position.x = 1.32;
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(1.32, 0.1, 7, 16, Math.PI),
      timberMat
    );
    arch.position.set(0, 2.38, 0);
    g.add(pL, pR, arch);

    const bloomColors = ['#f799b4', '#ffe078', '#c9a6f0', '#ff8c8c'];
    const bloomGeo = new THREE.DodecahedronGeometry(0.18, 0);
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      const b = new THREE.Mesh(bloomGeo, createFlatToonMaterial(bloomColors[i % bloomColors.length]));
      b.position.set(Math.cos(a) * 1.34, 2.4 + Math.sin(a) * 1.34, 0.12 * (i % 2 === 0 ? 1 : -1));
      g.add(b);
    }
  }

  private buildPennantGarland(): void {
    const g = this.pennantGroup;
    const ax = FARMHOUSE_POS.x + 3.2;
    const az = FARMHOUSE_POS.z + 2.2;
    const bx = WINDMILL_POS.x - 0.8;
    const bz = WINDMILL_POS.z + 1.0;
    const colors = ['#f7a188', '#ffe07a', '#8fd6a5', '#9cc6f5', '#e2b2f5'];
    const flagGeo = new THREE.ConeGeometry(0.22, 0.42, 3);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const x = THREE.MathUtils.lerp(ax, bx, t);
      const z = THREE.MathUtils.lerp(az, bz, t);
      const sag = Math.sin(t * Math.PI) * 0.65;
      const y = 3.2 - sag;
      const flag = new THREE.Mesh(flagGeo, createFlatToonMaterial(colors[i % colors.length]));
      flag.position.set(x, y, z);
      flag.rotation.x = Math.PI;
      flag.rotation.y = Math.atan2(bx - ax, bz - az);
      g.add(flag);
    }
  }

  private buildDog(): PetVisual {
    const g = new THREE.Group();
    const coat = createFlatToonMaterial('#d99a54', { rimStrength: 0.25 });
    const dark = createFlatToonMaterial('#6b4222');
    const belly = createFlatToonMaterial('#f5e5c9');
    const collar = createFlatToonMaterial('#d94d4d');

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.64), coat);
    body.position.y = 0.38;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.36), coat);
    head.position.set(0, 0.56, 0.34);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.18), belly);
    snout.position.set(0, 0.5, 0.56);
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), dark);
    nose.position.set(0, 0.54, 0.65);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.34), collar);
    band.position.set(0, 0.44, 0.26);

    const earGeo = new THREE.BoxGeometry(0.09, 0.22, 0.14);
    const earL = new THREE.Mesh(earGeo, dark);
    earL.position.set(-0.2, 0.56, 0.32);
    earL.rotation.z = 0.22;
    const earR = earL.clone();
    earR.position.x = 0.2;
    earR.rotation.z = -0.22;

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.08), coat);
    tail.position.set(0, 0.56, -0.34);
    tail.rotation.x = -0.6;

    const legGeo = new THREE.BoxGeometry(0.11, 0.24, 0.11);
    const legs: THREE.Mesh[] = [];
    for (const [lx, lz] of [[-0.14, 0.22], [0.14, 0.22], [-0.14, -0.22], [0.14, -0.22]]) {
      const leg = new THREE.Mesh(legGeo, belly);
      leg.position.set(lx, 0.12, lz);
      legs.push(leg);
      g.add(leg);
    }
    g.add(body, head, snout, nose, band, earL, earR, tail);
    const startPos = new THREE.Vector3(PLAYER_SPAWN.x + 1.4, getTerrainHeight(PLAYER_SPAWN.x + 1.4, PLAYER_SPAWN.z), PLAYER_SPAWN.z);
    g.position.copy(startPos);
    return { group: g, tail, legs, pos: startPos, yaw: Math.PI, walkPhase: 0 };
  }

  private buildCat(): PetVisual {
    const g = new THREE.Group();
    const cream = createFlatToonMaterial('#f7ebd4', { rimStrength: 0.25 });
    const ginger = createFlatToonMaterial('#e08a4a');
    const collar = createFlatToonMaterial('#5da37b');

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, 0.52), cream);
    body.position.y = 0.3;
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.14, 0.24), ginger);
    patch.position.set(0, 0.38, -0.05);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.28), cream);
    head.position.set(0, 0.45, 0.28);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.26), collar);
    band.position.set(0, 0.36, 0.2);

    const earGeo = new THREE.ConeGeometry(0.075, 0.16, 4);
    const earL = new THREE.Mesh(earGeo, ginger);
    earL.position.set(-0.1, 0.62, 0.28);
    const earR = earL.clone();
    earR.position.x = 0.1;

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.34, 0.065), ginger);
    tail.position.set(0, 0.48, -0.28);
    tail.rotation.x = -0.35;

    const legGeo = new THREE.BoxGeometry(0.09, 0.2, 0.09);
    const legs: THREE.Mesh[] = [];
    for (const [lx, lz] of [[-0.1, 0.18], [0.1, 0.18], [-0.1, -0.18], [0.1, -0.18]]) {
      const leg = new THREE.Mesh(legGeo, cream);
      leg.position.set(lx, 0.1, lz);
      legs.push(leg);
      g.add(leg);
    }
    g.add(body, patch, head, band, earL, earR, tail);
    const startPos = new THREE.Vector3(PLAYER_SPAWN.x - 1.4, getTerrainHeight(PLAYER_SPAWN.x - 1.4, PLAYER_SPAWN.z), PLAYER_SPAWN.z);
    g.position.copy(startPos);
    return { group: g, tail, legs, pos: startPos, yaw: Math.PI, walkPhase: 0 };
  }

  public triggerCrowVisual(bedWorldPos: THREE.Vector3, scared: boolean): void {
    this.crowActive = true;
    this.crowScared = scared;
    this.crowTimer = 2.8;
    this.crowTarget.copy(bedWorldPos);
    this.crowGroup.visible = true;
  }

  public triggerPetHeart(): void {
    this.petHeartTimer = 1.6;
  }

  public getActivePetPos(): THREE.Vector3 | null {
    if (this.activePet === 'dog') return this.dogVisual.pos;
    if (this.activePet === 'cat') return this.catVisual.pos;
    return null;
  }

  public syncState(state: GameState): void {
    // 1. Weathered greenhouse skeleton visible only before repair
    this.weatheredGreenhouse.visible = !state.greenhouseUnlocked;

    // 2. Artisan machines
    (['jam_maker', 'tea_dryer', 'flour_mill', 'seed_maker'] as const).forEach((mid) => {
      const m = state.machines[mid];
      const v = this.machines[mid];
      v.lockedGroup.visible = !m.unlocked;
      v.builtGroup.visible = m.unlocked;
      v.readyBadge.visible = m.unlocked && m.ready;
      v.busy = m.unlocked && m.busy;
      v.ready = m.unlocked && m.ready;
    });

    // 3. Orchard fruit trees
    for (let i = 0; i < this.orchardVisuals.length; i++) {
      const ov = this.orchardVisuals[i];
      const slot = state.orchard[i];
      if (!slot || !slot.species) {
        ov.emptyRing.visible = true;
        ov.treeGroup.visible = false;
        ov.readyBadge.visible = false;
        ov.currentSpecies = null;
        continue;
      }
      ov.emptyRing.visible = false;
      ov.treeGroup.visible = true;
      const meta = FRUIT_TREES[slot.species];
      if (ov.currentSpecies !== slot.species) {
        ov.currentSpecies = slot.species;
        ov.canopyMat.color.set(meta.canopyColor);
        ov.fruitMat.color.set(meta.fruitColor);
      }
      const scale = slot.mature ? 1.0 : 0.42 + slot.growthProgress * 0.58;
      ov.treeGroup.scale.setScalar(scale);
      for (const fm of ov.fruitMeshes) {
        fm.visible = slot.fruitReady;
      }
      ov.readyBadge.visible = slot.fruitReady;
    }

    // 4. Forage nodes
    for (let i = 0; i < this.forageGroups.length; i++) {
      this.forageGroups[i].visible = !state.foragedToday.includes(i);
    }

    // 5. Scarecrow & expansion deed signs
    this.scarecrowGroup.visible = state.scarecrowBuilt;
    this.eastDeedSign.visible = !state.expansionEast;
    this.westDeedSign.visible = !state.expansionWest;

    // 6. Homestead decor
    this.stonePathsInst.visible = state.decor.stonePaths;
    this.flowerArchGroup.visible = state.decor.flowerArch;
    this.pennantGroup.visible = state.decor.pennantGarland;

    // 7. Beehive honey ready badges
    for (let i = 0; i < this.beehiveBadges.length; i++) {
      this.beehiveBadges[i].visible = i < state.beehives && Boolean(state.beehiveReady[i]);
    }

    // 8. Active pet companion
    this.activePet = state.pet;
    this.dogVisual.group.visible = state.pet === 'dog';
    this.catVisual.group.visible = state.pet === 'cat';
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    // Animate artisan machines
    (['jam_maker', 'tea_dryer', 'flour_mill', 'seed_maker'] as const).forEach((mid) => {
      const v = this.machines[mid];
      if (v.busy) {
        v.spinner.rotation.y += dt * (mid === 'flour_mill' ? 2.4 : 4.2);
      }
      if (v.readyBadge.visible) {
        v.readyBadge.position.y = 1.85 + Math.sin(elapsed * 4.2) * 0.08;
      }
    });

    // Orchard ready badges bob
    for (const ov of this.orchardVisuals) {
      if (ov.readyBadge.visible) {
        ov.readyBadge.position.y = 3.85 + Math.sin(elapsed * 3.6 + ov.id) * 0.1;
      }
    }

    // Beehive honey ready badges bob
    for (let i = 0; i < this.beehiveBadges.length; i++) {
      if (this.beehiveBadges[i].visible) {
        const p = BEEHIVE_POSITIONS[i];
        this.beehiveBadges[i].position.y =
          getTerrainHeight(p.x, p.z) + 1.55 + Math.sin(elapsed * 3.8 + i) * 0.07;
      }
    }

    // Scarecrow gentle breeze wobble
    if (this.scarecrowGroup.visible) {
      this.scarecrowGroup.rotation.z = Math.sin(elapsed * 1.4) * 0.03;
    }

    // Crow swoosh animation
    if (this.crowActive) {
      this.crowTimer -= dt;
      const t = 1 - Math.max(0, this.crowTimer / 2.8);
      if (this.crowScared) {
        // Swoops near scarecrow then bolts straight up away!
        const y = t < 0.35 ? 5.5 - t * 9 : 2.35 + (t - 0.35) * 14;
        this.crowGroup.position.set(
          this.crowTarget.x + (t - 0.35) * 16,
          y,
          this.crowTarget.z - t * 12
        );
      } else {
        this.crowGroup.position.set(
          this.crowTarget.x + Math.cos(t * Math.PI * 2) * (1 - t * 0.4) * 3.2,
          2.1 + Math.sin(t * Math.PI) * 3.2,
          this.crowTarget.z + Math.sin(t * Math.PI * 2) * 2.2
        );
      }
      const flap = Math.sin(elapsed * 22) * 0.65;
      this.crowWingL.rotation.z = flap;
      this.crowWingR.rotation.z = -flap;
      if (this.crowTimer <= 0) {
        this.crowActive = false;
        this.crowGroup.visible = false;
      }
    }

    // Pet companion smoothly follows Rowan
    const pet = this.activePet === 'dog' ? this.dogVisual : this.activePet === 'cat' ? this.catVisual : null;
    if (pet) {
      const dx = playerPos.x - pet.pos.x;
      const dz = playerPos.z - pet.pos.z;
      const dist = Math.hypot(dx, dz);
      const followRadius = 2.05;
      if (dist > 14) {
        // Teleport gently near player if way too far behind
        pet.pos.set(playerPos.x + 1.5, getTerrainHeight(playerPos.x + 1.5, playerPos.z + 1.0), playerPos.z + 1.0);
      } else if (dist > followRadius) {
        const speed = Math.min(6.4, 2.8 + (dist - followRadius) * 1.4);
        const step = Math.min(dist - followRadius * 0.85, speed * dt);
        pet.pos.x += (dx / dist) * step;
        pet.pos.z += (dz / dist) * step;
        pet.pos.y = getTerrainHeight(pet.pos.x, pet.pos.z);
        pet.yaw = Math.atan2(dx, dz);
        pet.walkPhase += dt * 11;
        const swing = Math.sin(pet.walkPhase) * 0.45;
        pet.legs[0].rotation.x = swing;
        pet.legs[1].rotation.x = -swing;
        pet.legs[2].rotation.x = -swing;
        pet.legs[3].rotation.x = swing;
      } else {
        for (const l of pet.legs) l.rotation.x *= 0.85;
      }
      pet.tail.rotation.z = Math.sin(elapsed * 8.5) * 0.42;
      pet.group.position.set(pet.pos.x, pet.pos.y, pet.pos.z);
      pet.group.rotation.y = pet.yaw;

      if (this.petHeartTimer > 0) {
        this.petHeartTimer -= dt;
        this.petHeartBadge.visible = true;
        this.petHeartBadge.position.set(pet.pos.x, pet.pos.y + 1.15 + (1.6 - this.petHeartTimer) * 0.35, pet.pos.z);
      } else {
        this.petHeartBadge.visible = false;
      }
    } else {
      this.petHeartBadge.visible = false;
    }
  }

  public dispose(): void {
    for (const t of this.texturesToDispose) t.dispose();
  }
}
