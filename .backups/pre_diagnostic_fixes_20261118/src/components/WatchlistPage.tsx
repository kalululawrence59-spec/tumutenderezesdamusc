import React, { useState } from 'react';
import { 
  Bookmark, 
  Trash2, 
  Play, 
  Share2, 
  Star, 
  Music, 
  Sparkles,
  ArrowRight,
  BookOpen,
  Download,
  RefreshCw
} from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { useAuth } from '../context/AuthContext';
import { GenreType, Movie } from '../types';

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

  // Match watchlist items with full track data
  const watchlistMovies = watchlist
    .map(item => movies.find(m => m.id === item.movieId))
    .filter((m): m is Movie => !!m)
    .filter(matchesWatchlistGenre);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 min-h-[70vh]">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">
            <Bookmark className="w-4 h-4" />
            <span>Personalized Sacred Queue</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            My Worship Playlist
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            {userProfile ? `Saved sacred melodies for ${userProfile.displayName}` : 'Saved hymns and choir anthems in your personal browser queue'}
          </p>
        </div>

        {/* Total Count */}
        <div className="flex items-center gap-2">
          <span className="px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-xs font-semibold text-zinc-300">
            {watchlist.length} {watchlist.length === 1 ? 'Track' : 'Tracks'} Saved
          </span>
        </div>
      </div>

      {/* Genre Filter Bar */}
      {watchlist.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          {categories.map((genre) => (
            <button
              key={genre}
              onClick={() => setFilterGenre(genre)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                filterGenre === genre
                  ? 'bg-amber-500 text-black font-bold shadow-md shadow-amber-950/40'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/5'
              }`}
            >
              {genre}
            </button>
          ))}
        </div>
      )}

      {/* Empty State */}
      {watchlist.length === 0 ? (
        <div className="text-center py-20 bg-[#0F172A]/40 border border-white/5 rounded-3xl p-8 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center mx-auto text-amber-400">
            <Bookmark className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">Your Worship Playlist is empty</h3>
            <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
              Explore uplifting SDA choirs, four-part acapella quartets, and church hymnal classics. Tap "Add to Playlist" on any song to build your Sabbath devotion queue.
            </p>
          </div>
          <div className="pt-2">
            <button
              onClick={onBrowse}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-all shadow-lg shadow-amber-950/40"
            >
              <span>Explore Adventist Songs</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {watchlistMovies.map((movie) => {
            const activeDownload = downloadTasks.find((t) => t.movieId === movie.id && t.status === 'downloading');
            return (
              <div 
                key={movie.id}
                className="group relative flex flex-col bg-[#0F172A] rounded-2xl overflow-hidden border border-white/10 hover:border-amber-500/40 transition-all shadow-lg"
              >
                {/* Cover */}
                <div
                  onClick={() => openPlayer(movie, watchlistMovies, 'My Worship Playlist')}
                  className="relative aspect-square w-full overflow-hidden bg-black cursor-pointer"
                >
                  <img
                    src={movie.posterUrl}
                    alt={movie.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />

                  <div className="hidden sm:flex absolute inset-0 bg-gradient-to-t from-[#080C14] via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex-col justify-between p-3">
                    <div className="flex justify-end">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWatchlist(movie);
                        }}
                        className="p-1.5 rounded-full bg-red-600/80 hover:bg-red-600 text-white transition-colors"
                        title="Remove from Playlist"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="flex justify-center my-auto">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openPlayer(movie, watchlistMovies, 'My Worship Playlist');
                        }}
                        className="w-12 h-12 rounded-full bg-amber-500 text-black flex items-center justify-center shadow-xl hover:scale-110 active:scale-95 transition-all"
                      >
                        <Play className="w-5 h-5 fill-black text-black ml-0.5" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/15">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetail(movie);
                        }}
                        className="text-xs text-white hover:text-amber-400 font-semibold"
                      >
                        Lyrics & Info
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openShare(movie);
                        }}
                        className="p-1 text-zinc-300 hover:text-white"
                        title="Share Track"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="absolute top-2 left-2 z-10 flex items-center gap-1 bg-black/70 backdrop-blur-md px-2 py-0.5 rounded-md text-[10px] font-bold text-amber-400 border border-white/10">
                    <Star className="w-3 h-3 fill-amber-400" />
                    <span>{movie.rating.toFixed(1)}</span>
                  </div>
                </div>

                {/* Title & Metadata */}
                <div className="p-3 space-y-1.5 flex-1 flex flex-col justify-between">
                  <div className="space-y-1">
                    <h4 
                      onClick={() => openDetail(movie)}
                      className="text-xs sm:text-sm font-semibold text-white truncate cursor-pointer hover:text-amber-400"
                      title={movie.title}
                    >
                      {movie.title}
                    </h4>
                    <p className="text-[11px] text-amber-300/80 font-medium truncate">
                      {movie.artistOrChoir || 'SDA Choir'}
                    </p>
                    <div className="flex items-center gap-1.5 text-[10px] text-zinc-400">
                      <span className="text-amber-400 font-medium truncate max-w-[80px]">{movie.genre}</span>
                      <span>·</span>
                      <span>{movie.durationMinutes}m</span>
                    </div>
                  </div>

                  {/* Mobile & Desktop Quick Action Buttons */}
                  <div className="flex items-center gap-1.5 pt-1.5">
                    <button
                      type="button"
                      onClick={() => openPlayer(movie, watchlistMovies, 'My Worship Playlist')}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-[11px] font-black flex items-center justify-center gap-1 transition"
                    >
                      <Play className="w-3 h-3 fill-black" />
                      <span>Play</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadMovie(movie)}
                      disabled={Boolean(activeDownload)}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-75 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition"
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
          })}
        </div>
      )}

    </div>
  );
};
