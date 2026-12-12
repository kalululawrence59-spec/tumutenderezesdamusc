import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize,
  Maximize2,
  Minimize,
  ChevronDown,
  X,
  Settings,
  Subtitles,
  Tv,
  Bookmark,
  Check,
  Share2,
  AlertTriangle,
  RefreshCw,
  FolderOpen,
  ExternalLink,
  Download,
  BookOpen,
  Music,
  ListMusic,
  Shuffle,
  Repeat,
  Repeat1,
  Heart
} from 'lucide-react';
import { Movie } from '../types';
import { useMovies } from '../context/MovieContext';
import { useAds } from '../context/AdsContext';
import { sdaHymnalCover } from '../assets/mediaAssets';
import { ArtworkImage } from './ArtworkImage';
import {
  normalizeVideoUrl,
  normalizeMediaImageUrl,
  isUniversalEmbedUrl,
  getUniversalEmbedUrl,
  getLocalVideoUrl,
  getFirebaseStorageVideoUrl,
  isAudioMediaUrl,
  extractCloudBlobId,
  isExpressMediaServerAvailable,
  loadCloudMediaBlobUrl,
  SHARED_APP_ORIGIN,
  FALLBACK_VIDEO_MIRRORS
} from '../services/videoStorage';

interface VideoPlayerModalProps {
  movie: Movie;
  isMinimized: boolean;
  onMinimize: () => void;
  onExpand: () => void;
  onClose: () => void;
  onNext: () => void;
  onPrevious: () => void;
  queueIndex: number;
  queueLength: number;
  queueLabel?: string;
}

const detectIsAudioTrack = (movie: Movie, sourceUrl: string): boolean => {
  return Boolean(
    movie.mediaType === 'audio' ||
      isAudioMediaUrl(sourceUrl) ||
      isAudioMediaUrl(movie.audioUrl) ||
      isAudioMediaUrl(movie.videoUrl) ||
      isAudioMediaUrl(movie.sourceFileName)
  );
};

export const VideoPlayerModal: React.FC<VideoPlayerModalProps> = ({
  movie,
  isMinimized,
  onMinimize,
  onExpand,
  onClose,
  onNext,
  onPrevious,
  queueIndex,
  queueLength,
  queueLabel
}) => {
  const {
    isInWatchlist,
    toggleWatchlist,
    openShare,
    recordWatchHistory,
    downloadMovie,
    downloadTasks,
    playbackQueue,
    isShuffle,
    repeatMode,
    toggleShuffle,
    cycleRepeatMode,
    selectQueueTrack
  } = useMovies();
  const lastHistoryBucketRef = useRef<string>('');
  const inWatchlist = isInWatchlist(movie.id);
  const activeDownload = downloadTasks.find((t) => t.movieId === movie.id && t.status === 'downloading');

  const resolvedInitialUrl =
    (movie.mediaType === 'audio' ? movie.audioUrl || movie.videoUrl : movie.videoUrl || movie.audioUrl) ||
    movie.videoUrl ||
    '';

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Track whether this track change came from a queue Next/Previous/Auto-Advance (skip pre-roll ads)
  const skipNextPreRollRef = useRef<boolean>(false);
  const lastMovieIdRef = useRef<string>(movie.id);
  const autoPlayPendingRef = useRef<boolean>(true);

  // Stream Resolution
  const [streamUrl, setStreamUrl] = useState<string>(() =>
    resolvedInitialUrl ? normalizeVideoUrl(resolvedInitialUrl, movie.title) : ''
  );
  const [fallbackIndex, setFallbackIndex] = useState<number>(0);
  const [isLocalFile, setIsLocalFile] = useState<boolean>(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const [isLoadingCloudBlob, setIsLoadingCloudBlob] = useState<boolean>(false);
  const [needsUserInteraction, setNeedsUserInteraction] = useState<boolean>(false);
  const triedFirebaseRefreshRef = useRef<boolean>(false);
  const triedProdOriginFallbackRef = useRef<boolean>(false);
  const triedCloudBlobRef = useRef<boolean>(false);
  const lastLoadedSrcRef = useRef<string>('');

  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolume] = useState<number>(0.9);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [quality, setQuality] = useState<string>('1080p');
  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isTheaterMode, setIsTheaterMode] = useState<boolean>(false);
  const [showControls, setShowControls] = useState<boolean>(true);
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [showLyricsDrawer, setShowLyricsDrawer] = useState<boolean>(false);
  const [showQueueDrawer, setShowQueueDrawer] = useState<boolean>(false);
  const [resumePrompt, setResumePrompt] = useState<{ time: number; formatted: string } | null>(null);

  // AVOD / Pre-Roll Commercial State (runs once on initial user-triggered modal open if configured, never interrupts sequential playlist tracks)
  const { adsConfig, recordClick, recordPreRollView } = useAds();
  const [isPlayingPreRoll, setIsPlayingPreRoll] = useState<boolean>(() => {
    return Boolean(adsConfig.enabled && adsConfig.preRollAdsEnabled && adsConfig.preRollVideoUrl);
  });
  const [adTimeRemaining, setAdTimeRemaining] = useState<number>(() => adsConfig.preRollDurationSeconds || 12);
  const [canSkipAd, setCanSkipAd] = useState<boolean>(false);

  // Audio / Video View Mode
  const [viewMode, setViewMode] = useState<'video' | 'audio'>(() =>
    detectIsAudioTrack(movie, resolvedInitialUrl) ? 'audio' : 'video'
  );

  const isAudio = viewMode === 'audio';
  const isEmbed = isUniversalEmbedUrl(streamUrl);
  const embedSrc = getUniversalEmbedUrl(streamUrl);

  const getMediaElement = useCallback((): HTMLMediaElement | null => {
    if (isEmbed) return null;
    return isAudio ? audioRef.current : videoRef.current;
  }, [isAudio, isEmbed]);

  // If player is minimized while pre-roll was still showing, start main song right away
  useEffect(() => {
    if (isMinimized && isPlayingPreRoll) {
      setIsPlayingPreRoll(false);
    }
  }, [isMinimized, isPlayingPreRoll]);

  // Keep inactive native media element paused when viewMode switches between audio and video
  useEffect(() => {
    if (isAudio) {
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
    } else {
      if (audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    }
  }, [isAudio]);

  // Clean queue track advances (keeps playback uninterrupted & bypasses pre-roll ad)
  const handleQueueNext = useCallback(() => {
    skipNextPreRollRef.current = true;
    autoPlayPendingRef.current = true;
    onNext();
  }, [onNext]);

  const handleQueuePrevious = useCallback(() => {
    skipNextPreRollRef.current = true;
    autoPlayPendingRef.current = true;
    onPrevious();
  }, [onPrevious]);

  // Clean transition from pre-roll commercial into main audio/video stream
  const startMainMedia = useCallback(() => {
    setIsPlayingPreRoll(false);
    recordPreRollView();
    setTimeout(() => {
      const mediaEl = getMediaElement();
      if (mediaEl) {
        const playPromise = mediaEl.play();
        if (playPromise !== undefined) {
          playPromise
            .then(() => {
              setIsPlaying(true);
              setNeedsUserInteraction(false);
              setPlaybackError(null);
            })
            .catch((err) => {
              console.warn('Playback after commercial notice:', err);
              setIsPlaying(false);
              setNeedsUserInteraction(true);
            });
        }
      }
    }, 80);
  }, [recordPreRollView, getMediaElement]);

  // Pre-roll countdown
  useEffect(() => {
    if (!isPlayingPreRoll) return;

    const timer = setInterval(() => {
      setAdTimeRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          startMainMedia();
          return 0;
        }
        const next = prev - 1;
        const skipThreshold = (adsConfig.preRollDurationSeconds || 12) - (adsConfig.preRollSkipAfterSeconds || 5);
        if (next <= skipThreshold) {
          setCanSkipAd(true);
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPlayingPreRoll, adsConfig.preRollDurationSeconds, adsConfig.preRollSkipAfterSeconds, startMainMedia]);

  const handleSkipAd = () => {
    startMainMedia();
  };

  // On song change: update viewMode, reset progress/errors, resolve stream URL without unmounting audio element
  useEffect(() => {
    let isMounted = true;
    const isNewMovie = lastMovieIdRef.current !== movie.id;
    lastMovieIdRef.current = movie.id;

    const primarySource =
      (movie.mediaType === 'audio' ? movie.audioUrl || movie.videoUrl : movie.videoUrl || movie.audioUrl) ||
      movie.videoUrl ||
      '';

    if (isNewMovie) {
      setViewMode(detectIsAudioTrack(movie, primarySource) ? 'audio' : 'video');
      setShowLyricsDrawer(false);
      setShowSettings(false);
      setResumePrompt(null);

      if (skipNextPreRollRef.current) {
        setIsPlayingPreRoll(false);
        skipNextPreRollRef.current = false;
      }
    }

    setPlaybackError(null);
    setCurrentTime(0);
    setDuration(0);
    setIsBuffering(true);
    setIsLoadingCloudBlob(false);
    autoPlayPendingRef.current = true;
    triedFirebaseRefreshRef.current = false;
    triedProdOriginFallbackRef.current = false;
    triedCloudBlobRef.current = false;
    lastLoadedSrcRef.current = '';

    const initialNormalized = primarySource
      ? normalizeVideoUrl(primarySource, movie.title)
      : movie.storagePath
        ? normalizeVideoUrl(movie.storagePath, movie.title)
        : '';

    const cloudBlobId =
      extractCloudBlobId(initialNormalized) ||
      extractCloudBlobId(movie.storagePath) ||
      extractCloudBlobId(movie.audioUrl) ||
      extractCloudBlobId(movie.videoUrl);

    // Avoid loading a broken /api/videos/stream/... HTML response before checking host availability
    if (!initialNormalized.includes('/api/videos/stream/')) {
      setStreamUrl(initialNormalized);
    }

    const resolveStream = async () => {
      // 1. Check local memory / IndexedDB blob first for zero-latency playback right after upload or cache
      try {
        const localBlobUrl =
          (await getLocalVideoUrl(movie.id)) ||
          (cloudBlobId ? await getLocalVideoUrl(cloudBlobId) : null) ||
          (movie.sourceFileName ? await getLocalVideoUrl(movie.sourceFileName) : null) ||
          (movie.audioUrl ? await getLocalVideoUrl(movie.audioUrl) : null) ||
          (movie.videoUrl ? await getLocalVideoUrl(movie.videoUrl) : null);
        if (isMounted && localBlobUrl) {
          setStreamUrl((prev) => (prev === localBlobUrl ? prev : localBlobUrl));
          setIsLocalFile(true);
          setIsBuffering(false);
          setIsLoadingCloudBlob(false);
          return;
        }
      } catch (e) {
        console.warn('Could not retrieve local media:', e);
      }

      // 2. Internal /api/videos/stream/... path: use Express HTTP 206 streaming when hosted on Express,
      //    or assemble directly from Firestore `media_blobs` when running on static hosting (e.g. tumutenderezesdamusic.site)
      if (initialNormalized && initialNormalized.includes('/api/videos/stream/')) {
        const hasExpressBackend = await isExpressMediaServerAvailable();
        if (!isMounted) return;

        if (hasExpressBackend) {
          setIsLocalFile(false);
          setStreamUrl(initialNormalized);
          const activeEl = getMediaElement();
          if (activeEl && activeEl.currentSrc && activeEl.readyState >= 2) {
            setIsBuffering(false);
          }
          return;
        }

        if (cloudBlobId) {
          triedCloudBlobRef.current = true;
          setIsLoadingCloudBlob(true);
          const assembledUrl = await loadCloudMediaBlobUrl(cloudBlobId, {
            fileNameHint: movie.sourceFileName || movie.title,
            mimeHint: movie.mimeType,
            cacheKey: movie.id
          });
          if (!isMounted) return;
          setIsLoadingCloudBlob(false);
          if (assembledUrl) {
            setStreamUrl(assembledUrl);
            setIsLocalFile(true);
            setIsBuffering(false);
            setPlaybackError(null);
            return;
          }
        }
      }

      // 3. Direct Firebase Storage, Universal Embed, or external Cloud URL
      if (
        initialNormalized &&
        (isUniversalEmbedUrl(initialNormalized) ||
          initialNormalized.includes('dropboxusercontent.com') ||
          initialNormalized.includes('dropbox.com') ||
          initialNormalized.includes('firebasestorage.googleapis.com') ||
          initialNormalized.includes('firebasestorage.app') ||
          initialNormalized.includes('storage.googleapis.com'))
      ) {
        if (isMounted) {
          setIsLocalFile(false);
          setStreamUrl(initialNormalized);
          const activeEl = getMediaElement();
          if (activeEl && activeEl.currentSrc && activeEl.readyState >= 2) {
            setIsBuffering(false);
          }
          return;
        }
      }

      // 4. Fallback cloud:// media blob or Firebase Storage path lookup
      if (cloudBlobId && !triedCloudBlobRef.current) {
        triedCloudBlobRef.current = true;
        setIsLoadingCloudBlob(true);
        const assembledUrl = await loadCloudMediaBlobUrl(cloudBlobId, {
          fileNameHint: movie.sourceFileName || movie.title,
          mimeHint: movie.mimeType,
          cacheKey: movie.id
        });
        if (!isMounted) return;
        setIsLoadingCloudBlob(false);
        if (assembledUrl) {
          setStreamUrl(assembledUrl);
          setIsLocalFile(true);
          setIsBuffering(false);
          setPlaybackError(null);
          return;
        }
      }

      try {
        const firebaseStorageUrl = await getFirebaseStorageVideoUrl(movie.id, movie.storagePath);
        if (isMounted && firebaseStorageUrl) {
          setIsLocalFile(false);
          setStreamUrl(firebaseStorageUrl);
          return;
        }
      } catch (e) {
        console.warn('Firebase Cloud Storage stream resolution warning:', e);
      }

      // 5. Remote URL fallback
      if (isMounted) {
        setIsLocalFile(false);
        setStreamUrl(initialNormalized);
        if (!initialNormalized) {
          setIsBuffering(false);
          setPlaybackError('No audio or video source was found for this track.');
        }
      }
    };

    resolveStream();

    return () => {
      isMounted = false;
    };
  }, [movie.id, movie.videoUrl, movie.audioUrl, movie.storagePath, movie.sourceFileName, movie.mimeType, movie.mediaType, movie.title]);

  // Check saved progress on load (for long sermon videos / concerts)
  useEffect(() => {
    const savedTime = localStorage.getItem(`cinesphere_progress_${movie.id}`);
    if (savedTime) {
      const parsed = parseFloat(savedTime);
      if (parsed > 15 && parsed < movie.durationMinutes * 60 - 30) {
        const mins = Math.floor(parsed / 60);
        const secs = Math.floor(parsed % 60);
        setResumePrompt({
          time: parsed,
          formatted: `${mins}:${secs < 10 ? '0' : ''}${secs}`
        });
      }
    }
  }, [movie.id, movie.durationMinutes]);

  // Save progress locally & sync watch history at most once per 30-second bucket
  useEffect(() => {
    if (currentTime > 5) {
      localStorage.setItem(`cinesphere_progress_${movie.id}`, currentTime.toString());
      const bucketIndex = Math.floor(currentTime / 30);
      if (bucketIndex >= 1) {
        const bucketKey = `${movie.id}:${bucketIndex}`;
        if (lastHistoryBucketRef.current !== bucketKey) {
          lastHistoryBucketRef.current = bucketKey;
          recordWatchHistory(movie, currentTime, false);
        }
      }
    }
  }, [currentTime, movie, recordWatchHistory]);

  // Auto-hide controls in expanded player
  useEffect(() => {
    if (isMinimized) return;
    let timeout: ReturnType<typeof setTimeout>;
    const resetTimer = () => {
      setShowControls(true);
      clearTimeout(timeout);
      if (isPlaying && !playbackError) {
        timeout = setTimeout(() => setShowControls(false), 3500);
      }
    };

    window.addEventListener('mousemove', resetTimer);
    return () => {
      window.removeEventListener('mousemove', resetTimer);
      clearTimeout(timeout);
    };
  }, [isPlaying, playbackError, isMinimized]);

  // Attempt auto-play when streamUrl or track changes (on persistent audio/video element)
  useEffect(() => {
    const mediaEl = getMediaElement();
    if (!mediaEl || isEmbed || isPlayingPreRoll || !streamUrl) return;

    mediaEl.volume = volume;
    mediaEl.muted = isMuted;
    mediaEl.playbackRate = playbackRate;

    if (lastLoadedSrcRef.current !== streamUrl) {
      lastLoadedSrcRef.current = streamUrl;
      try {
        mediaEl.load();
      } catch (_) {}
    }

    const playPromise = mediaEl.play();
    if (playPromise !== undefined) {
      playPromise
        .then(() => {
          setIsPlaying(true);
          setIsBuffering(false);
          setNeedsUserInteraction(false);
          setPlaybackError(null);
        })
        .catch(() => {
          setIsPlaying(false);
          setIsBuffering(false);
          setNeedsUserInteraction(true);
        });
    }
  }, [streamUrl, movie.id, isEmbed, isPlayingPreRoll, isAudio, getMediaElement]);

  // Reflect fullscreen exit via Escape key
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Handle Video / Audio Element Errors cleanly with Firestore cloudBlob reconstruction, same-origin, and local recovery
  const handleVideoError = useCallback(
    async (e?: React.SyntheticEvent<HTMLMediaElement>) => {
      const mediaEl = e?.currentTarget || getMediaElement();
      // Ignore empty src initialization errors
      if (!streamUrl) return;

      const mediaErrCode = mediaEl?.error?.code;
      console.warn(`Media stream error on ${streamUrl}`, mediaErrCode, mediaEl?.error?.message);

      // 0a. If URL pointed at another host's /api/videos/stream/ path (e.g. ais-dev), rewrite to relative same-origin first
      if (/^https?:\/\/[^/]+\/api\/videos\/stream\//i.test(streamUrl) && !streamUrl.startsWith(SHARED_APP_ORIGIN)) {
        const rel = normalizeVideoUrl(streamUrl, movie.title);
        if (rel && rel !== streamUrl) {
          setStreamUrl(rel);
          setPlaybackError(null);
          setIsBuffering(false);
          return;
        }
      }

      // 0b. Try direct client-side Firestore `media_blobs` chunk assembly when cloudBlob ID is present
      const cloudBlobId =
        extractCloudBlobId(streamUrl) ||
        extractCloudBlobId(movie.storagePath) ||
        extractCloudBlobId(movie.audioUrl) ||
        extractCloudBlobId(movie.videoUrl);

      if (cloudBlobId && !triedCloudBlobRef.current) {
        triedCloudBlobRef.current = true;
        setIsLoadingCloudBlob(true);
        setIsBuffering(true);
        const assembledUrl = await loadCloudMediaBlobUrl(cloudBlobId, {
          fileNameHint: movie.sourceFileName || movie.title,
          mimeHint: movie.mimeType,
          cacheKey: movie.id
        });
        setIsLoadingCloudBlob(false);
        if (assembledUrl && assembledUrl !== streamUrl) {
          setStreamUrl(assembledUrl);
          setIsLocalFile(true);
          setPlaybackError(null);
          setIsBuffering(false);
          return;
        }
      }

      // 0c. Only try shared Cloud Run origin if it actually returns media (not an HTML cookie redirect)
      if (
        !triedProdOriginFallbackRef.current &&
        streamUrl.startsWith('/api/videos/stream/') &&
        typeof window !== 'undefined' &&
        window.location.origin !== SHARED_APP_ORIGIN
      ) {
        triedProdOriginFallbackRef.current = true;
        try {
          const sharedUrl = `${SHARED_APP_ORIGIN}${streamUrl}`;
          const headCheck = await fetch(sharedUrl, { method: 'HEAD' });
          const cType = (headCheck.headers.get('content-type') || '').toLowerCase();
          if (headCheck.ok && (cType.startsWith('audio/') || cType.startsWith('video/'))) {
            setStreamUrl(sharedUrl);
            setPlaybackError(null);
            setIsBuffering(false);
            return;
          }
        } catch (_) {}
      }

      // 1. Try local cached blob if available
      try {
        const localBlob =
          (await getLocalVideoUrl(movie.id)) ||
          (cloudBlobId ? await getLocalVideoUrl(cloudBlobId) : null) ||
          (movie.sourceFileName ? await getLocalVideoUrl(movie.sourceFileName) : null);
        if (localBlob && localBlob !== streamUrl) {
          setStreamUrl(localBlob);
          setIsLocalFile(true);
          setPlaybackError(null);
          setIsBuffering(false);
          return;
        }
      } catch (_) {}

      // 2. Refresh Firebase Storage / server storagePath download URL once if stale
      if (!triedFirebaseRefreshRef.current && (movie.storagePath || isAudio)) {
        triedFirebaseRefreshRef.current = true;
        try {
          const freshUrl = await getFirebaseStorageVideoUrl(movie.id, movie.storagePath);
          if (freshUrl && freshUrl !== streamUrl && !freshUrl.includes('/api/videos/stream/')) {
            setStreamUrl(freshUrl);
            setPlaybackError(null);
            setIsBuffering(false);
            return;
          }
        } catch (_) {}
      }

      let friendlyMsg = 'Unable to load this song. Please check your internet connection and tap Retry.';
      if (mediaErrCode === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
        friendlyMsg =
          'This audio/video format is not supported by your browser or the file URL could not be reached. Please ensure an MP3, WAV, M4A, or AAC track was uploaded properly.';
      } else if (mediaErrCode === MediaError.MEDIA_ERR_NETWORK) {
        friendlyMsg = 'Network error interrupted audio loading. Please check your connection and try again.';
      } else if (mediaErrCode === MediaError.MEDIA_ERR_DECODE) {
        friendlyMsg = 'The audio file appears corrupted or uses an unsupported codec on this device.';
      }

      if (streamUrl.includes('/api/videos/stream/')) {
        try {
          const probe = await fetch(streamUrl, { method: 'HEAD' });
          const cType = (probe.headers.get('content-type') || '').toLowerCase();
          if (probe.status === 404 || cType.includes('text/html')) {
            friendlyMsg = cloudBlobId
              ? 'Could not reach the cloud audio stream right now. Please check your internet connection and tap Retry.'
              : 'This earlier file was stored on temporary server storage before permanent cloud database persistence was enabled. Please re-upload it once in Admin Studio so it streams permanently on all websites.';
          }
        } catch (_) {}
      }

      if (
        isAudio ||
        movie.storagePath ||
        streamUrl.startsWith('blob:') ||
        streamUrl.includes('firebasestorage') ||
        streamUrl.includes('/api/videos/stream/')
      ) {
        setPlaybackError(friendlyMsg);
        setIsPlaying(false);
        setIsBuffering(false);
        return;
      }

      if (fallbackIndex < FALLBACK_VIDEO_MIRRORS.length) {
        const nextMirror = FALLBACK_VIDEO_MIRRORS[fallbackIndex];
        setFallbackIndex((prev) => prev + 1);
        setStreamUrl(nextMirror);
        setPlaybackError(null);
        setIsBuffering(false);
      } else {
        setPlaybackError(friendlyMsg);
        setIsPlaying(false);
        setIsBuffering(false);
      }
    },
    [
      fallbackIndex,
      streamUrl,
      movie.id,
      movie.sourceFileName,
      movie.storagePath,
      movie.audioUrl,
      movie.videoUrl,
      movie.mimeType,
      movie.title,
      isAudio,
      getMediaElement
    ]
  );

  // Manual fallback / retry
  const retryCurrentStream = async () => {
    setPlaybackError(null);
    setNeedsUserInteraction(false);
    triedFirebaseRefreshRef.current = false;
    triedProdOriginFallbackRef.current = false;
    triedCloudBlobRef.current = false;

    const cloudBlobId =
      extractCloudBlobId(streamUrl) ||
      extractCloudBlobId(movie.storagePath) ||
      extractCloudBlobId(movie.audioUrl) ||
      extractCloudBlobId(movie.videoUrl);

    if (cloudBlobId && (!streamUrl || !(await isExpressMediaServerAvailable()))) {
      triedCloudBlobRef.current = true;
      setIsBuffering(true);
      setIsLoadingCloudBlob(true);
      const assembled = await loadCloudMediaBlobUrl(cloudBlobId, {
        fileNameHint: movie.sourceFileName || movie.title,
        mimeHint: movie.mimeType,
        cacheKey: movie.id
      });
      setIsLoadingCloudBlob(false);
      setIsBuffering(false);
      if (assembled) {
        setStreamUrl(assembled);
        setIsLocalFile(true);
        return;
      }
    }

    const mediaEl = getMediaElement();
    if (mediaEl) {
      mediaEl.load();
      mediaEl
        .play()
        .then(() => {
          setIsPlaying(true);
          setPlaybackError(null);
        })
        .catch(() => {
          setIsPlaying(false);
          setNeedsUserInteraction(true);
        });
    }
  };

  const switchToBackupStream = () => {
    const nextIdx = (fallbackIndex + 1) % FALLBACK_VIDEO_MIRRORS.length;
    setFallbackIndex(nextIdx);
    setStreamUrl(FALLBACK_VIDEO_MIRRORS[nextIdx]);
    setPlaybackError(null);
    setNeedsUserInteraction(false);
    setIsBuffering(false);
  };

  // Play a local file directly
  const handleSelectLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const url = URL.createObjectURL(file);
      const pickedIsAudio = isAudioMediaUrl(file.name) || file.type.startsWith('audio/');
      setViewMode(pickedIsAudio ? 'audio' : 'video');
      setStreamUrl(url);
      setIsLocalFile(true);
      setPlaybackError(null);
      setNeedsUserInteraction(false);
      setTimeout(() => {
        const el = pickedIsAudio ? audioRef.current : videoRef.current;
        if (el) {
          el.load();
          el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        }
      }, 60);
    }
  };

  const togglePlay = useCallback(() => {
    if (isEmbed) {
      try {
        const cmd = isPlaying ? 'pauseVideo' : 'playVideo';
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: cmd, args: [] }),
          '*'
        );
        setIsPlaying(!isPlaying);
      } catch {
        setIsPlaying(!isPlaying);
      }
      return;
    }

    const mediaEl = getMediaElement();
    if (!mediaEl) return;
    if (mediaEl.paused) {
      mediaEl
        .play()
        .then(() => {
          setIsPlaying(true);
          setNeedsUserInteraction(false);
          setPlaybackError(null);
        })
        .catch((err) => {
          console.warn('Play failed:', err);
          setIsPlaying(false);
          setNeedsUserInteraction(true);
        });
    } else {
      mediaEl.pause();
      setIsPlaying(false);
    }
  }, [getMediaElement, isEmbed, isPlaying]);

  const skip = useCallback(
    (seconds: number) => {
      const mediaEl = getMediaElement();
      if (!mediaEl) return;
      const total = isFinite(mediaEl.duration) && mediaEl.duration > 0 ? mediaEl.duration : duration;
      mediaEl.currentTime = Math.max(0, Math.min(total || 0, mediaEl.currentTime + seconds));
      setCurrentTime(mediaEl.currentTime);
    },
    [getMediaElement, duration]
  );

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement> | React.FormEvent<HTMLInputElement>) => {
    const time = parseFloat((e.target as HTMLInputElement).value);
    if (isNaN(time)) return;
    setCurrentTime(time);
    const mediaEl = getMediaElement();
    if (mediaEl) {
      mediaEl.currentTime = time;
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    setIsMuted(val === 0);
    const mediaEl = getMediaElement();
    if (mediaEl) {
      mediaEl.volume = val;
      mediaEl.muted = val === 0;
    }
  };

  const toggleMute = useCallback(() => {
    const mediaEl = getMediaElement();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (mediaEl) {
      mediaEl.muted = nextMuted;
    }
  }, [getMediaElement, isMuted]);

  const changePlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    const mediaEl = getMediaElement();
    if (mediaEl) {
      mediaEl.playbackRate = rate;
    }
  };

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }, []);

  // MEDIA SESSION API: Background & lock-screen playback controls (Android Chrome, iOS Safari, Desktop)
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    const rawCover =
      normalizeMediaImageUrl(movie.posterUrl) ||
      normalizeMediaImageUrl(movie.coverStoragePath) ||
      normalizeMediaImageUrl(movie.backdropUrl) ||
      sdaHymnalCover;
    const absoluteArtwork = rawCover.startsWith('http') || rawCover.startsWith('blob:') || rawCover.startsWith('data:')
      ? rawCover
      : `${window.location.origin}${rawCover.startsWith('/') ? '' : '/'}${rawCover}`;
    const lowerArt = absoluteArtwork.toLowerCase();
    const artMime = lowerArt.includes('.png')
      ? 'image/png'
      : lowerArt.includes('.webp')
        ? 'image/webp'
        : lowerArt.includes('.jpg') || lowerArt.includes('.jpeg')
          ? 'image/jpeg'
          : undefined;

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: movie.title,
        artist: movie.artistOrChoir || movie.genre || 'TUMUTENDEREZE SDA MUSIC',
        album: movie.album || queueLabel || movie.genre || 'Seventh-day Adventist Sacred Music',
        artwork: [
          { src: absoluteArtwork, sizes: '192x192', ...(artMime ? { type: artMime } : {}) },
          { src: absoluteArtwork, sizes: '512x512', ...(artMime ? { type: artMime } : {}) }
        ]
      });
    } catch (err) {
      console.warn('MediaMetadata setup warning:', err);
    }

    const bindHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Ignore unsupported actions in specific browsers
      }
    };

    bindHandler('play', () => {
      if (isEmbed) {
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
          '*'
        );
        setIsPlaying(true);
      } else {
        getMediaElement()?.play().catch(() => {});
      }
    });

    bindHandler('pause', () => {
      if (isEmbed) {
        iframeRef.current?.contentWindow?.postMessage(
          JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }),
          '*'
        );
        setIsPlaying(false);
      } else {
        getMediaElement()?.pause();
      }
    });

    bindHandler('previoustrack', () => handleQueuePrevious());
    bindHandler('nexttrack', () => handleQueueNext());
    bindHandler('seekbackward', (details) => skip(-(details?.seekOffset || 10)));
    bindHandler('seekforward', (details) => skip(details?.seekOffset || 10));
    bindHandler('seekto', (details) => {
      if (typeof details?.seekTime === 'number') {
        const el = getMediaElement();
        if (el) {
          el.currentTime = details.seekTime;
          setCurrentTime(details.seekTime);
        }
      }
    });
    bindHandler('stop', () => onClose());

    return () => {
      bindHandler('play', null);
      bindHandler('pause', null);
      bindHandler('previoustrack', null);
      bindHandler('nexttrack', null);
      bindHandler('seekbackward', null);
      bindHandler('seekforward', null);
      bindHandler('seekto', null);
      bindHandler('stop', null);
    };
  }, [movie, queueLabel, isEmbed, getMediaElement, handleQueueNext, handleQueuePrevious, skip, onClose]);

  // Keep Media Session playbackState & lock-screen timeline progress synced
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      if (typeof navigator.mediaSession.setPositionState === 'function' && duration > 0 && isFinite(duration)) {
        navigator.mediaSession.setPositionState({
          duration,
          playbackRate: playbackRate || 1,
          position: Math.min(Math.max(0, currentTime), duration)
        });
      }
    } catch {
      // Ignore transient invalid position states
    }
  }, [isPlaying, currentTime, duration, playbackRate]);

  // Keyboard shortcuts (expanded view)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === ' ' || e.key === 'k') {
        if (!isMinimized) {
          e.preventDefault();
          togglePlay();
        }
      } else if (e.key === 'ArrowLeft' && !isMinimized) {
        skip(-10);
      } else if (e.key === 'ArrowRight' && !isMinimized) {
        skip(10);
      } else if (e.key === 'n' && (e.shiftKey || !isMinimized)) {
        handleQueueNext();
      } else if (e.key === 'p' && (e.shiftKey || !isMinimized)) {
        handleQueuePrevious();
      } else if (e.key === 'm' && !isMinimized) {
        toggleMute();
      } else if (e.key === 'f' && !isMinimized) {
        toggleFullscreen();
      } else if (e.key === 'Escape' && !isMinimized) {
        if (document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        } else {
          onMinimize();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay, skip, toggleMute, toggleFullscreen, handleQueueNext, handleQueuePrevious, onMinimize, isMinimized]);

  const formatTime = (seconds: number) => {
    if (!isFinite(seconds) || isNaN(seconds) || seconds < 0) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;
  const coverImage =
    normalizeMediaImageUrl(movie.posterUrl) ||
    normalizeMediaImageUrl(movie.coverStoragePath) ||
    normalizeMediaImageUrl(movie.backdropUrl) ||
    sdaHymnalCover;

  return (
    <div
      onClick={!isMinimized ? (e) => { if (e.target === e.currentTarget) onMinimize(); } : undefined}
      className={
        isMinimized
          ? 'fixed bottom-[56px] left-0 right-0 md:bottom-0 md:left-0 md:right-0 z-40 pointer-events-auto animate-in slide-in-from-bottom-4 duration-200'
          : 'fixed inset-0 z-50 bg-[#050811]/98 flex items-center justify-center p-0 sm:p-4 lg:p-6 backdrop-blur-2xl animate-in fade-in duration-200'
      }
    >
      {/* ONE SHARED PERSISTENT HTML5 AUDIO ELEMENT (Uses sr-only rather than display:none so mobile browsers allow uninterrupted background & lock-screen playback) */}
      <audio
        ref={audioRef}
        key="shared-mazima-audio"
        src={!isEmbed && isAudio && streamUrl ? streamUrl : undefined}
        preload="auto"
        className="sr-only pointer-events-none"
        onPlay={() => {
          autoPlayPendingRef.current = false;
          setIsPlaying(true);
          setNeedsUserInteraction(false);
          setPlaybackError(null);
          setIsBuffering(false);
        }}
        onPause={() => {
          setIsPlaying(false);
          if (audioRef.current && !audioRef.current.ended && document.visibilityState === 'visible') {
            autoPlayPendingRef.current = false;
          }
        }}
        onWaiting={() => setIsBuffering(true)}
        onLoadedData={() => setIsBuffering(false)}
        onCanPlayThrough={() => setIsBuffering(false)}
        onAbort={() => setIsBuffering(false)}
        onCanPlay={() => {
          setIsBuffering(false);
          if (autoPlayPendingRef.current && !isPlayingPreRoll && audioRef.current && audioRef.current.paused) {
            audioRef.current
              .play()
              .then(() => {
                autoPlayPendingRef.current = false;
                setIsPlaying(true);
                setNeedsUserInteraction(false);
                setPlaybackError(null);
              })
              .catch(() => {
                setIsBuffering(false);
                setNeedsUserInteraction(true);
              });
          }
        }}
        onPlaying={() => {
          autoPlayPendingRef.current = false;
          setIsBuffering(false);
        }}
        onError={handleVideoError}
        onTimeUpdate={() => {
          if (audioRef.current) {
            setCurrentTime(audioRef.current.currentTime);
          }
        }}
        onDurationChange={() => {
          if (audioRef.current && isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
            setDuration(audioRef.current.duration);
          }
        }}
        onLoadedMetadata={() => {
          setIsBuffering(false);
          if (audioRef.current) {
            if (isFinite(audioRef.current.duration) && audioRef.current.duration > 0) {
              setDuration(audioRef.current.duration);
            }
            audioRef.current.volume = volume;
            audioRef.current.muted = isMuted;
            audioRef.current.playbackRate = playbackRate;
          }
        }}
        onEnded={() => {
          recordWatchHistory(movie, duration || currentTime, true);
          if (repeatMode === 'one' && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
            return;
          }
          if (repeatMode === 'off' && !isShuffle && queueIndex >= queueLength - 1) {
            setIsPlaying(false);
            return;
          }
          setIsPlaying(false);
          handleQueueNext();
        }}
      />

      {/* Hidden file input for playing any local audio/video file directly */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.weba,.mp4"
        className="hidden"
        onChange={handleSelectLocalFile}
      />

      {/* PERSISTENT PLAYER STAGE (Morphs seamlessly between Expanded Full-Screen & Full-Width Bottom Bar without unmounting media) */}
      <div
        ref={containerRef}
        className={
          isMinimized
            ? 'relative w-full bg-[#070B14]/98 backdrop-blur-2xl border-t border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.75)] overflow-hidden'
            : `relative bg-[#070B14] overflow-hidden flex flex-col justify-center transition-all ${
                isTheaterMode
                  ? 'w-full h-full'
                  : 'w-full h-full sm:h-auto sm:max-w-5xl sm:aspect-video sm:max-h-[90vh] sm:rounded-3xl shadow-2xl border-0 sm:border sm:border-white/10'
              }`
        }
        onMouseMove={() => !isMinimized && setShowControls(true)}
        onTouchStart={() => !isMinimized && setShowControls(true)}
      >
        {/* SHARED PERSISTENT VIDEO / EMBED ELEMENTS (Remain mounted inside player stage so minimization never stops playback) */}
        <div
          className={
            isMinimized
              ? 'w-1 h-1 opacity-0 pointer-events-none fixed -left-[9999px] overflow-hidden'
              : 'relative w-full h-full flex-1 flex items-center justify-center bg-black overflow-hidden select-none'
          }
        >
          {/* 1. EMBEDDED IFRAME (YouTube / Vimeo - Single instance keeps audio uninterrupted across Audio/Video/Mini modes) */}
          {isEmbed && embedSrc && (
            <iframe
              ref={iframeRef}
              key={`embed-${embedSrc}`}
              src={embedSrc}
              title={movie.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
              className={
                viewMode === 'video' && !isMinimized
                  ? 'w-full h-full border-0 relative z-10'
                  : 'w-1 h-1 opacity-0 pointer-events-none absolute -top-96 left-0 -z-50'
              }
            />
          )}

          {/* 2. SHARED PERSISTENT NATIVE VIDEO ELEMENT */}
          {!isEmbed && !isAudio && (
            <video
              ref={videoRef}
              key="shared-mazima-video"
              src={streamUrl || undefined}
              poster={movie.backdropUrl || movie.posterUrl}
              playsInline
              preload="auto"
              className="w-full h-full object-contain cursor-pointer"
              onClick={togglePlay}
              onPlay={() => {
                autoPlayPendingRef.current = false;
                setIsPlaying(true);
                setNeedsUserInteraction(false);
                setPlaybackError(null);
                setIsBuffering(false);
              }}
              onPause={() => {
                setIsPlaying(false);
                if (videoRef.current && !videoRef.current.ended && document.visibilityState === 'visible') {
                  autoPlayPendingRef.current = false;
                }
              }}
              onWaiting={() => setIsBuffering(true)}
              onLoadedData={() => setIsBuffering(false)}
              onCanPlayThrough={() => setIsBuffering(false)}
              onAbort={() => setIsBuffering(false)}
              onCanPlay={() => {
                setIsBuffering(false);
                if (autoPlayPendingRef.current && !isPlayingPreRoll && videoRef.current && videoRef.current.paused) {
                  videoRef.current
                    .play()
                    .then(() => {
                      autoPlayPendingRef.current = false;
                      setIsPlaying(true);
                      setNeedsUserInteraction(false);
                      setPlaybackError(null);
                    })
                    .catch(() => {
                      setIsBuffering(false);
                      setNeedsUserInteraction(true);
                    });
                }
              }}
              onPlaying={() => {
                autoPlayPendingRef.current = false;
                setIsBuffering(false);
              }}
              onError={handleVideoError}
              onTimeUpdate={() => {
                if (videoRef.current) {
                  setCurrentTime(videoRef.current.currentTime);
                }
              }}
              onDurationChange={() => {
                if (videoRef.current && isFinite(videoRef.current.duration) && videoRef.current.duration > 0) {
                  setDuration(videoRef.current.duration);
                }
              }}
              onLoadedMetadata={() => {
                setIsBuffering(false);
                if (videoRef.current) {
                  if (isFinite(videoRef.current.duration) && videoRef.current.duration > 0) {
                    setDuration(videoRef.current.duration);
                  }
                  videoRef.current.volume = volume;
                  videoRef.current.muted = isMuted;
                  videoRef.current.playbackRate = playbackRate;
                }
              }}
              onEnded={() => {
                recordWatchHistory(movie, duration || currentTime, true);
                if (repeatMode === 'one' && videoRef.current) {
                  videoRef.current.currentTime = 0;
                  videoRef.current.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
                  return;
                }
                if (repeatMode === 'off' && !isShuffle && queueIndex >= queueLength - 1) {
                  setIsPlaying(false);
                  return;
                }
                setIsPlaying(false);
                handleQueueNext();
              }}
            />
          )}

          {/* DEDICATED SACRED AUDIO PLAYER VISUAL STAGE (Full-Screen Tidal / Apple Music Style) */}
          {!isMinimized && isAudio && (
            <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-5 pt-16 pb-28 sm:p-10 text-center">
              {/* Ambient Blurred Artwork Background */}
              <div
                className="absolute inset-0 bg-cover bg-center opacity-30 blur-3xl scale-125 pointer-events-none transition-all duration-700"
                style={{ backgroundImage: `url(${coverImage})` }}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#050811]/75 via-[#070B14]/85 to-[#050811] pointer-events-none" />

              {/* Large Square Album Artwork */}
              <div
                className="relative z-10 mb-5 sm:mb-6 group cursor-pointer"
                onClick={isEmbed ? () => setViewMode('video') : togglePlay}
              >
                <div className="relative w-52 h-52 sm:w-64 sm:h-64 md:w-72 md:h-72 rounded-2xl sm:rounded-3xl overflow-hidden border border-white/15 shadow-[0_24px_70px_rgba(0,0,0,0.85)] bg-[#0B1221] flex items-center justify-center">
                  <ArtworkImage
                    src={movie.posterUrl}
                    backdropSrc={movie.backdropUrl}
                    coverStoragePath={movie.coverStoragePath}
                    alt={movie.title}
                    loading="eager"
                    className={`w-full h-full object-cover transition-transform duration-500 ${
                      isPlaying ? 'scale-[1.03]' : 'scale-100 opacity-90'
                    }`}
                  />
                  <div className="absolute inset-0 bg-black/25 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                    <span className="w-14 h-14 rounded-full bg-amber-400 text-[#050811] flex items-center justify-center shadow-2xl">
                      {isPlaying ? <Pause className="w-6 h-6 fill-[#050811]" /> : <Play className="w-6 h-6 fill-[#050811] ml-0.5" />}
                    </span>
                  </div>
                </div>
              </div>

              {/* Track Metadata & Clean Audio Equalizer */}
              <div className="relative z-10 space-y-1.5 max-w-lg mx-auto">
                <p className="text-[11px] sm:text-xs font-bold text-amber-400 tracking-wide">
                  {movie.genre === 'Sermons'
                    ? isEmbed
                      ? 'YouTube SDA Sermon'
                      : 'Tumutendereze SDA Sermon'
                    : isEmbed
                      ? 'YouTube Sacred Audio'
                      : 'Tumutendereze SDA Audio'}
                  {movie.hymnNumber ? ` · Hymn #${movie.hymnNumber}` : ''}
                  {movie.album ? ` · ${movie.album}` : ''}
                </p>

                <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold text-white tracking-tight leading-tight line-clamp-2">
                  {movie.title}
                </h1>

                <p className="text-sm sm:text-base text-blue-300 font-semibold">
                  {movie.artistOrChoir || movie.genre}
                </p>

                {/* Animated Equalizer Bars */}
                <div className="flex items-center justify-center gap-1 h-7 pt-2">
                  {[35, 70, 50, 95, 60, 85, 40, 90, 65, 45, 80, 55].map((h, i) => (
                    <span
                      key={i}
                      className={`w-1 rounded-full transition-all duration-300 ${
                        (isPlaying || isEmbed) && !playbackError ? 'bg-amber-400' : 'bg-slate-600'
                      }`}
                      style={{
                        height:
                          (isPlaying || isEmbed) && !playbackError
                            ? `${Math.max(18, (h * (((i % 3) + 1) * 0.35)) % 100)}%`
                            : '20%',
                        animation:
                          (isPlaying || isEmbed) && !playbackError
                            ? `pulse 0.${6 + (i % 5)}s ease-in-out infinite alternate`
                            : 'none'
                      }}
                    />
                  ))}
                </div>

                {isEmbed && (
                  <button
                    type="button"
                    onClick={() => setViewMode('video')}
                    className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-[#050811] text-xs font-extrabold transition shadow-lg cursor-pointer"
                  >
                    <span>Switch to Video View</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Buffering Spinner (Expanded native player) */}
          {!isMinimized && !isEmbed && isBuffering && !playbackError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 pointer-events-none bg-black/35 backdrop-blur-[2px] z-20 px-4 text-center">
              <div className="w-12 h-12 rounded-full border-4 border-white/20 border-t-amber-400 animate-spin" />
              {isLoadingCloudBlob && (
                <span className="text-xs font-medium text-amber-200 bg-black/75 px-3 py-1 rounded-full border border-amber-500/30">
                  Loading sacred audio stream...
                </span>
              )}
            </div>
          )}

          {/* Click to Play Overlay */}
          {!isMinimized && !isEmbed && (!isPlaying || needsUserInteraction) && !playbackError && !isLoadingCloudBlob && (
            <button
              type="button"
              onClick={togglePlay}
              className="absolute z-20 w-20 h-20 rounded-full bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center shadow-2xl hover:scale-110 active:scale-95 transition-all backdrop-blur-md group"
              title="Click to Play"
            >
              <Play className="w-8 h-8 fill-black translate-x-0.5 group-hover:scale-105 transition-transform" />
            </button>
          )}

          {/* Resilient Error Overlay (padded top & bottom so it never overlaps mobile header or seek bar) */}
          {!isMinimized && !isEmbed && playbackError && (
            <div className="absolute inset-0 z-30 bg-black/92 backdrop-blur-md flex flex-col items-center justify-center pt-28 pb-28 sm:pt-20 sm:pb-24 px-4 sm:px-6 text-center overflow-y-auto animate-in fade-in">
              <div className="flex flex-col items-center space-y-3 sm:space-y-4 my-auto max-w-md w-full">
                <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                  <AlertTriangle className="w-6 h-6 sm:w-7 sm:h-7" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    {isAudio ? 'Sacred Audio Stream Notice' : 'Video Stream Notice'}
                  </h3>
                  <p className="text-xs text-zinc-300 leading-relaxed">{playbackError}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 pt-1">
                  <button
                    type="button"
                    onClick={retryCurrentStream}
                    className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl shadow-lg flex items-center gap-1.5 transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>Retry Stream</span>
                  </button>
                  {queueLength > 1 && (
                    <button
                      type="button"
                      onClick={handleQueueNext}
                      className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-1.5 transition"
                    >
                      <SkipForward className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span>Next Song</span>
                    </button>
                  )}
                  {!isAudio && (
                    <button
                      type="button"
                      onClick={switchToBackupStream}
                      className="px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-1.5 transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      <span>Switch Mirror</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs rounded-xl border border-white/10 flex items-center gap-1.5 transition"
                  >
                    <FolderOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    <span>Select Audio / Video File</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* PERSISTENT FULL-WIDTH DESKTOP BOTTOM PLAYER + MOBILE MINI PLAYER BAR */}
        {isMinimized ? (
          <div className="relative">
            {/* Mobile Progress Hairline */}
            <div className="md:hidden w-full h-1 bg-white/10 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-200"
                style={{ width: `${progressPercent}%` }}
              />
            </div>

            {/* MOBILE COMPACT MINI-PLAYER (< md) */}
            <div className="md:hidden px-3 py-2 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onExpand}
                className="relative w-10 h-10 rounded-xl overflow-hidden bg-[#0F1830] border border-white/15 shrink-0 group focus:outline-none"
                title="Expand Music Player"
              >
                <ArtworkImage
                  src={movie.posterUrl}
                  backdropSrc={movie.backdropUrl}
                  coverStoragePath={movie.coverStoragePath}
                  alt={movie.title}
                  loading="eager"
                  className="w-full h-full object-cover"
                />
              </button>

              <button
                type="button"
                onClick={onExpand}
                className="flex-1 min-w-0 text-left focus:outline-none"
                title="Tap to expand player"
              >
                <p className="text-xs font-bold text-white truncate">{movie.title}</p>
                <div className="flex items-center gap-1.5 text-[11px] text-slate-300 truncate mt-0.5">
                  <span className="text-amber-400 font-medium truncate">
                    {movie.artistOrChoir || movie.genre}
                  </span>
                  {duration > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0 tabular-nums">
                        {formatTime(currentTime)}/{formatTime(duration)}
                      </span>
                    </>
                  )}
                </div>
              </button>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={handleQueuePrevious}
                  className="p-2 rounded-full text-slate-200 hover:text-white min-w-[36px] min-h-[36px] flex items-center justify-center"
                  aria-label="Previous song"
                >
                  <SkipBack className="w-4 h-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-9 h-9 rounded-full bg-amber-400 hover:bg-amber-300 text-[#050811] flex items-center justify-center shadow-md active:scale-95"
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause className="w-4 h-4 fill-[#050811]" /> : <Play className="w-4 h-4 fill-[#050811] ml-0.5" />}
                </button>
                <button
                  type="button"
                  onClick={handleQueueNext}
                  className="p-2 rounded-full text-slate-200 hover:text-white min-w-[36px] min-h-[36px] flex items-center justify-center"
                  aria-label="Next song"
                >
                  <SkipForward className="w-4 h-4 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-full text-slate-400 hover:text-white"
                  aria-label="Close mini player"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* DESKTOP FULL-WIDTH BOTTOM MUSIC PLAYER (md+) */}
            <div className="hidden md:grid md:grid-cols-12 items-center gap-4 px-5 py-2.5 h-[84px]">
              {/* Left: Album Art, Track Info, Favorite */}
              <div className="col-span-4 flex items-center gap-3.5 min-w-0">
                <button
                  type="button"
                  onClick={onExpand}
                  className="relative w-14 h-14 rounded-xl overflow-hidden bg-[#0F1830] border border-white/15 shrink-0 group cursor-pointer"
                  title="Open Full-Screen Player"
                >
                  <ArtworkImage
                    src={movie.posterUrl}
                    backdropSrc={movie.backdropUrl}
                    coverStoragePath={movie.coverStoragePath}
                    alt={movie.title}
                    loading="eager"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </button>

                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={onExpand}
                    className="text-sm font-bold text-white hover:text-amber-300 transition-colors truncate block max-w-full text-left cursor-pointer"
                  >
                    {movie.title}
                  </button>
                  <p className="text-xs text-blue-400 font-medium truncate">
                    {movie.artistOrChoir || movie.genre}
                    {movie.album ? ` · ${movie.album}` : ''}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleWatchlist(movie)}
                  aria-label={inWatchlist ? 'Remove from Favorites' : 'Add to Favorites'}
                  title={inWatchlist ? 'Favorited' : 'Save to Favorites'}
                  className={`p-2 rounded-full transition-colors cursor-pointer shrink-0 ${
                    inWatchlist ? 'text-amber-400 bg-amber-400/10' : 'text-slate-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${inWatchlist ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>
              </div>

              {/* Center: Transport Controls + Live Seek Scrubber */}
              <div className="col-span-4 flex flex-col items-center justify-center gap-1.5">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    title={isShuffle ? 'Shuffle On' : 'Shuffle Off'}
                    aria-label="Toggle Shuffle"
                    className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                      isShuffle ? 'text-amber-400 bg-amber-400/10' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleQueuePrevious}
                    title="Previous Track"
                    aria-label="Previous Track"
                    className="p-1.5 rounded-full text-slate-200 hover:text-white transition-colors cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={togglePlay}
                    title={isPlaying ? 'Pause' : 'Play'}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="w-10 h-10 rounded-full bg-amber-400 hover:bg-amber-300 text-[#050811] flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-[#050811]" />
                    ) : (
                      <Play className="w-4 h-4 fill-[#050811] ml-0.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleQueueNext}
                    title="Next Track"
                    aria-label="Next Track"
                    className="p-1.5 rounded-full text-slate-200 hover:text-white transition-colors cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={cycleRepeatMode}
                    title={`Repeat: ${repeatMode}`}
                    aria-label={`Repeat mode: ${repeatMode}`}
                    className={`p-1.5 rounded-full transition-colors cursor-pointer ${
                      repeatMode !== 'off' ? 'text-amber-400 bg-amber-400/10' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                  </button>
                </div>

                {/* Desktop Live Timeline */}
                {!isEmbed && (
                  <div className="w-full max-w-md flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-400">
                    <span className="w-9 text-right shrink-0">{formatTime(currentTime)}</span>
                    <input
                      type="range"
                      min={0}
                      max={duration > 0 ? duration : 100}
                      step={0.1}
                      value={Math.min(currentTime, duration > 0 ? duration : 100)}
                      onChange={handleSeek}
                      onInput={handleSeek}
                      aria-label="Seek playback position"
                      className="flex-1 h-1 bg-white/15 rounded-full appearance-none cursor-pointer accent-amber-400 hover:h-1.5 transition-all"
                    />
                    <span className="w-9 shrink-0">{formatTime(duration)}</span>
                  </div>
                )}
              </div>

              {/* Right: Queue, Lyrics, Download, Volume, Fullscreen, Close */}
              <div className="col-span-4 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowQueueDrawer(true);
                    setShowLyricsDrawer(false);
                    onExpand();
                  }}
                  className="p-2 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Open Queue"
                  aria-label="Open Queue"
                >
                  <ListMusic className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowLyricsDrawer(true);
                    setShowQueueDrawer(false);
                    onExpand();
                  }}
                  className="p-2 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Hymnal Lyrics"
                  aria-label="Hymnal Lyrics"
                >
                  <BookOpen className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => downloadMovie(movie)}
                  disabled={Boolean(activeDownload)}
                  className="p-2 rounded-full text-slate-300 hover:text-amber-400 hover:bg-white/10 disabled:opacity-60 transition-colors cursor-pointer"
                  title="Download Track"
                  aria-label="Download Track"
                >
                  {activeDownload ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                </button>

                {!isEmbed && (
                  <div className="hidden lg:flex items-center gap-1.5 pl-1 pr-2">
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="p-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
                      title="Mute"
                      aria-label="Mute"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 text-red-400" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={isMuted ? 0 : volume}
                      onChange={handleVolumeChange}
                      aria-label="Volume"
                      className="w-20 h-1 bg-white/20 rounded-full accent-amber-400 cursor-pointer"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={onExpand}
                  className="p-2 rounded-full text-amber-400 hover:text-amber-300 hover:bg-white/10 transition-colors cursor-pointer"
                  title="Expand Full-Screen Player"
                  aria-label="Expand Full-Screen Player"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  title="Close Player"
                  aria-label="Close Player"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* EXPANDED PLAYER OVERLAYS & CONTROLS */
          <>
            {/* Subtitle Display */}
            {subtitlesEnabled && !isEmbed && (
              <div className="absolute bottom-24 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded bg-black/80 text-amber-300 font-sans text-sm md:text-base text-center pointer-events-none select-none drop-shadow z-30">
                [English Subtitles: Sacred Worship Vocals & Instrumentation]
              </div>
            )}

            {/* Resume Prompt Toast */}
            {resumePrompt && !isEmbed && (
              <div className="absolute top-20 left-4 sm:left-6 z-30 flex items-center gap-3 p-3 bg-[#121824]/90 backdrop-blur-md border border-red-500/40 rounded-xl shadow-2xl text-xs text-white">
                <span>Resume from {resumePrompt.formatted}?</span>
                <button
                  onClick={() => {
                    const el = getMediaElement();
                    if (el) {
                      el.currentTime = resumePrompt.time;
                    }
                    setResumePrompt(null);
                  }}
                  className="px-2.5 py-1 bg-red-600 hover:bg-red-500 rounded text-white font-semibold"
                >
                  Resume
                </button>
                <button onClick={() => setResumePrompt(null)} className="text-zinc-400 hover:text-white ml-1">
                  Dismiss
                </button>
              </div>
            )}

            {/* AVOD / PRE-ROLL COMMERCIAL OVERLAY */}
            {isPlayingPreRoll && (
              <div className="absolute inset-0 z-50 bg-black flex flex-col justify-between p-4 sm:p-6 select-none animate-in fade-in">
                <div className="absolute inset-0 overflow-hidden">
                  <video
                    src={adsConfig.preRollVideoUrl}
                    autoPlay
                    playsInline
                    muted={isMuted}
                    onEnded={handleSkipAd}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/60" />
                </div>

                <div className="relative z-10 flex items-center justify-between">
                  <div className="flex items-center gap-2 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-xs text-white">
                    <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                    <span className="font-semibold text-amber-300">Ad 1 of 1</span>
                    <span className="text-zinc-400">·</span>
                    <span className="font-mono text-zinc-300">
                      0:{adTimeRemaining < 10 ? '0' : ''}
                      {adTimeRemaining}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={toggleMute}
                      className="p-2 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/10 transition"
                      title={isMuted ? 'Unmute Ad' : 'Mute Ad'}
                    >
                      {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="p-2 rounded-full bg-black/60 hover:bg-black/80 text-white backdrop-blur-md border border-white/10 transition"
                      title="Close Player"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-1 max-w-md bg-black/60 backdrop-blur-md p-3.5 rounded-2xl border border-white/10">
                    <span className="text-[10px] font-mono tracking-wider text-amber-400 font-bold uppercase">
                      {adsConfig.preRollSponsor || 'Featured Ministry Sponsor'}
                    </span>
                    <h4 className="text-sm sm:text-base font-bold text-white line-clamp-1">
                      {adsConfig.preRollTitle || 'Support TUMUTENDEREZE SDA MUSIC Sacred Streaming'}
                    </h4>
                    <p className="text-xs text-zinc-400 line-clamp-1">
                      Music will begin automatically after commercial.
                    </p>
                    {adsConfig.preRollClickUrl && (
                      <button
                        type="button"
                        onClick={() => recordClick(adsConfig.preRollClickUrl)}
                        className="inline-flex items-center gap-1.5 text-xs text-amber-300 hover:text-amber-200 font-semibold mt-1"
                      >
                        <span>Visit Sponsor</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={handleSkipAd}
                      className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-semibold text-xs rounded-xl border border-white/20 transition backdrop-blur-md active:scale-95"
                    >
                      <span>Skip to Track</span>
                    </button>

                    {canSkipAd ? (
                      <button
                        type="button"
                        onClick={handleSkipAd}
                        className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs sm:text-sm rounded-xl shadow-2xl flex items-center gap-2 border border-amber-400/30 transition transform hover:scale-105 active:scale-95"
                      >
                        <span>Skip Ad</span>
                        <RotateCw className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="px-4 py-2 bg-black/70 backdrop-blur-md border border-white/20 text-zinc-300 text-xs font-medium rounded-xl">
                        Skip in{' '}
                        {Math.max(
                          1,
                          adTimeRemaining -
                            ((adsConfig.preRollDurationSeconds || 12) - (adsConfig.preRollSkipAfterSeconds || 5))
                        )}
                        s
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Top Floating Bar: Minimize, Close, Track Title, Queue Progress & Actions */}
            <div
              className={`absolute top-0 inset-x-0 p-3 sm:p-4 md:p-6 bg-gradient-to-b from-black/90 via-black/55 to-transparent flex flex-wrap items-center justify-between gap-2 transition-opacity duration-300 z-40 ${
                showControls || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0 max-w-full sm:max-w-[55%]">
                {/* Minimize to Floating Mini Player (keeps music playing!) */}
                <button
                  type="button"
                  onClick={onMinimize}
                  className="p-2 rounded-full bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-300 hover:text-amber-200 transition-colors shrink-0"
                  title="Minimize Player & Keep Playing (Esc)"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 rounded-full bg-white/10 hover:bg-red-500/30 text-white transition-colors shrink-0"
                  title="Stop & Close Player"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm sm:text-base md:text-lg font-bold text-white tracking-tight leading-none truncate">
                      {movie.title}
                    </h2>
                    {movie.hymnNumber && (
                      <span className="bg-amber-500/90 text-black font-black text-[10px] px-2 py-0.5 rounded uppercase shrink-0">
                        Hymn #{movie.hymnNumber}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-zinc-400 mt-1 truncate">
                    <span className="text-amber-300 font-semibold truncate">{movie.artistOrChoir || movie.genre}</span>
                    {queueLength > 1 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-zinc-300 font-mono text-[11px] shrink-0">
                          <ListMusic className="w-3 h-3 text-amber-400" />
                          <span>
                            {queueIndex + 1}/{queueLength}
                          </span>
                        </span>
                      </>
                    )}
                    <span aria-hidden="true" className="hidden sm:inline">
                      ·
                    </span>
                    <span className="text-amber-400 font-semibold hidden sm:inline">{quality}</span>
                    {isLocalFile && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-400 text-[10px] bg-emerald-500/10 px-1.5 py-0.5 rounded font-medium">
                          Local Device Stream
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-1.5 sm:gap-2">
                {/* View Mode Switcher (Video vs Audio) */}
                <div className="flex items-center bg-black/70 border border-white/20 rounded-full p-0.5 text-[11px] sm:text-xs shadow-lg backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => setViewMode('video')}
                    className={`px-2.5 sm:px-3 py-1 rounded-full font-bold transition flex items-center gap-1 cursor-pointer ${
                      viewMode === 'video' ? 'bg-amber-500 text-black shadow' : 'text-zinc-300 hover:text-white'
                    }`}
                    title="Watch Video"
                  >
                    <span>Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('audio')}
                    className={`px-2.5 sm:px-3 py-1 rounded-full font-bold transition flex items-center gap-1 cursor-pointer ${
                      viewMode === 'audio' ? 'bg-amber-500 text-black shadow' : 'text-zinc-300 hover:text-white'
                    }`}
                    title="Listen in Sacred Audio Mode"
                  >
                    <span>Audio</span>
                  </button>
                </div>

                {/* Queue Drawer Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setShowQueueDrawer((prev) => !prev);
                    setShowLyricsDrawer(false);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors shadow cursor-pointer ${
                    showQueueDrawer ? 'bg-amber-400 text-[#050811]' : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                  title="View Playback Queue"
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Queue ({queueLength})</span>
                </button>

                {/* Sing-Along Hymnal Lyrics Toggle */}
                <button
                  type="button"
                  onClick={() => {
                    setShowLyricsDrawer((prev) => !prev);
                    setShowQueueDrawer(false);
                  }}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-colors shadow cursor-pointer ${
                    showLyricsDrawer ? 'bg-amber-400 text-[#050811]' : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                  title="Toggle Hymnal Lyrics"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{showLyricsDrawer ? 'Hide Lyrics' : 'Lyrics'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => downloadMovie(movie)}
                  disabled={Boolean(activeDownload)}
                  className="px-2.5 sm:px-3 py-1.5 rounded-full bg-blue-700 hover:bg-blue-600 disabled:opacity-75 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow cursor-pointer"
                  title={`Download ${movie.title}`}
                >
                  {activeDownload ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{activeDownload.percent}%</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Download</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => toggleWatchlist(movie)}
                  className={`p-2 rounded-full backdrop-blur-md text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    inWatchlist
                      ? 'bg-amber-400/20 text-amber-400 border border-amber-400/40'
                      : 'bg-white/10 hover:bg-white/20 text-white'
                  }`}
                  title={inWatchlist ? 'Favorited in Playlist' : 'Save to Favorites'}
                >
                  <Heart className={`w-4 h-4 ${inWatchlist ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => openShare(movie)}
                  className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                  title="Share Track"
                >
                  <Share2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bottom Control Bar */}
            <div
              className={`absolute bottom-0 inset-x-0 p-3.5 sm:p-4 md:p-6 bg-gradient-to-t from-black/95 via-black/75 to-transparent transition-opacity duration-300 space-y-2.5 z-40 ${
                showControls || !isPlaying || isEmbed ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              {/* Progress Timeline Scrubber (Native HTML5 audio/video) */}
              {!isEmbed && (
                <div className="relative group/scrubber flex items-center">
                  <input
                    type="range"
                    min={0}
                    max={duration > 0 ? duration : 100}
                    step={0.1}
                    value={Math.min(currentTime, duration > 0 ? duration : 100)}
                    onChange={handleSeek}
                    onInput={handleSeek}
                    className="w-full h-2 sm:h-1.5 bg-white/25 rounded-lg appearance-none cursor-pointer accent-amber-400 hover:h-2.5 transition-all touch-none"
                  />
                </div>
              )}

              {/* Controls Row */}
              <div className="flex items-center justify-between text-white pt-0.5">
                {/* Left Transport Controls (Shuffle, Previous, Play/Pause, Next, Repeat, Time) */}
                <div className="flex items-center gap-1 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    className={`p-2 rounded-full transition-colors cursor-pointer ${
                      isShuffle ? 'text-amber-400 bg-amber-400/15' : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                    title={isShuffle ? 'Shuffle On' : 'Shuffle Off'}
                    aria-label="Toggle Shuffle"
                  >
                    <Shuffle className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleQueuePrevious}
                    className="p-2 rounded-full text-zinc-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    title="Previous Song (Shift+P)"
                  >
                    <SkipBack className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                  </button>

                  {!isEmbed && (
                    <button
                      type="button"
                      onClick={() => skip(-10)}
                      className="hidden sm:inline-flex p-1.5 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                      title="Rewind 10s (←)"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={togglePlay}
                    className="p-2.5 rounded-full bg-amber-400 hover:bg-amber-300 text-[#050811] transition-colors shadow-lg cursor-pointer"
                    title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                  >
                    {isPlaying ? <Pause className="w-5 h-5 fill-[#050811]" /> : <Play className="w-5 h-5 fill-[#050811] ml-0.5" />}
                  </button>

                  {!isEmbed && (
                    <button
                      type="button"
                      onClick={() => skip(10)}
                      className="hidden sm:inline-flex p-1.5 text-zinc-300 hover:text-white transition-colors cursor-pointer"
                      title="Forward 10s (→)"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleQueueNext}
                    className="p-2 rounded-full text-zinc-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    title="Next Song (Shift+N)"
                  >
                    <SkipForward className="w-4 h-4 sm:w-5 sm:h-5 fill-current" />
                  </button>

                  <button
                    type="button"
                    onClick={cycleRepeatMode}
                    className={`p-2 rounded-full transition-colors cursor-pointer ${
                      repeatMode !== 'off' ? 'text-amber-400 bg-amber-400/15' : 'text-slate-300 hover:text-white hover:bg-white/10'
                    }`}
                    title={`Repeat: ${repeatMode}`}
                    aria-label={`Repeat mode: ${repeatMode}`}
                  >
                    {repeatMode === 'one' ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
                  </button>

                  {/* Volume Slider */}
                  {!isEmbed && (
                    <div className="hidden sm:flex items-center gap-1.5 group/vol pl-1">
                      <button
                        type="button"
                        onClick={toggleMute}
                        className="p-1.5 text-zinc-300 hover:text-white transition-colors"
                        title="Mute (M)"
                      >
                        {isMuted || volume === 0 ? (
                          <VolumeX className="w-4 h-4 text-red-400" />
                        ) : (
                          <Volume2 className="w-4 h-4" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={isMuted ? 0 : volume}
                        onChange={handleVolumeChange}
                        className="w-16 sm:w-20 h-1 bg-white/20 rounded accent-white cursor-pointer"
                      />
                    </div>
                  )}

                  {/* Time Display */}
                  {!isEmbed && (
                    <div className="text-[11px] sm:text-xs font-mono text-zinc-200 pl-1">
                      <span>{formatTime(currentTime)}</span>
                      <span className="text-zinc-500 mx-1">/</span>
                      <span className="text-zinc-400">{formatTime(duration)}</span>
                    </div>
                  )}
                </div>

                {/* Right Controls */}
                <div className="flex items-center gap-1.5 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={onMinimize}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 text-xs font-semibold flex items-center gap-1 transition-colors"
                    title="Minimize to Floating Mini Player"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline text-[11px]">Mini Player</span>
                  </button>

                  {/* Download Track Button */}
                  <button
                    type="button"
                    onClick={() => downloadMovie(movie)}
                    disabled={Boolean(activeDownload)}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-75 text-white text-xs font-bold flex items-center gap-1 transition-colors"
                    title="Download sacred track to device"
                  >
                    {activeDownload ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span className="text-[11px]">{activeDownload.percent}%</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span className="hidden md:inline text-[11px]">Download</span>
                      </>
                    )}
                  </button>

                  {!isEmbed && (
                    <>
                      {/* Subtitles Toggle */}
                      <button
                        type="button"
                        onClick={() => setSubtitlesEnabled(!subtitlesEnabled)}
                        className={`p-1.5 rounded transition-colors text-xs font-bold ${
                          subtitlesEnabled ? 'bg-white text-black' : 'text-zinc-300 hover:text-white'
                        }`}
                        title="Toggle Subtitles"
                      >
                        <Subtitles className="w-4 h-4" />
                      </button>

                      {/* Settings Dropdown: Speed & Quality */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setShowSettings(!showSettings)}
                          className="p-1.5 text-zinc-300 hover:text-white transition-colors"
                          title="Playback Settings"
                        >
                          <Settings className="w-4 h-4" />
                        </button>

                        {showSettings && (
                          <div className="absolute bottom-full right-0 mb-2 w-48 p-3 bg-[#121824] border border-white/10 rounded-xl shadow-2xl space-y-3 z-50 text-xs">
                            <div>
                              <span className="text-zinc-400 font-semibold block mb-1">Playback Speed</span>
                              <div className="grid grid-cols-3 gap-1">
                                {[0.75, 1, 1.25, 1.5, 2].map((rate) => (
                                  <button
                                    key={rate}
                                    onClick={() => changePlaybackRate(rate)}
                                    className={`px-1.5 py-1 rounded ${
                                      playbackRate === rate
                                        ? 'bg-red-600 text-white font-bold'
                                        : 'bg-white/5 hover:bg-white/10 text-zinc-300'
                                    }`}
                                  >
                                    {rate}x
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="border-t border-white/10 pt-2">
                              <span className="text-zinc-400 font-semibold block mb-1">Quality</span>
                              <div className="space-y-1">
                                {['1080p Full HD', '720p HD', '480p SD'].map((q) => (
                                  <button
                                    key={q}
                                    onClick={() => {
                                      setQuality(q.split(' ')[0]);
                                      setShowSettings(false);
                                    }}
                                    className={`w-full text-left px-2 py-1 rounded flex items-center justify-between ${
                                      quality === q.split(' ')[0]
                                        ? 'text-amber-400 font-bold bg-white/5'
                                        : 'text-zinc-300 hover:bg-white/5'
                                    }`}
                                  >
                                    <span>{q}</span>
                                    {quality === q.split(' ')[0] && <Check className="w-3 h-3 text-amber-400" />}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {/* Theater Mode Toggle */}
                  <button
                    type="button"
                    onClick={() => setIsTheaterMode(!isTheaterMode)}
                    className={`p-1.5 transition-colors hidden md:block ${
                      isTheaterMode ? 'text-amber-400' : 'text-zinc-300 hover:text-white'
                    }`}
                    title="Theater Mode"
                  >
                    <Tv className="w-4 h-4" />
                  </button>

                  {/* Fullscreen Toggle */}
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    className="p-1.5 text-zinc-300 hover:text-white transition-colors"
                    title="Fullscreen (F)"
                  >
                    {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Sacred Hymnal Lyrics Drawer (Sing-Along Mode) */}
            {showLyricsDrawer && (
              <div className="absolute top-0 right-0 bottom-0 w-full sm:w-80 md:w-96 bg-[#080C14]/95 backdrop-blur-xl border-l border-white/15 p-5 z-50 overflow-y-auto shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-amber-400" />
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                        {movie.hymnNumber ? `SDA Hymnal #${movie.hymnNumber}` : 'Hymn / Song Lyrics'}
                      </span>
                    </div>
                    <button
                      onClick={() => setShowLyricsDrawer(false)}
                      className="p-1 rounded-full bg-white/10 hover:bg-white/20 text-zinc-300 hover:text-white transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div>
                    <h3 className="text-base font-bold text-white">{movie.title}</h3>
                    <p className="text-xs text-amber-300/80 font-medium">
                      {movie.artistOrChoir || 'Seventh-day Adventist Choir'}
                    </p>
                  </div>

                  <div className="space-y-4 text-xs sm:text-sm text-zinc-200 leading-relaxed font-sans whitespace-pre-line bg-black/40 p-4 rounded-xl border border-white/5 max-h-[55vh] overflow-y-auto">
                    {movie.lyrics ? (
                      movie.lyrics
                    ) : (
                      <div className="space-y-3 text-center py-6 text-zinc-400">
                        <Music className="w-8 h-8 mx-auto text-amber-400/50" />
                        <p>Sing along to the melody of this sacred praise.</p>
                        <p className="text-xs text-zinc-500">
                          Lyrics can be submitted or edited via Admin Studio.
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 text-[11px] text-zinc-400 flex items-center justify-between">
                  <span>TUMUTENDEREZE SDA MUSIC Hymnal</span>
                  <span className="text-amber-400 font-semibold">Sabbath Worship</span>
                </div>
              </div>
            )}

            {/* Playback Queue Drawer */}
            {showQueueDrawer && (
              <div className="absolute top-0 right-0 bottom-0 w-full sm:w-80 md:w-96 bg-[#070B14]/98 backdrop-blur-2xl border-l border-white/15 p-5 z-50 overflow-y-auto shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">
                <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-3 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <ListMusic className="w-4 h-4 text-amber-400 shrink-0" />
                    <div className="min-w-0">
                      <span className="text-xs font-bold uppercase tracking-wider text-amber-300 block truncate">
                        Up Next · {queueLabel || 'Worship Queue'}
                      </span>
                      <span className="text-[11px] text-slate-400 tabular-nums">
                        {queueIndex + 1} of {queueLength} tracks
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQueueDrawer(false)}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-zinc-300 hover:text-white transition-colors shrink-0"
                    aria-label="Close queue drawer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {(playbackQueue.length > 0 ? playbackQueue : [movie]).map((qItem, idx) => {
                    const isCurrent = qItem.id === movie.id;
                    return (
                      <button
                        key={qItem.id}
                        type="button"
                        onClick={() => {
                          selectQueueTrack(qItem);
                          autoPlayPendingRef.current = true;
                        }}
                        className={`w-full p-2.5 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-700/35 border border-amber-400/50'
                            : 'bg-white/[0.03] hover:bg-white/[0.08] border border-transparent'
                        }`}
                      >
                        <span className="w-5 text-center text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                          {isCurrent ? '▶' : idx + 1}
                        </span>
                        <ArtworkImage
                          src={qItem.posterUrl}
                          backdropSrc={qItem.backdropUrl}
                          coverStoragePath={qItem.coverStoragePath}
                          alt={qItem.title}
                          className="w-10 h-10 rounded-lg object-cover shrink-0 border border-white/10"
                        />
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-bold truncate ${
                              isCurrent ? 'text-amber-300' : 'text-white'
                            }`}
                          >
                            {qItem.title}
                          </p>
                          <p className="text-[11px] text-slate-400 truncate">
                            {qItem.artistOrChoir || qItem.genre}
                          </p>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                          {qItem.durationMinutes}m
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
