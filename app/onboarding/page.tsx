"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { RadioCard, RadioGroup } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from "@/components/ui/form";
import { useApp } from "@/components/providers";
import { verticals, type Vertical } from "@/lib/verticals";

const schema = z.object({
  vertical: z.enum(["church", "coach", "hr", "corporate"], { message: "Pick one to continue" }),
  orgName: z.string().min(2, "What's your organisation called?"),
  username: z
    .string()
    .min(3, "At least 3 characters")
    .regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and dashes"),
  country: z.string(),
  currency: z.string(),
});
type Values = z.infer<typeof schema>;

const preloads: Record<Vertical, string[]> = {
  church: ["Sunday Service (weekly, up to 500)", "Midweek Bible Study", "Pastoral counselling (confidential)", "Giving page: tithe, offering, building fund", "Reactions: 🙏 Amen · 🙌 Hallelujah"],
  coach: ["Discovery call (free, 20 min)", "1:1 Coaching session (paid)", "6-session package with credits", "Intake form & private notes", "Client portal"],
  hr: ["Interview: Phone screen", "Panel interview (collective)", "Onboarding session", "Scorecard template", "Recording off for sensitive meetings"],
  corporate: ["Product demo (round-robin)", "Weekly standup (recurring)", "Town hall (view-only + Q&A)", "Client consultation (paid)", "Slack & HubSpot integrations"],
};

const fields: (keyof Values)[][] = [["vertical"], ["orgName", "username", "country", "currency"], []];

export default function OnboardingPage() {
  const router = useRouter();
  const { setVertical } = useApp();
  const [step, setStep] = React.useState(0);
  const [building, setBuilding] = React.useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { orgName: "", username: "", country: "NG", currency: "NGN" },
    mode: "onTouched",
  });
  const vertical = form.watch("vertical");

  async function next() {
    const ok = await form.trigger(fields[step]);
    if (!ok) return;
    if (step < 2) setStep(step + 1);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-gradient-to-b from-secondary/50 to-background">
      <header className="mx-auto flex w-full max-w-2xl items-center gap-4 px-4 py-5">
        <Link href="/">
          <Logo />
        </Link>
        <Progress value={((step + 1) / 3) * 100} className="ml-auto h-1.5 w-32" />
        <span className="text-xs text-muted-foreground tabular-nums">{step + 1}/3</span>
      </header>

      <Form {...form}>
        <form onSubmit={(e) => e.preventDefault()} className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 pb-32 sm:pb-10">
          <AnimatePresence mode="wait">
            {step === 0 && (
              <motion.div key="s0" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h1 className="text-3xl font-semibold tracking-tight">What do you do?</h1>
                <p className="mt-1 text-muted-foreground">We&apos;ll preload templates, words and dashboards for your world. You can change this later.</p>
                <FormField
                  control={form.control}
                  name="vertical"
                  render={({ field }) => (
                    <FormItem className="mt-6">
                      <RadioGroup value={field.value} onValueChange={field.onChange} className="sm:grid-cols-2">
                        {(Object.keys(verticals) as Vertical[]).map((v) => {
                          const it = verticals[v];
                          return (
                            <RadioCard key={v} value={v} className="p-5">
                              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                                <it.icon className="size-5" />
                              </span>
                              <span className="flex-1">
                                <span className="block font-semibold">{it.label}</span>
                                <span className="block text-sm text-muted-foreground">{it.tagline}</span>
                              </span>
                              {field.value === v && (
                                <motion.span layoutId="ob-check" className="absolute top-3 right-3 grid size-5 place-items-center rounded-full bg-primary text-primary-foreground">
                                  <Check className="size-3" />
                                </motion.span>
                              )}
                            </RadioCard>
                          );
                        })}
                      </RadioGroup>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </motion.div>
            )}

            {step === 1 && (
              <motion.div key="s1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-5">
                <div>
                  <h1 className="text-3xl font-semibold tracking-tight">Name your workspace</h1>
                  <p className="mt-1 text-muted-foreground">This is what people see on your booking and giving pages.</p>
                </div>
                <FormField
                  control={form.control}
                  name="orgName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{vertical === "church" ? "Church name" : vertical === "coach" ? "Your name or brand" : "Company name"}</FormLabel>
                      <FormControl>
                        <Input
                          {...field}
                          className="h-12 text-base"
                          onChange={(e) => {
                            field.onChange(e);
                            form.setValue("username", e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""), { shouldValidate: !!form.formState.touchedFields.username });
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="username"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Your link</FormLabel>
                      <div className="flex h-12 items-center overflow-hidden rounded-lg border border-input bg-card focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/25">
                        <span className="px-3 text-muted-foreground">howfar.app/</span>
                        <FormControl>
                          <input {...field} className="h-full min-w-0 flex-1 bg-transparent pr-3 text-base outline-none" />
                        </FormControl>
                        {field.value.length >= 3 && <Check className="mr-3 size-4 text-success" />}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="grid grid-cols-2 gap-3">
                  <FormField
                    control={form.control}
                    name="country"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Country</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className="h-12">
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="NG">🇳🇬 Nigeria</SelectItem>
                            <SelectItem value="GH">🇬🇭 Ghana</SelectItem>
                            <SelectItem value="KE">🇰🇪 Kenya</SelectItem>
                            <SelectItem value="ZA">🇿🇦 South Africa</SelectItem>
                          </SelectContent>
                        </Select>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="currency"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Currency</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger className="h-12">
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
                        <FormDescription>Decides your payment methods.</FormDescription>
                      </FormItem>
                    )}
                  />
                </div>
              </motion.div>
            )}

            {step === 2 && vertical && (
              <motion.div key="s2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
                <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight">
                  <Sparkles className="size-7 text-accent-foreground dark:text-accent" /> Here&apos;s your starter kit
                </h1>
                <p className="mt-1 text-muted-foreground">We&apos;ll set these up for {form.getValues("orgName") || "you"}. Edit anything later.</p>
                <ul className="mt-6 space-y-2">
                  {preloads[vertical].map((p, i) => (
                    <motion.li key={p} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 * i }} className="flex items-center gap-3 rounded-xl border bg-card p-4">
                      <span className="grid size-6 place-items-center rounded-full bg-success text-success-foreground">
                        <Check className="size-3.5" />
                      </span>
                      <span className="text-sm font-medium">{p}</span>
                    </motion.li>
                  ))}
                </ul>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Footer actions: fixed on mobile for thumb reach */}
          <div className="fixed inset-x-0 bottom-0 flex gap-2 border-t bg-background/90 p-4 pb-safe backdrop-blur sm:static sm:mt-10 sm:border-0 sm:bg-transparent sm:p-0">
            {step > 0 && (
              <Button type="button" variant="outline" size="lg" onClick={() => setStep(step - 1)}>
                <ArrowLeft />
              </Button>
            )}
            {step < 2 ? (
              <Button type="button" size="lg" className="flex-1 sm:ml-auto sm:flex-none" onClick={next}>
                Continue <ArrowRight />
              </Button>
            ) : (
              <Button
                type="button"
                size="lg"
                className="flex-1 sm:ml-auto sm:flex-none"
                disabled={building}
                onClick={() => {
                  setBuilding(true);
                  setVertical(form.getValues("vertical"));
                  setTimeout(() => router.push("/dashboard"), 1000);
                }}
              >
                {building ? <Loader2 className="animate-spin" /> : <Sparkles />} {building ? "Setting up…" : "Create my workspace"}
              </Button>
            )}
          </div>
        </form>
      </Form>
    </div>
  );
}
