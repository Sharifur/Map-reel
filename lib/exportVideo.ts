import type { Map as MlMap } from "maplibre-gl";
import {
  BufferTarget,
  CanvasSource,
  getFirstEncodableVideoCodec,
  Mp4OutputFormat,
  Output,
  QUALITY_HIGH,
} from "mediabunny";
import { drawFrame, LABEL_FONT } from "./draw";
import { syncCamera, waitForMap } from "./mapSync";
import { sampleFrame, type Timeline } from "./timeline";
import { FPS, type AspectSpec } from "./types";

export interface RenderOptions {
  map: MlMap;
  tl: Timeline;
  spec: AspectSpec;
  lineColor: string;
  signal: AbortSignal;
  onProgress: (done: number, total: number) => void;
  onFrame?: (T: number) => void;
}

/**
 * Renders the animation frame by frame (waiting for every map tile) and encodes
 * an MP4 right in the browser with WebCodecs. No server, no upload.
 */
export async function renderVideo(o: RenderOptions): Promise<{ blob: Blob; codec: string }> {
  if (typeof window === "undefined" || typeof VideoEncoder === "undefined") {
    throw new Error("This browser can't create videos. Please use the latest Chrome, Edge or Safari.");
  }
  const { map, tl, spec } = o;
  const { outW, outH } = spec;
  const k = outW / spec.w;

  await document.fonts.load(`40px ${LABEL_FONT}`).catch(() => undefined);

  const codec = await getFirstEncodableVideoCodec(["avc", "hevc", "vp9", "av1"], {
    width: outW,
    height: outH,
    quality: QUALITY_HIGH,
  });
  if (!codec) {
    throw new Error("This browser can't encode video. Please use the latest Chrome, Edge or Safari.");
  }

  map.setPixelRatio(k);
  await waitForMap(map);

  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Could not create a drawing canvas.");

  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target: new BufferTarget(),
  });
  const source = new CanvasSource(canvas, { codec, quality: QUALITY_HIGH, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS });
  await output.start();

  const total = Math.max(1, Math.round(tl.duration * FPS));
  try {
    for (let i = 0; i < total; i++) {
      if (o.signal.aborted) throw new DOMException("Export cancelled", "AbortError");
      const T = i / FPS;
      const st = sampleFrame(tl, T);
      o.onFrame?.(T);
      syncCamera(map, st.cam);
      await waitForMap(map);

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = "#e9e5dc";
      ctx.fillRect(0, 0, outW, outH);
      ctx.drawImage(map.getCanvas(), 0, 0, outW, outH);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      drawFrame(ctx, tl, st, T, { w: spec.w, h: spec.h, lineColor: o.lineColor, clear: false });

      await source.add(T, 1 / FPS);
      o.onProgress(i + 1, total);
    }
    await output.finalize();
  } catch (err) {
    await output.cancel().catch(() => undefined);
    throw err;
  }

  const buf = output.target.buffer;
  if (!buf) throw new Error("The video came out empty. Please try again.");
  return { blob: new Blob([buf], { type: "video/mp4" }), codec };
}
