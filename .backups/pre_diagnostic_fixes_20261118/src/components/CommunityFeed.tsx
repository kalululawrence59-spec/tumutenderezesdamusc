import React, { useState } from 'react';
import { 
  Heart, 
  MessageSquare, 
  Play, 
  Bookmark, 
  Check, 
  Plus, 
  Star, 
  Share2, 
  Music,
  Filter
} from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { Movie, GenreType } from '../types';

export const CommunityFeed: React.FC = () => {
  const { 
    movies, 
    recommendations, 
    likeRecommendation, 
    openPlayer, 
    openShare, 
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
    setLikedIds(prev => new Set(prev).add(recId));
  };

  const filteredRecs = recommendations.filter(rec => {
    if (selectedGenreFilter === 'All') return true;
    return rec.genre === selectedGenreFilter;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400 mb-1">
            <MessageSquare className="w-4 h-4" />
            <span>Community Sacred Song Picks</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
            Listener Reviews & Sacred Picks
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 mt-1">
            Real reviews and recommendations posted by listeners across Choirs, Quartets, and Hymns.
          </p>
        </div>

        {/* Action button: Write a Recommendation */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setPickMovieOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs sm:text-sm font-bold flex items-center gap-2 transition-all shadow-lg shadow-amber-950/40"
          >
            <Plus className="w-4 h-4" />
            <span>Recommend a Track</span>
          </button>
        </div>
      </div>

      {/* Genre Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {(['All', 'Choirs & Choral', 'Acapella & Quartets', 'Hymns & Vespers', 'Youth & Praise'] as (GenreType | 'All')[]).map((genre) => (
          <button
            key={genre}
            onClick={() => setSelectedGenreFilter(genre)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all shrink-0 ${
              selectedGenreFilter === genre
                ? 'bg-amber-500 text-black font-bold shadow-md shadow-amber-950/40'
                : 'bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border border-white/5'
            }`}
          >
            {genre}
          </button>
        ))}
      </div>

      {/* Recommendations Feed Grid */}
      {filteredRecs.length === 0 ? (
        <div className="text-center py-16 bg-[#121824]/50 border border-white/5 rounded-3xl p-8 space-y-3">
          <Music className="w-12 h-12 text-zinc-600 mx-auto" />
          <h3 className="text-base font-bold text-white">No recommendations in this category yet</h3>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto">
            Be the first to share your thoughts on a sacred song or hymn with the community!
          </p>
          <button
            onClick={() => setPickMovieOpen(true)}
            className="px-4 py-2 rounded-xl bg-amber-500 text-black text-xs font-bold mt-2 shadow"
          >
            Write Recommendation
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredRecs.map((rec) => {
            const movie = movies.find(m => m.id === rec.movieId);
            const inWl = movie ? isInWatchlist(movie.id) : false;
            const isLiked = likedIds.has(rec.id);

            return (
              <div 
                key={rec.id}
                className="bg-[#121824] border border-white/10 rounded-2xl p-5 flex flex-col justify-between hover:border-red-500/30 transition-all shadow-xl group"
              >
                {/* Reviewer Header */}
                <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={rec.userAvatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${rec.userId}`}
                      alt={rec.userName}
                      className="w-8 h-8 rounded-full object-cover ring-1 ring-white/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-white truncate">{rec.userName}</h4>
                      <p className="text-[10px] text-zinc-400">
                        {new Date(rec.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded-md border border-amber-500/20 text-xs font-bold shrink-0">
                    <Star className="w-3 h-3 fill-amber-400" />
                    <span>{rec.rating.toFixed(1)}/10</span>
                  </div>
                </div>

                {/* Movie Preview Card */}
                <div className="py-4 flex gap-3.5 items-center">
                  <img
                    src={rec.posterUrl || movie?.posterUrl}
                    alt={rec.movieTitle}
                    className="w-16 h-24 object-cover rounded-xl shrink-0 border border-white/10 shadow"
                  />
                  <div className="min-w-0 space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
                      {rec.genre || movie?.genre}
                    </span>
                    <h3 className="text-sm font-bold text-white truncate">{rec.movieTitle}</h3>
                    <blockquote className="text-xs text-zinc-300 italic line-clamp-3 leading-relaxed">
                      "{rec.comment}"
                    </blockquote>
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="pt-4 border-t border-white/5 flex items-center justify-between text-xs">
                  {/* Like Button */}
                  <button
                    onClick={() => handleLike(rec.id)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg transition-colors ${
                      isLiked 
                        ? 'text-red-400 bg-red-500/10 font-bold' 
                        : 'text-zinc-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-red-400 text-red-400' : ''}`} />
                    <span>{rec.likesCount}</span>
                  </button>

                  {/* Play & Watchlist Shortcuts */}
                  <div className="flex items-center gap-2">
                    {movie && (
                      <>
                        <button
                          onClick={() => toggleWatchlist(movie)}
                          className={`p-1.5 rounded-lg border transition-colors ${
                            inWl 
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30' 
                              : 'bg-white/5 hover:bg-white/10 text-zinc-300 border-white/10'
                          }`}
                          title={inWl ? 'In Worship Playlist' : 'Add to Worship Playlist'}
                        >
                          {inWl ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Bookmark className="w-3.5 h-3.5" />}
                        </button>

                        <button
                          onClick={() => openPlayer(movie)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold flex items-center gap-1 transition-colors"
                        >
                          <Play className="w-3 h-3 fill-black text-black" />
                          <span>Stream</span>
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

      {/* Pick Movie to Recommend Modal */}
      {pickMovieOpen && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="relative w-full max-w-md bg-[#121824] border border-white/10 rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-bold text-white">Select a song or hymn to recommend</h3>
            <p className="text-xs text-zinc-400">Choose from the TUMUTENDEREZE SDA MUSIC sacred catalog:</p>
            
            <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
              {movies.map(m => (
                <button
                  key={m.id}
                  onClick={() => {
                    setPickMovieOpen(false);
                    openRecommend(m);
                  }}
                  className="w-full text-left p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 flex items-center gap-3 transition-colors group"
                >
                  <img
                    src={m.posterUrl}
                    alt={m.title}
                    className="w-10 h-14 object-cover rounded-lg"
                  />
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-white group-hover:text-red-400 transition-colors truncate">
                      {m.title}
                    </h4>
                    <span className="text-[11px] text-zinc-400">{m.genre} · {m.releaseYear}</span>
                  </div>
                </button>
              ))}
            </div>

            <button
              onClick={() => setPickMovieOpen(false)}
              className="w-full py-2 bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-semibold rounded-xl"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

    </div>
  );
};
