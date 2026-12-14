import "server-only";
import { type App, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

/**
 * Server side Firebase. Needs the service account, set in Vercel as three variables:
 * FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY (paste with its \n line breaks) and NEXT_PUBLIC_FIREBASE_PROJECT_ID.
 */
export const isFirebaseAdminConfigured = Boolean(process.env.FIREBASE_CLIENT_EMAIL && process.env.FIREBASE_PRIVATE_KEY );

/** Accepts the key however it was pasted: with quotes, with \\n text, or the whole JSON file. */
function cleanKey(raw: string) {
  let k = raw.trim();
  if (k.startsWith("{")) {
    try {
      k = (JSON.parse(k) as { private_key?: string }).private_key ?? k;
    } catch {}
  }
  k = k.replace(/^["']|["'],?$/g, "").replace(/\\n/g, "\n").trim();
  return k.endsWith("\n") ? k : `${k}\n`;
}

function adminApp(): App {
  if (getApps().length) return getApps()[0]!;
  return initializeApp({
    credential: cert({
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "zora-47d32",
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL!.trim().replace(/^["']|["'],?$/g, ""),
      privateKey: cleanKey(process.env.FIREBASE_PRIVATE_KEY!),
    }),
  });
}
export const adminAuth = () => getAuth(adminApp());
export const adminDb = () => getFirestore(adminApp());
