import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Movie } from '../types';
import { MovieCard } from './MovieCard';

interface MovieSectionProps {
  title: string;
  subtitle?: string;
  movies: Movie[];
  layout?: 'shelf' | 'grid';
  variant?: 'music' | 'video';
  viewAllLabel?: string;
  onViewAll?: () => void;
}

export const MovieSection: React.FC<MovieSectionProps> = ({
  title,
  subtitle,
  movies,
  layout = 'shelf',
  variant,
  viewAllLabel = 'See All',
  onViewAll
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);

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

  if (movies.length === 0) return null;

  const gridClass =
    variant === 'video'
      ? 'grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5'
      : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5';

  return (
    <section className="py-3 sm:py-4">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex items-end justify-between gap-3 mb-3.5 sm:mb-4">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5 line-clamp-1">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className="text-xs sm:text-sm font-bold text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap py-1.5 px-2.5 rounded-full hover:bg-white/[0.06] cursor-pointer"
              >
                {viewAllLabel} →
              </button>
            )}

            {layout === 'shelf' && movies.length > 3 && (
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
            )}
          </div>
        </div>

        {/* Content View */}
        {layout === 'shelf' ? (
          <div
            ref={scrollRef}
            className="flex gap-3 sm:gap-4 overflow-x-auto pb-2 scrollbar-none scroll-smooth -mx-3 px-3 sm:mx-0 sm:px-0"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {movies.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                layout="shelf"
                variant={variant}
                queue={movies}
                queueLabel={title}
              />
            ))}
          </div>
        ) : (
          <div className={gridClass}>
            {movies.map((movie) => (
              <MovieCard
                key={movie.id}
                movie={movie}
                layout="grid"
                variant={variant}
                queue={movies}
                queueLabel={title}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
