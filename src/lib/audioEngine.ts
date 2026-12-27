// Unified music engine supporting both real-time streaming previews (HTML5 Audio)
// and built-in Web Audio API looping melodies for offline / showcase tracks.

import { getCachedPreviewUrl, lookupSongPreviewUrl } from './musicSearch';

type TrackListener = (trackId: string | null) => void;

const TRACK_NOTES: Record<string, { notes: number[]; wave: OscillatorType; tempoMs: number; bass?: number; percussion?: boolean }> = {
  'vrindavan-bansuri': {
    notes: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 440.0],
    wave: 'sine',
    tempoMs: 420,
    bass: 130.81,
  },
  'yamuna-dusk': {
    notes: [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 349.23],
    wave: 'triangle',
    tempoMs: 480,
    bass: 110.0,
    percussion: true,
  },
  'morning-aarti': {
    notes: [587.33, 739.99, 880.0, 739.99, 659.25, 880.0, 783.99, 587.33],
    wave: 'sine',
    tempoMs: 520,
    bass: 146.83,
  },
  'jaipur-sunset': {
    notes: [392.0, 493.88, 587.33, 659.25, 587.33, 493.88, 440.0, 587.33],
    wave: 'triangle',
    tempoMs: 360,
    bass: 196.0,
    percussion: true,
  },
  'mumbai-midnight': {
    notes: [220.0, 261.63, 329.63, 392.0, 329.63, 261.63, 246.94, 329.63],
    wave: 'sawtooth',
    tempoMs: 280,
    bass: 110.0,
    percussion: true,
  },
  'radhe-rhythm': {
    notes: [523.25, 659.25, 783.99, 1046.5, 783.99, 659.25, 587.33, 783.99],
    wave: 'triangle',
    tempoMs: 260,
    bass: 130.81,
    percussion: true,
  },
};

class MusicEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private activeTrackId: string | null = null;
  private step = 0;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private playRequestSeq = 0;
  private listeners: Set<TrackListener> = new Set();

  subscribe(listener: TrackListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    this.listeners.forEach((fn) => fn(this.activeTrackId));
  }

  getActiveTrack(): string | null {
    return this.activeTrackId;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private triggerBeat(ctx: AudioContext, strong: boolean) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;
    osc.frequency.setValueAtTime(strong ? 120 : 88, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.09);
    gain.gain.setValueAtTime(strong ? 0.1 : 0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  private playSynth(trackId: string) {
    const cfg = TRACK_NOTES[trackId] ?? TRACK_NOTES['vrindavan-bansuri'];
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.activeTrackId = trackId;
    this.step = 0;

    if (cfg.bass) {
      const dOsc = ctx.createOscillator();
      const dGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 340;
      dOsc.type = 'sine';
      dOsc.frequency.value = cfg.bass;
      dGain.gain.value = 0.032;
      dOsc.connect(filter);
      filter.connect(dGain);
      dGain.connect(ctx.destination);
      dOsc.start();
      this.droneOsc = dOsc;
      this.droneGain = dGain;
    }

    const tick = () => {
      if (!this.ctx || !this.activeTrackId) return;
      const now = this.ctx.currentTime;
      const freq = cfg.notes[this.step % cfg.notes.length];
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = cfg.wave === 'sawtooth' ? 920 : 1800;

      osc.type = cfg.wave;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(cfg.wave === 'sawtooth' ? 0.045 : 0.075, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + (cfg.tempoMs / 1000) * 0.92);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + cfg.tempoMs / 1000);

      if (cfg.percussion && this.step % 2 === 0) {
        this.triggerBeat(this.ctx, this.step % 4 === 0);
      }
      this.step += 1;
    };

    tick();
    this.timer = window.setInterval(tick, cfg.tempoMs);
    this.emit();
  }

  private playStream(trackId: string, url: string, reqSeq: number) {
    if (reqSeq !== this.playRequestSeq) return;
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = 0.85;
    audio.preload = 'auto';
    this.audioEl = audio;
    this.activeTrackId = trackId;
    this.emit();

    audio.play().catch(() => {
      if (this.playRequestSeq !== reqSeq) return;
      // If stream playback fails (e.g. network or autoplay policy), cleanly stop or fallback
      if (this.audioEl === audio) {
        this.audioEl = null;
        this.activeTrackId = null;
        this.emit();
      }
    });
  }

  play(trackId: string, previewUrl?: string) {
    if (this.activeTrackId === trackId) return;
    this.stop();
    const reqSeq = ++this.playRequestSeq;

    const directUrl =
      (previewUrl && previewUrl.startsWith('https://') ? previewUrl : null) ||
      getCachedPreviewUrl(trackId);

    if (directUrl) {
      this.playStream(trackId, directUrl, reqSeq);
      return;
    }

    if (trackId.startsWith('itunes_')) {
      this.activeTrackId = trackId;
      this.emit();
      lookupSongPreviewUrl(trackId).then((resolved) => {
        if (reqSeq !== this.playRequestSeq) return;
        if (resolved) {
          this.playStream(trackId, resolved, reqSeq);
        } else {
          this.playSynth('vrindavan-bansuri');
        }
      });
      return;
    }

    this.playSynth(trackId);
  }

  toggle(trackId: string, previewUrl?: string) {
    if (this.activeTrackId === trackId) {
      this.stop();
    } else {
      this.play(trackId, previewUrl);
    }
  }

  stop() {
    this.playRequestSeq += 1;
    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.src = '';
      } catch {
        // ignore audio cleanup errors
      }
      this.audioEl = null;
    }
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.droneOsc) {
      try {
        this.droneOsc.stop();
      } catch {
        // already stopped
      }
      this.droneOsc.disconnect();
      this.droneOsc = null;
    }
    if (this.droneGain) {
      this.droneGain.disconnect();
      this.droneGain = null;
    }
    if (this.activeTrackId !== null) {
      this.activeTrackId = null;
      this.emit();
    }
  }
}

export const musicEngine = new MusicEngine();
