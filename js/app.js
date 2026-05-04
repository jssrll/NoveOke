/**
 * app.js - Updated with auto-clear search, no continue button, "Score" label
 */

import { CONFIG } from './config.js';
import { AudioEngine } from './audio.js';
import { SongQueue } from './queue.js';
import { YouTubePlayer, searchYouTube } from './youtube.js';
import { ScoringEngine } from './scoring.js';
import { Visualizer } from './visualizer.js';
import {
    $, showToast, renderSearchResults, renderQueue,
    setNowPlaying, setNpBadge, setPlayPauseBtn,
    updateProgress, updateLiveScore, showFinalScore,
    hideFinalScore, setMicActive, makeEffectsPanel,
    updateEffectValue
} from './ui.js';

// Initialize modules
const audio = new AudioEngine();
const queue = new SongQueue();
const player = new YouTubePlayer('ytPlayer');
const scoring = new ScoringEngine();
const visualizer = new Visualizer('vizCanvas', 'frequency');

// Video elements
const idleVideo = $('#idleVideo');
const ytContainer = $('#ytPlayerContainer');
const scoreSound = $('#scoreSound');

let progressInterval = null;
let isYoutubeActive = false;
let isTransitioning = false;
let scoreTimeout = null;

// Idle video management
function showIdleVideo() {
    console.log('📺 Showing idle video');
    isYoutubeActive = false;
    
    if (idleVideo) {
        idleVideo.style.display = 'block';
        idleVideo.classList.remove('hidden');
        idleVideo.muted = true;
        idleVideo.play().catch(err => {
            console.log('Idle video play failed:', err);
        });
    }
    
    if (ytContainer) {
        ytContainer.style.display = 'none';
        ytContainer.classList.add('hidden');
    }
}

function showYouTubePlayer() {
    console.log('▶️ Showing YouTube player');
    isYoutubeActive = true;
    
    if (idleVideo) {
        idleVideo.classList.add('hidden');
        idleVideo.pause();
        setTimeout(() => {
            if (!isYoutubeActive) {
                idleVideo.style.display = 'block';
            } else {
                idleVideo.style.display = 'none';
            }
        }, 300);
    }
    
    if (ytContainer) {
        ytContainer.style.display = 'block';
        ytContainer.classList.remove('hidden');
    }
}

function isMusicPlaying() {
    return isYoutubeActive && (player.getState() === 1 || player.getState() === 3);
}

function startProgress() {
    stopProgress();
    progressInterval = setInterval(() => {
        const cur = player.getCurrentTime();
        const dur = player.getDuration();
        updateProgress(cur, dur);
    }, 300);
}

function stopProgress() {
    if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
    }
}

function playCurrent() {
    const song = queue.current();
    console.log('🎵 playCurrent called, song:', song?.title || 'none');
    
    if (!song) {
        console.log('❌ No song to play, showing idle');
        showIdleVideo();
        setNowPlaying('Select a track to start');
        setNpBadge('READY', false);
        stopProgress();
        updateProgress(0, 0);
        return;
    }

    isTransitioning = true;
    showYouTubePlayer();
    setNowPlaying(song.title);
    setNpBadge('LOADING', false);
    scoring.reset();
    updateLiveScore(0, '—');
    
    console.log('📥 Loading video:', song.videoId);
    player.load(song.videoId);
    
    setTimeout(() => {
        console.log('▶️ Attempting to play');
        player.play();
        isTransitioning = false;
    }, 1000);
}

function onSongEnd() {
    console.log('🏁 Song ended - starting score display');
    stopProgress();
    
    const finalScore = scoring.getLiveScore();
    const grade = ScoringEngine.getGrade(finalScore);

    showFinalScore({ total: finalScore, grade });
    setNpBadge('COMPLETE', false);
    updateLiveScore(0, '—');

    playScoreSound();

    if (scoreTimeout) {
        clearTimeout(scoreTimeout);
    }

    // Remove current and advance after 5 seconds (no continue button needed)
    scoreTimeout = setTimeout(() => {
        console.log('⏭️ Score timeout - removing current song and advancing');
        hideFinalScore();
        stopScoreSound();
        
        const currentIndex = queue.currentIndex;
        const hasNextSong = queue.hasNext;
        
        console.log('Current index:', currentIndex, 'Has next:', hasNextSong);
        
        if (hasNextSong) {
            console.log('✅ Removing current song and playing next');
            queue.remove(currentIndex);
        } else {
            console.log('📭 Last song - removing and showing idle');
            queue.remove(currentIndex);
        }
    }, 5000);
}

function playScoreSound() {
    if (scoreSound) {
        scoreSound.currentTime = 0;
        scoreSound.volume = 0.7;
        scoreSound.play().catch(e => console.log('Score sound:', e));
    }
}

function stopScoreSound() {
    if (scoreSound) {
        scoreSound.pause();
        scoreSound.currentTime = 0;
    }
}

function addSongToQueue(song) {
    console.log('➕ Adding song:', song.title);
    const isPlaying = isMusicPlaying();
    
    if (isPlaying) {
        queue.enqueue(song, false);
        showToast(`Added to queue: ${song.title.substring(0, 40)}`);
    } else {
        queue.enqueue(song, true);
        showToast(`Now playing: ${song.title.substring(0, 40)}`);
    }
}

async function handleSearch() {
    const input = $('#searchInput');
    const query = input?.value?.trim();
    if (!query) return;

    try {
        const results = await searchYouTube(query);
        renderSearchResults(results, (song) => {
            addSongToQueue(song);
        });
    } catch (e) {
        showToast('Search error: ' + e.message);
    }
}

function setupEvents() {
    console.log('🔧 Setting up events');
    
    $('#mobileMenuToggle')?.addEventListener('click', () => {
        $('#sidebar')?.classList.toggle('open');
        $('#sidebarOverlay')?.classList.toggle('active');
    });

    $('#sidebarClose')?.addEventListener('click', () => {
        $('#sidebar')?.classList.remove('open');
        $('#sidebarOverlay')?.classList.remove('active');
    });

    $('#sidebarOverlay')?.addEventListener('click', () => {
        $('#sidebar')?.classList.remove('open');
        $('#sidebarOverlay')?.classList.remove('active');
    });

    $('#effectsToggle')?.addEventListener('click', () => {
        $('#effectsPanel')?.classList.toggle('open');
    });

    $('#searchBtn')?.addEventListener('click', handleSearch);
    $('#searchInput')?.addEventListener('keydown', e => {
        if (e.key === 'Enter') handleSearch();
    });

    $('#playPauseBtn')?.addEventListener('click', () => {
        console.log('⏯️ Play/Pause clicked');
        
        if (!isYoutubeActive && queue.isEmpty) {
            showToast('No track in queue');
            return;
        }
        
        if (isTransitioning) {
            console.log('⚠️ Transition in progress, ignoring');
            return;
        }
        
        const state = player.getState();
        
        if (state === 1) {
            player.pause();
        } else if (state === 2 || state === 5 || state === 0) {
            if (!isYoutubeActive || !queue.current()) {
                playCurrent();
            } else {
                player.play();
            }
        } else if (!isYoutubeActive && queue.current()) {
            playCurrent();
        }
    });

    $('#prevBtn')?.addEventListener('click', () => {
        if (queue.hasPrev) {
            queue.prev();
        } else if (player.getCurrentTime() > 3) {
            player.seekTo(0);
        }
    });

    $('#nextBtn')?.addEventListener('click', () => {
        console.log('⏭️ Next button clicked, hasNext:', queue.hasNext);
        if (queue.hasNext) {
            const currentIndex = queue.currentIndex;
            queue.remove(currentIndex);
        }
    });

    $('#progressBar')?.addEventListener('click', e => {
        if (!isYoutubeActive) return;
        const rect = e.target.getBoundingClientRect();
        const pct = (e.clientX - rect.left) / rect.width;
        const dur = player.getDuration();
        if (dur) player.seekTo(pct * dur);
    });

    $('#micBtn')?.addEventListener('click', async () => {
        if (audio.active) {
            audio.stop();
            setMicActive(false);
            visualizer.stop();
        } else {
            try {
                await audio.start();
                setMicActive(true);
                visualizer.start(() => audio.getFrequencyData());
                audio.onPitch(info => {
                    const isPlaying = player.getState() === 1;
                    scoring.addSample(info?.freq ?? null, isPlaying);
                    updateLiveScore(scoring.getLiveScore(), ScoringEngine.getGrade(scoring.getLiveScore()));
                });
            } catch (error) {
                showToast('Microphone access denied');
            }
        }
    });

    $('#resetEffects')?.addEventListener('click', () => {
        const micDefaults = {
            reverbWet: CONFIG.EFFECTS.reverb.wet,
            delayWet: CONFIG.EFFECTS.delay.wet,
            delayTime: CONFIG.EFFECTS.delay.time,
            delayFeedback: CONFIG.EFFECTS.delay.feedback,
            chorusWet: CONFIG.EFFECTS.chorus.wet,
            chorusRate: CONFIG.EFFECTS.chorus.rate,
            distortion: CONFIG.EFFECTS.distortion.amount,
            tremoloRate: CONFIG.EFFECTS.tremolo.rate,
            tremoloDepth: CONFIG.EFFECTS.tremolo.depth,
            eqBass: CONFIG.EFFECTS.eq.bass,
            eqMid: CONFIG.EFFECTS.eq.mid,
            eqTreble: CONFIG.EFFECTS.eq.treble,
            masterGain: CONFIG.EFFECTS.gain.value,
        };

        Object.entries(micDefaults).forEach(([id, value]) => {
            updateEffectValue(id, value);
            applyMicEffectChange(id, value);
        });

        const videoDefaults = {
            clarity: 5,
            ambience: 3,
            surround: 0,
            dynamicBoost: 5,
            bassBoost: 5,
        };

        Object.entries(videoDefaults).forEach(([id, value]) => {
            updateEffectValue(id, value);
            applyVideoEffectChange(id, value);
        });
        
        showToast('Effects reset to defaults');
    });

    queue.onAdvance((currentSong) => {
        console.log('📢 onAdvance callback - song:', currentSong?.title || 'none', 'queue length:', queue.length);
        if (currentSong) {
            playCurrent();
        } else {
            showIdleVideo();
            setNowPlaying('Select a track to start');
            setNpBadge('READY', false);
            stopProgress();
            updateProgress(0, 0);
        }
    });

    queue.onChange(items => {
        console.log('📋 Queue UI update - items:', items.length);
        renderQueue(items, queue.currentIndex, 
            idx => {
                console.log('🖱️ Jump to index:', idx);
                queue.jumpTo(idx);
            }, 
            idx => {
                console.log('🗑️ Remove index:', idx);
                if (idx === queue.currentIndex && isMusicPlaying()) {
                    showToast('Cannot remove currently playing song');
                    return;
                }
                queue.remove(idx);
            }
        );
    });

    player.on('ready', () => {
        console.log('✅ YouTube player ready');
    });

    player.on('playing', () => {
        console.log('▶️ YouTube is now PLAYING');
        setPlayPauseBtn(true);
        startProgress();
        setNpBadge('PLAYING', true);
        showYouTubePlayer();
        isTransitioning = false;
    });

    player.on('paused', () => {
        console.log('⏸️ YouTube is now PAUSED');
        setPlayPauseBtn(false);
        stopProgress();
        setNpBadge('PAUSED', false);
    });

    player.on('ended', () => {
        console.log('🏁 YouTube video ENDED');
        setPlayPauseBtn(false);
        stopProgress();
        onSongEnd();
    });

    player.on('buffering', () => {
        console.log('🔄 YouTube buffering');
        setNpBadge('BUFFERING', false);
    });

    player.on('error', (errorCode) => {
        console.error('❌ YouTube error:', errorCode);
        showToast('Playback error. Skipping...');
        
        if (scoreTimeout) {
            clearTimeout(scoreTimeout);
        }
        
        hideFinalScore();
        stopScoreSound();
        
        const currentIndex = queue.currentIndex;
        if (currentIndex >= 0) {
            queue.remove(currentIndex);
        }
    });

    document.addEventListener('keydown', e => {
        if (e.target.tagName === 'INPUT') return;
        
        switch(e.key) {
            case ' ':
                e.preventDefault();
                $('#playPauseBtn')?.click();
                break;
            case 'ArrowLeft':
                e.preventDefault();
                $('#prevBtn')?.click();
                break;
            case 'ArrowRight':
                e.preventDefault();
                $('#nextBtn')?.click();
                break;
            case 'm':
            case 'M':
                e.preventDefault();
                $('#micBtn')?.click();
                break;
        }
    });
}

function applyMicEffectChange(id, value) {
    switch(id) {
        case 'reverbWet': audio.setReverbWet(value); break;
        case 'delayWet': audio.setDelayWet(value); break;
        case 'delayTime': audio.setDelayTime(value); break;
        case 'delayFeedback': audio.setDelayFeedback(value); break;
        case 'chorusWet': audio.setChorusWet(value); break;
        case 'chorusRate': audio.setChorusRate(value); break;
        case 'distortion': audio.setDistortion(value); break;
        case 'tremoloRate': audio.setTremoloRate(value); break;
        case 'tremoloDepth': audio.setTremoloDepth(value); break;
        case 'eqBass': audio.setEQ('bass', value); break;
        case 'eqMid': audio.setEQ('mid', value); break;
        case 'eqTreble': audio.setEQ('treble', value); break;
        case 'masterGain': audio.setMasterGain(value); break;
    }
}

function applyVideoEffectChange(id, value) {
    switch(id) {
        case 'clarity': audio.setClarity(value); break;
        case 'ambience': audio.setAmbience(value); break;
        case 'surround': audio.setSurround(value); break;
        case 'dynamicBoost': audio.setDynamicBoost(value); break;
        case 'bassBoost': audio.setBassBoost(value); break;
    }
}

function setupEffectsPanel() {
    makeEffectsPanel();
    
    document.querySelectorAll('.effect-slider').forEach(slider => {
        const id = slider.dataset.id;
        const category = slider.dataset.category;
        
        slider.addEventListener('input', () => {
            const value = parseFloat(slider.value);
            if (category === 'mic') {
                applyMicEffectChange(id, value);
            } else if (category === 'video') {
                applyVideoEffectChange(id, value);
            }
        });
    });
}

async function init() {
    console.log('🚀 Initializing NovaOke...');
    try {
        await player.init();
        console.log('✅ Player initialized');
        setupEffectsPanel();
        setupEvents();
        renderQueue([], -1, null, null);
        
        showIdleVideo();
        
        showToast('NovaOke ready');
        console.log('✅ NovaOke ready!');
    } catch (e) {
        console.error('❌ Initialization error:', e);
        showToast('Failed to initialize application');
    }
}

init();