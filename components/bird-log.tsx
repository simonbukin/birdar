"use client";

import { useRef, useEffect } from "react";
import { motion } from "motion/react";
import type { BirdSighting, BirdSightingsGeoJSON } from "@/lib/types";

interface BirdLogProps {
  geojson: BirdSightingsGeoJSON | undefined;
  onSelect: (bird: BirdSighting) => void;
  savedScrollTop: number;
  onScrollChange: (scrollTop: number) => void;
}

function timeAgo(obsDt: string): string {
  const ms = Date.now() - new Date(obsDt).getTime();
  const minutes = Math.floor(ms / (1000 * 60));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

export function BirdLog({ geojson, onSelect, savedScrollTop, onScrollChange }: BirdLogProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current && savedScrollTop > 0) {
      scrollRef.current.scrollTop = savedScrollTop;
    }
  }, [savedScrollTop]);

  const birds = geojson?.features
    .map((f) => f.properties)
    .sort((a, b) => new Date(b.obsDt).getTime() - new Date(a.obsDt).getTime())
    ?? [];

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="absolute left-4 top-16 z-20 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg bg-surface-elevated shadow-lg"
    >
      <div className="border-b border-border px-3 py-2">
        <h2 className="font-display text-sm font-semibold text-on-surface">
          Recent Sightings
        </h2>
      </div>

      <div
        ref={scrollRef}
        onScroll={(e) => onScrollChange(e.currentTarget.scrollTop)}
        className="max-h-80 overflow-y-auto"
      >
        {birds.length === 0 ? (
          <div className="px-3 py-6 text-center text-sm text-on-surface-muted">
            No birds found nearby
          </div>
        ) : (
          <ul>
            {birds.map((bird, i) => (
              <li key={`${bird.speciesCode}-${bird.obsDt}-${i}`}>
                <button
                  onClick={() => onSelect(bird)}
                  className="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-border/50"
                >
                  <div
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      bird.rarity === "notable" ? "bg-purple-400" : "bg-primary"
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm text-on-surface">
                    {bird.comName}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-on-surface-muted">
                    {timeAgo(bird.obsDt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.div>
  );
}
