import React from 'react';
import { ExternalLink } from 'lucide-react';

export const WHATSAPP_CHANNEL_URL =
  'https://whatsapp.com/channel/0029Vb9aSsj6WaKkOaPpRf1R';
export const TELEGRAM_CHANNEL_URL =
  'https://t.me/tumutenderezesdamusic';

const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.81 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.38-.14-.19-1.18-1.57-1.18-2.99 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.15.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.28 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.15.48.22.55.34.07.12.07.69-.17 1.37z" />
  </svg>
);

const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.2-.08-.06-.19-.04-.27-.02-.12.03-1.99 1.27-5.62 3.72-.53.36-1.01.54-1.44.53-.47-.01-1.38-.27-2.06-.49-.83-.27-1.49-.42-1.43-.88.03-.24.37-.48 1.02-.73 4-1.74 6.67-2.89 8.01-3.45 3.81-1.58 4.6-1.86 5.12-1.87.11 0 .37.03.54.17.14.12.18.28.2.45-.01.07-.01.21-.02.31z" />
  </svg>
);

interface SocialActionButtonsProps {
  compact?: boolean;
}

export const SocialActionButtons: React.FC<SocialActionButtonsProps> = ({
  compact = false
}) => {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full sm:w-auto">
      <a
        href={WHATSAPP_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Follow Tumutendereze SDA Music on WhatsApp (opens in a new tab or WhatsApp app)"
        className={`inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#0D231B] hover:bg-[#133226] border border-[#25D366]/45 hover:border-[#25D366] text-white font-bold transition-all duration-150 whitespace-nowrap shrink-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          compact ? 'px-4 py-2 text-xs' : 'px-5 py-2.5 text-xs sm:text-sm'
        }`}
      >
        <WhatsAppIcon className="w-4 h-4 sm:w-5 sm:h-5 text-[#25D366] shrink-0" />
        <span>Follow on WhatsApp</span>
        <ExternalLink className="w-3.5 h-3.5 text-[#25D366]/85 shrink-0" aria-hidden="true" />
      </a>

      <a
        href={TELEGRAM_CHANNEL_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Join Tumutendereze SDA Music on Telegram (opens in a new tab or Telegram app)"
        className={`inline-flex items-center justify-center gap-2.5 rounded-xl bg-[#0B1D2D] hover:bg-[#102940] border border-[#24A1DE]/45 hover:border-[#24A1DE] text-white font-bold transition-all duration-150 whitespace-nowrap shrink-0 min-h-[44px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          compact ? 'px-4 py-2 text-xs' : 'px-5 py-2.5 text-xs sm:text-sm'
        }`}
      >
        <TelegramIcon className="w-4 h-4 sm:w-5 sm:h-5 text-[#24A1DE] shrink-0" />
        <span>Join on Telegram</span>
        <ExternalLink className="w-3.5 h-3.5 text-[#24A1DE]/85 shrink-0" aria-hidden="true" />
      </a>
    </div>
  );
};

interface ConnectSocialSectionProps {
  variant?: 'homepage' | 'footer';
}

export const ConnectSocialSection: React.FC<ConnectSocialSectionProps> = ({
  variant = 'homepage'
}) => {
  if (variant === 'footer') {
    return (
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-5 border-t border-white/[0.06]">
        <div className="space-y-1">
          <h3 className="text-xs sm:text-sm font-bold text-white tracking-tight">
            Connect With Us
          </h3>
          <p className="text-[11px] sm:text-xs text-slate-400 max-w-md leading-relaxed">
            Follow our official ministry channels for new SDA choir releases, Sabbath sermons, and worship updates.
          </p>
        </div>

        <SocialActionButtons compact />
      </div>
    );
  }

  return (
    <section
      aria-label="Connect With Us on Social Media"
      className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 pt-2 pb-2"
    >
      <div className="rounded-2xl sm:rounded-3xl bg-[#0B1221] border border-white/[0.09] shadow-xl shadow-black/40 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5 max-w-xl">
          <p className="text-xs font-bold text-amber-400">
            Official Ministry Channels
          </p>
          <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-white text-balance">
            Connect With Tumutendereze SDA Music
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Receive new SDA choir songs, Sabbath sermons, hymns, and fellowship updates directly on WhatsApp and Telegram.
          </p>
        </div>

        <SocialActionButtons />
      </div>
    </section>
  );
};
