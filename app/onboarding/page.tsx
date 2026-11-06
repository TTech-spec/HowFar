"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Camera, Check, Loader2, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "@/components/logo";
import { toast } from "sonner";
import { getSupabase } from "@/lib/supabase/client";
import { allCountries, allCurrencies, POPULAR, type Country } from "@/lib/countries";

function timezones(current: string) {
  let list: string[] = [];
  try {
    list = Intl.supportedValuesOf("timeZone");
  } catch {}
  return Array.from(new Set([current, ...list].filter(Boolean)));
}

/** Search every country; popular ones show first when the box is empty. */
function CountryPicker({ value, onPick }: { value: string; onPick: (c: Country) => void }) {
  const [q, setQ] = React.useState("");
  const all = React.useMemo(() => allCountries(), []);
  const query = q.trim().toLowerCase();
  const list = query
    ? all
        .filter((c) => c.name.toLowerCase().includes(query) || c.code.toLowerCase() === query || c.currency.toLowerCase() === query)
        .sort((x, y) => Number(!x.name.toLowerCase().startsWith(query)) - Number(!y.name.toLowerCase().startsWith(query)))
    : [...POPULAR.map((code) => all.find((c) => c.code === code)!), ...(POPULAR.includes(value) ? [] : all.filter((c) => c.code === value))];
  return (
    <div className="space-y-2">
      <label className="flex items-center gap-2 rounded-[1.1rem] border-[1.5px] bg-card px-4 py-3 focus-within:border-foreground focus-within:shadow-[0_0_0_4px_rgb(247_210_30/0.45)]">
        <Search className="size-5 shrink-0 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your country" aria-label="Search your country" className="w-full min-w-0 bg-transparent text-[17px] outline-none" autoComplete="off" />
        {q && (
          <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-muted-foreground">
            <X className="size-4" />
          </button>
        )}
      </label>
      {!query && <p className="px-1 text-xs font-bold tracking-wider text-muted-foreground uppercase">Popular</p>}
      <div className="grid max-h-[17.5rem] grid-cols-1 gap-2 overflow-y-auto pr-1">
        {list.length === 0 && <p className="px-1 py-3 text-sm text-muted-foreground">No country matches “{q}”.</p>}
        {list.map((c) => {
          const on = value === c.code;
          return (
            <motion.button
              key={c.code}
              type="button"
              whileTap={{ scale: 0.98 }}
              onClick={() => onPick(c)}
              aria-pressed={on}
              className={cn("flex items-center justify-between gap-3 rounded-2xl border-2 bg-card px-4 py-3 text-left text-[17px] font-bold transition-colors", on ? "border-foreground" : "border-border hover:border-foreground/40")}
            >
              <span className="flex min-w-0 items-center gap-3">
                <span className="text-2xl leading-none">{c.flag}</span>
                <span className="truncate">{c.name}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">{c.currency}</span>
                <span className={cn("grid size-6 place-items-center rounded-full border-2 transition-colors", on ? "border-foreground bg-foreground text-background" : "border-border")}>
                  {on && <Check className="size-3.5" strokeWidth={3} />}
                </span>
              </span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
import { useApp } from "@/components/providers";
import { industryToVertical } from "@/lib/verticals";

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
      { v: "coaches", label: "Coaches & consultants", hint: "Paid sessions, packages" },
      { v: "corporate", label: "Corporates", hint: "Team meetings, all-hands" },
      { v: "hr", label: "HR", hint: "Interviews, onboarding" },
      { v: "musicians", label: "Musicians", hint: "Lessons, rehearsals, gigs" },
      { v: "education", label: "Education", hint: "Support student success" },
      { v: "church", label: "Churches", hint: "Services, groups, counselling" },
      { v: "other", label: "Other", hint: "Tell us what you do" },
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
  business_size: z.string(),
  team: z.string(),
  industry: z.string(),
  industry_other: z.string().max(60).optional(),
  country: z.string(),
  currency: z.string(),
  timezone: z.string(),
  channels: z.array(z.string()).min(1, "Pick at least one way to remind people"),
  bank: z.string().optional(),
  account: z
    .string()
    .optional()
    .refine((v) => !v || /^\d{10}$/.test(v), "Account numbers have 10 digits"),
})
  .refine((v) => !!(v.business_size || v.team || v.industry), { message: "Pick at least one", path: ["industry"] })
  .refine((v) => v.industry !== "other" || !!v.industry_other?.trim(), { message: "Tell us what you do", path: ["industry_other"] });
type Values = z.infer<typeof schema>;
const stepFields: (keyof Values)[][] = [["username", "language"], ["business_size", "team", "industry", "industry_other"], ["country", "currency", "timezone"], ["channels", "bank", "account"]];


/** Square-crops and shrinks a photo to 512px JPEG so uploads are small on mobile data. */
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const side = Math.min(img.width, img.height);
  const size = Math.min(512, side);
  const c = document.createElement("canvas");
  c.width = c.height = size;
  c.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
  return new Promise((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.85));
}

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
          <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="pt-1.5 pl-1">
            <span className="inline-flex items-center gap-1.5 rounded-[12px_12px_12px_3px] bg-[#1c1b17] px-2.5 py-1 text-[13px] font-semibold text-[#fdf6e7] dark:bg-[#fdf6e7] dark:text-[#1c1b17]"><span aria-hidden className="size-1.5 rounded-full bg-[#ef5b4c]" />{error}</span>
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
    defaultValues: { username: "", language: "English", business_size: "", team: "", industry: "", industry_other: "", country: "NG", currency: "NGN", timezone: "Africa/Lagos", channels: ["whatsapp", "sms", "email"], bank: "GTBank", account: "" },
  });
  const v = useWatch({ control: form.control });
  // Start on the country this phone is in (from its timezone), if we know it.
  React.useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const c = allCountries().find((x) => x.tz === tz);
    if (c) {
      form.setValue("country", c.code);
      form.setValue("currency", c.currency);
    }
    if (tz) form.setValue("timezone", tz);
  }, [form]);
  const { errors } = form.formState;
  const usernameOk = !errors.username && !taken && (v.username?.length ?? 0) >= 3;
  const accountOk = /^\d{10}$/.test(v.account ?? "");

  const fileRef = React.useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = React.useState<string | null>(null);
  const [uploading, setUploading] = React.useState(false);
  React.useEffect(() => {
    getSupabase()?.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: p } = await getSupabase()!.from("profiles").select("avatar_url").eq("id", data.user.id).maybeSingle();
      if (p?.avatar_url) setPhoto(p.avatar_url);
    });
  }, []);
  async function uploadPhoto(file: File) {
    if (!file.type.startsWith("image/")) return void toast.error("That isn’t a photo", { description: "Pick a JPG or PNG picture." });
    const supabase = getSupabase();
    const { data } = (await supabase?.auth.getUser()) ?? { data: { user: null } };
    if (!supabase || !data.user) return void toast.error("Sign in again to add a photo");
    setUploading(true);
    const local = URL.createObjectURL(file);
    setPhoto(local);
    try {
      const blob = await shrink(file);
      const path = `${data.user.id}/avatar-${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (error) throw error;
      const url = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
      const { error: e2 } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", data.user.id);
      if (e2) throw e2;
      setPhoto(url);
      toast.success("Photo added");
    } catch (e) {
      setPhoto(null);
      toast.error("Couldn’t add your photo", { description: (e as Error).message });
    } finally {
      URL.revokeObjectURL(local);
      setUploading(false);
    }
  }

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
            industry: val.industry || null,
            industry_other: val.industry === "other" ? val.industry_other?.trim() || null : null,
            business_size: val.business_size || null,
            team: val.team || null,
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
    const vert = industryToVertical[form.getValues("industry")] ?? "general";
    setVertical(vert);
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
    <div className="min-h-dvh bg-background lg:grid lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)]">
      <OnboardingAside step={step} done={done} firstName={firstName} values={v} />
      <div className="flex min-h-dvh flex-col">
      <div className={cn("mx-auto flex w-full flex-1 transition-[max-width] duration-300", step === 1 && !done ? "max-w-5xl lg:max-w-4xl" : "max-w-lg", "flex-1 flex-col px-5 pt-[max(env(safe-area-inset-top),20px)] pb-[max(env(safe-area-inset-bottom),20px)] sm:pt-10 lg:px-10 lg:pt-16")}>
        <div className="mb-6 hidden sm:block lg:hidden">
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
                className="flex flex-1 flex-col gap-4 lg:flex-none"
              >
                {step === 0 && (
                  <>
                    <h1 className="text-[34px] leading-[1.02] font-extrabold tracking-[-0.03em]">Hi {firstName}, let’s set up your profile</h1>
                    <p className="-mt-1 text-base text-muted-foreground">This is what people see when they book you or join your meeting.</p>
                    <div className="flex items-center gap-4">
                      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) uploadPhoto(f); }} />
                      <motion.button
                        type="button"
                        whileHover={{ scale: 1.05, rotate: -3 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={() => fileRef.current?.click()}
                        disabled={uploading}
                        className="relative grid size-24 shrink-0 place-items-center overflow-visible rounded-full border-[3px] border-foreground bg-accent text-3xl font-extrabold text-[#1c1b17]"
                        aria-label={photo ? "Change profile photo" : "Add a profile photo"}
                      >
                        {photo ? <img src={photo} alt="" className="size-full rounded-full object-cover" /> : firstName !== "there" ? firstName.slice(0, 1).toUpperCase() : <Camera className="size-8" />}
                        {uploading && <span className="absolute inset-0 grid place-items-center rounded-full bg-black/40"><Loader2 className="size-7 animate-spin text-white" /></span>}
                        <span className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full border-[3px] border-background bg-foreground text-background">
                          <Camera className="size-4" />
                        </span>
                      </motion.button>
                      <div>
                        <p className="font-bold">{photo ? "Looking good!" : "Add a photo"}</p>
                        <p className="text-sm text-muted-foreground">{photo ? "Tap the photo to change it." : "Optional. Helps people recognise you."}</p>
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
                    <p className="-mt-1 text-base text-muted-foreground">Pick what fits you. One is enough. Tap again to unselect.</p>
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
                                  onClick={() => form.setValue(g.field, on ? "" : o.v, { shouldValidate: true })}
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
                          {g.field === "industry" && v.industry === "other" && (
                            <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="mt-2">
                              <input
                                autoFocus
                                {...form.register("industry_other")}
                                maxLength={60}
                                placeholder="e.g. Photographer, Lawyer, Fitness coach"
                                className={cn("w-full rounded-2xl border-[1.5px] bg-background px-3 py-2.5 text-[15px] outline-none focus:border-foreground", form.formState.errors.industry_other ? "border-destructive" : "border-border")}
                              />
                              {form.formState.errors.industry_other && <p className="mt-1.5 text-[13px] font-semibold text-destructive">Tell us what you do</p>}
                            </motion.div>
                          )}
                        </fieldset>
                      ))}
                    </div>
                    {form.formState.errors.industry?.message === "Pick at least one" && <p className="text-[14px] font-semibold text-destructive">Pick at least one so we can set things up for you.</p>}
                  </>
                )}

                {step === 2 && (
                  <>
                    <h1 className="text-[34px] leading-[1.02] font-extrabold tracking-[-0.03em]">Where are you?</h1>
                    <p className="-mt-1 text-base text-muted-foreground">So we show the right times, currency and ways to pay.</p>
                    <CountryPicker
                      value={v.country ?? ""}
                      onPick={(c) => {
                        form.setValue("country", c.code);
                        form.setValue("currency", c.currency);
                        form.setValue("timezone", c.tz);
                      }}
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <Box label="Currency">
                        <select {...form.register("currency")} className="w-full bg-transparent py-0.5 text-[17px] outline-none">
                          {allCurrencies().map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </Box>
                      <Box label="Timezone">
                        <select {...form.register("timezone")} className="w-full bg-transparent py-0.5 text-[15px] outline-none">
                          {timezones(v.timezone ?? "").map((z) => (
                            <option key={z} value={z}>
                              {z.replace(/_/g, " ")}
                            </option>
                          ))}
                        </select>
                      </Box>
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
    </div>
  );
}

const stepTitles = [
  { t: "Your profile", d: "Name, link and language" },
  { t: "About you", d: "Who you are and what you do" },
  { t: "Location", d: "Country, currency and timezone" },
  { t: "Reminders", d: "How people hear from you" },
];

/** Desktop only: step list plus a live preview of the booking card being built. */
function OnboardingAside({ step, done, firstName, values }: { step: number; done: boolean; firstName: string; values: Partial<Values> }) {
  const country = allCountries().find((c) => c.code === values.country);
  const industry = values.industry === "other" ? values.industry_other?.trim() || "Other" : roleGroups[2].options.find((o) => o.v === values.industry)?.label;
  const size = roleGroups[0].options.find((o) => o.v === values.business_size)?.label;
  const name = firstName && firstName !== "there" ? firstName : "Your name";
  return (
    <aside className="sticky top-0 hidden h-dvh flex-col justify-between overflow-hidden bg-[#f7d21e] p-10 text-[#1c1b17] lg:flex">
      <div className="pointer-events-none absolute -right-24 -bottom-24 size-80 rounded-full border-[1.5px] border-[#1c1b17]/15" aria-hidden />
      <div className="pointer-events-none absolute -right-10 -bottom-10 size-48 rounded-full border-[1.5px] border-[#1c1b17]/15" aria-hidden />
      <Logo />
      <div className="relative space-y-8">
        <div>
          <p className="text-[34px] leading-[1.02] font-extrabold tracking-[-0.03em]">Let’s get you booked.</p>
          <p className="mt-2 max-w-[18rem] text-[15px] text-[#1c1b17]/75">Four quick steps. You can change any of this later in Settings.</p>
        </div>
        <ol className="space-y-1">
          {stepTitles.map((s, i) => {
            const state = done || i < step ? "done" : i === step ? "now" : "next";
            return (
              <li key={s.t} className={cn("flex items-center gap-3 rounded-2xl px-3 py-2.5 transition-colors", state === "now" && "bg-[#fdf6e7] shadow-[3px_3px_0_#1c1b17] ring-[1.5px] ring-[#1c1b17]")}>
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border-[1.5px] border-[#1c1b17] text-sm font-extrabold", state === "done" ? "bg-[#1c1b17] text-[#f7d21e]" : state === "now" ? "bg-[#f7d21e]" : "bg-transparent opacity-50")}>
                  {state === "done" ? <Check className="size-4" strokeWidth={3} /> : i + 1}
                </span>
                <span className={cn(state === "next" && "opacity-50")}>
                  <span className="block text-[15px] leading-tight font-extrabold">{s.t}</span>
                  <span className="block text-[13px] text-[#1c1b17]/70">{s.d}</span>
                </span>
              </li>
            );
          })}
        </ol>
      </div>
      <motion.div layout className="relative rounded-[1.5rem] border-[1.5px] border-[#1c1b17] bg-[#fdf6e7] p-5 shadow-[5px_5px_0_#1c1b17]">
        <p className="text-[11px] font-bold tracking-[0.14em] text-[#1c1b17]/55 uppercase">Your booking page</p>
        <div className="mt-3 flex items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-full border-[1.5px] border-[#1c1b17] bg-[#f7d21e] text-lg font-extrabold">{firstName && firstName !== "there" ? name.slice(0, 1).toUpperCase() : "?"}</span>
          <div className="min-w-0">
            <p className="truncate text-lg leading-tight font-extrabold">{name}</p>
            <p className="truncate text-sm text-[#1c1b17]/65">howfar.app/{values.username || "your-link"}</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5 text-[12.5px] font-bold">
          {industry && <span className="rounded-full bg-[#1c1b17] px-2.5 py-1 text-[#fdf6e7]">{industry}</span>}
          {size && <span className="rounded-full border-[1.5px] border-[#1c1b17] px-2.5 py-0.5">{size}</span>}
          {country && (
            <span className="rounded-full border-[1.5px] border-[#1c1b17] px-2.5 py-0.5">
              {country.flag} {country.name}
            </span>
          )}
          {!industry && !size && !country && <span className="text-[#1c1b17]/55">Fills in as you go</span>}
        </div>
        <div className="mt-4 flex items-center justify-between rounded-xl bg-[#1c1b17] px-4 py-2.5 text-sm font-bold text-[#fdf6e7]">
          Book a time <span aria-hidden>→</span>
        </div>
      </motion.div>
    </aside>
  );
}
