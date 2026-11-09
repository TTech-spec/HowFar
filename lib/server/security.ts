import "server-only";
import { timingSafeEqual } from "crypto";
import { lookup } from "dns/promises";
import { isIP } from "net";

/** Compare secrets in constant time (no timing hints for guessers). */
export function safeEqual(a: string | null | undefined, b: string | null | undefined) {
  if (!a || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * Simple per-key rate limit (sliding window, in memory). On Vercel each server instance keeps its
 * own count, so this slows abuse rather than making it impossible; spending limits at the AI and
 * email providers are the real backstop.
 */
const hits = new Map<string, number[]>();
export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => t > now - windowMs);
  if (list.length >= max) {
    hits.set(key, list);
    return { ok: false, retryAfter: Math.ceil((list[0] + windowMs - now) / 1000) };
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => t > now - windowMs)) hits.delete(k);
  return { ok: true, retryAfter: 0 };
}

export function clientIp(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

function privateIp(ip: string) {
  const v = ip.replace(/^::ffff:/i, "");
  if (isIP(v) === 4) {
    const [a, b] = v.split(".").map(Number);
    return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const s = v.toLowerCase();
  return s === "::1" || s === "::" || s.startsWith("fc") || s.startsWith("fd") || s.startsWith("fe8") || s.startsWith("fe9") || s.startsWith("fea") || s.startsWith("feb");
}

/**
 * Fetch a URL a user gave us (calendar links), refusing anything that points inside our own
 * network: https only, public IP addresses only (checked again after every redirect), size-capped.
 */
export async function safeFetchText(raw: string, { maxBytes = 3_000_000, timeoutMs = 8000 } = {}): Promise<string> {
  let url = new URL(raw);
  for (let hop = 0; hop < 4; hop++) {
    if (url.protocol !== "https:") throw new Error("Only https links are allowed");
    if (url.username || url.password) throw new Error("Links with passwords aren’t allowed");
    if (url.port && url.port !== "443") throw new Error("That link uses an unusual port");
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const addrs = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    if (!addrs.length || addrs.some((a) => privateIp(a.address))) throw new Error("That link points to a private address");
    const res = await fetch(url, { redirect: "manual", headers: { Accept: "text/calendar, text/plain" }, signal: AbortSignal.timeout(timeoutMs) });
    if (res.status >= 300 && res.status < 400) {
      const next = res.headers.get("location");
      if (!next) throw new Error("The link redirected nowhere");
      url = new URL(next, url);
      continue;
    }
    if (!res.ok) throw new Error(`Calendar link answered ${res.status}`);
    const reader = res.body?.getReader();
    if (!reader) return "";
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error("That calendar is too big to read");
      }
      chunks.push(value);
    }
    return new TextDecoder().decode(Buffer.concat(chunks));
  }
  throw new Error("Too many redirects");
}
