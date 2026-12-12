import { isFirebaseConfigured } from "@/lib/firebase/config";

/**
 * Supabase is switched OFF while the app moves to Firebase: once the Firebase values are set,
 * none of the Supabase code runs. Delete NEXT_PUBLIC_FIREBASE_* to fall back to Supabase.
 */
export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const isSupabaseConfigured = !isFirebaseConfigured && Boolean(supabaseUrl && supabaseAnonKey);
