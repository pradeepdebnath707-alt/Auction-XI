import { soundEngine } from './soundEngine';

/**
 * Compatibility facade preserving existing `soundFx` call sites
 * while routing all audio through the upgraded procedural `soundEngine`.
 */
class SoundFxCompat {
  private bidCounter = 0;

  get muted(): boolean {
    return soundEngine.muted;
  }

  set muted(val: boolean) {
    soundEngine.muted = val;
  }

  playBid() {
    this.bidCounter = (this.bidCounter + 1) % 16;
    soundEngine.playBidRaise(this.bidCounter);
  }

  resetBidPitch() {
    this.bidCounter = 0;
  }

  playSoldConfirm() {
    this.bidCounter = 0;
    soundEngine.playSoldHammer();
  }

  playUnsold() {
    this.bidCounter = 0;
    soundEngine.playUnsold();
  }

  playBoundary(isSix: boolean) {
    if (isSix) {
      soundEngine.playSix();
    } else {
      soundEngine.playFour();
    }
  }

  playWicket() {
    soundEngine.playWicket();
  }

  playChampionFanfare() {
    soundEngine.playChampionFanfare();
  }
}

export const soundFx = new SoundFxCompat();
