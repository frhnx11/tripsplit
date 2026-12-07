/**
 * Place search via Photon (photon.komoot.io): free, keyless OpenStreetMap
 * geocoder. Used for nicer stop names and map pins only — every caller must
 * treat failure as "no suggestion" so the core app keeps working.
 */
export interface PlaceHit {
  name: string;
  detail: string;
  lat: number;
  lng: number;
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string;
    city?: string;
    county?: string;
    state?: string;
    country?: string;
    type?: string;
  };
}

export async function searchPlaces(query: string, opts: { signal?: AbortSignal; limit?: number } = {}) {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=${opts.limit ?? 6}&lang=en`;
  const res = await fetch(url, { signal: opts.signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  const data = (await res.json()) as { features?: PhotonFeature[] };
  const seen = new Set<string>();
  const hits: PlaceHit[] = [];
  for (const f of data.features ?? []) {
    const p = f.properties;
    if (!p.name) continue;
    const detail = [p.city !== p.name ? p.city : null, p.state, p.country].filter(Boolean).join(", ");
    const key = `${p.name}|${detail}`;
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push({ name: p.name, detail, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] });
  }
  return hits;
}
