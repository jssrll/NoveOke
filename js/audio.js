/**
 * audio.js
 * Professional audio engine with Web Audio API
 * Supports both microphone input processing and video audio enhancement
 */

import { CONFIG } from './config.js';
import { PitchDetector } from './pitch.js';
import {
    GainEffect,
    ReverbEffect,
    DelayEffect,
    ChorusEffect,
    CompressorEffect,
    LimiterEffect,
    NoiseGateEffect,
    EqualizerEffect,
    DistortionEffect,
    TremoloEffect,
    ClarityEffect,
    AmbienceEffect,
    SurroundSoundEffect,
    DynamicBoostEffect,
    BassBoostEffect,
} from './effects.js';

export class AudioEngine {
    constructor() {
        this.ctx = null;
        this.stream = null;
        this.source = null;
        this.analyser = null;
        this.detector = null;
        this.active = false;
        this.fx = {};
        
        // Video audio enhancement
        this.videoEnhancer = null;
        this.videoSource = null;
        this.videoAnalyser = null;
        this.videoFx = {};
    }

    async start() {
        if (this.active) return;

        try {
            this.stream = await navigator.mediaDevices.getUserMedia({ 
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false
                }, 
                video: false 
            });
            
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            
            if (this.ctx.state === 'suspended') {
                await this.ctx.resume();
            }

            this.source = this.ctx.createMediaStreamSource(this.stream);
            this.analyser = this.ctx.createAnalyser();
            this.analyser.fftSize = CONFIG.AUDIO.FFT_SIZE;
            this.analyser.smoothingTimeConstant = CONFIG.AUDIO.SMOOTHING;

            // Initialize microphone effects chain
            this.fx = {
                noiseGate: new NoiseGateEffect(this.ctx),
                eq: new EqualizerEffect(this.ctx),
                compressor: new CompressorEffect(this.ctx),
                reverb: new ReverbEffect(this.ctx),
                delay: new DelayEffect(this.ctx),
                chorus: new ChorusEffect(this.ctx),
                distortion: new DistortionEffect(this.ctx),
                tremolo: new TremoloEffect(this.ctx),
                limiter: new LimiterEffect(this.ctx),
                masterGain: new GainEffect(this.ctx, CONFIG.EFFECTS.gain.value),
            };

            // Wire microphone signal chain
            this.source.connect(this.fx.noiseGate.input);
            this.fx.noiseGate.connect(this.fx.eq);
            this.fx.eq.connect(this.fx.compressor);
            this.fx.compressor.connect(this.fx.reverb);
            this.fx.reverb.connect(this.fx.delay);
            this.fx.delay.connect(this.fx.chorus);
            this.fx.chorus.connect(this.fx.distortion);
            this.fx.distortion.connect(this.fx.tremolo);
            this.fx.tremolo.connect(this.fx.limiter);
            this.fx.limiter.connect(this.fx.masterGain);
            this.fx.masterGain.output.connect(this.analyser);

            // Separate pitch detection chain
            const pitchAnalyser = this.ctx.createAnalyser();
            pitchAnalyser.fftSize = CONFIG.AUDIO.FFT_SIZE;
            pitchAnalyser.smoothingTimeConstant = 0.5;
            this.source.connect(pitchAnalyser);

            this.detector = new PitchDetector(pitchAnalyser, this.ctx.sampleRate);
            this.detector.start();

            this.active = true;
        } catch (error) {
            console.error('Failed to start audio engine:', error);
            throw error;
        }
    }

    connectVideoEnhancer(videoElement) {
        if (!this.ctx || !videoElement) return;
        
        this.disconnectVideoEnhancer();
        
        try {
            this.videoSource = this.ctx.createMediaElementSource(videoElement);
            this.videoAnalyser = this.ctx.createAnalyser();
            this.videoAnalyser.fftSize = 2048;
            this.videoAnalyser.smoothingTimeConstant = 0.8;
            
            this.videoFx = {
                clarity: new ClarityEffect(this.ctx),
                ambience: new AmbienceEffect(this.ctx),
                surround: new SurroundSoundEffect(this.ctx),
                dynamicBoost: new DynamicBoostEffect(this.ctx),
                bassBoost: new BassBoostEffect(this.ctx),
                masterGain: new GainEffect(this.ctx, 1.0),
            };
            
            this.videoSource.connect(this.videoFx.clarity.input);
            this.videoFx.clarity.connect(this.videoFx.ambience);
            this.videoFx.ambience.connect(this.videoFx.surround);
            this.videoFx.surround.connect(this.videoFx.dynamicBoost);
            this.videoFx.dynamicBoost.connect(this.videoFx.bassBoost);
            this.videoFx.bassBoost.connect(this.videoFx.masterGain);
            this.videoFx.masterGain.output.connect(this.videoAnalyser);
            this.videoAnalyser.connect(this.ctx.destination);
            
            console.log('Video enhancer connected');
        } catch (error) {
            console.error('Failed to connect video enhancer:', error);
        }
    }
    
    disconnectVideoEnhancer() {
        if (this.videoSource) {
            try {
                this.videoSource.disconnect();
            } catch (e) {}
            this.videoSource = null;
        }
        this.videoAnalyser = null;
        
        Object.values(this.videoFx).forEach(fx => {
            if (fx && typeof fx.dispose === 'function') {
                fx.dispose();
            }
        });
        
        this.videoFx = {};
    }

    stop() {
        if (!this.active) return;
        
        this.detector?.stop();
        this.detector = null;
        
        this.stream?.getTracks().forEach(track => track.stop());
        this.stream = null;
        
        this.disconnectVideoEnhancer();
        
        if (this.ctx) {
            this.ctx.close();
            this.ctx = null;
        }
        
        this.source = null;
        this.analyser = null;
        this.fx = {};
        this.active = false;
    }

    getTimeDomainData() {
        if (!this.analyser) return new Uint8Array(0);
        const buf = new Uint8Array(this.analyser.fftSize);
        this.analyser.getByteTimeDomainData(buf);
        return buf;
    }

    getFrequencyData() {
        if (!this.analyser) return new Uint8Array(0);
        const buf = new Uint8Array(this.analyser.frequencyBinCount);
        this.analyser.getByteFrequencyData(buf);
        return buf;
    }

    getVideoFrequencyData() {
        if (!this.videoAnalyser) return new Uint8Array(0);
        const buf = new Uint8Array(this.videoAnalyser.frequencyBinCount);
        this.videoAnalyser.getByteFrequencyData(buf);
        return buf;
    }

    onPitch(cb) {
        this.detector?.onPitch(cb);
        return this;
    }

    // Microphone effect controls
    setMasterGain(v) { this.fx.masterGain?.setGain(v); }
    setReverbWet(v) { this.fx.reverb?.setWet(v); }
    setDelayWet(v) { this.fx.delay?.setWet(v); }
    setDelayTime(v) { this.fx.delay?.setTime(v); }
    setDelayFeedback(v) { this.fx.delay?.setFeedback(v); }
    setChorusWet(v) { this.fx.chorus?.setWet(v); }
    setChorusRate(v) { this.fx.chorus?.setRate(v); }
    setChorusDepth(v) { this.fx.chorus?.setDepth(v); }
    setDistortion(v) { this.fx.distortion?.setAmount(v); }
    setTremoloRate(v) { this.fx.tremolo?.setRate(v); }
    setTremoloDepth(v) { this.fx.tremolo?.setDepth(v); }
    
    setEQ(band, v) {
        const fn = `set${band.charAt(0).toUpperCase() + band.slice(1)}`;
        this.fx.eq?.[fn]?.(v);
    }
    
    setNoiseGateThreshold(v) { this.fx.noiseGate?.setThreshold(v); }
    setCompressorThreshold(v) { this.fx.compressor?.setThreshold(v); }
    setCompressorRatio(v) { this.fx.compressor?.setRatio(v); }

    // Video audio enhancement controls
    setClarity(v) { this.videoFx.clarity?.setAmount(v); }
    setAmbience(v) { this.videoFx.ambience?.setAmount(v); }
    setSurround(v) { this.videoFx.surround?.setAmount(v); }
    setDynamicBoost(v) { this.videoFx.dynamicBoost?.setAmount(v); }
    setBassBoost(v) { this.videoFx.bassBoost?.setAmount(v); }
    setVideoMasterGain(v) { this.videoFx.masterGain?.setGain(v); }
}