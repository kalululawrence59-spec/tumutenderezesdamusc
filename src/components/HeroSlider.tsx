import React, { useState, useEffect } from 'react';
import { 
  Play, 
  Plus, 
  Check, 
  Info, 
  Share2, 
  ChevronLeft, 
  ChevronRight, 
  Star, 
  Volume2, 
  VolumeX,
  Sparkles,
  Download,
  RefreshCw
} from 'lucide-react';
import { Movie } from '../types';
import { useMovies } from '../context/MovieContext';

interface HeroSliderProps {
  movies: Movie[];
}

export const HeroSlider: React.FC<HeroSliderProps> = ({ movies }) => {
  const { openPlayer, openDetail, openShare, openRecommend, isInWatchlist, toggleWatchlist, downloadMovie, downloadTasks } = useMovies();
  
  // Filter featured movies or top 5
  const featuredMovies = movies.filter(m => m.isFeatured).length > 0 
    ? movies.filter(m => m.isFeatured) 
    : movies.slice(0, 5);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const currentMovie = featuredMovies[currentIndex] || movies[0];

  // Auto-advance timer
  useEffect(() => {
    if (isPaused || featuredMovies.length <= 1) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % featuredMovies.length);
    }, 6000);
    return () => clearInterval(interval);
  }, [currentIndex, isPaused, featuredMovies.length]);

  if (!currentMovie) return null;

  const inWatchlist = isInWatchlist(currentMovie.id);
  const activeDownload = downloadTasks.find((t) => t.movieId === currentMovie.id && t.status === 'downloading');

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev + 1) % featuredMovies.length);
  };

  const prevSlide = () => {
    setCurrentIndex((prev) => (prev - 1 + featuredMovies.length) % featuredMovies.length);
  };

  return (
    <div 
      className="relative w-full h-[64vh] min-h-[460px] sm:h-[68vh] sm:min-h-[500px] max-h-[680px] bg-[#0B0F17] overflow-hidden select-none group"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      {/* Background Hero Image with Deep Cinematic Gradient Overlays */}
      <div className="absolute inset-0">
        <img
          src={currentMovie.backdropUrl || currentMovie.posterUrl}
          alt={currentMovie.title}
          className="w-full h-full object-cover object-center transform scale-105 transition-all duration-1000 ease-out"
        />
        {/* Left-to-Right shadow for text legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B0F17] via-[#0B0F17]/80 to-transparent w-full md:w-3/4" />
        {/* Bottom fade into movie shelves */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/30 to-transparent" />
        {/* Subtle top vignette */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B0F17]/60 via-transparent to-transparent h-28" />
      </div>

      {/* Content Container */}
      <div className="relative z-10 max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex flex-col justify-end pb-16 md:pb-20">
        <div className="max-w-2xl space-y-4">
          
          {/* Metadata Bar (Zero-Pill clean typography per design constitution) */}
          <div className="flex items-center flex-wrap gap-2 text-xs md:text-sm text-zinc-300 font-medium">
            {currentMovie.artistOrChoir && (
              <>
                <span className="text-amber-400 font-bold tracking-wide">{currentMovie.artistOrChoir}</span>
                <span aria-hidden="true" className="text-zinc-600">·</span>
              </>
            )}
            <span className="text-blue-400 font-semibold">{currentMovie.genre}</span>
            {currentMovie.hymnNumber && (
              <>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="font-mono text-emerald-400 font-bold">{currentMovie.hymnNumber}</span>
              </>
            )}
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span>{currentMovie.durationMinutes} min</span>
            {currentMovie.isSabbathSpecial && (
              <>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="text-amber-300/90 text-xs flex items-center gap-1 font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Sabbath Worship Special
                </span>
              </>
            )}
          </div>

          {/* Title */}
          <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-tight leading-none drop-shadow-md">
            {currentMovie.title}
          </h1>

          {/* Synopsis */}
          <p className="text-sm md:text-base text-zinc-300 line-clamp-3 leading-relaxed drop-shadow max-w-xl font-normal">
            {currentMovie.description}
          </p>

          {/* Featured Soloist / Director */}
          {(currentMovie.cast || currentMovie.director) && (
            <p className="text-xs text-zinc-400">
              <span className="text-zinc-500 font-semibold">Choral Details:</span> {currentMovie.director || currentMovie.cast}
            </p>
          )}

          {/* Interactive Action Buttons */}
          <div className="flex items-center flex-wrap gap-3 pt-2">
            {/* Direct Play Button */}
            <button
              onClick={() => openPlayer(currentMovie)}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 active:scale-95 text-black text-sm md:text-base font-black flex items-center gap-2.5 transition-all shadow-xl shadow-amber-950/50 hover:shadow-amber-900/60"
            >
              <Play className="w-5 h-5 fill-black text-black" />
              <span>Listen / Watch</span>
            </button>

            {/* Personalized Watchlist / Playlist Button */}
            <button
              onClick={() => toggleWatchlist(currentMovie)}
              className={`px-4 py-3 rounded-xl backdrop-blur-md text-sm font-semibold flex items-center gap-2 transition-all active:scale-95 ${
                inWatchlist
                  ? 'bg-amber-500/20 border border-amber-500/50 text-amber-300 hover:bg-amber-500/30'
                  : 'bg-white/10 hover:bg-white/20 border border-white/15 text-white'
              }`}
            >
              {inWatchlist ? (
                <>
                  <Check className="w-4 h-4 text-amber-400" />
                  <span>In Playlist</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Add to Playlist</span>
                </>
              )}
            </button>

            {/* Direct Download Button */}
            <button
              onClick={() => downloadMovie(currentMovie)}
              disabled={Boolean(activeDownload)}
              className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-75 text-white text-sm font-bold flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-emerald-950/50"
              title={`Download ${currentMovie.title}`}
            >
              {activeDownload ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Downloading {activeDownload.percent}%</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </>
              )}
            </button>

            {/* Song Details & Lyrics */}
            <button
              onClick={() => openDetail(currentMovie)}
              className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-sm font-semibold flex items-center gap-2 transition-all active:scale-95"
            >
              <Info className="w-4 h-4" />
              <span>Details & Lyrics</span>
            </button>

            {/* Social Share / Recommend */}
            <button
              onClick={() => openShare(currentMovie)}
              className="p-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-all active:scale-95"
              title="Share or Recommend Track"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>

        </div>
      </div>

      {/* Slide Navigation Controls */}
      <button
        onClick={prevSlide}
        aria-label="Previous Slide"
        className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-black/40 hover:bg-black/80 backdrop-blur-md border border-white/10 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all active:scale-90"
      >
        <ChevronLeft className="w-6 h-6" />
      </button>

      <button
        onClick={nextSlide}
        aria-label="Next Slide"
        className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-black/40 hover:bg-black/80 backdrop-blur-md border border-white/10 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all active:scale-90"
      >
        <ChevronRight className="w-6 h-6" />
      </button>

      {/* Slide Indicator Bar / Dots */}
      <div className="absolute bottom-6 right-6 md:right-12 z-20 flex items-center gap-2">
        {featuredMovies.map((film, idx) => (
          <button
            key={film.id}
            onClick={() => setCurrentIndex(idx)}
            aria-label={`Slide ${idx + 1}: ${film.title}`}
            className={`transition-all duration-300 rounded-full ${
              idx === currentIndex
                ? 'w-8 h-2 bg-red-600 shadow-md shadow-red-900/60'
                : 'w-2 h-2 bg-white/30 hover:bg-white/60'
            }`}
          />
        ))}
      </div>
    </div>
  );
};
