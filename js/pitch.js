/**
 * pitch.js
 * Professional pitch detection using autocorrelation
 */

import { CONFIG } from './config.js';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function freqToNote(freq) {
    const midi = 12 * Math.log2(freq / 440) + 69;
    const rounded = Math.round(midi);
    const cents = Math.round((midi - rounded) * 100);
    const note = NOTE_NAMES[((rounded % 12) + 12) % 12];
    const octave = Math.floor(rounded / 12) - 1;
    return { note, octave, cents };
}

export function autoCorrelate(buffer, sampleRate) {
    const SIZE = buffer.length;

    let rms = 0;
    for (let i = 0; i < SIZE; i++) rms += buffer[i] * buffer[i];
    rms = Math.sqrt(rms / SIZE);
    if (rms < CONFIG.AUDIO.SILENCE_THRESHOLD) return -1;

    const THRES = 0.2;
    let r1 = 0, r2 = SIZE - 1;
    for (let i = 0; i < SIZE / 2; i++) {
        if (Math.abs(buffer[i]) < THRES) { r1 = i; break; }
    }
    for (let i = 1; i < SIZE / 2; i++) {
        if (Math.abs(buffer[SIZE - i]) < THRES) { r2 = SIZE - i; break; }
    }
    const trimmed = buffer.slice(r1, r2);
    const LEN = trimmed.length;

    const corr = new Float32Array(LEN);
    for (let lag = 0; lag < LEN; lag++) {
        for (let j = 0; j < LEN - lag; j++) {
            corr[lag] += trimmed[j] * trimmed[j + lag];
        }
    }

    let d = 0;
    while (d < LEN - 1 && corr[d] > corr[d + 1]) d++;

    let maxVal = -Infinity, maxPos = d;
    for (let i = d; i < LEN; i++) {
        if (corr[i] > maxVal) { maxVal = corr[i]; maxPos = i; }
    }

    const T0 = maxPos;
    const freq = sampleRate / T0;

    if (freq < CONFIG.AUDIO.MIN_PITCH_HZ || freq > CONFIG.AUDIO.MAX_PITCH_HZ) return -1;
    return freq;
}

export class PitchDetector {
    constructor(analyserNode, sampleRate) {
        this.analyser = analyserNode;
        this.sampleRate = sampleRate;
        this.buffer = new Float32Array(analyserNode.fftSize);
        this._running = false;
        this._callbacks = [];
        this._intervalId = null;
    }

    onPitch(cb) { 
        this._callbacks.push(cb); 
        return this; 
    }

    start() {
        if (this._running) return;
        this._running = true;
        this._intervalId = setInterval(() => this._tick(), CONFIG.AUDIO.PITCH_SAMPLE_INTERVAL_MS);
    }

    stop() {
        this._running = false;
        clearInterval(this._intervalId);
        this._callbacks.forEach(cb => cb(null));
    }

    _tick() {
        this.analyser.getFloatTimeDomainData(this.buffer);
        const freq = autoCorrelate(this.buffer, this.sampleRate);
        const result = freq > 0 ? { freq, ...freqToNote(freq) } : null;
        this._callbacks.forEach(cb => cb(result));
    }
}