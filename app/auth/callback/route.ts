import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";

/** Google/Apple sign-in and email-confirmation links land here, then continue to `next`. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next") ?? "/onboarding";
  const supabase = await getServerSupabase();
  if (code && supabase) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(error.message)}`, url.origin));
  }
  return NextResponse.redirect(new URL(next.startsWith("/") ? next : "/onboarding", url.origin));
}
