import React, { useState } from 'react';
import {
  User,
  LogIn,
  LogOut,
  ShieldCheck,
  BarChart3,
  Upload,
  Database,
  Megaphone,
  Heart,
  Sparkles,
  Share2,
  MapPin,
  Globe,
  FileText,
  ChevronRight,
  Music,
  Check,
  BookOpen
} from 'lucide-react';
import { useAuth, BOOTSTRAP_ADMIN_EMAIL } from '../context/AuthContext';
import { useMovies } from '../context/MovieContext';
import { UGANDA_CITIES, DEFAULT_UGANDA_CITY } from '../services/sabbathSunset';
import { MainAppTab } from './BottomNav';

const CITY_STORAGE_KEY = 'tumutendereze_sabbath_uganda_city_v1';

interface SettingsPageProps {
  onNavigateTab: (tab: MainAppTab) => void;
  onOpenAdmin: (subTab: 'content' | 'users' | 'analytics' | 'database' | 'ads') => void;
  onOpenWebsiteModal: () => void;
  onOpenLegal: (page: 'privacy' | 'terms' | 'about' | 'contact') => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  onNavigateTab,
  onOpenAdmin,
  onOpenWebsiteModal,
  onOpenLegal
}) => {
  const { userProfile, currentUser, isAdmin, signInWithGoogle, simulateSignIn, signOut } = useAuth();
  const canAccessAdmin = isAdmin && Boolean(currentUser);
  const { watchlist, watchHistory, movies } = useMovies();

  const [emailInput, setEmailInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<string>(() => {
    try {
      const saved = window.localStorage.getItem(CITY_STORAGE_KEY);
      if (saved && UGANDA_CITIES.some((c) => c.id === saved)) return saved;
    } catch {
      // Ignore storage error
    }
    return DEFAULT_UGANDA_CITY.id;
  });
  const [citySaved, setCitySaved] = useState(false);

  const handleCitySelect = (cityId: string) => {
    setSelectedCityId(cityId);
    try {
      window.localStorage.setItem(CITY_STORAGE_KEY, cityId);
      setCitySaved(true);
      setTimeout(() => setCitySaved(false), 2000);
    } catch {
      // Ignore storage error
    }
  };

  const handleGoogleAuth = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch {
      setAuthError('Google Sign-In popup was blocked or cancelled. You can use email sign-in below.');
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (trimmed === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
      setAuthError('Administrator access requires verified Google Sign-In. Please click "Continue with Google" above.');
      return;
    }
    try {
      await simulateSignIn('viewer', trimmed);
      setEmailInput('');
    } catch (err: any) {
      setAuthError(err?.message || 'Unable to sign in with email.');
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <p className="text-xs font-bold text-amber-400 uppercase tracking-wider">Account &amp; Preferences</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
          Settings &amp; Ministry Tools
        </h1>
        <p className="text-xs sm:text-sm text-slate-400">
          Manage your sign-in session, Sabbath sunset location, saved favorites, and app options.
        </p>
      </div>

      {/* Account Card */}
      <section className="bg-[#0B1221] rounded-2xl border border-white/[0.08] shadow-lg shadow-black/30 p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {userProfile?.photoURL ? (
              <img
                src={userProfile.photoURL}
                alt={userProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover ring-2 ring-amber-400/50 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-blue-700/30 border border-blue-500/30 text-amber-400 flex items-center justify-center shrink-0">
                <User className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-base font-bold text-white truncate">
                {userProfile ? userProfile.displayName : 'Guest Listener'}
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {userProfile
                  ? `${userProfile.email} · ${userProfile.role === 'admin' ? 'Administrator' : 'Member'}`
                  : 'Sign in to sync your favorites & listening history across devices'}
              </p>
            </div>
          </div>

          {userProfile && (
            <button
              type="button"
              onClick={() => signOut()}
              className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-red-500/15 border border-white/10 text-slate-200 hover:text-red-300 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        {!userProfile && (
          <div className="pt-3 border-t border-white/[0.07] space-y-3">
            {authError && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
                {authError}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleGoogleAuth}
                className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors min-h-[44px]"
              >
                <LogIn className="w-4 h-4 text-amber-300" />
                <span>Continue with Google</span>
              </button>

              <form onSubmit={handleEmailAuth} className="flex-1 flex gap-2">
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Sign in with email address..."
                  className="flex-1 min-w-0 bg-[#070B14] border border-white/15 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 min-h-[44px]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#050811] font-extrabold text-xs sm:text-sm shrink-0 transition-colors min-h-[44px]"
                >
                  Sign In
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Quick Listener Stats */}
        <div className="grid grid-cols-3 gap-3 pt-3 border-t border-white/[0.07] text-center">
          <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.06]">
            <span className="block text-lg font-extrabold text-white tabular-nums">{movies.length}</span>
            <span className="text-[11px] font-medium text-slate-400">Catalog Songs</span>
          </div>
          <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.06]">
            <span className="block text-lg font-extrabold text-amber-400 tabular-nums">{watchlist.length}</span>
            <span className="text-[11px] font-medium text-slate-400">Favorites</span>
          </div>
          <div className="p-3 rounded-xl bg-[#070B14] border border-white/[0.06]">
            <span className="block text-lg font-extrabold text-blue-400 tabular-nums">{watchHistory.length}</span>
            <span className="text-[11px] font-medium text-slate-400">Played Tracks</span>
          </div>
        </div>
      </section>

      {/* Admin Studio Shortcuts (Strictly Admin Only) */}
      {canAccessAdmin && (
        <section className="bg-gradient-to-br from-[#0F1E42] via-[#13295A] to-[#0B1221] border border-blue-500/30 text-white rounded-2xl shadow-lg p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-400 text-[#050811] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">Administrator Console</h2>
                <p className="text-xs text-slate-300">Manage catalog uploads, analytics, database, and sponsors</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenAdmin('content')}
              className="p-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-left space-y-1.5 transition-colors min-h-[44px]"
            >
              <Upload className="w-4 h-4 text-amber-400" />
              <span className="block text-xs font-bold">Upload &amp; Catalog</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('analytics')}
              className="p-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-left space-y-1.5 transition-colors min-h-[44px]"
            >
              <BarChart3 className="w-4 h-4 text-amber-400" />
              <span className="block text-xs font-bold">Analytics &amp; Stats</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('database')}
              className="p-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-left space-y-1.5 transition-colors min-h-[44px]"
            >
              <Database className="w-4 h-4 text-amber-400" />
              <span className="block text-xs font-bold">Firestore DB</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('ads')}
              className="p-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-left space-y-1.5 transition-colors min-h-[44px]"
            >
              <Megaphone className="w-4 h-4 text-amber-400" />
              <span className="block text-xs font-bold">AdSense &amp; Ads</span>
            </button>
          </div>
        </section>
      )}

      {/* Sabbath Location Preference */}
      <section className="bg-[#0B1221] rounded-2xl border border-white/[0.08] shadow-lg shadow-black/25 p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/25 text-amber-400 flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-white">Sabbath Sunset City</h2>
              <p className="text-xs text-slate-400">Used for weekly Uganda Sabbath sunset times</p>
            </div>
          </div>
          {citySaved && (
            <span className="text-xs font-semibold text-emerald-400 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          )}
        </div>

        <select
          value={selectedCityId}
          onChange={(e) => handleCitySelect(e.target.value)}
          aria-label="Select Sabbath sunset city"
          className="w-full bg-[#070B14] border border-white/15 rounded-xl px-3.5 py-2.5 text-sm font-medium text-white focus:outline-none focus:border-blue-500 min-h-[44px] cursor-pointer"
        >
          {UGANDA_CITIES.map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}, Uganda ({city.region})
            </option>
          ))}
        </select>
      </section>

      {/* Quick Destinations */}
      <section className="bg-[#0B1221] rounded-2xl border border-white/[0.08] shadow-lg shadow-black/25 divide-y divide-white/[0.06] overflow-hidden">
        <button
          type="button"
          onClick={() => onNavigateTab('foryou')}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.04] transition-colors text-left min-h-[54px]"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-white">Personalized &ldquo;For You&rdquo; Mixes</p>
              <p className="text-xs text-slate-400">Tailored recommendations &amp; listening history</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('community')}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.04] transition-colors text-left min-h-[54px]"
        >
          <div className="flex items-center gap-3">
            <Share2 className="w-4 h-4 text-blue-400" />
            <div>
              <p className="text-sm font-semibold text-white">Community Song Picks</p>
              <p className="text-xs text-slate-400">Listener reviews &amp; choir recommendations</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('sermons')}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.04] transition-colors text-left min-h-[54px]"
        >
          <div className="flex items-center gap-3">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-white">Sermons &amp; Pastoral Messages</p>
              <p className="text-xs text-slate-400">Audio &amp; video Sabbath sermons and Bible studies</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('genres')}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.04] transition-colors text-left min-h-[54px]"
        >
          <div className="flex items-center gap-3">
            <Music className="w-4 h-4 text-blue-400" />
            <div>
              <p className="text-sm font-semibold text-white">Browse All Sacred Categories</p>
              <p className="text-xs text-slate-400">SDA Choirs, Quartets, Hymns &amp; Youth Praise</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('watchlist')}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.04] transition-colors text-left min-h-[54px]"
        >
          <div className="flex items-center gap-3">
            <Heart className="w-4 h-4 text-amber-400" />
            <div>
              <p className="text-sm font-semibold text-white">Saved Favorites &amp; Playlist</p>
              <p className="text-xs text-slate-400 tabular-nums">{watchlist.length} tracks saved</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>

        <button
          type="button"
          onClick={onOpenWebsiteModal}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/[0.04] transition-colors text-left min-h-[54px]"
        >
          <div className="flex items-center gap-3">
            <Globe className="w-4 h-4 text-blue-400" />
            <div>
              <p className="text-sm font-semibold text-white">Install App &amp; Share Website</p>
              <p className="text-xs text-slate-400">Add Tumutendereze SDA Music to your home screen</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-500" />
        </button>
      </section>

      {/* About & Legal Links */}
      <section className="bg-[#0B1221] rounded-2xl border border-white/[0.08] shadow-lg shadow-black/25 p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-300 uppercase tracking-wider">
          <FileText className="w-3.5 h-3.5 text-amber-400" />
          <span>Ministry &amp; Legal Information</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => onOpenLegal('about')}
            className="px-3 py-2.5 rounded-xl bg-[#070B14] hover:bg-white/[0.06] border border-white/[0.07] text-xs font-semibold text-slate-200 text-center transition-colors min-h-[44px]"
          >
            About Us
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="px-3 py-2.5 rounded-xl bg-[#070B14] hover:bg-white/[0.06] border border-white/[0.07] text-xs font-semibold text-slate-200 text-center transition-colors min-h-[44px]"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="px-3 py-2.5 rounded-xl bg-[#070B14] hover:bg-white/[0.06] border border-white/[0.07] text-xs font-semibold text-slate-200 text-center transition-colors min-h-[44px]"
          >
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('contact')}
            className="px-3 py-2.5 rounded-xl bg-[#070B14] hover:bg-white/[0.06] border border-white/[0.07] text-xs font-semibold text-slate-200 text-center transition-colors min-h-[44px]"
          >
            Ministry Desk
          </button>
        </div>
      </section>
    </div>
  );
};
