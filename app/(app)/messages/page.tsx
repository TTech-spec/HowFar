"use client";
import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Bell, Mail, MessageCircle, Send, Smartphone, Users, Braces, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { WriteWithAI } from "@/components/app/write-with-ai";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useBookings, useSession } from "@/lib/data";
import { getSupabase } from "@/lib/supabase/client";

const channels = [
  { id: "whatsapp", label: "WhatsApp", icon: MessageCircle, cost: 1 },
  { id: "sms", label: "SMS", icon: Smartphone, cost: 1 },
  { id: "email", label: "Email", icon: Mail, cost: 0 },
] as const;

const schema = z.object({
  audience: z.string().min(1, "Pick who should receive this"),
  channels: z.array(z.string()).min(1, "Choose at least one channel"),
  subject: z.string().max(80).optional(),
  body: z.string().min(10, "Message is too short").max(1000, "Keep it under 1,000 characters for SMS/WhatsApp"),
  schedule: z.enum(["now", "later"]),
});
type Values = z.infer<typeof schema>;

const audienceLabels = [
  { v: "all", label: "Everyone who booked you" },
  { v: "upcoming", label: "People with an upcoming booking" },
  { v: "past", label: "People you’ve met before" },
] as const;
type Sent = { id: string; subject: string | null; body: string; recipients: number; delivered: number; created_at: string };

const variables = ["{{invitee_name}}", "{{start_time}}", "{{join_link}}"];

export default function MessagesPage() {
  const { profile, user } = useSession();
  const org = profile?.full_name || "You";
  const { rows: bookings } = useBookings();
  const [history, setHistory] = React.useState<Sent[]>([]);
  const loadHistory = React.useCallback(() => {
    const supabase = getSupabase();
    if (!supabase || !user) return;
    supabase
      .from("messages_sent")
      .select("id, subject, body, recipients, delivered, created_at")
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data }) => setHistory((data as Sent[]) ?? []));
  }, [user]);
  React.useEffect(loadHistory, [loadHistory]);
  const uniq = (list: typeof bookings) => new Set(list.map((b) => b.email.toLowerCase())).size;
  const live = bookings.filter((b) => b.status !== "cancelled");
  const counts = {
    all: uniq(live),
    upcoming: uniq(live.filter((b) => Date.parse(b.start) > Date.now())),
    past: uniq(live.filter((b) => Date.parse(b.start) <= Date.now())),
  };
  const audiences = audienceLabels.map((a) => ({ ...a, n: counts[a.v] }));
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { audience: "all", channels: ["whatsapp", "email"], subject: "", body: "", schedule: "now" },
  });
  const v = useWatch({ control: form.control });
  const bodyRef = React.useRef<HTMLTextAreaElement | null>(null);
  const preview = (v.body || "Your message preview appears here.").replace("{{invitee_name}}", "Amina").replace("{{start_time}}", "7:00 PM").replace("{{join_link}}", "howfar.app/j/x7k2");

  function insertVar(token: string) {
    const el = bodyRef.current;
    const cur = form.getValues("body");
    const pos = el?.selectionStart ?? cur.length;
    form.setValue("body", cur.slice(0, pos) + token + cur.slice(pos), { shouldValidate: true });
  }

  return (
    <div>
      <PageHeader title="Messages" description="Send announcements to the people who book you, over WhatsApp, SMS and email." />
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(async (vals) => {
            const res = await fetch("/api/messages/send", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ audience: vals.audience, channels: vals.channels, subject: vals.subject || undefined, body: vals.body }),
            });
            const out = await res.json().catch(() => ({}));
            if (!res.ok) {
              toast.error(res.status === 401 ? "Log in to send messages" : "Couldn’t send", { description: out?.error?.message });
              return;
            }
            const skipped = (out.skippedChannels as string[] | undefined)?.length ? ` Not set up yet: ${out.skippedChannels.join(", ")}.` : "";
            toast.success(`Sent to ${out.delivered} of ${out.recipients} people`, { description: skipped || undefined });
            form.reset({ ...vals, body: "" });
            loadHistory();
          })}
          className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]"
          noValidate
        >
          <Card>
            <CardHeader>
              <CardTitle>New broadcast</CardTitle>
              <CardDescription>Times are sent in each recipient&apos;s own timezone.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
              <FormField
                control={form.control}
                name="audience"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>To</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger>
                          <Users className="size-4 text-muted-foreground" />
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {audiences.map((a) => (
                          <SelectItem key={a.v} value={a.v}>
                            {a.label} · {a.n.toLocaleString()}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="channels"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Channels</FormLabel>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {channels.map((c) => {
                        const on = field.value.includes(c.id);
                        return (
                          <motion.button
                            whileTap={{ scale: 0.96 }}
                            type="button"
                            key={c.id}
                            aria-pressed={on}
                            onClick={() => field.onChange(on ? field.value.filter((x) => x !== c.id) : [...field.value, c.id])}
                            className={cn(
                              "flex items-center gap-2 rounded-xl border p-3 text-sm font-medium transition-colors",
                              on ? "border-primary bg-secondary text-foreground ring-1 ring-primary" : "bg-card text-muted-foreground hover:bg-muted"
                            )}
                          >
                            <c.icon className={cn("size-4", on && "text-primary")} /> {c.label}
                          </motion.button>
                        );
                      })}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="body"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel>Message</FormLabel>
                      <WriteWithAI onInsert={(t) => form.setValue("body", t, { shouldValidate: true })} />
                    </div>
                    <FormControl>
                      <Textarea
                        {...field}
                        ref={(el) => {
                          field.ref(el);
                          bodyRef.current = el;
                        }}
                        className="min-h-40"
                        placeholder="Write your announcement…"
                      />
                    </FormControl>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Braces className="size-3.5 text-muted-foreground" />
                      {variables.map((t) => (
                        <button type="button" key={t} onClick={() => insertVar(t)} className="rounded-md bg-muted px-2 py-0.5 font-mono text-[11px] hover:bg-secondary">
                          {t}
                        </button>
                      ))}
                      <span className="ml-auto text-xs text-muted-foreground tabular-nums">{(v.body ?? "").length}/1000</span>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {(v.channels ?? []).includes("email") && (
                <FormField
                  control={form.control}
                  name="subject"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email subject</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Optional" />
                      </FormControl>
                      <FormDescription>The first line of the message is used if you leave this empty.</FormDescription>
                    </FormItem>
                  )}
                />
              )}
              <div className="flex flex-col gap-2 border-t pt-4 sm:flex-row sm:items-center">
                <div className="text-sm text-muted-foreground">
                  Each person gets one message per channel. Use {"{{invitee_name}}"} to greet them by name.
                </div>
                <div className="flex gap-2 sm:ml-auto">
                  <Button type="submit" className="flex-1 sm:flex-none">
                    <Send /> Send now
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Phone preview */}
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">WhatsApp preview</p>
            <div className="mx-auto w-full max-w-[320px] rounded-[2rem] border-8 border-foreground/90 bg-[#e8e1d6] p-3 shadow-xl dark:bg-[#0b141a]">
              <div className="mb-3 flex items-center gap-2 rounded-xl bg-primary px-3 py-2 text-primary-foreground">
                <div className="grid size-7 place-items-center rounded-full bg-accent text-xs font-bold text-accent-foreground">{org[0]}</div>
                <div className="text-xs">
                  <div className="font-semibold">{org}</div>
                  <div className="opacity-75">Business account</div>
                </div>
              </div>
              <motion.div key={preview.length > 0 ? "x" : "y"} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="ml-auto max-w-[88%] rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-[13px] whitespace-pre-wrap text-black shadow-sm dark:bg-[#005c4b] dark:text-white">
                {preview}
                <div className="mt-1 text-right text-[10px] opacity-60">19:02 ✓✓</div>
              </motion.div>
            </div>
            <Card>
              <CardContent className="space-y-2 p-4 text-sm">
                <div className="font-medium">Recent</div>
                {history.length === 0 && <p className="text-xs text-muted-foreground">Messages you send show up here.</p>}
                {history.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 border-t pt-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm">{r.subject || r.body.slice(0, 40)}</div>
                      <div className="text-xs text-muted-foreground">
                        Delivered {r.delivered} / {r.recipients} · {new Date(r.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}
                      </div>
                    </div>
                    <Badge variant="success">Sent</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </form>
      </Form>
    </div>
  );
}
