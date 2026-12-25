import * as THREE from 'three';
import {
  CharacterModelLoader,
  buildFallbackHumanoidRig,
  type FallbackHumanoidRig,
  type LoadedCharacterHandle,
} from './characterModelLoader';
import { createFlatToonMaterial, getBlobShadowMaterial } from './toonMaterials';

function createLanternHaloTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 232, 168, 0.92)');
  grad.addColorStop(0.35, 'rgba(255, 192, 92, 0.45)');
  grad.addColorStop(0.75, 'rgba(255, 146, 56, 0.10)');
  grad.addColorStop(1, 'rgba(255, 146, 56, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Playable 3D character: Rowan.
 * Loads `./models/rowan.glb` via CharacterModelLoader (GLTFLoader + AnimationMixer)
 * while displaying a proportioned articulated humanoid fallback rig until loaded
 * (or if the `.glb` is missing/unavailable).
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
  private readonly lanternHalo: THREE.Sprite;
  private readonly lanternHaloTex: THREE.CanvasTexture;
  private readonly lanternGroup = new THREE.Group();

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
      trackGeo(new THREE.PlaneGeometry(1.18, 1.18)),
      getBlobShadowMaterial()
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.032;
    this.group.add(this.shadowDisc);

    // Articulated low-poly humanoid fallback rig (immediately visible & animated)
    this.fallbackRig = buildFallbackHumanoidRig({
      skin: '#fbdcc4',
      hair: '#6d432b',
      outfit: '#fcf2de',
      accent: '#cf5640',
      trousers: '#4d7098',
      boots: '#7c4a28',
      hat: 'straw',
      hatColor: '#e8c670',
      rimColor: '#ffd9ad',
      heightScale: 1.0,
      broadShoulders: false,
    });
    this.group.add(this.fallbackRig.group);

    // Warm belt lantern (emissive bulb + additive halo sprite; no extra PointLight for WebView 60 FPS)
    const ironMat = trackMat(createFlatToonMaterial('#3b322c'));
    this.lanternGroup.position.set(0.34, 0.72, 0.08);
    const lanternCap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.056, 0.04, 7)), ironMat);
    lanternCap.position.y = 0.048;
    this.lanternBulbMat = trackMat(
      createFlatToonMaterial('#ffe6a3', { emissive: '#ffaa3d', emissiveIntensity: 0.2 })
    );
    const lanternGlass = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.038, 0.033, 0.076, 7)),
      this.lanternBulbMat
    );
    const lanternBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.038, 0.022, 7)), ironMat);
    lanternBase.position.y = -0.044;
    this.lanternGroup.add(lanternCap, lanternGlass, lanternBase);

    this.lanternHaloTex = createLanternHaloTexture();
    this.lanternHalo = new THREE.Sprite(
      trackMat(
        new THREE.SpriteMaterial({
          map: this.lanternHaloTex,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        })
      )
    );
    this.lanternHalo.scale.set(0.72, 0.72, 1);
    this.lanternGroup.add(this.lanternHalo);
    this.group.add(this.lanternGroup);

    // Load real rigged GLB model asynchronously; seamlessly replaces fallback rig on success
    void CharacterModelLoader.loadCharacter({
      url: './models/rowan.glb',
      targetHeight: 1.62,
      rimColor: '#ffe0b3',
      rimStrength: 0.26,
      colorTint: '#fff8ec',
    })
      .then((handle) => {
        if (this.disposed) {
          handle.dispose();
          return;
        }
        this.loadedModel = handle;
        this.fallbackRig.group.visible = false;
        this.group.add(handle.root);
        // Sync current movement animation immediately
        if (this.smoothSpeedRatio > 0.08) {
          handle.setAnimation('walk', 0.9 + this.smoothSpeedRatio * 0.45);
        } else {
          handle.setAnimation('idle', 1);
        }
      })
      .catch(() => {
        // Fallback articulated humanoid rig stays active cleanly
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

  public triggerInteractAnim(): void {
    this.interactTimer = this.interactDuration;
    this.loadedModel?.setAnimation('interact', 1.25);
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
      const freq = 6.2 + this.smoothSpeedRatio * 5.6;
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
    const squash = this.landSquash * 0.18;
    const scaleY = 1 + airStretch - squash;
    const scaleXZ = 1 / Math.sqrt(Math.max(0.7, scaleY));
    this.bodyVisualScale.set(scaleXZ, scaleY, scaleXZ);

    // Keep shadow disc firmly grounded while Rowan hops upward!
    this.shadowDisc.position.y = 0.032;
    const shadowFade = THREE.MathUtils.clamp(1 - this.jumpHeight * 0.24, 0.45, 1.0);
    this.shadowDisc.scale.setScalar((1 - bounce * 0.09 * r) * shadowFade);

    if (this.interactTimer > 0) {
      this.interactTimer = Math.max(0, this.interactTimer - safeDt);
    }

    const bodyOffsetY = this.isSitting ? -0.26 : this.jumpHeight;

    if (this.loadedModel) {
      if (this.isAirborne) {
        this.loadedModel.setAnimation('idle', 0.8);
      } else if (moving || r > 0.12) {
        this.loadedModel.setAnimation('walk', THREE.MathUtils.clamp(0.85 + r * 0.55, 0.75, 1.65));
      } else if (this.interactTimer <= 0) {
        this.loadedModel.setAnimation('idle', 1);
      }
      this.loadedModel.update(safeDt);
      this.loadedModel.root.position.y = bodyOffsetY;
      this.loadedModel.root.scale.copy(this.bodyVisualScale);
      // Gentle lantern bob synced to walk cycle or jump height
      this.lanternGroup.position.y =
        0.72 + bodyOffsetY + bounce * 0.04 * r + Math.sin(this.elapsed * 2.2) * 0.01;
    } else {
      this.fallbackRig.update(safeDt, this.isAirborne ? 0 : r, this.elapsed, 0);
      this.fallbackRig.group.position.y = bodyOffsetY;
      this.fallbackRig.group.scale.copy(this.bodyVisualScale);
      if (this.isAirborne) {
        // Cheerful hop pose: arms raised slightly, legs tucked!
        const tuck = THREE.MathUtils.clamp(this.jumpHeight * 0.9, 0, 0.65);
        this.fallbackRig.leftArmPivot.rotation.x = -0.85 * tuck;
        this.fallbackRig.rightArmPivot.rotation.x = -0.85 * tuck;
        this.fallbackRig.bodyPivot.rotation.x = -0.08 * tuck;
      } else if (this.isSitting) {
        this.fallbackRig.bodyPivot.rotation.x = 0.05;
      } else if (this.interactTimer > 0) {
        const t = 1 - this.interactTimer / this.interactDuration;
        const reach = Math.sin(t * Math.PI);
        this.fallbackRig.rightArmPivot.rotation.x = -1.3 * reach;
        this.fallbackRig.bodyPivot.rotation.x += 0.12 * reach;
      }
      this.lanternGroup.position.y = 0.72 + bodyOffsetY + bounce * 0.045 * r;
    }

    // Warm lantern glow at dusk/night via emissive material + soft halo sprite
    const glowFactor = THREE.MathUtils.clamp((nightGlow - 0.15) / 0.65, 0, 1);
    const flicker = 0.92 + Math.sin(this.elapsed * 7.5) * 0.08;
    this.lanternBulbMat.emissiveIntensity = 0.18 + glowFactor * 1.55 * flicker;
    const haloMat = this.lanternHalo.material as THREE.SpriteMaterial;
    haloMat.opacity = glowFactor * 0.78 * flicker;
    const haloScale = 0.6 + glowFactor * 0.42 * flicker;
    this.lanternHalo.scale.set(haloScale, haloScale, 1);

    return stepped;
  }

  public dispose(): void {
    this.disposed = true;
    this.loadedModel?.dispose();
    this.fallbackRig.dispose();
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
    this.lanternHaloTex.dispose();
  }
}
