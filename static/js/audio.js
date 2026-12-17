/**
 * Lightweight 8-bit chiptune sound effects using the browser Web Audio API.
 */
class RetroAudio {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.lastStepAt = 0;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, duration = 0.08, type = "square", volume = 0.05, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playStep() {
    const now = performance.now();
    if (now - this.lastStepAt < 170) return;
    this.lastStepAt = now;
    this.tone(130, 0.035, "triangle", 0.03);
  }

  playOpen() {
    this.tone(440, 0.06, "square", 0.04, 0);
    this.tone(660, 0.08, "square", 0.04, 0.05);
  }

  playDiscovery() {
    this.tone(523.25, 0.09, "square", 0.05, 0);
    this.tone(659.25, 0.09, "square", 0.05, 0.08);
    this.tone(783.99, 0.09, "square", 0.05, 0.16);
    this.tone(1046.5, 0.22, "square", 0.05, 0.24);
  }

  playSuccess() {
    this.tone(587.33, 0.08, "triangle", 0.06, 0);
    this.tone(880, 0.16, "triangle", 0.06, 0.08);
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }
}

window.retroAudio = new RetroAudio();
