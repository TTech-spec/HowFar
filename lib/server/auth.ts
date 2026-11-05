import "server-only";
import { getServerSupabase } from "@/lib/supabase/server";

/** The signed-in host for an API route, or null. */
export async function currentUser() {
  const supabase = await getServerSupabase();
  if (!supabase) return { supabase: null, user: null };
  const { data } = await supabase.auth.getUser();
  return { supabase, user: data.user };
}
