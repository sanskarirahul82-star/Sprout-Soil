import * as THREE from 'three';
import type { SeasonId, TimePhase, WeatherType } from '../systems/types';
import { createFlatToonMaterial } from './toonMaterials';
import {
  EAST_BRIDGE_RECT,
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
    zenith: new THREE.Color('#4d9be6'),
    horizon: new THREE.Color('#fff4db'),
    fog: new THREE.Color('#dfeee4'),
    fogDensity: 0.0040,
    sunColor: new THREE.Color('#fff5d6'),
    sunIntensity: 2.35,
    sunGlowColor: new THREE.Color('#ffeab0'),
    sunGlowStrength: 0.45,
    rimColor: new THREE.Color('#ffdca3'),
    rimIntensity: 0.56,
    hemiSky: new THREE.Color('#bce4ff'),
    hemiGround: new THREE.Color('#7c9c59'),
    hemiIntensity: 1.16,
    cloudTint: new THREE.Color('#fffcf4'),
    stars: 0,
    nightGlow: 0,
  },
  golden: {
    zenith: new THREE.Color('#447fc4'),
    horizon: new THREE.Color('#ffd498'),
    fog: new THREE.Color('#f0d8b2'),
    fogDensity: 0.0044,
    sunColor: new THREE.Color('#ffca78'),
    sunIntensity: 2.55,
    sunGlowColor: new THREE.Color('#ffbf69'),
    sunGlowStrength: 0.72,
    rimColor: new THREE.Color('#ffbd73'),
    rimIntensity: 0.78,
    hemiSky: new THREE.Color('#ffe2b0'),
    hemiGround: new THREE.Color('#807046'),
    hemiIntensity: 1.02,
    cloudTint: new THREE.Color('#ffefd6'),
    stars: 0.05,
    nightGlow: 0.2,
  },
  sunset: {
    zenith: new THREE.Color('#423d7a'),
    horizon: new THREE.Color('#ff926e'),
    fog: new THREE.Color('#d49587'),
    fogDensity: 0.0054,
    sunColor: new THREE.Color('#ff8c66'),
    sunIntensity: 1.7,
    sunGlowColor: new THREE.Color('#ff7f59'),
    sunGlowStrength: 0.82,
    rimColor: new THREE.Color('#ffa07a'),
    rimIntensity: 0.64,
    hemiSky: new THREE.Color('#f0a69b'),
    hemiGround: new THREE.Color('#524652'),
    hemiIntensity: 0.78,
    cloudTint: new THREE.Color('#ffc6b0'),
    stars: 0.45,
    nightGlow: 0.82,
  },
  night: {
    zenith: new THREE.Color('#10193b'),
    horizon: new THREE.Color('#293c73'),
    fog: new THREE.Color('#1f2f59'),
    fogDensity: 0.0052,
    sunColor: new THREE.Color('#a8c4ff'),
    sunIntensity: 0.82,
    sunGlowColor: new THREE.Color('#7ca3f5'),
    sunGlowStrength: 0.28,
    rimColor: new THREE.Color('#7fa8ff'),
    rimIntensity: 0.48,
    hemiSky: new THREE.Color('#4c68b2'),
    hemiGround: new THREE.Color('#22303a'),
    hemiIntensity: 0.65,
    cloudTint: new THREE.Color('#526799'),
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
  centerX: number;
  centerY: number;
  centerZ: number;
  radius: number;
  speed: number;
  phase: number;
  prevX: number;
  prevZ: number;
}

interface DriftingPetal {
  mesh: THREE.Mesh;
  ox: number;
  oy: number;
  oz: number;
  speedX: number;
  speedY: number;
  phase: number;
}

interface BirdFlock {
  centerX: number;
  centerZ: number;
  altitude: number;
  orbitRx: number;
  orbitRz: number;
  speed: number;
  phase: number;
  birds: {
    group: THREE.Group;
    leftWing: THREE.Mesh;
    rightWing: THREE.Mesh;
    ox: number;
    oy: number;
    oz: number;
    flapOffset: number;
  }[];
}

interface CloudInfo {
  group: THREE.Group;
  speed: number;
  baseY: number;
  baseZ: number;
}

const SKY_RADIUS = 320;
const RAIN_SPAN_XZ = 32;
const RAIN_HEIGHT = 18;
const MOTE_SPAN_XZ = 28;
const FLY_SPAN_XZ = 30;
const PETAL_SPAN_XZ = 34;
const CLOUD_WRAP_X = 175;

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
  private readonly petals: DriftingPetal[] = [];
  private readonly butterflies: Butterfly[] = [];
  private readonly birdFlocks: BirdFlock[] = [];
  private readonly sunDisc: THREE.Mesh;
  private readonly sunHalo: THREE.Sprite;
  private readonly moonDisc: THREE.Mesh;
  private readonly moonHalo: THREE.Sprite;
  private readonly dotTex: THREE.CanvasTexture;
  private readonly haloTex: THREE.CanvasTexture;
  private readonly focusPos = new THREE.Vector3(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z);
  private readonly sunDir = new THREE.Vector3(0.45, 0.72, 0.52).normalize();
  private readonly tmpVec = new THREE.Vector3();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly blended: Palette = {
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    fog: new THREE.Color(),
    fogDensity: 0.0040,
    sunColor: new THREE.Color(),
    sunIntensity: 2.35,
    sunGlowColor: new THREE.Color(),
    sunGlowStrength: 0.45,
    rimColor: new THREE.Color(),
    rimIntensity: 0.56,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 1.16,
    cloudTint: new THREE.Color(),
    stars: 0,
    nightGlow: 0,
  };
  private readonly rainFogTint = new THREE.Color('#8094a3');
  private readonly winterHorizonTint = new THREE.Color('#e6f1ff');
  private readonly winterFogTint = new THREE.Color('#dae7f5');
  private readonly fogRef: THREE.FogExp2;

  constructor(scene: THREE.Scene) {
    this.group.name = 'sky_weather';

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    // Light, open pastoral FogExp2 so distant landmarks stay bright and readable
    this.fogRef = new THREE.FogExp2('#dfeee4', 0.0040);
    scene.fog = this.fogRef;

    this.dotTex = makeSoftDotTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.62)');
    this.haloTex = makeSoftDotTexture('rgba(255,252,235,0.85)', 'rgba(255,220,165,0.28)');

    // Expanded atmospheric Sky Dome (radius 320m, fits camera.far = 480)
    this.skyMat = trackMat(
      new THREE.ShaderMaterial({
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
            vec3 col = mix(uHorizon, uZenith, pow(h, 0.56));
            float band = smoothstep(0.28, 0.0, h) * 0.16;
            col = mix(col, uHorizon, band);
            float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
            float wideGlow = pow(sunAmt, 5.0) * 0.42;
            float tightGlow = pow(sunAmt, 28.0) * 0.65;
            col += uSunGlowColor * (wideGlow + tightGlow) * uSunGlowStrength;
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      })
    );
    this.skyDome = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(SKY_RADIUS, 24, 16)), this.skyMat);
    this.skyDome.frustumCulled = false;
    this.group.add(this.skyDome);

    // Sun & Moon discs with soft glowing halos
    this.sunDisc = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(8.2, 14, 10)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xfff0b8, fog: false }))
    );
    this.sunHalo = new THREE.Sprite(
      trackMat(
        new THREE.SpriteMaterial({
          map: this.haloTex,
          color: 0xffd58a,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      )
    );
    this.sunHalo.scale.setScalar(50);
    this.sunDisc.add(this.sunHalo);
    this.group.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(5.8, 14, 10)),
      trackMat(new THREE.MeshBasicMaterial({ color: 0xebf1ff, fog: false }))
    );
    this.moonHalo = new THREE.Sprite(
      trackMat(
        new THREE.SpriteMaterial({
          map: this.haloTex,
          color: 0x99b8ff,
          transparent: true,
          opacity: 0.42,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      )
    );
    this.moonHalo.scale.setScalar(34);
    this.moonDisc.add(this.moonHalo);
    this.group.add(this.moonDisc);

    // Hemisphere ambient sky/ground fill
    this.hemiLight = new THREE.HemisphereLight('#bce4ff', '#7c9c59', 1.16);
    this.group.add(this.hemiLight);

    // Primary directional sun light (shadowless — blob shadows provide crisp 60 FPS grounding on mobile)
    this.sunLight = new THREE.DirectionalLight('#fff5d6', 2.35);
    this.sunLight.position.set(16, 28, 18);
    this.sunLight.castShadow = false;
    this.group.add(this.sunLight);
    this.group.add(this.sunLight.target);

    // Soft warm sunlit rim/fill directional light opposite main sun (no shadows)
    this.rimLight = new THREE.DirectionalLight('#ffdca3', 0.56);
    this.rimLight.position.set(-18, 14, -22);
    this.rimLight.castShadow = false;
    this.group.add(this.rimLight);

    // Starfield comfortably inside the 320m sky dome
    const starCount = 260;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = ((i * 2.3999632) % (Math.PI * 2)) + Math.random() * 0.25;
      const phi = Math.acos(0.14 + Math.random() * 0.86);
      const r = 275;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = trackGeo(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starPoints = new THREE.Points(
      starGeo,
      trackMat(
        new THREE.PointsMaterial({
          color: 0xfffbe6,
          map: this.dotTex,
          size: 2.5,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          fog: false,
        })
      )
    );
    this.starPoints.frustumCulled = false;
    this.group.add(this.starPoints);

    // Fluffy drifting cel-shaded 3D clouds across the wide sunlit valley sky
    this.cloudMat = trackMat(
      createFlatToonMaterial('#fffcf4', {
        transparent: true,
        opacity: 0.92,
      })
    );
    const puffGeo = trackGeo(new THREE.SphereGeometry(1, 9, 7));
    for (let i = 0; i < 20; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMat);
        const s = 2.8 + ((i * 13 + p * 7) % 10) * 0.24;
        puff.position.set(
          (p - (puffs - 1) * 0.5) * 3.8,
          Math.sin(p * 1.3) * 0.72 + (p === Math.floor(puffs / 2) ? 0.75 : 0),
          ((p % 2 === 0 ? 1 : -1) * 0.9)
        );
        puff.scale.set(s * 1.65, s * 0.72, s * 1.12);
        cg.add(puff);
      }
      const baseY = 30 + (i % 4) * 5.8 + (i % 3) * 1.4;
      const baseZ = -148 + (i / 20) * 208 + ((i * 17) % 18) - 9;
      cg.position.set(-CLOUD_WRAP_X + (i / 20) * CLOUD_WRAP_X * 2, baseY, baseZ);
      this.clouds.push({
        group: cg,
        speed: 0.85 + (i % 5) * 0.22,
        baseY,
        baseZ,
      });
      this.group.add(cg);
    }

    // Flocks of small gliding birds soaring across the open valley sky
    this.buildBirdFlocks(trackGeo, trackMat);

    // Falling rain streaks wrapped seamlessly around focusPos (trimmed count for mobile)
    this.rainCount = 260;
    this.rainWorldX = new Float32Array(this.rainCount);
    this.rainWorldY = new Float32Array(this.rainCount);
    this.rainWorldZ = new Float32Array(this.rainCount);
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      this.rainWorldX[i] = (Math.random() - 0.5) * RAIN_SPAN_XZ;
      this.rainWorldY[i] = Math.random() * RAIN_HEIGHT;
      this.rainWorldZ[i] = (Math.random() - 0.5) * RAIN_SPAN_XZ;
    }
    const rainGeo = trackGeo(new THREE.BufferGeometry());
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      trackMat(
        new THREE.LineBasicMaterial({
          color: 0xcce8ff,
          transparent: true,
          opacity: 0.52,
          depthWrite: false,
        })
      )
    );
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.group.add(this.rainLines);

    // Daytime golden pollen motes wrapping seamlessly around Rowan
    const moteCount = 60;
    this.motesBase = new Float32Array(moteCount * 3);
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const x = (Math.random() - 0.5) * MOTE_SPAN_XZ;
      const y = 0.65 + Math.random() * 4.5;
      const z = (Math.random() - 0.5) * MOTE_SPAN_XZ;
      this.motesBase[i * 3] = x;
      this.motesBase[i * 3 + 1] = y;
      this.motesBase[i * 3 + 2] = z;
      motePos[i * 3] = x;
      motePos[i * 3 + 1] = y;
      motePos[i * 3 + 2] = z;
    }
    const moteGeo = trackGeo(new THREE.BufferGeometry());
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    this.motesPoints = new THREE.Points(
      moteGeo,
      trackMat(
        new THREE.PointsMaterial({
          color: 0xffeba0,
          map: this.dotTex,
          size: 0.28,
          transparent: true,
          opacity: 0.68,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );
    this.motesPoints.frustumCulled = false;
    this.group.add(this.motesPoints);

    // Dusk/Night glowing fireflies wrapping seamlessly around Rowan
    const flyCount = 48;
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
    const flyGeo = trackGeo(new THREE.BufferGeometry());
    flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
    this.fireflies = new THREE.Points(
      flyGeo,
      trackMat(
        new THREE.PointsMaterial({
          color: 0xf7ff8a,
          map: this.dotTex,
          size: 0.44,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      )
    );
    this.fireflies.frustumCulled = false;
    this.group.add(this.fireflies);

    // Animated butterflies fluttering near flowers, meadow brook & all 4 zones
    const wingGeo = trackGeo(new THREE.BufferGeometry());
    wingGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          0, 0, 0,
          0.14, 0.02, 0.08,
          0.1, 0.01, -0.09,
        ],
        3
      )
    );
    wingGeo.computeVertexNormals();

    const bfColors = [0xffb7d5, 0xffe28a, 0x99d8ff, 0xffd29d, 0xd8b4fe, 0xffffff];
    const bfMats = bfColors.map((col) =>
      trackMat(
        new THREE.MeshBasicMaterial({
          color: col,
          side: THREE.DoubleSide,
        })
      )
    );

    const bridgeMidX = (EAST_BRIDGE_RECT.minX + EAST_BRIDGE_RECT.maxX) * 0.5;
    const bridgeMidZ = (EAST_BRIDGE_RECT.minZ + EAST_BRIDGE_RECT.maxZ) * 0.5;

    const bfCenters: Array<[number, number, number]> = [
      // Homestead flowers
      [-2.2, 1.35, 3.2],
      [3.6, 1.45, -1.8],
      [-6.8, 1.35, 4.4],
      [6.4, 1.5, 6.8],
      // Winding east road wildflowers & meadow brook bridge
      [18.5, 1.45, 8.8],
      [30.0, 1.4, 11.4],
      [bridgeMidX - 1.8, 1.5, bridgeMidZ - 2.8],
      [bridgeMidX + 2.4, 1.38, bridgeMidZ + 2.8],
      [62.5, 1.45, -1.2],
      [75.5, 1.45, -2.4],
      // Winding west workshop trail wildflowers
      [-22.0, 1.4, 10.6],
      [-40.5, 1.4, 6.0],
      [-61.0, 1.4, -2.2],
      // Winding north Heart-Tree trail wildflowers
      [19.5, 1.5, -12.0],
      [14.0, 1.55, -52.0],
      [6.5, 1.5, -82.0],
      // Market Square
      [MARKET_PLAZA_CENTER.x - 2.6, 1.55, MARKET_PLAZA_CENTER.z + 3.2],
      [MARKET_PLAZA_CENTER.x + 2.8, 1.45, MARKET_PLAZA_CENTER.z + 1.8],
      // Workshop
      [WORKSHOP_INTERACT_POS.x + 3.0, 1.5, WORKSHOP_INTERACT_POS.z + 2.4],
      [WORKSHOP_INTERACT_POS.x - 3.2, 1.4, WORKSHOP_INTERACT_POS.z + 1.6],
      // Heart-Tree Sanctuary
      [HEART_TREE_INTERACT_POS.x - 3.4, 1.6, HEART_TREE_INTERACT_POS.z + 1.6],
      [HEART_TREE_INTERACT_POS.x + 3.2, 1.75, HEART_TREE_INTERACT_POS.z - 0.6],
    ];

    for (let i = 0; i < bfCenters.length; i++) {
      const bg = new THREE.Group();
      const mat = bfMats[i % bfMats.length];
      const lw = new THREE.Mesh(wingGeo, mat);
      lw.scale.x = -1;
      const rw = new THREE.Mesh(wingGeo, mat);
      bg.add(lw, rw);
      const [bx, by, bz] = bfCenters[i];
      bg.position.set(bx, by, bz);
      this.butterflies.push({
        group: bg,
        leftWing: lw,
        rightWing: rw,
        centerX: bx,
        centerY: by,
        centerZ: bz,
        radius: 1.6 + (i % 3) * 0.78,
        speed: 0.48 + (i % 4) * 0.12,
        phase: i * 1.17,
        prevX: bx,
        prevZ: bz,
      });
      this.group.add(bg);
    }

    // Floating pastel blossom petals drifting gently along the roads near Rowan
    const petalGeo = trackGeo(new THREE.PlaneGeometry(0.16, 0.11));
    const petalColors = [0xffc4da, 0xffe4ed, 0xfff5d4, 0xffd0e1];
    const petalMats = petalColors.map((col) =>
      trackMat(
        new THREE.MeshBasicMaterial({
          color: col,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.88,
          depthWrite: false,
        })
      )
    );
    for (let i = 0; i < 36; i++) {
      const m = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
      const ox = (Math.random() - 0.5) * PETAL_SPAN_XZ;
      const oy = 0.6 + Math.random() * 5.2;
      const oz = (Math.random() - 0.5) * PETAL_SPAN_XZ;
      m.position.set(ox, oy, oz);
      this.group.add(m);
      this.petals.push({
        mesh: m,
        ox,
        oy,
        oz,
        speedX: 0.85 + Math.random() * 0.65,
        speedY: 0.28 + Math.random() * 0.24,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.applyShadowTracking();
  }

  private buildBirdFlocks(
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T
  ): void {
    // Sleek small gliding bird wing triangle + tapered body reused across all flocks
    const wingGeo = trackGeo(new THREE.BufferGeometry());
    wingGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [
          0, 0, 0.18,
          0.48, 0.05, -0.05,
          0, 0, -0.2,
        ],
        3
      )
    );
    wingGeo.computeVertexNormals();

    const bodyGeo = trackGeo(new THREE.ConeGeometry(0.062, 0.4, 4));
    bodyGeo.rotateX(Math.PI / 2);

    const birdMatLight = trackMat(
      new THREE.MeshBasicMaterial({ color: '#fdfaf2', side: THREE.DoubleSide })
    );
    const birdMatSlate = trackMat(
      new THREE.MeshBasicMaterial({ color: '#455466', side: THREE.DoubleSide })
    );

    const flockSpecs: Array<{
      cx: number;
      cz: number;
      alt: number;
      rx: number;
      rz: number;
      speed: number;
      phase: number;
      count: number;
      dark: boolean;
    }> = [
      // Soaring across Homestead & meadows
      { cx: 8, cz: -14, alt: 17, rx: 32, rz: 24, speed: 0.11, phase: 0.4, count: 5, dark: true },
      // Crossing the East Market Road & brook bridge
      { cx: 48, cz: -4, alt: 20, rx: 34, rz: 24, speed: -0.095, phase: 2.1, count: 5, dark: false },
      // Over Oakhaven Market Square
      { cx: 92, cz: -2, alt: 21, rx: 28, rz: 22, speed: 0.105, phase: 3.4, count: 4, dark: true },
      // Over Barnaby's Workshop & Timberline trail
      { cx: -60, cz: -14, alt: 22, rx: 34, rz: 26, speed: 0.09, phase: 4.3, count: 5, dark: true },
      // Gliding above the Ancient Heart-Tree sanctuary
      { cx: 0, cz: -96, alt: 23, rx: 32, rz: 26, speed: -0.092, phase: 1.2, count: 4, dark: false },
    ];

    for (const spec of flockSpecs) {
      const mat = spec.dark ? birdMatSlate : birdMatLight;
      const flock: BirdFlock = {
        centerX: spec.cx,
        centerZ: spec.cz,
        altitude: spec.alt,
        orbitRx: spec.rx,
        orbitRz: spec.rz,
        speed: spec.speed,
        phase: spec.phase,
        birds: [],
      };
      for (let i = 0; i < spec.count; i++) {
        const bg = new THREE.Group();
        const body = new THREE.Mesh(bodyGeo, mat);
        const lw = new THREE.Mesh(wingGeo, mat);
        lw.scale.x = -1;
        const rw = new THREE.Mesh(wingGeo, mat);
        bg.add(body, lw, rw);
        const sc = 0.95 + (i % 3) * 0.18;
        bg.scale.setScalar(sc);
        this.group.add(bg);

        // V-formation stagger offsets
        const side = i === 0 ? 0 : i % 2 === 1 ? -1 : 1;
        const rank = Math.ceil(i / 2);
        flock.birds.push({
          group: bg,
          leftWing: lw,
          rightWing: rw,
          ox: side * rank * 1.6,
          oy: (i % 3 - 1) * 0.35,
          oz: -rank * 1.35,
          flapOffset: i * 0.9,
        });
      }
      this.birdFlocks.push(flock);
    }
  }

  /** Updates the focus point (Rowan's position) so lighting, sky, and weather follow smoothly. */
  public setFocusPosition(pos: THREE.Vector3): void {
    this.focusPos.set(pos.x, 0, pos.z);
    this.skyDome.position.set(pos.x, 0, pos.z);
    this.starPoints.position.set(pos.x, 0, pos.z);
  }

  /** Returns smooth 0..1 dusk/night glow intensity for lanterns, windows, and shrines. */
  public getNightGlow(): number {
    return this.nightGlow;
  }

  /** Adjusts minor halo/cloud density for lower-power devices (shadows stay disabled everywhere). */
  public setQuality(high: boolean): void {
    this.sunHalo.visible = high;
    this.moonHalo.visible = high;
    this.cloudMat.opacity = high ? 0.92 : 0.86;
  }

  /** Keeps directional sun and rim light aligned around Rowan without shadow-map overhead. */
  private applyShadowTracking(): void {
    this.sunLight.target.position.copy(this.focusPos);
    this.sunLight.position.copy(this.focusPos).addScaledVector(this.sunDir, 38);
    this.sunLight.target.updateMatrixWorld();

    this.tmpVec
      .set(-this.sunDir.x, Math.max(0.45, 0.78 - this.sunDir.y * 0.25), -this.sunDir.z)
      .normalize();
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
      this.blended.fogDensity = 0.0095;
    } else if (season === 'winter') {
      this.blended.horizon.lerp(this.winterHorizonTint, 0.24);
      this.blended.fog.lerp(this.winterFogTint, 0.24);
      this.blended.fogDensity += 0.0006;
    }

    this.skyMat.uniforms.uZenith.value.copy(this.blended.zenith);
    this.skyMat.uniforms.uHorizon.value.copy(this.blended.horizon);
    this.skyMat.uniforms.uSunGlowColor.value.copy(this.blended.sunGlowColor);
    this.skyMat.uniforms.uSunGlowStrength.value = this.blended.sunGlowStrength;
    this.fogRef.color.copy(this.blended.fog);
    this.fogRef.density = this.blended.fogDensity;

    this.sunLight.color.copy(this.blended.sunColor);
    this.sunLight.intensity = this.blended.sunIntensity;
    this.rimLight.color.copy(this.blended.rimColor);
    this.rimLight.intensity = this.blended.rimIntensity;
    this.hemiLight.color.copy(this.blended.hemiSky);
    this.hemiLight.groundColor.copy(this.blended.hemiGround);
    this.hemiLight.intensity = this.blended.hemiIntensity;
    this.cloudMat.color.copy(this.blended.cloudTint);
    this.nightGlow = this.blended.nightGlow;

    const sunAngle = (timeOfDay + 0.05) * Math.PI * 1.15;
    const sunX = Math.cos(sunAngle) * 1.0;
    const sunY = Math.max(-0.12, Math.sin(sunAngle) * 0.85 + 0.18);
    const sunZ = -0.68;
    this.tmpVec.set(sunX, sunY, sunZ).normalize();
    this.skyMat.uniforms.uSunDir.value.copy(this.tmpVec);

    this.sunDisc.position.copy(this.focusPos).addScaledVector(this.tmpVec, 240);
    this.sunDisc.visible = this.blended.nightGlow < 0.86 && !isRain;
    (this.sunHalo.material as THREE.SpriteMaterial).color.copy(this.blended.sunGlowColor);
    (this.sunHalo.material as THREE.SpriteMaterial).opacity = this.blended.sunGlowStrength * 0.9;

    const moonVec = this.tmpVec
      .set(-sunX * 0.85, Math.max(0.32, 0.72 - Math.abs(sunX) * 0.18), -0.78)
      .normalize();
    this.moonDisc.position.copy(this.focusPos).addScaledVector(moonVec, 236);
    this.moonDisc.visible = this.blended.nightGlow > 0.32;

    if (this.blended.nightGlow < 0.78) {
      this.sunDir.set(sunX * 0.75 + 0.22, Math.max(0.42, sunY + 0.28), 0.56).normalize();
    } else {
      this.sunDir.set(-0.42, 0.76, -0.48).normalize();
    }
    this.applyShadowTracking();

    (this.starPoints.material as THREE.PointsMaterial).opacity = isRain
      ? 0
      : this.blended.stars * (0.82 + Math.sin(elapsed * 1.6) * 0.14);

    // Drifting fluffy clouds
    const cloudSpeedMult = isRain ? 2.1 : 1.0;
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.group.position.x += c.speed * cloudSpeedMult * dt;
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.25 + c.baseZ * 0.12) * 0.55;
      if (c.group.position.x > CLOUD_WRAP_X) c.group.position.x = -CLOUD_WRAP_X;
    }

    // Gliding bird flocks across the valley sky (tucked away during rain or deep night)
    const showBirds = !isRain && this.blended.nightGlow < 0.72;
    for (let f = 0; f < this.birdFlocks.length; f++) {
      const flock = this.birdFlocks[f];
      const ang = elapsed * flock.speed + flock.phase;
      const fx = flock.centerX + Math.cos(ang) * flock.orbitRx;
      const fz = flock.centerZ + Math.sin(ang) * flock.orbitRz;
      // Tangent heading along elliptical sky path
      const tx = -Math.sin(ang) * flock.orbitRx * flock.speed;
      const tz = Math.cos(ang) * flock.orbitRz * flock.speed;
      const heading = Math.atan2(tx, tz);
      const cosH = Math.cos(heading);
      const sinH = Math.sin(heading);

      for (let i = 0; i < flock.birds.length; i++) {
        const b = flock.birds[i];
        b.group.visible = showBirds;
        if (!showBirds) continue;
        // Rotate formation offset into world heading
        const wx = fx + b.ox * cosH + b.oz * sinH;
        const wz = fz - b.ox * sinH + b.oz * cosH;
        const wy = flock.altitude + b.oy + Math.sin(elapsed * 0.7 + b.flapOffset) * 0.45;
        b.group.position.set(wx, wy, wz);
        b.group.rotation.y = heading;

        // Occasional calm gliding vs gentle flapping cycles
        const cycle = (elapsed * 0.55 + b.flapOffset) % 4.0;
        const flap =
          cycle < 1.6
            ? Math.sin(elapsed * 9.5 + b.flapOffset) * 0.52
            : Math.sin(elapsed * 2.0 + b.flapOffset) * 0.08 + 0.14;
        b.leftWing.rotation.z = -flap;
        b.rightWing.rotation.z = flap;
      }
    }

    // Rain streaks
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

    // Daytime pollen motes
    const moteMat = this.motesPoints.material as THREE.PointsMaterial;
    moteMat.opacity = isRain ? 0 : Math.max(0, 0.68 - this.blended.nightGlow * 0.85);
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

    // Dusk/Night fireflies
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

    // Fluttering butterflies across meadows, brook & all 4 zones
    const showButterflies = !isRain && this.blended.nightGlow < 0.65;
    for (let i = 0; i < this.butterflies.length; i++) {
      const bf = this.butterflies[i];
      bf.group.visible = showButterflies;
      if (!showButterflies) continue;
      const a = elapsed * bf.speed + bf.phase;
      const nx = bf.centerX + Math.cos(a) * bf.radius;
      const nz = bf.centerZ + Math.sin(a * 1.3) * bf.radius * 0.78;
      const ny = bf.centerY + Math.sin(a * 2.4) * 0.28;
      bf.group.rotation.y = Math.atan2(nx - bf.prevX, nz - bf.prevZ);
      bf.prevX = nx;
      bf.prevZ = nz;
      bf.group.position.set(nx, ny, nz);
      const flap = Math.sin(elapsed * 17 + bf.phase) * 0.78;
      bf.leftWing.rotation.z = -flap;
      bf.rightWing.rotation.z = flap;
    }

    // Floating pastel blossom petals drifting gently along whichever road Rowan walks
    const showPetals = !isRain && this.blended.nightGlow < 0.72;
    for (let i = 0; i < this.petals.length; i++) {
      const pt = this.petals[i];
      pt.mesh.visible = showPetals;
      if (!showPetals) continue;
      pt.ox += pt.speedX * dt;
      pt.oz += Math.sin(elapsed * 0.7 + pt.phase) * 0.25 * dt;
      pt.oy -= pt.speedY * dt;
      if (pt.oy < 0.25) pt.oy = 5.2 + (i % 5) * 0.3;
      const wx = wrapCentered(pt.ox, this.focusPos.x, PETAL_SPAN_XZ);
      const wz = wrapCentered(pt.oz, this.focusPos.z, PETAL_SPAN_XZ);
      pt.mesh.position.set(wx, pt.oy, wz);
      pt.mesh.rotation.set(
        elapsed * 1.4 + pt.phase,
        elapsed * 1.1 + pt.phase,
        Math.sin(elapsed * 2.2 + pt.phase) * 0.7
      );
    }
  }

  public dispose(): void {
    this.dotTex.dispose();
    this.haloTex.dispose();
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
  }
}
