import React, { useState } from 'react';
import { MessageSquarePlus, X, Star, Sparkles, Send } from 'lucide-react';
import { Movie } from '../types';
import { useMovies } from '../context/MovieContext';
import { useAuth } from '../context/AuthContext';
import { ArtworkImage } from './ArtworkImage';

interface RecommendModalProps {
  movie: Movie;
  onClose: () => void;
}

export const RecommendModal: React.FC<RecommendModalProps> = ({ movie, onClose }) => {
  const { addRecommendation } = useMovies();
  const { userProfile, signInWithGoogle, simulateSignIn } = useAuth();

  const [comment, setComment] = useState('');
  const [rating, setRating] = useState(9);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!comment.trim()) return;

    setSubmitting(true);
    try {
      await addRecommendation(movie.id, comment, rating);
      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-lg bg-[#121824] border border-white/10 rounded-3xl shadow-2xl p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30">
              <MessageSquarePlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Recommend to Community</h3>
              <p className="text-xs text-zinc-400">Share your take on <span className="text-white font-semibold">{movie.title}</span></p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Film summary header */}
        <div className="flex items-center gap-3 p-3 bg-black/40 rounded-2xl border border-white/5">
          <ArtworkImage
            src={movie.posterUrl}
            backdropSrc={movie.backdropUrl}
            coverStoragePath={movie.coverStoragePath}
            alt={movie.title}
            className="w-12 h-16 object-cover rounded-lg border border-white/10 shrink-0"
          />
          <div>
            <h4 className="text-sm font-bold text-white">{movie.title}</h4>
            <div className="flex items-center gap-1.5 text-xs text-zinc-400">
              <span>{movie.genre}</span>
              <span>·</span>
              <span>{movie.releaseYear}</span>
            </div>
          </div>
        </div>

        {success ? (
          <div className="py-8 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 flex items-center justify-center mx-auto">
              <Sparkles className="w-6 h-6" />
            </div>
            <h4 className="text-base font-bold text-white">Recommendation Published!</h4>
            <p className="text-xs text-zinc-400">Your review is now live in the Community Recommendations feed.</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Rating selection */}
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-300 mb-1.5">
                <span>Your Worship Rating</span>
                <span className="text-amber-400 font-bold flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                  {rating.toFixed(1)} / 10
                </span>
              </div>
              <input
                type="range"
                min="1"
                max="10"
                step="0.5"
                value={rating}
                onChange={(e) => setRating(parseFloat(e.target.value))}
                className="w-full h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-amber-500"
              />
            </div>

            {/* Review / Recommendation note */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">
                Why do you recommend this sacred song or hymn?
              </label>
              <textarea
                required
                minLength={5}
                maxLength={500}
                rows={4}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="What made this sacred track special? E.g., The harmony in the quartet, the uplifting lyrics from Nyimbo Za Kristo..."
                className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-amber-500/50 resize-none leading-relaxed"
              />
              <div className="flex justify-end text-[10px] text-zinc-500">
                {comment.length} / 500 characters
              </div>
            </div>

            {/* Author Attribution */}
            <div className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between text-xs">
              <span className="text-zinc-400">Posting as:</span>
              <span className="font-semibold text-zinc-200">
                {userProfile?.displayName || 'Adventist Music Listener'}
              </span>
            </div>

            {/* Submit button */}
            <button
              type="submit"
              disabled={submitting || !comment.trim()}
              className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-amber-950/40"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Publishing...' : 'Share Recommendation'}</span>
            </button>
          </form>
        )}

      </div>
    </div>
  );
};
