import { getCrop, getSeasonBonus } from '../crops/cropData';
import { FRUIT_TREES, isHybridFlower } from './phase2Data';
import { getPrestigeProgress, getGrowthSpeedMultiplier } from './prestige';
import { createEmptyDailyLedger } from './state';
import type { ArtisanMachineId, DailyLedger, GameState, WeatherType } from './types';

export interface AutomationEvents {
  rainStarted: boolean;
  weatherChanged: WeatherType | null;
  newDay: boolean;
  completedLedger: DailyLedger | null;
  newSeason: boolean;
  cropsBecameReady: number[];
  kikiWatered: number[];
  kikiGiftedCompost: boolean;
  kikiGiftedSeed: string | null;
  honeyReady: number[];
  machinesReady: ArtisanMachineId[];
  fruitReady: number[];
  crowEvent: { bedId: number; scared: boolean } | null;
  petFoundItem: { label: string; coins?: number; compost?: number; seedId?: string; pantryId?: string } | null;
}

/**
 * Steps crop growth, soil evaporation, rain/drizzle auto-watering, puddle drying,
 * copper sprinklers, Kiki's foraging helper perk, beehives, artisan machines,
 * fruit trees, crow deterrence, pet digging, and dynamic time/weather progression.
 */
export function tickSimulation(state: GameState, dt: number): AutomationEvents {
  const ev: AutomationEvents = {
    rainStarted: false,
    weatherChanged: null,
    newDay: false,
    completedLedger: null,
    newSeason: false,
    cropsBecameReady: [],
    kikiWatered: [],
    kikiGiftedCompost: false,
    kikiGiftedSeed: null,
    honeyReady: [],
    machinesReady: [],
    fruitReady: [],
    crowEvent: null,
    petFoundItem: null,
  };

  // Time speed multiplier (cozy ~125s per day, relaxed ~200s, brisk ~68s)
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
      ev.completedLedger = {
        ...state.dailyLedger,
        friendshipGained: { ...state.dailyLedger.friendshipGained },
      };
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

      // Reset daily villager interactions, foraging spots & start a fresh ledger for the new day
      (['mei', 'barnaby', 'sora', 'kiki'] as const).forEach((vid) => {
        state.villagers[vid].talkedToday = false;
        state.villagers[vid].giftedToday = false;
      });
      state.foragedToday = [];
      state.dailyLedger = createEmptyDailyLedger(state.year, state.season, state.dayInSeason);

      // Gentle morning mist chance at dawn
      if (state.weather !== 'rain' && Math.random() < (state.season === 'autumn' ? 0.45 : 0.3)) {
        state.weather = 'mist';
        state.weatherTimer = 28 + Math.random() * 18;
        ev.weatherChanged = 'mist';
      }
    }

    // Dynamic 5-state weather cycling
    state.weatherTimer -= dt;
    if (state.weatherTimer <= 0) {
      const prevWeather = state.weather;
      const isMorning = state.timeOfDay < 0.28;
      if (state.weather === 'rain' || state.weather === 'drizzle') {
        state.weather = Math.random() < 0.4 ? 'breezy' : 'clear';
        state.weatherTimer = 50 + Math.random() * 50;
      } else if (state.weather === 'mist') {
        state.weather = Math.random() < 0.32 ? 'drizzle' : 'clear';
        state.weatherTimer = 48 + Math.random() * 38;
      } else {
        const roll = Math.random();
        const rainOdds = state.season === 'spring' ? 0.24 : state.season === 'autumn' ? 0.2 : 0.14;
        const drizzleOdds = state.season === 'spring' ? 0.2 : 0.15;
        const breezyOdds = 0.24;
        const mistOdds = isMorning ? 0.2 : 0.05;

        if (roll < rainOdds) {
          state.weather = 'rain';
          state.weatherTimer = 28 + Math.random() * 24;
          ev.rainStarted = true;
        } else if (roll < rainOdds + drizzleOdds) {
          state.weather = 'drizzle';
          state.weatherTimer = 24 + Math.random() * 20;
          ev.rainStarted = true;
        } else if (roll < rainOdds + drizzleOdds + breezyOdds) {
          state.weather = 'breezy';
          state.weatherTimer = 34 + Math.random() * 26;
        } else if (roll < rainOdds + drizzleOdds + breezyOdds + mistOdds) {
          state.weather = 'mist';
          state.weatherTimer = 26 + Math.random() * 18;
        } else {
          state.weather = 'clear';
          state.weatherTimer = 45 + Math.random() * 38;
        }
      }
      if (state.weather !== prevWeather) {
        ev.weatherChanged = state.weather;
      }
    }

    // Reflective road puddles accumulate in rain/drizzle and dry smoothly by noon when clear/breezy
    if (state.weather === 'rain') {
      state.puddleWetness = Math.min(1, state.puddleWetness + dt * 0.14);
    } else if (state.weather === 'drizzle') {
      state.puddleWetness = Math.min(0.85, state.puddleWetness + dt * 0.065);
    } else if (state.weather === 'mist') {
      state.puddleWetness = Math.max(0.18, Math.min(0.55, state.puddleWetness));
    } else {
      // Dry faster as sun climbs toward noon (0.35+)
      const noonDryBoost = state.timeOfDay >= 0.3 ? 1.8 : 0.75;
      const breezyBoost = state.weather === 'breezy' ? 1.35 : 1.0;
      state.puddleWetness = Math.max(0, state.puddleWetness - dt * 0.022 * noonDryBoost * breezyBoost);
    }
  }

  // Update each raised bed
  const isRaining = state.weather === 'rain';
  const isDrizzling = state.weather === 'drizzle';
  const sprinklerBeds = state.beds.filter((b) => b.hasSprinkler && b.state !== 'locked');

  for (const bed of state.beds) {
    if (bed.crossSparkTimer > 0) {
      bed.crossSparkTimer = Math.max(0, bed.crossSparkTimer - dt);
    }
    if (bed.state === 'locked' || bed.state === 'overgrown' || bed.state === 'untilled') {
      continue;
    }

    // Rain & drizzle naturally water outdoor plots
    if (isRaining && !bed.inGreenhouse) {
      bed.moisture = Math.min(1, bed.moisture + dt * 0.25);
    } else if (isDrizzling && !bed.inGreenhouse) {
      bed.moisture = Math.min(1, bed.moisture + dt * 0.11);
    }

    // Copper Sprinklers keep their own bed and orthogonal neighbors lushly watered!
    const nearSprinkler = sprinklerBeds.some(
      (sp) => Math.abs(sp.row - bed.row) + Math.abs(sp.col - bed.col) <= 1
    );
    if (nearSprinkler) {
      bed.moisture = Math.min(1, bed.moisture + dt * 0.32);
    } else if (!isRaining && !isDrizzling) {
      // Gentle moisture evaporation (slower in mist, slightly faster in breeze)
      const weatherDryMult =
        state.weather === 'mist' ? 0.45 : state.weather === 'breezy' ? 1.2 : 1.0;
      const dryRate = (bed.inGreenhouse ? 0.008 : 0.015) * weatherDryMult;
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
        const kitchenMult = state.kitchenBuffTimer > 0 ? 1.25 : 1.0;

        const rate =
          (1 / crop.growSeconds) * moistureFactor * fertilityFactor * seasonBonus * globalMult * kitchenMult;
        bed.growthProgress = Math.min(1, bed.growthProgress + rate * dt);

        if (bed.growthProgress >= 1) {
          bed.state = 'ready';
          ev.cropsBecameReady.push(bed.id);
        }
      }
    }
  }

  // Kitchen cozy meal/tea buff countdown
  if (state.started && state.kitchenBuffTimer > 0) {
    state.kitchenBuffTimer = Math.max(0, state.kitchenBuffTimer - dt);
  }

  // Beehive Honey Production (#21) — influenced by nearby flowers!
  if (state.started && state.beehives > 0) {
    const activeFlowers = state.beds.filter((b) => {
      if ((b.state !== 'growing' && b.state !== 'ready') || !b.cropId) return false;
      const c = getCrop(b.cropId);
      return c?.category === 'flower' || isHybridFlower(b.cropId);
    });
    const pickHoneyType = (): string => {
      if (activeFlowers.some((b) => b.cropId && isHybridFlower(b.cropId))) return 'blossom_honey';
      if (activeFlowers.some((b) => b.cropId === 'lavender')) return 'lavender_honey';
      if (activeFlowers.some((b) => b.cropId === 'sunflower')) return 'sunbeam_honey';
      return 'wildflower_honey';
    };
    const flowerSpeedBoost = 1 + Math.min(0.6, activeFlowers.length * 0.12);
    for (let i = 0; i < Math.min(2, state.beehives); i++) {
      if (state.beehiveReady[i]) continue;
      state.beehiveTimers[i] = Math.min(
        1,
        (state.beehiveTimers[i] ?? 0) + (dt / 42) * flowerSpeedBoost
      );
      if (state.beehiveTimers[i] >= 1) {
        state.beehiveTimers[i] = 0;
        state.beehiveReady[i] = pickHoneyType();
        ev.honeyReady.push(i);
      }
    }
  }

  // Artisan Machines & Seed Maker (#22, #28)
  if (state.started) {
    (['jam_maker', 'tea_dryer', 'flour_mill', 'seed_maker'] as const).forEach((mid) => {
      const m = state.machines[mid];
      if (!m || !m.unlocked || !m.busy || m.ready) return;
      m.progress = Math.min(1, m.progress + dt / Math.max(1, m.duration));
      if (m.progress >= 1) {
        m.busy = false;
        m.ready = true;
        ev.machinesReady.push(mid);
      }
    });
  }

  // Fruit Trees (#19) — cyclical growth & fruiting
  if (state.started) {
    for (const slot of state.orchard) {
      if (!slot.species) continue;
      const meta = FRUIT_TREES[slot.species];
      if (!slot.mature) {
        slot.growthProgress = Math.min(1, slot.growthProgress + dt / meta.growSeconds);
        if (slot.growthProgress >= 1) {
          slot.mature = true;
          slot.fruitTimer = 0.65; // first fruit arrives soon after maturing!
        }
      } else if (!slot.fruitReady) {
        slot.fruitTimer = Math.min(1, slot.fruitTimer + dt / meta.fruitCycleSeconds);
        if (slot.fruitTimer >= 1) {
          slot.fruitTimer = 0;
          slot.fruitReady = true;
          ev.fruitReady.push(slot.id);
        }
      }
    }
  }

  // Scarecrow & Crow visits (#27) — cozy occasional crow swoosh during daylight
  if (
    state.started &&
    state.weather !== 'rain' &&
    state.timeOfDay > 0.12 &&
    state.timeOfDay < 0.72 &&
    Math.random() < dt * 0.012
  ) {
    const vulnerable = state.beds.filter(
      (b) => b.state === 'growing' && !b.inGreenhouse && b.growthProgress > 0.25 && b.growthProgress < 0.95
    );
    if (vulnerable.length > 0) {
      const victim = vulnerable[Math.floor(Math.random() * vulnerable.length)];
      if (state.scarecrowBuilt) {
        state.stats.crowsScared = (state.stats.crowsScared ?? 0) + 1;
        ev.crowEvent = { bedId: victim.id, scared: true };
      } else {
        victim.growthProgress = Math.max(0.05, victim.growthProgress - 0.1);
        ev.crowEvent = { bedId: victim.id, scared: false };
      }
    }
  }

  // Pet Companion digging finds (#33)
  if (state.started && state.pet !== 'none') {
    state.petDigCooldown -= dt;
    if (state.petDigCooldown <= 0) {
      state.petDigCooldown = 48 + Math.random() * 22;
      const roll = Math.random();
      state.stats.petFinds = (state.stats.petFinds ?? 0) + 1;
      if (roll < 0.35) {
        const coins = 12 + Math.floor(Math.random() * 18);
        state.coins += coins;
        state.stats.totalCoinsEarned += coins;
        state.stats.lifetimeCoinsEarned += coins;
        state.dailyLedger.coinsEarned += coins;
        ev.petFoundItem = { label: `${coins} coins`, coins };
      } else if (roll < 0.65) {
        state.compost += 1;
        ev.petFoundItem = { label: '1× Leaf Compost', compost: 1 };
      } else if (roll < 0.85) {
        state.pantry.mushroom = (state.pantry.mushroom ?? 0) + 1;
        ev.petFoundItem = { label: '1× Woodland Chanterelle', pantryId: 'mushroom' };
      } else {
        const seedPool = ['tulip', 'rose', 'strawberry', 'lavender'];
        const pick = seedPool[Math.floor(Math.random() * seedPool.length)];
        state.seeds[pick] = (state.seeds[pick] ?? 0) + 1;
        ev.petFoundItem = { label: `1× ${getCrop(pick)?.name ?? pick} Seed`, seedId: pick };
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
