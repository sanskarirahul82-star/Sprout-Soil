import * as THREE from 'three';
import type { BedState, GardenBedData } from '../systems/types';
import { createFlatToonMaterial, createToonMaterial, getProceduralTexture } from '../world/toonMaterials';
import { getCrop } from './cropData';
import { buildCropCluster } from './cropMeshes';

const BED_SIZE = 1.72;
const SOIL_SIZE = 1.46;
const SIGN_INTERACT_RANGE_SQ = 2.2 * 2.2;

const drySoilColor = new THREE.Color('#c8aa8c');
const untilledSoilColor = new THREE.Color('#aa9278');
const wetSoilColor = new THREE.Color('#6f4f38');
const fertTintColor = new THREE.Color('#8e7a52');

let sharedMats: {
  woodMat: THREE.MeshToonMaterial;
  woodDarkMat: THREE.MeshToonMaterial;
  lockedFrameMat: THREE.MeshToonMaterial;
  stakeMat: THREE.MeshToonMaterial;
  weedMatA: THREE.MeshToonMaterial;
  weedMatB: THREE.MeshToonMaterial;
  stoneMat: THREE.MeshToonMaterial;
  copperMat: THREE.MeshToonMaterial;
  brassMat: THREE.MeshToonMaterial;
  soilDryTex: THREE.CanvasTexture;
  soilWetTex: THREE.CanvasTexture;
} | null = null;

function getSharedMats() {
  if (sharedMats) return sharedMats;
  const timberRailTex = getProceduralTexture('timber', 2.0, 0.45);
  const timberPostTex = getProceduralTexture('timber', 0.5, 0.6);
  sharedMats = {
    woodMat: createToonMaterial({ color: '#c48f62', map: timberRailTex, rimStrength: 0.16 }),
    woodDarkMat: createToonMaterial({ color: '#9c6842', map: timberPostTex, rimStrength: 0.18 }),
    lockedFrameMat: createFlatToonMaterial('#d9c5a2', { transparent: true, opacity: 0.42 }),
    stakeMat: createToonMaterial({ color: '#b58458', map: timberPostTex }),
    weedMatA: createFlatToonMaterial('#5c8a3e', { rimStrength: 0.18 }),
    weedMatB: createFlatToonMaterial('#7ea84c', { rimStrength: 0.18 }),
    stoneMat: createToonMaterial({ color: '#b5b2a8', map: getProceduralTexture('mossStone', 0.8, 0.8) }),
    copperMat: createFlatToonMaterial('#d6844f', { rimStrength: 0.34, rimColor: '#ffdcb8' }),
    brassMat: createFlatToonMaterial('#f0c259', { rimStrength: 0.4, rimColor: '#fff2b8' }),
    soilDryTex: getProceduralTexture('soilDry', 1, 1),
    soilWetTex: getProceduralTexture('soilWet', 1, 1),
  };
  return sharedMats;
}

const weedBladeGeo = new THREE.ConeGeometry(0.082, 0.36, 5);
const weedPebbleGeo = new THREE.DodecahedronGeometry(0.085, 0);

function buildWeedClump(): THREE.Group {
  const mats = getSharedMats();
  const g = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
    const r = 0.08 + Math.random() * 0.54;
    const blade = new THREE.Mesh(weedBladeGeo, i % 2 === 0 ? mats.weedMatA : mats.weedMatB);
    blade.position.set(Math.cos(a) * r, 0.14, Math.sin(a) * r);
    blade.rotation.z = (Math.random() - 0.5) * 0.75;
    blade.rotation.x = (Math.random() - 0.5) * 0.75;
    blade.scale.setScalar(0.8 + Math.random() * 0.6);
    g.add(blade);
  }
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(weedPebbleGeo, mats.stoneMat);
    p.position.set((i - 1) * 0.32, 0.05, i === 1 ? -0.22 : 0.24);
    p.scale.set(1.2, 0.7, 1.0);
    g.add(p);
  }
  return g;
}

function buildSprinkler(): { group: THREE.Group; spinner: THREE.Group } {
  const mats = getSharedMats();
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.08, 8), mats.copperMat);
  base.position.y = 0.04;
  g.add(base);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.38, 8), mats.copperMat);
  pipe.position.y = 0.23;
  pipe.castShadow = false;
  g.add(pipe);

  const head = new THREE.Group();
  head.name = 'spinner';
  head.position.y = 0.42;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6), mats.brassMat);
  bar.rotation.z = Math.PI / 2;
  head.add(bar);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), mats.brassMat);
  head.add(cap);
  g.add(head);

  return { group: g, spinner: head };
}

export class GardenBedView {
  public readonly id: number;
  public readonly group = new THREE.Group();
  public readonly hitMesh: THREE.Mesh;

  private readonly frameGroup = new THREE.Group();
  private readonly lockedGroup = new THREE.Group();
  private readonly soilMesh: THREE.Mesh;
  private readonly soilMat: THREE.MeshToonMaterial;
  private readonly furrowsGroup = new THREE.Group();
  private readonly weedsGroup: THREE.Group;
  private readonly cropAnchor = new THREE.Group();
  private readonly sprinklerGroup: THREE.Group;
  private readonly sprinklerSpinner: THREE.Object3D;
  private readonly readyHalo: THREE.Mesh;
  private readonly hybridHalo: THREE.Mesh;
  private readonly signSprite: THREE.Sprite;

  private lastStateKey = '';
  private currentStage = -1;
  private currentCropId: string | null = null;
  private currentBedState: BedState = 'locked';
  private hasSprinkler = false;
  private isSoilWet = false;
  private crossSparkTimer = 0;
  private readonly worldCenterOut = new THREE.Vector3();
  private readonly sprinklerPosOut = new THREE.Vector3();

  constructor(data: GardenBedData, position: THREE.Vector3) {
    const mats = getSharedMats();
    this.id = data.id;
    this.group.position.copy(position);
    this.group.name = `bed_${data.id}`;

    // Built raised cedar frame (proportional at GRID_SPACING = 2.05)
    const railGeoH = new THREE.BoxGeometry(BED_SIZE, 0.27, 0.135);
    const railGeoV = new THREE.BoxGeometry(0.135, 0.27, BED_SIZE - 0.25);
    const postGeo = new THREE.BoxGeometry(0.175, 0.35, 0.175);

    const north = new THREE.Mesh(railGeoH, mats.woodMat);
    north.position.set(0, 0.135, -BED_SIZE / 2 + 0.0675);
    north.castShadow = false;
    north.receiveShadow = false;
    const south = north.clone();
    south.position.z = BED_SIZE / 2 - 0.0675;

    const west = new THREE.Mesh(railGeoV, mats.woodMat);
    west.position.set(-BED_SIZE / 2 + 0.0675, 0.135, 0);
    west.castShadow = false;
    west.receiveShadow = false;
    const east = west.clone();
    east.position.x = BED_SIZE / 2 - 0.0675;

    this.frameGroup.add(north, south, west, east);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, mats.woodDarkMat);
        post.position.set(sx * (BED_SIZE / 2 - 0.06), 0.175, sz * (BED_SIZE / 2 - 0.06));
        post.castShadow = false;
        post.receiveShadow = false;
        this.frameGroup.add(post);
      }
    }
    this.group.add(this.frameGroup);

    // Locked stake plot outline
    const outline = new THREE.Mesh(new THREE.BoxGeometry(BED_SIZE - 0.08, 0.04, BED_SIZE - 0.08), mats.lockedFrameMat);
    outline.position.y = 0.02;
    this.lockedGroup.add(outline);
    const stakeGeo = new THREE.CylinderGeometry(0.036, 0.046, 0.44, 6);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const st = new THREE.Mesh(stakeGeo, mats.stakeMat);
        st.position.set(sx * 0.74, 0.22, sz * 0.74);
        st.castShadow = false;
        this.lockedGroup.add(st);
      }
    }
    this.group.add(this.lockedGroup);

    // Soil block with procedural tilled soil texture (dry <-> wet swap)
    this.soilMat = createToonMaterial({
      color: drySoilColor.clone(),
      map: mats.soilDryTex,
    });
    this.soilMesh = new THREE.Mesh(new THREE.BoxGeometry(SOIL_SIZE, 0.22, SOIL_SIZE), this.soilMat);
    this.soilMesh.position.y = 0.12;
    this.soilMesh.receiveShadow = false;
    this.frameGroup.add(this.soilMesh);

    // Tilled furrows
    const furrowGeo = new THREE.BoxGeometry(SOIL_SIZE - 0.12, 0.046, 0.145);
    for (let i = -2; i <= 2; i++) {
      const f = new THREE.Mesh(furrowGeo, this.soilMat);
      f.position.set(0, 0.24, i * 0.245);
      f.receiveShadow = false;
      this.furrowsGroup.add(f);
    }
    this.frameGroup.add(this.furrowsGroup);

    // Weeds
    this.weedsGroup = buildWeedClump();
    this.weedsGroup.position.y = 0.23;
    this.frameGroup.add(this.weedsGroup);

    // Crop container
    this.cropAnchor.position.y = 0.24;
    this.frameGroup.add(this.cropAnchor);

    // Copper sprinkler on corner (spinner ref cached once — no per-frame getObjectByName)
    const builtSprinkler = buildSprinkler();
    this.sprinklerGroup = builtSprinkler.group;
    this.sprinklerSpinner = builtSprinkler.spinner;
    this.sprinklerGroup.position.set(-0.58, 0.23, -0.58);
    this.sprinklerGroup.visible = false;
    this.frameGroup.add(this.sprinklerGroup);

    // Golden harvest-ready ring halo
    this.readyHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.7, 0.85, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.readyHalo.rotation.x = -Math.PI / 2;
    this.readyHalo.position.y = 0.275;
    this.readyHalo.visible = false;
    this.frameGroup.add(this.readyHalo);

    // Cross-pollination sparkle ring
    this.hybridHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.64, 0.75, 24),
      new THREE.MeshBasicMaterial({
        color: 0xaad4ff,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.hybridHalo.rotation.x = -Math.PI / 2;
    this.hybridHalo.position.y = 0.29;
    this.group.add(this.hybridHalo);

    // Floating status badge sprite for locked plots
    this.signSprite = this.createLockedSign();
    this.signSprite.position.set(0, 0.74, 0);
    this.signSprite.visible = false;
    this.group.add(this.signSprite);

    // Generous invisible hitbox for comfortable tapping
    this.hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(BED_SIZE + 0.14, 0.9, BED_SIZE + 0.14),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    this.hitMesh.position.y = 0.35;
    this.hitMesh.userData = { type: 'bed', bedId: data.id };
    this.group.add(this.hitMesh);

    this.sync(data);
  }

  private createLockedSign(): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = 'rgba(246, 232, 206, 0.94)';
    ctx.beginPath();
    ctx.roundRect(18, 10, 92, 44, 16);
    ctx.fill();
    ctx.strokeStyle = '#8c5a32';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.fillStyle = '#52341b';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', 64, 33);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      toneMapped: false,
      color: 0xffffff,
    });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(0.58, 0.29, 1);
    return spr;
  }

  public sync(data: GardenBedData): void {
    const mats = getSharedMats();
    this.currentBedState = data.state;
    this.hasSprinkler = data.hasSprinkler;
    this.crossSparkTimer = data.crossSparkTimer;

    const locked = data.state === 'locked';
    this.frameGroup.visible = !locked;
    this.lockedGroup.visible = locked;
    if (!locked) {
      this.signSprite.visible = false;
    }

    this.weedsGroup.visible = data.state === 'overgrown';
    this.furrowsGroup.visible =
      data.state === 'tilled' || data.state === 'growing' || data.state === 'ready';
    this.sprinklerGroup.visible = !locked && data.hasSprinkler;
    this.readyHalo.visible = data.state === 'ready';

    // Swap procedural soil texture between dry & wet and tint smoothly
    const shouldBeWet =
      data.state !== 'untilled' && data.state !== 'overgrown' && data.moisture >= 0.35;
    if (shouldBeWet !== this.isSoilWet) {
      this.isSoilWet = shouldBeWet;
      this.soilMat.map = shouldBeWet ? mats.soilWetTex : mats.soilDryTex;
      this.soilMat.needsUpdate = true;
    }

    if (data.state === 'untilled' || data.state === 'overgrown') {
      this.soilMat.color.copy(untilledSoilColor);
    } else {
      this.soilMat.color.copy(drySoilColor).lerp(wetSoilColor, data.moisture * 0.85);
      if (data.fertility > 0.25) {
        this.soilMat.color.lerp(fertTintColor, data.fertility * 0.24);
      }
    }

    // Determine crop stage 0..4
    const stage =
      data.state === 'ready'
        ? 4
        : data.state === 'growing'
          ? Math.min(3, Math.floor(data.growthProgress * 4))
          : -1;

    const stateKey = `${data.state}_${data.cropId ?? ''}_${stage}`;
    if (stateKey !== this.lastStateKey) {
      this.lastStateKey = stateKey;
      if (stage !== this.currentStage || data.cropId !== this.currentCropId) {
        this.cropAnchor.clear();
        this.currentStage = stage;
        this.currentCropId = data.cropId;
        if (stage >= 0 && data.cropId) {
          const def = getCrop(data.cropId);
          if (def) {
            this.cropAnchor.add(buildCropCluster(def, stage));
          }
        }
      }
    }
  }

  public getWorldCenter(): THREE.Vector3 {
    this.group.getWorldPosition(this.worldCenterOut);
    return this.worldCenterOut;
  }

  public getSprinklerWorldPos(): THREE.Vector3 {
    this.sprinklerGroup.getWorldPosition(this.sprinklerPosOut);
    return this.sprinklerPosOut;
  }

  public update(elapsed: number, dt: number, windMult = 1.0, playerPos?: THREE.Vector3): number {
    // Gentle breeze sway for planted crops (amplified in breezy/stormy weather)
    if (this.currentStage >= 1 && this.cropAnchor.visible) {
      const swayAmp = (this.currentBedState === 'ready' ? 0.045 : 0.025) * windMult;
      const swayFreq = 1.9 + (windMult - 1.0) * 0.9;
      this.cropAnchor.rotation.z = Math.sin(elapsed * swayFreq + this.id * 0.7) * swayAmp;
      this.cropAnchor.rotation.x = Math.cos(elapsed * 1.4 + this.id * 1.1) * (swayAmp * 0.5);
      if (this.currentBedState === 'ready') {
        const pulse = 1 + Math.sin(elapsed * 4.0 + this.id) * 0.05;
        this.cropAnchor.scale.setScalar(pulse);
      } else {
        this.cropAnchor.scale.setScalar(1);
      }
    }

    // Ready golden halo pulse
    if (this.readyHalo.visible) {
      const mat = this.readyHalo.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.45 + Math.sin(elapsed * 3.8 + this.id) * 0.25;
      const sc = 0.96 + Math.sin(elapsed * 3.8 + this.id) * 0.06;
      this.readyHalo.scale.setScalar(sc);
    }

    // Cross-pollination ring glow
    if (this.crossSparkTimer > 0) {
      const mat = this.hybridHalo.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(0.85, this.crossSparkTimer * 0.4);
      this.hybridHalo.scale.setScalar(1 + Math.sin(elapsed * 6) * 0.05);
    } else {
      (this.hybridHalo.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    // Locked sign shown only when Rowan is standing within interaction range
    const showSign =
      this.currentBedState === 'locked' &&
      playerPos !== undefined &&
      (this.group.position.x - playerPos.x) * (this.group.position.x - playerPos.x) +
        (this.group.position.z - playerPos.z) * (this.group.position.z - playerPos.z) <=
        SIGN_INTERACT_RANGE_SQ;
    this.signSprite.visible = showSign;
    if (showSign) {
      this.signSprite.position.y = 0.7 + Math.sin(elapsed * 2.5 + this.id) * 0.06;
    }

    // Sprinkler spinning using cached spinner ref
    if (this.hasSprinkler && this.sprinklerGroup.visible) {
      this.sprinklerSpinner.rotation.y += dt * 4.5;
      return this.sprinklerSpinner.rotation.y;
    }
    return -1;
  }
}
