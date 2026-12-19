/**
 * Zero-dependency Web Audio API Synthwave engine.
 * Generates driving bassline/arpeggio BGM plus reactive SFX and a beat pulse hook.
 */
export class SynthAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted: boolean;
  private bgmTimer: number | null = null;
  private bgmPlaying = false;
  private stepIdx = 0;
  private lastBeatTime = 0;

  // Classic A-minor Synthwave progression (Hz)
  private readonly bassLine = [
    55.0, 55.0, 55.0, 55.0, 55.0, 55.0, 55.0, 55.0, // A1
    43.65, 43.65, 43.65, 43.65, 43.65, 43.65, 43.65, 43.65, // F1
    65.41, 65.41, 65.41, 65.41, 65.41, 65.41, 65.41, 65.41, // C2
    49.0, 49.0, 49.0, 49.0, 49.0, 49.0, 49.0, 49.0, // G1
  ];

  private readonly arpNotes = [
    220, 261.63, 329.63, 440, 329.63, 261.63, 392, 329.63,
    174.61, 220, 261.63, 349.23, 261.63, 220, 329.63, 261.63,
    261.63, 329.63, 392, 523.25, 392, 329.63, 440, 392,
    196, 246.94, 293.66, 392, 293.66, 246.94, 329.63, 293.66,
  ];

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  get isMuted(): boolean {
    return this.muted;
  }

  /**
   * Smooth decaying pulse [0..1] synchronized to the Synthwave kick/bass groove.
   */
  getBeatPulse(): number {
    if (!this.bgmPlaying || this.muted) return 0;
    const elapsed = (performance.now() - this.lastBeatTime) / 1000;
    if (elapsed < 0 || elapsed > 0.35) return 0;
    return Math.exp(-elapsed * 9);
  }

  unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        this.ctx = new AudioCtor();

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.72;
        this.masterGain.connect(this.ctx.destination);

        this.bgmGain = this.ctx.createGain();
        this.bgmGain.gain.value = 0.28;
        this.bgmGain.connect(this.masterGain);

        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.52;
        this.sfxGain.connect(this.masterGain);
      }

      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Swallow autoplay rejection cleanly.
        });
      }
    } catch {
      // Ignore unavailable audio environments.
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  startBgm(): void {
    if (this.bgmPlaying) return;
    this.unlock();
    this.bgmPlaying = true;
    const stepMs = 128; // ~117 BPM 16th-note groove
    this.bgmTimer = window.setInterval(() => {
      if (!this.ctx || !this.bgmGain || this.ctx.state !== 'running' || this.muted) return;
      this.triggerBgmStep();
    }, stepMs);
  }

  stopBgm(): void {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private triggerBgmStep(): void {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const i = this.stepIdx % this.bassLine.length;

    // 4-on-the-floor punchy kick drum
    if (i % 4 === 0) {
      this.lastBeatTime = performance.now();
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);
      g.gain.setValueAtTime(0.65, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(this.bgmGain!);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    // Driving 8th-note Synthwave saw bass
    const bassFreq = this.bassLine[i];
    const oscB = ctx.createOscillator();
    const filterB = ctx.createBiquadFilter();
    const gB = ctx.createGain();
    oscB.type = 'sawtooth';
    oscB.frequency.setValueAtTime(bassFreq, now);
    filterB.type = 'lowpass';
    filterB.frequency.setValueAtTime(i % 2 === 0 ? 520 : 280, now);
    gB.gain.setValueAtTime(0.24, now);
    gB.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    oscB.connect(filterB);
    filterB.connect(gB);
    gB.connect(this.bgmGain!);
    oscB.start(now);
    oscB.stop(now + 0.12);

    // Shimmering retro arpeggio pulse
    if (i % 2 === 0) {
      const arpFreq = this.arpNotes[i];
      const oscA = ctx.createOscillator();
      const gA = ctx.createGain();
      oscA.type = 'triangle';
      oscA.frequency.setValueAtTime(arpFreq, now);
      gA.gain.setValueAtTime(0.09, now);
      gA.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      oscA.connect(gA);
      gA.connect(this.bgmGain!);
      oscA.start(now);
      oscA.stop(now + 0.19);
    }

    this.stepIdx++;
  }

  playLaneSwitch(): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.065);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playJump(): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(200, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playSlide(): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.18);
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.18);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  playCoin(combo: number): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    // Escalating pentatonic pitch with combo!
    const semitones = Math.min(12, Math.max(0, combo - 1));
    const baseFreq = 680 * Math.pow(2, semitones / 12);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.setValueAtTime(baseFreq * 1.48, now + 0.045);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playMagnet(): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const freqs = [330, 440, 554.37, 659.25];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playCrash(): void {
    if (!this.canPlaySfx()) return;
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    // Heavy sub boom
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.35);
    g.gain.setValueAtTime(0.55, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(90, now + 0.35);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain!);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  private canPlaySfx(): boolean {
    if (this.muted || !this.ctx || !this.sfxGain) return false;
    return this.ctx.state === 'running';
  }
}
