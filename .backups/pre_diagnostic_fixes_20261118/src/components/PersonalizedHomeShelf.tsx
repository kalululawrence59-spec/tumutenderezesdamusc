import React, { useRef } from 'react';
import { Sparkles, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { RecommendedMovieCard } from './RecommendedMovieCard';

interface PersonalizedHomeShelfProps {
  onExploreForYou: () => void;
}

export const PersonalizedHomeShelf: React.FC<PersonalizedHomeShelfProps> = ({ onExploreForYou }) => {
  const { recommendationResults, watchHistory, watchlist } = useMovies();
  const scrollRef = useRef<HTMLDivElement>(null);

  const { topPicks, tasteProfile } = recommendationResults;

  if (topPicks.length === 0) return null;

  const scroll = (direction: 'left' | 'right') => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current;
      const scrollAmount = clientWidth * 0.75;
      scrollRef.current.scrollTo({
        left: direction === 'left' ? scrollLeft - scrollAmount : scrollLeft + scrollAmount,
        behavior: 'smooth'
      });
    }
  };

  const topGenre = tasteProfile.topGenres[0]?.genre || 'Action';

  return (
    <section className="py-6 sm:py-8 bg-gradient-to-b from-red-950/20 via-transparent to-transparent border-y border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex items-end justify-between mb-4">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-400 mb-0.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Personalized Recommendation Engine</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>Top Picks For You</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                {topGenre} Affinity
              </span>
            </h2>
            <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
              Curated by analyzing your watch history and personalized watchlist
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onExploreForYou}
              className="text-xs font-bold text-emerald-400 hover:text-emerald-300 transition-colors flex items-center gap-1 mr-2"
            >
              <span>Full Taste Profile</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="hidden sm:flex items-center gap-1">
              <button
                onClick={() => scroll('left')}
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white transition-colors border border-white/10"
                aria-label="Scroll left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => scroll('right')}
                className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white transition-colors border border-white/10"
                aria-label="Scroll right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Horizontal Shelf */}
        <div
          ref={scrollRef}
          className="flex gap-4 sm:gap-5 overflow-x-auto pb-4 scrollbar-none scroll-smooth -mx-4 px-4 sm:mx-0 sm:px-0"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {topPicks.map((item) => (
            <RecommendedMovieCard key={item.movie.id} item={item} layout="shelf" />
          ))}
        </div>

      </div>
    </section>
  );
};
