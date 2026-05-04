/**
 * visualizer.js
 * Professional audio visualizer
 */

export class Visualizer {
    constructor(canvasId, mode = 'frequency') {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas?.getContext('2d');
        this.mode = mode;
        this._raf = null;
        this._dataFn = null;
    }

    start(dataFn) {
        this._dataFn = dataFn;
        this._draw();
    }

    stop() {
        cancelAnimationFrame(this._raf);
        this._clear();
    }

    setMode(mode) {
        this.mode = mode;
    }

    _draw() {
        this._raf = requestAnimationFrame(() => this._draw());
        if (!this.ctx || !this._dataFn) return;
        
        const data = this._dataFn();
        
        if (this.mode === 'waveform') {
            this._drawWaveform(data);
        } else {
            this._drawFrequency(data);
        }
    }

    _drawWaveform(data) {
        const { canvas, ctx } = this;
        const W = canvas.width;
        const H = canvas.height;
        
        ctx.clearRect(0, 0, W, H);
        ctx.beginPath();
        ctx.strokeStyle = '#4f8fff';
        ctx.lineWidth = 2;
        
        const sliceW = W / data.length;
        let x = 0;
        
        for (let i = 0; i < data.length; i++) {
            const y = ((data[i] / 128) * H) / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
            x += sliceW;
        }
        
        ctx.stroke();
    }

    _drawFrequency(data) {
        const { canvas, ctx } = this;
        const W = canvas.width;
        const H = canvas.height;
        
        ctx.clearRect(0, 0, W, H);
        
        const bw = W / data.length;
        for (let i = 0; i < data.length; i++) {
            const h = (data[i] / 255) * H;
            const hue = 210 + (i / data.length) * 60;
            ctx.fillStyle = `hsl(${hue}, 70%, 55%)`;
            ctx.fillRect(i * bw, H - h, bw - 1, h);
        }
    }

    _clear() {
        if (this.ctx && this.canvas) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
    }
}