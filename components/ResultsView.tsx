"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import ListingCard from "@/components/ListingCard";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { SearchResult } from "@/lib/types";

// Import MapView with no SSR — Leaflet requires the browser DOM
const MapView = dynamic(() => import("@/components/MapView"), { ssr: false });

interface ResultsViewProps {
  result: SearchResult;
  onBack: () => void;
}

export default function ResultsView({ result, onBack }: ResultsViewProps) {
  const { isochrone, listings, center } = result;
  const [activeZpid, setActiveZpid] = useState<string | null>(null);

  return (
    <div className="flex flex-col h-screen">
      {/* Top bar */}
      <header className="flex items-center gap-4 px-4 py-3 bg-white border-b shadow-sm flex-shrink-0">
        <Button variant="outline" size="sm" onClick={onBack}>
          ← New Search
        </Button>
        <span className="text-gray-700 font-medium">
          Rentals within isochrone
        </span>
        <Badge variant="secondary">
          {listings.length} listing{listings.length !== 1 ? "s" : ""}
        </Badge>
      </header>

      {/* Split view */}
      <div className="flex flex-1 overflow-hidden flex-col lg:flex-row">
        {/* Map (top on mobile, right on desktop) */}
        <div className="order-first lg:order-last lg:flex-1 h-64 lg:h-full relative">
          <MapView
            isochrone={isochrone}
            listings={listings}
            center={center}
          />
        </div>

        {/* Listings list */}
        <div className="lg:w-[420px] xl:w-[500px] overflow-y-auto flex-shrink-0 bg-gray-50 p-4 space-y-4">
          {listings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center text-gray-500 space-y-2">
              <span className="text-4xl">🔍</span>
              <p className="font-medium">No rentals found inside the isochrone.</p>
              <p className="text-sm">
                Try increasing the duration, adjusting price range, or changing
                filters.
              </p>
            </div>
          ) : (
            listings.map((listing) => (
              <ListingCard
                key={listing.zpid}
                listing={listing}
                highlighted={activeZpid === listing.zpid}
                onClick={() => setActiveZpid(listing.zpid)}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
