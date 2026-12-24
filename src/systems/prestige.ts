import type { GameState } from './types';

export interface PrestigeProgress {
  coinsGoal: number;
  coinsDone: boolean;
  bedsGoal: number;
  unlockedBeds: number;
  bedsDone: boolean;
  harvestsGoal: number;
  harvestsDone: boolean;
  ready: boolean;
  pendingHeirloomSeeds: number;
}

export function getPrestigeProgress(state: GameState): PrestigeProgress {
  const coinsGoal = 900 * Math.pow(2.1, state.year - 1);
  const roundedCoinsGoal = Math.round(coinsGoal / 50) * 50;
  const bedsGoal = Math.min(14, 4 + (state.year - 1) * 2);
  const harvestsGoal = 16 + (state.year - 1) * 14;

  const unlockedBeds = state.beds.filter((b) => b.state !== 'locked').length;
  const coinsDone = state.stats.totalCoinsEarned >= roundedCoinsGoal;
  const bedsDone = unlockedBeds >= bedsGoal;
  const harvestsDone = state.stats.totalHarvests >= harvestsGoal;

  // Award generous Golden Heirloom Seeds scaled by wealth & discoveries
  const bonusFromWealth = Math.floor(state.stats.totalCoinsEarned / roundedCoinsGoal);
  const bonusFromHybrids = Math.floor(state.stats.hybridsDiscovered / 2);
  const pendingHeirloomSeeds = Math.max(2, 1 + bonusFromWealth + bonusFromHybrids);

  return {
    coinsGoal: roundedCoinsGoal,
    coinsDone,
    bedsGoal,
    unlockedBeds,
    bedsDone,
    harvestsGoal,
    harvestsDone,
    ready: coinsDone && bedsDone && harvestsDone,
    pendingHeirloomSeeds,
  };
}

export const COSMETIC_COSTS = {
  blossomLanterns: 2,
  goldenWeathervane: 3,
  auroraFireflies: 4,
};

export function getGrowthSpeedMultiplier(state: GameState, inGreenhouse: boolean): number {
  const heirloom = 1 + state.heirloomSeeds * 0.1;
  const greenhouse = inGreenhouse && state.greenhouseUnlocked ? 1.85 : 1.0;
  const beehive = 1 + state.beehives * 0.12;
  return heirloom * greenhouse * beehive;
}
