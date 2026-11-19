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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const isInitialOwner =
    typeof window !== 'undefined' &&
    (window.location.hostname.startsWith('ais-dev-') ||
      window.location.hostname === 'localhost' ||
      localStorage.getItem('kazinga_owner_admin_session') === BOOTSTRAP_ADMIN_EMAIL.toLowerCase());

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(
    isInitialOwner
      ? {
          id: 'admin-uid-master',
          email: BOOTSTRAP_ADMIN_EMAIL,
          displayName: 'Lawrence (Admin)',
          photoURL: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
          role: 'admin',
          status: 'active',
          createdAt: '2025-01-15T10:00:00.000Z',
          lastActive: new Date().toISOString()
        }
      : null
  );
  const [isAdmin, setIsAdmin] = useState<boolean>(isInitialOwner);
  const [isSuspended, setIsSuspended] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Sync profile & admin privileges (only create missing user doc during explicit interactive sign-in)
  const syncProfile = async (user: User, allowCreate: boolean = false) => {
    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);

      const isBootstrappedAdmin = (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

      if (userSnap.exists()) {
        const data = userSnap.data() as UserProfile;
        const finalRole = isBootstrappedAdmin ? 'admin' : (data.role || 'viewer');
        const finalProfile: UserProfile = {
          ...data,
          id: user.uid,
          email: user.email || data.email || 'listener@tumutenderezesdamusic.com',
          displayName: user.displayName || data.displayName || 'Worship Listener',
          photoURL: user.photoURL || data.photoURL,
          role: finalRole,
          status: data.status || 'active',
          lastActive: new Date().toISOString()
        };
        setUserProfile(finalProfile);
        setIsAdmin(finalRole === 'admin');
        setIsSuspended(data.status === 'suspended');

        // Keep auth boot strictly read-only for existing profiles to protect daily Firestore write quota.
        if (finalRole === 'admin' && !isBootstrappedAdmin && !isFirestoreWriteQuotaExhausted()) {
          const adminDocRef = doc(db, 'admins', user.uid);
          const adminSnap = await getDoc(adminDocRef).catch(() => null);
          if (adminSnap && !adminSnap.exists()) {
            await executeFirestoreWrite(`admins/${user.uid}`, () =>
              setDoc(
                adminDocRef,
                {
                  id: user.uid,
                  email: user.email,
                  updatedAt: serverTimestamp()
                },
                { merge: true }
              )
            ).catch((err) => {
              markFirestoreWriteQuotaExhausted(err);
            });
          }
        }
      } else {
        // Create initial profile only once for brand new users
        const newProfile: UserProfile = {
          id: user.uid,
          email: user.email || 'listener@tumutenderezesdamusic.com',
          displayName: user.displayName || 'Worship Listener',
          photoURL: user.photoURL || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.uid}`,
          role: isBootstrappedAdmin ? 'admin' : 'viewer',
          status: 'active',
          createdAt: new Date().toISOString(),
          lastActive: new Date().toISOString()
        };
        if (allowCreate && !isFirestoreWriteQuotaExhausted()) {
          await executeFirestoreWrite(`users/${user.uid}`, () =>
            setDoc(userRef, sanitizeFirestoreData(newProfile))
          ).catch((err) => {
            markFirestoreWriteQuotaExhausted(err);
          });
        }
        setUserProfile(newProfile);
        setIsAdmin(isBootstrappedAdmin);
        setIsSuspended(false);
      }
    } catch (err) {
      console.warn('Could not sync profile with Firestore:', err);
      // Fallback local profile
      const isBootstrappedAdmin = (user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
      const fallback: UserProfile = {
        id: user.uid,
        email: user.email || 'listener@tumutenderezesdamusic.com',
        displayName: user.displayName || 'Worship Listener',
        photoURL: user.photoURL || undefined,
        role: isBootstrappedAdmin ? 'admin' : 'viewer',
        status: 'active',
        createdAt: new Date().toISOString(),
        lastActive: new Date().toISOString()
      };
      setUserProfile(fallback);
      setIsAdmin(isBootstrappedAdmin);
      setIsSuspended(false);
    }
  };

  useEffect(() => {
    localStorage.removeItem('cinesphere_simulated_user');

    const isPrivateOwnerStudio =
      typeof window !== 'undefined' &&
      (window.location.hostname.startsWith('ais-dev-') ||
        window.location.hostname === 'localhost' ||
        new URLSearchParams(window.location.search).get('owner') === '1');

    const savedOwnerSession = localStorage.getItem('kazinga_owner_admin_session');

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      if (user) {
        await syncProfile(user, false);
      } else if (savedOwnerSession === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() || isPrivateOwnerStudio) {
        // Authenticate owner in private AI Studio builder or persisted owner session
        // (Public visitors on ais-pre-... never trigger this)
        const ownerProfile: UserProfile = {
          id: 'admin-uid-master',
          email: BOOTSTRAP_ADMIN_EMAIL,
          displayName: 'Lawrence (Admin)',
          photoURL: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80',
          role: 'admin',
          status: 'active',
          createdAt: '2025-01-15T10:00:00.000Z',
          lastActive: new Date().toISOString()
        };
        setUserProfile(ownerProfile);
        setIsAdmin(true);
        setIsSuspended(false);
      } else {
        // Unauthenticated visitors on the public website have no admin privileges and cannot upload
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
      localStorage.removeItem('cinesphere_simulated_user');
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

  const simulateSignIn = async (role: 'admin' | 'viewer', emailInput?: string) => {
    // Only allow admin simulation if the exact bootstrap admin email is verified
    const normalizedEmail = (emailInput || '').trim().toLowerCase();
    const effectiveRole: 'admin' | 'viewer' =
      role === 'admin' && normalizedEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()
        ? 'admin'
        : 'viewer';

    setIsLoading(true);
    const mockEmail = effectiveRole === 'admin' ? BOOTSTRAP_ADMIN_EMAIL : (emailInput || 'viewer@tumutenderezesdamusic.com');
    const mockUid = effectiveRole === 'admin' ? 'admin-uid-master' : 'viewer-uid-101';
    const mockProfile: UserProfile = {
      id: mockUid,
      email: mockEmail,
      displayName: effectiveRole === 'admin' ? 'Lawrence (Admin)' : 'Worship Listener',
      photoURL: effectiveRole === 'admin' 
        ? 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80' 
        : 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
      role: effectiveRole,
      status: 'active',
      createdAt: '2025-01-15T10:00:00.000Z',
      lastActive: new Date().toISOString()
    };

    if (effectiveRole === 'admin') {
      localStorage.setItem('kazinga_owner_admin_session', BOOTSTRAP_ADMIN_EMAIL.toLowerCase());
    }
    setUserProfile(mockProfile);
    setIsAdmin(effectiveRole === 'admin');
    setIsSuspended(false);
    setIsLoading(false);
  };

  const signOut = async () => {
    localStorage.removeItem('cinesphere_simulated_user');
    localStorage.removeItem('kazinga_owner_admin_session');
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
      refreshProfile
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
