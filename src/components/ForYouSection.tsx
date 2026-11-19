import React, { useState } from 'react';
import { 
  Sparkles, 
  Flame, 
  History, 
  Bookmark, 
  Check, 
  Play, 
  Trash2, 
  RotateCcw, 
  SlidersHorizontal,
  ChevronRight,
  TrendingUp,
  Music,
  Zap
} from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { useAuth } from '../context/AuthContext';
import { RecommendedMovieCard } from './RecommendedMovieCard';
import { MovieCard } from './MovieCard';
import { GenreType } from '../types';

interface ForYouSectionProps {
  embedded?: boolean;
}

export const ForYouSection: React.FC<ForYouSectionProps> = ({ embedded = false }) => {
  const { 
    recommendationResults, 
    watchHistory, 
    watchlist, 
    removeFromWatchHistory, 
    clearWatchHistory, 
    openPlayer, 
    manualFavoriteGenres, 
    setManualFavoriteGenres 
  } = useMovies();
  const { userProfile } = useAuth();

  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showTuneModal, setShowTuneModal] = useState(false);

  const { topPicks, becauseYouWatched, becauseOfWatchlist, continueWatching, tasteProfile } = recommendationResults;

  const toggleGenreFilter = (genre: GenreType) => {
    if (manualFavoriteGenres.includes(genre)) {
      setManualFavoriteGenres(manualFavoriteGenres.filter(g => g !== genre));
    } else {
      setManualFavoriteGenres([...manualFavoriteGenres, genre]);
    }
  };

  return (
    <div className={`space-y-8 ${embedded ? 'py-4' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 min-h-[75vh]'}`}>
      
      {/* Top Header & Taste Profile Overview */}
      <div className="bg-gradient-to-r from-red-950/40 via-[#121824] to-indigo-950/30 border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-400 mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Algorithmic Curation Engine</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2">
              <span>{embedded ? 'Recommended For You' : 'For You: Personalized Recommendations'}</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Live AI Curation
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-2xl leading-relaxed">
              Analyzed from your <span className="text-white font-semibold">{watchHistory.length} streamed tracks</span> and <span className="text-white font-semibold">{watchlist.length} saved playlist entries</span> across SDA Choirs, Acapella Quartets, and Hymns.
            </p>
          </div>

          {/* Quick Engine Tuning Actions */}
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setShowTuneModal(true)}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200 border border-white/10 flex items-center gap-2 transition-colors"
              title="Tune Genre Preferences"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              <span>Tune Taste</span>
            </button>

            <button
              onClick={() => setShowHistoryModal(true)}
              className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200 border border-white/10 flex items-center gap-2 transition-colors"
              title="Manage Watch History"
            >
              <History className="w-3.5 h-3.5 text-amber-400" />
              <span>Listening History ({watchHistory.length})</span>
            </button>
          </div>
        </div>

        {/* Dynamic Taste Breakdown Bars */}
        <div className="pt-2 border-t border-white/10 space-y-3">
          <div className="flex items-center justify-between text-xs font-semibold text-zinc-400">
            <span className="flex items-center gap-1.5 text-zinc-300">
              <TrendingUp className="w-3.5 h-3.5 text-red-400" />
              Your Genre Affinity Distribution
            </span>
            <span className="text-[11px] text-zinc-500">Auto-calibrated per stream session</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {tasteProfile.topGenres.slice(0, 4).map(item => (
              <div 
                key={item.genre} 
                className="p-3 bg-black/40 rounded-xl border border-white/5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">{item.genre}</span>
                  <span className="font-mono text-red-400 font-bold">{item.percentage}%</span>
                </div>
                <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-gradient-to-r from-red-600 to-amber-500 rounded-full transition-all duration-500" 
                    style={{ width: `${Math.max(8, item.percentage)}%` }} 
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* JUMP BACK IN / CONTINUE WATCHING SHELF */}
      {continueWatching.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
                <RotateCcw className="w-4 h-4 text-amber-400" />
                <span>Jump Back In (Continue Watching)</span>
              </h2>
              <p className="text-xs text-zinc-400">Resume right where you left off</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {continueWatching.map(({ movie, progressPercentage, progressSeconds }) => (
              <div
                key={movie.id}
                className="group relative bg-[#121824] border border-white/10 hover:border-red-500/40 rounded-2xl p-3.5 flex gap-3.5 items-center transition-all shadow-lg"
              >
                <div className="relative w-20 aspect-video rounded-lg overflow-hidden bg-black shrink-0 border border-white/10">
                  <img
                    src={movie.backdropUrl || movie.posterUrl}
                    alt={movie.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <button
                      onClick={() => openPlayer(movie)}
                      className="p-1.5 rounded-full bg-red-600 text-white shadow"
                    >
                      <Play className="w-3 h-3 fill-white ml-0.5" />
                    </button>
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-red-400 transition-colors">
                    {movie.title}
                  </h4>
                  <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                    <span>{movie.genre}</span>
                    <span>·</span>
                    <span>{progressPercentage}% watched</span>
                  </div>
                  
                  {/* Progress bar */}
                  <div className="w-full bg-white/10 h-1 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-red-600 rounded-full" 
                      style={{ width: `${progressPercentage}%` }} 
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* TOP PICKS FOR YOU */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Zap className="w-5 h-5 text-emerald-400" />
              <span>Highest Taste Match (% Confidence)</span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400">
              Hand-ranked algorithms matching your favorite choirs, quartets, and sacred themes
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
          {topPicks.map((item) => (
            <RecommendedMovieCard key={item.movie.id} item={item} layout="grid" />
          ))}
        </div>
      </section>

      {/* BECAUSE YOU WATCHED SHELF */}
      {becauseYouWatched && becauseYouWatched.recommendations.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-white/10">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              <span>Because You Watched</span>
              <span className="text-red-400 underline decoration-red-500/40 underline-offset-4">
                "{becauseYouWatched.sourceMovie.title}"
              </span>
            </h2>
            <p className="text-xs text-zinc-400">
              Sacred tracks sharing similar choral harmonies and spiritual uplifting
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {becauseYouWatched.recommendations.map((item) => (
              <RecommendedMovieCard key={item.movie.id} item={item} layout="grid" />
            ))}
          </div>
        </section>
      )}

      {/* BECAUSE OF YOUR WATCHLIST SHELF */}
      {becauseOfWatchlist && becauseOfWatchlist.recommendations.length > 0 && (
        <section className="space-y-4 pt-4 border-t border-white/10">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-white flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-red-400" />
              <span>Inspired by Your Watchlist Selection</span>
              <span className="text-zinc-400 text-sm font-normal">
                ("{becauseOfWatchlist.sourceMovie.title}")
              </span>
            </h2>
            <p className="text-xs text-zinc-400">
              Recommendations aligned with sacred tracks queued in your worship playlist
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {becauseOfWatchlist.recommendations.map((item) => (
              <RecommendedMovieCard key={item.movie.id} item={item} layout="grid" />
            ))}
          </div>
        </section>
      )}

      {/* TASTE TUNING MODAL */}
      {showTuneModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-white/10 rounded-3xl p-6 max-w-md w-full space-y-5">
            <div>
              <h3 className="text-lg font-bold text-white">Tune Recommendation Engine</h3>
              <p className="text-xs text-zinc-400">
                Select your preferred genres to heavily weight suggestions towards your current mood:
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(['Choirs & Choral', 'Acapella & Quartets', 'Hymns & Vespers', 'Youth & Praise', 'Instrumental Worship', 'Sermon Melodies'] as GenreType[]).map((g) => {
                const isSelected = manualFavoriteGenres.includes(g);
                return (
                  <button
                    key={g}
                    onClick={() => toggleGenreFilter(g)}
                    className={`p-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-amber-500 text-black border-amber-400 shadow-lg shadow-amber-950/40'
                        : 'bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10'
                    }`}
                  >
                    <span>{g}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-black" />}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowTuneModal(false)}
                className="px-5 py-2 bg-amber-500 hover:bg-amber-400 rounded-xl text-xs font-bold text-black shadow-lg"
              >
                Apply Preferences
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WATCH HISTORY MANAGEMENT MODAL */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-white/10 rounded-3xl p-6 max-w-lg w-full space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">Your Sacred Listening History</h3>
                <p className="text-xs text-zinc-400">Tracks used to compute your personalized worship recommendations</p>
              </div>
              {watchHistory.length > 0 && (
                <button
                  onClick={() => {
                    if (window.confirm('Clear all watch history? This will reset your recommendation weights.')) {
                      clearWatchHistory();
                    }
                  }}
                  className="text-xs text-rose-400 hover:text-rose-300 font-semibold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {watchHistory.length === 0 ? (
                <div className="text-center py-10 text-xs text-zinc-500">
                  No listening history recorded yet. Stream any sacred song or hymn to train the engine!
                </div>
              ) : (
                watchHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.posterUrl && (
                        <img
                          src={item.posterUrl}
                          alt={item.movieTitle}
                          className="w-8 h-12 object-cover rounded-md shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-white truncate">{item.movieTitle}</h4>
                        <p className="text-[10px] text-zinc-400">
                          {item.genre} · {new Date(item.watchedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => removeFromWatchHistory(item.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      title="Remove from history"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <button
              onClick={() => setShowHistoryModal(false)}
              className="w-full py-2.5 bg-white/10 hover:bg-white/15 text-white text-xs font-semibold rounded-xl"
            >
              Close
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
