/**
 * Firebase is the backend now. When these public values are set, Supabase is switched off
 * (its code is kept but never runs). With neither set, the app runs in preview mode.
 * The Zora project's public web settings are the defaults (public by design; firestore.rules protects data).
 * Firebase console → Project settings → General → Your apps → Web app → SDK setup and configuration.
 */
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyCd2LA9WzoRVDRdD4ju4OWAxf8u8NVXiVQ",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "zora-47d32.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "zora-47d32",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || "zora-47d32.firebasestorage.app",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "517985443060",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:517985443060:web:c620f0b915792653d912a1",
};
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
/** Name of the cookie that marks a signed-in browser (checked properly on the server). */
export const SESSION_COOKIE = "__session";
