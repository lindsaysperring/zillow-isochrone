import type { Feature, FeatureCollection, Polygon, MultiPolygon } from "geojson";

// ── Search form inputs ────────────────────────────────────────────────────────

export type TransportMode =
  | "drive"
  | "walk"
  | "bicycle"
  | "transit";

export interface SearchParams {
  address: string;
  mode: TransportMode;
  /** Travel-time isochrone duration, in minutes */
  durationMinutes: number;
  priceMin: number;
  priceMax: number | null;
  bedsMin: number | null;
  bedsMax: number | null;
  bathsMin: number | null;
  parking: boolean;
  laundry: boolean;
  furnished: boolean;
}

// ── Isochrone / geo ───────────────────────────────────────────────────────────

export type IsochroneFeature = Feature<Polygon | MultiPolygon>;
export type IsochroneGeoJSON = FeatureCollection<Polygon | MultiPolygon>;

export interface BoundingBox {
  west: number;
  east: number;
  south: number;
  north: number;
}

// ── Zillow listings ───────────────────────────────────────────────────────────

export interface ZillowListing {
  zpid: string;
  address: string;
  price: number | null;
  beds: number | null;
  baths: number | null;
  imgSrc: string | null;
  detailUrl: string;
  lat: number | null;
  lon: number | null;
  livingArea: number | null;
  statusText: string | null;
}

// ── API response ──────────────────────────────────────────────────────────────

export interface SearchResult {
  isochrone: IsochroneGeoJSON;
  listings: ZillowListing[];
  center: { lat: number; lon: number };
}

export interface ApiError {
  error: string;
}
