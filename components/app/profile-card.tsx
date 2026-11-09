"use client";
import * as React from "react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/data";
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
  if (loading || !user) return null;

  const zones = (() => {
    try {
      return Intl.supportedValuesOf("timeZone");
    } catch {
      return [v.timezone];
    }
  })();

  async function save() {
    const supabase = getSupabase();
    if (!supabase || !user) return;
    const username = v.username.trim().toLowerCase();
    if (!/^[a-z0-9-]{3,30}$/.test(username)) return void toast.error("Username: 3–30 letters, numbers or dashes");
    let website = v.website.trim();
    if (website && !/^https?:\/\//i.test(website)) website = "https://" + website;
    if (website && !/^https:\/\/[^\s.]+\.[^\s]+$/i.test(website)) return void toast.error("That website doesn’t look right", { description: "Use something like mysite.com" });
    setSaving(true);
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

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Your profile</CardTitle>
        <CardDescription>Your booking link is howfar.app/book/{v.username || "you"}</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 sm:col-span-3">
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) pick(f); }} />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={uploading} aria-label="Change profile photo" className="relative grid size-20 shrink-0 place-items-center rounded-full border-[3px] border-foreground bg-accent text-2xl font-extrabold text-[#1c1b17] transition-transform active:scale-95">
            {photo ? <img src={photo} alt="" className="size-full rounded-full object-cover" /> : (v.full_name || "?").slice(0, 1).toUpperCase()}
            {uploading && <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40"><Loader2 className="size-6 animate-spin text-white" /></span>}
            <span className="absolute -right-1 -bottom-1 grid size-8 place-items-center rounded-full border-[3px] border-background bg-foreground text-background"><Camera className="size-3.5" /></span>
          </button>
          <div>
            <p className="font-bold">Profile photo</p>
            <p className="text-sm text-muted-foreground">Shows on your booking page and in the app.</p>
            <button type="button" onClick={() => fileRef.current?.click()} className="mt-1 text-sm font-bold underline underline-offset-4">{photo ? "Change photo" : "Add a photo"}</button>
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pf-name">Full name</Label>
          <Input id="pf-name" value={v.full_name} onChange={(e) => setV({ ...v, full_name: e.target.value })} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pf-user">Username</Label>
          <Input id="pf-user" value={v.username} onChange={(e) => setV({ ...v, username: e.target.value })} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pf-tz">Timezone</Label>
          <select id="pf-tz" value={v.timezone} onChange={(e) => setV({ ...v, timezone: e.target.value })} className="h-9 rounded-md border bg-background px-2 text-sm">
            {zones.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5 sm:col-span-3">
          <Label htmlFor="pf-headline">Headline</Label>
          <Input id="pf-headline" maxLength={80} placeholder="e.g. Career coach for young professionals in Lagos" value={v.headline} onChange={(e) => setV({ ...v, headline: e.target.value })} />
          <p className="text-xs text-muted-foreground">One line under your name on your booking page.</p>
        </div>
        <div className="grid gap-1.5 sm:col-span-3">
          <Label htmlFor="pf-bio">About you</Label>
          <textarea id="pf-bio" maxLength={600} rows={4} placeholder="What you help people with, who you work with, and what to expect from a session." value={v.bio} onChange={(e) => setV({ ...v, bio: e.target.value })} className="rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring/40" />
          <p className="text-right text-xs text-muted-foreground">{v.bio.length}/600</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="pf-lang">Languages</Label>
          <Input id="pf-lang" maxLength={80} placeholder="English, Yorùbá" value={v.languages} onChange={(e) => setV({ ...v, languages: e.target.value })} />
        </div>
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="pf-web">Website or social link</Label>
          <Input id="pf-web" maxLength={200} placeholder="instagram.com/yourname" value={v.website} onChange={(e) => setV({ ...v, website: e.target.value })} />
        </div>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
          {v.username && (
            <a href={`/book/${v.username}`} target="_blank" className="text-sm font-bold underline underline-offset-4">
              See your booking page
            </a>
          )}
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
