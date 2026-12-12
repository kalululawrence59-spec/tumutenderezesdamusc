import React from 'react';
import { Home, Music, Video, BookOpen, Heart, Settings } from 'lucide-react';
import { useMovies } from '../context/MovieContext';

export type MainAppTab =
  | 'home'
  | 'music'
  | 'videos'
  | 'sermons'
  | 'watchlist'
  | 'settings'
  | 'foryou'
  | 'genres'
  | 'community'
  | 'admin';

interface BottomNavProps {
  currentTab: MainAppTab;
  onSelectTab: (tab: MainAppTab) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ currentTab, onSelectTab }) => {
  const { watchlist } = useMovies();

  const items: Array<{
    id: MainAppTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'music', label: 'Music', icon: Music },
    { id: 'videos', label: 'Videos', icon: Video },
    { id: 'sermons', label: 'Sermons', icon: BookOpen },
    { id: 'watchlist', label: 'Favorites', icon: Heart, badge: watchlist.length },
    { id: 'settings', label: 'Settings', icon: Settings }
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed bottom-0 left-0 right-0 z-40 md:hidden bg-[#070B14]/95 backdrop-blur-xl border-t border-white/10 shadow-[0_-8px_28px_rgba(0,0,0,0.65)] pb-safe"
    >
      <div className="grid grid-cols-6 items-center h-14 max-w-lg mx-auto px-0.5">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            currentTab === item.id ||
            (item.id === 'music' && currentTab === 'genres');

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[44px] py-1 px-1 rounded-xl transition-colors cursor-pointer ${
                isActive
                  ? 'text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <div className="relative flex items-center justify-center">
                <Icon
                  className={`w-5 h-5 transition-transform duration-150 ${
                    isActive ? 'text-amber-400 scale-105' : 'text-slate-400'
                  }`}
                />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -top-1 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-amber-400 text-[#050811] text-[9px] font-extrabold flex items-center justify-center leading-none tabular-nums">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </div>
              <span
                className={`text-[10px] leading-none mt-1 whitespace-nowrap ${
                  isActive ? 'font-bold text-amber-400' : 'font-medium text-slate-400'
                }`}
              >
                {item.label}
              </span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 w-6 h-0.5 rounded-full bg-amber-400"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
