import React from 'react';
import { 
  Play, 
  Plus, 
  Check, 
  Info, 
  Share2, 
  Star,
  Download,
  Music,
  Video,
  BookOpen,
  RefreshCw
} from 'lucide-react';
import { Movie } from '../types';
import { useMovies } from '../context/MovieContext';

interface MovieCardProps {
  movie: Movie;
  layout?: 'shelf' | 'grid';
  queue?: Movie[];
  queueLabel?: string;
}

export const MovieCard: React.FC<MovieCardProps> = ({ movie, layout = 'shelf', queue, queueLabel }) => {
  const { openPlayer, openDetail, openShare, isInWatchlist, toggleWatchlist, downloadMovie, downloadTasks } = useMovies();
  const inWatchlist = isInWatchlist(movie.id);
  const activeDownload = downloadTasks.find((t) => t.movieId === movie.id && t.status === 'downloading');

  return (
    <div className={`group relative flex flex-col transition-all duration-300 ${
      layout === 'shelf' ? 'w-[195px] sm:w-[225px] shrink-0' : 'w-full'
    }`}>
      {/* Cover / Poster Container */}
      <div
        onClick={() => openPlayer(movie, queue, queueLabel)}
        className="relative aspect-[4/5] sm:aspect-square w-full rounded-2xl overflow-hidden bg-zinc-900 border border-white/10 shadow-lg group-hover:border-amber-500/60 group-hover:shadow-2xl group-hover:shadow-amber-950/30 transition-all duration-300 cursor-pointer"
      >
        <img
          src={movie.posterUrl}
          alt={movie.title}
          loading="lazy"
          className="w-full h-full object-cover transform group-hover:scale-105 transition-transform duration-500 ease-out"
        />

        {/* Hover Overlay with Quick Controls (Desktop hover) */}
        <div className="hidden sm:flex absolute inset-0 bg-gradient-to-t from-[#080C14] via-[#080C14]/75 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex-col justify-between p-3.5">
          
          {/* Top Row: Category tag, Hymn badge & Share */}
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 truncate max-w-[130px]">
              {movie.genre}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                openShare(movie);
              }}
              title="Share Track"
              className="p-1.5 rounded-full bg-black/70 hover:bg-amber-500 hover:text-black text-white backdrop-blur-md transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Center Play Button */}
          <div className="flex justify-center my-auto">
            <button
              onClick={(e) => {
                e.stopPropagation();
                openPlayer(movie, queue, queueLabel);
              }}
              className="w-13 h-13 rounded-full bg-amber-500 hover:bg-amber-400 text-black flex items-center justify-center shadow-xl shadow-amber-950/60 transform hover:scale-110 active:scale-95 transition-all"
              title={`Play ${movie.title}`}
            >
              <Play className="w-6 h-6 fill-black text-black ml-0.5" />
            </button>
          </div>

          {/* Bottom Action Bar */}
          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-white/15">
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleWatchlist(movie);
              }}
              className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors ${
                inWatchlist 
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' 
                  : 'bg-white/20 hover:bg-white/30 text-white'
              }`}
            >
              {inWatchlist ? <Check className="w-3.5 h-3.5 text-amber-400" /> : <Plus className="w-3.5 h-3.5" />}
              <span>{inWatchlist ? 'In Playlist' : 'Playlist'}</span>
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                downloadMovie(movie);
              }}
              disabled={Boolean(activeDownload)}
              className="p-1.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 disabled:opacity-75 text-white transition-colors flex items-center gap-1"
              title={`Download ${movie.title}`}
            >
              {activeDownload ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span className="text-[10px] font-bold">{activeDownload.percent}%</span>
                </>
              ) : (
                <Download className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                openDetail(movie);
              }}
              className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
              title="Lyrics & Details"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>

        </div>

        {/* Top Badges: Media Type & Hymn Number */}
        <div className="absolute top-2 left-2 z-10 flex items-center gap-1.5 sm:group-hover:opacity-0 transition-opacity">
          {movie.hymnNumber ? (
            <span className="flex items-center gap-1 bg-amber-500/90 text-black backdrop-blur-md px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider shadow">
              <BookOpen className="w-3 h-3" />
              <span>Hymn #{movie.hymnNumber}</span>
            </span>
          ) : (
            <span className="flex items-center gap-1 bg-black/75 text-zinc-200 backdrop-blur-md px-2 py-0.5 rounded-md text-[10px] font-semibold border border-white/10">
              {movie.mediaType === 'audio' ? <Music className="w-3 h-3 text-amber-400" /> : <Video className="w-3 h-3 text-amber-400" />}
              <span>{movie.mediaType === 'audio' ? 'Audio' : 'Video'}</span>
            </span>
          )}

          {movie.isSabbathSpecial && (
            <span className="bg-amber-400 text-black px-1.5 py-0.5 rounded text-[9px] font-black uppercase tracking-wider">
              Sabbath
            </span>
          )}
        </div>

        {/* Persistent subtle rating corner */}
        <div className="absolute top-2 right-2 z-10 flex items-center gap-1 bg-black/70 backdrop-blur-md px-2 py-0.5 rounded-md text-[11px] font-bold text-amber-400 border border-white/10 sm:group-hover:opacity-0 transition-opacity">
          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
          <span>{movie.rating.toFixed(1)}</span>
        </div>
      </div>

      {/* Song & Choir Information (Clean typographic hierarchy) */}
      <div className="pt-2.5 space-y-1">
        <h3 
          onClick={() => openDetail(movie)}
          className="text-sm font-semibold text-white group-hover:text-amber-400 transition-colors truncate cursor-pointer"
          title={movie.title}
        >
          {movie.title}
        </h3>
        
        {/* Choir / Artist / Quartet Name */}
        <p className="text-xs text-amber-300/90 font-medium truncate">
          {movie.artistOrChoir || movie.director || 'SDA Choir & Quartet'}
        </p>

        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
          <span>{movie.releaseYear}</span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span className="truncate max-w-[90px]">{movie.genre}</span>
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span>{movie.durationMinutes}m</span>
        </div>

        {/* Always-tappable Touch Controls (Play + Download without requiring hover) */}
        <div className="flex items-center gap-1.5 pt-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openPlayer(movie, queue, queueLabel);
            }}
            className="flex-1 py-1.5 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-95 text-black text-[11px] font-black flex items-center justify-center gap-1 transition"
          >
            <Play className="w-3 h-3 fill-black" />
            <span>Play</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              downloadMovie(movie);
            }}
            disabled={Boolean(activeDownload)}
            className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 active:scale-95 disabled:opacity-75 text-white text-[11px] font-bold flex items-center justify-center gap-1 transition"
            title={`Download ${movie.title}`}
          >
            {activeDownload ? (
              <>
                <RefreshCw className="w-3 h-3 animate-spin" />
                <span>{activeDownload.percent}%</span>
              </>
            ) : (
              <>
                <Download className="w-3 h-3" />
                <span>Download</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
