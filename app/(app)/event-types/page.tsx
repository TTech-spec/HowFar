"use client";
import { useBack } from "@/lib/nav";
import * as React from "react";
import Link from "next/link";
import { Copy } from "lucide-react";
import { toast } from "sonner";
import { useAvailability, useEventTypes, useSession } from "@/lib/data";
import { formatMoney } from "@/lib/utils";
import { SectionLabel, ZIcon } from "@/components/app/zora";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Flow 6a: your booking links. One page link, plus a link per meeting type. */
export default function BookingLinksPage() {
  const back = useBack("/settings");
  const { rows: eventTypes, setActive, live, loading } = useEventTypes();
  const { profile } = useSession();
  const availability = useAvailability();
  const handle = profile?.username ?? "";
  const [host, setHost] = React.useState("");
  React.useEffect(() => setHost(window.location.host), []);
  const copy = (path: string, what = "Link copied") => navigator.clipboard.writeText(`${window.location.origin}${path}`).then(() => toast.success(what));
  const open = DAYS.filter((d) => (availability.weekly[d] ?? []).length > 0);
  const hours = open.length ? `${open[0].slice(0, 3)}${open.length > 1 ? `–${open[open.length - 1].slice(0, 3)}` : ""}` : "No hours set";
  const main = eventTypes.find((e) => e.active) ?? eventTypes[0];

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3rem)] w-full max-w-[430px] flex-col lg:mx-0 lg:min-h-0 lg:max-w-2xl">
      <button onClick={back} aria-label="Back" className="glass grid size-11 place-items-center rounded-full text-ink transition-transform active:scale-90 lg:hidden">
        <ZIcon name="back" />
      </button>
      <h1 className="mt-5 text-[26px] leading-[32px] font-bold tracking-[-0.6px] lg:mt-0">Your booking links</h1>

      <div className="mt-3 flex h-[52px] items-center gap-3 rounded-full bg-surface pr-2 pl-4">
        <ZIcon name="globe" className="size-5 text-brand" />
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{handle ? `${host}/book/${handle}` : "Pick a username first"}</span>
        {handle ? (
          <button onClick={() => copy(`/book/${handle}`)} className="h-9 rounded-full bg-surface-sunk px-3.5 text-sm">Copy</button>
        ) : (
          <Link href="/settings" className="grid h-9 place-items-center rounded-full bg-surface-sunk px-3.5 text-sm">Set it</Link>
        )}
      </div>

      <SectionLabel className="mt-6">Meeting types</SectionLabel>
      <div className="mt-2 flex flex-col gap-2">
        {eventTypes.map((e) => (
          <div key={e.id} className="flex items-center gap-3 rounded-lg bg-surface px-4 py-3.5">
            <Link href={handle ? `/book/${handle}/${e.slug}` : "/settings"} className="min-w-0 flex-1">
              <span className="block truncate font-display text-lg font-bold">{e.title}</span>
              <span className="block truncate text-[13px] text-ink-muted">{e.duration} min · /{handle || "you"}/{e.slug}{e.active ? "" : " · paused"}</span>
            </Link>
            <span className="text-[15px] font-semibold tabular-nums">{e.price ? formatMoney(e.price) : "Free"}</span>
            <button aria-label={`Copy link for ${e.title}`} onClick={() => copy(`/book/${handle}/${e.slug}`)} className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-sunk">
              <Copy className="size-4" strokeWidth={1.75} />
            </button>
            <Switch checked={e.active} onCheckedChange={(c) => setActive(e.id, c).then(() => toast.success(c ? "Bookings turned on" : "Bookings paused")).catch((err: Error) => toast.error(err.message))} aria-label={`${e.title} takes bookings`} />
          </div>
        ))}
        {live && !loading && eventTypes.length === 0 && <p className="rounded-lg bg-surface p-4 text-sm text-ink-muted">No meeting types yet. Make your first one and share the link.</p>}
        <Link href="/event-types/new" className="flex h-14 items-center justify-center gap-2 rounded-lg border border-line-strong text-[15px] text-ink-muted">
          <ZIcon name="plus-sm" className="size-[18px]" /> New meeting type
        </Link>
      </div>

      <Link href="/availability" className="mt-4 flex items-start gap-2.5 text-[13px] leading-snug text-ink-muted">
        <ZIcon name="calendar-sm" className="mt-0.5 size-4 shrink-0" />
        {hours} · times you’re free. Tap to change your hours.
      </Link>

      {main && handle && (
        <div className="callbar-stick sticky bottom-0 mt-auto bg-background pt-6 pb-2 lg:static lg:max-w-sm">
          <Button size="xl" className="w-full" onClick={() => (navigator.share ? navigator.share({ title: main.title, url: `${window.location.origin}/book/${handle}/${main.slug}` }).catch(() => {}) : copy(`/book/${handle}/${main.slug}`))}>
            Share {main.title}
          </Button>
        </div>
      )}
    </div>
  );
}
