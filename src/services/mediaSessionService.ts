/**
 * Background Audio & Media Session Service
 * Bridges HTML5 Audio/Video playback in VideoPlayerModal with the browser Media Session API
 * and lock-screen / notification controls (play, pause, seekbackward, seekforward, previoustrack, nexttrack).
 */

import { Movie } from '../types';

export function updateMediaSessionMetadata(
  movie: Movie | null,
  isPlaying: boolean,
  currentTime: number,
  duration: number,
  onPlay?: () => void,
  onPause?: () => void,
  onSeekBackward?: () => void,
  onSeekForward?: () => void,
  onPreviousTrack?: () => void,
  onNextTrack?: () => void,
  onSeekTo?: (time: number) => void
): void {
  if (typeof window === 'undefined' || !('navigator' in window)) return;

  const nav = navigator as Navigator & {
    mediaSession?: {
      metadata: MediaMetadata | null;
      playbackState: 'none' | 'paused' | 'playing';
      setActionHandler: (action: string, handler: ((details: any) => void) | null) => void;
      setPositionState?: (state: MediaPositionState) => void;
    };
  };

  if (!nav.mediaSession) return;

  if (!movie) {
    nav.mediaSession.metadata = null;
    nav.mediaSession.playbackState = 'none';
    return;
  }

  const title = movie.title || 'Sacred Worship Track';
  const artist = movie.artistOrChoir || movie.genre || 'Seventh-day Adventist Choirs';
  const album = movie.album || (movie.hymnNumber ? `SDA Hymnal #${movie.hymnNumber}` : 'TUMUTENDEREZE SDA MUSIC');
  const artworkUrl = movie.posterUrl || movie.backdropUrl || '/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png';

  try {
    nav.mediaSession.metadata = new MediaMetadata({
      title,
      artist,
      album,
      artwork: [
        { src: artworkUrl, sizes: '96x96', type: 'image/png' },
        { src: artworkUrl, sizes: '128x128', type: 'image/png' },
        { src: artworkUrl, sizes: '192x192', type: 'image/png' },
        { src: artworkUrl, sizes: '512x512', type: 'image/png' }
      ]
    });
  } catch (err) {
    console.warn('Failed to set MediaMetadata:', err);
  }

  nav.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';

  if (typeof nav.mediaSession.setPositionState === 'function' && duration > 0 && !isNaN(duration) && isFinite(duration)) {
    try {
      nav.mediaSession.setPositionState({
        duration: Math.max(0, duration),
        playbackRate: 1,
        position: Math.min(Math.max(0, currentTime), duration)
      });
    } catch (_) {}
  }

  // Register action handlers once or update them
  try {
    nav.mediaSession.setActionHandler('play', onPlay ? () => onPlay() : null);
    nav.mediaSession.setActionHandler('pause', onPause ? () => onPause() : null);
    nav.mediaSession.setActionHandler('seekbackward', onSeekBackward ? () => onSeekBackward() : null);
    nav.mediaSession.setActionHandler('seekforward', onSeekForward ? () => onSeekForward() : null);
    nav.mediaSession.setActionHandler('previoustrack', onPreviousTrack ? () => onPreviousTrack() : null);
    nav.mediaSession.setActionHandler('nexttrack', onNextTrack ? () => onNextTrack() : null);
    nav.mediaSession.setActionHandler('seekto', onSeekTo ? (details) => {
      if (details && typeof details.seekTime === 'number') {
        onSeekTo(details.seekTime);
      }
    } : null);
  } catch (err) {
    console.warn('Failed to set mediaSession action handlers:', err);
  }
}

export function clearMediaSession(): void {
  if (typeof window === 'undefined' || !('navigator' in window)) return;
  const nav = navigator as Navigator & {
    mediaSession?: {
      metadata: MediaMetadata | null;
      playbackState: 'none' | 'paused' | 'playing';
      setActionHandler: (action: string, handler: any) => void;
    };
  };
  if (nav.mediaSession) {
    nav.mediaSession.metadata = null;
    nav.mediaSession.playbackState = 'none';
    const actions = ['play', 'pause', 'seekbackward', 'seekforward', 'previoustrack', 'nexttrack', 'seekto'];
    actions.forEach((act) => {
      try {
        nav.mediaSession?.setActionHandler(act, null);
      } catch (_) {}
    });
  }
}
