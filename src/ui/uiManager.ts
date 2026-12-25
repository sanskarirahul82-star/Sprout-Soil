import { CROP_LIST, getCrop, isCropPurchasable } from '../crops/cropData';
import { HYBRID_RECIPES } from '../crops/hybridRules';
import { VILLAGERS, VILLAGER_ORDER } from '../story/characters';
import { GRANDMOTHER_JOURNAL_PAGES, getAllGiftableItems } from '../story/phase3Data';
import type { ActiveDialogueView } from '../story/storyEngine';
import { getCropSellPrice, getSeedBuyPrice } from '../systems/economy';
import type { OtaSnapshot } from '../systems/otaUpdater';
import {
  ARTISAN_MACHINES,
  COOKING_RECIPES,
  FRUIT_TREES,
  PANTRY_ITEMS,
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
} from '../systems/phase2Data';
import { COSMETIC_COSTS, getPrestigeProgress } from '../systems/prestige';
import {
  getBarnabyDiscount,
  getBedUnlockCost,
  getBeehiveCost,
  getDominantTrait,
  getGreenhouseCost,
  getSprinklerCost,
  getWateringCanCost,
  seasonLabel,
  traitLabel,
} from '../systems/state';
import type {
  ArtisanMachineId,
  DailyLedger,
  DialogueLogEntry,
  FruitTreeSpecies,
  GameState,
  InventorySortMode,
  PetKind,
  RoofColorId,
  TimePhase,
  ToolId,
  VillagerId,
} from '../systems/types';
import type { InteractTarget } from '../world/interactionSystem';
import {
  DELIVERY_PORT_POS,
  HEART_TREE_INTERACT_POS,
  MARKET_PLAZA_CENTER,
  VILLAGER_SPOTS,
  WORKSHOP_INTERACT_POS,
} from '../world/worldLayout';
import { ICONS } from './icons';
import { FarmingMiniGameController, type MiniGameKind, type MiniGameResult } from './miniGames';
import { renderPortraitSvg } from './portraits';
import { injectUiStyles } from './uiStyles';

const SAVE_STORAGE_KEY = 'sprout_and_soil_save_v1';

export type SheetId =
  | 'none'
  | 'market'
  | 'build'
  | 'villagers'
  | 'season'
  | 'settings'
  | 'kitchen'
  | 'artisan'
  | 'orchard';

export interface UiActions {
  startGame: () => void;
  selectTool: (tool: ToolId) => void;
  selectSeed: (cropId: string) => void;
  buySeed: (cropId: string, qty: number) => void;
  sellCrop: (cropId: string, all: boolean) => void;
  sellGoldCrop: (cropId: string, all: boolean) => void;
  sellPantryItem: (itemId: string, all: boolean) => void;
  completeContract: (contractId: string) => void;
  completePortContract: () => void;
  unlockNextBed: () => void;
  buySprinkler: () => void;
  buyGreenhouse: () => void;
  buyScarecrow: () => void;
  buyBeehive: () => void;
  upgradeWateringCan: () => void;
  upgradeHoe: () => void;
  upgradeBasket: () => void;
  buyCompost: (qty: number) => void;
  craftCompostFromWeeds: () => void;
  unlockMachine: (machineId: ArtisanMachineId) => void;
  startMachine: (machineId: ArtisanMachineId, inputId: string, source: 'harvested' | 'pantry' | 'gold') => void;
  collectMachine: (machineId: ArtisanMachineId) => void;
  plantFruitTree: (slotIdx: number, species: FruitTreeSpecies) => void;
  cookRecipe: (recipeId: string) => void;
  setRoofColor: (colorId: RoofColorId) => void;
  buyDecor: (key: keyof GameState['decor']) => void;
  adoptPet: (pet: PetKind) => void;
  buyExpansion: (side: 'east' | 'west') => void;
  talkToVillager: (id: VillagerId) => void;
  giftVillager: (id: VillagerId) => void;
  claimLetter: (letterId: string) => void;
  startNewSeason: () => void;
  buyCosmetic: (key: keyof GameState['cosmetics']) => void;
  toggleSetting: (key: 'musicEnabled' | 'sfxEnabled' | 'hapticsEnabled' | 'highQuality' | 'showFps') => void;
  cycleTimeSpeed: () => void;
  skipTimePhase: () => void;
  toggleRain: () => void;
  exportSave: () => void;
  importSave: (text: string) => void;
  resetSave: () => void;
  checkUpdates: () => void;
  installUpdate: () => void;
  recenterCamera: () => void;
  advanceDialogue: () => void;
  chooseDialogue: (index: number) => void;
  getDialogueLog: () => DialogueLogEntry[];
  openSheet: (sheet: SheetId, tab?: string) => void;
  onSoundClick: () => void;
  /** Normalized thumbstick vector: x right (-1..1), y forward/up (-1..1) */
  onMoveInput: (x: number, y: number) => void;
  onInteract: () => void;
  onJump: () => void;
  onToggleAutoRun: () => void;
  onSetAutoRun: (active: boolean) => void;
  onCycleInventorySort: () => void;
  onSelectHeldGift: (cropId: string) => void;
  onCompleteMiniGame: (result: MiniGameResult) => void;
  onToggleCompost: () => void;
  onCycleSeed: () => void;
  onOpenJournal: () => void;
  onToggleMute: () => void;
  onInspectHeartTree?: () => void;
}

const RADIAL_TOOLS: Array<{ id: ToolId; label: string; icon: keyof typeof ICONS }> = [
  { id: 'water', label: 'Can', icon: 'water' },
  { id: 'hoe', label: 'Hoe', icon: 'hoe' },
  { id: 'plant', label: 'Seeds', icon: 'seed' },
  { id: 'fishing_rod', label: 'Rod', icon: 'fish' },
  { id: 'bug_net', label: 'Net', icon: 'net' },
  { id: 'gift', label: 'Gift', icon: 'gift' },
];

type BagCategory = 'seeds' | 'crops' | 'gifts' | 'tools';

interface ToastItem {
  id: number;
  text: string;
}

interface ConfirmModalState {
  title: string;
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
}

interface QuestSummary {
  text: string;
  ready: boolean;
  icon: string;
  action: () => void;
}

export class UiManager {
  private readonly root: HTMLElement;
  private readonly actions: UiActions;
  private readonly miniGames: FarmingMiniGameController;

  // Always show the polished Home / Title Screen on launch over the live 3D valley.
  private onTitleScreen = true;
  private sheet: SheetId = 'none';
  private sheetTab = '';
  private bagCategory: BagCategory = 'seeds';
  private confirmModal: ConfirmModalState | null = null;
  private ledgerModal: DailyLedger | null = null;
  private radialOpen = false;
  private radialHoverTool: ToolId | null = null;
  private toolHoldTimer: number | null = null;
  private autoRunEnabled = false;
  private autoRunHoldTimer: number | null = null;
  private toasts: ToastItem[] = [];
  private toastCounter = 0;
  private otaBannerDismissed = false;

  // Dialogue & typewriter voice-blip state
  private lastSpeakerKey = '';
  private lastDialogueActive = false;
  private lastDialogueNodeKey = '';
  private lastRevealedLength = 0;
  private speakingTimer: number | null = null;
  private dialogueLogOpen = false;

  // Explicit lock state so a bed mini-game or harvest cannot be triggered twice
  private activeMiniGame: { kind: MiniGameKind; bedId: number } | null = null;
  private isHarvesting = false;
  private activeMachineId: ArtisanMachineId = 'jam_maker';
  private activeOrchardIdx = 0;

  // Render diff signatures to prevent dropping clicks / resetting animations
  private lastOta: OtaSnapshot | null = null;
  private lastState: GameState | null = null;
  private lastInteractTarget: InteractTarget | null = null;
  private lastZoneName: string | null = null;
  private lastTitleSig = '';
  private lastHudSig = '';
  private lastInteractSig = '';
  private lastSheetSig = '';
  private lastOtaSig = '';
  private lastFpsText = '';
  private lastFpsVisible = false;
  private lastCompassKey = '';
  private zoneBannerTimer: number | null = null;
  private isTouchHint = true;

  // Virtual thumbstick state (kept outside innerHTML rebuilds so pointer capture never drops)
  private activePointerId: number | null = null;
  private stickOriginX = 0;
  private stickOriginY = 0;
  private stickMaxRadius = 40;
  private readonly stickDeadzone = 0.12;
  private stickKnobEl!: HTMLDivElement;
  private stickBaseEl!: HTMLDivElement;
  private stickWrapEl!: HTMLDivElement;
  private stickHintEl!: HTMLSpanElement;
  private autoRunBtnEl!: HTMLButtonElement;

  // Compass markers cached once for allocation-free transform updates
  private readonly compassBarEl = document.createElement('div');
  private readonly compassTrackEl = document.createElement('div');
  private readonly compassEls = new Map<string, HTMLElement>();

  // Persistent layer containers
  private readonly titleEl = document.createElement('div');
  private readonly hudEl = document.createElement('div');
  private readonly fpsBadgeEl = document.createElement('div');
  private readonly zoneBannerEl = document.createElement('div');
  private readonly controlsEl = document.createElement('div');
  private readonly interactEl = document.createElement('div');
  private readonly radialEl = document.createElement('div');
  private readonly miniGameEl = document.createElement('div');
  private readonly sheetEl = document.createElement('div');
  private readonly ledgerEl = document.createElement('div');
  private readonly vnEl = document.createElement('div');
  private readonly toastEl = document.createElement('div');
  private readonly otaEl = document.createElement('div');
  private readonly confirmEl = document.createElement('div');
  private readonly rotateHintEl = document.createElement('div');

  constructor(root: HTMLElement, actions: UiActions) {
    this.root = root;
    this.actions = actions;

    injectUiStyles();

    this.fpsBadgeEl.className = 'ss-fps-badge hidden';
    this.fpsBadgeEl.setAttribute('aria-live', 'off');
    this.controlsEl.className = 'controls-layer hidden';
    this.zoneBannerEl.className = 'zone-banner-wrap';
    this.rotateHintEl.className = 'rotate-hint';
    this.rotateHintEl.innerHTML = `<span class="icon">${ICONS.recenter}</span><span>Rotate sideways for the best valley view</span>`;

    this.buildCompassBar();
    this.miniGames = new FarmingMiniGameController(this.miniGameEl);

    this.buildPersistentThumbstick();
    this.controlsEl.append(this.stickWrapEl, this.interactEl);

    this.root.append(
      this.hudEl,
      this.compassBarEl,
      this.fpsBadgeEl,
      this.zoneBannerEl,
      this.controlsEl,
      this.radialEl,
      this.miniGameEl,
      this.toastEl,
      this.otaEl,
      this.vnEl,
      this.titleEl,
      this.sheetEl,
      this.ledgerEl,
      this.confirmEl,
      this.rotateHintEl
    );

    // Release joystick safely if window loses focus
    window.addEventListener('blur', () => this.releaseJoystick());
    window.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseJoystick();
    });

    // Capture-phase keyboard guards so Title Screen, Confirm Modal, and Mini-Games work cleanly
    // without touching src/main.ts
    window.addEventListener('keydown', (e) => this.handleCaptureKeydown(e), true);
  }

  private handleCaptureKeydown(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    // Confirmation modal eats keys cleanly
    if (this.confirmModal) {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.confirmModal = null;
        this.renderConfirmModal();
      } else {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    // Active farming mini-game consumes action & cancel keys
    if (this.miniGames.isActive()) {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.miniGames.cancel();
      } else if (!e.repeat && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyE')) {
        e.preventDefault();
        e.stopPropagation();
        this.miniGames.handleKeyAction();
      } else {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    // While on Title Screen, block gameplay keys from leaking into main.ts
    if (this.onTitleScreen) {
      if (this.sheet !== 'none') {
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          this.sheet = 'none';
          this.lastSheetSig = '';
          this.rerenderCurrent();
        }
        return;
      }
      if (!e.repeat && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        e.stopPropagation();
        this.handleTitlePrimaryKey();
        return;
      }
      const blockedCodes = new Set([
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'KeyE',
        'KeyC',
        'KeyQ',
        'Tab',
        'Escape',
      ]);
      if (blockedCodes.has(e.code) || e.code.startsWith('Digit')) {
        e.preventDefault();
        e.stopPropagation();
      }
      return;
    }

    // In-game: intercept E / Space when targeting a bed that uses an interactive mini-game
    if (
      !e.repeat &&
      !this.lastDialogueActive &&
      this.sheet === 'none' &&
      e.code === 'KeyE'
    ) {
      const mgKind = this.getMiniGameForTarget(this.lastState, this.lastInteractTarget);
      if (mgKind && this.lastState && this.lastInteractTarget) {
        e.preventDefault();
        e.stopPropagation();
        this.launchMiniGameForBed(mgKind, this.lastState, this.lastInteractTarget);
      }
    }
  }

  private handleTitlePrimaryKey(): void {
    if (!this.lastState) return;
    if (detectExistingSave(this.lastState)) {
      this.continueFromTitle();
    } else {
      this.startNewGameFromTitle();
    }
  }

  private rerenderCurrent(): void {
    if (!this.lastState || !this.lastOta) return;
    this.renderAll(this.lastState, this.lastOta, this.lastInteractTarget, this.lastZoneName);
  }

  private buildCompassBar(): void {
    this.compassBarEl.className = 'ss-compass-bar hidden';
    this.compassBarEl.setAttribute('aria-label', 'Compass');
    const tick = document.createElement('div');
    tick.className = 'ss-compass-center-tick';
    this.compassTrackEl.className = 'ss-compass-track';
    this.compassBarEl.append(tick, this.compassTrackEl);

    const cardinals: Array<{ id: string; label: string; isNorth?: boolean }> = [
      { id: 'c_n', label: 'N', isNorth: true },
      { id: 'c_e', label: 'E' },
      { id: 'c_s', label: 'S' },
      { id: 'c_w', label: 'W' },
    ];
    for (const c of cardinals) {
      const el = document.createElement('span');
      el.className = `ss-compass-marker ss-compass-cardinal${c.isNorth ? ' north' : ''}`;
      el.textContent = c.label;
      this.compassTrackEl.appendChild(el);
      this.compassEls.set(c.id, el);
    }

    const pins: Array<{ id: string; icon: keyof typeof ICONS; cls?: string }> = [
      { id: 'p_mei', icon: 'heart' },
      { id: 'p_port', icon: 'anchor' },
      { id: 'p_market', icon: 'market' },
      { id: 'p_workshop', icon: 'build' },
      { id: 'p_quest', icon: 'quest', cls: 'quest' },
    ];
    for (const p of pins) {
      const el = document.createElement('span');
      el.className = `ss-compass-marker ss-compass-pin${p.cls ? ` ${p.cls}` : ''}`;
      el.innerHTML = `<span class="icon">${ICONS[p.icon]}</span>`;
      this.compassTrackEl.appendChild(el);
      this.compassEls.set(p.id, el);
    }
  }

  /** Lightweight dirty-checked compass update using CSS transforms only (zero innerHTML thrashing). */
  public updateCompass(
    visible: boolean,
    playerX: number,
    playerZ: number,
    camYaw: number,
    questTarget?: { x: number; z: number } | null
  ): void {
    this.compassBarEl.classList.toggle('hidden', !visible);
    if (!visible) return;

    const qx = questTarget?.x ?? HEART_TREE_INTERACT_POS.x;
    const qz = questTarget?.z ?? HEART_TREE_INTERACT_POS.z;
    const key = `${Math.round(playerX * 2)}|${Math.round(playerZ * 2)}|${Math.round(camYaw * 60)}|${Math.round(qx)}|${Math.round(qz)}`;
    if (key === this.lastCompassKey) return;
    this.lastCompassKey = key;

    // Camera forward is (-sin(camYaw), -cos(camYaw)); heading 0 = North (-Z)
    const heading = Math.atan2(-Math.sin(camYaw), -Math.cos(camYaw));
    const widthHalf = Math.max(70, this.compassBarEl.clientWidth * 0.48);
    const fov = Math.PI * 0.9; // half-angle displayed on either side

    const place = (id: string, targetAngle: number): void => {
      const el = this.compassEls.get(id);
      if (!el) return;
      let diff = ((targetAngle - heading + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const ratio = diff / fov;
      if (Math.abs(ratio) > 1.05) {
        el.style.opacity = '0';
        return;
      }
      el.style.opacity = String(Math.max(0.25, 1 - Math.abs(ratio) * 0.45));
      el.style.transform = `translate(calc(-50% + ${(ratio * widthHalf).toFixed(1)}px), -50%)`;
    };

    place('c_n', Math.PI); // (-Z) -> atan2(0, -1) = PI
    place('c_e', Math.PI / 2); // (+X)
    place('c_s', 0); // (+Z)
    place('c_w', -Math.PI / 2); // (-X)

    const dirTo = (tx: number, tz: number) => Math.atan2(tx - playerX, tz - playerZ);
    place('p_mei', dirTo(VILLAGER_SPOTS.mei.x, VILLAGER_SPOTS.mei.z));
    place('p_port', dirTo(DELIVERY_PORT_POS.x, DELIVERY_PORT_POS.z));
    place('p_market', dirTo(MARKET_PLAZA_CENTER.x, MARKET_PLAZA_CENTER.z));
    place('p_workshop', dirTo(WORKSHOP_INTERACT_POS.x, WORKSHOP_INTERACT_POS.z));
    place('p_quest', dirTo(qx, qz));
  }

  public setAutoRunState(active: boolean): void {
    this.autoRunEnabled = active;
    if (this.autoRunBtnEl) {
      this.autoRunBtnEl.classList.toggle('active', active);
      this.autoRunBtnEl.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  private buildPersistentThumbstick(): void {
    this.stickWrapEl = document.createElement('div');
    this.stickWrapEl.className = 'thumbstick-wrap';

    this.stickBaseEl = document.createElement('div');
    this.stickBaseEl.className = 'thumbstick-base';
    this.stickBaseEl.setAttribute('aria-label', 'Move Rowan thumbstick');

    this.stickKnobEl = document.createElement('div');
    this.stickKnobEl.className = 'thumbstick-knob';
    this.stickBaseEl.appendChild(this.stickKnobEl);

    this.autoRunBtnEl = document.createElement('button');
    this.autoRunBtnEl.className = 'ss-autorun-btn';
    this.autoRunBtnEl.title = 'Auto-Run';
    this.autoRunBtnEl.setAttribute('aria-label', 'Toggle auto-run');
    this.autoRunBtnEl.innerHTML = `<span class="icon">${ICONS.lock}</span>`;
    this.autoRunBtnEl.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.autoRunBtnEl.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.actions.onSoundClick();
      this.actions.onToggleAutoRun();
    });

    this.stickHintEl = document.createElement('span');
    this.stickHintEl.className = 'control-hint-pill';
    this.stickHintEl.textContent = 'WASD · Shift · Space';

    this.stickWrapEl.append(this.stickBaseEl, this.autoRunBtnEl, this.stickHintEl);

    this.stickBaseEl.addEventListener('pointerdown', (e) => {
      if (this.activePointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.activePointerId = e.pointerId;
      this.stickBaseEl.setPointerCapture(e.pointerId);
      const rect = this.stickBaseEl.getBoundingClientRect();
      this.stickOriginX = rect.left + rect.width * 0.5;
      this.stickOriginY = rect.top + rect.height * 0.5;
      this.stickMaxRadius = Math.max(26, rect.width * 0.36);
      this.stickWrapEl.classList.add('dragging');
      this.updateJoystickFromPointer(e.clientX, e.clientY);
    });

    this.stickBaseEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      this.updateJoystickFromPointer(e.clientX, e.clientY);
    });

    const onEnd = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      e.stopPropagation();
      this.releaseJoystick();
    };
    this.stickBaseEl.addEventListener('pointerup', onEnd);
    this.stickBaseEl.addEventListener('pointercancel', onEnd);
  }

  private clearAutoRunHold(): void {
    if (this.autoRunHoldTimer !== null) {
      window.clearTimeout(this.autoRunHoldTimer);
      this.autoRunHoldTimer = null;
    }
  }

  private updateJoystickFromPointer(clientX: number, clientY: number): void {
    const dx = clientX - this.stickOriginX;
    const dy = clientY - this.stickOriginY;
    const dist = Math.hypot(dx, dy);
    const maxR = this.stickMaxRadius;
    const clampedDist = Math.min(dist, maxR);
    const nx = dist > 0.0001 ? dx / dist : 0;
    const ny = dist > 0.0001 ? dy / dist : 0;

    const knobX = nx * clampedDist;
    const knobY = ny * clampedDist;
    this.stickKnobEl.style.transform = `translate(calc(-50% + ${knobX.toFixed(1)}px), calc(-50% + ${knobY.toFixed(1)}px))`;

    const rawMag = clampedDist / maxR;
    if (rawMag < this.stickDeadzone) {
      this.clearAutoRunHold();
      this.actions.onMoveInput(0, 0);
      return;
    }

    const scaled = (rawMag - this.stickDeadzone) / (1 - this.stickDeadzone);
    const outX = nx * scaled;
    const outY = -ny * scaled;
    // Pulling stick backward cancels auto-run immediately
    if (this.autoRunEnabled && outY < -0.25) {
      this.actions.onSetAutoRun(false);
    }
    // Holding stick all the way forward locks auto-run after 0.65s!
    if (!this.autoRunEnabled && outY > 0.9 && Math.abs(outX) < 0.35) {
      if (this.autoRunHoldTimer === null) {
        this.autoRunHoldTimer = window.setTimeout(() => {
          this.autoRunHoldTimer = null;
          this.actions.onSetAutoRun(true);
        }, 650);
      }
    } else {
      this.clearAutoRunHold();
    }
    this.actions.onMoveInput(outX, outY);
  }

  private releaseJoystick(): void {
    this.clearAutoRunHold();
    if (this.activePointerId !== null) {
      try {
        if (this.stickBaseEl.hasPointerCapture(this.activePointerId)) {
          this.stickBaseEl.releasePointerCapture(this.activePointerId);
        }
      } catch {
        // Ignore if capture was already released
      }
    }
    this.activePointerId = null;
    this.stickWrapEl.classList.remove('dragging');
    this.stickKnobEl.style.transform = 'translate(-50%, -50%)';
    this.actions.onMoveInput(0, 0);
  }

  public setActiveControlHint(isTouch: boolean): void {
    this.isTouchHint = isTouch;
    this.stickHintEl.textContent = isTouch ? 'Drag · Hold ↑ Run' : 'WASD · Shift · Space';
  }

  public showZoneBanner(name: string): void {
    if (!name || this.onTitleScreen) return;
    this.lastZoneName = name;
    if (this.zoneBannerTimer !== null) {
      window.clearTimeout(this.zoneBannerTimer);
      this.zoneBannerTimer = null;
    }
    const zoneIcon = name.includes('Heart-Tree')
      ? ICONS.tree
      : name.includes('Market')
        ? ICONS.market
        : name.includes('Workshop')
          ? ICONS.build
          : ICONS.seed;
    this.zoneBannerEl.innerHTML = `
      <div class="zone-banner">
        <span class="icon">${zoneIcon}</span>
        <span>${escapeHtml(name)}</span>
      </div>
    `;
    this.zoneBannerTimer = window.setTimeout(() => {
      this.zoneBannerEl.innerHTML = '';
      this.zoneBannerTimer = null;
    }, 2650);
  }

  public showToast(text: string, duration = 2600): void {
    const id = ++this.toastCounter;
    this.toasts.push({ id, text });
    if (this.toasts.length > 3) this.toasts.shift();
    this.renderToasts();
    window.setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.renderToasts();
    }, duration);
  }

  public openSheet(sheet: SheetId, tab = ''): void {
    this.sheet = sheet;
    this.lastSheetSig = '';
    if (tab) this.sheetTab = tab;
    else if (sheet === 'market') this.sheetTab = 'seeds';
    else if (sheet === 'villagers') this.sheetTab = 'neighbors';
    else if (sheet === 'season') this.sheetTab = 'season';
    else if (sheet === 'kitchen') this.sheetTab = 'cook';

    if (sheet !== 'none') {
      this.releaseJoystick();
      if (this.miniGames.isActive()) this.miniGames.destroy();
      this.activeMiniGame = null;
      this.isHarvesting = false;
    }
  }

  public openArtisanSheet(machineId: ArtisanMachineId): void {
    this.activeMachineId = machineId;
    this.openSheet('artisan');
  }

  public openOrchardSheet(slotIdx: number): void {
    this.activeOrchardIdx = slotIdx;
    this.openSheet('orchard');
  }

  public isMiniGameActive(): boolean {
    return this.activeMiniGame !== null || this.miniGames.isActive() || this.isHarvesting;
  }

  public isSheetOpen(): boolean {
    return (
      this.onTitleScreen ||
      this.sheet !== 'none' ||
      this.activeMiniGame !== null ||
      this.miniGames.isActive() ||
      this.confirmModal !== null ||
      this.ledgerModal !== null ||
      this.radialOpen
    );
  }

  public showDayLedger(ledger: DailyLedger): void {
    this.releaseJoystick();
    this.actions.onSetAutoRun(false);
    this.ledgerModal = ledger;
    this.renderLedgerModal();
  }

  private renderLedgerModal(): void {
    if (!this.ledgerModal) {
      this.ledgerEl.innerHTML = '';
      return;
    }
    const l = this.ledgerModal;
    const friends = (['mei', 'barnaby', 'sora', 'kiki'] as VillagerId[]).filter(
      (id) => (l.friendshipGained[id] ?? 0) > 0
    );
    this.ledgerEl.innerHTML = `
      <div class="ss-ledger-backdrop" id="ss-ledger-backdrop">
        <div class="ss-ledger-card" role="dialog" aria-modal="true" aria-label="End of Day Summary">
          <h2 class="ss-ledger-title">
            <span>Day Summary Ledger</span>
            <span class="mini-tag">${escapeHtml(l.dayStamp)}</span>
          </h2>
          <div class="ss-ledger-grid">
            <div class="ss-ledger-row"><span>Coins Earned</span><span class="ss-ledger-val">+${l.coinsEarned.toLocaleString()}c</span></div>
            <div class="ss-ledger-row"><span>Crops Sold</span><span class="ss-ledger-val">${l.cropsSold}</span></div>
            <div class="ss-ledger-row"><span>Crops Harvested</span><span class="ss-ledger-val">${l.cropsHarvested}</span></div>
            <div class="ss-ledger-row"><span>Fish &amp; Bugs</span><span class="ss-ledger-val">${l.fishCaught} / ${l.bugsCaught}</span></div>
          </div>
          ${
            friends.length > 0
              ? `<div class="card-sub" style="font-weight:800;margin-bottom:4px">Friendship Gained</div>
                 <div class="ss-ledger-friends">
                   ${friends
                     .map(
                       (vid) =>
                         `<span class="ss-ledger-friend-chip">${VILLAGERS[vid].name} +${l.friendshipGained[vid]} XP</span>`
                     )
                     .join('')}
                 </div>`
              : `<div class="card-sub" style="margin-bottom:12px">A peaceful day tending Cloverhollow Valley.</div>`
          }
          <button class="btn btn-sage" id="btn-ledger-continue" style="width:100%;min-height:46px;font-size:0.95rem">Start New Day</button>
        </div>
      </div>
    `;
    this.ledgerEl.querySelector('#btn-ledger-continue')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.ledgerModal = null;
      this.renderLedgerModal();
      this.rerenderCurrent();
    });
  }

  public setFps(fps: number, visible: boolean): void {
    if (visible !== this.lastFpsVisible) {
      this.lastFpsVisible = visible;
      this.fpsBadgeEl.classList.toggle('hidden', !visible);
    }
    if (!visible) return;
    const text = `${Math.round(fps)} FPS`;
    if (text !== this.lastFpsText) {
      this.lastFpsText = text;
      this.fpsBadgeEl.textContent = text;
    }
  }

  private renderToasts(): void {
    this.toastEl.className = 'toast-stack';
    this.toastEl.innerHTML = this.toasts
      .map((t) => `<div class="toast-pill">${escapeHtml(t.text)}</div>`)
      .join('');
  }

  private renderConfirmModal(): void {
    if (!this.confirmModal) {
      this.confirmEl.innerHTML = '';
      return;
    }
    const modal = this.confirmModal;
    this.confirmEl.innerHTML = `
      <div class="ss-confirm-backdrop" id="ss-confirm-backdrop">
        <div class="ss-confirm-card" role="alertdialog" aria-modal="true" aria-label="${escapeHtml(modal.title)}">
          <h3>${escapeHtml(modal.title)}</h3>
          <p>${escapeHtml(modal.body)}</p>
          <div class="ss-confirm-actions">
            <button class="btn btn-soft" id="ss-confirm-cancel">Cancel</button>
            <button class="btn btn-coral" id="ss-confirm-ok">${escapeHtml(modal.confirmLabel)}</button>
          </div>
        </div>
      </div>
    `;
    this.confirmEl.querySelector('#ss-confirm-cancel')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.confirmModal = null;
      this.renderConfirmModal();
    });
    this.confirmEl.querySelector('#ss-confirm-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.confirmModal = null;
        this.renderConfirmModal();
      }
    });
    this.confirmEl.querySelector('#ss-confirm-ok')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      const fn = modal.onConfirm;
      this.confirmModal = null;
      this.renderConfirmModal();
      fn();
    });
  }

  private openConfirm(modal: ConfirmModalState): void {
    this.releaseJoystick();
    this.confirmModal = modal;
    this.renderConfirmModal();
  }

  /* ------------------------------------------------------------
     TITLE SCREEN FLOWS
     ------------------------------------------------------------ */
  private continueFromTitle(): void {
    this.onTitleScreen = false;
    this.sheet = 'none';
    this.lastTitleSig = '';
    this.lastHudSig = '';
    this.lastInteractSig = '';
    this.lastSheetSig = '';
    this.actions.onSoundClick();
    this.actions.startGame();
  }

  private startNewGameFromTitle(): void {
    const state = this.lastState;
    const hasSave = state ? detectExistingSave(state) : false;
    if (hasSave) {
      this.actions.onSoundClick();
      this.openConfirm({
        title: 'Start New Homestead?',
        body: 'You already have a saved farm in Cloverhollow Valley. Starting a new game will reset your beds, coins, friendships, and story progress.',
        confirmLabel: 'Reset & Start',
        onConfirm: () => {
          this.onTitleScreen = false;
          this.sheet = 'none';
          this.lastTitleSig = '';
          this.lastHudSig = '';
          this.lastInteractSig = '';
          this.lastSheetSig = '';
          this.actions.resetSave();
        },
      });
      return;
    }

    this.onTitleScreen = false;
    this.sheet = 'none';
    this.lastTitleSig = '';
    this.lastHudSig = '';
    this.lastInteractSig = '';
    this.lastSheetSig = '';
    this.actions.onSoundClick();
    this.actions.startGame();
  }

  private returnToTitleScreen(): void {
    this.releaseJoystick();
    if (this.miniGames.isActive()) this.miniGames.destroy();
    this.activeMiniGame = null;
    this.isHarvesting = false;
    this.sheet = 'none';
    this.onTitleScreen = true;
    this.lastTitleSig = '';
    this.lastHudSig = '';
    this.lastInteractSig = '';
    this.lastSheetSig = '';
    this.lastOtaSig = '';
    this.actions.onSoundClick();
    this.rerenderCurrent();
  }

  /* ------------------------------------------------------------
     MINI-GAME INTEGRATION (Explicit activeMiniGame / isHarvesting lock)
     ------------------------------------------------------------ */
  private getMiniGameForTarget(
    state: GameState | null,
    target: InteractTarget | null
  ): MiniGameKind | null {
    if (!state || !target || target.kind !== 'bed' || target.bedId === undefined) return null;
    const bed = state.beds[target.bedId];
    if (!bed) return null;
    if (bed.state === 'locked') return null;

    if (state.selectedTool === 'compost') return null;
    if (state.selectedTool === 'water') {
      return bed.state === 'overgrown' ? null : 'water';
    }

    if (bed.state === 'overgrown' || bed.state === 'untilled') return 'till';
    if (bed.state === 'growing') return 'water';
    if (bed.state === 'ready' && bed.cropId) return 'harvest';
    return null;
  }

  private launchMiniGameForBed(
    kind: MiniGameKind,
    state: GameState,
    target: InteractTarget
  ): void {
    if (this.activeMiniGame !== null || this.miniGames.isActive() || this.isHarvesting) return;
    const bedId = target.bedId;
    if (bedId === undefined) return;
    const bed = state.beds[bedId];
    if (!bed) return;
    if (kind === 'harvest' && (bed.state !== 'ready' || !bed.cropId)) return;

    this.activeMiniGame = { kind, bedId };
    if (kind === 'harvest') this.isHarvesting = true;
    this.releaseJoystick();
    this.actions.onSoundClick();

    const crop = bed.cropId ? (getCrop(bed.cropId) ?? null) : null;
    const toolLevel =
      kind === 'water'
        ? state.wateringCanLevel
        : kind === 'harvest'
          ? state.basketLevel
          : state.hoeLevel;
    this.miniGames.start({
      kind,
      bedId,
      bedSubState:
        bed.state === 'overgrown' ||
        bed.state === 'untilled' ||
        bed.state === 'growing' ||
        bed.state === 'ready'
          ? bed.state
          : 'tilled',
      crop,
      toolLevel,
      sfxEnabled: state.settings.sfxEnabled,
      onCancel: () => {
        this.activeMiniGame = null;
        this.isHarvesting = false;
        this.lastInteractSig = '';
        this.rerenderCurrent();
      },
      onComplete: (result) => {
        this.applyMiniGameRewardsAndInteract(result);
      },
    });
  }

  private applyMiniGameRewardsAndInteract(result: MiniGameResult): void {
    try {
      this.activeMiniGame = null;
      this.lastInteractSig = '';
      // Delegate authoritative reward granting + plot reset atomically to main.ts
      this.actions.onCompleteMiniGame(result);
    } finally {
      this.isHarvesting = false;
    }
  }

  /* ------------------------------------------------------------
     MAIN RENDER ENTRY
     ------------------------------------------------------------ */
  public renderAll(
    state: GameState,
    ota: OtaSnapshot,
    interactTarget: InteractTarget | null = null,
    currentZoneName: string | null = null
  ): void {
    this.lastState = state;
    this.lastOta = ota;
    this.lastInteractTarget = interactTarget;
    if (currentZoneName !== null) {
      this.lastZoneName = currentZoneName;
    }

    const exploreActive =
      !this.onTitleScreen &&
      state.started &&
      !this.lastDialogueActive &&
      this.sheet === 'none' &&
      !this.miniGames.isActive() &&
      this.confirmModal === null;

    if (!exploreActive && this.activePointerId !== null) {
      this.releaseJoystick();
    }

    this.renderTitle(state, ota);
    this.renderHud(state, this.lastDialogueActive, currentZoneName ?? this.lastZoneName);
    this.renderControls(state, exploreActive, interactTarget);
    this.renderSheet(state, ota);
    this.renderOtaBanner(state, ota);
  }

  private renderTitle(state: GameState, ota: OtaSnapshot): void {
    if (!this.onTitleScreen) {
      if (this.lastTitleSig !== 'hidden') {
        this.lastTitleSig = 'hidden';
        this.titleEl.innerHTML = '';
      }
      return;
    }

    const hasSave = detectExistingSave(state);
    const saveMeta = hasSave
      ? `Y${state.year} · ${seasonLabel(state.season)} ${state.dayInSeason} · ${state.coins.toLocaleString()}c`
      : 'No save yet';
    const sig = `${hasSave ? '1' : '0'}|${saveMeta}|${ota.currentVersion}|${this.sheet !== 'none' ? 's' : 't'}`;
    if (sig === this.lastTitleSig) return;
    this.lastTitleSig = sig;

    const motesHtml = Array.from({ length: 12 })
      .map((_, i) => {
        const x = (i * 8.7 + 5) % 94;
        const y = (i * 19 + 14) % 86;
        const size = 5 + (i % 4) * 2.5;
        const dur = 5.5 + (i % 5) * 1.1;
        const delay = (i * 0.65) % 5;
        return `<span class="ss-mote" style="--x:${x}%;--y:${y}%;--size:${size}px;--dur:${dur}s;--delay:${delay}s"></span>`;
      })
      .join('');

    this.titleEl.innerHTML = `
      <div class="title-overlay">
        <div class="ss-title-motes" aria-hidden="true">${motesHtml}</div>

        <div class="ss-title-left">
          <div class="ss-emblem-pill">
            <span class="icon">${ICONS.seed}</span>
            <span>Cloverhollow Valley</span>
          </div>
          <h1 class="ss-title-logo">Sprout <span class="ss-title-amp">&amp;</span> Soil</h1>
          <p class="ss-title-tagline">A cozy 3D valley of heirloom gardens, village friendships, and lantern-lit tales.</p>
        </div>

        <nav class="ss-title-panel" aria-label="Main Menu">
          <div class="ss-title-panel-header">
            <span>Homestead</span>
            <span class="ss-save-badge ${hasSave ? '' : 'empty'}">${escapeHtml(saveMeta)}</span>
          </div>

          <button class="ss-menu-btn continue" id="btn-title-continue" ${hasSave ? '' : 'disabled'}>
            <span class="ss-menu-btn-left">
              <span class="ss-menu-btn-icon"><span class="icon">${ICONS.play}</span></span>
              <span class="ss-menu-btn-copy">
                <span class="ss-menu-btn-title">Continue</span>
                <span class="ss-menu-btn-sub">${hasSave ? `Resume ${escapeHtml(saveMeta)}` : 'Start a new journey first'}</span>
              </span>
            </span>
          </button>

          <button class="ss-menu-btn new-game" id="btn-title-new">
            <span class="ss-menu-btn-left">
              <span class="ss-menu-btn-icon"><span class="icon">${ICONS.seed}</span></span>
              <span class="ss-menu-btn-copy">
                <span class="ss-menu-btn-title">Start New Game</span>
                <span class="ss-menu-btn-sub">${hasSave ? 'Resets saved progress' : 'Begin Year 1 in spring'}</span>
              </span>
            </span>
          </button>

          <button class="ss-menu-btn settings" id="btn-title-settings">
            <span class="ss-menu-btn-left">
              <span class="ss-menu-btn-icon"><span class="icon">${ICONS.settings}</span></span>
              <span class="ss-menu-btn-copy">
                <span class="ss-menu-btn-title">Settings</span>
                <span class="ss-menu-btn-sub">Audio · Graphics · Updates</span>
              </span>
            </span>
          </button>
        </nav>

        <div class="ss-title-footer-meta">
          <span>v${escapeHtml(ota.currentVersion)}</span>
          <span>·</span>
          <span>Landscape Cozy RPG</span>
        </div>
      </div>
    `;

    this.titleEl.querySelector('#btn-title-continue')?.addEventListener('click', () => {
      this.continueFromTitle();
    });
    this.titleEl.querySelector('#btn-title-new')?.addEventListener('click', () => {
      this.startNewGameFromTitle();
    });
    this.titleEl.querySelector('#btn-title-settings')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.openSheet('settings');
      this.rerenderCurrent();
    });
  }

  private renderHud(state: GameState, dialogueActive: boolean, zoneName: string | null): void {
    if (this.onTitleScreen || !state.started || dialogueActive) {
      if (this.lastHudSig !== 'hidden') {
        this.lastHudSig = 'hidden';
        this.hudEl.innerHTML = '';
      }
      return;
    }

    const phase = getLocalTimePhase(state.timeOfDay);
    const clockText = formatCozyTime(state.timeOfDay);
    const weatherIcon =
      state.weather === 'rain' || state.weather === 'drizzle'
        ? ICONS.rain
        : state.weather === 'breezy'
          ? ICONS.wind
          : state.weather === 'mist'
            ? ICONS.mist
            : state.season === 'winter' && phase !== 'night'
              ? ICONS.snow
              : phase === 'night'
                ? ICONS.moon
                : phase === 'sunset'
                  ? ICONS.sunset
                  : ICONS.sun;
    const weatherLabel =
      state.weather === 'rain'
        ? 'Storm'
        : state.weather === 'drizzle'
          ? 'Drizzle'
          : state.weather === 'breezy'
            ? 'Breezy'
            : state.weather === 'mist'
              ? 'Mist'
              : phase === 'night'
                ? 'Night'
                : phase === 'sunset'
                  ? 'Dusk'
                  : phase === 'golden'
                    ? 'Golden'
                    : 'Sunny';

    const unreadLetters = state.letters.filter((l) => !l.read || (l.reward && !l.rewardClaimed)).length;
    const prestige = getPrestigeProgress(state);
    const journalBadge = unreadLetters > 0 ? String(unreadLetters) : prestige.ready ? '!' : '';
    const isMuted = !state.settings.musicEnabled && !state.settings.sfxEnabled;
    const quest = computeQuestObjective(state, this.actions, (msg) => this.showToast(msg));

    const meiVs = state.villagers.mei;
    const meiHeartPct = meiVs.hearts >= 10 ? 100 : meiVs.xp % 100;
    const meiCanGift = !meiVs.giftedToday && getAllGiftableItems(state, 'mei').length > 0;

    const sig = [
      state.coins,
      state.heirloomSeeds,
      state.year,
      state.season,
      state.dayInSeason,
      clockText,
      weatherLabel,
      zoneName ?? '',
      meiVs.hearts,
      meiHeartPct,
      meiCanGift ? 'g' : 'n',
      quest.text,
      quest.ready ? '1' : '0',
      journalBadge,
      isMuted ? 'm' : 's',
    ].join('|');

    if (sig === this.lastHudSig) return;
    this.lastHudSig = sig;

    const shortSeason = seasonLabel(state.season).slice(0, 3);

    this.hudEl.innerHTML = `
      <div class="hud-top">
        <div class="ss-hud-left">
          <div class="ss-hud-strip" aria-label="Farm status">
            <div class="ss-stat-cell coins" aria-label="Coins">
              <span class="icon">${ICONS.coin}</span>
              <span>${state.coins.toLocaleString()}</span>
            </div>
            ${
              state.heirloomSeeds > 0
                ? `<div class="ss-stat-cell heirloom" aria-label="Golden Heirloom Seeds">
                    <span class="icon">${ICONS.heirloom}</span>
                    <span>${state.heirloomSeeds}</span>
                  </div>`
                : ''
            }
            <div class="ss-stat-cell daytime" aria-label="Day and time">
              <span>Y${state.year} ${shortSeason} ${state.dayInSeason}</span>
              <span class="ss-stat-time">${clockText}</span>
            </div>
            <div class="ss-stat-cell weather" aria-label="Weather">
              <span class="icon">${weatherIcon}</span>
              <span class="ss-stat-weather-label">${weatherLabel}</span>
            </div>
          </div>
          <div class="ss-hud-subrow">
            ${
              zoneName
                ? `<div class="ss-hud-zone-badge" aria-label="Current zone">${escapeHtml(zoneName)}</div>`
                : ''
            }
            <button class="ss-mei-heart-pill ${meiCanGift ? 'gift-ready' : ''}" id="btn-mei-heart" title="Mei Bond: Heart ${meiVs.hearts}/10 (${meiHeartPct}%)" aria-label="Mei heart level ${meiVs.hearts}">
              <span class="ss-mei-heart-icon">♥</span>
              <span class="ss-mei-heart-label">Mei ${meiVs.hearts}</span>
              <span class="ss-mei-heart-bar"><span class="ss-mei-heart-fill" style="width:${meiHeartPct}%"></span></span>
              ${meiCanGift ? `<span class="ss-mei-gift-dot" title="Gift ready"></span>` : ''}
            </button>
          </div>
        </div>

        <div class="ss-hud-right">
          <button class="ss-quest-pill ${quest.ready ? 'ready' : ''}" id="btn-quest-obj" title="${escapeHtml(quest.text)}" aria-label="Quest objective: ${escapeHtml(quest.text)}">
            <span class="ss-quest-icon"><span class="icon">${quest.icon}</span></span>
            <span class="ss-quest-copy">
              <span class="ss-quest-kicker">${quest.ready ? 'Ready' : 'Objective'}</span>
              <span class="ss-quest-text">${escapeHtml(quest.text)}</span>
            </span>
          </button>

          <button class="ss-hud-icon-btn" id="btn-mute" title="${isMuted ? 'Unmute Audio' : 'Mute Audio'}" aria-label="${isMuted ? 'Unmute audio' : 'Mute audio'}">
            <span class="icon">${isMuted ? ICONS.mute : ICONS.sound}</span>
          </button>

          <button class="ss-hud-icon-btn" id="btn-journal" title="Journal & Almanac" aria-label="Journal and Almanac">
            <span class="icon">${ICONS.journal}</span>
            ${journalBadge ? `<span class="badge-dot">${journalBadge}</span>` : ''}
          </button>

          <button class="ss-menu-chip-btn" id="btn-settings" title="Pause & Menu" aria-label="Pause and Menu">
            <span class="icon">${ICONS.menu}</span>
            <span class="ss-menu-chip-label">Menu</span>
          </button>
        </div>
      </div>
    `;

    this.hudEl.querySelector('#btn-mei-heart')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.openSheet('villagers', 'neighbors');
    });
    this.hudEl.querySelector('#btn-quest-obj')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      quest.action();
    });
    this.hudEl.querySelector('#btn-journal')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.onOpenJournal();
    });
    this.hudEl.querySelector('#btn-mute')?.addEventListener('click', () => {
      this.actions.onToggleMute();
    });
    this.hudEl.querySelector('#btn-settings')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.openSheet('settings');
    });
  }

  private openRadialWheel(): void {
    if (this.radialOpen) return;
    this.radialOpen = true;
    this.radialHoverTool = this.lastState?.selectedTool ?? null;
    this.releaseJoystick();
    this.renderRadialWheel();
  }

  private closeRadialWheel(equipTool?: ToolId): void {
    if (this.toolHoldTimer !== null) {
      window.clearTimeout(this.toolHoldTimer);
      this.toolHoldTimer = null;
    }
    const chosen = equipTool ?? this.radialHoverTool;
    this.radialOpen = false;
    this.radialHoverTool = null;
    this.radialEl.innerHTML = '';
    if (chosen) {
      this.actions.selectTool(chosen);
    }
    this.rerenderCurrent();
  }

  private renderRadialWheel(): void {
    if (!this.radialOpen) {
      this.radialEl.innerHTML = '';
      return;
    }
    const radius = 88;
    const activeTool = this.lastState?.selectedTool ?? 'smart';
    const slicesHtml = RADIAL_TOOLS.map((tool, i) => {
      const ang = (i / RADIAL_TOOLS.length) * Math.PI * 2 - Math.PI / 2;
      const rx = Math.round(Math.cos(ang) * radius);
      const ry = Math.round(Math.sin(ang) * radius);
      const isSelected = activeTool === tool.id || this.radialHoverTool === tool.id;
      return `
        <button
          class="ss-radial-slice ${isSelected ? 'active' : ''}"
          data-radial-tool="${tool.id}"
          style="--rx:${rx}px;--ry:${ry}px"
          aria-label="${tool.label}"
        >
          <span class="icon">${ICONS[tool.icon]}</span>
          <span>${tool.label}</span>
        </button>
      `;
    }).join('');

    const centerMeta = RADIAL_TOOLS.find((t) => t.id === (this.radialHoverTool ?? activeTool));
    this.radialEl.innerHTML = `
      <div class="ss-radial-backdrop" id="ss-radial-backdrop">
        <div class="ss-radial-wheel" role="menu" aria-label="Quick-Equip Tool Wheel">
          <div class="ss-radial-center">
            <span>${centerMeta ? centerMeta.label : 'Tools'}</span>
          </div>
          ${slicesHtml}
        </div>
      </div>
    `;

    this.radialEl.querySelector('#ss-radial-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.closeRadialWheel(undefined);
      }
    });
    this.radialEl.querySelectorAll<HTMLButtonElement>('[data-radial-tool]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.actions.onSoundClick();
        this.closeRadialWheel(btn.dataset.radialTool as ToolId);
      });
      btn.addEventListener('pointerenter', () => {
        this.radialHoverTool = btn.dataset.radialTool as ToolId;
      });
    });
  }

  private renderControls(
    state: GameState,
    visible: boolean,
    interactTarget: InteractTarget | null
  ): void {
    this.controlsEl.classList.toggle('hidden', !visible);
    if (!visible) return;

    const activeCrop = getCrop(state.selectedSeed);
    const seedCount = state.seeds[state.selectedSeed] ?? 0;
    const bed =
      interactTarget?.kind === 'bed' && interactTarget.bedId !== undefined
        ? state.beds[interactTarget.bedId]
        : null;
    const showSeedChip = Boolean(
      bed && (bed.state === 'tilled' || bed.state === 'untilled' || bed.state === 'overgrown')
    );
    const showCompostChip = Boolean(
      bed && state.compost > 0 && (bed.state === 'tilled' || bed.state === 'growing')
    );
    const compostActive = state.selectedTool === 'compost';
    const mgKind = this.getMiniGameForTarget(state, interactTarget);

    const activeToolMeta =
      RADIAL_TOOLS.find((t) => t.id === state.selectedTool) ??
      ({ id: 'smart', label: 'Tools', icon: 'smart' } as const);

    const sig = [
      interactTarget?.id ?? 'none',
      interactTarget?.label ?? '',
      interactTarget?.prompt ?? '',
      interactTarget?.icon ?? '',
      interactTarget?.highlight ?? 'default',
      interactTarget?.badge ? '1' : '0',
      mgKind ?? '',
      state.selectedTool,
      showSeedChip ? `${state.selectedSeed}:${seedCount}` : '',
      showCompostChip ? `${state.compost}:${compostActive ? 1 : 0}` : '',
      this.isTouchHint ? 't' : 'k',
    ].join('|');

    if (sig === this.lastInteractSig) return;
    this.lastInteractSig = sig;

    const iconMarkup =
      interactTarget && interactTarget.icon in ICONS
        ? ICONS[interactTarget.icon as keyof typeof ICONS]
        : ICONS.spark;
    const labelText = interactTarget ? interactTarget.label : 'Explore';
    const toneClass =
      interactTarget?.highlight === 'gold'
        ? 'tone-gold'
        : interactTarget?.highlight === 'story'
          ? 'tone-story'
          : interactTarget?.highlight === 'locked'
            ? 'tone-locked'
            : '';

    this.interactEl.className = 'interact-cluster';
    this.interactEl.innerHTML = `
      ${
        interactTarget
          ? `<div class="interact-prompt-pill">${escapeHtml(interactTarget.prompt)}${mgKind ? ' · Play' : ''}</div>`
          : ''
      }
      <div class="interact-row" style="gap:8px;align-items:flex-end">
        ${
          showSeedChip || showCompostChip
            ? `<div class="bed-quick-chips">
                ${
                  showSeedChip && activeCrop
                    ? `<button class="quick-chip-btn" id="btn-seed-cycle" title="Switch seed">
                        <span class="seed-dot" style="background:${activeCrop.primaryColor}"></span>
                        <span>${escapeHtml(shortCropLabel(activeCrop.name))} ×${seedCount}</span>
                      </button>`
                    : ''
                }
                ${
                  showCompostChip
                    ? `<button class="quick-chip-btn ${compostActive ? 'active' : ''}" id="btn-compost-toggle" title="Toggle compost">
                        <span class="icon">${ICONS.compost}</span>
                        <span>${compostActive ? 'Compost ON' : `Compost ×${state.compost}`}</span>
                      </button>`
                    : ''
                }
              </div>`
            : ''
        }
        <button class="ss-action-btn tool" id="btn-tool-wheel" title="Hold for tool wheel" aria-label="Equip tool: ${activeToolMeta.label}">
          <span class="icon">${ICONS[activeToolMeta.icon]}</span>
          <span class="ss-action-btn-lbl">${activeToolMeta.label}</span>
        </button>
        <button class="ss-action-btn jump" id="btn-jump" title="Jump (Space)" aria-label="Jump">
          <span class="icon">${ICONS.jump}</span>
          <span class="ss-action-btn-lbl">Jump</span>
        </button>
        <button
          class="interact-btn ${interactTarget ? `active ${toneClass}` : ''}"
          id="btn-interact"
          aria-label="${escapeHtml(interactTarget ? interactTarget.prompt : 'Interact')}"
        >
          ${interactTarget?.badge ? `<span class="badge-dot">!</span>` : ''}
          <span class="icon">${iconMarkup}</span>
          <span class="interact-btn-label">${escapeHtml(labelText)}</span>
          <span class="interact-key-hint">E</span>
        </button>
      </div>
    `;

    this.interactEl.querySelector('#btn-interact')?.addEventListener('click', () => {
      const latestState = this.lastState;
      const latestTarget = this.lastInteractTarget;
      const activeMg = this.getMiniGameForTarget(latestState, latestTarget);
      if (activeMg && latestState && latestTarget) {
        this.launchMiniGameForBed(activeMg, latestState, latestTarget);
        return;
      }
      this.actions.onInteract();
    });
    this.interactEl.querySelector('#btn-jump')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.actions.onJump();
    });
    const toolBtn = this.interactEl.querySelector('#btn-tool-wheel');
    let openedByHold = false;
    toolBtn?.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      openedByHold = false;
      if (this.toolHoldTimer !== null) window.clearTimeout(this.toolHoldTimer);
      this.toolHoldTimer = window.setTimeout(() => {
        openedByHold = true;
        this.toolHoldTimer = null;
        this.actions.onSoundClick();
        this.openRadialWheel();
      }, 220);
    });
    toolBtn?.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      if (this.toolHoldTimer !== null) {
        window.clearTimeout(this.toolHoldTimer);
        this.toolHoldTimer = null;
      }
      if (!openedByHold) {
        this.actions.onSoundClick();
        this.openRadialWheel();
      }
    });
    toolBtn?.addEventListener('pointercancel', () => {
      if (this.toolHoldTimer !== null) {
        window.clearTimeout(this.toolHoldTimer);
        this.toolHoldTimer = null;
      }
    });
    this.interactEl.querySelector('#btn-seed-cycle')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.onCycleSeed();
    });
    this.interactEl.querySelector('#btn-compost-toggle')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.onToggleCompost();
    });
  }

  /* ------------------------------------------------------------
     DDLC-STYLE DIALOGUE + RELIABLE VOICE BLIP DISPATCH
     ------------------------------------------------------------ */
  private emitVoiceBlipsForView(view: ActiveDialogueView): void {
    const nodeKey = `${view.isCard ? 'card' : view.speaker}|${view.scriptTitle}|${view.fullText}`;
    if (nodeKey !== this.lastDialogueNodeKey) {
      this.lastDialogueNodeKey = nodeKey;
      this.lastRevealedLength = 0;
    }

    const curLen = view.visibleText.length;
    if (curLen <= this.lastRevealedLength) return;

    const delta = view.visibleText.slice(this.lastRevealedLength);
    this.lastRevealedLength = curLen;

    if (view.isCard) return;

    // Avoid firing dozens of simultaneous blips when the player taps to instant-finish a line
    if (!view.isTyping && delta.length > 4) return;

    let emittedAny = false;
    for (const char of delta) {
      if (!/\s/.test(char)) {
        emittedAny = true;
        window.dispatchEvent(
          new CustomEvent('sprout:voice-blip', {
            detail: { characterId: view.speaker, char, emotion: view.expression },
          })
        );
      }
    }

    if (emittedAny) {
      this.pulsePortraitSpeaking();
    }
  }

  private pulsePortraitSpeaking(): void {
    const wrap = this.vnEl.querySelector('.vn-portrait-wrap');
    if (!wrap) return;
    wrap.classList.add('speaking');
    if (this.speakingTimer !== null) window.clearTimeout(this.speakingTimer);
    this.speakingTimer = window.setTimeout(() => {
      this.vnEl.querySelector('.vn-portrait-wrap')?.classList.remove('speaking');
      this.speakingTimer = null;
    }, 150);
  }

  public renderDialogue(view: ActiveDialogueView | null, state: GameState): void {
    const active = Boolean(view && view.active);
    this.lastDialogueActive = active;

    if (!view || !view.active) {
      this.vnEl.innerHTML = '';
      this.lastSpeakerKey = '';
      this.lastDialogueNodeKey = '';
      this.lastRevealedLength = 0;
      this.dialogueLogOpen = false;
      if (this.speakingTimer !== null) {
        window.clearTimeout(this.speakingTimer);
        this.speakingTimer = null;
      }
      return;
    }

    this.releaseJoystick();
    if (this.miniGames.isActive()) this.miniGames.destroy();
    this.activeMiniGame = null;
    this.isHarvesting = false;

    this.emitVoiceBlipsForView(view);

    const logEntries = this.dialogueLogOpen ? this.actions.getDialogueLog() : [];
    const logOverlayHtml = this.dialogueLogOpen
      ? `<div class="vn-log-overlay" id="vn-log-overlay">
          <div class="vn-log-panel">
            <div class="vn-log-header">
              <span>Dialogue Log</span>
              <button class="vn-log-close" id="btn-vn-log-close" type="button" aria-label="Close Log">✕</button>
            </div>
            <div class="vn-log-scroll" id="vn-log-scroll">
              ${
                logEntries.length === 0
                  ? `<div class="vn-log-empty">No recent lines yet.</div>`
                  : logEntries
                      .map((entry) => {
                        const ep = VILLAGERS[entry.speaker];
                        return `<div class="vn-log-row">
                          <div class="vn-log-speaker" style="color:${ep.color}">
                            <span>${escapeHtml(ep.name)}</span>
                            <span class="vn-log-expr">${escapeHtml(entry.expression)}</span>
                          </div>
                          <div class="vn-log-text">${escapeHtml(entry.text)}</div>
                        </div>`;
                      })
                      .join('')
              }
            </div>
          </div>
        </div>`
      : '';

    if (view.isCard) {
      this.lastSpeakerKey = `card_${view.scriptTitle}`;
      this.vnEl.innerHTML = `
        <div class="vn-layer" id="vn-backdrop">
          <div class="vn-stage vn-card-mode">
            <div class="vn-box" id="vn-box">
              <div class="vn-nameplate" style="background:#f7e4c3;border-color:#8a5a34;color:#4f2e15">
                <span class="icon">${ICONS.sign}</span>
                <span>${escapeHtml(view.scriptTitle)}</span>
              </div>
              <p class="vn-text"><span id="vn-visible-text">${escapeHtml(view.visibleText)}</span>${view.isTyping ? '<span class="vn-cursor"></span>' : ''}</p>
              ${view.canAdvance ? `<div class="vn-advance-cue"><span>Tap</span><span>▼</span></div>` : ''}
            </div>
          </div>
        </div>
      `;
    } else {
      const profile = VILLAGERS[view.speaker];
      const vs = state.villagers[view.speaker];
      const speakerKey = `${view.speaker}_${view.expression}`;
      const shouldBounce = speakerKey !== this.lastSpeakerKey;
      this.lastSpeakerKey = speakerKey;
      const canGiftNow = !vs.giftedToday && getAllGiftableItems(state, view.speaker).length > 0 && !view.scriptTitle.startsWith('Daily Gift');

      this.vnEl.innerHTML = `
        <div class="vn-layer" id="vn-backdrop">
          <div class="vn-stage">
            <div class="vn-portrait-wrap expr-${view.expression} ${shouldBounce ? 'bounce' : ''} ${view.isTyping ? 'speaking' : ''}" style="--speaker-aura:${profile.borderColor}66">
              <div class="vn-portrait-aura"></div>
              ${renderPortraitSvg(view.speaker, view.expression)}
            </div>
            ${
              view.choices.length > 0
                ? `<div class="vn-choices">
                    ${view.choices
                      .map(
                        (ch, i) => `
                          <button class="vn-choice-btn" data-choice="${i}">
                            <span class="vn-choice-key">${i + 1}</span>
                            <span>${escapeHtml(ch.label)}</span>
                          </button>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
            <div class="vn-box" id="vn-box">
              <div class="vn-nameplate" style="background:${profile.nameplateBg};border-color:${profile.borderColor};color:${profile.color}">
                <span>${profile.name}</span>
                <span class="vn-name-role">${escapeHtml(profile.title)}</span>
                <span class="vn-name-heart">♥${vs.hearts}</span>
              </div>
              <div class="vn-box-actions">
                ${
                  canGiftNow
                    ? `<button class="vn-mini-btn vn-gift-btn" id="btn-vn-gift" type="button" title="Give Daily Gift">🎁 Gift</button>`
                    : ''
                }
                <button class="vn-mini-btn" id="btn-vn-log" type="button" title="Dialogue History Log">Log</button>
              </div>
              <div class="vn-chapter-tag">${escapeHtml(view.scriptTitle)}</div>
              <p class="vn-text"><span id="vn-visible-text">${escapeHtml(view.visibleText)}</span>${view.isTyping ? '<span class="vn-cursor"></span>' : ''}</p>
              ${view.canAdvance ? `<div class="vn-advance-cue"><span>Tap</span><span>▼</span></div>` : ''}
            </div>
          </div>
          ${logOverlayHtml}
        </div>
      `;
    }

    const logScroll = this.vnEl.querySelector<HTMLDivElement>('#vn-log-scroll');
    if (logScroll) {
      logScroll.scrollTop = logScroll.scrollHeight;
    }

    this.vnEl.querySelector('#btn-vn-log')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions.onSoundClick();
      this.dialogueLogOpen = !this.dialogueLogOpen;
      this.renderDialogue(view, state);
    });
    this.vnEl.querySelector('#btn-vn-log-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions.onSoundClick();
      this.dialogueLogOpen = false;
      this.renderDialogue(view, state);
    });
    this.vnEl.querySelector('#vn-log-overlay')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.target === e.currentTarget) {
        this.dialogueLogOpen = false;
        this.renderDialogue(view, state);
      }
    });
    this.vnEl.querySelector('#btn-vn-gift')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions.onSoundClick();
      this.actions.giftVillager(view.speaker);
    });

    this.vnEl.querySelector('#vn-box')?.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.dialogueLogOpen) return;
      this.actions.advanceDialogue();
    });
    this.vnEl.querySelector('#vn-backdrop')?.addEventListener('click', (e) => {
      if (this.dialogueLogOpen) return;
      if ((e.target as HTMLElement).closest('.vn-choice-btn, .vn-mini-btn, .vn-log-panel')) return;
      this.actions.advanceDialogue();
    });
    this.vnEl.querySelectorAll<HTMLButtonElement>('[data-choice]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.actions.onSoundClick();
        this.actions.chooseDialogue(Number(btn.dataset.choice));
      });
    });
  }

  public updateDialogueTextOnly(view: ActiveDialogueView | null): void {
    if (!view || !view.active) return;
    this.emitVoiceBlipsForView(view);
    const textSpan = this.vnEl.querySelector('#vn-visible-text');
    if (textSpan) {
      textSpan.textContent = view.visibleText;
    } else {
      const textEl = this.vnEl.querySelector('.vn-text');
      if (textEl) textEl.textContent = view.visibleText;
    }
  }

  private renderOtaBanner(state: GameState, ota: OtaSnapshot): void {
    const showBanner =
      !this.onTitleScreen &&
      state.started &&
      !this.otaBannerDismissed &&
      (ota.status === 'available' || ota.status === 'ready');
    const sig = showBanner
      ? `${ota.status}|${ota.remoteVersion ?? ''}|${ota.message}`
      : 'hidden';
    if (sig === this.lastOtaSig) return;
    this.lastOtaSig = sig;

    if (!showBanner) {
      this.otaEl.innerHTML = '';
      return;
    }
    this.otaEl.innerHTML = `
      <div class="ota-banner">
        <div class="ota-banner-text">
          <strong>${ota.status === 'ready' ? 'Update Ready!' : 'New garden update!'}</strong>
          <span>${escapeHtml(ota.remoteVersion ? `Version ${ota.remoteVersion} available.` : ota.message)}</span>
        </div>
        <button class="btn btn-sage" id="btn-ota-apply">${ota.status === 'ready' ? 'Restart' : 'Update'}</button>
        <button class="sheet-close" id="btn-ota-dismiss" aria-label="Dismiss"><span class="icon">${ICONS.close}</span></button>
      </div>
    `;
    this.otaEl.querySelector('#btn-ota-apply')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.installUpdate();
    });
    this.otaEl.querySelector('#btn-ota-dismiss')?.addEventListener('click', () => {
      this.otaBannerDismissed = true;
      this.lastOtaSig = 'hidden';
      this.otaEl.innerHTML = '';
    });
  }

  private renderSheet(state: GameState, ota: OtaSnapshot): void {
    // Allow Settings modal on Title Screen even before state.started is true
    const allowedOnTitle = this.onTitleScreen && this.sheet === 'settings';
    if (this.sheet === 'none' || (!state.started && !allowedOnTitle)) {
      if (this.lastSheetSig !== 'none') {
        this.lastSheetSig = 'none';
        this.sheetEl.innerHTML = '';
      }
      return;
    }

    const sheetSig = [
      this.sheet,
      this.sheetTab,
      this.onTitleScreen ? 'title' : 'game',
      state.coins,
      state.compost,
      state.weather,
      state.settings.musicEnabled ? '1' : '0',
      state.settings.sfxEnabled ? '1' : '0',
      state.settings.hapticsEnabled ? '1' : '0',
      state.settings.highQuality ? '1' : '0',
      state.settings.showFps ? '1' : '0',
      state.settings.timeSpeed,
      ota.status,
      ota.remoteVersion ?? '',
      ota.message,
      state.year,
      state.heirloomSeeds,
      state.beehives,
      state.wateringCanLevel,
      state.hoeLevel,
      state.basketLevel,
      state.weeds,
      state.scarecrowBuilt ? '1' : '0',
      state.greenhouseUnlocked ? '1' : '0',
      state.expansionEast ? '1' : '0',
      state.expansionWest ? '1' : '0',
      state.roofColor,
      state.pet,
      state.cropOfTheDay,
      `${state.decor.stonePaths ? 1 : 0}${state.decor.flowerArch ? 1 : 0}${state.decor.pennantGarland ? 1 : 0}`,
      state.portContract ? `${state.portContract.id}:${state.portContract.completed ? 1 : 0}` : '',
      this.activeMachineId,
      Object.values(state.machines)
        .map((m) => `${m.unlocked ? 1 : 0}${m.busy ? 1 : 0}${m.ready ? 1 : 0}${Math.round(m.progress * 10)}`)
        .join(','),
      state.orchard.map((o) => `${o.species ?? '-'}:${o.mature ? 1 : 0}:${o.fruitReady ? 1 : 0}`).join(','),
      state.beds.filter((b) => b.state !== 'locked').length,
      state.beds.filter((b) => b.hasSprinkler).length,
      state.discoveredCrops.length,
      state.contracts.filter((c) => c.completed).length,
      state.letters.filter((l) => !l.read || (l.reward && !l.rewardClaimed)).length,
      state.unlockedJournalPages?.length ?? 1,
      `${state.personality?.shy ?? 0},${state.personality?.bold ?? 0},${state.personality?.teasing ?? 0}`,
      VILLAGER_ORDER.map((vid) => `${state.villagers[vid].xp}:${state.villagers[vid].giftedToday ? 1 : 0}`).join(','),
      Object.values(state.harvested).join(','),
      Object.values(state.goldHarvested).join(','),
      Object.values(state.pantry).join(','),
      Object.values(state.seeds).join(','),
      this.activeMachineId,
      this.activeOrchardIdx,
    ].join('|');

    if (sheetSig === this.lastSheetSig) return;
    this.lastSheetSig = sheetSig;

    let title = '';
    let headerMetaHtml = '';
    let tabsHtml = '';
    let bodyHtml = '';

    if (this.sheet === 'market') {
      title = "Sora's Market Stall";
      const cotdCrop = getCrop(state.cropOfTheDay);
      headerMetaHtml = `<span class="sheet-coin-pill"><span class="icon">${ICONS.coin}</span><span>${state.coins.toLocaleString()}</span></span>`;
      const tab = this.sheetTab || 'seeds';
      tabsHtml = `
        <button class="sheet-tab ${tab === 'seeds' ? 'active' : ''}" data-tab="seeds">Seeds</button>
        <button class="sheet-tab ${tab === 'sell' ? 'active' : ''}" data-tab="sell">Sell Harvest</button>
        <button class="sheet-tab ${tab === 'contracts' ? 'active' : ''}" data-tab="contracts">Contracts</button>
      `;

      const cotdBanner = cotdCrop
        ? `<div class="card" style="grid-column:1/-1;background:linear-gradient(135deg,#fff5d6,#ffe59e);border-color:#d49a2a;">
            <div class="card-left">
              <div class="crop-swatch" style="background:${cotdCrop.primaryColor}">2×</div>
              <div class="card-info">
                <div class="card-title">Crop of the Day: ${escapeHtml(cotdCrop.name)} <span class="mini-tag surge">2× PRICE!</span></div>
                <div class="card-sub">Today's market chalk special pays ${getCropSellPrice(cotdCrop.id, state)}c each!</div>
              </div>
            </div>
          </div>`
        : '';

      if (tab === 'seeds') {
        const list = CROP_LIST.filter((c) => isCropPurchasable(c, state.year, state.discoveredCrops));
        bodyHtml = `<div class="sheet-grid">${cotdBanner}${list
          .map((c) => {
            const cost = getSeedBuyPrice(c.id, state);
            const own = state.seeds[c.id] ?? 0;
            const isCotd = state.cropOfTheDay === c.id;
            return `
              <div class="card">
                <div class="card-left">
                  <div class="crop-swatch" style="background:linear-gradient(135deg,${c.primaryColor},${c.secondaryColor})">${c.name.charAt(0)}</div>
                  <div class="card-info">
                    <div class="card-title">
                      ${c.name}
                      ${isCotd ? `<span class="mini-tag surge">2× Today</span>` : ''}
                      ${c.isHeirloom ? `<span class="mini-tag heirloom">Heirloom</span>` : c.isHybrid ? `<span class="mini-tag hybrid">Hybrid</span>` : ''}
                      ${own > 0 ? `<span class="mini-tag">Bag: ${own}</span>` : ''}
                    </div>
                    <div class="card-sub">${c.growSeconds}s · Sell ${getCropSellPrice(c.id, state)}c</div>
                  </div>
                </div>
                <div style="display:flex;gap:5px">
                  <button class="btn btn-sage" data-buy-seed="${c.id}" data-qty="1" ${state.coins < cost ? 'disabled' : ''}>${cost}c</button>
                  <button class="btn btn-soft" data-buy-seed="${c.id}" data-qty="5" ${state.coins < cost * 5 ? 'disabled' : ''}>×5</button>
                </div>
              </div>
            `;
          })
          .join('')}</div>`;
      } else if (tab === 'sell') {
        const stocked = CROP_LIST.filter((c) => (state.harvested[c.id] ?? 0) > 0);
        const goldStocked = CROP_LIST.filter((c) => (state.goldHarvested[c.id] ?? 0) > 0);
        const pantryStocked = PANTRY_ITEMS.filter((p) => (state.pantry[p.id] ?? 0) > 0);
        if (stocked.length === 0 && goldStocked.length === 0 && pantryStocked.length === 0) {
          bodyHtml = `<div class="sheet-grid">${cotdBanner}<div class="card"><div class="card-sub">Your harvest basket is empty right now. Grow crops, forage, or craft artisan goods to sell in Oakhaven!</div></div></div>`;
        } else {
          const regularCards = stocked.map((c) => {
            const qty = state.harvested[c.id] ?? 0;
            const entry = state.market[c.id];
            const price = getCropSellPrice(c.id, state);
            const isCotd = state.cropOfTheDay === c.id;
            const trendTag = isCotd
              ? `<span class="mini-tag surge">2× TODAY ★</span>`
              : entry?.trend === 'surge'
                ? `<span class="mini-tag surge">SURGE ▲▲</span>`
                : entry?.trend === 'up'
                  ? `<span class="mini-tag up">Rising ▲</span>`
                  : entry?.trend === 'down'
                    ? `<span class="mini-tag down">Low ▼</span>`
                    : '';
            return `
              <div class="card">
                <div class="card-left">
                  <div class="crop-swatch" style="background:linear-gradient(135deg,${c.primaryColor},${c.secondaryColor})">${qty}</div>
                  <div class="card-info">
                    <div class="card-title">${c.name} ${trendTag}</div>
                    <div class="card-sub">${price}c ea · ${(price * qty).toLocaleString()}c all</div>
                  </div>
                </div>
                <div style="display:flex;gap:5px">
                  <button class="btn btn-gold" data-sell="${c.id}" data-all="0">1</button>
                  <button class="btn btn-sage" data-sell="${c.id}" data-all="1">All</button>
                </div>
              </div>
            `;
          });
          const goldCards = goldStocked.map((c) => {
            const qty = state.goldHarvested[c.id] ?? 0;
            const price = Math.round(getCropSellPrice(c.id, state) * 1.8);
            return `
              <div class="card" style="border-color:#d49a2a;">
                <div class="card-left">
                  <div class="crop-swatch" style="background:linear-gradient(135deg,#ffd966,${c.primaryColor})">★${qty}</div>
                  <div class="card-info">
                    <div class="card-title">Gold ${c.name} <span class="mini-tag heirloom">Gold ★</span></div>
                    <div class="card-sub">${price}c ea (or put in Seed Maker for 3× seeds!)</div>
                  </div>
                </div>
                <div style="display:flex;gap:5px">
                  <button class="btn btn-gold" data-sell-gold="${c.id}" data-all="0">1</button>
                  <button class="btn btn-sage" data-sell-gold="${c.id}" data-all="1">All</button>
                </div>
              </div>
            `;
          });
          const pantryCards = pantryStocked.map((p) => {
            const qty = state.pantry[p.id] ?? 0;
            const price = getPantrySellPrice(p.id, state);
            return `
              <div class="card">
                <div class="card-left">
                  <div class="crop-swatch" style="background:${p.color}">${qty}</div>
                  <div class="card-info">
                    <div class="card-title">${escapeHtml(p.name)} <span class="mini-tag up">${p.category}</span></div>
                    <div class="card-sub">${price}c ea · ${(price * qty).toLocaleString()}c all</div>
                  </div>
                </div>
                <div style="display:flex;gap:5px">
                  <button class="btn btn-gold" data-sell-pantry="${p.id}" data-all="0">1</button>
                  <button class="btn btn-sage" data-sell-pantry="${p.id}" data-all="1">All</button>
                </div>
              </div>
            `;
          });
          bodyHtml = `<div class="sheet-grid">${cotdBanner}${[...goldCards, ...pantryCards, ...regularCards].join('')}</div>`;
        }
      } else {
        const port = state.portContract;
        const portCard = port
          ? (() => {
              const crop = getCrop(port.cropId);
              const have = state.harvested[port.cropId] ?? 0;
              const daysLeft = Math.max(0, port.expiresDay - state.totalDays);
              const canShip = !port.completed && have >= port.qty;
              return `
                <div class="card" style="grid-column:1/-1;border-color:#4f7c9e;background:linear-gradient(135deg,#eef7ff,#dfeeff);">
                  <div class="card-left">
                    <div class="crop-swatch" style="background:#5c8db3">⚓</div>
                    <div class="card-info">
                      <div class="card-title">Delivery Port: ${escapeHtml(port.title)} <span class="mini-tag surge">${daysLeft}d left</span></div>
                      <div class="card-sub">Bulk: ${port.qty}× ${crop?.name ?? port.cropId} (${have}/${port.qty}) · ${port.rewardCoins}c + ${port.rewardRep} rep${port.rewardHeirloom ? ' + 1 Heirloom Seed!' : ''}</div>
                    </div>
                  </div>
                  <button class="btn ${port.completed ? 'btn-soft' : 'btn-gold'}" id="btn-port-contract" ${canShip ? '' : 'disabled'}>
                    ${port.completed ? 'Shipped!' : 'Ship Bulk'}
                  </button>
                </div>`;
            })()
          : '';
        bodyHtml = `<div class="sheet-grid">${portCard}${state.contracts
          .map((ct) => {
            const crop = getCrop(ct.cropId);
            const v = VILLAGERS[ct.villagerId];
            const have = state.harvested[ct.cropId] ?? 0;
            const canTurnIn = !ct.completed && have >= ct.qty;
            return `
              <div class="card">
                <div class="card-left">
                  <div class="crop-swatch" style="background:${v.borderColor}">${v.name.charAt(0)}</div>
                  <div class="card-info">
                    <div class="card-title">
                      ${escapeHtml(ct.title)}
                      ${ct.exotic ? `<span class="mini-tag surge">Exotic</span>` : ''}
                    </div>
                    <div class="card-sub">
                      ${v.name}: ${ct.qty}× ${crop?.name ?? ct.cropId} (${have}/${ct.qty}) · ${ct.rewardCoins}c + ♥
                    </div>
                  </div>
                </div>
                <button class="btn ${ct.completed ? 'btn-soft' : 'btn-sage'}" data-contract="${ct.id}" ${canTurnIn ? '' : 'disabled'}>
                  ${ct.completed ? 'Done' : 'Deliver'}
                </button>
              </div>
            `;
          })
          .join('')}</div>`;
      }
    } else if (this.sheet === 'build') {
      title = "Barnaby's Timber Workshop";
      const discountPct = Math.round(getBarnabyDiscount(state) * 100);
      headerMetaHtml = `
        <span class="sheet-coin-pill"><span class="icon">${ICONS.coin}</span><span>${state.coins.toLocaleString()}</span></span>
        ${discountPct > 0 ? `<span class="mini-tag up">Barnaby -${discountPct}%</span>` : ''}
      `;
      const unlockedCount = state.beds.filter((b) => b.state !== 'locked').length;
      const maxBeds = 16 + (state.expansionEast ? 4 : 0) + (state.expansionWest ? 4 : 0);
      const bedCost = getBedUnlockCost(unlockedCount, state);
      const sprinklerCount = state.beds.filter((b) => b.hasSprinkler).length;
      const sprCost = getSprinklerCost(sprinklerCount, state);
      const ghCost = getGreenhouseCost(state);
      const scCost = getScarecrowCost(state);
      const hiveCost = getBeehiveCost(state.beehives, state);
      const wcCost = getWateringCanCost(state.wateringCanLevel, state);
      const hoeCost = getHoeUpgradeCost(state.hoeLevel, state);
      const basketCost = getBasketUpgradeCost(state.basketLevel, state);
      const eastCost = getExpansionCost('east', state);
      const westCost = getExpansionCost('west', state);
      const compostCost = 18;

      bodyHtml = `
        <div class="sheet-grid">
          <div class="card">
            <div class="card-info">
              <div class="card-title">Raised Garden Bed (${unlockedCount}/${maxBeds})</div>
              <div class="card-sub">Expand your homestead with another cedar bed ready to plant.</div>
            </div>
            <button class="btn btn-sage" id="btn-build-bed" ${unlockedCount >= maxBeds || state.coins < bedCost ? 'disabled' : ''}>
              ${unlockedCount >= maxBeds ? 'Maxed' : `${bedCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Copper Sprinkler (${sprinklerCount})</div>
              <div class="card-sub">Waters its own bed AND all 4 touching neighbors with mist.</div>
            </div>
            <button class="btn btn-sage" id="btn-buy-sprinkler" ${sprinklerCount >= unlockedCount || state.coins < sprCost ? 'disabled' : ''}>
              ${sprinklerCount >= unlockedCount ? 'Full' : `${sprCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Glass Greenhouse ${state.greenhouseUnlocked ? '<span class="mini-tag up">Built</span>' : ''}</div>
              <div class="card-sub">Repairs back row (4 beds) for out-of-season crops &amp; +85% speed.</div>
            </div>
            <button class="btn btn-gold" id="btn-buy-greenhouse" ${state.greenhouseUnlocked || state.coins < ghCost ? 'disabled' : ''}>
              ${state.greenhouseUnlocked ? 'Built' : `${ghCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Straw-Hat Scarecrow ${state.scarecrowBuilt ? '<span class="mini-tag up">Built</span>' : ''}</div>
              <div class="card-sub">Automatically scares crows away from your outdoor crops!</div>
            </div>
            <button class="btn btn-sage" id="btn-buy-scarecrow" ${state.scarecrowBuilt || state.coins < scCost ? 'disabled' : ''}>
              ${state.scarecrowBuilt ? 'Built' : `${scCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Meadow Beehive (${state.beehives}/2)</div>
              <div class="card-sub">Produces floral Honey variants influenced by nearby flowers!</div>
            </div>
            <button class="btn btn-sage" id="btn-buy-beehive" ${state.beehives >= 2 || state.coins < hiveCost ? 'disabled' : ''}>
              ${state.beehives >= 2 ? 'Maxed' : `${hiveCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Watering Can · ${TOOL_TIER_NAMES[state.wateringCanLevel]}</div>
              <div class="card-sub">Wider mini-game sweet spot + splashes neighboring beds!</div>
            </div>
            <button class="btn btn-sage" id="btn-upgrade-can" ${state.wateringCanLevel >= 4 || state.coins < wcCost ? 'disabled' : ''}>
              ${state.wateringCanLevel >= 4 ? 'Gold ✓' : `${wcCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Garden Hoe · ${TOOL_TIER_NAMES[state.hoeLevel]}</div>
              <div class="card-sub">Widens weed-clearing &amp; tilling Swift Prep bonus window.</div>
            </div>
            <button class="btn btn-sage" id="btn-upgrade-hoe" ${state.hoeLevel >= 4 || state.coins < hoeCost ? 'disabled' : ''}>
              ${state.hoeLevel >= 4 ? 'Gold ✓' : `${hoeCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Harvest Basket · ${TOOL_TIER_NAMES[state.basketLevel]}</div>
              <div class="card-sub">Stronger pull speed &amp; higher Gold Star crop chance!</div>
            </div>
            <button class="btn btn-sage" id="btn-upgrade-basket" ${state.basketLevel >= 4 || state.coins < basketCost ? 'disabled' : ''}>
              ${state.basketLevel >= 4 ? 'Gold ✓' : `${basketCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Craft Compost (Weeds: ${state.weeds})</div>
              <div class="card-sub">Turn 2 cleared weeds into 1 rich compost scoop (or buy below).</div>
            </div>
            <div style="display:flex;gap:5px">
              <button class="btn btn-gold" id="btn-craft-compost" ${state.weeds < 2 ? 'disabled' : ''}>2→1</button>
              <button class="btn btn-sage" data-buy-compost="1" ${state.coins < compostCost ? 'disabled' : ''}>${compostCost}c</button>
            </div>
          </div>

          ${(['jam_maker', 'tea_dryer', 'flour_mill', 'seed_maker'] as const)
            .map((mid) => {
              const meta = ARTISAN_MACHINES[mid];
              const cost = getMachineUnlockCost(mid, state);
              const built = state.machines[mid].unlocked;
              return `
                <div class="card">
                  <div class="card-info">
                    <div class="card-title">${meta.name} ${built ? '<span class="mini-tag up">Built</span>' : ''}</div>
                    <div class="card-sub">${meta.description}</div>
                  </div>
                  <button class="btn btn-sage" data-unlock-machine="${mid}" ${built || state.coins < cost ? 'disabled' : ''}>
                    ${built ? 'Built' : `${cost}c`}
                  </button>
                </div>`;
            })
            .join('')}

          <div class="card">
            <div class="card-info">
              <div class="card-title">East Plot Deed ${state.expansionEast ? '<span class="mini-tag up">Owned</span>' : ''}</div>
              <div class="card-sub">Unlocks 4 adjacent raised beds east of your homestead!</div>
            </div>
            <button class="btn btn-gold" data-buy-expansion="east" ${state.expansionEast || state.coins < eastCost ? 'disabled' : ''}>
              ${state.expansionEast ? 'Owned' : `${eastCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">West Plot Deed ${state.expansionWest ? '<span class="mini-tag up">Owned</span>' : ''}</div>
              <div class="card-sub">Unlocks 4 adjacent raised beds west of your homestead!</div>
            </div>
            <button class="btn btn-gold" data-buy-expansion="west" ${state.expansionWest || state.coins < westCost ? 'disabled' : ''}>
              ${state.expansionWest ? 'Owned' : `${westCost}c`}
            </button>
          </div>
        </div>
      `;
    } else if (this.sheet === 'kitchen') {
      title = "Rowan's Farmhouse";
      headerMetaHtml = `<span class="sheet-coin-pill"><span class="icon">${ICONS.coin}</span><span>${state.coins.toLocaleString()}</span></span>`;
      const tab = this.sheetTab || 'cook';
      tabsHtml = `
        <button class="sheet-tab ${tab === 'cook' ? 'active' : ''}" data-tab="cook">Kitchen</button>
        <button class="sheet-tab ${tab === 'homestead' ? 'active' : ''}" data-tab="homestead">Homestead</button>
      `;

      if (tab === 'cook') {
        const buffSec = Math.ceil(state.kitchenBuffTimer);
        const buffBanner =
          buffSec > 0
            ? `<div class="card" style="grid-column:1/-1;background:#eef9e6;border-color:#69ad55;">
                <div class="card-info"><div class="card-title">Cozy Hearth Buff Active! (+25% growth speed · ${buffSec}s)</div></div>
              </div>`
            : '';
        bodyHtml = `<div class="sheet-grid">${buffBanner}${COOKING_RECIPES.map((r) => {
          const canCook = r.ingredients.every((ing) => {
            const have = ing.source === 'harvested' ? (state.harvested[ing.id] ?? 0) : (state.pantry[ing.id] ?? 0);
            return have >= ing.qty;
          });
          const ingSummary = r.ingredients
            .map((ing) => {
              const have = ing.source === 'harvested' ? (state.harvested[ing.id] ?? 0) : (state.pantry[ing.id] ?? 0);
              return `${ing.label} (${have}/${ing.qty})`;
            })
            .join(' + ');
          return `
            <div class="card">
              <div class="card-info">
                <div class="card-title">${escapeHtml(r.name)}</div>
                <div class="card-sub">${escapeHtml(ingSummary)}</div>
                <div class="card-sub" style="opacity:0.85">${escapeHtml(r.description)}</div>
              </div>
              <button class="btn btn-gold" data-cook="${r.id}" ${canCook ? '' : 'disabled'}>Cook</button>
            </div>`;
        }).join('')}</div>`;
      } else {
        const roofCards = ROOF_PALETTES.map((p) => {
          const active = state.roofColor === p.id;
          return `
            <div class="card">
              <div class="card-left">
                <div class="crop-swatch" style="background:${p.hex}"></div>
                <div class="card-info">
                  <div class="card-title">${p.name} Roof</div>
                  <div class="card-sub">${active ? 'Currently painted' : p.cost === 0 ? 'Free' : `${p.cost}c`}</div>
                </div>
              </div>
              <button class="btn ${active ? 'btn-soft' : 'btn-sage'}" data-roof="${p.id}" ${active || state.coins < p.cost ? 'disabled' : ''}>
                ${active ? 'Active' : 'Paint'}
              </button>
            </div>`;
        }).join('');

        const decorDefs: Array<{ key: keyof GameState['decor']; label: string; desc: string }> = [
          { key: 'stonePaths', label: 'Stepping Stone Paths', desc: 'Instanced mossy flagstones connecting yard & machines.' },
          { key: 'flowerArch', label: 'Blossom Garden Arch', desc: 'Trellis archway framed in climbing spring flowers.' },
          { key: 'pennantGarland', label: 'Pennant Garland', desc: 'Festive pastel flags strung toward the windmill!' },
        ];
        const decorCards = decorDefs.map((d) => {
          const owned = state.decor[d.key];
          const cost = getDecorCost(d.key, state);
          return `
            <div class="card">
              <div class="card-info">
                <div class="card-title">${d.label} ${owned ? '<span class="mini-tag up">Placed</span>' : ''}</div>
                <div class="card-sub">${d.desc}</div>
              </div>
              <button class="btn btn-sage" data-decor="${d.key}" ${owned || state.coins < cost ? 'disabled' : ''}>
                ${owned ? 'Placed' : `${cost}c`}
              </button>
            </div>`;
        }).join('');

        const petCard = `
          <div class="card" style="grid-column:1/-1;background:linear-gradient(135deg,#fff8e8,#f5ebd6);">
            <div class="card-info">
              <div class="card-title">Homestead Companion ${state.pet !== 'none' ? `<span class="mini-tag up">${state.pet === 'dog' ? 'Pip (Dog)' : 'Mochi (Cat)'}</span>` : ''}</div>
              <div class="card-sub">Follows Rowan across Cloverhollow and digs up bonus coins, compost &amp; seeds!</div>
            </div>
            <div style="display:flex;gap:6px">
              <button class="btn ${state.pet === 'dog' ? 'btn-gold' : 'btn-sage'}" data-adopt-pet="dog">${state.pet === 'dog' ? 'Pip ✓' : 'Adopt Dog (120c)'}</button>
              <button class="btn ${state.pet === 'cat' ? 'btn-gold' : 'btn-sage'}" data-adopt-pet="cat">${state.pet === 'cat' ? 'Mochi ✓' : 'Adopt Cat (120c)'}</button>
            </div>
          </div>`;

        bodyHtml = `<div class="sheet-grid">${petCard}${roofCards}${decorCards}</div>`;
      }
    } else if (this.sheet === 'artisan') {
      const mid = this.activeMachineId;
      const meta = ARTISAN_MACHINES[mid];
      const m = state.machines[mid];
      title = meta.name;
      headerMetaHtml = `<span class="sheet-coin-pill"><span class="icon">${ICONS.coin}</span><span>${state.coins.toLocaleString()}</span></span>`;

      if (!m.unlocked) {
        const cost = getMachineUnlockCost(mid, state);
        bodyHtml = `<div class="sheet-grid"><div class="card" style="grid-column:1/-1">
          <div class="card-info"><div class="card-title">Build ${meta.name}</div><div class="card-sub">${meta.description}</div></div>
          <button class="btn btn-gold" data-unlock-machine="${mid}" ${state.coins < cost ? 'disabled' : ''}>Build (${cost}c)</button>
        </div></div>`;
      } else if (m.ready) {
        const outName = mid === 'seed_maker' ? `${m.outputQty}× ${getCrop(m.outputId)?.name ?? m.outputId} Seed` : `${m.outputQty}× ${getPantryItem(m.outputId)?.name ?? m.outputId}`;
        bodyHtml = `<div class="sheet-grid"><div class="card" style="grid-column:1/-1;border-color:#d49a2a;">
          <div class="card-info"><div class="card-title">Ready to Collect!</div><div class="card-sub">${escapeHtml(outName)}</div></div>
          <button class="btn btn-gold" id="btn-collect-machine">Collect</button>
        </div></div>`;
      } else if (m.busy) {
        bodyHtml = `<div class="sheet-grid"><div class="card" style="grid-column:1/-1">
          <div class="card-info"><div class="card-title">Crafting in Progress (${Math.round(m.progress * 100)}%)</div><div class="card-sub">Check back soon — a golden READY badge will float above the machine!</div></div>
        </div></div>`;
      } else if (mid === 'seed_maker') {
        const goldCards = CROP_LIST.filter((c) => (state.goldHarvested[c.id] ?? 0) > 0).map(
          (c) => `<div class="card" style="border-color:#d49a2a">
            <div class="card-info"><div class="card-title">Gold ${c.name} (${state.goldHarvested[c.id]}) <span class="mini-tag heirloom">3× Seeds</span></div><div class="card-sub">Converts into 3× high-grade seeds!</div></div>
            <button class="btn btn-gold" data-start-machine="seed_maker" data-input="${c.id}" data-source="gold">Make</button>
          </div>`
        );
        const regCards = CROP_LIST.filter((c) => (state.harvested[c.id] ?? 0) > 0).map(
          (c) => `<div class="card">
            <div class="card-info"><div class="card-title">${c.name} (${state.harvested[c.id]})</div><div class="card-sub">Converts into 2× seeds!</div></div>
            <button class="btn btn-sage" data-start-machine="seed_maker" data-input="${c.id}" data-source="harvested">Make</button>
          </div>`
        );
        bodyHtml =
          goldCards.length === 0 && regCards.length === 0
            ? `<div class="card"><div class="card-sub">Harvest crops first (Gold Star crops yield 3× seeds!).</div></div>`
            : `<div class="sheet-grid">${[...goldCards, ...regCards].join('')}</div>`;
      } else {
        const inputs = getMachineInputs(mid);
        bodyHtml = `<div class="sheet-grid">${inputs
          .map((opt) => {
            const have = opt.source === 'harvested' ? (state.harvested[opt.inputId] ?? 0) : (state.pantry[opt.inputId] ?? 0);
            return `<div class="card">
              <div class="card-info">
                <div class="card-title">${opt.label} (${have})</div>
                <div class="card-sub">→ ${opt.outputLabel} (${meta.processSeconds}s)</div>
              </div>
              <button class="btn btn-sage" data-start-machine="${mid}" data-input="${opt.inputId}" data-source="${opt.source}" ${have < 1 ? 'disabled' : ''}>Load</button>
            </div>`;
          })
          .join('')}</div>`;
      }
    } else if (this.sheet === 'orchard') {
      const slot = state.orchard[this.activeOrchardIdx];
      title = `Orchard Plot #${this.activeOrchardIdx + 1}`;
      headerMetaHtml = `<span class="sheet-coin-pill"><span class="icon">${ICONS.coin}</span><span>${state.coins.toLocaleString()}</span></span>`;
      if (!slot || !slot.species) {
        bodyHtml = `<div class="sheet-grid">${(['apple', 'peach', 'cherry'] as const)
          .map((sp) => {
            const meta = FRUIT_TREES[sp];
            return `<div class="card">
              <div class="card-left">
                <div class="crop-swatch" style="background:${meta.fruitColor}">●</div>
                <div class="card-info">
                  <div class="card-title">${meta.name}</div>
                  <div class="card-sub">Grows in ${meta.growSeconds}s, bears fruit every ${meta.fruitCycleSeconds}s forever!</div>
                </div>
              </div>
              <button class="btn btn-sage" data-plant-tree="${sp}" ${state.coins < meta.saplingCost ? 'disabled' : ''}>${meta.saplingCost}c</button>
            </div>`;
          })
          .join('')}</div>`;
      } else {
        const meta = FRUIT_TREES[slot.species];
        bodyHtml = `<div class="card">
          <div class="card-info">
            <div class="card-title">${meta.name}</div>
            <div class="card-sub">${slot.fruitReady ? 'Fruit is ripe on the branches — close and tap Pick!' : slot.mature ? `Next harvest: ${Math.round(slot.fruitTimer * 100)}%` : `Sapling growth: ${Math.round(slot.growthProgress * 100)}%`}</div>
          </div>
        </div>`;
      }
    } else if (this.sheet === 'villagers' || this.sheet === 'season') {
      title = 'Journal & Almanac';
      const defaultTab = this.sheet === 'season' ? 'season' : 'neighbors';
      const tab = this.sheetTab || defaultTab;
      const unreadCount = state.letters.filter((l) => !l.read).length;
      const prog = getPrestigeProgress(state);

      tabsHtml = `
        <button class="sheet-tab ${tab === 'neighbors' ? 'active' : ''}" data-tab="neighbors">Neighbors</button>
        <button class="sheet-tab ${tab === 'bag' ? 'active' : ''}" data-tab="bag">Bag</button>
        <button class="sheet-tab ${tab === 'letters' ? 'active' : ''}" data-tab="letters">Mailbox${unreadCount > 0 ? ` (${unreadCount})` : ''}</button>
        <button class="sheet-tab ${tab === 'almanac' ? 'active' : ''}" data-tab="almanac">Hybrids</button>
        <button class="sheet-tab ${tab === 'season' ? 'active' : ''}" data-tab="season">Year ${state.year}${prog.ready ? ' !' : ''}</button>
      `;

      if (tab === 'bag') {
        const sortLabel: Record<InventorySortMode, string> = {
          name: 'Sort: Name',
          qty: 'Sort: Stack',
          value: 'Sort: Value',
        };
        const cat = this.bagCategory;
        const sortFn = <T extends { name: string; qty: number; value: number }>(arr: T[]): T[] => {
          return arr.sort((a, b) => {
            if (state.inventorySort === 'qty') return b.qty - a.qty || a.name.localeCompare(b.name);
            if (state.inventorySort === 'value') return b.value - a.value || a.name.localeCompare(b.name);
            return a.name.localeCompare(b.name);
          });
        };

        let itemsHtml = '';
        if (cat === 'seeds') {
          const seeds = sortFn(
            CROP_LIST.filter((c) => (state.seeds[c.id] ?? 0) > 0).map((c) => ({
              id: c.id,
              name: c.name,
              qty: state.seeds[c.id] ?? 0,
              value: getSeedBuyPrice(c.id, state),
              color: c.primaryColor,
            }))
          );
          itemsHtml =
            seeds.length === 0
              ? `<div class="card"><div class="card-sub">No seeds packed yet. Visit Sora's Stall in Oakhaven Market Square!</div></div>`
              : `<div class="sheet-grid">${seeds
                  .map(
                    (s) => `
                <div class="card">
                  <div class="card-left">
                    <div class="crop-swatch" style="background:${s.color}">×${s.qty}</div>
                    <div class="card-info">
                      <div class="card-title">${escapeHtml(s.name)} Seed</div>
                      <div class="card-sub">Stack: ${s.qty} · ${s.value}c</div>
                    </div>
                  </div>
                  <button class="btn ${state.selectedSeed === s.id ? 'btn-gold' : 'btn-sage'}" data-bag-seed="${s.id}">
                    ${state.selectedSeed === s.id ? 'Ready' : 'Select'}
                  </button>
                </div>`
                  )
                  .join('')}</div>`;
        } else if (cat === 'crops') {
          const crops = sortFn(
            CROP_LIST.filter((c) => (state.harvested[c.id] ?? 0) > 0).map((c) => ({
              id: c.id,
              name: c.name,
              qty: state.harvested[c.id] ?? 0,
              value: getCropSellPrice(c.id, state),
              color: c.primaryColor,
            }))
          );
          itemsHtml =
            crops.length === 0
              ? `<div class="card"><div class="card-sub">Harvest ripe crops to fill your basket!</div></div>`
              : `<div class="sheet-grid">${crops
                  .map(
                    (c) => `
                <div class="card">
                  <div class="card-left">
                    <div class="crop-swatch" style="background:${c.color}">×${c.qty}</div>
                    <div class="card-info">
                      <div class="card-title">${escapeHtml(c.name)}</div>
                      <div class="card-sub">${c.value}c each · ${(c.value * c.qty).toLocaleString()}c stack</div>
                    </div>
                  </div>
                </div>`
                  )
                  .join('')}</div>`;
        } else if (cat === 'gifts') {
          const gifts = sortFn(
            CROP_LIST.filter((c) => (state.harvested[c.id] ?? 0) > 0).map((c) => ({
              id: c.id,
              name: c.name,
              qty: state.harvested[c.id] ?? 0,
              value: getCropSellPrice(c.id, state),
              color: c.primaryColor,
              lovedBy: VILLAGER_ORDER.filter((vid) => VILLAGERS[vid].favoriteCrops.includes(c.id))
                .map((vid) => VILLAGERS[vid].name)
                .join(', '),
            }))
          );
          itemsHtml =
            gifts.length === 0
              ? `<div class="card"><div class="card-sub">Grow crops to wrap as heartfelt village gifts!</div></div>`
              : `<div class="sheet-grid">${gifts
                  .map(
                    (g) => `
                <div class="card">
                  <div class="card-left">
                    <div class="crop-swatch" style="background:${g.color}">×${g.qty}</div>
                    <div class="card-info">
                      <div class="card-title">${escapeHtml(g.name)}</div>
                      <div class="card-sub">${g.lovedBy ? `Loved by ${g.lovedBy}` : 'Nice village gift'}</div>
                    </div>
                  </div>
                  <button class="btn ${state.heldGiftCropId === g.id && state.selectedTool === 'gift' ? 'btn-gold' : 'btn-sage'}" data-bag-gift="${g.id}">
                    ${state.heldGiftCropId === g.id && state.selectedTool === 'gift' ? 'Held' : 'Hold'}
                  </button>
                </div>`
                  )
                  .join('')}</div>`;
        } else {
          itemsHtml = `<div class="sheet-grid">${RADIAL_TOOLS.map(
            (t) => `
              <div class="card">
                <div class="card-left">
                  <div class="crop-swatch" style="background:#f3e3c3"><span class="icon">${ICONS[t.icon]}</span></div>
                  <div class="card-info">
                    <div class="card-title">${t.label === 'Can' ? `Watering Can (T${state.wateringCanLevel})` : t.label}</div>
                    <div class="card-sub">Quick-equip via Tool Wheel</div>
                  </div>
                </div>
                <button class="btn ${state.selectedTool === t.id ? 'btn-gold' : 'btn-sage'}" data-bag-tool="${t.id}">
                  ${state.selectedTool === t.id ? 'Equipped' : 'Equip'}
                </button>
              </div>`
          ).join('')}</div>`;
        }

        bodyHtml = `
          <div class="ss-bag-toolbar">
            <div class="ss-bag-cats">
              <button class="ss-bag-cat-btn ${cat === 'seeds' ? 'active' : ''}" data-bag-cat="seeds">Seeds</button>
              <button class="ss-bag-cat-btn ${cat === 'crops' ? 'active' : ''}" data-bag-cat="crops">Crops</button>
              <button class="ss-bag-cat-btn ${cat === 'gifts' ? 'active' : ''}" data-bag-cat="gifts">Gifts</button>
              <button class="ss-bag-cat-btn ${cat === 'tools' ? 'active' : ''}" data-bag-cat="tools">Tools</button>
            </div>
            <button class="btn btn-soft" id="btn-bag-sort" style="min-height:36px">${sortLabel[state.inventorySort]}</button>
          </div>
          ${itemsHtml}
        `;
      } else if (tab === 'neighbors') {
        const dominant = getDominantTrait(state);
        const pers = state.personality ?? { shy: 0, bold: 0, teasing: 0 };
        const traitBanner = `
          <div class="card ss-trait-card">
            <div class="card-info">
              <div class="card-title">
                Rowan’s Vibe
                ${dominant ? `<span class="mini-tag ss-trait-badge trait-${dominant}">${traitLabel(dominant)}</span>` : `<span class="mini-tag">Growing</span>`}
              </div>
              <div class="card-sub">
                Shy ${pers.shy} · Bold ${pers.bold} · Teasing ${pers.teasing} — Mei’s follow-up lines reflect your dominant trait!
              </div>
            </div>
          </div>
        `;
        bodyHtml = `${traitBanner}<div class="sheet-grid">${VILLAGER_ORDER.map((vid) => {
          const p = VILLAGERS[vid];
          const vs = state.villagers[vid];
          const xpPct = vs.hearts >= 10 ? 100 : vs.xp % 100;
          const canGift = !vs.giftedToday && getAllGiftableItems(state, vid).length > 0;
          return `
            <div class="card ${vid === 'mei' ? 'ss-mei-card' : ''}">
              <div class="card-left">
                <div class="villager-avatar">${renderPortraitSvg(vid, vid === 'mei' && vs.hearts >= 3 ? 'blush' : 'happy')}</div>
                <div class="card-info">
                  <div class="card-title">${p.name} <span class="mini-tag">${p.title}</span>${vs.giftedToday ? ' <span class="mini-tag">Gifted ✓</span>' : ''}</div>
                  <div class="heart-bar">${'♥'.repeat(vs.hearts)}<span style="opacity:0.25">${'♥'.repeat(10 - vs.hearts)}</span></div>
                  <div class="ss-xp-bar-wrap" aria-label="Bond progress ${xpPct}%">
                    <div class="ss-xp-bar"><div class="ss-xp-fill" style="width:${xpPct}%;background:${vid === 'mei' ? '#e36387' : p.borderColor}"></div></div>
                    <span class="ss-xp-text">${vs.hearts >= 10 ? 'MAX' : `${xpPct}/100`}</span>
                  </div>
                  <div class="card-sub">${p.perkSummary(vs.hearts)}</div>
                </div>
              </div>
              <div style="display:flex;flex-direction:column;gap:5px">
                <button class="btn btn-sage" data-talk="${vid}">Talk</button>
                <button class="btn btn-gold" data-gift="${vid}" ${canGift ? '' : 'disabled'}>Gift</button>
              </div>
            </div>
          `;
        }).join('')}</div>`;
      } else if (tab === 'letters') {
        bodyHtml = state.letters
          .slice()
          .reverse()
          .map((l) => {
            const p = VILLAGERS[l.from];
            return `
              <div class="card card-col ss-letter-card ${l.handwritten ? 'handwritten' : ''}">
                <div class="ss-letter-header">
                  <span class="ss-wax-seal" style="background:${p.color}" aria-hidden="true">♥</span>
                  <div class="card-title" style="color:${p.color}">
                    ${escapeHtml(l.subject)}
                    <span class="mini-tag">From ${p.name} · ${l.dayStamp}</span>
                    ${l.isStoryLetter ? '<span class="mini-tag hybrid">Keepsake</span>' : ''}
                  </div>
                </div>
                <div class="ss-letter-body">${escapeHtml(l.body)}</div>
                ${l.signOff ? `<div class="ss-letter-signoff">— ${escapeHtml(l.signOff)}</div>` : ''}
                ${
                  l.reward && !l.rewardClaimed
                    ? `<div style="display:flex;justify-content:flex-end;margin-top:4px">
                        <button class="btn btn-gold" data-claim-letter="${l.id}">Claim Gift</button>
                      </div>`
                    : ''
                }
              </div>
            `;
          })
          .join('');
      } else if (tab === 'granny') {
        const unlockedPages = state.unlockedJournalPages ?? ['page_1'];
        bodyHtml = `
          <div class="card">
            <div class="card-info">
              <div class="card-title">Grandmother’s Field Journal (${unlockedPages.length}/${GRANDMOTHER_JOURNAL_PAGES.length} Pages Found)</div>
              <div class="card-sub">Weathered parchment pages tucked around Cloverhollow’s past. Harvest crops, grow hybrids, and bond with Mei to discover them all.</div>
            </div>
          </div>
          <div class="sheet-grid">
            ${GRANDMOTHER_JOURNAL_PAGES.map((page) => {
              const found = unlockedPages.includes(page.id);
              return `
                <div class="card card-col ss-journal-page ${found ? 'unlocked' : 'locked'}">
                  <div class="card-title">
                    Page ${page.pageNumber} · ${found ? escapeHtml(page.title) : 'Locked Entry'}
                    <span class="mini-tag">${found ? escapeHtml(page.seasonNote) : 'Discoverable'}</span>
                  </div>
                  ${
                    found
                      ? `<div class="ss-journal-body">${escapeHtml(page.body)}</div>`
                      : `<div class="card-sub" style="font-style:italic">Hint: ${escapeHtml(page.hint)}</div>`
                  }
                </div>
              `;
            }).join('')}
          </div>
        `;
      } else if (tab === 'almanac') {
        const discovered = state.discoveredCrops.length;
        bodyHtml = `
          <div class="card">
            <div class="card-info">
              <div class="card-title">Botanical Almanac (${discovered}/${CROP_LIST.length} Discovered)</div>
              <div class="card-sub">Plant compatible partners in touching beds. Beehives, Mei's hearts, and the Ancient Heart-Tree nurture rare hybrids!</div>
            </div>
          </div>
          <div class="sheet-grid">
            ${HYBRID_RECIPES.map((r) => {
              const res = getCrop(r.resultId);
              const pa = getCrop(r.parentA);
              const pb = getCrop(r.parentB);
              const found = state.discoveredCrops.includes(r.resultId);
              return `
                <div class="card">
                  <div class="card-left">
                    <div class="crop-swatch" style="background:${found ? res?.primaryColor : '#c7baa5'}">${found ? '★' : '?'}</div>
                    <div class="card-info">
                      <div class="card-title">${found ? res?.name : 'Undiscovered Hybrid'} <span class="mini-tag hybrid">${pa?.name ?? r.parentA} + ${pb?.name ?? r.parentB}</span></div>
                      <div class="card-sub">${r.hint}</div>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        `;
      } else {
        bodyHtml = `
          <div class="sheet-grid">
            <div class="card card-col span-2">
              <div class="card-title">
                <span class="icon">${ICONS.heirloom}</span>
                <span>Golden Heirloom Seeds: ${state.heirloomSeeds}</span>
              </div>
              <div class="card-sub">
                Permanent bonus: <strong>+${state.heirloomSeeds * 25}% sell value</strong> &amp; <strong>+${state.heirloomSeeds * 10}% growth speed</strong>.
                Higher Years unlock Starlight Turnips (Y2+) and Golden Roses (Y3+) forever!
              </div>
            </div>

            <div class="card card-col span-2">
              <div class="card-title">Year ${state.year} Homestead Milestones</div>
              <div class="card-sub">Coins Earned: ${state.stats.totalCoinsEarned.toLocaleString()} / ${prog.coinsGoal.toLocaleString()}</div>
              <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (state.stats.totalCoinsEarned / prog.coinsGoal) * 100)}%"></div></div>
              <div class="card-sub" style="margin-top:6px">Garden Beds Unlocked: ${prog.unlockedBeds} / ${prog.bedsGoal}</div>
              <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (prog.unlockedBeds / prog.bedsGoal) * 100)}%"></div></div>
              <div class="card-sub" style="margin-top:6px">Total Harvests: ${state.stats.totalHarvests} / ${prog.harvestsGoal}</div>
              <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (state.stats.totalHarvests / prog.harvestsGoal) * 100)}%"></div></div>
              <button class="btn btn-gold" id="btn-prestige" style="margin-top:10px" ${prog.ready ? '' : 'disabled'}>
                ${prog.ready ? `Begin Year ${state.year + 1} (+${prog.pendingHeirloomSeeds} Heirloom Seeds)` : 'Complete Milestones to Advance'}
              </button>
            </div>

            <div class="card">
              <div class="card-info">
                <div class="card-title">Blossom Lanterns ${state.cosmetics.blossomLanterns ? '<span class="mini-tag up">Owned</span>' : ''}</div>
                <div class="card-sub">Rose-pink glowing lantern glass across the valley.</div>
              </div>
              <button class="btn btn-gold" data-cosmetic="blossomLanterns" ${state.cosmetics.blossomLanterns || state.heirloomSeeds < COSMETIC_COSTS.blossomLanterns ? 'disabled' : ''}>
                ${state.cosmetics.blossomLanterns ? 'Active' : `${COSMETIC_COSTS.blossomLanterns} ★`}
              </button>
            </div>

            <div class="card">
              <div class="card-info">
                <div class="card-title">Golden Weathervane ${state.cosmetics.goldenWeathervane ? '<span class="mini-tag up">Owned</span>' : ''}</div>
                <div class="card-sub">Radiant spinning golden crystal crowning the windmill.</div>
              </div>
              <button class="btn btn-gold" data-cosmetic="goldenWeathervane" ${state.cosmetics.goldenWeathervane || state.heirloomSeeds < COSMETIC_COSTS.goldenWeathervane ? 'disabled' : ''}>
                ${state.cosmetics.goldenWeathervane ? 'Active' : `${COSMETIC_COSTS.goldenWeathervane} ★`}
              </button>
            </div>

            <div class="card">
              <div class="card-info">
                <div class="card-title">Aurora Fireflies ${state.cosmetics.auroraFireflies ? '<span class="mini-tag up">Owned</span>' : ''}</div>
                <div class="card-sub">Magical aqua-blue fireflies drifting through twilight nights.</div>
              </div>
              <button class="btn btn-gold" data-cosmetic="auroraFireflies" ${state.cosmetics.auroraFireflies || state.heirloomSeeds < COSMETIC_COSTS.auroraFireflies ? 'disabled' : ''}>
                ${state.cosmetics.auroraFireflies ? 'Active' : `${COSMETIC_COSTS.auroraFireflies} ★`}
              </button>
            </div>
          </div>
        `;
      }
    } else if (this.sheet === 'settings') {
      const isMuted = !state.settings.musicEnabled && !state.settings.sfxEnabled;
      title = this.onTitleScreen ? 'Settings' : 'Pause & Settings';
      headerMetaHtml = `<span class="ss-ota-pill ${escapeHtml(ota.status)}">${escapeHtml(ota.status)}</span>`;

      bodyHtml = `
        ${
          !this.onTitleScreen
            ? `<div class="ss-pause-quickbar">
                <button class="btn btn-sage" id="btn-pause-resume"><span class="icon">${ICONS.play}</span><span>Resume</span></button>
                <button class="btn btn-soft" id="btn-pause-journal"><span class="icon">${ICONS.journal}</span><span>Journal</span></button>
                <button class="btn btn-soft" id="btn-pause-recenter"><span class="icon">${ICONS.recenter}</span><span>Recenter</span></button>
                <button class="btn btn-gold" id="btn-pause-title"><span class="icon">${ICONS.home}</span><span>Title Screen</span></button>
              </div>`
            : ''
        }

        <div class="settings-cols">
          <div class="settings-col">
            <div class="setting-row">
              <span>Master Audio</span>
              <button class="toggle-btn ${!isMuted ? 'on' : ''}" id="btn-settings-mute">${isMuted ? 'MUTED' : 'SOUND ON'}</button>
            </div>
            <div class="setting-row">
              <span>Music &amp; Rain</span>
              <button class="toggle-btn ${state.settings.musicEnabled ? 'on' : ''}" data-toggle="musicEnabled">${state.settings.musicEnabled ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <span>Sound Effects &amp; Voices</span>
              <button class="toggle-btn ${state.settings.sfxEnabled ? 'on' : ''}" data-toggle="sfxEnabled">${state.settings.sfxEnabled ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <span>Graphics Quality</span>
              <button class="toggle-btn ${state.settings.highQuality ? 'on' : ''}" data-toggle="highQuality">${state.settings.highQuality ? 'HIGH' : 'BALANCED'}</button>
            </div>
            <div class="setting-row">
              <span>FPS Counter</span>
              <button class="toggle-btn ${state.settings.showFps ? 'on' : ''}" data-toggle="showFps">${state.settings.showFps ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <span>Haptic Feedback</span>
              <button class="toggle-btn ${state.settings.hapticsEnabled ? 'on' : ''}" data-toggle="hapticsEnabled">${state.settings.hapticsEnabled ? 'ON' : 'OFF'}</button>
            </div>
            ${
              !this.onTitleScreen
                ? `<div class="setting-row">
                    <span>Daylight Pace</span>
                    <button class="toggle-btn on" id="btn-time-speed">${state.settings.timeSpeed.toUpperCase()}</button>
                  </div>
                  <div class="setting-row">
                    <span>Atmosphere Preview</span>
                    <div style="display:flex;gap:5px">
                      <button class="btn btn-soft" id="btn-skip-phase">Next Time</button>
                      <button class="btn btn-soft" id="btn-toggle-rain">${state.weather === 'rain' ? 'Clear' : 'Rain'}</button>
                    </div>
                  </div>`
                : ''
            }
          </div>

          <div class="settings-col">
            <div class="card card-col">
              <div class="card-title">
                <span>OTA Updates (v${escapeHtml(ota.currentVersion)})</span>
                <span class="ss-ota-pill ${escapeHtml(ota.status)}">${escapeHtml(ota.status)}</span>
              </div>
              <div class="card-sub">${escapeHtml(ota.message)}</div>
              <div style="display:flex;gap:7px;margin-top:6px;flex-wrap:wrap">
                <button class="btn btn-sage" id="btn-check-ota">${ota.status === 'checking' ? 'Checking...' : 'Check Updates'}</button>
                ${
                  ota.status === 'available' || ota.status === 'ready'
                    ? `<button class="btn btn-gold" id="btn-install-ota">${ota.status === 'ready' ? 'Restart & Apply' : 'Download'}</button>`
                    : ''
                }
              </div>
            </div>

            ${
              !this.onTitleScreen
                ? `<div class="card card-col">
                    <div class="card-title">Save Backup</div>
                    <div class="card-sub">Auto-saved locally. Export or restore a JSON backup anytime.</div>
                    <div style="display:flex;gap:7px;margin-top:6px;flex-wrap:wrap">
                      <button class="btn btn-soft" id="btn-export-save">Export JSON</button>
                      <label class="btn btn-soft" style="cursor:pointer;display:inline-flex;align-items:center">
                        Import JSON
                        <input type="file" accept="application/json,.json" id="input-import-save" style="display:none" />
                      </label>
                      <button class="btn btn-coral" id="btn-reset-save">Reset Farm</button>
                    </div>
                  </div>`
                : ''
            }
          </div>
        </div>
      `;
    }

    this.sheetEl.innerHTML = `
      <div class="sheet-backdrop" id="sheet-backdrop">
        <div class="sheet" role="dialog" aria-label="${escapeHtml(title)}">
          <div class="sheet-header">
            <div class="sheet-header-left">
              <h2>${escapeHtml(title)}</h2>
              ${headerMetaHtml}
            </div>
            <button class="sheet-close" id="btn-sheet-close" aria-label="Close"><span class="icon">${ICONS.close}</span></button>
          </div>
          ${tabsHtml ? `<div class="sheet-tabs">${tabsHtml}</div>` : ''}
          <div class="sheet-body">${bodyHtml}</div>
        </div>
      </div>
    `;

    // Wire close & backdrop
    this.sheetEl.querySelector('#btn-sheet-close')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.openSheet('none');
      if (this.onTitleScreen) this.rerenderCurrent();
    });
    this.sheetEl.querySelector('#sheet-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.actions.openSheet('none');
        if (this.onTitleScreen) this.rerenderCurrent();
      }
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.onSoundClick();
        this.sheetTab = btn.dataset.tab!;
        this.lastSheetSig = '';
        this.renderSheet(state, this.lastOta ?? ota);
      });
    });

    // Pause quickbar bindings
    this.sheetEl.querySelector('#btn-pause-resume')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.openSheet('none');
    });
    this.sheetEl.querySelector('#btn-pause-journal')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.onOpenJournal();
    });
    this.sheetEl.querySelector('#btn-pause-recenter')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.recenterCamera();
      this.actions.openSheet('none');
    });
    this.sheetEl.querySelector('#btn-pause-title')?.addEventListener('click', () => {
      this.returnToTitleScreen();
    });

    // Market bindings
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-buy-seed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.buySeed(btn.dataset.buySeed!, Number(btn.dataset.qty));
      });
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-sell]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.sellCrop(btn.dataset.sell!, btn.dataset.all === '1');
      });
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-sell-gold]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.sellGoldCrop(btn.dataset.sellGold!, btn.dataset.all === '1');
      });
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-sell-pantry]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.sellPantryItem(btn.dataset.sellPantry!, btn.dataset.all === '1');
      });
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-contract]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.completeContract(btn.dataset.contract!);
      });
    });
    this.sheetEl.querySelector('#btn-port-contract')?.addEventListener('click', () => this.actions.completePortContract());

    // Build & Phase 2 bindings
    this.sheetEl.querySelector('#btn-build-bed')?.addEventListener('click', () => this.actions.unlockNextBed());
    this.sheetEl.querySelector('#btn-buy-sprinkler')?.addEventListener('click', () => this.actions.buySprinkler());
    this.sheetEl.querySelector('#btn-buy-greenhouse')?.addEventListener('click', () => this.actions.buyGreenhouse());
    this.sheetEl.querySelector('#btn-buy-scarecrow')?.addEventListener('click', () => this.actions.buyScarecrow());
    this.sheetEl.querySelector('#btn-buy-beehive')?.addEventListener('click', () => this.actions.buyBeehive());
    this.sheetEl.querySelector('#btn-upgrade-can')?.addEventListener('click', () => this.actions.upgradeWateringCan());
    this.sheetEl.querySelector('#btn-upgrade-hoe')?.addEventListener('click', () => this.actions.upgradeHoe());
    this.sheetEl.querySelector('#btn-upgrade-basket')?.addEventListener('click', () => this.actions.upgradeBasket());
    this.sheetEl.querySelector('#btn-craft-compost')?.addEventListener('click', () => this.actions.craftCompostFromWeeds());
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-buy-compost]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.buyCompost(Number(btn.dataset.buyCompost)));
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-unlock-machine]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.unlockMachine(btn.dataset.unlockMachine as ArtisanMachineId));
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-start-machine]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.actions.startMachine(
          btn.dataset.startMachine as ArtisanMachineId,
          btn.dataset.input!,
          btn.dataset.source as 'harvested' | 'pantry' | 'gold'
        )
      );
    });
    this.sheetEl.querySelector('#btn-collect-machine')?.addEventListener('click', () =>
      this.actions.collectMachine(this.activeMachineId)
    );
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-plant-tree]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.actions.plantFruitTree(this.activeOrchardIdx, btn.dataset.plantTree as FruitTreeSpecies)
      );
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-cook]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.cookRecipe(btn.dataset.cook!));
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-roof]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.setRoofColor(btn.dataset.roof as RoofColorId));
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-decor]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.actions.buyDecor(btn.dataset.decor as keyof GameState['decor'])
      );
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-adopt-pet]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.adoptPet(btn.dataset.adoptPet as PetKind));
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-buy-expansion]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.actions.buyExpansion(btn.dataset.buyExpansion as 'east' | 'west')
      );
    });

    // Villager & letter bindings
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-talk]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.talkToVillager(btn.dataset.talk as VillagerId));
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-gift]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.giftVillager(btn.dataset.gift as VillagerId));
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-claim-letter]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.claimLetter(btn.dataset.claimLetter!));
    });

    // Inventory Bag bindings (#95)
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-bag-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.onSoundClick();
        this.bagCategory = btn.dataset.bagCat as BagCategory;
        this.lastSheetSig = '';
        this.renderSheet(state, this.lastOta ?? ota);
      });
    });
    this.sheetEl.querySelector('#btn-bag-sort')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.onCycleInventorySort();
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-bag-seed]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.selectSeed(btn.dataset.bagSeed!));
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-bag-gift]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.onSelectHeldGift(btn.dataset.bagGift!));
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-bag-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.onSoundClick();
        this.actions.selectTool(btn.dataset.bagTool as ToolId);
      });
    });

    // Prestige & cosmetics
    this.sheetEl.querySelector('#btn-prestige')?.addEventListener('click', () => this.actions.startNewSeason());
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-cosmetic]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.actions.buyCosmetic(btn.dataset.cosmetic as keyof GameState['cosmetics'])
      );
    });

    // Settings & OTA
    this.sheetEl.querySelector('#btn-settings-mute')?.addEventListener('click', () => {
      this.actions.onToggleMute();
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.actions.toggleSetting(
          btn.dataset.toggle as 'musicEnabled' | 'sfxEnabled' | 'hapticsEnabled' | 'highQuality' | 'showFps'
        )
      );
    });
    this.sheetEl.querySelector('#btn-time-speed')?.addEventListener('click', () => this.actions.cycleTimeSpeed());
    this.sheetEl.querySelector('#btn-skip-phase')?.addEventListener('click', () => this.actions.skipTimePhase());
    this.sheetEl.querySelector('#btn-toggle-rain')?.addEventListener('click', () => this.actions.toggleRain());
    this.sheetEl.querySelector('#btn-check-ota')?.addEventListener('click', () => this.actions.checkUpdates());
    this.sheetEl.querySelector('#btn-install-ota')?.addEventListener('click', () => this.actions.installUpdate());
    this.sheetEl.querySelector('#btn-export-save')?.addEventListener('click', () => this.actions.exportSave());
    this.sheetEl.querySelector('#btn-reset-save')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.openConfirm({
        title: 'Reset Homestead?',
        body: 'This will reset your Sprout & Soil homestead back to Year 1 Spring Day 1.',
        confirmLabel: 'Reset Farm',
        onConfirm: () => {
          this.onTitleScreen = false;
          this.sheet = 'none';
          this.lastTitleSig = '';
          this.lastHudSig = '';
          this.lastSheetSig = '';
          this.actions.resetSave();
        },
      });
    });
    this.sheetEl.querySelector('#input-import-save')?.addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const text = await file.text();
      this.onTitleScreen = false;
      this.actions.importSave(text);
    });
  }
}

/* ------------------------------------------------------------
   HELPERS
   ------------------------------------------------------------ */
function detectExistingSave(state: GameState): boolean {
  try {
    const raw = localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as Partial<GameState> | null;
    if (!parsed || typeof parsed !== 'object') return false;
    if (parsed.started === true) return true;
  } catch {
    // Fall through to in-memory check
  }
  return (
    state.stats.totalHarvests > 0 ||
    state.stats.weedsCleared > 0 ||
    state.stats.lifetimeCoinsEarned > 0 ||
    state.totalDays > 1 ||
    state.year > 1 ||
    Object.keys(state.storyFlags).length > 0 ||
    Object.keys(state.harvested).length > 0 ||
    state.coins !== 45 ||
    state.beds.some(
      (b) =>
        b.state === 'untilled' ||
        b.state === 'tilled' ||
        b.state === 'growing' ||
        b.state === 'ready'
    )
  );
}

function getLocalTimePhase(t: number): TimePhase {
  if (t < 0.45) return 'morning';
  if (t < 0.68) return 'golden';
  if (t < 0.84) return 'sunset';
  return 'night';
}

function formatCozyTime(timeOfDay: number): string {
  const clamped = Math.max(0, Math.min(0.999, timeOfDay));
  const totalMinutes = Math.round(((6 + clamped * 17) * 60) / 10) * 10;
  const hour24 = Math.floor(totalMinutes / 60) % 24;
  const mins = totalMinutes % 60;
  const suffix = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12}:${String(mins).padStart(2, '0')} ${suffix}`;
}

function computeQuestObjective(
  state: GameState,
  actions: UiActions,
  toast: (msg: string) => void
): QuestSummary {
  const readyContract = state.contracts.find(
    (c) => !c.completed && (state.harvested[c.cropId] ?? 0) >= c.qty
  );
  if (readyContract) {
    return {
      text: `Deliver ${readyContract.qty}× to Sora`,
      ready: true,
      icon: ICONS.market,
      action: () => actions.openSheet('market', 'contracts'),
    };
  }

  const rewardLetter = state.letters.find((l) => l.reward && !l.rewardClaimed);
  if (rewardLetter) {
    return {
      text: 'Claim Mailbox Gift',
      ready: true,
      icon: ICONS.mail,
      action: () => actions.openSheet('villagers', 'letters'),
    };
  }

  const readyBed = state.beds.find((b) => b.state === 'ready' && b.cropId);
  if (readyBed) {
    const crop = readyBed.cropId ? getCrop(readyBed.cropId) : null;
    return {
      text: `Harvest ${crop?.name ?? 'crop'}!`,
      ready: true,
      icon: ICONS.harvest,
      action: () => toast('Walk up to your glowing bed and harvest!'),
    };
  }

  if (state.stats.weedsCleared === 0 && state.beds.some((b) => b.state === 'overgrown')) {
    return {
      text: 'Clear weeds in bed',
      ready: false,
      icon: ICONS.weed,
      action: () => toast('Walk to the raised bed and clear 3 weed spots.'),
    };
  }

  if (state.stats.totalHarvests === 0 && state.beds.some((b) => b.state === 'untilled')) {
    return {
      text: 'Till garden soil',
      ready: false,
      icon: ICONS.hoe,
      action: () => toast('Interact with the cleared bed to till the soil.'),
    };
  }

  if (state.stats.totalHarvests === 0 && state.beds.some((b) => b.state === 'tilled')) {
    return {
      text: 'Plant starter seeds',
      ready: false,
      icon: ICONS.seed,
      action: () => toast('Interact with tilled soil to plant Turnip seeds.'),
    };
  }

  const dryBed = state.beds.find((b) => b.state === 'growing' && b.moisture < 0.7);
  if (dryBed) {
    return {
      text: 'Water growing crop',
      ready: false,
      icon: ICONS.water,
      action: () => toast('Tap Water in the green zone for a Perfect Pour!'),
    };
  }

  if (!state.storyFlags.heart_tree_seen && state.stats.totalHarvests >= 1) {
    return {
      text: 'Visit Heart-Tree',
      ready: true,
      icon: ICONS.tree,
      action: () => toast('Follow the north trail to the Ancient Heart-Tree.'),
    };
  }

  const openContract = state.contracts.find((c) => !c.completed);
  if (openContract) {
    const crop = getCrop(openContract.cropId);
    const have = state.harvested[openContract.cropId] ?? 0;
    return {
      text: `${crop?.name ?? openContract.cropId} (${have}/${openContract.qty})`,
      ready: false,
      icon: ICONS.quest,
      action: () => actions.openSheet('market', 'contracts'),
    };
  }

  const prog = getPrestigeProgress(state);
  return {
    text: prog.ready ? `Advance to Year ${state.year + 1}!` : `Y${state.year}: ${state.stats.totalHarvests}/${prog.harvestsGoal} harvests`,
    ready: prog.ready,
    icon: prog.ready ? ICONS.trophy : ICONS.quest,
    action: () => actions.openSheet('season', 'season'),
  };
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shortCropLabel(name: string): string {
  const parts = name.split(' ');
  if (parts.length <= 1) return name;
  const last = parts[parts.length - 1];
  if (last === 'Berry' || last === 'Bloom' || last === 'Rose') {
    return name;
  }
  return last;
}
