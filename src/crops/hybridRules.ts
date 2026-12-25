import type { GardenBedData } from '../systems/types';

export interface HybridRecipe {
  resultId: string;
  parentA: string;
  parentB: string;
  baseChance: number; // chance per harvest event when adjacent to partner
  hint: string;
}

export const HYBRID_RECIPES: HybridRecipe[] = [
  {
    resultId: 'moonberry',
    parentA: 'strawberry',
    parentB: 'blueberry',
    baseChance: 0.42,
    hint: 'Plant Meadow Berry beside Cobalt Berry under the moonlight.',
  },
  {
    resultId: 'sunblossom',
    parentA: 'sunflower',
    parentB: 'lavender',
    baseChance: 0.42,
    hint: 'Let Sunbeam Bloom and Calm Lavender share a warm breeze.',
  },
  {
    resultId: 'aurora_tulip',
    parentA: 'tulip',
    parentB: 'lavender',
    baseChance: 0.46,
    hint: 'Pair Spring Tulip beside Calm Lavender for a rare Aurora Tulip (Mei loves it!).',
  },
  {
    resultId: 'crimson_lotus',
    parentA: 'rose',
    parentB: 'sunflower',
    baseChance: 0.42,
    hint: 'Grow Briar Rose next to Sunbeam Bloom to discover Crimson Lotus.',
  },
  {
    resultId: 'ambersquash',
    parentA: 'pumpkin',
    parentB: 'corn',
    baseChance: 0.4,
    hint: 'Grow Cottage Pumpkin next to Sweet Corn for honeyed gold.',
  },
  {
    resultId: 'starlight',
    parentA: 'moonberry',
    parentB: 'turnip',
    baseChance: 0.35,
    hint: 'Pair a luminous Moonberry beside a humble Cream Turnip.',
  },
];

export function getAdjacentBeds(bed: GardenBedData, allBeds: GardenBedData[]): GardenBedData[] {
  return allBeds.filter((other) => {
    if (other.id === bed.id) return false;
    const dr = Math.abs(other.row - bed.row);
    const dc = Math.abs(other.col - bed.col);
    return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
  });
}

export interface PollinationResult {
  hybridCropId: string;
  partnerBedId: number;
}

/**
 * Checks adjacent beds when a crop is harvested or checked during growth.
 * Mei's friendship and Beehives dramatically raise cross-pollination chance.
 */
export function rollHybridPollination(
  bed: GardenBedData,
  allBeds: GardenBedData[],
  meiHearts: number,
  beehives: number
): PollinationResult | null {
  if (!bed.cropId) return null;
  const neighbors = getAdjacentBeds(bed, allBeds).filter(
    (n) => (n.state === 'growing' && n.growthProgress > 0.35) || n.state === 'ready'
  );
  if (neighbors.length === 0) return null;

  const bonusChance = Math.min(0.45, meiHearts * 0.03 + beehives * 0.12);

  for (const neighbor of neighbors) {
    if (!neighbor.cropId) continue;
    for (const recipe of HYBRID_RECIPES) {
      const matchesForward = bed.cropId === recipe.parentA && neighbor.cropId === recipe.parentB;
      const matchesReverse = bed.cropId === recipe.parentB && neighbor.cropId === recipe.parentA;
      if (matchesForward || matchesReverse) {
        const finalChance = Math.min(0.9, recipe.baseChance + bonusChance);
        if (Math.random() < finalChance) {
          return {
            hybridCropId: recipe.resultId,
            partnerBedId: neighbor.id,
          };
        }
      }
    }
  }
  return null;
}

export function hasPotentialHybridNeighbor(bed: GardenBedData, allBeds: GardenBedData[]): boolean {
  if (!bed.cropId) return false;
  const neighbors = getAdjacentBeds(bed, allBeds);
  return neighbors.some((n) => {
    if (!n.cropId || (n.state !== 'growing' && n.state !== 'ready')) return false;
    return HYBRID_RECIPES.some(
      (r) =>
        (bed.cropId === r.parentA && n.cropId === r.parentB) ||
        (bed.cropId === r.parentB && n.cropId === r.parentA)
    );
  });
}
