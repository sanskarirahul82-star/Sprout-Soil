import * as THREE from 'three';
import type { SeasonId, TimePhase, WeatherType } from '../systems/types';
import { createFlatToonMaterial } from './toonMaterials';
import {
  HEART_TREE_INTERACT_POS,
  MARKET_PLAZA_CENTER,
  PLAYER_SPAWN,
  WORKSHOP_INTERACT_POS,
} from './worldLayout';

export function getTimePhase(t: number): TimePhase {
  if (t < 0.45) return 'morning';
  if (t < 0.68) return 'golden';
  if (t < 0.84) return 'sunset';
  return 'night';
}

interface Palette {
  zenith: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunGlowColor: THREE.Color;
  sunGlowStrength: number;
  rimColor: THREE.Color;
  rimIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  cloudTint: THREE.Color;
  stars: number;
  nightGlow: number;
}

const PALETTES: Record<TimePhase, Palette> = {
  morning: {
    zenith: new THREE.Color('#57a0e6'),
    horizon: new THREE.Color('#fff1d4'),
    fog: new THREE.Color('#dceee2'),
    fogDensity: 0.0086,
    sunColor: new THREE.Color('#fff4d4'),
    sunIntensity: 2.3,
    sunGlowColor: new THREE.Color('#ffeab0'),
    sunGlowStrength: 0.42,
    rimColor: new THREE.Color('#ffdca3'),
    rimIntensity: 0.52,
    hemiSky: new THREE.Color('#b8e0ff'),
    hemiGround: new THREE.Color('#6f8e52'),
    hemiIntensity: 1.08,
    cloudTint: new THREE.Color('#fffaf0'),
    stars: 0,
    nightGlow: 0,
  },
  golden: {
    zenith: new THREE.Color('#457dc2'),
    horizon: new THREE.Color('#ffd091'),
    fog: new THREE.Color('#f0d4a8'),
    fogDensity: 0.0096,
    sunColor: new THREE.Color('#ffc773'),
    sunIntensity: 2.55,
    sunGlowColor: new THREE.Color('#ffbe63'),
    sunGlowStrength: 0.72,
    rimColor: new THREE.Color('#ffb96b'),
    rimIntensity: 0.76,
    hemiSky: new THREE.Color('#ffe0ab'),
    hemiGround: new THREE.Color('#7a6942'),
    hemiIntensity: 0.96,
    cloudTint: new THREE.Color('#ffebd0'),
    stars: 0.06,
    nightGlow: 0.22,
  },
  sunset: {
    zenith: new THREE.Color('#423d7a'),
    horizon: new THREE.Color('#ff8e68'),
    fog: new THREE.Color('#d19082'),
    fogDensity: 0.0106,
    sunColor: new THREE.Color('#ff8861'),
    sunIntensity: 1.65,
    sunGlowColor: new THREE.Color('#ff7b54'),
    sunGlowStrength: 0.82,
    rimColor: new THREE.Color('#ff9d75'),
    rimIntensity: 0.62,
    hemiSky: new THREE.Color('#f0a297'),
    hemiGround: new THREE.Color('#4d414c'),
    hemiIntensity: 0.74,
    cloudTint: new THREE.Color('#ffc0a8'),
    stars: 0.48,
    nightGlow: 0.84,
  },
  night: {
    zenith: new THREE.Color('#10193b'),
    horizon: new THREE.Color('#27396e'),
    fog: new THREE.Color('#1e2c54'),
    fogDensity: 0.0095,
    sunColor: new THREE.Color('#a8c4ff'),
    sunIntensity: 0.78,
    sunGlowColor: new THREE.Color('#7ca3f5'),
    sunGlowStrength: 0.28,
    rimColor: new THREE.Color('#7fa8ff'),
    rimIntensity: 0.46,
    hemiSky: new THREE.Color('#4863ab'),
    hemiGround: new THREE.Color('#1e2a33'),
    hemiIntensity: 0.62,
    cloudTint: new THREE.Color('#4f6294'),
    stars: 1.0,
    nightGlow: 1.0,
  },
};

function lerpPalette(a: Palette, b: Palette, t: number, out: Palette): void {
  out.zenith.lerpColors(a.zenith, b.zenith, t);
  out.horizon.lerpColors(a.horizon, b.horizon, t);
  out.fog.lerpColors(a.fog, b.fog, t);
  out.fogDensity = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t);
  out.sunColor.lerpColors(a.sunColor, b.sunColor, t);
  out.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
  out.sunGlowColor.lerpColors(a.sunGlowColor, b.sunGlowColor, t);
  out.sunGlowStrength = THREE.MathUtils.lerp(a.sunGlowStrength, b.sunGlowStrength, t);
  out.rimColor.lerpColors(a.rimColor, b.rimColor, t);
  out.rimIntensity = THREE.MathUtils.lerp(a.rimIntensity, b.rimIntensity, t);
  out.hemiSky.lerpColors(a.hemiSky, b.hemiSky, t);
  out.hemiGround.lerpColors(a.hemiGround, b.hemiGround, t);
  out.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);
  out.cloudTint.lerpColors(a.cloudTint, b.cloudTint, t);
  out.stars = THREE.MathUtils.lerp(a.stars, b.stars, t);
  out.nightGlow = THREE.MathUtils.lerp(a.nightGlow, b.nightGlow, t);
}

function makeSoftDotTexture(innerHex: string, midHex: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0.0, innerHex);
  grad.addColorStop(0.32, midHex);
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function wrapCentered(value: number, center: number, span: number): number {
  const half = span * 0.5;
  const shifted = value - (center - half);
  return center - half + (((shifted % span) + span) % span);
}

interface Butterfly {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  center: THREE.Vector3;
  radius: number;
  speed: number;
  phase: number;
}

interface CloudInfo {
  group: THREE.Group;
  speed: number;
  baseY: number;
  baseZ: number;
}

const SHADOW_FRUSTUM_HALF = 24;
const SKY_RADIUS = 185;
const RAIN_SPAN_XZ = 36;
const RAIN_HEIGHT = 20;
const MOTE_SPAN_XZ = 28;
const FLY_SPAN_XZ = 30;

export class SkyWeatherSystem {
  public readonly group = new THREE.Group();
  public readonly sunLight: THREE.DirectionalLight;
  public readonly rimLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public nightGlow = 0;

  private readonly skyDome: THREE.Mesh;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly starPoints: THREE.Points;
  private readonly cloudMat: THREE.MeshToonMaterial;
  private readonly clouds: CloudInfo[] = [];
  private readonly rainLines: THREE.LineSegments;
  private readonly rainCount: number;
  private readonly rainWorldX: Float32Array;
  private readonly rainWorldY: Float32Array;
  private readonly rainWorldZ: Float32Array;
  private readonly rainPositions: Float32Array;
  private readonly motesPoints: THREE.Points;
  private readonly motesBase: Float32Array;
  private readonly fireflies: THREE.Points;
  private readonly fireflyBase: Float32Array;
  private readonly butterflies: Butterfly[] = [];
  private readonly sunDisc: THREE.Mesh;
  private readonly sunHalo: THREE.Sprite;
  private readonly moonDisc: THREE.Mesh;
  private readonly moonHalo: THREE.Sprite;
  private readonly dotTex: THREE.CanvasTexture;
  private readonly haloTex: THREE.CanvasTexture;
  private readonly focusPos = new THREE.Vector3(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z);
  private readonly sunDir = new THREE.Vector3(0.45, 0.72, 0.52).normalize();
  private readonly shadowRight = new THREE.Vector3();
  private readonly shadowUp = new THREE.Vector3();
  private readonly worldUp = new THREE.Vector3(0, 1, 0);
  private readonly snappedTarget = new THREE.Vector3();
  private readonly tmpVec = new THREE.Vector3();
  private shadowMapSize: number;

  private readonly blended: Palette = {
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    fog: new THREE.Color(),
    fogDensity: 0.009,
    sunColor: new THREE.Color(),
    sunIntensity: 2.3,
    sunGlowColor: new THREE.Color(),
    sunGlowStrength: 0.42,
    rimColor: new THREE.Color(),
    rimIntensity: 0.55,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 1.0,
    cloudTint: new THREE.Color(),
    stars: 0,
    nightGlow: 0,
  };
  private readonly rainFogTint = new THREE.Color('#8094a3');
  private readonly winterHorizonTint = new THREE.Color('#e6f1ff');
  private readonly winterFogTint = new THREE.Color('#dae7f5');
  private readonly fogRef: THREE.FogExp2;

  constructor(scene: THREE.Scene, shadowMapSize = 1024) {
    this.group.name = 'sky_weather';
    this.shadowMapSize = shadowMapSize;

    // Atmospheric golden-hour / valley FogExp2 — clear enough that the Heart-Tree stays visible
    this.fogRef = new THREE.FogExp2('#dceee2', 0.0088);
    scene.fog = this.fogRef;

    this.dotTex = makeSoftDotTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.62)');
    this.haloTex = makeSoftDotTexture('rgba(255,252,235,0.85)', 'rgba(255,220,165,0.28)');

    // Expanded cel-shaded atmospheric Sky Dome (radius 185m, fits camera.far = 260)
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uZenith: { value: PALETTES.morning.zenith.clone() },
        uHorizon: { value: PALETTES.morning.horizon.clone() },
        uSunDir: { value: new THREE.Vector3(0.4, 0.35, -0.85).normalize() },
        uSunGlowColor: { value: PALETTES.morning.sunGlowColor.clone() },
        uSunGlowStrength: { value: PALETTES.morning.sunGlowStrength },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uSunGlowColor;
        uniform float uSunGlowStrength;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.58));
          // Painterly low-horizon mist band
          float band = smoothstep(0.28, 0.0, h) * 0.14;
          col = mix(col, uHorizon, band);
          // Warm atmospheric sun scatter halo
          float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
          float wideGlow = pow(sunAmt, 5.0) * 0.42;
          float tightGlow = pow(sunAmt, 28.0) * 0.65;
          col += uSunGlowColor * (wideGlow + tightGlow) * uSunGlowStrength;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(SKY_RADIUS, 28, 18), this.skyMat);
    this.skyDome.frustumCulled = false;
    this.group.add(this.skyDome);

    // Sun & Moon discs with soft glowing halos
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(5.2, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff0b8, fog: false })
    );
    this.sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.haloTex,
        color: 0xffd58a,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.sunHalo.scale.setScalar(34);
    this.sunDisc.add(this.sunHalo);
    this.group.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(3.8, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xebf1ff, fog: false })
    );
    this.moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.haloTex,
        color: 0x99b8ff,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      })
    );
    this.moonHalo.scale.setScalar(22);
    this.moonDisc.add(this.moonHalo);
    this.group.add(this.moonDisc);

    // Hemisphere ambient sky/ground fill
    this.hemiLight = new THREE.HemisphereLight('#b8e0ff', '#6f8e52', 1.08);
    this.group.add(this.hemiLight);

    // Primary shadow-casting directional sun light tracking Rowan with texel snapping
    this.sunLight = new THREE.DirectionalLight('#fff4d4', 2.3);
    this.sunLight.position.set(16, 28, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 96;
    this.sunLight.shadow.camera.left = -SHADOW_FRUSTUM_HALF;
    this.sunLight.shadow.camera.right = SHADOW_FRUSTUM_HALF;
    this.sunLight.shadow.camera.top = SHADOW_FRUSTUM_HALF;
    this.sunLight.shadow.camera.bottom = -SHADOW_FRUSTUM_HALF;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.group.add(this.sunLight);
    this.group.add(this.sunLight.target);

    // Soft warm sunlit rim/fill directional light opposite main sun (no shadows)
    this.rimLight = new THREE.DirectionalLight('#ffdca3', 0.52);
    this.rimLight.position.set(-18, 14, -22);
    this.rimLight.castShadow = false;
    this.group.add(this.rimLight);

    // Starfield comfortably inside the 185m sky dome
    const starCount = 320;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 2.3999632) % (Math.PI * 2)) + Math.random() * 0.25;
      const phi = Math.acos(0.14 + Math.random() * 0.86);
      const r = 156;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xfffbe6,
        map: this.dotTex,
        size: 1.9,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      })
    );
    this.starPoints.frustumCulled = false;
    this.group.add(this.starPoints);

    // Fluffy drifting cel-shaded 3D clouds across the wide valley sky
    this.cloudMat = createFlatToonMaterial('#fffaf0', {
      transparent: true,
      opacity: 0.9,
      rimStrength: 0.22,
      rimColor: '#fff2d6',
    });
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 12; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMat);
        const s = 1.9 + Math.random() * 1.35;
        puff.position.set(
          (p - (puffs - 1) * 0.5) * 2.8,
          Math.sin(p * 1.3) * 0.55 + (p === Math.floor(puffs / 2) ? 0.5 : 0),
          (Math.random() - 0.5) * 1.4
        );
        puff.scale.set(s * 1.45, s * 0.72, s * 1.05);
        cg.add(puff);
      }
      const baseY = 26 + (i % 4) * 4.5 + Math.random() * 3.5;
      const baseZ = -68 + (i / 12) * 110 + (Math.random() - 0.5) * 14;
      cg.position.set(-72 + Math.random() * 144, baseY, baseZ);
      this.clouds.push({
        group: cg,
        speed: 0.55 + Math.random() * 0.55,
        baseY,
        baseZ,
      });
      this.group.add(cg);
    }

    // Falling rain streaks wrapped seamlessly in world space around focusPos
    this.rainCount = 420;
    this.rainWorldX = new Float32Array(this.rainCount);
    this.rainWorldY = new Float32Array(this.rainCount);
    this.rainWorldZ = new Float32Array(this.rainCount);
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainWorldX[i] = (Math.random() - 0.5) * RAIN_SPAN_XZ;
      this.rainWorldY[i] = Math.random() * RAIN_HEIGHT;
      this.rainWorldZ[i] = (Math.random() - 0.5) * RAIN_SPAN_XZ;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({
        color: 0xcce8ff,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      })
    );
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.group.add(this.rainLines);

    // Daytime golden pollen motes wrapping seamlessly around Rowan across all 4 zones
    const moteCount = 90;
    this.motesBase = new Float32Array(moteCount * 3);
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const x = (Math.random() - 0.5) * MOTE_SPAN_XZ;
      const y = 0.65 + Math.random() * 4.8;
      const z = (Math.random() - 0.5) * MOTE_SPAN_XZ;
      this.motesBase[i * 3] = x;
      this.motesBase[i * 3 + 1] = y;
      this.motesBase[i * 3 + 2] = z;
      motePos[i * 3] = x;
      motePos[i * 3 + 1] = y;
      motePos[i * 3 + 2] = z;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.motesPoints = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xffeba0,
        map: this.dotTex,
        size: 0.28,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.motesPoints.frustumCulled = false;
    this.group.add(this.motesPoints);

    // Dusk/Night glowing fireflies wrapping seamlessly around Rowan across all 4 zones
    const flyCount = 68;
    this.fireflyBase = new Float32Array(flyCount * 3);
    const flyPos = new Float32Array(flyCount * 3);
    for (let i = 0; i < flyCount; i++) {
      const x = (Math.random() - 0.5) * FLY_SPAN_XZ;
      const y = 0.55 + Math.random() * 3.8;
      const z = (Math.random() - 0.5) * FLY_SPAN_XZ;
      this.fireflyBase[i * 3] = x;
      this.fireflyBase[i * 3 + 1] = y;
      this.fireflyBase[i * 3 + 2] = z;
      flyPos[i * 3] = x;
      flyPos[i * 3 + 1] = y;
      flyPos[i * 3 + 2] = z;
    }
    const flyGeo = new THREE.BufferGeometry();
    flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
    this.fireflies = new THREE.Points(
      flyGeo,
      new THREE.PointsMaterial({
        color: 0xf7ff8a,
        map: this.dotTex,
        size: 0.44,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.fireflies.frustumCulled = false;
    this.group.add(this.fireflies);

    // Animated butterflies distributed gently across all 4 zones
    const wingGeo = new THREE.PlaneGeometry(0.16, 0.12);
    const bfColors = [0xffb7d5, 0xffe28a, 0x99d8ff, 0xffd29d, 0xd8b4fe];
    const bfCenters: Array<[number, number, number]> = [
      [-1.5, 1.4, 2.2],
      [2.8, 1.5, -1.5],
      [-5.2, 1.35, 3.8],
      [MARKET_PLAZA_CENTER.x - 1.5, 1.6, MARKET_PLAZA_CENTER.z + 2.5],
      [MARKET_PLAZA_CENTER.x + 2.4, 1.45, MARKET_PLAZA_CENTER.z + 1.0],
      [WORKSHOP_INTERACT_POS.x + 2.2, 1.55, WORKSHOP_INTERACT_POS.z + 2.0],
      [WORKSHOP_INTERACT_POS.x - 2.6, 1.4, WORKSHOP_INTERACT_POS.z + 1.2],
      [HEART_TREE_INTERACT_POS.x - 3.2, 1.65, HEART_TREE_INTERACT_POS.z + 1.5],
      [HEART_TREE_INTERACT_POS.x + 2.8, 1.8, HEART_TREE_INTERACT_POS.z - 0.8],
      [4.5, 1.5, -15.5],
    ];
    for (let i = 0; i < bfCenters.length; i++) {
      const bg = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: bfColors[i % bfColors.length],
        side: THREE.DoubleSide,
      });
      const lw = new THREE.Mesh(wingGeo, mat);
      lw.position.x = -0.075;
      const rw = new THREE.Mesh(wingGeo, mat);
      rw.position.x = 0.075;
      bg.add(lw, rw);
      const [bx, by, bz] = bfCenters[i];
      const center = new THREE.Vector3(bx, by, bz);
      this.butterflies.push({
        group: bg,
        leftWing: lw,
        rightWing: rw,
        center,
        radius: 1.4 + (i % 3) * 0.75,
        speed: 0.48 + (i % 4) * 0.1,
        phase: i * 1.17,
      });
      this.group.add(bg);
    }

    this.applyShadowTracking();
  }

  /** Updates the focus point (Rowan's position) so shadows, sky, and weather follow smoothly. */
  public setFocusPosition(pos: THREE.Vector3): void {
    this.focusPos.set(pos.x, 0, pos.z);
    this.skyDome.position.set(pos.x, 0, pos.z);
    this.starPoints.position.set(pos.x, 0, pos.z);
  }

  /** Returns smooth 0..1 dusk/night glow intensity for lanterns, windows, and shrines. */
  public getNightGlow(): number {
    return this.nightGlow;
  }

  /** Adjusts shadow map resolution and minor visual density for lower-power devices. */
  public setQuality(high: boolean): void {
    const targetSize = high ? 1024 : 512;
    if (this.shadowMapSize !== targetSize) {
      this.shadowMapSize = targetSize;
      this.sunLight.shadow.mapSize.set(targetSize, targetSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
      this.sunLight.shadow.needsUpdate = true;
    }
    this.sunHalo.visible = high;
    this.moonHalo.visible = high;
    this.cloudMat.opacity = high ? 0.9 : 0.84;
  }

  /** Keeps directional sun shadow frustum locked onto Rowan snapped to shadow-texel increments. */
  private applyShadowTracking(): void {
    const dist = 42;
    const texelWorldSize = (SHADOW_FRUSTUM_HALF * 2) / Math.max(1, this.shadowMapSize);

    // Orthonormal light basis perpendicular to sun direction
    this.shadowRight.crossVectors(this.worldUp, this.sunDir);
    if (this.shadowRight.lengthSq() < 1e-4) {
      this.shadowRight.set(1, 0, 0);
    } else {
      this.shadowRight.normalize();
    }
    this.shadowUp.crossVectors(this.sunDir, this.shadowRight).normalize();

    const u = Math.round(this.focusPos.dot(this.shadowRight) / texelWorldSize) * texelWorldSize;
    const v = Math.round(this.focusPos.dot(this.shadowUp) / texelWorldSize) * texelWorldSize;
    const w = this.focusPos.dot(this.sunDir);

    this.snappedTarget
      .set(0, 0, 0)
      .addScaledVector(this.shadowRight, u)
      .addScaledVector(this.shadowUp, v)
      .addScaledVector(this.sunDir, w);

    this.sunLight.target.position.copy(this.snappedTarget);
    this.sunLight.position.copy(this.snappedTarget).addScaledVector(this.sunDir, dist);
    this.sunLight.target.updateMatrixWorld();

    // Soft sunlit rim/fill light positioned opposite the main sun
    this.tmpVec.set(-this.sunDir.x, Math.max(0.45, 0.78 - this.sunDir.y * 0.25), -this.sunDir.z).normalize();
    this.rimLight.position.copy(this.focusPos).addScaledVector(this.tmpVec, 28);
  }

  public update(
    elapsed: number,
    dt: number,
    timeOfDay: number,
    weather: WeatherType,
    season: SeasonId,
    auroraFireflies: boolean
  ): void {
    // Smoothly blend palettes across timeOfDay 0..1
    if (timeOfDay < 0.45) {
      lerpPalette(PALETTES.morning, PALETTES.golden, Math.pow(timeOfDay / 0.45, 2.2), this.blended);
    } else if (timeOfDay < 0.68) {
      lerpPalette(PALETTES.golden, PALETTES.sunset, (timeOfDay - 0.45) / 0.23, this.blended);
    } else if (timeOfDay < 0.84) {
      lerpPalette(PALETTES.sunset, PALETTES.night, (timeOfDay - 0.68) / 0.16, this.blended);
    } else {
      const k = (timeOfDay - 0.84) / 0.16;
      lerpPalette(PALETTES.night, PALETTES.morning, k * k, this.blended);
    }

    const isRain = weather === 'rain';
    if (isRain) {
      this.blended.zenith.lerp(this.rainFogTint, 0.42);
      this.blended.horizon.lerp(this.rainFogTint, 0.52);
      this.blended.fog.lerp(this.rainFogTint, 0.56);
      this.blended.cloudTint.lerp(this.rainFogTint, 0.48);
      this.blended.sunIntensity *= 0.58;
      this.blended.rimIntensity *= 0.65;
      this.blended.sunGlowStrength *= 0.22;
      this.blended.fogDensity = 0.0155;
    } else if (season === 'winter') {
      this.blended.horizon.lerp(this.winterHorizonTint, 0.24);
      this.blended.fog.lerp(this.winterFogTint, 0.24);
      this.blended.fogDensity += 0.0008;
    }

    // Update sky shader & fog
    this.skyMat.uniforms.uZenith.value.copy(this.blended.zenith);
    this.skyMat.uniforms.uHorizon.value.copy(this.blended.horizon);
    this.skyMat.uniforms.uSunGlowColor.value.copy(this.blended.sunGlowColor);
    this.skyMat.uniforms.uSunGlowStrength.value = this.blended.sunGlowStrength;
    this.fogRef.color.copy(this.blended.fog);
    this.fogRef.density = this.blended.fogDensity;

    // Update cel-shaded lights
    this.sunLight.color.copy(this.blended.sunColor);
    this.sunLight.intensity = this.blended.sunIntensity;
    this.rimLight.color.copy(this.blended.rimColor);
    this.rimLight.intensity = this.blended.rimIntensity;
    this.hemiLight.color.copy(this.blended.hemiSky);
    this.hemiLight.groundColor.copy(this.blended.hemiGround);
    this.hemiLight.intensity = this.blended.hemiIntensity;
    this.cloudMat.color.copy(this.blended.cloudTint);
    this.nightGlow = this.blended.nightGlow;

    // Sun & moon arc relative to focusPos inside the 185m sky dome
    const sunAngle = (timeOfDay + 0.05) * Math.PI * 1.15;
    const sunX = Math.cos(sunAngle) * 1.0;
    const sunY = Math.max(-0.12, Math.sin(sunAngle) * 0.85 + 0.16);
    const sunZ = -0.68;
    this.tmpVec.set(sunX, sunY, sunZ).normalize();
    this.skyMat.uniforms.uSunDir.value.copy(this.tmpVec);

    this.sunDisc.position
      .copy(this.focusPos)
      .addScaledVector(this.tmpVec, 140);
    this.sunDisc.visible = this.blended.nightGlow < 0.86 && !isRain;
    (this.sunHalo.material as THREE.SpriteMaterial).color.copy(this.blended.sunGlowColor);
    (this.sunHalo.material as THREE.SpriteMaterial).opacity = this.blended.sunGlowStrength * 0.9;

    const moonVec = this.tmpVec.set(-sunX * 0.85, Math.max(0.32, 0.72 - Math.abs(sunX) * 0.18), -0.78).normalize();
    this.moonDisc.position.copy(this.focusPos).addScaledVector(moonVec, 138);
    this.moonDisc.visible = this.blended.nightGlow > 0.32;

    if (this.blended.nightGlow < 0.78) {
      this.sunDir.set(sunX * 0.75 + 0.22, Math.max(0.42, sunY + 0.28), 0.56).normalize();
    } else {
      this.sunDir.set(-0.42, 0.76, -0.48).normalize();
    }
    this.applyShadowTracking();

    // Twinkling stars
    (this.starPoints.material as THREE.PointsMaterial).opacity =
      isRain ? 0 : this.blended.stars * (0.82 + Math.sin(elapsed * 1.6) * 0.14);

    // Drifting cel-shaded clouds across the wide valley sky
    const cloudSpeedMult = isRain ? 2.1 : 1.0;
    for (const c of this.clouds) {
      c.group.position.x += c.speed * cloudSpeedMult * dt;
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.28 + c.baseZ * 0.15) * 0.45;
      if (c.group.position.x > 84) c.group.position.x = -84;
    }

    // Rain streaks wrapping seamlessly around focusPos across all 4 zones
    this.rainLines.visible = isRain;
    if (isRain) {
      const attr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.rainCount; i++) {
        this.rainWorldY[i] -= 18.5 * dt;
        this.rainWorldX[i] -= 2.0 * dt;
        if (this.rainWorldY[i] < 0) {
          this.rainWorldY[i] += RAIN_HEIGHT;
          this.rainWorldX[i] = this.focusPos.x + (Math.random() - 0.5) * RAIN_SPAN_XZ;
          this.rainWorldZ[i] = this.focusPos.z + (Math.random() - 0.5) * RAIN_SPAN_XZ;
        }
        const wx = wrapCentered(this.rainWorldX[i], this.focusPos.x, RAIN_SPAN_XZ);
        const wz = wrapCentered(this.rainWorldZ[i], this.focusPos.z, RAIN_SPAN_XZ);
        const wy = this.rainWorldY[i];
        const idx = i * 6;
        this.rainPositions[idx] = wx;
        this.rainPositions[idx + 1] = wy;
        this.rainPositions[idx + 2] = wz;
        this.rainPositions[idx + 3] = wx - 0.12;
        this.rainPositions[idx + 4] = wy - 0.72;
        this.rainPositions[idx + 5] = wz;
      }
      attr.needsUpdate = true;
    }

    // Daytime golden pollen motes wrapping seamlessly around Rowan
    const moteMat = this.motesPoints.material as THREE.PointsMaterial;
    moteMat.opacity = isRain ? 0 : Math.max(0, 0.74 - this.blended.nightGlow * 0.85);
    if (moteMat.opacity > 0.02) {
      const attr = this.motesPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = this.motesBase[i] + Math.sin(elapsed * 0.42 + i) * 0.85;
        const by = this.motesBase[i + 1] + Math.cos(elapsed * 0.58 + i * 0.7) * 0.42;
        const bz = this.motesBase[i + 2] + Math.cos(elapsed * 0.34 + i) * 0.72;
        arr[i] = wrapCentered(bx, this.focusPos.x, MOTE_SPAN_XZ);
        arr[i + 1] = by;
        arr[i + 2] = wrapCentered(bz, this.focusPos.z, MOTE_SPAN_XZ);
      }
      attr.needsUpdate = true;
    }

    // Dusk/Night glowing fireflies wrapping seamlessly around Rowan
    const flyMat = this.fireflies.material as THREE.PointsMaterial;
    flyMat.opacity = Math.min(0.95, Math.max(0, this.blended.nightGlow * 1.12 - 0.1));
    flyMat.color.setHex(auroraFireflies ? 0x8ef5ff : 0xf7ff8a);
    if (flyMat.opacity > 0.02) {
      const attr = this.fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = this.fireflyBase[i] + Math.sin(elapsed * 0.68 + i * 1.3) * 1.25;
        const by = this.fireflyBase[i + 1] + Math.sin(elapsed * 1.25 + i) * 0.52;
        const bz = this.fireflyBase[i + 2] + Math.cos(elapsed * 0.58 + i * 0.9) * 1.25;
        arr[i] = wrapCentered(bx, this.focusPos.x, FLY_SPAN_XZ);
        arr[i + 1] = by;
        arr[i + 2] = wrapCentered(bz, this.focusPos.z, FLY_SPAN_XZ);
      }
      attr.needsUpdate = true;
    }

    // Butterflies across all 4 zones (day & dry)
    const showButterflies = !isRain && this.blended.nightGlow < 0.65;
    for (const bf of this.butterflies) {
      bf.group.visible = showButterflies;
      if (!showButterflies) continue;
      const a = elapsed * bf.speed + bf.phase;
      const nx = bf.center.x + Math.cos(a) * bf.radius;
      const nz = bf.center.z + Math.sin(a * 1.3) * bf.radius * 0.75;
      const ny = bf.center.y + Math.sin(a * 2.4) * 0.28;
      bf.group.rotation.y = Math.atan2(nx - bf.group.position.x, nz - bf.group.position.z);
      bf.group.position.set(nx, ny, nz);
      const flap = Math.sin(elapsed * 18 + bf.phase) * 0.75;
      bf.leftWing.rotation.y = flap;
      bf.rightWing.rotation.y = -flap;
    }
  }

  public dispose(): void {
    this.dotTex.dispose();
    this.haloTex.dispose();
    this.skyMat.dispose();
    this.cloudMat.dispose();
  }
}
