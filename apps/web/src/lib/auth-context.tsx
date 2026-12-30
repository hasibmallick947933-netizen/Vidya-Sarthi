"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  User as FirebaseUser,
} from "firebase/auth";
import { AuthenticatedUser, Permission } from "@vidya-sarthi/shared";
import { apiRequest } from "./api";
import { getFirebaseWebAuth, isFirebaseWebConfigured } from "./firebase";

interface AuthContextValue {
  user: AuthenticatedUser | null;
  permissions: Permission[];
  firebaseUser: FirebaseUser | null;
  loading: boolean;
  firebaseReady: boolean;
  signInWithIdentifier: (identifier: string, password: string) => Promise<AuthenticatedUser>;
  requestPasswordReset: (identifier: string) => Promise<string>;
  completeFirstLoginPasswordUpdate: (newPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const firebaseReady = isFirebaseWebConfigured();

  const hydrateSession = useCallback(async (fbUser: FirebaseUser) => {
    const token = await fbUser.getIdToken();
    const data = await apiRequest<{ user: AuthenticatedUser; permissions: Permission[] }>(
      "/auth/me",
      { method: "GET", token }
    );
    setUser(data.user);
    setPermissions(data.permissions);
    return data.user;
  }, []);

  useEffect(() => {
    if (!firebaseReady) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseWebAuth();
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setFirebaseUser(nextUser);
      if (!nextUser) {
        setUser(null);
        setPermissions([]);
        setLoading(false);
        return;
      }

      try {
        await hydrateSession(nextUser);
      } catch {
        setUser(null);
        setPermissions([]);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [firebaseReady, hydrateSession]);

  const signInWithIdentifier = useCallback(
    async (identifier: string, password: string) => {
      const resolved = await apiRequest<{
        email: string;
        uniqueLoginId: string;
        mustChangePassword: boolean;
      }>("/auth/resolve-identifier", {
        method: "POST",
        body: JSON.stringify({ identifier }),
      });

      const auth = getFirebaseWebAuth();
      const credential = await signInWithEmailAndPassword(auth, resolved.email, password);
      return hydrateSession(credential.user);
    },
    [hydrateSession]
  );

  const requestPasswordReset = useCallback(async (identifier: string) => {
    const resolved = await apiRequest<{ email: string; uniqueLoginId: string }>(
      "/auth/forgot-password-request",
      {
        method: "POST",
        body: JSON.stringify({ identifier }),
      }
    );

    const auth = getFirebaseWebAuth();
    await sendPasswordResetEmail(auth, resolved.email);
    return resolved.email;
  }, []);

  const completeFirstLoginPasswordUpdate = useCallback(
    async (newPassword: string) => {
      const auth = getFirebaseWebAuth();
      if (!auth.currentUser) {
        throw new Error("No authenticated session found.");
      }

      await updatePassword(auth.currentUser, newPassword);
      const token = await auth.currentUser.getIdToken(true);
      await apiRequest("/auth/change-password-complete", {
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
    const auth = getFirebaseWebAuth();
    const token = auth.currentUser ? await auth.currentUser.getIdToken() : null;
    if (token) {
      await apiRequest("/auth/logout", { method: "POST", token }).catch(() => undefined);
    }
    await signOut(auth);
    setUser(null);
    setPermissions([]);
  }, [firebaseReady]);

  const getIdToken = useCallback(async () => {
    if (!firebaseUser) return null;
    return firebaseUser.getIdToken();
  }, [firebaseUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        firebaseUser,
        loading,
        firebaseReady,
        signInWithIdentifier,
        requestPasswordReset,
        completeFirstLoginPasswordUpdate,
        logout,
        getIdToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
