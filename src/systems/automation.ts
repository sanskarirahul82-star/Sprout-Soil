import { getCrop, getSeasonBonus } from '../crops/cropData';
import { getPrestigeProgress, getGrowthSpeedMultiplier } from './prestige';
import type { GameState } from './types';

export interface AutomationEvents {
  rainStarted: boolean;
  newDay: boolean;
  newSeason: boolean;
  cropsBecameReady: number[];
  kikiWatered: number[];
  kikiGiftedCompost: boolean;
  kikiGiftedSeed: string | null;
}

/**
 * Steps crop growth, soil evaporation, rain auto-watering, copper sprinklers,
 * Kiki's foraging helper perk, and dynamic time/weather progression.
 */
export function tickSimulation(state: GameState, dt: number): AutomationEvents {
  const ev: AutomationEvents = {
    rainStarted: false,
    newDay: false,
    newSeason: false,
    cropsBecameReady: [],
    kikiWatered: [],
    kikiGiftedCompost: false,
    kikiGiftedSeed: null,
  };

  // Time speed multiplier (cozy ~130s per day, relaxed ~200s, brisk ~70s)
  const dayDuration =
    state.settings.timeSpeed === 'brisk'
      ? 68
      : state.settings.timeSpeed === 'relaxed'
        ? 200
        : 125;

  if (state.started) {
    state.timeOfDay += dt / dayDuration;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      ev.newDay = true;
      state.dayInSeason += 1;
      state.totalDays += 1;
      state.stats.daysPlayed += 1;

      if (state.dayInSeason > 7) {
        state.dayInSeason = 1;
        const order: GameState['season'][] = ['spring', 'summer', 'autumn', 'winter'];
        const nextIdx = (order.indexOf(state.season) + 1) % 4;
        state.season = order[nextIdx];
        ev.newSeason = true;
      }

      // Reset daily villager interactions
      (['mei', 'barnaby', 'sora', 'kiki'] as const).forEach((vid) => {
        state.villagers[vid].talkedToday = false;
        state.villagers[vid].giftedToday = false;
      });
    }

    // Weather cycling
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      if (state.weather === 'rain') {
        state.weather = 'clear';
        state.weatherTimer = 65 + Math.random() * 65;
      } else {
        const rainChance = state.season === 'spring' ? 0.42 : state.season === 'autumn' ? 0.34 : 0.24;
        if (Math.random() < rainChance) {
          state.weather = 'rain';
          state.weatherTimer = 28 + Math.random() * 24;
          ev.rainStarted = true;
        } else {
          state.weatherTimer = 42 + Math.random() * 40;
        }
      }
    }
  }

  // Update each raised bed
  const isRaining = state.weather === 'rain';
  const sprinklerBeds = state.beds.filter((b) => b.hasSprinkler && b.state !== 'locked');

  for (const bed of state.beds) {
    if (bed.crossSparkTimer > 0) {
      bed.crossSparkTimer = Math.max(0, bed.crossSparkTimer - dt);
    }
    if (bed.state === 'locked' || bed.state === 'overgrown' || bed.state === 'untilled') {
      continue;
    }

    // Rain naturally waters outdoor plots
    if (isRaining && !bed.inGreenhouse) {
      bed.moisture = Math.min(1, bed.moisture + dt * 0.25);
    }

    // Copper Sprinklers keep their own bed and orthogonal neighbors lushly watered!
    const nearSprinkler = sprinklerBeds.some(
      (sp) => Math.abs(sp.row - bed.row) + Math.abs(sp.col - bed.col) <= 1
    );
    if (nearSprinkler) {
      bed.moisture = Math.min(1, bed.moisture + dt * 0.32);
    } else if (!isRaining) {
      // Gentle moisture evaporation
      const dryRate = bed.inGreenhouse ? 0.008 : 0.015;
      bed.moisture = Math.max(0, bed.moisture - dryRate * dt);
    }

    // Crop growth
    if (bed.state === 'growing' && bed.cropId) {
      const crop = getCrop(bed.cropId);
      if (crop) {
        const moistureFactor = bed.moisture > 0.08 ? 0.7 + bed.moisture * 0.65 : 0.14;
        const fertilityFactor = 1 + bed.fertility * 0.55;
        const seasonBonus = getSeasonBonus(crop, state.season, bed.inGreenhouse && state.greenhouseUnlocked);
        const globalMult = getGrowthSpeedMultiplier(state, bed.inGreenhouse);

        const rate = (1 / crop.growSeconds) * moistureFactor * fertilityFactor * seasonBonus * globalMult;
        bed.growthProgress = Math.min(1, bed.growthProgress + rate * dt);

        if (bed.growthProgress >= 1) {
          bed.state = 'ready';
          ev.cropsBecameReady.push(bed.id);
        }
      }
    }
  }

  // Kiki's helpful foraging perk: auto-water dry beds and occasionally gift items
  const kikiHearts = state.villagers.kiki.hearts;
  if (state.started && kikiHearts >= 2 && Math.random() < dt * (0.04 + kikiHearts * 0.014)) {
    const dryBed = state.beds.find(
      (b) => (b.state === 'growing' || b.state === 'tilled') && b.moisture < 0.35
    );
    if (dryBed) {
      dryBed.moisture = 1.0;
      ev.kikiWatered.push(dryBed.id);
    }
  }
  if (state.started && kikiHearts >= 4 && Math.random() < dt * 0.008) {
    if (Math.random() < 0.65) {
      state.compost += 1;
      ev.kikiGiftedCompost = true;
    } else {
      const gifts = ['strawberry', 'blueberry', 'lavender', 'sunflower'];
      const pick = gifts[Math.floor(Math.random() * gifts.length)];
      state.seeds[pick] = (state.seeds[pick] ?? 0) + 1;
      ev.kikiGiftedSeed = pick;
    }
  }

  // Keep prestige ready checked lazily by UI
  void getPrestigeProgress;

  return ev;
}
