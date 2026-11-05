import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/supabase/config";

let admin: SupabaseClient | null = null;

/**
 * Service-role client for server jobs (reminders, webhooks). Bypasses row-level
 * security, so it must never be imported into client code. Null when not configured.
 */
export function getAdmin(): SupabaseClient | null {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !key) return null;
  admin ??= createClient(supabaseUrl, key, { auth: { persistSession: false } });
  return admin;
}
