import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { getServerSupabase } from "@/lib/supabase/server";

/** The link in HowFar's confirmation / login emails lands here: checks it, signs the person in, and continues. */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const token_hash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const supabase = await getServerSupabase();
  if (!token_hash || !type || !["signup", "magiclink", "email", "recovery", "invite"].includes(type) || !supabase) {
    return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent("That link isn’t valid. Log in or sign up again."), url.origin));
  }
  const { data, error } = await supabase.auth.verifyOtp({ token_hash, type });
  if (error || !data.user) {
    return NextResponse.redirect(new URL("/login?error=" + encodeURIComponent("That link has expired or was already used. Log in, or sign up again for a new link."), url.origin));
  }
  const { data: profile } = await supabase.from("profiles").select("onboarded_at").eq("id", data.user.id).maybeSingle();
  const dest = type === "recovery" ? "/reset-password" : (profile as { onboarded_at?: string | null } | null)?.onboarded_at ? "/dashboard" : "/onboarding";
  return NextResponse.redirect(new URL(dest, url.origin));
}
