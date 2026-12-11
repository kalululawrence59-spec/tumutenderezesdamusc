import React from 'react';
import { Play, Heart, Download, RefreshCw } from 'lucide-react';
import { Movie, RecommendedMovie } from '../types';
import { useMovies } from '../context/MovieContext';
import { sdaHymnalCover } from '../assets/mediaAssets';

const FALLBACK_ARTWORK = sdaHymnalCover;

interface RecommendedMovieCardProps {
  item: RecommendedMovie;
  layout?: 'shelf' | 'grid';
  queue?: Movie[];
}

export const RecommendedMovieCard: React.FC<RecommendedMovieCardProps> = ({
  item,
  layout = 'shelf',
  queue
}) => {
  const { movie, matchScore, matchReason } = item;
  const { openPlayer, openDetail, isInWatchlist, toggleWatchlist, downloadMovie, downloadTasks } = useMovies();
  const inWatchlist = isInWatchlist(movie.id);
  const activeDownload = downloadTasks.find((t) => t.movieId === movie.id && t.status === 'downloading');

  return (
    <article
      className={`group relative flex flex-col bg-[#0B1221] hover:bg-[#111C34] rounded-2xl border border-white/[0.07] hover:border-blue-500/40 shadow-lg shadow-black/40 transition-all duration-200 overflow-hidden ${
        layout === 'shelf' ? 'w-[154px] sm:w-[192px] lg:w-[205px] shrink-0' : 'w-full'
      }`}
    >
      {/* Artwork Box */}
      <div
        onClick={() => openPlayer(movie, queue, 'Recommended Music')}
        className="relative aspect-square w-full overflow-hidden bg-[#060913] cursor-pointer"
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
        <div className="absolute inset-0 bg-gradient-to-t from-[#050811]/75 via-transparent to-transparent" />

        {/* Match Score */}
        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-amber-300 text-[10px] font-bold tabular-nums">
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
          className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/60 backdrop-blur-md hover:bg-black/85 text-white flex items-center justify-center border border-white/15 transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${inWatchlist ? 'fill-amber-400 text-amber-400' : 'text-white'}`} />
        </button>

        {/* Quick Play */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openPlayer(movie, queue, 'Recommended Music');
          }}
          aria-label={`Play ${movie.title}`}
          className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-amber-400 hover:bg-amber-300 text-[#050811] flex items-center justify-center shadow-xl transition-transform group-hover:scale-105 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-[#050811] translate-x-0.5" />
        </button>
      </div>

      {/* Info & Actions */}
      <div className="p-2.5 sm:p-3.5 flex-1 flex flex-col justify-between gap-2">
        <div className="min-w-0 space-y-0.5">
          <h3
            onClick={() => openDetail(movie)}
            className="text-xs sm:text-sm font-bold text-white group-hover:text-amber-300 transition-colors truncate cursor-pointer"
            title={movie.title}
          >
            {movie.title}
          </h3>
          <p className="text-[11px] text-blue-400 font-medium truncate">
            {movie.artistOrChoir || movie.genre}
          </p>
          <p className="text-[11px] text-slate-400 line-clamp-1">{matchReason}</p>
        </div>

        <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openPlayer(movie, queue, 'Recommended Music');
            }}
            className="flex-1 py-1.5 px-2 rounded-full bg-white/10 hover:bg-blue-700 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition min-h-[34px] cursor-pointer"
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
            className="p-1.5 rounded-full bg-white/[0.05] hover:bg-white/10 border border-white/10 text-slate-300 hover:text-amber-400 disabled:opacity-60 transition min-w-[34px] min-h-[34px] flex items-center justify-center cursor-pointer"
          >
            {activeDownload ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </article>
  );
};
