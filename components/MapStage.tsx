"use client";

import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Map as MlMap, setWorkerUrl } from "maplibre-gl";
import { mdiPause, mdiPlay, mdiRestart } from "@mdi/js";
import { Icon } from "./Icon";
import { drawFrame } from "@/lib/draw";
import { renderVideo } from "@/lib/exportVideo";
import { MAP_STYLE, syncCamera, tidyStyle } from "@/lib/mapSync";
import { sampleFrame, worldCam, type Timeline } from "@/lib/timeline";
import type { AspectSpec } from "@/lib/types";

export interface StageHandle {
  exportVideo(onProgress: (done: number, total: number) => void, signal: AbortSignal): Promise<{ blob: Blob; codec: string }>;
}

interface Props {
  timeline: Timeline | null;
  spec: AspectSpec;
  lineColor: string;
  ref?: Ref<StageHandle>;
}

const fmt = (t: number) => {
  const s = Math.max(0, Math.floor(t));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export default function MapStage({ timeline, spec, lineColor, ref }: Props) {
  const areaRef = useRef<HTMLDivElement>(null);
  const mapDivRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<MlMap | null>(null);

  const tlRef = useRef(timeline);
  const specRef = useRef(spec);
  const colorRef = useRef(lineColor);
  const timeRef = useRef(0);
  const frameT = useRef(0);
  const exportingRef = useRef(false);
  const readyRef = useRef(false);

  const [scale, setScale] = useState(0.5);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [exporting, setExporting] = useState(false);

  const duration = timeline?.duration ?? 0;

  /** Draw the overlay for the frame the map is showing. Runs inside the map's render. */
  const paint = useCallback(() => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const sp = specRef.current;
    const k = c.width / sp.w;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    const tl = tlRef.current;
    const T = frameT.current;
    drawFrame(ctx, tl, tl ? sampleFrame(tl, T) : null, T, { w: sp.w, h: sp.h, lineColor: colorRef.current });
  }, []);

  /** Point the map at time T; the overlay follows on the map's next render. */
  const showFrame = useCallback(
    (T: number) => {
      frameT.current = T;
      const map = mapRef.current;
      const tl = tlRef.current;
      const sp = specRef.current;
      if (map) {
        syncCamera(map, tl ? sampleFrame(tl, T).cam : worldCam(sp.w, sp.h));
        map.triggerRepaint();
      }
      // Once the map is live, the overlay is drawn in its render event so the two never drift apart
      if (!map || !readyRef.current) paint();
    },
    [paint],
  );

  // Create the map once
  useEffect(() => {
    const el = mapDivRef.current;
    if (!el) return;
    // The map's worker is copied into /public on npm install (see package.json "postinstall")
    setWorkerUrl("/maplibre-gl-worker.mjs");
    const map = new MlMap({
      container: el,
      style: MAP_STYLE,
      interactive: false,
      attributionControl: false,
      fadeDuration: 0,
      validateStyle: false,
      pixelRatio: 1,
      center: [0, 20],
      zoom: 1,
      canvasContextAttributes: { preserveDrawingBuffer: true, antialias: true },
    });
    mapRef.current = map;
    map.on("style.load", () => tidyStyle(map));
    map.on("load", () => {
      readyRef.current = true;
      setReady(true);
    });
    map.on("render", paint);
    map.on("error", (e) => {
      if (!readyRef.current) setMapError("The map could not load. Check your internet connection and refresh.");
      console.warn("[map]", e.error?.message ?? e);
    });
    return () => {
      readyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, [paint]);

  // Fit the preview frame into the available space
  useEffect(() => {
    const area = areaRef.current;
    if (!area) return;
    const fit = () => {
      const r = area.getBoundingClientRect();
      setScale(Math.max(0.15, Math.min((r.width - 48) / spec.w, (r.height - 40) / spec.h, 1)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(area);
    return () => ro.disconnect();
  }, [spec.w, spec.h]);

  // Resize the canvases when the frame size changes
  useEffect(() => {
    specRef.current = spec;
    const c = canvasRef.current;
    const map = mapRef.current;
    const pr = Math.min(2, Math.max(1, (window.devicePixelRatio || 1) * scale));
    if (c) {
      c.width = Math.round(spec.w * pr);
      c.height = Math.round(spec.h * pr);
    }
    if (map && !exportingRef.current) {
      map.resize();
      map.setPixelRatio(pr);
    }
    showFrame(timeRef.current);
  }, [spec, scale, showFrame]);

  // New timeline or colour: keep the playhead, redraw
  useEffect(() => {
    tlRef.current = timeline;
    colorRef.current = lineColor;
    if (timeRef.current > (timeline?.duration ?? 0)) timeRef.current = 0;
    setTime(timeRef.current);
    if (!exportingRef.current) showFrame(timeRef.current);
  }, [timeline, lineColor, showFrame]);

  // Playback loop
  useEffect(() => {
    if (!playing || !ready || !timeline) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      if (exportingRef.current) return;
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const dur = tlRef.current?.duration ?? 0;
      let T = timeRef.current + dt;
      if (T > dur + 0.8) T = 0; // short pause on the last frame, then loop
      timeRef.current = T;
      setTime(Math.min(T, dur));
      showFrame(Math.min(T, dur));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, ready, timeline, showFrame]);

  useImperativeHandle(
    ref,
    () => ({
      async exportVideo(onProgress, signal) {
        const map = mapRef.current;
        const tl = tlRef.current;
        if (!map || !tl) throw new Error("Add a start point and a destination first.");
        if (!readyRef.current) throw new Error("The map is still loading. Try again in a moment.");
        setPlaying(false);
        setExporting(true);
        exportingRef.current = true;
        const prevPR = map.getPixelRatio();
        try {
          return await renderVideo({
            map,
            tl,
            spec: specRef.current,
            lineColor: colorRef.current,
            signal,
            onProgress,
            onFrame: (T) => {
              frameT.current = T;
              timeRef.current = T;
              setTime(T);
            },
          });
        } finally {
          exportingRef.current = false;
          setExporting(false);
          map.setPixelRatio(prevPR);
          showFrame(timeRef.current);
        }
      },
    }),
    [showFrame],
  );

  const seek = (T: number) => {
    timeRef.current = T;
    setTime(T);
    showFrame(T);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={areaRef} className="relative grid min-h-0 flex-1 place-items-center overflow-hidden">
        <div
          className="relative overflow-hidden rounded-[18px] bg-[#e9e5dc] shadow-[0_24px_60px_-20px_rgba(30,25,15,0.45),0_0_0_1px_rgba(0,0,0,0.06)]"
          style={{ width: spec.w * scale, height: spec.h * scale }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{ width: spec.w, height: spec.h, transform: `scale(${scale})` }}
          >
            {/* explicit size: maplibre-gl.css forces position:relative on the map container */}
            <div ref={mapDivRef} style={{ width: spec.w, height: spec.h }} />
            <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
          </div>
          {!ready && !mapError && (
            <div className="absolute inset-0 grid place-items-center bg-[#e9e5dc]/80 text-sm text-stone-600">
              Loading map…
            </div>
          )}
          {mapError && (
            <div className="absolute inset-0 grid place-items-center bg-[#e9e5dc] p-6 text-center text-sm text-stone-700">
              {mapError}
            </div>
          )}
          {!timeline && ready && (
            <div className="absolute inset-x-6 bottom-8 rounded-xl bg-white/90 px-4 py-3 text-center text-sm text-stone-700 shadow">
              Search for a start point to begin.
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto mb-5 mt-1 flex w-full max-w-[720px] items-center gap-3 rounded-2xl border border-black/5 bg-white px-3 py-2 shadow-sm">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          disabled={!timeline || exporting}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#151515] text-white transition hover:bg-black disabled:opacity-40"
          aria-label={playing ? "Pause" : "Play"}
        >
          <Icon path={playing ? mdiPause : mdiPlay} size={20} />
        </button>
        <button
          type="button"
          onClick={() => {
            seek(0);
            setPlaying(true);
          }}
          disabled={!timeline || exporting}
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-stone-600 transition hover:bg-stone-100 disabled:opacity-40"
          aria-label="Restart"
        >
          <Icon path={mdiRestart} size={20} />
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(duration, 0.01)}
          step={0.01}
          value={Math.min(time, duration)}
          disabled={!timeline || exporting}
          onChange={(e) => {
            setPlaying(false);
            seek(Number(e.target.value));
          }}
          className="h-1.5 flex-1 cursor-pointer accent-[#FF4D3D]"
          aria-label="Timeline"
        />
        <span className="w-[86px] shrink-0 text-right font-mono text-xs tabular-nums text-stone-500">
          {fmt(time)} / {fmt(duration)}
        </span>
      </div>
    </div>
  );
}
