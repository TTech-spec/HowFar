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
import { endCall, minimiseCall, restoreCall } from "@/lib/call-store";
import { useRouter, usePathname } from "next/navigation";
import { AddPeopleSheet } from "@/components/room/add-people";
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
import { ConnectionQuality, ConnectionState, RoomEvent, Track, type LocalAudioTrack, type LocalVideoTrack, type Participant, type RemoteTrackPublication } from "livekit-client";
import { NoiseFilter, noiseFilterSupported } from "@/lib/noise-filter";
import { Copilot, NotesRelay, canTakeNotes } from "@/components/room/copilot";
import { BellRing, ChevronDown, Phone, NotebookPen, LayoutGrid, MoreHorizontal, Share2, Music2, ArrowBigUp, ChartColumn, Copy, Hand, Loader2, MessageCircleQuestion, MessageSquare, Mic, MicOff, MonitorUp, PhoneOff, Plus, Send, SmilePlus, Trash2, Users, Video, VideoOff, WifiLow, X, AudioLines, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { MusicPanel, NowPlayingBar, useRoomMusic } from "@/components/room/music";
import { cn, initials } from "@/lib/utils";
import { ZIcon } from "@/components/app/zora";
import { fbTell, updateMeeting, useZora } from "@/lib/zora";
import { canRecord, clock as recClock, download, useCallRecorder } from "@/components/room/recorder";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { getSupabase } from "@/lib/supabase/client";
import { Circle, Maximize2, Minimize2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const reactionSet = ["🙏", "🙌", "❤️", "🔥", "👏", "😂"];
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function LiveRoom({ token, serverUrl, roomName, title, mic, cam, saver, isHost = false, minimised = false }: { token: string; serverUrl: string; roomName: string; title: string; mic: boolean; cam: boolean; saver: boolean; isHost?: boolean; minimised?: boolean }) {
  const wasConnected = React.useRef(false);
  const callPrefs = useCallPrefs();
  // In the room, the tab title is the meeting name.
  React.useEffect(() => {
    if (minimised) return;
    const before = document.title;
    document.title = title;
    return () => void (document.title = before);
  }, [title, minimised]);
  const [failed, setFailed] = React.useState<string | null>(null);
  if (failed)
    return (
      <div className="grid h-dvh place-items-center bg-stage p-6 text-center text-white">
        <div className="max-w-sm space-y-3">
          <div className="flex justify-center"><FriendlyFace size={56} /></div>
          <h1 className="text-2xl font-bold">Omo, we couldn’t connect you</h1>
          <p className="text-sm text-white/70">{failed}</p>
          <div className="flex justify-center gap-2 pt-2">
            <button onClick={() => window.location.reload()} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-[#1f1d2b]">
              Try again
            </button>
            <Link href="/" className="rounded-full bg-white/10 px-5 py-2.5 text-sm font-semibold">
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
        if (wasConnected.current) {
          endCall();
          window.location.href = isHost ? `/meetings/${roomName}?wrap=1` : "/dashboard";
        }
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
      className={minimised ? "contents" : "fixed inset-0 z-[60] flex h-dvh flex-col overflow-hidden bg-stage text-white transition-colors duration-500"}
      style={themeVars(callPrefs.prefs)}
      data-call-theme={callPrefs.prefs.theme}
    >
      <RoomAudioRenderer />
      {/* Some phones (mostly iPhone) block video/sound until the person taps once. */}
      {minimised && <MiniCallBar roomName={roomName} title={title} />}
      <div className={minimised ? "hidden" : "contents"}>
      <StartMediaButton label="Tap to start video and sound" className="fixed inset-x-0 bottom-28 z-50 mx-auto w-fit rounded-full bg-accent px-5 py-3 text-sm font-semibold text-[#1f1d2b] shadow-lg" />
      <StartAudio label="Tap to hear the call" className="fixed inset-x-0 bottom-40 z-50 mx-auto w-fit rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#1f1d2b] shadow-lg" />
      <HostGate room={roomName} initial={isHost} />
      <Stage roomName={roomName} title={title} initialSaver={saver} wantCam={cam} callPrefs={callPrefs} />
      </div>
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

const SOFT = ["#d9d6fb", "#fdd5c2", "#c9def7", "#cdebd9", "#f8d3e3", "#f6e3b8"];
function softColour(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return SOFT[h % SOFT.length];
}

function Tile({ trackRef, raised, saver, handOrder, className, compact, mirror = true }: { trackRef: TrackReferenceOrPlaceholder; raised: boolean; saver: boolean; handOrder?: number; className?: string; compact?: boolean; mirror?: boolean }) {
  const p = trackRef.participant;
  const name = p.name || p.identity;
  const isScreen = trackRef.source === Track.Source.ScreenShare;
  const showVideo = isTrackReference(trackRef) && !trackRef.publication.isMuted && (!saver || isScreen || p.isLocal);
  return (
    <div
      data-call-tile
      className={cn("relative size-full min-h-0 overflow-hidden rounded-[22px] bg-stage-tile shadow-[0_8px_24px_rgba(31,29,43,0.06)] ring-1 ring-white/70 backdrop-blur-[18px] transition-shadow duration-300", p.isSpeaking && "shadow-[0_0_0_2px_#5b5cf0] ring-0", className)}
    >
      {showVideo ? (
        <VideoTrack trackRef={trackRef} className={cn("size-full object-cover", isScreen && "object-contain", p.isLocal && !isScreen && mirror && "-scale-x-100")} />
      ) : (
        <div className={cn("grid size-full place-items-center", !compact && "min-h-24")}>
          <motion.span
            animate={p.isSpeaking ? { scale: [1, 1.06, 1] } : { scale: 1 }}
            transition={{ repeat: p.isSpeaking ? Infinity : 0, duration: 1 }}
            className={cn("grid place-items-center rounded-full font-medium text-[#1f1d2b]", compact ? "size-14 text-lg" : "size-[72px] text-[22px] sm:size-28 sm:text-[32px]")}
            style={{ background: softColour(name) }}
          >
            {initials(name)}
          </motion.span>
        </div>
      )}
      <span className="absolute bottom-3 left-3 flex h-[26px] items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-medium leading-none text-[#1f1d2b] shadow-[0_2px_8px_rgba(31,29,43,0.06)]">
        {!p.isMicrophoneEnabled && <MicOff className="size-3 text-[#67637b]" />}
        {isScreen ? `${name} is presenting` : p.isLocal ? "You" : name.split(" ")[0]}
        {!isScreen && roleOf(p) && <span>· {roleOf(p) === "host" ? "host" : "co-host"}</span>}
      </span>
      {raised && (
        <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute top-3 right-3 flex h-8 items-center gap-1 rounded-full bg-accent-tint px-2 text-xs font-semibold text-[#1f1d2b]">
          <Hand className="size-4 text-brand" />
          {handOrder && handOrder > 1 ? ordinal(handOrder) : ""}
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
  // Question catcher (Figma 4.4): a chat message that asks something is pulled into Questions for everyone.
  const caught = React.useRef(new Set<string>());
  const [panel, setPanel] = React.useState<"chat" | "people" | "qa" | "poll" | "music" | null>(null);
  const [copilot, setCopilot] = React.useState(false);
  // Zora keeps notes for the whole call (on by default) so the recap can be written when it ends.
  const [autoNotes, setAutoNotes] = React.useState(true);
  const [noteCount, setNoteCount] = React.useState(0);
  React.useEffect(() => {
    try {
      setAutoNotes(localStorage.getItem("hf-auto-notes") !== "0");
    } catch {}
  }, []);
  const toggleNotes = () => {
    const next = !autoNotes;
    setAutoNotes(next);
    try {
      localStorage.setItem("hf-auto-notes", next ? "1" : "0");
    } catch {}
    if (next)
      void canTakeNotes().then((ok) => !ok && toast("Zora can’t hear this device yet", { description: "Notes still come from people on a computer. After the call you can also type what happened and the recap is written from that.", id: "notes-deaf" }));
    toast(next ? "Zora is taking notes" : "Notes are off", { description: next ? "They stay on this device and are used to write the recap." : "Nothing more is written down in this call." });
  };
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
  const applyQa = React.useCallback((m: { kind: "ask"; id: string; text: string; by: string } | { kind: "vote"; id: string; voter: string } | { kind: "close"; id: string }) => {
    if (m.kind === "close") return setQuestions((qs) => qs.filter((q) => q.id !== m.id));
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
  };  React.useEffect(() => {
    for (const m of chatMessages) {
      const id = `chat-${m.id ?? m.timestamp}`;
      if (caught.current.has(id)) continue;
      caught.current.add(id);
      const text = (m.message ?? "").trim();
      if (!/\?\s*$/.test(text) || text.length < 6) continue;
      applyQa({ kind: "ask", id, text: text.slice(0, 300), by: m.from?.isLocal ? localParticipant.name || "You" : m.from?.name || "Guest" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatMessages]);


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
    if (wantNoise && !has) micTrack.setProcessor(new NoiseFilter()).catch((e: Error) => console.warn("[Zora] noise filter off:", e.message));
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
  const more = (fn: () => void) => {
    setMoreOpen(false);
    fn();
  };
  // The agenda comes from the meeting (people who can't read it just see the title).
  const zora = useZora();
  const meeting = zora.meetings.find((m) => m.room === roomName);
  const agenda = meeting?.agenda ?? [];
  const [topic, setTopicLocal] = React.useState(0);
  // The agenda position is shared: when the host moves on, everyone's bar moves.
  const { send: sendTopic } = useDataChannel("agenda", (msg) => {
    try {
      setTopicLocal(Number(JSON.parse(decoder.decode(msg.payload)).topic) || 0);
    } catch {}
  });
  const setTopic = (fn: (t: number) => number) =>
    setTopicLocal((t) => {
      const n = fn(t);
      sendTopic(encoder.encode(JSON.stringify({ topic: n })), { reliable: true }).catch(() => {});
      return n;
    });
  const [clock, setClock] = React.useState("");
  React.useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false }));
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, []);
  const [wrap, setWrap] = React.useState(false);
  const [ending, setEnding] = React.useState(false);
  // What the booking link allows in this call (chat, reactions, questions, polls, music, record by default).
  const [rules, setRules] = React.useState<Record<string, unknown>>({});
  React.useEffect(() => {
    let alive = true;
    getSupabase()?.rpc("room_settings", { p_room: roomName }).then(({ data }) => {
      if (alive && data && typeof data === "object") setRules(data as Record<string, unknown>);
    });
    return () => {
      alive = false;
    };
  }, [roomName]);
  const allow = (k: string) => rules[k] !== false;
  const amHost = roleOf(localParticipant) === "host";
  // Recording (host or co-host): made in this browser, saved when it stops. Everyone is told while it runs.
  const recorder = useCallRecorder(room, title);
  const [recBy, setRecBy] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const { send: sendRec } = useDataChannel("rec", (msg) => {
    try {
      const j = JSON.parse(decoder.decode(msg.payload)) as { on: boolean; by: string };
      setRecBy(j.on ? j.by : null);
      if (j.on) toast("This call is being recorded", { description: `${j.by} started recording.`, id: "rec-on" });
    } catch {}
  });
  const tellRec = React.useCallback((on: boolean) => sendRec(encoder.encode(JSON.stringify({ on, by: localParticipant.name || "The host" })), { reliable: true }).catch(() => {}), [sendRec, localParticipant.name]);
  // People who join later still need to know.
  React.useEffect(() => {
    if (!recorder.on) return;
    const id = setInterval(() => tellRec(true), 8000);
    return () => clearInterval(id);
  }, [recorder.on, tellRec]);
  async function startRecording() {
    if (!canRecord()) return void toast.error("This browser can’t record", { description: "Use Chrome, Edge or Firefox on a computer." });
    try {
      await recorder.start();
      tellRec(true);
      toast.success("Recording", { description: "Everyone on the call can see it’s being recorded." });
    } catch (e) {
      toast.error("Couldn’t start recording", { description: (e as Error).message });
    }
  }
  // The host is in: ring everyone invited (their phone shows it even with Zora closed).
  const rang = React.useRef(false);
  const ringEveryone = React.useCallback(
    async (manual = false) => {
      let data: unknown = 0;
      let error: { message: string } | null = null;
      if (isFirebaseConfigured) {
        const r = await fbTell({ ring: roomName });
        if (!r?.ok) error = { message: r?.reason === "not_host" ? "Only the host can ring everyone." : "Try again in a moment." };
        data = r?.rang ?? 0;
      } else {
        const supabase = getSupabase();
        if (!supabase) return;
        ({ data, error } = await supabase.rpc("ring_meeting", { p_room: roomName }));
      }
      if (error) return void (manual && toast.error("Couldn’t ring everyone", { description: error.message }));
      fetch("/api/push/flush", { method: "POST", keepalive: true }).catch(() => {});
      const n = Number(data ?? 0);
      if (manual) toast(n > 0 ? `Ringing ${n} ${n === 1 ? "person" : "people"}` : "No one to ring", { description: n > 0 ? "Their phone shows the call now." : "Everyone was rung in the last few minutes, or nobody invited has Zora yet." });
    },
    [roomName]
  );
  const [addOpen, setAddOpen] = React.useState(false);
  // Flow 4 steps 4, 5 and 14: People, Chat and Questions are screens, not sheets.
  const fullScreen = panel === "people" || panel === "chat" || panel === "qa";
  // Flow 4 step 8: a weak connection gets one quiet notice.
  const [weak, setWeak] = React.useState(false);
  React.useEffect(() => {
    const on = (q: ConnectionQuality, p: Participant) => p.isLocal && setWeak(q === ConnectionQuality.Poor || q === ConnectionQuality.Lost);
    room.on(RoomEvent.ConnectionQualityChanged, on);
    return () => void room.off(RoomEvent.ConnectionQualityChanged, on);
  }, [room]);
  // Flow 11: people added from inside the call show as dashed tiles until they arrive.
  const here = new Set(participants.map((p) => p.name));
  const told = zora.meeting_invites.filter((i) => i.room === roomName && i.status !== "declined" && !here.has(i.name));
  // Alone for 10 minutes: "Still waiting?", then the call ends 2 minutes later unless you stay.
  const [aloneSince, setAloneSince] = React.useState(() => Date.now());
  const [stillWaiting, setStillWaiting] = React.useState(false);
  const alone = participants.length === 1;
  React.useEffect(() => {
    if (!alone) return void (setStillWaiting(false), setAloneSince(Date.now()));
    const id = setInterval(() => {
      const gone = Date.now() - aloneSince;
      if (gone > 12 * 60e3) void endForEveryone();
      else if (gone > 10 * 60e3) setStillWaiting(true);
    }, 15e3);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alone, aloneSince]);
  const [copied, setCopied] = React.useState(false);
  async function copyLink() {
    const url = `${window.location.origin}/room/${roomName}`;
    if (navigator.share) return void navigator.share({ title, url }).catch(() => {});
    await navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  React.useEffect(() => {
    if (!amHost || rang.current || state !== ConnectionState.Connected) return;
    rang.current = true;
    void ringEveryone();
  }, [amHost, state, ringEveryone]);
  // "Record by default" on the booking link: the host's browser starts recording as soon as they're in.
  const autoRec = React.useRef(false);
  React.useEffect(() => {
    if (rules.recording !== true || !amHost || autoRec.current || state !== ConnectionState.Connected || recorder.on || !canRecord()) return;
    autoRec.current = true;
    const t = setTimeout(() => void startRecording(), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rules.recording, amHost, state]);
  /** Stop and keep the file: saved to your Zora account when possible, otherwise downloaded to this device. */
  async function stopRecording() {
    const rec = await recorder.stop();
    tellRec(false);
    if (!rec) return;
    setSaving(true);
    const name = `${title} ${new Date().toISOString().slice(0, 10)}`;
    const supabase = getSupabase();
    const owner = zora.me?.id;
    let saved = false;
    if (supabase && owner && meeting && meeting.host_id === owner) {
      const path = `${owner}/${roomName}-${Date.now()}.${rec.ext}`;
      const up = await supabase.storage.from("recordings").upload(path, rec.blob, { contentType: rec.blob.type, upsert: false });
      if (!up.error) {
        await updateMeeting(roomName, { recording_path: path, recording_secs: rec.secs }).catch(() => {});
        saved = true;
        toast.success("Recording saved", { description: "Watch it from the meeting’s page." });
      }
    }
    if (!saved) {
      download(rec, name);
      toast.success("Recording downloaded", { description: "It’s in this device’s downloads." });
    }
    setSaving(false);
  }

  async function endForEveryone() {
    setEnding(true);
    try {
      if (recorder.on) await stopRecording();
      if (meeting && meeting.host_id === zora.me?.id)
        await updateMeeting(roomName, { ended_at: new Date().toISOString(), started_at: meeting.started_at ?? new Date().toISOString(), agenda: agenda.map((a, i) => ({ ...a, state: i <= topic ? "covered" : "moved" })) }).catch(() => {});
      await Promise.all(remotes.map((p) => manage(roomName, "remove", p.identity).catch(() => {})));
    } finally {
      room.disconnect();
    }
  }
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

  const btn = (active: boolean, off = false) =>
    cn("relative grid size-[52px] shrink-0 place-items-center rounded-full text-[#1f1d2b] transition-colors [&_svg]:size-5", off ? "bg-[#eceaf5] text-[#67637b]" : active ? "bg-[#e6e6fe] text-[#4546d6]" : "bg-transparent hover:bg-[#eceaf5]/70");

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
      {/* Figma: the bar at the top shows where the agenda is, and the time. Hosts tap it to move to the next topic. */}
      <header className="grid grid-cols-[44px_1fr_44px] items-center gap-2 px-4 pt-3 pb-3 sm:px-5" data-call-top>
        <button onClick={() => { minimiseCall(); if (window.history.length > 1) window.history.back(); else window.location.assign("/dashboard"); }} aria-label="Minimise the call" className="glass grid size-11 place-items-center rounded-full text-[#1f1d2b]">
          <ChevronDown className="size-5" />
        </button>
        <button
          onClick={() => amHost && agenda.length > 1 && setTopic((t) => (t + 1) % agenda.length)}
          className="min-w-0 text-center"
          aria-label={amHost && agenda.length > 1 ? "Next topic" : undefined}
        >
          <span className="block truncate text-[19px] leading-6 font-bold tracking-[-0.3px] text-[#1f1d2b]">{title}</span>
          <span className="flex items-center justify-center gap-1.5 text-[13px] text-[#67637b] tabular-nums">
            {(recorder.on || recBy) && (
              <span className="flex items-center gap-1 rounded-full bg-[#e5484d] px-2 py-0.5 text-[11px] font-semibold text-white">
                <span className="size-1.5 animate-pulse rounded-full bg-white" /> {recorder.on ? recClock(recorder.secs) : "REC"}
              </span>
            )}
            {state === ConnectionState.Reconnecting ? "Reconnecting…" : `${clock} · ${participants.length} here`}
            {agenda.length > 0 && <span className="truncate">· {agenda[topic]?.title} · {topic + 1} of {agenda.length}</span>}
          </span>
        </button>
        <button onClick={() => setMoreOpen(true)} aria-label="More" className="glass relative grid size-11 place-items-center rounded-full text-[#1f1d2b]">
          <MoreHorizontal className="size-5" />
          {(unread > 0 || (poll && !poll.closed)) && <span className="absolute top-0 right-0 size-3 rounded-full bg-[#5b5cf0] ring-2 ring-white" />}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3 sm:px-5">
        <div data-call-stage className="relative flex min-w-0 flex-1 flex-col">
          <div className="relative min-h-0 flex-1"><CallLayout tracks={tracks} hands={hands} saver={saver} onShowPeople={() => setPanel("people")} prefs={callPrefs.prefs} /></div>
          <NotesRelay />
          <Copilot open={copilot} onClose={() => setCopilot(false)} roomName={roomName} sharing={isScreenShareEnabled} auto={autoNotes} onCount={setNoteCount} />
          {poll && !poll.closed && panel !== "poll" && (() => {
            // Flow 4 step 13: the poll sits in the room, so nobody leaves to vote.
            const total = Object.keys(poll.votes).length;
            const myVote = poll.votes[me];
            return (
              <div className="relative z-20 mx-auto mt-3 w-full max-w-[520px] shrink-0 rounded-[22px] bg-white/90 p-4 text-[#1f1d2b] shadow-[0_8px_24px_rgba(60,50,140,0.12)] backdrop-blur">
                <p className="text-[15px] font-semibold">{poll.question}</p>
                <div className="mt-2 grid gap-2">
                  {poll.options.map((o, i) => {
                    const n = Object.values(poll.votes).filter((v) => v === i).length;
                    const pct = total ? Math.round((n / total) * 100) : 0;
                    return (
                      <button key={i} onClick={() => broadcastPoll({ kind: "vote", id: poll.id, voter: me, option: i })} className={cn("relative h-10 overflow-hidden rounded-[12px] border px-3 text-left text-[15px]", myVote === i ? "border-[#5b5cf0]" : "border-[#eceaf2]")}>
                        {myVote !== undefined && <motion.span initial={{ width: 0 }} animate={{ width: `${pct}%` }} className="absolute inset-y-0 left-0 bg-[#eeeefe]" />}
                        <span className="relative flex justify-between"><span>{o}</span>{myVote !== undefined && <span className="tabular-nums text-[13px] text-[#6f6b80]">{pct}%</span>}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}
          {participants.length === 1 && told.length > 0 && told.length <= 6 && (
            <div className="absolute inset-x-0 bottom-20 z-10 mx-auto flex w-fit flex-wrap justify-center gap-2">
              {told.map((i) => (
                <div key={i.id} className="flex w-[92px] flex-col items-center gap-1.5 rounded-[18px] border border-dashed border-[#a29eb0] bg-white/40 px-2 py-3">
                  <span className="grid size-10 place-items-center rounded-full bg-[#eeeefe] text-[13px] font-semibold text-[#4546d6]">{initials(i.name)}</span>
                  <span className="w-full truncate text-center text-[13px] text-[#1f1d2b]">{i.name.split(" ")[0]}</span>
                  <span className="text-[11px] text-[#6f6b80]">{i.email ? "Ringing" : "Invited"}</span>
                </div>
              ))}
            </div>
          )}
          {weak && !stillWaiting && (
            <div className="absolute inset-x-4 top-4 z-20 mx-auto flex max-w-[420px] items-center gap-3 rounded-[22px] bg-white/85 px-4 py-3 text-[15px] text-[#1f1d2b] shadow-[0_8px_24px_rgba(60,50,140,0.07)]">
              <WifiLow className="size-[18px] text-[#6f6b80]" />
              {isCameraEnabled ? "Video paused to protect sound" : "Sound may break up"}
            </div>
          )}
          {stillWaiting && (
            <div className="absolute inset-x-4 top-4 z-20 mx-auto flex max-w-[420px] items-center gap-3 rounded-[22px] bg-[rgba(24,22,46,0.88)] px-4 py-3 text-white">
              <span className="flex-1 text-[15px]">Still waiting? This call ends in 2 minutes.</span>
              <button onClick={() => (setStillWaiting(false), setAloneSince(Date.now()))} className="h-9 rounded-full bg-white px-4 text-[15px] font-semibold text-[#1f1d2b]">Stay</button>
            </div>
          )}
          {participants.length === 1 && (
            <div className="absolute inset-x-0 bottom-4 z-10 mx-auto flex w-fit gap-2">
              <button onClick={() => setAddOpen(true)} className="glass flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-medium text-[#1f1d2b]">
                <Plus className="size-4" /> Add people
              </button>
              <button onClick={copyLink} className="glass flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-medium text-[#1f1d2b]">
                <Copy className="size-4" /> {copied ? "Copied" : "Copy link"}
              </button>
            </div>
          )}
          <AddPeopleSheet open={addOpen} onClose={() => setAddOpen(false)} room={roomName} onAdded={() => void ringEveryone()} />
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
              className={cn("call-panel fixed z-30 flex flex-col bg-background text-foreground lg:static lg:h-auto lg:w-[360px] lg:rounded-[28px]", fullScreen ? "inset-0 h-dvh pt-[env(safe-area-inset-top)]" : "inset-x-0 bottom-0 h-[72dvh] rounded-t-[34px]")}
            >
              {!fullScreen && <span className="mx-auto mt-3 block h-[5px] w-10 shrink-0 rounded-full bg-line-strong lg:hidden" />}
              {fullScreen ? (
                <div className="flex items-center gap-3 px-4 pt-3 pb-2">
                  <button onClick={() => setPanel(null)} aria-label="Back to the call" className="glass grid size-10 shrink-0 place-items-center rounded-full"><ChevronDown className="size-5 rotate-90" /></button>
                  <span className="flex-1 text-[17px] font-semibold">{panel === "people" ? `People · ${participants.length}` : panel === "chat" ? "Chat" : "Questions"}</span>
                  {panel === "people" && <button onClick={() => (setPanel(null), setAddOpen(true))} className="h-9 rounded-full bg-[#eeeefe] px-4 text-[15px] font-medium text-[#4546d6]">Invite</button>}
                </div>
              ) : (
              <div className="flex items-center gap-2 px-4 pt-3 pb-2">
                  <span className="flex-1 font-display text-[22px] font-bold tracking-[-0.4px]">{panel === "poll" ? "Poll" : "Music"}</span>
                <button onClick={() => setPanel(null)} aria-label="Close panel" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-surface">
                  <X className="size-5" />
                </button>
              </div>
              )}
              {panel === "music" ? (
                <MusicPanel music={music} />
              ) : panel === "qa" ? (
                <>
                  <div className="flex-1 overflow-y-auto px-4">
                    {questions.length === 0 ? <p className="py-2 text-sm text-ink-muted">No questions yet. Ask one here, or in the chat with a “?”.</p> : <p className="pt-1 pb-0.5 text-[13px] text-ink-muted">Questions from here and from the chat</p>}
                    {[...questions]
                      .sort((a, b) => b.voters.length - a.voters.length)
                      .map((q) => {
                        const mine = q.voters.includes(me);
                        return (
                          <motion.div layout key={q.id} className="flex gap-3 border-b border-line py-3">
                            <button
                              onClick={() => broadcastQa({ kind: "vote", id: q.id, voter: me })}
                              aria-pressed={mine}
                              aria-label="Upvote"
                              className={cn("flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-full bg-surface text-xs font-semibold", mine && "bg-ink text-background")}
                            >
                              <ArrowBigUp className="size-4" />
                              {q.voters.length}
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className="text-[15px] leading-snug break-words">{q.text}</p>
                              <div className="mt-2 flex items-center gap-2">
                                <span className="flex-1 truncate text-[13px] text-ink-muted">{q.by}</span>
                                {amHost && (
                                  <>
                                    <button onClick={() => broadcastQa({ kind: "close", id: q.id })} className="h-9 px-2 text-[13px] text-ink-muted">Dismiss</button>
                                    <button onClick={() => broadcastQa({ kind: "close", id: q.id })} className="h-9 rounded-full bg-ink px-3.5 text-[13px] font-semibold text-background">Answered</button>
                                  </>
                                )}
                              </div>
                            </div>
                          </motion.div>
                        );
                      })}
                  </div>
                  <form
                    className="flex gap-2 p-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!qDraft.trim()) return;
                      broadcastQa({ kind: "ask", id: crypto.randomUUID(), text: qDraft.trim().slice(0, 300), by: localParticipant.name || "Guest" });
                      setQDraft("");
                    }}
                  >
                    <input value={qDraft} onChange={(e) => setQDraft(e.target.value)} placeholder="Ask a question" aria-label="Question" className="h-12 min-w-0 flex-1 rounded-full bg-surface px-4 text-base outline-none md:text-sm" />
                    <button type="submit" className="h-12 rounded-full bg-ink px-5 text-sm font-semibold text-background">
                      Ask
                    </button>
                  </form>
                </>
              ) : panel === "poll" ? (
                <div className="flex-1 overflow-y-auto px-4 pt-2">
                  {poll ? (
                    (() => {
                      const total = Object.keys(poll.votes).length;
                      const myVote = poll.votes[me];
                      return (
                        <div className="space-y-3">
                          <p className="font-semibold">{poll.question}</p>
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
                                  {showResults && <span className="font-semibold tabular-nums">{pct}%</span>}
                                </span>
                              </button>
                            );
                          })}
                          <p className="text-xs text-ink-muted">
                            {total} vote{total === 1 ? "" : "s"} · {poll.closed ? "closed" : "live"}
                          </p>
                          <div className="flex gap-2">
                            {!poll.closed && (
                              <button onClick={() => broadcastPoll({ kind: "close", id: poll.id })} className="rounded-full border border-line-strong px-4 py-2 text-sm font-medium">
                                Close poll
                              </button>
                            )}
                            <button onClick={() => setPoll(null)} className="rounded-full border border-line-strong px-4 py-2 text-sm font-medium">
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
                      <p className="text-[13px] font-semibold text-ink-muted">Start a poll</p>
                      <input value={pollDraft.question} onChange={(e) => setPollDraft((d) => ({ ...d, question: e.target.value }))} placeholder="Question" aria-label="Poll question" className="w-full rounded-[14px] bg-surface px-3.5 py-2.5 text-base md:text-sm" />
                      {pollDraft.options.map((o, i) => (
                        <div key={i} className="flex gap-2">
                          <input
                            value={o}
                            onChange={(e) => setPollDraft((d) => ({ ...d, options: d.options.map((x, j) => (j === i ? e.target.value : x)) }))}
                            placeholder={`Option ${i + 1}`}
                            aria-label={`Option ${i + 1}`}
                            className="min-w-0 flex-1 rounded-[14px] bg-surface px-3.5 py-2.5 text-base md:text-sm"
                          />
                          {pollDraft.options.length > 2 && (
                            <button type="button" aria-label="Remove option" onClick={() => setPollDraft((d) => ({ ...d, options: d.options.filter((_, j) => j !== i) }))} className="grid size-9 place-items-center rounded-full border border-line-strong">
                              <Trash2 className="size-4" />
                            </button>
                          )}
                        </div>
                      ))}
                      {pollDraft.options.length < 6 && (
                        <button type="button" onClick={() => setPollDraft((d) => ({ ...d, options: [...d.options, ""] }))} className="flex items-center gap-1 text-sm font-semibold text-accent-text">
                          <Plus className="size-4" /> Add option
                        </button>
                      )}
                      <button type="submit" className="w-full rounded-full bg-brand py-3 text-sm font-semibold text-white">
                        Launch poll
                      </button>
                    </form>
                  )}
                </div>
              ) : panel === "chat" ? (
                <>
                  <div className="flex-1 space-y-3 overflow-y-auto px-4 pt-2">
                    {chatMessages.length === 0 && <p className="text-sm text-ink-muted">No messages yet. Say hi 👋🏾</p>}
                    {chatMessages.map((m) => (
                      <div key={m.id ?? m.timestamp} className="text-sm">
                        <span className="font-semibold">{m.from?.isLocal ? "You" : m.from?.name || "Guest"}</span>{" "}
                        <span className="text-xs text-ink-muted">{new Date(m.timestamp).toLocaleTimeString("en-NG", { hour: "numeric", minute: "2-digit", hour12: true })}</span>
                        <p className="break-words">{m.message}</p>
                      </div>
                    ))}
                  </div>
                  <form
                    className="flex gap-2 p-4"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!draft.trim()) return;
                      await sendChat(draft.trim());
                      setDraft("");
                    }}
                  >
                    <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Message everyone" aria-label="Chat message" className="h-12 min-w-0 flex-1 rounded-full bg-surface px-4 text-base outline-none md:text-sm" />
                    <button type="submit" aria-label="Send" className="grid size-12 place-items-center rounded-full bg-ink text-background">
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

      <footer data-call-bar className="px-4 pt-1 pb-[max(env(safe-area-inset-bottom),16px)] sm:px-5">
        <NowPlayingBar music={music} onOpen={() => setPanel("music")} />
        <AnimatePresence>
          {!isMicrophoneEnabled && (
            <motion.div initial={{ opacity: 0, y: 10, height: 0 }} animate={{ opacity: 1, y: 0, height: "auto" }} exit={{ opacity: 0, y: 10, height: 0 }} className="mx-auto max-w-md lg:max-w-lg">
              <div className="mb-2.5 flex h-[52px] items-center gap-3 rounded-[18px] bg-white pr-2 pl-4 text-[#1f1d2b] shadow-[0_4px_16px_rgba(31,29,43,0.06)]">
                <MicOff className="size-[18px]" />
                <span className="flex-1 text-[15px]">You’re muted</span>
                <button onClick={() => toggle("mic")} className="h-9 rounded-full bg-[#5b5cf0] px-4 text-[14px] font-semibold text-white">Unmute</button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="glass mx-auto flex max-w-md items-center gap-2 rounded-full p-1.5 lg:w-fit lg:max-w-none lg:gap-2.5">
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => toggle("mic")} aria-label={isMicrophoneEnabled ? "Mute" : "Unmute"} className={btn(false, !isMicrophoneEnabled)}>
            {isMicrophoneEnabled ? <Mic /> : <MicOff />}
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => toggle("cam")} aria-label={isCameraEnabled ? "Turn camera off" : "Turn camera on"} className={btn(false, !isCameraEnabled)}>
            {isCameraEnabled ? <Video /> : <VideoOff />}
          </motion.button>
          {allow("reactions") && <Popover>
            <PopoverTrigger asChild>
              <motion.button whileTap={{ scale: 0.9 }} aria-label="Reactions" className={btn(false)}>
                <SmilePlus />
              </motion.button>
            </PopoverTrigger>
            <PopoverContent side="top" className="flex w-auto gap-1 rounded-full border-0 bg-background p-1.5">
              {reactionSet.map((e) => (
                <motion.button
                  key={e}
                  whileHover={{ scale: 1.25, y: -4 }}
                  whileTap={{ scale: 0.9 }}
                  onClick={() => {
                    spawn(e);
                    sendReaction(encoder.encode(e), { reliable: false });
                  }}
                  className="grid size-10 place-items-center rounded-full text-2xl hover:bg-surface"
                  aria-label={`React ${e}`}
                >
                  {e}
                </motion.button>
              ))}
            </PopoverContent>
          </Popover>}
          {canShare && (
            <motion.button whileTap={{ scale: 0.9 }} onClick={() => toggle("screen")} aria-label="Share screen" aria-pressed={isScreenShareEnabled} className={cn(btn(isScreenShareEnabled), "max-lg:hidden")}>
              <MonitorUp />
            </motion.button>
          )}
          <motion.button
            whileTap={{ scale: 0.9 }}
            aria-label={myHand ? "Lower hand" : "Raise hand"}
            aria-pressed={myHand}
            onClick={() => {
              setHands((h) => ({ ...h, [me]: !myHand }));
              sendHand(encoder.encode(JSON.stringify({ up: !myHand })), { reliable: true });
            }}
            className={cn(btn(myHand), "max-lg:hidden")}
          >
            <Hand />
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setMoreOpen(true)} aria-label="More" className={cn(btn(false), "max-lg:hidden")}>
            <MoreHorizontal />
            {(unread > 0 || (poll && !poll.closed)) && <span className="absolute top-0 right-0 size-3.5 rounded-full bg-brand ring-2 ring-stage" />}
          </motion.button>
          <motion.button whileTap={{ scale: 0.95 }} onClick={() => (amHost && participants.length === 1 ? void endForEveryone() : setWrap(true))} className="ml-auto flex h-[52px] items-center gap-2 rounded-full bg-white px-6 text-[16px] font-semibold text-[#1f1d2b] shadow-[0_2px_10px_rgba(31,29,43,0.06)] lg:ml-2">
            <Phone className="size-[18px] rotate-[135deg] fill-[#e5484d] text-[#e5484d]" /> Leave
          </motion.button>
        </div>
      </footer>

      {/* Figma 4.5 "Everything else": every other control, in one sheet. */}
      <CallSheet open={moreOpen} onClose={() => setMoreOpen(false)} label="Everything else">
        <div className="max-h-[60vh] divide-y divide-line overflow-y-auto">
          {canShare && <MoreTile icon={<MonitorUp />} label={isScreenShareEnabled ? "Stop sharing" : "Share screen"} sub={isScreenShareEnabled ? undefined : "Your whole screen, notifications too"} onClick={() => more(() => toggle("screen"))} />}
          {allow("chat") && <MoreTile icon={<MessageSquare />} label="Chat" badge={unread > 0 ? String(unread) : undefined} onClick={() => more(() => setPanel("chat"))} />}
          <MoreTile
            icon={<Hand />}
            label={myHand ? "Lower hand" : "Raise hand"}
            badge={myHand ? "Up" : undefined}
            onClick={() =>
              more(() => {
                setHands((h) => ({ ...h, [me]: !myHand }));
                sendHand(encoder.encode(JSON.stringify({ up: !myHand })), { reliable: true });
              })
            }
          />
          {allow("qa") && participants.length > 6 && <MoreTile icon={<MessageCircleQuestion />} label="Questions" badge={questions.length ? String(questions.length) : undefined} onClick={() => more(() => setPanel("qa"))} />}
          {amHost && <MoreTile icon={<BellRing />} label="Ring everyone" onClick={() => more(() => void ringEveryone(true))} />}
          <MoreTile icon={<Users />} label="People" onClick={() => more(() => setPanel("people"))} />
          {(amHost || roleOf(localParticipant) === "cohost") && (
            <MoreTile icon={<Circle className={recorder.on ? "fill-destructive text-destructive" : undefined} />} label={saving ? "Saving…" : "Record"} badge={recorder.on ? recClock(recorder.secs) : "Off"} danger onClick={() => more(() => (recorder.on ? stopRecording() : startRecording()))} />
          )}
          {allow("polls") && participants.length > 6 && <MoreTile icon={<ChartColumn />} label="Polls" badge={poll && !poll.closed ? "Live" : undefined} onClick={() => more(() => setPanel("poll"))} />}
          <MoreTile icon={<Sparkles />} label="Ask Zora" onClick={() => more(() => setCopilot(true))} />
          <MoreTile icon={<NotebookPen />} label={autoNotes && noteCount > 0 ? `Notes · ${noteCount}` : "Notes"} badge={autoNotes ? "On" : undefined} onClick={toggleNotes} />
          <MoreTile icon={<WifiLow />} label="Data saver" badge={saver ? "On" : undefined} onClick={() => setSaver((v) => !v)} />
          <MoreTile icon={<LayoutGrid />} label="Layout" onClick={() => more(() => setLayoutSheet(true))} />
          <MoreTile icon={<Share2 />} label="Share link" onClick={() => more(() => shareLink(title))} />
        </div>
        <button onClick={() => setMoreOpen(false)} className="mt-3 h-14 w-full rounded-full bg-surface-sunk text-[15px] font-medium">
          Close
        </button>
      </CallSheet>

      <CallSheet open={layoutSheet} onClose={() => setLayoutSheet(false)} label="Layout">
        <LayoutPanel prefs={callPrefs.prefs} set={callPrefs.set} saveDefault={callPrefs.saveDefault} phone />
      </CallSheet>

      {/* Figma 4.6 "Wrap up": the host can end it for everyone; anyone can just leave. */}
      <CallSheet open={wrap} onClose={() => setWrap(false)} label="Leave the call">
        <h2 className="font-display text-[22px] font-bold tracking-[-0.4px]">{amHost ? "Wrap up?" : "Leave the call?"}</h2>
        {amHost && agenda.length > topic + 1 && (
          <div className="mt-3 flex items-center gap-3 rounded-lg bg-surface p-4 text-[15px]">
            <ZIcon name="calendar-sm" className="size-5 shrink-0 text-brand" />
            <span className="flex-1">
              {agenda.length - topic - 1 === 1 ? `${agenda[topic + 1].title} wasn’t covered` : `${agenda.length - topic - 1} topics weren’t covered`}
            </span>
          </div>
        )}
        <div className="mt-4 flex flex-col gap-2">
          {amHost && (
            <button disabled={ending} onClick={endForEveryone} className="h-[60px] rounded-full bg-destructive text-[17px] font-semibold text-white disabled:opacity-60">
              {ending ? "Ending…" : "End for everyone"}
            </button>
          )}
          <button onClick={async () => { if (recorder.on) await stopRecording(); room.disconnect(); }} className={cn("h-14 rounded-full text-[15px]", amHost ? "border border-line-strong" : "bg-destructive font-semibold text-white")}>
            {amHost ? "Just leave" : "Leave"}
          </button>
          {!amHost && (
            <button onClick={() => setWrap(false)} className="h-14 rounded-full border border-line-strong text-[15px]">
              Stay
            </button>
          )}
        </div>
      </CallSheet>
    </>
  );
}

/** A light sheet over the dark call: slides up from the bottom, centred on larger screens. */
function CallSheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end justify-center bg-[#17151a99] sm:items-center" onClick={onClose}>
          <motion.div
            role="dialog"
            aria-label={label}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 380, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
            className="m-2 max-h-[88dvh] w-full max-w-[420px] overflow-y-auto rounded-[34px] bg-background p-5 pb-[max(env(safe-area-inset-bottom),20px)] text-foreground"
          >
            <span className="mx-auto mb-4 block h-[5px] w-10 rounded-full bg-line-strong" />
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function MoreTile({ icon, label, sub, badge, onClick, danger }: { icon: React.ReactNode; label: string; sub?: string; badge?: string; onClick: () => void; danger?: boolean }) {
  // Flow 4 step 3: More is rows, matching every other sheet. Each row has a tinted icon tile.
  return (
    <button onClick={onClick} className="flex min-h-[56px] w-full items-center gap-3 text-left text-[15px] text-[#1f1d2b]">
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-[14px] [&_svg]:size-[18px]", danger ? "bg-[rgba(229,72,77,0.12)] text-[#e5484d]" : "bg-[#eeeefe] text-[#4546d6]")}>{icon}</span>
      <span className="flex-1">{label}{sub && <span className="block text-[13px] text-[#6f6b80]">{sub}</span>}</span>
      {badge && <span className={cn("text-[13px]", danger && badge !== "Off" ? "text-[#e5484d]" : "text-[#6f6b80]")}>{badge}</span>}
    </button>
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
  // Flow 13 step 4: double tap makes one person large, for you only.
  const [large, setLarge] = React.useState<string | null>(null);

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
    const big = !screen && large ? cams.find((t) => t.participant.identity === large) : undefined;
    if (big) {
      const row = cams.filter((t) => t !== big && (t !== meTrack || me));
      return (
        <div className="flex h-full flex-col gap-2" style={{ touchAction: "manipulation" }}>
          <div className="relative min-h-0 flex-1" onDoubleClick={() => setLarge(null)} aria-label={`${big.participant.name || "Guest"}, large`}>
            {tile(big)}
            <button onClick={() => setLarge(null)} aria-label="Back to everyone" className="absolute top-2 left-2 z-10 grid size-8 place-items-center rounded-full bg-black/50 text-white backdrop-blur"><X className="size-4" /></button>
          </div>
          {row.length > 0 && (
            <div className="flex h-28 shrink-0 gap-2 overflow-x-auto scrollbar-none">
              {row.map((t) => (
                <div key={key(t)} onDoubleClick={() => setLarge(t.participant.identity)} className="h-full w-24 shrink-0">{tile(t, { compact: true })}</div>
              ))}
            </div>
          )}
        </div>
      );
    }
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
    return <PhoneLayout pages={chunk(list, 6)} me={me} tile={tile} onLarge={screen ? undefined : setLarge} />;
  }

  /* ----- desktop ----- */
  // Figma desktop call: one large speaker, the others as small tiles on the right, you floating bottom-right.
  const effective = prefs.layout === "auto" ? "speaker" : prefs.layout;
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
          <button onClick={onShowPeople} className="absolute right-3 bottom-3 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold backdrop-blur">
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
  const rest = others.filter((t) => t !== main);
  const raised = rest.filter((t) => hands[t.participant.identity]).sort((a, b) => (handOrder(a.participant.identity) ?? 99) - (handOrder(b.participant.identity) ?? 99));
  const side = Array.from(new Set([...raised, ...byRecent.filter((t) => t !== main)])).slice(0, 5);
  const hidden = rest.length - side.length;
  const self = me && me !== main ? me : undefined;
  return <SpeakerStage main={main} side={side} self={self} hidden={hidden} tile={tile} keyOf={key} onShowPeople={onShowPeople} />;
}

function SpeakerStage({ main, side, self, hidden, tile, keyOf, onShowPeople }: { main?: TrackReferenceOrPlaceholder; side: TrackReferenceOrPlaceholder[]; self?: TrackReferenceOrPlaceholder; hidden: number; tile: (t: TrackReferenceOrPlaceholder, extra?: { className?: string; compact?: boolean }) => React.ReactNode; keyOf: (t: TrackReferenceOrPlaceholder) => string; onShowPeople: () => void }) {
  const box = React.useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className="relative h-full">
      <AnimatePresence mode="popLayout">
        <motion.div key={main ? keyOf(main) : "none"} initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="h-full">
          {main && tile(main)}
        </motion.div>
      </AnimatePresence>
      {(side.length > 0 || hidden > 0) && (
        <div className="absolute top-[18px] right-[18px] z-10 flex w-[120px] flex-col gap-2.5">
          <AnimatePresence initial={false}>
            {side.map((t) => (
              <motion.div key={keyOf(t)} layout initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 16 }} transition={{ type: "spring", stiffness: 320, damping: 30 }} className="h-20 overflow-hidden rounded-[14px] shadow-lg">
                {tile(t, { compact: true })}
              </motion.div>
            ))}
          </AnimatePresence>
          {hidden > 0 && (
            <button onClick={onShowPeople} className="grid h-10 place-items-center rounded-[14px] bg-stage-tile text-[13px] font-semibold text-call-ink hover:bg-white/15">
              +{hidden} more
            </button>
          )}
        </div>
      )}
      {self && (
        <motion.div
          drag
          dragConstraints={box}
          dragMomentum={false}
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          whileDrag={{ scale: 1.04 }}
          className="absolute right-[18px] bottom-[18px] z-10 h-[130px] w-[200px] cursor-grab touch-none overflow-hidden rounded-[18px] shadow-xl ring-2 ring-white/30 active:cursor-grabbing"
          aria-label="You (drag to move)"
        >
          {tile(self, { compact: true })}
        </motion.div>
      )}
    </div>
  );
}

function chunk<T>(list: T[], size: number) {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Flow 13 step 5-6: the corner button fills the screen with the share; a wide share turns sideways. */
function ShareFill({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [full, setFull] = React.useState(false);
  React.useEffect(() => {
    const on = () => setFull(document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const canFill = typeof document !== "undefined" && !!document.fullscreenEnabled;
  async function toggle() {
    const el = ref.current;
    if (!el) return;
    if (document.fullscreenElement) { await document.exitFullscreen().catch(() => {}); return; }
    await el.requestFullscreen().catch(() => {});
    const v = el.querySelector("video");
    const wide = v ? v.videoWidth >= v.videoHeight : true;
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    if (wide) await o.lock?.("landscape").catch(() => {});
  }
  return (
    <div ref={ref} className={cn("relative size-full", full && "bg-black")}>
      {children}
      {canFill && (
        <button onClick={toggle} aria-label={full ? "Back to the room" : "Fill the screen"} className="absolute right-2 bottom-2 z-10 grid size-9 place-items-center rounded-full bg-black/55 text-white backdrop-blur">
          {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </button>
      )}
    </div>
  );
}

function PhoneLayout({ pages, me, tile, onLarge }: { pages: TrackReferenceOrPlaceholder[][]; me?: TrackReferenceOrPlaceholder; tile: (t: TrackReferenceOrPlaceholder, extra?: { className?: string; compact?: boolean }) => React.ReactNode; onLarge?: (id: string) => void }) {
  const box = React.useRef<HTMLDivElement>(null);
  const scroller = React.useRef<HTMLDivElement>(null);
  const [page, setPage] = React.useState(0);
  const paged = pages.length > 1;
  const turnTo = (i: number) => scroller.current?.scrollTo({ left: i * (scroller.current?.clientWidth ?? 0), behavior: "smooth" });
  // Flow 13 step 2: someone on another page speaks. Shows after ~3 s of speech, stays at least 4 s, goes 2 s after they stop.
  const speaking = useSpeakingParticipants();
  const [elsewhere, setElsewhere] = React.useState<{ id: string; name: string; page: number } | null>(null);
  const [hiddenFor, setHiddenFor] = React.useState<string | null>(null);
  const started = React.useRef<{ id: string; at: number } | null>(null);
  const shownAt = React.useRef(0);
  React.useEffect(() => {
    if (!paged) return;
    const top = speaking.find((p) => !p.isLocal);
    const where = top ? pages.findIndex((pg) => pg.some((t) => t.participant.identity === top.identity)) : -1;
    const off = top && where >= 0 && where !== page;
    if (off) {
      if (started.current?.id !== top!.identity) started.current = { id: top!.identity, at: Date.now() };
      const wait = Math.max(0, 3000 - (Date.now() - started.current.at));
      const t = setTimeout(() => {
        if (hiddenFor === top!.identity) return;
        shownAt.current = shownAt.current || Date.now();
        setElsewhere({ id: top!.identity, name: top!.name || "Guest", page: where });
      }, wait);
      return () => clearTimeout(t);
    }
    started.current = null;
    if (!elsewhere) return;
    const onScreen = where === page;
    const t = setTimeout(() => { setElsewhere(null); shownAt.current = 0; }, onScreen ? 0 : Math.max(2000, 4000 - (Date.now() - shownAt.current)));
    return () => clearTimeout(t);
  }, [speaking, page, pages, paged, hiddenFor, elsewhere]);
  // Dots: at most five; the end dot is smaller when more pages lie that way.
  const first = Math.min(Math.max(0, page - 2), Math.max(0, pages.length - 5));
  const dots = pages.slice(first, first + 5).map((_, k) => first + k);
  return (
    <div ref={box} className="relative flex h-full flex-col gap-2">
      <div
        ref={scroller}
        onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto scrollbar-none"
      >
        {pages.map((p, i) => {
          const one = p.length === 1 && !paged;
          return (
            <div key={i} className={cn("grid h-full w-full shrink-0 snap-center content-start gap-1.5", one ? "grid-cols-1" : "grid-cols-2")} style={{ touchAction: "manipulation", gridTemplateRows: `repeat(${one ? 1 : paged ? 3 : Math.min(3, Math.ceil(p.length / 2))}, minmax(0, 1fr))` }}>
              {p.map((t) => t.source === Track.Source.ScreenShare ? (
                <div key={`${t.participant.identity}-${t.source}`} className={cn("min-h-0", !one && "col-span-2")}><ShareFill>{tile(t, { compact: !one })}</ShareFill></div>
              ) : (
                <div key={`${t.participant.identity}-${t.source}`} onDoubleClick={() => t.source === Track.Source.Camera && onLarge?.(t.participant.identity)} className="min-h-0">
                  {tile(t, { compact: !one })}
                </div>
              ))}
            </div>
          );
        })}
      </div>
      {paged && (
        <div className="flex items-center justify-center gap-1.5" aria-label={`Page ${page + 1} of ${pages.length}`}>
          {dots.map((i, k) => {
            const small = (k === 0 && i > 0) || (k === dots.length - 1 && i < pages.length - 1);
            return (
              <button
                key={i}
                aria-label={`Page ${i + 1} of ${pages.length}`}
                onClick={() => turnTo(i)}
                className={cn("rounded-full transition-all", i === page ? "h-1.5 w-5 bg-accent" : small ? "size-1 bg-white/30" : "size-1.5 bg-white/30")}
              />
            );
          })}
        </div>
      )}
      <AnimatePresence>
        {elsewhere && (
          <motion.button
            key="elsewhere"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            onDragEnd={(_, info) => { if (info.offset.y > 30) { setHiddenFor(elsewhere.id); setElsewhere(null); } }}
            onClick={() => turnTo(elsewhere.page)}
            className="absolute inset-x-6 bottom-6 z-20 mx-auto flex max-w-[320px] items-center justify-center gap-2 rounded-full bg-[#18162e]/85 px-4 py-2.5 text-[13px] font-semibold text-white backdrop-blur"
          >
            <span className="size-2 rounded-full bg-[#5b5cf0]" /> {elsewhere.name} is speaking · page {elsewhere.page + 1}
          </motion.button>
        )}
      </AnimatePresence>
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
        <button disabled={busy} onClick={() => run("muteAll")} className="mx-2 mt-2 flex items-center justify-center gap-2 rounded-full bg-accent py-3 text-sm font-semibold text-[#1f1d2b] disabled:opacity-50">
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
                <span className="grid size-9 place-items-center rounded-full bg-accent text-xs font-semibold text-[#1f1d2b]">{initials(p.name || p.identity)}</span>
                <span className="min-w-0 flex-1 text-sm">
                  <span className="truncate">{p.name || p.identity}</span>
                  {p.isLocal && " (you)"}
                  {r && <span className="ml-1.5 rounded-full bg-accent px-1.5 py-px text-[10px] font-semibold text-[#1f1d2b]">{r === "host" ? "Host" : "Co-host"}</span>}
                </span>
                {hands[p.identity] && <span>✋</span>}
                {p.isMicrophoneEnabled ? <Mic className="size-4 text-ink-muted" /> : <MicOff className="size-4 text-destructive" />}
                {canAct && (
                  <button onClick={() => setOpenId(open ? null : p.identity)} aria-label={`Options for ${p.name || "this person"}`} className="grid size-8 place-items-center rounded-full hover:bg-surface-sunk">
                    <MoreHorizontal className="size-4" />
                  </button>
                )}
              </div>
              <AnimatePresence initial={false}>
                {open && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="mx-2 mb-2 grid gap-1 rounded-xl bg-surface-sunk p-1.5 text-sm font-semibold">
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

/* Flow 15 steps 11–13: the call, minimised. A dark bar above the tab bar on every screen. */
function MiniCallBar({ roomName, title: fallback }: { roomName: string; title: string }) {
  const router = useRouter();
  const title = useZora().meetings.find((m) => m.room === roomName)?.title ?? fallback;
  const pathname = usePathname();
  const participants = useParticipants();
  const { localParticipant, isMicrophoneEnabled } = useLocalParticipant();
  const [since] = React.useState(() => Date.now());
  const [now, setNow] = React.useState(() => Date.now());
  const [tabs, setTabs] = React.useState(false);
  React.useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  // Sits above the tab bar where there is one, at the bottom of a pushed screen otherwise. The add button moves up.
  React.useEffect(() => {
    const t = setTimeout(() => {
      const nav = document.querySelector("nav[data-tabs]") as HTMLElement | null;
      setTabs(!!nav && nav.offsetParent !== null);
    }, 50);
    document.body.dataset.callbar = "1";
    return () => {
      clearTimeout(t);
      delete document.body.dataset.callbar;
    };
  }, [pathname]);
  const speaker = participants.find((p) => p.isSpeaking && !p.isLocal);
  const secs = Math.floor((now - since) / 1000);
  const time = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
  return (
    <div className={cn("fixed inset-x-3 z-50 mx-auto flex max-w-[560px] items-center gap-3 rounded-[22px] bg-[#18162e] py-2.5 pr-2.5 pl-4 text-white shadow-[0_14px_30px_rgba(24,22,46,0.28)]", tabs ? "bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+80px)]" : "bottom-[max(env(safe-area-inset-bottom),0.75rem)]")}>
      <button type="button" onClick={() => (restoreCall(), router.push(`/room/${roomName}`))} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-[15px] font-semibold">{title}</span>
        <span className="block truncate text-[13px] text-white/65">{time}{speaker ? ` · ${speaker.name || speaker.identity} speaking` : ` · ${participants.length} here`}</span>
      </button>
      <button type="button" aria-label={isMicrophoneEnabled ? "Mute" : "Unmute"} onClick={() => void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled)} className={cn("grid size-10 place-items-center rounded-full", isMicrophoneEnabled ? "bg-white/12" : "bg-[#e5484d]")}>
        {isMicrophoneEnabled ? <Mic className="size-[18px]" /> : <MicOff className="size-[18px]" />}
      </button>
      <button type="button" onClick={() => (restoreCall(), router.push(`/room/${roomName}`))} className="h-10 rounded-full bg-white px-4 text-[15px] font-semibold text-[#1f1d2b]">Return</button>
    </div>
  );
}
