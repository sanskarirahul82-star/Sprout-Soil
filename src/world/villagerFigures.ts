import * as THREE from 'three';
import type { VillagerId } from '../systems/types';

interface FigureEntry {
  id: VillagerId;
  group: THREE.Group;
  body: THREE.Group;
  bubble: THREE.Sprite;
  hitMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseYaw: number;
  phase: number;
}

const VILLAGER_STYLE: Record<
  VillagerId,
  { pos: [number, number, number]; yaw: number; hair: string; outfit: string; accent: string; skin: string }
> = {
  mei: {
    pos: [-4.6, 0, 2.2],
    yaw: 0.9,
    hair: '#3e5446',
    outfit: '#6fa87a',
    accent: '#e7f5dc',
    skin: '#fae1cf',
  },
  barnaby: {
    pos: [4.8, 0, -3.5],
    yaw: -0.95,
    hair: '#784e32',
    outfit: '#c97b3e',
    accent: '#f2e0b6',
    skin: '#f0cbb0',
  },
  sora: {
    pos: [6.0, 0, 2.0],
    yaw: -1.45,
    hair: '#5869a6',
    outfit: '#e8b959',
    accent: '#4a4e7a',
    skin: '#fbe6d6',
  },
  kiki: {
    pos: [-5.5, 0, -2.5],
    yaw: 1.2,
    hair: '#a64d5e',
    outfit: '#d96b83',
    accent: '#fff3d6',
    skin: '#f6d6c1',
  },
};

function makeBubbleSprite(color: string, symbol: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = 'rgba(232, 220, 198, 0.95)';
  ctx.beginPath();
  ctx.arc(48, 42, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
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
  const spr = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, toneMapped: false, color: 0xe6dac4 })
  );
  spr.scale.set(0.62, 0.62, 1);
  return spr;
}

export class VillagerFigures {
  public readonly group = new THREE.Group();
  public readonly hitMeshes: THREE.Mesh[] = [];
  private readonly entries: FigureEntry[] = [];

  constructor() {
    this.group.name = 'villagers';
    const ids: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];

    ids.forEach((id, idx) => {
      const s = VILLAGER_STYLE[id];
      const g = new THREE.Group();
      g.position.set(s.pos[0], s.pos[1], s.pos[2]);
      g.rotation.y = s.yaw;

      const body = new THREE.Group();
      g.add(body);

      // Soft ground shadow disc
      const shadow = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 14),
        new THREE.MeshBasicMaterial({ color: 0x24331d, transparent: true, opacity: 0.25 })
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.02;
      g.add(shadow);

      // Skirt / coat / torso
      const dress = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.34, 0.68, 10),
        new THREE.MeshStandardMaterial({ color: s.outfit, roughness: 0.8 })
      );
      dress.position.y = 0.44;
      dress.castShadow = true;
      body.add(dress);

      // Scarf / apron accent
      const scarf = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.055, 7, 12),
        new THREE.MeshStandardMaterial({ color: s.accent, roughness: 0.75 })
      );
      scarf.position.y = 0.78;
      scarf.rotation.x = Math.PI / 2;
      body.add(scarf);

      // Chibi head
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 14, 12),
        new THREE.MeshStandardMaterial({ color: s.skin, roughness: 0.65 })
      );
      head.position.y = 1.04;
      head.castShadow = true;
      body.add(head);

      // Hair dome
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.305, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        new THREE.MeshStandardMaterial({ color: s.hair, roughness: 0.7 })
      );
      hair.position.set(0, 1.06, -0.02);
      hair.rotation.x = -0.18;
      hair.castShadow = true;
      body.add(hair);

      // Distinct silhouette hat/accessory
      if (id === 'kiki') {
        const beret = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 12, 8),
          new THREE.MeshStandardMaterial({ color: '#d94d5b', roughness: 0.75 })
        );
        beret.position.set(0, 1.32, 0);
        beret.scale.set(1.15, 0.42, 1.15);
        beret.castShadow = true;
        body.add(beret);
      } else if (id === 'mei') {
        const leaf = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 6, 5),
          new THREE.MeshStandardMaterial({ color: '#8ad169', roughness: 0.6 })
        );
        leaf.position.set(0.2, 1.29, 0.08);
        leaf.scale.set(1.4, 0.45, 0.7);
        leaf.rotation.z = 0.5;
        body.add(leaf);
      } else if (id === 'barnaby') {
        const cap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.29, 0.31, 0.14, 10),
          new THREE.MeshStandardMaterial({ color: '#5c4632', roughness: 0.85 })
        );
        cap.position.y = 1.27;
        body.add(cap);
      } else if (id === 'sora') {
        const earGeo = new THREE.ConeGeometry(0.085, 0.2, 5);
        const earMat = new THREE.MeshStandardMaterial({ color: '#e8b959', roughness: 0.6 });
        for (const side of [-1, 1]) {
          const ear = new THREE.Mesh(earGeo, earMat);
          ear.position.set(side * 0.17, 1.35, 0.02);
          ear.rotation.z = side * -0.22;
          body.add(ear);
        }
      }

      // Cute eyes
      const eyeMat = new THREE.MeshBasicMaterial({ color: '#2b2420' });
      const eyeGeo = new THREE.SphereGeometry(0.032, 6, 5);
      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.position.set(side * 0.095, 1.03, 0.245);
        body.add(eye);
      }

      // Floating speech/event bubble
      const bubble = makeBubbleSprite(s.outfit, id === 'sora' ? '★' : '♥');
      bubble.position.set(0, 1.88, 0);
      g.add(bubble);

      // Clickable hitbox
      const hitMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.58, 0.58, 1.9, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.position.y = 0.95;
      hitMesh.userData = { type: 'villager', villagerId: id };
      g.add(hitMesh);

      this.group.add(g);
      this.hitMeshes.push(hitMesh);
      this.entries.push({
        id,
        group: g,
        body,
        bubble,
        hitMesh,
        basePos: new THREE.Vector3(...s.pos),
        baseYaw: s.yaw,
        phase: idx * 1.4,
      });
    });
  }

  public getPosition(id: VillagerId): THREE.Vector3 {
    const e = this.entries.find((item) => item.id === id);
    return e ? e.basePos.clone() : new THREE.Vector3();
  }

  public setBubbleVisible(id: VillagerId, visible: boolean): void {
    const e = this.entries.find((item) => item.id === id);
    if (e) e.bubble.visible = visible;
  }

  public update(elapsed: number): void {
    for (const e of this.entries) {
      e.body.position.y = Math.abs(Math.sin(elapsed * 2.1 + e.phase)) * 0.055;
      e.body.rotation.z = Math.sin(elapsed * 1.3 + e.phase) * 0.04;
      if (e.bubble.visible) {
        e.bubble.position.y = 1.88 + Math.sin(elapsed * 3.2 + e.phase) * 0.08;
      }
    }
  }
}
