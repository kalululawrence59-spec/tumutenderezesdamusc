import React, { useState } from 'react';
import { 
  Megaphone, 
  Sparkles, 
  Check, 
  AlertTriangle, 
  ExternalLink, 
  DollarSign, 
  Eye, 
  MousePointer, 
  PlaySquare, 
  Save, 
  Download, 
  Layers, 
  Tv, 
  RefreshCw,
  Upload,
  Copy,
  Link2,
  HelpCircle,
  Zap
} from 'lucide-react';
import { useAds } from '../context/AdsContext';
import { useMovies } from '../context/MovieContext';
import { uploadToBuiltInServer } from '../services/videoStorage';

export const AdminAdsTab: React.FC = () => {
  const { adsConfig, updateAdsConfig } = useAds();
  const { startBackgroundImageUpload } = useMovies();
  const [isUploadingBannerImg, setIsUploadingBannerImg] = useState(false);
  const [isUploadingPreRollVideo, setIsUploadingPreRollVideo] = useState(false);
  const [preRollUploadPct, setPreRollUploadPct] = useState(0);
  const [selectedGuideNetwork, setSelectedGuideNetwork] = useState<'uganda_payout' | 'adsterra' | 'monetag' | 'aads' | 'hilltopads' | 'whatsapp'>('uganda_payout');
  const [copiedSiteUrl, setCopiedSiteUrl] = useState(false);
  const [whatsappNumber, setWhatsappNumber] = useState('2567');
  const [momoName, setMomoName] = useState('Lawrence Kalulu');
  const [momoRate, setMomoRate] = useState('UGX 10,000');
  const [whatsappMessage, setWhatsappMessage] = useState('Hello! I saw your sponsor ad on TUMUTENDEREZE SDA MUSIC and want to sponsor / pay via MTN MoMo or Airtel Money.');

  const myWebsiteUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://ais-pre-ttqy2gcctldett6kscqan7-283554552925.europe-west2.run.app';

  // Local form state
  const [enabled, setEnabled] = useState(adsConfig.enabled);
  const [adNetwork, setAdNetwork] = useState<'adsterra' | 'monetag' | 'aads' | 'hilltopads' | 'adsense' | 'custom'>(
    adsConfig.adNetwork || 'adsterra'
  );
  const [smartlinkUrl, setSmartlinkUrl] = useState(adsConfig.smartlinkUrl || '');
  const [customAdScript, setCustomAdScript] = useState(adsConfig.customAdScript || '');
  const [customBannerHtml, setCustomBannerHtml] = useState(adsConfig.customBannerHtml || '');
  const [adsenseClientId, setAdsenseClientId] = useState(adsConfig.adsenseClientId || '');
  const [adsenseAutoAds, setAdsenseAutoAds] = useState(adsConfig.adsenseAutoAds ?? true);

  // Pre-roll commercials
  const [preRollAdsEnabled, setPreRollAdsEnabled] = useState(adsConfig.preRollAdsEnabled ?? true);
  const [preRollVideoUrl, setPreRollVideoUrl] = useState(adsConfig.preRollVideoUrl || '');
  const [preRollTitle, setPreRollTitle] = useState(adsConfig.preRollTitle || '');
  const [preRollSponsor, setPreRollSponsor] = useState(adsConfig.preRollSponsor || '');
  const [preRollClickUrl, setPreRollClickUrl] = useState(adsConfig.preRollClickUrl || '');
  const [preRollDurationSeconds, setPreRollDurationSeconds] = useState(adsConfig.preRollDurationSeconds || 12);
  const [preRollSkipAfterSeconds, setPreRollSkipAfterSeconds] = useState(adsConfig.preRollSkipAfterSeconds || 5);

  // Display banners
  const [bannerAdsEnabled, setBannerAdsEnabled] = useState(adsConfig.bannerAdsEnabled ?? true);
  const [bannerAdTitle, setBannerAdTitle] = useState(adsConfig.bannerAdTitle || '');
  const [bannerAdSubtitle, setBannerAdSubtitle] = useState(adsConfig.bannerAdSubtitle || '');
  const [bannerAdImageUrl, setBannerAdImageUrl] = useState(adsConfig.bannerAdImageUrl || '');
  const [bannerAdLinkUrl, setBannerAdLinkUrl] = useState(adsConfig.bannerAdLinkUrl || '');
  const [bannerAdBadge, setBannerAdBadge] = useState(adsConfig.bannerAdBadge || 'SPONSORED');

  // Saving state & feedback
  const [isSaving, setIsSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setSaveMessage(null);

    try {
      await updateAdsConfig({
        enabled,
        adNetwork,
        smartlinkUrl: smartlinkUrl.trim(),
        customAdScript: customAdScript.trim(),
        customBannerHtml: customBannerHtml.trim(),
        adsenseClientId: adsenseClientId.trim(),
        adsenseAutoAds,
        preRollAdsEnabled,
        preRollVideoUrl: preRollVideoUrl.trim(),
        preRollTitle: preRollTitle.trim(),
        preRollSponsor: preRollSponsor.trim(),
        preRollClickUrl: preRollClickUrl.trim(),
        preRollDurationSeconds: Number(preRollDurationSeconds) || 12,
        preRollSkipAfterSeconds: Number(preRollSkipAfterSeconds) || 5,
        bannerAdsEnabled,
        bannerAdTitle: bannerAdTitle.trim(),
        bannerAdSubtitle: bannerAdSubtitle.trim(),
        bannerAdImageUrl: bannerAdImageUrl.trim(),
        bannerAdLinkUrl: bannerAdLinkUrl.trim(),
        bannerAdBadge: bannerAdBadge.trim()
      });

      setSaveMessage({
        type: 'success',
        text: 'Advertising settings saved and synced to Firestore! Active across all users.'
      });
      setTimeout(() => setSaveMessage(null), 4000);
    } catch (err: any) {
      setSaveMessage({
        type: 'error',
        text: err?.message || 'Failed to save advertising settings.'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadAdsTxt = () => {
    const pubId = adsenseClientId.trim() 
      ? adsenseClientId.replace(/^ca-/, '') 
      : 'pub-0000000000000000';
    const content = `# Google AdSense ads.txt for TUMUTENDEREZE SDA MUSIC\ngoogle.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ads.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  // Performance calculations
  const impressions = adsConfig.stats?.impressions || 0;
  const clicks = adsConfig.stats?.clicks || 0;
  const preRollViews = adsConfig.stats?.preRollViews || 0;
  const ctr = impressions > 0 ? ((clicks / impressions) * 100).toFixed(2) : '0.00';

  return (
    <div className="space-y-8 animate-in fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-amber-950/40 via-[#121824] to-emerald-950/40 border border-amber-500/20 rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-2xl">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
            <Megaphone className="w-4 h-4" />
            <span>Advertising & Choir Sponsorship Engine</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">
            Monetize & Support TUMUTENDEREZE SDA MUSIC with Sponsors & MoMo
          </h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-2xl">
            Integrate Google AdSense, configure video pre-roll commercials before hymns, and accept direct MTN MoMo & Airtel Money sponsorships from local Adventist choirs and businesses.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setEnabled(!enabled)}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition shadow-lg ${
              enabled 
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-950/50' 
                : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${enabled ? 'bg-emerald-300 animate-pulse' : 'bg-zinc-500'}`} />
            <span>{enabled ? 'All Ads Active' : 'Ads Paused (Disabled)'}</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#121824] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Banner Impressions</span>
            <Eye className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-white">{impressions.toLocaleString()}</div>
          <p className="text-[10px] text-zinc-500">Live views recorded across site</p>
        </div>

        <div className="bg-[#121824] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Total Ad Clicks</span>
            <MousePointer className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-white">{clicks.toLocaleString()}</div>
          <p className="text-[10px] text-zinc-500">Clicks through to sponsor URLs</p>
        </div>

        <div className="bg-[#121824] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Pre-Roll Views</span>
            <PlaySquare className="w-4 h-4 text-red-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-white">{preRollViews.toLocaleString()}</div>
          <p className="text-[10px] text-zinc-500">Commercials watched before sacred tracks</p>
        </div>

        <div className="bg-[#121824] border border-white/10 rounded-2xl p-4 sm:p-5 space-y-1">
          <div className="flex items-center justify-between text-zinc-400 text-xs">
            <span>Estimated CTR</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-400">{ctr}%</div>
          <p className="text-[10px] text-zinc-500">Click-through conversion rate</p>
        </div>
      </div>

      {saveMessage && (
        <div className={`p-4 rounded-2xl text-xs flex items-center gap-3 ${
          saveMessage.type === 'success' 
            ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300' 
            : 'bg-red-500/10 border border-red-500/30 text-red-300'
        }`}>
          {saveMessage.type === 'success' ? <Check className="w-5 h-5 shrink-0" /> : <AlertTriangle className="w-5 h-5 shrink-0" />}
          <span>{saveMessage.text}</span>
        </div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleSave} className="space-y-8">

        {/* SECTION 0: STREAMING-FRIENDLY AD NETWORKS (NO CUSTOM DOMAIN REQUIRED!) */}
        <div className="bg-gradient-to-br from-emerald-950/30 via-[#121824] to-amber-950/20 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-black text-white">
                  Streaming-Friendly Ad Networks (Work on Free <code className="text-emerald-400">.run.app</code> Link!)
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                  Instant Approval • No .com Needed
                </span>
              </div>
              <p className="text-xs text-zinc-300 mt-1">
                Unlike Google AdSense, these ad companies <strong>accept media streaming websites</strong> and let you earn money immediately using your current free <code className="text-amber-300">ais-pre-...run.app</code> link without buying a domain:
              </p>
            </div>
          </div>

          {/* Top 4 Streaming Ad Networks Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-4 rounded-2xl bg-black/40 border border-emerald-500/30 space-y-2 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-white text-sm">1. Adsterra</span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">#1 For Audio & Video</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Accepts music, audio & video streaming sites in 10 mins. Create a <strong>Direct Smartlink</strong> or <strong>Social Bar</strong>—no custom domain needed! Pays from $5 (USDT, PayPal, Paxful/Mobile Money).
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <a
                  href="https://beta.publishers.adsterra.com/signup"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-bold text-[11px]"
                >
                  <span>Sign Up / Login</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedGuideNetwork('adsterra')}
                  className="text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/30 font-semibold"
                >
                  How to Get Link →
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/40 border border-amber-500/30 space-y-2 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-white text-sm">2. Monetag</span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">Instant Smartlink</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Formerly PropellerAds. Create a <strong>Direct Link (Smartlink)</strong> in 1 click without verifying any domain and paste it below. Minimum payout $5.
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <a
                  href="https://publishers.monetag.com/signUp"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-bold text-[11px]"
                >
                  <span>Sign Up / Login</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedGuideNetwork('monetag')}
                  className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 font-semibold"
                >
                  How to Get Link →
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/40 border border-blue-500/30 space-y-2 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-white text-sm">3. A-Ads</span>
                  <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 text-[10px] font-bold">Zero Approval</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Accepts your <code className="text-emerald-300">.run.app</code> link immediately with <strong>zero domain verification</strong>. Copy their HTML <code className="text-amber-300">&lt;iframe&gt;</code> banner code and paste it below.
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <a
                  href="https://a-ads.com/ad_units/new"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-400 hover:text-blue-300 font-bold text-[11px]"
                >
                  <span>Create Ad Unit</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedGuideNetwork('aads')}
                  className="text-[10px] px-2 py-0.5 rounded bg-blue-500/20 text-blue-200 hover:bg-blue-500/30 font-semibold"
                >
                  How to Get Link →
                </button>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-black/40 border border-purple-500/30 space-y-2 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-white text-sm">4. HilltopAds</span>
                  <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-bold">Video Player Ads</span>
                </div>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Built specifically for movie streaming sites. High CPM video pre-roll ads, In-Page Push, and Direct Smartlinks.
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <a
                  href="https://hilltopads.com/signup"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-purple-400 hover:text-purple-300 font-bold text-[11px]"
                >
                  <span>Sign Up / Login</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setSelectedGuideNetwork('hilltopads')}
                  className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 hover:bg-purple-500/30 font-semibold"
                >
                  How to Get Link →
                </button>
              </div>
            </div>
          </div>

          {/* INTERACTIVE STEP-BY-STEP GUIDE: HOW TO SIGN IN & GET YOUR AD LINK */}
          <div className="p-5 rounded-2xl bg-black/60 border border-amber-500/40 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <h4 className="text-sm font-black text-white">
                    Step-by-Step Guide: How to Sign Into an Ad Company & Get Your Link
                  </h4>
                  <p className="text-[11px] text-zinc-400">
                    Choose an option below to see the exact steps to sign in, generate your ad link, and paste it here:
                  </p>
                </div>
              </div>

              {/* Network Guide Selector Pills */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedGuideNetwork('uganda_payout')}
                  className={`px-3 py-1.5 rounded-xl font-black transition ${
                    selectedGuideNetwork === 'uganda_payout'
                      ? 'bg-gradient-to-r from-amber-400 to-red-500 text-black shadow-lg'
                      : 'bg-amber-500/15 border border-amber-500/30 text-amber-300 hover:bg-amber-500/25'
                  }`}
                >
                  🇺🇬 Easy Payout in Uganda (MTN / Airtel)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedGuideNetwork('aads')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition ${
                    selectedGuideNetwork === 'aads'
                      ? 'bg-blue-500 text-black'
                      : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  1. A-Ads (No Login • $1 Payout)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedGuideNetwork('adsterra')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition ${
                    selectedGuideNetwork === 'adsterra'
                      ? 'bg-emerald-500 text-black'
                      : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  2. Adsterra ($5 Payout)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedGuideNetwork('monetag')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition ${
                    selectedGuideNetwork === 'monetag'
                      ? 'bg-amber-500 text-black'
                      : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  3. Monetag ($5 Payout)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedGuideNetwork('whatsapp')}
                  className={`px-3 py-1.5 rounded-xl font-bold transition ${
                    selectedGuideNetwork === 'whatsapp'
                      ? 'bg-red-500 text-white'
                      : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  4. Direct WhatsApp / MoMo Link
                </button>
              </div>
            </div>

            {/* Copyable Website URL Box + Exact Copy-Paste Cheat Sheet for Every Registration / Login Field */}
            <div className="p-4 rounded-2xl bg-emerald-950/20 border border-emerald-500/40 space-y-3 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                <div>
                  <h5 className="font-black text-emerald-300 text-xs sm:text-sm">
                    📋 How to Fill Every Field on the Ad Company Sign-Up / Login Form (Click Any Box to Copy!)
                  </h5>
                  <p className="text-[11px] text-zinc-300 mt-0.5">
                    When you open Adsterra or Monetag in Chrome, their form asks for <strong>"Login"</strong> (this means a short username with <strong>no spaces and no @ symbol</strong>). Copy and paste these exact values into their boxes:
                  </p>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const cleanPhone = whatsappNumber.replace(/[^0-9]/g, '') || '256700000000';
                    const defaultLink = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(whatsappMessage)}`;
                    const nextSmartlink = smartlinkUrl.trim() || defaultLink;
                    const nextVideo =
                      preRollVideoUrl.trim() ||
                      'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
                    const nextSponsor = preRollSponsor.trim() || 'KAZINGA CASE SAGA VIP';
                    const nextTitle = preRollTitle.trim() || 'Watch & Download Latest Translated Movies in HD';

                    setEnabled(true);
                    setSmartlinkUrl(nextSmartlink);
                    setPreRollAdsEnabled(true);
                    setPreRollVideoUrl(nextVideo);
                    setPreRollSponsor(nextSponsor);
                    setPreRollTitle(nextTitle);
                    setPreRollClickUrl(nextSmartlink);
                    setBannerAdsEnabled(true);
                    setBannerAdLinkUrl(nextSmartlink);

                    await updateAdsConfig({
                      enabled: true,
                      adNetwork,
                      smartlinkUrl: nextSmartlink,
                      customAdScript: customAdScript.trim(),
                      customBannerHtml: customBannerHtml.trim(),
                      adsenseClientId: adsenseClientId.trim(),
                      adsenseAutoAds,
                      preRollAdsEnabled: true,
                      preRollVideoUrl: nextVideo,
                      preRollTitle: nextTitle,
                      preRollSponsor: nextSponsor,
                      preRollClickUrl: nextSmartlink,
                      preRollDurationSeconds: Number(preRollDurationSeconds) || 12,
                      preRollSkipAfterSeconds: Number(preRollSkipAfterSeconds) || 5,
                      bannerAdsEnabled: true,
                      bannerAdTitle: bannerAdTitle.trim() || 'KAZINGA CASE SAGA Official Sponsor',
                      bannerAdSubtitle:
                        bannerAdSubtitle.trim() || 'Advertise your business or watch VIP translated cinema in HD',
                      bannerAdImageUrl: bannerAdImageUrl.trim(),
                      bannerAdLinkUrl: nextSmartlink,
                      bannerAdBadge: bannerAdBadge.trim() || 'SPONSORED'
                    });

                    setSaveMessage({
                      type: 'success',
                      text: 'All Ad Fields Auto-Filled & Activated! Your Pre-Roll Video Ads and Sponsored Banners are now live across the website.'
                    });
                  }}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-400 hover:from-amber-400 hover:to-emerald-300 text-black font-black text-xs flex items-center gap-1.5 shrink-0 shadow-lg cursor-pointer"
                >
                  <Zap className="w-4 h-4 fill-black" />
                  <span>⚡ 1-Click Auto-Fill All Fields For Me</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {/* Field 1: Email */}
                <div className="p-2.5 rounded-xl bg-black/60 border border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-zinc-400 block">1. Field: "Email"</span>
                    <p className="font-mono font-bold text-white truncate">kalululawrence59@gmail.com</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText('kalululawrence59@gmail.com')}
                    className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-emerald-300 text-[10px] font-bold shrink-0"
                  >
                    Copy
                  </button>
                </div>

                {/* Field 2: Full Name */}
                <div className="p-2.5 rounded-xl bg-black/60 border border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-zinc-400 block">2. Field: "Full Name"</span>
                    <p className="font-mono font-bold text-white truncate">Lawrence Kalulu</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText('Lawrence Kalulu')}
                    className="px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-emerald-300 text-[10px] font-bold shrink-0"
                  >
                    Copy
                  </button>
                </div>

                {/* Field 3: Login (Username) */}
                <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-amber-300 font-bold block">
                      3. Field: "Login" (Username - No @ or spaces!)
                    </span>
                    <p className="font-mono font-black text-amber-200 truncate">kalululawrence59</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText('kalululawrence59')}
                    className="px-2 py-1 rounded bg-amber-500 text-black text-[10px] font-black shrink-0"
                  >
                    Copy Login
                  </button>
                </div>

                {/* Field 4: Messenger */}
                <div className="p-2.5 rounded-xl bg-black/60 border border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-zinc-400 block">4. Field: "Messenger / Contact"</span>
                    <p className="font-semibold text-white truncate">Choose WhatsApp → Enter Phone #</p>
                  </div>
                </div>

                {/* Field 5: Payment Method */}
                <div className="p-2.5 rounded-xl bg-black/60 border border-white/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-zinc-400 block">5. Field: "Payment Method"</span>
                    <p className="font-semibold text-white truncate">Choose PayPal, USDT, or Bank</p>
                  </div>
                </div>

                {/* Field 6: Website URL */}
                <div className="p-2.5 rounded-xl bg-black/60 border border-emerald-500/30 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] text-emerald-300 font-bold block">6. Field: "Website / Page URL"</span>
                    <p className="font-mono text-emerald-200 text-[10px] truncate">{myWebsiteUrl}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(myWebsiteUrl);
                      setCopiedSiteUrl(true);
                      setTimeout(() => setCopiedSiteUrl(false), 2500);
                    }}
                    className="px-2 py-1 rounded bg-emerald-500 text-black text-[10px] font-black shrink-0"
                  >
                    {copiedSiteUrl ? 'Copied!' : 'Copy URL'}
                  </button>
                </div>
              </div>
            </div>

            {selectedGuideNetwork === 'uganda_payout' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {/* Option A: Direct MTN MoMo & Airtel Money Sponsor Ads */}
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/20 via-black/70 to-black/80 border-2 border-amber-500/50 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-amber-400 text-black font-black text-[10px]">
                        #1 FASTEST IN UGANDA (INSTANT UGX)
                      </span>
                      <span className="text-[10px] font-bold text-emerald-400">$0 Minimum</span>
                    </div>
                    <h5 className="font-black text-white text-sm">
                      Direct MTN MoMo & Airtel Money Ads
                    </h5>
                    <p className="text-[11px] text-zinc-300 leading-relaxed">
                      Receive <strong>100% of ad money directly on your MTN Mobile Money or Airtel Money phone number</strong>! Ugandan shops, VJs, and VIP viewers click your ad, send UGX to your phone, and WhatsApp you immediately.
                    </p>
                    <p className="text-[10px] text-amber-300 font-semibold">
                      ✓ No foreign bank needed • Instant cash on your phone
                    </p>
                  </div>

                  {/* Option B: A-Ads (No Login Required + $1 Cashout to MTN MoMo via Binance/YellowCard) */}
                  <div className="p-4 rounded-2xl bg-black/60 border border-blue-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-blue-500 text-black font-black text-[10px]">
                        #2 NO LOGIN FORM NEEDED
                      </span>
                      <span className="text-[10px] font-bold text-blue-300">$1 Min Payout</span>
                    </div>
                    <h5 className="font-black text-white text-sm">
                      A-Ads.com → Cashout to MTN / Airtel
                    </h5>
                    <p className="text-[11px] text-zinc-300 leading-relaxed">
                      <strong>No sign-up or login form required!</strong> Go to{' '}
                      <a
                        href="https://a-ads.com/ad_units/new"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-400 underline font-bold"
                      >
                        a-ads.com/ad_units/new
                      </a>
                      , paste your website URL, and copy the banner code. Withdraw starting at just <strong>$1 USD</strong> in USDT to <strong>Binance P2P Uganda</strong> or <strong>Yellow Card</strong> → instant <strong>MTN MoMo / Airtel Money</strong>!
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedGuideNetwork('aads')}
                      className="text-[11px] font-bold text-blue-400 hover:text-blue-300 underline"
                    >
                      See 3-Step A-Ads Setup →
                    </button>
                  </div>

                  {/* Option C: Monetag / Adsterra / Google AdSense Uganda Bank */}
                  <div className="p-4 rounded-2xl bg-black/60 border border-emerald-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-emerald-500 text-black font-black text-[10px]">
                        #3 HIGHEST CPM ($5 MIN)
                      </span>
                      <span className="text-[10px] font-bold text-emerald-300">USDT / Bank / PayPal</span>
                    </div>
                    <h5 className="font-black text-white text-sm">
                      Adsterra & Monetag (Uganda Cashout)
                    </h5>
                    <p className="text-[11px] text-zinc-300 leading-relaxed">
                      Both <strong>Adsterra</strong> and <strong>Monetag</strong> accept Ugandan publishers with instant approval. Choose <strong>USDT (TRC20)</strong> ($5 min payout) to cash out to <strong>MTN/Airtel Money</strong> via Binance P2P, or choose <strong>Bank Transfer</strong> to <strong>Stanbic, Centenary, or Equity Bank Uganda</strong>.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSelectedGuideNetwork('adsterra')}
                      className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 underline"
                    >
                      See Adsterra Setup →
                    </button>
                  </div>
                </div>

                {/* Instant MTN Mobile Money / Airtel Money Ad Setup Box */}
                <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-red-500/10 to-emerald-500/15 border border-amber-500/40 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h5 className="font-black text-white text-xs sm:text-sm">
                        🇺🇬 Set Up Direct MTN Mobile Money / Airtel Money Sponsor Banner & Pre-Roll Ad (1-Click)
                      </h5>
                      <p className="text-[11px] text-zinc-300">
                        Enter your Ugandan phone number below. Viewers and local businesses who click your Banner or Video Ad will see your MTN/Airtel payment details and message you on WhatsApp:
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="text-[10px] font-bold text-amber-300 block mb-1">
                        Your MTN / Airtel Phone Number
                      </label>
                      <input
                        type="text"
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="e.g. 256770000000"
                        className="w-full bg-black/70 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-zinc-300 block mb-1">
                        Registered MoMo / Airtel Name
                      </label>
                      <input
                        type="text"
                        value={momoName}
                        onChange={(e) => setMomoName(e.target.value)}
                        placeholder="Lawrence Kalulu"
                        className="w-full bg-black/70 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="text-[10px] font-bold text-zinc-300 block mb-1">
                        Ad / VIP Rate (UGX)
                      </label>
                      <input
                        type="text"
                        value={momoRate}
                        onChange={(e) => setMomoRate(e.target.value)}
                        placeholder="UGX 10,000"
                        className="w-full bg-black/70 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={async () => {
                          const cleanPhone = whatsappNumber.replace(/[^0-9]/g, '') || '256700000000';
                          const msg = `Hello ${momoName}! I want to pay ${momoRate} via MTN Mobile Money / Airtel Money (${cleanPhone}) for KAZINGA CASE SAGA movies ug.`;
                          const waLink = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`;
                          const nextVideo =
                            preRollVideoUrl.trim() ||
                            'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
                          const nextTitle = `Pay via MTN MoMo / Airtel (${cleanPhone} - ${momoName}) • ${momoRate}`;
                          const nextSubtitle = `Click to WhatsApp & Pay with MTN Mobile Money or Airtel Money (${momoName})`;

                          setEnabled(true);
                          setSmartlinkUrl(waLink);
                          setPreRollAdsEnabled(true);
                          setPreRollVideoUrl(nextVideo);
                          setPreRollSponsor(`MTN MoMo / Airtel • ${momoName}`);
                          setPreRollTitle(nextTitle);
                          setPreRollClickUrl(waLink);
                          setBannerAdsEnabled(true);
                          setBannerAdTitle(`🇺🇬 Advertise or Join VIP via MTN MoMo & Airtel Money (${momoRate})`);
                          setBannerAdSubtitle(nextSubtitle);
                          setBannerAdLinkUrl(waLink);
                          setBannerAdBadge('MTN / AIRTEL UG');

                          await updateAdsConfig({
                            enabled: true,
                            adNetwork,
                            smartlinkUrl: waLink,
                            customAdScript: customAdScript.trim(),
                            customBannerHtml: customBannerHtml.trim(),
                            adsenseClientId: adsenseClientId.trim(),
                            adsenseAutoAds,
                            preRollAdsEnabled: true,
                            preRollVideoUrl: nextVideo,
                            preRollTitle: nextTitle,
                            preRollSponsor: `MTN MoMo / Airtel • ${momoName}`,
                            preRollClickUrl: waLink,
                            preRollDurationSeconds: Number(preRollDurationSeconds) || 12,
                            preRollSkipAfterSeconds: Number(preRollSkipAfterSeconds) || 5,
                            bannerAdsEnabled: true,
                            bannerAdTitle: `🇺🇬 Advertise or Join VIP via MTN MoMo & Airtel Money (${momoRate})`,
                            bannerAdSubtitle: nextSubtitle,
                            bannerAdImageUrl: bannerAdImageUrl.trim(),
                            bannerAdLinkUrl: waLink,
                            bannerAdBadge: 'MTN / AIRTEL UG'
                          });

                          setSaveMessage({
                            type: 'success',
                            text: `🇺🇬 Uganda MTN MoMo & Airtel Money Ads Activated for ${cleanPhone} (${momoName})! All ad clicks now go directly to your WhatsApp & Mobile Money.`
                          });
                        }}
                        className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-emerald-400 hover:from-amber-300 hover:to-emerald-300 text-black font-black text-xs flex items-center justify-center gap-1.5 shadow-lg cursor-pointer"
                      >
                        <Zap className="w-4 h-4 fill-black shrink-0" />
                        <span>Activate MTN / Airtel Ad</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {selectedGuideNetwork === 'adsterra' && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-black/50 border border-emerald-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-black font-black text-[10px]">STEP 1: SIGN UP</span>
                  <p className="font-bold text-white">Sign in as a Publisher</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Go to <a href="https://beta.publishers.adsterra.com/signup" target="_blank" rel="noopener noreferrer" className="text-emerald-400 underline font-bold">Adsterra Publisher Signup</a> (choose <strong>"As a Publisher"</strong>, NOT Advertiser). You can sign in with your Google account or email.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-emerald-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-black font-black text-[10px]">STEP 2: CREATE DIRECT LINK</span>
                  <p className="font-bold text-white">Click "Direct Links" in Menu</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Inside Adsterra Dashboard, look at the left sidebar and click <strong>Direct Links → Create Direct Link</strong>. Choose <strong>Non-Adult</strong> and click <strong>Add</strong>.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-emerald-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-black font-black text-[10px]">STEP 3: COPY YOUR LINK</span>
                  <p className="font-bold text-white">Wait 2 Mins & Click "Copy"</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Once status says <strong>Active</strong>, click <strong>Copy</strong> next to your link (it looks like <code className="text-emerald-300">https://www.effectivegatecpm.com/...</code>).
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-emerald-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-emerald-500 text-black font-black text-[10px]">STEP 4: PASTE BELOW</span>
                  <p className="font-bold text-white">Paste in Box #1 Below & Save</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Paste that link into <strong>"1. Direct Smartlink URL"</strong> right below (and in Pre-Roll / Banner link) and click <strong>Save Advertising Settings</strong>!
                  </p>
                </div>
              </div>
            )}

            {selectedGuideNetwork === 'monetag' && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-black/50 border border-amber-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-amber-500 text-black font-black text-[10px]">STEP 1: SIGN UP</span>
                  <p className="font-bold text-white">Create Monetag Publisher Account</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Open <a href="https://publishers.monetag.com/signUp" target="_blank" rel="noopener noreferrer" className="text-amber-400 underline font-bold">Monetag Publisher Sign Up</a>, select <strong>Individual</strong>, and verify your email.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-amber-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-amber-500 text-black font-black text-[10px]">STEP 2: CLICK DIRECT LINK</span>
                  <p className="font-bold text-white">Choose "Direct Link" (No Site Verification!)</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    In the left menu, click <strong>Direct Links → + Add Direct Link</strong>. You do <strong>not</strong> need to verify a domain for Direct Links!
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-amber-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-amber-500 text-black font-black text-[10px]">STEP 3: GET TAG / LINK</span>
                  <p className="font-bold text-white">Copy the Generated Direct URL</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Click <strong>Get Tag</strong> and copy the URL (starts with <code className="text-amber-300">https://...</code>).
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-amber-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-amber-500 text-black font-black text-[10px]">STEP 4: PASTE BELOW</span>
                  <p className="font-bold text-white">Paste into Box #1 Below</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Paste the link into <strong>"1. Direct Smartlink URL"</strong> below and click <strong>Save Advertising Settings</strong>.
                  </p>
                </div>
              </div>
            )}

            {selectedGuideNetwork === 'aads' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-black/50 border border-blue-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-blue-500 text-black font-black text-[10px]">STEP 1: OPEN A-ADS</span>
                  <p className="font-bold text-white">No Account Required to Start</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Open <a href="https://a-ads.com/ad_units/new" target="_blank" rel="noopener noreferrer" className="text-blue-400 underline font-bold">a-ads.com/ad_units/new</a> and choose <strong>Website</strong>.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-blue-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-blue-500 text-black font-black text-[10px]">STEP 2: PASTE YOUR SITE URL</span>
                  <p className="font-bold text-white">Enter Your .run.app Link</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Paste your copied Website URL (<code className="text-emerald-300">{myWebsiteUrl}</code>) into Page URL and click <strong>Create Ad Unit</strong>.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-blue-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-blue-500 text-black font-black text-[10px]">STEP 3: COPY HTML CODE</span>
                  <p className="font-bold text-white">Paste into Box #3 Below</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Copy the <code className="text-amber-300">&lt;iframe ...&gt;&lt;/iframe&gt;</code> code they give you and paste it into <strong>"3. HTML Banner Code"</strong> below!
                  </p>
                </div>
              </div>
            )}

            {selectedGuideNetwork === 'hilltopads' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-black/50 border border-purple-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-purple-500 text-white font-black text-[10px]">STEP 1: SIGN UP</span>
                  <p className="font-bold text-white">Sign Up as Publisher on HilltopAds</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Go to <a href="https://hilltopads.com/signup" target="_blank" rel="noopener noreferrer" className="text-purple-400 underline font-bold">HilltopAds Signup</a> and select <strong>Publisher</strong>.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-purple-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-purple-500 text-white font-black text-[10px]">STEP 2: ADD DIRECT LINK ZONE</span>
                  <p className="font-bold text-white">Manage Site & Zones → Direct Link</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Create a <strong>Direct / Smartlink Zone</strong> or <strong>Video VAST / Pre-Roll</strong> link inside your HilltopAds dashboard.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/50 border border-purple-500/30 space-y-1.5">
                  <span className="px-2 py-0.5 rounded bg-purple-500 text-white font-black text-[10px]">STEP 3: PASTE LINK BELOW</span>
                  <p className="font-bold text-white">Paste into Box #1 Below</p>
                  <p className="text-[11px] text-zinc-400 leading-relaxed">
                    Copy your HilltopAds Direct Link URL and paste it into <strong>"1. Direct Smartlink URL"</strong> below.
                  </p>
                </div>
              </div>
            )}

            {selectedGuideNetwork === 'whatsapp' && (
              <div className="p-4 rounded-xl bg-black/60 border border-red-500/40 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-black text-white text-sm">
                      Instant WhatsApp / Local Sponsor Ad Link Generator (No External Ad Account Needed!)
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      Want viewers who click your ads to message your WhatsApp business, buy VIP movies, or contact your sponsor directly? Enter your phone number below to generate the link automatically:
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-zinc-300 block">WhatsApp Phone Number (with country code)</label>
                    <input
                      type="text"
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="e.g. 256700000000"
                      className="w-full bg-black/70 border border-white/15 rounded-xl px-3 py-2 text-xs text-white font-mono"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-semibold text-zinc-300 block">Pre-filled Message When Viewer Clicks Ad</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={whatsappMessage}
                        onChange={(e) => setWhatsappMessage(e.target.value)}
                        className="flex-1 bg-black/70 border border-white/15 rounded-xl px-3 py-2 text-xs text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const cleanPhone = whatsappNumber.replace(/[^0-9]/g, '') || '256700000000';
                          const genUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(whatsappMessage)}`;
                          setSmartlinkUrl(genUrl);
                          setBannerAdLinkUrl(genUrl);
                          setPreRollClickUrl(genUrl);
                          setSaveMessage({
                            type: 'success',
                            text: `Generated Ad Link (${genUrl}) and filled it into Smartlink, Pre-Roll Ad, and Banner Ad! Click "Save Advertising Settings" below.`
                          });
                        }}
                        className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs rounded-xl flex items-center gap-1.5 shrink-0 shadow"
                      >
                        <Zap className="w-3.5 h-3.5 fill-black" />
                        <span>Generate & Fill Ad Link</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Direct Integration Inputs for Adsterra / Monetag / A-Ads */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-emerald-300 block">
                1. Direct Smartlink URL (Adsterra / Monetag)
              </label>
              <input
                type="url"
                value={smartlinkUrl}
                onChange={(e) => setSmartlinkUrl(e.target.value)}
                placeholder="https://www.highratecpm.com/..."
                className="w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500"
              />
              <p className="text-[11px] text-zinc-400">
                Works on your <code className="text-emerald-400">.run.app</code> link right now! Every banner click opens this monetized Smartlink.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-amber-300 block">
                2. Ad Network Script (Social Bar / MultiTag)
              </label>
              <input
                type="text"
                value={customAdScript}
                onChange={(e) => setCustomAdScript(e.target.value)}
                placeholder="<script type='text/javascript' src='//...'></script>"
                className="w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-amber-500"
              />
              <p className="text-[11px] text-zinc-400">
                Paste your Adsterra Social Bar, Popunder, or Monetag script tag to load automatically across your site.
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-blue-300 block">
                3. HTML Banner Code (A-Ads / Adsterra Banner)
              </label>
              <input
                type="text"
                value={customBannerHtml}
                onChange={(e) => setCustomBannerHtml(e.target.value)}
                placeholder="<iframe data-aa='...' src='//ad.a-ads.com/...'></iframe>"
                className="w-full bg-black/50 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
              />
              <p className="text-[11px] text-zinc-400">
                Paste an A-Ads or Adsterra HTML banner snippet to display live inside your homepage banner slots.
              </p>
            </div>
          </div>
        </div>

        {/* SECTION 1: GOOGLE ADSENSE INTEGRATION */}
        <div className="bg-[#121824] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">Google AdSense Integration</h3>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 text-[10px] font-mono">
                  Official Network
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Enter your Google AdSense Publisher ID to automatically inject the official Google AdSense script into your streaming site.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadAdsTxt}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-zinc-300 rounded-xl text-xs flex items-center gap-1.5 border border-white/10 shrink-0 transition"
              title="Download ads.txt file for root domain"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Get ads.txt</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-zinc-200 block">
                Google AdSense Publisher Client ID
              </label>
              <input
                type="text"
                value={adsenseClientId}
                onChange={(e) => setAdsenseClientId(e.target.value)}
                placeholder="ca-pub-1234567890123456"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 font-mono text-[11px]"
              />
              <p className="text-[11px] text-zinc-500">
                Found in your Google AdSense Dashboard under <strong>Account → Settings → Publisher ID</strong>. Automatically updates <code className="text-emerald-400">/ads.txt</code> and injects the <code className="text-amber-300">google-adsense-account</code> meta tag.
              </p>
            </div>

            <div className="space-y-3 bg-black/20 border border-white/5 rounded-2xl p-4">
              <span className="text-xs font-semibold text-zinc-200 block">How to verify this site with Google AdSense:</span>
              <ol className="text-[11px] text-zinc-400 space-y-1.5 list-decimal pl-4">
                <li>Connect a <strong>Top-Level Custom Domain</strong> (like <code className="text-emerald-400">tumutenderezesdamusic.site</code>) using the guide below.</li>
                <li>In <strong>Google AdSense → Sites → Add Site</strong>, enter your custom domain (do not enter the <code className="text-rose-400">.run.app</code> subdomain).</li>
                <li>Paste your <strong>Publisher ID</strong> on the left and click <strong>Save Advertising Settings</strong>.</li>
                <li>Your app automatically serves <a href="/ads.txt" target="_blank" rel="noopener noreferrer" className="text-amber-400 underline">/ads.txt</a> and <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="text-amber-400 underline">/robots.txt</a> for instant Google verification.</li>
              </ol>
            </div>
          </div>

          {/* CUSTOM DOMAIN GUIDE FOR GOOGLE ADSENSE APPROVAL */}
          <div className="mt-4 pt-5 border-t border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>How to Connect Your Domain (InfinityFree, Cloudflare, or Custom Registrar)</span>
                </h4>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Point your domain (<code className="text-emerald-400">.com</code>, <code className="text-emerald-400">.ug</code>, <code className="text-emerald-400">.org</code>, or InfinityFree subdomain) to your TUMUTENDEREZE SDA MUSIC streaming platform:
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[10px]">
                  STEP 1: DOMAIN REGISTRATION / INFINITYFREE
                </span>
                <p className="font-bold text-white">Your TUMUTENDEREZE SDA MUSIC Domain</p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Use your domain from <strong>InfinityFree</strong>, <strong>Namecheap</strong>, or <strong>Cloudflare</strong> such as:
                </p>
                <ul className="text-[11px] font-mono text-emerald-400 space-y-1 pl-3 list-disc">
                  <li>tumutenderezesdamusic.site</li>
                  <li>www.tumutenderezesdamusic.site</li>
                </ul>
              </div>

              <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                <span className="px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 font-bold text-[10px]">
                  STEP 2: LINK DOMAIN TO THIS APP
                </span>
                <p className="font-bold text-white">Connect via Cloud Run or Cloudflare</p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  In <strong>Google Cloud Console → Cloud Run → Manage Custom Domains</strong>, click <strong>Add Mapping</strong> and select your domain, OR use a <strong>Cloudflare Worker / Origin Rule</strong> pointing to:
                </p>
                <code className="block p-2 rounded-lg bg-black/60 border border-white/10 text-[10px] text-amber-300 font-mono break-all">
                  ais-pre-ttqy2gcctldett6kscqan7-283554552925.europe-west2.run.app
                </code>
              </div>

              <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2">
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold text-[10px]">
                  STEP 3: SUBMIT TO GOOGLE ADSENSE
                </span>
                <p className="font-bold text-white">Built-In AdSense Compliance</p>
                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  Your app already includes everything Google's review bot checks:
                </p>
                <ul className="text-[11px] text-zinc-300 space-y-1">
                  <li>✅ Live <code className="text-emerald-400">/ads.txt</code> & <code className="text-emerald-400">/robots.txt</code></li>
                  <li>✅ <code className="text-emerald-400">&lt;meta name="google-adsense-account"&gt;</code></li>
                  <li>✅ Privacy Policy, Terms & DMCA in Footer</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2: VIDEO PRE-ROLL COMMERCIALS (AVOD) */}
        <div className="bg-[#121824] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">Video Pre-Roll Commercials (AVOD)</h3>
                <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 text-[10px] font-mono">
                  High CPM
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Plays a short commercial before films start with countdown timer, "Skip Ad in 5s", and sponsor click-through link.
              </p>
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={preRollAdsEnabled}
                onChange={(e) => setPreRollAdsEnabled(e.target.checked)}
                className="w-4 h-4 accent-red-600 rounded"
              />
              <span className="text-xs font-semibold text-zinc-300">Enable Pre-Roll</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 md:col-span-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-200">Commercial Video Stream URL (MP4 / WebM)</label>
                <label className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold cursor-pointer flex items-center gap-1.5 transition shadow">
                  <Upload className="w-3 h-3" />
                  <span>
                    {isUploadingPreRollVideo
                      ? `Uploading Ad Video (${preRollUploadPct}%)...`
                      : 'Upload Ad Video from Device & Generate Link'}
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const file = e.target.files[0];
                        setIsUploadingPreRollVideo(true);
                        setPreRollUploadPct(0);
                        try {
                          const res = await uploadToBuiltInServer(
                            file,
                            `ad_commercial_${file.name}`,
                            (prog) => setPreRollUploadPct(prog.percent)
                          );
                          setPreRollVideoUrl(res.downloadUrl);
                          setSaveMessage({
                            type: 'success',
                            text: `Commercial video uploaded 100% and link generated: ${res.downloadUrl}`
                          });
                        } catch (_) {} finally {
                          setIsUploadingPreRollVideo(false);
                        }
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="url"
                value={preRollVideoUrl}
                onChange={(e) => setPreRollVideoUrl(e.target.value)}
                placeholder="Upload commercial video above or paste https://.../commercial.mp4"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-red-500 font-mono text-[11px]"
              />
              <div className="flex items-center gap-2 pt-1 text-[11px] text-zinc-500">
                <span>Quick demo ad:</span>
                <button
                  type="button"
                  onClick={() => setPreRollVideoUrl('https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4')}
                  className="text-red-400 hover:underline"
                >
                  KAZINGA CASE SAGA VIP 4K Commercial (Sample)
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200">Sponsor Brand / Network Name</label>
              <input
                type="text"
                value={preRollSponsor}
                onChange={(e) => setPreRollSponsor(e.target.value)}
                placeholder="e.g. KAZINGA CASE SAGA Premium, MTN Uganda, Airtel"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-red-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200">Commercial Title / Headline</label>
              <input
                type="text"
                value={preRollTitle}
                onChange={(e) => setPreRollTitle(e.target.value)}
                placeholder="e.g. Watch in 4K HDR Ad-Free with VIP Pass"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-red-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200">Sponsor Destination Link URL</label>
              <input
                type="url"
                value={preRollClickUrl}
                onChange={(e) => setPreRollClickUrl(e.target.value)}
                placeholder="https://google.com or affiliate partner link"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-red-500 font-mono text-[11px]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-200">Total Duration (s)</label>
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={preRollDurationSeconds}
                  onChange={(e) => setPreRollDurationSeconds(Number(e.target.value))}
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-200">Skippable After (s)</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={preRollSkipAfterSeconds}
                  onChange={(e) => setPreRollSkipAfterSeconds(Number(e.target.value))}
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-red-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 3: SPONSORED DISPLAY BANNERS */}
        <div className="bg-[#121824] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-white">Sponsored Display Banners</h3>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-mono">
                  Catalog & Feed
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-1">
                Custom banner advertisements rendered seamlessly between movie shelves and leaderboards.
              </p>
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bannerAdsEnabled}
                onChange={(e) => setBannerAdsEnabled(e.target.checked)}
                className="w-4 h-4 accent-amber-500 rounded"
              />
              <span className="text-xs font-semibold text-zinc-300">Enable Banners</span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200">Banner Headline</label>
              <input
                type="text"
                value={bannerAdTitle}
                onChange={(e) => setBannerAdTitle(e.target.value)}
                placeholder="e.g. Upgrade to KAZINGA CASE SAGA VIP Plus"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200">Badge Label</label>
              <input
                type="text"
                value={bannerAdBadge}
                onChange={(e) => setBannerAdBadge(e.target.value)}
                placeholder="SPONSORED, PARTNER, EXCLUSIVE"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono text-[11px]"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-semibold text-zinc-200">Banner Subtitle / Value Proposition</label>
              <input
                type="text"
                value={bannerAdSubtitle}
                onChange={(e) => setBannerAdSubtitle(e.target.value)}
                placeholder="Unlimited 4K HDR Streaming • Multi-device • Zero Interruptions"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-zinc-200">Banner Image</label>
                <label className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-[11px] font-bold cursor-pointer flex items-center gap-1.5 transition shadow">
                  <Upload className="w-3 h-3" />
                  <span>{isUploadingBannerImg ? 'Uploading...' : 'Insert from Device'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      if (e.target.files && e.target.files[0]) {
                        const file = e.target.files[0];
                        setIsUploadingBannerImg(true);
                        try {
                          const url = await startBackgroundImageUpload(
                            file,
                            `Ad Banner: ${file.name}`,
                            (uploadedUrl) => setBannerAdImageUrl(uploadedUrl),
                            false
                          );
                          setBannerAdImageUrl(url);
                        } catch (_) {} finally {
                          setIsUploadingBannerImg(false);
                        }
                      }
                    }}
                    className="hidden"
                  />
                </label>
              </div>
              <input
                type="text"
                value={bannerAdImageUrl}
                onChange={(e) => setBannerAdImageUrl(e.target.value)}
                placeholder="Upload from device above or paste image URL..."
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono text-[11px]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-200">Target Sponsor / Affiliate Link</label>
              <input
                type="url"
                value={bannerAdLinkUrl}
                onChange={(e) => setBannerAdLinkUrl(e.target.value)}
                placeholder="https://sponsor.com/deal"
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono text-[11px]"
              />
            </div>
          </div>

          {/* Live Preview */}
          <div className="pt-2 border-t border-white/5 space-y-2">
            <span className="text-[11px] font-semibold text-zinc-400 block uppercase tracking-wider">
              Live Banner Preview:
            </span>
            <div className="p-4 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {bannerAdImageUrl && (
                  <img src={bannerAdImageUrl} alt="Preview" className="w-12 h-12 rounded-xl object-cover border border-white/10" />
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-mono bg-amber-500/20 text-amber-300 px-1.5 py-0.5 rounded font-bold">
                      {bannerAdBadge}
                    </span>
                    <h5 className="text-xs font-bold text-white">{bannerAdTitle || 'Sponsored Offer'}</h5>
                  </div>
                  <p className="text-[11px] text-zinc-400 mt-0.5 line-clamp-1">{bannerAdSubtitle || 'Promotional subtitle'}</p>
                </div>
              </div>
              <span className="px-3 py-1.5 bg-amber-500 text-black text-xs font-bold rounded-lg shrink-0">
                Visit
              </span>
            </div>
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex items-center justify-between bg-[#121824] border border-white/10 rounded-2xl p-4 sticky bottom-6 shadow-2xl z-30">
          <div className="text-xs text-zinc-400">
            Changes are saved to Firestore <code className="text-amber-300">site_settings/ads_config</code>.
          </div>
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl shadow-lg flex items-center gap-2 transition"
          >
            {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            <span>{isSaving ? 'Saving Ads Config...' : 'Save Advertising Settings'}</span>
          </button>
        </div>

      </form>
    </div>
  );
};
