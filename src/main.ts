import './styles.css';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CROP_LIST, getCrop } from './crops/cropData';
import { rollHybridPollination } from './crops/hybridRules';
import { VILLAGERS } from './story/characters';
import { generateDailyLetter } from './story/endlessStory';
import {
  buildGiftDialogueScript,
  calculateGiftXp,
  checkAndDeliverMilestoneLetters,
  checkAndUnlockJournalPages,
  consumeGiftItem,
  findBestGiftForVillager,
} from './story/phase3Data';
import {
  DEVELOPER_DRAMA_SCRIPT,
  STARGAZING_DATE_SCRIPT,
  buildMeiFarmVisitScript,
  checkAndUnlockPolaroids,
  determineEnding,
  getCoupleOutfit,
} from './story/phase3bData';
import { StoryEngine, type StoryEffects } from './story/storyEngine';
import { tickSimulation } from './systems/automation';
import { AudioManager } from './systems/audio';
import {
  generateDailyContracts,
  generatePortBulkContract,
  getCropSellPrice,
  getSeedBuyPrice,
  rollCropOfTheDay,
  rollDailyMarket,
} from './systems/economy';
import {
  ARTISAN_MACHINES,
  COOKING_RECIPES,
  FRUIT_TREES,
  ROOF_PALETTES,
  TOOL_TIER_NAMES,
  getBasketUpgradeCost,
  getDecorCost,
  getExpansionCost,
  getHoeUpgradeCost,
  getMachineInputs,
  getMachineUnlockCost,
  getPantryItem,
  getPantrySellPrice,
  getScarecrowCost,
} from './systems/phase2Data';
import { hapticAction, hapticHarvest, hapticSparkle, hapticTap, setHapticsEnabled } from './systems/haptics';
import { otaUpdater } from './systems/otaUpdater';
import { COSMETIC_COSTS, getPrestigeProgress } from './systems/prestige';
import { clearSave, downloadSaveFile, loadGame, parseImportedSave, saveGame } from './systems/saveManager';
import {
  addPersonalityTrait,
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
import type { CoupleOutfitId, GameState, VillagerId, ZoneId } from './systems/types';
import type { MiniGameResult } from './ui/miniGames';
import { openPhase3BModal } from './ui/phase3bModal';
import { openPieBakingScene } from './ui/pieBakingScene';
import { UiManager } from './ui/uiManager';
import { SceneManager, type WorldTapTarget } from './world/SceneManager';
import type { InteractTarget } from './world/interactionSystem';
import { getTimePhase } from './world/skyWeather';
import {
  DELIVERY_PORT_POS,
  FORAGE_NODES,
  HEART_TREE_INTERACT_POS,
  MAILBOX_POS,
  MARKET_PLAZA_CENTER,
  PLAYER_SPAWN,
  SIGNPOSTS,
  VILLAGE_BENCHES,
  getSurfaceAt,
  getWaterAmbienceVolume,
  getZoneAt,
  isInPuddle,
  resolveCollisions,
  resolveMovement,
} from './world/worldLayout';

const WALK_SPEED = 5.4;
const JOG_SPEED = 7.2;
const SPRINT_SPEED = 8.4;
const PLAYER_COLLIDER_RADIUS = 0.42;
const JUMP_IMPULSE = 7.9;
const JUMP_GRAVITY = 21.5;

function shortestAngleDiff(from: number, to: number): number {
  let diff = (to - from + Math.PI) % (Math.PI * 2);
  if (diff < 0) diff += Math.PI * 2;
  return diff - Math.PI;
}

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
  (speaker, char, emotion) => audio.playVoiceBlip(speaker, char, emotion)
);

function syncStoryUnlocks(silent = false): void {
  const newPages = checkAndUnlockJournalPages(state);
  const newLetters = checkAndDeliverMilestoneLetters(state);
  const newPolaroids = checkAndUnlockPolaroids(state);
  if (!silent) {
    for (const page of newPages) {
      ui.showToast(`Found Grandmother's Journal Page ${page.pageNumber}: ${page.title}!`);
    }
    for (const letter of newLetters) {
      ui.showToast(`New handwritten letter from ${VILLAGERS[letter.from].name} in your Mailbox!`);
    }
    for (const pol of newPolaroids) {
      ui.showToast(`📸 Memory Polaroid unlocked: ${pol.title}!`);
    }
  }
}

function applyStoryEffects(effects: StoryEffects): void {
  if (effects.coins) {
    state.coins += effects.coins;
    state.stats.totalCoinsEarned += effects.coins;
    state.stats.lifetimeCoinsEarned += effects.coins;
    state.dailyLedger.coinsEarned += effects.coins;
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
  if (effects.trait) {
    addPersonalityTrait(state, effects.trait, 1);
  }
  if (effects.flag) {
    if (effects.flag === 'request_walk_together') {
      state.walkingWithMei = true;
      sceneManager.setWalkTogether(true);
      ui.showToast('Mei is walking with you! 💕');
    } else {
      state.storyFlags[effects.flag] = true;
    }
  }
  if (effects.weather) {
    state.weather = effects.weather;
    state.weatherTimer = 38;
  }
  syncStoryUnlocks();
  saveGame(state);
}

// 4. Scene Manager, Exploration State & UI Manager
const sceneManager = new SceneManager(canvas, state, (target) => handleWorldTap(target));

// Restore Phase 3B Couple Outfit & Walk Together state
const initialOutfit = getCoupleOutfit(state.coupleOutfit);
sceneManager.applyCoupleOutfit(initialOutfit.rowan, initialOutfit.mei);
sceneManager.setWalkTogether(state.walkingWithMei);

function applyAndSaveCoupleOutfit(id: CoupleOutfitId): void {
  const def = getCoupleOutfit(id);
  state.coupleOutfit = def.id;
  sceneManager.applyCoupleOutfit(def.rowan, def.mei);
  ui.showToast(`Wearing couple outfit: ${def.name}`);
  saveGame(state);
}

function openRomanceScrapbook(): void {
  openPhase3BModal(state, {
    isWalkingTogether: () => sceneManager.isWalkingTogether(),
    onToggleWalkTogether: () => {
      const next = !sceneManager.isWalkingTogether();
      state.walkingWithMei = next;
      sceneManager.setWalkTogether(next);
      if (next && (state.weather === 'rain' || state.weather === 'drizzle')) {
        state.storyFlags.walked_in_rain = true;
        ui.showToast('Sharing an umbrella with Mei in the rain! ☂️');
      } else {
        ui.showToast(next ? 'Mei joined your walk! 💕' : 'Mei headed back to her spot.');
      }
      syncStoryUnlocks();
      sceneManager.syncState(state);
      saveGame(state);
    },
    onStartStargazingDate: () => {
      audio.playHeartUp();
      story.startScript(STARGAZING_DATE_SCRIPT, () => {
        syncStoryUnlocks();
        sceneManager.syncState(state);
        saveGame(state);
      });
    },
    onStartPieBaking: () => {
      openPieBakingScene((outcome) => {
        state.piesBaked += 1;
        state.coins += outcome.coins;
        state.stats.totalCoinsEarned += outcome.coins;
        state.stats.lifetimeCoinsEarned += outcome.coins;
        const leveled = addVillagerXp(state, 'mei', outcome.hearts);
        if (leveled) {
          ui.showToast(`Mei reached ♥${state.villagers.mei.hearts}!`);
        }
        audio.playHeartUp();
        void hapticSparkle();
        syncStoryUnlocks();
        sceneManager.syncState(state);
        saveGame(state);
      });
    },
    onStartDeveloperDrama: () => {
      story.startScript(DEVELOPER_DRAMA_SCRIPT, () => {
        syncStoryUnlocks();
        sceneManager.syncState(state);
        saveGame(state);
      });
    },
    onViewEnding: () => {
      const ending = determineEnding(state);
      state.endingId = ending.id;
      if (!state.unlockedEndings.includes(ending.id)) {
        state.unlockedEndings.push(ending.id);
      }
      audio.playHeartUp();
      ui.showToast(`Ending sealed: ${ending.title} ${ending.badge}`);
      saveGame(state);
    },
    onSelectOutfit: (id) => applyAndSaveCoupleOutfit(id),
  });
}

// Sleek floating quick-access button for Rowan & Mei Romance Scrapbook (Phase 3B)
const scrapbookBtn = document.createElement('button');
scrapbookBtn.id = 'romance-scrapbook-btn';
scrapbookBtn.title = 'Rowan & Mei · Romance Scrapbook';
scrapbookBtn.textContent = '💕';
scrapbookBtn.style.cssText = `
  position: fixed; right: 14px; bottom: 132px; z-index: 600;
  width: 44px; height: 44px; border-radius: 50%;
  border: 2px solid rgba(255, 232, 224, 0.9);
  background: linear-gradient(145deg, #f29ca8, #d96c82);
  color: #fff; font-size: 20px; line-height: 1;
  box-shadow: 0 6px 18px rgba(105, 42, 58, 0.32);
  cursor: pointer; display: flex; align-items: center; justify-content: center;
`;
scrapbookBtn.addEventListener('click', () => {
  void hapticTap();
  openRomanceScrapbook();
});
document.body.appendChild(scrapbookBtn);

// Exploration input & tracking state
let stickX = 0;
let stickY = 0;
const keysHeld = new Set<string>();
let currentSpeed = 0;
let footstepCount = 0;
let playerJumpY = 0;
let playerJumpVy = 0;
let isAirborne = false;
let coyoteTimer = 0;
let jumpBufferTimer = 0;
let autoRunEnabled = false;
let sittingBenchId: string | null = null;
let currentInteractTarget: InteractTarget | null = null;
let lastInteractId = '';
let lastInteractSig = '';
let isHarvesting = false;
let lastMeasuredFps = 60;
let lastRafHudSig = '';
const initialZone = getZoneAt(sceneManager.getPlayerPosition().x, sceneManager.getPlayerPosition().z);
let lastZoneId: ZoneId | null = initialZone?.id ?? null;
let currentZoneName: string | null = initialZone?.name ?? null;

function setAutoRun(active: boolean): void {
  if (autoRunEnabled === active) return;
  autoRunEnabled = active;
  ui.setAutoRunState(active);
  if (active) {
    ui.showToast('Auto-Run ON', 1400);
  }
}

function standUpFromBench(): void {
  if (!sittingBenchId) return;
  const bench = VILLAGE_BENCHES.find((b) => b.id === sittingBenchId);
  sittingBenchId = null;
  sceneManager.player.setSitting(false);
  if (bench) {
    const outX = bench.x + Math.sin(bench.yaw) * 1.15;
    const outZ = bench.z + Math.cos(bench.yaw) * 1.15;
    const safe = resolveCollisions(outX, outZ, PLAYER_COLLIDER_RADIUS, 0);
    sceneManager.setPlayerPose(safe.x, safe.z, bench.yaw, 0);
    state.player = { x: safe.x, z: safe.z, yaw: bench.yaw };
  }
}

function triggerJump(): void {
  if (!state.started || story.isActive() || ui.isSheetOpen()) return;
  if (sittingBenchId) {
    standUpFromBench();
  }
  audio.unlock();
  jumpBufferTimer = 0.12;
}

function clearMovementInput(): void {
  stickX = 0;
  stickY = 0;
  keysHeld.clear();
  currentSpeed = 0;
  setAutoRun(false);
}

function getInteractSignature(target: InteractTarget | null): string {
  if (!target) return '';
  return `${target.id}|${target.label}|${target.prompt}|${target.icon}|${target.highlight ?? ''}|${target.badge ? 1 : 0}`;
}

function refreshInteractTarget(): boolean {
  const canExplore = state.started && !story.isActive() && !ui.isSheetOpen();
  const next = canExplore
    ? sceneManager.updateInteractTarget(state, sittingBenchId !== null, sittingBenchId)
    : null;
  const sig = getInteractSignature(next);
  currentInteractTarget = next;
  if (sig !== lastInteractSig || (next?.id ?? '') !== lastInteractId) {
    lastInteractId = next?.id ?? '';
    lastInteractSig = sig;
    return true;
  }
  return false;
}

function renderUi(): void {
  refreshInteractTarget();
  ui.renderAll(state, otaUpdater.snapshot, currentInteractTarget, currentZoneName);
}

/** Always updates dialogue BEFORE renderAll so lastDialogueActive controls HUD visibility accurately. */
function renderDialogueAndUi(): void {
  ui.renderDialogue(story.getView(), state);
  renderUi();
}

function faceTowards(worldX: number, worldZ: number): void {
  const p = sceneManager.getPlayerPosition();
  const dx = worldX - p.x;
  const dz = worldZ - p.z;
  if (dx * dx + dz * dz < 1e-4) return;
  const yaw = Math.atan2(dx, dz);
  sceneManager.setPlayerPose(p.x, p.z, yaw);
  state.player = { x: p.x, z: p.z, yaw };
}

function ensureValidSelectedSeed(): void {
  if ((state.seeds[state.selectedSeed] ?? 0) > 0) return;
  const firstAvailable = CROP_LIST.find((c) => (state.seeds[c.id] ?? 0) > 0);
  if (firstAvailable) {
    state.selectedSeed = firstAvailable.id;
  }
}

function toggleCompostMode(): void {
  state.selectedTool = state.selectedTool === 'compost' ? 'smart' : 'compost';
  void hapticTap();
  ui.showToast(
    state.selectedTool === 'compost'
      ? `Compost mode ON (${state.compost} left)`
      : 'Smart farming mode'
  );
  saveGame(state);
  renderUi();
}

function cycleOwnedSeed(): void {
  const owned = CROP_LIST.filter((c) => (state.seeds[c.id] ?? 0) > 0);
  if (owned.length === 0) {
    ui.showToast("Out of seeds — visit Sora's Market!");
    return;
  }
  const idx = owned.findIndex((c) => c.id === state.selectedSeed);
  const next = owned[(idx + 1) % owned.length];
  state.selectedSeed = next.id;
  state.selectedTool = 'smart';
  void hapticTap();
  ui.showToast(`Selected ${next.name} (${state.seeds[next.id]})`);
  saveGame(state);
  renderUi();
}

function inspectHeartTree(): void {
  if (!state.started || story.isActive() || ui.isSheetOpen()) return;
  clearMovementInput();
  audio.unlock();
  const focusPos = sceneManager.getHeartTreeFocusPos();
  faceTowards(focusPos.x, focusPos.z);
  sceneManager.player.triggerInteractAnim();
  sceneManager.emitHeartTreeMagic();
  sceneManager.cameraController.focusOn(focusPos, 7.2);
  audio.playHybrid();
  void hapticSparkle();
  story.startHeartTree(state, () => {
    sceneManager.cameraController.clearFocus();
    saveGame(state);
    sceneManager.syncState(state);
    renderDialogueAndUi();
  });
  renderDialogueAndUi();
}

function startGameFlow(): void {
  audio.unlock();
  state.started = true;
  clearMovementInput();

  const savedPose = state.player ?? PLAYER_SPAWN;
  const safePose = resolveCollisions(savedPose.x, savedPose.z, PLAYER_COLLIDER_RADIUS);
  sceneManager.setPlayerPose(safePose.x, safePose.z, savedPose.yaw);
  state.player = { x: safePose.x, z: safePose.z, yaw: savedPose.yaw };

  const startZone = getZoneAt(safePose.x, safePose.z);
  lastZoneId = startZone?.id ?? null;
  currentZoneName = startZone?.name ?? null;

  sceneManager.cameraController.setTitleMode(false);
  sceneManager.cameraController.snapBehindTarget();

  if (!state.storyFlags.intro_done) {
    story.startIntro(() => {
      saveGame(state);
      renderDialogueAndUi();
    });
  } else if (startZone) {
    ui.showZoneBanner(startZone.name);
  }

  saveGame(state);
  renderDialogueAndUi();
}

const ui = new UiManager(uiRoot, {
  startGame: () => startGameFlow(),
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
  sellGoldCrop: (cropId, all) => {
    const have = state.goldHarvested[cropId] ?? 0;
    if (have <= 0) return;
    const qty = all ? have : 1;
    const earned = Math.round(getCropSellPrice(cropId, state) * 1.8) * qty;
    state.goldHarvested[cropId] = have - qty;
    if (state.goldHarvested[cropId] <= 0) delete state.goldHarvested[cropId];
    state.coins += earned;
    state.stats.totalCoinsEarned += earned;
    state.stats.lifetimeCoinsEarned += earned;
    state.dailyLedger.coinsEarned += earned;
    audio.playCoin();
    void hapticHarvest();
    ui.showToast(`Sold ${qty}× Gold ${getCrop(cropId)?.name ?? cropId} for ${earned}c!`);
    saveGame(state);
    renderUi();
  },
  sellPantryItem: (itemId, all) => {
    const have = state.pantry[itemId] ?? 0;
    if (have <= 0) return;
    const qty = all ? have : 1;
    const earned = getPantrySellPrice(itemId, state) * qty;
    state.pantry[itemId] = have - qty;
    if (state.pantry[itemId] <= 0) delete state.pantry[itemId];
    state.coins += earned;
    state.stats.totalCoinsEarned += earned;
    state.stats.lifetimeCoinsEarned += earned;
    state.dailyLedger.coinsEarned += earned;
    audio.playCoin();
    void hapticAction();
    ui.showToast(`Sold ${qty}× ${getPantryItem(itemId)?.name ?? itemId} for ${earned}c!`);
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
  completePortContract: () => {
    const pc = state.portContract;
    if (!pc || pc.completed) return;
    const have = state.harvested[pc.cropId] ?? 0;
    if (have < pc.qty) return;
    state.harvested[pc.cropId] = have - pc.qty;
    if (state.harvested[pc.cropId] <= 0) delete state.harvested[pc.cropId];
    pc.completed = true;
    state.coins += pc.rewardCoins;
    state.reputation += pc.rewardRep;
    if (pc.rewardHeirloom) {
      state.heirloomSeeds += pc.rewardHeirloom;
    }
    state.stats.totalCoinsEarned += pc.rewardCoins;
    state.stats.lifetimeCoinsEarned += pc.rewardCoins;
    state.dailyLedger.coinsEarned += pc.rewardCoins;
    state.stats.contractsCompleted += 1;
    audio.playHybrid();
    void hapticSparkle();
    ui.showToast(
      `Bulk shipment sailed! +${pc.rewardCoins}c${pc.rewardHeirloom ? ' + 1 Heirloom Seed!' : ''}`
    );
    saveGame(state);
    renderUi();
  },
  unlockNextBed: () => {
    const nextLocked = state.beds.find((b) => {
      if (b.state !== 'locked') return false;
      if (b.id >= 16 && b.id < 20) return state.expansionEast;
      if (b.id >= 20) return state.expansionWest;
      return true;
    });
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
    for (let i = 0; i < 4; i++) {
      if (state.beds[i].state === 'locked') state.beds[i].state = 'overgrown';
    }
    sceneManager.particles.emitHybridMagic(sceneManager.getBedWorldPos(1));
    audio.playHybrid();
    void hapticSparkle();
    ui.showToast('Glass Greenhouse repaired! Back row unlocked & winter-safe!');
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  buyScarecrow: () => {
    const cost = getScarecrowCost(state);
    if (state.scarecrowBuilt || state.coins < cost) return;
    state.coins -= cost;
    state.scarecrowBuilt = true;
    audio.playHarvest();
    void hapticAction();
    ui.showToast('Straw-Hat Scarecrow placed! Crows will keep their distance.');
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
    ui.showToast(`Beehive #${state.beehives} placed! Bees produce Honey & boost hybrids.`);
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
    ui.showToast(`Watering Can upgraded to ${TOOL_TIER_NAMES[state.wateringCanLevel]}!`);
    saveGame(state);
    renderUi();
  },
  upgradeHoe: () => {
    const cost = getHoeUpgradeCost(state.hoeLevel, state);
    if (state.hoeLevel >= 4 || state.coins < cost) return;
    state.coins -= cost;
    state.hoeLevel += 1;
    audio.playTill();
    void hapticAction();
    ui.showToast(`Garden Hoe upgraded to ${TOOL_TIER_NAMES[state.hoeLevel]}!`);
    saveGame(state);
    renderUi();
  },
  upgradeBasket: () => {
    const cost = getBasketUpgradeCost(state.basketLevel, state);
    if (state.basketLevel >= 4 || state.coins < cost) return;
    state.coins -= cost;
    state.basketLevel += 1;
    audio.playHarvest();
    void hapticAction();
    ui.showToast(`Harvest Basket upgraded to ${TOOL_TIER_NAMES[state.basketLevel]}!`);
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
  craftCompostFromWeeds: () => {
    if (state.weeds < 2) return;
    state.weeds -= 2;
    state.compost += 1;
    audio.playCompost();
    void hapticAction();
    ui.showToast('Crafted +1 rich Compost from 2 weeds!');
    saveGame(state);
    renderUi();
  },
  unlockMachine: (machineId) => {
    const m = state.machines[machineId];
    const cost = getMachineUnlockCost(machineId, state);
    if (!m || m.unlocked || state.coins < cost) return;
    state.coins -= cost;
    m.unlocked = true;
    audio.playHarvest();
    void hapticSparkle();
    ui.showToast(`Built ${ARTISAN_MACHINES[machineId].name} at your homestead!`);
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  startMachine: (machineId, inputId, source) => {
    const m = state.machines[machineId];
    if (!m || !m.unlocked || m.busy || m.ready) return;
    if (machineId === 'seed_maker') {
      if (source === 'gold') {
        if ((state.goldHarvested[inputId] ?? 0) < 1) return;
        state.goldHarvested[inputId] -= 1;
        if (state.goldHarvested[inputId] <= 0) delete state.goldHarvested[inputId];
        m.outputQty = 3;
        m.isGoldSeed = true;
      } else {
        if ((state.harvested[inputId] ?? 0) < 1) return;
        state.harvested[inputId] -= 1;
        if (state.harvested[inputId] <= 0) delete state.harvested[inputId];
        m.outputQty = 2;
        m.isGoldSeed = false;
      }
      m.outputId = inputId;
    } else {
      const opt = getMachineInputs(machineId).find((o) => o.inputId === inputId && o.source === source);
      if (!opt) return;
      if (source === 'harvested') {
        if ((state.harvested[inputId] ?? 0) < 1) return;
        state.harvested[inputId] -= 1;
        if (state.harvested[inputId] <= 0) delete state.harvested[inputId];
      } else {
        if ((state.pantry[inputId] ?? 0) < 1) return;
        state.pantry[inputId] -= 1;
        if (state.pantry[inputId] <= 0) delete state.pantry[inputId];
      }
      m.outputId = opt.outputId;
      m.outputQty = opt.outputQty;
    }
    m.inputId = inputId;
    m.progress = 0;
    m.duration = ARTISAN_MACHINES[machineId].processSeconds;
    m.busy = true;
    m.ready = false;
    audio.playClick();
    void hapticTap();
    ui.showToast(`Loaded ${ARTISAN_MACHINES[machineId].shortLabel}!`);
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  collectMachine: (machineId) => {
    const m = state.machines[machineId];
    if (!m || !m.ready || !m.outputId) return;
    if (machineId === 'seed_maker') {
      state.seeds[m.outputId] = (state.seeds[m.outputId] ?? 0) + m.outputQty;
      ui.showToast(`Collected ${m.outputQty}× ${getCrop(m.outputId)?.name ?? m.outputId} Seeds!`);
    } else {
      state.pantry[m.outputId] = (state.pantry[m.outputId] ?? 0) + m.outputQty;
      ui.showToast(`Collected ${m.outputQty}× ${getPantryItem(m.outputId)?.name ?? m.outputId}!`);
    }
    state.stats.artisanCrafted = (state.stats.artisanCrafted ?? 0) + m.outputQty;
    m.ready = false;
    m.busy = false;
    m.inputId = null;
    m.outputId = null;
    m.outputQty = 0;
    m.progress = 0;
    audio.playHybrid();
    void hapticHarvest();
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  plantFruitTree: (slotIdx, species) => {
    const slot = state.orchard[slotIdx];
    const meta = FRUIT_TREES[species];
    if (!slot || slot.species || !meta || state.coins < meta.saplingCost) return;
    state.coins -= meta.saplingCost;
    slot.species = species;
    slot.growthProgress = 0;
    slot.mature = false;
    slot.fruitReady = false;
    slot.fruitTimer = 0;
    audio.playPlant();
    void hapticAction();
    ui.showToast(`Planted ${meta.name}! It will bear fruit cyclically forever.`);
    ui.openSheet('none');
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  cookRecipe: (recipeId) => {
    const recipe = COOKING_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return;
    const canCook = recipe.ingredients.every((ing) => {
      const have = ing.source === 'harvested' ? (state.harvested[ing.id] ?? 0) : (state.pantry[ing.id] ?? 0);
      return have >= ing.qty;
    });
    if (!canCook) return;
    for (const ing of recipe.ingredients) {
      if (ing.source === 'harvested') {
        state.harvested[ing.id] -= ing.qty;
        if (state.harvested[ing.id] <= 0) delete state.harvested[ing.id];
      } else {
        state.pantry[ing.id] -= ing.qty;
        if (state.pantry[ing.id] <= 0) delete state.pantry[ing.id];
      }
    }
    state.pantry[recipe.id] = (state.pantry[recipe.id] ?? 0) + 1;
    state.stats.dishesCooked = (state.stats.dishesCooked ?? 0) + 1;
    if (recipe.buffSeconds) {
      state.kitchenBuffTimer = Math.max(state.kitchenBuffTimer, recipe.buffSeconds);
    }
    audio.playHybrid();
    void hapticHarvest();
    ui.showToast(
      `Cooked ${recipe.name}!${recipe.buffSeconds ? ` +25% growth buff (${recipe.buffSeconds}s)!` : ''}`
    );
    saveGame(state);
    renderUi();
  },
  setRoofColor: (colorId) => {
    const pal = ROOF_PALETTES.find((p) => p.id === colorId);
    if (!pal || state.roofColor === colorId || state.coins < pal.cost) return;
    state.coins -= pal.cost;
    state.roofColor = colorId;
    audio.playClick();
    void hapticAction();
    ui.showToast(`Repainted farmhouse roof ${pal.name}!`);
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  buyDecor: (key) => {
    const cost = getDecorCost(key, state);
    if (state.decor[key] || state.coins < cost) return;
    state.coins -= cost;
    state.decor[key] = true;
    audio.playHybrid();
    void hapticSparkle();
    ui.showToast('Homestead decor placed!');
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  adoptPet: (pet) => {
    if (pet === 'none' || state.pet === pet) return;
    const cost = state.pet === 'none' ? 120 : 0;
    if (state.coins < cost) {
      ui.showToast('Need 120c to adopt a companion!');
      return;
    }
    state.coins -= cost;
    state.pet = pet;
    state.petDigCooldown = 25;
    audio.playHeartUp();
    void hapticSparkle();
    sceneManager.phase2World.triggerPetHeart();
    ui.showToast(
      pet === 'dog'
        ? 'Adopted Pip the dog! He will follow you and dig up treasures!'
        : 'Adopted Mochi the cat! She will follow you and find cozy gifts!'
    );
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  buyExpansion: (side) => {
    const cost = getExpansionCost(side, state);
    if ((side === 'east' && state.expansionEast) || (side === 'west' && state.expansionWest)) return;
    if (state.coins < cost) return;
    state.coins -= cost;
    if (side === 'east') {
      state.expansionEast = true;
      for (let i = 16; i < 20; i++) state.beds[i].state = 'overgrown';
    } else {
      state.expansionWest = true;
      for (let i = 20; i < 24; i++) state.beds[i].state = 'overgrown';
    }
    audio.playHybrid();
    void hapticSparkle();
    ui.showToast(`${side === 'east' ? 'East' : 'West'} Expansion Deed unlocked! +4 raised beds!`);
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
  },
  talkToVillager: (id) => {
    ui.openSheet('none');
    clearMovementInput();
    const pos = sceneManager.getVillagerWorldPos(id);
    faceTowards(pos.x, pos.z);
    sceneManager.cameraController.focusOn(pos, 5.6);
    story.startVillagerConversation(id, state, () => {
      sceneManager.cameraController.clearFocus();
      saveGame(state);
      sceneManager.syncState(state);
      renderDialogueAndUi();
    });
    renderDialogueAndUi();
  },
  giftVillager: (id) => {
    const vs = state.villagers[id];
    if (vs.giftedToday) {
      ui.showToast(`You already gave ${VILLAGERS[id].name} a gift today!`);
      return;
    }
    const gift = findBestGiftForVillager(id, state);
    if (!gift) {
      ui.showToast('Grow a flower, hybrid, or brew tea to share as a gift!');
      return;
    }
    consumeGiftItem(state, gift);
    vs.giftedToday = true;
    const xp = calculateGiftXp(id, gift);
    const leveled = addVillagerXp(state, id, xp);
    audio.playHeartUp();
    void hapticHarvest();
    sceneManager.particles.emitHybridMagic(sceneManager.getVillagerWorldPos(id));
    syncStoryUnlocks();
    ui.openSheet('none');
    clearMovementInput();
    sceneManager.cameraController.focusOn(sceneManager.getVillagerWorldPos(id), 5.6);
    const script = buildGiftDialogueScript(id, gift, state);
    story.startScript(script, () => {
      sceneManager.cameraController.clearFocus();
      if (leveled) {
        ui.showToast(`${VILLAGERS[id].name} reached ♥${vs.hearts}!`);
      }
      saveGame(state);
      sceneManager.syncState(state);
      renderDialogueAndUi();
    });
    saveGame(state);
    renderDialogueAndUi();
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
    clearMovementInput();
    story.startFestival('prestige', () => {
      saveGame(state);
      renderDialogueAndUi();
    });
    saveGame(state);
    renderDialogueAndUi();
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
    if (key === 'showFps') {
      ui.setFps(lastMeasuredFps, state.settings.showFps);
    }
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
    const order: GameState['weather'][] = ['clear', 'breezy', 'drizzle', 'rain', 'mist'];
    const next = order[(order.indexOf(state.weather) + 1) % order.length];
    state.weather = next;
    state.weatherTimer = 46;
    const labels: Record<GameState['weather'], string> = {
      clear: 'Sunny skies over Cloverhollow!',
      breezy: 'A crisp valley breeze sweeps the meadow!',
      drizzle: 'Soft drizzle misting the garden beds.',
      rain: 'Gentle rainstorm rolling over the valley...',
      mist: 'Dreamy morning mist settles across the fields.',
    };
    ui.showToast(labels[next]);
    saveGame(state);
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
    clearMovementInput();
    const rawPose = state.player ?? PLAYER_SPAWN;
    const safePose = resolveCollisions(rawPose.x, rawPose.z, PLAYER_COLLIDER_RADIUS);
    sceneManager.setPlayerPose(safePose.x, safePose.z, rawPose.yaw);
    state.player = { x: safePose.x, z: safePose.z, yaw: rawPose.yaw };
    sceneManager.cameraController.setTitleMode(false);
    sceneManager.cameraController.snapBehindTarget();
    const zone = getZoneAt(safePose.x, safePose.z);
    lastZoneId = zone?.id ?? null;
    currentZoneName = zone?.name ?? null;
    saveGame(state);
    sceneManager.syncState(state);
    ui.showToast('Homestead save restored!');
    renderDialogueAndUi();
  },
  resetSave: () => {
    clearSave();
    state = hydrateState(null);
    state.started = true;
    clearMovementInput();
    const safePose = resolveCollisions(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_COLLIDER_RADIUS);
    sceneManager.setPlayerPose(safePose.x, safePose.z, PLAYER_SPAWN.yaw);
    state.player = { x: safePose.x, z: safePose.z, yaw: PLAYER_SPAWN.yaw };
    sceneManager.cameraController.setTitleMode(false);
    sceneManager.cameraController.snapBehindTarget();
    const zone = getZoneAt(safePose.x, safePose.z);
    lastZoneId = zone?.id ?? null;
    currentZoneName = zone?.name ?? null;
    saveGame(state);
    sceneManager.syncState(state);
    ui.openSheet('none');
    ui.showToast('Fresh homestead started!');
    renderDialogueAndUi();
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
    sceneManager.cameraController.resetBehindPlayer();
  },
  advanceDialogue: () => {
    story.advance();
    renderDialogueAndUi();
  },
  chooseDialogue: (idx) => {
    story.choose(idx);
    renderDialogueAndUi();
  },
  getDialogueLog: () => story.getHistory(),
  openSheet: (sheet, tab) => {
    if (sheet !== 'none') clearMovementInput();
    ui.openSheet(sheet, tab);
    renderUi();
  },
  onSoundClick: () => {
    audio.unlock();
    audio.playClick();
  },
  onMoveInput: (x, y) => {
    stickX = Math.max(-1, Math.min(1, x));
    stickY = Math.max(-1, Math.min(1, y));
  },
  onInteract: () => {
    handleInteract(currentInteractTarget);
  },
  onJump: () => {
    triggerJump();
  },
  onToggleAutoRun: () => {
    setAutoRun(!autoRunEnabled);
  },
  onSetAutoRun: (active) => {
    setAutoRun(active);
  },
  onCycleInventorySort: () => {
    const order: GameState['inventorySort'][] = ['name', 'qty', 'value'];
    state.inventorySort = order[(order.indexOf(state.inventorySort) + 1) % order.length];
    saveGame(state);
    renderUi();
  },
  onSelectHeldGift: (cropId) => {
    state.heldGiftCropId = cropId;
    state.selectedTool = 'gift';
    audio.playClick();
    void hapticTap();
    ui.showToast(`Wrapping ${getCrop(cropId)?.name ?? cropId} as Held Gift!`);
    saveGame(state);
    renderUi();
  },
  onCompleteMiniGame: (result) => {
    completeBedMiniGame(result);
  },
  onToggleCompost: () => {
    toggleCompostMode();
  },
  onCycleSeed: () => {
    cycleOwnedSeed();
  },
  onOpenJournal: () => {
    clearMovementInput();
    ui.openSheet('villagers', 'neighbors');
    renderUi();
  },
  onToggleMute: () => {
    const nextEnabled = !(state.settings.musicEnabled || state.settings.sfxEnabled);
    state.settings.musicEnabled = nextEnabled;
    state.settings.sfxEnabled = nextEnabled;
    audio.setSettings(nextEnabled, nextEnabled);
    if (nextEnabled) {
      audio.unlock();
      audio.playClick();
    }
    saveGame(state);
    renderUi();
  },
  onInspectHeartTree: () => {
    inspectHeartTree();
  },
});

// Subscribe OTA updates to re-render banner/settings live
otaUpdater.subscribe((snap) => {
  if (snap.status === 'available' && state.started) {
    ui.showToast(`Update v${snap.remoteVersion} available!`);
  }
  renderUi();
});

// 5. Open-World Proximity Interaction & Tap Fallback
function distXZ(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function talkToVillagerInWorld(id: VillagerId): void {
  clearMovementInput();
  const pos = sceneManager.getVillagerWorldPos(id);
  faceTowards(pos.x, pos.z);
  sceneManager.player.triggerInteractAnim();
  sceneManager.cameraController.focusOn(pos, 5.6);
  audio.playClick();
  void hapticTap();
  const finishTalk = (): void => {
    sceneManager.cameraController.clearFocus();
    syncStoryUnlocks();
    saveGame(state);
    sceneManager.syncState(state);
    renderDialogueAndUi();
  };
  if (
    id === 'mei' &&
    (state.storyFlags.mei_partner || state.villagers.mei.chapter >= 6) &&
    !state.villagers.mei.talkedToday
  ) {
    state.villagers.mei.talkedToday = true;
    story.startScript(buildMeiFarmVisitScript(state), finishTalk);
  } else {
    story.startVillagerConversation(id, state, finishTalk);
  }
  renderDialogueAndUi();
}

function handleInteract(target: InteractTarget | null): void {
  if (!target || !state.started || story.isActive() || ui.isSheetOpen()) return;
  audio.unlock();

  switch (target.kind) {
    case 'bed':
      if (target.bedId !== undefined) {
        interactWithBed(target.bedId);
      }
      return;
    case 'villager':
      if (target.villagerId) {
        if (state.selectedTool === 'gift' && !state.villagers[target.villagerId].giftedToday) {
          const vId = target.villagerId;
          const gift = findBestGiftForVillager(vId, state);
          if (gift) {
            consumeGiftItem(state, gift);
            state.villagers[vId].giftedToday = true;
            const leveled = addVillagerXp(state, vId, calculateGiftXp(vId, gift));
            audio.playHeartUp();
            void hapticHarvest();
            sceneManager.particles.emitHybridMagic(sceneManager.getVillagerWorldPos(vId));
            syncStoryUnlocks();
            clearMovementInput();
            sceneManager.cameraController.focusOn(sceneManager.getVillagerWorldPos(vId), 5.6);
            const script = buildGiftDialogueScript(vId, gift, state);
            story.startScript(script, () => {
              sceneManager.cameraController.clearFocus();
              if (leveled) {
                ui.showToast(`${VILLAGERS[vId].name} reached ♥${state.villagers[vId].hearts}!`);
              }
              saveGame(state);
              sceneManager.syncState(state);
              renderDialogueAndUi();
            });
            saveGame(state);
            renderDialogueAndUi();
            return;
          }
        }
        talkToVillagerInWorld(target.villagerId);
      }
      return;
    case 'market':
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      ui.openSheet('market', 'seeds');
      renderUi();
      return;
    case 'workshop':
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      ui.openSheet('build');
      renderUi();
      return;
    case 'heart_tree':
      inspectHeartTree();
      return;
    case 'shrine': {
      clearMovementInput();
      audio.playHybrid();
      void hapticSparkle();
      sceneManager.particles.emitHybridMagic(target.worldPos);
      if (state.shrineVisitedDay < state.totalDays) {
        state.shrineVisitedDay = state.totalDays;
        const gifts = ['lavender', 'moonberry', 'sunflower', 'strawberry'];
        const seedId = gifts[state.totalDays % gifts.length];
        state.seeds[seedId] = (state.seeds[seedId] ?? 0) + 1;
        state.compost += 1;
        story.startSignpost(
          'Abandoned Stone Shrine',
          `A mossy lantern hums awake beneath the stone arch. The valley spirits bless your basket with 1× ${getCrop(seedId)?.name ?? seedId} seed and +1 organic compost!`,
          () => {
            saveGame(state);
            renderDialogueAndUi();
          }
        );
      } else {
        story.startSignpost(
          'Abandoned Stone Shrine',
          'Warm jade light flickers quietly inside the shrine crystal. Return tomorrow for another gentle valley blessing.',
          () => renderDialogueAndUi()
        );
      }
      renderDialogueAndUi();
      return;
    }
    case 'bench': {
      if (sittingBenchId) {
        standUpFromBench();
        audio.playClick();
        renderUi();
        return;
      }
      const bench = VILLAGE_BENCHES.find((b) => b.id === target.benchId);
      if (!bench) return;
      clearMovementInput();
      sittingBenchId = bench.id;
      sceneManager.player.setSitting(true);
      sceneManager.setPlayerPose(bench.x, bench.z, bench.yaw, 0);
      state.player = { x: bench.x, z: bench.z, yaw: bench.yaw };
      audio.playClick();
      void hapticTap();
      ui.showToast(`Resting on the ${bench.label}. Move or tap Stand to rise.`);
      renderUi();
      return;
    }
    case 'campfire': {
      if (!state.campfireBuilt) {
        if (state.coins < 30) {
          ui.showToast('Need 30c to build the homestead campfire.');
          return;
        }
        state.coins -= 30;
        state.campfireBuilt = true;
        state.campfireLit = true;
        audio.playCampfire();
        void hapticHarvest();
        sceneManager.particles.emitHarvestBurst(target.worldPos, 0xffaa44);
        ui.showToast('Built and lit your homestead campfire!');
      } else {
        state.campfireLit = !state.campfireLit;
        audio.playCampfire();
        void hapticTap();
        if (state.campfireLit) {
          sceneManager.particles.emitHarvestBurst(target.worldPos, 0xffb84d);
          ui.showToast('Crackling campfire warmed the homestead!');
        } else {
          ui.showToast('Campfire embers tucked safely away.');
        }
      }
      saveGame(state);
      sceneManager.syncState(state);
      renderUi();
      return;
    }
    case 'delivery_port': {
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      const ready = state.contracts.find(
        (c) => !c.completed && (state.harvested[c.cropId] ?? 0) >= c.qty
      );
      if (ready) {
        ui.openSheet('market', 'contracts');
        ui.showToast('Ready crate waiting at the Delivery Port!');
      } else {
        ui.openSheet('market', 'contracts');
      }
      renderUi();
      return;
    }
    case 'fishing': {
      audio.playSplash();
      void hapticAction();
      sceneManager.player.triggerInteractAnim();
      sceneManager.emitWaterRipple();
      const catchValue = 16 + Math.floor(Math.random() * 20);
      const fishNames = ['Silver Minnow', 'Brook Trout', 'Jade Carp', 'Golden Perch'];
      const fish = fishNames[Math.floor(Math.random() * fishNames.length)];
      state.coins += catchValue;
      state.stats.totalCoinsEarned += catchValue;
      state.stats.lifetimeCoinsEarned += catchValue;
      state.dailyLedger.coinsEarned += catchValue;
      state.dailyLedger.fishCaught += 1;
      state.stats.fishCaught = (state.stats.fishCaught ?? 0) + 1;
      ui.showToast(`Caught a ${fish}! (+${catchValue}c)`);
      saveGame(state);
      renderUi();
      return;
    }
    case 'catch_bug': {
      audio.playHybrid();
      void hapticTap();
      sceneManager.player.triggerInteractAnim();
      sceneManager.particles.emitHybridMagic(sceneManager.getPlayerPosition());
      const bugVal = 12 + Math.floor(Math.random() * 16);
      const bugs = ['Blossom Moth', 'Meadow Butterfly', 'Amber Beetle', 'Dew Dragonfly'];
      const bug = bugs[Math.floor(Math.random() * bugs.length)];
      state.coins += bugVal;
      state.stats.totalCoinsEarned += bugVal;
      state.stats.lifetimeCoinsEarned += bugVal;
      state.dailyLedger.coinsEarned += bugVal;
      state.dailyLedger.bugsCaught += 1;
      state.stats.bugsCaught = (state.stats.bugsCaught ?? 0) + 1;
      ui.showToast(`Caught a ${bug}! (+${bugVal}c)`);
      saveGame(state);
      renderUi();
      return;
    }
    case 'waterfall': {
      clearMovementInput();
      audio.playSplash();
      sceneManager.emitWaterRipple();
      story.startSignpost(
        'Waterfall Overlook',
        'Cool mist dances above the turquoise plunge pool as clear valley water rushes down the mossy cliffs. Equip your Fishing Rod here anytime!',
        () => renderDialogueAndUi()
      );
      renderDialogueAndUi();
      return;
    }
    case 'picnic': {
      clearMovementInput();
      audio.playHeartUp();
      sceneManager.particles.emitHybridMagic(target.worldPos);
      story.startSignpost(
        'Cliffside Picnic Spot',
        'A red-checkered blanket overlooks Cloverhollow’s rolling green hills. Warm honey tea and a soft breeze make this the coziest corner of the valley.',
        () => renderDialogueAndUi()
      );
      renderDialogueAndUi();
      return;
    }
    case 'mailbox':
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      ui.openSheet('villagers', 'letters');
      renderUi();
      return;
    case 'farmhouse':
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      ui.openSheet('kitchen', 'cook');
      renderUi();
      return;
    case 'compost_bin':
      if (state.weeds >= 2) {
        state.weeds -= 2;
        state.compost += 1;
        audio.playCompost();
        void hapticAction();
        sceneManager.particles.emitCompost(target.worldPos);
        ui.showToast('Crafted +1 rich Compost from 2 cleared weeds!');
      } else {
        ui.showToast(`Need 2 weeds to craft compost (you have ${state.weeds}/2). Clear overgrown beds!`);
      }
      saveGame(state);
      renderUi();
      return;
    case 'beehive': {
      const idx = target.beehiveIdx ?? 0;
      const honeyId = state.beehiveReady[idx];
      if (!honeyId) {
        ui.showToast('Bees are happily gathering nectar nearby!');
        return;
      }
      state.beehiveReady[idx] = null;
      state.pantry[honeyId] = (state.pantry[honeyId] ?? 0) + 1;
      state.stats.artisanCrafted = (state.stats.artisanCrafted ?? 0) + 1;
      sceneManager.particles.emitHybridMagic(target.worldPos);
      audio.playHarvest();
      void hapticHarvest();
      ui.showToast(`Collected 1× ${getPantryItem(honeyId)?.name ?? honeyId}!`);
      saveGame(state);
      sceneManager.syncState(state);
      renderUi();
      return;
    }
    case 'artisan': {
      const mid = target.machineId;
      if (!mid) return;
      const m = state.machines[mid];
      if (m.ready && m.outputId) {
        if (mid === 'seed_maker') {
          state.seeds[m.outputId] = (state.seeds[m.outputId] ?? 0) + m.outputQty;
          ui.showToast(`Collected ${m.outputQty}× ${getCrop(m.outputId)?.name ?? m.outputId} Seeds!`);
        } else {
          state.pantry[m.outputId] = (state.pantry[m.outputId] ?? 0) + m.outputQty;
          ui.showToast(`Collected ${m.outputQty}× ${getPantryItem(m.outputId)?.name ?? m.outputId}!`);
        }
        state.stats.artisanCrafted = (state.stats.artisanCrafted ?? 0) + m.outputQty;
        m.ready = false;
        m.busy = false;
        m.inputId = null;
        m.outputId = null;
        m.outputQty = 0;
        m.progress = 0;
        sceneManager.particles.emitHybridMagic(target.worldPos);
        audio.playHybrid();
        void hapticHarvest();
        saveGame(state);
        sceneManager.syncState(state);
        renderUi();
        return;
      }
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      ui.openArtisanSheet(mid);
      renderUi();
      return;
    }
    case 'orchard': {
      const idx = target.orchardIdx ?? 0;
      const slot = state.orchard[idx];
      if (slot && slot.species && slot.fruitReady) {
        const meta = FRUIT_TREES[slot.species];
        const qty = 2;
        if (meta.fruitSource === 'harvested') {
          state.harvested[meta.fruitId] = (state.harvested[meta.fruitId] ?? 0) + qty;
        } else {
          state.pantry[meta.fruitId] = (state.pantry[meta.fruitId] ?? 0) + qty;
        }
        slot.fruitReady = false;
        slot.fruitTimer = 0;
        state.stats.fruitHarvested = (state.stats.fruitHarvested ?? 0) + qty;
        sceneManager.particles.emitHarvestBurst(target.worldPos, 0xffaa66);
        audio.playHarvest();
        void hapticHarvest();
        ui.showToast(`Picked ${qty}× ${meta.name.replace(' Tree', '')}!`);
        saveGame(state);
        sceneManager.syncState(state);
        renderUi();
        return;
      }
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      ui.openOrchardSheet(idx);
      renderUi();
      return;
    }
    case 'forage': {
      const fid = target.forageId;
      if (fid === undefined || state.foragedToday.includes(fid)) return;
      const node = FORAGE_NODES.find((f) => f.id === fid);
      if (!node) return;
      state.foragedToday.push(fid);
      state.pantry[node.itemId] = (state.pantry[node.itemId] ?? 0) + 1;
      state.stats.foragedItems = (state.stats.foragedItems ?? 0) + 1;
      sceneManager.particles.emitHarvestBurst(target.worldPos, 0x8fd67c);
      audio.playHarvest();
      void hapticTap();
      ui.showToast(`Foraged 1× ${getPantryItem(node.itemId)?.name ?? node.itemId}!`);
      saveGame(state);
      sceneManager.syncState(state);
      renderUi();
      return;
    }
    case 'deed': {
      const side = target.deedSide;
      if (!side) return;
      const cost = getExpansionCost(side, state);
      if (state.coins >= cost) {
        state.coins -= cost;
        if (side === 'east') {
          state.expansionEast = true;
          for (let i = 16; i < 20; i++) state.beds[i].state = 'overgrown';
        } else {
          state.expansionWest = true;
          for (let i = 20; i < 24; i++) state.beds[i].state = 'overgrown';
        }
        sceneManager.particles.emitHybridMagic(target.worldPos);
        audio.playHybrid();
        void hapticSparkle();
        ui.showToast(`Bought ${side === 'east' ? 'East' : 'West'} Expansion Deed! +4 beds!`);
        saveGame(state);
        sceneManager.syncState(state);
        renderUi();
      } else {
        ui.showToast(`Need ${cost}c for the ${side === 'east' ? 'East' : 'West'} Plot Deed.`);
      }
      return;
    }
    case 'pet':
      sceneManager.phase2World.triggerPetHeart();
      audio.playHeartUp();
      void hapticTap();
      ui.showToast(
        state.pet === 'dog'
          ? 'Pip wags his tail happily! ♥'
          : 'Mochi purrs softly at your boots! ♥'
      );
      return;
    case 'signpost': {
      const sign = SIGNPOSTS.find((s) => s.id === target.signId);
      if (!sign) return;
      clearMovementInput();
      faceTowards(sign.x, sign.z);
      audio.playClick();
      void hapticTap();
      story.startSignpost(sign.title, sign.text, () => {
        renderDialogueAndUi();
      });
      renderDialogueAndUi();
      return;
    }
  }
}

function handleWorldTap(target: WorldTapTarget): void {
  if (!state.started || story.isActive() || ui.isSheetOpen()) return;
  audio.unlock();
  const p = sceneManager.getPlayerPosition();

  if (target.type === 'market') {
    const spot = sceneManager.getVillagerWorldPos('sora');
    if (distXZ(p.x, p.z, spot.x, spot.z) <= 6.8) {
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      ui.openSheet('market', 'seeds');
      renderUi();
    } else {
      ui.showToast("Walk east to Sora's Stall in Oakhaven Market Square!");
    }
    return;
  }

  if (target.type === 'workshop') {
    const spot = sceneManager.getVillagerWorldPos('barnaby');
    if (distXZ(p.x, p.z, spot.x, spot.z) <= 7.2) {
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      ui.openSheet('build');
      renderUi();
    } else {
      ui.showToast("Walk west to Barnaby's Timber Workshop!");
    }
    return;
  }

  if (target.type === 'heart_tree') {
    const treePos = sceneManager.getHeartTreeFocusPos();
    if (distXZ(p.x, p.z, treePos.x, treePos.z) <= 8.5) {
      inspectHeartTree();
    } else {
      ui.showToast('Follow the north trail to the Ancient Heart-Tree & Pond!');
    }
    return;
  }

  if (target.type === 'mailbox') {
    if (distXZ(p.x, p.z, MAILBOX_POS.x, MAILBOX_POS.z) <= 5.2) {
      clearMovementInput();
      audio.playClick();
      void hapticTap();
      ui.openSheet('villagers', 'letters');
      renderUi();
    } else {
      ui.showToast('Walk over to the mailbox by your porch!');
    }
    return;
  }

  if (target.type === 'villager') {
    const vPos = sceneManager.getVillagerWorldPos(target.villagerId);
    if (distXZ(p.x, p.z, vPos.x, vPos.z) <= 5.2) {
      talkToVillagerInWorld(target.villagerId);
    } else {
      ui.showToast(`Walk closer to chat with ${VILLAGERS[target.villagerId].name}!`);
    }
    return;
  }

  const bedPos = sceneManager.getBedWorldPos(target.bedId);
  if (distXZ(p.x, p.z, bedPos.x, bedPos.z) <= 4.6) {
    interactWithBed(target.bedId);
  } else {
    ui.showToast('Walk closer to tend this garden bed!');
  }
}

function interactWithBed(bedId: number, fromMiniGame = false): void {
  if (isHarvesting || (!fromMiniGame && ui.isMiniGameActive())) return;
  const bed = state.beds[bedId];
  if (!bed) return;
  const worldPos = sceneManager.getBedWorldPos(bed.id);
  faceTowards(worldPos.x, worldPos.z);
  sceneManager.player.triggerInteractAnim();

  // Locked plot -> quick-unlock if affordable, otherwise open Barnaby's Workshop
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
      clearMovementInput();
      ui.openSheet('build');
      renderUi();
    }
    return;
  }

  // Dedicated compost mode
  if (state.selectedTool === 'compost') {
    if (state.compost <= 0) {
      ui.showToast("Out of compost — visit Barnaby's Workshop!");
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

  // Smart Contextual Action (Clear -> Till -> Plant -> Water -> Harvest)
  if (bed.state === 'overgrown') {
    bed.state = 'untilled';
    state.stats.weedsCleared += 1;
    state.weeds += 1;
    sceneManager.particles.emitWeedClear(worldPos);
    audio.playWeedClear();
    void hapticAction();
    if (state.stats.weedsCleared === 1) {
      ui.showToast('Weeds cleared (+1 weed for Compost)! Interact again to till.');
    } else if (state.weeds === 2) {
      ui.showToast('Got 2 weeds — craft Compost at the Compost Bin!');
    }
  } else if (bed.state === 'untilled') {
    bed.state = 'tilled';
    sceneManager.particles.emitSoilTill(worldPos);
    audio.playTill();
    void hapticAction();
    if (state.stats.totalHarvests === 0) {
      ui.showToast('Soil tilled! Interact to tuck in your seeds.');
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
        ui.showToast(`Planted ${getCrop(seedId)?.name ?? seedId}! Interact to water.`);
      }
      ensureValidSelectedSeed();
    } else {
      ui.showToast("Out of seeds — visit Sora's Market Stall!");
      clearMovementInput();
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

function completeBedMiniGame(result: MiniGameResult): void {
  const bed = state.beds[result.bedId];
  if (!bed) return;

  if (result.kind === 'harvest') {
    // Atomic double-harvest guard: only grant reward & bonus if bed is still ready with a crop
    if (isHarvesting || bed.state !== 'ready' || !bed.cropId) return;
    const harvested = harvestBed(bed.id, {
      bonusCoins: result.bonusCoins,
      fertilityBoost: result.fertilityBoost,
    });
    if (!harvested) return;
    saveGame(state);
    sceneManager.syncState(state);
    renderUi();
    if (result.grade === 'perfect' && result.bonusCoins) {
      ui.showToast(`Perfect Harvest! +${result.bonusCoins}c bonus & quality!`, 3000);
    } else if (result.grade === 'good' && result.bonusCoins) {
      ui.showToast(`Fresh Pull! +${result.bonusCoins}c bonus!`, 2600);
    }
    return;
  }

  if (result.kind === 'water') {
    if (bed.state === 'locked' || bed.state === 'overgrown') return;
    if (result.growthBoost && bed.state === 'growing') {
      bed.growthProgress = Math.min(0.99, bed.growthProgress + result.growthBoost);
    }
    if (result.fertilityBoost) {
      bed.fertility = Math.min(1, bed.fertility + result.fertilityBoost);
    }
    interactWithBed(bed.id, true);
    if (result.grade === 'perfect') {
      ui.showToast('Perfect Pour! +16% growth boost!', 2800);
    } else if (result.grade === 'good') {
      ui.showToast('Nice Pour! +6% growth boost!', 2400);
    }
    return;
  }

  // 'till' (weeding or tilling)
  if (bed.state !== 'overgrown' && bed.state !== 'untilled') return;
  if (result.fertilityBoost) {
    bed.fertility = Math.min(1, bed.fertility + result.fertilityBoost);
  }
  if (result.bonusCoins && result.bonusCoins > 0) {
    state.coins += result.bonusCoins;
    state.stats.totalCoinsEarned += result.bonusCoins;
    state.stats.lifetimeCoinsEarned += result.bonusCoins;
  }
  interactWithBed(bed.id, true);
  if (result.grade === 'perfect') {
    ui.showToast('Swift Prep! +5c & richer soil!', 2600);
  }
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

function harvestBed(
  bedId: number,
  extra?: { bonusCoins?: number; fertilityBoost?: number }
): boolean {
  if (isHarvesting) return false;
  const bed = state.beds[bedId];
  if (!bed || bed.state !== 'ready' || !bed.cropId) return false;
  const crop = getCrop(bed.cropId);
  if (!crop) return false;

  isHarvesting = true;
  try {
    const worldPos = sceneManager.getBedWorldPos(bed.id);
    const fertilityBefore = Math.min(1, bed.fertility + (extra?.fertilityBoost ?? 0));
    const snapshotBed = { ...bed, cropId: crop.id, fertility: fertilityBefore };

    // Immediately reset the plot the exact moment the harvest reward is granted
    bed.cropId = null;
    bed.growthProgress = 0;
    bed.moisture = 0;
    bed.state = 'tilled';
    bed.fertility = Math.max(0, fertilityBefore - 0.25);

    // Bonus yield from rich compost fertility & beehives
    const bonus =
      (fertilityBefore >= 0.5 ? 1 : 0) +
      (state.beehives > 0 && Math.random() < 0.25 * state.beehives ? 1 : 0);
    const qty = 1 + bonus;

    // Gold Star crop roll boosted by compost fertility & Bronze/Iron/Gold Harvest Basket (#18, #25, #28)
    const goldChance = Math.min(0.65, 0.1 + fertilityBefore * 0.28 + (state.basketLevel - 1) * 0.1);
    const gotGold = Math.random() < goldChance;
    if (gotGold) {
      state.goldHarvested[crop.id] = (state.goldHarvested[crop.id] ?? 0) + 1;
      if (qty > 1) {
        state.harvested[crop.id] = (state.harvested[crop.id] ?? 0) + (qty - 1);
      }
    } else {
      state.harvested[crop.id] = (state.harvested[crop.id] ?? 0) + qty;
    }
    state.stats.totalHarvests += qty;
    state.stats.cropsHarvestedById[crop.id] = (state.stats.cropsHarvestedById[crop.id] ?? 0) + qty;
    state.dailyLedger.cropsHarvested += qty;

    if (extra?.bonusCoins && extra.bonusCoins > 0) {
      state.coins += extra.bonusCoins;
      state.stats.totalCoinsEarned += extra.bonusCoins;
      state.stats.lifetimeCoinsEarned += extra.bonusCoins;
      state.dailyLedger.coinsEarned += extra.bonusCoins;
    }

    // Roll adjacent-bed hybrid cross-pollination using the pre-reset snapshot
    const pollination = rollHybridPollination(
      snapshotBed,
      state.beds,
      state.villagers.mei.hearts,
      state.beehives
    );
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
      ui.showToast(
        gotGold
          ? `Harvested ★ Gold ${crop.name}${qty > 1 ? ` (+${qty - 1} more)` : ''}!`
          : `Harvested ${qty}× ${crop.name}!`
      );
    }
    return true;
  } finally {
    isHarvesting = false;
  }
}

// 6. Desktop Keyboard Controls & Touch Hint Detection
const isTextInputFocused = (target: EventTarget | null): boolean => {
  const el = target as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
};

let lastHintIsTouch =
  Capacitor.isNativePlatform() ||
  (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
ui.setActiveControlHint(lastHintIsTouch);

window.addEventListener(
  'pointerdown',
  (e) => {
    if (e.pointerType === 'touch' && !lastHintIsTouch) {
      lastHintIsTouch = true;
      ui.setActiveControlHint(true);
    }
  },
  { passive: true }
);

window.addEventListener('keydown', (e) => {
  if (isTextInputFocused(e.target)) return;

  const isMoveKey =
    e.code === 'KeyW' ||
    e.code === 'KeyA' ||
    e.code === 'KeyS' ||
    e.code === 'KeyD' ||
    e.code === 'ArrowUp' ||
    e.code === 'ArrowDown' ||
    e.code === 'ArrowLeft' ||
    e.code === 'ArrowRight';

  if (isMoveKey || e.code === 'Space' || e.code === 'Tab') {
    e.preventDefault();
  }

  if (isMoveKey && lastHintIsTouch) {
    lastHintIsTouch = false;
    ui.setActiveControlHint(false);
  }

  // Track held keys for continuous movement
  if (isMoveKey || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
    keysHeld.add(e.code);
  }

  // Discrete action keys ignore auto-repeat
  if (e.repeat) return;

  // Title screen quick-start
  if (!state.started) {
    if (e.code === 'Enter' || e.code === 'Space') {
      startGameFlow();
    }
    return;
  }

  // Active dialogue controls
  if (story.isActive()) {
    if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE') {
      story.advance();
      renderDialogueAndUi();
      return;
    }
    if (e.code.startsWith('Digit')) {
      const idx = Number(e.code.slice(5)) - 1;
      const view = story.getView();
      if (view && idx >= 0 && idx < view.choices.length) {
        audio.playClick();
        story.choose(idx);
        renderDialogueAndUi();
      }
    }
    return;
  }

  // Escape closes open sheet or opens Settings/Pause
  if (e.code === 'Escape') {
    if (ui.isSheetOpen()) {
      ui.openSheet('none');
      renderUi();
    } else {
      clearMovementInput();
      audio.unlock();
      audio.playClick();
      ui.openSheet('settings');
      renderUi();
    }
    return;
  }

  // Ignore world shortcuts while a modal sheet is open
  if (ui.isSheetOpen()) return;

  if (e.code === 'KeyE' || e.code === 'Space') {
    handleInteract(currentInteractTarget);
    return;
  }

  if (e.code === 'KeyC') {
    toggleCompostMode();
    return;
  }

  if (e.code === 'KeyQ' || e.code === 'Tab') {
    cycleOwnedSeed();
    return;
  }

  if (e.code.startsWith('Digit')) {
    const idx = Number(e.code.slice(5)) - 1;
    const owned = CROP_LIST.filter((c) => (state.seeds[c.id] ?? 0) > 0);
    if (idx >= 0 && idx < owned.length) {
      const chosen = owned[idx];
      state.selectedSeed = chosen.id;
      state.selectedTool = 'smart';
      void hapticTap();
      ui.showToast(`Selected ${chosen.name} (${state.seeds[chosen.id]})`);
      saveGame(state);
      renderUi();
    }
  }
});

window.addEventListener('keyup', (e) => {
  keysHeld.delete(e.code);
});

window.addEventListener('blur', () => clearMovementInput());

// 7. Boot OTA Updater + Initial Render
void otaUpdater.initOnBoot();
renderDialogueAndUi();

// Save on backgrounding/tab close (critical for mobile Android lifecycle)
window.addEventListener('pagehide', () => saveGame(state));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearMovementInput();
    saveGame(state);
  }
});

// 8. Main Simulation, Open-World Movement & 60 FPS Render Loop
let prevTime = performance.now();
let elapsed = 0;
let autoSaveTimer = 0;
let sceneSyncTimer = 0;
let fpsFrames = 0;
let fpsAccumSec = 0;

function computeRafHudSig(): string {
  const timeBucket = Math.round(((6 + Math.max(0, Math.min(0.999, state.timeOfDay)) * 17) * 60) / 10);
  let readyCount = 0;
  let dryCount = 0;
  for (let i = 0; i < state.beds.length; i++) {
    const b = state.beds[i];
    if (b.state === 'ready') readyCount++;
    else if (b.state === 'growing' && b.moisture < 0.7) dryCount++;
  }
  return `${state.coins}|${state.heirloomSeeds}|${state.year}|${state.season}|${state.dayInSeason}|${timeBucket}|${state.weather}|${currentZoneName ?? ''}|${readyCount}|${dryCount}|${state.stats.totalHarvests}|${state.storyFlags.heart_tree_seen ? 1 : 0}`;
}

function updatePlayerMovement(dt: number): void {
  const canMove = state.started && !story.isActive() && !ui.isSheetOpen();
  if (!canMove) {
    currentSpeed = 0;
    return;
  }

  const keyRight =
    (keysHeld.has('KeyD') || keysHeld.has('ArrowRight') ? 1 : 0) -
    (keysHeld.has('KeyA') || keysHeld.has('ArrowLeft') ? 1 : 0);
  const keyFwd =
    (keysHeld.has('KeyW') || keysHeld.has('ArrowUp') ? 1 : 0) -
    (keysHeld.has('KeyS') || keysHeld.has('ArrowDown') ? 1 : 0);

  const isKeyMove = keyRight !== 0 || keyFwd !== 0;
  const isSprinting = keysHeld.has('ShiftLeft') || keysHeld.has('ShiftRight');

  // Keyboard backward cancels auto-run immediately
  if (autoRunEnabled && keyFwd < 0) {
    setAutoRun(false);
  }

  let inX = stickX + keyRight;
  let inY = stickY + keyFwd;
  if (autoRunEnabled && Math.abs(inX) < 0.05 && Math.abs(inY) < 0.05) {
    inY = 1.0;
  }
  const rawMag = Math.hypot(inX, inY);

  // Moving stands Rowan up from any bench automatically
  if (sittingBenchId && rawMag > 0.15) {
    standUpFromBench();
  }

  // Update coyote time & jump buffer for crisp, forgiving jumps
  if (!isAirborne) {
    coyoteTimer = 0.11;
  } else {
    coyoteTimer = Math.max(0, coyoteTimer - dt);
  }
  if (jumpBufferTimer > 0) {
    jumpBufferTimer = Math.max(0, jumpBufferTimer - dt);
  }
  if (jumpBufferTimer > 0 && coyoteTimer > 0) {
    isAirborne = true;
    playerJumpVy = JUMP_IMPULSE;
    coyoteTimer = 0;
    jumpBufferTimer = 0;
    audio.playJump();
    void hapticTap();
    const cur = sceneManager.getPlayerPosition();
    if (state.puddleWetness > 0.15 && isInPuddle(cur.x, cur.z)) {
      sceneManager.emitWaterRipple();
    } else {
      sceneManager.emitFootstepDust();
    }
  }

  if (isAirborne) {
    if (!Number.isFinite(playerJumpVy)) playerJumpVy = 0;
    if (!Number.isFinite(playerJumpY)) playerJumpY = 0;
    playerJumpVy -= JUMP_GRAVITY * dt;
    playerJumpY += playerJumpVy * dt;
    if (!Number.isFinite(playerJumpY) || playerJumpY <= 0) {
      playerJumpY = 0;
      playerJumpVy = 0;
      isAirborne = false;
      sceneManager.player.triggerLandSquash();
      const landPos = sceneManager.getPlayerPosition();
      // Gently resolve if landing right inside a low fence collider
      const safe = resolveCollisions(landPos.x, landPos.z, PLAYER_COLLIDER_RADIUS, 0);
      sceneManager.setPlayerPose(safe.x, safe.z, sceneManager.player.yaw, 0);
      state.player = { x: safe.x, z: safe.z, yaw: sceneManager.player.yaw };
      const wet = state.puddleWetness > 0.15 && isInPuddle(safe.x, safe.z);
      audio.playLand(wet);
      if (wet) sceneManager.emitWaterRipple();
      else sceneManager.emitLandingDust();
    }
  }
  sceneManager.player.setAirborne(isAirborne, playerJumpVy, playerJumpY);

  let targetSpeed = 0;
  let moveX = 0;
  let moveZ = 0;

  if (rawMag > 0.04 && !sittingBenchId) {
    const clampedMag = Math.min(1, rawMag);
    inX /= rawMag;
    inY /= rawMag;

    // Camera-relative directions matching CameraController.getCameraYaw() contract
    const camYaw = sceneManager.cameraController.getCameraYaw();
    const fwdX = -Math.sin(camYaw);
    const fwdZ = -Math.cos(camYaw);
    const rightX = Math.cos(camYaw);
    const rightZ = -Math.sin(camYaw);

    moveX = rightX * inX + fwdX * inY;
    moveZ = rightZ * inX + fwdZ * inY;
    const moveMag = Math.hypot(moveX, moveZ) || 1;
    moveX /= moveMag;
    moveZ /= moveMag;

    if (autoRunEnabled && !isKeyMove && Math.hypot(stickX, stickY) < 0.05) {
      targetSpeed = JOG_SPEED;
    } else if (isKeyMove) {
      targetSpeed = isSprinting ? SPRINT_SPEED : WALK_SPEED;
    } else if (clampedMag > 0.85) {
      const t = (clampedMag - 0.85) / 0.15;
      targetSpeed = WALK_SPEED * 0.88 + (JOG_SPEED - WALK_SPEED * 0.88) * t;
    } else {
      targetSpeed = WALK_SPEED * clampedMag;
    }
  }

  const accel = targetSpeed > currentSpeed ? 12 : 15;
  currentSpeed += (targetSpeed - currentSpeed) * (1 - Math.exp(-accel * dt));
  if (currentSpeed < 0.05 && targetSpeed === 0) currentSpeed = 0;

  const pos = sceneManager.getPlayerPosition();
  let yaw = sceneManager.player.yaw;

  if (rawMag > 0.04 && !sittingBenchId) {
    // PlayerCharacter local forward is +Z => world forward (sin(yaw), cos(yaw))
    const targetYaw = Math.atan2(moveX, moveZ);
    const turnRate = 1 - Math.exp(-14 * dt);
    yaw += shortestAngleDiff(yaw, targetYaw) * turnRate;
  }

  if (currentSpeed > 0.01 && rawMag > 0.04 && !sittingBenchId) {
    const stepX = moveX * currentSpeed * dt;
    const stepZ = moveZ * currentSpeed * dt;
    const resolved = resolveMovement(
      pos.x,
      pos.z,
      stepX,
      stepZ,
      PLAYER_COLLIDER_RADIUS,
      playerJumpY
    );
    sceneManager.setPlayerPose(resolved.x, resolved.z, yaw, playerJumpY);
    state.player = { x: resolved.x, z: resolved.z, yaw };
  } else if (rawMag > 0.04 && !sittingBenchId) {
    sceneManager.setPlayerPose(pos.x, pos.z, yaw, playerJumpY);
    state.player = { x: pos.x, z: pos.z, yaw };
  } else if (isAirborne) {
    sceneManager.setPlayerPose(pos.x, pos.z, yaw, playerJumpY);
  }

  // Detect zone transitions while freely exploring
  const newPos = sceneManager.getPlayerPosition();
  const zone = getZoneAt(newPos.x, newPos.z);
  const nextZoneId = zone?.id ?? null;
  if (zone && zone.id !== lastZoneId) {
    lastZoneId = zone.id;
    currentZoneName = zone.name;
    ui.showZoneBanner(zone.name);
    audio.playZoneTransition();
    renderUi();
  } else if (nextZoneId !== lastZoneId) {
    lastZoneId = nextZoneId;
    currentZoneName = zone?.name ?? null;
    renderUi();
  }
}

function getQuestCompassTarget(): { x: number; z: number } {
  const readyContract = state.contracts.find(
    (c) => !c.completed && (state.harvested[c.cropId] ?? 0) >= c.qty
  );
  if (readyContract) return DELIVERY_PORT_POS;
  if (!state.storyFlags.heart_tree_seen && state.stats.totalHarvests >= 1) {
    return HEART_TREE_INTERACT_POS;
  }
  const openContract = state.contracts.find((c) => !c.completed);
  if (openContract) return MARKET_PLAZA_CENTER;
  return HEART_TREE_INTERACT_POS;
}

function animate(now: number): void {
  requestAnimationFrame(animate);
  const rawDt = (now - prevTime) / 1000;
  const dt = Number.isFinite(rawDt) ? Math.min(0.05, Math.max(0, rawDt)) : 0.016;
  prevTime = now;
  elapsed += dt;

  // Update player movement, jump physics & zone transitions
  updatePlayerMovement(dt);

  const events = tickSimulation(state, dt);
  if (events.rainStarted) {
    ui.showToast(
      state.weather === 'drizzle'
        ? 'Soft drizzle arrived — outdoor beds are getting misty!'
        : 'Rainstorm arrived — outdoor beds are being watered!'
    );
  }
  if (events.newDay) {
    state.market = rollDailyMarket(state);
    state.cropOfTheDay = rollCropOfTheDay(state);
    state.contracts = generateDailyContracts(state);
    if (!state.portContract || state.portContract.completed || state.totalDays >= state.portContract.expiresDay) {
      state.portContract = generatePortBulkContract(state);
    }
    if (state.totalDays % 2 === 0 || state.letters.length < 3) {
      state.letters.push(generateDailyLetter(state));
      if (state.letters.length > 24) state.letters.shift();
    }
    if (events.completedLedger && !story.isActive() && !ui.isSheetOpen()) {
      clearMovementInput();
      ui.showDayLedger(events.completedLedger);
    } else {
      ui.showToast(`Year ${state.year} · ${seasonLabel(state.season)} Day ${state.dayInSeason}`);
    }
    renderUi();
  }
  if (events.honeyReady.length > 0) {
    ui.showToast('Golden honey is ready to collect at your beehive!');
  }
  if (events.machinesReady.length > 0) {
    ui.showToast(`${ARTISAN_MACHINES[events.machinesReady[0]].shortLabel} finished a batch!`);
  }
  if (events.fruitReady.length > 0) {
    ui.showToast('Ripe fruit is ready to pick in your homestead orchard!');
  }
  if (events.crowEvent) {
    const bp = sceneManager.getBedWorldPos(events.crowEvent.bedId);
    sceneManager.phase2World.triggerCrowVisual(bp, events.crowEvent.scared);
    if (events.crowEvent.scared) {
      ui.showToast('Your Scarecrow shooed away a hungry crow!');
    } else {
      ui.showToast('A crow nibbled an outdoor crop! Build a Scarecrow at Barnaby’s.');
    }
  }
  if (events.petFoundItem) {
    audio.playHeartUp();
    sceneManager.phase2World.triggerPetHeart();
    const petName = state.pet === 'dog' ? 'Pip' : 'Mochi';
    ui.showToast(`${petName} dug up ${events.petFoundItem.label}!`);
  }
  if (events.newSeason && !story.isActive()) {
    clearMovementInput();
    story.startFestival(state.season, () => {
      saveGame(state);
      renderDialogueAndUi();
    });
    renderDialogueAndUi();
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
      if (!view.isTyping) renderDialogueAndUi();
      else ui.updateDialogueTextOnly(view);
    }
  }

  // Update proximity interaction target
  const targetChanged = refreshInteractTarget();

  // Update procedural audio ambience (including spatialized river/bridge/waterfall volume!)
  const pp = sceneManager.getPlayerPosition();
  audio.setAtmosphere(getTimePhase(state.timeOfDay), state.weather);
  audio.setWaterAmbience(getWaterAmbienceVolume(pp.x, pp.z));
  audio.update(dt);

  // Sync 3D beds & world props gently (immediate sync still runs on every user mutation)
  sceneSyncTimer += dt;
  if (sceneSyncTimer >= 0.25 || events.cropsBecameReady.length > 0 || events.newDay || events.newSeason) {
    sceneSyncTimer = 0;
    sceneManager.syncState(state);
  }
  const didFootstep = sceneManager.renderFrame(
    dt,
    elapsed,
    state,
    currentSpeed,
    SPRINT_SPEED,
    currentInteractTarget
  );

  // Auto-record rain umbrella memory when walking together with Mei during rain/drizzle
  if (
    sceneManager.isWalkingTogether() &&
    (state.weather === 'rain' || state.weather === 'drizzle') &&
    !state.storyFlags.walked_in_rain
  ) {
    state.storyFlags.walked_in_rain = true;
    ui.showToast('Sharing an umbrella with Mei in the rain! ☂️');
    syncStoryUnlocks();
    saveGame(state);
  }

  // Update top-center compass bar (dirty-checked transform-only update, zero DOM thrashing)
  const compassVisible = state.started && !story.isActive() && !ui.isSheetOpen();
  scrapbookBtn.style.display = compassVisible ? 'flex' : 'none';
  ui.updateCompass(
    compassVisible,
    pp.x,
    pp.z,
    sceneManager.cameraController.getCameraYaw(),
    getQuestCompassTarget()
  );

  // Sample FPS and only touch DOM twice per second when enabled in Settings
  fpsFrames += 1;
  fpsAccumSec += dt;
  if (fpsAccumSec >= 0.5) {
    lastMeasuredFps = fpsFrames / fpsAccumSec;
    fpsFrames = 0;
    fpsAccumSec = 0;
    if (state.settings.showFps) {
      ui.setFps(lastMeasuredFps, true);
    }
  }

  // Footstep SFX + gentle dust puffs or wet puddle ripples when walking
  if (
    didFootstep &&
    !isAirborne &&
    !sittingBenchId &&
    currentSpeed > 0.8 &&
    state.started &&
    !story.isActive() &&
    !ui.isSheetOpen()
  ) {
    const p = sceneManager.getPlayerPosition();
    const wetStep = state.puddleWetness > 0.15 && isInPuddle(p.x, p.z);
    if (wetStep) {
      audio.playSplash();
      sceneManager.emitWaterRipple();
    } else {
      audio.playFootstep(getSurfaceAt(p.x, p.z));
      if (footstepCount++ % 2 === 0) {
        sceneManager.emitFootstepDust();
      }
    }
  }

  // Refresh HUD DOM ONLY when coins, time bucket, weather, zone, objective, or target actually changes
  if (targetChanged || events.cropsBecameReady.length > 0) {
    lastRafHudSig = computeRafHudSig();
    ui.renderAll(state, otaUpdater.snapshot, currentInteractTarget, currentZoneName);
  } else if (state.started && !story.isActive() && !ui.isSheetOpen()) {
    const nextSig = computeRafHudSig();
    if (nextSig !== lastRafHudSig) {
      lastRafHudSig = nextSig;
      ui.renderAll(state, otaUpdater.snapshot, currentInteractTarget, currentZoneName);
    }
  }

  // Periodic auto-save every 6s
  autoSaveTimer += dt;
  if (autoSaveTimer >= 6) {
    autoSaveTimer = 0;
    saveGame(state);
  }
}

requestAnimationFrame(animate);
