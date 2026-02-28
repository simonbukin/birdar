"use client";

import { useQuery } from "@tanstack/react-query";
import type { BirdSightingsGeoJSON } from "@/lib/types";

export function useNearbyBirds(lat: number, lng: number) {
  return useQuery<BirdSightingsGeoJSON>({
    queryKey: ["birds", "nearby", lat, lng],
    queryFn: async () => {
      const res = await fetch(`/api/birds/nearby?lat=${lat}&lng=${lng}`);
      if (!res.ok) throw new Error("Failed to fetch nearby birds");
      return res.json() as Promise<BirdSightingsGeoJSON>;
    },
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
    enabled: !!lat && !!lng,
  });
}
