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
import { sdaHymnalCover } from '../assets/mediaAssets';

const FALLBACK_ARTWORK = sdaHymnalCover;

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

  const artworkSrc = movie.posterUrl || movie.backdropUrl || FALLBACK_ARTWORK;
  const thumbnailSrc = movie.backdropUrl || movie.posterUrl || FALLBACK_ARTWORK;
  const artistName = movie.artistOrChoir || movie.director || 'SDA Choir';

  const formatDurationLabel = (mins?: number) => {
    const safeMins = typeof mins === 'number' && mins > 0 ? Math.round(mins) : 4;
    return `${safeMins}:00`;
  };

  if (resolvedVariant === 'video') {
    return (
      <article
        className={`group flex flex-col bg-white rounded-2xl border border-blue-100 shadow-sm hover:shadow-md hover:border-blue-300 transition-all overflow-hidden ${
          layout === 'shelf' ? 'w-[220px] sm:w-[260px] shrink-0' : 'w-full'
        }`}
      >
        {/* 16:9 Video Thumbnail */}
        <div
          onClick={() => openPlayer(movie, queue, queueLabel)}
          className="relative aspect-video w-full bg-[#0B1F4D] overflow-hidden cursor-pointer"
        >
          <img
            src={thumbnailSrc}
            alt={movie.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(e) => {
              const target = e.currentTarget as HTMLImageElement;
              if (target.src !== window.location.origin + FALLBACK_ARTWORK) {
                target.src = FALLBACK_ARTWORK;
              }
            }}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#08163A]/70 via-[#08163A]/15 to-transparent" />

          {/* Centered Play Button */}
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-amber-400 group-hover:bg-amber-300 text-[#0B1F4D] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105">
              <Play className="w-4 h-4 sm:w-5 sm:h-5 fill-[#0B1F4D] translate-x-0.5" />
            </span>
          </div>

          {/* Duration Badge */}
          <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-[#0B1F4D]/85 text-white text-[10px] sm:text-[11px] font-semibold tabular-nums">
            {formatDurationLabel(movie.durationMinutes)}
          </span>
        </div>

        {/* Video Info & Actions */}
        <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <h3
              onClick={() => openPlayer(movie, queue, queueLabel)}
              className="text-xs sm:text-sm font-bold text-[#0B1F4D] group-hover:text-blue-700 transition-colors line-clamp-2 leading-snug cursor-pointer"
              title={movie.title}
            >
              {movie.title}
            </h3>
            <p className="text-[11px] sm:text-xs text-blue-700 font-medium truncate">
              {artistName}
            </p>
          </div>

          <div className="flex items-center justify-between gap-1 pt-1 border-t border-blue-50">
            <button
              type="button"
              onClick={() => openPlayer(movie, queue, queueLabel)}
              className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#0B1F4D] hover:bg-blue-900 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition-colors min-h-[34px] cursor-pointer"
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
              className={`p-1.5 rounded-lg border transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center cursor-pointer ${
                inWatchlist
                  ? 'bg-amber-50 border-amber-300 text-amber-600'
                  : 'bg-blue-50/70 border-blue-100 text-slate-500 hover:text-blue-700'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${inWatchlist ? 'fill-amber-400 text-amber-500' : ''}`} />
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
              className="p-1.5 rounded-lg bg-blue-50/70 hover:bg-blue-100 border border-blue-100 text-blue-700 disabled:opacity-60 transition-colors min-w-[34px] min-h-[34px] flex items-center justify-center cursor-pointer"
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

  // Music Card (Album Artwork + Song Title + Artist/Choir + Play Controls)
  return (
    <article
      className={`group flex flex-col bg-white rounded-2xl border border-blue-100 shadow-sm hover:shadow-md hover:border-blue-300 transition-all overflow-hidden ${
        layout === 'shelf' ? 'w-[175px] sm:w-[215px] shrink-0' : 'w-full'
      }`}
    >
      {/* Square Album Artwork */}
      <div
        onClick={() => openPlayer(movie, queue, queueLabel)}
        className="relative aspect-square w-full bg-[#0B1F4D] overflow-hidden cursor-pointer"
      >
        <img
          src={artworkSrc}
          alt={movie.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            const target = e.currentTarget as HTMLImageElement;
            if (target.src !== window.location.origin + FALLBACK_ARTWORK) {
              target.src = FALLBACK_ARTWORK;
            }
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08163A]/60 via-transparent to-transparent opacity-80" />

        {/* Quick Play Button on Artwork */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openPlayer(movie, queue, queueLabel);
          }}
          aria-label={`Play ${movie.title}`}
          className="absolute bottom-2.5 right-2.5 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0B1F4D] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-[#0B1F4D] translate-x-0.5" />
        </button>

        {/* Top-Right Favorite Toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWatchlist(movie);
          }}
          aria-label={inWatchlist ? 'Remove from Favorites' : 'Add to Favorites'}
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-[#0B1F4D] flex items-center justify-center shadow-sm transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${inWatchlist ? 'fill-amber-400 text-amber-500' : 'text-[#0B1F4D]'}`} />
        </button>
      </div>

      {/* Song Details & Play Controls */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h3
            onClick={() => openDetail(movie)}
            className="text-xs sm:text-sm font-bold text-[#0B1F4D] group-hover:text-blue-700 transition-colors truncate cursor-pointer"
            title={movie.title}
          >
            {movie.title}
          </h3>
          <p className="text-[11px] sm:text-xs text-blue-700 font-medium truncate">
            {artistName}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            {movie.genre} · {movie.durationMinutes}m
          </p>
        </div>

        {/* Always-Tappable Touch Controls */}
        <div className="flex items-center gap-1.5 pt-1 border-t border-blue-50">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openPlayer(movie, queue, queueLabel);
            }}
            className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#0B1F4D] hover:bg-blue-900 active:scale-[0.98] text-white text-[11px] font-bold flex items-center justify-center gap-1 transition min-h-[34px] cursor-pointer"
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
            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-100 text-blue-700 disabled:opacity-60 transition min-w-[34px] min-h-[34px] flex items-center justify-center cursor-pointer"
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
            className="hidden sm:flex p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-100 text-slate-600 hover:text-[#0B1F4D] transition min-w-[34px] min-h-[34px] items-center justify-center cursor-pointer"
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
            className="hidden sm:flex p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-100 text-slate-600 hover:text-[#0B1F4D] transition min-w-[34px] min-h-[34px] items-center justify-center cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
};
