"use client";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CreditCard, Hash, Heart, Landmark, Lock, QrCode, Repeat, Smartphone } from "lucide-react";
import { cn, formatMoney } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { FakeQR } from "@/components/app/qr";
import { PublicFooter } from "@/components/public-header";

const categories = ["Tithe", "Offering", "Building fund", "Missions", "Seed"];
const presets = [200000, 500000, 1000000, 2500000, 5000000, 10000000];
const methods = [
  { v: "card", label: "Card", icon: CreditCard },
  { v: "transfer", label: "Transfer", icon: Landmark },
  { v: "ussd", label: "USSD", icon: Hash },
  { v: "momo", label: "MoMo", icon: Smartphone },
];

export default function GivePage() {
  const [cat, setCat] = React.useState("Tithe");
  const [amount, setAmount] = React.useState(1000000);
  const [custom, setCustom] = React.useState("");
  const [recurring, setRecurring] = React.useState(false);
  const [method, setMethod] = React.useState("transfer");
  const [done, setDone] = React.useState(false);
  const value = custom ? Number(custom) * 100 : amount;

  return (
    <div className="min-h-dvh bg-gradient-to-b from-primary/15 via-background to-background">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 pt-8 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="space-y-6 lg:pt-6">
          <div className="flex items-center gap-3">
            <div className="grid size-14 place-items-center rounded-2xl bg-primary text-xl font-bold text-primary-foreground shadow-md">GA</div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Give to Grace Assembly</h1>
              <p className="text-sm text-muted-foreground">Lekki · Ikeja · Abuja</p>
            </div>
          </div>
          <blockquote className="border-l-4 border-accent pl-4 text-muted-foreground italic">
            &ldquo;Each of you should give what you have decided in your heart to give, not reluctantly or under compulsion.&rdquo; (2 Corinthians 9:7)
          </blockquote>
          <Card className="p-5">
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="font-medium">Building fund</span>
              <span className="text-muted-foreground">31% of ₦50m</span>
            </div>
            <Progress value={31} className="h-3" indicatorClassName="bg-accent" />
            <p className="mt-2 text-xs text-muted-foreground">412 people have pledged. Thank you!</p>
          </Card>
          <div className="hidden items-center gap-4 rounded-2xl border bg-card p-4 lg:flex">
            <FakeQR seed="give" className="size-24 border" />
            <div className="text-sm">
              <div className="flex items-center gap-1.5 font-medium">
                <QrCode className="size-4" /> Giving in person?
              </div>
              <p className="text-muted-foreground">Scan with your phone camera to give from the church hall.</p>
            </div>
          </div>
        </div>

        <Card className="relative overflow-hidden p-5 sm:p-6">
          <AnimatePresence mode="wait">
            {done ? (
              <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center py-10 text-center">
                <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="grid size-16 place-items-center rounded-full bg-accent">
                  <Heart className="size-8 fill-current text-accent-foreground" />
                </motion.div>
                <h2 className="mt-5 text-2xl font-semibold">Thank you!</h2>
                <p className="mt-1 text-muted-foreground">
                  Your {formatMoney(value)} {cat.toLowerCase()} {recurring ? "every month " : ""}has been received.
                </p>
                <p className="mt-4 text-xs text-muted-foreground">Receipt #GA-2026-11-04821 has been sent to your email.</p>
                <Button variant="outline" className="mt-6" onClick={() => setDone(false)}>
                  Give again
                </Button>
              </motion.div>
            ) : (
              <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
                <div>
                  <div className="mb-2 text-sm font-medium">What are you giving towards?</div>
                  <div className="flex flex-wrap gap-2">
                    {categories.map((c) => (
                      <button key={c} onClick={() => setCat(c)} className={cn("rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors", cat === c ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted")}>
                        {c}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-sm font-medium">Amount</div>
                  <div className="grid grid-cols-3 gap-2">
                    {presets.map((p) => (
                      <motion.button
                        whileTap={{ scale: 0.95 }}
                        key={p}
                        onClick={() => {
                          setAmount(p);
                          setCustom("");
                        }}
                        className={cn("rounded-xl border py-3 text-sm font-semibold tabular-nums transition-colors", !custom && amount === p ? "border-primary bg-secondary ring-1 ring-primary" : "hover:bg-muted")}
                      >
                        {formatMoney(p)}
                      </motion.button>
                    ))}
                  </div>
                  <div className="relative mt-2">
                    <span className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">₦</span>
                    <Input inputMode="numeric" placeholder="Other amount" className="h-12 pl-7 text-base" value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))} />
                  </div>
                </div>
                <label className="flex items-center gap-3 rounded-xl border p-3">
                  <Repeat className="size-5 text-primary" />
                  <span className="flex-1 text-sm">
                    <span className="block font-medium">Make it monthly</span>
                    <span className="block text-xs text-muted-foreground">Cancel any time from your receipt email</span>
                  </span>
                  <Switch checked={recurring} onCheckedChange={setRecurring} />
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {methods.map((m) => (
                    <button key={m.v} onClick={() => setMethod(m.v)} className={cn("flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-medium", method === m.v ? "border-primary bg-secondary ring-1 ring-primary" : "hover:bg-muted")}>
                      <m.icon className="size-5" /> {m.label}
                    </button>
                  ))}
                </div>
                <label className="flex items-center justify-between text-sm">
                  Give anonymously <Switch />
                </label>
                <Button size="lg" className="h-13 w-full text-base" onClick={() => setDone(true)}>
                  <Check /> Give {formatMoney(value)}
                  {recurring && "/month"}
                </Button>
                <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                  <Lock className="size-3.5" /> Funds settle directly to the church&apos;s account
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </Card>
      </div>
      <PublicFooter />
    </div>
  );
}
