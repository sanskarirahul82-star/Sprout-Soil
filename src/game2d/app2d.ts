import { CROP_LIST, getCrop } from '../crops/cropData';
import { rollHybridPollination } from '../crops/hybridRules';
import { VILLAGERS } from '../story/characters';
import { generateDailyLetter } from '../story/endlessStory';
import {
  GRANDMOTHER_JOURNAL_PAGES,
  checkAndDeliverMilestoneLetters,
  checkAndUnlockJournalPages,
} from '../story/phase3Data';
import {
  DEVELOPER_DRAMA_SCRIPT,
  STARGAZING_DATE_SCRIPT,
  checkAndUnlockPolaroids,
  determineEnding,
} from '../story/phase3bData';
import { StoryEngine, type StoryEffects } from '../story/storyEngine';
import { AudioManager } from '../systems/audio';
import { tickSimulation } from '../systems/automation';
import {
  generateDailyContracts,
  generatePortBulkContract,
  getCropSellPrice,
  getSeedBuyPrice,
  rollCropOfTheDay,
  rollDailyMarket,
} from '../systems/economy';
import { hapticAction, hapticHarvest, hapticSparkle, hapticTap, setHapticsEnabled } from '../systems/haptics';
import { clearSave, downloadSaveFile, hasSaveData, loadGame, parseImportedSave, saveGame } from '../systems/saveManager';
import {
  addPersonalityTrait,
  addVillagerXp,
  createEmptyDailyLedger,
  getBedUnlockCost,
  getBeehiveCost,
  getDominantTrait,
  getGreenhouseCost,
  getWateringCanCost,
  hydrateState,
  seasonLabel,
} from '../systems/state';
import type { DailyLedger, GameState, ToolId, VillagerId } from '../systems/types';
import { openPhase3BModal } from '../ui/phase3bModal';
import { openPieBakingScene } from '../ui/pieBakingScene';
import { renderCharacter2DSvg, type Character2DId, type FaceExpression } from './characters2d';
import {
  RIBBON_OPTIONS,
  renderBouquetSvg,
  renderCropSvg,
  renderGardenBedPlantSvg,
  renderPottedPlantSvg,
  renderTeaCupSvg,
} from './crops2d';
import {
  createEmptyCraft,
  createNextCounterOrder,
  evaluateOrder,
  type CounterOrder,
  type CraftState,
  type OrderKind,
} from './orders';
import {
  formatTimeClock,
  getNextDayForecast,
  getSeasonEmoji,
  getSkyPalette,
  getTimePhase,
  getWeatherEmoji,
  getWeatherLabel,
} from './palette';

type ScreenId = 'counter' | 'bench' | 'garden' | 'map';
type VistaId = 'bridge' | 'port' | 'market' | 'workshop' | 'heart_tree';
type ModalId = null | 'journal' | 'settings' | 'receipt' | 'notepad';

interface DragPayload {
  kind: 'soil' | 'water' | 'honey' | 'crop' | 'ribbon';
  value: string;
  label: string;
}

const BENCH_CROPS = ['lavender', 'sunflower', 'strawberry', 'carrot', 'turnip', 'blueberry'];
const SCREEN_ORDER: ScreenId[] = ['counter', 'bench', 'garden', 'map'];

export class SproutSoil2DApp {
  private root: HTMLElement;
  private state: GameState;
  private audio: AudioManager;
  private story: StoryEngine;

  private screen: ScreenId = 'counter';
  private showTitle = true;
  private activeModal: ModalId = null;
  private journalTab: 'pages' | 'letters' | 'story' = 'pages';
  private activeVista: VistaId | null = null;

  private currentOrder: CounterOrder;
  private orderStatus: 'greeting' | 'waiting' | 'served' = 'waiting';
  private lastServedReply = '';
  private lastServedExpr: FaceExpression = 'happy';
  private walkInAnim = true;
  private bellRinging = false;
  private ordersServedToday = 0;

  private craft: CraftState = createEmptyCraft('bouquet');
  private activeDrag: DragPayload | null = null;
  private dragGhostEl: HTMLElement | null = null;

  private pendingReceipt: {
    ledger: DailyLedger;
    ordersServed: number;
    forecast: { label: string; icon: string };
  } | null = null;

  private toastTimer = 0;

  private vnActive = false;
  private vnText = '';
  private vnSpeaker: VillagerId = 'mei';
  private vnExpr: FaceExpression = 'happy';
  private vnChoices: { label: string; idx: number }[] = [];
  private vnCanAdvance = false;
  private vnTimer: number | null = null;

  private rafId = 0;
  private lastFrame = 0;
  private simAccum = 0;
  private saveAccum = 0;
  private pointerPainting = false;
  private swipeStartX: number | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.state = hydrateState(loadGame());
    this.audio = new AudioManager();
    this.audio.setSettings(this.state.settings.musicEnabled, this.state.settings.sfxEnabled);
    setHapticsEnabled(this.state.settings.hapticsEnabled);

    // Ensure starter seeds/harvested flowers are generous enough to enjoy the bench immediately
    if ((this.state.harvested.lavender ?? 0) === 0 && !this.state.started) {
      this.state.harvested.lavender = 2;
      this.state.harvested.sunflower = 2;
      this.state.harvested.strawberry = 2;
      this.state.harvested.carrot = 2;
      this.state.harvested.turnip = 2;
    }

    this.story = new StoryEngine(
      (effects) => this.applyStoryEffects(effects),
      (speaker, char, emotion) => this.audio.playVoiceBlip(speaker, char, emotion)
    );

    this.currentOrder = createNextCounterOrder(this.state, 0);
    this.bindGlobalEvents();
    this.render();
    this.lastFrame = performance.now();
    this.rafId = requestAnimationFrame((now) => this.loop(now));
  }

  private bindGlobalEvents(): void {
    window.addEventListener('pointerup', () => {
      this.pointerPainting = false;
      this.finishDrag();
    });
    window.addEventListener('pointermove', (e) => {
      if (this.dragGhostEl && this.activeDrag) {
        this.dragGhostEl.style.left = `${e.clientX}px`;
        this.dragGhostEl.style.top = `${e.clientY}px`;
      }
    });
    window.addEventListener('touchstart', (e) => {
      if (this.showTitle || this.activeModal || this.vnActive || this.activeDrag || this.activeVista) return;
      if ((e.target as HTMLElement)?.closest('.garden-bed, .tray-item, button')) return;
      this.swipeStartX = e.touches[0]?.clientX ?? null;
    }, { passive: true });
    window.addEventListener('touchend', (e) => {
      if (this.swipeStartX === null) return;
      const endX = e.changedTouches[0]?.clientX ?? this.swipeStartX;
      const dx = endX - this.swipeStartX;
      this.swipeStartX = null;
      if (Math.abs(dx) > 78) {
        const idx = SCREEN_ORDER.indexOf(this.screen);
        const nextIdx = dx < 0 ? Math.min(SCREEN_ORDER.length - 1, idx + 1) : Math.max(0, idx - 1);
        if (nextIdx !== idx) {
          this.switchScreen(SCREEN_ORDER[nextIdx]);
        }
      }
    }, { passive: true });
  }

  private loop(now: number): void {
    const dt = Math.min(0.1, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;

    if (!this.showTitle && !this.activeModal && !this.vnActive) {
      this.simAccum += dt;
      this.saveAccum += dt;
      if (this.simAccum >= 0.35) {
        const step = this.simAccum;
        this.simAccum = 0;
        const ev = tickSimulation(this.state, step);
        if (ev.newDay && ev.completedLedger) {
          this.openEndOfDayReceipt(ev.completedLedger);
        } else if (ev.cropsBecameReady.length > 0) {
          this.showToast(`🌱 ${ev.cropsBecameReady.length} crop ready to harvest in the Garden!`);
          this.render();
        } else if (ev.weatherChanged) {
          this.showToast(`Weather shifted to ${getWeatherLabel(ev.weatherChanged)} ${getWeatherEmoji(ev.weatherChanged)}`);
          this.render();
        } else if (ev.honeyReady.length > 0) {
          this.showToast('🍯 Golden Honey is ready at the Beehive!');
          this.render();
        } else if (ev.fruitReady.length > 0) {
          this.showToast('🍎 Orchard fruit is ripe!');
          this.render();
        } else {
          // Lightweight HUD clock/progress refresh without heavy re-renders
          this.updateLiveHudAndBars();
        }
      }
      if (this.saveAccum >= 12) {
        this.saveAccum = 0;
        saveGame(this.state);
      }
    }

    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  private updateLiveHudAndBars(): void {
    const clockEl = this.root.querySelector('#hud-clock-text');
    if (clockEl) {
      clockEl.textContent = formatTimeClock(this.state.timeOfDay);
    }
    if (this.screen === 'garden') {
      for (const bed of this.state.beds) {
        if (bed.state === 'growing') {
          const bar = this.root.querySelector(`[data-bed-bar="${bed.id}"]`) as HTMLElement | null;
          if (bar) bar.style.width = `${Math.round(bed.growthProgress * 100)}%`;
        }
      }
    }
  }

  private showToast(msg: string): void {
    window.clearTimeout(this.toastTimer);
    const existing = this.root.querySelector('.toast-banner');
    if (existing) existing.remove();
    const div = document.createElement('div');
    div.className = 'toast-banner';
    div.textContent = msg;
    this.root.appendChild(div);
    this.toastTimer = window.setTimeout(() => {
      div.remove();
    }, 2800);
  }

  private syncStoryUnlocks(silent = false): void {
    const newPages = checkAndUnlockJournalPages(this.state);
    const newLetters = checkAndDeliverMilestoneLetters(this.state);
    const newPolaroids = checkAndUnlockPolaroids(this.state);
    if (!silent) {
      if (newPages.length > 0) this.showToast(`📖 Journal Page ${newPages[0].pageNumber} unlocked!`);
      if (newLetters.length > 0) this.showToast(`💌 New letter from ${VILLAGERS[newLetters[0].from].name}!`);
      if (newPolaroids.length > 0) this.showToast(`📸 Polaroid unlocked: ${newPolaroids[0].title}!`);
    }
  }

  private applyStoryEffects(effects: StoryEffects): void {
    if (effects.coins) {
      this.state.coins += effects.coins;
      this.state.stats.totalCoinsEarned += effects.coins;
      this.state.stats.lifetimeCoinsEarned += effects.coins;
      this.state.dailyLedger.coinsEarned += effects.coins;
      this.audio.playCoin();
    }
    if (effects.compost) {
      this.state.compost += effects.compost;
    }
    if (effects.seeds) {
      for (const [cid, qty] of Object.entries(effects.seeds)) {
        if (qty > 0) {
          this.state.seeds[cid] = (this.state.seeds[cid] ?? 0) + qty;
          if (!this.state.discoveredCrops.includes(cid)) this.state.discoveredCrops.push(cid);
        }
      }
    }
    if (effects.hearts) {
      for (const [vid, amt] of Object.entries(effects.hearts)) {
        if (!amt) continue;
        const leveled = addVillagerXp(this.state, vid as VillagerId, amt);
        if (leveled) {
          this.audio.playHeartUp();
          void hapticSparkle();
          this.showToast(`♥ ${VILLAGERS[vid as VillagerId].name} reached Heart ${this.state.villagers[vid as VillagerId].hearts}!`);
        }
      }
    }
    if (effects.trait) {
      addPersonalityTrait(this.state, effects.trait, 1);
    }
    if (effects.flag) {
      if (effects.flag === 'request_walk_together') {
        this.state.walkingWithMei = true;
        this.showToast('Mei is walking with you! 💕');
      } else {
        this.state.storyFlags[effects.flag] = true;
      }
    }
    if (effects.weather) {
      this.state.weather = effects.weather;
      this.state.weatherTimer = 38;
    }
    this.syncStoryUnlocks();
    saveGame(this.state);
  }

  private playAnimaleseLine(speaker: Character2DId, line: string): void {
    const voiceId =
      speaker === 'mei' || speaker === 'barnaby' || speaker === 'sora' || speaker === 'kiki' || speaker === 'rowan'
        ? speaker
        : speaker === 'baker'
          ? 'barnaby'
          : speaker === 'beekeeper'
            ? 'mei'
            : 'sora';
    const sample = line.slice(0, 18);
    let i = 0;
    const step = () => {
      if (i >= sample.length) return;
      this.audio.playVoiceBlip(voiceId, sample[i], 'happy');
      i += 2;
      window.setTimeout(step, 70);
    };
    step();
  }

  private switchScreen(next: ScreenId): void {
    if (this.screen === next) return;
    void hapticTap();
    this.screen = next;
    this.activeVista = null;
    this.audio.playClick();
    this.render();
  }

  private startStoryDialogue(villagerId: VillagerId): void {
    this.vnActive = true;
    this.story.startVillagerConversation(villagerId, this.state, () => {
      this.vnActive = false;
      if (this.vnTimer) {
        window.clearInterval(this.vnTimer);
        this.vnTimer = null;
      }
      this.syncStoryUnlocks();
      saveGame(this.state);
      this.render();
    });
    this.startVnPolling();
  }

  private startVnPolling(): void {
    if (this.vnTimer) window.clearInterval(this.vnTimer);
    this.syncVnFromEngine();
    this.render();
    this.vnTimer = window.setInterval(() => {
      if (!this.story.isActive()) {
        this.vnActive = false;
        if (this.vnTimer) {
          window.clearInterval(this.vnTimer);
          this.vnTimer = null;
        }
        this.render();
        return;
      }
      const prevText = this.vnText;
      const prevChoices = this.vnChoices.length;
      this.syncVnFromEngine();
      if (this.vnText !== prevText || this.vnChoices.length !== prevChoices) {
        const textEl = this.root.querySelector('#vn-text-el');
        if (textEl) textEl.textContent = this.vnText;
        if (this.vnChoices.length !== prevChoices) this.render();
      }
    }, 60);
  }

  private syncVnFromEngine(): void {
    this.story.update(0.06);
    const view = this.story.getView();
    if (!view) return;
    this.vnSpeaker = view.speaker;
    this.vnExpr = view.expression;
    this.vnText = view.visibleText;
    this.vnChoices = view.choices.length > 0 ? view.choices.map((c, idx) => ({ label: c.label, idx })) : [];
    this.vnCanAdvance = view.canAdvance;
  }

  private openEndOfDayReceipt(completedLedger?: DailyLedger): void {
    const ledger = completedLedger ?? {
      ...this.state.dailyLedger,
      friendshipGained: { ...this.state.dailyLedger.friendshipGained },
    };
    const nextForecast = getNextDayForecast(this.state.season, this.state.totalDays + 1);
    this.pendingReceipt = {
      ledger,
      ordersServed: this.ordersServedToday,
      forecast: { label: nextForecast.label, icon: nextForecast.icon },
    };
    this.activeModal = 'receipt';
    this.audio.playHeartUp();
    saveGame(this.state);
    this.render();
  }

  private advanceToNextDay(): void {
    this.state.dayInSeason += 1;
    this.state.totalDays += 1;
    this.state.stats.daysPlayed += 1;
    this.state.timeOfDay = 0.04;
    if (this.state.dayInSeason > 7) {
      this.state.dayInSeason = 1;
      const order: GameState['season'][] = ['spring', 'summer', 'autumn', 'winter'];
      this.state.season = order[(order.indexOf(this.state.season) + 1) % 4];
      if (this.state.season === 'spring') this.state.year += 1;
    }
    const forecast = getNextDayForecast(this.state.season, this.state.totalDays);
    this.state.weather = forecast.weather;
    this.state.weatherTimer = 60;
    (['mei', 'barnaby', 'sora', 'kiki'] as const).forEach((vid) => {
      this.state.villagers[vid].talkedToday = false;
      this.state.villagers[vid].giftedToday = false;
    });
    this.state.foragedToday = [];
    this.state.market = rollDailyMarket(this.state);
    this.state.cropOfTheDay = rollCropOfTheDay(this.state);
    this.state.contracts = generateDailyContracts(this.state);
    if (!this.state.portContract || this.state.portContract.completed || this.state.totalDays > this.state.portContract.expiresDay) {
      this.state.portContract = generatePortBulkContract(this.state);
    }
    const letter = generateDailyLetter(this.state);
    if (letter) this.state.letters.unshift(letter);

    this.state.dailyLedger = createEmptyDailyLedger(this.state.year, this.state.season, this.state.dayInSeason);
    this.ordersServedToday = 0;
    this.pendingReceipt = null;
    this.activeModal = null;
    this.nextCustomer();
    this.syncStoryUnlocks(true);
    saveGame(this.state);
    this.showToast(`☀️ Good morning! ${seasonLabel(this.state.season)} Day ${this.state.dayInSeason}`);
    this.render();
  }

  private nextCustomer(): void {
    this.currentOrder = createNextCounterOrder(this.state, this.ordersServedToday);
    this.orderStatus = 'waiting';
    this.walkInAnim = true;
    this.lastServedReply = '';
    this.playAnimaleseLine(this.currentOrder.customerId, this.currentOrder.orderLine);
  }

  private deliverCraftedOrder(): void {
    const result = evaluateOrder(this.currentOrder, this.craft);
    const totalCoins = result.coins + result.tip;
    this.state.coins += totalCoins;
    this.state.stats.totalCoinsEarned += totalCoins;
    this.state.stats.lifetimeCoinsEarned += totalCoins;
    this.state.dailyLedger.coinsEarned += totalCoins;
    this.state.dailyLedger.cropsSold += Math.max(1, this.craft.items.length);
    this.ordersServedToday += 1;

    if (this.currentOrder.villagerId && result.heartXp > 0) {
      const leveled = addVillagerXp(this.state, this.currentOrder.villagerId, result.heartXp);
      if (leveled) {
        this.audio.playHeartUp();
        this.showToast(`♥ ${VILLAGERS[this.currentOrder.villagerId].name} reached Heart ${this.state.villagers[this.currentOrder.villagerId].hearts}!`);
      }
    }

    // Consume 1 crop from pantry/harvested if available (gentle cozy economy)
    for (const cid of this.craft.items) {
      if ((this.state.harvested[cid] ?? 0) > 0) {
        this.state.harvested[cid] -= 1;
      }
    }

    this.lastServedReply = `${result.reply} (+${result.coins}g${result.tip > 0 ? ` +${result.tip}g tip` : ''})`;
    this.lastServedExpr = result.reaction;
    this.orderStatus = 'served';
    this.craft = createEmptyCraft(this.currentOrder.kind);
    this.audio.playCoin();
    void hapticSparkle();
    this.syncStoryUnlocks();
    saveGame(this.state);
    this.screen = 'counter';
    this.showToast(result.perfect ? `✨ Perfect order! +${totalCoins}g` : `Order served! +${totalCoins}g`);
    this.render();
  }

  private interactGardenBed(bedId: number): void {
    const bed = this.state.beds.find((b) => b.id === bedId);
    if (!bed) return;

    if (bed.state === 'locked') {
      const unlockedCount = this.state.beds.filter((b) => b.state !== 'locked').length;
      const cost = getBedUnlockCost(unlockedCount, this.state);
      if (this.state.coins >= cost) {
        this.state.coins -= cost;
        bed.state = 'untilled';
        this.audio.playCoin();
        void hapticAction();
        this.showToast(`Unlocked new garden bed! (-${cost}g)`);
      } else {
        this.showToast(`Need ${cost}g to unlock this bed.`);
      }
      saveGame(this.state);
      this.render();
      return;
    }

    if (bed.state === 'overgrown') {
      bed.state = 'untilled';
      this.state.weeds += 1;
      this.state.compost += 1;
      this.state.stats.weedsCleared += 1;
      this.audio.playClick();
      void hapticAction();
      this.showToast('Cleared weeds! +1 Organic Compost');
      this.render();
      return;
    }

    if (bed.state === 'ready' && bed.cropId) {
      const crop = getCrop(bed.cropId);
      const qty = bed.fertility > 0.5 ? 2 : 1;
      this.state.harvested[bed.cropId] = (this.state.harvested[bed.cropId] ?? 0) + qty;
      this.state.stats.totalHarvests += qty;
      this.state.dailyLedger.cropsHarvested += qty;
      this.state.stats.cropsHarvestedById[bed.cropId] = (this.state.stats.cropsHarvestedById[bed.cropId] ?? 0) + qty;
      if (!this.state.discoveredCrops.includes(bed.cropId)) {
        this.state.discoveredCrops.push(bed.cropId);
      }
      bed.state = 'tilled';
      bed.cropId = null;
      bed.growthProgress = 0;
      bed.fertility = Math.max(0, bed.fertility - 0.5);
      this.audio.playHarvest();
      void hapticHarvest();
      this.showToast(`Harvested ${qty}× ${crop?.name ?? 'crop'}! ✨`);
      this.syncStoryUnlocks();
      saveGame(this.state);
      this.render();
      return;
    }

    const tool = this.state.selectedTool;
    if (tool === 'hoe' || (tool === 'smart' && bed.state === 'untilled')) {
      if (bed.state === 'untilled') {
        bed.state = 'tilled';
        this.audio.playClick();
        void hapticAction();
        this.render();
        return;
      }
    }

    if (tool === 'compost' && (bed.state === 'tilled' || bed.state === 'growing')) {
      if (this.state.compost > 0) {
        this.state.compost -= 1;
        bed.fertility = 1;
        this.audio.playClick();
        this.showToast('Added rich compost! Faster growth & bonus yield.');
        this.render();
      } else {
        this.showToast('Out of compost!');
      }
      return;
    }

    if (tool === 'water' || (tool === 'smart' && bed.state === 'growing' && bed.moisture < 0.8)) {
      if (bed.state === 'tilled' || bed.state === 'growing') {
        bed.moisture = 1;
        this.audio.playWater();
        void hapticTap();
        this.render();
        return;
      }
    }

    if (tool === 'plant' || (tool === 'smart' && bed.state === 'tilled')) {
      if (bed.state === 'tilled') {
        const seedId = this.state.selectedSeed || 'turnip';
        if ((this.state.seeds[seedId] ?? 0) <= 0) {
          const buyCost = getSeedBuyPrice(seedId, this.state);
          if (this.state.coins >= buyCost) {
            this.state.coins -= buyCost;
            this.state.seeds[seedId] = 1;
          } else {
            this.showToast(`Out of ${getCrop(seedId)?.name ?? seedId} seeds!`);
            return;
          }
        }
        this.state.seeds[seedId] -= 1;
        bed.state = 'growing';
        bed.cropId = seedId;
        bed.growthProgress = 0.06;
        bed.moisture = Math.max(bed.moisture, 0.45);
        this.audio.playClick();
        void hapticAction();

        // Check cozy hybrid pollination with adjacent beds
        const hybrid = rollHybridPollination(bed, this.state.beds, this.state.villagers.mei.hearts, this.state.beehives);
        if (hybrid && !this.state.discoveredCrops.includes(hybrid.hybridCropId)) {
          this.state.discoveredCrops.push(hybrid.hybridCropId);
          this.state.seeds[hybrid.hybridCropId] = (this.state.seeds[hybrid.hybridCropId] ?? 0) + 1;
          this.state.stats.hybridsDiscovered += 1;
          this.showToast(`✨ Hybrid discovered: ${getCrop(hybrid.hybridCropId)?.name ?? hybrid.hybridCropId}!`);
        }
        this.render();
      }
    }
  }

  private applyDragToMat(payload: DragPayload): void {
    if (payload.kind === 'soil') {
      this.craft.hasSoil = true;
      this.audio.playClick();
      this.showToast('Added rich potting soil!');
    } else if (payload.kind === 'water') {
      this.craft.watered = true;
      this.audio.playWater();
      this.showToast('Watered gently! 💧');
    } else if (payload.kind === 'honey') {
      this.craft.hasHoney = true;
      this.audio.playCoin();
      this.showToast('Drizzled golden honey! 🍯');
    } else if (payload.kind === 'ribbon') {
      this.craft.ribbonColor = payload.value;
      this.audio.playClick();
      this.showToast(`Wrapped with ${payload.label}!`);
    } else if (payload.kind === 'crop') {
      if (this.craft.items.length >= 3) this.craft.items.shift();
      this.craft.items.push(payload.value);
      this.audio.playClick();
    }
    void hapticTap();
    this.render();
  }

  private startDrag(e: PointerEvent, payload: DragPayload): void {
    this.activeDrag = payload;
    this.dragGhostEl?.remove();
    const ghost = document.createElement('div');
    ghost.className = 'drag-ghost';
    ghost.textContent = payload.label;
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
    document.body.appendChild(ghost);
    this.dragGhostEl = ghost;
  }

  private finishDrag(): void {
    if (!this.activeDrag) return;
    const payload = this.activeDrag;
    this.activeDrag = null;
    if (this.dragGhostEl) {
      const rect = this.dragGhostEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      this.dragGhostEl.remove();
      this.dragGhostEl = null;

      const mat = this.root.querySelector('#bench-mat-drop');
      if (mat) {
        const mr = mat.getBoundingClientRect();
        if (cx >= mr.left && cx <= mr.right && cy >= mr.top && cy <= mr.bottom) {
          this.applyDragToMat(payload);
        }
      }
    }
  }

  // ==========================================================
  // RENDERERS
  // ==========================================================
  private render(): void {
    const phase = getTimePhase(this.state.timeOfDay);
    const sky = getSkyPalette(phase, this.state.season, this.state.weather);

    const unreadLetters = this.state.letters.filter((l) => !l.read).length;
    const mei = this.state.villagers.mei;
    const meiPct = Math.round((mei.xp % 100));

    this.root.innerHTML = `
      <div class="gpgp-app">
        ${this.showTitle ? this.renderTitleScreen(sky) : ''}

        <!-- COMPACT ZERO-OVERLAP TOP HUD -->
        <header class="top-hud">
          <div class="hud-group">
            <div class="hud-pill">
              <span>${getSeasonEmoji(this.state.season)}</span>
              <span>Y${this.state.year} D${this.state.dayInSeason}</span>
              <span style="opacity:0.45">·</span>
              <span id="hud-clock-text">${formatTimeClock(this.state.timeOfDay)}</span>
            </div>
            <div class="hud-pill" title="${getWeatherLabel(this.state.weather)}">
              <span>${getWeatherEmoji(this.state.weather)}</span>
              <span>${getWeatherLabel(this.state.weather)}</span>
            </div>
          </div>

          <div class="hud-group">
            <button class="hud-pill heart" data-action="open-scrapbook" title="Mei's Heart & Scrapbook">
              <span>♥ ${mei.hearts}</span>
              <div class="hud-heart-bar"><div class="hud-heart-fill" style="width:${mei.hearts >= 10 ? 100 : meiPct}%"></div></div>
            </button>
            <div class="hud-pill coins">
              <span>🪙</span>
              <span>${this.state.coins}</span>
            </div>
            <button class="hud-icon-btn" data-action="open-journal" title="Journal & Mailbox">
              📖${unreadLetters > 0 ? '<span class="hud-dot"></span>' : ''}
            </button>
            <button class="hud-icon-btn" data-action="open-settings" title="Settings">⚙️</button>
          </div>
        </header>

        <!-- ACTIVE 2D SCREEN -->
        <main class="screen-stage">
          ${
            this.screen === 'counter'
              ? this.renderCounterScreen(sky)
              : this.screen === 'bench'
                ? this.renderBenchScreen()
                : this.screen === 'garden'
                  ? this.renderGardenScreen()
                  : this.renderMapScreen(sky)
          }
        </main>

        <!-- BOTTOM NAVIGATION DOCK -->
        <nav class="bottom-dock" aria-label="Game Screens">
          <button class="dock-tab ${this.screen === 'counter' ? 'active' : ''}" data-screen="counter">🏪 Counter</button>
          <button class="dock-tab ${this.screen === 'bench' ? 'active' : ''}" data-screen="bench">💐 Bench</button>
          <button class="dock-tab ${this.screen === 'garden' ? 'active' : ''}" data-screen="garden">🌿 Garden</button>
          <button class="dock-tab ${this.screen === 'map' ? 'active' : ''}" data-screen="map">🗺️ Valley</button>
          <button class="dock-end-day" data-action="end-day" title="Finish Day & View Ledger">🌙 End Day</button>
        </nav>

        ${this.activeModal ? this.renderModal() : ''}
        ${this.vnActive ? this.renderVnOverlay() : ''}
      </div>
    `;

    this.attachEvents();
  }

  private renderTitleScreen(sky: ReturnType<typeof getSkyPalette>): string {
    const canContinue = hasSaveData();
    return `
      <div class="title-screen">
        <svg class="title-bg-svg" viewBox="0 0 1200 680" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="tSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="${sky.top}"/>
              <stop offset="55%" stop-color="${sky.mid}"/>
              <stop offset="100%" stop-color="${sky.horizon}"/>
            </linearGradient>
          </defs>
          <rect width="1200" height="680" fill="url(#tSky)"/>
          <circle cx="960" cy="140" r="68" fill="#FFE692" stroke="#4A342E" stroke-width="4" opacity="0.92"/>
          <g style="animation:cloudDrift 28s linear infinite;">
            <path d="M90 150 Q110 110 155 120 Q180 86 228 110 Q270 110 275 150 Z" fill="#FFFDF6" stroke="#4A342E" stroke-width="3"/>
          </g>
          <path d="M-20 470 Q240 350 560 440 Q900 520 1240 390 L1240 700 L-20 700 Z" fill="${sky.hillFar}" stroke="#4A342E" stroke-width="4"/>
          <path d="M-20 540 Q320 420 700 510 Q1000 570 1240 460 L1240 700 L-20 700 Z" fill="${sky.hillMid}" stroke="#4A342E" stroke-width="4"/>
          <path d="M-20 600 Q440 520 820 590 Q1080 620 1240 560 L1240 700 L-20 700 Z" fill="${sky.hillNear}" stroke="#4A342E" stroke-width="4"/>
        </svg>
        <div class="title-content">
          <div class="title-card">
            <div class="title-badge">🌿 2D Illustrated Edition · Locked 60 FPS</div>
            <h1 class="title-logo">Sprout &amp; Soil</h1>
            <p class="title-subtitle">
              Tend your sunlit garden, craft bouquets &amp; herbal teas at the cozy counter, and fall in love beneath the Ancient Heart-Tree.
            </p>
            <div class="title-actions">
              ${
                canContinue
                  ? `<button class="btn-gpgp primary" data-action="continue-game">▶ Continue (Y${this.state.year} · ${seasonLabel(this.state.season)} D${this.state.dayInSeason})</button>`
                  : ''
              }
              <button class="btn-gpgp ${canContinue ? 'warm' : 'primary'}" data-action="new-game">🌱 Start New Game</button>
              <button class="btn-gpgp" data-action="open-settings">⚙️ Settings</button>
            </div>
          </div>
          <div class="title-hero-chars">
            ${renderCharacter2DSvg('rowan', 'happy', { outfitId: this.state.coupleOutfit })}
            ${renderCharacter2DSvg('mei', 'blush', { outfitId: this.state.coupleOutfit })}
          </div>
        </div>
      </div>
    `;
  }

  private renderPanoramicWindowSvg(sky: ReturnType<typeof getSkyPalette>): string {
    return `
      <svg class="window-scene-svg" viewBox="0 0 1000 340" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="winSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${sky.top}"/>
            <stop offset="56%" stop-color="${sky.mid}"/>
            <stop offset="100%" stop-color="${sky.horizon}"/>
          </linearGradient>
        </defs>
        <rect width="1000" height="340" fill="url(#winSky)"/>

        <!-- Stars at night -->
        <g opacity="${sky.starsOpacity}">
          <circle cx="110" cy="54" r="2.5" fill="#FFF9DC"/>
          <circle cx="240" cy="36" r="2" fill="#FFF9DC"/>
          <circle cx="380" cy="70" r="2.8" fill="#FFF9DC"/>
          <circle cx="520" cy="30" r="2" fill="#FFF9DC"/>
          <circle cx="670" cy="60" r="2.5" fill="#FFF9DC"/>
          <circle cx="830" cy="40" r="3" fill="#FFF9DC"/>
          <circle cx="920" cy="76" r="2" fill="#FFF9DC"/>
        </g>

        <!-- Sun / Moon -->
        <circle cx="810" cy="88" r="36" fill="${sky.celestial}" stroke="#4A342E" stroke-width="3" opacity="${sky.sunOpacity}"/>
        <g opacity="${sky.moonOpacity}">
          <circle cx="810" cy="84" r="28" fill="#FFF5CC" stroke="#4A342E" stroke-width="3"/>
          <circle cx="822" cy="76" r="22" fill="${sky.top}"/>
        </g>

        <!-- Drifting painted clouds -->
        <g style="animation:cloudDrift 32s linear infinite;">
          <path d="M20 92 Q42 58 84 68 Q106 42 146 62 Q178 62 184 92 Z" fill="${sky.cloud}" stroke="#4A342E" stroke-width="2.5"/>
        </g>
        <g style="animation:cloudDrift 44s linear infinite; animation-delay:-18s;">
          <path d="M20 128 Q38 102 72 110 Q90 88 124 104 Q152 104 158 128 Z" fill="${sky.cloud}" stroke="#4A342E" stroke-width="2.3" opacity="0.9"/>
        </g>

        <!-- Rolling Oakhaven Hills -->
        <path d="M-10 250 Q210 155 480 225 Q760 285 1020 190 L1020 350 L-10 350 Z" fill="${sky.hillFar}" stroke="#4A342E" stroke-width="3"/>
        <path d="M-10 280 Q280 210 590 265 Q820 300 1020 245 L1020 350 L-10 350 Z" fill="${sky.hillMid}" stroke="#4A342E" stroke-width="3"/>

        <!-- Distant swaying storybook trees -->
        <g style="transform-origin:160px 270px; animation:treeSway 5s ease-in-out infinite;">
          <rect x="152" y="218" width="16" height="52" rx="4" fill="#8B5A38" stroke="#4A342E" stroke-width="2.5"/>
          <circle cx="160" cy="196" r="32" fill="#6AA861" stroke="#4A342E" stroke-width="2.8"/>
        </g>
        <g style="transform-origin:870px 268px; animation:treeSway 6s ease-in-out infinite; animation-delay:-2s;">
          <rect x="862" y="216" width="16" height="54" rx="4" fill="#8B5A38" stroke="#4A342E" stroke-width="2.5"/>
          <circle cx="870" cy="194" r="34" fill="#7DB56D" stroke="#4A342E" stroke-width="2.8"/>
        </g>

        <!-- Passing townsfolk silhouette strolling past the window -->
        <g style="animation:walkerPass 24s linear infinite; opacity:0.55;">
          <circle cx="0" cy="272" r="9" fill="#4A342E"/>
          <path d="M-10 284 Q0 278 10 284 L12 312 L-12 312 Z" fill="#4A342E"/>
        </g>

        <!-- Near meadow strip -->
        <path d="M-10 310 Q320 286 680 304 Q880 312 1020 296 L1020 350 L-10 350 Z" fill="${sky.hillNear}" stroke="#4A342E" stroke-width="3"/>
      </svg>
    `;
  }

  private renderWeatherParticles(): string {
    if (this.state.weather === 'rain' || this.state.weather === 'drizzle') {
      const count = this.state.weather === 'rain' ? 22 : 12;
      return Array.from({ length: count })
        .map((_, i) => `<span class="raindrop" style="left:${(i * 4.8 + 2) % 98}%;animation-delay:${-(i * 0.17).toFixed(2)}s;animation-duration:${this.state.weather === 'rain' ? '0.68s' : '1.05s'};"></span>`)
        .join('');
    }
    if (this.state.season === 'spring' || this.state.weather === 'breezy') {
      return Array.from({ length: 10 })
        .map((_, i) => `<span class="petal" style="left:${(i * 10 + 4) % 96}%;animation-delay:${-(i * 0.7).toFixed(2)}s;background:${this.state.season === 'autumn' ? '#EBA263' : '#F9CBD4'};"></span>`)
        .join('');
    }
    return '';
  }

  private renderCounterScreen(sky: ReturnType<typeof getSkyPalette>): string {
    const order = this.currentOrder;
    const displayExpr = this.orderStatus === 'served' ? this.lastServedExpr : order.expression;
    const displayText =
      this.orderStatus === 'served'
        ? this.lastServedReply
        : `${order.greeting} ${order.orderLine}`;

    return `
      <section class="counter-screen">
        <div class="window-wall">
          <div class="panoramic-window">
            ${this.renderPanoramicWindowSvg(sky)}
            <div class="window-mullion-v"></div>
            <div class="window-weather-layer">${this.renderWeatherParticles()}</div>

            <!-- GPGP Speech Bubble -->
            <div class="gpgp-speech-wrap">
              <div class="gpgp-speech-bubble">
                <div class="speech-header">
                  <span class="speech-name">
                    ${order.customerId === 'mei' ? '💕 ' : ''}${order.title}
                  </span>
                  <span class="speech-kind-chip">${order.kind}</span>
                </div>
                <p class="speech-text">${displayText}</p>
                <div class="speech-actions">
                  ${
                    this.orderStatus === 'served'
                      ? `<button class="btn-gpgp primary small" data-action="next-customer">Next Visitor →</button>`
                      : `<button class="btn-gpgp primary small" data-action="go-bench">Craft at Bench 💐</button>`
                  }
                  ${
                    order.villagerId
                      ? `<button class="btn-gpgp berry small" data-action="talk-villager" data-vid="${order.villagerId}">💬 Chat${order.villagerId === 'mei' ? ' / Romance' : ''}</button>`
                      : ''
                  }
                </div>
              </div>
            </div>

            <!-- Visiting Customer -->
            <div class="counter-customer-slot ${this.walkInAnim ? 'walk-in' : ''}" data-action="customer-tap">
              ${renderCharacter2DSvg(order.customerId, displayExpr, {
                outfitId: order.customerId === 'mei' ? this.state.coupleOutfit : undefined,
              })}
            </div>
          </div>
        </div>

        <!-- Foreground Wooden Counter with Interactive Props -->
        <div class="counter-desk">
          <div class="desk-props">
            <button class="desk-prop-btn" data-action="open-notepad">
              <span class="prop-emoji">📝</span>
              <span>Notepad</span>
            </button>
            <button class="desk-prop-btn bell ${this.bellRinging ? 'ringing' : ''}" data-action="ring-bell">
              <span class="prop-emoji">🔔</span>
              <span>Call Bell</span>
            </button>
          </div>
          <div style="text-align:center;color:#FFF8EB;font-weight:900;font-size:0.84rem;text-shadow:0 2px 0 rgba(74,52,46,0.5);">
            Orders Served Today: ${this.ordersServedToday}
          </div>
          <div class="desk-props">
            <button class="desk-prop-btn coin-jar" data-action="tap-jar">
              <span class="prop-emoji">🫙</span>
              <span>${this.state.coins}g Jar</span>
            </button>
            <button class="desk-prop-btn vase" data-action="tap-vase">
              <span class="prop-emoji">🌷</span>
              <span>Mei’s Vase</span>
            </button>
          </div>
        </div>
      </section>
    `;
  }

  private renderBenchScreen(): string {
    const order = this.currentOrder;
    const wantedNames = order.requestedCrops.map((id) => getCrop(id)?.name ?? id).join(' + ');
    const previewHtml =
      this.craft.mode === 'bouquet'
        ? renderBouquetSvg(this.craft.items, this.craft.ribbonColor, 138)
        : this.craft.mode === 'potted'
          ? renderPottedPlantSvg(this.craft.items[0] ?? null, this.craft.hasSoil, this.craft.watered, 138)
          : renderTeaCupSvg(this.craft.items[0] ?? null, this.craft.hasHoney, 138);

    return `
      <section class="bench-screen">
        <div class="bench-top-bar">
          <div class="bench-order-slip">
            📋 <strong>${order.kind.toUpperCase()}</strong>: ${wantedNames}
            ${order.requestedRibbon ? ` · ribbon` : ''}
            ${order.requiresSoil ? ` · soil + water` : ''}
            ${order.requiresHoney ? ` · honey` : ''}
          </div>
          <div class="bench-mode-tabs">
            ${(['bouquet', 'potted', 'tea'] as OrderKind[])
              .map(
                (m) => `<button class="bench-mode-btn ${this.craft.mode === m ? 'active' : ''}" data-craft-mode="${m}">
                  ${m === 'bouquet' ? '💐 Bouquet' : m === 'potted' ? '🪴 Pot' : '🍵 Tea'}
                </button>`
              )
              .join('')}
          </div>
        </div>

        <div class="bench-workspace">
          <!-- Ingredient Trays (Tap or Drag) -->
          <div class="bench-trays">
            <div class="tray-section-label">Soil, Water &amp; Honey</div>
            <div class="tray-grid">
              <button class="tray-item" data-drag-kind="soil" data-drag-val="soil" data-drag-label="Soil">
                <span>🟫</span><span>Soil</span>
              </button>
              <button class="tray-item" data-drag-kind="water" data-drag-val="water" data-drag-label="Water">
                <span>💧</span><span>Water</span>
              </button>
              <button class="tray-item" data-drag-kind="honey" data-drag-val="honey" data-drag-label="Honey">
                <span>🍯</span><span>Honey</span>
              </button>
              <button class="tray-item" data-action="clear-craft">
                <span>🧹</span><span>Clear</span>
              </button>
            </div>

            <div class="tray-section-label">Flowers, Herbs &amp; Crops</div>
            <div class="tray-grid">
              ${BENCH_CROPS.map((cid) => {
                const c = getCrop(cid);
                const qty = this.state.harvested[cid] ?? 0;
                const shortName =
                  cid === 'strawberry'
                    ? 'Strawberry'
                    : cid === 'blueberry'
                      ? 'Blueberry'
                      : cid === 'sunflower'
                        ? 'Sunflower'
                        : (c?.name ?? cid).split(' ').slice(-1)[0];
                return `
                  <button class="tray-item" data-drag-kind="crop" data-drag-val="${cid}" data-drag-label="${c?.name ?? cid}">
                    ${renderCropSvg(cid, 32)}
                    <span>${shortName} (${qty})</span>
                  </button>
                `;
              }).join('')}
            </div>

            <div class="tray-section-label">Wrapping Ribbons</div>
            <div class="tray-grid">
              ${RIBBON_OPTIONS.map(
                (r) => `
                  <button class="tray-item ${this.craft.ribbonColor === r.color ? 'active' : ''}" data-drag-kind="ribbon" data-drag-val="${r.color}" data-drag-label="${r.name}">
                    <span class="tray-ribbon-swatch" style="background:${r.color}"></span>
                    <span>${r.name.split(' ')[0]}</span>
                  </button>
                `
              ).join('')}
            </div>
          </div>

          <!-- Center Wrapping / Potting Mat -->
          <div class="bench-mat-area" id="bench-mat-drop">
            <div style="font-size:0.74rem;font-weight:900;color:var(--ink-soft);margin-bottom:4px;">
              TAP OR DRAG INGREDIENTS ONTO THE MAT
            </div>
            <div class="bench-craft-preview">${previewHtml}</div>
            <div class="bench-craft-tags">
              ${this.craft.hasSoil ? '<span class="bench-tag">🟫 Soil</span>' : ''}
              ${this.craft.watered ? '<span class="bench-tag">💧 Watered</span>' : ''}
              ${this.craft.hasHoney ? '<span class="bench-tag">🍯 Honey</span>' : ''}
              ${this.craft.items.map((id) => `<span class="bench-tag">${getCrop(id)?.name ?? id}</span>`).join('')}
              ${this.craft.items.length === 0 && !this.craft.hasSoil ? '<span class="bench-tag" style="opacity:0.65;">Mat is empty</span>' : ''}
            </div>
          </div>

          <!-- Right Delivery Box -->
          <div class="bench-delivery-box">
            <div style="font-size:2.2rem;">📦</div>
            <div style="font-size:0.78rem;font-weight:900;">Deliver to<br/>${this.currentOrder.customerId === 'mei' ? 'Mei 💕' : this.currentOrder.title.split(' ')[0]}</div>
            <button class="delivery-crate-btn" data-action="deliver-order" ${this.craft.items.length === 0 ? 'disabled' : ''}>
              Serve Order →
            </button>
          </div>
        </div>
      </section>
    `;
  }

  private renderGardenScreen(): string {
    const tools: { id: ToolId; icon: string; label: string }[] = [
      { id: 'smart', icon: '✨', label: 'Smart' },
      { id: 'hoe', icon: '⛏️', label: 'Till' },
      { id: 'plant', icon: '🌱', label: 'Plant' },
      { id: 'water', icon: '💧', label: 'Water' },
      { id: 'compost', icon: '🍂', label: `Compost (${this.state.compost})` },
    ];
    const quickSeeds = ['turnip', 'carrot', 'strawberry', 'sunflower', 'lavender'];
    const readyCount = this.state.beds.filter((b) => b.state === 'ready').length;

    return `
      <section class="garden-screen">
        <div class="garden-toolbar">
          <div class="garden-tools">
            ${tools
              .map(
                (t) => `<button class="tool-btn ${this.state.selectedTool === t.id ? 'active' : ''}" data-tool="${t.id}">${t.icon} ${t.label}</button>`
              )
              .join('')}
          </div>
          <div class="seed-bar">
            ${quickSeeds
              .map((sid) => {
                const c = getCrop(sid);
                const qty = this.state.seeds[sid] ?? 0;
                return `<button class="tool-btn ${this.state.selectedSeed === sid ? 'active' : ''}" data-seed="${sid}">
                  ${c?.name.split(' ').slice(-1)[0]} (${qty})
                </button>`;
              })
              .join('')}
          </div>
        </div>

        <div class="garden-layout">
          <div class="garden-beds-panel">
            ${this.state.beds
              .slice(0, 16)
              .map((bed) => {
                const isWet = bed.moisture > 0.35 && (bed.state === 'growing' || bed.state === 'tilled');
                const unlockedCount = this.state.beds.filter((b) => b.state !== 'locked').length;
                const unlockCost = getBedUnlockCost(unlockedCount, this.state);
                return `
                  <div class="garden-bed ${bed.state} ${isWet ? 'wet' : ''} ${bed.inGreenhouse && this.state.greenhouseUnlocked ? 'greenhouse' : ''}" data-bed-id="${bed.id}">
                    ${
                      bed.state === 'locked'
                        ? `<span class="bed-label dark">🔒 ${unlockCost}g</span>`
                        : bed.state === 'overgrown'
                          ? `${renderGardenBedPlantSvg('overgrown', null, 0)}<span class="bed-label">Tap to clear</span>`
                          : bed.state === 'untilled'
                            ? `<span class="bed-label">Tap to till</span>`
                            : bed.state === 'tilled'
                              ? `<span class="bed-label">${isWet ? '💧 Tilled' : 'Plant seed'}</span>`
                              : `${renderGardenBedPlantSvg(bed.state, bed.cropId, bed.growthProgress)}
                                 ${
                                   bed.state === 'growing'
                                     ? `<div class="bed-progress"><span data-bed-bar="${bed.id}" style="width:${Math.round(bed.growthProgress * 100)}%"></span></div>`
                                     : `<span class="bed-label">Tap!</span>`
                                 }`
                    }
                  </div>
                `;
              })
              .join('')}
          </div>

          <aside class="garden-side-panel">
            <div class="garden-widget">
              <h4>🏡 Courtyard</h4>
              <div class="orchard-row"><span>Ready Crops</span><strong>${readyCount}</strong></div>
              <div class="orchard-row"><span>Greenhouse</span><strong>${this.state.greenhouseUnlocked ? 'Built ✓' : `${getGreenhouseCost(this.state)}g`}</strong></div>
              ${
                !this.state.greenhouseUnlocked
                  ? `<button class="btn-gpgp small primary" data-action="buy-greenhouse">Build Greenhouse</button>`
                  : ''
              }
            </div>
            <div class="garden-widget">
              <h4>🐝 Beehive &amp; Honey</h4>
              <div class="orchard-row"><span>Hives</span><strong>${this.state.beehives} / 2</strong></div>
              ${
                this.state.beehives < 2
                  ? `<button class="btn-gpgp small warm" data-action="buy-beehive">Add Hive (${getBeehiveCost(this.state.beehives, this.state)}g)</button>`
                  : ''
              }
              ${
                this.state.beehiveReady.some(Boolean)
                  ? `<button class="btn-gpgp small primary" data-action="harvest-honey">Harvest Honey 🍯</button>`
                  : `<span style="font-size:0.7rem;color:var(--ink-soft);">Bees are gathering nectar...</span>`
              }
            </div>
            <div class="garden-widget">
              <h4>🍎 Orchard Trees</h4>
              ${this.state.orchard
                .map(
                  (slot) => `<div class="orchard-row">
                    <span>${slot.species ? slot.species : `Slot ${slot.id + 1}`}</span>
                    ${
                      slot.fruitReady
                        ? `<button class="btn-gpgp small warm" data-harvest-tree="${slot.id}">Pick!</button>`
                        : slot.species
                          ? `<span>${Math.round(slot.growthProgress * 100)}%</span>`
                          : `<button class="btn-gpgp small" data-plant-tree="${slot.id}">Plant</button>`
                    }
                  </div>`
                )
                .join('')}
            </div>
          </aside>
        </div>
      </section>
    `;
  }

  private renderMapScreen(sky: ReturnType<typeof getSkyPalette>): string {
    const heartBloomed = this.state.villagers.mei.chapter >= 3 || this.state.villagers.mei.hearts >= 4;
    return `
      <section class="map-screen">
        <div class="map-floating-bar">
          <div class="hud-pill">🗺️ Oakhaven Valley Map</div>
          <button class="btn-gpgp small ${this.state.walkingWithMei ? 'berry' : 'warm'}" data-action="toggle-walk">
            ${this.state.walkingWithMei ? '💕 Walking with Mei' : 'Walk with Mei'}
          </button>
        </div>

        <svg class="valley-map-svg" viewBox="0 0 1000 540" preserveAspectRatio="xMidYMid slice">
          <rect width="1000" height="540" fill="#B7DBA6"/>
          <!-- River & Stone Bridge -->
          <path d="M-20 340 Q260 300 480 350 Q740 410 1020 310 L1020 390 Q740 490 480 420 Q260 370 -20 410 Z" fill="#82BEDF" stroke="#4A342E" stroke-width="4"/>
          <!-- Winding cobblestone paths -->
          <path d="M180 280 Q340 240 500 260 Q680 280 810 210" fill="none" stroke="#EDE0C2" stroke-width="34" stroke-linecap="round"/>
          <path d="M500 260 Q500 175 510 120" fill="none" stroke="#EDE0C2" stroke-width="26" stroke-linecap="round"/>
          <path d="M500 260 L500 410" fill="none" stroke="#EDE0C2" stroke-width="26" stroke-linecap="round"/>
          <!-- Stone Bridge -->
          <rect x="462" y="324" width="76" height="84" rx="14" fill="#D5C8B5" stroke="#4A342E" stroke-width="3.5"/>

          <!-- Nodes -->
          <g class="map-node" data-action="go-counter">
            <circle cx="180" cy="276" r="34" fill="#E89A6F" stroke="#4A342E" stroke-width="3.5"/>
            <text x="180" y="284" text-anchor="middle" font-size="26">🏡</text>
            <rect class="map-node-pill" x="98" y="316" width="164" height="30" rx="15"/>
            <text x="180" y="336" text-anchor="middle" font-size="13" font-weight="900" fill="#4A342E">Rowan’s Homestead</text>
          </g>

          <g class="map-node" data-vista="heart_tree">
            <circle cx="510" cy="112" r="40" fill="${heartBloomed ? '#F6B8C8' : '#96C48A'}" stroke="#4A342E" stroke-width="3.5"/>
            <text x="510" y="122" text-anchor="middle" font-size="30">${heartBloomed ? '🌸' : '🌳'}</text>
            <rect class="map-node-pill" x="424" y="158" width="172" height="30" rx="15"/>
            <text x="510" y="178" text-anchor="middle" font-size="13" font-weight="900" fill="#4A342E">Ancient Heart-Tree</text>
          </g>

          <g class="map-node" data-vista="market">
            <circle cx="810" cy="206" r="34" fill="#7D96D1" stroke="#4A342E" stroke-width="3.5"/>
            <text x="810" y="214" text-anchor="middle" font-size="26">🎪</text>
            <rect class="map-node-pill" x="734" y="246" width="152" height="30" rx="15"/>
            <text x="810" y="266" text-anchor="middle" font-size="13" font-weight="900" fill="#4A342E">Sora’s Market</text>
          </g>

          <g class="map-node" data-vista="workshop">
            <circle cx="240" cy="130" r="32" fill="#D48B57" stroke="#4A342E" stroke-width="3.5"/>
            <text x="240" y="138" text-anchor="middle" font-size="24">🔨</text>
            <rect class="map-node-pill" x="150" y="168" width="180" height="30" rx="15"/>
            <text x="240" y="188" text-anchor="middle" font-size="13" font-weight="900" fill="#4A342E">Barnaby’s Workshop</text>
          </g>

          <g class="map-node" data-vista="bridge">
            <circle cx="500" cy="364" r="24" fill="#F2E4C8" stroke="#4A342E" stroke-width="3"/>
            <text x="500" y="371" text-anchor="middle" font-size="20">🌉</text>
            <rect class="map-node-pill" x="434" y="396" width="132" height="28" rx="14"/>
            <text x="500" y="414" text-anchor="middle" font-size="12" font-weight="900" fill="#4A342E">Stone Bridge</text>
          </g>

          <g class="map-node" data-vista="port">
            <circle cx="820" cy="430" r="32" fill="#82BDD9" stroke="#4A342E" stroke-width="3.5"/>
            <text x="820" y="438" text-anchor="middle" font-size="25">⛵</text>
            <rect class="map-node-pill" x="748" y="468" width="144" height="30" rx="15"/>
            <text x="820" y="488" text-anchor="middle" font-size="13" font-weight="900" fill="#4A342E">Delivery Port</text>
          </g>
        </svg>

        ${this.activeVista ? this.renderVistaOverlay(this.activeVista, sky) : ''}
      </section>
    `;
  }

  private renderVistaOverlay(vista: VistaId, sky: ReturnType<typeof getSkyPalette>): string {
    const isRain = this.state.weather === 'rain' || this.state.weather === 'drizzle';
    const meta: Record<VistaId, { title: string; desc: string; npc?: VillagerId; cta?: string }> = {
      heart_tree: {
        title: this.state.villagers.mei.chapter >= 3 ? '🌸 Ancient Heart-Tree (Blooming!)' : '🌳 Ancient Heart-Tree',
        desc:
          this.state.villagers.mei.chapter >= 3
            ? 'Soft petals glow across the pond as the Heart-Tree awakens alongside your bond with Mei.'
            : 'The grand old tree whispers quietly above the pond, waiting for new roots and kindness.',
        npc: 'mei',
        cta: 'Stargaze with Mei ✨',
      },
      market: {
        title: '🎪 Sora’s Market Square',
        desc: `Today's 2× Crop of the Day: ${getCrop(this.state.cropOfTheDay)?.name ?? 'Turnip'}!`,
        npc: 'sora',
        cta: 'Sell All Crops 💰',
      },
      workshop: {
        title: '🔨 Barnaby’s Timber Workshop',
        desc: `Watering Can Lv.${this.state.wateringCanLevel} · Next upgrade: ${getWateringCanCost(this.state.wateringCanLevel, this.state)}g`,
        npc: 'barnaby',
        cta: 'Upgrade Can 💧',
      },
      bridge: {
        title: '🌉 The Old Stone Bridge',
        desc: isRain ? 'Raindrops ripple softly across the brook below.' : 'Sunlight glints on the clear waters of Cloverhollow.',
      },
      port: {
        title: '⛵ Oakhaven Delivery Port',
        desc: this.state.portContract && !this.state.portContract.completed
          ? `Contract: ${this.state.portContract.qty}× ${getCrop(this.state.portContract.cropId)?.name ?? 'crop'} for ${this.state.portContract.rewardCoins}g`
          : 'All harbor crates shipped! New charter arrives tomorrow.',
        cta: 'Ship Bulk Crate 📦',
      },
    };
    const m = meta[vista];

    return `
      <div class="vista-overlay">
        <div class="vista-scene">
          ${this.renderPanoramicWindowSvg(sky)}
          <div class="window-weather-layer">${this.renderWeatherParticles()}</div>
          <div class="vista-walk-pair">
            ${this.state.walkingWithMei && isRain ? '<div class="vista-umbrella">☂️</div>' : ''}
            ${renderCharacter2DSvg('rowan', 'happy', { outfitId: this.state.coupleOutfit })}
            ${
              this.state.walkingWithMei
                ? renderCharacter2DSvg('mei', isRain ? 'blush' : 'warm', { outfitId: this.state.coupleOutfit })
                : m.npc
                  ? renderCharacter2DSvg(m.npc, 'happy')
                  : ''
            }
          </div>
        </div>
        <div class="vista-footer">
          <div>
            <strong style="font-family:var(--font-display);font-size:1.15rem;">${m.title}</strong>
            <div style="font-size:0.84rem;font-weight:700;color:var(--ink-soft);">${m.desc}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${m.npc ? `<button class="btn-gpgp small berry" data-action="talk-villager" data-vid="${m.npc}">💬 Talk</button>` : ''}
            ${m.cta ? `<button class="btn-gpgp small primary" data-vista-action="${vista}">${m.cta}</button>` : ''}
            <button class="btn-gpgp small" data-action="close-vista">← Back to Map</button>
          </div>
        </div>
      </div>
    `;
  }

  private renderModal(): string {
    if (this.activeModal === 'receipt' && this.pendingReceipt) {
      const r = this.pendingReceipt;
      return `
        <div class="modal-backdrop">
          <div class="receipt-card">
            <h2 class="receipt-title">Daily Ledger</h2>
            <p class="receipt-sub">${r.ledger.dayStamp}</p>
            <div class="receipt-row"><span>Orders Served</span><span>${r.ordersServed}</span></div>
            <div class="receipt-row"><span>Crops Harvested</span><span>${r.ledger.cropsHarvested}</span></div>
            <div class="receipt-row"><span>Crops Sold</span><span>${r.ledger.cropsSold}</span></div>
            <div class="receipt-row"><span>Mei’s Affection</span><span>♥ ${this.state.villagers.mei.hearts} (+${r.ledger.friendshipGained.mei ?? 0} XP)</span></div>
            <div class="receipt-row"><span>Tomorrow’s Weather</span><span>${r.forecast.icon} ${r.forecast.label}</span></div>
            <div class="receipt-row total"><span>Coins Earned</span><span>🪙 +${r.ledger.coinsEarned}g</span></div>
            <div style="margin-top:16px;text-align:center;">
              <button class="btn-gpgp primary" style="width:100%;" data-action="next-day">Start Next Day ☀️</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'notepad') {
      const o = this.currentOrder;
      return `
        <div class="modal-backdrop" data-action="close-modal">
          <div class="modal-card" style="max-width:440px;">
            <div class="modal-header">
              <h2>📝 Order Notepad</h2>
              <button class="btn-gpgp small" data-action="close-modal">Close</button>
            </div>
            <p style="font-weight:800;margin:0 0 8px;">${o.title}</p>
            <p style="margin:0 0 12px;color:var(--ink-soft);font-weight:700;">"${o.orderLine}"</p>
            <div class="receipt-row"><span>Type</span><strong style="text-transform:uppercase;">${o.kind}</strong></div>
            <div class="receipt-row"><span>Requested</span><strong>${o.requestedCrops.map((id) => getCrop(id)?.name ?? id).join(', ')}</strong></div>
            <div class="receipt-row"><span>Reward</span><strong>🪙 ${o.rewardCoins}g + up to ${o.tipMax}g tip</strong></div>
            <div style="margin-top:14px;display:flex;gap:8px;justify-content:flex-end;">
              <button class="btn-gpgp primary small" data-action="go-bench">Go to Bench 💐</button>
            </div>
          </div>
        </div>
      `;
    }

    if (this.activeModal === 'settings') {
      return `
        <div class="modal-backdrop" data-action="close-modal">
          <div class="modal-card" style="max-width:480px;">
            <div class="modal-header">
              <h2>⚙️ Settings &amp; Saves</h2>
              <button class="btn-gpgp small" data-action="close-modal">Close</button>
            </div>
            <div style="display:flex;flex-direction:column;gap:10px;">
              <button class="btn-gpgp" data-action="toggle-music">🎵 Ambient Music: ${this.state.settings.musicEnabled ? 'ON' : 'OFF'}</button>
              <button class="btn-gpgp" data-action="toggle-sfx">🔊 SFX &amp; Animalese Voices: ${this.state.settings.sfxEnabled ? 'ON' : 'OFF'}</button>
              <button class="btn-gpgp" data-action="toggle-haptics">📳 Haptics: ${this.state.settings.hapticsEnabled ? 'ON' : 'OFF'}</button>
              <button class="btn-gpgp warm" data-action="cycle-speed">⏱️ Day Pace: ${this.state.settings.timeSpeed.toUpperCase()}</button>
              <div style="display:flex;gap:8px;margin-top:6px;">
                <button class="btn-gpgp small" style="flex:1;" data-action="export-save">💾 Export Save</button>
                <button class="btn-gpgp small" style="flex:1;" data-action="import-save">📂 Import Save</button>
              </div>
              <button class="btn-gpgp small terra" data-action="reset-save">🗑️ Reset Save Data</button>
            </div>
          </div>
        </div>
      `;
    }

    // Journal & Mailbox Modal
    const unread = this.state.letters.filter((l) => !l.read).length;
    const dominant = getDominantTrait(this.state);
    return `
      <div class="modal-backdrop" data-action="close-modal">
        <div class="modal-card">
          <div class="modal-header">
            <h2>📖 Journal &amp; Mailbox</h2>
            <button class="btn-gpgp small" data-action="close-modal">Close</button>
          </div>
          <div style="display:flex;gap:6px;margin-bottom:12px;">
            <button class="btn-gpgp small ${this.journalTab === 'pages' ? 'warm' : ''}" data-jtab="pages">Journal Pages</button>
            <button class="btn-gpgp small ${this.journalTab === 'letters' ? 'warm' : ''}" data-jtab="letters">Mailbox ${unread > 0 ? `(${unread})` : ''}</button>
            <button class="btn-gpgp small ${this.journalTab === 'story' ? 'warm' : ''}" data-jtab="story">Mei &amp; Traits</button>
          </div>
          ${
            this.journalTab === 'pages'
              ? `<div style="display:flex;flex-direction:column;gap:8px;">
                  ${GRANDMOTHER_JOURNAL_PAGES.map((p) => {
                    const unlocked = this.state.unlockedJournalPages.includes(p.id) || p.isUnlocked(this.state);
                    return `<div class="garden-widget">
                      <h4>Page ${p.pageNumber}: ${unlocked ? p.title : 'Locked'}</h4>
                      <p style="margin:0;font-size:0.82rem;color:var(--ink-soft);font-weight:700;">${unlocked ? p.body : p.hint}</p>
                    </div>`;
                  }).join('')}
                </div>`
              : this.journalTab === 'letters'
                ? `<div style="display:flex;flex-direction:column;gap:8px;">
                    ${
                      this.state.letters.length === 0
                        ? `<p style="color:var(--ink-soft);font-weight:700;">No letters yet — check back tomorrow morning!</p>`
                        : this.state.letters
                            .slice(0, 8)
                            .map(
                              (l) => `<div class="garden-widget">
                                <h4>💌 ${l.subject} · from ${VILLAGERS[l.from].name}</h4>
                                <p style="margin:0;font-size:0.82rem;font-weight:700;">${l.body}</p>
                                ${
                                  !l.read
                                    ? `<button class="btn-gpgp small primary" data-read-letter="${l.id}">Mark Read</button>`
                                    : ''
                                }
                              </div>`
                            )
                            .join('')
                    }
                  </div>`
                : `<div class="garden-widget">
                    <h4>💕 Rowan &amp; Mei Story</h4>
                    <div class="orchard-row"><span>Heart Level</span><strong>♥ ${this.state.villagers.mei.hearts} / 10</strong></div>
                    <div class="orchard-row"><span>Chapter Progress</span><strong>Ch. ${this.state.villagers.mei.chapter} / 6</strong></div>
                    <div class="orchard-row"><span>Personality</span><strong>Shy ${this.state.personality.shy} · Bold ${this.state.personality.bold} · Teasing ${this.state.personality.teasing} (${dominant})</strong></div>
                    <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
                      <button class="btn-gpgp small berry" data-action="open-scrapbook">📸 Romance Scrapbook</button>
                      <button class="btn-gpgp small warm" data-action="open-pie">🥧 Bake Honey Pie</button>
                    </div>
                  </div>`
          }
        </div>
      </div>
    `;
  }

  private renderVnOverlay(): string {
    const profile = VILLAGERS[this.vnSpeaker] ?? VILLAGERS.mei;
    return `
      <div class="vn-overlay" data-action="vn-advance">
        <div class="vn-box">
          <div class="vn-portrait-slot">
            ${renderCharacter2DSvg(this.vnSpeaker, this.vnExpr, {
              outfitId: this.vnSpeaker === 'mei' ? this.state.coupleOutfit : undefined,
              compact: true,
            })}
          </div>
          <div>
            <div class="vn-nameplate" style="background:${profile.nameplateBg};">${profile.name}</div>
            <p class="vn-text" id="vn-text-el">${this.vnText}</p>
            ${
              this.vnChoices.length > 0
                ? `<div class="vn-choices">
                    ${this.vnChoices.map((c) => `<button class="vn-choice-btn" data-vn-choice="${c.idx}">${c.label}</button>`).join('')}
                  </div>`
                : this.vnCanAdvance
                  ? `<div style="text-align:right;font-size:0.78rem;font-weight:900;color:var(--ink-soft);">Tap to continue ▾</div>`
                  : ''
            }
          </div>
        </div>
      </div>
    `;
  }

  private attachEvents(): void {
    this.root.querySelectorAll('[data-screen]').forEach((el) => {
      el.addEventListener('click', () => {
        const s = (el as HTMLElement).dataset.screen as ScreenId;
        this.switchScreen(s);
      });
    });

    this.root.querySelectorAll('[data-action]').forEach((el) => {
      el.addEventListener('click', (e) => {
        const act = (el as HTMLElement).dataset.action;
        if (act === 'close-modal' && el.classList.contains('modal-backdrop') && e.target !== el) return;
        e.stopPropagation();
        this.handleAction(act ?? '', el as HTMLElement);
      });
    });

    this.root.querySelectorAll('[data-craft-mode]').forEach((el) => {
      el.addEventListener('click', () => {
        this.craft.mode = (el as HTMLElement).dataset.craftMode as OrderKind;
        this.audio.playClick();
        this.render();
      });
    });

    this.root.querySelectorAll('[data-drag-kind]').forEach((el) => {
      const btn = el as HTMLElement;
      const payload: DragPayload = {
        kind: btn.dataset.dragKind as DragPayload['kind'],
        value: btn.dataset.dragVal ?? '',
        label: btn.dataset.dragLabel ?? '',
      };
      btn.addEventListener('click', () => this.applyDragToMat(payload));
      btn.addEventListener('pointerdown', (e) => this.startDrag(e as PointerEvent, payload));
    });

    this.root.querySelectorAll('[data-tool]').forEach((el) => {
      el.addEventListener('click', () => {
        this.state.selectedTool = (el as HTMLElement).dataset.tool as ToolId;
        this.audio.playClick();
        this.render();
      });
    });

    this.root.querySelectorAll('[data-seed]').forEach((el) => {
      el.addEventListener('click', () => {
        this.state.selectedSeed = (el as HTMLElement).dataset.seed ?? 'turnip';
        this.state.selectedTool = 'plant';
        this.audio.playClick();
        this.render();
      });
    });

    this.root.querySelectorAll('[data-bed-id]').forEach((el) => {
      const id = Number((el as HTMLElement).dataset.bedId);
      el.addEventListener('pointerdown', () => {
        this.pointerPainting = true;
        this.interactGardenBed(id);
      });
      el.addEventListener('pointerenter', () => {
        if (this.pointerPainting) this.interactGardenBed(id);
      });
    });

    this.root.querySelectorAll('[data-vista]').forEach((el) => {
      el.addEventListener('click', () => {
        this.activeVista = (el as HTMLElement).dataset.vista as VistaId;
        this.audio.playClick();
        this.render();
      });
    });

    this.root.querySelectorAll('[data-vista-action]').forEach((el) => {
      el.addEventListener('click', () => this.handleVistaAction((el as HTMLElement).dataset.vistaAction as VistaId));
    });

    this.root.querySelectorAll('[data-jtab]').forEach((el) => {
      el.addEventListener('click', () => {
        this.journalTab = (el as HTMLElement).dataset.jtab as 'pages' | 'letters' | 'story';
        this.render();
      });
    });

    this.root.querySelectorAll('[data-read-letter]').forEach((el) => {
      el.addEventListener('click', () => {
        const lid = (el as HTMLElement).dataset.readLetter;
        const letter = this.state.letters.find((l) => l.id === lid);
        if (letter) {
          letter.read = true;
          saveGame(this.state);
          this.render();
        }
      });
    });

    this.root.querySelectorAll('[data-plant-tree]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number((el as HTMLElement).dataset.plantTree);
        const slot = this.state.orchard[idx];
        if (slot && !slot.species && this.state.coins >= 60) {
          this.state.coins -= 60;
          slot.species = idx === 0 ? 'apple' : idx === 1 ? 'peach' : 'cherry';
          slot.growthProgress = 0.2;
          this.audio.playCoin();
          this.showToast(`Planted ${slot.species} sapling! (-60g)`);
          this.render();
        } else {
          this.showToast('Need 60g to plant a fruit tree.');
        }
      });
    });

    this.root.querySelectorAll('[data-harvest-tree]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number((el as HTMLElement).dataset.harvestTree);
        const slot = this.state.orchard[idx];
        if (slot && slot.fruitReady) {
          slot.fruitReady = false;
          slot.fruitTimer = 0;
          this.state.coins += 32;
          this.state.dailyLedger.coinsEarned += 32;
          this.audio.playHarvest();
          this.showToast(`Picked ripe ${slot.species}! +32g`);
          this.render();
        }
      });
    });

    this.root.querySelectorAll('[data-vn-choice]').forEach((el) => {
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        const idx = Number((el as HTMLElement).dataset.vnChoice);
        this.story.choose(idx);
        this.syncVnFromEngine();
        this.render();
      });
    });
  }

  private handleAction(action: string, el: HTMLElement): void {
    switch (action) {
      case 'continue-game':
        this.audio.unlock();
        this.state.started = true;
        this.showTitle = false;
        this.playAnimaleseLine(this.currentOrder.customerId, this.currentOrder.greeting);
        this.render();
        break;
      case 'new-game':
        this.audio.unlock();
        clearSave();
        this.state = hydrateState(null);
        this.state.started = true;
        this.state.harvested.lavender = 2;
        this.state.harvested.sunflower = 2;
        this.state.harvested.strawberry = 2;
        this.state.harvested.carrot = 2;
        this.state.harvested.turnip = 2;
        this.ordersServedToday = 0;
        this.currentOrder = createNextCounterOrder(this.state, 0);
        this.showTitle = false;
        saveGame(this.state);
        this.render();
        this.startStoryDialogue('mei');
        break;
      case 'go-bench':
        this.activeModal = null;
        this.craft = createEmptyCraft(this.currentOrder.kind);
        this.switchScreen('bench');
        break;
      case 'go-counter':
        this.switchScreen('counter');
        break;
      case 'next-customer':
        this.nextCustomer();
        this.render();
        break;
      case 'customer-tap':
        this.playAnimaleseLine(this.currentOrder.customerId, this.currentOrder.orderLine);
        this.showToast(`${this.currentOrder.title}`);
        break;
      case 'ring-bell':
        this.bellRinging = true;
        this.audio.playCoin();
        this.render();
        window.setTimeout(() => {
          this.bellRinging = false;
          if (this.orderStatus === 'served') this.nextCustomer();
          this.render();
        }, 550);
        break;
      case 'open-notepad':
        this.activeModal = 'notepad';
        this.render();
        break;
      case 'tap-jar':
        this.audio.playCoin();
        this.showToast(`Coin Jar: ${this.state.coins}g saved!`);
        break;
      case 'tap-vase':
        this.audio.playHeartUp();
        this.showToast(`Mei’s Gift Vase · ♥${this.state.villagers.mei.hearts} (${getDominantTrait(this.state)})`);
        break;
      case 'talk-villager': {
        const vid = (el.dataset.vid as VillagerId) || 'mei';
        this.startStoryDialogue(vid);
        break;
      }
      case 'clear-craft':
        this.craft = createEmptyCraft(this.craft.mode);
        this.audio.playClick();
        this.render();
        break;
      case 'deliver-order':
        this.deliverCraftedOrder();
        break;
      case 'open-journal':
        this.activeModal = 'journal';
        this.render();
        break;
      case 'open-settings':
        this.activeModal = 'settings';
        this.render();
        break;
      case 'close-modal':
        this.activeModal = null;
        this.render();
        break;
      case 'end-day':
        this.openEndOfDayReceipt();
        break;
      case 'next-day':
        this.advanceToNextDay();
        break;
      case 'close-vista':
        this.activeVista = null;
        this.render();
        break;
      case 'toggle-walk':
        this.state.walkingWithMei = !this.state.walkingWithMei;
        this.audio.playHeartUp();
        this.showToast(this.state.walkingWithMei ? 'Mei joined your stroll! 💕' : 'Mei headed back to her garden.');
        saveGame(this.state);
        this.render();
        break;
      case 'buy-greenhouse': {
        const cost = getGreenhouseCost(this.state);
        if (this.state.coins >= cost) {
          this.state.coins -= cost;
          this.state.greenhouseUnlocked = true;
          this.audio.playCoin();
          this.showToast('Glass Greenhouse built! Top row grows faster.');
        } else {
          this.showToast(`Need ${cost}g for the Greenhouse.`);
        }
        this.render();
        break;
      }
      case 'buy-beehive': {
        const cost = getBeehiveCost(this.state.beehives, this.state);
        if (this.state.coins >= cost && this.state.beehives < 2) {
          this.state.coins -= cost;
          this.state.beehives += 1;
          this.audio.playCoin();
          this.showToast('Added a cozy Beehive! 🐝');
        } else {
          this.showToast(`Need ${cost}g to add a Beehive.`);
        }
        this.render();
        break;
      }
      case 'harvest-honey':
        this.state.beehiveReady = this.state.beehiveReady.map(() => null);
        this.state.coins += 45;
        this.state.dailyLedger.coinsEarned += 45;
        this.audio.playHarvest();
        this.showToast('Harvested golden Honey! +45g');
        this.render();
        break;
      case 'open-scrapbook':
        openPhase3BModal(this.state, {
          isWalkingTogether: () => this.state.walkingWithMei,
          onToggleWalkTogether: () => {
            this.state.walkingWithMei = !this.state.walkingWithMei;
            saveGame(this.state);
            this.render();
          },
          onStartStargazingDate: () => {
            this.vnActive = true;
            this.story.startScript(STARGAZING_DATE_SCRIPT, () => {
              this.vnActive = false;
              saveGame(this.state);
              this.render();
            });
            this.startVnPolling();
          },
          onStartPieBaking: () => {
            openPieBakingScene((out) => {
              this.state.piesBaked += 1;
              this.state.coins += out.coins;
              addVillagerXp(this.state, 'mei', out.hearts);
              this.showToast(`Baked Honey Pie! +${out.coins}g & +${out.hearts}♥`);
              saveGame(this.state);
              this.render();
            });
          },
          onStartDeveloperDrama: () => {
            this.vnActive = true;
            this.story.startScript(DEVELOPER_DRAMA_SCRIPT, () => {
              this.vnActive = false;
              saveGame(this.state);
              this.render();
            });
            this.startVnPolling();
          },
          onSelectOutfit: (id) => {
            this.state.coupleOutfit = id;
            saveGame(this.state);
            this.render();
          },
          onViewEnding: () => {
            const ending = determineEnding(this.state);
            this.state.endingId = ending.id;
            if (!this.state.unlockedEndings.includes(ending.id)) {
              this.state.unlockedEndings.push(ending.id);
            }
            this.showToast(`Ending unlocked: ${ending.title}`);
            saveGame(this.state);
          },
        });
        break;
      case 'open-pie':
        openPieBakingScene((out) => {
          this.state.piesBaked += 1;
          this.state.coins += out.coins;
          addVillagerXp(this.state, 'mei', out.hearts);
          this.showToast(`Baked Honey Pie! +${out.coins}g & +${out.hearts}♥`);
          saveGame(this.state);
          this.render();
        });
        break;
      case 'toggle-music':
        this.state.settings.musicEnabled = !this.state.settings.musicEnabled;
        this.audio.setSettings(this.state.settings.musicEnabled, this.state.settings.sfxEnabled);
        saveGame(this.state);
        this.render();
        break;
      case 'toggle-sfx':
        this.state.settings.sfxEnabled = !this.state.settings.sfxEnabled;
        this.audio.setSettings(this.state.settings.musicEnabled, this.state.settings.sfxEnabled);
        saveGame(this.state);
        this.render();
        break;
      case 'toggle-haptics':
        this.state.settings.hapticsEnabled = !this.state.settings.hapticsEnabled;
        setHapticsEnabled(this.state.settings.hapticsEnabled);
        saveGame(this.state);
        this.render();
        break;
      case 'cycle-speed': {
        const order: GameState['settings']['timeSpeed'][] = ['cozy', 'relaxed', 'brisk'];
        const i = order.indexOf(this.state.settings.timeSpeed);
        this.state.settings.timeSpeed = order[(i + 1) % order.length];
        saveGame(this.state);
        this.render();
        break;
      }
      case 'export-save':
        downloadSaveFile(this.state);
        this.showToast('Save file exported!');
        break;
      case 'import-save': {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = async () => {
          const f = input.files?.[0];
          if (!f) return;
          const parsed = parseImportedSave(await f.text());
          if (parsed) {
            this.state = hydrateState(parsed);
            saveGame(this.state);
            this.showToast('Save imported!');
            this.render();
          } else {
            this.showToast('Invalid save file.');
          }
        };
        input.click();
        break;
      }
      case 'reset-save':
        clearSave();
        this.state = hydrateState(null);
        this.activeModal = null;
        this.showTitle = true;
        this.showToast('Save data cleared.');
        this.render();
        break;
      case 'vn-advance':
        this.story.advance();
        this.syncVnFromEngine();
        this.render();
        break;
    }
  }

  private handleVistaAction(vista: VistaId): void {
    if (vista === 'heart_tree') {
      this.vnActive = true;
      this.story.startScript(STARGAZING_DATE_SCRIPT, () => {
        this.vnActive = false;
        saveGame(this.state);
        this.render();
      });
      this.startVnPolling();
    } else if (vista === 'market') {
      let earned = 0;
      for (const c of CROP_LIST) {
        const qty = this.state.harvested[c.id] ?? 0;
        if (qty > 0) {
          earned += qty * getCropSellPrice(c.id, this.state);
          this.state.harvested[c.id] = 0;
          this.state.dailyLedger.cropsSold += qty;
        }
      }
      if (earned > 0) {
        this.state.coins += earned;
        this.state.dailyLedger.coinsEarned += earned;
        this.audio.playCoin();
        this.showToast(`Sold harvest at Sora’s Market! +${earned}g`);
      } else {
        this.showToast('Harvest some crops in the Garden first!');
      }
      this.render();
    } else if (vista === 'workshop') {
      const cost = getWateringCanCost(this.state.wateringCanLevel, this.state);
      if (this.state.wateringCanLevel < 4 && this.state.coins >= cost) {
        this.state.coins -= cost;
        this.state.wateringCanLevel += 1;
        this.audio.playCoin();
        this.showToast(`Upgraded Watering Can to Lv.${this.state.wateringCanLevel}!`);
      } else {
        this.showToast(`Need ${cost}g to upgrade.`);
      }
      this.render();
    } else if (vista === 'port') {
      const pc = this.state.portContract;
      if (!pc || pc.completed) {
        this.showToast('No active bulk crate contract right now.');
        return;
      }
      const have = this.state.harvested[pc.cropId] ?? 0;
      if (have >= pc.qty) {
        this.state.harvested[pc.cropId] = have - pc.qty;
        pc.completed = true;
        this.state.coins += pc.rewardCoins;
        this.state.dailyLedger.coinsEarned += pc.rewardCoins;
        this.audio.playCoin();
        this.showToast(`Shipped bulk crate! +${pc.rewardCoins}g`);
      } else {
        this.showToast(`Need ${pc.qty}× ${getCrop(pc.cropId)?.name ?? pc.cropId} (have ${have}).`);
      }
      this.render();
    }
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    if (this.vnTimer) window.clearInterval(this.vnTimer);
  }
}
