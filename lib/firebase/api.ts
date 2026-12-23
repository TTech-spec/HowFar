"use client";
/** Calls one of Zora's own server routes as the signed-in person, in the workspace they have chosen. */
export async function fbApi<T>(path: string, body?: Record<string, unknown> | Blob | null): Promise<T> {
  const { fbAuth } = await import("@/lib/firebase/client");
  const token = await fbAuth()?.currentUser?.getIdToken().catch(() => null);
  let acting: string | null = null;
  try {
    acting = localStorage.getItem("hf-acting");
  } catch {}
  const blob = typeof Blob !== "undefined" && body instanceof Blob;
  const res = await fetch(path, {
    method: body ? "POST" : "GET",
    headers: { ...(body && !blob ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(acting ? { "X-Zora-Workspace": acting } : {}) },
    body: body ? (blob ? (body as Blob) : JSON.stringify(body)) : undefined,
  });
  const j = (await res.json().catch(() => ({}))) as T & { error?: string | { message?: string } };
  if (!res.ok) {
    const m = typeof j.error === "string" ? j.error : j.error?.message;
    throw new Error(m === "not_configured" ? "This needs the Firebase server key in Vercel." : m || "Something went wrong. Try again.");
  }
  return j;
}
