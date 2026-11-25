"use client";
import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { PersonAvatar, SectionLabel, ZIcon } from "@/components/app/zora";
import { Done, FlowScreen, Primary } from "@/components/app/flow";
import { Button } from "@/components/ui/button";
import { answerRequest, first, fmtDayTime, fmtTime, useZora } from "@/lib/zora";

/** Flow 2.6–2.7: someone asked to meet. Pick one of their times, or decline. */
export default function RequestPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const z = useZora();
  const r = z.meet_requests.find((x) => x.id === id);
  const [pick, setPick] = React.useState<string | null>(null);
  const [done, setDone] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  if (z.loading) return <div className="min-h-[60vh]" aria-busy />;
  if (!r) return <FlowScreen close onBack={() => router.push("/dashboard")}><p className="text-ink-muted">This request is no longer here.</p></FlowScreen>;
  const mine = r.from_id === z.me?.id;
  const picked = pick ?? r.picked_for;

  async function answer(when: string | null) {
    setBusy(true);
    try {
      await answerRequest(r!.id, when ? new Date(when) : null);
      if (when) setDone(true);
      else router.push("/dashboard");
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  }

  if (done || r.status === "accepted")
    return (
      <FlowScreen close onBack={() => router.push("/dashboard")} footer={<Primary variant="dark" onClick={() => router.push("/dashboard")}>Done</Primary>}>
        <Done
          mark={
            <div className="mx-auto flex justify-center">
              <PersonAvatar name={mine ? r.to_name : z.me?.name ?? "You"} size={92} />
              <PersonAvatar name={mine ? z.me?.name ?? "You" : r.from_name} size={92} className="-ml-5 ring-4 ring-background" />
            </div>
          }
          title="You’re meeting"
          accent={picked ? fmtDayTime(picked) : undefined}
          sub="It’s on both your Meetings screens."
        />
      </FlowScreen>
    );

  return (
    <FlowScreen
      close
      className="lg:max-w-[760px]"
      onBack={() => router.push("/dashboard")}
      footer={
        mine ? null : (
          <div className="flex gap-2 lg:mx-auto lg:w-[420px]">
            <Button size="xl" variant="secondary" disabled={busy} onClick={() => answer(null)}>Decline</Button>
            <Button size="xl" className="flex-1" disabled={!pick || busy} onClick={() => answer(pick)}>{pick ? `Accept ${new Date(pick).toLocaleDateString(undefined, { weekday: "short" })} ${fmtTime(pick)}` : "Pick a time"}</Button>
          </div>
        )
      }
    >
      <div className="flex flex-col items-center text-center lg:pt-10">
        <PersonAvatar name={mine ? r.to_name : r.from_name} size={72} />
        <h1 className="mt-4 text-[26px] font-bold tracking-[-0.6px]">{mine ? `You asked ${first(r.to_name)}` : `${first(r.from_name)} wants to meet`}</h1>
        {r.about && <p className="mt-1.5 text-[15px] text-ink-muted">“{r.about}”</p>}
      </div>
      <SectionLabel className="mt-6 lg:text-center">{mine ? `Waiting for ${first(r.to_name)} to pick` : "Pick a time"} · {r.duration_min} min</SectionLabel>
      <div className="mt-2 flex flex-col gap-2 lg:mt-4 lg:flex-row lg:justify-center lg:gap-3">
        {r.options.map((o) => {
          const on = pick === o;
          return (
            <button key={o} disabled={mine} onClick={() => setPick(o)} className={cn("flex h-[58px] items-center justify-between rounded-lg border-2 bg-surface px-4 text-left text-base font-medium lg:h-20 lg:w-[168px] lg:justify-center lg:text-center", on ? "border-brand lg:border-ink lg:bg-ink lg:text-background" : "border-transparent")}>
              {fmtDayTime(o)}
              {!mine && (
                <span className={cn("grid size-6 place-items-center rounded-full lg:hidden", on ? "bg-brand text-white" : "border-2 border-line-strong")}>{on && <ZIcon name="check" className="size-3.5" />}</span>
              )}
            </button>
          );
        })}
      </div>
    </FlowScreen>
  );
}
