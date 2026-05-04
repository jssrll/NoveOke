/**
 * effects.js
 * Professional audio DSP effects
 */

import { CONFIG } from './config.js';

// Helper functions
function createImpulse(ctx, duration = 2.5, decay = 2.5) {
    const sr = ctx.sampleRate;
    const length = sr * duration;
    const impulse = ctx.createBuffer(2, length, sr);
    for (let ch = 0; ch < 2; ch++) {
        const data = impulse.getChannelData(ch);
        for (let i = 0; i < length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, decay);
        }
    }
    return impulse;
}

function makeDistortionCurve(amount) {
    const k = typeof amount === 'number' ? amount : 50;
    const n = 256;
    const curve = new Float32Array(n);
    const deg = Math.PI / 180;
    for (let i = 0; i < n; i++) {
        const x = (i * 2) / n - 1;
        curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
    }
    return curve;
}

class BaseEffect {
    constructor(ctx) {
        this.ctx = ctx;
        this.enabled = true;
    }

    connect(dest) {
        const target = dest.input ?? dest;
        this.output.connect(target);
        return dest;
    }

    disconnect() { this.output.disconnect(); }

    setEnabled(val) {
        this.enabled = Boolean(val);
        this._apply();
    }

    _apply() {}
}

export class GainEffect extends BaseEffect {
    constructor(ctx, initValue = 1.0) {
        super(ctx);
        this.gainNode = ctx.createGain();
        this.gainNode.gain.value = initValue;
        this.input = this.gainNode;
        this.output = this.gainNode;
    }

    setGain(value) { 
        this.gainNode.gain.setTargetAtTime(value, this.ctx.currentTime, 0.01); 
    }
}

export class ReverbEffect extends BaseEffect {
    constructor(ctx, opts = {}) {
        super(ctx);
        const { wet = 0.25, decay = 2.5 } = { ...CONFIG.EFFECTS.reverb, ...opts };

        this.input = ctx.createGain();
        this.output = ctx.createGain();
        this.dryGain = ctx.createGain();
        this.wetGain = ctx.createGain();
        this.convolver = ctx.createConvolver();

        this.convolver.buffer = createImpulse(ctx, 2.5, decay);
        this.wetGain.gain.value = wet;
        this.dryGain.gain.value = 1 - wet;

        this.input.connect(this.dryGain);
        this.input.connect(this.convolver);
        this.convolver.connect(this.wetGain);
        this.dryGain.connect(this.output);
        this.wetGain.connect(this.output);
    }

    setWet(v) { 
        this.wetGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01); 
    }
    
    setDecay(d) { 
        this.convolver.buffer = createImpulse(this.ctx, 2.5, d); 
    }
}

export class DelayEffect extends BaseEffect {
    constructor(ctx, opts = {}) {
        super(ctx);
        const { time = 0.35, feedback = 0.4, wet = 0.3 } = { ...CONFIG.EFFECTS.delay, ...opts };

        this.input = ctx.createGain();
        this.output = ctx.createGain();
        this.delay = ctx.createDelay(5.0);
        this.feedback = ctx.createGain();
        this.wetGain = ctx.createGain();
        this.dryGain = ctx.createGain();

        this.delay.delayTime.value = time;
        this.feedback.gain.value = feedback;
        this.wetGain.gain.value = wet;
        this.dryGain.gain.value = 1 - wet;

        this.input.connect(this.dryGain);
        this.input.connect(this.delay);
        this.delay.connect(this.feedback);
        this.delay.connect(this.wetGain);
        this.feedback.connect(this.delay);
        this.dryGain.connect(this.output);
        this.wetGain.connect(this.output);
    }

    setTime(t) { this.delay.delayTime.setTargetAtTime(t, this.ctx.currentTime, 0.01); }
    setFeedback(f) { this.feedback.gain.setTargetAtTime(f, this.ctx.currentTime, 0.01); }
    setWet(w) {
        this.wetGain.gain.setTargetAtTime(w, this.ctx.currentTime, 0.01);
        this.dryGain.gain.setTargetAtTime(1 - w, this.ctx.currentTime, 0.01);
    }
}

export class ChorusEffect extends BaseEffect {
    constructor(ctx, opts = {}) {
        super(ctx);
        const { rate = 1.5, depth = 0.007, wet = 0.4 } = { ...CONFIG.EFFECTS.chorus, ...opts };

        this.input = ctx.createGain();
        this.output = ctx.createGain();
        this.delay = ctx.createDelay(0.1);
        this.lfo = ctx.createOscillator();
        this.lfoGain = ctx.createGain();
        this.wetGain = ctx.createGain();
        this.dryGain = ctx.createGain();

        this.delay.delayTime.value = 0.025;
        this.lfo.type = 'sine';
        this.lfo.frequency.value = rate;
        this.lfoGain.gain.value = depth;
        this.wetGain.gain.value = wet;
        this.dryGain.gain.value = 1 - wet;

        this.lfo.connect(this.lfoGain);
        this.lfoGain.connect(this.delay.delayTime);
        this.input.connect(this.dryGain);
        this.input.connect(this.delay);
        this.delay.connect(this.wetGain);
        this.dryGain.connect(this.output);
        this.wetGain.connect(this.output);
        this.lfo.start();
    }

    setRate(r) { this.lfo.frequency.setTargetAtTime(r, this.ctx.currentTime, 0.01); }
    setDepth(d) { this.lfoGain.gain.setTargetAtTime(d, this.ctx.currentTime, 0.01); }
    setWet(w) {
        this.wetGain.gain.setTargetAtTime(w, this.ctx.currentTime, 0.01);
        this.dryGain.gain.setTargetAtTime(1 - w, this.ctx.currentTime, 0.01);
    }
}

export class CompressorEffect extends BaseEffect {
    constructor(ctx, opts = {}) {
        super(ctx);
        const p = { ...CONFIG.EFFECTS.compressor, ...opts };
        this.comp = ctx.createDynamicsCompressor();
        this.comp.threshold.value = p.threshold;
        this.comp.knee.value = p.knee;
        this.comp.ratio.value = p.ratio;
        this.comp.attack.value = p.attack;
        this.comp.release.value = p.release;
        this.input = this.comp;
        this.output = this.comp;
    }

    setThreshold(v) { this.comp.threshold.value = v; }
    setRatio(v) { this.comp.ratio.value = v; }
    getReduction() { return this.comp.reduction; }
}

export class LimiterEffect extends BaseEffect {
    constructor(ctx, opts = {}) {
        super(ctx);
        const p = { ...CONFIG.EFFECTS.limiter, ...opts };
        this.comp = ctx.createDynamicsCompressor();
        this.comp.threshold.value = p.threshold;
        this.comp.knee.value = p.knee;
        this.comp.ratio.value = p.ratio;
        this.comp.attack.value = p.attack;
        this.comp.release.value = p.release;
        this.input = this.comp;
        this.output = this.comp;
    }

    setThreshold(v) { this.comp.threshold.value = v; }
}

export class NoiseGateEffect extends BaseEffect {
    constructor(ctx, opts = {}) {
        super(ctx);
        const { threshold = -50 } = { ...CONFIG.EFFECTS.noiseGate, ...opts };

        this.comp = ctx.createDynamicsCompressor();
        this.comp.threshold.value = threshold;
        this.comp.ratio.value = 100;
        this.comp.knee.value = 0;
        this.comp.attack.value = 0.001;
        this.comp.release.value = 0.1;
        this.input = this.comp;
        this.output = this.comp;
    }

    setThreshold(v) { this.comp.threshold.value = v; }
}

export class EqualizerEffect extends BaseEffect {
    constructor(ctx, opts = {}) {
        super(ctx);
        const p = { ...CONFIG.EFFECTS.eq, ...opts };

        this.bass = ctx.createBiquadFilter();
        this.mid = ctx.createBiquadFilter();
        this.treble = ctx.createBiquadFilter();

        this.bass.type = 'lowshelf';
        this.bass.frequency.value = 200;
        this.bass.gain.value = p.bass;

        this.mid.type = 'peaking';
        this.mid.frequency.value = 1000;
        this.mid.Q.value = 1;
        this.mid.gain.value = p.mid;

        this.treble.type = 'highshelf';
        this.treble.frequency.value = 4000;
        this.treble.gain.value = p.treble;

        this.bass.connect(this.mid);
        this.mid.connect(this.treble);
        this.input = this.bass;
        this.output = this.treble;
    }

    setBass(v) { this.bass.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01); }
    setMid(v) { this.mid.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01); }
    setTreble(v) { this.treble.gain.setTargetAtTime(v, this.ctx.currentTime, 0.01); }
}

export class DistortionEffect extends BaseEffect {
    constructor(ctx, opts = {}) {
        super(ctx);
        const { amount = 0 } = { ...CONFIG.EFFECTS.distortion, ...opts };

        this.input = ctx.createGain();
        this.output = ctx.createGain();
        this.shaper = ctx.createWaveShaper();
        this.wetGain = ctx.createGain();
        this.dryGain = ctx.createGain();

        this.shaper.oversample = '4x';
        this.setAmount(amount);

        this.input.connect(this.dryGain);
        this.input.connect(this.shaper);
        this.shaper.connect(this.wetGain);
        this.dryGain.connect(this.output);
        this.wetGain.connect(this.output);
    }

    setAmount(v) {
        const amt = Math.max(0, Math.min(400, v));
        this.shaper.curve = makeDistortionCurve(amt);
        this.wetGain.gain.setTargetAtTime(amt / 400, this.ctx.currentTime, 0.01);
        this.dryGain.gain.setTargetAtTime(1 - amt / 400, this.ctx.currentTime, 0.01);
    }
}

export class TremoloEffect extends BaseEffect {
    constructor(ctx, opts = {}) {
        super(ctx);
        const { rate = 4, depth = 0.6 } = { ...CONFIG.EFFECTS.tremolo, ...opts };

        this.input = ctx.createGain();
        this.output = ctx.createGain();
        this.gainNode = ctx.createGain();
        this.lfo = ctx.createOscillator();
        this.lfoGain = ctx.createGain();

        this.gainNode.gain.value = 1;
        this.lfo.type = 'sine';
        this.lfo.frequency.value = rate;
        this.lfoGain.gain.value = depth;

        this.lfo.connect(this.lfoGain);
        this.lfoGain.connect(this.gainNode.gain);
        this.input.connect(this.gainNode);
        this.gainNode.connect(this.output);
        this.lfo.start();
    }

    setRate(r) { this.lfo.frequency.setTargetAtTime(r, this.ctx.currentTime, 0.01); }
    setDepth(d) { this.lfoGain.gain.setTargetAtTime(d, this.ctx.currentTime, 0.01); }
}

// ─── Video Audio Enhancer Effects ──────────────────────────────────────────

export class ClarityEffect extends BaseEffect {
    constructor(ctx) {
        super(ctx);
        
        this.input = ctx.createGain();
        this.output = ctx.createGain();
        
        this.highShelf = ctx.createBiquadFilter();
        this.highShelf.type = 'highshelf';
        this.highShelf.frequency.value = 3000;
        this.highShelf.gain.value = 0;
        
        this.presence = ctx.createBiquadFilter();
        this.presence.type = 'peaking';
        this.presence.frequency.value = 5000;
        this.presence.Q.value = 0.7;
        this.presence.gain.value = 0;
        
        this.exciter = ctx.createWaveShaper();
        this.exciter.oversample = '4x';
        
        const exciterCurve = new Float32Array(256);
        for (let i = 0; i < 256; i++) {
            const x = (i - 128) / 128;
            exciterCurve[i] = x + 0.15 * Math.sin(x * Math.PI * 2);
        }
        this.exciter.curve = exciterCurve;
        
        this.exciterGain = ctx.createGain();
        this.exciterGain.gain.value = 0;
        this.dryGain = ctx.createGain();
        this.dryGain.gain.value = 1;
        
        this.input.connect(this.highShelf);
        this.highShelf.connect(this.presence);
        this.presence.connect(this.output);
        this.presence.connect(this.exciter);
        this.exciter.connect(this.exciterGain);
        this.exciterGain.connect(this.output);
        this.presence.connect(this.dryGain);
        this.dryGain.connect(this.output);
    }
    
    setAmount(value) {
        const normalized = value / 10;
        this.highShelf.gain.setTargetAtTime(normalized * 8, this.ctx.currentTime, 0.01);
        this.presence.gain.setTargetAtTime(normalized * 6, this.ctx.currentTime, 0.01);
        this.exciterGain.gain.setTargetAtTime(normalized * 0.4, this.ctx.currentTime, 0.01);
        this.dryGain.gain.setTargetAtTime(1 - normalized * 0.3, this.ctx.currentTime, 0.01);
    }
}

export class AmbienceEffect extends BaseEffect {
    constructor(ctx) {
        super(ctx);
        
        this.input = ctx.createGain();
        this.output = ctx.createGain();
        
        this.reverb = ctx.createConvolver();
        const sr = ctx.sampleRate;
        const length = sr * 3;
        const impulse = ctx.createBuffer(2, length, sr);
        for (let ch = 0; ch < 2; ch++) {
            const data = impulse.getChannelData(ch);
            for (let i = 0; i < length; i++) {
                data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 1.5));
            }
        }
        this.reverb.buffer = impulse;
        
        this.earlyReflections = ctx.createDelay(0.1);
        this.earlyReflections.delayTime.value = 0.03;
        
        this.reflectionsGain = ctx.createGain();
        this.reflectionsGain.gain.value = 0;
        
        this.reverbWet = ctx.createGain();
        this.reverbWet.gain.value = 0;
        
        this.dryGain = ctx.createGain();
        this.dryGain.gain.value = 1;
        
        this.stereoSpread = ctx.createStereoPanner();
        this.stereoSpread.pan.value = 0;
        
        this.input.connect(this.dryGain);
        this.input.connect(this.earlyReflections);
        this.earlyReflections.connect(this.reflectionsGain);
        this.reflectionsGain.connect(this.reverb);
        this.reverb.connect(this.reverbWet);
        this.reverbWet.connect(this.stereoSpread);
        this.dryGain.connect(this.output);
        this.stereoSpread.connect(this.output);
    }
    
    setAmount(value) {
        const normalized = value / 10;
        this.reflectionsGain.gain.setTargetAtTime(normalized * 0.3, this.ctx.currentTime, 0.01);
        this.reverbWet.gain.setTargetAtTime(normalized * 0.5, this.ctx.currentTime, 0.01);
        this.stereoSpread.pan.setTargetAtTime(normalized * 0.3, this.ctx.currentTime, 0.01);
        this.dryGain.gain.setTargetAtTime(1 - normalized * 0.2, this.ctx.currentTime, 0.01);
    }
}

export class SurroundSoundEffect extends BaseEffect {
    constructor(ctx) {
        super(ctx);
        
        this.input = ctx.createGain();
        this.output = ctx.createGain();
        
        this.splitter = ctx.createChannelSplitter(2);
        this.merger = ctx.createChannelMerger(2);
        
        this.midGain = ctx.createGain();
        this.sideGain = ctx.createGain();
        
        this.midGain.gain.value = 1;
        this.sideGain.gain.value = 0.5;
        
        this.haasDelayL = ctx.createDelay(0.05);
        this.haasDelayR = ctx.createDelay(0.05);
        this.haasDelayL.delayTime.value = 0;
        this.haasDelayR.delayTime.value = 0;
        
        this.crossFeedL = ctx.createGain();
        this.crossFeedR = ctx.createGain();
        this.crossFeedL.gain.value = 0;
        this.crossFeedR.gain.value = 0;
        
        this.dryGain = ctx.createGain();
        this.dryGain.gain.value = 1;
        
        this.input.connect(this.splitter);
        this.splitter.connect(this.haasDelayL, 0);
        this.haasDelayL.connect(this.midGain);
        this.midGain.connect(this.merger, 0, 0);
        this.splitter.connect(this.haasDelayR, 1);
        this.haasDelayR.connect(this.sideGain);
        this.sideGain.connect(this.merger, 0, 1);
        this.splitter.connect(this.crossFeedL, 0);
        this.crossFeedL.connect(this.merger, 0, 1);
        this.splitter.connect(this.crossFeedR, 1);
        this.crossFeedR.connect(this.merger, 0, 0);
        this.merger.connect(this.output);
        this.input.connect(this.dryGain);
        this.dryGain.connect(this.output);
    }
    
    setAmount(value) {
        const normalized = value / 10;
        this.midGain.gain.setTargetAtTime(1 - normalized * 0.3, this.ctx.currentTime, 0.01);
        this.sideGain.gain.setTargetAtTime(0.5 + normalized * 0.7, this.ctx.currentTime, 0.01);
        this.haasDelayL.delayTime.setTargetAtTime(normalized * 0.02, this.ctx.currentTime, 0.01);
        this.haasDelayR.delayTime.setTargetAtTime(normalized * 0.015, this.ctx.currentTime, 0.01);
        this.crossFeedL.gain.setTargetAtTime(normalized * 0.15, this.ctx.currentTime, 0.01);
        this.crossFeedR.gain.setTargetAtTime(normalized * 0.15, this.ctx.currentTime, 0.01);
        this.dryGain.gain.setTargetAtTime(1 - normalized * 0.1, this.ctx.currentTime, 0.01);
    }
}

export class DynamicBoostEffect extends BaseEffect {
    constructor(ctx) {
        super(ctx);
        
        this.input = ctx.createGain();
        this.output = ctx.createGain();
        
        const createBand = (freq, q, threshold, ratio) => {
            const filter = ctx.createBiquadFilter();
            filter.type = 'peaking';
            filter.frequency.value = freq;
            filter.Q.value = q;
            filter.gain.value = 0;
            
            const comp = ctx.createDynamicsCompressor();
            comp.threshold.value = threshold;
            comp.knee.value = 5;
            comp.ratio.value = ratio;
            comp.attack.value = 0.005;
            comp.release.value = 0.1;
            
            return { filter, comp };
        };
        
        this.lowBand = createBand(100, 0.7, -24, 2);
        this.midBand = createBand(1000, 0.8, -30, 3);
        this.highBand = createBand(8000, 0.6, -36, 4);
        
        this.bandGain = ctx.createGain();
        this.bandGain.gain.value = 0;
        
        this.dryGain = ctx.createGain();
        this.dryGain.gain.value = 1;
        
        this.input.connect(this.lowBand.filter);
        this.lowBand.filter.connect(this.lowBand.comp);
        this.lowBand.comp.connect(this.bandGain);
        
        this.input.connect(this.midBand.filter);
        this.midBand.filter.connect(this.midBand.comp);
        this.midBand.comp.connect(this.bandGain);
        
        this.input.connect(this.highBand.filter);
        this.highBand.filter.connect(this.highBand.comp);
        this.highBand.comp.connect(this.bandGain);
        
        this.bandGain.connect(this.output);
        this.input.connect(this.dryGain);
        this.dryGain.connect(this.output);
    }
    
    setAmount(value) {
        const normalized = value / 10;
        this.bandGain.gain.setTargetAtTime(normalized * 2.5, this.ctx.currentTime, 0.01);
        this.dryGain.gain.setTargetAtTime(1 - normalized * 0.5, this.ctx.currentTime, 0.01);
    }
}

export class BassBoostEffect extends BaseEffect {
    constructor(ctx) {
        super(ctx);
        
        this.input = ctx.createGain();
        this.output = ctx.createGain();
        
        this.subBass = ctx.createBiquadFilter();
        this.subBass.type = 'lowshelf';
        this.subBass.frequency.value = 40;
        this.subBass.gain.value = 0;
        
        this.bass = ctx.createBiquadFilter();
        this.bass.type = 'lowshelf';
        this.bass.frequency.value = 150;
        this.bass.gain.value = 0;
        
        this.subSynth = ctx.createOscillator();
        this.subSynth.type = 'sine';
        this.subSynth.frequency.value = 40;
        
        this.subEnv = ctx.createGain();
        this.subEnv.gain.value = 0;
        
        this.envFollower = ctx.createAnalyser();
        this.envFollower.fftSize = 256;
        
        this.subSynth.connect(this.subEnv);
        this.subEnv.connect(this.output);
        
        this.bassComp = ctx.createDynamicsCompressor();
        this.bassComp.threshold.value = -18;
        this.bassComp.knee.value = 8;
        this.bassComp.ratio.value = 3;
        this.bassComp.attack.value = 0.01;
        this.bassComp.release.value = 0.15;
        
        this.dryGain = ctx.createGain();
        this.dryGain.gain.value = 1;
        
        this.input.connect(this.subBass);
        this.subBass.connect(this.bass);
        this.bass.connect(this.bassComp);
        this.bassComp.connect(this.output);
        
        this.input.connect(this.envFollower);
        this.input.connect(this.dryGain);
        this.dryGain.connect(this.output);
        
        this.subSynth.start();
        
        this._envInterval = setInterval(() => {
            const data = new Uint8Array(this.envFollower.frequencyBinCount);
            this.envFollower.getByteFrequencyData(data);
            const avg = data.reduce((a, b) => a + b) / data.length;
            this.subEnv.gain.setTargetAtTime((avg / 255) * 0.3, ctx.currentTime, 0.05);
        }, 50);
    }
    
    setAmount(value) {
        const normalized = value / 10;
        this.subBass.gain.setTargetAtTime(normalized * 12, this.ctx.currentTime, 0.01);
        this.bass.gain.setTargetAtTime(normalized * 8, this.ctx.currentTime, 0.01);
        this.dryGain.gain.setTargetAtTime(1 - normalized * 0.15, this.ctx.currentTime, 0.01);
    }
    
    dispose() {
        clearInterval(this._envInterval);
        this.subSynth.stop();
    }
}

// Update EFFECTS_MAP
export const EFFECTS_MAP = {
    gain: GainEffect,
    reverb: ReverbEffect,
    delay: DelayEffect,
    chorus: ChorusEffect,
    compressor: CompressorEffect,
    limiter: LimiterEffect,
    noiseGate: NoiseGateEffect,
    eq: EqualizerEffect,
    distortion: DistortionEffect,
    tremolo: TremoloEffect,
    clarity: ClarityEffect,
    ambience: AmbienceEffect,
    surround: SurroundSoundEffect,
    dynamicBoost: DynamicBoostEffect,
    bassBoost: BassBoostEffect,
};