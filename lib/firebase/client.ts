"use client";
import { type FirebaseApp, getApp, getApps, initializeApp } from "firebase/app";
import { type Auth, getAuth } from "firebase/auth";
import { type Firestore, getFirestore } from "firebase/firestore";
import { firebaseConfig, isFirebaseConfigured } from "./config";

let app: FirebaseApp | null = null;
export function firebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  app ??= getApps().length ? getApp() : initializeApp(firebaseConfig);
  return app;
}
export const fbAuth = (): Auth | null => (firebaseApp() ? getAuth(firebaseApp()!) : null);
export const fbDb = (): Firestore | null => (firebaseApp() ? getFirestore(firebaseApp()!) : null);

/** Resolves once Firebase has restored the signed-in person (or found nobody). */
export function currentFbUser() {
  const auth = fbAuth();
  if (!auth) return Promise.resolve(null);
  return auth.authStateReady().then(() => auth.currentUser);
}

/** After any sign-in, hand the ID token to the server so it sets the session cookie. */
export async function startServerSession() {
  const u = fbAuth()?.currentUser;
  if (!u) return;
  const idToken = await u.getIdToken();
  const res = await fetch("/api/auth/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken }) }).catch(() => null);
  // Without the cookie every app page sends the person straight back to sign-in, so say why instead.
  if (!res?.ok) throw new Error(res?.status === 503 ? "The server’s Firebase key isn’t set up yet (FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in Vercel)." : "The server couldn’t start your session. Check the Firebase key in Vercel, then try again.");
}
export async function fbSignOut() {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
  await fbAuth()?.signOut();
}
