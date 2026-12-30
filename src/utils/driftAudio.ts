/**
 * Programmatic Web Audio API sound engine for "STAR FAMQ: ЗИМОВИЙ ДРИФТ".
 * Zero external audio files — all ambience and FX are synthesized in real time.
 */

export class DriftAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous ambience & drift nodes
  private ambiencePlaying = false;
  private windSource: AudioBufferSourceNode | null = null;
  private windLfo: OscillatorNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;

  private driftSource: AudioBufferSourceNode | null = null;
  private driftGain: GainNode | null = null;
  private driftFilter: BiquadFilterNode | null = null;

  private enabled = true;
  private lastCrunchAt = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.85 : 0;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const seconds = 2;
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Pink-ish noise for natural wind & snow crunch texture
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.1848) * 0.18));
    }

    this.noiseBuffer = buffer;
    return buffer;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(enabled ? 0.85 : 0, now, 0.04);
    }
    if (!enabled) {
      this.setDriftIntensity(0);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public startAmbience(): void {
    if (this.ambiencePlaying) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const now = ctx.currentTime;
      const noiseBuf = this.getNoiseBuffer(ctx);

      // 1. Cold winter wind sweep (bandpass noise + slow LFO)
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.setValueAtTime(420, now);
      windFilter.Q.setValueAtTime(1.4, now);

      const windLfo = ctx.createOscillator();
      windLfo.type = 'sine';
      windLfo.frequency.setValueAtTime(0.16, now);
      const lfoDepth = ctx.createGain();
      lfoDepth.gain.setValueAtTime(210, now);
      windLfo.connect(lfoDepth);
      lfoDepth.connect(windFilter.frequency);

      const windGain = ctx.createGain();
      windGain.gain.setValueAtTime(0.001, now);
      windGain.gain.linearRampToValueAtTime(0.11, now + 0.6);

      windSrc.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(this.masterGain);

      windSrc.start(now);
      windLfo.start(now);

      // 2. Low atmospheric lo-fi hum (warm sub-fifth drone)
      const droneFilter = ctx.createBiquadFilter();
      droneFilter.type = 'lowpass';
      droneFilter.frequency.setValueAtTime(185, now);

      const droneGain = ctx.createGain();
      droneGain.gain.setValueAtTime(0.001, now);
      droneGain.gain.linearRampToValueAtTime(0.055, now + 0.8);

      const oscA = ctx.createOscillator();
      oscA.type = 'triangle';
      oscA.frequency.setValueAtTime(55, now); // A1

      const oscB = ctx.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.setValueAtTime(82.41, now); // E2

      oscA.connect(droneFilter);
      oscB.connect(droneFilter);
      droneFilter.connect(droneGain);
      droneGain.connect(this.masterGain);

      oscA.start(now);
      oscB.start(now);

      // 3. Continuous modulated tire/snow drift channel (silent until turning)
      const driftSrc = ctx.createBufferSource();
      driftSrc.buffer = noiseBuf;
      driftSrc.loop = true;

      const driftFilter = ctx.createBiquadFilter();
      driftFilter.type = 'bandpass';
      driftFilter.frequency.setValueAtTime(1150, now);
      driftFilter.Q.setValueAtTime(0.95, now);

      const driftGain = ctx.createGain();
      driftGain.gain.setValueAtTime(0, now);

      driftSrc.connect(driftFilter);
      driftFilter.connect(driftGain);
      driftGain.connect(this.masterGain);
      driftSrc.start(now);

      this.windSource = windSrc;
      this.windLfo = windLfo;
      this.droneOscA = oscA;
      this.droneOscB = oscB;
      this.driftSource = driftSrc;
      this.driftFilter = driftFilter;
      this.driftGain = driftGain;
      this.ambiencePlaying = true;
    } catch {
      this.ambiencePlaying = false;
    }
  }

  public stopAmbience(): void {
    this.ambiencePlaying = false;
    const stopNode = (node: AudioScheduledSourceNode | null) => {
      if (!node) return;
      try {
        node.stop();
      } catch {
        // Ignore already stopped
      }
      try {
        node.disconnect();
      } catch {
        // Ignore disconnect error
      }
    };

    stopNode(this.windSource);
    stopNode(this.windLfo);
    stopNode(this.droneOscA);
    stopNode(this.droneOscB);
    stopNode(this.driftSource);

    this.windSource = null;
    this.windLfo = null;
    this.droneOscA = null;
    this.droneOscB = null;
    this.driftSource = null;
    this.driftFilter = null;
    this.driftGain = null;
  }

  public setDriftIntensity(intensity: number, isNitro = false): void {
    if (!this.ctx || !this.driftGain || !this.driftFilter || !this.ambiencePlaying) return;
    const clamped = this.enabled ? Math.max(0, Math.min(1, intensity)) : 0;
    const now = this.ctx.currentTime;

    this.driftGain.gain.setTargetAtTime(clamped * (isNitro ? 0.14 : 0.11), now, 0.05);
    this.driftFilter.frequency.setTargetAtTime(isNitro ? 1550 : 980 + clamped * 480, now, 0.06);

    if (clamped > 0.48 && performance.now() - this.lastCrunchAt > 190) {
      this.lastCrunchAt = performance.now();
      this.playSnowCrunchTick(clamped);
    }
  }

  private playSnowCrunchTick(intensity: number): void {
    if (!this.enabled) return;
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;

    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(1600, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045 * intensity, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random() * 0.8, 0.1);
    } catch {
      // Ignore audio scheduling error
    }
  }

  public playPickupStar(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const now = ctx.currentTime;
      const freqs = [1046.5, 1318.5, 1567.98]; // C6 - E6 - G6 crystalline arpeggio
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.042;
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.015, start + 0.22);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.11, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.26);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(start);
        osc.stop(start + 0.28);
      });
    } catch {
      // Ignore Web Audio errors
    }
  }

  public playPickupCase(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const now = ctx.currentTime;
      const notes = [880, 1174.66]; // A5 -> D6 crisp vault chime
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.055;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.12, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.22);

        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(start);
        osc.stop(start + 0.24);
      });
    } catch {
      // Ignore Web Audio errors
    }
  }

  public playPickupSnowflake(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(2217, now + 0.14);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.21);
    } catch {
      // Ignore Web Audio errors
    }
  }

  public playNitroActivate(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const now = ctx.currentTime;
      // Rising turbine shimmer
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.38);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1200, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.45);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);

      // Icy chord accent
      [1046.5, 1567.98, 2093].forEach((f) => {
        const chime = ctx.createOscillator();
        const cGain = ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(f, now + 0.05);
        cGain.gain.setValueAtTime(0.001, now + 0.05);
        cGain.gain.linearRampToValueAtTime(0.065, now + 0.08);
        cGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
        chime.connect(cGain);
        cGain.connect(this.masterGain!);
        chime.start(now + 0.05);
        chime.stop(now + 0.45);
      });
    } catch {
      // Ignore Web Audio errors
    }
  }

  public playCrash(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const now = ctx.currentTime;

      // 1. Deep bass impact sub thud
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(145, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.42);

      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.38, now + 0.012);
      subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.48);

      sub.connect(subGain);
      subGain.connect(this.masterGain);
      sub.start(now);
      sub.stop(now + 0.5);

      // 2. Heavy snow/metal crunch burst
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.35);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.001, now);
      noiseGain.gain.linearRampToValueAtTime(0.28, now + 0.008);
      noiseGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.36);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.masterGain);
      noise.start(now, 0, 0.38);
    } catch {
      // Ignore Web Audio errors
    }
  }

  public dispose(): void {
    this.stopAmbience();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
