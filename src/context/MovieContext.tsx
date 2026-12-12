import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { 
  collection, 
  doc, 
  onSnapshot, 
  setDoc, 
  deleteDoc, 
  updateDoc, 
  increment,
  getDoc,
  getDocs,
  query,
  orderBy 
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  sanitizeFirestoreData,
  isFirestoreWriteQuotaExhausted,
  markFirestoreWriteQuotaExhausted,
  isQuotaExceededError,
  executeFirestoreWrite
} from '../firebase/config';
import { Movie, WatchlistItem, Recommendation, GenreType, WatchHistoryItem, RecommendedMovie } from '../types';
import { INITIAL_MOVIES } from '../data/seedMovies';
import { useAuth } from './AuthContext';
import { computePersonalizedRecommendations, RecommendationResults } from '../services/recommendationEngine';
import { sdaHymnalCover } from '../assets/mediaAssets';
import {
  normalizeVideoUrl,
  normalizeMediaImageUrl,
  clearAllStoredVideos,
  deleteLocalVideo,
  uploadToBuiltInServer,
  uploadMediaToFirebaseStorage,
  isFirebaseStorageUnavailableError,
  storeLocalVideo,
  registerLocalVideoBlob,
  uploadDeviceImage,
  downloadMovieVideo,
  deleteCloudMediaBlob,
  isSupportedAudioFile,
  isAudioMediaUrl,
  ResumableUploadController,
  UploadProgressInfo
} from '../services/videoStorage';

export interface DownloadTask {
  id: string;
  movieId: string;
  title: string;
  filename: string;
  percent: number;
  receivedBytes: number;
  totalBytes: number;
  status: 'downloading' | 'completed' | 'error';
  errorMessage?: string;
}

export interface BackgroundUploadTask {
  id: string;
  title: string;
  fileName: string;
  type: 'video' | 'image';
  destination?: 'server' | 'firebase' | 'local';
  progress: number;
  bytesTransferred?: number;
  totalBytes?: number;
  speedMBps?: number;
  timeRemainingSec?: number;
  status: 'uploading' | 'paused' | 'waiting_network' | 'completed' | 'error';
  statusMessage?: string;
  resumedFromBytes?: number;
  errorMessage?: string;
  movieId?: string;
  resultUrl?: string;
  startedAt: string;
  controller?: ResumableUploadController;
}

// Cutoff timestamp to ensure all previously existing/demo tracks before this reset are purged
const PURGE_BEFORE_TIMESTAMP = '2026-11-14T08:27:30.000Z';
const LEGACY_SEED_IDS = new Set([
  'movie-kazinga-saga-1',
  'movie-action-1',
  'movie-action-2',
  'movie-action-3',
  'movie-comedy-1',
  'movie-comedy-2',
  'movie-comedy-3',
  'movie-horror-1',
  'movie-horror-2',
  'movie-horror-3',
  'movie-scifi-1',
  'sda-track-reka-tusabe',
  'sda-track-1',
  'sda-track-2',
  'sda-track-3',
  'sda-track-4',
  'sda-track-5',
  'movie-mwccm1hw-zbla',
  'movie-mwcct0r9-4qa9',
  'movie-mweway8l-rmj6',
  'movie-mwezfgsc-tdg0',
  'movie-mwf0y0uz-7ain'
]);

interface MovieContextType {
  movies: Movie[];
  allMovies: Movie[];
  draftMovies: Movie[];
  watchlist: WatchlistItem[];
  watchHistory: WatchHistoryItem[];
  recommendations: Recommendation[];
  isLoadingMovies: boolean;
  selectedGenre: GenreType | 'All';
  searchQuery: string;
  activeMovie: Movie | null;
  isPlayerMinimized: boolean;
  playbackQueue: Movie[];
  queueLabel: string;
  isShuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  selectedMovie: Movie | null;
  sharingMovie: Movie | null;
  recommendingMovie: Movie | null;
  manualFavoriteGenres: GenreType[];
  recommendationResults: RecommendationResults;
  
  // Actions
  setSelectedGenre: (genre: GenreType | 'All') => void;
  setSearchQuery: (query: string) => void;
  setManualFavoriteGenres: (genres: GenreType[]) => void;
  openPlayer: (movie: Movie, queue?: Movie[], label?: string) => void;
  minimizePlayer: () => void;
  expandPlayer: () => void;
  closePlayer: () => void;
  playNextTrack: () => void;
  playPreviousTrack: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  selectQueueTrack: (movie: Movie) => void;
  openDetail: (movie: Movie) => void;
  closeDetail: () => void;
  openShare: (movie: Movie) => void;
  closeShare: () => void;
  openRecommend: (movie: Movie) => void;
  closeRecommend: () => void;

  // Watchlist Actions
  isInWatchlist: (movieId: string) => boolean;
  toggleWatchlist: (movie: Movie) => Promise<void>;

  // Watch History & Recommendation Engine Actions
  recordWatchHistory: (movie: Movie, progressSeconds?: number, completed?: boolean) => Promise<void>;
  removeFromWatchHistory: (historyId: string) => Promise<void>;
  clearWatchHistory: () => Promise<void>;

  // Community Recommendations Actions
  addRecommendation: (movieId: string, comment: string, rating: number) => Promise<void>;
  likeRecommendation: (recommendationId: string) => Promise<void>;

  // Admin Movie Actions
  addMovie: (movieData: Omit<Movie, 'id' | 'createdAt'> & { createdAt?: string }) => Promise<string>;
  updateMovie: (id: string, updates: Partial<Movie>) => Promise<void>;
  publishDraftMovie: (id: string) => Promise<void>;
  deleteMovie: (id: string) => Promise<void>;
  deleteAllMovies: () => Promise<void>;
  seedStandardCatalog: () => Promise<void>;
  downloadMovie: (movie: Movie) => Promise<void>;
  downloadTasks: DownloadTask[];
  dismissDownloadTask: (taskId: string) => void;

  // Background Upload Manager Actions
  backgroundUploads: BackgroundUploadTask[];
  startBackgroundMovieUpload: (
    movieData: Omit<Movie, 'id' | 'createdAt'>,
    videoFile?: File | null,
    destination?: 'server' | 'firebase' | 'local',
    keepPosterInWebsiteBackground?: boolean
  ) => Promise<string>;
  startBackgroundStreamUpdate: (
    movieId: string,
    movieTitle: string,
    videoFile: File
  ) => void;
  startBackgroundImageUpload: (
    file: File,
    label: string,
    onComplete?: (imageUrl: string) => void,
    keepInWebsiteBackground?: boolean
  ) => Promise<string>;
  dismissBackgroundUpload: (taskId: string) => void;
  clearCompletedUploads: () => void;
  pauseBackgroundUpload: (taskId: string) => void;
  resumeBackgroundUpload: (taskId: string) => void;

  // Persistent Website Background Image
  websiteBackgroundUrl: string;
  websiteBackgroundOpacity: number;
  setWebsiteBackground: (imageUrl: string, opacity?: number) => Promise<void>;
  clearWebsiteBackground: () => Promise<void>;
}

const MovieContext = createContext<MovieContextType | undefined>(undefined);

const LOCAL_CATALOG_KEY = 'tumutendereze_server_catalog_v1';
const DELETED_MOVIE_IDS_KEY = 'tumutendereze_deleted_movie_ids_v1';

function readLocalCatalogMovies(): Movie[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(LOCAL_CATALOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalCatalogMovies(items: Movie[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LOCAL_CATALOG_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function readDeletedMovieIds(): Set<string> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return new Set();
    const raw = window.localStorage.getItem(DELETED_MOVIE_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeDeletedMovieIds(ids: Set<string>): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(DELETED_MOVIE_IDS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Ignore
  }
}

const ALLOWED_MOVIE_GENRES = new Set<string>([
  'SDA Choirs',
  'Quartets & Acapella',
  'Choirs & Choral',
  'Acapella & Quartets',
  'Hymns & Vespers',
  'Youth Praise',
  'Youth & Praise',
  'Instrumental Worship',
  'Sermon Melodies',
  'Sermons',
  'Action',
  'Comedy',
  'Horror',
  'Sci-Fi',
  'Drama',
  'Thriller'
]);

const ALLOWED_MOVIE_KEYS = new Set<string>([
  'id', 'title', 'artistOrChoir', 'album', 'description', 'genre', 'category',
  'hymnNumber', 'lyrics', 'releaseYear', 'durationMinutes', 'maturityRating',
  'posterUrl', 'backdropUrl', 'videoUrl', 'audioUrl', 'mediaType', 'trailerUrl',
  'cast', 'director', 'isFeatured', 'rating', 'uploadedBy', 'createdAt', 'updatedAt',
  'viewsCount', 'playsCount', 'sourceFileName', 'storagePath', 'coverStoragePath',
  'mimeType', 'fileSize', 'isDraft', 'allowDownload', 'isSabbathSpecial'
]);

function clampFirestoreString(val: unknown, maxLen: number): string | undefined {
  if (val === undefined || val === null) return undefined;
  const s = String(val).trim();
  if (!s) return undefined;
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

function clampFirestoreImageUrl(val: unknown, coverStoragePath?: unknown): string | undefined {
  const normalizedCover = typeof coverStoragePath === 'string' ? normalizeMediaImageUrl(coverStoragePath) : '';
  if (typeof val === 'string') {
    const clean = normalizeMediaImageUrl(val);
    if (clean && clean.length <= 2000 && !clean.startsWith('blob:')) {
      return clean;
    }
  }
  if (normalizedCover && normalizedCover.length <= 2000 && !normalizedCover.startsWith('blob:')) {
    return normalizedCover;
  }
  return undefined;
}

/**
 * Prepares a Movie payload so every field strictly satisfies firebase-blueprint.json
 * and firestore.rules (`isValidMovie`) before any Firestore create or update.
 */
function prepareMovieDocForFirestore(
  rawMovie: Partial<Movie> & { id?: string },
  fallbackOwnerUid?: string | null,
  forceOwnerOnCreate: boolean = false
): Record<string, any> {
  const title = clampFirestoreString(rawMovie.title, 120) || 'Untitled Sacred Track';
  const description =
    clampFirestoreString(rawMovie.description, 2000) ||
    `${title} – Seventh-day Adventist sacred praise and worship music.`;
  const rawGenre = clampFirestoreString(rawMovie.genre, 64) || 'SDA Choirs';
  const genre = ALLOWED_MOVIE_GENRES.has(rawGenre) ? rawGenre : 'SDA Choirs';

  const rawVideoUrl =
    clampFirestoreString(rawMovie.videoUrl, 2000) ||
    clampFirestoreString(rawMovie.audioUrl, 2000) ||
    '';

  const rawOwner = clampFirestoreString(rawMovie.uploadedBy, 128);
  const safeFallbackOwner = clampFirestoreString(fallbackOwnerUid, 128) || '';
  const uploadedBy =
    forceOwnerOnCreate
      ? (safeFallbackOwner || rawOwner || '')
      : (!rawOwner || rawOwner.includes('@') || rawOwner === 'admin' || rawOwner === 'system-admin'
          ? (safeFallbackOwner || rawOwner || '')
          : rawOwner);

  const safePoster =
    clampFirestoreImageUrl(rawMovie.posterUrl, rawMovie.coverStoragePath) || sdaHymnalCover;
  const safeBackdrop =
    clampFirestoreImageUrl(rawMovie.backdropUrl, rawMovie.coverStoragePath) || safePoster;

  const candidate: Record<string, any> = {
    ...(rawMovie.id ? { id: clampFirestoreString(rawMovie.id, 64) } : {}),
    title,
    description,
    genre,
    videoUrl: rawVideoUrl,
    uploadedBy,
    posterUrl: safePoster,
    backdropUrl: safeBackdrop
  };

  const strFields: Array<[keyof Movie, number]> = [
    ['category', 64],
    ['artistOrChoir', 160],
    ['album', 160],
    ['hymnNumber', 30],
    ['lyrics', 10000],
    ['audioUrl', 2000],
    ['trailerUrl', 2000],
    ['storagePath', 500],
    ['coverStoragePath', 500],
    ['mimeType', 120],
    ['maturityRating', 24],
    ['cast', 300],
    ['director', 120],
    ['sourceFileName', 255],
    ['createdAt', 64],
    ['updatedAt', 64]
  ];

  for (const [key, maxLen] of strFields) {
    const val = rawMovie[key];
    if (val !== undefined && val !== null) {
      const str = String(val).trim();
      if (str.length > 0 && !(key === 'audioUrl' && str.startsWith('blob:')) && !(key === 'trailerUrl' && str.startsWith('blob:'))) {
        candidate[key] = str.length > maxLen ? str.slice(0, maxLen) : str;
      }
    }
  }

  if (rawMovie.mediaType === 'audio' || rawMovie.mediaType === 'video') {
    candidate.mediaType = rawMovie.mediaType;
  }

  const numFields: Array<keyof Movie> = [
    'fileSize',
    'releaseYear',
    'durationMinutes',
    'rating',
    'playsCount',
    'viewsCount'
  ];
  for (const key of numFields) {
    const num = Number(rawMovie[key]);
    if (rawMovie[key] !== undefined && rawMovie[key] !== null && Number.isFinite(num)) {
      candidate[key] = num;
    }
  }

  const boolFields: Array<keyof Movie> = [
    'isFeatured',
    'isDraft',
    'allowDownload',
    'isSabbathSpecial'
  ];
  for (const key of boolFields) {
    if (typeof rawMovie[key] === 'boolean') {
      candidate[key] = rawMovie[key];
    }
  }

  // Strip any unexpected keys just in case
  for (const key of Object.keys(candidate)) {
    if (!ALLOWED_MOVIE_KEYS.has(key) || candidate[key] === undefined || candidate[key] === null) {
      delete candidate[key];
    }
  }

  return sanitizeFirestoreData(candidate);
}

function normalizeCatalogMovie(raw: Movie, docId: string): Movie | null {
  if (
    LEGACY_SEED_IDS.has(docId) ||
    !raw.createdAt ||
    raw.createdAt < PURGE_BEFORE_TIMESTAMP
  ) {
    return null;
  }

  const primaryRawUrl =
    raw.videoUrl ||
    raw.audioUrl ||
    (raw.storagePath?.startsWith('cloud://media_blobs/') || raw.storagePath?.startsWith('server://uploads/videos/')
      ? raw.storagePath
      : '');
  const normalizedVideo = normalizeVideoUrl(primaryRawUrl, raw.title);
  const normalizedAudio = raw.audioUrl
    ? normalizeVideoUrl(raw.audioUrl, raw.title)
    : (raw.storagePath?.startsWith('cloud://media_blobs/') || raw.storagePath?.startsWith('server://uploads/videos/')) && isAudioMediaUrl(raw.storagePath)
      ? normalizeVideoUrl(raw.storagePath, raw.title)
      : undefined;
  const normalizedPoster =
    normalizeMediaImageUrl(raw.posterUrl) ||
    (raw.coverStoragePath ? normalizeMediaImageUrl(raw.coverStoragePath) : '') ||
    normalizeMediaImageUrl(raw.backdropUrl) ||
    sdaHymnalCover;
  const normalizedBackdrop = normalizeMediaImageUrl(raw.backdropUrl) || normalizedPoster;
  const inferredMediaType =
    raw.mediaType ||
    (normalizedAudio && isAudioMediaUrl(normalizedAudio)) ||
    isAudioMediaUrl(normalizedVideo) ||
    isAudioMediaUrl(raw.sourceFileName)
      ? 'audio'
      : 'video';

  return {
    ...raw,
    id: docId,
    posterUrl: normalizedPoster,
    backdropUrl: normalizedBackdrop,
    videoUrl: normalizedVideo,
    audioUrl: normalizedAudio || (inferredMediaType === 'audio' ? normalizedVideo : undefined),
    mediaType: inferredMediaType,
    trailerUrl: raw.trailerUrl ? normalizeVideoUrl(raw.trailerUrl, raw.title) : undefined
  };
}

export function MovieProvider({ children }: { children: React.ReactNode }) {
  const { currentUser, userProfile, isAdmin } = useAuth();
  const effectiveUserId = currentUser?.uid || userProfile?.id || null;
  const authenticatedUserId = currentUser?.uid || null;

  const firestoreMoviesRef = useRef<Movie[]>([]);
  const serverMoviesRef = useRef<Movie[]>(readLocalCatalogMovies());
  const deletedMovieIdsRef = useRef<Set<string>>(readDeletedMovieIds());

  const [allMovies, setAllMovies] = useState<Movie[]>(() => {
    const cached = readLocalCatalogMovies()
      .map((m) => normalizeCatalogMovie(m, m.id))
      .filter((m): m is Movie => Boolean(m));
    return cached.length > 0 ? cached : INITIAL_MOVIES;
  });
  const movies = useMemo(() => allMovies.filter((m) => !m.isDraft), [allMovies]);
  const draftMovies = useMemo(() => allMovies.filter((m) => Boolean(m.isDraft)), [allMovies]);
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [watchHistory, setWatchHistory] = useState<WatchHistoryItem[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [isLoadingMovies, setIsLoadingMovies] = useState<boolean>(true);
  
  const [selectedGenre, setSelectedGenre] = useState<GenreType | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [manualFavoriteGenres, setManualFavoriteGenres] = useState<GenreType[]>(() => {
    const saved = localStorage.getItem('cinesphere_favorite_genres');
    return saved ? JSON.parse(saved) : [];
  });

  // Shared Persistent Player & Queue state
  const [activeMovie, setActiveMovie] = useState<Movie | null>(null);
  const [isPlayerMinimized, setIsPlayerMinimized] = useState<boolean>(false);
  const [playbackQueue, setPlaybackQueue] = useState<Movie[]>([]);
  const [queueLabel, setQueueLabel] = useState<string>('Worship Queue');
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [sharingMovie, setSharingMovie] = useState<Movie | null>(null);
  const [recommendingMovie, setRecommendingMovie] = useState<Movie | null>(null);

  // Background Uploads & In-App Downloads state
  const [backgroundUploads, setBackgroundUploads] = useState<BackgroundUploadTask[]>([]);
  const [downloadTasks, setDownloadTasks] = useState<DownloadTask[]>([]);

  // Persistent Website Background state
  const [websiteBackgroundUrl, setWebsiteBackgroundUrl] = useState<string>(() => {
    return normalizeMediaImageUrl(localStorage.getItem('kazinga_website_background_url') || '');
  });
  const [websiteBackgroundOpacity, setWebsiteBackgroundOpacity] = useState<number>(() => {
    const saved = localStorage.getItem('kazinga_website_background_opacity');
    return saved ? Number(saved) : 0.35;
  });

  // Subscribe to site_settings/website_background from Firestore so background stays across all devices
  useEffect(() => {
    const bgDocRef = doc(db, 'site_settings', 'website_background');
    const unsubscribe = onSnapshot(
      bgDocRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (typeof data.backgroundUrl === 'string') {
            const cleanBgUrl = normalizeMediaImageUrl(data.backgroundUrl);
            setWebsiteBackgroundUrl(cleanBgUrl);
            if (cleanBgUrl) {
              localStorage.setItem('kazinga_website_background_url', cleanBgUrl);
            } else {
              localStorage.removeItem('kazinga_website_background_url');
            }
          }
          if (typeof data.opacity === 'number') {
            setWebsiteBackgroundOpacity(data.opacity);
            localStorage.setItem('kazinga_website_background_opacity', String(data.opacity));
          }
        }
      },
      () => {
        // Fallback to localStorage if offline
      }
    );
    return () => unsubscribe();
  }, []);

  const setWebsiteBackground = useCallback(async (imageUrl: string, opacity?: number) => {
    if (!isAdmin || !authenticatedUserId) {
      throw new Error('Forbidden: Only verified administrators can update the website background.');
    }
    const cleanUrl = normalizeMediaImageUrl(imageUrl.trim());
    const nextOpacity = opacity !== undefined ? opacity : websiteBackgroundOpacity;
    setWebsiteBackgroundUrl(cleanUrl);
    setWebsiteBackgroundOpacity(nextOpacity);
    if (cleanUrl) {
      localStorage.setItem('kazinga_website_background_url', cleanUrl);
    } else {
      localStorage.removeItem('kazinga_website_background_url');
    }
    localStorage.setItem('kazinga_website_background_opacity', String(nextOpacity));

    if (isFirestoreWriteQuotaExhausted()) return;

    try {
      await executeFirestoreWrite('site_settings/website_background', () =>
        setDoc(
          doc(db, 'site_settings', 'website_background'),
          {
            backgroundUrl: cleanUrl,
            opacity: nextOpacity,
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        )
      );
    } catch (err) {
      markFirestoreWriteQuotaExhausted(err);
      console.warn('Saved website background locally:', err);
    }
  }, [isAdmin, authenticatedUserId, websiteBackgroundOpacity]);

  const clearWebsiteBackground = useCallback(async () => {
    if (!isAdmin || !authenticatedUserId) {
      throw new Error('Forbidden: Only verified administrators can clear the website background.');
    }
    setWebsiteBackgroundUrl('');
    localStorage.removeItem('kazinga_website_background_url');
    if (isFirestoreWriteQuotaExhausted()) return;
    try {
      await executeFirestoreWrite('site_settings/website_background/clear', () =>
        setDoc(
          doc(db, 'site_settings', 'website_background'),
          {
            backgroundUrl: '',
            updatedAt: new Date().toISOString()
          },
          { merge: true }
        )
      );
    } catch (err) {
      markFirestoreWriteQuotaExhausted(err);
    }
  }, [isAdmin, authenticatedUserId]);

  // Save manual genres preference
  useEffect(() => {
    localStorage.setItem('cinesphere_favorite_genres', JSON.stringify(manualFavoriteGenres));
  }, [manualFavoriteGenres]);

  // One-time browser cache purge for previously removed tracks (without wiping future server uploads)
  useEffect(() => {
    const purgedKey = 'kazinga_purged_all_videos_v3';
    if (!localStorage.getItem(purgedKey)) {
      localStorage.setItem(purgedKey, 'true');
      localStorage.removeItem('cinesphere_local_watchlist');
      localStorage.removeItem('cinesphere_local_watch_history');
      Object.keys(localStorage)
        .filter((k) => k.startsWith('cinesphere_progress_'))
        .forEach((k) => localStorage.removeItem(k));
    }
  }, []);

  const rebuildMergedMovies = useCallback(() => {
    const deleted = deletedMovieIdsRef.current;
    const byId = new Map<string, Movie>();
    const seenMediaKeys = new Set<string>();

    const trackKey = (m: Movie) => {
      const urlKey = (m.videoUrl || m.audioUrl || '').split('?')[0].toLowerCase();
      return m.sourceFileName ? m.sourceFileName.toLowerCase() : urlKey;
    };

    for (const fsMovie of firestoreMoviesRef.current) {
      if (!fsMovie || deleted.has(fsMovie.id)) continue;
      byId.set(fsMovie.id, fsMovie);
      const k = trackKey(fsMovie);
      if (k) seenMediaKeys.add(k);
    }

    const fallbackList = [...serverMoviesRef.current, ...readLocalCatalogMovies()];
    for (const raw of fallbackList) {
      if (!raw || !raw.id || deleted.has(raw.id)) continue;
      const norm = normalizeCatalogMovie(raw, raw.id);
      if (!norm) continue;
      if (byId.has(norm.id)) {
        // Keep whichever version has a newer updatedAt (e.g. edited locally during quota pause)
        const existing = byId.get(norm.id)!;
        if (norm.updatedAt && (!existing.updatedAt || norm.updatedAt > existing.updatedAt)) {
          byId.set(norm.id, norm);
        }
        continue;
      }
      const k = trackKey(norm);
      if (k && seenMediaKeys.has(k)) continue;
      byId.set(norm.id, norm);
      if (k) seenMediaKeys.add(k);
    }

    const merged = Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    setAllMovies(merged);
  }, []);

  // Load App Server catalog store (/api/catalog) so uploads saved during Firestore quota pause stay live for all visitors
  useEffect(() => {
    let active = true;
    const loadServerCatalog = async () => {
      try {
        const headers: Record<string, string> = {};
        if (isAdmin && currentUser) {
          const token = await currentUser.getIdToken();
          headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch('/api/catalog', { cache: 'no-store', headers });
        const data = res.ok ? await res.json() : null;
        if (!active || !data || !Array.isArray(data.movies)) return;
        const normalized = (data.movies as Movie[])
          .map((m) => normalizeCatalogMovie(m, m.id))
          .filter((m): m is Movie => Boolean(m));
        serverMoviesRef.current = normalized;
        if (normalized.length > 0) {
          const local = readLocalCatalogMovies();
          const map = new Map<string, Movie>();
          [...local, ...normalized].forEach((m) => {
            if (m?.id && !deletedMovieIdsRef.current.has(m.id)) map.set(m.id, m);
          });
          writeLocalCatalogMovies(Array.from(map.values()));
        }
        rebuildMergedMovies();
      } catch {
        rebuildMergedMovies();
      }
    };
    loadServerCatalog();
    return () => {
      active = false;
    };
  }, [isAdmin, currentUser, rebuildMergedMovies]);

  // 1. Subscribe to Movies from Firestore and merge with App Server / local catalog
  useEffect(() => {
    const moviesRef = collection(db, 'movies');
    const unsubscribe = onSnapshot(moviesRef, (snapshot) => {
      const loadedMovies: Movie[] = [];
      if (!snapshot.empty) {
        snapshot.forEach((docSnap) => {
          const norm = normalizeCatalogMovie(docSnap.data() as Movie, docSnap.id);
          if (norm) {
            loadedMovies.push(norm);
          }
        });
      }
      firestoreMoviesRef.current = loadedMovies;
      rebuildMergedMovies();
      setIsLoadingMovies(false);
    }, (error) => {
      console.warn('Movies onSnapshot warning (continuing with local & server catalog):', error);
      rebuildMergedMovies();
      setIsLoadingMovies(false);
    });

    return () => unsubscribe();
  }, [isAdmin, authenticatedUserId, rebuildMergedMovies]);

  // 2. Subscribe to Watchlist for authenticated Firebase user
  useEffect(() => {
    if (!authenticatedUserId) {
      const localWatchlist = localStorage.getItem('cinesphere_local_watchlist');
      if (localWatchlist) {
        try {
          setWatchlist(JSON.parse(localWatchlist));
        } catch (e) {
          setWatchlist([]);
        }
      } else {
        setWatchlist([]);
      }
      return;
    }

    const watchlistRef = collection(db, `users/${authenticatedUserId}/watchlist`);
    const unsubscribe = onSnapshot(watchlistRef, (snapshot) => {
      const items: WatchlistItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as WatchlistItem;
        if (!LEGACY_SEED_IDS.has(data.movieId)) {
          items.push({ ...data, id: docSnap.id });
        }
      });
      setWatchlist(items);
      localStorage.setItem('cinesphere_local_watchlist', JSON.stringify(items));
    }, (err) => {
      console.warn('Watchlist onSnapshot error (using local cache):', err);
      const localWatchlist = localStorage.getItem('cinesphere_local_watchlist');
      if (localWatchlist) {
        try { setWatchlist(JSON.parse(localWatchlist)); } catch (e) {}
      }
    });

    return () => unsubscribe();
  }, [authenticatedUserId]);

  // 3. Subscribe to Watch History for authenticated Firebase user
  useEffect(() => {
    if (!authenticatedUserId) {
      const localHistory = localStorage.getItem('cinesphere_local_watch_history');
      if (localHistory) {
        try {
          setWatchHistory(JSON.parse(localHistory));
        } catch (e) {
          setWatchHistory([]);
        }
      } else {
        setWatchHistory([]);
      }
      return;
    }

    const historyRef = collection(db, `users/${authenticatedUserId}/watchHistory`);
    const unsubscribe = onSnapshot(historyRef, (snapshot) => {
      const items: WatchHistoryItem[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data() as WatchHistoryItem;
        if (!LEGACY_SEED_IDS.has(data.movieId)) {
          items.push({ ...data, id: docSnap.id });
        }
      });
      // Sort newest first
      items.sort((a, b) => new Date(b.watchedAt).getTime() - new Date(a.watchedAt).getTime());
      setWatchHistory(items);
      localStorage.setItem('cinesphere_local_watch_history', JSON.stringify(items));
    }, (err) => {
      console.warn('Watch history onSnapshot error (using local cache):', err);
      const localHistory = localStorage.getItem('cinesphere_local_watch_history');
      if (localHistory) {
        try { setWatchHistory(JSON.parse(localHistory)); } catch (e) {}
      }
    });

    return () => unsubscribe();
  }, [authenticatedUserId]);

  // 4. Subscribe to Community Recommendations
  useEffect(() => {
    const recsRef = collection(db, 'recommendations');
    const unsubscribe = onSnapshot(recsRef, (snapshot) => {
      if (!snapshot.empty) {
        const items: Recommendation[] = [];
        snapshot.forEach((docSnap) => {
          const data = docSnap.data() as Recommendation;
          if (!LEGACY_SEED_IDS.has(data.movieId)) {
            items.push({ ...data, id: docSnap.id });
          }
        });
        items.sort((a, b) => (b.likesCount || 0) - (a.likesCount || 0));
        setRecommendations(items);
      } else {
        setRecommendations([]);
      }
    }, (error) => {
      console.warn('Recommendations onSnapshot fallback:', error);
      setRecommendations([]);
    });

    return () => unsubscribe();
  }, []);

  // 5. Compute Realtime Personalized Recommendation Engine Results
  const recommendationResults = useMemo(() => {
    return computePersonalizedRecommendations(
      movies,
      watchHistory,
      watchlist,
      manualFavoriteGenres
    );
  }, [movies, watchHistory, watchlist, manualFavoriteGenres]);

  // Watchlist helper
  const isInWatchlist = useCallback((movieId: string) => {
    return watchlist.some((item) => item.movieId === movieId);
  }, [watchlist]);

  const toggleWatchlist = async (movie: Movie) => {
    const existing = watchlist.find((item) => item.movieId === movie.id);
    const userId = effectiveUserId || 'visitor-guest';

    if (existing) {
      const updated = watchlist.filter(item => item.movieId !== movie.id);
      setWatchlist(updated);
      localStorage.setItem('cinesphere_local_watchlist', JSON.stringify(updated));

      if (authenticatedUserId && !isFirestoreWriteQuotaExhausted()) {
        try {
          const itemRef = doc(db, `users/${authenticatedUserId}/watchlist`, existing.id);
          await executeFirestoreWrite(`users/${authenticatedUserId}/watchlist/${existing.id}/delete`, () =>
            deleteDoc(itemRef)
          );
        } catch (err) {
          if (isQuotaExceededError(err)) {
            markFirestoreWriteQuotaExhausted(err);
          } else {
            handleFirestoreError(err, OperationType.DELETE, `users/${authenticatedUserId}/watchlist/${existing.id}`);
          }
        }
      }
    } else {
      const newItem: WatchlistItem = {
        id: `wl-${movie.id}-${Date.now().toString(36)}`,
        userId: userId,
        movieId: movie.id,
        movieTitle: movie.title,
        posterUrl: movie.posterUrl,
        genre: movie.genre,
        rating: movie.rating,
        durationMinutes: movie.durationMinutes,
        createdAt: new Date().toISOString()
      };
      const updated = [newItem, ...watchlist];
      setWatchlist(updated);
      localStorage.setItem('cinesphere_local_watchlist', JSON.stringify(updated));

      if (authenticatedUserId && !isFirestoreWriteQuotaExhausted()) {
        try {
          const itemRef = doc(db, `users/${authenticatedUserId}/watchlist`, newItem.id);
          await executeFirestoreWrite(`users/${authenticatedUserId}/watchlist/${newItem.id}`, () =>
            setDoc(itemRef, sanitizeFirestoreData(newItem))
          );
        } catch (err) {
          if (isQuotaExceededError(err)) {
            markFirestoreWriteQuotaExhausted(err);
          } else {
            handleFirestoreError(err, OperationType.CREATE, `users/${authenticatedUserId}/watchlist/${newItem.id}`);
          }
        }
      }
    }
  };

  // Record Watch History (memoized & throttled so playback progress never triggers a write storm)
  const recordWatchHistory = useCallback(async (movie: Movie, progressSeconds: number = 0, completed: boolean = false) => {
    const userId = effectiveUserId || 'visitor-guest';
    const historyId = `hist-${movie.id}`;
    
    const historyItem: WatchHistoryItem = {
      id: historyId,
      userId,
      movieId: movie.id,
      movieTitle: movie.title,
      genre: movie.genre,
      posterUrl: movie.posterUrl,
      progressSeconds,
      durationMinutes: movie.durationMinutes,
      completed,
      watchedAt: new Date().toISOString()
    };

    // Update local state & localStorage immediately without queueing background Firestore writes on playback
    setWatchHistory(prev => {
      const filtered = prev.filter(h => h.movieId !== movie.id);
      const next = [historyItem, ...filtered];
      try {
        localStorage.setItem('cinesphere_local_watch_history', JSON.stringify(next));
      } catch (_) {}
      return next;
    });
  }, [effectiveUserId]);

  // Remove item from watch history
  const removeFromWatchHistory = async (historyId: string) => {
    setWatchHistory(prev => {
      const updated = prev.filter(h => h.id !== historyId);
      localStorage.setItem('cinesphere_local_watch_history', JSON.stringify(updated));
      return updated;
    });

    if (authenticatedUserId && !isFirestoreWriteQuotaExhausted()) {
      try {
        const histRef = doc(db, `users/${authenticatedUserId}/watchHistory`, historyId);
        await executeFirestoreWrite(`users/${authenticatedUserId}/watchHistory/${historyId}/delete`, () =>
          deleteDoc(histRef)
        );
      } catch (err) {
        markFirestoreWriteQuotaExhausted(err);
        console.warn('Failed to delete history item from Firestore:', err);
      }
    }
  };

  // Clear entire watch history
  const clearWatchHistory = async () => {
    setWatchHistory([]);
    localStorage.removeItem('cinesphere_local_watch_history');

    if (authenticatedUserId && !isFirestoreWriteQuotaExhausted()) {
      try {
        const histColl = collection(db, `users/${authenticatedUserId}/watchHistory`);
        const snap = await getDocs(histColl);
        for (const d of snap.docs) {
          if (isFirestoreWriteQuotaExhausted()) break;
          await executeFirestoreWrite(`users/${authenticatedUserId}/watchHistory/${d.id}/delete`, () =>
            deleteDoc(d.ref)
          );
        }
      } catch (err) {
        markFirestoreWriteQuotaExhausted(err);
        console.warn('Failed to clear watch history:', err);
      }
    }
  };

  // Open shared player, build playlist/catalog queue, & track history immediately
  const handleOpenPlayer = useCallback(
    (movie: Movie, customQueue?: Movie[], customLabel?: string) => {
      setActiveMovie(movie);
      setIsPlayerMinimized(false);

      // Build ordered queue (custom playlist/category queue -> user's saved watchlist -> full catalog)
      let sourceQueue: Movie[] = [];
      let resolvedLabel = customLabel || 'Sacred Catalog';

      if (customQueue && customQueue.length > 0) {
        sourceQueue = customQueue;
      } else {
        const watchlistMovies = watchlist
          .map((item) => movies.find((m) => m.id === item.movieId))
          .filter((m): m is Movie => Boolean(m));
        if (watchlistMovies.length > 1 && watchlistMovies.some((m) => m.id === movie.id)) {
          sourceQueue = watchlistMovies;
          resolvedLabel = 'My Worship Playlist';
        } else {
          sourceQueue = movies.length > 0 ? movies : [movie];
          resolvedLabel = movie.genre || 'Sacred Catalog';
        }
      }

      // Deduplicate while preserving exact order and ensure clicked track is present
      const deduped: Movie[] = [];
      const seen = new Set<string>();
      for (const item of sourceQueue) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          deduped.push(item);
        }
      }
      if (!seen.has(movie.id)) {
        deduped.unshift(movie);
      }

      setPlaybackQueue(deduped);
      setQueueLabel(resolvedLabel);
      recordWatchHistory(movie, 15, false);
    },
    [movies, watchlist, recordWatchHistory]
  );

  const minimizePlayer = useCallback(() => {
    setIsPlayerMinimized(true);
  }, []);

  const expandPlayer = useCallback(() => {
    setIsPlayerMinimized(false);
  }, []);

  const closePlayer = useCallback(() => {
    setActiveMovie(null);
    setIsPlayerMinimized(false);
  }, []);

  const toggleShuffle = useCallback(() => {
    setIsShuffle((prev) => !prev);
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const selectQueueTrack = useCallback(
    (movie: Movie) => {
      setActiveMovie(movie);
      recordWatchHistory(movie, 0, false);
    },
    [recordWatchHistory]
  );

  const playNextTrack = useCallback(() => {
    setActiveMovie((current) => {
      if (!current) return null;
      const effectiveQueue =
        playbackQueue.length > 1 ? playbackQueue : movies.length > 0 ? movies : playbackQueue;
      if (effectiveQueue.length === 0) return current;

      let nextMovie: Movie | undefined;
      if (isShuffle && effectiveQueue.length > 1) {
        const candidates = effectiveQueue.filter((m) => m.id !== current.id);
        const randomIndex = Math.floor(Math.random() * candidates.length);
        nextMovie = candidates[randomIndex] || effectiveQueue[0];
      } else {
        const currentIdx = effectiveQueue.findIndex((m) => m.id === current.id);
        const nextIdx = currentIdx >= 0 ? (currentIdx + 1) % effectiveQueue.length : 0;
        nextMovie = effectiveQueue[nextIdx] || effectiveQueue[0];
      }

      if (nextMovie) {
        recordWatchHistory(nextMovie, 0, false);
      }
      return nextMovie || current;
    });
  }, [playbackQueue, movies, isShuffle, recordWatchHistory]);

  const playPreviousTrack = useCallback(() => {
    setActiveMovie((current) => {
      if (!current) return null;
      const effectiveQueue =
        playbackQueue.length > 1 ? playbackQueue : movies.length > 0 ? movies : playbackQueue;
      if (effectiveQueue.length === 0) return current;
      const currentIdx = effectiveQueue.findIndex((m) => m.id === current.id);
      const prevIdx =
        currentIdx > 0 ? currentIdx - 1 : effectiveQueue.length - 1;
      const prevMovie = effectiveQueue[prevIdx] || effectiveQueue[0];
      if (prevMovie) {
        recordWatchHistory(prevMovie, 0, false);
      }
      return prevMovie || current;
    });
  }, [playbackQueue, movies, recordWatchHistory]);

  // Recommendations: add
  const addRecommendation = async (movieId: string, comment: string, rating: number) => {
    const movie = movies.find(m => m.id === movieId);
    if (!movie) return;

    const newRec: Recommendation = {
      id: `rec-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`,
      userId: effectiveUserId || 'viewer-guest',
      userName: userProfile?.displayName || 'Film Lover',
      userAvatar: userProfile?.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${effectiveUserId || 'guest'}`,
      movieId: movie.id,
      movieTitle: movie.title,
      posterUrl: movie.posterUrl,
      genre: movie.genre,
      comment: comment.trim(),
      rating,
      likesCount: 1,
      createdAt: new Date().toISOString()
    };

    setRecommendations(prev => [newRec, ...prev]);

    if (!authenticatedUserId || isFirestoreWriteQuotaExhausted()) return;

    try {
      const recRef = doc(db, 'recommendations', newRec.id);
      await executeFirestoreWrite(`recommendations/${newRec.id}`, () =>
        setDoc(recRef, sanitizeFirestoreData(newRec))
      );
    } catch (err) {
      markFirestoreWriteQuotaExhausted(err);
      console.warn('Could not post recommendation to Firestore:', err);
    }
  };

  // Recommendations: like
  const likeRecommendation = async (recommendationId: string) => {
    setRecommendations(prev => prev.map(rec => {
      if (rec.id === recommendationId) {
        return { ...rec, likesCount: rec.likesCount + 1 };
      }
      return rec;
    }));

    if (!authenticatedUserId || isFirestoreWriteQuotaExhausted()) return;

    try {
      const recRef = doc(db, 'recommendations', recommendationId);
      await executeFirestoreWrite(`recommendations/${recommendationId}/like`, () =>
        updateDoc(recRef, {
          likesCount: increment(1)
        })
      );
    } catch (err) {
      markFirestoreWriteQuotaExhausted(err);
      console.warn('Could not increment like on Firestore:', err);
    }
  };

  const persistCatalogMovieToServer = async (movie: Movie) => {
    if (!isAdmin || !currentUser) return;
    const prevLocal = readLocalCatalogMovies().filter((m) => m.id !== movie.id);
    writeLocalCatalogMovies([movie, ...prevLocal]);
    serverMoviesRef.current = [
      movie,
      ...serverMoviesRef.current.filter((m) => m.id !== movie.id)
    ];
    try {
      const idToken = await currentUser.getIdToken();
      await fetch('/api/catalog', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ movie })
      });
    } catch (_) {
      // LocalStorage copy still preserves it on this device
    }
  };

  // Admin actions: Add movie (Strictly Admin Only; falls back cleanly to App Server catalog on quota pause)
  const addMovie = async (movieData: Omit<Movie, 'id' | 'createdAt'> & { createdAt?: string }): Promise<string> => {
    if (!isAdmin || !authenticatedUserId || !currentUser) {
      throw new Error('Forbidden: Only verified administrators signed in with Google can upload music or sermons.');
    }
    const id = `movie-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 6)}`;
    const cleanPoster = normalizeMediaImageUrl(movieData.posterUrl) || normalizeMediaImageUrl(movieData.coverStoragePath) || sdaHymnalCover;
    const cleanBackdrop = normalizeMediaImageUrl(movieData.backdropUrl) || cleanPoster;
    const fullMovie: Movie = {
      ...movieData,
      uploadedBy: authenticatedUserId,
      posterUrl: cleanPoster,
      backdropUrl: cleanBackdrop,
      videoUrl: normalizeVideoUrl(movieData.videoUrl, movieData.title),
      ...(movieData.audioUrl ? { audioUrl: normalizeVideoUrl(movieData.audioUrl, movieData.title) } : {}),
      trailerUrl: movieData.trailerUrl ? normalizeVideoUrl(movieData.trailerUrl, movieData.title) : undefined,
      id,
      createdAt: movieData.createdAt || new Date().toISOString()
    };

    const sanitizedMovie = sanitizeFirestoreData(fullMovie);

    setAllMovies(prev => [sanitizedMovie, ...prev]);
    await persistCatalogMovieToServer(sanitizedMovie);

    if (isFirestoreWriteQuotaExhausted()) {
      return id;
    }

    const firestoreMovie = prepareMovieDocForFirestore(sanitizedMovie, authenticatedUserId, true);

    try {
      const movieRef = doc(db, 'movies', id);
      await executeFirestoreWrite(`movies/${id}`, () => setDoc(movieRef, firestoreMovie));
    } catch (err) {
      if (isQuotaExceededError(err)) {
        markFirestoreWriteQuotaExhausted(err);
        return id;
      }
      handleFirestoreError(err, OperationType.CREATE, `movies/${id}`);
    }

    return id;
  };

  // Admin actions: Update movie (Strictly Admin Only)
  const updateMovie = async (id: string, updates: Partial<Movie>) => {
    if (!isAdmin || !authenticatedUserId || !currentUser) {
      throw new Error('Forbidden: Only verified administrators signed in with Google can edit or update catalog entries.');
    }
    const normalizedUpdates: Partial<Movie> = { ...updates };
    if (normalizedUpdates.videoUrl) normalizedUpdates.videoUrl = normalizeVideoUrl(normalizedUpdates.videoUrl);
    if (normalizedUpdates.audioUrl) normalizedUpdates.audioUrl = normalizeVideoUrl(normalizedUpdates.audioUrl);
    if (normalizedUpdates.trailerUrl) normalizedUpdates.trailerUrl = normalizeVideoUrl(normalizedUpdates.trailerUrl);
    if (normalizedUpdates.posterUrl) normalizedUpdates.posterUrl = normalizeMediaImageUrl(normalizedUpdates.posterUrl);
    if (normalizedUpdates.backdropUrl) normalizedUpdates.backdropUrl = normalizeMediaImageUrl(normalizedUpdates.backdropUrl);

    const sanitizedUpdates = sanitizeFirestoreData(normalizedUpdates);
    const updatedTimestamp = new Date().toISOString();

    const existingFallback =
      allMovies.find((m) => m.id === id) ||
      serverMoviesRef.current.find((m) => m.id === id) ||
      readLocalCatalogMovies().find((m) => m.id === id) ||
      firestoreMoviesRef.current.find((m) => m.id === id) ||
      null;

    const mergedUpdatedMovie: Movie | null = existingFallback
      ? {
          ...existingFallback,
          ...sanitizedUpdates,
          id,
          updatedAt: updatedTimestamp
        }
      : null;

    setAllMovies(prev =>
      prev.map(m => (m.id === id ? { ...m, ...sanitizedUpdates, updatedAt: updatedTimestamp } : m))
    );
    setActiveMovie(prev =>
      prev && prev.id === id ? { ...prev, ...sanitizedUpdates, updatedAt: updatedTimestamp } : prev
    );
    setSelectedMovie(prev =>
      prev && prev.id === id ? { ...prev, ...sanitizedUpdates, updatedAt: updatedTimestamp } : prev
    );

    if (mergedUpdatedMovie) {
      await persistCatalogMovieToServer(mergedUpdatedMovie);
    }

    if (!authenticatedUserId || isFirestoreWriteQuotaExhausted()) return;

    const movieRef = doc(db, 'movies', id);

    try {
      const existingSnap = await getDoc(movieRef);
      if (existingSnap.exists()) {
        const mergedForFirestore = prepareMovieDocForFirestore(
          {
            ...(existingSnap.data() as Partial<Movie>),
            ...(mergedUpdatedMovie || {}),
            ...sanitizedUpdates,
            id,
            updatedAt: updatedTimestamp
          },
          authenticatedUserId,
          false
        );
        await executeFirestoreWrite(`movies/${id}/update`, () =>
          setDoc(movieRef, mergedForFirestore)
        );
      } else {
        // Document lives in server/local catalog and has not yet been written to Firestore.
        // Build a complete schema-valid Movie document so `allow create` succeeds.
        const fullCreateDoc = prepareMovieDocForFirestore(
          {
            ...(mergedUpdatedMovie || {}),
            ...sanitizedUpdates,
            id,
            createdAt: mergedUpdatedMovie?.createdAt || updatedTimestamp,
            updatedAt: updatedTimestamp
          },
          authenticatedUserId,
          true
        );
        await executeFirestoreWrite(`movies/${id}/create`, () =>
          setDoc(movieRef, fullCreateDoc)
        );
      }
    } catch (err) {
      if (isQuotaExceededError(err)) {
        markFirestoreWriteQuotaExhausted(err);
        return;
      }
      handleFirestoreError(err, OperationType.UPDATE, `movies/${id}`);
    }
  };

  // Admin actions: Publish a saved draft movie to live catalog
  const publishDraftMovie = async (id: string) => {
    await updateMovie(id, { isDraft: false });
  };

  const dismissDownloadTask = useCallback((taskId: string) => {
    setDownloadTasks((prev) => prev.filter((t) => t.id !== taskId));
  }, []);

  // Download song/video directly to user's device without leaving app
  const downloadMovie = useCallback(async (movie: Movie) => {
    const taskId = `dl-${movie.id}-${Date.now().toString(36)}`;
    const initialTask: DownloadTask = {
      id: taskId,
      movieId: movie.id,
      title: movie.title,
      filename: `${movie.title}.${movie.mediaType === 'audio' ? 'mp3' : 'mp4'}`,
      percent: 0,
      receivedBytes: 0,
      totalBytes: movie.fileSize || 0,
      status: 'downloading'
    };

    setDownloadTasks((prev) => [initialTask, ...prev.filter((t) => t.movieId !== movie.id || t.status === 'downloading').slice(0, 4)]);

    try {
      const result = await downloadMovieVideo(movie, (prog) => {
        setDownloadTasks((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  percent: prog.percent,
                  receivedBytes: prog.receivedBytes,
                  totalBytes: prog.totalBytes,
                  filename: prog.filename
                }
              : t
          )
        );
      });

      setDownloadTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                percent: 100,
                filename: result.filename,
                receivedBytes: result.bytesDownloaded || t.receivedBytes,
                totalBytes: result.bytesDownloaded || t.totalBytes,
                status: 'completed'
              }
            : t
        )
      );

      setTimeout(() => {
        setDownloadTasks((prev) => prev.filter((t) => t.id !== taskId));
      }, 6000);
    } catch (err: any) {
      setDownloadTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: 'error',
                errorMessage: err?.message || 'Could not download audio file.'
              }
            : t
        )
      );

      setTimeout(() => {
        setDownloadTasks((prev) => prev.filter((t) => t.id !== taskId));
      }, 8000);
    }
  }, []);

  // Admin actions: Delete movie (Strictly Admin Only)
  const deleteMovie = async (id: string) => {
    if (!isAdmin || !authenticatedUserId || !currentUser) {
      throw new Error('Forbidden: Only verified administrators signed in with Google can delete tracks or sermons.');
    }
    const target = allMovies.find((m) => m.id === id);
    deletedMovieIdsRef.current.add(id);
    writeDeletedMovieIds(deletedMovieIdsRef.current);
    serverMoviesRef.current = serverMoviesRef.current.filter((m) => m.id !== id);
    writeLocalCatalogMovies(readLocalCatalogMovies().filter((m) => m.id !== id));
    currentUser
      .getIdToken()
      .then((idToken) =>
        fetch(`/api/catalog/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${idToken}` }
        })
      )
      .catch(() => {});

    setAllMovies(prev => prev.filter(m => m.id !== id));
    deleteLocalVideo(id).catch(() => {});
    if (target) {
      deleteCloudMediaBlob(target.storagePath || target.videoUrl).catch(() => {});
      deleteCloudMediaBlob(target.coverStoragePath || target.posterUrl).catch(() => {});
    }

    if (isFirestoreWriteQuotaExhausted()) return;

    try {
      const movieRef = doc(db, 'movies', id);
      await executeFirestoreWrite(`movies/${id}/delete`, () => deleteDoc(movieRef));
    } catch (err) {
      if (isQuotaExceededError(err)) {
        markFirestoreWriteQuotaExhausted(err);
        return;
      }
      handleFirestoreError(err, OperationType.DELETE, `movies/${id}`);
    }
  };

  // Admin actions: Delete ALL movies from Firestore, IndexedDB, and Server Store
  const deleteAllMovies = async () => {
    if (!isAdmin || !authenticatedUserId || !currentUser) {
      throw new Error('Forbidden: Only verified administrators signed in with Google can delete catalog items.');
    }
    const snapshotToClean = [...allMovies];
    const idToken = await currentUser.getIdToken();
    snapshotToClean.forEach((m) => {
      deletedMovieIdsRef.current.add(m.id);
      fetch(`/api/catalog/${encodeURIComponent(m.id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` }
      }).catch(() => {});
    });
    writeDeletedMovieIds(deletedMovieIdsRef.current);
    serverMoviesRef.current = [];
    writeLocalCatalogMovies([]);
    setAllMovies([]);
    setActiveMovie(null);
    setIsPlayerMinimized(false);
    setPlaybackQueue([]);
    setSelectedMovie(null);
    setSharingMovie(null);
    setRecommendingMovie(null);
    setWatchlist([]);
    setWatchHistory([]);
    localStorage.removeItem('cinesphere_local_watchlist');
    localStorage.removeItem('cinesphere_local_watch_history');
    await clearAllStoredVideos();

    for (const m of snapshotToClean) {
      deleteCloudMediaBlob(m.storagePath || m.videoUrl).catch(() => {});
      deleteCloudMediaBlob(m.coverStoragePath || m.posterUrl).catch(() => {});
    }

    if (isFirestoreWriteQuotaExhausted()) return;

    try {
      const snap = await getDocs(collection(db, 'movies'));
      for (const d of snap.docs) {
        if (isFirestoreWriteQuotaExhausted()) break;
        await executeFirestoreWrite(`movies/${d.id}/delete`, () => deleteDoc(d.ref));
      }
    } catch (err) {
      markFirestoreWriteQuotaExhausted(err);
      console.warn('Could not delete all movies from Firestore:', err);
    }
  };

  // Admin actions: Seed standard catalog to Firestore
  const seedStandardCatalog = async () => {
    if (!isAdmin || !authenticatedUserId || isFirestoreWriteQuotaExhausted()) return;
    for (const movie of INITIAL_MOVIES) {
      if (isFirestoreWriteQuotaExhausted()) break;
      try {
        const sanitizedMovie = sanitizeFirestoreData(movie);
        const movieRef = doc(db, 'movies', movie.id);
        await executeFirestoreWrite(`movies/${movie.id}/seed`, () =>
          setDoc(movieRef, sanitizedMovie)
        );
      } catch (err) {
        markFirestoreWriteQuotaExhausted(err);
        console.warn('Seeding movie failed for', movie.id, err);
        if (isFirestoreWriteQuotaExhausted()) break;
      }
    }
  };

  // Background Upload Manager: Dismiss, pause, resume, or clear tasks
  const dismissBackgroundUpload = useCallback((taskId: string) => {
    setBackgroundUploads((prev) => {
      const target = prev.find((t) => t.id === taskId);
      if (target?.controller) {
        try {
          target.controller.cancel();
        } catch (_) {}
      }
      return prev.filter((t) => t.id !== taskId);
    });
  }, []);

  const pauseBackgroundUpload = useCallback((taskId: string) => {
    setBackgroundUploads((prev) =>
      prev.map((t) => {
        if (t.id === taskId && t.controller) {
          t.controller.pause();
          return { ...t, status: 'paused', statusMessage: `Paused at ${t.progress}%` };
        }
        return t;
      })
    );
  }, []);

  const resumeBackgroundUpload = useCallback((taskId: string) => {
    setBackgroundUploads((prev) =>
      prev.map((t) => {
        if (t.id === taskId && t.controller) {
          t.controller.resume();
          return { ...t, status: 'uploading', statusMessage: `Resuming from ${t.progress}%...` };
        }
        return t;
      })
    );
  }, []);

  const clearCompletedUploads = useCallback(() => {
    setBackgroundUploads((prev) => prev.filter((t) => t.status !== 'completed'));
  }, []);

  // Background Upload Manager: Upload an image from device in background & optionally keep in website background
  const startBackgroundImageUpload = useCallback(
    async (
      file: File,
      label: string,
      onComplete?: (imageUrl: string) => void,
      keepInWebsiteBackground: boolean = false
    ): Promise<string> => {
      if (!isAdmin || !authenticatedUserId) {
        throw new Error('Forbidden: Only verified administrators signed in with Google can upload artwork.');
      }
      const taskId = `bg-img-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 5)}`;
      const newTask: BackgroundUploadTask = {
        id: taskId,
        title: label || 'Device Image Upload',
        fileName: file.name,
        type: 'image',
        progress: 5,
        status: 'uploading',
        startedAt: new Date().toISOString()
      };

      setBackgroundUploads((prev) => [newTask, ...prev]);

      try {
        const res = await uploadDeviceImage(file, (pct) => {
          setBackgroundUploads((prev) =>
            prev.map((t) => (t.id === taskId ? { ...t, progress: pct } : t))
          );
        });

        setBackgroundUploads((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? { ...t, progress: 100, status: 'completed', resultUrl: res.imageUrl }
              : t
          )
        );

        if (keepInWebsiteBackground && res.imageUrl) {
          await setWebsiteBackground(res.imageUrl);
        }

        if (onComplete) {
          onComplete(res.imageUrl);
        }

        return res.imageUrl;
      } catch (err: any) {
        setBackgroundUploads((prev) =>
          prev.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  status: 'error',
                  errorMessage: err?.message || 'Image upload failed'
                }
              : t
          )
        );
        throw err;
      }
    },
    [isAdmin, authenticatedUserId, setWebsiteBackground]
  );

  // Background Upload Manager: Create Movie immediately and run Video File upload in background
  const startBackgroundMovieUpload = useCallback(
    async (
      movieData: Omit<Movie, 'id' | 'createdAt'> & { createdAt?: string },
      videoFile?: File | null,
      destination: 'server' | 'firebase' | 'local' = 'server',
      keepPosterInWebsiteBackground: boolean = false
    ): Promise<string> => {
      if (!isAdmin || !authenticatedUserId) {
        throw new Error('Forbidden: Only verified administrators signed in with Google can upload tracks or sermons.');
      }
      const newId = await addMovie(movieData);

      if (keepPosterInWebsiteBackground) {
        const bgCandidate = movieData.backdropUrl || movieData.posterUrl;
        if (bgCandidate) {
          setWebsiteBackground(bgCandidate).catch(() => {});
        }
      }

      if (videoFile && newId) {
        // Immediately register in-memory blob for zero-latency local playback
        try {
          const localBlobUrl = URL.createObjectURL(videoFile);
          registerLocalVideoBlob(newId, localBlobUrl);
          registerLocalVideoBlob(videoFile.name, localBlobUrl);
          storeLocalVideo(newId, videoFile).catch(() => {});
        } catch (_) {}

        const taskId = `bg-vid-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 5)}`;
        const newTask: BackgroundUploadTask = {
          id: taskId,
          title: movieData.title,
          fileName: videoFile.name,
          type: 'video',
          destination,
          progress: 0,
          bytesTransferred: 0,
          totalBytes: videoFile.size,
          status: 'uploading',
          statusMessage: 'Starting high-speed resumable upload...',
          movieId: newId,
          startedAt: new Date().toISOString()
        };

        setBackgroundUploads((prev) => [newTask, ...prev]);

        // Run the heavy file transfer asynchronously in the background without blocking UI navigation
        (async () => {
          try {
            const handleProg = (prog: UploadProgressInfo) => {
              const mappedStatus: BackgroundUploadTask['status'] =
                prog.state === 'waiting_network'
                  ? 'waiting_network'
                  : prog.state === 'paused'
                    ? 'paused'
                    : prog.state === 'completed'
                      ? 'completed'
                      : 'uploading';
              setBackgroundUploads((prev) =>
                prev.map((t) =>
                  t.id === taskId
                    ? {
                        ...t,
                        progress: prog.percent,
                        bytesTransferred: prog.bytesTransferred,
                        totalBytes: prog.totalBytes,
                        speedMBps: prog.speedMBps,
                        timeRemainingSec: prog.timeRemainingSec,
                        status: mappedStatus,
                        statusMessage: prog.statusMessage,
                        resumedFromBytes: prog.resumedFromBytes
                      }
                    : t
                )
              );
            };

            if (destination === 'firebase') {
              let uploadedUrl = '';
              let uploadedPath = '';
              let uploadedMime = videoFile.type || undefined;
              let uploadedSize = videoFile.size;
              let uploadedFileName = videoFile.name;

              try {
                const fbRes = await uploadMediaToFirebaseStorage(
                  videoFile,
                  newId,
                  handleProg,
                  (ctrl) => {
                    setBackgroundUploads((prev) =>
                      prev.map((t) => (t.id === taskId ? { ...t, controller: ctrl } : t))
                    );
                  }
                );
                uploadedUrl = fbRes.downloadUrl;
                uploadedPath = fbRes.storagePath;
                uploadedMime = fbRes.mimeType;
                uploadedSize = fbRes.fileSize;
                uploadedFileName = fbRes.fileName;
              } catch (fbErr: any) {
                if (!isFirebaseStorageUnavailableError(fbErr)) {
                  throw fbErr;
                }
                const srvRes = await uploadToBuiltInServer(
                  videoFile,
                  videoFile.name,
                  handleProg,
                  (ctrl) => {
                    setBackgroundUploads((prev) =>
                      prev.map((t) => (t.id === taskId ? { ...t, controller: ctrl } : t))
                    );
                  }
                );
                uploadedUrl = srvRes.downloadUrl;
                uploadedPath = srvRes.storagePath;
                uploadedFileName = srvRes.fileName;
              }

              const isAudioTrack = isSupportedAudioFile(videoFile) || isAudioMediaUrl(uploadedUrl) || movieData.mediaType === 'audio';
              await updateMovie(newId, {
                videoUrl: uploadedUrl,
                ...(isAudioTrack ? { audioUrl: uploadedUrl, mediaType: 'audio' } : {}),
                trailerUrl: uploadedUrl,
                storagePath: uploadedPath,
                ...(uploadedMime ? { mimeType: uploadedMime } : {}),
                fileSize: uploadedSize,
                sourceFileName: uploadedFileName
              });
              setBackgroundUploads((prev) =>
                prev.map((t) =>
                  t.id === taskId
                    ? {
                        ...t,
                        progress: 100,
                        bytesTransferred: videoFile.size,
                        status: 'completed',
                        statusMessage: 'Uploaded 100% & Ready to Stream!',
                        resultUrl: uploadedUrl
                      }
                    : t
                )
              );
            } else if (destination === 'server') {
              const res = await uploadToBuiltInServer(
                videoFile,
                videoFile.name,
                handleProg,
                (ctrl) => {
                  setBackgroundUploads((prev) =>
                    prev.map((t) => (t.id === taskId ? { ...t, controller: ctrl } : t))
                  );
                }
              );
              const isAudioTrack = isSupportedAudioFile(videoFile) || isAudioMediaUrl(res.downloadUrl) || movieData.mediaType === 'audio';
              await updateMovie(newId, {
                videoUrl: res.downloadUrl,
                ...(isAudioTrack ? { audioUrl: res.downloadUrl, mediaType: 'audio' } : {}),
                trailerUrl: res.downloadUrl,
                storagePath: res.storagePath,
                sourceFileName: res.fileName || videoFile.name
              });
              setBackgroundUploads((prev) =>
                prev.map((t) =>
                  t.id === taskId
                    ? {
                        ...t,
                        progress: 100,
                        bytesTransferred: videoFile.size,
                        status: 'completed',
                        statusMessage: 'Upload 100% Finished & Link Generated!',
                        resultUrl: res.downloadUrl
                      }
                    : t
                )
              );
            } else {
              await storeLocalVideo(newId, videoFile);
              setBackgroundUploads((prev) =>
                prev.map((t) =>
                  t.id === taskId ? { ...t, progress: 100, status: 'completed' } : t
                )
              );
            }
          } catch (err: any) {
            setBackgroundUploads((prev) =>
              prev.map((t) =>
                t.id === taskId
                  ? {
                      ...t,
                      status: 'error',
                      errorMessage: err?.message || 'Background upload interrupted'
                    }
                  : t
              )
            );
          }
        })();
      }

      return newId;
    },
    [isAdmin, authenticatedUserId, addMovie, updateMovie, setWebsiteBackground]
  );

  // Background Upload Manager: Update existing track stream (prefers Firebase Storage when signed in, falls back cleanly to App Server)
  const startBackgroundStreamUpdate = useCallback(
    (movieId: string, movieTitle: string, videoFile: File) => {
      if (!isAdmin || !authenticatedUserId || !currentUser) {
        throw new Error('Forbidden: Only verified administrators signed in with Google can replace media files.');
      }
      const taskId = `bg-stream-${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 5)}`;
      const useFirebase = Boolean(currentUser);
      const newTask: BackgroundUploadTask = {
        id: taskId,
        title: `Stream Update: ${movieTitle}`,
        fileName: videoFile.name,
        type: 'video',
        destination: useFirebase ? 'firebase' : 'server',
        progress: 0,
        bytesTransferred: 0,
        totalBytes: videoFile.size,
        status: 'uploading',
        statusMessage: useFirebase ? 'Uploading to Cloud Storage...' : 'Starting resumable upload...',
        movieId,
        startedAt: new Date().toISOString()
      };

      setBackgroundUploads((prev) => [newTask, ...prev]);

      (async () => {
        try {
          const handleProg = (prog: UploadProgressInfo) => {
            const mappedStatus: BackgroundUploadTask['status'] =
              prog.state === 'waiting_network'
                ? 'waiting_network'
                : prog.state === 'paused'
                  ? 'paused'
                  : prog.state === 'completed'
                    ? 'completed'
                    : 'uploading';
            setBackgroundUploads((prev) =>
              prev.map((t) =>
                t.id === taskId
                  ? {
                      ...t,
                      progress: prog.percent,
                      bytesTransferred: prog.bytesTransferred,
                      totalBytes: prog.totalBytes,
                      speedMBps: prog.speedMBps,
                      timeRemainingSec: prog.timeRemainingSec,
                      status: mappedStatus,
                      statusMessage: prog.statusMessage,
                      resumedFromBytes: prog.resumedFromBytes
                    }
                  : t
              )
            );
          };

          const isAudioTrack = isSupportedAudioFile(videoFile);

          let finalUrl = '';
          let finalStoragePath = '';
          let finalMime = videoFile.type || undefined;
          let finalSize = videoFile.size;
          let finalFileName = videoFile.name;

          if (useFirebase) {
            try {
              const fbRes = await uploadMediaToFirebaseStorage(
                videoFile,
                movieId,
                handleProg,
                (ctrl) => {
                  setBackgroundUploads((prev) =>
                    prev.map((t) => (t.id === taskId ? { ...t, controller: ctrl } : t))
                  );
                }
              );
              finalUrl = fbRes.downloadUrl;
              finalStoragePath = fbRes.storagePath;
              finalMime = fbRes.mimeType;
              finalSize = fbRes.fileSize;
              finalFileName = fbRes.fileName;
            } catch (fbErr: any) {
              if (!isFirebaseStorageUnavailableError(fbErr)) {
                throw fbErr;
              }
              const result = await uploadToBuiltInServer(
                videoFile,
                videoFile.name,
                handleProg,
                (ctrl) => {
                  setBackgroundUploads((prev) =>
                    prev.map((t) => (t.id === taskId ? { ...t, controller: ctrl } : t))
                  );
                }
              );
              finalUrl = result.downloadUrl;
              finalStoragePath = result.storagePath;
              finalFileName = result.fileName || videoFile.name;
            }
          } else {
            const result = await uploadToBuiltInServer(
              videoFile,
              videoFile.name,
              handleProg,
              (ctrl) => {
                setBackgroundUploads((prev) =>
                  prev.map((t) => (t.id === taskId ? { ...t, controller: ctrl } : t))
                );
              }
            );
            finalUrl = result.downloadUrl;
            finalStoragePath = result.storagePath;
            finalFileName = result.fileName || videoFile.name;
          }

          await updateMovie(movieId, {
            videoUrl: finalUrl,
            ...(isAudioTrack ? { audioUrl: finalUrl, mediaType: 'audio' } : {}),
            trailerUrl: finalUrl,
            storagePath: finalStoragePath,
            ...(finalMime ? { mimeType: finalMime } : {}),
            fileSize: finalSize,
            sourceFileName: finalFileName
          });

          setBackgroundUploads((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    progress: 100,
                    bytesTransferred: videoFile.size,
                    status: 'completed',
                    statusMessage: 'Upload 100% Finished & Ready to Stream!',
                    resultUrl: finalUrl
                  }
                : t
            )
          );
        } catch (err: any) {
          setBackgroundUploads((prev) =>
            prev.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    status: 'error',
                    errorMessage: err?.message || 'Failed to update stream'
                  }
                : t
            )
          );
        }
      })();
    },
    [isAdmin, authenticatedUserId, updateMovie, currentUser]
  );

  return (
    <MovieContext.Provider value={{
      movies,
      allMovies,
      draftMovies,
      watchlist,
      watchHistory,
      recommendations,
      isLoadingMovies,
      selectedGenre,
      searchQuery,
      activeMovie,
      isPlayerMinimized,
      playbackQueue,
      queueLabel,
      isShuffle,
      repeatMode,
      selectedMovie,
      sharingMovie,
      recommendingMovie,
      manualFavoriteGenres,
      recommendationResults,
      setSelectedGenre,
      setSearchQuery,
      setManualFavoriteGenres,
      openPlayer: handleOpenPlayer,
      minimizePlayer,
      expandPlayer,
      closePlayer,
      playNextTrack,
      playPreviousTrack,
      toggleShuffle,
      cycleRepeatMode,
      selectQueueTrack,
      openDetail: (movie) => setSelectedMovie(movie),
      closeDetail: () => setSelectedMovie(null),
      openShare: (movie) => setSharingMovie(movie),
      closeShare: () => setSharingMovie(null),
      openRecommend: (movie) => setRecommendingMovie(movie),
      closeRecommend: () => setRecommendingMovie(null),
      isInWatchlist,
      toggleWatchlist,
      recordWatchHistory,
      removeFromWatchHistory,
      clearWatchHistory,
      addRecommendation,
      likeRecommendation,
      addMovie,
      updateMovie,
      publishDraftMovie,
      deleteMovie,
      deleteAllMovies,
      seedStandardCatalog,
      downloadMovie,
      downloadTasks,
      dismissDownloadTask,
      backgroundUploads,
      startBackgroundMovieUpload,
      startBackgroundStreamUpdate,
      startBackgroundImageUpload,
      dismissBackgroundUpload,
      clearCompletedUploads,
      pauseBackgroundUpload,
      resumeBackgroundUpload,
      websiteBackgroundUrl,
      websiteBackgroundOpacity,
      setWebsiteBackground,
      clearWebsiteBackground
    }}>
      {children}
    </MovieContext.Provider>
  );
}

export function useMovies() {
  const context = useContext(MovieContext);
  if (!context) {
    throw new Error('useMovies must be used within a MovieProvider');
  }
  return context;
}
