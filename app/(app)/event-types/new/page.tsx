"use client";
import { useBack } from "@/lib/nav";
import { useSession } from "@/lib/data";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Clock,
  GripVertical,
  Link2,
  MapPin,
  MessageSquare,
  Music,
  Phone,
  Plus,
  Trash2,
  Users,
  Video,
  Shuffle,
  UsersRound,
  User,
  ClipboardCheck,
  CircleDot,
} from "lucide-react";
import { toast } from "sonner";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { RadioCard, RadioGroup } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { cn, formatMoney } from "@/lib/utils";
import { SectionLabel, ZIcon } from "@/components/app/zora";
import { createEventType } from "@/lib/data";

/** Zod schema mirrors EventType + EventQuestion in the data model (§9). */
const schema = z
  .object({
    title: z.string().min(3, "Give it a title people will recognise"),
    slug: z
      .string()
      .min(3, "At least 3 characters")
      .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only"),
    description: z.string().max(500).optional(),
    duration: z.coerce.number().int().min(5, "Minimum 5 minutes").max(480),
    location: z.enum(["video", "phone", "in-person", "link"]),
    kind: z.enum(["one-on-one", "group", "round-robin", "collective"]),
    capacity: z.coerce.number().int().min(2).max(500).optional(),
    paid: z.boolean(),
    currency: z.enum(["NGN", "GHS", "KES", "ZAR", "USD"]),
    price: z.coerce.number().min(0).optional(),
    requiresApproval: z.boolean(),
    bufferBefore: z.coerce.number().min(0).max(120),
    bufferAfter: z.coerce.number().min(0).max(120),
    minNoticeHours: z.coerce.number().min(0).max(720),
    questions: z.array(z.object({ label: z.string().min(2, "Question can't be empty"), type: z.enum(["text", "dropdown", "checkbox", "file"]), required: z.boolean() })),
    chat: z.boolean(),
    reactions: z.boolean(),
    qa: z.boolean(),
    polls: z.boolean(),
    music: z.boolean(),
    recording: z.boolean(),
    attendance: z.enum(["auto", "manual", "self"]),
  })
  .refine((v) => !v.paid || (v.price ?? 0) > 0, { path: ["price"], message: "Enter a price, or switch to Free" })
  .refine((v) => v.kind !== "group" || (v.capacity ?? 0) >= 2, { path: ["capacity"], message: "Group events need a capacity" });

type Values = z.input<typeof schema>;

const locations = [
  { v: "video", label: "HowFar video", icon: Video, desc: "Audio-first, works on low data" },
  { v: "phone", label: "Phone call", icon: Phone, desc: "You call them, or they call you" },
  { v: "in-person", label: "In person", icon: MapPin, desc: "Add an address" },
  { v: "link", label: "External link", icon: Link2, desc: "Zoom, Meet, Teams…" },
] as const;

const kinds = [
  { v: "one-on-one", label: "One-on-one", icon: User, desc: "1 host, 1 invitee" },
  { v: "group", label: "Group", icon: UsersRound, desc: "Many invitees, set capacity" },
  { v: "round-robin", label: "Round-robin", icon: Shuffle, desc: "Rotate across a team" },
  { v: "collective", label: "Collective", icon: Users, desc: "Panel: all hosts must be free" },
] as const;

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <section>
      <SectionLabel>{title}</SectionLabel>
      {description && <p className="mt-1 text-[13px] leading-snug text-ink-muted">{description}</p>}
      <div className="mt-2 grid gap-5 rounded-lg bg-surface p-4">{children}</div>
    </section>
  );
}

function ToggleRow({ icon: Icon, label, desc, checked, onChange }: { icon: React.ComponentType<{ className?: string }>; label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-3.5">
      <Icon className="size-5 shrink-0 text-ink-muted" />
      <span className="flex-1">
        <span className="block text-base">{label}</span>
        <span className="block text-[13px] text-ink-muted">{desc}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

export default function NewEventTypePage() {
  const { profile } = useSession();
  const handle = profile?.username ?? "you";
  const router = useRouter();
  const back = useBack("/event-types");
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: "Intro chat",
      slug: "intro",
      description: "A focused hour to work through your goals. Come with one challenge you want to solve.",
      duration: 60,
      location: "video",
      kind: "one-on-one",
      capacity: 20,
      paid: true,
      currency: "NGN",
      price: 25000,
      requiresApproval: false,
      bufferBefore: 10,
      bufferAfter: 10,
      minNoticeHours: 12,
      questions: [{ label: "What would you like to focus on?", type: "text", required: true }],
      chat: true,
      reactions: true,
      qa: false,
      polls: false,
      music: true,
      recording: false,
      attendance: "auto",
    },
    mode: "onTouched",
  });
  const { fields, append, remove } = useFieldArray({ control: form.control, name: "questions" });
  const v = useWatch({ control: form.control });

  async function onSubmit(values: Values) {
    const p = schema.parse(values);
    try {
      const { live } = await createEventType({
        ...p,
        questions: p.questions,
        settings: { chat: p.chat, reactions: p.reactions, qa: p.qa, polls: p.polls, music: p.music, recording: p.recording, attendance: p.attendance },
      });
      toast.success(`"${p.title}" is live`, { description: live ? "Share the link from your event types." : "Demo mode: log in to save it for real." });
      router.push("/event-types");
    } catch (e) {
      toast.error("Couldn’t save the event type", { description: (e as Error).message });
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mx-auto max-w-2xl lg:mx-0">
        <button type="button" onClick={back} aria-label="Back" className="-ml-2.5 grid size-11 place-items-center">
          <ZIcon name="back" />
        </button>
        <p className="mt-4 text-sm text-ink-muted">A link people can book</p>
        <h1 className="mt-1 mb-5 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">New meeting type</h1>

        <div>
          <div className="space-y-5">
            <Section title="Basics">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input
                        {...field}
                        onChange={(e) => {
                          field.onChange(e);
                          if (!form.formState.dirtyFields.slug)
                            form.setValue("slug", e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""));
                        }}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Link</FormLabel>
                    <div className="flex items-center overflow-hidden rounded-lg border border-input bg-card shadow-xs focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25">
                      <span className="border-r bg-muted px-3 py-2 text-sm text-muted-foreground">howfar.app/{handle}/</span>
                      <FormControl>
                        <input {...field} className="h-10 min-w-0 flex-1 bg-transparent px-3 text-base outline-none md:text-sm" />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="duration"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Duration</FormLabel>
                    <div className="flex flex-wrap gap-2">
                      {[15, 30, 45, 60, 90].map((d) => (
                        <button
                          type="button"
                          key={d}
                          onClick={() => field.onChange(d)}
                          className={cn(
                            "h-9 rounded-lg border px-3 text-sm font-medium transition-colors",
                            Number(field.value) === d ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted"
                          )}
                        >
                          {d} min
                        </button>
                      ))}
                      <FormControl>
                        <Input type="number" inputMode="numeric" className="h-9 w-24" value={field.value as number} onChange={field.onChange} aria-label="Custom duration" />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>

            <Section title="Where & who" description="How the meeting happens and how many people can book.">
              <FormField
                control={form.control}
                name="location"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Location</FormLabel>
                    <RadioGroup value={field.value} onValueChange={field.onChange} className="grid-cols-1 sm:grid-cols-2">
                      {locations.map((l) => (
                        <RadioCard key={l.v} value={l.v}>
                          <l.icon className="mt-0.5 size-5 text-primary" />
                          <span>
                            <span className="block text-sm font-medium">{l.label}</span>
                            <span className="block text-xs text-muted-foreground">{l.desc}</span>
                          </span>
                        </RadioCard>
                      ))}
                    </RadioGroup>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="kind"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Booking kind</FormLabel>
                    <RadioGroup value={field.value} onValueChange={field.onChange} className="grid-cols-2 lg:grid-cols-4">
                      {kinds.map((k) => (
                        <RadioCard key={k.v} value={k.v} className="flex-col gap-2 p-3">
                          <k.icon className="size-5 text-primary" />
                          <span>
                            <span className="block text-sm font-medium">{k.label}</span>
                            <span className="block text-xs text-muted-foreground">{k.desc}</span>
                          </span>
                        </RadioCard>
                      ))}
                    </RadioGroup>
                  </FormItem>
                )}
              />
              <AnimatePresence>
                {v.kind === "group" && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                    <FormField
                      control={form.control}
                      name="capacity"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Capacity</FormLabel>
                          <FormControl>
                            <Input type="number" inputMode="numeric" className="max-w-40" value={field.value as number} onChange={field.onChange} />
                          </FormControl>
                          <FormDescription>Up to 500 per room. Attendees join view-only and can be invited to speak.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </Section>

            <Section title="Price" description="Get paid before the session with local methods: card, transfer, USSD, mobile money.">
              <FormField
                control={form.control}
                name="paid"
                render={({ field }) => (
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
                    {[
                      { val: false, label: "Free" },
                      { val: true, label: "Paid" },
                    ].map((o) => (
                      <button
                        type="button"
                        key={o.label}
                        onClick={() => field.onChange(o.val)}
                        className={cn("relative h-9 rounded-lg text-sm font-medium", field.value === o.val ? "text-foreground" : "text-muted-foreground")}
                      >
                        {field.value === o.val && <motion.span layoutId="paid-pill" className="absolute inset-0 rounded-lg bg-card shadow-sm" />}
                        <span className="relative">{o.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              />
              <AnimatePresence>
                {v.paid && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="grid gap-4 overflow-hidden sm:grid-cols-[140px_1fr]">
                    <FormField
                      control={form.control}
                      name="currency"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Currency</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {["NGN", "GHS", "KES", "ZAR", "USD"].map((c) => (
                                <SelectItem key={c} value={c}>
                                  {c}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="price"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Amount</FormLabel>
                          <FormControl>
                            <Input type="number" inputMode="decimal" value={field.value as number} onChange={field.onChange} />
                          </FormControl>
                          <FormDescription>You receive about {formatMoney(Math.round(Number(v.price || 0) * 100 * 0.965), v.currency)} after fees.</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
              <FormField
                control={form.control}
                name="requiresApproval"
                render={({ field }) => <ToggleRow icon={ClipboardCheck} label="Require my approval" desc="Bookings wait until you approve them" checked={field.value} onChange={field.onChange} />}
              />
            </Section>

            <Section title="Limits">
              <div className="grid grid-cols-3 gap-3">
                {(["bufferBefore", "bufferAfter", "minNoticeHours"] as const).map((n) => (
                  <FormField
                    key={n}
                    control={form.control}
                    name={n}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-xs sm:text-sm">{n === "bufferBefore" ? "Buffer before" : n === "bufferAfter" ? "Buffer after" : "Min notice (h)"}</FormLabel>
                        <FormControl>
                          <Input type="number" inputMode="numeric" value={field.value as number} onChange={field.onChange} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                ))}
              </div>
            </Section>

            <Section title="Intake questions" description="Name and email are always asked. Add your own questions.">
              <div className="space-y-2">
                <AnimatePresence initial={false}>
                  {fields.map((f, i) => (
                    <motion.div key={f.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }} className="flex items-start gap-2 rounded-xl border bg-muted/30 p-2">
                      <GripVertical className="mt-2.5 size-4 shrink-0 text-muted-foreground" />
                      <div className="grid flex-1 gap-2 sm:grid-cols-[minmax(0,1fr)_140px]">
                        <FormField
                          control={form.control}
                          name={`questions.${i}.label`}
                          render={({ field }) => (
                            <FormItem>
                              <FormControl>
                                <Input placeholder="Question" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name={`questions.${i}.type`}
                          render={({ field }) => (
                            <Select value={field.value} onValueChange={field.onChange}>
                              <SelectTrigger aria-label="Answer type">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="text">Short text</SelectItem>
                                <SelectItem value="dropdown">Dropdown</SelectItem>
                                <SelectItem value="checkbox">Checkbox</SelectItem>
                                <SelectItem value="file">File upload</SelectItem>
                              </SelectContent>
                            </Select>
                          )}
                        />
                      </div>
                      <Button type="button" variant="ghost" size="icon" onClick={() => remove(i)} aria-label="Remove question">
                        <Trash2 />
                      </Button>
                    </motion.div>
                  ))}
                </AnimatePresence>
                <Button type="button" variant="outline" size="sm" onClick={() => append({ label: "", type: "text", required: false })}>
                  <Plus /> Add question
                </Button>
              </div>
            </Section>

            <Section title="In the meeting" description="Defaults for every meeting booked from this event type.">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField control={form.control} name="chat" render={({ field }) => <ToggleRow icon={MessageSquare} label="Chat" desc="Everyone can chat" checked={field.value} onChange={field.onChange} />} />
                <FormField control={form.control} name="reactions" render={({ field }) => <ToggleRow icon={CircleDot} label="Reactions & raise hand" desc="👍 👏 🙏 ✋" checked={field.value} onChange={field.onChange} />} />
                <FormField control={form.control} name="qa" render={({ field }) => <ToggleRow icon={Users} label="Q&A" desc="Upvotes and a moderation queue" checked={field.value} onChange={field.onChange} />} />
                <FormField control={form.control} name="polls" render={({ field }) => <ToggleRow icon={ClipboardCheck} label="Polls" desc="Live polls and quizzes" checked={field.value} onChange={field.onChange} />} />
                <FormField control={form.control} name="music" render={({ field }) => <ToggleRow icon={Music} label="Lobby music" desc="Plays while people wait" checked={field.value} onChange={field.onChange} />} />
                <FormField control={form.control} name="recording" render={({ field }) => <ToggleRow icon={Video} label="Record by default" desc="Everyone sees a consent banner" checked={field.value} onChange={field.onChange} />} />
              </div>
              <FormField
                control={form.control}
                name="attendance"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Attendance</FormLabel>
                    <Select value={field.value} onValueChange={field.onChange}>
                      <FormControl>
                        <SelectTrigger className="sm:max-w-xs">
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="auto">Auto-capture (join/leave times)</SelectItem>
                        <SelectItem value="manual">One-tap manual register</SelectItem>
                        <SelectItem value="self">Self check-in (code / QR)</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            </Section>
          </div>

        </div>

        <div className="sticky bottom-0 mt-6 bg-background pt-3 pb-2 lg:static lg:max-w-sm">
          <Button type="submit" size="xl" className="w-full" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? "Making it…" : "Make the link"}
          </Button>
        </div>
      </form>
    </Form>
  );
}
