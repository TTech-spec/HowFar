"use client";
/**
 * Real call room on LiveKit. Media goes browser ↔ LiveKit directly; our server only
 * issues the room token (spec §5). Chat, reactions and raised hands use LiveKit data
 * messages, so they need no extra backend.
 */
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
  useTracks,
  type TrackReferenceOrPlaceholder,
} from "@livekit/components-react";
import { ConnectionState, RoomEvent, Track, type RemoteTrackPublication } from "livekit-client";
import { Share2, Music2, ArrowBigUp, ChartColumn, Copy, Hand, Loader2, MessageCircleQuestion, MessageSquare, Mic, MicOff, MonitorUp, PhoneOff, Plus, Send, SmilePlus, Trash2, Users, Video, VideoOff, WifiLow, X } from "lucide-react";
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
  const [failed, setFailed] = React.useState<string | null>(null);
  if (failed)
    return (
      <div className="grid h-dvh place-items-center bg-stage p-6 text-center text-white">
        <div className="max-w-sm space-y-3">
          <h1 className="text-2xl font-bold">Couldn’t connect to the call</h1>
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
      options={{ adaptiveStream: true, dynacast: true }}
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
      className="flex h-dvh flex-col overflow-hidden bg-stage text-white"
    >
      <RoomAudioRenderer />
      {/* Some phones (mostly iPhone) block video/sound until the person taps once. */}
      <StartMediaButton label="Tap to start video and sound" className="fixed inset-x-0 bottom-28 z-50 mx-auto w-fit rounded-full bg-accent px-5 py-3 text-sm font-extrabold text-[#1c1b17] shadow-lg" />
      <StartAudio label="Tap to hear the call" className="fixed inset-x-0 bottom-40 z-50 mx-auto w-fit rounded-full bg-white px-5 py-3 text-sm font-extrabold text-[#1c1b17] shadow-lg" />
      {isHost && <WaitingRequests room={roomName} />}
      <Stage roomName={roomName} title={title} initialSaver={saver} wantCam={cam} />
    </LiveKitRoom>
  );
}

type Floater = { id: number; emoji: string; x: number };

function Tile({ trackRef, raised, saver }: { trackRef: TrackReferenceOrPlaceholder; raised: boolean; saver: boolean }) {
  const p = trackRef.participant;
  const name = p.name || p.identity;
  const isScreen = trackRef.source === Track.Source.ScreenShare;
  const showVideo = isTrackReference(trackRef) && !trackRef.publication.isMuted && (!saver || isScreen || p.isLocal);
  return (
    <div className={cn("relative overflow-hidden rounded-3xl bg-stage-tile ring-2 transition-shadow", p.isSpeaking ? "ring-accent shadow-[0_0_0_4px_rgb(247_210_30/0.25)]" : "ring-white/5", isScreen && "col-span-full")}>
      {showVideo ? (
        <VideoTrack trackRef={trackRef} className={cn("size-full object-cover", isScreen && "object-contain", p.isLocal && !isScreen && "-scale-x-100")} />
      ) : (
        <div className="grid size-full min-h-40 place-items-center">
          <motion.span
            animate={p.isSpeaking ? { scale: [1, 1.06, 1] } : { scale: 1 }}
            transition={{ repeat: p.isSpeaking ? Infinity : 0, duration: 1 }}
            className="grid size-20 place-items-center rounded-full bg-accent text-2xl font-extrabold text-stage"
          >
            {initials(name)}
          </motion.span>
        </div>
      )}
      <span className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-black/50 px-2.5 py-1 text-xs backdrop-blur">
        {!p.isMicrophoneEnabled && <MicOff className="size-3 text-red-400" />}
        {isScreen ? `${name} is presenting` : p.isLocal ? `${name} (you)` : name}
      </span>
      {raised && <span className="absolute top-2 right-2 text-xl">✋</span>}
    </div>
  );
}

function Stage({ roomName, title, initialSaver, wantCam }: { roomName: string; title: string; initialSaver: boolean; wantCam: boolean }) {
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
  React.useEffect(() => {
    remotes.forEach((p) => p.trackPublications.forEach((pub) => pub.source === Track.Source.Camera && "setSubscribed" in pub && (pub as { setSubscribed: (v: boolean) => void }).setSubscribed(!saver)));
    if (!saver) return;
    // Someone turns their camera on later: don't download it either.
    const onPublished = (pub: RemoteTrackPublication) => {
      if (pub.source === Track.Source.Camera) pub.setSubscribed(false);
    };
    room.on(RoomEvent.TrackPublished, onPublished);
    return () => {
      room.off(RoomEvent.TrackPublished, onPublished);
    };
  }, [saver, remotes, room]);

  React.useEffect(() => {
    if (panel === "chat") {
      seen.current = chatMessages.length;
      setUnread(0);
    } else setUnread(chatMessages.length - seen.current);
  }, [chatMessages.length, panel]);

  const me = localParticipant.identity;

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
      toast.error(kind === "screen" ? "Couldn’t share your screen" : "Couldn’t reach your microphone or camera", { description: (e as Error).message });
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

  const cols = tracks.length <= 1 ? "grid-cols-1" : tracks.length <= 4 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-2 lg:grid-cols-3";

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
        <button onClick={() => shareLink(title)} className="flex items-center gap-1.5 rounded-full bg-accent px-3.5 py-1.5 text-xs font-bold text-[#1c1b17]">
          <Share2 className="size-3.5" /> Share link
        </button>
      </header>

      <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3 sm:px-5">
        <div className="relative min-w-0 flex-1 overflow-y-auto">
          <div className={cn("grid auto-rows-[minmax(180px,1fr)] gap-3", cols, tracks.length <= 2 && "h-full")}>
            {tracks.map((t) => (
              <Tile key={`${t.participant.identity}-${t.source}`} trackRef={t} raised={!!hands[t.participant.identity]} saver={saver} />
            ))}
          </div>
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
                <ul className="flex-1 overflow-y-auto p-2">
                  {participants.map((p) => (
                    <li key={p.identity} className="flex items-center gap-3 rounded-xl px-2 py-2">
                      <span className="grid size-9 place-items-center rounded-full bg-accent text-xs font-extrabold text-[#1c1b17]">{initials(p.name || p.identity)}</span>
                      <span className="flex-1 text-sm">
                        {p.name || p.identity}
                        {p.isLocal && " (you)"}
                      </span>
                      {hands[p.identity] && <span>✋</span>}
                      {p.isMicrophoneEnabled ? <Mic className="size-4 text-muted-foreground" /> : <MicOff className="size-4 text-destructive" />}
                    </li>
                  ))}
                </ul>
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
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => toggle("screen")} aria-label="Share screen" aria-pressed={isScreenShareEnabled} className={cn(btn(isScreenShareEnabled), "max-md:hidden")}>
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
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setPanel(panel === "music" ? null : "music")} aria-label="Music" className={btn(panel === "music")}>
            <Music2 />
            {music.nowPlaying?.playing && <span className="absolute -top-1 -right-1 size-3 animate-pulse rounded-full bg-accent" />}
          </motion.button>
          <motion.button whileTap={{ scale: 0.9 }} onClick={() => setPanel(panel === "people" ? null : "people")} aria-label="People" className={btn(panel === "people")}>
            <Users />
          </motion.button>
          <Link href="/" aria-label="Leave" className="grid h-12 w-14 place-items-center rounded-2xl bg-destructive hover:bg-destructive/90 [&_svg]:size-5">
            <PhoneOff />
          </Link>
        </div>
        <p className="mt-1 text-center text-[11px] text-white/40">Room {roomName}</p>
      </footer>
    </>
  );
}
