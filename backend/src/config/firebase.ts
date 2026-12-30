import admin from "firebase-admin";
import { env } from "./env";

export interface VerifiedFirebaseToken {
  uid: string;
  email?: string;
  emailVerified?: boolean;
}

export type FirebaseTokenVerifier = (idToken: string) => Promise<VerifiedFirebaseToken>;

let firebaseAppInitialized = false;

export function getFirebaseAdminApp(): admin.app.App {
  if (admin.apps.length > 0 && admin.apps[0]) {
    firebaseAppInitialized = true;
    return admin.apps[0];
  }

  if (!env.FIREBASE_PROJECT_ID || !env.FIREBASE_CLIENT_EMAIL || !env.FIREBASE_PRIVATE_KEY) {
    throw new Error(
      "Firebase Admin credentials (FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY) are not configured."
    );
  }

  const app = admin.initializeApp({
    credential: admin.credential.cert({
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
    }),
  });
  firebaseAppInitialized = true;
  return app;
}

export function isFirebaseConfigured(): boolean {
  return (
    firebaseAppInitialized ||
    Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY)
  );
}

export const defaultFirebaseTokenVerifier: FirebaseTokenVerifier = async (idToken: string) => {
  const app = getFirebaseAdminApp();
  const decoded = await app.auth().verifyIdToken(idToken, true);
  return {
    uid: decoded.uid,
    email: decoded.email,
    emailVerified: decoded.email_verified,
  };
};
