import "server-only";

/**
 * Audius: free music API from independent artists, allowed to be streamed in apps.
 * Docs: https://docs.audius.org/developers/api
 */
export const AUDIUS_APP = process.env.AUDIUS_APP_NAME || "HowFar";
const DISCOVERY = process.env.AUDIUS_API_URL || "https://api.audius.co";

let host: { url: string; at: number } | null = null;

/** Audius runs many API servers; this picks a healthy one and remembers it for 10 minutes. */
export async function audiusHost(): Promise<string> {
  if (host && Date.now() - host.at < 10 * 60_000) return host.url;
  const res = await fetch(DISCOVERY, { cache: "no-store" });
  if (!res.ok) throw new Error(`Audius is not reachable (${res.status})`);
  const list = ((await res.json()) as { data?: string[] }).data ?? [];
  if (!list.length) throw new Error("Audius returned no servers");
  host = { url: list[Math.floor(Math.random() * list.length)].replace(/\/$/, ""), at: Date.now() };
  return host.url;
}
export function resetAudiusHost() {
  host = null;
}

export type AudiusTrack = {
  id: string;
  title: string;
  duration: number;
  is_streamable?: boolean;
  artwork?: Record<string, string> | null;
  user: { name: string; handle: string };
  permalink?: string;
};
