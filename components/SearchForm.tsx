"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { SearchParams, SearchResult } from "@/lib/types";

export interface FormValues {
  address: string;
  mode: SearchParams["mode"];
  duration: number;
  priceMin: number;
  priceMax: string;
  bedsMin: string;
  bedsMax: string;
  bathsMin: string;
  parking: boolean;
  laundry: boolean;
  furnished: boolean;
}

interface SearchFormProps {
  onResults: (result: SearchResult) => void;
  onError: (message: string) => void;
  onSearch?: (values: FormValues) => void;
  initialValues?: Partial<FormValues>;
}

const TRANSPORT_MODES = [
  { value: "drive", label: "🚗 Drive" },
  { value: "walk", label: "🚶 Walk" },
  { value: "bicycle", label: "🚴 Bicycle" },
  { value: "transit", label: "🚌 Transit" },
] as const;

export default function SearchForm({ onResults, onError, onSearch, initialValues }: SearchFormProps) {
  const [isPending, startTransition] = useTransition();

  const [address, setAddress] = useState(initialValues?.address ?? "");
  const [mode, setMode] = useState<SearchParams["mode"]>(initialValues?.mode ?? "drive");
  const [duration, setDuration] = useState(initialValues?.duration ?? 30);
  const [priceMin, setPriceMin] = useState(initialValues?.priceMin ?? 0);
  const [priceMax, setPriceMax] = useState<string>(initialValues?.priceMax ?? "3000");
  const [bedsMin, setBedsMin] = useState<string>(initialValues?.bedsMin ?? "");
  const [bedsMax, setBedsMax] = useState<string>(initialValues?.bedsMax ?? "");
  const [bathsMin, setBathsMin] = useState<string>(initialValues?.bathsMin ?? "");
  const [parking, setParking] = useState(initialValues?.parking ?? false);
  const [laundry, setLaundry] = useState(initialValues?.laundry ?? false);
  const [furnished, setFurnished] = useState(initialValues?.furnished ?? false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!address.trim()) {
      onError("Please enter an address.");
      return;
    }

    const params: SearchParams = {
      address: address.trim(),
      mode,
      durationMinutes: duration,
      priceMin,
      priceMax: priceMax ? Number(priceMax) : null,
      bedsMin: bedsMin ? Number(bedsMin) : null,
      bedsMax: bedsMax ? Number(bedsMax) : null,
      bathsMin: bathsMin ? Number(bathsMin) : null,
      parking,
      laundry,
      furnished,
    };

    const formValues: FormValues = {
      address: address.trim(),
      mode,
      duration,
      priceMin,
      priceMax,
      bedsMin,
      bedsMax,
      bathsMin,
      parking,
      laundry,
      furnished,
    };

    onSearch?.(formValues);

    startTransition(async () => {
      try {
        const res = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(params),
        });

        const data = await res.json();

        if (!res.ok) {
          onError(data.error ?? "Search failed.");
          return;
        }

        onResults(data as SearchResult);
      } catch {
        onError("Network error. Please try again.");
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-6 bg-white rounded-2xl shadow-md p-6 w-full max-w-xl"
    >
      <h1 className="text-2xl font-bold text-gray-900">
        🏠 Zillow Isochrone Search
      </h1>
      <p className="text-sm text-gray-500">
        Find rentals reachable from an address within a travel-time radius.
      </p>

      {/* Address */}
      <div className="space-y-2">
        <Label htmlFor="address">Starting Address</Label>
        <Input
          id="address"
          placeholder="e.g. 123 Main St, Chicago, IL"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          required
        />
      </div>

      {/* Transport mode + Duration */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Transport Mode</Label>
          <Select
            value={mode}
            onValueChange={(v) => setMode(v as SearchParams["mode"])}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TRANSPORT_MODES.map((m) => (
                <SelectItem key={m.value} value={m.value}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Duration: {duration} min</Label>
          <Slider
            min={5}
            max={120}
            step={5}
            value={[duration]}
            onValueChange={([v]) => setDuration(v)}
            className="mt-3"
          />
        </div>
      </div>

      {/* Price range */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="priceMin">Min Rent ($/mo)</Label>
          <Input
            id="priceMin"
            type="number"
            min={0}
            placeholder="0"
            value={priceMin || ""}
            onChange={(e) => setPriceMin(Number(e.target.value))}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="priceMax">Max Rent ($/mo)</Label>
          <Input
            id="priceMax"
            type="number"
            min={0}
            placeholder="No limit"
            value={priceMax}
            onChange={(e) => setPriceMax(e.target.value)}
          />
        </div>
      </div>

      {/* Beds / Baths */}
      <div className="grid grid-cols-3 gap-4">
        <div className="space-y-2">
          <Label htmlFor="bedsMin">Min Beds</Label>
          <Input
            id="bedsMin"
            type="number"
            min={0}
            placeholder="Any"
            value={bedsMin}
            onChange={(e) => setBedsMin(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bedsMax">Max Beds</Label>
          <Input
            id="bedsMax"
            type="number"
            min={0}
            placeholder="Any"
            value={bedsMax}
            onChange={(e) => setBedsMax(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="bathsMin">Min Baths</Label>
          <Input
            id="bathsMin"
            type="number"
            min={0}
            step={0.5}
            placeholder="Any"
            value={bathsMin}
            onChange={(e) => setBathsMin(e.target.value)}
          />
        </div>
      </div>

      {/* Feature toggles */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label htmlFor="parking">Parking Available</Label>
          <Switch id="parking" checked={parking} onCheckedChange={setParking} />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="laundry">In-Unit Laundry</Label>
          <Switch id="laundry" checked={laundry} onCheckedChange={setLaundry} />
        </div>
        <div className="flex items-center justify-between">
          <Label htmlFor="furnished">Furnished</Label>
          <Switch
            id="furnished"
            checked={furnished}
            onCheckedChange={setFurnished}
          />
        </div>
      </div>

      <Button type="submit" className="w-full" disabled={isPending}>
        {isPending ? "Searching…" : "Search Rentals"}
      </Button>
    </form>
  );
}
