"use client";

import { useCallback, useRef } from "react";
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
  onRecenter?: () => void;
}

const clusterLayer: LayerSpecification = {
  id: "clusters",
  type: "circle",
  source: "bird-sightings",
  filter: ["has", "point_count"],
  paint: {
    "circle-color": [
      "step",
      ["get", "point_count"],
      "#7dd3c0",
      10,
      "#4db8a4",
      50,
      "#2d9a8c",
    ],
    "circle-radius": ["step", ["get", "point_count"], 18, 10, 24, 50, 32],
    "circle-stroke-width": 2,
    "circle-stroke-color": "#ffffff",
  },
};

const clusterCountLayer: LayerSpecification = {
  id: "cluster-count",
  type: "symbol",
  source: "bird-sightings",
  filter: ["has", "point_count"],
  layout: {
    "text-field": ["get", "point_count_abbreviated"],
    "text-size": 13,
    "text-font": ["DIN Pro Medium", "Arial Unicode MS Bold"],
  },
  paint: {
    "text-color": "#ffffff",
  },
};

const unclusteredPointLayer: LayerSpecification = {
  id: "unclustered-point",
  type: "circle",
  source: "bird-sightings",
  filter: ["!", ["has", "point_count"]],
  paint: {
    "circle-color": [
      "match",
      ["get", "rarity"],
      "notable",
      "#e0943a",
      "#4db8a4",
    ],
    "circle-radius": [
      "case",
      ["==", ["get", "rarity"], "notable"],
      9,
      [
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
    ],
    "circle-stroke-width": 2,
    "circle-stroke-color": "#ffffff",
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
}: MapProps) {
  const mapRef = useRef<MapRef>(null);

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
          });
        }
        return;
      }

      const clusterFeatures = map.queryRenderedFeatures(e.point, {
        layers: ["clusters"],
      });

      if (clusterFeatures.length > 0) {
        const clusterId = clusterFeatures[0].properties
          ?.cluster_id as number;
        const source = map.getSource("bird-sightings");
        if (source && "getClusterExpansionZoom" in source) {
          (
            source as unknown as {
              getClusterExpansionZoom: (
                id: number,
                cb: (err: Error | null, zoom: number) => void
              ) => void;
            }
          ).getClusterExpansionZoom(clusterId, (err, zoom) => {
            if (err) return;
            const coords = (clusterFeatures[0].geometry as GeoJSON.Point)
              .coordinates as [number, number];
            map.easeTo({
              center: coords,
              zoom,
            });
          });
        }
      }
    },
    [onBirdSelect]
  );

  const handleRecenter = useCallback(() => {
    mapRef.current?.flyTo({
      center: [longitude, latitude],
      zoom: 12,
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
        zoom: 12,
      }}
      style={{ width: "100%", height: "100vh" }}
      mapStyle="mapbox://styles/mapbox/outdoors-v12"
      interactiveLayerIds={["unclustered-point", "clusters"]}
      onClick={handleClick}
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
        cluster={true}
        clusterMaxZoom={14}
        clusterRadius={50}
      >
        <Layer {...clusterLayer} />
        <Layer {...clusterCountLayer} />
        <Layer {...unclusteredPointLayer} />
      </Source>

      {/* Recenter button */}
      <button
        onClick={handleRecenter}
        className="absolute bottom-6 right-4 z-10 flex h-10 w-10 items-center justify-center rounded-lg bg-surface-elevated shadow-md transition-colors hover:bg-border"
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
