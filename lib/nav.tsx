"use client";
import * as React from "react";
import { usePathname, useRouter } from "next/navigation";

/**
 * Back arrows that go to the right place.
 *
 * The app keeps a short list of the screens you opened, in order. A back arrow returns to the
 * screen you actually came from; if there isn't one (you opened a link directly), it goes to
 * that screen's natural parent instead. Finishing a flow replaces the flow in the list, so
 * "back" never drops you into a wizard you already completed.
 */
const KEY = "hf-nav";
const REPLACE = "hf-nav-replace";
const read = (): string[] => {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || "[]");
  } catch {
    return [];
  }
};
const write = (s: string[]) => {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(s.slice(-30)));
  } catch {}
};

/** Mount once inside the app shell. */
export function NavTracker() {
  const pathname = usePathname();
  React.useEffect(() => {
    const stack = read();
    let replace = false;
    try {
      replace = sessionStorage.getItem(REPLACE) === "1";
      sessionStorage.removeItem(REPLACE);
    } catch {}
    if (stack[stack.length - 1] === pathname) return;
    if (replace && stack.length) stack[stack.length - 1] = pathname;
    else if (stack[stack.length - 2] === pathname) stack.pop(); // went back
    else stack.push(pathname);
    // Never keep the same screen twice in a row after a replace.
    if (stack[stack.length - 2] === stack[stack.length - 1]) stack.pop();
    write(stack);
  }, [pathname]);
  return null;
}

/** Go back to where you came from, or to `fallback` when there is nowhere to go back to. */
export function useBack(fallback: string) {
  const router = useRouter();
  return React.useCallback(() => {
    const stack = read();
    const prev = stack[stack.length - 2];
    if (prev && prev !== window.location.pathname) router.back();
    else router.replace(fallback);
  }, [router, fallback]);
}

/** Leave a finished flow: the destination takes the flow's place, so Back skips the flow. */
export function useFinish() {
  const router = useRouter();
  return React.useCallback(
    (path: string) => {
      try {
        sessionStorage.setItem(REPLACE, "1");
      } catch {}
      router.replace(path);
    },
    [router]
  );
}
