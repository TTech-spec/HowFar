"use client";
/**
 * Room music: whoever presses play streams a song from their device into the call,
 * so everyone hears it. The player controls the volume for the whole room; each
 * listener can also mute the music just for themselves (saves data too).
 */
import * as React from "react";
import { useDataChannel, useLocalParticipant, useRemoteParticipants, useRoomContext } from "@livekit/components-react";
import { RoomEvent, Track, type LocalTrackPublication, type RemoteTrackPublication } from "livekit-client";
import { ExternalLink, Loader2, Music2, Pause, Play, Plus, Search, SkipForward, Trash2, Upload, Volume2, VolumeX, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Song = { id: string; title: string; url: string; artist?: string; artwork?: string | null; fallback?: string };
export type FoundTrack = { id: string; title: string; artist: string; duration: number; artwork: string | null; link: string | null; stream: string; fallback?: string; source?: "audius" | "jamendo" };
type NowPlaying = { title: string; by: string; playing: boolean } | null;

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const TRACK_NAME = "howfar-music";

export function useRoomMusic() {
  const { localParticipant } = useLocalParticipant();
  const remotes = useRemoteParticipants();
  const [queue, setQueue] = React.useState<Song[]>([]);
  const [index, setIndex] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const [volume, setVolumeState] = React.useState(0.6);
  const [progress, setProgress] = React.useState({ t: 0, d: 0 });
  const [remoteNow, setRemoteNow] = React.useState<NowPlaying>(null);
  const [mutedForMe, setMutedForMe] = React.useState(false);

  const audio = React.useRef<HTMLAudioElement | null>(null);
  const ctx = React.useRef<AudioContext | null>(null);
  const roomGain = React.useRef<GainNode | null>(null);
  const pub = React.useRef<LocalTrackPublication | null>(null);

  const { send } = useDataChannel("music", (msg) => {
    try {
      setRemoteNow(JSON.parse(decoder.decode(msg.payload)) as NowPlaying);
    } catch {}
  });
  const announce = React.useCallback(
    (now: NowPlaying) => {
      send(encoder.encode(JSON.stringify(now)), { reliable: true }).catch(() => {});
    },
    [send]
  );

  // Builds the audio graph once: <audio> → room volume → (call track + my speakers).
  async function ensureGraph() {
    if (audio.current && ctx.current) {
      if (ctx.current.state === "suspended") await ctx.current.resume();
      return;
    }
    const el = new Audio();
    el.crossOrigin = "anonymous";
    el.preload = "auto";
    const ac = new AudioContext();
    const src = ac.createMediaElementSource(el);
    const gain = ac.createGain();
    gain.gain.value = volume;
    const dest = ac.createMediaStreamDestination();
    src.connect(gain);
    gain.connect(dest);
    gain.connect(ac.destination); // the player hears it too
    audio.current = el;
    ctx.current = ac;
    roomGain.current = gain;
    el.addEventListener("timeupdate", () => setProgress({ t: el.currentTime, d: el.duration || 0 }));
    el.addEventListener("ended", () => nextRef.current());
    const track = dest.stream.getAudioTracks()[0];
    pub.current = await localParticipant.publishTrack(track, { name: TRACK_NAME, source: Track.Source.ScreenShareAudio, dtx: false, red: false, audioPreset: { maxBitrate: 64_000 } });
  }

  async function playAt(i: number) {
    const song = queueRef.current[i];
    if (!song) return;
    try {
      await ensureGraph();
      const el = audio.current!;
      if (el.src !== song.url && el.src !== song.fallback) el.src = song.url;
      try {
        await el.play();
      } catch (err) {
        // The song's server didn't allow mixing it into the call: go through HowFar instead.
        if (!song.fallback || el.src.endsWith(song.fallback)) throw err;
        el.src = song.fallback;
        await el.play();
      }
      setIndex(i);
      setPlaying(true);
      announce({ title: song.artist ? `${song.title} · ${song.artist}` : song.title, by: localParticipant.name || "Someone", playing: true });
    } catch (e) {
      toast.error("Couldn’t play this song", { description: (e as Error).message });
    }
  }
  function pause() {
    audio.current?.pause();
    setPlaying(false);
    announce({ title: queue[index]?.title ?? "", by: localParticipant.name || "Someone", playing: false });
  }
  function next() {
    const n = indexRef.current + 1;
    if (n < queueRef.current.length) playAtRef.current(n);
    else stop();
  }
  async function stop() {
    audio.current?.pause();
    setPlaying(false);
    if (pub.current?.track) await localParticipant.unpublishTrack(pub.current.track).catch(() => {});
    pub.current = null;
    audio.current = null;
    await ctx.current?.close().catch(() => {});
    ctx.current = null;
    announce(null);
  }
  function setVolume(v: number) {
    setVolumeState(v);
    if (roomGain.current) roomGain.current.gain.value = v;
  }
  function addFiles(files: FileList | null) {
    if (!files) return;
    const songs = Array.from(files)
      .filter((f) => f.type.startsWith("audio/") || /\.(mp3|m4a|aac|wav|ogg|oga|flac|opus)$/i.test(f.name))
      .map((f) => ({ id: crypto.randomUUID(), title: f.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(f) }));
    if (!songs.length) return void toast.error("Pick audio files (MP3, M4A, WAV…)");
    setQueue((q) => [...q, ...songs]);
  }
  /** Add an Audius song to the list and start playing it. */
  function playFound(t: FoundTrack) {
    const song: Song = { id: `${t.source ?? "audius"}-${t.id}-${Date.now()}`, title: t.title, artist: t.artist, artwork: t.artwork, url: t.stream, fallback: t.fallback ?? `/api/music/stream/${t.id}` };
    const i = queueRef.current.length;
    queueRef.current = [...queueRef.current, song];
    setQueue(queueRef.current);
    playAt(i);
  }
  function queueFound(t: FoundTrack) {
    setQueue((q) => [...q, { id: `${t.source ?? "audius"}-${t.id}-${Date.now()}`, title: t.title, artist: t.artist, artwork: t.artwork, url: t.stream, fallback: t.fallback ?? `/api/music/stream/${t.id}` }]);
    toast.success("Added to the list");
  }
  function remove(id: string) {
    setQueue((q) => q.filter((s) => s.id !== id));
  }
  const queueRef = React.useRef(queue);
  queueRef.current = queue;
  const indexRef = React.useRef(index);
  indexRef.current = index;
  const playAtRef = React.useRef(playAt);
  playAtRef.current = playAt;
  const nextRef = React.useRef(next);
  nextRef.current = next;

  // Listeners: mute the music just for me by not downloading it.
  React.useEffect(() => {
    for (const p of remotes)
      for (const t of p.audioTrackPublications.values())
        if (t.trackName === TRACK_NAME) (t as RemoteTrackPublication).setSubscribed(!mutedForMe);
  }, [remotes, mutedForMe]);

  // Tidy up when leaving the call.
  React.useEffect(
    () => () => {
      audio.current?.pause();
      ctx.current?.close().catch(() => {});
    },
    []
  );

  // Someone else started playing: we stop ours so songs don't clash.
  React.useEffect(() => {
    if (remoteNow?.playing && playing) pause();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remoteNow]);

  // When a new person joins, tell them what's playing.
  const room = useRoomContext();
  React.useEffect(() => {
    const hello = () => playing && announce({ title: queue[index]?.title ?? "", by: localParticipant.name || "Someone", playing: true });
    room.on(RoomEvent.ParticipantConnected, hello);
    return () => {
      room.off(RoomEvent.ParticipantConnected, hello);
    };
  }, [room, localParticipant, playing, queue, index, announce]);

  const iAmPlaying = playing;
  const nowPlaying: NowPlaying = iAmPlaying ? { title: queue[index]?.title ?? "", by: "You", playing: true } : remoteNow;
  return { queue, index, playing, volume, progress, nowPlaying, iAmPlaying, mutedForMe, setMutedForMe, playAt, playFound, queueFound, pause, next, stop, setVolume, addFiles, remove };
}

export type RoomMusic = ReturnType<typeof useRoomMusic>;

const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");

export function MusicPanel({ music }: { music: RoomMusic }) {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [mode, setMode] = React.useState<"room" | "me">("room");
  const { queue, index, playing, volume, progress, nowPlaying, iAmPlaying } = music;
  return (
    <div className="flex-1 space-y-4 overflow-y-auto p-3">
      <div role="tablist" aria-label="Who hears the music" className="grid grid-cols-2 rounded-full border p-1 text-sm font-bold">
        {(["room", "me"] as const).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={cn("rounded-full py-1.5", mode === m ? "bg-foreground text-background" : "text-muted-foreground")}>
            {m === "room" ? "For the room" : "Just for me"}
          </button>
        ))}
      </div>
      {mode === "me" ? (
        <JustForMe music={music} />
      ) : (
      <>
      {nowPlaying && !iAmPlaying && (
        <div className="rounded-2xl border p-3">
          <p className="text-xs text-muted-foreground">{nowPlaying.playing ? "Now playing" : "Paused"}</p>
          <p className="truncate font-bold">{nowPlaying.title}</p>
          <p className="text-xs text-muted-foreground">Played by {nowPlaying.by}</p>
          <button onClick={() => music.setMutedForMe(!music.mutedForMe)} className="mt-2 flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-bold">
            {music.mutedForMe ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />} {music.mutedForMe ? "Unmute music" : "Mute music for me"}
          </button>
        </div>
      )}

      <MusicSearch music={music} />

      <div className="space-y-2 border-t pt-3">
        <p className="text-sm font-bold">Or play your own songs</p>
        <p className="text-xs text-muted-foreground">Add songs from your phone or computer. Everyone in the call hears what you play. Use music you have the rights to share.</p>
        <input ref={fileRef} type="file" accept="audio/*" multiple hidden onChange={(e) => (music.addFiles(e.target.files), (e.target.value = ""))} />
        <button onClick={() => fileRef.current?.click()} className="flex w-full items-center justify-center gap-2 rounded-full bg-foreground py-2.5 text-sm font-bold text-background">
          <Upload className="size-4" /> Add songs
        </button>
      </div>

      {iAmPlaying || (queue.length > 0 && progress.d > 0) ? (
        <div className="space-y-3 rounded-2xl bg-accent/40 p-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-[#1c1b17]">
              <Music2 className={cn("size-5", playing && "animate-pulse")} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{queue[index]?.title}</p>
              {queue[index]?.artist && <p className="truncate text-xs">{queue[index]?.artist}</p>}
              <p className="text-xs text-muted-foreground tabular-nums">
                {fmt(progress.t)} / {fmt(progress.d)}
              </p>
            </div>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-foreground/15">
            <div className="h-full bg-foreground" style={{ width: `${progress.d ? (progress.t / progress.d) * 100 : 0}%` }} />
          </div>
          <div className="flex items-center gap-2">
            <button aria-label={playing ? "Pause" : "Play"} onClick={() => (playing ? music.pause() : music.playAt(index))} className="grid size-10 place-items-center rounded-full bg-foreground text-background">
              {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
            </button>
            <button aria-label="Next song" onClick={music.next} className="grid size-10 place-items-center rounded-full border">
              <SkipForward className="size-4" />
            </button>
            <button onClick={music.stop} className="ml-auto rounded-full border px-3 py-2 text-xs font-bold">
              Stop music
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs font-bold">
            <Volume2 className="size-4 shrink-0" /> Volume for everyone
            <input type="range" min={0} max={1} step={0.05} value={volume} onChange={(e) => music.setVolume(Number(e.target.value))} aria-label="Music volume for everyone" className="min-w-0 flex-1 accent-current" />
            <span className="w-8 text-right tabular-nums">{Math.round(volume * 100)}</span>
          </label>
        </div>
      ) : null}

      {queue.length > 0 && (
        <ol className="space-y-1">
          {queue.map((s, i) => (
            <li key={s.id} className={cn("flex items-center gap-2 rounded-xl px-2 py-1.5", i === index && iAmPlaying && "bg-muted")}>
              <button onClick={() => music.playAt(i)} className="flex min-w-0 flex-1 items-center gap-2 text-left text-sm" aria-label={`Play ${s.title}`}>
                <Play className="size-3.5 shrink-0" />
                <span className="truncate">
                  {s.title}
                  {s.artist && <span className="text-muted-foreground"> · {s.artist}</span>}
                </span>
              </button>
              <button onClick={() => music.remove(s.id)} aria-label={`Remove ${s.title}`} className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-muted">
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ol>
      )}
      </>
      )}
    </div>
  );
}

/** Turns a Spotify or Apple Music link into its embeddable player URL. */
export function toEmbedUrl(raw: string): { url: string; service: "spotify" | "apple" } | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    const m = raw.trim().match(/^spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]+)$/);
    return m ? { url: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, service: "spotify" } : null;
  }
  if (u.hostname === "open.spotify.com") {
    const m = u.pathname.match(/(?:\/intl-[a-z-]+)?\/(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/i);
    return m ? { url: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, service: "spotify" } : null;
  }
  if (u.hostname === "music.apple.com" || u.hostname === "embed.music.apple.com") {
    if (!/\/(album|playlist|song|artist|station)\//.test(u.pathname)) return null;
    return { url: `https://embed.music.apple.com${u.pathname}${u.search}`, service: "apple" };
  }
  return null;
}

/** Private listening: open songs in Spotify / Apple Music, or play a pasted link here. Nobody else hears it. */
function JustForMe({ music }: { music: RoomMusic }) {
  const [link, setLink] = React.useState("");
  const [embed, setEmbed] = React.useState<{ url: string; service: "spotify" | "apple" } | null>(null);
  const roomPlaying = music.nowPlaying?.playing && !music.iAmPlaying;
  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Listen on your own Spotify or Apple Music. Only you hear it; the call keeps going.</p>
      {roomPlaying && (
        <button onClick={() => music.setMutedForMe(!music.mutedForMe)} className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-bold">
          {music.mutedForMe ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />} {music.mutedForMe ? "Room music is muted for you" : "Mute room music for me"}
        </button>
      )}

      <PersonalSearch onPlay={(url) => setEmbed(toEmbedUrl(url))} />

      <form
        className="space-y-2 border-t pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          const out = toEmbedUrl(link);
          if (!out) return toast.error("Paste a Spotify or Apple Music link to a song, album or playlist.");
          setEmbed(out);
        }}
      >
        <p className="text-sm font-bold">Or play a link here</p>
        <p className="text-xs text-muted-foreground">In Spotify or Apple Music, tap Share → Copy link, then paste it below.</p>
        <div className="flex gap-2">
          <input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://open.spotify.com/track/…" aria-label="Spotify or Apple Music link" className="min-w-0 flex-1 rounded-full border bg-background px-3 py-2 text-base outline-none focus:border-foreground md:text-sm" />
          <button className="rounded-full bg-foreground px-4 text-sm font-bold text-background">Play</button>
        </div>
      </form>

      {embed && (
        <div className="space-y-2">
          <iframe
            key={embed.url}
            src={embed.url}
            title={embed.service === "spotify" ? "Spotify player" : "Apple Music player"}
            allow="autoplay *; encrypted-media *; clipboard-write; fullscreen"
            sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"
            loading="lazy"
            className="h-[352px] w-full rounded-2xl border-0"
          />
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-muted-foreground">Sign in to {embed.service === "spotify" ? "Spotify" : "Apple Music"} in this browser for full songs; otherwise you get 30-second previews.</p>
            <button onClick={() => setEmbed(null)} className="shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold">
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Small strip on the stage so everyone sees what's playing. */
export function NowPlayingBar({ music, onOpen }: { music: RoomMusic; onOpen: () => void }) {
  const now = music.nowPlaying;
  if (!now?.playing) return null;
  return (
    <div className="mx-auto mb-2 flex w-fit max-w-[92%] items-center gap-2 rounded-full bg-white/10 py-1.5 pr-1.5 pl-3 text-xs text-white">
      <Music2 className="size-3.5 shrink-0 animate-pulse text-accent" />
      <button onClick={onOpen} className="min-w-0 truncate text-left">
        <b>{now.title}</b> · {now.by}
      </button>
      {!music.iAmPlaying && (
        <button onClick={() => music.setMutedForMe(!music.mutedForMe)} aria-label={music.mutedForMe ? "Unmute music" : "Mute music for me"} className="grid size-7 shrink-0 place-items-center rounded-full bg-white/10">
          {music.mutedForMe ? <VolumeX className="size-3.5" /> : <Volume2 className="size-3.5" />}
        </button>
      )}
    </div>
  );
}

/** Search Audius (free music from independent artists) and play to the room. */
function MusicSearch({ music }: { music: RoomMusic }) {
  const [q, setQ] = React.useState("");
  const [state, setState] = React.useState<{ loading: boolean; tracks: FoundTrack[]; error?: string; label: string }>({ loading: true, tracks: [], label: "Trending this week" });
  const run = React.useCallback(async (query: string) => {
    setState((s) => ({ ...s, loading: true, error: undefined }));
    try {
      const res = await fetch(`/api/music/search?q=${encodeURIComponent(query)}`);
      const out = await res.json();
      if (!res.ok) throw new Error(out?.error?.message ?? "Search failed");
      setState({ loading: false, tracks: out.tracks, label: query ? `Results for “${query}”` : "Trending this week" });
    } catch (e) {
      setState({ loading: false, tracks: [], error: (e as Error).message, label: "" });
    }
  }, []);
  React.useEffect(() => {
    run("");
  }, [run]);
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold">Play music for everyone</p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(q.trim());
        }}
        className="flex items-center gap-2 rounded-full border bg-background px-3 focus-within:border-foreground"
      >
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search songs or artists" aria-label="Search songs or artists" className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none md:text-sm" />
        {q && (
          <button type="button" aria-label="Clear" onClick={() => (setQ(""), run(""))} className="text-muted-foreground">
            <X className="size-4" />
          </button>
        )}
      </form>
      {state.label && <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">{state.label}</p>}
      {state.loading && (
        <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Loading music…
        </p>
      )}
      {state.error && <p className="py-2 text-sm text-destructive">Couldn’t load music right now. {state.error}</p>}
      {!state.loading && !state.error && state.tracks.length === 0 && <p className="py-2 text-sm text-muted-foreground">No songs found. Try another name.</p>}
      <ul className="max-h-72 space-y-1 overflow-y-auto">
        {!state.loading &&
          state.tracks.map((t) => (
            <li key={t.id} className="flex items-center gap-2 rounded-xl p-1.5 hover:bg-muted">
              {t.artwork ? <img src={t.artwork} alt="" className="size-10 shrink-0 rounded-lg object-cover" loading="lazy" /> : <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted"><Music2 className="size-4" /></span>}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{t.title}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {t.artist} · {fmt(t.duration)}{t.source === "jamendo" ? " · Jamendo" : ""}
                </p>
              </div>
              <button onClick={() => music.queueFound(t)} aria-label={`Add ${t.title} to the list`} className="grid size-8 shrink-0 place-items-center rounded-full border">
                <Plus className="size-4" />
              </button>
              <button onClick={() => music.playFound(t)} aria-label={`Play ${t.title} for everyone`} className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background">
                <Play className="size-4" />
              </button>
            </li>
          ))}
      </ul>
      <p className="text-[11px] text-muted-foreground">
        Music from{" "}
        <a href="https://audius.co" target="_blank" rel="noreferrer" className="underline">
          Audius
        </a>{" "}
        and{" "}
        <a href="https://www.jamendo.com" target="_blank" rel="noreferrer" className="underline">
          Jamendo
        </a>
        , by independent artists.
      </p>
    </div>
  );
}

type PersonalResult = { id: string; title: string; artist: string; artwork: string | null; url: string; preview?: string | null };

/** Search Apple Music or Spotify and play the song in their player, here, just for me. */
function PersonalSearch({ onPlay }: { onPlay: (url: string) => void }) {
  const [service, setService] = React.useState<"apple" | "spotify">("apple");
  const [q, setQ] = React.useState("");
  const [state, setState] = React.useState<{ loading: boolean; results: PersonalResult[]; error?: string; notSetUp?: boolean; searched?: string }>({ loading: false, results: [] });
  const term = q.trim();
  // Apple songs play as a 30-second preview right here (Apple's embedded player often won't play inside other apps).
  const [preview, setPreview] = React.useState<PersonalResult | null>(null);
  const run = React.useCallback(async (svc: "apple" | "spotify", query: string) => {
    if (!query) return setState({ loading: false, results: [] });
    setState((s) => ({ ...s, loading: true, error: undefined, notSetUp: false }));
    try {
      const res = await fetch(`/api/music/personal?service=${svc}&q=${encodeURIComponent(query)}`);
      const out = await res.json();
      if (out?.error?.code === "not_configured") return setState({ loading: false, results: [], notSetUp: true, searched: query });
      if (!res.ok) throw new Error(out?.error?.message ?? "Search failed");
      setState({ loading: false, results: out.results, searched: query });
    } catch (e) {
      setState({ loading: false, results: [], error: (e as Error).message, searched: query });
    }
  }, []);
  const openOutside = service === "spotify" ? `https://open.spotify.com/search/${encodeURIComponent(term)}` : `https://music.apple.com/search?term=${encodeURIComponent(term)}`;
  return (
    <div className="space-y-2">
      <p className="text-sm font-bold">Find a song</p>
      <div role="tablist" aria-label="Music service" className="grid grid-cols-2 gap-2">
        {(["apple", "spotify"] as const).map((s) => (
          <button
            key={s}
            role="tab"
            aria-selected={service === s}
            onClick={() => (setService(s), run(s, term))}
            className={cn("rounded-full py-2 text-sm font-bold", service === s ? (s === "spotify" ? "bg-[#1DB954] text-black" : "bg-[#FA2D48] text-white") : "border text-muted-foreground")}
          >
            {s === "spotify" ? "Spotify" : "Apple Music"}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run(service, term);
        }}
        className="flex items-center gap-2 rounded-full border bg-background px-3 focus-within:border-foreground"
      >
        <Search className="size-4 shrink-0 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" placeholder="Song or artist" aria-label="Song or artist" className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none md:text-sm" />
        {q && (
          <button type="button" aria-label="Clear" onClick={() => (setQ(""), setState({ loading: false, results: [] }))} className="text-muted-foreground">
            <X className="size-4" />
          </button>
        )}
      </form>
      {state.loading && (
        <p className="flex items-center gap-2 py-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Searching…
        </p>
      )}
      {(state.notSetUp || state.error) && (
        <div className="space-y-2 rounded-2xl bg-muted p-3 text-xs">
          <p>{state.notSetUp ? "Spotify search isn’t switched on in this app yet. You can still search in Spotify and paste the link below." : `Couldn’t search right now. ${state.error}`}</p>
          {term && (
            <a href={openOutside} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-bold underline">
              <ExternalLink className="size-3.5" /> Search in {service === "spotify" ? "Spotify" : "Apple Music"}
            </a>
          )}
        </div>
      )}
      {!state.loading && !state.error && !state.notSetUp && state.searched && state.results.length === 0 && <p className="py-2 text-sm text-muted-foreground">No songs found. Try another name.</p>}
      {preview && (
        <div className="space-y-2 rounded-2xl bg-accent/40 p-3">
          <div className="flex items-center gap-2">
            {preview.artwork ? <img src={preview.artwork} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : <Music2 className="size-5" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{preview.title}</p>
              <p className="truncate text-xs">{preview.artist} · 30-second preview</p>
            </div>
            <button onClick={() => setPreview(null)} aria-label="Close preview" className="grid size-8 shrink-0 place-items-center rounded-full border">
              <X className="size-4" />
            </button>
          </div>
          <audio key={preview.id} src={preview.preview!} controls autoPlay className="w-full" onError={() => toast.error("Couldn’t play this preview. Try “Full song in Apple Music”.")} />
          <a href={preview.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold underline">
            <ExternalLink className="size-3.5" /> Full song in Apple Music
          </a>
        </div>
      )}
      <ul className="max-h-72 space-y-1 overflow-y-auto">
        {!state.loading &&
          state.results.map((r) => (
            <li key={r.id}>
              <button onClick={() => (r.preview ? setPreview(r) : (setPreview(null), onPlay(r.url)))} aria-label={`Play ${r.title} just for me`} className="flex w-full items-center gap-2 rounded-xl p-1.5 text-left hover:bg-muted">
                {r.artwork ? <img src={r.artwork} alt="" className="size-10 shrink-0 rounded-lg object-cover" loading="lazy" /> : <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-muted"><Music2 className="size-4" /></span>}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.artist}</span>
                </span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground text-background">
                  <Play className="size-4" />
                </span>
              </button>
            </li>
          ))}
      </ul>
    </div>
  );
}
