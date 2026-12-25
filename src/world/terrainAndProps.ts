import * as THREE from 'three';
import { getCrop } from '../crops/cropData';
import { ROOF_PALETTES } from '../systems/phase2Data';
import type { GameState, RoofColorId, SeasonId, TimePhase, WeatherType } from '../systems/types';
import {
  createFlatToonMaterial,
  createToonMaterial,
  getBlobShadowMaterial,
  getProceduralTexture,
} from './toonMaterials';
import {
  BEEHIVE_POSITIONS,
  BRIDGE_RECT,
  BROOK_HALF_WIDTH,
  BROOK_Z_MAX,
  BROOK_Z_MIN,
  COMPOST_POS,
  EAST_BRIDGE_RECT,
  FARMHOUSE_POS,
  FENCE_SEGMENTS,
  GARDEN_ORIGIN,
  GRID_OFFSET,
  GRID_SPACING,
  HEART_TREE_INTERACT_POS,
  HEART_TREE_POS,
  LANTERN_POSITIONS,
  MAILBOX_POS,
  MARKET_PLAZA_CENTER,
  MARKET_PLAZA_RADIUS,
  MARKET_SIDE_STALL_EAST,
  MARKET_SIDE_STALL_WEST,
  MARKET_STALL_POS,
  PATH_SEGMENTS,
  POND_POS,
  POND_RADIUS,
  SIGNPOSTS,
  VILLAGE_COTTAGES,
  WELL_POS,
  WINDMILL_POS,
  WORKSHOP_BUILDING_POS,
  WORKSHOP_LUMBER_POS,
  WORLD_BOUNDS,
  ZONES,
  type CircleCollider,
  getBrookCenterX,
  getTerrainHeight,
  isInBrook,
  isInsideClearZone,
  setTreeColliders,
  isNearPath,
  type CottageDef,
  type PathSegmentDef,
  type RectBounds,
} from './worldLayout';

export interface WorldPropsRefs {
  marketHitMesh: THREE.Mesh;
  workshopHitMesh: THREE.Mesh;
  heartTreeHitMesh: THREE.Mesh;
  mailboxHitMesh: THREE.Mesh;
  greenhouseGroup: THREE.Group;
  beehiveGroups: THREE.Group[];
  lanternBulbs: THREE.MeshBasicMaterial[];
  lanternHalos: THREE.SpriteMaterial[];
  windowGlowMats: THREE.MeshToonMaterial[];
  goldenVane: THREE.Mesh;
  mailboxFlag: THREE.Group;
}

interface SeasonPalette {
  ground: string;
  bladeA: string;
  bladeB: string;
  broadleaf: string;
  pine: string;
  blossom: string;
  fogMorning: string;
  fogGolden: string;
  fogSunset: string;
  fogNight: string;
}

const SEASON_PALETTES: Record<SeasonId, SeasonPalette> = {
  spring: {
    ground: '#95b878',
    bladeA: '#6b9452',
    bladeB: '#bcd48a',
    broadleaf: '#76a462',
    pine: '#55825e',
    blossom: '#f4c0cc',
    fogMorning: '#ebeae0',
    fogGolden: '#f4dec0',
    fogSunset: '#dfa894',
    fogNight: '#213057',
  },
  summer: {
    ground: '#88ad6c',
    bladeA: '#5f8b4a',
    bladeB: '#b0cd78',
    broadleaf: '#649856',
    pine: '#4a7a52',
    blossom: '#aacb7e',
    fogMorning: '#e6ece2',
    fogGolden: '#f4dab2',
    fogSunset: '#dba38e',
    fogNight: '#202e54',
  },
  autumn: {
    ground: '#c2ab62',
    bladeA: '#998742',
    bladeB: '#e3be5c',
    broadleaf: '#d98842',
    pine: '#527d55',
    blossom: '#eba352',
    fogMorning: '#e8e5d4',
    fogGolden: '#f2cfa2',
    fogSunset: '#d68a74',
    fogNight: '#212a4d',
  },
  winter: {
    ground: '#e0ebf2',
    bladeA: '#b8ccd9',
    bladeB: '#f0f7fc',
    broadleaf: '#84a3a6',
    pine: '#517a78',
    blossom: '#d2e2eb',
    fogMorning: '#e4eff8',
    fogGolden: '#f2e0cd',
    fogSunset: '#cc9eab',
    fogNight: '#23325c',
  },
};

interface BeeOrbit {
  mesh: THREE.Mesh;
  centerX: number;
  centerY: number;
  centerZ: number;
  phase: number;
  radius: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  offset: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  rise: number;
  driftX: number;
  speed: number;
}

interface SwayNode {
  obj: THREE.Object3D;
  phase: number;
  ampZ: number;
  ampX: number;
  speed: number;
}

interface SpiritWisp {
  mesh: THREE.Mesh;
  angle: number;
  radius: number;
  heightBase: number;
  speed: number;
  phase: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRadialHaloTexture(): THREE.CanvasTexture {
  const S = 64;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const half = S * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0.0, 'rgba(255,250,225,0.95)');
  g.addColorStop(0.28, 'rgba(255,212,140,0.48)');
  g.addColorStop(0.65, 'rgba(255,180,95,0.12)');
  g.addColorStop(1.0, 'rgba(255,170,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeSignBoardTexture(title: string): THREE.CanvasTexture {
  const W = 256;
  const H = 96;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d9b480';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(110,72,38,0.22)';
  ctx.lineWidth = 2;
  for (let y = 14; y < H; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(W * 0.5, y + 4, W, y - 2);
    ctx.stroke();
  }
  ctx.strokeStyle = '#6f4827';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);

  const label = title
    .replace("Rowan's ", '')
    .replace("Barnaby's ", '')
    .replace('Ancient ', '');
  ctx.fillStyle = '#3b2413';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = label.split(' ');
  if (words.length <= 2 || label.length <= 16) {
    ctx.fillText(label, W * 0.5, H * 0.5, W - 26);
  } else {
    const mid = Math.ceil(words.length / 2);
    ctx.font = 'bold 21px Georgia, serif';
    ctx.fillText(words.slice(0, mid).join(' '), W * 0.5, H * 0.36, W - 24);
    ctx.fillText(words.slice(mid).join(' '), W * 0.5, H * 0.68, W - 24);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeChalkboardTexture(): THREE.CanvasTexture {
  const W = 192;
  const H = 128;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#2d3b34';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#7e5232';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, W - 10, H - 10);

  ctx.fillStyle = '#fff5d6';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText("Sora's Seeds", W * 0.5, 38);
  ctx.fillStyle = '#ffd18a';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Fresh Harvests', W * 0.5, 66);
  ctx.fillStyle = '#a8e0a4';
  ctx.fillText('& Daily Contracts', W * 0.5, 92);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildPathRibbonGeometry(seg: PathSegmentDef): THREE.BufferGeometry {
  const pts3 = seg.points.map((p) => new THREE.Vector3(p.x, 0, p.z));
  const curve = new THREE.CatmullRomCurve3(pts3, false, 'catmullrom', 0.45);
  const samples = Math.max(20, seg.points.length * 10);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const y = seg.surface === 'cobble' ? 0.032 : 0.026;
  const halfBase = seg.width * 0.5;
  let arcLen = 0;
  let prev = curve.getPoint(0);

  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    const p = curve.getPoint(t);
    const tan = curve.getTangent(t);
    tan.y = 0;
    if (tan.lengthSq() < 1e-6) tan.set(0, 0, 1);
    tan.normalize();

    if (i > 0) arcLen += p.distanceTo(prev);
    prev = p;

    const rightX = -tan.z;
    const rightZ = tan.x;
    const wobble = 1.0 + Math.sin(arcLen * 0.65 + seg.id.length) * 0.06;
    const hw = halfBase * wobble;

    positions.push(p.x - rightX * hw, y, p.z - rightZ * hw);
    positions.push(p.x + rightX * hw, y, p.z + rightZ * hw);
    normals.push(0, 1, 0, 0, 1, 0);
    const vCoord = arcLen / Math.max(2.2, seg.width);
    uvs.push(0, vCoord, 1, vCoord);

    if (i < samples) {
      const base = i * 2;
      // Counter-clockwise winding viewed from +Y so roads face upward instead of being back-face culled
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildBrookRibbonGeometry(widthScale: number, y: number): THREE.BufferGeometry {
  const segs = 44;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const z = THREE.MathUtils.lerp(BROOK_Z_MIN, BROOK_Z_MAX, t);
    const cx = getBrookCenterX(z);
    // Taper gently at both ends where brook fades into hills/meadows
    const taper = Math.sin(Math.min(1, t * 5) * Math.PI * 0.5) * Math.sin(Math.min(1, (1 - t) * 5) * Math.PI * 0.5);
    const hw = (BROOK_HALF_WIDTH * widthScale) * (0.65 + 0.35 * taper);

    positions.push(cx - hw, y, z);
    positions.push(cx + hw, y, z);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, t * 8, 1, t * 8);

    if (i < segs) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1);
      indices.push(base + 1, base + 2, base + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export class TerrainAndProps {
  public readonly group = new THREE.Group();
  public readonly marketHitMesh: THREE.Mesh;
  public readonly workshopHitMesh: THREE.Mesh;
  public readonly heartTreeHitMesh: THREE.Mesh;
  public readonly mailboxHitMesh: THREE.Mesh;
  public readonly refs: WorldPropsRefs;
  public readonly chimneyPos = new THREE.Vector3(FARMHOUSE_POS.x + 2.22, 5.52, FARMHOUSE_POS.z + 0.45);

  private readonly groundMat: THREE.MeshToonMaterial;
  private readonly grassMat: THREE.ShaderMaterial;
  private readonly broadleafMat: THREE.MeshToonMaterial;
  private readonly pineMat: THREE.MeshToonMaterial;
  private readonly blossomMat: THREE.MeshToonMaterial;
  private readonly spiritLeafMat: THREE.MeshToonMaterial;
  private readonly heartRuneMat: THREE.MeshToonMaterial;
  private readonly heartGlowMat: THREE.MeshToonMaterial;
  private readonly heartHaloMat: THREE.SpriteMaterial;
  private readonly heartLeafPuffs: Array<{ mesh: THREE.Mesh; baseScale: THREE.Vector3; minStage: number }> = [];
  private readonly heartBlossomClusters: Array<{ mesh: THREE.Mesh; baseScale: number; minStage: number }> = [];
  private readonly heartGlowingRoots: THREE.Mesh[] = [];
  private readonly windSwayNodes: SwayNode[] = [];
  private readonly banners: SwayNode[] = [];
  private readonly windmillSails: THREE.Group;
  private readonly houseWeathervane: THREE.Mesh;
  private readonly pondWater: THREE.Mesh;
  private readonly brookWater: THREE.Mesh;
  private readonly pondRipples: THREE.Mesh[] = [];
  private readonly bees: BeeOrbit[] = [];
  private readonly smokePuffs: SmokePuff[] = [];
  private readonly spiritWisps: SpiritWisp[] = [];
  private readonly haloTex: THREE.CanvasTexture;
  private readonly signTextures: THREE.CanvasTexture[] = [];
  private readonly chalkboardTex: THREE.CanvasTexture;
  private readonly fogColorScratch = new THREE.Color('#dfeee4');
  private readonly rainFogTint = new THREE.Color('#8094a3');
  private readonly mistFogTint = new THREE.Color('#dbe6e8');
  private readonly warmLampColor = new THREE.Color('#ffd382');
  private readonly blossomLampColor = new THREE.Color('#ffb5d4');
  private readonly warmHaloColor = new THREE.Color('#ffbd66');
  private readonly blossomHaloColor = new THREE.Color('#ff9fc8');
  private readonly lanternBulbBaseColor = new THREE.Color('#d8cfbe');

  private lastSeason: SeasonId | null = null;
  private lastRoofColor: RoofColorId | null = null;
  private lastCropOfTheDay = '';
  private farmhouseRoofMat: THREE.MeshToonMaterial | null = null;
  private isBlossomLanterns = false;
  private isAuroraFireflies = false;
  private hasUnreadMail = false;
  private heartMagicFactor = 0.25;

  constructor() {
    this.group.name = 'terrain_and_props';

    this.haloTex = makeRadialHaloTexture();
    this.chalkboardTex = makeChalkboardTexture();

    // Shared procedural MeshToonMaterials
    this.groundMat = createToonMaterial({
      color: SEASON_PALETTES.spring.ground,
      map: getProceduralTexture('grass', 34, 30),
    });
    this.broadleafMat = createToonMaterial({
      color: SEASON_PALETTES.spring.broadleaf,
      map: getProceduralTexture('foliage', 2, 2),
      rimStrength: 0.22,
      rimColor: '#fff2be',
    });
    this.pineMat = createToonMaterial({
      color: SEASON_PALETTES.spring.pine,
      map: getProceduralTexture('foliage', 1.5, 1.5),
      rimStrength: 0.16,
      rimColor: '#daf5ba',
    });
    this.blossomMat = createToonMaterial({
      color: SEASON_PALETTES.spring.blossom,
      map: getProceduralTexture('foliage', 1.5, 1.5),
      rimStrength: 0.26,
      rimColor: '#fff4ec',
    });
    this.spiritLeafMat = createToonMaterial({
      color: '#7ed9a4',
      map: getProceduralTexture('foliage', 2, 2),
      emissive: '#58d4a0',
      emissiveIntensity: 0.22,
      rimStrength: 0.34,
      rimColor: '#fff3ba',
    });
    this.heartRuneMat = createFlatToonMaterial('#74f0dc', {
      emissive: '#4ee6d4',
      emissiveIntensity: 0.32,
    });
    this.heartGlowMat = createFlatToonMaterial('#b3ffe8', {
      emissive: '#6ef2d6',
      emissiveIntensity: 0.45,
    });
    this.heartHaloMat = new THREE.SpriteMaterial({
      map: this.haloTex,
      color: '#7ef2dc',
      transparent: true,
      opacity: 0.38,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // 1. Expanded Sunlit Pastoral Valley Ground Mesh
    this.buildTerrain();

    // 2. Scenic Paths, Plazas, Curb Stones & Meadow Brook + Arched Bridge
    this.buildPathsAndPlazas();
    this.brookWater = this.buildMeadowBrookAndBridge();

    // 3. Zone 1 — Rowan's Homestead
    const windowGlowMats: THREE.MeshToonMaterial[] = [];
    const { houseGroup, smokePuffs, weathervane } = this.buildFarmhouse(windowGlowMats);
    this.group.add(houseGroup);
    this.smokePuffs.push(...smokePuffs);
    this.houseWeathervane = weathervane;

    const { group: wm, sails, goldenVane } = this.buildWindmill();
    wm.position.set(WINDMILL_POS.x, 0, WINDMILL_POS.z);
    this.group.add(wm);
    this.windmillSails = sails;

    this.buildWishingWell(new THREE.Vector3(WELL_POS.x, 0, WELL_POS.z));
    this.buildCompostBin(new THREE.Vector3(COMPOST_POS.x, 0, COMPOST_POS.z));
    this.buildInstancedPastoralFences();

    const { mailboxGroup, hitMesh: mailboxHitMesh, flag: mailboxFlag } = this.buildMailbox();
    this.group.add(mailboxGroup);
    this.mailboxHitMesh = mailboxHitMesh;

    const greenhouseGroup = this.buildGreenhouse();
    greenhouseGroup.visible = false;
    this.group.add(greenhouseGroup);

    const beehiveGroups = BEEHIVE_POSITIONS.map((pos, idx) => {
      const bh = this.buildBeehive(new THREE.Vector3(pos.x, 0, pos.z), idx);
      bh.visible = false;
      this.group.add(bh);
      return bh;
    });

    // 4. Zone 2 — Oakhaven Market Square + Scenic Village Cottages
    this.marketHitMesh = this.buildMarketSquare();
    this.buildVillageCottages(windowGlowMats);

    // 5. Zone 3 — Barnaby's Timber Workshop
    const { hitMesh: workshopHitMesh, smokePuffs: wsSmoke } = this.buildWorkshop(windowGlowMats);
    this.workshopHitMesh = workshopHitMesh;
    this.smokePuffs.push(...wsSmoke);

    // 6. Zone 4 — Ancient Heart-Tree & Pond + Wooden Footbridge
    this.heartTreeHitMesh = this.buildHeartTree();
    this.pondWater = this.buildPondAndBridge();

    // Soft dark blob shadows under major structures & Heart-Tree (fast shadowless grounding)
    this.addStructureBlobShadows();

    // 7. Batched Wooden Directional Signposts (InstancedMesh posts/caps/tufts)
    this.buildSignpostsBatched();

    // 8. Warm Dusk Lanterns (emissive bulbs + additive halo sprites — ZERO PointLights for 60 FPS WebView!)
    const lanternBulbs: THREE.MeshBasicMaterial[] = [];
    const lanternHalos: THREE.SpriteMaterial[] = [];
    for (const l of LANTERN_POSITIONS) {
      const built = this.buildLantern(new THREE.Vector3(l.x, getTerrainHeight(l.x, l.z), l.z));
      lanternBulbs.push(built.bulbMat);
      lanternHalos.push(built.haloMat);
    }

    // 9. Open Pastoral Groves (ALL InstancedMesh!), Hill Boulders, Roadside Flowers & Swaying Grass
    this.buildInstancedPastoralGroves();
    this.buildRoadsideAndMeadowFlowers();
    this.grassMat = this.buildInstancedGrass();

    this.refs = {
      marketHitMesh: this.marketHitMesh,
      workshopHitMesh: this.workshopHitMesh,
      heartTreeHitMesh: this.heartTreeHitMesh,
      mailboxHitMesh: this.mailboxHitMesh,
      greenhouseGroup,
      beehiveGroups,
      lanternBulbs,
      lanternHalos,
      windowGlowMats,
      goldenVane,
      mailboxFlag,
    };
  }

  private buildTerrain(): void {
    const width = 360;
    const depth = 310;
    const segX = 80;
    const segZ = 72;
    const centerZ = -40;

    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cCore = new THREE.Color('#ffffff');
    const cSunMeadow = new THREE.Color('#f7f4d6');
    const cSlope = new THREE.Color('#e3edd0');
    const cRidge = new THREE.Color('#b9d4a6');
    const cBank = new THREE.Color('#b0c798');
    const cTmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i) + centerZ;
      const wy = getTerrainHeight(wx, wz);
      pos.setY(i, wy);

      // Gentle painterly sunlit meadow patch variation across the open valley floor
      const meadowPatch =
        Math.sin(wx * 0.065 + wz * 0.05) * 0.5 + 0.5;
      cTmp.copy(cCore).lerp(cSunMeadow, meadowPatch * 0.24);

      const slopeT = Math.min(1, wy / 12.5);
      cTmp.lerp(cSlope, slopeT * 0.62).lerp(cRidge, Math.pow(slopeT, 1.7) * 0.52);

      const pondDist = Math.hypot(wx - POND_POS.x, wz - POND_POS.z);
      if (pondDist < POND_RADIUS + 3.6) {
        const pt = 1 - Math.max(0, (pondDist - POND_RADIUS) / 3.6);
        cTmp.lerp(cBank, Math.min(1, pt * 0.52));
      }
      if (wz >= BROOK_Z_MIN && wz <= BROOK_Z_MAX) {
        const bd = Math.abs(wx - getBrookCenterX(wz));
        if (bd < BROOK_HALF_WIDTH + 2.8) {
          const bt = 1 - Math.max(0, (bd - BROOK_HALF_WIDTH) / 2.8);
          cTmp.lerp(cBank, Math.min(1, bt * 0.45));
        }
      }

      colors[i * 3] = cTmp.r;
      colors[i * 3 + 1] = cTmp.g;
      colors[i * 3 + 2] = cTmp.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    this.groundMat.vertexColors = true;
    const ground = new THREE.Mesh(geo, this.groundMat);
    ground.position.set(0, 0, centerZ);
    ground.receiveShadow = false;
    this.group.add(ground);

    // Subtle earthen skirt below extreme outer edge
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(205, 175, 10, 28, 1, true),
      createToonMaterial({
        color: '#6f5942',
        map: getProceduralTexture('dirt', 24, 1),
        side: THREE.DoubleSide,
      })
    );
    skirt.position.set(0, -5.2, centerZ);
    this.group.add(skirt);
  }

  private buildPathsAndPlazas(): void {
    const cobbleTex = getProceduralTexture('cobble', 1, 1);
    const dirtTex = getProceduralTexture('dirt', 1, 1);

    const cobblePathMat = createToonMaterial({ color: '#f5ecda', map: cobbleTex });
    cobblePathMat.polygonOffset = true;
    cobblePathMat.polygonOffsetFactor = -2;
    cobblePathMat.polygonOffsetUnits = -4;

    const dirtPathMat = createToonMaterial({ color: '#eedab8', map: dirtTex });
    dirtPathMat.polygonOffset = true;
    dirtPathMat.polygonOffsetFactor = -2;
    dirtPathMat.polygonOffsetUnits = -3;

    for (const seg of PATH_SEGMENTS) {
      const geo = buildPathRibbonGeometry(seg);
      const mesh = new THREE.Mesh(geo, seg.surface === 'cobble' ? cobblePathMat : dirtPathMat);
      mesh.receiveShadow = false;
      this.group.add(mesh);
    }

    // Scattered curb stones edging cobblestone lanes (single InstancedMesh, no shadows)
    const rand = mulberry32(4411);
    const edgeStones: Array<{ x: number; z: number; sx: number; sz: number; ry: number }> = [];
    for (const seg of PATH_SEGMENTS) {
      if (seg.surface !== 'cobble') continue;
      const curve = new THREE.CatmullRomCurve3(
        seg.points.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        false,
        'catmullrom',
        0.45
      );
      const count = Math.floor(curve.getLength() * 0.72);
      for (let i = 0; i <= count; i++) {
        const t = i / Math.max(1, count);
        const p = curve.getPoint(t);
        const tan = curve.getTangent(t);
        const rx = -tan.z;
        const rz = tan.x;
        for (const side of [-1, 1]) {
          if (rand() < 0.36) continue;
          const dist = seg.width * 0.5 + 0.1 + (rand() - 0.5) * 0.14;
          const ex = p.x + rx * side * dist;
          const ez = p.z + rz * side * dist;
          if (Math.hypot(ex - MARKET_PLAZA_CENTER.x, ez - MARKET_PLAZA_CENTER.z) < MARKET_PLAZA_RADIUS - 0.3) {
            continue;
          }
          if (isInBrook(ex, ez, 0.8)) continue;
          edgeStones.push({
            x: ex,
            z: ez,
            sx: 0.22 + rand() * 0.16,
            sz: 0.18 + rand() * 0.15,
            ry: rand() * Math.PI,
          });
        }
      }
    }
    if (edgeStones.length > 0) {
      const curbMat = createToonMaterial({
        color: '#c9bfab',
        map: getProceduralTexture('mossStone', 1, 1),
      });
      const curbGeo = new THREE.CylinderGeometry(0.65, 0.78, 0.12, 6);
      const curbInst = new THREE.InstancedMesh(curbGeo, curbMat, edgeStones.length);
      curbInst.receiveShadow = false;
      const dummy = new THREE.Object3D();
      for (let i = 0; i < edgeStones.length; i++) {
        const st = edgeStones[i];
        dummy.position.set(st.x, 0.03, st.z);
        dummy.rotation.set(0, st.ry, 0);
        dummy.scale.set(st.sx, 0.75, st.sz);
        dummy.updateMatrix();
        curbInst.setMatrixAt(i, dummy.matrix);
      }
      curbInst.instanceMatrix.needsUpdate = true;
      this.group.add(curbInst);
    }

    // Warm stone patio apron around Rowan's 4x4 raised garden beds
    const apronMat = createToonMaterial({
      color: '#e6dcc6',
      map: getProceduralTexture('cobble', 3.5, 3.5),
    });
    apronMat.polygonOffset = true;
    apronMat.polygonOffsetFactor = -1;
    apronMat.polygonOffsetUnits = -1;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.05, 9.2), apronMat);
    apron.position.set(GARDEN_ORIGIN.x, 0.006, GARDEN_ORIGIN.z);
    apron.receiveShadow = false;
    this.group.add(apron);

    const porchWalk = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.05, 2.4), apronMat);
    porchWalk.position.set(0, 0.01, -5.7);
    porchWalk.receiveShadow = false;
    this.group.add(porchWalk);

    // Oakhaven Market Square cobblestone plaza + stone rim ring
    const plazaMat = createToonMaterial({
      color: '#f0e6d2',
      map: getProceduralTexture('cobble', 5.5, 5.5),
    });
    plazaMat.polygonOffset = true;
    plazaMat.polygonOffsetFactor = -1;
    plazaMat.polygonOffsetUnits = -2;
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(MARKET_PLAZA_RADIUS, MARKET_PLAZA_RADIUS + 0.35, 0.06, 28),
      plazaMat
    );
    plaza.position.set(MARKET_PLAZA_CENTER.x, 0.012, MARKET_PLAZA_CENTER.z);
    plaza.receiveShadow = false;
    this.group.add(plaza);

    const plazaRimMat = createToonMaterial({
      color: '#b7b3a4',
      map: getProceduralTexture('mossStone', 6, 1),
    });
    const plazaRim = new THREE.Mesh(
      new THREE.TorusGeometry(MARKET_PLAZA_RADIUS + 0.1, 0.18, 6, 30),
      plazaRimMat
    );
    plazaRim.rotation.x = Math.PI / 2;
    plazaRim.position.set(MARKET_PLAZA_CENTER.x, 0.03, MARKET_PLAZA_CENTER.z);
    plazaRim.receiveShadow = false;
    this.group.add(plazaRim);

    // Packed dirt clearing yard for Barnaby's Timber Workshop
    const wsYardMat = createToonMaterial({
      color: '#dbc29a',
      map: getProceduralTexture('dirt', 5, 5),
    });
    wsYardMat.polygonOffset = true;
    wsYardMat.polygonOffsetFactor = -1;
    wsYardMat.polygonOffsetUnits = -1;
    const wsYard = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.6, 0.04, 24), wsYardMat);
    wsYard.position.set(ZONES.workshop.center.x, 0.008, ZONES.workshop.center.z - 0.6);
    wsYard.receiveShadow = false;
    this.group.add(wsYard);

    // Mossy stone sanctuary apron around the Ancient Heart-Tree
    const shrineFloorMat = createToonMaterial({
      color: '#d2d3c7',
      map: getProceduralTexture('mossStone', 4.5, 4.5),
    });
    shrineFloorMat.polygonOffset = true;
    shrineFloorMat.polygonOffsetFactor = -1;
    shrineFloorMat.polygonOffsetUnits = -2;
    const shrineFloor = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 5.2, 0.06, 22),
      shrineFloorMat
    );
    shrineFloor.position.set(HEART_TREE_INTERACT_POS.x, 0.012, HEART_TREE_INTERACT_POS.z - 1.5);
    shrineFloor.receiveShadow = false;
    this.group.add(shrineFloor);
  }

  private buildMeadowBrookAndBridge(): THREE.Mesh {
    const bg = new THREE.Group();
    bg.name = 'meadow_brook';

    // Deeper bed channel
    const bedMat = createFlatToonMaterial('#2d7c8a');
    bedMat.polygonOffset = true;
    bedMat.polygonOffsetFactor = -1;
    bedMat.polygonOffsetUnits = -1;
    const bed = new THREE.Mesh(buildBrookRibbonGeometry(1.02, 0.018), bedMat);
    bg.add(bed);

    // Sparkling translucent brook surface
    const waterMat = createFlatToonMaterial('#63c8d6', {
      transparent: true,
      opacity: 0.84,
      rimStrength: 0.24,
      rimColor: '#ecffff',
    });
    const water = new THREE.Mesh(buildBrookRibbonGeometry(0.92, 0.042), waterMat);
    water.receiveShadow = false;
    bg.add(water);

    // Smooth river bank pebbles via InstancedMesh (no shadows)
    const rand = mulberry32(8211);
    const stones: Array<{ x: number; z: number; sx: number; sy: number; sz: number; ry: number }> = [];
    for (let z = BROOK_Z_MIN + 2; z <= BROOK_Z_MAX - 2; z += 1.6) {
      if (z >= EAST_BRIDGE_RECT.minZ - 0.5 && z <= EAST_BRIDGE_RECT.maxZ + 0.5) continue;
      const cx = getBrookCenterX(z);
      for (const side of [-1, 1]) {
        if (rand() < 0.35) continue;
        const off = BROOK_HALF_WIDTH + 0.1 + (rand() - 0.5) * 0.3;
        stones.push({
          x: cx + side * off,
          z: z + (rand() - 0.5) * 0.6,
          sx: 0.35 + rand() * 0.45,
          sy: 0.18 + rand() * 0.16,
          sz: 0.3 + rand() * 0.35,
          ry: rand() * Math.PI,
        });
      }
    }
    if (stones.length > 0) {
      const rockGeo = new THREE.DodecahedronGeometry(0.7, 0);
      const rockMat = createToonMaterial({
        color: '#a8a99e',
        map: getProceduralTexture('mossStone', 1, 1),
      });
      const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, stones.length);
      rockInst.receiveShadow = false;
      const dummy = new THREE.Object3D();
      for (let i = 0; i < stones.length; i++) {
        const s = stones[i];
        dummy.position.set(s.x, 0.08, s.z);
        dummy.rotation.set(0, s.ry, 0);
        dummy.scale.set(s.sx, s.sy, s.sz);
        dummy.updateMatrix();
        rockInst.setMatrixAt(i, dummy.matrix);
      }
      rockInst.instanceMatrix.needsUpdate = true;
      bg.add(rockInst);
    }

    // Subtle animated water ripples shimmering along the brook near the bridge
    const brookRippleZs = [-6.5, -1.2, 8.2, 13.5];
    brookRippleZs.forEach((rz, i) => {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xe6fbff,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.28, 0.36, 18), rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(getBrookCenterX(rz) + (i % 2 === 0 ? -0.35 : 0.4), 0.064, rz);
      rMesh.userData = { phase: i * 0.25 + 0.1 };
      bg.add(rMesh);
      this.pondRipples.push(rMesh);
    });

    this.group.add(bg);

    // Charming arched wooden footbridge spanning the brook on the East Market Road!
    this.buildArchedFootbridge(EAST_BRIDGE_RECT, 'east', 'brook_footbridge');

    return water;
  }

  private buildArchedFootbridge(rect: RectBounds, axis: 'north' | 'east', name: string): void {
    const bg = new THREE.Group();
    bg.name = name;
    const cx = (rect.minX + rect.maxX) * 0.5;
    const cz = (rect.minZ + rect.maxZ) * 0.5;
    bg.position.set(cx, 0, cz);
    if (axis === 'east') {
      bg.rotation.y = Math.PI / 2;
    }

    const bWidth = axis === 'east' ? rect.maxZ - rect.minZ : rect.maxX - rect.minX;
    const bLen = axis === 'east' ? rect.maxX - rect.minX : rect.maxZ - rect.minZ;

    const plankMat = createToonMaterial({
      color: '#b88656',
      map: getProceduralTexture('timber', 2, 1),
    });
    const railMat = createToonMaterial({
      color: '#7f5230',
      map: getProceduralTexture('timber', 1, 2),
    });
    const abutMat = createToonMaterial({
      color: '#ada99c',
      map: getProceduralTexture('mossStone', 2, 1),
    });

    const plankCount = Math.max(11, Math.round(bLen * 2.5));
    const maxArch = axis === 'east' ? 0.38 : 0.34;
    const plankGeo = new THREE.BoxGeometry(bWidth, 0.12, bLen / plankCount - 0.04);

    for (let i = 0; i < plankCount; i++) {
      const t = i / (plankCount - 1);
      const z = (t - 0.5) * bLen;
      const archY = Math.sin(t * Math.PI) * maxArch + 0.12;
      const slope = Math.cos(t * Math.PI) * ((maxArch * Math.PI) / bLen);
      const plank = new THREE.Mesh(plankGeo, plankMat);
      plank.position.set(0, archY, z);
      plank.rotation.x = -Math.atan(slope);
      plank.castShadow = false;
      plank.receiveShadow = false;
      bg.add(plank);
    }

    const postStations = 4;
    const postGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.96, 8);
    const capGeo = new THREE.SphereGeometry(0.11, 8, 6);
    for (const sx of [-bWidth * 0.5 + 0.14, bWidth * 0.5 - 0.14]) {
      for (let i = 0; i < postStations; i++) {
        const t = i / (postStations - 1);
        const z = (t - 0.5) * (bLen - 0.3);
        const baseY = Math.sin(t * Math.PI) * maxArch + 0.1;
        const post = new THREE.Mesh(postGeo, railMat);
        post.position.set(sx, baseY + 0.44, z);
        post.castShadow = false;
        bg.add(post);

        const cap = new THREE.Mesh(capGeo, plankMat);
        cap.position.set(sx, baseY + 0.94, z);
        bg.add(cap);
      }

      for (let i = 0; i < postStations - 1; i++) {
        const t0 = i / (postStations - 1);
        const t1 = (i + 1) / (postStations - 1);
        const tm = (t0 + t1) * 0.5;
        const z0 = (t0 - 0.5) * (bLen - 0.3);
        const z1 = (t1 - 0.5) * (bLen - 0.3);
        const y0 = Math.sin(t0 * Math.PI) * maxArch + 0.92;
        const y1 = Math.sin(t1 * Math.PI) * maxArch + 0.92;
        const segLen = Math.hypot(z1 - z0, y1 - y0);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, segLen + 0.08), railMat);
        rail.position.set(sx, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
        rail.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
        rail.castShadow = false;
        bg.add(rail);

        const midRail = rail.clone();
        midRail.position.y = Math.sin(tm * Math.PI) * maxArch + 0.54;
        midRail.castShadow = false;
        bg.add(midRail);
      }
    }

    const abutGeo = new THREE.BoxGeometry(bWidth + 0.32, 0.24, 0.44);
    for (const sz of [-bLen * 0.5 - 0.14, bLen * 0.5 + 0.14]) {
      const ab = new THREE.Mesh(abutGeo, abutMat);
      ab.position.set(0, 0.04, sz);
      ab.receiveShadow = false;
      bg.add(ab);
    }

    this.group.add(bg);
  }

  private buildFarmhouse(windowGlowMats: THREE.MeshToonMaterial[]): {
    houseGroup: THREE.Group;
    smokePuffs: SmokePuff[];
    weathervane: THREE.Mesh;
  } {
    const house = new THREE.Group();
    house.name = 'rowan_farmhouse';
    house.position.set(FARMHOUSE_POS.x, 0, FARMHOUSE_POS.z);

    const stoneMat = createToonMaterial({
      color: '#bdb5a4',
      map: getProceduralTexture('mossStone', 3, 1),
    });
    const plasterMat = createToonMaterial({
      color: '#fbf3e1',
      map: getProceduralTexture('plaster', 2, 1),
      rimStrength: 0.16,
      rimColor: '#ffe7bd',
    });
    const timberMat = createToonMaterial({
      color: '#8a5936',
      map: getProceduralTexture('timber', 1, 2),
    });
    const shutterMat = createFlatToonMaterial('#5f8769', { rimStrength: 0.14 });
    const roofMat = createToonMaterial({
      color: '#d87052',
      map: getProceduralTexture('roofTile', 4, 2.5),
      rimStrength: 0.22,
      rimColor: '#ffd4a3',
    });
    this.farmhouseRoofMat = roofMat;

    // Foundation plinth
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.52, 4.45), stoneMat);
    base.position.y = 0.26;
    base.castShadow = false;
    base.receiveShadow = false;
    house.add(base);

    // Cream lime-plaster cottage walls
    const walls = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.85, 3.9), plasterMat);
    walls.position.y = 1.92;
    walls.castShadow = false;
    walls.receiveShadow = false;
    house.add(walls);

    // Half-timbered corner & mid beams
    for (const sx of [-3.18, 3.18]) {
      for (const sz of [-1.92, 1.92]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.95, 0.24), timberMat);
        beam.position.set(sx, 1.92, sz);
        beam.castShadow = false;
        house.add(beam);
      }
    }
    const crossBeamFront = new THREE.Mesh(new THREE.BoxGeometry(6.58, 0.18, 0.18), timberMat);
    crossBeamFront.position.set(0, 3.24, 1.96);
    const crossBeamMid = new THREE.Mesh(new THREE.BoxGeometry(6.58, 0.14, 0.12), timberMat);
    crossBeamMid.position.set(0, 0.6, 1.96);
    house.add(crossBeamFront, crossBeamMid);

    // Extruded curved-eave cottage gable roof for a warmer Ghibli silhouette
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-2.78, 0);
    roofShape.quadraticCurveTo(-1.5, 0.85, 0, 2.38);
    roofShape.quadraticCurveTo(1.5, 0.85, 2.78, 0);
    roofShape.lineTo(2.42, -0.18);
    roofShape.quadraticCurveTo(1.25, 0.72, 0, 2.04);
    roofShape.quadraticCurveTo(-1.25, 0.72, -2.42, -0.18);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 7.45,
      bevelEnabled: false,
      curveSegments: 6,
    });
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-3.725, 3.18, 0);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.castShadow = false;
    roof.receiveShadow = false;
    house.add(roof);

    // Gable wall triangles filling the ends cleanly
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-1.95, 0);
    gableShape.lineTo(0, 2.06);
    gableShape.lineTo(1.95, 0);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 6.32, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-3.16, 3.24, 0);
    const gableWalls = new THREE.Mesh(gableGeo, plasterMat);
    gableWalls.castShadow = false;
    gableWalls.receiveShadow = false;
    house.add(gableWalls);

    // Roof ridge crest & end finials
    const ridgeBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 7.65, 8), timberMat);
    ridgeBeam.rotation.z = Math.PI / 2;
    ridgeBeam.position.set(0, 5.56, 0);
    house.add(ridgeBeam);

    // Golden weathervane prestige crest
    const weathervane = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      createFlatToonMaterial('#ffd966', { emissive: '#ffbb38', emissiveIntensity: 0.42 })
    );
    weathervane.position.set(-1.3, 6.08, 0);
    weathervane.visible = false;
    house.add(weathervane);

    // Stone chimney with rounded lip
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.84, 2.4, 0.84),
      createToonMaterial({ color: '#b87662', map: getProceduralTexture('mossStone', 1, 2) })
    );
    chimney.position.set(2.22, 4.45, 0.45);
    chimney.castShadow = false;
    house.add(chimney);
    const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.18, 1.04), stoneMat);
    chimneyCap.position.set(2.22, 5.7, 0.45);
    house.add(chimneyCap);

    // Cozy porch deck + steps + rounded posts
    const porchDeck = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.2, 1.15),
      createToonMaterial({ color: '#b58454', map: getProceduralTexture('timber', 2, 1) })
    );
    porchDeck.position.set(0, 0.18, 2.38);
    porchDeck.receiveShadow = false;
    porchDeck.castShadow = false;
    house.add(porchDeck);

    const step = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.12, 0.46),
      createToonMaterial({ color: '#a87849', map: getProceduralTexture('timber', 1.5, 0.5) })
    );
    step.position.set(0, 0.06, 3.06);
    step.receiveShadow = false;
    house.add(step);

    // Arched stone doorway & warm plank door
    const archTrim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.11, 7, 14, Math.PI), stoneMat);
    archTrim.position.set(0, 2.22, 1.98);
    house.add(archTrim);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.72, 0.16), timberMat);
    door.position.set(0, 1.38, 1.96);
    const doorTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.51, 0.51, 0.16, 12, 1, false, 0, Math.PI),
      timberMat
    );
    doorTop.rotation.z = Math.PI / 2;
    doorTop.rotation.y = Math.PI / 2;
    doorTop.position.set(0, 2.22, 1.96);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 6), createFlatToonMaterial('#f5ca56'));
    knob.position.set(0.32, 1.32, 2.07);
    house.add(door, doorTop, knob);

    // Porch awning & turned wooden posts
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.16, 1.3), roofMat);
    awning.position.set(0, 2.58, 2.38);
    awning.rotation.x = 0.25;
    awning.castShadow = false;
    house.add(awning);
    for (const px of [-1.1, 1.1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 2.3, 8), timberMat);
      post.position.set(px, 1.38, 2.76);
      post.castShadow = false;
      house.add(post);
    }

    // Glowing windows with sage shutters & flower boxes
    const winMat = createFlatToonMaterial('#ffe9b5', {
      emissive: '#ffbc54',
      emissiveIntensity: 0.16,
    });
    windowGlowMats.push(winMat);
    const bloomCols = ['#f58ba6', '#ffe073', '#b894f2'];
    for (const wx of [-1.92, 1.92]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.1, 0.14), timberMat);
      frame.position.set(wx, 1.94, 1.95);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.84, 0.16), winMat);
      pane.position.set(wx, 1.94, 1.96);
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.86, 0.18), timberMat);
      mullV.position.set(wx, 1.94, 1.97);
      const mullH = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.18), timberMat);
      mullH.position.set(wx, 1.94, 1.97);
      house.add(frame, pane, mullV, mullH);

      for (const side of [-1, 1]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.98, 0.08), shutterMat);
        shutter.position.set(wx + side * 0.72, 1.94, 1.98);
        house.add(shutter);
      }

      const fbox = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.24, 0.34), timberMat);
      fbox.position.set(wx, 1.25, 2.08);
      const bush = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.15, 0.26), this.broadleafMat);
      bush.position.set(wx, 1.4, 2.08);
      house.add(fbox, bush);
      for (let i = -1; i <= 1; i++) {
        const bl = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 7, 5),
          createFlatToonMaterial(bloomCols[i + 1])
        );
        bl.position.set(wx + i * 0.32, 1.49, 2.1);
        house.add(bl);
      }
    }

    // Charming gable dormer window on front roof
    const dormerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.96, 0.65), plasterMat);
    dormerFrame.position.set(-1.15, 4.3, 1.42);
    const dormerPane = new THREE.Mesh(new THREE.CircleGeometry(0.34, 12), winMat);
    dormerPane.position.set(-1.15, 4.3, 1.77);
    const dormerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.56, 4), roofMat);
    dormerRoof.rotation.y = Math.PI / 4;
    dormerRoof.position.set(-1.15, 4.98, 1.44);
    house.add(dormerFrame, dormerPane, dormerRoof);

    // Rising chimney smoke puffs
    const smokeGeo = new THREE.SphereGeometry(0.28, 7, 6);
    const smokePuffs: SmokePuff[] = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        smokeGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfffaf0,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        })
      );
      m.position.set(2.22, 5.84, 0.45);
      house.add(m);
      smokePuffs.push({
        mesh: m,
        offset: i / 6,
        baseX: 2.22,
        baseY: 5.84,
        baseZ: 0.45,
        rise: 3.6,
        driftX: 1.2,
        speed: 0.2,
      });
    }

    return { houseGroup: house, smokePuffs, weathervane };
  }

  private buildWindmill(): { group: THREE.Group; sails: THREE.Group; goldenVane: THREE.Mesh } {
    const g = new THREE.Group();
    g.name = 'homestead_windmill';

    // Smooth LatheGeometry tapered stone-and-plaster body
    const basePts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(1.78, 0),
      new THREE.Vector2(1.66, 0.7),
      new THREE.Vector2(1.52, 1.28),
      new THREE.Vector2(0, 1.28),
    ];
    const baseStone = new THREE.Mesh(
      new THREE.LatheGeometry(basePts, 14),
      createToonMaterial({ color: '#bbb3a2', map: getProceduralTexture('mossStone', 3, 1) })
    );
    baseStone.castShadow = false;
    baseStone.receiveShadow = false;
    g.add(baseStone);

    const towerPts = [
      new THREE.Vector2(1.5, 1.22),
      new THREE.Vector2(1.36, 2.5),
      new THREE.Vector2(1.18, 4.0),
      new THREE.Vector2(1.02, 5.5),
    ];
    const tower = new THREE.Mesh(
      new THREE.LatheGeometry(towerPts, 14),
      createToonMaterial({
        color: '#f5ebd6',
        map: getProceduralTexture('plaster', 2, 2),
        rimStrength: 0.16,
      })
    );
    tower.castShadow = false;
    tower.receiveShadow = false;
    g.add(tower);

    const timberMat = createToonMaterial({
      color: '#7d5030',
      map: getProceduralTexture('timber', 1.5, 1),
    });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.22, 0.26, 14), timberMat);
    collar.position.y = 5.52;
    g.add(collar);

    // Smooth domed terracotta roof cap
    const capPts = [
      new THREE.Vector2(1.52, 0),
      new THREE.Vector2(1.42, 0.22),
      new THREE.Vector2(1.08, 0.92),
      new THREE.Vector2(0.55, 1.52),
      new THREE.Vector2(0.05, 1.92),
      new THREE.Vector2(0, 1.96),
    ];
    const roof = new THREE.Mesh(
      new THREE.LatheGeometry(capPts, 14),
      createToonMaterial({
        color: '#c26548',
        map: getProceduralTexture('roofTile', 3, 1.5),
        rimStrength: 0.2,
      })
    );
    roof.position.y = 5.58;
    roof.castShadow = false;
    g.add(roof);

    // Arched door & round loft window
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.35, 0.18), timberMat);
    door.position.set(0, 0.72, 1.58);
    const doorArch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.38, 0.38, 0.18, 10, 1, false, 0, Math.PI),
      timberMat
    );
    doorArch.rotation.z = Math.PI / 2;
    doorArch.rotation.y = Math.PI / 2;
    doorArch.position.set(0, 1.38, 1.58);
    const loftWin = new THREE.Mesh(
      new THREE.CircleGeometry(0.28, 12),
      createFlatToonMaterial('#ffe8b0', { emissive: '#ffbc54', emissiveIntensity: 0.2 })
    );
    loftWin.position.set(0, 3.1, 1.32);
    g.add(door, doorArch, loftWin);

    // Golden Weathervane prestige cosmetic
    const goldenVane = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.34, 0),
      createFlatToonMaterial('#ffd966', { emissive: '#ffbc38', emissiveIntensity: 0.55 })
    );
    goldenVane.position.y = 7.85;
    goldenVane.visible = false;
    g.add(goldenVane);

    // Detailed lattice windmill sails with billowing cloth
    const sails = new THREE.Group();
    sails.position.set(0, 5.0, 1.32);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.54, 10), timberMat);
    hub.rotation.x = Math.PI / 2;
    sails.add(hub);
    const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 9, 7), timberMat);
    hubCap.position.z = 0.25;
    sails.add(hubCap);

    const clothMat = createFlatToonMaterial('#fcf4e4', { side: THREE.DoubleSide });
    const sparGeo = new THREE.BoxGeometry(0.11, 3.6, 0.08);
    const crossGeo = new THREE.BoxGeometry(0.96, 0.055, 0.05);
    const clothGeo = new THREE.PlaneGeometry(0.88, 2.75, 2, 3);
    // Gentle billowing curve on sail canvas
    const cp = clothGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i++) {
      const lx = cp.getX(i);
      const ly = cp.getY(i);
      cp.setZ(i, Math.sin((lx + 0.44) * Math.PI) * 0.1 + Math.cos(ly * 0.8) * 0.03);
    }
    clothGeo.computeVertexNormals();

    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;

      const spar = new THREE.Mesh(sparGeo, timberMat);
      spar.position.y = 1.8;
      arm.add(spar);

      // Horizontal wooden lattice rungs
      for (let r = 0; r < 4; r++) {
        const rung = new THREE.Mesh(crossGeo, timberMat);
        rung.position.set(0.46, 0.95 + r * 0.78, 0.02);
        arm.add(rung);
      }

      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.position.set(0.48, 2.08, 0.05);
      cloth.castShadow = false;
      arm.add(cloth);
      sails.add(arm);
    }
    g.add(sails);

    return { group: g, sails, goldenVane };
  }

  private buildWishingWell(pos: THREE.Vector3): void {
    const wg = new THREE.Group();
    wg.name = 'wishing_well';
    wg.position.copy(pos);

    const stoneMat = createToonMaterial({
      color: '#b4afa0',
      map: getProceduralTexture('mossStone', 2, 1),
    });
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.92, 0.84, 14), stoneMat);
    stone.position.y = 0.42;
    stone.castShadow = false;
    stone.receiveShadow = false;
    wg.add(stone);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.12, 7, 16), stoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.84;
    wg.add(rim);

    const wellWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.66, 14),
      createFlatToonMaterial('#53b8c8')
    );
    wellWater.rotation.x = -Math.PI / 2;
    wellWater.position.y = 0.74;
    wg.add(wellWater);

    const wood = createToonMaterial({ color: '#7e5030', map: getProceduralTexture('timber', 1, 1.5) });
    for (const sx of [-0.68, 0.68]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.5, 7), wood);
      p.position.set(sx, 1.4, 0);
      p.castShadow = false;
      wg.add(p);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 7), wood);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.7;
    wg.add(bar);

    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.56, 5),
      createFlatToonMaterial('#d4b886')
    );
    rope.position.y = 1.42;
    wg.add(rope);

    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.24, 9), wood);
    bucket.position.y = 1.08;
    wg.add(bucket);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.22, 0.82, 4),
      createToonMaterial({ color: '#a85a40', map: getProceduralTexture('roofTile', 2, 1.5) })
    );
    roof.position.y = 2.4;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = false;
    wg.add(roof);

    this.group.add(wg);
  }

  private buildCompostBin(pos: THREE.Vector3): void {
    const cg = new THREE.Group();
    cg.name = 'compost_bin';
    cg.position.copy(pos);

    const plankMat = createToonMaterial({
      color: '#cf945c',
      map: getProceduralTexture('timber', 1.4, 0.4),
    });
    const postMat = createToonMaterial({
      color: '#9b6438',
      map: getProceduralTexture('timber', 0.5, 0.8),
    });
    const trimMat = createFlatToonMaterial('#e5b882');
    const inkMat = new THREE.MeshBasicMaterial({ color: '#4d301d' });

    const w = 1.24;
    const d = 0.94;
    const postGeo = new THREE.BoxGeometry(0.12, 0.78, 0.12);
    const capGeo = new THREE.BoxGeometry(0.155, 0.05, 0.155);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(sx * (w / 2 - 0.05), 0.39, sz * (d / 2 - 0.05));
        const cap = new THREE.Mesh(capGeo, trimMat);
        cap.position.set(sx * (w / 2 - 0.05), 0.79, sz * (d / 2 - 0.05));
        cg.add(post, cap);
      }
    }

    // 3 stacked horizontal plank slats with dark-brown ink gap lines
    const slatHGeo = new THREE.BoxGeometry(w - 0.1, 0.175, 0.075);
    const slatVGeo = new THREE.BoxGeometry(0.075, 0.175, d - 0.1);
    const seamHGeo = new THREE.BoxGeometry(w - 0.08, 0.02, 0.085);
    const seamVGeo = new THREE.BoxGeometry(0.085, 0.02, d - 0.08);
    const ys = [0.14, 0.36, 0.58];
    for (let i = 0; i < ys.length; i++) {
      const y = ys[i];
      const mat = i % 2 === 0 ? postMat : plankMat;
      for (const sz of [-1, 1]) {
        const sh = new THREE.Mesh(slatHGeo, mat);
        sh.position.set(0, y, sz * (d / 2 - 0.05));
        cg.add(sh);
        if (i < 2) {
          const seam = new THREE.Mesh(seamHGeo, inkMat);
          seam.position.set(0, y + 0.11, sz * (d / 2 - 0.05));
          cg.add(seam);
        }
      }
      for (const sx of [-1, 1]) {
        const sv = new THREE.Mesh(slatVGeo, mat);
        sv.position.set(sx * (w / 2 - 0.05), y, 0);
        cg.add(sv);
        if (i < 2) {
          const seam = new THREE.Mesh(seamVGeo, inkMat);
          seam.position.set(sx * (w / 2 - 0.05), y + 0.11, 0);
          cg.add(seam);
        }
      }
    }

    // Rich dark compost soil core & mounded mulch inside
    const mulchMat = createToonMaterial({ color: '#543521', map: getProceduralTexture('soilWet', 1, 1) });
    mulchMat.polygonOffset = true;
    mulchMat.polygonOffsetFactor = -1;
    mulchMat.polygonOffsetUnits = -2;
    const core = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.52, d - 0.16), mulchMat);
    core.position.y = 0.28;
    const mulch = new THREE.Mesh(new THREE.SphereGeometry(0.46, 9, 6), mulchMat);
    mulch.scale.set(1.12, 0.34, 0.86);
    mulch.position.y = 0.6;
    cg.add(core, mulch);

    // Leaning cozy wooden-handle garden shovel on right side
    const shovel = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.92, 6), trimMat);
    handle.position.y = 0.46;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.04), postMat);
    grip.position.y = 0.92;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.025), createFlatToonMaterial('#7c8791'));
    blade.position.y = 0.08;
    shovel.add(handle, grip, blade);
    shovel.position.set(w / 2 + 0.14, 0.02, 0.12);
    shovel.rotation.z = 0.24;
    cg.add(shovel);

    this.group.add(cg);
  }

  private buildMailbox(): { mailboxGroup: THREE.Group; hitMesh: THREE.Mesh; flag: THREE.Group } {
    const mg = new THREE.Group();
    mg.name = 'homestead_mailbox';
    mg.position.set(MAILBOX_POS.x, 0, MAILBOX_POS.z);

    const wood = createToonMaterial({ color: '#8f5d38', map: getProceduralTexture('timber', 1, 1.5) });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 1.08, 8), wood);
    post.position.y = 0.54;
    post.castShadow = false;
    mg.add(post);

    const boxMat = createFlatToonMaterial('#5b82a8', { rimStrength: 0.2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.6), boxMat);
    body.position.y = 1.16;
    body.castShadow = false;
    mg.add(body);

    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.6, 12), boxMat);
    arch.rotation.x = Math.PI / 2;
    arch.position.y = 1.29;
    arch.castShadow = false;
    mg.add(arch);

    const flag = new THREE.Group();
    flag.position.set(0.22, 1.24, 0.12);
    const pole = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.42, 0.035),
      createFlatToonMaterial('#e84a5f', { emissive: '#ff5268', emissiveIntensity: 0.3 })
    );
    pole.position.y = 0.21;
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.15, 0.22),
      createFlatToonMaterial('#ff5268', { emissive: '#ff667a', emissiveIntensity: 0.35 })
    );
    tip.position.set(0, 0.36, -0.09);
    flag.add(pole, tip);
    flag.visible = false;
    mg.add(flag);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 1.75, 0.95),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 0.85;
    hitMesh.userData = { type: 'mailbox' };
    mg.add(hitMesh);

    return { mailboxGroup: mg, hitMesh, flag };
  }

  private buildInstancedPastoralFences(): void {
    // Low sunlit split-rail fences bordering homestead garden apron & roadside pasture
    const segments = FENCE_SEGMENTS;

    const woodMat = createToonMaterial({
      color: '#bc8f62',
      map: getProceduralTexture('timber', 2, 0.5),
    });
    const postGeo = new THREE.CylinderGeometry(0.068, 0.082, 0.86, 6);
    const railGeo = new THREE.BoxGeometry(2.35, 0.095, 0.075);

    const postInst = new THREE.InstancedMesh(postGeo, woodMat, segments.length * 2);
    const railInst = new THREE.InstancedMesh(railGeo, woodMat, segments.length * 2);
    // Keep fences lightweight: no shadow casting on thin rails
    postInst.receiveShadow = false;
    railInst.receiveShadow = false;

    const dummy = new THREE.Object3D();
    let pi = 0;
    let ri = 0;

    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      const cosR = Math.cos(s.rotY);
      const sinR = Math.sin(s.rotY);

      for (const lx of [-1.05, 1.05]) {
        dummy.position.set(s.x + lx * cosR, 0.43, s.z - lx * sinR);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        postInst.setMatrixAt(pi++, dummy.matrix);
      }
      for (const ly of [0.34, 0.64]) {
        dummy.position.set(s.x, ly, s.z);
        dummy.rotation.set(0, s.rotY, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        railInst.setMatrixAt(ri++, dummy.matrix);
      }
    }

    postInst.instanceMatrix.needsUpdate = true;
    railInst.instanceMatrix.needsUpdate = true;
    this.group.add(postInst, railInst);
  }

  private buildGreenhouse(): THREE.Group {
    const gg = new THREE.Group();
    gg.name = 'glass_greenhouse';
    gg.position.set(GARDEN_ORIGIN.x, 0, GRID_OFFSET);

    const frameMat = createFlatToonMaterial('#f2eee3', { rimStrength: 0.18 });
    const glassMat = createFlatToonMaterial('#c9f0ff', {
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
    });
    glassMat.depthWrite = false;

    const w = GRID_SPACING * 4 + 0.25;
    const d = GRID_SPACING + 0.2;
    const h = 2.2;

    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat);
    glassBox.position.y = h * 0.5;
    gg.add(glassBox);

    const gableHalfW = d * 0.55;
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.06, gableHalfW * 1.15), glassMat);
      panel.position.set(0, h + 0.36, side * (d * 0.25));
      panel.rotation.x = side * 0.56;
      gg.add(panel);
    }

    const postGeo = new THREE.BoxGeometry(0.09, h, 0.09);
    const rafGeo = new THREE.BoxGeometry(0.08, 0.08, gableHalfW * 1.16);
    for (const px of [-w / 2, -w / 4, 0, w / 4, w / 2]) {
      for (const pz of [-d / 2, d / 2]) {
        const post = new THREE.Mesh(postGeo, frameMat);
        post.position.set(px, h * 0.5, pz);
        gg.add(post);
      }
      for (const side of [-1, 1]) {
        const raf = new THREE.Mesh(rafGeo, frameMat);
        raf.position.set(px, h + 0.36, side * (d * 0.25));
        raf.rotation.x = side * 0.56;
        gg.add(raf);
      }
    }
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.11, 0.12), frameMat);
    ridge.position.y = h + 0.72;
    gg.add(ridge);

    return gg;
  }

  private buildBeehive(pos: THREE.Vector3, index: number): THREE.Group {
    const bg = new THREE.Group();
    bg.position.copy(pos);

    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.36, 0.76),
      createToonMaterial({ color: '#9c6b40', map: getProceduralTexture('timber', 1, 1) })
    );
    stand.position.y = 0.18;
    stand.castShadow = false;
    bg.add(stand);

    const skepPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.38, 0),
      new THREE.Vector2(0.4, 0.18),
      new THREE.Vector2(0.34, 0.42),
      new THREE.Vector2(0.22, 0.62),
      new THREE.Vector2(0, 0.68),
    ];
    const skep = new THREE.Mesh(
      new THREE.LatheGeometry(skepPts, 12),
      createFlatToonMaterial('#ebbc5b', { rimStrength: 0.2 })
    );
    skep.position.y = 0.36;
    skep.castShadow = false;
    bg.add(skep);

    const beeGeo = new THREE.SphereGeometry(0.048, 5, 4);
    const beeMat = new THREE.MeshBasicMaterial({ color: '#ffe047' });
    for (let i = 0; i < 3; i++) {
      const bee = new THREE.Mesh(beeGeo, beeMat);
      this.group.add(bee);
      this.bees.push({
        mesh: bee,
        centerX: pos.x,
        centerY: 1.08,
        centerZ: pos.z,
        phase: index * 2.1 + i * 2.09,
        radius: 0.55 + i * 0.16,
      });
      bee.visible = false;
    }

    return bg;
  }

  private buildMarketSquare(): THREE.Mesh {
    const woodMat = createToonMaterial({ color: '#9e6a42', map: getProceduralTexture('timber', 2, 1) });
    const darkWoodMat = createToonMaterial({ color: '#734828', map: getProceduralTexture('timber', 1, 2) });

    // Sora's Main Seed & Produce Stall
    const sg = new THREE.Group();
    sg.name = 'sora_market_stall';
    sg.position.set(MARKET_STALL_POS.x, 0, MARKET_STALL_POS.z);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.96, 1.4), woodMat);
    counter.position.y = 0.48;
    counter.castShadow = false;
    counter.receiveShadow = false;
    sg.add(counter);

    for (const sx of [-1.65, 1.65]) {
      for (const sz of [-0.62, 0.62]) {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.068, 0.08, sz < 0 ? 2.58 : 2.18, 8),
          darkWoodMat
        );
        post.position.set(sx, sz < 0 ? 1.29 : 1.09, sz);
        post.castShadow = false;
        sg.add(post);
      }
    }

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.56, 0.12), woodMat);
    backWall.position.set(0, 1.66, -0.62);
    backWall.castShadow = false;
    sg.add(backWall);

    // Striped coral & cream scalloped awning
    const stripeCount = 8;
    const stripeW = 3.85 / stripeCount;
    const coralMat = createFlatToonMaterial('#de6b60', { rimStrength: 0.15 });
    const creamMat = createFlatToonMaterial('#fff5e4', { rimStrength: 0.15 });
    const scallopGeo = new THREE.CylinderGeometry(stripeW * 0.5, stripeW * 0.5, 0.1, 8, 1, false, 0, Math.PI);
    scallopGeo.rotateZ(Math.PI / 2);
    for (let i = 0; i < stripeCount; i++) {
      const m = i % 2 === 0 ? coralMat : creamMat;
      const sx = -1.925 + stripeW * (i + 0.5);
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(stripeW + 0.01, 0.1, 2.08), m);
      stripe.position.set(sx, 2.4, 0.15);
      stripe.rotation.x = 0.24;
      stripe.castShadow = false;
      sg.add(stripe);

      const scallop = new THREE.Mesh(scallopGeo, m);
      scallop.position.set(sx, 2.15, 1.14);
      scallop.rotation.x = Math.PI / 2 + 0.24;
      sg.add(scallop);
    }

    // Woven produce baskets overflowing with colorful harvests
    const basketPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.24, 0),
      new THREE.Vector2(0.3, 0.2),
      new THREE.Vector2(0.28, 0.23),
      new THREE.Vector2(0.24, 0.19),
    ];
    const basketGeo = new THREE.LatheGeometry(basketPts, 10);
    const basketMat = createFlatToonMaterial('#c4965e');
    const fruitGeo = new THREE.SphereGeometry(0.115, 7, 6);
    const produceSets: Array<{ x: number; colors: string[] }> = [
      { x: -1.08, colors: ['#eb8334', '#f2a13f'] },
      { x: -0.36, colors: ['#db4252', '#f06270'] },
      { x: 0.36, colors: ['#f5c94c', '#ffe275'] },
      { x: 1.08, colors: ['#78c758', '#9be06e'] },
    ];
    for (const p of produceSets) {
      const basket = new THREE.Mesh(basketGeo, basketMat);
      basket.position.set(p.x, 0.96, 0.22);
      sg.add(basket);
      for (let j = 0; j < 3; j++) {
        const fruit = new THREE.Mesh(fruitGeo, createFlatToonMaterial(p.colors[j % p.colors.length]));
        fruit.position.set(
          p.x + (j - 1) * 0.12,
          1.16 + (j === 1 ? 0.08 : 0),
          0.22 + (j === 1 ? -0.05 : 0.05)
        );
        sg.add(fruit);
      }
    }

    // Painted chalkboard sign on counter side
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.65, 0.08),
      createToonMaterial({ color: '#ffffff', map: this.chalkboardTex })
    );
    board.position.set(-2.15, 0.64, 0.75);
    board.rotation.y = 0.42;
    board.rotation.x = -0.18;
    board.castShadow = false;
    sg.add(board);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.9, 2.7, 2.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.3;
    hitMesh.userData = { type: 'market' };
    sg.add(hitMesh);
    this.group.add(sg);

    // Side Stalls
    this.buildSideStall(
      new THREE.Vector3(MARKET_SIDE_STALL_EAST.x, 0, MARKET_SIDE_STALL_EAST.z),
      -Math.PI / 2,
      '#58a36e',
      '#fff6e8',
      woodMat,
      darkWoodMat
    );
    this.buildSideStall(
      new THREE.Vector3(MARKET_SIDE_STALL_WEST.x, 0, MARKET_SIDE_STALL_WEST.z),
      0.38,
      '#4f96b8',
      '#fff6e8',
      woodMat,
      darkWoodMat
    );

    // Rounded LatheGeometry oak barrels
    const barrelPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.26, 0),
      new THREE.Vector2(0.34, 0.36),
      new THREE.Vector2(0.26, 0.72),
      new THREE.Vector2(0, 0.72),
    ];
    const barrelGeo = new THREE.LatheGeometry(barrelPts, 10);
    const barrelMat = createToonMaterial({ color: '#8f5d38', map: getProceduralTexture('timber', 1, 1) });
    const hoopGeo = new THREE.TorusGeometry(0.325, 0.022, 5, 10);
    const hoopMat = createFlatToonMaterial('#505459');
    const barrelSpots: Array<[number, number]> = [
      [MARKET_STALL_POS.x + 2.7, MARKET_STALL_POS.z],
      [MARKET_STALL_POS.x + 3.2, MARKET_STALL_POS.z + 0.7],
      [MARKET_STALL_POS.x - 3.3, MARKET_STALL_POS.z - 0.9],
      [MARKET_STALL_POS.x + 4.1, MARKET_STALL_POS.z + 5.6],
    ];
    for (const [bx, bz] of barrelSpots) {
      const br = new THREE.Mesh(barrelGeo, barrelMat);
      br.position.set(bx, 0, bz);
      br.castShadow = false;
      const hoop = new THREE.Mesh(hoopGeo, hoopMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(bx, 0.5, bz);
      this.group.add(br, hoop);
    }

    // Fluttering festival pennant banners across plaza
    const bannerCols = ['#eb6e63', '#f5c75d', '#6cb8a4', '#f7b2c7', '#7fa8e8'];
    const penGeo = new THREE.ConeGeometry(0.18, 0.4, 3);
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const bx = THREE.MathUtils.lerp(MARKET_PLAZA_CENTER.x - 4.2, MARKET_PLAZA_CENTER.x + 4.6, t);
      const bz = MARKET_PLAZA_CENTER.z - 1.6 + Math.sin(t * Math.PI) * 0.45;
      const by = 3.0 - Math.sin(t * Math.PI) * 0.48;
      const pennant = new THREE.Mesh(
        penGeo,
        createFlatToonMaterial(bannerCols[i % bannerCols.length], { side: THREE.DoubleSide })
      );
      pennant.rotation.x = Math.PI;
      pennant.position.set(bx, by, bz);
      this.group.add(pennant);
      this.banners.push({
        obj: pennant,
        phase: i * 0.7,
        ampZ: 0.16,
        ampX: 0.22,
        speed: 2.3,
      });
    }

    return hitMesh;
  }

  private buildSideStall(
    pos: THREE.Vector3,
    rotY: number,
    stripeA: string,
    stripeB: string,
    woodMat: THREE.MeshToonMaterial,
    darkWoodMat: THREE.MeshToonMaterial
  ): void {
    const g = new THREE.Group();
    g.position.copy(pos);
    g.rotation.y = rotY;

    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.88, 1.05), woodMat);
    counter.position.y = 0.44;
    counter.castShadow = false;
    counter.receiveShadow = false;
    g.add(counter);

    for (const sx of [-1.02, 1.02]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.05, 7), darkWoodMat);
      p.position.set(sx, 1.02, -0.44);
      p.castShadow = false;
      g.add(p);
    }
    const matA = createFlatToonMaterial(stripeA);
    const matB = createFlatToonMaterial(stripeB);
    for (let i = 0; i < 6; i++) {
      const sw = 2.4 / 6;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(sw + 0.01, 0.09, 1.48), i % 2 === 0 ? matA : matB);
      stripe.position.set(-1.2 + sw * (i + 0.5), 2.08, 0.08);
      stripe.rotation.x = 0.22;
      stripe.castShadow = false;
      g.add(stripe);
    }
    const potMat = createFlatToonMaterial('#c47452');
    const potGeo = new THREE.CylinderGeometry(0.14, 0.1, 0.2, 8);
    const bloomGeo = new THREE.SphereGeometry(0.14, 7, 5);
    for (let i = -1; i <= 1; i++) {
      const pot = new THREE.Mesh(potGeo, potMat);
      pot.position.set(i * 0.55, 0.98, 0.1);
      const bloom = new THREE.Mesh(
        bloomGeo,
        createFlatToonMaterial(i === 0 ? '#f7b2c7' : i < 0 ? '#ffe073' : '#c09ef2')
      );
      bloom.position.set(i * 0.55, 1.14, 0.1);
      g.add(pot, bloom);
    }
    this.group.add(g);
  }

  /** Lightweight scenic cottages placed between the brook bridge, east road, and Market Square. */
  private buildVillageCottages(windowGlowMats: THREE.MeshToonMaterial[]): void {
    const stoneMat = createToonMaterial({
      color: '#c2bca9',
      map: getProceduralTexture('mossStone', 2, 1),
    });
    const plasterMat = createToonMaterial({
      color: '#f8ebd4',
      map: getProceduralTexture('plaster', 2, 1.5),
      rimStrength: 0.16,
      rimColor: '#fff6de',
    });
    const windowGlowMat = createToonMaterial({
      color: '#ffe8a8',
      emissive: '#ffbc63',
      emissiveIntensity: 0.14,
    });
    windowGlowMats.push(windowGlowMat);

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-2.35, 0);
    roofShape.lineTo(0, 1.85);
    roofShape.lineTo(2.35, 0);
    roofShape.lineTo(2.05, -0.18);
    roofShape.lineTo(0, 1.48);
    roofShape.lineTo(-2.05, -0.18);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 5.9, bevelEnabled: false });
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-2.95, 2.75, 0);

    const gableShape = new THREE.Shape();
    gableShape.moveTo(-2.0, 0);
    gableShape.lineTo(0, 1.55);
    gableShape.lineTo(2.0, 0);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 5.2, bevelEnabled: false });
    gableGeo.rotateY(Math.PI / 2);
    gableGeo.translate(-2.6, 2.75, 0);

    const doorGeo = new THREE.BoxGeometry(1.0, 1.7, 0.14);
    const winGeo = new THREE.BoxGeometry(0.85, 0.85, 0.12);
    const chimneyGeo = new THREE.BoxGeometry(0.75, 2.0, 0.75);
    const smokeGeo = new THREE.SphereGeometry(0.24, 6, 5);

    VILLAGE_COTTAGES.forEach((def: CottageDef, idx: number) => {
      const cg = new THREE.Group();
      cg.name = def.id;
      cg.position.set(def.x, getTerrainHeight(def.x, def.z), def.z);
      cg.rotation.y = def.yaw;

      const trimMat = createToonMaterial({
        color: def.trimColor,
        map: getProceduralTexture('timber', 1, 2),
      });
      const roofMat = createToonMaterial({
        color: def.roofColor,
        map: getProceduralTexture('roofTile', 4, 2.5),
        rimStrength: 0.18,
      });

      const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 4.0), stoneMat);
      base.position.y = 0.21;
      const walls = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.5, 3.6), plasterMat);
      walls.position.y = 1.65;
      const roof = new THREE.Mesh(roofGeo, roofMat);
      const gables = new THREE.Mesh(gableGeo, plasterMat);
      const door = new THREE.Mesh(doorGeo, trimMat);
      door.position.set(0, 1.25, 1.82);

      cg.add(base, walls, roof, gables, door);

      for (const wx of [-1.45, 1.45]) {
        const win = new THREE.Mesh(winGeo, windowGlowMat);
        win.position.set(wx, 1.75, 1.82);
        cg.add(win);
      }

      const chimney = new THREE.Mesh(chimneyGeo, stoneMat);
      chimney.position.set(1.75, 3.7, -0.35);
      cg.add(chimney);

      // Gentle rising chimney smoke puffs on the scenic village cottages too
      for (let s = 0; s < 3; s++) {
        const m = new THREE.Mesh(
          smokeGeo,
          new THREE.MeshBasicMaterial({
            color: 0xfffaf0,
            transparent: true,
            opacity: 0.36,
            depthWrite: false,
          })
        );
        m.position.set(1.75, 4.85, -0.35);
        cg.add(m);
        this.smokePuffs.push({
          mesh: m,
          offset: (s / 3 + idx * 0.21) % 1,
          baseX: 1.75,
          baseY: 4.85,
          baseZ: -0.35,
          rise: 3.1,
          driftX: 1.0,
          speed: 0.18 + idx * 0.02,
        });
      }

      this.group.add(cg);
    });
  }

  /** Fast dark soft blob-shadow planes under major buildings, props, and Heart-Tree trunk. */
  private addStructureBlobShadows(): void {
    const mat = getBlobShadowMaterial();
    const planeGeo = new THREE.PlaneGeometry(1, 1);
    const blobs: Array<[number, number, number, number]> = [
      [FARMHOUSE_POS.x, FARMHOUSE_POS.z + 0.2, 9.8, 7.6],
      [WINDMILL_POS.x, WINDMILL_POS.z, 5.2, 5.2],
      [WELL_POS.x, WELL_POS.z, 2.8, 2.8],
      [MARKET_STALL_POS.x, MARKET_STALL_POS.z, 5.2, 3.6],
      [MARKET_SIDE_STALL_EAST.x, MARKET_SIDE_STALL_EAST.z, 3.6, 4.2],
      [MARKET_SIDE_STALL_WEST.x, MARKET_SIDE_STALL_WEST.z, 3.6, 4.0],
      [WORKSHOP_BUILDING_POS.x, WORKSHOP_BUILDING_POS.z + 0.4, 9.2, 7.4],
      [WORKSHOP_LUMBER_POS.x, WORKSHOP_LUMBER_POS.z, 4.0, 4.0],
      [HEART_TREE_POS.x, HEART_TREE_POS.z, 13.5, 13.5],
      ...VILLAGE_COTTAGES.map((c) => [c.x, c.z, 8.2, 6.8] as [number, number, number, number]),
    ];

    for (const [bx, bz, sx, sz] of blobs) {
      const m = new THREE.Mesh(planeGeo, mat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(bx, getTerrainHeight(bx, bz) + 0.032, bz);
      m.scale.set(sx, sz, 1);
      this.group.add(m);
    }
  }

  private buildWorkshop(windowGlowMats: THREE.MeshToonMaterial[]): {
    hitMesh: THREE.Mesh;
    smokePuffs: SmokePuff[];
  } {
    const wg = new THREE.Group();
    wg.name = 'barnaby_workshop';
    wg.position.set(WORKSHOP_BUILDING_POS.x, 0, WORKSHOP_BUILDING_POS.z);

    const stoneMat = createToonMaterial({
      color: '#aba79a',
      map: getProceduralTexture('mossStone', 3, 1),
    });
    const timberMat = createToonMaterial({
      color: '#9c6c43',
      map: getProceduralTexture('timber', 3, 2),
    });
    const darkBeamMat = createToonMaterial({
      color: '#6b4427',
      map: getProceduralTexture('timber', 1, 2),
    });
    const roofMat = createToonMaterial({
      color: '#b85c42',
      map: getProceduralTexture('roofTile', 4, 2.5),
      rimStrength: 0.2,
    });
    const ironMat = createFlatToonMaterial('#4f565e', { rimStrength: 0.18 });
    const copperMat = createFlatToonMaterial('#d98452', { rimStrength: 0.28, rimColor: '#ffd4a3' });

    const base = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.46, 4.7), stoneMat);
    base.position.y = 0.23;
    base.castShadow = false;
    base.receiveShadow = false;
    wg.add(base);

    const walls = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.8, 3.6), timberMat);
    walls.position.set(0, 1.86, -0.4);
    walls.castShadow = false;
    walls.receiveShadow = false;
    wg.add(walls);

    for (const sx of [-2.98, 2.98]) {
      for (const sz of [-2.18, 1.4]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.9, 0.26), darkBeamMat);
        b.position.set(sx, 1.86, sz);
        b.castShadow = false;
        wg.add(b);
      }
    }

    // Sweeping gable roof extending over the open porch
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-3.45, 0);
    roofShape.quadraticCurveTo(-1.8, 0.85, 0, 2.25);
    roofShape.quadraticCurveTo(1.8, 0.85, 3.45, 0);
    roofShape.lineTo(3.05, -0.18);
    roofShape.quadraticCurveTo(1.5, 0.72, 0, 1.92);
    roofShape.quadraticCurveTo(-1.5, 0.72, -3.05, -0.18);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: 7.25,
      bevelEnabled: false,
      curveSegments: 6,
    });
    roofGeo.rotateY(Math.PI / 2);
    roofGeo.translate(-3.625, 3.12, 0.65);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.castShadow = false;
    roof.receiveShadow = false;
    wg.add(roof);

    // Porch deck & rounded posts
    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(6.3, 0.18, 2.4),
      createToonMaterial({ color: '#ab7b4f', map: getProceduralTexture('timber', 3, 1.5) })
    );
    porch.position.set(0, 0.14, 2.5);
    porch.receiveShadow = false;
    wg.add(porch);
    for (const px of [-2.75, 2.75]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.95, 8), darkBeamMat);
      post.position.set(px, 1.62, 3.35);
      post.castShadow = false;
      wg.add(post);
    }

    const winMat = createFlatToonMaterial('#ffe6ab', {
      emissive: '#ffb84d',
      emissiveIntensity: 0.2,
    });
    windowGlowMats.push(winMat);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.05, 0.14), darkBeamMat);
    frame.position.set(1.65, 1.92, 1.44);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.82, 0.16), winMat);
    pane.position.set(1.65, 1.92, 1.45);
    wg.add(frame, pane);

    const door = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.0, 0.14), darkBeamMat);
    door.position.set(-1.15, 1.42, 1.43);
    wg.add(door);

    // Workbench & copper pipes
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 0.92), timberMat);
    bench.position.set(0.85, 0.96, 2.78);
    bench.castShadow = false;
    wg.add(bench);
    for (const lx of [-0.15, 1.85]) {
      for (const lz of [2.42, 3.12]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.14), darkBeamMat);
        leg.position.set(lx, 0.48, lz);
        wg.add(leg);
      }
    }
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 7, 14), copperMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(0.35, 1.08, 2.78);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), copperMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(1.3, 1.08, 2.7);
    wg.add(coil, pipe);

    // Shaped blacksmith anvil with horn
    const anvilBase = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.34, 8), ironMat);
    anvilBase.position.set(-1.55, 0.4, 2.85);
    const anvilBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.18, 0.3), ironMat);
    anvilBody.position.set(-1.55, 0.64, 2.85);
    anvilBody.castShadow = false;
    const anvilHorn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 7), ironMat);
    anvilHorn.rotation.z = -Math.PI / 2;
    anvilHorn.position.set(-1.12, 0.64, 2.85);
    wg.add(anvilBase, anvilBody, anvilHorn);

    // Forge chimney + smoke
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.15, 0.8), stoneMat);
    chimney.position.set(-2.2, 4.2, -0.5);
    chimney.castShadow = false;
    wg.add(chimney);

    const smokePuffs: SmokePuff[] = [];
    const smokeGeo = new THREE.SphereGeometry(0.24, 7, 6);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(
        smokeGeo,
        new THREE.MeshBasicMaterial({
          color: 0xf4efe8,
          transparent: true,
          opacity: 0.32,
          depthWrite: false,
        })
      );
      m.position.set(-2.2, 5.4, -0.5);
      wg.add(m);
      smokePuffs.push({
        mesh: m,
        offset: i / 4,
        baseX: -2.2,
        baseY: 5.4,
        baseZ: -0.5,
        rise: 2.9,
        driftX: 0.9,
        speed: 0.19,
      });
    }

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 3.8, 5.4),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(0, 1.9, 1.1);
    hitMesh.userData = { type: 'workshop' };
    wg.add(hitMesh);
    this.group.add(wg);

    // Timber lumber stacks
    const lg = new THREE.Group();
    lg.name = 'workshop_lumber_stack';
    lg.position.set(WORKSHOP_LUMBER_POS.x, 0, WORKSHOP_LUMBER_POS.z);
    const logGeo = new THREE.CylinderGeometry(0.22, 0.24, 2.6, 9);
    logGeo.rotateX(Math.PI / 2);
    const logMat = createToonMaterial({ color: '#8a5d3b', map: getProceduralTexture('bark', 1, 2) });
    for (let row = 0; row < 3; row++) {
      const n = 4 - row;
      for (let i = 0; i < n; i++) {
        const log = new THREE.Mesh(logGeo, logMat);
        log.position.set((i - (n - 1) * 0.5) * 0.46, 0.22 + row * 0.36, 0);
        log.castShadow = false;
        lg.add(log);
      }
    }
    this.group.add(lg);

    return { hitMesh, smokePuffs };
  }

  private buildHeartTree(): THREE.Mesh {
    const hg = new THREE.Group();
    hg.name = 'ancient_heart_tree';
    hg.position.set(HEART_TREE_POS.x, 0, HEART_TREE_POS.z);

    const barkMat = createToonMaterial({
      color: '#7a583f',
      map: getProceduralTexture('bark', 2.5, 3),
      rimStrength: 0.22,
      rimColor: '#d4ffe4',
    });

    // Sculpted flared trunk using LatheGeometry
    const trunkPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(2.55, 0),
      new THREE.Vector2(1.95, 1.3),
      new THREE.Vector2(1.52, 3.0),
      new THREE.Vector2(1.28, 4.9),
      new THREE.Vector2(0.95, 6.8),
      new THREE.Vector2(0.45, 7.6),
      new THREE.Vector2(0, 7.8),
    ];
    const trunk = new THREE.Mesh(new THREE.LatheGeometry(trunkPts, 14), barkMat);
    trunk.castShadow = false;
    trunk.receiveShadow = false;
    hg.add(trunk);

    // 6 graceful curved TubeGeometry root buttresses + bioluminescent spirit root veins
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ca * 1.1, 2.2, sa * 1.1),
        new THREE.Vector3(ca * 2.1, 0.9, sa * 2.1),
        new THREE.Vector3(ca * 3.4, 0.08, sa * 3.4),
      ]);
      const rootGeo = new THREE.TubeGeometry(curve, 8, 0.42, 7, false);
      const root = new THREE.Mesh(rootGeo, barkMat);
      root.castShadow = false;
      root.receiveShadow = false;
      hg.add(root);

      // Glowing spirit vein riding just above each root buttress (revealed as story chapters progress)
      const veinCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(ca * 1.24, 2.38, sa * 1.24),
        new THREE.Vector3(ca * 2.18, 1.24, sa * 2.18),
        new THREE.Vector3(ca * 3.45, 0.24, sa * 3.45),
        new THREE.Vector3(ca * 4.35, 0.08, sa * 4.35),
      ]);
      const vein = new THREE.Mesh(new THREE.TubeGeometry(veinCurve, 10, 0.09, 6, false), this.heartGlowMat);
      vein.visible = false;
      hg.add(vein);
      this.heartGlowingRoots.push(vein);
    }

    // Glowing spirit heart hollow
    const heartHollow = new THREE.Mesh(new THREE.SphereGeometry(0.58, 12, 10), this.heartGlowMat);
    heartHollow.scale.set(0.75, 1.18, 0.42);
    heartHollow.position.set(0, 2.4, 1.72);
    hg.add(heartHollow);

    const heartHalo = new THREE.Sprite(this.heartHaloMat);
    heartHalo.position.set(0, 2.4, 2.18);
    heartHalo.scale.setScalar(3.8);
    hg.add(heartHalo);

    // Sweeping major branches via TubeGeometry
    const branchSpecs: Array<[number, number, number]> = [
      [-3.6, 8.2, 1.4],
      [3.8, 8.5, 1.1],
      [0.3, 8.9, -3.2],
      [-2.1, 9.2, 3.0],
      [2.6, 8.8, -2.5],
    ];
    for (const [tx, ty, tz] of branchSpecs) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx * 0.15, 5.2, tz * 0.15),
        new THREE.Vector3(tx * 0.62, 6.7, tz * 0.62),
        new THREE.Vector3(tx, ty, tz),
      ]);
      const br = new THREE.Mesh(new THREE.TubeGeometry(curve, 7, 0.34, 7, false), barkMat);
      br.castShadow = false;
      hg.add(br);
    }

    // Grand swaying layered spirit canopy (grows leaves & blossoms as story chapters progress)
    const canopyGroup = new THREE.Group();
    canopyGroup.position.set(0, 7.6, 0);
    const blossomSpiritMat = createToonMaterial({
      color: '#f7d6e3',
      map: getProceduralTexture('foliage', 1.5, 1.5),
      emissive: '#f59bc0',
      emissiveIntensity: 0.22,
      rimStrength: 0.36,
      rimColor: '#fff6d6',
    });
    const puffGeo = new THREE.IcosahedronGeometry(1, 2);
    const puffs: Array<[number, number, number, number, boolean, number]> = [
      [0, 2.7, 0, 3.6, false, 0],
      [-3.3, 1.2, 1.0, 2.65, false, 0],
      [3.3, 1.4, 0.7, 2.75, false, 1],
      [0.2, 1.5, -2.6, 2.8, false, 1],
      [-1.5, 1.2, 2.5, 2.25, true, 2],
      [2.3, 1.0, 2.0, 2.1, true, 3],
      [-2.7, 2.4, -1.6, 2.35, false, 2],
      [2.6, 2.6, -1.5, 2.2, false, 3],
      [0, 4.1, 0.2, 2.25, true, 4],
      [-2.1, 3.6, 1.4, 1.75, true, 5],
      [2.2, 3.4, 1.2, 1.85, true, 5],
    ];
    for (const [px, py, pz, r, isBlossom, minStage] of puffs) {
      const puff = new THREE.Mesh(puffGeo, isBlossom ? blossomSpiritMat : this.spiritLeafMat);
      puff.position.set(px, py, pz);
      const baseScale = new THREE.Vector3(r * 1.18, r * 0.74, r * 1.14);
      puff.scale.copy(baseScale);
      puff.castShadow = false;
      puff.receiveShadow = false;
      canopyGroup.add(puff);
      this.heartLeafPuffs.push({ mesh: puff, baseScale, minStage });
    }

    // Extra delicate spirit blossom clusters revealed progressively across chapters 1..6
    const flowerGeo = new THREE.SphereGeometry(0.28, 7, 6);
    const goldFlowerMat = createFlatToonMaterial('#ffe699', {
      emissive: '#ffbf59',
      emissiveIntensity: 0.45,
    });
    const pinkFlowerMat = createFlatToonMaterial('#ffb8d2', {
      emissive: '#f582b0',
      emissiveIntensity: 0.35,
    });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const rad = 2.6 + (i % 3) * 1.1;
      const fy = 0.8 + (i % 4) * 0.9;
      const flower = new THREE.Mesh(flowerGeo, i % 3 === 0 ? goldFlowerMat : pinkFlowerMat);
      flower.position.set(Math.cos(a) * rad, fy, Math.sin(a) * rad);
      flower.scale.setScalar(0.01);
      flower.visible = false;
      canopyGroup.add(flower);
      this.heartBlossomClusters.push({
        mesh: flower,
        baseScale: 0.9 + (i % 3) * 0.25,
        minStage: Math.min(5, Math.floor(i / 3)),
      });
    }

    hg.add(canopyGroup);
    this.windSwayNodes.push({ obj: canopyGroup, phase: 0.2, ampZ: 0.018, ampX: 0.014, speed: 0.68 });

    // Hanging spirit chime baubles
    const chimeGeo = new THREE.SphereGeometry(0.15, 7, 6);
    const chimeOffsets: Array<[number, number, number]> = [
      [-2.8, 5.4, 2.0],
      [2.7, 5.6, 1.8],
      [-0.9, 5.5, 3.0],
      [1.4, 5.3, 2.8],
    ];
    for (const [cx, cy, cz] of chimeOffsets) {
      const orb = new THREE.Mesh(chimeGeo, this.heartGlowMat);
      orb.position.set(cx, cy, cz);
      hg.add(orb);
      this.windSwayNodes.push({ obj: orb, phase: cx + cz, ampZ: 0.08, ampX: 0.06, speed: 1.5 });
    }

    // Mossy rune monoliths around sanctuary ring
    const stoneMat = createToonMaterial({
      color: '#a3a89d',
      map: getProceduralTexture('mossStone', 1, 2),
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      if (Math.abs(Math.sin(a) - 1) < 0.08) continue;
      const rx = Math.cos(a) * 4.4;
      const rz = Math.sin(a) * 4.4 + 1.5;
      const stoneH = 1.0 + (i % 3) * 0.3;
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.48, stoneH, 0.32), stoneMat);
      monolith.position.set(rx, stoneH * 0.5, rz);
      monolith.rotation.y = -a + Math.PI / 2;
      monolith.castShadow = false;
      monolith.receiveShadow = false;
      hg.add(monolith);

      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.11, stoneH * 0.55, 0.35), this.heartRuneMat);
      glyph.position.set(rx, stoneH * 0.54, rz);
      glyph.rotation.y = -a + Math.PI / 2;
      hg.add(glyph);
    }

    // Ascending spirit pollen wisps
    const wispGeo = new THREE.SphereGeometry(0.09, 6, 5);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(
        wispGeo,
        new THREE.MeshBasicMaterial({
          color: 0xa8ffe6,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        })
      );
      this.group.add(m);
      this.spiritWisps.push({
        mesh: m,
        angle: (i / 14) * Math.PI * 2,
        radius: 2.4 + (i % 4) * 0.9,
        heightBase: 1.3 + (i % 5) * 1.4,
        speed: 0.32 + (i % 3) * 0.14,
        phase: i * 0.9,
      });
    }

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 3.8, 5.5, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(0, 2.75, 1.5);
    hitMesh.userData = { type: 'heart_tree' };
    hg.add(hitMesh);

    this.group.add(hg);
    return hitMesh;
  }

  private buildPondAndBridge(): THREE.Mesh {
    const pg = new THREE.Group();
    pg.name = 'heart_tree_pond';
    pg.position.set(POND_POS.x, 0, POND_POS.z);

    const bedMat = createFlatToonMaterial('#1e5c6b');
    bedMat.polygonOffset = true;
    bedMat.polygonOffsetFactor = -1;
    bedMat.polygonOffsetUnits = -1;
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(POND_RADIUS, POND_RADIUS, 0.04, 28), bedMat);
    bed.position.y = 0.016;
    pg.add(bed);

    const shallowMat = createFlatToonMaterial('#3a909e');
    shallowMat.polygonOffset = true;
    shallowMat.polygonOffsetFactor = -1;
    shallowMat.polygonOffsetUnits = -2;
    const shallow = new THREE.Mesh(
      new THREE.RingGeometry(POND_RADIUS - 1.15, POND_RADIUS + 0.05, 28),
      shallowMat
    );
    shallow.rotation.x = -Math.PI / 2;
    shallow.position.y = 0.03;
    pg.add(shallow);

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(POND_RADIUS + 0.02, POND_RADIUS + 0.02, 0.04, 30),
      createFlatToonMaterial('#5ac0cf', {
        transparent: true,
        opacity: 0.82,
        rimStrength: 0.25,
        rimColor: '#e8ffff',
      })
    );
    water.position.y = 0.052;
    water.receiveShadow = false;
    pg.add(water);

    const rippleCenters: Array<[number, number]> = [
      [-1.1, -0.8],
      [1.2, 0.9],
      [-0.4, 1.5],
    ];
    rippleCenters.forEach(([rx, rz], i) => {
      const rMat = new THREE.MeshBasicMaterial({
        color: 0xe6fbff,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.4, 20), rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(rx, 0.072, rz);
      rMesh.userData = { phase: i * 0.33 };
      pg.add(rMesh);
      this.pondRipples.push(rMesh);
    });

    const bankMat = createToonMaterial({
      color: '#a3a598',
      map: getProceduralTexture('mossStone', 1, 1),
    });
    const bankGeo = new THREE.DodecahedronGeometry(0.55, 0);
    const rand = mulberry32(9103);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const wx = POND_POS.x + Math.cos(a) * (POND_RADIUS + 0.1);
      const wz = POND_POS.z + Math.sin(a) * (POND_RADIUS + 0.1);
      if (
        wx >= BRIDGE_RECT.minX - 0.6 &&
        wx <= BRIDGE_RECT.maxX + 0.6 &&
        wz >= BRIDGE_RECT.minZ - 0.6 &&
        wz <= BRIDGE_RECT.maxZ + 0.6
      ) {
        continue;
      }
      const rock = new THREE.Mesh(bankGeo, bankMat);
      rock.position.set(Math.cos(a) * (POND_RADIUS + 0.08), 0.12, Math.sin(a) * (POND_RADIUS + 0.08));
      rock.scale.set(0.9 + rand() * 0.65, 0.42 + rand() * 0.32, 0.85 + rand() * 0.45);
      rock.rotation.set(rand() * 0.2, a, rand() * 0.2);
      rock.receiveShadow = false;
      pg.add(rock);
    }

    const reedMat = createFlatToonMaterial('#5c8f4c');
    const cattailMat = createFlatToonMaterial('#6e442b');
    const stemGeo = new THREE.CylinderGeometry(0.025, 0.04, 1.15, 5);
    const tipGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.24, 6);
    for (let i = 0; i < 12; i++) {
      const a = Math.PI * 0.72 + (i / 12) * Math.PI * 1.1;
      const r = POND_RADIUS - 0.3 + (rand() - 0.5) * 0.35;
      const stalk = new THREE.Group();
      stalk.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      const stem = new THREE.Mesh(stemGeo, reedMat);
      stem.position.y = 0.54;
      stalk.add(stem);
      if (i % 2 === 0) {
        const tip = new THREE.Mesh(tipGeo, cattailMat);
        tip.position.y = 0.96;
        stalk.add(tip);
      }
      pg.add(stalk);
      this.windSwayNodes.push({ obj: stalk, phase: i * 0.6, ampZ: 0.06, ampX: 0.04, speed: 1.5 });
    }

    const padMat = createFlatToonMaterial('#5ea850');
    const padGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.035, 12, 1, false, 0.22, Math.PI * 1.85);
    const lotusGeo = new THREE.ConeGeometry(0.16, 0.16, 7);
    const pads: Array<[number, number, string | null]> = [
      [-1.5, -1.6, '#f7b2c7'],
      [-2.1, -0.4, null],
      [-1.2, 1.8, '#fff4df'],
      [0.4, -2.2, '#f7b2c7'],
      [-0.2, 0.4, null],
      [1.1, 1.8, '#ffd4e0'],
    ];
    for (const [px, pz, lotusCol] of pads) {
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(px, 0.065, pz);
      pad.rotation.y = px * 2.1 + pz;
      pg.add(pad);
      if (lotusCol) {
        const lotus = new THREE.Mesh(lotusGeo, createFlatToonMaterial(lotusCol, { rimStrength: 0.24 }));
        lotus.rotation.x = Math.PI;
        lotus.position.set(px, 0.14, pz);
        pg.add(lotus);
      }
    }
    this.group.add(pg);

    // Arched wooden footbridge spanning pond SE bank
    this.buildArchedFootbridge(BRIDGE_RECT, 'north', 'pond_footbridge');

    return water;
  }

  private buildSignpostsBatched(): void {
    if (SIGNPOSTS.length === 0) return;

    const wood = createToonMaterial({ color: '#9f683a', map: getProceduralTexture('timber', 1, 2) });
    const capMat = createToonMaterial({ color: '#d86c48', map: getProceduralTexture('roofTile', 1, 1) });
    const tuftMat = createFlatToonMaterial('#7ea562');

    const postGeo = new THREE.CylinderGeometry(0.075, 0.09, 1.62, 8);
    const capGeo = new THREE.ConeGeometry(0.31, 0.24, 4);
    const tuftGeo = new THREE.SphereGeometry(0.14, 6, 5);
    const boardGeo = new THREE.BoxGeometry(1.42, 0.54, 0.09);

    const postInst = new THREE.InstancedMesh(postGeo, wood, SIGNPOSTS.length);
    const capInst = new THREE.InstancedMesh(capGeo, capMat, SIGNPOSTS.length);
    const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, SIGNPOSTS.length);
    postInst.name = 'signposts_posts_inst';
    capInst.name = 'signposts_caps_inst';
    tuftInst.name = 'signposts_tufts_inst';

    const dummy = new THREE.Object3D();
    for (let i = 0; i < SIGNPOSTS.length; i++) {
      const def = SIGNPOSTS[i];
      const gy = getTerrainHeight(def.x, def.z);
      const cy = Math.cos(def.yaw);
      const sy = Math.sin(def.yaw);

      // Post
      dummy.position.set(def.x, gy + 0.81, def.z);
      dummy.rotation.set(0, def.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(i, dummy.matrix);

      // Terracotta roof cap
      dummy.position.set(def.x, gy + 1.68, def.z);
      dummy.rotation.set(0, def.yaw + Math.PI / 4, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      capInst.setMatrixAt(i, dummy.matrix);

      // Base grass tuft (rotated local offset 0.22, 0.08, 0.14)
      dummy.position.set(def.x + 0.22 * cy + 0.14 * sy, gy + 0.08, def.z - 0.22 * sy + 0.14 * cy);
      dummy.rotation.set(0, def.yaw, 0);
      dummy.scale.set(1.2, 0.65, 1.2);
      dummy.updateMatrix();
      tuftInst.setMatrixAt(i, dummy.matrix);

      // Unique painted signboard face
      const tex = makeSignBoardTexture(def.title);
      this.signTextures.push(tex);
      const board = new THREE.Mesh(boardGeo, createToonMaterial({ color: '#fff8ea', map: tex }));
      board.name = `signpost_${def.id}`;
      board.position.set(def.x + 0.08 * sy, gy + 1.26, def.z + 0.08 * cy);
      board.rotation.y = def.yaw;
      this.group.add(board);
    }

    postInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    tuftInst.instanceMatrix.needsUpdate = true;
    this.group.add(postInst, capInst, tuftInst);
  }

  private buildLantern(pos: THREE.Vector3): {
    bulbMat: THREE.MeshBasicMaterial;
    haloMat: THREE.SpriteMaterial;
  } {
    const lg = new THREE.Group();
    lg.position.copy(pos);

    const wood = createToonMaterial({ color: '#63432e', map: getProceduralTexture('timber', 1, 2) });
    const iron = createFlatToonMaterial('#3f444a');

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.088, 2.08, 7), wood);
    post.position.y = 1.04;
    post.castShadow = false;
    lg.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.068, 0.068), iron);
    arm.position.set(0.2, 2.0, 0);
    lg.add(arm);

    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 5), iron);
    hook.position.set(0.38, 1.87, 0);
    lg.add(hook);

    const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffdf99' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 6), bulbMat);
    bulb.position.set(0.38, 1.68, 0);
    lg.add(bulb);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 6), iron);
    cap.position.set(0.38, 1.82, 0);
    lg.add(cap);

    const haloMat = new THREE.SpriteMaterial({
      map: this.haloTex,
      color: '#ffbd66',
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0.38, 1.68, 0);
    halo.scale.setScalar(2.4);
    lg.add(halo);

    this.group.add(lg);
    return { bulbMat, haloMat };
  }

  /**
   * Open sunlit pastoral valley flora — ALL trees use InstancedMesh!
   * The homestead and main sightlines stay wide open; trees gather into spaced-out
   * picturesque groves along the outer valley borders & rolling hill slopes.
   */
  private buildInstancedPastoralGroves(): void {
    const rand = mulberry32(7321);
    const trunkMat = createToonMaterial({
      color: '#7a5236',
      map: getProceduralTexture('bark', 1, 2),
    });

    const pineMats: THREE.Matrix4[] = [];
    const broadMats: THREE.Matrix4[] = [];
    const blossomMats: THREE.Matrix4[] = [];
    const treeShadowMats: THREE.Matrix4[] = [];
    const boulderMats: THREE.Matrix4[] = [];
    const treeColliders: CircleCollider[] = [];
    const dummy = new THREE.Object3D();

    const pushTree = (
      x: number,
      z: number,
      scale: number,
      kind: 'pine' | 'broad' | 'blossom',
      allowInside = false
    ) => {
      if (!allowInside && (isNearPath(x, z, 2.2) || isInsideClearZone(x, z, 1.4))) return;
      const groundY = getTerrainHeight(x, z);
      dummy.position.set(x, groundY - 0.14, z);
      dummy.rotation.set((rand() - 0.5) * 0.05, rand() * Math.PI * 2, (rand() - 0.5) * 0.05);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      if (kind === 'pine') pineMats.push(dummy.matrix.clone());
      else if (kind === 'blossom') blossomMats.push(dummy.matrix.clone());
      else broadMats.push(dummy.matrix.clone());

      // Register trunk circle collider for trees inside/adjacent to walkable bounds
      if (
        x >= WORLD_BOUNDS.minX - 3 &&
        x <= WORLD_BOUNDS.maxX + 3 &&
        z >= WORLD_BOUNDS.minZ - 3 &&
        z <= WORLD_BOUNDS.maxZ + 3
      ) {
        const trunkRadius = (kind === 'pine' ? 0.36 : 0.38) * scale;
        treeColliders.push({
          kind: 'circle',
          id: `tree_${treeColliders.length}`,
          x,
          z,
          radius: trunkRadius,
        });
      }

      // Fast dark soft blob-shadow plane grounded under each tree
      dummy.position.set(x, groundY + 0.030, z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      const sr = scale * (kind === 'pine' ? 3.5 : 4.2);
      dummy.scale.set(sr, sr, 1);
      dummy.updateMatrix();
      treeShadowMats.push(dummy.matrix.clone());
    };

    // 1. Spaced-out landmark accent trees framing the expanded roads, cottages & zone edges
    const accents: Array<[number, number, number, 'pine' | 'broad' | 'blossom']> = [
      // Gentle backdrop well behind farmhouse
      [-18.5, -18.0, 1.25, 'broad'],
      [-26.0, -24.5, 1.18, 'pine'],
      [25.5, -14.2, 1.22, 'blossom'],
      // Along the winding east market road & brook valley
      [24.0, 1.8, 1.18, 'blossom'],
      [33.5, 2.8, 1.26, 'broad'],
      [40.5, 19.5, 1.24, 'broad'],
      [54.5, -14.5, 1.22, 'blossom'],
      [57.0, 14.5, 1.26, 'broad'],
      [72.5, -11.5, 1.28, 'pine'],
      [78.0, 11.8, 1.22, 'blossom'],
      // Outskirts of Oakhaven Market Square
      [105.5, 12.2, 1.28, 'broad'],
      [106.5, -7.8, 1.35, 'pine'],
      [85.5, -9.8, 1.2, 'blossom'],
      [90.5, 18.8, 1.24, 'broad'],
      // Along the winding west workshop road
      [-26.0, 19.5, 1.22, 'broad'],
      [-42.0, -5.8, 1.25, 'pine'],
      [-55.0, 10.5, 1.24, 'blossom'],
      [-68.0, -16.5, 1.28, 'pine'],
      // Outskirts of Barnaby's Timber Workshop
      [-98.5, 2.5, 1.32, 'pine'],
      [-100.5, -18.5, 1.32, 'pine'],
      [-78.5, -22.5, 1.22, 'broad'],
      // Along the north Heart-Tree trails
      [28.5, -36.0, 1.24, 'blossom'],
      [-24.5, -44.0, 1.26, 'pine'],
      [22.5, -68.0, 1.22, 'broad'],
      [-20.5, -78.0, 1.28, 'pine'],
      // Heart-Tree sanctuary northern grove framing the clearing
      [-21.5, -97.0, 1.28, 'pine'],
      [-19.8, -111.2, 1.34, 'broad'],
      [17.4, -97.5, 1.26, 'blossom'],
      [16.8, -112.5, 1.32, 'pine'],
      [-12.8, -116.5, 1.3, 'blossom'],
      [12.2, -117.0, 1.28, 'broad'],
    ];
    for (const [ax, az, sc, kind] of accents) {
      pushTree(ax, az, sc, kind, false);
    }

    // 2. Spaced-out natural GROVES clustered along outer valley borders & rolling hills
    const groveCenters: Array<[number, number, number, 'pine' | 'broad' | 'blossom']> = [
      // North-west hills
      [-96, -108, 18, 'pine'],
      [-54, -124, 16, 'broad'],
      // North-east hills
      [54, -124, 18, 'pine'],
      [96, -92, 18, 'broad'],
      [82, -58, 14, 'blossom'],
      // East border behind Market
      [126, -18, 18, 'pine'],
      [124, 24, 18, 'broad'],
      // West border behind Workshop
      [-126, -24, 18, 'pine'],
      [-124, 18, 18, 'broad'],
      // Far south sunlit rolling rim
      [-64, 58, 16, 'broad'],
      [58, 56, 16, 'blossom'],
      [4, 62, 14, 'broad'],
    ];

    for (const [gx, gz, radius, domKind] of groveCenters) {
      const treesInGrove = 7 + Math.floor(rand() * 4);
      for (let i = 0; i < treesInGrove; i++) {
        const ang = rand() * Math.PI * 2;
        const r = 2.5 + rand() * radius;
        const x = gx + Math.cos(ang) * r;
        const z = gz + Math.sin(ang) * r;
        // Never intrude deep into central flat meadows
        if (
          x > WORLD_BOUNDS.minX + 8 &&
          x < WORLD_BOUNDS.maxX - 8 &&
          z > WORLD_BOUNDS.minZ + 10 &&
          z < WORLD_BOUNDS.maxZ - 10
        ) {
          continue;
        }
        const roll = rand();
        const kind: 'pine' | 'broad' | 'blossom' =
          roll < 0.65 ? domKind : roll < 0.85 ? 'broad' : 'blossom';
        pushTree(x, z, 1.1 + rand() * 0.9, kind, true);
      }
    }

    // 3. Soft rounded hill boulders scattered sparsely along the rolling outer slopes
    for (let i = 0; i < 65 && boulderMats.length < 28; i++) {
      const x = WORLD_BOUNDS.minX - 24 + rand() * (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + 48);
      const z = WORLD_BOUNDS.minZ - 26 + rand() * (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + 52);
      if (
        x > WORLD_BOUNDS.minX + 2 &&
        x < WORLD_BOUNDS.maxX - 2 &&
        z > WORLD_BOUNDS.minZ + 2 &&
        z < WORLD_BOUNDS.maxZ - 2
      ) {
        continue;
      }
      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y + 0.35, z);
      dummy.rotation.set(rand() * 0.3, rand() * Math.PI * 2, rand() * 0.3);
      const sx = 1.6 + rand() * 2.2;
      dummy.scale.set(sx, 0.85 + rand() * 1.1, sx * (0.72 + rand() * 0.4));
      dummy.updateMatrix();
      boulderMats.push(dummy.matrix.clone());
    }

    // Build InstancedMeshes (ZERO shadow cost on distant groves to hit silky 60 FPS mobile!)
    if (pineMats.length > 0) {
      const n = pineMats.length;
      const trunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 2.2, 6);
      trunkGeo.translate(0, 1.1, 0);
      const coneLoGeo = new THREE.ConeGeometry(1.72, 2.6, 7);
      coneLoGeo.translate(0, 2.7, 0);
      const coneMidGeo = new THREE.ConeGeometry(1.36, 2.25, 7);
      coneMidGeo.translate(0, 4.15, 0);
      const coneHiGeo = new THREE.ConeGeometry(0.92, 1.85, 7);
      coneHiGeo.translate(0, 5.45, 0);

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
      const cLo = new THREE.InstancedMesh(coneLoGeo, this.pineMat, n);
      const cMid = new THREE.InstancedMesh(coneMidGeo, this.pineMat, n);
      const cHi = new THREE.InstancedMesh(coneHiGeo, this.pineMat, n);
      for (let i = 0; i < n; i++) {
        trunks.setMatrixAt(i, pineMats[i]);
        cLo.setMatrixAt(i, pineMats[i]);
        cMid.setMatrixAt(i, pineMats[i]);
        cHi.setMatrixAt(i, pineMats[i]);
      }
      trunks.instanceMatrix.needsUpdate = true;
      cLo.instanceMatrix.needsUpdate = true;
      cMid.instanceMatrix.needsUpdate = true;
      cHi.instanceMatrix.needsUpdate = true;
      this.group.add(trunks, cLo, cMid, cHi);
    }

    const addPuffyTrees = (matrices: THREE.Matrix4[], foliageMat: THREE.MeshToonMaterial) => {
      if (matrices.length === 0) return;
      const n = matrices.length;
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.2, 7);
      trunkGeo.translate(0, 1.1, 0);
      const puffGeo = new THREE.IcosahedronGeometry(1.55, 1);
      puffGeo.scale(1.18, 0.84, 1.12);
      puffGeo.translate(0, 3.3, 0);
      const sidePuffGeo = new THREE.IcosahedronGeometry(1.02, 1);
      sidePuffGeo.translate(0.95, 2.75, 0.4);

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
      const crowns = new THREE.InstancedMesh(puffGeo, foliageMat, n);
      const accentsMesh = new THREE.InstancedMesh(sidePuffGeo, foliageMat, n);
      for (let i = 0; i < n; i++) {
        trunks.setMatrixAt(i, matrices[i]);
        crowns.setMatrixAt(i, matrices[i]);
        accentsMesh.setMatrixAt(i, matrices[i]);
      }
      trunks.instanceMatrix.needsUpdate = true;
      crowns.instanceMatrix.needsUpdate = true;
      accentsMesh.instanceMatrix.needsUpdate = true;
      this.group.add(trunks, crowns, accentsMesh);
    };

    addPuffyTrees(broadMats, this.broadleafMat);
    addPuffyTrees(blossomMats, this.blossomMat);

    // Single InstancedMesh of dark soft radial blob-shadow planes under every tree
    if (treeShadowMats.length > 0) {
      const shadowInst = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(1, 1),
        getBlobShadowMaterial(),
        treeShadowMats.length
      );
      for (let i = 0; i < treeShadowMats.length; i++) {
        shadowInst.setMatrixAt(i, treeShadowMats[i]);
      }
      shadowInst.instanceMatrix.needsUpdate = true;
      this.group.add(shadowInst);
    }

    if (boulderMats.length > 0) {
      const boulderMat = createToonMaterial({
        color: '#a3a89b',
        map: getProceduralTexture('mossStone', 2, 2),
      });
      const boulders = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(1, 1),
        boulderMat,
        boulderMats.length
      );
      boulders.receiveShadow = false;
      for (let i = 0; i < boulderMats.length; i++) {
        boulders.setMatrixAt(i, boulderMats[i]);
      }
      boulders.instanceMatrix.needsUpdate = true;
      this.group.add(boulders);
    }

    setTreeColliders(treeColliders);
  }

  private buildRoadsideAndMeadowFlowers(): void {
    const rand = mulberry32(5521);
    const maxCount = 460;
    const petalCols = ['#fff8e6', '#ffe36e', '#f5887d', '#c5a4f7', '#fab8d2', '#9cdbff'];
    const stemGeo = new THREE.CylinderGeometry(0.02, 0.026, 0.28, 4);
    stemGeo.translate(0, 0.14, 0);
    const headGeo = new THREE.IcosahedronGeometry(0.115, 0);
    headGeo.scale(1.25, 0.52, 1.25);
    headGeo.translate(0, 0.29, 0);

    const stemInst = new THREE.InstancedMesh(stemGeo, createFlatToonMaterial('#5e9949'), maxCount);
    const headInst = new THREE.InstancedMesh(headGeo, createFlatToonMaterial('#ffffff'), maxCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;

    // 1. Charming clusters right beside the scenic dirt & cobblestone paths!
    for (const seg of PATH_SEGMENTS) {
      const curve = new THREE.CatmullRomCurve3(
        seg.points.map((p) => new THREE.Vector3(p.x, 0, p.z)),
        false,
        'catmullrom',
        0.45
      );
      const count = Math.floor(curve.getLength() * 1.15);
      for (let i = 0; i <= count && placed < 220; i++) {
        const t = i / Math.max(1, count);
        const p = curve.getPoint(t);
        const tan = curve.getTangent(t);
        const rx = -tan.z;
        const rz = tan.x;
        for (const side of [-1, 1]) {
          if (rand() < 0.52 || placed >= 220) continue;
          const dist = seg.width * 0.5 + 0.55 + rand() * 1.35;
          const fx = p.x + rx * side * dist;
          const fz = p.z + rz * side * dist;
          if (isInBrook(fx, fz, 0.4) || isInsideClearZone(fx, fz, 0.15)) continue;
          const y = getTerrainHeight(fx, fz);
          dummy.position.set(fx, y, fz);
          dummy.rotation.y = rand() * Math.PI * 2;
          const sc = 0.8 + rand() * 0.6;
          dummy.scale.set(sc, sc * (0.85 + rand() * 0.4), sc);
          dummy.updateMatrix();
          stemInst.setMatrixAt(placed, dummy.matrix);
          headInst.setMatrixAt(placed, dummy.matrix);
          color.set(petalCols[Math.floor(rand() * petalCols.length)]);
          headInst.setColorAt(placed, color);
          placed++;
        }
      }
    }

    // 2. Open sunlit meadow flower drifts across the valley
    for (let attempt = 0; attempt < 2600 && placed < maxCount; attempt++) {
      const x = WORLD_BOUNDS.minX + 4 + rand() * (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX - 8);
      const z = WORLD_BOUNDS.minZ + 4 + rand() * (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ - 8);
      if (isNearPath(x, z, 0.7) || isInsideClearZone(x, z, 0.35)) continue;

      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.y = rand() * Math.PI * 2;
      const sc = 0.78 + rand() * 0.68;
      dummy.scale.set(sc, sc * (0.85 + rand() * 0.45), sc);
      dummy.updateMatrix();
      stemInst.setMatrixAt(placed, dummy.matrix);
      headInst.setMatrixAt(placed, dummy.matrix);

      const colHex =
        Math.hypot(x - HEART_TREE_POS.x, z - HEART_TREE_POS.z) < 16 && rand() < 0.55
          ? rand() < 0.5
            ? '#c5a4f7'
            : '#d9fff2'
          : petalCols[Math.floor(rand() * petalCols.length)];
      color.set(colHex);
      headInst.setColorAt(placed, color);
      placed++;
    }

    stemInst.count = placed;
    headInst.count = placed;
    stemInst.instanceMatrix.needsUpdate = true;
    headInst.instanceMatrix.needsUpdate = true;
    if (headInst.instanceColor) headInst.instanceColor.needsUpdate = true;
    this.group.add(stemInst, headInst);
  }

  private buildInstancedGrass(): THREE.ShaderMaterial {
    const rand = mulberry32(3319);
    const count = 1800;
    const bladeGeo = new THREE.ConeGeometry(0.085, 0.46, 3);
    bladeGeo.translate(0, 0.23, 0);

    const grassMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uWindMult: { value: 1.0 },
        uColorA: { value: new THREE.Color(SEASON_PALETTES.spring.bladeA) },
        uColorB: { value: new THREE.Color(SEASON_PALETTES.spring.bladeB) },
        uFogColor: { value: new THREE.Color(SEASON_PALETTES.spring.fogMorning) },
        uFogDensity: { value: 0.0040 },
        uLightMult: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        uniform float uWindMult;
        varying float vH;
        varying float vFogDepth;
        void main() {
          vH = clamp(position.y / 0.46, 0.0, 1.0);
          vec4 worldBase = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec3 pos = position;
          float gust = sin(uTime * 1.7 + worldBase.x * 0.28 + worldBase.z * 0.24)
            + sin(uTime * 2.9 + worldBase.x * 0.8) * 0.25;
          float sway = gust * 0.095 * uWindMult * vH * vH;
          pos.x += sway;
          pos.z += sway * 0.45;
          vec4 mvPos = viewMatrix * modelMatrix * instanceMatrix * vec4(pos, 1.0);
          vFogDepth = -mvPos.z;
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uLightMult;
        varying float vH;
        varying float vFogDepth;
        void main() {
          vec3 col = mix(uColorA, uColorB, vH) * uLightMult;
          float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vFogDepth * vFogDepth);
          col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const inst = new THREE.InstancedMesh(bladeGeo, grassMat, count);
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let attempt = 0; attempt < 7200 && placed < count; attempt++) {
      const x = WORLD_BOUNDS.minX + 3 + rand() * (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX - 6);
      const z = WORLD_BOUNDS.minZ + 3 + rand() * (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ - 6);
      if (isNearPath(x, z, 0.5) || isInsideClearZone(x, z, 0.15)) continue;

      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.y = rand() * Math.PI * 2;
      const sc = 0.78 + rand() * 0.96;
      dummy.scale.set(sc, sc * (0.85 + rand() * 0.6), sc);
      dummy.updateMatrix();
      inst.setMatrixAt(placed++, dummy.matrix);
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
    return grassMat;
  }

  public syncUpgrades(state: GameState): void {
    this.refs.greenhouseGroup.visible = state.greenhouseUnlocked;
    const hives = this.refs.beehiveGroups;
    for (let i = 0; i < hives.length; i++) {
      hives[i].visible = i < state.beehives;
    }
    for (let i = 0; i < this.bees.length; i++) {
      this.bees[i].mesh.visible = Math.floor(i / 3) < state.beehives;
    }

    let unread = false;
    for (let i = 0; i < state.letters.length; i++) {
      if (!state.letters[i].read) {
        unread = true;
        break;
      }
    }
    this.hasUnreadMail = unread;
    this.refs.mailboxFlag.visible = unread;

    this.refs.goldenVane.visible = state.cosmetics.goldenWeathervane;
    this.houseWeathervane.visible = state.cosmetics.goldenWeathervane;
    this.isBlossomLanterns = state.cosmetics.blossomLanterns;
    this.isAuroraFireflies = state.cosmetics.auroraFireflies;

    // Heart-Tree visual restoration: physically grow leaves, blossoms & glowing roots per chapter
    const restored = Boolean(
      state.storyFlags.heart_tree_restored || state.storyFlags.mei_confession_done
    );
    const chapterStage = restored ? 6 : Math.min(6, Math.max(state.villagers.mei.chapter, state.stats.hybridsDiscovered > 0 ? 3 : state.storyFlags.heart_tree_seen ? 1 : 0));
    const leafFactor = 0.62 + (chapterStage / 6) * 0.44;
    for (let i = 0; i < this.heartLeafPuffs.length; i++) {
      const entry = this.heartLeafPuffs[i];
      const unlocked = chapterStage >= entry.minStage;
      entry.mesh.visible = unlocked || entry.minStage <= 1;
      const mult = unlocked ? leafFactor : 0.42;
      entry.mesh.scale.copy(entry.baseScale).multiplyScalar(mult);
    }
    for (let i = 0; i < this.heartBlossomClusters.length; i++) {
      const bl = this.heartBlossomClusters[i];
      const show = chapterStage >= bl.minStage && chapterStage >= 1;
      bl.mesh.visible = show;
      if (show) {
        const s = bl.baseScale * (0.65 + (chapterStage / 6) * 0.55);
        bl.mesh.scale.setScalar(s);
      }
    }
    for (let i = 0; i < this.heartGlowingRoots.length; i++) {
      this.heartGlowingRoots[i].visible = chapterStage >= i + 1 || restored;
    }
    this.heartGlowMat.emissiveIntensity = 0.45 + (chapterStage / 6) * 1.1;

    // Live farmhouse roof repaint (#32)
    if (this.farmhouseRoofMat && state.roofColor !== this.lastRoofColor) {
      this.lastRoofColor = state.roofColor;
      const pal = ROOF_PALETTES.find((p) => p.id === state.roofColor) ?? ROOF_PALETTES[0];
      this.farmhouseRoofMat.color.set(pal.hex);
    }

    // Live Sora's Stall 2x Crop of the Day chalkboard (#23)
    if (state.cropOfTheDay && state.cropOfTheDay !== this.lastCropOfTheDay) {
      this.lastCropOfTheDay = state.cropOfTheDay;
      const canvas = this.chalkboardTex.image as HTMLCanvasElement | null;
      if (canvas && canvas.getContext) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          ctx.fillStyle = '#2d3b34';
          ctx.fillRect(0, 0, W, H);
          ctx.strokeStyle = '#7e5232';
          ctx.lineWidth = 10;
          ctx.strokeRect(5, 5, W - 10, H - 10);
          ctx.fillStyle = '#ffd966';
          ctx.font = 'bold 20px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.fillText('2x TODAY!', W * 0.5, 36);
          const cropName = getCrop(state.cropOfTheDay)?.name ?? state.cropOfTheDay;
          ctx.fillStyle = '#fff5d6';
          ctx.font = 'bold 17px Georgia, serif';
          ctx.fillText(cropName.slice(0, 15), W * 0.5, 68);
          ctx.fillStyle = '#a8e0a4';
          ctx.font = 'italic 14px Georgia, serif';
          ctx.fillText("Sora's Market", W * 0.5, 96);
          this.chalkboardTex.needsUpdate = true;
        }
      }
    }

    const cropRatio = Math.min(1, state.discoveredCrops.length / 19);
    const hybridRatio = Math.min(1, state.stats.hybridsDiscovered / 5);
    this.heartMagicFactor = THREE.MathUtils.clamp(cropRatio * 0.62 + hybridRatio * 0.38, 0.18, 1.0);

    if (state.season !== this.lastSeason) {
      this.lastSeason = state.season;
      const pal = SEASON_PALETTES[state.season];
      this.groundMat.color.set(pal.ground);
      this.grassMat.uniforms.uColorA.value.set(pal.bladeA);
      this.grassMat.uniforms.uColorB.value.set(pal.bladeB);
      this.broadleafMat.color.set(pal.broadleaf);
      this.pineMat.color.set(pal.pine);
      this.blossomMat.color.set(pal.blossom);
    }
  }

  public update(
    dt: number,
    elapsed: number,
    phase: TimePhase,
    nightGlow: number,
    weather: WeatherType
  ): void {
    const pal = SEASON_PALETTES[this.lastSeason ?? 'spring'];
    const isRain = weather === 'rain';
    const isDrizzle = weather === 'drizzle';
    const isBreezy = weather === 'breezy';
    const isMist = weather === 'mist';
    const windBoost = isBreezy ? 1.88 : isRain ? 1.65 : isDrizzle ? 1.18 : isMist ? 0.72 : 1.0;

    this.grassMat.uniforms.uTime.value = elapsed;
    this.grassMat.uniforms.uWindMult.value = windBoost;
    const baseFogHex =
      phase === 'morning'
        ? pal.fogMorning
        : phase === 'golden'
        ? pal.fogGolden
        : phase === 'sunset'
        ? pal.fogSunset
        : pal.fogNight;
    this.fogColorScratch.set(baseFogHex);
    if (isRain) this.fogColorScratch.lerp(this.rainFogTint, 0.56);
    else if (isDrizzle) this.fogColorScratch.lerp(this.rainFogTint, 0.32);
    else if (isMist) this.fogColorScratch.lerp(this.mistFogTint, 0.48);
    this.grassMat.uniforms.uFogColor.value.copy(this.fogColorScratch);
    const grassFogDensity = isRain
      ? 0.0095
      : isMist
      ? 0.0115
      : isDrizzle
      ? 0.0068
      : phase === 'sunset'
      ? 0.0054
      : phase === 'golden'
      ? 0.0044
      : 0.0040;
    this.grassMat.uniforms.uFogDensity.value = Number.isFinite(grassFogDensity)
      ? THREE.MathUtils.clamp(grassFogDensity, 0, 0.02)
      : 0.0040;
    this.grassMat.uniforms.uLightMult.value =
      THREE.MathUtils.lerp(1.0, 0.54, nightGlow) * (isRain ? 0.84 : isDrizzle ? 0.92 : isMist ? 0.94 : 1.0);

    // Steadily spinning windmill sails & weathervane
    this.windmillSails.rotation.z -= dt * (0.72 * windBoost);
    if (this.refs.goldenVane.visible) {
      this.refs.goldenVane.rotation.y += dt * 1.45 * Math.min(1.5, windBoost);
      this.houseWeathervane.rotation.y -= dt * 1.2 * Math.min(1.5, windBoost);
    }

    if (this.hasUnreadMail) {
      this.refs.mailboxFlag.rotation.x = Math.sin(elapsed * 3.4) * 0.14;
    }

    for (let i = 0; i < this.windSwayNodes.length; i++) {
      const node = this.windSwayNodes[i];
      node.obj.rotation.z = Math.sin(elapsed * node.speed + node.phase) * node.ampZ * windBoost;
      node.obj.rotation.x = Math.cos(elapsed * node.speed * 0.8 + node.phase) * node.ampX * windBoost;
    }

    for (let i = 0; i < this.banners.length; i++) {
      const b = this.banners[i];
      b.obj.rotation.z = Math.sin(elapsed * b.speed + b.phase) * b.ampZ * windBoost;
      b.obj.rotation.x = Math.PI + Math.cos(elapsed * b.speed * 1.2 + b.phase) * b.ampX * windBoost;
    }

    // Subtle shimmer bob on pond & meadow brook
    this.pondWater.position.y = 0.052 + Math.sin(elapsed * 1.45) * 0.008;
    this.brookWater.position.y = 0.042 + Math.sin(elapsed * 1.85) * 0.007;
    for (let i = 0; i < this.pondRipples.length; i++) {
      const r = this.pondRipples[i];
      const cycle = (elapsed * (isRain ? 0.65 : isDrizzle ? 0.48 : 0.34) + r.userData.phase) % 1;
      const s = 0.45 + cycle * 2.4;
      r.scale.set(s, s, 1);
      (r.material as THREE.MeshBasicMaterial).opacity =
        (1 - cycle) * (isRain ? 0.58 : isDrizzle ? 0.46 : 0.36);
    }

    // Dusk/Night lanterns (pure emissive + additive halo sprites — ZERO PointLights)
    const activeBulbColor = this.isBlossomLanterns ? this.blossomLampColor : this.warmLampColor;
    const activeHaloColor = this.isBlossomLanterns ? this.blossomHaloColor : this.warmHaloColor;
    const glowAmt = Math.min(1, Math.max(0, (nightGlow - 0.06) / 0.82));
    const flicker = 0.94 + Math.sin(elapsed * 4.2) * 0.06;

    for (let i = 0; i < this.refs.lanternBulbs.length; i++) {
      this.refs.lanternBulbs[i].color
        .copy(this.lanternBulbBaseColor)
        .lerp(activeBulbColor, 0.35 + glowAmt * 0.65);
      this.refs.lanternHalos[i].color.copy(activeHaloColor);
      this.refs.lanternHalos[i].opacity = glowAmt * 0.82 * flicker;
    }

    for (let i = 0; i < this.refs.windowGlowMats.length; i++) {
      this.refs.windowGlowMats[i].emissiveIntensity = 0.14 + nightGlow * 1.6;
    }

    // Heart-Tree magic luminescence
    const pulse = 0.88 + Math.sin(elapsed * 2.0) * 0.12;
    const magic = this.heartMagicFactor * (0.45 + nightGlow * 0.95) * pulse;
    this.heartRuneMat.emissiveIntensity = 0.18 + magic * 1.25;
    this.heartGlowMat.emissiveIntensity = 0.3 + magic * 1.45;
    this.spiritLeafMat.emissiveIntensity = 0.12 + magic * 0.38;
    this.heartHaloMat.opacity = 0.18 + magic * 0.42;
    this.heartHaloMat.color.setHex(this.isAuroraFireflies ? 0x8ef5ff : 0x7ef2dc);

    for (let i = 0; i < this.spiritWisps.length; i++) {
      const w = this.spiritWisps[i];
      const a = w.angle + elapsed * w.speed;
      const lift = ((elapsed * 0.25 + w.phase) % 1) * 3.2;
      w.mesh.position.set(
        HEART_TREE_POS.x + Math.cos(a) * w.radius,
        w.heightBase + lift,
        HEART_TREE_POS.z + Math.sin(a) * w.radius
      );
      const wm = w.mesh.material as THREE.MeshBasicMaterial;
      wm.color.setHex(this.isAuroraFireflies ? 0x8ff7ff : 0xb5ffe8);
      wm.opacity = Math.sin((lift / 3.2) * Math.PI) * (0.35 + magic * 0.45);
    }

    for (let i = 0; i < this.smokePuffs.length; i++) {
      const s = this.smokePuffs[i];
      const p = (elapsed * s.speed + s.offset) % 1;
      s.mesh.position.set(
        s.baseX + Math.sin(p * 5 + s.offset * 6) * 0.36 + p * s.driftX,
        s.baseY + p * s.rise,
        s.baseZ + p * 0.28
      );
      s.mesh.scale.setScalar(0.65 + p * 1.75);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.48;
    }

    for (let i = 0; i < this.bees.length; i++) {
      const b = this.bees[i];
      if (!b.mesh.visible) continue;
      const a = elapsed * 2.8 + b.phase;
      b.mesh.position.set(
        b.centerX + Math.cos(a) * b.radius,
        b.centerY + Math.sin(a * 2.2) * 0.22,
        b.centerZ + Math.sin(a) * b.radius
      );
    }
  }

  public dispose(): void {
    this.haloTex.dispose();
    this.chalkboardTex.dispose();
    this.signTextures.forEach((t) => t.dispose());
    this.grassMat.dispose();
  }
}
