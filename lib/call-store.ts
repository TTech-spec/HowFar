"use client";
import * as React from "react";

/* The live call lives above every page, so it keeps running while you move around the app (Flow 15 steps 11–15). */
export type LiveCall = { token: string; url: string; roomName: string; title: string; mic: boolean; cam: boolean; saver: boolean; isHost: boolean };
type State = { live: LiveCall | null; minimised: boolean };

let state: State = { live: null, minimised: false };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => {
  state = { ...state, ...p };
  subs.forEach((f) => f());
};

export const startCall = (c: LiveCall) => set({ live: c, minimised: false });
export const endCall = () => set({ live: null, minimised: false });
export const minimiseCall = () => set({ minimised: true });
export const restoreCall = () => set({ minimised: false });

export function useCall() {
  return React.useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    () => state,
    () => state
  );
}
