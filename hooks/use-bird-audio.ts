"use client";

import { useQuery } from "@tanstack/react-query";
import type { BirdAudio, BirdAudioEmpty } from "@/lib/types";

export function useBirdAudio(speciesCode: string | null, comName: string | null) {
  return useQuery<BirdAudio | BirdAudioEmpty>({
    queryKey: ["bird", "audio", speciesCode],
    queryFn: async () => {
      const res = await fetch(
        `/api/birds/${speciesCode}/audio?name=${encodeURIComponent(comName!)}`
      );
      if (!res.ok) throw new Error("Failed to fetch bird audio");
      return res.json() as Promise<BirdAudio | BirdAudioEmpty>;
    },
    enabled: !!speciesCode && !!comName,
    staleTime: Infinity,
  });
}
