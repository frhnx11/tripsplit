import "server-only";
import { searchPlaces } from "@/lib/places";

/**
 * Best-effort coordinates for a place name. Never throws and never waits more
 * than ~2.5s — a slow or failing geocoder must not block saving a stop.
 */
export async function geocode(name: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const [hit] = await searchPlaces(name, { signal: AbortSignal.timeout(2500), limit: 1 });
    return hit ? { lat: hit.lat, lng: hit.lng } : null;
  } catch {
    return null;
  }
}
