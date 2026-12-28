import type { RadioStationId, VehicleType } from '../types/game';

/**
 * Procedural Web Audio synthesizer for authentic Jalgaon soundscapes:
 * - Vehicle engines (bike thump, car hum, auto-rickshaw buzz)
 * - Indian vehicle horns (dual-tone car, scooter beep, auto honk)
 * - Jalgaon Junction train horn
 * - Cultural festival Dhol-Tasha percussion & temple bells
 * - Soft bazaar ambience
 * - Real Marathi voice engine (Server Gemini TTS with Web Speech API fallback)
 */
export class JalgaonAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private ambienceGain: GainNode | null = null;
  private dholTimer: number | null = null;
  private dholBeat = 0;
  private muted = false;
  private voicesEnabled = true;
  private activeAudioEl: HTMLAudioElement | null = null;
  private ttsAudioCache = new Map<string, string>();
  private serverTtsAvailable: boolean | null = null;
  private lastVoiceTime = 0;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPhase = 0;
  private radioStation: RadioStationId = 'off';
  private radioTimer: number | null = null;
  private radioBeat = 0;

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    // Continuous Engine Synth
    this.engineOscA = this.ctx.createOscillator();
    this.engineOscB = this.ctx.createOscillator();
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineGain = this.ctx.createGain();

    this.engineOscA.type = 'sawtooth';
    this.engineOscB.type = 'triangle';
    this.engineOscA.frequency.value = 55;
    this.engineOscB.frequency.value = 110;
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 260;
    this.engineGain.gain.value = 0;

    this.engineOscA.connect(this.engineFilter);
    this.engineOscB.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOscA.start();
    this.engineOscB.start();

    // Soft filtered pink-noise street ambience
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 1.8;
    }
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 420;
    band.Q.value = 0.7;

    this.ambienceGain = this.ctx.createGain();
    this.ambienceGain.gain.value = 0.035;

    noiseSource.connect(band);
    band.connect(this.ambienceGain);
    this.ambienceGain.connect(this.masterGain);
    noiseSource.start();

    // Check server TTS status once
    fetch('/api/health')
      .then((r) => r.json())
      .then((d: { ttsEnabled?: boolean }) => {
        this.serverTtsAvailable = Boolean(d.ttsEnabled);
      })
      .catch(() => {
        this.serverTtsAvailable = false;
      });
  }

  public setMuted(mute: boolean) {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
    if (mute) {
      this.stopSpeech();
    }
  }

  public setVoicesEnabled(enabled: boolean) {
    this.voicesEnabled = enabled;
    if (!enabled) this.stopSpeech();
  }

  public isMuted() {
    return this.muted;
  }

  public isVoicesEnabled() {
    return this.voicesEnabled;
  }

  public updateVehicleAndAmbience(
    vehicle: VehicleType,
    speedKmh: number,
    inMarket: boolean,
    nearFestival: boolean
  ) {
    if (!this.ctx || !this.engineGain || !this.engineOscA || !this.engineOscB || !this.engineFilter) {
      return;
    }
    const now = this.ctx.currentTime;

    if (vehicle === 'walk') {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
    } else if (vehicle === 'bike') {
      const freq = 46 + speedKmh * 1.45;
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'square';
      this.engineOscA.frequency.setTargetAtTime(freq, now, 0.08);
      this.engineOscB.frequency.setTargetAtTime(freq * 0.5, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(280 + speedKmh * 8, now, 0.1);
      this.engineGain.gain.setTargetAtTime(0.055 + Math.min(0.06, speedKmh * 0.0012), now, 0.1);
    } else if (vehicle === 'auto') {
      const freq = 68 + speedKmh * 1.9;
      this.engineOscA.type = 'square';
      this.engineOscB.type = 'triangle';
      this.engineOscA.frequency.setTargetAtTime(freq, now, 0.08);
      this.engineOscB.frequency.setTargetAtTime(freq * 1.5, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(340 + speedKmh * 7, now, 0.1);
      this.engineGain.gain.setTargetAtTime(0.045 + Math.min(0.055, speedKmh * 0.001), now, 0.1);
    } else if (vehicle === 'sports') {
      const freq = 72 + speedKmh * 2.1;
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'sawtooth';
      this.engineOscA.frequency.setTargetAtTime(freq, now, 0.06);
      this.engineOscB.frequency.setTargetAtTime(freq * 1.5, now, 0.06);
      this.engineFilter.frequency.setTargetAtTime(380 + speedKmh * 9, now, 0.08);
      this.engineGain.gain.setTargetAtTime(0.06 + Math.min(0.065, speedKmh * 0.0012), now, 0.08);
    } else if (vehicle === 'police') {
      const freq = 62 + speedKmh * 1.35;
      this.engineOscA.type = 'sawtooth';
      this.engineOscB.type = 'triangle';
      this.engineOscA.frequency.setTargetAtTime(freq, now, 0.08);
      this.engineOscB.frequency.setTargetAtTime(freq * 2, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(260 + speedKmh * 6, now, 0.1);
      this.engineGain.gain.setTargetAtTime(0.055 + Math.min(0.055, speedKmh * 0.001), now, 0.1);
    } else {
      const freq = 58 + speedKmh * 1.15;
      this.engineOscA.type = 'triangle';
      this.engineOscB.type = 'sawtooth';
      this.engineOscA.frequency.setTargetAtTime(freq, now, 0.08);
      this.engineOscB.frequency.setTargetAtTime(freq * 2, now, 0.08);
      this.engineFilter.frequency.setTargetAtTime(210 + speedKmh * 5.5, now, 0.1);
      this.engineGain.gain.setTargetAtTime(0.048 + Math.min(0.055, speedKmh * 0.001), now, 0.1);
    }

    if (this.ambienceGain) {
      const targetAmb = inMarket ? 0.085 : 0.032;
      this.ambienceGain.gain.setTargetAtTime(targetAmb, now, 0.35);
    }

    if (nearFestival && !this.muted) {
      this.startDholLoop();
    } else {
      this.stopDholLoop();
    }
  }

  public playHorn(vehicle: VehicleType) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.masterGain) return;

    const now = this.ctx.currentTime;
    const playTone = (freq: number, start: number, dur: number, type: OscillatorType, vol: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(vol, start + 0.02);
      gain.gain.setValueAtTime(vol, start + dur - 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    if (vehicle === 'bike') {
      // Classic Indian scooter/bike double beep
      playTone(540, now, 0.11, 'square', 0.1);
      playTone(540, now + 0.16, 0.12, 'square', 0.1);
    } else if (vehicle === 'auto') {
      // Punchy rickshaw horn
      playTone(420, now, 0.14, 'sawtooth', 0.11);
      playTone(490, now + 0.02, 0.14, 'square', 0.08);
      playTone(420, now + 0.2, 0.14, 'sawtooth', 0.11);
    } else if (vehicle === 'police') {
      // Quick police interceptor yelp
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.linearRampToValueAtTime(1180, now + 0.18);
      osc.frequency.linearRampToValueAtTime(620, now + 0.36);
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.44);
    } else if (vehicle === 'sports') {
      playTone(330, now, 0.25, 'sawtooth', 0.12);
      playTone(415, now, 0.25, 'sawtooth', 0.11);
      playTone(494, now, 0.25, 'triangle', 0.08);
    } else {
      // Dual-tone Indian car horn
      playTone(392, now, 0.28, 'sawtooth', 0.11);
      playTone(494, now, 0.28, 'sawtooth', 0.11);
    }
  }

  public updatePoliceSiren(active: boolean, intensity = 1) {
    if (!this.ctx || !this.masterGain) return;
    if (!active || this.muted) {
      if (this.sirenGain) {
        this.sirenGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.18);
      }
      return;
    }
    if (!this.sirenOsc || !this.sirenGain) {
      this.sirenOsc = this.ctx.createOscillator();
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 950;
      f.Q.value = 1.6;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.type = 'sawtooth';
      this.sirenOsc.frequency.value = 660;
      this.sirenOsc.connect(f);
      f.connect(this.sirenGain);
      this.sirenGain.connect(this.masterGain);
      this.sirenOsc.start();
    }
    this.sirenPhase += 0.35;
    const freq = 690 + Math.sin(this.sirenPhase) * 240;
    this.sirenOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.08);
    this.sirenGain.gain.setTargetAtTime(Math.min(0.065, 0.025 + intensity * 0.02), this.ctx.currentTime, 0.12);
  }

  public playImpactThud(strength = 1) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    g.gain.setValueAtTime(Math.min(0.22, 0.14 * strength), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  public playJump() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.13);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playCashPickup() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [880, 1174.66].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + idx * 0.055);
      g.gain.linearRampToValueAtTime(0.11, now + idx * 0.055 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.055);
      osc.stop(now + idx * 0.055 + 0.24);
    });
  }

  public playMissionPassed() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = now + idx * 0.095;
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.13, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.6);
    });
  }

  public setRadioStation(station: RadioStationId) {
    this.radioStation = station;
    if (this.radioTimer !== null) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (station === 'off' || this.muted) return;
    this.unlock();

    const tempoMs =
      station === 'highway' ? 175 : station === 'khandesh' ? 195 : station === 'bazaar' ? 215 : 290;
    const scale =
      station === 'khandesh'
        ? [220, 261.6, 293.7, 329.6, 392]
        : station === 'bazaar'
        ? [196, 233.1, 261.6, 311.1, 349.2]
        : station === 'mehrun'
        ? [174.6, 220, 261.6, 329.6, 349.2]
        : [110, 130.8, 146.8, 164.8, 196];

    this.radioTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted || this.radioStation === 'off') return;
      const now = this.ctx.currentTime;
      const step = this.radioBeat % 8;
      this.radioBeat++;

      if (step % 2 === 0) {
        const kick = this.ctx.createOscillator();
        const kg = this.ctx.createGain();
        kick.type = 'sine';
        kick.frequency.setValueAtTime(station === 'mehrun' ? 92 : 122, now);
        kick.frequency.exponentialRampToValueAtTime(42, now + 0.14);
        kg.gain.setValueAtTime(station === 'mehrun' ? 0.05 : 0.085, now);
        kg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        kick.connect(kg);
        kg.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.19);
      }

      if (step === 0 || step === 3 || step === 5 || step === 6) {
        const lead = this.ctx.createOscillator();
        const lf = this.ctx.createBiquadFilter();
        const lg = this.ctx.createGain();
        lead.type = station === 'highway' ? 'sawtooth' : 'triangle';
        lf.type = 'lowpass';
        lf.frequency.value = station === 'mehrun' ? 900 : 1600;
        const f = scale[(step + Math.floor(this.radioBeat / 8)) % scale.length];
        lead.frequency.setValueAtTime(f, now);
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(station === 'mehrun' ? 0.032 : 0.04, now + 0.02);
        lg.gain.exponentialRampToValueAtTime(0.001, now + (tempoMs / 1000) * 1.1);
        lead.connect(lf);
        lf.connect(lg);
        lg.connect(this.masterGain);
        lead.start(now);
        lead.stop(now + 0.28);
      }
    }, tempoMs);
  }

  public playTrainHorn() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const chord = [233, 294, 370];
    chord.forEach((f) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      filter.type = 'lowpass';
      filter.frequency.value = 950;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.15);
      gain.gain.setValueAtTime(0.045, now + 1.1);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.6);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.65);
    });
  }

  public playPurchaseChime() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + idx * 0.06);
      g.gain.linearRampToValueAtTime(0.11, now + idx * 0.06 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.28);
    });
  }

  public playTempleBell() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [660, 1320, 1988].forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.12 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 1.5);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.55);
    });
  }

  /** Crisp synthesized sound per weapon type (AK-47, M4A1, SCAR, Sniper, Deagle, Uzi, LMG, Shotgun, SMG, Pistol, Baton) */
  public playGunshot(
    kind:
      | 'fists'
      | 'baton'
      | 'pistol'
      | 'deagle'
      | 'uzi'
      | 'smg'
      | 'shotgun'
      | 'ak47'
      | 'm4a1'
      | 'scar'
      | 'sniper'
      | 'lmg'
  ) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (kind === 'fists' || kind === 'baton') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = kind === 'baton' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(kind === 'baton' ? 280 : 190, now);
      osc.frequency.exponentialRampToValueAtTime(65, now + 0.11);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.14);
      return;
    }

    const dur =
      kind === 'sniper'
        ? 0.34
        : kind === 'shotgun' || kind === 'deagle'
        ? 0.24
        : kind === 'ak47' || kind === 'scar'
        ? 0.14
        : kind === 'lmg'
        ? 0.11
        : kind === 'm4a1'
        ? 0.095
        : kind === 'uzi'
        ? 0.065
        : kind === 'smg'
        ? 0.085
        : 0.13;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, kind === 'sniper' ? 1.4 : kind === 'shotgun' ? 1.8 : 2.5);
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value =
      kind === 'sniper'
        ? 420
        : kind === 'shotgun'
        ? 520
        : kind === 'deagle'
        ? 640
        : kind === 'ak47'
        ? 720
        : kind === 'scar'
        ? 680
        : kind === 'lmg'
        ? 780
        : kind === 'm4a1'
        ? 980
        : kind === 'uzi'
        ? 1450
        : kind === 'smg'
        ? 1200
        : 880;
    filter.Q.value = kind === 'm4a1' ? 1.3 : 0.85;

    const g = this.ctx.createGain();
    const peak =
      kind === 'sniper'
        ? 0.28
        : kind === 'shotgun' || kind === 'deagle'
        ? 0.24
        : kind === 'ak47' || kind === 'scar'
        ? 0.2
        : kind === 'lmg'
        ? 0.16
        : kind === 'm4a1'
        ? 0.12
        : 0.16;
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + dur + 0.02);
  }

  public playHitConfirm() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.05);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  public playDoorChime() {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [523, 659].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.001, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.09, now + i * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.28);
    });
  }

  /** Occasional softer passing traffic horn (bike pip, auto peep, or car twin-tone) */
  public playDistantHorn(vehicle: VehicleType = 'auto') {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const tone = (freq: number, start: number, dur: number, type: OscillatorType, vol: number) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      filter.type = 'lowpass';
      filter.frequency.value = 1100;
      g.gain.setValueAtTime(0.0008, start);
      g.gain.linearRampToValueAtTime(vol, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, start + dur);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };
    const vol = 0.032 + Math.random() * 0.02;
    if (vehicle === 'bike') {
      tone(580, now, 0.09, 'square', vol * 0.8);
      tone(580, now + 0.14, 0.1, 'square', vol * 0.75);
    } else if (vehicle === 'auto') {
      tone(440, now, 0.12, 'sawtooth', vol);
      tone(515, now, 0.12, 'square', vol * 0.5);
      tone(440, now + 0.18, 0.11, 'sawtooth', vol * 0.85);
    } else {
      tone(370, now, 0.24, 'sawtooth', vol * 0.9);
      tone(466, now, 0.24, 'sawtooth', vol * 0.8);
    }
  }

  /** Occasional soft layered Indian bazaar / street crowd chatter swell */
  public playCrowdMurmur(loudness = 1.0) {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const dur = 2.6 + Math.random() * 1.4;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.06 * w) / 1.06;
      const syllabic = 0.55 + 0.45 * Math.sin(i * 0.0022) * Math.cos(i * 0.00067);
      data[i] = last * 2.4 * syllabic;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const formantA = this.ctx.createBiquadFilter();
    formantA.type = 'bandpass';
    formantA.frequency.value = 520 + Math.random() * 280;
    formantA.Q.value = 1.8;

    const g = this.ctx.createGain();
    const peak = Math.min(0.085, 0.055 * loudness);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.65);
    g.gain.setValueAtTime(peak * 0.85, now + dur - 0.8);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    src.connect(formantA);
    formantA.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  private startDholLoop() {
    if (this.dholTimer !== null) return;
    this.dholTimer = window.setInterval(() => {
      if (!this.ctx || !this.masterGain || this.muted) return;
      const now = this.ctx.currentTime;
      const step = this.dholBeat % 8;
      this.dholBeat++;

      // Classic energetic Maharashtrian Dhol-Tasha pattern
      if (step === 0 || step === 3 || step === 6) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(118, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
        g.gain.setValueAtTime(0.12, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.22);
      }
      if (step === 2 || step === 4 || step === 5 || step === 7) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.05);
        g.gain.setValueAtTime(0.055, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.connect(g);
        g.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.08);
      }
    }, 210);
  }

  private stopDholLoop() {
    if (this.dholTimer !== null) {
      clearInterval(this.dholTimer);
      this.dholTimer = null;
    }
  }

  public stopSpeech() {
    if (this.activeAudioEl) {
      this.activeAudioEl.pause();
      this.activeAudioEl = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  /**
   * Speaks authentic Marathi dialogue using cached server Gemini TTS when available,
   * and gracefully falls back to browser SpeechSynthesis (mr-IN / hi-IN).
   */
  public async speakMarathi(
    marathiText: string,
    options?: {
      voice?: 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Zephyr';
      style?: string;
      pitch?: number;
      rate?: number;
      priority?: boolean;
    }
  ) {
    if (this.muted || !this.voicesEnabled || !marathiText.trim()) return;
    const now = Date.now();
    if (!options?.priority && now - this.lastVoiceTime < 4200) return;
    this.lastVoiceTime = now;

    const voice = options?.voice ?? 'Puck';
    const style =
      options?.style ?? 'Warm, authentic everyday Maharashtrian speaker from Jalgaon street market';
    const cacheKey = `${voice}::${marathiText}`;

    // Try cached audio URL first
    const cachedUrl = this.ttsAudioCache.get(cacheKey);
    if (cachedUrl) {
      this.playAudioDataUrl(cachedUrl);
      return;
    }

    // Try server Gemini TTS if configured
    if (this.serverTtsAvailable) {
      try {
        const res = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: marathiText, voice, style }),
        });
        if (res.ok) {
          const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
          if (data.audioBase64) {
            const url = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
            this.ttsAudioCache.set(cacheKey, url);
            this.playAudioDataUrl(url);
            return;
          }
        }
      } catch {
        // Fall through to Web Speech API
      }
    }

    this.speakWithBrowserSynthesis(marathiText, options?.pitch ?? 1.0, options?.rate ?? 0.96);
  }

  private playAudioDataUrl(url: string) {
    if (this.muted || !this.voicesEnabled) return;
    this.stopSpeech();
    const audio = new Audio(url);
    audio.volume = 0.85;
    this.activeAudioEl = audio;
    audio.play().catch(() => {
      this.activeAudioEl = null;
    });
  }

  private speakWithBrowserSynthesis(text: string, pitch: number, rate: number) {
    if (!('speechSynthesis' in window) || this.muted || !this.voicesEnabled) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const mrVoice =
        voices.find((v) => v.lang.toLowerCase().startsWith('mr')) ||
        voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
        voices.find((v) => v.lang.toLowerCase().includes('in')) ||
        null;
      if (mrVoice) {
        utter.voice = mrVoice;
        utter.lang = mrVoice.lang;
      } else {
        utter.lang = 'mr-IN';
      }
      utter.pitch = pitch;
      utter.rate = rate;
      utter.volume = 0.85;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore synthesis errors in restricted sandboxes
    }
  }

  public dispose() {
    this.stopDholLoop();
    if (this.radioTimer !== null) {
      clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    this.stopSpeech();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
