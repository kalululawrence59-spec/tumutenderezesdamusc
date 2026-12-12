import React, { useState } from 'react';
import {
  Sparkles,
  History,
  Bookmark,
  Check,
  Play,
  Trash2,
  RotateCcw,
  SlidersHorizontal,
  TrendingUp,
  Zap
} from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { RecommendedMovieCard } from './RecommendedMovieCard';
import { GenreType } from '../types';
import { ArtworkImage } from './ArtworkImage';

interface ForYouSectionProps {
  embedded?: boolean;
}

export const ForYouSection: React.FC<ForYouSectionProps> = ({ embedded = false }) => {
  const {
    movies,
    recommendationResults,
    watchHistory,
    watchlist,
    removeFromWatchHistory,
    clearWatchHistory,
    openPlayer,
    manualFavoriteGenres,
    setManualFavoriteGenres
  } = useMovies();

  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [showTuneModal, setShowTuneModal] = useState(false);

  const { topPicks, becauseYouWatched, becauseOfWatchlist, continueWatching, tasteProfile } = recommendationResults;

  const toggleGenreFilter = (genre: GenreType) => {
    if (manualFavoriteGenres.includes(genre)) {
      setManualFavoriteGenres(manualFavoriteGenres.filter((g) => g !== genre));
    } else {
      setManualFavoriteGenres([...manualFavoriteGenres, genre]);
    }
  };

  return (
    <div className={`space-y-6 ${embedded ? 'py-4' : 'max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 min-h-[75vh]'}`}>
      {/* Top Header & Taste Profile Overview */}
      <div className="bg-gradient-to-br from-[#0B1F4D] via-[#10265E] to-[#08132E] border border-white/10 text-white rounded-3xl p-5 sm:p-7 space-y-5 shadow-xl shadow-black/40">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-amber-400 mb-1">
              <Sparkles className="w-4 h-4" />
              <span>Personalized Worship Curation</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {embedded ? 'Recommended For You' : 'For You: Personalized Music'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Based on your <span className="text-white font-bold tabular-nums">{watchHistory.length} played tracks</span> and{' '}
              <span className="text-white font-bold tabular-nums">{watchlist.length} saved favorites</span>.
            </p>
          </div>

          <div className="flex items-center flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowTuneModal(true)}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#050811] text-xs font-extrabold flex items-center gap-1.5 transition-colors min-h-[40px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Tune Taste</span>
            </button>

            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15 flex items-center gap-1.5 transition-colors min-h-[40px]"
            >
              <History className="w-3.5 h-3.5 text-amber-400" />
              <span>History ({watchHistory.length})</span>
            </button>
          </div>
        </div>

        {/* Genre Affinity Breakdown */}
        <div className="pt-3 border-t border-white/10 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
            <span className="flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
              <span>Your Top Genres</span>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {tasteProfile.topGenres.slice(0, 4).map((item) => (
              <div
                key={item.genre}
                className="p-3 bg-[#050811]/45 rounded-xl border border-white/10 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white truncate">{item.genre}</span>
                  <span className="font-mono text-amber-400 font-bold tabular-nums">{item.percentage}%</span>
                </div>
                <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-amber-400 rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(8, item.percentage)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Continue Watching / Listening */}
      {continueWatching.length > 0 && (
        <section className="space-y-3">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-blue-400" />
              <span>Continue Listening &amp; Watching</span>
            </h2>
            <p className="text-xs text-slate-400">Pick up right where you paused</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {continueWatching.map(({ movie, progressPercentage }) => (
              <div
                key={movie.id}
                onClick={() => openPlayer(movie)}
                className="group bg-[#0B1221] hover:bg-[#111C34] border border-white/[0.08] hover:border-blue-500/40 rounded-2xl p-3 flex gap-3 items-center transition-all shadow-md cursor-pointer"
              >
                <div className="relative w-20 aspect-video rounded-xl overflow-hidden bg-[#070B14] shrink-0">
                  <ArtworkImage
                    src={movie.posterUrl}
                    backdropSrc={movie.backdropUrl}
                    coverStoragePath={movie.coverStoragePath}
                    alt={movie.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-[#050811]/40 flex items-center justify-center">
                    <span className="p-1.5 rounded-full bg-amber-400 text-[#050811] shadow">
                      <Play className="w-3 h-3 fill-[#050811] ml-0.5" />
                    </span>
                  </div>
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-amber-400 transition-colors">
                    {movie.title}
                  </h4>
                  <p className="text-[11px] text-slate-400 tabular-nums">
                    {movie.genre} · {progressPercentage}% complete
                  </p>
                  <div className="w-full bg-white/10 h-1.5 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-amber-400 rounded-full"
                      style={{ width: `${progressPercentage}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Top Picks For You */}
      <section className="space-y-3">
        <div>
          <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
            <Zap className="w-5 h-5 text-amber-400" />
            <span>Top Picks For You</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-400">
            Matched to your favorite choirs, quartets, and hymns
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5">
          {topPicks.map((item) => (
            <RecommendedMovieCard key={item.movie.id} item={item} layout="grid" />
          ))}
        </div>
      </section>

      {/* Because You Played */}
      {becauseYouWatched && becauseYouWatched.recommendations.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-white/[0.08]">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white">
              Because You Played <span className="text-amber-400">&ldquo;{becauseYouWatched.sourceMovie.title}&rdquo;</span>
            </h2>
            <p className="text-xs text-slate-400">Tracks sharing similar choral harmony</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5">
            {becauseYouWatched.recommendations.map((item) => (
              <RecommendedMovieCard key={item.movie.id} item={item} layout="grid" />
            ))}
          </div>
        </section>
      )}

      {/* Because of Your Favorites */}
      {becauseOfWatchlist && becauseOfWatchlist.recommendations.length > 0 && (
        <section className="space-y-3 pt-4 border-t border-white/[0.08]">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-white flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-blue-400" />
              <span>Inspired by &ldquo;{becauseOfWatchlist.sourceMovie.title}&rdquo;</span>
            </h2>
            <p className="text-xs text-slate-400">Recommendations aligned with your saved favorites</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5">
            {becauseOfWatchlist.recommendations.map((item) => (
              <RecommendedMovieCard key={item.movie.id} item={item} layout="grid" />
            ))}
          </div>
        </section>
      )}

      {/* Taste Tuning Modal */}
      {showTuneModal && (
        <div className="fixed inset-0 z-50 bg-[#050811]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0B1221] border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl">
            <div>
              <h3 className="text-lg font-extrabold text-white">Tune Recommendations</h3>
              <p className="text-xs text-slate-400 mt-1">
                Select your favorite sacred genres to personalize suggestions:
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {(['Choirs & Choral', 'Acapella & Quartets', 'Hymns & Vespers', 'Youth & Praise', 'Instrumental Worship', 'Sermon Melodies', 'Sermons'] as GenreType[]).map((g) => {
                const isSelected = manualFavoriteGenres.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGenreFilter(g)}
                    className={`p-3 rounded-xl text-xs font-bold border transition-all flex items-center justify-between cursor-pointer min-h-[44px] ${
                      isSelected
                        ? 'bg-blue-600/25 text-white border-amber-400/70'
                        : 'bg-[#070B14] hover:bg-white/[0.06] text-slate-300 border-white/10'
                    }`}
                  >
                    <span className="truncate">{g}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowTuneModal(false)}
                className="px-5 py-2.5 bg-amber-400 hover:bg-amber-300 rounded-xl text-xs font-extrabold text-[#050811] shadow-sm min-h-[44px]"
              >
                Apply Preferences
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Watch History Management Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-[#050811]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0B1221] border border-white/15 rounded-3xl p-6 max-w-lg w-full space-y-4 max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-white">Listening History</h3>
                <p className="text-xs text-slate-400">Tracks used for your personalized recommendations</p>
              </div>
              {watchHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (window.confirm('Clear all listening history?')) {
                      clearWatchHistory();
                    }
                  }}
                  className="text-xs text-red-400 hover:text-red-300 font-bold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {watchHistory.length === 0 ? (
                <div className="text-center py-10 text-xs text-slate-400">
                  No listening history recorded yet. Play any song or hymn to start!
                </div>
              ) : (
                watchHistory.map((item) => {
                  const liveTrack = movies.find((m) => m.id === item.movieId);
                  return (
                    <div
                      key={item.id}
                      onClick={() => {
                        if (liveTrack) {
                          setShowHistoryModal(false);
                          openPlayer(liveTrack);
                        }
                      }}
                      className={`p-2.5 rounded-xl bg-[#070B14] border border-white/[0.08] flex items-center justify-between gap-3 ${
                        liveTrack ? 'hover:bg-[#0D162B] cursor-pointer transition-colors' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ArtworkImage
                          src={liveTrack?.posterUrl || item.posterUrl}
                          backdropSrc={liveTrack?.backdropUrl}
                          coverStoragePath={liveTrack?.coverStoragePath}
                          alt={liveTrack?.title || item.movieTitle}
                          className="w-10 h-10 object-cover rounded-lg shrink-0 border border-white/10"
                        />
                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-white truncate">{liveTrack?.title || item.movieTitle}</h4>
                          <p className="text-[11px] text-slate-400">
                            {liveTrack?.artistOrChoir || item.genre} · {new Date(item.watchedAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeFromWatchHistory(item.id);
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                        title="Remove from history"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowHistoryModal(false)}
              className="w-full py-2.5 bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-bold rounded-xl min-h-[44px]"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
