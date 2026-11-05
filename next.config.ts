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
const supabaseUrl = pick("NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PROJECT_URL");
const supabaseKey = pick(
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY",
  "SUPABASE_ANON_KEY",
  "SUPABASE_PUBLISHABLE_KEY"
);
if (!supabaseUrl || !supabaseKey) {
  console.warn(`[HowFar] Supabase not configured in this build: url ${supabaseUrl ? "found" : "MISSING"}, key ${supabaseKey ? "found" : "MISSING"}`);
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: {
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: supabaseKey,
    NEXT_PUBLIC_SUPABASE_URL_FOUND: supabaseUrl ? "1" : "",
    NEXT_PUBLIC_SUPABASE_KEY_FOUND: supabaseKey ? "1" : "",
  },
};

export default nextConfig;
