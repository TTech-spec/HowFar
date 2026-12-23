"use client";
import * as React from "react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { fbBooking, resetSession, useSession } from "@/lib/data";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Camera, Loader2 } from "lucide-react";
import { uploadAvatar } from "@/lib/avatar";

/** Your own profile: name, booking-link username and timezone. Saves to Supabase. */
export function ProfileCard() {
  const { user, profile, loading } = useSession();
  const [v, setV] = React.useState({ full_name: "", username: "", timezone: "", headline: "", bio: "", languages: "", website: "" });
  const [saving, setSaving] = React.useState(false);
  const [photo, setPhoto] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => setPhoto(profile?.avatar_url ?? null), [profile?.avatar_url]);
  async function pick(file: File) {
    setUploading(true);
    const before = photo;
    const local = URL.createObjectURL(file);
    setPhoto(local);
    try {
      setPhoto(await uploadAvatar(file));
      toast.success("Photo updated");
    } catch (e) {
      setPhoto(before);
      toast.error("Couldn’t change your photo", { description: (e as Error).message });
    } finally {
      URL.revokeObjectURL(local);
      setUploading(false);
    }
  }
  React.useEffect(() => {
    if (profile) setV({ full_name: profile.full_name ?? "", username: profile.username ?? "", timezone: profile.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone, headline: profile.headline ?? "", bio: profile.bio ?? "", languages: profile.languages ?? "", website: profile.website ?? "" });
  }, [profile]);
  if (loading) return null;
  if (!user) return <p className="glass rounded-[22px] p-5 text-[15px] text-ink-muted">Log in to edit your profile.</p>;

  const zones = (() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [v.timezone];
    }
  })();

  async function save() {
    const supabase = getSupabase();
    if ((!supabase && !isFirebaseConfigured) || !user) return;
    const username = v.username.trim().toLowerCase();
    if (!/^[a-z0-9-]{3,30}$/.test(username)) return void toast.error("Username: 3–30 letters, numbers or dashes");
    let website = v.website.trim();
    if (website && !/^https?:\/\//i.test(website)) website = "https://" + website;
    if (website && !/^https:\/\/[^\s.]+\.[^\s]+$/i.test(website)) return void toast.error("That website doesn’t look right", { description: "Use something like mysite.com" });
    setSaving(true);
    if (isFirebaseConfigured) {
      try {
        await fbBooking({ action: "saveProfile", full_name: v.full_name.trim() || "Me", username, timezone: v.timezone, headline: v.headline.trim() || null, bio: v.bio.trim() || null, languages: v.languages.trim() || null, website: website || null });
        resetSession();
        toast.success("Profile saved");
      } catch (e) {
        toast.error((e as Error).message);
      }
      return void setSaving(false);
    }
    if (!supabase) return;
    const { error } = await supabase.from("profiles").update({ full_name: v.full_name.trim(), username, timezone: v.timezone }).eq("id", user.id);
    if (error) {
      setSaving(false);
      return void toast.error(error.code === "23505" ? "That username is taken" : "Couldn’t save", { description: error.code === "23505" ? undefined : error.message });
    }
    // Saved separately so the basics still save before migration 0014 adds these columns.
    const { error: e2 } = await supabase
      .from("profiles")
      .update({ headline: v.headline.trim() || null, bio: v.bio.trim() || null, languages: v.languages.trim() || null, website: website || null })
      .eq("id", user.id);
    setSaving(false);
    if (e2) toast.error("Saved your name and link, but not your bio", { description: /headline|bio|column/i.test(e2.message) ? "Run migration 0014 in Supabase first." : e2.message });
    else toast.success("Profile saved");
  }

  const label = "text-[13px] font-semibold text-ink-muted";
  const field = "h-14 w-full rounded-lg bg-surface px-[18px] text-base outline-none placeholder:text-ink-muted";
  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-4">
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pick(f); }} />
        <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="Change profile photo" className="relative grid size-[72px] shrink-0 place-items-center rounded-full bg-[#8a8496] text-[23px] font-semibold text-white transition-transform active:scale-95">
          {photo ? <img src={photo} alt="" className="size-full rounded-full object-cover" /> : (v.full_name || "?").slice(0, 1).toUpperCase()}
          {uploading && <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40"><Loader2 className="size-6 animate-spin text-white" /></span>}
          <span className="absolute -right-1 -bottom-1 grid size-7 place-items-center rounded-full bg-brand text-white ring-2 ring-background"><Camera className="size-3.5" /></span>
        </button>
        <div>
          <p className="text-base font-medium">Profile photo</p>
          <button type="button" onClick={() => fileRef.current?.click()} className="text-sm font-semibold text-accent-text">{photo ? "Change photo" : "Add a photo"}</button>
        </div>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="pf-name" className={label}>Name</label>
        <input id="pf-name" className={field} value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="pf-user" className={label}>Username</label>
        <input id="pf-user" className={field} value={v.username} onChange={(e) => setV({ ...v, username: e.target.value })} />
        <p className="text-[13px] text-ink-muted">Your booking link ends in /book/{v.username || "you"}</p>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="pf-tz" className={label}>Timezone</label>
        <select id="pf-tz" value={v.timezone} onChange={(e) => setV({ ...v, timezone: e.target.value })} className={field}>
          {zones.map((z) => (
            <option key={z}>{z}</option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="pf-headline" className={label}>Headline</label>
        <input id="pf-headline" className={field} maxLength={80} placeholder="Career coach for young professionals in Lagos" value={v.headline} onChange={(e) => setV({ ...v, headline: e.target.value })} />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="pf-bio" className={label}>About you</label>
        <textarea id="pf-bio" maxLength={600} rows={4} placeholder="What you help people with, and what to expect from a session." value={v.bio} onChange={(e) => setV({ ...v, bio: e.target.value })} className="w-full resize-none rounded-lg bg-surface p-[18px] text-base outline-none placeholder:text-ink-muted" />
        <p className="text-right text-[13px] text-ink-muted">{v.bio.length}/600</p>
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="pf-lang" className={label}>Languages</label>
        <input id="pf-lang" className={field} maxLength={80} placeholder="English, Yorùbá" value={v.languages} onChange={(e) => setV({ ...v, languages: e.target.value })} />
      </div>
      <div className="grid gap-1.5">
        <label htmlFor="pf-web" className={label}>Website or social link</label>
        <input id="pf-web" className={field} maxLength={200} placeholder="instagram.com/yourname" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} />
      </div>
      <Button size="xl" className="mt-2 w-full" onClick={save} disabled={saving}>
        {saving ? "Saving…" : "Save"}
      </Button>
      {v.username && (
        <a href={`/book/${v.username}`} target="_blank" className="h-11 text-center text-sm font-semibold text-accent-text">
          See your booking page
        </a>
      )}
    </div>
  );
}
