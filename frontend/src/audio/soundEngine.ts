import type { RoomTheme } from '../types/roomverse';

/**
 * Pure Web Audio API synthesizer for optional sound effects and gentle
 * theme-matched ambient soundscapes — zero external audio file dependencies.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private ambientEnabled = false;
  private ambientGain: GainNode | null = null;
  private ambientStoppers: (() => void)[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctx) this.ctx = new Ctx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  isSfxEnabled() {
    return this.sfxEnabled;
  }

  playTone(freq: number, duration = 0.12, type: OscillatorType = 'sine', volume = 0.06) {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  }

  playPop() {
    this.playTone(540, 0.07, 'triangle', 0.05);
    setTimeout(() => this.playTone(760, 0.06, 'sine', 0.03), 35);
  }

  playCard() {
    this.playTone(320, 0.06, 'triangle', 0.05);
  }

  playTick() {
    this.playTone(980, 0.025, 'square', 0.028);
  }

  playUnoAlert() {
    this.playTone(587.33, 0.12, 'triangle', 0.08);
    setTimeout(() => this.playTone(880, 0.22, 'triangle', 0.08), 100);
  }

  playWinFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => setTimeout(() => this.playTone(n, 0.28, 'triangle', 0.08), i * 110));
  }

  stopAmbient() {
    this.ambientStoppers.forEach((fn) => fn());
    this.ambientStoppers = [];
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.35);
      const old = this.ambientGain;
      setTimeout(() => old.disconnect(), 400);
      this.ambientGain = null;
    }
  }

  setAmbient(enabled: boolean, theme: RoomTheme) {
    this.ambientEnabled = enabled;
    this.stopAmbient();
    if (!enabled) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(theme === 'rainy' ? 0.06 : 0.035, ctx.currentTime + 1.2);
    master.connect(ctx.destination);
    this.ambientGain = master;

    if (theme === 'rainy' || theme === 'cozy') {
      // Soft filtered pink-ish noise (gentle rain / fireplace hush)
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = data[i];
        data[i] *= 2.4;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = theme === 'rainy' ? 1100 : 420;

      noise.connect(filter);
      filter.connect(master);
      noise.start();
      this.ambientStoppers.push(() => {
        try { noise.stop(); noise.disconnect(); } catch { /* noop */ }
      });
    } else {
      // Warm ambient chord drone tailored to theme
      const freqs =
        theme === 'neon' ? [110, 164.81, 220]
        : theme === 'space' ? [73.42, 110, 146.83]
        : [98, 146.83, 196]; // cinema

      for (const f of freqs) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = f;
        const g = ctx.createGain();
        g.gain.value = 0.28;
        osc.connect(g);
        g.connect(master);
        osc.start();
        this.ambientStoppers.push(() => {
          try { osc.stop(); osc.disconnect(); } catch { /* noop */ }
        });
      }
    }
  }

  getAmbientEnabled() {
    return this.ambientEnabled;
  }
}

export const soundEngine = new SoundEngine();
