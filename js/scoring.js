/**
 * scoring.js
 * Professional scoring engine - More generous scoring
 */

export class ScoringEngine {
    constructor() {
        this.reset();
    }

    reset() {
        this.totalSamples = 0;
        this.goodSamples = 0;
        this.perfectSamples = 0;
        this.score = 0;
    }

    addSample(freq, isPlaying) {
        if (!isPlaying) return;

        this.totalSamples++;
        
        if (freq && freq > 80) {
            this.goodSamples++;
            
            // Bonus for consistent pitch (more generous)
            if (freq > 100 && freq < 1500) {
                this.perfectSamples++;
            }
        }

        // More generous calculation - weight perfect samples higher
        const goodWeight = 0.6;
        const perfectWeight = 0.4;
        
        const goodScore = this.totalSamples > 0 
            ? (this.goodSamples / this.totalSamples) * 100 * goodWeight 
            : 0;
        const perfectScore = this.totalSamples > 0 
            ? (this.perfectSamples / this.totalSamples) * 100 * perfectWeight 
            : 0;
        
        // Base score starts at 40 (more generous floor)
        const baseScore = 40;
        const earnedScore = (goodScore + perfectScore) * 0.6;
        
        this.score = Math.round(Math.min(100, baseScore + earnedScore));
    }

    getLiveScore() {
        return this.score;
    }

    static getGrade(score) {
        // More generous grading
        if (score >= 80) return '🌟 S+';
        if (score >= 70) return '🌟 S';
        if (score >= 60) return '🎯 A';
        if (score >= 50) return '🎵 B';
        if (score >= 40) return '🎤 C';
        if (score >= 30) return '📻 D';
        return '🎲 F';
    }
}