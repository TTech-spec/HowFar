"use client";
import * as React from "react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/data";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/** Your own profile: name, booking-link username and timezone. Saves to Supabase. */
export function ProfileCard() {
  const { user, profile, loading } = useSession();
  const [v, setV] = React.useState({ full_name: "", username: "", timezone: "" });
  const [saving, setSaving] = React.useState(false);
  React.useEffect(() => {
    if (profile) setV({ full_name: profile.full_name ?? "", username: profile.username ?? "", timezone: profile.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone });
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
    setSaving(true);
    const { error } = await supabase.from("profiles").update({ full_name: v.full_name.trim(), username, timezone: v.timezone }).eq("id", user.id);
    setSaving(false);
    if (error) toast.error(error.code === "23505" ? "That username is taken" : "Couldn’t save", { description: error.code === "23505" ? undefined : error.message });
    else toast.success("Profile saved");
  }

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>Your profile</CardTitle>
        <CardDescription>Your booking link is howfar.app/book/{v.username || "you"}</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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
        <div className="sm:col-span-3">
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save profile"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
