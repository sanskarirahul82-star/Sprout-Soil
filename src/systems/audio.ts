import type { TimePhase, VoiceCharacterId, WeatherType } from './types';

// Pentatonic cozy scales tuned per time of day
const SCALES: Record<TimePhase, number[]> = {
  morning: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
  golden: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33],
  sunset: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
  night: [196.0, 220.0, 261.63, 293.66, 329.63, 392.0],
};

interface VoiceProfile {
  baseFreq: number;
  range: number;
  wave: OscillatorType;
  harmonicRatio?: number;
  harmonicWave?: OscillatorType;
  harmonicGain?: number;
  filterFreq: number;
  filterQ: number;
  duration: number;
  volume: number;
  pitchBend: number; // multiplier applied toward end of syllable
  melodicSteps?: number[]; // gentle musical contour multipliers
}

/**
 * Distinct, warm Animal Crossing-style gibberish voice profiles for each character.
 * Every voice passes through a gentle lowpass filter so blips sound rounded and cozy
 * on both desktop and Android WebView speakers.
 */
const VOICE_PROFILES: Record<VoiceCharacterId, VoiceProfile> = {
  // Warm, gentle, melodic flute-like tone for Mei
  mei: {
    baseFreq: 523.25, // C5
    range: 70,
    wave: 'sine',
    harmonicRatio: 2.0,
    harmonicWave: 'triangle',
    harmonicGain: 0.22,
    filterFreq: 1950,
    filterQ: 0.85,
    duration: 0.074,
    volume: 0.058,
    pitchBend: 1.045,
    melodicSteps: [1.0, 1.122, 1.26, 1.122, 1.335, 1.26, 1.498, 1.26],
  },
  // Steady, earthy, gentle baritone-tenor for Rowan
  rowan: {
    baseFreq: 246.94, // B3
    range: 48,
    wave: 'triangle',
    harmonicRatio: 1.5,
    harmonicWave: 'sine',
    harmonicGain: 0.16,
    filterFreq: 980,
    filterQ: 0.9,
    duration: 0.068,
    volume: 0.06,
    pitchBend: 1.02,
    melodicSteps: [1.0, 1.06, 1.122, 0.944, 1.0],
  },
  // Clever, breezy, lilting merchant tone for Sora
  sora: {
    baseFreq: 440.0, // A4
    range: 86,
    wave: 'triangle',
    harmonicRatio: 2.0,
    harmonicWave: 'sine',
    harmonicGain: 0.14,
    filterFreq: 1750,
    filterQ: 1.0,
    duration: 0.058,
    volume: 0.052,
    pitchBend: 0.96,
    melodicSteps: [1.0, 1.189, 1.06, 1.26, 0.944],
  },
  // Deep, jolly, warm carpenter hum for Barnaby
  barnaby: {
    baseFreq: 164.81, // E3
    range: 38,
    wave: 'sawtooth',
    harmonicRatio: 2.0,
    harmonicWave: 'sine',
    harmonicGain: 0.28,
    filterFreq: 540,
    filterQ: 0.75,
    duration: 0.082,
    volume: 0.048,
    pitchBend: 1.03,
    melodicSteps: [0.944, 1.0, 1.06, 1.0, 0.891],
  },
  // Bouncy, bright, playful forest-sprite chirp for Kiki
  kiki: {
    baseFreq: 659.25, // E5
    range: 110,
    wave: 'sine',
    harmonicRatio: 1.5,
    harmonicWave: 'sine',
    harmonicGain: 0.18,
    filterFreq: 2650,
    filterQ: 1.05,
    duration: 0.05,
    volume: 0.048,
    pitchBend: 1.09,
    melodicSteps: [1.0, 1.189, 1.335, 1.122, 1.498, 1.26],
  },
};

const MIN_BLIP_INTERVAL_MS = 42;
const UNLOCK_EVENTS: Array<keyof WindowEventMap> = [
  'pointerdown',
  'touchstart',
  'mousedown',
  'click',
  'keydown',
];

export type VoiceEmotion = string | undefined;

export interface VoiceBlipEventDetail {
  characterId?: string;
  speaker?: string;
  char?: string;
  emotion?: string;
}

interface EmotionVoiceMod {
  pitchMul: number;
  durMul: number;
  volMul: number;
  filterMul: number;
  minIntervalMs: number;
}

function getEmotionMod(emotion?: string): EmotionVoiceMod {
  switch ((emotion ?? '').toLowerCase()) {
    case 'blush':
    case 'shy':
      // Softer, slower, gently flustered tone
      return { pitchMul: 0.96, durMul: 1.24, volMul: 0.72, filterMul: 0.86, minIntervalMs: 62 };
    case 'excited':
    case 'surprised':
    case 'proud':
      // Brighter, faster, higher energy
      return { pitchMul: 1.12, durMul: 0.82, volMul: 1.06, filterMul: 1.22, minIntervalMs: 36 };
    case 'worried':
    case 'thoughtful':
      // Lower, mellower, slightly slower
      return { pitchMul: 0.86, durMul: 1.14, volMul: 0.84, filterMul: 0.8, minIntervalMs: 54 };
    case 'happy':
      return { pitchMul: 1.04, durMul: 0.95, volMul: 1.0, filterMul: 1.08, minIntervalMs: 42 };
    case 'warm':
    default:
      return { pitchMul: 1.0, durMul: 1.0, volMul: 0.96, filterMul: 1.0, minIntervalMs: MIN_BLIP_INTERVAL_MS };
  }
}

let activeAudioManager: AudioManager | null = null;
let globalListenersAttached = false;
let voiceEventAttached = false;
let unlockListenersActive = false;

function normalizeCharacterId(raw?: string): VoiceCharacterId {
  const key = (raw ?? 'mei').toLowerCase().trim();
  if (key in VOICE_PROFILES) {
    return key as VoiceCharacterId;
  }
  return 'mei';
}

function vowelMultiplier(ch?: string): number {
  if (!ch) return 1.0;
  const lower = ch.toLowerCase();
  switch (lower) {
    case 'a':
      return 1.02;
    case 'e':
      return 1.09;
    case 'i':
      return 1.16;
    case 'o':
      return 0.96;
    case 'u':
      return 0.9;
    case '?':
      return 1.2;
    default: {
      // Gentle deterministic tilt from character code so gibberish sounds like syllables
      const code = lower.charCodeAt(0);
      return 0.94 + ((code * 17) % 13) * 0.012;
    }
  }
}

function isVowelChar(ch?: string): boolean {
  return Boolean(ch && /[aeiouy]/i.test(ch));
}

function getOrCreateAudioManager(): AudioManager {
  if (!activeAudioManager) {
    activeAudioManager = new AudioManager();
  }
  return activeAudioManager;
}

function attachGlobalVoiceAndUnlockListeners(): void {
  if (typeof window === 'undefined') return;

  if (!voiceEventAttached) {
    voiceEventAttached = true;
    window.addEventListener('sprout:voice-blip', (evt: Event) => {
      const detail = (evt as CustomEvent<VoiceBlipEventDetail>).detail;
      const charId = detail?.characterId ?? detail?.speaker ?? 'mei';
      getOrCreateAudioManager().playVoiceBlip(charId, detail?.char, detail?.emotion);
    });
  }

  if (!globalListenersAttached) {
    globalListenersAttached = true;

    const handleFirstGesture = (): void => {
      const mgr = getOrCreateAudioManager();
      mgr.unlock();
      if (mgr.isContextRunning() && unlockListenersActive) {
        unlockListenersActive = false;
        for (const evtName of UNLOCK_EVENTS) {
          window.removeEventListener(evtName, handleFirstGesture, true);
        }
      }
    };

    unlockListenersActive = true;
    for (const evtName of UNLOCK_EVENTS) {
      window.addEventListener(evtName, handleFirstGesture, { capture: true, passive: true });
    }

    // Android WebView often suspends AudioContext when backgrounded; re-resume on return
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && activeAudioManager) {
        activeAudioManager.resumeIfNeeded();
      }
    });
  }
}

/**
 * Direct helper to play a single Animal Crossing-style gibberish voice blip
 * for a character ('rowan', 'mei', 'sora', 'barnaby', or 'kiki').
 */
export function playVoiceBlip(characterId: VoiceCharacterId | string, char?: string, emotion?: string): void {
  getOrCreateAudioManager().playVoiceBlip(characterId, char, emotion);
}

/**
 * Procedural Web Audio synthesizer for cozy kalimba BGM, rain ambience,
 * and tactile gardening + Animal Crossing-style dialogue voice SFX.
 * Zero external audio files needed!
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private riverGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicEnabled = true;
  private sfxEnabled = true;
  private bgmTimer = 0;
  private noteIdx = 0;
  private currentPhase: TimePhase = 'morning';
  private currentWeather: WeatherType = 'clear';
  private waterAmbienceTarget = 0;
  private unlockedBufferPlayed = false;
  private voiceStepCounter: Record<VoiceCharacterId, number> = {
    mei: 0,
    rowan: 0,
    sora: 0,
    barnaby: 0,
    kiki: 0,
  };
  private lastBlipMs = 0;

  constructor() {
    activeAudioManager = this;
    attachGlobalVoiceAndUnlockListeners();
  }

  public isContextRunning(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public resumeIfNeeded(): void {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume().catch(() => undefined);
    }
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
      } catch {
        return;
      }
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.initNoiseBuffer();
      this.initRainNoise();
      this.initRiverNoise();
    }

    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      void this.ctx.resume().catch(() => undefined);
    }

    // Play a 1-sample silent buffer on first user gesture so Android WebView / iOS reliably unlocks audio
    if (!this.unlockedBufferPlayed && this.ctx) {
      try {
        const silent = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = silent;
        src.connect(this.ctx.destination);
        src.start(0);
        this.unlockedBufferPlayed = true;
      } catch {
        // Ignore if context is still initializing
      }
    }
  }

  private initNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * 0.25));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  private initRainNoise(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.25;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 0.55;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0;

    src.connect(filter);
    filter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    src.start();
  }

  private initRiverNoise(): void {
    if (!this.ctx || !this.masterGain) return;
    const sampleRate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, sampleRate * 2, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.06 * white) / 1.06;
      data[i] = last * 0.9;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 540;
    filter.Q.value = 0.6;

    this.riverGain = this.ctx.createGain();
    this.riverGain.gain.value = 0;

    src.connect(filter);
    filter.connect(this.riverGain);
    this.riverGain.connect(this.masterGain);
    src.start();
  }

  public setSettings(music: boolean, sfx: boolean): void {
    this.musicEnabled = music;
    this.sfxEnabled = sfx;
    this.syncRainVolume();
    this.syncRiverVolume();
  }

  public setAtmosphere(phase: TimePhase, weather: WeatherType): void {
    this.currentPhase = phase;
    this.currentWeather = weather;
    this.syncRainVolume();
  }

  public setWaterAmbience(level: number): void {
    this.waterAmbienceTarget = Math.max(0, Math.min(1, level));
    this.syncRiverVolume();
  }

  private syncRainVolume(): void {
    if (!this.rainGain || !this.ctx) return;
    const target = !this.musicEnabled
      ? 0
      : this.currentWeather === 'rain'
        ? 0.14
        : this.currentWeather === 'drizzle'
          ? 0.065
          : 0;
    this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  }

  private syncRiverVolume(): void {
    if (!this.riverGain || !this.ctx) return;
    const target = this.musicEnabled ? this.waterAmbienceTarget * 0.16 : 0;
    this.riverGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.25);
  }

  public update(dt: number): void {
    if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') return;
    this.bgmTimer -= dt;
    if (this.bgmTimer <= 0) {
      this.playCozyNote();
      this.bgmTimer =
        this.currentPhase === 'night'
          ? 1.45 + Math.random() * 0.9
          : 0.95 + Math.random() * 0.8;
    }
  }

  private playCozyNote(): void {
    if (!this.ctx || !this.masterGain) return;
    const scale = SCALES[this.currentPhase];
    const pattern = [0, 2, 4, 2, 3, 5, 4, 1];
    const baseFreq =
      scale[(pattern[this.noteIdx % pattern.length] + Math.floor(Math.random() * 2)) % scale.length];
    this.noteIdx++;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = this.currentPhase === 'night' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(baseFreq, t);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.052, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.85);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 1.9);

    // Occasional soft fifth shimmer
    if (this.noteIdx % 4 === 0) {
      const h = this.ctx.createOscillator();
      h.type = 'sine';
      h.frequency.setValueAtTime(baseFreq * 1.5, t + 0.14);
      const hg = this.ctx.createGain();
      hg.gain.setValueAtTime(0.0001, t + 0.14);
      hg.gain.linearRampToValueAtTime(0.025, t + 0.18);
      hg.gain.exponentialRampToValueAtTime(0.0001, t + 1.95);
      h.connect(hg);
      hg.connect(this.masterGain);
      h.start(t + 0.14);
      h.stop(t + 2.0);
    }
  }

  private tone(
    freq: number,
    dur: number,
    type: OscillatorType,
    vol = 0.12,
    slideTo?: number,
    delay = 0
  ): void {
    if (!this.sfxEnabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public playWeedClear(): void {
    this.tone(240, 0.08, 'triangle', 0.12, 110);
    this.tone(320, 0.09, 'sine', 0.09, 520, 0.04);
  }

  public playTill(): void {
    this.tone(150, 0.11, 'square', 0.045, 75);
    this.tone(110, 0.1, 'triangle', 0.11, 68, 0.03);
  }

  public playPlant(): void {
    this.tone(380, 0.08, 'sine', 0.11, 560);
    this.tone(540, 0.1, 'triangle', 0.07, 680, 0.05);
  }

  public playWater(): void {
    this.tone(480, 0.14, 'sine', 0.09, 780);
    this.tone(620, 0.12, 'sine', 0.07, 360, 0.06);
    this.tone(720, 0.1, 'sine', 0.05, 920, 0.11);
  }

  public playCompost(): void {
    this.tone(300, 0.16, 'triangle', 0.09, 440);
    this.tone(450, 0.2, 'sine', 0.07, 600, 0.08);
  }

  public playHarvest(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.tone(f, 0.26, 'triangle', 0.09, undefined, i * 0.055);
    });
  }

  public playCoin(): void {
    this.tone(987.77, 0.12, 'sine', 0.09);
    this.tone(1318.51, 0.26, 'sine', 0.1, undefined, 0.065);
  }

  public playHybrid(): void {
    [523.25, 659.25, 783.99, 987.77, 1318.51].forEach((f, i) => {
      this.tone(f, 0.42, 'sine', 0.1, undefined, i * 0.075);
    });
  }

  /**
   * Plays a pleasant, character-distinct Animal Crossing-style gibberish blip.
   * Safe against double-triggers when both direct callback and `sprout:voice-blip` fire.
   */
  public playVoiceBlip(speaker?: VoiceCharacterId | string, char?: string, emotion?: string): void {
    if (!this.sfxEnabled) return;
    // Skip silent whitespace & soft punctuation marks
    if (char && /[\s.,;:—–\-'"()[\]]/.test(char)) return;

    const emo = getEmotionMod(emotion);
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastBlipMs < emo.minIntervalMs) return;

    if (!this.ctx) {
      this.unlock();
    } else if (this.ctx.state !== 'running') {
      this.resumeIfNeeded();
    }

    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    this.lastBlipMs = nowMs;

    const id = normalizeCharacterId(speaker);
    const profile = VOICE_PROFILES[id];
    const step = this.voiceStepCounter[id]++;
    const steps = profile.melodicSteps;
    const melodicMul = steps && steps.length > 0 ? steps[step % steps.length] : 1.0;
    const vowelMul = vowelMultiplier(char);
    const jitter = (Math.random() - 0.5) * profile.range;

    const freq = Math.max(90, (profile.baseFreq * melodicMul * vowelMul + jitter) * emo.pitchMul);
    const dur = profile.duration * (isVowelChar(char) ? 1.12 : 0.92) * emo.durMul;
    const bend = char === '?' ? Math.max(1.14, profile.pitchBend) : profile.pitchBend;
    const t = this.ctx.currentTime;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(profile.filterFreq * (isVowelChar(char) ? 1.08 : 0.95) * emo.filterMul, t);
    filter.Q.value = profile.filterQ;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(profile.volume * emo.volMul, t + 0.009);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const osc = this.ctx.createOscillator();
    osc.type = profile.wave;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(85, freq * bend), t + dur);

    osc.connect(filter);
    filter.connect(env);
    env.connect(this.masterGain);

    osc.start(t);
    osc.stop(t + dur + 0.02);

    // Subtle harmonic overtone for warm, lyrical voice color (especially Mei)
    if (profile.harmonicRatio && profile.harmonicGain) {
      const over = this.ctx.createOscillator();
      over.type = profile.harmonicWave ?? 'sine';
      over.frequency.setValueAtTime(freq * profile.harmonicRatio, t);
      over.frequency.exponentialRampToValueAtTime(
        Math.max(120, freq * profile.harmonicRatio * bend),
        t + dur
      );
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(profile.harmonicGain, t);
      over.connect(og);
      og.connect(filter);
      over.start(t);
      over.stop(t + dur + 0.02);
    }
  }

  public playClick(): void {
    this.tone(560, 0.05, 'triangle', 0.06, 440);
  }

  public playHeartUp(): void {
    [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
      this.tone(f, 0.34, 'triangle', 0.1, undefined, i * 0.07);
    });
  }

  public playFootstep(surface: 'grass' | 'stone' | 'wood' = 'grass'): void {
    if (!this.sfxEnabled || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    const pitchJitter = 0.92 + Math.random() * 0.16;

    // Soft surface noise transient
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      if (surface === 'grass') {
        filter.type = 'bandpass';
        filter.frequency.value = 1450 * pitchJitter;
        filter.Q.value = 0.7;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.036, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      } else if (surface === 'stone') {
        filter.type = 'bandpass';
        filter.frequency.value = 2100 * pitchJitter;
        filter.Q.value = 1.6;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.042, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      } else {
        filter.type = 'lowpass';
        filter.frequency.value = 950 * pitchJitter;
        filter.Q.value = 1.2;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.045, t + 0.006);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      }

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      const maxOffset = Math.max(0, this.noiseBuffer.duration - 0.11);
      src.start(t, Math.random() * maxOffset, 0.1);
    }

    // Subtle body thump matching ground hardness
    if (surface === 'stone') {
      this.tone(185 * pitchJitter, 0.04, 'triangle', 0.045, 92);
    } else if (surface === 'wood') {
      this.tone(142 * pitchJitter, 0.058, 'triangle', 0.06, 76);
    } else {
      this.tone(98 * pitchJitter, 0.045, 'sine', 0.025, 62);
    }
  }

  public playZoneTransition(): void {
    const scale = SCALES[this.currentPhase];
    const notes = [scale[0], scale[2], scale[4], scale[0] * 2];
    notes.forEach((f, i) => {
      this.tone(f, 0.58, 'sine', 0.048 - i * 0.005, undefined, i * 0.085);
      if (i >= 2) {
        this.tone(f * 1.5, 0.45, 'triangle', 0.018, undefined, i * 0.085 + 0.04);
      }
    });
  }

  public playJump(): void {
    this.tone(240, 0.12, 'sine', 0.08, 490);
    this.tone(360, 0.09, 'triangle', 0.04, 560, 0.02);
  }

  public playLand(wet = false): void {
    if (wet) {
      this.playSplash();
      return;
    }
    this.tone(135, 0.075, 'triangle', 0.065, 62);
  }

  public playSplash(): void {
    this.tone(540, 0.09, 'sine', 0.065, 310);
    this.tone(760, 0.07, 'sine', 0.04, 420, 0.03);
  }

  public playCampfire(): void {
    this.tone(180, 0.16, 'sawtooth', 0.04, 290);
    this.tone(320, 0.24, 'triangle', 0.065, 480, 0.06);
  }
}

// Register global gesture unlock & sprout:voice-blip listener immediately on module load
attachGlobalVoiceAndUnlockListeners();
