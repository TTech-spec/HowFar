"use client";
/**
 * Room music: whoever presses play streams a song from their device into the call,
 * so everyone hears it. The player controls the volume for the whole room; each
 * listener can also mute the music just for themselves (saves data too).
 */
import * as React from "react";
import { useDataChannel, useLocalParticipant, useRemoteParticipants, useRoomContext } from "@livekit/components-react";
import { RoomEvent, Track, type LocalTrackPublication, type RemoteTrackPublication } from "livekit-client";
import { Music2, Pause, Play, SkipForward, Trash2, Upload, Volume2, VolumeX } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Song = { id: string; title: string; url: string };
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
      if (el.src !== song.url) el.src = song.url;
      await el.play();
      setIndex(i);
      setPlaying(true);
      announce({ title: song.title, by: localParticipant.name || "Someone", playing: true });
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
  return { queue, index, playing, volume, progress, nowPlaying, iAmPlaying, mutedForMe, setMutedForMe, playAt, pause, next, stop, setVolume, addFiles, remove };
}

export type RoomMusic = ReturnType<typeof useRoomMusic>;

const fmt = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}` : "0:00");

export function MusicPanel({ music }: { music: RoomMusic }) {
  const fileRef = React.useRef<HTMLInputElement>(null);
  const { queue, index, playing, volume, progress, nowPlaying, iAmPlaying } = music;
  return (
    <div className="flex-1 space-y-4 overflow-y-auto p-3">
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

      <div className="space-y-2">
        <p className="text-sm font-bold">Play music for everyone</p>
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
                <span className="truncate">{s.title}</span>
              </button>
              <button onClick={() => music.remove(s.id)} aria-label={`Remove ${s.title}`} className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-muted">
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ol>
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
