"use client";
import type { Track, TrackProcessor, AudioProcessorOptions } from "livekit-client";
import { loadRnnoise, RnnoiseWorkletNode } from "@sapphi-red/web-noise-suppressor";

let wasm: Promise<ArrayBuffer> | null = null;

/**
 * Free AI background-noise removal (RNNoise, open source), run on the person's own device.
 * Mic → RNNoise → the track LiveKit sends. Removes generators, chatter, typing, fans, traffic.
 */
export class NoiseFilter implements TrackProcessor<Track.Kind.Audio, AudioProcessorOptions> {
  name = "howfar-rnnoise";
  processedTrack?: MediaStreamTrack;
  private ctx?: AudioContext;
  private node?: RnnoiseWorkletNode;
  private src?: MediaStreamAudioSourceNode;

  async init(opts: AudioProcessorOptions) {
    // RNNoise expects 48 kHz audio, so use our own context at that rate.
    this.ctx = new AudioContext({ sampleRate: 48000 });
    wasm ??= loadRnnoise({ url: "/noise/rnnoise.wasm", simdUrl: "/noise/rnnoise_simd.wasm" });
    const [bin] = await Promise.all([wasm, this.ctx.audioWorklet.addModule("/noise/rnnoise-worklet.js")]);
    this.src = this.ctx.createMediaStreamSource(new MediaStream([opts.track]));
    this.node = new RnnoiseWorkletNode(this.ctx, { maxChannels: 1, wasmBinary: bin });
    const out = this.ctx.createMediaStreamDestination();
    this.src.connect(this.node).connect(out);
    if (this.ctx.state === "suspended") await this.ctx.resume().catch(() => {});
    this.processedTrack = out.stream.getAudioTracks()[0];
  }

  async restart(opts: AudioProcessorOptions) {
    await this.destroy();
    await this.init(opts);
  }

  async destroy() {
    this.src?.disconnect();
    this.node?.destroy();
    this.node?.disconnect();
    await this.ctx?.close().catch(() => {});
    this.ctx = this.node = this.src = undefined;
    this.processedTrack = undefined;
  }
}

/** True where the browser can run the filter (AudioWorklet + WebAssembly). */
export function noiseFilterSupported() {
  return typeof window !== "undefined" && typeof AudioWorkletNode !== "undefined" && typeof WebAssembly !== "undefined";
}
