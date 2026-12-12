import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  Play,
  Heart,
  Download,
  Info,
  Share2,
  RefreshCw,
  Headphones,
  Video,
  X
} from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { Movie } from '../types';
import { ArtworkImage } from './ArtworkImage';
import { isAudioMediaUrl } from '../services/videoStorage';

function isSermonRecord(m: Movie): boolean {
  const g = (m.genre || '').toLowerCase();
  const c = (m.category || '').toLowerCase();
  return g === 'sermons' || c === 'sermons' || g === 'sermon' || c === 'sermon';
}

function isAudioSermon(m: Movie): boolean {
  if (m.mediaType === 'audio') return true;
  if (m.mediaType === 'video') return false;
  return isAudioMediaUrl(m.audioUrl) || isAudioMediaUrl(m.videoUrl) || isAudioMediaUrl(m.sourceFileName);
}

function formatSermonDate(iso?: string, fallbackYear?: number): string {
  if (iso) {
    const parsed = new Date(iso);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
      });
    }
  }
  return fallbackYear ? String(fallbackYear) : 'Recent';
}

export const SermonsPage: React.FC = () => {
  const {
    movies,
    searchQuery: globalSearch,
    openPlayer,
    openDetail,
    openShare,
    isInWatchlist,
    toggleWatchlist,
    downloadMovie,
    downloadTasks
  } = useMovies();

  const [localQuery, setLocalQuery] = useState<string>('');
  const [formatFilter, setFormatFilter] = useState<'all' | 'audio' | 'video'>('all');
  const [speakerFilter, setSpeakerFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'rating' | 'title'>('newest');

  const allSermons = useMemo(() => {
    return movies.filter(isSermonRecord);
  }, [movies]);

  const speakers = useMemo(() => {
    const unique = new Set<string>();
    allSermons.forEach((s) => {
      const sp = (s.artistOrChoir || s.director || '').trim();
      if (sp) unique.add(sp);
    });
    return Array.from(unique).sort((a, b) => a.localeCompare(b));
  }, [allSermons]);

  const audioCount = useMemo(() => allSermons.filter(isAudioSermon).length, [allSermons]);
  const videoCount = useMemo(() => allSermons.filter((s) => !isAudioSermon(s)).length, [allSermons]);

  const effectiveQuery = (localQuery || globalSearch).trim().toLowerCase();

  const filteredSermons = useMemo(() => {
    return allSermons
      .filter((s) => {
        if (formatFilter === 'audio' && !isAudioSermon(s)) return false;
        if (formatFilter === 'video' && isAudioSermon(s)) return false;

        if (speakerFilter !== 'All') {
          const sp = (s.artistOrChoir || s.director || '').trim();
          if (sp.toLowerCase() !== speakerFilter.toLowerCase()) return false;
        }

        if (effectiveQuery) {
          const dateLabel = formatSermonDate(s.createdAt, s.releaseYear).toLowerCase();
          return (
            s.title.toLowerCase().includes(effectiveQuery) ||
            (s.artistOrChoir && s.artistOrChoir.toLowerCase().includes(effectiveQuery)) ||
            (s.director && s.director.toLowerCase().includes(effectiveQuery)) ||
            (s.album && s.album.toLowerCase().includes(effectiveQuery)) ||
            (s.description && s.description.toLowerCase().includes(effectiveQuery)) ||
            dateLabel.includes(effectiveQuery)
          );
        }

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'newest') {
          return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
        }
        if (sortBy === 'oldest') {
          return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
        }
        if (sortBy === 'rating') {
          return b.rating - a.rating;
        }
        return a.title.localeCompare(b.title);
      });
  }, [allSermons, formatFilter, speakerFilter, effectiveQuery, sortBy]);

  const clearFilters = () => {
    setLocalQuery('');
    setFormatFilter('all');
    setSpeakerFilter('All');
    setSortBy('newest');
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 min-h-[70vh]">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-400">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <span>Tumutendereze SDA Ministry</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Sermons &amp; Pastoral Messages
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
            Listen to or watch Seventh-day Adventist Sabbath sermons, evangelistic series, and Bible studies in audio and HD video.
          </p>
          <p className="text-xs text-slate-300 font-medium tabular-nums pt-0.5">
            {allSermons.length} {allSermons.length === 1 ? 'Sermon' : 'Sermons'}
            <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
            {audioCount} Audio
            <span aria-hidden="true" className="mx-2 text-slate-600">·</span>
            {videoCount} Video
          </p>
        </div>
      </div>

      {/* Search & Filtering Controls */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          {/* Search Bar */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              placeholder="Search sermons by title, pastor/speaker, topic, or series..."
              aria-label="Search sermons"
              className="w-full bg-[#0B1221] border border-white/15 focus:border-blue-500 rounded-xl pl-10 pr-9 py-2.5 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none min-h-[44px]"
            />
            {localQuery && (
              <button
                type="button"
                onClick={() => setLocalQuery('')}
                aria-label="Clear sermon search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Format Segmented Buttons */}
          <div className="flex items-center gap-1.5 bg-[#0B1221] border border-white/10 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setFormatFilter('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors min-h-[38px] cursor-pointer ${
                formatFilter === 'all'
                  ? 'bg-amber-400 text-[#050811]'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              All ({allSermons.length})
            </button>
            <button
              type="button"
              onClick={() => setFormatFilter('audio')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 min-h-[38px] cursor-pointer ${
                formatFilter === 'audio'
                  ? 'bg-amber-400 text-[#050811]'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Audio ({audioCount})</span>
            </button>
            <button
              type="button"
              onClick={() => setFormatFilter('video')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1.5 min-h-[38px] cursor-pointer ${
                formatFilter === 'video'
                  ? 'bg-amber-400 text-[#050811]'
                  : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
              }`}
            >
              <Video className="w-3.5 h-3.5" />
              <span>Video ({videoCount})</span>
            </button>
          </div>
        </div>

        {/* Speaker & Sort Filters */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            {speakers.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="sermon-speaker-filter" className="text-slate-400 font-medium whitespace-nowrap">
                  Speaker:
                </label>
                <select
                  id="sermon-speaker-filter"
                  value={speakerFilter}
                  onChange={(e) => setSpeakerFilter(e.target.value)}
                  className="bg-[#0B1221] border border-white/15 text-white font-semibold rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 min-h-[40px] max-w-[220px] cursor-pointer"
                >
                  <option value="All">All Pastors &amp; Speakers</option>
                  {speakers.map((sp) => (
                    <option key={sp} value={sp}>
                      {sp}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="sermon-sort-select" className="text-slate-400 font-medium whitespace-nowrap">
                Sort:
              </label>
              <select
                id="sermon-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'rating' | 'title')}
                className="bg-[#0B1221] border border-white/15 text-white font-semibold rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 min-h-[40px] cursor-pointer"
              >
                <option value="newest">Newest Sermons</option>
                <option value="oldest">Oldest Sermons</option>
                <option value="rating">Highest Rated</option>
                <option value="title">Alphabetical (A–Z)</option>
              </select>
            </div>
          </div>

          {(localQuery || formatFilter !== 'all' || speakerFilter !== 'All') && (
            <button
              type="button"
              onClick={clearFilters}
              className="text-xs font-semibold text-amber-400 hover:text-amber-300 self-start sm:self-auto cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Sermons Grid / Empty State */}
      {filteredSermons.length === 0 ? (
        <div className="text-center py-16 px-4 bg-[#0B1221] rounded-3xl border border-white/[0.08] space-y-3">
          <BookOpen className="w-12 h-12 text-amber-400/80 mx-auto" />
          <h2 className="text-base sm:text-lg font-bold text-white">
            {allSermons.length === 0
              ? 'No sermons uploaded yet'
              : 'No sermons matched your filters'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto leading-relaxed">
            {allSermons.length === 0
              ? 'Sabbath sermons, evangelistic messages, and pastoral Bible studies uploaded by administrators will appear here.'
              : 'Try adjusting your search keywords, format selection, or speaker filter.'}
          </p>
          {allSermons.length > 0 && (
            <div className="flex items-center justify-center flex-wrap gap-2.5 pt-2">
              <button
                type="button"
                onClick={clearFilters}
                className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white font-bold text-xs transition min-h-[44px] cursor-pointer"
              >
                Show All Sermons
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {filteredSermons.map((sermon) => {
            const isAudio = isAudioSermon(sermon);
            const speaker = sermon.artistOrChoir || sermon.director || 'SDA Pastoral Ministry';
            const inWatchlist = isInWatchlist(sermon.id);
            const activeDownload = downloadTasks.find(
              (t) => t.movieId === sermon.id && t.status === 'downloading'
            );

            return (
              <article
                key={sermon.id}
                className="group flex flex-col bg-[#0B1221] hover:bg-[#111C34] rounded-2xl border border-white/[0.08] hover:border-blue-500/40 shadow-lg shadow-black/40 transition-all duration-200 overflow-hidden"
              >
                {/* Sermon Thumbnail Artwork */}
                <div
                  onClick={() => openPlayer(sermon, filteredSermons, 'Sermons')}
                  className="relative aspect-video w-full bg-[#060913] overflow-hidden cursor-pointer"
                >
                  <ArtworkImage
                    src={sermon.posterUrl}
                    backdropSrc={sermon.backdropUrl}
                    coverStoragePath={sermon.coverStoragePath}
                    alt={sermon.title}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/90 via-[#050811]/20 to-transparent" />

                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="w-11 h-11 rounded-full bg-amber-400 group-hover:bg-amber-300 text-[#050811] flex items-center justify-center shadow-xl transition-transform duration-200 group-hover:scale-110">
                      <Play className="w-5 h-5 fill-[#050811] translate-x-0.5" />
                    </span>
                  </div>

                  {/* Favorite Toggle */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWatchlist(sermon);
                    }}
                    aria-label={inWatchlist ? 'Remove sermon from Favorites' : 'Save sermon to Favorites'}
                    className="absolute top-2.5 right-2.5 w-9 h-9 rounded-full bg-black/65 backdrop-blur-md hover:bg-black/85 text-white flex items-center justify-center border border-white/15 transition-colors cursor-pointer"
                  >
                    <Heart className={`w-4 h-4 ${inWatchlist ? 'fill-amber-400 text-amber-400' : 'text-white'}`} />
                  </button>

                  {/* Duration & Format on Thumbnail */}
                  <span className="absolute bottom-2.5 right-2.5 px-2 py-0.5 rounded-md bg-black/80 text-white text-[11px] font-semibold tabular-nums">
                    {sermon.durationMinutes || 30}m
                  </span>
                </div>

                {/* Sermon Details */}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center flex-wrap gap-1.5 text-[11px] text-slate-400 font-medium tabular-nums">
                      <span className="text-amber-400 font-semibold">
                        {isAudio ? 'Audio Sermon' : 'Video Sermon'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatSermonDate(sermon.createdAt, sermon.releaseYear)}</span>
                      {sermon.album && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate max-w-[140px]">{sermon.album}</span>
                        </>
                      )}
                    </div>

                    <h2
                      onClick={() => openPlayer(sermon, filteredSermons, 'Sermons')}
                      className="text-sm sm:text-base font-bold text-white group-hover:text-amber-300 transition-colors line-clamp-2 leading-snug cursor-pointer"
                    >
                      {sermon.title}
                    </h2>

                    <p className="text-xs font-semibold text-blue-400 truncate">
                      {speaker}
                    </p>

                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {sermon.description}
                    </p>
                  </div>

                  {/* Playback & Utility Controls */}
                  <div className="flex items-center gap-1.5 pt-3 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => openPlayer(sermon, filteredSermons, 'Sermons')}
                      className="flex-1 py-2 px-3 rounded-full bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors min-h-[40px] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{isAudio ? 'Listen' : 'Watch'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadMovie(sermon)}
                      disabled={Boolean(activeDownload)}
                      aria-label={`Download ${sermon.title}`}
                      title={`Download ${sermon.title}`}
                      className="p-2 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-amber-400 disabled:opacity-60 transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
                    >
                      {activeDownload ? (
                        <RefreshCw className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openDetail(sermon)}
                      aria-label={`Details for ${sermon.title}`}
                      title="Sermon Details"
                      className="p-2 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
                    >
                      <Info className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openShare(sermon)}
                      aria-label={`Share ${sermon.title}`}
                      title="Share Sermon"
                      className="p-2 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
