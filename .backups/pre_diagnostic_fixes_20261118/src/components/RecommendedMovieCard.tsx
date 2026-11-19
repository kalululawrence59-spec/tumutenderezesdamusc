import React from 'react';
import { Play, Plus, Check, Info, Share2, Star, Sparkles, Download, RefreshCw } from 'lucide-react';
import { RecommendedMovie } from '../types';
import { useMovies } from '../context/MovieContext';

interface RecommendedMovieCardProps {
  item: RecommendedMovie;
  layout?: 'shelf' | 'grid';
}

export const RecommendedMovieCard: React.FC<RecommendedMovieCardProps> = ({ item, layout = 'shelf' }) => {
  const { movie, matchScore, matchReason } = item;
  const { openPlayer, openDetail, openShare, isInWatchlist, toggleWatchlist, downloadMovie, downloadTasks } = useMovies();
  const inWatchlist = isInWatchlist(movie.id);
  const activeDownload = downloadTasks.find((t) => t.movieId === movie.id && t.status === 'downloading');

  // Score color gradient
  const getScoreBadgeColor = (score: number) => {
    if (score >= 95) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-emerald-950/40';
    if (score >= 88) return 'bg-teal-500/20 text-teal-300 border-teal-500/40 shadow-teal-950/40';
    return 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-amber-950/40';
  };

  return (
    <div className={`group relative flex flex-col transition-all duration-300 ${
      layout === 'shelf' ? 'w-[210px] sm:w-[240px] shrink-0' : 'w-full'
    }`}>
      {/* Poster Media Box */}
      <div
        onClick={() => openPlayer(movie)}
        className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 shadow-lg group-hover:border-red-500/50 group-hover:shadow-2xl transition-all duration-300 cursor-pointer"
      >
        <img
          src={movie.posterUrl}
          alt={movie.title}
          loading="lazy"
          className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500 ease-out"
        />

        {/* Dynamic Match Score Badge */}
        <div className={`absolute top-2 left-2 z-10 flex items-center gap-1.5 backdrop-blur-md px-2.5 py-1 rounded-lg text-xs font-black border shadow-lg ${getScoreBadgeColor(matchScore)}`}>
          <Sparkles className="w-3 h-3" />
          <span>{matchScore}% Match</span>
        </div>

        {/* Quick Hover Controls */}
        <div className="hidden sm:flex absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/65 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex-col justify-between p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-red-400">
              {movie.genre}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                openShare(movie);
              }}
              className="p-1.5 rounded-full bg-black/60 hover:bg-amber-500 text-white backdrop-blur-md transition-colors"
              title="Share track"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Center Play Button */}
          <div className="flex justify-center my-auto">
            <button
              onClick={(e) => {
                e.stopPropagation();
                openPlayer(movie);
              }}
              className="w-12 h-12 rounded-full bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center shadow-xl shadow-amber-950/60 transform hover:scale-110 active:scale-95 transition-all"
              title={`Play ${movie.title}`}
            >
              <Play className="w-5 h-5 fill-black text-black ml-0.5" />
            </button>
          </div>

          {/* Bottom Action Bar */}
          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/15">
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleWatchlist(movie);
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                inWatchlist 
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' 
                  : 'bg-white/20 hover:bg-white/30 text-white'
              }`}
            >
              {inWatchlist ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{inWatchlist ? 'In Playlist' : 'Playlist'}</span>
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                downloadMovie(movie);
              }}
              disabled={Boolean(activeDownload)}
              className="p-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-75 text-white transition-colors"
              title={`Download ${movie.title}`}
            >
              {activeDownload ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                openDetail(movie);
              }}
              className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
              title="View Details"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Info & Recommendation Reason */}
      <div className="pt-2.5 space-y-1">
        <h3 
          onClick={() => openDetail(movie)}
          className="text-sm font-bold text-white group-hover:text-red-400 transition-colors truncate cursor-pointer"
          title={movie.title}
        >
          {movie.title}
        </h3>

        {/* Explainable Recommendation Reason */}
        <p className="text-[11px] text-zinc-400 line-clamp-1 leading-tight flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
          <span>{matchReason}</span>
        </p>

        <div className="flex items-center gap-2 text-[11px] text-zinc-400 pt-0.5">
          <span className="flex items-center gap-0.5 text-amber-400 font-semibold">
            <Star className="w-3 h-3 fill-amber-400" />
            {movie.rating.toFixed(1)}
          </span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span>{movie.genre}</span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span>{movie.releaseYear}</span>
        </div>

        {/* Always-tappable Touch Controls */}
        <div className="flex items-center gap-1.5 pt-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openPlayer(movie);
            }}
            className="flex-1 py-1.5 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-95 text-black text-[11px] font-black flex items-center justify-center gap-1 transition"
          >
            <Play className="w-3 h-3 fill-black" />
            <span>Play</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              downloadMovie(movie);
            }}
            disabled={Boolean(activeDownload)}
            className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 active:scale-95 disabled:opacity-75 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition"
          >
            {activeDownload ? (
              <>
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>{activeDownload.percent}%</span>
              </>
            ) : (
              <>
                <Download className="w-3 h-3" />
                <span>Download</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
