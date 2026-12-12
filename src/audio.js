/**
 * Procedural Web Audio synthesizer for gentle music-box chimes,
 * snow-shake shimmer, and optional ambient winter lullaby.
 * Zero external audio files required.
 */

class CozySoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmPlaying = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  _ensureCtx() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  _playBellNote(freq, startTime, duration = 1.4, volume = 0.09) {
    const ctx = this.ctx;
    if (!ctx) return;

    const osc = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const gain = ctx.createGain();
    const hGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.exponentialRampToValueAtTime(volume, startTime + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    hGain.gain.setValueAtTime(0.0001, startTime);
    hGain.gain.exponentialRampToValueAtTime(volume * 0.25, startTime + 0.012);
    hGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.45);

    osc.connect(gain);
    harmonic.connect(hGain);
    hGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    harmonic.start(startTime);
    osc.stop(startTime + duration + 0.05);
    harmonic.stop(startTime + duration + 0.05);
  }

  playBlindBoxOpen(isSecret = false) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (isSecret) {
      this.playSecretCeremony();
      return;
    }
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this._playBellNote(f, now + i * 0.095, 1.5, 0.08);
    });
  }

  playSecretCeremony() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Warm resonant foundation chord (C4 + G4)
    this._playBellNote(261.63, now, 3.4, 0.075);
    this._playBellNote(392.00, now + 0.06, 3.2, 0.065);
    // Ascending magical crystal-harp glissando waterfall for the meteor shower!
    const gliss = [523.25, 587.33, 659.25, 783.99, 987.77, 1046.50, 1174.66, 1318.51, 1567.98, 2093.00];
    gliss.forEach((f, i) => {
      this._playBellNote(f, now + 0.10 + i * 0.085, 2.3, 0.072);
    });
    // Sparkling high resolution chime right as the SECRET card blooms open (~1.35s)
    this._playBellNote(1567.98, now + 1.32, 2.6, 0.085);
    this._playBellNote(2093.00, now + 1.40, 2.8, 0.08);
  }

  playWishHang() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [587.33, 739.99, 880.0, 1174.66, 1479.98];
    notes.forEach((f, i) => {
      this._playBellNote(f, now + i * 0.08, 1.8, 0.075);
    });
  }

  playStarClick() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    this._playBellNote(987.77, now, 1.1, 0.065);
    this._playBellNote(1318.51, now + 0.09, 1.3, 0.06);
  }

  playShake() {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Gentle magical crystal shimmer
    const shimmerNotes = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];
    for (let i = 0; i < 8; i++) {
      const f = shimmerNotes[Math.floor(Math.random() * shimmerNotes.length)];
      this._playBellNote(f, now + i * 0.065 + Math.random() * 0.03, 0.9, 0.035);
    }

    // Soft filtered noise snow whoosh
    const bufferSize = Math.floor(ctx.sampleRate * 0.7);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.35;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(2800, now + 0.35);
    filter.frequency.exponentialRampToValueAtTime(800, now + 0.7);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.05, now + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  toggleBgm() {
    if (this.bgmPlaying) {
      this.stopBgm();
      return false;
    }
    this.muted = false;
    const ctx = this._ensureCtx();
    if (!ctx) return false;
    this.bgmPlaying = true;
    this.bgmStep = 0;

    // Gentle cozy winter music-box melody (Silent Night / winter waltz motif in C major)
    const melody = [
      392.00, 440.00, 392.00, 329.63,
      392.00, 440.00, 392.00, 329.63,
      587.33, 587.33, 493.88, 0,
      523.25, 523.25, 392.00, 0,
      440.00, 440.00, 523.25, 493.88,
      440.00, 392.00, 440.00, 392.00,
      329.63, 0, 587.33, 587.33,
      659.25, 587.33, 493.88, 523.25,
    ];
    const bass = [
      261.63, 0, 0, 0,
      261.63, 0, 0, 0,
      196.00, 0, 0, 0,
      261.63, 0, 0, 0,
      174.61, 0, 0, 0,
      261.63, 0, 0, 0,
      261.63, 0, 196.00, 0,
      196.00, 0, 261.63, 0,
    ];

    const tick = () => {
      if (!this.bgmPlaying || this.muted) return;
      const c = this._ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const idx = this.bgmStep % melody.length;
      if (melody[idx] > 0) {
        this._playBellNote(melody[idx] * 2, now, 1.6, 0.042);
      }
      if (bass[idx] > 0) {
        this._playBellNote(bass[idx], now, 2.2, 0.03);
      }
      this.bgmStep++;
    };

    tick();
    this.bgmTimer = window.setInterval(tick, 580);
    return true;
  }

  stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopBgm();
    }
  }
}

export const soundEngine = new CozySoundEngine();
