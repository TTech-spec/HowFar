"use client";
import * as React from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/lib/data";
import { SectionLabel, Segmented } from "@/components/app/zora";

const help = {
  google: ["Open Google Calendar on a computer", "Settings, then click your calendar on the left", "Scroll to “Integrate calendar”", "Copy “Secret address in iCal format”"],
  outlook: ["Open Outlook on the web", "Settings, Calendar, Shared calendars", "Under “Publish a calendar”, pick “Can view when I’m busy”", "Publish, then copy the ICS link"],
  apple: ["Open Calendar on a Mac or icloud.com", "Right-click your calendar, Share Calendar", "Tick “Public Calendar” and copy the link"],
};
type Kind = keyof typeof help;

/** You → Calendar: paste your calendar's private address so busy times can't be booked. */
export function CalendarConnect() {
  const { user, profile } = useSession();
  const [url, setUrl] = React.useState("");
  const [connected, setConnected] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [tab, setTab] = React.useState<Kind>("google");
  React.useEffect(() => setConnected(!!profile?.calendar_ics_url), [profile?.calendar_ics_url]);

  async function send(u: string | null) {
    if (!user) return void toast("Sign in to connect a calendar", { description: "This preview has no account to save it to." });
    setBusy(true);
    try {
      const res = await fetch("/api/calendar/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: u }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error?.message ?? "Something went wrong.");
      setConnected(!!j.connected);
      setUrl("");
      if (j.connected) toast.success("Calendar connected", { description: `${j.busyNext14Days} busy time${j.busyNext14Days === 1 ? "" : "s"} in the next 2 weeks can’t be booked.` });
      else toast.success("Calendar disconnected");
    } catch (e) {
      toast.error("Couldn’t connect your calendar", { description: (e as Error).message });
    }
    setBusy(false);
  }

  return (
    <section>
      <h2 className="sr-only">Your calendar</h2>
      <p className="text-[15px] leading-snug text-ink-muted">When you’re busy in Google, Outlook or iPhone Calendar, people can’t book you. Zora only sees busy times, never what the event is.</p>
      {connected ? (
        <div className="mt-6 rounded-lg bg-surface p-[18px]">
          <p className="flex items-center gap-2 text-base font-medium">
            <span className="size-2 rounded-full bg-success" /> Connected
          </p>
          <p className="mt-1 text-[13px] text-ink-muted">Busy times update every few minutes.</p>
          <button onClick={() => send(null)} disabled={busy} className="mt-4 h-11 rounded-full border border-line-strong px-5 text-sm font-medium">
            Disconnect
          </button>
        </div>
      ) : (
        <>
          <SectionLabel className="mt-6">Which calendar</SectionLabel>
          <Segmented<Kind> value={tab} onChange={setTab} options={[{ value: "google", label: "Google" }, { value: "outlook", label: "Outlook" }, { value: "apple", label: "iPhone" }]} />
          <ol className="mt-4">
            {help[tab].map((h, i) => (
              <li key={h} className="flex items-center gap-3.5 border-b border-line py-3 text-[15px] last:border-b-0">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-surface-sunk text-[13px] font-semibold tabular-nums">{i + 1}</span>
                {h}
              </li>
            ))}
          </ol>
          <form onSubmit={(e) => (e.preventDefault(), url.trim() && send(url.trim()))} className="mt-5">
            <label htmlFor="ics" className="block text-[13px] font-semibold text-ink-muted">Calendar address</label>
            <input id="ics" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://… or webcal://…" className="mt-2 h-14 w-full rounded-lg bg-surface px-[18px] text-base outline-none placeholder:text-ink-faint focus:ring-2 focus:ring-brand/40" />
            <button type="submit" disabled={busy || !url.trim()} className="mt-4 flex h-14 w-full items-center justify-center gap-2 rounded-full bg-brand text-base font-semibold text-white disabled:opacity-40">
              {busy && <Loader2 className="size-4 animate-spin" />} Connect calendar
            </button>
          </form>
          <p className="mt-3 text-[13px] leading-snug text-ink-muted">Keep this address private: anyone with it can see your calendar. Zora never shows it on your booking page.</p>
        </>
      )}
    </section>
  );
}
