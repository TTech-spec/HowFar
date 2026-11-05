"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, CalendarCheck2, CalendarX2, CheckCheck, Send, Users, Video } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { pushState, pushSupported, timeAgo, turnOffPush, turnOnPush, useNotifications, type Notif, type NotifPrefs } from "@/lib/notifications";

type Hook = ReturnType<typeof useNotifications>;

const kindStyle: Record<Notif["kind"], { icon: React.ComponentType<{ className?: string }>; badge: string }> = {
  booked: { icon: CalendarCheck2, badge: "border-[#1c1b17] bg-[#f7d21e] text-[#1c1b17]" },
  starting: { icon: Video, badge: "border-[#1c1b17] bg-[#1c1b17] text-[#f7d21e]" },
  cancelled: { icon: CalendarX2, badge: "border-destructive bg-[color-mix(in_oklch,var(--destructive)_12%,white)] text-destructive" },
  joined: { icon: Users, badge: "border-border bg-card text-foreground" },
  message: { icon: Send, badge: "border-border bg-card text-foreground" },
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
      <div className="flex gap-1.5 px-4 pb-3">
        {(["all", "unread"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={cn("rounded-full border-[1.5px] px-3.5 py-1.5 text-[13px] font-bold", filter === f ? "border-foreground bg-foreground text-background" : "border-border bg-card")}
          >
            {f === "all" ? "All" : `Unread${n.unread ? ` · ${n.unread}` : ""}`}
          </button>
        ))}
      </div>
      {!n.loading && list.length === 0 && (
        <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <span className="grid size-16 place-items-center rounded-full border-[1.5px] border-foreground bg-card shadow-[3px_3px_0_var(--foreground)]">
            <Bell className="size-7" />
          </span>
          <p className="text-lg font-extrabold">You’re all caught up</p>
          <p className="max-w-64 text-sm text-muted-foreground">New bookings, cancellations and calls starting soon will show up here.</p>
        </div>
      )}
      <div className={cn("space-y-1 pb-2", cards && "space-y-2 px-3")}>
        {groups.map(({ g, items }) => (
          <div key={g}>
            <p className={cn("pt-2 pb-1 text-[11px] font-extrabold tracking-[0.14em] text-muted-foreground uppercase", cards ? "px-2" : "px-4")}>{g}</p>
            <div className={cn(cards && "space-y-2")}>
              {items.map((x) => {
                const s = kindStyle[x.kind] ?? kindStyle.message;
                const unread = !x.read_at;
                return (
                  <div
                    key={x.id}
                    className={cn(
                      "flex gap-3 px-4 py-3",
                      cards ? "rounded-[1.25rem] border-[1.5px] bg-card" : unread && "bg-background",
                      cards && (x.live ? "border-foreground shadow-[3px_3px_0_var(--foreground)]" : "border-border")
                    )}
                  >
                    <span className={cn("grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] [&_svg]:size-[18px]", s.badge)}>
                      <s.icon />
                    </span>
                    <button onClick={() => open(x)} className="min-w-0 flex-1 text-left">
                      <span className={cn("block text-[15px] leading-snug", unread ? "font-bold" : "text-foreground/80")}>{x.title}</span>
                      {x.body && <span className="mt-0.5 block text-[13px] text-muted-foreground">{x.body}</span>}
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className="text-xs text-muted-foreground">{x.live ? "" : timeAgo(x.created_at)}</span>
                      {x.live ? (
                        <Link href={x.href ?? "/meetings"} onClick={onNavigate} className="rounded-full border-[1.5px] border-foreground bg-[#f7d21e] px-3 py-1 text-[13px] font-extrabold text-[#1c1b17]">
                          Join
                        </Link>
                      ) : (
                        unread && <span aria-label="Unread" className="size-2.5 rounded-full bg-foreground" />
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
    <span className={cn("relative grid size-10 place-items-center rounded-xl transition-colors [&_svg]:size-5", n.unread ? "border-[1.5px] border-[#1c1b17] bg-[#f7d21e] text-[#1c1b17]" : "hover:bg-muted")}>
      <Bell />
      {n.unread > 0 && (
        <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-background bg-[#1c1b17] px-1 text-[11px] font-extrabold text-[#fdf6e7]">{n.unread > 9 ? "9+" : n.unread}</span>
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
        <PopoverContent align="end" sideOffset={10} className="w-[400px] overflow-hidden rounded-[1.4rem] border-[1.5px] border-foreground p-0 shadow-[5px_5px_0_var(--foreground)]">
          <div className="flex items-center justify-between px-4 pt-4 pb-3">
            <h2 className="text-lg font-extrabold">Notifications</h2>
            <button onClick={n.markAllRead} className="flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-bold underline-offset-2 hover:underline">
              <CheckCheck className="size-4" /> Mark all read
            </button>
          </div>
          <div className="max-h-[60vh] overflow-y-auto">
            <NotificationList n={n} onNavigate={() => setOpen(false)} />
          </div>
          <div className="flex items-center justify-between border-t px-4 py-3 text-sm">
            <Link href="/notifications" onClick={() => setOpen(false)} className="font-bold hover:underline">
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
  if (state === "loading" || state === "unsupported" || state === "on" || dismissed || !userId) return null;
  return (
    <div className="mx-3 mb-3 space-y-2.5 rounded-[1.4rem] border-[1.5px] border-[#1c1b17] bg-[#f7d21e] p-4 text-[#1c1b17] shadow-[4px_4px_0_#1c1b17]">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#1c1b17] text-[#f7d21e]">
          <Bell className="size-4" />
        </span>
        <p className="font-extrabold">Get alerts on your phone</p>
      </div>
      <p className="text-sm">{state === "blocked" ? "Alerts are blocked for HowFar. Allow notifications in your browser settings, then come back." : "Know the moment someone books you or a call is about to start, even when HowFar is closed."}</p>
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
            className="h-11 flex-1 rounded-full bg-[#1c1b17] text-[15px] font-extrabold text-[#fdf6e7]"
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
            className="h-11 rounded-full border-[1.5px] border-[#1c1b17] px-4 text-[15px] font-bold"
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
    { key: "starting", label: "A call is about to start" },
    { key: "joins", label: "Someone joins my room" },
  ];
  return (
    <div id="settings" className="mx-3 space-y-3 rounded-[1.25rem] border-[1.5px] bg-card p-4">
      <p className="text-[11px] font-extrabold tracking-[0.14em] text-muted-foreground uppercase">Tell me when</p>
      {rows.map((r) => (
        <label key={r.key} className="flex items-center justify-between gap-3 text-[15px]">
          {r.label}
          <input type="checkbox" checked={n.prefs[r.key]} onChange={(e) => n.setPrefs({ ...n.prefs, [r.key]: e.target.checked })} className="size-5 accent-[#1c1b17]" />
        </label>
      ))}
      {push === "on" && (
        <button
          onClick={async () => {
            await turnOffPush();
            setPush("off");
            toast.success("Phone alerts turned off");
          }}
          className="text-sm font-bold underline"
        >
          Turn off phone alerts on this device
        </button>
      )}
      {!pushSupported() && <p className="text-xs text-muted-foreground">Phone alerts aren’t available in this browser. On iPhone, install HowFar to your home screen first.</p>}
    </div>
  );
}
