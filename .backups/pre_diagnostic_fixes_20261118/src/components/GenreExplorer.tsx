import React, { useState } from 'react';
import { Music, Filter, Star, Sparkles, BookOpen, Mic2 } from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { GenreType, Movie } from '../types';
import { MovieCard } from './MovieCard';

export const GenreExplorer: React.FC = () => {
  const { movies, selectedGenre, setSelectedGenre, searchQuery, setSearchQuery } = useMovies();
  const [sortBy, setSortBy] = useState<'rating' | 'year' | 'title'>('rating');

  const categories: (GenreType | 'All')[] = [
    'All',
    'Choirs & Choral',
    'Acapella & Quartets',
    'Hymns & Vespers',
    'Youth & Praise',
    'Instrumental Worship',
    'Sermon Melodies'
  ];

  const matchesSelectedGenre = (m: Movie) => {
    if (selectedGenre === 'All') return true;
    if (m.genre === selectedGenre || m.category === selectedGenre) return true;
    const g = (m.genre || '').toLowerCase();
    const c = (m.category || '').toLowerCase();
    if (selectedGenre === 'Choirs & Choral' && (g === 'sda choirs' || c === 'sda choirs')) return true;
    if (selectedGenre === 'Acapella & Quartets' && (g === 'quartets & acapella' || c === 'quartets & acapella')) return true;
    if (selectedGenre === 'Youth & Praise' && (g === 'youth praise' || c === 'youth praise')) return true;
    return false;
  };

  const filteredMovies = movies
    .filter(m => {
      if (!matchesSelectedGenre(m)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          m.title.toLowerCase().includes(q) ||
          (m.artistOrChoir && m.artistOrChoir.toLowerCase().includes(q)) ||
          (m.album && m.album.toLowerCase().includes(q)) ||
          (m.genre && m.genre.toLowerCase().includes(q)) ||
          (m.category && m.category.toLowerCase().includes(q)) ||
          (m.hymnNumber && m.hymnNumber.toLowerCase().includes(q)) ||
          m.description.toLowerCase().includes(q) ||
          m.cast.toLowerCase().includes(q) ||
          m.director.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'year') return b.releaseYear - a.releaseYear;
      return a.title.localeCompare(b.title);
    });

  const getGenreDescription = (g: GenreType | 'All') => {
    switch (g) {
      case 'Choirs & Choral':
        return 'Grand church sanctuary choirs, mass youth rallies, majestic cathedral anthems, and classical Adventist choral praise.';
      case 'Acapella & Quartets':
        return 'Pure vocal four-part harmony, traditional spirituals, male and mixed quartets, and sacred acoustic worship.';
      case 'Hymns & Vespers':
        return 'Beloved Seventh-day Adventist Church Hymnal songs, Nyimbo za Kristo, Friday sunset opening, and Sabbath twilight praise.';
      case 'Youth & Praise':
        return 'Inspiring melodies from Adventist Youth (AY) ministries, Pathfinder rallies, camp meeting worship, and university campus fellowships.';
      case 'Instrumental Worship':
        return 'Peaceful orchestral arrangements, piano & strings meditation, brass ensembles, and quiet Sabbath morning preludes.';
      case 'Sermon Melodies':
        return 'Soul-stirring musical invocations, prayer songs, and spirit-filled devotionals paired with sacred scriptures.';
      default:
        return 'Browse our entire sacred catalog of Seventh-day Adventist choral praise, quartets, and hymns.';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 min-h-[70vh]">
      
      {/* Header */}
      <div className="space-y-2 border-b border-white/10 pb-6">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
          <Music className="w-4 h-4" />
          <span>TUMUTENDEREZE SDA MUSIC Sacred Catalog</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
          {selectedGenre === 'All' ? 'All Adventist Songs & Hymns' : `${selectedGenre}`}
        </h1>
        <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl leading-relaxed">
          {getGenreDescription(selectedGenre)}
        </p>
      </div>

      {/* Filter and Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        
        {/* Category Buttons */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 scrollbar-none">
          {categories.map((g) => (
            <button
              key={g}
              onClick={() => setSelectedGenre(g)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer ${
                selectedGenre === g
                  ? 'bg-amber-500 text-black font-bold shadow-lg shadow-amber-950/40'
                  : 'bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white border border-white/5'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        {/* Sort selector */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-zinc-500 font-medium">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="bg-[#0F172A] border border-white/10 text-zinc-200 rounded-xl px-3 py-1.5 focus:outline-none focus:border-amber-500"
          >
            <option value="rating">Highest Rated</option>
            <option value="year">Newest Added</option>
            <option value="title">Alphabetical (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Music Grid */}
      {filteredMovies.length === 0 ? (
        <div className="text-center py-20 px-4 bg-white/[0.02] rounded-3xl border border-white/5 space-y-3">
          <Music className="w-12 h-12 text-zinc-600 mx-auto" />
          <h3 className="text-base font-bold text-white">
            {searchQuery.trim() ? 'No songs found matching your search' : 'No songs found in this category'}
          </h3>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto">
            {searchQuery.trim()
              ? `No songs matched "${searchQuery}". Try searching by another song title, artist/choir name, or album.`
              : 'Be the first to upload an Adventist choir song or hymn in this category!'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {searchQuery.trim() && (
              <button
                onClick={() => setSearchQuery('')}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition"
              >
                Clear Search
              </button>
            )}
            <button
              onClick={() => setSelectedGenre('All')}
              className="px-4 py-2 rounded-xl bg-amber-500 text-black font-bold text-xs hover:bg-amber-400 transition"
            >
              Browse All Categories
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 sm:gap-5 lg:gap-6">
          {filteredMovies.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              layout="grid"
              queue={filteredMovies}
              queueLabel={selectedGenre === 'All' ? 'All Adventist Songs' : selectedGenre}
            />
          ))}
        </div>
      )}

    </div>
  );
};
