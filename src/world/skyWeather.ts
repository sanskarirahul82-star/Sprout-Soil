import * as THREE from 'three';
import type { SeasonId, TimePhase, WeatherType } from '../systems/types';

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
  sunColor: THREE.Color;
  sunIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  stars: number;
  nightGlow: number;
}

const PALETTES: Record<TimePhase, Palette> = {
  morning: {
    zenith: new THREE.Color('#5ea3e3'),
    horizon: new THREE.Color('#fff0d2'),
    fog: new THREE.Color('#e6eedd'),
    sunColor: new THREE.Color('#fff4d6'),
    sunIntensity: 2.35,
    hemiSky: new THREE.Color('#b8dcff'),
    hemiGround: new THREE.Color('#6f8c4f'),
    hemiIntensity: 1.05,
    stars: 0,
    nightGlow: 0,
  },
  golden: {
    zenith: new THREE.Color('#4d85c9'),
    horizon: new THREE.Color('#ffd39b'),
    fog: new THREE.Color('#f0d8b6'),
    sunColor: new THREE.Color('#ffcb7d'),
    sunIntensity: 2.55,
    hemiSky: new THREE.Color('#ffe0ad'),
    hemiGround: new THREE.Color('#7a6c44'),
    hemiIntensity: 0.95,
    stars: 0.05,
    nightGlow: 0.2,
  },
  sunset: {
    zenith: new THREE.Color('#46427d'),
    horizon: new THREE.Color('#ff9473'),
    fog: new THREE.Color('#cf8e84'),
    sunColor: new THREE.Color('#ff8c66'),
    sunIntensity: 1.65,
    hemiSky: new THREE.Color('#f2a599'),
    hemiGround: new THREE.Color('#52464f'),
    hemiIntensity: 0.72,
    stars: 0.45,
    nightGlow: 0.85,
  },
  night: {
    zenith: new THREE.Color('#131b3d'),
    horizon: new THREE.Color('#2c3a6e'),
    fog: new THREE.Color('#1e2a50'),
    sunColor: new THREE.Color('#b8ccff'),
    sunIntensity: 0.72,
    hemiSky: new THREE.Color('#4b63a8'),
    hemiGround: new THREE.Color('#202b30'),
    hemiIntensity: 0.56,
    stars: 1.0,
    nightGlow: 1.0,
  },
};

function lerpPalette(a: Palette, b: Palette, t: number, out: Palette): void {
  out.zenith.lerpColors(a.zenith, b.zenith, t);
  out.horizon.lerpColors(a.horizon, b.horizon, t);
  out.fog.lerpColors(a.fog, b.fog, t);
  out.sunColor.lerpColors(a.sunColor, b.sunColor, t);
  out.sunIntensity = THREE.MathUtils.lerp(a.sunIntensity, b.sunIntensity, t);
  out.hemiSky.lerpColors(a.hemiSky, b.hemiSky, t);
  out.hemiGround.lerpColors(a.hemiGround, b.hemiGround, t);
  out.hemiIntensity = THREE.MathUtils.lerp(a.hemiIntensity, b.hemiIntensity, t);
  out.stars = THREE.MathUtils.lerp(a.stars, b.stars, t);
  out.nightGlow = THREE.MathUtils.lerp(a.nightGlow, b.nightGlow, t);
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

export class SkyWeatherSystem {
  public readonly group = new THREE.Group();
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public nightGlow = 0;

  private readonly skyMat: THREE.ShaderMaterial;
  private readonly starPoints: THREE.Points;
  private readonly clouds: THREE.Group[] = [];
  private readonly rainLines: THREE.LineSegments;
  private readonly rainPositions: Float32Array;
  private readonly motesPoints: THREE.Points;
  private readonly motesBase: Float32Array;
  private readonly fireflies: THREE.Points;
  private readonly fireflyBase: Float32Array;
  private readonly butterflies: Butterfly[] = [];
  private readonly sunDisc: THREE.Mesh;
  private readonly moonDisc: THREE.Mesh;
  private readonly blended: Palette = {
    zenith: new THREE.Color(),
    horizon: new THREE.Color(),
    fog: new THREE.Color(),
    sunColor: new THREE.Color(),
    sunIntensity: 2.3,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiIntensity: 1.0,
    stars: 0,
    nightGlow: 0,
  };
  private readonly rainFogTint = new THREE.Color('#7d909e');
  private readonly fogRef: THREE.FogExp2;

  constructor(scene: THREE.Scene, shadowMapSize = 1024) {
    this.group.name = 'sky_weather';
    this.fogRef = new THREE.FogExp2('#e6eedd', 0.0145);
    scene.fog = this.fogRef;

    // Sky dome shader
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uZenith: { value: PALETTES.morning.zenith.clone() },
        uHorizon: { value: PALETTES.morning.horizon.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uZenith;
        uniform vec3 uHorizon;
        varying vec3 vWorldPos;
        void main() {
          float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uZenith, pow(h, 0.62));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(85, 24, 16), this.skyMat);
    this.group.add(skyDome);

    // Sun & Moon glowing discs
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xffe8a3 })
    );
    this.group.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(1.9, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xe6eeff })
    );
    this.group.add(this.moonDisc);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight('#b8dcff', '#6f8c4f', 1.05);
    this.group.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff4d6', 2.35);
    this.sunLight.position.set(16, 22, 14);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(shadowMapSize, shadowMapSize);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 65;
    const d = 18;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0006;
    this.group.add(this.sunLight);

    // Starfield
    const starCount = 240;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.44 + 0.08;
      const r = 72;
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
        size: 0.72,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.group.add(this.starPoints);

    // Fluffy drifting 3D clouds
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: 0.92,
    });
    const puffGeo = new THREE.SphereGeometry(1, 10, 8);
    for (let i = 0; i < 8; i++) {
      const cg = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        const s = 1.1 + Math.random() * 0.9;
        puff.position.set((p - puffs / 2) * 1.6, Math.sin(p) * 0.35, (Math.random() - 0.5) * 0.9);
        puff.scale.set(s * 1.35, s * 0.78, s * 1.0);
        cg.add(puff);
      }
      cg.position.set((Math.random() - 0.5) * 60, 17 + Math.random() * 9, -22 + Math.random() * 34);
      cg.userData = { speed: 0.35 + Math.random() * 0.4, baseY: cg.position.y };
      this.clouds.push(cg);
      this.group.add(cg);
    }

    // Falling Rain streaks
    const rainCount = 320;
    this.rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const x = (Math.random() - 0.5) * 28;
      const y = Math.random() * 18;
      const z = (Math.random() - 0.5) * 28;
      const idx = i * 6;
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      this.rainPositions[idx + 3] = x - 0.1;
      this.rainPositions[idx + 4] = y - 0.65;
      this.rainPositions[idx + 5] = z;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({
        color: 0xcbe8ff,
        transparent: true,
        opacity: 0.55,
      })
    );
    this.rainLines.visible = false;
    this.group.add(this.rainLines);

    // Daytime golden pollen motes
    const moteCount = 65;
    this.motesBase = new Float32Array(moteCount * 3);
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const x = (Math.random() - 0.5) * 19;
      const y = 0.8 + Math.random() * 4.5;
      const z = (Math.random() - 0.5) * 19;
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
        color: 0xffe89e,
        size: 0.16,
        transparent: true,
        opacity: 0.7,
        depthWrite: false,
      })
    );
    this.group.add(this.motesPoints);

    // Night glowing fireflies (bloom softly!)
    const flyCount = 46;
    this.fireflyBase = new Float32Array(flyCount * 3);
    const flyPos = new Float32Array(flyCount * 3);
    for (let i = 0; i < flyCount; i++) {
      const x = (Math.random() - 0.5) * 20;
      const y = 0.7 + Math.random() * 3.2;
      const z = (Math.random() - 0.5) * 20;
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
        size: 0.28,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.group.add(this.fireflies);

    // Animated butterflies
    const wingGeo = new THREE.PlaneGeometry(0.16, 0.12);
    const bfColors = [0xffb7d5, 0xffe28a, 0x99d8ff, 0xffd29d, 0xd8b4fe];
    for (let i = 0; i < 6; i++) {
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
      const center = new THREE.Vector3(
        (Math.random() - 0.5) * 10,
        1.15 + Math.random() * 1.1,
        (Math.random() - 0.5) * 9
      );
      this.butterflies.push({
        group: bg,
        leftWing: lw,
        rightWing: rw,
        center,
        radius: 1.4 + Math.random() * 1.4,
        speed: 0.45 + Math.random() * 0.35,
        phase: Math.random() * Math.PI * 2,
      });
      this.group.add(bg);
    }
  }

  public update(
    elapsed: number,
    dt: number,
    timeOfDay: number,
    weather: WeatherType,
    season: SeasonId,
    auroraFireflies: boolean
  ): void {
    // Blend sky/light palettes smoothly across timeOfDay 0..1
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

    // Rain slightly overcasts lighting & fog
    const isRain = weather === 'rain';
    if (isRain) {
      this.blended.zenith.lerp(this.rainFogTint, 0.42);
      this.blended.horizon.lerp(this.rainFogTint, 0.52);
      this.blended.fog.lerp(this.rainFogTint, 0.58);
      this.blended.sunIntensity *= 0.58;
    } else if (season === 'winter') {
      this.blended.horizon.lerp(new THREE.Color('#e8f2ff'), 0.25);
      this.blended.fog.lerp(new THREE.Color('#dce8f5'), 0.25);
    }

    this.skyMat.uniforms.uZenith.value.copy(this.blended.zenith);
    this.skyMat.uniforms.uHorizon.value.copy(this.blended.horizon);
    this.fogRef.color.copy(this.blended.fog);
    this.fogRef.density = isRain ? 0.021 : 0.0138;

    this.sunLight.color.copy(this.blended.sunColor);
    this.sunLight.intensity = this.blended.sunIntensity;
    this.hemiLight.color.copy(this.blended.hemiSky);
    this.hemiLight.groundColor.copy(this.blended.hemiGround);
    this.hemiLight.intensity = this.blended.hemiIntensity;
    this.nightGlow = this.blended.nightGlow;

    // Move sun & moon gracefully across the arc
    const sunAngle = (timeOfDay + 0.05) * Math.PI * 1.15;
    const sunX = Math.cos(sunAngle) * 28;
    const sunY = Math.max(-6, Math.sin(sunAngle) * 24 + 5);
    const sunZ = -18;
    this.sunDisc.position.set(sunX * 2.1, sunY * 2.0, sunZ * 2.5);
    this.sunDisc.visible = this.blended.nightGlow < 0.85 && !isRain;
    this.moonDisc.position.set(-sunX * 1.8, Math.max(12, 34 - Math.abs(sunX) * 0.4), -48);
    this.moonDisc.visible = this.blended.nightGlow > 0.35;

    if (this.blended.nightGlow < 0.78) {
      this.sunLight.position.set(sunX * 0.65 + 4, Math.max(10, sunY), 14);
    } else {
      this.sunLight.position.set(-10, 18, -12);
    }

    // Stars
    (this.starPoints.material as THREE.PointsMaterial).opacity =
      isRain ? 0 : this.blended.stars * (0.8 + Math.sin(elapsed * 1.5) * 0.15);

    // Clouds drift slowly
    for (const c of this.clouds) {
      c.position.x += c.userData.speed * (isRain ? 2.2 : 1) * dt;
      c.position.y = c.userData.baseY + Math.sin(elapsed * 0.3 + c.position.z) * 0.25;
      if (c.position.x > 34) c.position.x = -34;
    }

    // Rain update
    this.rainLines.visible = isRain;
    if (isRain) {
      const attr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < this.rainPositions.length; i += 6) {
        this.rainPositions[i + 1] -= 17 * dt;
        this.rainPositions[i + 4] -= 17 * dt;
        this.rainPositions[i] -= 1.8 * dt;
        this.rainPositions[i + 3] -= 1.8 * dt;
        if (this.rainPositions[i + 1] < 0) {
          const x = (Math.random() - 0.5) * 28;
          const z = (Math.random() - 0.5) * 28;
          const y = 14 + Math.random() * 6;
          this.rainPositions[i] = x;
          this.rainPositions[i + 1] = y;
          this.rainPositions[i + 2] = z;
          this.rainPositions[i + 3] = x - 0.1;
          this.rainPositions[i + 4] = y - 0.65;
          this.rainPositions[i + 5] = z;
        }
      }
      attr.needsUpdate = true;
    }

    // Golden pollen motes (day)
    const moteMat = this.motesPoints.material as THREE.PointsMaterial;
    moteMat.opacity = isRain ? 0 : Math.max(0, 0.72 - this.blended.nightGlow * 0.8);
    if (moteMat.opacity > 0.02) {
      const attr = this.motesPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = this.motesBase[i] + Math.sin(elapsed * 0.45 + i) * 0.65;
        arr[i + 1] = this.motesBase[i + 1] + Math.cos(elapsed * 0.6 + i * 0.7) * 0.35;
        arr[i + 2] = this.motesBase[i + 2] + Math.cos(elapsed * 0.35 + i) * 0.55;
      }
      attr.needsUpdate = true;
    }

    // Fireflies (dusk/night)
    const flyMat = this.fireflies.material as THREE.PointsMaterial;
    flyMat.opacity = Math.min(0.95, Math.max(0, this.blended.nightGlow * 1.1 - 0.12));
    flyMat.color.setHex(auroraFireflies ? 0x8ef5ff : 0xf7ff8a);
    if (flyMat.opacity > 0.02) {
      const attr = this.fireflies.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        arr[i] = this.fireflyBase[i] + Math.sin(elapsed * 0.7 + i * 1.3) * 1.0;
        arr[i + 1] = this.fireflyBase[i + 1] + Math.sin(elapsed * 1.2 + i) * 0.48;
        arr[i + 2] = this.fireflyBase[i + 2] + Math.cos(elapsed * 0.6 + i * 0.9) * 1.0;
      }
      attr.needsUpdate = true;
    }

    // Butterflies (day & dry)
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
}
