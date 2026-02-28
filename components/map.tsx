"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Map as MapGL, Source, Layer, Marker } from "react-map-gl/mapbox";
import type { MapMouseEvent, MapRef } from "react-map-gl/mapbox";
import type { LayerSpecification } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import type { BirdSighting, BirdSightingsGeoJSON } from "@/lib/types";

interface MapProps {
  latitude: number;
  longitude: number;
  geojson: BirdSightingsGeoJSON | undefined;
  onBirdSelect: (bird: BirdSighting) => void;
  flyToBird?: BirdSighting | null;
  onRecenter?: () => void;
}

const unclusteredPointLayer: LayerSpecification = {
  id: "unclustered-point",
  type: "circle",
  source: "bird-sightings",
  filter: ["!=", ["get", "rarity"], "notable"],
  paint: {
    "circle-color": "#4db8a4",
    "circle-radius": [
      "interpolate",
      ["linear"],
      ["coalesce", ["get", "howMany"], 1],
      1,
      5,
      10,
      7,
      50,
      10,
    ],
    "circle-opacity": ["coalesce", ["get", "opacity"], 1],
    "circle-stroke-width": 2,
    "circle-stroke-color": "#ffffff",
    "circle-stroke-opacity": ["coalesce", ["get", "opacity"], 1],
  },
};

const EMPTY_GEOJSON: BirdSightingsGeoJSON = {
  type: "FeatureCollection",
  features: [],
};

export function BirdarMap({
  latitude,
  longitude,
  geojson,
  onBirdSelect,
  flyToBird,
}: MapProps) {
  const mapRef = useRef<MapRef>(null);
  const hasAutoZoomed = useRef(false);

  const [isDark, setIsDark] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    setIsDark(root.classList.contains("dark"));
    const observer = new MutationObserver(() => {
      setIsDark(root.classList.contains("dark"));
    });
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  const notableBirds = useMemo(() => {
    if (!geojson) return [];
    return geojson.features.filter((f) => f.properties.rarity === "notable");
  }, [geojson]);

  useEffect(() => {
    if (hasAutoZoomed.current || !geojson || geojson.features.length === 0) return;
    hasAutoZoomed.current = true;

    const map = mapRef.current;
    if (!map) return;

    // Check if any birds are visible in the current viewport
    const canvas = map.getCanvas();
    const rendered = map.queryRenderedFeatures(
      [[0, 0], [canvas.width, canvas.height]],
      { layers: ["unclustered-point"] }
    );

    if (rendered.length > 0) return;

    // No birds visible — compute bounds of nearest ~5 birds + user location
    const sorted = [...geojson.features].sort((a, b) => {
      const dA = Math.hypot(a.geometry.coordinates[0] - longitude, a.geometry.coordinates[1] - latitude);
      const dB = Math.hypot(b.geometry.coordinates[0] - longitude, b.geometry.coordinates[1] - latitude);
      return dA - dB;
    });

    const nearest = sorted.slice(0, 5);
    let minLng = longitude, maxLng = longitude, minLat = latitude, maxLat = latitude;
    for (const f of nearest) {
      const [fLng, fLat] = f.geometry.coordinates;
      if (fLng < minLng) minLng = fLng;
      if (fLng > maxLng) maxLng = fLng;
      if (fLat < minLat) minLat = fLat;
      if (fLat > maxLat) maxLat = fLat;
    }

    map.fitBounds(
      [[minLng, minLat], [maxLng, maxLat]],
      { padding: 60, maxZoom: 14, duration: 1000 }
    );
  }, [geojson, latitude, longitude]);

  useEffect(() => {
    if (!flyToBird || !mapRef.current) return;
    mapRef.current.flyTo({
      center: [flyToBird.lng, flyToBird.lat],
      zoom: 15,
      duration: 1000,
    });
  }, [flyToBird]);

  const handleClick = useCallback(
    (e: MapMouseEvent) => {
      const map = mapRef.current;
      if (!map) return;

      const features = map.queryRenderedFeatures(e.point, {
        layers: ["unclustered-point"],
      });

      if (features.length > 0) {
        const props = features[0].properties;
        if (props) {
          onBirdSelect({
            speciesCode: props.speciesCode as string,
            comName: props.comName as string,
            sciName: props.sciName as string,
            locName: props.locName as string,
            obsDt: props.obsDt as string,
            howMany: (props.howMany as number) ?? 1,
            lat: props.lat as number,
            lng: props.lng as number,
            rarity: props.rarity as BirdSighting["rarity"],
            ageHours: (props.ageHours as number) ?? 0,
            opacity: (props.opacity as number) ?? 1,
          });
        }
        return;
      }
    },
    [onBirdSelect]
  );

  const handleLoad = useCallback(() => {
    const mapWrapper = mapRef.current;
    if (!mapWrapper) return;
    const gl = mapWrapper.getMap();
    const style = gl.getStyle();
    if (!style?.layers) return;
    for (const layer of style.layers) {
      if (
        layer.id.startsWith("poi-label") &&
        !layer.id.includes("park") &&
        !layer.id.includes("landmark")
      ) {
        gl.setLayoutProperty(layer.id, "visibility", "none");
      }
      if (layer.id.startsWith("transit-label")) {
        gl.setLayoutProperty(layer.id, "visibility", "none");
      }
    }
  }, []);

  const handleRecenter = useCallback(() => {
    mapRef.current?.flyTo({
      center: [longitude, latitude],
      zoom: 14,
      duration: 1000,
    });
  }, [latitude, longitude]);

  return (
    <MapGL
      ref={mapRef}
      mapboxAccessToken={process.env.NEXT_PUBLIC_MAPBOX_TOKEN}
      initialViewState={{
        longitude,
        latitude,
        zoom: 14,
      }}
      style={{ width: "100%", height: "100vh" }}
      mapStyle={isDark ? "mapbox://styles/mapbox/dark-v11" : "mapbox://styles/mapbox/outdoors-v12"}
      onStyleData={handleLoad}
      interactiveLayerIds={["unclustered-point"]}
      onClick={handleClick}
      onLoad={handleLoad}
      cursor="pointer"
    >
      {/* User location marker */}
      <Marker longitude={longitude} latitude={latitude}>
        <div className="relative flex items-center justify-center">
          <div className="absolute h-6 w-6 animate-ping rounded-full bg-blue-400/30" />
          <div className="h-3.5 w-3.5 rounded-full border-2 border-white bg-blue-500 shadow-md" />
        </div>
      </Marker>

      <Source
        id="bird-sightings"
        type="geojson"
        data={geojson ?? EMPTY_GEOJSON}
      >
        <Layer {...unclusteredPointLayer} />
      </Source>

      {/* Notable bird markers with pulse */}
      {notableBirds.map((feature, i) => (
        <Marker
          key={`notable-${feature.properties.speciesCode}-${feature.geometry.coordinates[0]}-${feature.geometry.coordinates[1]}-${i}`}
          longitude={feature.geometry.coordinates[0]}
          latitude={feature.geometry.coordinates[1]}
          anchor="center"
          onClick={(e) => {
            e.originalEvent.stopPropagation();
            onBirdSelect(feature.properties);
          }}
        >
          <div className="relative flex cursor-pointer items-center justify-center">
            <div className="pulse-ring absolute h-6 w-6 rounded-full border border-purple-400/50" />
            <div
              className="h-3.5 w-3.5 rounded-full border-2 border-white bg-purple-400 shadow-md"
              style={{ opacity: feature.properties.opacity }}
            />
          </div>
        </Marker>
      ))}

      {/* Recenter button */}
      <button
        onClick={handleRecenter}
        className="absolute bottom-6 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-md bg-surface-elevated shadow-md transition-colors hover:bg-border"
        title="Re-center map"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-on-surface"
        >
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
        </svg>
      </button>
    </MapGL>
  );
}
