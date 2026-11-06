import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

/** Google/Apple sign-in and email-confirmation links land here, then continue to `next`. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/onboarding";
  const supabase = await getServerSupabase();
  let dest = next.startsWith("/") && !next.startsWith("//") ? next : "/onboarding";
  if (code && supabase) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error.message)}`, url.origin));
    // People who already finished onboarding go straight to their dashboard.
    if (dest === "/onboarding" && data.user) {
      const { data: profile } = await supabase.from("profiles").select("onboarded_at").eq("id", data.user.id).maybeSingle();
      if ((profile as { onboarded_at?: string | null } | null)?.onboarded_at) dest = "/dashboard";
    }
  }
  return NextResponse.redirect(new URL(dest, url.origin));
}
