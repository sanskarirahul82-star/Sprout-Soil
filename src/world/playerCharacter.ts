import * as THREE from 'three';
import {
  CharacterModelLoader,
  buildFallbackHumanoidRig,
  type CharacterAnimState,
  type FallbackHumanoidRig,
  type LoadedCharacterHandle,
  type OutfitColorOverride,
} from './characterModelLoader';
import { createFlatToonMaterial, getBlobShadowMaterial } from './toonMaterials';

/**
 * Playable 3D character: Rowan.
 * Loads `./models/rowan.glb` via CharacterModelLoader (1.7m normalized, Idle/Walk/Run/Jump blending)
 * while seamlessly displaying the stylized 5.5-head humanoid fallback rig with painted face & sculpted hair.
 *
 * Local forward is +Z (so yaw = Math.PI faces north -Z, yaw = 0 faces south +Z).
 */
export class PlayerCharacter {
  public readonly group = new THREE.Group();
  public readonly position = new THREE.Vector3();
  public yaw = Math.PI;

  private readonly shadowDisc: THREE.Mesh;
  private readonly fallbackRig: FallbackHumanoidRig;
  private loadedModel: LoadedCharacterHandle | null = null;
  private disposed = false;

  private readonly lanternBulbMat: THREE.MeshToonMaterial;
  private readonly lanternGroup = new THREE.Group();
  private readonly umbrellaGroup = new THREE.Group();
  private umbrellaVisible = false;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private elapsed = 0;
  private stridePhase = 0;
  private smoothSpeedRatio = 0;
  private interactTimer = 0;
  private readonly interactDuration = 0.42;
  private jumpHeight = 0;
  private jumpVy = 0;
  private isAirborne = false;
  private landSquash = 0;
  private isSitting = false;
  private readonly bodyVisualScale = new THREE.Vector3(1, 1, 1);

  constructor() {
    this.group.name = 'player_rowan';

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    // Soft dark radial blob-shadow plane (fast shadowless grounding)
    this.shadowDisc = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(1.12, 1.12)),
      getBlobShadowMaterial()
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.032;
    this.group.add(this.shadowDisc);

    // Stylized 5.5-head humanoid rig (1.7m tall, painted face, sculpted hair)
    this.fallbackRig = buildFallbackHumanoidRig({
      skin: '#f6d5ba',
      hair: '#5c3b28',
      eyeColor: '#5a4332',
      blushColor: 'rgba(232, 138, 122, 0.32)',
      outfit: '#f7eed9',
      accent: '#c95c44',
      trousers: '#486688',
      boots: '#694025',
      hairStyle: 'messy_farm',
      scarf: true,
      hat: 'straw',
      hatColor: '#e6c572',
      rimColor: '#ffe6bd',
      heightScale: 1.0,
      slender: false,
    });
    this.group.add(this.fallbackRig.group);

    // Warm belt lantern (emissive bulb only for WebView 60 FPS)
    const ironMat = trackMat(createFlatToonMaterial('#3b322c'));
    this.lanternGroup.position.set(0.24, 0.88, 0.08);
    const lanternCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.052, 0.038, 7)), ironMat);
    lanternCap.position.y = 0.044;
    this.lanternBulbMat = trackMat(
      createFlatToonMaterial('#ffe6a3', { emissive: '#ffaa3d', emissiveIntensity: 0.2 })
    );
    const lanternGlass = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.036, 0.031, 0.072, 7)),
      this.lanternBulbMat
    );
    const lanternBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.036, 0.02, 7)), ironMat);
    lanternBase.position.y = -0.042;
    this.lanternGroup.add(lanternCap, lanternGlass, lanternBase);
    this.group.add(this.lanternGroup);

    // Shared Cozy Umbrella (shown automatically when walking together with Mei in rain/drizzle)
    const handleMat = trackMat(createFlatToonMaterial('#5c3d28'));
    const canopyMat = trackMat(
      createFlatToonMaterial('#e57a6e', { rimStrength: 0.28, rimColor: '#fff2e6' })
    );
    const ribTipMat = trackMat(createFlatToonMaterial('#fff0d4'));
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.48, 7)), handleMat);
    pole.position.y = 0.72;
    const canopy = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.18, 0.42, 12, 1, true)),
      canopyMat
    );
    canopy.material.side = THREE.DoubleSide;
    canopy.position.y = 1.38;
    const finial = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 7, 6)), ribTipMat);
    finial.position.y = 1.61;
    const rimRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.17, 0.018, 6, 18)), ribTipMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 1.18;
    this.umbrellaGroup.add(pole, canopy, finial, rimRing);
    // Offset slightly right-forward to shelter both Rowan and Mei side-by-side
    this.umbrellaGroup.position.set(0.36, 0.92, -0.05);
    this.umbrellaGroup.rotation.z = -0.08;
    this.umbrellaGroup.visible = false;
    this.group.add(this.umbrellaGroup);

    // Load optional drop-in GLB model asynchronously; seamlessly replaces fallback rig if present
    void CharacterModelLoader.loadCharacter({
      url: './models/rowan.glb',
      targetHeight: 1.7,
      rimColor: '#fff6e3',
      rimStrength: 0.2,
      colorTint: '#fffaf2',
    })
      .then((handle) => {
        if (this.disposed) {
          handle.dispose();
          return;
        }
        this.loadedModel = handle;
        this.fallbackRig.group.visible = false;
        this.group.add(handle.root);
        if (this.smoothSpeedRatio > 0.9) {
          handle.setAnimation('run', 1.0);
        } else if (this.smoothSpeedRatio > 0.08) {
          handle.setAnimation('walk', 0.9 + this.smoothSpeedRatio * 0.35);
        } else {
          handle.setAnimation('idle', 1);
        }
      })
      .catch(() => {
        // Stylized 5.5-head fallback rig stays active cleanly
      });
  }

  public setPose(x: number, y: number, z: number, yaw: number, jumpHeight = 0): void {
    const sx = Number.isFinite(x) ? x : this.position.x;
    const sy = Number.isFinite(y) ? y : this.position.y;
    const sz = Number.isFinite(z) ? z : this.position.z;
    const syaw = Number.isFinite(yaw) ? yaw : this.yaw;
    const sjump = Number.isFinite(jumpHeight) ? Math.max(0, jumpHeight) : 0;
    this.position.set(sx, sy, sz);
    this.yaw = syaw;
    this.jumpHeight = sjump;
    this.group.position.set(sx, sy, sz);
    this.group.rotation.y = syaw;
  }

  public setAirborne(airborne: boolean, vy: number, heightAboveGround: number): void {
    this.isAirborne = Boolean(airborne);
    this.jumpVy = Number.isFinite(vy) ? vy : 0;
    this.jumpHeight = Number.isFinite(heightAboveGround) ? Math.max(0, heightAboveGround) : 0;
  }

  public triggerLandSquash(): void {
    this.landSquash = 1.0;
  }

  public setSitting(sitting: boolean): void {
    this.isSitting = sitting;
  }

  public setOutfitColors(override: OutfitColorOverride): void {
    this.fallbackRig.setOutfitColors(override);
  }

  public setSharedUmbrella(visible: boolean): void {
    this.umbrellaVisible = visible;
    this.umbrellaGroup.visible = visible;
  }

  public triggerInteractAnim(): void {
    this.interactTimer = this.interactDuration;
    this.loadedModel?.setAnimation('interact', 1.2);
  }

  public update(dt: number, moveSpeed: number, maxSpeed: number, nightGlow: number): boolean {
    const safeDt = Math.min(dt, 0.08);
    this.elapsed += safeDt;

    const targetRatio =
      this.isSitting || maxSpeed <= 0.01 ? 0 : THREE.MathUtils.clamp(moveSpeed / maxSpeed, 0, 1.35);
    const blend = 1 - Math.exp(-12 * safeDt);
    this.smoothSpeedRatio += (targetRatio - this.smoothSpeedRatio) * blend;

    const moving = !this.isSitting && !this.isAirborne && moveSpeed > 0.3;
    const prevPhase = this.stridePhase;
    let stepped = false;

    if (moving || (!this.isAirborne && this.smoothSpeedRatio > 0.06)) {
      const freq = 6.2 + this.smoothSpeedRatio * 5.2;
      this.stridePhase += safeDt * freq;
      if (moving && Math.floor(prevPhase / Math.PI) !== Math.floor(this.stridePhase / Math.PI)) {
        stepped = true;
      }
    }

    const r = this.smoothSpeedRatio;
    const bounce = this.isAirborne ? 0 : Math.abs(Math.sin(this.stridePhase));

    // Squash & stretch during jump takeoff/air/landing
    if (this.landSquash > 0) {
      this.landSquash = Math.max(0, this.landSquash - safeDt * 5.8);
    }
    const airStretch = this.isAirborne ? THREE.MathUtils.clamp(this.jumpVy * 0.018, -0.07, 0.14) : 0;
    const squash = this.landSquash * 0.16;
    const scaleY = 1 + airStretch - squash;
    const scaleXZ = 1 / Math.sqrt(Math.max(0.75, scaleY));
    this.bodyVisualScale.set(scaleXZ, scaleY, scaleXZ);

    // Keep shadow disc firmly grounded while Rowan hops upward
    this.shadowDisc.position.y = 0.032;
    const shadowFade = THREE.MathUtils.clamp(1 - this.jumpHeight * 0.24, 0.45, 1.0);
    this.shadowDisc.scale.setScalar((1 - bounce * 0.08 * r) * shadowFade);

    if (this.interactTimer > 0) {
      this.interactTimer = Math.max(0, this.interactTimer - safeDt);
    }

    const bodyOffsetY = this.isSitting ? -0.26 : this.jumpHeight;
    const animState: CharacterAnimState = this.isAirborne
      ? 'jump'
      : moving || r > 0.12
        ? r > 0.88
          ? 'run'
          : 'walk'
        : 'idle';

    if (this.loadedModel) {
      if (this.interactTimer <= 0 || this.isAirborne || moving) {
        const ts =
          animState === 'run'
            ? THREE.MathUtils.clamp(0.9 + r * 0.25, 0.85, 1.4)
            : animState === 'walk'
              ? THREE.MathUtils.clamp(0.85 + r * 0.4, 0.75, 1.35)
              : 1.0;
        this.loadedModel.setAnimation(animState, ts);
      }
      this.loadedModel.update(safeDt);
      this.loadedModel.root.position.y = bodyOffsetY;
      this.loadedModel.root.scale.copy(this.bodyVisualScale);
      this.lanternGroup.position.y =
        0.88 + bodyOffsetY + bounce * 0.035 * r + Math.sin(this.elapsed * 2.2) * 0.01;
    } else {
      this.fallbackRig.update(safeDt, this.isAirborne ? 0 : r, this.elapsed, 0, animState);
      this.fallbackRig.group.position.y = bodyOffsetY;
      this.fallbackRig.group.scale.copy(this.bodyVisualScale);
      if (this.isSitting) {
        this.fallbackRig.bodyPivot.rotation.x = 0.05;
      } else if (this.interactTimer > 0 && !this.isAirborne) {
        const t = 1 - this.interactTimer / this.interactDuration;
        const reach = Math.sin(t * Math.PI);
        this.fallbackRig.rightArmPivot.rotation.x = -1.2 * reach;
        this.fallbackRig.bodyPivot.rotation.x += 0.1 * reach;
      } else if (this.umbrellaVisible) {
        // Hold right arm comfortably lifted for the shared umbrella
        this.fallbackRig.rightArmPivot.rotation.x = -0.95;
        this.fallbackRig.rightElbowPivot.rotation.x = -0.55;
      }
      this.lanternGroup.position.y = 0.88 + bodyOffsetY + bounce * 0.035 * r;
    }

    if (this.umbrellaVisible) {
      this.umbrellaGroup.position.y =
        0.92 + bodyOffsetY + bounce * 0.025 * r + Math.sin(this.elapsed * 2.4) * 0.012;
      this.umbrellaGroup.rotation.z = -0.08 + Math.sin(this.elapsed * 1.9) * 0.025;
    }

    // Warm lantern glow at dusk/night via emissive material only
    const glowFactor = THREE.MathUtils.clamp((nightGlow - 0.15) / 0.65, 0, 1);
    const flicker = 0.92 + Math.sin(this.elapsed * 7.5) * 0.08;
    this.lanternBulbMat.emissiveIntensity = 0.18 + glowFactor * 1.55 * flicker;

    return stepped;
  }

  public dispose(): void {
    this.disposed = true;
    this.loadedModel?.dispose();
    this.fallbackRig.dispose();
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
  }
}
