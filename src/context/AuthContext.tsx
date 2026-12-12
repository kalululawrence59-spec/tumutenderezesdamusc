import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  User, 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut as fbSignOut 
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeFirestoreData,
  isFirestoreWriteQuotaExhausted,
  markFirestoreWriteQuotaExhausted,
  executeFirestoreWrite
} from '../firebase/config';
import { UserProfile } from '../types';

export const BOOTSTRAP_ADMIN_EMAIL = 'kalululawrence59@gmail.com';

interface AuthContextType {
  currentUser: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  isSuspended: boolean;
  isLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  simulateSignIn: (role: 'admin' | 'viewer', email?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function isVerifiedBootstrapAdminUser(user: User | null): boolean {
  if (!user) return false;
  return (
    (user.email || '').trim().toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
    user.emailVerified === true
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isSuspended, setIsSuspended] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Sync profile & verify admin privileges strictly via Firebase Auth + /admins/{uid}
  const syncProfile = async (user: User, allowCreate: boolean = false) => {
    const isBootstrapAdmin = isVerifiedBootstrapAdminUser(user);

    try {
      const [userSnap, adminSnap] = await Promise.all([
        getDoc(doc(db, 'users', user.uid)),
        getDoc(doc(db, 'admins', user.uid)).catch(() => null)
      ]);

      // Never trust client flags or user-editable /users/{uid}.role for admin elevation
      const hasTrustedAdminRecord = Boolean(adminSnap && adminSnap.exists());
      const trustedIsAdmin = isBootstrapAdmin || hasTrustedAdminRecord;

      if (userSnap.exists()) {
        const data = userSnap.data() as UserProfile;
        const isUserSuspended = !trustedIsAdmin && data.status === 'suspended';
        const finalProfile: UserProfile = {
          ...data,
          id: user.uid,
          email: user.email || data.email || 'listener@tumutenderezesdamusic.com',
          displayName: user.displayName || data.displayName || 'Worship Listener',
          photoURL: user.photoURL || data.photoURL,
          role: trustedIsAdmin && !isUserSuspended ? 'admin' : 'viewer',
          status: data.status || 'active',
          lastActive: new Date().toISOString()
        };
        setUserProfile(finalProfile);
        setIsAdmin(trustedIsAdmin && !isUserSuspended);
        setIsSuspended(isUserSuspended);
      } else {
        // Create initial profile only once for brand new users (role always determined by trusted check)
        const newProfile: UserProfile = {
          id: user.uid,
          email: user.email || 'listener@tumutenderezesdamusic.com',
          displayName: user.displayName || 'Worship Listener',
          photoURL: user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.uid}`,
          role: trustedIsAdmin ? 'admin' : 'viewer',
          status: 'active',
          createdAt: new Date().toISOString(),
          lastActive: new Date().toISOString()
        };
        if (allowCreate && !isFirestoreWriteQuotaExhausted()) {
          await executeFirestoreWrite(`users/${user.uid}`, () =>
            setDoc(doc(db, 'users', user.uid), sanitizeFirestoreData(newProfile))
          ).catch((err) => {
            markFirestoreWriteQuotaExhausted(err);
          });
        }
        setUserProfile(newProfile);
        setIsAdmin(trustedIsAdmin);
        setIsSuspended(false);
      }
    } catch (err) {
      console.warn('Could not sync profile with Firestore:', err);
      const fallback: UserProfile = {
        id: user.uid,
        email: user.email || 'listener@tumutenderezesdamusic.com',
        displayName: user.displayName || 'Worship Listener',
        photoURL: user.photoURL || undefined,
        role: isBootstrapAdmin ? 'admin' : 'viewer',
        status: 'active',
        createdAt: new Date().toISOString(),
        lastActive: new Date().toISOString()
      };
      setUserProfile(fallback);
      setIsAdmin(isBootstrapAdmin);
      setIsSuspended(false);
    }
  };

  useEffect(() => {
    try {
      localStorage.removeItem('cinesphere_simulated_user');
      localStorage.removeItem('kazinga_owner_admin_session');
    } catch (_) {}

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        await syncProfile(user, false);
      } else {
        // Unauthenticated visitors never receive admin privileges
        setUserProfile(null);
        setIsAdmin(false);
        setIsSuspended(false);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    setIsLoading(true);
    try {
      try {
        localStorage.removeItem('cinesphere_simulated_user');
        localStorage.removeItem('kazinga_owner_admin_session');
      } catch (_) {}
      const result = await signInWithPopup(auth, googleProvider);
      setCurrentUser(result.user);
      await syncProfile(result.user, true);
    } catch (err: any) {
      console.error('Google Sign-In error:', err);
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  // Ordinary listener preview session only — never grants admin privileges
  const simulateSignIn = async (role: 'admin' | 'viewer', emailInput?: string) => {
    const normalizedEmail = (emailInput || '').trim().toLowerCase();
    if (role === 'admin' || normalizedEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) {
      throw new Error('Administrator accounts must sign in using verified Google Authentication.');
    }

    setIsLoading(true);
    try {
      const mockProfile: UserProfile = {
        id: 'viewer-guest-preview',
        email: normalizedEmail || 'viewer@tumutenderezesdamusic.com',
        displayName: 'Worship Listener',
        photoURL: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
        role: 'viewer',
        status: 'active',
        createdAt: new Date().toISOString(),
        lastActive: new Date().toISOString()
      };

      setUserProfile(mockProfile);
      setIsAdmin(false);
      setIsSuspended(false);
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = async () => {
    try {
      localStorage.removeItem('cinesphere_simulated_user');
      localStorage.removeItem('kazinga_owner_admin_session');
    } catch (_) {}
    setUserProfile(null);
    setIsAdmin(false);
    setIsSuspended(false);
    try {
      await fbSignOut(auth);
    } catch (e) {
      // ignore
    }
  };

  const refreshProfile = async () => {
    if (currentUser) {
      await syncProfile(currentUser);
    }
  };

  const getIdToken = async (): Promise<string | null> => {
    const active = auth.currentUser || currentUser;
    if (!active) return null;
    try {
      return await active.getIdToken();
    } catch {
      return null;
    }
  };

  return (
    <AuthContext.Provider value={{
      currentUser,
      userProfile,
      isAdmin,
      isSuspended,
      isLoading,
      signInWithGoogle,
      simulateSignIn,
      signOut,
      refreshProfile,
      getIdToken
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
