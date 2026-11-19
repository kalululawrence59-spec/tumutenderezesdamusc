import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Music,
  Search,
  Bookmark,
  Share2,
  ShieldCheck,
  LogIn,
  LogOut,
  User as UserIcon,
  Menu,
  X,
  Sparkles,
  ChevronDown,
  Database,
  Upload,
  Megaphone,
  Globe,
  Play,
  Disc
} from 'lucide-react';
import { useAuth, BOOTSTRAP_ADMIN_EMAIL } from '../context/AuthContext';
import { useMovies } from '../context/MovieContext';
import { GenreType, Movie } from '../types';
import { WebsiteLaunchModal } from './WebsiteLaunchModal';

interface NavbarProps {
  currentTab: 'home' | 'foryou' | 'genres' | 'watchlist' | 'community' | 'admin';
  setCurrentTab: (tab: 'home' | 'foryou' | 'genres' | 'watchlist' | 'community' | 'admin') => void;
  onSelectAdminTab?: (subTab: 'content' | 'users' | 'analytics' | 'database' | 'ads') => void;
}

export const Navbar: React.FC<NavbarProps> = ({ currentTab, setCurrentTab, onSelectAdminTab }) => {
  const { userProfile, isAdmin, signInWithGoogle, simulateSignIn, signOut } = useAuth();
  const {
    movies,
    watchlist,
    selectedGenre,
    setSelectedGenre,
    searchQuery,
    setSearchQuery,
    activeMovie,
    isPlayerMinimized,
    minimizePlayer,
    openPlayer
  } = useMovies();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [signInModalOpen, setSignInModalOpen] = useState(false);
  const [websiteModalOpen, setWebsiteModalOpen] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [signInError, setSignInError] = useState<string | null>(null);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const mobileSearchInputRef = useRef<HTMLInputElement>(null);

  const minimizeIfExpanded = () => {
    if (activeMovie && !isPlayerMinimized) {
      minimizePlayer();
    }
  };

  const navigateTab = (tab: 'home' | 'foryou' | 'genres' | 'watchlist' | 'community' | 'admin') => {
    minimizeIfExpanded();
    setCurrentTab(tab);
    setSearchFocused(false);
  };

  const handleGenreClick = (genre: GenreType | 'All') => {
    minimizeIfExpanded();
    setSelectedGenre(genre);
    setCurrentTab('genres');
    setMobileMenuOpen(false);
    setSearchFocused(false);
  };

  // Real-time case-insensitive search connected directly to live Firebase catalog (`movies`)
  const liveSearchMatches = useMemo<Movie[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return movies.filter((m) => {
      return (
        m.title.toLowerCase().includes(q) ||
        (m.artistOrChoir && m.artistOrChoir.toLowerCase().includes(q)) ||
        (m.album && m.album.toLowerCase().includes(q)) ||
        (m.genre && m.genre.toLowerCase().includes(q)) ||
        (m.category && m.category.toLowerCase().includes(q)) ||
        (m.hymnNumber && m.hymnNumber.toLowerCase().includes(q)) ||
        m.director.toLowerCase().includes(q) ||
        m.cast.toLowerCase().includes(q)
      );
    });
  }, [movies, searchQuery]);

  // Dismiss instant search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) {
      setTimeout(() => mobileSearchInputRef.current?.focus(), 40);
    }
  }, [mobileSearchOpen]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setSearchFocused(true);
    minimizeIfExpanded();
  };

  const handlePlayFromSearch = (song: Movie) => {
    setSearchFocused(false);
    setMobileSearchOpen(false);
    openPlayer(song, liveSearchMatches, `Search: "${searchQuery.trim()}"`);
  };

  const handleViewAllSearchResults = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    minimizeIfExpanded();
    setSelectedGenre('All');
    setCurrentTab('genres');
    setSearchFocused(false);
    setMobileSearchOpen(false);
    setMobileMenuOpen(false);
  };

  const handleGoogleLogin = async () => {
    setSignInError(null);
    try {
      await signInWithGoogle();
      setSignInModalOpen(false);
    } catch {
      setSignInError('Google Sign-In popup was blocked or cancelled. You can also sign in with your registered email below.');
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignInError(null);
    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setSignInError('Please enter a valid email address.');
      return;
    }
    const isOwnerAdmin = trimmed === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    await simulateSignIn(isOwnerAdmin ? 'admin' : 'viewer', trimmed);
    setEmailInput('');
    setSignInModalOpen(false);
    if (isOwnerAdmin) {
      onSelectAdminTab?.('content');
      navigateTab('admin');
    }
  };

  const showLiveDropdown = searchFocused && searchQuery.trim().length > 0;

  return (
    <nav className="sticky top-0 z-40 w-full bg-[#0B0F17]/95 backdrop-blur-md border-b border-white/10 transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-3 lg:gap-4 min-w-0">
          {/* Left: Brand Logo + Responsive Desktop Nav */}
          <div className="flex items-center gap-3 lg:gap-5 xl:gap-6 min-w-0">
            <button
              onClick={() => {
                navigateTab('home');
                setSelectedGenre('All');
              }}
              className="flex items-center gap-2 sm:gap-2.5 text-left group focus-visible:outline-none shrink-0"
            >
              <div className="w-14 h-9 sm:w-16 sm:h-10 rounded-xl ring-2 ring-amber-500/60 group-hover:ring-amber-400 group-hover:scale-105 transition-all shadow-lg shadow-amber-950/80 bg-black/90 overflow-hidden shrink-0">
                <img
                  src="/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png"
                  alt="TUMUTENDEREZE SDA MUSIC official logo"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="min-w-0">
                <span className="text-xs sm:text-sm lg:text-base font-black tracking-tight text-white flex items-center gap-1 leading-none font-sans whitespace-nowrap">
                  TUMUTENDEREZE <span className="text-amber-400">SDA MUSIC</span>
                </span>
                <span className="hidden sm:block text-[10px] tracking-wider text-amber-300 font-bold mt-1 whitespace-nowrap">
                  Listen • Worship • Be Blessed
                </span>
              </div>
            </button>

            {/* Desktop Navigation Links (Cleanly fits Laptops 1024px+ and Desktops without clipping Search) */}
            <div className="hidden md:flex items-center gap-0.5 lg:gap-1 text-xs lg:text-sm font-medium">
              <button
                onClick={() => {
                  navigateTab('home');
                  setSelectedGenre('All');
                }}
                className={`px-2.5 lg:px-3 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  currentTab === 'home'
                    ? 'text-white bg-white/10 font-semibold'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                Home
              </button>

              <button
                onClick={() => navigateTab('foryou')}
                className={`hidden lg:flex px-2.5 lg:px-3 py-2 rounded-lg items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                  currentTab === 'foryou'
                    ? 'text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 font-semibold'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>For You</span>
              </button>

              <button
                onClick={() => handleGenreClick('Choirs & Choral')}
                className={`hidden xl:flex px-2.5 py-2 rounded-lg items-center transition-colors whitespace-nowrap shrink-0 ${
                  currentTab === 'genres' && selectedGenre === 'Choirs & Choral'
                    ? 'text-amber-300 bg-amber-500/20 border border-amber-500/30'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                SDA Choirs
              </button>

              <button
                onClick={() => handleGenreClick('Hymns & Vespers')}
                className={`hidden xl:flex px-2.5 py-2 rounded-lg items-center transition-colors whitespace-nowrap shrink-0 ${
                  currentTab === 'genres' && selectedGenre === 'Hymns & Vespers'
                    ? 'text-emerald-300 bg-emerald-500/20 border border-emerald-500/30'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                Hymns & Vespers
              </button>

              {/* Categories Dropdown (Always accessible across all md/lg/xl desktop widths) */}
              <div className="relative group shrink-0">
                <button
                  onClick={() => navigateTab('genres')}
                  className={`px-2.5 lg:px-3 py-2 rounded-lg flex items-center gap-1 transition-colors whitespace-nowrap ${
                    currentTab === 'genres'
                      ? 'text-amber-300 bg-amber-500/15 border border-amber-500/30 font-semibold'
                      : 'text-zinc-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  <span>Explore</span>
                  <ChevronDown className="w-3.5 h-3.5 opacity-70 group-hover:rotate-180 transition-transform" />
                </button>
                <div className="absolute top-full left-0 mt-1 w-56 py-2 bg-[#121824] border border-white/10 rounded-xl shadow-2xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
                  {([
                    'Choirs & Choral',
                    'Acapella & Quartets',
                    'Hymns & Vespers',
                    'Youth & Praise',
                    'Instrumental Worship',
                    'Sermon Melodies'
                  ] as GenreType[]).map((g) => (
                    <button
                      key={g}
                      onClick={() => handleGenreClick(g)}
                      className={`w-full text-left px-4 py-2 text-xs sm:text-sm transition-colors ${
                        selectedGenre === g && currentTab === 'genres'
                          ? 'text-amber-400 bg-amber-500/10 font-semibold'
                          : 'text-zinc-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                  <div className="my-1 border-t border-white/10" />
                  <button
                    onClick={() => handleGenreClick('All')}
                    className="w-full text-left px-4 py-2 text-xs font-semibold text-amber-300 hover:bg-white/5"
                  >
                    Browse All Songs
                  </button>
                </div>
              </div>

              {/* Saved Playlist / Favorites */}
              <button
                onClick={() => navigateTab('watchlist')}
                className={`px-2.5 lg:px-3 py-2 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  currentTab === 'watchlist'
                    ? 'text-white bg-white/10 font-semibold'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>Playlist</span>
                {watchlist.length > 0 && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-500 text-black leading-none">
                    {watchlist.length}
                  </span>
                )}
              </button>

              {/* Community Picks */}
              <button
                onClick={() => navigateTab('community')}
                className={`hidden lg:flex px-2.5 py-2 rounded-lg items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  currentTab === 'community'
                    ? 'text-white bg-white/10 font-semibold'
                    : 'text-zinc-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>Community</span>
              </button>

              {/* Admin Studio Shortcut (Compact single control on tablets/laptops, Upload button on desktop) */}
              {isAdmin && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => {
                      onSelectAdminTab?.('content');
                      navigateTab('admin');
                    }}
                    className="hidden xl:flex px-2.5 py-1.5 rounded-lg items-center gap-1.5 text-amber-300 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 transition-colors font-semibold text-xs whitespace-nowrap"
                    title="Upload Sacred Music & Video"
                  >
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    <span>Upload</span>
                  </button>

                  <button
                    onClick={() => {
                      onSelectAdminTab?.('content');
                      navigateTab('admin');
                    }}
                    className={`px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors text-xs font-semibold whitespace-nowrap ${
                      currentTab === 'admin'
                        ? 'bg-red-600/25 text-red-200 border border-red-500/40'
                        : 'text-red-300 bg-red-500/10 hover:bg-red-500/20 border border-red-500/25'
                    }`}
                    title="Open Admin Studio"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-red-400" />
                    <span>Admin</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Controls: Live Search Bar, Website Modal, Auth, Mobile Menu */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Desktop / Tablet Persistent Live Search Bar + Dropdown */}
            <div ref={searchContainerRef} className="relative hidden sm:block">
              <form
                onSubmit={handleViewAllSearchResults}
                className={`flex items-center bg-white/10 border rounded-full px-3 py-1.5 transition-all w-44 md:w-52 lg:w-64 xl:w-72 ${
                  searchFocused || searchQuery
                    ? 'bg-[#121824] border-amber-500/70 ring-2 ring-amber-500/25'
                    : 'border-white/15 hover:border-white/30'
                }`}
              >
                <Search className="w-4 h-4 text-amber-400 shrink-0" />
                <input
                  type="text"
                  placeholder="Search songs, artists, albums..."
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSearchFocused(false);
                    }
                  }}
                  aria-label="Search songs by title, artist, or album"
                  className="bg-transparent text-xs lg:text-sm text-white placeholder-zinc-400 ml-2 focus:outline-none w-full min-w-0"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchFocused(false);
                    }}
                    className="text-zinc-400 hover:text-white text-sm font-bold px-1 shrink-0"
                    title="Clear search"
                  >
                    ×
                  </button>
                )}
              </form>

              {/* Desktop Live Search Results Popover */}
              {showLiveDropdown && (
                <div className="absolute right-0 top-full mt-2 w-[360px] lg:w-[420px] max-w-[calc(100vw-2rem)] bg-[#0F1624] border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between bg-black/30">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                      {liveSearchMatches.length > 0
                        ? `${liveSearchMatches.length} Matching ${liveSearchMatches.length === 1 ? 'Song' : 'Songs'}`
                        : 'Search Results'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSearchFocused(false)}
                      className="text-[11px] text-zinc-400 hover:text-white"
                    >
                      Close
                    </button>
                  </div>

                  {liveSearchMatches.length === 0 ? (
                    <div className="p-6 text-center space-y-2">
                      <Music className="w-8 h-8 text-zinc-600 mx-auto" />
                      <p className="text-xs font-bold text-white">No songs found for "{searchQuery.trim()}"</p>
                      <p className="text-[11px] text-zinc-400">
                        Try searching by another song title, choir/artist name, or album name.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                        {liveSearchMatches.slice(0, 8).map((song) => (
                          <button
                            key={song.id}
                            type="button"
                            onClick={() => handlePlayFromSearch(song)}
                            className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-white/10 text-left transition-colors group"
                          >
                            <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-zinc-900 border border-white/10 shrink-0">
                              <img
                                src={song.posterUrl || song.backdropUrl || '/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png'}
                                alt={song.title}
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Play className="w-4 h-4 fill-amber-400 text-amber-400" />
                              </div>
                            </div>

                            <div className="flex-1 min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-amber-300 transition-colors">
                                {song.title}
                              </p>
                              <p className="text-[11px] text-zinc-400 truncate flex items-center gap-1.5">
                                <span className="text-amber-300/90 font-medium truncate">
                                  {song.artistOrChoir || song.director || 'SDA Choir'}
                                </span>
                                {song.album && (
                                  <>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-0.5 text-zinc-400 truncate">
                                      <Disc className="w-3 h-3 shrink-0 text-zinc-500" />
                                      <span className="truncate">{song.album}</span>
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>

                            <span className="px-2 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-[10px] font-bold shrink-0 group-hover:bg-amber-500 group-hover:text-black transition-colors">
                              Play
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="p-2.5 border-t border-white/10 bg-black/30">
                        <button
                          type="button"
                          onClick={() => handleViewAllSearchResults()}
                          className="w-full py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-colors"
                        >
                          View All {liveSearchMatches.length} Results in Catalog
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Search Toggle Button */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
              className={`sm:hidden p-2 rounded-lg border transition-colors ${
                mobileSearchOpen || searchQuery
                  ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                  : 'bg-white/5 border-white/10 text-zinc-300 hover:text-white'
              }`}
              aria-label="Toggle song search"
              title="Search Songs"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Official Website / Install App Button (Desktop xl+ to keep laptops roomy) */}
            <button
              onClick={() => setWebsiteModalOpen(true)}
              className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              title="Open Public Website Link, QR Code & Install App"
            >
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
              <span>Share App</span>
            </button>

            {/* Profile Dropdown / Auth Actions */}
            <div className="relative shrink-0">
              {userProfile ? (
                <div>
                  <button
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-1.5 p-1 rounded-full hover:ring-2 hover:ring-amber-500/40 transition-all focus:outline-none"
                  >
                    {userProfile.photoURL ? (
                      <img
                        src={userProfile.photoURL}
                        alt={userProfile.displayName}
                        className="w-8 h-8 rounded-full object-cover ring-1 ring-white/20"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-zinc-800 text-white flex items-center justify-center text-xs font-bold border border-white/20">
                        {userProfile.displayName.charAt(0)}
                      </div>
                    )}
                    <span className="hidden xl:block text-xs font-medium text-zinc-200 max-w-[110px] truncate">
                      {userProfile.displayName}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-400 hidden lg:block" />
                  </button>

                  {userDropdownOpen && (
                    <div
                      className="absolute right-0 mt-2 w-64 py-2 bg-[#121824] border border-white/10 rounded-2xl shadow-2xl z-50 animate-in fade-in slide-in-from-top-2"
                      onClick={() => setUserDropdownOpen(false)}
                    >
                      <div className="px-4 py-3 border-b border-white/10">
                        <p className="text-sm font-semibold text-white truncate">{userProfile.displayName}</p>
                        <p className="text-xs text-zinc-400 truncate">{userProfile.email}</p>
                        <div className="mt-2 flex items-center gap-2">
                          <span
                            className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full ${
                              userProfile.role === 'admin'
                                ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                                : 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {userProfile.role}
                          </span>
                          <span className="text-[10px] text-zinc-500">Status: {userProfile.status}</span>
                        </div>
                      </div>

                      <button
                        onClick={() => navigateTab('watchlist')}
                        className="w-full text-left px-4 py-2.5 text-sm text-zinc-300 hover:text-white hover:bg-white/5 flex items-center gap-2"
                      >
                        <Bookmark className="w-4 h-4 text-amber-400" />
                        My Worship Playlist ({watchlist.length})
                      </button>

                      <button
                        onClick={() => setWebsiteModalOpen(true)}
                        className="w-full text-left px-4 py-2.5 text-sm text-emerald-300 hover:bg-emerald-500/10 flex items-center gap-2"
                      >
                        <Globe className="w-4 h-4 text-emerald-400" />
                        Install / Share Website
                      </button>

                      {isAdmin && (
                        <>
                          <button
                            onClick={() => {
                              onSelectAdminTab?.('content');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm text-amber-300 hover:bg-amber-500/10 flex items-center gap-2"
                          >
                            <Upload className="w-4 h-4 text-amber-400" />
                            Upload Sacred Song (Audio / Video)
                          </button>
                          <button
                            onClick={() => {
                              onSelectAdminTab?.('content');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm text-red-300 hover:bg-red-500/10 flex items-center gap-2"
                          >
                            <ShieldCheck className="w-4 h-4 text-red-400" />
                            Admin Dashboard
                          </button>
                          <button
                            onClick={() => {
                              onSelectAdminTab?.('ads');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm text-amber-300 hover:bg-amber-500/10 flex items-center gap-2"
                          >
                            <Megaphone className="w-4 h-4 text-amber-400" />
                            Advertising & Monetization
                          </button>
                          <button
                            onClick={() => {
                              onSelectAdminTab?.('database');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm text-blue-300 hover:bg-blue-500/10 flex items-center gap-2"
                          >
                            <Database className="w-4 h-4 text-blue-400" />
                            Firestore Database
                          </button>
                        </>
                      )}

                      <div className="my-1 border-t border-white/10" />

                      <button
                        onClick={() => signOut()}
                        className="w-full text-left px-4 py-2 text-sm text-zinc-400 hover:text-red-400 hover:bg-white/5 flex items-center gap-2"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  onClick={() => {
                    setSignInError(null);
                    setSignInModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 shadow-md shadow-red-900/40 whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
              )}
            </div>

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5 shrink-0"
              aria-label="Open navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Expandable Search Panel + Instant Results */}
      {(mobileSearchOpen || searchQuery.trim().length > 0) && (
        <div className="sm:hidden border-t border-white/10 bg-[#0D1320] px-3 py-2.5 space-y-2.5">
          <form onSubmit={handleViewAllSearchResults} className="flex items-center gap-2">
            <div className="flex-1 flex items-center bg-black/50 border border-amber-500/40 rounded-xl px-3 py-2">
              <Search className="w-4 h-4 text-amber-400 shrink-0" />
              <input
                ref={mobileSearchInputRef}
                type="text"
                placeholder="Search title, artist, or album..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                aria-label="Search songs on mobile"
                className="bg-transparent text-sm text-white placeholder-zinc-400 ml-2 focus:outline-none w-full min-w-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-zinc-400 hover:text-white px-1 font-bold"
                >
                  ×
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen(false);
                setSearchFocused(false);
              }}
              className="px-2.5 py-2 rounded-xl bg-white/5 text-xs text-zinc-300 font-semibold"
            >
              Done
            </button>
          </form>

          {searchQuery.trim().length > 0 && (
            <div className="bg-[#080C14] border border-white/10 rounded-xl overflow-hidden">
              {liveSearchMatches.length === 0 ? (
                <div className="p-4 text-center text-xs text-zinc-400">
                  No songs found matching <span className="text-white font-semibold">"{searchQuery.trim()}"</span>
                </div>
              ) : (
                <>
                  <div className="max-h-60 overflow-y-auto divide-y divide-white/5">
                    {liveSearchMatches.slice(0, 6).map((song) => (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => handlePlayFromSearch(song)}
                        className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-white/10"
                      >
                        <img
                          src={song.posterUrl || song.backdropUrl || '/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png'}
                          alt={song.title}
                          className="w-9 h-9 rounded-lg object-cover shrink-0 border border-white/10"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white truncate">{song.title}</p>
                          <p className="text-[11px] text-amber-300/90 truncate">
                            {song.artistOrChoir || 'SDA Choir'}
                            {song.album ? ` · ${song.album}` : ''}
                          </p>
                        </div>
                        <Play className="w-4 h-4 fill-amber-400 text-amber-400 shrink-0" />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleViewAllSearchResults()}
                    className="w-full py-2 bg-amber-500 text-black text-xs font-bold text-center"
                  >
                    See All {liveSearchMatches.length} Results
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#0B0F17] px-4 pt-3 pb-6 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                navigateTab('home');
                setMobileMenuOpen(false);
              }}
              className="px-3 py-2 text-left rounded-lg bg-white/5 text-sm font-medium text-white"
            >
              Home
            </button>
            <button
              onClick={() => {
                navigateTab('foryou');
                setMobileMenuOpen(false);
              }}
              className="px-3 py-2 text-left rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-sm font-medium text-emerald-300 flex items-center justify-between"
            >
              <span>For You</span>
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
            </button>
            <button
              onClick={() => {
                setSelectedGenre('All');
                navigateTab('genres');
                setMobileMenuOpen(false);
              }}
              className="px-3 py-2 text-left rounded-lg bg-white/5 text-sm font-medium text-white flex items-center justify-between"
            >
              <span>Sacred Music</span>
              <Music className="w-3.5 h-3.5 text-amber-400" />
            </button>
            <button
              onClick={() => {
                navigateTab('watchlist');
                setMobileMenuOpen(false);
              }}
              className="px-3 py-2 text-left rounded-lg bg-white/5 text-sm font-medium text-white flex items-center justify-between"
            >
              <span>My Worship Playlist</span>
              <span className="text-xs px-1.5 py-0.5 rounded-full bg-amber-500 text-black font-bold">
                {watchlist.length}
              </span>
            </button>
            <button
              onClick={() => {
                navigateTab('community');
                setMobileMenuOpen(false);
              }}
              className="px-3 py-2 text-left rounded-lg bg-white/5 text-sm font-medium text-white"
            >
              Community Picks
            </button>
            <button
              onClick={() => {
                setWebsiteModalOpen(true);
                setMobileMenuOpen(false);
              }}
              className="px-3 py-2 text-left rounded-lg bg-emerald-500/20 border border-emerald-500/30 text-sm font-medium text-emerald-300 flex items-center justify-between"
            >
              <span>Share / Install</span>
              <Globe className="w-3.5 h-3.5 text-emerald-400" />
            </button>
            {isAdmin && (
              <>
                <button
                  onClick={() => {
                    onSelectAdminTab?.('content');
                    navigateTab('admin');
                    setMobileMenuOpen(false);
                  }}
                  className="px-3 py-2 text-left rounded-lg bg-amber-500/20 border border-amber-500/30 text-sm font-medium text-amber-300 flex items-center justify-between"
                >
                  <span>Upload Track</span>
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                </button>
                <button
                  onClick={() => {
                    onSelectAdminTab?.('content');
                    navigateTab('admin');
                    setMobileMenuOpen(false);
                  }}
                  className="px-3 py-2 text-left rounded-lg bg-red-950/40 border border-red-800/40 text-sm font-medium text-red-300"
                >
                  Admin Portal
                </button>
              </>
            )}
          </div>

          <div className="pt-2 border-t border-white/10 space-y-2">
            <p className="text-xs uppercase font-bold text-zinc-400 pt-1">Sacred Categories</p>
            <div className="flex flex-wrap gap-2">
              {(['SDA Choirs', 'Quartets & Acapella', 'Hymns & Vespers', 'Youth Praise'] as GenreType[]).map((g) => (
                <button
                  key={g}
                  onClick={() => handleGenreClick(g)}
                  className="px-3 py-1 rounded-full text-xs font-medium bg-white/5 text-zinc-300 hover:text-white border border-white/10 hover:border-amber-500/40"
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sign In Modal */}
      {signInModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#121824] border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <UserIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Sign In to TUMUTENDEREZE SDA MUSIC</h3>
                  <p className="text-[11px] text-zinc-400">Worshippers & Authorized Administrators</p>
                </div>
              </div>
              <button
                onClick={() => setSignInModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {signInError && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs">
                {signInError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-100 text-zinc-900 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition shadow"
            >
              <LogIn className="w-4 h-4 text-red-600" />
              <span>Continue with Google Account</span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-white/10" />
              <span className="flex-shrink mx-3 text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                Or Sign In with Email
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-zinc-300 block">Registered Email Address</label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter your email address..."
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs sm:text-sm transition shadow-lg shadow-red-950/40"
              >
                Sign In
              </button>
            </form>

            <p className="text-[11px] text-zinc-500 text-center">
              Note: Video uploads and catalog management are strictly restricted to verified administrators.
            </p>
          </div>
        </div>
      )}

      {/* Official Website & Custom Domain Launch Modal */}
      <WebsiteLaunchModal isOpen={websiteModalOpen} onClose={() => setWebsiteModalOpen(false)} />
    </nav>
  );
};
