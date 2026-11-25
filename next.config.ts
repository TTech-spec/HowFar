import type { NextConfig } from "next";

// Accept the Supabase keys under any of the names Supabase / Vercel use,
// and clean up stray spaces or quotes from copy-paste.
const pick = (...names: string[]) => {
  for (const n of names) {
    const v = process.env[n]?.trim().replace(/^["']|["']$/g, "");
    if (v) return v;
  }
  return "";
};
// Vite-style names (VITE_…) are accepted too, for projects whose Supabase variables were set up that way.
const supabaseUrl = pick("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PROJECT_URL", "VITE_SUPABASE_URL");
const supabaseKey = pick(
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY",
  "SUPABASE_ANON_KEY",
  "SUPABASE_PUBLISHABLE_KEY",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY",
  "VITE_SUPABASE_ANON_KEY"
);
if (!supabaseUrl || !supabaseKey) {
  console.warn(`[HowFar] Supabase not configured in this build: url ${supabaseUrl ? "found" : "MISSING"}, key ${supabaseKey ? "found" : "MISSING"}`);
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Basic browser protections on every page.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // HowFar pages can't be framed by other sites (stops click-jacking).
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(self), display-capture=(self), geolocation=(), payment=()" },
        ],
      },
    ];
  },
  env: {
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: supabaseKey,
    NEXT_PUBLIC_SUPABASE_URL_FOUND: supabaseUrl ? "1" : "",
    NEXT_PUBLIC_SUPABASE_KEY_FOUND: supabaseKey ? "1" : "",
  },
};

export default nextConfig;
