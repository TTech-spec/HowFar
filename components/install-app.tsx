"use client";
import * as React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, Check, Download, Share, SquarePlus, X } from "lucide-react";

type PromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferred: PromptEvent | null = null;
const listeners = new Set<() => void>();

/** Registers the service worker and remembers Android/Chrome's install prompt. */
export function PwaSetup() {
  React.useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred = e as PromptEvent;
      listeners.forEach((l) => l());
    };
    const onInstalled = () => {
      deferred = null;
      listeners.forEach((l) => l());
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}

function useInstall() {
  const [, force] = React.useReducer((x: number) => x + 1, 0);
  const [env, setEnv] = React.useState({ standalone: true, ios: false });
  React.useEffect(() => {
    listeners.add(force);
    const ua = navigator.userAgent;
    setEnv({
      standalone:
        matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true,
      ios:
        /iphone|ipad|ipod/i.test(ua) ||
        (ua.includes("Mac") && navigator.maxTouchPoints > 1),
    });
    return () => void listeners.delete(force);
  }, []);
  return { canPrompt: !!deferred, ...env };
}

/** "Install app" button + instructions sheet (iPhone needs Share → Add to Home Screen). */
export function InstallAppButton({
  className,
  children,
  fallbackHref,
}: {
  className?: string;
  children?: React.ReactNode;
  /** Where to go when the app is already installed, the install pop-up is dismissed, or after the how-to. */
  fallbackHref?: string;
}) {
  const { standalone, ios } = useInstall();
  const [help, setHelp] = React.useState(false);
  const [installed, setInstalled] = React.useState(false);
  if (standalone) return fallbackHref ? <a href={fallbackHref} className={className}>{children}</a> : null;
  async function install() {
    if (deferred) {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      listeners.forEach((l) => l());
      if (outcome === "accepted") setInstalled(true);
      else if (fallbackHref) window.location.href = fallbackHref;
    } else setHelp(true);
  }
  return (
    <>
      <button type="button" onClick={install} className={className}>
        {children ?? (
          <>
            <Download className="size-4" /> Install app
          </>
        )}
      </button>
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {installed && (
              <motion.div key="done" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[100] grid place-items-center bg-[#fdf6e7] p-6 text-center text-[#1c1b17]">
                <div className="flex max-w-xs flex-col items-center gap-3">
                  <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="grid size-20 place-items-center rounded-full bg-[#f7d21e]">
                    <Check className="size-9" strokeWidth={3} />
                  </motion.span>
                  <h2 className="text-2xl font-extrabold tracking-tight">HowFar is on your phone</h2>
                  <p className="text-[15px] text-[#1c1b17]/65">Open it from your home screen any time.</p>
                  <a href={fallbackHref ?? "/dashboard"} className="mt-2 w-full rounded-full bg-[#1c1b17] py-3.5 font-extrabold text-[#fdf6e7]">
                    Open HowFar
                  </a>
                  <button onClick={() => setInstalled(false)} className="text-sm font-bold text-[#1c1b17]/60">
                    Close
                  </button>
                </div>
              </motion.div>
            )}
            {help && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-3 sm:items-center"
                onClick={() => setHelp(false)}
              >
                {ios && (
                  // Points at Safari's Share button at the bottom of the screen.
                  <motion.span aria-hidden animate={{ y: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }} className="pointer-events-none fixed bottom-1 left-1/2 z-[101] -translate-x-1/2 text-[#f7d21e] drop-shadow">
                    <ArrowDown className="size-8" strokeWidth={3} />
                  </motion.span>
                )}
                <motion.div
                  role="dialog"
                  aria-label="Install HowFar"
                  initial={{ y: 40 }}
                  animate={{ y: 0 }}
                  exit={{ y: 40 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-sm rounded-[1.75rem] bg-background p-6 text-foreground shadow-xl"
                >
                  <div className="flex items-start justify-between">
                    <img
                      src="/icons/icon-192.png"
                      alt=""
                      className="size-14 rounded-2xl"
                    />
                    <button
                      aria-label="Close"
                      onClick={() => setHelp(false)}
                      className="grid size-9 place-items-center rounded-full border"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                  <h2 className="mt-4 text-2xl font-extrabold tracking-tight">
                    Add HowFar to your phone
                  </h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">Takes 10 seconds.</p>
                  {ios ? (
                    <ol className="mt-3 space-y-3 text-[15px]">
                      <li className="flex items-center gap-3">
                        <span className="grid size-8 place-items-center rounded-full bg-accent font-bold text-[#1c1b17]">
                          1
                        </span>
                        <span>
                          Tap <Share className="inline size-4" /> <b>Share</b>{" "}
                          at the bottom of Safari
                        </span>
                      </li>
                      <li className="flex items-center gap-3">
                        <span className="grid size-8 place-items-center rounded-full bg-accent font-bold text-[#1c1b17]">
                          2
                        </span>
                        <span>
                          Tap <SquarePlus className="inline size-4" />{" "}
                          <b>Add to Home Screen</b>
                        </span>
                      </li>
                      <li className="flex items-center gap-3">
                        <span className="grid size-8 place-items-center rounded-full bg-accent font-bold text-[#1c1b17]">
                          3
                        </span>
                        <span>
                          Tap <b>Add</b>
                        </span>
                      </li>
                    </ol>
                  ) : (
                    <p className="mt-3 text-[15px] text-muted-foreground">
                      Open your browser menu (<b>⋮</b>) and tap{" "}
                      <b>Install app</b> or <b>Add to Home screen</b>.
                    </p>
                  )}
                  {fallbackHref && (
                    <a href={fallbackHref} className="mt-5 block rounded-full bg-[#1c1b17] py-3 text-center text-[15px] font-extrabold text-[#fdf6e7]">
                      Continue in the browser
                    </a>
                  )}
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
