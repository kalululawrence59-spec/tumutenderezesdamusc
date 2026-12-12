import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import {
  db,
  auth,
  isFirestoreWriteQuotaExhausted,
  markFirestoreWriteQuotaExhausted,
  executeFirestoreWrite
} from '../firebase/config';
import { AdsConfig } from '../types';
import { sdaChoirHero } from '../assets/mediaAssets';

export const DEFAULT_ADS_CONFIG: AdsConfig = {
  enabled: true,
  adNetwork: 'adsterra',
  smartlinkUrl: '',
  customAdScript: '',
  customBannerHtml: '',
  adsenseClientId: '', // e.g. "ca-pub-1234567890123456"
  adsenseAutoAds: false,
  preRollAdsEnabled: false,
  preRollVideoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
  preRollTitle: 'Support TUMUTENDEREZE SDA MUSIC – Seventh-day Adventist Sacred Music Ministry',
  preRollSponsor: 'TUMUTENDEREZE SDA MUSIC Fellowship',
  preRollClickUrl: 'https://google.com',
  preRollDurationSeconds: 12,
  preRollSkipAfterSeconds: 5,
  bannerAdsEnabled: true,
  bannerAdTitle: 'Support Local SDA Choirs & Quartets',
  bannerAdSubtitle: 'Promote your choir album, Sabbath concert, or ministry via MTN MoMo / Airtel Money',
  bannerAdImageUrl: sdaChoirHero,
  bannerAdLinkUrl: 'https://google.com',
  bannerAdBadge: 'MINISTRY SPONSOR',
  bannerAdSlot: '',
  stats: {
    impressions: 48,
    clicks: 12,
    preRollViews: 35
  }
};

interface AdsContextType {
  adsConfig: AdsConfig;
  isLoading: boolean;
  updateAdsConfig: (newConfig: Partial<AdsConfig>) => Promise<void>;
  recordImpression: () => void;
  recordClick: (destinationUrl?: string) => void;
  recordPreRollView: () => void;
}

const AdsContext = createContext<AdsContextType | undefined>(undefined);

const LOCAL_STORAGE_KEY = 'cinesphere_ads_config_v1';

export const AdsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [adsConfig, setAdsConfig] = useState<AdsConfig>(() => {
    try {
      const cached = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (cached) return { ...DEFAULT_ADS_CONFIG, ...JSON.parse(cached) };
    } catch (_) {}
    return DEFAULT_ADS_CONFIG;
  });
  const [isLoading, setIsLoading] = useState(true);
  const remoteDocExistsRef = useRef(false);

  // Load from Firestore
  useEffect(() => {
    let isMounted = true;
    const loadFromFirestore = async () => {
      try {
        const settingsRef = doc(db, 'site_settings', 'ads_config');
        const snap = await getDoc(settingsRef);
        if (snap.exists()) {
          remoteDocExistsRef.current = true;
          const remoteData = snap.data() as AdsConfig;
          if (isMounted) {
            setAdsConfig(prev => {
              const merged = { ...prev, ...remoteData };
              try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged)); } catch (_) {}
              return merged;
            });
          }
        }
      } catch (err) {
        console.warn('Could not load ads config from Firestore, using local cache:', err);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadFromFirestore();
    return () => { isMounted = false; };
  }, []);

  // Dynamically inject Google AdSense script tag & verification meta tag if Client ID is configured
  useEffect(() => {
    if (!adsConfig.adsenseClientId || !adsConfig.adsenseClientId.trim()) {
      return;
    }

    const cleanClientId = adsConfig.adsenseClientId.trim().startsWith('ca-')
      ? adsConfig.adsenseClientId.trim()
      : `ca-${adsConfig.adsenseClientId.trim()}`;

    // 1. Inject <meta name="google-adsense-account" content="ca-pub-...">
    let meta = document.querySelector('meta[name="google-adsense-account"]') as HTMLMetaElement | null;
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'google-adsense-account';
      document.head.appendChild(meta);
    }
    meta.content = cleanClientId;

    if (!adsConfig.enabled) return;

    // 2. Inject official adsbygoogle.js script only if not already present in the document
    const existingScript = document.querySelector(
      `script[data-adsense-id="${cleanClientId}"], script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]`
    );
    if (existingScript) return;

    try {
      const script = document.createElement('script');
      script.async = true;
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${cleanClientId}`;
      script.crossOrigin = 'anonymous';
      script.setAttribute('data-adsense-id', cleanClientId);
      document.head.appendChild(script);
    } catch (e) {
      console.warn('AdSense script injection warning:', e);
    }
  }, [adsConfig.enabled, adsConfig.adsenseClientId]);

  // Dynamically inject Adsterra / Monetag / HilltopAds / Custom Ad Network Script
  useEffect(() => {
    if (!adsConfig.enabled || !adsConfig.customAdScript || !adsConfig.customAdScript.trim()) {
      return;
    }

    const raw = adsConfig.customAdScript.trim();
    const containerId = 'kazinga-custom-ad-network-script';
    let existing = document.getElementById(containerId);
    if (existing) {
      existing.remove();
    }

    try {
      const wrapper = document.createElement('div');
      wrapper.id = containerId;
      wrapper.innerHTML = raw;
      const scripts = wrapper.querySelectorAll('script');
      scripts.forEach((oldScript) => {
        const newScript = document.createElement('script');
        Array.from(oldScript.attributes).forEach((attr) =>
          newScript.setAttribute(attr.name, attr.value)
        );
        if (oldScript.textContent) {
          newScript.textContent = oldScript.textContent;
        }
        document.body.appendChild(newScript);
      });
      if (scripts.length === 0 && raw.startsWith('http')) {
        const s = document.createElement('script');
        s.async = true;
        s.src = raw;
        document.body.appendChild(s);
      }
    } catch (e) {
      console.warn('Custom ad script injection warning:', e);
    }
  }, [adsConfig.enabled, adsConfig.customAdScript]);

  const updateAdsConfig = useCallback(async (newConfig: Partial<AdsConfig>) => {
    const updated: AdsConfig = {
      ...adsConfig,
      ...newConfig,
      updatedAt: new Date().toISOString()
    };

    setAdsConfig(updated);
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated));
    } catch (_) {}

    if (updated.adsenseClientId && updated.adsenseClientId.trim() && auth.currentUser) {
      const cleanClientId = updated.adsenseClientId.trim().startsWith('ca-')
        ? updated.adsenseClientId.trim()
        : `ca-${updated.adsenseClientId.trim()}`;
      auth.currentUser
        .getIdToken()
        .then((token) =>
          fetch('/api/ads/publisher', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ adsenseClientId: cleanClientId })
          })
        )
        .catch(() => {});
    }

    if (isFirestoreWriteQuotaExhausted()) return;

    try {
      const settingsRef = doc(db, 'site_settings', 'ads_config');
      await executeFirestoreWrite('site_settings/ads_config', () =>
        setDoc(settingsRef, updated, { merge: true })
      );
      remoteDocExistsRef.current = true;
    } catch (err) {
      markFirestoreWriteQuotaExhausted(err);
      console.warn('Error syncing ads config to Firestore:', err);
    }
  }, [adsConfig]);

  const recordImpression = useCallback(() => {
    if (!adsConfig.enabled) return;
    setAdsConfig(prev => {
      const next = {
        ...prev,
        stats: { ...prev.stats, impressions: (prev.stats?.impressions || 0) + 1 }
      };
      try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next)); } catch (_) {}
      return next;
    });
  }, [adsConfig.enabled]);

  const recordClick = useCallback((destinationUrl?: string) => {
    if (!adsConfig.enabled) return;
    setAdsConfig(prev => {
      const next = {
        ...prev,
        stats: { ...prev.stats, clicks: (prev.stats?.clicks || 0) + 1 }
      };
      try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next)); } catch (_) {}
      return next;
    });

    if (destinationUrl) {
      window.open(destinationUrl, '_blank', 'noopener,noreferrer');
    }
  }, [adsConfig.enabled]);

  const recordPreRollView = useCallback(() => {
    if (!adsConfig.enabled) return;
    setAdsConfig(prev => {
      const next = {
        ...prev,
        stats: { ...prev.stats, preRollViews: (prev.stats?.preRollViews || 0) + 1 }
      };
      try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next)); } catch (_) {}
      return next;
    });
  }, [adsConfig.enabled]);

  return (
    <AdsContext.Provider
      value={{
        adsConfig,
        isLoading,
        updateAdsConfig,
        recordImpression,
        recordClick,
        recordPreRollView
      }}
    >
      {children}
    </AdsContext.Provider>
  );
};

export const useAds = () => {
  const context = useContext(AdsContext);
  if (!context) {
    throw new Error('useAds must be used within an AdsProvider');
  }
  return context;
};
