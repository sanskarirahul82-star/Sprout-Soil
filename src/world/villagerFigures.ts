import * as THREE from 'three';
import type { VillagerId } from '../systems/types';
import { createFlatToonMaterial, createToonMaterial, getProceduralTexture } from './toonMaterials';
import { VILLAGER_SPOTS, getTerrainHeight } from './worldLayout';

interface FigureEntry {
  id: VillagerId;
  group: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  bubble: THREE.Sprite;
  hitMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseYaw: number;
  phase: number;
  bubbleColor: string;
  bubbleSymbol: string;
}

const VILLAGER_STYLE: Record<
  VillagerId,
  { hair: string; outfit: string; accent: string; skin: string; rim: string; symbol: string }
> = {
  mei: {
    hair: '#3b5245',
    outfit: '#6ba878',
    accent: '#e8f5da',
    skin: '#fae1cf',
    rim: '#d7ffd4',
    symbol: '♥',
  },
  barnaby: {
    hair: '#70472c',
    outfit: '#c9783c',
    accent: '#f2e0b6',
    skin: '#f0cbb0',
    rim: '#ffe0b3',
    symbol: '!',
  },
  sora: {
    hair: '#5264a3',
    outfit: '#e8b959',
    accent: '#4a4f7d',
    skin: '#fbe6d6',
    rim: '#fff0be',
    symbol: '★',
  },
  kiki: {
    hair: '#a64b5e',
    outfit: '#d96a84',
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

export class VillagerFigures {
  public readonly group = new THREE.Group();
  public readonly hitMeshes: THREE.Mesh[] = [];
  private readonly entries: FigureEntry[] = [];

  constructor() {
    this.group.name = 'villagers';
    const ids: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];

    const eyeMat = new THREE.MeshBasicMaterial({ color: '#2b221e' });
    const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const cheekMat = createFlatToonMaterial('#f29c9e', { transparent: true, opacity: 0.68 });
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x24331d,
      transparent: true,
      opacity: 0.27,
      depthWrite: false,
    });
    const timberTex = getProceduralTexture('timber', 1, 1);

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

      // Soft ground contact shadow disc
      const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.44, 16), shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.025;
      g.add(shadow);

      // Cel-shaded materials with warm golden-hour Fresnel rim
      const outfitMat = createFlatToonMaterial(s.outfit, { rimStrength: 0.34, rimColor: s.rim });
      const accentMat = createFlatToonMaterial(s.accent, { rimStrength: 0.28 });
      const skinMat = createFlatToonMaterial(s.skin, { rimStrength: 0.32, rimColor: '#fff0d6' });
      const hairMat = createFlatToonMaterial(s.hair, { rimStrength: 0.26, rimColor: s.rim });

      // Coat / dress / apron skirt
      const dress = new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.345, 0.7, 12), outfitMat);
      dress.position.y = 0.44;
      dress.castShadow = true;
      dress.receiveShadow = true;
      body.add(dress);

      // Little boots peeking underneath
      const bootMat = createFlatToonMaterial('#5c3d26');
      for (const side of [-1, 1]) {
        const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.16), bootMat);
        boot.position.set(side * 0.11, 0.055, 0.03);
        body.add(boot);
      }

      // Cozy arms resting at sides
      for (const side of [-1, 1]) {
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.28, 8), outfitMat);
        sleeve.position.set(side * 0.26, 0.64, 0.02);
        sleeve.rotation.z = side * 0.24;
        sleeve.castShadow = true;
        body.add(sleeve);

        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.054, 7, 6), skinMat);
        hand.position.set(side * 0.31, 0.5, 0.035);
        body.add(hand);
      }

      // Scarf / collar accent
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.056, 7, 14), accentMat);
      scarf.position.y = 0.78;
      scarf.rotation.x = Math.PI / 2;
      body.add(scarf);

      // Chibi head
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.285, 15, 12), skinMat);
      head.castShadow = true;
      headGroup.add(head);

      // Hair dome
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.308, 15, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        hairMat
      );
      hair.position.set(0, 0.025, -0.02);
      hair.rotation.x = -0.2;
      hair.castShadow = true;
      headGroup.add(hair);

      // Distinct silhouette accessories matching each villager's story role
      if (id === 'kiki') {
        const beret = new THREE.Mesh(
          new THREE.SphereGeometry(0.365, 14, 9),
          createFlatToonMaterial('#d94d5b', { rimStrength: 0.32, rimColor: '#ffd4c7' })
        );
        beret.position.set(0, 0.28, 0);
        beret.scale.set(1.18, 0.44, 1.18);
        beret.castShadow = true;
        headGroup.add(beret);

        // Cute mushroom-beret cream spots
        const spotMat = createFlatToonMaterial('#fff4df');
        const spots: Array<[number, number, number, number]> = [
          [0.18, 0.36, 0.14, 0.068],
          [-0.2, 0.34, 0.11, 0.056],
          [0.02, 0.39, -0.18, 0.062],
          [-0.08, 0.38, 0.22, 0.052],
        ];
        for (const [sx, sy, sz, sr] of spots) {
          const dot = new THREE.Mesh(new THREE.SphereGeometry(sr, 7, 6), spotMat);
          dot.position.set(sx, sy, sz);
          dot.scale.set(1.0, 0.45, 1.0);
          headGroup.add(dot);
        }
      } else if (id === 'mei') {
        // Botanical leaf hairpin + woven satchel
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.115, 7, 6),
          createFlatToonMaterial('#8cd46b', { rimStrength: 0.36, rimColor: '#e8ffd1' })
        );
        leaf.position.set(0.21, 0.25, 0.08);
        leaf.scale.set(1.45, 0.42, 0.72);
        leaf.rotation.z = 0.5;
        headGroup.add(leaf);

        const satchel = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.16, 0.09),
          createToonMaterial({ color: '#9c6e44', map: timberTex, rimStrength: 0.22 })
        );
        satchel.position.set(0.24, 0.42, -0.04);
        satchel.rotation.z = -0.16;
        body.add(satchel);
      } else if (id === 'barnaby') {
        // Carpenter cap + leather apron front
        const capMat = createFlatToonMaterial('#5c4530', { rimStrength: 0.26 });
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.295, 0.315, 0.15, 12), capMat);
        cap.position.y = 0.24;
        cap.castShadow = true;
        headGroup.add(cap);

        const brim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.035, 0.18), capMat);
        brim.position.set(0, 0.19, 0.25);
        headGroup.add(brim);

        const apron = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.46, 0.05),
          createToonMaterial({ color: '#8f5d38', map: timberTex, rimStrength: 0.2 })
        );
        apron.position.set(0, 0.44, 0.255);
        apron.rotation.x = -0.12;
        body.add(apron);
      } else if (id === 'sora') {
        // Fox-ear merchant hood/headband + sunlit brooch
        const earGeo = new THREE.ConeGeometry(0.088, 0.21, 6);
        const earMat = createFlatToonMaterial('#e8b959', { rimStrength: 0.35, rimColor: '#fff5cc' });
        for (const side of [-1, 1]) {
          const ear = new THREE.Mesh(earGeo, earMat);
          ear.position.set(side * 0.175, 0.31, 0.02);
          ear.rotation.z = side * -0.22;
          headGroup.add(ear);
        }
        const brooch = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.055, 0),
          createFlatToonMaterial('#6be0d6', { emissive: '#35a6a0', emissiveIntensity: 0.25 })
        );
        brooch.position.set(0, 0.72, 0.235);
        body.add(brooch);
      }

      // Expressive eyes with white highlight glints & rosy cheeks
      const eyeGeo = new THREE.SphereGeometry(0.035, 7, 6);
      const glintGeo = new THREE.SphereGeometry(0.012, 6, 5);
      const cheekGeo = new THREE.CircleGeometry(0.044, 8);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(side * 0.098, -0.01, 0.252);
        eye.scale.set(0.9, 1.12, 0.58);
        headGroup.add(eye);

        const glint = new THREE.Mesh(glintGeo, glintMat);
        glint.position.set(side * 0.098 + 0.011, 0.008, 0.272);
        headGroup.add(glint);

        const cheek = new THREE.Mesh(cheekGeo, cheekMat);
        cheek.position.set(side * 0.155, -0.058, 0.24);
        cheek.rotation.y = side * 0.42;
        cheek.scale.set(1.1, 0.7, 1.0);
        headGroup.add(cheek);
      }

      // Floating speech/event bubble
      const bubble = makeBubbleSprite(s.outfit, s.symbol);
      bubble.position.set(0, 1.92, 0);
      g.add(bubble);

      // Generous invisible hitbox for tap raycasting
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.62, 1.95, 8),
        new THREE.MeshBasicMaterial({ visible: false })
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
        bubble,
        hitMesh,
        basePos: new THREE.Vector3(spot.x, groundY, spot.z),
        baseYaw: spot.yaw,
        phase: idx * 1.4,
        bubbleColor: s.outfit,
        bubbleSymbol: s.symbol,
      });
    });
  }

  public getPosition(id: VillagerId): THREE.Vector3 {
    const e = this.entries.find((item) => item.id === id);
    return e ? e.basePos.clone() : new THREE.Vector3();
  }

  public getVillagerPositions(): { id: VillagerId; pos: THREE.Vector3 }[] {
    return this.entries.map((e) => ({ id: e.id, pos: e.basePos.clone() }));
  }

  public setBubbleVisible(id: VillagerId, visible: boolean): void {
    const e = this.entries.find((item) => item.id === id);
    if (e) e.bubble.visible = visible;
  }

  public setBubbleSymbol(id: VillagerId, symbol: string): void {
    const e = this.entries.find((item) => item.id === id);
    if (!e || e.bubbleSymbol === symbol) return;
    e.bubbleSymbol = symbol;
    const mat = e.bubble.material as THREE.SpriteMaterial;
    mat.map?.dispose();
    mat.map = makeBubbleTexture(e.bubbleColor, symbol);
    mat.needsUpdate = true;
  }

  public update(elapsed: number): void {
    for (const e of this.entries) {
      e.body.position.y = Math.abs(Math.sin(elapsed * 2.1 + e.phase)) * 0.052;
      e.body.rotation.z = Math.sin(elapsed * 1.3 + e.phase) * 0.036;
      e.head.rotation.y = Math.sin(elapsed * 0.85 + e.phase * 1.7) * 0.16;
      e.head.rotation.x = Math.sin(elapsed * 1.5 + e.phase) * 0.035;
      if (e.bubble.visible) {
        e.bubble.position.y = 1.92 + Math.sin(elapsed * 3.2 + e.phase) * 0.08;
      }
    }
  }
}
