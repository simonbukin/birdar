"use client";

import { motion } from "motion/react";
import { X } from "lucide-react";
import type { BirdSighting, BirdSightingsGeoJSON } from "@/lib/types";

interface BirdLogProps {
  geojson: BirdSightingsGeoJSON | undefined;
  onSelect: (bird: BirdSighting) => void;
  onClose: () => void;
}

function timeAgo(obsDt: string): string {
  const ms = Date.now() - new Date(obsDt).getTime();
  const hours = Math.floor(ms / (1000 * 60 * 60));
  if (hours < 1) return "just now";
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function BirdLog({ geojson, onSelect, onClose }: BirdLogProps) {
  const birds = geojson?.features
    .map((f) => f.properties)
    .sort((a, b) => new Date(b.obsDt).getTime() - new Date(a.obsDt).getTime())
    ?? [];

  return (
    <motion.div
      initial={{ x: "-100%" }}
      animate={{ x: 0 }}
      exit={{ x: "-100%" }}
      transition={{ type: "spring", damping: 25, stiffness: 300 }}
      className="absolute left-0 top-0 z-20 flex h-full w-80 max-w-[85vw] flex-col bg-surface-elevated shadow-lg"
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <h2 className="font-display text-lg font-bold text-on-surface">
          Bird Log
        </h2>
        <button
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-border"
        >
          <X size={16} className="text-on-surface-muted" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {birds.length === 0 ? (
          <div className="flex items-center justify-center p-8 text-sm text-on-surface-muted">
            No birds found nearby
          </div>
        ) : (
          <ul>
            {birds.map((bird, i) => (
              <li key={`${bird.speciesCode}-${bird.obsDt}-${i}`}>
                <button
                  onClick={() => onSelect(bird)}
                  className="flex w-full items-start gap-3 border-b border-border px-4 py-3 text-left transition-colors hover:bg-border/50"
                >
                  <div
                    className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                      bird.rarity === "notable" ? "bg-purple-500" : "bg-primary"
                    }`}
                    style={{ opacity: bird.opacity }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium text-on-surface">
                        {bird.comName}
                      </span>
                      {bird.rarity === "notable" && (
                        <span className="shrink-0 rounded-full bg-rare px-1.5 py-0.5 text-[10px] font-medium text-white">
                          Rare
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-on-surface-muted">
                      <span>{timeAgo(bird.obsDt)}</span>
                      <span className="truncate">{bird.locName}</span>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.div>
  );
}
