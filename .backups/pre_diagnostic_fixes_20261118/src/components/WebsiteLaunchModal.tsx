import React, { useState, useEffect } from 'react';
import {
  Globe,
  Copy,
  Check,
  ExternalLink,
  Smartphone,
  Download,
  Share2,
  QrCode,
  Sparkles,
  ShieldCheck,
  X,
  Server,
  FolderOpen,
  FileCode,
  ArrowRight,
  Code2
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useAds } from '../context/AdsContext';

export const PUBLIC_WEBSITE_URL = 'https://ais-pre-ttqy2gcctldett6kscqan7-283554552925.europe-west2.run.app';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface WebsiteLaunchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const WebsiteLaunchModal: React.FC<WebsiteLaunchModalProps> = ({ isOpen, onClose }) => {
  const { isAdmin } = useAuth();
  const { adsConfig } = useAds();
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedCode, setCopiedCode] = useState<'html' | 'php' | 'htaccess' | null>(null);
  const [activeInfinityTab, setActiveInfinityTab] = useState<'embed' | 'redirect' | 'htaccess'>('embed');
  const [customDomain, setCustomDomain] = useState(() => {
    return localStorage.getItem('tumutendereze_custom_domain') || localStorage.getItem('mazima_custom_domain') || 'tumutenderezesdamusic.site';
  });
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (!isOpen) return null;

  const activeWebsiteUrl = PUBLIC_WEBSITE_URL;
  const cleanDomain = customDomain.trim().replace(/^https?:\/\//, '').replace(/\/$/, '') || 'tumutenderezesdamusic.site';

  const cleanClientId = adsConfig.adsenseClientId?.trim()
    ? (adsConfig.adsenseClientId.trim().startsWith('ca-') ? adsConfig.adsenseClientId.trim() : `ca-${adsConfig.adsenseClientId.trim()}`)
    : '';

  // 1. Fullscreen Embed HTML for InfinityFree htdocs
  const embedHtmlContent = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>TUMUTENDEREZE SDA MUSIC – Seventh-day Adventist Sacred Music (${cleanDomain})</title>
  <meta name="description" content="TUMUTENDEREZE SDA MUSIC – Stream Seventh-day Adventist choir anthems, male quartets, Nyimbo Za Kristo hymns, and Sabbath worship specials." />
  <link rel="canonical" href="https://${cleanDomain}/" />
  
  <!-- OpenGraph / WhatsApp / Facebook Share Cards -->
  <meta property="og:type" content="website" />
  <meta property="og:url" content="https://${cleanDomain}/" />
  <meta property="og:site_name" content="TUMUTENDEREZE SDA MUSIC" />
  <meta property="og:title" content="TUMUTENDEREZE SDA MUSIC – Seventh-day Adventist Sacred Music" />
  <meta property="og:description" content="Stream Seventh-day Adventist choir anthems, quartets, and sacred church hymnal anthems." />
  <meta property="og:image" content="${PUBLIC_WEBSITE_URL}/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png" />

  <!-- Twitter / X Cards -->
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="TUMUTENDEREZE SDA MUSIC – SDA Sacred Music" />
  <meta name="twitter:description" content="Stream Seventh-day Adventist choirs, quartets, and sacred hymns." />
  <meta name="twitter:image" content="${PUBLIC_WEBSITE_URL}/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png" />

  <meta name="theme-color" content="#070B12" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />

  ${cleanClientId ? `<meta name="google-adsense-account" content="${cleanClientId}" />\n  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${cleanClientId}" crossorigin="anonymous"></script>` : '<!-- Google AdSense verification code can be pasted here -->'}

  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: #070B12;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    iframe {
      width: 100%;
      height: 100%;
      border: 0;
      display: block;
    }
  </style>
</head>
<body>
  <iframe 
    src="${PUBLIC_WEBSITE_URL}" 
    allow="autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture; microphone; camera" 
    allowfullscreen 
    title="TUMUTENDEREZE SDA MUSIC">
  </iframe>
</body>
</html>`;

  // 2. Direct PHP 301 Redirect for InfinityFree htdocs
  const phpRedirectContent = `<?php
// TUMUTENDEREZE SDA MUSIC - Instant 301 Permanent Redirect
header("HTTP/1.1 301 Moved Permanently");
header("Location: ${PUBLIC_WEBSITE_URL}");
exit();
?>`;

  // 3. .htaccess for InfinityFree
  const htaccessContent = `# TUMUTENDEREZE SDA MUSIC - InfinityFree HTTPS & Security Configuration
RewriteEngine On
RewriteCond %{HTTPS} off
RewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]

# Header security & frame options
Header always set X-Frame-Options "SAMEORIGIN"
Header always set X-Content-Type-Options "nosniff"
`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(activeWebsiteUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 3000);
    } catch (_) {}
  };

  const handleCopySnippet = async (content: string, type: 'html' | 'php' | 'htaccess') => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedCode(type);
      setTimeout(() => setCopiedCode(null), 2500);
    } catch (_) {}
  };

  const handleDownloadFile = (content: string, filename: string, mimeType: string) => {
    localStorage.setItem('tumutendereze_custom_domain', cleanDomain);
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleInstallPWA = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    } else {
      setShowIOSGuide(true);
    }
  };

  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(`Listen to Seventh-day Adventist Choirs, Quartets & Hymns on TUMUTENDEREZE SDA MUSIC: ${activeWebsiteUrl}`)}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-[#0e1420] border border-amber-500/20 rounded-3xl p-5 sm:p-7 max-w-3xl w-full space-y-6 shadow-2xl my-6 max-h-[92vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-16 h-10 rounded-xl ring-2 ring-amber-500/60 bg-black/85 overflow-hidden shrink-0 shadow-lg shadow-amber-950/60">
              <img src="/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png" alt="TUMUTENDEREZE SDA MUSIC" className="w-full h-full object-cover" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg sm:text-xl font-black text-white tracking-tight">
                  Connect Domain & InfinityFree Hosting
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                  Live & Online
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Deploy <strong>TUMUTENDEREZE SDA MUSIC</strong> to your InfinityFree domain, or share the direct live link.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-400 hover:text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. Direct Public Applet Link */}
        <div className="bg-black/40 border border-amber-500/30 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Official Live Production App URL</span>
            </span>
            <a
              href={activeWebsiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
            >
              <span>Test Live App</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              readOnly
              value={activeWebsiteUrl}
              className="flex-1 bg-[#070B12] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-amber-300 font-mono select-all focus:outline-none"
            />
            <button
              onClick={handleCopyLink}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs flex items-center justify-center gap-2 transition shrink-0 shadow-lg shadow-amber-950/50"
            >
              {copiedUrl ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Copied Live Link!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy App Link</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 transition"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share on WhatsApp</span>
            </a>

            {!isInstalled && (
              <button
                onClick={handleInstallPWA}
                className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-1.5 transition"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Install PWA to Phone / PC</span>
              </button>
            )}
          </div>

          {showIOSGuide && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-1">
              <p className="font-bold text-white">How to Install to Your Device:</p>
              <p>• <strong>Android / Chrome / Edge:</strong> Open the link in a browser tab, tap menu (⋮), and select <strong>Install App</strong> or <strong>Add to Home Screen</strong>.</p>
              <p>• <strong>iPhone / iPad (Safari):</strong> Tap the <strong>Share</strong> button at the bottom of Safari and tap <strong>Add to Home Screen</strong>.</p>
            </div>
          )}
        </div>

        {/* 2. INFINITYFREE HOSTING DEPLOYMENT ASSISTANT */}
        <div className="bg-gradient-to-br from-[#121927] to-[#0A0E17] border border-amber-500/40 rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <Server className="w-5 h-5 text-amber-400" />
              <div>
                <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <span>InfinityFree Hosting Setup</span>
                  <span className="text-[10px] font-bold text-black bg-amber-400 px-2 py-0.5 rounded-full">
                    htdocs Ready
                  </span>
                </h4>
                <p className="text-xs text-zinc-400">
                  Step-by-step instructions and ready-to-upload files for your InfinityFree account
                </p>
              </div>
            </div>
          </div>

          {/* Domain Input */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-zinc-300 flex items-center justify-between">
              <span>Your InfinityFree Domain or Subdomain:</span>
              <span className="text-[11px] text-zinc-500 font-normal">e.g. tumutenderezesdamusic.site or www.tumutenderezesdamusic.site</span>
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                placeholder="e.g. tumutenderezesdamusic.site or www.tumutenderezesdamusic.site"
                className="flex-1 bg-black/60 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {/* InfinityFree Step-by-Step Guide */}
          <div className="bg-black/50 border border-white/10 rounded-xl p-4 space-y-3">
            <h5 className="text-xs font-black text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
              <FolderOpen className="w-4 h-4" />
              <span>3 Easy Steps to Launch on InfinityFree:</span>
            </h5>
            <ol className="text-xs text-zinc-300 space-y-2 list-decimal list-inside leading-relaxed">
              <li>
                Log in to your <strong>InfinityFree Client Area</strong> (<a href="https://app.infinityfree.net" target="_blank" rel="noopener noreferrer" className="text-amber-400 underline font-semibold">app.infinityfree.net</a>), click on your hosting account, and open the <strong>File Manager</strong> (Monsta FTP).
              </li>
              <li>
                Navigate inside the <strong className="text-amber-400 bg-white/10 px-1 py-0.5 rounded font-mono">htdocs</strong> folder. Delete any default file like <code className="text-zinc-400">index2.html</code> or <code className="text-zinc-400">default.html</code> if present.
              </li>
              <li>
                Upload or create the <strong className="text-amber-400 font-mono">index.html</strong> file below. Once saved, visiting <code className="text-emerald-400">{cleanDomain}</code> will instantly load <strong>TUMUTENDEREZE SDA MUSIC</strong>!
              </li>
            </ol>
          </div>

          {/* Download & Copy Tabs */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 border-b border-white/10 pb-2">
              <button
                onClick={() => setActiveInfinityTab('embed')}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition ${
                  activeInfinityTab === 'embed'
                    ? 'bg-amber-500 text-black'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <FileCode className="w-3.5 h-3.5" />
                <span>Method 1: Fullscreen Embed (index.html)</span>
                <span className="text-[10px] uppercase font-bold opacity-75">Recommended</span>
              </button>
              <button
                onClick={() => setActiveInfinityTab('redirect')}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition ${
                  activeInfinityTab === 'redirect'
                    ? 'bg-amber-500 text-black'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>Method 2: Fast 301 Redirect (index.php)</span>
              </button>
              <button
                onClick={() => setActiveInfinityTab('htaccess')}
                className={`text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition ${
                  activeInfinityTab === 'htaccess'
                    ? 'bg-amber-500 text-black'
                    : 'text-zinc-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>.htaccess (SSL & Security)</span>
              </button>
            </div>

            {/* TAB 1: Embed index.html */}
            {activeInfinityTab === 'embed' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-zinc-400">
                    Upload to <code className="text-amber-400 font-mono">/htdocs/index.html</code>. Keeps your InfinityFree domain in the browser address bar.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopySnippet(embedHtmlContent, 'html')}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      {copiedCode === 'html' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode === 'html' ? 'Copied HTML!' : 'Copy Code'}</span>
                    </button>
                    <button
                      onClick={() => handleDownloadFile(embedHtmlContent, 'index.html', 'text/html;charset=utf-8')}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black text-xs flex items-center gap-1.5 transition shadow-lg shadow-amber-950/40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download index.html</span>
                    </button>
                  </div>
                </div>

                <div className="relative bg-[#070B12] border border-white/10 rounded-xl p-3 max-h-48 overflow-y-auto">
                  <pre className="text-[11px] font-mono text-zinc-300 leading-relaxed whitespace-pre-wrap">
                    {embedHtmlContent.slice(0, 520)}
                    {'\n... [Remaining responsive meta tags & iframe wrapper configured]'}
                  </pre>
                </div>
              </div>
            )}

            {/* TAB 2: PHP Redirect */}
            {activeInfinityTab === 'redirect' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-zinc-400">
                    Upload to <code className="text-amber-400 font-mono">/htdocs/index.php</code>. Automatically bounces all visitors instantly to the live production server.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopySnippet(phpRedirectContent, 'php')}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      {copiedCode === 'php' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode === 'php' ? 'Copied PHP!' : 'Copy Code'}</span>
                    </button>
                    <button
                      onClick={() => handleDownloadFile(phpRedirectContent, 'index.php', 'application/x-httpd-php;charset=utf-8')}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black text-xs flex items-center gap-1.5 transition shadow-lg shadow-amber-950/40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download index.php</span>
                    </button>
                  </div>
                </div>

                <div className="bg-[#070B12] border border-white/10 rounded-xl p-3">
                  <pre className="text-[11px] font-mono text-emerald-400 leading-relaxed whitespace-pre-wrap">
                    {phpRedirectContent}
                  </pre>
                </div>
              </div>
            )}

            {/* TAB 3: .htaccess */}
            {activeInfinityTab === 'htaccess' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-zinc-400">
                    Upload to <code className="text-amber-400 font-mono">/htdocs/.htaccess</code>. Enforces free SSL/HTTPS redirect on InfinityFree.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleCopySnippet(htaccessContent, 'htaccess')}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      {copiedCode === 'htaccess' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedCode === 'htaccess' ? 'Copied!' : 'Copy Code'}</span>
                    </button>
                    <button
                      onClick={() => handleDownloadFile(htaccessContent, '.htaccess', 'text/plain;charset=utf-8')}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black text-xs flex items-center gap-1.5 transition shadow-lg shadow-amber-950/40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download .htaccess</span>
                    </button>
                  </div>
                </div>

                <div className="bg-[#070B12] border border-white/10 rounded-xl p-3">
                  <pre className="text-[11px] font-mono text-amber-300 leading-relaxed whitespace-pre-wrap">
                    {htaccessContent}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 3. QR Code + Mobile Features */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center bg-black/30 border border-white/10 rounded-2xl p-4">
          <div className="flex flex-col items-center justify-center p-3 bg-white rounded-2xl mx-auto">
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(activeWebsiteUrl)}`}
              alt="TUMUTENDEREZE SDA MUSIC QR Code"
              className="w-28 h-28 object-contain"
            />
            <span className="text-[10px] font-bold text-zinc-900 mt-1 flex items-center gap-1">
              <QrCode className="w-3 h-3" /> Scan on Phone
            </span>
          </div>

          <div className="sm:col-span-2 space-y-2 text-xs">
            <h4 className="font-bold text-white text-sm">TUMUTENDEREZE SDA MUSIC Platform Features</h4>
            <ul className="space-y-1.5 text-zinc-300">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Free SSL & HTTPS:</strong> Fully compatible with InfinityFree's Free SSL certificates.</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Full Audio & Video Streaming:</strong> Background playback, responsive video, and lyrics sing-along drawer.</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>Uganda Mobile Money & Ads:</strong> Direct MTN MoMo & Airtel Money choir support, and Google ads.txt support.</span>
              </li>
            </ul>
          </div>
        </div>

      </div>
    </div>
  );
};
