import type { Destination, Mode, Place, RouteLayout } from "./types";

/** [lng, lat] points along a road. */
export type RoadLine = [number, number][];

/** Modes that can use the road network. Air and train keep their own curves. */
export const ROAD_MODES: Mode[] = ["bus", "car", "motorcycle"];

const r = (n: number) => n.toFixed(5);
export const roadKey = (a: Place, b: Place) => `${r(a.lng)},${r(a.lat)}|${r(b.lng)},${r(b.lat)}`;

/** Start and end of every leg that should follow roads. Same leg order the timeline uses. */
export function roadLegs(start: Place | null, dests: Destination[], layout: RouteLayout) {
  if (!start) return [];
  const out: { key: string; a: Place; b: Place }[] = [];
  dests.forEach((d, i) => {
    if (!ROAD_MODES.includes(d.mode)) return;
    const a = layout === "hub" || i === 0 ? start : dests[i - 1];
    out.push({ key: roadKey(a, d), a, b: d });
  });
  return out;
}

/**
 * Driving route geometry from OSRM's public demo server (free, no key, fair-use only).
 * Returns null when no road connects the points or the request fails.
 * For heavy production use, host your own OSRM or Valhalla and change the URL here.
 */
export async function fetchRoad(a: Place, b: Place, signal?: AbortSignal): Promise<RoadLine | null> {
  const url =
    `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}` +
    `?overview=full&geometries=geojson`;
  const res = await fetch(url, { signal });
  if (!res.ok) return null;
  const data = (await res.json()) as { code?: string; routes?: { geometry: { coordinates: RoadLine } }[] };
  const line = data.code === "Ok" ? data.routes?.[0]?.geometry.coordinates : undefined;
  return line && line.length > 1 ? line : null;
}
