"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Camera, Check, Clock, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { useApp } from "@/components/providers";
import type { Vertical } from "@/lib/verticals";

const roleGroups = [
  {
    field: "business_size" as const,
    title: "By business size",
    options: [
      { v: "individual", label: "Individuals", hint: "For solopreneurs" },
      { v: "small", label: "Small business", hint: "For growing businesses" },
      { v: "large", label: "Large companies", hint: "For enterprise" },
    ],
  },
  {
    field: "team" as const,
    title: "By team",
    options: [
      { v: "sales", label: "Sales", hint: "Close deals faster" },
      { v: "marketing", label: "Marketing", hint: "Generate more leads" },
      { v: "customer-success", label: "Customer success", hint: "Connect with customers" },
      { v: "recruiting", label: "Recruiting", hint: "Speed up hiring" },
    ],
  },
  {
    field: "industry" as const,
    title: "By industry",
    options: [
      { v: "church", label: "Churches", hint: "Services, cell groups, giving" },
      { v: "coaches", label: "Coaches & consultants", hint: "Paid sessions, packages" },
      { v: "corporate", label: "Corporates", hint: "Team meetings, all-hands" },
      { v: "hr", label: "HR", hint: "Interviews, onboarding" },
      { v: "musicians", label: "Musicians", hint: "Lessons, rehearsals, gigs" },
      { v: "education", label: "Education", hint: "Support student success" },
    ],
  },
];

const schema = z.object({
  username: z
    .string()
    .min(3, "At least 3 characters")
    .max(30)
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes only"),
  language: z.string(),
  business_size: z.string().min(1, "Pick one"),
  team: z.string().min(1, "Pick one"),
  industry: z.string().min(1, "Pick one"),
  country: z.string(),
  currency: z.string(),
  timezone: z.string(),
  channels: z.array(z.string()).min(1, "Pick at least one way to remind people"),
  bank: z.string().optional(),
  account: z
    .string()
    .optional()
    .refine((v) => !v || /^\d{10}$/.test(v), "Account numbers have 10 digits"),
});
type Values = z.infer<typeof schema>;
const stepFields: (keyof Values)[][] = [["username", "language"], ["business_size", "team", "industry"], ["country", "currency", "timezone"], ["channels", "bank", "account"]];

const countries = [
  { v: "NG", label: "🇳🇬 Nigeria", currency: "NGN", tz: "Africa/Lagos (WAT)" },
  { v: "GH", label: "🇬🇭 Ghana", currency: "GHS", tz: "Africa/Accra (GMT)" },
  { v: "KE", label: "🇰🇪 Kenya", currency: "KES", tz: "Africa/Nairobi (EAT)" },
  { v: "ZA", label: "🇿🇦 South Africa", currency: "ZAR", tz: "Africa/Johannesburg (SAST)" },
];

function Box({ label, children, error, active }: { label: string; children: React.ReactNode; error?: string; active?: boolean }) {
  return (
    <div>
      <label
        className={cn(
          "block rounded-[1.1rem] border-[1.5px] bg-card px-4 py-2.5 transition-[border-color,box-shadow] focus-within:border-foreground focus-within:shadow-[0_0_0_4px_rgb(247_210_30/0.45)]",
          error ? "border-destructive" : active ? "border-foreground" : "border-border"
        )}
      >
        <span className="block text-[13px] font-bold">{label}</span>
        {children}
      </label>
      <AnimatePresence>
        {error && (
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="px-2 pt-1.5 text-[13px] font-semibold text-destructive">
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [step, setStep] = React.useState(0);
  const { setVertical } = useApp();
  const [dir, setDir] = React.useState(1);
  const [done, setDone] = React.useState(false);
  const [checking, setChecking] = React.useState(false);
  const [taken, setTaken] = React.useState(false);
  const [firstName, setFirstName] = React.useState("there");
  React.useEffect(() => {
    const supabase = getSupabase();
    if (supabase) {
      supabase.auth.getUser().then(({ data }) => {
        const n = (data.user?.user_metadata?.full_name as string | undefined)?.split(" ")[0];
        if (n) {
          setFirstName(n);
          form.setValue("username", n.toLowerCase().replace(/[^a-z0-9]/g, ""));
        }
      });
    } else {
      try {
        const n = sessionStorage.getItem("hf-first-name");
        if (n) {
          setFirstName(n);
          form.setValue("username", n.toLowerCase().replace(/[^a-z0-9]/g, ""));
        }
      } catch {}
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const checkTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function checkUsername(name: string) {
    setChecking(true);
    clearTimeout(checkTimer.current);
    checkTimer.current = setTimeout(async () => {
      const supabase = getSupabase();
      if (supabase && name.length >= 3) {
        const { data } = await supabase.rpc("username_available", { name });
        setTaken(data === false);
      }
      setChecking(false);
    }, 450);
  }
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    defaultValues: { username: "", language: "English", business_size: "", team: "", industry: "", country: "NG", currency: "NGN", timezone: "Africa/Lagos (WAT)", channels: ["whatsapp", "sms", "email"], bank: "GTBank", account: "" },
  });
  const v = useWatch({ control: form.control });
  const { errors } = form.formState;
  const usernameOk = !errors.username && !taken && (v.username?.length ?? 0) >= 3;
  const accountOk = /^\d{10}$/.test(v.account ?? "");

  async function next() {
    if (!(await form.trigger(stepFields[step]))) return;
    if (step === 0 && taken) return;
    if (step < 3) {
      setDir(1);
      setStep(step + 1);
      return;
    }
    const supabase = getSupabase();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (data.user) {
        const val = form.getValues();
        const { error } = await supabase
          .from("profiles")
          .update({
            username: val.username,
            language: val.language,
            business_size: val.business_size,
            team: val.team,
            industry: val.industry,
            country: val.country,
            currency: val.currency,
            timezone: val.timezone.split(" ")[0],
            reminder_channels: val.channels,
            payout_bank: val.account ? val.bank : null,
            payout_account_last4: val.account ? val.account.slice(-4) : null,
            onboarded_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq("id", data.user.id);
        if (error) return void toast.error(error.code === "23505" ? "That link was just taken. Go back and pick another." : error.message);
      }
    }
    const vert = ({ church: "church", coaches: "coach", hr: "hr", corporate: "corporate" } as Record<string, Vertical>)[form.getValues("industry")];
    if (vert) setVertical(vert);
    setDone(true);
    setTimeout(() => router.push("/dashboard"), 1800);
  }
  function back() {
    setDir(-1);
    setStep((s) => Math.max(0, s - 1));
  }

  const slide = {
    enter: (d: number) => (reduce ? { opacity: 0 } : { x: d * 60, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => (reduce ? { opacity: 0 } : { x: d * -60, opacity: 0 }),
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <div className={cn("mx-auto flex w-full flex-1 transition-[max-width] duration-300", step === 1 && !done ? "max-w-5xl" : "max-w-lg", "flex-1 flex-col px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),20px)] sm:pt-10")}>
        <div className="mb-6 hidden sm:block">
          <Logo />
        </div>
        <div aria-label={`Step ${step + 1} of 4`} className="grid grid-cols-4 gap-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-1.5 overflow-hidden rounded-full bg-border">
              <motion.span className="block h-full rounded-full bg-foreground" animate={{ width: done || i <= step ? "100%" : "0%" }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} />
            </span>
          ))}
        </div>
        <div className="mt-4 flex h-8 items-center justify-between">
          {step > 0 && !done ? (
            <button type="button" onClick={back} className="flex items-center gap-1 text-[15px] font-bold">
              <ArrowLeft className="size-4" /> Back
            </button>
          ) : (
            <span />
          )}
          {!done && <span className="text-sm font-bold text-muted-foreground">Step {step + 1} of 4</span>}
        </div>

        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
          className="relative mt-3 flex flex-1 flex-col"
        >
          <AnimatePresence mode="wait" custom={dir}>
            {done ? (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-1 flex-col items-center justify-center text-center">
                <motion.div initial={{ scale: 0, rotate: -40 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 13 }} className="grid size-24 place-items-center rounded-full border-[3px] border-foreground bg-accent">
                  <Check className="size-12" strokeWidth={3} />
                </motion.div>
                <h1 className="mt-6 text-4xl font-extrabold tracking-[-0.03em]">You’re all set!</h1>
                <p className="mt-2 text-lg text-muted-foreground">howfar.app/{v.username} is live. Taking you to your dashboard…</p>
              </motion.div>
            ) : (
              <motion.div
                key={step}
                custom={dir}
                variants={slide}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ type: "spring", stiffness: 320, damping: 32 }}
                className="flex flex-1 flex-col gap-4"
              >
                {step === 0 && (
                  <>
                    <h1 className="text-[34px] leading-[1.02] font-extrabold tracking-[-0.03em]">Hi {firstName}, let’s set up your profile</h1>
                    <p className="-mt-1 text-base text-muted-foreground">This is what people see when they book you or join your meeting.</p>
                    <div className="flex items-center gap-4">
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.05, rotate: -3 }}
                        whileTap={{ scale: 0.95 }}
                        className="relative grid size-24 shrink-0 place-items-center rounded-full border-[3px] border-foreground bg-accent text-3xl font-extrabold text-[#1c1b17]"
                        aria-label="Add a profile photo"
                      >
                        AB
                        <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full border-[3px] border-background bg-foreground text-background">
                          <Camera className="size-4" />
                        </span>
                      </motion.button>
                      <div>
                        <p className="font-bold">Add a photo</p>
                        <p className="text-sm text-muted-foreground">Optional. Helps people recognise you.</p>
                      </div>
                    </div>
                    <Box label="Your HowFar link" error={errors.username?.message ?? (taken ? "Someone already has this link. Try another." : undefined)} active={usernameOk}>
                      <span className="flex items-center gap-0.5 text-[17px]">
                        <span className="text-muted-foreground">howfar.app/</span>
                        <input
                          {...form.register("username", {
                            onChange: (e) => {
                              e.target.value = e.target.value.toLowerCase().replace(/\s+/g, "-");
                              checkUsername(e.target.value);
                            },
                          })}
                          className="w-full min-w-0 bg-transparent py-0.5 outline-none"
                          autoCapitalize="none"
                          spellCheck={false}
                        />
                        <AnimatePresence mode="wait">
                          {checking ? (
                            <motion.span key="c" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                              <Loader2 className="size-4 animate-spin text-muted-foreground" />
                            </motion.span>
                          ) : usernameOk ? (
                            <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 20 }}>
                              <Check className="size-5 text-success" strokeWidth={3} />
                            </motion.span>
                          ) : null}
                        </AnimatePresence>
                      </span>
                    </Box>
                    {usernameOk && !checking && <p className="-mt-2 px-2 text-[13px] font-bold text-success">This link is free. Share it so people can book you.</p>}
                    <Box label="Language">
                      <select {...form.register("language")} className="w-full bg-transparent py-0.5 text-[17px] outline-none">
                        {["English", "Naijá (Pidgin)", "Yorùbá", "Igbo", "Hausa", "Français", "Kiswahili"].map((l) => (
                          <option key={l}>{l}</option>
                        ))}
                      </select>
                    </Box>
                  </>
                )}

                {step === 1 && (
                  <>
                    <h1 className="text-[34px] leading-[1.02] font-extrabold tracking-[-0.03em]">What best describes you?</h1>
                    <p className="-mt-1 text-base text-muted-foreground">Pick one from each column. We’ll shape your dashboard and words around it.</p>
                    <div className="grid grid-cols-1 overflow-hidden rounded-[1.5rem] border-[1.5px] bg-card md:grid-cols-3 md:divide-x">
                      {roleGroups.map((g) => (
                        <fieldset key={g.field} className="border-b p-5 last:border-b-0 md:border-b-0 md:p-7">
                          <legend className="sr-only">{g.title}</legend>
                          <p className="mb-4 text-xs font-bold tracking-[0.14em] text-muted-foreground uppercase">{g.title}</p>
                          <div className="grid grid-cols-2 gap-2 md:grid-cols-1 md:gap-1">
                            {g.options.map((o) => {
                              const on = v[g.field] === o.v;
                              return (
                                <motion.button
                                  type="button"
                                  key={o.v}
                                  whileTap={{ scale: 0.97 }}
                                  aria-pressed={on}
                                  onClick={() => form.setValue(g.field, o.v, { shouldValidate: true })}
                                  className={cn(
                                    "relative rounded-2xl border-[1.5px] px-3 py-2.5 text-left transition-colors md:border-transparent md:px-3 md:py-3",
                                    on ? "border-foreground bg-accent text-[#1c1b17] md:border-foreground" : "hover:bg-muted"
                                  )}
                                >
                                  <span className="block pr-6 text-[16px] leading-tight font-bold md:text-[18px]">{o.label}</span>
                                  <span className={cn("mt-0.5 block text-[13px]", on ? "text-[#1c1b17]/70" : "text-muted-foreground")}>{o.hint}</span>
                                  {on && (
                                    <motion.span layoutId={`tick-${g.field}`} className="absolute top-2.5 right-2.5 grid size-5 place-items-center rounded-full bg-foreground text-background">
                                      <Check className="size-3" strokeWidth={3} />
                                    </motion.span>
                                  )}
                                </motion.button>
                              );
                            })}
                          </div>
                          {form.formState.errors[g.field] && <p className="mt-2 text-[13px] font-semibold text-destructive">Pick one</p>}
                        </fieldset>
                      ))}
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <h1 className="text-[34px] leading-[1.02] font-extrabold tracking-[-0.03em]">Where are you?</h1>
                    <p className="-mt-1 text-base text-muted-foreground">So we show the right times, currency and ways to pay.</p>
                    <div className="grid grid-cols-1 gap-2">
                      {countries.map((c) => {
                        const on = v.country === c.v;
                        return (
                          <motion.button
                            key={c.v}
                            type="button"
                            whileTap={{ scale: 0.98 }}
                            onClick={() => {
                              form.setValue("country", c.v);
                              form.setValue("currency", c.currency);
                              form.setValue("timezone", c.tz);
                            }}
                            aria-pressed={on}
                            className={cn("flex items-center justify-between rounded-2xl border-2 bg-card px-4 py-3.5 text-left text-lg font-bold transition-colors", on ? "border-foreground" : "border-border hover:border-foreground/40")}
                          >
                            {c.label}
                            <span className={cn("grid size-6 place-items-center rounded-full border-2 transition-colors", on ? "border-foreground bg-foreground text-background" : "border-border")}>
                              {on && <Check className="size-3.5" strokeWidth={3} />}
                            </span>
                          </motion.button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <Box label="Currency">
                        <select {...form.register("currency")} className="w-full bg-transparent py-0.5 text-[17px] outline-none">
                          {["NGN", "GHS", "KES", "ZAR", "USD"].map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </Box>
                      <div className="flex items-center gap-2 rounded-[1.1rem] bg-muted px-4 py-2.5 text-sm">
                        <Clock className="size-4 shrink-0" />
                        <span className="min-w-0">
                          <span className="block font-bold">Timezone</span>
                          <span className="block truncate">{v.timezone}</span>
                        </span>
                      </div>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <h1 className="text-[34px] leading-[1.02] font-extrabold tracking-[-0.03em]">Reminders &amp; payments</h1>
                    <p className="-mt-1 text-base text-muted-foreground">How should we remind people, and where should money go?</p>
                    <p className="mt-1 text-xs font-extrabold tracking-[0.1em] text-muted-foreground uppercase">Send reminders by</p>
                    <div className="-mt-2 flex flex-wrap gap-2">
                      {[
                        ["whatsapp", "WhatsApp"],
                        ["sms", "SMS"],
                        ["email", "Email"],
                      ].map(([id, label]) => {
                        const on = v.channels?.includes(id);
                        return (
                          <motion.button
                            key={id}
                            type="button"
                            whileTap={{ scale: 0.93 }}
                            aria-pressed={on}
                            onClick={() => form.setValue("channels", on ? (v.channels ?? []).filter((c) => c !== id) : [...(v.channels ?? []), id], { shouldValidate: true })}
                            className={cn("flex items-center gap-1.5 rounded-full border-2 px-4 py-2.5 text-base font-bold transition-colors", on ? "border-foreground bg-accent text-[#1c1b17]" : "border-border bg-card")}
                          >
                            <AnimatePresence initial={false}>
                              {on && (
                                <motion.span initial={{ width: 0, opacity: 0 }} animate={{ width: "auto", opacity: 1 }} exit={{ width: 0, opacity: 0 }} className="overflow-hidden">
                                  <Check className="size-4" strokeWidth={3} />
                                </motion.span>
                              )}
                            </AnimatePresence>
                            {label}
                          </motion.button>
                        );
                      })}
                    </div>
                    {errors.channels && <p className="-mt-2 px-2 text-[13px] font-semibold text-destructive">{errors.channels.message}</p>}

                    <p className="mt-2 text-xs font-extrabold tracking-[0.1em] text-muted-foreground uppercase">Where should payments go?</p>
                    <div className="-mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-3">
                      <Box label="Bank">
                        <select {...form.register("bank")} className="w-full bg-transparent py-0.5 text-[17px] outline-none">
                          {["GTBank", "Access", "Zenith", "First Bank", "UBA", "Opay", "Kuda", "Moniepoint"].map((b) => (
                            <option key={b}>{b}</option>
                          ))}
                        </select>
                      </Box>
                      <Box label="Account number" error={errors.account?.message} active={accountOk}>
                        <input {...form.register("account")} inputMode="numeric" maxLength={10} placeholder="0123456789" className="w-full min-w-0 bg-transparent py-0.5 text-[17px] outline-none" />
                      </Box>
                    </div>
                    <AnimatePresence>
                      {accountOk && (
                        <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="-mt-1 flex items-center gap-1.5 px-2 text-[13px] font-bold text-success">
                          <Check className="size-4" strokeWidth={3} /> Account number looks right
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {!done && (
            <div className="mt-6 flex flex-col gap-2">
              <button type="submit" className="pressable h-14 rounded-full bg-foreground text-[17px] font-bold text-background">
                {step === 3 ? "Finish setup" : "Continue"}
              </button>
              {step === 3 && (
                <button
                  type="button"
                  onClick={() => {
                    form.setValue("account", "");
                    next();
                  }}
                  className="py-2 text-[15px] font-bold text-muted-foreground"
                >
                  I’ll add payments later
                </button>
              )}
              {step === 0 && (
                <Link href="/dashboard" className="py-2 text-center text-[15px] font-bold text-muted-foreground">
                  Skip for now
                </Link>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
