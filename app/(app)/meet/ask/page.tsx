"use client";
import { useBack, useFinish } from "@/lib/nav";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { PersonAvatar, SectionLabel, Segmented, ZIcon } from "@/components/app/zora";
import { Chip, DayStrip, Done, FlowScreen, FlowTitle, PeoplePicker, Primary, TimeGrid } from "@/components/app/flow";
import { type Contact, createRequest, ensureContact, first, fmtDayTime, useZora } from "@/lib/zora";

/** Flow 2: ask one person to meet. You offer up to three times; they pick one. */
function Ask() {
  const router = useRouter();
  const leave = useBack("/dashboard");
  const finish = useFinish();
  const params = useSearchParams();
  const z = useZora();
  const [step, setStep] = React.useState(1);
  const [who, setWho] = React.useState<Contact | null>(null);
  const [about, setAbout] = React.useState("");
  const [day, setDay] = React.useState(() => new Date());
  const [options, setOptions] = React.useState<Date[]>([]);
  const [saving, setSaving] = React.useState(false);

  const preset = React.useRef(false);
  React.useEffect(() => {
    if (preset.current || z.loading) return;
    preset.current = true;
    const c = z.contacts.find((x) => x.id === params.get("with"));
    if (c) {
      setWho(c);
      setStep(2);
    }
  }, [z.loading, z.contacts, params]);

  const togglePick = (d: Date) => setOptions((o) => (o.some((x) => x.getTime() === d.getTime()) ? o.filter((x) => x.getTime() !== d.getTime()) : o.length >= 3 ? (toast("Three options is plenty"), o) : [...o, d].sort((a, b) => a.getTime() - b.getTime())));

  async function send() {
    if (!who) return;
    setSaving(true);
    try {
      await createRequest({ to: who, about, duration: 30, options });
      setStep(5);
    } catch (e) {
      toast.error("Couldn’t send the request", { description: (e as Error).message });
    }
    setSaving(false);
  }

  if (step === 5 && who)
    return (
      <FlowScreen close onBack={() => finish("/dashboard")} footer={<Primary variant="dark" onClick={() => finish("/dashboard")}>Done</Primary>}>
        <Done
          mark={
            <div className="relative mx-auto grid size-[190px] place-items-center">
              <span data-fx="ring" className="absolute inset-0 rounded-full border border-brand/15" />
              <span data-fx="ring" className="absolute inset-[26px] rounded-full border border-brand/30" />
              <span data-fx="pop" className="relative"><PersonAvatar name={who.name} size={92} /></span>
            </div>
          }
          title="Request sent"
          sub={`We’ll tell you the moment ${first(who.name)} picks a time.`}
        />
      </FlowScreen>
    );

  return (
    <FlowScreen
      close={step === 1}
      onBack={() => (step === 1 ? leave() : setStep(step - 1))}
      step={step}
      steps={4}
      right={step === 2 ? <button onClick={() => setStep(3)}>Skip</button> : null}
      footer={
        step === 1 ? (
          <Primary disabled={!who} onClick={() => setStep(2)}>Next</Primary>
        ) : step === 2 ? (
          <Primary onClick={() => setStep(3)}>Next</Primary>
        ) : step === 3 ? (
          <Primary disabled={options.length === 0} onClick={() => setStep(4)}>{options.length ? `Next · ${options.length} ${options.length === 1 ? "option" : "options"}` : "Pick at least one time"}</Primary>
        ) : (
          <Primary disabled={saving} onClick={send}>{saving ? "Sending…" : "Send request"}</Primary>
        )
      }
    >
      {step === 1 && (
        <>
          <FlowTitle>Who do you want to meet?</FlowTitle>
          <div className="mt-5">
            <PeoplePicker
              single
              contacts={z.contacts}
              selected={who ? [who.id] : []}
              onToggle={(c) => setWho(who?.id === c.id ? null : c)}
              onAddNew={async (t) => {
                try {
                  setWho(await ensureContact(t));
                } catch (e) {
                  toast.error((e as Error).message);
                }
              }}
            />
          </div>
        </>
      )}

      {step === 2 && who && (
        <>
          <div className="flex items-center gap-3">
            <PersonAvatar name={who.name} size={36} />
            <span className="text-sm text-ink-muted">Asking {first(who.name)}</span>
          </div>
          <h1 className="mt-4 text-[32px] leading-[1.15] font-bold tracking-[-0.9px]">What about?</h1>
          <textarea autoFocus value={about} onChange={(e) => setAbout(e.target.value)} rows={3} placeholder="Pricing questions before the launch" className="mt-4 w-full resize-none rounded-lg bg-surface p-4 text-base outline-none placeholder:text-ink-faint" />
          <div className="mt-3 flex flex-wrap gap-2">
            {["Quick catch-up", "Advice", "Intro"].map((s) => (
              <Chip key={s} onClick={() => setAbout(s)}>{s}</Chip>
            ))}
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <FlowTitle>When works for you?</FlowTitle>
          <Segmented className="mt-4" value="options" onChange={(v) => v === "one" && who && router.push(`/meet/new?with=${who.id}`)} options={[{ value: "one", label: "One time" }, { value: "options", label: "Give options" }]} />
          <div className="mt-4"><DayStrip value={day} onChange={setDay} marked={(d) => options.some((o) => o.toDateString() === d.toDateString())} /></div>
          <div className="mt-3"><TimeGrid day={day} selected={(d) => options.some((o) => o.getTime() === d.getTime())} onPick={togglePick} /></div>
          <div className="mt-4 flex flex-wrap gap-2">
            {options.map((o) => (
              <button key={o.getTime()} onClick={() => togglePick(o)} className="h-9 rounded-full bg-ink px-3.5 text-[13px] font-medium text-background">
                {o.toLocaleDateString(undefined, { weekday: "short" })} {o.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false })}
              </button>
            ))}
          </div>
        </>
      )}

      {step === 4 && who && (
        <>
          <div className="flex items-center gap-3.5">
            <PersonAvatar name={who.name} size={56} />
            <div>
              <p className="text-[13px] text-ink-muted">Asking</p>
              <p className="font-display text-[22px] font-bold tracking-[-0.4px]">{who.name}</p>
            </div>
          </div>
          {about && <p className="mt-4 text-[15px]">“{about}”</p>}
          <SectionLabel className="mt-5">{first(who.name)} picks one</SectionLabel>
          <div className="mt-2 border-t border-line">
            {options.map((o) => (
              <div key={o.getTime()} className="flex h-[52px] items-center gap-3.5 border-b border-line">
                <ZIcon name="calendar-sm" className="size-5 text-ink-muted" />
                <span className="flex-1 text-base">{fmtDayTime(o)}</span>
                <span className="text-sm text-ink-muted">30 min</span>
              </div>
            ))}
          </div>
        </>
      )}
    </FlowScreen>
  );
}

export default function Page() {
  return (
    <React.Suspense>
      <Ask />
    </React.Suspense>
  );
}
