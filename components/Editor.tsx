"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  mdiArrowDown,
  mdiArrowUp,
  mdiClose,
  mdiDownload,
  mdiFlagVariant,
  mdiMapMarkerPath,
  mdiMovieOpenOutline,
  mdiRefresh,
} from "@mdi/js";
import { Icon } from "./Icon";
import MapStage, { type StageHandle } from "./MapStage";
import PlaceSearch from "./PlaceSearch";
import { haversineKm } from "@/lib/geo";
import { MODE_ICON } from "@/lib/icons";
import { fetchRoad, roadLegs, type RoadLine } from "@/lib/roads";
import { buildTimeline } from "@/lib/timeline";
import {
  ASPECTS,
  LINE_COLORS,
  MODE_LABEL,
  MODES,
  type AspectKey,
  type Destination,
  type Mode,
  type Place,
  type Settings,
} from "@/lib/types";

let counter = 0;
const uid = () => `p${Date.now().toString(36)}${(counter++).toString(36)}`;

const EXAMPLE_START: Place = { id: "ex-dhaka", name: "Dhaka", subtitle: "Bangladesh", lng: 90.4125, lat: 23.8103 };
const EXAMPLE_DESTS: Destination[] = [
  { id: "ex-cox", name: "Cox's Bazar", subtitle: "Bangladesh", lng: 92.0058, lat: 21.4272, mode: "bus" },
  { id: "ex-kol", name: "Kolkata", subtitle: "India", lng: 88.3639, lat: 22.5726, mode: "air" },
  { id: "ex-del", name: "Delhi", subtitle: "India", lng: 77.209, lat: 28.6139, mode: "train" },
  { id: "ex-agra", name: "Agra", subtitle: "India", lng: 78.0081, lat: 27.1767, mode: "motorcycle" },
];

type ExportState =
  | { kind: "idle" }
  | { kind: "running"; done: number; total: number; started: number }
  | { kind: "done"; url: string; size: number; codec: string; name: string }
  | { kind: "error"; message: string };

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "map";

export default function Editor() {
  const [start, setStart] = useState<Place | null>(EXAMPLE_START);
  const [dests, setDests] = useState<Destination[]>(EXAMPLE_DESTS);
  const [settings, setSettings] = useState<Settings>({
    layout: "chain",
    secondsPerLeg: 3.5,
    followRoads: false,
    lineColor: LINE_COLORS[0],
    aspect: "9:16",
  });
  const [exp, setExp] = useState<ExportState>({ kind: "idle" });
  const stageRef = useRef<StageHandle>(null);
  const abortRef = useRef<AbortController | null>(null);

  const { layout, secondsPerLeg, aspect, lineColor, followRoads } = settings;

  // Road geometry per leg. `null` means no road was found, so that leg keeps its curve.
  const [roads, setRoads] = useState<Record<string, RoadLine | null>>({});
  const wanted = useMemo(() => (followRoads ? roadLegs(start, dests, layout) : []), [followRoads, start, dests, layout]);
  const loadingRoads = wanted.some((l) => !(l.key in roads));
  const missingRoads = wanted.some((l) => roads[l.key] === null);

  useEffect(() => {
    const todo = wanted.filter((l) => !(l.key in roads));
    if (!todo.length) return;
    const ctrl = new AbortController();
    for (const l of todo) {
      fetchRoad(l.a, l.b, ctrl.signal)
        .catch(() => null)
        .then((line) => {
          if (!ctrl.signal.aborted) setRoads((r) => ({ ...r, [l.key]: line }));
        });
    }
    return () => ctrl.abort();
  }, [wanted, roads]);

  const timeline = useMemo(() => {
    const found: Record<string, RoadLine> = {};
    for (const l of wanted) {
      const line = roads[l.key];
      if (line) found[l.key] = line;
    }
    return buildTimeline(start, dests, { layout, secondsPerLeg, aspect }, found);
  }, [start, dests, layout, secondsPerLeg, aspect, wanted, roads]);
  const spec = ASPECTS[aspect];
  const busy = exp.kind === "running";

  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setSettings((s) => ({ ...s, [k]: v }));

  const addDest = (p: Place) => {
    setDests((list) => {
      const from = layout === "hub" || list.length === 0 ? start : list[list.length - 1];
      const km = from ? haversineKm(from, p) : 0;
      const mode: Mode = km > 700 ? "air" : "bus";
      return [...list, { ...p, id: uid(), mode }];
    });
  };
  const updateDest = (id: string, patch: Partial<Destination>) =>
    setDests((list) => list.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  const moveDest = (i: number, dir: -1 | 1) =>
    setDests((list) => {
      const j = i + dir;
      if (j < 0 || j >= list.length) return list;
      const next = [...list];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const startExport = async () => {
    if (!stageRef.current || busy) return;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const started = performance.now();
    setExp({ kind: "running", done: 0, total: 1, started });
    try {
      const { blob, codec } = await stageRef.current.exportVideo(
        (done, total) => setExp({ kind: "running", done, total, started }),
        ctrl.signal,
      );
      const name = `${slug(start?.name ?? "map")}-route-${aspect.replace(":", "x")}.mp4`;
      setExp({ kind: "done", url: URL.createObjectURL(blob), size: blob.size, codec, name });
    } catch (e) {
      const err = e as Error;
      if (err.name === "AbortError") setExp({ kind: "idle" });
      else setExp({ kind: "error", message: err.message || "Export failed." });
    }
  };

  const closeExport = () => {
    if (exp.kind === "done") URL.revokeObjectURL(exp.url);
    setExp({ kind: "idle" });
  };

  useEffect(() => {
    if (!busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [busy]);

  const canExport = !!timeline && dests.length > 0 && !busy && !loadingRoads;

  return (
    <div className="flex h-dvh flex-col bg-[#efece6] text-stone-900 lg:flex-row">
      {/* Sidebar */}
      <aside className="flex max-h-[55dvh] shrink-0 flex-col border-b border-black/5 bg-[#faf9f6] lg:max-h-none lg:w-[372px] lg:border-b-0 lg:border-r">
        <header className="flex items-center gap-2.5 px-5 pb-3 pt-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#151515] text-white">
            <Icon path={mdiMapMarkerPath} size={20} />
          </span>
          <div className="leading-none">
            <div className="font-display text-[28px] tracking-wide">MapReel</div>
            <div className="mt-0.5 text-[11px] text-stone-500">Animated route videos</div>
          </div>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 pb-6 pt-2">
          <section>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">Route</h2>
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setStart(EXAMPLE_START);
                    setDests(EXAMPLE_DESTS);
                  }}
                  className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-stone-500 hover:bg-stone-200/60 hover:text-stone-800"
                >
                  <Icon path={mdiRefresh} size={14} /> Example
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setStart(null);
                    setDests([]);
                  }}
                  className="rounded-md px-2 py-1 text-xs text-stone-500 hover:bg-stone-200/60 hover:text-stone-800"
                >
                  Clear
                </button>
              </div>
            </div>

              <ol className="relative">
                <span
                  className="absolute bottom-6 left-[11px] top-6 border-l-2 border-dashed border-stone-300"
                  aria-hidden="true"
                />
                <li className="relative pb-3 pl-9">
                  <span className="absolute left-0 top-2.5 grid h-6 w-6 place-items-center rounded-full bg-[#151515] text-white ring-4 ring-[#faf9f6]">
                    <Icon path={mdiFlagVariant} size={13} />
                  </span>
                  {start ? (
                    <PlaceCard
                      label="Start"
                      place={start}
                      disabled={busy}
                      onRename={(name) => setStart({ ...start, name })}
                      onRemove={() => setStart(null)}
                    />
                  ) : (
                    <PlaceSearch placeholder="Search a start city" onPick={(p) => setStart({ ...p, id: uid() })} autoFocus disabled={busy} />
                  )}
                </li>

                {dests.map((d, i) => (
                  <li key={d.id} className="relative pb-3 pl-9">
                    <span
                      className="absolute left-0 top-[46px] grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold text-white ring-4 ring-[#faf9f6]"
                      style={{ background: lineColor }}
                    >
                      {i + 1}
                    </span>
                    <div className="mb-1.5 flex items-center gap-1.5">
                      <span className="mr-0.5 text-[11px] text-stone-500">
                        {layout === "hub" && start ? `from ${start.name} by` : "by"}
                      </span>
                      {MODES.map((m) => (
                        <button
                          key={m}
                          type="button"
                          title={MODE_LABEL[m]}
                          aria-label={MODE_LABEL[m]}
                          aria-pressed={d.mode === m}
                          disabled={busy}
                          onClick={() => updateDest(d.id, { mode: m })}
                          className={`grid h-7 w-7 place-items-center rounded-lg transition ${
                            d.mode === m ? "bg-[#151515] text-white shadow-sm" : "text-stone-500 hover:bg-stone-200/70"
                          }`}
                        >
                          <Icon path={MODE_ICON[m]} size={16} />
                        </button>
                      ))}
                    </div>
                    <PlaceCard
                      place={d}
                      disabled={busy}
                      onRename={(name) => updateDest(d.id, { name })}
                      onRemove={() => setDests((list) => list.filter((x) => x.id !== d.id))}
                      onUp={i > 0 ? () => moveDest(i, -1) : undefined}
                      onDown={i < dests.length - 1 ? () => moveDest(i, 1) : undefined}
                    />
                  </li>
                ))}

                <li className="relative pl-9">
                  <span className="absolute left-0 top-2 grid h-6 w-6 place-items-center rounded-full border-2 border-dashed border-stone-300 bg-[#faf9f6] text-sm leading-none text-stone-400">
                    +
                  </span>
                  <PlaceSearch placeholder="Add a destination" onPick={addDest} disabled={busy} />
                </li>
              </ol>
          </section>

          <section>
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">Path</h2>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-200/60 p-1">
              {(
                [
                  ["chain", "One trip", "A → B → C"],
                  ["hub", "From start", "A → B, A → C"],
                ] as const
              ).map(([key, title, hint]) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => set("layout", key)}
                  className={`rounded-lg px-3 py-2 text-left transition ${
                    layout === key ? "bg-white shadow-sm" : "text-stone-600 hover:bg-white/50"
                  }`}
                >
                  <div className="text-[13px] font-semibold">{title}</div>
                  <div className="text-[11px] text-stone-500">{hint}</div>
                </button>
              ))}
            </div>
            <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-sm text-stone-700">
              <input
                type="checkbox"
                checked={followRoads}
                disabled={busy}
                onChange={(e) => set("followRoads", e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#151515]"
              />
              <span>
                Follow roads
                <span className="block text-xs text-stone-500">
                  Bus, car and motorcycle routes drive along real roads. Best for short trips.
                  {loadingRoads && " Finding roads…"}
                  {!loadingRoads && missingRoads && " No road found for some routes, so they stay curved."}
                </span>
              </span>
            </label>
          </section>

          <section>
            <div className="mb-2 flex items-baseline justify-between">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">Time per route</h2>
              <span className="font-mono text-xs tabular-nums text-stone-700">{secondsPerLeg.toFixed(1)}s</span>
            </div>
            <input
              type="range"
              min={1}
              max={15}
              step={0.5}
              value={secondsPerLeg}
              disabled={busy}
              onChange={(e) => set("secondsPerLeg", Number(e.target.value))}
              className="w-full accent-[#151515]"
              aria-label="Seconds per route"
            />
          </section>

          <section>
            <h2 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">Line color</h2>
            <div className="flex items-center gap-2">
              {LINE_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  disabled={busy}
                  onClick={() => set("lineColor", c)}
                  aria-label={`Line color ${c}`}
                  className={`h-8 w-8 rounded-full transition ${
                    lineColor.toLowerCase() === c.toLowerCase()
                      ? "ring-2 ring-stone-900 ring-offset-2 ring-offset-[#faf9f6]"
                      : "hover:scale-110"
                  }`}
                  style={{ background: c }}
                />
              ))}
              <label
                className="relative grid h-8 w-8 cursor-pointer place-items-center overflow-hidden rounded-full border border-dashed border-stone-400 text-xs text-stone-500"
                title="Custom color"
              >
                +
                <input
                  type="color"
                  value={lineColor}
                  disabled={busy}
                  onChange={(e) => set("lineColor", e.target.value)}
                  className="absolute inset-0 cursor-pointer opacity-0"
                />
              </label>
            </div>
          </section>
        </div>
      </aside>

      {/* Preview */}
      <main className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-center gap-3 px-5 py-3.5">
          <div className="mr-auto">
            <div className="text-sm font-semibold">Preview</div>
            <div className="text-xs text-stone-500">
              {timeline
                ? `${dests.length} route${dests.length === 1 ? "" : "s"} · ${timeline.duration.toFixed(1)}s video`
                : "Nothing to play yet"}
            </div>
          </div>
          <div className="flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-black/5">
            {(Object.keys(ASPECTS) as AspectKey[]).map((k) => (
              <button
                key={k}
                type="button"
                disabled={busy}
                onClick={() => set("aspect", k)}
                className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  aspect === k ? "bg-[#151515] text-white" : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                <span
                  className={`inline-block rounded-[3px] border-[1.5px] ${aspect === k ? "border-white" : "border-stone-500"}`}
                  style={{ width: (ASPECTS[k].w / ASPECTS[k].h) * 14, height: 14 }}
                />
                {k}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={startExport}
            disabled={!canExport}
            className="flex items-center gap-2 rounded-xl bg-[#FF4D3D] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-8px_rgba(255,77,61,0.8)] transition hover:bg-[#f03b2b] disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none"
          >
            <Icon path={mdiMovieOpenOutline} size={18} />
            Export MP4
          </button>
        </div>

        <MapStage ref={stageRef} timeline={timeline} spec={spec} lineColor={lineColor} />
      </main>

      {exp.kind !== "idle" && (
        <ExportDialog
          state={exp}
          spec={`${spec.outW}×${spec.outH}`}
          onCancel={() => abortRef.current?.abort()}
          onClose={closeExport}
        />
      )}
    </div>
  );
}

function PlaceCard({
  place,
  label,
  disabled,
  onRename,
  onRemove,
  onUp,
  onDown,
}: {
  place: Place;
  label?: string;
  disabled?: boolean;
  onRename: (name: string) => void;
  onRemove: () => void;
  onUp?: () => void;
  onDown?: () => void;
}) {
  const btn =
    "grid h-7 w-7 place-items-center rounded-md text-stone-400 transition hover:bg-stone-100 hover:text-stone-800 disabled:pointer-events-none disabled:opacity-0";
  return (
    <div className="group flex items-center gap-1 rounded-xl border border-stone-200 bg-white py-1.5 pl-3 pr-1.5 shadow-[0_1px_0_rgba(0,0,0,0.03)]">
      <div className="min-w-0 flex-1">
        {label && <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-stone-400">{label}</div>}
        <input
          value={place.name}
          disabled={disabled}
          onChange={(e) => onRename(e.target.value)}
          className="w-full truncate bg-transparent text-[14px] font-semibold text-stone-900 outline-none"
          aria-label="Name shown in the video"
          title="Click to rename"
        />
        {place.subtitle && <div className="truncate text-[11px] text-stone-500">{place.subtitle}</div>}
      </div>
      <div className="flex opacity-60 transition group-hover:opacity-100">
        {(onUp || onDown) && (
          <>
            <button type="button" className={btn} onClick={onUp} disabled={!onUp || disabled} aria-label="Move up">
              <Icon path={mdiArrowUp} size={16} />
            </button>
            <button type="button" className={btn} onClick={onDown} disabled={!onDown || disabled} aria-label="Move down">
              <Icon path={mdiArrowDown} size={16} />
            </button>
          </>
        )}
        <button type="button" className={btn} onClick={onRemove} disabled={disabled} aria-label="Remove">
          <Icon path={mdiClose} size={16} />
        </button>
      </div>
    </div>
  );
}

function ExportDialog({
  state,
  spec,
  onCancel,
  onClose,
}: {
  state: Exclude<ExportState, { kind: "idle" }>;
  spec: string;
  onCancel: () => void;
  onClose: () => void;
}) {
  let body: ReactNode;
  if (state.kind === "running") {
    const pct = Math.round((state.done / state.total) * 100);
    const elapsed = (performance.now() - state.started) / 1000;
    const left = state.done > 5 ? (elapsed / state.done) * (state.total - state.done) : null;
    body = (
      <>
        <h3 className="text-lg font-semibold">Rendering your video</h3>
        <p className="mt-1 text-sm text-stone-500">
          {spec} MP4 at 30 fps. Keep this tab open; it renders on your computer.
        </p>
        <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-stone-200">
          <div className="h-full rounded-full bg-[#FF4D3D] transition-[width] duration-150" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 flex justify-between font-mono text-xs tabular-nums text-stone-500">
          <span>
            frame {state.done}/{state.total}
          </span>
          <span>{left != null ? `~${Math.ceil(left)}s left` : `${pct}%`}</span>
        </div>
        <div className="mt-6 flex justify-end">
          <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100">
            Cancel
          </button>
        </div>
      </>
    );
  } else if (state.kind === "done") {
    body = (
      <>
        <h3 className="text-lg font-semibold">Your video is ready</h3>
        <p className="mt-1 text-sm text-stone-500">
          {spec} · {(state.size / 1024 / 1024).toFixed(1)} MB
          {state.codec !== "avc" && ` · ${state.codec.toUpperCase()} (this browser can't make H.264, so some apps may not play it)`}
        </p>
        <video src={state.url} controls autoPlay muted loop playsInline className="mx-auto mt-4 max-h-[52dvh] rounded-xl bg-black" />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-lg px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100">
            Close
          </button>
          <a
            href={state.url}
            download={state.name}
            className="flex items-center gap-2 rounded-lg bg-[#151515] px-4 py-2 text-sm font-semibold text-white hover:bg-black"
          >
            <Icon path={mdiDownload} size={18} /> Download MP4
          </a>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <h3 className="text-lg font-semibold">Export didn&apos;t finish</h3>
        <p className="mt-2 text-sm text-stone-600">{state.message}</p>
        <div className="mt-6 flex justify-end">
          <button type="button" onClick={onClose} className="rounded-lg bg-[#151515] px-4 py-2 text-sm font-semibold text-white">
            OK
          </button>
        </div>
      </>
    );
  }
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-stone-900/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-[460px] rounded-2xl bg-white p-6 shadow-2xl">{body}</div>
    </div>
  );
}
