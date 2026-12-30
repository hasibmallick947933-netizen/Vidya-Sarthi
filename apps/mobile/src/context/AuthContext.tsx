import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  User as FirebaseUser,
} from "firebase/auth";
import { AuthenticatedUser, Permission } from "@vidya-sarthi/shared";
import { mobileApiRequest } from "../config/api";
import { getFirebaseMobileAuth, isFirebaseMobileConfigured } from "../config/firebase";

const ONBOARDING_KEY = "vidya_sarthi_onboarding_complete";
const LAST_LOGIN_ID_KEY = "vidya_sarthi_last_login_id";

interface MobileAuthContextValue {
  user: AuthenticatedUser | null;
  permissions: Permission[];
  loading: boolean;
  hasSeenOnboarding: boolean;
  firebaseReady: boolean;
  markOnboardingComplete: () => Promise<void>;
  signInWithIdentifier: (identifier: string, password: string) => Promise<AuthenticatedUser>;
  requestPasswordReset: (identifier: string) => Promise<string>;
  completeFirstLoginPasswordUpdate: (newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
}

const MobileAuthContext = createContext<MobileAuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState(false);
  const firebaseReady = isFirebaseMobileConfigured();

  const hydrateSession = useCallback(async (fbUser: FirebaseUser) => {
    const token = await fbUser.getIdToken();
    const data = await mobileApiRequest<{ user: AuthenticatedUser; permissions: Permission[] }>(
      "/auth/me",
      { method: "GET", token }
    );
    await SecureStore.setItemAsync(LAST_LOGIN_ID_KEY, data.user.uniqueLoginId);
    setUser(data.user);
    setPermissions(data.permissions);
    return data.user;
  }, []);

  useEffect(() => {
    SecureStore.getItemAsync(ONBOARDING_KEY)
      .then((val) => setHasSeenOnboarding(val === "true"))
      .catch(() => setHasSeenOnboarding(false));

    if (!firebaseReady) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseMobileAuth();
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setPermissions([]);
        setLoading(false);
        return;
      }
      try {
        await hydrateSession(fbUser);
      } catch {
        setUser(null);
        setPermissions([]);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [firebaseReady, hydrateSession]);

  const markOnboardingComplete = useCallback(async () => {
    await SecureStore.setItemAsync(ONBOARDING_KEY, "true");
    setHasSeenOnboarding(true);
  }, []);

  const signInWithIdentifier = useCallback(
    async (identifier: string, password: string) => {
      const resolved = await mobileApiRequest<{
        email: string;
        uniqueLoginId: string;
        mustChangePassword: boolean;
      }>("/auth/resolve-identifier", {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });

      const auth = getFirebaseMobileAuth();
      const credential = await signInWithEmailAndPassword(auth, resolved.email, password);
      return hydrateSession(credential.user);
    },
    [hydrateSession]
  );

  const requestPasswordReset = useCallback(async (identifier: string) => {
    const resolved = await mobileApiRequest<{ email: string }>(
      "/auth/forgot-password-request",
      {
        method: "POST",
        body: JSON.stringify({ identifier }),
      }
    );
    const auth = getFirebaseMobileAuth();
    await sendPasswordResetEmail(auth, resolved.email);
    return resolved.email;
  }, []);

  const completeFirstLoginPasswordUpdate = useCallback(
    async (newPassword: string) => {
      const auth = getFirebaseMobileAuth();
      if (!auth.currentUser) throw new Error("No active authenticated user.");
      await updatePassword(auth.currentUser, newPassword);
      const token = await auth.currentUser.getIdToken(true);
      await mobileApiRequest("/auth/change-password-complete", {
        method: "POST",
        token,
        body: JSON.stringify({ confirmed: true }),
      });
      await hydrateSession(auth.currentUser);
    },
    [hydrateSession]
  );

  const logout = useCallback(async () => {
    if (!firebaseReady) return;
    const auth = getFirebaseMobileAuth();
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    if (token) {
      await mobileApiRequest("/auth/logout", { method: "POST", token }).catch(() => undefined);
    }
    await signOut(auth);
    setUser(null);
    setPermissions([]);
  }, [firebaseReady]);

  return (
    <MobileAuthContext.Provider
      value={{
        user,
        permissions,
        loading,
        hasSeenOnboarding,
        firebaseReady,
        markOnboardingComplete,
        signInWithIdentifier,
        requestPasswordReset,
        completeFirstLoginPasswordUpdate,
        logout,
      }}
    >
      {children}
    </MobileAuthContext.Provider>
  );
}

export function useMobileAuth() {
  const ctx = useContext(MobileAuthContext);
  if (!ctx) throw new Error("useMobileAuth must be used inside AuthProvider");
  return ctx;
}
