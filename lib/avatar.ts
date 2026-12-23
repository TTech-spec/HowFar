"use client";
import { getSupabase } from "@/lib/supabase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbApi } from "@/lib/firebase/api";

/** Square-crops and shrinks a photo to 512px JPEG so uploads are small on mobile data. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const side = Math.min(img.width, img.height);
  const size = Math.min(512, side);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  return new Promise((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.85));
}

/** Uploads a profile photo for the signed-in user and saves it on their profile. Returns the public URL. */
export async function uploadAvatar(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Pick a JPG or PNG picture.");
  if (isFirebaseConfigured) {
    const { url } = await fbApi<{ url: string }>("/api/avatar", await shrinkPhoto(file));
    const { resetSession } = await import("@/lib/data");
    resetSession();
    window.dispatchEvent(new CustomEvent("hf-avatar", { detail: url }));
    return url;
  }
  const supabase = getSupabase();
  const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
  if (!supabase || !data.user) throw new Error("Sign in again to add a photo.");
  const blob = await shrinkPhoto(file);
  const path = `${data.user.id}/avatar-${Date.now()}.jpg`;
  const { error } = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(/bucket/i.test(error.message) ? "Photo storage isn’t set up yet (run migration 0012)." : error.message);
  const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  const { error: e2 } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", data.user.id);
  if (e2) throw new Error(e2.message);
  window.dispatchEvent(new CustomEvent("hf-avatar", { detail: url }));
  return url;
}
