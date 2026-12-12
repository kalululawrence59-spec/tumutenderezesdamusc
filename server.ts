import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execSync, execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { initializeApp, getApps } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  limit
} from 'firebase/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const UPLOAD_DIR = path.join(__dirname, 'uploads', 'videos');
const IMAGE_UPLOAD_DIR = path.join(__dirname, 'uploads', 'images');
const BOOTSTRAP_ADMIN_EMAIL = 'kalululawrence59@gmail.com';
const DEFAULT_ADSENSE_PUBLISHER_ID = 'pub-6914600970998193';

// Ensure upload directories exist
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}
if (!fs.existsSync(IMAGE_UPLOAD_DIR)) {
  fs.mkdirSync(IMAGE_UPLOAD_DIR, { recursive: true });
}

interface FirebaseAppletCfg {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

// Initialize Firestore read bridge for persistent cross-container media_blobs streaming
let firestoreDb: ReturnType<typeof getFirestore> | null = null;
let firebaseAppletConfig: FirebaseAppletCfg = {};
try {
  const cfgPath = path.join(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const fbCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    firebaseAppletConfig = fbCfg || {};
    if (fbCfg?.projectId && fbCfg?.firestoreDatabaseId) {
      const fbApp = getApps().length ? getApps()[0] : initializeApp(fbCfg);
      firestoreDb = getFirestore(fbApp, fbCfg.firestoreDatabaseId);
    }
  }
} catch (err) {
  console.warn('Firestore media bridge initialization warning:', err);
}

interface VerifiedAdminIdentity {
  uid: string;
  email: string;
}

type AdminVerificationResult =
  | { ok: true; status: 200; admin: VerifiedAdminIdentity }
  | { ok: false; status: 401 | 403 | 500; error: string };

const verifiedAdminCache = new Map<string, { admin: VerifiedAdminIdentity; expiresAt: number }>();

function decodeJwtPayloadUnsafe(token: string): Record<string, any> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const json = Buffer.from(padded, 'base64').toString('utf8');
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function extractBearerToken(req: express.Request): string | null {
  const rawAuth = req.headers.authorization;
  if (typeof rawAuth !== 'string') return null;
  const match = rawAuth.match(/^Bearer\s+(.+)$/i);
  return match && match[1] ? match[1].trim() : null;
}

async function verifyFirebaseAdminRequest(req: express.Request): Promise<AdminVerificationResult> {
  const token = extractBearerToken(req);
  if (!token) {
    return { ok: false, status: 401, error: 'Authentication required: Missing Bearer ID token.' };
  }

  const jwtPayload = decodeJwtPayloadUnsafe(token);
  if (!jwtPayload) {
    return { ok: false, status: 401, error: 'Invalid authentication token format.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof jwtPayload.exp === 'number' && jwtPayload.exp <= nowSec) {
    return { ok: false, status: 401, error: 'Authentication token expired. Please sign in again.' };
  }

  if (firebaseAppletConfig.projectId) {
    const expectedIss = `https://securetoken.google.com/${firebaseAppletConfig.projectId}`;
    if (jwtPayload.aud !== firebaseAppletConfig.projectId || jwtPayload.iss !== expectedIss) {
      return { ok: false, status: 401, error: 'Authentication token does not belong to this Firebase project.' };
    }
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const cached = verifiedAdminCache.get(tokenHash);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, status: 200, admin: cached.admin };
  }

  if (!firebaseAppletConfig.apiKey || !firebaseAppletConfig.projectId || !firebaseAppletConfig.firestoreDatabaseId) {
    return { ok: false, status: 500, error: 'Server Firebase authentication configuration is unavailable.' };
  }

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseAppletConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token })
      }
    );

    if (!lookupRes.ok) {
      return { ok: false, status: 401, error: 'Invalid or revoked Firebase authentication token.' };
    }

    const lookupData: any = await lookupRes.json();
    const userRecord = Array.isArray(lookupData?.users) ? lookupData.users[0] : null;
    if (!userRecord || !userRecord.localId || userRecord.disabled) {
      return { ok: false, status: 401, error: 'Authenticated Firebase user account is unavailable or disabled.' };
    }

    const uid = String(userRecord.localId);
    const email = String(userRecord.email || '').toLowerCase();
    const emailVerified = Boolean(userRecord.emailVerified);

    let isAdminUser = email === BOOTSTRAP_ADMIN_EMAIL && emailVerified;

    if (!isAdminUser) {
      // Verify trusted /admins/{uid} entry in Firestore using caller's verified ID token
      const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseAppletConfig.projectId
      )}/databases/${encodeURIComponent(
        firebaseAppletConfig.firestoreDatabaseId
      )}/documents/admins/${encodeURIComponent(uid)}`;

      const adminDocRes = await fetch(adminDocUrl, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (adminDocRes.ok) {
        isAdminUser = true;
      }
    }

    if (!isAdminUser) {
      return {
        ok: false,
        status: 403,
        error: 'Forbidden: Administrator privileges are required for this action.'
      };
    }

    const expMs = typeof jwtPayload.exp === 'number' ? jwtPayload.exp * 1000 : Date.now() + 60_000;
    const cacheUntil = Math.min(expMs - 5_000, Date.now() + 60_000);
    const adminIdentity: VerifiedAdminIdentity = { uid, email };
    if (cacheUntil > Date.now()) {
      if (verifiedAdminCache.size >= 200) {
        const oldestKey = verifiedAdminCache.keys().next().value;
        if (oldestKey) verifiedAdminCache.delete(oldestKey);
      }
      verifiedAdminCache.set(tokenHash, { admin: adminIdentity, expiresAt: cacheUntil });
    }

    return { ok: true, status: 200, admin: adminIdentity };
  } catch (err) {
    console.warn('Firebase admin verification warning:', err);
    return { ok: false, status: 401, error: 'Failed to verify administrator authentication token.' };
  }
}

async function requireAdminAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const result = await verifyFirebaseAdminRequest(req);
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  (req as express.Request & { verifiedAdmin?: VerifiedAdminIdentity }).verifiedAdmin = result.admin;
  next();
}

interface CloudBlobMeta {
  id: string;
  fileName: string;
  mimeType: string;
  totalSize: number;
  chunkSize: number;
  totalChunks: number;
  mediaType: string;
  createdAt?: string;
}

const cloudBlobMetaCache = new Map<string, { meta: CloudBlobMeta; expiresAt: number }>();
const cloudChunkCache = new Map<string, { buf: Buffer; expiresAt: number }>();
const hydratingBlobs = new Set<string>();

function getCachedCloudMeta(key: string): CloudBlobMeta | null {
  const entry = cloudBlobMetaCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cloudBlobMetaCache.delete(key);
    return null;
  }
  return entry.meta;
}

function setCachedCloudMeta(meta: CloudBlobMeta) {
  const expiresAt = Date.now() + 5 * 60 * 1000;
  cloudBlobMetaCache.set(`id:${meta.id}`, { meta, expiresAt });
  if (meta.fileName) {
    cloudBlobMetaCache.set(`name:${meta.fileName}`, { meta, expiresAt });
    cloudBlobMetaCache.set(`name:${sanitizeFilename(meta.fileName)}`, { meta, expiresAt });
  }
}

async function resolveCloudBlobMeta(rawFilename: string, cloudBlobId?: string): Promise<CloudBlobMeta | null> {
  if (!firestoreDb) return null;

  const cleanBlobId = (cloudBlobId || '').trim();
  if (cleanBlobId && /^[a-zA-Z0-9_\-]+$/.test(cleanBlobId)) {
    const cached = getCachedCloudMeta(`id:${cleanBlobId}`);
    if (cached) return cached;
    try {
      const snap = await getDoc(doc(firestoreDb, 'media_blobs', cleanBlobId));
      if (snap.exists()) {
        const meta = { id: snap.id, ...(snap.data() as Omit<CloudBlobMeta, 'id'>) };
        setCachedCloudMeta(meta);
        return meta;
      }
    } catch (err) {
      console.warn('Cloud blob lookup by id warning:', err);
    }
  }

  let decoded = rawFilename || '';
  try {
    decoded = decodeURIComponent(decoded);
  } catch (_) {}
  const baseRaw = path.basename(decoded.trim());
  const safeName = baseRaw ? sanitizeFilename(baseRaw) : '';

  for (const cand of [baseRaw, safeName]) {
    if (!cand) continue;
    const cached = getCachedCloudMeta(`name:${cand}`);
    if (cached) return cached;
  }

  for (const cand of Array.from(new Set([safeName, baseRaw].filter(Boolean)))) {
    try {
      const q = query(collection(firestoreDb, 'media_blobs'), where('fileName', '==', cand), limit(1));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const d = snap.docs[0];
        const meta = { id: d.id, ...(d.data() as Omit<CloudBlobMeta, 'id'>) };
        setCachedCloudMeta(meta);
        return meta;
      }
    } catch (err) {
      console.warn('Cloud blob query warning:', err);
    }
  }

  return null;
}

async function fetchCloudChunkBuffer(blobId: string, chunkIndex: number): Promise<Buffer | null> {
  if (!firestoreDb) return null;
  const cacheKey = `${blobId}:${chunkIndex}`;
  const cached = cloudChunkCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.buf;
  }

  try {
    const chunkSnap = await getDoc(doc(firestoreDb, 'media_blobs', blobId, 'chunks', String(chunkIndex)));
    if (!chunkSnap.exists()) return null;
    const rawData: any = chunkSnap.data()?.data;
    if (!rawData) return null;

    let buf: Buffer;
    if (Buffer.isBuffer(rawData)) {
      buf = rawData;
    } else if (typeof rawData.toUint8Array === 'function') {
      buf = Buffer.from(rawData.toUint8Array());
    } else if (rawData instanceof Uint8Array) {
      buf = Buffer.from(rawData);
    } else {
      return null;
    }

    if (cloudChunkCache.size >= 60) {
      const oldestKey = cloudChunkCache.keys().next().value;
      if (oldestKey) cloudChunkCache.delete(oldestKey);
    }
    cloudChunkCache.set(cacheKey, { buf, expiresAt: Date.now() + 5 * 60 * 1000 });
    return buf;
  } catch (err) {
    console.warn(`Cloud chunk ${blobId}/${chunkIndex} read warning:`, err);
    return null;
  }
}

async function hydrateCloudBlobToDisk(meta: CloudBlobMeta, targetDir: string, diskFileName: string): Promise<void> {
  if (!firestoreDb || hydratingBlobs.has(meta.id)) return;
  const finalPath = path.join(targetDir, path.basename(diskFileName));
  if (fs.existsSync(finalPath)) return;
  if (meta.totalSize > 75 * 1024 * 1024) return;

  hydratingBlobs.add(meta.id);
  const tmpPath = path.join(targetDir, `.hydrating_${meta.id}_${Date.now()}`);
  try {
    const ws = fs.createWriteStream(tmpPath);
    for (let i = 0; i < meta.totalChunks; i++) {
      const buf = await fetchCloudChunkBuffer(meta.id, i);
      if (!buf) {
        throw new Error(`Missing chunk ${i} during hydration`);
      }
      if (!ws.write(buf)) {
        await new Promise<void>((resolve) => ws.once('drain', resolve));
      }
    }
    await new Promise<void>((resolve, reject) => {
      ws.end(() => resolve());
      ws.on('error', reject);
    });
    if (!fs.existsSync(finalPath)) {
      fs.renameSync(tmpPath, finalPath);
    } else {
      try { fs.unlinkSync(tmpPath); } catch (_) {}
    }
  } catch (err) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch (_) {}
  } finally {
    hydratingBlobs.delete(meta.id);
  }
}

async function writeCloudChunksRange(
  res: express.Response,
  meta: CloudBlobMeta,
  start: number,
  end: number
): Promise<void> {
  let aborted = false;
  const onClose = () => {
    aborted = true;
  };
  res.on('close', onClose);

  try {
    const chunkSize = meta.chunkSize;
    const firstChunk = Math.floor(start / chunkSize);
    const lastChunk = Math.floor(end / chunkSize);

    for (let idx = firstChunk; idx <= lastChunk; idx++) {
      if (aborted || res.writableEnded) break;
      const chunkBuf = await fetchCloudChunkBuffer(meta.id, idx);
      if (!chunkBuf) break;

      const chunkGlobalStart = idx * chunkSize;
      const sliceStart = Math.max(0, start - chunkGlobalStart);
      const sliceEnd = Math.min(chunkBuf.length, end - chunkGlobalStart + 1);
      if (sliceEnd <= sliceStart) continue;

      const outBuf = sliceStart === 0 && sliceEnd === chunkBuf.length
        ? chunkBuf
        : chunkBuf.subarray(sliceStart, sliceEnd);

      if (!res.write(outBuf)) {
        await new Promise<void>((resolve) => {
          const done = () => {
            res.off('drain', done);
            res.off('close', done);
            resolve();
          };
          res.once('drain', done);
          res.once('close', done);
        });
      }
    }
  } finally {
    res.off('close', onClose);
    if (!res.writableEnded) {
      res.end();
    }
  }
}

function sanitizeFilename(name: string): string {
  let clean = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');

  if (!clean) {
    clean = `track_${Date.now()}.mp3`;
  }
  // Preserve audio and video extensions without forcing .mp4 on audio
  if (!/\.(mp4|webm|mkv|mov|ogg|mp3|wav|m4a|aac|flac|weba)$/i.test(clean)) {
    clean += '.mp4';
  }
  return clean;
}

function getMimeType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case '.mp3':
      return 'audio/mpeg';
    case '.wav':
      return 'audio/wav';
    case '.m4a':
      return 'audio/mp4';
    case '.aac':
      return 'audio/aac';
    case '.flac':
      return 'audio/flac';
    case '.weba':
      return 'audio/webm';
    case '.webm':
      return 'video/webm';
    case '.ogg':
      return 'audio/ogg';
    case '.mov':
      return 'video/quicktime';
    case '.mkv':
      return 'video/x-matroska';
    default:
      return 'video/mp4';
  }
}

function normalizeServedMimeType(mimeType: string | undefined | null, filename: string): string {
  const raw = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (!raw || raw === 'application/octet-stream' || raw === 'binary/octet-stream') {
    return getMimeType(filename);
  }
  if (raw === 'audio/x-m4a' || raw === 'audio/m4a' || raw === 'audio/mp4a-latm') {
    return 'audio/mp4';
  }
  if (raw === 'audio/mp3') return 'audio/mpeg';
  if (raw === 'audio/x-wav') return 'audio/wav';
  if (raw === 'video/x-m4v') return 'video/mp4';
  return raw;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Production HTTPS redirect & security headers (Cloud Run behind HTTPS Load Balancer)
  app.use((req, res, next) => {
    const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
    const hostHeader = String(req.headers['x-forwarded-host'] || req.get('host') || '').trim();
    if (
      process.env.NODE_ENV === 'production' &&
      protoHeader === 'http' &&
      hostHeader &&
      !hostHeader.startsWith('localhost') &&
      !hostHeader.startsWith('127.0.0.1') &&
      req.path !== '/api/health'
    ) {
      res.redirect(301, `https://${hostHeader}${req.originalUrl}`);
      return;
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    if (req.secure || protoHeader === 'https') {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  // API health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'tumutendereze-sda-music-api', timestamp: new Date().toISOString() });
  });

  // Track active/interrupted upload sessions by safeName -> expected totalSize
  const uploadSessions = new Map<string, { totalSize: number; updatedAt: number }>();

  // CORS & Cross-Origin-Resource-Policy headers for media streaming and resumable uploads
  app.use('/api/videos', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, DELETE, OPTIONS');
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Authorization, Content-Type, Range, X-File-Name, X-Upload-Offset, X-Total-Size'
    );
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Length, Accept-Ranges, Content-Disposition');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use('/api/images', (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-File-Name');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  /**
   * 0. Resumable Upload Status Endpoint (Admin Only)
   * Returns exact bytes already written on server disk so interrupted uploads resume from where they stopped.
   */
  app.get('/api/videos/upload-status', requireAdminAuth, (req, res) => {
    const rawName = (req.query.filename as string) || (req.headers['x-file-name'] as string) || '';
    if (!rawName) {
      res.status(400).json({ error: 'Missing filename parameter' });
      return;
    }

    const safeName = sanitizeFilename(rawName);
    const filePath = path.join(UPLOAD_DIR, safeName);
    const expectedTotal = Number(req.query.totalSize || req.headers['x-total-size'] || 0);
    const session = uploadSessions.get(safeName);
    const targetTotal = expectedTotal || session?.totalSize || 0;

    if (!fs.existsSync(filePath)) {
      res.json({
        exists: false,
        fileName: safeName,
        uploadedBytes: 0,
        totalSize: targetTotal,
        isComplete: false,
        streamUrl: `/api/videos/stream/${encodeURIComponent(safeName)}`
      });
      return;
    }

    try {
      const stat = fs.statSync(filePath);
      const currentSize = stat.size;
      const isComplete = targetTotal > 0 ? currentSize >= targetTotal : currentSize > 0;
      res.json({
        exists: true,
        fileName: safeName,
        uploadedBytes: currentSize,
        totalSize: targetTotal || currentSize,
        isComplete,
        streamUrl: `/api/videos/stream/${encodeURIComponent(safeName)}`,
        storagePath: `server://uploads/videos/${safeName}`
      });
    } catch (err) {
      res.json({
        exists: false,
        fileName: safeName,
        uploadedBytes: 0,
        totalSize: targetTotal,
        isComplete: false,
        streamUrl: `/api/videos/stream/${encodeURIComponent(safeName)}`
      });
    }
  });

  /**
   * 1. High-Speed Resumable Binary Stream / Chunk Upload Endpoint (Built-In Server Store — Verified Admin Only)
   * Supports writing from byte 0 or resuming/appending from any exact byte offset (`offset`) after network disconnect.
   */
  app.post('/api/videos/upload', requireAdminAuth, (req, res) => {

    const rawName = (req.query.filename as string) || (req.headers['x-file-name'] as string) || `movie_${Date.now()}.mp4`;
    const safeName = sanitizeFilename(rawName);
    const filePath = path.join(UPLOAD_DIR, safeName);

    const rawOffset = req.query.offset ?? req.headers['x-upload-offset'] ?? 0;
    const rawTotal = req.query.totalSize ?? req.headers['x-total-size'] ?? 0;
    let offset = Math.max(0, Number(rawOffset) || 0);
    const totalSize = Math.max(0, Number(rawTotal) || 0);

    if (totalSize > 0) {
      uploadSessions.set(safeName, { totalSize, updatedAt: Date.now() });
    }

    const fileExists = fs.existsSync(filePath);
    if (offset > 0 && fileExists) {
      const existingSize = fs.statSync(filePath).size;
      if (offset > existingSize) {
        offset = existingSize;
      }
    } else if (offset > 0 && !fileExists) {
      offset = 0;
    }

    // Use 4MB write buffer (highWaterMark) for maximum disk throughput and resumable r+ byte positioning
    const writeStream = fs.createWriteStream(
      filePath,
      offset > 0 && fileExists
        ? { flags: 'r+', start: offset, highWaterMark: 4 * 1024 * 1024 }
        : { flags: 'w', highWaterMark: 4 * 1024 * 1024 }
    );

    let chunkBytesWritten = 0;

    req.on('data', (chunk: Buffer) => {
      chunkBytesWritten += chunk.length;
    });

    req.pipe(writeStream);

    writeStream.on('finish', () => {
      let totalBytesOnDisk = offset + chunkBytesWritten;
      try {
        if (fs.existsSync(filePath)) {
          totalBytesOnDisk = fs.statSync(filePath).size;
        }
      } catch (_) {}

      const isComplete = totalSize > 0 ? totalBytesOnDisk >= totalSize : true;
      if (isComplete) {
        uploadSessions.delete(safeName);
      }

      const streamPath = `/api/videos/stream/${encodeURIComponent(safeName)}`;
      if (!res.headersSent) {
        res.status(200).json({
          success: true,
          fileName: safeName,
          storagePath: `server://uploads/videos/${safeName}`,
          chunkBytes: chunkBytesWritten,
          uploadedBytes: totalBytesOnDisk,
          totalSize: totalSize || totalBytesOnDisk,
          isComplete,
          size: totalBytesOnDisk,
          streamUrl: streamPath
        });
      }
    });

    req.on('aborted', () => {
      try {
        writeStream.end();
      } catch (_) {}
    });

    writeStream.on('error', (err) => {
      console.error('Server video upload write error:', err);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to write video file to server disk.' });
      }
    });
  });

  function resolveUploadedMediaFile(rawParam: string): { filePath: string; resolvedName: string } | null {
    let decoded = rawParam;
    try {
      decoded = decodeURIComponent(rawParam);
    } catch (_) {}
    decoded = decoded.trim();
    if (!decoded) return null;

    const baseRaw = path.basename(decoded);
    const safeName = sanitizeFilename(baseRaw);
    const baseNoExt = safeName.replace(/\.[a-z0-9]+$/i, '');

    const directCandidates = [
      baseRaw,
      safeName,
      `${baseNoExt}.mp3`,
      `${baseNoExt}.m4a`,
      `${baseNoExt}.wav`,
      `${baseNoExt}.aac`,
      `${baseNoExt}.ogg`,
      `${baseNoExt}.flac`,
      `${baseNoExt}.weba`,
      `${baseNoExt}.mp4`,
      `${baseNoExt}.webm`,
      `${baseNoExt}.mov`,
      `${baseNoExt}.mkv`
    ];

    for (const cand of directCandidates) {
      if (!cand) continue;
      const testPath = path.join(UPLOAD_DIR, path.basename(cand));
      if (fs.existsSync(testPath) && fs.statSync(testPath).isFile()) {
        return { filePath: testPath, resolvedName: path.basename(cand) };
      }
    }

    // Fallback: match normalized stem across files currently in UPLOAD_DIR
    try {
      const entries = fs.readdirSync(UPLOAD_DIR);
      const normalizedTarget = baseNoExt.toLowerCase();
      for (const entry of entries) {
        const entrySanitizedStem = sanitizeFilename(entry).replace(/\.[a-z0-9]+$/i, '').toLowerCase();
        if (entry === baseRaw || sanitizeFilename(entry) === safeName || (normalizedTarget && entrySanitizedStem === normalizedTarget)) {
          const testPath = path.join(UPLOAD_DIR, entry);
          if (fs.existsSync(testPath) && fs.statSync(testPath).isFile()) {
            return { filePath: testPath, resolvedName: entry };
          }
        }
      }
    } catch (_) {}

    return null;
  }

  /**
   * 2. HTTP 206 Byte-Range Media Streaming Endpoint (Audio & Video)
   * Supports instant seeking, scrubbing, HEAD probes, cross-site playback,
   * and automatic Firestore `media_blobs` recovery when container disk is cold.
   */
  app.get('/api/videos/stream/:filename', async (req, res) => {
    const resolved = resolveUploadedMediaFile(req.params.filename || '');
    const range = req.headers.range;

    const sendStreamHeaders = (statusCode: number, contentType: string, totalSize: number, startByte?: number, endByte?: number) => {
      const headers: Record<string, string | number> = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Range',
        'Access-Control-Expose-Headers': 'Content-Range, Content-Length, Accept-Ranges',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'Accept-Ranges': 'bytes',
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=86400'
      };
      if (statusCode === 206 && startByte !== undefined && endByte !== undefined) {
        headers['Content-Range'] = `bytes ${startByte}-${endByte}/${totalSize}`;
        headers['Content-Length'] = endByte - startByte + 1;
      } else {
        headers['Content-Length'] = totalSize;
      }
      res.writeHead(statusCode, headers);
    };

    const parseByteRange = (totalSize: number): { status: 200 | 206 | 416; start: number; end: number } => {
      if (totalSize === 0) {
        return { status: 200, start: 0, end: -1 };
      }
      if (!range || typeof range !== 'string' || !range.startsWith('bytes=')) {
        return { status: 200, start: 0, end: totalSize - 1 };
      }
      const rangeSpec = range.replace(/^bytes=/, '').split(',')[0].trim();
      const parts = rangeSpec.split('-');
      let start: number;
      let end: number;

      if (parts[0] === '') {
        const suffixLen = parseInt(parts[1], 10);
        if (isNaN(suffixLen) || suffixLen <= 0) {
          return { status: 416, start: 0, end: 0 };
        }
        start = Math.max(0, totalSize - suffixLen);
        end = totalSize - 1;
      } else {
        start = parseInt(parts[0], 10);
        const rawEnd = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;
        if (isNaN(start) || start < 0 || start >= totalSize || (parts[1] && isNaN(rawEnd))) {
          return { status: 416, start: 0, end: 0 };
        }
        end = Math.min(totalSize - 1, rawEnd);
      }

      if (start > end) {
        return { status: 416, start: 0, end: 0 };
      }
      return { status: 206, start, end };
    };

    if (resolved) {
      const { filePath, resolvedName } = resolved;
      const stat = fs.statSync(filePath);
      const fileSize = stat.size;
      const contentType = getMimeType(resolvedName);
      const parsedRange = parseByteRange(fileSize);

      if (parsedRange.status === 416) {
        res.status(416).setHeader('Content-Range', `bytes */${fileSize}`).end();
        return;
      }

      if (fileSize === 0) {
        sendStreamHeaders(200, contentType, 0);
        res.end();
        return;
      }

      if (parsedRange.status === 206) {
        sendStreamHeaders(206, contentType, fileSize, parsedRange.start, parsedRange.end);
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        const fileStream = fs.createReadStream(filePath, { start: parsedRange.start, end: parsedRange.end });
        fileStream.on('error', () => {
          if (!res.writableEnded) res.end();
        });
        res.on('close', () => fileStream.destroy());
        fileStream.pipe(res);
      } else {
        sendStreamHeaders(200, contentType, fileSize);
        if (req.method === 'HEAD') {
          res.end();
          return;
        }
        const fileStream = fs.createReadStream(filePath);
        fileStream.on('error', () => {
          if (!res.writableEnded) res.end();
        });
        res.on('close', () => fileStream.destroy());
        fileStream.pipe(res);
      }
      return;
    }

    // Fallback: serve directly from Firestore persistent media_blobs chunks (cross-host / post-restart)
    const cloudMeta = await resolveCloudBlobMeta(req.params.filename || '', String(req.query.cloudBlob || ''));
    if (!cloudMeta || cloudMeta.totalSize < 0) {
      res.status(404).json({ error: 'Media stream file not found on server store.' });
      return;
    }

    const totalSize = cloudMeta.totalSize;
    const contentType = normalizeServedMimeType(cloudMeta.mimeType, cloudMeta.fileName || req.params.filename || '');
    const parsedRange = parseByteRange(totalSize);

    if (parsedRange.status === 416) {
      res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
      return;
    }

    if (totalSize === 0) {
      sendStreamHeaders(200, contentType, 0);
      res.end();
      return;
    }

    if (parsedRange.status === 206) {
      sendStreamHeaders(206, contentType, totalSize, parsedRange.start, parsedRange.end);
    } else {
      sendStreamHeaders(200, contentType, totalSize);
    }

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    // Hydrate local disk asynchronously for near-zero-latency subsequent range requests
    hydrateCloudBlobToDisk(cloudMeta, UPLOAD_DIR, sanitizeFilename(cloudMeta.fileName || req.params.filename || 'track.mp3')).catch(() => {});

    await writeCloudChunksRange(res, cloudMeta, parsedRange.start, parsedRange.end);
  });

  /**
   * 2b. Direct Media File Download Endpoint (Audio & Video)
   * Triggers attachment download with proper filename, audio/video MIME type, and Content-Length.
   */
  app.get('/api/videos/download/:filename', async (req, res) => {
    const rawParam = decodeURIComponent(req.params.filename || '').trim();
    const resolved = resolveUploadedMediaFile(rawParam);

    if (resolved) {
      const { filePath, resolvedName } = resolved;
      const realExt = path.extname(resolvedName) || '.mp3';
      const rawTitle = req.query.title ? String(req.query.title).trim() : '';
      let downloadTitle = resolvedName;
      if (rawTitle) {
        const cleanedTitle = rawTitle.replace(/[^a-zA-Z0-9._\-\s()]/g, '_').replace(/\s+/g, ' ').trim();
        downloadTitle = /\.[a-z0-9]{2,5}$/i.test(cleanedTitle) ? cleanedTitle : `${cleanedTitle}${realExt}`;
      }

      const stat = fs.statSync(filePath);
      res.writeHead(200, {
        'Access-Control-Allow-Origin': '*',
        'Cross-Origin-Resource-Policy': 'cross-origin',
        'Content-Length': stat.size,
        'Content-Type': getMimeType(resolvedName),
        'Content-Disposition': `attachment; filename="${downloadTitle.replace(/"/g, '')}"`,
        'Cache-Control': 'no-store'
      });
      const rs = fs.createReadStream(filePath);
      rs.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      res.on('close', () => rs.destroy());
      rs.pipe(res);
      return;
    }

    const cloudMeta = await resolveCloudBlobMeta(rawParam, String(req.query.cloudBlob || ''));
    if (!cloudMeta || cloudMeta.totalSize <= 0) {
      res.status(404).json({ error: 'Media file not found on server store.' });
      return;
    }

    const safeName = sanitizeFilename(cloudMeta.fileName || rawParam);
    const realExt = path.extname(safeName) || '.mp3';
    const rawTitle = req.query.title ? String(req.query.title).trim() : '';
    let downloadTitle = safeName;
    if (rawTitle) {
      const cleanedTitle = rawTitle.replace(/[^a-zA-Z0-9._\-\s()]/g, '_').replace(/\s+/g, ' ').trim();
      downloadTitle = /\.[a-z0-9]{2,5}$/i.test(cleanedTitle) ? cleanedTitle : `${cleanedTitle}${realExt}`;
    }

    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Content-Length': cloudMeta.totalSize,
      'Content-Type': normalizeServedMimeType(cloudMeta.mimeType, safeName),
      'Content-Disposition': `attachment; filename="${downloadTitle.replace(/"/g, '')}"`,
      'Cache-Control': 'no-store'
    });

    hydrateCloudBlobToDisk(cloudMeta, UPLOAD_DIR, safeName).catch(() => {});
    await writeCloudChunksRange(res, cloudMeta, 0, cloudMeta.totalSize - 1);
  });

  /**
   * 2b-proxy. CORS-Safe In-App Download Proxy for Firebase Storage & External Direct Audio/Video URLs
   * Streams remote media with Content-Length and Content-Disposition: attachment so client JS
   * ReadableStream can track real download progress and trigger direct file save without leaving the page.
   */
  app.get('/api/media/proxy-download', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || '').trim();
      const rawFilename = String(req.query.filename || 'tumutendereze_sda_track.mp3').trim();
      if (!rawUrl) {
        res.status(400).json({ error: 'Missing media URL' });
        return;
      }

      let parsed: URL;
      try {
        parsed = new URL(rawUrl);
      } catch {
        res.status(400).json({ error: 'Invalid media URL' });
        return;
      }

      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        res.status(400).json({ error: 'Unsupported URL protocol' });
        return;
      }

      const host = parsed.hostname.toLowerCase();
      const allowedHost =
        host === 'firebasestorage.googleapis.com' ||
        host.endsWith('.firebasestorage.app') ||
        host === 'storage.googleapis.com' ||
        host === 'archive.org' ||
        host.endsWith('.archive.org') ||
        host === 'dl.dropboxusercontent.com' ||
        host.endsWith('dropbox.com') ||
        host.endsWith('googleusercontent.com') ||
        host === 'drive.google.com' ||
        host.endsWith('zencdn.net') ||
        host.endsWith('mozilla.net') ||
        host === 'raw.githubusercontent.com';

      if (!allowedHost) {
        res.status(403).json({ error: 'Download proxy only supports verified media storage hosts.' });
        return;
      }

      const upstream = await fetch(parsed.toString(), {
        headers: {
          'User-Agent': 'tumutendereze-sda-music-downloader/1.0'
        },
        redirect: 'follow'
      });

      if (!upstream.ok || !upstream.body) {
        res.status(upstream.status || 502).json({
          error: `Could not fetch audio file from storage (HTTP ${upstream.status})`
        });
        return;
      }

      const safeDownloadName = rawFilename
        .replace(/[^a-zA-Z0-9._\-\s()]/g, '_')
        .replace(/\s+/g, ' ')
        .trim() || 'tumutendereze_sda_sacred_track.mp3';

      const upstreamType = (upstream.headers.get('content-type') || '').toLowerCase();
      if (upstreamType.includes('text/html')) {
        res.status(502).json({
          error: 'Source URL returned a web page instead of a direct audio/video file.'
        });
        return;
      }

      const contentType =
        upstreamType && !upstreamType.includes('application/octet-stream')
          ? upstreamType
          : getMimeType(safeDownloadName);
      const contentLength = upstream.headers.get('content-length');

      const responseHeaders: Record<string, string> = {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${safeDownloadName.replace(/"/g, '')}"`,
        'Cache-Control': 'no-store',
        'Access-Control-Expose-Headers': 'Content-Length, Content-Disposition'
      };
      if (contentLength) {
        responseHeaders['Content-Length'] = contentLength;
      }

      res.writeHead(200, responseHeaders);

      const { Readable } = await import('stream');
      const nodeStream = Readable.fromWeb(upstream.body as any);
      nodeStream.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      nodeStream.pipe(res);
    } catch (err: any) {
      if (!res.headersSent) {
        res.status(500).json({ error: err?.message || 'Proxy download failed' });
      }
    }
  });

  /**
   * 2c. YouTube Metadata & oEmbed Resolution Endpoint
   * Extracts Video ID, Title, Author/Choir name, high-resolution thumbnail, and embed URL.
   */
  app.get('/api/youtube/info', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || '').trim();
      if (!rawUrl) {
        res.status(400).json({ error: 'Missing YouTube URL query parameter' });
        return;
      }

      // Extract 11-char video ID from shorts, live, youtu.be, embed, or watch?v=
      let videoId = '';
      const shortsMatch = rawUrl.match(/(?:youtube\.com\/(?:shorts|live)\/)([a-zA-Z0-9_-]{11})/i);
      const shortMatch = rawUrl.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/i);
      const embedMatch = rawUrl.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/i);
      const watchMatch = rawUrl.match(/[?&]v=([a-zA-Z0-9_-]{11})/i);

      if (shortsMatch && shortsMatch[1]) videoId = shortsMatch[1];
      else if (shortMatch && shortMatch[1]) videoId = shortMatch[1];
      else if (embedMatch && embedMatch[1]) videoId = embedMatch[1];
      else if (watchMatch && watchMatch[1]) videoId = watchMatch[1];
      else {
        const fallbackMatch = rawUrl.match(/([a-zA-Z0-9_-]{11})/);
        if (fallbackMatch) videoId = fallbackMatch[1];
      }

      if (!videoId) {
        res.status(400).json({ error: 'Could not extract valid YouTube video ID from URL' });
        return;
      }

      const defaultThumbnail = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
      const maxResThumbnail = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
      const embedUrl = `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0&playsinline=1&enablejsapi=1`;

      let title = '';
      let author = '';
      let thumbnailUrl = defaultThumbnail;

      try {
        const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
        const response = await fetch(oembedUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } });
        if (response.ok) {
          const data: any = await response.json();
          title = data.title || '';
          author = data.author_name || '';
          if (data.thumbnail_url) {
            thumbnailUrl = data.thumbnail_url;
          }
        }
      } catch (e) {
        console.warn('YouTube oEmbed fetch fallback warning:', e);
      }

      res.status(200).json({
        success: true,
        videoId,
        title: title || 'Sacred Worship Track',
        author: author || 'Seventh-day Adventist Choir',
        thumbnailUrl,
        maxResThumbnail,
        embedUrl
      });
    } catch (err: any) {
      res.status(500).json({ error: err?.message || 'Failed to resolve YouTube information' });
    }
  });

  /**
   * 3. List all audio/video files stored in Built-In Server Store & Firestore cloud blobs (Verified Admin Only)
   */
  app.get('/api/videos/list', requireAdminAuth, async (_req, res) => {
    try {
      const byName = new Map<string, any>();

      if (fs.existsSync(UPLOAD_DIR)) {
        const entries = fs.readdirSync(UPLOAD_DIR);
        for (const name of entries) {
          if (!/\.(mp4|webm|mkv|mov|ogg|mp3|wav|m4a|aac|flac|weba)$/i.test(name)) continue;
          const full = path.join(UPLOAD_DIR, name);
          const stat = fs.statSync(full);
          byName.set(name, {
            name,
            storagePath: `server://uploads/videos/${name}`,
            downloadUrl: `/api/videos/stream/${encodeURIComponent(name)}`,
            size: stat.size,
            timeCreated: stat.mtime.toISOString(),
            provider: 'server'
          });
        }
      }

      if (firestoreDb) {
        try {
          const blobsSnap = await getDocs(collection(firestoreDb, 'media_blobs'));
          blobsSnap.forEach((docSnap) => {
            const data = docSnap.data() as CloudBlobMeta;
            if (data.mediaType !== 'audio' && data.mediaType !== 'video') return;
            const name = data.fileName || `${docSnap.id}.mp3`;
            byName.set(name, {
              name,
              storagePath: `cloud://media_blobs/${docSnap.id}/${name}`,
              downloadUrl: `/api/videos/stream/${encodeURIComponent(name)}?cloudBlob=${encodeURIComponent(docSnap.id)}`,
              size: data.totalSize,
              timeCreated: data.createdAt || new Date().toISOString(),
              provider: 'cloud'
            });
          });
        } catch (_) {}
      }

      const files = Array.from(byName.values()).sort(
        (a, b) => new Date(b.timeCreated).getTime() - new Date(a.timeCreated).getTime()
      );
      res.json({ files });
    } catch (err) {
      res.json({ files: [] });
    }
  });

  /**
   * 4. Delete ALL videos from the Built-In Server Store (Verified Admin Only)
   */
  app.delete('/api/videos/all', requireAdminAuth, (_req, res) => {
    try {
      if (fs.existsSync(UPLOAD_DIR)) {
        const entries = fs.readdirSync(UPLOAD_DIR);
        for (const entry of entries) {
          const fullPath = path.join(UPLOAD_DIR, entry);
          if (fs.statSync(fullPath).isFile()) {
            fs.unlinkSync(fullPath);
          }
        }
      }
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Failed to clear server video store' });
    }
  });

  /**
   * 5. Delete a video from the Built-In Server Store (Verified Admin Only)
   */
  app.delete('/api/videos/:filename', requireAdminAuth, (req, res) => {
    try {
      const safeName = sanitizeFilename(req.params.filename);
      const filePath = path.join(UPLOAD_DIR, safeName);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: 'Failed to delete video file' });
    }
  });

  /**
   * 5b. Upload & Serve Device Images (Posters, Backdrops, Ad Banners — Verified Admin Only)
   */
  app.post('/api/images/upload', requireAdminAuth, (req, res) => {
    try {
      const rawHeaderName = (req.headers['x-file-name'] as string) || `image_${Date.now()}.jpg`;
      let cleanName = decodeURIComponent(rawHeaderName)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '_')
        .replace(/_+/g, '_');
      if (!/\.(jpg|jpeg|png|webp|gif|svg)$/i.test(cleanName)) {
        cleanName += '.jpg';
      }
      const finalName = `${Date.now()}_${cleanName}`;
      const filePath = path.join(IMAGE_UPLOAD_DIR, finalName);
      const writeStream = fs.createWriteStream(filePath);

      req.pipe(writeStream);

      writeStream.on('finish', () => {
        res.status(200).json({
          success: true,
          filename: finalName,
          imageUrl: `/api/images/view/${encodeURIComponent(finalName)}`
        });
      });

      writeStream.on('error', () => {
        res.status(500).json({ error: 'Failed to write image to server disk' });
      });
    } catch (err) {
      res.status(500).json({ error: 'Image upload failed' });
    }
  });

  app.get('/api/images/view/:filename', async (req, res) => {
    let rawFile = req.params.filename || '';
    try {
      rawFile = decodeURIComponent(rawFile);
    } catch (_) {}
    const safeName = path.basename(rawFile);
    const filePath = path.join(IMAGE_UPLOAD_DIR, safeName);

    const ext = path.extname(safeName).toLowerCase();
    const fallbackMime =
      ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
            ? 'image/gif'
            : ext === '.svg'
              ? 'image/svg+xml'
              : 'image/jpeg';

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      res.setHeader('Content-Type', fallbackMime);
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Cache-Control', 'public, max-age=31536000');
      const imgStream = fs.createReadStream(filePath);
      imgStream.on('error', () => {
        if (!res.writableEnded) res.end();
      });
      res.on('close', () => imgStream.destroy());
      imgStream.pipe(res);
      return;
    }

    const cloudMeta = await resolveCloudBlobMeta(safeName, String(req.query.cloudBlob || ''));
    if (!cloudMeta || cloudMeta.totalSize <= 0) {
      res.status(404).send('Image not found');
      return;
    }

    res.writeHead(200, {
      'Content-Type': cloudMeta.mimeType || fallbackMime,
      'Content-Length': cloudMeta.totalSize,
      'Cross-Origin-Resource-Policy': 'cross-origin',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=31536000'
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    hydrateCloudBlobToDisk(cloudMeta, IMAGE_UPLOAD_DIR, safeName).catch(() => {});
    await writeCloudChunksRange(res, cloudMeta, 0, cloudMeta.totalSize - 1);
  });

  /**
   * 5c. App Server Catalog Store (Persistent fallback when Firestore write quota is exhausted)
   */
  const serverCatalogFile = path.join(__dirname, 'uploads', 'server-catalog.json');

  const readServerCatalog = (): any[] => {
    try {
      if (!fs.existsSync(serverCatalogFile)) return [];
      const raw = fs.readFileSync(serverCatalogFile, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const writeServerCatalog = (items: any[]) => {
    fs.writeFileSync(serverCatalogFile, JSON.stringify(items, null, 2), 'utf8');
  };

  app.get('/api/catalog', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const allItems = readServerCatalog();
    const hasAuth = Boolean(extractBearerToken(req));
    if (hasAuth) {
      const check = await verifyFirebaseAdminRequest(req);
      if (check.ok) {
        res.json({ movies: allItems });
        return;
      }
    }
    res.json({ movies: allItems.filter((m) => m && !m.isDraft) });
  });

  app.post('/api/catalog', express.json({ limit: '1mb' }), requireAdminAuth, (req, res) => {
    const adminUser = (req as express.Request & { verifiedAdmin?: VerifiedAdminIdentity }).verifiedAdmin;
    const movie = req.body?.movie;
    if (
      !movie ||
      typeof movie.id !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,128}$/.test(movie.id.trim()) ||
      typeof movie.title !== 'string' ||
      movie.title.trim().length < 1 ||
      movie.title.trim().length > 120
    ) {
      res.status(400).json({ error: 'Invalid track or sermon payload' });
      return;
    }
    try {
      const sanitizedMovie = {
        ...movie,
        id: movie.id.trim(),
        title: movie.title.trim(),
        uploadedBy: adminUser?.uid || String(movie.uploadedBy || '')
      };
      const current = readServerCatalog();
      const idx = current.findIndex((m) => m && m.id === sanitizedMovie.id);
      if (idx >= 0) {
        current[idx] = { ...current[idx], ...sanitizedMovie };
      } else {
        current.unshift(sanitizedMovie);
      }
      writeServerCatalog(current);
      res.json({ success: true, movie: sanitizedMovie });
    } catch (err) {
      res.status(500).json({ error: 'Failed to save song to server catalog' });
    }
  });

  app.delete('/api/catalog/:id', requireAdminAuth, (req, res) => {
    try {
      const targetId = decodeURIComponent(req.params.id || '').trim();
      if (!/^[a-zA-Z0-9_-]{1,128}$/.test(targetId)) {
        res.status(400).json({ error: 'Invalid track ID' });
        return;
      }
      const current = readServerCatalog();
      const next = current.filter((m) => m && m.id !== targetId);
      writeServerCatalog(next);
      res.json({ success: true });
    } catch {
      res.status(500).json({ error: 'Failed to remove song from server catalog' });
    }
  });

  /**
   * 6. Google AdSense Root /ads.txt & /robots.txt Verification Endpoints
   * Required by Google AdSense crawlers to verify domain ownership and authorize ad inventory.
   */
  const adsTxtFile = path.join(__dirname, 'uploads', 'ads.txt');
  if (!fs.existsSync(adsTxtFile)) {
    try {
      fs.writeFileSync(
        adsTxtFile,
        `google.com, ${DEFAULT_ADSENSE_PUBLISHER_ID}, DIRECT, f08c47fec0942fa0\n`,
        'utf8'
      );
    } catch (_) {}
  }

  app.post('/api/ads/publisher', express.json(), requireAdminAuth, (req, res) => {
    try {
      const rawId = String(req.body?.adsenseClientId || '').trim();
      const pubId = rawId ? rawId.replace(/^ca-/, '') : DEFAULT_ADSENSE_PUBLISHER_ID;
      if (!/^pub-\d{10,20}$/.test(pubId)) {
        res.status(400).json({ error: 'Invalid AdSense publisher ID format.' });
        return;
      }
      const content = `google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`;
      fs.writeFileSync(adsTxtFile, content, 'utf8');
      res.json({ success: true, adsTxt: content });
    } catch (err) {
      res.status(500).json({ error: 'Failed to update ads.txt' });
    }
  });

  app.get('/ads.txt', (_req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    if (fs.existsSync(adsTxtFile)) {
      res.send(fs.readFileSync(adsTxtFile, 'utf8'));
      return;
    }
    res.send(`google.com, ${DEFAULT_ADSENSE_PUBLISHER_ID}, DIRECT, f08c47fec0942fa0\n`);
  });

  app.get('/robots.txt', (req, res) => {
    const protocol = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'tumutenderezesdamusic.site').trim();
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(`User-agent: Mediapartners-Google\nAllow: /\n\nUser-agent: *\nAllow: /\n\nSitemap: ${protocol}://${host}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const protocol = String(req.headers['x-forwarded-proto'] || req.protocol || 'https').split(',')[0].trim();
    const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'tumutenderezesdamusic.site').trim();
    const baseUrl = `${protocol}://${host}`;
    const today = new Date().toISOString().split('T')[0];
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/?tab=genres</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/?tab=community</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>
</urlset>`);
  });

  /**
   * 7. Full Project Source Code Export (tumutendereze-sda-music-complete.zip / tumutendereze-sda-music-latest.zip)
   * Packages the complete, clean project files (excluding node_modules, dist, .git, .backups, .env secrets, and transient media).
   */
  const serveSourceZip = (zipFilename: string, _req: express.Request, res: express.Response) => {
    const zipPath = path.join(__dirname, 'uploads', zipFilename);
    try {
      const needsBuild = !fs.existsSync(zipPath) || (Date.now() - fs.statSync(zipPath).mtimeMs > 60 * 1000);
      if (needsBuild) {
        const pyScript = [
          'import os, zipfile',
          `zip_path = 'uploads/${zipFilename}'`,
          "exclude_dirs = {'node_modules', '.git', 'dist', '.aistudio', '.backups'}",
          "exclude_files = {'.env', '.env.local', '.env.production'}",
          "with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zf:",
          "    for root, dirs, files in os.walk('.'):",
          "        rel_root = os.path.relpath(root, '.').replace(os.sep, '/')",
          "        dirs[:] = sorted(d for d in dirs if d not in exclude_dirs and not (rel_root == 'uploads' and d in {'videos', 'images'}))",
          '        for f in sorted(files):',
          "            if f in exclude_files or f.endswith('.zip') or f.endswith('.tar.gz') or f == 'server-catalog.json':",
          '                continue',
          '            full_path = os.path.join(root, f)',
          "            arc_path = os.path.relpath(full_path, '.').replace(os.sep, '/')",
          '            zf.write(full_path, arc_path)'
        ].join('\n');
        execFileSync('python3', ['-c', pyScript], { cwd: __dirname });
      }

      if (fs.existsSync(zipPath)) {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="${zipFilename}"`);
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(zipPath).pipe(res);
      } else {
        res.status(500).json({ error: 'Failed to generate complete project archive' });
      }
    } catch (err: any) {
      if (fs.existsSync(zipPath)) {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', `attachment; filename="${zipFilename}"`);
        res.setHeader('Cache-Control', 'no-store');
        fs.createReadStream(zipPath).pipe(res);
      } else {
        res.status(500).json({ error: 'Export failed: ' + (err?.message || err) });
      }
    }
  };

  app.get('/api/project/export-complete', (req, res) => serveSourceZip('tumutendereze-sda-music-complete.zip', req, res));
  app.get('/tumutendereze-sda-music-complete.zip', (req, res) => serveSourceZip('tumutendereze-sda-music-complete.zip', req, res));
  app.get('/api/project/export-zip', (req, res) => serveSourceZip('tumutendereze-sda-music-complete.zip', req, res));
  app.get('/api/project/export-latest', (req, res) => serveSourceZip('tumutendereze-sda-music-latest.zip', req, res));
  app.get('/tumutendereze-sda-music-latest.zip', (req, res) => serveSourceZip('tumutendereze-sda-music-latest.zip', req, res));

  /**
   * 8. InfinityFree htdocs Ready ZIP Export
   * Packages the production build with .htaccess for 1-click upload to InfinityFree /htdocs folder.
   */
  app.get('/api/project/export-infinityfree', (_req, res) => {
    const zipPath = path.join(__dirname, 'uploads', 'tumutendereze-sda-music-infinityfree-htdocs.zip');
    try {
      const shouldRebuild = !fs.existsSync(zipPath) || (Date.now() - fs.statSync(zipPath).mtimeMs > 10 * 60 * 1000);
      if (shouldRebuild) {
        execSync('npm run build');
        execSync(
          `python3 -c "import os, zipfile; zip_path = 'uploads/tumutendereze-sda-music-infinityfree-htdocs.zip'; zf = zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED); [zf.write(os.path.join(root, f), os.path.relpath(os.path.join(root, f), 'dist')) for root, dirs, files in os.walk('dist') for f in files]; zf.close()"`
        );
      }

      if (fs.existsSync(zipPath)) {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="tumutendereze-sda-music-infinityfree-htdocs.zip"');
        fs.createReadStream(zipPath).pipe(res);
      } else {
        res.status(500).json({ error: 'Failed to generate InfinityFree archive' });
      }
    } catch (err: any) {
      if (fs.existsSync(zipPath)) {
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="tumutendereze-sda-music-infinityfree-htdocs.zip"');
        fs.createReadStream(zipPath).pipe(res);
      } else {
        res.status(500).json({ error: 'Export failed: ' + (err?.message || err) });
      }
    }
  });

  /**
   * 9. Direct Standalone index.html Download (already named index.html for mobile Upload button)
   */
  app.get('/api/project/download-index-html', (_req, res) => {
    const htmlPath = path.join(__dirname, 'public', 'infinityfree-index.html');
    if (fs.existsSync(htmlPath)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="index.html"');
      fs.createReadStream(htmlPath).pipe(res);
    } else {
      res.status(404).json({ error: 'index.html template not found' });
    }
  });

  // Mount Vite in development or serve built static files in production
  const distPath = path.join(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distPath);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath, { maxAge: '7d' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
