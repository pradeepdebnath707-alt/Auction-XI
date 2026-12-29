/**
 * Procedural Web Audio API Sound Engine for My Auction Squad.
 * Zero external assets required; safe for Android WebView / Capacitor & headless browsers.
 */

export type SimSpeedPref = '0.50X' | '0.75X';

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
  simSpeed: '0.50X',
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
        parsed.simSpeed === '0.75X' || (parsed.simSpeed as string) === 'FAST'
          ? '0.75X'
          : '0.50X',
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
      if (
        patch.musicVolume !== undefined ||
        patch.musicEnabled === true
      ) {
        this.stopAmbientBed();
        this.startAmbientBed();
      }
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

  playPitchBounce() {
    this.tone(185, 0.045, 'sine', 0.06, 0, 110);
    this.noiseBurst(0.025, 'bandpass', 600, 320, 0.03, 0, 1.2);
  }

  playBatContact(quality: 'PERFECT' | 'GOOD' | 'EDGE' | 'BLOCK') {
    if (quality === 'PERFECT') {
      this.tone(220, 0.08, 'triangle', 0.11, 0, 90);
      this.noiseBurst(0.045, 'highpass', 1200, 2800, 0.13, 0, 0.85);
    } else if (quality === 'GOOD') {
      this.tone(280, 0.055, 'triangle', 0.08, 0, 140);
      this.noiseBurst(0.035, 'bandpass', 950, 2100, 0.08, 0, 1.0);
    } else if (quality === 'EDGE') {
      this.tone(640, 0.032, 'triangle', 0.06, 0, 420);
      this.noiseBurst(0.028, 'highpass', 1800, 3200, 0.05, 0, 1.4);
    } else {
      this.tone(150, 0.04, 'sine', 0.065, 0, 95);
    }
  }

  playRunCompleted(runs = 1) {
    const pitch = 520 + Math.min(3, runs) * 90;
    this.tone(pitch, 0.065, 'triangle', 0.045, 0, pitch * 1.15);
  }

  playThrowAndStumpHit(isRunOut: boolean) {
    this.noiseBurst(0.11, 'bandpass', 700, 1500, 0.05, 0, 1.2);
    if (isRunOut) {
      this.playWicket();
    } else {
      this.tone(240, 0.05, 'sine', 0.05, 0.08, 160);
    }
  }

  /**
   * 9. Crisp umpire No-Ball siren chirp (double amber warning pulse).
   */
  playNoBall() {
    this.tone(540, 0.09, 'sawtooth', 0.055, 0, 720, 320);
    this.tone(720, 0.14, 'sawtooth', 0.06, 0.11, 560, 320);
    this.noiseBurst(0.22, 'bandpass', 600, 1300, 0.055, 0.05, 1.1);
  }

  /**
   * 10. Dramatic Super Over tension swell: low brass pulse + stadium heartbeat crowd roar.
   */
  playSuperOverTension() {
    this.tone(98, 0.45, 'sawtooth', 0.075, 0, 82.41);
    this.tone(110, 0.42, 'triangle', 0.07, 0.25, 92.5);
    this.tone(220, 0.36, 'sawtooth', 0.05, 0.45, 293.66);
    this.tone(440, 0.52, 'sine', 0.055, 0.58, 392);
    this.noiseBurst(0.75, 'bandpass', 320, 1200, 0.09, 0.08, 1.0);
  }

  /**
   * Original copyright-safe T20 Stadium Anthem (brass trumpet fanfare + dhol groove)
   * played procedurally when Music toggle is enabled by the user.
   */
  private startAmbientBed() {
    if (typeof window === 'undefined' || this.musicTimer !== null) return;

    // Original, copyright-safe heavy dhol-brass "Best vs. Best" T20 Chant Anthem (~132 BPM, A/B/C/D 4-bar cycle)
    // Inspired by energetic stadium chant vibes without reproducing any copyrighted melody or lyrics.
    let barIndex = 0;
    let limiterNode: DynamicsCompressorNode | null = null;
    const ensureLimiter = (ctx: AudioContext): AudioNode => {
      if (limiterNode && limiterNode.context === ctx) return limiterNode;
      try {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-11, ctx.currentTime);
        comp.knee.setValueAtTime(10, ctx.currentTime);
        comp.ratio.setValueAtTime(8, ctx.currentTime);
        comp.attack.setValueAtTime(0.003, ctx.currentTime);
        comp.release.setValueAtTime(0.11, ctx.currentTime);
        comp.connect(ctx.destination);
        limiterNode = comp;
        return comp;
      } catch {
        return ctx.destination;
      }
    };

    const scheduleBar = () => {
      const ctx = this.ensureContext(true);
      if (!ctx) return;
      const out = ensureLimiter(ctx);
      const now = ctx.currentTime;
      const vol = this.settings.musicVolume;
      const step = 0.227; // ~132 BPM driving heavy stadium chant (8 eighth-steps = 1.816s)
      const phraseIdx = barIndex % 4; // 4-bar heavy chant cycle
      barIndex += 1;

      // Original unison D-minor / power-fifth brass chant stabs
      const brassPhrase: Array<{ offset: number; freq: number; dur: number; accent?: number }> =
        phraseIdx === 0
          ? [
              // Call: punchy marching stadium horn
              { offset: 0, freq: 293.66, dur: 0.16, accent: 1.3 },  // D4
              { offset: 1, freq: 293.66, dur: 0.14, accent: 1.15 }, // D4
              { offset: 2, freq: 440.0, dur: 0.22, accent: 1.35 },  // A4
              { offset: 3.5, freq: 392.0, dur: 0.17, accent: 1.15 },// G4
              { offset: 4.5, freq: 440.0, dur: 0.2, accent: 1.25 }, // A4
              { offset: 6, freq: 523.25, dur: 0.3, accent: 1.35 },  // C5
            ]
          : phraseIdx === 1
            ? [
                // Heavy syncopated dhol-brass answer
                { offset: 0, freq: 587.33, dur: 0.19, accent: 1.3 },  // D5
                { offset: 1.5, freq: 523.25, dur: 0.16 },             // C5
                { offset: 2.5, freq: 440.0, dur: 0.2, accent: 1.25 }, // A4
                { offset: 4, freq: 392.0, dur: 0.18, accent: 1.2 },   // G4
                { offset: 5, freq: 440.0, dur: 0.18, accent: 1.2 },   // A4
                { offset: 6.5, freq: 349.23, dur: 0.28, accent: 1.25 },// F4
              ]
            : phraseIdx === 2
              ? [
                  // Chant build: doubled brass hits
                  { offset: 0, freq: 440.0, dur: 0.15, accent: 1.3 },
                  { offset: 0.5, freq: 440.0, dur: 0.12, accent: 1.1 },
                  { offset: 1.5, freq: 523.25, dur: 0.19, accent: 1.3 },
                  { offset: 3, freq: 587.33, dur: 0.24, accent: 1.35 },
                  { offset: 4.5, freq: 659.25, dur: 0.2, accent: 1.3 },
                  { offset: 6, freq: 587.33, dur: 0.28, accent: 1.35 },
                ]
              : [
                  // Stadium roar drop back to D4 unison
                  { offset: 0, freq: 587.33, dur: 0.22, accent: 1.4 },
                  { offset: 1.5, freq: 523.25, dur: 0.18, accent: 1.2 },
                  { offset: 3, freq: 440.0, dur: 0.22, accent: 1.3 },
                  { offset: 4.5, freq: 392.0, dur: 0.18, accent: 1.2 },
                  { offset: 6, freq: 293.66, dur: 0.36, accent: 1.4 },
                ];

      brassPhrase.forEach(({ offset, freq, dur, accent = 1 }) => {
        const t = now + offset * step;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const osc3 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc2.type = 'sawtooth';
        osc3.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, t);
        osc2.frequency.setValueAtTime(freq * 1.006, t); // Wide brass chorus
        osc3.frequency.setValueAtTime(freq * 0.5, t);   // Heavy low horn octave

        filter.type = 'lowpass';
        filter.Q.setValueAtTime(1.8, t);
        filter.frequency.setValueAtTime(1250, t);
        filter.frequency.exponentialRampToValueAtTime(3000, t + 0.04);
        filter.frequency.exponentialRampToValueAtTime(950, t + dur);

        const level = Math.max(0.0001, 0.023 * vol * accent);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(level, t + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        osc1.connect(filter);
        osc2.connect(filter);
        osc3.connect(filter);
        filter.connect(gain);
        gain.connect(out);

        osc1.start(t);
        osc2.start(t);
        osc3.start(t);
        osc1.stop(t + dur + 0.03);
        osc2.stop(t + dur + 0.03);
        osc3.stop(t + dur + 0.03);
        this.musicNodes.push(osc1, osc2, osc3, filter, gain);
      });

      // Heavy layered Dhol-kick chant pulse
      const dholBassSteps =
        phraseIdx === 3
          ? [0, 1, 2, 3, 4, 5, 6, 7]
          : phraseIdx === 2
            ? [0, 1, 2.5, 3.5, 4, 5.5, 6.5, 7]
            : [0, 1.5, 2, 3.5, 4, 5.5, 6.5];
      dholBassSteps.forEach((s) => {
        const t = now + s * step;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(phraseIdx === 3 ? 152 : 142, t);
        osc.frequency.exponentialRampToValueAtTime(44, t + 0.14);

        const level = Math.max(0.0001, (s % 2 === 0 ? 0.058 : 0.046) * vol);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(level, t + 0.005);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);

        osc.connect(gain);
        gain.connect(out);
        osc.start(t);
        osc.stop(t + 0.18);
        this.musicNodes.push(osc, gain);
      });

      // Rolling Tasha / Stadium Claps chant pattern
      const tashaSteps =
        phraseIdx === 3
          ? [0.5, 1, 1.5, 2.5, 3, 3.5, 4.5, 5, 5.5, 6.5, 7, 7.5]
          : phraseIdx === 2
            ? [0.5, 1.5, 2, 3, 4.5, 5, 6, 7, 7.5]
            : [0.5, 2, 3, 4.5, 6, 7];
      tashaSteps.forEach((s) => {
        const t = now + s * step;
        const src = ctx.createBufferSource();
        src.buffer = this.getNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(phraseIdx >= 2 ? 2350 : 1920, t);
        filter.Q.setValueAtTime(2.2, t);
        const gain = ctx.createGain();

        const level = Math.max(0.0001, 0.029 * vol);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(level, t + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.062);

        src.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        src.start(t);
        src.stop(t + 0.08);
        this.musicNodes.push(src, filter, gain);
      });

      // Stadium chant crowd swell
      const crowdSrc = ctx.createBufferSource();
      crowdSrc.buffer = this.getNoiseBuffer(ctx);
      const crowdFilter = ctx.createBiquadFilter();
      crowdFilter.type = 'bandpass';
      crowdFilter.frequency.setValueAtTime(phraseIdx >= 2 ? 720 : 580, now);
      crowdFilter.Q.setValueAtTime(0.65, now);
      const crowdGain = ctx.createGain();
      crowdGain.gain.setValueAtTime(0.0001, now);
      crowdGain.gain.linearRampToValueAtTime(Math.max(0.0001, (phraseIdx === 3 ? 0.017 : 0.011) * vol), now + 0.28);
      crowdGain.gain.linearRampToValueAtTime(0.0001, now + 7.7 * step);
      crowdSrc.connect(crowdFilter);
      crowdFilter.connect(crowdGain);
      crowdGain.connect(out);
      crowdSrc.start(now);
      crowdSrc.stop(now + 7.9 * step);
      this.musicNodes.push(crowdSrc, crowdFilter, crowdGain);

      // Driving sub-bass chant sustain (D2 / C2 / A#1 / A1)
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = 'triangle';
      const bassFreqs = [
        [73.42, 65.41], // D2 -> C2
        [58.27, 65.41], // Bb1 -> C2
        [73.42, 82.41], // D2 -> E2
        [55.0, 73.42],  // A1 -> D2
      ][phraseIdx];
      bassOsc.frequency.setValueAtTime(bassFreqs[0], now);
      bassOsc.frequency.setValueAtTime(bassFreqs[1], now + 4 * step);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(Math.max(0.0001, 0.032 * vol), now + 0.04);
      bassGain.gain.linearRampToValueAtTime(0.0001, now + 7.8 * step);
      bassOsc.connect(bassGain);
      bassGain.connect(out);
      bassOsc.start(now);
      bassOsc.stop(now + 8 * step);
      this.musicNodes.push(bassOsc, bassGain);

      if (this.musicNodes.length > 96) {
        this.musicNodes = this.musicNodes.slice(-54);
      }
    };

    scheduleBar();
    this.musicTimer = window.setInterval(scheduleBar, 1816);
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
