import { ASPECTS, type Destination, type Mode, type Place, type Settings } from "./types";
import {
  boundsOf,
  buildCurve,
  clamp,
  constrainCam,
  fitCam,
  pathFromPoints,
  lerp,
  pointAt,
  toMerc,
  unionBounds,
  unwrapLng,
  worldScale,
  type Cam,
  type Path,
  type Viewport,
  type XY,
} from "./geo";
import { roadKey, type RoadLine } from "./roads";
import { clamp01, easeInCubic, easeInOutCubic, easeInOutSine, easeOutBack, easeOutCubic } from "./ease";

// Seconds for each part of the video
export const INTRO = 1.3;
export const HOLD = 1.1;
export const MOVE = 1.3;
export const OUTRO_MOVE = 1.6;
export const OUTRO_HOLD = 1.5;

export interface Stop {
  name: string;
  xy: XY;
  isStart: boolean;
  /** When the pin drops */
  appear: number;
  /** When the big city label pops in and out */
  bigStart: number;
  bigEnd: number;
}

export interface Leg {
  from: number;
  to: number;
  mode: Mode;
  path: Path;
  fit: Cam;
  t0: number;
  t1: number;
}

interface Segment {
  t0: number;
  t1: number;
  cam: (u: number) => Cam;
}

export interface Timeline {
  duration: number;
  stops: Stop[];
  legs: Leg[];
  segs: Segment[];
  view: Viewport;
  /** Size unit: 1 on a 540px-wide vertical frame */
  u: number;
}

export interface VehicleState {
  leg: number;
  xy: XY;
  dir: XY;
  mode: Mode;
  scale: number;
  lift: number;
}

export interface FrameState {
  cam: Cam;
  progress: number[];
  vehicle: VehicleState | null;
}

/** Zoom out in the middle of a long move so the whole move stays readable. */
function bumpMove(A: Cam, B: Cam, e: number, fit: Cam): Cam {
  const bump = Math.max(0, lerp(A.z, B.z, 0.5) - fit.z);
  const z = lerp(A.z, B.z, e) - bump * Math.sin(Math.PI * e);
  const w = Math.sin(Math.PI * e) * Math.min(1, bump / 0.5);
  return { x: lerp(lerp(A.x, B.x, e), fit.x, w), y: lerp(lerp(A.y, B.y, e), fit.y, w), z };
}

/** Zoom between two views, moving the centre in step with the zoom so it feels steady. */
function zoomMove(A: Cam, B: Cam, e: number): Cam {
  const z = lerp(A.z, B.z, e);
  let w = e;
  if (Math.abs(A.z - B.z) > 0.05) {
    w = (Math.pow(2, -z) - Math.pow(2, -A.z)) / (Math.pow(2, -B.z) - Math.pow(2, -A.z));
  }
  return { x: lerp(A.x, B.x, w), y: lerp(A.y, B.y, w), z };
}

export function buildTimeline(
  start: Place | null,
  dests: Destination[],
  settings: Pick<Settings, "layout" | "secondsPerLeg" | "aspect">,
  /** Road geometry by roadKey. A leg without an entry falls back to the curve. */
  roads: Record<string, RoadLine> = {},
): Timeline | null {
  if (!start) return null;
  const spec = ASPECTS[settings.aspect];
  const u = Math.min(spec.w, spec.h) / 540;
  const view: Viewport = { w: spec.w, h: spec.h, pad: { t: 120 * u, r: 56 * u, b: 64 * u, l: 56 * u } };
  const hub = settings.layout === "hub";
  // Keep each stop a little below centre so its label has room above it
  const offY = -36 * u;
  const atPoint = (xy: XY, z: number): Cam => ({ x: xy[0], y: xy[1] + offY / worldScale(z), z });

  const stops: Stop[] = [
    { name: start.name, xy: toMerc(start.lng, start.lat), isStart: true, appear: 0.15, bigStart: 0.3, bigEnd: Infinity },
  ];
  let prevLng = start.lng;
  for (const d of dests) {
    const lng = unwrapLng(d.lng, hub ? start.lng : prevLng);
    prevLng = lng;
    stops.push({ name: d.name, xy: toMerc(lng, d.lat), isStart: false, appear: Infinity, bigStart: Infinity, bigEnd: Infinity });
  }

  const legs: Leg[] = dests.map((d, i) => {
    const from = hub ? 0 : i;
    const to = i + 1;
    const road = roads[roadKey(hub || i === 0 ? start : dests[i - 1], d)];
    let path: Path;
    if (road) {
      // keep the road on the same side of the date line as its stops, and join it to the pins
      const pts = road.map(([lng, lat]) => toMerc(lng, lat));
      const shift = Math.round(stops[from].xy[0] - pts[0][0]);
      path = pathFromPoints([stops[from].xy, ...pts.map<XY>(([x, y]) => [x + shift, y]), stops[to].xy]);
    } else {
      path = buildCurve(stops[from].xy, stops[to].xy, d.mode === "air" ? 0.22 : 0.07);
    }
    return { from, to, mode: d.mode, path, fit: fitCam(path.bounds, view), t0: 0, t1: 0 };
  });

  // Close-up zoom at each stop, based on the routes that touch it
  const zStop = stops.map((_, k) => {
    const touching = legs.filter((l) => l.from === k || l.to === k);
    if (!touching.length) return 8;
    return clamp(Math.min(...touching.map((l) => l.fit.z)) + 1.3, 2.5, 11);
  });

  const segs: Segment[] = [];
  let t = 0;
  const push = (dur: number, cam: (u: number) => Cam) => {
    segs.push({ t0: t, t1: t + dur, cam });
    t += dur;
  };

  const p0 = stops[0].xy;
  const z0 = zStop[0];
  push(INTRO, (s) => atPoint(p0, lerp(z0 - 0.7, z0, easeOutCubic(s))));
  let cur = atPoint(p0, z0);
  let lastStop = 0;

  legs.forEach((leg, i) => {
    // From-start layout: fly the camera back to the start before each new route
    if (hub && i > 0) {
      const A = cur;
      const B = atPoint(p0, z0);
      const fit = fitCam(boundsOf([stops[lastStop].xy, p0]), view);
      stops[lastStop].bigEnd = t + 0.15;
      push(MOVE, (s) => bumpMove(A, B, easeInOutCubic(s), fit));
      cur = B;
    }

    const A = cur;
    const zB = zStop[leg.to];
    const dur = settings.secondsPerLeg;
    const fit = leg.fit;
    const bump = Math.max(0, lerp(A.z, zB, 0.5) - fit.z);
    const t0 = t;
    push(dur, (s) => {
      const e = easeInOutSine(s);
      const z = lerp(A.z, zB, e) - bump * Math.sin(Math.PI * e);
      const follow = atPoint(pointAt(leg.path, e).p, z);
      const w = Math.sin(Math.PI * e) * Math.min(1, bump / 0.5);
      return { x: lerp(follow.x, fit.x, w), y: lerp(follow.y, fit.y, w), z };
    });
    leg.t0 = t0;
    leg.t1 = t;
    if (!(hub && i > 0)) stops[leg.from].bigEnd = Math.min(stops[leg.from].bigEnd, t0 + 0.3 * dur);
    stops[leg.to].appear = t;
    stops[leg.to].bigStart = t + 0.05;

    const toXY = stops[leg.to].xy;
    push(HOLD, (s) => atPoint(toXY, zB + 0.25 * easeInOutSine(s)));
    cur = atPoint(toXY, zB + 0.25);
    lastStop = leg.to;
  });

  if (legs.length) {
    const all = fitCam(unionBounds(legs.map((l) => l.path.bounds)), view);
    const A = cur;
    stops[lastStop].bigEnd = t + 0.2;
    push(OUTRO_MOVE, (s) => zoomMove(A, all, easeInOutCubic(s)));
    push(OUTRO_HOLD, () => all);
  } else {
    const A = cur;
    push(1.7, () => A);
  }

  return { duration: t, stops, legs, segs, view, u };
}

export function sampleFrame(tl: Timeline, T: number): FrameState {
  let seg = tl.segs[tl.segs.length - 1];
  for (const s of tl.segs) {
    if (T < s.t1) {
      seg = s;
      break;
    }
  }
  const cam = constrainCam(seg.cam(clamp01((T - seg.t0) / (seg.t1 - seg.t0))), tl.view.w, tl.view.h);

  const progress = tl.legs.map((l) =>
    T <= l.t0 ? 0 : T >= l.t1 ? 1 : easeInOutSine((T - l.t0) / (l.t1 - l.t0)),
  );

  let vehicle: VehicleState | null = null;
  for (let i = 0; i < tl.legs.length; i++) {
    const l = tl.legs[i];
    if (T >= l.t0 && T <= l.t1 + 0.45) {
      const p = progress[i];
      const { p: xy, dir } = pointAt(l.path, p);
      const grow = easeOutBack(clamp01((T - l.t0) / 0.35));
      const shrink = 1 - easeInCubic(clamp01((T - l.t1) / 0.45));
      vehicle = {
        leg: i,
        xy,
        dir,
        mode: l.mode,
        scale: Math.max(0, grow * shrink),
        lift: l.mode === "air" ? Math.sin(Math.PI * p) : 0,
      };
      break;
    }
  }
  return { cam, progress, vehicle };
}

/** 0 = small label, 1 = big label (overshoots a little as it pops). */
export function stopBig(s: Stop, T: number) {
  if (T < s.bigStart) return 0;
  const rise = easeOutBack(clamp01((T - s.bigStart) / 0.45));
  const fall = easeInOutCubic(clamp01((T - s.bigEnd) / 0.5));
  return rise * (1 - fall);
}

/** Camera for an empty project: the whole world. */
export function worldCam(w: number, h: number): Cam {
  return constrainCam({ x: 0.5, y: 0.42, z: Math.log2(h / 512) + 0.3 }, w, h);
}
