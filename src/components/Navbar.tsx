import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Music,
  Search,
  Heart,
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
  Disc,
  Video,
  Settings,
  BarChart3
} from 'lucide-react';
import { useAuth, BOOTSTRAP_ADMIN_EMAIL } from '../context/AuthContext';
import { useMovies } from '../context/MovieContext';
import { GenreType, Movie } from '../types';
import { WebsiteLaunchModal } from './WebsiteLaunchModal';
import { MainAppTab } from './BottomNav';
import { sdaHymnalCover } from '../assets/mediaAssets';

interface NavbarProps {
  currentTab: MainAppTab;
  setCurrentTab: (tab: MainAppTab) => void;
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

  const navigateTab = (tab: MainAppTab) => {
    minimizeIfExpanded();
    setCurrentTab(tab);
    setSearchFocused(false);
    setMobileMenuOpen(false);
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
    <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-blue-100 shadow-[0_2px_12px_rgba(11,31,77,0.05)] transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-3 lg:gap-8 min-w-0">
          {/* Zone 1: Compact SDA Music Logo + Website Name */}
          <button
            type="button"
            onClick={() => {
              navigateTab('home');
              setSelectedGenre('All');
            }}
            className="flex items-center gap-2.5 text-left group focus-visible:outline-none shrink-0 min-h-[44px]"
          >
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl ring-2 ring-amber-400/80 group-hover:ring-amber-500 transition-all shadow-sm bg-[#0B1F4D] overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png"
                alt="Tumutendereze SDA Music logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="text-sm sm:text-base font-extrabold tracking-tight text-[#0B1F4D] whitespace-nowrap shrink-0">
              Tumutendereze <span className="text-blue-700">SDA Music</span>
            </span>
          </button>

          {/* Zone 2: Clean Desktop Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-semibold text-slate-600"
          >
            <button
              type="button"
              onClick={() => {
                navigateTab('home');
                setSelectedGenre('All');
              }}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentTab === 'home'
                  ? 'text-[#0B1F4D] border-amber-400'
                  : 'border-transparent hover:text-[#0B1F4D]'
              }`}
            >
              Home
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedGenre('All');
                navigateTab('music');
              }}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentTab === 'music' || currentTab === 'genres'
                  ? 'text-[#0B1F4D] border-amber-400'
                  : 'border-transparent hover:text-[#0B1F4D]'
              }`}
            >
              Music
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedGenre('All');
                navigateTab('videos');
              }}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentTab === 'videos'
                  ? 'text-[#0B1F4D] border-amber-400'
                  : 'border-transparent hover:text-[#0B1F4D]'
              }`}
            >
              Videos
            </button>

            <button
              type="button"
              onClick={() => navigateTab('watchlist')}
              className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                currentTab === 'watchlist'
                  ? 'text-[#0B1F4D] border-amber-400'
                  : 'border-transparent hover:text-[#0B1F4D]'
              }`}
            >
              <span>Favorites</span>
              {watchlist.length > 0 && (
                <span className="text-[11px] font-bold text-blue-700 tabular-nums">
                  ({watchlist.length})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateTab('foryou')}
              className={`hidden lg:inline-flex py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                currentTab === 'foryou'
                  ? 'text-[#0B1F4D] border-amber-400'
                  : 'border-transparent hover:text-[#0B1F4D]'
              }`}
            >
              For You
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab?.('content');
                  navigateTab('admin');
                }}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                  currentTab === 'admin'
                    ? 'text-blue-700 border-amber-400'
                    : 'text-blue-700 border-transparent hover:text-[#0B1F4D]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Admin</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Search, Auth & Mobile Hamburger */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Desktop / Tablet Persistent Live Search */}
            <div ref={searchContainerRef} className="relative hidden sm:block">
              <form
                onSubmit={handleViewAllSearchResults}
                className={`flex items-center bg-blue-50/70 border rounded-xl px-3 py-1.5 transition-all w-44 md:w-52 lg:w-64 ${
                  searchFocused || searchQuery
                    ? 'bg-white border-blue-600 ring-2 ring-blue-500/15'
                    : 'border-blue-100 hover:border-blue-300'
                }`}
              >
                <Search className="w-4 h-4 text-blue-700 shrink-0" />
                <input
                  type="text"
                  placeholder="Search songs, choirs..."
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onFocus={() => setSearchFocused(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSearchFocused(false);
                    }
                  }}
                  aria-label="Search songs by title, artist, or album"
                  className="bg-transparent text-xs lg:text-sm text-[#0B1F4D] placeholder-slate-400 ml-2 focus:outline-none w-full min-w-0"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchFocused(false);
                    }}
                    className="text-slate-400 hover:text-[#0B1F4D] text-sm font-bold px-1 shrink-0"
                    title="Clear search"
                  >
                    ×
                  </button>
                )}
              </form>

              {/* Desktop Live Search Results Popover */}
              {showLiveDropdown && (
                <div className="absolute right-0 top-full mt-2 w-[360px] lg:w-[400px] max-w-[calc(100vw-2rem)] bg-white border border-blue-100 rounded-2xl shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-2.5 border-b border-blue-50 flex items-center justify-between bg-blue-50/50">
                    <span className="text-xs font-bold text-[#0B1F4D]">
                      {liveSearchMatches.length > 0
                        ? `${liveSearchMatches.length} Matching ${liveSearchMatches.length === 1 ? 'Song' : 'Songs'}`
                        : 'Search Results'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSearchFocused(false)}
                      className="text-xs text-slate-500 hover:text-[#0B1F4D]"
                    >
                      Close
                    </button>
                  </div>

                  {liveSearchMatches.length === 0 ? (
                    <div className="p-6 text-center space-y-2">
                      <Music className="w-8 h-8 text-slate-300 mx-auto" />
                      <p className="text-xs font-bold text-[#0B1F4D]">
                        No songs found for &ldquo;{searchQuery.trim()}&rdquo;
                      </p>
                      <p className="text-xs text-slate-500">
                        Try searching by another song title, choir name, or album.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="max-h-80 overflow-y-auto divide-y divide-blue-50">
                        {liveSearchMatches.slice(0, 8).map((song) => (
                          <button
                            key={song.id}
                            type="button"
                            onClick={() => handlePlayFromSearch(song)}
                            className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-blue-50/70 text-left transition-colors group"
                          >
                            <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-blue-50 border border-blue-100 shrink-0">
                              <img
                                src={song.posterUrl || song.backdropUrl || sdaHymnalCover}
                                alt={song.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                              <div className="absolute inset-0 bg-[#0B1F4D]/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                                <Play className="w-4 h-4 fill-amber-400 text-amber-400" />
                              </div>
                            </div>

                            <div className="flex-1 min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#0B1F4D] truncate group-hover:text-blue-700 transition-colors">
                                {song.title}
                              </p>
                              <p className="text-xs text-slate-500 truncate flex items-center gap-1.5">
                                <span className="text-blue-700 font-medium truncate">
                                  {song.artistOrChoir || song.director || 'SDA Choir'}
                                </span>
                                {song.album && (
                                  <>
                                    <span>·</span>
                                    <span className="inline-flex items-center gap-0.5 truncate">
                                      <Disc className="w-3 h-3 shrink-0 text-slate-400" />
                                      <span className="truncate">{song.album}</span>
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>

                            <span className="px-2.5 py-1 rounded-lg bg-amber-400 text-[#0B1F4D] text-xs font-bold shrink-0">
                              Play
                            </span>
                          </button>
                        ))}
                      </div>

                      <div className="p-2.5 border-t border-blue-50 bg-blue-50/40">
                        <button
                          type="button"
                          onClick={() => handleViewAllSearchResults()}
                          className="w-full py-2 rounded-xl bg-[#0B1F4D] hover:bg-blue-900 text-white text-xs font-bold transition-colors"
                        >
                          View All {liveSearchMatches.length} Results
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Search Icon Button (>= 44px touch hitbox) */}
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen((prev) => !prev);
                setMobileMenuOpen(false);
              }}
              className={`sm:hidden min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors ${
                mobileSearchOpen || searchQuery
                  ? 'bg-[#0B1F4D] text-amber-400'
                  : 'text-[#0B1F4D] hover:bg-blue-50'
              }`}
              aria-label="Search music and videos"
              title="Search"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* User Profile / Sign In (Desktop & Tablet) */}
            <div className="relative hidden md:block shrink-0">
              {userProfile ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-1.5 p-1 rounded-full hover:bg-blue-50 transition-all focus:outline-none min-h-[40px]"
                    aria-label="Account menu"
                  >
                    {userProfile.photoURL ? (
                      <img
                        src={userProfile.photoURL}
                        alt={userProfile.displayName}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover ring-2 ring-blue-100"
                      />
                    ) : (
                      <div className="w-8 h-8 rounded-full bg-[#0B1F4D] text-amber-400 flex items-center justify-center text-xs font-bold">
                        {userProfile.displayName.charAt(0)}
                      </div>
                    )}
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                  </button>

                  {userDropdownOpen && (
                    <div
                      className="absolute right-0 mt-2 w-64 py-2 bg-white border border-blue-100 rounded-2xl shadow-xl z-50"
                      onClick={() => setUserDropdownOpen(false)}
                    >
                      <div className="px-4 py-3 border-b border-blue-50">
                        <p className="text-sm font-bold text-[#0B1F4D] truncate">{userProfile.displayName}</p>
                        <p className="text-xs text-slate-500 truncate">{userProfile.email}</p>
                        <p className="text-[11px] font-semibold text-blue-700 mt-1 capitalize">
                          {userProfile.role} · {userProfile.status}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigateTab('watchlist')}
                        className="w-full text-left px-4 py-2.5 text-sm text-[#0B1F4D] hover:bg-blue-50 flex items-center gap-2"
                      >
                        <Heart className="w-4 h-4 text-amber-500" />
                        <span>Favorites ({watchlist.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateTab('settings')}
                        className="w-full text-left px-4 py-2.5 text-sm text-[#0B1F4D] hover:bg-blue-50 flex items-center gap-2"
                      >
                        <Settings className="w-4 h-4 text-blue-700" />
                        <span>Settings</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setWebsiteModalOpen(true)}
                        className="w-full text-left px-4 py-2.5 text-sm text-[#0B1F4D] hover:bg-blue-50 flex items-center gap-2"
                      >
                        <Globe className="w-4 h-4 text-blue-700" />
                        <span>Install / Share App</span>
                      </button>

                      {isAdmin && (
                        <>
                          <div className="my-1 border-t border-blue-50" />
                          <button
                            type="button"
                            onClick={() => {
                              onSelectAdminTab?.('content');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 flex items-center gap-2"
                          >
                            <Upload className="w-4 h-4" />
                            <span>Upload Audio / Video</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectAdminTab?.('analytics');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 flex items-center gap-2"
                          >
                            <BarChart3 className="w-4 h-4" />
                            <span>Statistics & Analytics</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectAdminTab?.('ads');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 flex items-center gap-2"
                          >
                            <Megaphone className="w-4 h-4" />
                            <span>AdSense & Sponsors</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectAdminTab?.('database');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50 flex items-center gap-2"
                          >
                            <Database className="w-4 h-4" />
                            <span>Firestore Database</span>
                          </button>
                        </>
                      )}

                      <div className="my-1 border-t border-blue-50" />

                      <button
                        type="button"
                        onClick={() => signOut()}
                        className="w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSignInError(null);
                    setSignInModalOpen(true);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0B1F4D] hover:bg-blue-900 text-white text-xs font-bold transition-colors flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  <LogIn className="w-3.5 h-3.5 text-amber-400" />
                  <span>Sign In</span>
                </button>
              )}
            </div>

            {/* Mobile Hamburger Menu Button (>= 44px touch hitbox) */}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(!mobileMenuOpen);
                setMobileSearchOpen(false);
              }}
              className="md:hidden min-w-[44px] min-h-[44px] rounded-xl text-[#0B1F4D] hover:bg-blue-50 flex items-center justify-center shrink-0 transition-colors"
              aria-label="Open navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Expandable Search Panel + Instant Results */}
      {(mobileSearchOpen || searchQuery.trim().length > 0) && (
        <div className="sm:hidden border-t border-blue-100 bg-blue-50/70 px-3 py-2.5 space-y-2.5">
          <form onSubmit={handleViewAllSearchResults} className="flex items-center gap-2">
            <div className="flex-1 flex items-center bg-white border border-blue-200 rounded-xl px-3 py-2 min-h-[44px]">
              <Search className="w-4 h-4 text-blue-700 shrink-0" />
              <input
                ref={mobileSearchInputRef}
                type="text"
                placeholder="Search title, choir, or hymn..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                aria-label="Search songs on mobile"
                className="bg-transparent text-sm text-[#0B1F4D] placeholder-slate-400 ml-2 focus:outline-none w-full min-w-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-slate-400 hover:text-[#0B1F4D] px-1 font-bold"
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
              className="px-3 py-2 rounded-xl bg-white border border-blue-100 text-xs text-[#0B1F4D] font-bold min-h-[44px]"
            >
              Done
            </button>
          </form>

          {searchQuery.trim().length > 0 && (
            <div className="bg-white border border-blue-100 rounded-xl overflow-hidden shadow-md">
              {liveSearchMatches.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No songs found matching <span className="text-[#0B1F4D] font-bold">&ldquo;{searchQuery.trim()}&rdquo;</span>
                </div>
              ) : (
                <>
                  <div className="max-h-60 overflow-y-auto divide-y divide-blue-50">
                    {liveSearchMatches.slice(0, 6).map((song) => (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => handlePlayFromSearch(song)}
                        className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left hover:bg-blue-50/70"
                      >
                        <img
                          src={song.posterUrl || song.backdropUrl || sdaHymnalCover}
                          alt={song.title}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-lg object-cover shrink-0 border border-blue-100"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-[#0B1F4D] truncate">{song.title}</p>
                          <p className="text-[11px] text-blue-700 truncate">
                            {song.artistOrChoir || 'SDA Choir'}
                            {song.album ? ` · ${song.album}` : ''}
                          </p>
                        </div>
                        <Play className="w-4 h-4 fill-amber-400 text-amber-500 shrink-0" />
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleViewAllSearchResults()}
                    className="w-full py-2.5 bg-[#0B1F4D] text-white text-xs font-bold text-center"
                  >
                    See All {liveSearchMatches.length} Results
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Mobile Hamburger Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-blue-100 bg-white px-4 pt-3 pb-5 space-y-3 shadow-xl max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => navigateTab('music')}
              className="px-3 py-2.5 text-left rounded-xl bg-blue-50/80 hover:bg-blue-100/70 text-xs font-bold text-[#0B1F4D] flex items-center gap-2 min-h-[44px]"
            >
              <Music className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Music Library</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTab('videos')}
              className="px-3 py-2.5 text-left rounded-xl bg-blue-50/80 hover:bg-blue-100/70 text-xs font-bold text-[#0B1F4D] flex items-center gap-2 min-h-[44px]"
            >
              <Video className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Latest Videos</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTab('foryou')}
              className="px-3 py-2.5 text-left rounded-xl bg-blue-50/80 hover:bg-blue-100/70 text-xs font-bold text-[#0B1F4D] flex items-center gap-2 min-h-[44px]"
            >
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <span>For You Mix</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTab('community')}
              className="px-3 py-2.5 text-left rounded-xl bg-blue-50/80 hover:bg-blue-100/70 text-xs font-bold text-[#0B1F4D] flex items-center gap-2 min-h-[44px]"
            >
              <Share2 className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Community</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWebsiteModalOpen(true);
                setMobileMenuOpen(false);
              }}
              className="px-3 py-2.5 text-left rounded-xl bg-blue-50/80 hover:bg-blue-100/70 text-xs font-bold text-[#0B1F4D] flex items-center gap-2 min-h-[44px]"
            >
              <Globe className="w-4 h-4 text-blue-700 shrink-0" />
              <span>Install App</span>
            </button>
            {userProfile ? (
              <button
                type="button"
                onClick={() => navigateTab('settings')}
                className="px-3 py-2.5 text-left rounded-xl bg-[#0B1F4D] text-white text-xs font-bold flex items-center gap-2 min-h-[44px]"
              >
                <Settings className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="truncate">{userProfile.displayName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setSignInError(null);
                  setSignInModalOpen(true);
                }}
                className="px-3 py-2.5 text-left rounded-xl bg-amber-400 text-[#0B1F4D] text-xs font-extrabold flex items-center gap-2 min-h-[44px]"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>Sign In</span>
              </button>
            )}
          </div>

          {isAdmin && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-blue-100">
              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab?.('content');
                  navigateTab('admin');
                }}
                className="px-3 py-2.5 text-left rounded-xl bg-[#0B1F4D] text-white text-xs font-bold flex items-center gap-2 min-h-[44px]"
              >
                <Upload className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Admin Upload</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab?.('analytics');
                  navigateTab('admin');
                }}
                className="px-3 py-2.5 text-left rounded-xl bg-blue-700 text-white text-xs font-bold flex items-center gap-2 min-h-[44px]"
              >
                <BarChart3 className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Analytics</span>
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-blue-100 space-y-2">
            <p className="text-xs font-bold text-slate-500">Sacred Categories</p>
            <div className="flex flex-wrap gap-2">
              {(['Choirs & Choral', 'Acapella & Quartets', 'Hymns & Vespers', 'Youth & Praise'] as GenreType[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleGenreClick(g)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    selectedGenre === g && currentTab === 'genres'
                      ? 'bg-[#0B1F4D] text-white border-[#0B1F4D]'
                      : 'bg-blue-50/70 text-[#0B1F4D] border-blue-100 hover:bg-blue-100'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Sign In Modal (Preserved with Google & Email Auth) */}
      {signInModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B1F4D]/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white border border-blue-100 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl text-[#0B1F4D]">
            <div className="flex items-center justify-between border-b border-blue-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#0B1F4D] flex items-center justify-center text-amber-400">
                  <UserIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#0B1F4D]">Sign In to Tumutendereze</h3>
                  <p className="text-xs text-slate-500">Worshippers &amp; Authorized Administrators</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSignInModalOpen(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-[#0B1F4D] hover:bg-blue-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {signInError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                {signInError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0B1F4D] hover:bg-blue-900 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition shadow-sm min-h-[44px]"
            >
              <LogIn className="w-4 h-4 text-amber-400" />
              <span>Continue with Google Account</span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-blue-100" />
              <span className="flex-shrink mx-3 text-[11px] font-semibold text-slate-400">
                Or Sign In with Email
              </span>
              <div className="flex-grow border-t border-blue-100" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#0B1F4D] block">Registered Email Address</label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter your email address..."
                  className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-3.5 py-2.5 text-sm text-[#0B1F4D] placeholder-slate-400 focus:outline-none focus:border-blue-600 min-h-[44px]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B1F4D] font-extrabold text-xs sm:text-sm transition shadow-sm min-h-[44px]"
              >
                Sign In
              </button>
            </form>

            <p className="text-[11px] text-slate-500 text-center">
              Media uploads and catalog management are restricted to verified administrators.
            </p>
          </div>
        </div>
      )}

      {/* Official Website & Custom Domain Launch Modal */}
      <WebsiteLaunchModal isOpen={websiteModalOpen} onClose={() => setWebsiteModalOpen(false)} />
    </header>
  );
};
