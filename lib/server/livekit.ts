import "server-only";

const clean = (v?: string) => v?.trim().replace(/^["']|["']$/g, "") || "";

/**
 * LiveKit settings, read at request time so no rebuild is needed after changing them.
 * Accepts LiveKit's own names (LIVEKIT_URL) as well as NEXT_PUBLIC_LIVEKIT_URL.
 */
export function liveKitConfig() {
  const key = clean(process.env.LIVEKIT_API_KEY);
  const secret = clean(process.env.LIVEKIT_API_SECRET);
  let url = clean(process.env.LIVEKIT_URL) || clean(process.env.NEXT_PUBLIC_LIVEKIT_URL) || clean(process.env.LIVEKIT_WS_URL);
  if (url && !/^wss?:\/\//.test(url)) url = "wss://" + url.replace(/^https?:\/\//, "");
  url = url.replace(/^https:\/\//, "wss://").replace(/\/$/, "");
  const missing = [!url && "LIVEKIT_URL", !key && "LIVEKIT_API_KEY", !secret && "LIVEKIT_API_SECRET"].filter(Boolean) as string[];
  // A common mix-up: pasting the secret into the key field (keys start with "API").
  const warning = key && !/^API/i.test(key) ? "LIVEKIT_API_KEY doesn’t look like a LiveKit key (it usually starts with “API”). Check you didn’t swap the key and the secret." : null;
  return { key, secret, url, missing, warning };
}
