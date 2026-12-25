import * as THREE from 'three';
import type { GameState, SeasonId, WeatherType } from '../systems/types';
import { createFlatToonMaterial, createToonMaterial, getBlobShadowMaterial, getProceduralTexture } from './toonMaterials';
import {
  CAMPFIRE_POS,
  DELIVERY_PORT_PIER_CENTER,
  DELIVERY_PORT_POS,
  HEART_TREE_POS,
  MARKET_PLAZA_CENTER,
  PICNIC_POS,
  POND_POS,
  ROAD_PUDDLES,
  SHRINE_POS,
  VILLAGE_BENCHES,
  WATERFALL_POS,
  WORKSHOP_BUILDING_POS,
  getTerrainHeight,
} from './worldLayout';

interface FrogActor {
  group: THREE.Group;
  homeX: number;
  homeZ: number;
  phase: number;
  hopSpeed: number;
  radius: number;
}

interface SquirrelActor {
  group: THREE.Group;
  tail: THREE.Mesh;
  waypoints: Array<[number, number]>;
  speed: number;
  progress: number;
}

interface OwlActor {
  group: THREE.Group;
  head: THREE.Group;
  eyes: THREE.MeshBasicMaterial[];
  phase: number;
}

function makeSoftGlowTex(inner: string, mid: string): THREE.CanvasTexture {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePicnicBlanketTex(): THREE.CanvasTexture {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff5e6';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(209, 78, 74, 0.72)';
  const step = 16;
  for (let y = 0; y < S; y += step * 2) {
    ctx.fillRect(0, y, S, step);
  }
  ctx.fillStyle = 'rgba(209, 78, 74, 0.48)';
  for (let x = 0; x < S; x += step * 2) {
    ctx.fillRect(x, 0, step, S);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Modular Phase 1 Living World layer — strictly ZERO PointLights (only emissive + additive sprites)
 * and instanced puddles/props for locked 60 FPS on Android WebView.
 *
 * Includes: Delivery Port Pier, Abandoned Stone Shrine, Waterfall Overlook, Cliffside Picnic Spot,
 * 4 Sittable Village Benches, Buildable Homestead Campfire, Reflective Road Puddles,
 * Seasonal Festival Decorations, Pond Frogs, Darting Squirrels, and Night Owls.
 */
export class LivingWorldSystem {
  public readonly group = new THREE.Group();

  private readonly glowTex: THREE.CanvasTexture;
  private readonly picnicTex: THREE.CanvasTexture;

  // Campfire parts
  private readonly campfireLogs = new THREE.Group();
  private readonly campfireFlames: THREE.Mesh[] = [];
  private readonly campfireHalo: THREE.Sprite;
  private readonly campfireEmbers: THREE.Mesh[] = [];
  private campfireBuilt = false;
  private campfireLit = false;

  // Shrine crystal glow
  private readonly shrineCrystalMat: THREE.MeshToonMaterial;
  private readonly shrineHaloMat: THREE.SpriteMaterial;

  // Waterfall cascade
  private readonly waterfallMat: THREE.ShaderMaterial;
  private readonly waterfallMist: THREE.Mesh[] = [];

  // Delivery boat gentle bob
  private readonly boatGroup = new THREE.Group();
  private readonly pierHaloMat: THREE.SpriteMaterial;

  // Reflective road puddles (InstancedMesh? Individual thin discs share 1 material/geo for zero overhead!)
  private readonly puddleMat: THREE.MeshBasicMaterial;
  private readonly puddleGroup = new THREE.Group();

  // Seasonal festival decorations
  private readonly springDecor = new THREE.Group();
  private readonly summerDecor = new THREE.Group();
  private readonly autumnDecor = new THREE.Group();
  private readonly winterDecor = new THREE.Group();
  private readonly summerLanterns: THREE.Group[] = [];
  private readonly winterStars: THREE.Mesh[] = [];
  private lastSeason: SeasonId | null = null;

  // Wildlife
  private readonly frogs: FrogActor[] = [];
  private readonly squirrels: SquirrelActor[] = [];
  private readonly owls: OwlActor[] = [];

  constructor() {
    this.group.name = 'living_world_phase1';
    this.glowTex = makeSoftGlowTex('rgba(255,244,200,0.95)', 'rgba(255,154,64,0.42)');
    this.picnicTex = makePicnicBlanketTex();

    // Shared materials
    const stoneMat = createToonMaterial({
      color: '#a8b0a2',
      map: getProceduralTexture('mossStone', 1.4, 1.4),
    });
    const timberMat = createToonMaterial({
      color: '#9e6b43',
      map: getProceduralTexture('timber', 1.5, 0.7),
    });
    const darkWoodMat = createToonMaterial({
      color: '#6b4429',
      map: getProceduralTexture('timber', 1.0, 1.0),
    });

    // 1. Sittable Village Benches (4)
    for (const b of VILLAGE_BENCHES) {
      const bench = this.buildBench(timberMat, darkWoodMat);
      bench.position.set(b.x, getTerrainHeight(b.x, b.z), b.z);
      bench.rotation.y = b.yaw;
      this.group.add(bench);
    }

    // 2. Buildable Homestead Campfire
    this.campfireHalo = this.buildCampfire(stoneMat, darkWoodMat);

    // 3. Delivery Port Pier & Rowboat on the meadow brook
    this.pierHaloMat = this.buildDeliveryPort(timberMat, darkWoodMat);

    // 4. Abandoned Stone Shrine (#9)
    const shrineBuilt = this.buildStoneShrine(stoneMat);
    this.shrineCrystalMat = shrineBuilt.crystalMat;
    this.shrineHaloMat = shrineBuilt.haloMat;

    // 5. Waterfall Overlook (#10)
    this.waterfallMat = this.buildWaterfallOverlook(stoneMat, timberMat, darkWoodMat);

    // 6. Cliffside Picnic Spot (#11)
    this.buildCliffsidePicnic(stoneMat, darkWoodMat);

    // 7. Reflective Road Puddles (#13)
    this.puddleMat = this.buildRoadPuddles();

    // 8. Seasonal Festival Decorations (#8)
    this.buildSeasonalFestivalDecor(darkWoodMat);

    // 9. Wildlife (Frogs, Squirrels, Night Owls)
    this.buildFrogs();
    this.buildSquirrels();
    this.buildNightOwls();
  }

  private buildBench(wood: THREE.Material, darkWood: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.1), getBlobShadowMaterial());
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    g.add(shadow);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.08, 0.52), wood);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.42, 0.07), wood);
    back.position.set(0, 0.72, -0.24);
    back.rotation.x = -0.14;
    g.add(seat, back);

    const legGeo = new THREE.BoxGeometry(0.11, 0.44, 0.48);
    const armGeo = new THREE.BoxGeometry(0.09, 0.07, 0.52);
    for (const sx of [-0.66, 0.66]) {
      const leg = new THREE.Mesh(legGeo, darkWood);
      leg.position.set(sx, 0.22, 0);
      const arm = new THREE.Mesh(armGeo, darkWood);
      arm.position.set(sx, 0.62, 0.01);
      g.add(leg, arm);
    }
    return g;
  }

  private buildCampfire(stoneMat: THREE.Material, darkWood: THREE.Material): THREE.Sprite {
    const g = new THREE.Group();
    const y = getTerrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z);
    g.position.set(CAMPFIRE_POS.x, y, CAMPFIRE_POS.z);

    // Always-visible stone fire ring (indicates buildable spot!)
    const ringGeo = new THREE.DodecahedronGeometry(0.19, 0);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const st = new THREE.Mesh(ringGeo, stoneMat);
      st.position.set(Math.cos(a) * 0.72, 0.1, Math.sin(a) * 0.72);
      st.scale.set(1.1, 0.68, 0.95);
      st.rotation.y = a + 0.4;
      g.add(st);
    }
    const ashDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.64, 14),
      createFlatToonMaterial('#5a4e46')
    );
    ashDisc.rotation.x = -Math.PI / 2;
    ashDisc.position.y = 0.03;
    g.add(ashDisc);

    // Crossed firewood logs (shown when built)
    const logGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.92, 6);
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(logGeo, darkWood);
      log.position.y = 0.18;
      log.rotation.z = Math.PI * 0.34;
      log.rotation.y = (i / 3) * Math.PI * 2;
      this.campfireLogs.add(log);
    }
    this.campfireLogs.visible = false;
    g.add(this.campfireLogs);

    // Layered emissive flame cones (NO PointLight!)
    const flameColors = ['#ff6b2b', '#ffab36', '#fff08a'];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: flameColors[i],
        transparent: true,
        opacity: 0.9 - i * 0.12,
        depthWrite: false,
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.28 - i * 0.07, 0.62 - i * 0.11, 7), mat);
      cone.position.y = 0.42 + i * 0.05;
      cone.visible = false;
      this.campfireFlames.push(cone);
      g.add(cone);
    }

    // Rising embers
    const emberGeo = new THREE.SphereGeometry(0.04, 4, 4);
    const emberMat = new THREE.MeshBasicMaterial({ color: '#ffcf6b', transparent: true, opacity: 0.9 });
    for (let i = 0; i < 6; i++) {
      const e = new THREE.Mesh(emberGeo, emberMat);
      e.visible = false;
      e.userData = { phase: i / 6, angle: i * 1.1 };
      this.campfireEmbers.push(e);
      g.add(e);
    }

    // Warm additive glow sprite
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.glowTex,
        color: '#ffab4c',
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.position.y = 0.55;
    halo.scale.setScalar(3.6);
    g.add(halo);

    this.group.add(g);
    return halo;
  }

  private buildDeliveryPort(wood: THREE.Material, darkWood: THREE.Material): THREE.SpriteMaterial {
    const g = new THREE.Group();
    const py = getTerrainHeight(DELIVERY_PORT_PIER_CENTER.x, DELIVERY_PORT_PIER_CENTER.z);
    g.position.set(DELIVERY_PORT_PIER_CENTER.x, py, DELIVERY_PORT_PIER_CENTER.z);

    // Wooden dock planks extending over the meadow brook edge
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.18, 3.0), wood);
    deck.position.y = 0.22;
    g.add(deck);

    // Pilings
    const pilingGeo = new THREE.CylinderGeometry(0.14, 0.16, 0.85, 7);
    for (const sx of [-2.2, 0, 2.2]) {
      for (const sz of [-1.25, 1.25]) {
        const p = new THREE.Mesh(pilingGeo, darkWood);
        p.position.set(sx, 0.28, sz);
        g.add(p);
      }
    }

    // Crates & barrels stacked on east bank side
    const crateMat = createToonMaterial({
      color: '#c9935b',
      map: getProceduralTexture('timber', 1, 1),
    });
    const crateA = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.72, 0.86), crateMat);
    crateA.position.set(3.4, 0.36, -1.1);
    crateA.rotation.y = 0.14;
    const crateB = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.62, 0.72), crateMat);
    crateB.position.set(3.35, 0.98, -1.08);
    crateB.rotation.y = -0.22;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.78, 8), darkWood);
    barrel.position.set(3.9, 0.39, -0.35);
    g.add(crateA, crateB, barrel);

    // Mooring lantern post (emissive + sprite halo)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.2, 6), darkWood);
    post.position.set(DELIVERY_PORT_POS.x - DELIVERY_PORT_PIER_CENTER.x + 0.9, 1.1, 1.6);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 8, 6),
      new THREE.MeshBasicMaterial({ color: '#ffe59c' })
    );
    bulb.position.copy(post.position).add(new THREE.Vector3(0, 1.15, 0));
    const haloMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: '#ffc66d',
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.copy(bulb.position);
    halo.scale.setScalar(2.6);
    g.add(post, bulb, halo);

    // Cozy floating wooden rowboat beside pier
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.36, 2.2), createFlatToonMaterial('#a6633c'));
    hull.position.y = 0.08;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.28), wood);
    bench.position.set(0, 0.24, 0);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.72, 4), createFlatToonMaterial('#8d5030'));
    bow.rotation.x = -Math.PI / 2;
    bow.rotation.z = Math.PI / 4;
    bow.position.set(0, 0.12, -1.42);
    this.boatGroup.add(hull, bench, bow);
    this.boatGroup.position.set(-2.5, 0.08, 2.4);
    this.boatGroup.rotation.y = 0.32;
    g.add(this.boatGroup);

    this.group.add(g);
    return haloMat;
  }

  private buildStoneShrine(stoneMat: THREE.Material): {
    crystalMat: THREE.MeshToonMaterial;
    haloMat: THREE.SpriteMaterial;
  } {
    const g = new THREE.Group();
    const y = getTerrainHeight(SHRINE_POS.x, SHRINE_POS.z);
    g.position.set(SHRINE_POS.x, y, SHRINE_POS.z);

    // Mossy stone dais
    const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.24, 14), stoneMat);
    dais.position.y = 0.12;
    g.add(dais);

    // Twin weathered archway pillars + cracked lintel
    const pGeo = new THREE.CylinderGeometry(0.32, 0.4, 3.1, 7);
    const pW = new THREE.Mesh(pGeo, stoneMat);
    pW.position.set(-2.3, 1.55, 1.2);
    const pE = new THREE.Mesh(pGeo, stoneMat);
    pE.position.set(2.3, 1.55, 1.2);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.42, 0.72), stoneMat);
    lintel.position.set(0, 3.12, 1.2);
    lintel.rotation.z = 0.03;
    g.add(pW, pE, lintel);

    // Central altar pedestal & hovering rune crystal
    const altar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.25, 1.4), stoneMat);
    altar.position.y = 0.62;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.18, 1.7), stoneMat);
    cap.position.y = 1.28;
    g.add(altar, cap);

    const crystalMat = createFlatToonMaterial('#9cf5dc', {
      emissive: '#4ee6c0',
      emissiveIntensity: 0.65,
    });
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), crystalMat);
    crystal.scale.set(0.75, 1.45, 0.75);
    crystal.position.y = 2.08;
    crystal.name = 'shrine_crystal';
    g.add(crystal);

    const haloMat = new THREE.SpriteMaterial({
      map: this.glowTex,
      color: '#7ef2dc',
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Sprite(haloMat);
    halo.position.y = 2.08;
    halo.scale.setScalar(3.2);
    g.add(halo);

    // Mossy stone side lanterns
    for (const sx of [-1.45, 1.45]) {
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.9, 0.46), stoneMat);
      base.position.set(sx, 0.45, -1.25);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.34, 4), stoneMat);
      top.rotation.y = Math.PI / 4;
      top.position.set(sx, 1.28, -1.25);
      const lanternGem = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.24, 0.24),
        createFlatToonMaterial('#ffe6a6', { emissive: '#ffbe5c', emissiveIntensity: 0.5 })
      );
      lanternGem.position.set(sx, 1.0, -1.25);
      g.add(base, top, lanternGem);
    }

    this.group.add(g);
    return { crystalMat, haloMat };
  }

  private buildWaterfallOverlook(
    stoneMat: THREE.Material,
    wood: THREE.Material,
    darkWood: THREE.Material
  ): THREE.ShaderMaterial {
    const g = new THREE.Group();
    const y = getTerrainHeight(WATERFALL_POS.x, WATERFALL_POS.z);
    g.position.set(WATERFALL_POS.x, y, WATERFALL_POS.z);

    // Tiered mossy rock cliff wall
    const cliffA = new THREE.Mesh(new THREE.BoxGeometry(9.6, 7.6, 4.4), stoneMat);
    cliffA.position.set(0, 3.6, -1.6);
    const cliffB = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), stoneMat);
    cliffB.scale.set(1.2, 1.5, 0.9);
    cliffB.position.set(-4.2, 3.4, -1.2);
    const cliffC = new THREE.Mesh(new THREE.IcosahedronGeometry(3.0, 1), stoneMat);
    cliffC.scale.set(1.1, 1.6, 0.9);
    cliffC.position.set(4.1, 3.8, -1.3);
    const topMoss = new THREE.Mesh(
      new THREE.BoxGeometry(10.0, 0.65, 4.8),
      createToonMaterial({ color: '#6ea855', map: getProceduralTexture('foliage', 2, 1) })
    );
    topMoss.position.set(0, 7.3, -1.6);
    g.add(cliffA, cliffB, cliffC, topMoss);

    // Scrolling translucent waterfall shader ribbon (cheap 1-draw-call!)
    const wfMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float streakA = sin((vUv.x * 16.0) + sin(vUv.y * 8.0 + uTime * 3.0) * 0.4) * 0.5 + 0.5;
          float scroll = fract(vUv.y * 2.5 + uTime * 1.15);
          float foam = smoothstep(0.62, 0.95, streakA * 0.6 + scroll * 0.5);
          float edgeFade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
          vec3 col = mix(vec3(0.42, 0.78, 0.95), vec3(0.95, 0.99, 1.0), foam * 0.78);
          float baseFoam = smoothstep(0.18, 0.0, vUv.y);
          col = mix(col, vec3(1.0), baseFoam * 0.85);
          gl_FragColor = vec4(col, (0.72 + foam * 0.22) * edgeFade);
        }
      `,
    });
    const cascade = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 7.4), wfMat);
    cascade.position.set(0, 3.6, 0.72);
    g.add(cascade);

    // Turquoise plunge pool basin
    const basin = new THREE.Mesh(
      new THREE.CircleGeometry(3.0, 20),
      createFlatToonMaterial('#5cbde0', { transparent: true, opacity: 0.86 })
    );
    basin.rotation.x = -Math.PI / 2;
    basin.position.set(0, 0.08, 2.2);
    g.add(basin);

    // Rising splash mist puffs
    const mistGeo = new THREE.SphereGeometry(0.42, 7, 6);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        mistGeo,
        new THREE.MeshBasicMaterial({ color: '#eefaff', transparent: true, opacity: 0.42, depthWrite: false })
      );
      m.userData = { phase: i / 6, ox: (i - 2.5) * 0.55 };
      this.waterfallMist.push(m);
      g.add(m);
    }

    // Wooden overlook rail flanking the basin
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.12), wood);
    rail.position.set(-4.2, 0.95, 4.4);
    const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.05, 6), darkWood);
    p1.position.set(-5.6, 0.52, 4.4);
    const p2 = p1.clone();
    p2.position.x = -2.8;
    g.add(rail, p1, p2);

    this.group.add(g);
    return wfMat;
  }

  private buildCliffsidePicnic(stoneMat: THREE.Material, darkWood: THREE.Material): void {
    const g = new THREE.Group();
    const y = getTerrainHeight(PICNIC_POS.x, PICNIC_POS.z);
    g.position.set(PICNIC_POS.x, y, PICNIC_POS.z);

    // Checkered picnic blanket
    const blanket = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.04, 2.8),
      createToonMaterial({ color: '#ffffff', map: this.picnicTex })
    );
    blanket.position.y = 0.04;
    blanket.rotation.y = 0.18;
    g.add(blanket);

    // Woven basket
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.44, 0.56),
      createFlatToonMaterial('#c99455')
    );
    basket.position.set(-0.55, 0.25, -0.45);
    basket.rotation.y = 0.25;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 5, 12, Math.PI), darkWood);
    handle.position.set(-0.55, 0.46, -0.45);
    handle.rotation.y = 0.25;
    g.add(basket, handle);

    // Tiny cozy teapot & mugs
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), createFlatToonMaterial('#fff4df'));
    pot.position.set(0.32, 0.18, 0.12);
    const mugA = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 6), createFlatToonMaterial('#e67a8a'));
    mugA.position.set(0.55, 0.12, -0.15);
    const mugB = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 6), createFlatToonMaterial('#7fb8d4'));
    mugB.position.set(0.1, 0.12, 0.35);
    g.add(pot, mugA, mugB);

    // Framing mossy boulder
    const boulder = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), stoneMat);
    boulder.scale.set(1.2, 0.72, 1.0);
    boulder.position.set(-2.8, 0.52, -1.8);
    g.add(boulder);

    this.group.add(g);
  }

  private buildRoadPuddles(): THREE.MeshBasicMaterial {
    const geo = new THREE.CircleGeometry(1, 16);
    const mat = new THREE.MeshBasicMaterial({
      color: '#a8d6f5',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -3,
    });
    for (let i = 0; i < ROAD_PUDDLES.length; i++) {
      const p = ROAD_PUDDLES[i];
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = p.rotY;
      mesh.position.set(p.x, getTerrainHeight(p.x, p.z) + 0.029, p.z);
      mesh.scale.set(p.rx, p.rz, 1);
      this.puddleGroup.add(mesh);
    }
    this.group.add(this.puddleGroup);
    return mat;
  }

  private buildSeasonalFestivalDecor(darkWood: THREE.Material): void {
    // Spring: Blossom Festival pastel lantern garland posts around Market Plaza
    const springColors = ['#ffb7d5', '#fff2f7', '#ffe29c'];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const x = MARKET_PLAZA_CENTER.x + Math.cos(a) * 6.8;
      const z = MARKET_PLAZA_CENTER.z + Math.sin(a) * 6.8;
      const l = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 8, 6),
        new THREE.MeshBasicMaterial({ color: springColors[i % springColors.length] })
      );
      l.position.set(x, 2.75, z);
      this.springDecor.add(l);
    }
    this.springDecor.visible = false;
    this.group.add(this.springDecor);

    // Summer: Lantern Night floating glowing paper lanterns on Heart-Tree Pond!
    for (let i = 0; i < 5; i++) {
      const lg = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), darkWood);
      const paper = new THREE.Mesh(
        new THREE.BoxGeometry(0.26, 0.32, 0.26),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? '#ffe596' : '#ffb8d1' })
      );
      paper.position.y = 0.18;
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.glowTex,
          color: '#ffd178',
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      halo.position.y = 0.24;
      halo.scale.setScalar(1.35);
      lg.add(base, paper, halo);
      lg.userData = { angle: (i / 5) * Math.PI * 2, radius: 1.5 + (i % 3) * 0.95 };
      this.summerLanterns.push(lg);
      this.summerDecor.add(lg);
    }
    this.summerDecor.visible = false;
    this.group.add(this.summerDecor);

    // Autumn: Harvest Fair festive pumpkins & golden hay bales near Market & Homestead
    const pumpkinMat = createFlatToonMaterial('#e87b35');
    const hayMat = createFlatToonMaterial('#e0b85a');
    const pumpkinCoords: Array<[number, number]> = [
      [3.8, 5.4],
      [-5.2, 6.2],
      [MARKET_PLAZA_CENTER.x - 4.8, MARKET_PLAZA_CENTER.z + 4.8],
      [MARKET_PLAZA_CENTER.x + 5.2, MARKET_PLAZA_CENTER.z + 4.2],
    ];
    for (const [px, pz] of pumpkinCoords) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), pumpkinMat);
      p.scale.set(1.18, 0.78, 1.18);
      p.position.set(px, 0.24, pz);
      this.autumnDecor.add(p);
    }
    const hay = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.8, 8), hayMat);
    hay.rotation.z = Math.PI / 2;
    hay.position.set(MARKET_PLAZA_CENTER.x + 5.4, 0.52, MARKET_PLAZA_CENTER.z + 5.4);
    this.autumnDecor.add(hay);
    this.autumnDecor.visible = false;
    this.group.add(this.autumnDecor);

    // Winter: Starlight Eve hovering luminous stars around the Ancient Heart-Tree
    const starMat = new THREE.MeshBasicMaterial({ color: '#d6f5ff' });
    for (let i = 0; i < 6; i++) {
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), starMat);
      st.userData = { angle: (i / 6) * Math.PI * 2, radius: 3.4, yBase: 2.2 + (i % 3) * 0.7 };
      this.winterStars.push(st);
      this.winterDecor.add(st);
    }
    this.winterDecor.visible = false;
    this.group.add(this.winterDecor);
  }

  private buildFrogs(): void {
    const frogMat = createFlatToonMaterial('#5cb84d');
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b261b' });
    const configs: Array<[number, number, number]> = [
      [POND_POS.x + 1.4, POND_POS.z + 1.2, 1.2],
      [POND_POS.x - 1.6, POND_POS.z - 0.8, 1.1],
      [POND_POS.x + 0.6, POND_POS.z - 2.0, 1.0],
    ];
    for (let i = 0; i < configs.length; i++) {
      const [hx, hz, r] = configs[i];
      const fg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 5), frogMat);
      body.scale.set(1.1, 0.75, 1.3);
      const eL = new THREE.Mesh(new THREE.SphereGeometry(0.032, 4, 4), eyeMat);
      eL.position.set(-0.07, 0.1, 0.12);
      const eR = eL.clone();
      eR.position.x = 0.07;
      fg.add(body, eL, eR);
      fg.position.set(hx, 0.1, hz);
      this.group.add(fg);
      this.frogs.push({ group: fg, homeX: hx, homeZ: hz, phase: i * 2.1, hopSpeed: 1.5 + i * 0.25, radius: r });
    }
  }

  private buildSquirrels(): void {
    const furMat = createFlatToonMaterial('#b86d3b');
    const tailMat = createFlatToonMaterial('#d4864f');
    const routes: Array<Array<[number, number]>> = [
      [
        [-11.5, -10.5],
        [-14.5, -4.5],
        [-10.8, 2.2],
        [-14.5, -4.5],
      ],
      [
        [WORKSHOP_BUILDING_POS.x + 5.8, WORKSHOP_BUILDING_POS.z + 4.8],
        [WORKSHOP_BUILDING_POS.x + 9.2, WORKSHOP_BUILDING_POS.z + 2.2],
        [WORKSHOP_BUILDING_POS.x + 6.5, WORKSHOP_BUILDING_POS.z - 1.4],
      ],
      [
        [SHRINE_POS.x - 4.2, SHRINE_POS.z + 2.4],
        [SHRINE_POS.x + 4.0, SHRINE_POS.z + 3.2],
        [SHRINE_POS.x + 2.2, SHRINE_POS.z - 4.2],
      ],
    ];
    for (let i = 0; i < routes.length; i++) {
      const sg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 5), furMat);
      body.scale.set(0.85, 0.8, 1.35);
      body.position.y = 0.14;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), furMat);
      head.position.set(0, 0.24, 0.16);
      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 5), tailMat);
      tail.scale.set(0.75, 1.55, 0.9);
      tail.position.set(0, 0.28, -0.18);
      tail.rotation.x = -0.35;
      sg.add(body, head, tail);
      this.group.add(sg);
      this.squirrels.push({
        group: sg,
        tail,
        waypoints: routes[i],
        speed: 0.24 + i * 0.04,
        progress: i * 0.35,
      });
    }
  }

  private buildNightOwls(): void {
    const bodyMat = createFlatToonMaterial('#705b4c');
    const bellyMat = createFlatToonMaterial('#d9cbb8');
    const spots: Array<[number, number, number]> = [
      [HEART_TREE_POS.x + 2.6, 5.2, HEART_TREE_POS.z + 1.4],
      [SHRINE_POS.x + 2.3, 3.55, SHRINE_POS.z + 1.2],
    ];
    for (let i = 0; i < spots.length; i++) {
      const og = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.38, 7), bodyMat);
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), bellyMat);
      belly.position.set(0, -0.02, 0.08);
      const head = new THREE.Group();
      head.position.y = 0.24;
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 7, 6), bodyMat);
      head.add(skull);
      const eyes: THREE.MeshBasicMaterial[] = [];
      for (const sx of [-0.055, 0.055]) {
        const em = new THREE.MeshBasicMaterial({ color: '#ffd966' });
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 5, 4), em);
        eye.position.set(sx, 0.02, 0.125);
        head.add(eye);
        eyes.push(em);
      }
      og.add(body, belly, head);
      og.position.set(spots[i][0], spots[i][1], spots[i][2]);
      og.visible = false;
      this.group.add(og);
      this.owls.push({ group: og, head, eyes, phase: i * 1.9 });
    }
  }

  public syncState(state: GameState): void {
    this.campfireBuilt = state.campfireBuilt;
    this.campfireLit = state.campfireBuilt && state.campfireLit;
    this.campfireLogs.visible = this.campfireBuilt;
    for (const fl of this.campfireFlames) fl.visible = this.campfireLit;
    for (const em of this.campfireEmbers) em.visible = this.campfireLit;

    if (state.season !== this.lastSeason) {
      this.lastSeason = state.season;
      this.springDecor.visible = state.season === 'spring';
      this.summerDecor.visible = state.season === 'summer';
      this.autumnDecor.visible = state.season === 'autumn';
      this.winterDecor.visible = state.season === 'winter';
    }
  }

  public update(
    dt: number,
    elapsed: number,
    nightGlow: number,
    weather: WeatherType,
    puddleWetness: number
  ): void {
    // 1. Waterfall cascade & mist
    this.waterfallMat.uniforms.uTime.value = elapsed;
    for (let i = 0; i < this.waterfallMist.length; i++) {
      const m = this.waterfallMist[i];
      const p = (elapsed * 0.45 + m.userData.phase) % 1;
      m.position.set(m.userData.ox + Math.sin(elapsed + i) * 0.2, 0.25 + p * 1.5, 1.1 + p * 0.8);
      m.scale.setScalar(0.55 + p * 1.15);
      (m.material as THREE.MeshBasicMaterial).opacity = Math.sin(p * Math.PI) * 0.42;
    }

    // 2. Campfire flame flicker & embers
    const cfHaloMat = this.campfireHalo.material as THREE.SpriteMaterial;
    if (this.campfireLit) {
      const flick = 0.88 + Math.sin(elapsed * 12.5) * 0.12 + Math.cos(elapsed * 7.1) * 0.06;
      for (let i = 0; i < this.campfireFlames.length; i++) {
        const fl = this.campfireFlames[i];
        fl.scale.set(0.92 + Math.sin(elapsed * 14 + i) * 0.12, flick * (1 + i * 0.06), 0.92 + Math.cos(elapsed * 11 + i) * 0.12);
        fl.rotation.y = elapsed * (i % 2 === 0 ? 1.8 : -2.2);
      }
      for (let i = 0; i < this.campfireEmbers.length; i++) {
        const e = this.campfireEmbers[i];
        const p = (elapsed * 0.72 + e.userData.phase) % 1;
        e.position.set(
          Math.cos(e.userData.angle + elapsed * 1.4) * (0.14 + p * 0.24),
          0.5 + p * 1.65,
          Math.sin(e.userData.angle + elapsed * 1.2) * (0.14 + p * 0.24)
        );
        e.scale.setScalar(1 - p * 0.75);
      }
      cfHaloMat.opacity = (0.36 + nightGlow * 0.46) * flick;
      this.campfireHalo.scale.setScalar(3.2 + nightGlow * 1.6);
    } else {
      cfHaloMat.opacity = 0;
    }

    // 3. Shrine crystal levitation
    const shrinePulse = 0.85 + Math.sin(elapsed * 2.4) * 0.15;
    this.shrineCrystalMat.emissiveIntensity = (0.45 + nightGlow * 0.85) * shrinePulse;
    this.shrineHaloMat.opacity = (0.28 + nightGlow * 0.45) * shrinePulse;

    // 4. Delivery port rowboat bob & pier lantern halo
    this.boatGroup.position.y = 0.08 + Math.sin(elapsed * 1.55) * 0.04;
    this.boatGroup.rotation.z = Math.sin(elapsed * 1.2) * 0.04;
    this.pierHaloMat.opacity = 0.14 + nightGlow * 0.65;

    // 5. Reflective road puddles fade smoothly with wetness (sky-tinted sheen!)
    const showPuddles = puddleWetness > 0.02;
    this.puddleGroup.visible = showPuddles;
    if (showPuddles) {
      this.puddleMat.opacity = puddleWetness * (weather === 'rain' ? 0.56 : 0.42);
      const isNight = nightGlow > 0.55;
      this.puddleMat.color.setHex(isNight ? 0x45608f : weather === 'rain' ? 0x8db2cf : 0xb2ddf7);
    }

    // 6. Seasonal festival animations
    if (this.summerDecor.visible) {
      for (const lg of this.summerLanterns) {
        const a = lg.userData.angle + elapsed * 0.12;
        const r = lg.userData.radius;
        lg.position.set(POND_POS.x + Math.cos(a) * r, 0.09 + Math.sin(elapsed * 1.8 + a) * 0.02, POND_POS.z + Math.sin(a) * r);
      }
    }
    if (this.winterDecor.visible) {
      for (const st of this.winterStars) {
        const a = st.userData.angle + elapsed * 0.28;
        const r = st.userData.radius;
        st.position.set(
          HEART_TREE_POS.x + Math.cos(a) * r,
          st.userData.yBase + Math.sin(elapsed * 1.6 + a) * 0.25,
          HEART_TREE_POS.z + Math.sin(a) * r
        );
        st.rotation.y = elapsed * 1.4;
      }
    }

    // 7. Wildlife — Jumping Pond Frogs
    for (const f of this.frogs) {
      const cycle = (elapsed * f.hopSpeed + f.phase) % 2.4;
      const isHopping = cycle < 0.7;
      const t = isHopping ? cycle / 0.7 : 0;
      const orbit = Math.floor((elapsed * f.hopSpeed + f.phase) / 2.4) * 1.2 + f.phase;
      const fx = f.homeX + Math.cos(orbit) * f.radius * 0.4;
      const fz = f.homeZ + Math.sin(orbit) * f.radius * 0.4;
      f.group.position.set(fx, 0.1 + (isHopping ? Math.sin(t * Math.PI) * 0.42 : 0), fz);
      f.group.rotation.y = orbit + Math.PI * 0.5;
    }

    // 8. Wildlife — Darting Squirrels
    for (const s of this.squirrels) {
      s.progress = (s.progress + dt * s.speed) % s.waypoints.length;
      const i0 = Math.floor(s.progress);
      const i1 = (i0 + 1) % s.waypoints.length;
      const frac = s.progress - i0;
      const [ax, az] = s.waypoints[i0];
      const [bx, bz] = s.waypoints[i1];
      const sx = ax + (bx - ax) * frac;
      const sz = az + (bz - az) * frac;
      const hop = Math.abs(Math.sin(elapsed * 11 + s.progress * 8)) * 0.08;
      s.group.position.set(sx, getTerrainHeight(sx, sz) + hop, sz);
      s.group.rotation.y = Math.atan2(bx - ax, bz - az);
      s.tail.rotation.x = -0.35 + Math.sin(elapsed * 8) * 0.2;
    }

    // 9. Wildlife — Night Owls (emerge at dusk/night!)
    const showOwls = nightGlow > 0.35;
    for (const o of this.owls) {
      o.group.visible = showOwls;
      if (!showOwls) continue;
      o.head.rotation.y = Math.sin(elapsed * 0.9 + o.phase) * 0.52;
      const blink = Math.sin(elapsed * 0.7 + o.phase * 3) > 0.96 ? 0.1 : 1.0;
      for (const em of o.eyes) {
        em.color.setHex(blink < 0.5 ? 0x3b2c20 : 0xffd966);
      }
    }
  }

  public dispose(): void {
    this.glowTex.dispose();
    this.picnicTex.dispose();
    this.waterfallMat.dispose();
    this.puddleMat.dispose();
  }
}
