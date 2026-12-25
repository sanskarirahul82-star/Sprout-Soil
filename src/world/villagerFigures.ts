import * as THREE from 'three';
import type { VillagerId } from '../systems/types';
import {
  CharacterModelLoader,
  buildFallbackHumanoidRig,
  type FallbackHumanoidRig,
  type FallbackHumanoidStyle,
  type LoadedCharacterHandle,
  type OutfitColorOverride,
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
  currentPos: THREE.Vector3;
  baseYaw: number;
  currentYaw: number;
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

const MEI_FARM_VISIT_SPOT = { x: 2.35, z: 4.85, yaw: -Math.PI * 0.65 };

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
    targetHeight: 1.7,
    tint: '#f3fff2',
    rim: '#d4f7cf',
    symbol: '♥',
    fallback: {
      skin: '#fae2cf',
      hair: '#3a5244',
      eyeColor: '#486e56',
      blushColor: 'rgba(242, 142, 140, 0.48)',
      outfit: '#619e72',
      accent: '#f5efe0',
      trousers: '#51735a',
      boots: '#6c4732',
      skirt: true,
      apron: true,
      hairStyle: 'wavy_bob',
      hat: 'flower_pin',
      hatColor: '#f2cb68',
      rimColor: '#e2ffd9',
      heightScale: 0.96,
      slender: true,
    },
  },
  barnaby: {
    modelUrl: './models/barnaby.glb',
    targetHeight: 1.7,
    tint: '#fff3e0',
    rim: '#ffd9aa',
    symbol: '!',
    fallback: {
      skin: '#efd0b5',
      hair: '#6b4228',
      eyeColor: '#4f3a2b',
      blushColor: 'rgba(220, 128, 110, 0.25)',
      outfit: '#bf7239',
      accent: '#f0e0be',
      trousers: '#554132',
      boots: '#432d1f',
      apron: true,
      hairStyle: 'short_neat',
      hat: 'cap',
      hatColor: '#58412f',
      rimColor: '#ffe3bd',
      heightScale: 1.03,
      broadShoulders: true,
      slender: false,
      beard: true,
    },
  },
  sora: {
    modelUrl: './models/sora.glb',
    targetHeight: 1.7,
    tint: '#fff7e6',
    rim: '#fff0bf',
    symbol: '★',
    fallback: {
      skin: '#fbe7d7',
      hair: '#485c94',
      eyeColor: '#48598a',
      blushColor: 'rgba(242, 148, 152, 0.4)',
      outfit: '#e2b254',
      accent: '#41476e',
      trousers: '#3a4061',
      boots: '#5c3c28',
      skirt: true,
      scarf: true,
      hairStyle: 'ponytail',
      hat: 'ribbon',
      hatColor: '#d96a62',
      rimColor: '#fff2c7',
      heightScale: 0.98,
      slender: true,
    },
  },
  kiki: {
    modelUrl: './models/kiki.glb',
    targetHeight: 1.7,
    tint: '#fff0f4',
    rim: '#ffd6e2',
    symbol: '♥',
    fallback: {
      skin: '#f6d8c3',
      hair: '#964356',
      eyeColor: '#7a3f4e',
      blushColor: 'rgba(245, 138, 150, 0.45)',
      outfit: '#d16982',
      accent: '#fff2d8',
      trousers: '#61414e',
      boots: '#573628',
      skirt: true,
      hairStyle: 'beret_bob',
      hat: 'beret',
      hatColor: '#c94c5b',
      rimColor: '#ffe0e8',
      heightScale: 0.94,
      slender: true,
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
  spr.scale.set(0.62, 0.62, 1);
  return spr;
}

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

/**
 * Manages named villagers (Mei, Barnaby, Sora, Kiki) and wandering townsfolk.
 * Each hero villager supports drop-in `.glb` models normalized to `1.7` world units tall,
 * while displaying the built-in stylized 5.5-head humanoid rig with painted faces & sculpted hair.
 * Also supports Mei's Walk Together companion mode and post-story farm visits.
 */
export class VillagerFigures {
  public readonly group = new THREE.Group();
  public readonly hitMeshes: THREE.Mesh[] = [];
  private readonly entries: FigureEntry[] = [];
  private readonly townsfolk: TownsfolkWalker[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private disposed = false;

  private walkTogetherActive = false;
  private meiVisitingFarm = false;
  private readonly meiTargetPos = new THREE.Vector3();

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

    const shadowGeo = trackGeo(new THREE.PlaneGeometry(1.06, 1.06));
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

      const heightVisual = s.targetHeight * (s.fallback.heightScale ?? 1);
      const bubble = makeBubbleSprite(s.fallback.outfit, s.symbol);
      bubble.position.set(0, heightVisual + 0.45, 0);
      g.add(bubble);

      const hitMesh = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 1.95, 8)),
        trackMat(new THREE.MeshBasicMaterial({ visible: false }))
      );
      hitMesh.position.y = 0.97;
      hitMesh.userData = { type: 'villager', villagerId: id };
      g.add(hitMesh);

      this.group.add(g);
      this.hitMeshes.push(hitMesh);

      const basePos = new THREE.Vector3(spot.x, groundY, spot.z);
      const entry: FigureEntry = {
        id,
        group: g,
        fallback,
        loaded: null,
        bubble,
        hitMesh,
        basePos,
        currentPos: basePos.clone(),
        baseYaw: spot.yaw,
        currentYaw: spot.yaw,
        phase: idx * 1.4,
        bubbleColor: s.fallback.outfit,
        bubbleSymbol: s.symbol,
      };
      this.entries.push(entry);

      void CharacterModelLoader.loadCharacter({
        url: s.modelUrl,
        targetHeight: s.targetHeight,
        rimColor: s.rim,
        rimStrength: 0.24,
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
          handle.setAnimation('idle', 0.94 + idx * 0.04);
          handle.update(idx * 0.35);
        })
        .catch(() => {
          // Keep stylized 5.5-head fallback rig active cleanly
        });
    });

    // ---------- 8 Wandering Background Townsfolk (stylized 5.5-head humanoids) ----------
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
      shadow.scale.setScalar(0.9);
      g.add(shadow);

      const fallback = buildFallbackHumanoidRig({
        skin: route.skin,
        hair: route.hair,
        outfit: route.coat,
        accent: route.accent,
        trousers: '#4d4742',
        boots: '#523824',
        skirt: idx % 2 === 1,
        hairStyle: idx % 3 === 0 ? 'short_neat' : idx % 3 === 1 ? 'wavy_bob' : 'classic',
        hat: route.hat === 'none' ? 'none' : route.hat,
        hatColor: route.hat === 'straw' ? '#e5c16c' : route.accent,
        heightScale: 0.94 + (idx % 3) * 0.03,
        slender: idx % 2 === 1,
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
    });
  }

  public setMeiOutfitColors(override: OutfitColorOverride): void {
    const mei = this.entries.find((e) => e.id === 'mei');
    mei?.fallback.setOutfitColors(override);
  }

  public setWalkTogether(active: boolean): void {
    this.walkTogetherActive = active;
  }

  public isWalkingTogether(): boolean {
    return this.walkTogetherActive;
  }

  public setMeiVisitingFarm(visiting: boolean): void {
    this.meiVisitingFarm = visiting;
  }

  public getPosition(id: VillagerId): THREE.Vector3 {
    for (let i = 0; i < this.entries.length; i++) {
      if (this.entries[i].id === id) return this.entries[i].currentPos;
    }
    return new THREE.Vector3();
  }

  public getVillagerPositions(): { id: VillagerId; pos: THREE.Vector3 }[] {
    return this.entries.map((e) => ({ id: e.id, pos: e.currentPos }));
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

  public update(
    elapsed: number,
    dt = 0.016,
    playerPos?: THREE.Vector3,
    playerYaw = Math.PI
  ): void {
    const safeDt = Math.min(dt, 0.06);

    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      let movingSpeedRatio = 0;

      if (e.id === 'mei' && this.walkTogetherActive && playerPos) {
        // Walk cozy side-by-side just to Rowan's right so they fit under the shared umbrella
        const rightX = Math.cos(playerYaw);
        const rightZ = -Math.sin(playerYaw);
        const backX = -Math.sin(playerYaw);
        const backZ = -Math.cos(playerYaw);
        this.meiTargetPos.set(
          playerPos.x + rightX * 0.88 + backX * 0.16,
          0,
          playerPos.z + rightZ * 0.88 + backZ * 0.16
        );
        const dx = this.meiTargetPos.x - e.currentPos.x;
        const dz = this.meiTargetPos.z - e.currentPos.z;
        const dist = Math.hypot(dx, dz);

        if (dist > 0.14) {
          const speed = dist > 3.2 ? 6.8 : Math.min(5.2, Math.max(1.2, dist * 4.5));
          const step = Math.min(dist, speed * safeDt);
          e.currentPos.x += (dx / dist) * step;
          e.currentPos.z += (dz / dist) * step;
          const targetYaw = Math.atan2(dx, dz);
          e.currentYaw += shortestAngleDiff(e.currentYaw, targetYaw) * Math.min(1, safeDt * 10);
          movingSpeedRatio = THREE.MathUtils.clamp(speed / 5.2, 0.25, 1.2);
        } else {
          e.currentYaw += shortestAngleDiff(e.currentYaw, playerYaw) * Math.min(1, safeDt * 6);
        }

        e.currentPos.y = getTerrainHeight(e.currentPos.x, e.currentPos.z);
        e.group.position.copy(e.currentPos);
        e.group.rotation.y = e.currentYaw;
      } else if (e.id === 'mei' && this.meiVisitingFarm) {
        e.currentPos.set(
          MEI_FARM_VISIT_SPOT.x,
          getTerrainHeight(MEI_FARM_VISIT_SPOT.x, MEI_FARM_VISIT_SPOT.z),
          MEI_FARM_VISIT_SPOT.z
        );
        e.currentYaw = MEI_FARM_VISIT_SPOT.yaw;
        e.group.position.copy(e.currentPos);
        e.group.rotation.y = e.currentYaw;
      } else {
        e.currentPos.copy(e.basePos);
        e.currentYaw = e.baseYaw;
        e.group.position.copy(e.currentPos);
        e.group.rotation.y = e.currentYaw;
      }

      if (e.loaded) {
        if (movingSpeedRatio > 0.9) {
          e.loaded.setAnimation('run', 1.0);
        } else if (movingSpeedRatio > 0.1) {
          e.loaded.setAnimation('walk', THREE.MathUtils.clamp(movingSpeedRatio * 1.1, 0.75, 1.35));
        } else {
          e.loaded.setAnimation('idle', 0.94 + i * 0.04);
        }
        e.loaded.update(safeDt);
      } else {
        const animState =
          movingSpeedRatio > 0.9 ? 'run' : movingSpeedRatio > 0.1 ? 'walk' : 'idle';
        e.fallback.update(safeDt, movingSpeedRatio, elapsed, e.phase, animState);
      }

      if (e.bubble.visible) {
        const s = VILLAGER_STYLE[e.id];
        const baseY = s.targetHeight * (s.fallback.heightScale ?? 1) + 0.45;
        e.bubble.position.y = baseY + Math.sin(elapsed * 3.2 + e.phase) * 0.07;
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
          w.fallback.update(safeDt, 0, elapsed, w.phase, 'idle');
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

      const speedRatio = THREE.MathUtils.clamp(w.route.speed / 2.2, 0.45, 1.0);
      if (w.loaded) {
        w.loaded.setAnimation('walk', speedRatio * 0.95);
        w.loaded.update(safeDt);
      } else {
        w.fallback.update(safeDt, speedRatio * 0.72, elapsed, w.phase, 'walk');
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
