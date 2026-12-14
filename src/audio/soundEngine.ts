/**
 * 100% Procedural Web Audio API Hardware Sound Synthesizer
 * Generates mechanical switches, part attach/detach snaps, PSU relay clicks,
 * fan spin-up acoustics, motherboard POST beeps, boot chimes, and error alarms.
 */
export class HardwareSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private fanGain: GainNode | null = null;
  private fanSource: AudioBufferSourceNode | null = null;
  private fanFilter: BiquadFilterNode | null = null;

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.fanGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.fanGain.gain.setTargetAtTime(muted ? 0 : 0.045, now, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish filter for realistic airflow noise
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.035) * 1.4;
    }
    return buffer;
  }

  public playPartToggle(attaching: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp mechanical latch click
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    if (attaching) {
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.045);
    } else {
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.065);
    }
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);

    // Subtle chassis thud when locking in
    if (attaching) {
      const thud = ctx.createOscillator();
      const tGain = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(140, now + 0.02);
      thud.frequency.exponentialRampToValueAtTime(55, now + 0.09);
      tGain.gain.setValueAtTime(0.12, now + 0.02);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      thud.connect(tGain);
      tGain.connect(ctx.destination);
      thud.start(now + 0.02);
      thud.stop(now + 0.11);
    }
  }

  public playExplodeSweep(expanding: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 0.45);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(expanding ? 220 : 780, now);
    filter.frequency.exponentialRampToValueAtTime(expanding ? 820 : 210, now + 0.38);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.44);
  }

  public playPowerOnSequence(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (!this.muted) {
      // 1. Tactile case power switch + PSU relay click
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'square';
      clickOsc.frequency.setValueAtTime(1450, now);
      clickOsc.frequency.exponentialRampToValueAtTime(280, now + 0.025);
      clickGain.gain.setValueAtTime(0.12, now);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
      clickOsc.connect(clickGain);
      clickGain.connect(ctx.destination);
      clickOsc.start(now);
      clickOsc.stop(now + 0.035);

      // 2. Motherboard POST single OK beep at t = 0.65s
      const beepOsc = ctx.createOscillator();
      const beepGain = ctx.createGain();
      beepOsc.type = 'triangle';
      beepOsc.frequency.setValueAtTime(1046.5, now + 0.65);
      beepGain.gain.setValueAtTime(0.0001, now + 0.64);
      beepGain.gain.linearRampToValueAtTime(0.11, now + 0.655);
      beepGain.gain.setValueAtTime(0.11, now + 0.74);
      beepGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      beepOsc.connect(beepGain);
      beepGain.connect(ctx.destination);
      beepOsc.start(now + 0.64);
      beepOsc.stop(now + 0.79);

      // 3. Futuristic OS Startup Chime at t = 1.45s (warm Cmaj9 arpeggio)
      const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
      notes.forEach((freq, idx) => {
        const t = now + 1.42 + idx * 0.085;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.065, t + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.95);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 1.0);
      });
    }

    // 4. Continuous gentle PC airflow fan hum with smooth spin-up ramp
    this.startFanLoop(ctx);
  }

  private startFanLoop(ctx: AudioContext): void {
    this.stopFanLoop(false);
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(ctx, 2.5);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(110, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.9);
    filter.frequency.exponentialRampToValueAtTime(280, now + 2.0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(this.muted ? 0 : 0.075, now + 0.75);
    gain.gain.linearRampToValueAtTime(this.muted ? 0 : 0.042, now + 1.8);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);

    this.fanSource = src;
    this.fanFilter = filter;
    this.fanGain = gain;
  }

  public stopFanLoop(playShutdownClick = true): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;

    if (playShutdownClick && !this.muted) {
      const click = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      click.type = 'sine';
      click.frequency.setValueAtTime(340, now);
      click.frequency.exponentialRampToValueAtTime(90, now + 0.08);
      g.gain.setValueAtTime(0.1, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      click.connect(g);
      g.connect(this.ctx.destination);
      click.start(now);
      click.stop(now + 0.1);
    }

    if (this.fanFilter && this.fanGain && this.fanSource) {
      const src = this.fanSource;
      const gain = this.fanGain;
      const filter = this.fanFilter;
      this.fanSource = null;
      this.fanGain = null;
      this.fanFilter = null;

      try {
        filter.frequency.cancelScheduledValues(now);
        filter.frequency.setValueAtTime(Math.max(80, filter.frequency.value), now);
        filter.frequency.exponentialRampToValueAtTime(75, now + 0.65);

        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
        src.stop(now + 0.72);
      } catch {
        // Ignore already-stopped source
      }
    }
  }

  public playPostErrorBeeps(): void {
    this.stopFanLoop(false);
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1 long + 2 short motherboard POST diagnostic alarm
    const pattern = [
      { start: 0.05, dur: 0.28 },
      { start: 0.42, dur: 0.11 },
      { start: 0.6, dur: 0.11 },
    ];
    for (const p of pattern) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now + p.start);
      gain.gain.setValueAtTime(0.001, now + p.start);
      gain.gain.linearRampToValueAtTime(0.09, now + p.start + 0.015);
      gain.gain.setValueAtTime(0.09, now + p.start + p.dur - 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + p.start + p.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + p.start);
      osc.stop(now + p.start + p.dur + 0.02);
    }
  }

  public dispose(): void {
    this.stopFanLoop(false);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
