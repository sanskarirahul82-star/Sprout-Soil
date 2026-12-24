import * as THREE from 'three';
import type { BedState, GardenBedData } from '../systems/types';
import { getCrop } from './cropData';
import { buildCropCluster } from './cropMeshes';

const BED_SIZE = 1.66;
const SOIL_SIZE = 1.42;

const woodMat = new THREE.MeshStandardMaterial({ color: '#9c6841', roughness: 0.84 });
const woodDarkMat = new THREE.MeshStandardMaterial({ color: '#784c2b', roughness: 0.88 });
const lockedFrameMat = new THREE.MeshStandardMaterial({
  color: '#c7b08e',
  roughness: 0.95,
  transparent: true,
  opacity: 0.45,
});
const stakeMat = new THREE.MeshStandardMaterial({ color: '#8f6540', roughness: 0.9 });
const weedMatA = new THREE.MeshStandardMaterial({ color: '#58823c', roughness: 0.9 });
const weedMatB = new THREE.MeshStandardMaterial({ color: '#759e48', roughness: 0.9 });
const drySoilColor = new THREE.Color('#80593c');
const untilledSoilColor = new THREE.Color('#6f5b43');
const wetSoilColor = new THREE.Color('#3b2416');
const fertTintColor = new THREE.Color('#5a4626');
const copperMat = new THREE.MeshStandardMaterial({ color: '#c97b4b', metalness: 0.65, roughness: 0.3 });
const brassMat = new THREE.MeshStandardMaterial({ color: '#e8b959', metalness: 0.72, roughness: 0.28 });

function buildWeedClump(): THREE.Group {
  const g = new THREE.Group();
  const bladeGeo = new THREE.ConeGeometry(0.08, 0.36, 5);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4;
    const r = 0.08 + Math.random() * 0.52;
    const blade = new THREE.Mesh(bladeGeo, i % 2 === 0 ? weedMatA : weedMatB);
    blade.position.set(Math.cos(a) * r, 0.14, Math.sin(a) * r);
    blade.rotation.z = (Math.random() - 0.5) * 0.75;
    blade.rotation.x = (Math.random() - 0.5) * 0.75;
    blade.scale.setScalar(0.8 + Math.random() * 0.6);
    blade.castShadow = true;
    g.add(blade);
  }
  const pebbleGeo = new THREE.DodecahedronGeometry(0.085, 0);
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#9a968e', roughness: 0.95 });
  for (let i = 0; i < 3; i++) {
    const p = new THREE.Mesh(pebbleGeo, stoneMat);
    p.position.set((i - 1) * 0.32, 0.05, i === 1 ? -0.22 : 0.24);
    p.scale.set(1.2, 0.7, 1.0);
    g.add(p);
  }
  return g;
}

function buildSprinkler(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.08, 8), copperMat);
  base.position.y = 0.04;
  g.add(base);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.38, 8), copperMat);
  pipe.position.y = 0.23;
  pipe.castShadow = true;
  g.add(pipe);

  const head = new THREE.Group();
  head.name = 'spinner';
  head.position.y = 0.42;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 6), brassMat);
  bar.rotation.z = Math.PI / 2;
  head.add(bar);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), brassMat);
  head.add(cap);
  g.add(head);

  return g;
}

export class GardenBedView {
  public readonly id: number;
  public readonly group = new THREE.Group();
  public readonly hitMesh: THREE.Mesh;

  private readonly frameGroup = new THREE.Group();
  private readonly lockedGroup = new THREE.Group();
  private readonly soilMesh: THREE.Mesh;
  private readonly soilMat: THREE.MeshStandardMaterial;
  private readonly furrowsGroup = new THREE.Group();
  private readonly weedsGroup: THREE.Group;
  private readonly cropAnchor = new THREE.Group();
  private readonly sprinklerGroup: THREE.Group;
  private readonly readyHalo: THREE.Mesh;
  private readonly hybridHalo: THREE.Mesh;
  private readonly signSprite: THREE.Sprite;

  private lastStateKey = '';
  private currentStage = -1;
  private currentCropId: string | null = null;
  private currentBedState: BedState = 'locked';
  private hasSprinkler = false;
  private crossSparkTimer = 0;

  constructor(data: GardenBedData, position: THREE.Vector3) {
    this.id = data.id;
    this.group.position.copy(position);
    this.group.name = `bed_${data.id}`;

    // Built raised cedar frame
    const railGeoH = new THREE.BoxGeometry(BED_SIZE, 0.26, 0.13);
    const railGeoV = new THREE.BoxGeometry(0.13, 0.26, BED_SIZE - 0.24);
    const postGeo = new THREE.BoxGeometry(0.17, 0.34, 0.17);

    const north = new THREE.Mesh(railGeoH, woodMat);
    north.position.set(0, 0.13, -BED_SIZE / 2 + 0.065);
    north.castShadow = true;
    north.receiveShadow = true;
    const south = north.clone();
    south.position.z = BED_SIZE / 2 - 0.065;

    const west = new THREE.Mesh(railGeoV, woodMat);
    west.position.set(-BED_SIZE / 2 + 0.065, 0.13, 0);
    west.castShadow = true;
    west.receiveShadow = true;
    const east = west.clone();
    east.position.x = BED_SIZE / 2 - 0.065;

    this.frameGroup.add(north, south, west, east);

    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, woodDarkMat);
        post.position.set(sx * (BED_SIZE / 2 - 0.06), 0.17, sz * (BED_SIZE / 2 - 0.06));
        post.castShadow = true;
        this.frameGroup.add(post);
      }
    }
    this.group.add(this.frameGroup);

    // Locked stake plot outline
    const outline = new THREE.Mesh(new THREE.BoxGeometry(BED_SIZE - 0.08, 0.04, BED_SIZE - 0.08), lockedFrameMat);
    outline.position.y = 0.02;
    this.lockedGroup.add(outline);
    const stakeGeo = new THREE.CylinderGeometry(0.035, 0.045, 0.42, 6);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const st = new THREE.Mesh(stakeGeo, stakeMat);
        st.position.set(sx * 0.72, 0.21, sz * 0.72);
        st.castShadow = true;
        this.lockedGroup.add(st);
      }
    }
    this.group.add(this.lockedGroup);

    // Soil block
    this.soilMat = new THREE.MeshStandardMaterial({
      color: drySoilColor.clone(),
      roughness: 0.92,
      metalness: 0.0,
    });
    this.soilMesh = new THREE.Mesh(new THREE.BoxGeometry(SOIL_SIZE, 0.22, SOIL_SIZE), this.soilMat);
    this.soilMesh.position.y = 0.12;
    this.soilMesh.receiveShadow = true;
    this.frameGroup.add(this.soilMesh);

    // Tilled furrows
    const furrowGeo = new THREE.BoxGeometry(SOIL_SIZE - 0.12, 0.045, 0.14);
    for (let i = -2; i <= 2; i++) {
      const f = new THREE.Mesh(furrowGeo, this.soilMat);
      f.position.set(0, 0.24, i * 0.24);
      f.receiveShadow = true;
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

    // Copper sprinkler on corner
    this.sprinklerGroup = buildSprinkler();
    this.sprinklerGroup.position.set(-0.56, 0.23, -0.56);
    this.sprinklerGroup.visible = false;
    this.frameGroup.add(this.sprinklerGroup);

    // Golden harvest-ready ring halo
    this.readyHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.68, 0.82, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.readyHalo.rotation.x = -Math.PI / 2;
    this.readyHalo.position.y = 0.27;
    this.readyHalo.visible = false;
    this.frameGroup.add(this.readyHalo);

    // Cross-pollination sparkle ring
    this.hybridHalo = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.72, 24),
      new THREE.MeshBasicMaterial({
        color: 0xaad4ff,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.hybridHalo.rotation.x = -Math.PI / 2;
    this.hybridHalo.position.y = 0.285;
    this.group.add(this.hybridHalo);

    // Floating status badge sprite (canvas texture updated lightly)
    this.signSprite = this.createLockedSign();
    this.signSprite.position.set(0, 0.72, 0);
    this.signSprite.visible = false;
    this.group.add(this.signSprite);

    // Generous invisible hitbox for comfortable mobile tapping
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
    ctx.fillStyle = 'rgba(218, 200, 168, 0.92)';
    ctx.beginPath();
    ctx.roundRect(18, 10, 92, 44, 16);
    ctx.fill();
    ctx.strokeStyle = '#7c5331';
    ctx.lineWidth = 4.5;
    ctx.stroke();
    ctx.fillStyle = '#4f321b';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', 64, 33);
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthTest: true,
      toneMapped: false,
      color: 0xe6dac4,
    });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(0.58, 0.29, 1);
    return spr;
  }

  public sync(data: GardenBedData): void {
    this.currentBedState = data.state;
    this.hasSprinkler = data.hasSprinkler;
    this.crossSparkTimer = data.crossSparkTimer;

    const locked = data.state === 'locked';
    this.frameGroup.visible = !locked;
    this.lockedGroup.visible = locked;
    this.signSprite.visible = locked;

    this.weedsGroup.visible = data.state === 'overgrown';
    this.furrowsGroup.visible =
      data.state === 'tilled' || data.state === 'growing' || data.state === 'ready';
    this.sprinklerGroup.visible = !locked && data.hasSprinkler;
    this.readyHalo.visible = data.state === 'ready';

    // Update soil color & wetness sheen smoothly
    if (data.state === 'untilled' || data.state === 'overgrown') {
      this.soilMat.color.copy(untilledSoilColor);
      this.soilMat.roughness = 0.96;
    } else {
      this.soilMat.color.copy(drySoilColor).lerp(wetSoilColor, data.moisture * 0.95);
      if (data.fertility > 0.25) {
        this.soilMat.color.lerp(fertTintColor, data.fertility * 0.22);
      }
      this.soilMat.roughness = 0.92 - data.moisture * 0.52;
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
    const out = new THREE.Vector3();
    this.group.getWorldPosition(out);
    return out;
  }

  public getSprinklerWorldPos(): THREE.Vector3 {
    const out = new THREE.Vector3();
    this.sprinklerGroup.getWorldPosition(out);
    return out;
  }

  public update(elapsed: number, dt: number): number {
    // Gentle breeze sway for planted crops
    if (this.currentStage >= 1 && this.cropAnchor.visible) {
      const swayAmp = this.currentBedState === 'ready' ? 0.045 : 0.025;
      this.cropAnchor.rotation.z = Math.sin(elapsed * 1.9 + this.id * 0.7) * swayAmp;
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

    // Locked sign gentle bob
    if (this.signSprite.visible) {
      this.signSprite.position.y = 0.68 + Math.sin(elapsed * 2.5 + this.id) * 0.06;
    }

    // Sprinkler spinning
    if (this.hasSprinkler && this.sprinklerGroup.visible) {
      const spinner = this.sprinklerGroup.getObjectByName('spinner');
      if (spinner) {
        spinner.rotation.y += dt * 4.5;
        return spinner.rotation.y;
      }
    }
    return -1;
  }
}
