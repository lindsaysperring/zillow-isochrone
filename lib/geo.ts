import { booleanPointInPolygon, point as turfPoint } from "@turf/turf";
import type { Feature, Polygon, MultiPolygon, FeatureCollection } from "geojson";
import type { BoundingBox, ZillowListing } from "./types";

// ── Derive bounding box from a GeoJSON FeatureCollection ──────────────────────

export function getBoundingBox(
  geojson: FeatureCollection<Polygon | MultiPolygon>
): BoundingBox {
  let west = Infinity;
  let east = -Infinity;
  let south = Infinity;
  let north = -Infinity;

  for (const feature of geojson.features) {
    const coords = flattenCoords(feature);
    for (const [lng, lat] of coords) {
      if (lng < west) west = lng;
      if (lng > east) east = lng;
      if (lat < south) south = lat;
      if (lat > north) north = lat;
    }
  }

  return { west, east, south, north };
}

// ── Filter listings whose lat/lon fall inside the isochrone polygon ───────────

export function filterListingsByPolygon(
  listings: ZillowListing[],
  geojson: FeatureCollection<Polygon | MultiPolygon>
): ZillowListing[] {
  const polygons = geojson.features as Feature<Polygon | MultiPolygon>[];

  return listings.filter((listing) => {
    if (listing.lat == null || listing.lon == null) return false;
    const pt = turfPoint([listing.lon, listing.lat]);
    return polygons.some((poly) => booleanPointInPolygon(pt, poly));
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function flattenCoords(
  feature: Feature<Polygon | MultiPolygon>
): [number, number][] {
  if (feature.geometry.type === "Polygon") {
    return feature.geometry.coordinates.flat() as [number, number][];
  }
  // MultiPolygon
  return feature.geometry.coordinates
    .flat(2) as [number, number][];
}
