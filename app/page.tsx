"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "motion/react";
import { useGeolocation } from "@/hooks/use-geolocation";
import { useNearbyBirds } from "@/hooks/use-nearby-birds";
import { DetailPanel } from "@/components/detail-panel";
import { SplashScreen } from "@/components/splash-screen";
import { BirdLog } from "@/components/bird-log";
import { ThemeToggle } from "@/components/theme-toggle";
import { BirdIcon } from "@/components/bird-icon";
import { AlertCircle, Clock } from "lucide-react";
import type { BirdSighting } from "@/lib/types";

const BirdarMap = dynamic(
  () => import("@/components/map").then((mod) => mod.BirdarMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen w-full items-center justify-center bg-surface">
        <p className="animate-pulse font-display text-lg text-on-surface-muted">
          Loading map...
        </p>
      </div>
    ),
  }
);

export default function Home() {
  const { latitude, longitude, loading: geoLoading } = useGeolocation();
  const {
    data: geojson,
    isLoading: birdsLoading,
    error: birdsError,
    isFetching,
  } = useNearbyBirds(latitude, longitude);
  const [selectedBird, setSelectedBird] = useState<BirdSighting | null>(null);
  const [flyToBird, setFlyToBird] = useState<BirdSighting | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const logScrollRef = useRef(0);
  const [splashDismissed, setSplashDismissed] = useState(false);

  const handleLogSelect = useCallback((bird: BirdSighting) => {
    setSelectedBird(bird);
    setFlyToBird(bird);
    setLogOpen(false);
  }, []);

  const isReady = !geoLoading && geojson !== undefined;

  // Dismiss splash once ready
  if (isReady && !splashDismissed) {
    setSplashDismissed(true);
  }

  const birdCount = geojson?.features.length ?? 0;
  const noBirds = !birdsLoading && !birdsError && birdCount === 0;

  const coLocatedBirds = useMemo(() => {
    if (!selectedBird || !geojson) return [];
    const atLocation = geojson.features
      .filter((f) => f.properties.lat === selectedBird.lat && f.properties.lng === selectedBird.lng)
      .map((f) => f.properties);
    // Dedupe by speciesCode — keep the most recent observation per species
    const seen = new Map<string, BirdSighting>();
    for (const bird of atLocation) {
      const existing = seen.get(bird.speciesCode);
      if (!existing || new Date(bird.obsDt) > new Date(existing.obsDt)) {
        seen.set(bird.speciesCode, bird);
      }
    }
    return Array.from(seen.values());
  }, [selectedBird, geojson]);

  return (
    <div className="relative h-screen w-full overflow-hidden">
      <AnimatePresence>
        {!splashDismissed && <SplashScreen />}
      </AnimatePresence>

      <BirdarMap
        latitude={latitude}
        longitude={longitude}
        geojson={geojson}
        onBirdSelect={setSelectedBird}
        flyToBird={flyToBird}
      />

      <ThemeToggle />

      {/* Branding */}
      <div className="absolute left-4 top-4 z-30 flex items-center gap-2.5 rounded-md bg-surface-elevated/80 px-4 py-2 shadow-md backdrop-blur-md">
        <BirdIcon size={24} className="text-on-surface" />
        <h1 className="font-display text-xl font-bold text-on-surface">
          Birdar
        </h1>
        {!birdsLoading && birdCount > 0 && (
          <div className="flex items-center gap-1.5 text-sm text-on-surface-muted">
            <span
              className={`h-2 w-2 rounded-full ${isFetching ? "animate-pulse bg-accent" : "bg-primary"}`}
            />
            <span>
              {birdCount} bird{birdCount !== 1 ? "s" : ""} nearby
            </span>
          </div>
        )}
        <button
          onClick={() => setLogOpen((prev) => !prev)}
          className="ml-1 flex h-7 w-7 cursor-pointer items-center justify-center rounded transition-colors hover:bg-border/60"
          title="Recent sightings"
        >
          <Clock size={16} className={logOpen ? "text-primary" : "text-on-surface-muted"} />
        </button>
      </div>

      {/* Bird log dropdown */}
      <AnimatePresence>
        {logOpen && (
          <BirdLog
            geojson={geojson}
            onSelect={handleLogSelect}
            scrollRef={logScrollRef}
          />
        )}
      </AnimatePresence>

      {/* Error banner */}
      <AnimatePresence>
        {birdsError && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="absolute left-1/2 top-4 z-10 flex -translate-x-1/2 items-center gap-2 rounded-md bg-red-50 px-4 py-2 text-sm text-red-700 shadow-md"
          >
            <AlertCircle size={16} />
            <span>Couldn&apos;t fetch bird data. Retrying...</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* No birds overlay */}
      <AnimatePresence>
        {noBirds && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute bottom-20 left-1/2 z-10 -translate-x-1/2 rounded-md bg-surface-elevated/90 px-6 py-3 text-center shadow-md backdrop-blur-md"
          >
            <p className="text-sm text-on-surface-muted">
              No recent sightings in this area. Try zooming out or moving the
              map.
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detail panel */}
      <AnimatePresence>
        {selectedBird && (
          <DetailPanel
            key={`loc-${selectedBird.lat}-${selectedBird.lng}`}
            bird={selectedBird}
            coLocatedBirds={coLocatedBirds}
            onBirdChange={setSelectedBird}
            onClose={() => setSelectedBird(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
