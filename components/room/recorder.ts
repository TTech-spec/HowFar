"use client";
import * as React from "react";
import { RoomEvent, Track, type Room } from "livekit-client";

/**
 * Records the call in the host's browser: everyone's video drawn onto one picture, everyone's
 * sound mixed together. Nothing is sent anywhere until the host stops; then it is one file.
 */
const W = 854;
const H = 480;
const pickType = () => ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find((t) => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) ?? "";
export const canRecord = () => typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!HTMLCanvasElement.prototype.captureStream && !!pickType();

export type Recording = { blob: Blob; secs: number; ext: string };

export function useCallRecorder(room: Room, title: string) {
  const [on, setOn] = React.useState(false);
  const [secs, setSecs] = React.useState(0);
  const live = React.useRef<{ stop: () => Promise<Recording> } | null>(null);

  React.useEffect(() => {
    if (!on) return;
    const t0 = Date.now();
    const id = setInterval(() => setSecs(Math.round((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(id);
  }, [on]);

  const start = React.useCallback(async () => {
    if (live.current) return;
    const type = pickType();
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const g = canvas.getContext("2d")!;

    // Picture: every video on the call screen, laid out in a grid, with names underneath.
    const draw = () => {
      g.fillStyle = "#17151a";
      g.fillRect(0, 0, W, H);
      const vids = Array.from(document.querySelectorAll<HTMLVideoElement>("[data-call-stage] video")).filter((v) => v.videoWidth > 0 && v.offsetParent !== null);
      if (vids.length === 0) {
        g.fillStyle = "#f4f0ea";
        g.font = "600 30px Inter, system-ui, sans-serif";
        g.textAlign = "center";
        g.fillText(title, W / 2, H / 2 - 6);
        g.fillStyle = "#b9b2bc";
        g.font = "400 16px Inter, system-ui, sans-serif";
        g.fillText(`${room.numParticipants} on the call · cameras off`, W / 2, H / 2 + 24);
        return;
      }
      const cols = Math.ceil(Math.sqrt(vids.length));
      const rows = Math.ceil(vids.length / cols);
      const cw = W / cols;
      const ch = H / rows;
      vids.forEach((v, i) => {
        const x = (i % cols) * cw;
        const y = Math.floor(i / cols) * ch;
        // Fill the cell without stretching.
        const s = Math.max(cw / v.videoWidth, ch / v.videoHeight);
        const sw = cw / s;
        const sh = ch / s;
        try {
          g.drawImage(v, (v.videoWidth - sw) / 2, (v.videoHeight - sh) / 2, sw, sh, x + 2, y + 2, cw - 4, ch - 4);
        } catch {}
      });
    };
    draw();
    const timer = setInterval(draw, 1000 / 12);

    // Sound: my microphone and everyone else's, mixed.
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    const dest = ctx.createMediaStreamDestination();
    const wired = new Set<string>();
    const wire = (t?: MediaStreamTrack | null) => {
      if (!t || t.kind !== "audio" || wired.has(t.id)) return;
      wired.add(t.id);
      try {
        ctx.createMediaStreamSource(new MediaStream([t])).connect(dest);
      } catch {}
    };
    const wireAll = () => {
      room.localParticipant.audioTrackPublications.forEach((p) => wire(p.track?.mediaStreamTrack));
      room.remoteParticipants.forEach((rp) => rp.audioTrackPublications.forEach((p) => wire(p.track?.mediaStreamTrack)));
    };
    wireAll();
    const onTrack = () => wireAll();
    room.on(RoomEvent.TrackSubscribed, onTrack);
    room.on(RoomEvent.LocalTrackPublished, onTrack);
    room.on(RoomEvent.TrackUnmuted, onTrack);
    // A silent source keeps the audio track alive even when everyone is muted.
    const keep = ctx.createGain();
    keep.gain.value = 0;
    const osc = ctx.createOscillator();
    osc.connect(keep).connect(dest);
    osc.start();

    const stream = new MediaStream([...canvas.captureStream(12).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 420_000, audioBitsPerSecond: 48_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const t0 = Date.now();
    rec.start(2000);
    setSecs(0);
    setOn(true);

    live.current = {
      stop: () =>
        new Promise<Recording>((resolve) => {
          rec.onstop = () => {
            clearInterval(timer);
            room.off(RoomEvent.TrackSubscribed, onTrack);
            room.off(RoomEvent.LocalTrackPublished, onTrack);
            room.off(RoomEvent.TrackUnmuted, onTrack);
            stream.getTracks().forEach((t) => t.stop());
            ctx.close().catch(() => {});
            resolve({ blob: new Blob(chunks, { type: type.split(";")[0] }), secs: Math.round((Date.now() - t0) / 1000), ext: type.includes("mp4") ? "mp4" : "webm" });
          };
          rec.stop();
        }),
    };
  }, [room, title]);

  const stop = React.useCallback(async () => {
    const l = live.current;
    if (!l) return null;
    live.current = null;
    setOn(false);
    return l.stop();
  }, []);

  return { on, secs, start, stop, hasVideoTrack: Track.Source.Camera };
}

export const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function download(rec: Recording, name: string) {
  const url = URL.createObjectURL(rec.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.replace(/[^\w -]+/g, "").trim() || "zora-call"}.${rec.ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
