import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";

/** Host app pages: signed-in only once Supabase is configured. */
const appRoutes = ["/dashboard", "/bookings", "/event-types", "/availability", "/meetings", "/attendance", "/giving", "/messages", "/settings", "/onboarding", "/notifications"];

/** Keeps the Supabase session cookie fresh on every request. No-op in demo mode. */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (!isSupabaseConfigured) return response;
  const path = request.nextUrl.pathname;
  const isApp = appRoutes.some((r) => path === r || path.startsWith(r + "/"));
  // Only pages that need to know who you are wait on Supabase. Everything else
  // (landing, booking pages, API calls, prefetches, files) goes straight through.
  if (!isApp && path !== "/login" && path !== "/signup") return response;
  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // getClaims checks the signed session locally when the project uses signing keys,
  // so most page loads skip a round trip to Supabase.
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims?.sub ? { id: data.claims.sub } : null;
  if (isApp && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", path);
    return NextResponse.redirect(url);
  }
  if (user && (path === "/login" || path === "/signup")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/static|_next/image|favicon.ico|sw.js|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp3|ico|txt|js|css|woff2?)$).*)"],
};
