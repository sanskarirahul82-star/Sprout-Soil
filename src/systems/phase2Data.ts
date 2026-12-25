import type {
  ArtisanMachineId,
  FruitTreeSpecies,
  GameState,
  RoofColorId,
} from './types';

export interface PantryItemDef {
  id: string;
  name: string;
  category: 'forage' | 'fruit' | 'honey' | 'artisan' | 'dish';
  baseSell: number;
  color: string;
  description: string;
  lovedBy?: ('mei' | 'barnaby' | 'sora' | 'kiki')[];
  buffSeconds?: number;
}

export const PANTRY_ITEMS: PantryItemDef[] = [
  // Foraging (#29)
  {
    id: 'wild_berry',
    name: 'Wild Blackberry',
    category: 'forage',
    baseSell: 22,
    color: '#5b3c6e',
    description: 'Sun-warmed forest blackberries gathered along the shaded lanes.',
    lovedBy: ['kiki'],
  },
  {
    id: 'mushroom',
    name: 'Woodland Chanterelle',
    category: 'forage',
    baseSell: 28,
    color: '#d99848',
    description: 'Golden mossy forest mushrooms prized for cozy farmhouse soups.',
    lovedBy: ['barnaby', 'kiki'],
  },
  {
    id: 'meadow_herb',
    name: 'Meadow Thyme',
    category: 'forage',
    baseSell: 20,
    color: '#6fb378',
    description: 'Fragrant wild herb harvested beside sunny crossroads.',
    lovedBy: ['mei'],
  },

  // Beehives Honey Variants (#21)
  {
    id: 'wildflower_honey',
    name: 'Wildflower Honey',
    category: 'honey',
    baseSell: 64,
    color: '#f2b838',
    description: 'Golden meadow honey spun by cheerful homestead bees.',
    lovedBy: ['sora', 'kiki'],
  },
  {
    id: 'lavender_honey',
    name: 'Lavender Honey',
    category: 'honey',
    baseSell: 98,
    color: '#b599e0',
    description: 'Silky floral honey infused by nearby Calm Lavender blooms.',
    lovedBy: ['mei', 'sora'],
  },
  {
    id: 'sunbeam_honey',
    name: 'Sunbeam Honey',
    category: 'honey',
    baseSell: 92,
    color: '#ffd147',
    description: 'Radiant amber honey kissed by neighboring Sunbeam Blooms.',
    lovedBy: ['barnaby', 'sora'],
  },
  {
    id: 'blossom_honey',
    name: 'Hybrid Blossom Honey',
    category: 'honey',
    baseSell: 165,
    color: '#f7a6d6',
    description: 'Rare iridescent honey crafted beside cross-bred hybrid flowers!',
    lovedBy: ['mei', 'sora', 'kiki', 'barnaby'],
  },

  // Orchard Cherry (#19 — apple & peach reuse CROP_LIST harvested stock!)
  {
    id: 'cherry',
    name: 'Blossom Cherry',
    category: 'fruit',
    baseSell: 86,
    color: '#d94565',
    description: 'Ruby orchard cherries picked straight from your homestead tree.',
    lovedBy: ['mei', 'kiki'],
  },

  // Artisan Goods (#22)
  {
    id: 'berry_jam',
    name: 'Meadow Berry Jam',
    category: 'artisan',
    baseSell: 138,
    color: '#c93855',
    description: 'Small-batch ruby preserves simmered in the Jam Maker.',
    lovedBy: ['kiki', 'sora'],
  },
  {
    id: 'orchard_jam',
    name: 'Orchard Fruit Jam',
    category: 'artisan',
    baseSell: 195,
    color: '#e8784e',
    description: 'Velvety orchard compote sealed warm in glass jars.',
    lovedBy: ['barnaby', 'sora'],
  },
  {
    id: 'aromatic_tea',
    name: 'Aromatic Tea Blend',
    category: 'artisan',
    baseSell: 145,
    color: '#88b36b',
    description: 'Sun-dried floral & herbal leaves steeped for calm evenings.',
    lovedBy: ['mei', 'sora'],
    buffSeconds: 50,
  },
  {
    id: 'stone_flour',
    name: 'Stoneground Flour',
    category: 'artisan',
    baseSell: 108,
    color: '#f2e4c9',
    description: 'Warm silky flour milled from sweet harvest grain & roots.',
    lovedBy: ['barnaby'],
  },

  // Cooking Dishes (#30)
  {
    id: 'turnip_soup',
    name: 'Turnip Soup',
    category: 'dish',
    baseSell: 125,
    color: '#e8cfa4',
    description: 'Creamy hearth soup. Grants +25% garden growth speed for 60s!',
    lovedBy: ['barnaby'],
    buffSeconds: 60,
  },
  {
    id: 'berry_tart',
    name: 'Berry Tart',
    category: 'dish',
    baseSell: 245,
    color: '#cf4863',
    description: 'Flaky glazed pastry bursting with berries. Beloved by neighbors!',
    lovedBy: ['kiki', 'mei'],
  },
  {
    id: 'herbal_tea_cup',
    name: 'Honey Herbal Tea',
    category: 'dish',
    baseSell: 215,
    color: '#c9a66b',
    description: 'Steaming cup of meadow tea & honey. Grants +25% growth speed for 75s!',
    lovedBy: ['mei', 'sora'],
    buffSeconds: 75,
  },
  {
    id: 'orchard_pie',
    name: 'Orchard Pie',
    category: 'dish',
    baseSell: 420,
    color: '#d98f4a',
    description: 'Golden lattice pie baked with apples, peaches & stoneground flour.',
    lovedBy: ['barnaby', 'sora'],
  },
  {
    id: 'harvest_salad',
    name: 'Harvest Salad',
    category: 'dish',
    baseSell: 175,
    color: '#73bd58',
    description: 'Crisp sunlit bowl of lettuce, tomato, and honey carrot.',
    lovedBy: ['mei', 'kiki'],
  },
];

export const PANTRY_BY_ID: Record<string, PantryItemDef> = Object.fromEntries(
  PANTRY_ITEMS.map((i) => [i.id, i])
);

export function getPantryItem(id: string | null | undefined): PantryItemDef | undefined {
  if (!id) return undefined;
  return PANTRY_BY_ID[id];
}

export interface CookingIngredient {
  id: string;
  source: 'harvested' | 'pantry';
  qty: number;
  label: string;
}

export interface CookingRecipe {
  id: string;
  name: string;
  description: string;
  ingredients: CookingIngredient[];
  buffSeconds?: number;
}

export const COOKING_RECIPES: CookingRecipe[] = [
  {
    id: 'turnip_soup',
    name: 'Turnip Soup',
    description: 'Sells for 125c · +25% garden growth buff (60s)',
    ingredients: [
      { id: 'turnip', source: 'harvested', qty: 2, label: 'Cream Turnip' },
      { id: 'mushroom', source: 'pantry', qty: 1, label: 'Chanterelle' },
    ],
    buffSeconds: 60,
  },
  {
    id: 'harvest_salad',
    name: 'Harvest Salad',
    description: 'Sells for 175c · Crisp villager gift',
    ingredients: [
      { id: 'lettuce', source: 'harvested', qty: 1, label: 'Dew Lettuce' },
      { id: 'tomato', source: 'harvested', qty: 1, label: 'Hearth Tomato' },
      { id: 'carrot', source: 'harvested', qty: 1, label: 'Honey Carrot' },
    ],
  },
  {
    id: 'herbal_tea_cup',
    name: 'Honey Herbal Tea',
    description: 'Sells for 215c · +25% growth buff (75s)',
    ingredients: [
      { id: 'meadow_herb', source: 'pantry', qty: 1, label: 'Meadow Thyme' },
      { id: 'lavender', source: 'harvested', qty: 1, label: 'Calm Lavender' },
      { id: 'wildflower_honey', source: 'pantry', qty: 1, label: 'Wildflower Honey' },
    ],
    buffSeconds: 75,
  },
  {
    id: 'berry_tart',
    name: 'Berry Tart',
    description: 'Sells for 245c · Kiki & Mei favorite',
    ingredients: [
      { id: 'strawberry', source: 'harvested', qty: 1, label: 'Meadow Berry' },
      { id: 'wild_berry', source: 'pantry', qty: 1, label: 'Wild Blackberry' },
      { id: 'stone_flour', source: 'pantry', qty: 1, label: 'Stoneground Flour' },
    ],
  },
  {
    id: 'orchard_pie',
    name: 'Orchard Pie',
    description: 'Sells for 420c · Premium homestead dessert',
    ingredients: [
      { id: 'apple', source: 'harvested', qty: 1, label: 'Pippin Apple' },
      { id: 'peach', source: 'harvested', qty: 1, label: 'Blossom Peach' },
      { id: 'stone_flour', source: 'pantry', qty: 1, label: 'Stoneground Flour' },
    ],
  },
];

export interface ArtisanMachineMeta {
  id: ArtisanMachineId;
  name: string;
  shortLabel: string;
  description: string;
  unlockCost: number;
  processSeconds: number;
  color: string;
}

export const ARTISAN_MACHINES: Record<ArtisanMachineId, ArtisanMachineMeta> = {
  jam_maker: {
    id: 'jam_maker',
    name: 'Copper Jam Maker',
    shortLabel: 'Jam Maker',
    description: 'Simmers berries & orchard fruits into rich artisan jam jars.',
    unlockCost: 140,
    processSeconds: 26,
    color: '#c94c5b',
  },
  tea_dryer: {
    id: 'tea_dryer',
    name: 'Cedar Tea Dryer',
    shortLabel: 'Tea Dryer',
    description: 'Dries flowers & wild herbs into fragrant tea blends.',
    unlockCost: 130,
    processSeconds: 22,
    color: '#73a86b',
  },
  flour_mill: {
    id: 'flour_mill',
    name: 'Stone Flour Mill',
    shortLabel: 'Flour Mill',
    description: 'Grinds corn, pumpkin, carrot, or turnip into stoneground flour.',
    unlockCost: 150,
    processSeconds: 24,
    color: '#d9c5a2',
  },
  seed_maker: {
    id: 'seed_maker',
    name: 'Brass Seed Maker',
    shortLabel: 'Seed Maker',
    description: 'Turns crops into 2× seeds — or Gold Star crops into 3× high-grade seeds!',
    unlockCost: 165,
    processSeconds: 18,
    color: '#d9a441',
  },
};

export interface ArtisanRecipeOption {
  inputId: string;
  source: 'harvested' | 'pantry' | 'gold';
  label: string;
  outputId: string;
  outputQty: number;
  outputLabel: string;
}

export function getMachineInputs(machineId: ArtisanMachineId): ArtisanRecipeOption[] {
  switch (machineId) {
    case 'jam_maker':
      return [
        { inputId: 'strawberry', source: 'harvested', label: 'Meadow Berry', outputId: 'berry_jam', outputQty: 1, outputLabel: 'Meadow Berry Jam' },
        { inputId: 'blueberry', source: 'harvested', label: 'Cobalt Berry', outputId: 'berry_jam', outputQty: 1, outputLabel: 'Meadow Berry Jam' },
        { inputId: 'wild_berry', source: 'pantry', label: 'Wild Blackberry', outputId: 'berry_jam', outputQty: 1, outputLabel: 'Meadow Berry Jam' },
        { inputId: 'apple', source: 'harvested', label: 'Pippin Apple', outputId: 'orchard_jam', outputQty: 1, outputLabel: 'Orchard Fruit Jam' },
        { inputId: 'peach', source: 'harvested', label: 'Blossom Peach', outputId: 'orchard_jam', outputQty: 1, outputLabel: 'Orchard Fruit Jam' },
        { inputId: 'cherry', source: 'pantry', label: 'Blossom Cherry', outputId: 'orchard_jam', outputQty: 1, outputLabel: 'Orchard Fruit Jam' },
      ];
    case 'tea_dryer':
      return [
        { inputId: 'meadow_herb', source: 'pantry', label: 'Meadow Thyme', outputId: 'aromatic_tea', outputQty: 1, outputLabel: 'Aromatic Tea Blend' },
        { inputId: 'lavender', source: 'harvested', label: 'Calm Lavender', outputId: 'aromatic_tea', outputQty: 1, outputLabel: 'Aromatic Tea Blend' },
        { inputId: 'sunflower', source: 'harvested', label: 'Sunbeam Bloom', outputId: 'aromatic_tea', outputQty: 1, outputLabel: 'Aromatic Tea Blend' },
        { inputId: 'rose', source: 'harvested', label: 'Briar Rose', outputId: 'aromatic_tea', outputQty: 1, outputLabel: 'Aromatic Tea Blend' },
        { inputId: 'tulip', source: 'harvested', label: 'Spring Tulip', outputId: 'aromatic_tea', outputQty: 1, outputLabel: 'Aromatic Tea Blend' },
      ];
    case 'flour_mill':
      return [
        { inputId: 'corn', source: 'harvested', label: 'Sweet Corn', outputId: 'stone_flour', outputQty: 2, outputLabel: '2× Stoneground Flour' },
        { inputId: 'pumpkin', source: 'harvested', label: 'Cottage Pumpkin', outputId: 'stone_flour', outputQty: 2, outputLabel: '2× Stoneground Flour' },
        { inputId: 'carrot', source: 'harvested', label: 'Honey Carrot', outputId: 'stone_flour', outputQty: 1, outputLabel: 'Stoneground Flour' },
        { inputId: 'turnip', source: 'harvested', label: 'Cream Turnip', outputId: 'stone_flour', outputQty: 1, outputLabel: 'Stoneground Flour' },
      ];
    case 'seed_maker':
      return []; // Handled dynamically from state.goldHarvested & state.harvested!
  }
}

export interface FruitTreeMeta {
  species: FruitTreeSpecies;
  name: string;
  saplingCost: number;
  growSeconds: number;
  fruitCycleSeconds: number;
  fruitId: string;
  fruitSource: 'harvested' | 'pantry';
  fruitColor: string;
  blossomColor: string;
  canopyColor: string;
}

export const FRUIT_TREES: Record<FruitTreeSpecies, FruitTreeMeta> = {
  apple: {
    species: 'apple',
    name: 'Pippin Apple Tree',
    saplingCost: 85,
    growSeconds: 45,
    fruitCycleSeconds: 36,
    fruitId: 'apple',
    fruitSource: 'harvested',
    fruitColor: '#cf3e3e',
    blossomColor: '#fff2f2',
    canopyColor: '#4f9142',
  },
  peach: {
    species: 'peach',
    name: 'Blossom Peach Tree',
    saplingCost: 95,
    growSeconds: 48,
    fruitCycleSeconds: 38,
    fruitId: 'peach',
    fruitSource: 'harvested',
    fruitColor: '#f79c81',
    blossomColor: '#f7b8cc',
    canopyColor: '#59a14e',
  },
  cherry: {
    species: 'cherry',
    name: 'Blossom Cherry Tree',
    saplingCost: 110,
    growSeconds: 52,
    fruitCycleSeconds: 40,
    fruitId: 'cherry',
    fruitSource: 'pantry',
    fruitColor: '#d93d60',
    blossomColor: '#ffd4e3',
    canopyColor: '#66ad5c',
  },
};

export const ROOF_PALETTES: { id: RoofColorId; name: string; hex: string; cost: number }[] = [
  { id: 'terracotta', name: 'Terracotta', hex: '#d87052', cost: 0 },
  { id: 'sage', name: 'Moss Sage', hex: '#5b8a6b', cost: 45 },
  { id: 'slate', name: 'Slate Blue', hex: '#5b7899', cost: 45 },
  { id: 'honey', name: 'Honey Gold', hex: '#d49a42', cost: 55 },
  { id: 'plum', name: 'Berry Plum', hex: '#945673', cost: 65 },
];

export const TOOL_TIER_NAMES = ['', 'Starter', 'Bronze', 'Iron', 'Gold'] as const;

export function getScarecrowCost(state: GameState): number {
  const discount = Math.min(0.4, state.villagers.barnaby.hearts * 0.04);
  return Math.round(90 * (1 - discount));
}

export function getExpansionCost(side: 'east' | 'west', state: GameState): number {
  const discount = Math.min(0.4, state.villagers.barnaby.hearts * 0.04);
  const base = side === 'east' ? 280 : 340;
  return Math.round(base * (1 - discount));
}

export function getDecorCost(key: keyof GameState['decor'], state: GameState): number {
  const discount = Math.min(0.4, state.villagers.barnaby.hearts * 0.04);
  const base = key === 'stonePaths' ? 60 : key === 'flowerArch' ? 85 : 70;
  return Math.round(base * (1 - discount));
}

export function getHoeUpgradeCost(level: number, state: GameState): number {
  const discount = Math.min(0.4, state.villagers.barnaby.hearts * 0.04);
  const costs = [0, 80, 195, 360];
  return Math.round((costs[level] ?? 999) * (1 - discount));
}

export function getBasketUpgradeCost(level: number, state: GameState): number {
  const discount = Math.min(0.4, state.villagers.barnaby.hearts * 0.04);
  const costs = [0, 85, 200, 380];
  return Math.round((costs[level] ?? 999) * (1 - discount));
}

export function getMachineUnlockCost(machineId: ArtisanMachineId, state: GameState): number {
  const discount = Math.min(0.4, state.villagers.barnaby.hearts * 0.04);
  return Math.round(ARTISAN_MACHINES[machineId].unlockCost * (1 - discount));
}

export function getPantrySellPrice(itemId: string, state: GameState): number {
  const def = PANTRY_BY_ID[itemId];
  if (!def) return 10;
  const soraBonus = 1 + state.villagers.sora.hearts * 0.04;
  const heirloomBonus = 1 + state.heirloomSeeds * 0.25;
  return Math.round(def.baseSell * soraBonus * heirloomBonus);
}

export const HYBRID_FLOWER_IDS = ['sunblossom', 'aurora_tulip', 'crimson_lotus', 'trufflerose'] as const;

export function isHybridFlower(cropId: string): boolean {
  return (HYBRID_FLOWER_IDS as readonly string[]).includes(cropId);
}
