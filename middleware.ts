import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured, supabaseAnonKey, supabaseUrl } from "@/lib/supabase/config";
import { SESSION_COOKIE, isFirebaseConfigured } from "@/lib/firebase/config";

/** Host app pages: signed-in only once Supabase is configured. */
const appRoutes = ["/dashboard", "/booking", "/requests", "/items", "/people", "/groups", "/search", "/meet", "/calendar", "/bookings", "/event-types", "/availability", "/meetings", "/attendance", "/giving", "/messages", "/settings", "/onboarding", "/notifications"];

/** Keeps the Supabase session cookie fresh on every request. No-op in demo mode. */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const path = request.nextUrl.pathname;
  // One way in: the old sign-in and sign-up pages go to the email-and-code screens.
  if (path === "/login" || path === "/signup") {
    const url = request.nextUrl.clone();
    url.pathname = "/start";
    return NextResponse.redirect(url);
  }
  if (isFirebaseConfigured) {
    // Firebase: the session cookie marks a signed-in browser; API routes verify it properly.
    const isApp = appRoutes.some((r) => path === r || path.startsWith(r + "/"));
    if (isApp && !request.cookies.get(SESSION_COOKIE)?.value) {
      const url = request.nextUrl.clone();
      url.pathname = "/start";
      url.search = "";
      url.searchParams.set("next", path);
      return NextResponse.redirect(url);
    }
    return response;
  }
  if (!isSupabaseConfigured) return response;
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
    url.pathname = "/start";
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
