import { CROP_LIST, getCrop, isCropPurchasable } from '../crops/cropData';
import { HYBRID_RECIPES } from '../crops/hybridRules';
import { VILLAGERS, VILLAGER_ORDER } from '../story/characters';
import type { ActiveDialogueView } from '../story/storyEngine';
import { getCropSellPrice, getSeedBuyPrice } from '../systems/economy';
import type { OtaSnapshot } from '../systems/otaUpdater';
import { COSMETIC_COSTS, getPrestigeProgress } from '../systems/prestige';
import {
  getBarnabyDiscount,
  getBedUnlockCost,
  getBeehiveCost,
  getGreenhouseCost,
  getSprinklerCost,
  getWateringCanCost,
  seasonLabel,
} from '../systems/state';
import type { GameState, TimePhase, ToolId, VillagerId } from '../systems/types';
import type { InteractTarget } from '../world/interactionSystem';
import { ICONS } from './icons';
import { FarmingMiniGameController, type MiniGameKind, type MiniGameResult } from './miniGames';
import { renderPortraitSvg } from './portraits';
import { injectUiStyles } from './uiStyles';

const SAVE_STORAGE_KEY = 'sprout_and_soil_save_v1';

export type SheetId = 'none' | 'market' | 'build' | 'villagers' | 'season' | 'settings';

export interface UiActions {
  startGame: () => void;
  selectTool: (tool: ToolId) => void;
  selectSeed: (cropId: string) => void;
  buySeed: (cropId: string, qty: number) => void;
  sellCrop: (cropId: string, all: boolean) => void;
  completeContract: (contractId: string) => void;
  unlockNextBed: () => void;
  buySprinkler: () => void;
  buyGreenhouse: () => void;
  buyBeehive: () => void;
  upgradeWateringCan: () => void;
  buyCompost: (qty: number) => void;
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
  openSheet: (sheet: SheetId, tab?: string) => void;
  onSoundClick: () => void;
  /** Normalized thumbstick vector: x right (-1..1), y forward/up (-1..1) */
  onMoveInput: (x: number, y: number) => void;
  onInteract: () => void;
  onCompleteMiniGame: (result: MiniGameResult) => void;
  onToggleCompost: () => void;
  onCycleSeed: () => void;
  onOpenJournal: () => void;
  onToggleMute: () => void;
  onInspectHeartTree?: () => void;
}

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
  private confirmModal: ConfirmModalState | null = null;
  private toasts: ToastItem[] = [];
  private toastCounter = 0;
  private otaBannerDismissed = false;

  // Dialogue & typewriter voice-blip state
  private lastSpeakerKey = '';
  private lastDialogueActive = false;
  private lastDialogueNodeKey = '';
  private lastRevealedLength = 0;
  private speakingTimer: number | null = null;

  // Explicit lock state so a bed mini-game or harvest cannot be triggered twice
  private activeMiniGame: { kind: MiniGameKind; bedId: number } | null = null;
  private isHarvesting = false;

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

  // Persistent layer containers
  private readonly titleEl = document.createElement('div');
  private readonly hudEl = document.createElement('div');
  private readonly fpsBadgeEl = document.createElement('div');
  private readonly zoneBannerEl = document.createElement('div');
  private readonly controlsEl = document.createElement('div');
  private readonly interactEl = document.createElement('div');
  private readonly miniGameEl = document.createElement('div');
  private readonly sheetEl = document.createElement('div');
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

    this.miniGames = new FarmingMiniGameController(this.miniGameEl);

    this.buildPersistentThumbstick();
    this.controlsEl.append(this.stickWrapEl, this.interactEl);

    this.root.append(
      this.hudEl,
      this.fpsBadgeEl,
      this.zoneBannerEl,
      this.controlsEl,
      this.miniGameEl,
      this.toastEl,
      this.otaEl,
      this.vnEl,
      this.titleEl,
      this.sheetEl,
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
      (e.code === 'KeyE' || e.code === 'Space')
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

  private buildPersistentThumbstick(): void {
    this.stickWrapEl = document.createElement('div');
    this.stickWrapEl.className = 'thumbstick-wrap';

    this.stickBaseEl = document.createElement('div');
    this.stickBaseEl.className = 'thumbstick-base';
    this.stickBaseEl.setAttribute('aria-label', 'Move Rowan thumbstick');

    this.stickKnobEl = document.createElement('div');
    this.stickKnobEl.className = 'thumbstick-knob';
    this.stickBaseEl.appendChild(this.stickKnobEl);

    this.stickHintEl = document.createElement('span');
    this.stickHintEl.className = 'control-hint-pill';
    this.stickHintEl.textContent = 'WASD · Shift';

    this.stickWrapEl.append(this.stickBaseEl, this.stickHintEl);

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
      this.actions.onMoveInput(0, 0);
      return;
    }

    const scaled = (rawMag - this.stickDeadzone) / (1 - this.stickDeadzone);
    this.actions.onMoveInput(nx * scaled, -ny * scaled);
  }

  private releaseJoystick(): void {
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
    this.stickHintEl.textContent = isTouch ? 'Drag to move' : 'WASD · Shift';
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

    if (sheet !== 'none') {
      this.releaseJoystick();
      if (this.miniGames.isActive()) this.miniGames.destroy();
      this.activeMiniGame = null;
      this.isHarvesting = false;
    }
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
      this.confirmModal !== null
    );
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
      state.weather === 'rain'
        ? ICONS.rain
        : phase === 'night'
          ? ICONS.moon
          : phase === 'sunset'
            ? ICONS.sunset
            : ICONS.sun;
    const weatherLabel =
      state.weather === 'rain'
        ? 'Rain'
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

    const sig = [
      state.coins,
      state.heirloomSeeds,
      state.year,
      state.season,
      state.dayInSeason,
      clockText,
      weatherLabel,
      zoneName ?? '',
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
          ${
            zoneName
              ? `<div class="ss-hud-zone-badge" aria-label="Current zone">${escapeHtml(zoneName)}</div>`
              : ''
          }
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

    const sig = [
      interactTarget?.id ?? 'none',
      interactTarget?.label ?? '',
      interactTarget?.prompt ?? '',
      interactTarget?.icon ?? '',
      interactTarget?.highlight ?? 'default',
      interactTarget?.badge ? '1' : '0',
      mgKind ?? '',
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
      <div class="interact-row">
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
            detail: { characterId: view.speaker, char },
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
              <div class="vn-chapter-tag">${escapeHtml(view.scriptTitle)}</div>
              <p class="vn-text"><span id="vn-visible-text">${escapeHtml(view.visibleText)}</span>${view.isTyping ? '<span class="vn-cursor"></span>' : ''}</p>
              ${view.canAdvance ? `<div class="vn-advance-cue"><span>Tap</span><span>▼</span></div>` : ''}
            </div>
          </div>
        </div>
      `;
    }

    this.vnEl.querySelector('#vn-box')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.actions.advanceDialogue();
    });
    this.vnEl.querySelector('#vn-backdrop')?.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.vn-choice-btn')) return;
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
      state.greenhouseUnlocked ? '1' : '0',
      state.beds.filter((b) => b.state !== 'locked').length,
      state.beds.filter((b) => b.hasSprinkler).length,
      state.discoveredCrops.length,
      state.contracts.filter((c) => c.completed).length,
      state.letters.filter((l) => !l.read || (l.reward && !l.rewardClaimed)).length,
      Object.values(state.harvested).join(','),
      Object.values(state.seeds).join(','),
    ].join('|');

    if (sheetSig === this.lastSheetSig) return;
    this.lastSheetSig = sheetSig;

    let title = '';
    let headerMetaHtml = '';
    let tabsHtml = '';
    let bodyHtml = '';

    if (this.sheet === 'market') {
      title = "Sora's Market Stall";
      headerMetaHtml = `<span class="sheet-coin-pill"><span class="icon">${ICONS.coin}</span><span>${state.coins.toLocaleString()}</span></span>`;
      const tab = this.sheetTab || 'seeds';
      tabsHtml = `
        <button class="sheet-tab ${tab === 'seeds' ? 'active' : ''}" data-tab="seeds">Seeds</button>
        <button class="sheet-tab ${tab === 'sell' ? 'active' : ''}" data-tab="sell">Sell Harvest</button>
        <button class="sheet-tab ${tab === 'contracts' ? 'active' : ''}" data-tab="contracts">Contracts</button>
      `;

      if (tab === 'seeds') {
        const list = CROP_LIST.filter((c) => isCropPurchasable(c, state.year, state.discoveredCrops));
        bodyHtml = `<div class="sheet-grid">${list
          .map((c) => {
            const cost = getSeedBuyPrice(c.id, state);
            const own = state.seeds[c.id] ?? 0;
            return `
              <div class="card">
                <div class="card-left">
                  <div class="crop-swatch" style="background:linear-gradient(135deg,${c.primaryColor},${c.secondaryColor})">${c.name.charAt(0)}</div>
                  <div class="card-info">
                    <div class="card-title">
                      ${c.name}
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
        if (stocked.length === 0) {
          bodyHtml = `<div class="card"><div class="card-sub">Your harvest basket is empty right now. Grow crops back at Rowan's Homestead to sell in Oakhaven!</div></div>`;
        } else {
          bodyHtml = `<div class="sheet-grid">${stocked
            .map((c) => {
              const qty = state.harvested[c.id] ?? 0;
              const entry = state.market[c.id];
              const price = getCropSellPrice(c.id, state);
              const trendTag =
                entry?.trend === 'surge'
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
            })
            .join('')}</div>`;
        }
      } else {
        bodyHtml = `<div class="sheet-grid">${state.contracts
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
      const bedCost = getBedUnlockCost(unlockedCount, state);
      const sprinklerCount = state.beds.filter((b) => b.hasSprinkler).length;
      const sprCost = getSprinklerCost(sprinklerCount, state);
      const ghCost = getGreenhouseCost(state);
      const hiveCost = getBeehiveCost(state.beehives, state);
      const wcCost = getWateringCanCost(state.wateringCanLevel, state);
      const compostCost = 18;

      bodyHtml = `
        <div class="sheet-grid">
          <div class="card">
            <div class="card-info">
              <div class="card-title">Raised Garden Bed (${unlockedCount}/16)</div>
              <div class="card-sub">Expand your homestead with another cedar bed ready to plant.</div>
            </div>
            <button class="btn btn-sage" id="btn-build-bed" ${unlockedCount >= 16 || state.coins < bedCost ? 'disabled' : ''}>
              ${unlockedCount >= 16 ? 'Maxed' : `${bedCost}c`}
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
              <div class="card-sub">Protects back row (4 beds) from frost with +85% growth speed.</div>
            </div>
            <button class="btn btn-gold" id="btn-buy-greenhouse" ${state.greenhouseUnlocked || state.coins < ghCost ? 'disabled' : ''}>
              ${state.greenhouseUnlocked ? 'Built' : `${ghCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Meadow Beehive (${state.beehives}/2)</div>
              <div class="card-sub">+12% growth speed &amp; higher hybrid discovery odds.</div>
            </div>
            <button class="btn btn-sage" id="btn-buy-beehive" ${state.beehives >= 2 || state.coins < hiveCost ? 'disabled' : ''}>
              ${state.beehives >= 2 ? 'Maxed' : `${hiveCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Watering Can Tier ${state.wateringCanLevel}/4</div>
              <div class="card-sub">Upgraded spout splashes neighboring beds automatically.</div>
            </div>
            <button class="btn btn-sage" id="btn-upgrade-can" ${state.wateringCanLevel >= 4 || state.coins < wcCost ? 'disabled' : ''}>
              ${state.wateringCanLevel >= 4 ? 'Maxed' : `${wcCost}c`}
            </button>
          </div>

          <div class="card">
            <div class="card-info">
              <div class="card-title">Leaf Compost (Bag: ${state.compost})</div>
              <div class="card-sub">+55% faster growth &amp; bonus harvest yield per scoop.</div>
            </div>
            <div style="display:flex;gap:5px">
              <button class="btn btn-sage" data-buy-compost="1" ${state.coins < compostCost ? 'disabled' : ''}>${compostCost}c</button>
              <button class="btn btn-soft" data-buy-compost="5" ${state.coins < compostCost * 5 ? 'disabled' : ''}>×5</button>
            </div>
          </div>
        </div>
      `;
    } else if (this.sheet === 'villagers' || this.sheet === 'season') {
      title = 'Journal & Almanac';
      const defaultTab = this.sheet === 'season' ? 'season' : 'neighbors';
      const tab = this.sheetTab || defaultTab;
      const unreadCount = state.letters.filter((l) => !l.read).length;
      const prog = getPrestigeProgress(state);

      tabsHtml = `
        <button class="sheet-tab ${tab === 'neighbors' ? 'active' : ''}" data-tab="neighbors">Neighbors</button>
        <button class="sheet-tab ${tab === 'letters' ? 'active' : ''}" data-tab="letters">Mailbox${unreadCount > 0 ? ` (${unreadCount})` : ''}</button>
        <button class="sheet-tab ${tab === 'almanac' ? 'active' : ''}" data-tab="almanac">Hybrids</button>
        <button class="sheet-tab ${tab === 'season' ? 'active' : ''}" data-tab="season">Year ${state.year}${prog.ready ? ' !' : ''}</button>
      `;

      if (tab === 'neighbors') {
        bodyHtml = `<div class="sheet-grid">${VILLAGER_ORDER.map((vid) => {
          const p = VILLAGERS[vid];
          const vs = state.villagers[vid];
          const canGift = !vs.giftedToday && Object.values(state.harvested).some((q) => q > 0);
          return `
            <div class="card">
              <div class="card-left">
                <div class="villager-avatar">${renderPortraitSvg(vid, 'happy')}</div>
                <div class="card-info">
                  <div class="card-title">${p.name} <span class="mini-tag">${p.title}</span></div>
                  <div class="heart-bar">${'♥'.repeat(vs.hearts)}<span style="opacity:0.25">${'♥'.repeat(10 - vs.hearts)}</span></div>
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
              <div class="card card-col">
                <div class="card-title" style="color:${p.color}">
                  ${escapeHtml(l.subject)}
                  <span class="mini-tag">From ${p.name} · ${l.dayStamp}</span>
                </div>
                <div class="card-sub" style="font-size:0.82rem;color:var(--ink)">${escapeHtml(l.body)}</div>
                ${
                  l.reward && !l.rewardClaimed
                    ? `<div style="display:flex;justify-content:flex-end">
                        <button class="btn btn-gold" data-claim-letter="${l.id}">Claim Gift</button>
                      </div>`
                    : ''
                }
              </div>
            `;
          })
          .join('');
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
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-contract]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.completeContract(btn.dataset.contract!);
      });
    });

    // Build bindings
    this.sheetEl.querySelector('#btn-build-bed')?.addEventListener('click', () => this.actions.unlockNextBed());
    this.sheetEl.querySelector('#btn-buy-sprinkler')?.addEventListener('click', () => this.actions.buySprinkler());
    this.sheetEl.querySelector('#btn-buy-greenhouse')?.addEventListener('click', () => this.actions.buyGreenhouse());
    this.sheetEl.querySelector('#btn-buy-beehive')?.addEventListener('click', () => this.actions.buyBeehive());
    this.sheetEl.querySelector('#btn-upgrade-can')?.addEventListener('click', () => this.actions.upgradeWateringCan());
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-buy-compost]').forEach((btn) => {
      btn.addEventListener('click', () => this.actions.buyCompost(Number(btn.dataset.buyCompost)));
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
