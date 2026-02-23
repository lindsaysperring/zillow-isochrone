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
 * Returns browser cookies for Zillow requests.
 *
 * Priority order:
 *   1. ZILLOW_COOKIES env var — paste your full browser Cookie header here to
 *      bypass PerimeterX bot detection reliably.
 *   2. Dynamic fetch from the Zillow homepage — used as a fallback when no env
 *      var is set, but it only captures unauthenticated session cookies and will
 *      often fail bot checks.
 *
 * Refresh ZILLOW_COOKIES in .env.local whenever you get 403 errors.
 */
async function getZillowCookies(searchPath = "/chicago-il/rentals/"): Promise<string> {
    // Prefer hardcoded browser cookies when available
    const envCookies = process.env.ZILLOW_COOKIES?.trim();
    if (envCookies) return envCookies;

    // Fallback: attempt to grab a session cookie from the homepage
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
        isForSaleByAgent: { value: false },
        isForSaleByOwner: { value: false },
        isNewConstruction: { value: false },
        isComingSoon: { value: false },
        isAuction: { value: false },
        isForSaleForeclosure: { value: false },
        isMultiFamily: { value: false },
        isLotLand: { value: false },
        isManufactured: { value: false },
        monthlyPayment: {
            min: params.priceMin > 0 ? params.priceMin : undefined,
            max: params.priceMax ?? undefined,
        },
        beds: {
            min: params.bedsMin ?? undefined,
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
            mapZoom: 11,
            usersSearchTerm: "",
            pagination: {},
        },
        wants: {
            cat1: ["mapResults"],
        },
    requestId: Math.floor(Math.random() * 10) + 1,
        isDebugRequest: false,
    };

    console.log("Fetching Zillow listings with body:", JSON.stringify(body, null, 2));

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
    console.log("Raw Zillow response data:", JSON.stringify(data, null, 2));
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

    // Use mapResults (preferred) with listResults as fallback
    const mapResults = (searchResults.mapResults ??
        searchResults.listResults) as unknown[] | undefined;
    if (!Array.isArray(mapResults)) return results;

    for (const item of mapResults) {
        const r = item as Record<string, unknown>;

        const zpid = String(r.zpid ?? r.id ?? "");
        if (!zpid) continue;

        const latLng = r.latLong as { latitude?: number; longitude?: number } | undefined;
        const hdpData = r.hdpData as Record<string, unknown> | undefined;
        const homeInfo = hdpData?.homeInfo as Record<string, unknown> | undefined;

        const lat =
            latLng?.latitude ??
            (homeInfo?.latitude as number | null) ??
            (r.lat as number | null) ??
            null;
        const lon =
            latLng?.longitude ??
            (homeInfo?.longitude as number | null) ??
            (r.lng as number | null) ??
            null;

        // Skip listings without coordinates — we can't do point-in-polygon without them
        if (lat == null || lon == null) continue;

        // Address: mapResults stores it as a plain string in r.address
        const address = (r.address as string | null) ?? "";

        // Helper to unwrap { parsedValue } objects or plain numbers/strings
        const unwrapNum = (v: unknown): number | null => {
            if (v == null) return null;
            if (typeof v === "object") return (v as { parsedValue?: number }).parsedValue ?? null;
            const n = parseFloat(String(v).replace(/[^0-9.]/g, ""));
            return isNaN(n) ? null : n;
        };

        // Price: homeInfo.price, minBaseRent (building), rentZestimate, or raw r.price string
        const price =
            unwrapNum(homeInfo?.price) ??
            unwrapNum(r.minBaseRent) ??
            unwrapNum(homeInfo?.rentZestimate) ??
            unwrapNum(r.rentZestimate) ??
            unwrapNum(r.unformattedPrice) ??
            unwrapNum(r.price);

        // Beds — plain number or minBeds for buildings
        const beds = unwrapNum(r.beds ?? r.minBeds ?? homeInfo?.bedrooms);

        // Baths — { parsedValue } object, plain number, or minBaths for buildings
        const baths = unwrapNum(r.baths ?? r.minBaths ?? homeInfo?.bathrooms);

        results.push({
            zpid,
            address,
            price,
            beds,
            baths,
            imgSrc: (r.imgSrc ?? r.minifiedImage ?? null) as string | null,
            detailUrl: r.detailUrl
                ? `https://www.zillow.com${r.detailUrl}`
                : `https://www.zillow.com/homedetails/${zpid}_zpid/`,
            lat,
            lon,
            livingArea: unwrapNum(homeInfo?.livingArea ?? r.area ?? r.minArea),
            statusText: (r.statusText ?? r.statusType ?? null) as string | null,
        });
    }

    return results;
}
