"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const tones = ["Formal", "Warm", "Pidgin"] as const;

const samples: Record<(typeof tones)[number], string> = {
  Formal:
    "Dear {{invitee_name}},\n\nThis is a reminder that our Friday prayer meeting begins at {{start_time}}. You can join from your phone using this link: {{join_link}}.\n\nWe look forward to praying with you.",
  Warm:
    "Hi {{invitee_name}} 👋🏾\n\nJust a gentle reminder — Friday prayer starts at {{start_time}}. Tap here to join (works on low data too): {{join_link}}\n\nCan't wait to see you there! 🙏",
  Pidgin:
    "How far {{invitee_name}}! 👋🏾\n\nNo forget say Friday prayer go start by {{start_time}}. Just tap dis link join from your phone: {{join_link}}\n\nWe dey wait for you o! 🙏",
};

/**
 * AI writing assistant (AI v1). Human-in-the-loop: drafts are inserted into the
 * composer for editing — never auto-sent (spec AI §1.3).
 */
export function WriteWithAI({ onInsert, trigger }: { onInsert: (text: string) => void; trigger?: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const [tone, setTone] = React.useState<(typeof tones)[number]>("Warm");
  const [prompt, setPrompt] = React.useState("Write a reminder for our Friday prayer meeting");
  const [loading, setLoading] = React.useState(false);
  const [draft, setDraft] = React.useState("");

  async function generate() {
    setLoading(true);
    setDraft("");
    try {
      const res = await fetch("/api/ai/draft", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ instruction: prompt, tone }) });
      const body = await res.json();
      if (res.ok) setDraft(body.draft);
      else if (res.status === 503) setDraft(samples[tone]); // AI not set up: show a sample so the flow still works
      else toast.error("Couldn’t write a draft", { description: body?.error?.message });
    } catch {
      toast.error("Couldn’t reach HowFar. Try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" size="sm" className="border-primary/30 text-primary">
            <Sparkles /> Write with AI
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="size-5 text-primary" /> Write with AI
          </DialogTitle>
          <DialogDescription>Describe the message. You&apos;ll review and edit before anything is sent.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor="ai-prompt">Instruction</Label>
          <Textarea id="ai-prompt" value={prompt} onChange={(e) => setPrompt(e.target.value)} className="min-h-16" />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">Tone</span>
          {tones.map((t) => (
            <button
              key={t}
              onClick={() => setTone(t)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                tone === t ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"
              )}
            >
              {t === "Warm" ? "Warm Nigerian English" : t}
            </button>
          ))}
          <Button size="sm" onClick={generate} disabled={loading} className="ml-auto">
            {loading ? <Loader2 className="animate-spin" /> : <Sparkles />} {draft ? "Regenerate" : "Generate"}
          </Button>
        </div>
        <AnimatePresence mode="wait">
          {(loading || draft) && (
            <motion.div key={draft ? "d" : "l"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {loading ? (
                <div className="space-y-2 rounded-xl border bg-muted/40 p-4">
                  {[90, 75, 82, 40].map((w, i) => (
                    <div key={i} className="h-3 animate-pulse rounded bg-muted" style={{ width: `${w}%` }} />
                  ))}
                </div>
              ) : (
                <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} className="min-h-40 bg-secondary/40 font-[450]" aria-label="AI draft" />
              )}
            </motion.div>
          )}
        </AnimatePresence>
        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!draft}
            onClick={() => {
              onInsert(draft);
              setOpen(false);
            }}
          >
            Insert draft
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
