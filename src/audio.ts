import { BirdSpeciesId } from './types';

export class BirdAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private windGain: GainNode | null = null;
  private storeGain: GainNode | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
    if (this.storeGain && this.ctx) {
      this.storeGain.gain.setTargetAtTime(this.muted ? 0 : 0.025, this.ctx.currentTime, 0.1);
    }
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupAmbience();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private setupAmbience(): void {
    if (!this.ctx) return;
    // White noise buffer for soft wind & store HVAC hum
    const bufSize = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Outside blizzard wind
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 520;
    windFilter.Q.value = 2.4;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windFilter).connect(windGain).connect(this.ctx.destination);
    windSrc.start();
    this.windGain = windGain;

    // Warm indoor grocery hum
    const storeSrc = this.ctx.createBufferSource();
    storeSrc.buffer = buf;
    storeSrc.loop = true;
    const storeFilter = this.ctx.createBiquadFilter();
    storeFilter.type = 'lowpass';
    storeFilter.frequency.value = 180;
    const storeGain = this.ctx.createGain();
    storeGain.gain.value = this.muted ? 0 : 0.022;
    storeSrc.connect(storeFilter).connect(storeGain).connect(this.ctx.destination);
    storeSrc.start();
    this.storeGain = storeGain;
  }

  public setEnvironment(isOutside: boolean, doorOpenAmount: number): void {
    if (!this.ctx || !this.windGain || !this.storeGain) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.windGain.gain.setTargetAtTime(0, now, 0.12);
      this.storeGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }
    const targetWind = isOutside ? 0.095 : doorOpenAmount * 0.024;
    const targetStore = isOutside ? 0.004 : 0.024;
    this.windGain.gain.setTargetAtTime(targetWind, now, 0.25);
    this.storeGain.gain.setTargetAtTime(targetStore, now, 0.25);
  }

  public playFlap(pitch = 1): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.13);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.sin((i / len) * Math.PI);
      ch[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(160 * pitch, now + 0.12);
    filter.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(now);
  }

  public playChirp(species: BirdSpeciesId): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();

    if (species === 'sparrow') {
      // Bright double-chirp
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2400, now);
      osc.frequency.exponentialRampToValueAtTime(3600, now + 0.06);
      osc.frequency.setValueAtTime(2700, now + 0.09);
      osc.frequency.exponentialRampToValueAtTime(3900, now + 0.16);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      g.gain.linearRampToValueAtTime(0.11, now + 0.1);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } else if (species === 'pigeon') {
      // Soft warbling coo
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.linearRampToValueAtTime(640, now + 0.09);
      osc.frequency.linearRampToValueAtTime(480, now + 0.24);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.13, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.29);
    } else if (species === 'crow') {
      // Raspy resonant caw
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 2.5;
      osc.frequency.setValueAtTime(410, now);
      osc.frequency.linearRampToValueAtTime(330, now + 0.26);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(filter).connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
    } else {
      // Seagull loud squawk
      osc.type = 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1750;
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(1750, now + 0.1);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.3);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.12, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(filter).connect(g).connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.33);
    }
  }

  public playEat(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.065;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(680 + i * 140, t);
      osc.frequency.exponentialRampToValueAtTime(340, t + 0.045);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.055);
    }
  }

  public playPickup(shiny = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = shiny ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(shiny ? 1200 : 580, now);
    osc.frequency.exponentialRampToValueAtTime(shiny ? 2100 : 880, now + 0.12);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playNestUpgrade(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.08;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  public playWhistle(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2650, now);
    osc.frequency.setValueAtTime(2820, now + 0.07);
    osc.frequency.setValueAtTime(2650, now + 0.14);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playFriendlyChime(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [660, 880].forEach((f, i) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.08);
      g.gain.setValueAtTime(0.08, now + i * 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.18);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.2);
    });
  }

  public playHurt(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.2);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }
}
