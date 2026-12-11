/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { MovieProvider, useMovies } from './context/MovieContext';
import { AdsProvider } from './context/AdsContext';
import {
  isFirestoreWriteQuotaExhausted,
  subscribeFirestoreWriteQuota,
  clearFirestoreWriteQuotaGuard
} from './firebase/config';
import { Navbar } from './components/Navbar';
import { BottomNav, MainAppTab } from './components/BottomNav';
import { HeroSlider } from './components/HeroSlider';
import { PersonalizedHomeShelf } from './components/PersonalizedHomeShelf';
import { MovieSection } from './components/MovieSection';
import { AdBanner } from './components/AdBanner';
import { BackgroundUploadTray } from './components/BackgroundUploadTray';
import { DailyBibleVerseWidget } from './components/DailyBibleVerseWidget';
import { SabbathAlertSection } from './components/SabbathAlertSection';
import { WebsiteLaunchModal } from './components/WebsiteLaunchModal';
import { SettingsPage } from './components/SettingsPage';
import {
  Music,
  Video,
  BookOpen,
  Heart,
  LayoutGrid,
  ShieldAlert,
  Download,
  Check,
  AlertTriangle,
  RefreshCw,
  X,
  Sparkles,
  Share2,
  Settings,
  Mic2
} from 'lucide-react';
import { GenreType, Movie } from './types';

const ForYouSection = lazy(() =>
  import('./components/ForYouSection').then((m) => ({ default: m.ForYouSection }))
);
const GenreExplorer = lazy(() =>
  import('./components/GenreExplorer').then((m) => ({ default: m.GenreExplorer }))
);
const WatchlistPage = lazy(() =>
  import('./components/WatchlistPage').then((m) => ({ default: m.WatchlistPage }))
);
const CommunityFeed = lazy(() =>
  import('./components/CommunityFeed').then((m) => ({ default: m.CommunityFeed }))
);
const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const VideoPlayerModal = lazy(() =>
  import('./components/VideoPlayerModal').then((m) => ({ default: m.VideoPlayerModal }))
);
const MovieDetailModal = lazy(() =>
  import('./components/MovieDetailModal').then((m) => ({ default: m.MovieDetailModal }))
);
const SocialShareModal = lazy(() =>
  import('./components/SocialShareModal').then((m) => ({ default: m.SocialShareModal }))
);
const RecommendModal = lazy(() =>
  import('./components/RecommendModal').then((m) => ({ default: m.RecommendModal }))
);

function SectionLoadingFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex items-center justify-center">
      <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white border border-blue-100 shadow-sm text-xs font-semibold text-[#0B1F4D]">
        <RefreshCw className="w-4 h-4 text-blue-700 animate-spin" />
        <span>Loading view...</span>
      </div>
    </div>
  );
}

function isAudioCatalogTrack(m: Movie): boolean {
  if (m.mediaType === 'audio') return true;
  const url = (m.audioUrl || m.videoUrl || '').toLowerCase();
  return /\.(mp3|wav|m4a|aac|flac|ogg|weba)(\?|$)/.test(url);
}

function MainContent() {
  const urlTabParam =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null;
  const isExplicitAdminRoute =
    urlTabParam === 'admin' || urlTabParam === 'upload' || urlTabParam === 'database' || urlTabParam === 'ads';

  const [currentTab, setCurrentTab] = useState<MainAppTab>(
    isExplicitAdminRoute ? 'admin' : 'home'
  );
  const [adminTab, setAdminTab] = useState<'content' | 'users' | 'analytics' | 'database' | 'ads'>('content');
  const [legalPage, setLegalPage] = useState<'privacy' | 'terms' | 'about' | 'contact' | null>(null);
  const [websiteModalOpen, setWebsiteModalOpen] = useState(false);
  const [moreExpanded, setMoreExpanded] = useState(false);

  const {
    movies,
    isLoadingMovies,
    activeMovie,
    isPlayerMinimized,
    playbackQueue,
    queueLabel,
    minimizePlayer,
    expandPlayer,
    closePlayer,
    playNextTrack,
    playPreviousTrack,
    selectedMovie,
    closeDetail,
    sharingMovie,
    closeShare,
    recommendingMovie,
    closeRecommend,
    setSelectedGenre,
    websiteBackgroundUrl,
    websiteBackgroundOpacity,
    downloadTasks,
    dismissDownloadTask
  } = useMovies();

  const prevTabRef = useRef(currentTab);
  const { isSuspended, isAdmin, isLoading } = useAuth();
  const [quotaPaused, setQuotaPaused] = useState<boolean>(() => isFirestoreWriteQuotaExhausted());
  const [quotaBannerDismissed, setQuotaBannerDismissed] = useState<boolean>(false);

  useEffect(() => {
    setQuotaPaused(isFirestoreWriteQuotaExhausted());
    return subscribeFirestoreWriteQuota((exhausted) => {
      setQuotaPaused(exhausted);
      if (exhausted) setQuotaBannerDismissed(false);
    });
  }, []);

  // Preserve URL query parameter routing for admin tabs
  useEffect(() => {
    if (isLoading) return;
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get('tab');
    if (isAdmin) {
      if (tabParam === 'upload' || tabParam === 'admin') {
        setCurrentTab('admin');
        setAdminTab('content');
      } else if (tabParam === 'database') {
        setCurrentTab('admin');
        setAdminTab('database');
      } else if (tabParam === 'ads') {
        setCurrentTab('admin');
        setAdminTab('ads');
      }
    } else if (currentTab === 'admin') {
      setCurrentTab('home');
    }
  }, [movies, isAdmin, isLoading, currentTab]);

  useEffect(() => {
    const handleAttachFromTopBar = () => {
      if (isAdmin) {
        setCurrentTab('admin');
        setAdminTab('content');
      }
    };
    window.addEventListener('kazinga-apply-uploaded-link', handleAttachFromTopBar);
    return () => window.removeEventListener('kazinga-apply-uploaded-link', handleAttachFromTopBar);
  }, [isAdmin]);

  // Automatically minimize expanded player into the Floating Mini Player when switching tabs
  useEffect(() => {
    if (prevTabRef.current !== currentTab) {
      prevTabRef.current = currentTab;
      if (activeMovie && !isPlayerMinimized) {
        minimizePlayer();
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [currentTab, activeMovie, isPlayerMinimized, minimizePlayer]);

  if (isSuspended) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-[#F4F8FF] to-white flex items-center justify-center p-6 text-center text-[#0B1F4D]">
        <div className="max-w-md bg-white border border-blue-100 rounded-3xl p-8 space-y-4 shadow-xl">
          <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="text-xl font-extrabold">Account Suspended</h2>
          <p className="text-xs text-slate-600">
            Your Tumutendereze SDA Music viewer account has been suspended by an administrator. Please contact ministry support.
          </p>
        </div>
      </div>
    );
  }

  // Real Firestore catalog categorization for Homepage Sections
  const sortedNewest = [...movies].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  const audioCatalog = movies.filter(isAudioCatalogTrack);
  const featuredMusicPool = audioCatalog.length > 0 ? audioCatalog : movies;
  const featuredMusic = [...featuredMusicPool]
    .sort((a, b) => (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) || (b.playsCount || 0) - (a.playsCount || 0))
    .slice(0, 6);

  const videoCatalog = sortedNewest.filter((m) => !isAudioCatalogTrack(m));
  const latestVideos = (videoCatalog.length > 0 ? videoCatalog : sortedNewest).slice(0, 4);

  const navigateToGenre = (genre: GenreType | 'All') => {
    setSelectedGenre(genre);
    setCurrentTab('genres');
  };

  const handleSelectBottomTab = (tab: MainAppTab) => {
    if (tab === 'music' || tab === 'videos') {
      setSelectedGenre('All');
    }
    setCurrentTab(tab);
  };

  // Bottom spacing accommodates mobile bottom nav (56px) + optional floating mini-player
  const mainBottomPadding =
    activeMovie && isPlayerMinimized
      ? 'pb-36 md:pb-28'
      : 'pb-20 md:pb-12';

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#F4F8FF] via-white to-[#EFF6FF] text-[#0B1F4D] flex flex-col font-sans selection:bg-amber-300 selection:text-[#0B1F4D] relative">
      {/* Optional subtle uploaded website background */}
      {websiteBackgroundUrl && (
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <img
            src={websiteBackgroundUrl}
            alt=""
            className="w-full h-full object-cover transition-opacity duration-500"
            style={{ opacity: Math.min(0.18, websiteBackgroundOpacity) }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#F4F8FF]/85 via-white/90 to-[#EFF6FF]/95" />
        </div>
      )}

      {/* Persistent Background Upload Progress Bar */}
      <BackgroundUploadTray />

      {/* Compact Top Header */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        onSelectAdminTab={(tab) => setAdminTab(tab)}
      />

      {quotaPaused && !quotaBannerDismissed && (
        <div className="relative z-20 max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 pt-3">
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#0B1F4D]">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold">
                  Cloud Saves Temporarily Paused (Daily Firestore Write Limit Reached)
                </p>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Music streaming and local playlists continue working normally. Cloud writes reset automatically tomorrow.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  clearFirestoreWriteQuotaGuard();
                  setQuotaPaused(false);
                }}
                className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#0B1F4D] font-bold text-[11px] transition"
              >
                Retry Cloud Sync
              </button>
              <button
                type="button"
                onClick={() => setQuotaBannerDismissed(true)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0B1F4D] hover:bg-amber-100 transition"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className={`flex-1 relative z-10 ${mainBottomPadding}`}>
        {/* TAB 1: MOBILE-FIRST HOMEPAGE */}
        {currentTab === 'home' && (
          <div className="space-y-5 sm:space-y-7">
            {/* 1. Hero Banner (SDA Choir Photography, Branding, Worship Tagline, Play Music CTA) */}
            <HeroSlider
              movies={movies}
              onBrowseMusic={() => {
                setSelectedGenre('All');
                setCurrentTab('music');
              }}
            />

            {/* 2. Quick Navigation (Music, Videos, Gospel, Favorites, More) */}
            <section aria-label="Quick navigation" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
              <div className="grid grid-cols-5 gap-2 sm:gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedGenre('All');
                    setCurrentTab('music');
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 sm:py-3.5 rounded-2xl bg-white hover:bg-blue-50 border border-blue-100 shadow-xs hover:shadow-sm transition-all min-h-[68px] cursor-pointer group"
                >
                  <span className="w-9 h-9 rounded-xl bg-[#0B1F4D] text-amber-400 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Music className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-[#0B1F4D] whitespace-nowrap">
                    Music
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedGenre('All');
                    setCurrentTab('videos');
                  }}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 sm:py-3.5 rounded-2xl bg-white hover:bg-blue-50 border border-blue-100 shadow-xs hover:shadow-sm transition-all min-h-[68px] cursor-pointer group"
                >
                  <span className="w-9 h-9 rounded-xl bg-blue-700 text-white flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Video className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-[#0B1F4D] whitespace-nowrap">
                    Videos
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => navigateToGenre('Choirs & Choral')}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 sm:py-3.5 rounded-2xl bg-white hover:bg-blue-50 border border-blue-100 shadow-xs hover:shadow-sm transition-all min-h-[68px] cursor-pointer group"
                >
                  <span className="w-9 h-9 rounded-xl bg-amber-400 text-[#0B1F4D] flex items-center justify-center group-hover:scale-105 transition-transform">
                    <BookOpen className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-[#0B1F4D] whitespace-nowrap">
                    Gospel
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setCurrentTab('watchlist')}
                  className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 sm:py-3.5 rounded-2xl bg-white hover:bg-blue-50 border border-blue-100 shadow-xs hover:shadow-sm transition-all min-h-[68px] cursor-pointer group"
                >
                  <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 border border-blue-100 flex items-center justify-center group-hover:scale-105 transition-transform">
                    <Heart className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold text-[#0B1F4D] whitespace-nowrap">
                    Favorites
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setMoreExpanded((prev) => !prev)}
                  aria-expanded={moreExpanded}
                  className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-1 sm:py-3.5 rounded-2xl border shadow-xs transition-all min-h-[68px] cursor-pointer group ${
                    moreExpanded
                      ? 'bg-[#0B1F4D] border-[#0B1F4D] text-white'
                      : 'bg-white hover:bg-blue-50 border-blue-100 text-[#0B1F4D]'
                  }`}
                >
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform ${
                      moreExpanded ? 'bg-amber-400 text-[#0B1F4D]' : 'bg-blue-50 text-[#0B1F4D]'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4" />
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold whitespace-nowrap">
                    More
                  </span>
                </button>
              </div>

              {/* Expandable More Quick Links Strip */}
              {moreExpanded && (
                <div className="mt-3 p-3 rounded-2xl bg-white border border-blue-100 shadow-sm grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => navigateToGenre('Acapella & Quartets')}
                    className="px-3 py-2.5 rounded-xl bg-blue-50/70 hover:bg-blue-100 text-xs font-bold text-[#0B1F4D] flex items-center gap-2 min-h-[44px]"
                  >
                    <Mic2 className="w-4 h-4 text-blue-700 shrink-0" />
                    <span className="truncate">Quartets</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigateToGenre('Hymns & Vespers')}
                    className="px-3 py-2.5 rounded-xl bg-blue-50/70 hover:bg-blue-100 text-xs font-bold text-[#0B1F4D] flex items-center gap-2 min-h-[44px]"
                  >
                    <BookOpen className="w-4 h-4 text-blue-700 shrink-0" />
                    <span className="truncate">Hymns &amp; Vespers</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentTab('foryou')}
                    className="px-3 py-2.5 rounded-xl bg-blue-50/70 hover:bg-blue-100 text-xs font-bold text-[#0B1F4D] flex items-center gap-2 min-h-[44px]"
                  >
                    <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                    <span className="truncate">For You</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentTab('community')}
                    className="px-3 py-2.5 rounded-xl bg-blue-50/70 hover:bg-blue-100 text-xs font-bold text-[#0B1F4D] flex items-center gap-2 min-h-[44px]"
                  >
                    <Share2 className="w-4 h-4 text-blue-700 shrink-0" />
                    <span className="truncate">Community</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentTab('settings')}
                    className="px-3 py-2.5 rounded-xl bg-[#0B1F4D] text-white text-xs font-bold flex items-center gap-2 min-h-[44px] col-span-2 sm:col-span-4 justify-center"
                  >
                    <Settings className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Open Settings, Account &amp; Admin Tools</span>
                  </button>
                </div>
              )}
            </section>

            {/* Loading State while Firestore fetches catalog */}
            {isLoadingMovies && movies.length === 0 ? (
              <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-6">
                <div className="space-y-3">
                  <div className="h-6 w-40 rounded-lg bg-blue-100/80 animate-pulse" />
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-5">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="bg-white rounded-2xl border border-blue-100 p-3 space-y-2.5 animate-pulse">
                        <div className="aspect-square rounded-xl bg-blue-50" />
                        <div className="h-4 bg-blue-100 rounded w-3/4" />
                        <div className="h-3 bg-blue-50 rounded w-1/2" />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : movies.length === 0 ? (
              <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
                <div className="bg-white border border-blue-100 rounded-3xl p-6 sm:p-10 text-center space-y-3 shadow-sm">
                  <Music className="w-10 h-10 text-blue-700 mx-auto" />
                  <h2 className="text-lg font-extrabold text-[#0B1F4D]">Sacred Catalog Ready</h2>
                  <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                    Explore SDA Choirs, Quartets, and Hymns or upload tracks from the Admin Studio.
                  </p>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setAdminTab('content');
                        setCurrentTab('admin');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B1F4D] text-xs font-extrabold"
                    >
                      Open Admin Studio
                    </button>
                  )}
                </div>
              </section>
            ) : (
              <>
                {/* 3. Featured Music (Two-column grid on small phones) */}
                <MovieSection
                  title="Featured Music"
                  subtitle="Choir anthems, quartets & sacred hymns"
                  movies={featuredMusic}
                  layout="grid"
                  variant="music"
                  viewAllLabel="See All"
                  onViewAll={() => {
                    setSelectedGenre('All');
                    setCurrentTab('music');
                  }}
                />

                {/* 4. Latest Videos (Two-column grid on small phones) */}
                <MovieSection
                  title="Latest Videos"
                  subtitle="Choir performances & Sabbath worship videos"
                  movies={latestVideos}
                  layout="grid"
                  variant="video"
                  viewAllLabel="See All"
                  onViewAll={() => {
                    setSelectedGenre('All');
                    setCurrentTab('videos');
                  }}
                />

                {/* 5. Personalized For You Shelf */}
                <PersonalizedHomeShelf onExploreForYou={() => setCurrentTab('foryou')} />
              </>
            )}

            {/* 6. Leaderboard / Sponsored Ad Banner (Preserved) */}
            <AdBanner placement="leaderboard" />

            {/* 7. Preserved Sabbath Alert & Daily Adventist Scripture */}
            <SabbathAlertSection />
            <DailyBibleVerseWidget />
          </div>
        )}

        {/* TAB 2: MUSIC LIBRARY */}
        {currentTab === 'music' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <GenreExplorer mediaFilter="audio" />
          </Suspense>
        )}

        {/* TAB 3: LATEST VIDEOS */}
        {currentTab === 'videos' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <GenreExplorer mediaFilter="video" />
          </Suspense>
        )}

        {/* TAB 4: GENRES / GOSPEL EXPLORER */}
        {currentTab === 'genres' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <GenreExplorer mediaFilter="all" />
          </Suspense>
        )}

        {/* TAB 5: FAVORITES / WATCHLIST */}
        {currentTab === 'watchlist' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <WatchlistPage
              onBrowse={() => {
                setSelectedGenre('All');
                setCurrentTab('music');
              }}
            />
          </Suspense>
        )}

        {/* TAB 6: SETTINGS & MINISTRY HUB */}
        {currentTab === 'settings' && (
          <SettingsPage
            onNavigateTab={setCurrentTab}
            onOpenAdmin={(subTab) => {
              setAdminTab(subTab);
              setCurrentTab('admin');
            }}
            onOpenWebsiteModal={() => setWebsiteModalOpen(true)}
            onOpenLegal={(page) => setLegalPage(page)}
          />
        )}

        {/* TAB 7: FOR YOU PERSONALIZED HUB */}
        {currentTab === 'foryou' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <ForYouSection />
          </Suspense>
        )}

        {/* TAB 8: COMMUNITY RECOMMENDATIONS */}
        {currentTab === 'community' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <CommunityFeed />
          </Suspense>
        )}

        {/* TAB 9: ADMIN DASHBOARD (Strictly Admin Only) */}
        {currentTab === 'admin' && isAdmin && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <AdminDashboard initialTab={adminTab} />
          </Suspense>
        )}
      </main>

      {/* PERSISTENT VIDEO / AUDIO PLAYER + FLOATING MINI-PLAYER (Fixed above mobile bottom nav) */}
      {activeMovie && (
        <Suspense fallback={null}>
          <VideoPlayerModal
            movie={activeMovie}
            isMinimized={isPlayerMinimized}
            onMinimize={minimizePlayer}
            onExpand={expandPlayer}
            onClose={closePlayer}
            onNext={playNextTrack}
            onPrevious={playPreviousTrack}
            queueIndex={Math.max(0, playbackQueue.findIndex((m) => m.id === activeMovie.id))}
            queueLength={playbackQueue.length > 0 ? playbackQueue.length : 1}
            queueLabel={queueLabel}
          />
        </Suspense>
      )}

      {/* Details Modal */}
      {selectedMovie && (
        <Suspense fallback={null}>
          <MovieDetailModal movie={selectedMovie} onClose={closeDetail} />
        </Suspense>
      )}

      {/* Social Share Modal */}
      {sharingMovie && (
        <Suspense fallback={null}>
          <SocialShareModal movie={sharingMovie} onClose={closeShare} />
        </Suspense>
      )}

      {/* Community Recommend Modal */}
      {recommendingMovie && (
        <Suspense fallback={null}>
          <RecommendModal movie={recommendingMovie} onClose={closeRecommend} />
        </Suspense>
      )}

      {/* Deep Navy Clean Footer */}
      <footer className="bg-[#0B1F4D] text-blue-100 pt-8 pb-24 md:pb-10 text-xs border-t border-blue-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl ring-2 ring-amber-400/70 bg-[#08163A] overflow-hidden shrink-0">
                <img
                  src="/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png"
                  alt="Tumutendereze SDA Music"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <span className="text-base font-extrabold text-white tracking-tight block leading-none">
                  Tumutendereze <span className="text-amber-400">SDA Music</span>
                </span>
                <span className="text-[11px] text-blue-200 mt-1 block">
                  Worship · Praise · Be Inspired
                </span>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-4 text-xs font-medium">
              <button type="button" onClick={() => setCurrentTab('music')} className="hover:text-amber-300 transition-colors">Music</button>
              <button type="button" onClick={() => setCurrentTab('videos')} className="hover:text-amber-300 transition-colors">Videos</button>
              <button type="button" onClick={() => navigateToGenre('Choirs & Choral')} className="hover:text-amber-300 transition-colors">Gospel</button>
              <button type="button" onClick={() => setCurrentTab('watchlist')} className="hover:text-amber-300 transition-colors">Favorites</button>
              <button type="button" onClick={() => setCurrentTab('community')} className="hover:text-amber-300 transition-colors">Community</button>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAdminTab('content');
                    setCurrentTab('admin');
                  }}
                  className="text-amber-300 hover:text-amber-200 font-bold transition-colors"
                >
                  Admin Console
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-5 border-t border-blue-900 text-[11px] text-blue-200">
            <p>© {new Date().getFullYear()} Tumutendereze SDA Music · Seventh-day Adventist Sacred Praise.</p>
            <div className="flex items-center flex-wrap gap-4">
              <button type="button" onClick={() => setWebsiteModalOpen(true)} className="text-amber-300 hover:text-amber-200 font-semibold transition-colors">Install App</button>
              <button type="button" onClick={() => setLegalPage('about')} className="hover:text-white transition-colors">About Us</button>
              <button type="button" onClick={() => setLegalPage('privacy')} className="hover:text-white transition-colors">Privacy Policy</button>
              <button type="button" onClick={() => setLegalPage('terms')} className="hover:text-white transition-colors">Terms</button>
              <button type="button" onClick={() => setLegalPage('contact')} className="hover:text-white transition-colors">Contact</button>
            </div>
          </div>
        </div>
      </footer>

      {/* Fixed Mobile Bottom Navigation */}
      <BottomNav currentTab={currentTab} onSelectTab={handleSelectBottomTab} />

      {/* Website & Custom Domain Launch Modal */}
      <WebsiteLaunchModal isOpen={websiteModalOpen} onClose={() => setWebsiteModalOpen(false)} />

      {/* Legal Information Modal */}
      {legalPage && (
        <div className="fixed inset-0 z-50 bg-[#0B1F4D]/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white border border-blue-100 rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-5 shadow-2xl text-[#0B1F4D]">
            <div className="flex items-center justify-between border-b border-blue-100 pb-4">
              <h3 className="text-lg sm:text-xl font-extrabold">
                {legalPage === 'privacy' && 'Privacy Policy & Cookie Disclosure'}
                {legalPage === 'terms' && 'Terms of Service'}
                {legalPage === 'about' && 'About Tumutendereze SDA Music'}
                {legalPage === 'contact' && 'Contact Us & Ministry Support'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalPage(null)}
                className="px-3.5 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-xs font-bold text-[#0B1F4D]"
              >
                Close
              </button>
            </div>

            {legalPage === 'privacy' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <p><strong>Effective Date:</strong> {new Date().getFullYear()}</p>
                <p>At <strong>Tumutendereze SDA Music</strong>, protecting visitor privacy is a core priority. This Privacy Policy describes what information is used to deliver playlists, favorites, and audio streaming.</p>
                <h4 className="text-sm font-bold text-[#0B1F4D] pt-2">Google DoubleClick DART Cookie &amp; AdSense</h4>
                <p>Google is a third-party vendor on our site and uses cookies to serve relevant ads. Visitors may review Google advertising privacy settings at <code className="text-blue-700">https://policies.google.com/technologies/ads</code>.</p>
                <h4 className="text-sm font-bold text-[#0B1F4D] pt-2">Analytics &amp; Personalization</h4>
                <p>Tumutendereze SDA Music uses Firebase Authentication and Firestore strictly to preserve your favorites, playback progress, and ministry catalog analytics. We never sell personal data to third parties.</p>
              </div>
            )}

            {legalPage === 'terms' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <p>By accessing <strong>Tumutendereze SDA Music</strong>, you agree to these Terms of Service.</p>
                <h4 className="text-sm font-bold text-[#0B1F4D] pt-2">Content &amp; Streaming</h4>
                <p>All music and video content on Tumutendereze SDA Music is curated by authorized administrators and Adventist choirs for non-commercial worship and personal devotion.</p>
              </div>
            )}

            {legalPage === 'about' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <p><strong>Tumutendereze SDA Music</strong> is a dedicated digital sanctuary celebrating Seventh-day Adventist choral praise, vocal quartets, church hymnal classics, and youth worship across Uganda and worldwide.</p>
              </div>
            )}

            {legalPage === 'contact' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-600 leading-relaxed">
                <p>For music submissions, choir spotlights, or platform inquiries, contact our ministry team:</p>
                <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-1 text-[#0B1F4D]">
                  <p><strong>Platform:</strong> Tumutendereze SDA Music</p>
                  <p><strong>Region:</strong> Kampala, Uganda &amp; Worldwide Fellowship</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Global In-App Download Progress Toast Stack */}
      {downloadTasks.length > 0 && (
        <div
          className={`fixed right-3 left-3 md:left-auto md:right-5 md:w-96 z-50 space-y-2 pointer-events-none transition-all duration-200 ${
            activeMovie && isPlayerMinimized ? 'bottom-36 md:bottom-24' : 'bottom-16 md:bottom-4'
          }`}
        >
          {downloadTasks.map((task) => {
            const mbDone = (task.receivedBytes / (1024 * 1024)).toFixed(1);
            const mbTotal = task.totalBytes > 0 ? (task.totalBytes / (1024 * 1024)).toFixed(1) : '';
            return (
              <div
                key={task.id}
                className="pointer-events-auto rounded-2xl p-3.5 bg-[#0B1F4D] border border-blue-700 text-white shadow-xl flex items-start gap-3"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    task.status === 'completed'
                      ? 'bg-emerald-500 text-white'
                      : task.status === 'error'
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-amber-400 text-[#0B1F4D]'
                  }`}
                >
                  {task.status === 'completed' ? (
                    <Check className="w-5 h-5" />
                  ) : task.status === 'error' ? (
                    <AlertTriangle className="w-4 h-4" />
                  ) : (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  )}
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold truncate">
                      {task.status === 'completed'
                        ? `Saved "${task.filename}"`
                        : task.status === 'error'
                          ? `Download failed: ${task.title}`
                          : `Downloading "${task.title}"`}
                    </p>
                    <button
                      type="button"
                      onClick={() => dismissDownloadTask(task.id)}
                      className="p-0.5 text-blue-200 hover:text-white transition shrink-0"
                      title="Dismiss"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {task.status === 'downloading' && (
                    <>
                      <div className="w-full h-1.5 bg-white/15 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-amber-400 rounded-full transition-all duration-200"
                          style={{ width: `${Math.max(8, task.percent)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-blue-200 font-mono tabular-nums">
                        {task.percent}% {mbTotal ? `· ${mbDone} / ${mbTotal} MB` : task.receivedBytes > 0 ? `· ${mbDone} MB` : '· Preparing file...'}
                      </p>
                    </>
                  )}

                  {task.status === 'completed' && (
                    <p className="text-[11px] text-emerald-300 flex items-center gap-1">
                      <Download className="w-3 h-3 shrink-0" />
                      <span>Saved to your device</span>
                    </p>
                  )}

                  {task.status === 'error' && (
                    <p className="text-[11px] text-red-300 leading-snug">
                      {task.errorMessage || 'Could not download file.'}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <MovieProvider>
        <AdsProvider>
          <MainContent />
        </AdsProvider>
      </MovieProvider>
    </AuthProvider>
  );
}
