/**
 * queue.js
 * Professional queue management system
 * Fixed: Proper auto-advancement when songs end
 */

export class SongQueue {
    constructor() {
        this._items = [];
        this._current = -1;
        this._onChange = [];
        this._onAdvance = [];
        this._onRemove = [];
    }

    onChange(fn) { this._onChange.push(fn); return this; }
    onAdvance(fn) { this._onAdvance.push(fn); return this; }
    onRemove(fn) { this._onRemove.push(fn); return this; }

    _notifyChange() { 
        console.log('Queue changed, items:', this._items.length, 'current:', this._current);
        this._onChange.forEach(fn => fn(this.snapshot())); 
    }
    
    _notifyAdvance() { 
        const current = this.current();
        console.log('Queue advance, current:', current?.title || 'none', 'index:', this._current);
        this._onAdvance.forEach(fn => fn(current)); 
    }
    
    _notifyRemove(song) { 
        console.log('Song removed:', song?.title);
        this._onRemove.forEach(fn => fn(song)); 
    }

    snapshot() { return [...this._items]; }
    current() { return this._items[this._current] ?? null; }
    get currentIndex() { return this._current; }
    get length() { return this._items.length; }
    get hasNext() { 
        return this._current < this._items.length - 1 && this._items.length > 0; 
    }
    get hasPrev() { return this._current > 0; }
    get isEmpty() { return this._items.length === 0; }

    enqueue(song, playNow = false) {
        console.log('Enqueuing:', song.title, 'playNow:', playNow, 'current:', this._current);
        this._items.push(song);
        
        if (playNow || this._current === -1) {
            this._current = this._items.length - 1;
            console.log('Setting current to:', this._current, 'song:', song.title);
            // Important: Notify advance to trigger playback
            this._notifyAdvance();
        }
        
        this._notifyChange();
        return this;
    }

    remove(index) {
        if (index < 0 || index >= this._items.length) return this;
        const removedSong = this._items[index];
        this._items.splice(index, 1);
        
        if (index < this._current) {
            this._current--;
        } else if (index === this._current) {
            // Current song removed
            if (this._items.length === 0) {
                this._current = -1;
                this._notifyAdvance(); // Notify that there's no current song
            } else {
                // Keep current at same index (now points to next song)
                // Don't change _current - it will automatically point to the next item
                if (this._current >= this._items.length) {
                    this._current = this._items.length - 1;
                }
                this._notifyAdvance(); // Notify to play the new current song
            }
        }
        
        this._notifyRemove(removedSong);
        this._notifyChange();
        return this;
    }

    jumpTo(index) {
        if (index < 0 || index >= this._items.length) return null;
        console.log('Jumping to index:', index);
        this._current = index;
        this._notifyAdvance(); // Trigger playback
        this._notifyChange();
        return this.current();
    }

    next() {
        if (!this.hasNext) {
            console.log('No next song available, current:', this._current, 'length:', this._items.length);
            return null;
        }
        console.log('Moving to next song from', this._current, 'to', this._current + 1);
        this._current++;
        const song = this.current();
        console.log('Next song is:', song?.title);
        this._notifyAdvance(); // Trigger playback
        this._notifyChange();
        return song;
    }

    prev() {
        if (!this.hasPrev) return null;
        this._current--;
        this._notifyAdvance(); // Trigger playback
        this._notifyChange();
        return this.current();
    }

    clear() {
        this._items = [];
        this._current = -1;
        this._notifyAdvance(); // Trigger idle video
        this._notifyChange();
        return this;
    }

    /**
     * Remove the currently playing song and play the next one if available
     */
    removeCurrentAndAdvance() {
        console.log('removeCurrentAndAdvance called, current:', this._current, 'length:', this._items.length);
        
        if (this._current < 0 || this._current >= this._items.length) {
            console.log('No current song to remove');
            return this;
        }
        
        const removedSong = this._items[this._current];
        console.log('Removing current song:', removedSong?.title);
        
        // Remove current song
        this._items.splice(this._current, 1);
        
        // Check if there are more songs
        if (this._items.length === 0) {
            // No more songs
            this._current = -1;
            console.log('No more songs in queue, setting current to -1');
        } else if (this._current >= this._items.length) {
            // Was at the end, move to new last
            this._current = this._items.length - 1;
            console.log('Was last song, moved to new last:', this._current);
        }
        // If current is still valid, it points to the next song automatically
        
        const nextSong = this.current();
        console.log('After removal, next song:', nextSong?.title || 'none');
        
        this._notifyRemove(removedSong);
        this._notifyChange();
        
        // CRITICAL: Notify advance to trigger playback of next song
        this._notifyAdvance();
        
        return this;
    }
}