import * as THREE from 'three';
import type { VillagerId } from '../systems/types';
import {
  CharacterModelLoader,
  buildFallbackHumanoidRig,
  type FallbackHumanoidRig,
  type FallbackHumanoidStyle,
  type LoadedCharacterHandle,
} from './characterModelLoader';
import { getBlobShadowMaterial } from './toonMaterials';
import {
  TOWNSFOLK_ROUTES,
  VILLAGER_SPOTS,
  getTerrainHeight,
  type TownsfolkRouteDef,
} from './worldLayout';

interface FigureEntry {
  id: VillagerId;
  group: THREE.Group;
  fallback: FallbackHumanoidRig;
  loaded: LoadedCharacterHandle | null;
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
  fallback: FallbackHumanoidRig;
  loaded: LoadedCharacterHandle | null;
  route: TownsfolkRouteDef;
  waypointIdx: number;
  posX: number;
  posZ: number;
  yaw: number;
  pauseTimer: number;
  phase: number;
}

const VILLAGER_STYLE: Record<
  VillagerId,
  {
    modelUrl: string;
    targetHeight: number;
    tint: string;
    rim: string;
    symbol: string;
    fallback: FallbackHumanoidStyle;
  }
> = {
  mei: {
    modelUrl: './models/mei.glb',
    targetHeight: 1.56,
    tint: '#e9ffe8',
    rim: '#c8f7c5',
    symbol: '♥',
    fallback: {
      skin: '#fae1cf',
      hair: '#3b5245',
      outfit: '#66a674',
      accent: '#ebf7de',
      trousers: '#4e7556',
      boots: '#694732',
      hat: 'none',
      rimColor: '#d7ffd4',
      heightScale: 0.96,
    },
  },
  barnaby: {
    modelUrl: './models/barnaby.glb',
    targetHeight: 1.66,
    tint: '#fff1dc',
    rim: '#ffd5a3',
    symbol: '!',
    fallback: {
      skin: '#f0cbb0',
      hair: '#6e452a',
      outfit: '#cc7b3d',
      accent: '#f5e4bc',
      trousers: '#5e4532',
      boots: '#473121',
      hat: 'cap',
      hatColor: '#5c4530',
      rimColor: '#ffe0b3',
      heightScale: 1.03,
      broadShoulders: true,
    },
  },
  sora: {
    modelUrl: './models/sora.glb',
    targetHeight: 1.58,
    tint: '#fff5e0',
    rim: '#ffefb8',
    symbol: '★',
    fallback: {
      skin: '#fbe6d6',
      hair: '#5064a6',
      outfit: '#eaba58',
      accent: '#4a4f7d',
      trousers: '#3e4469',
      boots: '#5c3c28',
      hat: 'ears',
      hatColor: '#eaba58',
      rimColor: '#fff0be',
      heightScale: 0.98,
    },
  },
  kiki: {
    modelUrl: './models/kiki.glb',
    targetHeight: 1.52,
    tint: '#ffeef2',
    rim: '#ffd1de',
    symbol: '♥',
    fallback: {
      skin: '#f6d6c1',
      hair: '#a64b5e',
      outfit: '#dc6d87',
      accent: '#fff3d6',
      trousers: '#694552',
      boots: '#593728',
      hat: 'beret',
      hatColor: '#d94d5b',
      rimColor: '#ffd9e3',
      heightScale: 0.94,
    },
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

/**
 * Manages named villagers (Mei, Barnaby, Sora, Kiki) and wandering townsfolk.
 * Each character loads its dedicated `.glb` via CharacterModelLoader (GLTFLoader + AnimationMixer)
 * while showing an articulated low-poly humanoid fallback rig immediately.
 */
export class VillagerFigures {
  public readonly group = new THREE.Group();
  public readonly hitMeshes: THREE.Mesh[] = [];
  private readonly entries: FigureEntry[] = [];
  private readonly townsfolk: TownsfolkWalker[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private disposed = false;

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

    const shadowGeo = trackGeo(new THREE.PlaneGeometry(1.12, 1.12));
    const shadowMat = getBlobShadowMaterial();

    // ---------- 4 Named Hero Villagers ----------
    const ids: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];
    ids.forEach((id, idx) => {
      const s = VILLAGER_STYLE[id];
      const spot = VILLAGER_SPOTS[id];
      const groundY = getTerrainHeight(spot.x, spot.z);

      const g = new THREE.Group();
      g.name = `villager_${id}`;
      g.position.set(spot.x, groundY, spot.z);
      g.rotation.y = spot.yaw;

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.032;
      g.add(shadow);

      const fallback = buildFallbackHumanoidRig(s.fallback);
      g.add(fallback.group);

      const bubble = makeBubbleSprite(s.fallback.outfit, s.symbol);
      bubble.position.set(0, s.targetHeight + 0.56, 0);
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

      const entry: FigureEntry = {
        id,
        group: g,
        fallback,
        loaded: null,
        bubble,
        hitMesh,
        basePos: new THREE.Vector3(spot.x, groundY, spot.z),
        baseYaw: spot.yaw,
        phase: idx * 1.4,
        bubbleColor: s.fallback.outfit,
        bubbleSymbol: s.symbol,
      };
      this.entries.push(entry);

      void CharacterModelLoader.loadCharacter({
        url: s.modelUrl,
        targetHeight: s.targetHeight,
        rimColor: s.rim,
        rimStrength: 0.28,
        colorTint: s.tint,
      })
        .then((handle) => {
          if (this.disposed) {
            handle.dispose();
            return;
          }
          entry.loaded = handle;
          entry.fallback.group.visible = false;
          entry.group.add(handle.root);
          handle.setAnimation('idle', 0.92 + idx * 0.06);
          handle.update(idx * 0.35);
        })
        .catch(() => {
          // Keep articulated fallback rig active
        });
    });

    // ---------- 8 Wandering Background Townsfolk ----------
    TOWNSFOLK_ROUTES.forEach((route, idx) => {
      const start = route.waypoints[0];
      const next = route.waypoints[1] ?? start;
      const g = new THREE.Group();
      g.name = route.id;
      const initYaw = Math.atan2(next.x - start.x, next.z - start.z);
      g.position.set(start.x, getTerrainHeight(start.x, start.z), start.z);
      g.rotation.y = initYaw;

      const shadow = new THREE.Mesh(shadowGeo, shadowMat);
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.032;
      shadow.scale.setScalar(0.92);
      g.add(shadow);

      const fallback = buildFallbackHumanoidRig({
        skin: route.skin,
        hair: route.hair,
        outfit: route.coat,
        accent: route.accent,
        trousers: '#4d4742',
        boots: '#523824',
        hat: route.hat === 'none' ? 'none' : route.hat,
        hatColor: route.hat === 'straw' ? '#e5c16c' : route.accent,
        heightScale: 0.9,
      });
      g.add(fallback.group);
      this.group.add(g);

      const walker: TownsfolkWalker = {
        group: g,
        fallback,
        loaded: null,
        route,
        waypointIdx: route.waypoints.length > 1 ? 1 : 0,
        posX: start.x,
        posZ: start.z,
        yaw: initYaw,
        pauseTimer: 0,
        phase: idx * 1.7,
      };
      this.townsfolk.push(walker);

      const modelNum = (idx % 6) + 1;
      void CharacterModelLoader.loadCharacter({
        url: `./models/townsfolk_${modelNum}.glb`,
        targetHeight: 1.44 + (idx % 3) * 0.04,
        rimColor: '#fff0d4',
        rimStrength: 0.2,
      })
        .then((handle) => {
          if (this.disposed) {
            handle.dispose();
            return;
          }
          walker.loaded = handle;
          walker.fallback.group.visible = false;
          walker.group.add(handle.root);
          handle.setAnimation('walk', 0.85);
          handle.update(idx * 0.2);
        })
        .catch(() => {
          // Keep articulated fallback rig active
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
    const safeDt = Math.min(dt, 0.06);

    // Named hero villagers gentle idle animation
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (e.loaded) {
        e.loaded.setAnimation('idle', 0.94 + i * 0.04);
        e.loaded.update(safeDt);
      } else {
        e.fallback.update(safeDt, 0, elapsed, e.phase);
      }
      if (e.bubble.visible) {
        const baseY = VILLAGER_STYLE[e.id].targetHeight + 0.56;
        e.bubble.position.y = baseY + Math.sin(elapsed * 3.2 + e.phase) * 0.08;
      }
    }

    // Wandering background townsfolk walking along village roads & pausing near stalls
    for (let i = 0; i < this.townsfolk.length; i++) {
      const w = this.townsfolk[i];
      const target = w.route.waypoints[w.waypointIdx];
      const dx = target.x - w.posX;
      const dz = target.z - w.posZ;
      const dist = Math.hypot(dx, dz);

      if (w.pauseTimer > 0) {
        w.pauseTimer -= safeDt;
        if (w.loaded) {
          w.loaded.setAnimation('idle', 0.95);
          w.loaded.update(safeDt);
        } else {
          w.fallback.update(safeDt, 0, elapsed, w.phase);
        }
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

      const speedRatio = THREE.MathUtils.clamp(w.route.speed / 2.2, 0.5, 1.1);
      if (w.loaded) {
        w.loaded.setAnimation('walk', speedRatio * 0.95);
        w.loaded.update(safeDt);
      } else {
        w.fallback.update(safeDt, speedRatio * 0.75, elapsed, w.phase);
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    for (let i = 0; i < this.entries.length; i++) {
      this.entries[i].loaded?.dispose();
      this.entries[i].fallback.dispose();
      const bMat = this.entries[i].bubble.material as THREE.SpriteMaterial;
      bMat.map?.dispose();
      bMat.dispose();
    }
    for (let i = 0; i < this.townsfolk.length; i++) {
      this.townsfolk[i].loaded?.dispose();
      this.townsfolk[i].fallback.dispose();
    }
    for (let i = 0; i < this.geometries.length; i++) this.geometries[i].dispose();
    for (let i = 0; i < this.materials.length; i++) this.materials[i].dispose();
  }
}
