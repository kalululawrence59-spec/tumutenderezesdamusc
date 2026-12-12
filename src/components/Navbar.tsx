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
  BarChart3,
  BookOpen
} from 'lucide-react';
import { useAuth, BOOTSTRAP_ADMIN_EMAIL } from '../context/AuthContext';
import { useMovies } from '../context/MovieContext';
import { GenreType, Movie } from '../types';
import { WebsiteLaunchModal } from './WebsiteLaunchModal';
import { MainAppTab } from './BottomNav';
import { ArtworkImage } from './ArtworkImage';

interface NavbarProps {
  currentTab: MainAppTab;
  setCurrentTab: (tab: MainAppTab) => void;
  onSelectAdminTab?: (subTab: 'content' | 'users' | 'analytics' | 'database' | 'ads') => void;
  externalSignInOpen?: boolean;
  onCloseExternalSignIn?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  onSelectAdminTab,
  externalSignInOpen = false,
  onCloseExternalSignIn
}) => {
  const { userProfile, currentUser, isAdmin, signInWithGoogle, simulateSignIn, signOut } = useAuth();
  const canAccessAdmin = isAdmin && Boolean(currentUser);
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

  useEffect(() => {
    if (externalSignInOpen) {
      setSignInError(null);
      setSignInModalOpen(true);
    }
  }, [externalSignInOpen]);

  const closeSignIn = () => {
    setSignInModalOpen(false);
    onCloseExternalSignIn?.();
  };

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
        (m.description && m.description.toLowerCase().includes(q)) ||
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
      closeSignIn();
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
    if (trimmed === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
      setSignInError('Administrator access requires verified Google Sign-In. Please click "Continue with Google Account" above.');
      return;
    }
    try {
      await simulateSignIn('viewer', trimmed);
      setEmailInput('');
      closeSignIn();
    } catch (err: any) {
      setSignInError(err?.message || 'Unable to sign in with email.');
    }
  };

  const showLiveDropdown = searchFocused && searchQuery.trim().length > 0;

  return (
    <header className="sticky top-0 z-30 w-full bg-[#070B14]/90 backdrop-blur-xl border-b border-white/[0.08] transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-3 min-w-0">
          {/* Mobile Brand Logo (Hidden on md+ because DesktopSidebar displays brand) */}
          <button
            type="button"
            onClick={() => {
              navigateTab('home');
              setSelectedGenre('All');
            }}
            className="flex md:hidden items-center gap-2 text-left group focus-visible:outline-none shrink-0 min-h-[44px]"
          >
            <div className="w-9 h-9 rounded-xl ring-1 ring-amber-400/80 bg-[#0B1F4D] overflow-hidden shrink-0">
              <img
                src="/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png"
                alt="Tumutendereze SDA Music logo"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <span className="text-sm font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              Tumutendereze <span className="text-amber-400">SDA</span>
            </span>
          </button>

          {/* Desktop Persistent Live Search Bar */}
          <div ref={searchContainerRef} className="relative hidden md:block flex-1 max-w-xl">
            <form
              onSubmit={handleViewAllSearchResults}
              className={`flex items-center bg-[#0D162B] border rounded-full px-4 py-2 transition-all w-full ${
                searchFocused || searchQuery
                  ? 'border-blue-500 ring-2 ring-blue-500/20 bg-[#101C36]'
                  : 'border-white/10 hover:border-white/20'
              }`}
            >
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Search songs, sermons, speakers, choirs, or videos..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setSearchFocused(false);
                  }
                }}
                aria-label="Search songs by title, artist, choir, or album"
                className="bg-transparent text-xs lg:text-sm text-white placeholder-slate-400 ml-2.5 focus:outline-none w-full min-w-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchFocused(false);
                  }}
                  className="text-slate-400 hover:text-white text-sm font-bold px-1.5 shrink-0 cursor-pointer"
                  title="Clear search"
                >
                  ×
                </button>
              )}
            </form>

            {/* Desktop Live Search Results Popover */}
            {showLiveDropdown && (
              <div className="absolute left-0 top-full mt-2 w-full max-w-lg bg-[#0B1221] border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-50">
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between bg-[#0E1830]">
                  <span className="text-xs font-bold text-white">
                    {liveSearchMatches.length > 0
                      ? `${liveSearchMatches.length} Matching ${liveSearchMatches.length === 1 ? 'Track' : 'Tracks'}`
                      : 'Search Results'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchFocused(false)}
                    className="text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {liveSearchMatches.length === 0 ? (
                  <div className="p-6 text-center space-y-2">
                    <Music className="w-8 h-8 text-slate-500 mx-auto" />
                    <p className="text-xs font-bold text-white">
                      No songs found for &ldquo;{searchQuery.trim()}&rdquo;
                    </p>
                    <p className="text-xs text-slate-400">
                      Try another song title, choir name, hymn number, or album.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
                      {liveSearchMatches.slice(0, 8).map((song) => (
                        <button
                          key={song.id}
                          type="button"
                          onClick={() => handlePlayFromSearch(song)}
                          className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-white/[0.06] text-left transition-colors group cursor-pointer"
                        >
                          <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-[#0F1A33] border border-white/10 shrink-0">
                            <ArtworkImage
                              src={song.posterUrl}
                              backdropSrc={song.backdropUrl}
                              coverStoragePath={song.coverStoragePath}
                              alt={song.title}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                              <Play className="w-4 h-4 fill-amber-400 text-amber-400" />
                            </div>
                          </div>

                          <div className="flex-1 min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-white truncate group-hover:text-amber-300 transition-colors">
                              {song.title}
                            </p>
                            <p className="text-xs text-slate-400 truncate flex items-center gap-1.5">
                              <span className="text-blue-400 font-medium truncate">
                                {song.artistOrChoir || song.director || 'SDA Choir'}
                              </span>
                              {song.album && (
                                <>
                                  <span>·</span>
                                  <span className="inline-flex items-center gap-0.5 truncate">
                                    <Disc className="w-3 h-3 shrink-0 text-slate-500" />
                                    <span className="truncate">{song.album}</span>
                                  </span>
                                </>
                              )}
                            </p>
                          </div>

                          <span className="px-2.5 py-1 rounded-full bg-amber-400 text-[#050811] text-xs font-extrabold shrink-0">
                            Play
                          </span>
                        </button>
                      ))}
                    </div>

                    <div className="p-2.5 border-t border-white/10 bg-[#080D18]">
                      <button
                        type="button"
                        onClick={() => handleViewAllSearchResults()}
                        className="w-full py-2 rounded-xl bg-blue-700 hover:bg-blue-600 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        View All {liveSearchMatches.length} Results
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Quick Desktop Browse Pills */}
            <div className="hidden lg:flex items-center gap-1 bg-[#0B1221] border border-white/[0.08] p-1 rounded-full">
              <button
                type="button"
                onClick={() => {
                  setSelectedGenre('All');
                  navigateTab('music');
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  currentTab === 'music' ? 'bg-blue-700 text-white' : 'text-slate-300 hover:text-white'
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
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  currentTab === 'videos' ? 'bg-blue-700 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Videos
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedGenre('All');
                  navigateTab('sermons');
                }}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  currentTab === 'sermons' ? 'bg-blue-700 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Sermons
              </button>
              <button
                type="button"
                onClick={() => navigateTab('watchlist')}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  currentTab === 'watchlist' ? 'bg-blue-700 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                Favorites
              </button>
            </div>

            {/* Mobile Search Icon Button (>= 44px touch hitbox) */}
            <button
              type="button"
              onClick={() => {
                setMobileSearchOpen((prev) => !prev);
                setMobileMenuOpen(false);
              }}
              className={`md:hidden min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-colors ${
                mobileSearchOpen || searchQuery
                  ? 'bg-amber-400 text-[#050811]'
                  : 'text-slate-200 hover:bg-white/10'
              }`}
              aria-label="Search music and videos"
              title="Search"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Mobile Profile / Sign-In Button (>= 44px touch hitbox) */}
            {userProfile ? (
              <button
                type="button"
                onClick={() => navigateTab('settings')}
                className="md:hidden min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-white/10 transition-colors"
                aria-label="Account and settings"
                title={userProfile.displayName}
              >
                {userProfile.photoURL ? (
                  <img
                    src={userProfile.photoURL}
                    alt={userProfile.displayName}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover ring-1 ring-amber-400/70"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-full bg-blue-700 text-white text-xs font-bold flex items-center justify-center">
                    {userProfile.displayName.charAt(0)}
                  </span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSignInError(null);
                  setSignInModalOpen(true);
                }}
                className="md:hidden min-w-[44px] min-h-[44px] rounded-full text-amber-400 hover:bg-white/10 flex items-center justify-center transition-colors"
                aria-label="Sign In"
                title="Sign In"
              >
                <UserIcon className="w-5 h-5" />
              </button>
            )}

            {/* Desktop Profile / Sign In Dropdown */}
            <div className="relative hidden md:block shrink-0">
              {userProfile ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                    className="flex items-center gap-2 py-1 pl-1 pr-2.5 rounded-full bg-[#0D162B] hover:bg-[#13203D] border border-white/10 transition-all focus:outline-none min-h-[40px] cursor-pointer"
                    aria-label="Account menu"
                  >
                    {userProfile.photoURL ? (
                      <img
                        src={userProfile.photoURL}
                        alt={userProfile.displayName}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover ring-1 ring-amber-400/60"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-blue-700 text-white flex items-center justify-center text-xs font-bold">
                        {userProfile.displayName.charAt(0)}
                      </div>
                    )}
                    <span className="text-xs font-semibold text-white max-w-[110px] truncate">
                      {userProfile.displayName}
                    </span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  </button>

                  {userDropdownOpen && (
                    <div
                      className="absolute right-0 mt-2 w-64 py-2 bg-[#0B1221] border border-white/15 rounded-2xl shadow-2xl z-50"
                      onClick={() => setUserDropdownOpen(false)}
                    >
                      <div className="px-4 py-3 border-b border-white/10">
                        <p className="text-sm font-bold text-white truncate">{userProfile.displayName}</p>
                        <p className="text-xs text-slate-400 truncate">{userProfile.email}</p>
                        <p className="text-[11px] font-semibold text-amber-400 mt-1 capitalize">
                          {userProfile.role} · {userProfile.status}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => navigateTab('watchlist')}
                        className="w-full text-left px-4 py-2.5 text-sm text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <Heart className="w-4 h-4 text-amber-400" />
                        <span>Favorites ({watchlist.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => navigateTab('settings')}
                        className="w-full text-left px-4 py-2.5 text-sm text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <Settings className="w-4 h-4 text-blue-400" />
                        <span>Settings</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setWebsiteModalOpen(true)}
                        className="w-full text-left px-4 py-2.5 text-sm text-slate-200 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                      >
                        <Globe className="w-4 h-4 text-blue-400" />
                        <span>Install / Share App</span>
                      </button>

                      {canAccessAdmin && (
                        <>
                          <div className="my-1 border-t border-white/10" />
                          <button
                            type="button"
                            onClick={() => {
                              onSelectAdminTab?.('content');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-amber-300 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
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
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-amber-300 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                          >
                            <BarChart3 className="w-4 h-4" />
                            <span>Statistics &amp; Analytics</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectAdminTab?.('ads');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-amber-300 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                          >
                            <Megaphone className="w-4 h-4" />
                            <span>AdSense &amp; Sponsors</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectAdminTab?.('database');
                              navigateTab('admin');
                            }}
                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-amber-300 hover:bg-white/[0.06] flex items-center gap-2 cursor-pointer"
                          >
                            <Database className="w-4 h-4" />
                            <span>Firestore Database</span>
                          </button>
                        </>
                      )}

                      <div className="my-1 border-t border-white/10" />

                      <button
                        type="button"
                        onClick={() => signOut()}
                        className="w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 flex items-center gap-2 cursor-pointer"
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
                  className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-[#050811] text-xs font-extrabold transition-colors flex items-center gap-1.5 shadow-sm whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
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
              className="md:hidden min-w-[44px] min-h-[44px] rounded-full text-slate-200 hover:bg-white/10 flex items-center justify-center shrink-0 transition-colors"
              aria-label="Open navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Expandable Search Panel + Instant Results */}
      {(mobileSearchOpen || searchQuery.trim().length > 0) && (
        <div className="md:hidden border-t border-white/10 bg-[#080E1C] px-3 py-2.5 space-y-2.5">
          <form onSubmit={handleViewAllSearchResults} className="flex items-center gap-2">
            <div className="flex-1 flex items-center bg-[#0F1830] border border-white/15 rounded-full px-3.5 py-2 min-h-[44px]">
              <Search className="w-4 h-4 text-blue-400 shrink-0" />
              <input
                ref={mobileSearchInputRef}
                type="text"
                placeholder="Search songs, sermons, speakers, or choirs..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                aria-label="Search songs on mobile"
                className="bg-transparent text-sm text-white placeholder-slate-400 ml-2 focus:outline-none w-full min-w-0"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-slate-400 hover:text-white px-1 font-bold"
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
              className="px-3.5 py-2 rounded-full bg-white/10 text-xs text-white font-bold min-h-[44px]"
            >
              Done
            </button>
          </form>

          {searchQuery.trim().length > 0 && (
            <div className="bg-[#0B1221] border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
              {liveSearchMatches.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-400">
                  No songs found matching <span className="text-white font-bold">&ldquo;{searchQuery.trim()}&rdquo;</span>
                </div>
              ) : (
                <>
                  <div className="max-h-60 overflow-y-auto divide-y divide-white/[0.06]">
                    {liveSearchMatches.slice(0, 6).map((song) => (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => handlePlayFromSearch(song)}
                        className="w-full px-3 py-2.5 flex items-center gap-2.5 text-left hover:bg-white/[0.06]"
                      >
                        <ArtworkImage
                          src={song.posterUrl}
                          backdropSrc={song.backdropUrl}
                          coverStoragePath={song.coverStoragePath}
                          alt={song.title}
                          className="w-10 h-10 rounded-lg object-cover shrink-0 border border-white/10"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white truncate">{song.title}</p>
                          <p className="text-[11px] text-blue-400 truncate">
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
                    className="w-full py-2.5 bg-blue-700 text-white text-xs font-bold text-center"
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
        <div className="md:hidden border-t border-white/10 bg-[#080E1C] px-4 pt-3 pb-5 space-y-3 shadow-2xl max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => navigateTab('music')}
              className="px-3 py-2.5 text-left rounded-xl bg-[#0F1830] hover:bg-[#162344] border border-white/10 text-xs font-bold text-white flex items-center gap-2 min-h-[44px]"
            >
              <Music className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Music Library</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTab('videos')}
              className="px-3 py-2.5 text-left rounded-xl bg-[#0F1830] hover:bg-[#162344] border border-white/10 text-xs font-bold text-white flex items-center gap-2 min-h-[44px]"
            >
              <Video className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Latest Videos</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTab('sermons')}
              className="px-3 py-2.5 text-left rounded-xl bg-[#0F1830] hover:bg-[#162344] border border-white/10 text-xs font-bold text-white flex items-center gap-2 min-h-[44px]"
            >
              <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Sermons</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTab('foryou')}
              className="px-3 py-2.5 text-left rounded-xl bg-[#0F1830] hover:bg-[#162344] border border-white/10 text-xs font-bold text-white flex items-center gap-2 min-h-[44px]"
            >
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>For You Mix</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTab('community')}
              className="px-3 py-2.5 text-left rounded-xl bg-[#0F1830] hover:bg-[#162344] border border-white/10 text-xs font-bold text-white flex items-center gap-2 min-h-[44px]"
            >
              <Share2 className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Community</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setWebsiteModalOpen(true);
                setMobileMenuOpen(false);
              }}
              className="px-3 py-2.5 text-left rounded-xl bg-[#0F1830] hover:bg-[#162344] border border-white/10 text-xs font-bold text-white flex items-center gap-2 min-h-[44px]"
            >
              <Globe className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Install App</span>
            </button>
            {userProfile ? (
              <button
                type="button"
                onClick={() => navigateTab('settings')}
                className="px-3 py-2.5 text-left rounded-xl bg-blue-700 text-white text-xs font-bold flex items-center gap-2 min-h-[44px]"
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
                className="px-3 py-2.5 text-left rounded-xl bg-amber-400 text-[#050811] text-xs font-extrabold flex items-center gap-2 min-h-[44px]"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>Sign In</span>
              </button>
            )}
          </div>

          {canAccessAdmin && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  onSelectAdminTab?.('content');
                  navigateTab('admin');
                }}
                className="px-3 py-2.5 text-left rounded-xl bg-blue-800/70 border border-blue-500/30 text-white text-xs font-bold flex items-center gap-2 min-h-[44px]"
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
                className="px-3 py-2.5 text-left rounded-xl bg-blue-800/70 border border-blue-500/30 text-white text-xs font-bold flex items-center gap-2 min-h-[44px]"
              >
                <BarChart3 className="w-4 h-4 text-amber-400 shrink-0" />
                <span>Analytics</span>
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-white/10 space-y-2">
            <p className="text-xs font-bold text-slate-400">Sacred Categories</p>
            <div className="flex flex-wrap gap-2">
              {(['Choirs & Choral', 'Acapella & Quartets', 'Hymns & Vespers', 'Youth & Praise', 'Sermons'] as GenreType[]).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => handleGenreClick(g)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    selectedGenre === g && currentTab === 'genres'
                      ? 'bg-amber-400 text-[#050811] border-amber-400'
                      : 'bg-[#0F1830] text-slate-200 border-white/10 hover:border-blue-500/40'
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
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0B1221] border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl text-white">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-700 flex items-center justify-center text-amber-400">
                  <UserIcon className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Sign In to Tumutendereze</h3>
                  <p className="text-xs text-slate-400">Worshippers &amp; Authorized Administrators</p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeSignIn}
                className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {signInError && (
              <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs">
                {signInError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-700 hover:bg-blue-600 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition shadow-sm min-h-[44px] cursor-pointer"
            >
              <LogIn className="w-4 h-4 text-amber-400" />
              <span>Continue with Google Account</span>
            </button>

            <div className="relative flex py-1 items-center">
              <div className="flex-grow border-t border-white/10" />
              <span className="flex-shrink mx-3 text-[11px] font-semibold text-slate-400">
                Or Sign In with Email
              </span>
              <div className="flex-grow border-t border-white/10" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-200 block">Registered Email Address</label>
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Enter your email address..."
                  className="w-full bg-[#070B14] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 min-h-[44px]"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#050811] font-extrabold text-xs sm:text-sm transition shadow-sm min-h-[44px] cursor-pointer"
              >
                Sign In
              </button>
            </form>

            <p className="text-[11px] text-slate-400 text-center">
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
