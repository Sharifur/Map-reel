import type { Place } from "./types";

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

/**
 * Place search with Photon (free OpenStreetMap geocoder, no API key).
 * For heavy production use, host your own Photon or swap in another geocoder here.
 */
export async function searchPlaces(q: string, signal?: AbortSignal): Promise<Place[]> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=7&lang=en`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Search failed (${res.status})`);
  const data = (await res.json()) as { features?: PhotonFeature[] };
  const seen = new Set<string>();
  const out: Place[] = [];
  for (const f of data.features ?? []) {
    const p = f.properties;
    const name = p.name ?? p.city ?? p.state ?? p.country;
    if (!name) continue;
    const id = `${p.osm_type ?? "x"}${p.osm_id ?? out.length}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const subtitle = [p.city, p.state, p.country].filter((v) => v && v !== name).join(", ");
    const [lng, lat] = f.geometry.coordinates;
    out.push({ id, name, subtitle, lng, lat });
  }
  return out;
}
