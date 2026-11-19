import React, { useState, useEffect } from 'react';
import { 
  Sparkles, 
  Upload, 
  Copy, 
  Check, 
  Link2, 
  Play, 
  RefreshCw, 
  Music, 
  HardDrive, 
  FolderSearch, 
  ExternalLink,
  AlertCircle,
  X,
  Zap,
  ShieldCheck,
  Server,
  Cloud,
  Globe,
  Pause,
  WifiOff,
  RotateCcw
} from 'lucide-react';
import { 
  generateFirebaseStorageUrl, 
  uploadAndGenerateFirebaseLink, 
  listFirebaseStorageFiles,
  uploadToBuiltInServer,
  listBuiltInServerFiles,
  convertCloudShareUrl,
  isUniversalEmbedUrl,
  getUniversalEmbedUrl,
  checkServerUploadStatus,
  sanitizeUploadFileName,
  UploadProgressInfo,
  ResumableUploadController,
  UploadSessionState,
  subscribeToPersistentUploads
} from '../services/videoStorage';

interface FirebaseLinkGeneratorProps {
  onSelectLink: (generatedUrl: string) => void;
  currentValue?: string;
  defaultMovieTitle?: string;
  className?: string;
}

export const FirebaseLinkGenerator: React.FC<FirebaseLinkGeneratorProps> = ({
  onSelectLink,
  currentValue = '',
  defaultMovieTitle = '',
  className = ''
}) => {
  // Tabs: 'upload' (Built-In Server or Firebase), 'cloud_stores' (Google Drive, Mega, Dropbox, Archive.org, YouTube), 'browse' (Saved Files), 'direct'
  const [activeTab, setActiveTab] = useState<'upload' | 'cloud_stores' | 'browse' | 'direct'>('upload');

  // Upload Store Engine Choice: 'server' (Built-In App Server - Recommended, no Firebase headaches) or 'firebase'
  const [uploadStoreEngine, setUploadStoreEngine] = useState<'server' | 'firebase'>('server');

  // STEP 1: Selected File
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customFilename, setCustomFilename] = useState<string>('');

  // STEP 2: Upload state
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadPercent, setUploadPercent] = useState<number>(0);
  const [uploadSpeed, setUploadSpeed] = useState<number>(0);
  const [bytesUploaded, setBytesUploaded] = useState<number>(0);
  const [totalBytes, setTotalBytes] = useState<number>(0);
  const [timeRemaining, setTimeRemaining] = useState<number>(0);
  const [uploadComplete, setUploadComplete] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadedStoragePath, setUploadedStoragePath] = useState<string>('');
  const [readyDownloadUrl, setReadyDownloadUrl] = useState<string>('');
  const [uploadSessionState, setUploadSessionState] = useState<UploadSessionState>('uploading');
  const [uploadStatusMsg, setUploadStatusMsg] = useState<string>('');
  const [resumedFromBytes, setResumedFromBytes] = useState<number>(0);
  const [uploadController, setUploadController] = useState<ResumableUploadController | null>(null);
  const [detectedResumeBytes, setDetectedResumeBytes] = useState<number>(0);

  // STEP 3: Generate link state
  const [generatedLink, setGeneratedLink] = useState<string>('');
  const [hasCopied, setHasCopied] = useState<boolean>(false);
  const [hasApplied, setHasApplied] = useState<boolean>(false);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Tab 2: Alternative Cloud Stores (Google Drive, MEGA, Dropbox, Archive.org, YouTube)
  const [externalShareUrl, setExternalShareUrl] = useState<string>('');
  const [convertedCloudInfo, setConvertedCloudInfo] = useState<{
    streamUrl: string;
    providerName: string;
    isEmbed: boolean;
    notes: string;
  } | null>(null);

  // Video Live Preview Modal
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Tab 3: Browse Stored Files (Both Built-In Server & Firebase Storage)
  const [bucketFiles, setBucketFiles] = useState<Array<{
    name: string;
    storagePath: string;
    downloadUrl: string;
    size?: number;
    timeCreated?: string;
    provider?: string;
  }>>([]);
  const [isLoadingBucket, setIsLoadingBucket] = useState<boolean>(false);
  const [copiedFileIndex, setCopiedFileIndex] = useState<number | null>(null);

  // Tab 4: Direct filename match
  const [directName, setDirectName] = useState<string>(
    defaultMovieTitle.trim() ? defaultMovieTitle.trim() : 'tumutendereze_kwetu_pazuri.mp4'
  );
  const [directLink, setDirectLink] = useState<string>('');

  // Sync with Top-of-Device Persistent Background Upload across page refreshes & tab navigation
  useEffect(() => {
    const unsub = subscribeToPersistentUploads((sessions) => {
      if (sessions.length === 0) return;
      const activeOrLatest =
        sessions.find(
          (s) =>
            s.state === 'uploading' ||
            s.state === 'resumed' ||
            s.state === 'waiting_network' ||
            s.state === 'paused'
        ) || sessions[0];
      if (!activeOrLatest) return;

      if (!selectedFile) {
        setCustomFilename(activeOrLatest.cleanName);
        setTotalBytes(activeOrLatest.totalBytes);
        setBytesUploaded(activeOrLatest.bytesTransferred);
        setUploadPercent(activeOrLatest.percent);
        setUploadSpeed(activeOrLatest.speedMBps);
        setTimeRemaining(activeOrLatest.timeRemainingSec);
        setUploadSessionState(activeOrLatest.state);
        if (activeOrLatest.statusMessage) setUploadStatusMsg(activeOrLatest.statusMessage);
        setIsUploading(
          activeOrLatest.state === 'uploading' ||
            activeOrLatest.state === 'resumed' ||
            activeOrLatest.state === 'waiting_network' ||
            activeOrLatest.state === 'paused'
        );
        if (activeOrLatest.state === 'completed' && activeOrLatest.streamUrl) {
          setUploadComplete(true);
          setReadyDownloadUrl(activeOrLatest.streamUrl);
          setUploadedStoragePath(activeOrLatest.storagePath || `server://uploads/videos/${activeOrLatest.cleanName}`);
        }
      }
    });
    return () => unsub();
  }, [selectedFile]);

  // When a file is picked in Step 1, auto-format the target cloud name & check if a partial upload exists on server
  const handleFilePicked = async (file: File) => {
    setSelectedFile(file);
    setUploadComplete(false);
    setUploadPercent(0);
    setBytesUploaded(0);
    setTotalBytes(file.size);
    setUploadError(null);
    setGeneratedLink('');
    setReadyDownloadUrl('');
    setResumedFromBytes(0);
    setDetectedResumeBytes(0);
    setUploadStatusMsg('');

    // Preserve audio (.mp3/.m4a/.wav/.aac) or video extension cleanly
    const origExtMatch = file.name.match(/\.(mp3|wav|m4a|aac|flac|ogg|weba|mp4|webm|mkv|mov)$/i);
    const origExt = origExtMatch ? origExtMatch[0].toLowerCase() : '.mp3';
    const rawTarget = defaultMovieTitle.trim()
      ? `${defaultMovieTitle.trim().replace(/\.[a-z0-9]+$/i, '')}${origExt}`
      : file.name;
    const formatted = sanitizeUploadFileName(rawTarget);

    setCustomFilename(formatted);

    // Check if there is an interrupted upload on the server from a previous network disconnect
    const status = await checkServerUploadStatus(formatted, file.size);
    if (status.exists && status.uploadedBytes > 0 && status.uploadedBytes < file.size) {
      setDetectedResumeBytes(status.uploadedBytes);
      setBytesUploaded(status.uploadedBytes);
      setUploadPercent(Math.round((status.uploadedBytes / file.size) * 100));
    }
  };

  // STEP 2: High-Speed Resumable Upload to Selected Store (Built-In Server or Firebase)
  // First finishes 100% of the upload (auto-resuming on network disconnect), then unlocks Step 3 (Generate Link)
  const handleQuickUpload = async (forceRestartFromZero: boolean = false) => {
    if (!selectedFile) return;

    setIsUploading(true);
    if (forceRestartFromZero) {
      setUploadPercent(0);
      setBytesUploaded(0);
      setDetectedResumeBytes(0);
      setResumedFromBytes(0);
    }
    setUploadError(null);
    setUploadComplete(false);
    setGeneratedLink('');
    setUploadSessionState('uploading');

    try {
      const targetName = customFilename.trim() || selectedFile.name;

      const onProgressUpdate = (progress: UploadProgressInfo) => {
        setUploadPercent(progress.percent);
        setBytesUploaded(progress.bytesTransferred);
        setTotalBytes(progress.totalBytes);
        setUploadSpeed(progress.speedMBps);
        setTimeRemaining(progress.timeRemainingSec);
        if (progress.state) setUploadSessionState(progress.state);
        if (progress.statusMessage) setUploadStatusMsg(progress.statusMessage);
        if (progress.resumedFromBytes) setResumedFromBytes(progress.resumedFromBytes);
      };

      if (uploadStoreEngine === 'server') {
        const result = await uploadToBuiltInServer(
          selectedFile,
          targetName,
          onProgressUpdate,
          (ctrl) => setUploadController(ctrl),
          forceRestartFromZero
        );

        setUploadedStoragePath(result.storagePath);
        setReadyDownloadUrl(result.downloadUrl);
        setUploadComplete(true);
        setUploadPercent(100);
        setBytesUploaded(selectedFile.size);
        setDetectedResumeBytes(0);
        setUploadSessionState('completed');
      } else {
        const result = await uploadAndGenerateFirebaseLink(
          selectedFile,
          targetName,
          onProgressUpdate,
          (ctrl) => setUploadController(ctrl)
        );

        setUploadedStoragePath(result.storagePath);
        setReadyDownloadUrl(result.downloadUrl);
        setUploadComplete(true);
        setUploadPercent(100);
        setBytesUploaded(selectedFile.size);
        setDetectedResumeBytes(0);
        setUploadSessionState('completed');
      }
    } catch (err: any) {
      console.warn('Upload interrupted:', err);
      if (err?.message !== 'Upload cancelled by user.') {
        setUploadError(
          'Upload paused due to connection interruption. Click "Resume Upload" to continue from the exact byte where it stopped.'
        );
      }
      const status = await checkServerUploadStatus(customFilename || selectedFile.name, selectedFile.size);
      if (status.exists && status.uploadedBytes > 0 && status.uploadedBytes < selectedFile.size) {
        setDetectedResumeBytes(status.uploadedBytes);
        setBytesUploaded(status.uploadedBytes);
        setUploadPercent(Math.round((status.uploadedBytes / selectedFile.size) * 100));
      }
    } finally {
      setIsUploading(false);
      setUploadController(null);
    }
  };

  // STEP 3: User chooses "Generate Link"
  const handleChooseGenerateLink = () => {
    setIsGenerating(true);
    setTimeout(() => {
      const targetName = sanitizeUploadFileName(customFilename || selectedFile?.name || 'tumutendereze_sda_stream.mp3');
      const finalUrl =
        readyDownloadUrl ||
        (uploadStoreEngine === 'server'
          ? `/api/videos/stream/${encodeURIComponent(targetName)}`
          : generateFirebaseStorageUrl(targetName));
      setGeneratedLink(finalUrl);
      setIsGenerating(false);
    }, 150);
  };

  // Apply to form
  const handleApplyToForm = (url: string) => {
    onSelectLink(url);
    setHasApplied(true);
    setTimeout(() => setHasApplied(false), 2500);
  };

  // Copy to clipboard
  const handleCopyLink = (url: string) => {
    navigator.clipboard.writeText(url);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2500);
  };

  // Auto-convert external cloud share link (Google Drive, MEGA, Dropbox, Archive.org, YouTube, etc.)
  useEffect(() => {
    if (!externalShareUrl.trim()) {
      setConvertedCloudInfo(null);
      return;
    }
    const info = convertCloudShareUrl(externalShareUrl);
    setConvertedCloudInfo(info);
  }, [externalShareUrl]);

  // Tab 3: Load stored files from BOTH Built-In Server Store & Firebase Storage
  const loadBucketFiles = async () => {
    setIsLoadingBucket(true);
    try {
      const [serverFiles, fbFiles] = await Promise.all([
        listBuiltInServerFiles(),
        listFirebaseStorageFiles()
      ]);
      const taggedFb = fbFiles.map((f) => ({ ...f, provider: 'firebase' }));
      setBucketFiles([...serverFiles, ...taggedFb]);
    } catch (err) {
      console.warn('Failed to list files:', err);
    } finally {
      setIsLoadingBucket(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'browse') {
      loadBucketFiles();
    }
  }, [activeTab]);

  // Tab 4: Update direct link
  useEffect(() => {
    if (directName.trim()) {
      if (uploadStoreEngine === 'server') {
        const clean = directName.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '_');
        const finalName = /\.(mp3|wav|m4a|aac|flac|ogg|weba|mp4|webm|mkv|mov)$/i.test(clean) ? clean : `${clean}.mp3`;
        setDirectLink(`/api/videos/stream/${encodeURIComponent(finalName)}`);
      } else {
        setDirectLink(generateFirebaseStorageUrl(directName));
      }
    }
  }, [directName, uploadStoreEngine]);

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const PRESETS = [
    'Kwetu Pazuri - Ambassadors of Christ',
    'Great Is Thy Faithfulness (SDAH 100)',
    'Tukutendereza Yesu (Male Quartet)',
    'Natamani Kwenda Mbinguni.mp4'
  ];

  const ALTERNATIVE_STORES = [
    {
      name: 'Google Drive',
      badge: '15 GB Free • Best for Sacred Media',
      url: 'https://drive.google.com',
      desc: 'Upload your MP4 or MP3 to Google Drive, right-click → Share → "Anyone with the link", then paste the link below.',
      sample: 'https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs/view?usp=sharing'
    },
    {
      name: 'MEGA.nz',
      badge: '20 GB Free • Ultra-Fast Upload',
      url: 'https://mega.nz',
      desc: 'Fastest browser uploader for 100MB–2GB files. Upload to MEGA, copy the file link, and paste it below.',
      sample: 'https://mega.nz/file/exampleID#exampleKey'
    },
    {
      name: 'Internet Archive',
      badge: 'Unlimited Free Media Hosting',
      url: 'https://archive.org/upload',
      desc: '100% free permanent video and audio hosting with no file size limit. Paste your archive.org item or .mp4 link.',
      sample: 'https://archive.org/download/Tears-of-Steel/tears_of_steel_720p.mp4'
    },
    {
      name: 'Dropbox',
      badge: 'Direct Raw MP4 Stream',
      url: 'https://www.dropbox.com',
      desc: 'Upload to Dropbox and paste the share link (?dl=0). We auto-convert it into a direct HTML5 video stream.',
      sample: 'https://www.dropbox.com/s/example/tumutendereze_sda_anthem.mp4?dl=0'
    },
    {
      name: 'YouTube Unlisted',
      badge: 'Up to 256 GB Free • Auto 1080p/4K',
      url: 'https://studio.youtube.com',
      desc: 'Upload as "Unlisted" on YouTube so only viewers on your site can watch it with zero buffering.',
      sample: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'
    }
  ];

  const previewIsEmbed = previewUrl ? isUniversalEmbedUrl(previewUrl) : false;
  const previewEmbedSrc = previewUrl ? getUniversalEmbedUrl(previewUrl) : null;

  return (
    <div className={`bg-[#0b0f19] border border-amber-500/40 rounded-2xl p-4 sm:p-5 shadow-2xl space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold shadow-inner shrink-0">
            <Zap className="w-5 h-5 text-amber-400 fill-amber-400" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="text-sm font-bold text-white tracking-wide">
                Multi-Store Video Upload & Link Studio
              </h4>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-semibold">
                Built-In Server + Google Drive + MEGA + Dropbox + Firebase
              </span>
            </div>
            <p className="text-[11px] text-zinc-400">
              Firebase difficult to upload? Use our <strong className="text-emerald-300">Built-In Server Store</strong> or paste a link from <strong className="text-amber-300">Google Drive, MEGA, Dropbox, Archive.org, or YouTube</strong>!
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex flex-wrap items-center bg-black/60 p-1 rounded-xl border border-white/10 text-xs gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition ${
              activeTab === 'upload'
                ? 'bg-amber-500 text-black shadow-lg font-black'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Direct Upload</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cloud_stores')}
            className={`px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 transition ${
              activeTab === 'cloud_stores'
                ? 'bg-emerald-500 text-black shadow-lg font-black'
                : 'text-emerald-400 hover:text-white bg-emerald-500/10'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>Other Cloud Stores (Drive / MEGA / Dropbox)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
              activeTab === 'browse'
                ? 'bg-amber-500 text-black font-bold shadow-lg'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <FolderSearch className="w-3.5 h-3.5" />
            <span>Stored Files</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('direct')}
            className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1.5 transition ${
              activeTab === 'direct'
                ? 'bg-amber-500 text-black font-bold shadow-lg'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Instant Link</span>
          </button>
        </div>
      </div>

      {/* TAB 1: DIRECT FILE UPLOAD (BUILT-IN APP SERVER OR FIREBASE) */}
      {activeTab === 'upload' && (
        <div className="space-y-4">
          {/* Store Engine Picker */}
          <div className="p-3 bg-black/50 border border-white/10 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-emerald-400" />
                <span>Choose Direct Upload Store:</span>
              </span>
              <button
                type="button"
                onClick={() => setActiveTab('cloud_stores')}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 underline font-semibold"
              >
                Or use Google Drive / MEGA / Dropbox →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setUploadStoreEngine('server')}
                className={`p-3 rounded-xl border text-left transition flex items-start gap-3 ${
                  uploadStoreEngine === 'server'
                    ? 'bg-emerald-500/15 border-emerald-500/60 text-white shadow-md'
                    : 'bg-white/[0.02] border-white/10 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  uploadStoreEngine === 'server' ? 'bg-emerald-500 text-black' : 'bg-white/10 text-zinc-400'
                }`}>
                  <Server className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-white">Built-In App Server Store</span>
                    <span className="px-1.5 py-0.2 bg-emerald-500/30 text-emerald-300 rounded text-[9px] font-bold uppercase">
                      Recommended
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-0.5 leading-relaxed">
                    Uploads directly to this app server disk with <strong className="text-emerald-300">zero Firebase rules or CORS setup</strong>. Never hangs at 0%!
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setUploadStoreEngine('firebase')}
                className={`p-3 rounded-xl border text-left transition flex items-start gap-3 ${
                  uploadStoreEngine === 'firebase'
                    ? 'bg-amber-500/15 border-amber-500/60 text-white shadow-md'
                    : 'bg-white/[0.02] border-white/10 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                  uploadStoreEngine === 'firebase' ? 'bg-amber-500 text-black' : 'bg-white/10 text-zinc-400'
                }`}>
                  <Zap className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-white">Firebase Cloud Storage</span>
                    <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded text-[9px] font-bold uppercase">
                      Cloud Bucket
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 mt-0.5 leading-relaxed">
                    Uploads to your Firebase bucket (`movies/`) with a 7-second anti-hang bypass.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Step Indicator Header */}
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className={`p-2 rounded-xl border transition ${
              selectedFile ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : 'bg-white/5 border-white/10 text-zinc-400'
            }`}>
              <span className="font-bold flex items-center justify-center gap-1">
                {selectedFile ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <span className="w-4 h-4 rounded-full bg-white/10 inline-flex items-center justify-center text-[10px]">1</span>}
                <span>1. Select Video</span>
              </span>
            </div>

            <div className={`p-2 rounded-xl border transition ${
              uploadComplete ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : isUploading ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 animate-pulse' : 'bg-white/5 border-white/10 text-zinc-400'
            }`}>
              <span className="font-bold flex items-center justify-center gap-1">
                {uploadComplete ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <span className="w-4 h-4 rounded-full bg-white/10 inline-flex items-center justify-center text-[10px]">2</span>}
                <span>2. Upload to {uploadStoreEngine === 'server' ? 'Server' : 'Firebase'}</span>
              </span>
            </div>

            <div className={`p-2 rounded-xl border transition ${
              generatedLink ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : uploadComplete ? 'bg-amber-500/20 border-amber-500 text-amber-200' : 'bg-white/5 border-white/10 text-zinc-400'
            }`}>
              <span className="font-bold flex items-center justify-center gap-1">
                {generatedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <span className="w-4 h-4 rounded-full bg-white/10 inline-flex items-center justify-center text-[10px]">3</span>}
                <span>3. Generate Link</span>
              </span>
            </div>
          </div>

          {/* STEP 1: FILE PICKER */}
          <div className="space-y-3">
            {!selectedFile ? (
              <div className="border-2 border-dashed border-emerald-500/40 hover:border-emerald-500/80 rounded-2xl p-6 text-center transition bg-black/40 hover:bg-black/60 group">
                <input
                  type="file"
                  id="firebase-file-picker"
                  accept="audio/*,video/*,.mp3,.wav,.m4a,.aac,.flac,.ogg,.weba,.mp4,.webm,.mkv,.mov"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFilePicked(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />
                <label htmlFor="firebase-file-picker" className="cursor-pointer space-y-2.5 block">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center group-hover:scale-105 transition shadow">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-white group-hover:text-emerald-300 transition">
                      Click to choose video or audio track from your computer
                    </span>
                    <p className="text-[11px] text-zinc-400 mt-1">
                      Supports MP4, WebM, MP3, WAV, MKV. Uploads straight to {uploadStoreEngine === 'server' ? 'Built-In App Server Store' : 'Firebase Cloud Storage'}!
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 text-[10px] text-zinc-400 border border-white/10">
                    <ShieldCheck className="w-3 h-3 text-emerald-400" />
                    <span>Zero-Hang Streaming Upload + Instant Memory Cache</span>
                  </div>
                </label>
              </div>
            ) : (
              <div className="p-3.5 bg-black/50 border border-white/10 rounded-xl space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                      <Music className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{selectedFile.name}</p>
                      <p className="text-[10px] text-zinc-400">
                        {formatFileSize(selectedFile.size)} • {selectedFile.type || 'video'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isUploading}
                    onClick={() => {
                      setSelectedFile(null);
                      setUploadComplete(false);
                      setGeneratedLink('');
                    }}
                    className="p-1 text-zinc-400 hover:text-white rounded-lg hover:bg-white/10 transition"
                    title="Change file"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Destination Filename */}
                <div className="space-y-1 pt-1 border-t border-white/5">
                  <label className="text-[11px] font-semibold text-zinc-300 block">
                    Save in {uploadStoreEngine === 'server' ? 'Built-In Server Store' : 'Firebase Storage'} as:
                  </label>
                  <input
                    type="text"
                    disabled={isUploading || uploadComplete}
                    value={customFilename}
                    onChange={(e) => setCustomFilename(e.target.value)}
                    placeholder="e.g. tumutendereze_kwetu_pazuri.mp4"
                    className="w-full bg-black/60 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-emerald-200 font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            )}
          </div>

          {/* STEP 2: HIGH-SPEED RESUMABLE UPLOAD TO SELECTED STORE */}
          {(selectedFile || isUploading) && !uploadComplete && (
            <div className="p-4 bg-gradient-to-br from-black/80 to-emerald-950/20 border border-emerald-500/30 rounded-xl space-y-3 shadow-lg">
              {/* Detected Interrupted Upload Resume Banner */}
              {!isUploading && detectedResumeBytes > 0 && (
                <div className="p-3 bg-amber-500/15 border border-amber-500/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-start gap-2">
                    <RotateCcw className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold text-amber-200">
                        Previous Interrupted Upload Found ({uploadPercent}% • {formatFileSize(detectedResumeBytes)} of {formatFileSize(totalBytes || selectedFile?.size || 0)})
                      </p>
                      <p className="text-[11px] text-amber-300/80">
                        You can resume uploading from the exact byte where it stopped without starting over!
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleQuickUpload(false)}
                      className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-black font-black text-xs rounded-lg flex items-center gap-1.5 shadow transition"
                    >
                      <Play className="w-3.5 h-3.5 fill-black" />
                      <span>Resume from {uploadPercent}%</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleQuickUpload(true)}
                      className="px-2.5 py-1.5 bg-white/10 hover:bg-white/20 text-zinc-300 text-[11px] rounded-lg transition"
                      title="Start fresh from 0%"
                    >
                      Restart 0%
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h5 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-emerald-400" />
                    <span>
                      Step 2: Finish High-Speed Resumable Upload First ({uploadStoreEngine === 'server' ? 'Built-In Server Store' : 'Firebase Storage'})
                    </span>
                  </h5>
                  <p className="text-[11px] text-zinc-400">
                    Turbo 4MB–8MB chunked streaming • Auto-resumes from exact byte on network disconnect • Generates link once 100% uploaded.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isUploading && uploadController && (
                    <>
                      {uploadSessionState === 'paused' || uploadSessionState === 'waiting_network' ? (
                        <button
                          type="button"
                          onClick={() => uploadController.resume()}
                          className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black font-black text-xs rounded-xl flex items-center gap-1.5 shadow transition cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-black" />
                          <span>Resume Upload ({uploadPercent}%)</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => uploadController.pause()}
                          className="px-3 py-2 bg-white/10 hover:bg-white/20 border border-white/15 text-zinc-200 font-bold text-xs rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <Pause className="w-3.5 h-3.5 text-amber-400" />
                          <span>Pause</span>
                        </button>
                      )}
                    </>
                  )}

                  {!isUploading && (
                    <button
                      type="button"
                      onClick={() => handleQuickUpload(false)}
                      className="px-4 py-2 bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-black font-black text-xs rounded-xl flex items-center justify-center gap-2 shadow-lg transition shrink-0 cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>
                        {detectedResumeBytes > 0
                          ? `▶️ Resume Upload from ${uploadPercent}% (${formatFileSize(detectedResumeBytes)})`
                          : `🚀 Start High-Speed Upload (${uploadStoreEngine === 'server' ? 'Built-In Server' : 'Firebase'})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Upload Progress Bar & Live Speed Metrics */}
              {(isUploading || bytesUploaded > 0) && (
                <div className="space-y-2 pt-2 border-t border-white/10">
                  {/* Network Disconnect / Pause Alert Banner */}
                  {uploadSessionState === 'waiting_network' && (
                    <div className="p-2.5 bg-amber-500/15 border border-amber-500/40 rounded-lg flex items-center justify-between gap-2 text-[11px] text-amber-200">
                      <div className="flex items-center gap-2">
                        <WifiOff className="w-4 h-4 text-amber-400 animate-pulse shrink-0" />
                        <span>
                          <strong>Network Disconnected at {uploadPercent}% ({formatFileSize(bytesUploaded)})!</strong> Progress is safely saved on disk — will automatically resume from {uploadPercent}% as soon as connection returns.
                        </span>
                      </div>
                      {uploadController && (
                        <button
                          type="button"
                          onClick={() => uploadController.resume()}
                          className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold rounded text-[10px] shrink-0"
                        >
                          Retry Now
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between text-[11px] text-zinc-300">
                    <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full inline-block ${
                        uploadSessionState === 'waiting_network' || uploadSessionState === 'paused'
                          ? 'bg-amber-400'
                          : 'bg-emerald-400 animate-ping'
                      }`}></span>
                      <span>
                        {uploadStatusMsg ||
                          `Uploading to ${uploadStoreEngine === 'server' ? 'Built-In Server Store' : 'Firebase Storage'}...`}
                      </span>
                    </span>
                    <div className="flex items-center gap-3 font-mono text-[10px]">
                      {resumedFromBytes > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                          Resumed @ {formatFileSize(resumedFromBytes)}
                        </span>
                      )}
                      {uploadSpeed > 0 && uploadSessionState === 'uploading' && (
                        <span className="text-emerald-400 font-bold">{uploadSpeed} MB/s</span>
                      )}
                      {timeRemaining > 0 && uploadSessionState === 'uploading' && (
                        <span className="text-zinc-400">~{timeRemaining}s remaining</span>
                      )}
                      <span className="text-amber-300 font-bold">{uploadPercent}%</span>
                    </div>
                  </div>

                  <div className="w-full bg-black/80 h-2.5 rounded-full overflow-hidden border border-white/10 p-0.5">
                    <div
                      className={`h-full rounded-full transition-all duration-200 shadow-sm ${
                        uploadSessionState === 'waiting_network' || uploadSessionState === 'paused'
                          ? 'bg-amber-500'
                          : 'bg-gradient-to-r from-emerald-500 via-emerald-400 to-amber-400'
                      }`}
                      style={{ width: `${uploadPercent}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono">
                    <span>
                      Transferred: <strong className="text-white">{formatFileSize(bytesUploaded)}</strong> of{' '}
                      <strong className="text-white">{formatFileSize(totalBytes || selectedFile?.size || 0)}</strong>
                    </span>
                    <span>Step 3 (Generate Link) unlocks automatically at 100%</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* UPLOAD SUCCESS BADGE */}
          {uploadComplete && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/40 rounded-xl flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                  <Check className="w-3.5 h-3.5" />
                </div>
                <div>
                  <span className="font-bold text-emerald-300">
                    File Uploaded to {uploadStoreEngine === 'server' ? 'Built-In App Server Store' : 'Firebase Storage'}!
                  </span>
                  <p className="text-[10px] text-zinc-400 font-mono">
                    Stored in: {uploadedStoragePath || customFilename || selectedFile?.name}
                  </p>
                </div>
              </div>

              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono font-bold shrink-0">
                100% Ready
              </span>
            </div>
          )}

          {uploadError && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p>{uploadError}</p>
              </div>
            </div>
          )}

          {/* STEP 3: USER CHOOSES "GENERATE LINK" */}
          {uploadComplete && !generatedLink && (
            <div className="p-4 bg-gradient-to-br from-amber-500/20 to-black/80 border-2 border-amber-500/50 rounded-xl space-y-3 text-center">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/30 text-amber-300 text-[10px] font-bold">
                  Step 3 Ready
                </span>
                <h4 className="text-sm font-black text-white">
                  Your video is ready in {uploadStoreEngine === 'server' ? 'Built-In Server Store' : 'Firebase'}!
                </h4>
                <p className="text-xs text-zinc-300 max-w-md mx-auto">
                  Click below to generate your official HTTP 206 streaming link and insert it into your song form.
                </p>
              </div>

              <button
                type="button"
                disabled={isGenerating}
                onClick={handleChooseGenerateLink}
                className="px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-black font-black text-sm rounded-xl shadow-xl transition transform hover:scale-[1.02] active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-black" />
                    <span>Generating Link...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 text-black fill-black" />
                    <span>⚡ Generate Streaming Link</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* GENERATED LINK RESULTS & ACTIONS */}
          {generatedLink && (
            <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-950/40 via-black/80 to-amber-950/20 border border-emerald-500/50 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Permanent Streaming Link Ready:</span>
                </span>
                <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/20 px-2 py-0.5 rounded">
                  HTTP 206 Byte-Range Enabled
                </span>
              </div>

              <div className="p-3 bg-black/80 rounded-xl text-xs font-mono text-amber-200 break-all border border-amber-500/30 select-all shadow-inner">
                {generatedLink}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
                <span className="text-[11px] text-zinc-400">
                  Ready for instant streaming across desktop, mobile & smart TVs.
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(generatedLink)}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-zinc-200 text-xs rounded-lg flex items-center gap-1.5 transition"
                  >
                    {hasCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{hasCopied ? 'Copied!' : 'Copy Link'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewUrl(generatedLink)}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-zinc-200 text-xs rounded-lg flex items-center gap-1.5 transition"
                  >
                    <Play className="w-3.5 h-3.5 text-amber-400" />
                    <span>Test Play</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleApplyToForm(generatedLink)}
                    className="px-4 py-1.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-black text-xs font-black rounded-lg flex items-center gap-1.5 shadow-lg transition"
                  >
                    {hasApplied ? <Check className="w-3.5 h-3.5 text-black" /> : <Zap className="w-3.5 h-3.5 text-black" />}
                    <span>{hasApplied ? 'Applied to Form!' : '⚡ Insert Link into Form'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ALTERNATIVE CLOUD STORES (GOOGLE DRIVE, MEGA, DROPBOX, ARCHIVE.ORG, YOUTUBE) */}
      {activeTab === 'cloud_stores' && (
        <div className="space-y-4">
          <div className="p-3.5 bg-emerald-950/30 border border-emerald-500/30 rounded-xl space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>5 Free Video Stores That Are Much Easier Than Firebase</span>
            </div>
            <p className="text-[11px] text-zinc-300 leading-relaxed">
              You can upload your sacred track to any of the free cloud stores below, copy its share link, and paste it into the converter box. Our player automatically converts Google Drive, MEGA.nz, Dropbox, Internet Archive, and YouTube links into playable HD streams!
            </p>
          </div>

          {/* 5 Alternative Cloud Stores Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {ALTERNATIVE_STORES.map((store) => (
              <div
                key={store.name}
                className="p-3 bg-black/50 border border-white/10 hover:border-emerald-500/40 rounded-xl flex flex-col justify-between gap-2 transition"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold text-white">{store.name}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[9px] font-semibold">
                      {store.badge}
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400 leading-relaxed">{store.desc}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                  <a
                    href={store.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[10px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
                  >
                    <span>Open {store.name}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setExternalShareUrl(store.sample)}
                    className="text-[10px] text-zinc-400 hover:text-white underline"
                  >
                    Try Sample Link
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Universal Cloud Share Link Converter */}
          <div className="p-4 bg-black/60 border border-emerald-500/40 rounded-xl space-y-3">
            <label className="text-xs font-bold text-white block">
              Paste Your Share Link from Google Drive, MEGA, Dropbox, Archive.org, or YouTube:
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={externalShareUrl}
                onChange={(e) => setExternalShareUrl(e.target.value)}
                placeholder="Paste https://drive.google.com/file/d/... or https://mega.nz/file/... or https://dropbox.com/..."
                className="flex-1 bg-black/80 border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
              />
              {externalShareUrl && (
                <button
                  type="button"
                  onClick={() => setExternalShareUrl('')}
                  className="px-3 py-2 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white text-xs rounded-xl transition"
                >
                  Clear
                </button>
              )}
            </div>

            {convertedCloudInfo && convertedCloudInfo.streamUrl && (
              <div className="p-3.5 bg-emerald-950/30 border border-emerald-500/40 rounded-xl space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>Detected Store: {convertedCloudInfo.providerName}</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-mono">
                    {convertedCloudInfo.isEmbed ? 'HD Embed Player Ready' : 'Direct HTML5 Stream Ready'}
                  </span>
                </div>

                <p className="text-[11px] text-zinc-300">{convertedCloudInfo.notes}</p>

                <div className="p-2.5 bg-black/80 rounded-lg text-xs font-mono text-amber-200 break-all border border-white/10 select-all">
                  {convertedCloudInfo.streamUrl}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCopyLink(convertedCloudInfo.streamUrl)}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-zinc-200 text-xs rounded-lg flex items-center gap-1.5 transition"
                  >
                    {hasCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{hasCopied ? 'Copied!' : 'Copy Stream Link'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPreviewUrl(convertedCloudInfo.streamUrl)}
                    className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-zinc-200 text-xs rounded-lg flex items-center gap-1.5 transition"
                  >
                    <Play className="w-3.5 h-3.5 text-amber-400" />
                    <span>Test Stream</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleApplyToForm(convertedCloudInfo.streamUrl)}
                    className="px-4 py-1.5 bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-black text-xs font-black rounded-lg flex items-center gap-1.5 shadow-lg transition"
                  >
                    <Zap className="w-3.5 h-3.5 text-black" />
                    <span>⚡ Use This {convertedCloudInfo.providerName.split(' ')[0]} Link</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: BROWSE EXISTING STORED FILES (BUILT-IN SERVER & FIREBASE) */}
      {activeTab === 'browse' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-300">
              Uploaded Videos in Built-In Server Store & Firebase Storage:
            </span>
            <button
              type="button"
              disabled={isLoadingBucket}
              onClick={loadBucketFiles}
              className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-zinc-300 text-[11px] rounded-lg flex items-center gap-1 transition"
            >
              <RefreshCw className={`w-3 h-3 ${isLoadingBucket ? 'animate-spin' : ''}`} />
              <span>Refresh List</span>
            </button>
          </div>

          {isLoadingBucket ? (
            <div className="py-8 text-center text-xs text-zinc-400 flex items-center justify-center gap-2">
              <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
              <span>Scanning Built-In Server Store & Firebase Storage...</span>
            </div>
          ) : bucketFiles.length === 0 ? (
            <div className="py-8 text-center space-y-2 bg-black/20 rounded-2xl border border-white/5">
              <HardDrive className="w-8 h-8 mx-auto text-zinc-600" />
              <p className="text-xs text-zinc-400">No video files uploaded yet.</p>
              <button
                type="button"
                onClick={() => setActiveTab('upload')}
                className="text-xs text-emerald-400 hover:underline font-bold"
              >
                Upload a video to Built-In Server Store now →
              </button>
            </div>
          ) : (
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {bucketFiles.map((file, idx) => (
                <div
                  key={`${file.storagePath}_${idx}`}
                  className="p-3 bg-black/50 border border-white/10 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 hover:border-amber-500/40 transition"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate flex items-center gap-1.5">
                      <Music className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      <span className="truncate">{file.name}</span>
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        file.provider === 'server'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-amber-500/20 text-amber-300'
                      }`}>
                        {file.provider === 'server' ? 'Server Store' : 'Firebase'}
                      </span>
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {formatFileSize(file.size)} {file.timeCreated ? `• ${new Date(file.timeCreated).toLocaleDateString()}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(file.downloadUrl);
                        setCopiedFileIndex(idx);
                        setTimeout(() => setCopiedFileIndex(null), 2000);
                      }}
                      className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-zinc-300 text-xs rounded-lg flex items-center gap-1 transition"
                    >
                      {copiedFileIndex === idx ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedFileIndex === idx ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewUrl(file.downloadUrl)}
                      className="px-2.5 py-1 bg-white/10 hover:bg-white/20 text-zinc-300 text-xs rounded-lg flex items-center gap-1 transition"
                    >
                      <Play className="w-3 h-3 text-amber-400" />
                      <span>Test</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectLink(file.downloadUrl)}
                      className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-lg transition"
                    >
                      Choose & Use Link
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: DIRECT FILENAME MATCH */}
      {activeTab === 'direct' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-semibold text-zinc-200 block">
              Enter song or hymn filename to generate an instant stream URL:
            </label>

            <div className="flex gap-2">
              <input
                type="text"
                value={directName}
                onChange={(e) => setDirectName(e.target.value)}
                placeholder="e.g. tumutendereze_kwetu_pazuri.mp4"
                className="flex-1 bg-black/60 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-amber-500 font-mono"
              />
              <button
                type="button"
                onClick={() => setDirectName(`tumutendereze_sda_anthem_${Date.now()}.mp4`)}
                className="px-3 py-2 bg-white/5 hover:bg-white/10 text-zinc-300 text-xs rounded-xl transition shrink-0"
              >
                Random ID
              </button>
            </div>

            {/* Presets */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] text-zinc-500 font-semibold mr-1">Presets:</span>
              {PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDirectName(preset)}
                  className="px-2 py-0.5 rounded-md bg-white/5 hover:bg-amber-500/20 hover:text-amber-300 border border-white/10 text-[10px] text-zinc-400 transition"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          {directLink && (
            <div className="p-3.5 rounded-xl bg-black/60 border border-amber-500/30 space-y-2.5">
              <div className="text-xs font-bold text-amber-400">
                Generated Stream Link ({uploadStoreEngine === 'server' ? 'Built-In Server Store' : 'Firebase Storage'}):
              </div>
              <div className="p-2.5 bg-black rounded-lg text-xs font-mono text-amber-200 break-all border border-white/10 select-all">
                {directLink}
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleCopyLink(directLink)}
                  className="px-3 py-1 bg-white/10 hover:bg-white/20 text-zinc-200 text-xs rounded-lg flex items-center gap-1 transition"
                >
                  {hasCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{hasCopied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewUrl(directLink)}
                  className="px-3 py-1 bg-white/10 hover:bg-white/20 text-zinc-200 text-xs rounded-lg flex items-center gap-1 transition"
                >
                  <Play className="w-3.5 h-3.5 text-amber-400" />
                  <span>Test</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleApplyToForm(directLink)}
                  className="px-3.5 py-1 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-lg transition"
                >
                  Insert Link into Form
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Embedded Live Video Preview Test Modal (Supports both native MP4 and Google Drive / MEGA / YouTube embeds) */}
      {previewUrl && (
        <div className="p-3.5 rounded-xl bg-black/95 border border-amber-500/40 space-y-2 shadow-2xl">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-emerald-400 flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5 text-emerald-400" />
              <span>Live Stream Playback Test:</span>
            </span>
            <button
              type="button"
              onClick={() => setPreviewUrl(null)}
              className="text-zinc-400 hover:text-white p-1 rounded hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="aspect-video w-full rounded-xl overflow-hidden bg-black flex items-center justify-center border border-white/10">
            {previewIsEmbed && previewEmbedSrc ? (
              <iframe
                src={previewEmbedSrc}
                title="Stream Preview"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            ) : (
              <video
                src={previewUrl}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain"
              />
            )}
          </div>
          <div className="flex items-center justify-between text-[10px] text-zinc-400">
            <span className="truncate max-w-sm font-mono text-zinc-500">{previewUrl}</span>
            <button
              type="button"
              onClick={() => {
                onSelectLink(previewUrl);
                setPreviewUrl(null);
              }}
              className="text-amber-400 hover:text-amber-300 hover:underline font-bold text-xs"
            >
              Confirm & Use This Streaming Link →
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
