import * as THREE from 'three';
import type { GameState, SeasonId, TimePhase, WeatherType } from '../systems/types';
import {
  createFlatToonMaterial,
  createToonMaterial,
  getProceduralTexture,
} from './toonMaterials';
import {
  BEEHIVE_POSITIONS,
  BRIDGE_RECT,
  COMPOST_POS,
  FARMHOUSE_POS,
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
  WELL_POS,
  WINDMILL_POS,
  WORKSHOP_BUILDING_POS,
  WORKSHOP_INTERACT_POS,
  WORKSHOP_LUMBER_POS,
  WORLD_BOUNDS,
  ZONES,
  getTerrainHeight,
  isInsideClearZone,
  isNearPath,
  type PathSegmentDef,
  type SignpostDef,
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
  zoneLights: THREE.PointLight[];
}

interface SeasonPalette {
  ground: string;
  bladeA: string;
  bladeB: string;
  broadleaf: string;
  pine: string;
  slopeTint: string;
  fogMorning: string;
  fogGolden: string;
  fogSunset: string;
  fogNight: string;
}

const SEASON_PALETTES: Record<SeasonId, SeasonPalette> = {
  spring: {
    ground: '#8fc06d',
    bladeA: '#5f9648',
    bladeB: '#b2db74',
    broadleaf: '#68a654',
    pine: '#4a7f52',
    slopeTint: '#7ab064',
    fogMorning: '#dceee2',
    fogGolden: '#f0d4a8',
    fogSunset: '#d19082',
    fogNight: '#1e2c54',
  },
  summer: {
    ground: '#79b05c',
    bladeA: '#4e863b',
    bladeB: '#9fd164',
    broadleaf: '#549646',
    pine: '#3f7348',
    slopeTint: '#6ca355',
    fogMorning: '#d8ece0',
    fogGolden: '#f0d19e',
    fogSunset: '#cf8b7b',
    fogNight: '#1d2b52',
  },
  autumn: {
    ground: '#b8a25e',
    bladeA: '#94833e',
    bladeB: '#dbb558',
    broadleaf: '#d4823e',
    pine: '#4f7a53',
    slopeTint: '#a89254',
    fogMorning: '#e6e4d2',
    fogGolden: '#f0cda0',
    fogSunset: '#d48872',
    fogNight: '#21294a',
  },
  winter: {
    ground: '#dce7ee',
    bladeA: '#b4c9d6',
    bladeB: '#edf5fa',
    broadleaf: '#7e9ea0',
    pine: '#4e7573',
    slopeTint: '#cedbe6',
    fogMorning: '#e2edf7',
    fogGolden: '#f0decb',
    fogSunset: '#c99ba8',
    fogNight: '#223159',
  },
};

interface BeeOrbit {
  mesh: THREE.Mesh;
  center: THREE.Vector3;
  phase: number;
  radius: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  offset: number;
  base: THREE.Vector3;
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

/** Deterministic PRNG (Mulberry32) so valley layout stays crisp and reproducible. */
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

  ctx.fillStyle = '#d4ad79';
  ctx.fillRect(0, 0, W, H);
  // Subtle wood grain lines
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

  const label = title.replace("Rowan's ", '').replace("Barnaby's ", '').replace('Ancient ', '');
  ctx.fillStyle = '#3b2413';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = label.split(' ');
  if (words.length <= 2 || label.length <= 16) {
    ctx.fillText(label, W * 0.5, H * 0.5, W - 26);
  } else {
    const mid = Math.ceil(words.length / 2);
    ctx.font = 'bold 22px Georgia, serif';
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
  const samples = Math.max(18, seg.points.length * 10);

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const y = seg.surface === 'cobble' ? 0.032 : 0.025;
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
    const wobble = 1.0 + Math.sin(arcLen * 0.72 + seg.id.length) * 0.055;
    const hw = halfBase * wobble;

    positions.push(p.x - rightX * hw, y, p.z - rightZ * hw);
    positions.push(p.x + rightX * hw, y, p.z + rightZ * hw);
    normals.push(0, 1, 0, 0, 1, 0);
    const vCoord = arcLen / 2.4;
    uvs.push(0, vCoord, 1, vCoord);

    if (i < samples) {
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
  private readonly spiritLeafMat: THREE.MeshToonMaterial;
  private readonly heartRuneMat: THREE.MeshToonMaterial;
  private readonly heartGlowMat: THREE.MeshToonMaterial;
  private readonly heartHaloMat: THREE.SpriteMaterial;
  private readonly windSwayNodes: SwayNode[] = [];
  private readonly banners: SwayNode[] = [];
  private readonly windmillSails: THREE.Group;
  private readonly houseWeathervane: THREE.Mesh;
  private readonly pondWater: THREE.Mesh;
  private readonly pondRipples: THREE.Mesh[] = [];
  private readonly bees: BeeOrbit[] = [];
  private readonly smokePuffs: SmokePuff[] = [];
  private readonly spiritWisps: SpiritWisp[] = [];
  private readonly haloTex: THREE.CanvasTexture;
  private readonly signTextures: THREE.CanvasTexture[] = [];
  private readonly chalkboardTex: THREE.CanvasTexture;
  private readonly fogColorScratch = new THREE.Color('#dceee2');
  private readonly rainFogTint = new THREE.Color('#8094a3');
  private readonly warmLampColor = new THREE.Color('#ffd382');
  private readonly blossomLampColor = new THREE.Color('#ffb5d4');
  private readonly warmHaloColor = new THREE.Color('#ffbd66');
  private readonly blossomHaloColor = new THREE.Color('#ff9fc8');
  private readonly lanternBulbBaseColor = new THREE.Color('#d8cfbe');

  private lastSeason: SeasonId | null = null;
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
      map: getProceduralTexture('grass', 22, 22),
    });
    this.broadleafMat = createToonMaterial({
      color: SEASON_PALETTES.spring.broadleaf,
      map: getProceduralTexture('foliage', 2, 2),
      rimStrength: 0.22,
      rimColor: '#fff0b8',
    });
    this.pineMat = createToonMaterial({
      color: SEASON_PALETTES.spring.pine,
      map: getProceduralTexture('foliage', 1.5, 1.5),
      rimStrength: 0.16,
      rimColor: '#d9f2b8',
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

    // 1. Sculpted Valley Ground Mesh (flat 0 inside 4 zones, graceful hills around perimeter)
    this.buildTerrain();

    // 2. Paths, Plazas & Stone Aprons
    this.buildPathsAndPlazas();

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
    this.buildHomesteadFences();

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

    // 4. Zone 2 — Oakhaven Market Square
    this.marketHitMesh = this.buildMarketSquare();

    // 5. Zone 3 — Barnaby's Timber Workshop
    const { hitMesh: workshopHitMesh, smokePuffs: wsSmoke } = this.buildWorkshop(windowGlowMats);
    this.workshopHitMesh = workshopHitMesh;
    this.smokePuffs.push(...wsSmoke);

    // 6. Zone 4 — Ancient Heart-Tree & Pond + Wooden Footbridge
    this.heartTreeHitMesh = this.buildHeartTree();
    this.pondWater = this.buildPondAndBridge();

    // 7. Wooden Signposts
    for (const def of SIGNPOSTS) {
      this.buildSignpost(def);
    }

    // 8. Warm Dusk Lanterns (all 20) + 4 curated zone PointLights
    const lanternBulbs: THREE.MeshBasicMaterial[] = [];
    const lanternHalos: THREE.SpriteMaterial[] = [];
    for (const l of LANTERN_POSITIONS) {
      const built = this.buildLantern(new THREE.Vector3(l.x, getTerrainHeight(l.x, l.z), l.z));
      lanternBulbs.push(built.bulbMat);
      lanternHalos.push(built.haloMat);
    }
    const zoneLightCoords: Array<[number, number, number, number]> = [
      [0, 3.1, 4.6, 15],
      [MARKET_PLAZA_CENTER.x, 3.3, MARKET_PLAZA_CENTER.z - 0.5, 16],
      [WORKSHOP_INTERACT_POS.x, 3.2, WORKSHOP_INTERACT_POS.z, 15],
      [HEART_TREE_INTERACT_POS.x, 3.8, HEART_TREE_INTERACT_POS.z - 0.6, 17],
    ];
    const zoneLights = zoneLightCoords.map(([x, y, z, dist]) => {
      const pl = new THREE.PointLight('#ffd382', 0, dist, 1.5);
      pl.position.set(x, y, z);
      this.group.add(pl);
      return pl;
    });

    // 9. Living Ghibli Flora: Hero Swaying Trees, Perimeter Forest Ring, Cliff Boulders, Wildflowers & Grass
    this.buildHeroTrees();
    this.buildPerimeterForestAndBoulders();
    this.buildWildflowers();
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
      zoneLights,
    };
  }

  private buildTerrain(): void {
    const width = 132;
    const depth = 132;
    const segX = 72;
    const segZ = 72;
    const centerZ = -10;

    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const cCore = new THREE.Color('#ffffff');
    const cSlope = new THREE.Color('#e2ebd1');
    const cRidge = new THREE.Color('#b8cfa8');
    const cPondEdge = new THREE.Color('#9db58d');
    const cTmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i);
      const wz = pos.getZ(i) + centerZ;
      const wy = getTerrainHeight(wx, wz);
      pos.setY(i, wy);

      // Subtle painterly vertex color grading
      const slopeT = Math.min(1, wy / 5.5);
      cTmp.copy(cCore).lerp(cSlope, slopeT * 0.65).lerp(cRidge, Math.pow(slopeT, 1.8) * 0.55);

      const pondDist = Math.hypot(wx - POND_POS.x, wz - POND_POS.z);
      if (pondDist < POND_RADIUS + 3.2) {
        const pt = 1 - Math.max(0, (pondDist - POND_RADIUS) / 3.2);
        cTmp.lerp(cPondEdge, Math.min(1, pt * 0.55));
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
    ground.receiveShadow = true;
    this.group.add(ground);

    // Subtle earthen skirt beneath outer edges to seal camera extremes
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(78, 66, 6, 32, 1, true),
      createToonMaterial({
        color: '#6f5942',
        map: getProceduralTexture('dirt', 12, 1),
        side: THREE.DoubleSide,
      })
    );
    skirt.position.set(0, -3.2, centerZ);
    this.group.add(skirt);
  }

  private buildPathsAndPlazas(): void {
    const cobbleTex = getProceduralTexture('cobble', 1, 1);
    const dirtTex = getProceduralTexture('dirt', 1, 1);

    const cobblePathMat = createToonMaterial({
      color: '#f2eadc',
      map: cobbleTex,
    });
    cobblePathMat.polygonOffset = true;
    cobblePathMat.polygonOffsetFactor = -1;
    cobblePathMat.polygonOffsetUnits = -2;

    const dirtPathMat = createToonMaterial({
      color: '#e8d4b4',
      map: dirtTex,
    });
    dirtPathMat.polygonOffset = true;
    dirtPathMat.polygonOffsetFactor = -1;
    dirtPathMat.polygonOffsetUnits = -2;

    for (const seg of PATH_SEGMENTS) {
      const geo = buildPathRibbonGeometry(seg);
      const mesh = new THREE.Mesh(geo, seg.surface === 'cobble' ? cobblePathMat : dirtPathMat);
      mesh.receiveShadow = true;
      this.group.add(mesh);
    }

    // Scattered curb stones edging cobblestone lanes (single InstancedMesh)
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
      const count = Math.floor(curve.getLength() * 0.95);
      for (let i = 0; i <= count; i++) {
        const t = i / Math.max(1, count);
        const p = curve.getPoint(t);
        const tan = curve.getTangent(t);
        const rx = -tan.z;
        const rz = tan.x;
        for (const side of [-1, 1]) {
          if (rand() < 0.32) continue;
          const dist = seg.width * 0.5 + 0.1 + (rand() - 0.5) * 0.14;
          const ex = p.x + rx * side * dist;
          const ez = p.z + rz * side * dist;
          if (Math.hypot(ex - MARKET_PLAZA_CENTER.x, ez - MARKET_PLAZA_CENTER.z) < MARKET_PLAZA_RADIUS - 0.3) {
            continue;
          }
          edgeStones.push({
            x: ex,
            z: ez,
            sx: 0.22 + rand() * 0.18,
            sz: 0.18 + rand() * 0.16,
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
      curbInst.receiveShadow = true;
      const dummy = new THREE.Object3D();
      edgeStones.forEach((st, i) => {
        dummy.position.set(st.x, 0.03, st.z);
        dummy.rotation.set(0, st.ry, 0);
        dummy.scale.set(st.sx, 0.75, st.sz);
        dummy.updateMatrix();
        curbInst.setMatrixAt(i, dummy.matrix);
      });
      curbInst.instanceMatrix.needsUpdate = true;
      this.group.add(curbInst);
    }

    // Warm stone patio apron around Rowan's 4x4 raised garden beds
    const apronMat = createToonMaterial({
      color: '#e5dac4',
      map: getProceduralTexture('cobble', 3.5, 3.5),
    });
    apronMat.polygonOffset = true;
    apronMat.polygonOffsetFactor = -1;
    apronMat.polygonOffsetUnits = -1;
    const apron = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.05, 9.2), apronMat);
    apron.position.set(GARDEN_ORIGIN.x, 0.006, GARDEN_ORIGIN.z);
    apron.receiveShadow = true;
    this.group.add(apron);

    // Connecting cobble walk from garden apron north to farmhouse porch & south to road
    const porchWalk = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.05, 2.2), apronMat);
    porchWalk.position.set(0, 0.01, -5.6);
    porchWalk.receiveShadow = true;
    this.group.add(porchWalk);

    // Oakhaven Market Square cobblestone plaza + stone rim ring
    const plazaMat = createToonMaterial({
      color: '#efe5d1',
      map: getProceduralTexture('cobble', 5, 5),
    });
    plazaMat.polygonOffset = true;
    plazaMat.polygonOffsetFactor = -1;
    plazaMat.polygonOffsetUnits = -2;
    const plaza = new THREE.Mesh(
      new THREE.CylinderGeometry(MARKET_PLAZA_RADIUS, MARKET_PLAZA_RADIUS + 0.35, 0.06, 28),
      plazaMat
    );
    plaza.position.set(MARKET_PLAZA_CENTER.x, 0.012, MARKET_PLAZA_CENTER.z);
    plaza.receiveShadow = true;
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
    plazaRim.receiveShadow = true;
    this.group.add(plazaRim);

    // Packed dirt clearing yard for Barnaby's Timber Workshop
    const wsYardMat = createToonMaterial({
      color: '#d9c098',
      map: getProceduralTexture('dirt', 4.5, 4.5),
    });
    wsYardMat.polygonOffset = true;
    wsYardMat.polygonOffsetFactor = -1;
    wsYardMat.polygonOffsetUnits = -1;
    const wsYard = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.6, 0.04, 24), wsYardMat);
    wsYard.position.set(ZONES.workshop.center.x, 0.008, ZONES.workshop.center.z - 0.6);
    wsYard.receiveShadow = true;
    this.group.add(wsYard);

    // Mossy stone sanctuary apron around the Ancient Heart-Tree & shrine anchor
    const shrineFloorMat = createToonMaterial({
      color: '#d0d1c5',
      map: getProceduralTexture('mossStone', 4, 4),
    });
    shrineFloorMat.polygonOffset = true;
    shrineFloorMat.polygonOffsetFactor = -1;
    shrineFloorMat.polygonOffsetUnits = -2;
    const shrineFloor = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.8, 0.06, 22), shrineFloorMat);
    shrineFloor.position.set(HEART_TREE_INTERACT_POS.x, 0.012, HEART_TREE_INTERACT_POS.z - 1.5);
    shrineFloor.receiveShadow = true;
    this.group.add(shrineFloor);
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
      color: '#faf1df',
      map: getProceduralTexture('plaster', 2, 1),
      rimStrength: 0.16,
      rimColor: '#ffe7bd',
    });
    const timberMat = createToonMaterial({
      color: '#8f5e39',
      map: getProceduralTexture('timber', 1, 2),
    });
    const roofMat = createToonMaterial({
      color: '#d66d4f',
      map: getProceduralTexture('roofTile', 4, 2.5),
      rimStrength: 0.22,
      rimColor: '#ffd4a3',
    });

    // Foundation (kept comfortably within collider halfW 3.55, halfD 2.35)
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.9, 0.48, 4.45), stoneMat);
    base.position.y = 0.24;
    base.castShadow = true;
    base.receiveShadow = true;
    house.add(base);

    // Cream lime-plaster cottage walls
    const walls = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.85, 3.9), plasterMat);
    walls.position.y = 1.9;
    walls.castShadow = true;
    walls.receiveShadow = true;
    house.add(walls);

    // Horizontal & corner weathered timber beams
    for (const sx of [-3.18, 3.18]) {
      for (const sz of [-1.92, 1.92]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.92, 0.24), timberMat);
        beam.position.set(sx, 1.9, sz);
        beam.castShadow = true;
        house.add(beam);
      }
    }
    const crossBeamFront = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.18, 0.18), timberMat);
    crossBeamFront.position.set(0, 3.22, 1.96);
    house.add(crossBeamFront);
    const crossBeamMid = new THREE.Mesh(new THREE.BoxGeometry(6.55, 0.15, 0.12), timberMat);
    crossBeamMid.position.set(0, 0.56, 1.96);
    house.add(crossBeamMid);

    // Pitched terracotta shingled roof
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.1, 2.45, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.16, 1.0, 0.84);
    roof.position.y = 4.32;
    roof.castShadow = true;
    roof.receiveShadow = true;
    house.add(roof);

    // Decorative roof ridge crest
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.24), timberMat);
    ridgeBeam.position.set(0, 5.42, 0);
    house.add(ridgeBeam);

    // Small golden weathervane crest on farmhouse peak (matches prestige cosmetic)
    const weathervane = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      createFlatToonMaterial('#ffd966', {
        emissive: '#ffbb38',
        emissiveIntensity: 0.42,
      })
    );
    weathervane.position.set(-1.05, 5.88, 0);
    weathervane.visible = false;
    house.add(weathervane);

    // Stone & brick chimney (smoke puffs parented directly inside house group!)
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.82, 2.25, 0.82),
      createToonMaterial({ color: '#b87662', map: getProceduralTexture('mossStone', 1, 2) })
    );
    chimney.position.set(2.22, 4.25, 0.45);
    chimney.castShadow = true;
    house.add(chimney);
    const chimneyCap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 0.98), stoneMat);
    chimneyCap.position.set(2.22, 5.42, 0.45);
    house.add(chimneyCap);

    // Porch wooden deck apron + steps (south side facing garden beds)
    const porchDeck = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.18, 1.1),
      createToonMaterial({ color: '#b58454', map: getProceduralTexture('timber', 2, 1) })
    );
    porchDeck.position.set(0, 0.18, 2.38);
    porchDeck.receiveShadow = true;
    porchDeck.castShadow = true;
    house.add(porchDeck);
    const step = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.12, 0.45),
      createToonMaterial({ color: '#a87849', map: getProceduralTexture('timber', 1.5, 0.5) })
    );
    step.position.set(0, 0.06, 3.04);
    step.receiveShadow = true;
    house.add(step);

    // Cozy arched front door & brass knob
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.78, 0.16), timberMat);
    door.position.set(0, 1.38, 1.96);
    house.add(door);
    const doorTop = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.16, 12, 1, false, 0, Math.PI), timberMat);
    doorTop.rotation.z = Math.PI / 2;
    doorTop.rotation.y = Math.PI / 2;
    doorTop.position.set(0, 2.25, 1.96);
    house.add(doorTop);
    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.065, 8, 6),
      createFlatToonMaterial('#f5ca56')
    );
    knob.position.set(0.32, 1.32, 2.07);
    house.add(knob);

    // Porch awning & support posts
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.16, 1.25), roofMat);
    awning.position.set(0, 2.52, 2.38);
    awning.rotation.x = 0.24;
    awning.castShadow = true;
    house.add(awning);
    for (const px of [-1.05, 1.05]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.14), timberMat);
      post.position.set(px, 1.36, 2.75);
      post.castShadow = true;
      house.add(post);
    }

    // Glowing dusk/night windows + flower boxes
    const winMat = createFlatToonMaterial('#ffe9b5', {
      emissive: '#ffbc54',
      emissiveIntensity: 0.16,
    });
    windowGlowMats.push(winMat);
    const bloomCols = ['#f58ba6', '#ffe073', '#b894f2'];
    for (const wx of [-1.92, 1.92]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.12, 0.14), timberMat);
      frame.position.set(wx, 1.92, 1.95);
      house.add(frame);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.86, 0.16), winMat);
      pane.position.set(wx, 1.92, 1.96);
      house.add(pane);
      // Window cross mullions
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.88, 0.18), timberMat);
      mullV.position.set(wx, 1.92, 1.97);
      const mullH = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.06, 0.18), timberMat);
      mullH.position.set(wx, 1.92, 1.97);
      house.add(mullV, mullH);

      // Flower box beneath window
      const fbox = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.25, 0.34), timberMat);
      fbox.position.set(wx, 1.24, 2.08);
      house.add(fbox);
      const bush = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.26), this.broadleafMat);
      bush.position.set(wx, 1.4, 2.08);
      house.add(bush);
      for (let i = -1; i <= 1; i++) {
        const bl = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 7, 5),
          createFlatToonMaterial(bloomCols[i + 1])
        );
        bl.position.set(wx + i * 0.32, 1.49, 2.1);
        house.add(bl);
      }
    }

    // Small gable dormer window on front roof
    const dormerFrame = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 0.65), plasterMat);
    dormerFrame.position.set(-1.1, 4.1, 1.55);
    house.add(dormerFrame);
    const dormerPane = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.7), winMat);
    dormerPane.position.set(-1.1, 4.1, 1.58);
    house.add(dormerPane);
    const dormerRoof = new THREE.Mesh(new THREE.ConeGeometry(0.92, 0.55, 4), roofMat);
    dormerRoof.rotation.y = Math.PI / 4;
    dormerRoof.position.set(-1.1, 4.78, 1.56);
    house.add(dormerRoof);

    // Chimney smoke puffs parented cleanly INSIDE the farmhouse group!
    const smokeGeo = new THREE.SphereGeometry(0.28, 8, 6);
    const smokePuffs: SmokePuff[] = [];
    const localTop = new THREE.Vector3(2.22, 5.58, 0.45);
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
      m.position.copy(localTop);
      house.add(m);
      smokePuffs.push({
        mesh: m,
        offset: i / 6,
        base: localTop.clone(),
        rise: 3.4,
        driftX: 1.05,
        speed: 0.21,
      });
    }

    return { houseGroup: house, smokePuffs, weathervane };
  }

  private buildWindmill(): { group: THREE.Group; sails: THREE.Group; goldenVane: THREE.Mesh } {
    const g = new THREE.Group();
    g.name = 'homestead_windmill';

    const baseStone = new THREE.Mesh(
      new THREE.CylinderGeometry(1.52, 1.68, 1.1, 10),
      createToonMaterial({ color: '#b9b2a1', map: getProceduralTexture('mossStone', 3, 1) })
    );
    baseStone.position.y = 0.55;
    baseStone.castShadow = true;
    baseStone.receiveShadow = true;
    g.add(baseStone);

    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.98, 1.48, 4.6, 10),
      createToonMaterial({
        color: '#f2e6cf',
        map: getProceduralTexture('plaster', 2, 2),
        rimStrength: 0.16,
      })
    );
    tower.position.y = 3.2;
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(1.16, 1.16, 0.24, 10),
      createToonMaterial({ color: '#7d5030', map: getProceduralTexture('timber', 2, 0.5) })
    );
    collar.position.y = 5.45;
    g.add(collar);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.42, 1.65, 10),
      createToonMaterial({
        color: '#ba6247',
        map: getProceduralTexture('roofTile', 3, 1.5),
        rimStrength: 0.2,
      })
    );
    roof.position.y = 6.32;
    roof.castShadow = true;
    g.add(roof);

    // Golden Weathervane prestige cosmetic
    const goldenVane = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32, 0),
      createFlatToonMaterial('#ffd966', {
        emissive: '#ffbc38',
        emissiveIntensity: 0.55,
      })
    );
    goldenVane.position.y = 7.45;
    goldenVane.visible = false;
    g.add(goldenVane);

    // Rotating cloth sails
    const sails = new THREE.Group();
    sails.position.set(0, 4.85, 1.28);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.45, 8),
      createToonMaterial({ color: '#6b4226', map: getProceduralTexture('timber', 1, 1) })
    );
    hub.rotation.x = Math.PI / 2;
    sails.add(hub);

    const sparMat = createToonMaterial({ color: '#7d4f2e', map: getProceduralTexture('timber', 1, 2) });
    const clothMat = createFlatToonMaterial('#fbf3e2', { side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.25, 0.08), sparMat);
      spar.position.y = 1.62;
      arm.add(spar);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.84, 2.45, 0.035), clothMat);
      cloth.position.set(0.45, 1.85, 0.04);
      cloth.castShadow = true;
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
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.9, 0.82, 12), stoneMat);
    stone.position.y = 0.41;
    stone.castShadow = true;
    stone.receiveShadow = true;
    wg.add(stone);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.12, 6, 12), stoneMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.82;
    wg.add(rim);

    const wellWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.64, 12),
      createFlatToonMaterial('#53b4c4')
    );
    wellWater.rotation.x = -Math.PI / 2;
    wellWater.position.y = 0.72;
    wg.add(wellWater);

    const wood = createToonMaterial({ color: '#7e5030', map: getProceduralTexture('timber', 1, 1.5) });
    for (const sx of [-0.68, 0.68]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.48, 0.11), wood);
      p.position.set(sx, 1.38, 0);
      p.castShadow = true;
      wg.add(p);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.38, 6), wood);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.68;
    wg.add(bar);

    const rope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.56, 5),
      createFlatToonMaterial('#d4b886')
    );
    rope.position.y = 1.4;
    wg.add(rope);

    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.24, 8), wood);
    bucket.position.y = 1.06;
    wg.add(bucket);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.18, 0.78, 4),
      createToonMaterial({ color: '#a85a40', map: getProceduralTexture('roofTile', 2, 1.5) })
    );
    roof.position.y = 2.38;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    wg.add(roof);

    this.group.add(wg);
  }

  private buildCompostBin(pos: THREE.Vector3): void {
    const cg = new THREE.Group();
    cg.name = 'compost_bin';
    cg.position.copy(pos);

    const binMat = createToonMaterial({
      color: '#91603b',
      map: getProceduralTexture('timber', 1.5, 1),
    });
    const bin = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.7, 0.9), binMat);
    bin.position.y = 0.35;
    bin.castShadow = true;
    bin.receiveShadow = true;
    cg.add(bin);

    const mulch = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 9, 6),
      createToonMaterial({ color: '#543521', map: getProceduralTexture('soilWet', 1, 1) })
    );
    mulch.scale.set(1.1, 0.32, 0.85);
    mulch.position.y = 0.68;
    cg.add(mulch);

    this.group.add(cg);
  }

  private buildMailbox(): { mailboxGroup: THREE.Group; hitMesh: THREE.Mesh; flag: THREE.Group } {
    const mg = new THREE.Group();
    mg.name = 'homestead_mailbox';
    mg.position.set(MAILBOX_POS.x, 0, MAILBOX_POS.z);

    const wood = createToonMaterial({ color: '#8f5d38', map: getProceduralTexture('timber', 1, 1.5) });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.08, 0.14), wood);
    post.position.y = 0.54;
    post.castShadow = true;
    mg.add(post);

    const boxMat = createFlatToonMaterial('#5b82a8', { rimStrength: 0.2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.26, 0.6), boxMat);
    body.position.y = 1.16;
    body.castShadow = true;
    mg.add(body);

    const arch = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.6, 10), boxMat);
    arch.rotation.x = Math.PI / 2;
    arch.position.y = 1.29;
    arch.castShadow = true;
    mg.add(arch);

    // Unread indicator flag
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

  private buildHomesteadFences(): void {
    const wood = createToonMaterial({ color: '#b5885d', map: getProceduralTexture('timber', 2, 0.5) });
    const postGeo = new THREE.BoxGeometry(0.15, 0.88, 0.15);
    const railGeo = new THREE.BoxGeometry(2.1, 0.1, 0.08);
    const addSegment = (x: number, z: number, rotY = 0) => {
      const seg = new THREE.Group();
      seg.position.set(x, 0, z);
      seg.rotation.y = rotY;
      const p1 = new THREE.Mesh(postGeo, wood);
      p1.position.set(-1.0, 0.44, 0);
      p1.castShadow = true;
      const p2 = p1.clone();
      p2.position.x = 1.0;
      const r1 = new THREE.Mesh(railGeo, wood);
      r1.position.y = 0.64;
      const r2 = r1.clone();
      r2.position.y = 0.36;
      seg.add(p1, p2, r1, r2);
      this.group.add(seg);
    };
    addSegment(-3.6, -4.85, 0);
    addSegment(3.6, -4.85, 0);
    addSegment(-3.6, 5.05, 0);
  }

  private buildGreenhouse(): THREE.Group {
    const gg = new THREE.Group();
    gg.name = 'glass_greenhouse';
    // Precisely spans row 0 of 4x4 grid (GRID_OFFSET = -3.075, GRID_SPACING = 2.05)
    gg.position.set(GARDEN_ORIGIN.x, 0, GRID_OFFSET);

    const frameMat = createFlatToonMaterial('#f2eee3', { rimStrength: 0.18 });
    const glassMat = createFlatToonMaterial('#c9f0ff', {
      transparent: true,
      opacity: 0.25,
      side: THREE.DoubleSide,
    });
    glassMat.depthWrite = false;

    const w = GRID_SPACING * 4 + 0.25; // 8.45m
    const d = GRID_SPACING + 0.2;      // 2.25m
    const h = 2.2;

    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat);
    glassBox.position.y = h * 0.5;
    gg.add(glassBox);

    // Pitched glass gable roof
    const gableHalfW = d * 0.55;
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.06, gableHalfW * 1.15), glassMat);
      panel.position.set(0, h + 0.36, side * (d * 0.25));
      panel.rotation.x = side * 0.56;
      gg.add(panel);
    }

    // Timber/iron frame ribs
    for (const px of [-w / 2, -w / 4, 0, w / 4, w / 2]) {
      for (const pz of [-d / 2, d / 2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.09, h, 0.09), frameMat);
        post.position.set(px, h * 0.5, pz);
        post.castShadow = true;
        gg.add(post);
      }
      // Subtle rafter arch bar
      for (const side of [-1, 1]) {
        const raf = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, gableHalfW * 1.16), frameMat);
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
    stand.castShadow = true;
    bg.add(stand);

    const skepMat = createFlatToonMaterial('#ebbc5b', { rimStrength: 0.2 });
    const skep = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 0.58, 10), skepMat);
    skep.position.y = 0.65;
    skep.castShadow = true;
    bg.add(skep);

    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 9, 6), skepMat);
    cap.scale.set(1, 0.6, 1);
    cap.position.y = 0.94;
    bg.add(cap);

    const beeGeo = new THREE.SphereGeometry(0.048, 5, 4);
    const beeMat = new THREE.MeshBasicMaterial({ color: '#ffe047' });
    for (let i = 0; i < 3; i++) {
      const bee = new THREE.Mesh(beeGeo, beeMat);
      this.group.add(bee);
      this.bees.push({
        mesh: bee,
        center: new THREE.Vector3(pos.x, 1.08, pos.z),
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

    // --- Sora's Main Seed & Produce Stall ---
    const sg = new THREE.Group();
    sg.name = 'sora_market_stall';
    sg.position.set(MARKET_STALL_POS.x, 0, MARKET_STALL_POS.z);

    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.96, 1.38), woodMat);
    counter.position.y = 0.48;
    counter.castShadow = true;
    counter.receiveShadow = true;
    sg.add(counter);

    // Corner posts
    for (const sx of [-1.62, 1.62]) {
      for (const sz of [-0.62, 0.62]) {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, sz < 0 ? 2.55 : 2.15, 0.14),
          darkWoodMat
        );
        post.position.set(sx, sz < 0 ? 1.28 : 1.08, sz);
        post.castShadow = true;
        sg.add(post);
      }
    }

    // Back slat board
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(3.25, 1.55, 0.12), woodMat);
    backWall.position.set(0, 1.65, -0.62);
    backWall.castShadow = true;
    sg.add(backWall);

    // Hanging dried herb bundles
    const herbCols = ['#6ea858', '#85b35e', '#b395c9'];
    for (let i = -1; i <= 1; i++) {
      const herb = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.36, 6),
        createFlatToonMaterial(herbCols[i + 1])
      );
      herb.rotation.x = Math.PI;
      herb.position.set(i * 0.72, 2.08, 0.56);
      sg.add(herb);
    }

    // Striped coral & cream awning
    const stripeCount = 8;
    const stripeW = 3.75 / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(stripeW + 0.01, 0.1, 2.05),
        createFlatToonMaterial(i % 2 === 0 ? '#de6b60' : '#fff5e4', { rimStrength: 0.15 })
      );
      stripe.position.set(-1.875 + stripeW * (i + 0.5), 2.38, 0.15);
      stripe.rotation.x = 0.24;
      stripe.castShadow = true;
      sg.add(stripe);
    }

    // Crates overflowing with vibrant produce
    const produceSets: Array<{ x: number; colors: string[] }> = [
      { x: -1.05, colors: ['#eb8334', '#f2a13f'] },
      { x: -0.35, colors: ['#db4252', '#f06270'] },
      { x: 0.35, colors: ['#f5c94c', '#ffe275'] },
      { x: 1.05, colors: ['#78c758', '#9be06e'] },
    ];
    for (const p of produceSets) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.48), darkWoodMat);
      crate.position.set(p.x, 1.04, 0.22);
      sg.add(crate);
      for (let j = 0; j < 3; j++) {
        const fruit = new THREE.Mesh(
          new THREE.SphereGeometry(0.115, 7, 6),
          createFlatToonMaterial(p.colors[j % p.colors.length])
        );
        fruit.position.set(p.x + (j - 1) * 0.14, 1.18 + (j === 1 ? 0.08 : 0), 0.22 + (j === 1 ? -0.06 : 0.06));
        sg.add(fruit);
      }
    }

    // Painted chalkboard sign on counter side
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.65, 0.08),
      createToonMaterial({ color: '#ffffff', map: this.chalkboardTex })
    );
    board.position.set(-2.12, 0.62, 0.72);
    board.rotation.y = 0.42;
    board.rotation.x = -0.18;
    board.castShadow = true;
    sg.add(board);

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 2.7, 2.3),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.3;
    hitMesh.userData = { type: 'market' };
    sg.add(hitMesh);
    this.group.add(sg);

    // --- Side Decorative Stalls ---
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

    // Barrels & flower planters around plaza perimeter
    const barrelMat = createToonMaterial({ color: '#8f5d38', map: getProceduralTexture('timber', 1, 1) });
    const hoopMat = createFlatToonMaterial('#505459');
    const barrelSpots: Array<[number, number]> = [
      [29.2, -3.2],
      [29.7, -2.5],
      [23.2, -4.1],
      [30.6, 2.6],
    ];
    for (const [bx, bz] of barrelSpots) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 0.72, 10), barrelMat);
      br.position.set(bx, 0.36, bz);
      br.castShadow = true;
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.295, 0.024, 5, 10), hoopMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(bx, 0.56, bz);
      this.group.add(br, hoop);
    }

    // Gently fluttering festival pennant banners strung across plaza sides
    const bannerCols = ['#eb6e63', '#f5c75d', '#6cb8a4', '#f7b2c7', '#7fa8e8'];
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const bx = THREE.MathUtils.lerp(22.4, 30.8, t);
      const bz = -0.75 + Math.sin(t * Math.PI) * 0.4;
      const by = 2.95 - Math.sin(t * Math.PI) * 0.48;
      const pennant = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.4, 3),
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
    counter.castShadow = true;
    counter.receiveShadow = true;
    g.add(counter);

    for (const sx of [-1.02, 1.02]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.05, 0.11), darkWoodMat);
      p.position.set(sx, 1.02, -0.44);
      p.castShadow = true;
      g.add(p);
    }
    for (let i = 0; i < 6; i++) {
      const sw = 2.4 / 6;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(sw + 0.01, 0.09, 1.48),
        createFlatToonMaterial(i % 2 === 0 ? stripeA : stripeB)
      );
      stripe.position.set(-1.2 + sw * (i + 0.5), 2.08, 0.08);
      stripe.rotation.x = 0.22;
      stripe.castShadow = true;
      g.add(stripe);
    }
    // Flower pots on counter
    for (let i = -1; i <= 1; i++) {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.1, 0.2, 7),
        createFlatToonMaterial('#c47452')
      );
      pot.position.set(i * 0.55, 0.98, 0.1);
      const bloom = new THREE.Mesh(
        new THREE.SphereGeometry(0.14, 7, 5),
        createFlatToonMaterial(i === 0 ? '#f7b2c7' : i < 0 ? '#ffe073' : '#c09ef2')
      );
      bloom.position.set(i * 0.55, 1.14, 0.1);
      g.add(pot, bloom);
    }
    this.group.add(g);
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

    // Stone foundation
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.45, 4.7), stoneMat);
    base.position.y = 0.22;
    base.castShadow = true;
    base.receiveShadow = true;
    wg.add(base);

    // Timber-framed main hall
    const walls = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.8, 3.6), timberMat);
    walls.position.set(0, 1.85, -0.4);
    walls.castShadow = true;
    walls.receiveShadow = true;
    wg.add(walls);

    // Heavy structural corner posts
    for (const sx of [-2.98, 2.98]) {
      for (const sz of [-2.18, 1.4]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.9, 0.26), darkBeamMat);
        b.position.set(sx, 1.85, sz);
        b.castShadow = true;
        wg.add(b);
      }
    }

    // Main pitched shingle roof extending over open porch!
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.15, 2.35, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.16, 1.0, 0.98);
    roof.position.set(0, 4.18, 0.25);
    roof.castShadow = true;
    roof.receiveShadow = true;
    wg.add(roof);

    // Open porch timber deck & support posts facing south (+Z)
    const porch = new THREE.Mesh(
      new THREE.BoxGeometry(6.3, 0.18, 2.4),
      createToonMaterial({ color: '#ab7b4f', map: getProceduralTexture('timber', 3, 1.5) })
    );
    porch.position.set(0, 0.14, 2.5);
    porch.receiveShadow = true;
    wg.add(porch);
    for (const px of [-2.75, 2.75]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.85, 0.2), darkBeamMat);
      post.position.set(px, 1.58, 3.3);
      post.castShadow = true;
      wg.add(post);
    }

    // Warm workshop window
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

    // Workshop double doors
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.0, 0.14), darkBeamMat);
    door.position.set(-1.15, 1.42, 1.43);
    wg.add(door);

    // Sturdy Carpenter's Workbench on open porch (near WORKSHOP_INTERACT_POS)
    const bench = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.16, 0.92), timberMat);
    bench.position.set(0.85, 0.96, 2.78);
    bench.castShadow = true;
    wg.add(bench);
    for (const lx of [-0.15, 1.85]) {
      for (const lz of [2.42, 3.12]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.86, 0.14), darkBeamMat);
        leg.position.set(lx, 0.48, lz);
        wg.add(leg);
      }
    }
    // Mallet & coiled copper sprinkler pipes on workbench
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 7, 14), copperMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.set(0.35, 1.08, 2.78);
    wg.add(coil);
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), copperMat);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(1.3, 1.08, 2.7);
    wg.add(pipe);

    // Iron anvil beside porch
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.34), ironMat);
    anvilBase.position.set(-1.55, 0.4, 2.85);
    const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.18, 0.32), ironMat);
    anvilTop.position.set(-1.55, 0.64, 2.85);
    anvilTop.castShadow = true;
    wg.add(anvilBase, anvilTop);

    // Hanging tools (saw & hammer silhouette) on front wall
    const sawBlade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 0.04), createFlatToonMaterial('#b8c4cc'));
    sawBlade.position.set(0.15, 2.15, 1.48);
    sawBlade.rotation.z = 0.28;
    const sawHandle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.06), darkBeamMat);
    sawHandle.position.set(-0.22, 2.04, 1.49);
    wg.add(sawBlade, sawHandle);

    // Forge chimney + gentle smoke puffs parented inside workshop group
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.1, 0.76), stoneMat);
    chimney.position.set(-2.2, 4.15, -0.5);
    chimney.castShadow = true;
    wg.add(chimney);

    const smokePuffs: SmokePuff[] = [];
    const smokeGeo = new THREE.SphereGeometry(0.24, 7, 6);
    const smokeBase = new THREE.Vector3(-2.2, 5.3, -0.5);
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
      m.position.copy(smokeBase);
      wg.add(m);
      smokePuffs.push({
        mesh: m,
        offset: i / 4,
        base: smokeBase.clone(),
        rise: 2.8,
        driftX: 0.85,
        speed: 0.19,
      });
    }

    // Interactive raycast box spanning porch & workbench
    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(6.6, 3.8, 5.4),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(0, 1.9, 1.1);
    hitMesh.userData = { type: 'workshop' };
    wg.add(hitMesh);
    this.group.add(wg);

    // Timber lumber stacks at WORKSHOP_LUMBER_POS
    const lg = new THREE.Group();
    lg.name = 'workshop_lumber_stack';
    lg.position.set(WORKSHOP_LUMBER_POS.x, 0, WORKSHOP_LUMBER_POS.z);
    const logMat = createToonMaterial({ color: '#8a5d3b', map: getProceduralTexture('bark', 1, 2) });
    for (let row = 0; row < 3; row++) {
      const n = 4 - row;
      for (let i = 0; i < n; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 2.5, 8), logMat);
        log.rotation.x = Math.PI / 2;
        log.position.set((i - (n - 1) * 0.5) * 0.46, 0.22 + row * 0.36, 0);
        log.castShadow = true;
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
      rimStrength: 0.2,
      rimColor: '#c9ffe0',
    });

    // Massive gnarled tapering trunk
    const trunkLower = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 2.25, 4.2, 12), barkMat);
    trunkLower.position.y = 2.05;
    trunkLower.castShadow = true;
    trunkLower.receiveShadow = true;
    hg.add(trunkLower);

    const trunkUpper = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.5, 3.8, 10), barkMat);
    trunkUpper.position.set(0.15, 5.2, -0.1);
    trunkUpper.rotation.z = -0.06;
    trunkUpper.castShadow = true;
    hg.add(trunkUpper);

    // 6 twisting mossy root buttresses anchoring the tree
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const root = new THREE.Mesh(new THREE.ConeGeometry(0.68, 3.6, 7), barkMat);
      root.position.set(Math.cos(a) * 1.9, 0.65, Math.sin(a) * 1.9);
      root.rotation.z = -Math.cos(a) * 1.15;
      root.rotation.x = Math.sin(a) * 1.15;
      root.castShadow = true;
      root.receiveShadow = true;
      hg.add(root);
    }

    // Glowing spirit heart hollow on the south face of the trunk
    const heartHollow = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), this.heartGlowMat);
    heartHollow.scale.set(0.75, 1.15, 0.42);
    heartHollow.position.set(0, 2.25, 1.65);
    hg.add(heartHollow);

    const heartHalo = new THREE.Sprite(this.heartHaloMat);
    heartHalo.position.set(0, 2.25, 2.1);
    heartHalo.scale.setScalar(3.4);
    hg.add(heartHalo);

    // Sweeping major branches reaching into layered canopy
    const branchSpecs: Array<[number, number, number, number, number, number]> = [
      [-2.2, 6.4, 0.8, 0.65, 0.25, 0.3],
      [2.3, 6.6, 0.6, -0.68, -0.2, 0.2],
      [0.2, 6.9, -2.0, 0.05, 0.62, -0.1],
      [-1.1, 7.2, 1.9, 0.32, -0.58, 0.1],
      [1.6, 7.0, -1.5, -0.45, 0.48, -0.15],
    ];
    for (const [bx, by, bz, rz, rx, ry] of branchSpecs) {
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.58, 3.8, 8), barkMat);
      br.position.set(bx, by, bz);
      br.rotation.set(rx, ry, rz);
      br.castShadow = true;
      hg.add(br);
    }

    // Grand swaying layered cel-shaded spirit canopy
    const canopyGroup = new THREE.Group();
    canopyGroup.position.set(0, 6.8, 0);
    const blossomSpiritMat = createToonMaterial({
      color: '#f5d2df',
      map: getProceduralTexture('foliage', 1.5, 1.5),
      emissive: '#f59bc0',
      emissiveIntensity: 0.16,
      rimStrength: 0.34,
      rimColor: '#fff6d6',
    });

    const puffs: Array<[number, number, number, number, boolean]> = [
      [0, 2.5, 0, 3.3, false],
      [-2.9, 1.1, 0.9, 2.45, false],
      [2.9, 1.3, 0.6, 2.55, false],
      [0.2, 1.4, -2.4, 2.65, false],
      [-1.4, 1.2, 2.2, 2.15, true],
      [2.1, 0.9, 1.8, 2.0, true],
      [-2.5, 2.2, -1.5, 2.2, false],
      [2.4, 2.4, -1.4, 2.1, false],
      [0, 3.9, 0.2, 2.1, true],
    ];
    for (const [px, py, pz, r, isBlossom] of puffs) {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(r, 1),
        isBlossom ? blossomSpiritMat : this.spiritLeafMat
      );
      puff.position.set(px, py, pz);
      puff.scale.set(1.16, 0.78, 1.12);
      puff.castShadow = true;
      puff.receiveShadow = true;
      canopyGroup.add(puff);
    }
    hg.add(canopyGroup);
    this.windSwayNodes.push({
      obj: canopyGroup,
      phase: 0.2,
      ampZ: 0.02,
      ampX: 0.015,
      speed: 0.72,
    });

    // Hanging spirit chime baubles beneath the canopy
    const chimeOffsets: Array<[number, number, number]> = [
      [-2.6, 4.9, 1.9],
      [2.5, 5.1, 1.7],
      [-0.8, 5.0, 2.8],
      [1.3, 4.8, 2.6],
    ];
    for (const [cx, cy, cz] of chimeOffsets) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 7, 6), this.heartGlowMat);
      orb.position.set(cx, cy, cz);
      hg.add(orb);
      this.windSwayNodes.push({ obj: orb, phase: cx + cz, ampZ: 0.08, ampX: 0.06, speed: 1.6 });
    }

    // 8 standing mossy rune stones around the Heart-Tree sanctuary ring
    const stoneMat = createToonMaterial({
      color: '#a3a89d',
      map: getProceduralTexture('mossStone', 1, 2),
    });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      // Leave generous opening straight south toward player approach
      if (Math.abs(Math.sin(a) - 1) < 0.08) continue;
      const rx = Math.cos(a) * 4.0;
      const rz = Math.sin(a) * 4.0 + 1.4;
      const stoneH = 0.95 + (i % 3) * 0.28;
      const monolith = new THREE.Mesh(new THREE.BoxGeometry(0.46, stoneH, 0.3), stoneMat);
      monolith.position.set(rx, stoneH * 0.5, rz);
      monolith.rotation.y = -a + Math.PI / 2;
      monolith.castShadow = true;
      monolith.receiveShadow = true;
      hg.add(monolith);

      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.11, stoneH * 0.55, 0.33), this.heartRuneMat);
      glyph.position.set(rx, stoneH * 0.54, rz);
      glyph.rotation.y = -a + Math.PI / 2;
      hg.add(glyph);
    }

    // Ascending spirit pollen wisps orbiting the Heart-Tree
    const wispGeo = new THREE.SphereGeometry(0.09, 6, 5);
    for (let i = 0; i < 16; i++) {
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
        angle: (i / 16) * Math.PI * 2,
        radius: 2.2 + (i % 4) * 0.85,
        heightBase: 1.2 + (i % 5) * 1.4,
        speed: 0.32 + (i % 3) * 0.14,
        phase: i * 0.9,
      });
    }

    const hitMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(3.4, 3.6, 5.2, 10),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(0, 2.6, 1.4);
    hitMesh.userData = { type: 'heart_tree' };
    hg.add(hitMesh);

    this.group.add(hg);
    return hitMesh;
  }

  private buildPondAndBridge(): THREE.Mesh {
    const pg = new THREE.Group();
    pg.name = 'heart_tree_pond';
    pg.position.set(POND_POS.x, 0, POND_POS.z);

    // Deep mystical bed disc (layered Y heights + polygonOffset prevent z-fighting)
    const bedMat = createFlatToonMaterial('#1e5c6b');
    bedMat.polygonOffset = true;
    bedMat.polygonOffsetFactor = -1;
    bedMat.polygonOffsetUnits = -1;
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(POND_RADIUS, POND_RADIUS, 0.04, 30), bedMat);
    bed.position.y = 0.016;
    pg.add(bed);

    const shallowMat = createFlatToonMaterial('#3a909e');
    shallowMat.polygonOffset = true;
    shallowMat.polygonOffsetFactor = -1;
    shallowMat.polygonOffsetUnits = -2;
    const shallow = new THREE.Mesh(new THREE.RingGeometry(POND_RADIUS - 1.1, POND_RADIUS + 0.05, 30), shallowMat);
    shallow.rotation.x = -Math.PI / 2;
    shallow.position.y = 0.03;
    pg.add(shallow);

    // Crystal translucent water surface
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(POND_RADIUS + 0.02, POND_RADIUS + 0.02, 0.04, 32),
      createFlatToonMaterial('#5ac0cf', {
        transparent: true,
        opacity: 0.82,
        rimStrength: 0.25,
        rimColor: '#e8ffff',
      })
    );
    water.position.y = 0.052;
    water.receiveShadow = true;
    pg.add(water);

    // Animated concentric ripple rings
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
      const rMesh = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.4, 24), rMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(rx, 0.072, rz);
      rMesh.userData = { phase: i * 0.33 };
      pg.add(rMesh);
      this.pondRipples.push(rMesh);
    });

    // Mossy stone bank boulders (leaving clear approach for bridge on SE edge!)
    const bankMat = createToonMaterial({
      color: '#a3a598',
      map: getProceduralTexture('mossStone', 1, 1),
    });
    const bankGeo = new THREE.DodecahedronGeometry(0.55, 0);
    const rand = mulberry32(9103);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const wx = POND_POS.x + Math.cos(a) * (POND_RADIUS + 0.1);
      const wz = POND_POS.z + Math.sin(a) * (POND_RADIUS + 0.1);
      // Leave clean opening where the wooden footbridge lands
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
      rock.castShadow = true;
      rock.receiveShadow = true;
      pg.add(rock);
    }

    // Swaying cattails & reeds near north-west & south banks
    const reedMat = createFlatToonMaterial('#5c8f4c');
    const cattailMat = createFlatToonMaterial('#6e442b');
    for (let i = 0; i < 14; i++) {
      const a = Math.PI * 0.72 + (i / 14) * Math.PI * 1.1;
      const r = POND_RADIUS - 0.3 + (rand() - 0.5) * 0.35;
      const stalk = new THREE.Group();
      stalk.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 1.05 + rand() * 0.4, 5), reedMat);
      stem.position.y = 0.52;
      stalk.add(stem);
      if (i % 2 === 0) {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 6), cattailMat);
        tip.position.y = 0.92;
        stalk.add(tip);
      }
      pg.add(stalk);
      this.windSwayNodes.push({ obj: stalk, phase: i * 0.6, ampZ: 0.06, ampX: 0.04, speed: 1.5 });
    }

    // Lily pads & lotus blossoms
    const padMat = createFlatToonMaterial('#5ea850');
    const padGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.035, 12, 1, false, 0.22, Math.PI * 1.85);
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
        const lotus = new THREE.Mesh(
          new THREE.ConeGeometry(0.16, 0.16, 7),
          createFlatToonMaterial(lotusCol, { rimStrength: 0.24 })
        );
        lotus.rotation.x = Math.PI;
        lotus.position.set(px, 0.14, pz);
        pg.add(lotus);
      }
    }
    this.group.add(pg);

    // --- Charming Arched Wooden Footbridge precisely matching BRIDGE_RECT ---
    const bg = new THREE.Group();
    bg.name = 'pond_footbridge';
    const bCenterX = (BRIDGE_RECT.minX + BRIDGE_RECT.maxX) * 0.5;
    const bCenterZ = (BRIDGE_RECT.minZ + BRIDGE_RECT.maxZ) * 0.5;
    const bWidth = BRIDGE_RECT.maxX - BRIDGE_RECT.minX;  // 3.0m
    const bLen = BRIDGE_RECT.maxZ - BRIDGE_RECT.minZ;    // 5.0m
    bg.position.set(bCenterX, 0, bCenterZ);

    const plankMat = createToonMaterial({
      color: '#b07f50',
      map: getProceduralTexture('timber', 2, 1),
    });
    const railMat = createToonMaterial({
      color: '#7d5030',
      map: getProceduralTexture('timber', 1, 2),
    });

    const plankCount = 13;
    const maxArch = 0.34;
    for (let i = 0; i < plankCount; i++) {
      const t = i / (plankCount - 1);
      const z = (t - 0.5) * bLen;
      const archY = Math.sin(t * Math.PI) * maxArch + 0.12;
      const slope = Math.cos(t * Math.PI) * (maxArch * Math.PI / bLen);
      const plank = new THREE.Mesh(new THREE.BoxGeometry(bWidth, 0.12, bLen / plankCount - 0.04), plankMat);
      plank.position.set(0, archY, z);
      plank.rotation.x = -Math.atan(slope);
      plank.castShadow = true;
      plank.receiveShadow = true;
      bg.add(plank);
    }

    // Bridge side posts & arched handrail beams
    const postStations = 4;
    for (const sx of [-bWidth * 0.5 + 0.12, bWidth * 0.5 - 0.12]) {
      for (let i = 0; i < postStations; i++) {
        const t = i / (postStations - 1);
        const z = (t - 0.5) * (bLen - 0.3);
        const baseY = Math.sin(t * Math.PI) * maxArch + 0.1;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), railMat);
        post.position.set(sx, baseY + 0.44, z);
        post.castShadow = true;
        bg.add(post);
      }
      // Curved rail segments
      for (let i = 0; i < postStations - 1; i++) {
        const t0 = i / (postStations - 1);
        const t1 = (i + 1) / (postStations - 1);
        const tm = (t0 + t1) * 0.5;
        const z0 = (t0 - 0.5) * (bLen - 0.3);
        const z1 = (t1 - 0.5) * (bLen - 0.3);
        const y0 = Math.sin(t0 * Math.PI) * maxArch + 0.92;
        const y1 = Math.sin(t1 * Math.PI) * maxArch + 0.92;
        const segLen = Math.hypot(z1 - z0, y1 - y0);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, segLen + 0.08), railMat);
        rail.position.set(sx, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
        rail.rotation.x = -Math.atan2(y1 - y0, z1 - z0);
        rail.castShadow = true;
        bg.add(rail);

        const midRail = rail.clone();
        midRail.position.y = Math.sin(tm * Math.PI) * maxArch + 0.56;
        bg.add(midRail);
      }
    }

    // Stone abutment footings at both ends of the bridge
    const abutMat = createToonMaterial({
      color: '#aba79a',
      map: getProceduralTexture('mossStone', 2, 1),
    });
    for (const sz of [-bLen * 0.5 - 0.12, bLen * 0.5 + 0.12]) {
      const ab = new THREE.Mesh(new THREE.BoxGeometry(bWidth + 0.25, 0.22, 0.38), abutMat);
      ab.position.set(0, 0.05, sz);
      ab.receiveShadow = true;
      bg.add(ab);
    }

    this.group.add(bg);
    return water;
  }

  private buildSignpost(def: SignpostDef): void {
    const sg = new THREE.Group();
    sg.name = `signpost_${def.id}`;
    sg.position.set(def.x, getTerrainHeight(def.x, def.z), def.z);
    sg.rotation.y = def.yaw;

    const wood = createToonMaterial({ color: '#875734', map: getProceduralTexture('timber', 1, 2) });
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.55, 0.14), wood);
    post.position.y = 0.78;
    post.castShadow = true;
    sg.add(post);

    const tex = makeSignBoardTexture(def.title);
    this.signTextures.push(tex);
    const boardMat = createToonMaterial({ color: '#ffffff', map: tex });
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.54, 0.09), boardMat);
    board.position.set(0, 1.24, 0.08);
    board.castShadow = true;
    sg.add(board);

    // Tiny pitched roof cap on signpost
    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.28, 0.22, 4),
      createToonMaterial({ color: '#b55e44', map: getProceduralTexture('roofTile', 1, 1) })
    );
    cap.rotation.y = Math.PI / 4;
    cap.position.y = 1.66;
    sg.add(cap);

    this.group.add(sg);
  }

  private buildLantern(pos: THREE.Vector3): {
    bulbMat: THREE.MeshBasicMaterial;
    haloMat: THREE.SpriteMaterial;
  } {
    const lg = new THREE.Group();
    lg.position.copy(pos);

    const wood = createToonMaterial({ color: '#63432e', map: getProceduralTexture('timber', 1, 2) });
    const iron = createFlatToonMaterial('#3f444a');

    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.09, 2.05, 7), wood);
    post.position.y = 1.02;
    post.castShadow = true;
    lg.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.07), iron);
    arm.position.set(0.2, 1.98, 0);
    lg.add(arm);

    const hook = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 5), iron);
    hook.position.set(0.38, 1.85, 0);
    lg.add(hook);

    const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffdf99' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), bulbMat);
    bulb.position.set(0.38, 1.66, 0);
    lg.add(bulb);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 6), iron);
    cap.position.set(0.38, 1.8, 0);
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
    halo.position.set(0.38, 1.66, 0);
    halo.scale.setScalar(2.4);
    lg.add(halo);

    this.group.add(lg);
    return { bulbMat, haloMat };
  }

  private buildHeroTrees(): void {
    const trunkMat = createToonMaterial({
      color: '#7d5235',
      map: getProceduralTexture('bark', 1, 2),
      rimStrength: 0.12,
    });
    const blossomMat = createToonMaterial({
      color: '#f7bfd2',
      map: getProceduralTexture('foliage', 1.5, 1.5),
      rimStrength: 0.26,
      rimColor: '#fff2e6',
    });

    // Hand-curated hero swaying trees framing the 4 zones & scenic trails
    const heroSpecs: Array<[number, number, number, 'broad' | 'pine' | 'blossom']> = [
      // Homestead flanks
      [-12.2, -10.4, 1.25, 'pine'],
      [-8.6, -13.2, 1.12, 'blossom'],
      [11.4, -13.5, 1.2, 'pine'],
      [7.4, -15.6, 1.05, 'broad'],
      [-10.2, 9.8, 1.18, 'broad'],
      [9.4, 9.6, 1.1, 'blossom'],
      // Along East Market Road & Plaza flanks
      [16.2, -2.6, 1.12, 'broad'],
      [18.8, 7.2, 1.2, 'blossom'],
      [25.6, 10.6, 1.25, 'broad'],
      [33.8, 6.2, 1.22, 'pine'],
      [34.2, -6.2, 1.32, 'pine'],
      [22.4, -8.8, 1.18, 'broad'],
      // Along West Workshop Trail & flanks
      [-15.2, -4.6, 1.15, 'pine'],
      [-18.8, 7.6, 1.15, 'broad'],
      [-31.5, 4.6, 1.22, 'pine'],
      [-33.6, -8.6, 1.28, 'pine'],
      [-23.2, -12.6, 1.16, 'broad'],
      [-17.4, -11.2, 1.1, 'blossom'],
      // North trail & Ancient Heart-Tree grove
      [10.2, -22.2, 1.22, 'blossom'],
      [-14.6, -22.4, 1.25, 'pine'],
      [-16.2, -32.2, 1.32, 'pine'],
      [13.4, -31.8, 1.28, 'pine'],
      [10.4, -36.8, 1.22, 'blossom'],
      [-10.4, -37.2, 1.26, 'broad'],
      [4.2, -12.8, 0.96, 'blossom'],
      [-4.6, -15.4, 1.05, 'broad'],
    ];

    heroSpecs.forEach(([x, z, sc, kind], idx) => {
      if (isNearPath(x, z, 0.9) || isInsideClearZone(x, z, 0.4)) return;
      const y = getTerrainHeight(x, z) - 0.08;
      const t = new THREE.Group();
      t.position.set(x, y, z);

      if (kind === 'pine') {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 1.8, 7), trunkMat);
        trunk.position.y = 0.9;
        trunk.castShadow = true;
        t.add(trunk);
        for (let i = 0; i < 3; i++) {
          const cone = new THREE.Mesh(
            new THREE.ConeGeometry(1.55 - i * 0.34, 1.95 - i * 0.25, 8),
            this.pineMat
          );
          cone.position.y = 2.15 + i * 1.18;
          cone.rotation.y = i * 0.55;
          cone.castShadow = true;
          cone.receiveShadow = true;
          t.add(cone);
        }
      } else {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 2.05, 8), trunkMat);
        trunk.position.y = 1.0;
        trunk.rotation.z = idx % 2 === 0 ? 0.05 : -0.05;
        trunk.castShadow = true;
        t.add(trunk);
        const mat = kind === 'blossom' ? blossomMat : this.broadleafMat;
        const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.38, 1), mat);
        c1.position.y = 2.85;
        c1.scale.set(1.16, 0.88, 1.12);
        c1.castShadow = true;
        c1.receiveShadow = true;
        const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), mat);
        c2.position.set(0.82, 2.42, 0.45);
        c2.castShadow = true;
        const c3 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.88, 1), mat);
        c3.position.set(-0.74, 2.5, -0.4);
        c3.castShadow = true;
        t.add(c1, c2, c3);
      }

      t.scale.setScalar(sc);
      this.group.add(t);
      this.windSwayNodes.push({
        obj: t,
        phase: x * 0.4 + z * 0.3,
        ampZ: 0.022,
        ampX: 0.014,
        speed: 0.85 + (idx % 3) * 0.12,
      });
    });
  }

  private buildPerimeterForestAndBoulders(): void {
    const rand = mulberry32(7321);
    const trunkMat = createToonMaterial({
      color: '#754e34',
      map: getProceduralTexture('bark', 1, 2),
    });

    const pineTransforms: THREE.Matrix4[] = [];
    const broadTransforms: THREE.Matrix4[] = [];
    const boulderTransforms: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    // Populate lush valley-framing forest across the rolling hills outside WORLD_BOUNDS
    for (let i = 0; i < 480; i++) {
      const x = WORLD_BOUNDS.minX - 20 + rand() * (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + 40);
      const z = WORLD_BOUNDS.minZ - 22 + rand() * (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + 44);
      const insidePlayable =
        x > WORLD_BOUNDS.minX + 2 &&
        x < WORLD_BOUNDS.maxX - 2 &&
        z > WORLD_BOUNDS.minZ + 2 &&
        z < WORLD_BOUNDS.maxZ - 2;
      if (insidePlayable) continue;

      const y = getTerrainHeight(x, z) - 0.18;
      const sc = 1.05 + rand() * 0.85;
      dummy.position.set(x, y, z);
      dummy.rotation.set((rand() - 0.5) * 0.06, rand() * Math.PI * 2, (rand() - 0.5) * 0.06);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      if (rand() < 0.62) {
        if (pineTransforms.length < 96) pineTransforms.push(dummy.matrix.clone());
      } else {
        if (broadTransforms.length < 56) broadTransforms.push(dummy.matrix.clone());
      }
    }

    // Stylized cliff boulders ringing the slope rim
    for (let i = 0; i < 120 && boulderTransforms.length < 44; i++) {
      const x = WORLD_BOUNDS.minX - 14 + rand() * (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX + 28);
      const z = WORLD_BOUNDS.minZ - 14 + rand() * (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ + 28);
      const insidePlayable =
        x > WORLD_BOUNDS.minX + 1.5 &&
        x < WORLD_BOUNDS.maxX - 1.5 &&
        z > WORLD_BOUNDS.minZ + 1.5 &&
        z < WORLD_BOUNDS.maxZ - 1.5;
      if (insidePlayable) continue;
      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y + 0.35, z);
      dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      const sx = 1.6 + rand() * 2.4;
      dummy.scale.set(sx, 0.95 + rand() * 1.4, sx * (0.7 + rand() * 0.45));
      dummy.updateMatrix();
      boulderTransforms.push(dummy.matrix.clone());
    }

    // Instanced Perimeter Pines (trunk + 2 layered cone canopies = 3 draw calls!)
    if (pineTransforms.length > 0) {
      const n = pineTransforms.length;
      const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 2.1, 6);
      trunkGeo.translate(0, 1.05, 0);
      const coneLoGeo = new THREE.ConeGeometry(1.75, 2.8, 7);
      coneLoGeo.translate(0, 2.9, 0);
      const coneHiGeo = new THREE.ConeGeometry(1.25, 2.5, 7);
      coneHiGeo.translate(0, 4.45, 0);

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
      const conesLo = new THREE.InstancedMesh(coneLoGeo, this.pineMat, n);
      const conesHi = new THREE.InstancedMesh(coneHiGeo, this.pineMat, n);
      for (let i = 0; i < n; i++) {
        trunks.setMatrixAt(i, pineTransforms[i]);
        conesLo.setMatrixAt(i, pineTransforms[i]);
        conesHi.setMatrixAt(i, pineTransforms[i]);
      }
      trunks.instanceMatrix.needsUpdate = true;
      conesLo.instanceMatrix.needsUpdate = true;
      conesHi.instanceMatrix.needsUpdate = true;
      this.group.add(trunks, conesLo, conesHi);
    }

    // Instanced Perimeter Broadleaf Trees (trunk + puff canopy = 2 draw calls!)
    if (broadTransforms.length > 0) {
      const n = broadTransforms.length;
      const trunkGeo = new THREE.CylinderGeometry(0.26, 0.4, 2.2, 6);
      trunkGeo.translate(0, 1.1, 0);
      const puffGeo = new THREE.DodecahedronGeometry(1.65, 1);
      puffGeo.scale(1.15, 0.88, 1.1);
      puffGeo.translate(0, 3.25, 0);

      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, n);
      const canopies = new THREE.InstancedMesh(puffGeo, this.broadleafMat, n);
      for (let i = 0; i < n; i++) {
        trunks.setMatrixAt(i, broadTransforms[i]);
        canopies.setMatrixAt(i, broadTransforms[i]);
      }
      trunks.instanceMatrix.needsUpdate = true;
      canopies.instanceMatrix.needsUpdate = true;
      this.group.add(trunks, canopies);
    }

    // Instanced Cliff Boulders
    if (boulderTransforms.length > 0) {
      const boulderMat = createToonMaterial({
        color: '#9ba194',
        map: getProceduralTexture('mossStone', 2, 2),
      });
      const boulders = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(1, 0),
        boulderMat,
        boulderTransforms.length
      );
      boulders.receiveShadow = true;
      boulderTransforms.forEach((m, i) => boulders.setMatrixAt(i, m));
      boulders.instanceMatrix.needsUpdate = true;
      this.group.add(boulders);
    }
  }

  private buildWildflowers(): void {
    const rand = mulberry32(5521);
    const maxCount = 360;
    const petalCols = ['#fff8e6', '#ffe270', '#f2827c', '#bfa0f5', '#f7b2cd'];
    const stemGeo = new THREE.CylinderGeometry(0.02, 0.025, 0.28, 4);
    stemGeo.translate(0, 0.14, 0);
    const headGeo = new THREE.DodecahedronGeometry(0.11, 0);
    headGeo.scale(1.2, 0.55, 1.2);
    headGeo.translate(0, 0.29, 0);

    const stemInst = new THREE.InstancedMesh(stemGeo, createFlatToonMaterial('#5c9648'), maxCount);
    const headInst = new THREE.InstancedMesh(headGeo, createFlatToonMaterial('#ffffff'), maxCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let placed = 0;

    for (let attempt = 0; attempt < 2600 && placed < maxCount; attempt++) {
      const x = WORLD_BOUNDS.minX + 3 + rand() * (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX - 6);
      const z = WORLD_BOUNDS.minZ + 3 + rand() * (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ - 6);
      if (isNearPath(x, z, 0.65) || isInsideClearZone(x, z, 0.4)) continue;

      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.y = rand() * Math.PI * 2;
      const sc = 0.78 + rand() * 0.62;
      dummy.scale.set(sc, sc * (0.85 + rand() * 0.45), sc);
      dummy.updateMatrix();
      stemInst.setMatrixAt(placed, dummy.matrix);
      headInst.setMatrixAt(placed, dummy.matrix);

      // Cluster colors softly near Heart-Tree vs meadows
      const colHex =
        Math.hypot(x - HEART_TREE_POS.x, z - HEART_TREE_POS.z) < 12 && rand() < 0.55
          ? rand() < 0.5
            ? '#bfa0f5'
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
    const count = 2100;
    const bladeGeo = new THREE.ConeGeometry(0.08, 0.48, 3);
    bladeGeo.translate(0, 0.24, 0);

    const grassMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(SEASON_PALETTES.spring.bladeA) },
        uColorB: { value: new THREE.Color(SEASON_PALETTES.spring.bladeB) },
        uFogColor: { value: new THREE.Color(SEASON_PALETTES.spring.fogMorning) },
        uFogDensity: { value: 0.0088 },
        uLightMult: { value: 1.0 },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying float vH;
        varying float vFogDepth;
        void main() {
          vH = clamp(position.y / 0.48, 0.0, 1.0);
          vec4 worldBase = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec3 pos = position;
          float gust = sin(uTime * 1.75 + worldBase.x * 0.35 + worldBase.z * 0.28)
            + sin(uTime * 3.1 + worldBase.x * 0.9) * 0.28;
          float sway = gust * 0.1 * vH * vH;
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
      const x = WORLD_BOUNDS.minX + 1 + rand() * (WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX - 2);
      const z = WORLD_BOUNDS.minZ + 1 + rand() * (WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ - 2);
      if (isNearPath(x, z, 0.45) || isInsideClearZone(x, z, 0.15)) continue;

      const y = getTerrainHeight(x, z);
      dummy.position.set(x, y, z);
      dummy.rotation.y = rand() * Math.PI * 2;
      const sc = 0.72 + rand() * 0.92;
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
    this.refs.beehiveGroups.forEach((g, idx) => {
      g.visible = idx < state.beehives;
    });
    this.bees.forEach((b, idx) => {
      const hiveIdx = Math.floor(idx / 3);
      b.mesh.visible = hiveIdx < state.beehives;
    });

    // Mailbox unread indicator flag
    this.hasUnreadMail = state.letters.some((l) => !l.read);
    this.refs.mailboxFlag.visible = this.hasUnreadMail;

    // Cosmetics
    this.refs.goldenVane.visible = state.cosmetics.goldenWeathervane;
    this.houseWeathervane.visible = state.cosmetics.goldenWeathervane;
    this.isBlossomLanterns = state.cosmetics.blossomLanterns;
    this.isAuroraFireflies = state.cosmetics.auroraFireflies;

    // Heart-Tree magic factor scales softly with discovery & hybrid progress
    const cropRatio = Math.min(1, state.discoveredCrops.length / 19);
    const hybridRatio = Math.min(1, state.stats.hybridsDiscovered / 5);
    this.heartMagicFactor = THREE.MathUtils.clamp(cropRatio * 0.62 + hybridRatio * 0.38, 0.18, 1.0);

    // Update lantern PointLight tint immediately
    const lampTint = this.isBlossomLanterns ? this.blossomLampColor : this.warmLampColor;
    for (const pl of this.refs.zoneLights) {
      pl.color.copy(lampTint);
    }

    // Seasonal ground, grass & foliage tints
    if (state.season !== this.lastSeason) {
      this.lastSeason = state.season;
      const pal = SEASON_PALETTES[state.season];
      this.groundMat.color.set(pal.ground);
      this.grassMat.uniforms.uColorA.value.set(pal.bladeA);
      this.grassMat.uniforms.uColorB.value.set(pal.bladeB);
      this.broadleafMat.color.set(pal.broadleaf);
      this.pineMat.color.set(pal.pine);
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

    // Update grass wind, seasonal fog matching & dusk dimming
    this.grassMat.uniforms.uTime.value = elapsed;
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
    this.grassMat.uniforms.uFogColor.value.copy(this.fogColorScratch);
    this.grassMat.uniforms.uFogDensity.value = isRain
      ? 0.0155
      : phase === 'sunset'
      ? 0.0106
      : phase === 'golden'
      ? 0.0096
      : 0.0088;
    this.grassMat.uniforms.uLightMult.value =
      THREE.MathUtils.lerp(1.0, 0.52, nightGlow) * (isRain ? 0.84 : 1.0);

    // Windmill sails & golden weathervane crests
    this.windmillSails.rotation.z -= dt * (isRain ? 1.05 : 0.62);
    if (this.refs.goldenVane.visible) {
      this.refs.goldenVane.rotation.y += dt * 1.45;
      this.houseWeathervane.rotation.y -= dt * 1.2;
    }

    // Mailbox unread flag bob
    if (this.hasUnreadMail) {
      this.refs.mailboxFlag.rotation.x = Math.sin(elapsed * 3.4) * 0.14;
    }

    // Gentle sway on hero trees, reeds, Heart-Tree canopy & chimes
    const windBoost = isRain ? 1.45 : 1.0;
    for (const node of this.windSwayNodes) {
      node.obj.rotation.z = Math.sin(elapsed * node.speed + node.phase) * node.ampZ * windBoost;
      node.obj.rotation.x = Math.cos(elapsed * node.speed * 0.8 + node.phase) * node.ampX * windBoost;
    }

    // Market pennant banners fluttering in the breeze
    for (const b of this.banners) {
      b.obj.rotation.z = Math.sin(elapsed * b.speed + b.phase) * b.ampZ * windBoost;
      b.obj.rotation.x = Math.PI + Math.cos(elapsed * b.speed * 1.2 + b.phase) * b.ampX * windBoost;
    }

    // Pond subtle bob & expanding ripple rings
    this.pondWater.position.y = 0.052 + Math.sin(elapsed * 1.45) * 0.008;
    for (const r of this.pondRipples) {
      const cycle = ((elapsed * (isRain ? 0.65 : 0.34) + r.userData.phase) % 1);
      const s = 0.45 + cycle * 2.4;
      r.scale.set(s, s, 1);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * (isRain ? 0.58 : 0.36);
    }

    // Dusk/Night lanterns: bulb tint + additive halo sprites + 4 curated warm zone PointLights
    const activeBulbColor = this.isBlossomLanterns ? this.blossomLampColor : this.warmLampColor;
    const activeHaloColor = this.isBlossomLanterns ? this.blossomHaloColor : this.warmHaloColor;
    const glowAmt = Math.min(1, Math.max(0, (nightGlow - 0.08) / 0.85));
    const flicker = 0.94 + Math.sin(elapsed * 4.2) * 0.06;

    for (let i = 0; i < this.refs.lanternBulbs.length; i++) {
      this.refs.lanternBulbs[i].color
        .copy(this.lanternBulbBaseColor)
        .lerp(activeBulbColor, 0.35 + glowAmt * 0.65);
      this.refs.lanternHalos[i].color.copy(activeHaloColor);
      this.refs.lanternHalos[i].opacity = glowAmt * 0.72 * flicker;
    }
    for (let i = 0; i < this.refs.zoneLights.length; i++) {
      this.refs.zoneLights[i].intensity = glowAmt * 4.2 * (0.94 + Math.sin(elapsed * 3.1 + i * 1.7) * 0.06);
    }

    // Warm glowing cottage & workshop windows at dusk/night
    for (const m of this.refs.windowGlowMats) {
      m.emissiveIntensity = 0.14 + nightGlow * 1.6;
    }

    // Ancient Heart-Tree magic luminescence scaling with discovery/hybrids + nightGlow
    const pulse = 0.88 + Math.sin(elapsed * 2.0) * 0.12;
    const magic = this.heartMagicFactor * (0.45 + nightGlow * 0.95) * pulse;
    this.heartRuneMat.emissiveIntensity = 0.18 + magic * 1.25;
    this.heartGlowMat.emissiveIntensity = 0.3 + magic * 1.45;
    this.spiritLeafMat.emissiveIntensity = 0.12 + magic * 0.38;
    this.heartHaloMat.opacity = 0.18 + magic * 0.42;
    this.heartHaloMat.color.setHex(this.isAuroraFireflies ? 0x8ef5ff : 0x7ef2dc);

    // Ascending spirit wisps orbiting the Ancient Heart-Tree
    for (const w of this.spiritWisps) {
      const a = w.angle + elapsed * w.speed;
      const lift = ((elapsed * 0.25 + w.phase) % 1) * 3.2;
      w.mesh.position.set(
        HEART_TREE_POS.x + Math.cos(a) * w.radius,
        w.heightBase + lift,
        HEART_TREE_POS.z + Math.sin(a) * w.radius
      );
      const wm = w.mesh.material as THREE.MeshBasicMaterial;
      wm.color.setHex(this.isAuroraFireflies ? 0x8ff7ff : 0xb5ffe8);
      wm.opacity = Math.sin(lift / 3.2 * Math.PI) * (0.35 + magic * 0.45);
    }

    // Chimney smoke puffs rising inside their parent building groups
    for (const s of this.smokePuffs) {
      const p = (elapsed * s.speed + s.offset) % 1;
      s.mesh.position.set(
        s.base.x + Math.sin(p * 5 + s.offset * 6) * 0.32 + p * s.driftX,
        s.base.y + p * s.rise,
        s.base.z + p * 0.24
      );
      s.mesh.scale.setScalar(0.55 + p * 1.55);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.36;
    }

    // Bees orbiting unlocked beehives
    for (const b of this.bees) {
      if (!b.mesh.visible) continue;
      const a = elapsed * 2.8 + b.phase;
      b.mesh.position.set(
        b.center.x + Math.cos(a) * b.radius,
        b.center.y + Math.sin(a * 2.2) * 0.22,
        b.center.z + Math.sin(a) * b.radius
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
