import { CROP_LIST, getCrop, isCropPurchasable } from '../crops/cropData';
import type { Contract, GameState, MarketEntry, VillagerId } from './types';

export function rollDailyMarket(state: GameState): Record<string, MarketEntry> {
  const prev = state.market || {};
  const next: Record<string, MarketEntry> = {};

  for (const crop of CROP_LIST) {
    const oldEntry = prev[crop.id];
    // Seasonal demand bias + gentle daily sine wave + random fluctuation
    const seasonalBoost = crop.favoriteSeasons?.includes(state.season) ? 1.16 : state.season === 'winter' ? 1.2 : 1.0;
    const wave = Math.sin(state.totalDays * 0.85 + crop.seedCost * 0.2) * 0.14;
    const noise = (Math.random() - 0.48) * 0.34;
    const isSurge = Math.random() < 0.11;
    const multiplier = isSurge
      ? 1.48 + Math.random() * 0.25
      : Math.max(0.74, Math.min(1.38, seasonalBoost + wave + noise));

    // Sora's friendship permanently boosts sell prices (+4% per heart)
    const soraBonus = 1 + state.villagers.sora.hearts * 0.04;
    // Prestige Golden Heirloom Seeds (+25% per seed)
    const heirloomBonus = 1 + state.heirloomSeeds * 0.25;

    const price = Math.max(
      Math.round(crop.baseSell * 0.7),
      Math.round(crop.baseSell * multiplier * soraBonus * heirloomBonus)
    );
    const prevPrice = oldEntry?.price ?? Math.round(crop.baseSell * soraBonus * heirloomBonus);
    const diff = (price - prevPrice) / Math.max(1, prevPrice);

    let trend: MarketEntry['trend'] = 'steady';
    if (isSurge || diff > 0.24) trend = 'surge';
    else if (diff > 0.05) trend = 'up';
    else if (diff < -0.05) trend = 'down';

    next[crop.id] = {
      cropId: crop.id,
      price,
      prevPrice,
      trend,
      multiplier,
    };
  }

  return next;
}

export function getSeedBuyPrice(cropId: string, state: GameState): number {
  const crop = getCrop(cropId);
  if (!crop) return 10;
  // Mei's friendship discounts rare & regular seeds up to 35%
  const meiDiscount = Math.min(0.35, state.villagers.mei.hearts * 0.035);
  return Math.max(3, Math.round(crop.seedCost * (1 - meiDiscount)));
}

export function getCropSellPrice(cropId: string, state: GameState): number {
  const entry = state.market[cropId];
  if (entry) return entry.price;
  const crop = getCrop(cropId);
  if (!crop) return 10;
  return Math.round(
    crop.baseSell * (1 + state.villagers.sora.hearts * 0.04) * (1 + state.heirloomSeeds * 0.25)
  );
}

const CONTRACT_TITLES: Record<VillagerId, string[]> = {
  mei: ['Herbarium Specimen Order', 'Botanical Seed Study', 'Morning Dew Sample'],
  barnaby: ['Hearty Workbench Lunch', 'Timber Crew Harvest Box', 'Festival Pantry Crate'],
  sora: ['Traveling Caravan Bundle', 'Highland Tea Stall Order', 'Golden Lantern Crate'],
  kiki: ['Forest Picnic Basket', 'Moonlight Jam Jar Batch', 'Cozy Kettle Stew Supply'],
};

export function generateDailyContracts(state: GameState): Contract[] {
  const pool = CROP_LIST.filter(
    (c) => isCropPurchasable(c, state.year, state.discoveredCrops) && c.tier <= Math.min(3, 1 + Math.floor(state.totalDays / 3) + (state.year > 1 ? 1 : 0))
  );
  const safePool = pool.length > 0 ? pool : [CROP_LIST[0]];
  const villagers: VillagerId[] = ['mei', 'barnaby', 'sora', 'kiki'];
  const contracts: Contract[] = [];

  const count = state.villagers.sora.hearts >= 3 ? 4 : 3;
  for (let i = 0; i < count; i++) {
    const vid = villagers[(state.totalDays + i) % villagers.length];
    const exotic = i === 3;
    const crop = exotic
      ? CROP_LIST.filter((c) => c.tier >= 2 && isCropPurchasable(c, state.year, state.discoveredCrops)).slice(-3)[0] ?? safePool[0]
      : safePool[Math.floor(Math.random() * safePool.length)];
    const qty = exotic ? 3 + (state.year - 1) : 2 + Math.floor(Math.random() * 3);
    const unitSell = getCropSellPrice(crop.id, state);
    const bonusMult = exotic ? 1.75 : 1.38;
    const titles = CONTRACT_TITLES[vid];

    contracts.push({
      id: `c_${state.totalDays}_${i}_${crop.id}`,
      villagerId: vid,
      cropId: crop.id,
      qty,
      rewardCoins: Math.round(unitSell * qty * bonusMult),
      rewardRep: exotic ? 28 : 12,
      rewardHearts: exotic ? 55 : 35,
      completed: false,
      exotic,
      title: exotic ? `Exotic: ${titles[0]}` : titles[(state.totalDays + i) % titles.length],
    });
  }

  return contracts;
}
