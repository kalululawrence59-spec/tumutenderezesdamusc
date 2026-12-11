import React, { useEffect, useRef } from 'react';
import { ExternalLink, X } from 'lucide-react';
import { useAds } from '../context/AdsContext';
import { sdaChoirHero } from '../assets/mediaAssets';

const SPONSOR_FALLBACK_IMG = sdaChoirHero;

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
      } catch {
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

  if (adsConfig.customBannerHtml && adsConfig.customBannerHtml.trim()) {
    return (
      <div className={`relative w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 my-4 ${className}`}>
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0B1221] p-3 flex flex-col items-center justify-center shadow-lg">
          <div className="w-full flex items-center justify-between mb-1.5 px-1">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              {adsConfig.bannerAdBadge || 'Sponsored'}
            </span>
            <button
              type="button"
              onClick={() => setIsDismissed(true)}
              className="text-slate-400 hover:text-white p-1"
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

  const sponsorImage = adsConfig.bannerAdImageUrl || SPONSOR_FALLBACK_IMG;

  if (placement === 'leaderboard') {
    return (
      <div className={`relative w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 my-4 ${className}`}>
        <div
          onClick={handleClick}
          className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0B1221] hover:bg-[#111C34] hover:border-blue-500/40 p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 cursor-pointer shadow-lg shadow-black/30 transition"
        >
          <div className="flex items-center gap-3.5 w-full sm:w-auto min-w-0">
            <img
              src={sponsorImage}
              alt="Ministry sponsor"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = SPONSOR_FALLBACK_IMG;
              }}
              className="w-14 h-14 rounded-xl object-cover border border-white/10 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">
                {adsConfig.bannerAdBadge || 'Ministry Sponsor'}
              </p>
              <h4 className="text-sm sm:text-base font-extrabold text-white truncate">
                {adsConfig.bannerAdTitle || 'Support Local SDA Choirs & Quartets'}
              </h4>
              <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                {adsConfig.bannerAdSubtitle || 'Stream sacred Adventist choral music and hymns.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
            <span className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-[#050811] font-extrabold text-xs rounded-xl flex items-center gap-1.5 shadow-sm transition">
              <span>Learn More</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsDismissed(true);
            }}
            className="absolute top-2 right-2 p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.08] transition"
            title="Hide Ad"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 my-5 ${className}`}>
      <div
        onClick={handleClick}
        className="group relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0B1221] hover:bg-[#111C34] hover:border-blue-500/40 p-4 sm:p-5 flex flex-col md:flex-row items-center justify-between gap-4 cursor-pointer shadow-lg shadow-black/30 transition"
      >
        <div className="flex items-center gap-4 w-full md:w-auto min-w-0">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden shrink-0 border border-white/10">
            <img
              src={sponsorImage}
              alt="Sponsor media"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = SPONSOR_FALLBACK_IMG;
              }}
              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
            />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">
              {adsConfig.bannerAdBadge || 'Sponsored'}
            </p>
            <h4 className="text-sm sm:text-base font-extrabold text-white truncate">
              {adsConfig.bannerAdTitle || 'Support Adventist Music Ministry'}
            </h4>
            <p className="text-xs text-slate-400 mt-0.5 line-clamp-2 max-w-xl">
              {adsConfig.bannerAdSubtitle || 'Support our free sacred music and hymn platform.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto justify-end shrink-0">
          <button
            type="button"
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition"
          >
            <span>Visit Sponsor</span>
            <ExternalLink className="w-3.5 h-3.5 text-amber-300" />
          </button>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsDismissed(true);
          }}
          className="absolute top-2 right-2 p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/[0.08] transition"
          title="Dismiss ad"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
