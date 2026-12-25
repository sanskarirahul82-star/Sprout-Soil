import { generateDailyContracts, rollDailyMarket } from './economy';
import type { DailyLedger, GameState, GardenBedData, SeasonId, VillagerId } from './types';

export const SAVE_VERSION = 1;

export function createEmptyDailyLedger(year = 1, season: SeasonId = 'spring', day = 1): DailyLedger {
  return {
    dayStamp: `Year ${year} · ${seasonLabel(season)} Day ${day}`,
    coinsEarned: 0,
    cropsSold: 0,
    cropsHarvested: 0,
    fishCaught: 0,
    bugsCaught: 0,
    friendshipGained: { mei: 0, barnaby: 0, sora: 0, kiki: 0 },
  };
}

export function getBarnabyDiscount(state: GameState): number {
  return Math.min(0.4, state.villagers.barnaby.hearts * 0.04);
}

export function getBedUnlockCost(unlockedCount: number, state: GameState): number {
  // Generous cozy curve starting from 2nd bed = 35 coins
  const base = Math.round(35 * Math.pow(1.42, Math.max(0, unlockedCount - 1)));
  return Math.max(15, Math.round((base * (1 - getBarnabyDiscount(state))) / 5) * 5);
}

export function getSprinklerCost(existingCount: number, state: GameState): number {
  const base = 95 + existingCount * 65;
  return Math.round(base * (1 - getBarnabyDiscount(state)));
}

export function getGreenhouseCost(state: GameState): number {
  return Math.round(460 * (1 - getBarnabyDiscount(state)));
}

export function getBeehiveCost(existing: number, state: GameState): number {
  const base = existing === 0 ? 180 : 320;
  return Math.round(base * (1 - getBarnabyDiscount(state)));
}

export function getWateringCanCost(level: number, state: GameState): number {
  const costs = [0, 75, 190, 380];
  const base = costs[level] ?? 999;
  return Math.round(base * (1 - getBarnabyDiscount(state)));
}

export function createEmptyBeds(): GardenBedData[] {
  const beds: GardenBedData[] = [];
  for (let i = 0; i < 16; i++) {
    const row = Math.floor(i / 4);
    const col = i % 4;
    // Start with ONLY 1 overgrown weed-choked raised bed (center-ish bed #5)
    beds.push({
      id: i,
      row,
      col,
      state: i === 5 ? 'overgrown' : 'locked',
      cropId: null,
      growthProgress: 0,
      moisture: 0,
      fertility: 0,
      hasSprinkler: false,
      inGreenhouse: row === 0,
      crossSparkTimer: 0,
    });
  }
  return beds;
}

export function createInitialState(): GameState {
  const base: GameState = {
    version: SAVE_VERSION,
    started: false,
    coins: 45,
    heirloomSeeds: 0,
    reputation: 0,
    year: 1,
    season: 'spring',
    dayInSeason: 1,
    totalDays: 1,
    timeOfDay: 0.14, // bright crisp morning
    weather: 'clear',
    weatherTimer: 65,
    puddleWetness: 0.35, // light morning dew puddles on first start
    wateringCanLevel: 1,
    compost: 2,
    selectedTool: 'smart',
    selectedSeed: 'turnip',
    heldGiftCropId: null,
    inventorySort: 'name',
    campfireBuilt: false,
    campfireLit: false,
    shrineVisitedDay: 0,
    greenhouseUnlocked: false,
    beehives: 0,
    beds: createEmptyBeds(),
    seeds: { turnip: 5 },
    harvested: {},
    discoveredCrops: ['turnip', 'radish', 'carrot', 'lettuce'],
    villagers: {
      mei: { id: 'mei', xp: 100, hearts: 1, chapter: 0, talkedToday: false, giftedToday: false, lastVisitDay: 0 },
      barnaby: { id: 'barnaby', xp: 100, hearts: 1, chapter: 0, talkedToday: false, giftedToday: false, lastVisitDay: 0 },
      sora: { id: 'sora', xp: 100, hearts: 1, chapter: 0, talkedToday: false, giftedToday: false, lastVisitDay: 0 },
      kiki: { id: 'kiki', xp: 100, hearts: 1, chapter: 0, talkedToday: false, giftedToday: false, lastVisitDay: 0 },
    },
    market: {},
    contracts: [],
    storyFlags: {},
    letters: [
      {
        id: 'welcome_letter',
        from: 'mei',
        subject: 'Sorry About Dropping My Notes!',
        body: 'Welcome to Cloverhollow, Rowan! I left two Radish seeds and a scoop of compost to help revive the overgrown homestead bed. Clear the weeds, plant your first seeds, then walk north toward the Heart-Tree Pond whenever you want some company!',
        dayStamp: 'Year 1 · Spring 1',
        read: false,
        reward: { seeds: { radish: 2 }, compost: 1 },
        rewardClaimed: false,
      },
    ],
    cosmetics: {
      blossomLanterns: false,
      goldenWeathervane: false,
      auroraFireflies: false,
    },
    stats: {
      totalHarvests: 0,
      totalCoinsEarned: 0,
      lifetimeCoinsEarned: 0,
      hybridsDiscovered: 0,
      weedsCleared: 0,
      contractsCompleted: 0,
      daysPlayed: 1,
      cropsHarvestedById: {},
      fishCaught: 0,
      bugsCaught: 0,
    },
    dailyLedger: createEmptyDailyLedger(1, 'spring', 1),
    settings: {
      musicEnabled: true,
      sfxEnabled: true,
      hapticsEnabled: true,
      highQuality: true,
      showFps: false,
      timeSpeed: 'cozy',
    },
    player: { x: 0, z: 5.8, yaw: Math.PI },
  };

  base.market = rollDailyMarket(base);
  base.contracts = generateDailyContracts(base);
  return base;
}

export function hydrateState(saved: Partial<GameState> | null): GameState {
  const fresh = createInitialState();
  if (!saved) return fresh;

  const sp = saved.player;
  const player =
    sp &&
    typeof sp.x === 'number' &&
    Number.isFinite(sp.x) &&
    typeof sp.z === 'number' &&
    Number.isFinite(sp.z) &&
    typeof sp.yaw === 'number' &&
    Number.isFinite(sp.yaw)
      ? { x: sp.x, z: sp.z, yaw: sp.yaw }
      : { ...fresh.player! };

  const rawLedger = saved.dailyLedger;
  const mergedLedger: DailyLedger = {
    ...createEmptyDailyLedger(saved.year ?? 1, saved.season ?? 'spring', saved.dayInSeason ?? 1),
    ...(rawLedger ?? {}),
    friendshipGained: {
      mei: rawLedger?.friendshipGained?.mei ?? 0,
      barnaby: rawLedger?.friendshipGained?.barnaby ?? 0,
      sora: rawLedger?.friendshipGained?.sora ?? 0,
      kiki: rawLedger?.friendshipGained?.kiki ?? 0,
    },
  };

  const merged: GameState = {
    ...fresh,
    ...saved,
    puddleWetness:
      typeof saved.puddleWetness === 'number' && Number.isFinite(saved.puddleWetness)
        ? Math.max(0, Math.min(1, saved.puddleWetness))
        : fresh.puddleWetness,
    heldGiftCropId: saved.heldGiftCropId ?? null,
    inventorySort: saved.inventorySort ?? 'name',
    campfireBuilt: Boolean(saved.campfireBuilt),
    campfireLit: Boolean(saved.campfireLit),
    shrineVisitedDay: typeof saved.shrineVisitedDay === 'number' ? saved.shrineVisitedDay : 0,
    beds:
      Array.isArray(saved.beds) && saved.beds.length === 16
        ? saved.beds.map((b, i) => ({
            ...fresh.beds[i],
            ...b,
            id: i,
            row: Math.floor(i / 4),
            col: i % 4,
            inGreenhouse: Math.floor(i / 4) === 0,
          }))
        : fresh.beds,
    villagers: {
      mei: { ...fresh.villagers.mei, ...(saved.villagers?.mei ?? {}) },
      barnaby: { ...fresh.villagers.barnaby, ...(saved.villagers?.barnaby ?? {}) },
      sora: { ...fresh.villagers.sora, ...(saved.villagers?.sora ?? {}) },
      kiki: { ...fresh.villagers.kiki, ...(saved.villagers?.kiki ?? {}) },
    },
    seeds: { ...fresh.seeds, ...(saved.seeds ?? {}) },
    harvested: { ...(saved.harvested ?? {}) },
    discoveredCrops: Array.isArray(saved.discoveredCrops)
      ? Array.from(new Set([...fresh.discoveredCrops, ...saved.discoveredCrops]))
      : fresh.discoveredCrops,
    storyFlags: { ...(saved.storyFlags ?? {}) },
    letters: Array.isArray(saved.letters) ? saved.letters : fresh.letters,
    cosmetics: { ...fresh.cosmetics, ...(saved.cosmetics ?? {}) },
    stats: {
      ...fresh.stats,
      ...(saved.stats ?? {}),
      fishCaught: saved.stats?.fishCaught ?? 0,
      bugsCaught: saved.stats?.bugsCaught ?? 0,
    },
    dailyLedger: mergedLedger,
    settings: { ...fresh.settings, ...(saved.settings ?? {}) },
    market: saved.market && Object.keys(saved.market).length > 0 ? saved.market : fresh.market,
    contracts: Array.isArray(saved.contracts) && saved.contracts.length > 0 ? saved.contracts : fresh.contracts,
    player,
  };
  return merged;
}

export function addVillagerXp(state: GameState, id: VillagerId, amount: number): boolean {
  const v = state.villagers[id];
  const prevHearts = v.hearts;
  const prevXp = v.xp;
  v.xp = Math.min(1000, Math.max(100, v.xp + amount));
  v.hearts = Math.min(10, Math.max(1, Math.floor(v.xp / 100)));
  const gained = Math.max(0, v.xp - prevXp);
  if (gained > 0 && state.dailyLedger) {
    state.dailyLedger.friendshipGained[id] = (state.dailyLedger.friendshipGained[id] ?? 0) + gained;
  }
  return v.hearts > prevHearts;
}

export function seasonLabel(season: SeasonId): string {
  return season.charAt(0).toUpperCase() + season.slice(1);
}
