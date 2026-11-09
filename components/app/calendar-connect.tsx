"use client";
import * as React from "react";
import { CalendarCheck2, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/lib/data";

const help = {
  google: ["Open Google Calendar on a computer", "Settings (⚙) → click your calendar on the left", "Scroll to “Integrate calendar”", "Copy “Secret address in iCal format”"],
  outlook: ["Open Outlook on the web", "Settings → Calendar → Shared calendars", "Under “Publish a calendar”, pick your calendar and “Can view when I’m busy”", "Publish, then copy the ICS link"],
  apple: ["Open the Calendar app on a Mac or icloud.com", "Right-click your calendar → Share Calendar", "Tick “Public Calendar” and copy the link"],
};

/** Settings → Calendar: paste a secret iCal address so busy times can't be booked. */
export function CalendarConnect() {
  const { user, profile } = useSession();
  const [url, setUrl] = React.useState("");
  const [connected, setConnected] = React.useState(false);
  const [busy, setBusy] = React.useState(false);
  const [tab, setTab] = React.useState<keyof typeof help>("google");
  React.useEffect(() => setConnected(!!profile?.calendar_ics_url), [profile?.calendar_ics_url]);
  if (!user) return null;

  async function send(u: string | null) {
    setBusy(true);
    try {
      const res = await fetch("/api/calendar/connect", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: u }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j?.error?.message ?? "Something went wrong.");
      setConnected(!!j.connected);
      setUrl("");
      if (j.connected) toast.success("Calendar connected", { description: `${j.busyNext14Days} busy time${j.busyNext14Days === 1 ? "" : "s"} in the next 2 weeks won’t be bookable.` });
      else toast.success("Calendar disconnected");
    } catch (e) {
      toast.error("Couldn’t connect your calendar", { description: (e as Error).message });
    }
    setBusy(false);
  }

  return (
    <section className="mt-6 rounded-[1.5rem] border bg-card p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-10 place-items-center rounded-full bg-accent text-[#1c1b17]"><CalendarCheck2 className="size-5" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold">Your calendar {connected && <span className="ml-1 rounded-full bg-success/15 px-2 py-0.5 align-middle text-xs text-success">Connected</span>}</h2>
          <p className="text-sm text-muted-foreground">When you’re busy in Google, Outlook or iPhone Calendar, people can’t book you. We only see busy times, never what the event is.</p>
        </div>
      </div>
      {connected ? (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
          <span className="text-muted-foreground">Busy times update every few minutes.</span>
          <button onClick={() => send(null)} disabled={busy} className="rounded-full border-[1.5px] px-3.5 py-1.5 font-bold">Disconnect</button>
        </div>
      ) : (
        <>
          <div className="mt-4 flex w-fit rounded-full bg-muted p-1 text-xs font-extrabold">
            {(Object.keys(help) as (keyof typeof help)[]).map((k) => (
              <button key={k} onClick={() => setTab(k)} className={`rounded-full px-3 py-1.5 ${tab === k ? "bg-foreground text-background" : ""}`}>
                {k === "google" ? "Google" : k === "outlook" ? "Outlook" : "iPhone / Mac"}
              </button>
            ))}
          </div>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            {help[tab].map((h) => <li key={h}>{h}</li>)}
          </ol>
          <form onSubmit={(e) => (e.preventDefault(), url.trim() && send(url.trim()))} className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste the calendar address (https://… or webcal://…)" className="h-11 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm outline-none focus:border-foreground" />
            <button type="submit" disabled={busy || !url.trim()} className="flex h-11 items-center justify-center gap-2 rounded-full bg-foreground px-5 text-sm font-extrabold text-background disabled:opacity-40">
              {busy && <Loader2 className="size-4 animate-spin" />} Connect
            </button>
          </form>
          <p className="mt-2 text-xs text-muted-foreground">Keep this address private: anyone with it can see your calendar. HowFar stores it safely and never shows it on your booking page.</p>
        </>
      )}
    </section>
  );
}
