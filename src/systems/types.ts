export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export type TimePhase = 'morning' | 'golden' | 'sunset' | 'night';
export type WeatherType = 'clear' | 'breezy' | 'drizzle' | 'rain' | 'mist';
export type VillagerId = 'mei' | 'barnaby' | 'sora' | 'kiki';
export type VoiceCharacterId = VillagerId | 'rowan';
export type Expression = 'happy' | 'blush' | 'shy' | 'surprised' | 'warm' | 'thoughtful' | 'proud';
export type ToolId =
  | 'smart'
  | 'water'
  | 'hoe'
  | 'plant'
  | 'compost'
  | 'harvest'
  | 'fishing_rod'
  | 'bug_net'
  | 'gift';
export type BedState = 'locked' | 'overgrown' | 'untilled' | 'tilled' | 'growing' | 'ready';
export type ZoneId = 'homestead' | 'market' | 'workshop' | 'heart_tree';
export type InventorySortMode = 'name' | 'qty' | 'value';

export interface DailyLedger {
  dayStamp: string;
  coinsEarned: number;
  cropsSold: number;
  cropsHarvested: number;
  fishCaught: number;
  bugsCaught: number;
  friendshipGained: Record<VillagerId, number>;
}

export interface PlayerState {
  x: number;
  z: number;
  yaw: number;
}

export interface CropDefinition {
  id: string;
  name: string;
  tier: 1 | 2 | 3 | 4;
  category: 'vegetable' | 'berry' | 'flower' | 'orchard' | 'hybrid' | 'heirloom';
  archetype:
    | 'turnip'
    | 'radish'
    | 'carrot'
    | 'lettuce'
    | 'strawberry'
    | 'tomato'
    | 'blueberry'
    | 'corn'
    | 'pumpkin'
    | 'sunflower'
    | 'lavender'
    | 'apple'
    | 'peach'
    | 'melon'
    | 'moonberry'
    | 'sunblossom'
    | 'ambersquash'
    | 'starlight'
    | 'trufflerose';
  seedCost: number;
  baseSell: number;
  growSeconds: number; // total real-time seconds to reach stage 4 when watered
  primaryColor: string;
  secondaryColor: string;
  foliageColor: string;
  accentColor: string;
  description: string;
  minYear?: number;
  isHybrid?: boolean;
  isHeirloom?: boolean;
  hybridParents?: [string, string];
  favoriteSeasons?: SeasonId[];
  iconEmoji: string;
}

export interface GardenBedData {
  id: number; // 0..15 (4x4 grid)
  row: number;
  col: number;
  state: BedState;
  cropId: string | null;
  growthProgress: number; // 0..1
  moisture: number; // 0..1
  fertility: number; // 0..1 (compost boosts growth + yield)
  hasSprinkler: boolean;
  inGreenhouse: boolean;
  crossSparkTimer: number; // visual indicator when hybrid pollination happened
}

export interface MarketEntry {
  cropId: string;
  price: number;
  prevPrice: number;
  trend: 'up' | 'down' | 'surge' | 'steady';
  multiplier: number;
}

export interface Contract {
  id: string;
  villagerId: VillagerId;
  cropId: string;
  qty: number;
  rewardCoins: number;
  rewardRep: number;
  rewardHearts: number;
  completed: boolean;
  exotic?: boolean;
  title: string;
}

export interface VillagerState {
  id: VillagerId;
  xp: number; // 100 xp per heart, capped at 1000 (10 hearts)
  hearts: number; // 1..10 derived
  chapter: number; // completed main chapters (Mei: 0..6, others: 0..4)
  talkedToday: boolean;
  giftedToday: boolean;
  lastVisitDay: number;
}

export interface LetterEntry {
  id: string;
  from: VillagerId;
  subject: string;
  body: string;
  dayStamp: string;
  read: boolean;
  reward?: {
    coins?: number;
    compost?: number;
    seeds?: Record<string, number>;
    hearts?: number;
  };
  rewardClaimed: boolean;
}

export interface GameSettings {
  musicEnabled: boolean;
  sfxEnabled: boolean;
  hapticsEnabled: boolean;
  highQuality: boolean;
  showFps: boolean;
  timeSpeed: 'cozy' | 'relaxed' | 'brisk';
}

export interface CosmeticUpgrades {
  blossomLanterns: boolean;
  goldenWeathervane: boolean;
  auroraFireflies: boolean;
}

export interface GameStats {
  totalHarvests: number;
  totalCoinsEarned: number;
  lifetimeCoinsEarned: number;
  hybridsDiscovered: number;
  weedsCleared: number;
  contractsCompleted: number;
  daysPlayed: number;
  cropsHarvestedById: Record<string, number>;
  fishCaught?: number;
  bugsCaught?: number;
}

export interface GameState {
  version: number;
  started: boolean;
  coins: number;
  heirloomSeeds: number; // Golden Heirloom Seeds (prestige currency)
  reputation: number;
  year: number;
  season: SeasonId;
  dayInSeason: number; // 1..7 per cozy season
  totalDays: number;
  timeOfDay: number; // 0..1 (0 = 6am morning, 0.35 = noon, 0.6 = golden hour, 0.78 = sunset, 0.9 = night)
  weather: WeatherType;
  weatherTimer: number;
  puddleWetness: number; // 0..1 reflective road puddles after rain, drying by noon
  wateringCanLevel: number; // 1..4
  compost: number;
  selectedTool: ToolId;
  selectedSeed: string;
  heldGiftCropId: string | null;
  inventorySort: InventorySortMode;
  campfireBuilt: boolean;
  campfireLit: boolean;
  shrineVisitedDay: number;
  greenhouseUnlocked: boolean;
  beehives: number; // 0..2
  beds: GardenBedData[];
  seeds: Record<string, number>;
  harvested: Record<string, number>;
  discoveredCrops: string[];
  villagers: Record<VillagerId, VillagerState>;
  market: Record<string, MarketEntry>;
  contracts: Contract[];
  storyFlags: Record<string, boolean>;
  letters: LetterEntry[];
  cosmetics: CosmeticUpgrades;
  stats: GameStats;
  dailyLedger: DailyLedger;
  settings: GameSettings;
  player?: PlayerState;
}

export interface WorldSnapshot {
  timeOfDay: number;
  phase: TimePhase;
  weather: WeatherType;
  season: SeasonId;
  greenhouseUnlocked: boolean;
  beehives: number;
  cosmetics: CosmeticUpgrades;
}
