import React from 'react';
import {
  Home,
  Music,
  Video,
  Heart,
  Sparkles,
  Share2,
  Settings,
  ShieldCheck,
  Upload,
  BarChart3,
  Database,
  Megaphone,
  Disc,
  Mic2,
  BookOpen,
  Compass,
  Globe,
  LogIn,
  LogOut
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useMovies } from '../context/MovieContext';
import { GenreType } from '../types';
import { MainAppTab } from './BottomNav';

interface DesktopSidebarProps {
  currentTab: MainAppTab;
  onSelectTab: (tab: MainAppTab) => void;
  onSelectGenre: (genre: GenreType | 'All') => void;
  onOpenAdmin: (subTab: 'content' | 'users' | 'analytics' | 'database' | 'ads') => void;
  onOpenWebsiteModal: () => void;
  onOpenSignIn: () => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  currentTab,
  onSelectTab,
  onSelectGenre,
  onOpenAdmin,
  onOpenWebsiteModal,
  onOpenSignIn
}) => {
  const { userProfile, currentUser, isAdmin, signOut } = useAuth();
  const canAccessAdmin = isAdmin && Boolean(currentUser);
  const { watchlist, selectedGenre, activeMovie } = useMovies();

  const primaryNav: Array<{
    id: MainAppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'music', label: 'Music', icon: Music },
    { id: 'videos', label: 'Videos', icon: Video },
    { id: 'sermons', label: 'Sermons', icon: BookOpen },
    { id: 'genres', label: 'Gospel & Choirs', icon: Compass },
    { id: 'foryou', label: 'For You', icon: Sparkles },
    { id: 'community', label: 'Community', icon: Share2 }
  ];

  const playlists: Array<{ genre: GenreType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { genre: 'Choirs & Choral', label: 'SDA Choirs & Choral', icon: Mic2 },
    { genre: 'Acapella & Quartets', label: 'Quartets & Acapella', icon: Disc },
    { genre: 'Hymns & Vespers', label: 'Hymns & Vespers', icon: BookOpen },
    { genre: 'Youth & Praise', label: 'Youth & Praise', icon: Sparkles },
    { genre: 'Instrumental Worship', label: 'Instrumental Worship', icon: Music },
    { genre: 'Sermons', label: 'SDA Sermons', icon: BookOpen }
  ];

  return (
    <aside
      aria-label="Desktop navigation sidebar"
      className={`hidden md:flex flex-col fixed inset-y-0 left-0 w-64 lg:w-72 z-30 bg-[#070B14] border-r border-white/[0.08] select-none transition-all ${
        activeMovie ? 'pb-[88px]' : ''
      }`}
    >
      {/* Brand Lockup */}
      <div className="px-5 pt-5 pb-4 border-b border-white/[0.06]">
        <button
          type="button"
          onClick={() => {
            onSelectGenre('All');
            onSelectTab('home');
          }}
          className="flex items-center gap-3 text-left group w-full focus-visible:outline-none cursor-pointer"
        >
          <div className="w-10 h-10 rounded-xl ring-1 ring-amber-400/70 group-hover:ring-amber-400 transition-all bg-[#0B1F4D] overflow-hidden shrink-0 shadow-lg shadow-blue-950/50">
            <img
              src="/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png"
              alt="Tumutendereze SDA Music"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <span className="text-sm lg:text-[15px] font-extrabold tracking-tight text-white block truncate">
              Tumutendereze
            </span>
            <span className="text-[11px] font-bold text-amber-400 tracking-wide block truncate">
              SDA Music Streaming
            </span>
          </div>
        </button>
      </div>

      {/* Scrollable Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Discover */}
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-bold text-slate-400 tracking-wider uppercase mb-2">
            Discover
          </p>
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'music' || item.id === 'videos' || item.id === 'home') {
                    onSelectGenre('All');
                  }
                  onSelectTab(item.id);
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-blue-700/35 to-blue-900/20 text-white border border-blue-500/30 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.05] border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Your Library */}
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-bold text-slate-400 tracking-wider uppercase mb-2">
            Your Library
          </p>
          <button
            type="button"
            onClick={() => onSelectTab('watchlist')}
            aria-current={currentTab === 'watchlist' ? 'page' : undefined}
            className={`w-full px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer ${
              currentTab === 'watchlist'
                ? 'bg-gradient-to-r from-blue-700/35 to-blue-900/20 text-white border border-blue-500/30'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Heart
                className={`w-4 h-4 shrink-0 ${
                  currentTab === 'watchlist' ? 'fill-amber-400 text-amber-400' : 'text-slate-400'
                }`}
              />
              <span className="truncate">Favorites</span>
            </span>
            {watchlist.length > 0 && (
              <span className="text-xs font-bold text-amber-400 tabular-nums shrink-0">
                {watchlist.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('settings')}
            aria-current={currentTab === 'settings' ? 'page' : undefined}
            className={`w-full px-3 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-all cursor-pointer ${
              currentTab === 'settings'
                ? 'bg-gradient-to-r from-blue-700/35 to-blue-900/20 text-white border border-blue-500/30'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.05] border border-transparent'
            }`}
          >
            <Settings className={`w-4 h-4 shrink-0 ${currentTab === 'settings' ? 'text-amber-400' : 'text-slate-400'}`} />
            <span className="truncate">Sabbath &amp; Settings</span>
          </button>
        </div>

        {/* Gospel Categories & Choir Collections */}
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-bold text-slate-400 tracking-wider uppercase mb-2">
            Worship Collections
          </p>
          {playlists.map((item) => {
            const Icon = item.icon;
            const isActive = currentTab === 'genres' && selectedGenre === item.genre;
            return (
              <button
                key={item.genre}
                type="button"
                onClick={() => {
                  onSelectGenre(item.genre);
                  onSelectTab('genres');
                }}
                className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center gap-2.5 transition-all cursor-pointer ${
                  isActive
                    ? 'bg-white/10 text-amber-300 font-semibold'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-amber-400' : 'text-blue-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Administrator Studio (Strictly Admin Only) */}
        {canAccessAdmin && (
          <div className="space-y-1 pt-2 border-t border-white/[0.06]">
            <p className="px-3 text-[11px] font-bold text-amber-400 tracking-wider uppercase mb-2 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Admin Studio</span>
            </p>
            <button
              type="button"
              onClick={() => onOpenAdmin('content')}
              className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">Upload &amp; Catalog</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('analytics')}
              className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="truncate">Statistics &amp; Analytics</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('database')}
              className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="truncate">Firestore Database</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('ads')}
              className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/[0.06] flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Megaphone className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span className="truncate">AdSense &amp; Sponsors</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom User / Install App Strip */}
      <div className="p-3 border-t border-white/[0.07] bg-[#060911] space-y-2">
        <button
          type="button"
          onClick={onOpenWebsiteModal}
          className="w-full px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-slate-200 flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Globe className="w-3.5 h-3.5 text-amber-400" />
            <span>Install &amp; Share App</span>
          </span>
          <span className="text-[10px] font-bold text-blue-400">PWA</span>
        </button>

        {userProfile ? (
          <div className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-xl bg-[#0B1221] border border-white/[0.07]">
            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              className="flex items-center gap-2.5 min-w-0 text-left flex-1 cursor-pointer"
            >
              {userProfile.photoURL ? (
                <img
                  src={userProfile.photoURL}
                  alt={userProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover ring-1 ring-amber-400/50 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-blue-700 text-white flex items-center justify-center text-xs font-bold shrink-0">
                  {userProfile.displayName.charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{userProfile.displayName}</p>
                <p className="text-[10px] text-slate-400 capitalize truncate">{userProfile.role}</p>
              </div>
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-white/5 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenSignIn}
            className="w-full py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#050811] text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </aside>
  );
};
