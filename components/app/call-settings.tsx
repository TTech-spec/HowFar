"use client";
import { motion } from "framer-motion";
import { Video } from "lucide-react";
import { useCallPrefs, themeVars, THEMES } from "@/lib/call-prefs";
import { LayoutPanel } from "@/components/room/layout-panel";

/** Settings → Calls: your default layout and colours for every call, with a live preview. */
export function CallSettings() {
  const { prefs, set, saveDefault } = useCallPrefs();
  const light = THEMES[prefs.theme]?.light;
  return (
    <motion.section initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1], delay: 0.1 }} className="mt-6 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <span className="grid size-9 place-items-center rounded-xl bg-[#f7d21e] text-[#1c1b17]">
          <Video className="size-4" />
        </span>
        <div>
          <h2 className="text-lg font-extrabold">Calls</h2>
          <p className="text-sm text-muted-foreground">How your calls look. Only changes your screen.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded-2xl bg-[#fdf6e7] p-4">
          <LayoutPanel prefs={prefs} set={set} saveDefault={saveDefault} inCall={false} />
        </div>
        {/* Live preview of your choices */}
        <motion.div layout className="flex flex-col gap-2 rounded-2xl p-3 transition-colors duration-500" style={{ ...themeVars(prefs), background: "var(--stage)" }}>
          <p className={`text-[11px] font-extrabold tracking-[0.14em] uppercase ${light ? "text-[#1c1b17]/55" : "text-white/55"}`}>Preview</p>
          <motion.div layout className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: prefs.layout === "speaker" ? "3fr 1fr" : prefs.layout === "focus" ? "1fr" : "repeat(3, minmax(0, 1fr))", minHeight: 220 }}>
            {(prefs.layout === "focus" ? [0] : prefs.layout === "speaker" ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5].filter((i) => prefs.selfView || i !== 5)).map((i) => (
              <motion.div
                key={`${prefs.layout}-${i}`}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", stiffness: 380, damping: 30, delay: i * 0.03 }}
                className="grid place-items-center rounded-xl"
                style={{ background: "var(--stage-tile)", boxShadow: i === 0 ? "inset 0 0 0 3px var(--accent)" : undefined, gridRow: prefs.layout === "speaker" && i === 0 ? "span 3" : undefined }}
              >
                <span className="grid size-9 place-items-center rounded-full text-xs font-extrabold text-[#1c1b17]" style={{ background: "var(--accent)" }}>
                  {["AH", "BO", "CO", "DA", "EM", "You"][i]}
                </span>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </div>
    </motion.section>
  );
}
