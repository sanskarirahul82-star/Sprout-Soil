import './styles.css';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CROP_LIST, getCrop } from './crops/cropData';
import { rollHybridPollination } from './crops/hybridRules';
import { VILLAGERS } from './story/characters';
import { generateDailyLetter } from './story/endlessStory';
import { StoryEngine, type StoryEffects } from './story/storyEngine';
import { tickSimulation } from './systems/automation';
import { AudioManager } from './systems/audio';
import {
  generateDailyContracts,
  getCropSellPrice,
  getSeedBuyPrice,
  rollDailyMarket,
} from './systems/economy';
import { hapticAction, hapticHarvest, hapticSparkle, hapticTap, setHapticsEnabled } from './systems/haptics';
import { otaUpdater } from './systems/otaUpdater';
import { COSMETIC_COSTS, getPrestigeProgress } from './systems/prestige';
import { clearSave, downloadSaveFile, loadGame, parseImportedSave, saveGame } from './systems/saveManager';
import {
  addVillagerXp,
  createEmptyBeds,
  getBedUnlockCost,
  getBeehiveCost,
  getGreenhouseCost,
  getSprinklerCost,
  getWateringCanCost,
  hydrateState,
  seasonLabel,
} from './systems/state';
import type { GameState, VillagerId } from './systems/types';
import { UiManager } from './ui/uiManager';
import { SceneManager, type WorldTapTarget } from './world/SceneManager';
import { getTimePhase } from './world/skyWeather';

// 1. Initialize & configure native mobile status bar safely
if (Capacitor.isNativePlatform()) {
  void StatusBar.setOverlaysWebView({ overlay: true }).catch(() => undefined);
  void StatusBar.setStyle({ style: Style.Dark }).catch(() => undefined);
}

// 2. Load saved game state
let state: GameState = hydrateState(loadGame());

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;

const audio = new AudioManager();
audio.setSettings(state.settings.musicEnabled, state.settings.sfxEnabled);
setHapticsEnabled(state.settings.hapticsEnabled);

// 3. Visual Novel Story Engine
const story = new StoryEngine(
  (effects) => applyStoryEffects(effects),
  (speaker) => audio.playVoiceBlip(speaker)
);

function applyStoryEffects(effects: StoryEffects): void {
  if (effects.coins) {
    state.coins += effects.coins;
    state.stats.totalCoinsEarned += effects.coins;
    state.stats.lifetimeCoinsEarned += effects.coins;
    audio.playCoin();
    ui.showToast(`+${effects.coins} coins`);
  }
  if (effects.compost) {
    state.compost += effects.compost;
    ui.showToast(`+${effects.compost} organic compost`);
  }
  if (effects.seeds) {
    for (const [cropId, qty] of Object.entries(effects.seeds)) {
      if (qty > 0) {
        state.seeds[cropId] = (state.seeds[cropId] ?? 0) + qty;
        if (!state.discoveredCrops.includes(cropId)) {
          state.discoveredCrops.push(cropId);
        }
        const c = getCrop(cropId);
        ui.showToast(`Received ${qty}× ${c?.name ?? cropId} seed!`);
      }
    }
  }
  if (effects.hearts) {
    for (const [vid, amt] of Object.entries(effects.hearts)) {
      if (!amt) continue;
      const leveled = addVillagerXp(state, vid as VillagerId, amt);
      if (leveled) {
        audio.playHeartUp();
        void hapticSparkle();
        ui.showToast(`${VILLAGERS[vid as VillagerId].name} reached ♥${state.villagers[vid as VillagerId].hearts}!`);
      }
    }
  }
  if (effects.flag) {
    state.storyFlags[effects.flag] = true;
  }
  if (effects.weather) {
    state.weather = effects.weather;
    state.weatherTimer = 38;
  }
  saveGame(state);
}

// 4. Scene Manager & UI Manager
const sceneManager = new SceneManager(canvas, state, (target) => handleWorldTap(target));

function renderUi(): void {
  ui.renderAll(state, story.getView(), otaUpdater.snapshot);
}

function ensureValidSelectedSeed(): void {
  if ((state.seeds[state.selectedSeed] ?? 0) > 0) return;
  const firstAvailable = CROP_LIST.find((c) => (state.seeds[c.id] ?? 0) > 0);
  if (firstAvailable) {
    state.selectedSeed = firstAvailable.id;
  }
}

const ui = new UiManager(uiRoot, {
  startGame: () => {
    audio.unlock();
    state.started = true;
    sceneManager.cameraController.setTitleMode(false);
    if (!state.storyFlags.intro_done) {
      story.startIntro(() => {
        saveGame(state);
        renderUi();
      });
    }
    saveGame(state);
    renderUi();
  },
  selectTool: (tool) => {
    state.selectedTool = tool;
    void hapticTap();
    renderUi();
  },
  selectSeed: (cropId) => {
    state.selectedSeed = cropId;
    state.selectedTool = 'smart';
    void hapticTap();
    renderUi();
  },
  buySeed: (cropId, qty) => {
    const unit = getSeedBuyPrice(cropId, state);
    const total = unit * qty;
    if (state.coins < total) return;
    state.coins -= total;
    state.seeds[cropId] = (state.seeds[cropId] ?? 0) + qty;
    state.selectedSeed = cropId;
    if (!state.discoveredCrops.includes(cropId)) state.discoveredCrops.push(cropId);
    audio.playCoin();
    void hapticTap();
    ui.showToast(`Bought ${qty}× ${getCrop(cropId)?.name ?? cropId}`);
    saveGame(state);
    renderUi();
  },
  sellCrop: (cropId, all) => {
    const have = state.harvested[cropId] ?? 0;
    if (have <= 0) return;
    const qty = all ? have : 1;
    const earned = getCropSellPrice(cropId, state) * qty;
    state.harvested[cropId] = have - qty;
    if (state.harvested[cropId] <= 0) delete state.harvested[cropId];
    state.coins += earned;
    state.stats.totalCoinsEarned += earned;
    state.stats.lifetimeCoinsEarned += earned;
    audio.playCoin();
    void hapticAction();
    ui.showToast(`Sold ${qty}× ${getCrop(cropId)?.name ?? cropId} for ${earned}c!`);
    saveGame(state);
    renderUi();
  },
  completeContract: (contractId) => {
    const ct = state.contracts.find((c) => c.id === contractId);
    if (!ct || ct.completed) return;
    const have = state.harvested[ct.cropId] ?? 0;
    if (have < ct.qty) return;
    state.harvested[ct.cropId] = have - ct.qty;
    if (state.harvested[ct.cropId] <= 0) delete state.harvested[ct.cropId];
    ct.completed = true;
    state.coins += ct.rewardCoins;
    state.reputation += ct.rewardRep;
    state.stats.totalCoinsEarned += ct.rewardCoins;
    state.stats.lifetimeCoinsEarned += ct.rewardCoins;
    state.stats.contractsCompleted += 1;
    const leveled = addVillagerXp(state, ct.villagerId, ct.rewardHearts);
    audio.playHarvest();
    void hapticHarvest();
    ui.showToast(
      `Contract complete! +${ct.rewardCoins}c & ${VILLAGERS[ct.villagerId].name} ♥${leveled ? ' UP!' : '+'}`
    );
    saveGame(state);
    renderUi();
  },
  unlockNextBed: () => {
    const nextLocked = state.beds.find((b) => b.state === 'locked');
    if (!nextLocked) return;
    const unlockedCount = state.beds.filter((b) => b.state !== 'locked').length;
    const cost = getBedUnlockCost(unlockedCount, state);
    if (state.coins < cost) return;
    state.coins -= cost;
    nextLocked.state = 'overgrown';
    sceneManager.particles.emitUnlockDust(sceneManager.getBedWorldPos(nextLocked.id));
    audio.playHarvest();
    void hapticAction();
    ui.showToast(`Built raised bed #${unlockedCount + 1}!`);
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  buySprinkler: () => {
    const targetBed = state.beds.find((b) => b.state !== 'locked' && !b.hasSprinkler);
    if (!targetBed) return;
    const existing = state.beds.filter((b) => b.hasSprinkler).length;
    const cost = getSprinklerCost(existing, state);
    if (state.coins < cost) return;
    state.coins -= cost;
    targetBed.hasSprinkler = true;
    targetBed.moisture = 1;
    sceneManager.particles.emitWaterSplash(sceneManager.getBedWorldPos(targetBed.id));
    audio.playWater();
    void hapticAction();
    ui.showToast('Copper Sprinkler installed!');
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  buyGreenhouse: () => {
    const cost = getGreenhouseCost(state);
    if (state.greenhouseUnlocked || state.coins < cost) return;
    state.coins -= cost;
    state.greenhouseUnlocked = true;
    // Also generously unlock back-row beds if locked so the greenhouse immediately shines
    for (let i = 0; i < 4; i++) {
      if (state.beds[i].state === 'locked') state.beds[i].state = 'overgrown';
    }
    sceneManager.particles.emitHybridMagic(sceneManager.getBedWorldPos(1));
    audio.playHybrid();
    void hapticSparkle();
    ui.showToast('Glass Greenhouse built! Back row unlocked & boosted!');
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  buyBeehive: () => {
    const cost = getBeehiveCost(state.beehives, state);
    if (state.beehives >= 2 || state.coins < cost) return;
    state.coins -= cost;
    state.beehives += 1;
    audio.playHarvest();
    void hapticAction();
    ui.showToast(`Beehive #${state.beehives} placed! Bees boost hybrids & speed.`);
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  upgradeWateringCan: () => {
    const cost = getWateringCanCost(state.wateringCanLevel, state);
    if (state.wateringCanLevel >= 4 || state.coins < cost) return;
    state.coins -= cost;
    state.wateringCanLevel += 1;
    audio.playWater();
    void hapticAction();
    ui.showToast(`Watering Can upgraded to Tier ${state.wateringCanLevel}!`);
    saveGame(state);
    renderUi();
  },
  buyCompost: (qty) => {
    const cost = 18 * qty;
    if (state.coins < cost) return;
    state.coins -= cost;
    state.compost += qty;
    audio.playCompost();
    void hapticTap();
    ui.showToast(`+${qty} organic leaf compost`);
    saveGame(state);
    renderUi();
  },
  talkToVillager: (id) => {
    ui.openSheet('none');
    sceneManager.cameraController.focusOn(sceneManager.getVillagerWorldPos(id), 10.2);
    story.startVillagerConversation(id, state, () => {
      saveGame(state);
      sceneManager.syncState(state);
      renderUi();
    });
    renderUi();
  },
  giftVillager: (id) => {
    const vs = state.villagers[id];
    if (vs.giftedToday) return;
    const p = VILLAGERS[id];
    // Pick favorite crop if stocked, otherwise any harvested crop
    const fav = p.favoriteCrops.find((cid) => (state.harvested[cid] ?? 0) > 0);
    const chosenId = fav ?? Object.keys(state.harvested).find((cid) => (state.harvested[cid] ?? 0) > 0);
    if (!chosenId) {
      ui.showToast('Harvest a crop first to share as a gift!');
      return;
    }
    state.harvested[chosenId] -= 1;
    if (state.harvested[chosenId] <= 0) delete state.harvested[chosenId];
    vs.giftedToday = true;
    const xp = fav ? 85 : 45;
    const leveled = addVillagerXp(state, id, xp);
    audio.playHeartUp();
    void hapticHarvest();
    ui.showToast(
      `Gifted ${getCrop(chosenId)?.name ?? chosenId} to ${p.name}!${fav ? ' They loved it!' : ''}${leveled ? ` ♥${vs.hearts}!` : ''}`
    );
    saveGame(state);
    renderUi();
  },
  claimLetter: (letterId) => {
    const l = state.letters.find((item) => item.id === letterId);
    if (!l || l.rewardClaimed || !l.reward) return;
    l.read = true;
    l.rewardClaimed = true;
    applyStoryEffects({
      coins: l.reward.coins,
      compost: l.reward.compost,
      seeds: l.reward.seeds,
      hearts: l.reward.hearts ? { [l.from]: l.reward.hearts } : undefined,
    });
    renderUi();
  },
  startNewSeason: () => {
    const prog = getPrestigeProgress(state);
    if (!prog.ready) return;
    state.year += 1;
    state.heirloomSeeds += prog.pendingHeirloomSeeds;
    state.season = 'spring';
    state.dayInSeason = 1;
    state.timeOfDay = 0.14;
    state.weather = 'clear';
    state.coins = 120 + state.year * 40;
    state.compost = Math.max(state.compost, 4);
    state.seeds = {
      ...state.seeds,
      turnip: (state.seeds.turnip ?? 0) + 6,
      strawberry: (state.seeds.strawberry ?? 0) + 2,
    };
    if (state.year === 2 && !state.discoveredCrops.includes('starlight')) {
      state.discoveredCrops.push('starlight');
      state.seeds.starlight = (state.seeds.starlight ?? 0) + 1;
    }
    if (state.year === 3 && !state.discoveredCrops.includes('trufflerose')) {
      state.discoveredCrops.push('trufflerose');
      state.seeds.trufflerose = (state.seeds.trufflerose ?? 0) + 1;
    }
    state.beds = createEmptyBeds();
    // Unlock center bed & one starter bed ready to play immediately
    state.beds[5].state = 'tilled';
    state.beds[6].state = 'overgrown';
    state.stats.totalCoinsEarned = 0;
    state.stats.totalHarvests = 0;
    state.market = rollDailyMarket(state);
    state.contracts = generateDailyContracts(state);
    state.letters.push(generateDailyLetter(state));

    ui.openSheet('none');
    sceneManager.syncState(state);
    sceneManager.particles.emitHybridMagic(sceneManager.getBedWorldPos(5));
    audio.playHybrid();
    void hapticSparkle();
    story.startFestival('prestige', () => {
      saveGame(state);
      renderUi();
    });
    saveGame(state);
    renderUi();
  },
  buyCosmetic: (key) => {
    const cost = COSMETIC_COSTS[key];
    if (state.cosmetics[key] || state.heirloomSeeds < cost) return;
    state.heirloomSeeds -= cost;
    state.cosmetics[key] = true;
    audio.playHybrid();
    void hapticSparkle();
    ui.showToast('Homestead cosmetic unlocked!');
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  toggleSetting: (key) => {
    state.settings[key] = !state.settings[key];
    audio.setSettings(state.settings.musicEnabled, state.settings.sfxEnabled);
    setHapticsEnabled(state.settings.hapticsEnabled);
    sceneManager.setQuality(state.settings.highQuality);
    audio.playClick();
    saveGame(state);
    renderUi();
  },
  cycleTimeSpeed: () => {
    const order: GameState['settings']['timeSpeed'][] = ['cozy', 'relaxed', 'brisk'];
    const idx = (order.indexOf(state.settings.timeSpeed) + 1) % order.length;
    state.settings.timeSpeed = order[idx];
    audio.playClick();
    saveGame(state);
    renderUi();
  },
  skipTimePhase: () => {
    const targets = [0.14, 0.5, 0.72, 0.89];
    const next = targets.find((t) => t > state.timeOfDay + 0.04) ?? targets[0];
    state.timeOfDay = next;
    saveGame(state);
    renderUi();
  },
  toggleRain: () => {
    state.weather = state.weather === 'rain' ? 'clear' : 'rain';
    state.weatherTimer = 50;
    ui.showToast(state.weather === 'rain' ? 'Gentle rain drifting over Cloverhollow...' : 'Skies cleared to warm sun!');
    renderUi();
  },
  exportSave: () => {
    downloadSaveFile(state);
    ui.showToast('Save backup exported!');
  },
  importSave: (text) => {
    const parsed = parseImportedSave(text);
    if (!parsed) {
      ui.showToast('Invalid save JSON file.');
      return;
    }
    state = hydrateState(parsed);
    state.started = true;
    saveGame(state);
    sceneManager.syncState(state);
    ui.showToast('Homestead save restored!');
    renderUi();
  },
  resetSave: () => {
    clearSave();
    state = hydrateState(null);
    state.started = true;
    saveGame(state);
    sceneManager.syncState(state);
    ui.openSheet('none');
    ui.showToast('Fresh homestead started!');
    renderUi();
  },
  checkUpdates: () => {
    void otaUpdater.checkForUpdates(false);
  },
  installUpdate: () => {
    if (otaUpdater.snapshot.status === 'ready') {
      void otaUpdater.applyDownloadedNow();
    } else {
      void otaUpdater.downloadAndApply(true);
    }
  },
  recenterCamera: () => {
    sceneManager.cameraController.resetView();
  },
  advanceDialogue: () => {
    story.advance();
    renderUi();
  },
  chooseDialogue: (idx) => {
    story.choose(idx);
    renderUi();
  },
  openSheet: (sheet, tab) => {
    ui.openSheet(sheet, tab);
    renderUi();
  },
  onSoundClick: () => {
    audio.unlock();
    audio.playClick();
  },
});

// Subscribe OTA updates to re-render banner/settings live
otaUpdater.subscribe((snap) => {
  if (snap.status === 'available' && state.started) {
    ui.showToast(`Update v${snap.remoteVersion} available!`);
  }
  renderUi();
});

// 5. Core 3D World Tap Interactions (Raised Beds, Villagers, Market Stall)
function handleWorldTap(target: WorldTapTarget): void {
  if (!state.started || story.isActive() || ui.isSheetOpen()) return;
  audio.unlock();

  if (target.type === 'market') {
    audio.playClick();
    ui.openSheet('market', 'seeds');
    renderUi();
    return;
  }

  if (target.type === 'villager') {
    audio.playClick();
    sceneManager.cameraController.focusOn(sceneManager.getVillagerWorldPos(target.villagerId), 10.2);
    story.startVillagerConversation(target.villagerId, state, () => {
      saveGame(state);
      sceneManager.syncState(state);
      renderUi();
    });
    renderUi();
    return;
  }

  const bed = state.beds[target.bedId];
  if (!bed) return;
  const worldPos = sceneManager.getBedWorldPos(bed.id);

  // Locked plot -> quick-unlock if affordable, otherwise open Build drawer
  if (bed.state === 'locked') {
    const unlockedCount = state.beds.filter((b) => b.state !== 'locked').length;
    const cost = getBedUnlockCost(unlockedCount, state);
    if (state.coins >= cost) {
      state.coins -= cost;
      bed.state = 'overgrown';
      sceneManager.particles.emitUnlockDust(worldPos);
      audio.playHarvest();
      void hapticAction();
      ui.showToast(`Built garden bed #${unlockedCount + 1} (-${cost}c)!`);
      saveGame(state);
      sceneManager.syncState(state);
      renderUi();
    } else {
      ui.showToast(`Need ${cost}c to build this raised bed.`);
      ui.openSheet('build');
      renderUi();
    }
    return;
  }

  // Dedicated compost tool
  if (state.selectedTool === 'compost') {
    if (state.compost <= 0) {
      ui.showToast('Out of compost — buy more in Build!');
      return;
    }
    if (bed.fertility >= 0.98) {
      ui.showToast('This soil is already brimming with nutrients!');
      return;
    }
    state.compost -= 1;
    bed.fertility = Math.min(1, bed.fertility + 0.65);
    sceneManager.particles.emitCompost(worldPos);
    audio.playCompost();
    void hapticAction();
    ui.showToast('Soil enriched with organic compost!');
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
    return;
  }

  // Dedicated water tool
  if (state.selectedTool === 'water') {
    waterBedWithTier(bed.id);
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
    return;
  }

  // Smart Contextual Tap (effortless mobile gardening loop!)
  if (bed.state === 'overgrown') {
    bed.state = 'untilled';
    state.stats.weedsCleared += 1;
    sceneManager.particles.emitWeedClear(worldPos);
    audio.playWeedClear();
    void hapticAction();
    if (state.stats.weedsCleared === 1) {
      ui.showToast('Weeds cleared! Tap again to till the soil.');
    }
  } else if (bed.state === 'untilled') {
    bed.state = 'tilled';
    sceneManager.particles.emitSoilTill(worldPos);
    audio.playTill();
    void hapticAction();
    if (state.stats.totalHarvests === 0) {
      ui.showToast('Soil tilled! Tap to tuck in your seeds.');
    }
  } else if (bed.state === 'tilled') {
    ensureValidSelectedSeed();
    const seedId = state.selectedSeed;
    if ((state.seeds[seedId] ?? 0) > 0) {
      state.seeds[seedId] -= 1;
      bed.cropId = seedId;
      bed.growthProgress = 0;
      bed.state = 'growing';
      bed.moisture = Math.max(bed.moisture, state.weather === 'rain' ? 1 : 0.2);
      sceneManager.particles.emitSoilTill(worldPos);
      audio.playPlant();
      void hapticTap();
      if (state.stats.totalHarvests === 0) {
        ui.showToast(`Planted ${getCrop(seedId)?.name ?? seedId}! Tap to water.`);
      }
      ensureValidSelectedSeed();
    } else {
      ui.showToast('Out of seeds — visit Sora’s Market stall!');
      ui.openSheet('market', 'seeds');
    }
  } else if (bed.state === 'growing') {
    waterBedWithTier(bed.id);
  } else if (bed.state === 'ready' && bed.cropId) {
    harvestBed(bed.id);
  }

  saveGame(state);
  sceneManager.syncState(state);
  renderUi();
}

function waterBedWithTier(bedId: number): void {
  const origin = state.beds[bedId];
  if (!origin) return;
  const targets = [origin];
  if (state.wateringCanLevel >= 2) {
    // Tier 2+: splash adjacent orthogonal neighbor beds automatically!
    const range = state.wateringCanLevel >= 4 ? 2 : 1;
    for (const b of state.beds) {
      if (b.id === bedId || b.state === 'locked' || b.state === 'overgrown') continue;
      const dist = Math.abs(b.row - origin.row) + Math.abs(b.col - origin.col);
      if (dist <= range && targets.length < state.wateringCanLevel + 1) {
        targets.push(b);
      }
    }
  }
  for (const t of targets) {
    t.moisture = 1.0;
    sceneManager.particles.emitWaterSplash(sceneManager.getBedWorldPos(t.id));
  }
  audio.playWater();
  void hapticTap();
}

function harvestBed(bedId: number): void {
  const bed = state.beds[bedId];
  if (!bed || !bed.cropId) return;
  const crop = getCrop(bed.cropId);
  if (!crop) return;
  const worldPos = sceneManager.getBedWorldPos(bed.id);

  // Bonus yield from rich compost fertility & beehives
  const bonus = (bed.fertility >= 0.5 ? 1 : 0) + (state.beehives > 0 && Math.random() < 0.25 * state.beehives ? 1 : 0);
  const qty = 1 + bonus;

  state.harvested[crop.id] = (state.harvested[crop.id] ?? 0) + qty;
  state.stats.totalHarvests += qty;
  state.stats.cropsHarvestedById[crop.id] = (state.stats.cropsHarvestedById[crop.id] ?? 0) + qty;

  // Roll adjacent-bed hybrid cross-pollination!
  const pollination = rollHybridPollination(bed, state.beds, state.villagers.mei.hearts, state.beehives);
  if (pollination) {
    const hId = pollination.hybridCropId;
    const isNew = !state.discoveredCrops.includes(hId);
    state.seeds[hId] = (state.seeds[hId] ?? 0) + 1;
    bed.crossSparkTimer = 2.6;
    state.beds[pollination.partnerBedId].crossSparkTimer = 2.6;
    sceneManager.particles.emitHybridMagic(worldPos);
    audio.playHybrid();
    void hapticSparkle();
    if (isNew) {
      state.discoveredCrops.push(hId);
      state.stats.hybridsDiscovered += 1;
      ui.showToast(`NEW HYBRID DISCOVERED: ${getCrop(hId)?.name ?? hId} Seed!`, 4000);
    } else {
      ui.showToast(`Cross-pollinated ${getCrop(hId)?.name ?? hId} seed!`, 3200);
    }
  } else {
    const hex = parseInt(crop.accentColor.replace('#', ''), 16) || 0xffd166;
    sceneManager.particles.emitHarvestBurst(worldPos, hex);
    audio.playHarvest();
    void hapticHarvest();
    ui.showToast(`Harvested ${qty}× ${crop.name}!`);
  }

  // Return bed to tilled state ready for next seed (keeps slight residual fertility)
  bed.cropId = null;
  bed.growthProgress = 0;
  bed.state = 'tilled';
  bed.fertility = Math.max(0, bed.fertility - 0.25);
}

// 6. Boot OTA Updater + Initial Render
void otaUpdater.initOnBoot();
renderUi();

// Save on backgrounding/tab close (critical for mobile Android lifecycle)
window.addEventListener('pagehide', () => saveGame(state));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveGame(state);
});

// 7. Main Simulation & 60 FPS Render Loop
let prevTime = performance.now();
let elapsed = 0;
let autoSaveTimer = 0;
let hudSyncTimer = 0;

function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - prevTime) / 1000);
  prevTime = now;
  elapsed += dt;

  const events = tickSimulation(state, dt);
  if (events.rainStarted) {
    ui.showToast('Gentle rain arrived — outdoor beds are being watered!');
  }
  if (events.newDay) {
    state.market = rollDailyMarket(state);
    state.contracts = generateDailyContracts(state);
    if (state.totalDays % 2 === 0 || state.letters.length < 3) {
      state.letters.push(generateDailyLetter(state));
      if (state.letters.length > 24) state.letters.shift();
    }
    ui.showToast(`Year ${state.year} · ${seasonLabel(state.season)} Day ${state.dayInSeason}`);
    renderUi();
  }
  if (events.newSeason && !story.isActive()) {
    story.startFestival(state.season, () => {
      saveGame(state);
      renderUi();
    });
    renderUi();
  }
  if (events.kikiWatered.length > 0) {
    const pos = sceneManager.getBedWorldPos(events.kikiWatered[0]);
    sceneManager.particles.emitWaterSplash(pos);
  }
  if (events.kikiGiftedCompost) {
    ui.showToast('Kiki tucked +1 foraged compost into your bag!');
  }
  if (events.kikiGiftedSeed) {
    ui.showToast(`Kiki gifted a mystery ${getCrop(events.kikiGiftedSeed)?.name ?? events.kikiGiftedSeed} seed!`);
  }

  // Update visual novel typewriter
  if (story.isActive()) {
    const changed = story.update(dt);
    const view = story.getView();
    if (changed && view) {
      if (!view.isTyping) renderUi();
      else ui.updateDialogueTextOnly(view);
    }
  }

  // Update procedural audio ambience
  audio.setAtmosphere(getTimePhase(state.timeOfDay), state.weather);
  audio.update(dt);

  // Sync 3D beds & world props smoothly
  sceneManager.syncState(state);
  sceneManager.renderFrame(elapsed, dt, state);

  // Periodic auto-save & badge refresh
  autoSaveTimer += dt;
  if (autoSaveTimer >= 6) {
    autoSaveTimer = 0;
    saveGame(state);
  }
  hudSyncTimer += dt;
  if (hudSyncTimer >= 1.5 && events.cropsBecameReady.length > 0) {
    hudSyncTimer = 0;
    renderUi();
  }
}

requestAnimationFrame(animate);
