import React, { useEffect, useRef } from 'react';
import { ExternalLink, Sparkles, X } from 'lucide-react';
import { useAds } from '../context/AdsContext';

interface AdBannerProps {
  placement?: 'leaderboard' | 'in-feed' | 'sidebar';
  className?: string;
}

export const AdBanner: React.FC<AdBannerProps> = ({ placement = 'in-feed', className = '' }) => {
  const { adsConfig, recordImpression, recordClick } = useAds();
  const hasTrackedImpression = useRef(false);
  const [isDismissed, setIsDismissed] = React.useState(false);

  useEffect(() => {
    if (adsConfig.enabled && adsConfig.bannerAdsEnabled && !hasTrackedImpression.current && !isDismissed) {
      hasTrackedImpression.current = true;
      recordImpression();
    }
  }, [adsConfig.enabled, adsConfig.bannerAdsEnabled, isDismissed, recordImpression]);

  // Handle Google AdSense push if ad slot is active
  useEffect(() => {
    if (adsConfig.enabled && adsConfig.adsenseClientId && (window as any).adsbygoogle) {
      try {
        ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
      } catch (e) {
        // Suppress push errors when script is pending or preview mode
      }
    }
  }, [adsConfig.enabled, adsConfig.adsenseClientId]);

  if (!adsConfig.enabled || !adsConfig.bannerAdsEnabled || isDismissed) {
    return null;
  }

  const targetUrl =
    adsConfig.smartlinkUrl?.trim() ||
    adsConfig.bannerAdLinkUrl?.trim() ||
    'https://google.com';

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    recordClick(targetUrl);
  };

  // If Admin pasted a direct HTML / Iframe banner (e.g., A-Ads, Adsterra 728x90, HilltopAds)
  if (adsConfig.customBannerHtml && adsConfig.customBannerHtml.trim()) {
    return (
      <div className={`relative w-full max-w-7xl mx-auto px-4 sm:px-6 my-6 ${className}`}>
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0f141f] p-3 flex flex-col items-center justify-center shadow-xl">
          <div className="w-full flex items-center justify-between mb-1.5 px-1">
            <span className="text-[9px] font-mono uppercase tracking-widest text-amber-400/80 flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              <span>{adsConfig.bannerAdBadge || 'SPONSORED AD'}</span>
            </span>
            <button
              onClick={() => setIsDismissed(true)}
              className="text-zinc-500 hover:text-white p-0.5"
              title="Dismiss Ad"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div
            className="w-full flex justify-center overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: adsConfig.customBannerHtml }}
          />
        </div>
      </div>
    );
  }

  // Leaderboard style (full-width banner)
  if (placement === 'leaderboard') {
    return (
      <div className={`relative w-full max-w-7xl mx-auto px-4 sm:px-6 my-6 ${className}`}>
        <div 
          onClick={handleClick}
          className="group relative overflow-hidden rounded-2xl border border-amber-500/20 bg-gradient-to-r from-amber-950/40 via-zinc-900/90 to-red-950/40 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 cursor-pointer shadow-xl hover:border-amber-500/40 transition duration-300"
        >
          {/* Ad Label */}
          <div className="absolute top-2 left-3 flex items-center gap-1.5 text-[9px] font-mono tracking-widest text-amber-400/80 uppercase">
            <Sparkles className="w-2.5 h-2.5" />
            <span>{adsConfig.bannerAdBadge || 'SPONSORED'}</span>
          </div>

          <div className="flex items-center gap-4 pt-3 sm:pt-0 w-full sm:w-auto">
            {adsConfig.bannerAdImageUrl && (
              <img
                src={adsConfig.bannerAdImageUrl}
                alt="Sponsor"
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl object-cover border border-white/10 shrink-0 group-hover:scale-105 transition"
              />
            )}
            <div className="min-w-0">
              <h4 className="text-sm sm:text-base font-bold text-white group-hover:text-amber-300 transition truncate">
                {adsConfig.bannerAdTitle || 'Exclusive Sponsor Offer'}
              </h4>
              <p className="text-xs text-zinc-400 mt-0.5 line-clamp-1">
                {adsConfig.bannerAdSubtitle || 'Stream sacred Adventist choral music and hymns without interruption.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
            <span className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-black font-semibold text-xs rounded-xl flex items-center gap-1.5 shadow transition">
              <span>Learn More</span>
              <ExternalLink className="w-3 h-3" />
            </span>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsDismissed(true);
            }}
            className="absolute top-2 right-2 p-1 text-zinc-500 hover:text-zinc-300 rounded-md hover:bg-white/5 transition"
            title="Hide Ad"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  // Default in-feed banner between music catalog shelves
  return (
    <div className={`relative w-full max-w-7xl mx-auto px-4 sm:px-6 my-8 ${className}`}>
      <div 
        onClick={handleClick}
        className="group relative overflow-hidden rounded-2xl border border-white/10 bg-[#0f141f] hover:border-amber-500/30 p-4 sm:p-6 flex flex-col md:flex-row items-center justify-between gap-5 cursor-pointer shadow-2xl transition"
      >
        <div className="absolute top-2.5 left-3.5 flex items-center gap-1.5 text-[9px] font-mono tracking-widest text-zinc-400 uppercase bg-white/5 px-2 py-0.5 rounded-full border border-white/5">
          <Sparkles className="w-2.5 h-2.5 text-amber-400" />
          <span>{adsConfig.bannerAdBadge || 'SPONSORED AD'}</span>
        </div>

        <div className="flex items-center gap-4 sm:gap-5 pt-3 sm:pt-0 w-full md:w-auto">
          {adsConfig.bannerAdImageUrl && (
            <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-xl overflow-hidden shrink-0 border border-white/10">
              <img
                src={adsConfig.bannerAdImageUrl}
                alt="Sponsor Media"
                className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
            </div>
          )}
          <div>
            <h4 className="text-base sm:text-lg font-bold text-white group-hover:text-amber-400 transition">
              {adsConfig.bannerAdTitle || 'Support Adventist Music Ministry'}
            </h4>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-xl">
              {adsConfig.bannerAdSubtitle || 'Support our free sacred music and hymn platform. Explore ministry resources and partner announcements.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 border-white/5 pt-3 md:pt-0">
          <div className="text-[11px] text-zinc-500 hidden sm:block">
            {adsConfig.adsenseClientId ? 'Google Certified Partner' : 'Official Sponsor'}
          </div>
          <button 
            type="button"
            className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white font-semibold text-xs rounded-xl flex items-center gap-2 shadow-lg transition"
          >
            <span>Visit Sponsor</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsDismissed(true);
          }}
          className="absolute top-2.5 right-2.5 p-1 text-zinc-500 hover:text-white rounded-lg hover:bg-white/10 transition"
          title="Dismiss ad"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
