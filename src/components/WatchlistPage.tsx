import React, { useState } from 'react';
import {
  Heart,
  Trash2,
  Play,
  Share2,
  ArrowRight,
  Download,
  RefreshCw
} from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { useAuth } from '../context/AuthContext';
import { GenreType, Movie } from '../types';
import { sdaHymnalCover } from '../assets/mediaAssets';

const FALLBACK_ARTWORK = sdaHymnalCover;

interface WatchlistPageProps {
  onBrowse: () => void;
}

export const WatchlistPage: React.FC<WatchlistPageProps> = ({ onBrowse }) => {
  const { watchlist, movies, toggleWatchlist, openPlayer, openDetail, openShare, downloadMovie, downloadTasks } = useMovies();
  const { userProfile } = useAuth();
  const [filterGenre, setFilterGenre] = useState<GenreType | 'All'>('All');

  const categories: (GenreType | 'All')[] = [
    'All',
    'Choirs & Choral',
    'Acapella & Quartets',
    'Hymns & Vespers',
    'Youth & Praise'
  ];

  const matchesWatchlistGenre = (m: Movie) => {
    if (filterGenre === 'All') return true;
    if (m.genre === filterGenre || m.category === filterGenre) return true;
    const g = (m.genre || '').toLowerCase();
    const c = (m.category || '').toLowerCase();
    if (filterGenre === 'Choirs & Choral' && (g === 'sda choirs' || c === 'sda choirs')) return true;
    if (filterGenre === 'Acapella & Quartets' && (g === 'quartets & acapella' || c === 'quartets & acapella')) return true;
    if (filterGenre === 'Youth & Praise' && (g === 'youth praise' || c === 'youth praise')) return true;
    return false;
  };

  const watchlistMovies = watchlist
    .map((item) => movies.find((m) => m.id === item.movieId))
    .filter((m): m is Movie => !!m)
    .filter(matchesWatchlistGenre);

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 min-h-[70vh]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-blue-100 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-700 mb-1">
            <Heart className="w-4 h-4 fill-amber-400 text-amber-500" />
            <span>Saved Sacred Queue</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F4D] tracking-tight">
            Favorites &amp; Worship Playlist
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {userProfile
              ? `Saved hymns and songs for ${userProfile.displayName}`
              : 'Your saved hymns and choir anthems ready for worship'}
          </p>
        </div>

        <span className="text-xs font-bold text-[#0B1F4D] tabular-nums">
          {watchlist.length} {watchlist.length === 1 ? 'Track' : 'Tracks'} Saved
        </span>
      </div>

      {/* Genre Filter Bar */}
      {watchlist.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => setFilterGenre(genre)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 whitespace-nowrap ${
                filterGenre === genre
                  ? 'bg-[#0B1F4D] text-white shadow-sm'
                  : 'bg-white hover:bg-blue-50 text-[#0B1F4D] border border-blue-100'
              }`}
            >
              {genre}
            </button>
          ))}
        </div>
      )}

      {/* Empty State */}
      {watchlist.length === 0 ? (
        <div className="text-center py-16 bg-white border border-blue-100 rounded-3xl p-6 sm:p-8 shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center mx-auto text-blue-700">
            <Heart className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-extrabold text-[#0B1F4D]">Your Favorites list is empty</h3>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Tap the heart icon on any SDA choir song, quartet, or video to save it here for quick Sabbath listening.
            </p>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={onBrowse}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B1F4D] font-extrabold text-xs sm:text-sm inline-flex items-center gap-2 transition-all shadow-sm min-h-[44px]"
            >
              <span>Explore Adventist Music</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5">
          {watchlistMovies.map((movie) => {
            const activeDownload = downloadTasks.find((t) => t.movieId === movie.id && t.status === 'downloading');
            return (
              <article
                key={movie.id}
                className="group relative flex flex-col bg-white rounded-2xl overflow-hidden border border-blue-100 hover:border-blue-300 transition-all shadow-sm hover:shadow-md"
              >
                <div
                  onClick={() => openPlayer(movie, watchlistMovies, 'Favorites Playlist')}
                  className="relative aspect-square w-full overflow-hidden bg-[#0B1F4D] cursor-pointer"
                >
                  <img
                    src={movie.posterUrl || FALLBACK_ARTWORK}
                    alt={movie.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src = FALLBACK_ARTWORK;
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWatchlist(movie);
                    }}
                    className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-red-50 text-red-600 flex items-center justify-center shadow-sm transition-colors"
                    title="Remove from Favorites"
                    aria-label="Remove from Favorites"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openPlayer(movie, watchlistMovies, 'Favorites Playlist');
                    }}
                    aria-label={`Play ${movie.title}`}
                    className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-amber-400 text-[#0B1F4D] flex items-center justify-center shadow-md"
                  >
                    <Play className="w-4 h-4 fill-[#0B1F4D] translate-x-0.5" />
                  </button>
                </div>

                <div className="p-2.5 sm:p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-0.5 min-w-0">
                    <h4
                      onClick={() => openDetail(movie)}
                      className="text-xs sm:text-sm font-bold text-[#0B1F4D] truncate cursor-pointer hover:text-blue-700"
                      title={movie.title}
                    >
                      {movie.title}
                    </h4>
                    <p className="text-[11px] text-blue-700 font-medium truncate">
                      {movie.artistOrChoir || 'SDA Choir'}
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {movie.genre} · {movie.durationMinutes}m
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 pt-1 border-t border-blue-50">
                    <button
                      type="button"
                      onClick={() => openPlayer(movie, watchlistMovies, 'Favorites Playlist')}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-[#0B1F4D] hover:bg-blue-900 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition min-h-[34px]"
                    >
                      <Play className="w-3 h-3 fill-amber-400 text-amber-400" />
                      <span>Play</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadMovie(movie)}
                      disabled={Boolean(activeDownload)}
                      aria-label={`Download ${movie.title}`}
                      className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-100 text-blue-700 disabled:opacity-60 transition min-w-[34px] min-h-[34px] flex items-center justify-center"
                    >
                      {activeDownload ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => openShare(movie)}
                      aria-label={`Share ${movie.title}`}
                      className="hidden sm:flex p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-100 text-slate-600 hover:text-[#0B1F4D] transition min-w-[34px] min-h-[34px] items-center justify-center"
                    >
                      <Share2 className="w-3.5 h-3.5" />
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
