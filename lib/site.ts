/**
 * The one public address of the app, used for sign-in and email links so they never point at a
 * Vercel preview or project address. Set NEXT_PUBLIC_APP_URL in Vercel (e.g. https://how-far-gules.vercel.app);
 * without it, the address the person is on right now is used.
 */
export function siteUrl() {
  const fixed = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "");
  if (fixed) return fixed;
  return typeof window !== "undefined" ? window.location.origin : "";
}
