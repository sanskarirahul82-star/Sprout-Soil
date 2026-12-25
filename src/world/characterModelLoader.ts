import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createFlatToonMaterial, getToonGradientMap } from './toonMaterials';

export type CharacterAnimState = 'idle' | 'walk' | 'run' | 'jump' | 'interact';

export type HairStyle =
  | 'wavy_bob'
  | 'messy_farm'
  | 'ponytail'
  | 'beret_bob'
  | 'short_neat'
  | 'classic';

export interface LoadCharacterOptions {
  /** Relative URL under public/models/, e.g. `./models/rowan.glb`. */
  url: string;
  /** Desired world-space height in meters (feet grounded at y = 0). Defaults to 1.7. */
  targetHeight?: number;
  /** Optional rotation offset around Y in radians to align forward with +Z. */
  facingOffsetY?: number;
  /** Optional subtle Fresnel rim highlight tint to match world lighting. */
  rimColor?: THREE.ColorRepresentation;
  /** Optional rim highlight intensity (0..1). */
  rimStrength?: number;
  /** Optional material color multiplier (keep near white to preserve GLB textures). */
  colorTint?: THREE.ColorRepresentation;
}

export interface LoadedCharacterHandle {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  hasIdle: boolean;
  hasWalk: boolean;
  hasRun: boolean;
  hasJump: boolean;
  hasInteract: boolean;
  setAnimation: (state: CharacterAnimState, timeScale?: number) => void;
  update: (dt: number) => void;
  getHeadBone: () => THREE.Object3D | null;
  dispose: () => void;
}

export interface FallbackHumanoidStyle {
  skin: string;
  hair: string;
  eyeColor?: string;
  blushColor?: string;
  outfit: string;
  accent: string;
  trousers: string;
  boots: string;
  skirt?: boolean;
  apron?: boolean;
  scarf?: boolean;
  hairStyle?: HairStyle;
  hat?: 'straw' | 'cap' | 'bonnet' | 'kerchief' | 'beret' | 'ribbon' | 'flower_pin' | 'none';
  hatColor?: string;
  rimColor?: string;
  heightScale?: number;
  broadShoulders?: boolean;
  slender?: boolean;
  beard?: boolean;
}

export interface OutfitColorOverride {
  outfit?: string;
  accent?: string;
  trousers?: string;
  boots?: string;
  hatColor?: string;
}

export interface FallbackHumanoidRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  chestPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightKneePivot: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  textures: THREE.Texture[];
  setOutfitColors: (override: OutfitColorOverride) => void;
  update: (
    dt: number,
    speedRatio: number,
    elapsed: number,
    phaseOffset?: number,
    animState?: CharacterAnimState
  ) => void;
  dispose: () => void;
}

function findClip(clips: THREE.AnimationClip[], patterns: string[]): THREE.AnimationClip | null {
  for (const pat of patterns) {
    const exact = clips.find((c) => c.name.toLowerCase() === pat);
    if (exact) return exact;
  }
  for (const pat of patterns) {
    const partial = clips.find((c) => c.name.toLowerCase().includes(pat));
    if (partial) return partial;
  }
  return null;
}

function convertToToonMaterial(
  src: THREE.Material,
  opts: LoadCharacterOptions,
  createdMaterials: THREE.Material[]
): THREE.Material {
  const std = src as THREE.MeshStandardMaterial & {
    map?: THREE.Texture | null;
    normalMap?: THREE.Texture | null;
  };
  const baseColor = opts.colorTint
    ? new THREE.Color(opts.colorTint)
    : std.color
      ? std.color.clone()
      : new THREE.Color('#ffffff');

  if (std.map) {
    std.map.colorSpace = THREE.SRGBColorSpace;
  }

  const mat = new THREE.MeshToonMaterial({
    color: baseColor,
    gradientMap: getToonGradientMap(),
    map: std.map ?? undefined,
    normalMap: std.normalMap ?? undefined,
    transparent: std.transparent ?? false,
    opacity: std.opacity ?? 1,
    alphaTest: std.alphaTest ?? 0,
    side: std.side ?? THREE.FrontSide,
    vertexColors: std.vertexColors ?? false,
  });

  const rimStrength = opts.rimStrength ?? 0.24;
  if (rimStrength > 0) {
    const rimColor = new THREE.Color(opts.rimColor ?? '#fff0cc');
    mat.customProgramCacheKey = () => 'sprout_char_toon_rim_v2';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rimColor };
      shader.uniforms.uRimStrength = { value: rimStrength };
      if (shader.fragmentShader.includes('#include <common>')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>
uniform vec3 uRimColor;
uniform float uRimStrength;`
        );
      }
      if (shader.fragmentShader.includes('#include <opaque_fragment>')) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `{
	vec3 _rimViewDir = normalize( vViewPosition );
	float _rimNdotV = clamp( dot( normal, _rimViewDir ), 0.0, 1.0 );
	float _rimBand = smoothstep( 0.56, 0.88, 1.0 - _rimNdotV );
	outgoingLight += uRimColor * ( _rimBand * uRimStrength );
}
#include <opaque_fragment>`
        );
      }
    };
  }

  createdMaterials.push(mat);
  return mat;
}

/**
 * Shared GLB character loader using Three.js GLTFLoader + SkeletonUtils + AnimationMixer.
 *
 * - Probes whether a real binary `.glb` exists (ignoring SPA HTML fallbacks).
 * - Caches raw GLTF assets and missing URLs so characters never refetch or spam 404s.
 * - Normalizes any dropped-in `.glb` to `1.7` world units tall, grounds feet at `y = 0`.
 * - Preserves textures with a warm cel-shaded `MeshToonMaterial` + gradient map + rim light.
 * - Smoothly cross-fades `Idle`, `Walk`, `Run`, `Jump`, and optional `Interact` clips.
 */
export class CharacterModelLoader {
  private static readonly loader = new GLTFLoader();
  private static readonly cache = new Map<string, Promise<GLTF>>();
  private static readonly availabilityCache = new Map<string, Promise<boolean>>();

  private static isBinaryModelAvailable(url: string): Promise<boolean> {
    const existing = this.availabilityCache.get(url);
    if (existing) return existing;

    const check = (async () => {
      try {
        const res = await fetch(url, { method: 'HEAD' });
        if (!res.ok) return false;
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        // Vite dev/preview SPA fallback returns text/html for missing public files
        if (ct.includes('text/html') || ct.includes('application/json')) {
          return false;
        }
        return true;
      } catch {
        return false;
      }
    })();

    this.availabilityCache.set(url, check);
    return check;
  }

  public static loadGltf(url: string): Promise<GLTF> {
    const existing = this.cache.get(url);
    if (existing) return existing;

    const promise = (async () => {
      const ok = await this.isBinaryModelAvailable(url);
      if (!ok) {
        throw new Error(`Optional GLB not present: ${url}`);
      }
      return new Promise<GLTF>((resolve, reject) => {
        this.loader.load(
          url,
          (gltf) => resolve(gltf),
          undefined,
          (err) => {
            this.cache.delete(url);
            reject(err);
          }
        );
      });
    })();

    this.cache.set(url, promise);
    return promise;
  }

  public static async loadCharacter(opts: LoadCharacterOptions): Promise<LoadedCharacterHandle> {
    const gltf = await this.loadGltf(opts.url);
    const cloned = SkeletonUtils.clone(gltf.scene) as THREE.Group;
    const createdMaterials: THREE.Material[] = [];

    let headBone: THREE.Object3D | null = null;
    cloned.traverse((obj) => {
      const lower = obj.name.toLowerCase();
      if (!headBone && (lower === 'head' || lower.endsWith('_head') || lower.includes('headbone'))) {
        headBone = obj;
      }

      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          mesh.frustumCulled = false;
        }
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) =>
            convertToToonMaterial(m, opts, createdMaterials)
          );
        } else if (mesh.material) {
          mesh.material = convertToToonMaterial(mesh.material, opts, createdMaterials);
        }
      }
    });

    const wrapper = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(cloned);

    if (opts.facingOffsetY) {
      cloned.rotation.y = opts.facingOffsetY;
    }

    // Normalize any dropped-in .glb to targetHeight (default 1.7m) and ground feet at y = 0
    wrapper.add(inner);
    wrapper.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner);
    const size = new THREE.Vector3();
    box.getSize(size);
    const rawHeight = Math.max(0.05, size.y);
    const targetHeight = opts.targetHeight ?? 1.7;
    const scale = targetHeight / rawHeight;
    inner.scale.setScalar(scale);

    wrapper.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(inner);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    inner.position.set(-center.x, -scaledBox.min.y, -center.z);

    const mixer = new THREE.AnimationMixer(cloned);
    const idleClip = findClip(gltf.animations, ['idle', 'idle_neutral', 'standing', 'breath', 'static']);
    const walkClip = findClip(gltf.animations, ['walk', 'walking', 'stride']);
    const runClip = findClip(gltf.animations, ['run', 'running', 'sprint', 'jog']);
    const jumpClip = findClip(gltf.animations, ['jump', 'jumping', 'hop', 'fall', 'air']);
    const interactClip = findClip(gltf.animations, [
      'interact-right',
      'interact',
      'pick-up',
      'emote-yes',
      'wave',
      'action',
    ]);

    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const runAction = runClip ? mixer.clipAction(runClip) : null;
    const jumpAction = jumpClip ? mixer.clipAction(jumpClip) : null;
    const interactAction = interactClip ? mixer.clipAction(interactClip) : null;

    if (idleAction) {
      idleAction.setLoop(THREE.LoopRepeat, Infinity);
      idleAction.enabled = true;
      idleAction.play();
    }
    if (walkAction) {
      walkAction.setLoop(THREE.LoopRepeat, Infinity);
      walkAction.enabled = true;
      if (!idleAction) walkAction.play();
    }
    if (runAction) {
      runAction.setLoop(THREE.LoopRepeat, Infinity);
      runAction.enabled = true;
    }
    if (jumpAction) {
      jumpAction.setLoop(THREE.LoopOnce, 1);
      jumpAction.clampWhenFinished = true;
      jumpAction.enabled = true;
    }
    if (interactAction) {
      interactAction.setLoop(THREE.LoopOnce, 1);
      interactAction.clampWhenFinished = false;
      interactAction.enabled = true;
    }

    let currentState: CharacterAnimState = 'idle';
    let currentAction: THREE.AnimationAction | null = idleAction ?? walkAction ?? runAction;

    const fadeTo = (next: THREE.AnimationAction | null, fadeSec: number, timeScale = 1): void => {
      if (!next) return;
      next.timeScale = timeScale;
      if (next === currentAction) {
        if (!next.isRunning()) next.reset().play();
        return;
      }
      next.reset().setEffectiveWeight(1).fadeIn(fadeSec).play();
      if (currentAction && currentAction !== next) {
        currentAction.fadeOut(fadeSec);
      }
      currentAction = next;
    };

    const setAnimation = (state: CharacterAnimState, timeScale = 1): void => {
      if (state === 'interact' && interactAction) {
        currentState = 'interact';
        interactAction.reset().setEffectiveWeight(1);
        interactAction.timeScale = timeScale || 1.2;
        interactAction.fadeIn(0.1).play();
        if (currentAction && currentAction !== interactAction) {
          currentAction.fadeOut(0.1);
        }
        currentAction = interactAction;
        return;
      }

      if (currentState === 'interact' && interactAction?.isRunning()) {
        if (state === 'idle') return;
      }

      if (state === 'jump') {
        currentState = 'jump';
        if (jumpAction) {
          fadeTo(jumpAction, 0.1, timeScale);
        } else if (idleAction) {
          fadeTo(idleAction, 0.15, 0.8);
        }
        return;
      }

      if (state === 'run') {
        currentState = 'run';
        if (runAction) {
          fadeTo(runAction, 0.16, timeScale);
        } else if (walkAction) {
          fadeTo(walkAction, 0.16, Math.max(1.25, timeScale * 1.25));
        } else if (idleAction) {
          fadeTo(idleAction, 0.2, timeScale);
        }
        return;
      }

      if (state === 'walk') {
        currentState = 'walk';
        if (walkAction) {
          fadeTo(walkAction, 0.18, timeScale);
        } else if (runAction) {
          fadeTo(runAction, 0.18, Math.min(0.85, timeScale * 0.8));
        } else if (idleAction) {
          fadeTo(idleAction, 0.2, timeScale);
        }
        return;
      }

      currentState = 'idle';
      if (idleAction) {
        fadeTo(idleAction, 0.22, timeScale);
      } else if (walkAction) {
        fadeTo(walkAction, 0.22, 0.15);
      }
    };

    mixer.addEventListener('finished', (e) => {
      if (e.action === interactAction) {
        currentState = 'idle';
        fadeTo(idleAction, 0.2, 1);
      }
    });

    return {
      root: wrapper,
      mixer,
      hasIdle: Boolean(idleAction),
      hasWalk: Boolean(walkAction),
      hasRun: Boolean(runAction),
      hasJump: Boolean(jumpAction),
      hasInteract: Boolean(interactAction),
      setAnimation,
      update: (dt: number) => {
        mixer.update(Math.min(dt, 0.08));
      },
      getHeadBone: () => headBone,
      dispose: () => {
        mixer.stopAllAction();
        mixer.uncacheRoot(cloned);
        for (let i = 0; i < createdMaterials.length; i++) {
          createdMaterials[i].dispose();
        }
      },
    };
  }
}

/**
 * Generates a warm painted facial texture mapped onto the front of the stylized head.
 * Features soft blush gradients, expressive storybook eyes with catchlights, delicate brows,
 * a subtle warm nose shadow, and a gentle smile (no flat white circle glasses).
 */
function createFaceCanvasTexture(
  skinHex: string,
  eyeHex: string,
  blushHex: string,
  hairHex: string,
  beard?: boolean
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Warm base skin fill
  ctx.fillStyle = skinHex;
  ctx.fillRect(0, 0, size, size);

  // Subtle forehead & chin warm shading gradient
  const faceGrad = ctx.createRadialGradient(size * 0.5, size * 0.48, 22, size * 0.5, size * 0.5, size * 0.55);
  faceGrad.addColorStop(0, 'rgba(255, 248, 240, 0.16)');
  faceGrad.addColorStop(0.75, 'rgba(210, 150, 120, 0.0)');
  faceGrad.addColorStop(1, 'rgba(170, 105, 82, 0.18)');
  ctx.fillStyle = faceGrad;
  ctx.fillRect(0, 0, size, size);

  // Soft rosy peach cheek blush
  const drawBlush = (cx: number, cy: number): void => {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 26);
    g.addColorStop(0, blushHex);
    g.addColorStop(1, 'rgba(244, 148, 138, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 26, 15, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawBlush(78, 148);
  drawBlush(178, 148);

  // Optional neat beard/stubble hint (e.g. Barnaby)
  if (beard) {
    ctx.fillStyle = hairHex;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(64, 165);
    ctx.quadraticCurveTo(128, 238, 192, 165);
    ctx.quadraticCurveTo(175, 200, 128, 204);
    ctx.quadraticCurveTo(81, 200, 64, 165);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Expressive stylized eyes
  const drawEye = (cx: number, cy: number, side: -1 | 1): void => {
    // Soft sclera oval
    ctx.fillStyle = '#fffcf8';
    ctx.beginPath();
    ctx.ellipse(cx, cy, 18, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    // Warm iris
    ctx.fillStyle = eyeHex;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1.5, 12.5, 15.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lower warm iris glow highlight
    const irisGrad = ctx.createRadialGradient(cx, cy + 9, 1, cx, cy + 6, 14);
    irisGrad.addColorStop(0, 'rgba(255, 236, 198, 0.55)');
    irisGrad.addColorStop(1, 'rgba(255, 236, 198, 0)');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 11, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Dark pupil
    ctx.fillStyle = '#1f1613';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1.5, 7.2, 9.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash line (gentle curve)
    ctx.strokeStyle = '#2d1e19';
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 19, cy - 4 + (side === -1 ? 2 : 0));
    ctx.quadraticCurveTo(cx, cy - 22, cx + 19, cy - 4 + (side === 1 ? 2 : 0));
    ctx.stroke();

    // Subtle crisp catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 5.5, cy + 6, 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Delicate arched eyebrow
    ctx.strokeStyle = hairHex;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy - 28);
    ctx.quadraticCurveTo(cx, cy - 35, cx + 16, cy - 27);
    ctx.stroke();
  };
  drawEye(88, 120, -1);
  drawEye(168, 120, 1);

  // Subtle nose shadow
  ctx.fillStyle = 'rgba(168, 105, 82, 0.34)';
  ctx.beginPath();
  ctx.ellipse(128, 146, 5.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm gentle smile
  ctx.strokeStyle = beard ? '#42251d' : '#b8685a';
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(111, 169);
  ctx.quadraticCurveTo(128, 181, 145, 169);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Clean, properly proportioned stylized 3D humanoid fallback rig (~5.5 heads tall, 1.7m height).
 *
 * - Natural slender torso, tapered waist, contoured shoulders.
 * - Multi-segment tapered legs & arms with elbow/knee pivots and grounded boots/shoes (feet at y = 0).
 * - Sculpted multi-part hair (layered bangs, side locks, ponytail/bob) and optional hats/ribbons.
 * - Warm painted canvas facial texture (soft eyes, brows, blush, gentle smile; no flat white circle glasses).
 * - Supports live outfit recoloring for Couple Outfits.
 */
export function buildFallbackHumanoidRig(style: FallbackHumanoidStyle): FallbackHumanoidRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const rimColor = style.rimColor ?? '#fff0d6';
  const skinMat = trackMat(createFlatToonMaterial(style.skin, { rimStrength: 0.14, rimColor }));
  const hairMat = trackMat(createFlatToonMaterial(style.hair, { rimStrength: 0.2, rimColor }));
  const outfitMat = trackMat(createFlatToonMaterial(style.outfit, { rimStrength: 0.18, rimColor }));
  const accentMat = trackMat(createFlatToonMaterial(style.accent, { rimStrength: 0.16, rimColor }));
  const trouserMat = trackMat(createFlatToonMaterial(style.trousers, { rimStrength: 0.12, rimColor }));
  const bootMat = trackMat(createFlatToonMaterial(style.boots, { rimStrength: 0.14, rimColor }));
  const hatMat = trackMat(
    createFlatToonMaterial(style.hatColor ?? style.accent, { rimStrength: 0.22, rimColor })
  );

  // Warm painted face texture applied to a slightly curved front-facing decal cap on the head
  const faceTex = trackTex(
    createFaceCanvasTexture(
      style.skin,
      style.eyeColor ?? '#4a3529',
      style.blushColor ?? 'rgba(240, 146, 134, 0.42)',
      style.hair,
      style.beard
    )
  );
  const faceMat = trackMat(
    new THREE.MeshToonMaterial({
      color: '#ffffff',
      map: faceTex,
      gradientMap: getToonGradientMap(),
    })
  );

  const isBroad = Boolean(style.broadShoulders);
  const isSlender = style.slender !== false && !isBroad;
  const shoulderHalfW = isBroad ? 0.205 : isSlender ? 0.155 : 0.172;
  const hipHalfX = isSlender ? 0.082 : 0.09;

  // ---------- Legs (hips at y = 0.84, knee at y = 0.44, feet flush at y = 0.0) ----------
  const leftLegPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  const leftKneePivot = new THREE.Group();
  const rightKneePivot = new THREE.Group();

  const thighGeo = trackGeo(new THREE.CylinderGeometry(isSlender ? 0.068 : 0.074, 0.052, 0.39, 10));
  const kneeGeo = trackGeo(new THREE.SphereGeometry(0.05, 8, 7));
  const calfGeo = trackGeo(new THREE.CylinderGeometry(0.05, 0.036, 0.36, 10));
  const bootShaftGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.039, 0.09, 10));
  const bootToeGeo = trackGeo(new THREE.CapsuleGeometry(0.036, 0.088, 5, 8));
  const bootSoleGeo = trackGeo(new THREE.CylinderGeometry(0.044, 0.046, 0.022, 10));

  const buildLeg = (hipPivot: THREE.Group, kneePivot: THREE.Group, x: number): void => {
    hipPivot.position.set(x, 0.84, 0);
    const thigh = new THREE.Mesh(thighGeo, trouserMat);
    thigh.position.y = -0.2;
    const knee = new THREE.Mesh(kneeGeo, trouserMat);
    knee.position.y = -0.4;
    hipPivot.add(thigh, knee);

    kneePivot.position.set(0, -0.4, 0);
    const calf = new THREE.Mesh(calfGeo, trouserMat);
    calf.position.y = -0.18;
    const bootShaft = new THREE.Mesh(bootShaftGeo, bootMat);
    bootShaft.position.y = -0.355;

    // Rounded boot vamp grounded strictly at y = -0.44 relative to knee (= 0.0 world Y)
    const toe = new THREE.Mesh(bootToeGeo, bootMat);
    toe.rotation.x = Math.PI / 2;
    toe.position.set(0, -0.402, 0.042);
    toe.scale.set(1.02, 1.0, 0.82);

    const sole = new THREE.Mesh(bootSoleGeo, bootMat);
    sole.position.set(0, -0.429, 0.025);
    sole.scale.set(1.02, 1, 1.68);

    kneePivot.add(calf, bootShaft, toe, sole);
    hipPivot.add(kneePivot);
    group.add(hipPivot);
  };
  buildLeg(leftLegPivot, leftKneePivot, -hipHalfX);
  buildLeg(rightLegPivot, rightKneePivot, hipHalfX);

  // ---------- Pelvis / Torso (5.5-head natural slender silhouette) ----------
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.84;
  group.add(bodyPivot);

  const pelvis = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(isSlender ? 0.115 : 0.132, isSlender ? 0.132 : 0.138, 0.15, 12)),
    style.skirt ? outfitMat : trouserMat
  );
  pelvis.scale.set(1.04, 1.0, 0.72);
  pelvis.position.y = 0.055;
  bodyPivot.add(pelvis);

  if (style.skirt) {
    // Soft flared midi/cozy skirt over legs
    const skirtGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.245, 0.34, 14, 1, false));
    const skirt = new THREE.Mesh(skirtGeo, outfitMat);
    skirt.scale.set(1.02, 1, 0.82);
    skirt.position.y = -0.07;
    bodyPivot.add(skirt);

    const hem = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.24, 0.012, 6, 18)),
      accentMat
    );
    hem.rotation.x = Math.PI / 2;
    hem.scale.set(1.02, 0.82, 1);
    hem.position.y = -0.23;
    bodyPivot.add(hem);
  }

  // Upper torso / chest pivot for natural breathing & gentle turn
  const chestPivot = new THREE.Group();
  chestPivot.position.y = 0.12;
  bodyPivot.add(chestPivot);

  // Sculpted waist-to-shoulder Lathe torso
  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(isSlender ? 0.11 : 0.128, 0.0),
    new THREE.Vector2(isSlender ? 0.104 : 0.122, 0.09),
    new THREE.Vector2(isBroad ? 0.168 : isSlender ? 0.138 : 0.148, 0.28),
    new THREE.Vector2(isBroad ? 0.162 : isSlender ? 0.13 : 0.14, 0.37),
    new THREE.Vector2(0.072, 0.41),
    new THREE.Vector2(0.0, 0.415),
  ];
  const chestMesh = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(torsoPts, 14)), outfitMat);
  chestMesh.scale.set(1.08, 1.0, 0.72);
  chestPivot.add(chestMesh);

  // Belt / sash accent at waist
  const belt = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(isSlender ? 0.116 : 0.133, isSlender ? 0.118 : 0.135, 0.042, 12)),
    style.skirt ? accentMat : bootMat
  );
  belt.scale.set(1.08, 1, 0.73);
  belt.position.y = 0.025;
  chestPivot.add(belt);

  if (style.apron) {
    const apronFront = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 0.24, 0.022)),
      accentMat
    );
    apronFront.position.set(0, 0.14, 0.098);
    chestPivot.add(apronFront);
    const apronSkirt = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.2, 0.2, 0.02)),
      accentMat
    );
    apronSkirt.position.set(0, -0.07, 0.115);
    apronSkirt.rotation.x = -0.18;
    chestPivot.add(apronSkirt);
  }

  // Collar / scarf accent
  const collar = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.088, style.scarf ? 0.032 : 0.022, 8, 14)),
    accentMat
  );
  collar.rotation.x = Math.PI / 2;
  collar.scale.set(1.12, 0.88, 1);
  collar.position.y = 0.39;
  chestPivot.add(collar);

  if (style.scarf) {
    const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.18, 0.022)), accentMat);
    tail.position.set(0.075, 0.29, 0.11);
    tail.rotation.z = -0.22;
    tail.rotation.x = -0.12;
    chestPivot.add(tail);
  }

  // ---------- Slender Tapered Arms with Elbows & Sculpted Hands ----------
  const leftArmPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  const leftElbowPivot = new THREE.Group();
  const rightElbowPivot = new THREE.Group();

  const shoulderGeo = trackGeo(new THREE.SphereGeometry(isBroad ? 0.06 : 0.052, 9, 8));
  const upperArmGeo = trackGeo(
    new THREE.CylinderGeometry(isBroad ? 0.048 : 0.041, isBroad ? 0.041 : 0.035, 0.24, 9)
  );
  const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.028, 0.23, 9));
  const cuffGeo = trackGeo(new THREE.TorusGeometry(0.031, 0.008, 6, 10));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.032, 8, 7));

  const buildArm = (shoulderPivot: THREE.Group, elbowPivot: THREE.Group, side: -1 | 1): void => {
    shoulderPivot.position.set(side * shoulderHalfW, 0.35, 0);
    const shoulder = new THREE.Mesh(shoulderGeo, outfitMat);
    const upperArm = new THREE.Mesh(upperArmGeo, outfitMat);
    upperArm.position.set(side * 0.012, -0.12, 0);
    upperArm.rotation.z = side * 0.08;
    shoulderPivot.add(shoulder, upperArm);

    elbowPivot.position.set(side * 0.022, -0.24, 0);
    const forearm = new THREE.Mesh(forearmGeo, outfitMat);
    forearm.position.set(side * 0.006, -0.115, 0.01);
    const cuff = new THREE.Mesh(cuffGeo, accentMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(side * 0.01, -0.22, 0.018);
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.scale.set(0.85, 1.15, 0.78);
    hand.position.set(side * 0.012, -0.258, 0.02);
    elbowPivot.add(forearm, cuff, hand);
    shoulderPivot.add(elbowPivot);
    chestPivot.add(shoulderPivot);
  };
  buildArm(leftArmPivot, leftElbowPivot, -1);
  buildArm(rightArmPivot, rightElbowPivot, 1);

  // ---------- Slender Neck & Proportioned Head (~5.5 heads tall -> ~0.305m head) ----------
  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.041, 0.048, 0.095, 10)), skinMat);
  neck.position.y = 0.435;
  chestPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.465; // world y = 0.84 + 0.12 + 0.465 = 1.425
  chestPivot.add(headPivot);

  // Main head sphere (center at 1.425 + 0.135 = 1.56, top ~1.70m)
  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.148, 16, 14)), skinMat);
  head.position.y = 0.135;
  head.scale.set(0.94, 1.03, 0.94);
  headPivot.add(head);

  // Small rounded ears
  const earGeo = trackGeo(new THREE.SphereGeometry(0.028, 7, 6));
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.position.set(side * 0.138, 0.128, -0.008);
    ear.scale.set(0.55, 1.05, 0.8);
    headPivot.add(ear);
  }

  // Curved front face patch mapped with warm painted facial texture (faces +Z cleanly)
  const faceCap = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.15, 16, 12, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.24, Math.PI * 0.52)),
    faceMat
  );
  // Rotate so phi center (0) faces +Z instead of +X
  faceCap.rotation.y = Math.PI / 2;
  faceCap.position.y = 0.135;
  faceCap.scale.set(0.94, 1.03, 0.94);
  headPivot.add(faceCap);

  // ---------- Sculpted Multi-Part Hair ----------
  const hairStyle = style.hairStyle ?? 'classic';
  const crown = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.16, 14, 11, 0, Math.PI * 2, 0, Math.PI * 0.6)),
    hairMat
  );
  crown.position.set(0, 0.15, -0.014);
  crown.scale.set(0.96, 1.05, 0.98);
  crown.rotation.x = -0.22;
  headPivot.add(crown);

  // Layered bangs framing the forehead
  const bangGeo = trackGeo(new THREE.CapsuleGeometry(0.026, 0.068, 4, 7));
  const bangCount = hairStyle === 'short_neat' ? 3 : 4;
  for (let i = 0; i < bangCount; i++) {
    const frac = (i / (bangCount - 1)) - 0.5;
    const bang = new THREE.Mesh(bangGeo, hairMat);
    bang.position.set(frac * 0.145, 0.232 - Math.abs(frac) * 0.016, 0.118 - Math.abs(frac) * 0.03);
    bang.rotation.z = frac * -0.45 + 0.15;
    bang.rotation.x = 0.28;
    headPivot.add(bang);
  }

  // Cheek-framing side locks for wavy_bob, beret_bob, ponytail
  if (hairStyle === 'wavy_bob' || hairStyle === 'beret_bob' || hairStyle === 'ponytail') {
    const lockGeo = trackGeo(new THREE.CapsuleGeometry(0.032, hairStyle === 'wavy_bob' ? 0.15 : 0.11, 5, 8));
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(lockGeo, hairMat);
      lock.position.set(side * 0.128, hairStyle === 'wavy_bob' ? 0.075 : 0.1, 0.048);
      lock.rotation.z = side * 0.1;
      lock.rotation.x = 0.08;
      headPivot.add(lock);
    }
  }

  if (hairStyle === 'wavy_bob') {
    // Soft fuller nape hair
    const backBob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 12, 10)), hairMat);
    backBob.position.set(0, 0.085, -0.075);
    backBob.scale.set(1.06, 1.12, 0.85);
    headPivot.add(backBob);
  } else if (hairStyle === 'ponytail') {
    const tailBase = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.068, 9, 8)), hairMat);
    tailBase.position.set(0, 0.19, -0.16);
    const tailTie = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.042, 0.014, 6, 10)), accentMat);
    tailTie.position.set(0, 0.19, -0.15);
    tailTie.rotation.x = 0.4;
    const tailStrand = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.048, 0.22, 5, 8)), hairMat);
    tailStrand.position.set(0, 0.08, -0.2);
    tailStrand.rotation.x = 0.28;
    headPivot.add(tailBase, tailTie, tailStrand);
  } else if (hairStyle === 'messy_farm') {
    const tuftGeo = trackGeo(new THREE.ConeGeometry(0.042, 0.1, 7));
    const tuftSpecs: Array<[number, number, number, number]> = [
      [-0.08, 0.275, -0.04, 0.45],
      [0.06, 0.285, -0.05, -0.35],
      [0.0, 0.27, -0.1, -0.1],
    ];
    for (const [tx, ty, tz, rz] of tuftSpecs) {
      const tuft = new THREE.Mesh(tuftGeo, hairMat);
      tuft.position.set(tx, ty, tz);
      tuft.rotation.z = rz;
      tuft.rotation.x = -0.3;
      headPivot.add(tuft);
    }
  } else if (hairStyle === 'beret_bob') {
    const nape = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.132, 10, 8)), hairMat);
    nape.position.set(0, 0.09, -0.07);
    nape.scale.set(1.08, 0.85, 0.78);
    headPivot.add(nape);
  }

  // ---------- Stylized Hats & Hair Accessories ----------
  if (style.hat === 'straw') {
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.305, 0.022, 18)), hatMat);
    brim.position.set(0, 0.255, 0);
    brim.rotation.x = -0.06;
    const crownHat = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.135, 0.158, 0.095, 16)), hatMat);
    crownHat.position.set(0, 0.3, 0);
    crownHat.rotation.x = -0.06;
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.154, 0.16, 0.024, 16)), accentMat);
    band.position.set(0, 0.27, 0);
    band.rotation.x = -0.06;
    headPivot.add(brim, crownHat, band);
  } else if (style.hat === 'cap') {
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.166, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)),
      hatMat
    );
    dome.position.set(0, 0.18, -0.01);
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.135, 0.018, 12)), hatMat);
    brim.scale.set(1.0, 1.0, 0.75);
    brim.position.set(0, 0.185, 0.145);
    brim.rotation.x = 0.12;
    headPivot.add(dome, brim);
  } else if (style.hat === 'beret') {
    const beret = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.145, 0.072, 16)), hatMat);
    beret.position.set(0.025, 0.285, -0.01);
    beret.rotation.z = -0.2;
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.014, 0.04, 6)), hatMat);
    stem.position.set(0.04, 0.33, -0.01);
    headPivot.add(beret, stem);
  } else if (style.hat === 'flower_pin') {
    const petalGeo = trackGeo(new THREE.SphereGeometry(0.022, 6, 6));
    const flowerGrp = new THREE.Group();
    flowerGrp.position.set(-0.125, 0.225, 0.06);
    flowerGrp.rotation.z = 0.35;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = new THREE.Mesh(petalGeo, accentMat);
      p.position.set(Math.cos(a) * 0.028, Math.sin(a) * 0.028, 0);
      p.scale.set(1, 1, 0.5);
      flowerGrp.add(p);
    }
    const center = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.016, 6, 6)), hatMat);
    flowerGrp.add(center);
    headPivot.add(flowerGrp);
  } else if (style.hat === 'ribbon') {
    const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.158, 0.018, 6, 16, Math.PI)), hatMat);
    band.position.set(0, 0.205, 0.0);
    band.rotation.z = 0;
    const bowL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 7, 6)), hatMat);
    bowL.position.set(-0.04, 0.31, 0.03);
    bowL.scale.set(1.2, 0.65, 0.55);
    const bowR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 7, 6)), hatMat);
    bowR.position.set(0.04, 0.31, 0.03);
    bowR.scale.set(1.2, 0.65, 0.55);
    headPivot.add(band, bowL, bowR);
  } else if (style.hat === 'bonnet' || style.hat === 'kerchief') {
    const wrap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.168, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56)),
      hatMat
    );
    wrap.position.set(0, 0.17, -0.018);
    headPivot.add(wrap);
  }

  if (style.heightScale && style.heightScale !== 1) {
    group.scale.setScalar(style.heightScale);
  }

  const setOutfitColors = (override: OutfitColorOverride): void => {
    if (override.outfit) outfitMat.color.set(override.outfit);
    if (override.accent) accentMat.color.set(override.accent);
    if (override.trousers) trouserMat.color.set(override.trousers);
    if (override.boots) bootMat.color.set(override.boots);
    if (override.hatColor) hatMat.color.set(override.hatColor);
  };

  let stridePhase = 0;
  const update = (
    dt: number,
    speedRatio: number,
    elapsed: number,
    phaseOffset = 0,
    animState?: CharacterAnimState
  ): void => {
    const safeDt = Math.min(dt, 0.08);
    const r = THREE.MathUtils.clamp(speedRatio, 0, 1.4);
    const effectiveState: CharacterAnimState =
      animState ?? (r > 0.95 ? 'run' : r > 0.06 ? 'walk' : 'idle');

    if (effectiveState === 'walk' || effectiveState === 'run') {
      stridePhase += safeDt * (effectiveState === 'run' ? 11.2 : 6.4 + r * 4.2);
    }
    const swing = Math.sin(stridePhase + phaseOffset);
    const bounce = Math.abs(swing);
    const breath = Math.sin(elapsed * 2.1 + phaseOffset);

    if (effectiveState === 'jump') {
      leftLegPivot.rotation.x = -0.35;
      rightLegPivot.rotation.x = 0.25;
      leftKneePivot.rotation.x = 0.55;
      rightKneePivot.rotation.x = 0.45;
      leftArmPivot.rotation.x = -0.68;
      rightArmPivot.rotation.x = -0.68;
      leftElbowPivot.rotation.x = -0.35;
      rightElbowPivot.rotation.x = -0.35;
      bodyPivot.position.y = 0.86;
      bodyPivot.rotation.x = -0.06;
      chestPivot.rotation.y = 0;
      headPivot.rotation.y = 0;
      return;
    }

    const amp = Math.min(1.15, effectiveState === 'run' ? Math.max(0.85, r) : r);
    const legSwing = effectiveState === 'run' ? 0.72 : 0.52;
    const armSwing = effectiveState === 'run' ? 0.75 : 0.48;

    leftLegPivot.rotation.x = swing * legSwing * amp;
    rightLegPivot.rotation.x = -swing * legSwing * amp;
    leftKneePivot.rotation.x = Math.max(0, -swing) * (effectiveState === 'run' ? 0.85 : 0.5) * amp;
    rightKneePivot.rotation.x = Math.max(0, swing) * (effectiveState === 'run' ? 0.85 : 0.5) * amp;

    leftArmPivot.rotation.x = -swing * armSwing * amp + breath * 0.025;
    rightArmPivot.rotation.x = swing * armSwing * amp - breath * 0.025;
    leftElbowPivot.rotation.x = -0.18 - Math.max(0, swing) * 0.35 * amp;
    rightElbowPivot.rotation.x = -0.18 - Math.max(0, -swing) * 0.35 * amp;

    bodyPivot.position.y =
      0.84 + bounce * (effectiveState === 'run' ? 0.055 : 0.032) * amp + breath * 0.008 * (1 - Math.min(1, amp));
    bodyPivot.rotation.x = (effectiveState === 'run' ? 0.14 : 0.06) * amp;
    chestPivot.position.y = 0.12 + breath * 0.004;
    chestPivot.rotation.y = -swing * 0.08 * amp;
    headPivot.rotation.y =
      effectiveState === 'idle' ? Math.sin(elapsed * 0.75 + phaseOffset * 1.4) * 0.1 : swing * 0.04 * amp;
  };

  return {
    group,
    bodyPivot,
    chestPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftElbowPivot,
    rightElbowPivot,
    leftLegPivot,
    rightLegPivot,
    leftKneePivot,
    rightKneePivot,
    geometries,
    materials,
    textures,
    setOutfitColors,
    update,
    dispose: () => {
      for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
      for (let i = 0; i < materials.length; i++) materials[i].dispose();
      for (let i = 0; i < textures.length; i++) textures[i].dispose();
    },
  };
}
