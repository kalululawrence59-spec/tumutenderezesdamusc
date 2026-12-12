/**
 * Video Storage and Stream Resolution Service
 * Handles resilient video playback, URL normalization for broken/deprecated CDNs,
 * YouTube/Vimeo embeds, and local IndexedDB file persistence for uploaded videos.
 */
import {
  collection,
  doc,
  getDoc,
  setDoc,
  getDocs,
  deleteDoc,
  Bytes
} from 'firebase/firestore';
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  listAll,
  getMetadata
} from 'firebase/storage';
import {
  db,
  auth,
  storage,
  executeFirestoreWrite,
  isFirestoreWriteQuotaExhausted,
  markFirestoreWriteQuotaExhausted
} from '../firebase/config';

export const FALLBACK_VIDEO_MIRRORS = [
  'https://vjs.zencdn.net/v/oceans.mp4',
  'https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4',
  'https://archive.org/download/Tears-of-Steel/tears_of_steel_720p.mp4',
  'https://archive.org/download/ElephantsDream/ed_1024.mp4',
  'https://archive.org/download/Sintel/sintel-2048-surround.mp4',
  'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
];

// Mapping deprecated/defunct bucket endpoints to working open-source media streams
const DEPRECATED_URL_MAP: Record<string, string> = {
  'TearsOfSteel.mp4': 'https://archive.org/download/Tears-of-Steel/tears_of_steel_720p.mp4',
  'BigBuckBunny.mp4': 'https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4',
  'ElephantsDream.mp4': 'https://archive.org/download/ElephantsDream/ed_1024.mp4',
  'Sintel.mp4': 'https://archive.org/download/Sintel/sintel-2048-surround.mp4',
  'WeAreGoingOnBullrun.mp4': 'https://vjs.zencdn.net/v/oceans.mp4',
  'ForBiggerBlazes.mp4': 'https://archive.org/download/ElephantsDream/ed_1024.mp4',
  'ForBiggerEscapes.mp4': 'https://archive.org/download/Sintel/sintel-2048-surround.mp4',
  'ForBiggerFun.mp4': 'https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4',
  'ForBiggerJoyBlazes.mp4': 'https://archive.org/download/Tears-of-Steel/tears_of_steel_720p.mp4',
  'SubaruOutbackSeeTheWorld.mp4': 'https://vjs.zencdn.net/v/oceans.mp4'
};

export const SHARED_APP_ORIGIN = 'https://ais-pre-ttqy2gcctldett6kscqan7-283554552925.europe-west2.run.app';
export const CLOUD_BLOB_CHUNK_SIZE = 512 * 1024; // 512 KB per Firestore chunk doc (under 1 MiB limit)
export const CLOUD_BLOB_MAX_SIZE = 75 * 1024 * 1024; // 75 MB max persistent chunked media in Firestore

export function extractCloudBlobId(urlOrPath?: string | null): string | null {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  const trimmed = urlOrPath.trim();
  const queryMatch = trimmed.match(/[?&]cloudBlob=([a-zA-Z0-9_\-]+)/i);
  if (queryMatch && queryMatch[1]) return queryMatch[1];
  const schemeMatch = trimmed.match(/^cloud:\/\/media_blobs\/([a-zA-Z0-9_\-]+)/i);
  if (schemeMatch && schemeMatch[1]) return schemeMatch[1];
  return null;
}

/**
 * Strips workspace/dev/preview origin prefixes (e.g. ais-dev-*.run.app, ais-pre-*.run.app, localhost)
 * from internal /api/videos/ and /api/images/ URLs so media streams from whichever host serves the page.
 */
export function toRelativeApiPathIfInternal(url: string): string {
  const match = url.match(/^https?:\/\/(?:[^/]+\.run\.app|(?:www\.)?tumutenderezesdamusic\.site|localhost(?::\d+)?|127\.0\.0\.1(?::\d+)?)(\/api\/(?:videos|images)\/.+)$/i);
  if (match && match[1]) {
    return match[1];
  }
  return url;
}

/**
 * Normalizes artwork/image URLs saved in Firestore so ais-dev URLs resolve on all hosts.
 */
export function normalizeMediaImageUrl(url?: string | null): string {
  if (!url || typeof url !== 'string') return '';
  let clean = url.trim();
  if (!clean) return '';
  if (clean.startsWith('blob:http://') || clean.startsWith('blob:https://')) {
    const rawHttp = clean.substring(5);
    if (!rawHttp.includes('.run.app/') && !rawHttp.includes('localhost') && !rawHttp.includes('127.0.0.1')) {
      clean = rawHttp;
    }
  }
  if (clean.startsWith('cloud://media_blobs/')) {
    const rest = clean.replace(/^cloud:\/\/media_blobs\//i, '').trim();
    const slashIdx = rest.indexOf('/');
    if (slashIdx > 0) {
      const bId = rest.slice(0, slashIdx);
      const fName = rest.slice(slashIdx + 1) || 'cover.jpg';
      return `/api/images/view/${encodeURIComponent(fName)}?cloudBlob=${encodeURIComponent(bId)}`;
    }
  }
  clean = toRelativeApiPathIfInternal(clean);
  return clean;
}

/**
 * Normalizes video and audio stream URLs.
 * Replaces dead GTV sample bucket URLs (HTTP 403) with working direct streams,
 * converts internal ais-dev/ais-pre/localhost /api/videos/stream URLs to portable relative paths,
 * converts server:// & cloud:// paths to /api/videos/stream/... and unwraps accidental blob:/double-scheme prefixes.
 */
export function normalizeVideoUrl(url?: string | null, _titleHint?: string): string {
  if (!url || typeof url !== 'string' || !url.trim()) {
    return FALLBACK_VIDEO_MIRRORS[0];
  }

  let clean = url.trim();

  // Fix accidental malformed double scheme (e.g. "https:https://stream.botnex.site/watch/...")
  if (clean.startsWith('https:https://') || clean.startsWith('http:http://')) {
    clean = clean.replace(/^(https?:)+https?:\/\//i, 'https://');
    const concatIdx = clean.indexOf('//archive.org');
    if (concatIdx > -1) {
      clean = clean.substring(0, concatIdx);
    }
  }

  // Fix accidental "blob:https://" wrapping an actual HTTP stream
  if (clean.startsWith('blob:http://') || clean.startsWith('blob:https://')) {
    const rawHttp = clean.substring(5);
    clean = rawHttp;
  }

  // Convert stored cloud://media_blobs/<blobId>/<fileName> paths to persistent streaming URL
  if (clean.startsWith('cloud://media_blobs/')) {
    const rest = clean.replace(/^cloud:\/\/media_blobs\//i, '').trim();
    const slashIdx = rest.indexOf('/');
    if (slashIdx > 0) {
      const bId = rest.slice(0, slashIdx);
      const fName = rest.slice(slashIdx + 1);
      if (bId && fName) {
        return `/api/videos/stream/${encodeURIComponent(fName)}?cloudBlob=${encodeURIComponent(bId)}`;
      }
    }
  }

  // Convert stored server:// paths to direct relative HTTP 206 streaming path
  if (clean.startsWith('server://uploads/videos/')) {
    const rawFile = clean.replace(/^server:\/\/uploads\/videos\//i, '').trim();
    if (rawFile) {
      return `/api/videos/stream/${encodeURIComponent(rawFile)}`;
    }
  }

  // Strip hardcoded ais-dev-*.run.app / ais-pre-*.run.app / localhost origins from /api/videos/* or /api/images/*
  clean = toRelativeApiPathIfInternal(clean);

  // Also rewrite absolute /api/videos/stream/... URLs from any foreign origin to relative same-origin
  if (/^https?:\/\/[^/]+\/api\/videos\/stream\//i.test(clean)) {
    const idx = clean.indexOf('/api/videos/stream/');
    if (idx !== -1) {
      return clean.substring(idx);
    }
  }

  // If pointing to the defunct Google Cloud sample bucket
  if (clean.includes('gtv-videos-bucket')) {
    for (const [key, replacement] of Object.entries(DEPRECATED_URL_MAP)) {
      if (clean.includes(key)) {
        return replacement;
      }
    }
    return FALLBACK_VIDEO_MIRRORS[0];
  }

  // Automatically convert Dropbox share links (?dl=0) into direct raw streams
  if (clean.includes('dropbox.com/')) {
    clean = clean
      .replace('www.dropbox.com', 'dl.dropboxusercontent.com')
      .replace('dropbox.com', 'dl.dropboxusercontent.com')
      .replace(/[?&]dl=0\b/, '')
      .replace(/[?&]dl=1\b/, '');
    if (!clean.includes('raw=1')) {
      clean += (clean.includes('?') ? '&' : '?') + 'raw=1';
    }
  }

  return clean;
}

/**
 * Detects if a URL is a YouTube video link.
 */
export function isYouTubeUrl(url?: string | null): boolean {
  if (!url) return false;
  return /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\//i.test(url.trim());
}

/**
 * Extracts 11-character YouTube video ID from any format:
 * - https://www.youtube.com/watch?v=dQw4w9WgXcQ
 * - https://youtu.be/dQw4w9WgXcQ
 * - https://www.youtube.com/shorts/dQw4w9WgXcQ
 * - https://www.youtube.com/embed/dQw4w9WgXcQ
 * - https://m.youtube.com/watch?v=dQw4w9WgXcQ
 */
export function extractYouTubeVideoId(url?: string | null): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();

  // 1. Shorts / Live
  const shortsMatch = trimmed.match(/(?:youtube\.com\/(?:shorts|live)\/)([a-zA-Z0-9_-]{11})/i);
  if (shortsMatch && shortsMatch[1]) return shortsMatch[1];

  // 2. youtu.be/<id>
  const shortMatch = trimmed.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/i);
  if (shortMatch && shortMatch[1]) return shortMatch[1];

  // 3. embed/<id>
  const embedMatch = trimmed.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/i);
  if (embedMatch && embedMatch[1]) return embedMatch[1];

  // 4. watch?v=<id> or v=<id>
  const watchMatch = trimmed.match(/[?&]v=([a-zA-Z0-9_-]{11})/i);
  if (watchMatch && watchMatch[1]) return watchMatch[1];

  // 5. Generic 11-char regex fallback
  const genericMatch = trimmed.match(/([a-zA-Z0-9_-]{11})/);
  if (genericMatch && isYouTubeUrl(trimmed)) return genericMatch[1];

  return null;
}

/**
 * Generates official YouTube thumbnail image URL.
 */
export function getYouTubeThumbnail(videoIdOrUrl: string, quality: 'maxres' | 'hq' | 'mq' = 'hq'): string {
  const id = extractYouTubeVideoId(videoIdOrUrl) || videoIdOrUrl.trim();
  if (!id) return '/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png';
  if (quality === 'maxres') {
    return `https://img.youtube.com/vi/${id}/maxresdefault.jpg`;
  }
  return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
}

/**
 * Converts YouTube watch URLs or shortlinks to official autoplay-capable embed URLs.
 */
export function getYouTubeEmbedUrl(url: string, autoplay: boolean = true): string | null {
  if (!url) return null;
  const videoId = extractYouTubeVideoId(url);
  if (!videoId) return null;
  const autoParam = autoplay ? 'autoplay=1&' : '';
  return `https://www.youtube.com/embed/${videoId}?${autoParam}rel=0&playsinline=1&enablejsapi=1`;
}

export interface YouTubeInfo {
  videoId: string;
  title: string;
  author: string;
  thumbnailUrl: string;
  maxResThumbnail: string;
  embedUrl: string;
}

/**
 * Resolves YouTube metadata (title, author/choir, thumbnail) from the server endpoint or oEmbed fallback.
 */
export async function fetchYouTubeInfo(url: string): Promise<YouTubeInfo> {
  const cleanUrl = url.trim();
  const videoId = extractYouTubeVideoId(cleanUrl);
  if (!videoId) {
    throw new Error('Please enter a valid YouTube link (e.g., https://www.youtube.com/watch?v=... or https://youtu.be/...)');
  }

  // 1. Try server proxy endpoint
  try {
    const res = await fetch(`/api/youtube/info?url=${encodeURIComponent(cleanUrl)}`);
    if (res.ok) {
      const data = await res.json();
      if (data && data.videoId) {
        return {
          videoId: data.videoId,
          title: data.title || 'Sacred Worship Track',
          author: data.author || 'Seventh-day Adventist Choir',
          thumbnailUrl: data.thumbnailUrl || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
          maxResThumbnail: data.maxResThumbnail || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
          embedUrl: data.embedUrl || `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`
        };
      }
    }
  } catch (_) {}

  // 2. Direct oEmbed / noembed fallback
  try {
    const noembedRes = await fetch(`https://noembed.com/embed?url=${encodeURIComponent(cleanUrl)}`);
    if (noembedRes.ok) {
      const data = await noembedRes.json();
      return {
        videoId,
        title: data.title || 'Sacred Worship Track',
        author: data.author_name || 'Seventh-day Adventist Choir',
        thumbnailUrl: data.thumbnail_url || `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
        maxResThumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
        embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`
      };
    }
  } catch (_) {}

  // 3. Guaranteed instant resolution with valid video ID and default images
  return {
    videoId,
    title: 'Sacred Worship Track',
    author: 'Seventh-day Adventist Choir',
    thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    maxResThumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
    embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1`
  };
}

/**
 * Detects if a URL is a Vimeo link.
 */
export function isVimeoUrl(url?: string | null): boolean {
  if (!url) return false;
  return /^(https?:\/\/)?(www\.|player\.)?vimeo\.com\//i.test(url.trim());
}

/**
 * Converts Vimeo link to Vimeo embed URL.
 */
export function getVimeoEmbedUrl(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.includes('player.vimeo.com/video/')) return trimmed;
  const match = trimmed.match(/vimeo\.com\/(?:channels\/(?:\w+\/)?|groups\/([^\/]*)\/videos\/|album\/(\d+)\/video\/|)(\d+)(?:$|\/|\?)/i);
  if (match && match[3]) {
    return `https://player.vimeo.com/video/${match[3]}?autoplay=1`;
  }
  return null;
}

/**
 * Detects if a URL is a Google Drive video link.
 */
export function isGoogleDriveUrl(url?: string | null): boolean {
  if (!url) return false;
  return /drive\.google\.com\/(file\/d\/|open\?id=|uc\?)/i.test(url.trim());
}

/**
 * Extracts Google Drive File ID and returns the official Google Drive HD Embed Player URL.
 */
export function getGoogleDriveEmbedUrl(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  const fileMatch = trimmed.match(/\/file\/d\/([a-zA-Z0-9_-]+)/i);
  if (fileMatch && fileMatch[1]) {
    return `https://drive.google.com/file/d/${fileMatch[1]}/preview`;
  }
  const idMatch = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/i);
  if (idMatch && idMatch[1]) {
    return `https://drive.google.com/file/d/${idMatch[1]}/preview`;
  }
  return null;
}

/**
 * Detects if a URL is a MEGA.nz video link.
 */
export function isMegaUrl(url?: string | null): boolean {
  if (!url) return false;
  return /mega\.nz\/(file|embed)\//i.test(url.trim());
}

/**
 * Converts MEGA.nz file share link to MEGA embed player URL.
 */
export function getMegaEmbedUrl(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.includes('mega.nz/embed/')) return trimmed;
  if (trimmed.includes('mega.nz/file/')) {
    return trimmed.replace('mega.nz/file/', 'mega.nz/embed/');
  }
  return null;
}

/**
 * Detects if a URL is a Dailymotion video link.
 */
export function isDailymotionUrl(url?: string | null): boolean {
  if (!url) return false;
  return /(dailymotion\.com\/(video|embed)|dai\.ly\/)/i.test(url.trim());
}

/**
 * Converts Dailymotion link to embed URL.
 */
export function getDailymotionEmbedUrl(url: string): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (trimmed.includes('dailymotion.com/embed/video/')) return trimmed;
  const shortMatch = trimmed.match(/dai\.ly\/([a-zA-Z0-9]+)/i);
  if (shortMatch && shortMatch[1]) {
    return `https://www.dailymotion.com/embed/video/${shortMatch[1]}?autoplay=1`;
  }
  const videoMatch = trimmed.match(/dailymotion\.com\/video\/([a-zA-Z0-9]+)/i);
  if (videoMatch && videoMatch[1]) {
    return `https://www.dailymotion.com/embed/video/${videoMatch[1]}?autoplay=1`;
  }
  return null;
}

/**
 * Detects if a URL is an Internet Archive details/embed page (not a direct .mp4 download).
 */
export function isArchiveEmbedUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (/\.(mp4|webm|mkv|mov|ogg)(\?.*)?$/i.test(trimmed)) return false;
  return /archive\.org\/(details|embed)\/([a-zA-Z0-9._-]+)/i.test(trimmed);
}

export function getArchiveEmbedUrl(url: string): string | null {
  if (!url) return null;
  const match = url.trim().match(/archive\.org\/(?:details|embed)\/([a-zA-Z0-9._-]+)/i);
  if (match && match[1]) {
    return `https://archive.org/embed/${match[1]}?autoplay=1`;
  }
  return null;
}

/**
 * Universal helper to check if a URL should be rendered via an embedded player iframe
 * (YouTube, Vimeo, Google Drive, MEGA.nz, Dailymotion, Internet Archive Page).
 */
export function isUniversalEmbedUrl(url?: string | null): boolean {
  if (!url) return false;
  return (
    isYouTubeUrl(url) ||
    isVimeoUrl(url) ||
    isGoogleDriveUrl(url) ||
    isMegaUrl(url) ||
    isDailymotionUrl(url) ||
    isArchiveEmbedUrl(url)
  );
}

export function getUniversalEmbedUrl(url?: string | null): string | null {
  if (!url) return null;
  if (isYouTubeUrl(url)) return getYouTubeEmbedUrl(url);
  if (isVimeoUrl(url)) return getVimeoEmbedUrl(url);
  if (isGoogleDriveUrl(url)) return getGoogleDriveEmbedUrl(url);
  if (isMegaUrl(url)) return getMegaEmbedUrl(url);
  if (isDailymotionUrl(url)) return getDailymotionEmbedUrl(url);
  if (isArchiveEmbedUrl(url)) return getArchiveEmbedUrl(url);
  return null;
}

/**
 * Converts any cloud share link (Google Drive, Dropbox, Mega.nz, Archive.org, YouTube, Vimeo, Dailymotion)
 * into a ready-to-stream URL and identifies the storage provider.
 */
export function convertCloudShareUrl(rawUrl: string): {
  streamUrl: string;
  providerName: string;
  isEmbed: boolean;
  notes: string;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { streamUrl: '', providerName: 'Unknown', isEmbed: false, notes: '' };
  }

  if (isGoogleDriveUrl(trimmed)) {
    const embed = getGoogleDriveEmbedUrl(trimmed) || trimmed;
    return {
      streamUrl: embed,
      providerName: 'Google Drive (15GB Free Cloud)',
      isEmbed: true,
      notes: 'Converted Google Drive share link to HD Embed Stream. Make sure file sharing is set to "Anyone with the link".'
    };
  }

  if (isMegaUrl(trimmed)) {
    const embed = getMegaEmbedUrl(trimmed) || trimmed;
    return {
      streamUrl: embed,
      providerName: 'MEGA.nz (20GB Free Cloud)',
      isEmbed: true,
      notes: 'Converted MEGA file link to MEGA Embed Stream.'
    };
  }

  if (trimmed.includes('dropbox.com')) {
    const direct = normalizeVideoUrl(trimmed);
    return {
      streamUrl: direct,
      providerName: 'Dropbox Direct Stream',
      isEmbed: false,
      notes: 'Converted Dropbox share link (?dl=0) to direct raw MP4 stream (dl.dropboxusercontent.com).'
    };
  }

  if (isYouTubeUrl(trimmed)) {
    const embed = getYouTubeEmbedUrl(trimmed) || trimmed;
    return {
      streamUrl: embed,
      providerName: 'YouTube (Public / Unlisted HD)',
      isEmbed: true,
      notes: 'Converted YouTube watch/short link to clean ad-free player embed.'
    };
  }

  if (isVimeoUrl(trimmed)) {
    const embed = getVimeoEmbedUrl(trimmed) || trimmed;
    return {
      streamUrl: embed,
      providerName: 'Vimeo HD Cloud',
      isEmbed: true,
      notes: 'Converted Vimeo URL to player embed.'
    };
  }

  if (isDailymotionUrl(trimmed)) {
    const embed = getDailymotionEmbedUrl(trimmed) || trimmed;
    return {
      streamUrl: embed,
      providerName: 'Dailymotion Cloud',
      isEmbed: true,
      notes: 'Converted Dailymotion URL to player embed.'
    };
  }

  if (isArchiveEmbedUrl(trimmed)) {
    const embed = getArchiveEmbedUrl(trimmed) || trimmed;
    return {
      streamUrl: embed,
      providerName: 'Internet Archive (Archive.org)',
      isEmbed: true,
      notes: 'Converted Archive.org item page to embed stream.'
    };
  }

  if (trimmed.includes('archive.org/download/')) {
    return {
      streamUrl: trimmed,
      providerName: 'Internet Archive Direct MP4',
      isEmbed: false,
      notes: 'Direct Archive.org MP4 stream detected (HTTP 206 byte-range supported).'
    };
  }

  if (trimmed.includes('/api/videos/stream/')) {
    return {
      streamUrl: trimmed,
      providerName: 'Built-In App Server Store',
      isEmbed: false,
      notes: 'Direct Built-In Server HTTP 206 stream.'
    };
  }

  return {
    streamUrl: normalizeVideoUrl(trimmed),
    providerName: 'Direct Cloud MP4 / CDN',
    isEmbed: false,
    notes: 'Direct video URL ready for HTML5 streaming.'
  };
}

/* =========================================================================
   IndexedDB Media Storage for Uploaded Local Videos
   Allows videos uploaded from the user's computer to persist locally in the
   browser across page refreshes and tab reloads.
========================================================================= */

const DB_NAME = 'CineSphereMediaDB';
const DB_VERSION = 2;
const STORE_NAME = 'videos';
const ACTIVE_UPLOAD_STORE = 'active_uploads';

// High-performance in-memory blob URL cache for instantaneous zero-latency playback
const MEMORY_VIDEO_BLOBS = new Map<string, string>();

export function registerLocalVideoBlob(key: string, objectUrl: string): void {
  if (!key || !objectUrl) return;
  const cleanKey = key.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
  MEMORY_VIDEO_BLOBS.set(key, objectUrl);
  MEMORY_VIDEO_BLOBS.set(cleanKey, objectUrl);
  const baseName = cleanKey.split('/').pop();
  if (baseName) {
    MEMORY_VIDEO_BLOBS.set(baseName, objectUrl);
  }
}

export function isAudioMediaUrl(url?: string | null): boolean {
  if (!url) return false;
  let clean = url.toLowerCase().split('?')[0];
  try {
    clean = decodeURIComponent(clean).toLowerCase();
  } catch (_) {}
  return /\.(mp3|wav|m4a|aac|flac|weba|ogg)$/i.test(clean) || clean.includes('/music/');
}

export function normalizeMimeType(explicitType?: string | null, fileName?: string | null): string {
  const raw = (explicitType || '').split(';')[0].trim().toLowerCase();
  if (raw && raw !== 'application/octet-stream' && raw !== 'binary/octet-stream') {
    if (raw === 'audio/x-m4a' || raw === 'audio/m4a' || raw === 'audio/mp4a-latm') {
      return 'audio/mp4';
    }
    if (raw === 'audio/mp3') {
      return 'audio/mpeg';
    }
    if (raw === 'audio/x-wav') {
      return 'audio/wav';
    }
    if (raw === 'video/x-m4v') {
      return 'video/mp4';
    }
    return raw;
  }
  const clean = (fileName || '').toLowerCase().split('?')[0];
  if (clean.endsWith('.mp3')) return 'audio/mpeg';
  if (clean.endsWith('.wav')) return 'audio/wav';
  if (clean.endsWith('.m4a')) return 'audio/mp4';
  if (clean.endsWith('.aac')) return 'audio/aac';
  if (clean.endsWith('.flac')) return 'audio/flac';
  if (clean.endsWith('.ogg')) return 'audio/ogg';
  if (clean.endsWith('.weba')) return 'audio/webm';
  if (clean.endsWith('.webm')) return 'video/webm';
  if (clean.endsWith('.mov')) return 'video/quicktime';
  if (clean.endsWith('.mkv')) return 'video/x-matroska';
  return 'video/mp4';
}

export function getMediaMimeType(fileName?: string | null, explicitType?: string | null): string {
  return normalizeMimeType(explicitType, fileName);
}

export function isSupportedAudioFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return (
    /\.(mp3|wav|m4a|aac|flac|ogg|weba)$/i.test(name) ||
    type.startsWith('audio/')
  );
}

export function isSupportedImageFile(file: File): boolean {
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return (
    /\.(jpg|jpeg|png|webp)$/i.test(name) ||
    ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(type)
  );
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(ACTIVE_UPLOAD_STORE)) {
        db.createObjectStore(ACTIVE_UPLOAD_STORE);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Saves an active upload File/Blob in IndexedDB so that if the user refreshes the page (F5 / pull-to-refresh)
 * or reopens the tab, the upload automatically resumes in the background at the top of the device!
 */
export async function storeActiveUploadBlob(cleanName: string, blob: Blob): Promise<void> {
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(ACTIVE_UPLOAD_STORE, 'readwrite');
      const store = tx.objectStore(ACTIVE_UPLOAD_STORE);
      const req = store.put(blob, cleanName);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch (_) {}
}

export async function getActiveUploadBlob(cleanName: string): Promise<Blob | null> {
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(ACTIVE_UPLOAD_STORE, 'readonly');
      const store = tx.objectStore(ACTIVE_UPLOAD_STORE);
      const req = store.get(cleanName);
      req.onsuccess = () => {
        if (req.result && req.result instanceof Blob) {
          resolve(req.result);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    });
  } catch (_) {
    return null;
  }
}

export async function deleteActiveUploadBlob(cleanName: string): Promise<void> {
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(ACTIVE_UPLOAD_STORE, 'readwrite');
      const store = tx.objectStore(ACTIVE_UPLOAD_STORE);
      const req = store.delete(cleanName);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch (_) {}
}

/**
 * Stores a video file/blob locally in IndexedDB associated with a movie ID.
 * Large videos (> 250MB) are safely kept in memory cache to avoid quota stall in iframes.
 */
export async function storeLocalVideo(movieId: string, blob: Blob): Promise<void> {
  if (blob.size > 250 * 1024 * 1024) {
    // Avoid quota freeze in iframes for large multi-gigabyte media
    return;
  }
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const request = store.put(blob, movieId);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve(); // Non-blocking: never crash on quota
    });
  } catch (err) {
    console.warn('Local storage cache note:', err);
  }
}

/**
 * Retrieves a stored video blob from memory cache or IndexedDB and returns an object URL.
 */
export async function getLocalVideoUrl(movieId: string): Promise<string | null> {
  if (!movieId) return null;
  const decodedRaw = decodeURIComponent(movieId.split('?')[0].split('/').pop() || movieId);
  const cleanKey = movieId.toLowerCase().replace(/[^a-z0-9._-]/g, '_');
  const baseName = cleanKey.split('/').pop() || cleanKey;
  const cleanDecoded = decodedRaw.toLowerCase().replace(/[^a-z0-9._-]/g, '_');

  // 1. Check in-memory instant cache first
  if (MEMORY_VIDEO_BLOBS.has(movieId)) return MEMORY_VIDEO_BLOBS.get(movieId)!;
  if (MEMORY_VIDEO_BLOBS.has(decodedRaw)) return MEMORY_VIDEO_BLOBS.get(decodedRaw)!;
  if (MEMORY_VIDEO_BLOBS.has(cleanKey)) return MEMORY_VIDEO_BLOBS.get(cleanKey)!;
  if (MEMORY_VIDEO_BLOBS.has(cleanDecoded)) return MEMORY_VIDEO_BLOBS.get(cleanDecoded)!;
  if (MEMORY_VIDEO_BLOBS.has(baseName)) return MEMORY_VIDEO_BLOBS.get(baseName)!;

  // 2. Check IndexedDB
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(movieId);
      request.onsuccess = () => {
        const result = request.result;
        if (result && result instanceof Blob) {
          const freshUrl = URL.createObjectURL(result);
          registerLocalVideoBlob(movieId, freshUrl);
          resolve(freshUrl);
          return;
        }

        // Try decoded filename in IndexedDB
        if (decodedRaw && decodedRaw !== movieId) {
          const req2 = store.get(decodedRaw);
          req2.onsuccess = () => {
            const res2 = req2.result;
            if (res2 && res2 instanceof Blob) {
              const fresh2 = URL.createObjectURL(res2);
              registerLocalVideoBlob(movieId, fresh2);
              resolve(fresh2);
              return;
            }
            resolve(null);
          };
          req2.onerror = () => resolve(null);
          return;
        }

        resolve(null);
      };
      request.onerror = () => resolve(null);
    });
  } catch (err) {
    return null;
  }
}

/**
 * Deletes a stored local video from IndexedDB and memory cache.
 */
export async function deleteLocalVideo(movieId: string): Promise<void> {
  MEMORY_VIDEO_BLOBS.delete(movieId);
  try {
    const db = await openDatabase();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const request = store.delete(movieId);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
    });
  } catch (err) {
    console.warn('Error deleting from IndexedDB:', err);
  }
}

/* =========================================================================
   Cloud Storage for Firebase Direct Video Upload & Streaming
   Allows streaming video directly from the user's Firebase Cloud Storage bucket.
========================================================================= */

export function isFirebaseStorageUnavailableError(err: any): boolean {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'storage/bucket-not-found' ||
    code === 'storage/retry-limit-exceeded' ||
    code === 'storage/unknown' ||
    code === 'storage/unauthorized' ||
    msg.includes('bucket') ||
    msg.includes('not found') ||
    msg.includes('404') ||
    msg.includes('timed out') ||
    msg.includes('permission denied')
  );
}

const FIREBASE_BUCKET_READY_CACHE = new Map<string, boolean>();

export function isFirebaseStorageKnownUnavailable(): boolean {
  const bucket = storage.app.options.storageBucket;
  return Boolean(bucket && FIREBASE_BUCKET_READY_CACHE.get(bucket) === false);
}

async function ensureFirebaseBucketReady(bucket?: string): Promise<void> {
  if (!bucket) return;
  const cached = FIREBASE_BUCKET_READY_CACHE.get(bucket);
  if (cached === false) {
    const err: any = new Error('Firebase Storage bucket is not initialized yet (HTTP 404).');
    err.code = 'storage/bucket-not-found';
    throw err;
  }
  if (cached === true) return;
  try {
    const probe = await fetch(`https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(bucket)}/o?maxResults=1`);
    if (probe.status === 404) {
      FIREBASE_BUCKET_READY_CACHE.set(bucket, false);
      const err: any = new Error('Firebase Storage bucket is not initialized yet (HTTP 404).');
      err.code = 'storage/bucket-not-found';
      throw err;
    }
    FIREBASE_BUCKET_READY_CACHE.set(bucket, true);
  } catch (err: any) {
    if (err?.code === 'storage/bucket-not-found') {
      throw err;
    }
    // Ignore CORS or transient fetch probe errors and allow SDK upload attempt
  }
}

function mapFirebaseStorageError(err: any): Error {
  const code = err?.code || '';
  if (code === 'storage/bucket-not-found' || String(err?.message || '').includes('404')) {
    return new Error(
      'Firebase Storage bucket has not been enabled in Firebase Console yet (404 Not Found). Using Built-In Server Storage keeps uploads & streaming working immediately.'
    );
  }
  if (code === 'storage/unauthorized') {
    return new Error(
      'Firebase Storage permission denied. Please sign in with your authorized Admin Google account and verify Firebase Storage rules permit uploads.'
    );
  }
  if (code === 'storage/canceled') {
    return new Error('Upload was canceled.');
  }
  if (code === 'storage/retry-limit-exceeded') {
    return new Error('Network timed out while uploading to Firebase Storage. Please check your connection and try again.');
  }
  return new Error(err?.message || 'Failed to upload file to Firebase Storage.');
}

export interface FirebaseMediaUploadResult {
  downloadUrl: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

/**
 * Direct Phone / Desktop Upload to Firebase Storage (Audio MP3/WAV/M4A/AAC or Video).
 * Never switches away from Firebase Storage silently and preserves original audio extensions.
 */
export async function uploadMediaToFirebaseStorage(
  file: File | Blob,
  movieId: string,
  onProgress?: (progress: UploadProgressInfo) => void,
  controllerOut?: (ctrl: ResumableUploadController) => void
): Promise<FirebaseMediaUploadResult> {
  const rawName = file instanceof File ? file.name : `${movieId}.mp3`;
  const cleanName = sanitizeUploadFileName(rawName);
  const isAudio = (file instanceof File && isSupportedAudioFile(file)) || isAudioMediaUrl(cleanName);
  const folder = isAudio ? 'music' : 'movies';
  const storagePath = `${folder}/${movieId}_${cleanName}`;
  const mimeType = getMediaMimeType(cleanName, file.type);

  const localBlobUrl = URL.createObjectURL(file);
  registerLocalVideoBlob(movieId, localBlobUrl);
  registerLocalVideoBlob(cleanName, localBlobUrl);
  registerLocalVideoBlob(storagePath, localBlobUrl);

  const emit = (info: UploadProgressInfo) => {
    upsertPersistentUploadSession({
      id: movieId,
      cleanName,
      fileName: rawName,
      totalBytes: info.totalBytes || file.size,
      bytesTransferred: info.bytesTransferred,
      percent: info.percent,
      speedMBps: info.speedMBps,
      timeRemainingSec: info.timeRemainingSec,
      state: info.state || 'uploading',
      statusMessage: info.statusMessage,
      storagePath,
      needsFileReselect: false
    });
    if (onProgress) onProgress(info);
  };

  if (!auth.currentUser) {
    throw new Error('Please sign in with your authorized Admin Google account before uploading to Firebase Storage.');
  }

  await ensureFirebaseBucketReady(storage.app.options.storageBucket);

  storage.maxUploadRetryTime = 25000;
  storage.maxOperationRetryTime = 15000;

  const storageRef = ref(storage, storagePath);
  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: mimeType,
    customMetadata: {
      originalName: rawName,
      uploadedBy: auth.currentUser.email || auth.currentUser.uid
    }
  });

  let manuallyPaused = false;
  let currentBytes = 0;

  if (controllerOut) {
    controllerOut({
      pause: () => {
        manuallyPaused = true;
        try { uploadTask.pause(); } catch (_) {}
      },
      resume: () => {
        manuallyPaused = false;
        try { uploadTask.resume(); } catch (_) {}
      },
      cancel: () => {
        try { uploadTask.cancel(); } catch (_) {}
      },
      isPaused: () => manuallyPaused,
      getBytesTransferred: () => currentBytes
    });
  }

  return await new Promise((resolve, reject) => {
    let lastBytes = 0;
    let lastTime = Date.now();
    let currentSpeed = 0;

    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const total = snapshot.totalBytes || file.size;
        const transferred = snapshot.bytesTransferred;
        currentBytes = transferred;
        const now = Date.now();
        const dt = (now - lastTime) / 1000;

        if (transferred > lastBytes && dt >= 0.25) {
          const instantSpeed = ((transferred - lastBytes) / (1024 * 1024)) / dt;
          currentSpeed = currentSpeed > 0 ? currentSpeed * 0.6 + instantSpeed * 0.4 : instantSpeed;
          lastBytes = transferred;
          lastTime = now;
        }

        const remainingBytes = Math.max(0, total - transferred);
        const timeRemainingSec = currentSpeed > 0 ? Math.round((remainingBytes / (1024 * 1024)) / currentSpeed) : 0;
        const pct = total > 0 ? Math.min(99, Math.round((transferred / total) * 100)) : 0;
        const state: UploadSessionState =
          snapshot.state === 'paused'
            ? (typeof navigator !== 'undefined' && !navigator.onLine ? 'waiting_network' : 'paused')
            : 'uploading';

        emit({
          percent: pct,
          bytesTransferred: transferred,
          totalBytes: total,
          speedMBps: Math.round(currentSpeed * 10) / 10,
          timeRemainingSec,
          state,
          statusMessage:
            state === 'waiting_network'
              ? `Waiting for network at ${pct}%...`
              : state === 'paused'
                ? `Paused at ${pct}%`
                : `Uploading to Firebase Storage (${pct}%)`
        });
      },
      (err) => {
        const mapped = mapFirebaseStorageError(err);
        emit({
          percent: file.size > 0 ? Math.round((currentBytes / file.size) * 100) : 0,
          bytesTransferred: currentBytes,
          totalBytes: file.size,
          speedMBps: 0,
          timeRemainingSec: 0,
          state: 'error',
          statusMessage: mapped.message
        });
        reject(mapped);
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          registerLocalVideoBlob(downloadUrl, localBlobUrl);
          upsertPersistentUploadSession({
            id: movieId,
            cleanName,
            fileName: rawName,
            totalBytes: file.size,
            bytesTransferred: file.size,
            percent: 100,
            speedMBps: Math.round(currentSpeed * 10) / 10,
            timeRemainingSec: 0,
            state: 'completed',
            streamUrl: downloadUrl,
            storagePath,
            statusMessage: 'Uploaded 100% to Firebase Storage!'
          });
          if (onProgress) {
            onProgress({
              percent: 100,
              bytesTransferred: file.size,
              totalBytes: file.size,
              speedMBps: Math.round(currentSpeed * 10) / 10,
              timeRemainingSec: 0,
              state: 'completed',
              statusMessage: 'Uploaded 100% to Firebase Storage!'
            });
          }
          resolve({
            downloadUrl,
            storagePath,
            fileName: cleanName,
            mimeType,
            fileSize: file.size
          });
        } catch (urlErr: any) {
          reject(mapFirebaseStorageError(urlErr));
        }
      }
    );
  });
}

/**
 * Uploads an audio or video file directly to Firebase Cloud Storage (preserving real audio extension).
 */
export async function uploadVideoToFirebaseStorage(
  file: File | Blob,
  movieId: string,
  onProgress?: (percent: number) => void,
  controllerOut?: (ctrl: ResumableUploadController) => void
): Promise<string> {
  const res = await uploadMediaToFirebaseStorage(
    file,
    movieId,
    (info) => {
      if (onProgress) onProgress(info.percent);
    },
    controllerOut
  );
  return res.downloadUrl;
}

/**
 * Constructs the canonical Firebase Cloud Storage media URL for a given filename or storage path.
 * Runs instantly in 0 milliseconds.
 */
export function generateFirebaseStorageUrl(filenameOrPath: string): string {
  const bucket = 'ultimate-rainfall-6f6jr.firebasestorage.app';
  let clean = filenameOrPath.trim();

  // If already a full URL, return directly
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }

  const explicitFolderMatch = clean.match(/^(music|movies|covers)[\/\\]+(.+)$/i);
  const explicitFolder = explicitFolderMatch ? explicitFolderMatch[1].toLowerCase() : '';
  clean = explicitFolderMatch ? explicitFolderMatch[2] : clean;

  // Sanitize filename for cloud storage
  let sanitized = clean
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  if (!sanitized) {
    sanitized = `tumutendereze_sda_stream_${Date.now()}.mp3`;
  }

  // Preserve audio/video extensions; default to .mp3 if none provided
  if (!/\.(mp3|wav|m4a|aac|flac|ogg|weba|mp4|webm|mkv|mov)$/i.test(sanitized)) {
    sanitized += '.mp3';
  }

  const isAudio = /\.(mp3|wav|m4a|aac|flac|ogg|weba)$/i.test(sanitized);
  const folder = explicitFolder || (isAudio ? 'music' : 'movies');
  const fullPath = `${folder}/${sanitized}`;
  const encodedPath = encodeURIComponent(fullPath);
  return `https://firebasestorage.googleapis.com/v0/b/${bucket}/o/${encodedPath}?alt=media`;
}

export type UploadSessionState =
  | 'uploading'
  | 'paused'
  | 'waiting_network'
  | 'resumed'
  | 'completed'
  | 'error';

export interface UploadProgressInfo {
  percent: number;
  bytesTransferred: number;
  totalBytes: number;
  speedMBps: number;
  timeRemainingSec: number;
  state?: UploadSessionState;
  statusMessage?: string;
  resumedFromBytes?: number;
  chunkIndex?: number;
  totalChunks?: number;
}

export interface ResumableUploadController {
  pause: () => void;
  resume: () => void;
  cancel: () => void;
  isPaused: () => boolean;
  getBytesTransferred: () => number;
}

export interface ServerUploadStatus {
  exists: boolean;
  fileName: string;
  uploadedBytes: number;
  totalSize: number;
  isComplete: boolean;
  streamUrl: string;
}

const UPLOAD_CHECKPOINTS_KEY = 'cinesphere_resumable_checkpoints';
const PERSISTENT_TOP_UPLOADS_KEY = 'kazinga_persistent_top_uploads_v1';
const DEFAULT_DOCUMENT_TITLE = 'TUMUTENDEREZE SDA MUSIC – Seventh-day Adventist Choirs, Quartets & Hymns';

export interface PersistentTopUploadSession {
  id: string;
  title: string;
  fileName: string;
  cleanName: string;
  totalBytes: number;
  bytesTransferred: number;
  percent: number;
  speedMBps: number;
  timeRemainingSec: number;
  state: UploadSessionState;
  statusMessage?: string;
  streamUrl?: string;
  storagePath?: string;
  updatedAt: number;
  needsFileReselect?: boolean;
}

type PersistentUploadListener = (sessions: PersistentTopUploadSession[]) => void;
const PERSISTENT_UPLOAD_LISTENERS = new Set<PersistentUploadListener>();
const ACTIVE_CONTROLLERS = new Map<string, ResumableUploadController>();
const ACTIVE_UPLOAD_PROMISES = new Map<string, Promise<{ downloadUrl: string; storagePath: string; fileName: string }>>();
const EXTRA_PROGRESS_CALLBACKS = new Map<string, Set<(prog: UploadProgressInfo) => void>>();

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let lastNotifSentAt = 0;

export function initBackgroundUploadServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null);
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register('/sw.js')
      .catch(() => null);
  }
  return swRegistrationPromise;
}

export async function requestDeviceTopNotificationPermission(): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  try {
    const res = await Notification.requestPermission();
    return res === 'granted';
  } catch (_) {
    return false;
  }
}

function formatMBText(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

async function sendTopOfDeviceSystemNotification(session: PersistentTopUploadSession, isComplete = false) {
  if (typeof window === 'undefined') return;

  // Update browser tab / top window bar title so it is always visible at the top of the device
  if (isComplete) {
    document.title = `✅ 100% Uploaded (${session.title}) • TUMUTENDEREZE SDA MUSIC`;
    setTimeout(() => {
      const active = getPersistentUploadSessions().find(
        (s) => s.state === 'uploading' || s.state === 'resumed'
      );
      if (!active) document.title = DEFAULT_DOCUMENT_TITLE;
    }, 6000);
  } else if (session.state === 'uploading' || session.state === 'resumed') {
    document.title = `⬆️ ${session.percent}% Uploading (${formatMBText(session.bytesTransferred)}/${formatMBText(session.totalBytes)}) • TUMUTENDEREZE SDA MUSIC`;
  } else if (session.state === 'waiting_network') {
    document.title = `📡 Paused at ${session.percent}% (Waiting for Network) • TUMUTENDEREZE SDA MUSIC`;
  } else if (session.state === 'paused') {
    document.title = `⏸️ Paused at ${session.percent}% • TUMUTENDEREZE SDA MUSIC`;
  }

  // Throttle system notification bar updates to at most every 900ms unless completed or state changed
  const now = Date.now();
  if (!isComplete && session.state === 'uploading' && now - lastNotifSentAt < 900) {
    return;
  }
  lastNotifSentAt = now;

  if (!('Notification' in window) || Notification.permission !== 'granted') return;

  try {
    const reg = await initBackgroundUploadServiceWorker();
    const sw = reg?.active || navigator.serviceWorker?.controller;
    if (sw) {
      sw.postMessage({
        type: isComplete ? 'UPLOAD_COMPLETE_NOTIFICATION' : 'UPLOAD_PROGRESS_NOTIFICATION',
        payload: {
          title: session.title,
          fileName: session.fileName,
          percent: session.percent,
          bytesMB: formatMBText(session.bytesTransferred),
          totalMB: formatMBText(session.totalBytes),
          speedMBps: session.speedMBps,
          state: session.state,
          streamUrl: session.streamUrl
        }
      });
    } else if (reg && reg.showNotification) {
      await reg.showNotification(
        isComplete
          ? `✅ Upload 100% Complete: ${session.title}`
          : `⬆️ Uploading ${session.percent}% • ${session.title}`,
        {
          body: isComplete
            ? 'Video upload finished in background! Ready to generate link.'
            : `${formatMBText(session.bytesTransferred)} / ${formatMBText(session.totalBytes)} (${session.speedMBps || 0} MB/s)`,
          icon: '/icon.svg',
          tag: 'kazinga-active-upload',
          silent: !isComplete
        }
      );
    }
  } catch (_) {}
}

export function getPersistentUploadSessions(): PersistentTopUploadSession[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(PERSISTENT_TOP_UPLOADS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function savePersistentUploadSessions(sessions: PersistentTopUploadSession[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(PERSISTENT_TOP_UPLOADS_KEY, JSON.stringify(sessions));
  } catch (_) {}
  PERSISTENT_UPLOAD_LISTENERS.forEach((listener) => {
    try {
      listener(sessions);
    } catch (_) {}
  });
}

export function upsertPersistentUploadSession(
  partial: Partial<PersistentTopUploadSession> & { cleanName: string }
): PersistentTopUploadSession {
  const current = getPersistentUploadSessions();
  const idx = current.findIndex((s) => s.cleanName === partial.cleanName || s.id === partial.id);
  const prettyTitle =
    partial.title ||
    (partial.fileName || partial.cleanName)
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const existing = idx >= 0 ? current[idx] : undefined;
  const merged: PersistentTopUploadSession = {
    id: partial.id || existing?.id || partial.cleanName,
    title: partial.title || existing?.title || prettyTitle,
    fileName: partial.fileName || existing?.fileName || partial.cleanName,
    cleanName: partial.cleanName,
    totalBytes: partial.totalBytes ?? existing?.totalBytes ?? 0,
    bytesTransferred: partial.bytesTransferred ?? existing?.bytesTransferred ?? 0,
    percent: partial.percent ?? existing?.percent ?? 0,
    speedMBps: partial.speedMBps ?? existing?.speedMBps ?? 0,
    timeRemainingSec: partial.timeRemainingSec ?? existing?.timeRemainingSec ?? 0,
    state: partial.state || existing?.state || 'uploading',
    statusMessage: partial.statusMessage ?? existing?.statusMessage,
    streamUrl: partial.streamUrl ?? existing?.streamUrl,
    storagePath: partial.storagePath ?? existing?.storagePath,
    updatedAt: Date.now(),
    needsFileReselect: partial.needsFileReselect ?? existing?.needsFileReselect ?? false
  };

  const next = idx >= 0 ? current.map((s, i) => (i === idx ? merged : s)) : [merged, ...current];
  savePersistentUploadSessions(next);
  sendTopOfDeviceSystemNotification(merged, merged.state === 'completed');
  return merged;
}

export function subscribeToPersistentUploads(listener: PersistentUploadListener): () => void {
  PERSISTENT_UPLOAD_LISTENERS.add(listener);
  try {
    listener(getPersistentUploadSessions());
  } catch (_) {}
  return () => {
    PERSISTENT_UPLOAD_LISTENERS.delete(listener);
  };
}

export function pausePersistentUpload(idOrCleanName: string) {
  const ctrl = ACTIVE_CONTROLLERS.get(idOrCleanName);
  if (ctrl) {
    ctrl.pause();
  }
}

export async function resumePersistentUpload(idOrCleanName: string, providedFile?: File) {
  const ctrl = ACTIVE_CONTROLLERS.get(idOrCleanName);
  if (ctrl) {
    ctrl.resume();
    return;
  }

  // If no in-memory controller exists (e.g. after a page refresh), recover from IndexedDB or providedFile!
  const sessions = getPersistentUploadSessions();
  const session = sessions.find((s) => s.id === idOrCleanName || s.cleanName === idOrCleanName);
  if (!session) return;

  const blob = providedFile || (await getActiveUploadBlob(session.cleanName));
  if (blob) {
    upsertPersistentUploadSession({
      cleanName: session.cleanName,
      state: 'resumed',
      needsFileReselect: false,
      statusMessage: `Resuming upload from ${session.percent}% in background...`
    });
    uploadToBuiltInServer(blob, session.fileName).catch(() => {});
  } else {
    upsertPersistentUploadSession({
      cleanName: session.cleanName,
      needsFileReselect: true,
      state: 'paused',
      statusMessage: `Tap "Select File to Continue" to resume from ${session.percent}%`
    });
  }
}

export function dismissPersistentUpload(idOrCleanName: string) {
  const ctrl = ACTIVE_CONTROLLERS.get(idOrCleanName);
  if (ctrl) {
    try {
      ctrl.cancel();
    } catch (_) {}
    ACTIVE_CONTROLLERS.delete(idOrCleanName);
  }
  const sessions = getPersistentUploadSessions();
  const target = sessions.find((s) => s.id === idOrCleanName || s.cleanName === idOrCleanName);
  if (target) {
    deleteActiveUploadBlob(target.cleanName).catch(() => {});
  }
  const remaining = sessions.filter((s) => s.id !== idOrCleanName && s.cleanName !== idOrCleanName);
  savePersistentUploadSessions(remaining);
  if (remaining.length === 0 && typeof document !== 'undefined') {
    document.title = DEFAULT_DOCUMENT_TITLE;
  }
}

export function clearCompletedPersistentUploads() {
  const sessions = getPersistentUploadSessions();
  sessions
    .filter((s) => s.state === 'completed')
    .forEach((s) => {
      deleteActiveUploadBlob(s.cleanName).catch(() => {});
    });
  const remaining = sessions.filter((s) => s.state !== 'completed');
  savePersistentUploadSessions(remaining);
}

let hasBootResumed = false;

/**
 * Automatically called when the app boots or refreshes (F5 / Pull-to-Refresh).
 * Checks any unfinished uploads in localStorage + IndexedDB, verifies exact bytes on the server,
 * and seamlessly continues uploading at the top of the device without losing progress!
 */
export async function resumePersistedUploadsAfterPageRefresh(): Promise<void> {
  if (hasBootResumed || typeof window === 'undefined') return;
  hasBootResumed = true;

  initBackgroundUploadServiceWorker().catch(() => {});

  const sessions = getPersistentUploadSessions();
  if (sessions.length === 0) return;

  for (const session of sessions) {
    if (session.state === 'completed') continue;
    if (ACTIVE_UPLOAD_PROMISES.has(session.cleanName)) continue;

    // 1. Check server status for exact bytes on disk
    const serverStatus = await checkServerUploadStatus(session.cleanName, session.totalBytes);
    if (serverStatus.isComplete && serverStatus.uploadedBytes >= session.totalBytes && session.totalBytes > 0) {
      upsertPersistentUploadSession({
        cleanName: session.cleanName,
        bytesTransferred: session.totalBytes,
        percent: 100,
        state: 'completed',
        streamUrl: serverStatus.streamUrl,
        needsFileReselect: false,
        statusMessage: 'Upload 100% Finished! Ready to generate or copy link.'
      });
      continue;
    }

    const latestBytes =
      serverStatus.exists && serverStatus.uploadedBytes > 0
        ? serverStatus.uploadedBytes
        : session.bytesTransferred;
    const latestPct =
      session.totalBytes > 0 ? Math.min(99, Math.round((latestBytes / session.totalBytes) * 100)) : session.percent;

    // 2. Try to load the File/Blob from IndexedDB to auto-continue immediately after page refresh!
    const cachedBlob = await getActiveUploadBlob(session.cleanName);
    if (cachedBlob && cachedBlob.size > 0) {
      upsertPersistentUploadSession({
        cleanName: session.cleanName,
        bytesTransferred: latestBytes,
        percent: latestPct,
        state: 'resumed',
        needsFileReselect: false,
        statusMessage: `Page refreshed — Auto-resuming from ${latestPct}% (${formatMBText(latestBytes)})...`
      });
      // Start/resume upload in background!
      uploadToBuiltInServer(cachedBlob, session.fileName).catch(() => {});
    } else {
      // File wasn't in IDB (e.g. quota limit), keep bar at top of device at exact % so user can tap once to continue
      upsertPersistentUploadSession({
        cleanName: session.cleanName,
        bytesTransferred: latestBytes,
        percent: latestPct,
        state: 'paused',
        needsFileReselect: true,
        statusMessage: `Saved at ${latestPct}% (${formatMBText(latestBytes)}) — Tap Resume to continue from ${latestPct}%`
      });
    }
  }
}

/**
 * Keeps the browser upload thread alive when the user moves away from Chrome (switches apps or locks screen).
 * Uses Web Locks API + Screen WakeLock + Service Worker heartbeat.
 */
function runWithBackgroundKeepAlive<T>(lockName: string, taskFn: () => Promise<T>): Promise<T> {
  if (typeof window === 'undefined') return taskFn();

  let wakeLockSentinel: any = null;
  let swPingTimer: ReturnType<typeof setInterval> | null = null;

  const acquireWakeLock = async () => {
    try {
      if ('wakeLock' in navigator && document.visibilityState === 'visible') {
        wakeLockSentinel = await (navigator as any).wakeLock.request('screen');
      }
    } catch (_) {}
  };

  acquireWakeLock();

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      acquireWakeLock();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  // Ping Service Worker every 4s while uploading so background tab stays active when moving away from Chrome
  swPingTimer = setInterval(async () => {
    try {
      const reg = await initBackgroundUploadServiceWorker();
      const sw = reg?.active || navigator.serviceWorker?.controller;
      if (sw) {
        sw.postMessage({ type: 'KEEP_ALIVE_PING', timestamp: Date.now() });
      }
    } catch (_) {}
  }, 4000);

  const cleanup = () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (swPingTimer) clearInterval(swPingTimer);
    if (wakeLockSentinel) {
      try {
        wakeLockSentinel.release();
      } catch (_) {}
    }
  };

  if (typeof navigator !== 'undefined' && 'locks' in navigator && (navigator as any).locks?.request) {
    return (navigator as any).locks
      .request(`kazinga_bg_${lockName}`, { mode: 'exclusive' }, async () => {
        try {
          return await taskFn();
        } finally {
          cleanup();
        }
      })
      .catch(async (err: any) => {
        cleanup();
        throw err;
      });
  }

  return taskFn().finally(cleanup);
}

function saveUploadCheckpoint(fileName: string, uploadedBytes: number, totalSize: number): void {
  try {
    const raw = localStorage.getItem(UPLOAD_CHECKPOINTS_KEY);
    const map = raw ? JSON.parse(raw) : {};
    if (uploadedBytes >= totalSize) {
      delete map[fileName];
    } else {
      map[fileName] = {
        fileName,
        uploadedBytes,
        totalSize,
        updatedAt: Date.now()
      };
    }
    localStorage.setItem(UPLOAD_CHECKPOINTS_KEY, JSON.stringify(map));
  } catch (_) {}
}

export function getSavedUploadCheckpoint(fileName: string, totalSize?: number): {
  uploadedBytes: number;
  totalSize: number;
} | null {
  try {
    const raw = localStorage.getItem(UPLOAD_CHECKPOINTS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw);
    const clean = sanitizeUploadFileName(fileName);
    const item = map[clean] || map[fileName];
    if (!item) return null;
    if (totalSize && item.totalSize && item.totalSize !== totalSize) return null;
    return {
      uploadedBytes: Number(item.uploadedBytes) || 0,
      totalSize: Number(item.totalSize) || totalSize || 0
    };
  } catch (_) {
    return null;
  }
}

export function sanitizeUploadFileName(rawName: string): string {
  let cleanName = rawName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  if (!cleanName) cleanName = `track_${Date.now()}.mp3`;
  if (!/\.(mp4|webm|mkv|mov|ogg|mp3|wav|m4a|aac|flac|weba)$/i.test(cleanName)) {
    cleanName += '.mp4';
  }
  return cleanName;
}

/**
 * Queries the Built-In Server Store for how many bytes of a given video file are already saved on disk.
 * Used to resume interrupted uploads from the exact byte where they stopped.
 */
export async function checkServerUploadStatus(
  rawFileName: string,
  totalSize: number = 0
): Promise<ServerUploadStatus> {
  const cleanName = sanitizeUploadFileName(rawFileName);
  const defaultStreamUrl = `/api/videos/stream/${encodeURIComponent(cleanName)}`;

  if (!auth.currentUser) {
    return {
      exists: false,
      fileName: cleanName,
      uploadedBytes: 0,
      totalSize,
      isComplete: false,
      streamUrl: defaultStreamUrl
    };
  }

  try {
    const idToken = await auth.currentUser.getIdToken();
    const res = await fetch(
      `/api/videos/upload-status?filename=${encodeURIComponent(cleanName)}&totalSize=${totalSize}`,
      {
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${idToken}`
        }
      }
    );
    if (res.ok) {
      const data = await res.json();
      const uploadedBytes = Math.max(0, Number(data.uploadedBytes) || 0);
      return {
        exists: Boolean(data.exists),
        fileName: data.fileName || cleanName,
        uploadedBytes,
        totalSize: Number(data.totalSize) || totalSize,
        isComplete: Boolean(data.isComplete) && (totalSize > 0 ? uploadedBytes >= totalSize : uploadedBytes > 0),
        streamUrl: data.streamUrl
          ? toRelativeApiPathIfInternal(data.streamUrl)
          : defaultStreamUrl
      };
    }
  } catch (_) {
    // Offline or temporarily unreachable; check local checkpoint
    const localCp = getSavedUploadCheckpoint(cleanName, totalSize);
    if (localCp && localCp.uploadedBytes > 0) {
      return {
        exists: true,
        fileName: cleanName,
        uploadedBytes: localCp.uploadedBytes,
        totalSize: localCp.totalSize,
        isComplete: totalSize > 0 ? localCp.uploadedBytes >= totalSize : false,
        streamUrl: defaultStreamUrl
      };
    }
  }

  return {
    exists: false,
    fileName: cleanName,
    uploadedBytes: 0,
    totalSize,
    isComplete: false,
    streamUrl: defaultStreamUrl
  };
}

/**
 * Uploads any audio or video file to Firebase Cloud Storage (resumable, preserves audio extensions).
 */
export async function uploadAndGenerateFirebaseLink(
  file: File,
  customFileName?: string,
  onProgress?: ((percent: number) => void) | ((progress: UploadProgressInfo) => void),
  controllerOut?: (ctrl: ResumableUploadController) => void
): Promise<{ downloadUrl: string; storagePath: string; fileName: string }> {
  const cleanName = sanitizeUploadFileName(customFileName || file.name);
  const isAudio = isSupportedAudioFile(file) || isAudioMediaUrl(cleanName);
  const storagePath = `${isAudio ? 'music' : 'movies'}/${cleanName}`;

  const localBlobUrl = URL.createObjectURL(file);
  registerLocalVideoBlob(cleanName, localBlobUrl);
  registerLocalVideoBlob(storagePath, localBlobUrl);

  setTimeout(() => {
    storeActiveUploadBlob(cleanName, file).catch(() => {});
  }, 50);

  const emitProgress = (info: UploadProgressInfo) => {
    upsertPersistentUploadSession({
      cleanName,
      fileName: customFileName || file.name,
      totalBytes: info.totalBytes || file.size,
      bytesTransferred: info.bytesTransferred,
      percent: info.percent,
      speedMBps: info.speedMBps,
      timeRemainingSec: info.timeRemainingSec,
      state: info.state || 'uploading',
      statusMessage: info.statusMessage,
      storagePath,
      needsFileReselect: false
    });
    if (!onProgress) return;
    (onProgress as any)(info);
  };

  if (!auth.currentUser) {
    throw new Error('Please sign in with your authorized Admin Google account to upload directly to Firebase Storage.');
  }

  await ensureFirebaseBucketReady(storage.app.options.storageBucket);

  storage.maxUploadRetryTime = 25000;
  storage.maxOperationRetryTime = 15000;

  const storageRef = ref(storage, storagePath);
  const mimeType = getMediaMimeType(cleanName, file.type);

  const uploadTask = uploadBytesResumable(storageRef, file, {
    contentType: mimeType
  });

  let manuallyPaused = false;
  let currentBytes = 0;

  if (controllerOut) {
    controllerOut({
      pause: () => {
        manuallyPaused = true;
        try { uploadTask.pause(); } catch (_) {}
      },
      resume: () => {
        manuallyPaused = false;
        try { uploadTask.resume(); } catch (_) {}
      },
      cancel: () => {
        try { uploadTask.cancel(); } catch (_) {}
      },
      isPaused: () => manuallyPaused,
      getBytesTransferred: () => currentBytes
    });
  }

  return await new Promise((resolve, reject) => {
    let isResolved = false;
    const startTime = Date.now();
    let lastBytes = 0;
    let lastTime = startTime;
    let currentSpeed = 0;

    const handleOffline = () => {
      if (isResolved) return;
      const pct = file.size > 0 ? Math.round((currentBytes / file.size) * 100) : 0;
      try { uploadTask.pause(); } catch (_) {}
      emitProgress({
        percent: pct,
        bytesTransferred: currentBytes,
        totalBytes: file.size,
        speedMBps: 0,
        timeRemainingSec: 0,
        state: 'waiting_network',
        statusMessage: `Network disconnected at ${pct}% — Waiting for network to resume...`
      });
    };

    const handleOnline = () => {
      if (isResolved || manuallyPaused) return;
      const pct = file.size > 0 ? Math.round((currentBytes / file.size) * 100) : 0;
      try { uploadTask.resume(); } catch (_) {}
      emitProgress({
        percent: pct,
        bytesTransferred: currentBytes,
        totalBytes: file.size,
        speedMBps: currentSpeed,
        timeRemainingSec: 0,
        state: 'resumed',
        resumedFromBytes: currentBytes,
        statusMessage: `Network reconnected! Resuming upload from ${pct}%...`
      });
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('offline', handleOffline);
      window.addEventListener('online', handleOnline);
    }

    const cleanupListeners = () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('online', handleOnline);
      }
    };

    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const total = snapshot.totalBytes || file.size;
        const transferred = snapshot.bytesTransferred;
        currentBytes = transferred;
        const now = Date.now();
        const timeDiffSec = (now - lastTime) / 1000;

        if (transferred > lastBytes && timeDiffSec >= 0.2) {
          const bytesDiff = transferred - lastBytes;
          const instantSpeed = (bytesDiff / (1024 * 1024)) / timeDiffSec;
          currentSpeed = currentSpeed > 0 ? currentSpeed * 0.6 + instantSpeed * 0.4 : instantSpeed;
          lastBytes = transferred;
          lastTime = now;
        }

        const remainingBytes = Math.max(0, total - transferred);
        const timeRemainingSec = currentSpeed > 0 ? Math.round((remainingBytes / (1024 * 1024)) / currentSpeed) : 0;
        const pct = total > 0 ? Math.min(99, Math.round((transferred / total) * 100)) : 0;

        const state: UploadSessionState =
          snapshot.state === 'paused'
            ? typeof navigator !== 'undefined' && !navigator.onLine
              ? 'waiting_network'
              : 'paused'
            : 'uploading';

        emitProgress({
          percent: pct,
          bytesTransferred: transferred,
          totalBytes: total,
          speedMBps: Math.round(currentSpeed * 10) / 10,
          timeRemainingSec,
          state,
          statusMessage:
            state === 'waiting_network'
              ? `Network disconnected at ${pct}% — Will resume automatically`
              : state === 'paused'
                ? `Paused at ${pct}%`
                : `Uploading to Firebase Storage (${pct}%)`
        });
      },
      (err) => {
        cleanupListeners();
        if (!isResolved) {
          isResolved = true;
          reject(mapFirebaseStorageError(err));
        }
      },
      async () => {
        cleanupListeners();
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          registerLocalVideoBlob(downloadUrl, localBlobUrl);
          if (!isResolved) {
            isResolved = true;
            emitProgress({
              percent: 100,
              bytesTransferred: file.size,
              totalBytes: file.size,
              speedMBps: Math.round((currentSpeed || 5) * 10) / 10,
              timeRemainingSec: 0,
              state: 'completed',
              statusMessage: 'Upload 100% finished in Firebase Storage!'
            });
            resolve({
              downloadUrl,
              storagePath,
              fileName: cleanName
            });
          }
        } catch (err) {
          if (!isResolved) {
            isResolved = true;
            reject(mapFirebaseStorageError(err));
          }
        }
      }
    );
  });
}

/**
 * Checks if a track has an audio or video file saved in Firebase Cloud Storage,
 * checking explicit storagePath first, then music/ and movies/ directories.
 */
export async function getFirebaseStorageVideoUrl(movieId: string, storagePath?: string): Promise<string | null> {
  if (storagePath && storagePath.startsWith('cloud://media_blobs/')) {
    const rest = storagePath.replace(/^cloud:\/\/media_blobs\//i, '').trim();
    const slashIdx = rest.indexOf('/');
    if (slashIdx > 0) {
      const bId = rest.slice(0, slashIdx);
      const fName = rest.slice(slashIdx + 1);
      if (bId && fName) {
        return `/api/videos/stream/${encodeURIComponent(fName)}?cloudBlob=${encodeURIComponent(bId)}`;
      }
    }
    return null;
  }

  if (storagePath && storagePath.startsWith('server://uploads/videos/')) {
    const rawFile = storagePath.replace(/^server:\/\/uploads\/videos\//i, '').trim();
    if (rawFile) {
      return `/api/videos/stream/${encodeURIComponent(rawFile)}`;
    }
    return null;
  }

  if (isFirebaseStorageKnownUnavailable()) {
    return null;
  }

  try {
    await ensureFirebaseBucketReady(storage.app.options.storageBucket);
  } catch {
    return null;
  }

  try {
    if (storagePath && !storagePath.startsWith('server://') && !storagePath.startsWith('cloud://')) {
      try {
        const directRef = ref(storage, storagePath);
        const url = await getDownloadURL(directRef);
        if (url) return url;
      } catch (_) {}
    }

    for (const folder of ['music', 'movies']) {
      for (const ext of ['mp3', 'm4a', 'wav', 'aac', 'ogg', 'flac', 'mp4', 'webm', 'mov', 'mkv']) {
        try {
          const fileRef = ref(storage, `${folder}/${movieId}.${ext}`);
          const downloadUrl = await getDownloadURL(fileRef);
          if (downloadUrl) {
            return downloadUrl;
          }
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn('Firebase Cloud Storage lookup warning:', err);
  }
  return null;
}

export async function listFirebaseStorageFiles(): Promise<Array<{
  name: string;
  storagePath: string;
  downloadUrl: string;
  size?: number;
  timeCreated?: string;
}>> {
  if (isFirebaseStorageKnownUnavailable()) {
    return [];
  }
  try {
    await ensureFirebaseBucketReady(storage.app.options.storageBucket);
  } catch {
    return [];
  }
  try {
    const moviesRef = ref(storage, 'movies');
    const res = await listAll(moviesRef);

    const items = await Promise.all(
      res.items.map(async (itemRef) => {
        let downloadUrl = '';
        let size: number | undefined;
        let timeCreated: string | undefined;

        try {
          downloadUrl = await getDownloadURL(itemRef);
        } catch (_) {
          downloadUrl = generateFirebaseStorageUrl(itemRef.fullPath);
        }

        try {
          const meta = await getMetadata(itemRef);
          size = meta.size;
          timeCreated = meta.timeCreated;
        } catch (_) {}

        return {
          name: itemRef.name,
          storagePath: itemRef.fullPath,
          downloadUrl,
          size,
          timeCreated
        };
      })
    );

    return items;
  } catch (err) {
    console.warn('Could not list Firebase Storage files:', err);
    return [];
  }
}

/* =========================================================================
   Persistent Firestore Binary Chunk Store (`media_blobs`)
   Stores uploaded audio, video (up to 75MB), and cover artwork persistently
   across container restarts, ais-dev, ais-pre, and external custom domains.
   ========================================================================= */

export async function uploadBlobChunksToFirestore(
  fileOrBlob: Blob,
  options: {
    blobId?: string;
    fileName: string;
    mimeType: string;
    mediaType: 'audio' | 'video' | 'image';
    onProgress?: (percent: number) => void;
    isCancelled?: () => boolean;
  }
): Promise<{ blobId: string; fileName: string; totalSize: number; totalChunks: number }> {
  if (!auth.currentUser) {
    throw new Error('Authentication required for persistent cloud media storage.');
  }
  if (isFirestoreWriteQuotaExhausted()) {
    throw new Error('Firestore daily write quota is exhausted; skipping cloud chunk upload.');
  }

  const totalSize = fileOrBlob.size;
  if (totalSize <= 0 || totalSize > CLOUD_BLOB_MAX_SIZE) {
    throw new Error(`File size (${totalSize} bytes) is outside persistent cloud chunk limits (max 75 MB).`);
  }

  const rawId =
    options.blobId ||
    `blob_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 8)}`;
  const blobId = rawId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  const chunkSize = CLOUD_BLOB_CHUNK_SIZE;
  const totalChunks = Math.max(1, Math.ceil(totalSize / chunkSize));
  const safeFileName = options.fileName.trim().slice(0, 255) || 'media.bin';
  const safeMimeType = (options.mimeType || 'application/octet-stream').trim().slice(0, 120);

  // 1. Create parent metadata document first (required by security rules before writing chunks)
  const metaRef = doc(db, 'media_blobs', blobId);
  await executeFirestoreWrite(`media_blobs/${blobId}`, () =>
    setDoc(metaRef, {
      id: blobId,
      fileName: safeFileName,
      mimeType: safeMimeType,
      totalSize,
      chunkSize,
      totalChunks,
      mediaType: options.mediaType,
      uploadedBy: auth.currentUser!.uid,
      createdAt: new Date().toISOString()
    })
  );

  let completedChunks = 0;
  const concurrency = 4;

  try {
    for (let batchStart = 0; batchStart < totalChunks; batchStart += concurrency) {
      if (options.isCancelled?.() || isFirestoreWriteQuotaExhausted()) {
        throw new Error(
          isFirestoreWriteQuotaExhausted()
            ? 'Firestore daily write quota reached; cloud chunk upload paused.'
            : 'Upload cancelled by user.'
        );
      }
      const batchIndices: number[] = [];
      for (let i = batchStart; i < Math.min(totalChunks, batchStart + concurrency); i++) {
        batchIndices.push(i);
      }

      await Promise.all(
        batchIndices.map(async (chunkIndex) => {
          const startByte = chunkIndex * chunkSize;
          const endByte = Math.min(totalSize, startByte + chunkSize);
          const buffer = await fileOrBlob.slice(startByte, endByte).arrayBuffer();
          const uint8 = new Uint8Array(buffer);
          const chunkRef = doc(db, 'media_blobs', blobId, 'chunks', String(chunkIndex));
          await executeFirestoreWrite(
            `media_blobs/${blobId}/chunks/${chunkIndex}`,
            () =>
              setDoc(chunkRef, {
                index: chunkIndex,
                size: uint8.byteLength,
                data: Bytes.fromUint8Array(uint8)
              }),
            15000
          );
          completedChunks += 1;
          if (options.onProgress) {
            options.onProgress(Math.min(99, Math.round((completedChunks / totalChunks) * 100)));
          }
        })
      );
    }

    if (options.onProgress) {
      options.onProgress(100);
    }

    return {
      blobId,
      fileName: safeFileName,
      totalSize,
      totalChunks
    };
  } catch (err) {
    markFirestoreWriteQuotaExhausted(err);
    if (!isFirestoreWriteQuotaExhausted()) {
      deleteDoc(metaRef).catch(() => {});
    }
    throw err;
  }
}

const CLOUD_BLOB_INFLIGHT = new Map<string, Promise<string | null>>();
let expressServerAvailableCache: boolean | null = null;
let expressServerCheckPromise: Promise<boolean> | null = null;

/**
 * Checks once per session whether the current host serves the Express media API
 * (`/api/health` returns JSON) vs. a static SPA host (returns `text/html` or 404).
 */
export async function isExpressMediaServerAvailable(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (expressServerAvailableCache !== null) return expressServerAvailableCache;
  if (expressServerCheckPromise) return expressServerCheckPromise;

  expressServerCheckPromise = (async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('/api/health', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal
      });
      clearTimeout(timer);
      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || !contentType.includes('application/json')) {
        expressServerAvailableCache = false;
        return false;
      }
      const data = await res.json().catch(() => null);
      const ok = Boolean(data && data.ok === true);
      expressServerAvailableCache = ok;
      return ok;
    } catch {
      expressServerAvailableCache = false;
      return false;
    } finally {
      expressServerCheckPromise = null;
    }
  })();

  return expressServerCheckPromise;
}

function toUint8ArrayFromChunkData(raw: any): Uint8Array | null {
  if (!raw) return null;
  if (raw instanceof Uint8Array) return raw;
  if (typeof raw.toUint8Array === 'function') {
    return raw.toUint8Array();
  }
  if (Array.isArray(raw)) {
    return new Uint8Array(raw);
  }
  if (raw.buffer instanceof ArrayBuffer) {
    return new Uint8Array(raw.buffer);
  }
  return null;
}

/**
 * Loads an audio, video, or cover blob directly from Firestore `media_blobs` chunks
 * in the browser so tracks stream & download seamlessly on static hosts (e.g. tumutenderezesdamusic.site)
 * without requiring Express server endpoints.
 */
export async function loadCloudMediaBlobUrl(
  blobIdOrUrl?: string | null,
  options?: {
    fileNameHint?: string;
    mimeHint?: string;
    cacheKey?: string;
    onProgress?: (percent: number, receivedBytes: number, totalBytes: number) => void;
  }
): Promise<string | null> {
  const raw = (blobIdOrUrl || '').trim();
  if (!raw) return null;
  const blobId = extractCloudBlobId(raw) || (/^blob_[a-zA-Z0-9_\-]+$/.test(raw) ? raw : null);
  if (!blobId) return null;

  const memoryExisting =
    MEMORY_VIDEO_BLOBS.get(blobId) ||
    (options?.cacheKey ? MEMORY_VIDEO_BLOBS.get(options.cacheKey) : undefined);
  if (memoryExisting && memoryExisting.startsWith('blob:')) {
    return memoryExisting;
  }

  const inflight = CLOUD_BLOB_INFLIGHT.get(blobId);
  if (inflight) {
    return inflight;
  }

  const task = (async (): Promise<string | null> => {
    try {
      const metaSnap = await getDoc(doc(db, 'media_blobs', blobId));
      if (!metaSnap.exists()) {
        return null;
      }

      const meta = metaSnap.data() as {
        fileName?: string;
        mimeType?: string;
        totalSize?: number;
        totalChunks?: number;
      };

      const fileName = (meta.fileName || options?.fileNameHint || `${blobId}.m4a`).trim();
      const resolvedMime = normalizeMimeType(meta.mimeType || options?.mimeHint, fileName);
      const totalBytes = typeof meta.totalSize === 'number' ? meta.totalSize : 0;

      const chunksSnap = await getDocs(collection(db, 'media_blobs', blobId, 'chunks'));
      if (chunksSnap.empty) {
        return null;
      }

      const sortedChunks = chunksSnap.docs
        .map((d) => {
          const data = d.data() as { index?: number; data?: any };
          const idx = typeof data.index === 'number' ? data.index : parseInt(d.id, 10) || 0;
          return { idx, bytes: toUint8ArrayFromChunkData(data.data) };
        })
        .filter((item): item is { idx: number; bytes: Uint8Array } => Boolean(item.bytes && item.bytes.byteLength > 0))
        .sort((a, b) => a.idx - b.idx);

      if (sortedChunks.length === 0) {
        return null;
      }

      let receivedBytes = 0;
      const parts: BlobPart[] = [];
      for (let i = 0; i < sortedChunks.length; i++) {
        const chunkBytes = sortedChunks[i].bytes;
        parts.push(new Uint8Array(chunkBytes));
        receivedBytes += chunkBytes.byteLength;
        if (options?.onProgress) {
          const pct = totalBytes > 0
            ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100))
            : Math.min(99, Math.round(((i + 1) / sortedChunks.length) * 100));
          options.onProgress(pct, receivedBytes, totalBytes || receivedBytes);
        }
      }

      const blob = new Blob(parts, { type: resolvedMime });
      if (blob.size <= 0) {
        return null;
      }

      if (options?.onProgress) {
        options.onProgress(100, blob.size, blob.size);
      }

      const objectUrl = URL.createObjectURL(blob);
      registerLocalVideoBlob(blobId, objectUrl);
      if (fileName) registerLocalVideoBlob(fileName, objectUrl);
      if (options?.cacheKey) registerLocalVideoBlob(options.cacheKey, objectUrl);
      registerLocalVideoBlob(`/api/videos/stream/${encodeURIComponent(fileName)}?cloudBlob=${encodeURIComponent(blobId)}`, objectUrl);

      // Persist in IndexedDB asynchronously for offline instant replay (ignore quota/Node errors)
      if (typeof window !== 'undefined' && typeof File !== 'undefined' && window.indexedDB) {
        const idbKey = options?.cacheKey || blobId;
        const cachedFile = new File([blob], fileName, { type: resolvedMime });
        storeLocalVideo(idbKey, cachedFile).catch(() => {});
      }

      return objectUrl;
    } catch (err) {
      console.warn(`Could not assemble cloud media blob (${blobId}) from Firestore:`, err);
      return null;
    } finally {
      CLOUD_BLOB_INFLIGHT.delete(blobId);
    }
  })();

  CLOUD_BLOB_INFLIGHT.set(blobId, task);
  return task;
}

export async function deleteCloudMediaBlob(blobIdOrPath?: string | null): Promise<void> {
  const blobId = extractCloudBlobId(blobIdOrPath);
  if (!blobId) return;
  try {
    if (!auth.currentUser || isFirestoreWriteQuotaExhausted()) return;
    const chunksSnap = await getDocs(collection(db, 'media_blobs', blobId, 'chunks'));
    for (const d of chunksSnap.docs) {
      if (isFirestoreWriteQuotaExhausted()) break;
      await executeFirestoreWrite(`media_blobs/${blobId}/chunks/${d.id}/delete`, () => deleteDoc(d.ref)).catch(() => {});
    }
    if (!isFirestoreWriteQuotaExhausted()) {
      await executeFirestoreWrite(`media_blobs/${blobId}/delete`, () => deleteDoc(doc(db, 'media_blobs', blobId))).catch(() => {});
    }
  } catch (_) {}
}

/* =========================================================================
   Built-In App Server Video Store — High-Speed Resumable Chunked Upload Engine
   - Splits video into high-throughput chunks (4MB–8MB) for maximum upload speed
   - Zero main-thread/disk contention during upload (defers IndexedDB cache)
   - Queries /api/videos/upload-status to resume from exact byte offset on disk
   - Automatically pauses on network disconnect and resumes from exact byte offset
     as soon as network reconnects!
========================================================================= */

export async function uploadToBuiltInServer(
  file: File | Blob,
  customFileName?: string,
  onProgress?: (progress: UploadProgressInfo) => void,
  controllerOut?: (ctrl: ResumableUploadController) => void,
  forceRestartFromZero: boolean = false
): Promise<{ downloadUrl: string; storagePath: string; fileName: string }> {
  const rawName = customFileName || (file instanceof File ? file.name : `movie_${Date.now()}.mp4`);
  const cleanName = sanitizeUploadFileName(rawName);

  // If this exact file is already actively uploading in the background (e.g. auto-resumed after page refresh),
  // attach the progress callback and controller to the existing upload instead of duplicating requests!
  if (!forceRestartFromZero && ACTIVE_UPLOAD_PROMISES.has(cleanName)) {
    if (onProgress) {
      if (!EXTRA_PROGRESS_CALLBACKS.has(cleanName)) {
        EXTRA_PROGRESS_CALLBACKS.set(cleanName, new Set());
      }
      EXTRA_PROGRESS_CALLBACKS.get(cleanName)!.add(onProgress);
    }
    if (controllerOut && ACTIVE_CONTROLLERS.has(cleanName)) {
      controllerOut(ACTIVE_CONTROLLERS.get(cleanName)!);
    }
    return ACTIVE_UPLOAD_PROMISES.get(cleanName)!;
  }

  const serverStreamUrl = `/api/videos/stream/${encodeURIComponent(cleanName)}`;
  const storagePath = `server://uploads/videos/${cleanName}`;
  const totalBytes = file.size;

  // Register zero-copy memory blob URL for instant preview without touching disk I/O during upload
  const localBlobUrl = URL.createObjectURL(file);
  registerLocalVideoBlob(cleanName, localBlobUrl);
  registerLocalVideoBlob(rawName, localBlobUrl);
  if (customFileName) {
    registerLocalVideoBlob(customFileName, localBlobUrl);
    storeLocalVideo(customFileName, file).catch(() => {});
  }
  registerLocalVideoBlob(serverStreamUrl, localBlobUrl);

  // Persist File reference in IndexedDB asynchronously so page refreshes (F5) auto-resume without re-selecting!
  setTimeout(() => {
    storeActiveUploadBlob(cleanName, file).catch(() => {});
    storeLocalVideo(cleanName, file).catch(() => {});
  }, 50);

  // Prompt for top-of-device notification bar permission if not yet asked (non-blocking)
  if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
    requestDeviceTopNotificationPermission().catch(() => {});
  }

  const uploadPromise = runWithBackgroundKeepAlive(cleanName, async () => {
    // Adaptive high-speed chunk size: 2MB for small files, 4MB for medium, 8MB for large files
    const CHUNK_SIZE =
      totalBytes <= 10 * 1024 * 1024
        ? 2 * 1024 * 1024
        : totalBytes <= 120 * 1024 * 1024
          ? 4 * 1024 * 1024
          : 8 * 1024 * 1024;

    const totalChunks = Math.max(1, Math.ceil(totalBytes / CHUNK_SIZE));

    let offset = 0;
    let resumedFromBytes = 0;
    let isPaused = false;
    let isCancelled = false;
    let activeXhr: XMLHttpRequest | null = null;
    let resumeResolver: (() => void) | null = null;
    let smoothedSpeedMBps = 0;

    // 1. Check if the server already has partial bytes from a previous interrupted upload or page refresh
    if (!forceRestartFromZero && totalBytes > 0) {
      const status = await checkServerUploadStatus(cleanName, totalBytes);
      if (status.exists && status.uploadedBytes > 0 && status.uploadedBytes < totalBytes) {
        offset = status.uploadedBytes;
        resumedFromBytes = status.uploadedBytes;
      }
    }

    const emit = (
      transferred: number,
      speedMB: number,
      state: UploadSessionState,
      statusMessage?: string
    ) => {
      const clampedBytes = Math.min(totalBytes, Math.max(0, transferred));
      const pct =
        state === 'completed'
          ? 100
          : totalBytes > 0
            ? Math.min(99, Math.max(0, Math.round((clampedBytes / totalBytes) * 100)))
            : 0;
      const remBytes = Math.max(0, totalBytes - clampedBytes);
      const remSec = speedMB > 0.05 ? Math.ceil((remBytes / (1024 * 1024)) / speedMB) : 0;
      const chunkIdx = Math.min(totalChunks, Math.floor(clampedBytes / CHUNK_SIZE) + 1);

      const info: UploadProgressInfo = {
        percent: pct,
        bytesTransferred: clampedBytes,
        totalBytes,
        speedMBps: Math.round(speedMB * 10) / 10,
        timeRemainingSec: Math.max(0, remSec),
        state,
        statusMessage,
        resumedFromBytes: resumedFromBytes > 0 ? resumedFromBytes : undefined,
        chunkIndex: chunkIdx,
        totalChunks
      };

      // Sync to Persistent Top-of-Device Bar + System Notification Bar
      upsertPersistentUploadSession({
        cleanName,
        fileName: rawName,
        totalBytes,
        bytesTransferred: clampedBytes,
        percent: pct,
        speedMBps: info.speedMBps,
        timeRemainingSec: info.timeRemainingSec,
        state,
        statusMessage,
        streamUrl: state === 'completed' ? serverStreamUrl : undefined,
        storagePath: state === 'completed' ? storagePath : undefined,
        needsFileReselect: false
      });

      if (onProgress) {
        onProgress(info);
      }

      const extraListeners = EXTRA_PROGRESS_CALLBACKS.get(cleanName);
      if (extraListeners) {
        extraListeners.forEach((cb) => {
          try {
            cb(info);
          } catch (_) {}
        });
      }
    };

    const controller: ResumableUploadController = {
      pause: () => {
        if (isPaused || isCancelled) return;
        isPaused = true;
        if (activeXhr) {
          try {
            activeXhr.abort();
          } catch (_) {}
          activeXhr = null;
        }
        const pct = totalBytes > 0 ? Math.round((offset / totalBytes) * 100) : 0;
        emit(
          offset,
          0,
          'paused',
          `Upload paused at ${pct}% (${(offset / (1024 * 1024)).toFixed(1)} MB) — Click Resume to continue from where it stopped`
        );
      },
      resume: () => {
        if (!isPaused || isCancelled) return;
        isPaused = false;
        const pct = totalBytes > 0 ? Math.round((offset / totalBytes) * 100) : 0;
        emit(offset, smoothedSpeedMBps, 'resumed', `Resuming upload from ${pct}%...`);
        if (resumeResolver) {
          const r = resumeResolver;
          resumeResolver = null;
          r();
        }
      },
      cancel: () => {
        isCancelled = true;
        isPaused = false;
        if (activeXhr) {
          try {
            activeXhr.abort();
          } catch (_) {}
          activeXhr = null;
        }
        if (resumeResolver) {
          const r = resumeResolver;
          resumeResolver = null;
          r();
        }
      },
      isPaused: () => isPaused,
      getBytesTransferred: () => offset
    };

    ACTIVE_CONTROLLERS.set(cleanName, controller);
    if (controllerOut) {
      controllerOut(controller);
    }

    // Also auto-resume if user returns to Chrome from another app and connection had momentarily stalled
    const handleVisibilityResume = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible' && !isPaused && !isCancelled) {
        if (resumeResolver && (typeof navigator === 'undefined' || navigator.onLine)) {
          const r = resumeResolver;
          resumeResolver = null;
          r();
        }
      }
    };
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityResume);
    }

    try {
      // Wait helper when paused manually or waiting for network reconnection
      const waitForResumeOrNetwork = async (reason: 'paused' | 'waiting_network'): Promise<void> => {
        const pct = totalBytes > 0 ? Math.round((offset / totalBytes) * 100) : 0;
        const mbDone = (offset / (1024 * 1024)).toFixed(1);

        if (reason === 'paused') {
          emit(
            offset,
            0,
            'paused',
            `Upload paused at ${pct}% (${mbDone} MB) — Click Resume to continue from where it stopped`
          );
          await new Promise<void>((resolve) => {
            resumeResolver = resolve;
          });
          return;
        }

        // Waiting for network reconnect
        emit(
          offset,
          0,
          'waiting_network',
          `Network disconnected at ${pct}% (${mbDone} MB) — Waiting to resume from where it stopped...`
        );

        await new Promise<void>((resolve) => {
          let resolved = false;
          let pollInterval: ReturnType<typeof setInterval> | null = null;

          const finishWait = () => {
            if (resolved) return;
            resolved = true;
            if (pollInterval) clearInterval(pollInterval);
            if (typeof window !== 'undefined') {
              window.removeEventListener('online', onBrowserOnline);
            }
            resumeResolver = null;
            resolve();
          };

          resumeResolver = finishWait;

          const onBrowserOnline = () => {
            if (!isPaused) {
              finishWait();
            }
          };

          if (typeof window !== 'undefined') {
            window.addEventListener('online', onBrowserOnline);
          }

          // Probe server upload-status every 2.5s so as soon as connection returns, it resumes automatically!
          pollInterval = setInterval(async () => {
            if (isCancelled) {
              finishWait();
              return;
            }
            if (isPaused) return;
            if (typeof navigator !== 'undefined' && !navigator.onLine) return;

            try {
              if (!auth.currentUser) return;
              const idToken = await auth.currentUser.getIdToken();
              const res = await fetch(
                `/api/videos/upload-status?filename=${encodeURIComponent(cleanName)}&totalSize=${totalBytes}`,
                {
                  cache: 'no-store',
                  headers: { Authorization: `Bearer ${idToken}` }
                }
              );
              if (res.ok) {
                const data = await res.json();
                if (typeof data.uploadedBytes === 'number' && data.uploadedBytes > 0) {
                  offset = Math.min(totalBytes, data.uploadedBytes);
                  resumedFromBytes = offset;
                }
                finishWait();
              }
            } catch (_) {
              // Still offline, keep waiting
            }
          }, 2500);
        });

        if (!isCancelled && !isPaused) {
          const status = await checkServerUploadStatus(cleanName, totalBytes);
          if (status.exists && status.uploadedBytes > 0 && status.uploadedBytes <= totalBytes) {
            offset = status.uploadedBytes;
            resumedFromBytes = offset;
          }
          const resumedPct = totalBytes > 0 ? Math.round((offset / totalBytes) * 100) : 0;
          emit(
            offset,
            smoothedSpeedMBps,
            'resumed',
            `Network reconnected! Resuming from ${resumedPct}% (${(offset / (1024 * 1024)).toFixed(1)} MB)...`
          );
        }
      };

      const hasExpressBackend = await isExpressMediaServerAvailable();

      let finalStreamUrl = serverStreamUrl;
      let finalStoragePath = storagePath;
      let savedToPersistentCloud = false;

      // 1b. Prioritize Persistent Cloud Storage (`media_blobs` in Firestore) for audio & media <= 75MB
      //     so uploads work on both Express Cloud Run AND static domains (e.g. tumutenderezesdamusic.site)
      if (totalBytes > 0 && totalBytes <= CLOUD_BLOB_MAX_SIZE && auth.currentUser && !isFirestoreWriteQuotaExhausted()) {
        try {
          emit(
            0,
            smoothedSpeedMBps || 12.0,
            'uploading',
            'Uploading directly to persistent cloud storage...'
          );
          const isAudioFile =
            (file instanceof File && isSupportedAudioFile(file)) || isAudioMediaUrl(cleanName);
          const cloudBlob = await uploadBlobChunksToFirestore(file, {
            fileName: cleanName,
            mimeType: getMediaMimeType(cleanName, file.type),
            mediaType: isAudioFile ? 'audio' : 'video',
            isCancelled: () => isCancelled,
            onProgress: (cloudPct) => {
              const cloudBytes = Math.round(totalBytes * (cloudPct / 100));
              emit(
                cloudBytes,
                smoothedSpeedMBps || 18.0,
                'uploading',
                `Uploading to persistent cloud storage (${cloudPct}%)...`
              );
            }
          });
          finalStreamUrl = `/api/videos/stream/${encodeURIComponent(cleanName)}?cloudBlob=${encodeURIComponent(cloudBlob.blobId)}`;
          finalStoragePath = `cloud://media_blobs/${cloudBlob.blobId}/${cleanName}`;
          registerLocalVideoBlob(finalStreamUrl, localBlobUrl);
          registerLocalVideoBlob(cloudBlob.blobId, localBlobUrl);
          savedToPersistentCloud = true;

          // Non-blocking warm-up to Express server disk when Express backend is present (for fast HTTP 206 caching)
          if (hasExpressBackend && totalBytes <= 25 * 1024 * 1024 && auth.currentUser) {
            auth.currentUser
              .getIdToken()
              .then((token) =>
                fetch(
                  `/api/videos/upload?filename=${encodeURIComponent(cleanName)}&offset=0&totalSize=${totalBytes}`,
                  {
                    method: 'POST',
                    headers: {
                      Authorization: `Bearer ${token}`,
                      'Content-Type': file.type || 'audio/mpeg',
                      'X-File-Name': cleanName,
                      'X-Upload-Offset': '0',
                      'X-Total-Size': String(totalBytes)
                    },
                    body: file
                  }
                )
              )
              .catch(() => {});
          }
        } catch (cloudErr: any) {
          if (isCancelled) {
            throw cloudErr;
          }
          console.warn('Direct persistent cloud upload fell back to Express server check:', cloudErr);
        }
      }

      if (!savedToPersistentCloud) {
        if (!auth.currentUser) {
          throw new Error(
            'Unauthorized: Only administrators signed in with their verified Google account can upload media.'
          );
        }
        if (!hasExpressBackend) {
          throw new Error(
            'Persistent cloud upload requires an active admin session (or an Express media backend). Please sign in as Admin and retry.'
          );
        }

        // Emit initial state for Express resumable upload (> 75MB video or Firestore quota fallback)
        if (offset > 0) {
          const startPct = Math.round((offset / totalBytes) * 100);
          emit(
            offset,
            0,
            'resumed',
            `Resuming from ${startPct}% (${(offset / (1024 * 1024)).toFixed(1)} MB already uploaded)...`
          );
        } else {
          emit(0, 0, 'uploading', 'Uploading in background at top of device...');
        }

        // Main resumable chunk loop (Express App Server)
        while (offset < totalBytes) {
        if (isCancelled) {
          throw new Error('Upload cancelled by user.');
        }

        if (isPaused) {
          await waitForResumeOrNetwork('paused');
          if (isCancelled) throw new Error('Upload cancelled by user.');
        }

        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          await waitForResumeOrNetwork('waiting_network');
          if (isCancelled) throw new Error('Upload cancelled by user.');
          continue;
        }

        const chunkEnd = Math.min(totalBytes, offset + CHUNK_SIZE);
        const chunkBlob = file.slice(offset, chunkEnd);
        const chunkStartOffset = offset;
        const freshToken = await auth.currentUser.getIdToken();

        try {
          const serverConfirmedBytes = await new Promise<number>((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            activeXhr = xhr;
            const chunkStartTime = performance.now();
            let lastLoaded = 0;
            let lastTime = chunkStartTime;

            const url = `/api/videos/upload?filename=${encodeURIComponent(cleanName)}&offset=${chunkStartOffset}&totalSize=${totalBytes}`;
            xhr.open('POST', url, true);
            xhr.setRequestHeader('Authorization', `Bearer ${freshToken}`);
            xhr.setRequestHeader('Content-Type', file.type || 'video/mp4');
            xhr.setRequestHeader('X-File-Name', cleanName);
            xhr.setRequestHeader('X-Upload-Offset', String(chunkStartOffset));
            xhr.setRequestHeader('X-Total-Size', String(totalBytes));

            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable && !isPaused && !isCancelled) {
                const now = performance.now();
                const dtSec = (now - lastTime) / 1000;
                const currentTotalTransferred = Math.min(totalBytes, chunkStartOffset + event.loaded);

                if (dtSec >= 0.12 && event.loaded > lastLoaded) {
                  const bytesDelta = event.loaded - lastLoaded;
                  const instantMBps = (bytesDelta / (1024 * 1024)) / dtSec;
                  smoothedSpeedMBps =
                    smoothedSpeedMBps > 0
                      ? smoothedSpeedMBps * 0.65 + instantMBps * 0.35
                      : instantMBps;
                  lastLoaded = event.loaded;
                  lastTime = now;
                }

                offset = currentTotalTransferred;
                saveUploadCheckpoint(cleanName, offset, totalBytes);
                emit(
                  currentTotalTransferred,
                  smoothedSpeedMBps || 24.0,
                  'uploading',
                  resumedFromBytes > 0
                    ? `Uploading in background (Resumed from ${(resumedFromBytes / (1024 * 1024)).toFixed(1)} MB)`
                    : 'Uploading in background at high speed...'
                );
              }
            };

            xhr.onload = () => {
              activeXhr = null;
              if (xhr.status >= 200 && xhr.status < 300) {
                try {
                  const parsed = JSON.parse(xhr.responseText);
                  const nextOffset =
                    typeof parsed.uploadedBytes === 'number' && parsed.uploadedBytes >= chunkEnd
                      ? parsed.uploadedBytes
                      : chunkEnd;
                  resolve(nextOffset);
                  return;
                } catch (_) {
                  resolve(chunkEnd);
                  return;
                }
              }
              reject(new Error(`Server returned HTTP ${xhr.status}`));
            };

            xhr.onerror = () => {
              activeXhr = null;
              reject(new Error('NETWORK_DISCONNECT'));
            };

            xhr.ontimeout = () => {
              activeXhr = null;
              reject(new Error('NETWORK_DISCONNECT'));
            };

            xhr.onabort = () => {
              activeXhr = null;
              reject(new Error('UPLOAD_ABORTED'));
            };

            xhr.send(chunkBlob);
          });

          offset = Math.max(chunkEnd, serverConfirmedBytes);
          saveUploadCheckpoint(cleanName, offset, totalBytes);
        } catch (err: any) {
          if (isCancelled) {
            throw new Error('Upload cancelled by user.');
          }
          if (isPaused || err?.message === 'UPLOAD_ABORTED') {
            const st = await checkServerUploadStatus(cleanName, totalBytes);
            if (st.exists && st.uploadedBytes > 0) {
              offset = st.uploadedBytes;
              saveUploadCheckpoint(cleanName, offset, totalBytes);
            } else {
              offset = chunkStartOffset;
            }
            continue;
          }

          // Network error or background tab switch interruption: query server for exact bytes and wait/resume!
          const st = await checkServerUploadStatus(cleanName, totalBytes);
          if (st.exists && st.uploadedBytes > 0) {
            offset = st.uploadedBytes;
          } else {
            offset = chunkStartOffset;
          }
          saveUploadCheckpoint(cleanName, offset, totalBytes);
          await waitForResumeOrNetwork('waiting_network');
        }
        }
      }

      // Upload 100% Finished!
      saveUploadCheckpoint(cleanName, totalBytes, totalBytes);
      deleteActiveUploadBlob(cleanName).catch(() => {});
      emit(
        totalBytes,
        smoothedSpeedMBps || 28.0,
        'completed',
        savedToPersistentCloud
          ? 'Upload 100% Saved to Persistent Cloud! Ready to stream everywhere.'
          : 'Upload 100% Finished on App Server!'
      );

      if (totalBytes <= 100 * 1024 * 1024) {
        storeLocalVideo(cleanName, file).catch(() => {});
      }

      return {
        downloadUrl: finalStreamUrl,
        storagePath: finalStoragePath,
        fileName: cleanName
      };
    } finally {
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityResume);
      }
      ACTIVE_CONTROLLERS.delete(cleanName);
      ACTIVE_UPLOAD_PROMISES.delete(cleanName);
      EXTRA_PROGRESS_CALLBACKS.delete(cleanName);
    }
  });

  ACTIVE_UPLOAD_PROMISES.set(cleanName, uploadPromise);
  return uploadPromise;
}

export async function listBuiltInServerFiles(): Promise<Array<{
  name: string;
  storagePath: string;
  downloadUrl: string;
  size?: number;
  timeCreated?: string;
  provider?: string;
}>> {
  if (!auth.currentUser) return [];
  try {
    const idToken = await auth.currentUser.getIdToken();
    const res = await fetch('/api/videos/list', {
      headers: { Authorization: `Bearer ${idToken}` }
    });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.files || []).map((f: any) => ({
      ...f,
      downloadUrl: f.downloadUrl ? toRelativeApiPathIfInternal(f.downloadUrl) : `/api/videos/stream/${encodeURIComponent(f.name)}`
    }));
  } catch (_) {
    return [];
  }
}

/**
 * Purges all locally cached videos (memory blobs + IndexedDB) and clears the Built-In Server video store.
 */
export async function clearAllStoredVideos(): Promise<void> {
  MEMORY_VIDEO_BLOBS.clear();

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
    });
  } catch (_) {
    // ignore
  }

  if (auth.currentUser) {
    try {
      const idToken = await auth.currentUser.getIdToken();
      await fetch('/api/videos/all', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` }
      });
    } catch (_) {
      // ignore
    }
  }
}

/**
 * Compresses an image file from the user's device into a lightweight Data URL
 * so it persists permanently across browser refreshes and Firestore syncs.
 */
async function compressImageToDataUrl(file: File, maxDimension = 1400, quality = 0.82): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawResult = typeof reader.result === 'string' ? reader.result : '';
      if (!rawResult) {
        resolve('');
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawResult);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL('image/jpeg', quality);
          resolve(compressed);
        } catch (_) {
          resolve(rawResult);
        }
      };
      img.onerror = () => resolve(rawResult);
      img.src = rawResult;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
}

/**
 * Uploads an album cover image (JPG, JPEG, PNG, WEBP) directly to Firebase Storage
 * and returns its clean HTTPS download URL + storage path.
 */
export async function uploadCoverImageToFirebaseStorage(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ imageUrl: string; storagePath: string; fileName: string }> {
  const cleanName = file.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/_+/g, '_') || `cover_${Date.now()}.jpg`;

  const storagePath = `covers/${Date.now()}_${cleanName}`;

  if (!auth.currentUser) {
    throw new Error('Please sign in with your authorized Admin Google account to upload cover artwork to Firebase Storage.');
  }

  await ensureFirebaseBucketReady(storage.app.options.storageBucket);

  const imageRef = ref(storage, storagePath);
  const uploadTask = uploadBytesResumable(imageRef, file, {
    contentType: file.type || 'image/jpeg'
  });

  return await new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snap) => {
        if (onProgress && snap.totalBytes > 0) {
          onProgress(Math.min(99, Math.round((snap.bytesTransferred / snap.totalBytes) * 100)));
        }
      },
      (err) => reject(mapFirebaseStorageError(err)),
      async () => {
        try {
          const imageUrl = await getDownloadURL(uploadTask.snapshot.ref);
          if (onProgress) onProgress(100);
          resolve({ imageUrl, storagePath, fileName: cleanName });
        } catch (err) {
          reject(mapFirebaseStorageError(err));
        }
      }
    );
  });
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length !== 2) return null;
    const mimeMatch = parts[0].match(/:([^;]+);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const binary = atob(parts[1]);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

/**
 * Uploads an image file from the user's device.
 * Prefers direct Firebase Storage upload when available, otherwise saves to BOTH Built-In Server Store
 * and persistent Firestore `media_blobs` so cover art survives restarts across all websites.
 */
export async function uploadDeviceImage(
  file: File,
  onProgress?: (percent: number) => void
): Promise<{ imageUrl: string; dataUrl: string; storagePath?: string; fileName: string }> {
  if (!auth.currentUser) {
    throw new Error('Unauthorized: Only administrators signed in with their verified Google account can upload artwork.');
  }
  if (onProgress) onProgress(5);

  // 1. Upload directly to Firebase Storage if user is authenticated and bucket is available
  if (!isFirebaseStorageKnownUnavailable()) {
    try {
      const fbRes = await uploadCoverImageToFirebaseStorage(file, onProgress);
      return {
        imageUrl: fbRes.imageUrl,
        dataUrl: fbRes.imageUrl,
        storagePath: fbRes.storagePath,
        fileName: fbRes.fileName
      };
    } catch (err) {
      if (!isFirebaseStorageUnavailableError(err)) {
        console.warn('Firebase cover upload fallback:', err);
      }
    }
  }

  // 2. Fallback to Built-in App Server Image Store (and Persistent Firestore media_blobs when quota allows)
  const cleanName = (file.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/_+/g, '_')) || `cover_${Date.now()}.jpg`;

  const compressedFallback = await compressImageToDataUrl(file, 900, 0.72);
  if (onProgress) onProgress(35);

  // Upload compressed cover image into Firestore `media_blobs` only when write quota is available
  let cloudImageBlobId: string | null = null;
  if (!isFirestoreWriteQuotaExhausted()) {
    try {
      const compressedBlob = compressedFallback ? dataUrlToBlob(compressedFallback) : null;
      const uploadPayloadBlob: Blob =
        file.size <= 700 * 1024 ? file : (compressedBlob || file);
      const safeImgMime = uploadPayloadBlob.type || file.type || 'image/jpeg';
      const cloudRes = await uploadBlobChunksToFirestore(uploadPayloadBlob, {
        fileName: cleanName,
        mimeType: safeImgMime,
        mediaType: 'image',
        onProgress: (pct) => {
          if (onProgress) onProgress(Math.min(70, 35 + Math.round(pct * 0.35)));
        }
      });
      cloudImageBlobId = cloudRes.blobId;
    } catch (cloudImgErr) {
      console.warn('Cloud image blob backup skipped:', cloudImgErr);
    }
  }

  const idToken = await auth.currentUser.getIdToken();

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/images/upload', true);
    xhr.setRequestHeader('Authorization', `Bearer ${idToken}`);
    xhr.setRequestHeader('Content-Type', file.type || 'image/jpeg');
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(cleanName));

    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && onProgress) {
        const pct = Math.min(95, 70 + Math.round((ev.loaded / ev.total) * 25));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status === 401 || xhr.status === 403) {
        reject(new Error('Forbidden: Only verified administrators can upload artwork.'));
        return;
      }
      if (onProgress) onProgress(100);
      try {
        const parsed = JSON.parse(xhr.responseText);
        if (parsed && parsed.imageUrl) {
          let relativeImageUrl = toRelativeApiPathIfInternal(parsed.imageUrl);
          if (cloudImageBlobId && !relativeImageUrl.includes('cloudBlob=')) {
            relativeImageUrl += (relativeImageUrl.includes('?') ? '&' : '?') + `cloudBlob=${encodeURIComponent(cloudImageBlobId)}`;
          }
          const finalFileName = parsed.filename || cleanName;
          resolve({
            imageUrl: relativeImageUrl,
            dataUrl: compressedFallback || relativeImageUrl,
            storagePath: cloudImageBlobId ? `cloud://media_blobs/${cloudImageBlobId}/${finalFileName}` : undefined,
            fileName: finalFileName
          });
          return;
        }
      } catch (_) {}
      const cloudFallbackUrl = cloudImageBlobId
        ? `/api/images/view/${encodeURIComponent(cleanName)}?cloudBlob=${encodeURIComponent(cloudImageBlobId)}`
        : '';
      resolve({
        imageUrl: cloudFallbackUrl || compressedFallback || URL.createObjectURL(file),
        dataUrl: compressedFallback || cloudFallbackUrl || URL.createObjectURL(file),
        storagePath: cloudImageBlobId ? `cloud://media_blobs/${cloudImageBlobId}/${cleanName}` : undefined,
        fileName: cleanName
      });
    };

    xhr.onerror = () => {
      if (onProgress) onProgress(100);
      const cloudFallbackUrl = cloudImageBlobId
        ? `/api/images/view/${encodeURIComponent(cleanName)}?cloudBlob=${encodeURIComponent(cloudImageBlobId)}`
        : '';
      const fallback = cloudFallbackUrl || compressedFallback || URL.createObjectURL(file);
      resolve({
        imageUrl: fallback,
        dataUrl: compressedFallback || fallback,
        storagePath: cloudImageBlobId ? `cloud://media_blobs/${cloudImageBlobId}/${cleanName}` : undefined,
        fileName: cleanName
      });
    };

    xhr.send(file);
  });
}

export interface DownloadProgressInfo {
  percent: number;
  receivedBytes: number;
  totalBytes: number;
  filename: string;
}

function resolveDownloadExtension(movie: {
  mediaType?: 'audio' | 'video';
  sourceFileName?: string;
  mimeType?: string;
  audioUrl?: string;
  videoUrl: string;
}): string {
  const candidates = [movie.sourceFileName, movie.audioUrl, movie.videoUrl];
  for (const cand of candidates) {
    if (!cand) continue;
    let decoded = cand;
    try { decoded = decodeURIComponent(cand); } catch (_) {}
    const noQuery = decoded.split('?')[0];
    const match = noQuery.match(/\.(mp3|wav|m4a|aac|flac|ogg|weba|mp4|webm|mov|mkv)$/i);
    if (match && match[1]) {
      return `.${match[1].toLowerCase()}`;
    }
  }
  const mime = (movie.mimeType || '').toLowerCase();
  if (mime.includes('wav')) return '.wav';
  if (mime.includes('aac')) return '.aac';
  if (mime.includes('mp4') && movie.mediaType === 'audio') return '.m4a';
  if (mime.includes('mpeg') || mime.includes('mp3')) return '.mp3';
  if (mime.includes('ogg')) return '.ogg';
  return movie.mediaType === 'audio' ? '.mp3' : '.mp4';
}

function buildReadableDownloadFilename(title: string | undefined, ext: string): string {
  const base = (title || 'tumutendereze_sda_sacred_track')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const safeBase = base || 'tumutendereze_sda_sacred_track';
  if (new RegExp(`\\${ext}$`, 'i').test(safeBase)) {
    return safeBase;
  }
  return `${safeBase}${ext}`;
}

function triggerInAppBlobDownload(url: string, filename: string, shouldRevoke: boolean): void {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try { document.body.removeChild(a); } catch (_) {}
    if (shouldRevoke) {
      try { URL.revokeObjectURL(url); } catch (_) {}
    }
  }, 15000);
}

/**
 * Downloads a song/video file directly to the user's Android phone or desktop browser
 * WITHOUT leaving the page or opening a new browser tab.
 * Reports real streaming download progress and fires clean blob attachment save.
 */
export async function downloadMovieVideo(
  movie: {
    id: string;
    title: string;
    videoUrl: string;
    audioUrl?: string;
    mediaType?: 'audio' | 'video';
    sourceFileName?: string;
    mimeType?: string;
    storagePath?: string;
  },
  onProgress?: (info: DownloadProgressInfo) => void
): Promise<{ filename: string; bytesDownloaded: number }> {
  const ext = resolveDownloadExtension(movie);
  const downloadFilename = buildReadableDownloadFilename(movie.title, ext);

  // 1. Instant local IndexedDB / memory blob download if cached locally
  try {
    const localBlobUrl =
      (await getLocalVideoUrl(movie.id)) ||
      (movie.sourceFileName ? await getLocalVideoUrl(movie.sourceFileName) : null) ||
      (movie.audioUrl ? await getLocalVideoUrl(movie.audioUrl) : null) ||
      (movie.videoUrl ? await getLocalVideoUrl(movie.videoUrl) : null);
    if (localBlobUrl && localBlobUrl.startsWith('blob:')) {
      if (onProgress) {
        onProgress({ percent: 100, receivedBytes: 0, totalBytes: 0, filename: downloadFilename });
      }
      triggerInAppBlobDownload(localBlobUrl, downloadFilename, false);
      return { filename: downloadFilename, bytesDownloaded: 0 };
    }
  } catch (_) {}

  const rawSource =
    movie.mediaType === 'audio'
      ? (movie.audioUrl || movie.videoUrl)
      : (movie.videoUrl || movie.audioUrl || '');

  let targetUrl = rawSource ? normalizeVideoUrl(rawSource, movie.title) : '';

  if ((!targetUrl || targetUrl.startsWith('server://') || targetUrl.startsWith('cloud://') || targetUrl.startsWith('/src/assets/')) && movie.storagePath) {
    if (movie.storagePath.startsWith('cloud://media_blobs/')) {
      targetUrl = normalizeVideoUrl(movie.storagePath, movie.title);
    } else if (movie.storagePath.startsWith('server://uploads/videos/')) {
      const srvName = movie.storagePath.replace('server://uploads/videos/', '');
      targetUrl = `/api/videos/stream/${encodeURIComponent(srvName)}`;
    } else {
      const fbUrl = await getFirebaseStorageVideoUrl(movie.id, movie.storagePath);
      if (fbUrl) targetUrl = fbUrl;
    }
  }

  if (!targetUrl || targetUrl.startsWith('/src/assets/')) {
    throw new Error('No downloadable audio or video file is attached to this track yet.');
  }

  if (isYouTubeUrl(targetUrl)) {
    throw new Error('This track streams via YouTube. Upload MP3/WAV/M4A audio files to enable direct offline device downloads.');
  }

  // If Google Drive file link, resolve direct download URL
  if (isGoogleDriveUrl(targetUrl)) {
    const fileMatch = targetUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/i) || targetUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/i);
    if (fileMatch && fileMatch[1]) {
      targetUrl = `https://drive.google.com/uc?export=download&id=${fileMatch[1]}`;
    }
  }

  const cloudBlobId =
    extractCloudBlobId(targetUrl) ||
    extractCloudBlobId(movie.storagePath) ||
    extractCloudBlobId(movie.audioUrl) ||
    extractCloudBlobId(movie.videoUrl);

  // Build list of fetchable URLs: prefer same-origin Express endpoints when available, else fallback cleanly
  const fetchCandidates: string[] = [];
  const hasExpressBackend = targetUrl.startsWith('/') ? await isExpressMediaServerAvailable() : true;

  if (targetUrl.includes('/api/videos/stream/')) {
    if (hasExpressBackend) {
      const parts = targetUrl.split('/api/videos/stream/');
      const filePart = parts[1]?.split('?')[0] || '';
      if (filePart) {
        const blobQuery = cloudBlobId ? `&cloudBlob=${encodeURIComponent(cloudBlobId)}` : '';
        fetchCandidates.push(`/api/videos/download/${filePart}?title=${encodeURIComponent(downloadFilename)}${blobQuery}`);
      }
    }
  } else if (targetUrl.startsWith('/')) {
    fetchCandidates.push(targetUrl);
  } else {
    // Try direct CORS fetch first, then same-origin Node stream proxy when available
    fetchCandidates.push(targetUrl);
    if (hasExpressBackend) {
      fetchCandidates.push(
        `/api/media/proxy-download?url=${encodeURIComponent(targetUrl)}&filename=${encodeURIComponent(downloadFilename)}`
      );
    }
  }

  let lastError: Error | null = null;

  for (const candidateUrl of fetchCandidates) {
    try {
      const response = await fetch(candidateUrl);
      if (!response.ok) {
        lastError = new Error(`Download failed (HTTP ${response.status})`);
        continue;
      }

      const rawContentType = (response.headers.get('content-type') || '').toLowerCase();
      // Static SPA hosts return HTTP 200 text/html for /api/* routes — never save HTML as an audio file!
      if (rawContentType.includes('text/html') || rawContentType.includes('application/json')) {
        lastError = new Error('Server endpoint returned HTML instead of audio bytes.');
        continue;
      }

      const contentLengthHeader = response.headers.get('content-length');
      const totalBytes = contentLengthHeader ? parseInt(contentLengthHeader, 10) || 0 : 0;
      const mimeType = getMediaMimeType(downloadFilename, rawContentType || movie.mimeType);

      if (response.body && typeof response.body.getReader === 'function') {
        const reader = response.body.getReader();
        const chunks: BlobPart[] = [];
        let receivedBytes = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            receivedBytes += value.byteLength;
            if (onProgress) {
              const percent = totalBytes > 0 ? Math.min(99, Math.round((receivedBytes / totalBytes) * 100)) : 50;
              onProgress({
                percent,
                receivedBytes,
                totalBytes: totalBytes || receivedBytes,
                filename: downloadFilename
              });
            }
          }
        }

        const blob = new Blob(chunks, { type: mimeType });
        const blobUrl = URL.createObjectURL(blob);
        if (onProgress) {
          onProgress({
            percent: 100,
            receivedBytes: blob.size,
            totalBytes: blob.size,
            filename: downloadFilename
          });
        }
        triggerInAppBlobDownload(blobUrl, downloadFilename, true);
        return { filename: downloadFilename, bytesDownloaded: blob.size };
      } else {
        const blob = await response.blob();
        const typedBlob = new Blob([blob], { type: mimeType });
        const blobUrl = URL.createObjectURL(typedBlob);
        if (onProgress) {
          onProgress({
            percent: 100,
            receivedBytes: typedBlob.size,
            totalBytes: typedBlob.size,
            filename: downloadFilename
          });
        }
        triggerInAppBlobDownload(blobUrl, downloadFilename, true);
        return { filename: downloadFilename, bytesDownloaded: typedBlob.size };
      }
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  // Fallback for static hosts (e.g., tumutenderezesdamusic.site): assemble directly from Firestore media_blobs chunks
  if (cloudBlobId) {
    const assembledUrl = await loadCloudMediaBlobUrl(cloudBlobId, {
      fileNameHint: movie.sourceFileName || downloadFilename,
      mimeHint: movie.mimeType,
      cacheKey: movie.id,
      onProgress: onProgress
        ? (percent, receivedBytes, totalBytes) =>
            onProgress({ percent, receivedBytes, totalBytes, filename: downloadFilename })
        : undefined
    });
    if (assembledUrl) {
      triggerInAppBlobDownload(assembledUrl, downloadFilename, false);
      return { filename: downloadFilename, bytesDownloaded: 0 };
    }
  }

  throw lastError || new Error(`Could not download "${downloadFilename}". Please check your internet connection.`);
}







