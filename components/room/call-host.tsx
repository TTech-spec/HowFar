"use client";
import * as React from "react";
import dynamic from "next/dynamic";
import { useCall } from "@/lib/call-store";

// Browser only: the call code uses audio APIs that don't exist on the server.
const LiveRoom = dynamic(() => import("@/components/room/live-room").then((m) => m.LiveRoom), { ssr: false });

/** Mounted once in the root layout: the call stays connected across pages. */
export function CallHost() {
  const { live, minimised } = useCall();
  if (!live) return null;
  return <LiveRoom key={live.roomName} token={live.token} serverUrl={live.url} roomName={live.roomName} title={live.title} mic={live.mic} cam={live.cam} saver={live.saver} isHost={live.isHost} minimised={minimised} />;
}
