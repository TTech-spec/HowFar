/**
 * Firebase is the backend now. When these public values are set, Supabase is switched off
 * (its code is kept but never runs). With neither set, the app runs in preview mode.
 * Firebase console → Project settings → General → Your apps → Web app → SDK setup and configuration.
 */
export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? "",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? "",
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? "",
};
export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
/** Name of the cookie that marks a signed-in browser (checked properly on the server). */
export const SESSION_COOKIE = "__session";
