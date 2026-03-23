/* ════════════════════════════════════════════════════════
   audio.js – Web Audio API Engine + Beat-Detection
   ════════════════════════════════════════════════════════ */

'use strict';

class AudioEngine {
  constructor() {
    this.ctx        = null;   // AudioContext
    this.source     = null;   // AudioBufferSourceNode
    this.analyser   = null;   // AnalyserNode
    this.gainNode   = null;
    this.buffer     = null;

    this.fftSize    = 2048;
    this.freqData   = null;   // Uint8Array – raw FFT bins
    this.timeData   = null;   // Uint8Array – waveform

    this.startTime  = 0;
    this.pauseOffset= 0;
    this.isPlaying  = false;
    this.duration   = 0;

    // Beat detection state
    this._beatHistory   = new Float32Array(60).fill(0);  // ~1s of history
    this._beatHistIdx   = 0;
    this._lastBeatTime  = 0;
    this._beatCooldown  = 0.12; // minimum seconds between registered beats

    // Public analysis snapshot (updated every frame)
    this.analysis = {
      volume:   0,   // 0–1 RMS
      bass:     0,   // 0–1 (20–200 Hz)
      mid:      0,   // 0–1 (200–2000 Hz)
      treble:   0,   // 0–1 (2000–12000 Hz)
      beat:     false,
      beatStrength: 0,
      waveform: null,
      spectrum: null,
    };
  }

  /* ── Initialisierung ─────────────────────────────────── */
  async load(arrayBuffer, filename) {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    this.buffer   = await this.ctx.decodeAudioData(arrayBuffer);
    this.duration = this.buffer.duration;

    this.analyser           = this.ctx.createAnalyser();
    this.analyser.fftSize   = this.fftSize;
    this.analyser.smoothingTimeConstant = 0.78;

    this.gainNode = this.ctx.createGain();
    this.gainNode.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    const N = this.analyser.frequencyBinCount;
    this.freqData = new Uint8Array(N);
    this.timeData = new Uint8Array(N);

    this.analysis.waveform = this.timeData;
    this.analysis.spectrum = this.freqData;

    this.pauseOffset = 0;
    this.isPlaying   = false;
  }

  play() {
    if (!this.buffer || this.isPlaying) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    this.source        = this.ctx.createBufferSource();
    this.source.buffer = this.buffer;
    this.source.connect(this.gainNode);
    this.source.start(0, this.pauseOffset);

    this.startTime = this.ctx.currentTime - this.pauseOffset;
    this.isPlaying = true;

    this.source.onended = () => {
      if (this.isPlaying) {
        this.isPlaying   = false;
        this.pauseOffset = 0;
      }
    };
  }

  pause() {
    if (!this.isPlaying) return;
    this.pauseOffset = this.ctx.currentTime - this.startTime;
    this.source.stop();
    this.isPlaying = false;
  }

  toggle() {
    this.isPlaying ? this.pause() : this.play();
  }

  seek(ratio) {
    const t = ratio * this.duration;
    if (this.isPlaying) { this.pause(); this.pauseOffset = t; this.play(); }
    else                { this.pauseOffset = t; }
  }

  get currentTime() {
    if (!this.ctx) return 0;
    return this.isPlaying
      ? this.ctx.currentTime - this.startTime
      : this.pauseOffset;
  }

  /* ── Analyse-Update (pro Frame aufrufen) ─────────────── */
  update() {
    if (!this.analyser) return;

    this.analyser.getByteFrequencyData(this.freqData);
    this.analyser.getByteTimeDomainData(this.timeData);

    const N         = this.freqData.length;
    const nyquist   = this.ctx.sampleRate / 2;
    const binHz     = nyquist / N;

    // RMS volume (waveform)
    let rmsSum = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const s = (this.timeData[i] - 128) / 128;
      rmsSum += s * s;
    }
    this.analysis.volume = Math.sqrt(rmsSum / this.timeData.length);

    // Band energies (normalized 0–1)
    this.analysis.bass   = this._bandEnergy(20,   200,  binHz, N) / 255;
    this.analysis.mid    = this._bandEnergy(200,  2000, binHz, N) / 255;
    this.analysis.treble = this._bandEnergy(2000, 12000,binHz, N) / 255;

    // Beat detection using bass energy vs. historical average
    const bassRaw = this._bandEnergy(20, 200, binHz, N);
    this._beatHistory[this._beatHistIdx % 60] = bassRaw;
    this._beatHistIdx++;

    const avg = this._beatHistory.reduce((a, b) => a + b, 0) / 60;
    const now = this.ctx ? this.ctx.currentTime : 0;
    const beatStrength = avg > 0 ? bassRaw / avg : 0;

    const isBeat = beatStrength > 1.45
                && bassRaw > 80
                && (now - this._lastBeatTime) > this._beatCooldown;

    if (isBeat) this._lastBeatTime = now;

    this.analysis.beat        = isBeat;
    this.analysis.beatStrength= Math.min(beatStrength, 3);
  }

  /* ── Hilfsmethoden ───────────────────────────────────── */
  _bandEnergy(freqLow, freqHigh, binHz, N) {
    const lo = Math.max(0,   Math.floor(freqLow  / binHz));
    const hi = Math.min(N-1, Math.ceil (freqHigh / binHz));
    let sum = 0, count = 0;
    for (let i = lo; i <= hi; i++) { sum += this.freqData[i]; count++; }
    return count > 0 ? sum / count : 0;
  }
}
