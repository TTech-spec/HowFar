"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowBigUp,
  Check,
  Hand,
  MicOff,
  Music2,
  Pause,
  Pin,
  Play,
  Repeat,
  Send,
  Shuffle,
  SkipBack,
  SkipForward,
  Smile,
  Timer,
  Volume2,
  X,
  Crown,
  ShieldCheck,
  Lock,
} from "lucide-react";
import { chat as seedChat, playlist, poll as seedPoll, questions as seedQs } from "@/lib/mock-data";
import { cn, initials } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";

export function ChatPanel() {
  const [msgs, setMsgs] = React.useState(seedChat);
  const [draft, setDraft] = React.useState("");
  const endRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs.length]);
  const pinned = msgs.find((m) => m.pinned);
  return (
    <div className="flex h-full flex-col">
      {pinned && (
        <div className="m-3 mb-0 flex gap-2 rounded-lg bg-primary/10 p-2.5 text-xs">
          <Pin className="size-3.5 shrink-0 text-primary" />
          <span>
            <b>{pinned.who}:</b> {pinned.text}
          </span>
        </div>
      )}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {msgs.map((m) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-2">
            <Avatar className="size-7">
              <AvatarFallback className={cn("text-[10px]", m.role === "host" && "bg-accent text-accent-foreground")}>{initials(m.who)}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs">
                <span className="font-semibold">{m.who}</span>
                {m.role === "host" && <Badge variant="accent" className="px-1.5 py-0 text-[10px]">Host</Badge>}
                <span className="text-muted-foreground">{m.time}</span>
              </div>
              <p className="text-sm break-words">{m.text}</p>
            </div>
          </motion.div>
        ))}
        <div ref={endRef} />
      </div>
      <form
        className="flex items-center gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!draft.trim()) return;
          setMsgs((m) => [...m, { id: String(Date.now()), who: "You", text: draft, time: "now", role: "member" }]);
          setDraft("");
        }}
      >
        <Button type="button" variant="ghost" size="icon-sm" aria-label="Emoji">
          <Smile />
        </Button>
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Message everyone" aria-label="Chat message" />
        <Button size="icon" type="submit" aria-label="Send">
          <Send />
        </Button>
      </form>
      <p className="px-3 pb-2 text-[10px] text-muted-foreground">Slow mode: 1 message every 5s · DMs off (minors present)</p>
    </div>
  );
}

export function QAPanel() {
  const [qs, setQs] = React.useState(seedQs);
  const [voted, setVoted] = React.useState<string[]>([]);
  const [sort, setSort] = React.useState<"votes" | "new">("votes");
  const sorted = [...qs].filter((q) => q.status !== "new").sort((a, b) => (sort === "votes" ? b.votes - a.votes : 0));
  const live = qs.find((q) => q.status === "live");
  return (
    <div className="flex h-full flex-col">
      {live && (
        <div className="m-3 mb-0 rounded-xl border border-accent bg-accent/15 p-3">
          <div className="mb-1 text-[10px] font-semibold tracking-wider text-accent-foreground uppercase dark:text-accent">Now answering</div>
          <p className="text-sm font-medium">{live.text}</p>
        </div>
      )}
      <div className="flex items-center gap-2 px-3 pt-3 text-xs">
        {(["votes", "new"] as const).map((s) => (
          <button key={s} onClick={() => setSort(s)} className={cn("rounded-full px-2.5 py-1", sort === s ? "bg-foreground text-background" : "bg-muted")}>
            {s === "votes" ? "Top" : "Newest"}
          </button>
        ))}
        <span className="ml-auto text-muted-foreground">1 awaiting moderation</span>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        <AnimatePresence>
          {sorted.map((q) => {
            const has = voted.includes(q.id);
            return (
              <motion.div layout key={q.id} className="flex gap-3 rounded-xl border bg-card p-3">
                <motion.button
                  whileTap={{ scale: 0.85 }}
                  onClick={() => {
                    setVoted((v) => (has ? v.filter((x) => x !== q.id) : [...v, q.id]));
                    setQs((all) => all.map((x) => (x.id === q.id ? { ...x, votes: x.votes + (has ? -1 : 1) } : x)));
                  }}
                  className={cn("flex w-10 shrink-0 flex-col items-center rounded-lg border py-1 text-xs font-semibold tabular-nums", has && "border-primary bg-primary text-primary-foreground")}
                  aria-pressed={has}
                  aria-label="Upvote"
                >
                  <ArrowBigUp className="size-4" />
                  {q.votes}
                </motion.button>
                <div>
                  <p className="text-sm">{q.text}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{q.who}</p>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
      <div className="flex gap-2 border-t p-3">
        <Input placeholder="Ask a question…" aria-label="Question" />
        <Button>Ask</Button>
      </div>
      <label className="flex items-center gap-2 px-3 pb-3 text-xs text-muted-foreground">
        <Switch className="scale-75" /> Ask anonymously
      </label>
    </div>
  );
}

export function PollCard({ compact = false, onClose }: { compact?: boolean; onClose?: () => void }) {
  const [choice, setChoice] = React.useState<number | null>(null);
  const [poll, setPoll] = React.useState(seedPoll);
  const total = poll.options.reduce((a, o) => a + o.votes, 0);
  return (
    <div className={cn("rounded-2xl border bg-card p-4 text-card-foreground shadow-xl", compact && "shadow-none")}>
      <div className="mb-3 flex items-center gap-2">
        <Badge variant="info">Live poll</Badge>
        <span className="flex items-center gap-1 text-xs text-muted-foreground">
          <Timer className="size-3.5" /> 0:42
        </span>
        {onClose && (
          <Button variant="ghost" size="icon-sm" className="ml-auto" onClick={onClose} aria-label="Hide poll">
            <X />
          </Button>
        )}
      </div>
      <p className="mb-3 font-medium">{poll.question}</p>
      <div className="space-y-2">
        {poll.options.map((o, i) => {
          const pct = Math.round((o.votes / total) * 100);
          return (
            <button
              key={o.label}
              onClick={() => {
                if (choice !== null) return;
                setChoice(i);
                setPoll((p) => ({ ...p, options: p.options.map((x, j) => (j === i ? { ...x, votes: x.votes + 1 } : x)) }));
              }}
              className={cn("relative w-full overflow-hidden rounded-lg border p-3 text-left text-sm transition-colors", choice === null ? "hover:border-primary" : "", choice === i && "border-primary")}
            >
              {choice !== null && (
                <motion.span initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.5 }} className="absolute inset-y-0 left-0 bg-primary/15" />
              )}
              <span className="relative flex items-center justify-between">
                <span className="flex items-center gap-2">
                  {choice === i && <Check className="size-4 text-primary" />} {o.label}
                </span>
                {choice !== null && <span className="font-semibold tabular-nums">{pct}%</span>}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{total} votes · results update every second</p>
    </div>
  );
}

const people = [
  { n: "Pastor Grace", role: "Host" },
  { n: "Ada Nnamdi", role: "Register Keeper" },
  { n: "Kunle Afolabi", role: "Music Operator" },
  { n: "Grace Eze", role: "Attendee", hand: 1 },
  { n: "Femi Daniels", role: "Attendee", hand: 2 },
  { n: "Sade Johnson", role: "Attendee" },
  { n: "Musa Ibrahim", role: "Attendee" },
  { n: "Yemi Alade", role: "Attendee" },
];

export function PeoplePanel() {
  const [hands, setHands] = React.useState(people.filter((p) => p.hand).map((p) => p.n));
  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {hands.length > 0 && (
        <div className="border-b p-3">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold">
            <Hand className="size-3.5 text-accent-foreground dark:text-accent" /> Raised hands · in order
          </div>
          <AnimatePresence>
            {hands.map((h, i) => (
              <motion.div key={h} layout exit={{ opacity: 0, x: 20 }} className="flex items-center gap-2 py-1.5">
                <span className="w-4 text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="flex-1 text-sm">{h}</span>
                <Button size="sm" variant="secondary" onClick={() => setHands((x) => x.filter((y) => y !== h))}>
                  Let speak
                </Button>
                <Button size="icon-sm" variant="ghost" aria-label="Lower hand" onClick={() => setHands((x) => x.filter((y) => y !== h))}>
                  <X />
                </Button>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
      <div className="flex items-center justify-between p-3 text-xs">
        <span className="font-semibold">In the room · 214</span>
        <Badge variant="success">Present 42 / Expected 60</Badge>
      </div>
      <ul className="px-1 pb-3">
        {people.map((p) => (
          <li key={p.n} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-muted">
            <Avatar className="size-8">
              <AvatarFallback className="text-[10px]">{initials(p.n)}</AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="text-sm">{p.n}</div>
              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                {p.role === "Host" && <Crown className="size-3" />}
                {p.role === "Register Keeper" && <ShieldCheck className="size-3" />}
                {p.role === "Music Operator" && <Music2 className="size-3" />}
                {p.role}
              </div>
            </div>
            {p.role === "Attendee" && <MicOff className="size-4 text-muted-foreground" />}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex gap-2 border-t p-3">
        <Button variant="outline" size="sm" className="flex-1">
          <MicOff /> Mute all
        </Button>
        <Button variant="outline" size="sm" className="flex-1">
          <Lock /> Lock room
        </Button>
      </div>
    </div>
  );
}

export function MusicPanel({ playing, setPlaying }: { playing: boolean; setPlaying: (v: boolean) => void }) {
  const [track, setTrack] = React.useState(0);
  const [mode, setMode] = React.useState<"worship" | "lobby" | "ambient">("worship");
  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <div className="p-4">
        <div className="mb-3 flex gap-1 rounded-lg bg-muted p-1 text-xs font-medium">
          {(["worship", "lobby", "ambient"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={cn("flex-1 rounded-md py-1.5 capitalize", mode === m && "bg-card shadow-sm")}>
              {m}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <div className="relative grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-primary to-accent">
            <Music2 className="size-6 text-white" />
            {playing && (
              <div className="absolute inset-x-0 bottom-1 flex items-end justify-center gap-0.5">
                {[0, 1, 2, 3].map((i) => (
                  <motion.span key={i} className="w-1 rounded-full bg-white" animate={{ height: [4, 12, 6, 10, 4] }} transition={{ repeat: Infinity, duration: 1, delay: i * 0.12 }} />
                ))}
              </div>
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate font-medium">{playlist[track].title}</div>
            <div className="text-xs text-muted-foreground">{playlist[track].artist}</div>
          </div>
        </div>
        <Slider defaultValue={[35]} className="mt-4" aria-label="Seek" />
        <div className="mt-1 flex justify-between text-[10px] text-muted-foreground tabular-nums">
          <span>1:28</span>
          <span>{playlist[track].duration}</span>
        </div>
        <div className="mt-2 flex items-center justify-center gap-2">
          <Button variant="ghost" size="icon-sm" aria-label="Shuffle">
            <Shuffle />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Previous" onClick={() => setTrack((t) => (t + playlist.length - 1) % playlist.length)}>
            <SkipBack />
          </Button>
          <Button size="icon-lg" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause" : "Play"}>
            {playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}
          </Button>
          <Button variant="ghost" size="icon" aria-label="Next" onClick={() => setTrack((t) => (t + 1) % playlist.length)}>
            <SkipForward />
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label="Repeat">
            <Repeat />
          </Button>
        </div>
      </div>
      <div className="space-y-4 border-t p-4">
        <div>
          <div className="mb-2 flex items-center justify-between text-xs font-medium">
            <span className="flex items-center gap-1.5">
              <Volume2 className="size-3.5" /> Music volume (just for me)
            </span>
          </div>
          <Slider defaultValue={[60]} aria-label="My music volume" />
        </div>
        <label className="flex items-center justify-between text-sm">
          Auto-duck when someone speaks <Switch defaultChecked />
        </label>
        <label className="flex items-center justify-between text-sm">
          Mute music for me <Switch />
        </label>
      </div>
      <div className="border-t p-2">
        <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">Up next</div>
        {playlist.map((p, i) => (
          <button key={p.id} onClick={() => setTrack(i)} className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm hover:bg-muted", i === track && "text-primary")}>
            <span className="w-4 text-xs tabular-nums">{i + 1}</span>
            <span className="flex-1 truncate">{p.title}</span>
            <span className="text-xs text-muted-foreground">{p.duration}</span>
          </button>
        ))}
      </div>
      <p className="px-4 pb-4 text-[10px] text-muted-foreground">Played by the server-side music bot, so it keeps going if the operator drops off. Uploads require rights attestation.</p>
    </div>
  );
}
