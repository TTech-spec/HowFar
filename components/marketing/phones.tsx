"use client";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

function Phone({ className, screen, children }: { className?: string; screen: string; children: React.ReactNode }) {
  return (
    <div className={cn("rounded-[2.4rem] border-[6px] border-[#f08a3c] bg-foreground p-2 shadow-2xl", className)}>
      <div className={cn("flex h-full flex-col gap-2 rounded-[1.9rem] p-4 text-left text-white", screen)}>{children}</div>
    </div>
  );
}

/** Three tilted phones: booking, live meeting, payment. They fan out as they scroll into view. */
export function PhoneTrio() {
  const reduce = useReducedMotion();
  const fan = (x: number, r: number, d: number) =>
    reduce ? {} : { initial: { opacity: 0, x: 0, rotate: 0, y: 60 }, whileInView: { opacity: 1, x, rotate: r, y: r ? 28 : 0 }, viewport: { once: true }, transition: { type: "spring" as const, stiffness: 120, damping: 18, delay: d } };
  return (
    <div className="relative mx-auto flex h-[430px] max-w-3xl items-end justify-center sm:h-[520px]">
      <motion.div {...fan(-24, -7, 0.15)} className="absolute bottom-0 left-1/2 -ml-[200px] w-[170px] sm:-ml-[290px] sm:w-[220px]">
        <Phone className="h-[360px] sm:h-[440px]" screen="bg-gradient-to-b from-[#2bb3a6] to-[#146b63]">
          <b className="text-lg">Pick a time</b>
          <span className="text-xs opacity-85">Tunde · 1:1 coaching</span>
          <span className="mt-2 rounded-xl bg-white/20 p-2 text-sm">9:30 AM</span>
          <span className="rounded-xl bg-white p-2 text-sm font-bold text-[#146b63]">11:00 AM ✓</span>
          <span className="rounded-xl bg-white/20 p-2 text-sm">2:00 PM</span>
        </Phone>
      </motion.div>
      <motion.div {...fan(24, 7, 0.25)} className="absolute bottom-0 left-1/2 ml-[30px] w-[170px] sm:ml-[70px] sm:w-[220px]">
        <Phone className="h-[360px] sm:h-[440px]" screen="bg-gradient-to-b from-[#ff5fa2] to-[#b0237a]">
          <b className="text-lg">Paid ✓</b>
          <span className="text-xs opacity-85">₦25,000 · USSD *737#</span>
          <span className="mt-2 rounded-xl bg-white/20 p-2 text-sm">Receipt sent</span>
          <span className="rounded-xl bg-white/20 p-2 text-sm">Added to calendar</span>
        </Phone>
      </motion.div>
      <motion.div {...fan(0, 0, 0)} className="relative z-10 w-[200px] sm:w-[250px]">
        <Phone className="h-[410px] sm:h-[500px]" screen="bg-gradient-to-b from-[#1aa0d8] to-[#0d5170]">
          <b className="text-xl">Sunday Service</b>
          <span className="text-xs opacity-85">Grace Assembly · 214 in room</span>
          <div className="grid flex-1 place-items-center">
            <motion.span
              animate={reduce ? undefined : { boxShadow: ["0 0 0 0 rgba(247,210,30,.6)", "0 0 0 18px rgba(247,210,30,0)"] }}
              transition={{ repeat: Infinity, duration: 1.6 }}
              className="grid size-24 place-items-center rounded-full bg-accent text-3xl font-extrabold text-foreground"
            >
              PG
            </motion.span>
          </div>
          <div className="flex justify-center gap-2 text-2xl">
            {["🙏🏾", "🙌🏾", "❤️"].map((e, i) => (
              <motion.span key={e} animate={reduce ? undefined : { y: [0, -8, 0] }} transition={{ repeat: Infinity, duration: 1.8, delay: i * 0.25 }}>
                {e}
              </motion.span>
            ))}
          </div>
        </Phone>
      </motion.div>
    </div>
  );
}
