"use client";
import * as React from "react";
import Link from "next/link";
import { Check, Copy, Link2, Share2, Video } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { meetingUrl, startInstantMeeting } from "@/lib/meetings";

/** Create a meeting link to send to people: name and time are optional. */
export function CreateLink({ hostId, onCreated, children }: { hostId: string | null; onCreated?: () => void; children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [when, setWhen] = React.useState("");
  const [saving, setSaving] = React.useState(false);
  const [room, setRoom] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const url = room ? meetingUrl(room) : "";

  function reset(o: boolean) {
    setOpen(o);
    if (!o) {
      setTitle("");
      setWhen("");
      setRoom(null);
      setCopied(false);
    }
  }
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!hostId) return void toast.error("Log in to create a meeting link");
    setSaving(true);
    try {
      setRoom(await startInstantMeeting(hostId, title.trim() || "Meeting", when ? new Date(when) : null));
      onCreated?.();
    } catch (err) {
      toast.error("Couldn’t create the link", { description: (err as Error).message });
    } finally {
      setSaving(false);
    }
  }
  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Link copied");
  }
  async function share() {
    const text = when ? `${title || "Meeting"} · ${new Date(when).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}` : title || "Join my HowFar meeting";
    if (navigator.share) await navigator.share({ title: title || "HowFar meeting", text, url }).catch(() => {});
    else copy();
  }

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        {!room ? (
          <form onSubmit={create} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Create a meeting link</DialogTitle>
              <DialogDescription>Anyone with the link can join. No account needed.</DialogDescription>
            </DialogHeader>
            <div className="grid gap-1.5">
              <Label htmlFor="cl-title">Name (optional)</Label>
              <Input id="cl-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Team catch-up" maxLength={80} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="cl-when">When (optional)</Label>
              <Input id="cl-when" type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
            </div>
            <Button type="submit" disabled={saving}>
              <Link2 /> {saving ? "Creating…" : "Create link"}
            </Button>
          </form>
        ) : (
          <div className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Your link is ready</DialogTitle>
              <DialogDescription>Send it to anyone you want to meet.</DialogDescription>
            </DialogHeader>
            <button onClick={copy} className="flex items-center gap-2 rounded-xl border-[1.5px] bg-muted/50 px-3 py-3 text-left">
              <span className="min-w-0 flex-1 truncate font-mono text-sm">{url.replace(/^https?:\/\//, "")}</span>
              {copied ? <Check className="size-4 shrink-0 text-success" /> : <Copy className="size-4 shrink-0" />}
            </button>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={share}>
                <Share2 /> Share
              </Button>
              <Button asChild>
                <Link href={`/room/${room}`}>
                  <Video /> Join now
                </Link>
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
