import * as THREE from 'three';
import type { SeasonId, TimePhase, WeatherType } from '../systems/types';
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
  midSky: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  fogDensity: number;
  sunColor: THREE.Color;
  sunIntensity: number;
  sunGlowColor: THREE.Color;
  sunGlowStrength: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  cloudTop: THREE.Color;
  cloudShadow: THREE.Color;
  cloudRim: THREE.Color;
  stars: number;
  nightGlow: number;
}

type SkyStageKey = 'morning' | 'noon' | 'golden' | 'dusk' | 'night';

const SKY_PALETTES: Record<SkyStageKey, Palette> = {
  morning: {
    zenith: new THREE.Color('#4d9be6'),
    midSky: new THREE.Color('#9cd1f5'),
    horizon: new THREE.Color('#ffe8d1'),
    fog: new THREE.Color('#e6eee6'),
    fogDensity: 0.0038,
    sunColor: new THREE.Color('#fff1cf'),
    sunIntensity: 2.35,
    sunGlowColor: new THREE.Color('#ffdfa0'),
    sunGlowStrength: 0.56,
    hemiSky: new THREE.Color('#c7e8ff'),
    hemiGround: new THREE.Color('#86a662'),
    hemiIntensity: 1.32,
    cloudTop: new THREE.Color('#fffaf2'),
    cloudShadow: new THREE.Color('#d4dce8'),
    cloudRim: new THREE.Color('#ffe0b5'),
    stars: 0.0,
    nightGlow: 0.0,
  },
  noon: {
    zenith: new THREE.Color('#2c7fd6'),
    midSky: new THREE.Color('#7bc2f5'),
    horizon: new THREE.Color('#eef7ff'),
    fog: new THREE.Color('#dcecf0'),
    fogDensity: 0.0036,
    sunColor: new THREE.Color('#fff8e6'),
    sunIntensity: 2.55,
    sunGlowColor: new THREE.Color('#fff1c7'),
    sunGlowStrength: 0.42,
    hemiSky: new THREE.Color('#b8e2ff'),
    hemiGround: new THREE.Color('#7fa35d'),
    hemiIntensity: 1.38,
    cloudTop: new THREE.Color('#ffffff'),
    cloudShadow: new THREE.Color('#c5d7eb'),
    cloudRim: new THREE.Color('#fff9e8'),
    stars: 0.0,
    nightGlow: 0.0,
  },
  golden: {
    zenith: new THREE.Color('#4d7ab8'),
    midSky: new THREE.Color('#b0a0c4'),
    horizon: new THREE.Color('#ffdfb0'),
    fog: new THREE.Color('#f0dfc0'),
    fogDensity: 0.0040,
    sunColor: new THREE.Color('#ffe6bc'),
    sunIntensity: 2.35,
    sunGlowColor: new THREE.Color('#ffd08a'),
    sunGlowStrength: 0.68,
    hemiSky: new THREE.Color('#ffe9c7'),
    hemiGround: new THREE.Color('#8f7f5c'),
    hemiIntensity: 1.28,
    cloudTop: new THREE.Color('#fff5df'),
    cloudShadow: new THREE.Color('#c8a298'),
    cloudRim: new THREE.Color('#ffcf96'),
    stars: 0.06,
    nightGlow: 0.18,
  },
  dusk: {
    zenith: new THREE.Color('#343970'),
    midSky: new THREE.Color('#846094'),
    horizon: new THREE.Color('#f2b294'),
    fog: new THREE.Color('#d1a69b'),
    fogDensity: 0.0048,
    sunColor: new THREE.Color('#f5cdb3'),
    sunIntensity: 1.65,
    sunGlowColor: new THREE.Color('#f5b08c'),
    sunGlowStrength: 0.72,
    hemiSky: new THREE.Color('#dec2cc'),
    hemiGround: new THREE.Color('#635868'),
    hemiIntensity: 1.05,
    cloudTop: new THREE.Color('#fce0d2'),
    cloudShadow: new THREE.Color('#745e82'),
    cloudRim: new THREE.Color('#f2b494'),
    stars: 0.55,
    nightGlow: 0.8,
  },
  night: {
    zenith: new THREE.Color('#0c1433'),
    midSky: new THREE.Color('#192959'),
    horizon: new THREE.Color('#304882'),
    fog: new THREE.Color('#1d2d57'),
    fogDensity: 0.0048,
    sunColor: new THREE.Color('#b5ceff'),
    sunIntensity: 0.88,
    sunGlowColor: new THREE.Color('#7ea5f7'),
    sunGlowStrength: 0.28,
    hemiSky: new THREE.Color('#5572bd'),
    hemiGround: new THREE.Color('#283645'),
    hemiIntensity: 0.82,
    cloudTop: new THREE.Color('#6b82b8'),
    cloudShadow: new THREE.Color('#21305c'),
    cloudRim: new THREE.Color('#9ab7f5'),
    stars: 1.0,
    nightGlow: 1.0,
  },
};

function lerpPalette(a: Palette, b: Palette, t: number, out: Palette): void {
  out.zenith.lerpColors(a.zenith, b.zenith, t);
  out.midSky.lerpColors(a.midSky, b.midSky, t);
  out.horizon.lerpColors(a.horizon, b.horizon, t);
  out.fog.lerpColors(a.fog, b.fog, t);
  out.fogDensity = THREE.MathUtils.lerp(a.fogDensity, b.fogDensity, t);
  out.sunColor.lerpColors(a.sunColor, b.sunColor, t);
  out.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
  out.sunGlowColor.lerpColors(a.sunGlowColor, b.sunGlowColor, t);
  out.sunGlowStrength = THREE.MathUtils.lerp(a.sunGlowStrength, b.sunGlowStrength, t);
  out.hemiSky.lerpColors(a.hemiSky, b.hemiSky, t);
  out.hemiGround.lerpColors(a.hemiGround, b.hemiGround, t);
  out.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);
  out.cloudTop.lerpColors(a.cloudTop, b.cloudTop, t);
  out.cloudShadow.lerpColors(a.cloudShadow, b.cloudShadow, t);
  out.cloudRim.lerpColors(a.cloudRim, b.cloudRim, t);
  out.stars = THREE.MathUtils.lerp(a.stars, b.stars, t);
  out.nightGlow = THREE.MathUtils.lerp(a.nightGlow, b.nightGlow, t);
}

function smoothStep(t: number): number {
  const c = THREE.MathUtils.clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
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
const CLOUD_WRAP_X = 185;

/**
 * Painted sky dome shader (Morning, Noon, Golden Hour, Dusk, Starry Night)
 * with twinkling procedural stars, crescent moon with earthshine, and soft
 * layered stylized cumulus cloud strata — single draw call, 60 FPS WebView safe.
 */
const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uMidSky;
  uniform vec3 uHorizon;
  uniform vec3 uSunDir;
  uniform vec3 uSunGlowColor;
  uniform float uSunGlowStrength;
  uniform vec3 uMoonDir;
  uniform vec3 uCloudTop;
  uniform vec3 uCloudShadow;
  uniform vec3 uCloudRim;
  uniform float uStars;
  uniform float uNightGlow;
  uniform float uRain;
  uniform float uTime;
  varying vec3 vDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(127.1, 311.7));
    p += dot(p, p + 34.53);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // Lightweight 3-octave painterly cloud noise (cheap for Android WebView)
  float cloudFbm(vec2 p) {
    float v = 0.0;
    v += 0.56 * vnoise(p);
    v += 0.28 * vnoise(p * 2.07 + vec2(5.2, 1.7));
    v += 0.16 * vnoise(p * 4.13 + vec2(-3.1, 6.4));
    return v;
  }

  float starField(vec2 uv, float scale, float density, float t) {
    vec2 g = uv * scale;
    vec2 id = floor(g);
    vec2 gv = fract(g) - 0.5;
    float h = hash21(id);
    if (h < density) return 0.0;
    vec2 off = vec2(hash21(id + 13.7), hash21(id + 41.3)) - 0.5;
    float d = length(gv - off * 0.58);
    float twinkle = 0.62 + 0.38 * sin(t * (1.8 + fract(h * 19.3) * 2.8) + h * 40.0);
    float star = smoothstep(0.11, 0.0, d) * twinkle;
    return star;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, 0.0, 1.0);

    // Smooth 3-stop painterly sky gradient
    float tLow = smoothstep(0.0, 0.34, h);
    float tHigh = smoothstep(0.24, 0.92, h);
    vec3 col = mix(uHorizon, uMidSky, tLow);
    col = mix(col, uZenith, tHigh);

    // Soft luminous horizon band
    float band = pow(1.0 - h, 4.5) * 0.22;
    col = mix(col, uHorizon, band);

    // Subtle below-horizon bounce fade so steep pitches never show a hard seam
    if (d.y < 0.0) {
      col = mix(uHorizon, uMidSky * 0.58, clamp(-d.y * 2.8, 0.0, 1.0));
    }

    // Atmospheric sun glow & halo
    vec3 sDir = normalize(uSunDir);
    float sunAmt = max(dot(d, sDir), 0.0);
    float wideGlow = pow(sunAmt, 4.0) * 0.42;
    float midGlow = pow(sunAmt, 18.0) * 0.52;
    float tightDisc = smoothstep(0.9965, 0.9988, sunAmt) * (1.0 - uNightGlow);
    col += uSunGlowColor * (wideGlow + midGlow) * uSunGlowStrength * (1.0 - uRain * 0.72);
    col = mix(col, vec3(1.0, 0.97, 0.86), tightDisc * (1.0 - uRain));

    // Twinkling stars & soft Milky Way whisper on dusk/night sky
    float starVis = uStars * smoothstep(0.05, 0.32, h) * (1.0 - uRain);
    if (starVis > 0.01) {
      // Equirectangular-like stable sphere UV avoiding pole pinching artifacts
      vec2 suv = vec2(atan(d.x, d.z) * 0.3183099, asin(clamp(d.y, -1.0, 1.0)) * 0.6366198);
      float s1 = starField(suv, 44.0, 0.955, uTime);
      float s2 = starField(suv + vec2(0.37, 0.19), 72.0, 0.968, uTime * 1.25);
      float s3 = starField(suv + vec2(0.11, 0.73), 26.0, 0.985, uTime * 0.8);
      float warmMix = hash21(floor(suv * 44.0));
      vec3 starCol = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.94, 0.82), warmMix);
      col += starCol * (s1 * 0.95 + s2 * 0.7 + s3 * 1.35) * starVis;
    }

    // Crisp painted crescent moon with soft halo & earthshine
    vec3 mDir = normalize(uMoonDir);
    float moonVis = smoothstep(0.28, 0.76, uNightGlow) * (1.0 - uRain * 0.88);
    if (moonVis > 0.01 && d.y > 0.0) {
      vec3 mRight = normalize(cross(vec3(0.0, 1.0, 0.0), mDir));
      vec3 mUp = cross(mDir, mRight);
      vec2 mp = vec2(dot(d, mRight), dot(d, mUp));
      float frontMask = smoothstep(0.0, 0.2, dot(d, mDir));
      float md = length(mp);
      // Soft moonlight halo
      float mHalo = exp(-md * 9.5) * 0.38 * moonVis * frontMask;
      col += vec3(0.55, 0.72, 1.0) * mHalo;
      // Main lunar disc minus offset shadow disc for classic storybook crescent
      float rMoon = 0.056;
      float disc = smoothstep(rMoon, rMoon - 0.004, md);
      float cutout = smoothstep(rMoon * 0.88, rMoon * 0.88 - 0.005, length(mp - vec2(0.024, 0.016)));
      float crescent = clamp(disc - cutout * 0.94, 0.0, 1.0);
      vec3 moonCol = mix(vec3(0.88, 0.93, 1.0), vec3(1.0, 0.97, 0.88), 0.35);
      // Subtle pearly earthshine inside the shaded crescent hollow
      col = mix(col, mix(col, vec3(0.24, 0.33, 0.56), 0.36), disc * moonVis * frontMask);
      col = mix(col, moonCol, crescent * moonVis * frontMask);
    }

    // Soft painted layered cumulus cloud bands on upper dome
    float cloudMask = smoothstep(0.02, 0.22, h) * smoothstep(0.98, 0.62, h);
    if (cloudMask > 0.005) {
      vec2 cp = d.xz / (d.y + 0.26);
      vec2 driftA = vec2(uTime * 0.012, uTime * 0.003);
      vec2 driftB = vec2(uTime * 0.007, -uTime * 0.002);

      float nA = cloudFbm(cp * 1.15 + driftA);
      float nB = cloudFbm(cp * 2.05 + driftB + vec2(3.7, -2.1));

      float threshA = mix(0.56, 0.38, uRain);
      float layerA = smoothstep(threshA, threshA + 0.14, nA);
      float layerB = smoothstep(threshA + 0.05, threshA + 0.2, nB) * 0.68;

      // Sample slight sun-ward offset for warm sunlit tops & shaded bases
      float nSun = cloudFbm(cp * 1.15 + driftA + sDir.xz * 0.08);
      float lit = smoothstep(-0.08, 0.14, nSun - nA + 0.05);
      vec3 cCol = mix(uCloudShadow, uCloudTop, clamp(lit * 0.8 + 0.25, 0.0, 1.0));
      cCol += uCloudRim * pow(sunAmt, 3.0) * (1.0 - lit * 0.35) * 0.45 * (1.0 - uRain);

      float alphaA = layerA * cloudMask * mix(0.76, 0.9, uRain);
      col = mix(col, cCol, alphaA);
      vec3 cColB = mix(uCloudShadow, uCloudTop, 0.68);
      col = mix(col, cColB, layerB * cloudMask * 0.42);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CLOUD_PUFF_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CLOUD_PUFF_FRAG = /* glsl */ `
  uniform vec3 uCloudTop;
  uniform vec3 uCloudShadow;
  uniform vec3 uCloudRim;
  uniform vec3 uSunDir;
  uniform float uOpacity;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  void main() {
    vec3 n = normalize(vNormalW);
    vec3 s = normalize(uSunDir);
    float upMix = clamp(n.y * 0.62 + 0.44, 0.0, 1.0);
    float sunLit = smoothstep(-0.15, 0.65, dot(n, s) * 0.5 + upMix * 0.65);
    vec3 col = mix(uCloudShadow, uCloudTop, sunLit);
    // Warm sunlit edge tint (golden hour & dusk glow!)
    float rim = pow(1.0 - abs(n.y), 1.6) * max(dot(normalize(vWorldPos), s), 0.0);
    col = mix(col, uCloudRim, clamp(rim * 0.62 + (1.0 - upMix) * 0.12, 0.0, 0.72));
    gl_FragColor = vec4(col, uOpacity);
  }
`;

export class SkyWeatherSystem {
  public readonly group = new THREE.Group();
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public nightGlow = 0;

  private readonly skyDome: THREE.Mesh;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly cloudMat: THREE.ShaderMaterial;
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
  private readonly sunHalo: THREE.Sprite;
  private readonly dotTex: THREE.CanvasTexture;
  private readonly haloTex: THREE.CanvasTexture;
  private readonly focusPos = new THREE.Vector3(PLAYER_SPAWN.x, 0, PLAYER_SPAWN.z);
  private readonly sunDir = new THREE.Vector3(0.45, 0.72, 0.52).normalize();
  private readonly skySunDir = new THREE.Vector3(0.4, 0.45, -0.8).normalize();
  private readonly skyMoonDir = new THREE.Vector3(-0.35, 0.58, -0.74).normalize();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly blended: Palette = {
    zenith: new THREE.Color(),
    midSky: new THREE.Color(),
    horizon: new THREE.Color(),
    fog: new THREE.Color(),
    fogDensity: 0.0038,
    sunColor: new THREE.Color(),
    sunIntensity: 2.35,
    sunGlowColor: new THREE.Color(),
    sunGlowStrength: 0.56,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 1.32,
    cloudTop: new THREE.Color(),
    cloudShadow: new THREE.Color(),
    cloudRim: new THREE.Color(),
    stars: 0,
    nightGlow: 0,
  };
  private readonly rainFogTint = new THREE.Color('#8094a3');
  private readonly rainCloudShadowTint = new THREE.Color('#5a6b7a');
  private readonly mistFogTint = new THREE.Color('#dbe6e8');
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
    this.fogRef = new THREE.FogExp2('#e6eee6', 0.0038);
    scene.fog = this.fogRef;

    this.dotTex = makeSoftDotTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.62)');
    this.haloTex = makeSoftDotTexture('rgba(255,252,235,0.85)', 'rgba(255,220,165,0.28)');

    // Custom painterly Sky Dome (radius 320m, fits camera.far = 480)
    this.skyMat = trackMat(
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uZenith: { value: SKY_PALETTES.morning.zenith.clone() },
          uMidSky: { value: SKY_PALETTES.morning.midSky.clone() },
          uHorizon: { value: SKY_PALETTES.morning.horizon.clone() },
          uSunDir: { value: this.skySunDir.clone() },
          uSunGlowColor: { value: SKY_PALETTES.morning.sunGlowColor.clone() },
          uSunGlowStrength: { value: SKY_PALETTES.morning.sunGlowStrength },
          uMoonDir: { value: this.skyMoonDir.clone() },
          uCloudTop: { value: SKY_PALETTES.morning.cloudTop.clone() },
          uCloudShadow: { value: SKY_PALETTES.morning.cloudShadow.clone() },
          uCloudRim: { value: SKY_PALETTES.morning.cloudRim.clone() },
          uStars: { value: 0 },
          uNightGlow: { value: 0 },
          uRain: { value: 0 },
          uTime: { value: 0 },
        },
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
      })
    );
    this.skyDome = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(SKY_RADIUS, 28, 20)),
      this.skyMat
    );
    this.skyDome.frustumCulled = false;
    this.group.add(this.skyDome);

    // Subtle soft sun halo sprite complementing the shader disc
    this.sunHalo = new THREE.Sprite(
      trackMat(
        new THREE.SpriteMaterial({
          map: this.haloTex,
          color: 0xffd58a,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        })
      )
    );
    this.sunHalo.scale.setScalar(58);
    this.group.add(this.sunHalo);

    // STRICT GUARDRAIL: max 1 DirectionalLight + 1 HemisphereLight in the entire scene!
    this.hemiLight = new THREE.HemisphereLight('#c7e8ff', '#86a662', 1.32);
    this.group.add(this.hemiLight);

    // Primary directional sun light (shadowless — blob shadows provide crisp 60 FPS grounding on mobile)
    this.sunLight = new THREE.DirectionalLight('#fff1cf', 2.35);
    this.sunLight.position.set(16, 28, 18);
    this.sunLight.castShadow = false;
    this.group.add(this.sunLight);
    this.group.add(this.sunLight.target);

    // Soft, layered stylized 3D cumulus clouds with warm sunset tinting & cool shaded bases
    this.cloudMat = trackMat(
      new THREE.ShaderMaterial({
        transparent: false,
        depthWrite: true,
        fog: false,
        uniforms: {
          uCloudTop: { value: SKY_PALETTES.morning.cloudTop.clone() },
          uCloudShadow: { value: SKY_PALETTES.morning.cloudShadow.clone() },
          uCloudRim: { value: SKY_PALETTES.morning.cloudRim.clone() },
          uSunDir: { value: this.skySunDir.clone() },
          uOpacity: { value: 1.0 },
        },
        vertexShader: CLOUD_PUFF_VERT,
        fragmentShader: CLOUD_PUFF_FRAG,
      })
    );

    const puffGeo = trackGeo(new THREE.SphereGeometry(1, 14, 10));
    for (let i = 0; i < 18; i++) {
      const cg = new THREE.Group();
      const puffs = 4 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(puffGeo, this.cloudMat);
        const normP = p / Math.max(1, puffs - 1) - 0.5;
        const arch = 1.0 - Math.abs(normP) * 1.45;
        const s = 3.2 + ((i * 11 + p * 7) % 10) * 0.25 + arch * 1.4;
        puff.position.set(
          normP * (puffs * 3.1),
          arch * 2.1 + (p % 2 === 0 ? 0.2 : -0.35),
          (p % 2 === 0 ? 1 : -1) * 1.05
        );
        // Flat cumulus base with plump rounded top puffs
        puff.scale.set(s * 1.65, s * (0.64 + Math.max(0, arch) * 0.24), s * 1.16);
        cg.add(puff);
      }
      const baseY = 30 + (i % 4) * 6.5 + (i % 3) * 1.8;
      const baseZ = -158 + (i / 18) * 218 + ((i * 17) % 20) - 10;
      cg.position.set(-CLOUD_WRAP_X + (i / 18) * CLOUD_WRAP_X * 2, baseY, baseZ);
      this.clouds.push({
        group: cg,
        speed: 0.72 + (i % 5) * 0.2,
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
      [-2.2, 1.35, 3.2],
      [3.6, 1.45, -1.8],
      [-6.8, 1.35, 4.4],
      [6.4, 1.5, 6.8],
      [18.5, 1.45, 8.8],
      [30.0, 1.4, 11.4],
      [bridgeMidX - 1.8, 1.5, bridgeMidZ - 2.8],
      [bridgeMidX + 2.4, 1.38, bridgeMidZ + 2.8],
      [62.5, 1.45, -1.2],
      [75.5, 1.45, -2.4],
      [-22.0, 1.4, 10.6],
      [-40.5, 1.4, 6.0],
      [-61.0, 1.4, -2.2],
      [19.5, 1.5, -12.0],
      [14.0, 1.55, -52.0],
      [6.5, 1.5, -82.0],
      [MARKET_PLAZA_CENTER.x - 2.6, 1.55, MARKET_PLAZA_CENTER.z + 3.2],
      [MARKET_PLAZA_CENTER.x + 2.8, 1.45, MARKET_PLAZA_CENTER.z + 1.8],
      [WORKSHOP_INTERACT_POS.x + 3.0, 1.5, WORKSHOP_INTERACT_POS.z + 2.4],
      [WORKSHOP_INTERACT_POS.x - 3.2, 1.4, WORKSHOP_INTERACT_POS.z + 1.6],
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

    this.applySunTracking();
  }

  private buildBirdFlocks(
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
    trackMat: <T extends THREE.Material>(m: T) => T
  ): void {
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
      { cx: 8, cz: -14, alt: 17, rx: 32, rz: 24, speed: 0.11, phase: 0.4, count: 5, dark: true },
      { cx: 48, cz: -4, alt: 20, rx: 34, rz: 24, speed: -0.095, phase: 2.1, count: 5, dark: false },
      { cx: 92, cz: -2, alt: 21, rx: 28, rz: 22, speed: 0.105, phase: 3.4, count: 4, dark: true },
      { cx: -60, cz: -14, alt: 22, rx: 34, rz: 26, speed: 0.09, phase: 4.3, count: 5, dark: true },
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
    const fx = Number.isFinite(pos.x) ? pos.x : PLAYER_SPAWN.x;
    const fz = Number.isFinite(pos.z) ? pos.z : PLAYER_SPAWN.z;
    this.focusPos.set(fx, 0, fz);
    this.skyDome.position.set(fx, 0, fz);
  }

  /** Returns smooth 0..1 dusk/night glow intensity for lanterns, windows, and shrines. */
  public getNightGlow(): number {
    return this.nightGlow;
  }

  /** Adjusts minor halo/cloud density for lower-power devices (shadows stay disabled everywhere). */
  public setQuality(high: boolean): void {
    this.sunHalo.visible = high;
    this.cloudMat.uniforms.uOpacity.value = 1.0;
  }

  private applySunTracking(): void {
    this.sunLight.target.position.copy(this.focusPos);
    this.sunLight.position.copy(this.focusPos).addScaledVector(this.sunDir, 38);
    this.sunLight.target.updateMatrixWorld();
  }

  public update(
    elapsed: number,
    dt: number,
    timeOfDay: number,
    weather: WeatherType,
    season: SeasonId,
    auroraFireflies: boolean
  ): void {
    const safeTime = Number.isFinite(timeOfDay) ? THREE.MathUtils.clamp(timeOfDay, 0, 1) : 0.12;
    const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0.016;
    const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;

    // 5-stage smooth diurnal blend: Morning -> Noon -> Golden Hour -> Dusk -> Starry Night
    if (safeTime < 0.22) {
      lerpPalette(SKY_PALETTES.morning, SKY_PALETTES.noon, smoothStep(safeTime / 0.22), this.blended);
    } else if (safeTime < 0.45) {
      lerpPalette(
        SKY_PALETTES.noon,
        SKY_PALETTES.golden,
        smoothStep((safeTime - 0.22) / 0.23),
        this.blended
      );
    } else if (safeTime < 0.68) {
      lerpPalette(
        SKY_PALETTES.golden,
        SKY_PALETTES.dusk,
        smoothStep((safeTime - 0.45) / 0.23),
        this.blended
      );
    } else if (safeTime < 0.84) {
      lerpPalette(
        SKY_PALETTES.dusk,
        SKY_PALETTES.night,
        smoothStep((safeTime - 0.68) / 0.16),
        this.blended
      );
    } else {
      lerpPalette(
        SKY_PALETTES.night,
        SKY_PALETTES.morning,
        smoothStep((safeTime - 0.84) / 0.16),
        this.blended
      );
    }

    const isRain = weather === 'rain';
    const isDrizzle = weather === 'drizzle';
    const isBreezy = weather === 'breezy';
    const isMist = weather === 'mist';
    const rainMix = isRain ? 1.0 : isDrizzle ? 0.5 : 0.0;
    if (isRain) {
      this.blended.zenith.lerp(this.rainFogTint, 0.45);
      this.blended.midSky.lerp(this.rainFogTint, 0.52);
      this.blended.horizon.lerp(this.rainFogTint, 0.56);
      this.blended.fog.lerp(this.rainFogTint, 0.56);
      this.blended.cloudTop.lerp(this.rainFogTint, 0.52);
      this.blended.cloudShadow.lerp(this.rainCloudShadowTint, 0.45);
      this.blended.cloudRim.lerp(this.rainFogTint, 0.55);
      this.blended.sunIntensity *= 0.62;
      this.blended.sunGlowStrength *= 0.22;
      this.blended.fogDensity = 0.0092;
    } else if (isDrizzle) {
      this.blended.zenith.lerp(this.rainFogTint, 0.24);
      this.blended.midSky.lerp(this.rainFogTint, 0.28);
      this.blended.horizon.lerp(this.rainFogTint, 0.32);
      this.blended.fog.lerp(this.rainFogTint, 0.32);
      this.blended.sunIntensity *= 0.8;
      this.blended.sunGlowStrength *= 0.5;
      this.blended.fogDensity = 0.0066;
    } else if (isMist) {
      this.blended.horizon.lerp(this.mistFogTint, 0.62);
      this.blended.midSky.lerp(this.mistFogTint, 0.32);
      this.blended.fog.lerp(this.mistFogTint, 0.58);
      this.blended.sunIntensity *= 0.84;
      this.blended.fogDensity = 0.0115;
    } else if (season === 'winter') {
      this.blended.horizon.lerp(this.winterHorizonTint, 0.22);
      this.blended.fog.lerp(this.winterFogTint, 0.22);
      this.blended.fogDensity += 0.0005;
    }
    const windMult = isBreezy ? 2.0 : isRain ? 1.6 : isDrizzle ? 1.2 : isMist ? 0.65 : 1.0;

    // Sun & Moon sky vectors
    const sunAngle = (safeTime + 0.04) * Math.PI * 1.18;
    const sunX = Math.cos(sunAngle) * 0.96;
    const sunY = Math.max(-0.08, Math.sin(sunAngle) * 0.78 + 0.2);
    const sunZ = -0.68;
    this.skySunDir.set(sunX, sunY, sunZ).normalize();
    this.skyMoonDir.set(-0.34, 0.52 + Math.sin(safeTime * Math.PI * 2) * 0.08, -0.76).normalize();

    const su = this.skyMat.uniforms;
    su.uZenith.value.copy(this.blended.zenith);
    su.uMidSky.value.copy(this.blended.midSky);
    su.uHorizon.value.copy(this.blended.horizon);
    su.uSunDir.value.copy(this.skySunDir);
    su.uSunGlowColor.value.copy(this.blended.sunGlowColor);
    su.uSunGlowStrength.value = this.blended.sunGlowStrength;
    su.uMoonDir.value.copy(this.skyMoonDir);
    su.uCloudTop.value.copy(this.blended.cloudTop);
    su.uCloudShadow.value.copy(this.blended.cloudShadow);
    su.uCloudRim.value.copy(this.blended.cloudRim);
    su.uStars.value = this.blended.stars;
    su.uNightGlow.value = this.blended.nightGlow;
    su.uRain.value = rainMix;
    su.uTime.value = safeElapsed;

    this.fogRef.color.copy(this.blended.fog);
    this.fogRef.density = Number.isFinite(this.blended.fogDensity)
      ? THREE.MathUtils.clamp(this.blended.fogDensity, 0, 0.02)
      : 0.0038;
    void safeDt;

    // Clamp directional light chroma so sunset/Golden Hour warmth never turns character skin red
    this.sunLight.color.setRGB(
      Math.min(1.0, this.blended.sunColor.r),
      Math.max(this.blended.sunColor.g, this.blended.sunColor.r * 0.78),
      Math.max(this.blended.sunColor.b, this.blended.sunColor.r * 0.62)
    );
    this.sunLight.intensity = this.blended.sunIntensity;
    this.hemiLight.color.copy(this.blended.hemiSky);
    this.hemiLight.groundColor.copy(this.blended.hemiGround);
    this.hemiLight.intensity = this.blended.hemiIntensity;
    this.nightGlow = this.blended.nightGlow;

    this.sunHalo.position.copy(this.focusPos).addScaledVector(this.skySunDir, 240);
    this.sunHalo.visible = this.blended.nightGlow < 0.85 && !isRain;
    (this.sunHalo.material as THREE.SpriteMaterial).color.copy(this.blended.sunGlowColor);
    (this.sunHalo.material as THREE.SpriteMaterial).opacity = this.blended.sunGlowStrength * 0.65;

    if (this.blended.nightGlow < 0.78) {
      this.sunDir.set(sunX * 0.75 + 0.22, Math.max(0.42, sunY + 0.28), 0.56).normalize();
    } else {
      this.sunDir.set(-0.42, 0.76, -0.48).normalize();
    }
    this.applySunTracking();

    // Update stylized 3D cumulus cloud shader uniforms
    const cu = this.cloudMat.uniforms;
    cu.uCloudTop.value.copy(this.blended.cloudTop);
    cu.uCloudShadow.value.copy(this.blended.cloudShadow);
    cu.uCloudRim.value.copy(this.blended.cloudRim);
    cu.uSunDir.value.copy(this.skySunDir);

    const cloudSpeedMult = isRain ? 2.1 : isBreezy ? 1.95 : isDrizzle ? 1.45 : isMist ? 0.55 : 1.0;
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      c.group.position.x += c.speed * cloudSpeedMult * dt;
      c.group.position.y = c.baseY + Math.sin(elapsed * 0.25 + c.baseZ * 0.12) * 0.55;
      if (c.group.position.x > CLOUD_WRAP_X) c.group.position.x = -CLOUD_WRAP_X;
    }

    // Gliding bird flocks across the valley sky
    const showBirds = !isRain && this.blended.nightGlow < 0.72;
    for (let f = 0; f < this.birdFlocks.length; f++) {
      const flock = this.birdFlocks[f];
      const ang = elapsed * flock.speed + flock.phase;
      const fx = flock.centerX + Math.cos(ang) * flock.orbitRx;
      const fz = flock.centerZ + Math.sin(ang) * flock.orbitRz;
      const tx = -Math.sin(ang) * flock.orbitRx * flock.speed;
      const tz = Math.cos(ang) * flock.orbitRz * flock.speed;
      const heading = Math.atan2(tx, tz);
      const cosH = Math.cos(heading);
      const sinH = Math.sin(heading);

      for (let i = 0; i < flock.birds.length; i++) {
        const b = flock.birds[i];
        b.group.visible = showBirds;
        if (!showBirds) continue;
        const wx = fx + b.ox * cosH + b.oz * sinH;
        const wz = fz - b.ox * sinH + b.oz * cosH;
        const wy = flock.altitude + b.oy + Math.sin(elapsed * 0.7 + b.flapOffset) * 0.45;
        b.group.position.set(wx, wy, wz);
        b.group.rotation.y = heading;

        const cycle = (elapsed * 0.55 + b.flapOffset) % 4.0;
        const flap =
          cycle < 1.6
            ? Math.sin(elapsed * 9.5 + b.flapOffset) * 0.52
            : Math.sin(elapsed * 2.0 + b.flapOffset) * 0.08 + 0.14;
        b.leftWing.rotation.z = -flap;
        b.rightWing.rotation.z = flap;
      }
    }

    // Rain & drizzle streaks
    const showRain = isRain || isDrizzle;
    this.rainLines.visible = showRain;
    if (showRain) {
      const rMat = this.rainLines.material as THREE.LineBasicMaterial;
      rMat.opacity = isRain ? 0.54 : 0.28;
      const fallSpeed = isRain ? 18.5 : 10.5;
      const activeCount = isRain ? this.rainCount : Math.floor(this.rainCount * 0.45);
      const attr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.rainCount; i++) {
        const idx = i * 6;
        if (i >= activeCount) {
          this.rainPositions[idx + 1] = -20;
          this.rainPositions[idx + 4] = -20;
          continue;
        }
        this.rainWorldY[i] -= fallSpeed * dt;
        this.rainWorldX[i] -= (isRain ? 2.4 : 1.0) * dt;
        if (this.rainWorldY[i] < 0) {
          this.rainWorldY[i] += RAIN_HEIGHT;
          this.rainWorldX[i] = this.focusPos.x + (Math.random() - 0.5) * RAIN_SPAN_XZ;
          this.rainWorldZ[i] = this.focusPos.z + (Math.random() - 0.5) * RAIN_SPAN_XZ;
        }
        const wx = wrapCentered(this.rainWorldX[i], this.focusPos.x, RAIN_SPAN_XZ);
        const wz = wrapCentered(this.rainWorldZ[i], this.focusPos.z, RAIN_SPAN_XZ);
        const wy = this.rainWorldY[i];
        this.rainPositions[idx] = wx;
        this.rainPositions[idx + 1] = wy;
        this.rainPositions[idx + 2] = wz;
        this.rainPositions[idx + 3] = wx - (isRain ? 0.14 : 0.05);
        this.rainPositions[idx + 4] = wy - (isRain ? 0.72 : 0.44);
        this.rainPositions[idx + 5] = wz;
      }
      attr.needsUpdate = true;
    }

    // Daytime pollen motes
    const moteMat = this.motesPoints.material as THREE.PointsMaterial;
    moteMat.opacity = isRain ? 0 : Math.max(0, (isMist ? 0.35 : 0.68) - this.blended.nightGlow * 0.85);
    if (moteMat.opacity > 0.02) {
      const attr = this.motesPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = this.motesBase[i] + Math.sin(elapsed * 0.42 + i) * 0.85 * windMult;
        const by = this.motesBase[i + 1] + Math.cos(elapsed * 0.58 + i * 0.7) * 0.42;
        const bz = this.motesBase[i + 2] + Math.cos(elapsed * 0.34 + i) * 0.72;
        arr[i] = wrapCentered(bx, this.focusPos.x, MOTE_SPAN_XZ);
        arr[i + 1] = by;
        arr[i + 2] = wrapCentered(bz, this.focusPos.z, MOTE_SPAN_XZ);
      }
      attr.needsUpdate = true;
    }

    // Dusk/Night fireflies (extra luminous in Summer!)
    const flyMat = this.fireflies.material as THREE.PointsMaterial;
    const summerBoost = season === 'summer' ? 0.25 : 0;
    flyMat.opacity = Math.min(0.98, Math.max(0, this.blended.nightGlow * 1.12 - 0.1 + summerBoost * this.blended.nightGlow));
    flyMat.size = season === 'summer' ? 0.54 : 0.44;
    flyMat.color.setHex(auroraFireflies ? 0x8ef5ff : season === 'summer' ? 0xfff58a : 0xf7ff8a);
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

    // Fluttering butterflies
    const showButterflies = !isRain && this.blended.nightGlow < 0.65 && season !== 'winter';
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

    // Seasonal drifting particles (Spring cherry blossoms, Summer warm pollen, Autumn leaves, Winter snow!)
    const showPetals = season === 'winter' || (!isRain && this.blended.nightGlow < 0.75);
    const seasonalPalette =
      season === 'spring'
        ? [0xffc4da, 0xffe4ed, 0xfff5d4, 0xffd0e1]
        : season === 'summer'
          ? [0xe6ffa8, 0xfff6b8, 0xd8ffd4, 0xffffff]
          : season === 'autumn'
            ? [0xe87b35, 0xf2b84b, 0xc94a38, 0xffcf70]
            : [0xffffff, 0xe8f4ff, 0xf2f8ff, 0xdceeff];
    const seenMats = new Set<THREE.Material>();
    for (let i = 0; i < this.petals.length; i++) {
      const pt = this.petals[i];
      pt.mesh.visible = showPetals;
      if (!showPetals) continue;
      const pm = pt.mesh.material as THREE.MeshBasicMaterial;
      if (!seenMats.has(pm)) {
        seenMats.add(pm);
        pm.color.setHex(seasonalPalette[i % seasonalPalette.length]);
      }
      pt.ox += pt.speedX * (season === 'winter' ? 0.35 : 1.0) * windMult * dt;
      pt.oz += Math.sin(elapsed * 0.7 + pt.phase) * 0.25 * windMult * dt;
      pt.oy -= pt.speedY * (season === 'winter' ? 1.35 : season === 'autumn' ? 1.15 : 1.0) * dt;
      if (pt.oy < 0.25) pt.oy = 5.2 + (i % 5) * 0.3;
      const wx = wrapCentered(pt.ox, this.focusPos.x, PETAL_SPAN_XZ);
      const wz = wrapCentered(pt.oz, this.focusPos.z, PETAL_SPAN_XZ);
      pt.mesh.position.set(wx, pt.oy, wz);
      const sc = season === 'winter' ? 0.65 : season === 'autumn' ? 1.35 : 1.0;
      pt.mesh.scale.setScalar(sc);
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
