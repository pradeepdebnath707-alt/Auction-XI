class SoundFxEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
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

  private tone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.08,
    delaySec = 0,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  playBid() {
    this.tone(540, 0.09, 'triangle', 0.07);
    this.tone(720, 0.08, 'sine', 0.05, 0.04);
  }

  playSoldConfirm() {
    this.tone(180, 0.14, 'square', 0.09, 0);
    this.tone(140, 0.22, 'triangle', 0.11, 0.09);
    this.tone(523.25, 0.2, 'sine', 0.07, 0.14);
  }

  playUnsold() {
    this.tone(240, 0.12, 'sawtooth', 0.05, 0);
    this.tone(185, 0.18, 'sawtooth', 0.04, 0.1);
  }

  playBoundary(isSix: boolean) {
    if (isSix) {
      this.tone(523.25, 0.11, 'triangle', 0.08, 0);
      this.tone(659.25, 0.12, 'triangle', 0.08, 0.07);
      this.tone(783.99, 0.2, 'sine', 0.09, 0.14);
    } else {
      this.tone(440, 0.09, 'triangle', 0.06, 0);
      this.tone(587.33, 0.12, 'sine', 0.07, 0.06);
    }
  }

  playWicket() {
    this.tone(310, 0.12, 'sawtooth', 0.07, 0);
    this.tone(210, 0.22, 'square', 0.06, 0.08);
  }

  playChampionFanfare() {
    this.tone(523.25, 0.14, 'triangle', 0.08, 0);
    this.tone(659.25, 0.14, 'triangle', 0.08, 0.11);
    this.tone(783.99, 0.16, 'triangle', 0.08, 0.22);
    this.tone(1046.5, 0.36, 'sine', 0.1, 0.34);
  }
}

export const soundFx = new SoundFxEngine();
