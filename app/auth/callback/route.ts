import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

/** Google/Apple sign-in and email-confirmation links land here, then continue to `next`. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/dashboard";
  const supabase = await getServerSupabase();
  let dest = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  if (code && supabase) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error.message)}`, url.origin));
    const user = data.user;
    const viaProvider = user?.app_metadata?.provider && user.app_metadata.provider !== "email";
    if (user && viaProvider) {
      // Google/Apple: straight to the dashboard. Their name and photo come from the provider,
      // and anything else can be filled in later from settings.
      if (dest === "/onboarding") dest = "/dashboard";
      const { data: profile } = await supabase.from("profiles").select("onboarded_at").eq("id", user.id).maybeSingle();
      if (!(profile as { onboarded_at?: string | null } | null)?.onboarded_at) {
        const meta = user.user_metadata ?? {};
        await supabase
          .from("profiles")
          .update({ onboarded_at: new Date().toISOString(), ...(meta.full_name || meta.name ? { full_name: meta.full_name ?? meta.name } : {}), ...(meta.avatar_url ? { avatar_url: meta.avatar_url } : {}) })
          .eq("id", user.id)
          .is("onboarded_at", null);
      }
    } else if (dest === "/onboarding" && user) {
      // Email sign-ups who already finished onboarding go straight to their dashboard.
      const { data: profile } = await supabase.from("profiles").select("onboarded_at").eq("id", user.id).maybeSingle();
      if ((profile as { onboarded_at?: string | null } | null)?.onboarded_at) dest = "/dashboard";
    }
  }
  return NextResponse.redirect(new URL(dest, url.origin));
}
