/**
 * youtube.js
 * Professional YouTube integration for NovaOke
 * Filters unavailable videos and returns all related results
 */

import { CONFIG } from './config.js';

export async function searchYouTube(query) {
    if (!query.trim()) throw new Error('Empty query');

    const q = encodeURIComponent(`${query.trim()} ${CONFIG.YT_SEARCH_SUFFIX}`);
    // Request maximum results (50 is YouTube API max)
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${q}&type=video&maxResults=50&key=${CONFIG.YT_API_KEY}&videoEmbeddable=true&videoSyndicated=true`;

    try {
        const res = await fetch(url);
        const data = await res.json();

        if (data.error) throw new Error(data.error.message);

        // Get all video IDs to check availability
        const videoIds = (data.items || [])
            .filter(item => item.id?.videoId)
            .map(item => item.id.videoId)
            .join(',');
        
        // Check which videos are available/playable
        let availableIds = new Set();
        if (videoIds) {
            const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=status,contentDetails&id=${videoIds}&key=${CONFIG.YT_API_KEY}`;
            try {
                const detailsRes = await fetch(detailsUrl);
                const detailsData = await detailsRes.json();
                
                if (detailsData.items) {
                    detailsData.items.forEach(item => {
                        // Filter out:
                        // - Private videos
                        // - Deleted videos
                        // - Region-restricted videos
                        // - Videos with embedding disabled
                        // - Age-restricted videos
                        const isAvailable = 
                            item.status?.uploadStatus === 'processed' &&
                            item.status?.privacyStatus === 'public' &&
                            item.status?.embeddable !== false &&
                            !item.status?.ageRestricted &&
                            !item.contentDetails?.regionRestriction?.blocked?.length;
                        
                        if (isAvailable) {
                            availableIds.add(item.id);
                        }
                    });
                }
            } catch (e) {
                console.warn('Could not verify video availability, showing all:', e);
                // If we can't verify, show all to avoid false filtering
                (data.items || []).forEach(item => {
                    if (item.id?.videoId) availableIds.add(item.id.videoId);
                });
            }
        }

        // Filter and map results
        const filteredResults = (data.items || [])
            .filter(item => {
                // Must have videoId
                if (!item.id?.videoId) return false;
                // Must be available
                if (availableIds.size > 0 && !availableIds.has(item.id.videoId)) {
                    console.log('Filtered out unavailable video:', item.snippet?.title);
                    return false;
                }
                return true;
            })
            .map(item => ({
                videoId: item.id.videoId,
                title: decodeHtmlEntities(item.snippet.title),
                channel: decodeHtmlEntities(item.snippet.channelTitle),
                thumb: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url || '',
            }));

        console.log(`Search returned ${filteredResults.length} available videos out of ${data.items?.length || 0} total`);
        return filteredResults;
    } catch (error) {
        console.error('Search error:', error);
        throw error;
    }
}

export class YouTubePlayer {
    constructor(containerId) {
        this._containerId = containerId;
        this._player = null;
        this._ready = false;
        this._callbacks = {};
        this._currentId = null;
        this._lastState = -1;
    }

    init() {
        return new Promise((resolve, reject) => {
            if (this._ready && this._player) {
                resolve();
                return;
            }

            const go = () => {
                try {
                    this._player = new window.YT.Player(this._containerId, {
                        width: '100%',
                        height: '100%',
                        playerVars: {
                            autoplay: 0,
                            controls: 0,
                            modestbranding: 1,
                            rel: 0,
                            iv_load_policy: 3,
                            playsinline: 1,
                            disablekb: 1,
                            fs: 0,
                        },
                        events: {
                            onReady: () => {
                                console.log('YT.Player onReady fired');
                                this._ready = true;
                                this._emit('ready');
                                resolve();
                            },
                            onStateChange: (e) => {
                                console.log('YT state change:', e.data, this._stateName(e.data));
                                this._lastState = e.data;
                                this._onStateChange(e);
                            },
                            onError: (e) => {
                                console.error('YT error:', e.data);
                                this._emit('error', e.data);
                            },
                        },
                    });
                } catch (error) {
                    console.error('Failed to create YT.Player:', error);
                    reject(error);
                }
            };

            if (window.YT?.Player) {
                go();
                return;
            }

            const prev = window.onYouTubeIframeAPIReady;
            window.onYouTubeIframeAPIReady = () => {
                console.log('YouTube IFrame API ready');
                prev?.();
                go();
            };

            if (!document.querySelector('script[src*="youtube.com/iframe_api"]')) {
                const s = document.createElement('script');
                s.src = 'https://www.youtube.com/iframe_api';
                document.head.appendChild(s);
            }
        });
    }

    _stateName(state) {
        const names = {
            '-1': 'UNSTARTED',
            '0': 'ENDED',
            '1': 'PLAYING',
            '2': 'PAUSED',
            '3': 'BUFFERING',
            '5': 'CUED',
        };
        return names[state] || `UNKNOWN(${state})`;
    }

    _onStateChange({ data }) {
        const S = window.YT?.PlayerState ?? {};
        
        if (data === (S.PLAYING ?? 1)) {
            this._emit('playing');
        } else if (data === (S.PAUSED ?? 2)) {
            this._emit('paused');
        } else if (data === (S.ENDED ?? 0)) {
            this._emit('ended');
        } else if (data === (S.BUFFERING ?? 3)) {
            this._emit('buffering');
        } else if (data === (S.CUED ?? 5)) {
            this._emit('cued');
        }
    }

    load(videoId) {
        console.log('Loading video:', videoId);
        if (this._ready) {
            this._currentId = videoId;
            try {
                this._player.loadVideoById({
                    videoId: videoId,
                    startSeconds: 0,
                });
            } catch (error) {
                console.error('Error loading video:', error);
                this._emit('error', 100);
            }
        } else {
            console.warn('Player not ready, cannot load video');
        }
    }

    play() {
        console.log('Play called, ready:', this._ready);
        if (this._ready) {
            try {
                this._player.playVideo();
            } catch (error) {
                console.error('Error playing video:', error);
            }
        }
    }
    
    pause() { 
        if (this._ready) this._player.pauseVideo(); 
    }
    
    stop() { 
        if (this._ready) this._player.stopVideo(); 
    }
    
    seekTo(sec) { 
        if (this._ready) this._player.seekTo(sec, true); 
    }
    
    getCurrentTime() { 
        return this._ready ? (this._player.getCurrentTime() || 0) : 0; 
    }
    
    getDuration() { 
        return this._ready ? (this._player.getDuration() || 0) : 0; 
    }
    
    getVideoId() { 
        return this._currentId; 
    }
    
    getState() { 
        return this._ready ? this._player.getPlayerState() : -1; 
    }
    
    getPlayer() { 
        return this._player; 
    }

    on(event, fn) {
        if (!this._callbacks[event]) this._callbacks[event] = [];
        this._callbacks[event].push(fn);
        return this;
    }

    off(event, fn) {
        if (!this._callbacks[event]) return;
        this._callbacks[event] = this._callbacks[event].filter(f => f !== fn);
    }

    _emit(event, data) {
        (this._callbacks[event] || []).forEach(fn => {
            try {
                fn(data);
            } catch (error) {
                console.error(`Error in ${event} callback:`, error);
            }
        });
    }
}

function decodeHtmlEntities(str) {
    const el = document.createElement('textarea');
    el.innerHTML = str;
    return el.value;
}