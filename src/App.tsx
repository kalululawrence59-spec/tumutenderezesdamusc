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
import { DesktopSidebar } from './components/DesktopSidebar';
import { BottomNav, MainAppTab } from './components/BottomNav';
import { HeroSlider } from './components/HeroSlider';
import { PersonalizedHomeShelf } from './components/PersonalizedHomeShelf';
import { MovieSection } from './components/MovieSection';
import { AdBanner } from './components/AdBanner';
import { BackgroundUploadTray } from './components/BackgroundUploadTray';
import { DailyBibleVerseWidget } from './components/DailyBibleVerseWidget';
import { SabbathAlertSection } from './components/SabbathAlertSection';
import { ConnectSocialSection } from './components/ConnectSocialSection';
import { WebsiteLaunchModal } from './components/WebsiteLaunchModal';
import { SettingsPage } from './components/SettingsPage';
import {
  Music,
  Video,
  BookOpen,
  ShieldAlert,
  Download,
  Check,
  AlertTriangle,
  RefreshCw,
  X,
  Sparkles,
  Mic2,
  Disc,
  Play,
  Compass,
  Headphones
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
const SermonsPage = lazy(() =>
  import('./components/SermonsPage').then((m) => ({ default: m.SermonsPage }))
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
      <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#0B1221] border border-white/10 shadow-lg text-xs font-semibold text-slate-200">
        <RefreshCw className="w-4 h-4 text-amber-400 animate-spin" />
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

function matchesWorshipGenre(m: Movie, genre: GenreType): boolean {
  if (m.genre === genre || m.category === genre) return true;
  const g = (m.genre || '').toLowerCase();
  const c = (m.category || '').toLowerCase();
  if (genre === 'Choirs & Choral' && (g === 'sda choirs' || c === 'sda choirs')) return true;
  if (genre === 'Acapella & Quartets' && (g === 'quartets & acapella' || c === 'quartets & acapella')) return true;
  if (genre === 'Youth & Praise' && (g === 'youth praise' || c === 'youth praise')) return true;
  return false;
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
  const [adminInitialGenre, setAdminInitialGenre] = useState<GenreType | undefined>(undefined);
  const [legalPage, setLegalPage] = useState<'privacy' | 'terms' | 'about' | 'contact' | null>(null);
  const [websiteModalOpen, setWebsiteModalOpen] = useState(false);
  const [externalSignInOpen, setExternalSignInOpen] = useState(false);

  const {
    movies,
    isLoadingMovies,
    activeMovie,
    isPlayerMinimized,
    playbackQueue,
    queueLabel,
    openPlayer,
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
  const { isSuspended, isAdmin, isLoading, currentUser } = useAuth();
  const verifiedAdmin = isAdmin && Boolean(currentUser);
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
    if (verifiedAdmin) {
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
  }, [movies, verifiedAdmin, isLoading, currentTab]);

  useEffect(() => {
    const handleAttachFromTopBar = () => {
      if (verifiedAdmin) {
        setCurrentTab('admin');
        setAdminTab('content');
      }
    };
    window.addEventListener('kazinga-apply-uploaded-link', handleAttachFromTopBar);
    return () => window.removeEventListener('kazinga-apply-uploaded-link', handleAttachFromTopBar);
  }, [verifiedAdmin]);

  // Automatically minimize expanded player into the Floating Mini Player / Bottom Dock when switching tabs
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
      <div className="min-h-screen bg-[#050811] flex items-center justify-center p-6 text-center text-white">
        <div className="max-w-md bg-[#0B1221] border border-white/15 rounded-3xl p-8 space-y-4 shadow-2xl">
          <ShieldAlert className="w-12 h-12 text-amber-400 mx-auto" />
          <h2 className="text-xl font-extrabold">Account Suspended</h2>
          <p className="text-xs text-slate-400">
            Your Tumutendereze SDA Music viewer account has been suspended by an administrator. Please contact ministry support.
          </p>
        </div>
      </div>
    );
  }

  // Real Firestore catalog categorization for Streaming Shelves
  const isSermonItem = (m: Movie) =>
    (m.genre || '').toLowerCase() === 'sermons' ||
    (m.category || '').toLowerCase() === 'sermons';

  const sortedNewest = [...movies].sort(
    (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
  );

  const sermonCatalog = sortedNewest.filter(isSermonItem);
  const nonSermonCatalog = sortedNewest.filter((m) => !isSermonItem(m));

  const audioCatalog = nonSermonCatalog.filter(isAudioCatalogTrack);
  const musicPool = audioCatalog.length > 0 ? audioCatalog : nonSermonCatalog.length > 0 ? nonSermonCatalog : movies;

  const trendingMusic = [...musicPool]
    .sort(
      (a, b) =>
        (b.playsCount || 0) + (b.viewsCount || 0) - ((a.playsCount || 0) + (a.viewsCount || 0)) ||
        (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0) ||
        b.rating - a.rating
    )
    .slice(0, 12);

  const recentlyAddedMusic = [...musicPool]
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())
    .slice(0, 12);

  const videoCatalog = nonSermonCatalog.filter((m) => !isAudioCatalogTrack(m));
  const latestVideos = (videoCatalog.length > 0 ? videoCatalog : nonSermonCatalog).slice(0, 8);
  const latestSermons = sermonCatalog.slice(0, 8);

  const gospelPlaylists: Array<{
    genre: GenreType;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }> = [
    {
      genre: 'Choirs & Choral',
      title: 'Choirs & Choral',
      subtitle: 'Sanctuary harmonies',
      icon: Mic2,
      accent: 'from-blue-700/40 to-[#0B1221] border-blue-500/30'
    },
    {
      genre: 'Acapella & Quartets',
      title: 'Quartets & Acapella',
      subtitle: 'Four-part vocals',
      icon: Disc,
      accent: 'from-amber-500/25 to-[#0B1221] border-amber-400/30'
    },
    {
      genre: 'Hymns & Vespers',
      title: 'Hymns & Vespers',
      subtitle: 'SDA Church Hymnal',
      icon: BookOpen,
      accent: 'from-indigo-600/35 to-[#0B1221] border-indigo-400/30'
    },
    {
      genre: 'Youth & Praise',
      title: 'Youth & Praise',
      subtitle: 'Camp & AY rallies',
      icon: Sparkles,
      accent: 'from-sky-600/30 to-[#0B1221] border-sky-400/30'
    },
    {
      genre: 'Instrumental Worship',
      title: 'Instrumental',
      subtitle: 'Peaceful devotion',
      icon: Headphones,
      accent: 'from-blue-800/45 to-[#0B1221] border-blue-400/30'
    },
    {
      genre: 'Sermon Melodies',
      title: 'Sermon Melodies',
      subtitle: 'Prayer & scripture',
      icon: Music,
      accent: 'from-amber-600/25 to-[#0B1221] border-amber-500/30'
    },
    {
      genre: 'Sermons',
      title: 'Sermons',
      subtitle: 'Pastoral messages',
      icon: BookOpen,
      accent: 'from-blue-600/35 to-[#0B1221] border-amber-400/35'
    }
  ];

  const navigateToGenre = (genre: GenreType | 'All') => {
    setSelectedGenre(genre);
    setCurrentTab('genres');
  };

  const handleSelectBottomTab = (tab: MainAppTab) => {
    if (tab === 'music' || tab === 'videos' || tab === 'home') {
      setSelectedGenre('All');
    }
    setCurrentTab(tab);
  };

  // Bottom spacing accommodates mobile bottom nav (56px) + mini-player AND desktop 84px full-width bottom player
  const mainBottomPadding =
    activeMovie && isPlayerMinimized
      ? 'pb-36 md:pb-24'
      : 'pb-20 md:pb-12';

  const footerBottomPadding =
    activeMovie && isPlayerMinimized
      ? 'pb-36 md:pb-28'
      : 'pb-24 md:pb-10';

  return (
    <div className="min-h-screen bg-[#050811] text-slate-100 flex font-sans selection:bg-amber-400 selection:text-[#050811] relative overflow-x-clip">
      {/* Optional subtle uploaded website background */}
      {websiteBackgroundUrl && (
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <img
            src={websiteBackgroundUrl}
            alt=""
            className="w-full h-full object-cover transition-opacity duration-500"
            style={{ opacity: Math.min(0.16, websiteBackgroundOpacity) }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#050811]/85 via-[#050811]/92 to-[#050811]" />
        </div>
      )}

      {/* Fixed Desktop Left Sidebar */}
      <DesktopSidebar
        currentTab={currentTab}
        onSelectTab={handleSelectBottomTab}
        onSelectGenre={(g) => setSelectedGenre(g)}
        onOpenAdmin={(subTab) => {
          setAdminTab(subTab);
          setCurrentTab('admin');
        }}
        onOpenWebsiteModal={() => setWebsiteModalOpen(true)}
        onOpenSignIn={() => setExternalSignInOpen(true)}
      />

      {/* Primary Content Column (offset by desktop sidebar width) */}
      <div className="flex-1 min-w-0 flex flex-col md:pl-64 lg:pl-72 relative z-10">
        {/* Persistent Background Upload Progress Bar */}
        <BackgroundUploadTray />

        {/* Sticky Header (Desktop Search Bar + Quick Nav / Mobile Compact Brand + Search + Profile + Menu) */}
        <Navbar
          currentTab={currentTab}
          setCurrentTab={setCurrentTab}
          onSelectAdminTab={(tab) => setAdminTab(tab)}
          externalSignInOpen={externalSignInOpen}
          onCloseExternalSignIn={() => setExternalSignInOpen(false)}
        />

        {quotaPaused && !quotaBannerDismissed && (
          <div className="relative z-20 max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 pt-3">
            <div className="rounded-2xl bg-amber-500/10 border border-amber-400/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-100">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold text-white">
                    Cloud Saves Temporarily Paused (Daily Firestore Write Limit Reached)
                  </p>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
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
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#050811] font-extrabold text-[11px] transition"
                >
                  Retry Cloud Sync
                </button>
                <button
                  type="button"
                  onClick={() => setQuotaBannerDismissed(true)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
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
          {/* TAB 1: STREAMING HOMEPAGE */}
          {currentTab === 'home' && (
            <div className="space-y-5 sm:space-y-7 pt-3 sm:pt-4">
              {/* 1. Featured Choir Banner */}
              <HeroSlider
                movies={movies}
                onBrowseMusic={() => {
                  setSelectedGenre('All');
                  setCurrentTab('music');
                }}
              />

              {/* 2. Gospel Categories & Playlists Shelf */}
              <section aria-label="Gospel categories and playlists" className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
                <div className="flex items-end justify-between gap-3 mb-3">
                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white flex items-center gap-2">
                      <Compass className="w-4 h-4 text-amber-400" />
                      <span>Gospel Categories &amp; Playlists</span>
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Explore curated Adventist choirs, quartets &amp; Sabbath hymnal collections
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToGenre('All')}
                    className="text-xs sm:text-sm font-bold text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap py-1 px-2 rounded-full hover:bg-white/[0.06] cursor-pointer"
                  >
                    Browse All →
                  </button>
                </div>

                <div className="flex gap-2.5 sm:grid sm:grid-cols-3 lg:grid-cols-7 overflow-x-auto pb-1 scrollbar-none -mx-3 px-3 sm:mx-0 sm:px-0">
                  {gospelPlaylists.map((item) => {
                    const Icon = item.icon;
                    const categoryTracks = movies.filter((m) => matchesWorshipGenre(m, item.genre));
                    return (
                      <div
                        key={item.genre}
                        onClick={() => {
                          if (item.genre === 'Sermons') {
                            setCurrentTab('sermons');
                          } else {
                            navigateToGenre(item.genre);
                          }
                        }}
                        className={`group relative min-w-[148px] sm:min-w-0 rounded-2xl bg-gradient-to-br ${item.accent} border p-3.5 cursor-pointer hover:brightness-110 transition-all shadow-lg shadow-black/25 flex flex-col justify-between gap-3`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="w-9 h-9 rounded-xl bg-[#050811]/60 border border-white/10 text-amber-400 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </span>
                          {categoryTracks.length > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openPlayer(categoryTracks[0], categoryTracks, item.title);
                              }}
                              aria-label={`Play ${item.title}`}
                              className="w-8 h-8 rounded-full bg-amber-400 hover:bg-amber-300 text-[#050811] flex items-center justify-center shadow-md opacity-95 group-hover:scale-105 transition-transform cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5 fill-[#050811] translate-x-0.5" />
                            </button>
                          )}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-amber-300 transition-colors">
                            {item.title}
                          </h3>
                          <p className="text-[11px] text-slate-300/80 truncate tabular-nums">
                            {categoryTracks.length > 0 ? `${categoryTracks.length} tracks · ` : ''}
                            {item.subtitle}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Loading State while Firestore fetches catalog */}
              {isLoadingMovies && movies.length === 0 ? (
                <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 space-y-6">
                  <div className="space-y-3">
                    <div className="h-6 w-44 rounded-lg bg-white/10 animate-pulse" />
                    <div className="flex gap-3 sm:gap-4 overflow-hidden">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <div key={n} className="w-[154px] sm:w-[192px] shrink-0 bg-[#0B1221] rounded-2xl border border-white/[0.08] p-3 space-y-2.5 animate-pulse">
                          <div className="aspect-square rounded-xl bg-white/[0.06]" />
                          <div className="h-4 bg-white/10 rounded w-3/4" />
                          <div className="h-3 bg-white/[0.06] rounded w-1/2" />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : movies.length === 0 ? (
                <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
                  <div className="bg-[#0B1221] border border-white/[0.08] rounded-3xl p-6 sm:p-10 text-center space-y-3 shadow-xl">
                    <Music className="w-10 h-10 text-amber-400 mx-auto" />
                    <h2 className="text-lg font-extrabold text-white">Sacred Catalog Ready</h2>
                    <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                      Explore SDA Choirs, Quartets, and Hymns or upload tracks from the Admin Studio.
                    </p>
                    {verifiedAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setAdminTab('content');
                          setCurrentTab('admin');
                        }}
                        className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#050811] text-xs font-extrabold"
                      >
                        Open Admin Studio
                      </button>
                    )}
                  </div>
                </section>
              ) : (
                <>
                  {/* 3. Trending Music Shelf (Horizontally Scrollable) */}
                  <MovieSection
                    title="Trending Music"
                    subtitle="Most streamed choir anthems, quartets & praise songs"
                    movies={trendingMusic}
                    layout="shelf"
                    variant="music"
                    viewAllLabel="See All"
                    onViewAll={() => {
                      setSelectedGenre('All');
                      setCurrentTab('music');
                    }}
                  />

                  {/* 4. Recently Added Shelf (Horizontally Scrollable) */}
                  <MovieSection
                    title="Recently Added"
                    subtitle="Freshly uploaded Adventist songs & hymns"
                    movies={recentlyAddedMusic}
                    layout="shelf"
                    variant="music"
                    viewAllLabel="See All"
                    onViewAll={() => {
                      setSelectedGenre('All');
                      setCurrentTab('music');
                    }}
                  />

                  {/* 5. Personalized Recommended Music Shelf */}
                  <PersonalizedHomeShelf onExploreForYou={() => setCurrentTab('foryou')} />

                  {/* 6. Clearly Separated Latest Videos Section */}
                  {latestVideos.length > 0 && (
                    <div className="pt-3 border-t border-white/[0.07]">
                      <MovieSection
                        title="Latest Videos"
                        subtitle="Watch Adventist choir performances & Sabbath worship sessions"
                        movies={latestVideos}
                        layout="shelf"
                        variant="video"
                        viewAllLabel="See All"
                        onViewAll={() => {
                          setSelectedGenre('All');
                          setCurrentTab('videos');
                        }}
                      />
                    </div>
                  )}

                  {/* 7. Dedicated Latest Sermons Shelf (when sermons are uploaded) */}
                  {latestSermons.length > 0 && (
                    <div className="pt-3 border-t border-white/[0.07]">
                      <MovieSection
                        title="Latest Sermons"
                        subtitle="Listen to or watch Sabbath sermons, Bible studies & evangelistic messages"
                        movies={latestSermons}
                        layout="shelf"
                        viewAllLabel="All Sermons"
                        onViewAll={() => setCurrentTab('sermons')}
                      />
                    </div>
                  )}
                </>
              )}

              {/* 7. Leaderboard / Sponsored Ad Banner (Preserved) */}
              <AdBanner placement="leaderboard" />

              {/* 8. Preserved Sabbath Alert & Daily Adventist Scripture */}
              <SabbathAlertSection />
              <DailyBibleVerseWidget />

              {/* 9. Connect With Us / Official Social Media Channels */}
              <ConnectSocialSection variant="homepage" />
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

          {/* TAB 3B: DEDICATED SERMONS PAGE */}
          {currentTab === 'sermons' && (
            <Suspense fallback={<SectionLoadingFallback />}>
              <SermonsPage />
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
                setAdminInitialGenre(undefined);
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

          {/* TAB 9: ADMIN DASHBOARD (Strictly Verified Admin Only) */}
          {currentTab === 'admin' && verifiedAdmin && (
            <Suspense fallback={<SectionLoadingFallback />}>
              <AdminDashboard initialTab={adminTab} initialGenre={adminInitialGenre} />
            </Suspense>
          )}
        </main>

        {/* Midnight Navy Clean Footer */}
        <footer className={`bg-[#060912] text-slate-300 pt-8 text-xs border-t border-white/[0.08] ${footerBottomPadding}`}>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl ring-1 ring-amber-400/70 bg-[#0B1221] overflow-hidden shrink-0">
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
                  <span className="text-[11px] text-slate-400 mt-1 block">
                    Worship · Praise · Be Inspired
                  </span>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-4 text-xs font-medium">
                <button type="button" onClick={() => setCurrentTab('music')} className="hover:text-amber-400 transition-colors">Music</button>
                <button type="button" onClick={() => setCurrentTab('videos')} className="hover:text-amber-400 transition-colors">Videos</button>
                <button type="button" onClick={() => setCurrentTab('sermons')} className="hover:text-amber-400 transition-colors">Sermons</button>
                <button type="button" onClick={() => navigateToGenre('Choirs & Choral')} className="hover:text-amber-400 transition-colors">Gospel</button>
                <button type="button" onClick={() => setCurrentTab('watchlist')} className="hover:text-amber-400 transition-colors">Favorites</button>
                <button type="button" onClick={() => setCurrentTab('community')} className="hover:text-amber-400 transition-colors">Community</button>
                {verifiedAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setAdminTab('content');
                      setCurrentTab('admin');
                    }}
                    className="text-amber-400 hover:text-amber-300 font-bold transition-colors"
                  >
                    Admin Console
                  </button>
                )}
              </div>
            </div>

            <ConnectSocialSection variant="footer" />

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-5 border-t border-white/[0.06] text-[11px] text-slate-400">
              <p>© {new Date().getFullYear()} Tumutendereze SDA Music · Seventh-day Adventist Sacred Praise.</p>
              <div className="flex items-center flex-wrap gap-4">
                <button type="button" onClick={() => setWebsiteModalOpen(true)} className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">Install App</button>
                <button type="button" onClick={() => setLegalPage('about')} className="hover:text-white transition-colors">About Us</button>
                <button type="button" onClick={() => setLegalPage('privacy')} className="hover:text-white transition-colors">Privacy Policy</button>
                <button type="button" onClick={() => setLegalPage('terms')} className="hover:text-white transition-colors">Terms</button>
                <button type="button" onClick={() => setLegalPage('contact')} className="hover:text-white transition-colors">Contact</button>
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* PERSISTENT VIDEO / AUDIO PLAYER + DESKTOP BOTTOM DOCK + MOBILE MINI-PLAYER */}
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

      {/* Fixed Mobile Bottom Navigation */}
      <BottomNav currentTab={currentTab} onSelectTab={handleSelectBottomTab} />

      {/* Website & Custom Domain Launch Modal */}
      <WebsiteLaunchModal isOpen={websiteModalOpen} onClose={() => setWebsiteModalOpen(false)} />

      {/* Legal Information Modal */}
      {legalPage && (
        <div className="fixed inset-0 z-50 bg-[#050811]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0B1221] border border-white/15 rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-5 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="text-lg sm:text-xl font-extrabold text-white">
                {legalPage === 'privacy' && 'Privacy Policy & Cookie Disclosure'}
                {legalPage === 'terms' && 'Terms of Service'}
                {legalPage === 'about' && 'About Tumutendereze SDA Music'}
                {legalPage === 'contact' && 'Contact Us & Ministry Support'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalPage(null)}
                className="px-3.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] text-xs font-bold text-white"
              >
                Close
              </button>
            </div>

            {legalPage === 'privacy' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p><strong className="text-white">Effective Date:</strong> {new Date().getFullYear()}</p>
                <p>At <strong className="text-white">Tumutendereze SDA Music</strong>, protecting visitor privacy is a core priority. This Privacy Policy describes what information is used to deliver playlists, favorites, and audio streaming.</p>
                <h4 className="text-sm font-bold text-amber-400 pt-2">Google DoubleClick DART Cookie &amp; AdSense</h4>
                <p>Google is a third-party vendor on our site and uses cookies to serve relevant ads. Visitors may review Google advertising privacy settings at <code className="text-blue-400">https://policies.google.com/technologies/ads</code>.</p>
                <h4 className="text-sm font-bold text-amber-400 pt-2">Analytics &amp; Personalization</h4>
                <p>Tumutendereze SDA Music uses Firebase Authentication and Firestore strictly to preserve your favorites, playback progress, and ministry catalog analytics. We never sell personal data to third parties.</p>
              </div>
            )}

            {legalPage === 'terms' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p>By accessing <strong className="text-white">Tumutendereze SDA Music</strong>, you agree to these Terms of Service.</p>
                <h4 className="text-sm font-bold text-amber-400 pt-2">Content &amp; Streaming</h4>
                <p>All music and video content on Tumutendereze SDA Music is curated by authorized administrators and Adventist choirs for non-commercial worship and personal devotion.</p>
              </div>
            )}

            {legalPage === 'about' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p><strong className="text-white">Tumutendereze SDA Music</strong> is a dedicated digital sanctuary celebrating Seventh-day Adventist choral praise, vocal quartets, church hymnal classics, and youth worship across Uganda and worldwide.</p>
              </div>
            )}

            {legalPage === 'contact' && (
              <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p>For music submissions, choir spotlights, or platform inquiries, contact our ministry team:</p>
                <div className="p-4 rounded-2xl bg-[#070B14] border border-white/10 space-y-1 text-slate-200">
                  <p><strong className="text-white">Platform:</strong> Tumutendereze SDA Music</p>
                  <p><strong className="text-white">Region:</strong> Kampala, Uganda &amp; Worldwide Fellowship</p>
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
                className="pointer-events-auto rounded-2xl p-3.5 bg-[#0B1221] border border-blue-500/35 text-white shadow-2xl flex items-start gap-3"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    task.status === 'completed'
                      ? 'bg-emerald-500 text-white'
                      : task.status === 'error'
                        ? 'bg-red-500/20 text-red-300'
                        : 'bg-amber-400 text-[#050811]'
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
                      className="p-0.5 text-slate-400 hover:text-white transition shrink-0"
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
                      <p className="text-[11px] text-slate-300 font-mono tabular-nums">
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
