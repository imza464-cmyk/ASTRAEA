import type { GameMode, RealmId } from './spaceRules';

const REALM_CHORDS: Record<RealmId, readonly [number, number, number]> = {
  helios: [73.42, 110.0, 164.81], // D2 - A2 - E3 (warm major-9th openness)
  crystal: [82.41, 123.47, 185.0], // E2 - B2 - F#3 (crystalline shimmer)
  forge: [69.3, 103.83, 146.83], // C#2 - G#2 - D3 (tense dark fifth)
  citadel: [55.0, 110.0, 164.81], // A1 - A2 - E3 (grand cosmic core)
  andromeda: [61.74, 92.5, 146.83], // B1 - F#2 - D3 (mysterious alien minor-9th)
};

/**
 * 100% procedural Web Audio API synthesizer for ASTRAEA: Kozmik Odise.
 * Zero external audio files. Includes a 3-bus mixer (Master / Music / SFX),
 * realm-adaptive ambient space synth, dynamic speed-linked ion engine hum,
 * and jittered crisp sound effects.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Adaptive ambient music nodes
  private ambientInit = false;
  private ambientOscA: OscillatorNode | null = null;
  private ambientOscB: OscillatorNode | null = null;
  private ambientOscC: OscillatorNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientBus: GainNode | null = null;

  // Dynamic ion engine hum nodes
  private engineOsc: OscillatorNode | null = null;
  private engineNoiseFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private muted = false;
  private voiceEnabled = false;
  private masterVol = 0.85;
  private musicVol = 0.45;
  private sfxVol = 0.85;

  get isMuted(): boolean {
    return this.muted;
  }

  setVoiceEnabled(enabled: boolean): void {
    this.voiceEnabled = enabled;
    if (!enabled) this.cancelSpeech();
  }

  private cancelSpeech(): void {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore speech errors
    }
  }

  speak(text: string): void {
    if (!this.voiceEnabled || this.muted || !text.trim()) return;
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text.slice(0, 220));
      utter.lang = 'tr-TR';
      utter.rate = 1.04;
      utter.pitch = 0.96;
      utter.volume = Math.max(0.1, Math.min(1, this.masterVol));
      const trVoice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('tr'));
      if (trVoice) utter.voice = trVoice;
      synth.speak(utter);
    } catch {
      // Ignore unsupported speech synthesis
    }
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) this.cancelSpeech();
    this.applyBusVolumes();
    return this.muted;
  }

  setVolumes(master: number, music: number, sfx: number): void {
    this.masterVol = Math.max(0, Math.min(1, master));
    this.musicVol = Math.max(0, Math.min(1, music));
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    this.applyBusVolumes();
  }

  private applyBusVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.04);
  }

  private ensureContext(allowMuted = false): AudioContext | null {
    if ((!allowMuted && this.muted) || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();

      this.masterGain.gain.value = this.muted ? 0 : this.masterVol;
      this.musicGain.gain.value = this.musicVol;
      this.sfxGain.gain.value = this.sfxVol;

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const length = this.ctx.sampleRate * 0.5;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.ctx;
  }

  private ensureContinuousNodes(): void {
    const ctx = this.ctx;
    if (this.ambientInit || !ctx || !this.musicGain || !this.sfxGain || !this.noiseBuffer) {
      return;
    }
    this.ambientInit = true;

    // 1. Realm-adaptive ambient pad (3 detuned warm oscillators -> lowpass -> LFO)
    this.ambientFilter = ctx.createBiquadFilter();
    this.ambientFilter.type = 'lowpass';
    this.ambientFilter.frequency.value = 340;
    this.ambientFilter.Q.value = 1.4;

    this.ambientBus = ctx.createGain();
    this.ambientBus.gain.value = 0;

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 90;
    lfo.connect(lfoGain);
    lfoGain.connect(this.ambientFilter.frequency);
    lfo.start();

    this.ambientOscA = ctx.createOscillator();
    this.ambientOscB = ctx.createOscillator();
    this.ambientOscC = ctx.createOscillator();
    this.ambientOscA.type = 'sine';
    this.ambientOscB.type = 'triangle';
    this.ambientOscC.type = 'sine';

    const gainA = ctx.createGain();
    const gainB = ctx.createGain();
    const gainC = ctx.createGain();
    gainA.gain.value = 0.14;
    gainB.gain.value = 0.07;
    gainC.gain.value = 0.045;

    const chord = REALM_CHORDS.helios;
    this.ambientOscA.frequency.value = chord[0];
    this.ambientOscB.frequency.value = chord[1];
    this.ambientOscC.frequency.value = chord[2];

    this.ambientOscA.connect(gainA);
    this.ambientOscB.connect(gainB);
    this.ambientOscC.connect(gainC);
    gainA.connect(this.ambientFilter);
    gainB.connect(this.ambientFilter);
    gainC.connect(this.ambientFilter);
    this.ambientFilter.connect(this.ambientBus);
    this.ambientBus.connect(this.musicGain);

    this.ambientOscA.start();
    this.ambientOscB.start();
    this.ambientOscC.start();

    // 2. Dynamic ion engine hum (triangle drone + looping filtered noise)
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'triangle';
    this.engineOsc.frequency.value = 68;
    const engOscGain = ctx.createGain();
    engOscGain.gain.value = 0.18;
    this.engineOsc.connect(engOscGain);
    engOscGain.connect(this.engineGain);
    this.engineOsc.start();

    const engNoise = ctx.createBufferSource();
    engNoise.buffer = this.noiseBuffer;
    engNoise.loop = true;
    this.engineNoiseFilter = ctx.createBiquadFilter();
    this.engineNoiseFilter.type = 'bandpass';
    this.engineNoiseFilter.frequency.value = 260;
    this.engineNoiseFilter.Q.value = 0.9;
    const engNoiseGain = ctx.createGain();
    engNoiseGain.gain.value = 0.16;
    engNoise.connect(this.engineNoiseFilter);
    this.engineNoiseFilter.connect(engNoiseGain);
    engNoiseGain.connect(this.engineGain);
    engNoise.start();

    this.engineGain.connect(this.sfxGain);
  }

  updateContinuousAudio(opts: {
    active: boolean;
    realm: RealmId;
    mode: GameMode;
    speedRatio: number;
    boostActive: boolean;
  }): void {
    // Only spin up WebAudio once user gesture already created/resumed ctx
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.ensureContinuousNodes();
    if (
      !this.ambientBus ||
      !this.ambientFilter ||
      !this.ambientOscA ||
      !this.ambientOscB ||
      !this.ambientOscC ||
      !this.engineGain ||
      !this.engineOsc ||
      !this.engineNoiseFilter
    ) {
      return;
    }

    const now = this.ctx.currentTime;
    const chord = REALM_CHORDS[opts.realm] ?? REALM_CHORDS.helios;
    this.ambientOscA.frequency.setTargetAtTime(chord[0], now, 0.8);
    this.ambientOscB.frequency.setTargetAtTime(chord[1], now, 0.8);
    this.ambientOscC.frequency.setTargetAtTime(chord[2], now, 0.8);

    const targetCutoff = opts.active ? (opts.mode === 'combat' ? 540 : 350) : 240;
    this.ambientFilter.frequency.setTargetAtTime(targetCutoff, now, 0.5);
    this.ambientBus.gain.setTargetAtTime(opts.active ? 0.85 : 0.28, now, 0.45);

    const clampedSpeed = Math.max(0, Math.min(1.5, opts.speedRatio));
    const targetEngGain = opts.active
      ? Math.min(0.45, 0.06 + clampedSpeed * 0.14 + (opts.boostActive ? 0.16 : 0))
      : 0;
    const targetEngFreq = 58 + clampedSpeed * 54 + (opts.boostActive ? 52 : 0);
    const targetNoiseFreq = 220 + clampedSpeed * 320 + (opts.boostActive ? 540 : 0);

    this.engineGain.gain.setTargetAtTime(targetEngGain, now, 0.08);
    this.engineOsc.frequency.setTargetAtTime(targetEngFreq, now, 0.09);
    this.engineNoiseFilter.frequency.setTargetAtTime(targetNoiseFreq, now, 0.09);
  }

  private getSfxDest(): AudioNode | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return null;
    this.ensureContinuousNodes();
    return this.sfxGain;
  }

  private jitter(): number {
    return 0.92 + Math.random() * 0.16;
  }

  playPlasmaShot(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const j = this.jitter();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(760 * j, now);
    osc.frequency.exponentialRampToValueAtTime(195 * j, now + 0.11);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playBoostEngage(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1100, now + 0.22);
    filter.Q.value = 1.6;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.13, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    src.start(now);
    src.stop(now + 0.3);
  }

  playEnemyHit(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const j = this.jitter();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 * j, now);
    osc.frequency.exponentialRampToValueAtTime(920 * j, now + 0.06);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playEnemyExplosion(heavy = false): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(heavy ? 120 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + (heavy ? 0.42 : 0.28));

    oscGain.gain.setValueAtTime(heavy ? 0.2 : 0.14, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.44 : 0.3));

    osc.connect(oscGain);
    oscGain.connect(dest);
    osc.start(now);
    osc.stop(now + (heavy ? 0.46 : 0.32));

    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(heavy ? 1100 : 1500, now);
      filter.frequency.exponentialRampToValueAtTime(140, now + 0.32);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(heavy ? 0.18 : 0.12, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(dest);
      noise.start(now);
      noise.stop(now + 0.36);
    }
  }

  playTelegraphCharge(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.34);

    gain.gain.setValueAtTime(0.04, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.28);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  playPlayerDamage(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playRelicCollect(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playWarpUnlock(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];
    chord.forEach((freq, i) => {
      const t = now + i * 0.07;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.7);
    });
  }

  playVictoryFanfare(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const melody = [392.0, 523.25, 659.25, 783.99, 1046.5];
    melody.forEach((freq, i) => {
      const t = now + i * 0.1;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.65);
    });
  }

  playAchievementChime(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }

  playScannerPulse(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(310, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.36);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.62);
  }

  playDiscoveryChime(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 369.99, 440.0, 587.33, 659.25];
    notes.forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.095, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  playDefeatSting(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes = [293.66, 246.94, 196.0, 146.83];
    notes.forEach((freq, i) => {
      const t = now + i * 0.14;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.42);
    });
  }

  playMissileLaunch(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(120, now + 0.36);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  playEmpNova(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.58);
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.62);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

    osc.connect(gain);
    sub.connect(gain);
    gain.connect(dest);
    osc.start(now);
    sub.start(now);
    osc.stop(now + 0.68);
    sub.stop(now + 0.68);
  }

  playBarrelRoll(): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.38);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.42);
  }

  playLootPickup(kind: 'repair' | 'overdrive' | 'missile'): void {
    const dest = this.getSfxDest();
    if (!dest || !this.ctx) return;
    const now = this.ctx.currentTime;
    const notes =
      kind === 'overdrive'
        ? [523.25, 659.25, 783.99, 1046.5]
        : kind === 'repair'
          ? [392.0, 523.25, 659.25]
          : [329.63, 440.0, 587.33];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  dispose(): void {
    this.cancelSpeech();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.ambientInit = false;
  }
}
