"use client";
import { useBack, useFinish } from "@/lib/nav";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PersonAvatar, SectionLabel, ZIcon } from "@/components/app/zora";
import { Done, FlowScreen, Primary } from "@/components/app/flow";
import { Button } from "@/components/ui/button";
import { answerRequest, first, fmtDate, fmtDay, fmtDayTime, fmtTime, useZora } from "@/lib/zora";

/** Flow 2.6–2.7: someone asked to meet. Pick one of their times, or decline. */
export default function RequestPage() {
  const { id } = useParams<{ id: string }>();
  const finish = useFinish();
  const router = useRouter();
  const z = useZora();
  const r = z.meet_requests.find((x) => x.id === id);
  const [pick, setPick] = React.useState<string | null>(null);
  // Start on their first offered time, so accepting is one tap.
  const firstOption = r && r.from_id !== z.me?.id && r.status === "pending" ? r.options[0] ?? null : null;
  React.useEffect(() => {
    if (firstOption) setPick((p) => p ?? firstOption);
  }, [firstOption]);
  const [done, setDone] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  if (z.loading) return <div className="min-h-[60vh]" aria-busy />;
  if (!r) return <FlowScreen close backTo="/dashboard"><p className="text-ink-muted">This request is no longer here.</p></FlowScreen>;
  const mine = r.from_id === z.me?.id;
  const picked = pick ?? r.picked_for;

  async function answer(when: string | null) {
    setBusy(true);
    try {
      await answerRequest(r!.id, when ? new Date(when) : null);
      if (when) setDone(true);
      else finish("/dashboard");
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  }

  if (done || r.status === "accepted") {
    const them = mine ? r.to_name : r.from_name;
    return (
      <FlowScreen close closeRight="Request · confirmed" className="lg:max-w-[760px]" onBack={() => finish("/dashboard")} footer={<div className="lg:hidden"><Primary variant="dark" onClick={() => finish("/dashboard")}>Done</Primary></div>}>
        <Done
          mark={
            <div className="relative mx-auto grid place-items-center lg:size-[150px]">
              <span data-fx="ring" className="absolute inset-0 hidden rounded-full border border-brand/15 lg:block" />
              <span data-fx="ring" className="absolute inset-[14px] hidden rounded-full border border-brand/30 lg:block" />
              <div className="relative flex justify-center">
                <PersonAvatar name={mine ? them : z.me?.name ?? "You"} size={92} className="lg:!size-[72px]" />
                <PersonAvatar name={mine ? z.me?.name ?? "You" : them} size={92} className="-ml-5 ring-4 ring-background lg:!size-[72px]" />
              </div>
            </div>
          }
          title={`You’re meeting ${first(them)}`}
          accent={picked ? `${fmtDate(picked)} · ${fmtTime(picked)}` : undefined}
          sub="Zora will ring you both. It’s in your calendar."
        >
          {/* Desktop (Figma 2.7): the two ways on sit right under the message */}
          <div className="mt-6 hidden gap-2.5 lg:flex">
            <Button variant="dark" onClick={() => finish("/dashboard")}>Back to meetings</Button>
            <Button variant="secondary" onClick={() => router.push(r.room ? `/meetings/${r.room}` : "/calendar")}><ZIcon name="plus-sm" className="size-4" /> Add someone</Button>
          </div>
        </Done>
      </FlowScreen>
    );
  }

  return (
    <FlowScreen
      close
      closeRight="Request · from your Home"
      className="lg:max-w-[760px]"
      backTo="/dashboard"
      footer={
        mine ? null : (
          <div className="flex gap-2 lg:hidden">
            <Button size="xl" variant="secondary" disabled={busy} onClick={() => answer(null)}>Decline</Button>
            <Button size="xl" className="flex-1" disabled={!pick || busy} onClick={() => answer(pick)}>{pick ? `Accept ${new Date(pick).toLocaleDateString(undefined, { weekday: "short" })} ${fmtTime(pick)}` : "Pick a time"}</Button>
          </div>
        )
      }
    >
      <div className="flex flex-col items-center text-center lg:pt-6">
        <span className="lg:hidden"><PersonAvatar name={mine ? r.to_name : r.from_name} size={72} /></span>
        {/* Desktop (Figma 2.6): the person sits inside two soft rings */}
        <span className="relative hidden size-[150px] place-items-center lg:grid">
          <span data-fx="ring" className="absolute inset-0 rounded-full border border-brand/15" />
          <span data-fx="ring" className="absolute inset-[18px] rounded-full border border-brand/30" />
          <PersonAvatar name={mine ? r.to_name : r.from_name} size={84} />
        </span>
        <h1 className="mt-4 text-[26px] font-bold tracking-[-0.6px]">{mine ? `You asked ${first(r.to_name)}` : `${first(r.from_name)} wants to meet`}</h1>
        {r.about && <p className="mt-1.5 text-[15px] text-ink-muted">“{r.about}”</p>}
      </div>
      <SectionLabel className="mt-6 lg:text-center">{mine ? `Waiting for ${first(r.to_name)} to pick` : "Pick a time"} · {r.duration_min} min</SectionLabel>
      <div className="mt-2 flex flex-col gap-2 lg:mt-4 lg:flex-row lg:justify-center lg:gap-3">
        {r.options.map((o) => {
          const on = pick === o;
          return (
            <button key={o} disabled={mine} onClick={() => setPick(o)} className={cn("flex h-[58px] items-center justify-between rounded-lg border-2 bg-surface px-4 text-left text-base font-medium lg:h-20 lg:w-[168px] lg:justify-center lg:text-center", on ? "border-brand lg:border-ink lg:bg-ink lg:text-background" : "border-transparent")}>
              <span className="lg:hidden">{fmtDayTime(o)}</span>
              <span className="hidden lg:block">
                <span className={cn("block text-[13px] font-normal", on ? "text-background/70" : "text-ink-muted")}>{fmtDay(o)}</span>
                <span className="block font-display text-[22px] font-bold tracking-[-0.4px] tabular-nums">{fmtTime(o)}</span>
              </span>
              {!mine && (
                <span className={cn("grid size-6 place-items-center rounded-full lg:hidden", on ? "bg-brand text-white" : "border-2 border-line-strong")}>{on && <ZIcon name="check" className="size-3.5" />}</span>
              )}
            </button>
          );
        })}
      </div>
      {/* Desktop: the answer sits right under the times, as in the Figma */}
      {!mine && (
        <div className="mt-7 hidden flex-col items-center gap-3 lg:flex">
          <div className="flex gap-2.5">
            <Button size="lg" disabled={!pick || busy} onClick={() => answer(pick)}>{pick ? `Accept ${fmtDay(pick).split(" ")[0]} ${fmtTime(pick)}` : "Pick a time"}</Button>
            <Button size="lg" variant="secondary" disabled={busy} onClick={() => router.push("/meet/ask")}>Suggest another time</Button>
          </div>
          <button disabled={busy} onClick={() => answer(null)} className="h-9 px-3 text-sm text-ink-muted hover:text-ink">Decline</button>
        </div>
      )}
    </FlowScreen>
  );
}
