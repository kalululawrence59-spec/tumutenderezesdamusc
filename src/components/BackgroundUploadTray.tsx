import React, { useState, useEffect, useRef } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  X,
  ChevronDown,
  ChevronUp,
  Film,
  Image as ImageIcon,
  Loader2,
  Pause,
  Play,
  WifiOff,
  Copy,
  Check,
  Bell,
  Zap,
  ShieldCheck
} from 'lucide-react';
import { useMovies } from '../context/MovieContext';
import { useAuth } from '../context/AuthContext';
import {
  PersistentTopUploadSession,
  subscribeToPersistentUploads,
  pausePersistentUpload,
  resumePersistentUpload,
  dismissPersistentUpload,
  clearCompletedPersistentUploads,
  resumePersistedUploadsAfterPageRefresh,
  requestDeviceTopNotificationPermission
} from '../services/videoStorage';

export const BackgroundUploadTray: React.FC = () => {
  const {
    backgroundUploads,
    dismissBackgroundUpload,
    clearCompletedUploads,
    pauseBackgroundUpload,
    resumeBackgroundUpload
  } = useMovies();

  const { isAdmin, currentUser } = useAuth();
  const verifiedAdmin = isAdmin && Boolean(currentUser);

  const [persistentSessions, setPersistentSessions] = useState<PersistentTopUploadSession[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [attachedId, setAttachedId] = useState<string | null>(null);
  const [notifGranted, setNotifGranted] = useState<boolean>(
    typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
  );
  const reselectInputRef = useRef<HTMLInputElement | null>(null);
  const [reselectTargetId, setReselectTargetId] = useState<string | null>(null);

  useEffect(() => {
    if (!verifiedAdmin) {
      setPersistentSessions([]);
      return;
    }

    // Subscribe to persistent top-of-device upload sessions (survives page refresh & tab navigation)
    const unsubscribe = subscribeToPersistentUploads((sessions) => {
      setPersistentSessions([...sessions]);
    });

    // Automatically resume any unfinished uploads on page load / refresh (F5)
    resumePersistedUploadsAfterPageRefresh().catch(() => {});

    return () => {
      unsubscribe();
    };
  }, [verifiedAdmin]);

  // Merge persistent video sessions + any image background tasks from MovieContext
  const mergedTasks = React.useMemo(() => {
    const list: Array<{
      id: string;
      cleanName?: string;
      title: string;
      fileName: string;
      type: 'video' | 'image';
      progress: number;
      bytesTransferred?: number;
      totalBytes?: number;
      speedMBps?: number;
      timeRemainingSec?: number;
      status: 'uploading' | 'paused' | 'waiting_network' | 'resumed' | 'completed' | 'error';
      statusMessage?: string;
      resultUrl?: string;
      needsFileReselect?: boolean;
      isPersistentSession: boolean;
    }> = [];

    const seenNames = new Set<string>();

    for (const s of persistentSessions) {
      seenNames.add(s.cleanName);
      list.push({
        id: s.id,
        cleanName: s.cleanName,
        title: s.title,
        fileName: s.fileName,
        type: 'video',
        progress: s.percent,
        bytesTransferred: s.bytesTransferred,
        totalBytes: s.totalBytes,
        speedMBps: s.speedMBps,
        timeRemainingSec: s.timeRemainingSec,
        status: s.state,
        statusMessage: s.statusMessage,
        resultUrl: s.streamUrl,
        needsFileReselect: s.needsFileReselect,
        isPersistentSession: true
      });
    }

    for (const t of backgroundUploads) {
      const clean = t.fileName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '_')
        .replace(/_+/g, '_');
      if (seenNames.has(clean)) continue;
      list.push({
        id: t.id,
        title: t.title,
        fileName: t.fileName,
        type: t.type,
        progress: t.progress,
        bytesTransferred: t.bytesTransferred,
        totalBytes: t.totalBytes,
        speedMBps: t.speedMBps,
        timeRemainingSec: t.timeRemainingSec,
        status: t.status,
        statusMessage: t.statusMessage || t.errorMessage,
        resultUrl: t.resultUrl,
        isPersistentSession: false
      });
    }

    return list;
  }, [persistentSessions, backgroundUploads]);

  if (!verifiedAdmin || mergedTasks.length === 0) {
    return null;
  }

  const activeTasks = mergedTasks.filter(
    (t) =>
      t.status === 'uploading' ||
      t.status === 'resumed' ||
      t.status === 'paused' ||
      t.status === 'waiting_network'
  );
  const primaryTask = activeTasks[0] || mergedTasks[0];
  const completedCount = mergedTasks.filter((t) => t.status === 'completed').length;

  const formatMB = (bytes?: number) => {
    if (!bytes || bytes <= 0) return '0 MB';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  };

  const handlePause = (task: (typeof mergedTasks)[0]) => {
    if (task.isPersistentSession) {
      pausePersistentUpload(task.cleanName || task.id);
    } else {
      pauseBackgroundUpload(task.id);
    }
  };

  const handleResume = (task: (typeof mergedTasks)[0]) => {
    if (task.needsFileReselect) {
      setReselectTargetId(task.cleanName || task.id);
      reselectInputRef.current?.click();
      return;
    }
    if (task.isPersistentSession) {
      resumePersistentUpload(task.cleanName || task.id);
    } else {
      resumeBackgroundUpload(task.id);
    }
  };

  const handleDismiss = (task: (typeof mergedTasks)[0]) => {
    if (task.isPersistentSession) {
      dismissPersistentUpload(task.cleanName || task.id);
    } else {
      dismissBackgroundUpload(task.id);
    }
  };

  const handleClearAllCompleted = () => {
    clearCompletedPersistentUploads();
    clearCompletedUploads();
  };

  const handleGenerateAndAttachLink = (task: (typeof mergedTasks)[0]) => {
    if (!task.resultUrl) return;
    navigator.clipboard.writeText(task.resultUrl).catch(() => {});
    window.dispatchEvent(
      new CustomEvent('kazinga-apply-uploaded-link', {
        detail: {
          streamUrl: task.resultUrl,
          fileName: task.fileName,
          title: task.title
        }
      })
    );
    setAttachedId(task.id);
    setTimeout(() => setAttachedId(null), 3000);
  };

  const handleEnableDeviceTopBarNotifications = async () => {
    const granted = await requestDeviceTopNotificationPermission();
    setNotifGranted(granted);
  };

  return (
    <>
      {/* Hidden input if user ever needs to re-bind a huge file after browser cache wipe */}
      <input
        ref={reselectInputRef}
        type="file"
        accept="video/*,.mp4,.mkv,.webm,.mov"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && reselectTargetId) {
            resumePersistentUpload(reselectTargetId, file);
          }
          setReselectTargetId(null);
          e.target.value = '';
        }}
      />

      {/* PINNED TOP-OF-DEVICE LIVE UPLOAD STATUS BAR */}
      <div className="fixed top-0 left-0 right-0 z-[100] shadow-2xl pointer-events-auto">
        <div className="bg-[#090D16]/95 backdrop-blur-xl border-b border-emerald-500/30 text-white">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            {/* Left: Live Status Icon + File Name + Progress Percentage */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {primaryTask.status === 'completed' ? (
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              ) : primaryTask.status === 'waiting_network' ? (
                <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0 animate-pulse">
                  <WifiOff className="w-4 h-4" />
                </div>
              ) : primaryTask.status === 'paused' ? (
                <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-300 shrink-0">
                  <Pause className="w-4 h-4" />
                </div>
              ) : (
                <div className="w-7 h-7 rounded-lg bg-red-600/25 border border-red-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <Loader2 className="w-4 h-4 animate-spin" />
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-black text-[10px] uppercase tracking-wider shrink-0">
                    {primaryTask.status === 'completed'
                      ? '100% Uploaded'
                      : primaryTask.status === 'waiting_network'
                        ? `Offline @ ${primaryTask.progress}%`
                        : primaryTask.status === 'paused'
                          ? `Paused @ ${primaryTask.progress}%`
                          : `Uploading ${primaryTask.progress}%`}
                  </span>
                  <span className="font-bold text-white truncate max-w-[180px] sm:max-w-xs">
                    {primaryTask.title}
                  </span>
                  {primaryTask.totalBytes ? (
                    <span className="text-[11px] font-mono text-zinc-300 hidden md:inline">
                      ({formatMB(primaryTask.bytesTransferred)} / {formatMB(primaryTask.totalBytes)})
                    </span>
                  ) : null}
                  {primaryTask.speedMBps &&
                  (primaryTask.status === 'uploading' || primaryTask.status === 'resumed') ? (
                    <span className="text-[11px] font-mono text-emerald-400 font-bold hidden sm:inline">
                      • {primaryTask.speedMBps} MB/s
                      {primaryTask.timeRemainingSec ? ` (~${primaryTask.timeRemainingSec}s)` : ''}
                    </span>
                  ) : null}
                </div>

                <p className="text-[10px] text-zinc-400 truncate">
                  {primaryTask.status === 'waiting_network'
                    ? `Network disconnected at ${primaryTask.progress}% — Will auto-resume from ${formatMB(primaryTask.bytesTransferred)} when online`
                    : primaryTask.status === 'completed'
                      ? 'Upload 100% finished in background! Click "Generate / Use Link" or "Copy Link".'
                      : 'Running at top of device (stays active on page refresh or when switching apps)'}
                </p>
              </div>
            </div>

            {/* Right: Controls (Pause / Resume / Generate Link / Device Notification / Expand) */}
            <div className="flex items-center gap-1.5 shrink-0">
              {primaryTask.status !== 'completed' && (
                primaryTask.status === 'paused' || primaryTask.status === 'waiting_network' ? (
                  <button
                    type="button"
                    onClick={() => handleResume(primaryTask)}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black text-[11px] flex items-center gap-1 transition shadow-md"
                  >
                    <Play className="w-3 h-3 fill-black" />
                    <span>Resume ({primaryTask.progress}%)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handlePause(primaryTask)}
                    className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-amber-300 font-bold text-[11px] flex items-center gap-1 transition"
                  >
                    <Pause className="w-3 h-3" />
                    <span className="hidden sm:inline">Pause</span>
                  </button>
                )
              )}

              {primaryTask.status === 'completed' && primaryTask.resultUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => handleGenerateAndAttachLink(primaryTask)}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[11px] flex items-center gap-1 transition shadow-lg shadow-emerald-950/50"
                  >
                    {attachedId === primaryTask.id ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>Link Attached!</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-3 h-3" />
                        <span>Generate / Attach Link</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(primaryTask.resultUrl!);
                      setCopiedId(primaryTask.id);
                      setTimeout(() => setCopiedId(null), 2000);
                    }}
                    className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-emerald-300 font-bold text-[11px] flex items-center gap-1 transition"
                  >
                    {copiedId === primaryTask.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span className="hidden sm:inline">
                      {copiedId === primaryTask.id ? 'Copied!' : 'Copy'}
                    </span>
                  </button>
                </>
              )}

              {/* Enable Device System Notification Bar button if not granted yet */}
              {!notifGranted && typeof window !== 'undefined' && 'Notification' in window && (
                <button
                  type="button"
                  onClick={handleEnableDeviceTopBarNotifications}
                  className="px-2 py-1 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/30 text-blue-300 font-bold text-[10px] flex items-center gap-1 transition"
                  title="Show live upload progress in your phone/device top system notification bar when leaving Chrome"
                >
                  <Bell className="w-3 h-3" />
                  <span className="hidden lg:inline">Pin to Device Notification Bar</span>
                </button>
              )}

              {notifGranted && (
                <span
                  className="hidden xl:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10px] text-emerald-300 font-semibold"
                  title="Upload stays visible in your device's system notification bar when you leave Chrome"
                >
                  <ShieldCheck className="w-3 h-3" />
                  <span>Top Device Bar Active</span>
                </span>
              )}

              <button
                type="button"
                onClick={() => setIsExpanded(!isExpanded)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-zinc-300 hover:text-white transition"
                title={isExpanded ? 'Hide upload details' : 'Show all uploads'}
              >
                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => handleDismiss(primaryTask)}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-zinc-400 hover:text-red-300 transition"
                title="Dismiss upload"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Full-Width Glowing Progress Strip at the Top Edge of the Device */}
          <div className="w-full bg-white/10 h-1.5 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                primaryTask.status === 'completed'
                  ? 'bg-emerald-500'
                  : primaryTask.status === 'error'
                    ? 'bg-red-500'
                    : primaryTask.status === 'waiting_network' || primaryTask.status === 'paused'
                      ? 'bg-amber-500'
                      : 'bg-gradient-to-r from-red-500 via-amber-400 to-emerald-400'
              }`}
              style={{ width: `${Math.max(2, primaryTask.progress)}%` }}
            />
          </div>

          {/* Expandable Drawer for Multiple Uploads or Detailed Byte Stats */}
          {isExpanded && (
            <div className="max-w-4xl mx-auto px-4 py-3 border-t border-white/10 bg-[#0B0F17]/95 space-y-2.5 max-h-72 overflow-y-auto">
              <div className="flex items-center justify-between text-[11px] text-zinc-400 pb-1 border-b border-white/10">
                <span className="font-bold text-white">
                  Active & Completed Background Uploads ({mergedTasks.length})
                </span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearAllCompleted}
                    className="text-emerald-400 hover:text-emerald-300 font-bold"
                  >
                    Clear Completed ({completedCount})
                  </button>
                )}
              </div>

              {mergedTasks.map((task) => (
                <div
                  key={task.id}
                  className="p-2.5 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {task.type === 'video' ? (
                      <Film className="w-4 h-4 text-red-400 shrink-0" />
                    ) : (
                      <ImageIcon className="w-4 h-4 text-amber-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">{task.title}</p>
                      <p className="text-[10px] text-zinc-400 truncate">
                        {task.totalBytes
                          ? `${formatMB(task.bytesTransferred)} / ${formatMB(task.totalBytes)} (${task.progress}%)`
                          : `${task.progress}%`}{' '}
                        {task.statusMessage ? `• ${task.statusMessage}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {task.status !== 'completed' && (
                      task.status === 'paused' || task.status === 'waiting_network' ? (
                        <button
                          type="button"
                          onClick={() => handleResume(task)}
                          className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold text-[10px] flex items-center gap-1"
                        >
                          <Play className="w-2.5 h-2.5 fill-black" />
                          <span>Resume</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePause(task)}
                          className="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-amber-300 font-bold text-[10px] flex items-center gap-1"
                        >
                          <Pause className="w-2.5 h-2.5" />
                          <span>Pause</span>
                        </button>
                      )
                    )}

                    {task.status === 'completed' && task.resultUrl && (
                      <button
                        type="button"
                        onClick={() => handleGenerateAndAttachLink(task)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[10px] flex items-center gap-1"
                      >
                        <Zap className="w-2.5 h-2.5" />
                        <span>{attachedId === task.id ? 'Attached!' : 'Generate & Attach Link'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDismiss(task)}
                      className="p-1 rounded hover:bg-white/10 text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Spacer when the Top-of-Device Upload Bar is visible so it never overlaps the top Navbar */}
      <div className="h-12" />
    </>
  );
};
