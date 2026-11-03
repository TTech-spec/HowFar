"use client";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

/** Lightweight animated bar chart — no chart lib needed for dashboard sparklines. */
export function MiniBars({
  data,
  labels,
  className,
  barClassName = "bg-accent",
  highlightLast = true,
}: {
  data: number[];
  labels?: string[];
  className?: string;
  barClassName?: string;
  highlightLast?: boolean;
}) {
  const max = Math.max(...data);
  return (
    <div className={cn("flex h-40 items-end gap-1.5 sm:gap-2", className)} role="img" aria-label={`Bar chart, latest value ${data[data.length - 1]}`}>
      {data.map((v, i) => (
        <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: `${(v / max) * 100}%` }}
            transition={{ duration: 0.6, delay: i * 0.03, ease: [0.22, 1, 0.36, 1] }}
            className={cn("w-full rounded-t-md rounded-b-sm", highlightLast && i === data.length - 1 ? "bg-foreground" : barClassName)}
          />
          {labels && <span className="text-[10px] text-muted-foreground">{labels[i]}</span>}
        </div>
      ))}
    </div>
  );
}
