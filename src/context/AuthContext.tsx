import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  PRIMARY_ADMIN_EMAIL,
} from '../lib/firebase';
import { mapAuthError } from '../lib/validation';
import {
  AdminPermission,
  AdminRecord,
  ALL_ADMIN_PERMISSIONS,
  SystemSettings,
  UserProfile,
} from '../types';
import {
  DEFAULT_SYSTEM_SETTINGS,
  getSystemSettings,
  logActivity,
} from '../services/firestoreService';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  adminRecord: AdminRecord | null;
  isAdmin: boolean;
  isBootstrapAdmin: boolean;
  adminPermissions: AdminPermission[];
  adminRoleLabel: string;
  hasAdminPermission: (perm: AdminPermission) => boolean;
  isDeactivated: boolean;
  loading: boolean;
  settings: SystemSettings;
  refreshSettings: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signUpWithEmail: (params: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<UserProfile>;
  signInWithEmail: (params: {
    email: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<{ profile: UserProfile; isAdmin: boolean }>;
  signInWithGoogle: (rememberMe?: boolean) => Promise<{ profile: UserProfile; isAdmin: boolean }>;
  signOutUser: () => Promise<void>;
  sendResetPasswordEmail: (email: string) => Promise<void>;
  updateUserProfileData: (updates: {
    fullName: string;
    phone: string;
    address: string;
    meterNumber: string;
    preferredCategory: 'Residential' | 'Commercial';
  }) => Promise<void>;
  changeUserPassword: (newPassword: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isPrimaryAdminUser(user: User | null): boolean {
  if (!user || !user.email) return false;
  return (
    user.email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase() &&
    user.emailVerified === true
  );
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [adminRecord, setAdminRecord] = useState<AdminRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SYSTEM_SETTINGS);

  const pendingSignupRef = useRef<{ email: string; fullName: string; phone: string } | null>(null);
  const inFlightSyncRef = useRef<
    Map<string, Promise<{ resolvedProfile: UserProfile; resolvedAdmin: AdminRecord | null }>>
  >(new Map());

  const refreshSettings = useCallback(async () => {
    try {
      const s = await getSystemSettings();
      setSettings(s);
    } catch {
      // Fallback safely to defaults if settings doc not initialized yet
    }
  }, []);

  const syncUserAndAdminDocs = useCallback(
    async (
      user: User,
      fallbackProfile?: { fullName?: string; phone?: string }
    ): Promise<{ resolvedProfile: UserProfile; resolvedAdmin: AdminRecord | null }> => {
      const existingPromise = inFlightSyncRef.current.get(user.uid);
      if (existingPromise) {
        return existingPromise;
      }

      const run = (async (): Promise<{
        resolvedProfile: UserProfile;
        resolvedAdmin: AdminRecord | null;
      }> => {
        const userRef = doc(db, 'users', user.uid);
        const adminRef = doc(db, 'admins', user.uid);
        const isBootstrap = isPrimaryAdminUser(user);
        const normalizedEmail = (user.email || '').trim().toLowerCase().slice(0, 160);

        const pending =
          pendingSignupRef.current &&
          pendingSignupRef.current.email === normalizedEmail
            ? pendingSignupRef.current
            : null;
        const effectiveFallback = {
          fullName: fallbackProfile?.fullName || pending?.fullName,
          phone: fallbackProfile?.phone || pending?.phone,
        };

        let existingAdmin: AdminRecord | null = null;
        try {
          const adminSnap = await getDoc(adminRef);
          if (adminSnap.exists()) {
            existingAdmin = adminSnap.data() as AdminRecord;
          }
        } catch {
          // Non-admin users may or may not have an admins/{uid} doc; get on own uid is allowed
        }

        if (isBootstrap && !existingAdmin) {
          let adminName = (
            user.displayName ||
            effectiveFallback.fullName ||
            'Primary Administrator'
          )
            .trim()
            .slice(0, 100);
          if (adminName.length < 2) adminName = 'Primary Administrator';

          const bootstrapAdminPayload = {
            uid: user.uid,
            email: (normalizedEmail || PRIMARY_ADMIN_EMAIL).toLowerCase(),
            fullName: adminName,
            accessLevel: 'SUPER_ADMIN' as const,
            permissions: [...ALL_ADMIN_PERMISSIONS],
            roleLabel: 'Super Administrator',
            grantedBy: user.uid,
            grantedByEmail: (normalizedEmail || PRIMARY_ADMIN_EMAIL).toLowerCase(),
            status: 'active' as const,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          try {
            await setDoc(adminRef, bootstrapAdminPayload);
            existingAdmin = {
              ...bootstrapAdminPayload,
              createdAt: new Date(),
              updatedAt: new Date(),
            };
          } catch (err) {
            const recheck = await getDoc(adminRef).catch(() => null);
            if (recheck && recheck.exists()) {
              existingAdmin = recheck.data() as AdminRecord;
            } else {
              handleFirestoreError(err, OperationType.WRITE, `admins/${user.uid}`);
            }
          }
        }

        let resolvedProfile: UserProfile | null = null;
        try {
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            resolvedProfile = userSnap.data() as UserProfile;
            // Ensure bootstrap admin profile also reflects ADMIN role
            if (isBootstrap && resolvedProfile.role !== 'ADMIN') {
              await updateDoc(userRef, {
                role: 'ADMIN',
                status: 'active',
                updatedAt: serverTimestamp(),
              });
              resolvedProfile = { ...resolvedProfile, role: 'ADMIN', status: 'active' };
            } else if (
              resolvedProfile.status === 'active' &&
              effectiveFallback.fullName &&
              effectiveFallback.phone &&
              !resolvedProfile.phone
            ) {
              const safeName = effectiveFallback.fullName.trim().slice(0, 100);
              const safePhone = effectiveFallback.phone.trim().slice(0, 30);
              if (safeName.length >= 2) {
                await updateDoc(userRef, {
                  fullName: safeName,
                  phone: safePhone,
                  updatedAt: serverTimestamp(),
                });
                resolvedProfile = { ...resolvedProfile, fullName: safeName, phone: safePhone };
              }
            }
          } else {
            let safeFullName = (
              effectiveFallback.fullName?.trim() ||
              user.displayName?.trim() ||
              (normalizedEmail ? normalizedEmail.split('@')[0] : 'Consumer')
            )
              .trim()
              .slice(0, 100);
            if (safeFullName.length < 2) {
              safeFullName = `${safeFullName} User`.trim();
            }
            const safePhone = (effectiveFallback.phone?.trim() || user.phoneNumber || '').slice(
              0,
              30
            );
            const newProfilePayload = {
              uid: user.uid,
              fullName: safeFullName,
              email: normalizedEmail,
              phone: safePhone,
              role: (isBootstrap ? 'ADMIN' : 'USER') as 'USER' | 'ADMIN',
              status: 'active' as const,
              address: '',
              meterNumber: '',
              preferredCategory: 'Residential' as const,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            };
            try {
              await setDoc(userRef, newProfilePayload);
              resolvedProfile = {
                ...newProfilePayload,
                createdAt: new Date(),
                updatedAt: new Date(),
              };
            } catch (writeErr) {
              const recheck = await getDoc(userRef).catch(() => null);
              if (recheck && recheck.exists()) {
                resolvedProfile = recheck.data() as UserProfile;
              } else {
                throw writeErr;
              }
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        } finally {
          if (pending) {
            pendingSignupRef.current = null;
          }
        }

        return {
          resolvedProfile: resolvedProfile!,
          resolvedAdmin: existingAdmin,
        };
      })();

      inFlightSyncRef.current.set(user.uid, run);
      try {
        return await run;
      } finally {
        inFlightSyncRef.current.delete(user.uid);
      }
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return;
    const { resolvedProfile, resolvedAdmin } = await syncUserAndAdminDocs(auth.currentUser);
    setProfile(resolvedProfile);
    setAdminRecord(resolvedAdmin);
  }, [syncUserAndAdminDocs]);

  useEffect(() => {
    void refreshSettings();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setAdminRecord(null);
        setLoading(false);
        return;
      }
      try {
        const { resolvedProfile, resolvedAdmin } = await syncUserAndAdminDocs(user);
        setProfile(resolvedProfile);
        setAdminRecord(resolvedAdmin);
      } catch (err) {
        console.error('Error syncing user session:', err);
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, [refreshSettings, syncUserAndAdminDocs]);

  const signUpWithEmail = async (params: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<UserProfile> => {
    pendingSignupRef.current = {
      email: params.email.trim().toLowerCase(),
      fullName: params.fullName.trim(),
      phone: params.phone.trim(),
    };
    try {
      await setPersistence(auth, browserLocalPersistence);
      const cred = await createUserWithEmailAndPassword(
        auth,
        params.email.trim(),
        params.password
      );
      await updateProfile(cred.user, { displayName: params.fullName.trim() });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-blocking if verification email throttled
      }
      const { resolvedProfile, resolvedAdmin } = await syncUserAndAdminDocs(cred.user, {
        fullName: params.fullName,
        phone: params.phone,
      });
      setFirebaseUser(cred.user);
      setProfile(resolvedProfile);
      setAdminRecord(resolvedAdmin);
      await logActivity({
        actorUid: cred.user.uid,
        actorEmail: resolvedProfile.email,
        actorRole: resolvedProfile.role,
        action: 'USER_SIGNUP',
        targetCollection: 'users',
        targetId: cred.user.uid,
        details: `New account registered (${resolvedProfile.role})`,
      });
      return resolvedProfile;
    } catch (err) {
      pendingSignupRef.current = null;
      throw new Error(mapAuthError(err));
    }
  };

  const signInWithEmail = async (params: {
    email: string;
    password: string;
    rememberMe: boolean;
  }): Promise<{ profile: UserProfile; isAdmin: boolean }> => {
    try {
      await setPersistence(
        auth,
        params.rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithEmailAndPassword(
        auth,
        params.email.trim(),
        params.password
      );
      const { resolvedProfile, resolvedAdmin } = await syncUserAndAdminDocs(cred.user);
      setFirebaseUser(cred.user);
      setProfile(resolvedProfile);
      setAdminRecord(resolvedAdmin);
      const adminActive =
        isPrimaryAdminUser(cred.user) || resolvedAdmin?.status === 'active';
      await logActivity({
        actorUid: cred.user.uid,
        actorEmail: resolvedProfile.email,
        actorRole: adminActive ? 'ADMIN' : 'USER',
        action: 'USER_LOGIN',
        targetCollection: 'users',
        targetId: cred.user.uid,
        details: `Signed in via Email/Password`,
      });
      return { profile: resolvedProfile, isAdmin: adminActive };
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const signInWithGoogle = async (
    rememberMe = true
  ): Promise<{ profile: UserProfile; isAdmin: boolean }> => {
    try {
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithPopup(auth, googleProvider);
      const { resolvedProfile, resolvedAdmin } = await syncUserAndAdminDocs(cred.user);
      setFirebaseUser(cred.user);
      setProfile(resolvedProfile);
      setAdminRecord(resolvedAdmin);
      const adminActive =
        isPrimaryAdminUser(cred.user) || resolvedAdmin?.status === 'active';
      await logActivity({
        actorUid: cred.user.uid,
        actorEmail: resolvedProfile.email,
        actorRole: adminActive ? 'ADMIN' : 'USER',
        action: 'GOOGLE_SIGN_IN',
        targetCollection: 'users',
        targetId: cred.user.uid,
        details: `Signed in via Google (${adminActive ? 'ADMIN' : 'USER'})`,
      });
      return { profile: resolvedProfile, isAdmin: adminActive };
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const signOutUser = async (): Promise<void> => {
    if (firebaseUser && profile) {
      await logActivity({
        actorUid: firebaseUser.uid,
        actorEmail: profile.email,
        actorRole: isBootstrapAdmin || adminRecord?.status === 'active' ? 'ADMIN' : 'USER',
        action: 'USER_LOGOUT',
        targetCollection: 'users',
        targetId: firebaseUser.uid,
        details: 'Signed out cleanly',
      });
    }
    await signOut(auth);
    setProfile(null);
    setAdminRecord(null);
  };

  const sendResetPasswordEmail = async (email: string): Promise<void> => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const updateUserProfileData = async (updates: {
    fullName: string;
    phone: string;
    address: string;
    meterNumber: string;
    preferredCategory: 'Residential' | 'Commercial';
  }): Promise<void> => {
    if (!auth.currentUser || !profile) {
      throw new Error('You must be signed in to update your profile.');
    }
    const path = `users/${auth.currentUser.uid}`;
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        fullName: updates.fullName.trim().slice(0, 100),
        phone: updates.phone.trim().slice(0, 30),
        address: updates.address.trim().slice(0, 200),
        meterNumber: updates.meterNumber.trim().slice(0, 50),
        preferredCategory: updates.preferredCategory,
        updatedAt: serverTimestamp(),
      });
      await updateProfile(auth.currentUser, { displayName: updates.fullName.trim() });
      setProfile({
        ...profile,
        fullName: updates.fullName.trim(),
        phone: updates.phone.trim(),
        address: updates.address.trim(),
        meterNumber: updates.meterNumber.trim(),
        preferredCategory: updates.preferredCategory,
      });
      await logActivity({
        actorUid: auth.currentUser.uid,
        actorEmail: profile.email,
        actorRole: isBootstrapAdmin || adminRecord?.status === 'active' ? 'ADMIN' : 'USER',
        action: 'UPDATE_PROFILE',
        targetCollection: 'users',
        targetId: auth.currentUser.uid,
        details: 'Updated consumer profile metadata',
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const changeUserPassword = async (newPassword: string): Promise<void> => {
    if (!auth.currentUser) {
      throw new Error('You must be signed in to change your password.');
    }
    try {
      await updatePassword(auth.currentUser, newPassword);
    } catch (err) {
      throw new Error(mapAuthError(err));
    }
  };

  const resendVerificationEmail = async (): Promise<void> => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/too-many-requests') {
        throw new Error(
          'A verification email was sent recently. Please check your inbox (or spam folder) and wait a few minutes before requesting another.'
        );
      }
      throw new Error(mapAuthError(err));
    }
  };

  const isBootstrapAdmin = isPrimaryAdminUser(firebaseUser);
  const isAdmin = isBootstrapAdmin || adminRecord?.status === 'active';
  const adminPermissions: AdminPermission[] = isBootstrapAdmin
    ? [...ALL_ADMIN_PERMISSIONS]
    : adminRecord?.status === 'active'
      ? adminRecord.accessLevel === 'SUPER_ADMIN' || !adminRecord.permissions?.length
        ? [...ALL_ADMIN_PERMISSIONS]
        : adminRecord.permissions
      : [];
  const adminRoleLabel = isBootstrapAdmin
    ? 'Super Administrator'
    : adminRecord?.roleLabel ||
      (adminRecord?.accessLevel === 'SUPER_ADMIN' ? 'Super Administrator' : 'Authorized Admin');
  const hasAdminPermission = useCallback(
    (perm: AdminPermission): boolean => {
      if (!isAdmin) return false;
      if (isBootstrapAdmin || adminRecord?.accessLevel === 'SUPER_ADMIN') return true;
      if (!adminRecord?.permissions?.length) return true;
      return adminRecord.permissions.includes(perm);
    },
    [isAdmin, isBootstrapAdmin, adminRecord]
  );
  const isDeactivated = Boolean(profile && profile.status === 'deactivated' && !isBootstrapAdmin);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        adminRecord,
        isAdmin,
        isBootstrapAdmin,
        adminPermissions,
        adminRoleLabel,
        hasAdminPermission,
        isDeactivated,
        loading,
        settings,
        refreshSettings,
        refreshProfile,
        signUpWithEmail,
        signInWithEmail,
        signInWithGoogle,
        signOutUser,
        sendResetPasswordEmail,
        updateUserProfileData,
        changeUserPassword,
        resendVerificationEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
