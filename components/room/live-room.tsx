"use client";
/**
 * Real call room on LiveKit. Media goes browser ↔ LiveKit directly; our server only
 * issues the room token (spec §5). Chat, reactions and raised hands use LiveKit data
 * messages, so they need no extra backend.
 */
import { useCallPrefs, themeVars } from "@/lib/call-prefs";
import { LayoutPanel } from "@/components/room/layout-panel";
import { DEFAULT_CALL_PREFS, type CallPrefs } from "@/lib/call-prefs";
import { FriendlyFace } from "@/components/ui/friendly-face";
import { WaitingRequests } from "@/components/room/waiting-room";
import { shareLink } from "@/lib/share";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  LiveKitRoom,
  RoomAudioRenderer,
  StartAudio,
  StartMediaButton,
  VideoTrack,
  isTrackReference,
  useChat,
  useConnectionState,
  useDataChannel,
  useLocalParticipant,
  useParticipants,
  useRemoteParticipants,
  useRoomContext,
  useSpeakingParticipants,
  useTracks,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-react";
import { ConnectionState, RoomEvent, Track, type LocalAudioTrack, type LocalVideoTrack, type Participant, type RemoteTrackPublication } from "livekit-client";
import { NoiseFilter, noiseFilterSupported } from "@/lib/noise-filter";
import { Copilot, NotesRelay } from "@/components/room/copilot";
import { LayoutGrid, MoreHorizontal, Share2, Music2, ArrowBigUp, ChartColumn, Copy, Hand, Loader2, MessageCircleQuestion, MessageSquare, Mic, MicOff, MonitorUp, PhoneOff, Plus, Send, SmilePlus, Trash2, Users, Video, VideoOff, WifiLow, X, AudioLines, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { MusicPanel, NowPlayingBar, useRoomMusic } from "@/components/room/music";
import { cn, initials } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const reactionSet = ["🙏", "🙌", "❤️", "🔥", "👏", "😂"];
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function LiveRoom({ token, serverUrl, roomName, title, mic, cam, saver, isHost = false }: { token: string; serverUrl: string; roomName: string; title: string; mic: boolean; cam: boolean; saver: boolean; isHost?: boolean }) {
  const wasConnected = React.useRef(false);
  const callPrefs = useCallPrefs();
  const [failed, setFailed] = React.useState<string | null>(null);
  if (failed)
    return (
      <div className="grid h-dvh place-items-center bg-stage p-6 text-center text-white">
        <div className="max-w-sm space-y-3">
          <div className="flex justify-center"><FriendlyFace size={56} /></div>
          <h1 className="text-2xl font-bold">Omo, we couldn’t connect you</h1>
          <p className="text-sm text-white/70">{failed}</p>
          <div className="flex justify-center gap-2 pt-2">
            <button onClick={() => window.location.reload()} className="rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-[#1c1b17]">
              Try again
            </button>
            <Link href="/" className="rounded-full bg-white/10 px-5 py-2.5 text-sm font-bold">
              Go home
            </Link>
          </div>
        </div>
      </div>
    );
  return (
    <LiveKitRoom
      token={token}
      serverUrl={serverUrl}
      connect
      audio={mic}
      video={cam}
      options={{
        adaptiveStream: true,
        dynacast: true,
        // Browser's own clean-up, always on: removes steady hum and echo, evens out volume.
        audioCaptureDefaults: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
      }}
      onMediaDeviceFailure={() => toast.error("Couldn’t use your camera or microphone", { description: "Allow access in your browser settings, then tap the camera or mic button." })}
      onConnected={() => {
        wasConnected.current = true;
      }}
      onDisconnected={() => {
        // Only leave the page if we were actually in the call (not when connecting failed).
        if (wasConnected.current) window.location.href = "/";
      }}
      onError={(e) => {
        const m = e.message || "";
        if (wasConnected.current) return void toast.error("Call problem", { description: m });
        if (/401|unauthori[sz]ed|invalid (api )?key|token|signature/i.test(m))
          setFailed("LiveKit rejected the call key. In Vercel, check LIVEKIT_API_KEY and LIVEKIT_API_SECRET are from the same LiveKit project (and not swapped), then redeploy.");
        else if (/could not|failed to|websocket|network|timeout|dns|ENOTFOUND/i.test(m))
          setFailed(`Couldn’t reach the call server at ${serverUrl}. Check LIVEKIT_URL in Vercel matches your LiveKit project URL (it starts with wss://).`);
        else setFailed(m || "Something went wrong joining the call.");
      }}
      className="flex h-dvh flex-col overflow-hidden bg-stage text-white transition-colors duration-500"
      style={themeVars(callPrefs.prefs)}
      data-call-theme={callPrefs.prefs.theme}
    >
      <RoomAudioRenderer />
      {/* Some phones (mostly iPhone) block video/sound until the person taps once. */}
      <StartMediaButton label="Tap to start video and sound" className="fixed inset-x-0 bottom-28 z-50 mx-auto w-fit rounded-full bg-accent px-5 py-3 text-sm font-extrabold text-[#1c1b17] shadow-lg" />
      <StartAudio label="Tap to hear the call" className="fixed inset-x-0 bottom-40 z-50 mx-auto w-fit rounded-full bg-white px-5 py-3 text-sm font-extrabold text-[#1c1b17] shadow-lg" />
      <HostGate room={roomName} initial={isHost} />
      <Stage roomName={roomName} title={title} initialSaver={saver} wantCam={cam} callPrefs={callPrefs} />
    </LiveKitRoom>
  );
}

type Floater = { id: number; emoji: string; x: number };

/* ---------- Roles: host / co-host (from each person's token metadata, updated live by the server) ---------- */
export type CallRole = "host" | "cohost" | null;
export function roleOf(p: { metadata?: string }): CallRole {
  try {
    const m = JSON.parse(p.metadata || "{}") as { role?: CallRole; host?: boolean };
    return m.role ?? (m.host ? "host" : null);
  } catch {
    return null;
  }
}
/** Re-render when anyone's role changes. */
function useRoleTick() {
  const room = useRoomContext();
  const [, tick] = React.useReducer((x: number) => x + 1, 0);
  React.useEffect(() => {
    room.on(RoomEvent.ParticipantMetadataChanged, tick);
    return () => {
      room.off(RoomEvent.ParticipantMetadataChanged, tick);
    };
  }, [room]);
}
async function manage(room: string, action: "cohost" | "uncohost" | "mute" | "muteAll" | "remove", identity?: string) {
  const res = await fetch("/api/livekit/manage", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ room, action, identity }) });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j?.error?.message ?? "That didn’t work. Try again.");
  return j as { muted?: number };
}

/** Waiting room for the host and co-hosts, plus "you're a co-host now" and "the host dropped" notices. */
function HostGate({ room, initial }: { room: string; initial: boolean }) {
  useRoleTick();
  const { localParticipant } = useLocalParticipant();
  const remotes = useRemoteParticipants();
  const role = roleOf(localParticipant) ?? (initial ? "host" : null);
  const prev = React.useRef<CallRole>(role);
  React.useEffect(() => {
    if (prev.current !== role) {
      if (role === "cohost") toast.success("⭐ You’re now a co-host", { description: "You can let people in, mute people and help run the call." });
      else if (prev.current === "cohost" && !role) toast("You’re no longer a co-host");
      prev.current = role;
    }
  }, [role]);
  const hostHere = remotes.some((p) => roleOf(p) === "host") || role === "host";
  const wasHere = React.useRef(hostHere);
  React.useEffect(() => {
    if (wasHere.current && !hostHere && role === "cohost") toast("The host’s connection dropped", { description: "You’re running the call until they’re back." });
    wasHere.current = hostHere;
  }, [hostHere, role]);
  return role ? <WaitingRequests room={room} /> : null;
}

function Tile({ trackRef, raised, saver, handOrder, className, compact, mirror = true }: { trackRef: TrackReferenceOrPlaceholder; raised: boolean; saver: boolean; handOrder?: number; className?: string; compact?: boolean; mirror?: boolean }) {
  const p = trackRef.participant;
  const name = p.name || p.identity;
  const isScreen = trackRef.source === Track.Source.ScreenShare;
  const showVideo = isTrackReference(trackRef) && !trackRef.publication.isMuted && (!saver || isScreen || p.isLocal);
  return (
    <div className={cn("relative size-full min-h-0 overflow-hidden rounded-2xl bg-stage-tile ring-2 transition-shadow sm:rounded-3xl", p.isSpeaking ? "ring-accent shadow-[0_0_0_4px_rgb(247_210_30/0.25)]" : p.isLocal ? "ring-white/25" : "ring-white/5", className)}>
      {showVideo ? (
        <VideoTrack trackRef={trackRef} className={cn("size-full object-cover", isScreen && "object-contain", p.isLocal && !isScreen && mirror && "-scale-x-100")} />
      ) : (
        <div className={cn("grid size-full place-items-center", !compact && "min-h-24")}>
          <motion.span
            animate={p.isSpeaking ? { scale: [1, 1.06, 1] } : { scale: 1 }}
            transition={{ repeat: p.isSpeaking ? Infinity : 0, duration: 1 }}
            className={cn("grid place-items-center rounded-full bg-accent font-extrabold text-stage", compact ? "size-11 text-base" : "size-16 text-xl sm:size-20 sm:text-2xl")}
          >
            {initials(name)}
          </motion.span>
        </div>
      )}
      <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-1 text-xs backdrop-blur">
        {!p.isMicrophoneEnabled && <MicOff className="size-3 text-red-400" />}
        {isScreen ? `${name} is presenting` : p.isLocal ? `${name} (you)` : name}
        {!isScreen && roleOf(p) && <span className="rounded-full bg-accent px-1.5 py-px text-[10px] font-extrabold text-[#1c1b17]">{roleOf(p) === "host" ? "Host" : "Co-host"}</span>}
      </span>
      {raised && (
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-2 right-2 rounded-full bg-accent px-2 py-0.5 text-xs font-extrabold text-[#1c1b17]">
          ✋{handOrder ? ` ${ordinal(handOrder)}` : ""}
        </motion.span>
      )}
    </div>
  );
}

function Stage({ roomName, title, initialSaver, wantCam, callPrefs }: { roomName: string; title: string; initialSaver: boolean; wantCam: boolean; callPrefs: ReturnType<typeof useCallPrefs> }) {
  const state = useConnectionState();
  const participants = useParticipants();
  const remotes = useRemoteParticipants();
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled, isScreenShareEnabled } = useLocalParticipant();
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { onlySubscribed: false }
  );
  const { chatMessages, send: sendChat } = useChat();
  const [panel, setPanel] = React.useState<"chat" | "people" | "qa" | "poll" | "music" | null>(null);
  const [copilot, setCopilot] = React.useState(false);
  const music = useRoomMusic();
  // Q&A and polls travel over LiveKit data messages (everyone in the call sees them live).
  const [questions, setQuestions] = React.useState<{ id: string; text: string; by: string; voters: string[] }[]>([]);
  const [qDraft, setQDraft] = React.useState("");
  const [poll, setPoll] = React.useState<{ id: string; question: string; options: string[]; votes: Record<string, number>; closed: boolean } | null>(null);
  const [pollDraft, setPollDraft] = React.useState({ question: "", options: ["", ""] });
  const [draft, setDraft] = React.useState("");
  const [saver, setSaver] = React.useState(initialSaver);
  const [hands, setHands] = React.useState<Record<string, boolean>>({});
  const [floaters, setFloaters] = React.useState<Floater[]>([]);
  const [unread, setUnread] = React.useState(0);
  const seen = React.useRef(0);

  const spawn = React.useCallback((emoji: string) => {
    const f = { id: Date.now() + Math.random(), emoji, x: 10 + Math.random() * 75 };
    setFloaters((fs) => [...fs.slice(-24), f]);
    setTimeout(() => setFloaters((fs) => fs.filter((x) => x.id !== f.id)), 2600);
  }, []);

  const { send: sendReaction } = useDataChannel("reaction", (msg) => spawn(decoder.decode(msg.payload)));
  const applyQa = React.useCallback((m: { kind: "ask"; id: string; text: string; by: string } | { kind: "vote"; id: string; voter: string }) => {
    if (m.kind === "ask") setQuestions((qs) => (qs.some((q) => q.id === m.id) ? qs : [...qs, { id: m.id, text: m.text, by: m.by, voters: [] }]));
    else setQuestions((qs) => qs.map((q) => (q.id === m.id ? { ...q, voters: q.voters.includes(m.voter) ? q.voters.filter((v) => v !== m.voter) : [...q.voters, m.voter] } : q)));
  }, []);
  const { send: sendQa } = useDataChannel("qa", (msg) => applyQa(JSON.parse(decoder.decode(msg.payload))));
  type PollMsg = { kind: "open"; id: string; question: string; options: string[] } | { kind: "vote"; id: string; voter: string; option: number } | { kind: "close"; id: string };
  const applyPoll = React.useCallback((m: PollMsg) => {
    if (m.kind === "open") {
      setPoll({ id: m.id, question: m.question, options: m.options, votes: {}, closed: false });
      setPanel((p) => p ?? "poll");
    } else if (m.kind === "vote") setPoll((p) => (p && p.id === m.id && !p.closed ? { ...p, votes: { ...p.votes, [m.voter]: m.option } } : p));
    else setPoll((p) => (p && p.id === m.id ? { ...p, closed: true } : p));
  }, []);
  const { send: sendPoll } = useDataChannel("poll", (msg) => applyPoll(JSON.parse(decoder.decode(msg.payload))));
  const broadcastPoll = (m: PollMsg) => {
    applyPoll(m);
    sendPoll(encoder.encode(JSON.stringify(m)), { reliable: true });
  };
  const broadcastQa = (m: Parameters<typeof applyQa>[0]) => {
    applyQa(m);
    sendQa(encoder.encode(JSON.stringify(m)), { reliable: true });
  };

  const { send: sendHand } = useDataChannel("hand", (msg) => {
    const { up } = JSON.parse(decoder.decode(msg.payload)) as { up: boolean };
    const id = msg.from?.identity;
    if (!id) return;
    setHands((h) => ({ ...h, [id]: up }));
    if (up) toast(`${msg.from?.name || "Someone"} raised a hand ✋`);
  });

  // Data saver: stop downloading other people's camera video; voice keeps flowing.
  const room = useRoomContext();
  // Data saver also sends my own camera small (320×180, 15 fps) so it uses less upload.
  const camTrack = localParticipant.getTrackPublication(Track.Source.Camera)?.videoTrack as LocalVideoTrack | undefined;
  React.useEffect(() => {
    const t = camTrack?.mediaStreamTrack;
    if (!t || t.readyState !== "live") return;
    t.applyConstraints(saver ? { width: { ideal: 320 }, height: { ideal: 180 }, frameRate: { max: 15 } } : { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { max: 30 } }).catch(() => {});
  }, [saver, camTrack]);

  // AI noise filter on my mic (free RNNoise on this device), switchable in Layout & colours.
  const micTrack = localParticipant.getTrackPublication(Track.Source.Microphone)?.audioTrack as LocalAudioTrack | undefined;
  const wantNoise = callPrefs.prefs.noise && noiseFilterSupported();
  React.useEffect(() => {
    if (!micTrack) return;
    const has = micTrack.getProcessor()?.name === "howfar-rnnoise";
    if (wantNoise && !has) micTrack.setProcessor(new NoiseFilter()).catch((e: Error) => console.warn("[HowFar] noise filter off:", e.message));
    if (!wantNoise && has) micTrack.stopProcessor().catch(() => {});
  }, [micTrack, wantNoise]);

  React.useEffect(() => {
    remotes.forEach((p) => p.trackPublications.forEach((pub) => pub.source === Track.Source.Camera && "setSubscribed" in pub && (pub as { setSubscribed: (v: boolean) => void }).setSubscribed(!saver)));
    if (!saver) return;
    // Someone turns their camera on later, or a camera gets auto-subscribed as we join: don't download it.
    const onPublished = (pub: RemoteTrackPublication) => {
      if (pub.source === Track.Source.Camera) pub.setSubscribed(false);
    };
    const onSubscribed = (_t: unknown, pub: RemoteTrackPublication) => onPublished(pub);
    room.on(RoomEvent.TrackPublished, onPublished);
    room.on(RoomEvent.TrackSubscribed, onSubscribed);
    return () => {
      room.off(RoomEvent.TrackPublished, onPublished);
      room.off(RoomEvent.TrackSubscribed, onSubscribed);
    };
  }, [saver, remotes, room]);

  React.useEffect(() => {
    if (panel === "chat") {
      seen.current = chatMessages.length;
      setUnread(0);
    } else setUnread(chatMessages.length - seen.current);
  }, [chatMessages.length, panel]);

  const me = localParticipant.identity;
  const [moreOpen, setMoreOpen] = React.useState(false);
  const [layoutOpen, setLayoutOpen] = React.useState(false);
  const [layoutSheet, setLayoutSheet] = React.useState(false);
  // Screen sharing needs getDisplayMedia. Phone browsers (iPhone and Android) don't support it, even where the function exists.
  const [canShare, setCanShare] = React.useState(false);
  React.useEffect(() => {
    const phone = /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);
    setCanShare(!phone && typeof navigator.mediaDevices?.getDisplayMedia === "function");
  }, []);

  // Make sure your own camera is really on once connected (if you chose it in the lobby).
  const camTried = React.useRef(false);
  React.useEffect(() => {
    if (state !== ConnectionState.Connected || camTried.current || !wantCam) return;
    camTried.current = true;
    if (!localParticipant.isCameraEnabled)
      localParticipant.setCameraEnabled(true).catch((e: Error) => toast.error("Your camera didn’t start", { description: /permission|denied|NotAllowed/i.test(e.message) ? "Allow camera access for this site in your browser settings, then tap the camera button." : e.message }));
  }, [state, wantCam, localParticipant]);
  const myHand = !!hands[me];

  async function toggle(kind: "mic" | "cam" | "screen") {
    try {
      if (kind === "mic") await localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled);
      if (kind === "cam") await localParticipant.setCameraEnabled(!isCameraEnabled);
      if (kind === "screen") await localParticipant.setScreenShareEnabled(!isScreenShareEnabled);
    } catch (e) {
      const m = (e as Error).message;
      if (kind === "screen")
        toast.error("Couldn’t share your screen", {
          description: /NotAllowed|denied|Permission/i.test(m) ? "You (or your computer) said no to sharing. On a Mac, allow your browser in System Settings → Privacy → Screen Recording." : /NotSupported|not supported|getDisplayMedia/i.test(m) ? "This browser can’t share the screen. Use Chrome or Edge on a computer." : m,
        });
      else toast.error("Couldn’t reach your microphone or camera", { description: m });
    }
  }

  const btn = (active: boolean, danger = false) =>
    cn("relative grid size-12 place-items-center rounded-2xl transition-colors [&_svg]:size-5", danger ? "bg-destructive hover:bg-destructive/90" : active ? "bg-white text-stage" : "bg-white/10 hover:bg-white/20");

  if (state === ConnectionState.Connecting)
    return (
      <div className="grid flex-1 place-items-center text-white/70">
        <span className="flex items-center gap-2">
          <Loader2 className="size-5 animate-spin" /> Joining {title}…
        </span>
      </div>
    );


  return (
    <>
      <header className="flex items-center gap-3 px-3 py-2.5 sm:px-5">
        <Link href="/" className="hidden sm:block">
          <Logo withText={false} className="text-white" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-sm font-bold sm:text-base">{title}</h1>
          <div className="flex items-center gap-1.5 text-xs text-white/55">
            <span className={cn("size-2 rounded-full", state === ConnectionState.Connected ? "bg-success" : "bg-warning")} />
            {state === ConnectionState.Reconnecting ? "Reconnecting…" : `${participants.length} in the room`}
          </div>
        </div>
        <button onClick={() => setSaver((s) => !s)} className={cn("flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs", saver ? "bg-accent/20 text-accent" : "bg-white/10")}>
          <WifiLow className="size-3.5" /> Data saver {saver ? "on" : "off"}
        </button>
        {noiseFilterSupported() && (
          <button onClick={() => callPrefs.set({ noise: !callPrefs.prefs.noise })} aria-pressed={callPrefs.prefs.noise} className={cn("hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs sm:flex", callPrefs.prefs.noise ? "bg-accent/20 text-accent" : "bg-white/10")}>
            <AudioLines className="size-3.5" /> Noise filter {callPrefs.prefs.noise ? "on" : "off"}
          </button>
        )}
        <button onClick={() => shareLink(title)} className="flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-bold text-[#1c1b17]">
          <Share2 className="size-3.5" /> Share link
        </button>
      </header>

      <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3 sm:px-5">
        <div className="relative min-w-0 flex-1">
          <CallLayout tracks={tracks} hands={hands} saver={saver} onShowPeople={() => setPanel("people")} prefs={callPrefs.prefs} />
          <NotesRelay />
          <Copilot open={copilot} onClose={() => setCopilot(false)} roomName={roomName} sharing={isScreenShareEnabled} />
          {participants.length === 1 && (
            <div className="absolute inset-x-0 top-4 mx-auto flex w-fit items-center gap-3 rounded-full bg-black/50 py-1.5 pr-1.5 pl-4 text-sm text-white/85 backdrop-blur">
              You’re the first one here
              <button onClick={() => shareLink(title)} className="flex items-center gap-1.5 rounded-full bg-accent px-3 py-1.5 text-xs font-bold text-[#1c1b17]">
                <Share2 className="size-3.5" /> Share link
              </button>
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            <AnimatePresence>
              {floaters.map((f) => (
                <motion.span
                  key={f.id}
                  initial={{ y: 0, opacity: 0, scale: 0.6 }}
                  animate={{ y: -320, opacity: [0, 1, 1, 0], scale: [0.6, 1.2, 1, 1] }}
                  transition={{ duration: 2.5, ease: "easeOut" }}
                  className="absolute bottom-4 text-4xl"
                  style={{ left: `${f.x}%` }}
                >
                  {f.emoji}
                </motion.span>
              ))}
            </AnimatePresence>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {panel && (
            <motion.aside
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 30 }}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
              className="fixed inset-x-0 bottom-0 z-30 flex h-[70dvh] flex-col rounded-t-3xl bg-card text-card-foreground lg:static lg:h-auto lg:w-[360px] lg:rounded-3xl"
            >
              <div className="flex items-center gap-2 border-b p-3">
                <span className="font-bold">{panel === "chat" ? "Chat" : panel === "qa" ? `Q&A · ${questions.length}` : panel === "poll" ? "Poll" : panel === "music" ? "Music" : `People · ${participants.length}`}</span>
                <button onClick={() => setPanel(null)} aria-label="Close panel" className="ml-auto grid size-8 place-items-center rounded-full hover:bg-muted">
                  <X className="size-4" />
                </button>
              </div>
              {panel === "music" ? (
                <MusicPanel music={music} />
              ) : panel === "qa" ? (
                <>
                  <div className="flex-1 space-y-2 overflow-y-auto p-3">
                    {questions.length === 0 && <p className="text-sm text-muted-foreground">No questions yet. Ask the first one.</p>}
                    {[...questions]
                      .sort((a, b) => b.voters.length - a.voters.length)
                      .map((q) => {
                        const mine = q.voters.includes(me);
                        return (
                          <motion.div layout key={q.id} className="flex gap-3 rounded-2xl border p-3">
                            <button
                              onClick={() => broadcastQa({ kind: "vote", id: q.id, voter: me })}
                              aria-pressed={mine}
                              aria-label="Upvote"
                              className={cn("flex w-11 shrink-0 flex-col items-center rounded-xl border py-1 text-xs font-bold", mine && "border-foreground bg-accent text-[#1c1b17]")}
                            >
                              <ArrowBigUp className="size-4" />
                              {q.voters.length}
                            </button>
                            <div className="min-w-0">
                              <p className="text-sm break-words">{q.text}</p>
                              <p className="mt-1 text-xs text-muted-foreground">{q.by}</p>
                            </div>
                          </motion.div>
                        );
                      })}
                  </div>
                  <form
                    className="flex gap-2 border-t p-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!qDraft.trim()) return;
                      broadcastQa({ kind: "ask", id: crypto.randomUUID(), text: qDraft.trim().slice(0, 300), by: localParticipant.name || "Guest" });
                      setQDraft("");
                    }}
                  >
                    <input value={qDraft} onChange={(e) => setQDraft(e.target.value)} placeholder="Ask a question" aria-label="Question" className="min-w-0 flex-1 rounded-full border bg-background px-4 py-2 text-base outline-none focus:border-foreground md:text-sm" />
                    <button type="submit" className="rounded-full bg-foreground px-4 text-sm font-bold text-background">
                      Ask
                    </button>
                  </form>
                </>
              ) : panel === "poll" ? (
                <div className="flex-1 overflow-y-auto p-3">
                  {poll ? (
                    (() => {
                      const total = Object.keys(poll.votes).length;
                      const myVote = poll.votes[me];
                      return (
                        <div className="space-y-3">
                          <p className="font-bold">{poll.question}</p>
                          {poll.options.map((o, i) => {
                            const n = Object.values(poll.votes).filter((v) => v === i).length;
                            const pct = total ? Math.round((n / total) * 100) : 0;
                            const showResults = myVote !== undefined || poll.closed;
                            return (
                              <button
                                key={i}
                                disabled={poll.closed}
                                onClick={() => broadcastPoll({ kind: "vote", id: poll.id, voter: me, option: i })}
                                className={cn("relative w-full overflow-hidden rounded-xl border p-3 text-left text-sm", myVote === i && "border-foreground")}
                              >
                                {showResults && <motion.span initial={{ width: 0 }} animate={{ width: `${pct}%` }} className="absolute inset-y-0 left-0 bg-accent/50" />}
                                <span className="relative flex justify-between gap-2">
                                  <span>{o}</span>
                                  {showResults && <span className="font-bold tabular-nums">{pct}%</span>}
                                </span>
                              </button>
                            );
                          })}
                          <p className="text-xs text-muted-foreground">
                            {total} vote{total === 1 ? "" : "s"} · {poll.closed ? "closed" : "live"}
                          </p>
                          <div className="flex gap-2">
                            {!poll.closed && (
                              <button onClick={() => broadcastPoll({ kind: "close", id: poll.id })} className="rounded-full border px-4 py-2 text-sm font-bold">
                                Close poll
                              </button>
                            )}
                            <button onClick={() => setPoll(null)} className="rounded-full border px-4 py-2 text-sm font-bold">
                              New poll
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <form
                      className="space-y-2"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const options = pollDraft.options.map((o) => o.trim()).filter(Boolean);
                        if (!pollDraft.question.trim() || options.length < 2) return void toast.error("Add a question and at least two options");
                        broadcastPoll({ kind: "open", id: crypto.randomUUID(), question: pollDraft.question.trim(), options });
                        setPollDraft({ question: "", options: ["", ""] });
                      }}
                    >
                      <p className="text-sm font-bold">Start a poll</p>
                      <input value={pollDraft.question} onChange={(e) => setPollDraft((d) => ({ ...d, question: e.target.value }))} placeholder="Question" aria-label="Poll question" className="w-full rounded-xl border bg-background px-3 py-2 text-base md:text-sm" />
                      {pollDraft.options.map((o, i) => (
                        <div key={i} className="flex gap-2">
                          <input
                            value={o}
                            onChange={(e) => setPollDraft((d) => ({ ...d, options: d.options.map((x, j) => (j === i ? e.target.value : x)) }))}
                            placeholder={`Option ${i + 1}`}
                            aria-label={`Option ${i + 1}`}
                            className="min-w-0 flex-1 rounded-xl border bg-background px-3 py-2 text-base md:text-sm"
                          />
                          {pollDraft.options.length > 2 && (
                            <button type="button" aria-label="Remove option" onClick={() => setPollDraft((d) => ({ ...d, options: d.options.filter((_, j) => j !== i) }))} className="grid size-9 place-items-center rounded-xl border">
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </div>
                      ))}
                      {pollDraft.options.length < 6 && (
                        <button type="button" onClick={() => setPollDraft((d) => ({ ...d, options: [...d.options, ""] }))} className="flex items-center gap-1 text-sm font-bold">
                          <Plus className="size-4" /> Add option
                        </button>
                      )}
                      <button type="submit" className="w-full rounded-full bg-foreground py-2.5 text-sm font-bold text-background">
                        Launch poll
                      </button>
                    </form>
                  )}
                </div>
              ) : panel === "chat" ? (
                <>
                  <div className="flex-1 space-y-3 overflow-y-auto p-3">
                    {chatMessages.length === 0 && <p className="text-sm text-muted-foreground">No messages yet. Say hi 👋🏾</p>}
                    {chatMessages.map((m) => (
                      <div key={m.id ?? m.timestamp} className="text-sm">
                        <span className="font-bold">{m.from?.isLocal ? "You" : m.from?.name || "Guest"}</span>{" "}
                        <span className="text-xs text-muted-foreground">{new Date(m.timestamp).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true })}</span>
                        <p className="break-words">{m.message}</p>
                      </div>
                    ))}
                  </div>
                  <form
                    className="flex gap-2 border-t p-3"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!draft.trim()) return;
                      await sendChat(draft.trim());
                      setDraft("");
                    }}
                  >
                    <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Message everyone" aria-label="Chat message" className="min-w-0 flex-1 rounded-full border bg-background px-4 py-2 text-base outline-none focus:border-foreground md:text-sm" />
                    <button type="submit" aria-label="Send" className="grid size-10 place-items-center rounded-full bg-foreground text-background">
                      <Send className="size-4" />
                    </button>
                  </form>
                </>
              ) : (
                <PeopleList room={roomName} participants={participants} hands={hands} />
              )}
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      <footer className="border-t border-white/5 px-3 pt-2 pb-[max(env(safe-area-inset-bottom),12px)] sm:px-5">
        <NowPlayingBar music={music} onOpen={() => setPanel("music")} />
        <div className="flex items-center justify-center gap-2">
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => toggle("mic")} aria-label={isMicrophoneEnabled ? "Mute" : "Unmute"} className={btn(false, !isMicrophoneEnabled)}>
            {isMicrophoneEnabled ? <Mic /> : <MicOff />}
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => toggle("cam")} aria-label={isCameraEnabled ? "Turn camera off" : "Turn camera on"} className={btn(false, !isCameraEnabled)}>
            {isCameraEnabled ? <Video /> : <VideoOff />}
          </motion.button>
          <Popover>
            <PopoverTrigger asChild>
              <motion.button whileTap={{ scale: 0.9 }} aria-label="Reactions" className={btn(false)}>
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
                    sendReaction(encoder.encode(e), { reliable: false });
                  }}
                  className="grid size-10 place-items-center rounded-full text-2xl hover:bg-muted"
                  aria-label={`React ${e}`}
                >
                  {e}
                </motion.button>
              ))}
            </PopoverContent>
          </Popover>
          <motion.button
            whileTap={{ scale: 0.9 }}
            aria-label={myHand ? "Lower hand" : "Raise hand"}
            aria-pressed={myHand}
            onClick={() => {
              setHands((h) => ({ ...h, [me]: !myHand }));
              sendHand(encoder.encode(JSON.stringify({ up: !myHand })), { reliable: true });
            }}
            className={btn(myHand)}
          >
            <Hand />
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => toggle("screen")} aria-label="Share screen" aria-pressed={isScreenShareEnabled} className={cn(btn(isScreenShareEnabled), "max-sm:hidden", !canShare && "hidden")}>
            <MonitorUp />
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setPanel(panel === "chat" ? null : "chat")} aria-label="Chat" className={btn(panel === "chat")}>
            <MessageSquare />
            {unread > 0 && <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-accent text-[10px] font-bold text-stage">{unread}</span>}
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setPanel(panel === "qa" ? null : "qa")} aria-label="Q&A" className={cn(btn(panel === "qa"), "max-sm:hidden")}>
            <MessageCircleQuestion />
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setPanel(panel === "poll" ? null : "poll")} aria-label="Polls" className={cn(btn(panel === "poll"), "max-sm:hidden")}>
            <ChartColumn />
            {poll && !poll.closed && <span className="absolute -top-1 -right-1 size-3 rounded-full bg-accent" />}
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setCopilot((c) => !c)} aria-label="Your private assistant" aria-pressed={copilot} title="Your private assistant (only you can see it)" className={cn(btn(copilot), "max-sm:hidden")}>
            <Sparkles />
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setPanel(panel === "music" ? null : "music")} aria-label="Music" className={btn(panel === "music")}>
            <Music2 />
            {music.nowPlaying?.playing && <span className="absolute -top-1 -right-1 size-3 animate-pulse rounded-full bg-accent" />}
          </motion.button>
          <Popover open={layoutOpen} onOpenChange={setLayoutOpen}>
            <PopoverTrigger asChild>
              <motion.button whileTap={{ scale: 0.9 }} aria-label="Layout and colours" className={cn(btn(layoutOpen), "max-sm:hidden")}>
                <LayoutGrid />
              </motion.button>
            </PopoverTrigger>
            <PopoverContent side="top" align="center" sideOffset={12} className="w-[420px] rounded-[22px] border-0 bg-[#fdf6e7] p-4 shadow-2xl">
              <LayoutPanel prefs={callPrefs.prefs} set={callPrefs.set} saveDefault={callPrefs.saveDefault} />
            </PopoverContent>
          </Popover>
          {/* Phones: Share screen, Q&A and Polls live in “More” to save space. */}
          <Popover open={moreOpen} onOpenChange={setMoreOpen}>
            <PopoverTrigger asChild>
              <motion.button whileTap={{ scale: 0.9 }} aria-label="More" className={cn(btn(moreOpen || isScreenShareEnabled || panel === "qa" || panel === "poll"), "sm:hidden")}>
                <MoreHorizontal />
                {poll && !poll.closed && <span className="absolute -top-1 -right-1 size-3 rounded-full bg-accent" />}
              </motion.button>
            </PopoverTrigger>
            <PopoverContent side="top" align="end" className="w-60 rounded-2xl border-white/10 bg-stage-tile p-1.5 text-white">
              {canShare ? (
                <button onClick={() => (setMoreOpen(false), toggle("screen"))} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-white/10">
                  <MonitorUp className="size-5" /> {isScreenShareEnabled ? "Stop sharing screen" : "Share screen"}
                </button>
              ) : (
                <p className="flex items-start gap-3 rounded-xl px-3 py-3 text-xs text-white/60">
                  <MonitorUp className="size-5 shrink-0 opacity-50" /> Phones can’t share their screen from a browser (iPhone and Android block it). Join from a computer to share your screen.
                </p>
              )}
              <button onClick={() => (setMoreOpen(false), setCopilot(true))} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-white/10">
                <Sparkles className="size-5" /> Private assistant <span className="ml-auto rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-extrabold">Only you</span>
              </button>
              <button onClick={() => (setMoreOpen(false), setLayoutSheet(true))} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-white/10">
                <LayoutGrid className="size-5" /> Layout &amp; colours
              </button>
              <button onClick={() => (setMoreOpen(false), setPanel("qa"))} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-white/10">
                <MessageCircleQuestion className="size-5" /> Q&amp;A
              </button>
              <button onClick={() => (setMoreOpen(false), setPanel("poll"))} className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold hover:bg-white/10">
                <ChartColumn className="size-5" /> Polls {poll && !poll.closed && <span className="ml-auto size-2 rounded-full bg-accent" />}
              </button>
            </PopoverContent>
          </Popover>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setPanel(panel === "people" ? null : "people")} aria-label="People" className={btn(panel === "people")}>
            <Users />
          </motion.button>
          <AnimatePresence>
            {layoutSheet && (
              <motion.div key="layout-sheet" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end bg-black/50 sm:hidden" onClick={() => setLayoutSheet(false)}>
                <motion.div
                  role="dialog"
                  aria-label="Layout and colours"
                  initial={{ y: "100%" }}
                  animate={{ y: 0 }}
                  exit={{ y: "100%" }}
                  transition={{ type: "spring", stiffness: 380, damping: 36 }}
                  drag="y"
                  dragConstraints={{ top: 0, bottom: 0 }}
                  dragElastic={{ top: 0, bottom: 0.6 }}
                  onDragEnd={(_, i) => i.offset.y > 100 && setLayoutSheet(false)}
                  onClick={(e) => e.stopPropagation()}
                  className="max-h-[85dvh] w-full overflow-y-auto rounded-t-[28px] bg-[#fdf6e7] p-4 pb-[max(env(safe-area-inset-bottom),16px)]"
                >
                  <span className="mx-auto mb-3 block h-1 w-10 rounded-full bg-[#d8cfb5]" />
                  <LayoutPanel prefs={callPrefs.prefs} set={callPrefs.set} saveDefault={callPrefs.saveDefault} phone />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
          <Link href="/" aria-label="Leave" className="grid h-12 w-14 place-items-center rounded-2xl bg-destructive hover:bg-destructive/90 [&_svg]:size-5">
            <PhoneOff />
          </Link>
        </div>
        <p className="mt-1 text-center text-[11px] text-white/40">Room {roomName}</p>
      </footer>
    </>
  );
}

/* ---------------------------------- Layout ---------------------------------- */

const ordinal = (n: number) => `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;

function useIsPhone() {
  const [phone, setPhone] = React.useState(false);
  React.useEffect(() => {
    const m = window.matchMedia("(max-width: 639px)");
    const on = () => setPhone(m.matches);
    on();
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return phone;
}

/**
 * The call's video area. Changes by itself with the number of people:
 * desktop gallery (up to 16), desktop speaker view (17+ or someone presenting),
 * phone pages of 6 with your own face in a floating window you can drag.
 */
export function CallLayout({ tracks, hands, saver, onShowPeople, prefs = DEFAULT_CALL_PREFS }: { tracks: TrackReferenceOrPlaceholder[]; hands: Record<string, boolean>; saver: boolean; onShowPeople: () => void; prefs?: CallPrefs }) {
  const phone = useIsPhone();
  const speaking = useSpeakingParticipants();

  // Remember who spoke last and when each hand went up (for ordering).
  const lastSpoke = React.useRef(new Map<string, number>());
  speaking.forEach((p) => lastSpoke.current.set(p.identity, Date.now()));
  const handAt = React.useRef(new Map<string, number>());
  const handSeq = React.useRef(0);
  Object.entries(hands).forEach(([id, up]) => {
    if (up && !handAt.current.has(id)) handAt.current.set(id, ++handSeq.current);
    if (!up) handAt.current.delete(id);
  });
  const handOrder = (id: string) => {
    const t = handAt.current.get(id);
    if (!t) return undefined;
    return [...handAt.current.values()].filter((x) => x <= t).length;
  };

  const key = (t: TrackReferenceOrPlaceholder) => `${t.participant.identity}-${t.source}`;
  const screen = tracks.find((t) => t.source === Track.Source.ScreenShare);
  const cams = tracks.filter((t) => t.source === Track.Source.Camera);
  const meTrack = cams.find((t) => t.participant.isLocal);
  const me = prefs.selfView ? meTrack : undefined;
  const hasVideo = (t: TrackReferenceOrPlaceholder) => isTrackReference(t) && !t.publication.isMuted;
  const others = cams.filter((t) => !t.participant.isLocal && (!prefs.hideNoVideo || hasVideo(t) || t.participant.isSpeaking));
  const tile = (t: TrackReferenceOrPlaceholder, extra?: { className?: string; compact?: boolean }) => (
    <Tile key={key(t)} trackRef={t} raised={!!hands[t.participant.identity]} handOrder={handOrder(t.participant.identity)} saver={saver} mirror={prefs.mirror} {...extra} />
  );

  /* ----- phone ----- */
  if (phone) {
    const list = screen ? [screen, ...others] : others;
    if (list.length === 0) return <div className="h-full">{(me ?? meTrack) && tile((me ?? meTrack)!)}</div>;
    if (prefs.layout === "speaker" || prefs.layout === "focus") {
      const byTalk = [...others].sort((a, b) => (lastSpoke.current.get(b.participant.identity) ?? 0) - (lastSpoke.current.get(a.participant.identity) ?? 0));
      const main = screen ?? byTalk[0];
      const strip = prefs.layout === "speaker" ? [...byTalk.filter((t) => t !== main), ...(me ? [me] : [])] : [];
      return (
        <div className="flex h-full flex-col gap-2">
          <motion.div key={main ? key(main) : "none"} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="min-h-0 flex-1">
            {main && tile(main)}
          </motion.div>
          {strip.length > 0 && (
            <div className="flex h-28 shrink-0 gap-2 overflow-x-auto scrollbar-none">
              {strip.map((t) => (
                <div key={key(t)} className="h-full w-24 shrink-0">
                  {tile(t, { compact: true })}
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }
    return <PhoneLayout pages={chunk(list, 6)} me={me} tile={tile} />;
  }

  /* ----- desktop ----- */
  const effective = prefs.layout === "auto" ? (screen || cams.length > prefs.tiles ? "speaker" : "gallery") : prefs.layout;
  if (effective === "gallery") {
    const all = [...(screen ? [screen] : []), ...others, ...(me ? [me] : [])];
    const n = all.length;
    const shown = all.slice(0, prefs.tiles);
    const k = shown.length;
    const cols = k <= 1 ? 1 : k <= 4 ? 2 : k <= 9 ? 3 : 4;
    const rows = Math.ceil(shown.length / cols);
    return (
      <div className="relative h-full">
        <motion.div layout className="grid h-full gap-2 sm:gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
          <AnimatePresence>
            {shown.map((t) => (
              <motion.div key={key(t)} layout initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} transition={{ type: "spring", stiffness: 300, damping: 30 }} className="min-h-0">
                {tile(t)}
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
        {n > prefs.tiles && (
          <button onClick={onShowPeople} className="absolute right-3 bottom-3 rounded-full bg-black/60 px-3 py-1.5 text-xs font-bold backdrop-blur">
            +{n - prefs.tiles} more
          </button>
        )}
      </div>
    );
  }

  // Speaker view: whoever is presenting or talking fills the screen.
  const byRecent = [...others].sort((a, b) => (lastSpoke.current.get(b.participant.identity) ?? 0) - (lastSpoke.current.get(a.participant.identity) ?? 0));
  const main = screen ?? byRecent[0] ?? me ?? meTrack;
  if (effective === "focus")
    return (
      <AnimatePresence mode="popLayout">
        <motion.div key={main ? key(main) : "none"} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="h-full">
          {main && tile(main)}
        </motion.div>
      </AnimatePresence>
    );
  const rest = cams.filter((t) => t !== main);
  const raised = rest.filter((t) => hands[t.participant.identity]).sort((a, b) => (handOrder(a.participant.identity) ?? 99) - (handOrder(b.participant.identity) ?? 99));
  const side = Array.from(new Set([...raised, ...byRecent.filter((t) => t !== main), ...(me && me !== main ? [me] : [])])).slice(0, 4);
  const hidden = cams.length - side.length - (main && main.source === Track.Source.Camera ? 1 : 0);
  return (
    <div className="relative grid h-full grid-cols-[minmax(0,1fr)_200px] gap-3 lg:grid-cols-[minmax(0,1fr)_240px]">
      <AnimatePresence mode="popLayout">
        <motion.div key={main ? key(main) : "none"} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="min-h-0">
          {main && tile(main)}
        </motion.div>
      </AnimatePresence>
      <div className="grid min-h-0 gap-2" style={{ gridTemplateRows: `repeat(${side.length + (hidden > 0 ? 1 : 0)}, minmax(0, 1fr))` }}>
        {side.map((t) => (
          <motion.div key={key(t)} layout className="min-h-0">
            {tile(t, { compact: true })}
          </motion.div>
        ))}
        {hidden > 0 && (
          <button onClick={onShowPeople} className="grid min-h-0 place-items-center rounded-2xl bg-white/5 text-sm font-bold hover:bg-white/10">
            +{hidden} more
            <span className="block text-xs font-normal text-white/50">See everyone</span>
          </button>
        )}
      </div>
    </div>
  );
}

function chunk<T>(list: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function PhoneLayout({ pages, me, tile }: { pages: TrackReferenceOrPlaceholder[][]; me?: TrackReferenceOrPlaceholder; tile: (t: TrackReferenceOrPlaceholder, extra?: { className?: string; compact?: boolean }) => React.ReactNode }) {
  const box = React.useRef<HTMLDivElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const [page, setPage] = React.useState(0);
  return (
    <div ref={box} className="relative flex h-full flex-col gap-2">
      <div
        ref={scroller}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto scrollbar-none"
      >
        {pages.map((p, i) => {
          const one = p.length === 1;
          return (
            <div key={i} className={cn("grid h-full w-full shrink-0 snap-center gap-1.5", one ? "grid-cols-1" : "grid-cols-2")} style={{ gridTemplateRows: `repeat(${one ? 1 : Math.min(3, Math.ceil(p.length / 2))}, minmax(0, 1fr))` }}>
              {p.map((t) => (
                <div key={`${t.participant.identity}-${t.source}`} className={cn("min-h-0", t.source === Track.Source.ScreenShare && !one && "col-span-2")}>
                  {tile(t, { compact: !one })}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {pages.length > 1 && (
        <div className="flex justify-center gap-1.5" aria-label={`Page ${page + 1} of ${pages.length}`}>
          {pages.map((_, i) => (
            <button
              key={i}
              aria-label={`Page ${i + 1}`}
              onClick={() => scroller.current?.scrollTo({ left: i * (scroller.current?.clientWidth ?? 0), behavior: "smooth" })}
              className={cn("h-1.5 rounded-full transition-all", i === page ? "w-5 bg-accent" : "w-1.5 bg-white/30")}
            />
          ))}
        </div>
      )}
      {me && (
        <motion.div
          drag
          dragConstraints={box}
          dragMomentum={false}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute right-2 bottom-8 z-10 h-36 w-24 cursor-grab touch-none overflow-hidden rounded-2xl shadow-xl ring-2 ring-white/40 active:cursor-grabbing"
          aria-label="You (drag to move)"
        >
          {tile(me, { compact: true })}
        </motion.div>
      )}
    </div>
  );
}

/** People panel. Hosts and co-hosts get tools: mute, remove, mute everyone; the host can also make co-hosts. */
function PeopleList({ room, participants, hands }: { room: string; participants: Participant[]; hands: Record<string, boolean> }) {
  useRoleTick();
  const { localParticipant } = useLocalParticipant();
  const me = roleOf(localParticipant);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const run = async (action: "cohost" | "uncohost" | "mute" | "muteAll" | "remove", p?: Participant) => {
    if (action === "remove" && p && !confirm(`Remove ${p.name || "this person"} from the call?`)) return;
    setBusy(true);
    try {
      const r = await manage(room, action, p?.identity);
      const name = p?.name || "They";
      toast.success(
        action === "muteAll" ? `Muted ${r.muted ?? 0} ${r.muted === 1 ? "person" : "people"}` : action === "cohost" ? `${name} is now a co-host` : action === "uncohost" ? `${name} is no longer a co-host` : action === "mute" ? `${name} is muted` : `${name} was removed`
      );
      setOpenId(null);
    } catch (e) {
      toast.error("Couldn’t do that", { description: (e as Error).message });
    }
    setBusy(false);
  };
  const order = (p: Participant) => (roleOf(p) === "host" ? 0 : roleOf(p) === "cohost" ? 1 : hands[p.identity] ? 2 : 3);
  const sorted = [...participants].sort((a, b) => order(a) - order(b));
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {me && (
        <button disabled={busy} onClick={() => run("muteAll")} className="mx-2 mt-2 flex items-center justify-center gap-2 rounded-xl bg-accent py-2.5 text-sm font-extrabold text-[#1c1b17] disabled:opacity-50">
          <MicOff className="size-4" /> Mute everyone
        </button>
      )}
      <ul className="flex-1 overflow-y-auto p-2">
        {sorted.map((p) => {
          const r = roleOf(p);
          const canAct = !!me && !p.isLocal && !(r === "host" && me !== "host");
          const open = openId === p.identity;
          return (
            <li key={p.identity} className="rounded-xl">
              <div className="flex items-center gap-3 px-2 py-2">
                <span className="grid size-9 place-items-center rounded-full bg-accent text-xs font-extrabold text-[#1c1b17]">{initials(p.name || p.identity)}</span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="truncate">{p.name || p.identity}</span>
                  {p.isLocal && " (you)"}
                  {r && <span className="ml-1.5 rounded-full bg-accent px-1.5 py-px text-[10px] font-extrabold text-[#1c1b17]">{r === "host" ? "Host" : "Co-host"}</span>}
                </span>
                {hands[p.identity] && <span>✋</span>}
                {p.isMicrophoneEnabled ? <Mic className="size-4 text-muted-foreground" /> : <MicOff className="size-4 text-destructive" />}
                {canAct && (
                  <button onClick={() => setOpenId(open ? null : p.identity)} aria-label={`Options for ${p.name || "this person"}`} className="grid size-8 place-items-center rounded-full hover:bg-muted">
                    <MoreHorizontal className="size-4" />
                  </button>
                )}
              </div>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="mx-2 mb-2 grid gap-1 rounded-xl bg-muted/60 p-1.5 text-sm font-semibold">
                      {me === "host" && r !== "host" && (
                        <button disabled={busy} onClick={() => run(r === "cohost" ? "uncohost" : "cohost", p)} className="rounded-lg px-3 py-2 text-left hover:bg-background">
                          {r === "cohost" ? "Remove co-host" : "⭐ Make co-host"}
                        </button>
                      )}
                      {p.isMicrophoneEnabled && <button disabled={busy} onClick={() => run("mute", p)} className="rounded-lg px-3 py-2 text-left hover:bg-background">🔇 Mute</button>}
                      <button disabled={busy} onClick={() => run("remove", p)} className="rounded-lg px-3 py-2 text-left text-destructive hover:bg-background">Remove from call</button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
