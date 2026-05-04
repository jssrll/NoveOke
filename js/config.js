/**
 * config.js
 * Central configuration for NovaOke
 */

export const CONFIG = {
    // YouTube API
    YT_API_KEY: 'AIzaSyBRaok69UNFkj-Nv1satihsaWRaktE5vGw',
    YT_MAX_RESULTS: 12,
    YT_SEARCH_SUFFIX: 'karaoke',

    // Audio Settings
    AUDIO: {
        FFT_SIZE: 2048,
        SMOOTHING: 0.82,
        MIN_PITCH_HZ: 60,
        MAX_PITCH_HZ: 1800,
        SILENCE_THRESHOLD: 0.012,
        PITCH_SAMPLE_INTERVAL_MS: 80,
    },

    // Effects Defaults
    EFFECTS: {
        reverb: { wet: 0.25, decay: 2.5 },
        delay: { time: 0.35, feedback: 0.4, wet: 0.3 },
        chorus: { rate: 1.5, depth: 0.007, wet: 0.4 },
        compressor: { threshold: -24, knee: 10, ratio: 4, attack: 0.003, release: 0.25 },
        limiter: { threshold: -1, knee: 0, ratio: 20, attack: 0.001, release: 0.05 },
        noiseGate: { threshold: -50, knee: 3 },
        eq: { bass: 0, mid: 0, treble: 0 },
        distortion: { amount: 0 },
        tremolo: { rate: 4, depth: 0.6 },
        gain: { value: 1.0 },
    },

    // Scoring
    SCORING: {
        PITCH_WEIGHT: 0.65,
        TIMING_WEIGHT: 0.35,
        GOOD_PITCH_THRESHOLD: 0.85,
    },
};