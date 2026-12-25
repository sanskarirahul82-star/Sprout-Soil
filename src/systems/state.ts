import { generateDailyContracts, generatePortBulkContract, rollCropOfTheDay, rollDailyMarket } from './economy';
import type {
  ArtisanMachineId,
  ArtisanMachineState,
  DailyLedger,
  FruitTreeSlot,
  GameState,
  GardenBedData,
  PersonalityTrait,
  SeasonId,
  VillagerId,
} from './types';

export const SAVE_VERSION = 2;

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
  const base = Math.round(35 * Math.pow(1.42, Math.max(0, Math.min(15, unlockedCount) - 1)));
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

function createEmptyMachine(): ArtisanMachineState {
  return {
    unlocked: false,
    busy: false,
    inputId: null,
    outputId: null,
    outputQty: 0,
    progress: 0,
    duration: 24,
    ready: false,
  };
}

export function createInitialMachines(): Record<ArtisanMachineId, ArtisanMachineState> {
  return {
    jam_maker: createEmptyMachine(),
    tea_dryer: createEmptyMachine(),
    flour_mill: createEmptyMachine(),
    seed_maker: createEmptyMachine(),
  };
}

export function createInitialOrchard(): FruitTreeSlot[] {
  return [
    { id: 0, species: null, growthProgress: 0, mature: false, fruitReady: false, fruitTimer: 0 },
    { id: 1, species: null, growthProgress: 0, mature: false, fruitReady: false, fruitTimer: 0 },
    { id: 2, species: null, growthProgress: 0, mature: false, fruitReady: false, fruitTimer: 0 },
  ];
}

export function createEmptyBeds(): GardenBedData[] {
  const beds: GardenBedData[] = [];
  // 0..15: Original 4x4 Homestead Grid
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
  // 16..19: East Expansion Deed (2x2 plot adjacent on col 4..5, row 1..2)
  const eastCoords = [
    { row: 1, col: 4 },
    { row: 1, col: 5 },
    { row: 2, col: 4 },
    { row: 2, col: 5 },
  ];
  eastCoords.forEach((rc, idx) => {
    beds.push({
      id: 16 + idx,
      row: rc.row,
      col: rc.col,
      state: 'locked',
      cropId: null,
      growthProgress: 0,
      moisture: 0,
      fertility: 0,
      hasSprinkler: false,
      inGreenhouse: false,
      crossSparkTimer: 0,
    });
  });
  // 20..23: West Expansion Deed (2x2 plot adjacent on col -2..-1, row 1..2)
  const westCoords = [
    { row: 1, col: -2 },
    { row: 1, col: -1 },
    { row: 2, col: -2 },
    { row: 2, col: -1 },
  ];
  westCoords.forEach((rc, idx) => {
    beds.push({
      id: 20 + idx,
      row: rc.row,
      col: rc.col,
      state: 'locked',
      cropId: null,
      growthProgress: 0,
      moisture: 0,
      fertility: 0,
      hasSprinkler: false,
      inGreenhouse: false,
      crossSparkTimer: 0,
    });
  });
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
    hoeLevel: 1,
    basketLevel: 1,
    compost: 2,
    weeds: 0,
    selectedTool: 'smart',
    selectedSeed: 'turnip',
    heldGiftCropId: null,
    inventorySort: 'name',
    campfireBuilt: false,
    campfireLit: false,
    shrineVisitedDay: 0,
    greenhouseUnlocked: false,
    scarecrowBuilt: false,
    beehives: 0,
    beehiveTimers: [0, 0],
    beehiveReady: [null, null],
    machines: createInitialMachines(),
    orchard: createInitialOrchard(),
    foragedToday: [],
    cropOfTheDay: 'turnip',
    portContract: null,
    roofColor: 'terracotta',
    decor: {
      stonePaths: false,
      flowerArch: false,
      pennantGarland: false,
    },
    pet: 'none',
    petDigCooldown: 50,
    expansionEast: false,
    expansionWest: false,
    kitchenBuffTimer: 0,
    beds: createEmptyBeds(),
    seeds: { turnip: 5 },
    harvested: {},
    goldHarvested: {},
    pantry: {},
    discoveredCrops: ['turnip', 'radish', 'carrot', 'lettuce', 'tulip'],
    villagers: {
      mei: { id: 'mei', xp: 100, hearts: 1, chapter: 0, talkedToday: false, giftedToday: false, lastVisitDay: 0 },
      barnaby: { id: 'barnaby', xp: 100, hearts: 1, chapter: 0, talkedToday: false, giftedToday: false, lastVisitDay: 0 },
      sora: { id: 'sora', xp: 100, hearts: 1, chapter: 0, talkedToday: false, giftedToday: false, lastVisitDay: 0 },
      kiki: { id: 'kiki', xp: 100, hearts: 1, chapter: 0, talkedToday: false, giftedToday: false, lastVisitDay: 0 },
    },
    market: {},
    contracts: [],
    storyFlags: {},
    personality: { shy: 0, bold: 0, teasing: 0 },
    unlockedJournalPages: ['page_1'],
    coupleOutfit: 'classic',
    unlockedPolaroids: [],
    polaroidDates: {},
    walkingWithMei: false,
    endingId: null,
    unlockedEndings: [],
    piesBaked: 0,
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
        handwritten: true,
        signOff: 'Warmly, Mei',
        isStoryLetter: true,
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
      dishesCooked: 0,
      artisanCrafted: 0,
      foragedItems: 0,
      fruitHarvested: 0,
      crowsScared: 0,
      petFinds: 0,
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
  base.cropOfTheDay = rollCropOfTheDay(base);
  base.contracts = generateDailyContracts(base);
  base.portContract = generatePortBulkContract(base);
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

  const mergedBeds: GardenBedData[] = fresh.beds.map((defaultBed, idx) => {
    const oldBed = Array.isArray(saved.beds) ? saved.beds[idx] : undefined;
    if (!oldBed) return defaultBed;
    return {
      ...defaultBed,
      ...oldBed,
      id: idx,
      row: defaultBed.row,
      col: defaultBed.col,
      inGreenhouse: idx < 4,
    };
  });

  const savedMachines = saved.machines;
  const mergedMachines = createInitialMachines();
  if (savedMachines) {
    (['jam_maker', 'tea_dryer', 'flour_mill', 'seed_maker'] as const).forEach((mid) => {
      if (savedMachines[mid]) {
        mergedMachines[mid] = { ...mergedMachines[mid], ...savedMachines[mid] };
      }
    });
  }

  const mergedOrchard: FruitTreeSlot[] = fresh.orchard.map((slot, idx) => {
    const oldSlot = Array.isArray(saved.orchard) ? saved.orchard[idx] : undefined;
    return oldSlot ? { ...slot, ...oldSlot, id: idx } : slot;
  });

  const merged: GameState = {
    ...fresh,
    ...saved,
    version: SAVE_VERSION,
    puddleWetness:
      typeof saved.puddleWetness === 'number' && Number.isFinite(saved.puddleWetness)
        ? Math.max(0, Math.min(1, saved.puddleWetness))
        : fresh.puddleWetness,
    hoeLevel: typeof saved.hoeLevel === 'number' ? Math.max(1, Math.min(4, saved.hoeLevel)) : 1,
    basketLevel: typeof saved.basketLevel === 'number' ? Math.max(1, Math.min(4, saved.basketLevel)) : 1,
    weeds: typeof saved.weeds === 'number' && Number.isFinite(saved.weeds) ? saved.weeds : 0,
    heldGiftCropId: saved.heldGiftCropId ?? null,
    inventorySort: saved.inventorySort ?? 'name',
    campfireBuilt: Boolean(saved.campfireBuilt),
    campfireLit: Boolean(saved.campfireLit),
    scarecrowBuilt: Boolean(saved.scarecrowBuilt),
    shrineVisitedDay: typeof saved.shrineVisitedDay === 'number' ? saved.shrineVisitedDay : 0,
    beehiveTimers:
      Array.isArray(saved.beehiveTimers) && saved.beehiveTimers.length === 2
        ? [saved.beehiveTimers[0] ?? 0, saved.beehiveTimers[1] ?? 0]
        : [0, 0],
    beehiveReady:
      Array.isArray(saved.beehiveReady) && saved.beehiveReady.length === 2
        ? [saved.beehiveReady[0] ?? null, saved.beehiveReady[1] ?? null]
        : [null, null],
    machines: mergedMachines,
    orchard: mergedOrchard,
    foragedToday: Array.isArray(saved.foragedToday) ? saved.foragedToday : [],
    cropOfTheDay: typeof saved.cropOfTheDay === 'string' && saved.cropOfTheDay ? saved.cropOfTheDay : fresh.cropOfTheDay,
    portContract: saved.portContract ?? fresh.portContract,
    roofColor: saved.roofColor ?? 'terracotta',
    decor: { ...fresh.decor, ...(saved.decor ?? {}) },
    pet: saved.pet ?? 'none',
    petDigCooldown: typeof saved.petDigCooldown === 'number' ? saved.petDigCooldown : 50,
    expansionEast: Boolean(saved.expansionEast),
    expansionWest: Boolean(saved.expansionWest),
    kitchenBuffTimer: typeof saved.kitchenBuffTimer === 'number' ? saved.kitchenBuffTimer : 0,
    beds: mergedBeds,
    villagers: {
      mei: { ...fresh.villagers.mei, ...(saved.villagers?.mei ?? {}) },
      barnaby: { ...fresh.villagers.barnaby, ...(saved.villagers?.barnaby ?? {}) },
      sora: { ...fresh.villagers.sora, ...(saved.villagers?.sora ?? {}) },
      kiki: { ...fresh.villagers.kiki, ...(saved.villagers?.kiki ?? {}) },
    },
    seeds: { ...fresh.seeds, ...(saved.seeds ?? {}) },
    harvested: { ...(saved.harvested ?? {}) },
    goldHarvested: { ...(saved.goldHarvested ?? {}) },
    pantry: { ...(saved.pantry ?? {}) },
    discoveredCrops: Array.isArray(saved.discoveredCrops)
      ? Array.from(new Set([...fresh.discoveredCrops, ...saved.discoveredCrops]))
      : fresh.discoveredCrops,
    storyFlags: { ...(saved.storyFlags ?? {}) },
    personality: {
      shy: typeof saved.personality?.shy === 'number' ? Math.max(0, saved.personality.shy) : 0,
      bold: typeof saved.personality?.bold === 'number' ? Math.max(0, saved.personality.bold) : 0,
      teasing: typeof saved.personality?.teasing === 'number' ? Math.max(0, saved.personality.teasing) : 0,
    },
    unlockedJournalPages: Array.isArray(saved.unlockedJournalPages)
      ? Array.from(new Set(['page_1', ...saved.unlockedJournalPages]))
      : ['page_1'],
    coupleOutfit: saved.coupleOutfit ?? 'classic',
    unlockedPolaroids: Array.isArray(saved.unlockedPolaroids) ? Array.from(new Set(saved.unlockedPolaroids)) : [],
    polaroidDates: saved.polaroidDates && typeof saved.polaroidDates === 'object' ? { ...saved.polaroidDates } : {},
    walkingWithMei: Boolean(saved.walkingWithMei),
    endingId: saved.endingId ?? null,
    unlockedEndings: Array.isArray(saved.unlockedEndings) ? Array.from(new Set(saved.unlockedEndings)) : [],
    piesBaked: typeof saved.piesBaked === 'number' && Number.isFinite(saved.piesBaked) ? saved.piesBaked : 0,
    letters: Array.isArray(saved.letters) ? saved.letters : fresh.letters,
    cosmetics: { ...fresh.cosmetics, ...(saved.cosmetics ?? {}) },
    stats: {
      ...fresh.stats,
      ...(saved.stats ?? {}),
      fishCaught: saved.stats?.fishCaught ?? 0,
      bugsCaught: saved.stats?.bugsCaught ?? 0,
      dishesCooked: saved.stats?.dishesCooked ?? 0,
      artisanCrafted: saved.stats?.artisanCrafted ?? 0,
      foragedItems: saved.stats?.foragedItems ?? 0,
      fruitHarvested: saved.stats?.fruitHarvested ?? 0,
      crowsScared: saved.stats?.crowsScared ?? 0,
      petFinds: saved.stats?.petFinds ?? 0,
    },
    dailyLedger: mergedLedger,
    settings: { ...fresh.settings, ...(saved.settings ?? {}) },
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

export function addPersonalityTrait(state: GameState, trait: PersonalityTrait, amount = 1): void {
  if (!state.personality) {
    state.personality = { shy: 0, bold: 0, teasing: 0 };
  }
  state.personality[trait] = Math.max(0, (state.personality[trait] ?? 0) + amount);
}

export function getDominantTrait(state: GameState): PersonalityTrait | null {
  const p = state.personality;
  if (!p) return null;
  const entries: Array<[PersonalityTrait, number]> = [
    ['shy', p.shy ?? 0],
    ['bold', p.bold ?? 0],
    ['teasing', p.teasing ?? 0],
  ];
  entries.sort((a, b) => b[1] - a[1]);
  return entries[0][1] > 0 ? entries[0][0] : null;
}

export function traitLabel(trait: PersonalityTrait): string {
  if (trait === 'shy') return 'Shy';
  if (trait === 'bold') return 'Bold';
  return 'Teasing';
}

