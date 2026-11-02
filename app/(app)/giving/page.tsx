"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowDownToLine, Banknote, CreditCard, ExternalLink, HandCoins, Landmark, QrCode, RotateCcw, Smartphone, Target, Wallet, Hash } from "lucide-react";
import { useApp } from "@/components/providers";
import { verticals } from "@/lib/verticals";
import { givingCategories, transactions, weekly } from "@/lib/mock-data";
import { cn, formatMoney } from "@/lib/utils";
import { stagger, fadeUp } from "@/lib/motion";
import { PageHeader } from "@/components/app/page-header";
import { StatCard } from "@/components/app/stat-card";
import { MiniBars } from "@/components/app/mini-bars";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

const methodIcon = (m: string) =>
  m.startsWith("USSD") ? Hash : m.startsWith("Bank") ? Landmark : m.includes("MoMo") ? Smartphone : CreditCard;

const statusVariant = { succeeded: "success", pending: "warning", refunded: "outline", failed: "destructive" } as const;

export default function GivingPage() {
  const { vertical } = useApp();
  const t = verticals[vertical];
  const isChurch = vertical === "church";
  const total = givingCategories.reduce((a, c) => a + c.total, 0);

  return (
    <motion.div variants={stagger} initial="hidden" animate="show">
      <PageHeader
        title={t.money}
        description={isChurch ? "Tithes, offerings and pledges go straight to the church's account." : "Paid bookings, packages and payouts in local currency."}
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/give/grace-assembly">
                <ExternalLink /> {isChurch ? "Giving page" : "Checkout preview"}
              </Link>
            </Button>
            <Button size="sm">
              <ArrowDownToLine /> Export
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label={isChurch ? "Given this month" : "Gross revenue"} value={formatMoney(isChurch ? 95150000 : 168000000)} delta={12} icon={HandCoins} hint="vs Oct" />
        <StatCard label="Available for payout" value={formatMoney(42600000)} icon={Wallet} hint="Next: Fri, auto" />
        <StatCard label={isChurch ? "Recurring givers" : "Active packages"} value={isChurch ? "142" : "17"} delta={6} icon={RotateCcw} hint="this month" />
        <StatCard label="Platform fees" value={formatMoney(isChurch ? 1427000 : 5880000)} icon={Banknote} hint={isChurch ? "1.5% flat" : "3.5%"} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <motion.div variants={fadeUp} className="lg:col-span-2">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>{isChurch ? "Giving by category" : "Revenue by week"}</CardTitle>
              <CardDescription>{isChurch ? "November, all branches" : "Last 12 weeks, in ₦ millions"}</CardDescription>
            </CardHeader>
            <CardContent>
              {isChurch ? (
                <div className="space-y-5">
                  <div className="flex h-4 overflow-hidden rounded-full">
                    {givingCategories.map((c, i) => (
                      <motion.div
                        key={c.id}
                        className={c.color}
                        initial={{ width: 0 }}
                        animate={{ width: `${(c.total / total) * 100}%` }}
                        transition={{ delay: i * 0.08, duration: 0.6 }}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {givingCategories.map((c) => (
                      <div key={c.id} className="flex items-center gap-3">
                        <span className={cn("size-3 rounded-sm", c.color)} />
                        <span className="flex-1 text-sm">{c.name}</span>
                        <span className="text-sm font-medium tabular-nums">{formatMoney(c.total)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <MiniBars data={weekly.revenue} barClassName="bg-accent" labels={weekly.revenue.map((_, i) => `W${i + 1}`)} />
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={fadeUp}>
          <Card className="h-full">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="size-5 text-accent-foreground dark:text-accent" /> {isChurch ? "Building fund pledge" : "Package credits"}
              </CardTitle>
              <CardDescription>{isChurch ? "₦50,000,000 goal · 412 pledgers" : "38 credits outstanding across 17 clients"}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-end justify-between">
                  <span className="text-3xl font-semibold tabular-nums">31%</span>
                  <span className="text-sm text-muted-foreground">{formatMoney(156000000)} raised</span>
                </div>
                <Progress value={31} className="mt-2 h-3" indicatorClassName="bg-accent" />
              </div>
              <div className="rounded-lg bg-muted/60 p-3 text-sm">
                <b>23 lapsed recurring givers</b> haven&apos;t given in 60+ days. A gentle check-in is drafted. It never pressures anyone.
              </div>
              <Button variant="outline" size="sm" className="w-full">
                Review check-in draft
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <motion.div variants={fadeUp} className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Transactions</CardTitle>
            <Badge variant="secondary">Live</Badge>
          </CardHeader>
          <CardContent className="px-2 sm:px-5">
            <ul className="divide-y">
              {transactions.map((tx) => {
                const Icon = methodIcon(tx.method);
                return (
                  <li key={tx.id} className="flex items-center gap-3 px-3 py-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-muted">
                      <Icon className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{tx.who}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {tx.what} · {tx.method} · {tx.when}
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className={cn("text-sm font-semibold tabular-nums", tx.status === "refunded" && "text-muted-foreground line-through")}>{formatMoney(tx.amount)}</span>
                      <Badge variant={statusVariant[tx.status as keyof typeof statusVariant]} className="capitalize">
                        {tx.status}
                      </Badge>
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Payout account</CardTitle>
            <CardDescription>Settles directly via split/sub-account.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-xl bg-gradient-to-br from-primary to-primary/75 p-4 text-primary-foreground shadow-md">
              <div className="flex items-center justify-between text-xs opacity-80">
                <span>Settlement account</span>
                <Landmark className="size-4" />
              </div>
              <div className="mt-6 font-mono text-lg tracking-wider">•••• •••• 4821</div>
              <div className="mt-1 flex justify-between text-xs opacity-80">
                <span>GTBank · {t.org}</span>
                <span>KYB verified</span>
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center text-[11px] text-muted-foreground">
              {[
                { i: CreditCard, l: "Card" },
                { i: Landmark, l: "Transfer" },
                { i: Hash, l: "USSD" },
                { i: QrCode, l: "QR" },
              ].map((m) => (
                <div key={m.l} className="flex flex-col items-center gap-1 rounded-lg border p-2">
                  <m.i className="size-4 text-foreground" />
                  {m.l}
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">Paystack (NG) is the primary provider, with Flutterwave as a fallback. Amounts are stored in kobo.</p>
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
