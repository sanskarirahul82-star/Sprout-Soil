import type { CropDefinition } from '../systems/types';
import { ICONS } from './icons';

export type MiniGameKind = 'water' | 'harvest' | 'till';

export type MiniGameGrade = 'perfect' | 'good' | 'ok';

export interface MiniGameResult {
  kind: MiniGameKind;
  grade: MiniGameGrade;
  bedId: number;
  bonusCoins?: number;
  growthBoost?: number;
  fertilityBoost?: number;
}

export interface MiniGameConfig {
  kind: MiniGameKind;
  bedId: number;
  bedSubState: 'overgrown' | 'untilled' | 'growing' | 'ready' | 'tilled';
  crop: CropDefinition | null;
  toolLevel?: number; // 1 = Starter, 2 = Bronze, 3 = Iron, 4 = Gold
  sfxEnabled: boolean;
  onComplete: (result: MiniGameResult) => void;
  onCancel: () => void;
}

/**
 * Lightweight tactile audio cues for mini-games when SFX is enabled.
 * Uses its own short-lived Web Audio tones so src/systems/audio.ts stays untouched.
 */
function playMiniTone(
  enabled: boolean,
  freq: number,
  dur = 0.08,
  type: OscillatorType = 'sine',
  slideTo?: number,
  vol = 0.075
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = getSharedMiniAudioCtx(AC);
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Audio unavailable or blocked
  }
}

let sharedCtx: AudioContext | null = null;
function getSharedMiniAudioCtx(AC: typeof AudioContext): AudioContext | null {
  if (!sharedCtx) {
    sharedCtx = new AC();
  }
  return sharedCtx;
}

function spawnSpecks(parent: HTMLElement, xPct: number, yPct: number, colors: string[], count = 8): void {
  for (let i = 0; i < count; i++) {
    const el = document.createElement('span');
    el.className = 'mg-speck';
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const dist = 26 + Math.random() * 38;
    el.style.left = `${xPct}%`;
    el.style.top = `${yPct}%`;
    el.style.background = colors[i % colors.length];
    el.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    el.style.setProperty('--dy', `${Math.sin(angle) * dist - 14}px`);
    parent.appendChild(el);
    window.setTimeout(() => el.remove(), 580);
  }
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class FarmingMiniGameController {
  private readonly host: HTMLElement;
  private activeConfig: MiniGameConfig | null = null;
  private rafId: number | null = null;
  private finishTimer: number | null = null;
  private locked = false;

  // Watering state
  private dropPos = 0.08;
  private dropDir = 1;
  private sweetStart = 0.36;
  private sweetWidth = 0.28;
  private lastTickTime = 0;

  // Harvest state
  private pullProgress = 0;
  private harvestStartMs = 0;
  private swipeStartY: number | null = null;

  // Tilling/Weeding state
  private tillStep = 0;
  private tillStartMs = 0;

  constructor(host: HTMLElement) {
    this.host = host;
  }

  public isActive(): boolean {
    return this.activeConfig !== null;
  }

  public start(config: MiniGameConfig): void {
    // Ignore re-entrant start calls while a mini-game is already active or locked in its finish stamp
    if (this.activeConfig !== null || this.locked) return;
    this.destroy();
    this.activeConfig = config;
    this.locked = false;

    if (config.kind === 'water') {
      this.startWaterGame(config);
    } else if (config.kind === 'harvest') {
      this.startHarvestGame(config);
    } else {
      this.startTillGame(config);
    }
  }

  public cancel(): void {
    const cfg = this.activeConfig;
    this.destroy();
    cfg?.onCancel();
  }

  /** Allows keyboard Space / Enter / E to drive the active mini-game cleanly. */
  public handleKeyAction(): void {
    const cfg = this.activeConfig;
    if (!cfg || this.locked) return;
    if (cfg.kind === 'water') {
      this.triggerWaterLock();
    } else if (cfg.kind === 'harvest') {
      this.applyHarvestPull(24);
    } else {
      this.handleTillSpotTap(this.tillStep);
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.finishTimer !== null) {
      window.clearTimeout(this.finishTimer);
      this.finishTimer = null;
    }
    this.activeConfig = null;
    this.locked = false;
    this.host.innerHTML = '';
  }

  private finishWithStamp(
    grade: MiniGameGrade,
    badgeLabel: string,
    detailLabel: string,
    result: Omit<MiniGameResult, 'kind' | 'grade' | 'bedId'>
  ): void {
    const cfg = this.activeConfig;
    if (!cfg || this.locked) return;
    this.locked = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    const card = this.host.querySelector<HTMLElement>('.mg-card');
    if (card) {
      card.classList.add(grade === 'perfect' ? 'mg-perfect' : 'mg-success');
      const stamp = document.createElement('div');
      stamp.className = 'mg-result-stamp';
      stamp.innerHTML = `
        <div class="mg-result-badge ${grade === 'perfect' ? 'perfect' : ''}">${escapeHtml(badgeLabel)}</div>
        <div class="mg-result-detail">${escapeHtml(detailLabel)}</div>
      `;
      card.appendChild(stamp);
    }

    if (grade === 'perfect') {
      playMiniTone(cfg.sfxEnabled, 523.25, 0.14, 'triangle', 659.25, 0.085);
      window.setTimeout(() => playMiniTone(cfg.sfxEnabled, 783.99, 0.2, 'sine', 1046.5, 0.09), 65);
    } else {
      playMiniTone(cfg.sfxEnabled, 440, 0.14, 'triangle', 587.33, 0.075);
    }

    const completedResult: MiniGameResult = {
      kind: cfg.kind,
      grade,
      bedId: cfg.bedId,
      ...result,
    };
    const onComplete = cfg.onComplete;

    this.finishTimer = window.setTimeout(() => {
      if (this.activeConfig !== cfg) return;
      this.destroy();
      onComplete(completedResult);
    }, 680);
  }

  /* ------------------------------------------------------------
     1. WATERING MINI-GAME — Moving drop gauge + green sweet spot
     ------------------------------------------------------------ */
  private startWaterGame(cfg: MiniGameConfig): void {
    this.dropPos = 0.06;
    this.dropDir = 1;
    // Wider sweet spot with Bronze/Iron/Gold Watering Can upgrades (#25)
    const lvl = Math.max(1, Math.min(4, cfg.toolLevel ?? 1));
    this.sweetWidth = 0.26 + (lvl - 1) * 0.065;
    this.sweetStart = 0.18 + Math.random() * Math.max(0.1, 0.64 - this.sweetWidth);
    const bullStart = this.sweetStart + this.sweetWidth * 0.34;
    const bullWidth = this.sweetWidth * 0.32;
    const cropLabel = cfg.crop?.name ?? 'Garden Bed';

    this.host.innerHTML = `
      <div class="mg-backdrop" id="mg-backdrop">
        <div class="mg-card" role="dialog" aria-label="Watering mini-game">
          <div class="mg-header">
            <div class="mg-title-wrap">
              <div class="mg-title-icon"><span class="icon">${ICONS.water}</span></div>
              <div>
                <h3 class="mg-title">Water ${escapeHtml(cropLabel)}</h3>
                <div class="mg-sub">Tap in the green sweet spot for a Perfect Pour!</div>
              </div>
            </div>
            <button class="mg-close" id="mg-close" aria-label="Cancel"><span class="icon">${ICONS.close}</span></button>
          </div>

          <div class="mg-water-track-wrap">
            <div class="mg-water-track" id="mg-water-track">
              <div class="mg-water-sweet" style="left:${(this.sweetStart * 100).toFixed(1)}%;width:${(this.sweetWidth * 100).toFixed(1)}%"></div>
              <div class="mg-water-bullseye" style="left:${(bullStart * 100).toFixed(1)}%;width:${(bullWidth * 100).toFixed(1)}%"></div>
              <div class="mg-water-drop" id="mg-water-drop" style="left:${(this.dropPos * 100).toFixed(1)}%">
                <span class="icon">${ICONS.water}</span>
              </div>
            </div>
            <div class="mg-water-legend">
              <span>Dry</span>
              <span style="color:#2f7531">★ Perfect Pour Zone</span>
              <span>Splash</span>
            </div>
          </div>

          <button class="mg-action-btn" id="mg-pour-btn">Pour Water! (Tap / Space)</button>
        </div>
      </div>
    `;

    this.host.querySelector('#mg-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cancel();
    });
    this.host.querySelector('#mg-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.cancel();
    });
    const pourBtn = this.host.querySelector('#mg-pour-btn');
    pourBtn?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.triggerWaterLock();
    });
    this.host.querySelector('#mg-water-track')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.triggerWaterLock();
    });

    const dropEl = this.host.querySelector<HTMLElement>('#mg-water-drop');
    this.lastTickTime = performance.now();
    const speed = 0.92; // full sweep ~1.1s, smooth & cozy 2-second mini-game
    const tick = (now: number) => {
      if (!this.activeConfig || this.activeConfig.kind !== 'water' || this.locked) return;
      const dt = Math.min(0.05, (now - this.lastTickTime) / 1000);
      this.lastTickTime = now;
      this.dropPos += this.dropDir * speed * dt;
      if (this.dropPos >= 0.94) {
        this.dropPos = 0.94;
        this.dropDir = -1;
      } else if (this.dropPos <= 0.06) {
        this.dropPos = 0.06;
        this.dropDir = 1;
      }
      if (dropEl) {
        dropEl.style.left = `${(this.dropPos * 100).toFixed(2)}%`;
      }
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private triggerWaterLock(): void {
    const cfg = this.activeConfig;
    if (!cfg || this.locked) return;

    const sweetEnd = this.sweetStart + this.sweetWidth;
    const track = this.host.querySelector<HTMLElement>('#mg-water-track');
    const inSweet = this.dropPos >= this.sweetStart && this.dropPos <= sweetEnd;
    const nearSweet = this.dropPos >= this.sweetStart - 0.11 && this.dropPos <= sweetEnd + 0.11;

    if (track) {
      spawnSpecks(
        track,
        this.dropPos * 100,
        50,
        inSweet ? ['#86e8ff', '#ffe275', '#90ee7e'] : ['#86e8ff', '#d6f7ff'],
        inSweet ? 14 : 8
      );
    }

    if (inSweet) {
      this.finishWithStamp('perfect', 'PERFECT POUR!', '+16% bonus growth speed', {
        growthBoost: 0.16,
        fertilityBoost: 0.08,
      });
    } else if (nearSweet) {
      this.finishWithStamp('good', 'NICE POUR!', '+6% growth boost', {
        growthBoost: 0.06,
      });
    } else {
      this.finishWithStamp('ok', 'WATERED!', 'Soil nicely refreshed', {});
    }
  }

  /* ------------------------------------------------------------
     2. HARVESTING MINI-GAME — Rapid tap / swipe up to pull crop
     ------------------------------------------------------------ */
  private startHarvestGame(cfg: MiniGameConfig): void {
    this.pullProgress = 0;
    this.harvestStartMs = performance.now();
    this.swipeStartY = null;

    const crop = cfg.crop;
    const cropName = crop?.name ?? 'Crop';
    const primary = crop?.primaryColor ?? '#e67d47';
    const secondary = crop?.secondaryColor ?? '#c4572d';
    const foliage = crop?.foliageColor ?? '#5ca64e';

    this.host.innerHTML = `
      <div class="mg-backdrop" id="mg-backdrop">
        <div class="mg-card" role="dialog" aria-label="Harvesting mini-game">
          <div class="mg-header">
            <div class="mg-title-wrap">
              <div class="mg-title-icon"><span class="icon">${ICONS.harvest}</span></div>
              <div>
                <h3 class="mg-title">Harvest ${escapeHtml(cropName)}</h3>
                <div class="mg-sub">Tap fast or swipe up to tug it free!</div>
              </div>
            </div>
            <button class="mg-close" id="mg-close" aria-label="Cancel"><span class="icon">${ICONS.close}</span></button>
          </div>

          <div class="mg-harvest-stage" id="mg-harvest-stage">
            <div class="mg-timer-chip" id="mg-harvest-timer">0.0s · Fast = Bonus!</div>
            <div class="mg-swipe-hint">
              <span class="icon">${ICONS.swipeUp}</span>
              <span>Tap / Swipe</span>
            </div>
            <div class="mg-crop-puck" id="mg-crop-puck" style="background:linear-gradient(145deg,${primary},${secondary})">
              <div class="mg-crop-leaves">
                <span class="mg-crop-leaf" style="background:${foliage}"></span>
                <span class="mg-crop-leaf right" style="background:${foliage}"></span>
              </div>
              <span class="mg-crop-initial">${escapeHtml(cropName.charAt(0))}</span>
            </div>
            <div class="mg-soil-rim"></div>
          </div>

          <div class="mg-progress-bar">
            <div class="mg-progress-fill" id="mg-harvest-fill" style="width:0%"></div>
          </div>

          <button class="mg-action-btn harvest-btn" id="mg-pull-btn">Pull Crop! (Tap / Swipe Up)</button>
        </div>
      </div>
    `;

    this.host.querySelector('#mg-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cancel();
    });
    this.host.querySelector('#mg-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.cancel();
    });

    const stage = this.host.querySelector<HTMLElement>('#mg-harvest-stage');
    const pullBonus = (Math.max(1, Math.min(4, cfg.toolLevel ?? 1)) - 1) * 6;
    stage?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.swipeStartY = e.clientY;
      this.applyHarvestPull(22 + pullBonus);
    });
    stage?.addEventListener('pointermove', (e) => {
      if (this.swipeStartY === null || this.locked) return;
      const dy = this.swipeStartY - e.clientY;
      if (dy > 26) {
        this.swipeStartY = e.clientY;
        this.applyHarvestPull(30 + pullBonus);
      }
    });
    const resetSwipe = () => {
      this.swipeStartY = null;
    };
    stage?.addEventListener('pointerup', resetSwipe);
    stage?.addEventListener('pointercancel', resetSwipe);

    this.host.querySelector('#mg-pull-btn')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.applyHarvestPull(24 + pullBonus);
    });

    const timerEl = this.host.querySelector('#mg-harvest-timer');
    let lastTimerText = '';
    const updateTimer = () => {
      if (!this.activeConfig || this.activeConfig.kind !== 'harvest' || this.locked) return;
      const elapsedSec = (performance.now() - this.harvestStartMs) / 1000;
      if (timerEl) {
        const nextText =
          elapsedSec <= 2.4
            ? `${elapsedSec.toFixed(1)}s · Perfect Window!`
            : `${elapsedSec.toFixed(1)}s · Keep Pulling!`;
        if (nextText !== lastTimerText) {
          lastTimerText = nextText;
          timerEl.textContent = nextText;
        }
      }
      // Subtle soil resistance if idle for a beat
      this.rafId = requestAnimationFrame(updateTimer);
    };
    this.rafId = requestAnimationFrame(updateTimer);
  }

  private applyHarvestPull(amount: number): void {
    const cfg = this.activeConfig;
    if (!cfg || this.locked) return;

    this.pullProgress = Math.min(100, this.pullProgress + amount);
    const fill = this.host.querySelector<HTMLElement>('#mg-harvest-fill');
    if (fill) fill.style.width = `${this.pullProgress}%`;

    const puck = this.host.querySelector<HTMLElement>('#mg-crop-puck');
    const stage = this.host.querySelector<HTMLElement>('#mg-harvest-stage');
    const liftPx = Math.round((this.pullProgress / 100) * 34);
    if (puck) {
      puck.style.setProperty('--pull-y', `${-liftPx}px`);
      puck.classList.remove('wobble');
      void puck.offsetWidth;
      puck.classList.add('wobble');
    }

    if (stage) {
      spawnSpecks(stage, 50, 66, ['#a37145', '#6e4526', '#ffe48a'], 6);
    }

    playMiniTone(
      cfg.sfxEnabled,
      260 + this.pullProgress * 3.8,
      0.065,
      'triangle',
      320 + this.pullProgress * 4.5,
      0.065
    );

    if (this.pullProgress >= 100) {
      if (puck) {
        puck.classList.remove('wobble');
        puck.classList.add('popped');
      }
      if (stage) {
        spawnSpecks(
          stage,
          50,
          42,
          [cfg.crop?.primaryColor ?? '#ffd166', '#ffe680', '#87de74', '#fff8ea'],
          16
        );
      }

      const elapsedSec = (performance.now() - this.harvestStartMs) / 1000;
      const baseSell = cfg.crop?.baseSell ?? 12;
      if (elapsedSec <= 2.4) {
        const bonusCoins = Math.max(8, Math.round(baseSell * 0.45));
        this.finishWithStamp('perfect', 'PERFECT HARVEST!', `+${bonusCoins}c bonus & rich quality`, {
          bonusCoins,
          fertilityBoost: 0.22,
        });
      } else if (elapsedSec <= 4.0) {
        const bonusCoins = Math.max(4, Math.round(baseSell * 0.2));
        this.finishWithStamp('good', 'GREAT PULL!', `+${bonusCoins}c freshness bonus`, {
          bonusCoins,
        });
      } else {
        this.finishWithStamp('ok', 'HARVESTED!', 'Popped right into your basket', {});
      }
    }
  }

  /* ------------------------------------------------------------
     3. TILLING / WEEDING MINI-GAME — 3 glowing spots in sequence
     ------------------------------------------------------------ */
  private startTillGame(cfg: MiniGameConfig): void {
    this.tillStep = 0;
    this.tillStartMs = performance.now();
    const isWeeding = cfg.bedSubState === 'overgrown';
    const title = isWeeding ? 'Clear Weeds' : 'Till Soil';
    const subtitle = isWeeding
      ? 'Tap the 3 glowing weed tufts in order!'
      : 'Tap the 3 glowing soil spots in sequence!';
    const spotIcon = isWeeding ? ICONS.weed : ICONS.hoe;

    const coords = [
      { left: 22 + Math.random() * 8, top: 36 + Math.random() * 14 },
      { left: 48 + Math.random() * 8, top: 62 - Math.random() * 16 },
      { left: 74 + Math.random() * 8, top: 36 + Math.random() * 18 },
    ];

    this.host.innerHTML = `
      <div class="mg-backdrop" id="mg-backdrop">
        <div class="mg-card" role="dialog" aria-label="${escapeHtml(title)} mini-game">
          <div class="mg-header">
            <div class="mg-title-wrap">
              <div class="mg-title-icon"><span class="icon">${spotIcon}</span></div>
              <div>
                <h3 class="mg-title">${escapeHtml(title)}</h3>
                <div class="mg-sub">${escapeHtml(subtitle)}</div>
              </div>
            </div>
            <button class="mg-close" id="mg-close" aria-label="Cancel"><span class="icon">${ICONS.close}</span></button>
          </div>

          <div class="mg-soil-bed" id="mg-soil-bed">
            ${coords
              .map(
                (pt, i) => `
                <button
                  type="button"
                  class="mg-soil-spot ${i === 0 ? 'active' : ''}"
                  data-spot="${i}"
                  style="left:${pt.left.toFixed(1)}%;top:${pt.top.toFixed(1)}%"
                  aria-label="Soil spot ${i + 1}"
                >
                  <span class="mg-soil-spot-num">${i + 1}</span>
                  <span class="icon">${spotIcon}</span>
                </button>`
              )
              .join('')}
          </div>

          <div class="mg-soil-status-row">
            <span id="mg-till-hint">Tap spot #1 first!</span>
            <span id="mg-till-count">0 / 3 cleared</span>
          </div>
        </div>
      </div>
    `;

    this.host.querySelector('#mg-close')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.cancel();
    });
    this.host.querySelector('#mg-backdrop')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) this.cancel();
    });

    this.host.querySelectorAll<HTMLButtonElement>('[data-spot]').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.handleTillSpotTap(Number(btn.dataset.spot));
      });
    });
  }

  private handleTillSpotTap(idx: number): void {
    const cfg = this.activeConfig;
    if (!cfg || this.locked) return;
    const bedEl = this.host.querySelector<HTMLElement>('#mg-soil-bed');
    const spotBtn = this.host.querySelector<HTMLButtonElement>(`[data-spot="${idx}"]`);
    if (!spotBtn) return;

    if (idx !== this.tillStep) {
      spotBtn.classList.remove('wrong');
      void spotBtn.offsetWidth;
      spotBtn.classList.add('wrong');
      const hintEl = this.host.querySelector('#mg-till-hint');
      if (hintEl) hintEl.textContent = `Tap spot #${this.tillStep + 1} next!`;
      playMiniTone(cfg.sfxEnabled, 180, 0.08, 'square', 130, 0.04);
      return;
    }

    const leftPct = parseFloat(spotBtn.style.left) || 50;
    const topPct = parseFloat(spotBtn.style.top) || 50;
    spotBtn.classList.remove('active');
    spotBtn.classList.add('done');
    spotBtn.innerHTML = `
      <span class="mg-soil-spot-num">✓</span>
      <span class="icon">${ICONS.check}</span>
    `;

    if (bedEl) {
      spawnSpecks(
        bedEl,
        leftPct,
        topPct,
        cfg.bedSubState === 'overgrown'
          ? ['#73bd58', '#9be06c', '#a37145']
          : ['#b07b4f', '#6b4222', '#ffe68c'],
        10
      );
    }

    playMiniTone(cfg.sfxEnabled, 320 + this.tillStep * 95, 0.09, 'triangle', 420 + this.tillStep * 110, 0.075);

    this.tillStep += 1;
    const countEl = this.host.querySelector('#mg-till-count');
    if (countEl) countEl.textContent = `${this.tillStep} / 3 cleared`;

    if (this.tillStep < 3) {
      const nextBtn = this.host.querySelector<HTMLButtonElement>(`[data-spot="${this.tillStep}"]`);
      nextBtn?.classList.add('active');
      const hintEl = this.host.querySelector('#mg-till-hint');
      if (hintEl) hintEl.textContent = `Great! Now tap spot #${this.tillStep + 1}!`;
    } else {
      const elapsedSec = (performance.now() - this.tillStartMs) / 1000;
      const isWeeding = cfg.bedSubState === 'overgrown';
      const swiftWindow = 2.6 + (Math.max(1, Math.min(4, cfg.toolLevel ?? 1)) - 1) * 0.6;
      if (elapsedSec <= swiftWindow) {
        this.finishWithStamp(
          'perfect',
          'SWIFT PREP!',
          isWeeding ? '+5c & weeds cleared cleanly!' : '+5c & extra rich loam!',
          {
            bonusCoins: 5,
            fertilityBoost: 0.14,
          }
        );
      } else {
        this.finishWithStamp(
          'ok',
          isWeeding ? 'BED CLEARED!' : 'SOIL TILLED!',
          isWeeding ? 'Ready to till warm soil' : 'Ready for your seeds!',
          { fertilityBoost: 0.05 }
        );
      }
    }
  }
}
