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
import { HeroSlider } from './components/HeroSlider';
import { PersonalizedHomeShelf } from './components/PersonalizedHomeShelf';
import { MovieSection } from './components/MovieSection';
import { AdBanner } from './components/AdBanner';
import { BackgroundUploadTray } from './components/BackgroundUploadTray';
import { DailyBibleVerseWidget } from './components/DailyBibleVerseWidget';
import { SabbathAlertSection } from './components/SabbathAlertSection';
import { WebsiteLaunchModal } from './components/WebsiteLaunchModal';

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
      <div className="flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#0F172A] border border-white/10 text-xs text-zinc-300">
        <RefreshCw className="w-4 h-4 text-amber-400 animate-spin" />
        <span>Loading view...</span>
      </div>
    </div>
  );
}
import { 
  Music, 
  Mic2, 
  Radio, 
  Sparkles, 
  BookOpen, 
  ShieldAlert, 
  Globe, 
  Volume2, 
  Smartphone, 
  ShieldCheck,
  HeartHandshake,
  Download,
  Check,
  AlertTriangle,
  RefreshCw,
  X
} from 'lucide-react';
import { GenreType } from './types';

function MainContent() {
  const urlTabParam =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tab') : null;
  const isExplicitAdminRoute =
    urlTabParam === 'admin' || urlTabParam === 'upload' || urlTabParam === 'database' || urlTabParam === 'ads';

  const [currentTab, setCurrentTab] = useState<'home' | 'foryou' | 'genres' | 'watchlist' | 'community' | 'admin'>(
    isExplicitAdminRoute ? 'admin' : 'home'
  );
  const [adminTab, setAdminTab] = useState<'content' | 'users' | 'analytics' | 'database' | 'ads'>('content');
  const [legalPage, setLegalPage] = useState<'privacy' | 'terms' | 'about' | 'contact' | null>(null);
  const [websiteModalOpen, setWebsiteModalOpen] = useState(false);
  const { 
    movies, 
    watchlist, 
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

  // Handle URL query parameter for direct tab or movie sharing (only allow admin tabs if user isAdmin)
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

  // Automatically minimize expanded player into the Floating Mini Player whenever navigating between pages
  useEffect(() => {
    if (prevTabRef.current !== currentTab) {
      prevTabRef.current = currentTab;
      if (activeMovie && !isPlayerMinimized) {
        minimizePlayer();
      }
    }
  }, [currentTab, activeMovie, isPlayerMinimized, minimizePlayer]);

  if (isSuspended) {
    return (
      <div className="min-h-screen bg-[#080C14] flex items-center justify-center p-6 text-center text-white">
        <div className="max-w-md bg-[#0F172A] border border-amber-500/30 rounded-3xl p-8 space-y-4">
          <ShieldAlert className="w-12 h-12 text-amber-500 mx-auto" />
          <h2 className="text-xl font-bold">Account Suspended</h2>
          <p className="text-xs text-zinc-400">
            Your TUMUTENDEREZE SDA MUSIC viewer account has been suspended by an administrator. Please contact system support.
          </p>
        </div>
      </div>
    );
  }

  // Filter Adventist music categories for shelves (supports both UI aliases and legacy IDs)
  const choirTracks = movies.filter(m => m.genre === 'SDA Choirs' || m.genre === 'Choirs & Choral' || m.genre === 'Action');
  const quartetTracks = movies.filter(m => m.genre === 'Quartets & Acapella' || m.genre === 'Acapella & Quartets' || m.genre === 'Comedy');
  const hymnTracks = movies.filter(m => m.genre === 'Hymns & Vespers' || m.genre === 'Horror');
  const youthTracks = movies.filter(m => m.genre === 'Youth Praise' || m.genre === 'Youth & Praise' || m.genre === 'Sci-Fi');
  const sabbathSpecials = movies.filter(m => m.isSabbathSpecial || m.rating >= 9.0);
  const trendingTracks = [...movies].sort((a, b) => (b.playsCount || 0) - (a.playsCount || 0) || b.rating - a.rating).slice(0, 6);

  const navigateToGenre = (genre: GenreType) => {
    setSelectedGenre(genre);
    setCurrentTab('genres');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-zinc-100 flex flex-col font-sans selection:bg-red-600 selection:text-white relative">
      {/* Persistent Website Background Image (Uploaded from Device) */}
      {websiteBackgroundUrl && (
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden">
          <img
            src={websiteBackgroundUrl}
            alt="Website Background"
            className="w-full h-full object-cover transition-opacity duration-500"
            style={{ opacity: websiteBackgroundOpacity }}
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0B0F17]/75 via-[#0B0F17]/65 to-[#0B0F17]/90" />
        </div>
      )}

      {/* Pinned Top-of-Device Persistent Background Upload Bar */}
      <BackgroundUploadTray />

      {/* Navigation Header */}
      <Navbar 
        currentTab={currentTab} 
        setCurrentTab={setCurrentTab} 
        onSelectAdminTab={(tab) => setAdminTab(tab)}
      />

      {quotaPaused && !quotaBannerDismissed && (
        <div className="relative z-20 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-3">
          <div className="rounded-2xl bg-amber-950/50 border border-amber-500/30 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-100">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-bold text-amber-200">
                  Cloud Saves Temporarily Paused (Daily Firestore Free Write Limit Reached)
                </p>
                <p className="text-[11px] text-amber-100/80 leading-relaxed">
                  Music streaming, Sabbath Alert, and local playlists continue working normally. Cloud writes reset automatically tomorrow (check{' '}
                  <a
                    href="https://firebase.google.com/pricing#cloud-firestore"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-amber-300 hover:text-amber-200"
                  >
                    Firebase Firestore Spark / Enterprise limits
                  </a>
                  ). If errors persisted in an older tab, reload the page.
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
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-[11px] transition"
              >
                Retry Cloud Sync
              </button>
              <button
                type="button"
                onClick={() => setQuotaBannerDismissed(true)}
                className="p-1.5 rounded-lg text-amber-300/70 hover:text-white hover:bg-white/10 transition"
                aria-label="Dismiss notice"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Views */}
      <main className={`flex-1 relative z-10 ${activeMovie && isPlayerMinimized ? 'pb-28' : 'pb-16'}`}>
        
        {/* TAB 1: HOME */}
        {currentTab === 'home' && (
          <div className="space-y-8">
            {/* Daily Bible Verse Widget */}
            <DailyBibleVerseWidget />

            {/* Sabbath Alert Section (Uganda Time · Africa/Kampala) */}
            <SabbathAlertSection />

            {movies.length === 0 ? (
              <div className="space-y-12">
                {/* Official Streaming Website Hero Banner */}
                <div className="relative overflow-hidden border-b border-white/10 bg-gradient-to-b from-amber-950/20 via-[#080C14]/90 to-[#080C14] py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
                  {websiteBackgroundUrl && (
                    <img
                      src={websiteBackgroundUrl}
                      alt=""
                      className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
                    />
                  )}
                  <div className="relative z-10 max-w-5xl mx-auto text-center space-y-6">
                    <div className="w-56 sm:w-72 aspect-video mx-auto rounded-2xl ring-2 ring-amber-500/60 shadow-2xl shadow-amber-950/80 p-0.5 bg-black/85 overflow-hidden transform hover:scale-105 transition-all">
                      <img src="/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png" alt="TUMUTENDEREZE SDA MUSIC official logo" className="w-full h-full object-cover rounded-xl" />
                    </div>

                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold uppercase tracking-wider">
                      <Globe className="w-3.5 h-3.5" />
                      <span>Official Seventh-day Adventist Sacred Music • Uganda & Global</span>
                    </div>

                    <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-tight">
                      TUMUTENDEREZE <span className="text-amber-400">SDA MUSIC</span>
                    </h1>

                    <p className="text-sm sm:text-base text-zinc-300 max-w-2xl mx-auto leading-relaxed">
                      Uganda and East Africa's premier sanctuary for Seventh-day Adventist Choirs, Acapella Quartets, timeless Church Hymnal melodies, and Sabbath Sunset Vespers in Full HD audio & video.
                    </p>

                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                      <button
                        onClick={() => setWebsiteModalOpen(true)}
                        className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-all shadow-xl shadow-amber-950/50"
                      >
                        <Globe className="w-4 h-4" />
                        <span>Share / Install App</span>
                      </button>

                      <button
                        onClick={() => setCurrentTab('genres')}
                        className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-all"
                      >
                        <Music className="w-4 h-4 text-amber-400" />
                        <span>Browse Sacred Categories</span>
                      </button>

                      {isAdmin && (
                        <button
                          onClick={() => {
                            setAdminTab('content');
                            setCurrentTab('admin');
                          }}
                          className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2 transition-all shadow-xl shadow-emerald-950/50"
                        >
                          <Music className="w-4 h-4" />
                          <span>Admin Studio: Upload SDA Music</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Top Leaderboard Sponsored Ad */}
                <AdBanner placement="leaderboard" />

                {/* Official SDA Music Channels / Categories Grid */}
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-widest text-amber-400">
                        Sacred Music Channels
                      </span>
                      <h2 className="text-xl sm:text-2xl font-black text-white">
                        Explore Adventist Categories
                      </h2>
                    </div>
                    <p className="text-xs text-zinc-400">
                      Curated choral anthems, acapella recordings, and hymns for Sabbath worship and personal devotion.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <button
                      onClick={() => navigateToGenre('Choirs & Choral')}
                      className="text-left p-6 rounded-2xl bg-[#0F172A] hover:bg-[#15213b] border border-white/10 hover:border-amber-500/40 transition-all group space-y-3"
                    >
                      <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-transform">
                        <Music className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-bold text-white">Choirs & Choral</h3>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Grand mass choirs, church sanctuary anthems, and orchestral praise from across East Africa.
                      </p>
                    </button>

                    <button
                      onClick={() => navigateToGenre('Acapella & Quartets')}
                      className="text-left p-6 rounded-2xl bg-[#0F172A] hover:bg-[#15213b] border border-white/10 hover:border-amber-500/40 transition-all group space-y-3"
                    >
                      <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-transform">
                        <Mic2 className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-bold text-white">Acapella & Quartets</h3>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Pure four-part vocal harmony, traditional spirituals, and peaceful acoustic meditation.
                      </p>
                    </button>

                    <button
                      onClick={() => navigateToGenre('Hymns & Vespers')}
                      className="text-left p-6 rounded-2xl bg-[#0F172A] hover:bg-[#15213b] border border-white/10 hover:border-amber-500/40 transition-all group space-y-3"
                    >
                      <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-transform">
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-bold text-white">Hymns & Vespers</h3>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Beloved SDA Church Hymnal titles, Nyimbo za Kristo, Friday sunset opening and Sabbath closing songs.
                      </p>
                    </button>

                    <button
                      onClick={() => navigateToGenre('Youth & Praise')}
                      className="text-left p-6 rounded-2xl bg-[#0F172A] hover:bg-[#15213b] border border-white/10 hover:border-amber-500/40 transition-all group space-y-3"
                    >
                      <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 group-hover:scale-110 transition-transform">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <h3 className="text-base font-bold text-white">Youth & Praise</h3>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Adventist Youth (AY) societies, camp meeting choruses, scripture songs, and campus ministries.
                      </p>
                    </button>
                  </div>
                </div>

                {/* Why Worship On TUMUTENDEREZE SDA MUSIC */}
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#0F172A]/70 border border-white/10 rounded-3xl p-6 sm:p-8">
                    <div className="flex items-start gap-3.5">
                      <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
                        <Volume2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">Full HD Audio & Video</h4>
                        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                          Crystal-clear studio audio playback, video performances, and synced hymnal lyrics.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5">
                      <div className="p-2.5 rounded-xl bg-emerald-500/15 text-emerald-400 shrink-0">
                        <Smartphone className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">Background Mobile Upload & Stream</h4>
                        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                          Upload new songs in background while multitasking, and install TUMUTENDEREZE SDA MUSIC directly on your device.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3.5">
                      <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
                        <ShieldCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white">Sacred & Reverent Content</h4>
                        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                          Dedicated exclusively to Seventh-day Adventist choral, acapella, and worship ministry.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {/* Featured Titles Hero Slide Carousel */}
                <HeroSlider movies={movies} />

                {/* Personalized Recommendations Shelf (Integrated Directly on Homepage) */}
                <div className="relative z-20 -mt-6 sm:-mt-8">
                  <PersonalizedHomeShelf onExploreForYou={() => setCurrentTab('foryou')} />
                </div>

                {/* Top Leaderboard Sponsored Ad */}
                <AdBanner placement="leaderboard" />

                {/* Sabbath Worship Specials & Trending */}
                <MovieSection
                  title="Sabbath Worship Specials & Trending"
                  subtitle="Most listened choir anthems, quartets, and hymnal praise this week"
                  movies={trendingTracks}
                  layout="shelf"
                  onViewAll={() => setCurrentTab('genres')}
                />

                {/* Choirs & Choral Shelf */}
                <MovieSection
                  title="SDA Choirs & Choral Harmony"
                  subtitle="Majestic mass choirs, church sanctuary anthems, and youth choruses"
                  movies={choirTracks}
                  layout="shelf"
                  onViewAll={() => navigateToGenre('Choirs & Choral')}
                />

                {/* In-Feed Catalog Sponsored Ad */}
                <AdBanner placement="in-feed" />

                {/* Acapella & Quartets Shelf */}
                <MovieSection
                  title="Acapella & Vocal Quartets"
                  subtitle="Pure four-part harmony, spirituals, and peaceful vocal contemplation"
                  movies={quartetTracks}
                  layout="shelf"
                  onViewAll={() => navigateToGenre('Acapella & Quartets')}
                />

                {/* Hymns & Vespers Shelf */}
                <MovieSection
                  title="Church Hymnal & Sunset Vespers"
                  subtitle="Beloved SDA hymns, Sabbath opening songs, and family altar devotionals"
                  movies={hymnTracks}
                  layout="shelf"
                  onViewAll={() => navigateToGenre('Hymns & Vespers')}
                />

                {/* Youth & Praise Shelf */}
                <MovieSection
                  title="Youth Ministry & Camp Meeting Praise"
                  subtitle="Inspiring songs from Adventist Youth societies, rallies, and conventions"
                  movies={youthTracks}
                  layout="shelf"
                  onViewAll={() => navigateToGenre('Youth & Praise')}
                />
              </>
            )}

            {/* Personalized For You Call to Action */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <div className="bg-gradient-to-r from-amber-950/30 via-[#0F172A] to-emerald-950/30 border border-amber-500/20 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
                <div className="space-y-2 text-center sm:text-left">
                  <div className="flex items-center justify-center sm:justify-start gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <Sparkles className="w-4 h-4" />
                    <span>Personalized Worship Experience</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-white">
                    Discover More Sacred Adventist Music
                  </h3>
                  <p className="text-xs sm:text-sm text-zinc-400 max-w-xl">
                    Discover personalized recommendations, tailored Sabbath playlists, and follow your favorite Adventist choirs and quartets.
                  </p>
                </div>
                <button
                  onClick={() => setCurrentTab('foryou')}
                  className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs sm:text-sm shrink-0 transition-all shadow-xl shadow-amber-950/50"
                >
                  Explore "For You" Hub
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DEDICATED 'FOR YOU' PERSONALIZED HUB */}
        {currentTab === 'foryou' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <ForYouSection />
          </Suspense>
        )}

        {/* TAB 3: GENRES EXPLORER */}
        {currentTab === 'genres' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <GenreExplorer />
          </Suspense>
        )}

        {/* TAB 4: PERSONALIZED WATCHLIST */}
        {currentTab === 'watchlist' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <WatchlistPage onBrowse={() => setCurrentTab('home')} />
          </Suspense>
        )}

        {/* TAB 5: COMMUNITY RECOMMENDATIONS */}
        {currentTab === 'community' && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <CommunityFeed />
          </Suspense>
        )}

        {/* TAB 6: ADMIN DASHBOARD (Strictly Admin Only) */}
        {currentTab === 'admin' && isAdmin && (
          <Suspense fallback={<SectionLoadingFallback />}>
            <AdminDashboard initialTab={adminTab} />
          </Suspense>
        )}

      </main>

      {/* MODALS */}
      {/* Single Shared Persistent Video / Audio Player + Floating Mini Player */}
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

      {/* Movie Details Modal */}
      {selectedMovie && (
        <Suspense fallback={null}>
          <MovieDetailModal 
            movie={selectedMovie} 
            onClose={closeDetail} 
          />
        </Suspense>
      )}

      {/* Social Share Modal */}
      {sharingMovie && (
        <Suspense fallback={null}>
          <SocialShareModal 
            movie={sharingMovie} 
            onClose={closeShare} 
          />
        </Suspense>
      )}

      {/* Community Recommend Composer Modal */}
      {recommendingMovie && (
        <Suspense fallback={null}>
          <RecommendModal 
            movie={recommendingMovie} 
            onClose={closeRecommend} 
          />
        </Suspense>
      )}

      {/* Clean Footer */}
      <footer className="border-t border-white/10 bg-[#060910] py-10 text-xs text-zinc-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-16 h-10 rounded-xl ring-2 ring-amber-500/50 bg-black/85 overflow-hidden shrink-0 shadow">
                <img src="/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png" alt="TUMUTENDEREZE SDA MUSIC" className="w-full h-full object-cover" />
              </div>
              <div>
                <span className="text-base font-black text-white tracking-tight block leading-none">
                  TUMUTENDEREZE <span className="text-amber-400">SDA MUSIC</span>
                </span>
                <span className="text-[10px] text-amber-300/80 font-bold tracking-wider mt-0.5 block">
                  Listen • Worship • Be Blessed
                </span>
              </div>
            </div>

            <div className="flex items-center flex-wrap gap-4 text-xs">
              <button onClick={() => setCurrentTab('foryou')} className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">✨ For You</button>
              <button onClick={() => navigateToGenre('Choirs & Choral')} className="hover:text-white transition-colors">SDA Choirs</button>
              <button onClick={() => navigateToGenre('Acapella & Quartets')} className="hover:text-white transition-colors">Quartets</button>
              <button onClick={() => navigateToGenre('Hymns & Vespers')} className="hover:text-white transition-colors">Hymns & Vespers</button>
              <button onClick={() => setCurrentTab('watchlist')} className="hover:text-white transition-colors">My Playlist</button>
              <button onClick={() => setCurrentTab('community')} className="hover:text-white transition-colors">Community Picks</button>
              {isAdmin && (
                <>
                  <button onClick={() => { setCurrentTab('admin'); setAdminTab('ads'); }} className="hover:text-amber-400 transition-colors">Sponsor & MoMo</button>
                  <button onClick={() => setCurrentTab('admin')} className="hover:text-amber-400 transition-colors">Admin Console</button>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-white/5 text-[11px] text-zinc-400">
            <p>© {new Date().getFullYear()} TUMUTENDEREZE SDA MUSIC – Seventh-day Adventist Choirs, Quartets & Hymns. Uganda & Worldwide Fellowship.</p>
            <div className="flex items-center flex-wrap gap-4">
              <button onClick={() => setWebsiteModalOpen(true)} className="text-amber-400 hover:text-amber-300 font-semibold transition-colors">Share / Install Website</button>
              <button onClick={() => setLegalPage('about')} className="hover:text-white transition-colors">About Us</button>
              <button onClick={() => setLegalPage('privacy')} className="hover:text-white transition-colors">Privacy Policy</button>
              <button onClick={() => setLegalPage('terms')} className="hover:text-white transition-colors">Terms of Service</button>
              <button onClick={() => setLegalPage('contact')} className="hover:text-white transition-colors">Contact & Ministry Desk</button>
              <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition-colors font-mono">sitemap.xml</a>
              <a href="/ads.txt" target="_blank" rel="noopener noreferrer" className="hover:text-amber-400 transition-colors font-mono">ads.txt</a>
            </div>
          </div>
        </div>
      </footer>

      {/* Website & Custom Domain Launch Modal */}
      <WebsiteLaunchModal
        isOpen={websiteModalOpen}
        onClose={() => setWebsiteModalOpen(false)}
      />

      {/* Google AdSense Compliance Legal Pages Modal */}
      {legalPage && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0F172A] border border-white/15 rounded-3xl p-6 sm:p-8 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <h3 className="text-lg sm:text-xl font-black text-white">
                {legalPage === 'privacy' && 'Privacy Policy & Cookie Disclosure'}
                {legalPage === 'terms' && 'Terms of Service'}
                {legalPage === 'about' && 'About TUMUTENDEREZE SDA MUSIC'}
                {legalPage === 'contact' && 'Contact Us & Ministry Support'}
              </h3>
              <button
                onClick={() => setLegalPage(null)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
              >
                Close
              </button>
            </div>

            {legalPage === 'privacy' && (
              <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                <p><strong>Effective Date:</strong> {new Date().getFullYear()}</p>
                <p>At <strong>TUMUTENDEREZE SDA MUSIC</strong>, accessible from our official platform, one of our main priorities is the privacy of our visitors. This Privacy Policy document contains types of information that are collected and recorded by TUMUTENDEREZE SDA MUSIC and how we use it.</p>
                <h4 className="text-sm font-bold text-white pt-2">Google DoubleClick DART Cookie & AdSense</h4>
                <p>Google is a third-party vendor on our site. It also uses cookies, known as DART cookies, to serve ads to our site visitors based upon their visit to our site and other sites on the internet. Visitors may choose to decline the use of DART cookies by visiting the Google ad and content network Privacy Policy at <code className="text-amber-300">https://policies.google.com/technologies/ads</code>.</p>
                <h4 className="text-sm font-bold text-white pt-2">Log Files & Analytics</h4>
                <p>TUMUTENDEREZE SDA MUSIC follows a standard procedure of using log files and Firebase authentication to provide personalized playlists and recommendations. We never sell personal data to third parties.</p>
              </div>
            )}

            {legalPage === 'terms' && (
              <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                <p>By accessing <strong>TUMUTENDEREZE SDA MUSIC</strong>, you agree to be bound by these Terms and Conditions of Use and all applicable laws and regulations.</p>
                <h4 className="text-sm font-bold text-white pt-2">Content & Streaming</h4>
                <p>All music and video content published on TUMUTENDEREZE SDA MUSIC is curated and managed exclusively by authorized platform administrators and Adventist choir directors. Visitors may browse, stream, and add titles to their personal playlist for non-commercial worship and personal edification.</p>
              </div>
            )}

            {legalPage === 'about' && (
              <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                <p><strong>TUMUTENDEREZE SDA MUSIC</strong> is a dedicated digital streaming network celebrating Seventh-day Adventist sacred choral music, acapella quartets, timeless church hymnal recordings, and youth praise anthems across Uganda, East Africa, and the global Adventist community.</p>
              </div>
            )}

            {legalPage === 'contact' && (
              <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                <p>For music submissions, choir promotions, sponsorships, or inquiries regarding content on <strong>TUMUTENDEREZE SDA MUSIC</strong>, please reach out to our ministry desk:</p>
                <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-1">
                  <p><strong>Platform:</strong> TUMUTENDEREZE SDA MUSIC</p>
                  <p><strong>Region:</strong> Kampala, Uganda & East African Division</p>
                  <p><strong>Ministry Support:</strong> Support for Adventist Choirs & Quartets</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* Global In-App Download Progress & Notification Toast Stack (Mobile + Desktop) */}
      {downloadTasks.length > 0 && (
        <div
          className={`fixed right-3 left-3 sm:left-auto sm:right-5 sm:w-96 z-50 space-y-2 pointer-events-none transition-all duration-200 ${
            activeMovie && isPlayerMinimized ? 'bottom-24' : 'bottom-4'
          }`}
        >
          {downloadTasks.map((task) => {
            const mbDone = (task.receivedBytes / (1024 * 1024)).toFixed(1);
            const mbTotal = task.totalBytes > 0 ? (task.totalBytes / (1024 * 1024)).toFixed(1) : '';
            return (
              <div
                key={task.id}
                className={`pointer-events-auto rounded-2xl p-3.5 backdrop-blur-xl shadow-2xl border flex items-start gap-3 animate-in slide-in-from-bottom-3 ${
                  task.status === 'completed'
                    ? 'bg-[#091812]/95 border-emerald-500/50 text-emerald-100'
                    : task.status === 'error'
                      ? 'bg-[#1D0C0F]/95 border-red-500/50 text-red-100'
                      : 'bg-[#0F172A]/95 border-amber-500/40 text-white'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    task.status === 'completed'
                      ? 'bg-emerald-500 text-black'
                      : task.status === 'error'
                        ? 'bg-red-500/20 text-red-400'
                        : 'bg-amber-500/20 text-amber-400'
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
                      className="p-0.5 text-zinc-400 hover:text-white transition shrink-0"
                      title="Dismiss"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {task.status === 'downloading' && (
                    <>
                      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all duration-200"
                          style={{ width: `${Math.max(8, task.percent)}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-zinc-300 font-mono">
                        {task.percent}% {mbTotal ? `· ${mbDone} / ${mbTotal} MB` : task.receivedBytes > 0 ? `· ${mbDone} MB` : '· Preparing file...'}
                      </p>
                    </>
                  )}

                  {task.status === 'completed' && (
                    <p className="text-[11px] text-emerald-300 flex items-center gap-1">
                      <Download className="w-3 h-3 shrink-0" />
                      <span>Downloaded cleanly to your device!</span>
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
