/**
 * Procedural Web Audio API synthesizer implementing all combat, elastic snap,
 * rising-pitch 40-hit Gatling Storm, Ultimate charge/boom, low-HP heartbeat,
 * Awakened tempo boost, and Gear 5 Drums of Liberation recipes.
 */
export class SoundManager {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private uiGain: GainNode | null = null;
  private volumes = { master: 0.85, sfx: 0.9, music: 0.75, ui: 0.8 };
  public muted = false;
  private drumsTimer: number | null = null;
  private drumsStep = 0;
  private awakenedTempo = false;
  private heartbeatTimer: number | null = null;
  private heartbeatActive = false;

  private applyBusGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const clamp = (v: number) => Math.max(0, Math.min(1, v));
    this.masterGain?.gain.setTargetAtTime(this.muted ? 0 : clamp(this.volumes.master), now, 0.015);
    this.sfxGain?.gain.setTargetAtTime(clamp(this.volumes.sfx), now, 0.015);
    this.musicGain?.gain.setTargetAtTime(clamp(this.volumes.music), now, 0.015);
    this.uiGain?.gain.setTargetAtTime(clamp(this.volumes.ui), now, 0.015);
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.uiGain = this.ctx.createGain();
      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.uiGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.applyBusGains();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const len = this.ctx.sampleRate * 1.2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  unlock(): void {
    this.ensureContext();
  }

  setVolumes(vols: { master?: number; sfx?: number; music?: number; ui?: number }): void {
    if (typeof vols.master === 'number') this.volumes.master = vols.master;
    if (typeof vols.sfx === 'number') this.volumes.sfx = vols.sfx;
    if (typeof vols.music === 'number') this.volumes.music = vols.music;
    if (typeof vols.ui === 'number') this.volumes.ui = vols.ui;
    this.applyBusGains();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyBusGains();
    if (muted) {
      this.stopGear5Drums();
      this.setLowHpHeartbeat(false);
    }
  }

  playUiClick(pitch = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(860 * pitch, now + 0.05);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(this.uiGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Elastic rubber stretch & snap-whip tone for Luffy's curved limbs */
  playRubberSnap(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Elastic stretch bend (145Hz -> 410Hz -> 120Hz)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(118, now + 0.14);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /** Canonical Gear 3 Hone Fusen (Bone Balloon) thumb-blow whistle + expanding air-balloon swell */
  playBoneBalloonInflate(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Pressurized air blow rush
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 0.28);
    filter.Q.value = 2.4;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, now);
    nGain.gain.linearRampToValueAtTime(0.22, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.32);

    // Expanding rubber bone-balloon creak/swell (95Hz -> 290Hz -> 135Hz)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(295, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.32);
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  /** High-speed Soru / Iaijutsu anime vanish blink sound */
  playTeleportBlink(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1650, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /**
   * Rapid 40-Hit Gatling Storm impact synth: pitch rises steadily with each hit (`1..40`)
   * creating an exhilarating anime combo crescendo!
   */
  playGatlingHit(hitIndex: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const clampedIdx = Math.max(1, Math.min(40, hitIndex));
    const baseFreq = 185 + clampedIdx * 9.5;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.055);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750 + clampedIdx * 24, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.11, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.05);
  }

  /** Cinematic Ultimate energy charge riser (0.72s dramatic ascending harmonic sweep) */
  playUltimateCharge(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (const mult of [1, 1.5, 2.0]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = mult === 1 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(110 * mult, now);
      osc.frequency.exponentialRampToValueAtTime(620 * mult, now + 0.68);
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(mult === 1 ? 0.18 : 0.11, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
      osc.start(now);
      osc.stop(now + 0.75);
    }
  }

  /** Colossal sub-bass + shockwave boom for Gatling Hit #40, Combo Finishers & Ultimates */
  playFinisherBoom(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    subGain.gain.setValueAtTime(0.46, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(subGain).connect(this.sfxGain ?? ctx.destination);
    sub.start(now);
    sub.stop(now + 0.6);

    const punch = ctx.createOscillator();
    const pGain = ctx.createGain();
    punch.type = 'triangle';
    punch.frequency.setValueAtTime(240, now);
    punch.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    pGain.gain.setValueAtTime(0.28, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    punch.connect(pGain).connect(this.sfxGain ?? ctx.destination);
    punch.start(now);
    punch.stop(now + 0.32);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(980, now);
    filter.frequency.exponentialRampToValueAtTime(110, now + 0.48);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.34, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.52);
  }

  /** Low-HP (<= 15% "ĐƯỜNG CÙNG") rhythmic 'lub-dub' heartbeat pulse */
  setLowHpHeartbeat(active: boolean): void {
    if (this.muted) active = false;
    if (this.heartbeatActive === active) return;
    this.heartbeatActive = active;

    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (!active) return;

    const pulseBeat = () => {
      if (this.muted || !this.heartbeatActive) return;
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      for (const [offset, freq, amp] of [
        [0, 74, 0.22],
        [0.17, 58, 0.16],
      ] as const) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + offset);
        osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.13);
        gain.gain.setValueAtTime(amp, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
        osc.connect(gain).connect(this.musicGain ?? ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.16);
      }
    };

    pulseBeat();
    this.heartbeatTimer = window.setInterval(pulseBeat, 760);
  }

  /** Accelerates battle drum tempo by 1.35x when in Crisis Awakening (HP <= 35%) */
  setAwakenedTempo(awakened: boolean): void {
    if (this.awakenedTempo === awakened) return;
    this.awakenedTempo = awakened;
    if (this.drumsTimer !== null) {
      this.stopGear5Drums();
      this.startGear5Drums();
    } else if (awakened && !this.muted) {
      this.startGear5Drums();
    }
  }

  playPunchLight(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const variance = 0.92 + Math.random() * 0.16;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190 * variance, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.1);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(600 * variance, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.14, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.09);
  }

  playPunchHeavy(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.2);
  }

  playSwordSlash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(600, now + 0.16);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.18);

    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    const outGain = ctx.createGain();
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(1480, now);
    carrier.frequency.exponentialRampToValueAtTime(920, now + 0.16);
    mod.frequency.setValueAtTime(340, now);
    modGain.gain.setValueAtTime(420, now);
    outGain.gain.setValueAtTime(0.11, now);
    outGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    mod.connect(modGain).connect(carrier.frequency);
    carrier.connect(outGain).connect(this.sfxGain ?? ctx.destination);
    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 0.17);
    mod.stop(now + 0.17);
  }

  playHakiClash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(90, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.65);
    subGain.gain.setValueAtTime(0.45, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    sub.connect(subGain).connect(this.sfxGain ?? ctx.destination);
    sub.start(now);
    sub.stop(now + 0.7);

    const saw = ctx.createOscillator();
    const sawGain = ctx.createGain();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(160, now);
    saw.frequency.linearRampToValueAtTime(42, now + 0.45);
    sawGain.gain.setValueAtTime(0.2, now);
    sawGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    saw.connect(sawGain).connect(this.sfxGain ?? ctx.destination);
    saw.start(now);
    saw.stop(now + 0.52);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.55);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.26, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.62);
  }

  playGear2Steam(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.Q.value = 1.6;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.01, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 0.05);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.52);

    for (const offset of [0, 0.16]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(110, now + offset);
      osc.frequency.exponentialRampToValueAtTime(36, now + offset + 0.13);
      gain.gain.setValueAtTime(0.32, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    }
  }

  playTransformBurst(tier: number): void {
    this.playHakiClash();
    if (tier === 1) {
      this.playGear2Steam();
    }
  }

  playPerfectParry(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (const freq of [1046, 1568, 2093]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain).connect(this.sfxGain ?? ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  playWaterSplash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + 0.7);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.32, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    src.connect(filter).connect(nGain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.75);
  }

  playFireWhoosh(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.32);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(filter).connect(gain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.36);
  }

  playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1600, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(filter).connect(gain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 0.12);
  }

  /**
   * Gear 5 Drums of Liberation / Awakened Battle Taiko ('Doom-Dut-Da-Da').
   * Accelerates from 128 BPM -> 172 BPM during Crisis Awakening ("THỨC TỈNH")!
   */
  startGear5Drums(): void {
    if (this.drumsTimer !== null || this.muted) return;
    const bpm = this.awakenedTempo ? 172 : 128;
    const stepMs = (60 / bpm / 2) * 1000;
    this.drumsStep = 0;

    const pattern: Array<{ freq: number; amp: number } | null> = [
      { freq: 95, amp: 0.22 },
      null,
      { freq: 145, amp: 0.14 },
      { freq: 132, amp: 0.13 },
      { freq: 95, amp: 0.2 },
      null,
      { freq: 145, amp: 0.15 },
      { freq: 118, amp: 0.13 },
    ];

    const triggerStep = () => {
      if (this.muted) {
        this.stopGear5Drums();
        return;
      }
      const beat = pattern[this.drumsStep % pattern.length];
      this.drumsStep++;
      if (beat) {
        const ctx = this.ensureContext();
        if (ctx) {
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const pitchMult = this.awakenedTempo ? 1.48 : 1.35;
          osc.frequency.setValueAtTime(beat.freq * pitchMult, now);
          osc.frequency.exponentialRampToValueAtTime(beat.freq * 0.62, now + 0.14);
          gain.gain.setValueAtTime(beat.amp, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
          osc.connect(gain).connect(this.musicGain ?? ctx.destination);
          osc.start(now);
          osc.stop(now + 0.18);
        }
      }
    };

    triggerStep();
    this.drumsTimer = window.setInterval(triggerStep, stepMs);
  }

  stopGear5Drums(): void {
    if (this.drumsTimer !== null) {
      window.clearInterval(this.drumsTimer);
      this.drumsTimer = null;
    }
  }

  playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(68, now + 1.05);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    src.connect(filter).connect(gain).connect(this.sfxGain ?? ctx.destination);
    src.start(now);
    src.stop(now + 1.15);

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(64, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.85);
    subGain.gain.setValueAtTime(0.22, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    sub.connect(subGain).connect(this.sfxGain ?? ctx.destination);
    sub.start(now);
    sub.stop(now + 0.92);
  }

  dispose(): void {
    this.stopGear5Drums();
    this.setLowHpHeartbeat(false);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
