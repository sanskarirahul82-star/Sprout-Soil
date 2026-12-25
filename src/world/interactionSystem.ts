import * as THREE from 'three';
import { getCrop } from '../crops/cropData';
import { VILLAGERS } from '../story/characters';
import { getBedUnlockCost } from '../systems/state';
import type { GameState, VillagerId } from '../systems/types';
import {
  HEART_TREE_INTERACT_POS,
  MAILBOX_POS,
  MARKET_INTERACT_POS,
  SIGNPOSTS,
  WORKSHOP_INTERACT_POS,
  getTerrainHeight,
} from './worldLayout';

export type InteractKind =
  | 'bed'
  | 'villager'
  | 'market'
  | 'workshop'
  | 'heart_tree'
  | 'signpost'
  | 'mailbox'
  | 'shrine';

export interface InteractTarget {
  id: string;
  kind: InteractKind;
  label: string;
  prompt: string;
  icon: string;
  worldPos: THREE.Vector3;
  highlight?: 'default' | 'gold' | 'story' | 'locked';
  bedId?: number;
  villagerId?: VillagerId;
  signId?: string;
  badge?: boolean;
}

const REACH = {
  bed: 2.2,
  villager: 2.9,
  market: 2.9,
  workshop: 3.0,
  heartTree: 3.4,
  mailbox: 2.6,
  signpost: 2.5,
} as const;

const HEART_THRESHOLDS = [1, 2, 3, 5];

const HIGHLIGHT_COLORS: Record<NonNullable<InteractTarget['highlight']>, number> = {
  default: 0xfff0be,
  gold: 0xffd54f,
  story: 0x9ef0be,
  locked: 0xe3a85b,
};

/**
 * Proximity scanner & animated 3D ground highlight ring for context-sensitive open-world interaction.
 */
export class InteractionSystem {
  public readonly indicatorGroup = new THREE.Group();

  private readonly outerRing: THREE.Mesh;
  private readonly innerRing: THREE.Mesh;
  private readonly glowSkirt: THREE.Mesh;
  private readonly petals: THREE.Mesh[] = [];
  private readonly outerMat: THREE.MeshBasicMaterial;
  private readonly innerMat: THREE.MeshBasicMaterial;
  private readonly skirtMat: THREE.MeshBasicMaterial;
  private readonly petalMat: THREE.MeshBasicMaterial;

  private elapsed = 0;

  constructor() {
    this.indicatorGroup.name = 'interact_indicator';
    this.indicatorGroup.visible = false;

    this.outerMat = new THREE.MeshBasicMaterial({
      color: HIGHLIGHT_COLORS.default,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.outerRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.88, 32), this.outerMat);
    this.outerRing.rotation.x = -Math.PI / 2;
    this.outerRing.position.y = 0.06;
    this.indicatorGroup.add(this.outerRing);

    this.innerMat = new THREE.MeshBasicMaterial({
      color: HIGHLIGHT_COLORS.default,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.innerRing = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.63, 28), this.innerMat);
    this.innerRing.rotation.x = -Math.PI / 2;
    this.innerRing.position.y = 0.05;
    this.indicatorGroup.add(this.innerRing);

    this.skirtMat = new THREE.MeshBasicMaterial({
      color: HIGHLIGHT_COLORS.default,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.glowSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.8, 0.32, 24, 1, true),
      this.skirtMat
    );
    this.glowSkirt.position.y = 0.2;
    this.indicatorGroup.add(this.glowSkirt);

    this.petalMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      toneMapped: false,
    });
    const petalGeo = new THREE.OctahedronGeometry(0.08, 0);
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Mesh(petalGeo, this.petalMat);
      p.scale.set(0.8, 1.35, 0.8);
      this.petals.push(p);
      this.indicatorGroup.add(p);
    }
  }

  public findBestTarget(
    playerPos: THREE.Vector3,
    playerYaw: number,
    state: GameState,
    bedPositions: { bedId: number; pos: THREE.Vector3 }[],
    villagerPositions: { id: VillagerId; pos: THREE.Vector3 }[]
  ): InteractTarget | null {
    // Character local forward is +Z => world forward is (sin(yaw), cos(yaw))
    const fwdX = Math.sin(playerYaw);
    const fwdZ = Math.cos(playerYaw);

    let best: InteractTarget | null = null;
    let bestScore = Infinity;

    const consider = (
      target: InteractTarget,
      maxDist: number,
      priorityBonus = 0
    ): void => {
      const dx = target.worldPos.x - playerPos.x;
      const dz = target.worldPos.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist) return;

      const facingDot =
        dist > 0.05 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1.0;
      // Mild forward bias so facing an object picks what sits directly in front of Rowan
      const score = dist - facingDot * 0.48 - priorityBonus;
      if (score < bestScore) {
        bestScore = score;
        best = target;
      }
    };

    // 1. Garden beds
    const unlockedCount = state.beds.filter((b) => b.state !== 'locked').length;
    const selectedCrop = getCrop(state.selectedSeed);
    const selectedSeedCount = state.seeds[state.selectedSeed] ?? 0;
    const compostSelected = state.selectedTool === 'compost';

    for (const entry of bedPositions) {
      const bed = state.beds[entry.bedId];
      if (!bed) continue;
      const crop = bed.cropId ? getCrop(bed.cropId) : null;
      const cropName = crop?.name ?? 'Crop';

      let label = 'Tend';
      let prompt = 'Garden Bed';
      let icon = 'smart';
      let highlight: InteractTarget['highlight'] = 'default';
      let badge = false;
      let priority = 0;

      if (bed.state === 'overgrown') {
        label = 'Clear';
        prompt = 'Clear Weeds';
        icon = 'smart';
      } else if (bed.state === 'untilled') {
        label = 'Till';
        prompt = 'Till Soil';
        icon = 'smart';
      } else if (bed.state === 'tilled') {
        if (compostSelected && state.compost > 0 && bed.fertility < 0.9) {
          label = 'Compost';
          prompt = 'Add Compost';
          icon = 'compost';
        } else {
          const seedLabel = selectedCrop?.name ?? 'Seed';
          label = 'Plant';
          prompt = selectedSeedCount > 0 ? `Plant ${seedLabel}` : `${seedLabel} (Buy)`;
          icon = 'seed';
        }
      } else if (bed.state === 'growing') {
        if (compostSelected && state.compost > 0 && bed.fertility < 0.9) {
          label = 'Compost';
          prompt = `Compost ${cropName}`;
          icon = 'compost';
        } else if (bed.moisture < 0.85) {
          label = 'Water';
          prompt = `Water ${cropName}`;
          icon = 'water';
        } else {
          const pct = Math.round(bed.growthProgress * 100);
          label = 'Check';
          prompt = `${cropName} · ${pct}%`;
          icon = 'water';
        }
      } else if (bed.state === 'ready') {
        label = 'Harvest';
        prompt = `Harvest ${cropName}`;
        icon = 'harvest';
        highlight = 'gold';
        badge = true;
        priority = 0.22;
      } else if (bed.state === 'locked') {
        const cost = getBedUnlockCost(unlockedCount, state);
        label = 'Build';
        prompt = `Build (${cost}c)`;
        icon = 'build';
        highlight = 'locked';
        priority = -0.08;
      }

      consider(
        {
          id: `bed_${bed.id}`,
          kind: 'bed',
          label,
          prompt,
          icon,
          worldPos: entry.pos.clone(),
          highlight,
          bedId: bed.id,
          badge,
        },
        REACH.bed,
        priority
      );
    }

    // 2. Villagers
    for (const v of villagerPositions) {
      const profile = VILLAGERS[v.id];
      const vs = state.villagers[v.id];
      const chapterReady =
        vs.chapter < HEART_THRESHOLDS.length &&
        vs.hearts >= (HEART_THRESHOLDS[vs.chapter] ?? 1);
      const hasBadge = chapterReady || !vs.talkedToday;

      consider(
        {
          id: `villager_${v.id}`,
          kind: 'villager',
          label: 'Talk',
          prompt: profile.name,
          icon: 'heart',
          worldPos: v.pos.clone(),
          highlight: 'story',
          villagerId: v.id,
          badge: hasBadge,
        },
        REACH.villager,
        hasBadge ? 0.2 : 0.06
      );
    }

    // 3. Sora's Seed & Produce Stall
    const contractReady = state.contracts.some(
      (c) => !c.completed && (state.harvested[c.cropId] ?? 0) >= c.qty
    );
    consider(
      {
        id: 'market_stall',
        kind: 'market',
        label: 'Market',
        prompt: "Sora's Stall",
        icon: 'market',
        worldPos: new THREE.Vector3(
          MARKET_INTERACT_POS.x,
          getTerrainHeight(MARKET_INTERACT_POS.x, MARKET_INTERACT_POS.z),
          MARKET_INTERACT_POS.z
        ),
        highlight: contractReady ? 'gold' : 'default',
        badge: contractReady,
      },
      REACH.market,
      contractReady ? 0.16 : 0.05
    );

    // 4. Barnaby's Timber Workshop
    consider(
      {
        id: 'workshop_bench',
        kind: 'workshop',
        label: 'Workshop',
        prompt: "Barnaby's Bench",
        icon: 'build',
        worldPos: new THREE.Vector3(
          WORKSHOP_INTERACT_POS.x,
          getTerrainHeight(WORKSHOP_INTERACT_POS.x, WORKSHOP_INTERACT_POS.z),
          WORKSHOP_INTERACT_POS.z
        ),
        highlight: 'default',
      },
      REACH.workshop,
      0.05
    );

    // 5. Ancient Heart-Tree Shrine
    const heartTreeFresh = !state.storyFlags.heart_tree_seen;
    consider(
      {
        id: 'heart_tree_shrine',
        kind: 'heart_tree',
        label: 'Inspect',
        prompt: 'Ancient Heart-Tree',
        icon: 'smart',
        worldPos: new THREE.Vector3(
          HEART_TREE_INTERACT_POS.x,
          getTerrainHeight(HEART_TREE_INTERACT_POS.x, HEART_TREE_INTERACT_POS.z),
          HEART_TREE_INTERACT_POS.z
        ),
        highlight: 'story',
        badge: heartTreeFresh,
      },
      REACH.heartTree,
      heartTreeFresh ? 0.18 : 0.08
    );

    // 6. Homestead Mailbox
    const unreadCount = state.letters.filter((l) => !l.read || (l.reward && !l.rewardClaimed)).length;
    consider(
      {
        id: 'homestead_mailbox',
        kind: 'mailbox',
        label: 'Mail',
        prompt: unreadCount > 0 ? `Mailbox (${unreadCount})` : 'Homestead Mailbox',
        icon: 'mail',
        worldPos: new THREE.Vector3(
          MAILBOX_POS.x,
          getTerrainHeight(MAILBOX_POS.x, MAILBOX_POS.z),
          MAILBOX_POS.z
        ),
        highlight: unreadCount > 0 ? 'gold' : 'default',
        badge: unreadCount > 0,
      },
      REACH.mailbox,
      unreadCount > 0 ? 0.14 : 0
    );

    // 7. Wooden Signposts
    for (const sign of SIGNPOSTS) {
      consider(
        {
          id: sign.id,
          kind: 'signpost',
          label: 'Read',
          prompt: sign.title,
          icon: 'season',
          worldPos: new THREE.Vector3(sign.x, getTerrainHeight(sign.x, sign.z), sign.z),
          highlight: 'default',
          signId: sign.id,
        },
        REACH.signpost,
        -0.05
      );
    }

    return best;
  }

  public update(dt: number, target: InteractTarget | null): void {
    const safeDt = Math.min(dt, 0.08);
    this.elapsed += safeDt;

    if (!target) {
      this.indicatorGroup.visible = false;
      return;
    }

    this.indicatorGroup.visible = true;
    const baseY = getTerrainHeight(target.worldPos.x, target.worldPos.z);
    this.indicatorGroup.position.set(target.worldPos.x, baseY, target.worldPos.z);

    // Scale gently per target footprint
    const targetScale =
      target.kind === 'bed'
        ? 1.24
        : target.kind === 'heart_tree'
          ? 1.55
          : target.kind === 'market' || target.kind === 'workshop'
            ? 1.15
            : target.kind === 'villager'
              ? 0.85
              : 0.72;

    const pulse = 1 + Math.sin(this.elapsed * 4.2) * 0.055;
    this.indicatorGroup.scale.set(targetScale * pulse, 1, targetScale * pulse);

    const colorHex = HIGHLIGHT_COLORS[target.highlight ?? 'default'];
    this.outerMat.color.setHex(colorHex);
    this.innerMat.color.setHex(colorHex);
    this.skirtMat.color.setHex(colorHex);
    this.petalMat.color.setHex(colorHex);

    const bob = Math.sin(this.elapsed * 3.4) * 0.04;
    this.outerRing.position.y = 0.07 + bob * 0.5;
    this.outerMat.opacity = 0.68 + Math.sin(this.elapsed * 4.2) * 0.2;
    this.innerRing.position.y = 0.055;
    this.innerRing.rotation.z = this.elapsed * 0.8;
    this.glowSkirt.position.y = 0.19 + bob * 0.4;
    this.skirtMat.opacity = 0.16 + Math.sin(this.elapsed * 4.2) * 0.08;

    for (let i = 0; i < this.petals.length; i++) {
      const a = this.elapsed * 1.15 + (i / this.petals.length) * Math.PI * 2;
      const p = this.petals[i];
      p.position.set(Math.cos(a) * 0.84, 0.24 + Math.sin(this.elapsed * 3.8 + i) * 0.07, Math.sin(a) * 0.84);
      p.rotation.y = -a;
    }
  }
}
