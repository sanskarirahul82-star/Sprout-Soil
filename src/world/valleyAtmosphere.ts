import * as THREE from 'three';
import { createFlatToonMaterial, createToonMaterial, getBlobShadowMaterial, getProceduralTexture } from './toonMaterials';
import {
  DIRECTIONAL_SIGNPOSTS,
  FENCE_SEGMENTS,
  LOW_STONE_WALLS,
  MARKET_CLOTH_AWNINGS,
  PENNANT_LINES,
  ROADSIDE_BARRELS,
  ROADSIDE_FLOWER_BOXES,
  ROADSIDE_HAY_BALES,
  STEPPING_STONES,
  getTerrainHeight,
} from './worldLayout';

interface FlutterFlag {
  mesh: THREE.Mesh;
  phase: number;
}

interface FenceBird {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  perchPos: THREE.Vector3;
  perchYaw: number;
  state: 'perched' | 'flying' | 'returning';
  flyVel: THREE.Vector3;
  flyTimer: number;
  phase: number;
}

interface MeadowButterfly {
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

interface FloatingSeed {
  mesh: THREE.Mesh;
  ox: number;
  oy: number;
  oz: number;
  speedX: number;
  speedY: number;
  phase: number;
}

const SEED_SPAN_XZ = 36;
const BIRD_SCARE_DIST_SQ = 5.4 * 5.4;
const BIRD_RETURN_DIST_SQ = 11.5 * 11.5;

/**
 * Handcrafted roadside storytelling props (all instanced/batched for locked 60 FPS
 * on Android WebView) plus lively ambient creatures:
 *  - Low mossy stone walls, oak barrels, flower boxes, hay bales, stepping stones
 *  - Market cloth awnings, hanging pennant flags, directional wooden signposts
 *  - Floating dandelion seeds & meadow petals following the player
 *  - Butterflies dancing over the new roadside flower boxes
 *  - Little birds perched on pasture fences that fly away when Rowan runs near
 */
export class ValleyAtmosphereSystem {
  public readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly flutterFlags: FlutterFlag[] = [];
  private readonly fenceBirds: FenceBird[] = [];
  private readonly butterflies: MeadowButterfly[] = [];
  private readonly seeds: FloatingSeed[] = [];

  constructor() {
    this.group.name = 'valley_atmosphere';

    const stoneMat = createToonMaterial({
      color: '#b4b2a4',
      map: getProceduralTexture('mossStone', 1.5, 1.0),
    });
    const capStoneMat = createToonMaterial({
      color: '#ccc6b5',
      map: getProceduralTexture('mossStone', 1.2, 0.8),
    });
    const woodMat = createToonMaterial({
      color: '#9e6b43',
      map: getProceduralTexture('timber', 1.2, 0.8),
    });
    const darkWoodMat = createToonMaterial({
      color: '#6e4729',
      map: getProceduralTexture('timber', 1.0, 1.0),
    });
    const hayMat = createToonMaterial({
      color: '#e5be62',
      map: getProceduralTexture('dirt', 1.2, 1.0),
    });
    const ironMat = createFlatToonMaterial('#4d5258');

    this.buildLowStoneWalls(stoneMat, capStoneMat);
    this.buildRoadsideBarrels(woodMat, ironMat);
    this.buildRoadsideFlowerBoxes(woodMat);
    this.buildRoadsideHayBales(hayMat, darkWoodMat);
    this.buildSteppingStones(capStoneMat);
    this.buildMarketClothAwnings(darkWoodMat);
    this.buildPennantLines(darkWoodMat);
    this.buildDirectionalSignposts(darkWoodMat);

    this.buildFloatingSeeds();
    this.buildFlowerBoxButterflies();
    this.buildFenceBirds();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private buildLowStoneWalls(stoneMat: THREE.Material, capMat: THREE.Material): void {
    if (LOW_STONE_WALLS.length === 0) return;

    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(1, 0.56, 0.52));
    const capGeo = this.trackGeo(new THREE.BoxGeometry(1.04, 0.14, 0.62));
    const postGeo = this.trackGeo(new THREE.BoxGeometry(0.46, 0.78, 0.64));
    const shadowGeo = this.trackGeo(new THREE.PlaneGeometry(1.18, 1.1));

    const bodyInst = new THREE.InstancedMesh(bodyGeo, stoneMat, LOW_STONE_WALLS.length);
    const capInst = new THREE.InstancedMesh(capGeo, capMat, LOW_STONE_WALLS.length);
    const postInst = new THREE.InstancedMesh(postGeo, capMat, LOW_STONE_WALLS.length * 2);
    const shadowInst = new THREE.InstancedMesh(shadowGeo, getBlobShadowMaterial(), LOW_STONE_WALLS.length);

    const dummy = new THREE.Object3D();
    let pi = 0;

    for (let i = 0; i < LOW_STONE_WALLS.length; i++) {
      const w = LOW_STONE_WALLS[i];
      const y = getTerrainHeight(w.x, w.z);

      dummy.position.set(w.x, y + 0.28, w.z);
      dummy.rotation.set(0, w.rotY, 0);
      dummy.scale.set(w.length, 1, 1);
      dummy.updateMatrix();
      bodyInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(w.x, y + 0.62, w.z);
      dummy.rotation.set(0, w.rotY, 0);
      dummy.scale.set(w.length, 1, 1);
      dummy.updateMatrix();
      capInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(w.x, y + 0.025, w.z);
      dummy.rotation.set(-Math.PI / 2, 0, -w.rotY);
      dummy.scale.set(w.length, 1.1, 1);
      dummy.updateMatrix();
      shadowInst.setMatrixAt(i, dummy.matrix);

      const cosR = Math.cos(w.rotY);
      const sinR = Math.sin(w.rotY);
      for (const side of [-1, 1]) {
        const half = w.length * 0.5 - 0.14;
        dummy.position.set(w.x + side * half * cosR, y + 0.39, w.z - side * half * sinR);
        dummy.rotation.set(0, w.rotY, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        postInst.setMatrixAt(pi++, dummy.matrix);
      }
    }

    bodyInst.instanceMatrix.needsUpdate = true;
    capInst.instanceMatrix.needsUpdate = true;
    postInst.instanceMatrix.needsUpdate = true;
    shadowInst.instanceMatrix.needsUpdate = true;
    this.group.add(shadowInst, bodyInst, capInst, postInst);
  }

  private buildRoadsideBarrels(woodMat: THREE.Material, ironMat: THREE.Material): void {
    if (ROADSIDE_BARRELS.length === 0) return;

    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.25, 0),
      new THREE.Vector2(0.33, 0.36),
      new THREE.Vector2(0.25, 0.72),
      new THREE.Vector2(0, 0.72),
    ];
    const barrelGeo = this.trackGeo(new THREE.LatheGeometry(pts, 10));
    const hoopGeo = this.trackGeo(new THREE.TorusGeometry(0.31, 0.022, 5, 10));
    hoopGeo.rotateX(Math.PI / 2);

    const barrelInst = new THREE.InstancedMesh(barrelGeo, woodMat, ROADSIDE_BARRELS.length);
    const hoopInst = new THREE.InstancedMesh(hoopGeo, ironMat, ROADSIDE_BARRELS.length * 2);
    const shadowInst = new THREE.InstancedMesh(
      this.trackGeo(new THREE.PlaneGeometry(0.95, 0.95)),
      getBlobShadowMaterial(),
      ROADSIDE_BARRELS.length
    );

    const dummy = new THREE.Object3D();
    let hi = 0;

    for (let i = 0; i < ROADSIDE_BARRELS.length; i++) {
      const b = ROADSIDE_BARRELS[i];
      const sc = b.scale ?? 1;
      const y = getTerrainHeight(b.x, b.z);

      dummy.position.set(b.x, y, b.z);
      dummy.rotation.set(0, b.rotY ?? i * 0.7, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      barrelInst.setMatrixAt(i, dummy.matrix);

      for (const hy of [0.22, 0.52]) {
        dummy.position.set(b.x, y + hy * sc, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        hoopInst.setMatrixAt(hi++, dummy.matrix);
      }

      dummy.position.set(b.x, y + 0.025, b.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      shadowInst.setMatrixAt(i, dummy.matrix);
    }

    barrelInst.instanceMatrix.needsUpdate = true;
    hoopInst.instanceMatrix.needsUpdate = true;
    shadowInst.instanceMatrix.needsUpdate = true;
    this.group.add(shadowInst, barrelInst, hoopInst);
  }

  private buildRoadsideFlowerBoxes(woodMat: THREE.Material): void {
    if (ROADSIDE_FLOWER_BOXES.length === 0) return;

    const count = ROADSIDE_FLOWER_BOXES.length;
    const boxGeo = this.trackGeo(new THREE.BoxGeometry(1.18, 0.36, 0.56));
    const hedgeGeo = this.trackGeo(new THREE.BoxGeometry(1.06, 0.24, 0.44));
    const bloomGeo = this.trackGeo(new THREE.SphereGeometry(0.115, 7, 5));

    const hedgeMat = this.trackMat(createFlatToonMaterial('#5f964e'));
    const bloomMat = this.trackMat(createFlatToonMaterial('#ffffff'));

    const boxInst = new THREE.InstancedMesh(boxGeo, woodMat, count);
    const hedgeInst = new THREE.InstancedMesh(hedgeGeo, hedgeMat, count);
    const bloomInst = new THREE.InstancedMesh(bloomGeo, bloomMat, count * 5);

    const palette = ['#ff9ebb', '#ffe066', '#ffffff', '#b89cf7', '#ff9f68', '#90dbf4'];
    const color = new THREE.Color();
    const dummy = new THREE.Object3D();
    let bi = 0;

    for (let i = 0; i < count; i++) {
      const f = ROADSIDE_FLOWER_BOXES[i];
      const ry = f.rotY ?? 0;
      const y = getTerrainHeight(f.x, f.z);
      const c = Math.cos(ry);
      const s = Math.sin(ry);

      dummy.position.set(f.x, y + 0.18, f.z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      boxInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(f.x, y + 0.42, f.z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hedgeInst.setMatrixAt(i, dummy.matrix);

      for (let j = 0; j < 5; j++) {
        const lx = -0.4 + j * 0.2;
        const lz = (j % 2 === 0 ? 1 : -1) * 0.08;
        dummy.position.set(
          f.x + lx * c + lz * s,
          y + 0.54 + (j % 2) * 0.05,
          f.z - lx * s + lz * c
        );
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(0.9 + (j % 3) * 0.14);
        dummy.updateMatrix();
        bloomInst.setMatrixAt(bi, dummy.matrix);
        color.set(palette[(i * 2 + j) % palette.length]);
        bloomInst.setColorAt(bi, color);
        bi++;
      }
    }

    boxInst.instanceMatrix.needsUpdate = true;
    hedgeInst.instanceMatrix.needsUpdate = true;
    bloomInst.instanceMatrix.needsUpdate = true;
    if (bloomInst.instanceColor) bloomInst.instanceColor.needsUpdate = true;
    this.group.add(boxInst, hedgeInst, bloomInst);
  }

  private buildRoadsideHayBales(hayMat: THREE.Material, twineMat: THREE.Material): void {
    if (ROADSIDE_HAY_BALES.length === 0) return;

    const count = ROADSIDE_HAY_BALES.length;
    const baleGeo = this.trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 1.02, 12));
    baleGeo.rotateZ(Math.PI / 2);
    const twineGeo = this.trackGeo(new THREE.TorusGeometry(0.57, 0.024, 5, 14));
    twineGeo.rotateY(Math.PI / 2);

    const baleInst = new THREE.InstancedMesh(baleGeo, hayMat, count);
    const twineInst = new THREE.InstancedMesh(twineGeo, twineMat, count * 2);
    const shadowInst = new THREE.InstancedMesh(
      this.trackGeo(new THREE.PlaneGeometry(1.4, 1.2)),
      getBlobShadowMaterial(),
      count
    );

    const dummy = new THREE.Object3D();
    let ti = 0;

    for (let i = 0; i < count; i++) {
      const h = ROADSIDE_HAY_BALES[i];
      const ry = h.rotY ?? 0;
      const y = getTerrainHeight(h.x, h.z);
      const c = Math.cos(ry);
      const s = Math.sin(ry);

      dummy.position.set(h.x, y + 0.55, h.z);
      dummy.rotation.set(0, ry, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      baleInst.setMatrixAt(i, dummy.matrix);

      for (const lx of [-0.28, 0.28]) {
        dummy.position.set(h.x + lx * c, y + 0.55, h.z - lx * s);
        dummy.rotation.set(0, ry, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        twineInst.setMatrixAt(ti++, dummy.matrix);
      }

      dummy.position.set(h.x, y + 0.025, h.z);
      dummy.rotation.set(-Math.PI / 2, 0, -ry);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      shadowInst.setMatrixAt(i, dummy.matrix);
    }

    baleInst.instanceMatrix.needsUpdate = true;
    twineInst.instanceMatrix.needsUpdate = true;
    shadowInst.instanceMatrix.needsUpdate = true;
    this.group.add(shadowInst, baleInst, twineInst);
  }

  private buildSteppingStones(stoneMat: THREE.Material): void {
    if (STEPPING_STONES.length === 0) return;

    const geo = this.trackGeo(new THREE.CylinderGeometry(0.46, 0.54, 0.08, 7));
    const inst = new THREE.InstancedMesh(geo, stoneMat, STEPPING_STONES.length);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < STEPPING_STONES.length; i++) {
      const st = STEPPING_STONES[i];
      const sc = st.scale ?? 0.9;
      const y = getTerrainHeight(st.x, st.z);
      dummy.position.set(st.x, y + 0.028, st.z);
      dummy.rotation.set(0, i * 1.13, 0);
      dummy.scale.set(sc * 1.12, 1, sc * 0.92);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }

    inst.instanceMatrix.needsUpdate = true;
    this.group.add(inst);
  }

  private buildMarketClothAwnings(darkWoodMat: THREE.Material): void {
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.065, 0.08, 2.55, 7));

    for (const def of MARKET_CLOTH_AWNINGS) {
      const ag = new THREE.Group();
      ag.position.set(def.x, getTerrainHeight(def.x, def.z), def.z);
      ag.rotation.y = def.rotY;

      const hw = def.width * 0.5 - 0.14;
      const hd = def.depth * 0.5 - 0.14;
      for (const sx of [-hw, hw]) {
        for (const sz of [-hd, hd]) {
          const post = new THREE.Mesh(postGeo, darkWoodMat);
          post.position.set(sx, sz < 0 ? 1.28 : 1.16, sz);
          post.scale.y = sz < 0 ? 1.0 : 0.9;
          ag.add(post);
        }
      }

      // Striped cloth roof canopy with gentle slope
      const stripes = 6;
      const sw = def.width / stripes;
      const matA = this.trackMat(createFlatToonMaterial(def.stripeA, { side: THREE.DoubleSide }));
      const matB = this.trackMat(createFlatToonMaterial(def.stripeB, { side: THREE.DoubleSide }));
      const stripeGeo = this.trackGeo(new THREE.BoxGeometry(sw + 0.01, 0.06, def.depth + 0.25));
      for (let i = 0; i < stripes; i++) {
        const stripe = new THREE.Mesh(stripeGeo, i % 2 === 0 ? matA : matB);
        stripe.position.set(-def.width * 0.5 + sw * (i + 0.5), 2.42, 0);
        stripe.rotation.x = 0.14;
        ag.add(stripe);
      }

      this.group.add(ag);
    }
  }

  private buildPennantLines(darkWoodMat: THREE.Material): void {
    const poleGeo = this.trackGeo(new THREE.CylinderGeometry(0.065, 0.085, 1, 7));
    const flagGeo = this.trackGeo(new THREE.ConeGeometry(0.17, 0.36, 3));
    const palette = ['#ef6f6c', '#f5c75d', '#62b6a8', '#f7b2c7', '#7fa8e8', '#fff0d6'];
    const ropeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: '#6b4f35' }));

    for (let li = 0; li < PENNANT_LINES.length; li++) {
      const line = PENNANT_LINES[li];
      const h = line.height ?? 3.4;
      const sag = line.sag ?? 0.42;
      const flagCount = line.flags ?? 7;

      const ay = getTerrainHeight(line.ax, line.az);
      const by = getTerrainHeight(line.bx, line.bz);

      const poleA = new THREE.Mesh(poleGeo, darkWoodMat);
      poleA.scale.y = h;
      poleA.position.set(line.ax, ay + h * 0.5, line.az);

      const poleB = new THREE.Mesh(poleGeo, darkWoodMat);
      poleB.scale.y = h;
      poleB.position.set(line.bx, by + h * 0.5, line.bz);
      this.group.add(poleA, poleB);

      // Gentle catenary curve rope
      const curvePts: THREE.Vector3[] = [];
      for (let s = 0; s <= 10; s++) {
        const t = s / 10;
        const x = THREE.MathUtils.lerp(line.ax, line.bx, t);
        const z = THREE.MathUtils.lerp(line.az, line.bz, t);
        const y = THREE.MathUtils.lerp(ay + h, by + h, t) - Math.sin(t * Math.PI) * sag;
        curvePts.push(new THREE.Vector3(x, y - 0.08, z));
      }
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const ropeGeo = this.trackGeo(new THREE.TubeGeometry(curve, 12, 0.022, 4, false));
      const rope = new THREE.Mesh(ropeGeo, ropeMat);
      this.group.add(rope);

      // Hanging triangular pennant flags
      for (let f = 1; f <= flagCount; f++) {
        const t = f / (flagCount + 1);
        const pt = curve.getPoint(t);
        const flagMat = this.trackMat(
          createFlatToonMaterial(palette[(li * 2 + f) % palette.length], { side: THREE.DoubleSide })
        );
        const flag = new THREE.Mesh(flagGeo, flagMat);
        flag.position.set(pt.x, pt.y - 0.16, pt.z);
        flag.rotation.x = Math.PI;
        this.group.add(flag);
        this.flutterFlags.push({ mesh: flag, phase: li * 1.4 + f * 0.65 });
      }
    }
  }

  private buildDirectionalSignposts(darkWoodMat: THREE.Material): void {
    const postGeo = this.trackGeo(new THREE.CylinderGeometry(0.065, 0.085, 1.78, 7));
    const capGeo = this.trackGeo(new THREE.ConeGeometry(0.14, 0.16, 4));
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(-0.42, -0.11);
    arrowShape.lineTo(0.28, -0.11);
    arrowShape.lineTo(0.48, 0);
    arrowShape.lineTo(0.28, 0.11);
    arrowShape.lineTo(-0.42, 0.11);
    arrowShape.closePath();
    const arrowGeo = this.trackGeo(
      new THREE.ExtrudeGeometry(arrowShape, { depth: 0.06, bevelEnabled: false })
    );
    arrowGeo.translate(0, 0, -0.03);

    for (const def of DIRECTIONAL_SIGNPOSTS) {
      const sg = new THREE.Group();
      sg.position.set(def.x, getTerrainHeight(def.x, def.z), def.z);
      sg.rotation.y = def.rotY;

      const post = new THREE.Mesh(postGeo, darkWoodMat);
      post.position.y = 0.89;
      const cap = new THREE.Mesh(capGeo, darkWoodMat);
      cap.position.y = 1.84;
      cap.rotation.y = Math.PI / 4;
      sg.add(post, cap);

      for (const a of def.arrows) {
        const boardMat = this.trackMat(createFlatToonMaterial(a.color ?? '#e6be7e'));
        const board = new THREE.Mesh(arrowGeo, boardMat);
        board.position.set(a.dir === 'right' ? 0.22 : -0.22, a.y, 0.07);
        if (a.dir === 'left') board.rotation.y = Math.PI;
        sg.add(board);
      }

      this.group.add(sg);
    }
  }

  private buildFloatingSeeds(): void {
    const seedGeo = this.trackGeo(new THREE.PlaneGeometry(0.11, 0.11));
    const cols = ['#fffdf2', '#ffeef4', '#fff5d4', '#eefbe8'];
    const mats = cols.map((c) =>
      this.trackMat(
        new THREE.MeshBasicMaterial({
          color: c,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      )
    );

    const count = 36;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(seedGeo, mats[i % mats.length]);
      const ox = (Math.random() - 0.5) * SEED_SPAN_XZ;
      const oy = 0.6 + Math.random() * 4.2;
      const oz = (Math.random() - 0.5) * SEED_SPAN_XZ;
      m.position.set(ox, oy, oz);
      this.group.add(m);
      this.seeds.push({
        mesh: m,
        ox,
        oy,
        oz,
        speedX: 0.45 + Math.random() * 0.65,
        speedY: 0.14 + Math.random() * 0.18,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private buildFlowerBoxButterflies(): void {
    const wingGeo = this.trackGeo(new THREE.BufferGeometry());
    wingGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [0, 0, 0, 0.15, 0.02, 0.09, 0.1, 0.01, -0.09],
        3
      )
    );
    wingGeo.computeVertexNormals();

    const colors = ['#ffb7d5', '#ffe169', '#99dcff', '#ffd199', '#dcc2ff'];
    const mats = colors.map((c) =>
      this.trackMat(new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }))
    );

    // Pair animated butterflies right above the new roadside flower boxes
    ROADSIDE_FLOWER_BOXES.forEach((f, idx) => {
      const bg = new THREE.Group();
      const mat = mats[idx % mats.length];
      const lw = new THREE.Mesh(wingGeo, mat);
      lw.scale.x = -1;
      const rw = new THREE.Mesh(wingGeo, mat);
      bg.add(lw, rw);

      const y = getTerrainHeight(f.x, f.z) + 1.08 + (idx % 2) * 0.25;
      bg.position.set(f.x, y, f.z);
      this.group.add(bg);
      this.butterflies.push({
        group: bg,
        leftWing: lw,
        rightWing: rw,
        centerX: f.x,
        centerY: y,
        centerZ: f.z,
        radius: 1.0 + (idx % 3) * 0.35,
        speed: 0.72 + (idx % 3) * 0.16,
        phase: idx * 1.37,
        prevX: f.x,
        prevZ: f.z,
      });
    });
  }

  private buildFenceBirds(): void {
    const bodyGeo = this.trackGeo(new THREE.SphereGeometry(0.115, 7, 5));
    const headGeo = this.trackGeo(new THREE.SphereGeometry(0.08, 6, 5));
    const beakGeo = this.trackGeo(new THREE.ConeGeometry(0.032, 0.08, 4));
    beakGeo.rotateX(Math.PI / 2);
    const wingGeo = this.trackGeo(new THREE.PlaneGeometry(0.18, 0.1));
    wingGeo.translate(0.09, 0, 0);

    const birdPalettes = ['#e87858', '#6da8d6', '#e8c456', '#8ec07c'];
    const beakMat = this.trackMat(createFlatToonMaterial('#f5a642'));

    // Perch cozy little songbirds along selected split-rail fences
    const chosenIndices = [1, 2, 3, 5, 6, 8, 9, 10, 12];
    chosenIndices.forEach((fi, bi) => {
      const seg = FENCE_SEGMENTS[fi];
      if (!seg) return;
      const cosR = Math.cos(seg.rotY);
      const sinR = Math.sin(seg.rotY);
      const lx = bi % 2 === 0 ? -0.45 : 0.45;
      const bx = seg.x + lx * cosR;
      const bz = seg.z - lx * sinR;
      const by = getTerrainHeight(bx, bz) + 0.73;

      const bg = new THREE.Group();
      const bodyMat = this.trackMat(
        createFlatToonMaterial(birdPalettes[bi % birdPalettes.length], { side: THREE.DoubleSide })
      );
      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.scale.set(0.9, 0.85, 1.25);
      const head = new THREE.Mesh(headGeo, bodyMat);
      head.position.set(0, 0.08, 0.1);
      const beak = new THREE.Mesh(beakGeo, beakMat);
      beak.position.set(0, 0.08, 0.19);
      const lw = new THREE.Mesh(wingGeo, bodyMat);
      lw.position.set(-0.04, 0.04, 0);
      lw.scale.x = -1;
      const rw = new THREE.Mesh(wingGeo, bodyMat);
      rw.position.set(0.04, 0.04, 0);

      bg.add(body, head, beak, lw, rw);
      const perchYaw = seg.rotY + (bi % 2 === 0 ? 0.4 : -0.4);
      bg.position.set(bx, by, bz);
      bg.rotation.y = perchYaw;
      this.group.add(bg);

      this.fenceBirds.push({
        group: bg,
        leftWing: lw,
        rightWing: rw,
        perchPos: new THREE.Vector3(bx, by, bz),
        perchYaw,
        state: 'perched',
        flyVel: new THREE.Vector3(),
        flyTimer: 0,
        phase: bi * 1.9,
      });
    });
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3): void {
    const safeDt = Math.min(dt, 0.06);

    // 1. Gently fluttering hanging pennant flags
    for (let i = 0; i < this.flutterFlags.length; i++) {
      const f = this.flutterFlags[i];
      f.mesh.rotation.z = Math.sin(elapsed * 2.8 + f.phase) * 0.2;
      f.mesh.rotation.x = Math.PI + Math.cos(elapsed * 2.1 + f.phase * 1.2) * 0.14;
    }

    // 2. Floating dandelion seeds & meadow petals around Rowan
    const half = SEED_SPAN_XZ * 0.5;
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i];
      const wx = s.ox + elapsed * s.speedX + Math.sin(elapsed * 0.9 + s.phase) * 1.4;
      const wz = s.oz + Math.cos(elapsed * 0.65 + s.phase) * 1.8;
      const wy = ((s.oy - elapsed * s.speedY) % 4.4 + 4.4) % 4.4 + 0.55;

      const rx = (((wx - (playerPos.x - half)) % SEED_SPAN_XZ) + SEED_SPAN_XZ) % SEED_SPAN_XZ;
      const rz = (((wz - (playerPos.z - half)) % SEED_SPAN_XZ) + SEED_SPAN_XZ) % SEED_SPAN_XZ;
      s.mesh.position.set(playerPos.x - half + rx, wy + Math.sin(elapsed * 1.7 + s.phase) * 0.18, playerPos.z - half + rz);
      s.mesh.rotation.set(elapsed * 0.9 + s.phase, elapsed * 1.2 + s.phase, Math.sin(elapsed + s.phase) * 0.6);
    }

    // 3. Butterflies dancing near roadside flower boxes
    for (let i = 0; i < this.butterflies.length; i++) {
      const b = this.butterflies[i];
      const a = elapsed * b.speed + b.phase;
      const nx = b.centerX + Math.cos(a) * b.radius;
      const nz = b.centerZ + Math.sin(a * 1.6 + b.phase) * b.radius * 0.72;
      const ny = b.centerY + Math.sin(elapsed * 2.8 + b.phase) * 0.24;
      b.group.position.set(nx, ny, nz);
      if (Math.abs(nx - b.prevX) + Math.abs(nz - b.prevZ) > 0.001) {
        b.group.rotation.y = Math.atan2(nx - b.prevX, nz - b.prevZ);
      }
      b.prevX = nx;
      b.prevZ = nz;
      const flap = Math.sin(elapsed * 14 + b.phase) * 0.85;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // 4. Birds perched on fences that fly away when Rowan runs near
    for (let i = 0; i < this.fenceBirds.length; i++) {
      const bird = this.fenceBirds[i];
      const dx = playerPos.x - bird.perchPos.x;
      const dz = playerPos.z - bird.perchPos.z;
      const distSq = dx * dx + dz * dz;

      if (bird.state === 'perched') {
        if (distSq < BIRD_SCARE_DIST_SQ) {
          bird.state = 'flying';
          bird.flyTimer = 0;
          const awayLen = Math.hypot(dx, dz) || 1;
          bird.flyVel.set((-dx / awayLen) * 5.8 + (Math.random() - 0.5) * 1.6, 3.8 + Math.random() * 1.4, (-dz / awayLen) * 5.8 + (Math.random() - 0.5) * 1.6);
        } else {
          // Cute idle hop & head turn on the fence rail
          const bob = Math.max(0, Math.sin(elapsed * 3.2 + bird.phase)) * 0.035;
          bird.group.position.set(bird.perchPos.x, bird.perchPos.y + bob, bird.perchPos.z);
          bird.group.rotation.y = bird.perchYaw + Math.sin(elapsed * 1.1 + bird.phase) * 0.45;
          bird.leftWing.rotation.z = 0.25;
          bird.rightWing.rotation.z = -0.25;
        }
      } else if (bird.state === 'flying') {
        bird.flyTimer += safeDt;
        bird.group.position.addScaledVector(bird.flyVel, safeDt);
        bird.flyVel.y += 0.35 * safeDt;
        bird.group.rotation.y = Math.atan2(bird.flyVel.x, bird.flyVel.z);
        const flap = Math.sin(elapsed * 26 + bird.phase) * 1.05;
        bird.leftWing.rotation.z = flap;
        bird.rightWing.rotation.z = -flap;

        if (bird.flyTimer > 4.2 && distSq > BIRD_RETURN_DIST_SQ) {
          bird.state = 'returning';
        }
      } else {
        // Glide softly back to the fence perch once Rowan leaves
        const toPerchX = bird.perchPos.x - bird.group.position.x;
        const toPerchY = bird.perchPos.y - bird.group.position.y;
        const toPerchZ = bird.perchPos.z - bird.group.position.z;
        const d = Math.hypot(toPerchX, toPerchY, toPerchZ);
        if (d < 0.25) {
          bird.state = 'perched';
          bird.group.position.copy(bird.perchPos);
        } else {
          const speed = Math.min(d, 6.2 * safeDt);
          bird.group.position.x += (toPerchX / d) * speed;
          bird.group.position.y += (toPerchY / d) * speed;
          bird.group.position.z += (toPerchZ / d) * speed;
          bird.group.rotation.y = Math.atan2(toPerchX, toPerchZ);
          const flap = Math.sin(elapsed * 18 + bird.phase) * 0.78;
          bird.leftWing.rotation.z = flap;
          bird.rightWing.rotation.z = -flap;
        }
      }
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
  }
}
