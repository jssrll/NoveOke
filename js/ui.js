/**
 * ui.js
 * Professional UI management for NovaOke
 */

export const $ = (sel, ctx = document) => ctx.querySelector(sel);
export const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

export function escHtml(s) {
    return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
}

let _toastTimer = null;
export function showToast(msg, duration = 2800) {
    const el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => el.classList.remove('show'), duration);
}

export function renderSearchResults(results, onAddSong) {
    const list = $('#resultsList');
    const count = $('#resultCount');
    const input = $('#searchInput');
    if (!list) return;
    
    if (count) count.textContent = results.length;

    if (!results.length) {
        list.innerHTML = `
            <div class="empty-state">
                <p>No available videos found</p>
            </div>`;
        return;
    }

    list.innerHTML = '';
    results.forEach(r => {
        const item = document.createElement('div');
        item.className = 'result-item';
        item.innerHTML = `
            <img class="result-thumb" src="${escHtml(r.thumb)}" alt="" onerror="this.style.display='none'">
            <div class="result-info">
                <div class="result-title">${escHtml(r.title)}</div>
                <div class="result-channel">${escHtml(r.channel)}</div>
            </div>`;

        // Click anywhere on the item to add to queue
        item.addEventListener('click', () => {
            onAddSong(r);
            // Auto-clear search after selecting
            if (input) {
                input.value = '';
            }
        });
        
        list.appendChild(item);
    });
}

export function renderQueue(items, currentIndex, onJump, onRemove) {
    const list = $('#queueList');
    const badge = $('#queueCount');
    if (!list) return;
    
    if (badge) badge.textContent = items.length;

    if (!items.length) {
        list.innerHTML = '<div class="empty-state"><p>Queue is empty</p></div>';
        return;
    }

    list.innerHTML = '';
    items.forEach((item, i) => {
        const el = document.createElement('div');
        el.className = 'queue-item' + (i === currentIndex ? ' active' : '');
        el.innerHTML = `
            <span class="q-num">${i === currentIndex ? '▶' : (i + 1)}</span>
            <span class="q-title">${escHtml(item.title)}</span>
            <button class="q-remove" title="Remove">×</button>`;

        el.querySelector('.q-remove').addEventListener('click', e => {
            e.stopPropagation();
            onRemove(i);
        });
        el.addEventListener('click', () => onJump(i));
        list.appendChild(el);
    });
}

export function setNowPlaying(title) {
    const el = $('#nowPlayingTitle');
    if (el) el.textContent = title || 'Select a track to start';
}

export function setNpBadge(text, isPlaying = false) {
    const el = $('#npBadge');
    if (el) {
        el.textContent = text;
        el.className = 'np-badge' + (isPlaying ? ' playing' : '');
    }
}

export function updateProgress(currentSec, durationSec) {
    const fill = $('#progressFill');
    const elapsed = $('#timeElapsed');
    const duration = $('#timeDuration');
    if (fill) fill.style.width = durationSec ? `${(currentSec / durationSec) * 100}%` : '0%';
    if (elapsed) elapsed.textContent = fmtTime(currentSec);
    if (duration) duration.textContent = fmtTime(durationSec);
}

export function setPlayPauseBtn(isPlaying) {
    const playIcon = $('#playIcon');
    const pauseIcon = $('#pauseIcon');
    if (playIcon && pauseIcon) {
        playIcon.style.display = isPlaying ? 'none' : 'block';
        pauseIcon.style.display = isPlaying ? 'block' : 'none';
    }
}

export function updateLiveScore(score, grade) {
    const scoreEl = $('#liveScore');
    if (scoreEl) scoreEl.textContent = Math.round(score);
}

export function showFinalScore({ total, grade }) {
    const overlay = $('#scoreOverlay');
    if (!overlay) return;
    $('#overlayScore').textContent = total;
    $('#overlayGrade').textContent = grade;
    overlay.classList.add('show');
}

export function hideFinalScore() {
    const overlay = $('#scoreOverlay');
    if (overlay) overlay.classList.remove('show');
}

export function setMicActive(active) {
    const btn = $('#micBtn');
    if (btn) {
        if (active) {
            btn.classList.add('active');
            btn.querySelector('span').textContent = 'Stop';
        } else {
            btn.classList.remove('active');
            btn.querySelector('span').textContent = 'Mic';
        }
    }
}

export function makeEffectsPanel(resetCallback) {
    const panel = $('#fxPanel');
    if (!panel) return;

    const micSection = document.createElement('div');
    micSection.innerHTML = '<div class="effect-section-title">Microphone Effects</div>';
    panel.appendChild(micSection);
    
    const micEffects = [
        { id: 'reverbWet', label: 'Reverb Wet', min: 0, max: 1, step: 0.01, value: 0.25, unit: '', category: 'mic' },
        { id: 'delayWet', label: 'Delay Wet', min: 0, max: 1, step: 0.01, value: 0.3, unit: '', category: 'mic' },
        { id: 'delayTime', label: 'Delay Time', min: 0.05, max: 1, step: 0.01, value: 0.35, unit: 's', category: 'mic' },
        { id: 'delayFeedback', label: 'Delay FB', min: 0, max: 0.9, step: 0.01, value: 0.4, unit: '', category: 'mic' },
        { id: 'chorusWet', label: 'Chorus Wet', min: 0, max: 1, step: 0.01, value: 0.4, unit: '', category: 'mic' },
        { id: 'chorusRate', label: 'Chorus Rate', min: 0.1, max: 8, step: 0.1, value: 1.5, unit: 'Hz', category: 'mic' },
        { id: 'distortion', label: 'Distortion', min: 0, max: 400, step: 1, value: 0, unit: '', category: 'mic' },
        { id: 'tremoloRate', label: 'Tremolo Rate', min: 0.5, max: 15, step: 0.5, value: 4, unit: 'Hz', category: 'mic' },
        { id: 'tremoloDepth', label: 'Tremolo Depth', min: 0, max: 1, step: 0.01, value: 0.6, unit: '', category: 'mic' },
        { id: 'eqBass', label: 'EQ Bass', min: -12, max: 12, step: 0.5, value: 0, unit: 'dB', category: 'mic' },
        { id: 'eqMid', label: 'EQ Mid', min: -12, max: 12, step: 0.5, value: 0, unit: 'dB', category: 'mic' },
        { id: 'eqTreble', label: 'EQ Treble', min: -12, max: 12, step: 0.5, value: 0, unit: 'dB', category: 'mic' },
        { id: 'masterGain', label: 'Master Gain', min: 0, max: 1.5, step: 0.01, value: 1, unit: '', category: 'mic' },
    ];

    micEffects.forEach(effect => {
        createEffectSlider(panel, effect);
    });

    const videoSection = document.createElement('div');
    videoSection.innerHTML = '<div class="effect-section-title">Video Audio Enhancer</div>';
    panel.appendChild(videoSection);
    
    const videoEffects = [
        { id: 'clarity', label: 'Clarity', min: 0, max: 10, step: 0.5, value: 5, unit: '', category: 'video' },
        { id: 'ambience', label: 'Ambience', min: 0, max: 10, step: 0.5, value: 3, unit: '', category: 'video' },
        { id: 'surround', label: 'Surround', min: 0, max: 10, step: 0.5, value: 0, unit: '', category: 'video' },
        { id: 'dynamicBoost', label: 'Dynamic Boost', min: 0, max: 10, step: 0.5, value: 5, unit: '', category: 'video' },
        { id: 'bassBoost', label: 'Bass Boost', min: 0, max: 10, step: 0.5, value: 5, unit: '', category: 'video' },
    ];

    videoEffects.forEach(effect => {
        createEffectSlider(panel, effect);
    });
}

function createEffectSlider(panel, effect) {
    const item = document.createElement('div');
    item.className = 'effect-item';
    if (effect.category === 'video') {
        item.classList.add('video-effect');
    }
    item.innerHTML = `
        <label class="effect-label">${effect.label}</label>
        <input type="range" class="effect-slider" 
               min="${effect.min}" max="${effect.max}" 
               step="${effect.step}" value="${effect.value}" 
               data-id="${effect.id}" data-category="${effect.category}">
        <span class="effect-value" id="${effect.id}Val">${effect.value}${effect.unit}</span>`;
    
    const slider = item.querySelector('input');
    const valueDisplay = item.querySelector('.effect-value');
    
    slider.addEventListener('input', () => {
        const val = parseFloat(slider.value);
        valueDisplay.textContent = val + effect.unit;
    });
    
    panel.appendChild(item);
}

export function updateEffectValue(id, value, unit = '') {
    const slider = $(`.effect-slider[data-id="${id}"]`);
    const display = $(`#${id}Val`);
    if (slider) slider.value = value;
    if (display) display.textContent = value + unit;
}