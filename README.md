# zillow-isochrone

Find Zillow rental listings reachable from any address within a chosen travel-time radius (isochrone). Enter a starting address, pick a transport mode and duration, apply rental filters, and get a split-screen map + listing view showing only the homes you could actually reach.

---

## How It Works

```
User submits form
    ↓
POST /api/search
    ↓
1. Geocode address            → { lat, lon }                  (Geoapify)
2. Fetch isochrone polygon    → GeoJSON FeatureCollection      (Geoapify)
3. Derive bounding box        → { west, east, south, north }  (lib/geo.ts)
4. Fetch Zillow listings      → ZillowListing[]               (Zillow internal API)
5. Filter by polygon          → listings inside isochrone only (Turf.js point-in-polygon)
    ↓
Return { isochrone, listings, center }
    ↓
Split map + listing card view
```

---

## Features

- **Travel-time search** — find rentals reachable within 5–120 minutes (5-minute steps)
- **4 transport modes** — Drive, Walk, Bicycle, Transit
- **Rental filters** — price range, beds, baths, parking, in-unit laundry, furnished
- **Interactive Leaflet map** — isochrone polygon overlay, center pin, per-listing markers
- **Hover sync** — hovering a listing card highlights its map marker and vice versa
- **Sort** — Default / Price Low→High / Price High→Low
- **Form state persistence** — "← New Search" repopulates the form with previous values
- **Server-side isochrone cache** — avoids redundant Geoapify API calls within a process lifetime

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Language | TypeScript 5 (strict) |
| Styling | Tailwind CSS v4 |
| UI Components | shadcn/ui (Radix UI + CVA) |
| Map | Leaflet + React-Leaflet v5 |
| Geo Operations | `@turf/turf` v7 |
| Validation | Zod v4 |
| Icons | Lucide React |
| Package Manager | pnpm |

---

## Prerequisites

- Node.js 18+
- pnpm (`npm i -g pnpm`)
- [Geoapify](https://www.geoapify.com/) API key (free tier is sufficient)
- Zillow browser session cookies (see below)

---

## Setup

**1. Install dependencies**

```bash
pnpm install
```

**2. Create `.env.local`**

```env
GEOAPIFY_API_KEY=your_geoapify_key_here
ZILLOW_COOKIES="your full zillow cookie string here"
```

**3. Run the dev server**

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Getting Zillow Cookies

Zillow uses PerimeterX bot detection. Without valid browser session cookies, the Zillow API calls will return `403` errors. You need to supply a `Cookie` header copied from your own browser session.

**How to get them:**

1. Open [zillow.com](https://www.zillow.com) in your browser and let it fully load.
2. Open DevTools → **Network** tab → refresh the page.
3. Click any request to `zillow.com`, go to **Request Headers**, and copy the full value of the `Cookie` header.
4. Paste it into `.env.local` as `ZILLOW_COOKIES="..."`.

**Using the helper script:**

```bash
# Pass cookies as a CLI argument
pnpm update-cookies "_pxvid=abc; zguid=123; ..."

# Pipe from Windows clipboard (PowerShell)
Get-Clipboard | node scripts/update-cookies.mjs

# Interactive prompt
node scripts/update-cookies.mjs
```

This script creates `.env.local` if it does not exist, and updates the `ZILLOW_COOKIES` line if it does.

> **Note:** Cookies expire. If searches start returning no results, refresh your cookies with the steps above.

---

## Scripts

| Command | Description |
|---|---|
| `pnpm dev` | Start development server |
| `pnpm build` | Production build |
| `pnpm start` | Start production server |
| `pnpm update-cookies` | Update `ZILLOW_COOKIES` in `.env.local` |

---

## Project Structure

```
app/
  page.tsx                — Server component root
  layout.tsx              — Root layout and metadata
  globals.css             — Global styles
  api/search/route.ts     — POST handler: full geocode → isochrone → Zillow → filter pipeline
components/
  HomeClient.tsx          — Client root; toggles between SearchForm and ResultsView
  SearchForm.tsx          — Address, transport mode, duration, and rental filter inputs
  ResultsView.tsx         — Split map + listing list view
  MapView.tsx             — Leaflet map (dynamically imported, no SSR)
  ListingCard.tsx         — Rental listing card with photo, price, and details
  ui/                     — shadcn/ui primitives
lib/
  types.ts                — Shared TypeScript types
  geo.ts                  — Bounding box derivation and polygon filtering (Turf.js)
  geoapify.ts             — Geocoding and isochrone fetching with polling and cache
  zillow.ts               — Zillow internal API client and response parsing
scripts/
  update-cookies.mjs      — Helper to write ZILLOW_COOKIES to .env.local
```

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `GEOAPIFY_API_KEY` | Yes | Geoapify API key for geocoding and isoline generation |
| `ZILLOW_COOKIES` | Strongly recommended | Full `Cookie` header from a Zillow browser session |
