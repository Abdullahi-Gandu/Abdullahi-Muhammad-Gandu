import { SirenProfile } from '../types/dispatch';

/**
 * SCADA Audio Synthesizer for FutureX 132/33/11kV Substation Dispatch Console
 * Uses Web Audio API to synthesize distinct siren sounds for each fault/inconvenience condition.
 */

export const SIREN_PROFILE_META: Record<
  SirenProfile,
  { label: string; shortLabel: string; description: string }
> = {
  TRIPPING: {
    label: 'Line Trip Klaxon (50/51)',
    shortLabel: 'Line Trip',
    description: 'Rapid triple staccato breaker-trip relay klaxon',
  },
  EARTH_FAULT: {
    label: 'Earth Fault 51N Alternating Horn',
    shortLabel: 'Earth Fault',
    description: 'Urgent alternating low/high ground-fault utility siren',
  },
  THUNDER_LIGHTNING: {
    label: 'Thunder & Lightning Surge Alarm',
    shortLabel: 'Lightning',
    description: 'Atmospheric thunder rumble with high-voltage arrester crackle',
  },
  OVER_VOLTAGE: {
    label: 'Over-Voltage Ascending Siren',
    shortLabel: 'Over-Voltage',
    description: 'Sharp ascending pitch sweep warning of dielectric over-voltage',
  },
  LOW_VOLTAGE: {
    label: 'Low-Voltage Sag Drone',
    shortLabel: 'Low-Voltage',
    description: 'Descending brownout sag alarm indicating voltage collapse',
  },
  OVER_CURRENT: {
    label: 'Over-Current Thermal Pulse',
    shortLabel: 'Over-Current',
    description: 'Fast urgent quadruple pulse for conductor thermal overload',
  },
  LOW_CURRENT: {
    label: 'Low-Current Open Line Ping',
    shortLabel: 'Low-Current',
    description: 'Hollow double sonar tone for abnormally low feeder draw',
  },
  TRANSFORMER_FAULT: {
    label: 'Transformer Buchholz / Thermal Horn',
    shortLabel: 'Tx Fault',
    description: 'Deep dual-tone industrial horn for transformer overheat or fault',
  },
  FREQUENCY_DRIFT: {
    label: 'Grid Frequency Warble Siren',
    shortLabel: 'Freq Drift',
    description: 'Oscillating frequency warble indicating grid generation mismatch',
  },
  AUX_FAULT: {
    label: 'SF6 Gas / DC Battery Aux Beep',
    shortLabel: 'Aux SF6/DC',
    description: 'Crisp triple telemetry chirp for switchgear gas or DC battery fault',
  },
  CRITICAL: {
    label: 'Station Emergency Wail',
    shortLabel: 'Emergency',
    description: 'General substation critical emergency sawtooth wail',
  },
};

export function inferSirenProfile(text: string): SirenProfile {
  const t = text.toLowerCase();
  if (t.includes('lightning') || t.includes('thunder') || t.includes('storm') || t.includes('flashover')) {
    return 'THUNDER_LIGHTNING';
  }
  if (t.includes('earth') || t.includes('51n') || t.includes('ground')) {
    return 'EARTH_FAULT';
  }
  if (t.includes('transformer') || t.includes('winding') || t.includes('buchholz') || t.includes('overheat') || t.includes('tx')) {
    return 'TRANSFORMER_FAULT';
  }
  if (t.includes('over-voltage') || t.includes('over voltage') || t.includes('high voltage')) {
    return 'OVER_VOLTAGE';
  }
  if (t.includes('low-voltage') || t.includes('low voltage') || t.includes('under-voltage') || t.includes('brownout')) {
    return 'LOW_VOLTAGE';
  }
  if (t.includes('over-current') || t.includes('over current') || t.includes('overload') || t.includes('surge')) {
    return 'OVER_CURRENT';
  }
  if (t.includes('low-current') || t.includes('low current') || t.includes('lateral break')) {
    return 'LOW_CURRENT';
  }
  if (t.includes('freq') || t.includes('ufls') || t.includes('hz')) {
    return 'FREQUENCY_DRIFT';
  }
  if (t.includes('sf6') || t.includes('battery') || t.includes('dc')) {
    return 'AUX_FAULT';
  }
  if (t.includes('trip') || t.includes('outage') || t.includes('shed')) {
    return 'TRIPPING';
  }
  return 'CRITICAL';
}

class DispatchAudioEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private activeSirenOsc: OscillatorNode | null = null;
  private activeSirenGain: GainNode | null = null;
  private sirenIntervalId: number | null = null;
  private activeSirenProfile: SirenProfile = 'CRITICAL';

  constructor() {
    const savedMute = localStorage.getItem('gridpulse_sound_muted');
    if (savedMute !== null) {
      this.isMuted = savedMute === 'true';
    }
  }

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setMuted(muted: boolean): boolean {
    this.isMuted = muted;
    localStorage.setItem('gridpulse_sound_muted', muted ? 'true' : 'false');
    if (muted) {
      this.stopContinuousSiren();
    }
    return this.isMuted;
  }

  public toggleMute(): boolean {
    return this.setMuted(!this.isMuted);
  }

  public getActiveSirenProfile(): SirenProfile {
    return this.activeSirenProfile;
  }

  public setActiveSirenProfile(profile: SirenProfile) {
    this.activeSirenProfile = profile;
  }

  /**
   * High-voltage Breaker Trip/Close mechanical clack
   */
  public playBreakerSound(action: 'TRIP' | 'CLOSE') {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = action === 'TRIP' ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(action === 'TRIP' ? 120 : 180, this.ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(30, this.ctx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + 0.16);
    } catch {
      // Audio playback errors silently handled
    }
  }

  /**
   * Play distinct synthesized siren signature matching the fault / condition type
   */
  public playSirenProfile(profile: SirenProfile, forcePlay = false) {
    if (this.isMuted && !forcePlay) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const ctx = this.ctx;
      const now = ctx.currentTime;

      const playTone = (
        start: number,
        duration: number,
        type: OscillatorType,
        freqStart: number,
        freqEnd?: number,
        volume = 0.28
      ) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freqStart, start);
        if (freqEnd !== undefined && freqEnd !== freqStart) {
          osc.frequency.linearRampToValueAtTime(freqEnd, start + duration);
        }
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(volume, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration + 0.02);
      };

      switch (profile) {
        case 'TRIPPING': {
          // Rapid 3-burst breaker trip relay klaxon
          playTone(now, 0.14, 'square', 1080, 960, 0.24);
          playTone(now + 0.17, 0.14, 'square', 1080, 960, 0.24);
          playTone(now + 0.34, 0.22, 'sawtooth', 760, 620, 0.28);
          break;
        }
        case 'EARTH_FAULT': {
          // Urgent alternating low-high 51N ground fault horn
          playTone(now, 0.2, 'sawtooth', 440, 440, 0.28);
          playTone(now + 0.21, 0.2, 'sawtooth', 880, 880, 0.26);
          playTone(now + 0.42, 0.2, 'sawtooth', 440, 440, 0.28);
          break;
        }
        case 'THUNDER_LIGHTNING': {
          // Sharp lightning crackle + low filtered thunder rumble
          playTone(now, 0.09, 'sawtooth', 1850, 420, 0.32);
          playTone(now + 0.06, 0.08, 'square', 1400, 320, 0.2);

          const bufferSize = Math.floor(ctx.sampleRate * 0.65);
          const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.25));
          }
          const noise = ctx.createBufferSource();
          noise.buffer = buffer;

          const filter = ctx.createBiquadFilter();
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(320, now + 0.08);
          filter.frequency.exponentialRampToValueAtTime(90, now + 0.7);

          const gain = ctx.createGain();
          gain.gain.setValueAtTime(0.45, now + 0.08);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.72);

          noise.connect(filter);
          filter.connect(gain);
          gain.connect(ctx.destination);
          noise.start(now + 0.08);
          break;
        }
        case 'OVER_VOLTAGE': {
          // Rising ascending high-voltage sweep
          playTone(now, 0.28, 'sawtooth', 520, 1340, 0.28);
          playTone(now + 0.32, 0.28, 'sawtooth', 620, 1480, 0.28);
          break;
        }
        case 'LOW_VOLTAGE': {
          // Descending brownout sag drone
          playTone(now, 0.32, 'triangle', 680, 240, 0.32);
          playTone(now + 0.35, 0.3, 'sawtooth', 460, 190, 0.24);
          break;
        }
        case 'OVER_CURRENT': {
          // Urgent quadruple rapid thermal pulse
          for (let i = 0; i < 4; i++) {
            playTone(now + i * 0.14, 0.1, 'sawtooth', 980, 920, 0.26);
          }
          break;
        }
        case 'LOW_CURRENT': {
          // Hollow open-circuit double sonar ping
          playTone(now, 0.2, 'sine', 520, 500, 0.28);
          playTone(now + 0.26, 0.24, 'sine', 390, 370, 0.25);
          break;
        }
        case 'TRANSFORMER_FAULT': {
          // Deep dual-tone industrial Buchholz / thermal horn
          playTone(now, 0.55, 'sawtooth', 196, 188, 0.28);
          playTone(now, 0.55, 'triangle', 294, 286, 0.26);
          break;
        }
        case 'FREQUENCY_DRIFT': {
          // LFO-warbled grid oscillation tone
          const osc = ctx.createOscillator();
          const lfo = ctx.createOscillator();
          const lfoGain = ctx.createGain();
          const gain = ctx.createGain();

          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(600, now);

          lfo.type = 'sine';
          lfo.frequency.setValueAtTime(9, now);
          lfoGain.gain.setValueAtTime(110, now);

          lfo.connect(lfoGain);
          lfoGain.connect(osc.frequency);

          gain.gain.setValueAtTime(0.26, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

          osc.connect(gain);
          gain.connect(ctx.destination);

          lfo.start(now);
          osc.start(now);
          lfo.stop(now + 0.6);
          osc.stop(now + 0.6);
          break;
        }
        case 'AUX_FAULT': {
          // Crisp SF6 / DC auxiliary triple telemetry chirp
          playTone(now, 0.09, 'sine', 1320, 1320, 0.22);
          playTone(now + 0.13, 0.09, 'sine', 1046, 1046, 0.22);
          playTone(now + 0.26, 0.12, 'sine', 1320, 1320, 0.24);
          break;
        }
        case 'CRITICAL':
        default: {
          // Classic substation two-phase wail
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(950, now);
          osc.frequency.linearRampToValueAtTime(750, now + 0.18);
          osc.frequency.linearRampToValueAtTime(950, now + 0.36);

          gain.gain.setValueAtTime(0.32, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.42);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now);
          osc.stop(now + 0.44);
          break;
        }
      }
    } catch {
      // Audio errors silently handled
    }
  }

  /**
   * Warning alert chime (adapts to warning profile when specified)
   */
  public playWarningChime(profile?: SirenProfile) {
    if (profile) {
      this.playSirenProfile(profile);
      return;
    }
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const playBeep = (startTime: number, freq: number) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startTime);
        gain.gain.setValueAtTime(0.25, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.12);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + 0.13);
      };

      playBeep(now, 880);
      playBeep(now + 0.18, 880);
    } catch {
      // Audio playback errors handled
    }
  }

  public playWarningProfile(profile: SirenProfile) {
    this.playSirenProfile(profile);
  }

  /**
   * Play single Critical SCADA alarm pulse (optionally matching fault profile)
   */
  public playCriticalAlarmPulse(profile: SirenProfile = 'CRITICAL') {
    this.playSirenProfile(profile);
  }

  /**
   * Start looping emergency siren for unacknowledged critical emergencies,
   * adapting dynamically to the active fault's SirenProfile.
   */
  public startContinuousSiren(profile?: SirenProfile) {
    if (profile) {
      this.activeSirenProfile = profile;
    }
    if (this.isMuted || this.sirenIntervalId !== null) return;
    this.playSirenProfile(this.activeSirenProfile);
    this.sirenIntervalId = window.setInterval(() => {
      if (this.isMuted) {
        this.stopContinuousSiren();
        return;
      }
      this.playSirenProfile(this.activeSirenProfile);
    }, 950);
  }

  public stopContinuousSiren() {
    if (this.sirenIntervalId !== null) {
      clearInterval(this.sirenIntervalId);
      this.sirenIntervalId = null;
    }
    if (this.activeSirenOsc) {
      try {
        this.activeSirenOsc.stop();
        this.activeSirenOsc.disconnect();
      } catch {
        // Ignored
      }
      this.activeSirenOsc = null;
      this.activeSirenGain = null;
    }
  }

  /**
   * Soft acknowledgment blip
   */
  public playAckChime() {
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.08); // E5

      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + 0.22);
    } catch {
      // Silent
    }
  }

  /**
   * System Restoration Chime: Ascending major arpeggio confirming full normal operation
   */
  public playRestorationChime() {
    this.stopContinuousSiren();
    if (this.isMuted) return;
    try {
      this.initCtx();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;

      const notes = [261.63, 329.63, 392.0, 523.25]; // C4, E4, G4, C5
      notes.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const start = now + idx * 0.12;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.25, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

        osc.connect(gain);
        gain.connect(this.ctx.destination);

        osc.start(start);
        osc.stop(start + 0.24);
      });
    } catch {
      // Silent
    }
  }
}

export const dispatchAudio = new DispatchAudioEngine();
