type OscType = OscillatorType;

class RetroSfx {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscType = 'square',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration
      );
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playStep() {
    this.tone(240, 0.045, 'triangle', 0.06, 0, 320);
  }

  playPush() {
    this.tone(160, 0.075, 'sawtooth', 0.055, 0, 110);
  }

  playBump() {
    this.tone(110, 0.06, 'square', 0.05, 0, 75);
  }

  playBrickFall() {
    this.tone(145, 0.09, 'triangle', 0.08, 0.05, 55);
  }

  playCoin() {
    // Classic 2-note bright Mario-style coin chime (B5 -> E6)
    this.tone(987.77, 0.065, 'square', 0.065, 0);
    this.tone(1318.51, 0.16, 'square', 0.065, 0.065);
  }

  playApple() {
    this.tone(523.25, 0.06, 'square', 0.065, 0);
    this.tone(659.25, 0.06, 'square', 0.065, 0.06);
    this.tone(783.99, 0.12, 'square', 0.07, 0.12);
  }

  playFlagActivate() {
    this.tone(523.25, 0.065, 'square', 0.065, 0);
    this.tone(659.25, 0.065, 'square', 0.065, 0.065);
    this.tone(783.99, 0.065, 'square', 0.065, 0.13);
    this.tone(1046.5, 0.2, 'square', 0.075, 0.195);
  }

  playUndo() {
    this.tone(420, 0.055, 'triangle', 0.06, 0, 260);
  }

  playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const times = [0, 0.08, 0.16, 0.24, 0.36, 0.44];
    const durs = [0.07, 0.07, 0.07, 0.1, 0.07, 0.25];
    notes.forEach((f, i) => {
      this.tone(f, durs[i], 'square', 0.07, times[i]);
    });
  }

  playFail() {
    this.tone(392, 0.11, 'sawtooth', 0.06, 0, 350);
    this.tone(330, 0.11, 'sawtooth', 0.06, 0.12, 290);
    this.tone(247, 0.22, 'sawtooth', 0.065, 0.24, 160);
  }
}

export const sfx = new RetroSfx();
