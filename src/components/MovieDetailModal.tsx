import React, { useState } from 'react';
import { 
  Play, 
  Plus, 
  Check, 
  Share2, 
  X, 
  Star, 
  MessageSquarePlus, 
  Music, 
  BookOpen, 
  Download,
  RefreshCw
} from 'lucide-react';
import { Movie } from '../types';
import { useMovies } from '../context/MovieContext';
import { normalizeVideoUrl, isYouTubeUrl, getYouTubeEmbedUrl, isVimeoUrl, getVimeoEmbedUrl } from '../services/videoStorage';
import { ArtworkImage } from './ArtworkImage';

interface MovieDetailModalProps {
  movie: Movie;
  onClose: () => void;
}

export const MovieDetailModal: React.FC<MovieDetailModalProps> = ({ movie, onClose }) => {
  const { openPlayer, openShare, openRecommend, isInWatchlist, toggleWatchlist, downloadMovie, downloadTasks } = useMovies();
  const inWatchlist = isInWatchlist(movie.id);
  const activeDownload = downloadTasks.find((t) => t.movieId === movie.id && t.status === 'downloading');
  const [showTrailer, setShowTrailer] = useState(false);
  const [showFullLyrics, setShowFullLyrics] = useState(false);
  const isSermon =
    (movie.genre || '').toLowerCase() === 'sermons' ||
    (movie.category || '').toLowerCase() === 'sermons';
  const formattedUploadDate = (() => {
    if (movie.createdAt) {
      const d = new Date(movie.createdAt);
      if (!Number.isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
    }
    return String(movie.releaseYear);
  })();

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-3xl bg-[#0F172A] border border-white/10 rounded-3xl shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 p-2 rounded-full bg-black/60 hover:bg-black text-white backdrop-blur-md border border-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Media Header (Backdrop or Video Preview) */}
        <div className="relative aspect-video w-full bg-black overflow-hidden">
          {showTrailer && movie.trailerUrl ? (
            isYouTubeUrl(movie.trailerUrl) ? (
              <iframe
                src={getYouTubeEmbedUrl(movie.trailerUrl) || movie.trailerUrl}
                title={`${movie.title} Preview`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            ) : isVimeoUrl(movie.trailerUrl) ? (
              <iframe
                src={getVimeoEmbedUrl(movie.trailerUrl) || movie.trailerUrl}
                title={`${movie.title} Preview`}
                allow="autoplay; fullscreen; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            ) : (
              <video
                src={normalizeVideoUrl(movie.trailerUrl, movie.title)}
                autoPlay
                controls
                playsInline
                className="w-full h-full object-cover"
              />
            )
          ) : (
            <>
              <ArtworkImage
                src={movie.backdropUrl || movie.posterUrl}
                backdropSrc={movie.posterUrl}
                coverStoragePath={movie.coverStoragePath}
                alt={movie.title}
                loading="eager"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/40 to-transparent" />
              
              {/* Center Play Preview Button */}
              {movie.trailerUrl && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <button
                    onClick={() => setShowTrailer(true)}
                    className="px-4 py-2 rounded-full bg-black/60 hover:bg-black/90 text-white text-xs font-semibold backdrop-blur-md border border-white/20 flex items-center gap-2 hover:scale-105 transition-all shadow-xl"
                  >
                    <Play className="w-4 h-4 fill-white" />
                    <span>Watch Video Preview</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Details Content */}
        <div className="p-6 sm:p-8 space-y-6">
          
          {/* Header Row */}
          <div>
            <div className="flex items-center flex-wrap gap-2 text-xs text-zinc-400 font-medium mb-1.5">
              <span className="flex items-center gap-1 text-amber-400 font-bold">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {movie.rating.toFixed(1)} / 10
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="text-amber-400 font-bold">{movie.genre}</span>
              {movie.hymnNumber && (
                <>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className="bg-amber-500/20 text-amber-300 font-mono font-bold px-2 py-0.5 rounded text-[11px]">
                    Hymn #{movie.hymnNumber}
                  </span>
                </>
              )}
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>{isSermon ? formattedUploadDate : movie.releaseYear}</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span>{movie.durationMinutes} min</span>
              {movie.isSabbathSpecial && (
                <>
                  <span aria-hidden="true" className="text-zinc-600">·</span>
                  <span className="bg-amber-400 text-black font-black px-1.5 py-0.5 rounded text-[10px] uppercase tracking-wider">
                    Sabbath Worship Special
                  </span>
                </>
              )}
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              {movie.title}
            </h2>
            <p className="text-sm font-semibold text-amber-300/90 mt-1">
              {movie.artistOrChoir || movie.director || (isSermon ? 'SDA Pastoral Ministry' : 'Seventh-day Adventist Choir')}
              {movie.album ? (
                <span className="text-zinc-400 font-normal">
                  {' '}· {isSermon ? 'Series' : 'Album'}: {movie.album}
                </span>
              ) : null}
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center flex-wrap gap-3">
            <button
              onClick={() => {
                onClose();
                openPlayer(movie);
              }}
              className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm flex items-center gap-2 transition-all shadow-lg shadow-amber-950/40"
            >
              <Play className="w-4 h-4 fill-black" />
              <span>{isSermon ? (movie.mediaType === 'audio' ? 'Listen to Sermon' : 'Watch Sermon') : 'Stream Song'}</span>
            </button>

            <button
              onClick={() => downloadMovie(movie)}
              disabled={Boolean(activeDownload)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-75 text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-all shadow-lg shadow-emerald-950/40"
            >
              {activeDownload ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Downloading {activeDownload.percent}%</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Download Track</span>
                </>
              )}
            </button>

            <button
              onClick={() => toggleWatchlist(movie)}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 transition-all ${
                inWatchlist
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-white/10 hover:bg-white/20 text-white border border-white/15'
              }`}
            >
              {inWatchlist ? <Check className="w-4 h-4 text-amber-400" /> : <Plus className="w-4 h-4" />}
              <span>{inWatchlist ? 'In Playlist' : 'Add to Playlist'}</span>
            </button>

            <button
              onClick={() => {
                openRecommend(movie);
              }}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold flex items-center gap-2 border border-white/15 transition-all"
            >
              <MessageSquarePlus className="w-4 h-4 text-amber-400" />
              <span>Recommend Song</span>
            </button>

            <button
              onClick={() => {
                openShare(movie);
              }}
              className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-all"
              title="Share Track"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>

          {/* Description & Ministry Note */}
          <div>
            <h4 className="text-xs uppercase font-bold text-zinc-400 tracking-wider mb-2">Sacred Message & Synopsis</h4>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed font-normal">
              {movie.description}
            </p>
          </div>

          {/* Hymnal Lyrics Section if available */}
          {movie.lyrics && (
            <div className="space-y-2 p-4 bg-black/40 rounded-2xl border border-white/10">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase font-bold text-amber-400 tracking-wider flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Hymnal Lyrics & Verses</span>
                </span>
                <button
                  onClick={() => setShowFullLyrics(!showFullLyrics)}
                  className="text-xs text-amber-300 hover:text-white font-semibold"
                >
                  {showFullLyrics ? 'Show Less' : 'Expand Lyrics'}
                </button>
              </div>
              <p className={`text-xs sm:text-sm text-zinc-200 font-sans whitespace-pre-line leading-relaxed ${showFullLyrics ? '' : 'line-clamp-4'}`}>
                {movie.lyrics}
              </p>
            </div>
          )}

          {/* Choir & Conductor / Speaker & Ministry Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-white/10 text-xs text-zinc-400">
            <div>
              <span className="font-semibold text-zinc-500 uppercase tracking-wider block mb-1">
                {isSermon ? 'Speaker / Pastor' : 'Choir / Conductor'}
              </span>
              <span className="text-zinc-200 text-sm">
                {movie.artistOrChoir || movie.director || (isSermon ? 'SDA Pastoral Ministry' : 'SDA Choral Ministry')}
              </span>
            </div>
            <div>
              <span className="font-semibold text-zinc-500 uppercase tracking-wider block mb-1">
                {isSermon ? 'Church / Series' : 'Featured Soloists / Parts'}
              </span>
              <span className="text-zinc-200 text-sm">
                {isSermon ? (movie.album || movie.director || 'Adventist Ministry') : (movie.cast || 'Sanctuary Choir Ensemble')}
              </span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
