import React, { useState } from 'react';
import { 
  Share2, 
  Copy, 
  Check, 
  X, 
  Send, 
  MessageSquarePlus, 
  Star, 
  Globe 
} from 'lucide-react';
import { Movie } from '../types';
import { useMovies } from '../context/MovieContext';
import { ArtworkImage } from './ArtworkImage';

interface SocialShareModalProps {
  movie: Movie;
  onClose: () => void;
}

export const SocialShareModal: React.FC<SocialShareModalProps> = ({ movie, onClose }) => {
  const { openRecommend } = useMovies();
  const [copied, setCopied] = useState(false);
  const [userNote, setUserNote] = useState(`Listen to "${movie.title}" by ${movie.artistOrChoir || 'SDA Choir'}! Uplifting sacred Adventist music.`);

  // Share URL
  const shareUrl = `${window.location.origin}?movie=${movie.id}`;
  const fullShareText = `${userNote}\n\nStream on TUMUTENDEREZE SDA MUSIC: ${shareUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullShareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.warn('Clipboard write failed:', err);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: movie.title,
          text: userNote,
          url: shareUrl
        });
      } catch (err) {
        // Ignored if cancelled
      }
    } else {
      handleCopy();
    }
  };

  // Social external share links
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(userNote)}&url=${encodeURIComponent(shareUrl)}`;
  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(fullShareText)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}&quote=${encodeURIComponent(userNote)}`;
  const redditUrl = `https://reddit.com/submit?url=${encodeURIComponent(shareUrl)}&title=${encodeURIComponent(`Check out ${movie.title} on TUMUTENDEREZE SDA MUSIC`)}`;
  const emailUrl = `mailto:?subject=${encodeURIComponent(`Sacred Music: ${movie.title}`)}&body=${encodeURIComponent(fullShareText)}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-lg bg-[#121824] border border-white/10 rounded-3xl shadow-2xl overflow-hidden p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Share Sacred Song Recommendation</h3>
              <p className="text-xs text-zinc-400">Spread your favorite choir anthems, hymns, and quartets to friends and family</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Social Card Preview */}
        <div className="bg-[#0B0F17] rounded-2xl p-3.5 border border-white/10 flex gap-3.5 items-center">
          <ArtworkImage
            src={movie.posterUrl}
            backdropSrc={movie.backdropUrl}
            coverStoragePath={movie.coverStoragePath}
            alt={movie.title}
            className="w-16 h-24 object-cover rounded-xl shrink-0 border border-white/10 shadow-md"
          />
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-red-400 font-bold">{movie.genre}</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="flex items-center gap-0.5 text-amber-400 font-semibold">
                <Star className="w-3 h-3 fill-amber-400" /> {movie.rating.toFixed(1)}
              </span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <span className="text-zinc-400">{movie.releaseYear}</span>
            </div>
            <h4 className="text-sm font-bold text-white truncate">{movie.title}</h4>
            <p className="text-xs text-zinc-400 line-clamp-2">{movie.description}</p>
          </div>
        </div>

        {/* Custom Recommendation Quote */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-zinc-300">Your Recommendation Message</label>
          <textarea
            value={userNote}
            onChange={(e) => setUserNote(e.target.value)}
            rows={2}
            className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500/50 resize-none"
            placeholder="Why should people watch this?"
          />
        </div>

        {/* Copy Link Row */}
        <div className="flex items-center gap-2">
          <input
            type="text"
            readOnly
            value={shareUrl}
            className="flex-1 bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs text-zinc-400 focus:outline-none truncate select-all"
          />
          <button
            onClick={handleCopy}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-red-600 hover:bg-red-500 text-white'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy Link'}</span>
          </button>
        </div>

        {/* Quick Social Share Icons */}
        <div className="space-y-2">
          <span className="text-[11px] uppercase tracking-wider font-semibold text-zinc-400 block">
            Share To Social Platforms
          </span>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
            
            {/* Native Share (if available) */}
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button
                onClick={handleNativeShare}
                className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors border border-white/5 text-[11px] font-medium"
              >
                <Share2 className="w-4 h-4 mb-1 text-red-400" />
                <span>Share...</span>
              </button>
            )}

            {/* X / Twitter */}
            <a
              href={twitterUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors border border-white/5 text-[11px] font-medium"
            >
              <span className="text-base font-bold mb-0.5">𝕏</span>
              <span>Twitter</span>
            </a>

            {/* WhatsApp */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors border border-white/5 text-[11px] font-medium"
            >
              <Send className="w-4 h-4 mb-1 text-emerald-400" />
              <span>WhatsApp</span>
            </a>

            {/* Facebook */}
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors border border-white/5 text-[11px] font-medium"
            >
              <Globe className="w-4 h-4 mb-1 text-blue-400" />
              <span>Facebook</span>
            </a>

            {/* Reddit */}
            <a
              href={redditUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center justify-center p-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-colors border border-white/5 text-[11px] font-medium"
            >
              <span className="text-base font-bold mb-0.5 text-orange-400">r/</span>
              <span>Reddit</span>
            </a>
          </div>
        </div>

        {/* Footer: Post to Community Picks */}
        <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
          <span className="text-zinc-400">Want your review featured on the platform?</span>
          <button
            onClick={() => {
              onClose();
              openRecommend(movie);
            }}
            className="text-red-400 hover:text-red-300 font-semibold flex items-center gap-1"
          >
            <MessageSquarePlus className="w-3.5 h-3.5" />
            <span>Post to Community</span>
          </button>
        </div>

      </div>
    </div>
  );
};
