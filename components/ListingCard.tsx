import Image from "next/image";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import type { ZillowListing } from "@/lib/types";

interface ListingCardProps {
  listing: ZillowListing;
  highlighted?: boolean;
  hovered?: boolean;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}

export default function ListingCard({
  listing,
  highlighted = false,
  hovered = false,
  onClick,
  onMouseEnter,
  onMouseLeave,
}: ListingCardProps) {
  return (
    <a
      href={listing.detailUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="block focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-xl"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <Card
        className={`overflow-hidden transition-shadow hover:shadow-lg cursor-pointer ${
          highlighted ? "ring-2 ring-blue-500" : hovered ? "ring-2 ring-orange-400" : ""
        }`}
      >
        {/* Listing image */}
        <div className="relative w-full h-44 bg-gray-100">
          {listing.imgSrc ? (
            <Image
              src={listing.imgSrc}
              alt={listing.address}
              fill
              sizes="(max-width: 768px) 100vw, 400px"
              className="object-cover"
              unoptimized
            />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400 text-sm">
              No image
            </div>
          )}
          {listing.statusText && (
            <Badge className="absolute top-2 left-2 bg-blue-600 text-white">
              {listing.statusText}
            </Badge>
          )}
        </div>

        <CardContent className="p-4 space-y-1">
          {/* Price */}
          <p className="text-lg font-bold text-gray-900">
            {listing.price != null
              ? `$${listing.price.toLocaleString()}/mo`
              : "Price unavailable"}
          </p>

          {/* Beds / baths / sqft */}
          <p className="text-sm text-gray-600">
            {[
              listing.beds != null ? `${listing.beds} bd` : null,
              listing.baths != null ? `${listing.baths} ba` : null,
              listing.livingArea != null
                ? `${listing.livingArea.toLocaleString()} sqft`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>

          {/* Address */}
          <p className="text-sm text-gray-500 truncate">{listing.address}</p>
        </CardContent>
      </Card>
    </a>
  );
}
