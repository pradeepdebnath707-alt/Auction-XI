/**
 * Procedural Web Audio API Sound Engine for Auction XI.
 * Zero external assets required; safe for Android WebView / Capacitor & headless browsers.
 */

export type SimSpeedPref = 'NORMAL' | 'FAST';

export interface AudioSettings {
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  sfxEnabled: boolean;
  sfxVolume: number; // 0..1
  screenShakeEnabled: boolean;
  simSpeed: SimSpeedPref;
}

const STORAGE_KEY = 'auction_xi_audio_settings_v1';

const DEFAULT_SETTINGS: AudioSettings = {
  musicEnabled: false,
  musicVolume: 0.35,
  sfxEnabled: true,
  sfxVolume: 0.75,
  screenShakeEnabled: true,
  simSpeed: 'NORMAL',
};

function loadInitialSettings(): AudioSettings {
  if (typeof window === 'undefined') return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<AudioSettings>;
    return {
      musicEnabled:
        typeof parsed.musicEnabled === 'boolean'
          ? parsed.musicEnabled
          : DEFAULT_SETTINGS.musicEnabled,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_SETTINGS.musicVolume,
      sfxEnabled:
        typeof parsed.sfxEnabled === 'boolean'
          ? parsed.sfxEnabled
          : DEFAULT_SETTINGS.sfxEnabled,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_SETTINGS.sfxVolume,
      screenShakeEnabled:
        typeof parsed.screenShakeEnabled === 'boolean'
          ? parsed.screenShakeEnabled
          : DEFAULT_SETTINGS.screenShakeEnabled,
      simSpeed:
        parsed.simSpeed === 'FAST' || parsed.simSpeed === 'NORMAL'
          ? parsed.simSpeed
          : DEFAULT_SETTINGS.simSpeed,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

class ProceduralSoundEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private settings: AudioSettings = loadInitialSettings();
  private listeners = new Set<(s: AudioSettings) => void>();
  private musicTimer: number | null = null;
  private musicNodes: AudioNode[] = [];
  private _muted = false;

  get muted(): boolean {
    return this._muted || (!this.settings.sfxEnabled && !this.settings.musicEnabled);
  }

  set muted(val: boolean) {
    this._muted = val;
    if (val) {
      this.stopAmbientBed();
    } else if (this.settings.musicEnabled) {
      this.startAmbientBed();
    }
    this.notify();
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  subscribe(listener: (s: AudioSettings) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSettings());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const snap = this.getSettings();
    this.listeners.forEach((fn) => fn(snap));
  }

  updateSettings(patch: Partial<AudioSettings>) {
    this.settings = {
      ...this.settings,
      ...patch,
      musicVolume:
        patch.musicVolume !== undefined
          ? Math.max(0, Math.min(1, patch.musicVolume))
          : this.settings.musicVolume,
      sfxVolume:
        patch.sfxVolume !== undefined
          ? Math.max(0, Math.min(1, patch.sfxVolume))
          : this.settings.sfxVolume,
    };
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.settings));
      } catch {
        // Ignore storage quota errors
      }
    }
    if (this.settings.musicEnabled && !this._muted) {
      this.startAmbientBed();
    } else {
      this.stopAmbientBed();
    }
    this.notify();
  }

  resetSettings() {
    this._muted = false;
    this.updateSettings({ ...DEFAULT_SETTINGS });
  }

  private ensureContext(forMusic = false): AudioContext | null {
    if (this._muted || typeof window === 'undefined') return null;
    if (!forMusic && (!this.settings.sfxEnabled || this.settings.sfxVolume <= 0.01)) {
      return null;
    }
    if (forMusic && (!this.settings.musicEnabled || this.settings.musicVolume <= 0.01)) {
      return null;
    }
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const length = Math.floor(ctx.sampleRate * 1.0);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private sfxLevel(base: number): number {
    return Math.max(0.0001, base * this.settings.sfxVolume);
  }

  private tone(
    freqStart: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delaySec = 0,
    freqEnd?: number,
    highPassHz?: number,
  ) {
    const ctx = this.ensureContext(false);
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        now + durationSec,
      );
    }

    const level = this.sfxLevel(gainVal);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    if (highPassHz) {
      const hpf = ctx.createBiquadFilter();
      hpf.type = 'highpass';
      hpf.frequency.setValueAtTime(highPassHz, now);
      osc.connect(hpf);
      hpf.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.03);
  }

  private noiseBurst(
    durationSec: number,
    filterType: BiquadFilterType,
    freqStart: number,
    freqEnd: number,
    gainVal: number,
    delaySec = 0,
    q = 1.2,
  ) {
    const ctx = this.ensureContext(false);
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(freqStart, now);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, freqEnd),
      now + durationSec,
    );

    const gain = ctx.createGain();
    const level = this.sfxLevel(gainVal);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(level, now + Math.min(0.025, durationSec * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + durationSec + 0.04);
  }

  /**
   * 1. Crisp, soft tactile neumorphic click/pop (35ms high-pass sine/triangle burst).
   */
  playButtonTouch() {
    this.tone(720, 0.035, 'triangle', 0.055, 0, 340, 280);
    this.tone(1180, 0.022, 'sine', 0.03, 0, 760, 500);
  }

  /**
   * 2. Smooth airy whoosh (filtered noise sweep, 140ms) on tab switches & slides.
   */
  playScreenSlide() {
    this.noiseBurst(0.14, 'bandpass', 420, 1650, 0.065, 0, 1.4);
    this.tone(320, 0.09, 'sine', 0.025, 0.01, 520);
  }

  /**
   * 2b. Tactile mechanical card-slide + filtered airy snap on 3D franchise carousel snaps.
   */
  playCardSlide() {
    this.noiseBurst(0.11, 'bandpass', 540, 1850, 0.055, 0, 1.5);
    this.tone(620, 0.028, 'triangle', 0.04, 0.015, 410, 300);
  }

  /**
   * 3. Subtle futuristic stadium synth swell on boot/loading completion.
   */
  playLoadingPulse() {
    this.tone(196, 0.42, 'sine', 0.06, 0, 293.66);
    this.tone(293.66, 0.46, 'triangle', 0.055, 0.07, 392);
    this.tone(587.33, 0.55, 'sine', 0.045, 0.14);
    this.noiseBurst(0.32, 'bandpass', 350, 1100, 0.04, 0.04, 0.9);
  }

  /**
   * 4. Ascending metallic broadcast chime/gavel tap that escalates with bidCount.
   */
  playBidRaise(bidCount = 1) {
    const step = Math.max(0, Math.min(18, bidCount));
    const multiplier = Math.pow(1.032, step);
    const base = 520 * multiplier;
    this.tone(base, 0.085, 'triangle', 0.075, 0, base * 1.12);
    this.tone(base * 1.5, 0.11, 'sine', 0.055, 0.028);
  }

  /**
   * 5a. Crisp set skip thump + quick release chime.
   */
  playSetSkip() {
    this.tone(130, 0.14, 'sine', 0.09, 0, 58);
    this.noiseBurst(0.15, 'bandpass', 1200, 420, 0.05, 0.02, 1.1);
    this.tone(440, 0.14, 'triangle', 0.05, 0.07, 587.33);
  }

  /**
   * 5b. Deep sub-bass gavel thump + bright golden chord shimmer on player SOLD.
   */
  playSoldHammer() {
    this.tone(135, 0.18, 'sine', 0.13, 0, 48);
    this.tone(210, 0.09, 'square', 0.06, 0, 95);
    this.tone(523.25, 0.28, 'triangle', 0.075, 0.08);
    this.tone(659.25, 0.3, 'sine', 0.065, 0.12);
    this.tone(783.99, 0.36, 'sine', 0.07, 0.16);
    this.tone(1046.5, 0.42, 'sine', 0.05, 0.2);
  }

  playUnsold() {
    this.tone(240, 0.12, 'sawtooth', 0.05, 0, 175);
    this.tone(175, 0.2, 'triangle', 0.06, 0.09, 125);
  }

  /**
   * 6. Sharp willow bat crack transient + rising crowd cheer bandpass swell.
   */
  playFour() {
    this.noiseBurst(0.04, 'highpass', 1100, 2600, 0.12, 0, 0.8);
    this.tone(360, 0.05, 'triangle', 0.09, 0, 180);
    this.noiseBurst(0.36, 'bandpass', 520, 1400, 0.075, 0.04, 1.6);
    this.tone(587.33, 0.16, 'sine', 0.06, 0.07);
    this.tone(783.99, 0.2, 'sine', 0.055, 0.13);
  }

  /**
   * 7. Heavy sweet-spot bat boom + stadium airhorn/roar harmonic swell.
   */
  playSix() {
    this.tone(160, 0.12, 'sine', 0.14, 0, 62);
    this.noiseBurst(0.05, 'bandpass', 900, 2200, 0.14, 0, 0.9);
    // Harmonic stadium horn + roar
    this.tone(440, 0.34, 'sawtooth', 0.045, 0.06);
    this.tone(554.37, 0.34, 'triangle', 0.055, 0.06);
    this.tone(659.25, 0.38, 'sine', 0.07, 0.1);
    this.tone(880, 0.42, 'sine', 0.06, 0.14);
    this.noiseBurst(0.55, 'bandpass', 450, 1650, 0.095, 0.06, 1.3);
  }

  /**
   * 8. Wooden bail/stump rattle (rapid multi-tap impulse) + descending tension sting.
   */
  playWicket() {
    // Rapid multi-tap wooden stump rattle
    this.tone(820, 0.032, 'square', 0.075, 0, 420, 350);
    this.tone(960, 0.03, 'triangle', 0.07, 0.038, 490, 350);
    this.tone(740, 0.036, 'square', 0.065, 0.078, 360, 300);
    this.noiseBurst(0.09, 'bandpass', 1400, 750, 0.09, 0.01, 1.4);
    // Dramatic descending tension sting
    this.tone(330, 0.22, 'sawtooth', 0.055, 0.11, 195);
    this.tone(246.94, 0.28, 'triangle', 0.07, 0.18, 130.81);
  }

  playChampionFanfare() {
    this.tone(523.25, 0.16, 'triangle', 0.08, 0);
    this.tone(659.25, 0.16, 'triangle', 0.08, 0.11);
    this.tone(783.99, 0.18, 'triangle', 0.085, 0.22);
    this.tone(1046.5, 0.42, 'sine', 0.1, 0.34);
  }

  /**
   * Subtle ambient stadium pad when Music toggle is enabled by user.
   */
  private startAmbientBed() {
    if (typeof window === 'undefined' || this.musicTimer !== null) return;
    const playPadChord = () => {
      const ctx = this.ensureContext(true);
      if (!ctx) return;
      const now = ctx.currentTime;
      const freqs = [130.81, 196.0, 246.94, 293.66];
      const level = Math.max(0.0001, 0.016 * this.settings.musicVolume);
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(level, now + 0.8);
        gain.gain.linearRampToValueAtTime(0.0001, now + 3.8);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 3.9);
        this.musicNodes.push(osc, gain);
      });
      if (this.musicNodes.length > 24) {
        this.musicNodes = this.musicNodes.slice(-16);
      }
    };
    playPadChord();
    this.musicTimer = window.setInterval(playPadChord, 3900);
  }

  private stopAmbientBed() {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicNodes.forEach((n) => {
      try {
        n.disconnect();
      } catch {
        // Ignore already stopped nodes
      }
    });
    this.musicNodes = [];
  }
}

export const soundEngine = new ProceduralSoundEngine();
