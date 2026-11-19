import React, { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Movie } from '../types';
import { MovieCard } from './MovieCard';

interface MovieSectionProps {
  title: string;
  subtitle?: string;
  movies: Movie[];
  layout?: 'shelf' | 'grid';
  onViewAll?: () => void;
}

export const MovieSection: React.FC<MovieSectionProps> = ({
  title,
  subtitle,
  movies,
  layout = 'shelf',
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

  return (
    <section className="py-6 sm:py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex items-end justify-between mb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>{title}</span>
              <span className="text-xs font-normal text-zinc-500">({movies.length})</span>
            </h2>
            {subtitle && (
              <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            {onViewAll && (
              <button
                onClick={onViewAll}
                className="text-xs font-semibold text-amber-400 hover:text-amber-300 transition-colors mr-2"
              >
                Explore All →
              </button>
            )}

            {layout === 'shelf' && movies.length > 3 && (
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
            )}
          </div>
        </div>

        {/* Content View */}
        {layout === 'shelf' ? (
          <div
            ref={scrollRef}
            className="flex gap-4 sm:gap-5 overflow-x-auto pb-4 scrollbar-none scroll-smooth -mx-4 px-4 sm:mx-0 sm:px-0"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {movies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} layout="shelf" queue={movies} queueLabel={title} />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 lg:gap-6">
            {movies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} layout="grid" queue={movies} queueLabel={title} />
            ))}
          </div>
        )}

      </div>
    </section>
  );
};
