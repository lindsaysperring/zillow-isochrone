import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { geocodeAddress, getIsochrone } from "@/lib/geoapify";
import { fetchZillowListings } from "@/lib/zillow";
import { getBoundingBox, filterListingsByPolygon } from "@/lib/geo";
import type { SearchResult, ApiError } from "@/lib/types";

// ── Request validation schema ─────────────────────────────────────────────────

const SearchSchema = z.object({
  address: z.string().min(3, "Address must be at least 3 characters"),
  mode: z.enum(["drive", "walk", "bicycle", "transit"]),
  durationMinutes: z.number().int().min(5).max(120),
  priceMin: z.number().min(0).default(0),
  priceMax: z.number().positive().nullable().default(null),
  bedsMin: z.number().int().min(0).nullable().default(null),
  bedsMax: z.number().int().min(0).nullable().default(null),
  bathsMin: z.number().min(0).nullable().default(null),
  parking: z.boolean().default(false),
  laundry: z.boolean().default(false),
  furnished: z.boolean().default(false),
});

// ── POST /api/search ──────────────────────────────────────────────────────────

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json<ApiError>(
      { error: "Invalid JSON in request body" },
      { status: 400 }
    );
  }

  const parsed = SearchSchema.safeParse(body);
  if (!parsed.success) {
    const messages = parsed.error.issues.map((e) => e.message).join("; ");
    return NextResponse.json<ApiError>({ error: messages }, { status: 400 });
  }

  const params = parsed.data;

  try {
    // 1. Geocode the address
    const center = await geocodeAddress(params.address);

    // 2. Fetch isochrone polygon from Geoapify
    const isochrone = await getIsochrone(
      center.lat,
      center.lon,
      params.mode,
      params.durationMinutes
    );

    // 3. Derive bounding box for the Zillow query
    const bbox = getBoundingBox(isochrone);

    // 4. Fetch Zillow rental listings within the bounding box
    const rawListings = await fetchZillowListings(bbox, params);
    console.log(`[search] ${rawListings.length} total listings fetched from Zillow for bbox=${JSON.stringify(bbox)}`);

    // 5. Filter to only listings inside the isochrone polygon
    const listings = filterListingsByPolygon(rawListings, isochrone);
    console.log(`[search] ${listings.length} listings found inside isochrone`);

    return NextResponse.json<SearchResult>({ isochrone, listings, center });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "An unexpected error occurred";
    console.error("[/api/search]", message);
    return NextResponse.json<ApiError>({ error: message }, { status: 500 });
  }
}
