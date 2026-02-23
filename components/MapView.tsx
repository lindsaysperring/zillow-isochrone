"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, GeoJSON, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { IsochroneGeoJSON, ZillowListing } from "@/lib/types";

// Fix Leaflet's default marker icon paths broken by Webpack/bundlers
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// ── Re-fit map when bounds change ─────────────────────────────────────────────

function FitBounds({
  isochrone,
}: {
  isochrone: IsochroneGeoJSON;
}) {
  const map = useMap();

  useEffect(() => {
    if (!isochrone.features.length) return;
    try {
      const layer = L.geoJSON(isochrone as GeoJSON.GeoJsonObject);
      const bounds = layer.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [20, 20] });
      }
    } catch {
      // Ignore invalid geometry
    }
  }, [map, isochrone]);

  return null;
}

// ── MapView ───────────────────────────────────────────────────────────────────

interface MapViewProps {
  isochrone: IsochroneGeoJSON;
  listings: ZillowListing[];
  center: { lat: number; lon: number };
  hoveredZpid?: string | null;
}

function makeListingIcon(hovered: boolean) {
  return L.divIcon({
    html: hovered
      ? `<div style="background:#f97316;width:18px;height:18px;border-radius:50%;border:2.5px solid white;box-shadow:0 0 6px rgba(0,0,0,.5)"></div>`
      : `<div style="background:#2563eb;width:12px;height:12px;border-radius:50%;border:2px solid white;box-shadow:0 0 3px rgba(0,0,0,.35)"></div>`,
    className: "",
    iconAnchor: hovered ? [9, 9] : [6, 6],
  });
}

export default function MapView({ isochrone, listings, center, hoveredZpid }: MapViewProps) {
  return (
    <MapContainer
      center={[center.lat, center.lon]}
      zoom={11}
      className="w-full h-full rounded-xl z-0"
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Isochrone polygon */}
      <GeoJSON
        key={JSON.stringify(isochrone.features[0]?.properties?.range)}
        data={isochrone as GeoJSON.GeoJsonObject}
        style={{
          color: "#2563eb",
          weight: 2,
          fillColor: "#3b82f6",
          fillOpacity: 0.15,
        }}
      />

      {/* Center pin */}
      <Marker
        position={[center.lat, center.lon]}
        icon={L.divIcon({
          html: `<div style="background:#ef4444;width:14px;height:14px;border-radius:50%;border:2px solid white;box-shadow:0 0 4px rgba(0,0,0,.4)"></div>`,
          className: "",
          iconAnchor: [7, 7],
        })}
      >
        <Popup>Starting location</Popup>
      </Marker>

      {/* Listing markers */}
      {listings.map((listing) =>
        listing.lat != null && listing.lon != null ? (
          <Marker
            key={listing.zpid}
            position={[listing.lat, listing.lon]}
            icon={makeListingIcon(hoveredZpid === listing.zpid)}
          >
            <Popup maxWidth={240}>
              <div className="space-y-1 text-sm">
                <p className="font-semibold text-base">
                  {listing.price != null
                    ? `$${listing.price.toLocaleString()}/mo`
                    : "Price N/A"}
                </p>
                <p className="text-gray-600">
                  {[
                    listing.beds != null ? `${listing.beds} bd` : null,
                    listing.baths != null ? `${listing.baths} ba` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="text-gray-500 text-xs">{listing.address}</p>
                <a
                  href={listing.detailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 underline text-xs"
                >
                  View on Zillow →
                </a>
              </div>
            </Popup>
          </Marker>
        ) : null
      )}

      <FitBounds isochrone={isochrone} />
    </MapContainer>
  );
}
