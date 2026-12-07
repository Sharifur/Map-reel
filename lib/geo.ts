/**
 * Geometry in Web Mercator "world units": x and y run 0..1 across the world
 * (x may go past 0..1 when a route crosses the date line).
 * MapLibre renders 512px tiles, so on screen 1 world unit = 512 * 2^zoom px.
 */

export type XY = [number, number];
export type Bounds = [number, number, number, number]; // minX, minY, maxX, maxY

export interface Cam {
  x: number;
  y: number;
  z: number;
}

export const TILE = 512;
const D2R = Math.PI / 180;

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const worldScale = (z: number) => TILE * Math.pow(2, z);

export function toMerc(lng: number, lat: number): XY {
  const s = Math.sin(clamp(lat, -85, 85) * D2R);
  return [(lng + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)];
}

export function fromMerc(x: number, y: number): [number, number] {
  const lng = x * 360 - 180;
  const lat = (360 / Math.PI) * Math.atan(Math.exp((0.5 - y) * 2 * Math.PI)) - 90;
  return [lng, lat];
}

/** Shift lng by ±360 so it is within 180° of ref (shortest way round). */
export function unwrapLng(lng: number, ref: number) {
  let l = lng;
  while (l - ref > 180) l -= 360;
  while (l - ref < -180) l += 360;
  return l;
}

export function haversineKm(a: { lng: number; lat: number }, b: { lng: number; lat: number }) {
  const dLat = (b.lat - a.lat) * D2R;
  const dLng = (b.lng - a.lng) * D2R;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export interface Path {
  pts: XY[];
  cum: number[];
  length: number;
  bounds: Bounds;
}

export function boundsOf(pts: XY[]): Bounds {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

export function unionBounds(list: Bounds[]): Bounds {
  return list.reduce<Bounds>(
    (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])],
    [Infinity, Infinity, -Infinity, -Infinity],
  );
}

/**
 * A quadratic curve from a to b that bows towards the north, like a flight path.
 * bend = how far the curve bows, as a share of the straight distance.
 */
export function buildCurve(a: XY, b: XY, bend: number, n = 120): Path {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.hypot(dx, dy);
  const pts: XY[] = [];
  if (d < 1e-9) {
    pts.push([a[0], a[1]], [b[0], b[1]]);
  } else {
    let nx = -dy / d;
    let ny = dx / d;
    if (ny > 0 || (ny === 0 && nx < 0)) {
      nx = -nx;
      ny = -ny;
    }
    const c: XY = [(a[0] + b[0]) / 2 + nx * bend * d, (a[1] + b[1]) / 2 + ny * bend * d];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const u = 1 - t;
      pts.push([
        u * u * a[0] + 2 * u * t * c[0] + t * t * b[0],
        u * u * a[1] + 2 * u * t * c[1] + t * t * b[1],
      ]);
    }
  }
  return pathFromPoints(pts);
}

/** A path along the given points (needs at least two). */
export function pathFromPoints(pts: XY[]): Path {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  return { pts, cum, length: cum[cum.length - 1], bounds: boundsOf(pts) };
}

/** Point at a share s (0..1) of the path's length, plus the direction of travel there. */
export function pointAt(path: Path, s: number): { p: XY; dir: XY; index: number } {
  const { pts, cum, length } = path;
  if (length === 0) return { p: pts[0], dir: [1, 0], index: 0 };
  const target = clamp(s, 0, 1) * length;
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= target) lo = mid;
    else hi = mid;
  }
  const seg = cum[hi] - cum[lo];
  const f = seg > 0 ? (target - cum[lo]) / seg : 0;
  const a = pts[lo];
  const b = pts[hi];
  return { p: [lerp(a[0], b[0], f), lerp(a[1], b[1], f)], dir: [b[0] - a[0], b[1] - a[1]], index: lo };
}

/** The drawn part of a path, from its start up to share s. */
export function partialPath(path: Path, s: number): XY[] {
  if (s >= 1) return path.pts;
  const { p, index } = pointAt(path, s);
  return [...path.pts.slice(0, index + 1), p];
}

export interface Viewport {
  w: number;
  h: number;
  pad: { t: number; r: number; b: number; l: number };
}

/** Camera that fits the bounds inside the padded viewport. */
export function fitCam(b: Bounds, view: Viewport, maxZ = 11): Cam {
  const bw = Math.max(b[2] - b[0], 1e-9);
  const bh = Math.max(b[3] - b[1], 1e-9);
  const aw = view.w - view.pad.l - view.pad.r;
  const ah = view.h - view.pad.t - view.pad.b;
  const z = Math.min(Math.log2(Math.min(aw / (bw * TILE), ah / (bh * TILE))), maxZ);
  const s = worldScale(z);
  return {
    x: (b[0] + b[2]) / 2 - (view.pad.l - view.pad.r) / 2 / s,
    y: (b[1] + b[3]) / 2 - (view.pad.t - view.pad.b) / 2 / s,
    z,
  };
}

/** Keep the camera inside what MapLibre will actually show (no grey past the poles). */
export function constrainCam(cam: Cam, w: number, h: number): Cam {
  const zMin = Math.log2(h / TILE) + 0.02;
  const z = Math.max(cam.z, zMin, 0);
  const half = h / 2 / worldScale(z);
  return { x: cam.x, y: clamp(cam.y, half, 1 - half), z };
}
