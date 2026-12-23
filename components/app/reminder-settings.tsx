"use client";
import * as React from "react";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbDb } from "@/lib/firebase/client";
import { doc, setDoc } from "firebase/firestore";
import { resetSession } from "@/lib/data";
import { useSession } from "@/lib/data";
import { SectionLabel } from "@/components/app/zora";
import { SwitchRow, localSetting } from "@/components/app/setting-row";

type Prefs = { email: boolean; day: boolean; hour: boolean; ten: boolean };
const DEFAULT: Prefs = { email: true, day: true, hour: true, ten: false };
const [readLocal, writeLocal] = localSetting<Prefs>("hf-demo-reminders", DEFAULT);

/** You → Reminders: what goes out before a meeting, and when. */
export function ReminderSettings() {
  const { user, profile } = useSession();
  const [prefs, setPrefs] = React.useState<Prefs>(DEFAULT);
  const [tg, setTg] = React.useState<{ connected: boolean; url: string | null }>({ connected: false, url: null });
  React.useEffect(() => {
    const p = profile as (typeof profile & { reminder_prefs?: Partial<Prefs>; telegram_chat_id?: number | null }) | null;
    if (p?.reminder_prefs) setPrefs({ ...DEFAULT, ...p.reminder_prefs });
    else if (!user) setPrefs(readLocal());
    setTg((t) => ({ ...t, connected: !!p?.telegram_chat_id }));
  }, [profile, user]);
  React.useEffect(() => {
    if (!user) return;
    fetch("/api/telegram/link?me=1").then((r) => r.json()).then((j) => setTg((t) => ({ ...t, url: j.url ?? null }))).catch(() => {});
  }, [user]);

  async function save(next: Prefs) {
    setPrefs(next);
    if (!user) return writeLocal(next);
    if (isFirebaseConfigured) return void setDoc(doc(fbDb()!, "profiles", user.id), { reminder_prefs: next }, { merge: true }).then(() => resetSession(), (e: Error) => toast.error("Couldn’t save reminders", { description: e.message }));
    const { error } = (await getSupabase()?.from("profiles").update({ reminder_prefs: next }).eq("id", user.id)) ?? {};
    if (error) toast.error("Couldn’t save reminders", { description: /reminder_prefs/.test(error.message) ? "Run migration 0013 in Supabase first." : error.message });
  }

  return (
    <section>
      <h2 className="sr-only">Reminders</h2>
      <p className="text-[15px] leading-snug text-ink-muted">Zora reminds people for you, so nobody forgets.</p>

      <SectionLabel className="mt-6">When</SectionLabel>
      <div className="glass rounded-[22px] px-4 [&>*:last-child]:border-b-0">
      <SwitchRow label="1 day before" on={prefs.day} onChange={(v) => save({ ...prefs, day: v })} />
      <SwitchRow label="1 hour before" on={prefs.hour} onChange={(v) => save({ ...prefs, hour: v })} />
      <SwitchRow label="10 minutes before" hint="Also rings in the app when it’s time." on={prefs.ten} onChange={(v) => save({ ...prefs, ten: v })} />
      </div>

      <SectionLabel className="mt-6">How</SectionLabel>
      <div className="glass rounded-[22px] px-4 [&>*:last-child]:border-b-0">
      <SwitchRow label="Email" hint="With a calendar invite, so their phone reminds them too." on={prefs.email} onChange={(v) => save({ ...prefs, email: v })} />
      <div className="flex min-h-[60px] items-center gap-4 border-b border-line py-3">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium">WhatsApp</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">When a reminder is due, tap “Send on WhatsApp” on the booking. The message is already written.</span>
        </span>
      </div>
      <div className="flex min-h-[60px] items-center gap-4 py-3">
        <span className="min-w-0 flex-1">
          <span className="block text-base font-medium">Telegram</span>
          <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">{tg.connected ? "You get new bookings and reminders in Telegram." : tg.url ? "Get new bookings and reminders in Telegram." : "Not switched on for this Zora yet."}</span>
        </span>
        {tg.connected && !tg.url && <span className="rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">Connected</span>}
        {tg.url && (
          <a href={tg.url} target="_blank" rel="noreferrer" className="grid h-10 shrink-0 place-items-center rounded-full bg-accent-soft px-4 text-sm font-semibold text-accent-text">
            {tg.connected ? "Reconnect" : "Connect"}
          </a>
        )}
      </div>
      </div>
    </section>
  );
}
