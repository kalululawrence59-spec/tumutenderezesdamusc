import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { RecommendedMovieCard } from './RecommendedMovieCard';

interface PersonalizedHomeShelfProps {
  onExploreForYou: () => void;
}

export const PersonalizedHomeShelf: React.FC<PersonalizedHomeShelfProps> = ({ onExploreForYou }) => {
  const { recommendationResults } = useMovies();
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

  const topGenre = tasteProfile.topGenres[0]?.genre || 'Choirs & Choral';

  return (
    <section className="py-3 sm:py-4">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex items-end justify-between gap-3 mb-3.5 sm:mb-4">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white truncate">
              Recommended Music
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5 truncate">
              Personalized for your worship · {topGenre}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExploreForYou}
              className="text-xs sm:text-sm font-bold text-amber-400 hover:text-amber-300 transition-colors flex items-center gap-1 whitespace-nowrap py-1.5 px-2.5 rounded-full hover:bg-white/[0.06] cursor-pointer"
            >
              <span>See All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scroll('left')}
                className="p-1.5 rounded-full bg-[#0B1221] hover:bg-blue-700 text-white transition-colors border border-white/10 cursor-pointer"
                aria-label="Scroll left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scroll('right')}
                className="p-1.5 rounded-full bg-[#0B1221] hover:bg-blue-700 text-white transition-colors border border-white/10 cursor-pointer"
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
          className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 scrollbar-none scroll-smooth -mx-3 px-3 sm:mx-0 sm:px-0"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {topPicks.map((item) => (
            <RecommendedMovieCard
              key={item.movie.id}
              item={item}
              layout="shelf"
              queue={topPicks.map((p) => p.movie)}
            />
          ))}
        </div>
      </div>
    </section>
  );
};
