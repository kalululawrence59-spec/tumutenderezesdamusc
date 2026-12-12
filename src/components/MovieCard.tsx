import React from 'react';
import {
  Play,
  Heart,
  Info,
  Share2,
  Download,
  RefreshCw
} from 'lucide-react';
import { Movie } from '../types';
import { useMovies } from '../context/MovieContext';
import { ArtworkImage } from './ArtworkImage';

interface MovieCardProps {
  movie: Movie;
  layout?: 'shelf' | 'grid';
  variant?: 'music' | 'video';
  queue?: Movie[];
  queueLabel?: string;
}

export const MovieCard: React.FC<MovieCardProps> = ({
  movie,
  layout = 'grid',
  variant,
  queue,
  queueLabel
}) => {
  const { openPlayer, openDetail, openShare, isInWatchlist, toggleWatchlist, downloadMovie, downloadTasks } = useMovies();
  const inWatchlist = isInWatchlist(movie.id);
  const activeDownload = downloadTasks.find((t) => t.movieId === movie.id && t.status === 'downloading');

  const resolvedVariant: 'music' | 'video' =
    variant || (movie.mediaType === 'audio' ? 'music' : 'video');

  const isSermon =
    (movie.genre || '').toLowerCase() === 'sermons' ||
    (movie.category || '').toLowerCase() === 'sermons';
  const artistName =
    movie.artistOrChoir || movie.director || (isSermon ? 'SDA Pastor' : 'SDA Choir');

  const formatSermonDate = (iso?: string, yr?: number) => {
    if (iso) {
      const d = new Date(iso);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
    }
    return yr ? String(yr) : '';
  };

  const formatDurationLabel = (mins?: number) => {
    const safeMins = typeof mins === 'number' && mins > 0 ? Math.round(mins) : 4;
    return `${safeMins}:00`;
  };

  if (resolvedVariant === 'video') {
    return (
      <article
        className={`group flex flex-col bg-[#0B1221] hover:bg-[#111C34] rounded-2xl border border-white/[0.08] hover:border-blue-500/40 shadow-lg shadow-black/40 transition-all duration-200 overflow-hidden ${
          layout === 'shelf' ? 'w-[228px] sm:w-[272px] shrink-0' : 'w-full'
        }`}
      >
        {/* 16:9 Video Thumbnail */}
        <div
          onClick={() => openPlayer(movie, queue, queueLabel)}
          className="relative aspect-video w-full bg-[#060913] overflow-hidden cursor-pointer"
        >
          <ArtworkImage
            src={movie.backdropUrl || movie.posterUrl}
            backdropSrc={movie.posterUrl}
            coverStoragePath={movie.coverStoragePath}
            alt={movie.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/85 via-[#050811]/15 to-transparent" />

          {/* Centered Play Button */}
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-amber-400 group-hover:bg-amber-300 text-[#050811] flex items-center justify-center shadow-xl transition-transform duration-200 group-hover:scale-110">
              <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-[#050811] translate-x-0.5" />
            </span>
          </div>

          {/* Duration Indicator */}
          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-white text-[10px] sm:text-[11px] font-semibold tabular-nums">
            {formatDurationLabel(movie.durationMinutes)}
          </span>
        </div>

        {/* Video Metadata & Actions */}
        <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between gap-2.5">
          <div className="min-w-0 space-y-0.5">
            <h3
              onClick={() => openPlayer(movie, queue, queueLabel)}
              className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-300 transition-colors line-clamp-2 leading-snug cursor-pointer"
              title={movie.title}
            >
              {movie.title}
            </h3>
            <p className="text-[11px] sm:text-xs text-blue-400 font-medium truncate">
              {artistName}
            </p>
          </div>

          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={() => openPlayer(movie, queue, queueLabel)}
              className="flex-1 py-1.5 px-2.5 rounded-full bg-blue-700 hover:bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-colors min-h-[34px] cursor-pointer"
            >
              <Play className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span>Watch</span>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleWatchlist(movie);
              }}
              aria-label={inWatchlist ? 'Remove from Favorites' : 'Add to Favorites'}
              title={inWatchlist ? 'Saved in Favorites' : 'Save to Favorites'}
              className={`p-1.5 rounded-full border transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center cursor-pointer ${
                inWatchlist
                  ? 'bg-amber-400/15 border-amber-400/40 text-amber-400'
                  : 'bg-white/[0.05] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${inWatchlist ? 'fill-amber-400 text-amber-400' : ''}`} />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                downloadMovie(movie);
              }}
              disabled={Boolean(activeDownload)}
              aria-label={`Download ${movie.title}`}
              title={`Download ${movie.title}`}
              className="p-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-amber-400 disabled:opacity-60 transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center cursor-pointer"
            >
              {activeDownload ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </article>
    );
  }

  // Music Card (Compact Square Album Artwork + Track Info + Streaming Controls)
  return (
    <article
      className={`group flex flex-col bg-[#0B1221] hover:bg-[#111C34] rounded-2xl border border-white/[0.07] hover:border-blue-500/40 shadow-lg shadow-black/40 transition-all duration-200 overflow-hidden ${
        layout === 'shelf' ? 'w-[154px] sm:w-[192px] lg:w-[205px] shrink-0' : 'w-full'
      }`}
    >
      {/* Square Album Artwork */}
      <div
        onClick={() => openPlayer(movie, queue, queueLabel)}
        className="relative aspect-square w-full bg-[#060913] overflow-hidden cursor-pointer"
      >
        <ArtworkImage
          src={movie.posterUrl}
          backdropSrc={movie.backdropUrl}
          coverStoragePath={movie.coverStoragePath}
          alt={movie.title}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/75 via-transparent to-transparent" />

        {/* Quick Play Floating Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openPlayer(movie, queue, queueLabel);
          }}
          aria-label={`Play ${movie.title}`}
          className="absolute bottom-2.5 right-2.5 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-amber-400 hover:bg-amber-300 text-[#050811] flex items-center justify-center shadow-xl shadow-black/60 transition-all duration-200 sm:opacity-90 sm:translate-y-0.5 group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-105 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-[#050811] translate-x-0.5" />
        </button>

        {/* Top-Right Favorite Toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWatchlist(movie);
          }}
          aria-label={inWatchlist ? 'Remove from Favorites' : 'Add to Favorites'}
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 backdrop-blur-md hover:bg-black/85 text-white flex items-center justify-center border border-white/15 transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${inWatchlist ? 'fill-amber-400 text-amber-400' : 'text-white'}`} />
        </button>
      </div>

      {/* Song Details & Touch Controls */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h3
            onClick={() => openDetail(movie)}
            className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-300 transition-colors truncate cursor-pointer"
            title={movie.title}
          >
            {movie.title}
          </h3>
          <p className="text-[11px] sm:text-xs text-blue-400 font-medium truncate">
            {artistName}
          </p>
          <p className="text-[11px] text-slate-400 truncate tabular-nums">
            {isSermon
              ? `${formatSermonDate(movie.createdAt, movie.releaseYear) || 'Sermon'} · ${movie.durationMinutes}m`
              : `${movie.genre} · ${movie.durationMinutes}m`}
          </p>
        </div>

        {/* Clean Action Strip */}
        <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openPlayer(movie, queue, queueLabel);
            }}
            className="flex-1 py-1.5 px-2.5 rounded-full bg-white/10 hover:bg-blue-700 active:scale-[0.98] text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-colors min-h-[34px] cursor-pointer"
          >
            <Play className="w-3 h-3 fill-amber-400 text-amber-400" />
            <span>Play</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              downloadMovie(movie);
            }}
            disabled={Boolean(activeDownload)}
            aria-label={`Download ${movie.title}`}
            title={`Download ${movie.title}`}
            className="p-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-amber-400 disabled:opacity-60 transition min-w-[34px] min-h-[34px] flex items-center justify-center cursor-pointer"
          >
            {activeDownload ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openDetail(movie);
            }}
            aria-label={`Lyrics and details for ${movie.title}`}
            title="Lyrics & Details"
            className="hidden sm:flex p-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition min-w-[34px] min-h-[34px] items-center justify-center cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openShare(movie);
            }}
            aria-label={`Share ${movie.title}`}
            title="Share Track"
            className="hidden sm:flex p-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition min-w-[34px] min-h-[34px] items-center justify-center cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
