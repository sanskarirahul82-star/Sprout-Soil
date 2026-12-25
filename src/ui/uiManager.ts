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
import { renderPortraitSvg } from './portraits';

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
  toggleSetting: (key: 'musicEnabled' | 'sfxEnabled' | 'hapticsEnabled' | 'highQuality') => void;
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

export class UiManager {
  private readonly root: HTMLElement;
  private readonly actions: UiActions;
  private sheet: SheetId = 'none';
  private sheetTab = '';
  private toasts: ToastItem[] = [];
  private toastCounter = 0;
  private otaBannerDismissed = false;
  private lastSpeakerKey = '';
  private lastDialogueActive = false;
  private lastOta: OtaSnapshot | null = null;
  private lastZoneName: string | null = null;
  private lastInteractSig = '';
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
  private readonly zoneBannerEl = document.createElement('div');
  private readonly controlsEl = document.createElement('div');
  private readonly interactEl = document.createElement('div');
  private readonly sheetEl = document.createElement('div');
  private readonly vnEl = document.createElement('div');
  private readonly toastEl = document.createElement('div');
  private readonly otaEl = document.createElement('div');
  private readonly rotateHintEl = document.createElement('div');

  constructor(root: HTMLElement, actions: UiActions) {
    this.root = root;
    this.actions = actions;

    this.controlsEl.className = 'controls-layer hidden';
    this.zoneBannerEl.className = 'zone-banner-wrap';
    this.rotateHintEl.className = 'rotate-hint';
    this.rotateHintEl.innerHTML = `<span class="icon">${ICONS.recenter}</span><span>Rotate sideways for the best valley view</span>`;

    this.buildPersistentThumbstick();
    this.controlsEl.append(this.stickWrapEl, this.interactEl);

    this.root.append(
      this.hudEl,
      this.zoneBannerEl,
      this.controlsEl,
      this.toastEl,
      this.otaEl,
      this.sheetEl,
      this.vnEl,
      this.titleEl,
      this.rotateHintEl
    );

    // Release joystick safely if window loses focus
    window.addEventListener('blur', () => this.releaseJoystick());
    window.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseJoystick();
    });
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
    // Convention: x right (-1..1), y forward/UP (+1 when dragged upward!)
    this.actions.onMoveInput(nx * scaled, -ny * scaled);
  }

  private releaseJoystick(): void {
    if (this.activePointerId !== null) {
      try {
        if (this.stickBaseEl.hasPointerCapture(this.activePointerId)) {
          this.stickBaseEl.releasePointerCapture(this.activePointerId);
        }
      } catch {
        // Ignore if capture was already released by browser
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
    if (!name) return;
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
    if (tab) this.sheetTab = tab;
    else if (sheet === 'market') this.sheetTab = 'seeds';
    else if (sheet === 'villagers') this.sheetTab = 'neighbors';
    else if (sheet === 'season') this.sheetTab = 'season';

    if (sheet !== 'none') {
      this.releaseJoystick();
    }
  }

  public isSheetOpen(): boolean {
    return this.sheet !== 'none';
  }

  private renderToasts(): void {
    this.toastEl.className = 'toast-stack';
    this.toastEl.innerHTML = this.toasts
      .map((t) => `<div class="toast-pill">${escapeHtml(t.text)}</div>`)
      .join('');
  }

  public renderAll(
    state: GameState,
    ota: OtaSnapshot,
    interactTarget: InteractTarget | null = null,
    currentZoneName: string | null = null
  ): void {
    this.lastOta = ota;
    if (currentZoneName !== null) {
      this.lastZoneName = currentZoneName;
    }

    const exploreActive = state.started && !this.lastDialogueActive && this.sheet === 'none';
    if (!exploreActive && this.activePointerId !== null) {
      this.releaseJoystick();
    }

    this.renderTitle(state);
    this.renderHud(state, this.lastDialogueActive, currentZoneName ?? this.lastZoneName);
    this.renderControls(state, exploreActive, interactTarget);
    this.renderSheet(state, ota);
    this.renderOtaBanner(state, ota);
  }

  private renderTitle(state: GameState): void {
    if (state.started) {
      this.titleEl.innerHTML = '';
      return;
    }
    const isReturning = state.stats.totalHarvests > 0 || state.totalDays > 1;
    this.titleEl.innerHTML = `
      <div class="title-overlay">
        <div class="title-brand">
          <h1>Sprout &amp; Soil</h1>
          <p>Explore Cloverhollow Valley · Cozy 3D Farming RPG</p>
        </div>
        <div class="title-actions">
          <button class="btn-primary-hero" id="btn-play">${isReturning ? 'Continue Garden' : 'Begin Homestead'}</button>
          <span class="title-hint">Use thumbstick / WASD to explore</span>
        </div>
      </div>
    `;
    this.titleEl.querySelector('#btn-play')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.startGame();
    });
  }

  private renderHud(state: GameState, dialogueActive: boolean, zoneName: string | null): void {
    if (!state.started || dialogueActive) {
      this.hudEl.innerHTML = '';
      return;
    }

    const phase = getLocalTimePhase(state.timeOfDay);
    const weatherIcon =
      state.weather === 'rain'
        ? ICONS.rain
        : phase === 'night'
          ? ICONS.moon
          : phase === 'sunset'
            ? ICONS.sunset
            : ICONS.sun;

    const unreadLetters = state.letters.filter((l) => !l.read || (l.reward && !l.rewardClaimed)).length;
    const prestige = getPrestigeProgress(state);
    const journalBadge = unreadLetters > 0 ? String(unreadLetters) : prestige.ready ? '!' : '';
    const isMuted = !state.settings.musicEnabled && !state.settings.sfxEnabled;

    this.hudEl.innerHTML = `
      <div class="hud-top">
        <div class="hud-group">
          <div class="hud-pill" aria-label="Coins">
            <span class="icon">${ICONS.coin}</span>
            <span>${state.coins.toLocaleString()}</span>
          </div>
          ${
            state.heirloomSeeds > 0
              ? `<div class="hud-pill heirloom" aria-label="Golden Heirloom Seeds">
                  <span class="icon">${ICONS.heirloom}</span>
                  <span>${state.heirloomSeeds}</span>
                </div>`
              : ''
          }
          <div class="hud-pill clock" aria-label="Date and weather">
            <span class="icon">${weatherIcon}</span>
            <span>Y${state.year} · ${seasonLabel(state.season)} ${state.dayInSeason}</span>
          </div>
          ${
            zoneName
              ? `<div class="hud-pill zone-chip" aria-label="Current location">
                  <span>${escapeHtml(zoneName)}</span>
                </div>`
              : ''
          }
        </div>

        <div class="hud-group">
          <button class="hud-icon-btn" id="btn-journal" title="Journal & Almanac" aria-label="Journal and Almanac">
            <span class="icon">${ICONS.journal}</span>
            ${journalBadge ? `<span class="badge-dot">${journalBadge}</span>` : ''}
          </button>
          <button class="hud-icon-btn" id="btn-mute" title="${isMuted ? 'Unmute Audio' : 'Mute Audio'}" aria-label="${isMuted ? 'Unmute audio' : 'Mute audio'}">
            <span class="icon">${isMuted ? ICONS.mute : ICONS.sound}</span>
          </button>
          <button class="hud-icon-btn" id="btn-settings" title="Pause & Settings" aria-label="Pause and Settings">
            <span class="icon">${ICONS.settings}</span>
          </button>
        </div>
      </div>
    `;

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
    const showSeedChip = Boolean(bed && (bed.state === 'tilled' || bed.state === 'untilled' || bed.state === 'overgrown'));
    const showCompostChip = Boolean(bed && state.compost > 0 && (bed.state === 'tilled' || bed.state === 'growing'));
    const compostActive = state.selectedTool === 'compost';

    const sig = [
      interactTarget?.id ?? 'none',
      interactTarget?.label ?? '',
      interactTarget?.prompt ?? '',
      interactTarget?.icon ?? '',
      interactTarget?.highlight ?? 'default',
      interactTarget?.badge ? '1' : '0',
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
          ? `<div class="interact-prompt-pill">${escapeHtml(interactTarget.prompt)}</div>`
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

  public renderDialogue(view: ActiveDialogueView | null, state: GameState): void {
    const active = Boolean(view && view.active);
    this.lastDialogueActive = active;

    if (!view || !view.active) {
      this.vnEl.innerHTML = '';
      this.lastSpeakerKey = '';
      return;
    }

    this.releaseJoystick();

    if (view.isCard) {
      this.lastSpeakerKey = `card_${view.scriptTitle}`;
      this.vnEl.innerHTML = `
        <div class="vn-layer" id="vn-backdrop">
          <div class="vn-stage vn-card-mode">
            <div class="vn-box" id="vn-box">
              <div class="vn-nameplate" style="background:#f7e4c3;border-color:#a87442;color:#5e391b">
                <span class="icon">${ICONS.sign}</span>
                <span>${escapeHtml(view.scriptTitle)}</span>
              </div>
              <p class="vn-text">${escapeHtml(view.visibleText)}</p>
              ${view.canAdvance ? `<div class="vn-next-arrow">▼</div>` : ''}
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
            <div class="vn-portrait-wrap ${shouldBounce ? 'bounce' : ''}">
              ${renderPortraitSvg(view.speaker, view.expression)}
            </div>
            ${
              view.choices.length > 0
                ? `<div class="vn-choices">
                    ${view.choices
                      .map(
                        (ch, i) => `<button class="vn-choice-btn" data-choice="${i}">${escapeHtml(ch.label)}</button>`
                      )
                      .join('')}
                  </div>`
                : ''
            }
            <div class="vn-box" id="vn-box">
              <div class="vn-nameplate" style="background:${profile.nameplateBg};border-color:${profile.borderColor};color:${profile.color}">
                <span>${profile.name}</span>
                <span class="vn-name-heart">♥${vs.hearts}</span>
              </div>
              <div class="vn-chapter-tag">${escapeHtml(view.scriptTitle)}</div>
              <p class="vn-text">${escapeHtml(view.visibleText)}</p>
              ${view.canAdvance ? `<div class="vn-next-arrow">▼</div>` : ''}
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
    if (!view) return;
    const textEl = this.vnEl.querySelector('.vn-text');
    if (textEl) textEl.textContent = view.visibleText;
  }

  private renderOtaBanner(state: GameState, ota: OtaSnapshot): void {
    if (!state.started || this.otaBannerDismissed) {
      this.otaEl.innerHTML = '';
      return;
    }
    if (ota.status !== 'available' && ota.status !== 'ready') {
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
      this.otaEl.innerHTML = '';
    });
  }

  private renderSheet(state: GameState, ota: OtaSnapshot): void {
    if (this.sheet === 'none' || !state.started) {
      this.sheetEl.innerHTML = '';
      return;
    }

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
      title = 'Pause & Settings';
      bodyHtml = `
        <div class="settings-cols">
          <div class="settings-col">
            <div class="setting-row">
              <span>Cozy Music &amp; Rain</span>
              <button class="toggle-btn ${state.settings.musicEnabled ? 'on' : ''}" data-toggle="musicEnabled">${state.settings.musicEnabled ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <span>Sound Effects</span>
              <button class="toggle-btn ${state.settings.sfxEnabled ? 'on' : ''}" data-toggle="sfxEnabled">${state.settings.sfxEnabled ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <span>Haptic Feedback</span>
              <button class="toggle-btn ${state.settings.hapticsEnabled ? 'on' : ''}" data-toggle="hapticsEnabled">${state.settings.hapticsEnabled ? 'ON' : 'OFF'}</button>
            </div>
            <div class="setting-row">
              <span>High Graphics &amp; Bloom</span>
              <button class="toggle-btn ${state.settings.highQuality ? 'on' : ''}" data-toggle="highQuality">${state.settings.highQuality ? 'HIGH' : 'BAL'}</button>
            </div>
            <div class="setting-row">
              <span>Daylight Pace</span>
              <button class="toggle-btn on" id="btn-time-speed">${state.settings.timeSpeed.toUpperCase()}</button>
            </div>
            <div class="setting-row">
              <span>Atmosphere Preview</span>
              <div style="display:flex;gap:5px">
                <button class="btn btn-soft" id="btn-skip-phase">Next Time</button>
                <button class="btn btn-soft" id="btn-toggle-rain">${state.weather === 'rain' ? 'Clear' : 'Rain'}</button>
              </div>
            </div>
          </div>

          <div class="settings-col">
            <div class="card card-col">
              <div class="card-title">Over-The-Air Updates (v${escapeHtml(ota.currentVersion)})</div>
              <div class="card-sub">${escapeHtml(ota.message)}</div>
              <div style="display:flex;gap:7px;margin-top:6px;flex-wrap:wrap">
                <button class="btn btn-sage" id="btn-check-ota">${ota.status === 'checking' ? 'Checking...' : 'Check Updates'}</button>
                ${ota.status === 'available' || ota.status === 'ready' ? `<button class="btn btn-gold" id="btn-install-ota">${ota.status === 'ready' ? 'Restart & Apply' : 'Download'}</button>` : ''}
              </div>
            </div>

            <div class="card card-col">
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
            </div>

            <div class="card">
              <div class="card-info">
                <div class="card-title">Camera</div>
                <div class="card-sub">Reset camera behind Rowan</div>
              </div>
              <button class="btn btn-soft" id="btn-settings-recenter">Recenter</button>
            </div>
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
    });
    this.sheetEl.querySelector('#sheet-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) {
        this.actions.openSheet('none');
      }
    });
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.onSoundClick();
        this.sheetTab = btn.dataset.tab!;
        this.renderSheet(state, this.lastOta ?? ota);
      });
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
    this.sheetEl.querySelectorAll<HTMLButtonElement>('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () =>
        this.actions.toggleSetting(
          btn.dataset.toggle as 'musicEnabled' | 'sfxEnabled' | 'hapticsEnabled' | 'highQuality'
        )
      );
    });
    this.sheetEl.querySelector('#btn-time-speed')?.addEventListener('click', () => this.actions.cycleTimeSpeed());
    this.sheetEl.querySelector('#btn-skip-phase')?.addEventListener('click', () => this.actions.skipTimePhase());
    this.sheetEl.querySelector('#btn-toggle-rain')?.addEventListener('click', () => this.actions.toggleRain());
    this.sheetEl.querySelector('#btn-check-ota')?.addEventListener('click', () => this.actions.checkUpdates());
    this.sheetEl.querySelector('#btn-install-ota')?.addEventListener('click', () => this.actions.installUpdate());
    this.sheetEl.querySelector('#btn-settings-recenter')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.recenterCamera();
      this.actions.openSheet('none');
    });
    this.sheetEl.querySelector('#btn-export-save')?.addEventListener('click', () => this.actions.exportSave());
    this.sheetEl.querySelector('#btn-reset-save')?.addEventListener('click', () => {
      if (window.confirm('Reset your Sprout & Soil homestead back to Year 1?')) {
        this.actions.resetSave();
      }
    });
    this.sheetEl.querySelector('#input-import-save')?.addEventListener('change', async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const text = await file.text();
      this.actions.importSave(text);
    });
  }
}

function getLocalTimePhase(t: number): TimePhase {
  if (t < 0.45) return 'morning';
  if (t < 0.68) return 'golden';
  if (t < 0.84) return 'sunset';
  return 'night';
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
