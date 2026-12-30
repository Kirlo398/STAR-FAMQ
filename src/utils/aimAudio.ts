/**
 * Programmatic Web Audio API sound engine for "STAR FAMQ: GTA 5 AIM TRAINER".
 * Zero external audio files — weapon shots, reloads, body hits, and headshot dings
 * are synthesized cleanly in real time with dynamic compression to prevent clipping.
 */

export type AimWeaponType = 'revolver' | 'carbine';

export class AimAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private enabled = true;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-14, this.ctx.currentTime);
      this.compressor.knee.setValueAtTime(16, this.ctx.currentTime);
      this.compressor.ratio.setValueAtTime(6, this.ctx.currentTime);
      this.compressor.attack.setValueAtTime(0.002, this.ctx.currentTime);
      this.compressor.release.setValueAtTime(0.12, this.ctx.currentTime);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.8 : 0;

      this.compressor.connect(this.masterGain);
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
    const seconds = 1;
    const length = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(enabled ? 0.8 : 0, now, 0.02);
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public playRevolverShot(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    try {
      const now = ctx.currentTime;

      // 1. Heavy magnum sub punch
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(190, now);
      sub.frequency.exponentialRampToValueAtTime(42, now + 0.11);

      subGain.gain.setValueAtTime(0.001, now);
      subGain.gain.linearRampToValueAtTime(0.46, now + 0.005);
      subGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19);

      sub.connect(subGain);
      subGain.connect(this.compressor);
      sub.start(now);
      sub.stop(now + 0.21);

      // 2. Sharp metallic crack transient
      const snap = ctx.createOscillator();
      const snapGain = ctx.createGain();
      snap.type = 'sawtooth';
      snap.frequency.setValueAtTime(520, now);
      snap.frequency.exponentialRampToValueAtTime(110, now + 0.055);

      snapGain.gain.setValueAtTime(0.001, now);
      snapGain.gain.linearRampToValueAtTime(0.24, now + 0.002);
      snapGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.065);

      snap.connect(snapGain);
      snapGain.connect(this.compressor);
      snap.start(now);
      snap.stop(now + 0.075);

      // 3. Muzzle blast + crisp chamber tail
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1650, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.24);
      filter.Q.setValueAtTime(0.65, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.38, now + 0.004);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.compressor);
      noise.start(now, 0, 0.3);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public playCarbineShot(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    try {
      const now = ctx.currentTime;

      // 1. Tight 5.56 punch
      const punch = ctx.createOscillator();
      const punchGain = ctx.createGain();
      punch.type = 'sine';
      punch.frequency.setValueAtTime(165, now);
      punch.frequency.exponentialRampToValueAtTime(56, now + 0.058);

      punchGain.gain.setValueAtTime(0.001, now);
      punchGain.gain.linearRampToValueAtTime(0.28, now + 0.003);
      punchGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);

      punch.connect(punchGain);
      punchGain.connect(this.compressor);
      punch.start(now);
      punch.stop(now + 0.085);

      // 2. Crisp tactical rifle snap
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200 + Math.random() * 250, now);
      filter.frequency.exponentialRampToValueAtTime(640, now + 0.095);
      filter.Q.setValueAtTime(0.85, now);

      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.26, now + 0.003);
      nGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.compressor);
      noise.start(now, Math.random() * 0.4, 0.12);
    } catch {
      // Ignore audio scheduling errors
    }
  }

  public playEmptyClick(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1400, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);

      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {
      // Ignore
    }
  }

  public playReload(weapon: AimWeaponType): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    try {
      const now = ctx.currentTime;
      if (weapon === 'revolver') {
        // Cylinder swing + spin clicks + firm lock
        const steps = [
          { t: 0, freq: 720, dur: 0.035, gain: 0.11 },
          { t: 0.24, freq: 1120, dur: 0.02, gain: 0.07 },
          { t: 0.36, freq: 1210, dur: 0.02, gain: 0.07 },
          { t: 0.48, freq: 1280, dur: 0.02, gain: 0.07 },
          { t: 0.85, freq: 580, dur: 0.045, gain: 0.14 },
        ];
        steps.forEach((step) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(step.freq, now + step.t);
          osc.frequency.exponentialRampToValueAtTime(step.freq * 0.6, now + step.t + step.dur);

          gain.gain.setValueAtTime(0.001, now + step.t);
          gain.gain.linearRampToValueAtTime(step.gain, now + step.t + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + step.t + step.dur);

          osc.connect(gain);
          gain.connect(this.compressor!);
          osc.start(now + step.t);
          osc.stop(now + step.t + step.dur + 0.01);
        });
      } else {
        // Mag release -> tactical mag insert -> bolt snap
        const steps = [
          { t: 0, freq: 440, dur: 0.04, gain: 0.11 },
          { t: 0.62, freq: 320, dur: 0.055, gain: 0.15 },
          { t: 1.05, freq: 860, dur: 0.035, gain: 0.14 },
          { t: 1.15, freq: 1080, dur: 0.04, gain: 0.15 },
        ];
        steps.forEach((step) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.setValueAtTime(step.freq, now + step.t);
          osc.frequency.exponentialRampToValueAtTime(step.freq * 0.55, now + step.t + step.dur);

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(1900, now + step.t);

          gain.gain.setValueAtTime(0.001, now + step.t);
          gain.gain.linearRampToValueAtTime(step.gain, now + step.t + 0.004);
          gain.gain.exponentialRampToValueAtTime(0.0008, now + step.t + step.dur);

          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.compressor!);
          osc.start(now + step.t);
          osc.stop(now + step.t + step.dur + 0.01);
        });
      }
    } catch {
      // Ignore
    }
  }

  public playBodyHit(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.055);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.068);

      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.075);
    } catch {
      // Ignore
    }
  }

  public playHeadshot(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    try {
      const now = ctx.currentTime;
      // Crisp crystalline/metallic GTA headshot ding
      const partials = [
        { freq: 1480, gain: 0.22, dur: 0.16, type: 'sine' as OscillatorType },
        { freq: 2217, gain: 0.16, dur: 0.14, type: 'triangle' as OscillatorType },
        { freq: 3136, gain: 0.09, dur: 0.11, type: 'sine' as OscillatorType },
      ];
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(p.freq, now);
        osc.frequency.exponentialRampToValueAtTime(p.freq * 1.01, now + p.dur);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(p.gain, now + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + p.dur);

        osc.connect(gain);
        gain.connect(this.compressor!);
        osc.start(now);
        osc.stop(now + p.dur + 0.02);
      });
    } catch {
      // Ignore
    }
  }

  public playKillConfirm(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.exponentialRampToValueAtTime(1318.5, now + 0.09);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

      osc.connect(gain);
      gain.connect(this.compressor);
      osc.start(now);
      osc.stop(now + 0.15);
    } catch {
      // Ignore
    }
  }

  public playRoundEnd(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;

    try {
      const now = ctx.currentTime;
      [659.25, 880, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + idx * 0.075;
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.14, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.25);

        osc.connect(gain);
        gain.connect(this.compressor!);
        osc.start(start);
        osc.stop(start + 0.27);
      });
    } catch {
      // Ignore
    }
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.compressor = null;
    }
  }
}
