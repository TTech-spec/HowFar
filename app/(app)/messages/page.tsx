"use client";
import * as React from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion } from "framer-motion";
import { Bell, Mail, MessageCircle, Send, Smartphone, Users, Braces, CalendarClock } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app/page-header";
import { SectionLabel as SL } from "@/components/app/zora";
import { Chip } from "@/components/app/flow";
import { fmtDay } from "@/lib/zora";
const SectionLabel = ({ children, className }: { children: React.ReactNode; className?: string }) => <SL className={`mb-2 ${className ?? ""}`}>{children}</SL>;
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
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { fbApi } from "@/lib/firebase/api";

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
    if (isFirebaseConfigured) return void (user && fbApi<{ rows: Sent[] }>("/api/host?get=messages").then((j) => setHistory(j.rows)).catch(() => {}));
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
  const preview = (v.body || "Your message preview appears here.").replace("{{invitee_name}}", "Amina").replace("{{start_time}}", "7:00 PM").replace("{{join_link}}", "zora.app/j/x7k2");

  function insertVar(token: string) {
    const el = bodyRef.current;
    const cur = form.getValues("body");
    const pos = el?.selectionStart ?? cur.length;
    form.setValue("body", cur.slice(0, pos) + token + cur.slice(pos), { shouldValidate: true });
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-3rem)] max-w-2xl flex-col lg:mx-0 lg:min-h-0">
      <PageHeader title="Messages" description="Send a note to the people who book you" />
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
          className="flex flex-1 flex-col"
          noValidate
        >
          <FormField
            control={form.control}
            name="audience"
            render={({ field }) => (
              <FormItem>
                <SectionLabel>Who it’s for</SectionLabel>
                <div className="flex flex-wrap gap-2">
                  {audiences.map((a) => (
                    <Chip type="button" key={a.v} selected={field.value === a.v} onClick={() => field.onChange(a.v)}>
                      {a.label} · {a.n.toLocaleString()}
                    </Chip>
                  ))}
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="channels"
            render={({ field }) => (
              <FormItem className="mt-5">
                <SectionLabel>Send by</SectionLabel>
                <div className="flex flex-wrap gap-2">
                  {channels.map((c) => {
                    const on = field.value.includes(c.id);
                    return (
                      <Chip type="button" key={c.id} selected={on} aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter((x) => x !== c.id) : [...field.value, c.id])} className="flex items-center gap-2">
                        <c.icon className="size-4" /> {c.label}
                      </Chip>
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
              <FormItem className="mt-5">
                <div className="flex items-center justify-between">
                  <SectionLabel>Message</SectionLabel>
                  <WriteWithAI onInsert={(t) => form.setValue("body", t, { shouldValidate: true })} />
                </div>
                <FormControl>
                  <textarea
                    {...field}
                    ref={(el) => {
                      field.ref(el);
                      bodyRef.current = el;
                    }}
                    rows={6}
                    placeholder="Write your note…"
                    className="w-full resize-none rounded-lg bg-surface p-4 text-base outline-none placeholder:text-ink-muted"
                  />
                </FormControl>
                <div className="flex flex-wrap items-center gap-1.5">
                  {variables.map((t) => (
                    <button type="button" key={t} onClick={() => insertVar(t)} className="rounded-full bg-surface-sunk px-2.5 py-1 text-xs font-semibold text-ink-muted">
                      {t.replace(/[{}]/g, "").replace(/_/g, " ")}
                    </button>
                  ))}
                  <span className="ml-auto text-[13px] text-ink-muted tabular-nums">{(v.body ?? "").length}/1000</span>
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
                <FormItem className="mt-5">
                  <SectionLabel>Email subject</SectionLabel>
                  <FormControl>
                    <input {...field} placeholder="Optional. Otherwise the first line is used." className="h-14 w-full rounded-lg bg-surface px-[18px] text-base outline-none placeholder:text-ink-muted" />
                  </FormControl>
                </FormItem>
              )}
            />
          )}

          {(v.body ?? "").trim() && (
            <>
              <SectionLabel className="mt-5">How it reads</SectionLabel>
              <p className="mt-2 rounded-lg rounded-tl-sm bg-success-soft p-4 text-[15px] leading-snug whitespace-pre-wrap">{preview}</p>
            </>
          )}

          {history.length > 0 && <SectionLabel className="mt-6">Sent before</SectionLabel>}
          <div>
            {history.map((r) => (
              <div key={r.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-base font-medium">{r.subject || r.body.slice(0, 40)}</p>
                  <p className="text-[13px] text-ink-muted">Reached {r.delivered} of {r.recipients} · {fmtDay(r.created_at)}</p>
                </div>
                <Badge variant="success">Sent</Badge>
              </div>
            ))}
          </div>

          <div className="callbar-stick sticky bottom-0 mt-auto bg-background pt-6 pb-2 lg:static lg:max-w-sm">
            <Button type="submit" size="xl" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Sending…" : "Send now"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
