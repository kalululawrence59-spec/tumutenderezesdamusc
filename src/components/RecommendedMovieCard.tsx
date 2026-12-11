import React from 'react';
import { Play, Heart, Download, RefreshCw } from 'lucide-react';
import { RecommendedMovie } from '../types';
import { useMovies } from '../context/MovieContext';
import { sdaHymnalCover } from '../assets/mediaAssets';

const FALLBACK_ARTWORK = sdaHymnalCover;

interface RecommendedMovieCardProps {
  item: RecommendedMovie;
  layout?: 'shelf' | 'grid';
}

export const RecommendedMovieCard: React.FC<RecommendedMovieCardProps> = ({ item, layout = 'shelf' }) => {
  const { movie, matchScore, matchReason } = item;
  const { openPlayer, openDetail, isInWatchlist, toggleWatchlist, downloadMovie, downloadTasks } = useMovies();
  const inWatchlist = isInWatchlist(movie.id);
  const activeDownload = downloadTasks.find((t) => t.movieId === movie.id && t.status === 'downloading');

  return (
    <article
      className={`group relative flex flex-col bg-white rounded-2xl border border-blue-100 shadow-sm hover:shadow-md hover:border-blue-300 transition-all overflow-hidden ${
        layout === 'shelf' ? 'w-[175px] sm:w-[215px] shrink-0' : 'w-full'
      }`}
    >
      {/* Artwork Box */}
      <div
        onClick={() => openPlayer(movie)}
        className="relative aspect-square w-full overflow-hidden bg-[#0B1F4D] cursor-pointer"
      >
        <img
          src={movie.posterUrl || FALLBACK_ARTWORK}
          alt={movie.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).src = FALLBACK_ARTWORK;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08163A]/60 via-transparent to-transparent" />

        {/* Match Score Tag */}
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-[#0B1F4D]/85 text-amber-300 text-[10px] font-bold tabular-nums">
          {matchScore}% Match
        </span>

        {/* Favorite Toggle */}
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

        {/* Quick Play */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openPlayer(movie);
          }}
          aria-label={`Play ${movie.title}`}
          className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-amber-400 hover:bg-amber-300 text-[#0B1F4D] flex items-center justify-center shadow-lg transition-transform group-hover:scale-105 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-[#0B1F4D] translate-x-0.5" />
        </button>
      </div>

      {/* Info & Actions */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h3
            onClick={() => openDetail(movie)}
            className="text-xs sm:text-sm font-bold text-[#0B1F4D] group-hover:text-blue-700 transition-colors truncate cursor-pointer"
            title={movie.title}
          >
            {movie.title}
          </h3>
          <p className="text-[11px] text-blue-700 font-medium truncate">
            {movie.artistOrChoir || movie.genre}
          </p>
          <p className="text-[11px] text-slate-500 line-clamp-1">{matchReason}</p>
        </div>

        <div className="flex items-center gap-1.5 pt-1 border-t border-blue-50">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openPlayer(movie);
            }}
            className="flex-1 py-1.5 px-2 rounded-lg bg-[#0B1F4D] hover:bg-blue-900 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition min-h-[34px]"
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
            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-100 text-blue-700 disabled:opacity-60 transition min-w-[34px] min-h-[34px] flex items-center justify-center"
          >
            {activeDownload ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </article>
  );
};
