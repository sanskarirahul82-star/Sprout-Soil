import * as THREE from 'three';
import type { CosmeticUpgrades, SeasonId } from '../systems/types';

export interface WorldPropsRefs {
  marketHitMesh: THREE.Mesh;
  greenhouseGroup: THREE.Group;
  beehiveGroups: THREE.Group[];
  lanternBulbs: THREE.MeshBasicMaterial[];
  windowGlowMats: THREE.MeshStandardMaterial[];
  goldenVane: THREE.Mesh;
}

const SEASON_GRASS: Record<SeasonId, { main: string; bladeA: string; bladeB: string; tree: string }> = {
  spring: { main: '#72a354', bladeA: '#689c4c', bladeB: '#a4d468', tree: '#5b9e4b' },
  summer: { main: '#5f9446', bladeA: '#548c3e', bladeB: '#8fc458', tree: '#4b8f42' },
  autumn: { main: '#9b964c', bladeA: '#948640', bladeB: '#d1a852', tree: '#c97b38' },
  winter: { main: '#c9d9e0', bladeA: '#aec4d1', bladeB: '#e3eff5', tree: '#5f7f78' },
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
}

export class TerrainAndProps {
  public readonly group = new THREE.Group();
  public readonly refs: WorldPropsRefs;

  private readonly groundMat: THREE.MeshStandardMaterial;
  private readonly grassMat: THREE.ShaderMaterial;
  private readonly hillMats: THREE.MeshStandardMaterial[] = [];
  private readonly leafMats: THREE.MeshStandardMaterial[] = [];
  private readonly swayTrees: Array<{ group: THREE.Group; phase: number }> = [];
  private readonly windmillSails: THREE.Group;
  private readonly pondWater: THREE.Mesh;
  private readonly bees: BeeOrbit[] = [];
  private readonly smokePuffs: SmokePuff[] = [];
  private readonly chimneyPos = new THREE.Vector3(2.2, 5.2, -7.8);
  private lastSeason: SeasonId | null = null;

  constructor() {
    this.group.name = 'terrain_and_props';

    // Main meadow disc
    this.groundMat = new THREE.MeshStandardMaterial({
      color: SEASON_GRASS.spring.main,
      roughness: 0.94,
      metalness: 0.0,
    });
    const meadow = new THREE.Mesh(new THREE.CylinderGeometry(20, 22, 1.8, 36), this.groundMat);
    meadow.position.y = -0.9;
    meadow.receiveShadow = true;
    this.group.add(meadow);

    // Subtle earthy rim underneath
    const earthRim = new THREE.Mesh(
      new THREE.CylinderGeometry(21.8, 17, 3.2, 28),
      new THREE.MeshStandardMaterial({ color: '#8f6948', roughness: 0.96 })
    );
    earthRim.position.y = -3.35;
    this.group.add(earthRim);

    // Distant rolling sage hills for storybook depth
    const hillGeo = new THREE.SphereGeometry(1, 14, 10);
    const hillSpecs: Array<[number, number, number, number, number, string]> = [
      [-18, -1.6, -24, 18, 8.5, '#7ba86c'],
      [14, -1.8, -26, 20, 9.2, '#85b072'],
      [0, -1.5, -31, 24, 11.2, '#739f68'],
      [-28, -2.0, -4, 15, 7.2, '#7da870'],
      [28, -2.0, -3, 15, 7.0, '#85ad74'],
      [-15, -2.4, 24, 17, 6.0, '#80a670'],
      [18, -2.4, 23, 16, 5.5, '#7ea36d'],
    ];
    for (const [x, y, z, rx, ry, hex] of hillSpecs) {
      const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.96 });
      this.hillMats.push(m);
      const h = new THREE.Mesh(hillGeo, m);
      h.position.set(x, y, z);
      h.scale.set(rx, ry, rx * 0.72);
      this.group.add(h);
    }

    // Soft sandy garden apron under the 4x4 raised beds
    const apron = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.06, 8.6),
      new THREE.MeshStandardMaterial({ color: '#c4b08a', roughness: 0.96 })
    );
    apron.position.set(0, 0.01, 0.0);
    apron.receiveShadow = true;
    this.group.add(apron);

    // Cobblestone paths
    const stoneMat = new THREE.MeshStandardMaterial({ color: '#cfc7b8', roughness: 0.92 });
    const stoneGeo = new THREE.CylinderGeometry(0.4, 0.45, 0.09, 7);
    const placePath = (points: Array<[number, number]>) => {
      for (const [px, pz] of points) {
        const st = new THREE.Mesh(stoneGeo, stoneMat);
        st.position.set(px + (Math.random() - 0.5) * 0.14, 0.03, pz + (Math.random() - 0.5) * 0.14);
        st.scale.set(1.0 + Math.random() * 0.35, 1, 0.8 + Math.random() * 0.3);
        st.rotation.y = Math.random() * Math.PI;
        st.receiveShadow = true;
        this.group.add(st);
      }
    };
    // Path to farmhouse porch
    placePath([
      [0, -4.7], [0.2, -5.4], [-0.15, -6.1], [0.1, -6.7],
    ]);
    // Path to market stall
    placePath([
      [4.7, 1.5], [5.4, 1.7], [6.1, 1.85],
    ]);
    // Path south entrance
    placePath([
      [0, 4.8], [-0.15, 5.6], [0.1, 6.4], [-0.1, 7.2], [0.15, 8.0],
    ]);

    // Cozy Cottage Farmhouse
    const windowGlowMats: THREE.MeshStandardMaterial[] = [];
    this.buildFarmhouse(windowGlowMats);

    // Rotating Wooden Windmill
    const { group: wm, sails, goldenVane } = this.buildWindmill();
    wm.position.set(7.6, 0, -6.2);
    this.group.add(wm);
    this.windmillSails = sails;

    // Crystal Water Pond
    this.pondWater = this.buildPond();

    // Market Stall (interactive raycast target!)
    const marketHitMesh = this.buildMarketStall();

    // Wishing Well & Compost Bin
    this.buildWishingWell(new THREE.Vector3(-7.0, 0, 4.7));
    this.buildCompostBin(new THREE.Vector3(4.5, 0, 4.6));

    // Split-rail cozy fencing
    this.buildFences();

    // Warm Garden Lanterns
    const lanternBulbs: THREE.MeshBasicMaterial[] = [];
    const lanternCoords: Array<[number, number]> = [
      [-4.6, 4.5],
      [4.6, -0.6],
      [-4.6, -4.5],
      [1.3, -4.8],
      [6.2, 3.6],
    ];
    for (const [lx, lz] of lanternCoords) {
      lanternBulbs.push(this.buildLantern(new THREE.Vector3(lx, 0, lz)));
    }

    // Swaying Pine & Fruit Trees surrounding the homestead
    this.buildTrees();

    // Unlockable Glass Greenhouse over the back row (beds 12..15 in world coords -> wait: row 0 is back row!)
    const greenhouseGroup = this.buildGreenhouse();
    greenhouseGroup.visible = false;
    this.group.add(greenhouseGroup);

    // Unlockable Beehives (2)
    const beehiveGroups = [
      this.buildBeehive(new THREE.Vector3(-5.3, 0, 0.8), 0),
      this.buildBeehive(new THREE.Vector3(-5.3, 0, 3.1), 1),
    ];
    for (const bh of beehiveGroups) {
      bh.visible = false;
      this.group.add(bh);
    }

    // Instanced swaying wind grass blades!
    this.grassMat = this.buildInstancedGrass();

    this.refs = {
      marketHitMesh,
      greenhouseGroup,
      beehiveGroups,
      lanternBulbs,
      windowGlowMats,
      goldenVane,
    };

    // Chimney smoke puffs
    const smokeGeo = new THREE.SphereGeometry(0.28, 7, 6);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(smokeGeo, smokeMat.clone());
      m.position.copy(this.chimneyPos);
      this.group.add(m);
      this.smokePuffs.push({ mesh: m, offset: i / 6 });
    }
  }

  private buildFarmhouse(windowGlowMats: THREE.MeshStandardMaterial[]): void {
    const house = new THREE.Group();
    house.position.set(0.0, 0, -8.4);

    // Stone foundation
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.48, 4.4),
      new THREE.MeshStandardMaterial({ color: '#aba293', roughness: 0.92 })
    );
    base.position.y = 0.24;
    base.receiveShadow = true;
    house.add(base);

    // Cream cottage walls
    const walls = new THREE.Mesh(
      new THREE.BoxGeometry(6.2, 2.8, 3.8),
      new THREE.MeshStandardMaterial({ color: '#f5ebd8', roughness: 0.88 })
    );
    walls.position.y = 1.85;
    walls.castShadow = true;
    walls.receiveShadow = true;
    house.add(walls);

    // Timber beams
    const timberMat = new THREE.MeshStandardMaterial({ color: '#784c2b', roughness: 0.85 });
    for (const sx of [-3.08, 3.08]) {
      for (const sz of [-1.88, 1.88]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.9, 0.22), timberMat);
        beam.position.set(sx, 1.85, sz);
        house.add(beam);
      }
    }

    // Pitched terracotta shingled roof
    const roofMat = new THREE.MeshStandardMaterial({ color: '#ba5a41', roughness: 0.78 });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.85, 2.35, 4), roofMat);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.16, 1.0, 0.82);
    roof.position.y = 4.25;
    roof.castShadow = true;
    house.add(roof);

    // Brick chimney
    const chimney = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 2.1, 0.75),
      new THREE.MeshStandardMaterial({ color: '#a86552', roughness: 0.9 })
    );
    chimney.position.set(2.2, 4.1, 0.55);
    chimney.castShadow = true;
    house.add(chimney);

    // Cozy front door
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 1.72, 0.14),
      new THREE.MeshStandardMaterial({ color: '#8f5634', roughness: 0.8 })
    );
    door.position.set(0, 1.32, 1.9);
    house.add(door);

    const knob = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 6, 5),
      new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 0.7, roughness: 0.25 })
    );
    knob.position.set(0.32, 1.25, 1.99);
    house.add(knob);

    // Porch awning
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.0), roofMat);
    awning.position.set(0, 2.38, 2.26);
    awning.rotation.x = 0.25;
    awning.castShadow = true;
    house.add(awning);

    // Glowing cottage windows
    const winMat = new THREE.MeshStandardMaterial({
      color: '#ffe7ad',
      emissive: '#ffbc5e',
      emissiveIntensity: 0.15,
      roughness: 0.25,
    });
    windowGlowMats.push(winMat);
    for (const wx of [-1.85, 1.85]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 1.06, 0.12), timberMat);
      frame.position.set(wx, 1.85, 1.9);
      house.add(frame);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.82, 0.14), winMat);
      pane.position.set(wx, 1.85, 1.9);
      house.add(pane);

      // Flower box beneath window
      const fbox = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.32), timberMat);
      fbox.position.set(wx, 1.22, 2.02);
      house.add(fbox);
      const flColors = ['#f284a2', '#ffe073', '#b894f2'];
      for (let i = -1; i <= 1; i++) {
        const bl = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 6, 5),
          new THREE.MeshStandardMaterial({ color: flColors[i + 1], roughness: 0.7 })
        );
        bl.position.set(wx + i * 0.3, 1.38, 2.05);
        house.add(bl);
      }
    }

    this.group.add(house);
  }

  private buildWindmill(): { group: THREE.Group; sails: THREE.Group; goldenVane: THREE.Mesh } {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.55, 5.2, 8),
      new THREE.MeshStandardMaterial({ color: '#e8dcc4', roughness: 0.88 })
    );
    tower.position.y = 2.6;
    tower.castShadow = true;
    tower.receiveShadow = true;
    g.add(tower);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.32, 1.5, 8),
      new THREE.MeshStandardMaterial({ color: '#9c5b43', roughness: 0.8 })
    );
    roof.position.y = 5.95;
    roof.castShadow = true;
    g.add(roof);

    // Optional Golden Weathervane prestige cosmetic
    const goldenVane = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({
        color: '#ffd966',
        emissive: '#ffbe3d',
        emissiveIntensity: 0.5,
        metalness: 0.8,
        roughness: 0.2,
      })
    );
    goldenVane.position.y = 7.05;
    goldenVane.visible = false;
    g.add(goldenVane);

    // Rotating cloth sails
    const sails = new THREE.Group();
    sails.position.set(0, 4.7, 1.25);
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.4, 8),
      new THREE.MeshStandardMaterial({ color: '#6b4226', roughness: 0.85 })
    );
    hub.rotation.x = Math.PI / 2;
    sails.add(hub);

    const sparMat = new THREE.MeshStandardMaterial({ color: '#784c2b', roughness: 0.85 });
    const clothMat = new THREE.MeshStandardMaterial({
      color: '#fbf3e2',
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.0, 0.08), sparMat);
      spar.position.y = 1.5;
      arm.add(spar);
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.76, 2.25, 0.03), clothMat);
      cloth.position.set(0.42, 1.75, 0.04);
      cloth.castShadow = true;
      arm.add(cloth);
      sails.add(arm);
    }
    g.add(sails);

    return { group: g, sails, goldenVane };
  }

  private buildPond(): THREE.Mesh {
    const pg = new THREE.Group();
    pg.position.set(-8.0, 0.02, -1.6);

    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(2.65, 2.65, 0.06, 24),
      new THREE.MeshStandardMaterial({
        color: '#57b4c4',
        roughness: 0.14,
        metalness: 0.25,
        transparent: true,
        opacity: 0.88,
      })
    );
    water.scale.set(1.05, 1, 1.32);
    water.receiveShadow = true;
    pg.add(water);

    const bankMat = new THREE.MeshStandardMaterial({ color: '#a8a293', roughness: 0.92 });
    const bankGeo = new THREE.DodecahedronGeometry(0.46, 0);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 2.68;
      const rock = new THREE.Mesh(bankGeo, bankMat);
      rock.position.set(Math.cos(a) * r * 1.05, 0.08, Math.sin(a) * r * 1.3);
      rock.scale.set(1.0 + Math.random() * 0.5, 0.45 + Math.random() * 0.25, 0.9);
      rock.rotation.y = a;
      rock.castShadow = true;
      pg.add(rock);
    }

    // Lily pads & lotus flower
    const padMat = new THREE.MeshStandardMaterial({ color: '#589e4c', roughness: 0.7 });
    const padGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.03, 10, 1, false, 0.2, Math.PI * 1.85);
    const pads: Array<[number, number, boolean]> = [
      [-0.7, -0.9, true],
      [0.8, 0.7, false],
      [-0.2, 1.3, true],
    ];
    for (const [px, pz, hasLotus] of pads) {
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(px, 0.05, pz);
      pad.rotation.y = px * 2;
      pg.add(pad);
      if (hasLotus) {
        const lotus = new THREE.Mesh(
          new THREE.ConeGeometry(0.14, 0.14, 6),
          new THREE.MeshStandardMaterial({ color: '#f7b2c7', roughness: 0.5 })
        );
        lotus.rotation.x = Math.PI;
        lotus.position.set(px, 0.12, pz);
        pg.add(lotus);
      }
    }

    this.group.add(pg);
    return water;
  }

  private buildMarketStall(): THREE.Mesh {
    const sg = new THREE.Group();
    sg.position.set(7.4, 0, 2.0);
    sg.rotation.y = -Math.PI / 2;

    const wood = new THREE.MeshStandardMaterial({ color: '#9c6841', roughness: 0.85 });
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.92, 1.15), wood);
    counter.position.y = 0.46;
    counter.castShadow = true;
    counter.receiveShadow = true;
    sg.add(counter);

    // Posts
    for (const sx of [-1.2, 1.2]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.15, 0.12), wood);
      post.position.set(sx, 1.1, -0.45);
      post.castShadow = true;
      sg.add(post);
    }

    // Striped awning
    for (let i = 0; i < 6; i++) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.12, 1.55),
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? '#d96b63' : '#fff5e4',
          roughness: 0.85,
        })
      );
      stripe.position.set(-1.15 + i * 0.46, 2.1, 0.08);
      stripe.rotation.x = 0.25;
      stripe.castShadow = true;
      sg.add(stripe);
    }

    // Produce crates
    const produceColors = ['#e87e34', '#d93e52', '#f2c14e', '#8ad169'];
    for (let i = 0; i < 4; i++) {
      const item = new THREE.Mesh(
        new THREE.SphereGeometry(0.15, 7, 6),
        new THREE.MeshStandardMaterial({ color: produceColors[i], roughness: 0.65 })
      );
      item.position.set(-0.75 + i * 0.5, 1.02, 0.12);
      sg.add(item);
    }

    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.9, 2.4, 1.8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.y = 1.2;
    hitMesh.userData = { type: 'market' };
    sg.add(hitMesh);

    this.group.add(sg);
    return hitMesh;
  }

  private buildWishingWell(pos: THREE.Vector3): void {
    const wg = new THREE.Group();
    wg.position.copy(pos);
    const stone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.72, 0.78, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: '#aba295', roughness: 0.92 })
    );
    stone.position.y = 0.36;
    stone.castShadow = true;
    wg.add(stone);
    const wellWater = new THREE.Mesh(
      new THREE.CircleGeometry(0.56, 10),
      new THREE.MeshStandardMaterial({ color: '#4fa8b8', roughness: 0.2 })
    );
    wellWater.rotation.x = -Math.PI / 2;
    wellWater.position.y = 0.68;
    wg.add(wellWater);

    const wood = new THREE.MeshStandardMaterial({ color: '#784c2b', roughness: 0.85 });
    for (const sx of [-0.62, 0.62]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), wood);
      p.position.set(sx, 1.25, 0);
      p.castShadow = true;
      wg.add(p);
    }
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(1.05, 0.72, 4),
      new THREE.MeshStandardMaterial({ color: '#8f523a', roughness: 0.82 })
    );
    roof.position.y = 2.15;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    wg.add(roof);
    this.group.add(wg);
  }

  private buildCompostBin(pos: THREE.Vector3): void {
    const cg = new THREE.Group();
    cg.position.copy(pos);
    const bin = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.65, 0.8),
      new THREE.MeshStandardMaterial({ color: '#7e5232', roughness: 0.9 })
    );
    bin.position.y = 0.32;
    bin.castShadow = true;
    cg.add(bin);
    const mulch = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.12, 0.66),
      new THREE.MeshStandardMaterial({ color: '#4f3320', roughness: 0.98 })
    );
    mulch.position.y = 0.62;
    cg.add(mulch);
    this.group.add(cg);
  }

  private buildFences(): void {
    const wood = new THREE.MeshStandardMaterial({ color: '#a87d56', roughness: 0.88 });
    const postGeo = new THREE.BoxGeometry(0.14, 0.85, 0.14);
    const railGeo = new THREE.BoxGeometry(2.1, 0.1, 0.08);
    const addSegment = (x: number, z: number, rotY = 0) => {
      const seg = new THREE.Group();
      seg.position.set(x, 0, z);
      seg.rotation.y = rotY;
      const p1 = new THREE.Mesh(postGeo, wood);
      p1.position.set(-1.0, 0.42, 0);
      p1.castShadow = true;
      const p2 = p1.clone();
      p2.position.x = 1.0;
      const r1 = new THREE.Mesh(railGeo, wood);
      r1.position.y = 0.62;
      const r2 = r1.clone();
      r2.position.y = 0.34;
      seg.add(p1, p2, r1, r2);
      this.group.add(seg);
    };
    addSegment(-3.4, -4.6, 0);
    addSegment(3.4, -4.6, 0);
    addSegment(-3.4, 4.9, 0);
    addSegment(3.2, 4.9, 0);
  }

  private buildLantern(pos: THREE.Vector3): THREE.MeshBasicMaterial {
    const lg = new THREE.Group();
    lg.position.copy(pos);
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 1.55, 6),
      new THREE.MeshStandardMaterial({ color: '#5c412e', roughness: 0.88 })
    );
    post.position.y = 0.78;
    post.castShadow = true;
    lg.add(post);

    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffdf99 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), bulbMat);
    bulb.position.y = 1.62;
    lg.add(bulb);

    const cap = new THREE.Mesh(
      new THREE.ConeGeometry(0.26, 0.16, 6),
      new THREE.MeshStandardMaterial({ color: '#4f3a2c', roughness: 0.85 })
    );
    cap.position.y = 1.78;
    lg.add(cap);
    this.group.add(lg);
    return bulbMat;
  }

  private buildTrees(): void {
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#7d5235', roughness: 0.92 });
    const pineMat = new THREE.MeshStandardMaterial({ color: '#4c804e', roughness: 0.88 });
    const roundMat = new THREE.MeshStandardMaterial({ color: SEASON_GRASS.spring.tree, roughness: 0.86 });
    const blossomMat = new THREE.MeshStandardMaterial({ color: '#f7b2c7', roughness: 0.78 });
    this.leafMats.push(roundMat);

    const pineSpots: Array<[number, number, number]> = [
      [-11.2, -7.8, 1.25],
      [-9.2, -10.5, 1.05],
      [11.4, -7.4, 1.2],
      [12.2, -3.4, 0.95],
      [-12.8, 2.2, 1.05],
      [11.8, 5.2, 1.15],
    ];
    for (const [x, z, sc] of pineSpots) {
      const t = new THREE.Group();
      t.position.set(x, 0, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.6, 7), trunkMat);
      trunk.position.y = 0.8;
      trunk.castShadow = true;
      t.add(trunk);
      for (let i = 0; i < 3; i++) {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(1.45 - i * 0.32, 1.8 - i * 0.25, 7), pineMat);
        cone.position.y = 2.0 + i * 1.1;
        cone.castShadow = true;
        t.add(cone);
      }
      t.scale.setScalar(sc);
      this.group.add(t);
      this.swayTrees.push({ group: t, phase: x * 0.7 + z * 0.4 });
    }

    const fruitSpots: Array<[number, number, number, boolean]> = [
      [-6.8, -7.6, 1.1, true],
      [5.2, -10.2, 1.15, false],
      [-9.5, 7.6, 1.05, false],
      [8.2, 8.2, 1.0, true],
      [10.2, 0.1, 0.95, false],
    ];
    for (const [x, z, sc, blossom] of fruitSpots) {
      const t = new THREE.Group();
      t.position.set(x, 0, z);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 1.8, 7), trunkMat);
      trunk.position.y = 0.9;
      trunk.castShadow = true;
      t.add(trunk);
      const canopyMat = blossom ? blossomMat : roundMat;
      const c1 = new THREE.Mesh(new THREE.SphereGeometry(1.25, 10, 8), canopyMat);
      c1.position.y = 2.55;
      c1.scale.set(1.15, 0.95, 1.1);
      c1.castShadow = true;
      const c2 = new THREE.Mesh(new THREE.SphereGeometry(0.9, 9, 7), canopyMat);
      c2.position.set(0.68, 2.25, 0.4);
      const c3 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 9, 7), canopyMat);
      c3.position.set(-0.62, 2.3, -0.35);
      t.add(c1, c2, c3);
      t.scale.setScalar(sc);
      this.group.add(t);
      this.swayTrees.push({ group: t, phase: x + z });
    }
  }

  private buildGreenhouse(): THREE.Group {
    const gg = new THREE.Group();
    // Covers the back row (row 0, z = -2.97, spanning all 4 columns x = -2.97..+2.97)
    gg.position.set(0, 0, -2.97);
    const frameMat = new THREE.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.55 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#d4f2ff',
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const w = 8.15;
    const d = 2.15;
    const h = 2.15;

    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glassMat);
    glassBox.position.y = h / 2;
    gg.add(glassBox);

    // Corner & middle frame posts
    for (const px of [-w / 2, -w / 4, 0, w / 4, w / 2]) {
      for (const pz of [-d / 2, d / 2]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, h, 0.08), frameMat);
        post.position.set(px, h / 2, pz);
        gg.add(post);
      }
    }
    // Roof ridge & beams
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.09, d + 0.12), glassMat);
    roof.position.y = h + 0.05;
    gg.add(roof);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.1, 0.12), frameMat);
    ridge.position.y = h + 0.1;
    gg.add(ridge);

    return gg;
  }

  private buildBeehive(pos: THREE.Vector3, index: number): THREE.Group {
    const bg = new THREE.Group();
    bg.position.copy(pos);
    const stand = new THREE.Mesh(
      new THREE.BoxGeometry(0.7, 0.35, 0.7),
      new THREE.MeshStandardMaterial({ color: '#8f6039', roughness: 0.9 })
    );
    stand.position.y = 0.18;
    stand.castShadow = true;
    bg.add(stand);

    const skep = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.36, 0.56, 8),
      new THREE.MeshStandardMaterial({ color: '#e6b85c', roughness: 0.8 })
    );
    skep.position.y = 0.62;
    skep.castShadow = true;
    bg.add(skep);

    const beeGeo = new THREE.SphereGeometry(0.045, 5, 4);
    const beeMat = new THREE.MeshBasicMaterial({ color: '#ffd942' });
    for (let i = 0; i < 3; i++) {
      const bee = new THREE.Mesh(beeGeo, beeMat);
      this.group.add(bee);
      this.bees.push({
        mesh: bee,
        center: new THREE.Vector3(pos.x, 1.05, pos.z),
        phase: index * 2.1 + i * 2.09,
        radius: 0.55 + i * 0.16,
      });
      bee.visible = false;
    }

    return bg;
  }

  private buildInstancedGrass(): THREE.ShaderMaterial {
    const count = 1100;
    const bladeGeo = new THREE.ConeGeometry(0.065, 0.42, 3);
    bladeGeo.translate(0, 0.21, 0);

    const grassMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uColorA: { value: new THREE.Color(SEASON_GRASS.spring.bladeA) },
        uColorB: { value: new THREE.Color(SEASON_GRASS.spring.bladeB) },
      },
      vertexShader: /* glsl */ `
        uniform float uTime;
        varying float vH;
        void main() {
          vH = clamp(position.y / 0.42, 0.0, 1.0);
          vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          vec3 pos = position;
          float sway = sin(uTime * 1.9 + worldBase.x * 0.55 + worldBase.z * 0.45) * 0.11 * vH * vH;
          pos.x += sway;
          pos.z += sway * 0.5;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColorA;
        uniform vec3 uColorB;
        varying float vH;
        void main() {
          vec3 col = mix(uColorA, uColorB, vH);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const inst = new THREE.InstancedMesh(bladeGeo, grassMat, count);
    const dummy = new THREE.Object3D();
    let placed = 0;
    for (let attempt = 0; attempt < 3000 && placed < count; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const r = 4.6 + Math.random() * 14.2;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      // Avoid garden apron, farmhouse, pond, and market stall
      if (Math.abs(x) < 4.5 && Math.abs(z) < 4.5) continue;
      if (Math.abs(x) < 4.2 && z < -5.2) continue;
      if (Math.hypot((x + 8.0) / 3.1, (z + 1.6) / 3.8) < 1.0) continue;
      if (Math.abs(x - 7.4) < 1.9 && Math.abs(z - 2.0) < 1.9) continue;

      dummy.position.set(x, 0, z);
      dummy.rotation.y = Math.random() * Math.PI * 2;
      const sc = 0.7 + Math.random() * 0.95;
      dummy.scale.set(sc, sc * (0.85 + Math.random() * 0.55), sc);
      dummy.updateMatrix();
      inst.setMatrixAt(placed++, dummy.matrix);
    }
    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
    return grassMat;
  }

  public syncUpgrades(
    greenhouseUnlocked: boolean,
    beehives: number,
    cosmetics: CosmeticUpgrades,
    season: SeasonId
  ): void {
    this.refs.greenhouseGroup.visible = greenhouseUnlocked;
    this.refs.beehiveGroups.forEach((g, idx) => {
      g.visible = idx < beehives;
    });
    this.bees.forEach((b, idx) => {
      const hiveIdx = Math.floor(idx / 3);
      b.mesh.visible = hiveIdx < beehives;
    });
    this.refs.goldenVane.visible = cosmetics.goldenWeathervane;
    this.refs.lanternBulbs.forEach((mat) => {
      mat.color.setHex(cosmetics.blossomLanterns ? 0xffb3d1 : 0xffdf99);
    });

    if (season !== this.lastSeason) {
      this.lastSeason = season;
      const pal = SEASON_GRASS[season];
      this.groundMat.color.set(pal.main);
      this.grassMat.uniforms.uColorA.value.set(pal.bladeA);
      this.grassMat.uniforms.uColorB.value.set(pal.bladeB);
      this.leafMats.forEach((m) => m.color.set(pal.tree));
      this.hillMats.forEach((m, i) => {
        const c = new THREE.Color(pal.main);
        c.offsetHSL(0, -0.08, i % 2 === 0 ? -0.04 : 0.03);
        m.color.copy(c);
      });
    }
  }

  public update(elapsed: number, dt: number, nightGlow: number): void {
    this.grassMat.uniforms.uTime.value = elapsed;
    this.windmillSails.rotation.z -= dt * 0.62;

    if (this.refs.goldenVane.visible) {
      this.refs.goldenVane.rotation.y += dt * 1.4;
    }

    // Gentle tree sway
    for (const tr of this.swayTrees) {
      tr.group.rotation.z = Math.sin(elapsed * 0.9 + tr.phase) * 0.022;
      tr.group.rotation.x = Math.cos(elapsed * 0.7 + tr.phase) * 0.014;
    }

    // Subtle pond ripple shimmer
    this.pondWater.position.y = 0.02 + Math.sin(elapsed * 1.4) * 0.012;

    // Warm window glow at dusk/night
    for (const m of this.refs.windowGlowMats) {
      m.emissiveIntensity = 0.14 + nightGlow * 1.55;
    }

    // Chimney smoke curling upward
    for (const s of this.smokePuffs) {
      const p = (elapsed * 0.22 + s.offset) % 1;
      s.mesh.position.set(
        this.chimneyPos.x + Math.sin(p * 5 + s.offset * 6) * 0.35 + p * 0.85,
        this.chimneyPos.y + p * 3.1,
        this.chimneyPos.z + p * 0.25
      );
      s.mesh.scale.setScalar(0.55 + p * 1.6);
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
}
