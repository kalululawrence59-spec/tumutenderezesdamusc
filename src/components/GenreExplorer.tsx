import React, { useState } from 'react';
import { Music, Video } from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { GenreType, Movie } from '../types';
import { MovieCard } from './MovieCard';

interface GenreExplorerProps {
  mediaFilter?: 'all' | 'audio' | 'video';
}

export const GenreExplorer: React.FC<GenreExplorerProps> = ({ mediaFilter = 'all' }) => {
  const { movies, selectedGenre, setSelectedGenre, searchQuery, setSearchQuery } = useMovies();
  const [sortBy, setSortBy] = useState<'rating' | 'year' | 'title'>('rating');

  const categories: (GenreType | 'All')[] = [
    'All',
    'Choirs & Choral',
    'Acapella & Quartets',
    'Hymns & Vespers',
    'Youth & Praise',
    'Instrumental Worship',
    'Sermon Melodies',
    'Sermons'
  ];

  const isAudioItem = (m: Movie) => {
    if (m.mediaType === 'audio') return true;
    const url = (m.audioUrl || m.videoUrl || '').toLowerCase();
    return /\.(mp3|wav|m4a|aac|flac|ogg|weba)(\?|$)/.test(url);
  };

  const matchesMediaFilter = (m: Movie) => {
    if (mediaFilter === 'all') return true;
    if (mediaFilter === 'audio') return isAudioItem(m);
    if (mediaFilter === 'video') return !isAudioItem(m);
    return true;
  };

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

  const mediaPool = movies.filter(matchesMediaFilter);
  const effectivePool = mediaPool.length > 0 ? mediaPool : movies;

  const filteredMovies = effectivePool
    .filter((m) => {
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

  const getPageTitle = () => {
    if (mediaFilter === 'audio') {
      return selectedGenre === 'All' ? 'Sacred Music Library' : `${selectedGenre} · Music`;
    }
    if (mediaFilter === 'video') {
      return selectedGenre === 'All' ? 'Latest Worship Videos' : `${selectedGenre} · Videos`;
    }
    return selectedGenre === 'All' ? 'All Adventist Songs & Hymns' : selectedGenre;
  };

  const getGenreDescription = (g: GenreType | 'All') => {
    switch (g) {
      case 'Choirs & Choral':
        return 'Church sanctuary choirs, mass rallies, and classical Adventist choral praise.';
      case 'Acapella & Quartets':
        return 'Pure four-part vocal harmony, traditional spirituals, and male & mixed quartets.';
      case 'Hymns & Vespers':
        return 'Beloved SDA Church Hymnal songs, Nyimbo za Kristo, and Sabbath sunset vespers.';
      case 'Youth & Praise':
        return 'Adventist Youth ministries, Pathfinder rallies, and camp meeting worship.';
      case 'Instrumental Worship':
        return 'Peaceful piano, orchestral arrangements, and quiet Sabbath morning preludes.';
      case 'Sermon Melodies':
        return 'Musical invocations, prayer songs, and devotionals paired with scripture.';
      case 'Sermons':
        return 'Seventh-day Adventist sermons, evangelistic series, Sabbath messages, and Bible studies.';
      default:
        return mediaFilter === 'video'
          ? 'Watch full-HD Adventist choir videos, live concerts, and Sabbath worship performances.'
          : 'Browse our sacred catalog of Seventh-day Adventist choral praise, quartets, and hymns.';
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 min-h-[70vh]">
      {/* Header */}
      <div className="space-y-1.5 border-b border-white/[0.08] pb-5">
        <div className="flex items-center gap-2 text-xs font-bold text-blue-400">
          {mediaFilter === 'video' ? <Video className="w-4 h-4 text-amber-400" /> : <Music className="w-4 h-4 text-amber-400" />}
          <span>Tumutendereze SDA Music</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          {getPageTitle()}
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 max-w-2xl leading-relaxed">
          {getGenreDescription(selectedGenre)}
        </p>
      </div>

      {/* Filter and Sort Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {categories.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setSelectedGenre(g)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all shrink-0 cursor-pointer min-h-[40px] whitespace-nowrap ${
                selectedGenre === g
                  ? 'bg-amber-400 text-[#050811] shadow-md shadow-amber-500/15'
                  : 'bg-[#0B1221] hover:bg-[#111C34] text-slate-200 border border-white/10'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs shrink-0">
          <span className="text-slate-400 font-medium">Sort by:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'rating' | 'year' | 'title')}
            className="bg-[#0B1221] border border-white/15 text-white font-semibold rounded-xl px-3 py-2 focus:outline-none focus:border-blue-500 min-h-[40px] cursor-pointer"
          >
            <option value="rating">Highest Rated</option>
            <option value="year">Newest Added</option>
            <option value="title">Alphabetical (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Music / Video Grid (2 columns on small phones) */}
      {filteredMovies.length === 0 ? (
        <div className="text-center py-16 px-4 bg-[#0B1221] rounded-3xl border border-white/[0.08] space-y-3">
          <Music className="w-12 h-12 text-blue-400/70 mx-auto" />
          <h3 className="text-base font-bold text-white">
            {searchQuery.trim() ? 'No songs found matching your search' : 'No songs found in this category'}
          </h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto">
            {searchQuery.trim()
              ? `No tracks matched "${searchQuery}". Try another title, choir name, or album.`
              : 'Explore all categories to discover uplifting Adventist choir songs and hymns.'}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            {searchQuery.trim() && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-white font-bold text-xs transition min-h-[44px]"
              >
                Clear Search
              </button>
            )}
            <button
              type="button"
              onClick={() => setSelectedGenre('All')}
              className="px-4 py-2.5 rounded-xl bg-amber-400 text-[#050811] font-extrabold text-xs hover:bg-amber-300 transition min-h-[44px]"
            >
              Browse All Categories
            </button>
          </div>
        </div>
      ) : (
        <div
          className={
            mediaFilter === 'video'
              ? 'grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5'
              : 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5'
          }
        >
          {filteredMovies.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              layout="grid"
              variant={mediaFilter === 'video' ? 'video' : mediaFilter === 'audio' ? 'music' : undefined}
              queue={filteredMovies}
              queueLabel={getPageTitle()}
            />
          ))}
        </div>
      )}
    </div>
  );
};
