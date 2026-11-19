import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  type User 
} from 'firebase/auth';
import { 
  getFirestore, 
  doc, 
  getDocFromServer 
} from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase
export const app = initializeApp(firebaseConfig);

// CRITICAL: getFirestore must use the explicit firestoreDatabaseId from config
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const storage = getStorage(app);
// Mobile-resilient upload retry timeouts so 3G/4G/WiFi uploads do not abort prematurely
storage.maxUploadRetryTime = 25000;
storage.maxOperationRetryTime = 15000;
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

const QUOTA_STORAGE_KEY = 'tumutendereze_fs_write_quota_until';
const QUOTA_COOLDOWN_MS = 2 * 60 * 60 * 1000;
let memoryQuotaPausedUntil = 0;
let loggedQuotaBanner = false;
const quotaListeners = new Set<(exhausted: boolean) => void>();

function notifyQuotaListeners(exhausted: boolean) {
  quotaListeners.forEach((cb) => {
    try {
      cb(exhausted);
    } catch (_) {}
  });
}

export function subscribeFirestoreWriteQuota(listener: (exhausted: boolean) => void): () => void {
  quotaListeners.add(listener);
  return () => {
    quotaListeners.delete(listener);
  };
}

export class FirestoreQuotaPausedError extends Error {
  readonly code = 'resource-exhausted';
  constructor(message = 'Firestore free daily write quota is exhausted. Cloud writes are paused until the daily quota resets.') {
    super(message);
    this.name = 'FirestoreQuotaPausedError';
  }
}

export function isQuotaExceededError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof FirestoreQuotaPausedError) return true;
  const code = typeof error === 'object' && error !== null ? String((error as any).code || '') : '';
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code.toLowerCase().includes('resource-exhausted') ||
    /resource-exhausted|quota limit exceeded|quota exceeded|free daily write units/i.test(msg)
  );
}

export function isFirestoreWriteQuotaExhausted(): boolean {
  const now = Date.now();
  if (memoryQuotaPausedUntil > now) return true;
  try {
    if (typeof window !== 'undefined') {
      const raw =
        window.localStorage?.getItem(QUOTA_STORAGE_KEY) ||
        window.sessionStorage?.getItem(QUOTA_STORAGE_KEY);
      if (raw) {
        const until = Number(raw);
        if (!Number.isNaN(until) && until > now) {
          memoryQuotaPausedUntil = until;
          return true;
        }
        window.localStorage?.removeItem(QUOTA_STORAGE_KEY);
        window.sessionStorage?.removeItem(QUOTA_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage read issues
  }
  return false;
}

export function markFirestoreWriteQuotaExhausted(error?: unknown): boolean {
  if (error !== undefined && !isQuotaExceededError(error)) {
    return false;
  }
  const wasExhausted = isFirestoreWriteQuotaExhausted();
  const until = Date.now() + QUOTA_COOLDOWN_MS;
  memoryQuotaPausedUntil = until;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.setItem(QUOTA_STORAGE_KEY, String(until));
      window.sessionStorage?.setItem(QUOTA_STORAGE_KEY, String(until));
    }
  } catch {
    // Ignore storage write issues
  }
  if (!loggedQuotaBanner) {
    loggedQuotaBanner = true;
    console.warn(
      'Firestore free daily write quota reached. Pausing non-essential cloud writes and continuing with local cache until daily quota resets.'
    );
  }
  if (!wasExhausted) {
    notifyQuotaListeners(true);
  }
  return true;
}

export function clearFirestoreWriteQuotaGuard(): void {
  const wasExhausted = isFirestoreWriteQuotaExhausted();
  memoryQuotaPausedUntil = 0;
  loggedQuotaBanner = false;
  try {
    if (typeof window !== 'undefined') {
      window.localStorage?.removeItem(QUOTA_STORAGE_KEY);
      window.sessionStorage?.removeItem(QUOTA_STORAGE_KEY);
    }
  } catch {
    // Ignore storage removal issues
  }
  if (wasExhausted) {
    notifyQuotaListeners(false);
  }
}

/**
 * Executes a Firestore write with circuit-breaker & stall detection.
 * Because Firestore's WriteStream backs off on RESOURCE_EXHAUSTED instead of rejecting
 * immediately, racing against a timeout trips the quota guard and prevents subsequent writes
 * from piling into the SDK's retry queue.
 */
export async function executeFirestoreWrite<T>(
  label: string,
  writeFn: () => Promise<T>,
  timeoutMs: number = 6000
): Promise<T> {
  if (isFirestoreWriteQuotaExhausted()) {
    throw new FirestoreQuotaPausedError(
      `Cloud save paused (${label}): free daily Firestore write limit was reached for today.`
    );
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  const writePromise = writeFn();
  // Prevent unhandled rejection if timeout resolves first and write fails later
  writePromise.catch((err) => {
    if (isQuotaExceededError(err)) {
      markFirestoreWriteQuotaExhausted(err);
    }
  });

  try {
    const result = await Promise.race<T>([
      writePromise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          markFirestoreWriteQuotaExhausted();
          reject(
            new FirestoreQuotaPausedError(
              `Cloud save timed out (${label}) — Firestore write stream is backed off (likely daily write quota limit). Reloading clears any pending retry.`
            )
          );
        }, timeoutMs);
      })
    ]);
    return result;
  } catch (err) {
    if (isQuotaExceededError(err)) {
      markFirestoreWriteQuotaExhausted(err);
    }
    throw err;
  } finally {
    if (timer !== null) {
      clearTimeout(timer);
    }
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  if (isQuotaExceededError(error)) {
    markFirestoreWriteQuotaExhausted(error);
  }
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Recursively removes all `undefined` values from an object or array.
 * Firestore strictly forbids `undefined` field values and will throw:
 * "Function setDoc() called with invalid data. Unsupported field value: undefined"
 * By running documents through sanitizeFirestoreData before any setDoc, addDoc, or updateDoc,
 * we prevent this error reliably across the entire application.
 */
export function sanitizeFirestoreData<T>(obj: T): T {
  if (obj === null || obj === undefined) {
    return null as unknown as T;
  }
  if (Array.isArray(obj)) {
    return obj
      .filter((item) => item !== undefined)
      .map((item) => sanitizeFirestoreData(item)) as unknown as T;
  }
  if (typeof obj === 'object' && !(obj instanceof Date)) {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(obj)) {
      if (value !== undefined) {
        if (value !== null && typeof value === 'object' && !(value instanceof Date)) {
          cleaned[key] = sanitizeFirestoreData(value);
        } else {
          cleaned[key] = value;
        }
      }
    }
    return cleaned as T;
  }
  return obj;
}

// Connection test as required by Firebase skill
export async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline or awaiting connection.');
    }
  }
}

testConnection();

export { signInWithPopup, signOut, onAuthStateChanged, type User };
