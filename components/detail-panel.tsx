"use client";

import { useState } from "react";
import { X, MapPin, Clock, Bird, Copy, Check, ExternalLink, ChevronLeft, ChevronRight } from "lucide-react";
import Image from "next/image";
import { motion } from "motion/react";
import { useBirdInfo } from "@/hooks/use-bird-info";
import { useBirdAudio } from "@/hooks/use-bird-audio";
import { AudioPlayer } from "./audio-player";
import type { BirdSighting } from "@/lib/types";

function relativeTime(obsDt: string): string {
  const ms = Date.now() - new Date(obsDt).getTime();
  const minutes = Math.floor(ms / (1000 * 60));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

interface DetailPanelProps {
  bird: BirdSighting;
  coLocatedBirds?: BirdSighting[];
  onBirdChange?: (bird: BirdSighting) => void;
  onClose: () => void;
}

export function DetailPanel({ bird, coLocatedBirds = [], onBirdChange, onClose }: DetailPanelProps) {
  const [copied, setCopied] = useState(false);

  const currentIndex = coLocatedBirds.findIndex(
    (b) => b.speciesCode === bird.speciesCode && b.obsDt === bird.obsDt
  );
  const hasPagination = coLocatedBirds.length > 1;

  const { data: info, isLoading: infoLoading } = useBirdInfo(
    bird.speciesCode,
    bird.comName
  );
  const { data: audio, isLoading: audioLoading } = useBirdAudio(
    bird.speciesCode,
    bird.comName
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className="absolute bottom-4 right-4 z-10 flex w-96 max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl bg-surface-elevated shadow-lg"
    >
      <div className="relative">
        {infoLoading ? (
          <div className="h-48 w-full animate-pulse bg-border" />
        ) : info?.thumbnailUrl ? (
          <Image
            src={info.thumbnailUrl}
            alt={bird.comName}
            width={400}
            height={200}
            className="h-48 w-full object-cover"
            unoptimized
          />
        ) : (
          <div className="flex h-48 w-full items-center justify-center bg-border">
            <Bird size={48} className="text-on-surface-muted" />
          </div>
        )}
        <button
          onClick={onClose}
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm transition-colors hover:bg-black/60"
        >
          <X size={16} />
        </button>
        <div className="absolute bottom-2 left-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium text-white ${
              bird.rarity === "notable" ? "bg-rare" : "bg-common"
            }`}
          >
            {bird.rarity === "notable" ? "Notable" : "Common"}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3 p-4">
        {hasPagination && (
          <div className="flex items-center justify-between">
            <button
              onClick={() => {
                const prev = (currentIndex - 1 + coLocatedBirds.length) % coLocatedBirds.length;
                onBirdChange?.(coLocatedBirds[prev]);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-border"
            >
              <ChevronLeft size={16} className="text-on-surface-muted" />
            </button>
            <span className="text-xs tabular-nums text-on-surface-muted">
              {currentIndex + 1} of {coLocatedBirds.length} at this location
            </span>
            <button
              onClick={() => {
                const next = (currentIndex + 1) % coLocatedBirds.length;
                onBirdChange?.(coLocatedBirds[next]);
              }}
              className="flex h-7 w-7 items-center justify-center rounded-full transition-colors hover:bg-border"
            >
              <ChevronRight size={16} className="text-on-surface-muted" />
            </button>
          </div>
        )}

        <div>
          <h2 className="font-display text-xl font-bold text-on-surface">
            {bird.comName}
          </h2>
          <p className="text-sm italic text-on-surface-muted">{bird.sciName}</p>
        </div>

        {infoLoading ? (
          <div className="space-y-2">
            <div className="h-3 w-full animate-pulse rounded bg-border" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-border" />
            <div className="h-3 w-3/5 animate-pulse rounded bg-border" />
          </div>
        ) : info ? (
          <div>
            <p className="line-clamp-3 text-sm text-on-surface">
              {info.summary}
            </p>
            {info.wikiUrl && (
              <a
                href={info.wikiUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-block text-sm font-medium text-primary hover:underline"
              >
                Read more
              </a>
            )}
          </div>
        ) : null}

        <div className="border-t border-border pt-3">
          {audioLoading ? (
            <div className="h-12 w-full animate-pulse rounded bg-border" />
          ) : (
            <AudioPlayer
              audioUrl={audio?.audioUrl ?? null}
              recordist={"recordist" in (audio ?? {}) ? (audio as { recordist: string }).recordist : "Unknown"}
              licenseUrl={"licenseUrl" in (audio ?? {}) ? (audio as { licenseUrl: string }).licenseUrl : ""}
              fallbackDuration={"duration" in (audio ?? {}) ? (audio as { duration: string }).duration : undefined}
            />
          )}
        </div>

        <div className="flex flex-col gap-1.5 border-t border-border pt-3 text-xs text-on-surface-muted">
          <div className="flex items-center gap-1.5">
            <Clock size={12} className="shrink-0" />
            <span>
              {bird.howMany > 1 ? `${bird.howMany} spotted` : "Spotted"}{" "}
              {relativeTime(bird.obsDt)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <MapPin size={12} className="shrink-0" />
            <span className="truncate">{bird.locName}</span>
          </div>
          <div className="flex items-center gap-1">
            <a
              href={`https://www.google.com/maps?q=${bird.lat},${bird.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-primary hover:underline"
            >
              <ExternalLink size={10} />
              <span>{bird.lat.toFixed(4)}, {bird.lng.toFixed(4)}</span>
            </a>
            <button
              onClick={() => {
                navigator.clipboard.writeText(`${bird.lat},${bird.lng}`);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="ml-1 flex items-center gap-0.5 rounded px-1 py-0.5 transition-colors hover:bg-border"
              title="Copy coordinates"
            >
              {copied ? <Check size={10} className="text-primary" /> : <Copy size={10} />}
            </button>
          </div>
        </div>

        <p className="text-[10px] text-on-surface-muted">
          Photo via Wikipedia, CC BY-SA.
        </p>
      </div>
    </motion.div>
  );
}
