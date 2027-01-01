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
      this.storeGain.gain.setTargetAtTime(this.muted ? 0 : 0.024, this.ctx.currentTime, 0.1);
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
    const bufSize = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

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

    const storeSrc = this.ctx.createBufferSource();
    storeSrc.buffer = buf;
    storeSrc.loop = true;
    const storeFilter = this.ctx.createBiquadFilter();
    storeFilter.type = 'lowpass';
    storeFilter.frequency.value = 175;
    const storeGain = this.ctx.createGain();
    storeGain.gain.value = this.muted ? 0 : 0.022;
    storeSrc.connect(storeFilter).connect(storeGain).connect(this.ctx.destination);
    storeSrc.start();
    this.storeGain = storeGain;
  }

  public setEnvironment(isOutside: boolean, doorOpenAmount: number, inThermal = false): void {
    if (!this.ctx || !this.windGain || !this.storeGain) return;
    const now = this.ctx.currentTime;
    if (this.muted) {
      this.windGain.gain.setTargetAtTime(0, now, 0.12);
      this.storeGain.gain.setTargetAtTime(0, now, 0.12);
      return;
    }
    const targetWind = isOutside ? 0.095 : inThermal ? 0.055 : doorOpenAmount * 0.024;
    const targetStore = isOutside ? 0.004 : 0.024;
    this.windGain.gain.setTargetAtTime(targetWind, now, 0.22);
    this.storeGain.gain.setTargetAtTime(targetStore, now, 0.22);
  }

  public playFlap(pitch = 1): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.13);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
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

  public playPaChime(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Classic 3-note supermarket PA intercom chime (G5 -> E5 -> C5)
    const freqs = [784, 659.25, 523.25];
    freqs.forEach((f, i) => {
      if (!this.ctx) return;
      const t = now + i * 0.16;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playDropLaunch(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.16);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playSplat(directHit = false): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.14);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.32));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(directHit ? 820 : 520, now);
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(directHit ? 0.2 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filter).connect(g).connect(this.ctx.destination);
    src.start(now);

    if (directHit) {
      // Cheeky comic pop!
      const pop = this.ctx.createOscillator();
      const pg = this.ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(340, now);
      pop.frequency.exponentialRampToValueAtTime(880, now + 0.1);
      pg.gain.setValueAtTime(0.11, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      pop.connect(pg).connect(this.ctx.destination);
      pop.start(now);
      pop.stop(now + 0.15);
    }
  }

  public playCrash(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    // Metallic rattling cascade of cans / falling cereal boxes
    for (let i = 0; i < 6; i++) {
      const t = now + i * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'square' : 'triangle';
      osc.frequency.setValueAtTime(320 + ((i * 197) % 740), t);
      osc.frequency.exponentialRampToValueAtTime(140, t + 0.08);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      osc.connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  public playTvBlast(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880, 659.25, 880];
    notes.forEach((f, idx) => {
      if (!this.ctx) return;
      const t = now + idx * 0.07;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(lp).connect(g).connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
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
