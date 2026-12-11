import React, { useState, useEffect } from 'react';
import {
  Play,
  Plus,
  Check,
  ChevronLeft,
  ChevronRight,
  Music
} from 'lucide-react';
import { Movie } from '../types';
import { useMovies } from '../context/MovieContext';
import { sdaChoirHero } from '../assets/mediaAssets';

interface HeroSliderProps {
  movies: Movie[];
  onBrowseMusic?: () => void;
}

const DEFAULT_HERO_PHOTO = sdaChoirHero;

export const HeroSlider: React.FC<HeroSliderProps> = ({ movies, onBrowseMusic }) => {
  const { openPlayer, isInWatchlist, toggleWatchlist } = useMovies();

  const featuredMovies =
    movies.filter((m) => m.isFeatured).length > 0
      ? movies.filter((m) => m.isFeatured)
      : movies.slice(0, 5);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const currentMovie = featuredMovies[currentIndex] || movies[0] || null;

  useEffect(() => {
    if (isPaused || featuredMovies.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % featuredMovies.length);
    }, 6500);
    return () => clearInterval(interval);
  }, [isPaused, featuredMovies.length]);

  const primaryMusicQueue = movies.filter((m) => m.mediaType === 'audio').length > 0
    ? movies.filter((m) => m.mediaType === 'audio')
    : movies;

  const handlePlayMusic = () => {
    if (currentMovie) {
      openPlayer(currentMovie, primaryMusicQueue, 'Featured Worship');
    } else if (onBrowseMusic) {
      onBrowseMusic();
    }
  };

  const inWatchlist = currentMovie ? isInWatchlist(currentMovie.id) : false;

  const heroPhoto =
    currentMovie?.backdropUrl ||
    currentMovie?.posterUrl ||
    DEFAULT_HERO_PHOTO;

  return (
    <section
      aria-label="Featured SDA Choir Worship Hero"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="relative w-full min-h-[240px] sm:min-h-[320px] lg:min-h-[380px] rounded-2xl sm:rounded-3xl overflow-hidden bg-[#0B1F4D] shadow-lg border border-blue-200/70 select-none group">
        {/* SDA Choir Photography Background */}
        <img
          src={DEFAULT_HERO_PHOTO}
          alt="Seventh-day Adventist choir singing in worship"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />

        {/* If featured song has custom artwork, blend smoothly on desktop/slide */}
        {heroPhoto && heroPhoto !== DEFAULT_HERO_PHOTO && (
          <img
            src={heroPhoto}
            alt={currentMovie?.title || 'Featured SDA Worship'}
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55 transition-opacity duration-700"
          />
        )}

        {/* Measured Deep Navy Scrim for High-Contrast WCAG AA Legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#08163A]/95 via-[#0B1F4D]/80 to-[#0B1F4D]/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#08163A]/95 via-transparent to-[#08163A]/30" />

        {/* Content Overlay */}
        <div className="relative z-10 h-full min-h-[240px] sm:min-h-[320px] lg:min-h-[380px] p-5 sm:p-8 lg:p-10 flex flex-col justify-end">
          <div className="max-w-xl space-y-2.5 sm:space-y-3.5">
            <p className="text-xs sm:text-sm font-bold text-amber-300 tracking-wide">
              Worship · Praise · Be Inspired
            </p>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-[1.1] text-balance">
              Tumutendereze <span className="text-amber-400">SDA Music</span>
            </h1>

            <p className="text-xs sm:text-sm text-blue-100/95 line-clamp-2 max-w-lg leading-relaxed">
              {currentMovie
                ? `Now Featured: ${currentMovie.title}${currentMovie.artistOrChoir ? ` by ${currentMovie.artistOrChoir}` : ''} — sacred choirs, quartets & hymns.`
                : 'Stream uplifting Seventh-day Adventist choir anthems, acapella quartets, and timeless hymns.'}
            </p>

            {/* Primary Golden Yellow CTA + Optional Quick Favorite */}
            <div className="flex items-center flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={handlePlayMusic}
                className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-[#0B1F4D] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all shadow-md min-h-[44px] whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-[#0B1F4D] text-[#0B1F4D]" />
                <span>Play Music</span>
              </button>

              {currentMovie ? (
                <button
                  type="button"
                  onClick={() => toggleWatchlist(currentMovie)}
                  className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all min-h-[44px] whitespace-nowrap cursor-pointer ${
                    inWatchlist
                      ? 'bg-white text-[#0B1F4D]'
                      : 'bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-sm'
                  }`}
                >
                  {inWatchlist ? (
                    <>
                      <Check className="w-4 h-4 text-blue-700" />
                      <span>Favorited</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Save Favorite</span>
                    </>
                  )}
                </button>
              ) : (
                onBrowseMusic && (
                  <button
                    type="button"
                    onClick={onBrowseMusic}
                    className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all min-h-[44px] whitespace-nowrap cursor-pointer"
                  >
                    <Music className="w-4 h-4 text-amber-400" />
                    <span>Browse Music</span>
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        {/* Desktop Carousel Arrows */}
        {featuredMovies.length > 1 && (
          <>
            <button
              type="button"
              onClick={() =>
                setCurrentIndex((prev) => (prev - 1 + featuredMovies.length) % featuredMovies.length)
              }
              aria-label="Previous Featured Track"
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#0B1F4D]/70 hover:bg-[#0B1F4D] border border-white/20 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => (prev + 1) % featuredMovies.length)}
              aria-label="Next Featured Track"
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#0B1F4D]/70 hover:bg-[#0B1F4D] border border-white/20 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Slide Dots */}
        {featuredMovies.length > 1 && (
          <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 z-20 flex items-center gap-1.5">
            {featuredMovies.map((film, idx) => (
              <button
                key={film.id}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                aria-label={`Featured track ${idx + 1}: ${film.title}`}
                className={`transition-all duration-200 rounded-full ${
                  idx === currentIndex
                    ? 'w-6 h-2 bg-amber-400'
                    : 'w-2 h-2 bg-white/40 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
