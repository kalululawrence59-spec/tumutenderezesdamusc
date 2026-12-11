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
  Check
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
  const { userProfile, isAdmin, signInWithGoogle, simulateSignIn, signOut } = useAuth();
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
    const isOwnerAdmin = trimmed === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    await simulateSignIn(isOwnerAdmin ? 'admin' : 'viewer', trimmed);
    setEmailInput('');
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <p className="text-xs font-bold text-blue-700 uppercase tracking-wider">Account & Preferences</p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1F4D] tracking-tight">
          Settings & Ministry Tools
        </h1>
        <p className="text-xs sm:text-sm text-slate-600">
          Manage your sign-in session, Sabbath sunset location, saved favorites, and app options.
        </p>
      </div>

      {/* Account Card */}
      <section className="bg-white rounded-2xl border border-blue-100 shadow-sm p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            {userProfile?.photoURL ? (
              <img
                src={userProfile.photoURL}
                alt={userProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover ring-2 ring-blue-100 shrink-0"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-[#0B1F4D] text-amber-400 flex items-center justify-center shrink-0">
                <User className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#0B1F4D] truncate">
                {userProfile ? userProfile.displayName : 'Guest Listener'}
              </h2>
              <p className="text-xs text-slate-500 truncate">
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
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          )}
        </div>

        {!userProfile && (
          <div className="pt-3 border-t border-blue-50 space-y-3">
            {authError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                {authError}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={handleGoogleAuth}
                className="px-4 py-2.5 rounded-xl bg-[#0B1F4D] hover:bg-blue-900 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors min-h-[44px]"
              >
                <LogIn className="w-4 h-4 text-amber-400" />
                <span>Continue with Google</span>
              </button>

              <form onSubmit={handleEmailAuth} className="flex-1 flex gap-2">
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="Sign in with email address..."
                  className="flex-1 min-w-0 bg-blue-50/50 border border-blue-200 rounded-xl px-3.5 py-2 text-xs sm:text-sm text-[#0B1F4D] placeholder-slate-400 focus:outline-none focus:border-blue-600 min-h-[44px]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B1F4D] font-bold text-xs sm:text-sm shrink-0 transition-colors min-h-[44px]"
                >
                  Sign In
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Quick Listener Stats */}
        <div className="grid grid-cols-3 gap-3 pt-3 border-t border-blue-50 text-center">
          <div className="p-3 rounded-xl bg-blue-50/60">
            <span className="block text-lg font-extrabold text-[#0B1F4D] tabular-nums">{movies.length}</span>
            <span className="text-[11px] font-medium text-slate-600">Catalog Songs</span>
          </div>
          <div className="p-3 rounded-xl bg-blue-50/60">
            <span className="block text-lg font-extrabold text-[#0B1F4D] tabular-nums">{watchlist.length}</span>
            <span className="text-[11px] font-medium text-slate-600">Favorites</span>
          </div>
          <div className="p-3 rounded-xl bg-blue-50/60">
            <span className="block text-lg font-extrabold text-[#0B1F4D] tabular-nums">{watchHistory.length}</span>
            <span className="text-[11px] font-medium text-slate-600">Played Tracks</span>
          </div>
        </div>
      </section>

      {/* Admin Studio Shortcuts (Strictly Admin Only) */}
      {isAdmin && (
        <section className="bg-gradient-to-br from-[#0B1F4D] to-[#17367D] text-white rounded-2xl shadow-md p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-400 text-[#0B1F4D] flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold">Administrator Console</h2>
                <p className="text-xs text-blue-200">Manage catalog uploads, analytics, database, and sponsors</p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenAdmin('content')}
              className="p-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-left space-y-1.5 transition-colors min-h-[44px]"
            >
              <Upload className="w-4 h-4 text-amber-400" />
              <span className="block text-xs font-bold">Upload & Catalog</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('analytics')}
              className="p-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-left space-y-1.5 transition-colors min-h-[44px]"
            >
              <BarChart3 className="w-4 h-4 text-amber-400" />
              <span className="block text-xs font-bold">Analytics & Stats</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('database')}
              className="p-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-left space-y-1.5 transition-colors min-h-[44px]"
            >
              <Database className="w-4 h-4 text-amber-400" />
              <span className="block text-xs font-bold">Firestore DB</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAdmin('ads')}
              className="p-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-left space-y-1.5 transition-colors min-h-[44px]"
            >
              <Megaphone className="w-4 h-4 text-amber-400" />
              <span className="block text-xs font-bold">AdSense & Ads</span>
            </button>
          </div>
        </section>
      )}

      {/* Sabbath Location Preference */}
      <section className="bg-white rounded-2xl border border-blue-100 shadow-sm p-5 sm:p-6 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#0B1F4D]">Sabbath Sunset City</h2>
              <p className="text-xs text-slate-500">Used for weekly Uganda Sabbath sunset times</p>
            </div>
          </div>
          {citySaved && (
            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" /> Saved
            </span>
          )}
        </div>

        <select
          value={selectedCityId}
          onChange={(e) => handleCitySelect(e.target.value)}
          aria-label="Select Sabbath sunset city"
          className="w-full bg-blue-50/50 border border-blue-200 rounded-xl px-3.5 py-2.5 text-sm font-medium text-[#0B1F4D] focus:outline-none focus:border-blue-600 min-h-[44px]"
        >
          {UGANDA_CITIES.map((city) => (
            <option key={city.id} value={city.id}>
              {city.name}, Uganda ({city.region})
            </option>
          ))}
        </select>
      </section>

      {/* Quick Destinations */}
      <section className="bg-white rounded-2xl border border-blue-100 shadow-sm divide-y divide-blue-50 overflow-hidden">
        <button
          type="button"
          onClick={() => onNavigateTab('foryou')}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/60 transition-colors text-left min-h-[52px]"
        >
          <div className="flex items-center gap-3">
            <Sparkles className="w-4 h-4 text-blue-700" />
            <div>
              <p className="text-sm font-semibold text-[#0B1F4D]">Personalized &ldquo;For You&rdquo; Mixes</p>
              <p className="text-xs text-slate-500">Tailored recommendations &amp; listening history</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('community')}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/60 transition-colors text-left min-h-[52px]"
        >
          <div className="flex items-center gap-3">
            <Share2 className="w-4 h-4 text-blue-700" />
            <div>
              <p className="text-sm font-semibold text-[#0B1F4D]">Community Song Picks</p>
              <p className="text-xs text-slate-500">Listener reviews &amp; choir recommendations</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('genres')}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/60 transition-colors text-left min-h-[52px]"
        >
          <div className="flex items-center gap-3">
            <Music className="w-4 h-4 text-blue-700" />
            <div>
              <p className="text-sm font-semibold text-[#0B1F4D]">Browse All Sacred Categories</p>
              <p className="text-xs text-slate-500">SDA Choirs, Quartets, Hymns &amp; Youth Praise</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('watchlist')}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/60 transition-colors text-left min-h-[52px]"
        >
          <div className="flex items-center gap-3">
            <Heart className="w-4 h-4 text-amber-500" />
            <div>
              <p className="text-sm font-semibold text-[#0B1F4D]">Saved Favorites &amp; Playlist</p>
              <p className="text-xs text-slate-500">{watchlist.length} tracks saved</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={onOpenWebsiteModal}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/60 transition-colors text-left min-h-[52px]"
        >
          <div className="flex items-center gap-3">
            <Globe className="w-4 h-4 text-blue-700" />
            <div>
              <p className="text-sm font-semibold text-[#0B1F4D]">Install App &amp; Share Website</p>
              <p className="text-xs text-slate-500">Add Tumutendereze SDA Music to your home screen</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </button>
      </section>

      {/* About & Legal Links */}
      <section className="bg-white rounded-2xl border border-blue-100 shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-[#0B1F4D] uppercase tracking-wider">
          <FileText className="w-3.5 h-3.5 text-blue-700" />
          <span>Ministry &amp; Legal Information</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => onOpenLegal('about')}
            className="px-3 py-2.5 rounded-xl bg-blue-50/60 hover:bg-blue-100/70 text-xs font-semibold text-[#0B1F4D] text-center transition-colors min-h-[44px]"
          >
            About Us
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('privacy')}
            className="px-3 py-2.5 rounded-xl bg-blue-50/60 hover:bg-blue-100/70 text-xs font-semibold text-[#0B1F4D] text-center transition-colors min-h-[44px]"
          >
            Privacy Policy
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('terms')}
            className="px-3 py-2.5 rounded-xl bg-blue-50/60 hover:bg-blue-100/70 text-xs font-semibold text-[#0B1F4D] text-center transition-colors min-h-[44px]"
          >
            Terms of Service
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('contact')}
            className="px-3 py-2.5 rounded-xl bg-blue-50/60 hover:bg-blue-100/70 text-xs font-semibold text-[#0B1F4D] text-center transition-colors min-h-[44px]"
          >
            Ministry Desk
          </button>
        </div>
      </section>
    </div>
  );
};
