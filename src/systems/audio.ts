import type { TimePhase, VillagerId, WeatherType } from './types';

// Pentatonic cozy scales tuned per time of day
const SCALES: Record<TimePhase, number[]> = {
  morning: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33],
  golden: [293.66, 329.63, 369.99, 440.0, 493.88, 587.33],
  sunset: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
  night: [196.0, 220.0, 261.63, 293.66, 329.63, 392.0],
};

const VOICE_PITCH: Record<VillagerId, number> = {
  mei: 640,
  barnaby: 290,
  sora: 520,
  kiki: 740,
};

/**
 * Procedural Web Audio synthesizer for cozy kalimba BGM, rain ambience,
 * and tactile gardening + dialogue SFX. Zero external audio files needed!
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicEnabled = true;
  private sfxEnabled = true;
  private bgmTimer = 0;
  private noteIdx = 0;
  private currentPhase: TimePhase = 'morning';
  private isRaining = false;

  public unlock(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.65;
      this.masterGain.connect(this.ctx.destination);
      this.initNoiseBuffer();
      this.initRainNoise();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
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

  public setSettings(music: boolean, sfx: boolean): void {
    this.musicEnabled = music;
    this.sfxEnabled = sfx;
    this.syncRainVolume();
  }

  public setAtmosphere(phase: TimePhase, weather: WeatherType): void {
    this.currentPhase = phase;
    this.isRaining = weather === 'rain';
    this.syncRainVolume();
  }

  private syncRainVolume(): void {
    if (!this.rainGain || !this.ctx) return;
    const target = this.musicEnabled && this.isRaining ? 0.14 : 0;
    this.rainGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.35);
  }

  public update(dt: number): void {
    if (!this.ctx || !this.musicEnabled || this.ctx.state !== 'running') return;
    this.bgmTimer -= dt;
    if (this.bgmTimer <= 0) {
      this.playCozyNote();
      this.bgmTimer = this.currentPhase === 'night' ? 1.45 + Math.random() * 0.9 : 0.95 + Math.random() * 0.8;
    }
  }

  private playCozyNote(): void {
    if (!this.ctx || !this.masterGain) return;
    const scale = SCALES[this.currentPhase];
    const pattern = [0, 2, 4, 2, 3, 5, 4, 1];
    const baseFreq = scale[(pattern[this.noteIdx % pattern.length] + Math.floor(Math.random() * 2)) % scale.length];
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

  private tone(freq: number, dur: number, type: OscillatorType, vol = 0.12, slideTo?: number, delay = 0): void {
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

  public playVoiceBlip(speaker?: VillagerId): void {
    const base = speaker ? VOICE_PITCH[speaker] : 460;
    const jitter = (Math.random() - 0.5) * 65;
    this.tone(base + jitter, 0.045, 'sine', 0.042);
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
}
