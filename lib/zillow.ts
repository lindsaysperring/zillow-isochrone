import type { BoundingBox, SearchParams, ZillowListing } from "./types";

const ZILLOW_ENDPOINT =
  "https://www.zillow.com/async-create-search-page-state";

// Shared browser-like headers ─────────────────────────────────────────────────

const BASE_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:147.0) Gecko/20100101 Firefox/147.0",
  Accept: "*/*",
  "Accept-Language": "en-US,en;q=0.5",
  "Accept-Encoding": "gzip, deflate, br",
  DNT: "1",
  Connection: "keep-alive",
  "Sec-Fetch-Dest": "empty",
  "Sec-Fetch-Mode": "cors",
  "Sec-Fetch-Site": "same-origin",
  TE: "trailers",
};

/**
 * Fetch the Zillow homepage first to obtain session cookies, then use those
 * cookies in the actual data API call. This mimics a real browser workflow and
 * reduces the chance of PerimeterX bot-detection triggering a 403.
 */
async function getZillowCookies(searchPath = "/chicago-il/rentals/"): Promise<string> {
  try {
    const res = await fetch(`https://www.zillow.com${searchPath}`, {
      headers: {
        ...BASE_HEADERS,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Sec-Fetch-Dest": "document",
        "Sec-Fetch-Mode": "navigate",
        "Sec-Fetch-Site": "none",
        "Upgrade-Insecure-Requests": "1",
      },
      cache: "no-store",
      redirect: "follow",
    });

    // Collect Set-Cookie headers
    const raw = res.headers.get("set-cookie") ?? "";
    // Next.js fetch merges multiple Set-Cookie into one comma-separated string
    // Extract name=value; pairs
    const cookiePairs = raw
      .split(/,(?=[^ ])/g)
      .map((part) => part.split(";")[0].trim())
      .filter(Boolean)
      .join("; ");

    return cookiePairs;
  } catch {
    return "";
  }
}

// Build the Zillow filterState from search params ─────────────────────────────

function buildFilterState(params: SearchParams) {
  const filter: Record<string, unknown> = {
    isForRent: { value: true },
    monthlyPayment: {
      min: params.priceMin > 0 ? params.priceMin : undefined,
      max: params.priceMax ?? undefined,
    },
    beds: {
      min: params.bedsMin ?? undefined,
      max: params.bedsMax ?? undefined,
    },
    baths: {
      min: params.bathsMin ?? undefined,
    },
  };

  if (params.parking) {
    filter.onlyRentalParkingAvailable = { value: true };
  }
  if (params.laundry) {
    filter.onlyRentalInUnitLaundry = { value: true };
  }
  if (params.furnished) {
    filter.onlyRentalFurnished = { value: true };
  }

  return filter;
}

// Make the Zillow request ──────────────────────────────────────────────────────

export async function fetchZillowListings(
  bbox: BoundingBox,
  params: SearchParams
): Promise<ZillowListing[]> {
  // Step 1: obtain session cookies from the Zillow homepage
  const cookies = await getZillowCookies();

  const body = {
    searchQueryState: {
      isMapVisible: true,
      mapBounds: {
        west: bbox.west,
        east: bbox.east,
        south: bbox.south,
        north: bbox.north,
      },
      filterState: buildFilterState(params),
      isListVisible: true,
    },
    wants: {
      cat1: ["listResults", "mapResults"],
    },
    requestId: Math.floor(Math.random() * 10) + 1,
    isDebugRequest: false,
  };

  const res = await fetch(ZILLOW_ENDPOINT, {
    method: "PUT",
    headers: {
      ...BASE_HEADERS,
      "Content-Type": "application/json",
      Origin: "https://www.zillow.com",
      Referer: "https://www.zillow.com/",
      ...(cookies ? { Cookie: cookies } : {}),
    },
    body: JSON.stringify(body),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Zillow API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  return parseListings(data);
}

// Parse the Zillow response into our clean listing type ───────────────────────

function parseListings(data: unknown): ZillowListing[] {
  const results: ZillowListing[] = [];

  // Zillow returns results in cat1.searchResults.listResults and mapResults
  const cat1 = (data as Record<string, unknown>)?.cat1 as
    | Record<string, unknown>
    | undefined;
  if (!cat1) return results;

  const searchResults = cat1.searchResults as Record<string, unknown> | undefined;
  if (!searchResults) return results;

  // Prefer listResults for full details
  const listResults = (searchResults.listResults ??
    searchResults.mapResults) as unknown[] | undefined;
  if (!Array.isArray(listResults)) return results;

  for (const item of listResults) {
    const r = item as Record<string, unknown>;

    const zpid = String(r.zpid ?? r.id ?? "");
    if (!zpid) continue;

    const latLng = r.latLong as { latitude?: number; longitude?: number } | undefined;
    const lat = latLng?.latitude ?? (r.lat as number | null) ?? null;
    const lon = latLng?.longitude ?? (r.lng as number | null) ?? null;

    // Skip listings without coordinates — we can't do point-in-polygon without them
    if (lat == null || lon == null) continue;

    const addressObj = r.address as Record<string, unknown> | undefined;
    const streetAddress = addressObj?.streetAddress
      ? `${addressObj.streetAddress}, ${addressObj.city ?? ""}, ${addressObj.state ?? ""} ${addressObj.zipcode ?? ""}`
      : (r.addressStreet as string | null) ?? String(r.address ?? "");

    const rawPrice = r.price ?? r.rentZestimate ?? r.unformattedPrice;
    const price =
      rawPrice != null ? parseFloat(String(rawPrice).replace(/[^0-9.]/g, "")) : null;

    const hdpData = r.hdpData as Record<string, unknown> | undefined;
    const homeInfo = hdpData?.homeInfo as Record<string, unknown> | undefined;

    results.push({
      zpid,
      address: streetAddress,
      price: isNaN(price as number) ? null : price,
      beds: (r.beds ?? homeInfo?.bedrooms ?? null) as number | null,
      baths: (r.baths ?? homeInfo?.bathrooms ?? null) as number | null,
      imgSrc: (r.imgSrc ?? r.minifiedImage ?? null) as string | null,
      detailUrl: r.detailUrl
        ? `https://www.zillow.com${r.detailUrl}`
        : `https://www.zillow.com/homedetails/${zpid}_zpid/`,
      lat,
      lon,
      livingArea: (r.area ?? homeInfo?.livingArea ?? null) as number | null,
      statusText: (r.statusText ?? r.statusType ?? null) as string | null,
    });
  }

  return results;
}
