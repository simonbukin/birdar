"use client";

import { useState, useEffect } from "react";

const DEFAULT_LAT = 37.7749;
const DEFAULT_LNG = -122.4194;
const STORAGE_KEY = "birdar-last-location";

interface GeolocationState {
  latitude: number;
  longitude: number;
  loading: boolean;
  error: string | null;
}

function getStoredLocation(): { latitude: number; longitude: number } | null {
  if (typeof window === "undefined") return null;
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return null;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "latitude" in parsed &&
      "longitude" in parsed &&
      typeof (parsed as Record<string, unknown>).latitude === "number" &&
      typeof (parsed as Record<string, unknown>).longitude === "number"
    ) {
      return parsed as { latitude: number; longitude: number };
    }
    return null;
  } catch {
    return null;
  }
}

export function useGeolocation(): GeolocationState {
  const stored = getStoredLocation();

  const [state, setState] = useState<GeolocationState>({
    latitude: stored?.latitude ?? DEFAULT_LAT,
    longitude: stored?.longitude ?? DEFAULT_LNG,
    loading: true,
    error: null,
  });

  useEffect(() => {
    if (!navigator.geolocation) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: "Geolocation not supported",
      }));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ latitude, longitude })
        );
        setState({ latitude, longitude, loading: false, error: null });
      },
      (err) => {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: err.message,
        }));
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, []);

  return state;
}
