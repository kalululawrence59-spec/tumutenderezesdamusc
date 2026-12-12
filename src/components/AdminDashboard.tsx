import React, { useState, useEffect } from 'react';
import { 
  ShieldCheck, 
  Upload, 
  Users, 
  Film, 
  Plus, 
  Trash2, 
  Star, 
  Play, 
  Check, 
  AlertTriangle, 
  Sparkles, 
  Search, 
  Eye, 
  UserCheck, 
  UserX, 
  RefreshCw,
  Video,
  Database,
  FileVideo,
  HardDrive,
  Link2,
  X,
  Megaphone,
  DollarSign,
  ExternalLink,
  Zap,
  Image as ImageIcon,
  Layers,
  Save,
  Download,
  FileEdit,
  Pause,
  WifiOff,
  RotateCcw,
  Copy,
  Music,
  BookOpen,
  FolderOpen,
  Youtube,
  Globe,
  Smartphone
} from 'lucide-react';
import { sdaChoirHero, sdaHymnalCover } from '../assets/mediaAssets';
import { ArtworkImage } from './ArtworkImage';
import { 
  collection, 
  getDocs, 
  doc, 
  updateDoc, 
  deleteDoc, 
  setDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import {
  db,
  executeFirestoreWrite,
  isFirestoreWriteQuotaExhausted,
  markFirestoreWriteQuotaExhausted
} from '../firebase/config';
import { useAuth, BOOTSTRAP_ADMIN_EMAIL } from '../context/AuthContext';
import { useMovies } from '../context/MovieContext';
import { Movie, UserProfile, GenreType } from '../types';
import { DatabaseExplorer } from './DatabaseExplorer';
import { AdminAdsTab } from './AdminAdsTab';
import { FirebaseLinkGenerator } from './FirebaseLinkGenerator';
import { 
  storeLocalVideo, 
  uploadMediaToFirebaseStorage,
  uploadCoverImageToFirebaseStorage,
  isFirebaseStorageUnavailableError,
  uploadDeviceImage,
  uploadToBuiltInServer,
  isUniversalEmbedUrl,
  normalizeVideoUrl,
  checkServerUploadStatus,
  uploadAndGenerateFirebaseLink,
  ResumableUploadController,
  UploadProgressInfo,
  UploadSessionState,
  subscribeToPersistentUploads,
  sanitizeUploadFileName,
  registerLocalVideoBlob,
  isSupportedAudioFile,
  isSupportedImageFile,
  isAudioMediaUrl,
  isYouTubeUrl,
  extractYouTubeVideoId,
  getYouTubeThumbnail,
  fetchYouTubeInfo,
  YouTubeInfo
} from '../services/videoStorage';

interface AdminDashboardProps {
  initialTab?: 'content' | 'users' | 'analytics' | 'database' | 'ads';
  initialGenre?: GenreType;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ initialTab = 'content', initialGenre }) => {
  const { isAdmin, currentUser, signInWithGoogle } = useAuth();
  const verifiedAdmin = isAdmin && Boolean(currentUser);
  const {
    movies,
    allMovies,
    draftMovies,
    addMovie,
    deleteMovie,
    deleteAllMovies,
    updateMovie,
    publishDraftMovie,
    downloadMovie,
    openPlayer,
    startBackgroundMovieUpload,
    startBackgroundStreamUpdate,
    startBackgroundImageUpload,
    websiteBackgroundUrl,
    websiteBackgroundOpacity,
    setWebsiteBackground,
    clearWebsiteBackground
  } = useMovies();
  const [confirmDeleteAll, setConfirmDeleteAll] = useState<boolean>(false);
  const [editingDraftId, setEditingDraftId] = useState<string | null>(null);
  const [keepImageInBackground, setKeepImageInBackground] = useState<boolean>(false);
  const [isUploadingPoster, setIsUploadingPoster] = useState<boolean>(false);
  const [posterUploadProgress, setPosterUploadProgress] = useState<number>(0);
  const [isUploadingBackdrop, setIsUploadingBackdrop] = useState<boolean>(false);
  const [backdropUploadProgress, setBackdropUploadProgress] = useState<number>(0);
  const [isUploadingWebsiteBg, setIsUploadingWebsiteBg] = useState<boolean>(false);
  const [lastPublishedTrack, setLastPublishedTrack] = useState<Movie | null>(null);

  const [activeTab, setActiveTab] = useState<'content' | 'users' | 'analytics' | 'database' | 'ads'>(initialTab);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (initialGenre) {
      setFormGenre(initialGenre);
    }
  }, [initialGenre]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [loadingUsers, setLoadingUsers] = useState<boolean>(false);
  const [userSearch, setUserSearch] = useState<string>('');

  // Movie Upload Form State
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [videoInputMode, setVideoInputMode] = useState<'youtube' | 'file'>('file');
  const [youtubeInput, setYoutubeInput] = useState<string>('');
  const [isFetchingYoutube, setIsFetchingYoutube] = useState<boolean>(false);
  const [youtubePreview, setYoutubePreview] = useState<YouTubeInfo | null>(null);
  const [showDomainModal, setShowDomainModal] = useState<boolean>(false);
  const [domainCopied, setDomainCopied] = useState<boolean>(false);
  const [showLinkTester, setShowLinkTester] = useState<boolean>(false);
  const [showFirebaseGenerator, setShowFirebaseGenerator] = useState<boolean>(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sourceFileName, setSourceFileName] = useState<string>('');
  const [uploadDestination, setUploadDestination] = useState<'server' | 'firebase' | 'local'>('firebase');
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadedStoragePath, setUploadedStoragePath] = useState<string>('');
  const [uploadedMimeType, setUploadedMimeType] = useState<string>('');
  const [uploadedFileSize, setUploadedFileSize] = useState<number>(0);
  const [posterStoragePath, setPosterStoragePath] = useState<string>('');

  // Resumable Direct File Upload -> Finish Upload First -> Generate Link State
  const [isFileUploading, setIsFileUploading] = useState<boolean>(false);
  const [fileUploadComplete, setFileUploadComplete] = useState<boolean>(false);
  const [fileBytesUploaded, setFileBytesUploaded] = useState<number>(0);
  const [fileUploadSpeed, setFileUploadSpeed] = useState<number>(0);
  const [fileTimeRemaining, setFileTimeRemaining] = useState<number>(0);
  const [fileUploadState, setFileUploadState] = useState<UploadSessionState>('uploading');
  const [fileStatusMsg, setFileStatusMsg] = useState<string>('');
  const [fileDetectedResumeBytes, setFileDetectedResumeBytes] = useState<number>(0);
  const [fileUploadController, setFileUploadController] = useState<ResumableUploadController | null>(null);
  const [fileReadyStreamUrl, setFileReadyStreamUrl] = useState<string>('');
  const [fileLinkGenerated, setFileLinkGenerated] = useState<boolean>(false);
  const [fileLinkCopied, setFileLinkCopied] = useState<boolean>(false);

  const [formTitle, setFormTitle] = useState('');
  const [formArtistOrChoir, setFormArtistOrChoir] = useState('');
  const [formAlbum, setFormAlbum] = useState('');
  const [formHymnNumber, setFormHymnNumber] = useState('');
  const [formLyrics, setFormLyrics] = useState('');
  const [formMediaType, setFormMediaType] = useState<'video' | 'audio'>('video');
  const [formIsSabbathSpecial, setFormIsSabbathSpecial] = useState<boolean>(false);
  const [formGenre, setFormGenre] = useState<GenreType>(initialGenre || 'Choirs & Choral');
  const [formUploadDate, setFormUploadDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [formDescription, setFormDescription] = useState('');
  const [formYear, setFormYear] = useState<number>(new Date().getFullYear());
  const [formDuration, setFormDuration] = useState<number>(5);
  const [formMaturity, setFormMaturity] = useState('All Ages');
  const [formRating, setFormRating] = useState<number>(9.5);
  const [formPosterUrl, setFormPosterUrl] = useState('');
  const [formBackdropUrl, setFormBackdropUrl] = useState('');
  const [formVideoUrl, setFormVideoUrl] = useState('');
  const [formTrailerUrl, setFormTrailerUrl] = useState('');
  const [formCast, setFormCast] = useState('');
  const [formDirector, setFormDirector] = useState('');
  const [formIsFeatured, setFormIsFeatured] = useState<boolean>(false);

  const isSermonForm = formGenre === 'Sermons';

  // Listen for "Generate / Attach Link" clicked from the Top-of-Device Persistent Upload Bar
  useEffect(() => {
    const onAttachUploadedLink = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.streamUrl) {
        setFormVideoUrl(detail.streamUrl);
        if (!formTrailerUrl.trim()) {
          setFormTrailerUrl(detail.streamUrl);
        }
        if (!formTitle.trim() && detail.title) {
          setFormTitle(detail.title);
        }
        if (detail.fileName) {
          setSourceFileName(detail.fileName);
        }
        setFileReadyStreamUrl(detail.streamUrl);
        setFileUploadComplete(true);
        setFileLinkGenerated(true);
        setUploadProgress(100);
        setUploadSuccess(
          'Direct stream attached from your background upload! Click "Publish Track" or "Save as Draft" below.'
        );
      }
    };
    window.addEventListener('kazinga-apply-uploaded-link', onAttachUploadedLink);
    return () => window.removeEventListener('kazinga-apply-uploaded-link', onAttachUploadedLink);
  }, [formTitle, formTrailerUrl]);

  // Automatically sync with active Top-of-Device background upload if page was refreshed or user switched tabs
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

      if (!selectedFile && (activeOrLatest.state !== 'completed' || !formVideoUrl)) {
        setSourceFileName(activeOrLatest.fileName);
        if (!formTitle.trim() && activeOrLatest.title) {
          setFormTitle(activeOrLatest.title);
        }
        setUploadProgress(activeOrLatest.percent);
        setFileBytesUploaded(activeOrLatest.bytesTransferred);
        setFileUploadSpeed(activeOrLatest.speedMBps);
        setFileTimeRemaining(activeOrLatest.timeRemainingSec);
        setFileUploadState(activeOrLatest.state);
        if (activeOrLatest.statusMessage) setFileStatusMsg(activeOrLatest.statusMessage);
        setIsFileUploading(
          activeOrLatest.state === 'uploading' ||
            activeOrLatest.state === 'resumed' ||
            activeOrLatest.state === 'waiting_network' ||
            activeOrLatest.state === 'paused'
        );
        if (activeOrLatest.state === 'completed' && activeOrLatest.streamUrl) {
          setFileUploadComplete(true);
          setFileReadyStreamUrl(activeOrLatest.streamUrl);
        }
      }
    });
    return () => unsub();
  }, [selectedFile, formTitle, formVideoUrl]);

  // Edit Movie Stream Modal State
  const [editingMovie, setEditingMovie] = useState<Movie | null>(null);
  const [editStreamUrl, setEditStreamUrl] = useState<string>('');
  const [editUploadFile, setEditUploadFile] = useState<File | null>(null);
  const [editUploadProgress, setEditUploadProgress] = useState<number>(0);
  const [editIsSaving, setEditIsSaving] = useState<boolean>(false);
  const [editMsg, setEditMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showEditFirebaseGen, setShowEditFirebaseGen] = useState<boolean>(false);

  const startEditingStream = (movie: Movie) => {
    setEditingMovie(movie);
    setEditStreamUrl(movie.videoUrl || '');
    setEditUploadFile(null);
    setEditUploadProgress(0);
    setEditMsg(null);
    setShowEditFirebaseGen(false);
  };

  const handleSaveStreamEdit = async () => {
    if (!verifiedAdmin || !currentUser) {
      setEditMsg({ type: 'error', text: 'Unauthorized: Only verified administrators signed in with Google can modify streams.' });
      return;
    }
    if (!editingMovie) return;
    setEditIsSaving(true);
    setEditMsg(null);

    try {
      let finalUrl = editStreamUrl.trim();

      // If user selected a file to upload, run it in the background so they don't have to wait on this modal
      if (editUploadFile) {
        startBackgroundStreamUpdate(editingMovie.id, editingMovie.title, editUploadFile);
        setEditMsg({
          type: 'success',
          text: `"${editUploadFile.name}" is now uploading in the background! You can close this window and continue browsing.`
        });
        setTimeout(() => {
          setEditingMovie(null);
        }, 1200);
        return;
      }

      if (!finalUrl) {
        setEditMsg({ type: 'error', text: 'Please enter a valid video stream URL or choose a file.' });
        setEditIsSaving(false);
        return;
      }

      const isYt = isYouTubeUrl(finalUrl);
      const updates: Partial<Movie> = {
        videoUrl: finalUrl,
        audioUrl: finalUrl,
        trailerUrl: finalUrl
      };
      if (isYt && (!editingMovie.posterUrl || editingMovie.posterUrl.includes('logo.png'))) {
        updates.posterUrl = getYouTubeThumbnail(finalUrl, 'hq');
        updates.backdropUrl = getYouTubeThumbnail(finalUrl, 'maxres') || updates.posterUrl;
      }
      await updateMovie(editingMovie.id, updates);

      setEditMsg({ type: 'success', text: `Stream updated successfully! Users will stream from: ${finalUrl.substring(0, 60)}...` });
      setTimeout(() => {
        setEditingMovie(null);
      }, 1400);
    } catch (err: any) {
      setEditMsg({ type: 'error', text: err?.message || 'Failed to update video stream.' });
    } finally {
      setEditIsSaving(false);
    }
  };

  // Device Image Upload Handlers (Uploads directly to Firebase Storage or Verified Admin App Server)
  const handlePosterFileSelect = async (file: File) => {
    setUploadError(null);
    if (!verifiedAdmin || !currentUser) {
      setUploadError('Forbidden: Only verified administrators signed in with Google can upload cover artwork.');
      return;
    }
    if (!isSupportedImageFile(file) && !file.type.startsWith('image/')) {
      setUploadError('Unsupported cover image format. Please choose a JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    setIsUploadingPoster(true);
    setPosterUploadProgress(5);
    try {
      let uploadedUrl = '';
      let storagePath = '';
      let usedServerFallback = false;
      try {
        const res = await uploadCoverImageToFirebaseStorage(file, (pct) => setPosterUploadProgress(pct));
        uploadedUrl = res.imageUrl;
        storagePath = res.storagePath;
      } catch (fbErr: any) {
        if (!isFirebaseStorageUnavailableError(fbErr)) throw fbErr;
        usedServerFallback = true;
        const res = await uploadDeviceImage(file, (pct) => setPosterUploadProgress(pct));
        uploadedUrl = res.imageUrl;
        storagePath = res.storagePath || '';
      }
      setFormPosterUrl(uploadedUrl);
      if (storagePath) setPosterStoragePath(storagePath);
      if (!formBackdropUrl.trim()) {
        setFormBackdropUrl(uploadedUrl);
      }
      if (keepImageInBackground && uploadedUrl) {
        await setWebsiteBackground(uploadedUrl);
      }
      setUploadSuccess(
        keepImageInBackground
          ? 'Album cover uploaded and applied to Artwork & Website Background!'
          : usedServerFallback
            ? 'Album cover saved to Verified Cloud & App Server Storage.'
            : 'Album cover uploaded to Permanent Firebase Cloud Storage!'
      );
    } catch (err: any) {
      setUploadError(err?.message || 'Could not upload album cover from device.');
    } finally {
      setIsUploadingPoster(false);
    }
  };

  const handleBackdropFileSelect = async (file: File) => {
    setUploadError(null);
    if (!verifiedAdmin || !currentUser) {
      setUploadError('Forbidden: Only verified administrators signed in with Google can upload backdrop artwork.');
      return;
    }
    if (!isSupportedImageFile(file) && !file.type.startsWith('image/')) {
      setUploadError('Unsupported backdrop image format. Please choose a JPG, JPEG, PNG, or WEBP image.');
      return;
    }
    setIsUploadingBackdrop(true);
    setBackdropUploadProgress(5);
    try {
      let uploadedUrl = '';
      let usedServerFallback = false;
      try {
        const res = await uploadCoverImageToFirebaseStorage(file, (pct) => setBackdropUploadProgress(pct));
        uploadedUrl = res.imageUrl;
      } catch (fbErr: any) {
        if (!isFirebaseStorageUnavailableError(fbErr)) throw fbErr;
        usedServerFallback = true;
        const res = await uploadDeviceImage(file, (pct) => setBackdropUploadProgress(pct));
        uploadedUrl = res.imageUrl;
      }
      setFormBackdropUrl(uploadedUrl);
      if (!formPosterUrl.trim()) {
        setFormPosterUrl(uploadedUrl);
      }
      if (keepImageInBackground && uploadedUrl) {
        await setWebsiteBackground(uploadedUrl);
      }
      setUploadSuccess(
        usedServerFallback
          ? 'Backdrop image saved to Verified Cloud & App Server Storage!'
          : 'Backdrop image uploaded to Permanent Firebase Cloud Storage!'
      );
    } catch (err: any) {
      setUploadError(err?.message || 'Could not upload backdrop image from device.');
    } finally {
      setIsUploadingBackdrop(false);
    }
  };

  const handleWebsiteBgFileSelect = async (file: File) => {
    if (!verifiedAdmin || !currentUser) {
      setUploadError('Forbidden: Only verified administrators signed in with Google can update the website background.');
      return;
    }
    setIsUploadingWebsiteBg(true);
    try {
      await startBackgroundImageUpload(
        file,
        `Website Background: ${file.name}`,
        undefined,
        true
      );
      setUploadSuccess('Your image has been uploaded from your device and is now staying in the Website Background!');
    } catch (_) {
      setUploadError('Could not upload website background image.');
    } finally {
      setIsUploadingWebsiteBg(false);
    }
  };

  const formatFileMB = (bytes?: number) => {
    if (!bytes) return '0 MB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const handleFileSelect = async (file: File) => {
    setUploadError(null);
    setUploadSuccess(null);
    setLastPublishedTrack(null);
    if (!verifiedAdmin || !currentUser) {
      setUploadError('Forbidden: Only verified administrators signed in with Google can upload media.');
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const isAudio = isSupportedAudioFile(file);
    const isVideo = ['mp4', 'webm', 'mov', 'mkv', 'ogg'].includes(ext) || file.type.startsWith('video/');

    if (!isAudio && !isVideo) {
      setUploadError('Unsupported format. Please select an MP3, WAV, M4A, AAC audio file or MP4/WebM video file.');
      return;
    }

    setSelectedFile(file);
    setSourceFileName(file.name);
    setUploadedFileSize(file.size);
    setUploadedMimeType(file.type || (isAudio ? 'audio/mpeg' : 'video/mp4'));
    setUploadedStoragePath('');
    setIsFileUploading(false);
    setFileUploadComplete(false);
    setFileBytesUploaded(0);
    setFileUploadSpeed(0);
    setFileTimeRemaining(0);
    setFileDetectedResumeBytes(0);
    setUploadProgress(0);
    setFileStatusMsg('');
    setFormMediaType(isAudio ? 'audio' : 'video');
    setFormVideoUrl('');
    setFileReadyStreamUrl('');
    setFileLinkGenerated(false);

    // 1. Register local in-memory blob URL + IndexedDB cache for instant local playback
    const cleanName = sanitizeUploadFileName(file.name);
    try {
      const localBlobUrl = URL.createObjectURL(file);
      registerLocalVideoBlob(cleanName, localBlobUrl);
      registerLocalVideoBlob(file.name, localBlobUrl);
      storeLocalVideo(cleanName, file).catch(() => {});
    } catch (_) {}

    // 2. Auto-suggest title & performing choir/artist from filename if empty
    const rawClean = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim();

    if (rawClean.includes(' - ')) {
      const parts = rawClean.split(' - ');
      if (!formArtistOrChoir.trim()) {
        const artist = parts[0].trim().replace(/\b\w/g, (c) => c.toUpperCase());
        setFormArtistOrChoir(artist);
        if (!formCast.trim()) setFormCast(artist);
      }
      if (!formTitle.trim()) {
        setFormTitle(parts.slice(1).join(' - ').trim().replace(/\b\w/g, (c) => c.toUpperCase()));
      }
    } else if (!formTitle.trim()) {
      setFormTitle(rawClean.replace(/\b\w/g, (c) => c.toUpperCase()));
    }

    // 3. Probe media duration cleanly
    try {
      const probeUrl = URL.createObjectURL(file);
      const probe = isAudio ? new Audio() : document.createElement('video');
      probe.preload = 'metadata';
      probe.src = probeUrl;
      probe.onloadedmetadata = () => {
        if (probe.duration && isFinite(probe.duration) && !isNaN(probe.duration)) {
          const mins = Math.max(1, Math.round(probe.duration / 60));
          setFormDuration(mins);
        }
        URL.revokeObjectURL(probeUrl);
      };
    } catch (_) {}

    // 4. Check partial server resume only if server destination is chosen
    if (uploadDestination === 'server') {
      const status = await checkServerUploadStatus(file.name, file.size);
      if (status.exists && status.uploadedBytes > 0 && status.uploadedBytes < file.size) {
        setFileDetectedResumeBytes(status.uploadedBytes);
        setFileBytesUploaded(status.uploadedBytes);
        setUploadProgress(Math.round((status.uploadedBytes / file.size) * 100));
      }
    }
  };

  /**
   * Fetch Song Title, Choir, Thumbnail, and Embed details directly from YouTube link
   */
  const handleFetchYouTube = async (urlToFetch?: string) => {
    const targetUrl = (urlToFetch || youtubeInput).trim();
    if (!targetUrl) {
      setUploadError('Please paste a YouTube link (e.g. https://www.youtube.com/watch?v=... or https://youtu.be/...)');
      return;
    }

    setIsFetchingYoutube(true);
    setUploadError(null);
    try {
      const info = await fetchYouTubeInfo(targetUrl);
      setYoutubePreview(info);
      setFormVideoUrl(targetUrl);
      setFormTrailerUrl(targetUrl);
      setFormTitle(info.title);
      setFormArtistOrChoir(info.author);
      setFormCast(info.author);
      setFormPosterUrl(info.maxResThumbnail || info.thumbnailUrl);
      setFormBackdropUrl(info.maxResThumbnail || info.thumbnailUrl);
      setUploadSuccess(`YouTube track "${info.title}" loaded! Select Video or Audio and click Publish.`);
    } catch (err: any) {
      setUploadError(err?.message || 'Could not fetch YouTube info. Please ensure the link is valid.');
    } finally {
      setIsFetchingYoutube(false);
    }
  };

  const handlePasteClipboard = async () => {
    try {
      if (navigator?.clipboard?.readText) {
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) {
          const trimmed = text.trim();
          setYoutubeInput(trimmed);
          setFormVideoUrl(trimmed);
          handleFetchYouTube(trimmed);
        }
      }
    } catch (_) {}
  };

  const loadSampleYouTubeSong = (sampleUrl: string) => {
    setYoutubeInput(sampleUrl);
    setFormVideoUrl(sampleUrl);
    handleFetchYouTube(sampleUrl);
  };

  // Step 1 in Local File Mode: Finish High-Speed Resumable Upload First (with auto-resume on network disconnect)
  const handleStartResumableFileUpload = async (forceRestartFromZero: boolean = false) => {
    if (!selectedFile) return;
    if (!verifiedAdmin || !currentUser) {
      setUploadError('Forbidden: Only verified administrators signed in with Google can upload media.');
      return;
    }

    setIsFileUploading(true);
    setUploadError(null);
    setFileUploadComplete(false);
    setFileLinkGenerated(false);
    if (forceRestartFromZero) {
      setUploadProgress(0);
      setFileBytesUploaded(0);
      setFileDetectedResumeBytes(0);
    }

    try {
      const onProg = (prog: UploadProgressInfo) => {
        setUploadProgress(prog.percent);
        setFileBytesUploaded(prog.bytesTransferred);
        setFileUploadSpeed(prog.speedMBps);
        setFileTimeRemaining(prog.timeRemainingSec);
        if (prog.state) setFileUploadState(prog.state);
        if (prog.statusMessage) setFileStatusMsg(prog.statusMessage);
      };

      if (uploadDestination === 'server') {
        const res = await uploadToBuiltInServer(
          selectedFile,
          selectedFile.name,
          onProg,
          (ctrl) => setFileUploadController(ctrl),
          forceRestartFromZero
        );
        setFileReadyStreamUrl(res.downloadUrl);
        setFormVideoUrl(res.downloadUrl);
        setUploadedStoragePath(res.storagePath);
        setFileUploadComplete(true);
        setUploadProgress(100);
        setFileBytesUploaded(selectedFile.size);
        setFileDetectedResumeBytes(0);
        setFileUploadState('completed');
        setFileStatusMsg(
          res.storagePath.startsWith('cloud://')
            ? 'Uploaded 100% to Permanent Cloud Backup! Ready to Publish.'
            : 'Uploaded 100% to Temporary App Server (active on running server). Ready to Publish.'
        );
      } else if (uploadDestination === 'firebase') {
        const targetTrackKey = editingDraftId || `track_${Date.now().toString(36)}`;
        try {
          const fbRes = await uploadMediaToFirebaseStorage(
            selectedFile,
            targetTrackKey,
            onProg,
            (ctrl) => setFileUploadController(ctrl)
          );
          setFileReadyStreamUrl(fbRes.downloadUrl);
          setFormVideoUrl(fbRes.downloadUrl);
          setUploadedStoragePath(fbRes.storagePath);
          setUploadedMimeType(fbRes.mimeType);
          setUploadedFileSize(fbRes.fileSize);
          setSourceFileName(fbRes.fileName);
          setFileUploadComplete(true);
          setUploadProgress(100);
          setFileBytesUploaded(selectedFile.size);
          setFileDetectedResumeBytes(0);
          setFileUploadState('completed');
          setFileStatusMsg('Uploaded 100% to Firebase Storage! Ready to Publish.');
        } catch (fbErr: any) {
          if (!isFirebaseStorageUnavailableError(fbErr)) throw fbErr;
          setFileStatusMsg('Firebase Storage bucket unavailable — streaming via Built-In App Server...');
          const srvRes = await uploadToBuiltInServer(
            selectedFile,
            selectedFile.name,
            onProg,
            (ctrl) => setFileUploadController(ctrl),
            forceRestartFromZero
          );
          setFileReadyStreamUrl(srvRes.downloadUrl);
          setFormVideoUrl(srvRes.downloadUrl);
          setUploadedStoragePath(srvRes.storagePath);
          setSourceFileName(srvRes.fileName);
          setFileUploadComplete(true);
          setUploadProgress(100);
          setFileBytesUploaded(selectedFile.size);
          setFileDetectedResumeBytes(0);
          setFileUploadState('completed');
          setFileStatusMsg(
            srvRes.storagePath.startsWith('cloud://')
              ? 'Uploaded 100% to Permanent Cloud Backup! Ready to Publish.'
              : 'Uploaded 100% to Temporary App Server (active on running server). Ready to Publish.'
          );
        }
      } else {
        await storeLocalVideo(selectedFile.name, selectedFile);
        const localUrl = URL.createObjectURL(selectedFile);
        setFileReadyStreamUrl(localUrl);
        setFormVideoUrl(localUrl);
        setFileUploadComplete(true);
        setUploadProgress(100);
        setFileBytesUploaded(selectedFile.size);
        setFileUploadState('completed');
      }
    } catch (err: any) {
      setUploadError(err?.message || 'File upload failed. Check your connection and try again.');
      if (uploadDestination === 'server') {
        const st = await checkServerUploadStatus(selectedFile.name, selectedFile.size);
        if (st.exists && st.uploadedBytes > 0 && st.uploadedBytes < selectedFile.size) {
          setFileDetectedResumeBytes(st.uploadedBytes);
          setFileBytesUploaded(st.uploadedBytes);
          setUploadProgress(Math.round((st.uploadedBytes / selectedFile.size) * 100));
        }
      }
    } finally {
      setIsFileUploading(false);
      setFileUploadController(null);
    }
  };

  // Step 2 in Local File Mode: Generate Streaming Link (after upload is 100% finished)
  const handleGenerateLinkAfterUpload = () => {
    if (!fileReadyStreamUrl && !selectedFile) return;
    const finalUrl =
      fileReadyStreamUrl ||
      `/api/videos/stream/${encodeURIComponent(sanitizeUploadFileName(selectedFile!.name))}`;
    setFormVideoUrl(finalUrl);
    if (!formTrailerUrl.trim()) {
      setFormTrailerUrl(finalUrl);
    }
    setFileLinkGenerated(true);
    setUploadSuccess('Upload finished 100% and your official streaming link has been generated!');
  };

  const clearSelectedFile = () => {
    if (fileUploadController) {
      try {
        fileUploadController.cancel();
      } catch (_) {}
    }
    setSelectedFile(null);
    setSourceFileName('');
    setFormVideoUrl('');
    setIsFileUploading(false);
    setFileUploadComplete(false);
    setFileBytesUploaded(0);
    setFileDetectedResumeBytes(0);
    setFileReadyStreamUrl('');
    setFileLinkGenerated(false);
    setUploadProgress(0);
  };

  // Fetch registered users for user management tab
  const fetchUsers = async () => {
    if (!verifiedAdmin || !currentUser) return;
    setLoadingUsers(true);
    try {
      const usersRef = collection(db, 'users');
      const snap = await getDocs(usersRef);
      if (!snap.empty) {
        const list: UserProfile[] = [];
        snap.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as UserProfile);
        });
        setUsersList(list);
      } else {
        // Mock seed registered users if empty
        const initialMockUsers: UserProfile[] = [
          {
            id: 'admin-master',
            email: BOOTSTRAP_ADMIN_EMAIL,
            displayName: 'Lawrence K. (Admin)',
            role: 'admin',
            status: 'active',
            createdAt: '2025-01-10T08:00:00Z',
            lastActive: new Date().toISOString()
          },
          {
            id: 'viewer-sarah',
            email: 'sarah.filmlover@gmail.com',
            displayName: 'Sarah Jenkins',
            role: 'viewer',
            status: 'active',
            createdAt: '2025-01-14T12:30:00Z',
            lastActive: '2025-02-18T19:22:00Z'
          },
          {
            id: 'viewer-tomas',
            email: 'tomas.cine@yahoo.com',
            displayName: 'Tomas Rivera',
            role: 'viewer',
            status: 'active',
            createdAt: '2025-01-20T16:45:00Z',
            lastActive: '2025-02-17T21:10:00Z'
          },
          {
            id: 'viewer-spammer',
            email: 'bot99@suspicious.net',
            displayName: 'Bot User 99',
            role: 'viewer',
            status: 'suspended',
            createdAt: '2025-02-01T03:12:00Z',
            lastActive: '2025-02-05T04:00:00Z'
          }
        ];
        setUsersList(initialMockUsers);
      }
    } catch (err) {
      console.warn('Could not list users from Firestore, using local user list:', err);
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    if (verifiedAdmin && activeTab === 'users') {
      fetchUsers();
    }
  }, [verifiedAdmin, activeTab]);

  // Load a saved draft into the form to resume editing or publish
  const loadDraftIntoForm = (draft: Movie) => {
    setEditingDraftId(draft.id);
    setFormTitle(draft.title);
    setFormArtistOrChoir(draft.artistOrChoir || '');
    setFormAlbum(draft.album || '');
    setFormHymnNumber(draft.hymnNumber ? String(draft.hymnNumber) : '');
    setFormLyrics(draft.lyrics || '');
    setFormMediaType(draft.mediaType || 'video');
    setFormIsSabbathSpecial(Boolean(draft.isSabbathSpecial));
    setFormGenre(draft.genre);
    if (draft.createdAt && draft.createdAt.includes('T')) {
      setFormUploadDate(draft.createdAt.split('T')[0]);
    }
    setFormDescription(draft.description);
    setFormYear(draft.releaseYear);
    setFormDuration(draft.durationMinutes);
    setFormMaturity(draft.maturityRating);
    setFormRating(draft.rating);
    setFormPosterUrl(draft.posterUrl || '');
    setFormBackdropUrl(draft.backdropUrl || '');
    setFormVideoUrl(draft.videoUrl || '');
    if (draft.videoUrl && isYouTubeUrl(draft.videoUrl)) {
      setYoutubeInput(draft.videoUrl);
    }
    setFormTrailerUrl(draft.trailerUrl || '');
    setFormCast(draft.cast || '');
    setFormDirector(draft.director || '');
    setFormIsFeatured(Boolean(draft.isFeatured));
    setUploadError(null);
    setUploadSuccess(`Loaded draft "${draft.title}" into editor. You can update it or click Publish!`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Save Movie as Draft (Strictly Admin Only — allows partial/work-in-progress entries)
  const handleSaveAsDraft = async () => {
    setUploadError(null);
    setUploadSuccess(null);

    if (!verifiedAdmin || !currentUser) {
      setUploadError('Forbidden: Only verified administrators signed in with Google can save drafts.');
      return;
    }

    const draftTitle = formTitle.trim() || `Untitled Song Draft (${new Date().toLocaleTimeString()})`;
    const draftDescription =
      formDescription.trim() || 'Draft sacred song details — pending full description.';
    const draftVideoUrl =
      formVideoUrl.trim() || youtubeInput.trim() || 'https://www.youtube.com/watch?v=1cQIm9HqCow';

    const fallbackPoster =
      formPosterUrl.trim() ||
      formBackdropUrl.trim() ||
      websiteBackgroundUrl ||
      sdaHymnalCover;
    const fallbackBackdrop =
      formBackdropUrl.trim() ||
      formPosterUrl.trim() ||
      websiteBackgroundUrl ||
      sdaChoirHero;

    const todayIsoDate = new Date().toISOString().split('T')[0];
    const resolvedCreatedAt =
      formUploadDate && formUploadDate !== todayIsoDate
        ? new Date(`${formUploadDate}T12:00:00Z`).toISOString()
        : new Date().toISOString();

    setIsUploading(true);
    try {
      const draftPayload: Omit<Movie, 'id' | 'createdAt'> & { createdAt?: string } = {
        title: draftTitle,
        artistOrChoir: formArtistOrChoir.trim() || (isSermonForm ? 'SDA Pastor' : 'SDA Choir'),
        ...(formAlbum.trim() ? { album: formAlbum.trim() } : {}),
        hymnNumber: formHymnNumber.trim() ? formHymnNumber.trim() : undefined,
        lyrics: formLyrics.trim() || undefined,
        mediaType: formMediaType,
        isSabbathSpecial: formIsSabbathSpecial,
        description: draftDescription,
        genre: formGenre,
        category: formGenre,
        releaseYear: Number(formYear),
        durationMinutes: Number(formDuration),
        maturityRating: formMaturity,
        rating: Number(formRating),
        posterUrl: fallbackPoster,
        backdropUrl: fallbackBackdrop,
        videoUrl: draftVideoUrl,
        trailerUrl: formTrailerUrl.trim() || draftVideoUrl,
        cast: formCast.trim() || formArtistOrChoir.trim() || (isSermonForm ? 'SDA Pastoral Ministry' : 'SDA Choral Society'),
        director: formDirector.trim() || formArtistOrChoir.trim() || (isSermonForm ? 'SDA Pastoral Ministry' : 'Adventist Choir Director'),
        isFeatured: formIsFeatured,
        isDraft: true,
        allowDownload: true,
        createdAt: resolvedCreatedAt,
        uploadedBy: currentUser.uid,
        ...(sourceFileName.trim() ? { sourceFileName: sourceFileName.trim() } : {})
      };

      if (editingDraftId) {
        await updateMovie(editingDraftId, { ...draftPayload, isDraft: true });
        if (selectedFile) {
          startBackgroundStreamUpdate(editingDraftId, draftTitle, selectedFile);
        }
      } else {
        await startBackgroundMovieUpload(
          draftPayload,
          selectedFile,
          uploadDestination,
          keepImageInBackground && Boolean(formPosterUrl.trim() || formBackdropUrl.trim())
        );
      }

      setUploadSuccess(
        `Saved "${draftTitle}" to Drafts! Visitors won't see it until you click Publish.`
      );
      setEditingDraftId(null);
      setFormTitle('');
      setFormDescription('');
      setFormCast('');
      setFormDirector('');
      setFormPosterUrl('');
      setFormBackdropUrl('');
      setFormTrailerUrl('');
      setSelectedFile(null);
      setSourceFileName('');
      setFormIsFeatured(false);
      setUploadProgress(0);
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to save sacred music draft.');
    } finally {
      setIsUploading(false);
    }
  };

  // Handle movie/song submission (Strictly Admin Only, uploads audio directly to Firebase Storage + saves Firestore doc)
  const handleMovieUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);
    setLastPublishedTrack(null);

    if (!verifiedAdmin || !currentUser) {
      setUploadError('Forbidden: Only verified administrators signed in with Google can upload music or sermons.');
      return;
    }

    const cleanName = selectedFile ? sanitizeUploadFileName(selectedFile.name) : '';
    const trackTitle =
      formTitle.trim() ||
      (selectedFile ? selectedFile.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim() : '');

    if (!trackTitle) {
      setUploadError('Please enter a song / hymn title.');
      return;
    }

    if (!selectedFile && !formVideoUrl.trim() && !youtubeInput.trim() && !fileReadyStreamUrl) {
      setUploadError('Please select an audio/video file from your phone or paste a YouTube link.');
      return;
    }

    const finalDescription =
      formDescription.trim() ||
      (isSermonForm
        ? `${trackTitle} – Seventh-day Adventist sermon and pastoral Bible message.`
        : `${trackTitle} – Seventh-day Adventist sacred praise and worship music.`);
    setIsUploading(true);

    try {
      let finalMediaUrl = formVideoUrl.trim() || youtubeInput.trim() || fileReadyStreamUrl;
      let finalStoragePath = uploadedStoragePath;
      let finalMimeType = uploadedMimeType;
      let finalFileSize = uploadedFileSize;
      let finalSourceName = sourceFileName.trim();
      let detectedMediaType: 'audio' | 'video' = formMediaType;

      // 1. If a local phone/desktop file is selected and not yet finished uploading, upload directly NOW with inline progress!
      if (selectedFile && !fileUploadComplete) {
        setIsFileUploading(true);
        const targetTrackKey = editingDraftId || `track_${Date.now().toString(36)}`;
        const isAudioTrack = isSupportedAudioFile(selectedFile) || formMediaType === 'audio';
        detectedMediaType = isAudioTrack ? 'audio' : 'video';

        try {
          const localBlobUrl = URL.createObjectURL(selectedFile);
          registerLocalVideoBlob(cleanName, localBlobUrl);
          registerLocalVideoBlob(selectedFile.name, localBlobUrl);
          storeLocalVideo(cleanName, selectedFile).catch(() => {});
        } catch (_) {}

        const onProg = (prog: UploadProgressInfo) => {
          setUploadProgress(prog.percent);
          setFileBytesUploaded(prog.bytesTransferred);
          setFileUploadSpeed(prog.speedMBps);
          setFileTimeRemaining(prog.timeRemainingSec);
          if (prog.state) setFileUploadState(prog.state);
          if (prog.statusMessage) setFileStatusMsg(prog.statusMessage);
        };

        if (uploadDestination === 'firebase') {
          try {
            const fbRes = await uploadMediaToFirebaseStorage(
              selectedFile,
              targetTrackKey,
              onProg,
              (ctrl) => setFileUploadController(ctrl)
            );
            finalMediaUrl = fbRes.downloadUrl;
            finalStoragePath = fbRes.storagePath;
            finalMimeType = fbRes.mimeType;
            finalFileSize = fbRes.fileSize;
            finalSourceName = fbRes.fileName;
            setFileReadyStreamUrl(fbRes.downloadUrl);
            setFormVideoUrl(fbRes.downloadUrl);
            setUploadedStoragePath(fbRes.storagePath);
            setFileUploadComplete(true);
          } catch (fbErr: any) {
            if (!isFirebaseStorageUnavailableError(fbErr)) throw fbErr;
            setFileStatusMsg('Firebase Storage bucket unavailable — uploading to Built-In App Server...');
            const srvRes = await uploadToBuiltInServer(
              selectedFile,
              selectedFile.name,
              onProg,
              (ctrl) => setFileUploadController(ctrl)
            );
            finalMediaUrl = srvRes.downloadUrl;
            finalStoragePath = srvRes.storagePath;
            finalSourceName = srvRes.fileName;
            finalMimeType = selectedFile.type || finalMimeType;
            finalFileSize = selectedFile.size || finalFileSize;
            setFileReadyStreamUrl(srvRes.downloadUrl);
            setFormVideoUrl(srvRes.downloadUrl);
            setUploadedStoragePath(srvRes.storagePath);
            setFileUploadComplete(true);
          }
        } else if (uploadDestination === 'server') {
          const srvRes = await uploadToBuiltInServer(
            selectedFile,
            selectedFile.name,
            onProg,
            (ctrl) => setFileUploadController(ctrl)
          );
          finalMediaUrl = srvRes.downloadUrl;
          finalStoragePath = srvRes.storagePath;
          finalSourceName = srvRes.fileName;
          setFileReadyStreamUrl(srvRes.downloadUrl);
          setFileUploadComplete(true);
        } else {
          await storeLocalVideo(selectedFile.name, selectedFile);
          finalMediaUrl = URL.createObjectURL(selectedFile);
          setFileUploadComplete(true);
        }
        setIsFileUploading(false);
        setFileUploadController(null);
      }

      if (!finalMediaUrl) {
        throw new Error('Could not obtain a valid Firebase or streaming URL for this track.');
      }

      if (isAudioMediaUrl(finalMediaUrl) || isAudioMediaUrl(finalSourceName)) {
        detectedMediaType = 'audio';
      }

      // Resolve cover artwork URLs (never store oversized base64 in Firestore)
      let fallbackPoster = formPosterUrl.trim();
      let fallbackBackdrop = formBackdropUrl.trim();
      if ((!fallbackPoster || !fallbackBackdrop) && isYouTubeUrl(finalMediaUrl)) {
        const ytThumb = getYouTubeThumbnail(finalMediaUrl, 'hq');
        const ytMax = getYouTubeThumbnail(finalMediaUrl, 'maxres');
        if (!fallbackPoster) fallbackPoster = ytThumb;
        if (!fallbackBackdrop) fallbackBackdrop = ytMax || ytThumb;
      }
      if (!fallbackPoster) fallbackPoster = sdaHymnalCover;
      if (!fallbackBackdrop) fallbackBackdrop = fallbackPoster || sdaChoirHero;

      const todayIsoDate = new Date().toISOString().split('T')[0];
      const resolvedCreatedAt =
        formUploadDate && formUploadDate !== todayIsoDate
          ? new Date(`${formUploadDate}T12:00:00Z`).toISOString()
          : new Date().toISOString();

      const moviePayload: Omit<Movie, 'id' | 'createdAt'> & { createdAt?: string } = {
        title: trackTitle,
        artistOrChoir: formArtistOrChoir.trim() || (isSermonForm ? 'SDA Pastor' : 'SDA Choir'),
        ...(formAlbum.trim() ? { album: formAlbum.trim() } : {}),
        hymnNumber: formHymnNumber.trim() ? formHymnNumber.trim() : undefined,
        lyrics: formLyrics.trim() || undefined,
        mediaType: detectedMediaType,
        isSabbathSpecial: formIsSabbathSpecial,
        description: finalDescription,
        genre: formGenre,
        category: formGenre,
        releaseYear: Number(formYear),
        durationMinutes: Math.max(1, Number(formDuration)),
        maturityRating: formMaturity,
        rating: Number(formRating),
        posterUrl: fallbackPoster,
        backdropUrl: fallbackBackdrop,
        videoUrl: finalMediaUrl,
        ...(detectedMediaType === 'audio' ? { audioUrl: finalMediaUrl } : {}),
        trailerUrl: formTrailerUrl.trim() || finalMediaUrl,
        cast: formCast.trim() || formArtistOrChoir.trim() || (isSermonForm ? 'SDA Pastoral Ministry' : 'SDA Choral Society'),
        director: formDirector.trim() || formArtistOrChoir.trim() || (isSermonForm ? 'SDA Pastoral Ministry' : 'Adventist Choir Director'),
        isFeatured: formIsFeatured,
        isDraft: false,
        allowDownload: true,
        createdAt: resolvedCreatedAt,
        uploadedBy: currentUser.uid,
        ...(finalSourceName ? { sourceFileName: finalSourceName } : {}),
        ...(finalStoragePath ? { storagePath: finalStoragePath } : {}),
        ...(posterStoragePath ? { coverStoragePath: posterStoragePath } : {}),
        ...(finalMimeType ? { mimeType: finalMimeType } : {}),
        ...(finalFileSize > 0 ? { fileSize: finalFileSize } : {})
      };

      let savedId = editingDraftId || '';
      if (editingDraftId) {
        await updateMovie(editingDraftId, { ...moviePayload, isDraft: false });
        setEditingDraftId(null);
      } else {
        savedId = await addMovie(moviePayload);
      }

      if (savedId && selectedFile) {
        try {
          const blobUrl = URL.createObjectURL(selectedFile);
          registerLocalVideoBlob(savedId, blobUrl);
          registerLocalVideoBlob(finalMediaUrl, blobUrl);
          storeLocalVideo(savedId, selectedFile).catch(() => {});
        } catch (_) {}
      }

      setLastPublishedTrack({
        ...moviePayload,
        id: savedId || `temp-${Date.now()}`,
        createdAt: new Date().toISOString()
      });

      setUploadSuccess(
        isFirestoreWriteQuotaExhausted()
          ? `✅ "${trackTitle}" is live on the website via Temporary App Server storage! (Daily Firestore cloud write quota is exhausted today — cloud catalog sync is paused until tomorrow's reset.)`
          : `✅ "${trackTitle}" was uploaded & saved! Ready to play & download right inside TUMUTENDEREZE SDA MUSIC.`
      );

      // Reset form cleanly without leaving the page
      setFormTitle('');
      setFormArtistOrChoir('');
      setFormAlbum('');
      setFormHymnNumber('');
      setFormLyrics('');
      setFormMediaType('audio');
      setFormIsSabbathSpecial(false);
      setFormUploadDate(new Date().toISOString().split('T')[0]);
      setFormDescription('');
      setFormCast('');
      setFormDirector('');
      setFormPosterUrl('');
      setFormBackdropUrl('');
      setFormVideoUrl('');
      setFormTrailerUrl('');
      setYoutubeInput('');
      setYoutubePreview(null);
      setSelectedFile(null);
      setSourceFileName('');
      setUploadedStoragePath('');
      setUploadedMimeType('');
      setUploadedFileSize(0);
      setPosterStoragePath('');
      setFileReadyStreamUrl('');
      setFileUploadComplete(false);
      setFileLinkGenerated(false);
      setFormIsFeatured(false);
      setUploadProgress(0);
      setFileBytesUploaded(0);
      setFileStatusMsg('');
    } catch (err: any) {
      setIsFileUploading(false);
      setFileUploadController(null);
      let rawMsg = err?.message || 'Failed to upload music. Ensure you are signed in with your Admin Google account.';
      if (typeof rawMsg === 'string' && rawMsg.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(rawMsg);
          if (parsed.error) {
            rawMsg = parsed.error;
          }
        } catch (_) {}
      }
      setUploadError(rawMsg);
    } finally {
      setIsUploading(false);
    }
  };

  // Toggle user role
  const handleToggleRole = async (targetUser: UserProfile) => {
    if (!verifiedAdmin || !currentUser) return;
    const newRole = targetUser.role === 'admin' ? 'viewer' : 'admin';
    setUsersList(prev => prev.map(u => u.id === targetUser.id ? { ...u, role: newRole } : u));

    if (isFirestoreWriteQuotaExhausted()) return;

    try {
      const userDoc = doc(db, 'users', targetUser.id);
      await executeFirestoreWrite(`users/${targetUser.id}/role`, () =>
        updateDoc(userDoc, { role: newRole })
      );
      if (newRole === 'admin') {
        await executeFirestoreWrite(`admins/${targetUser.id}`, () =>
          setDoc(doc(db, 'admins', targetUser.id), { id: targetUser.id, email: targetUser.email })
        );
      } else {
        await executeFirestoreWrite(`admins/${targetUser.id}/delete`, () =>
          deleteDoc(doc(db, 'admins', targetUser.id))
        );
      }
    } catch (err) {
      markFirestoreWriteQuotaExhausted(err);
      console.warn('Failed to update role in Firestore:', err);
    }
  };

  // Toggle user account status (suspend / activate)
  const handleToggleStatus = async (targetUser: UserProfile) => {
    if (!verifiedAdmin || !currentUser) return;
    const newStatus = targetUser.status === 'active' ? 'suspended' : 'active';
    setUsersList(prev => prev.map(u => u.id === targetUser.id ? { ...u, status: newStatus } : u));

    if (isFirestoreWriteQuotaExhausted()) return;

    try {
      const userDoc = doc(db, 'users', targetUser.id);
      await executeFirestoreWrite(`users/${targetUser.id}/status`, () =>
        updateDoc(userDoc, { status: newStatus })
      );
    } catch (err) {
      markFirestoreWriteQuotaExhausted(err);
      console.warn('Failed to update status in Firestore:', err);
    }
  };

  // Preset quick fill for sacred music and sermons
  const applyPreset = (type: 'choir' | 'quartet' | 'hymn' | 'sermon') => {
    if (type === 'sermon') {
      setFormTitle('');
      setFormArtistOrChoir('');
      setFormAlbum('');
      setFormHymnNumber('');
      setFormGenre('Sermons');
      setFormMediaType('audio');
      setFormIsSabbathSpecial(true);
      setFormUploadDate(new Date().toISOString().split('T')[0]);
      setFormDescription('');
      setFormYear(new Date().getFullYear());
      setFormDuration(35);
      setFormRating(9.8);
      setFormMaturity('All Ages');
      setFormCast('');
      setFormDirector('');
      setFormIsFeatured(false);
      setUploadSuccess('Sermon upload template selected! Add the sermon title, speaker/pastor, description, thumbnail, and audio or video file.');
    } else if (type === 'choir') {
      setFormTitle('Kwetu Pazuri (Heaven Is Our Home)');
      setFormArtistOrChoir('Ambassadors of Christ Choir');
      setFormHymnNumber('SDAH 420');
      setFormGenre('SDA Choirs');
      setFormMediaType('video');
      setFormIsSabbathSpecial(true);
      setFormDescription('Beloved East African Seventh-day Adventist choir classic singing about the blessed hope of New Jerusalem.');
      setFormYear(2024);
      setFormDuration(5);
      setFormRating(9.8);
      setFormMaturity('All Ages');
      setFormPosterUrl(sdaHymnalCover);
      setFormBackdropUrl(sdaChoirHero);
      setFormVideoUrl('https://archive.org/download/Tears-of-Steel/tears_of_steel_720p.mp4');
      setFormLyrics('Kwetu pazuri sana mbinguni,\nHakuna machozi wala dhiki,\nYesu atatupokea kwa upendo,\nTutaimba nyimbo za sifa milele.\n\nYesu anakuja upesi,\nTujiandae kumkabili,\nTuwe na taji za dhahabu,\nMjini mwake Mungu.');
      setFormCast('Ambassadors of Christ Choir');
      setFormDirector('SDA Choir Director');
      setFormIsFeatured(true);
    } else if (type === 'quartet') {
      setFormTitle('Great Is Thy Faithfulness');
      setFormArtistOrChoir('The King\'s Heralds Quartet');
      setFormHymnNumber('SDAH 100');
      setFormGenre('Quartets & Acapella');
      setFormMediaType('audio');
      setFormIsSabbathSpecial(true);
      setFormDescription('Sacred acapella 4-part male quartet harmony meditating upon God\'s eternal faithfulness and daily mercies.');
      setFormYear(2023);
      setFormDuration(4);
      setFormRating(9.9);
      setFormMaturity('All Ages');
      setFormPosterUrl(sdaHymnalCover);
      setFormBackdropUrl(sdaChoirHero);
      setFormVideoUrl('https://archive.org/download/BigBuckBunny_124/Content/big_buck_bunny_720p_surround.mp4');
      setFormLyrics('Great is Thy faithfulness, O God my Father;\nThere is no shadow of turning with Thee;\nThou changest not, Thy compassions, they fail not;\nAs Thou hast been, Thou forever wilt be.\n\nRefrain:\nGreat is Thy faithfulness! Great is Thy faithfulness!\nMorning by morning new mercies I see;\nAll I have needed Thy hand hath provided;\nGreat is Thy faithfulness, Lord, unto me!\n\nSummer and winter and springtime and harvest,\nSun, moon, and stars in their courses above\nJoin with all nature in manifold witness\nTo Thy great faithfulness, mercy, and love.');
      setFormCast('The King\'s Heralds Quartet');
      setFormDirector('Quartet Director');
      setFormIsFeatured(true);
    } else {
      setFormTitle('Tukutendereza Yesu (Nyimbo Za Kristo)');
      setFormArtistOrChoir('Uganda Adventist Union Youth Choir');
      setFormHymnNumber('NZK 112');
      setFormGenre('Hymns & Vespers');
      setFormMediaType('video');
      setFormIsSabbathSpecial(false);
      setFormDescription('Ugandan revival hymn praising the Lamb of God who washed away our sins with his precious blood.');
      setFormYear(2024);
      setFormDuration(6);
      setFormRating(9.7);
      setFormMaturity('All Ages');
      setFormPosterUrl(sdaHymnalCover);
      setFormBackdropUrl(sdaChoirHero);
      setFormVideoUrl('https://archive.org/download/ElephantsDream/ed_1024.mp4');
      setFormLyrics('Tukutendereza Yesu, Omwana gw\'Endiga;\nOmusaayi gwo gunnaazizza, Nkwebaza gwe Mukama.\n\nOmusaayi gwo gwa muwendo, Gunnaazizza ddala;\nNdi mulokole leero, Nsiima Yesu mukama wange.');
      setFormCast('Uganda Adventist Union Youth Choir');
      setFormDirector('Union Music Director');
      setFormIsFeatured(false);
    }
  };

  // If user is not a verified Firebase Auth admin
  if (!verifiedAdmin || !currentUser) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-6">
        <div className="w-16 h-16 rounded-2xl bg-red-950/40 border border-red-800/50 flex items-center justify-center mx-auto text-red-400">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-black text-white tracking-tight">Admin Portal Access Restricted</h2>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
            Visitors are not permitted to upload or modify videos. Only the authorized administrator can upload video streaming content and manage the catalog.
          </p>
        </div>

        <div className="p-6 bg-[#121824] border border-white/10 rounded-2xl space-y-4 max-w-md mx-auto text-center">
          <p className="text-xs text-zinc-300">
            If you are the platform administrator, please sign in with your authorized administrator account via the Sign In button in the top navigation bar.
          </p>
          <button
            onClick={() => signInWithGoogle().catch(() => {})}
            className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs sm:text-sm transition-all shadow-lg shadow-red-950/40"
          >
            Sign In with Google (Admin Only)
          </button>
        </div>
      </div>
    );
  }

  const filteredUsers = usersList.filter(u => 
    u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
    u.displayName.toLowerCase().includes(userSearch.toLowerCase())
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div className="flex items-center gap-4">
          <div className="w-20 h-12 sm:w-24 sm:h-14 rounded-xl ring-2 ring-amber-500/60 bg-black/85 overflow-hidden shrink-0 shadow-xl shadow-amber-950/80">
            <img src="/assets/aistudio/file_00000000d7488210811c00094f7b7bf4_9708a707.png" alt="TUMUTENDEREZE SDA MUSIC" className="w-full h-full object-cover" />
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400 mb-0.5">
              <ShieldCheck className="w-4 h-4" />
              <span>TUMUTENDEREZE SDA MUSIC Admin Studio</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Administrator Dashboard
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">
              Upload sacred video and audio tracks, feature premiere titles, and manage the catalog.
            </p>
          </div>
        </div>

        {/* Action buttons: Connect Domain, Download Code (.ZIP), Database Explorer */}
        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setShowDomainModal(true)}
            className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold border border-amber-500/40 flex items-center gap-1.5 transition shadow cursor-pointer"
            title="Connect your custom domain and view DNS settings"
          >
            <Globe className="w-3.5 h-3.5 text-amber-400" />
            <span>Connect Domain</span>
          </button>

          <a
            href="/api/project/export-zip"
            download="tumutendereze-sda-music-source.zip"
            className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 text-xs font-bold border border-emerald-500/30 flex items-center gap-1.5 transition shadow"
            title="Download full project source code as a .ZIP file"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span>Download Code (.ZIP)</span>
          </a>

          <button
            onClick={() => setActiveTab('database')}
            className="px-3.5 py-2 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 text-xs font-semibold border border-blue-500/30 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Inspect Firestore Database"
          >
            <Database className="w-3.5 h-3.5 text-blue-400" />
            <span>Database Explorer</span>
          </button>

          {movies.length > 0 && (
            confirmDeleteAll ? (
              <div className="flex items-center gap-1.5 bg-red-950/60 border border-red-500/50 rounded-xl px-2.5 py-1">
                <span className="text-[11px] font-bold text-red-300">Delete all {movies.length} tracks?</span>
                <button
                  onClick={async () => {
                    await deleteAllMovies();
                    setConfirmDeleteAll(false);
                    setUploadSuccess('All tracks have been permanently deleted from the app.');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-[11px] font-bold"
                >
                  Yes, Delete All
                </button>
                <button
                  onClick={() => setConfirmDeleteAll(false)}
                  className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-300 text-[11px]"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmDeleteAll(true)}
                className="px-3.5 py-2 rounded-xl bg-red-950/40 hover:bg-red-900/50 text-red-300 text-xs font-semibold border border-red-500/30 flex items-center gap-1.5 transition-colors"
                title="Delete all tracks from the app"
              >
                <Trash2 className="w-3.5 h-3.5 text-red-400" />
                <span>Delete All Tracks ({movies.length})</span>
              </button>
            )
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-white/10 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveTab('database')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shrink-0 transition-all ${
            activeTab === 'database'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-900/40'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Database className="w-4 h-4 text-blue-400" />
          <span>Firestore Database</span>
        </button>

        <button
          onClick={() => setActiveTab('content')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shrink-0 transition-all ${
            activeTab === 'content'
              ? 'bg-amber-500 text-black shadow-md shadow-amber-900/40'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Music className="w-4 h-4 text-black" />
          <span>Upload Sacred Music (Audio & Video)</span>
        </button>

        <button
          onClick={() => setActiveTab('ads')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shrink-0 transition-all ${
            activeTab === 'ads'
              ? 'bg-amber-600 text-white shadow-md shadow-amber-900/40'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Megaphone className="w-4 h-4 text-amber-400" />
          <span>Advertising & Choir Sponsoring</span>
        </button>

        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shrink-0 transition-all ${
            activeTab === 'users'
              ? 'bg-amber-600 text-white shadow-md shadow-amber-900/40'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>User Accounts & RBAC</span>
        </button>

        <button
          onClick={() => setActiveTab('analytics')}
          className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold flex items-center gap-2 shrink-0 transition-all ${
            activeTab === 'analytics'
              ? 'bg-amber-500 text-black shadow-md shadow-amber-900/40'
              : 'text-zinc-400 hover:text-white hover:bg-white/5'
          }`}
        >
          <Film className="w-4 h-4" />
          <span>Worship Catalog ({movies.length} Tracks)</span>
        </button>
      </div>

      {/* TAB 1: UPLOAD SACRED VIDEO & AUDIO CONTENT */}
      {activeTab === 'content' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Form */}
          <div className="lg:col-span-2 bg-[#121824] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h3 className="text-lg font-bold text-white flex items-center gap-2">
                  <Music className="w-5 h-5 text-amber-400" />
                  <span>Sacred Music & Video Upload Studio</span>
                </h3>
                <p className="text-xs text-zinc-400">Add Adventist choir anthems, quartets, hymns, and audio MP3s directly to your platform</p>
              </div>

              {/* Sample Autocomplete Presets */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[10px] text-zinc-500 uppercase font-bold mr-1">Quick Mode:</span>
                <button
                  type="button"
                  onClick={() => applyPreset('sermon')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition border ${
                    isSermonForm
                      ? 'bg-amber-400 text-black border-amber-400'
                      : 'bg-blue-600/20 hover:bg-blue-600/35 border-blue-400/40 text-blue-200'
                  }`}
                >
                  + Upload Sermon
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('choir')}
                  className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 rounded-lg text-[11px] font-semibold transition"
                >
                  Choir Video
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('quartet')}
                  className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 rounded-lg text-[11px] font-semibold transition"
                >
                  Quartet Audio
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('hymn')}
                  className="px-2.5 py-1 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 rounded-lg text-[11px] font-semibold transition"
                >
                  Hymnal NZK
                </button>
              </div>
            </div>

            {/* Auth Cloud Sync Status Banner */}
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-between text-xs text-emerald-300">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>Verified Admin Session: Authenticated as <strong>{currentUser.email}</strong></span>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full font-mono">Firestore Live</span>
            </div>

            {uploadSuccess && (
              <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-emerald-300">
                <div className="flex items-center gap-3">
                  <Check className="w-5 h-5 text-emerald-400 shrink-0" />
                  <span>{uploadSuccess}</span>
                </div>
                {lastPublishedTrack && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openPlayer(lastPublishedTrack)}
                      className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-black" />
                      <span>Play Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadMovie(lastPublishedTrack)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {uploadError && (
              <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center gap-3 text-xs text-red-300">
                <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <form onSubmit={handleMovieUpload} className="space-y-6">
              
              {/* STEP 1: CHOOSE PHONE DIRECT UPLOAD OR YOUTUBE LINK */}
              <div className="rounded-2xl border-2 border-amber-500/40 bg-gradient-to-b from-amber-500/10 via-black/60 to-black/80 p-4 sm:p-6 space-y-4 shadow-2xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-500 text-black font-black text-[11px] uppercase tracking-wider inline-flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5" />
                      <span>Step 1: Choose Music Source</span>
                    </span>
                    <h3 className="text-base sm:text-lg font-black text-white mt-1.5">
                      Upload Directly From Your Phone or Paste YouTube Link
                    </h3>
                  </div>
                </div>

                {/* Clear Mode Switcher Tabs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setVideoInputMode('file')}
                    className={`p-3 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${
                      videoInputMode === 'file'
                        ? 'bg-amber-500/20 border-amber-400 text-white shadow-lg'
                        : 'bg-black/50 border-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      videoInputMode === 'file' ? 'bg-amber-500 text-black' : 'bg-white/10 text-zinc-300'
                    }`}>
                      <Upload className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-black">📱 Upload Audio / Video From Phone</p>
                      <p className="text-[11px] text-zinc-400">MP3, WAV, M4A, AAC, MP4 to Firebase Storage</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setVideoInputMode('youtube')}
                    className={`p-3 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${
                      videoInputMode === 'youtube'
                        ? 'bg-red-500/20 border-red-500 text-white shadow-lg'
                        : 'bg-black/50 border-white/10 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      videoInputMode === 'youtube' ? 'bg-red-600 text-white' : 'bg-white/10 text-zinc-300'
                    }`}>
                      <Youtube className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-black">▶️ Paste YouTube Link</p>
                      <p className="text-[11px] text-zinc-400">Auto-fetch title, choir & artwork</p>
                    </div>
                  </button>
                </div>

                {/* MODE A: PHONE / COMPUTER DIRECT FILE UPLOAD TO FIREBASE STORAGE */}
                {videoInputMode === 'file' && (
                  <div className="space-y-4 pt-1">
                    {!selectedFile ? (
                      <label className="block border-2 border-dashed border-amber-500/50 hover:border-amber-400 rounded-2xl p-6 sm:p-8 text-center cursor-pointer bg-black/50 hover:bg-black/70 transition active:scale-[0.99]">
                        <input
                          type="file"
                          accept=".mp3,.wav,.m4a,.aac,.ogg,.flac,.mp4,.webm,.mov,audio/mpeg,audio/wav,audio/mp4,audio/x-m4a,audio/aac,audio/*,video/*"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleFileSelect(e.target.files[0]);
                            }
                          }}
                          className="hidden"
                        />
                        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                          <FolderOpen className="w-7 h-7" />
                        </div>
                        <p className="text-sm sm:text-base font-black text-white">
                          Tap to Open Phone File Manager
                        </p>
                        <p className="text-xs text-zinc-400 mt-1">
                          Supports MP3, WAV, M4A, AAC audio & MP4 video — No manual URL required!
                        </p>
                      </label>
                    ) : (
                      <div className="p-4 rounded-2xl bg-black/70 border border-amber-500/40 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                              {formMediaType === 'audio' ? <Music className="w-5 h-5" /> : <FileVideo className="w-5 h-5" />}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-white truncate">{selectedFile.name}</p>
                              <div className="flex items-center flex-wrap gap-2 text-[11px] text-zinc-400 mt-0.5">
                                <span className="text-amber-300 font-semibold uppercase">
                                  {selectedFile.name.split('.').pop() || 'Audio'}
                                </span>
                                <span>·</span>
                                <span>{formatFileMB(selectedFile.size)}</span>
                                <span>·</span>
                                <span className="text-emerald-400 font-semibold">
                                  {fileUploadComplete ? '✅ Uploaded to Firebase' : 'Ready to Upload to Firebase Storage'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={clearSelectedFile}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-red-500/20 text-zinc-300 hover:text-red-300 transition shrink-0"
                            title="Remove file"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Upload Progress Bar (when uploading or completed) */}
                        {(isFileUploading || uploadProgress > 0 || fileUploadComplete) && (
                          <div className="space-y-1.5 pt-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-zinc-300 font-medium truncate">
                                {fileStatusMsg || (fileUploadComplete ? 'Uploaded 100% to Firebase Storage' : `Uploading (${uploadProgress}%)...`)}
                              </span>
                              <span className="font-mono font-bold text-amber-400 shrink-0 ml-2">
                                {uploadProgress}%
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  fileUploadComplete ? 'bg-emerald-500' : 'bg-amber-500'
                                }`}
                                style={{ width: `${uploadProgress}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-zinc-400">
                              <span>
                                {formatFileMB(fileBytesUploaded)} / {formatFileMB(selectedFile.size)}
                                {fileUploadSpeed > 0 ? ` · ${fileUploadSpeed} MB/s` : ''}
                              </span>
                              {fileUploadController && isFileUploading && (
                                <div className="flex items-center gap-2">
                                  {fileUploadState === 'paused' ? (
                                    <button
                                      type="button"
                                      onClick={() => fileUploadController.resume()}
                                      className="text-emerald-400 font-bold hover:underline"
                                    >
                                      Resume
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => fileUploadController.pause()}
                                      className="text-amber-400 font-bold hover:underline"
                                    >
                                      Pause
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {!fileUploadComplete && !isFileUploading && (
                          <div className="space-y-2 pt-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="text-zinc-400">Destination:</span>
                                <button
                                  type="button"
                                  onClick={() => setUploadDestination('firebase')}
                                  className={`px-2 py-0.5 rounded-md font-semibold transition ${
                                    uploadDestination === 'firebase'
                                      ? 'bg-amber-500 text-black'
                                      : 'bg-white/10 text-zinc-300 hover:bg-white/20'
                                  }`}
                                >
                                  Persistent Cloud Storage (Recommended)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setUploadDestination('server')}
                                  className={`px-2 py-0.5 rounded-md font-semibold transition ${
                                    uploadDestination === 'server'
                                      ? 'bg-blue-500 text-white'
                                      : 'bg-white/10 text-zinc-300 hover:bg-white/20'
                                  }`}
                                >
                                  Cloud + App Server Cache
                                </button>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleStartResumableFileUpload(false)}
                                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 transition shadow cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5" />
                                <span>Pre-Upload File Now (Optional)</span>
                              </button>
                            </div>
                            <p className="text-[10px] text-zinc-400 leading-snug">
                              {uploadDestination === 'firebase'
                                ? 'Saves new songs permanently to Firebase/Firestore cloud storage so audio streams everywhere (Cloud Run & custom domains).'
                                : 'Uploads audio up to 75 MB directly to persistent Firestore cloud storage and warms the Express streaming cache when available.'}
                            </p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* MODE B: PASTE YOUTUBE LINK */}
                {videoInputMode === 'youtube' && (
                  <div className="space-y-3 pt-1">
                    <div className="relative flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                      <div className="relative flex-1">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-red-500">
                          <Youtube className="w-5 h-5 fill-red-500" />
                        </div>
                        <input
                          type="url"
                          value={youtubeInput}
                          onChange={(e) => {
                            const val = e.target.value;
                            setYoutubeInput(val);
                            setFormVideoUrl(val);
                            if (isYouTubeUrl(val) || extractYouTubeVideoId(val)) {
                              handleFetchYouTube(val);
                            }
                          }}
                          onPaste={(e) => {
                            const pastedText = e.clipboardData.getData('text');
                            if (pastedText) {
                              setYoutubeInput(pastedText);
                              setFormVideoUrl(pastedText);
                              handleFetchYouTube(pastedText);
                            }
                          }}
                          placeholder="Paste YouTube link here: https://www.youtube.com/watch?v=... or https://youtu.be/..."
                          className="w-full bg-black/80 border-2 border-red-500/40 focus:border-red-500 rounded-xl pl-11 pr-4 py-3 text-sm text-white placeholder-zinc-500 focus:outline-none transition shadow-inner font-mono text-xs sm:text-sm"
                        />
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isFetchingYoutube || !youtubeInput.trim()}
                          onClick={() => handleFetchYouTube()}
                          className="px-4 py-3 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition shadow-lg shrink-0 cursor-pointer"
                        >
                          {isFetchingYoutube ? (
                            <>
                              <RefreshCw className="w-4 h-4 animate-spin" />
                              <span>Fetching...</span>
                            </>
                          ) : (
                            <>
                              <Zap className="w-4 h-4 text-amber-300" />
                              <span>Auto-Fetch Info</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={handlePasteClipboard}
                          className="px-3.5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-300 hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition border border-white/10 shrink-0 cursor-pointer"
                          title="Paste from Clipboard"
                        >
                          <Copy className="w-4 h-4" />
                          <span className="hidden sm:inline">Paste</span>
                        </button>
                      </div>
                    </div>

                    {/* One-click quick sample SDA songs */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="text-[11px] text-zinc-400 font-semibold">Quick SDA Samples:</span>
                      <button
                        type="button"
                        onClick={() => loadSampleYouTubeSong('https://www.youtube.com/watch?v=HF7hbe42dZk')}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-amber-300" />
                        <span>Reka Tusabe (Ambassadors)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => loadSampleYouTubeSong('https://www.youtube.com/watch?v=1cQIm9HqCow')}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Play className="w-3 h-3 fill-amber-300" />
                        <span>Kwetu Pazuri (Ambassadors)</span>
                      </button>
                    </div>

                    {youtubePreview && (
                      <div className="p-4 bg-black/60 border border-white/15 rounded-2xl flex flex-col sm:flex-row items-center gap-4 animate-in fade-in">
                        <div className="relative w-full sm:w-44 aspect-video rounded-xl overflow-hidden border border-white/10 shrink-0 bg-black">
                          <img
                            src={youtubePreview.thumbnailUrl}
                            alt={youtubePreview.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                            <div className="w-10 h-10 rounded-full bg-red-600 text-white flex items-center justify-center shadow-lg">
                              <Play className="w-5 h-5 fill-white translate-x-0.5" />
                            </div>
                          </div>
                        </div>

                        <div className="flex-1 w-full space-y-1.5 text-center sm:text-left">
                          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                            <span className="px-2 py-0.5 rounded-full bg-red-600/30 border border-red-500/40 text-red-300 text-[10px] font-black uppercase tracking-wider">
                              YouTube Video Attached
                            </span>
                            <span className="text-[11px] text-emerald-400 font-bold flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              Artwork & Details Ready
                            </span>
                          </div>
                          <h4 className="text-sm sm:text-base font-black text-white leading-snug line-clamp-2">
                            {youtubePreview.title}
                          </h4>
                          <p className="text-xs text-amber-300 font-semibold">
                            {youtubePreview.author || 'Seventh-day Adventist Choir'}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Audio vs Video Play Mode Selector */}
                <div className="p-3.5 bg-black/40 border border-white/10 rounded-xl space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <label className="text-xs font-bold text-white flex items-center gap-1.5">
                      <span>Track Playback Type:</span>
                    </label>
                    <span className="text-[10px] text-zinc-400">Auto-detected when uploading MP3/WAV/M4A/AAC</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setFormMediaType('audio')}
                      className={`p-3 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${
                        formMediaType === 'audio'
                          ? 'bg-amber-500/20 border-amber-500 text-white shadow-lg'
                          : 'bg-black/40 border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        formMediaType === 'audio' ? 'bg-amber-500 text-black' : 'bg-white/10 text-zinc-400'
                      }`}>
                        <Music className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white">
                          {isSermonForm ? '🎙️ Audio Sermon' : '🎵 Sacred Audio Track'}
                        </p>
                        <p className="text-[11px] text-zinc-400">Plays MP3/WAV/M4A/AAC in audio player with artwork</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormMediaType('video')}
                      className={`p-3 rounded-xl border text-left transition flex items-center gap-3 cursor-pointer ${
                        formMediaType === 'video'
                          ? 'bg-amber-500/20 border-amber-500 text-white shadow-lg'
                          : 'bg-black/40 border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        formMediaType === 'video' ? 'bg-amber-500 text-black' : 'bg-white/10 text-zinc-400'
                      }`}>
                        <Video className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-white">
                          {isSermonForm ? '🎬 Video Sermon' : '🎬 Music Video'}
                        </p>
                        <p className="text-[11px] text-zinc-400">Plays full video in HD player</p>
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. TRACK / SERMON INFORMATION */}
              <div className="space-y-4 pt-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-white font-bold text-[11px] uppercase tracking-wider">
                    {isSermonForm ? 'Step 2: Sermon Details' : 'Step 2: Song Details'}
                  </span>
                </div>

                {/* Title & Category */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300">
                      {isSermonForm ? 'Sermon Title *' : 'Song / Hymn Title *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder={isSermonForm ? 'e.g. Hope in the Last Days (Revelation 14)' : 'e.g. Kwetu Pazuri (Heaven Is Our Home)'}
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300">Content Category *</label>
                    <select
                      value={formGenre}
                      onChange={(e) => setFormGenre(e.target.value as GenreType)}
                      className="w-full bg-[#0F172A] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                    >
                      <option value="SDA Choirs">SDA Choirs</option>
                      <option value="Quartets & Acapella">Quartets & Acapella</option>
                      <option value="Hymns & Vespers">Hymns & Vespers</option>
                      <option value="Youth Praise">Youth Praise</option>
                      <option value="Choirs & Choral">Choirs & Choral</option>
                      <option value="Acapella & Quartets">Acapella & Quartets</option>
                      <option value="Instrumental Worship">Instrumental Worship</option>
                      <option value="Sermon Melodies">Sermon Melodies</option>
                      <option value="Sermons">Sermons</option>
                    </select>
                  </div>
                </div>

                {/* Choir / Speaker & Hymn # or Upload Date */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2 space-y-1.5">
                    <label className="text-xs font-semibold text-zinc-300">
                      {isSermonForm ? 'Speaker / Pastor Name *' : 'Performing Choir / Quartet / Artist *'}
                    </label>
                    <input
                      type="text"
                      required
                      value={formArtistOrChoir}
                      onChange={(e) => {
                        setFormArtistOrChoir(e.target.value);
                        if (!formCast.trim()) setFormCast(e.target.value);
                      }}
                      placeholder={
                        isSermonForm
                          ? 'e.g. Pr. Mark Finley, Pr. Dwight Nelson, Pr. Robert Costa'
                          : 'e.g. Ambassadors of Christ Choir, Heritage Quartet, Golden Bells'
                      }
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  {isSermonForm ? (
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300">Upload / Sermon Date *</label>
                      <input
                        type="date"
                        value={formUploadDate}
                        onChange={(e) => {
                          setFormUploadDate(e.target.value);
                          const yr = Number(e.target.value.split('-')[0]);
                          if (yr >= 1950 && yr <= 2035) setFormYear(yr);
                        }}
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                      />
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-zinc-300">Hymn # (Optional)</label>
                      <input
                        type="text"
                        value={formHymnNumber}
                        onChange={(e) => setFormHymnNumber(e.target.value)}
                        placeholder="e.g. SDAH 100 or NZK 112"
                        className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono text-[11px]"
                      />
                    </div>
                  )}
                </div>

                {/* Album / Series Name (Searchable) */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">
                    {isSermonForm ? 'Sermon Series / Camp Meeting (Optional)' : 'Album / Collection Name (Optional)'}
                  </label>
                  <input
                    type="text"
                    value={formAlbum}
                    onChange={(e) => setFormAlbum(e.target.value)}
                    placeholder={
                      isSermonForm
                        ? 'e.g. Hope for Today Series, Camp Meeting 2026, Sabbath Vespers'
                        : 'e.g. Kwetu Pazuri Vol. 11, Sabbath Vespers Collection, Camp Meeting 2026'
                    }
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                {/* Sabbath Special Checkbox */}
                <div className="flex items-center gap-2">
                  <label className="flex items-center gap-2 cursor-pointer bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-300">
                    <input
                      type="checkbox"
                      checked={formIsSabbathSpecial}
                      onChange={(e) => setFormIsSabbathSpecial(e.target.checked)}
                      className="w-3.5 h-3.5 accent-amber-500 rounded"
                    />
                    <span>Mark as Sabbath Worship Special Feature ⭐</span>
                  </label>
                </div>

                {/* Hymnal Lyrics or Sermon Notes */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                    <span>
                      {isSermonForm
                        ? 'Sermon Scripture Notes / Study Outline (Optional)'
                        : 'Sing-Along Hymn Lyrics & Stanzas (Optional)'}
                    </span>
                  </label>
                  <textarea
                    rows={3}
                    value={formLyrics}
                    onChange={(e) => setFormLyrics(e.target.value)}
                    placeholder={
                      isSermonForm
                        ? 'Paste key Bible verses or sermon notes here for listeners...'
                        : 'Paste hymn stanzas and verses here for worshippers to sing along in the player drawer...'
                    }
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono text-[11px] resize-none leading-relaxed"
                  />
                </div>

                {/* Description */}
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">
                    {isSermonForm ? 'Sermon Description *' : 'Description / Inspiration (Optional)'}
                  </label>
                  <input
                    type="text"
                    required={isSermonForm}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder={
                      isSermonForm
                        ? 'e.g. Sabbath sermon exploring Revelation 14 and faithfulness in Christ.'
                        : 'e.g. Sacred anthem about the blessed hope of New Jerusalem.'
                    }
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>


              {/* Preview Trailer URL */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-300">Preview Trailer URL (Optional)</label>
                <input
                  type="url"
                  value={formTrailerUrl}
                  onChange={(e) => setFormTrailerUrl(e.target.value)}
                  placeholder="https://.../trailer.mp4 (Optional preview trailer)"
                  className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-red-500 font-mono text-[11px]"
                />
              </div>

              {/* Row 3: Album Cover Artwork Upload (JPG, JPEG, PNG, WEBP to Firebase Storage) */}
              <div className="p-4 bg-black/40 border border-white/10 rounded-2xl space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-amber-400" />
                    <div>
                      <h4 className="text-xs font-bold text-white">
                        {isSermonForm
                          ? 'Custom Sermon Thumbnail Artwork & Background (JPG, JPEG, PNG, WEBP)'
                          : 'Album Cover Artwork & Background (JPG, JPEG, PNG, WEBP)'}
                      </h4>
                      <p className="text-[11px] text-zinc-400">
                        {isSermonForm
                          ? 'Upload custom sermon thumbnail artwork directly to Firebase Storage.'
                          : 'Upload album cover artwork directly from your phone to Firebase Storage.'}
                      </p>
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer bg-amber-500/10 border border-amber-500/30 px-3 py-1.5 rounded-xl text-[11px] font-semibold text-amber-300">
                    <input
                      type="checkbox"
                      checked={keepImageInBackground}
                      onChange={(e) => setKeepImageInBackground(e.target.checked)}
                      className="w-3.5 h-3.5 accent-amber-500 rounded"
                    />
                    <span>Keep uploaded image in Website Background</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Album Cover / Sermon Thumbnail Poster Image */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-zinc-300">
                        {isSermonForm ? 'Custom Thumbnail Image' : 'Album Cover Image'}
                      </label>
                      <label className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer flex items-center gap-1.5 transition shadow">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploadingPoster ? `Uploading ${posterUploadProgress}%` : 'Choose Cover Photo'}</span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handlePosterFileSelect(e.target.files[0]);
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {isUploadingPoster && (
                      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 transition-all" style={{ width: `${posterUploadProgress}%` }} />
                      </div>
                    )}
                    <input
                      type="text"
                      value={formPosterUrl}
                      onChange={(e) => setFormPosterUrl(e.target.value)}
                      placeholder="Auto-filled on cover upload or paste image URL..."
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono text-[11px]"
                    />
                  </div>

                  {/* Horizontal Backdrop / Hero Background */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-zinc-300">
                        Backdrop / Banner Image (Optional)
                      </label>
                      <label className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-[11px] font-bold cursor-pointer flex items-center gap-1.5 transition shadow">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isUploadingBackdrop ? `Uploading ${backdropUploadProgress}%` : 'Choose Banner Photo'}</span>
                        <input
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleBackdropFileSelect(e.target.files[0]);
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                    </div>
                    {isUploadingBackdrop && (
                      <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-500 transition-all" style={{ width: `${backdropUploadProgress}%` }} />
                      </div>
                    )}
                    <input
                      type="text"
                      value={formBackdropUrl}
                      onChange={(e) => setFormBackdropUrl(e.target.value)}
                      placeholder="Auto-filled on banner upload or paste background URL..."
                      className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500 font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              {/* Row 4: Track Metadata (Duration, Recording Year, Choir Director) */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">Track Duration (Minutes)</label>
                  <input
                    type="number"
                    min="1"
                    max="60"
                    value={formDuration}
                    onChange={(e) => setFormDuration(Number(e.target.value))}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">Recording / Release Year</label>
                  <input
                    type="number"
                    min="1950"
                    max="2030"
                    value={formYear}
                    onChange={(e) => setFormYear(Number(e.target.value))}
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-zinc-300">Choir Director / Conductor (Optional)</label>
                  <input
                    type="text"
                    value={formDirector}
                    onChange={(e) => {
                      setFormDirector(e.target.value);
                      setFormCast(e.target.value);
                    }}
                    placeholder="e.g. Brother Samuel Mukasa"
                    className="w-full bg-black/40 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              {/* Featured in Hero Carousel toggle */}
              <div className="flex items-center gap-3 p-3 bg-black/40 rounded-xl border border-white/10">
                <input
                  type="checkbox"
                  id="featuredToggle"
                  checked={formIsFeatured}
                  onChange={(e) => setFormIsFeatured(e.target.checked)}
                  className="w-4 h-4 rounded text-amber-500 focus:ring-0 cursor-pointer accent-amber-500"
                />
                <label htmlFor="featuredToggle" className="text-xs font-medium text-zinc-300 cursor-pointer">
                  Feature in Homepage Hero Carousel (Top Showcase Banner)
                </label>
              </div>

              {/* Submit & Save Draft Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={handleSaveAsDraft}
                  className="py-3 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 disabled:opacity-50 text-amber-300 font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4 text-amber-400" />
                  <span>{editingDraftId ? 'Update Saved Track' : 'Save Track as Draft'}</span>
                </button>

                <button
                  type="submit"
                  disabled={isUploading}
                  className="sm:col-span-2 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-black font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all shadow-lg shadow-amber-950/40 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-black" />
                  <span>
                    {isUploading
                      ? 'Publishing Track...'
                      : editingDraftId
                        ? 'Publish Track to Live TUMUTENDEREZE SDA MUSIC'
                        : youtubeInput || isYouTubeUrl(formVideoUrl)
                          ? '⭐ Publish YouTube Song to TUMUTENDEREZE SDA MUSIC'
                          : selectedFile
                            ? 'Publish & Upload Media'
                            : 'Publish Track to Sacred Catalog'}
                  </span>
                </button>
              </div>

            </form>

            {/* Saved Drafts Section (Inside Upload Tab) */}
            {draftMovies.length > 0 && (
              <div className="pt-6 border-t border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <FileEdit className="w-4 h-4 text-amber-400" />
                    <h4 className="text-sm font-bold text-white">
                      Saved Sacred Music Drafts ({draftMovies.length})
                    </h4>
                  </div>
                  <span className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 rounded-full font-semibold">
                    Hidden from Visitors until Published
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {draftMovies.map((draft) => (
                    <div
                      key={draft.id}
                      className="p-3.5 rounded-2xl bg-black/40 border border-amber-500/30 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ArtworkImage
                          src={draft.posterUrl}
                          coverStoragePath={draft.coverStoragePath}
                          backdropSrc={draft.backdropUrl}
                          alt={draft.title}
                          className="w-12 h-16 object-cover rounded-xl border border-white/10 shrink-0"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <span className="inline-block px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold text-[9px] uppercase">
                            Draft
                          </span>
                          <p className="text-xs font-bold text-white truncate">{draft.title}</p>
                          <p className="text-[11px] text-zinc-400">
                            {draft.genre} · {draft.releaseYear}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => loadDraftIntoForm(draft)}
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition"
                          title="Resume Editing Draft"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await publishDraftMovie(draft.id);
                            setUploadSuccess(`"${draft.title}" is now Published live on your website!`);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition shadow"
                          title="Publish Draft Now"
                        >
                          Publish
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadMovie(draft)}
                          className="p-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/30 transition"
                          title="Download Draft Video"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMovie(draft.id)}
                          className="p-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-800/40 transition"
                          title="Delete Draft"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quick Preview Card + Website Background Customizer */}
          <div className="space-y-6">
            {/* Persistent Website Background Image Card */}
            <div className="bg-[#121824] border border-amber-500/30 rounded-3xl p-5 space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-amber-400" />
                  <h4 className="text-xs font-bold uppercase text-amber-300 tracking-wider">
                    Website Background Image
                  </h4>
                </div>
                {websiteBackgroundUrl && (
                  <button
                    type="button"
                    onClick={() => clearWebsiteBackground()}
                    className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold"
                  >
                    Clear Background
                  </button>
                )}
              </div>

              <p className="text-xs text-zinc-400 leading-relaxed">
                Upload an image from your device to stay permanently in the background of your entire website.
              </p>

              {websiteBackgroundUrl ? (
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black border border-white/15">
                  <img
                    src={websiteBackgroundUrl}
                    alt="Website Background"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-2 left-2 bg-black/80 px-2.5 py-1 rounded-lg text-[10px] font-semibold text-emerald-400 flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    <span>Active in Website Background</span>
                  </div>
                </div>
              ) : (
                <div className="aspect-video w-full rounded-2xl bg-black/40 border border-dashed border-white/15 flex flex-col items-center justify-center p-4 text-center">
                  <ImageIcon className="w-6 h-6 text-zinc-500 mb-1" />
                  <span className="text-[11px] text-zinc-400">
                    No custom website background image set yet
                  </span>
                </div>
              )}

              <div className="space-y-3">
                <label className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition shadow-md">
                  <Upload className="w-4 h-4" />
                  <span>
                    {isUploadingWebsiteBg
                      ? 'Uploading to Background...'
                      : 'Upload Image from Device (Stay in Background)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleWebsiteBgFileSelect(e.target.files[0]);
                      }
                    }}
                    className="hidden"
                  />
                </label>

                {websiteBackgroundUrl && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-zinc-400">
                      <span>Background Brightness / Visibility</span>
                      <span className="font-mono text-amber-300">
                        {Math.round(websiteBackgroundOpacity * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="0.85"
                      step="0.05"
                      value={websiteBackgroundOpacity}
                      onChange={(e) =>
                        setWebsiteBackground(websiteBackgroundUrl, Number(e.target.value))
                      }
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase text-zinc-400 tracking-wider">
                Live Card Preview
              </h4>
            <div className="bg-[#121824] border border-white/10 rounded-3xl p-5 space-y-4 shadow-xl">
              <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-black border border-white/10">
                <img
                  src={formPosterUrl || 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=600&q=80'}
                  alt="Poster preview"
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-2 left-2 z-10 flex items-center gap-1 bg-black/80 px-2 py-0.5 rounded text-[11px] font-bold text-amber-400">
                  <Star className="w-3 h-3 fill-amber-400" />
                  <span>{formRating.toFixed(1)}</span>
                </div>
                {formIsFeatured && (
                  <div className="absolute bottom-2 right-2 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                    Featured
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <h4 className="text-sm font-bold text-white truncate">
                  {formTitle || 'Track Title Preview'}
                </h4>
                <div className="flex items-center gap-1.5 text-xs text-zinc-400">
                  <span className="text-red-400 font-semibold">{formGenre}</span>
                  <span>·</span>
                  <span>{formYear}</span>
                  <span>·</span>
                  <span>{formDuration}m</span>
                </div>
                <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed pt-1">
                  {formDescription || 'Synopsis preview will appear here as you type in the editor.'}
                </p>
              </div>
            </div>
            </div>
          </div>

        </div>
      )}

      {/* TAB: ADVERTISING & MONETIZATION */}
      {activeTab === 'ads' && (
        <AdminAdsTab />
      )}

      {/* TAB 2: USER ACCOUNT MANAGEMENT */}
      {activeTab === 'users' && (
        <div className="bg-[#121824] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <h3 className="text-lg font-bold text-white">Registered Viewer & Admin Accounts</h3>
              <p className="text-xs text-zinc-400">Manage user access, assign admin privileges, and suspend unauthorized accounts securely.</p>
            </div>

            {/* Search */}
            <div className="flex items-center bg-black/40 border border-white/10 rounded-xl px-3 py-1.5 w-full sm:w-64">
              <Search className="w-4 h-4 text-zinc-500 mr-2 shrink-0" />
              <input
                type="text"
                placeholder="Search user name or email..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="bg-transparent text-xs text-white focus:outline-none w-full"
              />
            </div>
          </div>

          {loadingUsers ? (
            <div className="text-center py-12 text-zinc-400 text-xs">Loading registered accounts...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-zinc-400 uppercase tracking-wider font-semibold">
                    <th className="pb-3">User</th>
                    <th className="pb-3">Email Address</th>
                    <th className="pb-3">Role</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Last Active</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredUsers.map((user) => (
                    <tr key={user.id} className="hover:bg-white/[0.02] transition-colors">
                      {/* Name & Avatar */}
                      <td className="py-3.5 flex items-center gap-2.5">
                        <img
                          src={user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.id}`}
                          alt={user.displayName}
                          className="w-7 h-7 rounded-full object-cover ring-1 ring-white/10"
                        />
                        <span className="font-semibold text-white">{user.displayName}</span>
                      </td>

                      {/* Email */}
                      <td className="py-3.5 text-zinc-300 font-mono text-[11px]">
                        {user.email}
                      </td>

                      {/* Role */}
                      <td className="py-3.5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          user.role === 'admin'
                            ? 'bg-red-500/20 text-red-300 border border-red-500/30'
                            : 'bg-zinc-800 text-zinc-300'
                        }`}>
                          {user.role}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="py-3.5">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          user.status === 'active'
                            ? 'bg-emerald-500/20 text-emerald-400'
                            : 'bg-rose-500/20 text-rose-400'
                        }`}>
                          {user.status}
                        </span>
                      </td>

                      {/* Date */}
                      <td className="py-3.5 text-zinc-400">
                        {new Date(user.lastActive || user.createdAt).toLocaleDateString()}
                      </td>

                      {/* Role & Status Modifiers */}
                      <td className="py-3.5 text-right space-x-2">
                        {/* Toggle Role */}
                        <button
                          onClick={() => handleToggleRole(user)}
                          className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                            user.role === 'admin'
                              ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300'
                              : 'bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30'
                          }`}
                        >
                          {user.role === 'admin' ? 'Demote to Viewer' : 'Make Admin'}
                        </button>

                        {/* Toggle Status */}
                        <button
                          onClick={() => handleToggleStatus(user)}
                          className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                            user.status === 'active'
                              ? 'bg-rose-950/40 hover:bg-rose-900/50 text-rose-300 border border-rose-800/40'
                              : 'bg-emerald-950/40 hover:bg-emerald-900/50 text-emerald-300 border border-emerald-800/40'
                          }`}
                        >
                          {user.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CATALOG INVENTORY & ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Inventory Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="p-5 bg-[#121824] border border-white/10 rounded-2xl space-y-1">
              <span className="text-xs font-semibold text-zinc-400">Published Live</span>
              <p className="text-2xl font-black text-white">{movies.length}</p>
            </div>
            <div className="p-5 bg-[#121824] border border-amber-500/30 rounded-2xl space-y-1">
              <span className="text-xs font-semibold text-amber-400">Saved Drafts</span>
              <p className="text-2xl font-black text-amber-300">{draftMovies.length}</p>
            </div>
            <div className="p-5 bg-[#121824] border border-amber-500/20 rounded-2xl space-y-1">
              <span className="text-xs font-semibold text-amber-400">SDA Choirs</span>
              <p className="text-2xl font-black text-white">{allMovies.filter(m => m.genre === 'SDA Choirs' || m.genre === 'Choirs & Choral').length}</p>
            </div>
            <div className="p-5 bg-[#121824] border border-white/10 rounded-2xl space-y-1">
              <span className="text-xs font-semibold text-amber-300">Quartets</span>
              <p className="text-2xl font-black text-white">{allMovies.filter(m => m.genre === 'Quartets & Acapella' || m.genre === 'Acapella & Quartets').length}</p>
            </div>
            <div className="p-5 bg-[#121824] border border-white/10 rounded-2xl space-y-1">
              <span className="text-xs font-semibold text-emerald-400">Hymns & Vespers</span>
              <p className="text-2xl font-black text-white">{allMovies.filter(m => m.genre === 'Hymns & Vespers').length}</p>
            </div>
            <div className="p-5 bg-[#121824] border border-blue-500/25 rounded-2xl space-y-1">
              <span className="text-xs font-semibold text-blue-400">Sermons</span>
              <p className="text-2xl font-black text-white">{allMovies.filter(m => m.genre === 'Sermons').length}</p>
            </div>
          </div>

          {/* Catalog Table */}
          <div className="bg-[#121824] border border-white/10 rounded-3xl p-6 sm:p-8 space-y-4">
            <h3 className="text-base font-bold text-white">Full Sacred Music Catalog & Drafts Management</h3>
            
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-zinc-400 uppercase font-semibold">
                    <th className="pb-3">Track & Performer</th>
                    <th className="pb-3">Format</th>
                    <th className="pb-3">Status</th>
                    <th className="pb-3">Category</th>
                    <th className="pb-3">Sabbath Special</th>
                    <th className="pb-3">Hero Slider</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {allMovies.map((movie) => (
                    <tr key={movie.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 flex items-center gap-3">
                        <ArtworkImage
                          src={movie.posterUrl}
                          coverStoragePath={movie.coverStoragePath}
                          backdropSrc={movie.backdropUrl}
                          alt={movie.title}
                          className="w-10 h-14 object-cover rounded-lg shrink-0 border border-white/10"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate max-w-xs">{movie.title}</p>
                          <p className="text-[11px] text-amber-300 truncate">{movie.artistOrChoir || movie.director || 'SDA Choir'}</p>
                          <p className="text-[10px] text-zinc-500">{movie.releaseYear} · {movie.durationMinutes}m {movie.hymnNumber ? `· ${movie.hymnNumber}` : ''}</p>
                        </div>
                      </td>

                      <td className="py-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          movie.mediaType === 'audio'
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                        }`}>
                          {movie.mediaType === 'audio' ? '🎵 Audio' : '🎬 Video'}
                        </span>
                      </td>

                      <td className="py-3">
                        <button
                          onClick={() => updateMovie(movie.id, { isDraft: !movie.isDraft })}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                            movie.isDraft
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-emerald-600 hover:text-white'
                              : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 hover:bg-amber-500/20 hover:text-amber-300'
                          }`}
                          title={movie.isDraft ? 'Click to Publish Live' : 'Click to Move to Drafts'}
                        >
                          {movie.isDraft ? 'Draft (Publish)' : 'Live Online'}
                        </button>
                      </td>

                      <td className="py-3 font-semibold text-zinc-300">
                        {movie.genre}
                      </td>

                      <td className="py-3">
                        <button
                          onClick={() => updateMovie(movie.id, { isSabbathSpecial: !movie.isSabbathSpecial })}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition ${
                            movie.isSabbathSpecial
                              ? 'bg-amber-500 text-black font-black'
                              : 'bg-white/5 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {movie.isSabbathSpecial ? '⭐ Sabbath' : 'Standard'}
                        </button>
                      </td>

                      <td className="py-3">
                        <button
                          onClick={() => updateMovie(movie.id, { isFeatured: !movie.isFeatured })}
                          className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            movie.isFeatured
                              ? 'bg-amber-500 text-black font-black'
                              : 'bg-white/5 text-zinc-400 hover:text-white'
                          }`}
                        >
                          {movie.isFeatured ? 'Hero Slide' : 'Catalog'}
                        </button>
                      </td>

                      <td className="py-3 text-right space-x-2">
                        <button
                          onClick={() => downloadMovie(movie)}
                          className="p-1.5 rounded-lg bg-emerald-950/50 hover:bg-emerald-900/70 text-emerald-300 border border-emerald-700/40"
                          title="Download Video to Device"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => startEditingStream(movie)}
                          className="p-1.5 rounded-lg bg-blue-950/40 hover:bg-blue-900/60 text-blue-300 border border-blue-800/40"
                          title="Direct to Firebase Storage URL or Upload File"
                        >
                          <Link2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => openPlayer(movie)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white"
                          title="Test Stream Playback"
                        >
                          <Play className="w-3.5 h-3.5 fill-white" />
                        </button>

                        <button
                          onClick={() => {
                            if (window.confirm(`Delete "${movie.title}" from sacred catalog?`)) {
                              deleteMovie(movie.id);
                            }
                          }}
                          className="p-1.5 rounded-lg bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-800/40"
                          title="Delete Track"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DATABASE EXPLORER */}
      {activeTab === 'database' && (
        <DatabaseExplorer />
      )}

      {/* MODAL: DIRECT VIDEO TO FIREBASE STREAM OR UPLOAD */}
      {editingMovie && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121824] border border-white/15 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h3 className="font-bold text-white text-base">Direct Video Stream to Firebase</h3>
                <p className="text-xs text-zinc-400 mt-0.5 truncate max-w-xs">{editingMovie.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingMovie(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editMsg && (
              <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
                editMsg.type === 'success'
                  ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-300'
                  : 'bg-red-500/10 border border-red-500/30 text-red-300'
              }`}>
                {editMsg.type === 'success' ? <Check className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
                <span>{editMsg.text}</span>
              </div>
            )}

            <div className="space-y-4 text-xs">
              {/* Option A: Direct Firebase Storage URL */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="font-semibold text-zinc-200 block">
                    Firebase Video Stream URL
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowEditFirebaseGen(!showEditFirebaseGen)}
                      className="px-3 py-1.5 bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-black rounded-lg text-xs font-black flex items-center gap-1.5 transition shadow"
                    >
                      <Upload className="w-3.5 h-3.5 text-black" />
                      <span>{showEditFirebaseGen ? 'Close Pipeline' : '🚀 Upload & Generate Link'}</span>
                    </button>
                  </div>
                </div>

                {showEditFirebaseGen && (
                  <FirebaseLinkGenerator
                    defaultMovieTitle={editingMovie?.title}
                    currentValue={editStreamUrl}
                    onSelectLink={(url) => {
                      setEditStreamUrl(url);
                      setShowEditFirebaseGen(false);
                    }}
                  />
                )}

                <input
                  type="url"
                  value={editStreamUrl}
                  onChange={(e) => {
                    setEditStreamUrl(e.target.value);
                    setEditUploadFile(null);
                  }}
                  placeholder="https://firebasestorage.googleapis.com/... or https://..."
                  className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-red-500 font-mono text-[11px]"
                />
                <p className="text-[10px] text-zinc-500">
                  Tip: Direct Firebase Storage URLs stream with full HTTP 206 byte-range seeking across desktop & mobile.
                </p>
              </div>

              {/* Option B: Upload new audio/video file directly to Firebase Storage */}
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <label className="font-semibold text-zinc-200 block">
                  OR Upload Audio / Video File to Firebase Cloud Storage
                </label>
                {editUploadFile ? (
                  <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 truncate">
                      <Music className="w-4 h-4 text-amber-400 shrink-0" />
                      <span className="truncate text-white font-medium">{editUploadFile.name}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditUploadFile(null)}
                      className="p-1 hover:bg-white/10 rounded text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="border border-dashed border-white/15 hover:border-amber-500/40 rounded-xl p-3 flex items-center justify-center gap-2 cursor-pointer bg-black/20 hover:bg-black/40 transition">
                    <input
                      type="file"
                      accept=".mp3,.wav,.m4a,.aac,.mp4,.webm,.ogg,audio/*,video/*"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          setEditUploadFile(e.target.files[0]);
                        }
                      }}
                      className="hidden"
                    />
                    <Upload className="w-4 h-4 text-amber-400" />
                    <span className="text-zinc-300">Choose MP3/WAV/M4A/AAC or MP4/WebM to upload</span>
                  </label>
                )}

                {editUploadProgress > 0 && editIsSaving && (
                  <div className="space-y-1 pt-1">
                    <div className="flex justify-between text-[11px] text-zinc-300">
                      <span>Uploading to Firebase Cloud Storage...</span>
                      <span className="font-mono text-red-400 font-bold">{editUploadProgress}%</span>
                    </div>
                    <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                      <div 
                        className="bg-red-600 h-full transition-all duration-300 rounded-full"
                        style={{ width: `${editUploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setEditingMovie(null)}
                className="px-4 py-2 bg-white/5 hover:bg-white/10 text-zinc-300 font-semibold text-xs rounded-xl transition"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={editIsSaving}
                onClick={handleSaveStreamEdit}
                className="px-4 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white font-semibold text-xs rounded-xl shadow transition flex items-center gap-2"
              >
                {editIsSaving ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving Stream...</span>
                  </>
                ) : (
                  <span>Direct Users to this Stream</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONNECT CUSTOM DOMAIN & SOURCE CODE EXPORT */}
      {showDomainModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in">
          <div className="bg-[#0D131F] border border-amber-500/30 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-7 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-white text-base sm:text-lg">Connect Your Custom Domain</h3>
                  <p className="text-xs text-zinc-400">Point your own domain (e.g. tumutenderezesdamusic.site) to this website</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDomainModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Action: Download Source Code */}
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <Download className="w-4 h-4" />
                  <span>Download Complete Website Source Code</span>
                </h4>
                <p className="text-[11px] text-zinc-300 mt-0.5">
                  Includes all React code, server.ts, seed songs, styles, and Dockerfile ready for VPS or cloud.
                </p>
              </div>
              <a
                href="/api/project/export-complete"
                download="tumutendereze-sda-music-complete.zip"
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Complete .ZIP</span>
              </a>
            </div>

            {/* InfinityFree / Shared Hosting Export */}
            <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-blue-300 flex items-center gap-1.5">
                  <Globe className="w-4 h-4" />
                  <span>InfinityFree Free Web Hosting (htdocs ready)</span>
                </h4>
                <p className="text-[11px] text-zinc-300 mt-0.5">
                  Pre-built for InfinityFree File Manager! Upload directly into your <code className="text-amber-300 font-mono">htdocs</code> folder.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href="/infinityfree-index.html"
                  download="index.html"
                  className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold transition"
                >
                  Download index.html
                </a>
                <a
                  href="/api/project/export-infinityfree"
                  download="tumutendereze-sda-music-infinityfree-htdocs.zip"
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition shadow"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>htdocs.zip</span>
                </a>
              </div>
            </div>

            {/* DNS Records to Point Your Domain */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-amber-300 uppercase tracking-wider">
                1. DNS Records for Your Domain Registrar
              </h4>
              <p className="text-xs text-zinc-300 leading-relaxed">
                Log in to where you bought your domain (GoDaddy, Namecheap, Cloudflare, Hostinger, etc.) and add this CNAME record:
              </p>

              <div className="bg-black/60 border border-white/10 rounded-xl p-3.5 space-y-2">
                <div className="grid grid-cols-3 text-[11px] font-bold text-zinc-400 border-b border-white/10 pb-1.5">
                  <span>Type</span>
                  <span>Host / Name</span>
                  <span>Target / Points To</span>
                </div>
                <div className="grid grid-cols-3 text-xs font-mono text-white items-center">
                  <span className="text-amber-400 font-bold">CNAME</span>
                  <span className="text-zinc-200">www (or @)</span>
                  <div className="flex items-center gap-2 truncate">
                    <span className="truncate text-emerald-300 text-[11px]">ais-pre-ttqy2gcctldett6kscqan7-283554552925.europe-west2.run.app</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText('ais-pre-ttqy2gcctldett6kscqan7-283554552925.europe-west2.run.app');
                    setDomainCopied(true);
                    setTimeout(() => setDomainCopied(false), 2000);
                  }}
                  className="px-3.5 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{domainCopied ? 'Copied Target!' : 'Copy Target Hostname'}</span>
                </button>
              </div>
            </div>

            {/* Recommended Method: Cloudflare */}
            <div className="space-y-2 p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-zinc-300">
              <h4 className="font-bold text-amber-300 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>Recommended: Cloudflare (Free SSL & Instant Setup)</span>
              </h4>
              <ol className="list-decimal list-inside space-y-1 text-[11px] text-zinc-300 leading-relaxed">
                <li>Create a free account on <strong className="text-white">Cloudflare.com</strong> and add your domain.</li>
                <li>Go to <strong className="text-white">DNS &rarr; Records</strong> and add a <strong className="text-white">CNAME</strong> record pointing to <span className="text-amber-300 font-mono">ais-pre-ttqy2gcctldett6kscqan7-283554552925.europe-west2.run.app</span>.</li>
                <li>Leave the orange proxy cloud <strong className="text-white">ON (Proxied)</strong> for free automatic SSL.</li>
              </ol>
            </div>

            {/* Run on Your Own VPS or Node Server */}
            <div className="space-y-2 text-xs">
              <h4 className="font-bold text-white">2. Run on Your Own VPS / Server / Cloud</h4>
              <div className="p-3 bg-black/70 rounded-xl border border-white/10 font-mono text-[11px] text-zinc-300 space-y-1">
                <p className="text-zinc-500"># Download & run anywhere:</p>
                <p className="text-amber-300">unzip tumutendereze-sda-music-source.zip</p>
                <p className="text-emerald-300">npm install</p>
                <p className="text-emerald-300">npm run build</p>
                <p className="text-emerald-300">node server.ts</p>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => setShowDomainModal(false)}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-xl shadow-lg transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
