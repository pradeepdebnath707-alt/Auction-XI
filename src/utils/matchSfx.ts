import { soundEngine } from './soundEngine';

/**
 * Zero-dependency Web Audio API procedural SFX module for My Auction Squad.
 * Syncs automatically with the top-right Audio Mute/Unmute toggle and volume settings.
 *
 * Events:
 * - SIX (6 RUNS): crisp wooden bat crack/sweet-spot thwack -> rising crowd roar -> airhorn/chime
 * - FOUR (4 RUNS): clean bat punch -> quick rising applause burst
 * - WICKET (OUT): wooden stumps/bails shatter clatter -> dramatic stadium crowd gasp/roar
 * - BID: soft crisp increment tick
 * - SOLD: subtle gavel tap + warm brass/gold chime
 */
class MatchSfxEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public isMuted(): boolean {
    const settings = soundEngine.getSettings();
    return soundEngine.muted || !settings.sfxEnabled || settings.sfxVolume <= 0;
  }

  private getGainScale(): number {
    if (this.isMuted()) return 0;
    const settings = soundEngine.getSettings();
    return Math.max(0.05, Math.min(1, settings.sfxVolume));
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined' || this.isMuted()) return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      if (!this.noiseBuffer) {
        const sampleRate = this.ctx.sampleRate;
        const length = Math.floor(sampleRate * 1.4);
        const buf = this.ctx.createBuffer(1, length, sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buf;
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playFilteredNoise(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    freqStart: number,
    freqEnd: number,
    filterType: BiquadFilterType,
    q: number,
    peakGain: number,
    attack = 0.015,
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(60, freqStart), startTime);
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(60, freqEnd),
      startTime + duration,
    );
    filter.Q.setValueAtTime(q, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(attack, duration * 0.45));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.03);
  }

  private playTone(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    peakGain: number,
    attack = 0.006,
  ) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freqStart), startTime);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(40, freqEnd),
      startTime + duration,
    );

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  /**
   * SIX (6 RUNS): Crisp wooden bat crack/sweet-spot thwack -> rising crowd roar -> airhorn/chime accent.
   */
  public playSix(): void {
    const ctx = this.ensureContext();
    const vol = this.getGainScale();
    if (!ctx || vol <= 0) return;

    const now = ctx.currentTime;

    // 1. Sweet-spot willow bat crack + resonant body thwack
    this.playTone(ctx, now, 0.065, 'triangle', 460, 150, 0.34 * vol, 0.002);
    this.playTone(ctx, now, 0.09, 'sine', 190, 92, 0.28 * vol, 0.003);
    this.playFilteredNoise(ctx, now, 0.045, 2400, 1100, 'bandpass', 2.4, 0.28 * vol, 0.002);

    // 2. Rising stadium crowd cheer / roar swell
    this.playFilteredNoise(ctx, now + 0.06, 1.05, 520, 1450, 'bandpass', 0.85, 0.26 * vol, 0.22);
    this.playFilteredNoise(ctx, now + 0.14, 0.95, 1100, 2100, 'bandpass', 1.1, 0.14 * vol, 0.25);

    // 3. Celebratory stadium airhorn / golden chime accent
    const hornStart = now + 0.16;
    this.playTone(ctx, hornStart, 0.42, 'sawtooth', 523.25, 523.25, 0.08 * vol, 0.02);
    this.playTone(ctx, hornStart, 0.42, 'triangle', 659.25, 659.25, 0.09 * vol, 0.02);
    this.playTone(ctx, hornStart + 0.11, 0.48, 'triangle', 783.99, 1046.5, 0.11 * vol, 0.015);
  }

  /**
   * FOUR (4 RUNS): Clean bat punch + quick rising applause burst.
   */
  public playFour(): void {
    const ctx = this.ensureContext();
    const vol = this.getGainScale();
    if (!ctx || vol <= 0) return;

    const now = ctx.currentTime;

    // 1. Clean willow punch
    this.playTone(ctx, now, 0.058, 'triangle', 380, 140, 0.26 * vol, 0.003);
    this.playFilteredNoise(ctx, now, 0.04, 1900, 950, 'bandpass', 2.0, 0.2 * vol, 0.003);

    // 2. Quick rising applause burst
    this.playFilteredNoise(ctx, now + 0.05, 0.56, 750, 1800, 'bandpass', 1.0, 0.2 * vol, 0.12);
    this.playTone(ctx, now + 0.14, 0.28, 'sine', 659.25, 880, 0.07 * vol, 0.015);
  }

  /**
   * WICKET (OUT): Distinct wooden stumps/bails shatter clatter + dramatic stadium crowd gasp/roar.
   */
  public playWicket(): void {
    const ctx = this.ensureContext();
    const vol = this.getGainScale();
    if (!ctx || vol <= 0) return;

    const now = ctx.currentTime;

    // 1. Stumps impact thud + rapid wooden bails shatter clatter
    this.playTone(ctx, now, 0.08, 'square', 220, 75, 0.24 * vol, 0.002);
    this.playFilteredNoise(ctx, now, 0.07, 1500, 620, 'bandpass', 1.8, 0.34 * vol, 0.002);

    const clatterOffsets = [0.025, 0.068, 0.118, 0.175];
    const clatterFreqs = [1320, 1680, 1180, 1510];
    clatterOffsets.forEach((offset, idx) => {
      const f = clatterFreqs[idx];
      this.playTone(ctx, now + offset, 0.048, 'triangle', f, f * 0.58, (0.16 - idx * 0.025) * vol, 0.002);
      this.playFilteredNoise(
        ctx,
        now + offset,
        0.04,
        f * 1.4,
        f * 0.7,
        'bandpass',
        3.2,
        (0.18 - idx * 0.03) * vol,
        0.002,
      );
    });

    // 2. Dramatic crowd gasp -> roar swell
    this.playFilteredNoise(ctx, now + 0.04, 0.26, 2200, 900, 'highpass', 0.9, 0.14 * vol, 0.03);
    this.playFilteredNoise(ctx, now + 0.14, 0.92, 420, 1300, 'bandpass', 0.85, 0.25 * vol, 0.18);
    this.playTone(ctx, now + 0.12, 0.36, 'sawtooth', 165, 98, 0.09 * vol, 0.02);
  }

  /**
   * AUCTION BID: Soft crisp tick on bid increment.
   */
  public playBidTick(bidCount = 1): void {
    const ctx = this.ensureContext();
    const vol = this.getGainScale();
    if (!ctx || vol <= 0) return;

    const now = ctx.currentTime;
    const pitchBoost = Math.min(180, Math.max(0, bidCount - 1) * 18);
    this.playTone(ctx, now, 0.045, 'triangle', 640 + pitchBoost, 420 + pitchBoost * 0.5, 0.12 * vol, 0.002);
    this.playFilteredNoise(ctx, now, 0.02, 2600, 1400, 'bandpass', 3.0, 0.07 * vol, 0.001);
  }

  /**
   * AUCTION SOLD: Crisp wooden gavel tap + subtle golden confirmation chime.
   */
  public playSoldGavel(): void {
    const ctx = this.ensureContext();
    const vol = this.getGainScale();
    if (!ctx || vol <= 0) return;

    const now = ctx.currentTime;

    // 1. Crisp wooden gavel strike (primary + subtle rebound tap)
    this.playTone(ctx, now, 0.085, 'triangle', 310, 95, 0.3 * vol, 0.002);
    this.playFilteredNoise(ctx, now, 0.055, 1100, 460, 'bandpass', 1.6, 0.22 * vol, 0.002);
    this.playTone(ctx, now + 0.095, 0.06, 'triangle', 260, 105, 0.16 * vol, 0.002);

    // 2. Subtle warm golden chime
    this.playTone(ctx, now + 0.11, 0.36, 'sine', 783.99, 783.99, 0.08 * vol, 0.01);
    this.playTone(ctx, now + 0.18, 0.44, 'triangle', 1046.5, 1046.5, 0.075 * vol, 0.01);
  }
}

export const matchSfx = new MatchSfxEngine();
