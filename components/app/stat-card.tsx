"use client";
import * as React from "react";
import { motion } from "framer-motion";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { fadeUp } from "@/lib/motion";

export function StatCard({
  label,
  value,
  delta,
  icon: Icon,
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  delta?: number;
  icon?: React.ComponentType<{ className?: string }>;
  hint?: string;
  className?: string;
}) {
  const up = (delta ?? 0) >= 0;
  return (
    <motion.div variants={fadeUp}>
      <Card className={cn("p-4 sm:p-5", className)}>
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground sm:text-sm">
          {label}
          {Icon && (
            <span className="grid size-8 place-items-center rounded-lg bg-secondary text-primary">
              <Icon className="size-4" />
            </span>
          )}
        </div>
        <div className="mt-2 text-xl font-semibold tracking-tight tabular-nums sm:text-2xl">{value}</div>
        <div className="mt-1 flex items-center gap-1.5 text-xs">
          {delta !== undefined && (
            <span className={cn("inline-flex items-center gap-0.5 font-medium", up ? "text-success" : "text-destructive")}>
              {up ? <TrendingUp className="size-3.5" /> : <TrendingDown className="size-3.5" />}
              {Math.abs(delta)}%
            </span>
          )}
          {hint && <span className="text-muted-foreground">{hint}</span>}
        </div>
      </Card>
    </motion.div>
  );
}
