"use client";
import { Switch } from "@/components/ui/switch";

/** One line in a settings screen: label, a quieter hint under it, and a switch on the right. */
export function SwitchRow({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[60px] cursor-pointer items-center gap-4 border-b border-line py-3 last:border-b-0">
      <span className="min-w-0 flex-1">
        <span className="block text-base font-medium">{label}</span>
        {hint && <span className="mt-0.5 block text-[13px] leading-snug text-ink-muted">{hint}</span>}
      </span>
      <Switch checked={on} onCheckedChange={onChange} aria-label={label} className="data-[state=checked]:bg-brand data-[state=unchecked]:bg-line-strong" />
    </label>
  );
}

/** Read and write a small setting kept in this browser (used when no account is connected). */
export function localSetting<T>(key: string, fallback: T): [() => T, (v: T) => void] {
  return [
    () => {
      try {
        const raw = localStorage.getItem(key);
        return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
      } catch {
        return fallback;
      }
    },
    (v) => {
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {}
    },
  ];
}
