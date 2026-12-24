import { CROP_LIST, getCrop, isCropPurchasable } from '../crops/cropData';
import { HYBRID_RECIPES } from '../crops/hybridRules';
import { VILLAGERS, VILLAGER_ORDER } from '../story/characters';
import type { ActiveDialogueView } from '../story/storyEngine';
import { getCropSellPrice, getSeedBuyPrice } from '../systems/economy';
import type { OtaSnapshot } from '../systems/otaUpdater';
import { COSMETIC_COSTS, getPrestigeProgress } from '../systems/prestige';
import {
  getBedUnlockCost,
  getBeehiveCost,
  getGreenhouseCost,
  getSprinklerCost,
  getWateringCanCost,
  seasonLabel,
} from '../systems/state';
import type { GameState, ToolId, VillagerId } from '../systems/types';
import { getTimePhase } from '../world/skyWeather';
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

  // Persistent layer containers
  private readonly titleEl = document.createElement('div');
  private readonly hudEl = document.createElement('div');
  private readonly sheetEl = document.createElement('div');
  private readonly vnEl = document.createElement('div');
  private readonly toastEl = document.createElement('div');
  private readonly otaEl = document.createElement('div');

  constructor(root: HTMLElement, actions: UiActions) {
    this.root = root;
    this.actions = actions;
    this.root.append(this.hudEl, this.toastEl, this.otaEl, this.sheetEl, this.vnEl, this.titleEl);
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

  public renderAll(state: GameState, dialogue: ActiveDialogueView | null, ota: OtaSnapshot): void {
    this.renderTitle(state);
    this.renderHud(state, Boolean(dialogue));
    this.renderSheet(state, ota);
    this.renderDialogue(dialogue, state);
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
          <p>Cozy 3D Cottage Garden &amp; Visual Novel</p>
        </div>
        <div class="title-actions">
          <button class="btn-primary-hero" id="btn-play">${isReturning ? 'Continue Garden' : 'Begin Homestead'}</button>
        </div>
      </div>
    `;
    this.titleEl.querySelector('#btn-play')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.startGame();
    });
  }

  private renderHud(state: GameState, dialogueActive: boolean): void {
    if (!state.started || dialogueActive) {
      this.hudEl.innerHTML = '';
      return;
    }

    const phase = getTimePhase(state.timeOfDay);
    const weatherIcon =
      state.weather === 'rain'
        ? ICONS.rain
        : phase === 'night'
          ? ICONS.moon
          : phase === 'sunset'
            ? ICONS.sunset
            : ICONS.sun;

    const unreadLetters = state.letters.filter((l) => !l.read || (l.reward && !l.rewardClaimed)).length;
    const readyContracts = state.contracts.filter(
      (c) => !c.completed && (state.harvested[c.cropId] ?? 0) >= c.qty
    ).length;
    const prestige = getPrestigeProgress(state);

    const ownedSeeds = CROP_LIST.filter((c) => (state.seeds[c.id] ?? 0) > 0);
    const showSeedStrip = state.selectedTool === 'plant' || state.selectedTool === 'smart';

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
          <button class="hud-pill clock" id="btn-clock" title="Advance time of day">
            <span class="icon">${weatherIcon}</span>
            <span>Y${state.year} · ${seasonLabel(state.season)} ${state.dayInSeason}</span>
          </button>
        </div>

        <div class="hud-group">
          <button class="hud-icon-btn" id="btn-recenter" title="Recenter Camera">
            <span class="icon">${ICONS.recenter}</span>
          </button>
          <button class="hud-icon-btn" id="btn-mail" title="Mailbox & Neighbors">
            <span class="icon">${ICONS.mail}</span>
            ${unreadLetters > 0 ? `<span class="badge-dot">${unreadLetters}</span>` : ''}
          </button>
          <button class="hud-icon-btn" id="btn-settings" title="Settings & Updates">
            <span class="icon">${ICONS.settings}</span>
          </button>
        </div>
      </div>

      <div class="hud-bottom">
        ${
          showSeedStrip && ownedSeeds.length > 0
            ? `<div class="seed-strip">
                ${ownedSeeds
                  .map(
                    (c) => `
                    <button class="seed-chip ${state.selectedSeed === c.id ? 'active' : ''}" data-seed="${c.id}">
                      <span class="seed-dot" style="background:${c.primaryColor}"></span>
                      <span>${shortCropLabel(c.name)} ×${state.seeds[c.id]}</span>
                    </button>
                  `
                  )
                  .join('')}
              </div>`
            : ''
        }

        <div class="dock-row">
          <div class="tool-dock">
            <button class="dock-btn ${state.selectedTool === 'smart' ? 'active' : ''}" data-tool="smart">
              <span class="icon">${ICONS.smart}</span>
              <span>Auto</span>
            </button>
            <button class="dock-btn ${state.selectedTool === 'water' ? 'active' : ''}" data-tool="water">
              <span class="icon">${ICONS.water}</span>
              <span>Water</span>
            </button>
            <button class="dock-btn ${state.selectedTool === 'compost' ? 'active' : ''}" data-tool="compost">
              <span class="icon">${ICONS.compost}</span>
              <span>×${state.compost}</span>
            </button>
            <div class="dock-divider"></div>
            <button class="dock-btn" data-sheet="market">
              <span class="icon">${ICONS.market}</span>
              <span>Market</span>
              ${readyContracts > 0 ? `<span class="badge-dot">${readyContracts}</span>` : ''}
            </button>
            <button class="dock-btn" data-sheet="build">
              <span class="icon">${ICONS.build}</span>
              <span>Build</span>
            </button>
            <button class="dock-btn" data-sheet="villagers">
              <span class="icon">${ICONS.heart}</span>
              <span>Town</span>
            </button>
            <button class="dock-btn ${prestige.ready ? 'highlight' : ''}" data-sheet="season">
              <span class="icon">${ICONS.season}</span>
              <span>Year ${state.year}</span>
              ${prestige.ready ? `<span class="badge-dot">!</span>` : ''}
            </button>
          </div>
        </div>
      </div>
    `;

    this.hudEl.querySelector('#btn-clock')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.skipTimePhase();
    });
    this.hudEl.querySelector('#btn-recenter')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.recenterCamera();
    });
    this.hudEl.querySelector('#btn-mail')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.openSheet('villagers', 'letters');
      this.renderSheet(state, { status: 'idle', currentVersion: '', remoteVersion: null, notes: null, message: '' });
    });
    this.hudEl.querySelector('#btn-settings')?.addEventListener('click', () => {
      this.actions.onSoundClick();
      this.actions.openSheet('settings');
    });

    this.hudEl.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.onSoundClick();
        this.actions.selectTool(btn.dataset.tool as ToolId);
      });
    });
    this.hudEl.querySelectorAll<HTMLButtonElement>('[data-seed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.onSoundClick();
        this.actions.selectSeed(btn.dataset.seed!);
      });
    });
    this.hudEl.querySelectorAll<HTMLButtonElement>('[data-sheet]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.actions.onSoundClick();
        this.actions.openSheet(btn.dataset.sheet as SheetId);
      });
    });
  }

  public renderDialogue(view: ActiveDialogueView | null, state: GameState): void {
    if (!view || !view.active) {
      this.vnEl.innerHTML = '';
      this.lastSpeakerKey = '';
      return;
    }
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
    let tabsHtml = '';
    let bodyHtml = '';

    if (this.sheet === 'market') {
      title = "Sora's Village Market";
      const tab = this.sheetTab || 'seeds';
      tabsHtml = `
        <button class="sheet-tab ${tab === 'seeds' ? 'active' : ''}" data-tab="seeds">Seeds</button>
        <button class="sheet-tab ${tab === 'sell' ? 'active' : ''}" data-tab="sell">Sell Harvest</button>
        <button class="sheet-tab ${tab === 'contracts' ? 'active' : ''}" data-tab="contracts">Contracts</button>
      `;

      if (tab === 'seeds') {
        const list = CROP_LIST.filter((c) => isCropPurchasable(c, state.year, state.discoveredCrops));
        bodyHtml = list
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
                    <div class="card-sub">${c.growSeconds}s · Base sell ${getCropSellPrice(c.id, state)}c · ${c.category}</div>
                  </div>
                </div>
                <div style="display:flex;gap:6px">
                  <button class="btn btn-sage" data-buy-seed="${c.id}" data-qty="1" ${state.coins < cost ? 'disabled' : ''}>${cost}c</button>
                  <button class="btn btn-soft" data-buy-seed="${c.id}" data-qty="5" ${state.coins < cost * 5 ? 'disabled' : ''}>×5</button>
                </div>
              </div>
            `;
          })
          .join('');
      } else if (tab === 'sell') {
        const stocked = CROP_LIST.filter((c) => (state.harvested[c.id] ?? 0) > 0);
        if (stocked.length === 0) {
          bodyHtml = `<div class="card"><div class="card-sub">Your harvest basket is empty right now. Grow and pick crops to sell at Sora's stall!</div></div>`;
        } else {
          bodyHtml = stocked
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
                      <div class="card-sub">${price}c each · Total ${(price * qty).toLocaleString()}c</div>
                    </div>
                  </div>
                  <div style="display:flex;gap:6px">
                    <button class="btn btn-gold" data-sell="${c.id}" data-all="0">Sell 1</button>
                    <button class="btn btn-sage" data-sell="${c.id}" data-all="1">All</button>
                  </div>
                </div>
              `;
            })
            .join('');
        }
      } else {
        bodyHtml = state.contracts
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
                      ${v.name} asks for ${ct.qty}× ${crop?.name ?? ct.cropId} (${have}/${ct.qty}) · Reward: ${ct.rewardCoins}c + ♥
                    </div>
                  </div>
                </div>
                <button class="btn ${ct.completed ? 'btn-soft' : 'btn-sage'}" data-contract="${ct.id}" ${canTurnIn ? '' : 'disabled'}>
                  ${ct.completed ? 'Done' : 'Deliver'}
                </button>
              </div>
            `;
          })
          .join('');
      }
    } else if (this.sheet === 'build') {
      title = "Barnaby's Homestead Shop";
      const unlockedCount = state.beds.filter((b) => b.state !== 'locked').length;
      const bedCost = getBedUnlockCost(unlockedCount, state);
      const sprinklerCount = state.beds.filter((b) => b.hasSprinkler).length;
      const sprCost = getSprinklerCost(sprinklerCount, state);
      const ghCost = getGreenhouseCost(state);
      const hiveCost = getBeehiveCost(state.beehives, state);
      const wcCost = getWateringCanCost(state.wateringCanLevel, state);
      const compostCost = 18;

      bodyHtml = `
        <div class="card">
          <div class="card-info">
            <div class="card-title">Build Raised Garden Bed (${unlockedCount}/16)</div>
            <div class="card-sub">Expand your homestead with another rich cedar bed ready to clear and plant.</div>
          </div>
          <button class="btn btn-sage" id="btn-build-bed" ${unlockedCount >= 16 || state.coins < bedCost ? 'disabled' : ''}>
            ${unlockedCount >= 16 ? 'Maxed' : `${bedCost}c`}
          </button>
        </div>

        <div class="card">
          <div class="card-info">
            <div class="card-title">Copper Sprinkler (${sprinklerCount} built)</div>
            <div class="card-sub">Automatically waters its bed AND all 4 touching neighbors with mist!</div>
          </div>
          <button class="btn btn-sage" id="btn-buy-sprinkler" ${sprinklerCount >= unlockedCount || state.coins < sprCost ? 'disabled' : ''}>
            ${sprinklerCount >= unlockedCount ? 'Full' : `${sprCost}c`}
          </button>
        </div>

        <div class="card">
          <div class="card-info">
            <div class="card-title">Glass Greenhouse ${state.greenhouseUnlocked ? '<span class="mini-tag up">Built</span>' : ''}</div>
            <div class="card-sub">Protects back row (4 beds) from winter frost and gives +85% growth speed!</div>
          </div>
          <button class="btn btn-gold" id="btn-buy-greenhouse" ${state.greenhouseUnlocked || state.coins < ghCost ? 'disabled' : ''}>
            ${state.greenhouseUnlocked ? 'Built' : `${ghCost}c`}
          </button>
        </div>

        <div class="card">
          <div class="card-info">
            <div class="card-title">Meadow Beehive (${state.beehives}/2)</div>
            <div class="card-sub">Orbiting honeybees boost growth speed +12% &amp; raise hybrid discovery odds.</div>
          </div>
          <button class="btn btn-sage" id="btn-buy-beehive" ${state.beehives >= 2 || state.coins < hiveCost ? 'disabled' : ''}>
            ${state.beehives >= 2 ? 'Maxed' : `${hiveCost}c`}
          </button>
        </div>

        <div class="card">
          <div class="card-info">
            <div class="card-title">Watering Can Tier ${state.wateringCanLevel}/4</div>
            <div class="card-sub">Upgraded spout waters adjacent beds automatically on every splash!</div>
          </div>
          <button class="btn btn-sage" id="btn-upgrade-can" ${state.wateringCanLevel >= 4 || state.coins < wcCost ? 'disabled' : ''}>
            ${state.wateringCanLevel >= 4 ? 'Maxed' : `${wcCost}c`}
          </button>
        </div>

        <div class="card">
          <div class="card-info">
            <div class="card-title">Organic Leaf Compost (Bag: ${state.compost})</div>
            <div class="card-sub">Enriches soil fertility for +55% faster growth and bonus harvest yields.</div>
          </div>
          <div style="display:flex;gap:6px">
            <button class="btn btn-sage" data-buy-compost="1" ${state.coins < compostCost ? 'disabled' : ''}>${compostCost}c</button>
            <button class="btn btn-soft" data-buy-compost="5" ${state.coins < compostCost * 5 ? 'disabled' : ''}>×5</button>
          </div>
        </div>
      `;
    } else if (this.sheet === 'villagers') {
      title = 'Neighbors & Almanac';
      const tab = this.sheetTab || 'neighbors';
      tabsHtml = `
        <button class="sheet-tab ${tab === 'neighbors' ? 'active' : ''}" data-tab="neighbors">Neighbors</button>
        <button class="sheet-tab ${tab === 'letters' ? 'active' : ''}" data-tab="letters">Mailbox (${state.letters.filter((l) => !l.read).length})</button>
        <button class="sheet-tab ${tab === 'almanac' ? 'active' : ''}" data-tab="almanac">Hybrids</button>
      `;

      if (tab === 'neighbors') {
        bodyHtml = VILLAGER_ORDER.map((vid) => {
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
        }).join('');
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
                <div class="card-sub" style="font-size:0.84rem;color:var(--ink)">${escapeHtml(l.body)}</div>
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
      } else {
        const discovered = state.discoveredCrops.length;
        bodyHtml = `
          <div class="card">
            <div class="card-info">
              <div class="card-title">Botanical Almanac (${discovered}/${CROP_LIST.length} Discovered)</div>
              <div class="card-sub">Plant compatible partners in touching beds. Beehives &amp; Mei's hearts boost pollination odds!</div>
            </div>
          </div>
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
        `;
      }
    } else if (this.sheet === 'season') {
      title = `New Season · Year ${state.year}`;
      const prog = getPrestigeProgress(state);
      bodyHtml = `
        <div class="card card-col">
          <div class="card-title">
            <span class="icon">${ICONS.heirloom}</span>
            <span>Golden Heirloom Seeds: ${state.heirloomSeeds}</span>
          </div>
          <div class="card-sub">
            Permanent bonus: <strong>+${state.heirloomSeeds * 25}% sell value</strong> &amp; <strong>+${state.heirloomSeeds * 10}% growth speed</strong>.
            Higher Years unlock Starlight Turnips (Y2+) and Golden Roses (Y3+) forever!
          </div>
        </div>

        <div class="card card-col">
          <div class="card-title">Year ${state.year} Homestead Milestones</div>
          <div class="card-sub">Coins Earned: ${state.stats.totalCoinsEarned.toLocaleString()} / ${prog.coinsGoal.toLocaleString()}</div>
          <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (state.stats.totalCoinsEarned / prog.coinsGoal) * 100)}%"></div></div>
          <div class="card-sub" style="margin-top:8px">Garden Beds Unlocked: ${prog.unlockedBeds} / ${prog.bedsGoal}</div>
          <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (prog.unlockedBeds / prog.bedsGoal) * 100)}%"></div></div>
          <div class="card-sub" style="margin-top:8px">Total Harvests: ${state.stats.totalHarvests} / ${prog.harvestsGoal}</div>
          <div class="progress-track"><div class="progress-fill" style="width:${Math.min(100, (state.stats.totalHarvests / prog.harvestsGoal) * 100)}%"></div></div>
          <button class="btn btn-gold" id="btn-prestige" style="margin-top:12px" ${prog.ready ? '' : 'disabled'}>
            ${prog.ready ? `Begin Year ${state.year + 1} (+${prog.pendingHeirloomSeeds} Heirloom Seeds)` : 'Complete Milestones to Advance'}
          </button>
        </div>

        <div class="card">
          <div class="card-info">
            <div class="card-title">Blossom Lanterns ${state.cosmetics.blossomLanterns ? '<span class="mini-tag up">Owned</span>' : ''}</div>
            <div class="card-sub">Soft rose-pink glowing lantern glass across the cottage garden.</div>
          </div>
          <button class="btn btn-gold" data-cosmetic="blossomLanterns" ${state.cosmetics.blossomLanterns || state.heirloomSeeds < COSMETIC_COSTS.blossomLanterns ? 'disabled' : ''}>
            ${state.cosmetics.blossomLanterns ? 'Active' : `${COSMETIC_COSTS.blossomLanterns} ★`}
          </button>
        </div>

        <div class="card">
          <div class="card-info">
            <div class="card-title">Golden Weathervane ${state.cosmetics.goldenWeathervane ? '<span class="mini-tag up">Owned</span>' : ''}</div>
            <div class="card-sub">Radiant spinning golden crystal crowning the wooden windmill.</div>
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
      `;
    } else if (this.sheet === 'settings') {
      title = 'Settings & Updates';
      bodyHtml = `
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
          <div style="display:flex;gap:6px">
            <button class="btn btn-soft" id="btn-skip-phase">Next Time</button>
            <button class="btn btn-soft" id="btn-toggle-rain">${state.weather === 'rain' ? 'Clear Sky' : 'Rain'}</button>
          </div>
        </div>

        <div class="card card-col">
          <div class="card-title">Over-The-Air Updates (v${escapeHtml(ota.currentVersion)})</div>
          <div class="card-sub">${escapeHtml(ota.message)}</div>
          <div style="display:flex;gap:8px;margin-top:8px">
            <button class="btn btn-sage" id="btn-check-ota">${ota.status === 'checking' ? 'Checking...' : 'Check for Updates'}</button>
            ${ota.status === 'available' || ota.status === 'ready' ? `<button class="btn btn-gold" id="btn-install-ota">${ota.status === 'ready' ? 'Restart & Apply' : 'Download Update'}</button>` : ''}
          </div>
        </div>

        <div class="card card-col">
          <div class="card-title">Save Backup</div>
          <div class="card-sub">Auto-saved locally. Export or restore a JSON backup anytime.</div>
          <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">
            <button class="btn btn-soft" id="btn-export-save">Export JSON</button>
            <label class="btn btn-soft" style="cursor:pointer;display:inline-flex;align-items:center">
              Import JSON
              <input type="file" accept="application/json,.json" id="input-import-save" style="display:none" />
            </label>
            <button class="btn btn-coral" id="btn-reset-save">Reset Farm</button>
          </div>
        </div>
      `;
    }

    this.sheetEl.innerHTML = `
      <div class="sheet-backdrop" id="sheet-backdrop">
        <div class="sheet" role="dialog" aria-label="${escapeHtml(title)}">
          <div class="sheet-handle"></div>
          <div class="sheet-header">
            <h2>${escapeHtml(title)}</h2>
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
        this.renderSheet(state, ota);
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
