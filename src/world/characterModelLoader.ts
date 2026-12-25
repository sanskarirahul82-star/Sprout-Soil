import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { createFlatToonMaterial, getToonGradientMap } from './toonMaterials';

export type CharacterAnimState = 'idle' | 'walk' | 'interact';

export interface LoadCharacterOptions {
  /** Relative URL under public/models/, e.g. `./models/rowan.glb`. */
  url: string;
  /** Desired world-space height in meters (feet grounded at y = 0). */
  targetHeight?: number;
  /** Optional rotation offset around Y in radians to align forward with +Z. */
  facingOffsetY?: number;
  /** Optional subtle Fresnel rim highlight tint to match world lighting. */
  rimColor?: THREE.ColorRepresentation;
  /** Optional rim highlight intensity (0..1). */
  rimStrength?: number;
  /** Optional material color multiplier (keep near white to preserve GLB colormap). */
  colorTint?: THREE.ColorRepresentation;
}

export interface LoadedCharacterHandle {
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  hasIdle: boolean;
  hasWalk: boolean;
  hasInteract: boolean;
  setAnimation: (state: CharacterAnimState, timeScale?: number) => void;
  update: (dt: number) => void;
  getHeadBone: () => THREE.Object3D | null;
  dispose: () => void;
}

export interface FallbackHumanoidStyle {
  skin: string;
  hair: string;
  outfit: string;
  accent: string;
  trousers: string;
  boots: string;
  hat?: 'straw' | 'cap' | 'bonnet' | 'kerchief' | 'beret' | 'ears' | 'none';
  hatColor?: string;
  rimColor?: string;
  heightScale?: number;
  broadShoulders?: boolean;
}

export interface FallbackHumanoidRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  geometries: THREE.BufferGeometry[];
  materials: THREE.Material[];
  update: (dt: number, speedRatio: number, elapsed: number, phaseOffset?: number) => void;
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
  const std = src as THREE.MeshStandardMaterial & { map?: THREE.Texture | null };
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
    transparent: std.transparent ?? false,
    opacity: std.opacity ?? 1,
    alphaTest: std.alphaTest ?? 0,
    side: std.side ?? THREE.FrontSide,
  });

  const rimStrength = opts.rimStrength ?? 0.22;
  if (rimStrength > 0) {
    const rimColor = new THREE.Color(opts.rimColor ?? '#fff0cc');
    mat.customProgramCacheKey = () => 'sprout_char_toon_rim_v1';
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
 * - Caches raw GLTF assets by URL so multiple characters never refetch.
 * - Normalizes height, grounds feet at y = 0, disables real-time shadows for 60 FPS Android WebView.
 * - Converts materials into cel-shaded MeshToonMaterial sharing the global gradient map.
 * - Smoothly cross-fades `Idle`, `Walk`, and optional `Interact` animations.
 */
export class CharacterModelLoader {
  private static readonly loader = new GLTFLoader();
  private static readonly cache = new Map<string, Promise<GLTF>>();

  public static loadGltf(url: string): Promise<GLTF> {
    const existing = this.cache.get(url);
    if (existing) return existing;

    const promise = new Promise<GLTF>((resolve, reject) => {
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
        // SkinnedMesh bind-pose bounding boxes can clip limbs mid-walk on WebView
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

    // Measure normalized bounding box so any dropped-in .glb lands flush on y = 0
    wrapper.add(inner);
    wrapper.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner);
    const size = new THREE.Vector3();
    box.getSize(size);
    const rawHeight = Math.max(0.05, size.y);
    const targetHeight = opts.targetHeight ?? 1.58;
    const scale = targetHeight / rawHeight;
    inner.scale.setScalar(scale);

    wrapper.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(inner);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);
    inner.position.set(-center.x, -scaledBox.min.y, -center.z);

    const mixer = new THREE.AnimationMixer(cloned);
    const idleClip = findClip(gltf.animations, ['idle', 'idle_neutral', 'standing', 'breath', 'static']);
    const walkClip = findClip(gltf.animations, ['walk', 'run', 'jog', 'sprint']);
    const interactClip = findClip(gltf.animations, [
      'interact-right',
      'interact',
      'pick-up',
      'emote-yes',
      'wave',
    ]);

    const idleAction = idleClip ? mixer.clipAction(idleClip) : null;
    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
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
    if (interactAction) {
      interactAction.setLoop(THREE.LoopOnce, 1);
      interactAction.clampWhenFinished = false;
      interactAction.enabled = true;
    }

    let currentState: CharacterAnimState = 'idle';
    let currentAction: THREE.AnimationAction | null = idleAction ?? walkAction;

    const fadeTo = (next: THREE.AnimationAction | null, fadeSec: number, timeScale = 1): void => {
      if (!next) return;
      next.timeScale = timeScale;
      if (next === currentAction) {
        if (!next.isRunning()) next.reset().play();
        return;
      }
      next.reset().setEffectiveWeight(1).fadeIn(fadeSec).play();
      if (currentAction) {
        currentAction.fadeOut(fadeSec);
      }
      currentAction = next;
    };

    const setAnimation = (state: CharacterAnimState, timeScale = 1): void => {
      if (state === 'interact' && interactAction) {
        currentState = 'interact';
        interactAction.reset().setEffectiveWeight(1);
        interactAction.timeScale = 1.25;
        interactAction.fadeIn(0.1).play();
        if (currentAction && currentAction !== interactAction) {
          currentAction.fadeOut(0.1);
        }
        currentAction = interactAction;
        return;
      }

      if (currentState === 'interact' && interactAction?.isRunning()) {
        // Wait for brief interact clip unless player begins walking
        if (state === 'idle') return;
      }

      if (state === 'walk' && walkAction) {
        currentState = 'walk';
        fadeTo(walkAction, 0.18, timeScale);
      } else if (idleAction) {
        currentState = 'idle';
        fadeTo(idleAction, 0.22, timeScale);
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
 * Properly proportioned, articulated low-poly 3D humanoid fallback rig
 * (head with hair/hat, torso, shoulders, swinging arms, legs, and feet).
 * Displayed immediately before a `.glb` finishes loading or whenever a `.glb` is missing.
 */
export function buildFallbackHumanoidRig(style: FallbackHumanoidStyle): FallbackHumanoidRig {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const skinMat = trackMat(createFlatToonMaterial(style.skin, { rimStrength: 0.26, rimColor: '#fff0d6' }));
  const hairMat = trackMat(createFlatToonMaterial(style.hair, { rimStrength: 0.2, rimColor: style.rimColor ?? '#ffe6c4' }));
  const outfitMat = trackMat(createFlatToonMaterial(style.outfit, { rimStrength: 0.26, rimColor: style.rimColor ?? '#ffe8c2' }));
  const accentMat = trackMat(createFlatToonMaterial(style.accent, { rimStrength: 0.2 }));
  const trouserMat = trackMat(createFlatToonMaterial(style.trousers, { rimStrength: 0.16 }));
  const bootMat = trackMat(createFlatToonMaterial(style.boots));
  const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#2b201c' }));
  const glintMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff' }));

  const shoulderWidth = style.broadShoulders ? 0.26 : 0.22;

  // Pelvis / hip pivot at y = 0.68m
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.68;
  group.add(bodyPivot);

  // Legs with upper leg, lower leg, and grounded foot
  const leftLegPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  const legGeo = trackGeo(new THREE.CapsuleGeometry(0.068, 0.34, 5, 8));
  const footGeo = trackGeo(new THREE.BoxGeometry(0.115, 0.085, 0.21));

  const buildLeg = (pivot: THREE.Group, x: number): void => {
    pivot.position.set(x, 0.66, 0);
    const leg = new THREE.Mesh(legGeo, trouserMat);
    leg.position.y = -0.29;
    const foot = new THREE.Mesh(footGeo, bootMat);
    foot.position.set(0, -0.615, 0.04);
    pivot.add(leg, foot);
    group.add(pivot);
  };
  buildLeg(leftLegPivot, -0.1);
  buildLeg(rightLegPivot, 0.1);

  // Tapered humanoid torso + collar/belt accent
  const pelvisMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.17, 0.155, 0.16, 8)), trouserMat);
  pelvisMesh.scale.set(1.05, 1.0, 0.72);
  pelvisMesh.position.y = 0.04;
  bodyPivot.add(pelvisMesh);

  const chestMesh = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(style.broadShoulders ? 0.225 : 0.19, 0.16, 0.42, 8)),
    outfitMat
  );
  chestMesh.scale.set(1.04, 1.0, 0.68);
  chestMesh.position.y = 0.31;
  bodyPivot.add(chestMesh);

  const beltMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.172, 0.172, 0.06, 8)), bootMat);
  beltMesh.scale.set(1.06, 1.0, 0.72);
  beltMesh.position.y = 0.12;
  bodyPivot.add(beltMesh);

  const collarMesh = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.125, 0.036, 6, 10)), accentMat);
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.y = 0.51;
  bodyPivot.add(collarMesh);

  // Shoulders + swinging articulated arms + hands
  const leftArmPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  const shoulderGeo = trackGeo(new THREE.SphereGeometry(0.072, 7, 6));
  const upperArmGeo = trackGeo(new THREE.CapsuleGeometry(0.052, 0.24, 4, 7));
  const handGeo = trackGeo(new THREE.SphereGeometry(0.048, 7, 6));

  const buildArm = (pivot: THREE.Group, side: -1 | 1): void => {
    pivot.position.set(side * shoulderWidth, 0.47, 0);
    const shoulder = new THREE.Mesh(shoulderGeo, outfitMat);
    const arm = new THREE.Mesh(upperArmGeo, outfitMat);
    arm.position.set(side * 0.012, -0.18, 0.01);
    arm.rotation.z = side * 0.08;
    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(side * 0.025, -0.37, 0.02);
    pivot.add(shoulder, arm, hand);
    bodyPivot.add(pivot);
  };
  buildArm(leftArmPivot, -1);
  buildArm(rightArmPivot, 1);

  // Neck + proportioned head + face + hair + optional hat
  const neck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.058, 0.068, 0.1, 7)), skinMat);
  neck.position.y = 0.55;
  bodyPivot.add(neck);

  const headPivot = new THREE.Group();
  headPivot.position.y = 0.6;
  bodyPivot.add(headPivot);

  const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.2, 12, 10)), skinMat);
  head.position.y = 0.19;
  head.scale.set(0.98, 1.04, 0.96);
  headPivot.add(head);

  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.024, 6, 6));
  const glintGeo = trackGeo(new THREE.SphereGeometry(0.009, 5, 5));
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.set(side * 0.068, 0.19, 0.175);
    eye.scale.set(0.88, 1.12, 0.55);
    const glint = new THREE.Mesh(glintGeo, glintMat);
    glint.position.set(side * 0.068 + 0.008, 0.202, 0.192);
    headPivot.add(eye, glint);
  }

  const hairDome = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(0.214, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairMat
  );
  hairDome.position.set(0, 0.215, -0.015);
  hairDome.rotation.x = -0.28;
  headPivot.add(hairDome);

  const hatColor = style.hatColor ?? style.accent;
  if (style.hat === 'straw') {
    const strawMat = trackMat(createFlatToonMaterial(hatColor, { rimStrength: 0.26 }));
    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.39, 0.032, 14)), strawMat);
    brim.position.y = 0.34;
    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.21, 0.14, 12)), strawMat);
    crown.position.y = 0.41;
    const band = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.205, 0.212, 0.035, 12)), accentMat);
    band.position.y = 0.365;
    headPivot.add(brim, crown, band);
  } else if (style.hat === 'cap') {
    const capMat = trackMat(createFlatToonMaterial(hatColor));
    const dome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.22, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.55)),
      capMat
    );
    dome.position.y = 0.26;
    const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.025, 0.16)), capMat);
    brim.position.set(0, 0.27, 0.19);
    headPivot.add(dome, brim);
  } else if (style.hat === 'beret') {
    const beretMat = trackMat(createFlatToonMaterial(hatColor));
    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.19, 0.11, 12)), beretMat);
    cap.position.set(0, 0.37, 0);
    headPivot.add(cap);
  } else if (style.hat === 'ears') {
    const earMat = trackMat(createFlatToonMaterial(hatColor));
    const earGeo = trackGeo(new THREE.ConeGeometry(0.065, 0.16, 6));
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, earMat);
      ear.position.set(side * 0.13, 0.41, 0.01);
      ear.rotation.z = side * -0.2;
      headPivot.add(ear);
    }
  } else if (style.hat === 'bonnet' || style.hat === 'kerchief') {
    const wrapMat = trackMat(createFlatToonMaterial(hatColor));
    const wrap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.225, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      wrapMat
    );
    wrap.position.set(0, 0.24, -0.02);
    headPivot.add(wrap);
  }

  if (style.heightScale && style.heightScale !== 1) {
    group.scale.setScalar(style.heightScale);
  }

  let stridePhase = 0;
  const update = (dt: number, speedRatio: number, elapsed: number, phaseOffset = 0): void => {
    const safeDt = Math.min(dt, 0.08);
    const r = THREE.MathUtils.clamp(speedRatio, 0, 1.35);
    if (r > 0.05) {
      stridePhase += safeDt * (6.2 + r * 5.0);
    }
    const swing = Math.sin(stridePhase + phaseOffset);
    const bounce = Math.abs(swing);
    const breath = Math.sin(elapsed * 2.3 + phaseOffset);

    leftLegPivot.rotation.x = swing * 0.68 * Math.min(1.1, r);
    rightLegPivot.rotation.x = -swing * 0.68 * Math.min(1.1, r);
    leftArmPivot.rotation.x = -swing * 0.65 * Math.min(1.1, r) + breath * 0.03;
    rightArmPivot.rotation.x = swing * 0.65 * Math.min(1.1, r) - breath * 0.03;
    bodyPivot.position.y = 0.68 + bounce * 0.05 * r + breath * 0.012 * (1 - Math.min(1, r));
    bodyPivot.rotation.x = 0.1 * r;
    headPivot.rotation.y = r < 0.08 ? Math.sin(elapsed * 0.8 + phaseOffset * 1.4) * 0.12 : 0;
  };

  return {
    group,
    bodyPivot,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    geometries,
    materials,
    update,
    dispose: () => {
      for (let i = 0; i < geometries.length; i++) geometries[i].dispose();
      for (let i = 0; i < materials.length; i++) materials[i].dispose();
    },
  };
}
