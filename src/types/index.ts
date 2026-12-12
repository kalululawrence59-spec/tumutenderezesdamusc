export type MusicCategory = 
  | 'SDA Choirs'
  | 'Quartets & Acapella'
  | 'Choirs & Choral'
  | 'Acapella & Quartets'
  | 'Hymns & Vespers'
  | 'Youth Praise'
  | 'Youth & Praise'
  | 'Instrumental Worship'
  | 'Sermon Melodies'
  | 'Sermons';

// Alias for backwards-compatibility
export type GenreType = MusicCategory | 'Action' | 'Comedy' | 'Horror' | 'Sci-Fi' | 'Drama' | 'Thriller';

export interface Movie {
  id: string;
  title: string;
  artistOrChoir?: string; // e.g. Ambassadors of Christ Choir, Golden Bells, Heritage Singers
  album?: string; // Album or choral collection name
  description: string;
  genre: GenreType;
  category?: GenreType;
  hymnNumber?: string; // e.g. "SDAH 100" or "NZK 45"
  lyrics?: string; // Full stanza verses & choruses
  releaseYear: number;
  durationMinutes: number;
  maturityRating: string;
  posterUrl: string;
  backdropUrl: string;
  videoUrl: string;
  audioUrl?: string; // Direct audio/mp3 stream
  mediaType?: 'audio' | 'video'; // Auto-detected or specified
  trailerUrl?: string;
  cast: string; // Featured soloists / conductor
  director: string; // Composer / Church
  isFeatured: boolean;
  rating: number; // e.g. 9.8
  uploadedBy: string;
  createdAt: string;
  updatedAt?: string;
  viewsCount?: number;
  playsCount?: number;
  sourceFileName?: string;
  storagePath?: string;
  coverStoragePath?: string;
  mimeType?: string;
  fileSize?: number;
  isDraft?: boolean;
  allowDownload?: boolean;
  isSabbathSpecial?: boolean;
}

export type MusicTrack = Movie;

export interface WatchlistItem {
  id: string;
  userId: string;
  movieId: string;
  movieTitle: string;
  posterUrl?: string;
  genre?: string;
  rating?: number;
  durationMinutes?: number;
  createdAt: string;
}

export interface Recommendation {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  movieId: string;
  movieTitle: string;
  posterUrl?: string;
  genre?: string;
  comment: string;
  rating: number;
  likesCount: number;
  likedBy?: string[];
  createdAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: 'admin' | 'viewer';
  status: 'active' | 'suspended';
  createdAt: string;
  lastActive: string;
}

export interface WatchHistoryItem {
  id: string;
  userId: string;
  movieId: string;
  movieTitle: string;
  genre: string;
  posterUrl?: string;
  progressSeconds?: number;
  durationMinutes?: number;
  completed?: boolean;
  watchedAt: string;
}

export interface RecommendedMovie {
  movie: Movie;
  matchScore: number; // e.g. 96 for 96% match
  matchReason: string;
  affinityTags: string[];
}

export interface AdsConfig {
  enabled: boolean;
  adNetwork?: 'adsterra' | 'monetag' | 'aads' | 'hilltopads' | 'adsense' | 'custom';
  smartlinkUrl?: string;
  customAdScript?: string;
  customBannerHtml?: string;
  adsenseClientId: string;
  adsenseAutoAds: boolean;
  preRollAdsEnabled: boolean;
  preRollVideoUrl: string;
  preRollTitle: string;
  preRollSponsor: string;
  preRollClickUrl: string;
  preRollDurationSeconds: number;
  preRollSkipAfterSeconds: number;
  bannerAdsEnabled: boolean;
  bannerAdTitle: string;
  bannerAdSubtitle: string;
  bannerAdImageUrl: string;
  bannerAdLinkUrl: string;
  bannerAdBadge: string;
  bannerAdSlot?: string;
  stats: {
    impressions: number;
    clicks: number;
    preRollViews: number;
  };
  updatedAt?: string;
}


