"use client";
import * as React from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ACCENTS, THEMES, type CallLayoutMode, type CallPrefs, type CallTheme } from "@/lib/call-prefs";

const layouts: { id: CallLayoutMode; label: string; hint: string }[] = [
  { id: "auto", label: "Auto", hint: "Changes with the call" },
  { id: "gallery", label: "Gallery", hint: "Everyone the same size" },
  { id: "speaker", label: "Speaker", hint: "Whoever talks is big" },
  { id: "focus", label: "Focus", hint: "Only the speaker" },
];

/** Little picture of each layout. */
function LayoutPic({ id, on }: { id: CallLayoutMode; on: boolean }) {
  const cell = (y?: boolean, extra?: string) => <i className={cn("block rounded-[3px]", y ? "bg-[var(--accent)]" : on ? "bg-[#1f1d2b]/35" : "bg-[#1f1d2b]/20", extra)} />;
  const grid = {
    auto: <div className="grid h-full grid-cols-2 grid-rows-2 gap-0.5">{cell(true)}{cell()}{cell()}{cell()}</div>,
    gallery: <div className="grid h-full grid-cols-3 grid-rows-2 gap-0.5">{cell()}{cell()}{cell()}{cell()}{cell()}{cell()}</div>,
    speaker: <div className="grid h-full grid-cols-[3fr_1fr] grid-rows-3 gap-0.5">{cell(true, "row-span-3")}{cell()}{cell()}{cell()}</div>,
    focus: <div className="grid h-full">{cell(true)}</div>,
  }[id];
  return <div className="h-10 rounded-lg bg-white p-1">{grid}</div>;
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1 text-sm">
      {label}
      <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "bg-brand" : "bg-[#d9d1c6]")}>
        <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }} className={cn("absolute top-[3px] size-[18px] rounded-full", on ? "right-[3px] bg-white" : "left-[3px] bg-white")} />
      </button>
    </label>
  );
}

const item = { hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 420, damping: 30 } } };

export function LayoutPanel({ prefs, set, saveDefault, inCall = true, phone = false }: { prefs: CallPrefs; set: (p: Partial<CallPrefs>) => void; saveDefault?: (p: CallPrefs) => Promise<{ synced: boolean }>; inCall?: boolean; phone?: boolean }) {
  const [saving, setSaving] = React.useState(false);
  if (phone) {
    // Flow 4 step 15: four layouts as rows, then three switches for your own view.
    return (
      <div className="flex flex-col gap-3 text-[#1f1d2b]" style={{ ["--accent" as string]: prefs.accent }}>
        <h2 className="text-[17px] font-semibold">Layout</h2>
        <p className="-mt-2 text-[13px] text-[#6f6b80]">These change only what you see.</p>
        <div role="radiogroup" aria-label="Layout" className="overflow-hidden rounded-[18px] bg-white/55 ring-1 ring-white/90">
          {layouts.map((l) => {
            const on = prefs.layout === l.id;
            return (
              <button key={l.id} type="button" role="radio" aria-checked={on} onClick={() => set({ layout: l.id })} className="flex w-full items-center gap-3 border-b border-[#eceaf2] px-4 py-3 text-left last:border-0">
                <span className="w-12 shrink-0"><LayoutPic id={l.id} on={on} /></span>
                <span className="flex-1"><span className="block text-[15px]">{l.label}</span><span className="block text-[13px] text-[#6f6b80]">{l.hint}</span></span>
                {on && <Check className="size-5 text-[#5b5cf0]" strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
        <div className="rounded-[18px] bg-white/55 px-4 py-2 ring-1 ring-white/90">
          <Switch label="Show my own video" on={prefs.selfView} onChange={(v) => set({ selfView: v })} />
          <Switch label="Hide people without video" on={prefs.hideNoVideo} onChange={(v) => set({ hideNoVideo: v })} />
          <Switch label="Mirror my video" on={prefs.mirror} onChange={(v) => set({ mirror: v })} />
        </div>
      </div>
    );
  }
  const shown = layouts;
  return (
    <motion.div initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.04 } } }} className="flex flex-col gap-3 text-[#1f1d2b]" style={{ ["--accent" as string]: prefs.accent }}>
      <motion.div variants={item}>
        <p className="mb-2 text-[13px] font-semibold text-[#67637b]">Layout</p>
        <div className={cn("grid gap-2", phone ? "grid-cols-3" : "grid-cols-4")} role="radiogroup" aria-label="Layout">
          {shown.map((l) => {
            const on = prefs.layout === l.id;
            return (
              <motion.button
                key={l.id}
                type="button"
                role="radio"
                aria-checked={on}
                whileTap={{ scale: 0.94 }}
                whileHover={{ y: -2 }}
                onClick={() => set({ layout: l.id })}
                className={cn("relative flex flex-col gap-1.5 rounded-[14px] border-2 p-1.5 text-center text-xs font-medium transition-colors", on ? "border-brand bg-[#e6e6fe]" : "border-transparent bg-[#f5f3fa]")}
              >
                <LayoutPic id={l.id} on={on} />
                {l.label}
                {on && (
                  <motion.span layoutId="layout-tick" className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-[#5b5cf0] text-white">
                    <Check className="size-3" strokeWidth={3} />
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      {!phone && (
        <motion.div variants={item} className="flex items-center justify-between gap-3 text-sm">
          Tiles on screen
          <div className="flex rounded-full bg-[#eceaf5] p-0.5 text-xs font-semibold">
            {([4, 9, 16] as const).map((n) => (
              <button key={n} type="button" onClick={() => set({ tiles: n })} aria-pressed={prefs.tiles === n} className="relative rounded-full px-3 py-1">
                {prefs.tiles === n && <motion.span layoutId="tiles-pill" className="absolute inset-0 rounded-full bg-[#5b5cf0]" transition={{ type: "spring", stiffness: 500, damping: 34 }} />}
                <span className={cn("relative", prefs.tiles === n && "text-white")}>{n}</span>
              </button>
            ))}
          </div>
        </motion.div>
      )}

      <motion.div variants={item}>
        <p className="mb-2 text-[13px] font-semibold text-[#67637b]">Call colour</p>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Call colour">
          {(Object.keys(THEMES) as CallTheme[]).map((t) => {
            const th = THEMES[t];
            const on = prefs.theme === t;
            return (
              <motion.button key={t} type="button" role="radio" aria-checked={on} whileTap={{ scale: 0.94 }} onClick={() => set({ theme: t })} className={cn("flex flex-col gap-1 rounded-[14px] border-2 p-1.5 text-[11.5px] font-medium", on ? "border-brand bg-[#e6e6fe]" : "border-transparent bg-[#f5f3fa]")}>
                <span className="grid h-8 grid-cols-2 gap-0.5 rounded-lg p-1" style={{ background: th.stage === "transparent" ? "linear-gradient(135deg,#dcd9ff,#f5f3fa 55%,#ffd9e8)" : th.stage }}>
                  <i className="block rounded-[3px]" style={{ background: th.tile }} />
                  <i className="block rounded-[3px]" style={{ background: th.tile, boxShadow: `inset 0 0 0 2px ${prefs.accent}` }} />
                </span>
                {th.label}
              </motion.button>
            );
          })}
        </div>
      </motion.div>

      <motion.div variants={item} className="flex items-center justify-between gap-3 text-sm">
        Highlight colour
        <div className="flex gap-1.5" role="radiogroup" aria-label="Highlight colour">
          {ACCENTS.map((a) => (
            <motion.button
              key={a.value}
              type="button"
              role="radio"
              aria-checked={prefs.accent === a.value}
              aria-label={a.label}
              whileTap={{ scale: 0.85 }}
              animate={{ scale: prefs.accent === a.value ? 1.12 : 1 }}
              onClick={() => set({ accent: a.value })}
              className="size-7 rounded-full border-2 border-white"
              style={{ background: a.value, boxShadow: prefs.accent === a.value ? "0 0 0 2.5px #1f1d2b" : "0 0 0 1px #d9d1c6" }}
            />
          ))}
        </div>
      </motion.div>

      <motion.div variants={item} className="border-t border-[#ede7e0] pt-1">
        <Switch label="Show my own video" on={prefs.selfView} onChange={(v) => set({ selfView: v })} />
        <Switch label="Hide people without video" on={prefs.hideNoVideo} onChange={(v) => set({ hideNoVideo: v })} />
        <Switch label="Mirror my video" on={prefs.mirror} onChange={(v) => set({ mirror: v })} />
        <Switch label="Reduce background noise" on={prefs.noise} onChange={(v) => set({ noise: v })} />
        {!inCall && (
          <>
            <Switch label="Join with camera on" on={prefs.joinCam} onChange={(v) => set({ joinCam: v })} />
            <Switch label="Join with microphone on" on={prefs.joinMic} onChange={(v) => set({ joinMic: v })} />
            <Switch label="Data saver by default" on={prefs.saver} onChange={(v) => set({ saver: v })} />
          </>
        )}
      </motion.div>

      {saveDefault && (
        <motion.div variants={item} className="flex items-center justify-between gap-3 border-t border-[#ede7e0] pt-2.5 text-[13px]">
          <span className="text-[#1f1d2b]/60">{inCall ? "Use this for every call" : "Saved to your account"}</span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              try {
                const r = await saveDefault(prefs);
                toast.success(r.synced ? "Saved for every call" : "Saved on this device");
              } catch (e) {
                toast.error("Couldn’t save", { description: (e as Error).message });
              } finally {
                setSaving(false);
              }
            }}
            className="rounded-full bg-brand px-4 py-2 font-semibold text-white transition-transform active:scale-95"
          >
            {saving ? "Saving…" : inCall ? "Save as default" : "Save"}
          </motion.button>
        </motion.div>
      )}
    </motion.div>
  );
}
