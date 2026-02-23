import type { IsochroneGeoJSON, TransportMode } from "./types";

const API_KEY = process.env.GEOAPIFY_API_KEY;

// ── In-process isochrone cache ────────────────────────────────────────────────
// Persists for the lifetime of the server process; avoids duplicate Geoapify
// calls for the same address + mode + duration combination.
const isochroneCache = new Map<string, IsochroneGeoJSON>();

if (!API_KEY) {
  console.warn("[geoapify] GEOAPIFY_API_KEY is not set in environment variables.");
}

// ── Forward-geocode an address ────────────────────────────────────────────────

export async function geocodeAddress(
  address: string
): Promise<{ lat: number; lon: number }> {
  const url = new URL("https://api.geoapify.com/v1/geocode/search");
  url.searchParams.set("text", address);
  url.searchParams.set("limit", "1");
  url.searchParams.set("apiKey", API_KEY ?? "");

  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Geocoding failed: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  const feature = data?.features?.[0];
  if (!feature) {
    throw new Error(`No geocoding results for address: "${address}"`);
  }

  const [lon, lat] = feature.geometry.coordinates as [number, number];
  return { lat, lon };
}

// ── Geoapify travel mode mapping ──────────────────────────────────────────────

const MODE_MAP: Record<TransportMode, string> = {
  drive: "drive",
  walk: "walk",
  bicycle: "bicycle",
  transit: "transit",
};

// ── Fetch isochrone polygon ───────────────────────────────────────────────────

/**
 * Returns a GeoJSON FeatureCollection containing the isochrone polygon.
 * Handles async 202 responses by polling with the returned id.
 */
export async function getIsochrone(
  lat: number,
  lon: number,
  mode: TransportMode,
  durationMinutes: number
): Promise<IsochroneGeoJSON> {
  const cacheKey = `${lat.toFixed(5)},${lon.toFixed(5)},${mode},${durationMinutes}`;
  const cached = isochroneCache.get(cacheKey);
  if (cached) {
    console.log(`[geoapify] isochrone cache hit: ${cacheKey}`);
    return cached;
  }

  const rangeSeconds = durationMinutes * 60;

  const url = new URL("https://api.geoapify.com/v1/isoline");
  url.searchParams.set("lat", String(lat));
  url.searchParams.set("lon", String(lon));
  url.searchParams.set("type", "time");
  url.searchParams.set("mode", MODE_MAP[mode]);
  url.searchParams.set("range", String(rangeSeconds));
  url.searchParams.set("apiKey", API_KEY ?? "");

  const res = await fetch(url.toString(), { cache: "no-store" });

  if (res.status === 200) {
    const result = (await res.json()) as IsochroneGeoJSON;
    isochroneCache.set(cacheKey, result);
    return result;
  }

  if (res.status === 202) {
    // Calculation is pending — poll by id
    const pending = await res.json();
    const isoId: string | undefined = pending?.properties?.id;
    if (!isoId) {
      throw new Error("Received 202 from Geoapify but no isoline id in response.");
    }
    const result = await pollIsochrone(isoId);
    isochroneCache.set(cacheKey, result);
    return result;
  }

  const errText = await res.text().catch(() => res.statusText);
  throw new Error(`Geoapify isoline error ${res.status}: ${errText}`);
}

// Poll until the async isochrone calculation finishes ─────────────────────────

async function pollIsochrone(
  id: string,
  maxAttempts = 10,
  intervalMs = 2000
): Promise<IsochroneGeoJSON> {
  const url = new URL("https://api.geoapify.com/v1/isoline");
  url.searchParams.set("id", id);
  url.searchParams.set("apiKey", API_KEY ?? "");

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    await sleep(intervalMs);

    const res = await fetch(url.toString(), { cache: "no-store" });

    if (res.status === 200) {
      const data = (await res.json()) as IsochroneGeoJSON;
      if (data.features && data.features.length > 0) {
        return data;
      }
    }

    if (res.status === 202) {
      // Still pending, keep polling
      continue;
    }

    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Geoapify isoline polling error ${res.status}: ${errText}`);
  }

  throw new Error(`Isochrone calculation timed out after ${maxAttempts} attempts.`);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
