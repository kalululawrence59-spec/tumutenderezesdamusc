import React, { useState } from 'react';
import {
  Heart,
  MessageSquare,
  Play,
  Bookmark,
  Check,
  Plus,
  Star,
  Music
} from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { GenreType } from '../types';
import { ArtworkImage } from './ArtworkImage';

export const CommunityFeed: React.FC = () => {
  const {
    movies,
    recommendations,
    likeRecommendation,
    openPlayer,
    openRecommend,
    isInWatchlist,
    toggleWatchlist
  } = useMovies();

  const [selectedGenreFilter, setSelectedGenreFilter] = useState<GenreType | 'All'>('All');
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [pickMovieOpen, setPickMovieOpen] = useState(false);

  const handleLike = (recId: string) => {
    if (likedIds.has(recId)) return;
    likeRecommendation(recId);
    setLikedIds((prev) => new Set(prev).add(recId));
  };

  const filteredRecs = recommendations.filter((rec) => {
    if (selectedGenreFilter === 'All') return true;
    return rec.genre === selectedGenreFilter;
  });

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/[0.08] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-blue-400 mb-1">
            <MessageSquare className="w-4 h-4 text-amber-400" />
            <span>Community Song Picks</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Listener Reviews &amp; Favorites
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-1">
            Recommendations shared by worshippers across Choirs, Quartets, and Hymns.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setPickMovieOpen(true)}
          className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#050811] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all shadow-md min-h-[44px] self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Recommend a Track</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        {(['All', 'Choirs & Choral', 'Acapella & Quartets', 'Hymns & Vespers', 'Youth & Praise', 'Sermons'] as (GenreType | 'All')[]).map((genre) => (
          <button
            key={genre}
            type="button"
            onClick={() => setSelectedGenreFilter(genre)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 min-h-[40px] ${
              selectedGenreFilter === genre
                ? 'bg-amber-400 text-[#050811] shadow-md shadow-amber-500/15'
                : 'bg-[#0B1221] hover:bg-[#111C34] text-slate-200 border border-white/10'
            }`}
          >
            {genre}
          </button>
        ))}
      </div>

      {/* Recommendations Grid */}
      {filteredRecs.length === 0 ? (
        <div className="text-center py-16 bg-[#0B1221] border border-white/[0.08] rounded-3xl p-8 space-y-3">
          <Music className="w-12 h-12 text-blue-400/70 mx-auto" />
          <h3 className="text-base font-bold text-white">No recommendations in this category yet</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            Be the first to share your favorite Adventist hymn or choir performance with the community.
          </p>
          <button
            type="button"
            onClick={() => setPickMovieOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-amber-400 text-[#050811] text-xs font-extrabold mt-2 shadow-sm min-h-[44px]"
          >
            Write Recommendation
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {filteredRecs.map((rec) => {
            const movie = movies.find((m) => m.id === rec.movieId);
            const inWl = movie ? isInWatchlist(movie.id) : false;
            const isLiked = likedIds.has(rec.id);

            return (
              <div
                key={rec.id}
                className="bg-[#0B1221] border border-white/[0.08] hover:border-blue-500/40 rounded-2xl p-4 sm:p-5 flex flex-col justify-between transition-all shadow-lg shadow-black/30"
              >
                <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-white/[0.06]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {rec.userAvatar ? (
                      <img
                        src={rec.userAvatar}
                        alt={rec.userName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover ring-1 ring-white/15 shrink-0"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-blue-700 text-amber-300 flex items-center justify-center text-xs font-bold shrink-0">
                        {rec.userName.charAt(0)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-white truncate">{rec.userName}</h4>
                      <p className="text-[11px] text-slate-400">
                        {new Date(rec.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-white text-xs font-extrabold shrink-0">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span className="tabular-nums">{rec.rating.toFixed(1)}</span>
                  </div>
                </div>

                <div className="py-3.5 flex gap-3 items-center">
                  <ArtworkImage
                    src={movie?.posterUrl || rec.posterUrl}
                    backdropSrc={movie?.backdropUrl}
                    coverStoragePath={movie?.coverStoragePath}
                    alt={rec.movieTitle}
                    className="w-16 h-16 object-cover rounded-xl shrink-0 border border-white/10"
                  />
                  <div className="min-w-0 space-y-1">
                    <span className="text-[11px] font-bold text-blue-400">
                      {rec.genre || movie?.genre}
                    </span>
                    <h3 className="text-sm font-bold text-white truncate">{rec.movieTitle}</h3>
                    <blockquote className="text-xs text-slate-300 italic line-clamp-3 leading-relaxed">
                      &ldquo;{rec.comment}&rdquo;
                    </blockquote>
                  </div>
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => handleLike(rec.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors ${
                      isLiked
                        ? 'text-amber-400 bg-amber-400/10 font-bold'
                        : 'text-slate-400 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-amber-400 text-amber-400' : ''}`} />
                    <span className="tabular-nums">{rec.likesCount}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    {movie && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleWatchlist(movie)}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            inWl
                              ? 'bg-amber-400/15 text-amber-400 border-amber-400/30'
                              : 'bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 border-white/10'
                          }`}
                          title={inWl ? 'Saved in Favorites' : 'Add to Favorites'}
                        >
                          {inWl ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Bookmark className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => openPlayer(movie)}
                          className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#050811] font-extrabold flex items-center gap-1 transition-colors"
                        >
                          <Play className="w-3 h-3 fill-[#050811]" />
                          <span>Play</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pick Song Modal */}
      {pickMovieOpen && (
        <div className="fixed inset-0 z-50 bg-[#050811]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative w-full max-w-md bg-[#0B1221] border border-white/15 rounded-3xl p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-white">Select a song or hymn to recommend</h3>
            <p className="text-xs text-slate-400">Choose from the Tumutendereze SDA Music catalog:</p>

            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {movies.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPickMovieOpen(false);
                    openRecommend(m);
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-[#070B14] hover:bg-[#111C34] border border-white/[0.08] flex items-center gap-3 transition-colors group"
                >
                  <ArtworkImage
                    src={m.posterUrl}
                    backdropSrc={m.backdropUrl}
                    coverStoragePath={m.coverStoragePath}
                    alt={m.title}
                    className="w-10 h-10 object-cover rounded-lg shrink-0"
                  />
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-white group-hover:text-amber-400 transition-colors truncate">
                      {m.title}
                    </h4>
                    <span className="text-[11px] text-slate-400">
                      {m.genre} · {m.releaseYear}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPickMovieOpen(false)}
              className="w-full py-2.5 bg-white/[0.08] hover:bg-white/[0.14] text-white text-xs font-bold rounded-xl min-h-[44px]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
