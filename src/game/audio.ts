export type SoundEffect =
  | 'jab'
  | 'hook'
  | 'special'
  | 'block'
  | 'parry'
  | 'gacha'
  | 'elem'
  | 'ko'
  | 'bell';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public init(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private playTone(
    f1: number,
    f2: number,
    type: OscillatorType,
    duration: number,
    volume: number,
    delay = 0
  ): void {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(10, f2),
      now + duration
    );
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration + 0.02);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public play(effect: SoundEffect): void {
    if (effect === 'jab') {
      this.playTone(220, 45, 'triangle', 0.11, 0.2);
    } else if (effect === 'hook') {
      this.playTone(160, 38, 'sawtooth', 0.18, 0.28);
    } else if (effect === 'special') {
      this.playTone(280, 32, 'sawtooth', 0.3, 0.35);
      this.playTone(140, 28, 'square', 0.28, 0.22, 0.04);
    } else if (effect === 'block') {
      this.playTone(340, 140, 'square', 0.12, 0.18);
    } else if (effect === 'parry') {
      this.playTone(680, 920, 'triangle', 0.09, 0.22);
      this.playTone(920, 440, 'sine', 0.12, 0.2, 0.06);
    } else if (effect === 'gacha') {
      this.playTone(440, 440, 'triangle', 0.1, 0.15, 0);
      this.playTone(554, 554, 'triangle', 0.1, 0.15, 0.05);
      this.playTone(659, 659, 'triangle', 0.1, 0.15, 0.1);
      this.playTone(880, 880, 'triangle', 0.14, 0.18, 0.15);
    } else if (effect === 'bell') {
      this.playTone(980, 960, 'sine', 0.35, 0.22, 0);
      this.playTone(980, 960, 'sine', 0.35, 0.18, 0.18);
    } else if (effect === 'ko') {
      this.playTone(190, 34, 'sawtooth', 0.45, 0.32, 0);
      this.playTone(720, 710, 'sine', 0.5, 0.2, 0.08);
    } else {
      this.playTone(300, 120, 'sine', 0.15, 0.18);
    }
  }
}

export const soundEngine = new SoundEngine();
