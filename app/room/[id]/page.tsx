"use client";
import { useCallPrefs } from "@/lib/call-prefs";
import { FriendlyFace } from "@/components/ui/friendly-face";
import { shareLink } from "@/lib/share";
import { useSession } from "@/lib/data";
import { getSupabase } from "@/lib/supabase/client";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Lock,
  ChartColumn,
  ChevronDown,
  Circle,
  Hand,
  HandCoins,
  Headphones,
  MessageCircleQuestion,
  MessageSquare,
  Mic,
  MicOff,
  MonitorUp,
  MoreHorizontal,
  Music2,
  PhoneOff,
  Settings2,
  SmilePlus,
  Users,
  Video,
  VideoOff,
  Volume2,
  Wifi,
  WifiLow,
  X,
  Captions,
  ShieldCheck,
  Share2,
} from "lucide-react";
import { toast } from "sonner";
import { cn, initials, formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Logo } from "@/components/logo";
import { ChatPanel, MusicPanel, PeoplePanel, PollCard, QAPanel } from "@/components/room/panels";
import { restoreCall, startCall, useCall } from "@/lib/call-store";
import { useParams } from "next/navigation";

type Panel = "chat" | "qa" | "polls" | "people" | "music";
const panels: { id: Panel; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
  { id: "chat", label: "Chat", icon: MessageSquare, badge: 3 },
  { id: "qa", label: "Q&A", icon: MessageCircleQuestion },
  { id: "polls", label: "Polls", icon: ChartColumn },
  { id: "people", label: "People", icon: Users, badge: 2 },
  { id: "music", label: "Music", icon: Music2 },
];

const tiles = [
  { n: "Pastor Grace", cam: true, speaking: true, hue: "from-amber-600 to-stone-900", role: "Host" },
  { n: "Ada Nnamdi", cam: true, hue: "from-amber-700 to-orange-900" },
  { n: "Kunle Afolabi", cam: false, hue: "" },
  { n: "Grace Eze", cam: true, hue: "from-orange-700 to-stone-900", hand: true },
  { n: "Femi Daniels", cam: false, hue: "", hand: true },
  { n: "Sade Johnson", cam: true, hue: "from-rose-700 to-fuchsia-900" },
];

const reactionSet = ["🙏", "🙌", "❤️", "🔥", "👏", "😂"];

type Floater = { id: number; emoji: string; x: number };

/* ---------------------------------- Lobby --------------------------------- */

type RoomInfo = { title: string; host_name: string | null; starts_at: string | null; role?: "host" | "cohost" | null; live?: boolean };

function Lobby({ roomId, onJoin, joining = false }: { roomId: string; onJoin: (opts: { mic: boolean; cam: boolean; saver: boolean; name: string }) => void; joining?: boolean }) {
  const [mic, setMic] = React.useState(true);
  const [cam, setCam] = React.useState(true);
  const [saver, setSaver] = React.useState(false);
  const { profile } = useSession();
  // Start the way this person chose in Settings → Calls.
  const { prefs: callPrefs } = useCallPrefs();
  const touched = React.useRef(false);
  React.useEffect(() => {
    if (touched.current) return;
    setMic(callPrefs.joinMic);
    setCam(callPrefs.joinCam);
    // Also switch it on when the phone says data is tight (Data Saver / Lite mode, or a 2G connection).
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    setSaver(callPrefs.saver || !!conn?.saveData || conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g");
  }, [callPrefs.joinMic, callPrefs.joinCam, callPrefs.saver]);
  // Real camera preview before joining.
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const streamRef = React.useRef<MediaStream | null>(null);
  const stopPreview = React.useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);
  React.useEffect(() => {
    if (!cam) return stopPreview();
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: "user" }, audio: false })
      .then((stream) => {
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {
        setCam(false);
        toast.error("Camera not available", { description: "Allow camera access in your browser to be seen." });
      });
    return () => {
      cancelled = true;
      stopPreview();
    };
  }, [cam, stopPreview]);
  const [name, setName] = React.useState("");
  React.useEffect(() => {
    if (profile?.full_name) setName((n) => n || profile.full_name!);
  }, [profile]);
  const [info, setInfo] = React.useState<RoomInfo | null | undefined>(undefined);
  React.useEffect(() => {
    if (isFirebaseConfigured)
      return void fetch(`/api/room?room=${encodeURIComponent(roomId)}`)
        .then((r) => r.json())
        .then((j: { info?: RoomInfo | null }) => setInfo(j.info ?? null))
        .catch(() => setInfo(null));
    getSupabase()
      ?.rpc("room_info", { p_room: roomId })
      .then(({ data }) => setInfo(((data as { title: string; host_name: string | null; starts_at: string | null }[] | null) ?? [])[0] ?? null));
  }, [roomId]);
  const first = (info?.host_name ?? "").split(" ")[0];
  // Soft glass Flow 3: join from a link. The link on top, your preview, whose meeting it is, your name, Ask to join.
  const [host, setHost] = React.useState("zora");
  React.useEffect(() => setHost(window.location.host.replace(/^www\./, "")), []);
  return (
    <div className="flex min-h-dvh flex-col text-foreground">
      <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col px-6 pt-4 pb-[max(env(safe-area-inset-bottom),1.5rem)]">
        <p className="glass mx-auto flex h-9 max-w-full items-center gap-1.5 truncate rounded-full px-4 text-[15px] text-ink-muted"><Lock className="size-3.5 shrink-0" /> {host}/room/{roomId.slice(0, 8)}…</p>
        <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="glass relative mt-5 aspect-[342/200] w-full overflow-hidden rounded-[28px]">
          <AnimatePresence mode="wait">
            {cam ? (
              <motion.video key="cam" ref={videoRef} autoPlay playsInline muted initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 size-full -scale-x-100 object-cover" />
            ) : (
              <motion.div key="nocam" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 grid place-items-center">
                <div className="grid size-[72px] place-items-center rounded-full bg-surface-sunk text-2xl font-medium text-ink-muted">{(name || "?").trim().slice(0, 1).toUpperCase()}</div>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="absolute right-3 bottom-3 flex gap-2">
            <button onClick={() => ((touched.current = true), setMic(!mic))} aria-label={mic ? "Mute" : "Unmute"} aria-pressed={!mic} className={`grid size-10 place-items-center rounded-full backdrop-blur [&_svg]:size-[18px] ${mic ? "bg-white/85 text-ink" : "bg-surface-sunk text-ink-muted"}`}>
              {mic ? <Mic /> : <MicOff />}
            </button>
            <button onClick={() => ((touched.current = true), setCam(!cam))} aria-label={cam ? "Camera off" : "Camera on"} aria-pressed={!cam} className={`grid size-10 place-items-center rounded-full backdrop-blur [&_svg]:size-[18px] ${cam ? "bg-white/85 text-ink" : "bg-surface-sunk text-ink-muted"}`}>
              {cam ? <Video /> : <VideoOff />}
            </button>
          </div>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="flex flex-1 flex-col pt-6">
          <p className="text-[15px] text-ink-muted">
            {info?.starts_at ? new Date(info.starts_at).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }) : "Now"}
            {info?.role === "host" ? " · You’re the host" : info?.host_name ? ` · ${info.host_name}, host` : ""}
          </p>
          <h1 className="mt-1 text-[26px] leading-[30px] font-bold tracking-[-0.6px]">{info?.title ?? "Zora meeting"}</h1>
          <label htmlFor="display-name" className="mt-6 text-[15px] text-ink-muted">Your name</label>
          <input id="display-name" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} className="mt-2 h-12 w-full rounded-full bg-white px-4 text-base shadow-[var(--shadow-card)] outline-none placeholder:text-ink-muted focus:shadow-[0_0_0_2px_var(--brand)]" />
          <div className="mt-auto flex flex-col gap-2 pt-8">
            <Button size="lg" className="w-full" disabled={joining || !name.trim()} onClick={() => {
                stopPreview();
                onJoin({ mic, cam, saver, name: name.trim() });
              }}>
              {joining ? "Joining…" : info === undefined ? "Join meeting" : info?.role === "host" && !info.live ? "Start meeting now" : info?.role ? "Join meeting now" : first ? `Ask ${first} to let you in` : "Ask to join"}
            </Button>
            <button onClick={() => shareLink()} className="flex h-11 w-full items-center justify-center gap-2 text-[15px] font-semibold text-accent-text">
              <Share2 className="size-4" /> Share meeting link
            </button>
            <p className="text-center text-xs text-ink-muted">
              No account or app needed. By joining you agree to the room&apos;s <a href="/privacy" target="_blank" className="underline">privacy notice</a>.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}

/* ------------------------------- Give dialog ------------------------------- */

function GiveDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [amount, setAmount] = React.useState(500000);
  const [cat, setCat] = React.useState("Offering");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <HandCoins className="size-5 text-primary" /> Give
          </DialogTitle>
          <DialogDescription>Goes straight to Grace Assembly. You stay in the service.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap gap-2">
          {["Tithe", "Offering", "Building fund", "Missions"].map((c) => (
            <button key={c} onClick={() => setCat(c)} className={cn("rounded-full border px-3 py-1.5 text-sm", cat === c ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
              {c}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[200000, 500000, 1000000, 2000000, 5000000, 10000000].map((a) => (
            <button key={a} onClick={() => setAmount(a)} className={cn("rounded-xl border p-3 text-sm font-semibold tabular-nums", amount === a ? "border-primary bg-secondary ring-1 ring-primary" : "hover:bg-muted")}>
              {formatMoney(a)}
            </button>
          ))}
        </div>
        <label className="flex items-center justify-between text-sm">
          Give anonymously <Switch />
        </label>
        <Button
          size="lg"
          onClick={() => {
            onOpenChange(false);
            toast.success(`Thank you! ${formatMoney(amount)} ${cat.toLowerCase()} received`, { description: "Receipt sent by email" });
          }}
        >
          Give {formatMoney(amount)}
        </Button>
        <p className="text-center text-xs text-muted-foreground">Card · Bank transfer · USSD · Mobile money</p>
      </DialogContent>
    </Dialog>
  );
}

function PanelBody({ id, music, setMusic }: { id: Panel; music: boolean; setMusic: (v: boolean) => void }) {
  if (id === "chat") return <ChatPanel />;
  if (id === "qa") return <QAPanel />;
  if (id === "polls")
    return (
      <div className="p-3">
        <PollCard compact />
      </div>
    );
  if (id === "people") return <PeoplePanel />;
  return <MusicPanel playing={music} setPlaying={setMusic} />;
}

function ToolButton({
  label,
  active,
  danger,
  onClick,
  children,
  className,
  badge,
}: {
  label: string;
  active?: boolean;
  danger?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
  badge?: number;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <motion.button
          whileTap={{ scale: 0.9 }}
          onClick={onClick}
          aria-label={label}
          aria-pressed={active}
          className={cn(
            "relative grid size-12 place-items-center rounded-2xl text-white transition-colors [&_svg]:size-5",
            danger ? "bg-destructive hover:bg-destructive/90" : active ? "bg-white text-stage" : "bg-white/10 hover:bg-white/20",
            className
          )}
        >
          {children}
          {!!badge && <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-accent text-[10px] font-bold text-accent-foreground">{badge}</span>}
        </motion.button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/* ---------------------------------- Room ---------------------------------- */


export default function RoomPage() {
  const { id: roomId } = useParams<{ id: string }>();
  const call = useCall();
  const setLive = (l: { token: string; url: string; mic: boolean; cam: boolean; saver: boolean; isHost: boolean }) => startCall({ ...l, roomName: roomId, title: "Zora meeting" });
  // Return from the minimised bar lands here: show the room again.
  React.useEffect(() => {
    if (call.live?.roomName === roomId && call.minimised) restoreCall();
  }, [call.live?.roomName, call.minimised, roomId]);
  type JoinOpts = { mic: boolean; cam: boolean; saver: boolean; name: string };
  const [waiting, setWaiting] = React.useState<{ id: string; opts: JoinOpts } | null>(null);
  const [rejected, setRejected] = React.useState(false);

  async function getToken(o: JoinOpts, requestId?: string) {
    const res = await fetch(`/api/livekit/token?room=${encodeURIComponent(roomId)}&name=${encodeURIComponent(o.name)}${requestId ? `&request=${requestId}` : ""}`);
    const body = await res.json();
    if (res.ok) {
      setLive({ token: body.token, url: body.url, mic: o.mic, cam: o.cam, saver: o.saver, isHost: !!body.isHost });
      return "in";
    }
    return (body?.error?.code as string) ?? "error";
  }

  // Guest in the waiting room: check every 2 seconds whether the host has decided.
  React.useEffect(() => {
    if (!waiting) return;
    let stop = false;
    const tick = async () => {
      const { data } = isFirebaseConfigured
        ? await fetch(`/api/room?status=${waiting.id}`).then((r) => r.json()).then((j: { status?: string | null }) => ({ data: j.status ?? null })).catch(() => ({ data: null }))
        : ((await getSupabase()?.rpc("join_status", { p_id: waiting.id })) ?? { data: null });
      if (stop) return;
      if (data === "admitted") {
        stop = true;
        const r = await getToken(waiting.opts, waiting.id);
        if (r !== "in") toast.error("Couldn’t join the call");
        setWaiting(null);
      } else if (data === "rejected") {
        stop = true;
        setWaiting(null);
        setRejected(true);
      }
    };
    const id = setInterval(tick, 2000);
    tick();
    return () => {
      stop = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting]);
  const [joining, setJoining] = React.useState(false);
  const [joined, setJoined] = React.useState(false);
  const [mic, setMic] = React.useState(true);
  const [cam, setCam] = React.useState(false);
  const [saver, setSaver] = React.useState(true);
  const [hand, setHand] = React.useState(false);
  const [panel, setPanel] = React.useState<Panel | null>("chat");
  const [mobilePanel, setMobilePanel] = React.useState<Panel | null>(null);
  const [floaters, setFloaters] = React.useState<Floater[]>([]);
  const [showPoll, setShowPoll] = React.useState(false);
  const [consent, setConsent] = React.useState(true);
  const [give, setGive] = React.useState(false);
  const [music, setMusic] = React.useState(true);
  const [soundLocked, setSoundLocked] = React.useState(true);
  const [counts, setCounts] = React.useState<Record<string, number>>({ "🙏": 48, "🙌": 21, "❤️": 12 });

  // Simulate other people reacting (server pushes aggregated counts every ~1s)
  React.useEffect(() => {
    if (!joined) return;
    const id = setInterval(() => {
      const e = reactionSet[Math.floor(Math.random() * 3)];
      spawn(e);
      setCounts((c) => ({ ...c, [e]: (c[e] ?? 0) + Math.ceil(Math.random() * 4) }));
    }, 1400);
    const poll = setTimeout(() => setShowPoll(true), 6000);
    return () => {
      clearInterval(id);
      clearTimeout(poll);
    };
  }, [joined]);

  function spawn(emoji: string) {
    const f = { id: Date.now() + Math.random(), emoji, x: 10 + Math.random() * 70 };
    setFloaters((fs) => [...fs.slice(-24), f]);
    setTimeout(() => setFloaters((fs) => fs.filter((x) => x.id !== f.id)), 2600);
  }

  // The call itself is drawn by <CallHost /> in the root layout, so it survives leaving this page.
  if (call.live?.roomName === roomId) return null;

  // Figma 3.5: link guests wait until the host says yes.
  if (waiting || rejected)
    return (
      <div className="flex min-h-dvh flex-col px-6 pt-4 pb-6 text-center text-foreground">
        <div className="mx-auto flex w-full max-w-[430px] flex-1 flex-col">
          <div className="flex flex-1 flex-col items-center pt-[20vh]">
            {rejected ? (
              <>
                <FriendlyFace size={56} />
                <h1 className="mt-6 text-[22px] leading-[27px] font-bold">The host didn’t let you in</h1>
                <p className="mt-2 max-w-[280px] text-[15px] leading-snug text-ink-muted">You can ask again, or check with the host that you have the right link.</p>
              </>
            ) : (
              <>
                <span className="relative grid size-[176px] place-items-center">
                  <motion.span className="absolute inset-0 rounded-full bg-accent-tint" animate={{ scale: [1, 1.07, 1], opacity: [1, 0.6, 1] }} transition={{ repeat: Infinity, duration: 2.2 }} />
                  <span className="relative grid size-[76px] place-items-center rounded-full bg-accent-soft text-[22px] font-medium text-accent-text ring-4 ring-white/80">{initials(waiting!.opts.name)}</span>
                </span>
                <h1 className="mt-8 text-[22px] leading-[27px] font-bold">Waiting for the host</h1>
                <p className="mt-1.5 max-w-[280px] text-[15px] leading-snug text-ink-muted">You’re joining from a link, so the host lets you in. Keep this page open.</p>
              </>
            )}
          </div>
          {rejected ? (
            <Button size="lg" className="w-full" onClick={() => setRejected(false)}>Ask again</Button>
          ) : (
            <Button size="lg" variant="secondary" className="w-full" onClick={() => setWaiting(null)}>Leave</Button>
          )}
        </div>
      </div>
    );

  if (!joined)
    return (
      <Lobby
        roomId={roomId}
        joining={joining}
        onJoin={async (o) => {
          {
            setJoining(true);
            try {
              const r = await getToken(o);
              if (r === "in") return;
              if (r === "needs_request") {
                // Not the host: ask to join and wait to be admitted.
                const { data, error } = isFirebaseConfigured
                  ? await fetch("/api/room", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "request", room: roomId, name: o.name }) })
                      .then((r) => r.json())
                      .then((j: { id?: string; error?: string }) => ({ data: j.id ?? null, error: j.id ? null : { message: j.error ?? "Couldn’t ask to join" } }))
                      .catch(() => ({ data: null, error: { message: "Check your connection and try again." } }))
                  : ((await getSupabase()?.rpc("request_join", { p_room: roomId, p_name: o.name })) ?? { data: null, error: { message: "Not connected" } });
                if (error || !data) throw new Error(error?.message ?? "Couldn’t ask to join");
                setWaiting({ id: data as string, opts: o });
                return;
              }
              throw new Error(r === "not_configured" ? "Calls aren’t set up yet." : "Could not join");
            } catch (e) {
              toast.error("Couldn’t join the call", { description: (e as Error).message });
            } finally {
              setJoining(false);
            }
            return;
          }

        }}
      />
    );

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-stage text-white">
      {/* Top bar */}
      <header className="flex items-center gap-3 px-3 py-2.5 sm:px-5">
        <Link href="/meetings" className="hidden sm:block">
          <Logo withText={false} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-sm font-semibold sm:text-base">Midweek Bible Study</h1>
            <Badge variant="live" className="shrink-0">
              <Circle className="size-2 fill-current" /> REC
            </Badge>
          </div>
          <div className="text-xs text-white/50">
            00:24:18 · 214 in room · {saver ? "Data saver" : "HD"}
          </div>
        </div>
        <button
          onClick={() => setSaver(!saver)}
          className={cn("hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:flex", saver ? "bg-amber-400/20 text-amber-200" : "bg-white/10")}
        >
          <WifiLow className="size-3.5" /> Data saver {saver ? "on" : "off"}
        </button>
        <Popover>
          <PopoverTrigger asChild>
            <button className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs">
              <Music2 className="size-3.5" />
              <span className="hidden sm:inline">{music ? "Still Waters" : "Music paused"}</span>
              <ChevronDown className="size-3" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 p-0">
            <MusicPanel playing={music} setPlaying={setMusic} />
          </PopoverContent>
        </Popover>
      </header>

      {/* Consent banner */}
      <AnimatePresence>
        {consent && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden px-3 sm:px-5">
            <div className="mb-2 flex items-center gap-3 rounded-xl bg-white/8 px-3 py-2 text-xs ring-1 ring-white/10 sm:text-sm">
              <ShieldCheck className="size-4 shrink-0 text-accent" />
              <span className="flex-1">This service is being recorded and transcribed. Music is excluded from the recording.</span>
              <Button size="sm" variant="stage" onClick={() => setConsent(false)}>
                OK
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3 sm:px-5">
        {/* Stage */}
        <div className="relative flex min-w-0 flex-1 flex-col gap-3">
          {/* Speaker + screen share */}
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-3xl bg-stage-tile ring-1 ring-white/5">
            <div className="absolute inset-0 bg-gradient-to-br from-amber-900/50 via-stage-tile to-stage-tile" />
            <div className="absolute inset-0 grid place-items-center">
              <motion.div
                animate={{ boxShadow: ["0 0 0 0px rgba(247,210,30,.55)", "0 0 0 14px rgba(247,210,30,0)"] }}
                transition={{ repeat: Infinity, duration: 1.6 }}
                className="grid size-28 place-items-center rounded-full bg-accent text-4xl text-stage font-semibold sm:size-36"
              >
                PG
              </motion.div>
            </div>
            <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/40 px-3 py-1.5 text-xs backdrop-blur">
              <Volume2 className="size-3.5 text-accent" /> Pastor Grace · Host
            </div>
            <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black/40 px-3 py-1.5 text-xs backdrop-blur">
              <Captions className="size-3.5" /> &ldquo;…faith without works is dead, being alone.&rdquo;
            </div>

            {/* Reaction counts (aggregated) */}
            <div className="absolute top-3 right-3 hidden flex-col gap-1 sm:flex">
              {Object.entries(counts).map(([e, n]) => (
                <motion.div key={e} layout className="flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-xs backdrop-blur">
                  {e} <span className="tabular-nums">{n}</span>
                </motion.div>
              ))}
            </div>

            {/* Floating reactions */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
              <AnimatePresence>
                {floaters.map((f) => (
                  <motion.span
                    key={f.id}
                    initial={{ y: 0, opacity: 0, scale: 0.6 }}
                    animate={{ y: -320, opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 1, 1], x: [0, 10, -10, 0] }}
                    transition={{ duration: 2.5, ease: "easeOut" }}
                    className="absolute bottom-4 text-3xl"
                    style={{ left: `${f.x}%` }}
                  >
                    {f.emoji}
                  </motion.span>
                ))}
              </AnimatePresence>
            </div>

            {/* Tap to enable sound (iOS autoplay) */}
            <AnimatePresence>
              {soundLocked && (
                <motion.button
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  onClick={() => setSoundLocked(false)}
                  className="absolute bottom-14 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-stage shadow-xl sm:hidden"
                >
                  <Volume2 className="size-4" /> Tap to enable sound
                </motion.button>
              )}
            </AnimatePresence>

            {/* Live poll pop-up */}
            <AnimatePresence>
              {showPoll && (
                <motion.div
                  initial={{ opacity: 0, y: 30, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 30 }}
                  transition={{ type: "spring", stiffness: 300, damping: 28 }}
                  className="absolute right-3 bottom-3 left-3 sm:left-auto sm:w-80"
                >
                  <PollCard onClose={() => setShowPoll(false)} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Filmstrip */}
          <div className="flex gap-2 overflow-x-auto scrollbar-none">
            {tiles.slice(1).map((t) => (
              <div key={t.n} className="relative aspect-video h-20 shrink-0 overflow-hidden rounded-2xl bg-stage-tile ring-1 ring-white/5 sm:h-24">
                {t.cam && !saver ? (
                  <div className={cn("absolute inset-0 bg-gradient-to-br", t.hue)} />
                ) : (
                  <div className="absolute inset-0 grid place-items-center">
                    <span className="grid size-10 place-items-center rounded-full bg-white/10 text-sm font-semibold">{initials(t.n)}</span>
                  </div>
                )}
                <span className="absolute bottom-1 left-1.5 rounded-md bg-black/40 px-1.5 text-[10px]">{t.n.split(" ")[0]}</span>
                {t.hand && <span className="absolute top-1 right-1.5 text-sm">✋</span>}
              </div>
            ))}
            {/* Self view */}
            <div className="relative aspect-video h-20 shrink-0 overflow-hidden rounded-2xl bg-stage-tile ring-2 ring-accent/70 sm:h-24">
              {cam && !saver ? <div className="absolute inset-0 bg-gradient-to-br from-amber-700 to-stone-950" /> : <div className="absolute inset-0 grid place-items-center text-sm font-semibold">You</div>}
              {!mic && <MicOff className="absolute top-1.5 right-1.5 size-3.5 text-red-400" />}
              {hand && <span className="absolute top-1 left-1.5 text-sm">✋</span>}
            </div>
            <div className="grid aspect-video h-20 shrink-0 place-items-center rounded-2xl bg-white/5 text-xs text-white/60 sm:h-24">+208</div>
          </div>
        </div>

        {/* Desktop side panel */}
        <AnimatePresence initial={false}>
          {panel && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 360, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: "spring", stiffness: 380, damping: 36 }}
              className="hidden shrink-0 overflow-hidden lg:block"
            >
              <div className="flex h-full w-[360px] flex-col overflow-hidden rounded-3xl bg-card text-card-foreground">
                <div className="flex items-center gap-1 border-b p-2">
                  {panels.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setPanel(p.id)}
                      className={cn("relative flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium text-muted-foreground", panel === p.id && "text-foreground")}
                    >
                      {panel === p.id && <motion.span layoutId="room-tab" className="absolute inset-0 rounded-lg bg-muted" />}
                      <p.icon className="relative size-4" />
                      <span className="relative">{p.label}</span>
                    </button>
                  ))}
                  <Button variant="ghost" size="icon-sm" onClick={() => setPanel(null)} aria-label="Close panel">
                    <X />
                  </Button>
                </div>
                <div className="min-h-0 flex-1">
                  <PanelBody id={panel} music={music} setMusic={setMusic} />
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Toolbar */}
      <footer className="border-t border-white/5 px-3 pt-2 pb-safe sm:px-5 sm:pb-3">
        <div className="flex items-center justify-between gap-2">
          <div className="hidden w-48 text-xs text-white/50 lg:block">Code 4827 · check in</div>
          <div className="flex flex-1 items-center justify-center gap-2 lg:flex-none">
            <ToolButton label={mic ? "Mute" : "Unmute"} danger={!mic} onClick={() => setMic(!mic)}>
              {mic ? <Mic /> : <MicOff />}
            </ToolButton>
            <ToolButton label={cam ? "Turn camera off" : "Turn camera on"} danger={!cam} onClick={() => setCam(!cam)} className="hidden sm:grid">
              {cam ? <Video /> : <VideoOff />}
            </ToolButton>
            <Popover>
              <PopoverTrigger asChild>
                <motion.button whileTap={{ scale: 0.9 }} aria-label="Reactions" className="grid size-12 place-items-center rounded-2xl bg-white/10 hover:bg-white/20 [&_svg]:size-5">
                  <SmilePlus />
                </motion.button>
              </PopoverTrigger>
              <PopoverContent side="top" className="flex w-auto gap-1 rounded-full p-1.5">
                {reactionSet.map((e) => (
                  <motion.button
                    key={e}
                    whileHover={{ scale: 1.25, y: -4 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => {
                      spawn(e);
                      setCounts((c) => ({ ...c, [e]: (c[e] ?? 0) + 1 }));
                    }}
                    className="grid size-10 place-items-center rounded-full text-2xl hover:bg-muted"
                    aria-label={`React ${e}`}
                  >
                    {e}
                  </motion.button>
                ))}
              </PopoverContent>
            </Popover>
            <ToolButton
              label={hand ? "Lower hand" : "Raise hand"}
              active={hand}
              onClick={() => {
                setHand(!hand);
                if (!hand) toast("Hand raised. You're 3rd in the queue");
              }}
            >
              <Hand />
            </ToolButton>
            <ToolButton label="Share screen" className="hidden md:grid">
              <MonitorUp />
            </ToolButton>
            <ToolButton label="Give" onClick={() => setGive(true)} className="bg-accent text-accent-foreground hover:bg-accent/90">
              <HandCoins />
            </ToolButton>
            <ToolButton label="More" className="lg:hidden" onClick={() => setMobilePanel("chat")} badge={3}>
              <MoreHorizontal />
            </ToolButton>
            <Link href="/meetings/m9" aria-label="Leave">
              <motion.span whileTap={{ scale: 0.9 }} className="grid h-12 w-14 place-items-center rounded-2xl bg-destructive hover:bg-destructive/90 [&_svg]:size-5">
                <PhoneOff />
              </motion.span>
            </Link>
          </div>
          <div className="hidden w-48 justify-end gap-1 lg:flex">
            {panels.map((p) => (
              <ToolButton key={p.id} label={p.label} active={panel === p.id} onClick={() => setPanel(panel === p.id ? null : p.id)} badge={p.badge} className="size-10 rounded-xl">
                <p.icon />
              </ToolButton>
            ))}
          </div>
        </div>
      </footer>

      {/* Mobile panels: bottom sheet with tabs */}
      <Sheet open={!!mobilePanel} onOpenChange={(o) => !o && setMobilePanel(null)}>
        <SheetContent side="bottom" className="h-[80dvh] gap-0 p-0 lg:hidden">
          <SheetTitle className="sr-only">Meeting panels</SheetTitle>
          <div className="mx-auto mt-2 h-1.5 w-10 rounded-full bg-muted" />
          <div className="flex gap-1 overflow-x-auto border-b p-2 pr-12 scrollbar-none">
            {panels.map((p) => (
              <button
                key={p.id}
                onClick={() => setMobilePanel(p.id)}
                className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm", mobilePanel === p.id ? "bg-foreground text-background" : "bg-muted")}
              >
                <p.icon className="size-4" /> {p.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 border-b px-4 py-2 text-sm">
            <Video className="size-4" /> Camera
            <Switch checked={cam} onCheckedChange={setCam} className="mr-4" />
            <WifiLow className="size-4" /> Data saver
            <Switch checked={saver} onCheckedChange={setSaver} />
          </div>
          <div className="min-h-0 flex-1">{mobilePanel && <PanelBody id={mobilePanel} music={music} setMusic={setMusic} />}</div>
        </SheetContent>
      </Sheet>

      <GiveDialog open={give} onOpenChange={setGive} />
    </div>
  );
}
