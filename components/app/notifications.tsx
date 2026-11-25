"use client";
import * as React from "react";
import { Switch } from "@/components/ui/switch";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CalendarCheck2, CalendarX2, CheckCheck, Send, Users, Video } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { pushState, timeAgo, turnOffPush, turnOnPush, useNotifications, type Notif, type NotifPrefs } from "@/lib/notifications";

type Hook = ReturnType<typeof useNotifications>;

const kindStyle: Record<Notif["kind"], { icon: React.ComponentType<{ className?: string }> }> = {
  booked: { icon: CalendarCheck2 },
  starting: { icon: Video },
  calling: { icon: Video },
  item: { icon: Bell },
  cancelled: { icon: CalendarX2 },
  joined: { icon: Users },
  message: { icon: Send },
  request: { icon: Users },
  invite: { icon: CalendarCheck2 },
  reply: { icon: CheckCheck },
  moved: { icon: CalendarCheck2 },
};

function groupOf(n: Notif) {
  if (n.live) return "Now";
  return new Date(n.created_at).toDateString() === new Date().toDateString() ? "Today" : "Earlier";
}

/** The list itself, shared by the desktop panel and the phone screen. */
export function NotificationList({ n, onNavigate, cards = false }: { n: Hook; onNavigate?: () => void; cards?: boolean }) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<"all" | "unread">("all");
  const list = n.items.filter((x) => filter === "all" || !x.read_at);
  const groups = ["Now", "Today", "Earlier"].map((g) => ({ g, items: list.filter((x) => groupOf(x) === g) })).filter((x) => x.items.length);

  function open(x: Notif) {
    n.markRead(x.id);
    onNavigate?.();
    if (x.href) router.push(x.href);
  }

  return (
    <div className="flex min-h-0 flex-col">
      <div className={cn("flex gap-2 pb-3", !cards && "px-4")}>
        {(["all", "unread"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cn("h-10 rounded-full px-4 text-sm font-semibold", filter === f ? "bg-ink text-background" : "bg-surface text-ink")}
          >
            {f === "all" ? "All" : `Unread${n.unread ? ` · ${n.unread}` : ""}`}
          </button>
        ))}
      </div>
      {!n.loading && list.length === 0 && (
        <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-surface">
            <Bell className="size-7" strokeWidth={1.6} />
          </span>
          <p className="font-display text-[22px] font-bold tracking-[-0.4px]">You’re all caught up</p>
          <p className="max-w-64 text-[15px] text-ink-muted">New bookings, cancellations and calls starting soon will show up here.</p>
        </div>
      )}
      <div className="pb-2">
        {groups.map(({ g, items }) => (
          <div key={g}>
            <p className={cn("pt-3 pb-1 text-[13px] font-semibold text-ink-muted", !cards && "px-4")}>{g}</p>
            <div>
              {items.map((x) => {
                const s = kindStyle[x.kind] ?? kindStyle.message;
                const unread = !x.read_at;
                return (
                  <div
                    key={x.id}
                    className={cn("flex items-center gap-3 border-b border-line py-3 last:border-b-0", !cards && "px-4")}
                  >
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-full [&_svg]:size-[18px]", unread ? "bg-accent-soft text-accent-text" : "bg-surface text-ink-muted")}>
                      <s.icon />
                    </span>
                    <button onClick={() => open(x)} className="min-w-0 flex-1 text-left">
                      <span className={cn("block text-[15px] leading-snug", unread ? "font-semibold" : "text-ink")}>{x.title}</span>
                      {x.body && <span className="mt-0.5 block text-[13px] text-ink-muted">{x.body}</span>}
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className="text-[13px] text-ink-muted">{x.live ? "" : timeAgo(x.created_at)}</span>
                      {x.live ? (
                        <Link href={x.href ?? "/meetings"} onClick={onNavigate} className="rounded-full bg-brand px-3.5 py-1.5 text-[13px] font-semibold text-white">
                          Join
                        </Link>
                      ) : (
                        unread && <span aria-label="Unread" className="size-2 rounded-full bg-brand" />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Bell in the top bar: a panel on desktop, the full screen on phones. */
export function NotificationBell() {
  const n = useNotifications();
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const label = n.unread ? `Notifications, ${n.unread} new` : "Notifications";
  const bell = (
    <span className={cn("relative grid size-10 place-items-center rounded-full transition-colors [&_svg]:size-5", n.unread ? "bg-accent-soft text-accent-text" : "hover:bg-surface")}>
      <Bell />
      {n.unread > 0 && (
        <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-background bg-brand px-1 text-[11px] font-semibold text-white">{n.unread > 9 ? "9+" : n.unread}</span>
      )}
    </span>
  );
  return (
    <>
      <button className="sm:hidden" aria-label={label} onClick={() => router.push("/notifications")}>
        {bell}
      </button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button className="hidden sm:block" aria-label={label}>
            {bell}
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={10} className="w-[400px] overflow-hidden rounded-xl border-0 bg-background p-0 shadow-[var(--shadow-pop)]">
          <div className="flex items-center justify-between px-4 pt-4 pb-3">
            <h2 className="font-display text-[22px] font-bold tracking-[-0.4px]">Notifications</h2>
            <button onClick={n.markAllRead} className="flex items-center gap-1 px-2 py-1 text-[13px] font-semibold text-accent-text">
              <CheckCheck className="size-4" /> Mark all read
            </button>
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            <NotificationList n={n} onNavigate={() => setOpen(false)} />
          </div>
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
            <Link href="/notifications" onClick={() => setOpen(false)} className="font-semibold text-accent-text">
              See all
            </Link>
            <Link href="/notifications#settings" onClick={() => setOpen(false)} className="text-muted-foreground hover:underline">
              Notification settings
            </Link>
          </div>
        </PopoverContent>
      </Popover>
    </>
  );
}

/** "Get alerts on your phone" card. Hidden where the browser can't do it. */
export function PushCard({ userId }: { userId: string | null }) {
  const [state, setState] = React.useState<"on" | "off" | "blocked" | "unsupported" | "loading">("loading");
  const [dismissed, setDismissed] = React.useState(false);
  React.useEffect(() => {
    pushState().then(setState);
    try {
      setDismissed(localStorage.getItem("hf-push-dismissed") === "1");
    } catch {}
  }, []);
  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem("hf-push-dismissed", "1");
    } catch {}
  };
  // iPhone and iPad only allow alerts once the site is on the home screen.
  const iosBrowser = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent) && !(navigator as Navigator & { standalone?: boolean }).standalone;
  if (state === "unsupported" && iosBrowser && !dismissed && userId)
    return (
      <div className="mb-5 space-y-2 rounded-lg bg-accent-soft p-[18px]">
        <p className="font-display text-lg font-bold tracking-[-0.3px]">Get alerts on this iPhone</p>
        <p className="text-sm text-ink-muted">Tap Share in Safari, then “Add to Home Screen”. Open Zora from its new icon and turn alerts on there.</p>
        <button onClick={dismiss} className="h-10 text-[15px] font-semibold text-accent-text">Got it</button>
      </div>
    );
  if (state === "loading" || state === "unsupported" || state === "on" || dismissed || !userId) return null;
  return (
    <div className="mb-5 space-y-2.5 rounded-lg bg-accent-soft p-[18px]">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-accent-text">
          <Bell className="size-4" />
        </span>
        <p className="font-display text-lg font-bold tracking-[-0.3px]">Get alerts on this phone</p>
      </div>
      <p className="text-sm text-ink-muted">{state === "blocked" ? "Alerts are blocked for Zora. Allow notifications in your browser settings, then come back." : "Know the moment someone books you or a call is about to start, even when Zora is closed."}</p>
      {state !== "blocked" && (
        <div className="flex gap-2">
          <button
            onClick={async () => {
              try {
                await turnOnPush(userId);
                setState("on");
                toast.success("Alerts are on", { description: "We’ll tell you about new bookings and calls." });
              } catch (e) {
                toast.error("Couldn’t turn on alerts", { description: (e as Error).message });
                pushState().then(setState);
              }
            }}
            className="h-11 flex-1 rounded-full bg-brand text-[15px] font-semibold text-white"
          >
            Turn on
          </button>
          <button
            onClick={() => {
              setDismissed(true);
              try {
                localStorage.setItem("hf-push-dismissed", "1");
              } catch {}
            }}
            className="h-11 rounded-full px-4 text-[15px] text-ink-muted"
          >
            Not now
          </button>
        </div>
      )}
    </div>
  );
}

/** "Tell me when" switches, saved to the profile. */
export function NotificationSettings({ n }: { n: Hook }) {
  const [push, setPush] = React.useState<"on" | "off" | "blocked" | "unsupported" | "loading">("loading");
  React.useEffect(() => {
    pushState().then(setPush);
  }, []);
  const rows: { key: keyof NotifPrefs; label: string }[] = [
    { key: "bookings", label: "Someone books or cancels" },
    { key: "meetings", label: "Someone invites me, answers or moves a meeting" },
    { key: "starting", label: "A call is about to start" },
    { key: "joins", label: "Someone joins my room" },
  ];
  return (
    <div id="settings" className="scroll-mt-6">
      <p className="pt-3 pb-2 text-[13px] font-semibold text-ink-muted">Tell me when</p>
      <div className="rounded-lg bg-surface px-4">
        {rows.map((r) => (
          <label key={r.key} className="flex min-h-14 items-center justify-between gap-3 border-b border-line py-2 text-base last:border-b-0">
            {r.label}
            <Switch checked={n.prefs[r.key]} onCheckedChange={(c) => n.setPrefs({ ...n.prefs, [r.key]: c })} />
          </label>
        ))}
      </div>
      {push === "on" && (
        <button
          onClick={async () => {
            await turnOffPush();
            setPush("off");
            toast.success("Phone alerts turned off");
          }}
          className="mt-3 text-sm font-semibold text-accent-text"
        >
          Turn off phone alerts on this device
        </button>
      )}
      {push === "unsupported" && <p className="mt-3 text-[13px] text-ink-muted">Phone alerts aren’t available in this browser. On iPhone, add Zora to your home screen first.</p>}
    </div>
  );
}
