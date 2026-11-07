"use client";
import * as React from "react";
import { toast } from "sonner";
import { Bell } from "lucide-react";
import { getSupabase } from "@/lib/supabase/client";
import { useSession } from "@/lib/data";
import { cn } from "@/lib/utils";

type Prefs = { email: boolean; day: boolean; hour: boolean; ten: boolean };
const DEFAULT: Prefs = { email: true, day: true, hour: true, ten: false };

function Switch({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-sm">
      <span>
        <span className="block font-semibold">{label}</span>
        {hint && <span className="text-muted-foreground">{hint}</span>}
      </span>
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-foreground" : "bg-border")}>
        <span className={cn("absolute top-[3px] size-[18px] rounded-full transition-all", on ? "left-[19px] bg-accent" : "left-[3px] bg-white")} />
      </button>
    </div>
  );
}

/** Settings → Reminders: free email/Telegram/WhatsApp reminders and when they go out. */
export function ReminderSettings() {
  const { user, profile } = useSession();
  const [prefs, setPrefs] = React.useState<Prefs>(DEFAULT);
  const [tg, setTg] = React.useState<{ connected: boolean; url: string | null }>({ connected: false, url: null });
  React.useEffect(() => {
    const p = profile as (typeof profile & { reminder_prefs?: Partial<Prefs>; telegram_chat_id?: number | null }) | null;
    if (p?.reminder_prefs) setPrefs({ ...DEFAULT, ...p.reminder_prefs });
    setTg((t) => ({ ...t, connected: !!p?.telegram_chat_id }));
  }, [profile]);
  React.useEffect(() => {
    if (!user) return;
    fetch("/api/telegram/link?me=1").then((r) => r.json()).then((j) => setTg((t) => ({ ...t, url: j.url ?? null }))).catch(() => {});
  }, [user]);
  if (!user) return null;

  async function save(next: Prefs) {
    setPrefs(next);
    const { error } = (await getSupabase()?.from("profiles").update({ reminder_prefs: next }).eq("id", user!.id)) ?? {};
    if (error) toast.error("Couldn’t save reminders", { description: /reminder_prefs/.test(error.message) ? "Run migration 0013 in Supabase first." : error.message });
  }

  return (
    <section className="mt-6 rounded-[1.5rem] border bg-card p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-accent text-[#1c1b17]"><Bell className="size-5" /></span>
        <div>
          <h2 className="text-lg font-extrabold">Reminders</h2>
          <p className="text-sm text-muted-foreground">Free. HowFar sends them for you, nothing to connect.</p>
        </div>
      </div>
      <div className="mt-3 divide-y">
        <Switch label="Email reminders" hint="With a calendar invite, so their phone reminds them too." on={prefs.email} onChange={(v) => save({ ...prefs, email: v })} />
        <Switch label="1 day before" on={prefs.day} onChange={(v) => save({ ...prefs, day: v })} />
        <Switch label="1 hour before" on={prefs.hour} onChange={(v) => save({ ...prefs, hour: v })} />
        <Switch label="10 minutes before" on={prefs.ten} onChange={(v) => save({ ...prefs, ten: v })} />
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-muted/60 p-4 text-sm">
          <b className="block">WhatsApp</b>
          <span className="text-muted-foreground">When a reminder is due you’ll get an alert. Tap “Send on WhatsApp” on the booking; the message is already written.</span>
        </div>
        <div className="rounded-2xl bg-muted/60 p-4 text-sm">
          <b className="block">Telegram {tg.connected && <span className="ml-1 rounded-full bg-success/15 px-2 py-0.5 text-xs text-success">Connected</span>}</b>
          <span className="text-muted-foreground">{tg.connected ? "You get new bookings and reminders in Telegram." : "Get new bookings and reminders in Telegram, free."}</span>
          {tg.url ? (
            <a href={tg.url} target="_blank" rel="noreferrer" className="mt-2 inline-block rounded-full bg-foreground px-3.5 py-1.5 text-xs font-extrabold text-background">{tg.connected ? "Reconnect" : "Connect Telegram"}</a>
          ) : (
            <span className="mt-2 block text-xs text-muted-foreground">Not switched on for HowFar yet.</span>
          )}
        </div>
      </div>
    </section>
  );
}
