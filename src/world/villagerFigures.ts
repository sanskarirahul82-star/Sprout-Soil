import * as THREE from 'three';
import type { VillagerId } from '../systems/types';
import { createFlatToonMaterial, createToonMaterial, getProceduralTexture } from './toonMaterials';
import {
  TOWNSFOLK_ROUTES,
  VILLAGER_SPOTS,
  getTerrainHeight,
  type TownsfolkRouteDef,
} from './worldLayout';

interface FigureEntry {
  id: VillagerId;
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  bubble: THREE.Sprite;
  hitMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseYaw: number;
  phase: number;
  bubbleColor: string;
  bubbleSymbol: string;
}

interface TownsfolkWalker {
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  route: TownsfolkRouteDef;
  waypointIdx: number;
  posX: number;
  posZ: number;
  yaw: number;
  pauseTimer: number;
  stridePhase: number;
  phase: number;
}

const VILLAGER_STYLE: Record<
  VillagerId,
  { hair: string; outfit: string; accent: string; skin: string; rim: string; symbol: string }
> = {
  mei: {
    hair: '#3b5245',
    outfit: '#66a674',
    accent: '#ebf7de',
    skin: '#fae1cf',
    rim: '#d7ffd4',
    symbol: '♥',
  },
  barnaby: {
    hair: '#6e452a',
    outfit: '#cc7b3d',
    accent: '#f5e4bc',
    skin: '#f0cbb0',
    rim: '#ffe0b3',
    symbol: '!',
  },
  sora: {
    hair: '#5064a6',
    outfit: '#eaba58',
    accent: '#4a4f7d',
    skin: '#fbe6d6',
    rim: '#fff0be',
    symbol: '★',
  },
  kiki: {
    hair: '#a64b5e',
    outfit: '#dc6d87',
    accent: '#fff3d6',
    skin: '#f6d6c1',
    rim: '#ffd9e3',
    symbol: '♥',
  },
};

function makeBubbleTexture(color: string, symbol: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(255, 248, 232, 0.96)';
  ctx.beginPath();
  ctx.arc(48, 42, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(40, 68);
  ctx.lineTo(48, 84);
  ctx.lineTo(56, 68);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(symbol, 48, 44);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBubbleSprite(color: string, symbol: string): THREE.Sprite {
  const tex = makeBubbleTexture(color, symbol);
  const spr = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      toneMapped: false,
      depthWrite: false,
    })
  );
  spr.scale.set(0.64, 0.64, 1);
  return spr;
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

export class VillagerFigures {
  public readonly group = new THREE.Group();
  public readonly hitMeshes: THREE.Mesh[] = [];
  private readonly entries: FigureEntry[] = [];
  private readonly townsfolk: TownsfolkWalker[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    this.group.name = 'villagers';

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    // Shared smooth geometries reused across ALL villagers & wandering townsfolk
    const dressPts = [
      new THREE.Vector2(0, 0.08),
      new THREE.Vector2(0.355, 0.1),
      new THREE.Vector2(0.31, 0.3),
      new THREE.Vector2(0.245, 0.56),
      new THREE.Vector2(0.205, 0.74),
      new THREE.Vector2(0.145, 0.8),
      new THREE.Vector2(0, 0.82),
    ];
    const dressGeo = trackGeo(new THREE.LatheGeometry(dressPts, 14));
    const coatPts = [
      new THREE.Vector2(0, 0.14),
      new THREE.Vector2(0.32, 0.16),
      new THREE.Vector2(0.295, 0.38),
      new THREE.Vector2(0.275, 0.62),
      new THREE.Vector2(0.225, 0.78),
      new THREE.Vector2(0.14, 0.82),
      new THREE.Vector2(0, 0.83),
    ];
    const coatGeo = trackGeo(new THREE.LatheGeometry(coatPts, 14));
    const headGeo = trackGeo(new THREE.SphereGeometry(0.278, 15, 12));
    const hairDomeGeo = trackGeo(new THREE.SphereGeometry(0.302, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.64));
    const armGeo = trackGeo(new THREE.CapsuleGeometry(0.056, 0.18, 5, 8));
    const handGeo = trackGeo(new THREE.SphereGeometry(0.052, 7, 6));
    const legGeo = trackGeo(new THREE.CapsuleGeometry(0.062, 0.14, 4, 8));
    const bootGeo = trackGeo(new THREE.CapsuleGeometry(0.062, 0.08, 4, 8));
    const scarfGeo = trackGeo(new THREE.TorusGeometry(0.195, 0.05, 7, 14));
    const shadowGeo = trackGeo(new THREE.CircleGeometry(0.42, 14));
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.034, 7, 6));
    const glintGeo = trackGeo(new THREE.SphereGeometry(0.012, 6, 5));
    const cheekGeo = trackGeo(new THREE.CircleGeometry(0.042, 8));
    const smileGeo = trackGeo(new THREE.TorusGeometry(0.032, 0.006, 5, 9, Math.PI));

    const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#2b221e' }));
    const glintMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    const smileMat = trackMat(new THREE.MeshBasicMaterial({ color: '#6e4032' }));
    const cheekMat = trackMat(createFlatToonMaterial('#f29c9e', { transparent: true, opacity: 0.65 }));
    const bootMat = trackMat(createFlatToonMaterial('#5c3d26'));
    const shadowMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x24331d,
        transparent: true,
        opacity: 0.25,
        depthWrite: false,
      })
    );
    const timberTex = getProceduralTexture('timber', 1, 1);

    const ids: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];
    ids.forEach((id, idx) => {
      const s = VILLAGER_STYLE[id];
      const spot = VILLAGER_SPOTS[id];
      const groundY = getTerrainHeight(spot.x, spot.z);

      const g = new THREE.Group();
      g.name = `villager_${id}`;
      g.position.set(spot.x, groundY, spot.z);
      g.rotation.y = spot.yaw;

      const body = new THREE.Group();
      g.add(body);

      const headGroup = new THREE.Group();
      headGroup.position.y = 1.04;
      body.add(headGroup);

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      g.add(shadow);

      const outfitMat = trackMat(createFlatToonMaterial(s.outfit, { rimStrength: 0.3, rimColor: s.rim }));
      const accentMat = trackMat(createFlatToonMaterial(s.accent, { rimStrength: 0.24 }));
      const skinMat = trackMat(createFlatToonMaterial(s.skin, { rimStrength: 0.28, rimColor: '#fff0d6' }));
      const hairMat = trackMat(createFlatToonMaterial(s.hair, { rimStrength: 0.22, rimColor: s.rim }));

      // Smooth LatheGeometry silhouette tailored per character
      const torso = new THREE.Mesh(id === 'barnaby' ? coatGeo : dressGeo, outfitMat);
      torso.scale.set(id === 'barnaby' ? 1.12 : 1.0, 1.0, id === 'barnaby' ? 0.96 : 0.94);
      torso.castShadow = true;
      torso.receiveShadow = true;
      body.add(torso);

      // Rounded boots
      for (const side of [-1, 1]) {
        const boot = new THREE.Mesh(bootGeo, bootMat);
        boot.rotation.x = Math.PI / 2;
        boot.position.set(side * 0.11, 0.06, 0.035);
        body.add(boot);
      }

      // Articulated CapsuleGeometry arms
      const leftArm = new THREE.Group();
      const rightArm = new THREE.Group();
      const buildArm = (pivot: THREE.Group, side: -1 | 1) => {
        pivot.position.set(side * (id === 'barnaby' ? 0.28 : 0.24), 0.72, 0.0);
        const arm = new THREE.Mesh(armGeo, outfitMat);
        arm.position.set(side * 0.02, -0.1, 0.01);
        arm.rotation.z = side * 0.2;
        arm.castShadow = true;
        const hand = new THREE.Mesh(handGeo, skinMat);
        hand.position.set(side * 0.04, -0.22, 0.025);
        pivot.add(arm, hand);
        body.add(pivot);
      };
      buildArm(leftArm, -1);
      buildArm(rightArm, 1);

      // Scarf / collar
      const scarf = new THREE.Mesh(scarfGeo, accentMat);
      scarf.position.y = 0.79;
      scarf.rotation.x = Math.PI / 2;
      body.add(scarf);

      // Expressive chibi head
      const head = new THREE.Mesh(headGeo, skinMat);
      head.castShadow = true;
      headGroup.add(head);

      const hair = new THREE.Mesh(hairDomeGeo, hairMat);
      hair.position.set(0, 0.025, -0.02);
      hair.rotation.x = -0.22;
      hair.castShadow = true;
      headGroup.add(hair);

      // Role-specific sculpted accessories
      if (id === 'mei') {
        // Long graceful flowing bob + side locks + leaf hairpin + botanical satchel
        const backHair = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.18, 0.26, 5, 10)),
          hairMat
        );
        backHair.position.set(0, -0.1, -0.16);
        backHair.scale.set(1.25, 1.0, 0.65);
        headGroup.add(backHair);

        for (const side of [-1, 1]) {
          const lock = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.055, 0.2, 4, 7)), hairMat);
          lock.position.set(side * 0.23, -0.06, 0.08);
          lock.rotation.z = side * -0.14;
          headGroup.add(lock);
        }

        const leaf = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.11, 7, 6)),
          trackMat(createFlatToonMaterial('#8cd46b', { rimStrength: 0.34, rimColor: '#e8ffd1' }))
        );
        leaf.position.set(0.21, 0.25, 0.09);
        leaf.scale.set(1.48, 0.4, 0.68);
        leaf.rotation.z = 0.48;
        headGroup.add(leaf);

        const satchel = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.075, 0.08, 4, 8)),
          trackMat(createToonMaterial({ color: '#9c6e44', map: timberTex, rimStrength: 0.2 }))
        );
        satchel.position.set(0.25, 0.42, -0.02);
        satchel.scale.set(0.65, 1.0, 1.0);
        satchel.rotation.z = -0.16;
        body.add(satchel);
      } else if (id === 'barnaby') {
        // Carpenter cap with curved brim + rounded apron & tool belt
        const capMat = trackMat(createFlatToonMaterial('#5c4530', { rimStrength: 0.24 }));
        const cap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.305, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)), capMat);
        cap.position.y = 0.14;
        cap.scale.set(1.06, 0.85, 1.08);
        cap.castShadow = true;
        const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.26, 0.032, 12, 1, false, -Math.PI * 0.42, Math.PI * 0.84)), capMat);
        brim.position.set(0, 0.16, 0.17);
        headGroup.add(cap, brim);

        const apron = new THREE.Mesh(
          trackGeo(new THREE.CapsuleGeometry(0.14, 0.26, 5, 10)),
          trackMat(createToonMaterial({ color: '#8f5d38', map: timberTex, rimStrength: 0.2 }))
        );
        apron.position.set(0, 0.44, 0.22);
        apron.scale.set(1.15, 1.0, 0.35);
        apron.rotation.x = -0.1;
        body.add(apron);
      } else if (id === 'sora') {
        // Merchant fox-ear headband + pendant brooch + short cloak collar
        const earGeo = trackGeo(new THREE.ConeGeometry(0.088, 0.22, 8));
        const earMat = trackMat(createFlatToonMaterial('#eaba58', { rimStrength: 0.32, rimColor: '#fff5cc' }));
        for (const side of [-1, 1]) {
          const ear = new THREE.Mesh(earGeo, earMat);
          ear.position.set(side * 0.175, 0.31, 0.02);
          ear.rotation.z = side * -0.22;
          headGroup.add(ear);
        }
        const cape = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.21, 0.34, 0.26, 12)),
          accentMat
        );
        cape.position.y = 0.67;
        body.add(cape);
        const brooch = new THREE.Mesh(
          trackGeo(new THREE.OctahedronGeometry(0.056, 0)),
          trackMat(createFlatToonMaterial('#6be0d6', { emissive: '#35a6a0', emissiveIntensity: 0.25 }))
        );
        brooch.position.set(0, 0.72, 0.245);
        body.add(brooch);
      } else if (id === 'kiki') {
        // Scalloped mushroom-cap beret with cream spots
        const beretPts = [
          new THREE.Vector2(0, 0.24),
          new THREE.Vector2(0.26, 0.21),
          new THREE.Vector2(0.41, 0.11),
          new THREE.Vector2(0.42, 0.02),
          new THREE.Vector2(0.24, -0.01),
        ];
        const beret = new THREE.Mesh(
          trackGeo(new THREE.LatheGeometry(beretPts, 16)),
          trackMat(createFlatToonMaterial('#d94d5b', { rimStrength: 0.3, rimColor: '#ffd4c7' }))
        );
        beret.position.set(0, 0.2, 0);
        beret.castShadow = true;
        headGroup.add(beret);

        const spotMat = trackMat(createFlatToonMaterial('#fff4df'));
        const spotGeo = trackGeo(new THREE.SphereGeometry(0.058, 7, 6));
        const spots: Array<[number, number, number, number]> = [
          [0.19, 0.33, 0.15, 1.1],
          [-0.22, 0.31, 0.11, 0.92],
          [0.02, 0.36, -0.2, 1.0],
          [-0.08, 0.35, 0.22, 0.85],
        ];
        for (const [sx, sy, sz, sc] of spots) {
          const dot = new THREE.Mesh(spotGeo, spotMat);
          dot.position.set(sx, sy, sz);
          dot.scale.set(sc, 0.45 * sc, sc);
          headGroup.add(dot);
        }
      }

      // Expressive face
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(side * 0.095, -0.01, 0.248);
        eye.scale.set(0.9, 1.14, 0.58);
        const glint = new THREE.Mesh(glintGeo, glintMat);
        glint.position.set(side * 0.095 + 0.011, 0.008, 0.268);
        const cheek = new THREE.Mesh(cheekGeo, cheekMat);
        cheek.position.set(side * 0.152, -0.056, 0.236);
        cheek.rotation.y = side * 0.42;
        cheek.scale.set(1.1, 0.7, 1.0);
        headGroup.add(eye, glint, cheek);
      }
      const smile = new THREE.Mesh(smileGeo, smileMat);
      smile.position.set(0, -0.068, 0.258);
      smile.rotation.x = Math.PI - 0.15;
      headGroup.add(smile);

      // Floating speech/event bubble
      const bubble = makeBubbleSprite(s.outfit, s.symbol);
      bubble.position.set(0, 1.94, 0);
      g.add(bubble);

      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.62, 0.62, 1.95, 8)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.y = 0.97;
      hitMesh.userData = { type: 'villager', villagerId: id };
      g.add(hitMesh);

      this.group.add(g);
      this.hitMeshes.push(hitMesh);
      this.entries.push({
        id,
        group: g,
        body,
        head: headGroup,
        leftArm,
        rightArm,
        bubble,
        hitMesh,
        basePos: new THREE.Vector3(spot.x, groundY, spot.z),
        baseYaw: spot.yaw,
        phase: idx * 1.4,
        bubbleColor: s.outfit,
        bubbleSymbol: s.symbol,
      });
    });

    // ---------- 5 Wandering Background Townsfolk ----------
    const strawMat = trackMat(createFlatToonMaterial('#e5c16c'));
    const capBrGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 0.08, 12));
    const hatTopGeo = trackGeo(new THREE.SphereGeometry(0.295, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.54));

    TOWNSFOLK_ROUTES.forEach((route, idx) => {
      const start = route.waypoints[0];
      const next = route.waypoints[1] ?? start;
      const g = new THREE.Group();
      g.name = route.id;
      const initYaw = Math.atan2(next.x - start.x, next.z - start.z);
      g.position.set(start.x, getTerrainHeight(start.x, start.z), start.z);
      g.rotation.y = initYaw;

      const body = new THREE.Group();
      g.add(body);
      const headGroup = new THREE.Group();
      headGroup.position.y = 1.02;
      body.add(headGroup);

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      g.add(shadow);

      const coatMat = trackMat(createFlatToonMaterial(route.coat, { rimStrength: 0.22 }));
      const accentMat = trackMat(createFlatToonMaterial(route.accent));
      const skinMat = trackMat(createFlatToonMaterial(route.skin, { rimStrength: 0.22 }));
      const hairMat = trackMat(createFlatToonMaterial(route.hair));

      const torso = new THREE.Mesh(route.hat === 'bonnet' || route.hat === 'kerchief' ? dressGeo : coatGeo, coatMat);
      torso.scale.setScalar(0.94);
      torso.castShadow = true;
      body.add(torso);

      const scarf = new THREE.Mesh(scarfGeo, accentMat);
      scarf.position.y = 0.77;
      scarf.scale.setScalar(0.94);
      scarf.rotation.x = Math.PI / 2;
      body.add(scarf);

      const leftLeg = new THREE.Group();
      const rightLeg = new THREE.Group();
      leftLeg.position.set(-0.1, 0.24, 0);
      rightLeg.position.set(0.1, 0.24, 0);
      for (const lp of [leftLeg, rightLeg]) {
        const lg = new THREE.Mesh(legGeo, bootMat);
        lg.position.y = -0.1;
        const bt = new THREE.Mesh(bootGeo, bootMat);
        bt.rotation.x = Math.PI / 2;
        bt.position.set(0, -0.18, 0.03);
        lp.add(lg, bt);
        body.add(lp);
      }

      const leftArm = new THREE.Group();
      const rightArm = new THREE.Group();
      leftArm.position.set(-0.22, 0.7, 0);
      rightArm.position.set(0.22, 0.7, 0);
      for (const [ap, side] of [
        [leftArm, -1],
        [rightArm, 1],
      ] as Array<[THREE.Group, number]>) {
        const arm = new THREE.Mesh(armGeo, coatMat);
        arm.position.set(side * 0.02, -0.1, 0);
        arm.rotation.z = side * 0.16;
        const hand = new THREE.Mesh(handGeo, skinMat);
        hand.position.set(side * 0.035, -0.21, 0.015);
        ap.add(arm, hand);
        body.add(ap);
      }

      const head = new THREE.Mesh(headGeo, skinMat);
      head.scale.setScalar(0.94);
      head.castShadow = true;
      const hair = new THREE.Mesh(hairDomeGeo, hairMat);
      hair.position.set(0, 0.02, -0.02);
      hair.scale.setScalar(0.94);
      hair.rotation.x = -0.2;
      headGroup.add(head, hair);

      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(side * 0.088, -0.01, 0.232);
        eye.scale.set(0.84, 1.05, 0.55);
        headGroup.add(eye);
      }

      // Simple charming hat silhouette per townsfolk
      if (route.hat === 'straw') {
        const brim = new THREE.Mesh(capBrGeo, strawMat);
        brim.position.y = 0.17;
        const crown = new THREE.Mesh(hatTopGeo, strawMat);
        crown.scale.set(0.76, 0.65, 0.76);
        crown.position.y = 0.17;
        headGroup.add(brim, crown);
      } else if (route.hat === 'cap') {
        const cap = new THREE.Mesh(hatTopGeo, accentMat);
        cap.position.y = 0.12;
        cap.scale.set(0.98, 0.85, 0.98);
        headGroup.add(cap);
      } else if (route.hat === 'bonnet' || route.hat === 'kerchief') {
        const wrap = new THREE.Mesh(hatTopGeo, accentMat);
        wrap.position.set(0, 0.1, -0.02);
        wrap.scale.set(1.06, 0.92, 1.02);
        headGroup.add(wrap);
      }

      // Slightly shorter than hero cast so named villagers remain visually prominent
      g.scale.setScalar(0.9);
      this.group.add(g);

      this.townsfolk.push({
        group: g,
        body,
        head: headGroup,
        leftArm,
        rightArm,
        leftLeg,
        rightLeg,
        route,
        waypointIdx: route.waypoints.length > 1 ? 1 : 0,
        posX: start.x,
        posZ: start.z,
        yaw: initYaw,
        pauseTimer: idx * 0.8,
        stridePhase: idx * 1.1,
        phase: idx * 1.7,
      });
    });
  }

  public getPosition(id: VillagerId): THREE.Vector3 {
    for (let i = 0; i < this.entries.length; i++) {
      if (this.entries[i].id === id) return this.entries[i].basePos;
    }
    return new THREE.Vector3();
  }

  public getVillagerPositions(): { id: VillagerId; pos: THREE.Vector3 }[] {
    return this.entries.map((e) => ({ id: e.id, pos: e.basePos }));
  }

  public setBubbleVisible(id: VillagerId, visible: boolean): void {
    for (let i = 0; i < this.entries.length; i++) {
      if (this.entries[i].id === id) {
        this.entries[i].bubble.visible = visible;
        return;
      }
    }
  }

  public setBubbleSymbol(id: VillagerId, symbol: string): void {
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (e.id === id) {
        if (e.bubbleSymbol === symbol) return;
        e.bubbleSymbol = symbol;
        const mat = e.bubble.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.map = makeBubbleTexture(e.bubbleColor, symbol);
        mat.needsUpdate = true;
        return;
      }
    }
  }

  public update(elapsed: number, dt = 0.016): void {
    // Named hero villagers gentle lively idle animations
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      e.body.position.y = Math.abs(Math.sin(elapsed * 2.1 + e.phase)) * 0.048;
      e.body.rotation.z = Math.sin(elapsed * 1.3 + e.phase) * 0.032;
      e.head.rotation.y = Math.sin(elapsed * 0.85 + e.phase * 1.7) * 0.16;
      e.head.rotation.x = Math.sin(elapsed * 1.5 + e.phase) * 0.035;
      e.leftArm.rotation.x = Math.sin(elapsed * 1.6 + e.phase) * 0.06;
      e.rightArm.rotation.x = -Math.sin(elapsed * 1.6 + e.phase) * 0.06;
      if (e.bubble.visible) {
        e.bubble.position.y = 1.94 + Math.sin(elapsed * 3.2 + e.phase) * 0.08;
      }
    }

    // Wandering background townsfolk walking along village roads & pausing near stalls
    const safeDt = Math.min(dt, 0.06);
    for (let i = 0; i < this.townsfolk.length; i++) {
      const w = this.townsfolk[i];
      const target = w.route.waypoints[w.waypointIdx];
      const dx = target.x - w.posX;
      const dz = target.z - w.posZ;
      const dist = Math.hypot(dx, dz);

      if (w.pauseTimer > 0) {
        w.pauseTimer -= safeDt;
        // Relaxed idling animation looking around near stalls/bridges
        w.body.position.y = Math.abs(Math.sin(elapsed * 2.0 + w.phase)) * 0.03;
        w.head.rotation.y = Math.sin(elapsed * 0.9 + w.phase) * 0.28;
        w.leftLeg.rotation.x *= 0.85;
        w.rightLeg.rotation.x *= 0.85;
        w.leftArm.rotation.x *= 0.85;
        w.rightArm.rotation.x *= 0.85;
        continue;
      }

      if (dist < 0.25) {
        w.waypointIdx = (w.waypointIdx + 1) % w.route.waypoints.length;
        w.pauseTimer = w.route.pauseSeconds;
        continue;
      }

      const step = Math.min(dist, w.route.speed * safeDt);
      w.posX += (dx / dist) * step;
      w.posZ += (dz / dist) * step;
      const targetYaw = Math.atan2(dx, dz);
      w.yaw += shortestAngleDiff(w.yaw, targetYaw) * Math.min(1, safeDt * 6);

      w.group.position.set(w.posX, getTerrainHeight(w.posX, w.posZ), w.posZ);
      w.group.rotation.y = w.yaw;

      w.stridePhase += safeDt * (w.route.speed * 4.2);
      const swing = Math.sin(w.stridePhase);
      w.body.position.y = Math.abs(swing) * 0.055;
      w.head.rotation.y = 0;
      w.leftLeg.rotation.x = swing * 0.55;
      w.rightLeg.rotation.x = -swing * 0.55;
      w.leftArm.rotation.x = -swing * 0.45;
      w.rightArm.rotation.x = swing * 0.45;
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
  }
}
