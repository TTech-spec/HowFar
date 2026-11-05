"use client";
import * as React from "react";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { Vertical } from "@/lib/verticals";

type Ctx = {
  vertical: Vertical;
  setVertical: (v: Vertical) => void;
  theme: "light" | "dark";
  toggleTheme: () => void;
  dataSaver: boolean;
  setDataSaver: (v: boolean) => void;
};
const AppContext = React.createContext<Ctx | null>(null);

export function useApp() {
  const ctx = React.useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <Providers>");
  return ctx;
}

function read<T extends string>(key: string, fallback: T): T {
  try {
    return (localStorage.getItem(key) as T) || fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [vertical, setV] = React.useState<Vertical>("general");
  const [theme, setTheme] = React.useState<"light" | "dark">("light");
  const [dataSaver, setDataSaver] = React.useState(false);

  React.useEffect(() => {
    setV(read<Vertical>("hf-vertical", "general"));
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  const value = React.useMemo<Ctx>(
    () => ({
      vertical,
      setVertical: (v) => {
        setV(v);
        write("hf-vertical", v);
      },
      theme,
      toggleTheme: () => {
        const next = theme === "dark" ? "light" : "dark";
        setTheme(next);
        document.documentElement.classList.toggle("dark", next === "dark");
        write("hf-theme", next);
      },
      dataSaver,
      setDataSaver,
    }),
    [vertical, theme, dataSaver]
  );

  return (
    <AppContext.Provider value={value}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={200}>
          {children}
          <Toaster position="top-center" richColors closeButton />
        </TooltipProvider>
      </MotionConfig>
    </AppContext.Provider>
  );
}
