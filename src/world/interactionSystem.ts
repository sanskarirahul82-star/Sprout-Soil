import * as THREE from 'three';
import { getCrop } from '../crops/cropData';
import { VILLAGERS } from '../story/characters';
import { ARTISAN_MACHINES, FRUIT_TREES, getExpansionCost, getMachineUnlockCost } from '../systems/phase2Data';
import { getBedUnlockCost } from '../systems/state';
import type { ArtisanMachineId, GameState, VillagerId } from '../systems/types';
import {
  ARTISAN_STATIONS,
  BEEHIVE_POSITIONS,
  CAMPFIRE_POS,
  COMPOST_POS,
  DELIVERY_PORT_INTERACT_POS,
  EAST_DEED_SIGN_POS,
  FARMHOUSE_DOOR_POS,
  FORAGE_NODES,
  HEART_TREE_INTERACT_POS,
  MAILBOX_POS,
  MARKET_INTERACT_POS,
  ORCHARD_POSITIONS,
  PICNIC_INTERACT_POS,
  POND_POS,
  POND_RADIUS,
  SHRINE_INTERACT_POS,
  SIGNPOSTS,
  VILLAGE_BENCHES,
  WATERFALL_INTERACT_POS,
  WEST_DEED_SIGN_POS,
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
  | 'shrine'
  | 'bench'
  | 'campfire'
  | 'delivery_port'
  | 'fishing'
  | 'waterfall'
  | 'picnic'
  | 'catch_bug'
  | 'farmhouse'
  | 'compost_bin'
  | 'beehive'
  | 'artisan'
  | 'orchard'
  | 'forage'
  | 'deed'
  | 'pet';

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
  benchId?: string;
  beehiveIdx?: number;
  machineId?: ArtisanMachineId;
  orchardIdx?: number;
  forageId?: number;
  deedSide?: 'east' | 'west';
  badge?: boolean;
}

const REACH = {
  bed: 2.2,
  villager: 3.0,
  market: 2.9,
  workshop: 3.0,
  heartTree: 3.4,
  mailbox: 2.6,
  signpost: 2.5,
  bench: 2.6,
  campfire: 2.8,
  deliveryPort: 3.6,
  shrine: 3.2,
  waterfall: 3.8,
  picnic: 3.0,
  farmhouse: 3.2,
  compost: 2.5,
  beehive: 2.5,
  artisan: 2.5,
  orchard: 2.8,
  forage: 2.4,
  deed: 2.8,
  pet: 2.5,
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

  private readonly marketWorldPos: THREE.Vector3;
  private readonly workshopWorldPos: THREE.Vector3;
  private readonly heartTreeWorldPos: THREE.Vector3;
  private readonly mailboxWorldPos: THREE.Vector3;
  private readonly campfireWorldPos: THREE.Vector3;
  private readonly deliveryPortWorldPos: THREE.Vector3;
  private readonly shrineWorldPos: THREE.Vector3;
  private readonly waterfallWorldPos: THREE.Vector3;
  private readonly picnicWorldPos: THREE.Vector3;
  private readonly pondFishWorldPos: THREE.Vector3;
  private readonly farmhouseDoorWorldPos: THREE.Vector3;
  private readonly compostWorldPos: THREE.Vector3;
  private readonly beehiveWorldPositions: THREE.Vector3[];
  private readonly artisanWorldPositions: THREE.Vector3[];
  private readonly orchardWorldPositions: THREE.Vector3[];
  private readonly forageWorldPositions: THREE.Vector3[];
  private readonly eastDeedWorldPos: THREE.Vector3;
  private readonly westDeedWorldPos: THREE.Vector3;
  private readonly benchWorldPositions: THREE.Vector3[];
  private readonly signWorldPositions: THREE.Vector3[];
  private readonly bestTarget: InteractTarget = {
    id: '',
    kind: 'bed',
    label: '',
    prompt: '',
    icon: 'smart',
    worldPos: new THREE.Vector3(),
  };

  private elapsed = 0;

  constructor() {
    this.indicatorGroup.name = 'interact_indicator';
    this.indicatorGroup.visible = false;

    this.marketWorldPos = new THREE.Vector3(
      MARKET_INTERACT_POS.x,
      getTerrainHeight(MARKET_INTERACT_POS.x, MARKET_INTERACT_POS.z),
      MARKET_INTERACT_POS.z
    );
    this.workshopWorldPos = new THREE.Vector3(
      WORKSHOP_INTERACT_POS.x,
      getTerrainHeight(WORKSHOP_INTERACT_POS.x, WORKSHOP_INTERACT_POS.z),
      WORKSHOP_INTERACT_POS.z
    );
    this.heartTreeWorldPos = new THREE.Vector3(
      HEART_TREE_INTERACT_POS.x,
      getTerrainHeight(HEART_TREE_INTERACT_POS.x, HEART_TREE_INTERACT_POS.z),
      HEART_TREE_INTERACT_POS.z
    );
    this.mailboxWorldPos = new THREE.Vector3(
      MAILBOX_POS.x,
      getTerrainHeight(MAILBOX_POS.x, MAILBOX_POS.z),
      MAILBOX_POS.z
    );
    this.campfireWorldPos = new THREE.Vector3(
      CAMPFIRE_POS.x,
      getTerrainHeight(CAMPFIRE_POS.x, CAMPFIRE_POS.z),
      CAMPFIRE_POS.z
    );
    this.deliveryPortWorldPos = new THREE.Vector3(
      DELIVERY_PORT_INTERACT_POS.x,
      getTerrainHeight(DELIVERY_PORT_INTERACT_POS.x, DELIVERY_PORT_INTERACT_POS.z),
      DELIVERY_PORT_INTERACT_POS.z
    );
    this.shrineWorldPos = new THREE.Vector3(
      SHRINE_INTERACT_POS.x,
      getTerrainHeight(SHRINE_INTERACT_POS.x, SHRINE_INTERACT_POS.z),
      SHRINE_INTERACT_POS.z
    );
    this.waterfallWorldPos = new THREE.Vector3(
      WATERFALL_INTERACT_POS.x,
      getTerrainHeight(WATERFALL_INTERACT_POS.x, WATERFALL_INTERACT_POS.z),
      WATERFALL_INTERACT_POS.z
    );
    this.picnicWorldPos = new THREE.Vector3(
      PICNIC_INTERACT_POS.x,
      getTerrainHeight(PICNIC_INTERACT_POS.x, PICNIC_INTERACT_POS.z),
      PICNIC_INTERACT_POS.z
    );
    this.pondFishWorldPos = new THREE.Vector3(
      POND_POS.x + POND_RADIUS * 0.65,
      getTerrainHeight(POND_POS.x + POND_RADIUS * 0.65, POND_POS.z + 2.2),
      POND_POS.z + 2.2
    );
    this.farmhouseDoorWorldPos = new THREE.Vector3(
      FARMHOUSE_DOOR_POS.x,
      getTerrainHeight(FARMHOUSE_DOOR_POS.x, FARMHOUSE_DOOR_POS.z),
      FARMHOUSE_DOOR_POS.z
    );
    this.compostWorldPos = new THREE.Vector3(
      COMPOST_POS.x,
      getTerrainHeight(COMPOST_POS.x, COMPOST_POS.z),
      COMPOST_POS.z
    );
    this.beehiveWorldPositions = BEEHIVE_POSITIONS.map(
      (p) => new THREE.Vector3(p.x, getTerrainHeight(p.x, p.z), p.z)
    );
    this.artisanWorldPositions = ARTISAN_STATIONS.map(
      (s) => new THREE.Vector3(s.x, getTerrainHeight(s.x, s.z), s.z)
    );
    this.orchardWorldPositions = ORCHARD_POSITIONS.map(
      (p) => new THREE.Vector3(p.x, getTerrainHeight(p.x, p.z), p.z)
    );
    this.forageWorldPositions = FORAGE_NODES.map(
      (f) => new THREE.Vector3(f.x, getTerrainHeight(f.x, f.z), f.z)
    );
    this.eastDeedWorldPos = new THREE.Vector3(
      EAST_DEED_SIGN_POS.x,
      getTerrainHeight(EAST_DEED_SIGN_POS.x, EAST_DEED_SIGN_POS.z),
      EAST_DEED_SIGN_POS.z
    );
    this.westDeedWorldPos = new THREE.Vector3(
      WEST_DEED_SIGN_POS.x,
      getTerrainHeight(WEST_DEED_SIGN_POS.x, WEST_DEED_SIGN_POS.z),
      WEST_DEED_SIGN_POS.z
    );
    this.benchWorldPositions = VILLAGE_BENCHES.map(
      (b) => new THREE.Vector3(b.x, getTerrainHeight(b.x, b.z), b.z)
    );
    this.signWorldPositions = SIGNPOSTS.map(
      (sign) => new THREE.Vector3(sign.x, getTerrainHeight(sign.x, sign.z), sign.z)
    );

    this.outerMat = new THREE.MeshBasicMaterial({
      color: HIGHLIGHT_COLORS.default,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      toneMapped: false,
    });
    this.outerRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.88, 28), this.outerMat);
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
    this.innerRing = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.63, 24), this.innerMat);
    this.innerRing.rotation.x = -Math.PI / 2;
    this.innerRing.position.y = 0.05;
    this.indicatorGroup.add(this.innerRing);

    this.skirtMat = new THREE.MeshBasicMaterial({
      color: HIGHLIGHT_COLORS.default,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.glowSkirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.84, 0.8, 0.32, 20, 1, true),
      this.skirtMat
    );
    this.glowSkirt.position.y = 0.2;
    this.glowSkirt.visible = false;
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
    villagerPositions: { id: VillagerId; pos: THREE.Vector3 }[],
    isSitting = false,
    sittingBenchId: string | null = null,
    activePetPos: THREE.Vector3 | null = null
  ): InteractTarget | null {
    if (isSitting && sittingBenchId) {
      const idx = VILLAGE_BENCHES.findIndex((b) => b.id === sittingBenchId);
      const pos = idx >= 0 ? this.benchWorldPositions[idx] : playerPos;
      this.bestTarget.id = `stand_${sittingBenchId}`;
      this.bestTarget.kind = 'bench';
      this.bestTarget.label = 'Stand';
      this.bestTarget.prompt = 'Stand Up';
      this.bestTarget.icon = 'bench';
      this.bestTarget.worldPos.copy(pos);
      this.bestTarget.highlight = 'default';
      this.bestTarget.badge = false;
      this.bestTarget.benchId = sittingBenchId;
      return this.bestTarget;
    }

    // Character local forward is +Z => world forward is (sin(yaw), cos(yaw))
    const fwdX = Math.sin(playerYaw);
    const fwdZ = Math.cos(playerYaw);

    let hasBest = false;
    let bestScore = Infinity;
    const out = this.bestTarget;

    const considerRaw = (
      id: string,
      kind: InteractKind,
      label: string,
      prompt: string,
      icon: string,
      worldPos: THREE.Vector3,
      maxDist: number,
      highlight: NonNullable<InteractTarget['highlight']> = 'default',
      priorityBonus = 0,
      badge = false,
      bedId?: number,
      villagerId?: VillagerId,
      signId?: string,
      benchId?: string,
      extra?: {
        beehiveIdx?: number;
        machineId?: ArtisanMachineId;
        orchardIdx?: number;
        forageId?: number;
        deedSide?: 'east' | 'west';
      }
    ): void => {
      const dx = worldPos.x - playerPos.x;
      const dz = worldPos.z - playerPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > maxDist) return;

      const facingDot = dist > 0.05 ? (dx / dist) * fwdX + (dz / dist) * fwdZ : 1.0;
      const score = dist - facingDot * 0.48 - priorityBonus;
      if (score < bestScore) {
        bestScore = score;
        hasBest = true;
        out.id = id;
        out.kind = kind;
        out.label = label;
        out.prompt = prompt;
        out.icon = icon;
        out.worldPos.copy(worldPos);
        out.highlight = highlight;
        out.badge = badge;
        out.bedId = bedId;
        out.villagerId = villagerId;
        out.signId = signId;
        out.benchId = benchId;
        out.beehiveIdx = extra?.beehiveIdx;
        out.machineId = extra?.machineId;
        out.orchardIdx = extra?.orchardIdx;
        out.forageId = extra?.forageId;
        out.deedSide = extra?.deedSide;
      }
    };

    // 1. Garden beds (skip expansion beds whose deed isn't purchased yet!)
    let unlockedCount = 0;
    for (let i = 0; i < state.beds.length; i++) {
      if (state.beds[i].state !== 'locked') unlockedCount++;
    }
    const selectedCrop = getCrop(state.selectedSeed);
    const selectedSeedCount = state.seeds[state.selectedSeed] ?? 0;
    const compostSelected = state.selectedTool === 'compost';
    const hoeSelected = state.selectedTool === 'hoe';

    for (let i = 0; i < bedPositions.length; i++) {
      const entry = bedPositions[i];
      if (entry.bedId >= 16 && entry.bedId < 20 && !state.expansionEast) continue;
      if (entry.bedId >= 20 && !state.expansionWest) continue;
      const bed = state.beds[entry.bedId];
      if (!bed) continue;
      const dx = entry.pos.x - playerPos.x;
      const dz = entry.pos.z - playerPos.z;
      if (dx * dx + dz * dz > REACH.bed * REACH.bed) continue;

      const crop = bed.cropId ? getCrop(bed.cropId) : null;
      const cropName = crop?.name ?? 'Crop';

      let label = 'Tend';
      let prompt = 'Garden Bed';
      let icon = 'smart';
      let highlight: NonNullable<InteractTarget['highlight']> = 'default';
      let badge = false;
      let priority = 0;

      if (bed.state === 'overgrown') {
        label = 'Clear';
        prompt = 'Clear Weeds';
        icon = hoeSelected ? 'hoe' : 'weed';
      } else if (bed.state === 'untilled') {
        label = 'Till';
        prompt = 'Till Soil';
        icon = 'hoe';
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

      considerRaw(
        `bed_${bed.id}`,
        'bed',
        label,
        prompt,
        icon,
        entry.pos,
        REACH.bed,
        highlight,
        priority,
        badge,
        bed.id
      );
    }

    // 2. Villagers (Talk or Gift when holding Gift tool!)
    const holdingGift = state.selectedTool === 'gift';
    const hasGiftStock = Object.values(state.harvested).some((q) => q > 0);
    for (let i = 0; i < villagerPositions.length; i++) {
      const v = villagerPositions[i];
      const profile = VILLAGERS[v.id];
      const vs = state.villagers[v.id];
      const canGiftNow = holdingGift && !vs.giftedToday && hasGiftStock;
      const chapterReady =
        vs.chapter < HEART_THRESHOLDS.length &&
        vs.hearts >= (HEART_THRESHOLDS[vs.chapter] ?? 1);
      const hasBadge = canGiftNow || chapterReady || !vs.talkedToday;

      considerRaw(
        `villager_${v.id}`,
        'villager',
        canGiftNow ? 'Gift' : 'Talk',
        canGiftNow ? `Gift ${profile.name}` : `Talk to ${profile.name}`,
        canGiftNow ? 'gift' : 'heart',
        v.pos,
        REACH.villager,
        canGiftNow ? 'gold' : 'story',
        hasBadge ? 0.2 : 0.06,
        hasBadge,
        undefined,
        v.id
      );
    }

    // 3. Sora's Seed & Produce Stall
    let contractReady = false;
    for (let i = 0; i < state.contracts.length; i++) {
      const c = state.contracts[i];
      if (!c.completed && (state.harvested[c.cropId] ?? 0) >= c.qty) {
        contractReady = true;
        break;
      }
    }
    considerRaw(
      'market_stall',
      'market',
      'Market',
      "Sora's Stall",
      'market',
      this.marketWorldPos,
      REACH.market,
      contractReady ? 'gold' : 'default',
      contractReady ? 0.16 : 0.05,
      contractReady
    );

    // 4. Barnaby's Timber Workshop
    considerRaw(
      'workshop_bench',
      'workshop',
      'Workshop',
      "Barnaby's Bench",
      'build',
      this.workshopWorldPos,
      REACH.workshop,
      'default',
      0.05
    );

    // 5. Ancient Heart-Tree Shrine
    const heartTreeFresh = !state.storyFlags.heart_tree_seen;
    considerRaw(
      'heart_tree_shrine',
      'heart_tree',
      'Inspect',
      'Ancient Heart-Tree',
      'tree',
      this.heartTreeWorldPos,
      REACH.heartTree,
      'story',
      heartTreeFresh ? 0.18 : 0.08,
      heartTreeFresh
    );

    // 6. Homestead Mailbox
    let unreadCount = 0;
    for (let i = 0; i < state.letters.length; i++) {
      const l = state.letters[i];
      if (!l.read || (l.reward && !l.rewardClaimed)) unreadCount++;
    }
    considerRaw(
      'homestead_mailbox',
      'mailbox',
      'Mail',
      unreadCount > 0 ? `Mailbox (${unreadCount})` : 'Homestead Mailbox',
      'mail',
      this.mailboxWorldPos,
      REACH.mailbox,
      unreadCount > 0 ? 'gold' : 'default',
      unreadCount > 0 ? 0.14 : 0,
      unreadCount > 0
    );

    // 7. Buildable Homestead Campfire
    considerRaw(
      'homestead_campfire',
      'campfire',
      state.campfireBuilt ? (state.campfireLit ? 'Warm' : 'Light') : 'Build',
      state.campfireBuilt
        ? state.campfireLit
          ? 'Warm by Campfire'
          : 'Light Campfire'
        : 'Build Campfire (30c)',
      'fire',
      this.campfireWorldPos,
      REACH.campfire,
      state.campfireBuilt ? (state.campfireLit ? 'gold' : 'default') : 'locked',
      0.04,
      !state.campfireBuilt && state.coins >= 30
    );

    // 8. Delivery Port Pier (Deliver Crates / Timed Bulk Contract / Fish)
    const holdingRod = state.selectedTool === 'fishing_rod';
    const portReady = Boolean(
      state.portContract &&
        !state.portContract.completed &&
        (state.harvested[state.portContract.cropId] ?? 0) >= state.portContract.qty
    );
    const anyDeliveryReady = contractReady || portReady;
    considerRaw(
      'delivery_port',
      holdingRod ? 'fishing' : 'delivery_port',
      holdingRod ? 'Fish' : portReady ? 'Ship Bulk' : 'Deliver',
      holdingRod ? 'Fish at Pier' : portReady ? 'Ship Bulk Order!' : 'Deliver Crates',
      holdingRod ? 'fish' : 'anchor',
      this.deliveryPortWorldPos,
      REACH.deliveryPort,
      anyDeliveryReady && !holdingRod ? 'gold' : 'default',
      anyDeliveryReady ? 0.24 : 0.08,
      anyDeliveryReady && !holdingRod
    );

    // 9. Pond Fishing Spot (always works with Fishing Rod, or gentle prompt at pond rim)
    const distPond = Math.hypot(playerPos.x - POND_POS.x, playerPos.z - POND_POS.z);
    if (distPond <= POND_RADIUS + 2.8 && distPond >= POND_RADIUS - 0.6) {
      considerRaw(
        'pond_fishing',
        'fishing',
        'Fish',
        'Fish in Pond',
        'fish',
        this.pondFishWorldPos,
        9.0,
        holdingRod ? 'story' : 'default',
        holdingRod ? 0.25 : 0.04
      );
    }

    // 10. Abandoned Stone Shrine
    const shrineReady = state.shrineVisitedDay < state.totalDays;
    considerRaw(
      'stone_shrine',
      'shrine',
      'Shrine',
      shrineReady ? 'Inspect Shrine' : 'Quiet Stone Shrine',
      'spark',
      this.shrineWorldPos,
      REACH.shrine,
      shrineReady ? 'story' : 'default',
      shrineReady ? 0.14 : 0.04,
      shrineReady
    );

    // 11. Waterfall Overlook
    considerRaw(
      'waterfall_overlook',
      'waterfall',
      holdingRod ? 'Fish' : 'View',
      holdingRod ? 'Fish Waterfall Pool' : 'Waterfall Overlook',
      holdingRod ? 'fish' : 'water',
      this.waterfallWorldPos,
      REACH.waterfall,
      'story',
      0.06
    );

    // 12. Cliffside Picnic Spot
    considerRaw(
      'cliffside_picnic',
      'picnic',
      'Picnic',
      'Rest at Picnic',
      'heart',
      this.picnicWorldPos,
      REACH.picnic,
      'story',
      0.06
    );

    // 13. Sittable Village Benches
    for (let i = 0; i < VILLAGE_BENCHES.length; i++) {
      const b = VILLAGE_BENCHES[i];
      considerRaw(
        b.id,
        'bench',
        'Sit',
        'Sit on Bench',
        'bench',
        this.benchWorldPositions[i],
        REACH.bench,
        'default',
        0.02,
        false,
        undefined,
        undefined,
        undefined,
        b.id
      );
    }

    // 14. Bug Net catch prompt when roaming outdoors with Bug Net equipped
    if (state.selectedTool === 'bug_net' && !hasBest && state.weather !== 'rain') {
      considerRaw(
        'bug_net_sweep',
        'catch_bug',
        'Catch',
        'Catch Butterfly',
        'net',
        playerPos,
        0.5,
        'story',
        -0.5
      );
    }

    // 14b. Rowan's Farmhouse Door — Kitchen (Cooking) & Homestead Customization (#30, #32, #33, #34)
    considerRaw(
      'farmhouse_door',
      'farmhouse',
      'Home',
      'Kitchen & Homestead',
      'home',
      this.farmhouseDoorWorldPos,
      REACH.farmhouse,
      'story',
      0.09
    );

    // 14c. Compost Bin — Craft Compost from Weeds (#18)
    const canCraftCompost = state.weeds >= 2;
    considerRaw(
      'compost_bin',
      'compost_bin',
      'Compost',
      canCraftCompost ? `Craft Compost (${state.weeds} weeds)` : `Compost Bin (${state.weeds}/2 weeds)`,
      'compost',
      this.compostWorldPos,
      REACH.compost,
      canCraftCompost ? 'gold' : 'default',
      canCraftCompost ? 0.16 : 0.04,
      canCraftCompost
    );

    // 14d. Beehives — Collect Honey influenced by nearby flowers (#21)
    for (let i = 0; i < Math.min(2, state.beehives); i++) {
      const readyHoney = state.beehiveReady[i];
      considerRaw(
        `beehive_${i}`,
        'beehive',
        readyHoney ? 'Collect' : 'Honey',
        readyHoney ? 'Collect Honey!' : `Bees Working (${Math.round((state.beehiveTimers[i] ?? 0) * 100)}%)`,
        'spark',
        this.beehiveWorldPositions[i],
        REACH.beehive,
        readyHoney ? 'gold' : 'default',
        readyHoney ? 0.25 : 0.02,
        Boolean(readyHoney),
        undefined,
        undefined,
        undefined,
        undefined,
        { beehiveIdx: i }
      );
    }

    // 14e. Artisan Machines & Seed Maker (#22, #28)
    for (let i = 0; i < ARTISAN_STATIONS.length; i++) {
      const s = ARTISAN_STATIONS[i];
      const m = state.machines[s.id];
      const meta = ARTISAN_MACHINES[s.id];
      const unlockCost = getMachineUnlockCost(s.id, state);
      const label = !m.unlocked ? 'Build' : m.ready ? 'Collect' : m.busy ? 'Working' : 'Use';
      const prompt = !m.unlocked
        ? `Build ${meta.shortLabel} (${unlockCost}c)`
        : m.ready
          ? `Collect ${meta.shortLabel}!`
          : m.busy
            ? `${meta.shortLabel} (${Math.round(m.progress * 100)}%)`
            : meta.name;
      considerRaw(
        `artisan_${s.id}`,
        'artisan',
        label,
        prompt,
        m.ready ? 'harvest' : 'build',
        this.artisanWorldPositions[i],
        REACH.artisan,
        m.ready ? 'gold' : m.unlocked ? 'default' : 'locked',
        m.ready ? 0.26 : 0.06,
        m.ready || (!m.unlocked && state.coins >= unlockCost),
        undefined,
        undefined,
        undefined,
        undefined,
        { machineId: s.id }
      );
    }

    // 14f. Plantable Fruit Trees (#19)
    for (let i = 0; i < ORCHARD_POSITIONS.length; i++) {
      const slot = state.orchard[i];
      const meta = slot?.species ? FRUIT_TREES[slot.species] : null;
      const label = !slot?.species ? 'Plant' : slot.fruitReady ? 'Pick' : slot.mature ? 'Growing' : 'Sapling';
      const prompt = !slot?.species
        ? 'Plant Fruit Tree'
        : slot.fruitReady
          ? `Pick ${meta?.name ?? 'Fruit'}!`
          : slot.mature
            ? `${meta?.name} (${Math.round(slot.fruitTimer * 100)}%)`
            : `${meta?.name} (${Math.round(slot.growthProgress * 100)}%)`;
      considerRaw(
        `orchard_${i}`,
        'orchard',
        label,
        prompt,
        slot?.fruitReady ? 'harvest' : 'tree',
        this.orchardWorldPositions[i],
        REACH.orchard,
        slot?.fruitReady ? 'gold' : 'story',
        slot?.fruitReady ? 0.24 : 0.05,
        Boolean(slot?.fruitReady),
        undefined,
        undefined,
        undefined,
        undefined,
        { orchardIdx: i }
      );
    }

    // 14g. Wild Forage Nodes (#29)
    for (let i = 0; i < FORAGE_NODES.length; i++) {
      if (state.foragedToday.includes(i)) continue;
      const node = FORAGE_NODES[i];
      considerRaw(
        `forage_${node.id}`,
        'forage',
        'Forage',
        node.name,
        'seed',
        this.forageWorldPositions[i],
        REACH.forage,
        'story',
        0.18,
        true,
        undefined,
        undefined,
        undefined,
        undefined,
        { forageId: node.id }
      );
    }

    // 14h. Adjacent Expansion Deed Signs (#34)
    if (!state.expansionEast) {
      const cost = getExpansionCost('east', state);
      considerRaw(
        'deed_east',
        'deed',
        'Buy Deed',
        `East Expansion (${cost}c)`,
        'build',
        this.eastDeedWorldPos,
        REACH.deed,
        'locked',
        0.06,
        state.coins >= cost,
        undefined,
        undefined,
        undefined,
        undefined,
        { deedSide: 'east' }
      );
    }
    if (!state.expansionWest) {
      const cost = getExpansionCost('west', state);
      considerRaw(
        'deed_west',
        'deed',
        'Buy Deed',
        `West Expansion (${cost}c)`,
        'build',
        this.westDeedWorldPos,
        REACH.deed,
        'locked',
        0.06,
        state.coins >= cost,
        undefined,
        undefined,
        undefined,
        undefined,
        { deedSide: 'west' }
      );
    }

    // 14i. Adopted Pet Companion (#33)
    if (state.pet !== 'none' && activePetPos) {
      considerRaw(
        'pet_companion',
        'pet',
        'Pet',
        state.pet === 'dog' ? 'Pet Pip (Dog)' : 'Pet Mochi (Cat)',
        'heart',
        activePetPos,
        REACH.pet,
        'story',
        0.05
      );
    }

    // 15. Wooden Signposts
    for (let i = 0; i < SIGNPOSTS.length; i++) {
      const sign = SIGNPOSTS[i];
      considerRaw(
        sign.id,
        'signpost',
        'Read',
        sign.title,
        'sign',
        this.signWorldPositions[i],
        REACH.signpost,
        'default',
        -0.05,
        false,
        undefined,
        undefined,
        sign.id
      );
    }

    return hasBest ? out : null;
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
