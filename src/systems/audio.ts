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
  triangleGain: number;
  sineGain: number;
  harmonicRatio: number;
  harmonicGain: number;
  lowpassFreq: number;
  lowpassQ: number;
  formantMix: number;
  duration: number;
  volume: number;
  cadenceMs: number;
  pitchSpan: number; // scales letter-to-pitch expression
  glideBias: number; // subtle upward/downward inflection per character
}

interface LetterPhoneme {
  pitchMul: number; // distinct vocal pitch multiplier for a-z
  glide: number; // short pitch glide multiplier toward end of syllable
  f1: number; // lower vocal tract formant (Hz)
  f2: number; // upper vocal tract formant (Hz)
  durMul: number;
}

/**
 * Hand-tuned Animal Crossing-style Animalese phoneme map for every letter a-z.
 * Each letter carries a distinct soft vocal pitch ratio, subtle glide, and vowel-like
 * F1/F2 formant targets so dialogue reads like charming, rapid gibberish speech.
 */
const ANIMALESE_LETTERS: Record<string, LetterPhoneme> = {
  a: { pitchMul: 1.00, glide: 1.04, f1: 720, f2: 1240, durMul: 1.12 },
  b: { pitchMul: 0.92, glide: 1.07, f1: 420, f2: 960, durMul: 0.90 },
  c: { pitchMul: 1.06, glide: 0.97, f1: 540, f2: 1620, durMul: 0.88 },
  d: { pitchMul: 0.96, glide: 1.05, f1: 480, f2: 1450, durMul: 0.90 },
  e: { pitchMul: 1.09, glide: 1.02, f1: 520, f2: 1840, durMul: 1.08 },
  f: { pitchMul: 1.04, glide: 0.96, f1: 460, f2: 1320, durMul: 0.86 },
  g: { pitchMul: 0.89, glide: 1.06, f1: 380, f2: 1120, durMul: 0.94 },
  h: { pitchMul: 1.02, glide: 0.98, f1: 560, f2: 1380, durMul: 0.84 },
  i: { pitchMul: 1.15, glide: 1.03, f1: 360, f2: 2050, durMul: 1.04 },
  j: { pitchMul: 1.10, glide: 0.94, f1: 430, f2: 1700, durMul: 0.92 },
  k: { pitchMul: 1.07, glide: 1.05, f1: 500, f2: 1580, durMul: 0.86 },
  l: { pitchMul: 0.98, glide: 1.04, f1: 440, f2: 1180, durMul: 0.96 },
  m: { pitchMul: 0.94, glide: 1.02, f1: 350, f2: 1020, durMul: 1.00 },
  n: { pitchMul: 0.97, glide: 1.03, f1: 390, f2: 1280, durMul: 0.96 },
  o: { pitchMul: 0.95, glide: 0.96, f1: 500, f2: 920, durMul: 1.12 },
  p: { pitchMul: 1.03, glide: 1.08, f1: 460, f2: 1100, durMul: 0.86 },
  q: { pitchMul: 0.99, glide: 1.09, f1: 420, f2: 1060, durMul: 0.94 },
  r: { pitchMul: 0.93, glide: 1.05, f1: 450, f2: 1300, durMul: 0.92 },
  s: { pitchMul: 1.12, glide: 0.97, f1: 480, f2: 1760, durMul: 0.84 },
  t: { pitchMul: 1.05, glide: 1.04, f1: 510, f2: 1640, durMul: 0.86 },
  u: { pitchMul: 0.90, glide: 0.98, f1: 340, f2: 860, durMul: 1.10 },
  v: { pitchMul: 0.95, glide: 1.06, f1: 410, f2: 1160, durMul: 0.92 },
  w: { pitchMul: 0.91, glide: 1.08, f1: 360, f2: 900, durMul: 0.98 },
  x: { pitchMul: 1.08, glide: 0.95, f1: 520, f2: 1720, durMul: 0.88 },
  y: { pitchMul: 1.13, glide: 1.05, f1: 400, f2: 1920, durMul: 1.02 },
  z: { pitchMul: 1.01, glide: 0.96, f1: 470, f2: 1560, durMul: 0.90 },
};

/**
 * Distinct, warm Animal Crossing-style Animalese voice profiles.
 * Every voice uses a soft triangle/sine blend shaped through parallel vowel formant filters
 * and a gentle low-pass filter (~1800Hz center) so voices feel cute, rounded, and alive.
 */
const VOICE_PROFILES: Record<VoiceCharacterId, VoiceProfile> = {
  // Mei: warm, gentle alto
  mei: {
    baseFreq: 370.0, // F#4
    triangleGain: 0.62,
    sineGain: 0.52,
    harmonicRatio: 2.0,
    harmonicGain: 0.14,
    lowpassFreq: 1780,
    lowpassQ: 0.72,
    formantMix: 0.42,
    duration: 0.068,
    volume: 0.095,
    cadenceMs: 50,
    pitchSpan: 0.95,
    glideBias: 1.03,
  },
  // Rowan: friendly mid-tone
  rowan: {
    baseFreq: 277.18, // C#4
    triangleGain: 0.68,
    sineGain: 0.46,
    harmonicRatio: 1.5,
    harmonicGain: 0.12,
    lowpassFreq: 1620,
    lowpassQ: 0.7,
    formantMix: 0.38,
    duration: 0.064,
    volume: 0.095,
    cadenceMs: 48,
    pitchSpan: 0.9,
    glideBias: 1.01,
  },
  // Sora: bright, peppy
  sora: {
    baseFreq: 440.0, // A4
    triangleGain: 0.6,
    sineGain: 0.5,
    harmonicRatio: 2.0,
    harmonicGain: 0.16,
    lowpassFreq: 1920,
    lowpassQ: 0.78,
    formantMix: 0.46,
    duration: 0.056,
    volume: 0.088,
    cadenceMs: 40,
    pitchSpan: 1.12,
    glideBias: 1.05,
  },
  // Barnaby: deep, warm, grumbly (triangle/sine only — never harsh sawtooth!)
  barnaby: {
    baseFreq: 164.81, // E3
    triangleGain: 0.76,
    sineGain: 0.56,
    harmonicRatio: 2.0,
    harmonicGain: 0.18,
    lowpassFreq: 1080,
    lowpassQ: 0.68,
    formantMix: 0.34,
    duration: 0.078,
    volume: 0.105,
    cadenceMs: 56,
    pitchSpan: 0.85,
    glideBias: 0.985,
  },
  // Kiki: playful, high
  kiki: {
    baseFreq: 554.37, // C#5
    triangleGain: 0.54,
    sineGain: 0.58,
    harmonicRatio: 1.5,
    harmonicGain: 0.14,
    lowpassFreq: 2040,
    lowpassQ: 0.8,
    formantMix: 0.45,
    duration: 0.052,
    volume: 0.082,
    cadenceMs: 38,
    pitchSpan: 1.22,
    glideBias: 1.07,
  },
};

const MIN_BLIP_INTERVAL_MS = 38;
const UNLOCK_EVENTS: Array<keyof WindowEventMap> = [
  'pointerdown',
  'touchstart',
  'touchend',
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
  glideMul: number;
  cadenceMul: number;
}

function getEmotionMod(emotion?: string): EmotionVoiceMod {
  switch ((emotion ?? '').toLowerCase()) {
    case 'blush':
    case 'shy':
      return { pitchMul: 0.97, durMul: 1.18, volMul: 0.78, filterMul: 0.88, glideMul: 0.97, cadenceMul: 1.22 };
    case 'excited':
    case 'surprised':
    case 'proud':
      return { pitchMul: 1.11, durMul: 0.86, volMul: 1.08, filterMul: 1.18, glideMul: 1.07, cadenceMul: 0.82 };
    case 'worried':
    case 'thoughtful':
      return { pitchMul: 0.88, durMul: 1.14, volMul: 0.86, filterMul: 0.82, glideMul: 0.94, cadenceMul: 1.18 };
    case 'happy':
      return { pitchMul: 1.05, durMul: 0.96, volMul: 1.02, filterMul: 1.06, glideMul: 1.04, cadenceMul: 0.94 };
    case 'warm':
    default:
      return { pitchMul: 1.0, durMul: 1.0, volMul: 0.98, filterMul: 1.0, glideMul: 1.0, cadenceMul: 1.0 };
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

function getLetterPhoneme(ch?: string): LetterPhoneme {
  if (!ch) return ANIMALESE_LETTERS.a;
  const lower = ch.toLowerCase();
  if (lower in ANIMALESE_LETTERS) return ANIMALESE_LETTERS[lower];
  if (lower === '?') return { pitchMul: 1.14, glide: 1.22, f1: 540, f2: 1860, durMul: 1.16 };
  if (lower === '!') return { pitchMul: 1.16, glide: 1.1, f1: 680, f2: 1740, durMul: 1.04 };
  const code = lower.charCodeAt(0);
  const idx = code % 26;
  const key = String.fromCharCode(97 + idx);
  return ANIMALESE_LETTERS[key] ?? ANIMALESE_LETTERS.a;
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
    const handleResume = (): void => {
      if (!document.hidden && activeAudioManager) {
        activeAudioManager.resumeIfNeeded();
      }
    };
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('pageshow', handleResume);
    window.addEventListener('focus', handleResume);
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
   * Plays a warm, cute Animal Crossing-style Animalese syllable for the given letter (a-z).
   * Synthesized via a triangle/sine vocal blend shaped by dual vowel formant filters (F1/F2)
   * and a gentle low-pass filter (~1800Hz) with a fast, click-free attack/decay envelope.
   */
  public playVoiceBlip(speaker?: VoiceCharacterId | string, char?: string, emotion?: string): void {
    if (!this.sfxEnabled) return;
    // Skip silent whitespace & soft punctuation marks
    if (char && /[\s.,;:—–\-'"()[\]]/.test(char)) return;

    const id = normalizeCharacterId(speaker);
    const profile = VOICE_PROFILES[id];
    const emo = getEmotionMod(emotion);
    const minInterval = Math.max(MIN_BLIP_INTERVAL_MS, profile.cadenceMs * emo.cadenceMul);

    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastBlipMs < minInterval) return;

    if (!this.ctx) {
      this.unlock();
    } else if (this.ctx.state !== 'running') {
      this.resumeIfNeeded();
    }

    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    this.lastBlipMs = nowMs;

    const phoneme = getLetterPhoneme(char);
    const step = this.voiceStepCounter[id]++;
    // Gentle speaking contour (subtle rise-fall intonation like natural Animal Crossing chatter)
    const contour = 1.0 + Math.sin(step * 0.85) * 0.035;
    const microJitter = 0.985 + Math.random() * 0.03;

    const letterPitch = 1.0 + (phoneme.pitchMul - 1.0) * profile.pitchSpan;
    const startFreq = Math.max(85, profile.baseFreq * letterPitch * contour * emo.pitchMul * microJitter);
    const glide = phoneme.glide * profile.glideBias * emo.glideMul;
    const endFreq = Math.max(85, startFreq * glide);

    const vowel = isVowelChar(char);
    const dur = profile.duration * phoneme.durMul * (vowel ? 1.06 : 0.94) * emo.durMul;
    const t = this.ctx.currentTime;

    // Envelope: fast soft attack + gentle smooth decay (never harsh/clicky)
    const env = this.ctx.createGain();
    const peakVol = profile.volume * emo.volMul;
    const attack = 0.008;
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(peakVol, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    // Master low-pass filter (~1800Hz center, scaled per character & emotion)
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(
      Math.min(2600, profile.lowpassFreq * (vowel ? 1.05 : 0.96) * emo.filterMul),
      t
    );
    lp.Q.value = profile.lowpassQ;

    // Parallel formant mix bus + dry warm vocal body
    const dryGain = this.ctx.createGain();
    dryGain.gain.value = 1.0 - profile.formantMix;

    const f1Filter = this.ctx.createBiquadFilter();
    f1Filter.type = 'bandpass';
    const pitchScale = Math.max(0.75, Math.min(1.28, startFreq / 340));
    f1Filter.frequency.setValueAtTime(phoneme.f1 * (0.65 + 0.35 * pitchScale), t);
    f1Filter.Q.value = 2.6;

    const f2Filter = this.ctx.createBiquadFilter();
    f2Filter.type = 'bandpass';
    f2Filter.frequency.setValueAtTime(Math.min(2400, phoneme.f2 * (0.72 + 0.28 * pitchScale)), t);
    f2Filter.Q.value = 3.1;

    const f1Gain = this.ctx.createGain();
    f1Gain.gain.value = profile.formantMix * 0.95;
    const f2Gain = this.ctx.createGain();
    f2Gain.gain.value = profile.formantMix * 0.52;

    // Source blend: soft triangle + warm sine + gentle harmonic tint
    const srcMix = this.ctx.createGain();
    srcMix.gain.value = 1.0;

    const tri = this.ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(startFreq, t);
    tri.frequency.exponentialRampToValueAtTime(endFreq, t + dur * 0.85);
    const triG = this.ctx.createGain();
    triG.gain.value = profile.triangleGain;

    const sin = this.ctx.createOscillator();
    sin.type = 'sine';
    sin.frequency.setValueAtTime(startFreq, t);
    sin.frequency.exponentialRampToValueAtTime(endFreq, t + dur * 0.85);
    const sinG = this.ctx.createGain();
    sinG.gain.value = profile.sineGain;

    const over = this.ctx.createOscillator();
    over.type = 'sine';
    over.frequency.setValueAtTime(startFreq * profile.harmonicRatio, t);
    over.frequency.exponentialRampToValueAtTime(endFreq * profile.harmonicRatio, t + dur * 0.85);
    const overG = this.ctx.createGain();
    overG.gain.value = profile.harmonicGain;

    tri.connect(triG);
    triG.connect(srcMix);
    sin.connect(sinG);
    sinG.connect(srcMix);
    over.connect(overG);
    overG.connect(srcMix);

    // Route vocal blend through dry + parallel F1/F2 formants -> lowpass -> envelope -> master
    srcMix.connect(dryGain);
    dryGain.connect(lp);

    srcMix.connect(f1Filter);
    f1Filter.connect(f1Gain);
    f1Gain.connect(lp);

    srcMix.connect(f2Filter);
    f2Filter.connect(f2Gain);
    f2Gain.connect(lp);

    lp.connect(env);
    env.connect(this.masterGain);

    tri.start(t);
    sin.start(t);
    over.start(t);
    const stopAt = t + dur + 0.025;
    tri.stop(stopAt);
    sin.stop(stopAt);
    over.stop(stopAt);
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
