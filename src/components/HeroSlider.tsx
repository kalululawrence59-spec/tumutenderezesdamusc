import React, { useState, useEffect } from 'react';
import {
  Play,
  Plus,
  Check,
  ChevronLeft,
  ChevronRight,
  Music,
  Disc
} from 'lucide-react';
import { Movie } from '../types';
import { useMovies } from '../context/MovieContext';
import { sdaChoirHero, sdaHymnalCover } from '../assets/mediaAssets';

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
      : movies.slice(0, 6);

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

  const primaryMusicQueue =
    movies.filter((m) => m.mediaType === 'audio').length > 0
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

  const artworkCover =
    currentMovie?.posterUrl ||
    currentMovie?.backdropUrl ||
    sdaHymnalCover;

  return (
    <section
      aria-label="Featured SDA Choir Worship Hero"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-5"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="relative w-full min-h-[240px] sm:min-h-[330px] lg:min-h-[390px] rounded-2xl sm:rounded-3xl overflow-hidden bg-[#091124] border border-white/[0.1] shadow-2xl shadow-black/70 select-none group">
        {/* SDA Choir Photography Background */}
        <img
          src={DEFAULT_HERO_PHOTO}
          alt="Seventh-day Adventist choir singing in worship"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01]"
        />

        {/* Dynamic Featured Track Backdrop */}
        {heroPhoto && heroPhoto !== DEFAULT_HERO_PHOTO && (
          <img
            src={heroPhoto}
            alt={currentMovie?.title || 'Featured SDA Worship'}
            referrerPolicy="no-referrer"
            onError={(e) => {
              (e.currentTarget as HTMLImageElement).style.display = 'none';
            }}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-50 transition-opacity duration-700"
          />
        )}

        {/* Measured Midnight Black & Royal Blue Contrast Scrim */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#050811] via-[#081229]/85 to-[#0B1F4D]/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#050811] via-transparent to-[#050811]/35" />

        {/* Content Split */}
        <div className="relative z-10 h-full min-h-[240px] sm:min-h-[330px] lg:min-h-[390px] p-5 sm:p-8 lg:p-10 flex items-end justify-between gap-6">
          <div className="max-w-xl space-y-2.5 sm:space-y-3.5">
            <p className="text-xs sm:text-sm font-bold text-amber-400 tracking-wide">
              Worship · Praise · Be Inspired
            </p>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold text-white tracking-tight leading-[1.08] text-balance">
              Tumutendereze <span className="text-amber-400">SDA Music</span>
            </h1>

            <p className="text-xs sm:text-sm text-slate-200 line-clamp-2 max-w-lg leading-relaxed">
              {currentMovie
                ? `${currentMovie.title}${currentMovie.artistOrChoir ? ` — ${currentMovie.artistOrChoir}` : ''} · ${currentMovie.genre}`
                : 'Stream sacred Seventh-day Adventist choir anthems, acapella quartets, and timeless hymns.'}
            </p>

            {/* Primary Golden Yellow CTA + Quick Favorite */}
            <div className="flex items-center flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={handlePlayMusic}
                className="px-5 py-2.5 rounded-full bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-[#050811] text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all shadow-lg shadow-amber-500/20 min-h-[44px] whitespace-nowrap cursor-pointer"
              >
                <Play className="w-4 h-4 fill-[#050811] text-[#050811]" />
                <span>Play Music</span>
              </button>

              {currentMovie ? (
                <button
                  type="button"
                  onClick={() => toggleWatchlist(currentMovie)}
                  className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all min-h-[44px] whitespace-nowrap cursor-pointer ${
                    inWatchlist
                      ? 'bg-blue-700 text-white border border-blue-500/60'
                      : 'bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-md'
                  }`}
                >
                  {inWatchlist ? (
                    <>
                      <Check className="w-4 h-4 text-amber-400" />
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
                    className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all min-h-[44px] whitespace-nowrap cursor-pointer"
                  >
                    <Music className="w-4 h-4 text-amber-400" />
                    <span>Browse Music</span>
                  </button>
                )
              )}
            </div>
          </div>

          {/* Desktop Featured Album Cover Spotlight */}
          {currentMovie && (
            <button
              type="button"
              onClick={handlePlayMusic}
              className="hidden lg:flex flex-col items-end gap-2.5 shrink-0 group/cover cursor-pointer focus:outline-none"
              title={`Play ${currentMovie.title}`}
            >
              <div className="relative w-44 h-44 rounded-2xl overflow-hidden border border-white/15 shadow-2xl shadow-black/80 bg-[#0B1221]">
                <img
                  src={artworkCover}
                  alt={currentMovie.title}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src = sdaHymnalCover;
                  }}
                  className="w-full h-full object-cover group-hover/cover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/35 opacity-0 group-hover/cover:opacity-100 flex items-center justify-center transition-opacity">
                  <span className="w-12 h-12 rounded-full bg-amber-400 text-[#050811] flex items-center justify-center shadow-xl">
                    <Play className="w-5 h-5 fill-[#050811] translate-x-0.5" />
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-300 max-w-[176px]">
                <Disc className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="truncate font-semibold">{currentMovie.title}</span>
              </div>
            </button>
          )}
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
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#050811]/75 hover:bg-blue-700 border border-white/15 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentIndex((prev) => (prev + 1) % featuredMovies.length)}
              aria-label="Next Featured Track"
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-[#050811]/75 hover:bg-blue-700 border border-white/15 text-white items-center justify-center opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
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
                className={`transition-all duration-200 rounded-full cursor-pointer ${
                  idx === currentIndex
                    ? 'w-6 h-2 bg-amber-400'
                    : 'w-2 h-2 bg-white/35 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
