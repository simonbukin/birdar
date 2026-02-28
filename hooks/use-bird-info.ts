"use client";

import { useQuery } from "@tanstack/react-query";
import type { BirdInfo } from "@/lib/types";

export function useBirdInfo(speciesCode: string | null, comName: string | null) {
  return useQuery<BirdInfo>({
    queryKey: ["bird", "info", speciesCode],
    queryFn: async () => {
      const res = await fetch(
        `/api/birds/${speciesCode}/info?name=${encodeURIComponent(comName!)}`
      );
      if (!res.ok) throw new Error("Failed to fetch bird info");
      return res.json() as Promise<BirdInfo>;
    },
    enabled: !!speciesCode && !!comName,
    staleTime: Infinity,
  });
}
